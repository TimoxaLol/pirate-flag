// «Пираты и флаги» v2 — 2D doodle cast in a rebuilt, high-detail coastal harbour world.
// Rules: strictly 2D billboarded characters; mouth articulates ONLY on a character's own
// voiced line (the narrator is off-screen, so no syllable mouth motion — only emotional
// expressions like laugh/shock); crisp PBR + MSAA (no grain/SSAO/DOF/bloom/haze/FXAA);
// fixed per-plan camera framing solved once, smooth continuous dolly / scripted tilt inside
// a plan, angle/position cuts ONLY at montage boundaries (23 plans in 67.2 s).
// World: one shared exterior harbour (ocean, coast, town, fort, fleet of 10 ships) + the
// captain's cabin and the quay tavern interior sets.
import * as THREE from './lib/three.module.js';
import { PM } from './pirate_materials.js';
import { MB, grp, place, box, cyl, sph, cone, torus } from './pirate_helpers.js';
import { drawCast, blinkAt } from './toon_pirates.js';
import { CAPS } from './captions.js';
import { WORDS } from './words.js';
import { makeRig, clamp } from './cinema.js';
import { SKY, sunDirOf, skyTexture } from './v2_materials.js';
import { makeHarbor } from './v2_harbor.js';
import { makeCabin, makeTavern } from './v2_interiors.js';
import { SHOTS, heroFlagState, FPS, TOTAL } from './v2_shots.js';

const W = 1080, H = 1920; // captions / output canvas; FPS and TOTAL come from v2_shots.js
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
renderer.toneMappingExposure = 1.14;

const scene = new THREE.Scene();
scene.fog = null; // never any haze
const camera = new THREE.PerspectiveCamera(72, W / H, 0.05, 700);

// ONE shadow-casting sun per plan (tight per-plan frustum, static inside a plan) plus an
// unshadowed rim/fill and two warm lamps for cabin & tavern. No post-processing of any kind.
const hemi = new THREE.HemisphereLight('#cfe2f4', '#8a7758', 0.95); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe4b8', 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(QA ? 1024 : 2048, QA ? 1024 : 2048);
sun.shadow.camera.near = 1; sun.shadow.camera.far = 160;
sun.shadow.camera.left = -8; sun.shadow.camera.right = 8;
sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -8;
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.018;
sun.shadow.radius = 1.0;
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#ffd8aa', 0.7); scene.add(rim, rim.target);
const lampA = new THREE.PointLight('#ffb35a', 0, 8, 1.8); scene.add(lampA);
const lampB = new THREE.PointLight('#ffb35a', 0, 9, 1.8); scene.add(lampB);

// ---------- 3D sets: shared harbour world + cabin + tavern ----------
const harbor = makeHarbor();
const cabin = makeCabin();
const tavern = makeTavern();
const sets = {
  harbor: { group: harbor.root },
  cabin: { group: cabin.group },
  tavern: { group: tavern.group },
};
for (const s of Object.values(sets)) scene.add(s.group);
function showOnly(name) { for (const n in sets) sets[n].group.visible = (n === name); }

// small warm equirect "room" environment for the cabin's PBR metals/glass (cached)
let _roomEnv = null;
function roomEnv() {
  if (_roomEnv) return _roomEnv;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0.00, '#33271d'); gr.addColorStop(0.40, '#5c4029'); gr.addColorStop(0.52, '#8a6036');
  gr.addColorStop(0.60, '#523621'); gr.addColorStop(1.00, '#221710');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  // warm glow from the stern windows and lamps around the horizon
  for (const [x, w, col] of [[64, 44, '#ffe9c0'], [196, 36, '#ffdca6'], [322, 36, '#ffe1b0'], [438, 42, '#ffd49a']]) {
    const rg = g.createRadialGradient(x, 118, 2, x, 118, w * 1.8);
    rg.addColorStop(0, col); rg.addColorStop(0.45, 'rgba(255,208,150,0.48)'); rg.addColorStop(1, 'rgba(255,200,140,0)');
    g.fillStyle = rg; g.fillRect(x - w * 2.2, 54, w * 4.4, 128);
  }
  // subtle lamp pools
  for (const x of [116, 260, 396]) {
    const rg = g.createRadialGradient(x, 150, 1, x, 150, 26);
    rg.addColorStop(0, 'rgba(255,220,160,0.95)'); rg.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = rg; g.fillRect(x - 28, 122, 56, 56);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
  _roomEnv = t; return t;
}
const CABIN_BG = new THREE.Color('#17110c');
const EXT_NAMES = new Set(Object.keys(SKY));

