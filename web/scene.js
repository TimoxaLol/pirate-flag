// «Пираты и флаги» — 2D doodle cast in a high-detail 3D nautical world.
// Rules: strictly 2D billboarded characters; mouth articulates ONLY on a character's own
// voiced line (narrator is off-screen, so no syllable mouth motion — only emotional
// expressions like laugh/shock); crisp PBR + MSAA (no grain/SSAO/DOF/bloom/haze/FXAA);
// fixed per-plan camera framing solved once, smooth continuous dolly inside a plan,
// angle/position cuts ONLY at montage boundaries; frequent short plans (20 cuts in 67.2 s).
import * as THREE from './lib/three.module.js';
import { makeEnvironment } from './pirate_base.js';
import { PM } from './pirate_materials.js';
import { MB, grp, place, box, cyl, sph, cone, torus } from './pirate_helpers.js';
import {
  WATER_Y, mkOcean, animateOcean,
  mkShip, mkMastClose, mkCaptainDesk, mkPizzaDoor, mkIsland, mkGulls, makeSky as makeSeaSky,
} from './ship_assets.js';
import { drawCast, blinkAt } from './toon_pirates.js';
import { CAPS } from './captions.js';
import { WORDS } from './words.js';
import { makeRig, clamp } from './cinema.js';

