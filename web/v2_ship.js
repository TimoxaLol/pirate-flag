// «Пираты и флаги» v2 — detailed age-of-sail ships (hero / mid / lod).
// Local frame: deck y=0, waterline y=-1.9, bow toward -Z, stern +Z, beam along X.
// Lofted multi-band hull (tarred bottom / wale / painted upperworks), planked decks,
// raised quarterdeck, transom + stern gallery, bowsprit + figurehead, gun ports with lids
// and gun barrels, three masts with tops/yards, billowed cloth sails, LineSegments rigging
// with shrouds, ratlines, stays, backstays, lifts & braces, cloth flags and masthead pennant.
import * as THREE from './lib/three.module.js';
import { getM, getFlags, wakeTexture } from './v2_materials.js';
import { rng } from './pirate_base.js';
import { makeFlagCloth, makePennant, makeSail, makeFallenFlag } from './v2_cloth.js';

const M = getM();
const FLAGS = getFlags();
export const WATERLINE = -1.9;
export const KEEL = -2.7;
const STERN = 13.8, BOWT = -13.8, MID = 2.0;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

const grp = (...ch) => { const g = new THREE.Group(); ch.forEach(c => c && g.add(c)); return g; };
const mesh = (geo, mat) => { const o = new THREE.Mesh(geo, mat); o.castShadow = true; o.receiveShadow = true; return o; };
const box = (w, h, d, mat) => mesh(new THREE.BoxGeometry(w, h, d), mat);
const cyl = (rt, rb, h, s, mat) => mesh(new THREE.CylinderGeometry(rt, rb, h, s), mat);
const sph = (r, mat, w = 10) => mesh(new THREE.SphereGeometry(r, w, Math.max(6, w * 0.7 | 0)), mat);
const torus = (r, t, mat, rs = 6, ts = 18) => mesh(new THREE.TorusGeometry(r, t, rs, ts), mat);
const put = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };

export function spar(a, b, r1, r2, mat, seg = 10) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r2, r1, len, seg, 1, false), mat);
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

