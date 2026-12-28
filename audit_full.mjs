// Full 2016-frame geometry + script + camera audit (no screenshots, fast).
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('web');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg' };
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
    `--use-gl=${process.env.GL || 'angle'}`, `--use-angle=${process.env.ANGLE || 'swiftshader'}`,
    '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--disable-gpu-watchdog', '--hide-scrollbars'],
});
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', e => errs.push(String(e)));
await page.goto(`http://127.0.0.1:${port}/index.html?qa=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__READY__ === true, null, { timeout: 600000 });
const t0 = Date.now();
const result = await page.evaluate(() => {
  const issues = [];
  const counts = {};
  for (let f = 0; f < window.TOTAL_FRAMES; f++) {
    const a = window.__AUDIT__(f);
    counts[a.shot + '#' + a.plan] = (counts[a.shot + '#' + a.plan] || 0) + 1;
    for (const s of a.issues) issues.push(`${f} ${a.shot}#${a.plan} ${s}`);
  }
  return { issues, counts, fix: window.__DBG__.fix };
});
console.log('AUDIT frames:', Object.values(result.counts).reduce((a, b) => a + b, 0), 'in', ((Date.now() - t0) / 1000).toFixed(1), 's');
console.log('PLANS:', Object.keys(result.counts).length, 'FIX:', JSON.stringify(result.fix));
console.log('ISSUES:', result.issues.length);
const grouped = new Map();
for (const s of result.issues) {
  const g = s.replace(/^\d+ /, '').replace(/-?\d+\.\d+,-?\d+\.\d+$/, '');
  if (!grouped.has(g)) grouped.set(g, []);
  grouped.get(g).push(s);
}
for (const [g, arr] of grouped) console.log(' ', arr.length, 'x', g, '| e.g.', arr[0]);
if (errs.length) console.log('PAGE ERRORS:', errs.join(' | '));
await browser.close(); server.close();
process.exit(result.issues.length || errs.length ? 1 : 0);