const W = 1080, H = 1920, FPS = 30, TOTAL = 2016; // 67.2 s
const QA = new URLSearchParams(location.search).has('qa');
const GW = QA ? 540 : W, GH = QA ? 960 : H;
const glCanvas = document.getElementById('gl');
glCanvas.width = GW; glCanvas.height = GH;
const outCanvas = document.getElementById('c');
const outG = outCanvas.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: !QA, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(GW, GH, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;

const scene = new THREE.Scene();
const skies = {
  dawn:  makeSeaSky('dawn'),
  noon:  makeSeaSky('noon'),
  dusk:  makeSeaSky('dusk'),
  cabin: new THREE.Color('#332a22'),
};
scene.background = skies.dawn;
const camera = new THREE.PerspectiveCamera(72, W / H, 0.05, 220);
const probes = {
  dawn:  new THREE.LightProbe(makeEnvironment('dawn'), 0.52),
  noon:  new THREE.LightProbe(makeEnvironment('cell'), 0.48),
  dusk:  new THREE.LightProbe(makeEnvironment('warm'), 0.50),
  cabin: new THREE.LightProbe(makeEnvironment('cell'), 0.42),
};
for (const p of Object.values(probes)) { p.visible = false; scene.add(p); }
let activeProbe = null;

// ONE shadow-casting directional light with a tight per-plan frustum (static inside each
// plan) plus unshadowed rim / warm lantern / bounce fills. Single shadow map keeps
// SwiftShader stable; no post-processing blur of any kind; scene.fog is always null.
const hemi = new THREE.HemisphereLight('#b9d4e8', '#5c6c5c', 0.82); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe2b8', 2.4);
sun.position.set(8, 13, 9); sun.castShadow = true;
sun.shadow.mapSize.set(QA ? 1024 : 2048, QA ? 1024 : 2048);
sun.shadow.camera.left = -8; sun.shadow.camera.right = 8;
sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -8;
sun.shadow.camera.near = 0.3; sun.shadow.camera.far = 60;
sun.shadow.bias = -0.00018; sun.shadow.normalBias = 0.008;
sun.shadow.radius = 1.0;
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#a6cbe8', 0.68); rim.position.set(-9, 8, -7); scene.add(rim);
const keySpot = new THREE.SpotLight('#ffc67a', 0, 16, 0.95, 0.40, 1.2);
scene.add(keySpot, keySpot.target);
const bounce = new THREE.PointLight('#c9a47a', 0.32, 12, 1.7); scene.add(bounce);
const warmLight = new THREE.PointLight('#ffb45c', 2.4, 8, 1.6); scene.add(warmLight);
scene.fog = null;

const LIGHTS = {
  dawn:  { hemi: 0.78, sun: 2.90, sunCol: '#ffd6a0', rim: 0.72, env: 'dawn', bg: '#a9928e',
    sunPos: [7, 12, 8], warm: [0, -10, 0], wi: 0, spot: 0, bounce: 0.28 },
  noon:  { hemi: 0.92, sun: 3.10, sunCol: '#fff2d4', rim: 0.60, env: 'noon', bg: '#8ab8d4',
    sunPos: [5, 15, 7], warm: [0, -10, 0], wi: 0, spot: 0, bounce: 0.30 },
  dusk:  { hemi: 0.62, sun: 2.75, sunCol: '#ffb578', rim: 0.90, env: 'dusk', bg: '#6c5e70',
    sunPos: [8, 9, 5], warm: [0, -10, 0], wi: 0, spot: 0, bounce: 0.32 },
  cabin: { hemi: 0.44, sun: 2.25, sunCol: '#ffce92', rim: 0.42, env: 'cabin', bg: '#332a22',
    sunPos: [-2.4, 2.8, -0.8], warm: [2.05, 1.85, -2.0], wi: 2.7,
    spot: 24, spotPos: [-1.8, 2.6, -2.4], spotTgt: [0, 0.85, -1.2], bounce: 0.42 },
};
function applyLight(preset, focus = [0, 1, 0], extent = 8) {
  const p = LIGHTS[preset] || LIGHTS.dawn;
  hemi.intensity = p.hemi; sun.intensity = p.sun; sun.color.set(p.sunCol); rim.intensity = p.rim;
  const tx = focus[0], tz = focus[2];
  sun.position.set(tx + p.sunPos[0], p.sunPos[1], tz + p.sunPos[2]);
  sun.target.position.set(tx, 0.8, tz); sun.target.updateMatrixWorld();
  const sc = sun.shadow.camera;
  sc.left = -extent; sc.right = extent; sc.top = extent; sc.bottom = extent;
  sc.updateProjectionMatrix();
  warmLight.intensity = p.wi; warmLight.position.set(...p.warm);
  bounce.intensity = p.bounce; bounce.position.set(tx - 2.0, 2.2, tz + 1.8);
  keySpot.intensity = p.spot;
  if (p.spot) {
    keySpot.position.set(...p.spotPos);
    keySpot.target.position.set(...p.spotTgt); keySpot.target.updateMatrixWorld();
  }
  scene.background = skies[preset] || skies.dawn;
  if (activeProbe) activeProbe.visible = false;
  activeProbe = probes[p.env];
  if (activeProbe) activeProbe.visible = true;
}

// ---------- 3D sets ----------
const sets = {};
function buildSeaWide() {
  const g = grp();
  const ocean = mkOcean(180, 64); g.add(ocean);
  const gulls = mkGulls(6, 41); g.add(gulls.group);
  g.add(place(mkIsland(22, 3.4), -22, WATER_Y - 0.2, -38));
  g.add(place(mkIsland(15, 2.2), 26, WATER_Y - 0.2, -46, 0, 0.4, 0));
  // Pirate vessel under merchant colours at left, unsuspecting merchantman at right.
  const pirate = mkShip({ L: 11.4, B: 2.9, D: 1.9, flagKind: 'trade', pirate: true, cannons: 7 });
  pirate.group.position.set(-4.6, 0, 1.0);
  pirate.group.rotation.y = 0.14;
  pirate.wake.position.set(-4.6, WATER_Y + 0.06, 1.0);
  pirate.wake.rotation.y = 0.14;
  g.add(pirate.group, pirate.wake);
  const trader = mkShip({ L: 10.6, B: 2.7, D: 1.8, flagKind: 'trade', pirate: false, cannons: 4 });
  trader.group.position.set(5.4, 0, -4.0);
  trader.group.rotation.y = -0.28;
  trader.wake.position.set(5.4, WATER_Y + 0.06, -4.0);
  trader.wake.rotation.y = -0.28;
  g.add(trader.group, trader.wake);
  return { group: g, update(t) {
    animateOcean(ocean, t); gulls.update(t); pirate.update(t); trader.update(t);
  }, ocean, pirate, trader, gulls };
}
function buildBroadside() {
  const g = grp();
  const ocean = mkOcean(140, 56); g.add(ocean);
  const gulls = mkGulls(4, 77); g.add(gulls.group);
  const pirate = mkShip({ L: 11.8, B: 3.0, D: 2.0, flagKind: 'trade', pirate: true, cannons: 7 });
  pirate.group.position.set(-2.8, 0, 0.4);
  pirate.group.rotation.y = 0.06;
  pirate.wake.position.set(-2.8, WATER_Y + 0.06, 0.4);
  pirate.wake.rotation.y = 0.06;
  g.add(pirate.group, pirate.wake);
  const trader = mkShip({ L: 10.4, B: 2.7, D: 1.8, flagKind: 'fish', pirate: false, cannons: 4 });
  trader.group.position.set(5.2, 0, -5.6);
  trader.group.rotation.y = -0.30;
  trader.wake.position.set(5.2, WATER_Y + 0.06, -5.6);
  trader.wake.rotation.y = -0.30;
  g.add(trader.group, trader.wake);
  // A tiny fishing boat with a distress pennant beyond the merchantman (false-colours catalogue).
  const smack = mkShip({ L: 5.4, B: 1.5, D: 1.0, flagKind: 'distress', pirate: false, cannons: 0, mastH: 3.6 });
  smack.group.position.set(12.5, 0, -15.0);
  smack.group.rotation.y = -0.5;
  smack.wake.visible = false;
  g.add(smack.group);
  return { group: g, update(t, shot) {
    animateOcean(ocean, t); gulls.update(t); pirate.update(t); trader.update(t); smack.update(t);
    // Merchantman closes along a smooth in-plan path (no teleport inside a plan).
    const k = shot.approach || 0;
    trader.group.position.x = 5.2 - 2.4 * k;
    trader.group.position.z = -5.6 + 2.6 * k;
    trader.wake.position.x = trader.group.position.x;
    trader.wake.position.z = trader.group.position.z;
  }, pirate, trader, smack };
}
function buildShipApproach() {
  const g = grp();
  const ocean = mkOcean(130, 52); g.add(ocean);
  const gulls = mkGulls(3, 91); g.add(gulls.group);
  const pirate = mkShip({ L: 11.6, B: 3.0, D: 1.9, flagKind: 'trade', pirate: true, cannons: 6 });
  pirate.group.position.set(-4.0, 0, -1.2);
  pirate.group.rotation.y = -0.08;
  pirate.wake.position.set(-4.0, WATER_Y + 0.06, -1.2);
  pirate.wake.rotation.y = -0.08;
  g.add(pirate.group, pirate.wake);
  const trader = mkShip({ L: 10.2, B: 2.6, D: 1.8, flagKind: 'trade', pirate: false, cannons: 3 });
  trader.group.position.set(4.8, 0, 2.4);
  trader.group.rotation.y = -2.85;
  trader.wake.position.set(4.8, WATER_Y + 0.06, 2.4);
  trader.wake.rotation.y = -2.85;
  g.add(trader.group, trader.wake);
  return { group: g, update(t, shot) {
    animateOcean(ocean, t); gulls.update(t); pirate.update(t); trader.update(t);
    const k = shot.approach || 0;
    trader.group.position.x = 4.8 - 2.6 * k;
    trader.group.position.z = 2.4 - 1.4 * k;
    trader.wake.position.x = trader.group.position.x;
    trader.wake.position.z = trader.group.position.z;
  }, pirate, trader };
}
function buildMastClose() {
  const m = mkMastClose();
  const gulls = mkGulls(4, 19);
  m.group.add(gulls.group);
  return { ...m, group: m.group, update(t) { m.update(t); gulls.update(t); } };
}
function buildCaptainDesk() {
  const d = mkCaptainDesk();
  const g = grp(d.group);
  return { group: g, parch: d.parch, update() {} };
}
function buildPizzaDoor() {
  const p = mkPizzaDoor();
  return { ...p, group: p.group, update() {} };
}

sets.seaWide = buildSeaWide();
sets.broadside = buildBroadside();
sets.shipApproach = buildShipApproach();
sets.mastClose = buildMastClose();
sets.captainDesk = buildCaptainDesk();
sets.pizzaDoor = buildPizzaDoor();
const setNames = Object.keys(sets);
for (const s of Object.values(sets)) scene.add(s.group);
function showOnly(name) { setNames.forEach(n => { sets[n].visible = (n === name); sets[n].group.visible = (n === name); }); }

// ---------- 2D actor cards ----------
const ACTOR_H = 1.95, ACTOR_W = 1.95 * 0.9;
const ACTOR_PLANE_GEO = new THREE.PlaneGeometry(ACTOR_W, ACTOR_H);
const SHADOW_GEO = new THREE.CircleGeometry(0.34, 20);
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.22, depthWrite: false });
const cardCache = new Map();
function actorCard(who) {
  if (!cardCache.has(who)) {
    const cv = document.createElement('canvas'); cv.width = 900; cv.height = 1000;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.35,
      side: THREE.DoubleSide, depthWrite: true });
    cardCache.set(who, { cv, g: cv.getContext('2d'), tex, mat });
  }
  return cardCache.get(who);
}
const POSE_ARCS = {
  idle:   ['hang', 'pointUp', 'shrug', 'handsUp', 'reach', 'cross'],
  haul:   ['reach', 'hold', 'pointUp', 'hold', 'handsUp', 'reach'],
  laugh:  ['handsUp', 'pointFwd', 'shrug', 'wave', 'handsUp'],
  watch:  ['pointFwd', 'hang', 'reach', 'pointUp', 'hang'],
  desk:   ['desk', 'sketch', 'desk', 'pointUp', 'cross'],
  knock:  ['handsUp', 'hold', 'pointFwd', 'handsUp'],
  proud:  ['handsUp', 'cross', 'pointUp', 'handsUp'],
};
const EXPR_ARCS = {
  laugh: ['laugh', 'grin', 'smug', 'laugh'],
  shock: ['blank', 'realize', 'shock', 'shock'],
  doubt: ['doubt', 'curious', 'nervous', 'doubt'],
  calm:  ['neutral', 'curious', 'neutral', 'smile'],
};
function wordIndex(sec) {
  let lo = 0, hi = WORDS.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (WORDS[m].e < sec) lo = m + 1; else hi = m; }
  return lo;
}
// NO character has a spoken line of their own: the entire script is one off-screen
// narrator. Therefore talkAmount is always 0; mouths open only for emotional expressions
// (laugh / shock / realize) defined by EXPR in toon_pirates.js.
const talkAmount = () => 0;

