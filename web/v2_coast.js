// «Пираты и флаги» v2 — harbour coast: animated ocean, quay, cobbled promenade, terraced
// harbour town with gabled houses, church tower, bastion fort, lighthouse, wooden pier,
// moored boats, cliffs, trees, gulls. Scenery is crisp PBR geometry (no post FX).
import * as THREE from './lib/three.module.js';
import { getM, getFlags, skyTexture } from './v2_materials.js';
import { makeFlagCloth } from './v2_cloth.js';
import { rng } from './pirate_base.js';

export const WATER_Y = -1.9;
const M = getM();
const FLAGS = getFlags();
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mesh = (geo, mat, cast = false, recv = false) => { const o = new THREE.Mesh(geo, mat); o.castShadow = cast; o.receiveShadow = recv; return o; };
const put = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };

export function scaleUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return geo;
}
// Box whose UVs tile at `tile` metres per texture repeat on every face.
export function bigBox(w, h, d, mat, tile = 2.6, cast = false, recv = false) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  // face order: +x, -x, +y, -y, +z, -z (4 verts each)
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
  }
  return mesh(g, mat, cast, recv);
}

export function hillY(x, z) {
  const t = Math.max(0, z - 84);
  let y = 0.6 + 0.11 * t + 0.00035 * t * t;
  y += 1.0 * Math.sin(x * 0.035 + 0.6) + 0.55 * Math.sin(x * 0.085 + 2.1) + 0.25 * Math.sin(x * 0.21 + z * 0.031);
  y += 4.5 * smooth((Math.abs(x) - 98) / 42) * (0.5 + 0.02 * t);
  y += 5.2 * Math.exp(-((x - 118) ** 2 + (z - 100) ** 2) / (2 * 24 * 24));
  y += 5.6 * Math.exp(-((x + 131) ** 2 + (z - 95) ** 2) / (2 * 18 * 18));
  y += 3.8 * Math.exp(-((x + 146) ** 2 + (z - 86) ** 2) / (2 * 9 * 9));
  y += 2.2 * Math.sin(x * 0.045 + z * 0.05) * smooth((z - 130) / 60);
  return y;
}

function terrain() {
  const nx = 60, nz = 38, x0 = -200, x1 = 200, z0 = 82, z1 = 300;
  const pos = [], col = [], idx = [];
  const cA = new THREE.Color('#5d7442'), cB = new THREE.Color('#7d854d'), cC = new THREE.Color('#8c7c5f'), cD = new THREE.Color('#6d6657');
  const r = rng(77);
  const terrainY = (x, z) => {
    const h = hillY(x, z);
    const k = (1 - smooth((Math.abs(x) - 104) / 10)) * (1 - smooth((z - 95.5) / 8.5));
    return h * (1 - k) + 0.95 * k;
  };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + (x1 - x0) * (i / nx), z = z0 + (z1 - z0) * Math.pow(j / nz, 1.35);
    const y = terrainY(x, z);
    pos.push(x, y, z);
    const n1 = 0.5 + 0.5 * Math.sin(x * 0.11 + z * 0.07) * Math.sin(x * 0.03 - z * 0.05 + 1.2);
    const c = new THREE.Color();
    if (z < 100 && Math.abs(x) < 105) c.copy(cC).lerp(cB, n1 * 0.5);
    else c.copy(cA).lerp(cB, n1);
    if (y > 16) c.lerp(cD, clamp((y - 16) / 14) * 0.7);
    if (Math.abs(x) > 110) c.lerp(cD, 0.45);
    c.offsetHSL(0, 0, (r() - 0.5) * 0.04);
    col.push(c.r, c.g, c.b);
  }
  const cols = nx + 1;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1.0, metalness: 0.0 });
  return mesh(g, m);
}

