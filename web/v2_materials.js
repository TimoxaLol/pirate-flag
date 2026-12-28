// «Пираты и флаги» v2 — procedural PBR materials, painted skies, animated ocean shader, flags.
// Raw albedo + explicit height -> Sobel normal + roughness. No blur/bloom/SSAO/DOF/haze/FXAA.
import * as THREE from './lib/three.module.js';
import { rng, cv, pair } from './pirate_base.js';
import { imgMat, imgMatDetail } from './tex.js';

const QA = typeof location !== 'undefined' && new URLSearchParams(location.search).has('qa');
const PXS = QA ? 512 : 1024;

function pbr(painter, seed, rough = 0.85, strength = 0.55, extra = {}) {
  const S = PXS;
  const [ac, ag] = cv(S, S), [hc, hg] = cv(S, S);
  painter(ag, hg, rng(seed));
  const maps = pair(ac, seed, strength, 1, 1, rough, hc, S);
  return new THREE.MeshStandardMaterial({ ...maps, roughness: 1.0, metalness: 0.0, ...extra });
}

// ===================== painters =====================

// horizontal planks: u along plank, v across planks (tile = 2.4 m x 2.4 m, 8 planks -> 30 cm)
function planks(base, opt = {}) {
  const { tone = [255, 240, 214], seam = 'rgba(16,11,8,0.9)', n = 8, wear = 0.5, chips = false, dark = 'rgba(20,13,8,', light = 'rgba(250,235,205,' } = opt;
  return (g, h, r) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    h.fillStyle = '#6e6e6e'; h.fillRect(0, 0, 512, 512);
    const ph = 512 / n;
    for (let i = 0; i < n; i++) {
      const y0 = i * ph;
      const v = (r() - 0.5) * 30;
      g.fillStyle = v > 0 ? `rgba(${tone[0]},${tone[1]},${tone[2]},${Math.abs(v) / 160})` : `rgba(0,0,0,${Math.abs(v) / 130})`;
      g.fillRect(0, y0, 512, ph);
      // butt joints staggered
      for (const fx of [(i * 0.37 + 0.13) % 1, (i * 0.61 + 0.55) % 1]) {
        const jx = fx * 512;
        g.fillStyle = seam; g.fillRect(jx - 1.5, y0, 3, ph);
        h.fillStyle = '#222'; h.fillRect(jx - 1.5, y0, 3, ph);
        for (const dx of [-9, 9]) for (const yy of [y0 + ph * 0.28, y0 + ph * 0.72]) {
          g.fillStyle = 'rgba(16,12,9,0.7)'; g.beginPath(); g.arc(jx + dx, yy, 2.0, 0, 7); g.fill();
          h.fillStyle = '#dcdcdc'; h.beginPath(); h.arc(jx + dx, yy, 2.0, 0, 7); h.fill();
        }
      }
      // grain
      for (let k = 0; k < 22; k++) {
        const yy = y0 + r() * ph, x0 = r() * 512, len = 50 + r() * 210;
        const up = r() > 0.75;
        g.strokeStyle = up ? `${light}${0.05 + r() * 0.08})` : `${dark}${0.08 + r() * 0.16})`;
        g.lineWidth = 0.7 + r() * 2.0;
        g.beginPath(); g.moveTo(x0, yy);
        g.bezierCurveTo(x0 + len * 0.33, yy + (r() - 0.5) * 5, x0 + len * 0.66, yy + (r() - 0.5) * 5, x0 + len, yy + (r() - 0.5) * 3);
        g.stroke();
        const hc = r() > 0.5 ? 150 : 92; h.strokeStyle = `rgba(${hc},${hc},${hc},0.3)`; h.lineWidth = 1 + r() * 1.4; h.stroke();
      }
      // knots
      if (r() < 0.6) {
        const kx = r() * 512, ky = y0 + ph * (0.3 + r() * 0.4);
        for (let rr = 2; rr < 12; rr += 3.2) {
          g.strokeStyle = 'rgba(20,13,7,0.5)'; g.lineWidth = 1.8;
          g.beginPath(); g.ellipse(kx, ky, rr * 1.8, rr * 0.8, 0, 0, 7); g.stroke();
        }
        h.fillStyle = '#484848'; h.beginPath(); h.ellipse(kx, ky, 9, 4.5, 0, 0, 7); h.fill();
      }
      // wear / chipped paint showing raw wood
      const nW = Math.floor(wear * 24);
      for (let k = 0; k < nW; k++) {
        const wx = r() * 512, wy = y0 + 2 + r() * (ph - 4), rx = 2 + r() * 15, ry = 1 + r() * 3.2;
        g.fillStyle = chips ? 'rgba(74,54,34,0.62)' : (r() > 0.5 ? 'rgba(225,214,192,0.16)' : 'rgba(20,14,10,0.20)');
        g.beginPath(); g.ellipse(wx, wy, rx, ry, (r() - 0.5) * 0.5, 0, 7); g.fill();
        h.fillStyle = chips ? 'rgba(40,40,40,0.5)' : 'rgba(40,40,40,0.28)';
        h.beginPath(); h.ellipse(wx, wy, rx, ry, 0, 0, 7); h.fill();
      }
      // caulk seam
      g.fillStyle = seam; g.fillRect(0, y0 - 1.7, 512, 3.4);
      h.fillStyle = '#1c1c1c'; h.fillRect(0, y0 - 2.2, 512, 4.4);
      h.fillStyle = 'rgba(255,255,255,0.20)'; h.fillRect(0, y0 + 2.2, 512, 2);
    }
  };
}

// vertical timber grain (masts, spars, beams)
function timber(base, dark = 'rgba(24,16,9,', light = 'rgba(240,220,180,') {
  return (g, h, r) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    h.fillStyle = '#808080'; h.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 130; k++) {
      const x = r() * 512, y0 = r() * 512, len = 80 + r() * 360;
      const up = r() > 0.7;
      g.strokeStyle = up ? `${light}${0.05 + r() * 0.10})` : `${dark}${0.08 + r() * 0.20})`;
      g.lineWidth = 0.8 + r() * 2.4;
      g.beginPath(); g.moveTo(x, y0); g.bezierCurveTo(x + (r() - 0.5) * 8, y0 + len * 0.3, x + (r() - 0.5) * 8, y0 + len * 0.7, x + (r() - 0.5) * 4, y0 + len + 512); g.stroke();
    }
    for (let k = 0; k < 7; k++) {
      const x = r() * 512, y = r() * 512;
      g.fillStyle = 'rgba(22,14,8,0.55)'; g.beginPath(); g.ellipse(x, y, 7, 4, 0, 0, 7); g.fill();
    }
  };
}

// sailcloth: vertical cloths, stitched seams, reef band with reef points, stains, patches
function sailcloth(base = '#e7dcc2') {
  return (g, h, r) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    h.fillStyle = '#8c8c8c'; h.fillRect(0, 0, 512, 512);
    for (let x = 0; x <= 512; x += 64) {
      g.fillStyle = 'rgba(96,78,52,0.24)'; g.fillRect(x - 2, 0, 4, 512);
      h.fillStyle = 'rgba(50,50,50,0.55)'; h.fillRect(x - 2.5, 0, 5, 512);
      g.strokeStyle = 'rgba(250,244,226,0.55)'; g.lineWidth = 1.4; g.setLineDash([5, 4]);
      for (const dx of [-5, 5]) { g.beginPath(); g.moveTo(x + dx, 0); g.lineTo(x + dx, 512); g.stroke(); }
      g.setLineDash([]);
    }
    // horizontal seam + reef band (upper part of cloth tile)
    for (const y of [140, 380]) {
      g.fillStyle = 'rgba(96,78,52,0.22)'; g.fillRect(0, y - 2.5, 512, 5);
      h.fillStyle = 'rgba(60,60,60,0.5)'; h.fillRect(0, y - 3, 512, 6);
    }
    // reef points: short hanging cords
    for (let x = 22; x < 512; x += 44) {
      g.strokeStyle = 'rgba(88,70,46,0.75)'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(x, 140); g.lineTo(x + 2, 176); g.stroke();
      g.fillStyle = 'rgba(88,70,46,0.85)'; g.beginPath(); g.arc(x + 2, 178, 2.6, 0, 7); g.fill();
    }
    // weave noise
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = r() > 0.5 ? `rgba(255,250,235,${0.03 + r() * 0.05})` : `rgba(92,74,48,${0.02 + r() * 0.06})`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 5, 1 + r() * 2);
      if (i % 3 === 0) { h.fillStyle = 'rgba(200,200,200,0.25)'; h.fillRect(r() * 512, r() * 512, 2, 1); }
    }
    // stains & patches
    for (let i = 0; i < 26; i++) {
      const x = r() * 512, y = r() * 512, rx = 10 + r() * 44, ry = 6 + r() * 24;
      g.fillStyle = `rgba(122,100,64,${0.03 + r() * 0.07})`;
      g.beginPath(); g.ellipse(x, y, rx, ry, r() * 3, 0, 7); g.fill();
    }
    for (let i = 0; i < 3; i++) {
      const x = 40 + r() * 400, y = 60 + r() * 380, w = 34 + r() * 26, hh = 28 + r() * 22;
      g.fillStyle = 'rgba(196,178,142,0.55)'; g.fillRect(x, y, w, hh);
      g.strokeStyle = 'rgba(96,78,52,0.7)'; g.lineWidth = 2; g.setLineDash([4, 3]); g.strokeRect(x + 2, y + 2, w - 4, hh - 4); g.setLineDash([]);
    }
  };
}

