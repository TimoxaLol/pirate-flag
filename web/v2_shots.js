// «Пираты и флаги» v2 — storyboard (23 plans, 67.2 s @ 30 fps) + pure flag choreography.
// No THREE imports: this module is imported by scene.js AND by offline framing simulators.
//
// Rules encoded here:
//   * one shared exterior harbour world ('harbor') + two interior sets ('cabin', 'tavern');
//   * framing is solved ONCE per plan; inside a plan the camera only moves continuously
//     (gentle catmull dolly, linear quintic dolly camTo/lookTo, or scripted camAt/lookAt);
//     angle changes happen ONLY on montage cuts;
//   * fixed lens per plan (scene.js pins zoom = {start: 1, creep: 0});
//   * cast = 2D doodle billboards; all dialogue belongs to the off-screen narrator so no
//     character ever talks; mouths open only for genuine emotional expressions.
export const FPS = 30;
export const TOTAL = 2016;

const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sm = (x) => { x = cl(x); return x * x * x * (x * (x * 6 - 15) + 10); };

// ---------- pure hero-flag choreography (trade hoist → trade high → trade falls → black hoist) ----------
// All numbers are world metres for the hero ship (deck y = 0, main tgTop = 21.5, hoist anchor
// x = 0.24, z = -0.66). The trade flag is hoisted 0.34–4.0 s, stays at the main masthead until
// 34.4 s, drops like a stone 34.4–35.7 s; the black Jolly Roger is broken out at the foremast
// head on the hero from 36.03 s and hoisted to the main masthead by 37.5 s; from 40.8 s the
// fallen trade flag lies on the deck at the foot of the main mast.
export function heroFlagState(sec) {
  const st = {
    tradeVis: false, tradeY: 19.75, blackVis: false, blackY: 19.75, fallenVis: false,
    pennantVis: true, topVis: true,
    tradeScale: 1, tradeYS: 1, tradeFill: 1,
    blackScale: 1, blackYS: 1, blackFill: 1,
    heroOpts: null,
  };
  let tState = null, bState = null;
  if (sec < 34.4) {
    const k = cl((sec - 0.34) / 3.66);
    const sc = 0.22 + 0.78 * sm(cl((sec - 0.34) / 3.1));
    st.tradeVis = true;
    st.tradeY = 1.9 + 17.85 * sm(k);
    st.tradeScale = sc;
    st.tradeYS = 0.45 + 0.55 * sc;
    st.tradeFill = 0.2 + 0.8 * sm(cl((sec - 0.34) / 3.2));
    if (sec < 4.2) tState = { fill: st.tradeFill, ampK: 0.55 + 0.45 * st.tradeFill };
  } else if (sec < 35.7) {
    const p = cl((sec - 34.4) / 1.3);
    st.tradeVis = true;
    st.tradeY = 19.75 - 18.6 * p * p;
    st.tradeFill = 1 - 0.55 * p;          // cloth goes limp as it drops
    tState = { fill: st.tradeFill, ampK: 1 - 0.45 * p };
  }
  if (sec >= 36.03) {
    const kb = cl((sec - 36.03) / 1.47);
    const sc = 0.25 + 0.75 * sm(cl((sec - 36.03) / 1.2));
    st.blackVis = true;
    st.blackY = 2.6 + 17.15 * sm(kb);
    st.blackScale = sc;
    st.blackYS = 0.45 + 0.55 * sc;
    st.blackFill = 0.2 + 0.8 * sm(cl((sec - 36.03) / 1.25));
    if (sec < 37.75) bState = { fill: st.blackFill, ampK: 0.55 + 0.45 * st.blackFill };
  }
  st.fallenVis = sec >= 40.8;
  if (tState || bState) st.heroOpts = { tradeState: tState || undefined, blackState: bState || undefined };
  return st;
}

// Convenience: pure helper used by the P9 look-at (same curve as heroFlagState trade fall).
function tradeFallY(sec) {
  if (sec < 34.4) return 19.75;
  const p = cl((sec - 34.4) / 1.3);
  return 19.75 - 18.6 * p * p;
}
// Black-flag hoist height (same curve as heroFlagState).
function blackHoistY(sec) {
  return 2.6 + 17.15 * sm(cl((sec - 36.03) / 1.47));
}
// Fallen trade flag world corners (centre (0.35, 0.028, 0.25), rot y 0.55, 3.3 × 2.05 m).
export const FALLEN_FLAG = { pos: [0.35, 0.028, 0.25], rotY: 0.55, w: 3.3, h: 2.05 };