// gabled house: facade bays on the 4 walls, roof slabs with tiles, gable ends, chimney
function makeHouse(w, fl, d, wallMat, opt = {}) {
  const g = new THREE.Group();
  const h = fl * 3.0;
  const body = bigBox(w, h, d, wallMat, 9999); // custom uv below
  const uv = body.geometry.attributes.uv;
  // Bay (window) tile = 2.6 m wide x 3.0 m tall. Faces: ±x use depth, ±z use width.
  const bays = { x: Math.max(1, Math.round(d / 2.5)), z: Math.max(1, Math.round(w / 2.6)) };
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    if (f < 2) uv.setXY(i, uv.getX(i) * bays.x, uv.getY(i) * fl);
    else if (f < 4) uv.setXY(i, uv.getX(i) * 0.2, uv.getY(i) * 0.2);
    else uv.setXY(i, uv.getX(i) * bays.z, uv.getY(i) * fl);
  }
  body.position.y = h / 2; g.add(body);
  // stone plinth
  const pl = bigBox(w + 0.25, 0.7, d + 0.25, M.stoneOld, 2.4);
  pl.position.y = 0.1; g.add(pl);
  // roof
  const roofH = 1.3 + d * 0.20, ov = 0.45;
  const half = d / 2 + ov, ang = Math.atan2(roofH, half), slope = half / Math.cos(ang);
  const rm = opt.roofMat || M.roof;
  for (const s of [-1, 1]) {
    const slab = bigBox(w + 0.7, 0.17, slope + 0.15, rm, 2.6);
    slab.position.set(0, h + roofH / 2 + 0.02, s * half / 2);
    slab.rotation.x = s * ang; g.add(slab);
  }
  // ridge cap
  const ridge = bigBox(w + 0.8, 0.16, 0.36, M.iron, 2.0); ridge.position.set(0, h + roofH + 0.04, 0); g.add(ridge);
  // gable triangles
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, 0, roofH, 0], 3));
  tg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w / 2.6, 0, w / 5.2, roofH / 3], 2));
  tg.computeVertexNormals();
  const gm = new THREE.MeshStandardMaterial({ color: opt.gable || '#e7d7b8', roughness: 0.92 });
  const g1 = mesh(tg, gm); g1.position.set(0, h, d / 2 + 0.01); g.add(g1);
  const g2 = mesh(tg, gm); g2.position.set(0, h, -d / 2 - 0.01); g2.rotation.y = Math.PI; g.add(g2);
  if (opt.chimney) {
    const ch = bigBox(0.7, 2.0, 0.7, M.stoneOld, 1.6);
    ch.position.set(w * 0.26, h + roofH * 0.75, -d * 0.16); g.add(ch);
    const cap = bigBox(0.9, 0.14, 0.9, M.stoneOld, 1.2); cap.position.copy(ch.position); cap.position.y += 1.05; g.add(cap);
  }
  // door awning / small step for hero-ish front row
  if (opt.awning) {
    const aw = bigBox(w * 0.42, 0.12, 1.1, opt.awningMat || M.red, 1.4);
    aw.position.set(0, 2.75, d / 2 + 0.5); aw.rotation.x = 0.28; g.add(aw);
  }
  return g;
}

function makeChurch() {
  const g = new THREE.Group();
  // nave
  const nave = bigBox(11, 10, 22, M.plasterW, 9999);
  const uv = nave.geometry.attributes.uv;
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    if (f < 2) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 3);
    else if (f >= 4) uv.setXY(i, uv.getX(i) * 8, uv.getY(i) * 3);
    else uv.setXY(i, uv.getX(i), uv.getY(i));
  }
  nave.position.set(0, 5, 6); g.add(nave);
  // nave roof
  for (const s of [-1, 1]) {
    const slab = bigBox(7.6, 0.22, 23.2, M.roof, 2.6);
    slab.position.set(s * 2.75, 11.6, 6); slab.rotation.z = -s * 0.62; g.add(slab);
  }
  // tower
  const tw = bigBox(6.4, 27, 6.4, M.stone, 2.8);
  tw.position.set(0, 13.5, -4); g.add(tw);
  const corn = bigBox(7.2, 0.5, 7.2, M.stoneOld, 2.2); corn.position.set(0, 27.1, -4); g.add(corn);
  // belfry openings (dark arches) on 4 sides
  for (const [ox, oz, ry] of [[0, 3.24, 0], [0, -3.24, 0], [3.24, 0, Math.PI / 2], [-3.24, 0, Math.PI / 2]]) {
    const op = mesh(new THREE.PlaneGeometry(2.0, 3.4), M.dark);
    op.position.set(ox, 24.4, -4 + oz); op.rotation.y = ry; g.add(op);
    const op2 = mesh(new THREE.PlaneGeometry(1.2, 2.2), M.glassWarm);
    op2.position.set(ox * 0.97, 24.4, -4 + oz * 0.97); op2.rotation.y = ry; g.add(op2);
  }
  // clock face on the seaward side
  const clock = mesh(new THREE.CircleGeometry(1.25, 20), new THREE.MeshStandardMaterial({ color: '#f2e2b4', roughness: 0.7 }));
  clock.position.set(0, 19.6, -4 + 3.26); g.add(clock);
  const rim = mesh(new THREE.TorusGeometry(1.25, 0.12, 6, 20), M.brass); rim.position.set(0, 19.6, -4 + 3.3); g.add(rim);
  const h1 = bigBox(0.12, 0.85, 0.06, M.dark, 1); h1.position.set(0.18, 19.85, -4 + 3.36); h1.rotation.z = -0.6; g.add(h1);
  const h2 = bigBox(0.10, 1.1, 0.06, M.dark, 1); h2.position.set(-0.25, 19.5, -4 + 3.36); h2.rotation.z = 1.0; g.add(h2);
  // spire (copper octagonal)
  const spire = mesh(new THREE.ConeGeometry(4.6, 10.5, 8), M.copper); spire.position.set(0, 32.3, -4); g.add(spire);
  const ball = mesh(new THREE.SphereGeometry(0.42, 10, 8), M.brass); ball.position.set(0, 37.7, -4); g.add(ball);
  const crossV = bigBox(0.12, 1.6, 0.12, M.brass, 1); crossV.position.set(0, 38.9, -4); g.add(crossV);
  const crossH = bigBox(0.9, 0.12, 0.12, M.brass, 1); crossH.position.set(0, 39.1, -4); g.add(crossH);
  return g;
}