function mergeGeos(list) {
  let vc = 0, ic = 0;
  for (const g of list) { vc += g.attributes.position.count; ic += g.index.count; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2);
  const idx = new Uint32Array(ic);
  let vo = 0, io = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    uv.set(g.attributes.uv.array, vo * 2);
    const gi = g.index.array;
    for (let k = 0; k < gi.length; k++) idx[io++] = gi[k] + vo;
    vo += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

function sideBand(zs, yLo, yHi, side, ny, inset, hbFn, uvS = 2.4) {
  const nz = zs.length, cols = ny + 1, pos = [], uv = [], idx = [];
  for (let i = 0; i < nz; i++) {
    const z = zs[i], x = side * (hbFn(z) - inset), a = yLo(z), b = yHi(z);
    for (let j = 0; j <= ny; j++) { const y = a + (b - a) * (j / ny); pos.push(x, y, z); uv.push(z / uvS, y / uvS); }
  }
  for (let i = 0; i < nz - 1; i++) for (let j = 0; j < ny; j++) {
    const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
    if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function deckGeo(zs, yFn, hbFn, nAcross, inset, uvS = 2.4) {
  const nz = zs.length, cols = nAcross + 1, pos = [], uv = [], idx = [];
  for (let i = 0; i < nz; i++) {
    const z = zs[i], hw = Math.max(0.02, hbFn(z) - inset), y = yFn(z);
    for (let j = 0; j <= nAcross; j++) { const x = -hw + 2 * hw * (j / nAcross); pos.push(x, y, z); uv.push(z / uvS, x / uvS); }
  }
  for (let i = 0; i < nz - 1; i++) for (let j = 0; j < nAcross; j++) {
    const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------------- mast / yard / sail blueprint (hero scale) ----------------
const MAST_DEF = {
  hero: [
    { name: 'fore', z: -6.4, base: 0.0, lowerTop: 11.6, topmastTop: 16.6, tgTop: 19.4, platR: 0.92,
      yards: [[11.1, 13.0], [14.4, 10.2], [17.3, 7.2]],
      sails: [{ y: 10.98, wT: 11.8, wB: 13.4, h: 4.75, b: 0.82, r: 0.5 },
              { y: 14.32, wT: 9.2, wB: 11.7, h: 3.05, b: 0.64, r: 0.32 },
              { y: 17.2, wT: 6.4, wB: 8.8, h: 2.55, b: 0.45, r: 0.22 }] },
    { name: 'main', z: -0.2, base: 0.0, lowerTop: 12.9, topmastTop: 18.2, tgTop: 21.5, platR: 1.18,
      yards: [[12.45, 15.0], [16.0, 11.6], [19.25, 8.0]],
      sails: [{ y: 12.32, wT: 13.4, wB: 15.3, h: 5.5, b: 1.0, r: 0.6 },
              { y: 15.92, wT: 10.2, wB: 13.2, h: 3.4, b: 0.76, r: 0.38 },
              { y: 19.12, wT: 7.0, wB: 9.9, h: 2.95, b: 0.52, r: 0.26 }] },
    { name: 'mizzen', z: 7.6, base: 1.18, lowerTop: 11.5, topmastTop: 15.1, tgTop: 17.3, platR: 0.72,
      yards: [[10.9, 9.4], [13.8, 7.2], [15.85, 5.0]],
      sails: [{ y: 10.78, wT: 8.4, wB: 9.7, h: 4.0, b: 0.66, r: 0.4 },
              { y: 13.72, wT: 6.3, wB: 8.2, h: 2.35, b: 0.5, r: 0.26 },
              { y: 15.78, wT: 4.3, wB: 6.0, h: 2.0, b: 0.36, r: 0.18 }] },
  ],
};
export function getMastDef(kind) {
  const d = MAST_DEF.hero;
  if (kind === 'hero') return d;
  const f = kind === 'mid' ? 1.0 : 1.0;
  // mid/lod ships keep the silhouette with fewer sails (furled lower sail hidden on LODs)
  const keep = kind === 'mid' ? [2, 2, 2] : [2, 2, 1];
  return d.map((m, i) => ({ ...m, sails: m.sails.slice(0, keep[i]), yards: m.yards.slice(0, keep[i]) }));
}


// ---------- foam wake / bow wave / waterline foam ----------
let _wakeTex = null, _foamTex = null;
function sharedWakeTex() { if (!_wakeTex) _wakeTex = wakeTexture(); return _wakeTex; }
function sharedFoamTex() {
  if (_foamTex) return _foamTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'); const r = rng(5151);
  for (let i = 0; i < 2800; i++) {
    const x = r() * 256, yy = Math.pow(r(), 1.55);       // dense at the hull (v=0), feathering outward
    const a = (1 - yy) * (0.30 + r() * 0.55);
    g.fillStyle = `rgba(238,248,250,${a.toFixed(3)})`;
    g.beginPath(); g.ellipse(x, (1 - yy) * 63, 1.4 + r() * 6.5, 0.7 + r() * 2.2, 0, 0, 6.283); g.fill();
  }
  // a few longer streak lines parallel to the hull
  for (let i = 0; i < 26; i++) {
    const y = 50 + r() * 12, x = r() * 256, l = 22 + r() * 60;
    g.strokeStyle = `rgba(245,252,252,${(0.18 + r() * 0.30).toFixed(3)})`; g.lineWidth = 1 + r() * 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (r() - 0.5) * 3); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.colorSpace = THREE.SRGBColorSpace;
  _foamTex = t; return t;
}
function wakeQuad(z0, z1, w0, w1, u0, u1, y) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    -w0 / 2, y, z0, w0 / 2, y, z0, -w1 / 2, y, z1, w1 / 2, y, z1], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([u0, 0, u0, 1, u1, 0, u1, 1], 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geo.setIndex([0, 2, 1, 1, 2, 3]);
  return geo;
}
function foamStrip(side, hb) {
  const n = 46, pos = [], uv = [], idx = [], y = WATERLINE + 0.085;
  for (let i = 0; i <= n; i++) {
    const z = BOWT + 0.25 + (STERN - 0.15 - (BOWT + 0.25)) * (i / n);
    pos.push(side * (hb(z) - 0.10), y, z, side * (hb(z) + 0.34), y, z);
    uv.push(z / 2.2, 0, z / 2.2, 1);
    if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------------- ship builder ----------------
export function makeShip(opt = {}) {
  const kind = opt.kind || 'hero';
  const LOD = kind === 'lod', MID = kind === 'mid';
  const HB = opt.halfBeam || 3.5;
  const HB_STERN = HB * 0.75;
  const hb = (z) => {
    if (z <= MID) { const t = clamp((z - BOWT) / (MID - BOWT)); return 0.10 + (HB - 0.10) * Math.pow(Math.sin(t * Math.PI / 2), 0.72); }
    const u = clamp((z - MID) / (STERN - MID));
    return HB - (HB - HB_STERN) * Math.pow(u, 1.7);
  };
  const QD_Y = 1.18, QD_Z0 = 4.2;
  const deckY = (z) => (z >= QD_Z0 + 0.5 ? QD_Y : 0);
  const railTop = (z) => {
    let h = 0.98;
    if (z < -8) h += 0.72 * smooth((-8 - z) / 5.6);
    if (z > QD_Z0) h += 1.15 * smooth((z - QD_Z0) / 0.7);
    if (z > 5) h += 0.16 * smooth((z - 5) / 8.6);
    return h;
  };
  const WALE_LO = -0.16, WALE_HI = 0.27;
  const mats = {
    hullUp: M[opt.hull || 'hullOchre'], wale: M.hullBlack, hullLow: M.hullDark,
    trim: opt.trimMat || M.hullRed, cap: M.mastDark, deck: M.deck, inside: opt.insideMat || M.insideRed,
    spars: M.mast, beam: M.beam, iron: M.iron, brass: M.brass,
  };
  const group = new THREE.Group();
  group.name = opt.name || 'ship';

  // ---------- hull: lofted bands ----------
  const nz = LOD ? 18 : 46, zs = [];
  for (let i = 0; i <= nz; i++) zs.push(BOWT + (STERN - BOWT) * (i / nz));
  const upperLo = () => WALE_HI, upperHi = (z) => railTop(z);
  const geos = [];
  for (const side of [-1, 1]) {
    geos.push(sideBand(zs, () => KEEL, () => WALE_LO, side, 1, 0.0, hb));
  }
  let hullLow = mesh(mergeGeos(geos), mats.hullLow);
  group.add(hullLow);
  const waleG = [];
  for (const side of [-1, 1]) waleG.push(sideBand(zs, () => WALE_LO, () => WALE_HI, side, 1, 0.0, hb));
  group.add(mesh(mergeGeos(waleG), mats.wale));
  const upG = [];
  for (const side of [-1, 1]) upG.push(sideBand(zs, upperLo, upperHi, side, 2, 0.0, hb));
  group.add(mesh(mergeGeos(upG), mats.hullUp));

  // transom (flat stern) + raised taffrail
  const topStern = railTop(STERN), wS = hb(STERN);
  const transom = box(wS * 2, topStern - (-0.4), 0.30, mats.hullUp);
  put(transom, 0, (topStern - 0.4) / 2, STERN - 0.03); group.add(transom);
  const tWale = box(wS * 2 + 0.06, WALE_HI - WALE_LO, 0.34, mats.wale);
  put(tWale, 0, (WALE_HI + WALE_LO) / 2, STERN - 0.02); group.add(tWale);
  const tLow = box(wS * 2 - 0.1, 2.1, 0.26, mats.hullLow);
  put(tLow, 0, -1.45, STERN - 0.05); group.add(tLow);
  // gold trim band along the transom top & wale edge
  if (!LOD) {
    const tTop = box(wS * 2 + 0.10, 0.13, 0.38, mats.trim); put(tTop, 0, topStern + 0.02, STERN - 0.02); group.add(tTop);
  }

  // ---------- decks ----------
  const mz = []; const nDeck = LOD ? 12 : 26;
  for (let i = 0; i <= nDeck; i++) mz.push(-12.5 + (QD_Z0 - 0.25 + 12.5) * (i / nDeck));
  const mainDeck = mesh(deckGeo(mz, () => 0.0, hb, LOD ? 4 : 10, 0.16), mats.deck);
  group.add(mainDeck);
  const qz = []; const nQ = LOD ? 8 : 16;
  for (let i = 0; i <= nQ; i++) qz.push(QD_Z0 + 0.5 + (STERN - 0.12 - (QD_Z0 + 0.5)) * (i / nQ));
  const qDeck = mesh(deckGeo(qz, () => QD_Y, hb, LOD ? 4 : 9, 0.16), mats.deck);
  group.add(qDeck);
  // quarterdeck break bulkhead + top beam + steps
  const bulk = box(hb(QD_Z0 + 0.5) * 2 - 0.2, QD_Y + 0.10, 0.22, mats.beam);
  put(bulk, 0, (QD_Y + 0.10) / 2 - 0.05, QD_Z0 + 0.48); group.add(bulk);
  const bulkFace = box(hb(QD_Z0 + 0.5) * 2 - 1.0, QD_Y - 0.12, 0.06, mats.trim);
  put(bulkFace, 0, QD_Y / 2, QD_Z0 + 0.36); group.add(bulkFace);
  if (!LOD) {
    // companionway door + steps
    const step1 = box(1.35, 0.30, 0.62, mats.beam); put(step1, -1.55, 0.15, QD_Z0 - 0.02); group.add(step1);
    const step2 = box(1.35, 0.42, 0.50, mats.beam); put(step2, -1.55, 0.78, QD_Z0 + 0.28); group.add(step2);
    for (const s of [-1, 1]) {
      const rail = spar([-1.55 + s * 0.7, 0.35, QD_Z0 - 0.32], [-1.55 + s * 0.7, 1.55, QD_Z0 + 0.5], 0.035, 0.035, mats.spars, 6);
      group.add(rail);
    }
  }

  // ---------- inner bulwark + cap rail + wales ----------
  const inLo = (z) => (z > QD_Z0 + 0.5 ? QD_Y : 0.0);
  const innerG = [];
  if (!LOD) {
    for (const side of [-1, 1]) innerG.push(sideBand(zs, inLo, railTop, -side, 1, 0.14, hb));
    group.add(mesh(mergeGeos(innerG), mats.inside));
  }
  // cap rails (rounded timbers along the sheer)
  const capPts = (side) => { const pts = []; for (let i = 0; i <= 16; i++) { const z = BOWT + 0.25 + (STERN - BOWT - 0.3) * (i / 16); pts.push(new THREE.Vector3(side * (hb(z) - 0.02), railTop(z) + 0.02, z)); } return pts; };
  for (const side of [-1, 1]) {
    const cv = new THREE.CatmullRomCurve3(capPts(side), false, 'centripetal', 0.5);
    const rail = mesh(new THREE.TubeGeometry(cv, LOD ? 26 : 56, 0.095, 6, false), mats.cap);
    group.add(rail);
  }
  if (!LOD) {
    // painted sheer strake + gilded molding line
    for (const side of [-1, 1]) {
      const pts = []; for (let i = 0; i <= 14; i++) { const z = BOWT + 1.8 + (STERN - 2.2 - (BOWT + 1.8)) * (i / 14); pts.push(new THREE.Vector3(side * (hb(z) + 0.012), railTop(z) - 0.16, z)); }
      const cv = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
      group.add(mesh(new THREE.TubeGeometry(cv, 40, 0.05, 5, false), mats.trim));
    }
  }

  // ---------- stem post, keel, rudder, bowsprit, figurehead ----------
  group.add(spar([0, 2.25, STERN - 13.95], [0, 1.0, BOWT - 0.22], 0.17, 0.20, mats.wale, 8));
  group.add(spar([0, 1.0, BOWT - 0.22], [0, -1.3, BOWT + 0.5], 0.20, 0.16, mats.wale, 8));
  group.add(spar([0, -1.3, BOWT + 0.5], [0, -2.62, BOWT + 1.5], 0.16, 0.14, mats.wale, 8));
  if (!LOD) {
    group.add(put(cyl(0.13, 0.15, 2.4, 8, mats.wale), 0, -1.45, STERN + 0.28));
    // rudder pintles
    for (const y of [-0.6, -1.0]) group.add(put(box(0.30, 0.10, 0.12, mats.iron), 0, y, STERN + 0.14));
  }
  // bowsprit + jibboom
  const BS_A = [0, 1.55, -12.5], BS_B = [0, 3.55, -20.0], JB_B = [0, 4.55, -25.6];
  group.add(spar(BS_A, BS_B, 0.20, 0.13, mats.spars, 8));
  if (!LOD) {
    group.add(spar(BS_B, JB_B, 0.11, 0.055, mats.spars, 8));
    group.add(put(torus(0.15, 0.035, mats.iron, 5, 10), 0, 3.42, -19.2, Math.PI / 2 + 0.17, 0, 0));
    // spritsail yard under the bowsprit
    group.add(put(cyl(0.05, 0.07, 5.2, 6, mats.spars), 0, 1.95, -16.2, 0, 0, Math.PI / 2));
  }
  // figurehead: gilded scroll + bust at the stem head
  if (!LOD) {
    const fh = new THREE.Group();
    fh.add(put(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.10, 6, 14, Math.PI * 1.35), M.brass), 0, 1.52, -14.25, 0, Math.PI / 2, 0.5));
    fh.add(put(sph(0.20, M.brass, 10), 0, 1.92, -14.38));
    fh.add(put(cyl(0.16, 0.30, 0.72, 10, M.brass), 0, 1.42, -14.22, 0.42, 0, 0));
    fh.add(put(box(0.44, 0.10, 0.50, mats.trim), 0, 2.20, -13.82));
    group.add(fh);
  }

  // ---------- stern gallery + windows + lanterns ----------
  if (!LOD) {
    const gal = box(wS * 2 - 0.7, 0.86, 0.58, mats.trim);
    put(gal, 0, 1.86, STERN + 0.26); group.add(gal);
    const galTop = box(wS * 2 - 0.5, 0.10, 0.70, mats.wale); put(galTop, 0, 2.34, STERN + 0.30); group.add(galTop);
    const galBot = box(wS * 2 - 0.5, 0.12, 0.72, mats.wale); put(galBot, 0, 1.38, STERN + 0.30); group.add(galBot);
    const nWin = 5, gap = (wS * 2 - 1.25) / nWin;
    for (let i = 0; i < nWin; i++) {
      const x = -(wS - 0.62) + gap * (i + 0.5);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(gap * 0.62, 0.54), M.glassWarm);
      pane.position.set(x, 1.86, STERN + 0.555); group.add(pane);
      const frame = box(gap * 0.74, 0.64, 0.05, mats.brass); put(frame, x, 1.86, STERN + 0.535); group.add(frame);
      const pane2 = new THREE.Mesh(new THREE.PlaneGeometry(gap * 0.60, 0.50), M.glassWarm);
      pane2.position.set(x, 1.86, STERN + 0.566); group.add(pane2);
      // muntin
      group.add(put(box(0.035, 0.56, 0.03, mats.brass), x, 1.86, STERN + 0.58));
    }
    // quarter gallery windows on the hull sides aft
    for (const side of [-1, 1]) for (let k = 0; k < 2; k++) {
      const z = 11.0 + k * 1.35, x = side * (hb(z) + 0.03);
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.52), M.glassWarm);
      w.position.set(x, 1.72, z); w.rotation.y = side * Math.PI / 2; group.add(w);
      const fr = box(0.05, 0.64, 0.67, mats.brass); put(fr, side * (hb(z) + 0.0), 1.72, z); group.add(fr);
      const w2 = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.46), M.glassWarm);
      w2.position.set(side * (hb(z) + 0.032), 1.72, z); w2.rotation.y = side * Math.PI / 2; group.add(w2);
    }
    // stern lanterns
    for (const side of [-1, 1]) {
      const lx = side * (wS - 0.35);
      group.add(spar([lx, 2.36, STERN + 0.35], [lx, 2.95, STERN + 0.42], 0.045, 0.035, mats.wale, 6));
      const glass = put(sph(0.17, M.glassWarm, 10), lx, 3.02, STERN + 0.43); glass.scale.set(1, 1.25, 1); group.add(glass);
      group.add(put(cyl(0.02, 0.16, 0.10, 8, mats.brass), lx, 3.24, STERN + 0.43));
      group.add(put(cyl(0.16, 0.06, 0.09, 8, mats.brass), lx, 2.82, STERN + 0.43));
    }
  }

  // ---------- gun ports + cannons ----------
  const detail = new THREE.Group(); group.add(detail);
  const ports = [];
  if (!LOD) {
    const mainPortsZ = [-9.0, -6.7, -4.4, -2.1, 0.2, 2.5, 4.35]; // 7 a side
    for (const z of mainPortsZ) {
      if (z < -10.5 || z > QD_Z0 - 0.1) continue;
      const hbz = hb(z);
      for (const side of [-1, 1]) {
        const g = new THREE.Group(); g.position.set(side * hbz, 0.60, z); g.rotation.y = side > 0 ? 0 : Math.PI;
        // local +X is outward for both sides after rotation
        const hole = box(0.06, 0.54, 0.72, M.dark); hole.position.set(0.02, 0, 0); g.add(hole);
        const frT = box(0.10, 0.075, 0.88, mats.trim); frT.position.set(0.03, 0.295, 0); g.add(frT);
        const frB = box(0.10, 0.075, 0.88, mats.trim); frB.position.set(0.03, -0.295, 0); g.add(frB);
        const frL = box(0.10, 0.66, 0.075, mats.trim); frL.position.set(0.03, 0, 0.405); g.add(frL);
        const frR = box(0.10, 0.66, 0.075, mats.trim); frR.position.set(0.03, 0, -0.405); g.add(frR);
        // hinged lid swung up and outward
        const lid = box(0.055, 0.62, 0.80, mats.trim); lid.position.set(0.30, 0.58, 0); lid.rotation.z = -0.95; g.add(lid);
        // carriage + gun barrel poking out
        if (kind === 'hero') {
          const barrel = cyl(0.085, 0.125, 0.78, 10, mats.iron); barrel.rotation.z = Math.PI / 2; barrel.position.set(0.26, -0.02, 0); g.add(barrel);
          const muzzle = torus(0.10, 0.03, mats.iron, 5, 10); muzzle.rotation.y = Math.PI / 2; muzzle.position.set(0.65, -0.02, 0); g.add(muzzle);
          const casc = sph(0.07, mats.iron, 8); casc.position.set(-0.13, -0.02, 0); g.add(casc);
        }
        group.add(g);
        ports.push({ side, z, y: 0.60, x: side * hbz });
      }
    }
    // quarterdeck ports (smaller, 3 a side)
    for (const z of [6.3, 8.45, 10.6]) {
      const hbz = hb(z);
      for (const side of [-1, 1]) {
        const g = new THREE.Group(); g.position.set(side * hbz, 1.76, z); g.rotation.y = side > 0 ? 0 : Math.PI;
        const hole = box(0.06, 0.42, 0.60, M.dark); hole.position.set(0.02, 0, 0); g.add(hole);
        const frT = box(0.09, 0.06, 0.74, mats.trim); frT.position.set(0.03, 0.235, 0); g.add(frT);
        const frB = box(0.09, 0.06, 0.74, mats.trim); frB.position.set(0.03, -0.235, 0); g.add(frB);
        const frL = box(0.09, 0.52, 0.06, mats.trim); frL.position.set(0.03, 0, 0.34); g.add(frL);
        const frR = box(0.09, 0.52, 0.06, mats.trim); frR.position.set(0.03, 0, -0.34); g.add(frR);
        const lid = box(0.05, 0.50, 0.66, mats.trim); lid.position.set(0.25, 0.47, 0); lid.rotation.z = -0.95; g.add(lid);
        group.add(g);
      }
    }
  } else {
    // LOD: painted dark port squares along the band
    for (const z of [-8.6, -6.1, -3.6, -1.1, 1.4, 3.7]) for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.46), M.dark);
      p.position.set(side * (hb(z) + 0.02), 0.60, z); p.rotation.y = side * Math.PI / 2; group.add(p);
    }
  }

  // ---------- deck furniture (hero & mid) ----------
  if (!LOD) {
    // hatch gratings (two)
    for (const [hz, hw, hd] of [[-3.4, 1.9, 2.3], [2.3, 1.5, 1.6]]) {
      const hg = new THREE.Group();
      const fr = box(hw, 0.14, hd, mats.beam); fr.position.y = 0.07; hg.add(fr);
      const inner = box(hw - 0.18, 0.03, hd - 0.18, M.dark); inner.position.y = 0.135; hg.add(inner);
      for (let k = -2; k <= 2; k++) { const sl = box(hw - 0.16, 0.045, 0.07, mats.spars); sl.position.set(0, 0.16, k * hd / 5.8); hg.add(sl); }
      for (const k of [-0.3, 0.3]) { const sl = box(0.07, 0.04, hd - 0.16, mats.spars); sl.position.set(k * hw, 0.155, 0); hg.add(sl); }
      hg.position.set(0, 0, hz); group.add(hg);
    }
    // capstan
    const cap = new THREE.Group();
    cap.add(put(cyl(0.42, 0.52, 0.55, 12, mats.beam), 0, 1.05, 0));
    cap.add(put(cyl(0.28, 0.40, 0.85, 12, mats.beam), 0, 0.42, 0));
    cap.add(put(cyl(0.52, 0.52, 0.10, 12, mats.iron), 0, 1.36, 0));
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; const bar = cyl(0.035, 0.035, 1.1, 6, mats.spars); bar.rotation.z = Math.PI / 2; bar.position.set(Math.cos(a) * 0.55, 1.30, Math.sin(a) * 0.55); bar.rotation.y = -a; cap.add(bar); }
    cap.position.set(0, 0, 3.55); group.add(cap);
    // barrels & crates along both rails (kept out of walking lanes)
    const barrel = (x, y, z) => {
      const b = new THREE.Group();
      b.add(put(cyl(0.27, 0.25, 0.62, 12, mats.beam), 0, 0.44, 0));
      b.add(put(cyl(0.30, 0.30, 0.40, 12, mats.beam), 0, 0.44, 0));
      for (const yy of [0.20, 0.68]) b.add(put(torus(0.29, 0.022, mats.iron, 5, 14), 0, yy, 0, Math.PI / 2, 0, 0));
      b.position.set(x, y, z); return b;
    };
    const crate = (x, y, z, s = 0.55, ry = 0.2) => { const c = box(s, s, s, mats.beam); put(c, x, y + s / 2, z, 0, ry, 0); return c; };
    group.add(barrel(2.55, 0, -4.3), barrel(2.74, 0, -3.5), barrel(2.45, 0, -5.3), crate(2.5, 0, 1.9), crate(2.2, 0, 2.6, 0.45, -0.3));
    group.add(barrel(-2.55, 0, -5.6), barrel(-2.72, 0, -4.8), crate(-2.45, 0, -3.6, 0.6, -0.15), crate(-2.35, 0, -3.0, 0.44, 0.3));
    // rope coils near mast bases
    for (const [cx, cz] of [[1.15, -0.9], [-1.3, 0.35], [1.5, 0.7]]) {
      for (let k = 0; k < 3; k++) group.add(put(torus(0.30 - k * 0.03, 0.055, mats.spars, 5, 14), cx + k * 0.02, 0.055 + k * 0.085, cz, Math.PI / 2, 0, 0));
    }
    // pin rails with belaying pins at the mast partners
    for (const side of [-1, 1]) {
      const pr = box(1.7, 0.14, 0.16, mats.beam); put(pr, side * 2.15, 0.72, 1.0); group.add(pr);
      for (let k = -3; k <= 3; k++) { const pin = cyl(0.025, 0.035, 0.34, 6, mats.spars); pin.position.set(side * 2.15 + k * 0.24, 0.80, 1.0); group.add(pin); }
    }
    // ship's wheel + binnacle on quarterdeck
    const wheel = new THREE.Group();
    wheel.add(put(torus(0.48, 0.05, mats.beam, 6, 22), 0, 0, 0));
    wheel.add(put(torus(0.30, 0.035, mats.beam, 6, 18), 0, 0, 0));
    wheel.add(put(cyl(0.10, 0.10, 0.16, 10, mats.brass), 0, 0, 0, Math.PI / 2, 0, 0));
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; const sp = cyl(0.028, 0.035, 1.22, 6, mats.spars); sp.rotation.z = a; sp.position.set(-Math.sin(a) * 0, 0, 0); wheel.add(sp); }
    wheel.position.set(0, QD_Y + 0.92, 10.6); wheel.rotation.y = 0; group.add(wheel);
    group.add(put(box(0.55, 0.95, 0.42, mats.beam), 0, QD_Y + 0.475, 9.75));
    group.add(put(cyl(0.09, 0.11, 0.28, 8, mats.brass), 0, QD_Y + 1.08, 9.75));
    // skylight on quarterdeck
    const sky = new THREE.Group();
    sky.add(put(box(1.0, 0.34, 0.75, mats.beam), 0, 0.17, 0));
    sky.add(put(box(0.82, 0.05, 0.57, M.glassWarm), 0, 0.36, 0));
    sky.add(put(box(1.16, 0.06, 0.91, mats.beam), 0, 0.43, 0));
    sky.position.set(0, QD_Y, 6.2); group.add(sky);
    // ship's bell on a small belfry at the break of the quarterdeck
    const bell = new THREE.Group();
    bell.add(put(box(0.10, 1.0, 0.10, mats.beam), -0.34, 0.5, 0)); bell.add(put(box(0.10, 1.0, 0.10, mats.beam), 0.34, 0.5, 0));
    bell.add(put(box(0.84, 0.10, 0.12, mats.beam), 0, 1.02, 0));
    bell.add(put(cyl(0.10, 0.17, 0.26, 10, mats.brass), 0, 0.86, 0));
    bell.add(put(sph(0.035, mats.brass, 6), 0, 0.72, 0));
    bell.position.set(0.0, QD_Y + 0.15, QD_Z0 + 0.62); group.add(bell);
    // gangway plank & sea chest near main chains
    group.add(put(box(0.5, 0.38, 0.9, mats.beam), 2.3, 0.19, 3.3, 0, 0.1, 0));
    // anchor hanging at the bow (both sides)
    for (const side of [-1, 1]) {
      const ax = side * (hb(-10.6) + 0.14);
      const anc = new THREE.Group();
      anc.add(spar([0, 0.5, 0], [0, -0.7, 0], 0.045, 0.055, mats.iron, 6));
      anc.add(put(torus(0.26, 0.05, mats.iron, 5, 12, Math.PI * 1.2), 0, -0.72, 0, 0, 0, Math.PI * 0.9));
      anc.add(put(box(0.62, 0.07, 0.07, mats.iron), 0, 0.42, 0));
      anc.position.set(ax, 0.75, -10.2); anc.rotation.z = side * 0.10; group.add(anc);
    }
  }

  // ---------- masts, tops, yards, sails ----------
  const mastsDef = getMastDef(kind);
  const sails = [], yards = [];
  const rigPts = [];
  const L = (a, b) => { rigPts.push(a[0], a[1], a[2], b[0], b[1], b[2]); };
  for (const md of mastsDef) {
    const z = md.z, base = md.base, top = md.tgTop;
    const m = new THREE.Group();
    // lower mast / topmast / topgallant
    m.add(spar([0, base, z], [0, md.lowerTop - 0.1, z], 0.42, 0.30, mats.spars, LOD ? 8 : 12));
    m.add(spar([0, md.lowerTop - 0.2, z], [0, md.topmastTop, z], 0.24, 0.15, mats.spars, LOD ? 7 : 10));
    m.add(spar([0, md.topmastTop - 0.2, z], [0, top, z], 0.125, 0.055, mats.spars, LOD ? 6 : 8));
    m.add(put(sph(0.14, mats.brass, 8), 0, top + 0.10, z));
    if (!LOD) {
      // mast partners / wedges at deck
      m.add(put(cyl(0.58, 0.66, 0.22, 10, mats.beam), 0, base + 0.11, z));
      // iron hoops
      for (const y of [base + 1.2, base + 5.0, md.lowerTop - 1.6]) m.add(put(torus(0.40, 0.032, mats.iron, 5, 12), 0, y, z, Math.PI / 2, 0, 0));
      // fighting top (platform) with rail posts
      const plat = put(cyl(md.platR, md.platR * 0.82, 0.12, 16, mats.mastDark || mats.beam), 0, md.lowerTop, z);
      m.add(plat);
      const pr = md.platR * 0.92;
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; m.add(spar([Math.cos(a) * pr, md.lowerTop + 0.05, z + Math.sin(a) * pr], [Math.cos(a) * pr, md.lowerTop + 0.58, z + Math.sin(a) * pr], 0.022, 0.022, mats.spars, 5)); }
      m.add(put(torus(pr, 0.028, mats.spars, 5, 20), 0, md.lowerTop + 0.58, z, Math.PI / 2, 0, 0));
      // crosstrees on topmast head
      m.add(put(box(1.1, 0.07, 0.26, mats.spars), 0, md.topmastTop - 0.25, z));
      m.add(put(box(0.26, 0.07, 1.1, mats.spars), 0, md.topmastTop - 0.25, z));
    } else {
      m.add(put(cyl(md.platR * 0.9, md.platR * 0.75, 0.10, 8, mats.beam), 0, md.lowerTop, z));
    }
    // yards + sails
    md.yards.forEach(([yy, ylen], i) => {
      const yard = cyl(0.085, 0.13, ylen, LOD ? 6 : 9, mats.spars);
      yard.rotation.z = Math.PI / 2; yard.position.set(0, yy, z - 0.34); m.add(yard);
      yards.push(yard);
      if (!LOD) {
        // iron yard truss at the mast
        m.add(put(torus(0.19, 0.035, mats.iron, 5, 10), 0, yy, z - 0.34, 0, 0, 0));
      }
    });
    md.sails.forEach((sd, i) => {
      const s = makeSail(sd.wT, sd.wB, sd.h, { bulge: sd.b, roach: sd.r, phase: (md.z + i * 1.7), segX: LOD ? 8 : 12, segY: LOD ? 6 : 9 });
      const sm = mesh(s.geo, M.sail);
      sm.position.set(0, sd.y - sd.h / 2 - 0.05, z - 0.44);
      sm.castShadow = !LOD; sm.frustumCulled = false;
      m.add(sm); sails.push({ sail: s, mesh: sm, phase: md.z * 0.7 + i });
      if (!LOD) {
        const clewY = sd.y - sd.h - 0.05 + (sd.r || 0) * 0.88, clewZ = z - 0.44 - (sd.b || 0) * 0.9;
        for (const side of [-1, 1]) {
          const cx = side * sd.wB * 0.44;
          // sheet: sail clew down and aft to the rail
          const az = z + (md.name === 'mizzen' ? 1.9 : 2.5), sx = side * (hb(az) + 0.14), sy = railTop(az) - 0.06;
          L([cx, clewY, clewZ], [sx, sy, az]);
          // clewline: clew back up to the yard / mast cap
          L([cx, clewY, clewZ], [side * sd.wT * 0.30, sd.y + 0.05, z - 0.34]);
        }
      }
    });
    // ---------- rigging lines ----------
    if (!LOD) {
      // shrouds with ratlines: 3 lines per side from platform to hull channel
      for (const side of [-1, 1]) {
        const topY = md.lowerTop - 0.25, topX = side * (md.platR * 0.72);
        // channel (chain-wale) projecting from the hull, iron strop, and three deadeyes
        const cz = z + 0.72 + (md.name === 'fore' ? 0.25 : 0);
        const chY = railTop(cz) - 0.44;
        m.add(put(box(0.36, 0.09, 1.78, mats.beam), side * (hb(cz) + 0.18), chY, cz));
        m.add(put(box(0.055, 0.11, 1.86, mats.iron), side * (hb(cz) + 0.355), chY, cz));
        for (let k = 0; k < 3; k++) {
          const dz = cz - 0.60 + k * 0.44, dx = side * (hb(dz) + 0.27);
          m.add(put(cyl(0.070, 0.070, 0.12, 10, mats.spars), dx, chY + 0.15, dz));
          m.add(put(torus(0.088, 0.024, mats.iron, 5, 12), dx, chY + 0.15, dz, 0, Math.PI / 2, 0));
          m.add(spar([dx, chY + 0.21, dz], [dx * 0.985, chY + 0.34, dz], 0.014, 0.014, mats.spars, 4));
        }
        const anchors = [];
        for (let k = 0; k < 3; k++) {
          const az = z + 0.15 + k * 0.48 + (md.name === 'fore' ? 0.25 : 0);
          const ax = side * (hb(az) + 0.27), ay = chY + 0.25;
          L([topX - side * k * 0.06, topY, z + 0.15 + k * 0.06], [ax, ay, az]);
          anchors.push([ax, ay, az, topX - side * k * 0.06, topY, z + 0.15 + k * 0.06]);
        }
        // ratlines: rungs between first and third shroud
        const [a0, a2] = [anchors[0], anchors[2]];
        const nR = Math.round((a0[1] - 2.2) / 0.42);
        for (let r = 1; r < nR; r++) {
          const t = r / nR;
          const p0 = [a0[0] + (a0[3] - a0[0]) * t, a0[1] + (a0[4] - a0[1]) * t, a0[2] + (a0[5] - a0[2]) * t];
          const p2 = [a2[0] + (a2[3] - a2[0]) * t, a2[1] + (a2[4] - a2[1]) * t, a2[2] + (a2[5] - a2[2]) * t];
          L(p0, p2);
        }
        // topmast shrouds (2) from topmast head to platform rim
        for (let k = 0; k < 2; k++) {
          const px = side * md.platR * (0.66 + k * 0.16);
          L([side * 0.07, md.topmastTop - 0.35, z], [px, md.lowerTop + 0.10, z + 0.17 + k * 0.20]);
        }
        // backstays from topmast/topgallant to channel aft
        const bz = z + (md.name === 'mizzen' ? 2.1 : 2.8);
        L([side * 0.10, md.topmastTop - 0.3, z], [side * (hb(bz) + 0.2), railTop(bz), bz]);
        L([side * 0.06, md.tgTop - 0.3, z], [side * (hb(bz + 0.6) + 0.2), railTop(bz + 0.6), bz + 0.6]);
        // lifts from each yard arm to the mast above
        md.yards.forEach(([yy, ylen], i) => {
          const ny = i === 0 ? md.lowerTop + 0.1 : (i === 1 ? md.topmastTop - 0.1 : md.tgTop - 0.3);
          L([side * ylen * 0.49, yy, z - 0.34], [side * 0.16, ny, z]);
          // footropes under the yard
          L([side * ylen * 0.44, yy + 0.05, z - 0.42], [side * ylen * 0.16, yy - 0.22, z - 0.42]);
          L([side * ylen * 0.16, yy - 0.22, z - 0.42], [0, yy - 0.02, z - 0.36]);
        });
      }
    }
    group.add(m);   // <-- mast, tops, yards, sails, channels must be part of the ship!
  }
  // stays between masts & to the bowsprit
  const mz0 = mastsDef[0], mz1 = mastsDef[1], mz2 = mastsDef[2];
  if (!LOD) {
    L([0, mz0.lowerTop - 0.1, mz0.z], [0, 2.05, -18.4]);                 // fore stay to bowsprit
    L([0, mz0.topmastTop - 0.2, mz0.z], [0, 3.65, -23.2]);               // fore topmast stay
    L([0, mz1.lowerTop - 0.2, mz1.z], [0, 0.8, mz0.z - 1.4]);            // main stay to fore mast
    L([0, mz1.topmastTop - 0.3, mz1.z], [0, mz0.lowerTop + 0.4, mz0.z]); // main topmast stay
    L([0, mz2.lowerTop - 0.2, mz2.z], [0, 1.1, mz1.z + 1.4]);
    L([0, mz2.topmastTop - 0.3, mz2.z], [0, mz1.lowerTop + 0.2, mz1.z]);
    // braces from fore yard arms to main mast & main yards to mizzen
    for (const side of [-1, 1]) {
      L([side * 6.4, 11.1, mz0.z - 0.34], [side * 0.35, 6.5, mz1.z]);
      L([side * 5.0, 14.4, mz0.z - 0.34], [side * 0.3, 10.5, mz1.z]);
      L([side * 7.4, 12.45, mz1.z - 0.34], [side * 0.3, 6.0, mz1.z + 4.0]);
      L([side * 5.8, 16.0, mz1.z - 0.34], [side * 0.3, 9.0, mz1.z + 4.0]);
      L([side * 4.7, 10.9, mz2.z - 0.34], [side * 0.25, 5.0, mz1.z + 1.6]);
    }
  } else {
    L([0, mz0.lowerTop - 0.1, mz0.z], [0, 2.05, -18.2]);
    L([0, mz1.lowerTop - 0.2, mz1.z], [0, 0.8, mz0.z - 1.4]);
    L([0, mz2.lowerTop - 0.2, mz2.z], [0, 1.1, mz1.z + 1.4]);
  }
  // Rigging is real thin rope geometry (merged 4-sided tubes), never GL lines: crisp at any
  // distance, casts no shadow, and immune to line-rasterizer artefacts near the camera.
  {
    const list = [], A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3();
    const Q = new THREE.Quaternion(), M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
    const rr = LOD ? 0.032 : 0.024;
    for (let i = 0; i < rigPts.length; i += 6) {
      A.set(rigPts[i], rigPts[i + 1], rigPts[i + 2]); B.set(rigPts[i + 3], rigPts[i + 4], rigPts[i + 5]);
      D.subVectors(B, A); const len = D.length(); if (len < 1e-4) continue;
      const cg = new THREE.CylinderGeometry(rr, rr, len, 4, 1, true);
      Q.setFromUnitVectors(UP, D.normalize());
      M.compose(A.add(B).multiplyScalar(0.5), Q, ONE);
      cg.applyMatrix4(M); list.push(cg);
    }
    const rig = new THREE.Mesh(mergeGeos(list), new THREE.MeshStandardMaterial({ color: opt.rigColor || '#2a2118', roughness: 0.94, metalness: 0.0, envMapIntensity: 0.4 }));
    rig.castShadow = false; rig.receiveShadow = false; rig.frustumCulled = false; rig.name = 'rigging';
    group.add(rig);
  }

  // ---------- flags ----------
  const flagsG = new THREE.Group(); group.add(flagsG);
  const mainM = mastsDef[1], foreM = mastsDef[0];
  const flagW = opt.flagW || (LOD ? 3.0 : 4.0), flagH = flagW * 0.60;
  const flags = {};
  // A visible wooden jackstaff beside the mast + turned brass truck, iron braces back to the mast,
  // and a real halyard: masthead block → staff truck → down past the hoist to a deck cleat.
  // Every flag therefore flies from a staff/halyard that can be seen holding it.
  function addFlagStaff(fx, fz, mastZ, topY, baseY, mastTopY) {
    const sg = new THREE.Group(); sg.name = 'flagStaff';
    const sTop = topY + 0.42, sBase = Math.max(0.04, baseY);
    sg.add(spar([fx, sBase, fz], [fx, sTop, fz], 0.072, 0.044, mats.spars, 8));
    sg.add(put(sph(0.10, mats.brass, 10), fx, sTop + 0.06, fz));
    // wooden/iron brackets tying the staff to the mast so it cannot float
    for (const by of [sBase + 1.12, (sBase + sTop) * 0.52, sTop - 1.55]) {
      sg.add(spar([fx * 0.15, by, mastZ], [fx, by, fz], 0.05, 0.05, mats.iron, 6));
      sg.add(put(torus(0.085, 0.028, mats.iron, 5, 10), fx, by, fz, Math.PI / 2, 0, 0));
    }
    // masthead halyard block + two visible rope parts (hauling part and after part)
    sg.add(spar([0.0, mastTopY - 0.35, mastZ - 0.04], [fx, sTop - 0.08, fz], 0.024, 0.024, mats.rope, 6));
    sg.add(spar([fx + 0.055, sTop - 0.08, fz + 0.03], [fx + 0.075, sBase + 0.35, fz + 0.10], 0.026, 0.026, mats.rope, 6));
    sg.add(spar([fx - 0.05, sTop - 0.08, fz - 0.02], [fx - 0.04, sBase + 0.35, fz + 0.04], 0.022, 0.022, mats.rope, 6));
    sg.add(put(sph(0.075, mats.iron, 8), 0, mastTopY - 0.35, mastZ - 0.04));
    sg.add(put(box(0.22, 0.13, 0.13, mats.beam), fx + 0.07, sBase + 0.32, fz + 0.09));
    // two brass hoist rings (upper and lower lift) gripping the staff
    for (const ry of [sTop - 0.06, topY - flagH + 0.02]) sg.add(put(torus(0.10, 0.025, mats.brass, 6, 12), fx, ry, fz, Math.PI / 2, 0, 0));
    flagsG.add(sg);
  }
  if (kind === 'hero') {
    const anchorY = mainM.tgTop - flagH / 2 - 0.55;
    // hoist sits on a jackstaff 0.24 m off the main mast, 0.46 m forward of its axis
    flags.anchor = { x: 0.24, y: anchorY, z: mainM.z - 0.46 };
    addFlagStaff(flags.anchor.x, flags.anchor.z, mainM.z, mainM.tgTop, 0.0, mainM.tgTop);
    flags.trade = makeFlagCloth(FLAGS.trade.map, flagW, flagH, { phase: 0.3, amp: 0.95, sag: 0.55 });
    flags.black = makeFlagCloth(FLAGS.black.map, flagW, flagH, { phase: 1.1, amp: 1.0, sag: 0.50 });
    for (const c of [flags.trade, flags.black]) { c.mesh.position.set(flags.anchor.x, flags.anchor.y, flags.anchor.z); flagsG.add(c.mesh); }
    flags.pennant = makePennant(FLAGS.navy.map, 4.6, 0.42, { color: '#ffd9a0' });
    flags.pennant.mesh.position.set(0.08, mainM.tgTop + 0.28, mainM.z);
    flagsG.add(flags.pennant.mesh);
    // fallen trade flag on the deck at the main mast (hidden until used)
    flags.fallen = makeFallenFlag(FLAGS.trade.map, 3.3, 2.05, 5);
    flags.fallen.position.set(0.35, 0.028, 0.25); flags.fallen.rotation.y = 0.55; flags.fallen.visible = false;
    group.add(flags.fallen);
    // mizzen gaff pennant on its own short staff
    addFlagStaff(0.16, mz2.z - 0.40, mz2.z, mz2.tgTop - 1.25, QD_Y, mz2.tgTop);
    flags.top = makeFlagCloth(FLAGS[opt.flagTop || 'trade'].map, 2.2, flagH * 0.78, { phase: 2.2, amp: 0.8, sag: 0.35 });
    flags.top.mesh.position.set(0.16, mz2.tgTop - 1.25, mz2.z - 0.40); flagsG.add(flags.top.mesh);
  } else {
    const fk = opt.flag || 'trade';
    const hx = 0.16, hz = foreM.z - 0.34;
    addFlagStaff(hx, hz, foreM.z, foreM.tgTop, 0.0, foreM.tgTop);
    const cloth = makeFlagCloth(FLAGS[fk].map, flagW, flagH, { phase: 0.8 + (opt.seed || 0), amp: 0.85, sag: 0.5, segX: LOD ? 12 : 20, segY: LOD ? 7 : 10 });
    cloth.mesh.position.set(hx, foreM.tgTop - flagH / 2 - 0.35, hz);
    flagsG.add(cloth.mesh);
    flags.main = cloth;
    flags.kind = fk;
    if (!LOD) {
      flags.pennant = makePennant(FLAGS.navy.map, 3.4, 0.34, { color: '#ffd9a0' });
      flags.pennant.mesh.position.set(0.06, mainM.tgTop + 0.22, mainM.z); flagsG.add(flags.pennant.mesh);
    }
  }

  // ---------- wake, bow wave & waterline foam (ships visibly sit in and move through water) ----------
  {
    const wakeMat = new THREE.MeshBasicMaterial({ map: sharedWakeTex(), transparent: true, opacity: 0.84, depthWrite: false, side: THREE.DoubleSide, color: '#f3fbfb' });
    const wl = HB * 3.1, yw = WATERLINE + 0.11;
    const wakeGeo = wakeQuad(STERN - 2.2, STERN + 30, wl, wl, 0.98, 0.02, yw);
    const west = new THREE.Mesh(wakeGeo, wakeMat); west.renderOrder = 2; west.frustumCulled = false; group.add(west);
    const bowGeo = wakeQuad(BOWT + 0.4, BOWT - 7.2, HB * 2.5, HB * 2.5, 0.0, 0.94, yw);
    const bowM = new THREE.Mesh(bowGeo, wakeMat); bowM.renderOrder = 2; bowM.frustumCulled = false; group.add(bowM);
    if (!LOD) {
      const foamMat = new THREE.MeshBasicMaterial({ map: sharedFoamTex(), transparent: true, opacity: 0.90, depthWrite: false, side: THREE.DoubleSide, color: '#f6fdfd' });
      for (const side of [-1, 1]) { const fm = new THREE.Mesh(foamStrip(side, hb), foamMat); fm.renderOrder = 3; fm.frustumCulled = false; group.add(fm); }
      // stern churn right under the counter
      const st = wakeQuad(STERN - 1.2, STERN + 3.2, HB * 1.8, HB * 2.6, 0.72, 0.98, yw + 0.01);
      const stm = new THREE.Mesh(st, foamMat); stm.renderOrder = 3; stm.frustumCulled = false; group.add(stm);
    }
  }

  group.traverse(o => { if (o.isMesh) { o.castShadow = opt.noShadow ? false : o.castShadow; } });

  // ---------- per-frame animation ----------
  function update(t, o = {}) {
    const wind = o.wind === undefined ? 1 : o.wind;
    for (const s of sails) s.sail.shape(t, wind);
    if (flags.trade) flags.trade.update(t, o.tradeState || {});
    if (flags.black) flags.black.update(t, o.blackState || {});
    if (flags.pennant) flags.pennant.update(t, wind);
    if (flags.top) flags.top.update(t + 1.7, { wind: wind * 0.9, ampK: 0.9 });
    if (flags.main) flags.main.update(t, { wind, ampK: flags.strength === undefined ? 0.95 : flags.strength, fill: flags.fill === undefined ? 1 : flags.fill });
  }
  update(0, {});

  return {
    group, kind, hb, railTop, deckY, QD_Y, QD_Z0, STERN, sails, flags, masts: mastsDef, ports,
    rainTop: railTop(STERN), flagTopY: mainM.tgTop, update,
    setFlag(kindName) {
      if (flags.main) { flags.main.mat.map = FLAGS[kindName].map; flags.main.mat.needsUpdate = true; flags.kind = kindName; }
    },
  };
}
