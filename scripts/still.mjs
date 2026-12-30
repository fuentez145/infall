// Renders public/hole.webp and public/hole-phone.webp, the pictures shown while the 3D loads or when it is missing, and public/share.jpg for link previews.
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [name, width, height, deviceScaleFactor] of [['hole', 1600, 900, 1], ['hole-phone', 390, 844, 2], ['share', 1200, 630, 1]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
  await page.addInitScript(() => {
    let id = 0; const q = new Map();
    window.requestAnimationFrame = (f) => { q.set(++id, f); return id; };
    window.cancelAnimationFrame = (i) => q.delete(i);
    window.__step = () => { const run = [...q.values()]; q.clear(); run.forEach((f) => f(16)); };
  });
  await page.goto(process.env.SITE ?? 'http://127.0.0.1:4330/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => { window.__step(); return document.documentElement.dataset.gl === 'on'; }, null, { timeout: 90000, polling: 200 }); // frames are stepped by hand, so poll on a timer
  await page.addStyleTag({ content: name === 'share' ? '.inline,.menu,.bar,.skip,.gauge,.cue{visibility:hidden}.hero .copy{width:560px}h1{font-size:76px}' : 'main,.top,.skip,.gauge,.foot{visibility:hidden}' });
  await page.evaluate(() => window.__step());
  await page.screenshot({ path: `review/${name}.png`, timeout: 120000 });
  await page.close();
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `review/${name}.png`, ...(name === 'share' ? ['-q:v', '3', 'public/share.jpg'] : ['-c:v', 'libwebp', '-quality', '80', `public/${name}.webp`])]);
}
await browser.close();