function rope(g, h, r) {
  g.fillStyle = '#9c8051'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#909090'; h.fillRect(0, 0, 512, 512);
  for (let i = -40; i < 80; i++) {
    const x = i * 18;
    g.strokeStyle = 'rgba(48,34,18,0.38)'; g.lineWidth = 7; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 240, 512); g.stroke();
    g.strokeStyle = 'rgba(228,202,152,0.34)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x + 6, 0); g.lineTo(x + 246, 512); g.stroke();
    h.strokeStyle = 'rgba(40,40,40,0.65)'; h.lineWidth = 7; h.beginPath(); h.moveTo(x, 0); h.lineTo(x + 240, 512); h.stroke();
    h.strokeStyle = 'rgba(225,225,225,0.65)'; h.lineWidth = 5; h.beginPath(); h.moveTo(x + 6, 0); h.lineTo(x + 246, 512); h.stroke();
  }
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(245,225,180,0.12)' : 'rgba(40,28,14,0.16)';
    g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 4);
  }
}

function iron(g, h, r) {
  g.fillStyle = '#2c3034'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#9c9c9c'; h.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = r() * 512, y = r() * 512, rad = 0.6 + r() * 2.4, li = r() > 0.52;
    g.fillStyle = li ? `rgba(140,146,152,${0.04 + r() * 0.16})` : `rgba(10,12,14,${0.06 + r() * 0.24})`;
    g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    const hv = li ? 185 : 95; h.fillStyle = `rgba(${hv},${hv},${hv},0.5)`; h.beginPath(); h.arc(x, y, rad, 0, 7); h.fill();
  }
  for (let i = 0; i < 36; i++) {
    g.fillStyle = `rgba(112,66,34,${0.06 + r() * 0.14})`;
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 4 + r() * 20, 3 + r() * 12, r() * 3, 0, 7); g.fill();
  }
}

function brass(g, h, r) {
  const gr = g.createLinearGradient(0, 0, 512, 512);
  gr.addColorStop(0, '#a67d38'); gr.addColorStop(0.5, '#ddb35b'); gr.addColorStop(1, '#96702e');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#b8b8b8'; h.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3200; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(255,238,182,${0.03 + r() * 0.10})` : `rgba(78,52,18,${0.04 + r() * 0.12})`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 5, 1 + r() * 2);
  }
}

// ashlar stone blocks for quay / fort / lighthouse base
function stoneBlocks(base = '#8d8474') {
  return (g, h, r) => {
    g.fillStyle = '#4d473d'; g.fillRect(0, 0, 512, 512);
    h.fillStyle = '#202020'; h.fillRect(0, 0, 512, 512);
    const rows = 6, bh = 512 / rows;
    for (let row = 0; row < rows; row++) {
      const bw = 96 + (row % 3) * 22, off = (row % 2) ? -bw * 0.47 : 0;
      for (let col = -1; col < 8; col++) {
        const x = col * bw + off, y = row * bh;
        const toneShift = (r() - 0.5) * 16;
        g.fillStyle = shadeHex(base, toneShift);
        g.fillRect(x + 2.5, y + 2.5, bw - 5, bh - 5);
        const hv = 168 + Math.floor(r() * 40);
        h.fillStyle = `rgb(${hv},${hv},${hv})`; h.fillRect(x + 2.5, y + 2.5, bw - 5, bh - 5);
        for (let k = 0; k < 46; k++) {
          g.fillStyle = r() > 0.5 ? `rgba(255,248,228,${0.03 + r() * 0.07})` : `rgba(28,24,18,${0.04 + r() * 0.12})`;
          g.fillRect(x + 4 + r() * (bw - 8), y + 4 + r() * (bh - 8), 1 + r() * 7, 1 + r() * 3);
        }
        g.fillStyle = 'rgba(255,248,230,0.16)'; g.fillRect(x + 2.5, y + 2.5, bw - 5, 3);
        h.fillStyle = 'rgba(255,255,255,0.3)'; h.fillRect(x + 2.5, y + 2.5, bw - 5, 3);
      }
    }
  };
}

function cobbles(g, h, r) {
  g.fillStyle = '#3b352d'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#1e1e1e'; h.fillRect(0, 0, 512, 512);
  const rows = 8, rh = 512 / rows;
  for (let row = 0; row < rows; row++) {
    for (let col = -1; col < 8; col++) {
      const x = col * 72 + (row % 2 ? 36 : 0) + (r() - 0.5) * 6, y = row * rh + (r() - 0.5) * 5;
      const w = 60 + r() * 8, hh = rh - 12 + r() * 6;
      const l = 40 + r() * 16;
      g.fillStyle = `hsl(${30 + r() * 14},${8 + r() * 9}%,${l}%)`;
      g.beginPath(); g.roundRect(x + 6, y + 6, w, hh, 14); g.fill();
      g.fillStyle = 'rgba(255,246,226,0.10)'; g.beginPath(); g.roundRect(x + 10, y + 8, w - 10, hh * 0.42, 12); g.fill();
      const hv = 150 + Math.floor(r() * 70);
      h.fillStyle = `rgb(${hv},${hv},${hv})`; h.beginPath(); h.roundRect(x + 6, y + 6, w, hh, 14); h.fill();
    }
  }
}

function roofTiles(g, h, r) {
  g.fillStyle = '#8a3f28'; g.fillRect(0, 0, 512, 512);
  h.fillStyle = '#5a5a5a'; h.fillRect(0, 0, 512, 512);
  const rows = 8, rh = 512 / rows;
  for (let row = 0; row < rows; row++) {
    for (let col = -1; col < 12; col++) {
      const x = col * 48 + (row % 2 ? 24 : 0), y = row * rh;
      const l = 42 + r() * 14;
      const gr = g.createLinearGradient(0, y, 0, y + rh);
      gr.addColorStop(0, `hsl(${14 + r() * 8},${52 + r() * 12}%,${l + 10}%)`);
      gr.addColorStop(1, `hsl(${12 + r() * 8},${50 + r() * 10}%,${l - 8}%)`);
      g.fillStyle = gr;
      g.beginPath(); g.roundRect(x + 2, y + 1, 44, rh + 6, [2, 2, 20, 20]); g.fill();
      g.fillStyle = 'rgba(30,12,6,0.35)'; g.fillRect(x, y, 3, rh);
      g.fillStyle = 'rgba(255,214,170,0.16)'; g.fillRect(x + 6, y + 3, 30, 4);
      const hv = 150 + Math.floor(r() * 60); h.fillStyle = `rgb(${hv},${hv},${hv})`;
      h.beginPath(); h.roundRect(x + 2, y + 1, 44, rh + 6, [2, 2, 20, 20]); h.fill();
    }
  }
}

function shadeHex(hex, d) {
  const n = parseInt(hex.slice(1), 16);
  const cl = (v) => Math.max(0, Math.min(255, Math.round(v + d)));
  return `rgb(${cl((n >> 16) & 255)},${cl((n >> 8) & 255)},${cl(n & 255)})`;
}