function actorState(c, sec, wi, frame) {
  const arc = POSE_ARCS[c.arc || 'idle'];
  const stride = Math.max(2, c.poseEvery || 3);
  const key = Math.floor(wi / stride + (c.who.charCodeAt(0) % 5));
  let pose = arc[key % arc.length];
  if (c.prop && !['hold', 'desk', 'reach', 'pointFwd', 'carry', 'handsUp', 'sketch', 'lantern'].includes(pose))
    pose = 'hold';
  let expr = c.expr || 'neutral';
  if (Array.isArray(c.exprKeys)) {
    expr = c.exprKeys[0][1];
    for (const [t, e] of c.exprKeys) if (sec >= t) expr = e;
  } else if (c.exprArc) {
    const ea = EXPR_ARCS[c.exprArc] || EXPR_ARCS.calm;
    expr = ea[Math.floor(wi / 4 + (c.who.charCodeAt(1) % 3)) % ea.length];
  }
  return {
    expr, pose,
    talk: talkAmount(c.who, sec), // always 0: no character-owned voiced lines
    blink: !!blinkAt(frame, (c.who.charCodeAt(0) + c.who.length) % 17),
    look: c.look || 0, sit: !!c.sit,
    lean: (c.lean || 0) + Math.sin(sec * 1.5 + wi * 0.35) * 0.018,
    tilt: Math.sin(sec * 1.05 + c.who.charCodeAt(0)) * 0.012,
    walk: c.walk ? sec * 4.5 : 0,
    wavePhase: (c.who.charCodeAt(0) % 7) * 0.4,
    prop: c.prop || null, propSide: c.propSide || 'R',
  };
}
function mkActorCard(who, state, f) {
  const card = actorCard(who);
  card.g.clearRect(0, 0, 900, 1000);
  const px = drawCast(card.g, who, state, f);
  card.tex.needsUpdate = true;
  const g = grp();
  const plane = new THREE.Mesh(ACTOR_PLANE_GEO, card.mat);
  plane.position.y = ACTOR_H / 2;
  plane.castShadow = true;
  g.add(plane);
  const sh = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.008; g.add(sh);
  const sx = ACTOR_W / 900, sy = ACTOR_H / 1000;
  return {
    group: g,
    hands: {
      R: [(px.R[0] - 450) * sx, (1000 - px.R[1]) * sy],
      L: [(px.L[0] - 450) * sx, (1000 - px.L[1]) * sy],
    },
  };
}
const pool = new Map();
function getActor(who) {
  if (!pool.has(who)) { const g = new THREE.Group(); g.userData.isActor = true; scene.add(g); pool.set(who, g); }
  return pool.get(who);
}
const VIS_HALF_W = 0.60, VIS_TOP = 1.62, VIS_BOT = 0.02;
const tmpV = new THREE.Vector3(), tmpCorner = new THREE.Vector3();
let castScale = 1;

