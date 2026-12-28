// Render sample frames to PNG for visual QA and run the geometry audit across all shots.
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
// v2: 51 sample frames across all 23 plans, each inside an active caption (caption_check.py).
const frames = [
  20, 62, 100, 127,          // p0  hero deck haul + tilt up to hoisting trade flag
  145, 200, 225,             // p1  aerial harbour & fleet
  250, 310, 350,             // p2  Jolly Roger macro (+ cannon at 354)
  390, 430,                  // p3a harbour wide under trade flag
  470,                       // p3b fleet close (trade + fish)
  505, 524,                  // p3c distress smack close
  555, 612,                  // p4  merchantman sailing across the bay
  645, 705,                  // p5  cabin: captains laughing
  770,                       // p6  cabin: chart overhead
  830, 880,                  // p7  cabin: fisherman with fish
  935, 970,                  // p8  high-angle approach, bell
  1000, 1040, 1068,          // p9  hero deck halyard tug, trade flag falls
  1090, 1122,                // p10 black flag hoist
  1150, 1185, 1215,          // p11 ships alongside, cannon flash at 1207
  1270, 1335,                // p12 hero deck: spyglass & crew
  1370, 1410,                // p13 high wide: trader turns in
  1450, 1480, 1530,          // p14 tavern door, pizza
  1590, 1630, 1660,          // p15 cabin chart, confident captains
  1690, 1745,                // p16 hero deck: cutlass, crew, black flag
  1785, 1815,                // p17 black flag tight close-up
  1845, 1875,                // p18 fallen trade flag on deck
  1905,                      // p19a sunset deck, tilt-up starts
  1940, 1960,                // p19b cut to Jolly Roger at sunset
];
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
