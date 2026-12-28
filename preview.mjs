// Render sample frames to PNG for visual QA and run the geometry audit across all shots.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('web');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.ttf': 'font/ttf', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const p = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!fs.existsSync(p) || !p.startsWith(ROOT)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({
  executablePath: process.env.CHROME || chromium.executablePath(),
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader',
    ...(process.env.GL === 'none' ? [] : [`--use-gl=${process.env.GL || 'angle'}`, `--use-angle=${process.env.ANGLE || 'swiftshader'}`]),
    '--ignore-gpu-blocklist',
    '--disable-gpu-sandbox', '--disable-accelerated-2d-canvas', '--disable-gpu-watchdog', '--hide-scrollbars',
    ...(process.env.LOCAL_GL ? ['--disable-gpu-compositing'] : [])],
});
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const errs = [];
page.on('console', m => { if (m.type() === 'error') { errs.push(m.text()); console.log('CONSOLE ERR:', m.text()); } });
page.on('pageerror', e => { errs.push(String(e)); console.log('PAGE ERR:', String(e)); });
await page.goto(`http://127.0.0.1:${port}/index.html?qa=1`, { waitUntil: 'load' });
try {
  await page.waitForFunction(() => window.__READY__ === true, null, { timeout: 600000 });
} catch (e) {
  throw new Error('startup failed: ' + (errs.join(' | ') || String(e)));
}
fs.mkdirSync('preview', { recursive: true });
const frames = [5, 66, 184, 302, 452, 580, 680, 773, 850, 937, 1028, 1102, 1177, 1284, 1388, 1494, 1613, 1715, 1792, 1857, 1953, 1000, 1070, 2005];
for (const f of frames) {
  const data = await page.evaluate(async n => {
    await window.renderFrame(n);
    return document.getElementById('c').toDataURL('image/png');
  }, f);
  fs.writeFileSync(`preview/f${String(f).padStart(4, '0')}.png`, Buffer.from(data.split(',')[1], 'base64'));
  const a = await page.evaluate(n => window.__AUDIT__(n), f);
  if (a.issues.length) console.log('AUDIT', f, a.shot, a.issues.join(' | '));
}
const all = await page.evaluate(() => {
  const out = [];
  for (const s of window.__DBG__.SHOTS) {
    const f = Math.floor((s.s + s.e) / 2);
    out.push({ f, ...window.__AUDIT__(f) });
  }
  return out;
});
console.log('SHOT AUDIT:', JSON.stringify(all, null, 1));
await browser.close(); server.close();
