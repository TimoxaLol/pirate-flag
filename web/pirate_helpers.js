// Geometry helpers for «Пираты и флаги» — all wood/iron/rope/canvas use detailed PBR maps.
import * as THREE from './lib/three.module.js';
import { PM } from './pirate_materials.js';
import { rng } from './pirate_base.js';

export const MB = {
  wood: PM.mast,
  woodDark: PM.hull,
  deck: PM.deck,
  iron: PM.iron,
  canvas: PM.sail,
  brass: PM.brass,
  stone: PM.stone,
  rope: PM.rope,
  dark: PM.dark,
  leather: PM.leather,
  red: PM.red,
  blue: PM.blue,
  cream: PM.cream,
  copper: PM.copper,
};

export const grp = (...ch) => { const g = new THREE.Group(); ch.forEach(c => c && g.add(c)); return g; };
export const place = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o;
};
export const box = (w, h, d, m = MB.wood, bevel = 0) => {
  if (bevel > 0) {
    const s = new THREE.Shape(), r = Math.min(bevel, w * 0.4, h * 0.4), hw = w / 2, hh = h / 2;
    s.moveTo(-hw + r, -hh); s.lineTo(hw - r, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r); s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r); s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    const dIn = Math.max(0.002, d - 2 * bevel);
    const g = new THREE.ExtrudeGeometry(s, { depth: dIn, bevelEnabled: true, bevelThickness: bevel,
      bevelSize: bevel * 0.55, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, -dIn / 2); g.computeVertexNormals();
    const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o;
  }
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const cyl = (rt, rb, h, s = 24, m = MB.iron, open = false) => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s, 1, open), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const sph = (r, w = 24, h = 16, m = MB.canvas) => {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const torus = (r, tube, m = MB.iron, radial = 12, tubular = 36) => {
  const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, radial, tubular), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const pipe = (pts, r = 0.02, m = MB.iron, seg = 8) => {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const o = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(10, pts.length * 5), r, seg, false), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const cone = (r, h, s = 24, m = MB.iron, open = false) => {
  const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, s, 1, open), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
export const plane = (w, h, m, segX = 1, segY = 1) => {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h, segX, segY), m);
  o.castShadow = true; o.receiveShadow = true; return o;
};
// Rope coil (stacked torus rings) — large detail prop on deck.
export function mkRopeCoil(r = 0.30, turns = 4) {
  const g = grp();
  for (let i = 0; i < turns; i++) {
    g.add(place(torus(r - i * 0.035, 0.022, MB.rope, 8, 24), 0, 0.022 + i * 0.040, 0, Math.PI / 2, 0, 0));
  }
  return g;
}
// Wooden barrel with iron hoops and stave seams.
export function mkBarrel(r = 0.26, h = 0.68) {
  const g = grp();
  const prof = [[0.0, 0], [r * 0.88, 0], [r * 0.96, h * 0.14], [r, h * 0.5],
                [r * 0.96, h * 0.86], [r * 0.88, h], [0, h]];
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 20), MB.wood);
  body.castShadow = true; body.receiveShadow = true; g.add(body);
  for (const y of [h * 0.15, h * 0.50, h * 0.85]) {
    const rr = y === h * 0.5 ? r + 0.006 : r * 0.965;
    g.add(place(torus(rr, 0.018, MB.iron, 8, 24), 0, y, 0, Math.PI / 2, 0, 0));
  }
  // stave seams
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    g.add(place(box(0.012, h * 0.96, 0.012, MB.dark), Math.cos(a) * r, h * 0.5, Math.sin(a) * r));
  }
  return g;
}
// Cargo crate with corner battens and diagonal brace.
export function mkCrate(w = 0.58, h = 0.48, d = 0.52) {
  const g = grp();
  g.add(place(box(w, h, d, MB.wood, 0.01), 0, h / 2, 0));
  for (const s of [-1, 1]) {
    g.add(place(box(0.055, h + 0.015, 0.055, MB.woodDark), s * (w / 2 - 0.025), h / 2, d / 2 - 0.025));
    g.add(place(box(0.055, h + 0.015, 0.055, MB.woodDark), s * (w / 2 - 0.025), h / 2, -d / 2 + 0.025));
    g.add(place(box(w + 0.015, 0.06, 0.045, MB.woodDark), 0, h * (0.5 + s * 0.42), d / 2 + 0.01));
  }
  g.add(place(box(w * 0.92, 0.055, 0.035, MB.woodDark), 0, h / 2, d / 2 + 0.012, 0, 0, 0.58));
  return g;
}
// Hanging brass ship lantern with glass panes and warm flame.
export function mkLantern() {
  const g = grp();
  g.add(place(cyl(0.09, 0.11, 0.05, 12, MB.brass), 0, 0.025, 0));
  for (const [x, z] of [[-0.07, -0.07], [0.07, -0.07], [-0.07, 0.07], [0.07, 0.07]]) {
    g.add(place(cyl(0.008, 0.008, 0.26, 6, MB.brass), x, 0.16, z));
  }
  g.add(place(cyl(0.005, 0.005, 0.10, 6, MB.brass), 0, 0.34, 0));
  g.add(place(torus(0.035, 0.007, MB.brass, 8, 16), 0, 0.40, 0));
  const glass = new THREE.MeshStandardMaterial({ color: '#ffdca0', emissive: '#ff9c40', emissiveIntensity: 1.3,
    roughness: 0.25, transparent: true, opacity: 0.82 });
  g.add(place(cyl(0.065, 0.065, 0.22, 10, glass), 0, 0.16, 0));
  g.add(place(cone(0.12, 0.08, 12, MB.brass), 0, 0.30, 0));
  return g;
}
// Cast-iron naval cannon on wooden carriage with wheels.
export function mkCannon(scale = 1) {
  const g = grp();
  const barrel = place(cyl(0.105, 0.155, 0.95, 18, MB.iron), 0, 0.34, 0, Math.PI / 2, 0, 0);
  g.add(barrel);
  g.add(place(torus(0.16, 0.025, MB.iron, 8, 20), 0, 0.34, -0.48));
  g.add(place(torus(0.112, 0.022, MB.iron, 8, 20), 0, 0.34, 0.44));
  g.add(place(sph(0.11, 16, 12, MB.iron), 0, 0.34, -0.49));
  // carriage cheeks + axles + 4 small wooden trucks
  for (const s of [-1, 1]) {
    g.add(place(box(0.08, 0.26, 0.86, MB.woodDark, 0.01), s * 0.16, 0.17, -0.04));
    for (const z of [-0.28, 0.28]) {
      g.add(place(cyl(0.085, 0.085, 0.06, 14, MB.woodDark), s * 0.21, 0.085, z, 0, 0, Math.PI / 2));
      g.add(place(cyl(0.02, 0.02, 0.07, 8, MB.iron), s * 0.21, 0.085, z, 0, 0, Math.PI / 2));
    }
  }
  g.add(place(box(0.40, 0.08, 0.12, MB.woodDark), 0, 0.12, 0.30));
  g.scale.setScalar(scale);
  return g;
}
// Ship's wheel with 8 spokes, hub and twin handles per spoke.
export function mkWheel(r = 0.36) {
  const g = grp();
  g.add(place(torus(r, 0.028, MB.woodDark, 10, 36), 0, 0, 0));
  g.add(place(torus(r * 0.62, 0.020, MB.woodDark, 8, 30), 0, 0, 0));
  g.add(place(cyl(0.075, 0.075, 0.11, 14, MB.brass), 0, 0, 0, Math.PI / 2, 0, 0));
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, L = r + 0.12;
    g.add(place(cyl(0.018, 0.018, L, 8, MB.wood), Math.cos(a) * L / 2, Math.sin(a) * L / 2, 0,
      0, 0, a - Math.PI / 2));
    g.add(place(sph(0.028, 8, 6, MB.wood), Math.cos(a) * (r + 0.10), Math.sin(a) * (r + 0.10), 0));
  }
  return g;
}
