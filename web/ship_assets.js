// High-detail 18th-century sailing ships, animated ocean, flags & sets for «Пираты и флаги».
// Crisp PBR, single shadow-casting sun, no blur/bloom/SSAO/DOF/haze/FXAA.
import * as THREE from './lib/three.module.js';
import { PM, FLAGS, makeFoamTexture } from './pirate_materials.js';
import { MB, grp, place, box, cyl, sph, cone, torus, pipe, plane,
         mkRopeCoil, mkBarrel, mkCrate, mkLantern, mkCannon, mkWheel } from './pirate_helpers.js';
import { rng } from './pirate_base.js';

export const WATER_Y = -1.15;

// ---------- analytic wind-animated cloth flag ----------
export function mkFlag(kind, w = 1.55, h = 0.95, seed = 1) {
  const segX = 18, segY = 10;
  const geo = new THREE.PlaneGeometry(w, h, segX, segY);
  // shift geometry so hoist edge is at x=0, top edge at y=0 (hangs downward)
  geo.translate(w / 2, -h / 2, 0);
  const mat = FLAGS[kind];
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  const base = Float32Array.from(geo.attributes.position.array);
  // stitched hoist rope + brass grommets (detail at close range)
  const g = grp();
  g.add(place(cyl(0.014, 0.014, h + 0.06, 8, MB.rope), 0, -h / 2, 0));
  for (const yy of [-0.06, -h / 2, -h + 0.06]) {
    g.add(place(torus(0.026, 0.008, MB.brass, 6, 12), 0, yy, 0, 0, 0, 0));
  }
  g.add(mesh);
  g.userData = { kind, mesh, base, w, h, seed, geo };
  return g;
}
export function animateFlag(flag, t, strength = 1) {
  const { geo, base, w, h, seed } = flag.userData;
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = base[i * 3], y = base[i * 3 + 1];
    const u = Math.max(0, x / w);
    const ph = t * (5.8 + seed * 0.35) - u * 7.2 + y * 2.4 + seed * 1.7;
    const amp = (0.055 + 0.075 * u) * strength * Math.pow(u, 0.75);
    let z = base[i * 3 + 2] + Math.sin(ph) * amp + Math.sin(ph * 1.9 + 1.3) * amp * 0.28;
    let dy = base[i * 3 + 1] + Math.sin(ph * 0.8) * 0.028 * u;
    let dx = x - Math.pow(u, 2) * 0.055 * (0.5 + 0.5 * Math.cos(ph));
    p.setXYZ(i, dx, dy, z);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
}

// ---------- animated ocean surface (analytic Gerstner-style sum) ----------
const WAVES = [
  { a: 0.13, k: 0.32, w: 1.25, dx: 0.88, dz: 0.47 },
  { a: 0.075, k: 0.58, w: 1.75, dx: -0.42, dz: 0.91 },
  { a: 0.042, k: 1.15, w: 2.45, dx: 0.64, dz: -0.77 },
  { a: 0.022, k: 2.05, w: 3.10, dx: -0.85, dz: -0.52 },
];
export function waveHeight(x, z, t) {
  let y = 0;
  for (const v of WAVES) y += v.a * Math.sin((x * v.dx + z * v.dz) * v.k + t * v.w);
  return y;
}
export function mkOcean(size = 160, seg = 84) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const m = PM.water.clone();
  m.roughness = 0.20; m.metalness = 0.12;
  const mesh = new THREE.Mesh(geo, m);
  mesh.receiveShadow = true;
  const base = Float32Array.from(geo.attributes.position.array);
  mesh.userData = { base, geo };
  return mesh;
}
export function animateOcean(ocean, t) {
  const { base, geo } = ocean.userData;
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = base[i * 3], z = base[i * 3 + 2];
    p.setY(i, WATER_Y + waveHeight(x, z, t));
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
}
// Crisp foam wake trailing behind a ship along its -X direction.
export function mkWake(len = 14, width = 2.8) {
  const tex = makeFoamTexture();
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.62,
    depthWrite: false, side: THREE.DoubleSide });
  const g = grp();
  for (let s of [-1, 1]) {
    const p = plane(len, width * 0.45, m, 1, 1);
    p.rotation.x = -Math.PI / 2; p.rotation.z = s * 0.12;
    p.position.set(-len / 2, 0, s * width * 0.48);
    g.add(p);
  }
  const mid = plane(len * 0.7, width * 0.34, m);
  mid.rotation.x = -Math.PI / 2;
  mid.position.set(-len * 0.35, 0, 0);
  g.add(mid);
  g.userData = { baseY: 0 };
  return g;
}