function placeActors(shot, sec, f, camPos) {
  for (const g of pool.values()) { g.visible = false; g.clear(); if (g.parent !== scene) scene.add(g); }
  for (const c of shot.cast) {
    const st = actorState(c, sec, wordIndex(sec), f);
    const actor = getActor(c.who);
    actor.clear();
    const { group, hands } = mkActorCard(c.who, st, f);
    actor.add(group);
    actor.position.set(c.pos[0], c.pos[1], c.pos[2]);
    actor.scale.setScalar(castScale);
    actor.updateMatrixWorld(true);
    const wp = actor.getWorldPosition(tmpV);
    actor.rotation.y = Math.atan2(camPos.x - wp.x, camPos.z - wp.z);
    actor.updateMatrixWorld(true);
    if (st.prop) {
      const h = hands[st.propSide === 'L' ? 'L' : 'R'];
      const makers = {
        spyglass: () => grp(place(cyl(0.022, 0.035, 0.56, 10, MB.brass), 0, -0.20, 0.06),
                            place(cyl(0.038, 0.038, 0.18, 10, MB.leather), 0, 0.06, 0.06)),
        cutlass:  () => grp(place(box(0.035, 0.55, 0.012, PM.iron.clone(), 0.004), 0, -0.24, 0.06),
                            place(torus(0.05, 0.010, MB.brass, 6, 12), 0, 0.02, 0.06)),
        fish:     () => grp(place(sph(0.11, 10, 8, MB.blue), 0, -0.16, 0.06, 0, 0, 0.2),
                            place(cone(0.07, 0.12, 6, MB.blue), 0, -0.28, 0.06, Math.PI, 0, 0.2)),
        pizza:    () => grp(place(box(0.42, 0.06, 0.40, MB.cream, 0.008), 0, -0.16, 0.10, 0.14, 0.2, 0),
                            place(cyl(0.10, 0.10, 0.015, 14, MB.red), 0, -0.12, 0.10, 0.14, 0.2, 0),
                            place(cyl(0.075, 0.075, 0.016, 14, MB.brass), 0, -0.11, 0.10, 0.14, 0.2, 0)),
      };
      const maker = makers[st.prop];
      if (maker) {
        const prop = maker();
        prop.userData.isProp = true;
        prop.position.set(h[0], h[1], 0.06);
        actor.add(prop);
      }
    }
    actor.visible = true;
  }
}

// ---------- dynamic flag choreography ----------
const mc = sets.mastClose;
const ease = (u) => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };
function updateFlags(shot, sec) {
  const u = clamp((sec - shot.s / FPS) / Math.max(0.2, (shot.e - shot.s) / FPS));
  // mastClose flags: trade hoisted in shot 0, held high, falls in shot 9 (33.0–35.8 s),
  // black hoisted in shot 10 (35.8–37.7 s) and flown high from then on.
  mc.trade.visible = !!shot.tradeVis;
  mc.black.visible = !!shot.blackVis;
  mc.fallen.visible = !!shot.fallenVis;
  if (shot.tradeHoist) {
    mc.trade.position.y = 1.55 + 5.45 * ease(u);
  } else if (shot.tradeFall) {
    // gravity-like fall from the masthead down to the deck
    mc.trade.position.y = 6.98 - 6.45 * Math.min(1, u * u * (1.35 - 0.35 * u));
    mc.trade.rotation.z = 0.18 * ease(u);
  } else {
    mc.trade.position.y = shot.tradeY !== undefined ? shot.tradeY : 6.98;
    mc.trade.rotation.z = 0;
  }
  if (shot.blackHoist) {
    mc.black.position.y = 0.68 + 6.28 * ease(u);
  } else {
    mc.black.position.y = shot.blackY !== undefined ? shot.blackY : 6.96;
  }
  // Other sets' ship flags: black flag appears on the pirate ship after the reveal.
  for (const key of ['seaWide', 'broadside', 'shipApproach']) {
    const s = sets[key];
    const blackAfter = sec >= 36.03;
    s.pirate.flagMain.visible = blackAfter;
    s.pirate.flagFore.visible = !blackAfter;
    s.pirate.pennant.visible = !blackAfter;
  }
}