// facade tile = one window bay (2.6 m wide x 3.0 m tall)
function facade(base, shutter, flower = false) {
  return (g, h, r) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    h.fillStyle = '#8a8a8a'; h.fillRect(0, 0, 512, 512);
    // plaster mottling
    for (let i = 0; i < 70; i++) {
      const x = r() * 512, y = r() * 512, rad = 16 + r() * 70;
      g.fillStyle = r() > 0.5 ? `rgba(255,250,238,${0.03 + r() * 0.06})` : `rgba(86,64,40,${0.03 + r() * 0.07})`;
      g.beginPath(); g.ellipse(x, y, rad, rad * 0.55, r() * 3, 0, 7); g.fill();
    }
    // subtle horizontal floor band at bottom
    g.fillStyle = 'rgba(80,60,40,0.28)'; g.fillRect(0, 506, 512, 6);
    // window surround
    g.fillStyle = 'rgba(246,238,220,0.92)'; g.fillRect(140, 70, 232, 372);
    h.fillStyle = '#b4b4b4'; h.fillRect(140, 70, 232, 372);
    g.fillStyle = 'rgba(70,54,36,0.35)'; g.fillRect(140, 70, 232, 8); g.fillRect(140, 70, 8, 372);
    // glass
    const gl = g.createLinearGradient(152, 84, 360, 430);
    gl.addColorStop(0, '#7ea4bd'); gl.addColorStop(0.45, '#3b5c74'); gl.addColorStop(1, '#1e3346');
    g.fillStyle = gl; g.fillRect(152, 84, 208, 346);
    // reflections
    g.fillStyle = 'rgba(230,244,255,0.20)';
    g.beginPath(); g.moveTo(152, 190); g.lineTo(250, 84); g.lineTo(300, 84); g.lineTo(152, 280); g.closePath(); g.fill();
    // muntins
    g.fillStyle = 'rgba(240,234,220,0.92)';
    g.fillRect(252, 84, 8, 346); g.fillRect(152, 198, 208, 7); g.fillRect(152, 314, 208, 7);
    // curtains hint
    g.fillStyle = 'rgba(238,222,190,0.35)'; g.fillRect(156, 88, 34, 150); g.fillRect(322, 88, 34, 150);
    // shutters
    for (const sx of [52, 380]) {
      g.fillStyle = shutter; g.fillRect(sx, 72, 80, 368);
      h.fillStyle = '#9e9e9e'; h.fillRect(sx, 72, 80, 368);
      g.fillStyle = 'rgba(20,14,10,0.28)';
      for (let y = 86; y < 436; y += 16) g.fillRect(sx + 8, y, 64, 5);
      g.strokeStyle = 'rgba(20,14,10,0.55)'; g.lineWidth = 4; g.strokeRect(sx + 2, 74, 76, 364);
      g.fillStyle = 'rgba(255,240,210,0.16)'; g.fillRect(sx + 4, 74, 6, 364);
    }
    // sill
    g.fillStyle = 'rgba(240,232,214,0.95)'; g.fillRect(118, 438, 286, 20);
    g.fillStyle = 'rgba(60,44,30,0.4)'; g.fillRect(118, 458, 286, 7);
    if (flower) {
      g.fillStyle = '#5a3d24'; g.fillRect(150, 424, 214, 22);
      for (let x = 156; x < 358; x += 13) {
        g.fillStyle = r() > 0.45 ? '#3d6b2f' : (r() > 0.5 ? '#c73a34' : '#e8c24a');
        g.beginPath(); g.arc(x + r() * 6, 418 + r() * 8, 7 + r() * 4, 0, 7); g.fill();
      }
    }
  };
}

function noiseHeight(g, h, r) {
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  const comps = [];
  for (let i = 0; i < 14; i++) comps.push({ nx: Math.floor(1 + r() * 5), ny: Math.floor(1 + r() * 5), ph: r() * 6.28, a: 1 / (1 + i * 0.35) });
  const ac = g.getImageData(0, 0, g.canvas.width, g.canvas.height), ad = ac.data;
  const S = g.canvas.width;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0, wsum = 0;
    const u = x / S, w = y / S;
    for (const c of comps) {
      v += Math.sin((c.nx * u + c.ny * w) * Math.PI * 2 + c.ph) * c.a;
      wsum += c.a;
    }
    const k = Math.floor(128 + 100 * v / wsum);
    const i = (y * S + x) * 4;
    ad[i] = ad[i + 1] = ad[i + 2] = k; ad[i + 3] = 255;
  }
  g.putImageData(ac, 0, 0);
  h.getImageData(0, 0, 1, 1);
}

// ===================== construction =====================

let _mats = null;
export function getM() {
  if (_mats) return _mats;
  const M = {
    // photographed CC0 PBR sets (real grain, real normal relief) tinted per material
    deck:      imgMat('wood_floor_deck', { tint: '#d3bfa0', roughness: 0.9, normalScale: 1.25 }),
    deckDark:  imgMat('old_planks_02', { tint: '#b29c82', roughness: 0.92, normalScale: 1.25 }),
    hullDark:  imgMat('weathered_brown_planks', { tint: '#7d6753', roughness: 0.92, normalScale: 1.3 }),
    hullBlack: imgMat('weathered_brown_planks', { tint: '#3c3835', roughness: 0.88, normalScale: 1.3 }),
    hullOchre: imgMat('weathered_planks', { tint: '#dba75c', roughness: 0.86, normalScale: 1.35 }),
    hullRed:   imgMat('weathered_planks', { tint: '#c25c40', roughness: 0.86, normalScale: 1.35 }),
    hullCream: imgMat('weathered_planks', { tint: '#eddcbc', roughness: 0.88, normalScale: 1.25 }),
    hullGreen: imgMat('weathered_planks', { tint: '#5f8c73', roughness: 0.86, normalScale: 1.35 }),
    insideRed: imgMat('weathered_planks', { tint: '#9c4e3a', roughness: 0.9, normalScale: 1.15 }),
    insideCream: imgMat('wooden_planks', { tint: '#e0d0b0', roughness: 0.9, normalScale: 1.15 }),
    mast:      imgMat('old_planks_02', { tint: '#cfa87c', roughness: 0.86, normalScale: 1.25 }),
    mastDark:  imgMat('old_planks_02', { tint: '#9c7a56', roughness: 0.9, normalScale: 1.25 }),
    beam:      imgMat('wooden_planks', { tint: '#b6906a', roughness: 0.9, normalScale: 1.2 }),
    sail:      (() => { const [sc, sg] = cv(1024, 1024), [hc, hg] = cv(1024, 1024); sailcloth('#fff4dc')(sg, hg, rng(401)); return imgMatDetail('rough_linen', sc, { tint: '#fff2d6', side: THREE.DoubleSide, normalScale: 1.0 }); })(),
    goldTrim:  pbr(brass, 701, 0.32, 0.30, { metalness: 0.85 }),
    rope:      pbr(rope, 501, 0.96, 0.65),
    iron:      imgMat('rusty_metal_02', { tint: '#6a6a70', roughness: 0.9, metalness: 0.45, normalScale: 1.1 }),
    brass:     pbr(brass, 701, 0.32, 0.30, { metalness: 0.85 }),
    stone:     pbr(stoneBlocks('#9a9080'), 801, 0.92, 0.65),
    stoneOld:  pbr(stoneBlocks('#847c6c'), 802, 0.94, 0.65),
    cobble:    pbr(cobbles, 803, 0.9, 0.6),
    roof:      pbr(roofTiles, 804, 0.88, 0.55),
    plaster:   pbr(facade('#efe0c2', '#3f6a48', true), 811, 0.9, 0.35),
    plaster2:  pbr(facade('#e3b96b', '#6b4526', false), 812, 0.9, 0.35),
    plaster3:  pbr(facade('#e09a7c', '#2f6470', true), 813, 0.9, 0.35),
    plaster4:  pbr(facade('#f2ede2', '#395a86', false), 814, 0.9, 0.35),
    plaster5:  pbr(facade('#e8c0ac', '#4c3a2a', true), 815, 0.9, 0.35),
    plasterW:  pbr(facade('#e9dcc6', '#5c452c', false), 816, 0.9, 0.35),
    copper:    new THREE.MeshStandardMaterial({ color: '#4d7f6e', roughness: 0.5, metalness: 0.65 }),
    dark:      new THREE.MeshStandardMaterial({ color: '#171513', roughness: 0.95 }),
    tar:       new THREE.MeshStandardMaterial({ color: '#1d1916', roughness: 0.72 }),
    leather:   new THREE.MeshStandardMaterial({ color: '#5b3c24', roughness: 0.82 }),
    red:       new THREE.MeshStandardMaterial({ color: '#9e2f29', roughness: 0.78 }),
    redBright: new THREE.MeshStandardMaterial({ color: '#c23b2e', roughness: 0.7 }),
    blue:      new THREE.MeshStandardMaterial({ color: '#2d5576', roughness: 0.78 }),
    cream:     new THREE.MeshStandardMaterial({ color: '#e8dec6', roughness: 0.88 }),
    white:     new THREE.MeshStandardMaterial({ color: '#f0ebe0', roughness: 0.86 }),
    glass:     new THREE.MeshStandardMaterial({ color: '#35546a', roughness: 0.12, metalness: 0.55 }),
    glassWarm: new THREE.MeshStandardMaterial({ color: '#ffd691', emissive: '#ff9f3e', emissiveIntensity: 1.6, roughness: 0.3 }),
    leaf:      new THREE.MeshStandardMaterial({ color: '#3d6334', roughness: 0.95, flatShading: true }),
    leafDark:  new THREE.MeshStandardMaterial({ color: '#294a2d', roughness: 0.95, flatShading: true }),
    trunk:     imgMat('brown_planks_03', { tint: '#8a6848', roughness: 0.95 }),
    rock:      imgMat('low_tide_rocks', { tint: '#b3a896', roughness: 0.96, normalScale: 1.4 }),
    sand:      new THREE.MeshStandardMaterial({ color: '#c9b58c', roughness: 0.95 }),
    lampPost:  new THREE.MeshStandardMaterial({ color: '#2a2826', roughness: 0.7, metalness: 0.4 }),
    smoke:     new THREE.MeshStandardMaterial({ color: '#e9e5dc', roughness: 1.0, flatShading: true, transparent: true, opacity: 0.92 }),
    chart:     null, // set below
  };
  _mats = M;
  return M;
}