// Per-plan lighting: exterior presets take sky, sun and rim straight from SKY so the
// painted sky, water shader and PBR light agree. Cabin is a dark warm interior.
function applyLight(shot) {
  const set = shot.set, preset = shot.light || 'morning';
  const look = shot.look;
  const sc = sun.shadow.camera;
  const ext = shot.shadowExtent || 8;

  if (set === 'cabin') {
    const fx = look[0], fy = 1.0, fz = look[2];
    scene.background = CABIN_BG; scene.environment = roomEnv(); scene.backgroundIntensity = 1.0;
    hemi.color.set('#ffd9b4'); hemi.groundColor.set('#3a281d'); hemi.intensity = 0.46;
    // warm key through the upper-left of the cabin (lights desk, chart, books, woodwork)
    sun.color.set('#ffd2a0'); sun.intensity = 2.35;
    sun.position.set(fx - 5.2, 8.2, fz + 6.4); sun.target.position.set(fx, 0.9, fz); sun.target.updateMatrixWorld();
    // low golden back-fill from the direction of the stern windows (does not cast shadows)
    rim.color.set('#ffc48a'); rim.intensity = 1.25;
    rim.position.set(fx + 2.4, 6.2, fz - 10.0); rim.target.position.set(fx, 1.0, fz - 0.4); rim.target.updateMatrixWorld();
    lampA.color.set('#ffb35a'); lampA.position.set(cabin.lampPos[0], cabin.lampPos[1], cabin.lampPos[2]);
    lampA.intensity = 3.4; lampA.distance = 7; lampA.decay = 1.8;
    lampB.color.set('#ffb35a'); lampB.position.set(1.9, 2.36, -1.2);
    lampB.intensity = 2.2; lampB.distance = 9; lampB.decay = 1.8;
    sun.position.set(fx - 5.2, 8.2, fz + 6.4);
    sc.near = 0.5; sc.far = 40;
  } else {
    const name = EXT_NAMES.has(preset) ? preset : 'morning';
    const p = SKY[name];
    const sd = sunDirOf(p);
    const fx = look[0], fy = set === 'harbor' ? Math.max(1.0, Math.min(3.0, look[1])) : look[1], fz = look[2];
    const tex = skyTexture(name);
    scene.background = tex; scene.environment = tex; scene.backgroundIntensity = 1.0;
    harbor.applySky(name);
    hemi.color.set(p.hemi[0]); hemi.groundColor.set(p.hemi[1]); hemi.intensity = p.hemi[2];
    sun.color.set(p.sunC); sun.intensity = p.sunI;
    sun.position.set(fx + sd.x * 70, fy + sd.y * 70, fz + sd.z * 70);
    sun.target.position.set(fx, fy, fz); sun.target.updateMatrixWorld();
    rim.color.set(p.rim[0]); rim.intensity = p.rim[1];
    const rl = Math.hypot(sd.x, sd.z) || 1;
    rim.position.set(fx - (sd.x / rl) * 60, fy + 34, fz - (sd.z / rl) * 60);
    rim.target.position.set(fx, fy, fz); rim.target.updateMatrixWorld();
    lampA.intensity = 0; lampB.intensity = 0;
    if (set === 'tavern') {
      // warm lantern beside the tavern door
      lampA.color.set('#ffb45c'); lampA.position.set(tavern.lampPos[0], tavern.lampPos[1], tavern.lampPos[2]);
      lampA.intensity = 2.6; lampA.distance = 7; lampA.decay = 1.8;
    }
    sc.near = 1; sc.far = 160;
  }
  sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext;
  sc.updateProjectionMatrix();
}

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
function wordIndex(sec) {
  let lo = 0, hi = WORDS.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (WORDS[m].e < sec) lo = m + 1; else hi = m; }
  return lo;
}
// NO character has a spoken line of their own: the entire script is one off-screen narrator.
// talk is always 0; mouths open only for emotional expressions (laugh / shock / raised ...).
const talkAmount = () => 0;