function makeFort() {
  const g = new THREE.Group();
  const wallT = 3.4, H = 9.2;
  const front = bigBox(38, H, wallT, M.stone, 3.0); front.position.set(0, H / 2, -9); g.add(front);
  for (const s of [-1, 1]) {
    const sw = bigBox(wallT, H, 22, M.stone, 3.0); sw.position.set(s * (19 - wallT / 2), H / 2, 1); g.add(sw);
    // corner bastion (round)
    const bt = bigBox(8.5, H + 1.4, 8.5, M.stoneOld, 3.0); bt.position.set(s * 17.5, (H + 1.4) / 2, -9); bt.rotation.y = Math.PI / 4; g.add(bt);
  }
  const back = bigBox(38, H, wallT, M.stone, 3.0); back.position.set(0, H / 2, 11); g.add(back);
  // courtyard floor (visible from above)
  const yard = bigBox(35, 0.5, 19, M.cobble, 3.2); yard.position.set(0, 0.2, 1); g.add(yard);
  // battlements: merlons along the front & sides
  for (let x = -18; x <= 18; x += 4.0) {
    const m = bigBox(2.4, 1.5, wallT + 0.2, M.stoneOld, 2.4); m.position.set(x + (Math.round((x + 18) / 4) % 2 ? 0.4 : 0), H + 0.75, -9); g.add(m);
    const r = bigBox(2.6, 0.16, wallT + 0.5, M.stoneOld, 2.4); r.position.set(x + 2, H + 0.08, -9); g.add(r);
  }
  for (const s of [-1, 1]) for (let z = -6; z <= 10; z += 4.0) {
    const m = bigBox(wallT + 0.2, 1.5, 2.4, M.stoneOld, 2.4); m.position.set(s * (17.5), H + 0.75, z); g.add(m);
  }
  // gun embrasures + barrels facing the bay (-Z)
  for (const x of [-13, -7.8, -2.6, 2.6, 7.8, 13]) {
    const hole = bigBox(1.9, 2.1, 0.4, M.dark, 1); hole.position.set(x, 6.0, -10.72); g.add(hole);
    const arch = bigBox(2.4, 0.4, 0.6, M.stoneOld, 1.6); arch.position.set(x, 7.2, -10.7); g.add(arch);
    const bar = mesh(new THREE.CylinderGeometry(0.22, 0.30, 2.4, 10), M.iron); bar.rotation.x = Math.PI / 2; bar.position.set(x, 6.0, -11.5); g.add(bar);
  }
  // flagstaff + flag on the keep corner
  const keep = bigBox(11, 13, 10, M.stone, 2.8); keep.position.set(-9.5, 6.5, 3.5); g.add(keep);
  const kr = bigBox(12.4, 0.5, 11.4, M.stoneOld, 2.4); kr.position.set(-9.5, 13.2, 3.5); g.add(kr);
  for (let x = -14.5; x <= -4.5; x += 3.2) { const m = bigBox(1.9, 1.3, 11.6, M.stoneOld, 2.2); m.position.set(x, 14.0, 3.5); g.add(m); }
  const pole = mesh(new THREE.CylinderGeometry(0.10, 0.14, 12, 8), M.mast); pole.position.set(-9.5, 20.2, -1.5); g.add(pole);
  const flagCloth = makeFlagCloth(FLAGS.navy.map, 4.2, 2.3, { phase: 2.1, amp: 0.9, sag: 0.45 });
  flagCloth.mesh.position.set(-9.3, 24.4, -1.5); g.add(flagCloth.mesh);
  return { group: g, flag: flagCloth };
}

