// «Пираты и флаги» v2 — wind-animated cloth: flags, pennants, billowed seamed sails, fallen flag.
// CPU vertex animation on small grids (crisp geometry; no post-processing of any kind).
import * as THREE from './lib/three.module.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export { smooth };

// A flag attached by its hoist edge (x = 0) at the mesh origin, flying along +X, width w, height h.
export function makeFlagCloth(tex, w = 3.6, h = 2.2, opt = {}) {
  const segX = opt.segX || 28, segY = opt.segY || 14;
  const geo = new THREE.PlaneGeometry(w, h, segX, segY);
  geo.translate(w / 2, 0, 0);
  const base = Float32Array.from(geo.attributes.position.array);
  const mat = new THREE.MeshStandardMaterial({
    map: tex, roughness: 0.88, metalness: 0.0, side: THREE.DoubleSide,
    color: opt.color || '#ffffff', envMapIntensity: 0.6,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  const phase = opt.phase || 0, amp0 = opt.amp || 1.0, sag0 = opt.sag === undefined ? 0.5 : opt.sag;
  // opt.ampK, opt.fill (0..1), opt.stiff control wave energy and gravity droop each frame
  function update(t, state = {}) {
    const ampK = state.ampK === undefined ? 1 : state.ampK;
    const fill = state.fill === undefined ? 1 : state.fill;
    const wind = state.wind === undefined ? 1.0 : state.wind;
    const pos = geo.attributes.position.array;
    const amp = amp0 * ampK * wind * (0.25 + 0.75 * fill);
    const droop = sag0 + (1 - fill) * h * 1.15;
    const tt = t * (0.55 + 0.45 * wind);
    for (let j = 0; j <= segY; j++) {
      const v = j / segY - 0.5;                    // -0.5 top .. +0.5 bottom (plane y up)
      for (let i = 0; i <= segX; i++) {
        const k = (j * (segX + 1) + i) * 3;
        const s = i / segX;                         // 0 hoist .. 1 fly
        const env = Math.pow(s, 0.80);
        const w1 = Math.sin(s * 6.6 - tt * 5.4 + v * 3.4 + phase);
        const w2 = Math.sin(s * 12.4 - tt * 8.8 + v * 6.8 + 1.3 + phase * 1.7);
        const w3 = Math.sin(s * 2.8 - tt * 2.5 + phase * 0.6 + v * 1.2);
        const ripple = Math.sin(s * 22.0 - tt * 12.0 + v * 9.0 + phase) * 0.08;
        const z = amp * env * (w1 * 0.52 + w2 * 0.24 + w3 * 0.40 + ripple);
        const flutterY = amp * 0.20 * env * w2;
        const sag = droop * Math.pow(s, 1.45) * (1.0 + 0.10 * Math.sin(tt * 2.3 + s * 5.0));
        pos[k] = base[k] * (1 - 0.05 * s * (1 - 0.5 * fill));
        pos[k + 1] = base[k + 1] - sag + flutterY;
        pos[k + 2] = base[k + 2] + z;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  update(0, {});
  return { mesh, update, geo, mat, w, h };
}

// Long narrow masthead pennant streaming downwind.
export function makePennant(tex, w = 4.2, h = 0.42, opt = {}) {
  const segX = 24, segY = 3;
  const geo = new THREE.PlaneGeometry(w, h, segX, segY);
  geo.translate(w / 2, 0, 0);
  const base = Float32Array.from(geo.attributes.position.array);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide, color: opt.color || '#ffffff' });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.castShadow = false;
  const phase = opt.phase || 0.7;
  function update(t, wind = 1) {
    const pos = geo.attributes.position.array;
    for (let j = 0; j <= segY; j++) {
      const v = j / segY - 0.5;
      for (let i = 0; i <= segX; i++) {
        const k = (j * (segX + 1) + i) * 3, s = i / segX;
        if (i === 0) { pos[k] = base[k]; pos[k + 1] = base[k + 1]; pos[k + 2] = base[k + 2]; continue; }
        const taper = 1 - s * 0.82;
        const env = Math.pow(s, 0.75);
        const wv = Math.sin(s * 7.5 - t * 6.2 * wind + phase) * 0.55 + Math.sin(s * 15.0 - t * 10.5 * wind + 1.1) * 0.22;
        pos[k] = base[k] * 0.94 + wv * 0.10 * wind;
        pos[k + 1] = base[k + 1] * taper * (1 - 0.55 * s) - 0.35 * wind * s * s + env * 0.14 * wind * Math.sin(s * 9 - t * 7 + 0.5);
        pos[k + 2] = base[k + 2] + env * wind * 0.62 * wv;
      }
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  }
  update(0);
  return { mesh, update, geo, mat };
}

// Square sail hanging from a yard: narrower head, billowing belly on the windward side (-Z),
// curved foot (roach) and small leech curl. UVs tile the sailcloth texture at ~2.4 m per tile.
export function makeSail(wTop, wBot, h, opt = {}) {
  const segX = opt.segX || 14, segY = opt.segY || 10;
  const geo = new THREE.PlaneGeometry(wBot, h, segX, segY);
  const uv = geo.attributes.uv;
  const uTiles = (wBot / (opt.tile || 2.6)), vTiles = (h / (opt.tile || 2.6));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uTiles, uv.getY(i) * vTiles);
  const base = Float32Array.from(geo.attributes.position.array);
  const bulge = opt.bulge === undefined ? 0.75 : opt.bulge;
  const roach = opt.roach === undefined ? 0.28 * wBot : opt.roach;
  const phase = opt.phase || 0;
  function shape(t = 0, wind = 1) {
    const pos = geo.attributes.position.array;
    for (let j = 0; j <= segY; j++) {
      const yn = j / segY;                         // 0 foot .. 1 head
      const bellyV = Math.pow(Math.sin(Math.PI * Math.min(1, yn * 0.94 + 0.06)), 0.85);
      for (let i = 0; i <= segX; i++) {
        const k = (j * (segX + 1) + i) * 3;
        const u = i / segX, xn = u * 2 - 1;        // -1..1 across
        let x = base[k] * (wTop / wBot + (1 - wTop / wBot) * (1 - yn));
        // leeches draw in slightly at the foot (classic roach) + horizontal rounding
        const round = 1 - 0.055 * bellyV * xn * xn;
        x *= round;
        let y = base[k + 1];
        // foot rises toward the yard at the clews; top edge straight
        y += roach * (1 - yn) * Math.pow(Math.abs(xn), 1.7) * (wTop / wBot);
        // belly bulge along wind (toward -Z) + horizontal belly + travelling ripple
        const rr = Math.sin(t * 2.2 + phase) * 0.035 + Math.sin(t * 3.7 + phase * 1.7 + yn * 4.0) * 0.02;
        const z = -bulge * wind * (0.25 + 0.75 * bellyV) * (1 - 0.42 * xn * xn)
          - bulge * 0.16 * wind * (1 - yn) * (1 - xn * xn) * Math.cos(t * 2.6 + phase)
          + bulge * 0.05 * wind * (1 - yn * 0.5) * Math.sin(u * 9.0 - t * 3.4 + phase) * (1 - xn * xn);
        pos[k] = x; pos[k + 1] = y; pos[k + 2] = z + rr * bulge * 0.4;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  shape(0);
  return { geo, shape, wTop, wBot, h };
}

// Crumpled fallen flag draped over deck planks (x: 0..w along fly, z: 0..h across hoist).
export function makeFallenFlag(tex, w = 3.4, h = 2.1, seed = 3) {
  const segX = 28, segZ = 18;
  const geo = new THREE.PlaneGeometry(w, h, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(w / 2, 0, h / 2);
  const pos = geo.attributes.position.array;
  const uv = geo.attributes.uv;
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  // jagged perimeter + solid interior: pull border vertices inward irregularly (no alpha fuzz)
  const fold = (x, z) => {
    const u = x / w, v = z / h;
    let y = 0;
    y += 0.055 * Math.sin(u * 7.0 + 0.4) * Math.sin(v * 5.0 + 1.2);
    y += 0.035 * Math.sin(u * 15.0 + v * 9.0);
    // two big soft folds where cloth bunches
    y += 0.085 * Math.exp(-Math.pow((u - 0.42 - 0.1 * Math.sin(v * 4)) * 5.5, 2)) * (0.65 + 0.35 * Math.sin(v * 3.5));
    y += 0.06 * Math.exp(-Math.pow((v - 0.62 - 0.08 * Math.sin(u * 5)) * 7.0, 2));
    // thick rolled hem along the fly edge
    y += 0.045 * Math.exp(-Math.pow((u - 0.97) * 18, 2));
    return y + 0.012;
  };
  for (let j = 0; j <= segZ; j++) for (let i = 0; i <= segX; i++) {
    const k = (j * (segX + 1) + i) * 3;
    let x = pos[k], z = pos[k + 2];
    const ex = Math.min(i, segX - i) / segX, ez = Math.min(j, segZ - j) / segZ;
    // ragged outline: vertices on the border get irregular notches
    const edge = Math.min(i, segX - i, j, segZ - j);
    if (edge === 0) {
      const jig = (rnd() - 0.5) * 0.16;
      x += jig * (Math.abs(x - w / 2) > w * 0.2 ? 1.6 : 0.5) * (i === 0 || i === segX ? 2.0 : 0.6);
      z += (rnd() - 0.5) * (j === 0 || j === segZ ? 0.30 : 0.08);
    }
    pos[k] = x; pos[k + 2] = z;
    pos[k + 1] = fold(x, z) * (edge === 0 ? 0.25 : 1.0);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.93, side: THREE.DoubleSide, color: '#d9d2c2' });
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