// ===================== flags =====================
export function flagCanvas(kind, W = 1024, H = 640) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); const r = rng(kind.length * 991 + 17);
  const border = (col = 'rgba(70,52,34,0.6)') => { g.strokeStyle = col; g.lineWidth = 7; g.strokeRect(9, 9, W - 18, H - 18); };
  if (kind === 'trade') {
    g.fillStyle = '#ece5d3'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ae2c26';
    g.fillRect(W * 0.425, 0, W * 0.15, H);
    g.fillRect(0, H * 0.405, W, H * 0.19);
    // canton: striped merchant jack
    g.fillStyle = '#ece5d3'; g.fillRect(0, 0, W * 0.30, H * 0.34);
    g.fillStyle = '#b3352c';
    for (let k = 0; k < 5; k++) g.fillRect(0, k * H * 0.068 + H * 0.012, W * 0.30, H * 0.034);
    border();
  } else if (kind === 'fish') {
    g.fillStyle = '#204f74'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ede7d4';
    g.beginPath(); g.ellipse(W * 0.56, H * 0.5, W * 0.25, H * 0.17, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(W * 0.33, H * 0.5); g.lineTo(W * 0.17, H * 0.30); g.lineTo(W * 0.17, H * 0.70); g.closePath(); g.fill();
    g.fillStyle = '#204f74'; g.beginPath(); g.arc(W * 0.71, H * 0.45, 14, 0, 7); g.fill();
    g.strokeStyle = '#204f74'; g.lineWidth = 10; g.beginPath(); g.arc(W * 0.60, H * 0.50, 50, 0.5, 2.4); g.stroke();
    g.strokeStyle = 'rgba(237,231,212,0.8)'; g.lineWidth = 12; g.strokeRect(18, 18, W - 36, H - 36);
  } else if (kind === 'distress') {
    g.fillStyle = '#e0b02e'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1d1c1a'; g.fillRect(0, H * 0.5, W, H * 0.5);
    // inverted distress mark: red square + upside-down device
    g.fillStyle = '#a82e26'; g.fillRect(W * 0.40, H * 0.34, W * 0.20, H * 0.32);
    g.fillStyle = '#f2ead6';
    g.beginPath(); g.moveTo(W * 0.50, H * 0.66); g.lineTo(W * 0.44, H * 0.38); g.lineTo(W * 0.56, H * 0.38); g.closePath(); g.fill();
    g.fillStyle = '#1d1c1a'; g.beginPath(); g.arc(W * 0.50, H * 0.50, 14, 0, 7); g.fill();
    // tattered fly edge
    const rr = rng(77);
    for (let y = 0; y < H; y += 40) {
      g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(W - 30 - rr() * 40, y, 80, 14 + rr() * 12);
    }
    border('rgba(60,44,26,0.55)');
  } else if (kind === 'black') {
    g.fillStyle = '#151517'; g.fillRect(0, 0, W, H);
    g.save(); g.strokeStyle = '#ece6d3'; g.lineCap = 'round'; g.lineWidth = 26;
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(W * 0.5 - s * W * 0.29, H * 0.27);
      g.lineTo(W * 0.5 + s * W * 0.29, H * 0.80); g.stroke();
      for (const [ex, ey] of [[W * 0.5 - s * W * 0.29, H * 0.27], [W * 0.5 + s * W * 0.29, H * 0.80]]) {
        g.fillStyle = '#ece6d3';
        g.beginPath(); g.arc(ex - 12, ey - 8, 15, 0, 7); g.fill();
        g.beginPath(); g.arc(ex + 12, ey + 8, 15, 0, 7); g.fill();
      }
    }
    g.restore();
    const sx = W * 0.5, sy = H * 0.40, sr = W * 0.155;
    g.fillStyle = '#f2ecd9'; g.strokeStyle = '#22201d'; g.lineWidth = 6;
    g.beginPath(); g.ellipse(sx, sy - sr * 0.15, sr, sr * 0.92, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(sx - sr * 0.52, sy + sr * 0.48, sr * 1.04, sr * 0.50, sr * 0.14); g.fill(); g.stroke();
    g.fillStyle = '#141416';
    for (const s of [-1, 1]) g.beginPath(), g.ellipse(sx + s * sr * 0.40, sy - sr * 0.05, sr * 0.25, sr * 0.29, s * 0.14, 0, 7), g.fill();
    g.beginPath(); g.moveTo(sx, sy + sr * 0.12); g.lineTo(sx - sr * 0.13, sy + sr * 0.40); g.lineTo(sx + sr * 0.13, sy + sr * 0.40); g.closePath(); g.fill();
    g.strokeStyle = '#141416'; g.lineWidth = 4;
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(sx + k * sr * 0.18, sy + sr * 0.52); g.lineTo(sx + k * sr * 0.18, sy + sr * 0.94); g.stroke(); }
    g.strokeStyle = 'rgba(214,206,186,0.30)'; g.lineWidth = 5; g.strokeRect(14, 14, W - 28, H - 28);
  } else if (kind === 'navy') {
    g.fillStyle = '#b3302a'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f2ead6'; g.fillRect(W * 0.40, 0, W * 0.20, H * 0.52);
    g.fillStyle = '#2f5f8f'; g.fillRect(0, H * 0.52, W, H * 0.18);
    border();
  } else if (kind === 'royal') {
    g.fillStyle = '#f0e8d2'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#b8322a'; g.fillRect(W * 0.43, 0, W * 0.14, H); g.fillRect(0, H * 0.40, W, H * 0.20);
    g.fillStyle = '#c79a3a'; g.beginPath(); g.arc(W * 0.5, H * 0.5, W * 0.11, 0, 7); g.fill();
    g.fillStyle = '#2f5f8f'; g.beginPath(); g.arc(W * 0.5, H * 0.5, W * 0.07, 0, 7); g.fill();
    border();
  }
  // canvas weave + weathering
  for (let y = 0; y < H; y += 4) { g.fillStyle = 'rgba(255,250,236,0.035)'; g.fillRect(0, y, W, 1.5); g.fillStyle = 'rgba(20,16,12,0.035)'; g.fillRect(0, y + 2, W, 1.5); }
  for (let x = 0; x < W; x += 4) { g.fillStyle = 'rgba(20,16,12,0.025)'; g.fillRect(x, 0, 1.5, H); }
  for (let i = 0; i < 620; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(240,232,212,0.04)' : 'rgba(24,20,14,0.07)';
    g.fillRect(r() * W, r() * H, 2 + r() * 12, 1 + r() * 5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

let _flags = null;
export function getFlags() {
  if (_flags) return _flags;
  const mk = (k) => new THREE.MeshStandardMaterial({ map: flagCanvas(k), roughness: 0.9, side: THREE.DoubleSide });
  _flags = { trade: mk('trade'), fish: mk('fish'), distress: mk('distress'), black: mk('black'), navy: mk('navy'), royal: mk('royal') };
  return _flags;
}

// ===================== skies =====================
export const SKY = {
  morning: {
    top: '#0b2c72', upper: '#1756a6', mid: '#4d94d8', horizon: '#ffe2b6', glowCol: '#ffc272',
    sunCol: '#fff6e2', cloudLit: '#fffbf2', cloudMid: '#f0d6be', cloudSh: '#7878ac',
    seaTop: '#2f7092', seaDeep: '#0e3c5e', az: -38, el: 20, sunSize: 1.15, cloudAmt: 1.3,
    water: { deep: '#0a3f66', shallow: '#27a0b4', hor: '#ffe0b6', zen: '#1d5ca8', sun: '#fff0cc', foam: '#ffffff' },
    env: 1.0, hemi: ['#cfe2f4', '#9a8768', 1.12], sunI: 3.5, sunC: '#ffe6bc', rim: ['#ffd8aa', 0.95],
  },
  noon: {
    top: '#0a3c8c', upper: '#1c64ba', mid: '#6cb0e6', horizon: '#e8f3fa', glowCol: '#fff2cc',
    sunCol: '#fffbea', cloudLit: '#ffffff', cloudMid: '#e2ecf5', cloudSh: '#7a96c0',
    seaTop: '#2a7a9c', seaDeep: '#0d4468', az: 32, el: 54, sunSize: 0.85, cloudAmt: 1.15,
    water: { deep: '#084a74', shallow: '#22a2c0', hor: '#dff0f8', zen: '#1f62b2', sun: '#fffbe8', foam: '#ffffff' },
    env: 1.0, hemi: ['#d8eaf8', '#9a8b70', 1.18], sunI: 3.6, sunC: '#fff6e0', rim: ['#bcd8f0', 0.8],
  },
  golden: {
    top: '#18286a', upper: '#544a94', mid: '#cf6c7c', horizon: '#ffba68', glowCol: '#ff9c46',
    sunCol: '#fff1cf', cloudLit: '#ffeacb', cloudMid: '#efa084', cloudSh: '#65488c',
    seaTop: '#2f6082', seaDeep: '#0d3252', az: -30, el: 13, sunSize: 1.45, cloudAmt: 1.35,
    water: { deep: '#0a2c56', shallow: '#1f7c9a', hor: '#ffb676', zen: '#344c98', sun: '#ffd48c', foam: '#fff4e2' },
    env: 0.95, hemi: ['#d6cadc', '#8e7862', 1.0], sunI: 3.4, sunC: '#ffc078', rim: ['#ffb878', 1.05],
  },
  sunset: {
    top: '#0f1346', upper: '#3a2870', mid: '#a8407a', horizon: '#ff7a44', glowCol: '#ff8838',
    sunCol: '#fff0c4', cloudLit: '#ffc08c', cloudMid: '#d05e78', cloudSh: '#3a2c6c',
    seaTop: '#3a4c7c', seaDeep: '#0c1a3a', az: -22, el: 6, sunSize: 1.9, cloudAmt: 1.35,
    water: { deep: '#081238', shallow: '#3c3a7a', hor: '#ff8646', zen: '#3a2e7c', sun: '#ffb268', foam: '#fff2dc' },
    env: 0.9, hemi: ['#c8b2d4', '#6e5866', 0.92], sunI: 3.2, sunC: '#ff9854', rim: ['#ff9670', 1.1],
  },
};
export function sunDirOf(p) {
  const az = p.az * Math.PI / 180, el = p.el * Math.PI / 180;
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
// soft radial-gradient puff: feathered edge, solid-ish core, no hard cartoon outline
function softPuff(g, x, y, rx, ry, c0, c1, a) {
  if (a <= 0.004 || rx <= 0.3 || ry <= 0.1) return;
  g.save(); g.translate(x, y); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, hexA(c0, a)); gr.addColorStop(0.42, hexA(c0, a * 0.72));
  gr.addColorStop(0.74, hexA(c1, a * 0.30)); gr.addColorStop(1, hexA(c1, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore();
}
// volumetric-looking cumulus: shadowed flat base, mid body, sunlit towers (many soft puffs)
function drawCumulus(g, cx, baseY, width, height, r, p, alpha = 1) {
  const cols = Math.max(5, Math.round(width / (height * 0.30)));
  const puffs = [];
  for (let i = 0; i < cols; i++) {
    const t = (i + 0.5) / cols;
    const env = Math.pow(Math.sin(Math.PI * t), 0.72);
    const levels = 2 + Math.floor(r() * 2 + env * 1.2);
    for (let k = 0; k < levels; k++) {
      const kk = (k + 0.45) / levels;
      const rad = height * (0.24 + 0.20 * r()) * (0.62 + 0.52 * env) * (1.06 - 0.30 * kk);
      const px = cx + (t - 0.5) * width * 0.88 + (r() - 0.5) * height * 0.22;
      const py = baseY - height * 0.05 - kk * height * 0.64 * (0.35 + 0.65 * env) - (r() - 0.5) * height * 0.10;
      puffs.push({ px, py, rx: rad * (1.25 + 0.35 * r()), ry: rad * (0.56 + 0.18 * r()), kk, t });
    }
  }
  puffs.sort((a, b) => b.py - a.py);
  for (const q of puffs) softPuff(g, q.px + height * 0.06, q.py + q.ry * 0.34, q.rx * 1.05, q.ry * 0.95, p.cloudSh, p.cloudSh, 0.60 * alpha);
  for (const q of puffs) softPuff(g, q.px, q.py + q.ry * 0.10, q.rx, q.ry, p.cloudMid, p.cloudSh, 0.68 * alpha);
  for (const q of puffs) {
    const lit = 0.45 + 0.55 * q.kk;
    softPuff(g, q.px - q.rx * 0.12, q.py - q.ry * 0.40, q.rx * 0.68, q.ry * 0.58, p.cloudLit, p.cloudMid, 0.82 * lit * alpha);
  }
}
function wrapX(g, W, x, fn) { for (const dx of [-W, 0, W]) { g.save(); g.translate(x + dx, 0); fn(); g.restore(); } }
const _skyCache = new Map();
export function skyTexture(name) {
  if (_skyCache.has(name)) return _skyCache.get(name);
  const p = SKY[name] || SKY.morning;
  const W = QA ? 1024 : 2048, H = W / 2;
  const U = H / 1024; // scale unit so cloud sizes are resolution independent
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); const r = rng(100 + name.length * 37);
  const isWarm = name === 'golden' || name === 'sunset';
  // --- atmospheric gradient (zenith → horizon → sea) ---
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0.00, p.top); gr.addColorStop(0.14, p.upper); gr.addColorStop(0.30, p.mid);
  gr.addColorStop(0.425, hexA(p.mid, 0.55)); gr.addColorStop(0.425, p.mid);
  gr.addColorStop(0.468, p.horizon); gr.addColorStop(0.498, p.horizon); gr.addColorStop(0.500, p.horizon);
  gr.addColorStop(0.512, p.seaTop); gr.addColorStop(1.0, p.seaDeep);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // subtle horizon glow band wrapping all around
  const hg = g.createLinearGradient(0, H * 0.36, 0, H * 0.50);
  hg.addColorStop(0, hexA(p.horizon, 0)); hg.addColorStop(0.7, hexA(p.glowCol, 0.20)); hg.addColorStop(1, hexA(p.glowCol, 0.34));
  g.fillStyle = hg; g.fillRect(0, H * 0.36, W, H * 0.14);
  // --- sun + realistic scattering halo ---
  const sd = sunDirOf(p);
  const u = ((Math.atan2(sd.z, sd.x) / (Math.PI * 2) + 0.5) % 1 + 1) % 1;
  const v = Math.asin(Math.max(-1, Math.min(1, sd.y))) / Math.PI + 0.5;
  const sx = u * W, sy = (1 - v) * H;
  const stretch = 1 / Math.max(0.3, Math.cos(p.el * Math.PI / 180));
  for (const dx of [-W, 0, W]) {
    g.save(); g.translate(sx + dx, sy); g.scale(stretch, 1);
    let rg = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.34);
    rg.addColorStop(0.00, hexA(p.glowCol, 0.42)); rg.addColorStop(0.14, hexA(p.glowCol, 0.22));
    rg.addColorStop(0.42, hexA(p.glowCol, 0.075)); rg.addColorStop(1, hexA(p.glowCol, 0));
    g.fillStyle = rg; g.beginPath(); g.arc(0, 0, W * 0.34, 0, 7); g.fill();
    rg = g.createRadialGradient(0, 0, 0, 0, 0, H * 0.10 * p.sunSize);
    rg.addColorStop(0, hexA(p.sunCol, 0.98)); rg.addColorStop(0.30, hexA(p.glowCol, 0.80));
    rg.addColorStop(0.68, hexA(p.glowCol, 0.26)); rg.addColorStop(1, hexA(p.glowCol, 0));
    g.fillStyle = rg; g.beginPath(); g.arc(0, 0, H * 0.10 * p.sunSize, 0, 7); g.fill();
    g.fillStyle = p.sunCol; g.beginPath(); g.arc(0, 0, H * 0.019 * p.sunSize, 0, 7); g.fill();
    g.restore();
  }
  // --- high cirrus / cirrostratus veil (0.15..0.36 of the sky dome, never over the zenith) ---
  g.save();
  const nCir = 46;
  for (let i = 0; i < nCir; i++) {
    const cy = H * (0.150 + Math.pow(r(), 0.85) * 0.235);
    const cx = r() * W;
    const len = W * (0.045 + r() * 0.11) * (1.15 - (cy / H - 0.15) * 1.6);
    const thick = H * (0.0022 + r() * 0.0065);
    const curl = (r() - 0.5) * 0.16;
    const alpha = (0.055 + r() * 0.13) * (isWarm ? 1.15 : 1.0);
    const seg = 14;
    wrapX(g, W, cx, () => {
      for (let k = 0; k < seg; k++) {
        const t = k / (seg - 1) - 0.5;
        const env = Math.pow(Math.cos(t * Math.PI), 1.4);
        const px = t * len, py = Math.sin(t * 2.4) * len * curl * 0.5 + Math.sin(t * 7.0 + i) * thick;
        softPuff(g, px, py, len * (0.14 + 0.05 * env), thick * (0.8 + 1.5 * env), p.cloudLit, p.cloudMid, alpha * env);
      }
      // one brighter fibre through the middle
      softPuff(g, 0, 0, len * 0.42, thick * 0.7, p.cloudLit, p.cloudLit, alpha * 0.7);
    });
  }
  // altocumulus "mackerel" ripples in the mid sky
  const banks = 5;
  for (let b = 0; b < banks; b++) {
    const by = H * (0.225 + b * 0.038 + (r() - 0.5) * 0.014);
    const bx = r() * W, bw = W * (0.10 + r() * 0.08), rows = 2 + Math.floor(r() * 2);
    wrapX(g, W, bx, () => {
      for (let j = 0; j < rows; j++) for (let i = 0; i < 9; i++) {
        const px = (i - 4) * bw / 9 + (r() - 0.5) * 14 * U + (j % 2) * bw / 18;
        const py = (j - rows / 2) * 12 * U + (r() - 0.5) * 6 * U;
        const rr = (16 + r() * 12) * U;
        softPuff(g, px + rr * 0.2, py + rr * 0.25, rr * 1.5, rr * 0.55, p.cloudMid, p.cloudSh, 0.34);
        softPuff(g, px, py, rr * 1.15, rr * 0.42, p.cloudLit, p.cloudMid, 0.46);
      }
    });
  }
  g.restore();
  // --- realistic cumulus banks above the horizon ---
  g.save();
  const nBank = Math.round(6 * p.cloudAmt);
  for (let i = 0; i < nBank; i++) {
    const cx = ((i + 0.12 + r() * 0.78) / nBank) * W;
    const baseY = H * (0.388 + r() * 0.075);
    const width = W * (0.085 + r() * 0.085);
    const height = H * (0.038 + r() * 0.055) * (isWarm ? 1.08 : 1.0);
    const alpha = 0.72 + r() * 0.24;
    // keep the sun disc readable: thin clouds passing directly over it are skipped
    let du = Math.abs(cx - sx) / W; du = Math.min(du, 1 - du);
    if (du < 0.035 && Math.abs(baseY - sy) < H * 0.05) continue;
    const seed = r();
    wrapX(g, W, cx, () => drawCumulus(g, 0, baseY, width, height, rng(Math.floor(seed * 1e9) + 1), p, alpha));
  }
  // smaller distant cumulus near the horizon
  const nSmall = Math.round(11 * p.cloudAmt);
  for (let i = 0; i < nSmall; i++) {
    const cx = r() * W, baseY = H * (0.445 + r() * 0.038);
    const width = W * (0.028 + r() * 0.045), height = H * (0.010 + r() * 0.018);
    const seed = r();
    wrapX(g, W, cx, () => drawCumulus(g, 0, baseY, width, height, rng(Math.floor(seed * 1e9) + 3), p, 0.62 + r() * 0.3));
  }
  // thin layered stratus streaks hugging the horizon
  for (let i = 0; i < 16; i++) {
    const cx = r() * W, cy = H * (0.458 + r() * 0.030), len = W * (0.04 + r() * 0.10);
    const al = 0.16 + r() * 0.26;
    wrapX(g, W, cx, () => {
      softPuff(g, 0, 0, len, H * 0.0042, p.cloudMid, p.cloudSh, al);
      softPuff(g, -len * 0.15, -H * 0.0025, len * 0.62, H * 0.0032, p.cloudLit, p.cloudMid, al * 0.9);
    });
  }
  g.restore();
  // horizon haze veil softening the sea/sky seam
  const hz = g.createLinearGradient(0, H * 0.468, 0, H * 0.515);
  hz.addColorStop(0, hexA(p.horizon, 0)); hz.addColorStop(0.62, hexA(p.horizon, 0.42)); hz.addColorStop(1, hexA(p.horizon, 0));
  g.fillStyle = hz; g.fillRect(0, H * 0.468, W, H * 0.05);
  // 1-px dither breaks gradient banding after the colour grade
  {
    const dr = rng(4242 + name.length);
    for (let i = 0; i < 42000; i++) {
      g.fillStyle = dr() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
      g.fillRect(dr() * W, dr() * H, 2, 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.mapping = THREE.EquirectangularReflectionMapping;
  _skyCache.set(name, t);
  return t;
}

// ===================== animated ocean shader =====================
const WATER_VERT = `
uniform float uTime;
uniform float uAmp;
varying vec3 vWPos;
varying vec3 vNrm;
varying float vCrest;
void main() {
  vec4 wp0 = modelMatrix * vec4(position, 1.0);
  vec2 q = wp0.xz;
  float t = uTime;
  float h = 0.0; vec2 g = vec2(0.0); float ph;
  ph = dot(q, vec2(0.92, 0.39)) * 0.140 + t * 0.85; h += 0.34 * sin(ph); g += 0.34 * 0.140 * cos(ph) * vec2(0.92, 0.39);
  ph = dot(q, vec2(-0.38, 0.92)) * 0.260 + t * 1.15; h += 0.17 * sin(ph); g += 0.17 * 0.260 * cos(ph) * vec2(-0.38, 0.92);
  ph = dot(q, vec2(0.76, -0.65)) * 0.460 + t * 1.65; h += 0.085 * sin(ph); g += 0.085 * 0.460 * cos(ph) * vec2(0.76, -0.65);
  ph = dot(q, vec2(-0.62, -0.78)) * 0.850 + t * 2.25; h += 0.045 * sin(ph); g += 0.045 * 0.850 * cos(ph) * vec2(-0.62, -0.78);
  ph = dot(q, vec2(0.95, 0.31)) * 1.550 + t * 3.10; h += 0.024 * sin(ph); g += 0.024 * 1.550 * cos(ph) * vec2(0.95, 0.31);
  h *= uAmp; g *= uAmp;
  vec3 wp = vec3(wp0.x, wp0.y + h, wp0.z);
  vWPos = wp;
  vNrm = normalize(vec3(-g.x, 1.0, -g.y));
  vCrest = h;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const WATER_FRAG = `
uniform float uTime;
uniform vec3 uSunDir, uSunCol, uDeep, uShallow, uHor, uZen, uFoam;
uniform sampler2D uNorm, uNoise;
varying vec3 vWPos;
varying vec3 vNrm;
varying float vCrest;
vec3 skyCol(vec3 d) {
  float y = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(uHor, uZen, pow(y, 0.55));
  c = mix(c, uZen * 0.82, smoothstep(0.25, 0.9, y));
  float s = max(dot(d, uSunDir), 0.0);
  c += uSunCol * (pow(s, 240.0) * 2.2 + pow(s, 18.0) * 0.38 + pow(s, 4.0) * 0.08);
  return c;
}
void main() {
  vec3 toCam = cameraPosition - vWPos;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  vec2 uv = vWPos.xz;
  float t = uTime;
  vec3 n1 = texture2D(uNorm, uv * 0.085 + vec2(t * 0.021, t * 0.012)).xyz * 2.0 - 1.0;
  vec3 n2 = texture2D(uNorm, uv * 0.190 + vec2(-t * 0.030, t * 0.034)).xyz * 2.0 - 1.0;
  vec3 n3 = texture2D(uNorm, uv * 0.520 + vec2(t * 0.052, -t * 0.040)).xyz * 2.0 - 1.0;
  float dfade = clamp(1.25 - dist / 130.0, 0.15, 1.0);
  vec3 dn = vec3((n1.x * 0.55 + n2.x * 0.34 + n3.x * 0.14) * dfade, 0.0, (n1.y * 0.55 + n2.y * 0.34 + n3.y * 0.14) * dfade);
  vec3 N = normalize(vNrm + dn * 0.62);
  float ndv = max(dot(N, V), 0.0);
  float fres = 0.025 + 0.975 * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, N);
  R.y = abs(R.y) + 0.015;
  R = normalize(R);
  vec3 refl = skyCol(R);
  // water body: deep blue with lighter green-teal on wave faces and through crests
  float up = clamp(N.y, 0.0, 1.0);
  vec3 body = mix(uShallow, uDeep, smoothstep(0.72, 1.0, up));
  float sss = pow(clamp(dot(V, -uSunDir) * 0.5 + 0.5, 0.0, 1.0), 2.5) * clamp(vCrest * 1.3 + 0.35, 0.0, 1.0);
  body += uShallow * 0.42 * sss * (1.0 - up * 0.7);
  vec3 col = mix(body, refl, fres);
  // crisp sun glitter
  vec3 H = normalize(V + uSunDir);
  float nh = max(dot(N, H), 0.0);
  col += uSunCol * (pow(nh, 420.0) * 6.0 + pow(nh, 56.0) * 0.50);
  // foam streaks (broken whitecaps)
  float f1 = texture2D(uNoise, uv * 0.055 + vec2(t * 0.016, t * 0.008)).r;
  float f2 = texture2D(uNoise, uv * 0.150 + vec2(-t * 0.024, t * 0.013)).g;
  float f3 = texture2D(uNoise, uv * 0.360 + vec2(t * 0.030, -t * 0.020)).b;
  float crestF = clamp(vCrest * 1.45 + 0.18, 0.0, 1.0);
  float foamMask = f1 * f2 * 1.55 + crestF * 0.62 + f3 * 0.10 - 0.98;
  float foam = smoothstep(0.0, 0.16, foamMask) * (0.35 + 0.65 * dfade);
  col = mix(col, uFoam, clamp(foam * 0.62, 0.0, 0.8));
  // horizon blend
  float hb = smoothstep(90.0, 230.0, dist);
  col = mix(col, skyCol(normalize(vec3(-V.x, 0.025, -V.z))), hb);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

let _waterMaps = null;
function waterMaps() {
  if (_waterMaps) return _waterMaps;
  const S = 512;
  const [hc, hg] = cv(S, S); const r = rng(909);
  noiseHeight(hg, hg, r);
  const nm = pair(hc, 909, 1.2, 1, 1, 0.3, hc, S).normalMap;
  // foam noise RGB channels (3 different tilings)
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d');
  const dat = g.createImageData(S, S);
  const mk = (seed, n) => {
    const rr = rng(seed); const comps = [];
    for (let i = 0; i < n; i++) comps.push({ nx: Math.floor(2 + rr() * 7), ny: Math.floor(2 + rr() * 7), ph: rr() * 6.28, a: 1 / (1 + i * 0.22) });
    return (u, v) => { let s = 0, w = 0; for (const cc of comps) { s += Math.max(0, Math.sin((cc.nx * u + cc.ny * v) * Math.PI * 2 + cc.ph)) * cc.a; w += cc.a; } return s / w; };
  };
  const fR = mk(11, 9), fG = mk(23, 12), fB = mk(37, 10);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = (y * S + x) * 4;
    dat.data[i] = Math.min(255, 255 * Math.pow(fR(u, v), 1.3));
    dat.data[i + 1] = Math.min(255, 255 * Math.pow(fG(u, v), 1.3));
    dat.data[i + 2] = Math.min(255, 255 * Math.pow(fB(u, v), 1.3));
    dat.data[i + 3] = 255;
  }
  g.putImageData(dat, 0, 0);
  const nt = new THREE.CanvasTexture(c); nt.wrapS = nt.wrapT = THREE.RepeatWrapping;
  _waterMaps = { nm, nt };
  return _waterMaps;
}
export function makeWaterMaterial(preset = 'morning') {
  const { nm, nt } = waterMaps();
  const p = SKY[preset] || SKY.morning;
  const sd = sunDirOf(p);
  const mat = new THREE.ShaderMaterial({
    vertexShader: WATER_VERT, fragmentShader: WATER_FRAG,
    uniforms: {
      uTime: { value: 0 }, uAmp: { value: 0.6 }, uSunDir: { value: sd }, uSunCol: { value: new THREE.Color(p.water.sun) },
      uDeep: { value: new THREE.Color(p.water.deep) }, uShallow: { value: new THREE.Color(p.water.shallow) },
      uHor: { value: new THREE.Color(p.water.hor) }, uZen: { value: new THREE.Color(p.water.zen) },
      uFoam: { value: new THREE.Color(p.water.foam) },
      uNorm: { value: nm }, uNoise: { value: nt },
    },
  });
  mat.userData.isWater = true;
  return mat;
}
export function applyWaterPreset(mat, preset) {
  const p = SKY[preset] || SKY.morning;
  mat.uniforms.uSunDir.value.copy(sunDirOf(p));
  mat.uniforms.uSunCol.value.set(p.water.sun);
  mat.uniforms.uDeep.value.set(p.water.deep);
  mat.uniforms.uShallow.value.set(p.water.shallow);
  mat.uniforms.uHor.value.set(p.water.hor);
  mat.uniforms.uZen.value.set(p.water.zen);
  mat.uniforms.uFoam.value.set(p.water.foam);
}

// ===================== paper / chart / signs / wall views =====================
export function makeChartTexture() {
  const W = QA ? 512 : 1024, H = Math.round(W * 0.82);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.scale(W / 1024, W / 1024);
  const r = rng(555);
  g.fillStyle = '#e2d3ac'; g.fillRect(0, 0, 1024, 840);
  // torn/aged edges & stains
  for (let i = 0; i < 90; i++) {
    const x = r() * 1024, y = r() * 840, rad = 20 + r() * 90;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(130,94,48,${0.04 + r() * 0.07})`); gr.addColorStop(1, 'rgba(130,94,48,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
  // creases
  g.strokeStyle = 'rgba(96,70,38,0.28)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(512, 10); g.lineTo(512, 830); g.moveTo(10, 420); g.lineTo(1014, 420); g.stroke();
  // border
  g.strokeStyle = 'rgba(62,40,20,0.8)'; g.lineWidth = 7; g.strokeRect(26, 26, 972, 788);
  g.lineWidth = 2.5; g.strokeRect(42, 42, 940, 756);
  // title
  g.fillStyle = '#3a2513'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 62px Georgia, serif'; g.fillText('ФЛАГИ НА МОРЕ', 512, 104);
  g.font = 'italic 30px Georgia, serif'; g.fillText('опознавательные знаки судов', 512, 160);
  // flag painter
  const drawFlag = (kind, x, y, w, h) => {
    g.save(); g.translate(x, y);
    g.strokeStyle = '#33200f'; g.lineWidth = 5; g.strokeRect(0, 0, w, h);
    if (kind === 'trade') {
      g.fillStyle = '#f3ecd9'; g.fillRect(0, 0, w, h); g.fillStyle = '#a82b26';
      g.fillRect(w * 0.43, 0, w * 0.14, h); g.fillRect(0, h * 0.41, w, h * 0.18);
    } else if (kind === 'fish') {
      g.fillStyle = '#285778'; g.fillRect(0, 0, w, h); g.fillStyle = '#f1ead6';
      g.beginPath(); g.ellipse(w * 0.55, h * 0.5, w * 0.22, h * 0.16, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(w * 0.34, h * 0.5); g.lineTo(w * 0.2, h * 0.32); g.lineTo(w * 0.2, h * 0.68); g.closePath(); g.fill();
    } else if (kind === 'distress') {
      g.fillStyle = '#d9a72c'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d1c1a'; g.fillRect(0, h / 2, w, h / 2);
      g.fillStyle = '#a82e26'; g.fillRect(w * 0.40, h * 0.34, w * 0.2, h * 0.32);
    } else {
      g.fillStyle = '#18181a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f1ead8';
      g.beginPath(); g.arc(w * 0.5, h * 0.40, h * 0.20, 0, 7); g.fill();
      g.beginPath(); g.roundRect(w * 0.5 - h * 0.12, h * 0.54, h * 0.24, h * 0.14, 6); g.fill();
      g.strokeStyle = '#f1ead8'; g.lineWidth = 11; g.lineCap = 'round';
      g.beginPath(); g.moveTo(w * 0.24, h * 0.2); g.lineTo(w * 0.76, h * 0.8); g.moveTo(w * 0.76, h * 0.2); g.lineTo(w * 0.24, h * 0.8); g.stroke();
    }
    // wind ripples drawn over
    g.strokeStyle = 'rgba(40,26,12,0.20)'; g.lineWidth = 3;
    for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(w * 0.06, h * (0.2 + k * 0.2)); g.quadraticCurveTo(w * 0.5, h * (0.13 + k * 0.2), w * 0.94, h * (0.2 + k * 0.2)); g.stroke(); }
    g.restore();
  };
  // fit a word-wrapped label strictly inside [x, x+maxW]: shrinks only if a single word is too wide
  const wrapLabel = (text, x, y, maxW, px, weight, style, color, maxLines = 2) => {
    let size = px;
    const setFont = () => { g.font = `${style} ${weight} ${size}px Georgia, serif`; };
    setFont();
    const words = text.split(' ');
    while (size > 14 && words.some((w) => g.measureText(w).width > maxW)) { size -= 1; setFont(); }
    const lines = []; let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (!cur || g.measureText(t).width <= maxW) cur = t; else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    while (lines.length > maxLines) { lines.pop(); }
    g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, x, y + i * size * 1.16));
    // hard guarantee: nothing extends past the card interior
    return { lines: lines.length, lh: size * 1.16, bottom: y + (lines.length - 1) * size * 1.16 + size * 0.55 };
  };
  // four catalogue cards: flag swatch left, title + gloss right, generous inner margin
  const CW = 456, CH = 154, FW = 200, FH = 130, GAP = 18;
  const items = [
    ['trade', 50, 222, 'ТОРГОВОЕ СУДНО', 'мирный купец'],
    ['fish', 518, 222, 'РЫБАЦКОЕ СУДНО', 'лов рыбы'],
    ['distress', 50, 516, 'ТЕРПИТ БЕДСТВИЕ', 'нужна помощь'],
    ['black', 518, 516, 'ПИРАТ', 'к бою!'],
  ];
  for (const [kind, cardX, cardY, t1, t2] of items) {
    // soft card backing
    g.fillStyle = 'rgba(255,248,228,0.24)'; g.beginPath(); g.roundRect(cardX, cardY, CW, CH, 10); g.fill();
    g.strokeStyle = 'rgba(58,37,19,0.35)'; g.lineWidth = 2.5; g.stroke();
    const fx = cardX + 12, fy = cardY + 12;
    drawFlag(kind, fx, fy, FW, FH);
    const tx = fx + FW + GAP, maxW = cardX + CW - 12 - tx; // 214 px text column, ends inside the card
    const r1 = wrapLabel(t1, tx, fy + 26, maxW, 30, 900, '', '#3a2513', 2);
    const r2 = wrapLabel(t2, tx, r1.bottom + 18, maxW, 25, 400, 'italic', 'rgba(58,37,19,0.88)', 2);
    g.strokeStyle = 'rgba(58,37,19,0.42)'; g.lineWidth = 3;
    for (let k = 0; k < 2; k++) {
      const ly = r2.bottom + 14 + k * 14;
      if (ly > fy + FH - 2) break;
      g.beginPath(); g.moveTo(tx, ly); g.lineTo(tx + 140 - k * 38, ly); g.stroke();
    }
  }
  // compass rose (bottom-right) & wax seal
  g.save(); g.translate(880, 760); g.scale(1, 1);
  g.fillStyle = 'rgba(58,37,19,0.85)';
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, L = k % 2 ? 28 : 52;
    g.beginPath(); g.moveTo(Math.cos(a) * L, Math.sin(a) * L); g.lineTo(Math.cos(a + 1.2) * 10, Math.sin(a + 1.2) * 10); g.lineTo(Math.cos(a - 1.2) * 10, Math.sin(a - 1.2) * 10); g.closePath(); g.fill();
  }
  g.restore();
  g.fillStyle = '#9c2b22'; g.beginPath(); g.arc(868, 706, 24, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,210,190,0.35)'; g.beginPath(); g.arc(861, 699, 8, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function makeSignTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d');
  g.fillStyle = '#5a3c22'; g.fillRect(0, 0, 512, 320);
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(20,12,6,${0.05 + (i % 5) * 0.02})`; g.fillRect(0, i * 12.5, 512, 2); }
  g.strokeStyle = '#c99a4a'; g.lineWidth = 12; g.strokeRect(14, 14, 484, 292);
  g.fillStyle = '#f3e2b8'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 74px Montserrat, Arial, sans-serif'; g.fillText('ТАВЕРНА', 256, 82);
  g.font = '700 36px Montserrat, Arial, sans-serif'; g.fillStyle = '#e7b45c'; g.fillText('У ПРИЧАЛА', 256, 146);
  // pizza emblem
  g.save(); g.translate(256, 226);
  g.fillStyle = '#f0c060'; g.beginPath(); g.moveTo(0, -52); g.lineTo(58, 42); g.quadraticCurveTo(0, 66, -58, 42); g.closePath(); g.fill();
  g.strokeStyle = '#7a3f1c'; g.lineWidth = 9; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(0, -52); g.lineTo(58, 42); g.quadraticCurveTo(0, 66, -58, 42); g.closePath(); g.stroke();
  g.beginPath(); g.arc(0, -48, 56, 0.20, Math.PI - 0.20); g.stroke();
  g.fillStyle = '#b93228'; for (const [x, y] of [[-20, 8], [18, 14], [0, 32], [-6, -14]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// bright sea/sky view behind cabin windows
export function makeWindowViewTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#5f95cc'); gr.addColorStop(0.42, '#b8d4e6'); gr.addColorStop(0.56, '#f0dcc0');
  gr.addColorStop(0.58, '#2f7b9c'); gr.addColorStop(1, '#0f4568');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  // tiny distant ship with white sails
  g.fillStyle = 'rgba(250,246,236,0.92)';
  g.beginPath(); g.moveTo(170, 132); g.lineTo(182, 92); g.lineTo(194, 132); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(142, 132); g.lineTo(152, 104); g.lineTo(162, 132); g.closePath(); g.fill();
  g.fillStyle = '#5a4632'; g.fillRect(136, 132, 64, 6);
  g.fillStyle = 'rgba(255,255,255,0.65)'; g.fillRect(136, 138, 64, 2);
  // cloud
  g.fillStyle = 'rgba(255,248,236,0.9)';
  for (const [x, y, rx] of [[52, 84, 22], [72, 78, 26], [94, 86, 18], [200, 62, 16], [216, 58, 18]]) { g.beginPath(); g.ellipse(x, y, rx, rx * 0.5, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// foam wake ribbon texture
export function wakeTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'); const r = rng(4242);
  g.clearRect(0, 0, 512, 256);
  // V-shaped divergent foam lines + turbulent center, wider toward the stern end (x=0)
  for (let i = 0; i < 5200; i++) {
    const x = r();                        // 0 = stern, 1 = bow (narrow)
    const spread = 18 + (1 - x) * 104;    // half width
    const side = r() > 0.5 ? 1 : -1;
    let off;
    if (r() < 0.55) off = side * spread * (0.72 + r() * 0.34);    // foam crest lines
    else off = (r() + r() - 1) * spread * 0.7 * (1 - x * 0.45);    // center churn
    const y = 128 + off;
    const fade = Math.pow(x, 0.55);
    g.fillStyle = `rgba(240,250,250,${(0.10 + r() * 0.5) * fade})`;
    g.beginPath(); g.ellipse((1 - x) * 512, y, 2 + r() * 11, 1 + r() * 3.2, 0, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// foam ring for ship waterline (broken white waterline foam)
export function waterlineFoam() {
  return new THREE.MeshBasicMaterial({ color: '#eef7f8', transparent: true, opacity: 0.55, depthWrite: false });
}