function makeLighthouse() {
  const g = new THREE.Group();
  // rocky plinth
  const rk = mesh(new THREE.DodecahedronGeometry(8.5, 1), M.rock); rk.scale.set(1.25, 0.62, 1.25); rk.position.y = -0.6; g.add(rk);
  const rk2 = mesh(new THREE.DodecahedronGeometry(6.0, 0), M.rock); rk2.scale.set(1.1, 0.75, 1.0); rk2.position.set(-6.5, -1.6, 3.2); rk2.rotation.y = 0.7; g.add(rk2);
  // masonry base tower (tapers)
  const base = mesh(scaleUV(new THREE.CylinderGeometry(2.55, 3.5, 15, 22, 1), 9, 10), M.stone); base.position.y = 8.5; g.add(base);
  // gallery corbel + whitewashed upper stage
  const corb = mesh(scaleUV(new THREE.CylinderGeometry(3.2, 2.55, 1.2, 22, 1), 9, 2), M.stoneOld); corb.position.y = 16.6; g.add(corb);
  const white = mesh(scaleUV(new THREE.CylinderGeometry(2.15, 2.35, 5.2, 22, 1), 8, 4), M.white); white.position.y = 19.6; g.add(white);
  // gallery deck + railing
  const deck = mesh(scaleUV(new THREE.CylinderGeometry(3.05, 3.05, 0.32, 24, 1), 8, 1), M.iron); deck.position.y = 22.35; g.add(deck);
  for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; const p = mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 5), M.iron); p.position.set(Math.cos(a) * 2.9, 23.0, Math.sin(a) * 2.9); g.add(p); }
  const rail = mesh(new THREE.TorusGeometry(2.9, 0.06, 5, 26), M.iron); rail.rotation.x = Math.PI / 2; rail.position.y = 23.55; g.add(rail);
  // lantern room
  const lant = mesh(new THREE.CylinderGeometry(1.55, 1.65, 2.7, 14, 1), M.glassWarm); lant.position.y = 24.0; g.add(lant);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; const p = mesh(new THREE.BoxGeometry(0.12, 2.8, 0.12), M.iron); p.position.set(Math.cos(a) * 1.62, 24.0, Math.sin(a) * 1.62); p.rotation.y = -a; g.add(p); }
  const dome = mesh(new THREE.ConeGeometry(1.95, 2.6, 12), M.copper); dome.position.y = 26.65; g.add(dome);
  const fin = mesh(new THREE.SphereGeometry(0.34, 10, 8), M.brass); fin.position.y = 28.05; g.add(fin);
  const rod = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 5), M.iron); rod.position.y = 29.0; g.add(rod);
  // windows up the tower
  for (const [wy, a] of [[6.5, 0.4], [11.0, 2.2], [11.0, -0.8]]) {
    const w = mesh(new THREE.PlaneGeometry(0.8, 1.3), M.dark);
    w.position.set(Math.cos(a) * 3.05, wy, Math.sin(a) * 3.05); w.rotation.y = Math.PI / 2 - a; g.add(w);
  }
  return g;
}

// small moored rowboat / sloop hull
function makeBoat(len = 4.2, beam = 1.5, col = M.hullRed) {
  const g = new THREE.Group();
  const zs = []; for (let i = 0; i <= 10; i++) zs.push(-len / 2 + len * (i / 10));
  const hb = (z) => { const t = (z + len / 2) / len; return 0.08 + beam / 2 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)), 0.7); };
  for (const side of [-1, 1]) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < zs.length; i++) {
      const z = zs[i], x = side * hb(z);
      pos.push(x, 0.55, z, x * 0.55, -0.32, z); uv.push(z, 0.55, z, -0.3);
    }
    for (let i = 0; i < zs.length - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = c + 1; if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals(); g.add(mesh(geo, col));
    const capG = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zs.map(z => new THREE.Vector3(side * hb(z), 0.56, z))), 14, 0.055, 5, false);
    g.add(mesh(capG, M.beam));
    // thwarts
  }
  const floor = mesh(new THREE.BoxGeometry(beam * 0.55, 0.06, len * 0.55), M.deck); floor.position.y = -0.12; g.add(floor);
  for (const z of [-len * 0.18, len * 0.1]) { const th = mesh(new THREE.BoxGeometry(beam * 0.74, 0.07, 0.32), M.beam); th.position.set(0, 0.26, z); g.add(th); }
  g.add(mesh(new THREE.BoxGeometry(0.10, 0.36, len * 0.96), M.wale || M.hullBlack));
  return g;
}

