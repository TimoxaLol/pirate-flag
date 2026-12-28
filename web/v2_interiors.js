// «Пираты и флаги» v2 — captain's cabin (stern windows, chart desk, brass lamp) and
// tavern door gag set (cobbled street, arched oak door, hanging sign with pizza emblem).
import * as THREE from './lib/three.module.js';
import { getM, makeChartTexture, makeSignTexture, makeWindowViewTexture, flagCanvas } from './v2_materials.js';
import { bigBox, scaleUV } from './v2_coast.js';
import { rng } from './pirate_base.js';

const M = getM();
const mesh = (geo, mat, cast = true, recv = true) => { const o = new THREE.Mesh(geo, mat); o.castShadow = cast; o.receiveShadow = recv; return o; };
const put = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const box = (w, h, d, mat, cast = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, cast, true);

function canvasTex(W, H, draw) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); draw(g, W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// wide stern-window seascape: bright sea, coast headland, a ship under full sail, clouds
function makeCabinBackdrop() {
  return canvasTex(1024, 384, (g, W, H) => {
    const r = rng(808);
    const sky = g.createLinearGradient(0, 0, 0, H * 0.62);
    sky.addColorStop(0, '#3f78b8'); sky.addColorStop(0.55, '#8fc0e2'); sky.addColorStop(1, '#e9e2cd');
    g.fillStyle = sky; g.fillRect(0, 0, W, H * 0.62);
    // warm clouds
    for (let i = 0; i < 16; i++) {
      const x = r() * W, y = H * (0.12 + r() * 0.36), rx = 30 + r() * 80, ry = rx * (0.28 + r() * 0.2);
      g.fillStyle = `rgba(255,246,230,${0.35 + r() * 0.35})`;
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(176,186,204,0.30)'; g.beginPath(); g.ellipse(x + rx * 0.15, y + ry * 0.55, rx, ry * 0.6, 0, 0, 7); g.fill();
    }
    // far coast
    g.fillStyle = '#7d8f86';
    g.beginPath(); g.moveTo(W * 0.0, H * 0.62); g.lineTo(W * 0.0, H * 0.55);
    for (let x = 0; x <= W * 0.42; x += 16) g.lineTo(x, H * (0.565 - 0.035 * Math.sin(x * 0.012) - 0.02 * Math.sin(x * 0.031 + 1)));
    g.lineTo(W * 0.42, H * 0.62); g.closePath(); g.fill();
    g.fillStyle = '#94a396'; g.fillRect(W * 0.14, H * 0.50, 10, 26); g.beginPath(); g.moveTo(W * 0.14 - 3, H * 0.50); g.lineTo(W * 0.14 + 5, H * 0.45); g.lineTo(W * 0.14 + 13, H * 0.50); g.closePath(); g.fill();
    // sea
    const sea = g.createLinearGradient(0, H * 0.60, 0, H);
    sea.addColorStop(0, '#4f93b4'); sea.addColorStop(0.35, '#2a6f95'); sea.addColorStop(1, '#124a6d');
    g.fillStyle = sea; g.fillRect(0, H * 0.60, W, H * 0.40);
    for (let i = 0; i < 260; i++) {
      const y = H * (0.61 + Math.pow(r(), 1.4) * 0.38), x = r() * W, w = 10 + r() * 60 * ((y - H * 0.6) / (H * 0.4) + 0.3);
      g.fillStyle = r() > 0.35 ? `rgba(232,246,250,${0.10 + r() * 0.25})` : `rgba(10,42,70,${0.10 + r() * 0.22})`;
      g.beginPath(); g.ellipse(x, y, w, 1.5 + r() * 2.6, 0, 0, 7); g.fill();
    }
    // distant town on coast
    for (let i = 0; i < 26; i++) { const x = W * (0.03 + r() * 0.34), h = 6 + r() * 14, w = 6 + r() * 9; g.fillStyle = r() > 0.5 ? 'rgba(236,222,196,0.9)' : 'rgba(214,196,164,0.9)'; g.fillRect(x, H * 0.575 - h, w, h + 8); g.fillStyle = 'rgba(150,72,48,0.9)'; g.beginPath(); g.moveTo(x - 2, H * 0.575 - h); g.lineTo(x + w / 2, H * 0.575 - h - w * 0.55); g.lineTo(x + w + 2, H * 0.575 - h); g.fill(); }
    // hero ship under full sail (right of centre)
    const sx = W * 0.67, sy = H * 0.70, sc = 1.0;
    g.save(); g.translate(sx, sy); g.scale(sc, sc);
    // hull
    g.fillStyle = '#3a2a1c'; g.beginPath(); g.moveTo(-70, -8); g.quadraticCurveTo(0, 16, 86, -12); g.lineTo(72, 6); g.quadraticCurveTo(0, 28, -58, 8); g.closePath(); g.fill();
    g.fillStyle = '#c08c3e'; g.beginPath(); g.moveTo(-66, -6); g.quadraticCurveTo(4, 12, 82, -10); g.lineTo(78, -2); g.quadraticCurveTo(2, 19, -62, 1); g.closePath(); g.fill();
    g.fillStyle = '#e7dcc2'; g.beginPath(); g.moveTo(-50, -10); g.quadraticCurveTo(4, 2, 62, -12); g.lineTo(60, -17); g.quadraticCurveTo(4, -4, -48, -15); g.closePath(); g.fill();
    // masts + sails
    for (const [mx, hh, w1] of [[-34, 96, 36], [4, 118, 44], [42, 84, 30]]) {
      g.fillStyle = '#4a3320'; g.fillRect(mx - 1.5, -18 - hh, 3, hh);
      for (let k = 0; k < 3; k++) {
        const yb = -24 - k * hh * 0.28, wS = w1 * (1.25 - k * 0.25), hS = hh * 0.25;
        g.fillStyle = k === 2 ? 'rgba(240,232,212,0.96)' : '#f1e8d4';
        g.beginPath(); g.moveTo(mx - wS / 2, yb - hS); g.quadraticCurveTo(mx - wS * 0.62, yb - hS * 0.4, mx - wS * 0.56, yb + hS * 0.15);
        g.quadraticCurveTo(mx, yb + hS * 0.42, mx + wS * 0.56, yb + hS * 0.15);
        g.quadraticCurveTo(mx + wS * 0.62, yb - hS * 0.4, mx + wS / 2, yb - hS); g.closePath(); g.fill();
        g.fillStyle = 'rgba(120,104,80,0.30)'; g.fillRect(mx - wS * 0.5, yb - hS + 2, wS, 3);
      }
      // little navy pennant
      g.fillStyle = '#b02f2a'; g.beginPath(); g.moveTo(mx + 2, -20 - hh); g.lineTo(mx + 26, -17 - hh); g.lineTo(mx + 2, -13 - hh); g.fill();
    }
    // bowsprit
    g.strokeStyle = '#4a3320'; g.lineWidth = 3; g.beginPath(); g.moveTo(66, -14); g.lineTo(110, -34); g.stroke();
    // wake & foam
    g.fillStyle = 'rgba(240,250,252,0.75)'; g.beginPath(); g.ellipse(-30, 16, 70, 5, -0.05, 0, 7); g.fill();
    g.beginPath(); g.ellipse(84, 4, 28, 8, -0.5, 0, 7); g.fill();
    g.restore();
    // subtle window-light bloom omitted: crisp painted view
  });
}

function makeRugTexture() {
  return canvasTex(512, 384, (g, W, H) => {
    g.fillStyle = '#7a2c26'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#274a54'; g.fillRect(22, 22, W - 44, H - 44);
    g.fillStyle = '#8f3a2c'; g.fillRect(80, 72, W - 160, H - 144);
    g.strokeStyle = '#d8ad5c'; g.lineWidth = 6;
    g.strokeRect(34, 34, W - 68, H - 68); g.strokeRect(92, 84, W - 184, H - 168);
    g.fillStyle = '#e0b968';
    for (let k = 0; k < 9; k++) { const x = 140 + k * 28; g.beginPath(); g.moveTo(x, H / 2); g.lineTo(x + 14, H / 2 - 36); g.lineTo(x + 28, H / 2); g.lineTo(x + 14, H / 2 + 36); g.closePath(); g.fill(); }
    g.strokeStyle = '#4a1d18'; g.lineWidth = 3; g.strokeRect(0, 0, W, H);
  });
}

export function makeCabin() {
  const g = new THREE.Group(); g.name = 'cabin';
  // floor / ceiling
  const floor = bigBox(7.0, 0.14, 6.2, M.deck, 2.4, false, true); floor.position.set(0, -0.07, 0.3); g.add(floor);
  const ceil = bigBox(7.0, 0.16, 6.2, M.insideCream, 2.4, false, false); ceil.position.set(0, 3.42, 0.3); g.add(ceil);
  for (let z = -2.4; z <= 2.9; z += 0.78) { const bm = box(7.0, 0.24, 0.20, M.beam, false); bm.position.set(0, 3.22, z); g.add(bm); }
  // side walls (insideRed wainscot below, cream above)
  for (const s of [-1, 1]) {
    const low = bigBox(0.20, 1.25, 6.2, M.insideRed, 2.4, false, true); low.position.set(s * 3.42, 0.625, 0.3); g.add(low);
    const up = bigBox(0.20, 2.2, 6.2, M.insideCream, 2.4, false, true); up.position.set(s * 3.42, 2.32, 0.3); g.add(up);
    const chair = bigBox(0.28, 0.14, 6.2, M.beam, 2.0, false, false); chair.position.set(s * 3.34, 1.28, 0.3); g.add(chair);
    // pilasters
    for (const z of [-2.1, -0.7, 0.7, 2.1]) { const p = box(0.24, 3.2, 0.28, M.beam, false); p.position.set(s * 3.34, 1.6, z); g.add(p); }
  }
  // stern wall with three windows (openings at x -1.85, 0, 1.85; y 1.02..2.58)
  const wallLow = bigBox(7.0, 1.06, 0.24, M.insideRed, 2.4, false, true); wallLow.position.set(0, 0.53, -2.62); g.add(wallLow);
  const sillB = bigBox(7.0, 0.10, 0.42, M.beam, 2.0, false, false); sillB.position.set(0, 1.06, -2.52); g.add(sillB);
  const wallHigh = bigBox(7.0, 0.95, 0.24, M.insideCream, 2.4, false, true); wallHigh.position.set(0, 3.0, -2.62); g.add(wallHigh);
  for (const [cx, ww] of [[-2.98, 0.88], [-0.925, 0.44], [0.925, 0.44], [2.98, 0.88]]) {
    const p = box(ww, 1.62, 0.26, M.insideRed, false); p.position.set(cx, 1.8, -2.62); g.add(p);
    const pb = box(ww, 0.14, 0.34, M.beam, false); pb.position.set(cx, 2.64, -2.58); g.add(pb);
  }
  const backdrop = new THREE.MeshBasicMaterial({ map: makeCabinBackdrop(), toneMapped: false });
  for (const cx of [-1.85, 0, 1.85]) {
    const view = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.9), backdrop);
    view.position.set(cx, 1.82, -3.05); g.add(view);
    // window frame: mullions + transom
    const fr = M.beam;
    g.add(put(box(0.055, 1.56, 0.08, fr, false), cx, 1.8, -2.56));
    g.add(put(box(1.42, 0.06, 0.08, fr, false), cx, 1.82, -2.56));
    g.add(put(box(0.05, 1.56, 0.07, fr, false), cx - 0.46, 1.8, -2.56));
    g.add(put(box(0.05, 1.56, 0.07, fr, false), cx + 0.46, 1.8, -2.56));
    // brass curtain rod + tied-back red drapes
    g.add(put(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.75, 8), M.brass, false), cx, 2.68, -2.44, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) {
      const dr = box(0.28, 1.62, 0.09, M.red, false); dr.position.set(cx + s * 0.72, 1.78, -2.46); dr.rotation.z = s * 0.05; g.add(dr);
      const dr2 = box(0.12, 0.5, 0.10, M.brass, false); dr2.position.set(cx + s * 0.68, 1.72, -2.44); dr2.rotation.z = s * 0.1; g.add(dr2);
    }
  }
  // front wall (behind camera, for safety) with a bookcase/door
  const front = bigBox(7.0, 3.4, 0.2, M.insideCream, 2.4, false, true); front.position.set(0, 1.7, 3.42); g.add(front);

  // rug
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.5), new THREE.MeshStandardMaterial({ map: makeRugTexture(), roughness: 0.95 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.006, 0.35); rug.receiveShadow = true; g.add(rug);

  // ---------- captain's desk ----------
  const desk = new THREE.Group();
  const top = bigBox(2.95, 0.11, 1.02, M.beam, 2.0); top.position.set(0, 0.86, 0); desk.add(top);
  const tooled = new THREE.MeshStandardMaterial({ color: '#2c5645', roughness: 0.62 });
  desk.add(put(box(2.3, 0.014, 0.62, tooled, false), 0, 0.922, 0));
  for (const s of [-1, 1]) {
    const ped = bigBox(0.62, 0.82, 0.86, M.insideRed, 2.0); ped.position.set(s * 1.10, 0.41, 0); desk.add(ped);
    for (const k of [0.29, 0.63]) {
      desk.add(put(box(0.54, 0.26, 0.03, M.beam), s * 1.10, k, 0.44));
      desk.add(put(mesh(new THREE.SphereGeometry(0.035, 8, 6), M.brass, false), s * 1.10, k, 0.47));
    }
  }
  const apron = bigBox(1.6, 0.64, 0.10, M.insideRed, 2.0); apron.position.set(0, 0.48, 0.46); desk.add(apron);
  desk.add(put(box(1.24, 0.40, 0.04, M.beam), 0, 0.48, 0.52));
  // carved gold rosette on apron
  desk.add(put(mesh(new THREE.TorusGeometry(0.12, 0.028, 6, 18), M.brass, false), 0, 0.48, 0.55));
  // desk items
  const chart = new THREE.Mesh(new THREE.PlaneGeometry(1.30, 0.86), new THREE.MeshStandardMaterial({ map: makeChartTexture(), roughness: 0.92 }));
  chart.rotation.x = -Math.PI / 2; chart.rotation.z = 0.06; chart.position.set(-0.35, 0.932, 0.02); chart.receiveShadow = true; desk.add(chart);
  // curled chart edges
  for (const s of [-1, 1]) { const roll = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.86, 8), M.cream); roll.rotation.x = Math.PI / 2; roll.position.set(-0.35 + s * 0.66, 0.945, 0.02); desk.add(roll); }
  // second sheet + quill + inkwell
  const sheet = box(0.52, 0.012, 0.66, M.cream, false); sheet.position.set(0.72, 0.934, -0.02); sheet.rotation.y = -0.22; desk.add(sheet);
  const ink = mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.11, 10), M.dark); ink.position.set(0.98, 0.985, -0.20); desk.add(ink);
  desk.add(put(mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.05, 8), M.brass, false), 0.98, 1.06, -0.20));
  const quill = new THREE.Group();
  quill.add(put(mesh(new THREE.CylinderGeometry(0.008, 0.018, 0.52, 6), M.cream), 0, 0.26, 0));
  const feather = mesh(new THREE.SphereGeometry(0.085, 8, 6), M.white); feather.scale.set(0.42, 3.0, 0.16); feather.position.set(0, 0.56, 0); quill.add(feather);
  quill.position.set(0.99, 1.04, -0.19); quill.rotation.z = -0.28; quill.rotation.x = 0.10; desk.add(quill);
  // brass oil lamp
  const lamp = new THREE.Group();
  lamp.add(put(mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.07, 14), M.brass), 0, 0.035, 0));
  lamp.add(put(mesh(new THREE.CylinderGeometry(0.05, 0.10, 0.16, 12), M.brass), 0, 0.15, 0));
  lamp.add(put(mesh(new THREE.SphereGeometry(0.115, 12, 10), M.glassWarm, false), 0, 0.36, 0));
  lamp.add(put(mesh(new THREE.ConeGeometry(0.09, 0.20, 10), M.brass), 0, 0.60, 0));
  lamp.add(put(mesh(new THREE.TorusGeometry(0.09, 0.018, 5, 14), M.brass), 0, 0.47, 0, Math.PI / 2));
  lamp.position.set(-1.10, 0.928, 0.20); desk.add(lamp);
  // books stack + rolled charts + brass telescope
  const bookCols = [new THREE.MeshStandardMaterial({ color: '#6f2b26', roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: '#2c4a5a', roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: '#5b4a2a', roughness: 0.8 })];
  for (let i = 0; i < 3; i++) { const b = box(0.36 - i * 0.03, 0.075, 0.27, bookCols[i]); b.position.set(1.20, 0.965 + i * 0.076, 0.26); b.rotation.y = 0.18 - i * 0.12; desk.add(b); desk.add(put(box(0.30 - i * 0.03, 0.06, 0.015, M.cream, false), b.position.x, b.position.y, b.position.z + 0.128, 0, 0.18 - i * 0.12, 0)); }
  desk.add(put(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.62, 10), M.cream), 0.18, 0.975, 0.34, 0, 0, Math.PI / 2));
  desk.add(put(mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.30, 10), M.brass), -0.34, 0.978, 0.35, 0, 0, Math.PI / 2));
  desk.add(put(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10), M.leather), 0.52, 0.98, 0.34, 0, 0, Math.PI / 2));
  desk.position.set(0, 0, -0.87); g.add(desk); // kept clear of the 2D actor cards at z=-1.58

  // chair behind desk (captain's chair back visible)
  const chair = new THREE.Group();
  chair.add(put(box(0.9, 0.12, 0.75, M.beam), 0, 0.62, 0)); chair.add(put(bigBox(0.95, 1.25, 0.10, M.insideRed, 1.4), 0, 1.25, -0.36));
  chair.add(put(box(1.05, 0.10, 0.14, M.beam), 0, 1.92, -0.36));
  for (const s of [-1, 1]) chair.add(put(box(0.10, 0.66, 0.10, M.beam), s * 0.42, 0.33, 0.3));
  chair.position.set(0, 0, -2.30); g.add(chair); // tucked against stern wall, clear of actor cards

  // hanging brass lantern from ceiling
  const hl = new THREE.Group();
  hl.add(put(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 6), M.iron, false), 0, -0.3, 0));
  hl.add(put(mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.10, 10), M.brass, false), 0, -0.64, 0));
  hl.add(put(mesh(new THREE.SphereGeometry(0.15, 10, 8), M.glassWarm, false), 0, -0.84, 0));
  hl.add(put(mesh(new THREE.ConeGeometry(0.17, 0.14, 10), M.brass, false), 0, -1.0, 0));
  hl.position.set(1.9, 3.2, -1.2); g.add(hl);

  // shelf with bottles + books on right wall
  const shelf = new THREE.Group();
  for (const y of [1.35, 1.85, 2.35]) { const pl = box(0.34, 0.06, 2.1, M.beam); pl.position.set(0, y, 0); shelf.add(pl); }
  for (const z of [-0.95, 0.95]) { const sd = box(0.34, 1.3, 0.08, M.beam); sd.position.set(0, 1.85, z); shelf.add(sd); }
  const bottleCols = ['#2f5d3a', '#6b3a1e', '#2e4a6e', '#7a6a3a', '#55253a'];
  for (let i = 0; i < 9; i++) {
    const h = 0.30 + (i % 3) * 0.07, b = mesh(new THREE.CylinderGeometry(0.065, 0.085, h, 10), new THREE.MeshStandardMaterial({ color: bottleCols[i % 5], roughness: 0.18, metalness: 0.1 }), false);
    b.position.set(-0.02, 1.38 + h / 2, -0.82 + i * 0.19); shelf.add(b);
    const nk = mesh(new THREE.CylinderGeometry(0.028, 0.04, 0.13, 8), b.material, false); nk.position.set(-0.02, 1.38 + h + 0.06, -0.82 + i * 0.19); shelf.add(nk);
  }
  for (let i = 0; i < 7; i++) { const bk = box(0.22, 0.34 + (i % 2) * 0.05, 0.07 + (i % 3) * 0.02, bookCols[i % 3]); bk.position.set(0.0, 2.36 + 0.17, -0.8 + i * 0.24); shelf.add(bk); }
  shelf.position.set(3.24, 0, 0.2); g.add(shelf);

  // side window on left wall (warm daylight)
  const sw = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.35), new THREE.MeshBasicMaterial({ map: makeWindowViewTexture(), toneMapped: false }));
  sw.position.set(-3.30, 2.05, 0.25); sw.rotation.y = Math.PI / 2; g.add(sw);
  g.add(put(box(0.10, 0.07, 1.75, M.beam, false), -3.26, 2.75, 0.25));
  g.add(put(box(0.10, 0.07, 1.75, M.beam, false), -3.26, 1.35, 0.25));
  g.add(put(box(0.10, 1.45, 0.07, M.beam, false), -3.26, 2.05, -0.56));
  g.add(put(box(0.10, 1.45, 0.07, M.beam, false), -3.26, 2.05, 1.06));
  g.add(put(box(0.09, 1.36, 0.05, M.beam, false), -3.26, 2.05, 0.25));
  g.add(put(box(0.09, 0.05, 1.62, M.beam, false), -3.26, 2.05, 0.25));

  return { group: g, lampPos: [-1.10, 1.25, -0.82] };
}

