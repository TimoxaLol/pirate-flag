// Procedural 1024px PBR materials for «Пираты и флаги» — oak ship planks, tarred hull,
// hemp rope, cast iron, brass, sailcloth, carved flag canvases, parchment, stone, sea.
// Albedo + explicit geometric height -> Sobel normal + cavity-aware roughness.
// Deterministic, no external image assets, no blur/bloom/SSAO/haze post-effects.
import * as THREE from './lib/three.module.js';
import { rng, cv, pair } from './pirate_base.js';

const QA = typeof location !== 'undefined' && new URLSearchParams(location.search).has('qa');
function makeMaps(painter, seed, rx, ry, rough, strength = 0.5, size = 1024) {
  const S = QA ? Math.min(size, 512) : size;
  const HS = QA ? 384 : 512;
  const [ac, ag] = cv(S, S), [hc, hg] = cv(HS, HS);
  painter(ag, hg, rng(seed));
  return pair(ac, seed, strength, rx, ry, rough, hc, S);
}
const pbr = (maps, extra = {}) => new THREE.MeshStandardMaterial({
  ...maps, roughness: 1.0, metalness: 0.0, ...extra,
});

// ---------- aged oak planking with caulk seams, knots, grain, nails ----------
function oak(g, h, r, dark = false) {
  g.fillStyle = dark ? '#2a2019' : '#59432b'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#282828'; h.fillRect(0, 0, 512, 512);
  const planks = 6, pw = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const x = i * pw;
    const base = dark ? 21 + r() * 8 : 33 + r() * 10;
    g.fillStyle = `hsl(${26 + r() * 9},${30 + r() * 12}%,${base}%)`;
    g.fillRect(x + 2, 0, pw - 4, 512);
    const hv = 172 + Math.floor(r() * 34);
    h.fillStyle = `rgb(${hv},${hv},${hv})`; h.fillRect(x + 2, 0, pw - 4, 512);
    // deep pitch caulk seam
    g.fillStyle = '#16100a'; g.fillRect(x, 0, 2.6, 512);
    h.fillStyle = '#161616'; h.fillRect(x, 0, 2.6, 512);
    // longitudinal timber grain
    for (let k = 0; k < 85; k++) {
      const gx = x + 3 + r() * (pw - 6);
      g.strokeStyle = r() > 0.46 ? `rgba(20,12,6,${0.08 + r() * 0.20})` : `rgba(216,178,128,${0.04 + r() * 0.10})`;
      g.lineWidth = 0.7 + r() * 1.5;
      g.beginPath(); g.moveTo(gx, 0);
      for (let y = 0; y <= 512; y += 32) g.lineTo(gx + Math.sin(y * 0.024 + k) * 2.0, y);
      g.stroke();
      const dv = hv + (r() > 0.5 ? 10 : -13);
      h.strokeStyle = `rgba(${dv},${dv},${dv},0.55)`; h.lineWidth = 1; h.stroke();
    }
    if (r() > 0.38) {
      const kx = x + pw * (0.3 + r() * 0.4), ky = 60 + r() * 390;
      for (let q = 5; q >= 1; q--) {
        g.strokeStyle = `rgba(22,12,6,${0.20 + q * 0.04})`; g.lineWidth = 1.5;
        g.beginPath(); g.ellipse(kx, ky, q * 2.3, q * 4.4, 0, 0, 7); g.stroke();
        const dv = 150 - q * 12;
        h.strokeStyle = `rgb(${dv},${dv},${dv})`; h.stroke();
      }
    }
    // hand-forged iron nails
    for (const ny of [16, 496]) {
      g.fillStyle = '#262523'; g.beginPath(); g.arc(x + pw / 2, ny, 2.6, 0, 7); g.fill();
      h.fillStyle = '#f0f0f0'; h.beginPath(); h.arc(x + pw / 2, ny, 2.6, 0, 7); g.fill();
    }
  }
  // salt spray & tar patches
  for (let i = 0; i < 45; i++) {
    const x = r() * 512, y = r() * 512, rad = 8 + r() * 40;
    g.fillStyle = r() > 0.5 ? `rgba(14,12,10,${0.06 + r() * 0.14})` : `rgba(196,190,170,${0.02 + r() * 0.06})`;
    g.beginPath(); g.ellipse(x, y, rad, rad * 0.45, 0, 0, 7); g.fill();
  }
}