// ---------- shots: 20 plans, frequent cuts, varied angles, smooth in-plan dolly ----------
const A = (who, pos, opts = {}) => ({ who, pos, arc: 'idle', poseEvery: 3, ...opts });
const SHOTS = [
  // 0: 0.00–4.40 — «Пираты поднимали торговый флаг...» low deck-level hero angle on mast
  { s: 0, e: 132, set: 'mastClose', light: 'dawn', fov: 74,
    cam: [2.55, 1.48, 4.10], look: [0.15, 2.65, 0.0], bounds: [-3.8, 3.8, 0.95, 3.4, 1.8, 7.0],
    tradeVis: true, tradeHoist: true, blackVis: false, fallenVis: false,
    cast: [A('pirateA', [-0.85, 0, 0.85], { arc: 'haul', expr: 'smug', prop: 'spyglass', propSide: 'L' }),
           A('pirateB', [0.85, 0, 0.85], { arc: 'idle', expr: 'grin' })] },
  // 1: 4.40–7.87 — «...и торговые суда сами подпускали их к борту» high aerial over two ships
  { s: 132, e: 236, set: 'seaWide', light: 'noon', fov: 70,
    cam: [-0.8, 6.8, 16.5], look: [0.4, 0.8, -1.2], bounds: [-6, 6, 4.5, 9.0, 12, 19],
    cast: [] },
  // 2: 7.87–12.30 — «не украшение, а документ. Чёрный флаг с черепом...» close macro on Jolly Roger
  { s: 236, e: 369, set: 'mastClose', light: 'dusk', fov: 68,
    cam: [2.65, 6.35, 3.15], look: [0.85, 6.25, 0.05], bounds: [-4, 4, 4.2, 8.5, 1.6, 6.5],
    tradeVis: false, blackVis: true, blackY: 6.96, fallenVis: false,
    cast: [] },
  // 3: 12.30–17.87 — «Поэтому пираты шли под чужим флагом: торговым, рыбацким, бедствие»
  { s: 369, e: 536, set: 'broadside', light: 'noon', fov: 74,
    cam: [0.2, 2.6, 12.5], look: [1.2, 2.1, -2.2], bounds: [-3, 3, 1.5, 4.5, 9, 15],
    approach: 0.3,
    cast: [] },
  // 4: 17.87–20.77 — «Жертва видела мирное судно и не меняла курс» stern-quarter low angle
  { s: 536, e: 623, set: 'shipApproach', light: 'noon', fov: 72,
    cam: [7.6, 2.15, 7.4], look: [0.2, 1.4, 0.2], bounds: [4.5, 10, 1.4, 3.8, 5, 10],
    approach: 0.0,
    cast: [] },
  // 5: 20.77–24.57 — «Капитаны смеялись: „Пираты под торговым флагом?“» cabin, laughing captains
  { s: 623, e: 737, set: 'captainDesk', light: 'cabin', fov: 72,
    cam: [-1.25, 1.62, 2.45], look: [0.0, 1.08, -1.25], bounds: [-2.8, 1.5, 1.0, 2.5, 1.7, 3.3],
    cast: [A('merchantCapt', [-0.55, 0, -1.55], { arc: 'laugh', expr: 'laugh', exprKeys: [[0, 'laugh'], [3.1, 'grin']] }),
           A('merchantOf', [0.65, 0, -1.55], { arc: 'laugh', expr: 'grin' })] },
  // 6: 24.57–27.00 — «„Да это просто купцы с плохой репутацией“» close overhead on flag-code chart
  { s: 737, e: 810, set: 'captainDesk', light: 'cabin', fov: 66,
    cam: [0.85, 2.25, 1.65], look: [-0.15, 0.90, -0.05], bounds: [-1, 2.5, 1.5, 3.2, 1.2, 2.6],
    cast: [] },
  // 7: 27.00–29.70 — «„Может, они ещё и рыбу нам продадут?“» reverse cabin angle with fisherman
  { s: 810, e: 891, set: 'captainDesk', light: 'cabin', fov: 72,
    cam: [1.45, 1.55, 2.35], look: [-0.25, 1.08, -1.25], bounds: [-0.5, 2.8, 1.0, 2.5, 1.7, 3.3],
    cast: [A('fisherman', [-0.55, 0, -1.55], { arc: 'laugh', expr: 'smug', prop: 'fish', propSide: 'R' }),
           A('merchantCapt', [0.65, 0, -1.55], { arc: 'laugh', expr: 'laugh' })] },
  // 8: 29.70–32.77 — «Но через час „торговое судно“ подходило ближе» dusk bow-on chase
  { s: 891, e: 983, set: 'shipApproach', light: 'dusk', fov: 70,
    cam: [-7.0, 1.95, 6.8], look: [0.2, 1.35, 0.4], bounds: [-9, -5, 1.4, 3.6, 5, 9],
    approach: 0.55,
    cast: [] },
  // 9: 32.77–35.77 — «На мачте дёргали верёвку — и торговый флаг падал» tight mast + tug
  { s: 983, e: 1073, set: 'mastClose', light: 'dusk', fov: 78,
    cam: [-2.45, 1.60, 3.75], look: [0.15, 2.35, 0.0], bounds: [-4.0, 1.0, 1.2, 3.8, 2.0, 6.0],
    tradeVis: true, tradeFall: true, blackVis: false, fallenVis: false,
    cast: [A('pirateA', [-0.85, 0, 0.85], { arc: 'haul', expr: 'stern' })] },
  // 10: 35.77–37.70 — «На его месте поднимался чёрный» dramatic upward macro of black flag
  { s: 1073, e: 1131, set: 'mastClose', light: 'dusk', fov: 70,
    cam: [-2.10, 4.05, 3.45], look: [0.90, 5.60, 0.05], bounds: [-4.5, 1.0, 2.5, 6.0, 2.0, 6.0],
    tradeVis: false, blackVis: true, blackHoist: true, fallenVis: false,
    cast: [] },
  // 11: 37.70–40.80 — «Было уже поздно: расстояние сократилось до броска» boarding distance
  { s: 1131, e: 1224, set: 'broadside', light: 'dusk', fov: 72,
    cam: [-4.5, 1.55, 7.8], look: [0.6, 1.45, -1.8], bounds: [-6, -2, 1.2, 3.0, 6, 10],
    approach: 0.85,
    cast: [] },
  // 12: 40.80–44.80 — «пираты не гнались за кораблями» calm captain with spyglass on deck
  { s: 1224, e: 1344, set: 'mastClose', light: 'dawn', fov: 72,
    cam: [0.10, 1.42, 3.65], look: [-0.10, 1.00, 0.65], bounds: [-2.5, 2.5, 0.95, 2.5, 2.5, 5.0],
    tradeVis: false, blackVis: true, blackY: 6.96, fallenVis: true,
    cast: [A('pirateCapt', [-0.85, 0, 0.85], { arc: 'watch', expr: 'smug', prop: 'spyglass', propSide: 'R' }),
           A('pirateA', [0.85, 0, 0.85], { arc: 'idle', expr: 'neutral' })] },
  // 13: 44.80–47.77 — «Они заставляли корабли сами подойти к ним» merchant turns in
  { s: 1344, e: 1432, set: 'shipApproach', light: 'dawn', fov: 74,
    cam: [-2.0, 5.4, 10.8], look: [0.0, 0.9, 0.0], bounds: [-4.5, 0.5, 3.5, 7.2, 8, 13],
    approach: 1.0,
    cast: [] },
  // 14: 47.77–51.87 — «грабитель стучался в дверь не с оружием, а с пиццей» stone door gag
  { s: 1432, e: 1556, set: 'pizzaDoor', light: 'noon', fov: 70,
    cam: [-1.15, 1.55, 3.90], look: [0.10, 1.35, 0.10], bounds: [-3.0, 1.5, 1.0, 2.6, 2.6, 5.2],
    cast: [A('robber', [0.55, 0, 1.45], { arc: 'knock', expr: 'smug', prop: 'pizza', propSide: 'R' })] },
  // 15: 51.87–55.70 — «Капитаны думали, что флаг говорит, кто перед ними» cabin reverse angle
  { s: 1556, e: 1670, set: 'captainDesk', light: 'cabin', fov: 72,
    cam: [1.40, 1.58, 2.55], look: [-0.15, 1.08, -1.25], bounds: [-0.5, 2.8, 1.0, 2.5, 1.8, 3.3],
    cast: [A('merchantCapt', [-0.55, 0, -1.55], { arc: 'desk', expr: 'stern', exprKeys: [[0, 'curious'], [2.4, 'stern']] }),
           A('merchantOf', [0.65, 0, -1.55], { arc: 'desk', expr: 'doubt' })] },
  // 16: 55.70–58.73 — «А пираты использовали флаг как маску» pirate captain smug under black flag
  { s: 1670, e: 1761, set: 'mastClose', light: 'dusk', fov: 72,
    cam: [-2.50, 1.50, 3.60], look: [0.10, 1.00, 0.65], bounds: [-3.8, 0.5, 0.95, 2.5, 2.4, 5.0],
    tradeVis: false, blackVis: true, blackY: 6.96, fallenVis: true,
    cast: [A('pirateCapt', [0.85, 0, 0.85], { arc: 'proud', expr: 'smug', prop: 'cutlass', propSide: 'L' }),
           A('pirateB', [-0.85, 0, 0.85], { arc: 'laugh', expr: 'laugh' })] },
  // 17: 58.73–60.83 — «Флаг не защищал — он обманывал» extreme close on the black canvas
  { s: 1761, e: 1824, set: 'mastClose', light: 'dusk', fov: 62,
    cam: [2.05, 6.55, 2.55], look: [0.90, 6.30, 0.05], bounds: [-1, 3.5, 4.5, 8.0, 1.4, 4.5],
    tradeVis: false, blackVis: true, blackY: 6.96, fallenVis: false,
    cast: [] },
  // 18: 60.83–63.03 — «На палубе лежал торговый флаг» low deck close-up on the fallen trade flag
  { s: 1824, e: 1891, set: 'mastClose', light: 'dawn', fov: 68,
    cam: [1.85, 1.10, 2.65], look: [0.45, 0.25, 0.65], bounds: [-0.5, 3.2, 0.75, 2.2, 1.8, 4.0],
    tradeVis: false, blackVis: true, blackY: 6.96, fallenVis: true,
    cast: [] },
  // 19: 63.03–67.20 — «а над мачтой уже развевался чёрный» final hero low-to-high reveal
  { s: 1891, e: TOTAL, set: 'mastClose', light: 'dusk', fov: 80,
    cam: [-2.30, 1.40, 4.45], look: [0.45, 2.60, 0.05], bounds: [-4.5, 1.0, 0.95, 3.0, 2.5, 6.5],
    tradeVis: false, blackVis: true, blackY: 6.96, fallenVis: true,
    cast: [A('pirateCapt', [-0.85, 0, 0.85], { arc: 'proud', expr: 'proud', prop: 'spyglass', propSide: 'L' }),
           A('pirateA', [0.85, 0, 0.85], { arc: 'laugh', expr: 'laugh' })] },
];
for (const s of SHOTS) {
  // Strictly fixed lens within a plan: no per-frame FOV zoom/reframing.
  s.zoom = { start: 1, creep: 0 };
  if (!s.shadowExtent) s.shadowExtent = s.set === 'captainDesk' ? 5.0
    : (s.set === 'pizzaDoor' ? 6.0 : (s.cam[1] > 4.0 ? 14.0 : 10.0));
}