export function makeTavern() {
  const g = new THREE.Group(); g.name = 'tavern';
  // street
  const street = bigBox(14, 0.24, 12, M.cobble, 3.0, false, true); street.position.set(0, -0.12, 2.2); g.add(street);
  // main building wall
  const wall = bigBox(9.6, 5.6, 0.6, M.plasterW, 9999, false, true);
  const uv = wall.geometry.attributes.uv;
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; if (f >= 4) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 2.2); else uv.setXY(i, uv.getX(i) * 0.2, uv.getY(i) * 0.2); }
  wall.position.set(0, 2.8, -1.85); g.add(wall);
  const base = bigBox(9.7, 1.25, 0.75, M.stone, 2.2, false, true); base.position.set(0, 0.625, -1.78); g.add(base);
  const capstone = bigBox(9.8, 0.16, 0.86, M.stoneOld, 1.8, false, true); capstone.position.set(0, 1.30, -1.74); g.add(capstone);
  // upper timber frame (dark beams)
  for (const x of [-4.4, -2.4, 0.0, 2.4, 4.4]) { const bm = bigBox(0.26, 4.3, 0.26, M.beam, 1.2, false, false); bm.position.set(x, 3.45, -1.50); g.add(bm); }
  const beamH = bigBox(9.6, 0.28, 0.30, M.beam, 1.2, false, false); beamH.position.set(0, 1.46, -1.50); g.add(beamH);
  const beamH2 = bigBox(9.6, 0.30, 0.32, M.beam, 1.2, false, false); beamH2.position.set(0, 5.28, -1.50); g.add(beamH2);
  // eaves + roof overhang shadow line
  const eaves = bigBox(10.2, 0.22, 1.4, M.beam, 1.4, false, false); eaves.position.set(0, 5.56, -1.25); g.add(eaves);
  const roof = bigBox(10.4, 0.24, 4.6, M.roof, 2.6, false, false); roof.position.set(0, 5.9, -2.6); roof.rotation.x = 0.42; g.add(roof);

  // small paned windows with shutters + flower boxes on the upper wall
  for (const [wx, mat, flower] of [[-2.5, M.plaster3, true], [3.25, M.plaster, true]]) {
    const wg = bigBox(1.45, 1.65, 0.12, mat, 9999, false, false);
    // one bay of the facade tile: window sits in the middle of the tile
    wg.position.set(wx, 3.45, -1.53); g.add(wg);
    const sill = box(1.75, 0.12, 0.32, M.stoneOld); sill.position.set(wx, 2.58, -1.42); g.add(sill);
    if (flower) {
      const fb = box(1.4, 0.26, 0.36, M.beam); fb.position.set(wx, 2.40, -1.28); g.add(fb);
      const fr = rng(Math.round(wx * 97 + 11));
      for (let i = 0; i < 11; i++) {
        const f = mesh(new THREE.SphereGeometry(0.11 + fr() * 0.05, 7, 5), new THREE.MeshStandardMaterial({ color: fr() > 0.5 ? '#3f7a36' : (fr() > 0.5 ? '#cf4038' : '#ecd15c'), roughness: 0.9, flatShading: true }), false);
        f.position.set(wx - 0.62 + i * 0.124, 2.56 + fr() * 0.08, -1.26 + (fr() - 0.5) * 0.12); g.add(f);
      }
    }
  }

  // ---------- stone arch + heavy oak door ----------
  const jambL = bigBox(0.46, 2.75, 0.72, M.stoneOld, 2.0, false, true); jambL.position.set(-1.12, 1.375, -1.42); g.add(jambL);
  const jambR = bigBox(0.46, 2.75, 0.72, M.stoneOld, 2.0, false, true); jambR.position.set(1.12, 1.375, -1.42); g.add(jambR);
  const lintel = bigBox(2.95, 0.50, 0.80, M.stoneOld, 2.0, false, true); lintel.position.set(0, 2.86, -1.40); g.add(lintel);
  const key = bigBox(0.42, 0.62, 0.86, M.stone, 1.6, false, true); key.position.set(0, 2.90, -1.36); g.add(key);
  // archway half-ring stones (voussoirs) suggestion
  for (const s of [-1, 1]) { const vs = box(0.30, 0.34, 0.78, M.stoneOld); vs.position.set(s * 0.95, 3.28, -1.40); vs.rotation.z = -s * 0.6; g.add(vs); }
  const step = bigBox(2.6, 0.22, 0.95, M.stoneOld, 2.0, false, true); step.position.set(0, 0.11, -0.82); g.add(step);
  // door leaf made of vertical oak planks with iron straps, brass studs and ring knocker
  const door = new THREE.Group();
  const plankMats = [M.beam, M.mast, M.beam, M.beam, M.mast, M.beam];
  for (let i = 0; i < 6; i++) { const pl = box(0.30, 2.52, 0.14, plankMats[i], true); pl.position.set(-0.755 + i * 0.302, 0, 0); door.add(pl); }
  for (const y of [-0.72, 0.0, 0.74]) { const strap = box(1.72, 0.15, 0.05, M.iron); strap.position.set(0, y, 0.085); door.add(strap);
    for (let k = 0; k < 5; k++) door.add(put(mesh(new THREE.SphereGeometry(0.045, 8, 6), M.iron), -0.70 + k * 0.35, y, 0.11)); }
  const hingeTop = box(0.5, 0.2, 0.10, M.iron); hingeTop.position.set(-0.66, 0.96, 0.07); door.add(hingeTop);
  const hingeBot = box(0.5, 0.2, 0.10, M.iron); hingeBot.position.set(-0.66, -0.98, 0.07); door.add(hingeBot);
  // knocker (brass ring on a lion boss)
  const boss = mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.06, 16), M.brass); boss.rotation.x = Math.PI / 2; boss.position.set(0.32, 0.42, 0.10); door.add(boss);
  const ring = mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 20), M.brass); ring.position.set(0.32, 0.28, 0.17); door.add(ring);
  const handle = box(0.10, 0.34, 0.06, M.iron); handle.position.set(0.64, -0.10, 0.12); door.add(handle);
  // small grated judas window
  const jw = box(0.34, 0.26, 0.05, M.dark); jw.position.set(0.10, 1.02, 0.085); door.add(jw);
  for (const dx of [-0.09, 0, 0.09]) { const bar = box(0.025, 0.30, 0.03, M.iron); bar.position.set(0.10 + dx, 1.02, 0.12); door.add(bar); }
  door.position.set(0, 1.44, -1.52); g.add(door);
  // brass threshold plate
  const plate = box(1.76, 0.035, 0.22, M.brass); plate.position.set(0, 0.235, -1.30); g.add(plate);

  // ---------- hanging sign «ТАВЕРНА У ПРИЧАЛА» with pizza emblem ----------
  const signG = new THREE.Group();
  const signTex = makeSignTexture();
  const signMats = [M.beam, M.beam, M.beam, M.beam, new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.78 }), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.78 })];
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.28, 0.09), signMats); sign.castShadow = true; signG.add(sign);
  // iron bracket: wall arm, scroll brace, two chains
  const arm = box(0.09, 0.09, 2.25, M.iron); put(arm, 0, 0.96, -0.86); signG.add(arm);
  const scroll = mesh(new THREE.TorusGeometry(0.25, 0.04, 6, 14, Math.PI * 1.1), M.iron); put(scroll, 0, 0.72, -1.62, 0, Math.PI / 2, 0.4); signG.add(scroll);
  for (const dx of [-0.72, 0.72]) {
    for (let k = 0; k < 4; k++) { const link = mesh(new THREE.TorusGeometry(0.05, 0.016, 5, 10), M.iron); put(link, dx, 0.78 - k * 0.095, 0, 0, k % 2 ? Math.PI / 2 : 0, 0); signG.add(link); }
  }
  sign.position.set(0, 0.02, 0.02);
  signG.position.set(1.55, 3.80, -0.62); signG.rotation.y = -0.34; g.add(signG);

  // wall lantern left of the door
  const wl = new THREE.Group();
  wl.add(put(box(0.07, 0.07, 0.62, M.iron), 0, 0.42, 0.28));
  wl.add(put(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.30, 6), M.iron), 0, 0.26, 0.52));
  wl.add(put(mesh(new THREE.ConeGeometry(0.24, 0.20, 8), M.iron), 0, 0.13, 0.52));
  const wglass = put(mesh(new THREE.SphereGeometry(0.17, 10, 8), M.glassWarm), 0, -0.06, 0.52); wglass.scale.y = 1.3; wl.add(wglass);
  wl.add(put(mesh(new THREE.CylinderGeometry(0.18, 0.09, 0.08, 8), M.iron), 0, -0.26, 0.52));
  for (const a of [0, Math.PI / 2]) { const bar = box(0.03, 0.42, 0.03, M.iron); put(bar, 0, -0.06, 0.52, 0, 0, 0); bar.rotation.y = a; wl.add(bar); }
  wl.position.set(-2.15, 3.05, -1.48); g.add(wl);

  // street props: barrels, crates, bench, bucket
  const barrel = (x, z, s = 1) => { const b = new THREE.Group(); b.add(mesh(new THREE.CylinderGeometry(0.33 * s, 0.30 * s, 0.82 * s, 14), M.beam)); b.add(mesh(new THREE.CylinderGeometry(0.36 * s, 0.36 * s, 0.50 * s, 14), M.beam)); for (const yy of [-0.26 * s, 0.26 * s]) { const t = mesh(new THREE.TorusGeometry(0.35 * s, 0.028, 5, 16), M.iron); t.rotation.x = Math.PI / 2; t.position.y = yy; b.add(t); } b.position.set(x, 0.41 * s, z); return b; };
  g.add(barrel(-2.55, -0.75), barrel(-3.18, -0.42, 0.92));
  const cr1 = bigBox(0.72, 0.72, 0.72, M.beam, 1.2, true, true); cr1.position.set(2.95, 0.36, -0.95); cr1.rotation.y = 0.22; g.add(cr1);
  const cr2 = bigBox(0.5, 0.5, 0.5, M.beam, 1.0, true, true); cr2.position.set(3.0, 0.97, -0.92); cr2.rotation.y = -0.3; g.add(cr2);
  // small sack pile
  for (const [sx, sz, r] of [[-1.85, -0.62, 0.30], [-1.70, -0.78, 0.24]]) { const sack = mesh(new THREE.SphereGeometry(r, 10, 8), M.cream); sack.scale.set(1.15, 0.85, 1.0); sack.position.set(sx, r * 0.8, sz); sack.rotation.y = r * 5; g.add(sack); }
  // wooden bench under the window (left)
  const bench = new THREE.Group();
  bench.add(put(box(1.5, 0.07, 0.42, M.beam), 0, 0.46, 0)); bench.add(put(box(1.5, 0.42, 0.07, M.beam), 0, 0.80, -0.20));
  for (const s of [-1, 1]) bench.add(put(box(0.08, 0.46, 0.38, M.beam), s * 0.62, 0.23, 0));
  bench.position.set(-3.7, 0, -0.95); g.add(bench);

  return { group: g, door, sign: signG, lampPos: [-2.15, 2.9, -0.96] };
}