// ---------- lofted wooden hull (curved bow + stern, plank texture along X) ----------
function hullGeometry(L = 11.4, B = 2.9, D = 1.9) {
  const nx = 26, ny = 10;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nx; i++) {
    const u = i / nx;                 // 0 = stern (-L/2), 1 = bow (+L/2)
    const x = (u - 0.5) * L;
    // beam curve: broad amidships, tapered stern, pointed bow
    const beam = B * (0.36 + 0.64 * Math.sin(Math.PI * Math.pow(u, 0.84))) * (u > 0.82 ? (1 - (u - 0.82) / 0.24) : 1);
    const halfB = Math.max(0.08, beam / 2);
    const sheer = 0.28 * Math.pow(Math.abs(u - 0.5) * 2, 2.2);
    for (let j = 0; j <= ny; j++) {
      const v = j / ny;               // 0 = keel, 1 = gunwale
      const y = -D + v * (D + sheer + 0.58);
      // tumblehome: widest just below deck, narrow towards keel
      const shape = Math.pow(Math.sin(v * Math.PI * 0.60 + 0.12), 0.72);
      const z = halfB * shape;
      for (const s of [-1, 1]) {
        pos.push(x, y, s * z);
        uv.push(u * 4, v * 2);
      }
    }
  }
  const stride = (ny + 1) * 2;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    for (const side of [0, 1]) {
      const a = i * stride + j * 2 + side, b = (i + 1) * stride + j * 2 + side;
      const c = (i + 1) * stride + (j + 1) * 2 + side, d = i * stride + (j + 1) * 2 + side;
      idx.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ---------- complete ship (bow at +X, deck at y=0) ----------
export function mkShip(opts = {}) {
  const {
    L = 11.4, B = 2.9, D = 1.9, dark = false, cannons = 6,
    flagKind = 'trade', mastH = 6.6, pirate = false,
  } = opts;
  const g = grp();
  const r = rng(pirate ? 1775 : 1812);

  // hull shell (double-sided so interior is not hollow-looking from low angles)
  const hullMat = PM.hull.clone(); hullMat.side = THREE.DoubleSide;
  const hull = new THREE.Mesh(hullGeometry(L, B, D), hullMat);
  hull.castShadow = true; hull.receiveShadow = true; g.add(hull);
  // copper sheathing strip below waterline
  const copper = new THREE.Mesh(hullGeometry(L * 0.985, B * 0.995, D * 0.48),
    new THREE.MeshStandardMaterial({ color: '#4b776b', roughness: 0.52, metalness: 0.58, side: THREE.DoubleSide }));
  copper.position.y = -D * 0.52; copper.scale.y = 0.46;
  copper.castShadow = true; copper.receiveShadow = true; g.add(copper);

  // keel & stem / sternpost
  g.add(place(box(L * 0.94, 0.26, 0.22, MB.woodDark), 0, -D - 0.05, 0));
  g.add(place(box(0.22, D + 0.9, 0.24, MB.woodDark), L / 2 - 0.22, -D * 0.40 + 0.3, 0, 0, 0, 0.20));
  g.add(place(box(0.22, D + 0.6, 0.24, MB.woodDark), -L / 2 + 0.18, -D * 0.48 + 0.2, 0, 0, 0, -0.12));

  // horizontal wales (thick rubbing strakes) on both sides
  for (const s of [-1, 1]) for (const [wy, thick] of [[0.10, 0.11], [-0.42, 0.13], [-0.90, 0.10]]) {
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const u = 0.06 + k * 0.075;
      const x = (u - 0.5) * L;
      const beam = B * (0.36 + 0.64 * Math.sin(Math.PI * Math.pow(u, 0.84))) * (u > 0.82 ? (1 - (u - 0.82) / 0.24) : 1);
      const sheer = 0.28 * Math.pow(Math.abs(u - 0.5) * 2, 2.2);
      pts.push([x, wy + sheer * 0.6, s * (beam * 0.49 + 0.02)]);
    }
    g.add(pipe(pts, thick, MB.woodDark, 7));
  }

  // main deck with oak planking and dark caulk seams
  const deck = place(box(L * 0.92, 0.12, B * 0.84, PM.deck), 0, -0.04, 0);
  g.add(deck);
  for (let z = -B * 0.38; z <= B * 0.38; z += 0.34) {
    g.add(place(box(L * 0.90, 0.012, 0.018, MB.dark), 0, 0.024, z));
  }
  // bulwarks / railings following sheer
  for (const s of [-1, 1]) {
    g.add(place(box(L * 0.88, 0.58, 0.12, MB.woodDark), 0, 0.30, s * (B * 0.44)));
    g.add(place(box(L * 0.90, 0.07, 0.18, MB.wood), 0, 0.62, s * (B * 0.44)));
    // balusters & rail stanchions
    for (let x = -L * 0.40; x <= L * 0.40; x += 0.85) {
      g.add(place(box(0.07, 0.58, 0.07, MB.wood), x, 0.31, s * (B * 0.44)));
    }
  }
  // aft quarterdeck + stern transom gallery with windows & lanterns
  g.add(place(box(L * 0.22, 0.52, B * 0.86, MB.woodDark), -L * 0.39, 0.26, 0));
  g.add(place(box(L * 0.22 + 0.04, 0.06, B * 0.90, PM.deck), -L * 0.39, 0.54, 0));
  g.add(place(box(0.14, 1.15, B * 0.88, MB.woodDark), -L * 0.50, 0.05, 0));
  for (const z of [-B * 0.25, 0, B * 0.25]) {
    const glass = new THREE.MeshStandardMaterial({ color: '#2e4552', roughness: 0.18, metalness: 0.30 });
    g.add(place(box(0.04, 0.42, 0.36, glass), -L * 0.50 - 0.06, 0.42, z));
    g.add(place(box(0.06, 0.035, 0.42, MB.brass), -L * 0.50 - 0.07, 0.22, z));
    g.add(place(box(0.06, 0.035, 0.42, MB.brass), -L * 0.50 - 0.07, 0.64, z));
  }
  g.add(place(mkLantern(), -L * 0.52, 0.96, -B * 0.28, 0, 0, 0.04));
  g.add(place(mkLantern(), -L * 0.52, 0.96,  B * 0.28, 0, 0, -0.04));

  // forecastle + bowsprit + figurehead + anchor
  g.add(place(box(L * 0.14, 0.38, B * 0.76, MB.woodDark), L * 0.42, 0.20, 0));
  g.add(place(cyl(0.10, 0.16, 3.2, 10, MB.mast), L * 0.50 + 1.35, 0.95, 0, 0, 0, -Math.PI / 2 + 0.30));
  g.add(place(sph(0.18, 12, 10, MB.brass), L * 0.50 + 0.16, 0.32, 0));
  g.add(place(box(0.08, 0.72, 0.08, MB.iron), L * 0.42, -0.55, B * 0.44, 0, 0, 0.24));
  g.add(place(torus(0.20, 0.032, MB.iron, 8, 20), L * 0.42 + 0.12, -0.25, B * 0.44, 0, Math.PI / 2, 0));

  // gunports with lids + cannons (fake merchant deck may show fewer)
  for (let i = 0; i < cannons; i++) {
    const x = -L * 0.30 + (i / Math.max(1, cannons - 1)) * L * 0.62;
    for (const s of [-1, 1]) {
      g.add(place(box(0.42, 0.34, 0.06, MB.dark), x, 0.24, s * (B * 0.445)));
      g.add(place(box(0.46, 0.36, 0.04, MB.wood), x, 0.51, s * (B * 0.455), s * 0.95, 0, 0));
      g.add(place(mkCannon(0.62), x, 0.02, s * (B * 0.32), 0, s > 0 ? 0 : Math.PI, 0));
    }
  }

  // ---------- masts, yards, rigging, ratlines, sails, blocks ----------
  const mastXs = [L * 0.24, -L * 0.02, -L * 0.30];
  const mastHeights = [mastH * 0.80, mastH, mastH * 0.72];
  const flags = {};
  const masts = [];
  mastXs.forEach((mx, mi) => {
    const mh = mastHeights[mi];
    const mr = 0.115 - mi * 0.012;
    g.add(place(cyl(mr * 0.62, mr, mh, 12, MB.mast), mx, mh / 2, 0));
    g.add(place(cyl(mr * 0.75, mr * 0.75, 0.22, 10, MB.iron), mx, 0.15, 0));
    // fighting top platform
    g.add(place(cyl(0.48 - mi * 0.06, 0.42 - mi * 0.06, 0.07, 12, MB.woodDark), mx, mh * 0.68, 0));
    // yards (horizontal spars across Z) + furled or set sails
    const yardYs = [mh * 0.46, mh * 0.82];
    yardYs.forEach((yy, yi) => {
      const span = (B * (yi === 0 ? 1.55 : 1.15)) * (1 - mi * 0.12);
      g.add(place(cyl(0.045, 0.065, span, 10, MB.mast), mx, yy, 0, Math.PI / 2, 0, 0));
      // furled sail bundle along yard (detailed canvas with gasket ties)
      const furled = place(cyl(0.13, 0.13, span * 0.90, 12, PM.sail), mx, yy - 0.10, 0, Math.PI / 2, 0, 0);
      g.add(furled);
      for (let k = -3; k <= 3; k++) {
        g.add(place(torus(0.14, 0.012, MB.rope, 6, 14), mx, yy - 0.10, k * span * 0.115, Math.PI / 2, 0, 0));
      }
      // reef lines hanging from yard
      for (let k = -3; k <= 3; k++) {
        const z = k * span * 0.12;
        g.add(pipe([[mx, yy - 0.14, z], [mx + 0.05, yy - 0.36, z * 0.96]], 0.008, MB.rope, 5));
      }
    });
    // shrouds + ratlines (both sides)
    for (const s of [-1, 1]) {
      const baseZ = s * (B * 0.42), topY = mh * 0.68, topZ = s * 0.36;
      for (let k = 0; k < 4; k++) {
        g.add(pipe([[mx - 0.35 + k * 0.22, 0.55, baseZ], [mx - 0.12 + k * 0.08, topY, topZ]], 0.011, MB.rope, 5));
      }
      for (let h = 0.9; h < topY - 0.1; h += 0.28) {
        const f = (h - 0.55) / (topY - 0.55);
        const z = baseZ + (topZ - baseZ) * f;
        g.add(place(cyl(0.006, 0.006, 0.62, 5, MB.rope), mx - 0.22 + f * 0.12, h, z, 0, 0, Math.PI / 2));
      }
    }
    // stay from masthead to bowsprit / next mast
    if (mi < 2) {
      g.add(pipe([[mx, mh * 0.95, 0], [mastXs[mi + 1], mastHeights[mi + 1] * 0.62, 0]], 0.012, MB.rope, 5));
    } else {
      g.add(pipe([[mx, mh * 0.92, 0], [L * 0.50 + 2.4, 1.35, 0]], 0.012, MB.rope, 5));
    }
    // pulley block at masthead + halyard down to deck
    g.add(place(box(0.10, 0.22, 0.08, MB.woodDark, 0.015), mx + 0.10, mh * 0.92, 0));
    g.add(pipe([[mx + 0.10, mh * 0.92, 0.04], [mx + 0.24, 0.40, 0.14]], 0.011, MB.rope, 5));
    masts.push({ x: mx, h: mh });
    flags[mi] = { x: mx, h: mh };
  });

  // main mast flag cloth + secondary flags
  const flagMain = mkFlag(flagKind, 1.65, 1.00, pirate ? 3 : 1);
  flagMain.position.set(mastXs[1] + 0.075, mastHeights[1] * 0.94, 0);
  g.add(flagMain);
  const flagFore = mkFlag(pirate ? 'trade' : 'fish', 1.05, 0.64, 7);
  flagFore.position.set(mastXs[0] + 0.06, mastHeights[0] * 0.91, 0);
  g.add(flagFore);
  const pennant = mkFlag('distress', 0.72, 0.30, 11);
  pennant.position.set(mastXs[2] + 0.05, mastHeights[2] * 0.96, 0);
  g.add(pennant);

  // ---------- deck details (barrels, crates, rope coils, wheel, capstan, hatches) ----------
  for (const [x, z, s] of [[-2.2, 0.75, 1], [-1.55, 0.85, 0.92], [1.45, -0.80, 1], [2.15, -0.65, 0.88]]) {
    g.add(place(mkBarrel(0.24, 0.62), x, 0.02, z, 0, r() * 2, 0));
  }
  for (const [x, z, ry] of [[-2.75, -0.75, 0.18], [2.65, 0.72, -0.22]]) {
    g.add(place(mkCrate(0.58, 0.46, 0.50), x, 0.02, z, 0, ry, 0));
  }
  for (const [x, z] of [[-0.65, 0.95], [1.85, 0.88], [-3.15, 0.35]]) {
    g.add(place(mkRopeCoil(0.26, 3), x, 0.03, z));
  }
  // ship's wheel + binnacle on quarterdeck
  g.add(place(mkWheel(0.34), -L * 0.43, 0.92, 0, 0, Math.PI / 2, 0));
  g.add(place(box(0.20, 0.54, 0.26, MB.woodDark, 0.02), -L * 0.43, 0.81, 0));
  g.add(place(box(0.26, 0.16, 0.32, MB.brass, 0.02), -L * 0.43, 1.12, 0));
  // cargo hatch with grating
  g.add(place(box(1.35, 0.12, 1.10, MB.woodDark, 0.015), 0.65, 0.07, 0));
  for (let k = -4; k <= 4; k++) {
    g.add(place(box(0.04, 0.03, 1.02, MB.wood), 0.65 + k * 0.14, 0.14, 0));
    g.add(place(box(1.28, 0.03, 0.04, MB.wood), 0.65, 0.15, k * 0.14));
  }
  // capstan
  g.add(place(cyl(0.20, 0.26, 0.60, 12, MB.woodDark), 2.0, 0.30, 0));
  g.add(place(cyl(0.28, 0.28, 0.09, 12, MB.wood), 2.0, 0.62, 0));
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    g.add(place(cyl(0.022, 0.022, 0.52, 6, MB.wood), 2.0 + Math.cos(a) * 0.24, 0.58, Math.sin(a) * 0.24, 0, 0, Math.PI / 2));
  }
  // ship's boat amidships (pirate ship carries a spare boat)
  if (pirate) {
    g.add(place(box(1.6, 0.28, 0.62, MB.wood, 0.10), -0.9, 0.18, 0.05, 0, 0.08, 0));
    g.add(place(box(1.3, 0.06, 0.50, MB.dark), -0.9, 0.29, 0.05, 0, 0.08, 0));
  }
  // hanging lanterns on main mast
  g.add(place(mkLantern(), mastXs[1] - 0.18, 1.85, 0.10));

  const wake = mkWake(L * 1.3, B * 1.1);
  wake.position.y = WATER_Y + 0.06;

  return {
    group: g, wake, flagMain, flagFore, pennant, masts, L, B, flagKind,
    update(t) {
      animateFlag(flagMain, t, 1);
      animateFlag(flagFore, t + 0.4, 0.9);
      animateFlag(pennant, t + 0.9, 0.8);
      // gentle sea heave + roll (smooth continuous, no teleport)
      g.position.y = waveHeight(g.position.x, g.position.z, t) * 0.42;
      g.rotation.z = Math.sin(t * 0.78 + (pirate ? 0.5 : 1.9)) * 0.016;
      g.rotation.x = Math.sin(t * 0.61 + (pirate ? 1.4 : 0.3)) * 0.022;
      wake.position.y = WATER_Y + 0.05 + waveHeight(wake.position.x, wake.position.z, t) * 0.3;
    },
  };
}