// ---------- coarse sailcloth / hemp canvas ----------
function canvas(g, h, r, col = '#d6c9ab') {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#a8a8a8'; h.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 4) {
    g.fillStyle = `rgba(255,250,238,${0.05 + r() * 0.07})`; g.fillRect(0, y, 512, 1.6);
    h.fillStyle = 'rgba(235,235,235,0.45)'; h.fillRect(0, y, 512, 1.6);
    g.fillStyle = 'rgba(60,44,26,0.07)'; g.fillRect(0, y + 2, 512, 1.5);
  }
  for (let x = 0; x < 512; x += 4) {
    g.fillStyle = `rgba(48,36,22,${0.04 + r() * 0.07})`; g.fillRect(x, 0, 1.5, 512);
    h.fillStyle = 'rgba(72,72,72,0.35)'; h.fillRect(x, 0, 1.5, 512);
  }
  // stitched panel seams
  for (const x of [128, 256, 384]) {
    g.fillStyle = 'rgba(82,64,42,0.18)'; g.fillRect(x - 2, 0, 4, 512);
    h.fillStyle = 'rgba(55,55,55,0.5)'; h.fillRect(x - 2, 0, 4, 512);
    g.strokeStyle = 'rgba(240,232,210,0.55)'; g.lineWidth = 1.5;
    g.setLineDash([6, 5]); g.beginPath(); g.moveTo(x - 6, 0); g.lineTo(x - 6, 512); g.stroke(); g.setLineDash([]);
  }
  for (let i = 0; i < 36; i++) {
    g.strokeStyle = `rgba(94,74,48,${0.03 + r() * 0.08})`; g.lineWidth = 3 + r() * 8;
    const x = r() * 512;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 26, 170, x - 26, 340, x + 10, 512); g.stroke();
  }
}

// ---------- twisted hemp rope ----------
function rope(g, h, r) {
  g.fillStyle = '#9c8051'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#909090'; h.fillRect(0, 0, 512, 512);
  for (let i = -40; i < 80; i++) {
    const x = i * 18;
    g.strokeStyle = 'rgba(48,34,18,0.38)'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 240, 512); g.stroke();
    g.strokeStyle = 'rgba(228,202,152,0.34)'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(x + 6, 0); g.lineTo(x + 246, 512); g.stroke();
    h.strokeStyle = 'rgba(40,40,40,0.65)'; h.lineWidth = 7;
    h.beginPath(); h.moveTo(x, 0); h.lineTo(x + 240, 512); h.stroke();
    h.strokeStyle = 'rgba(225,225,225,0.65)'; h.lineWidth = 5;
    h.beginPath(); h.moveTo(x + 6, 0); h.lineTo(x + 246, 512); h.stroke();
  }
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(245,225,180,0.12)' : 'rgba(40,28,14,0.16)';
    g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 4);
  }
}

// ---------- cast iron cannon / fittings ----------
function iron(g, h, r) {
  g.fillStyle = '#2b2e31'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#9c9c9c'; h.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8000; i++) {
    const x = r() * 512, y = r() * 512, rad = 0.6 + r() * 2.4;
    const light = r() > 0.52;
    g.fillStyle = light ? `rgba(135,140,144,${0.04 + r() * 0.16})` : `rgba(12,14,16,${0.06 + r() * 0.24})`;
    g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    const hv = light ? 185 : 95;
    h.fillStyle = `rgba(${hv},${hv},${hv},0.5)`; h.beginPath(); h.arc(x, y, rad, 0, 7); h.fill();
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(92,58,32,${0.05 + r() * 0.14})`;
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 4 + r() * 20, 3 + r() * 12, r() * 3, 0, 7); g.fill();
  }
}

// ---------- polished brass ----------
function brass(g, h, r) {
  const gr = g.createLinearGradient(0, 0, 512, 512);
  gr.addColorStop(0, '#9c7634'); gr.addColorStop(0.5, '#d6ad55'); gr.addColorStop(1, '#8f6c2d');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#b8b8b8'; h.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(255,235,175,${0.03 + r() * 0.10})` : `rgba(78,52,18,${0.04 + r() * 0.12})`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 5, 1 + r() * 2);
  }
}

