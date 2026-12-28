// Doodle cast for «Пираты и флаги» — pirate crew & merchant captains.
// Flat hand-drawn bean-head cards in 900x1000 design space (wide margins for raised arms
// and tricorn hats), soles near y=978. Metric doodle coords use PP = 620 design px/m.
// Mouth articulates ONLY when `talk` is passed from that character's real voiced word timings;
// here the narration is a single off-screen voice, so talk is never passed — mouths move
// only for genuine emotional expressions (laugh, gasp/shock).
export const INK = '#2a1d1a';
export const PP = 620;
const X = (x) => 450 + x * PP;
const Y = (z) => 992 - z * PP;
const R0 = 0.27, W = 0.27, H = 0.36, HIP = 0.4;

// 2D doodle characters: tricorn pirate captain, bandana crew, merchant captains, robber.
export const CAST = {
  pirateCapt:  { shirt: '#2a2629', collar: '#e8d9b8', tie: null, hair: '#2c211a', style: 'short',  hat: 'tricorn',  facial: 'beard',    detail: 'coat' },
  pirateA:     { shirt: '#8f342b', collar: '#e6d8bd', tie: null, hair: '#3b2a1e', style: 'short',  hat: 'bandana',  facial: 'patch',    detail: 'sash' },
  pirateB:     { shirt: '#3d5a6f', collar: '#e6d8bd', tie: null, hair: '#6e421f', style: 'spiky',  hat: 'bandana',  facial: 'beard',    detail: 'sash' },
  merchantCapt:{ shirt: '#3a4b6b', collar: '#f0e2c6', tie: '#9c3430', hair: '#4b3523', style: 'slick', hat: 'bicorne',  facial: 'mustache', detail: 'coatBlue' },
  merchantOf:  { shirt: '#6b5b46', collar: '#e6d8bd', tie: null, hair: '#2c211a', style: 'short',  hat: null,       facial: 'none',     detail: 'vest' },
  fisherman:   { shirt: '#426b74', collar: '#d9c6a2', tie: null, hair: '#8b5025', style: 'short',  hat: 'cap',      facial: 'beard',    detail: 'stripes' },
  robber:      { shirt: '#35353b', collar: '#e6d8bd', tie: null, hair: '#2c211a', style: 'short',  hat: 'mask',     facial: 'mustache', detail: 'sash' },
};

