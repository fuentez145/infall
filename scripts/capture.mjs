// Captures the built site on a stepped clock, so slow software rendering cannot change what is recorded.
// node scripts/capture.mjs stills|video|travel|events [desktop|phone] [reduced|nogl]
// FROM=ring TO=inside node scripts/capture.mjs video desktop records just that part, as clip-desktop.mp4
// travel saves the frames between stops: FROM=horizon TO=end FRAMES=12
import { mkdir, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { chromium } from 'playwright';
import { steppedClock } from './clock.mjs';

const [mode = 'stills', device = 'desktop', variant = ''] = process.argv.slice(2);
const URL_ = process.env.SITE ?? 'http://127.0.0.1:4330/';
const probe = await fetch(URL_).catch(() => null);
if (!probe?.ok) { console.error(`Site not answering at ${URL_}`); process.exit(1); }

const name = [device, variant].filter(Boolean).join('-');
const out = path.resolve('review', mode === 'video' ? '' : mode === 'stills' ? name : `${mode}-${name}`);
if (mode !== 'video') await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const phone = device === 'phone';
const size = phone ? { width: 390, height: 844 } : mode === 'video' ? { width: 1200, height: 676 } : { width: 1440, height: 810 };
const args = variant === 'nogl' ? ['--disable-gpu', '--disable-software-rasterizer', '--disable-3d-apis'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args });
const ctx = await browser.newContext({
  viewport: size, deviceScaleFactor: Number(process.env.DPR ?? 1), isMobile: phone, hasTouch: phone,
  reducedMotion: variant === 'reduced' ? 'reduce' : 'no-preference',
});
await ctx.addInitScript(steppedClock);
const page = await ctx.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(`error: ${e.message}`));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) problems.push(`${m.type()}: ${m.text()}`); });
page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
await page.goto(URL_, { waitUntil: 'networkidle' });
// Poll on a timer: the page's frame clock is stepped by hand, so frame-based polling would never look twice.
await page.waitForFunction(() => { window.__step(16); return document.documentElement.dataset.gl; }, null, { timeout: 90000, polling: 200 });
const gl = await page.evaluate(() => document.documentElement.dataset.gl);
await page.evaluate(() => window.__step(16, 2));
await page.waitForLoadState('networkidle');

const stops = await page.evaluate(() => [...document.querySelectorAll('[data-stop]')].map((e) => ({ id: e.dataset.stop, top: e.getBoundingClientRect().top + scrollY, dwell: Math.max(0, e.offsetHeight - innerHeight) })));
const at = async (y, settle = 110) => { await page.evaluate(([v, n]) => { scrollTo(0, v); window.__settle(16, n); }, [y, settle]); await page.waitForTimeout(350); }; // the wait lets the menu state and CSS transitions finish

if (mode === 'stills') {
  const only = process.env.ONLY?.split(',');
  let i = 0;
  for (const s of stops) {
    i++;
    if (only && !only.includes(s.id)) continue;
    const n = String(i).padStart(2, '0');
    if (s.dwell > 40 && s.id !== 'hero' && !variant && !process.env.ENDS) { await at(s.top + s.dwell * 0.45); await page.screenshot({ timeout: 120000, path: `${out}/${n}-${s.id}-mid.png` }); }
    await at(s.id === 'hero' ? 0 : s.top + s.dwell);
    await page.screenshot({ timeout: 120000, path: `${out}/${n}-${s.id}.png` });
  }
} else if (mode === 'events') {
  // What happens while a stop is on screen: ONLY=arch,ring FRAMES=5
  const n = Number(process.env.FRAMES ?? 5), ids = process.env.ONLY?.split(',') ?? ['disk', 'bright-side', 'arch', 'last-orbit', 'ring', 'time', 'horizon'];
  for (const s of stops.filter((s) => ids.includes(s.id))) for (let i = 0; i < n; i++) {
    await at(s.top + s.dwell * (i / (n - 1)));
    await page.screenshot({ timeout: 120000, path: `${out}/${s.id}-${i}.png` });
  }
} else if (mode === 'travel') {
  const a = stops.find((s) => s.id === (process.env.FROM ?? 'horizon')), b = stops.find((s) => s.id === (process.env.TO ?? 'end')), n = Number(process.env.FRAMES ?? 12);
  for (let i = 0; i < n; i++) {
    await at(a.top + a.dwell + (b.top - a.top - a.dwell) * (i / (n - 1)));
    await page.screenshot({ timeout: 120000, path: `${out}/${String(i).padStart(2, '0')}.png` });
  }
} else {
  const fps = 24, legs = [], clip = process.env.FROM && process.env.TO;
  if (clip) {
    const part = stops.slice(stops.findIndex((s) => s.id === process.env.FROM), stops.findIndex((s) => s.id === process.env.TO) + 1);
    part.forEach((s, k) => {
      const end = s.top + s.dwell;
      if (k === 0) return void legs.push([s.top + s.dwell * 0.7, end, 0.7]);
      const before = part[k - 1]; legs.push([before.top + before.dwell, s.top, 2.2], [s.top, k === part.length - 1 ? s.top + s.dwell * 0.5 : end, s.id === 'inside' ? 5 : k === part.length - 1 ? 0.9 : 1.6, s.id === 'inside']);
    });
    await at(legs[0][0]);
  } else stops.forEach((s, k) => {
    if (k === 0) legs.push([0, 0, 1.2], [0, s.dwell, 0.3]);
    else {
      legs.push([stops[k - 1].top + stops[k - 1].dwell, s.top, 2.2]);
      legs.push(s.dwell ? [s.top, s.top + s.dwell, (s.id === 'inside' ? 6 : 1.9) + (s.dwell / size.height) * 1.5, s.id === 'inside'] : [s.top, s.top, 2]);
    }
  });
  const file = path.join(out, `${clip ? 'clip-' : ''}${name}.mp4`);
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', phone ? '25' : '24', '-preset', 'slow', '-movflags', '+faststart', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r) => ff.on('close', r));
  let count = 0;
  for (const [a, b, sec, pick] of legs) {
    const n = Math.round(sec * fps);
    for (let i = 1; i <= n; i++) {
      await page.evaluate(([y, ms]) => { scrollTo(0, y); window.__settle((ms - 1) / 2, 2); }, [a + (b - a) * (i / n), 1000 / fps]); // two short steps: a single 33 ms one reads as a slow device
      if (pick && i === Math.round(n * 0.3)) await page.evaluate(() => document.querySelector('input[value="m87"]').click());
      if (pick && i === Math.round(n * 0.65)) await page.evaluate(() => document.querySelector('input[value="gaia-bh3"]').click());
      const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (++count % 100 === 0) console.log(`${count} frames`);
    }
  }
  ff.stdin.end();
  console.log(`ffmpeg exit ${await done}, ${count} frames -> ${file}`);
}
console.log(JSON.stringify({ name, gl, stops: stops.length, overflowX: await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), problems: [...new Set(problems)] }, null, 1));
await browser.close();
process.exit(problems.length ? 2 : 0);
