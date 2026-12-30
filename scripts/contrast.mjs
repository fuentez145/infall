// Measures every visible text line against the brightest 5% of the pixels actually behind it, at nine window sizes.
// Accessibility scanners cannot see a 3D picture, so this is the only contrast check that counts here.
import { mkdir, rm } from 'node:fs/promises';
import { chromium } from 'playwright';
import { steppedClock } from './clock.mjs';

const URL_ = process.env.SITE ?? 'http://127.0.0.1:4330/';
const VIEWS = [[1440, 810], [1366, 768], [1180, 820], [1024, 768], [820, 1180], [768, 1024], [390, 844], [844, 390], [720, 405]];
// MOTION=1 measures five moments of every stop's event instead of one settled view.
const motion = !!process.env.MOTION;
const only = process.argv[2]?.split(',') ?? (motion ? ['1440x810', '1024x768', '390x844'] : undefined);
await rm('review/contrast', { recursive: true, force: true });
await mkdir('review/contrast', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const lab = await browser.newPage(); // a blank page used only to read pixels
let lines = 0, failed = 0;
for (const [width, height] of VIEWS) {
  const view = `${width}x${height}`;
  if (only && !only.includes(view)) continue;
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: motion ? 'no-preference' : 'reduce' });
  if (motion) await ctx.addInitScript(steppedClock);
  const page = await ctx.newPage(); page.setDefaultTimeout(90000);
  await page.goto(URL_);
  await page.waitForFunction(() => { window.__step?.(16); return document.documentElement.dataset.gl === 'on'; }, null, { polling: 200 });
  const low = [];
  const spots = await page.evaluate((motion) => [...document.querySelectorAll('[data-stop]')].flatMap((s) => {
    const top = Math.round(s.getBoundingClientRect().top + scrollY), dwell = Math.max(0, s.offsetHeight - innerHeight), id = s.dataset.stop;
    if (!motion) return [{ id, y: top, mark: id }];
    return s.querySelector('.source') ? [0, 0.25, 0.5, 0.75, 1].map((h) => ({ id, y: Math.round(top + dwell * h), mark: `${id}@${h}` })) : [];
  }), motion);
  for (const { id, y, mark } of spots) {
    await page.evaluate((y) => { scrollTo({ top: y, behavior: 'instant' }); window.__settle?.(16, 110); }, y);
    let a, b; do { a = b; await page.waitForTimeout(motion ? 200 : 450); b = await page.screenshot(); } while (!a || !a.equals(b));
    await page.screenshot({ path: `review/contrast/${view}-${mark}.jpg`, type: 'jpeg', quality: 88 });
    const found = await page.evaluate((id) => {
      const out = [], head = document.querySelector('.top').offsetHeight;
      for (const root of document.querySelectorAll(`[data-stop="${id}"] .copy, .top, .gauge`)) {
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
        while ((n = walk.nextNode())) {
          const el = n.parentElement, cs = getComputedStyle(el);
          if (!n.data.trim() || !el.checkVisibility() || el.closest('.sr, svg')) continue;
          const word = el.classList.contains('letter') ? el.parentElement : null; // headlines are split into letters; measure whole words
          if (word && word.firstElementChild !== el) continue;
          const r = document.createRange(); r.selectNodeContents(word ?? n);
          for (const q of r.getClientRects()) {
            const under = root.className.includes('copy') && q.top < head; // scrolled under the header, not at rest
            if (q.width > 1 && q.top >= 0 && q.bottom <= innerHeight && !under) out.push({ x: q.x, y: q.y, w: q.width, h: q.height, text: (word ?? n).textContent.trim().slice(0, 40), color: cs.color, big: parseFloat(cs.fontSize) >= 24 });
          }
        }
      }
      return out;
    }, id);
    const hide = await page.addStyleTag({ content: '*{color:transparent!important;text-decoration-color:transparent!important;transition:none!important}' });
    await page.waitForTimeout(250);
    const png = (await page.screenshot()).toString('base64');
    await hide.evaluate((s) => s.remove());
    const measured = await lab.evaluate(async ([png, found]) => {
      const img = new Image(); img.src = `data:image/png;base64,${png}`; await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const lum = (r, gr, b) => 0.2126 * f(r) + 0.7152 * f(gr) + 0.0722 * f(b);
      return found.map((l) => {
        const d = g.getImageData(Math.max(0, Math.floor(l.x)), Math.floor(l.y), Math.ceil(l.w), Math.ceil(l.h)).data, t = lum(...l.color.match(/[\d.]+/g).slice(0, 3).map(Number)), all = [];
        for (let i = 0; i < d.length; i += 4) all.push(lum(d[i], d[i + 1], d[i + 2]));
        // Measure on the side that hurts: bright pixels behind light text, dark pixels behind dark text.
        all.sort((p, q) => (t > 0.18 ? q - p : p - q));
        const n = Math.max(1, Math.floor(all.length / 20)), bg = all.slice(0, n).reduce((p, q) => p + q, 0) / n;
        return { ...l, ratio: (Math.max(t, bg) + 0.05) / (Math.min(t, bg) + 0.05) };
      });
    }, [png, found]);
    lines += measured.length;
    for (const m of measured) if (m.ratio < (m.big ? 3 : 4.5)) low.push(`${mark} "${m.text}" ${m.ratio.toFixed(2)}`);
  }
  failed += low.length;
  console.log(`${low.length ? 'FAIL' : 'PASS'} ${view}${low.length ? `\n   ${low.join('\n   ')}` : ''}`);
  await ctx.close();
}
await browser.close();
console.log(`${lines} lines measured, ${failed} too faint`);
process.exit(failed ? 1 : 0);
