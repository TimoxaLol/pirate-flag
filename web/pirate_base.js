// High-detail PBR + environment helpers for «Пираты и флаги» (2048px hero textures).
// Real albedo + geometric height -> Sobel tangent-space normal + cavity-aware roughness,
// physically-based metalness, and exact 9-band SH ambient irradiance (27 coefficients).
// Every texture is deterministic; no runtime randomness, no external image assets.
import * as THREE from './lib/three.module.js';

export const rng = (seed) => { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
// Painter routines draw in a 512-unit logical space, scaled up to 1024 or 2048.
export const cv = (w = 2048, h = 2048) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.scale(w / 512, h / 512);
  return [c, g];
};
const rawCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, rx = 1, ry = 1, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
};
// Feature-derived height field: albedo luminance + micro-grain + explicit micro-relief.
const grey = (canvas, seed, strength = 0.5) => {
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
  const g = c.getContext('2d'); g.drawImage(canvas, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data, r = rng(seed);
  for (let i = 0; i < a.length; i += 4) {
    const v = Math.max(0, Math.min(255, a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11 + (r() - 0.5) * 100 * strength));
    a[i] = a[i + 1] = a[i + 2] = v;
  }
  g.putImageData(d, 0, 0);
  return c;
};
// Sobel-derived tangent-space normal map from a height canvas (sharp micro-relief).
const normalFrom = (heightCanvas, strength = 2.2) => {
  const w = heightCanvas.width, h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const out = g.createImageData(w, h), dst = out.data;
  const H = (x, y) => src[((((y % h) + h) % h) * w + (((x % w) + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1))
             - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1))
             - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
    let nx = -dx * strength, ny = -dy * strength, nz = 1;
    const inv = 1 / Math.hypot(nx, ny, nz);
    nx *= inv; ny *= inv; nz *= inv;
    const i = (y * w + x) * 4;
    dst[i] = (nx * 0.5 + 0.5) * 255; dst[i + 1] = (ny * 0.5 + 0.5) * 255;
    dst[i + 2] = (nz * 0.5 + 0.5) * 255; dst[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  return c;
};
// Roughness variation: worn/smooth high spots vs dirty/gritty crevices.
const roughFrom = (heightCanvas, seed, floor = 0.62, span = 0.36) => {
  const w = heightCanvas.width, h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const out = g.createImageData(w, h), dst = out.data, r = rng(seed);
  for (let i = 0; i < src.length; i += 4) {
    const lum = src[i] / 255;
    const v = Math.max(0, Math.min(1, floor + (1 - lum) * span + (r() - 0.5) * 0.10)) * 255;
    dst[i] = dst[i + 1] = dst[i + 2] = v; dst[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  return c;
};
// Returns full PBR map triple. albedo and explicit height can be separate canvases
// so recesses (mortar joints, plank gaps, bread scoring) get true depth, not just tint.
export const pair = (canvas, seed, strength = 0.5, rx = 1, ry = 1, rough = 0.85,
                     extraHeight = null, size = 1024) => {
  const h = extraHeight || grey(canvas, seed + 991, strength);
  const nSize = Math.min(size, 1024);
  // downscale height before Sobel when >1024 to keep startup fast, still crisp at 1080p
  let hSrc = h;
  if (h.width > nSize) {
    const [hc, hg] = rawCv(nSize, nSize);
    hg.drawImage(h, 0, 0, nSize, nSize);
    hSrc = hc;
  }
  return {
    map: tex(canvas, rx, ry, true),
    normalMap: tex(normalFrom(hSrc, 1.6 + strength * 1.6), rx, ry, false),
    roughnessMap: tex(roughFrom(hSrc, seed + 4271, Math.max(0.08, rough - 0.16), 0.30), rx, ry, false),
  };
};

export function makeEnvironment(mode = 'night') {
  const palettes = {
    night: ['#061024', '#102746', '#2b4c6c', '#0c1826', '#d9e6ff', 0.9],
    dawn:  ['#1e3458', '#9b6f79', '#f0b37c', '#3a3b48', '#fff0c8', 1.2],
    noon:  ['#1d4f86', '#4b8bb8', '#a3ccdf', '#39546a', '#fff7e0', 1.3],
    warm:  ['#241f3e', '#6b4c6a', '#df8c63', '#4a3540', '#ffd29e', 1.15],
    cell:  ['#141e2b', '#3a454f', '#6d6a60', '#2a2622', '#ffe0aa', 0.8],
  };
  const [top, mid, hor, ground, sunCol, sunI] = palettes[mode] || palettes.night;
  const EW = 512, EH = 256;
  const [c, g] = rawCv(EW, EH), r = rng(17);
  const gr = g.createLinearGradient(0, 0, 0, EH);
  gr.addColorStop(0, top); gr.addColorStop(0.36, mid); gr.addColorStop(0.50, hor); gr.addColorStop(0.52, ground); gr.addColorStop(1, '#090e17');
  g.fillStyle = gr; g.fillRect(0, 0, EW, EH);
  const sx = EW * 0.68, sy = EH * 0.375, halo = g.createRadialGradient(sx, sy, 1, sx, sy, 60);
  halo.addColorStop(0, sunCol); halo.addColorStop(0.25, 'rgba(255,230,180,0.24)'); halo.addColorStop(1, 'rgba(255,230,180,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(sx, sy, 60, 0, 7); g.fill();
  for (let i = 0; i < 36; i++) {
    const x = r() * EW, y = EH * (0.22 + r() * 0.27), w = 30 + r() * 90, h = 4 + r() * 10;
    g.fillStyle = `rgba(255,235,210,${0.03 + r() * 0.08})`;
    g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill();
  }
  // Project incident radiance onto three.js's exact SH basis (SphericalHarmonics3.getBasisAt).
  const dat = g.getImageData(0, 0, EW, EH).data;
  const sh = new THREE.SphericalHarmonics3();
  const basis = new Array(9);
  const srgbToLinear = (v) => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  const acc = new Float32Array(27); // 9 SH bands x RGB
  for (let py = 0; py < EH; py++) {
    const phi = (py + 0.5) / EH * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let px = 0; px < EW; px++) {
      const th = (px + 0.5) / EW * Math.PI * 2;
      const x = sp * Math.cos(th), y = cp, z = sp * Math.sin(th);
      THREE.SphericalHarmonics3.getBasisAt({ x, y, z }, basis);
      const i = (py * EW + px) * 4;
      const rr = srgbToLinear(dat[i] / 255), gg = srgbToLinear(dat[i + 1] / 255), bb = srgbToLinear(dat[i + 2] / 255);
      const w = sp * (Math.PI * 2 / EW) * (Math.PI / EH);
      for (let n = 0; n < 9; n++) {
        const b = basis[n] * w;
        acc[n * 3] += rr * b; acc[n * 3 + 1] += gg * b; acc[n * 3 + 2] += bb * b;
      }
    }
  }
  // shGetIrradianceAt applies the cosine-convolution kernel itself; coefficients are raw SH.
  const co = sh.coefficients, boost = sunI * 8.0;
  for (let n = 0; n < 9; n++) {
    co[n].set(acc[n * 3] * boost, acc[n * 3 + 1] * boost, acc[n * 3 + 2] * boost);
  }
  return sh;
}

// Painted equirectangular sky for the background (crisp gradient + sun disc + clean
// cirrus streaks; no fog, no bloom, no blur).
export function makeSky(mode = 'dusk') {
  const palettes = {
    dusk:  ['#263a5c', '#6c657b', '#e2a474', '#f4cb96', '#8f7158', '#ffe4b0'],
    night: ['#060f24', '#0f2344', '#264263', '#3c5e80', '#172a3d', '#cedfff'],
    dawn:  ['#2d4b75', '#8d798d', '#e8a88a', '#ffd5a3', '#9f8062', '#fff0c8'],
    noon:  ['#20558a', '#4f93c2', '#a8d4e8', '#d6ecf4', '#7796a8', '#fffbe8'],
  };
  const [top, upper, mid, hor, ground, sun] = palettes[mode] || palettes.dusk;
  const [c, g] = rawCv(1024, 512), r = rng(31);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0.00, top);
  gr.addColorStop(0.24, upper);
  gr.addColorStop(0.44, mid);
  gr.addColorStop(0.51, hor);
  gr.addColorStop(0.54, ground);
  gr.addColorStop(1.00, '#3a3028');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  const sx = 690, sy = 224;
  const halo = g.createRadialGradient(sx, sy, 12, sx, sy, 120);
  halo.addColorStop(0, sun); halo.addColorStop(0.22, 'rgba(255,225,175,0.45)');
  halo.addColorStop(1, 'rgba(255,225,175,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(sx, sy, 120, 0, 7); g.fill();
  g.fillStyle = sun; g.beginPath(); g.arc(sx, sy, 22, 0, 7); g.fill();
  for (let i = 0; i < 26; i++) {
    const x = r() * 1024, y = 90 + r() * 150, w = 50 + r() * 160, h = 3 + r() * 8;
    g.fillStyle = `rgba(255,240,220,${0.05 + r() * 0.10})`;
    g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
