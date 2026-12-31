// Behaviour checks on the built site: accessibility, links, jumps, the picker, idling and fallbacks.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const URL_ = process.env.SITE ?? 'http://127.0.0.1:4330/';
const probe = await fetch(URL_).catch(() => null);
if (!probe?.ok) { console.error(`Site not answering at ${URL_}`); process.exit(1); }
const axe = await readFile(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };

async function open({ width = 1280, height = 720, phone = false, args = GL, reduced = false, js = true } = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args });
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, reducedMotion: reduced ? 'reduce' : 'no-preference', javaScriptEnabled: js });
  // Count draws but skip most of them: these checks need the page to respond, not to look smooth on a CPU.
  await ctx.addInitScript(() => {
    window.__draws = 0;
    for (const f of ['drawElements', 'drawArrays']) {
      const real = WebGL2RenderingContext.prototype[f];
      WebGL2RenderingContext.prototype[f] = function (...a) { if (window.__draws++ % 160 < 32) real.apply(this, a); };
    }
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL_, { waitUntil: 'load' });
  if (js) await page.waitForFunction(() => document.documentElement.dataset.gl, null, { timeout: 90000 });
  return { browser, page, errors };
}
const at = (page) => page.evaluate(() => [...document.querySelectorAll('[data-stop]')].filter((e) => e.getBoundingClientRect().top <= 2).pop()?.dataset.stop);