// ---------- cottage stone wall (pizza gag) ----------
function stone(g, h, r) {
  g.fillStyle = '#5e5649'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#242424'; h.fillRect(0, 0, 512, 512);
  const rows = 7, bh = 512 / rows;
  for (let row = 0; row < rows; row++) {
    const bw = 120 + (row % 3) * 26, off = (row % 2) ? -bw * 0.47 : 0;
    for (let col = -1; col < 6; col++) {
      const x = col * bw + off, y = row * bh;
      const l = 36 + r() * 14;
      g.fillStyle = `hsl(${34 + r() * 12},${10 + r() * 8}%,${l}%)`;
      g.fillRect(x + 3, y + 3, bw - 6, bh - 6);
      const hv = 165 + Math.floor(r() * 40);
      h.fillStyle = `rgb(${hv},${hv},${hv})`; h.fillRect(x + 3, y + 3, bw - 6, bh - 6);
      for (let k = 0; k < 70; k++) {
        g.fillStyle = r() > 0.5 ? `rgba(255,246,224,${0.03 + r() * 0.07})` : `rgba(34,28,20,${0.04 + r() * 0.12})`;
        g.fillRect(x + 4 + r() * (bw - 8), y + 4 + r() * (bh - 8), 1 + r() * 7, 1 + r() * 3);
      }
      g.fillStyle = 'rgba(255,248,230,0.14)'; g.fillRect(x + 3, y + 3, bw - 6, 3);
      h.fillStyle = 'rgba(255,255,255,0.32)'; h.fillRect(x + 3, y + 3, bw - 6, 3);
    }
  }
}