// ---------- camera rig: fixed framing solved ONCE per plan, smooth continuous dolly ----------
const rig = makeRig(camera, SHOTS);
const frV = new THREE.Vector3(), frFwd = new THREE.Vector3(), frCorner = new THREE.Vector3();
function castOverflow(cam, shot, scale = 1) {
  const hw = VIS_HALF_W * scale, top = VIS_TOP * scale, bot = VIS_BOT * scale;
  let worst = 0;
  for (const c of shot.cast) {
    frV.set(c.pos[0], c.pos[1], c.pos[2]);
    const yaw = Math.atan2(cam.position.x - frV.x, cam.position.z - frV.z);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (const [dx, dy] of [[-hw, bot], [hw, bot], [-hw, top], [hw, top]]) {
      frCorner.set(c.pos[0] + cy * dx, c.pos[1] + dy, c.pos[2] - sy * dx).project(cam);
      worst = Math.max(worst, Math.abs(frCorner.x) / 0.90, Math.abs(frCorner.y) / 0.93);
    }
  }
  return worst;
}
const fix = SHOTS.map(() => ({ fov: 0, back: 0, scale: 1 }));
function tryFix(s, fov, back, scale) {
  let worst = 0;
  for (let k = 0; k <= 6; k++) {
    const f = Math.round(s.s + (s.e - 1 - s.s) * (k / 6));
    rig.apply(f);
    camera.fov = fov; camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    if (back) {
      frFwd.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      camera.position.addScaledVector(frFwd, -back);
      if (s.bounds) {
        const [x0, x1, y0, y1, z0, z1] = s.bounds;
        camera.position.set(clamp(camera.position.x, x0, x1), clamp(camera.position.y, y0, y1), clamp(camera.position.z, z0, z1));
      }
      camera.updateMatrixWorld(true);
    }
    worst = Math.max(worst, castOverflow(camera, s, scale));
  }
  return worst;
}
function prepareShots() {
  SHOTS.forEach((s, i) => {
    let fov = s.fov, back = 0, scale = 1;
    for (let k = 0; k < 80; k++) {
      const over = tryFix(s, fov, back, scale);
      if (over <= 0.94) break;
      if (fov < 86) fov = Math.min(86, fov + 2);
      else if (back < 0.6) back += 0.08;
      else scale = Math.max(0.72, scale * 0.94 / over);
    }
    fix[i] = { fov, back, scale };
  });
  camera.fov = 70; camera.updateProjectionMatrix();
}
prepareShots();