function resolvePose(p) {
  if (Array.isArray(p)) return { R: p[0] || 'hang', L: p[1] || 'hang' };
  if (typeof p === 'string') return { R: p, L: p };
  if (p && typeof p === 'object') return { R: p.R || 'hang', L: p.L || 'hang' };
  return { R: 'hang', L: 'hang' };
}
function actorState(c, sec, wi, frame, shot) {
  let pose = { R: 'hang', L: 'hang' };
  if (Array.isArray(c.poseKeys) && c.poseKeys.length) {
    let cur = c.poseKeys[0][1];
    for (const [t, v] of c.poseKeys) if (sec >= t) cur = v;
    pose = resolvePose(cur);
  }
  let expr = c.expr || 'neutral';
  if (Array.isArray(c.exprKeys) && c.exprKeys.length) {
    expr = c.exprKeys[0][1];
    for (const [t, e] of c.exprKeys) if (sec >= t) expr = e;
  }
  let prop = c.prop || null, propSide = c.propSide || 'R';
  if (shot && Array.isArray(shot.propKeys)) {
    for (const [t, p] of shot.propKeys) {
      if (sec < t) continue;
      if (p === null) prop = null;
      else if (typeof p === 'string') prop = p;
      else if (typeof p === 'object') {
        if (p.prop !== undefined) prop = p.prop;
        propSide = p.side || p.propSide || propSide;
      }
    }
  }
  return {
    expr, R: pose.R, L: pose.L,
    talk: talkAmount(c.who, sec), // always 0: no character-owned voiced lines
    blink: !!blinkAt(frame, (c.who.charCodeAt(0) + c.who.length) % 17),
    look: c.look || 0, sit: !!c.sit,
    lean: (c.lean || 0) + Math.sin(sec * 1.5 + wi * 0.35) * 0.018,
    tilt: Math.sin(sec * 1.05 + c.who.charCodeAt(0)) * 0.012,
    walk: c.walk ? sec * 4.5 : 0,
    wavePhase: c.wavePhase !== undefined ? c.wavePhase : (c.who.charCodeAt(0) % 7) * 0.4,
    prop, propSide,
  };
}
const PROP_MAKERS = {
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
const tmpV = new THREE.Vector3();
let castScale = 1;

function placeActors(shot, sec, f, camPos) {
  for (const g of pool.values()) { g.visible = false; g.clear(); if (g.parent !== scene) scene.add(g); }
  for (const c of shot.cast) {
    const st = actorState(c, sec, wordIndex(sec), f, shot);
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
    // held props are drawn in 2D on the card itself, gripped inside the hand ink circle
    actor.visible = true;
  }
}

// ---------- hero-flag choreography (from v2_shots.heroFlagState) ----------
const HERO_ANCHOR_Y = harbor.hero.flags.anchor.y; // 19.75 m at the main masthead
function resolveFlagState(sec, shot) {
  const st = heroFlagState(sec);
  if (shot.flagMode === 'black') {
    // P2: the Jolly Roger flies alone at the masthead (illustrative macro before the reveal).
    return {
      ...st, tradeVis: false, blackVis: true, blackY: HERO_ANCHOR_Y, fallenVis: false,
      blackScale: 1, blackYS: 1, blackFill: 1, tradeScale: 1, tradeYS: 1, tradeFill: 1, heroOpts: null,
    };
  }
  return st;
}
let lastSmackFlag = 'fish';
function updateHarbor(sec, s) {
  const st = resolveFlagState(sec, s);
  const T = harbor.hero.flags.trade, B = harbor.hero.flags.black;
  // unfurl trick: the cloth scales out from the hoist until it reaches full size
  T.mesh.scale.set(st.tradeScale, st.tradeYS, 1);
  B.mesh.scale.set(st.blackScale, st.blackYS, 1);
  const wantFlag = s.smackFlag || 'fish';
  if (wantFlag !== lastSmackFlag) { harbor.smack.setFlag(wantFlag); lastSmackFlag = wantFlag; }
  harbor.update(sec, s, st);
  return st;
}

// ---------- shots: fixed lens per plan, framing solved ONCE per plan ----------
for (const s of SHOTS) {
  // Strictly fixed lens within a plan: no per-frame FOV zoom/reframing (cinema.js creep = 0).
  s.zoom = { start: 1, creep: 0 };
  if (!s.shadowExtent) s.shadowExtent = s.set === 'cabin' ? 5.5 : (s.set === 'tavern' ? 6.5 : (s.cam[1] > 4.0 ? 16.0 : 10.0));
}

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
function tryFix(s, fov, back) {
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
    worst = Math.max(worst, castOverflow(camera, s, 1));
  }
  return worst;
}
function prepareShots() {
  SHOTS.forEach((s, i) => {
    // Plans with a scripted tilt/whip (camAt) were framed offline frame-by-frame: never auto-adjust.
    if (typeof s.camAt === 'function' || !s.cast.length) { fix[i] = { fov: s.fov, back: 0, scale: 1 }; return; }
    let fov = s.fov, back = 0;
    for (let k = 0; k < 60; k++) {
      const over = tryFix(s, fov, back);
      if (over <= 1.0) break;
      if (fov < 86) fov = Math.min(86, fov + 2);
      else if (back < 0.6) back = Math.min(0.6, back + 0.08);
      else break;
    }
    fix[i] = { fov, back, scale: 1 };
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
const BOX3 = new THREE.Box3();
const solidsCache = new Map();
function collectSolids(setGroup) {
  const solids = [];
  const isActorOrProp = (o) => { for (let p = o; p; p = p.parent) if (p.userData?.isActor || p.userData?.isProp) return true; return false; };
  setGroup.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.visible || isActorOrProp(o)) return;
    const m = o.material;
    if (!m || (Array.isArray(m) ? m.some(x => x && x.transparent) : m.transparent)) return;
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
  const isTilt = typeof shot.camAt === 'function';
  const lastFrame = f === shot.e - 1;

  // Camera continuity: never teleport or reframe inside a plan; cuts only at boundaries.
  if (f > shot.s && f < TOTAL) {
    const prev = rig.shotFor(f - 1);
    if (prev === shot) {
      rig.apply(f - 1); applyFixed(prev);
      const px = camera.position.x, py = camera.position.y, pz = camera.position.z;
      rig.apply(f); applyFixed(shot);
      const d = Math.hypot(camera.position.x - px, camera.position.y - py, camera.position.z - pz);
      if (d > 0.08) issues.push(`camera-jump ${d.toFixed(3)}`);
    }
  }
  if (shot.bounds) {
    const [x0, x1, y0, y1, z0, z1] = shot.bounds;
    if (camPos.x < x0 - 0.01 || camPos.x > x1 + 0.01 || camPos.y < y0 - 0.01 ||
        camPos.y > y1 + 0.01 || camPos.z < z0 - 0.01 || camPos.z > z1 + 0.01)
      issues.push(`camera-out-of-env ${shot.set} ${camPos.toArray().map(v => v.toFixed(2)).join(',')}`);
  }

  const key = shot.idx !== undefined ? shot.idx : SHOTS.indexOf(shot);
  const interior = shot.set === 'cabin' || shot.set === 'tavern';
  let solids = solidsCache.get(key);
  if (shot.cast.length && interior && !solids) {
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

    // Billboard-plane penetration: flag only solids that cut THROUGH the 2D card plane inside
    // its visible rectangle (a desk in front / chair behind is legitimate staging).
    if (solids.length) {
      const nx = Math.sin(want), nz = Math.cos(want); // plane normal toward camera
      const tx = Math.cos(want), tz = -Math.sin(want); // plane tangent (actor's right)
      const hw = VIS_HALF_W * castScale;
      // Clip the solid's XZ footprint to the thin slab |sgn| <= 0.02 around the card plane and
      // take the actor-tangent (u) range of that intersection: a wide wall behind the actor that
      // only crosses the infinite plane far to the side is not a penetration.
      const EPS = 0.02;
      const strip = (b) => {
        let poly = [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]];
        for (const [sg, lim] of [[1, EPS], [-1, EPS]]) {
          const out = [];
          const f = (p) => sg * ((p[0] - wp.x) * nx + (p[1] - wp.z) * nz) - lim;
          for (let i = 0; i < poly.length; i++) {
            const a = poly[i], b2 = poly[(i + 1) % poly.length];
            const fa = f(a), fb = f(b2);
            if (fa <= 0) out.push(a);
            if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) {
              const t = fa / (fa - fb);
              out.push([a[0] + (b2[0] - a[0]) * t, a[1] + (b2[1] - a[1]) * t]);
            }
          }
          poly = out;
          if (!poly.length) return null;
        }
        let umin = Infinity, umax = -Infinity;
        for (const p of poly) { const u = (p[0] - wp.x) * tx + (p[1] - wp.z) * tz; if (u < umin) umin = u; if (u > umax) umax = u; }
        return [umin, umax];
      };
      for (const { b, c: sc } of solids) {
        const iy = Math.min(wp.y + VIS_TOP * castScale, b.max.y) - Math.max(wp.y + VIS_BOT * castScale, b.min.y);
        if (iy <= 0.28) continue;
        const r = strip(b);
        if (!r) continue;
        if (r[1] > -hw + 0.10 && r[0] < hw - 0.10) {
          issues.push(`actor-in-solid ${c.who} ${shot.set} solid@${sc.toArray().map(v => v.toFixed(2))} actor@${wp.toArray().map(v => v.toFixed(2))}`);
          break;
        }
      }
    }

    // Screen-space framing of the visible doodle box (±0.60 m × 0.02..1.62 m).
    if (lastFrame || !isTilt) {
      const topV = new THREE.Vector3(), tmpC = new THREE.Vector3(), fwd = new THREE.Vector3();
      camera.getWorldDirection(fwd);
      let x0 = Infinity, x1 = -Infinity, topY = Infinity, bottomY = -Infinity, behind = false;
      for (const [dx, dy] of [[-VIS_HALF_W, VIS_BOT], [VIS_HALF_W, VIS_BOT], [-VIS_HALF_W, VIS_TOP], [VIS_HALF_W, VIS_TOP]]) {
        tmpC.set(dx * castScale, dy * castScale, 0);
        g.localToWorld(tmpC);
        if (topV.copy(tmpC).sub(camPos).dot(fwd) < 0.15) behind = true; // card plane passed behind the lens
        tmpC.project(camera);
        const px = (tmpC.x + 1) * 0.5 * W, py = (1 - tmpC.y) * 0.5 * H;
        if (px < x0) x0 = px; if (px > x1) x1 = px;
        if (py < topY) topY = py; if (py > bottomY) bottomY = py;
      }
      const offFrame = behind || bottomY < 0 || topY > H;
      const exitingBottom = bottomY > H - 10;
      if (!offFrame) {
        if (topY < -6 && bottomY > 300) issues.push(`sprite-top-crop ${c.who} top=${topY.toFixed(0)}`);
        if (!exitingBottom && topY < 1320 && bottomY > 0 && (x0 < -6 || x1 > W + 6))
          issues.push(`sprite-x-crop ${c.who} x=${x0.toFixed(0)}..${x1.toFixed(0)}`);
        if (!exitingBottom && bottomY > 1490 && topY < 1470 && bottomY > 0 && topY < H)
          issues.push(`caption-band ${c.who} y=${topY.toFixed(0)}..${bottomY.toFixed(0)}`);
      }
    }
  }

  // Script fidelity for the hero ship's flags (pure heroFlagState choreography).
  if (shot.set === 'harbor') {
    const F = harbor.hero.flags, isBlackShot = shot.flagMode === 'black';
    const tv = F.trade.mesh.visible, bv = F.black.mesh.visible, fv = F.fallen.visible;
    if (!isBlackShot && sec < 36.03 && bv) issues.push('black-flag-before-reveal');
    if (!isBlackShot && sec < 34.4 && !tv) issues.push('trade-flag-missing-before-fall');
    if (sec >= 37.5 && !bv) issues.push('black-flag-missing-after-reveal');
    if (sec >= 40.8 && !fv) issues.push('fallen-flag-missing');
    if (sec >= 35.7 && sec < 36.03 && tv) issues.push('trade-flag-lingering');
  }
  return issues;
}