export function makeCoast() {
  const g = new THREE.Group(); g.name = 'coast';

  // ---- terrain ----
  g.add(terrain());

  // ---- quay wall + promenade ----
  const quay = bigBox(330, 4.2, 3.2, M.stone, 3.0); quay.position.set(0, -1.0, 79.2); g.add(quay);
  const capping = bigBox(330, 0.28, 3.7, M.stoneOld, 2.2); capping.position.set(0, 1.12, 79.2); g.add(capping);
  const prom = bigBox(330, 0.34, 15.5, M.cobble, 3.2); prom.position.set(0, 0.92, 88.6); g.add(prom);
  // quay steps down to water (two boat stairs)
  for (const sx of [-62, 34]) {
    for (let k = 0; k < 4; k++) { const st = bigBox(5, 0.28, 1.2, M.stoneOld, 2.0); st.position.set(sx, 0.75 - k * 0.62, 77.9 - k * 0.9); g.add(st); }
  }
  // bollards along the quay edge
  for (let x = -150; x <= 150; x += 12) { if (Math.abs(x + 30) < 5 || Math.abs(x - 46) < 5) continue; const b = mesh(new THREE.CylinderGeometry(0.20, 0.27, 0.62, 10), M.iron); b.position.set(x, 1.55, 78.6); g.add(b); const capm = mesh(new THREE.SphereGeometry(0.25, 10, 7), M.iron); capm.position.set(x, 1.88, 78.6); capm.scale.y = 0.5; g.add(capm); }
  // quay lanterns (warm glass, glow subtle)
  for (let x = -120; x <= 120; x += 30) {
    const lg = new THREE.Group();
    lg.add(put(mesh(new THREE.CylinderGeometry(0.08, 0.13, 4.0, 8), M.lampPost), 0, 2.0, 0));
    lg.add(put(mesh(new THREE.CylinderGeometry(0.26, 0.12, 0.10, 8), M.lampPost), 0, 4.05, 0));
    const gl = put(mesh(new THREE.SphereGeometry(0.22, 10, 8), M.glassWarm), 0, 4.3, 0); gl.scale.y = 1.25; lg.add(gl);
    lg.add(put(mesh(new THREE.ConeGeometry(0.24, 0.22, 8), M.lampPost), 0, 4.68, 0));
    lg.position.set(x + 6, 1.09, 81.5); g.add(lg);
  }
  // cargo along the quay: crates, barrels, sacks, small cranes
  const cr = rng(9091);
  const barrel = () => { const b = new THREE.Group(); b.add(mesh(new THREE.CylinderGeometry(0.30, 0.28, 0.72, 12), M.beam)); for (const yy of [-0.24, 0.24]) { const t = mesh(new THREE.TorusGeometry(0.31, 0.025, 5, 14), M.iron); t.rotation.x = Math.PI / 2; t.position.y = yy; b.add(t); } return b; };
  for (let i = 0; i < 34; i++) {
    const x = -130 + cr() * 260, z = 82 + cr() * 8;
    if (Math.abs(x + 30) < 6 || Math.abs(x - 46) < 6) continue;
    if (cr() < 0.5) { const b = barrel(); b.position.set(x, 1.45, z); g.add(b); }
    else { const s = 0.55 + cr() * 0.35; const c = bigBox(s, s, s, M.beam, 1.1); c.position.set(x, 1.09 + s / 2, z); c.rotation.y = cr() * 1.4; g.add(c); }
  }
  // two dockside treadwheel cranes (timber A-frame with jib)
  for (const cx of [-52, 16]) {
    const cg = new THREE.Group();
    for (const s of [-1, 1]) cg.add(put(mesh(new THREE.BoxGeometry(0.30, 6.2, 0.30), M.beam), s * 1.1, 3.1, 0));
    cg.add(put(mesh(new THREE.BoxGeometry(2.7, 0.28, 0.32), M.beam), 0, 5.7, 0));
    const jib = mesh(new THREE.CylinderGeometry(0.10, 0.16, 7.6, 8), M.mast); jib.position.set(0, 6.9, -2.7); jib.rotation.x = -0.95; cg.add(jib);
    const rope = mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.4, 5), M.rope); rope.position.set(0, 6.0, -5.8); cg.add(rope);
    cg.position.set(cx, 1.09, 82.2); g.add(cg);
  }

  // ---- town houses ----
  const facadeMats = [M.plaster, M.plaster2, M.plaster3, M.plaster4, M.plaster5, M.plasterW];
  const r = rng(31337);
  const rows = [
    { z: 96.0, xa: -96, xb: 92, step: 8.6, fl: [2, 3], skip: [-40, 30], aw: true },
    { z: 112.0, xa: -88, xb: 86, step: 9.6, fl: [2, 3], skip: [-2, 18] },
    { z: 130.0, xa: -74, xb: 66, step: 11.2, fl: [2, 3], skip: [-4, 20] },
    { z: 150.0, xa: -52, xb: 46, step: 12.8, fl: [2, 2], skip: [-6, 24] },
  ];
  for (const row of rows) {
    for (let x = row.xa; x <= row.xb; x += row.step) {
      const hx = x + (r() - 0.5) * 2.0;
      if (hx > row.skip[0] && hx < row.skip[1]) continue;
      // keep headlands clear for fort / lighthouse
      if (hx > 82 || hx < -84) continue;
      if (r() < 0.10) continue;
      const w = 5.6 + r() * 2.8, d = 6.2 + r() * 2.6, fl = row.fl[0] + (r() < 0.62 ? 1 : 0) * (row.fl[1] - row.fl[0] + 1);
      const fm = facadeMats[Math.floor(r() * facadeMats.length)];
      const hz = row.z + (r() - 0.5) * 3.2;
      const house = makeHouse(w, fl, d, fm, { chimney: r() < 0.55, awning: row.aw && r() < 0.45, awningMat: r() < 0.5 ? M.red : (r() < 0.5 ? M.blue : M.cream) });
      house.position.set(hx, row.z < 100 ? 0.98 : hillY(hx, hz) - 0.45, hz);
      house.rotation.y = (r() - 0.5) * 0.10;
      g.add(house);
      // back extension for silhouette variety
      if (r() < 0.35 && row.z < 140) {
        const hw2 = w * 0.7, extra = makeHouse(hw2, 2, d * 0.7, facadeMats[Math.floor(r() * facadeMats.length)], { chimney: r() < 0.4 });
        const ex = hx + (r() - 0.5) * (w + hw2) * 0.7, ez = hz + d * 0.9;
        extra.position.set(ex, hillY(ex, ez) - 0.45, ez);
        g.add(extra);
      }
    }
  }

  // ---- church ----
  const ch = makeChurch(); ch.position.set(10, hillY(10, 142) - 0.6, 142); g.add(ch);

  // ---- fort on the right headland ----
  const fort = makeFort(); fort.group.position.set(122, hillY(122, 100) - 1.6, 100); fort.group.rotation.y = -0.12; g.add(fort.group);

  // ---- lighthouse on the left cape ----
  const lh = makeLighthouse(); lh.position.set(-133, hillY(-133, 95) - 1.0, 95); lh.rotation.y = 0.3; g.add(lh);

  // ---- wooden pier (x=-30) with piles, lanterns, cargo, moored boat ----
  const pier = new THREE.Group();
  const pd = bigBox(6.6, 0.32, 22, M.deck, 2.4); pd.position.set(0, 0.98, 0); pier.add(pd);
  for (const s of [-1, 1]) { const beam = bigBox(0.28, 0.34, 22, M.beam, 1.4); beam.position.set(s * 3.25, 0.72, 0); pier.add(beam); }
  for (let z = -10; z <= 10; z += 3.2) for (const s of [-1, 1]) {
    const pile = mesh(new THREE.CylinderGeometry(0.20, 0.24, 5.2, 8), M.mastDark || M.beam); pile.position.set(s * 3.0, -1.4, z); pier.add(pile);
    const capb = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.2, 8), M.iron); capb.position.set(s * 3.0, 1.26, z); pier.add(capb);
  }
  for (const [lx, lz] of [[-3.1, -10.5], [3.1, -9.5], [-3.1, 0], [3.1, 1]]) {
    pier.add(put(mesh(new THREE.CylinderGeometry(0.07, 0.11, 3.3, 8), M.lampPost), lx, 2.75, lz));
    const gl = put(mesh(new THREE.SphereGeometry(0.20, 10, 8), M.glassWarm), lx, 4.55, lz); gl.scale.y = 1.25; pier.add(gl);
    pier.add(put(mesh(new THREE.ConeGeometry(0.22, 0.2, 8), M.lampPost), lx, 4.9, lz));
  }
  for (let i = 0; i < 7; i++) { const b = barrel(); b.position.set(-2.2 + (i % 3) * 0.75, 1.52, -6 + (i % 4) * 2.2); pier.add(b); }
  for (let i = 0; i < 4; i++) { const s = 0.6 + (i % 2) * 0.2; const c = bigBox(s, s, s, M.beam, 1.1); c.position.set(2.0, 1.14 + s / 2, -4 + i * 2.4); c.rotation.y = i * 0.5; pier.add(c); }
  pier.position.set(-30, 0, 67.5); g.add(pier);
  // moored boats along pier / quay
  const boat1 = makeBoat(5.2, 1.8, M.hullRed); boat1.position.set(-24.2, WATER_Y + 0.55, 64.5); boat1.rotation.y = 0.10; g.add(boat1);
  const boat2 = makeBoat(4.0, 1.5, M.hullGreen); boat2.position.set(-36.4, WATER_Y + 0.55, 70.0); boat2.rotation.y = -0.16; g.add(boat2);
  const boat3 = makeBoat(4.6, 1.6, M.hullOchre); boat3.position.set(30.5, WATER_Y + 0.55, 73.0); boat3.rotation.y = 0.25; g.add(boat3);
  const boat4 = makeBoat(4.2, 1.5, M.hullRed); boat4.position.set(64, WATER_Y + 0.55, 74.0); boat4.rotation.y = -0.2; g.add(boat4);
  // stone pier (x=+46)
  const sp = bigBox(7.0, 2.8, 17, M.stone, 3.0); sp.position.set(46, -0.3, 69.5); g.add(sp);
  const spc = bigBox(7.6, 0.26, 17.6, M.stoneOld, 2.2); spc.position.set(46, 1.24, 69.5); g.add(spc);
  for (const [bx, bz] of [[43.2, 62.5], [48.8, 62.5], [43.2, 68], [48.8, 68]]) { const b = mesh(new THREE.CylinderGeometry(0.20, 0.27, 0.6, 10), M.iron); b.position.set(bx, 1.65, bz); g.add(b); }

  // ---- cliffs & rocks flanking the bay and at the far cape ----
  const rr = rng(555);
  const rockG = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 42; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (142 + rr() * 60);
    const z = 70 + rr() * 34 - (rr() < 0.3 ? 18 : 0);
    const s = 4 + rr() * 9;
    const rk = mesh(rockG, M.rock); rk.position.set(x, 0.2 + rr() * 3.2, z); rk.scale.set(s * (0.8 + rr() * 0.6), s * (0.6 + rr() * 0.7), s * (0.8 + rr() * 0.5)); rk.rotation.set(rr() * 3, rr() * 3, rr() * 3); g.add(rk);
  }
  // islets & far headland in the open sea (-Z) for horizon depth
  for (const [ix, iz, s] of [[-95, -150, 16], [120, -175, 21], [-18, -235, 26], [62, -210, 12]]) {
    const rk = mesh(new THREE.DodecahedronGeometry(1, 1), M.rock); rk.position.set(ix, WATER_Y + s * 0.12, iz); rk.scale.set(s, s * 0.42, s * 0.7); rk.rotation.y = ix; g.add(rk);
    const gr = mesh(new THREE.SphereGeometry(1, 10, 6), new THREE.MeshStandardMaterial({ color: '#5f7445', roughness: 1 }));
    gr.position.set(ix, WATER_Y + s * 0.42, iz); gr.scale.set(s * 0.72, s * 0.16, s * 0.48); g.add(gr);
  }
  // breakwater arm with small beacon (right side)
  for (let k = 0; k < 7; k++) { const rk = mesh(rockG, M.stoneOld); rk.position.set(96 + k * 2.6, -1.2, 76 - k * 1.2); rk.scale.set(3.2, 1.6, 2.6); rk.rotation.set(rk.rotation.x + k, k * 0.7, 0); g.add(rk); }

  // ---- trees (instanced pines + round crowns) ----
  const pinePos = [], roundPos = [], tr = rng(2024);
  for (let i = 0; i < 150; i++) {
    const x = -150 + tr() * 300, z = 100 + tr() * 105;
    if (Math.abs(x) < 92 && z < 165 && tr() < 0.86) continue;   // keep town core clear
    if (x > 100 && x < 145 && z > 84 && z < 122) continue;         // fort
    if (x < -112 && x > -152 && z > 78 && z < 112) continue;       // lighthouse
    const y = hillY(x, z);
    (tr() < 0.6 ? pinePos : roundPos).push([x, y, z, 0.8 + tr() * 0.9, tr() * 6.28]);
  }
  const trunkG = new THREE.CylinderGeometry(0.16, 0.28, 1.8, 6); trunkG.translate(0, 0.9, 0);
  const pines = new THREE.InstancedMesh(new THREE.ConeGeometry(1.55, 4.6, 7), M.leaf, pinePos.length);
  const rounds = new THREE.InstancedMesh(new THREE.SphereGeometry(1.55, 8, 6), M.leafDark, roundPos.length);
  const trunks = new THREE.InstancedMesh(trunkG, M.trunk, pinePos.length + roundPos.length);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  let ti = 0;
  pinePos.forEach(([x, y, z, s, ry], i) => {
    q.setFromEuler(new THREE.Euler(0, ry, 0)); ps.set(x, y, z);
    sc.set(s, s, s); mtx.compose(ps, q, sc); trunks.setMatrixAt(ti++, mtx);
    ps.set(x, y + 1.5 * s + 2.2 * s, z); sc.set(s, s, s); mtx.compose(ps, q, sc); pines.setMatrixAt(i, mtx);
  });
  roundPos.forEach(([x, y, z, s, ry], i) => {
    q.setFromEuler(new THREE.Euler(0, ry, 0)); ps.set(x, y, z);
    sc.set(s * 1.2, s * 1.1, s * 1.2); mtx.compose(ps, q, sc); trunks.setMatrixAt(ti++, mtx);
    ps.set(x, y + 2.1 * s + 1.3 * s, z); sc.set(s * 1.1, s * 0.95, s * 1.1); mtx.compose(ps, q, sc); rounds.setMatrixAt(i, mtx);
  });
  trunks.instanceMatrix.needsUpdate = pines.instanceMatrix.needsUpdate = rounds.instanceMatrix.needsUpdate = true;
  trunks.castShadow = pines.castShadow = rounds.castShadow = false;
  g.add(trunks, pines, rounds);

  // ---- animated small boats moored (gentle bob) ----
  const boats = [boat1, boat2, boat3, boat4].map((b, i) => ({ g: b, y0: b.position.y, ph: i * 1.7 }));
  // ---- pier lanterns warm point lights? (kept light count small: handled by scene) ----
  return {
    group: g, fort, lighthouse: lh, boats, church: ch,
    update(t) {
      fort.flag.update(t, { wind: 0.9 });
      for (const b of boats) { b.g.position.y = b.y0 + 0.055 * Math.sin(t * 1.3 + b.ph); b.g.rotation.z = 0.035 * Math.sin(t * 1.1 + b.ph); }
    },
  };
}

