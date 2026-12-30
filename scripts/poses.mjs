// Contact sheet of camera poses, for choosing angles. node scripts/poses.mjs out.png '{"w":480,"h":270,"poses":[...]}'
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer(async (req, res) => {
  const file = path.normalize(path.join(root, new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
  try { const b = await readFile(file); res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const [out, json] = process.argv.slice(2);
const { w } = JSON.parse(json);
const cols = w > 300 ? 3 : 6;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
const page = await browser.newPage({ viewport: { width: (w + 6) * cols, height: 600 } });
page.on('pageerror', (e) => console.log('error', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log(m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/sketches/poses.html?p=${encodeURIComponent(json)}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 150000 });
await page.screenshot({ path: out, fullPage: true });
await browser.close(); server.close();
