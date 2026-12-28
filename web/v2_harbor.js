// «Пираты и флаги» v2 — shared exterior harbour world: ocean, coast, fleet of ships, gulls,
// smoke/flash bursts, per-plan fleet choreography and hero ship flags.
import * as THREE from './lib/three.module.js';
import { makeWaterMaterial, applyWaterPreset } from './v2_materials.js';
import { makeShip, WATERLINE } from './v2_ship.js';
import { makeCoast, makeGulls, WATER_Y } from './v2_coast.js';
import { rng } from './pirate_base.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smoother = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- cannon & water splash FX (stateless: driven by time since shot.fx[k].t) ----------
// Soft radial smoke texture shared by every smoke/spray sprite (crisp, no post-processing).
let _puffTex = null;
function puffTex() {
  if (_puffTex) return _puffTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0.0, 'rgba(255,255,255,0.96)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.80)');
  gr.addColorStop(0.62, 'rgba(255,255,255,0.46)');
  gr.addColorStop(0.84, 'rgba(255,255,255,0.14)');
  gr.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  // a few irregular inner density blotches so puffs do not look like perfect circles
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, r, a] of [[48, 52, 34, 0.22], [80, 70, 30, 0.18], [66, 44, 22, 0.16]]) {
    const b = g.createRadialGradient(x, y, 1, x, y, r);
    b.addColorStop(0, `rgba(255,255,255,${a})`); b.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = b; g.fillRect(0, 0, 128, 128);
  }
  _puffTex = new THREE.CanvasTexture(c);
  return _puffTex;
}
function makeBurst(kind = 'cannon') {
  const g = new THREE.Group(); g.visible = false; g.name = kind === 'splash' ? 'splash' : 'burst';
  const r = rng(kind === 'splash' ? 9173 : 4711);
  const tex = puffTex();
  if (kind === 'splash') {
    const foamMat = new THREE.MeshBasicMaterial({ color: '#eef8fb', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    const foam = new THREE.Mesh(new THREE.RingGeometry(0.35, 1.0, 28), foamMat);
    foam.rotation.x = -Math.PI / 2; g.add(foam);
    const foam2 = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 28), foamMat.clone());
    foam2.rotation.x = -Math.PI / 2; g.add(foam2);
    const drops = [];
    for (let i = 0; i < 30; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, color: i % 3 ? '#f1fbff' : '#b9e0ec', transparent: true, opacity: 0.92, depthWrite: false });
      const s = new THREE.Sprite(mat); g.add(s);
      const a = (i / 30) * Math.PI * 2 + r() * 0.4, sp = 1.3 + r() * 3.2;
      drops.push({ s, mat, a, sp, vy: 4.6 + r() * 5.2, delay: r() * 0.16, size: 0.45 + r() * 0.75, life: 1.2 + r() * 0.9 });
    }
    return { group: g, kind, foam, foam2, drops };
  }
  // --- muzzle flash: layered hot core + forward flame tongues (no post FX) ---
  const flash = new THREE.Group();
  const fMat = (col, op = 1) => new THREE.MeshBasicMaterial({ color: col, transparent: op < 1, opacity: op, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const tdefs = [[0, 0, 2.35, 0.56, '#ff6a16', 0.95], [0.42, 0.14, 1.72, 0.40, '#ff8a22', 0.95], [-0.40, -0.12, 1.82, 0.42, '#ff9a2c', 0.95],
    [0.06, -0.46, 1.52, 0.36, '#ffb03c', 0.95], [-0.08, 0.48, 1.58, 0.37, '#ffbe48', 0.95], [0.72, -0.20, 1.22, 0.30, '#ff7b1e', 0.9],
    [-0.68, 0.22, 1.26, 0.30, '#ff8e28', 0.9], [0.20, 0.78, 1.18, 0.29, '#ffa634', 0.9], [-0.16, -0.80, 1.20, 0.29, '#ffb842', 0.9],
    [0, 0, 1.42, 0.28, '#fff0be', 1]];
  for (const [rx, ry, len, rad, col, op] of tdefs) {
    const geo = new THREE.ConeGeometry(rad, len, 8, 1, true); geo.translate(0, len / 2, 0); geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, fMat(col, op)); m.rotation.set(ry, rx, 0); m.userData.baseOp = op; flash.add(m);
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 10), fMat('#fffbe8'));
  core.userData.baseOp = 1;
  flash.add(core);
  g.add(flash);
  // short-lived additive glow sprite at the muzzle (the fire lights the air)
  const glowCol = new THREE.Color('#ffb45c');
  const glowMat = new THREE.SpriteMaterial({ map: tex, color: '#ffb45c', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const glow = new THREE.Sprite(glowMat); g.add(glow);
  // --- sparks: hot embers thrown ahead of the muzzle ---
  const sparks = [];
  for (let i = 0; i < 18; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffd06a' : '#ff9b32', toneMapped: false, transparent: true, opacity: 1 });
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 5), mat); g.add(s);
    sparks.push({ s, mat, vx: 5.5 + r() * 9.0, vy: (r() - 0.25) * 2.8, vz: (r() - 0.5) * 4.6, sz: 0.045 + r() * 0.075, life: 0.45 + r() * 0.55 });
  }
  // --- rolling powder smoke: 28 soft sprites, sunlit tops over cool shaded base puffs ---
  const puffs = [];
  for (let i = 0; i < 28; i++) {
    const base = i < 15 ? '#f4f0e8' : (i < 23 ? '#dcd8d0' : '#bdbcc0');
    const mat = new THREE.SpriteMaterial({ map: tex, color: base, transparent: true, opacity: 0.9, depthWrite: false });
    const s = new THREE.Sprite(mat); g.add(s);
    const lat = (r() - 0.5);
    puffs.push({ s, mat, delay: r() * 0.16 + i * 0.005, vx: 1.5 + r() * 3.0, vy: 0.55 + r() * 2.1 + (i < 15 ? 0.75 : 0), vz: lat * 3.8,
      size: 0.58 + r() * 0.62, grow: 2.3 + r() * 2.0, life: 1.9 + r() * 1.3, ox: lat * 0.38, oy: (r() - 0.4) * 0.34, oz: (r() - 0.5) * 0.5, dark: i >= 15 });
  }
  for (const p of puffs) p.col = p.mat.color.clone();
  return { group: g, kind, flash, core, glow, glowMat, glowCol, sparks, puffs };
}
const _flashZ = new THREE.Vector3(0, 0, 1), _flashQ = new THREE.Quaternion(), _flashN = new THREE.Vector3();
const _burstTint = new THREE.Color();
function poseBurst(b, ox, oy, oz, nx, nz, age, scale = 1, life = 3.2, tint = null) {
  if (age < 0 || age > life) { b.group.visible = false; return; }
  b.group.visible = true;
  b.group.position.set(ox, oy, oz);
  if (b.kind === 'splash') {
    // expanding foam rings on the water + fan of spray droplets
    const k = Math.min(1, age / life);
    const fs = (0.8 + 2.6 * (1 - Math.pow(1 - Math.min(1, age / 1.3), 2.2))) * scale;
    b.foam.position.y = 0.025; b.foam.scale.set(fs * 0.80, fs * 0.80, 1);
    b.foam.material.opacity = 0.86 * Math.pow(Math.max(0, 1 - k), 1.25);
    b.foam2.position.y = 0.032; b.foam2.scale.set(fs * 0.62, fs * 0.62, 1);
    b.foam2.material.opacity = 0.72 * Math.pow(Math.max(0, 1 - k), 1.55);
    for (const d of b.drops) {
      const a = age - d.delay;
      if (a < 0 || a > d.life) { d.s.visible = false; continue; }
      d.s.visible = true;
      const kk = a / d.life;
      const h = d.vy * a - 4.6 * a * a;
      const rr = d.sp * a * scale;
      d.s.position.set(Math.cos(d.a) * rr, Math.max(0.02, h * scale + 0.15 * Math.sin(a * 7 + d.a) * (1 - kk)), Math.sin(d.a) * rr * 0.45);
      const sz = d.size * scale * (1.0 + 0.8 * a) * (1 - 0.55 * kk);
      d.s.scale.set(sz * 1.15, sz * 1.25, 1);
      d.mat.opacity = Math.sin(Math.min(1, kk * 4.2) * Math.PI * 0.5) * Math.pow(Math.max(0, 1 - kk), 0.85) * 0.92;
    }
    return;
  }
  // flash: a sharp 0.21 s starburst with flame tongues reaching out from the muzzle
  const fa = age / 0.21;
  b.flash.visible = fa < 1;
  if (fa < 1) {
    const pop = 0.60 + 0.90 * Math.sin(Math.min(1, fa * 1.7) * Math.PI * 0.5), fade = Math.pow(1 - fa, 0.60);
    _flashN.set(nx, 0, nz).normalize();
    _flashQ.setFromUnitVectors(_flashZ, _flashN);
    b.flash.position.set(nx * 0.42 * scale, 0, nz * 0.42 * scale);
    b.flash.quaternion.copy(_flashQ);
    b.flash.scale.set(scale * (0.72 + 0.42 * pop), scale * (0.72 + 0.42 * pop), scale * pop * 1.12);
    for (const t of b.flash.children) { if (t.material) t.material.opacity = Math.min(1, (t.userData.baseOp ?? 1) * fade); }
  }
  // additive muzzle glow: bursts out with the flash, hangs for ~0.4 s and dies away
  const ga = age / 0.42;
  if (ga < 1) {
    b.glow.visible = true;
    const gd = scale * (1.05 + 2.6 * (1 - Math.pow(1 - Math.min(1, age / 0.12), 2)));
    b.glow.position.set(nx * gd, 0.05, nz * gd);
    const gs = scale * (3.1 + 3.4 * Math.sin(Math.min(1, ga * 2.2) * Math.PI * 0.5));
    b.glow.scale.set(gs, gs, 1);
    if (tint) b.glowMat.color.copy(b.glowCol).multiply(tint); else b.glowMat.color.copy(b.glowCol);
    b.glowMat.opacity = Math.pow(1 - ga, 1.7) * 0.9;
  } else b.glow.visible = false;
  // embers
  for (const sp of b.sparks) {
    if (age > sp.life) { sp.s.visible = false; continue; }
    sp.s.visible = true;
    const d = sp.vx * age * (1 - 0.28 * age);
    sp.s.position.set(nx * (0.25 + d) * scale + (-nz) * sp.vz * age * scale, sp.vy * age - 5.2 * age * age + 0.15, nz * (0.25 + d) * scale + nx * sp.vz * age * scale);
    const k = age / sp.life, sz = sp.sz * scale * (1 - 0.7 * k);
    sp.s.scale.set(sz, sz, sz); sp.mat.opacity = Math.pow(1 - k, 0.7);
  }
  // rolling smoke: jets out fast, then hangs, expands, rises and thins in the wind
  for (const p of b.puffs) {
    const a = age - p.delay;
    if (a < 0 || a > p.life) { p.s.visible = false; continue; }
    p.s.visible = true;
    const k = a / p.life;
    const e = 1 - Math.pow(1 - Math.min(1, a / 0.95), 2.4);
    const fwd = (0.35 + p.vx * e + p.vx * 0.10 * a) * scale;
    const side = p.vz * Math.pow(e, 0.85) * scale;
    const drift = 0.55 * a * scale;                       // harbour breeze carries the bank downwind (+X)
    const lift = p.oy * scale + p.vy * a * scale * (0.75 + 0.5 * k) + 0.30 * k * k * scale;
    p.s.position.set(nx * fwd + (-nz) * side + p.ox * scale + drift, lift, nz * fwd + nx * side + p.oz * scale * (1 + k));
    const sz = (p.size + a * p.grow) * scale * (0.62 + 0.55 * e);
    p.s.scale.set(sz * 1.14, sz * (0.90 + 0.10 * Math.sin(p.delay * 31 + a)), 1);
    p.s.material.rotation = (p.ox * 2.0) + a * 0.12 * (p.dark ? -1 : 1);
    if (tint) p.mat.color.copy(p.col).multiply(tint); else p.mat.color.copy(p.col);
    p.mat.opacity = Math.sin(Math.min(1, a / 0.16) * Math.PI * 0.5) * Math.pow(Math.max(0, 1 - k), p.dark ? 1.45 : 1.75) * (p.dark ? 0.70 : 0.86);
  }
}