// ---------- detailed mast close-up set (halyard, blocks, flags, deck rail, sea) ----------
export function mkMastClose() {
  const g = grp();
  const ocean = mkOcean(90, 44); g.add(ocean);
  // mast section from deck (y=0) to top (y=8.2)
  g.add(place(cyl(0.16, 0.22, 8.4, 16, MB.mast), 0, 4.2, 0));
  // iron mast bands & rope lashing
  for (const y of [0.4, 1.8, 3.6, 5.6, 7.4]) {
    g.add(place(torus(0.19 - y * 0.003, 0.024, MB.iron, 8, 20), 0, y, 0, Math.PI / 2, 0, 0));
    g.add(place(torus(0.21 - y * 0.003, 0.018, MB.rope, 6, 18), 0, y + 0.10, 0, Math.PI / 2, 0, 0));
  }
  // yard + furled sail at y=5.2
  g.add(place(cyl(0.07, 0.10, 4.6, 12, MB.mast), 0, 5.35, 0, Math.PI / 2, 0, 0));
  g.add(place(cyl(0.16, 0.16, 4.1, 12, PM.sail), 0, 5.18, 0, Math.PI / 2, 0, 0));
  for (let k = -3; k <= 3; k++) g.add(place(torus(0.17, 0.014, MB.rope, 6, 14), 0, 5.18, k * 0.52, Math.PI / 2, 0, 0));
  // double pulley block at y=7.2 + two halyard ropes running down to deck cleat
  g.add(place(box(0.16, 0.34, 0.12, MB.woodDark, 0.02), 0.22, 7.20, 0.04));
  for (const yy of [7.10, 7.30]) g.add(place(cyl(0.055, 0.055, 0.14, 10, MB.brass), 0.22, yy, 0.04, 0, 0, Math.PI / 2));
  g.add(pipe([[0.25, 7.35, 0.08], [0.42, 5.0, 0.12], [0.48, 1.60, 0.16], [0.34, 0.50, 0.20]], 0.018, MB.rope, 7));
  g.add(pipe([[0.18, 7.35, -0.02], [0.16, 4.5, -0.04], [0.22, 0.55, -0.06]], 0.015, MB.rope, 7));
  // wooden cleat with rope turns at deck level
  g.add(place(box(0.36, 0.08, 0.10, MB.woodDark, 0.015), 0.35, 0.42, 0.18, 0, 0, 0.12));
  for (let k = 0; k < 4; k++) g.add(place(torus(0.05, 0.012, MB.rope, 6, 12), 0.35 + k * 0.03, 0.45, 0.18, 0, 0, 0));
  // deck below with rail, barrels and rope coils
  g.add(place(box(5.4, 0.14, 4.0, PM.deck), 0, -0.06, 0));
  for (let z = -1.8; z <= 1.8; z += 0.34) g.add(place(box(5.3, 0.012, 0.018, MB.dark), 0, 0.025, z));
  g.add(place(box(5.4, 0.62, 0.12, MB.woodDark), 0, 0.32, -1.95));
  g.add(place(box(5.4, 0.08, 0.18, MB.wood), 0, 0.65, -1.95));
  // Props kept on the flanks so the central deck stage stays clear for the 2D cast.
  g.add(place(mkBarrel(0.26, 0.68), -2.10, 0.02, -1.10));
  g.add(place(mkRopeCoil(0.30, 4), 2.05, 0.02, -1.15));
  g.add(place(mkCrate(0.60, 0.48, 0.52), -2.15, 0.02, 1.35, 0, 0.22, 0));
  g.add(place(mkBarrel(0.24, 0.62), 2.10, 0.02, 1.30, 0, 0.6, 0));
  // two flags on the halyard: trade (starts high) and black (starts furled at deck)
  const trade = mkFlag('trade', 1.75, 1.08, 2);
  trade.position.set(0.28, 7.05, 0.10);
  g.add(trade);
  const black = mkFlag('black', 1.95, 1.20, 5);
  black.position.set(0.28, 0.60, 0.10);
  black.visible = false;
  g.add(black);
  // crumpled trade flag lying on deck (visible in final shot)
  const fallen = mkFlag('trade', 1.6, 1.0, 9);
  fallen.rotation.set(-Math.PI / 2 + 0.06, 0, 0.35);
  fallen.position.set(0.55, 0.06, 0.68);
  fallen.visible = false;
  g.add(fallen);
  return {
    group: g, ocean, trade, black, fallen,
    update(t) {
      animateOcean(ocean, t);
      animateFlag(trade, t, 1);
      animateFlag(black, t + 0.3, 1.1);
      animateFlag(fallen, t * 0.2 + 1, 0.12);
    },
  };
}

