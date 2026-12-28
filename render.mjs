// Render a frame range [start, end) via Playwright + SwiftShader WebGL, pipe PNGs to ffmpeg.
// Usage: node render.mjs START END OUT.mp4 [--crf N | --bitrate 1750k]
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const [START, END, OUT] = process.argv.slice(2).map((v, i) => i < 2 ? Number(v) : v);
const MODE = process.argv[5] || 'bitrate';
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
    '--use-gl=angle', `--use-angle=${process.env.ANGLE || 'swiftshader'}`, '--ignore-gpu-blocklist',
    '--disable-gpu-sandbox', '--disable-accelerated-2d-canvas', '--disable-gpu-watchdog', '--hide-scrollbars'],
});
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const errs = [];
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
page.on('pageerror', e => errs.push(String(e)));
await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'load' });
try {
  await page.waitForFunction(() => window.__READY__ === true, null, { timeout: 600000 });
} catch (e) {
  throw new Error('startup failed: ' + (errs.join(' | ') || String(e)));
}
if (errs.length) throw new Error('page errors: ' + errs.join(' | '));
// Fail fast if SwiftShader cannot render WebGL (black canvas / lost context).
const lit = await page.evaluate(async () => {
  await window.renderFrame(61);
  const c = document.getElementById('c');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n++;
  return n;
});
if (lit < 5000) throw new Error('WebGL render blank (lit=' + lit + '): context lost or shader failure');
console.log('WebGL OK, lit pixels:', lit);

const encArgs = MODE === 'crf'
  ? ['-c:v', 'libx264', '-crf', '22', '-preset', 'medium']
  : ['-c:v', 'libx264', '-b:v', MODE === 'low' ? '1200k' : '28000k', '-maxrate', MODE === 'low' ? '1400k' : '31000k', '-bufsize', '56000k', '-preset', 'medium'];
const ff = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', '30', '-i', '-',
  ...encArgs, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT], { stdio: ['pipe', 'inherit', 'inherit'] });
const t0 = Date.now();
for (let f = START; f < END; f++) {
  const data = await page.evaluate(async n => {
    await window.renderFrame(n);
    return document.getElementById('c').toDataURL('image/jpeg', 0.95);
  }, f);
  const buf = Buffer.from(data.split(',')[1], 'base64'); // exact canvas readback, never a stale compositor frame
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  if ((f - START) % 25 === 0) console.log(`frame ${f}/${END} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
ff.stdin.end();
await new Promise((res, rej) => ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg ' + c))));
console.log(`done ${START}..${END - 1} -> ${OUT} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
await browser.close(); server.close();