let _vignette = null;
let frameNo = 0;
function drawFrame(f, skipRender = false) {
  frameNo = Math.max(0, Math.min(TOTAL - 1, Math.round(f)));
  const sec = frameNo / FPS;
  const { s } = rig.apply(frameNo);
  applyFixed(s);
  showOnly(s.set);
  applyLight(s);
  if (s.set === 'harbor') updateHarbor(sec, s);
  placeActors(s, sec, frameNo, camera.position);
  if (!skipRender) {
    renderer.setRenderTarget(null);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
    // Ricks-Clips grade: high saturation, punchy contrast, warm highlights, soft violet vignette.
    outG.save();
    outG.filter = 'saturate(1.26) contrast(1.10) brightness(1.02)';
    outG.drawImage(glCanvas, 0, 0, W, H);
    outG.restore();
    if (!_vignette) {
      const vc = document.createElement('canvas'); vc.width = W; vc.height = H;
      const vg = vc.getContext('2d');
      const gr = vg.createRadialGradient(W * 0.5, H * 0.46, H * 0.28, W * 0.5, H * 0.48, H * 0.72);
      gr.addColorStop(0, 'rgba(12,10,26,0)'); gr.addColorStop(0.62, 'rgba(12,10,26,0)');
      gr.addColorStop(1, 'rgba(12,10,30,0.36)');
      vg.fillStyle = gr; vg.fillRect(0, 0, W, H);
      _vignette = vc;
    }
    outG.drawImage(_vignette, 0, 0, W, H);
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
window.__DBG__ = { scene, renderer, camera, sets, harbor, cabin, tavern, CAPS, WORDS, SHOTS, rig, fix,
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