const EXPR = {
  neutral: { eyes: 'oval', brow: [0, 0], mouth: ['flat', 0] },
  smile:   { eyes: 'oval', brow: [-0.15, 0], mouth: ['grin', 0.8] },
  grin:    { eyes: 'oval', brow: [-0.15, 0], mouth: ['grin', 1] },
  laugh:   { eyes: 'happy', brow: [0.25, 0.03], mouth: ['open', 0.85], shake: true },
  curious: { eyes: 'oval', brow: [0.12, -0.22], mouth: ['flat', 0.05] },
  raised:  { eyes: 'wide', brow: [-0.35, 0.02], mouth: ['o', 0.5] },
  shock:   { eyes: 'wide', brow: [0.55, 0.06], mouth: ['open', 0.95], sweat: true, shake: true },
  nervous: { eyes: 'wide', brow: [0.4, 0.03], mouth: ['squiggle', 0], sweat: true, look: -0.35 },
  stern:   { eyes: 'lid', brow: [-0.45, -0.02], mouth: ['flat', -0.2] },
  blank:   { eyes: 'lid', brow: [0, -0.01], mouth: ['o', 0.3] },
  smug:    { eyes: 'lid', brow: [0.25, 0.015], mouth: ['smirk', 0.6] },
  frown:   { eyes: 'lid', brow: [-0.4, -0.02], mouth: ['flat', -0.3] },
  proud:   { eyes: 'happy', brow: [0.2, 0.02], mouth: ['grin', 0.8] },
  realize: { eyes: 'wide', brow: [0.45, 0.05], mouth: ['o', 0.7] },
  doubt:   { eyes: 'lid', brow: [0.35, -0.18], mouth: ['squiggle', 0] },
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k)).join(',')})`;
};

// absolute [x, z] in raw doodle metres (side = -1 front/left arm, +1 back/right arm)
// Raised hands stay clearly outside the head circle (radius 0.27) so arm lines
// are never hidden behind the head — no "detached hand" artefacts.
const POSES = {
  hang:     (s) => [s * 0.25, 0.43],
  desk:     (s) => [s * 0.24, 0.58],
  table:    (s) => [s * 0.28, 0.80],
  hold:     (s) => [s * 0.26, 0.72],
  pointUp:  (s) => [s * 0.42, 1.04],
  pointFwd: (s) => [s * 0.46, 0.76],
  handsUp:  (s) => [s * 0.40, 0.98],
  wave:     (s) => [s * 0.42, 1.00],
  reach:    (s) => [s * 0.46, 0.86],
  shrug:    (s) => [s * 0.42, 0.82],
  cross:    (s) => [s * 0.16, 0.60],
  cup:      (s) => [s * 0.40, 0.96],
  carry:    (s) => [s * 0.28, 0.58],
  hide:     (s) => [s * 0.10, 0.42],
  bid:      (s) => [s * 0.42, 1.10],
  frame:    (s) => [s * 0.40, 0.96],
  sketch:   (s) => [s * 0.26, 0.82],
  lantern:  (s) => [s * 0.36, 0.84],
};

export function handPos(pose, side, f, walk, stride, phase = 0) {
  let [x, z] = (POSES[pose] || POSES.hang)(side);
  if (['wave', 'bid', 'shrug'].includes(pose)) {
    const w = f * 0.42 + phase, amp = pose === 'bid' ? 0.08 : 0.06;
    x += Math.sin(w) * amp; z += Math.cos(w) * 0.06;
  }
  if (['handsUp', 'cup'].includes(pose)) {
    const w = f * 0.26 + phase;
    z += Math.sin(w) * 0.035; x += side * Math.sin(w) * 0.02;
  }
  if (['pointUp', 'pointFwd', 'reach'].includes(pose)) {
    z += Math.sin(f * 0.28 + phase) * 0.03;
    x += side * Math.cos(f * 0.28 + phase) * 0.02;
  }
  if (['hold', 'desk', 'reach', 'carry', 'sketch', 'lantern'].includes(pose)) {
    z += Math.sin(f * 0.16 + phase) * 0.012;
  }
  if (walk && ['hang', 'desk', 'carry', 'cross'].includes(pose)) {
    x += -side * stride * 0.09;
    z += Math.abs(stride) * 0.07;
  }
  // keep hands (with their 30 px ink circle) inside the 900x1000 card — no clipped arms
  return [clamp(x, -0.52, 0.52), clamp(z, 0.06, 1.16)];
}

// ---------- 2D held props (drawn anchored to a hand) ----------
function propDraw(g, kind, x, y, f) {
  g.save(); g.translate(x, y); g.lineJoin = 'round';
  if (kind === 'spoon') {
    g.rotate(-0.24);
    g.fillStyle = '#c2c8cc'; g.strokeStyle = INK; g.lineWidth = 6;
    g.beginPath(); g.roundRect(-6, -4, 12, 74, 5); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(0, -22, 17, 24, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#eef2f4'; g.beginPath(); g.ellipse(-4, -26, 7, 12, -0.2, 0, 7); g.fill();
  } else if (kind === 'accordion') {
    g.rotate(0.04);
    g.fillStyle = '#8d2b28'; g.strokeStyle = INK; g.lineWidth = 7;
    g.beginPath(); g.roundRect(-74, -48, 148, 96, 8); g.fill(); g.stroke();
    const sq = 1 + 0.12 * Math.sin(f * 0.28);
    g.fillStyle = '#d8c8a4';
    for (let i = -5; i <= 5; i++) {
      g.fillRect(i * 10 * sq - 3, -42, 5, 84);
    }
    g.fillStyle = '#3a2a22'; g.fillRect(-78, -50, 18, 100); g.strokeRect(-78, -50, 18, 100);
    g.fillStyle = '#f2ead6'; for (let i = 0; i < 7; i++) g.fillRect(-73, -40 + i * 12, 8, 7);
    g.fillStyle = '#3a2a22'; g.fillRect(60, -50, 18, 100); g.strokeRect(60, -50, 18, 100);
    g.fillStyle = '#d8b25e'; for (let i = 0; i < 12; i++) g.fillRect(63, -38 + i * 7, 12, 4);
  } else if (kind === 'blueprint') {
    g.rotate(-0.1); g.fillStyle = '#204d80'; g.strokeStyle = INK; g.lineWidth = 7;
    g.beginPath(); g.roundRect(-82, -56, 164, 112, 2); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(220,238,255,.72)'; g.lineWidth = 2;
    for (let i = -70; i <= 70; i += 18) { g.beginPath(); g.moveTo(i, -50); g.lineTo(i, 50); g.stroke(); }
    g.strokeRect(-60, -36, 120, 72);
    g.beginPath(); g.moveTo(-52, 24); g.lineTo(-52, -18); g.lineTo(0, -34); g.lineTo(52, -18); g.lineTo(52, 24); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(-12, -34); g.lineTo(-12, -62); g.lineTo(12, -62); g.lineTo(12, -34); g.stroke();
  } else if (kind === 'flashlight') {
    g.rotate(0.18); g.fillStyle = '#3b4148'; g.strokeStyle = INK; g.lineWidth = 6;
    g.beginPath(); g.roundRect(-9, -6, 18, 70, 4); g.fill(); g.stroke();
    g.fillStyle = '#d8b25e'; g.fillRect(-13, -22, 26, 18); g.strokeRect(-13, -22, 26, 18);
    g.fillStyle = '#fff2b0'; g.beginPath(); g.moveTo(-13, -22); g.lineTo(-44, -112); g.lineTo(44, -112); g.lineTo(13, -22); g.closePath(); g.fill();
  } else if (kind === 'keys') {
    g.rotate(-0.12); g.strokeStyle = '#d4b25c'; g.lineWidth = 6;
    g.beginPath(); g.arc(0, -26, 16, 0, 7); g.stroke();
    for (const dx of [-14, 0, 14]) {
      g.beginPath(); g.moveTo(dx, -10); g.lineTo(dx * 1.7, 54); g.stroke();
      g.fillStyle = '#d4b25c'; g.fillRect(dx * 1.7 - 7, 44, 14, 12);
      g.fillRect(dx * 1.7 - 7, 54, 5, 10);
    }
  } else if (kind === 'clipboard') {
    g.rotate(-0.08); g.fillStyle = '#8a6440'; g.strokeStyle = INK; g.lineWidth = 7;
    g.beginPath(); g.roundRect(-56, -74, 112, 148, 6); g.fill(); g.stroke();
    g.fillStyle = '#f0ead8'; g.fillRect(-46, -58, 92, 120);
    g.strokeStyle = '#6b5b48'; g.lineWidth = 3;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-36, -36 + i * 18); g.lineTo(36, -36 + i * 18); g.stroke(); }
    g.fillStyle = '#b9bec2'; g.fillRect(-22, -80, 44, 16); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(-22, -80, 44, 16);
  } else if (kind === 'paddle') {
    g.rotate(0.15); g.fillStyle = '#8b6a44'; g.strokeStyle = INK; g.lineWidth = 7;
    g.beginPath(); g.roundRect(-7, -20, 14, 116, 6); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(0, -50, 26, 44, 0, 0, 7); g.fill(); g.stroke();
  } else if (kind === 'soaphead') {
    g.rotate(-0.06); g.fillStyle = '#d8d2c2'; g.strokeStyle = INK; g.lineWidth = 7;
    g.beginPath(); g.ellipse(0, 0, 52, 64, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#3a2a20'; g.beginPath(); g.arc(0, -18, 49, Math.PI, 0); g.fill();
    g.fillStyle = INK; g.beginPath(); g.arc(-18, -2, 5, 0, 7); g.arc(18, -2, 5, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(-12, 26); g.lineTo(12, 26); g.stroke();
  } else if (kind === 'drill') {
    g.rotate(0.1); g.fillStyle = '#5a6268'; g.strokeStyle = INK; g.lineWidth = 7;
    g.beginPath(); g.roundRect(-38, -34, 76, 68, 10); g.fill(); g.stroke();
    g.fillStyle = '#8e979c'; g.fillRect(38, -10, 44, 20); g.strokeRect(38, -10, 44, 20);
    g.fillStyle = '#c6cdd2'; g.beginPath(); g.moveTo(82, -7); g.lineTo(118, 0); g.lineTo(82, 7); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#2c2c2c'; g.lineWidth = 8; g.beginPath(); g.moveTo(-38, 12); g.quadraticCurveTo(-90, 30, -72, 88); g.stroke();
  } else if (kind === 'paint') {
    g.rotate(-0.15); g.fillStyle = '#b9bec2'; g.strokeStyle = INK; g.lineWidth = 6;
    g.beginPath(); g.roundRect(-26, -10, 52, 70, 6); g.fill(); g.stroke();
    g.fillStyle = '#7d848a'; g.fillRect(-12, -44, 24, 36); g.strokeRect(-12, -44, 24, 36);
    g.fillStyle = '#8a6a42'; g.fillRect(-7, -80, 14, 36);
  } else if (kind === 'loaf') {
    g.rotate(-0.20);
    g.fillStyle = '#c18540'; g.strokeStyle = INK; g.lineWidth = 6;
    g.beginPath(); g.ellipse(0, -16, 62, 42, 0, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = '#f0cf95'; g.lineWidth = 5;
    for (const dx of [-28, 0, 28]) {
      g.beginPath(); g.moveTo(dx - 10, -38); g.lineTo(dx + 10, 6); g.stroke();
    }
  } else if (kind === 'amphora') {
    g.rotate(-0.12); g.fillStyle = '#b56a42'; g.strokeStyle = INK; g.lineWidth = 6;
    g.beginPath(); g.moveTo(-16, -76); g.lineTo(16, -76); g.lineTo(12, -52);
    g.quadraticCurveTo(42, -24, 36, 18); g.quadraticCurveTo(28, 58, 0, 62);
    g.quadraticCurveTo(-28, 58, -36, 18); g.quadraticCurveTo(-42, -24, -12, -52); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 5;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 14, -62); g.quadraticCurveTo(s * 44, -52, s * 34, -10); g.stroke(); }
    g.fillStyle = '#d99466'; g.fillRect(-19, -80, 38, 8); g.strokeRect(-19, -80, 38, 8);
  } else if (kind === 'goblet') {
    g.fillStyle = '#c89a4c'; g.strokeStyle = INK; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-22, -44); g.lineTo(22, -44); g.quadraticCurveTo(18, -6, 0, 0);
    g.quadraticCurveTo(-18, -6, -22, -44); g.closePath(); g.fill(); g.stroke();
    g.fillRect(-3, 0, 6, 32); g.fillRect(-16, 30, 32, 6);
    g.fillStyle = '#6b2028'; g.beginPath(); g.ellipse(0, -40, 18, 5, 0, 0, 7); g.fill();
  } else if (kind === 'spear') {
    g.fillStyle = '#6d4d2e'; g.strokeStyle = INK; g.lineWidth = 6;
    g.beginPath(); g.roundRect(-5, -10, 10, 130, 3); g.fill(); g.stroke();
    g.fillStyle = '#9ca5aa'; g.beginPath(); g.moveTo(0, -88); g.lineTo(13, -40); g.lineTo(-13, -40); g.closePath(); g.fill(); g.stroke();
  } else if (kind === 'shield') {
    g.fillStyle = '#9c2d27'; g.strokeStyle = INK; g.lineWidth = 7;
    g.beginPath(); g.arc(0, -20, 54, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = '#d6ab54'; g.lineWidth = 5; g.beginPath(); g.arc(0, -20, 44, 0, 7); g.stroke();
    g.fillStyle = '#d6ab54'; g.beginPath(); g.arc(0, -20, 13, 0, 7); g.fill(); g.stroke();
  } else if (kind === 'spyglass') {
    g.rotate(-0.32); g.strokeStyle = INK; g.lineWidth = 5;
    g.fillStyle = '#8b6236'; g.beginPath(); g.roundRect(-12, -72, 24, 62, 4); g.fill(); g.stroke();
    g.fillStyle = '#c9a04e'; g.beginPath(); g.roundRect(-16, -104, 32, 38, 4); g.fill(); g.stroke();
    g.fillStyle = '#5d3f22'; g.fillRect(-10, -12, 20, 36); g.strokeRect(-10, -12, 20, 36);
    g.fillStyle = '#b9d6e8'; g.beginPath(); g.ellipse(0, -104, 13, 5, 0, 0, 7); g.fill(); g.stroke();
  } else if (kind === 'cutlass') {
    g.rotate(0.24); g.strokeStyle = INK; g.lineWidth = 5;
    g.fillStyle = '#c6ccd0';
    g.beginPath(); g.moveTo(-6, -14); g.quadraticCurveTo(24, -90, 2, -148);
    g.quadraticCurveTo(-14, -100, -18, -14); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#c9a04e'; g.fillRect(-28, -18, 50, 9); g.strokeRect(-28, -18, 50, 9);
    g.fillStyle = '#5b3b23'; g.beginPath(); g.roundRect(-10, -9, 16, 42, 4); g.fill(); g.stroke();
  } else if (kind === 'fish') {
    g.rotate(-0.15); g.strokeStyle = INK; g.lineWidth = 5;
    g.fillStyle = '#8aa9ad';
    g.beginPath(); g.ellipse(0, -34, 50, 24, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-44, -34); g.lineTo(-76, -56); g.lineTo(-76, -12); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(28, -40, 5, 0, 7); g.fill();
    g.strokeStyle = '#5c7b82'; g.lineWidth = 3;
    for (const dx of [-10, 6, 20]) { g.beginPath(); g.arc(dx, -34, 9, -0.8, 0.8); g.stroke(); }
  } else if (kind === 'pizza') {
    g.rotate(-0.08);
    g.fillStyle = '#d6b98a'; g.strokeStyle = INK; g.lineWidth = 6;
    g.beginPath(); g.roundRect(-92, -24, 184, 92, 8); g.fill(); g.stroke();
    g.fillStyle = '#c9a574'; g.fillRect(-82, -14, 164, 72);
    g.fillStyle = '#a8322c'; g.beginPath(); g.arc(-38, -34, 22, 0, 7); g.fill();
    g.fillStyle = '#e9c46a'; g.beginPath(); g.arc(-38, -34, 17, 0, 7); g.fill();
    g.fillStyle = '#b8402e'; for (const [px, py] of [[-48, -38], [-30, -26], [-42, -24]]) {
      g.beginPath(); g.arc(px, py, 5, 0, 7); g.fill();
    }
    // steam curls above the hot pizza box
    g.strokeStyle = 'rgba(240,240,235,0.8)'; g.lineWidth = 4;
    for (const dx of [-28, 0, 28]) {
      g.beginPath(); g.moveTo(dx, -56);
      g.quadraticCurveTo(dx + 10, -78, dx - 6, -98);
      g.quadraticCurveTo(dx - 16, -112, dx - 4, -128); g.stroke();
    }
  }
  g.restore();
}

/** Draw one doodle character card. ctx is transformed to 900x1000 design space. */
export function drawCast(g, who, o = {}, f = 0) {
  const C = CAST[who] || CAST.pirateA;
  const E = EXPR[o.expr || 'neutral'] || EXPR.neutral;
  const blink = !!o.blink;
  const walk = o.walk || 0;
  const stride = walk ? Math.sin(walk) : 0;
  const stepBob = walk ? Math.abs(Math.sin(walk)) * 0.018 : 0;
  const breathe = Math.sin(f / 15) * 0.012;
  const bonk = clamp(o.bonk || 0, 0, 1);
  const sq = (o.squash ?? 1) * (1 + breathe + stepBob) * (1 - 0.07 * bonk);
  const sit = !!o.sit;
  const hip = sit ? 0.44 : (o.hip ?? HIP) + stepBob;
  const lean = (o.lean ?? 0) + (walk ? Math.sin(walk) * 0.045 : 0) + Math.sin(f / 23) * 0.008;
  const tilt = (o.tilt ?? 0) + (E.shake ? Math.sin(f * 0.9) * 0.03 : 0) + (walk ? Math.sin(walk) * 0.035 : 0);
  const lookX = o.look ?? 0;

  const stroke = (w, col = INK) => { g.strokeStyle = col; g.lineWidth = w * PP; };
  const B = (x, z) => {
    const c = Math.cos(lean), s = Math.sin(lean);
    return [x * c + z * s, hip - x * s + z * c];
  };
  const limb = (a, b, bend) => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const cx = (a[0] + b[0]) / 2 - dz * bend, cz = (a[1] + b[1]) / 2 + dx * bend;
    stroke(0.032); g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.quadraticCurveTo(X(cx), Y(cz), X(b[0]), Y(b[1])); g.stroke();
  };
  const hand = (h) => {
    g.fillStyle = INK; g.beginPath(); g.arc(X(h[0]), Y(h[1]), 0.048 * PP, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(X(h[0] - 0.016), Y(h[1] + 0.016), 0.009 * PP, 0.006 * PP, 0.6, 0, 7); g.fill();
  };

  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';

  const bh = H * sq, bw = W / Math.sqrt(sq);

  // legs: seated (thighs on chair seat, shins down) or standing / walking
  const feet = [];
  for (const s of [1, -1]) {
    if (sit) {
      const knee = [s * W * 0.22 + 0.06, hip - 0.02];
      const foot = [s * W * 0.22 + 0.08, 0.022];
      feet.push(foot);
      limb(B(s * W * 0.2, hip), knee, -0.04);
      limb(knee, foot, 0.03);
    } else {
      const ph = walk ? walk + (s > 0 ? 0 : Math.PI) : 0;
      const swing = walk ? Math.sin(ph) * 0.085 : 0;
      const lift = walk ? Math.max(0, Math.cos(ph)) * 0.048 : 0;
      const foot = [s * W * 0.2 + swing, 0.022 + lift];
      feet.push(foot);
      limb(B(s * W * 0.2, 0.04), foot, s * 0.05);
    }
    g.fillStyle = '#3a2c22'; g.beginPath();
    g.ellipse(X(feet[feet.length - 1][0] + 0.018), Y(feet[feet.length - 1][1]), 0.058 * PP, 0.028 * PP, 0, 0, 7); g.fill();
    stroke(0.010); g.stroke();
  }

  const shB = B(W * 0.44, bh * 0.72), shF = B(-W * 0.44, bh * 0.72);
  const R = o.R || 'hang', L = o.L || 'hang';
  const hB = o.handB || handPos(R, 1, f, walk, stride, o.wavePhase || 0);
  const hF = o.handF || handPos(L, -1, f, walk, -stride, (o.wavePhase || 0) + Math.PI);
  // held prop: drawn first at the exact hand centre, then the hand ink circle closes over the grip
  const heldProp = (h, isR) => {
    if (o.prop && (o.propSide || 'R') === (isR ? 'R' : 'L')) propDraw(g, o.prop, X(h[0]), Y(h[1]), f);
    hand(h);
  };
  limb(shB, hB, o.bendB ?? -0.12); hand(hB);

  // capsule torso with flat shaded edge, collar, tie / period detail
  g.save();
  const o0 = B(0, 0); g.translate(X(o0[0]), Y(o0[1])); g.rotate(lean);
  const body = () => { g.beginPath(); g.roundRect(-bw / 2 * PP, -bh * PP, bw * PP, bh * PP, bw * 0.45 * PP); };
  g.fillStyle = C.shirt; body(); g.fill();
  g.save(); body(); g.clip(); g.fillStyle = shade(C.shirt, 0.62); g.fillRect(bw * 0.2 * PP, -bh * PP, bw * PP, bh * PP); g.restore();
  stroke(0.028); body(); g.stroke();
  g.fillStyle = C.collar; stroke(0.01);
  g.beginPath(); g.moveTo(-W * 0.2 * PP, -bh * PP); g.lineTo(0, -bh * 0.62 * PP); g.lineTo(W * 0.2 * PP, -bh * PP); g.closePath(); g.fill(); g.stroke();
  if (C.tie) {
    g.fillStyle = C.tie;
    g.beginPath(); g.moveTo(-W * 0.035 * PP, -bh * 0.95 * PP); g.lineTo(W * 0.035 * PP, -bh * 0.95 * PP);
    g.lineTo(W * 0.05 * PP, -bh * 0.55 * PP); g.lineTo(0, -bh * 0.48 * PP); g.lineTo(-W * 0.05 * PP, -bh * 0.55 * PP); g.closePath(); g.fill(); g.stroke();
  }
  if (C.detail === 'pocket') {
    g.fillStyle = shade(C.shirt, 0.72); g.strokeStyle = INK; g.lineWidth = 4;
    g.fillRect(W * 0.12 * PP, -bh * 0.52 * PP, W * 0.24 * PP, bh * 0.22 * PP);
    g.strokeRect(W * 0.12 * PP, -bh * 0.52 * PP, W * 0.24 * PP, bh * 0.22 * PP);
  }
  if (C.detail === 'buttons') {
    g.fillStyle = INK; for (const k of [0.68, 0.48, 0.28]) { g.beginPath(); g.arc(0, -bh * k * PP, 7, 0, 7); g.fill(); }
  }
  if (C.detail === 'vest') {
    g.fillStyle = '#8f673e'; g.strokeStyle = INK; g.lineWidth = 5;
    g.fillRect(-bw * 0.42 * PP, -bh * 0.36 * PP, bw * 0.84 * PP, bh * 0.34 * PP);
    g.strokeRect(-bw * 0.42 * PP, -bh * 0.36 * PP, bw * 0.84 * PP, bh * 0.34 * PP);
  }
  if (C.detail === 'watch') {
    g.strokeStyle = '#c9a34e'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-bw * 0.34 * PP, -bh * 0.28 * PP); g.quadraticCurveTo(0, -bh * 0.12 * PP, bw * 0.34 * PP, -bh * 0.30 * PP); g.stroke();
    g.fillStyle = '#d7b357'; g.strokeStyle = INK; g.lineWidth = 3;
    g.beginPath(); g.arc(0, -bh * 0.17 * PP, 10, 0, 7); g.fill(); g.stroke();
  }
  if (C.detail === 'smock') {
    // Peruggia's white museum worker's smock: long coat, patch pocket, cord belt
    g.fillStyle = '#f4f0e4'; g.strokeStyle = INK; g.lineWidth = 5;
    g.fillRect(-bw * 0.46 * PP, -bh * 0.94 * PP, bw * 0.92 * PP, bh * 0.92 * PP);
    g.strokeRect(-bw * 0.46 * PP, -bh * 0.94 * PP, bw * 0.92 * PP, bh * 0.92 * PP);
    g.strokeStyle = '#9a917d'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-bw * 0.44 * PP, -bh * 0.34 * PP); g.lineTo(bw * 0.44 * PP, -bh * 0.34 * PP); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 4;
    g.strokeRect(bw * 0.10 * PP, -bh * 0.62 * PP, bw * 0.28 * PP, bh * 0.20 * PP);
    g.fillStyle = INK; for (const k of [0.76, 0.60, 0.44]) { g.beginPath(); g.arc(0, -bh * k * PP, 4.5, 0, 7); g.fill(); }
  }
  if (C.detail === 'uniform') {
    // Louvre guard / French police double-breasted jacket, epaulettes & brass buttons
    g.strokeStyle = '#d3ae52'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(-bw * 0.38 * PP, -bh * 0.92 * PP); g.lineTo(-bw * 0.42 * PP, -bh * 0.80 * PP);
    g.moveTo(bw * 0.38 * PP, -bh * 0.92 * PP); g.lineTo(bw * 0.42 * PP, -bh * 0.80 * PP); g.stroke();
    g.fillStyle = '#d7b35a'; g.strokeStyle = INK; g.lineWidth = 3;
    for (const s of [-1, 1]) for (const k of [0.68, 0.44]) {
      g.beginPath(); g.arc(s * bw * 0.22 * PP, -bh * k * PP, 6, 0, 7); g.fill(); g.stroke();
    }
  }
  if (C.detail === 'armor' || C.detail === 'armorGold') {
    // bronze lorica plate over red wool tunic, leather shoulder straps, pteruges skirt
    const gold = C.detail === 'armorGold';
    g.save(); body(); g.clip();
    g.fillStyle = gold ? '#c99b48' : '#a98444'; g.strokeStyle = INK; g.lineWidth = 5;
    g.beginPath(); g.roundRect(-bw * 0.44 * PP, -bh * 0.88 * PP, bw * 0.88 * PP, bh * 0.52 * PP, 10); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(58,38,18,0.5)'; g.lineWidth = 2.5;
    for (let k = 0; k < 3; k++) {
      g.beginPath(); g.moveTo(-bw * 0.42 * PP, -bh * (0.76 - k * 0.13) * PP);
      g.lineTo(bw * 0.42 * PP, -bh * (0.76 - k * 0.13) * PP); g.stroke();
    }
    g.restore();
    g.fillStyle = gold ? '#c99b48' : '#a98444'; g.strokeStyle = INK; g.lineWidth = 4;
    for (let i = -3; i <= 3; i++) {
      g.fillRect(i * bw * 0.12 * PP - bw * 0.05 * PP, -bh * 0.34 * PP, bw * 0.10 * PP, bh * 0.34 * PP);
      g.strokeRect(i * bw * 0.12 * PP - bw * 0.05 * PP, -bh * 0.34 * PP, bw * 0.10 * PP, bh * 0.34 * PP);
    }
    // leather belly belt
    g.fillStyle = '#4b3320'; g.fillRect(-bw * 0.48 * PP, -bh * 0.40 * PP, bw * 0.96 * PP, bh * 0.10 * PP);
    g.strokeRect(-bw * 0.48 * PP, -bh * 0.40 * PP, bw * 0.96 * PP, bh * 0.10 * PP);
    g.fillStyle = '#d8b25e'; g.beginPath(); g.arc(0, -bh * 0.35 * PP, 7, 0, 7); g.fill(); g.stroke();
  }
  if (C.detail === 'gaul' || C.detail === 'gaulChief') {
    // wool cloak with Gallic check pattern + bronze torc around the neck
    g.save(); body(); g.clip();
    g.strokeStyle = C.detail === 'gaulChief' ? 'rgba(224,196,142,0.45)' : 'rgba(226,212,180,0.34)';
    g.lineWidth = 3;
    for (let k = -10; k <= 10; k++) {
      g.beginPath(); g.moveTo(k * 26, -bh * PP); g.lineTo(k * 26, 0); g.stroke();
      g.beginPath(); g.moveTo(-bw * PP, k * 26); g.lineTo(bw * PP, k * 26); g.stroke();
    }
    g.restore();
    g.strokeStyle = '#d6ad55'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.arc(0, -bh * 0.92 * PP, bw * 0.30 * PP, 0.2, Math.PI - 0.2); g.stroke();
    if (C.detail === 'gaulChief') {
      g.fillStyle = '#d6ad55'; g.strokeStyle = INK; g.lineWidth = 3;
      g.beginPath(); g.arc(0, -bh * 0.66 * PP, 10, 0, 7); g.fill(); g.stroke();
    }
  }
  if (C.detail === 'stripes' || C.detail === 'striped') {
    g.save(); body(); g.clip();
    g.strokeStyle = '#2c3947'; g.lineWidth = 13;
    for (let y = -bh * PP; y < 0; y += 42) { g.beginPath(); g.moveTo(-bw * PP, y); g.lineTo(bw * PP, y); g.stroke(); }
    g.restore();
  }
  if (C.detail === 'scarf') {
    g.fillStyle = '#a83b32'; g.strokeStyle = INK; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-bw * 0.28 * PP, -bh * 0.94 * PP); g.lineTo(bw * 0.24 * PP, -bh * 0.94 * PP);
    g.lineTo(bw * 0.30 * PP, -bh * 0.62 * PP); g.lineTo(-bw * 0.06 * PP, -bh * 0.56 * PP); g.closePath(); g.fill(); g.stroke();
  }
  if (C.detail === 'coat' || C.detail === 'coatBlue') {
    // frock coat with lapels, belt and brass buttons
    const blue = C.detail === 'coatBlue';
    g.save(); body(); g.clip();
    g.fillStyle = blue ? '#2e3f61' : '#383035';
    g.fillRect(-bw * 0.5 * PP, -bh * 0.98 * PP, bw * PP, bh * 0.98 * PP);
    g.fillStyle = blue ? '#e6dcc4' : '#efe2c2';
    g.beginPath(); g.moveTo(-bw * 0.22 * PP, -bh * 0.94 * PP);
    g.lineTo(0, -bh * 0.44 * PP); g.lineTo(bw * 0.22 * PP, -bh * 0.94 * PP); g.closePath(); g.fill();
    g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
    g.restore();
    // leather waist belt + gold buckle
    g.fillStyle = '#4b3320'; g.strokeStyle = INK; g.lineWidth = 3;
    g.fillRect(-bw * 0.48 * PP, -bh * 0.38 * PP, bw * 0.96 * PP, bh * 0.09 * PP);
    g.strokeRect(-bw * 0.48 * PP, -bh * 0.38 * PP, bw * 0.96 * PP, bh * 0.09 * PP);
    g.fillStyle = '#d6ae52'; g.strokeRect(-bw * 0.07 * PP, -bh * 0.39 * PP, bw * 0.14 * PP, bh * 0.11 * PP);
    g.fillStyle = '#d6ae52';
    for (const k of [0.66, 0.54]) { g.beginPath(); g.arc(bw * 0.18 * PP, -bh * k * PP, 5, 0, 7); g.fill(); }
  }
  if (C.detail === 'sash') {
    g.save(); body(); g.clip();
    g.strokeStyle = '#c9a24a'; g.lineWidth = 14;
    g.beginPath(); g.moveTo(-bw * 0.58 * PP, -bh * 0.86 * PP); g.lineTo(bw * 0.58 * PP, -bh * 0.16 * PP); g.stroke();
    g.restore();
    g.fillStyle = '#4b3320'; g.strokeStyle = INK; g.lineWidth = 3;
    g.fillRect(-bw * 0.48 * PP, -bh * 0.34 * PP, bw * 0.96 * PP, bh * 0.10 * PP);
    g.strokeRect(-bw * 0.48 * PP, -bh * 0.34 * PP, bw * 0.96 * PP, bh * 0.10 * PP);
    g.fillStyle = '#d6ae52'; g.fillRect(-bw * 0.07 * PP, -bh * 0.35 * PP, bw * 0.14 * PP, bh * 0.12 * PP);
  }
  if (C.detail === 'robe') {
    g.fillStyle = '#1e1f26'; g.strokeStyle = INK; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-bw * 0.56 * PP, -bh * 0.10 * PP); g.lineTo(-bw * 0.46 * PP, -bh * 0.98 * PP);
    g.lineTo(bw * 0.46 * PP, -bh * 0.98 * PP); g.lineTo(bw * 0.56 * PP, -bh * 0.10 * PP); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#f0ece0'; g.fillRect(-bw * 0.16 * PP, -bh * 0.96 * PP, bw * 0.32 * PP, bh * 0.14 * PP);
    g.strokeRect(-bw * 0.16 * PP, -bh * 0.96 * PP, bw * 0.32 * PP, bh * 0.14 * PP);
  }
  g.restore();

  // prop in the back (R) hand is painted over the finished torso, then the gripping hand back on top
  if (o.prop && (o.propSide || 'R') === 'R') { propDraw(g, o.prop, X(hB[0]), Y(hB[1]), f); hand(hB); }

  limb(shF, hF, o.bendF ?? 0.12); heldProp(hF, false);

  // Two leather shoulder straps when Morris plays the accordion (behind the 3D instrument).
  if (o.accordion) {
    g.strokeStyle = '#3b2a1e'; g.lineWidth = 11; g.lineJoin = 'round';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(X(s * W * 0.32), Y(hip + bh * 0.96));
      g.quadraticCurveTo(X(s * W * 0.42), Y(hip + bh * 0.55), X(s * W * 0.26), Y(hip + bh * 0.08));
      g.stroke();
      g.fillStyle = '#d5ae52'; g.strokeStyle = INK; g.lineWidth = 3;
      g.fillRect(X(s * W * 0.31) - 7, Y(hip + bh * 0.32) - 5, 14, 10);
      g.strokeRect(X(s * W * 0.31) - 7, Y(hip + bh * 0.32) - 5, 14, 10);
    }
  }

  // head centre in design px (2D only — no 3D head meshes anywhere)
  const top = B(0, bh + R0 * 0.78);
  const hr = R0 * (1 + 0.14 * bonk);
  const shk = E.shake ? Math.sin(f * 0.85) * 0.008 : 0;
  g.save();
  g.translate(X(top[0] + shk), Y(top[1] + shk));
  g.rotate(lean * 0.7 + tilt + 0.06 * bonk + (o.headTilt || 0));
  drawHead(g, who, { ...o, blink }, f, hr * PP);
  g.restore();
  // Painted-card light: violet shadow from lower-left, warm key from upper-right, dark contact at the feet.
  g.save();
  g.globalCompositeOperation = 'source-atop';
  let shg = g.createLinearGradient(0, 1000, 620, 140);
  shg.addColorStop(0, 'rgba(40,28,82,0.34)'); shg.addColorStop(0.45, 'rgba(40,28,82,0.10)'); shg.addColorStop(1, 'rgba(255,220,160,0)');
  g.fillStyle = shg; g.fillRect(0, 0, 900, 1000);
  let kg = g.createRadialGradient(640, 150, 20, 640, 150, 560);
  kg.addColorStop(0, 'rgba(255,214,140,0.26)'); kg.addColorStop(0.55, 'rgba(255,206,140,0.07)'); kg.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = kg; g.fillRect(0, 0, 900, 1000);
  let ocg = g.createLinearGradient(0, 1000, 0, 812);
  ocg.addColorStop(0, 'rgba(18,12,34,0.34)'); ocg.addColorStop(1, 'rgba(18,12,34,0)');
  g.fillStyle = ocg; g.fillRect(0, 0, 900, 1000);
  g.restore();
  g.restore();
  // Exact hand centres in 900x1000 design px; scene.js solves 3D prop grips from these.
  return { R: [X(hB[0]), Y(hB[1])], L: [X(hF[0]), Y(hF[1])], head: [X(top[0]), Y(top[1])] };
}

/** Draw the exact 2D doodle head alone; caller sets translate/rotation to head centre. */
export function drawHead(g, who, o = {}, f = 0, r = R0 * PP) {
  const C = CAST[who] || CAST.pirateA;
  const E = EXPR[o.expr || 'neutral'] || EXPR.neutral;
  const blink = !!o.blink;
  const lookX = o.look ?? 0;
  const fake = !!o.fake;
  const stroke = (w, col = INK) => { g.strokeStyle = col; g.lineWidth = w * PP; };
  g.fillStyle = '#f5f1ea'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(0, 0, r, 0, 7); g.clip();
  g.fillStyle = '#d8d2c8'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.arc(-r * 0.1, -r * 0.08, r * 0.82, 0, 7, true); g.fill('evenodd');
  g.restore();
  stroke(0.028); g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();

  // solid hair with fringe, bob, spikes or bald
  if (C.hair) {
    g.fillStyle = C.hair; g.beginPath(); g.arc(0, 0, r * 1.05, Math.PI, Math.PI * 2);
    const fr = C.style === 'slick' ? 0.55 : 0.46;
    if (C.style === 'fringe') {
      g.lineTo(r * 0.86, -r * 0.28); g.lineTo(r * 0.34, -r * 0.24);
      g.lineTo(-r * 0.18, -r * 0.34); g.lineTo(-r * 0.86, -r * 0.22);
    } else {
      g.lineTo(r * 0.85, -r * (fr - 0.04)); g.lineTo(r * 0.45, -r * (fr + 0.02));
      g.lineTo(-r * 0.2, -r * (fr + 0.06)); g.lineTo(-r * 0.8, -r * fr);
    }
    g.closePath(); g.fill(); stroke(0.022); g.stroke();
  }
  stroke(0.012, '#ffffff'); g.beginPath(); g.arc(-r * 0.15, -r * 0.2, r * 0.75, Math.PI * 1.25, Math.PI * 1.5); g.stroke();

  // period headgear: flat cap, beret, kepi, bowler, top hat, fedora, cloche
  if (C.hat) {
    g.strokeStyle = INK; g.lineWidth = 8; g.lineJoin = 'round';
    if (C.hat === 'tricorn' || C.hat === 'bicorne') {
      // 18th-century tricorn / bicorne with folded brim, gold trim and cockade
      const dark = C.hat === 'tricorn' ? '#252328' : '#2d3446';
      g.fillStyle = dark;
      g.beginPath();
      g.moveTo(-r * 1.42, -r * 0.58);
      g.quadraticCurveTo(-r * 1.06, -r * 1.34, -r * 0.38, -r * 1.36);
      g.lineTo(-r * 0.22, -r * 1.72);
      g.quadraticCurveTo(0, -r * 1.86, r * 0.22, -r * 1.72);
      g.lineTo(r * 0.38, -r * 1.36);
      g.quadraticCurveTo(r * 1.06, -r * 1.34, r * 1.42, -r * 0.58);
      g.quadraticCurveTo(r * 0.72, -r * 0.86, 0, -r * 0.82);
      g.quadraticCurveTo(-r * 0.72, -r * 0.86, -r * 1.42, -r * 0.58);
      g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#d6ae52'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(-r * 1.28, -r * 0.68);
      g.quadraticCurveTo(-r * 0.88, -r * 1.26, -r * 0.32, -r * 1.28);
      g.moveTo(r * 1.28, -r * 0.68);
      g.quadraticCurveTo(r * 0.88, -r * 1.26, r * 0.32, -r * 1.28); g.stroke();
      g.fillStyle = C.hat === 'tricorn' ? '#a8322c' : '#e0d6be';
      g.beginPath(); g.arc(-r * 0.62, -r * 0.96, r * 0.14, 0, 7); g.fill();
      g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    } else if (C.hat === 'bandana') {
      // knotted red/blue pirate bandana with tails
      g.fillStyle = C.shirt === '#3d5a6f' ? '#27435c' : '#9c2f2a';
      g.beginPath(); g.arc(0, -r * 0.34, r * 1.00, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill(); g.stroke();
      g.fillRect(-r * 0.98, -r * 0.56, r * 1.96, r * 0.20); g.strokeRect(-r * 0.98, -r * 0.56, r * 1.96, r * 0.20);
      g.beginPath(); g.moveTo(r * 0.88, -r * 0.48);
      g.quadraticCurveTo(r * 1.32, -r * 0.40, r * 1.24, r * 0.08);
      g.lineTo(r * 0.92, -r * 0.18); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#f0e6d0';
      for (let k = -2; k <= 2; k++) { g.beginPath(); g.arc(k * r * 0.24, -r * 0.82, r * 0.05, 0, 7); g.fill(); }
    } else if (C.hat === 'mask') {
      // dark domino bandit mask across eyes
      g.save(); g.beginPath(); g.arc(0, 0, r, 0, 7); g.clip();
      g.fillStyle = '#242328'; g.strokeStyle = INK; g.lineWidth = 5;
      g.beginPath(); g.roundRect(-r * 0.92, -r * 0.28, r * 1.84, r * 0.48, r * 0.16); g.fill(); g.stroke();
      g.restore();
    } else if (C.hat === 'top') {
      g.fillStyle = '#25262a';
      g.beginPath(); g.ellipse(0, -r * 0.68, r * 1.36, r * 0.22, 0, 0, 7); g.fill(); g.stroke();
      g.fillRect(-r * 0.78, -r * 1.92, r * 1.56, r * 1.28); g.strokeRect(-r * 0.78, -r * 1.92, r * 1.56, r * 1.28);
      g.fillStyle = '#8e3633'; g.fillRect(-r * 0.78, -r * 0.92, r * 1.56, r * 0.18); g.strokeRect(-r * 0.78, -r * 0.92, r * 1.56, r * 0.18);
    } else if (C.hat === 'bowler') {
      g.fillStyle = '#3c3834';
      g.beginPath(); g.ellipse(0, -r * 0.66, r * 1.24, r * 0.22, 0, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.arc(0, -r * 0.82, r * 0.80, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    } else if (C.hat === 'cap' || C.hat === 'fedora') {
      g.fillStyle = C.hat === 'cap' ? '#5c5348' : '#4c3d31';
      g.beginPath(); g.ellipse(0, -r * 0.64, r * 1.20, r * 0.22, -0.06, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-r * 0.76, -r * 0.66);
      g.quadraticCurveTo(-r * 0.62, -r * 1.44, 0, -r * 1.40);
      g.quadraticCurveTo(r * 0.64, -r * 1.42, r * 0.76, -r * 0.66); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#2a2420'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(-r * 0.76, -r * 0.84); g.lineTo(r * 0.76, -r * 0.84); g.stroke();
    } else if (C.hat === 'beret') {
      g.fillStyle = '#34343b';
      g.beginPath(); g.ellipse(-r * 0.06, -r * 0.96, r * 1.02, r * 0.40, -0.12, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-r * 0.06, -r * 1.34); g.lineTo(-r * 0.02, -r * 1.54); g.stroke();
    } else if (C.hat === 'kepi') {
      g.fillStyle = '#263854';
      g.beginPath(); g.ellipse(0, -r * 0.74, r * 1.18, r * 0.20, 0, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-r * 0.80, -r * 0.74); g.lineTo(-r * 0.64, -r * 1.26);
      g.lineTo(r * 0.64, -r * 1.26); g.lineTo(r * 0.80, -r * 0.74); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#d5ae52'; g.beginPath(); g.arc(0, -r * 1.00, r * 0.12, 0, 7); g.fill();
    } else if (C.hat === 'galea' || C.hat === 'centurion') {
      const crest = C.hat === 'centurion';
      // bronze legionary helmet dome + neck guard + cheek guards + red horsehair crest
      g.fillStyle = '#a98543';
      g.beginPath(); g.arc(0, -r * 0.42, r * 0.94, Math.PI * 1.03, Math.PI * 1.97); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#8f6e36';
      g.beginPath(); g.moveTo(-r * 0.92, -r * 0.52); g.lineTo(-r * 1.12, -r * 0.12);
      g.lineTo(-r * 0.72, -r * 0.24); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(r * 0.92, -r * 0.52); g.lineTo(r * 1.12, -r * 0.12);
      g.lineTo(r * 0.72, -r * 0.24); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#8f6e36';
      g.beginPath(); g.roundRect(-r * 0.96, -r * 0.60, r * 1.92, r * 0.18, 4); g.fill(); g.stroke();
      g.fillStyle = '#b23028';
      if (crest) {
        g.beginPath(); g.moveTo(-r * 1.05, -r * 1.02);
        g.quadraticCurveTo(0, -r * 2.15, r * 1.05, -r * 1.02);
        g.quadraticCurveTo(0, -r * 1.42, -r * 1.05, -r * 1.02); g.closePath(); g.fill(); g.stroke();
      } else {
        g.beginPath(); g.moveTo(-r * 0.12, -r * 1.32);
        g.quadraticCurveTo(0, -r * 1.95, r * 0.12, -r * 1.32);
        g.quadraticCurveTo(r * 1.00, -r * 1.24, r * 0.90, -r * 0.98);
        g.lineTo(-r * 0.90, -r * 0.98);
        g.quadraticCurveTo(-r * 1.00, -r * 1.24, -r * 0.12, -r * 1.32); g.closePath(); g.fill(); g.stroke();
      }
    } else if (C.hat === 'cloche') {
      g.fillStyle = '#8c5260';
      g.beginPath(); g.arc(0, -r * 0.52, r * 0.96, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(0, -r * 0.50, r * 1.10, r * 0.20, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#e2c07c'; g.beginPath(); g.arc(r * 0.62, -r * 0.64, r * 0.14, 0, 7); g.fill(); g.stroke();
    }
  }

  // eyes + eyebrows — fake heads get genuine black sewn-on buttons instead of eyes
  let eyes = E.eyes;
  if (blink && ['oval', 'wide', 'lid'].includes(eyes)) eyes = 'closed';
  const lx = lookX * r;
  const [bt, bhh] = E.brow;
  for (const s of [-1, 1]) {
    const ex = s * r * 0.34, ey = -r * 0.02;
    g.fillStyle = INK;
    if (fake) {
      const br = r * 0.135;
      g.fillStyle = '#1a1817'; g.strokeStyle = '#0d0c0b'; g.lineWidth = 3;
      g.beginPath(); g.arc(ex, ey, br, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(215,205,185,0.55)'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(ex, ey, br * 0.86, Math.PI * 0.9, Math.PI * 1.55); g.stroke();
      g.fillStyle = '#e3d9c2';
      for (const hx of [-br * 0.30, br * 0.30]) for (const hy of [-br * 0.30, br * 0.30]) {
        g.beginPath(); g.arc(ex + hx, ey + hy, br * 0.12, 0, 7); g.fill();
      }
      g.strokeStyle = '#5c4a3c'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(ex - br * 0.30, ey - br * 0.30); g.lineTo(ex + br * 0.30, ey + br * 0.30);
      g.moveTo(ex + br * 0.30, ey - br * 0.30); g.lineTo(ex - br * 0.30, ey + br * 0.30); g.stroke();
      // two small stitch dashes where a brow would be
      g.strokeStyle = '#5b4c3e'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(ex - br * 0.6, ey - r * 0.30); g.lineTo(ex + br * 0.6, ey - r * 0.30); g.stroke();
      continue;
    }
    if (eyes === 'oval') {
      g.beginPath(); g.ellipse(ex + lx * 0.06, ey, r * 0.095, r * 0.13, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex + lx * 0.06 - r * 0.03, ey - r * 0.05, r * 0.03, r * 0.035, 0, 0, 7); g.fill();
    } else if (eyes === 'wide') {
      g.fillStyle = '#fff'; stroke(0.016); g.beginPath(); g.ellipse(ex, ey, r * 0.19, r * 0.15, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = INK; g.beginPath(); g.ellipse(ex + lx * 0.09, ey + (E.look ?? 0) * -r * 0.1, r * 0.045, r * 0.05, 0, 0, 7); g.fill();
    } else if (eyes === 'lid') {
      g.beginPath(); g.ellipse(ex + lx * 0.05, ey + r * 0.02, r * 0.09, r * 0.08, 0, 0, 7); g.fill();
      stroke(0.018); g.beginPath(); g.moveTo(ex - r * 0.14, ey - r * 0.045); g.lineTo(ex + r * 0.14, ey - r * 0.045); g.stroke();
    } else if (eyes === 'happy') {
      stroke(0.022); g.beginPath(); g.arc(ex, ey + r * 0.07, r * 0.12, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    } else if (eyes === 'closed') {
      stroke(0.018); g.beginPath(); g.arc(ex, ey - r * 0.08, r * 0.11, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
    }
    const by = ey - r * 0.27 - bhh * r * 2 - (eyes === 'wide' ? 0.04 * r : 0);
    const inner = ex - s * r * 0.13, outer = ex + s * r * 0.15;
    stroke(0.028); g.beginPath(); g.moveTo(outer, by + bt * r * 0.07);
    g.lineTo((inner + outer) / 2, by - r * 0.02); g.lineTo(inner, by - bt * r * 0.14); g.stroke();
  }
  if (C.facial === 'glasses') {
    g.strokeStyle = '#3a322c'; g.lineWidth = 5;
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 0.34, -r * 0.02, r * 0.22, 0, 7); g.stroke(); }
    g.beginPath(); g.moveTo(-r * 0.12, -r * 0.02); g.lineTo(r * 0.12, -r * 0.02); g.stroke();
  }
  if (C.facial === 'patch') {
    g.fillStyle = '#1d1b1d'; g.strokeStyle = INK; g.lineWidth = 4;
    g.beginPath(); g.ellipse(r * 0.34, -r * 0.02, r * 0.17, r * 0.16, 0, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = '#1d1b1d'; g.lineWidth = 3.5;
    g.beginPath(); g.moveTo(-r * 0.82, -r * 0.26); g.lineTo(r * 0.22, -r * 0.08); g.stroke();
  }

  // mouth with talk articulation (fake cut-outs have a sewn, lifeless seam)
  let [mt, mp] = fake ? ['flat', -0.1] : E.mouth;
  const tk = fake ? 0 : clamp(o.talk || 0, 0, 1);
  if (tk > 0.15 && ['flat', 'smirk', 'squiggle', 'pressed'].includes(mt)) { mt = 'open'; mp = 0.4 + 0.6 * tk; }
  const my = r * 0.45, mx = lx * 0.04;
  stroke(0.018);
  if (mt === 'flat') { g.beginPath(); g.moveTo(mx - r * 0.17, my); g.quadraticCurveTo(mx, my - mp * r * 0.12, mx + r * 0.17, my); g.stroke(); }
  else if (mt === 'smirk') { g.beginPath(); g.moveTo(mx - r * 0.14, my); g.quadraticCurveTo(mx + r * 0.05, my + r * 0.12, mx + r * 0.22, my - r * 0.08); g.stroke(); }
  else if (mt === 'squiggle') { g.beginPath(); for (let i = 0; i <= 16; i++) { const x = -r * 0.22 + (i / 16) * r * 0.44; const yy = my + Math.sin((x / r) * 20) * r * 0.045; i ? g.lineTo(mx + x, yy) : g.moveTo(mx + x, yy); } g.stroke(); }
  else if (mt === 'o') { g.fillStyle = '#5e1f22'; g.beginPath(); g.ellipse(mx, my, r * 0.07 * (0.7 + mp), r * 0.09 * (0.7 + mp), 0, 0, 7); g.fill(); g.stroke(); }
  else if (mt === 'grin') {
    const mw = r * 0.36;
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(mx - mw, my - r * 0.05); g.quadraticCurveTo(mx, my + r * 0.36 * mp, mx + mw, my - r * 0.05); g.closePath(); g.fill(); g.stroke();
    stroke(0.008); for (const k of [-0.5, -0.17, 0.17, 0.5]) { g.beginPath(); g.moveTo(mx + k * mw, my - r * 0.04); g.lineTo(mx + k * mw * 0.95, my + r * 0.13 * mp); g.stroke(); }
  } else if (mt === 'open') {
    g.fillStyle = '#5e1f22'; g.beginPath(); g.ellipse(mx, my + r * 0.03, r * 0.18, r * (0.08 + 0.19 * mp), 0, 0, 7); g.fill(); g.stroke();
  }
  // mustache / beard
  if (C.facial === 'mustache') {
    g.fillStyle = C.hair || '#3b2a1e'; g.strokeStyle = INK; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, my - r * 0.12);
    g.quadraticCurveTo(-r * 0.22, my - r * 0.30, -r * 0.38, my - r * 0.06);
    g.quadraticCurveTo(-r * 0.16, my - r * 0.04, 0, my - r * 0.10);
    g.quadraticCurveTo(r * 0.16, my - r * 0.04, r * 0.38, my - r * 0.06);
    g.quadraticCurveTo(r * 0.22, my - r * 0.30, 0, my - r * 0.12); g.fill(); g.stroke();
  }
  if (C.facial === 'beard') {
    g.fillStyle = C.hair || '#4a3425'; g.strokeStyle = INK; g.lineWidth = 5;
    g.beginPath(); g.arc(0, r * 0.42, r * 0.58, 0.1, Math.PI - 0.1);
    g.quadraticCurveTo(0, r * 1.22, -r * 0.55, r * 0.62); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#5e1f22'; g.beginPath(); g.ellipse(0, my + r * 0.05, r * 0.13, r * 0.08, 0, 0, 7); g.fill();
  }
  if (E.sweat && !fake) {
    g.fillStyle = '#8ad2ee'; stroke(0.012); g.beginPath();
    g.moveTo(r * 0.8, -r * 0.42); g.quadraticCurveTo(r * 0.96, -r * 0.16, r * 0.8, -r * 0.08);
    g.quadraticCurveTo(r * 0.64, -r * 0.16, r * 0.8, -r * 0.42); g.fill(); g.stroke();
  }
  if (fake) {
    // Flat printed cut-out: paper/soap grain, dashed stitch edge, off-register ink rim,
    // and a small tab at the chin like a real hand-made 2D copy of the prisoner.
    g.save();
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.clip();
    g.fillStyle = 'rgba(198,186,158,0.26)';
    for (let i = 0; i < 24; i++) {
      const a = i * 2.39996, d = r * (0.15 + (i % 7) * 0.11);
      g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * 0.12, r * 0.06, a, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(120,104,82,0.28)'; g.lineWidth = 1.6;
    for (let y = -r; y < r; y += 11) { g.beginPath(); g.moveTo(-r, y); g.lineTo(r, y + 4); g.stroke(); }
    g.restore();
    // stitched perimeter
    g.strokeStyle = '#5b4c3e'; g.lineWidth = 3.2; g.setLineDash([7, 7]);
    g.beginPath(); g.arc(0, 0, r * 0.92, 0.25, Math.PI * 2 - 0.25); g.stroke(); g.setLineDash([]);
    // off-register printed outline shadow (looks like a cut-out, not a real head)
    g.strokeStyle = 'rgba(42,29,26,0.28)'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(3, 4, r * 1.02, 0, 7); g.stroke();
    // chin tab / paper backing
    g.fillStyle = '#e8dfc9'; g.strokeStyle = INK; g.lineWidth = 3;
    g.beginPath(); g.roundRect(-r * 0.20, r * 0.92, r * 0.40, r * 0.16, 4); g.fill(); g.stroke();
  }
  g.restore();
}

/** 2D fake head card: exact character head, black button eyes, flat cut-out look. */
export function drawFakeHead(g, who, o = {}, f = 0) {
  // 400x440 design space; head centred at (200, 208), radius 130, bottom tab at ~365.
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  const rot = o.tilt ?? -0.03;
  g.translate(200, 208); g.rotate(rot);
  drawHead(g, who, { ...o, fake: true, expr: 'neutral', blink: false, look: 0 }, f, 130);
  g.restore();
}

export const blinkAt = (f, seed) => {
  const per = 41 + (seed * 17) % 37, ph = (f + seed * 13) % per;
  return ph < 2 ? 1 : 0;
};