// ---------- aged parchment with flag-code ink drawings ----------
function parchment(g, h, r) {
  g.fillStyle = '#ddd0ad'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#b4b4b4'; h.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) {
    const x = r() * 512, y = r() * 512, rad = 12 + r() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(132,98,54,${0.03 + r() * 0.08})`);
    gr.addColorStop(1, 'rgba(132,98,54,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,248,226,0.08)' : 'rgba(96,68,38,0.08)';
    g.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 3);
  }
  // border & calligraphic lines
  g.strokeStyle = 'rgba(72,50,28,0.65)'; g.lineWidth = 3;
  g.strokeRect(24, 24, 464, 464); g.lineWidth = 1.2; g.strokeRect(32, 32, 448, 448);
  g.fillStyle = 'rgba(58,40,24,0.75)';
  g.font = 'bold 26px serif'; g.fillText('SIGNALI MARITIMI', 86, 66);
  g.font = '15px serif'; g.fillText('MERCHANT  •  FISHERY  •  DISTRESS', 92, 90);
  // three flag swatches with labels
  const sw = [[70, 130, '#efe8d6', '#a82b26'], [70, 270, '#2d5a7e', '#f0e8d2'], [70, 410, '#1c1b1c', '#efe8d6']];
  for (const [x, y, bg, fg] of sw) {
    g.fillStyle = bg; g.strokeStyle = '#3d2c1c'; g.lineWidth = 2.5;
    g.fillRect(x, y, 120, 74); g.strokeRect(x, y, 120, 74);
    g.fillStyle = fg;
    if (bg === '#efe8d6') {
      g.fillRect(x + 52, y, 16, 74); g.fillRect(x, y + 29, 120, 16);
      g.fillStyle = '#a82b26'; g.fillRect(x, y, 36, 24); g.fillStyle = '#efe8d6'; g.fillRect(x, y + 8, 36, 8);
    } else if (bg === '#2d5a7e') {
      g.beginPath(); g.ellipse(x + 62, y + 37, 34, 16, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(x + 30, y + 37); g.lineTo(x + 10, y + 22); g.lineTo(x + 10, y + 52); g.closePath(); g.fill();
    } else {
      g.beginPath(); g.arc(x + 60, y + 30, 20, 0, 7); g.fill();
      g.fillRect(x + 46, y + 44, 28, 14);
      g.strokeStyle = fg; g.lineWidth = 7;
      g.beginPath(); g.moveTo(x + 26, y + 66); g.lineTo(x + 94, y + 16);
      g.moveTo(x + 26, y + 16); g.lineTo(x + 94, y + 66); g.stroke();
    }
    g.fillStyle = 'rgba(58,40,24,0.7)'; g.font = '14px serif';
    g.fillText(bg === '#efe8d6' ? 'TRADING VESSEL' : bg === '#2d5a7e' ? 'FISHING BOAT' : 'NO QUARTER', 220, y + 34);
    g.fillStyle = 'rgba(58,40,24,0.35)';
    for (let k = 0; k < 3; k++) g.fillRect(220, y + 48 + k * 9, 210 - k * 24, 2);
  }
}

// ---------- ocean normal + albedo (crisp wavelets, sharp specular, no blur) ----------
function ocean(g, h, r) {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#14445e'); gr.addColorStop(0.5, '#185875'); gr.addColorStop(1, '#103b56');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#808080'; h.fillRect(0, 0, 512, 512);
  // directional wind wavelets with foam crests
  for (let i = 0; i < 170; i++) {
    const y = r() * 512, len = 30 + r() * 140, amp = 2 + r() * 7, x = r() * 512;
    g.strokeStyle = r() > 0.78 ? 'rgba(218,238,242,0.24)' : 'rgba(70,138,162,0.20)';
    g.lineWidth = 1 + r() * 3;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + len * 0.5, y - amp, x + len, y); g.stroke();
    h.strokeStyle = r() > 0.5 ? 'rgba(230,230,230,0.55)' : 'rgba(40,40,40,0.55)';
    h.lineWidth = 2 + r() * 4; h.stroke();
  }
  for (let i = 0; i < 4500; i++) {
    const x = r() * 512, y = r() * 512;
    g.fillStyle = r() > 0.7 ? 'rgba(180,222,230,0.07)' : 'rgba(8,36,54,0.10)';
    g.fillRect(x, y, 2 + r() * 8, 1 + r() * 2);
    h.fillStyle = r() > 0.5 ? 'rgba(190,190,190,0.25)' : 'rgba(70,70,70,0.25)';
    h.fillRect(x, y, 2 + r() * 8, 1 + r() * 2);
  }
}

// ---------- flag canvases (drawn directly, no normal map needed; cloth weave added) ----------
function flagCanvas(kind, W = 1024, H = 640) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); const r = rng(kind.length * 991 + 17);
  if (kind === 'trade') {
    g.fillStyle = '#eae2cf'; g.fillRect(0, 0, W, H);
    // red St George cross
    g.fillStyle = '#a82b26';
    g.fillRect(W * 0.43, 0, W * 0.14, H);
    g.fillRect(0, H * 0.40, W, H * 0.20);
    // merchant canton stripes
    g.fillStyle = '#b7352d';
    for (let k = 0; k < 3; k++) g.fillRect(0, k * (H * 0.14), W * 0.28, H * 0.07);
    // stitched border
    g.strokeStyle = 'rgba(96,76,52,0.55)'; g.lineWidth = 5; g.strokeRect(8, 8, W - 16, H - 16);
    g.setLineDash([10, 8]); g.strokeStyle = 'rgba(110,90,62,0.45)'; g.lineWidth = 2;
    g.strokeRect(18, 18, W - 36, H - 36); g.setLineDash([]);
    // brass grommets along hoist
    for (const y of [40, H / 2, H - 40]) {
      g.fillStyle = '#b89245'; g.beginPath(); g.arc(28, y, 10, 0, 7); g.fill();
      g.fillStyle = '#3b3024'; g.beginPath(); g.arc(28, y, 5, 0, 7); g.fill();
    }
  } else if (kind === 'fish') {
    g.fillStyle = '#285778'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8e2d0';
    g.beginPath(); g.ellipse(W * 0.55, H * 0.5, W * 0.23, H * 0.16, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(W * 0.34, H * 0.5); g.lineTo(W * 0.20, H * 0.32); g.lineTo(W * 0.20, H * 0.68); g.closePath(); g.fill();
    g.fillStyle = '#285778'; g.beginPath(); g.arc(W * 0.69, H * 0.46, 11, 0, 7); g.fill();
    g.strokeStyle = 'rgba(232,226,208,0.75)'; g.lineWidth = 10; g.strokeRect(14, 14, W - 28, H - 28);
  } else if (kind === 'distress') {
    g.fillStyle = '#d4a52d'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1d1c1a'; g.fillRect(0, H / 2, W, H / 2);
    // reversed distress pennant + ragged wear
    g.fillStyle = '#a62e26'; g.fillRect(W * 0.42, H * 0.38, W * 0.16, H * 0.24);
    for (let k = 0; k < 22; k++) {
      g.fillStyle = 'rgba(58,44,26,0.22)';
      g.fillRect(r() * W, r() * H, 4 + r() * 22, 2 + r() * 8);
    }
  } else if (kind === 'black') {
    g.fillStyle = '#141416'; g.fillRect(0, 0, W, H);
    // crossed bones
    g.save(); g.strokeStyle = '#e9e3d0'; g.lineCap = 'round'; g.lineWidth = 24;
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(W * 0.5 - s * W * 0.28, H * 0.29);
      g.lineTo(W * 0.5 + s * W * 0.28, H * 0.78); g.stroke();
      for (const [ex, ey] of [[W * 0.5 - s * W * 0.28, H * 0.29], [W * 0.5 + s * W * 0.28, H * 0.78]]) {
        g.beginPath(); g.arc(ex - 10, ey - 8, 13, 0, 7); g.fill();
        g.beginPath(); g.arc(ex + 10, ey + 8, 13, 0, 7); g.fill();
      }
    }
    g.restore();
    // detailed skull (cranium, cheekbones, jaw, teeth, eye sockets, nasal cavity)
    const sx = W * 0.5, sy = H * 0.42, sr = W * 0.15;
    g.fillStyle = '#f0ead8'; g.strokeStyle = '#26231f'; g.lineWidth = 6;
    g.beginPath(); g.ellipse(sx, sy - sr * 0.15, sr, sr * 0.92, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(sx - sr * 0.52, sy + sr * 0.48, sr * 1.04, sr * 0.48, sr * 0.14); g.fill(); g.stroke();
    g.fillStyle = '#161618';
    for (const s of [-1, 1]) {
      g.beginPath(); g.ellipse(sx + s * sr * 0.40, sy - sr * 0.05, sr * 0.25, sr * 0.28, s * 0.14, 0, 7); g.fill();
    }
    g.beginPath(); g.moveTo(sx, sy + sr * 0.12); g.lineTo(sx - sr * 0.13, sy + sr * 0.40);
    g.lineTo(sx + sr * 0.13, sy + sr * 0.40); g.closePath(); g.fill();
    g.strokeStyle = '#161618'; g.lineWidth = 4;
    for (let k = -2; k <= 2; k++) {
      g.beginPath(); g.moveTo(sx + k * sr * 0.18, sy + sr * 0.52);
      g.lineTo(sx + k * sr * 0.18, sy + sr * 0.92); g.stroke();
    }
    g.strokeStyle = 'rgba(220,214,196,0.32)'; g.lineWidth = 4; g.strokeRect(12, 12, W - 24, H - 24);
  }
  // canvas weave + weathering over all flags
  for (let y = 0; y < H; y += 4) {
    g.fillStyle = 'rgba(255,250,236,0.035)'; g.fillRect(0, y, W, 1.5);
    g.fillStyle = 'rgba(20,16,12,0.035)'; g.fillRect(0, y + 2, W, 1.5);
  }
  for (let x = 0; x < W; x += 4) g.fillStyle = 'rgba(20,16,12,0.025)', g.fillRect(x, 0, 1.5, H);
  for (let i = 0; i < 800; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(240,232,212,0.04)' : 'rgba(24,20,14,0.07)';
    g.fillRect(r() * W, r() * H, 2 + r() * 12, 1 + r() * 5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

export const PM = {
  deck:    pbr(makeMaps((g, h, r) => oak(g, h, r, false), 101, 2, 8, 0.84, 0.55), { name: 'deck' }),
  hull:    pbr(makeMaps((g, h, r) => oak(g, h, r, true), 202, 3, 2, 0.90, 0.60), { name: 'hull' }),
  mast:    pbr(makeMaps((g, h, r) => oak(g, h, r, false), 303, 1, 4, 0.78, 0.50), { name: 'mast' }),
  sail:    pbr(makeMaps((g, h, r) => canvas(g, h, r, '#d8cbb0'), 404, 2, 2, 0.94, 0.32),
              { side: THREE.DoubleSide, name: 'sail' }),
  rope:    pbr(makeMaps(rope, 505, 1, 8, 0.96, 0.65), { name: 'rope' }),
  iron:    pbr(makeMaps(iron, 606, 1, 1, 0.58, 0.55), { metalness: 0.72, name: 'iron' }),
  brass:   pbr(makeMaps(brass, 707, 1, 1, 0.34, 0.30), { metalness: 0.82, name: 'brass' }),
  stone:   pbr(makeMaps(stone, 808, 2, 2, 0.92, 0.65), { name: 'stone' }),
  parch:   pbr(makeMaps(parchment, 909, 1, 1, 0.92, 0.18), { name: 'parch' }),
  water:   pbr(makeMaps(ocean, 1111, 14, 14, 0.16, 0.95), { metalness: 0.10, name: 'water' }),
  copper:  new THREE.MeshStandardMaterial({ color: '#4b7a6c', roughness: 0.58, metalness: 0.62 }),
  dark:    new THREE.MeshStandardMaterial({ color: '#191714', roughness: 0.95 }),
  leather: new THREE.MeshStandardMaterial({ color: '#5b3c24', roughness: 0.86 }),
  red:     new THREE.MeshStandardMaterial({ color: '#9e2f29', roughness: 0.78 }),
  blue:    new THREE.MeshStandardMaterial({ color: '#2d5576', roughness: 0.78 }),
  cream:   new THREE.MeshStandardMaterial({ color: '#e8dec6', roughness: 0.88 }),
  foam:    new THREE.MeshStandardMaterial({ color: '#d7e9ec', roughness: 0.9, transparent: true, opacity: 0.72,
             depthWrite: false, side: THREE.DoubleSide }),
};

export const FLAGS = {
  trade: new THREE.MeshStandardMaterial({ map: flagCanvas('trade'), roughness: 0.92, side: THREE.DoubleSide }),
  fish:  new THREE.MeshStandardMaterial({ map: flagCanvas('fish'), roughness: 0.92, side: THREE.DoubleSide }),
  distress: new THREE.MeshStandardMaterial({ map: flagCanvas('distress'), roughness: 0.94, side: THREE.DoubleSide }),
  black: new THREE.MeshStandardMaterial({ map: flagCanvas('black'), roughness: 0.92, side: THREE.DoubleSide }),
};

// ---------- foam / wake texture (crisp, no blur) ----------
export function makeFoamTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d'), r = rng(4242);
  g.clearRect(0, 0, 512, 128);
  for (let i = 0; i < 2600; i++) {
    const x = r() * 512, y = 64 + (r() - 0.5) * 2 * (12 + 46 * Math.sin(Math.PI * x / 512));
    g.fillStyle = `rgba(232,246,248,${0.10 + r() * 0.55})`;
    g.beginPath(); g.ellipse(x, y, 1 + r() * 9, 0.7 + r() * 3, 0, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
