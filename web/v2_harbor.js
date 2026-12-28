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

// ---------- cannon burst FX (stateless: driven by time since shot.fx[k].t) ----------
function makeBurst() {
  const g = new THREE.Group(); g.visible = false; g.name = 'burst';
  const flashMat = new THREE.MeshBasicMaterial({ color: '#ffe9a6', toneMapped: false });
  const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), flashMat); g.add(flash);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })); g.add(core);
  const puffs = [];
  const r = rng(4711);
  for (let i = 0; i < 11; i++) {
    const m = new THREE.MeshStandardMaterial({ color: i < 6 ? '#f1ece2' : '#d9d4c8', roughness: 1, transparent: true, opacity: 0.9, depthWrite: false });
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 7), m);
    puffs.push({ m: s, mat: m, delay: i * 0.035 + r() * 0.04, vx: 2.6 + r() * 3.8, vy: 0.3 + r() * 1.6, vz: (r() - 0.5) * 2.8, life: 1.7 + r() * 1.0, r0: 0.35 + r() * 0.3, drift: 0.5 + r() * 0.8, ox: (r() - 0.5) * 0.5, oy: (r() - 0.5) * 0.25, oz: (r() - 0.5) * 0.5 });
    g.add(s);
  }
  return { group: g, flash, core, puffs, flashMat };
}
function poseBurst(b, ox, oy, oz, nx, nz, age, scale, life = 2.6) {
  if (age < 0 || age > life) { b.group.visible = false; return; }
  b.group.visible = true;
  const fa = age / 0.16;
  b.flash.visible = b.core.visible = fa < 1;
  if (fa < 1) {
    const s = (0.35 + fa * 1.6) * scale;
    b.flash.position.set(ox + nx * 0.5 * scale, oy, oz + nz * 0.5 * scale); b.flash.scale.set(s * 1.25, s, s * 1.25);
    b.core.position.copy(b.flash.position); b.core.scale.set(s * 0.7, s * 0.65, s * 0.7);
    b.flashMat.opacity = 1;
  }
  for (const p of b.puffs) {
    const a = age - p.delay;
    if (a < 0 || a > p.life) { p.m.visible = false; continue; }
    p.m.visible = true;
    const k = a / p.life;
    const e = 1 - Math.pow(1 - Math.min(1, a / 0.9), 2.2);
    const dist = p.vx * e * scale;
    p.m.position.set(ox + nx * (0.4 + dist) + p.ox * scale + p.ox * k, oy + p.oy * scale + p.vy * a * scale * 0.75 + k * p.drift * 1.6, oz + nz * (0.4 + dist) + p.oz * scale + p.oz * k);
    const s = (p.r0 + a * 1.25) * scale * (0.75 + 0.5 * e);
    p.m.scale.set(s, s * 0.9, s);
    p.mat.opacity = Math.pow(Math.max(0, 1 - k), 1.3) * 0.82;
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
    trader: { ship: trader, base: [18.5, 0, -2.5], rot: 1.02, ph: 1.1 },
    smack: { ship: smack, base: [-15.5, 0, 20.5], rot: -0.72, ph: 2.4 },
    lod1: { ship: lod[0], base: [-29, 0, -7], rot: 0.55, ph: 0.7 },
    lod2: { ship: lod[1], base: [37, 0, -21], rot: 2.15, ph: 1.9 },
    lod3: { ship: lod[2], base: [3.5, 0, 51], rot: 0.12, ph: 3.0 },
    lod4: { ship: lod[3], base: [-48, 0, 35], rot: 1.32, ph: 0.3 },
    lod5: { ship: lod[4], base: [47, 0, 27], rot: -0.72, ph: 2.2 },
    lod6: { ship: lod[5], base: [-6, 0, -66], rot: 2.72, ph: 1.4 },
    lod7: { ship: lod[6], base: [-62, 0, -30], rot: 0.25, ph: 2.8 },
  };
  const names = Object.keys(fleet);
  for (const n of names) {
    const f = fleet[n]; f.rot0 = f.rot || 0;
    f.ship.group.rotation.order = 'YXZ';
    f.p0 = new THREE.Vector3(); f.q0 = new THREE.Quaternion();
  }

  // ---------- bursts ----------
  const bursts = [makeBurst(), makeBurst(), makeBurst()];
  for (const b of bursts) root.add(b.group);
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
    for (let i = 0; i < bursts.length; i++) {
      const fx = fxs[i];
      if (!fx) { bursts[i].group.visible = false; continue; }
      const age = sec - fx.t;
      if (age < 0 || age > (fx.life || 3.2)) { bursts[i].group.visible = false; continue; }
      resolveOrigin(fx.where, fx, tmpV, tmpN);
      poseBurst(bursts[i], tmpV.x, tmpV.y, tmpV.z, tmpN.x, tmpN.z, age, fx.scale || 1.0, fx.life || 3.2);
    }
  }

  return { root, ocean, oceanMat, coast, gulls, fleet, hero, trader, smack, lod, bursts, update, applySky(preset) { applyWaterPreset(oceanMat, preset); } };
}