// ---------- captain's cabin desk (flag-code document, compass, sextant, lantern) ----------
export function mkCaptainDesk() {
  const g = grp();
  // wood cabin walls with wainscoting + porthole showing sea/sky
  g.add(place(box(8, 5, 0.20, MB.woodDark), 0, 2.4, -2.6));
  g.add(place(box(8, 0.18, 5, PM.deck), 0, -0.05, 0));
  for (let x = -3.6; x <= 3.6; x += 0.72) g.add(place(box(0.06, 5, 0.04, MB.dark), x, 2.4, -2.48));
  // porthole with brass ring and bright sea view
  const port = place(torus(0.62, 0.09, MB.brass, 10, 28), 2.1, 2.55, -2.46);
  g.add(port);
  const glass = new THREE.MeshStandardMaterial({ color: '#89b3c8', emissive: '#4a7c9a', emissiveIntensity: 0.55,
    roughness: 0.22, metalness: 0.10 });
  g.add(place(cyl(0.59, 0.59, 0.02, 24, glass), 2.1, 2.55, -2.50, Math.PI / 2, 0, 0));
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    g.add(place(cyl(0.025, 0.025, 0.04, 8, MB.brass), 2.1 + Math.cos(a) * 0.68, 2.55 + Math.sin(a) * 0.68, -2.42,
      Math.PI / 2, 0, 0));
  }
  // heavy oak desk
  g.add(place(box(3.6, 0.14, 2.0, PM.deck, 0.02), 0, 0.82, 0));
  for (const x of [-1.6, 1.6]) for (const z of [-0.82, 0.82]) {
    g.add(place(box(0.14, 0.82, 0.14, MB.woodDark), x, 0.41, z));
  }
  g.add(place(box(3.4, 0.45, 0.10, MB.woodDark), 0, 0.56, -0.88));
  // parchment flag-code chart (large, detailed)
  const parch = place(box(1.55, 0.012, 1.30, PM.parch), -0.20, 0.90, 0.02, 0, -0.09, 0);
  g.add(parch);
  // brass compass with glass cover + needle
  g.add(place(cyl(0.26, 0.28, 0.08, 24, MB.brass), 1.15, 0.93, 0.42));
  g.add(place(cyl(0.22, 0.22, 0.02, 24, MB.cream), 1.15, 0.98, 0.42));
  g.add(place(box(0.30, 0.014, 0.028, MB.red), 1.15, 1.00, 0.42, 0, 0.6, 0));
  g.add(place(torus(0.25, 0.018, MB.brass, 8, 24), 1.15, 1.00, 0.42, Math.PI / 2, 0, 0));
  // brass sextant arc + inkwell + quill + wax seal + spyglass
  g.add(place(torus(0.30, 0.022, MB.brass, 8, 20, 0), 1.18, 0.92, -0.52, Math.PI / 2 - 0.35, 0.2, 0));
  g.add(place(cyl(0.08, 0.10, 0.13, 12, MB.dark), -1.35, 0.95, -0.48));
  g.add(place(cyl(0.012, 0.005, 0.48, 6, MB.cream), -1.32, 1.18, -0.48, 0, 0, 0.22));
  g.add(place(cyl(0.09, 0.09, 0.02, 16, MB.red), -0.95, 0.91, 0.60));
  g.add(place(cyl(0.055, 0.075, 0.50, 12, MB.brass), 0.95, 0.96, -0.60, 0, 0.25, Math.PI / 2));
  // warm brass lantern on desk corner
  g.add(place(mkLantern(), -1.45, 0.90, 0.55));
  // rolled extra charts + leather-bound logbook
  g.add(place(cyl(0.07, 0.07, 0.72, 12, PM.parch), -1.25, 0.98, -0.05, 0, 0, Math.PI / 2));
  g.add(place(box(0.62, 0.08, 0.80, MB.leather, 0.01), -1.22, 0.93, 0.30, 0, -0.16, 0));
  return { group: g, parch };
}