const A = (who, pos, o = {}) => ({ who, pos, ...o });

// ---------- the 23 plans ----------
export const SHOTS = [
  // 0: 0.00–4.40 — «Пираты поднимали торговый флаг, и торговые суда сами подпускали их к борту.»
  // Hero deck, low behind the crew: they haul the halyard; the camera tilts up the main mast
  // with the trade flag as it climbs and unfurls to the masthead by 4.0 s.
  { id: 'p0', s: 0, e: 132, set: 'harbor', light: 'morning', fov: 78, heroCalm: true,
    cam: [0, 1.55, 2.92], look: [0.10, 1.42, -1.10],
    bounds: [-1.2, 1.2, 1.2, 2.3, 2.2, 4.2], shadowExtent: 8,
    camAt: (k, u, frame) => {
      const sec = frame / FPS, uu = sm(cl((sec - 1.80) / 1.95));
      return [0.30 * uu, 1.55 + 0.33 * uu, 2.92 + 0.46 * uu];
    },
    lookAt: (k, u, frame) => {
      const sec = frame / FPS, uu = sm(cl((sec - 1.80) / 1.95));
      const uy = sm(cl((sec - 0.62) / 2.9)), ux = sm(cl((sec - 2.02) / 1.78));
      const fy = heroFlagState(sec).tradeY;
      return [0.10 + 2.15 * ux, 1.42 + (Math.max(1.42, fy - 1.25) - 1.42) * uy, -1.10 + 0.35 * uu];
    },
    cast: [
      A('pirateA', [-0.88, 0, -1.34], {
        look: 0.25, lean: 0.03,
        poseKeys: [[0, { R: 'hang', L: 'reach' }], [0.34, { R: 'hold', L: 'reach' }], [0.62, { R: 'hang', L: 'hold' }],
          [0.95, { R: 'hold', L: 'reach' }], [1.25, { R: 'hang', L: 'hold' }], [1.62, { R: 'pointUp', L: 'pointUp' }]],
        exprKeys: [[0, 'smile'], [0.6, 'grin'], [1.7, 'smug'], [2.6, 'proud']],
      }),
      A('pirateB', [1.06, 0, -1.44], {
        look: -0.15,
        poseKeys: [[0, { R: 'reach', L: 'hang' }], [0.34, { R: 'hold', L: 'reach' }], [0.62, { R: 'reach', L: 'hold' }],
          [0.95, { R: 'hold', L: 'reach' }], [1.25, { R: 'reach', L: 'hold' }], [1.62, { R: 'pointUp', L: 'reach' }]],
        exprKeys: [[0, 'grin'], [0.9, 'smile'], [1.7, 'laugh'], [2.8, 'grin']],
      }),
    ] },
  // 1: 4.40–7.87 — «Дело в том, что в море флаг — это не украшение, а документ.»
  // High aerial establishing: the whole coastal harbour, quay, town, fort, lighthouse and the
  // pirate ship (under the trade flag) sailing in with a trader and a fishing smack.
  { id: 'p1', s: 132, e: 236, set: 'harbor', light: 'noon', fov: 64,
    cam: [-22, 22, -52], look: [7, 4, 4], camTo: [-20.2, 21.2, -50.2], lookTo: [7, 4.2, 4],
    bounds: [-32, -10, 15, 30, -62, -40], shadowExtent: 30,
    motion: {
      trader: { from: [2, 0, 0], to: [-8, 2, 0] },
      smack: { from: [10, -4, 0], to: [10, -4, 0] },
      lod6: { from: [10, 32, 0.2], to: [10, 32, 0.2] },
    },
    cast: [] },
  // 2: 7.87–12.30 — «Чёрный флаг с черепом означал: перед тобой пират, беги или готовься к бою.»
  // Macro on the Jolly Roger at the main masthead, crisp against the sky; a gun booms far below.
  { id: 'p2', s: 236, e: 369, set: 'harbor', light: 'noon', fov: 54, flagMode: 'black',
    cam: [3.0, 17.8, -8.4], look: [2.3, 19.9, -0.66], camTo: [2.55, 18.3, -8.55], lookTo: [2.24, 19.82, -0.66],
    bounds: [0.8, 5.2, 16, 20.5, -10.5, -5.2], shadowExtent: 12,
    fx: [{ where: 'hero', side: 1, z: -2.1, t: 11.8, scale: 1.0, life: 2.4 }],
    cast: [] },
  // 3a: 12.30–14.97 — «Поэтому пираты шли под чужим флагом:»
  // Wide harbour view: the pirate ship flying the big trading flag, town and fort behind.
  { id: 'p3a', s: 369, e: 449, set: 'harbor', light: 'noon', fov: 54,
    cam: [-26, 11, -20], look: [0, 10, 0], camTo: [-24.4, 11.4, -18.6], lookTo: [0.4, 10, 0],
    bounds: [-30, -20, 8, 15, -24, -14], shadowExtent: 26,
    motion: { hero: { from: [0, 0, 0], to: [1.4, 1.7, 0] }, trader: { from: [0.6, -0.4, 0], to: [-0.6, -1.2, 0] } },
    cast: [] },
  // 3b: 14.97–16.63 — «торговым, рыбацким»
  // Close catalogue beat: merchantman under trade colours at left, fishing smack with fish flag
  // at right, the pirate ship beyond.
  { id: 'p3b', s: 449, e: 499, set: 'harbor', light: 'noon', fov: 56,
    cam: [4, 10, -32], look: [5.5, 8.4, 0], camTo: [4.25, 10.15, -31.2], lookTo: [5.5, 8.4, 0],
    bounds: [2, 6.5, 8, 12.5, -36, -28], shadowExtent: 26,
    motion: {
      trader: { from: [-5.5, -0.5, 0], to: [-6.1, -0.75, 0] },
      smack: { from: [16.5, -21.5, 0.15], to: [16.2, -21.2, 0.17] },
    },
    cast: [] },
  // 3c: 16.63–17.87 — «или флагом „терпящего бедствие“.»
  // The smack alone, heeling, distress colours clear against the open sea.
  { id: 'p3c', s: 499, e: 536, set: 'harbor', light: 'noon', fov: 46, smackFlag: 'distress',
    cam: [6, 12.5, 11.5], look: [-12.8, 6.1, 19.4], camTo: [5.6, 12.35, 11.75], lookTo: [-12.8, 6.1, 19.4],
    bounds: [3, 9, 10, 15, 8.5, 15], shadowExtent: 22,
    cast: [] },
  // 4: 17.87–20.77 — «Жертва видела мирное судно и не меняла курс.»
  // Golden afternoon: the merchantman under full sail glides across the bay, never altering course.
  { id: 'p4', s: 536, e: 623, set: 'harbor', light: 'golden', fov: 50,
    cam: [2, 11, -42], look: [17.5, 10.6, -2], camTo: [2.6, 11.3, -40.8], lookTo: [17.5, 10.6, -2],
    bounds: [-0.5, 5, 9, 13.5, -46, -38], shadowExtent: 26,
    motion: { trader: { from: [5, 0.5, 0], to: [1, 1.5, 0] } },
    cast: [] },
  // 5: 20.77–24.57 — «Капитаны смеялись: „Пираты под торговым флагом?“»
  // Captain's cabin: the merchant captain and his mate roaring with laughter behind the chart desk.
  { id: 'p5', s: 623, e: 737, set: 'cabin', light: 'cabin', fov: 70,
    cam: [-1.2, 1.7, 2.4], look: [0.05, 1.15, -1.3], camTo: [-1.06, 1.78, 2.55], lookTo: [0.07, 1.17, -1.3],
    bounds: [-2.9, 1.0, 0.6, 2.9, 1.2, 3.1], shadowExtent: 5.5,
    cast: [
      A('merchantCapt', [-0.55, 0, -1.58], {
        look: 0.2,
        poseKeys: [[0, { R: 'table', L: 'table' }], [20.95, { R: 'handsUp', L: 'desk' }], [21.45, { R: 'desk', L: 'handsUp' }],
          [21.95, { R: 'handsUp', L: 'handsUp' }], [22.6, { R: 'desk', L: 'desk' }], [22.95, { R: 'pointUp', L: 'desk' }],
          [23.6, { R: 'wave', L: 'desk' }], [24.25, { R: 'desk', L: 'desk' }]],
        exprKeys: [[0, 'laugh'], [22.55, 'grin'], [23.0, 'smug'], [23.55, 'laugh'], [24.3, 'grin']],
      }),
      A('merchantOf', [0.65, 0, -1.58], {
        look: -0.2,
        poseKeys: [[0, { R: 'desk', L: 'desk' }], [21.05, { R: 'handsUp', L: 'desk' }], [21.55, { R: 'handsUp', L: 'handsUp' }],
          [22.15, { R: 'desk', L: 'handsUp' }], [22.7, { R: 'desk', L: 'desk' }], [23.1, { R: 'pointUp', L: 'desk' }],
          [23.9, { R: 'handsUp', L: 'desk' }], [24.35, { R: 'desk', L: 'desk' }]],
        exprKeys: [[0, 'laugh'], [22.6, 'grin'], [23.1, 'laugh'], [24.0, 'grin']],
      }),
    ] },
  // 6: 24.57–27.00 — «„Да это просто купцы с плохой репутацией“.»
  // Overhead on the desk: the painted flag-code chart, lamp, quill, books and brass telescope.
  { id: 'p6', s: 737, e: 810, set: 'cabin', light: 'cabin', fov: 66,
    cam: [-0.1, 2.8, 0.35], look: [-0.34, 0.93, -0.98], camTo: [-0.15, 2.68, 0.2], lookTo: [-0.34, 0.93, -1.0],
    bounds: [-1.4, 1.2, 2.2, 3.05, -0.5, 1.2], shadowExtent: 4.5,
    cast: [] },
  // 7: 27.00–29.70 — «„Может, они ещё и рыбу нам продадут?“»
  // Reverse cabin angle: the old fisherman offering a fat fish, the captain waving him off.
  { id: 'p7', s: 810, e: 891, set: 'cabin', light: 'cabin', fov: 70,
    cam: [1.2, 1.72, 2.55], look: [0.11, 1.2, -1.3], camTo: [1.06, 1.79, 2.68], lookTo: [0.12, 1.22, -1.32],
    bounds: [-0.8, 2.9, 0.6, 2.9, 1.2, 3.1], shadowExtent: 5.5,
    cast: [
      A('fisherman', [-0.5, 0, -1.58], {
        look: 0.3, prop: 'fish', propSide: 'R',
        poseKeys: [[0, { R: 'hold', L: 'hang' }], [27.05, { R: 'pointFwd', L: 'hang' }], [27.75, { R: 'hold', L: 'hang' }],
          [28.15, { R: 'pointUp', L: 'hang' }], [28.75, { R: 'hold', L: 'hang' }], [29.15, { R: 'hold', L: 'pointUp' }]],
        exprKeys: [[0, 'grin'], [27.5, 'smile'], [28.2, 'grin'], [29.15, 'laugh']],
      }),
      A('merchantCapt', [0.72, 0, -1.58], {
        look: -0.25,
        poseKeys: [[0, { R: 'desk', L: 'desk' }], [27.1, { R: 'desk', L: 'pointFwd' }], [27.75, { R: 'pointUp', L: 'desk' }],
          [28.4, { R: 'desk', L: 'desk' }], [28.95, { R: 'handsUp', L: 'desk' }]],
        exprKeys: [[0, 'grin'], [27.2, 'curious'], [28.0, 'doubt'], [28.95, 'smile'], [29.4, 'smug']],
      }),
    ] },
  // 8: 29.70–32.77 — «Но через час „торговое судно“ подходило ближе.»
  // High golden-hour angle: the pirate ship under the trade flag bears down on the trader;
  // the deck bell clangs as it surges past.
  { id: 'p8', s: 891, e: 983, set: 'harbor', light: 'golden', fov: 58,
    cam: [-8, 24, -48], look: [8, 5, 2], camTo: [-7.3, 23.4, -47.2], lookTo: [8, 5, 2],
    bounds: [-12, -4, 20, 27, -52, -43], shadowExtent: 30,
    motion: {
      hero: { from: [5, 10, 0], to: [-3, -2, 0] },
      trader: { from: [-6, 0, 0.4], to: [-3, -1, -0.9] },
    },
    cast: [] },
  // 9: 32.77–35.77 — «На мачте дёргали верёвку — и торговый флаг падал.»
  // Hero deck: the crew heaves on the halyard; the camera tilts up the mast, then whips down
  // after the trade flag as it drops to the planks and the crew throws up their arms.
  { id: 'p9', s: 983, e: 1073, set: 'harbor', light: 'golden', fov: 84, heroCalm: true,
    cam: [-0.9, 1.98, 3.5], look: [2.1, 18.59, -0.75],
    bounds: [-2.4, 0.4, 1.25, 2.4, 2.5, 4.1], shadowExtent: 9,
    camAt: (k, u, frame) => {
      const sec = frame / FPS, u1 = sm(cl((sec - 34.15) / 1.45));
      return [-0.9 - 0.30 * u1, 1.98 - 0.33 * u1, 3.5 - 0.30 * u1];
    },
    lookAt: (k, u, frame) => {
      const sec = frame / FPS, uy = sm(cl((sec - 34.35) / 1.3)), ux = sm(cl((sec - 34.15) / 1.15));
      const fy = tradeFallY(sec);
      return [2.1 - 1.3 * ux, Math.max(1.55, 0.5 + 0.916 * fy), -0.75 - 0.05 * ux];
    },
    cast: [
      A('pirateA', [-0.50, 0, -1.08], {
        look: 0.1,
        poseKeys: [[0, { R: 'reach', L: 'reach' }], [33.3, { R: 'hold', L: 'reach' }], [33.56, { R: 'reach', L: 'hold' }],
          [33.8, { R: 'hold', L: 'reach' }], [34.06, { R: 'reach', L: 'hold' }], [34.42, { R: 'pointUp', L: 'pointUp' }],
          [34.78, { R: 'handsUp', L: 'handsUp' }], [35.38, { R: 'pointUp', L: 'hang' }]],
        exprKeys: [[0, 'stern'], [33.4, 'smug'], [34.35, 'raised'], [34.72, 'shock'], [35.35, 'grin']],
      }),
      A('pirateB', [1.02, 0, -1.32], {
        look: -0.2,
        poseKeys: [[0, { R: 'hold', L: 'hold' }], [33.45, { R: 'pointUp', L: 'hold' }], [34.0, { R: 'hold', L: 'hold' }],
          [34.42, { R: 'pointUp', L: 'pointUp' }], [34.82, { R: 'handsUp', L: 'hold' }], [35.38, { R: 'pointUp', L: 'hang' }]],
        exprKeys: [[0, 'grin'], [34.35, 'raised'], [34.76, 'shock'], [35.4, 'laugh']],
      }),
    ] },
  // 10: 35.77–37.70 — «На его месте поднимался чёрный.»
  // Low on the hero's forward deck, looking up the main mast: the black Jolly Roger is
  // broken out at the foot and climbs the mast, the camera follows it up.
  { id: 'p10', s: 1073, e: 1131, set: 'harbor', light: 'sunset', fov: 56,
    cam: [1.4, 1.55, -4.8], look: [0.45, 2.4, -0.66],
    bounds: [0.2, 2.6, 1.25, 2.6, -5.6, -4.0], shadowExtent: 10,
    camAt: (k, u, frame) => {
      const sec = frame / FPS, uC = sm(cl((sec - 36.0) / 1.5));
      return [1.4 - 0.14 * uC, 1.55 + 0.24 * uC, -4.8 + 0.28 * uC];
    },
    lookAt: (k, u, frame) => {
      const sec = frame / FPS, uC = sm(cl((sec - 36.0) / 1.5));
      const by = blackHoistY(sec);
      return [0.45 + 1.8 * Math.pow(uC, 0.6), Math.max(2.4, by - 0.15 - 0.85 * (1 - uC)), -0.66];
    },
    cast: [] },
  // 11: 37.70–40.80 — «Было уже поздно: расстояние сократилось до броска.»
  // Two ships bow to bow at sunset: the pirate ship fires a warning gun, flame and powder
  // smoke roll out, the merchantman shudders.
  { id: 'p11', s: 1131, e: 1224, set: 'harbor', light: 'sunset', fov: 58,
    cam: [-14, 5, -36], look: [5.5, 8, -1], camTo: [-13.0, 5.4, -35.0], lookTo: [5.5, 8, -1],
    bounds: [-18, -10, 3, 7.5, -40, -32], shadowExtent: 26,
    motion: { trader: { from: [-11.4, 2.6, -0.80], to: [-9.5, 1.5, -0.92], knockAt: 2.53 } },
    fx: [{ where: 'hero', side: -1, z: -2.1, t: 40.23, scale: 1.12, life: 3.0 }],
    cast: [] },
  // 12: 40.80–44.80 — «И вот здесь самое странное: пираты не гнались за кораблями.»
  // Calm golden hero deck: the captain watches through his spyglass, crew relaxed, the
  // fallen trade flag lying at their feet.
  { id: 'p12', s: 1224, e: 1344, set: 'harbor', light: 'golden', fov: 76, heroCalm: true,
    cam: [0, 1.55, 2.92], look: [0.02, 1.25, -1.1], camTo: [0.12, 1.66, 3.12], lookTo: [0.06, 1.3, -1.16],
    bounds: [-0.8, 0.9, 1.2, 2.2, 2.4, 4.0], shadowExtent: 8,
    cast: [
      A('pirateCapt', [-0.94, 0, -1.2], {
        look: 0.35, prop: 'spyglass', propSide: 'L',
        poseKeys: [[0, { R: 'hang', L: 'cup' }], [41.4, { R: 'cross', L: 'cup' }], [42.75, { R: 'pointFwd', L: 'cup' }],
          [43.2, { R: 'hang', L: 'cup' }], [44.2, { R: 'cross', L: 'cup' }]],
        exprKeys: [[0, 'smug'], [41.85, 'curious'], [42.85, 'smug'], [43.7, 'grin']],
      }),
      A('pirateA', [1.02, 0, -1.3], {
        look: -0.25,
        poseKeys: [[0, { R: 'cross', L: 'cross' }], [41.8, { R: 'shrug', L: 'shrug' }], [42.6, { R: 'cross', L: 'cross' }],
          [43.2, { R: 'pointFwd', L: 'cross' }], [44.25, { R: 'handsUp', L: 'cross' }]],
        exprKeys: [[0, 'smile'], [41.8, 'curious'], [42.65, 'smug'], [43.35, 'grin'], [44.3, 'laugh']],
      }),
    ] },
  // 13: 44.80–47.73 — «Они заставляли корабли сами подойти к ним.»
  // High over the bay: the merchantman turns hard and bears down on the pirate ship.
  { id: 'p13', s: 1344, e: 1432, set: 'harbor', light: 'sunset', fov: 60,
    cam: [-4, 21, -38], look: [6.5, 4.5, 0], camTo: [-3.2, 20.4, -36.8], lookTo: [6.5, 4.5, 0],
    bounds: [-9, 1, 18, 24, -44, -33], shadowExtent: 30,
    motion: { trader: { from: [-1.2, -4.2, -0.30], to: [-6.5, 1.5, -0.95] } },
    cast: [] },
  // 14: 47.73–51.87 — «Это как если бы грабитель стучался в дверь не с оружием, а с пиццей.»
  // Harbour tavern on a bright noon: masked robber on the step, knocking politely with one hand
  // and holding a pizza box in the other under the «ТАВЕРНА У ПРИЧАЛА» sign.
  { id: 'p14', s: 1432, e: 1556, set: 'tavern', light: 'noon', fov: 64,
    cam: [0.74, 1.88, 4.74], look: [0.95, 1.72, -1.18], camTo: [0.82, 1.9, 4.62], lookTo: [0.96, 1.72, -1.18],
    bounds: [-0.2, 2.2, 1.3, 2.4, 3.3, 5.3], shadowExtent: 6.5,
    cast: [
      A('robber', [0.62, 0.22, -0.62], {
        look: -0.2, prop: 'pizza', propSide: 'R',
        poseKeys: [[0, { R: 'carry', L: 'desk' }], [48.85, { R: 'carry', L: 'reach' }], [49.28, { R: 'carry', L: 'hold' }],
          [49.44, { R: 'carry', L: 'reach' }], [49.68, { R: 'carry', L: 'hold' }], [49.88, { R: 'carry', L: 'reach' }],
          [50.15, { R: 'hold', L: 'reach' }], [50.6, { R: 'hold', L: 'hang' }], [51.35, { R: 'hold', L: 'hang' }]],
        exprKeys: [[0, 'neutral'], [48.4, 'smug'], [49.45, 'grin'], [50.35, 'smile'], [51.35, 'smug']],
      }),
    ] },
  // 15: 51.87–55.70 — «Капитаны думали, что флаг говорит, кто перед ними.»
  // Cabin, slightly high angle: both merchants over the chart, the captain lecturing confidently.
  { id: 'p15', s: 1556, e: 1670, set: 'cabin', light: 'cabin', fov: 74,
    cam: [-0.8, 2.05, 1.85], look: [0.02, 1.0, -1.3], camTo: [-0.73, 1.97, 1.72], lookTo: [0.0, 0.98, -1.3],
    bounds: [-2.6, 1.0, 0.8, 2.9, 1.0, 2.6], shadowExtent: 5.5,
    cast: [
      A('merchantCapt', [-0.52, 0, -1.58], {
        look: 0.2,
        poseKeys: [[0, { R: 'desk', L: 'desk' }], [52.0, { R: 'pointUp', L: 'desk' }], [52.9, { R: 'pointUp', L: 'pointUp' }],
          [53.65, { R: 'pointUp', L: 'desk' }], [54.75, { R: 'desk', L: 'pointUp' }], [55.3, { R: 'desk', L: 'desk' }]],
        exprKeys: [[0, 'smug'], [52.1, 'proud'], [53.1, 'grin'], [53.65, 'stern'], [54.8, 'smile'], [55.3, 'smug']],
      }),
      A('merchantOf', [0.66, 0, -1.58], {
        look: -0.2,
        poseKeys: [[0, { R: 'desk', L: 'desk' }], [53.2, { R: 'pointUp', L: 'desk' }], [54.0, { R: 'cup', L: 'desk' }],
          [55.0, { R: 'desk', L: 'desk' }]],
        exprKeys: [[0, 'curious'], [52.3, 'smile'], [53.2, 'grin'], [53.7, 'raised'], [54.4, 'curious'], [55.2, 'smile']],
      }),
    ] },
  // 16: 55.70–58.73 — «А пираты использовали флаг как маску.»
  // Sunset hero deck: the pirate captain brandishes his cutlass under the black flag, the crew
  // roaring with laughter; the fallen trade flag still at their feet.
  { id: 'p16', s: 1670, e: 1761, set: 'harbor', light: 'sunset', fov: 76, heroCalm: true,
    cam: [0, 1.55, 2.92], look: [0.02, 1.25, -1.1], camTo: [0.14, 1.68, 3.12], lookTo: [0.08, 1.32, -1.12],
    bounds: [-0.8, 0.9, 1.2, 2.2, 2.4, 4.0], shadowExtent: 8,
    cast: [
      A('pirateCapt', [-0.94, 0, -1.2], {
        look: 0.2, prop: 'cutlass', propSide: 'R',
        poseKeys: [[0, { R: 'hold', L: 'hang' }], [56.0, { R: 'pointUp', L: 'hang' }], [56.8, { R: 'pointUp', L: 'cross' }],
          [57.7, { R: 'pointUp', L: 'pointFwd' }], [58.3, { R: 'pointUp', L: 'hang' }]],
        exprKeys: [[0, 'smug'], [56.05, 'proud'], [57.1, 'smug'], [57.75, 'grin'], [58.2, 'laugh']],
      }),
      A('pirateB', [1.02, 0, -1.3], {
        look: -0.2,
        poseKeys: [[0, { R: 'cross', L: 'cross' }], [56.2, { R: 'pointUp', L: 'cross' }], [57.0, { R: 'cross', L: 'cross' }],
          [57.7, { R: 'handsUp', L: 'pointUp' }], [58.25, { R: 'handsUp', L: 'cross' }]],
        exprKeys: [[0, 'grin'], [56.2, 'laugh'], [57.0, 'grin'], [57.7, 'laugh'], [58.4, 'grin']],
      }),
    ] },
  // 17: 58.73–60.83 — «Флаг не защищал — он обманывал.»
  // Tight close-up of the black Jolly Roger from the lee side, lit by the low sunset.
  { id: 'p17', s: 1761, e: 1824, set: 'harbor', light: 'sunset', fov: 54,
    cam: [3.1, 17.9, 7.4], look: [2.1, 19.75, -0.66], camTo: [2.7, 18.35, 7.6], lookTo: [2.2, 19.78, -0.66],
    bounds: [0.8, 5.2, 16, 20.5, 5.2, 9.0], shadowExtent: 12,
    cast: [] },
  // 18: 60.83–63.03 — «На палубе лежал торговый флаг, а»
  // Low close-up of the fallen trade flag crumpled on the hero deck at the foot of the main mast.
  { id: 'p18', s: 1824, e: 1891, set: 'harbor', light: 'sunset', fov: 52,
    cam: [3.0, 3.6, 7.8], look: [2.45, 0.0, 0.35], camTo: [2.82, 3.2, 7.05], lookTo: [2.45, 0.03, 0.38],
    bounds: [1.8, 3.8, 2.7, 4.1, 6.2, 8.6], shadowExtent: 7,
    cast: [] },
  // 19a: 63.03–64.13 — «а над мачтой уже»
  // Proud captain and crew on the sunset deck; the camera begins to tilt up the main mast...
  { id: 'p19a', s: 1891, e: 1924, set: 'harbor', light: 'sunset', fov: 78, heroCalm: true,
    cam: [0, 1.62, 3.05], look: [0.08, 1.35, -1.05],
    bounds: [-0.6, 0.5, 1.3, 2.6, 2.4, 3.6], shadowExtent: 9,
    camAt: (k, u, frame) => {
      const sec = frame / FPS, uu = sm(cl((sec - 63.25) / 0.85));
      return [0 + 0.16 * uu, 1.62 + 0.20 * uu, 3.05 + 0.16 * uu];
    },
    lookAt: (k, u, frame) => {
      const sec = frame / FPS, uu = sm(cl((sec - 63.28) / 0.82)), ux = sm(cl((sec - 63.74) / 0.38));
      return [0.08 + 0.72 * ux, 1.35 + 5.9 * uu, -1.05 + 0.25 * uu];
    },
    cast: [
      A('pirateCapt', [-0.92, 0, -1.2], {
        look: 0.2, prop: 'spyglass', propSide: 'L',
        poseKeys: [[0, { R: 'cross', L: 'cup' }], [63.45, { R: 'pointUp', L: 'cup' }], [63.95, { R: 'cross', L: 'cup' }]],
        exprKeys: [[0, 'proud'], [63.5, 'laugh'], [63.9, 'grin']],
      }),
      A('pirateA', [0.98, 0, -1.3], {
        look: -0.2,
        poseKeys: [[0, { R: 'handsUp', L: 'cross' }], [63.45, { R: 'pointUp', L: 'handsUp' }], [63.8, { R: 'handsUp', L: 'handsUp' }]],
        exprKeys: [[0, 'laugh'], [63.6, 'grin'], [63.85, 'laugh']],
      }),
    ] },
  // 19b: 64.13–67.20 — «...развевался чёрный.»
  // Cut to the black Jolly Roger streaming at the main masthead from the bow quarter, backlit
  // by the sunset; a slow push-in holds on the flag to the end of the film.
  { id: 'p19b', s: 1924, e: TOTAL, set: 'harbor', light: 'sunset', fov: 46,
    cam: [7.6, 15.2, -7.9], look: [2.24, 19.35, -0.66], camTo: [7.2, 15.9, -7.1], lookTo: [2.25, 19.42, -0.66],
    bounds: [5.5, 9.5, 13.5, 17.5, -9.5, -5.5], shadowExtent: 12,
    cast: [] },
];