function applyFixed(shot) {
  const f = fix[shot.idx !== undefined ? shot.idx : SHOTS.indexOf(shot)];
  if (!f) return;
  castScale = f.scale;
  if (camera.fov !== f.fov) { camera.fov = f.fov; camera.updateProjectionMatrix(); }
  if (f.back) {
    frFwd.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    camera.position.addScaledVector(frFwd, -f.back);
    if (shot.bounds) {
      const [x0, x1, y0, y1, z0, z1] = shot.bounds;
      camera.position.set(clamp(camera.position.x, x0, x1), clamp(camera.position.y, y0, y1), clamp(camera.position.z, z0, z1));
    }
    camera.updateMatrixWorld(true);
  }
}

// ---------- Ricks-Clips style word-synced captions (Montserrat Black 900, 88 px) ----------
function findCaption(f) {
  let lo = 0, hi = CAPS.length - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (f < CAPS[m].start) hi = m - 1;
    else if (f >= CAPS[m].end) lo = m + 1;
    else return CAPS[m];
  }
  return null;
}
const CAP_SIZE = 88;
const CAP_STROKE = CAP_SIZE * 0.17;
const CAP_FONT = `900 ${CAP_SIZE}px Montserrat, "Arial Black", sans-serif`;
function drawCaption(f) {
  const cap = findCaption(f);
  if (!cap) return;
  const sec = f / FPS;
  const tokens0 = cap.text.split(' ');
  if (tokens0.length !== cap.wi.length) return;
  const maxW = W * 0.90;
  outG.font = CAP_FONT;
  const tokObjs = tokens0.map((t, i) => ({ t, wi: cap.wi[i] }));
  const lines = [[]];
  for (const tok of tokObjs) {
    const line = lines[lines.length - 1];
    const trial = line.concat(tok);
    const txt = trial.map(t => t.t).join(' ');
    if (line.length && outG.measureText(txt).width > maxW) lines.push([tok]);
    else lines[lines.length - 1] = trial;
  }
  const lineW = (line) => outG.measureText(line.map(x => x.t).join(' ')).width;
  const fit = Math.min(1, maxW / Math.max(...lines.map(lineW)));
  outG.save();
  outG.globalAlpha = 1;
  outG.shadowColor = 'rgba(0,0,0,0)'; outG.shadowBlur = 0;
  outG.shadowOffsetX = 0; outG.shadowOffsetY = 0;
  outG.translate(W / 2, 1595);
  outG.scale(fit, fit);
  outG.textAlign = 'left'; outG.textBaseline = 'middle';
  outG.lineJoin = 'round'; outG.miterLimit = 2;
  const step = CAP_SIZE * 1.18;
  const y0 = -(lines.length - 1) * step * 0.5;
  outG.lineWidth = CAP_STROKE;
  outG.strokeStyle = '#0e0c0a';
  lines.forEach((line, li) => {
    const yy = y0 + li * step;
    const widths = line.map(x => outG.measureText(x.t).width);
    const gap = outG.measureText(' ').width;
    let x = -(widths.reduce((a, b) => a + b, 0) + gap * (line.length - 1)) / 2;
    line.forEach((tok, ti) => {
      const w = WORDS[tok.wi];
      const active = sec >= w.s && sec <= w.e + 0.02;
      outG.strokeText(tok.t, x, yy);
      outG.fillStyle = active ? '#ffd76a' : '#fffdf6';
      outG.fillText(tok.t, x, yy);
      x += widths[ti] + gap;
    });
  });
  outG.restore();
}