// ---------- detailed oak cottage door + stone wall (pizza gag) ----------
export function mkPizzaDoor() {
  const g = grp();
  // cobblestone / stone wall
  g.add(place(box(9, 6, 0.45, PM.stone), 0, 2.4, -0.1));
  // recessed stone arch around oak doorway
  for (const s of [-1, 1]) {
    g.add(place(box(0.55, 3.6, 0.42, PM.stone, 0.04), s * 1.35, 1.8, 0.18));
    g.add(place(box(0.45, 0.35, 0.46, PM.stone, 0.03), s * 1.10, 3.55, 0.18, 0, 0, s * 0.45));
  }
  g.add(place(box(3.2, 0.48, 0.46, PM.stone, 0.04), 0, 3.86, 0.18));
  // dark doorway recess
  g.add(place(box(2.1, 3.2, 0.14, MB.dark), 0, 1.60, 0.10));
  // thick plank oak door (slightly ajar, hinged on left)
  const door = grp();
  door.add(place(box(1.98, 3.08, 0.12, MB.woodDark, 0.02), 0.99, 1.54, 0));
  for (let x = 0.16; x <= 1.84; x += 0.28) door.add(place(box(0.02, 2.98, 0.02, MB.dark), x, 1.54, 0.065));
  for (const y of [0.42, 1.54, 2.68]) door.add(place(box(1.94, 0.16, 0.05, MB.wood), 0.99, y, 0.085));
  // wrought-iron strap hinges + studs
  for (const y of [0.42, 2.68]) {
    door.add(place(box(0.82, 0.08, 0.04, MB.iron), 0.42, y, 0.11));
    for (let k = 0; k < 4; k++) door.add(place(sph(0.025, 8, 6, MB.iron), 0.12 + k * 0.22, y, 0.13));
  }
  // brass knocker + handle
  door.add(place(torus(0.10, 0.024, MB.brass, 8, 18), 1.62, 1.62, 0.13));
  door.add(place(box(0.14, 0.24, 0.04, MB.brass, 0.01), 1.62, 1.80, 0.12));
  door.add(place(sph(0.055, 12, 8, MB.brass), 1.72, 1.30, 0.13));
  door.position.set(-1.0, 0, 0.18);
  door.rotation.y = -0.18;
  g.add(door);
  // warm lantern beside door + stone step + cobbles
  g.add(place(mkLantern(), -1.92, 1.95, 0.35));
  g.add(place(box(3.0, 0.16, 0.85, PM.stone, 0.03), 0, 0.08, 0.42));
  g.add(place(box(8, 0.10, 5.5, PM.stone), 0, -0.03, 2.2));
  for (let i = 0; i < 48; i++) {
    const r = rng(77);
    g.add(place(box(0.35 + r() * 0.35, 0.04, 0.28 + r() * 0.25, PM.stone, 0.015),
      -3.6 + r() * 7.2, 0.03, 0.9 + r() * 3.2, 0, r() * 0.5, 0));
  }
  return { group: g, door };
}