// ---------------- gulls ----------------
export function makeGulls(n = 8, seed = 7, opt = {}) {
  const group = new THREE.Group(); group.name = 'gulls';
  const r = rng(seed * 131 + 5);
  const wingMat = new THREE.MeshStandardMaterial({ color: '#f4f2ea', roughness: 0.85, side: THREE.DoubleSide });
  const tipMat = new THREE.MeshStandardMaterial({ color: '#5a5f66', roughness: 0.85, side: THREE.DoubleSide });
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#eeece4', roughness: 0.85 });
  const gulls = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 5), bodyMat); body.scale.set(0.8, 0.75, 2.1); g.add(body);
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      const wi = new THREE.PlaneGeometry(0.62, 0.36); wi.rotateX(-Math.PI / 2); // spans X,Z at y=0
      const wm = new THREE.Mesh(wi, wingMat); wm.position.set(s * 0.31, 0, -0.02); w.add(wm);
      const tipG = new THREE.PlaneGeometry(0.36, 0.26); tipG.rotateX(-Math.PI / 2);
      const tm = new THREE.Mesh(tipG, tipMat); tm.position.set(s * 0.78, 0, 0.0); tm.scale.set(1, 1, 0.72); w.add(tm);
      w.position.set(s * 0.05, 0.04, 0.02);
      g.add(w); wings.push({ w, s });
    }
    // tail
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.3), wingMat); tail.rotation.x = -Math.PI / 2; tail.position.set(0, 0, 0.42); g.add(tail);
    const sc = (opt.scale || 1) * (1.25 + r() * 0.45);
    g.scale.setScalar(sc);
    group.add(g);
    const cx = (r() - 0.5) * (opt.spread || 40), cz = (opt.cz !== undefined ? opt.cz : 0) + (r() - 0.5) * 24;
    gulls.push({
      g, wings, phase: r() * 6.28,
      cx, cz, rx: 14 + r() * 26, rz: 10 + r() * 22,
      y: (opt.y0 || 12) + r() * (opt.ySpan || 16),
      sp: (0.16 + r() * 0.13) * (r() < 0.5 ? 1 : -1), flap: 5.2 + r() * 2.6, glide: 0.5 + r() * 0.5,
    });
  }
  function update(t) {
    for (const q of gulls) {
      const a = q.phase + q.sp * t;
      const x = q.cx + Math.cos(a) * q.rx, z = q.cz + Math.sin(a) * q.rz * 0.9;
      const vx = -Math.sin(a) * q.rx * q.sp, vz = Math.cos(a) * q.rz * 0.9 * q.sp;
      const y = q.y + 1.6 * Math.sin(t * 0.7 + q.phase) + 0.5 * Math.sin(a * 2.3);
      q.g.position.set(x, y, z);
      q.g.rotation.y = Math.atan2(vx, vz);
      q.g.rotation.z = -0.22 * Math.sign(q.sp);
      // flap: bursts of flapping separated by glides
      const cyc = 0.5 + 0.5 * Math.sin(t * q.glide + q.phase * 3.1);
      const amp = 0.10 + 0.42 * smooth(cyc * 1.6);
      const f = Math.sin(t * q.flap + q.phase) * amp;
      for (const w of q.wings) w.w.rotation.z = w.s * (0.10 + f);
    }
  }
  update(0);
  return { group, update, gulls };
}