export function makeHarbor() {
  const root = new THREE.Group(); root.name = 'harbor';

  // ---------- ocean ----------
  const oceanMat = makeWaterMaterial('morning'); oceanMat.uniforms.uAmp.value = 0.45;
  const oceanGeo = new THREE.PlaneGeometry(900, 900, 200, 200); oceanGeo.rotateX(-Math.PI / 2);
  const ocean = new THREE.Mesh(oceanGeo, oceanMat); ocean.position.y = WATER_Y; ocean.frustumCulled = false; ocean.name = 'ocean';
  root.add(ocean);

  // ---------- coast ----------
  const coast = makeCoast(); root.add(coast.group);
  const gulls = makeGulls(10, 11, { spread: 78, cz: 14, y0: 10, ySpan: 15 }); root.add(gulls.group);
  const gulls2 = makeGulls(5, 29, { spread: 26, cz: 30, y0: 22, ySpan: 8, scale: 1.15 }); root.add(gulls2.group);

  // ---------- fleet ----------
  const mk = (opt) => {
    const s = makeShip(opt);
    s.group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    root.add(s.group);
    return s;
  };
  const hero = makeShip({ kind: 'hero', hull: 'hullOchre', name: 'hero' });
  root.add(hero.group);
  const trader = mk({ kind: 'mid', hull: 'hullCream', trimMat: null, flag: 'trade', name: 'trader', seed: 2 });
  const smack = mk({ kind: 'mid', hull: 'hullGreen', trimMat: null, flag: 'fish', name: 'smack', seed: 4 });
  smack.group.scale.setScalar(0.62);
  const lod = [
    mk({ kind: 'lod', hull: 'hullRed', flag: 'royal', name: 'lod1', seed: 1 }),
    mk({ kind: 'lod', hull: 'hullOchre', flag: 'navy', name: 'lod2', seed: 2 }),
    mk({ kind: 'lod', hull: 'hullGreen', flag: 'distress', name: 'lod3', seed: 3 }),
    mk({ kind: 'lod', hull: 'hullBlack', flag: 'trade', name: 'lod4', seed: 4 }),
    mk({ kind: 'lod', hull: 'hullCream', flag: 'fish', name: 'lod5', seed: 5 }),
    mk({ kind: 'lod', hull: 'hullOchre', flag: 'trade', name: 'lod6', seed: 6 }),
    mk({ kind: 'lod', hull: 'hullRed', flag: 'navy', name: 'lod7', seed: 7 }),
  ];
  lod[0].group.scale.setScalar(0.9); lod[1].group.scale.setScalar(0.84); lod[2].group.scale.setScalar(0.8);
  lod[4].group.scale.setScalar(0.86); lod[5].group.scale.setScalar(0.78); lod[6].group.scale.setScalar(0.88);
  const fleet = {
    hero: { ship: hero, base: [0, 0, 0], ph: 0.0, glow: 1 },
    trader: { ship: trader, base: [23, 0, -6], rot: -1.15, ph: 1.1 },
    smack: { ship: smack, base: [-27, 0, 21], rot: 1.05, ph: 2.4 },
    lod1: { ship: lod[0], base: [-50, 0, -12], rot: 0.55, ph: 0.7 },
    lod2: { ship: lod[1], base: [54, 0, -32], rot: -2.0, ph: 1.9 },
    lod3: { ship: lod[2], base: [12, 0, 58], rot: 0.0, ph: 3.0 },
    lod4: { ship: lod[3], base: [-78, 0, 44], rot: -1.3, ph: 0.3 },
    lod5: { ship: lod[4], base: [82, 0, 38], rot: 1.2, ph: 2.2 },
    lod6: { ship: lod[5], base: [-18, 0, -90], rot: 3.0, ph: 1.4 },
    lod7: { ship: lod[6], base: [-82, 0, -50], rot: -0.5, ph: 2.8 },
  };
  const names = Object.keys(fleet);
  for (const n of names) {
    const f = fleet[n]; f.rot0 = f.rot || 0;
    f.ship.group.rotation.order = 'YXZ';
    f.p0 = new THREE.Vector3(); f.q0 = new THREE.Quaternion();
  }

  // ---------- bursts ----------
  const bursts = [makeBurst('cannon'), makeBurst('cannon'), makeBurst('cannon')];
  const splashBursts = [makeBurst('splash'), makeBurst('splash')];
  const FX_TINT = {
    morning: new THREE.Color('#fff2e2'), noon: new THREE.Color('#ffffff'),
    golden: new THREE.Color('#ffdcb8'), sunset: new THREE.Color('#ffb088'),
  };
  for (const b of bursts) root.add(b.group);
  for (const b of splashBursts) root.add(b.group);
  const tmpV = new THREE.Vector3(), tmpN = new THREE.Vector3(), tmpQ = new THREE.Quaternion();

  function resolveOrigin(w, fx, outP, outN) {
    if (w === 'fort') {
      tmpV.set(fx.x || 0, 6.0, -11.8); outP.copy(tmpV).applyMatrix4(coast.fort.group.matrixWorld);
      tmpN.set(0, 0.05, -1).applyQuaternion(coast.fort.group.getWorldQuaternion(tmpQ)); outN.copy(tmpN);
    } else if (w === 'hero') {
      tmpV.set((fx.side || 1) * 3.45, 0.62, fx.z || -2.1); outP.copy(tmpV).applyMatrix4(hero.group.matrixWorld);
      tmpN.set(fx.side || 1, 0.06, 0).applyQuaternion(hero.group.getWorldQuaternion(tmpQ)); outN.copy(tmpN);
    } else {
      const f = fleet[w]; const hb = f.ship.hb(fx.z || -2.1);
      tmpV.set((fx.side || -1) * (hb * (f.ship.group.scale.x) + 0.6), 0.62, fx.z || -2.1);
      outP.copy(tmpV).applyMatrix4(f.ship.group.matrixWorld);
      tmpN.set(fx.side || -1, 0.06, 0).applyQuaternion(f.ship.group.getWorldQuaternion(tmpQ)); outN.copy(tmpN);
    }
  }

  // stateless flag fallback when caller passes no state
  function update(sec, shot, flagState) {
    const dur = (shot.e - shot.s) / 30;
    const k = clamp((sec - shot.s / 30) / Math.max(0.01, dur));
    const u = smoother(k);
    oceanMat.uniforms.uTime.value = sec;
    coast.update(sec);
    gulls.update(sec); gulls2.update(sec);
    const f = shot.fleetBoost || null;

    for (const n of names) {
      const F = fleet[n], mo = shot.motion && shot.motion[n];
      let dx = 0, dz = 0, dr = 0;
      if (mo) {
        const a = mo.from || [0, 0, 0], b = mo.to || [0, 0, 0];
        dx = a[0] + (b[0] - a[0]) * u; dz = a[1] + (b[1] - a[1]) * u; dr = a[2] + (b[2] - a[2]) * u;
      }
      const g = F.ship.group;
      const calm = n === 'hero' && shot.heroCalm;
      const bob = calm ? 0 : 1;
      const b1 = bob * (0.055 * Math.sin(sec * 0.85 + F.ph) + 0.022 * Math.sin(sec * 1.63 + F.ph * 1.9));
      const roll = bob * (0.013 * Math.sin(sec * 0.78 + F.ph * 2.1) + 0.004 * Math.sin(sec * 1.5 + F.ph));
      const pitch = bob * (0.006 * Math.sin(sec * 1.05 + F.ph * 0.7));
      g.position.set(F.base[0] + dx, b1, F.base[2] + dz);
      g.rotation.set(pitch, F.rot0 + dr, roll);
      // mid shot knock (e.g. merchantman shudders when the pirate gun fires)
      if (mo && mo.knockAt !== undefined) {
        const a = sec - (shot.s / 30 + mo.knockAt);
        if (a > 0 && a < 1.6) g.rotation.z += 0.05 * Math.exp(-a * 2.8) * Math.sin(a * 9.0);
      }
    }
    // hero flags
    const st = flagState || {};
    const T = hero.flags.trade, B = hero.flags.black, A = hero.flags.anchor;
    T.mesh.visible = !!st.tradeVis;
    B.mesh.visible = !!st.blackVis;
    if (T.mesh.visible) T.mesh.position.set(A.x, st.tradeY, A.z);
    if (B.mesh.visible) B.mesh.position.set(A.x, st.blackY, A.z);
    if (hero.flags.fallen) hero.flags.fallen.visible = !!st.fallenVis;
    if (hero.flags.pennant) hero.flags.pennant.mesh.visible = st.pennantVis !== false;
    if (hero.flags.top) hero.flags.top.mesh.visible = st.topVis !== false;
    hero.update(sec, Object.assign({ wind: 1 }, st.heroOpts || {}));
    for (const n of names) {
      if (n === 'hero') continue;
      const F = fleet[n];
      F.ship.update(sec + F.ph, { wind: 1 });
    }
    // bursts
    const fxs = shot.fx || [];
    root.updateMatrixWorld(true);
    for (let i = 0; i < bursts.length + splashBursts.length; i++) {
      const isSplash = i >= bursts.length;
      const b = isSplash ? splashBursts[i - bursts.length] : bursts[i];
      const fx = fxs[i];
      if (!fx) { b.group.visible = false; continue; }
      const age = sec - fx.t;
      if (age < 0 || age > (fx.life || (isSplash ? 2.4 : 3.2))) { b.group.visible = false; continue; }
      resolveOrigin(fx.where, fx, tmpV, tmpN);
      if (isSplash) { tmpV.y = WATER_Y + 0.08; poseBurst(b, tmpV.x, tmpV.y, tmpV.z, tmpN.x, tmpN.z, age, fx.scale || 1.0, fx.life || 2.4); }
      else poseBurst(b, tmpV.x, tmpV.y, tmpV.z, tmpN.x, tmpN.z, age, fx.scale || 1.0, fx.life || 3.2, FX_TINT[shot.light] || null);
    }
  }

  return { root, ocean, oceanMat, coast, gulls, fleet, hero, trader, smack, lod, bursts, update, applySky(preset) { applyWaterPreset(oceanMat, preset); } };
}