// ---------- distant land / island silhouette (sharp geometry, no haze) ----------
export function mkIsland(w = 16, h = 2.6) {
  const g = grp();
  const r = rng(515);
  const mat = new THREE.MeshStandardMaterial({ color: '#4b5c4a', roughness: 0.98, flatShading: true });
  const rock = new THREE.MeshStandardMaterial({ color: '#6c6658', roughness: 0.96, flatShading: true });
  for (let i = 0; i < 9; i++) {
    const x = (i / 8 - 0.5) * w;
    const hh = h * (0.35 + 0.65 * Math.sin(Math.PI * i / 8) + (r() - 0.5) * 0.25);
    g.add(place(cone(w * 0.12, hh, 6, i % 3 === 0 ? rock : mat), x, hh / 2 - 0.4, (r() - 0.5) * 2.5));
  }
  return g;
}

// ---------- seagulls (small 3D V-wing silhouettes that glide smoothly) ----------
export function mkGulls(n = 5, seed = 31) {
  const g = grp(), r = rng(seed), birds = [];
  const mat = new THREE.MeshStandardMaterial({ color: '#edeae2', roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < n; i++) {
    const b = grp();
    const wing = (s) => place(box(0.34, 0.012, 0.11, mat), s * 0.17, 0, 0, 0, 0, s * 0.12);
    b.add(wing(-1), wing(1), place(sph(0.045, 6, 5, mat), 0, 0, 0));
    const cx = (r() - 0.5) * 14, cy = 3.5 + r() * 4.5, cz = (r() - 0.5) * 10;
    const sp = 0.28 + r() * 0.24, ph = r() * 6.28;
    g.add(place(b, cx, cy, cz));
    birds.push({ b, cx, cy, cz, sp, ph });
  }
  return { group: g, update(t) {
    for (const o of birds) {
      o.b.position.x = o.cx + Math.sin(t * o.sp + o.ph) * 2.4;
      o.b.position.y = o.cy + Math.sin(t * o.sp * 1.6 + o.ph) * 0.35;
      o.b.rotation.y = Math.cos(t * o.sp + o.ph) * 0.9;
      o.b.children[0].rotation.z = -0.12 + Math.sin(t * 5 + o.ph) * 0.22;
      o.b.children[1].rotation.z = 0.12 - Math.sin(t * 5 + o.ph) * 0.22;
    }
  } };
}

// ---------- sun & crisp painted sky dome ----------
export function makeSky(mode = 'dawn') {
  const palettes = {
    dawn:  ['#1c3b66', '#5b7296', '#d79d7c', '#f6cfa1', '#6e8394', '#fff2cc'],
    noon:  ['#1b4e85', '#4d87bb', '#96c4dd', '#d8e8ef', '#6b95a8', '#fffbe4'],
    dusk:  ['#1b274a', '#5e4e6e', '#c47b66', '#efb183', '#4b4a5b', '#ffe1a8'],
    cabin: ['#2c2620', '#3e342b', '#4d4032', '#5c4c39', '#332b22', '#ffdca0'],
  };
  const [top, upper, mid, hor, ground, sun] = palettes[mode] || palettes.dawn;
  const [c, g] = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    return [c, c.getContext('2d')]; })();
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0.00, top); gr.addColorStop(0.24, upper);
  gr.addColorStop(0.43, mid); gr.addColorStop(0.51, hor);
  gr.addColorStop(0.54, ground); gr.addColorStop(1.00, '#1b3548');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  const sx = 720, sy = 225;
  const halo = g.createRadialGradient(sx, sy, 14, sx, sy, 110);
  halo.addColorStop(0, sun); halo.addColorStop(0.22, 'rgba(255,228,178,0.42)');
  halo.addColorStop(1, 'rgba(255,228,178,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(sx, sy, 110, 0, 7); g.fill();
  g.fillStyle = sun; g.beginPath(); g.arc(sx, sy, 20, 0, 7); g.fill();
  // crisp cumulus & cirrus streaks (sharp painted edges, no blur/haze)
  const r = rng(31 + mode.length);
  for (let i = 0; i < 34; i++) {
    const x = r() * 1024, y = 110 + r() * 150, w = 40 + r() * 130, h = 4 + r() * 14;
    g.fillStyle = `rgba(255,244,224,${0.06 + r() * 0.14})`;
    g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 16; i++) {
    const x = r() * 1024, y = 160 + r() * 90;
    g.fillStyle = `rgba(255,248,232,${0.14 + r() * 0.16})`;
    for (let k = 0; k < 5; k++) g.beginPath();
    for (let k = 0; k < 5; k++) {
      g.beginPath(); g.ellipse(x + k * 18, y + Math.sin(k) * 4, 22 + r() * 14, 7 + r() * 5, 0, 0, 7); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