for (const [label, o] of [['desktop', {}], ['tablet', { width: 768, height: 1024 }], ['phone', { width: 390, height: 844, phone: true }], ['large phone', { width: 430, height: 932, phone: true }], ['small phone', { width: 320, height: 640, phone: true }], ['iPhone SE', { width: 375, height: 667, phone: true }], ['landscape phone', { width: 844, height: 390, phone: true }]]) {
  const { browser, page, errors } = await open(o);
  await page.evaluate(axe);
  const r = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }));
  check(`${label}: axe WCAG 2.2 AA`, r.violations.length === 0, r.violations.map((v) => `${v.id} x${v.nodes.length} ${v.nodes[0].target}`).join(', ') || `${r.passes.length} rules passed`);
  // Copy must fit its screen: nothing sideways, nothing taller than the pinned panel or under the header, for every black hole.
  const bad = [];
  for (const id of ['gaia-bh3', 'm87', 'sagittarius-a']) bad.push(...await page.evaluate(async (id) => {
    document.querySelector(`input[value="${id}"]`).click(); await new Promise((r) => setTimeout(r, 80));
    const out = [], head = document.querySelector('.top').offsetHeight;
    if (document.documentElement.scrollWidth > innerWidth) out.push('sideways scroll');
    for (const p of document.querySelectorAll('.pin')) {
      const c = p.querySelector('.copy'), a = p.getBoundingClientRect(), b = c.getBoundingClientRect();
      // The picker is allowed to scroll on small screens, so only its sides and bottom are checked.
      if (b.top < a.top + head - 14 || b.bottom > a.bottom + 1 || b.right > innerWidth + 1) out.push(`${p.parentElement.dataset.stop} ${Math.round(b.top - a.top)}..${Math.round(b.bottom - a.top)} of ${Math.round(a.height)}`);
    }
    return out;
  }, id));
  check(`${label}: copy fits`, bad.length === 0, bad.join('; '));
  const small = await page.evaluate(() => [...document.querySelectorAll('a, summary, button, .choose label')].filter((a) => a.offsetWidth && !a.closest('.skip')).map((a) => [a.textContent.trim(), Math.round(a.getBoundingClientRect().height)]).filter(([, h]) => h < 44));
  check(`${label}: targets at least 44px tall`, small.length === 0, JSON.stringify(small));
  check(`${label}: no page errors`, errors.length === 0, errors.join(' | '));
  await browser.close();
}
{
  const { browser, page } = await open();
  for (const [text, want] of [['The disk', 'disk'], ['The orbits', 'last-orbit'], ['The horizon', 'horizon'], ['How long you’d last', 'inside']]) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: text }).click();
    await page.waitForFunction((t) => document.querySelector('.inline [aria-current]')?.textContent === t, text, { timeout: 20000 }).catch(() => {});
    const got = await at(page), marked = await page.locator('.inline [aria-current]').allTextContents();
    check(`menu: ${text}`, got === want && marked.join() === text, `${got}, marked ${marked}`);
  }
  await page.waitForFunction(() => document.querySelector('.gauge').hasAttribute('data-inside'), null, { timeout: 20000 }).catch(() => {});
  const gauge = await page.locator('.gauge').innerText();
  check('distance readout says when you are inside', gauge.trim() === 'Inside the horizon', gauge);
  const top = () => page.evaluate(() => [...document.querySelectorAll('.choose label, .choose figure')].map((e) => Math.round(e.getBoundingClientRect().top + scrollY)).join());
  const still = await top(), moved = [];
  for (const [name, time, width, fate] of [['Gaia BH3', '0.5 milliseconds', '195 km', 'pulled apart'], ['M87*', '28 hours', '38 billion km', 'more than a day'], ['Sagittarius A*', '62 seconds', '24 million km', 'about a minute']]) {
    const row = page.locator('.choose label', { hasText: name });
    await row.click();
    const t = await row.locator('strong').textContent(), d = await page.locator('.choose figcaption').textContent(), s = await page.locator('.fate').textContent();
    check(`picker: ${name}`, t === time && d.includes(width) && s.includes(fate), `${t}, ${width}`);
    if ((await top()) !== still) moved.push(name);
  }
  // The countdown runs at true speed, ends for a blink, and can be stopped.
  const left = () => page.locator('.run strong').textContent().then(Number);
  const one = await left(), t1 = Date.now(); await page.waitForTimeout(3000); const two = await left(), took = (Date.now() - t1) / 1000;
  await page.getByRole('button', { name: 'Stop' }).click();
  const stopped = await left();
  await page.locator('.choose label', { hasText: 'Gaia BH3' }).click();
  await page.waitForFunction(() => document.querySelector('.run strong').textContent === '0', null, { timeout: 15000 }).catch(() => {});
  const blink = await page.getByRole('status').textContent();
  check('countdown: true speed, stops, ends', one < 62 && Math.abs(one - two - took) < 1.5 && stopped > 61 && blink.startsWith('That was all'), `${one} to ${two} in ${took.toFixed(1)} s, then ${stopped}`);
  check('ending uses the picked black hole', (await page.locator('.end').textContent()).includes('Inside Gaia BH3, you would have had 0.5 milliseconds at most.'));
  await page.locator('.choose label', { hasText: 'Sagittarius' }).click();
  await page.getByRole('button', { name: 'Stop' }).click();
  check('picker: choosing never moves the list', moved.length === 0, moved.join());
  await page.locator('input[value="sagittarius-a"]').focus();
  await page.keyboard.press('ArrowDown');
  check('picker: arrow keys work', await page.locator('input[value="m87"]').isChecked());
  await page.waitForTimeout(7000);
  const before = await page.evaluate(() => window.__draws);
  await page.waitForTimeout(1500);
  const idle = (await page.evaluate(() => window.__draws)) - before;
  check('idle page stops drawing', idle === 0, `${idle} draw calls in 1.5 s`);
  await page.evaluate(() => { window.__x = document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__x.loseContext(); });
  await page.waitForTimeout(500);
  const lost = await page.evaluate(() => [document.documentElement.dataset.gl, getComputedStyle(document.querySelector('.stage')).backgroundImage.includes('hole')]);
  await page.evaluate(() => window.__x.restoreContext());
  await page.waitForFunction(() => document.documentElement.dataset.gl === 'on', null, { timeout: 30000 }).catch(() => {});
  const again = await page.evaluate(() => document.documentElement.dataset.gl);
  check('3D dropped mid-visit: still image, then recovery', lost[0] === 'lost' && lost[1] && again === 'on', `${lost}, then ${again}`);
  await page.getByRole('link', { name: 'Fall again' }).click();
  await page.waitForTimeout(400);
  check('"Fall again" returns to the top', (await page.evaluate(() => scrollY)) < 5);
  const links = await page.evaluate(() => [...document.querySelectorAll('a[href^="http"]')].map((a) => a.href));
  const dead = [];
  for (const l of links) { const s = await fetch(l, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 link check' } }).then((r) => r.status, () => 0); if (s !== 200) dead.push([l, s]); }
  check('source links', dead.length === 0, dead.length ? JSON.stringify(dead) : `${links.length} answer 200`);
  await browser.close();
}
{
  const { browser, page } = await open({ width: 390, height: 844, phone: true });
  await page.getByText('Menu', { exact: true }).click();
  const menu = page.getByRole('navigation', { name: 'Main' });
  const shown = await menu.getByRole('link').count();
  await menu.getByRole('link', { name: 'The horizon' }).click();
  await page.waitForTimeout(600);
  const got = await at(page), open_ = await page.locator('.menu').evaluate((d) => d.open);
  check('phone menu: opens, jumps, then closes', shown === 4 && got === 'horizon' && !open_, `${shown} links, went to ${got}`);
  await browser.close();
}
{
  const { browser, page } = await open();
  const twoFrames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  /** Scrolls so the arch stop has left by this many screens, then waits for the picture and the text to catch up. */
  const leave = async (n) => {
    await page.evaluate((n) => { const s = document.querySelector('[data-stop="arch"]'); scrollTo(0, s.offsetTop + s.offsetHeight - innerHeight * (1 - n)); }, n);
    let was, now; do { was = now; await twoFrames(); await page.waitForTimeout(300); now = await page.evaluate(() => [...document.querySelectorAll('[data-stop="arch"] .letter')].map((l) => l.style.transform).join()); } while (was !== now);
    return page.evaluate(() => {
      const s = document.querySelector('[data-stop="arch"]'), head = document.querySelector('.top').offsetHeight, ls = [...s.querySelectorAll('.letter')];
      const seen = ls.filter((l) => getComputedStyle(l).opacity > 0.05);
      return { copy: getComputedStyle(s.querySelector('.copy')).opacity, text: getComputedStyle(s.querySelector('.copy > p')).opacity, bent: ls.filter((l) => l.style.transform).length, all: ls.length, seen: seen.length, under: seen.filter((l) => l.getBoundingClientRect().top < head).length };
    });
  };
  const mid = await leave(0.3), after = await leave(0.62), back = await leave(-0.2);
  check('headline falls letter by letter, clear of the header', mid.bent === mid.all && mid.seen > 0 && mid.under === 0 && mid.text === '0', JSON.stringify(mid));
  check('copy clears before the next view', after.copy === '0', `opacity ${after.copy}`);
  check('scrolling back puts every letter in place', back.bent === 0 && back.copy === '1' && back.text === '1', JSON.stringify(back));
  // Arriving copy must wait for the picture: the sky circle and the closing sky pass right behind it.
  const early = [];
  for (const id of ['last-orbit', 'horizon', 'inside', 'end']) {
    await page.evaluate((id) => scrollTo(0, document.querySelector(`[data-stop="${id}"]`).offsetTop - innerHeight * 0.25), id);
    // Scroll is only reported with the next drawn frame, which can take seconds in software rendering.
    await twoFrames();
    if ((await page.evaluate((id) => getComputedStyle(document.querySelector(`[data-stop="${id}"] .copy`)).opacity, id)) !== '0') early.push(id);
  }
  check('copy waits for the picture', early.length === 0, early.join());
  const share = await page.evaluate(() => document.querySelector('meta[property="og:image"]')?.content ?? '');
  const ok = share && (await fetch(new URL(new URL(share).pathname, URL_)).then((r) => r.ok && r.headers.get('content-type') === 'image/jpeg'));
  check('link preview picture', !!ok, share);
  await browser.close();
}
{
  // On phones the picker is not pinned, so snapping has to stop with its headline clear of the header.
  const { browser, page } = await open({ width: 390, height: 844, phone: true });
  const cdp = await page.context().newCDPSession(page), finger = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === null ? [] : [{ x: 195, y, id: 1 }] });
  await page.evaluate(() => scrollTo(0, document.querySelector('.inside').offsetTop - innerHeight * 0.5));
  await page.waitForTimeout(1500);
  await finger('touchStart', 560); for (let y = 540; y >= 420; y -= 20) { await finger('touchMove', y); await page.waitForTimeout(30); } await finger('touchEnd', null);
  await page.waitForFunction(() => Math.abs(scrollY - document.querySelector('.inside').offsetTop) < 3, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const gap = await page.evaluate(() => Math.round(document.querySelector('.inside h2').getBoundingClientRect().top - document.querySelector('.top').offsetHeight));
  check('phone: snapping leaves the picker headline clear of the header', gap >= 8 && gap < 60, `${gap}px below it`);
  await browser.close();
}
{
  // Scroll snapping: let go between two stops and the page lines up the next one; inside a stop it stays put.
  const { browser, page } = await open();
  await page.mouse.move(640, 360);
  const spots = await page.evaluate(() => { const a = document.querySelector('[data-stop="arch"]'), b = document.querySelector('[data-stop="last-orbit"]'); return { end: a.offsetTop + a.offsetHeight - innerHeight, next: Math.round(b.offsetTop + innerHeight * 0.12), h: innerHeight }; });
  const turn = async (from, dy, want) => {
    await page.evaluate((y) => scrollTo(0, y), from);
    await page.waitForTimeout(1200);
    await page.mouse.wheel(0, dy);
    await page.waitForFunction((y) => Math.abs(scrollY - y) < 3, want, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const y = await page.evaluate(() => scrollY);
    return Math.abs(y - want) < 3 ? '' : `${from} went to ${y}, not ${want}`;
  };
  const off = [await turn(spots.end + 10, 100, spots.next), await turn(spots.end + Math.round(spots.h * 0.6), -100, spots.end), await turn(spots.end - 400, 100, spots.end - 300)].filter(Boolean);
  check('scroll snapping: on, back, and free inside a stop', off.length === 0, off.join('; '));
  await browser.close();
}
{
  const { browser, page } = await open({ reduced: true });
  const flat = await page.evaluate(() => document.querySelector('.stop.left').offsetHeight === innerHeight);
  await page.waitForTimeout(1500);
  const a = await page.evaluate(() => window.__draws); await page.waitForTimeout(1000);
  const b = await page.evaluate(() => window.__draws);
  await page.evaluate(() => { const s = document.querySelector('[data-stop="arch"]'); scrollTo(0, s.offsetTop + s.offsetHeight - innerHeight * 0.7); });
  await page.waitForTimeout(1200);
  const styled = await page.evaluate(() => [...document.querySelectorAll('.letter, .copy, .copy > *')].filter((e) => e.getAttribute('style')).length);
  check('reduced motion: no pinned scrolling, nothing moves', flat && a > 0 && a === b && styled === 0, `${b - a} draws in 1 s, ${styled} pieces of text moved`);
  await browser.close();
}
{
  // Every section must hold its own content, or one runs into the next. Reduced motion has its own heights, so check both.
  const spills = [];
  for (const reduced of [false, true]) for (const [width, height] of [[1280, 720], [768, 1024], [390, 844], [320, 640], [844, 390]]) {
    const { browser, page } = await open({ width, height, phone: width < 900, reduced });
    spills.push(...(await page.evaluate(() => [...document.querySelectorAll('[data-stop]')].filter((s) => s.querySelector('.copy').offsetHeight > s.offsetHeight || s.querySelector('.pin').offsetHeight > s.offsetHeight + 1).map((s) => s.dataset.stop))).map((id) => `${id} at ${width}x${height}${reduced ? ' reduced' : ''}`));
    await browser.close();
  }
  check('no section runs into the next', spills.length === 0, spills.join('; '));
}
{
  const { browser, page, errors } = await open({ args: ['--disable-gpu', '--disable-software-rasterizer', '--disable-3d-apis'] });
  const s = await page.evaluate(() => ({ gl: document.documentElement.dataset.gl, still: getComputedStyle(document.querySelector('.stage')).backgroundImage.includes('hole.webp') }));
  check('no WebGL: still image and working page', s.gl === 'off' && s.still && !errors.length, JSON.stringify({ ...s, errors }));
  await page.screenshot({ path: 'review/nogl.png' });
  await browser.close();
}
{
  const { browser, page } = await open({ js: false });
  check('no JavaScript: all text is present', (await page.locator('main h2').count()) === 9);
  const names = await page.getByRole('heading', { level: 2 }).evaluateAll((h) => h.length), one = await page.getByRole('heading', { name: 'Even light goes in circles', exact: true }).count();
  check('split headlines still read as sentences', one === 1, `${names} headings`);
  await browser.close();
}
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
