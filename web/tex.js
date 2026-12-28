// Real photographed CC0 PBR texture sets (Poly Haven, via the ricksclips-style-shorts starter assets).
// Top-level await preloads every albedo/normal/roughness image BEFORE the world is built, so the
// rest of the app stays synchronous. Albedos are normalised (gamma + mean luminance) so material
// tints behave predictably, and every map is cached once.
import * as THREE from './lib/three.module.js';

const SETS = ['weathered_planks', 'old_planks_02', 'wood_floor_deck', 'rough_linen', 'weathered_brown_planks',
  'brown_planks_03', 'rusty_metal_02', 'rock_face_03', 'cliff_side', 'blue_painted_planks', 'wood_table_001',
  'wood_planks_dirt', 'wooden_planks', 'low_tide_rocks'];

const load = (src) => new Promise((res, rej) => {
  const im = new Image();
  im.onload = () => res(im);
  im.onerror = () => rej(new Error('texture load failed: ' + src));
  im.src = src;
});

const raw = {};
await Promise.all(SETS.flatMap(s => ['col', 'nor', 'rough'].map(async k => {
  raw[`${s}_${k}`] = await load(`tex/${s}_${k}_1k.jpg`);
})));

// Normalise albedo: lift mid-tones (gamma 0.78) and scale mean luminance to ~168/255.
const colCache = new Map();
function normCol(set) {
  if (colCache.has(set)) return colCache.get(set);
  const im = raw[`${set}_col`];
  const S = 1024;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0, S, S);
  const id = g.getImageData(0, 0, S, S); const d = id.data;
  let sum = 0, n = 0;
  for (let i = 0; i < d.length; i += 4 * 37) { sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; n++; }
  const mean = sum / n;
  const gain = Math.pow(168 / mean, 1.0);
  const DESAT = { rough_linen: 0.92, blue_painted_planks: 0.25 };
  const ds = DESAT[set] || 0;
  for (let i = 0; i < d.length; i += 4) {
    let r = Math.min(255, 255 * Math.pow(d[i] / 255, 0.82) * gain);
    let g2 = Math.min(255, 255 * Math.pow(d[i + 1] / 255, 0.82) * gain);
    let b = Math.min(255, 255 * Math.pow(d[i + 2] / 255, 0.82) * gain);
    if (ds) { const l = r * 0.3 + g2 * 0.59 + b * 0.11; r += (l - r) * ds; g2 += (l - g2) * ds; b += (l - b) * ds; }
    d[i] = r; d[i + 1] = g2; d[i + 2] = b;
  }
  g.putImageData(id, 0, 0);
  colCache.set(set, c);
  return c;
}

const tc = new Map();
function tex(set, kind, rx, ry, srgb) {
  const key = `${set}_${kind}_${rx}_${ry}`;
  if (tc.has(key)) return tc.get(key);
  let t;
  if (kind === 'col') t = new THREE.CanvasTexture(normCol(set));
  else { t = new THREE.Texture(raw[`${set}_${kind}`]); t.needsUpdate = true; }
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  tc.set(key, t);
  return t;
}

// Photographed PBR material. `tint` is an sRGB hex multiplied over the normalised albedo;
// `gain` scales the tint in linear space (allows colours brighter than #ffffff would allow).
export function imgMat(set, opt = {}) {
  const { tint = '#ffffff', gain = 1, metalness = 0, roughness = 1, side = THREE.FrontSide,
    rx = 1, ry = 1, normalScale = 1.0, rot = 0 } = opt;
  const map = tex(set, 'col', rx, ry, true), normalMap = tex(set, 'nor', rx, ry, false),
    roughnessMap = tex(set, 'rough', rx, ry, false);
  if (rot) for (const t of [map, normalMap, roughnessMap]) { t.center.set(0.5, 0.5); t.rotation = rot; }
  const m = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, metalness, roughness, side });
  m.color.set(tint).multiplyScalar(gain);
  m.normalScale.set(normalScale, normalScale);
  return m;
}

// Photo PBR set whose albedo is multiplied by a painted detail layer (seams, reef bands, stains).
export function imgMatDetail(set, detailCanvas, opt = {}) {
  const { tint = '#ffffff', gain = 1, side = THREE.DoubleSide, normalScale = 1.0 } = opt;
  const base = normCol(set);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const g = c.getContext('2d');
  g.drawImage(base, 0, 0, 1024, 1024);
  g.globalCompositeOperation = 'multiply';
  g.drawImage(detailCanvas, 0, 0, 1024, 1024);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map, normalMap: tex(set, 'nor', 1, 1, false),
    roughnessMap: tex(set, 'rough', 1, 1, false), roughness: 1, metalness: 0, side });
  m.color.set(tint).multiplyScalar(gain);
  m.normalScale.set(normalScale, normalScale);
  return m;
}

export { SETS };