// ---------- deterministic geometry + script + camera audit ----------
const BOX3 = new THREE.Box3(), BOX4 = new THREE.Box3();
const solidsCache = new Map();
function collectSolids(setGroup) {
  const solids = [];
  const isActorOrProp = (o) => { for (let p = o; p; p = p.parent) if (p.userData?.isActor || p.userData?.isProp) return true; return false; };
  setGroup.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.visible || isActorOrProp(o)) return;
    const m = o.material;
    if (!m || m.transparent) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    if (o.isInstancedMesh) {
      const im = new THREE.Matrix4(), ib = new THREE.Box3();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, im);
        ib.copy(o.geometry.boundingBox).applyMatrix4(im).applyMatrix4(o.matrixWorld);
        if (ib.max.y <= 0.04) continue;
        if (ib.max.y - ib.min.y > 20 || ib.max.x - ib.min.x > 30) continue;
        solids.push({ b: ib.clone(), c: ib.getCenter(new THREE.Vector3()), s: ib.getSize(new THREE.Vector3()) });
      }
      return;
    }
    BOX3.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    if (BOX3.max.y <= 0.04) return;
    if (BOX3.max.y - BOX3.min.y > 20 || BOX3.max.x - BOX3.min.x > 30) return;
    solids.push({ b: BOX3.clone(), c: BOX3.getCenter(new THREE.Vector3()), s: BOX3.getSize(new THREE.Vector3()) });
  });
  return solids;
}
function audit(shot, sec, f) {
  const issues = [];
  const camPos = camera.position;
  if (shot.bounds) {
    const [x0, x1, y0, y1, z0, z1] = shot.bounds;
    if (camPos.x < x0 - 0.01 || camPos.x > x1 + 0.01 || camPos.y < y0 - 0.01 ||
        camPos.y > y1 + 0.01 || camPos.z < z0 - 0.01 || camPos.z > z1 + 0.01)
      issues.push(`camera-out-of-env ${shot.set} ${camPos.toArray().map(v => v.toFixed(2)).join(',')}`);
  }
  // Camera continuity: never teleport or reframe inside a plan; cuts only at boundaries.
  if (f > shot.s && f < TOTAL) {
    const prev = rig.shotFor(f - 1);
    if (prev === shot) {
      rig.apply(f - 1); applyFixed(prev);
      const d = camPos.distanceTo(camera.position);
      rig.apply(f); applyFixed(shot);
      if (d > 0.08) issues.push(`camera-jump ${d.toFixed(3)}`);
    }
  }
  const key = shot.idx !== undefined ? shot.idx : SHOTS.indexOf(shot);
  let solids = solidsCache.get(key);
  if (shot.cast.length && !solids) {
    const setGroup = sets[shot.set].group;
    setGroup.updateMatrixWorld(true);
    solids = collectSolids(setGroup);
    solidsCache.set(key, solids);
  }
  solids = solids || [];
  for (const c of shot.cast) {
    const g = pool.get(c.who);
    if (!g || !g.visible) continue;
    const wp = g.getWorldPosition(new THREE.Vector3());
    const want = Math.atan2(camPos.x - wp.x, camPos.z - wp.z);
    if (Math.abs(((g.rotation.y - want + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > 0.02)
      issues.push(`yaw ${c.who}`);
    const bad = [];
    const walk = (o) => { if (o.userData?.isProp) return;
      if (o.isMesh && o.geometry !== ACTOR_PLANE_GEO && o.geometry !== SHADOW_GEO) bad.push(o.geometry.type);
      o.children.forEach(walk); };
    walk(g);
    if (bad.length) issues.push(`3d-actor-part ${c.who} ${bad.join(',')}`);
    const d = camPos.distanceTo(wp);
    if (d < 1.2 || d > 8.5) issues.push(`camera-dist ${c.who} ${d.toFixed(2)}`);
    const rightX = Math.cos(want), rightZ = -Math.sin(want);
    const hx = Math.abs(rightX) * VIS_HALF_W * castScale, hz = Math.abs(rightZ) * VIS_HALF_W * castScale;
    BOX4.set(
      new THREE.Vector3(wp.x - hx, wp.y + VIS_BOT * castScale, wp.z - hz),
      new THREE.Vector3(wp.x + hx, wp.y + VIS_TOP * castScale, wp.z + hz),
    );
    for (const { b, c: sc, s: ss } of solids) {
      const ix = Math.min(BOX4.max.x, b.max.x) - Math.max(BOX4.min.x, b.min.x);
      const iy = Math.min(BOX4.max.y, b.max.y) - Math.max(BOX4.min.y, b.min.y);
      const iz = Math.min(BOX4.max.z, b.max.z) - Math.max(BOX4.min.z, b.min.z);
      if (ix > 0.14 && iy > 0.32 && iz > 0.08) {
        issues.push(`actor-in-solid ${c.who} ${shot.set} solid@${sc.toArray().map(v => v.toFixed(2))} size${ss.toArray().map(v => v.toFixed(2))} actor@${wp.toArray().map(v => v.toFixed(2))}`);
        break;
      }
    }
    for (const [dx, dy] of [[-VIS_HALF_W, VIS_BOT], [VIS_HALF_W, VIS_BOT], [-VIS_HALF_W, VIS_TOP], [VIS_HALF_W, VIS_TOP]]) {
      tmpCorner.set(dx, dy, 0);
      g.localToWorld(tmpCorner).project(camera);
      if (Math.abs(tmpCorner.x) > 0.92 || Math.abs(tmpCorner.y) > 0.95)
        issues.push(`sprite-cropped ${c.who} ${tmpCorner.x.toFixed(2)},${tmpCorner.y.toFixed(2)}`);
    }
  }
  // Script fidelity: black flag only visible after the hoist beat («На его месте поднимался чёрный»).
  if (sec < 35.75 && shot.set === 'mastClose' && mc.black.visible && sec > 12.5)
    issues.push('black-flag-before-reveal');
  if (sec >= 36.03 && (shot.set === 'mastClose' || shot.set === 'seaWide' ||
      shot.set === 'broadside' || shot.set === 'shipApproach')) {
    const black = shot.set === 'mastClose' ? mc.black.visible : sets[shot.set].pirate.flagMain.visible;
    if (!black) issues.push('black-flag-missing-after-reveal');
  }
  // Final beat: fallen trade flag on deck AND black flag aloft.
  if (sec >= 61.0 && shot.set === 'mastClose' && (!mc.fallen.visible || !mc.black.visible))
    issues.push('final-flag-state-wrong');
  return issues;
}

let frameNo = 0;
function drawFrame(f, skipRender = false) {
  frameNo = Math.max(0, Math.min(TOTAL - 1, Math.round(f)));
  const sec = frameNo / FPS;
  const { s } = rig.apply(frameNo);
  applyFixed(s);
  showOnly(s.set);
  applyLight(s.light || 'dawn', s.look, s.shadowExtent);
  sets[s.set].update(sec, s);
  updateFlags(s, sec);
  placeActors(s, sec, frameNo, camera.position);
  if (!skipRender) {
    renderer.setRenderTarget(null);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
    outG.clearRect(0, 0, W, H);
    outG.drawImage(glCanvas, 0, 0, W, H);
    drawCaption(frameNo);
  }
  return frameNo;
}
window.renderFrame = async function (f) { return drawFrame(f); };
window.TOTAL_FRAMES = TOTAL;
window.__AUDIT__ = (f) => {
  const sec = f / FPS;
  const s = rig.shotFor(f);
  const r = drawFrame(f, true);
  return { shot: s.set, plan: s.idx, frame: r, sec, issues: audit(s, sec, f) };
};
window.__DBG__ = { scene, renderer, camera, sets, CAPS, WORDS, SHOTS, rig, fix,
  CAP_SIZE, CAP_STROKE,
  capFits: () => {
    outG.font = CAP_FONT;
    return CAPS.map(c => {
      const maxW = W * 0.90, lines = [[]];
      for (let i = 0; i < c.wi.length; i++) {
        const line = lines[lines.length - 1], trial = line.concat(c.text.split(' ')[i]);
        if (line.length && outG.measureText(trial.join(' ')).width > maxW) lines.push([trial[trial.length - 1]]);
        else lines[lines.length - 1] = trial;
      }
      return { text: c.text, lines: lines.length, fit: Math.min(1, maxW / Math.max(...lines.map(l => outG.measureText(l.join(' ')).width))) };
    });
  },
  fontLoaded: () => document.fonts.check(`900 ${CAP_SIZE}px Montserrat`, 'Пираты поднимали торговый флаг') };
Promise.all([
  document.fonts.load(`900 ${CAP_SIZE}px Montserrat`, 'Пираты поднимали торговый флаг чёрный череп ёж'),
  document.fonts.ready,
]).then(() => { window.__READY__ = true; });
