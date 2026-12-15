// The experimental bestiary's beasts, on the sculpt kit (kit.js: SDF sculpt -> skinned low-poly mesh -> hand-painted
// pixel page, procedural key clips). Oddworld-minded: believable weight and anatomy, one or two traits pushed for
// character, weathered lived-in surfaces, real faces (no cartoon eyes). Each is built once, cached, and cloned.
//   karkinos        Hera's crab: a barnacled domed carapace, eye stalks, one oversized crusher claw, eight walking legs
//   boar            the Erymanthian Boar: a mountain of shoulder hump and bristle ridge, long snout, up-curled tusks
//   teumessian_fox  a lean russet fox with huge ears and an enormous brush of a tail, black stockings, a sly long face
//   salamander      a giant fire salamander: charcoal hide split by glowing ember cracks, flat head, sprawled legs
//   stymphalian     a heron-tall bird of hammered bronze: blade feathers, a spear beak, scaly legs, metal wings
//   bronze_bull     Khalkotauros: a riveted bronze bull with a furnace glowing through every seam, nostrils and maw
//   ladon           the hundred-voiced serpent of the Hesperides, coiled round a stump that bears three golden apples
import { K, THREE, hex, quadRows, sculptQuad, asset, cageAsset, createGeneric, curved, rigidSkinned, add, fallSide } from './kit.js';
import { quadCage, WOLF_DEF, eyeMat, eyeGeo, ramp, flow, feather, FE, lowN, mixq, sst, v3, lipY, jawTop, loop, F4, mir, sweep, PROF, chainWeights, eyePair } from './wolf.js';

const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const J = (rows) => Object.fromEntries(rows.map(([n, , p]) => [n, p]));

// ================================================================== KARKINOS (crab)
// Hera's crab as an authored cage (wolf.js sweep): a broad pie-crust carapace (wider than long, domed over the gastric
// region, a sharp toothed anterolateral rim), stalked eyes rising from their orbits, a mouth frame of flat maxilliped plates,
// four pairs of jointed walking legs (a flattened merus up to a knee above the rim, carpus and propodus down to a pointed
// dactyl) and folded chelipeds held before the mouth: the right one the crusher, both black-fingered. A few barnacles.
const CLEG = [[0.15, 0.66, 0.88], [0.01, 0.22, 0.94], [-0.13, -0.24, 0.92], [-0.25, -0.7, 0.8]]; // [root z, plan angle (+ = forward), length]
const legPts = (i, s = 1) => {
  const [z, a, k] = CLEG[i]; const D = [Math.cos(a) * s, 0, Math.sin(a)]; const R = [0.4 * s, 0.5, z]; const K = v3.add(R, v3.mul(D, 0.38 * k)); K[1] = 0.7;
  const A = v3.add(K, v3.mul(D, 0.22 * k)); A[1] = 0.25; const T = v3.add(A, v3.mul(D, 0.1 * k)); T[1] = 0.004; return { D, R, K, A, T, side: [-D[2], 0, D[0]] };
};
const chel = (s) => { const k = s < 0 ? 1.55 : 1.15; const f = s < 0 ? 0.04 : -0.04; const m1 = [0.28 * s, 0.49, 0.28], m2 = [0.5 * s, 0.5, 0.42 + f * 0.5], cj = [0.42 * s, 0.52, 0.56 + f]; const dir = v3.norm([-0.85 * s, 0.06, 0.55]); const pe = v3.add(cj, v3.mul(dir, 0.24 * k)); return { k, m1, m2, cj, dir, pe, ph: v3.add(pe, [0, 0.04 * k, 0], v3.mul(dir, -0.01 * k)) }; };
const CRAB = (() => {
  const rows = [['root', null, [0, 0, 0]], ['body', 'root', [0, 0.52, 0]], ['eye_L', 'body', [0.1, 0.63, 0.35]], ['eye_R', 'body', [-0.1, 0.63, 0.35]], ['mouth', 'body', [0, 0.49, 0.4]]];
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
    const C = chel(s); rows.push(['carm1' + L, 'body', C.m1], ['carm2' + L, 'carm1' + L, C.m2], ['claw' + L, 'carm2' + L, C.cj], ['pincer' + L, 'claw' + L, C.ph]);
    for (let i = 0; i < 4; i++) { const G = legPts(i, s); rows.push(['leg' + i + 'a' + L, 'body', G.R], ['leg' + i + 'b' + L, 'leg' + i + 'a' + L, G.K], ['leg' + i + 'c' + L, 'leg' + i + 'b' + L, G.A]); }
  }
  return rows;
})();
const CJ = J(CRAB);
// carapace loops front to back: [z, half-width, top, rim, belly, rim tooth]
const CARA = [[-0.4, 0.17, 0.585, 0.555, 0.47, 0], [-0.36, 0.29, 0.645, 0.575, 0.445, 0], [-0.29, 0.4, 0.7, 0.59, 0.43, 0], [-0.2, 0.48, 0.74, 0.6, 0.42, 0], [-0.1, 0.535, 0.765, 0.605, 0.415, 0],
  [-0.02, 0.555, 0.775, 0.61, 0.415, 0.025], [0.04, 0.555, 0.778, 0.612, 0.415, 0], [0.09, 0.545, 0.776, 0.614, 0.418, 0.035], [0.14, 0.52, 0.77, 0.615, 0.42, 0], [0.185, 0.49, 0.762, 0.616, 0.425, 0.04],
  [0.225, 0.455, 0.75, 0.616, 0.43, 0], [0.26, 0.415, 0.738, 0.615, 0.437, 0.045], [0.293, 0.37, 0.724, 0.614, 0.445, 0], [0.322, 0.32, 0.71, 0.612, 0.452, 0.045], [0.348, 0.27, 0.695, 0.61, 0.46, 0],
  [0.37, 0.215, 0.68, 0.608, 0.47, 0.04], [0.392, 0.16, 0.66, 0.605, 0.485, 0], [0.41, 0.09, 0.64, 0.6, 0.5, 0.03]];
const caraRing = ([z, W, T, R, B, th]) => { const H = [[0, T, z], [0.38 * W, T - (T - R) * 0.1, z], [0.7 * W, R + (T - R) * 0.52, z], [0.9 * W, R + (T - R) * 0.18, z], [W * (1 + th), R, z + th * 0.6], [0.88 * W, R - (R - B) * 0.32, z], [0.52 * W, B + (R - B) * 0.04, z]]; return [...H, [0, B, z], ...mir(H.slice(1)).reverse()]; };
const BARN = [[0.2, -0.16, 0.034], [0.28, 0.02, 0.026], [0.09, -0.27, 0.03], [-0.3, -0.07, 0.024], [-0.15, -0.23, 0.03], [-0.36, -0.2, 0.02]];
const EYE_TIP = [0.128, 0.725, 0.405];
function crabBuild(C) {
  C.loft(CARA.map((r) => ({ pts: caraRing(r), w: 'body', c: [0, (r[2] + r[4]) / 2, r[0]] })), { start: 'flat', end: [0, 0.6, 0.428] });
  for (const [x, z, r] of BARN) { const y = 1.2 - C.ray([x, 1.2, z], [0, -1, 0]); sweep(C, [{ p: [x, y - 0.016, z], w: r, h: r }, { p: [x, y + 0.012, z], w: r * 0.8, h: r * 0.8 }, { p: [x, y + 0.026, z], w: r * 0.5, h: r * 0.5 }], { side: [1, 0, 0], prof: PROF.hex, b: 'body', start: null }); }
  sweep(C, [{ p: [0, 0.556, 0.404], w: 0.074, h: 0.012 }, { p: [0, 0.505, 0.408], w: 0.07, h: 0.014 }, { p: [0, 0.462, 0.392], w: 0.056, h: 0.012 }], { up: [0, 0, 1], prof: PROF.hex, b: 'mouth' }); // the maxilliped plates
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
    const m = (p) => [p[0] * s, p[1], p[2]]; const E = 'eye' + L; // the eye stalk and its dark bulb
    sweep(C, [{ p: m([0.09, 0.6, 0.33]), w: 0.022, h: 0.022 }, { p: m([0.105, 0.655, 0.37]), w: 0.02, h: 0.02 }, { p: m([0.12, 0.703, 0.395]), w: 0.017, h: 0.017 }, { p: m([0.126, 0.72, 0.402]), w: 0.03, h: 0.028 }, { p: m([0.131, 0.742, 0.413]), w: 0.026, h: 0.024 }], { side: [1, 0, 0], prof: PROF.hex, b: E, end: m([0.134, 0.757, 0.42]) });
    for (let i = 0; i < 4; i++) { // walking legs: coxa, flattened merus, knee, carpus, propodus, dactyl
      const G = legPts(i, s); const a = 'leg' + i + 'a' + L, b = 'leg' + i + 'b' + L, c = 'leg' + i + 'c' + L; const RK = (t) => lerp3(G.R, G.K, t), KA = (t) => lerp3(G.K, G.A, t);
      sweep(C, [{ p: v3.add(G.R, v3.mul(G.D, -0.07)), w: 0.044, h: 0.05, b: a }, { p: v3.add(G.R, v3.mul(G.D, 0.03)), w: 0.04, h: 0.052, b: a }, { p: RK(0.2), w: 0.038, h: 0.07, b: a }, { p: RK(0.56), w: 0.042, h: 0.082, b: a }, { p: RK(0.9), w: 0.036, h: 0.066, b: a },
        { p: G.K, w: 0.025, h: 0.042, b: [[a, 0.5], [b, 0.5]] }, { p: KA(0.2), w: 0.027, h: 0.048, b }, { p: KA(0.62), w: 0.024, h: 0.044, b }, { p: KA(0.96), w: 0.02, h: 0.032, b: [[b, 0.5], [c, 0.5]] }, { p: lerp3(G.A, G.T, 0.4), w: 0.017, h: 0.023, b: c }],
      { side: G.side, prof: PROF.hex, end: G.T });
    }
    const K = chel(s), k = K.k, k2 = 1 + (k - 1) * 0.5, A1 = 'carm1' + L, A2 = 'carm2' + L, CW = 'claw' + L; const D = K.dir, at = (t, y = 0) => v3.add(K.pe, v3.mul(D, t * k), [0, y * k, 0]), ap = (t, y = 0) => v3.add(K.ph, v3.mul(D, t * k), [0, y * k, 0]);
    sweep(C, [{ p: v3.add(K.m1, [-0.03 * s, 0, -0.02]), w: 0.035, h: 0.04, b: A1 }, { p: lerp3(K.m1, K.m2, 0.4), w: 0.04 * k2, h: 0.05 * k2, b: A1 }, { p: lerp3(K.m1, K.m2, 0.85), w: 0.036 * k2, h: 0.046 * k2, b: A1 },
      { p: K.m2, w: 0.03 * k2, h: 0.036 * k2, b: [[A1, 0.5], [A2, 0.5]] }, { p: lerp3(K.m2, K.cj, 0.5), w: 0.04 * k2, h: 0.044 * k2, b: A2 }, { p: K.cj, w: 0.034 * k2, h: 0.04 * k2, b: [[A2, 0.5], [CW, 0.5]] }], { prof: PROF.hex });
    sweep(C, [{ p: v3.add(K.cj, v3.mul(D, -0.02)), w: 0.04 * k, h: 0.05 * k }, { p: at(-0.2), w: 0.056 * k, h: 0.078 * k }, { p: at(-0.11), w: 0.064 * k, h: 0.094 * k }, { p: at(-0.03), w: 0.06 * k, h: 0.088 * k }, { p: K.pe, w: 0.05 * k, h: 0.07 * k }], { prof: PROF.oct, b: CW }); // the palm
    sweep(C, [{ p: at(-0.03, -0.032), w: 0.034 * k, h: 0.032 * k }, { p: at(0.06, -0.027), w: 0.028 * k, h: 0.027 * k }, { p: at(0.12, -0.015), w: 0.02 * k, h: 0.02 * k }], { prof: PROF.hex, b: CW, end: at(0.17, 0) }); // fixed finger
    sweep(C, [{ p: ap(-0.02), w: 0.032 * k, h: 0.03 * k }, { p: ap(0.06, -0.006), w: 0.027 * k, h: 0.026 * k }, { p: ap(0.12, -0.02), w: 0.02 * k, h: 0.019 * k }], { prof: PROF.hex, b: 'pincer' + L, end: ap(0.175, -0.038) }); // the dactyl
  }
}
const CX = { shell: hex('#8e3a22'), deep: hex('#62261a'), rim: hex('#b25c34'), under: hex('#dcc6a0'), underD: hex('#b99c78'), joint: hex('#e3caa2'), tip: hex('#1e1614'), barn: hex('#c4bdaa'), barnD: hex('#4c463c'), eye: hex('#141013'), stalk: hex('#c48656'), mouth: hex('#9a4a30') };
function crabPaint(c, o) {
  const b = c.b, ax = Math.abs(c.x), L_ = c.x >= 0 ? '_L' : '_R'; const n1 = lowN(c, 7) - 0.5; let col = CX.shell, L = 0.5 + c.ny * 0.04 + (lowN(c, 13) - 0.5) * 0.05; o.ro = 0.5;
  const legCol = () => mixq(CX.under, CX.shell, sst(-0.4, 0.1, c.ny + n1 * 0.3), 2);
  if (b === 'body') {
    const bn = BARN.find(([x, z, r]) => Math.hypot(c.x - x, c.z - z) < r * 1.08 && c.y > 0.64);
    if (bn) { col = c.ny > 0.85 && Math.hypot(c.x - bn[0], c.z - bn[1]) < bn[2] * 0.52 ? CX.barnD : CX.barn; o.ro = 0.9; }
    else if (c.ny < -0.2 || c.y < 0.575) col = mixq(CX.under, CX.underD, sst(0.3, 0.6, ax / 0.5 + n1 * 0.3), 2);
    else {
      const t = (c.y - 0.6) / 0.175 + n1 * 0.35; col = t < 0.1 ? CX.rim : mixq(CX.shell, CX.deep, sst(0.5, 0.85, t), 2);
      const gz = 0.1 - 1.3 * c.x * c.x; if (c.ny > 0.55 && ((Math.abs(c.z - gz) < 0.007 && ax < 0.3) || (Math.abs(ax - 0.13) < 0.006 && c.z > gz && c.z < 0.3))) L -= 0.09; // the cervical and gastric grooves
      if (t < 0.1 && c.z > -0.05 && c.ny > -0.2 && lowN(c, 40) > 0.62) col = CX.deep; // dark-tipped rim teeth
    }
  } else if (b.startsWith('eye')) { if (Math.hypot(ax - EYE_TIP[0], c.y - EYE_TIP[1], c.z - EYE_TIP[2]) < 0.034) { col = CX.eye; o.ro = 0.15; L = 0.45 + c.ny * 0.1; } else col = CX.stalk; }
  else if (b === 'mouth') col = CX.mouth;
  else if (b.startsWith('leg')) {
    col = legCol(); const kn = CJ[b.slice(0, 4) + 'b' + L_], an = CJ[b.slice(0, 4) + 'c' + L_];
    if (Math.hypot(c.x - kn[0], c.y - kn[1], c.z - kn[2]) < 0.03 || Math.hypot(c.x - an[0], c.y - an[1], c.z - an[2]) < 0.022) col = CX.joint;
    if (b[4] === 'c') col = mixq(col, CX.tip, sst(0.17, 0.07, c.y), 2);
  } else if (b.startsWith('carm')) col = legCol();
  else { // the palm and fingers: red above, cream below, black fingers
    const K = chel(c.x >= 0 ? 1 : -1); const d = v3.dot(v3.sub([c.x, c.y, c.z], K.pe), K.dir); col = mixq(CX.under, mixq(CX.shell, CX.deep, sst(0.3, 0.9, c.ny + n1 * 0.4), 2), sst(-0.45, 0.05, c.ny + n1 * 0.3), 2);
    if (d > -0.02 * K.k) col = mixq(col, CX.tip, sst(0.0, 0.05 * K.k, d + n1 * 0.02), 2);
  }
  ramp(col, L, o.col);
}
const crabA = () => cageAsset('karkinos', { bones: CRAB, build: crabBuild, paint: crabPaint, atlas: 512, maxChart: 0.025, woundScale: 0.6, woundOk: (p, b) => (b === 'body' && p[1] > 0.6) || b.startsWith('carm') || b === 'claw_L' || b === 'claw_R' });
const legs = (P, f) => { for (let i = 0; i < 4; i++) for (const [s, L] of [[1, '_L'], [-1, '_R']]) f(P, i, s, L); };
const CRAB_CLIPS = {
  attack: [[0, {}], [0.3, { _pos: [0, 0.06, -0.12], body: [-0.15, 0, 0], carm1_L: [-0.6, 0.4, 0.3], carm1_R: [-0.6, -0.4, -0.3], carm2_L: [-0.5, 0, 0], carm2_R: [-0.5, 0, 0], pincer_L: [-0.6, 0, 0], pincer_R: [-0.7, 0, 0] }],
    [0.42, { _pos: [0, -0.02, 0.32], body: [0.12, 0, 0], carm1_L: [0.4, -0.25, -0.1], carm1_R: [0.45, 0.25, 0.1], carm2_L: [0.3, 0, 0], carm2_R: [0.3, 0, 0], pincer_L: [0.25, 0, 0], pincer_R: [0.3, 0, 0] }],
    [0.62, { _pos: [0, 0, 0.18], carm1_L: [0.2, 0, 0], carm1_R: [0.2, 0, 0], pincer_L: [-0.3, 0, 0], pincer_R: [-0.4, 0, 0] }], [0.95, {}]],
  cast: [[0, {}], [0.35, { _pos: [0, -0.12, 0], body: [0.1, 0, 0], carm1_L: [0.3, 0.5, 0.2], carm1_R: [0.3, -0.5, -0.2], carm2_L: [0.6, 0, 0], carm2_R: [0.6, 0, 0] }], [0.9, { _pos: [0, -0.12, 0], carm1_L: [0.3, 0.5, 0.2], carm1_R: [0.3, -0.5, -0.2] }], [1.3, {}]],
  hurt: [[0, {}], [0.1, { _pos: [0, 0.05, -0.18], body: [-0.2, 0.15, 0.1], eye_L: [-0.5, 0, 0], eye_R: [-0.5, 0, 0], carm1_L: [-0.4, 0.3, 0.3], carm1_R: [-0.4, -0.3, -0.3] }], [0.35, { body: [0.05, -0.05, 0] }], [0.7, {}]],
  die: [[0, {}], [0.2, { body: [-0.2, 0, 0], eye_L: [-0.6, 0, 0], eye_R: [-0.6, 0, 0] }], [0.7, { body: [0.1, 0, 0], eye_L: [0.9, 0, 0.4], eye_R: [0.9, 0, -0.4], carm1_L: [0.6, 0, 0.5], carm1_R: [0.6, 0, -0.5], pincer_L: [-0.5, 0, 0], pincer_R: [-0.5, 0, 0] }]],
};
const CRAB_SPEC = {
  id: 'karkinos', bones: CRAB, height: 0.85, asset: crabA, clips: CRAB_CLIPS, impact: 0.42, lungeK: 0.05,
  follow: { eye_L: [12, 0.3], eye_R: [12, 0.3], pincer_L: [20, 0.4], pincer_R: [20, 0.4] },
  idle(P, t, st) {
    const br = Math.sin(t * 1.6); add(P, 'body', br * 0.02, Math.sin(t * 0.4) * 0.05, 0);
    add(P, 'eye_L', Math.sin(t * 1.3) * 0.15, Math.sin(t * 0.7) * 0.3, 0); add(P, 'eye_R', Math.sin(t * 1.1 + 1) * 0.15, Math.sin(t * 0.9 + 2) * 0.3, 0);
    const snap = Math.max(0, Math.sin(t * 0.9)) ** 10; add(P, 'pincer_L', -0.35 * (1 - snap) - 0.1); add(P, 'pincer_R', -0.3 + Math.sin(t * 7) * 0.05 - snap * 0.3); // the crusher clicks now and then
    add(P, 'carm1_L', Math.sin(t * 0.8) * 0.06); add(P, 'carm1_R', Math.sin(t * 0.7 + 1) * 0.05);
    legs(P, (Q, i, s, L) => add(Q, 'leg' + i + 'a' + L, 0, 0, Math.max(0, Math.sin(t * 2 + i * 1.7 + s)) ** 6 * 0.25 * s)); // restless leg taps
    if (st.talk > 0) add(P, 'mouth', 0, 0, 0);
  },
  gait(P, g, a) { legs(P, (Q, i, s, L) => { const ph = g * 1.6 + i * 1.57 + (s > 0 ? 0 : Math.PI); add(Q, 'leg' + i + 'a' + L, 0, Math.sin(ph) * 0.3 * a, Math.max(0, Math.cos(ph)) * 0.35 * s * a); }); add(P, 'body', 0, 0, Math.sin(g * 3.2) * 0.05 * a); },
  death: (T, m, ctx) => { const u = Math.min(1, Math.max(0, (T - 0.2) / 0.5)); m.position.y = -u * 0.12 * ctx.sc; m.rotation.z = Math.sin(u * Math.PI) * 0.12; legs(null, () => {}); }, // its legs fold, it slumps flat
  // the crab's flip (Karkinos.struck stuns it): rolled onto its back for the stun, legs waving in the air
  hover: (t, st, ctx) => (ctx.vars.fk || 0) * 0.55 * ctx.spec_h * ctx.sc,
  after(dt, t, ctx) {
    const V = ctx.vars; const fl = ctx.root.userData.flipped && !(ctx.st.dead > 0) ? 1 : 0; V.fk = (V.fk || 0) + (fl - (V.fk || 0)) * Math.min(1, dt * 6); if (V.fk > 0.001) ctx.model.rotation.z = V.fk * Math.PI * 0.94;
    if (V.fk > 0.5) legs(null, (Q, i, s, L) => { const b = ctx.B.map['leg' + i + 'a' + L]; if (b) b.rotation.y += Math.sin(t * 14 + i * 1.3 + s) * 0.35; }); // legs waving helplessly
    if (ctx.st.dead > 0) { const u = Math.min(1, ctx.st.deadT / 0.8); legs(null, (Q, i, s, L) => { const b = ctx.B.map['leg' + i + 'b' + L]; if (b) b.rotation.z += -0.7 * u * s; }); }
  },
};

// ================================================================== ERYMANTHIAN BOAR
// An authored cage (wolf.js quadCage): a deep, narrow wedge of a body that climbs to a towering shoulder hump, a short
// tucked rump, short sturdy legs on small hooves, a long straight snout ending in a flat disc, heavy bristled jowls,
// small high eyes and pointed ears. The bristle ridge is a row of real standing locks from the crown down the back.
const BTR = [ // [A top [z, y], B bottom [z, y], half-widths at F8, jag]
  [[-0.66, 0.84], [-0.68, 0.68], [0.04, 0.08, 0.11, 0.125, 0.128, 0.12, 0.095, 0.05]], // rump
  [[-0.6, 0.875], [-0.61, 0.57], [0.05, 0.1, 0.14, 0.16, 0.165, 0.16, 0.13, 0.07]], // croup
  [[-0.5, 0.895], [-0.5, 0.5], [0.055, 0.11, 0.155, 0.175, 0.178, 0.168, 0.135, 0.07]], // hips, the ham behind
  [[-0.36, 0.925], [-0.36, 0.465], [0.055, 0.11, 0.155, 0.175, 0.178, 0.17, 0.14, 0.075]], // loin
  [[-0.2, 0.955], [-0.2, 0.415], [0.058, 0.115, 0.165, 0.185, 0.19, 0.182, 0.15, 0.08]], // flank
  [[-0.06, 0.99], [-0.06, 0.39], [0.06, 0.12, 0.172, 0.195, 0.2, 0.192, 0.158, 0.085]], // belly
  [[0.08, 1.03], [0.08, 0.37], [0.062, 0.125, 0.18, 0.205, 0.21, 0.2, 0.165, 0.088]], // ribs
  [[0.22, 1.06], [0.22, 0.36], [0.06, 0.125, 0.185, 0.215, 0.222, 0.21, 0.17, 0.088]], // the hump
  [[0.34, 1.06], [0.35, 0.37], [0.058, 0.122, 0.185, 0.218, 0.226, 0.212, 0.17, 0.085]], // withers, the shield of the shoulders
  [[0.45, 1.03], [0.46, 0.42], [0.055, 0.118, 0.178, 0.21, 0.216, 0.2, 0.158, 0.078]], // shoulders
  [[0.55, 0.995], [0.56, 0.54], [0.052, 0.112, 0.168, 0.196, 0.2, 0.186, 0.148, 0.075], 0.06], // the thick short neck
  [[0.63, 0.97], [0.645, 0.615], [0.05, 0.106, 0.156, 0.18, 0.186, 0.176, 0.142, 0.075], 0.08],
  [[0.71, 0.95], [0.725, 0.68], [0.045, 0.094, 0.135, 0.155, 0.162, 0.156, 0.128, 0.068], 0.12], // crown and bristled jowls
  [[0.79, 0.915], [0.795, 0.72], [0.036, 0.074, 0.1, 0.11, 0.112, 0.105, 0.088, 0.05]], // forehead, the eyes
  [[0.87, 0.865], [0.872, 0.73], [0.03, 0.058, 0.074, 0.08, 0.08, 0.075, 0.064, 0.04]], // snout base
  [[0.95, 0.825], [0.95, 0.735], [0.026, 0.048, 0.06, 0.064, 0.064, 0.06, 0.052, 0.034]],
  [[1.01, 0.8], [1.01, 0.742], [0.024, 0.043, 0.053, 0.056, 0.056, 0.053, 0.046, 0.032]],
  [[1.045, 0.802], [1.045, 0.74], [0.026, 0.046, 0.055, 0.058, 0.058, 0.055, 0.048, 0.034]], // the rim of the disc
];
const B_FORE = [
  [[0.52, 0.9], [0.36, 0.9], 0.09, [0.039, 0.052, 0.052, 0.039], [['spine3', 0.7], ['farm', 0.3]]],
  [[0.54, 0.72], [0.36, 0.72], 0.11, [0.0585, 0.0754, 0.0754, 0.0585], [['spine3', 0.35], ['farm', 0.65]]],
  [[0.52, 0.58], [0.37, 0.58], 0.13, [0.065, 0.0806, 0.078, 0.0598], 'farm'],
  [[0.5, 0.46], [0.37, 0.45], 0.145, [0.0598, 0.0754, 0.0702, 0.052], [['farm', 0.6], ['fore', 0.4]]], // elbow
  [[0.48, 0.38], [0.39, 0.37], 0.152, [0.0494, 0.0598, 0.0546, 0.0416], 'fore'],
  [[0.47, 0.26], [0.405, 0.26], 0.155, [0.039, 0.0468, 0.0429, 0.0338], 'fore'],
  [[0.465, 0.16], [0.41, 0.155], 0.156, [0.0338, 0.0403, 0.0377, 0.0299], 'fore'],
  [[0.47, 0.105], [0.41, 0.1], 0.156, [0.0325, 0.039, 0.0377, 0.0299], [['fore', 0.5], ['fpaw', 0.5]]], // fetlock
  [[0.48, 0.07], [0.415, 0.06], 0.156, [0.0312, 0.0377, 0.0364, 0.0286], 'fpaw'],
  [[0.49, 0.045], [0.415, 0.04], 0.156, [0.0338, 0.0403, 0.039, 0.0312], 'fpaw'], // the hoof
  [[0.505, 0.012], [0.415, 0.012], 0.156, [0.0377, 0.0429, 0.039, 0.0325], 'fpaw'],
];
const B_HIND = [
  [[-0.36, 0.86], [-0.6, 0.85], 0.08, [0.039, 0.052, 0.052, 0.039], [['pelvis', 0.6], ['thigh', 0.4]]],
  [[-0.34, 0.74], [-0.63, 0.74], 0.105, [0.0585, 0.0754, 0.0754, 0.0585], [['pelvis', 0.35], ['thigh', 0.65]]],
  [[-0.33, 0.6], [-0.62, 0.62], 0.13, [0.065, 0.0832, 0.0806, 0.0624], 'thigh'], // the ham
  [[-0.33, 0.48], [-0.56, 0.5], 0.142, [0.0585, 0.0754, 0.0676, 0.052], [['thigh', 0.6], ['shin', 0.4]]], // stifle
  [[-0.37, 0.38], [-0.53, 0.39], 0.148, [0.0468, 0.0572, 0.0494, 0.039], 'shin'],
  [[-0.42, 0.28], [-0.54, 0.29], 0.15, [0.039, 0.0468, 0.0416, 0.0325], 'shin'],
  [[-0.47, 0.2], [-0.56, 0.2], 0.15, [0.0351, 0.0416, 0.039, 0.0312], [['shin', 0.5], ['hock', 0.5]]], // hock
  [[-0.48, 0.14], [-0.545, 0.14], 0.15, [0.0312, 0.0377, 0.0351, 0.0286], 'hock'],
  [[-0.475, 0.09], [-0.54, 0.085], 0.15, [0.0312, 0.0377, 0.0364, 0.0286], 'hock'],
  [[-0.465, 0.045], [-0.535, 0.04], 0.15, [0.0338, 0.0403, 0.039, 0.0312], 'hock'],
  [[-0.45, 0.012], [-0.535, 0.012], 0.15, [0.0377, 0.0429, 0.039, 0.0325], 'hock'],
];
const BOARI = quadCage({
  bones: () => {
    const B = [['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 0.82, -0.5]], ['spine1', 'pelvis', [0, 0.88, -0.2]], ['spine2', 'spine1', [0, 0.94, 0.1]], ['spine3', 'spine2', [0, 0.96, 0.38]],
      ['neck1', 'spine3', [0, 0.92, 0.55]], ['neck2', 'neck1', [0, 0.88, 0.66]], ['head', 'neck2', [0, 0.86, 0.76]], ['jaw', 'head', [0, 0.76, 0.8]], ['ear_L', 'head', [0.1, 0.98, 0.72]], ['ear_R', 'head', [-0.1, 0.98, 0.72]]];
    for (const [s, L] of [[1, '_L'], [-1, '_R']]) B.push(['farm' + L, 'spine3', [0.15 * s, 0.66, 0.45]], ['fore' + L, 'farm' + L, [0.152 * s, 0.38, 0.43]], ['fpaw' + L, 'fore' + L, [0.156 * s, 0.1, 0.445]],
      ['thigh' + L, 'pelvis', [0.14 * s, 0.68, -0.46]], ['shin' + L, 'thigh' + L, [0.148 * s, 0.43, -0.42]], ['hock' + L, 'shin' + L, [0.15 * s, 0.2, -0.515]]);
    return B;
  },
  tailBones: [['tail1', 'pelvis', [0, 0.83, -0.645]], ['tail2', 'tail1', [0, 0.75, -0.69]], ['tail3', 'tail2', [0, 0.66, -0.72]]],
  HK: 1, HJ: [0, 0.86, 0.76], trunk: BTR, lipFrom: 13, dense: 9, trunkStart: [0, 0.76, -0.7], nose: [0, 0.772, 1.056],
  jaw: { rows: [[[0.74, 0.715], [0.745, 0.66], [0.056, 0.064, 0.05]], [[0.82, 0.725], [0.82, 0.68], [0.044, 0.05, 0.038]], [[0.9, 0.73], [0.9, 0.698], [0.034, 0.038, 0.028]], [[0.97, 0.736], [0.968, 0.712], [0.029, 0.03, 0.022]]], chin: [0, 0.728, 1.0] },
  fore: B_FORE, hind: B_HIND, chainHw: [0.08, 0.05], legMix: { fr: 0.12, fk: 0.4, hr: 0.14, hk: 0.55 },
  tail: { rows: [[-0.645, 0.83, 0.03], [-0.68, 0.78, 0.024], [-0.705, 0.72, 0.02], [-0.72, 0.66, 0.019], [-0.728, 0.6, 0.026], [-0.732, 0.55, 0.032], [-0.734, 0.51, 0.026]], tip: [0, 0.47, -0.735], bones: ['tail1', 'tail2', 'tail3'], root: 'pelvis', n: 8, flute: 0.7, twist: 0.4 },
  ears: { o: [0.085, 0.935, 0.715], up: [0.6, 1, -0.3], fw: [0.5, 0, 1], base: [[0.054, 0.022], [0.005, -0.002], [-0.046, 0.022], [-0.042, -0.028], [0, -0.05], [0.048, -0.03]], H: [[0, 1, 1], [0.04, 0.95, 0.9], [0.075, 0.65, 0.62], [0.1, 0.3, 0.32]], tip: 0.122, depth: 0.026 },
  eyes: { from: [0, 0.86, 0.78], dir: [1, 0.12, 0.3], n: [0.9, 0.15, 0.4], up: [0, 0.3, -1], size: [0.016, 0.0095] },
});
const backY = (z) => { for (let i = 0; i + 1 < BTR.length; i++) { const [z0, y0] = BTR[i][0], [z1, y1] = BTR[i + 1][0]; if (z <= z1 || i + 2 === BTR.length) return y0 + (y1 - y0) * Math.max(0, Math.min(1, (z - z0) / (z1 - z0))); } return 1; };
const ridgeBone = (z) => (z > 0.76 ? 'head' : z > 0.66 ? 'neck2' : z > 0.55 ? 'neck1' : z > 0.38 ? 'spine3' : z > 0.1 ? 'spine2' : 'spine1');
const RIDGE = []; for (let i = 0; i < 24; i++) { const z = 0.7 - i * 0.04; const k = Math.sin(Math.min(1, (0.7 - z) / 0.62) * Math.PI * 0.5) * (z > -0.1 ? 1 : Math.max(0, 1 + (z + 0.1) * 5)); RIDGE.push([z, (0.05 + k * 0.08 + (i % 2) * 0.015) * (0.8 + ((i * 0.618) % 1) * 0.4), i % 2 ? 1 : -1]); }
function boarBuild(C) {
  BOARI.build(C);
  for (const [z, h, s] of RIDGE) { // the bristle ridge: flat standing locks leaning back, alternately tipped left and right
    const y = backY(z) - 0.012, w = ridgeBone(z); const lens = (cz, cy, x0, hw, hd) => [[x0, cy, cz + hd], [x0 + hw, cy, cz], [x0, cy, cz - hd], [x0 - hw, cy, cz]];
    C.loft([{ pts: lens(z, y, 0, 0.014, 0.034), w }, { pts: lens(z - h * 0.35, y + h * 0.55, s * 0.006, 0.009, 0.024), w }], { start: 'flat', end: [s * 0.012, y + h, z - h * 0.75] });
  }
}
const BX = { hide: hex('#4b3e34'), tip: hex('#6e5d4c'), back: hex('#2f2722'), belly: hex('#5c4c40'), bristle: hex('#2a221d'), bristleTip: hex('#7a6650'), snout: hex('#6a5248'), disc: hex('#3d2c2a'), lip: hex('#231a18'),
  leg: hex('#3a3029'), hoof: hex('#1e1a18'), earIn: hex('#7a5e52'), mouth: hex('#4a1a1a'), nostril: hex('#120e0e') };
const BXF = { body: flow([0, -0.4, -1]), jowl: flow([0, -0.6, -1]), leg: flow([0, -1, 0]) };
function boarPaint(c, o) {
  const g = BOARI.GROUP[c.b] || 'body'; const side = c.x >= 0 ? 1 : -1, inner = -c.nx * side, ax = Math.abs(c.x);
  let col = BX.hide, L = 0.5 + c.ny * 0.035 + (lowN(c, 10) - 0.5) * 0.05; o.ro = 0.95; const n1 = lowN(c, 7) - 0.5;
  const ridge = ax < 0.03 && c.y > backY(c.z) - 0.004 && c.z < 0.74 && c.z > -0.3; // a standing lock of the bristle ridge
  if (ridge) { const h = c.y - backY(c.z); col = h > 0.075 ? BX.bristleTip : h > 0.035 ? mixq(BX.bristle, BX.bristleTip, 0.5, 2) : BX.bristle; ramp(col, L + (c.nx * side > 0 ? 0.04 : -0.04), o.col); return; }
  if (g === 'body' || g === 'neck' || (g === 'leg' && c.y > 0.46 && inner < 0.3)) {
    const belly = -c.ny + n1 * 0.3;
    if (belly > 0.5) col = BX.belly;
    else { const sd = feather(c.ny + n1 * 0.5 + (c.z > 0.05 && c.z < 0.6 ? 0.15 : 0), 0.35, 0.16, c, BXF.body, 0.03); col = mixq(BX.tip, BX.back, sst(-0.2, 0.6, sd), 3); if (FE.part) L -= 0.07; } // grizzled flanks, a dark back
  } else if (g === 'head') {
    const lip = 0.72 + Math.max(0, c.z - 0.79) * 0.18;
    if (c.z > 1.035 && c.nz > 0.5) { col = Math.hypot(ax - 0.02, c.y - 0.772) < 0.009 ? BX.nostril : BX.disc; L = 0.45 + c.ny * 0.1; o.ro = 0.4; ramp(col, L, o.col); return; } // the disc and its nostrils
    if (c.y < lip + 0.008 && c.z > 0.76) { ramp(BX.lip, 0.45, o.col); return; }
    let eyeD = 9; for (const e of BOARI.EYES) eyeD = Math.min(eyeD, Math.hypot(c.x - e.ca[0], (c.y - e.ca[1]) * 1.3, c.z - e.ca[2]));
    if (eyeD < 0.02) { ramp(BX.lip, 0.4, o.col); return; }
    if (c.z > 0.86) col = mixq(BX.snout, BX.hide, sst(0.86, 0.9, c.z) * 0 + sst(0.3, 0.9, c.ny) * 0.5, 2); // the bare grey snout
    else { const jw = feather(Math.abs(c.nx) - 0.45 - c.ny * 0.4 + n1 * 0.3, 0, 0.2, c, BXF.jowl, 0.02); col = jw > 0 ? BX.tip : BX.hide; if (FE.part) L -= 0.07; } // bristled grizzled jowls
  } else if (g === 'jaw') { col = c.y > 0.705 || c.ny > 0.4 ? BX.lip : BX.hide; L = 0.46; } // the jaw wears the lip colour along its top
  else if (g === 'ear') { const E = BOARI.EARS.find((e) => e.s === side); const fwd = c.nx * E.fw[0] + c.ny * E.fw[1] + c.nz * E.fw[2]; col = fwd > 0.35 ? BX.earIn : BX.back; }
  else if (g === 'leg' || g === 'paw') { col = c.y < 0.048 ? BX.hoof : c.y < 0.12 && c.nz < -0.5 ? BX.hoof : mixq(BX.hide, BX.leg, sst(0.45, 0.2, c.y), 2); if (c.y < 0.048) o.ro = 0.5; } // dark stockings, black hooves and dewclaws
  else if (g === 'tail') col = c.y < 0.58 ? BX.bristle : BX.hide;
  ramp(col, L, o.col);
}
const boarA = () => cageAsset('boar', { bones: BOARI.BONES, build: boarBuild, paint: boarPaint, atlas: 512, maxChart: 0.03, woundScale: 0.9, woundOk: (p, b) => !['head', 'jaw', 'ear_L', 'ear_R', 'fpaw_L', 'fpaw_R', 'hock_L', 'hock_R'].includes(b) && p[1] > 0.2 && Math.abs(p[0]) > 0.03 });
const BOAR_CLIPS = {
  attack: [[0, {}], [0.3, { _pos: [0, -0.06, -0.2], pelvis: [0.1, 0, 0], neck1: [0.35, 0, 0], head: [0.3, 0, 0], farm_L: [0.4, 0, 0], farm_R: [0.3, 0, 0], thigh_L: [-0.4, 0, 0], thigh_R: [-0.45, 0, 0] }],
    [0.42, { _pos: [0, 0.04, 0.55], neck1: [0.25, 0, 0], head: [-0.55, 0.2, 0.2], jaw: [0.3, 0, 0], farm_L: [-0.8, 0, 0], farm_R: [-0.7, 0, 0], thigh_L: [0.5, 0, 0], thigh_R: [0.5, 0, 0] }], // the upward tusk rip
    [0.62, { _pos: [0, 0, 0.35], head: [-0.2, -0.2, -0.15], neck1: [0.1, 0, 0] }], [0.95, {}]],
  cast: [[0, {}], [0.3, { neck1: [-0.3, 0, 0], head: [-0.4, 0, 0], jaw: [0.4, 0, 0], farm_L: [-0.3, 0, 0] }], [0.6, { farm_L: [0.4, 0, 0], neck1: [0.3, 0, 0], head: [0.2, 0, 0] }], [0.9, { farm_L: [-0.3, 0, 0], neck1: [0.25, 0, 0] }], [1.3, {}]], // snort and paw the ground
  hurt: [[0, {}], [0.1, { _pos: [0, 0.04, -0.16], spine2: [-0.08, 0.15, 0.08], neck1: [-0.2, 0.3, 0], head: [-0.25, 0.35, 0.15], jaw: [0.4, 0, 0], ear_L: [0.5, 0, 0], ear_R: [0.5, 0, 0], tail1: [-0.6, 0, 0] }], [0.35, { head: [0.1, -0.1, 0] }], [0.7, {}]],
  die: [[0, {}], [0.2, { neck1: [-0.3, 0.2, 0], head: [-0.3, 0.3, 0.2], jaw: [0.5, 0, 0] }], [0.6, { farm_L: [0.5, 0, 0.3], farm_R: [0.5, 0, -0.3], thigh_L: [-0.5, 0, 0.3], thigh_R: [-0.5, 0, -0.3], head: [0.3, 0, 0], jaw: [0.4, 0, 0] }]],
};
const BOAR_SPEC = {
  id: 'boar', bones: BOARI.BONES, height: 1.2, asset: boarA, clips: BOAR_CLIPS, impact: 0.42, lungeK: 0.08,
  follow: { neck2: [20, 0.5], head: [18, 0.45], ear_L: [10, 0.25], ear_R: [10, 0.25], jaw: [16, 0.3], tail1: [9, 0.25], tail2: [8, 0.25], tail3: [7, 0.25] },
  props(ctx) { // up-curled ivory tusks from the lower jaw, and a pair of shorter whetters above
    const tusk = K.uvMat('boar-tusk', 16, 48, (u, v, o) => K.tone(v > 0.8 ? hex('#8a7a5a') : hex('#e6dcc0'), K.band(0.58 + Math.cos(u * 6.28) * 0.2 - v * 0.12 + (Math.sin(v * 60) > 0.85 ? -0.08 : 0), 3), o.col));
    const parts = []; for (const s of [-1, 1]) { parts.push([curved([0.036 * s, 0.728, 0.94], [0.7 * s, 1, 0.45], 0.115, 0.019, [0.02 * s, 0, -0.04], 6, 6), 'jaw'], [curved([0.036 * s, 0.745, 0.95], [0.5 * s, 0.5, 0.4], 0.07, 0.013, [0, -0.02, 0], 5, 5), 'head']); }
    rigidSkinned(ctx.B, parts, ctx.own(tusk), ctx.model);
    rigidSkinned(ctx.B, BOARI.EYES.map((e) => [eyeGeo(e), 'head']), ctx.own(eyeMat('boar', [[40, 14, 8], [118, 44, 20], [96, 32, 16]])), ctx.model); // small, mean, red-brown
  },
  idle(P, t, st) {
    const br = Math.sin(t * 1.5), snort = Math.max(0, Math.sin(t * 0.55)) ** 12;
    add(P, 'spine2', br * 0.022); add(P, 'neck1', 0.06 + snort * 0.1, Math.sin(t * 0.4) * 0.1); add(P, 'head', 0.06 - snort * 0.25, Math.sin(t * 0.4 + 0.5) * 0.12, Math.sin(t * 0.3) * 0.06);
    add(P, 'jaw', 0.04 + snort * 0.2 + (st.talk > 0 ? Math.abs(Math.sin(t * 13)) * 0.3 : 0)); add(P, 'tail1', 0.2, Math.sin(t * 6) * 0.4, 0);
    add(P, 'farm_L', Math.max(0, Math.sin(t * 0.37)) ** 14 * -0.5); // paws the ground, impatient
    add(P, 'ear_L', Math.max(0, Math.sin(t * 0.8) - 0.9) * 4); add(P, 'ear_R', Math.max(0, Math.sin(t * 0.7 + 2) - 0.9) * 4);
  },
  gait(P, g, a) { for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, Math.sin(g * 1.2 + ph) * 0.55 * a); add(P, 'spine2', Math.sin(g * 2.4) * 0.04 * a); add(P, 'head', Math.sin(g * 2.4) * 0.06 * a); },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.1, rot: 1.42, lift: 0.1, slide: 0.06, t0: 0.32, t1: 0.66 }),
};

// ================================================================== TEUMESSIAN FOX
// Built on the wolf's authored cage (wolf.js quadCage + WOLF_DEF) under a fox warp: a shallower chest and shorter legs,
// a narrower body, a fine long muzzle; its own huge cupped ears and an enormous fluted brush on five tail bones.
const foxWarp = (p) => {
  const [x, y, z] = p; const h = sst(0.56, 0.68, z), m = sst(0.76, 0.87, z); // head, muzzle
  const yy = y + m * (0.925 - y) * 0.22; // the muzzle slimmer top to bottom
  const zz = z < 0.5 ? z * 0.9 : z - 0.05; // a shorter back
  return [x * (0.84 - 0.03 * h - 0.25 * m), yy < 0.74 ? yy * 0.78 : 0.5772 + (yy - 0.74), zz + m * (z - 0.78) * 0.22];
};
const FOXI = quadCage({
  ...WOLF_DEF, warp: foxWarp, legMix: { fr: 0.075, fk: 0.45, hr: 0.09, hk: 0.6 },
  tailBones: [['tail1', 'pelvis', [0, 0.607, -0.404]], ['tail2', 'tail1', [0, 0.58, -0.48]], ['tail3', 'tail2', [0, 0.52, -0.58]], ['tail4', 'tail3', [0, 0.43, -0.67]], ['tail5', 'tail4', [0, 0.3, -0.79]]],
  tail: { rows: [[-0.387, 0.61, 0.032], [-0.435, 0.598, 0.054], [-0.5, 0.565, 0.084], [-0.575, 0.51, 0.11], [-0.65, 0.445, 0.126], [-0.72, 0.375, 0.132], [-0.78, 0.305, 0.126], [-0.825, 0.24, 0.11], [-0.855, 0.19, 0.084], [-0.87, 0.16, 0.05]],
    tip: [0, 0.15, -0.9], bones: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'], n: 12, flute: 0.78, twist: 0.3, squash: 0.95 },
  ears: { ...WOLF_DEF.ears, o: [0.056, 0.994, 0.672], up: [0.5, 1, -0.12], base: WOLF_DEF.ears.base.map(([a, f]) => [a * 1.32, f * 1.1]), H: [[0, 1.05, 1], [0.048, 0.98, 0.92], [0.088, 0.68, 0.66], [0.12, 0.34, 0.36]], tip: 0.148, depth: 0.019 },
  eyes: { ...WOLF_DEF.eyes, n: [0.94, 0.14, 0.32], size: [0.019, 0.0096] },
});
const FX = { russet: hex('#b0602f'), deep: hex('#87451f'), ember: hex('#c4773a'), white: hex('#e8dfd0'), cream: hex('#d9c7ad'), sock: hex('#231c1a'), nose: hex('#151213'), mouth: hex('#4c1a20'), tongue: hex('#9a4a52'), earIn: hex('#e2d6c4'), tear: hex('#3a2418'), pad: hex('#241e1d') };
const FXF = { body: flow([0, -0.3, -1]), neck: flow([0, -0.6, -1]), leg: flow([0, -1, -0.1]), tail: flow([0, -0.8, -0.6]) };
function foxPaint(c0, o) {
  const g = FOXI.GROUP[c0.b] || 'body'; let c = g === 'tail' ? c0 : FOXI.unW(c0); if (g === 'head' || g === 'jaw' || g === 'ear') c = FOXI.hxi(c); const side = c.x >= 0 ? 1 : -1, inner = -c.nx * side;
  let col = FX.russet, L = 0.5 + c.ny * 0.035 + (lowN(c, 14) - 0.5) * 0.05; o.ro = 0.9; const n1 = lowN(c, 8) - 0.5;
  if (g === 'body' || (g === 'leg' && c.y > 0.5 && inner < 0.3)) {
    const belly = feather(-c.ny + n1 * 0.3, 0.32, 0.14, c, FXF.body, 0.024);
    if (belly > 0.32) col = c.z > 0.1 ? FX.white : FX.cream;
    else { const sd = feather(c.ny + n1 * 0.45 + (c.z > 0.12 && c.z < 0.42 ? 0.15 : 0), 0.45, 0.15, c, FXF.body, 0.026); col = mixq(c.y < 0.6 ? FX.ember : FX.russet, FX.deep, sst(0.25, 0.7, sd), 3); if (FE.part) L -= 0.07; }
  } else if (g === 'neck') {
    const th = feather(-c.ny + (c.nz > 0.4 && c.y < 0.8 ? 0.5 : 0) + n1 * 0.3, 0.02, 0.16, c, FXF.neck, 0.024); // the white bib, its edge in locks
    col = th > 0.02 ? FX.white : mixq(FX.russet, FX.deep, sst(0.3, 0.8, c.ny + n1 * 0.4), 2); if (FE.part) L -= 0.07;
  } else if (g === 'head') {
    const ly = lipY(c.z);
    if (c.z > 0.904 && c.y > 0.909) { L = 0.42 + c.ny * 0.16; if (c.nz > 0.55 && Math.abs(Math.abs(c.x) - 0.008) < 0.0045 && Math.abs(c.y - 0.931) < 0.005) L = 0.12; o.ro = 0.35; ramp(FX.nose, L, o.col); return; }
    if (c.z > 0.7 && c.ny < -0.55 && Math.abs(c.x) < 0.014) { ramp(FX.mouth, 0.4, o.col); return; }
    if (c.z > 0.735 && (c.y < ly + 0.004 || c.ny < -0.55)) { ramp(FX.sock, 0.45, o.col); return; } // a thin dark lip line
    let eyeD = 9; for (const e of FOXI.EYES) eyeD = Math.min(eyeD, Math.hypot(c.x - e.ca[0], (c.y - e.ca[1]) * 1.25, c.z - e.ca[2]));
    if (eyeD < 0.0135) { ramp(FX.sock, 0.4, o.col); return; }
    const tear = FOXI.EYES.some((e) => e.s === side && c.z > e.ca[2] && c.z < e.ca[2] + 0.07 && Math.abs(c.y - (e.ca[1] - 0.005 - (c.z - e.ca[2]) * 0.62)) < 0.0062 - (c.z - e.ca[2]) * 0.05); // the dark tear line down the muzzle
    if (tear) col = FX.tear;
    else if ((c.z >= 0.76 && c.y < ly + 0.022 && c.ny < 0.5) || (c.z < 0.79 && c.y < 0.95 && Math.abs(c.nx) > 0.3) || c.ny < -0.3) col = FX.white; // white cheeks and upper lips
    else if (c.ny > 0.3) col = mixq(FX.russet, FX.deep, sst(0.3, 0.9, c.ny + (lowN(c, 30) - 0.5) * 0.3), 2);
  } else if (g === 'jaw') {
    if (c.ny > 0.5 && Math.abs(c.x) < 0.012 && c.z < 0.888) { col = Math.abs(c.x) < 0.007 ? FX.tongue : FX.mouth; L = 0.45; } else if (c.y > jawTop(c.z) - 0.005) { col = FX.sock; L = 0.45; } else col = FX.white;
  } else if (g === 'ear') {
    const E = FOXI.EARS.find((e) => e.s === side); const rel = v3.sub([c.x, c.y, c.z], E.o); const h = v3.dot(rel, E.up); const fwd = c.nx * E.fw[0] + c.ny * E.fw[1] + c.nz * E.fw[2];
    if (fwd > 0.3) col = h > 0.125 ? FX.sock : FX.earIn; else col = h > 0.05 + (lowN(c, 40) - 0.5) * 0.02 || fwd > 0.15 ? FX.sock : FX.russet; // black-backed ears
  } else if (g === 'leg' || g === 'paw') { // russet above, black stockings below (the border in locks)
    const fore = c.b.startsWith('f'); const st = feather(c.y - (fore ? 0.44 : 0.4) + (c.nz < -0.3 ? 0.06 : 0) + n1 * 0.04, 0, 0.05, c, FXF.leg, 0.02);
    col = st < 0 ? FX.sock : inner > 0.35 ? FX.cream : FX.russet;
    if (c.y < 0.075 && c.ny < -0.6) { col = FX.pad; L = 0.4; }
  } else if (g === 'tail') { // the brush: russet, a darker top, a white tip
    const tip = feather(0.25 - c.y + n1 * 0.03, 0, 0.05, c, FXF.tail, 0.024);
    if (tip > 0) col = FX.white; else col = mixq(FX.ember, FX.deep, sst(0.0, 0.8, c.ny + n1 * 0.5), 3);
    if (FE.part) L -= 0.07;
  }
  ramp(col, L, o.col);
}
const foxA = () => cageAsset('teumessian_fox', { bones: FOXI.BONES, build: FOXI.build, paint: foxPaint, atlas: 512, maxChart: 0.02, woundScale: 0.6, woundOk: (p, b) => !['head', 'jaw', 'ear_L', 'ear_R', 'fpaw_L', 'fpaw_R', 'hock_L', 'hock_R'].includes(b) && p[1] > 0.12 });
const FOX_CLIPS = {
  attack: [[0, {}], [0.26, { _pos: [0, -0.06, -0.12], pelvis: [0.12, 0, 0], neck1: [0.25, 0, 0], head: [0.2, 0, 0], farm_L: [0.4, 0, 0], farm_R: [0.4, 0, 0], thigh_L: [-0.5, 0, 0], thigh_R: [-0.5, 0, 0], shin_L: [0.5, 0, 0], shin_R: [0.5, 0, 0], tail1: [0.4, 0, 0] }],
    [0.36, { _pos: [0, 0.18, 0.4], pelvis: [-0.1, 0, 0], neck1: [-0.15, 0, 0], jaw: [0.7, 0, 0], farm_L: [-1.0, 0, 0], farm_R: [-0.9, 0, 0], thigh_L: [0.6, 0, 0], thigh_R: [0.6, 0, 0], tail1: [-0.4, 0, 0] }],
    [0.46, { _pos: [0, 0.04, 0.5], head: [0.2, 0.2, 0.2], jaw: [0.0, 0, 0] }], [0.65, { _pos: [0, 0.1, 0.1], tail1: [0.2, 0.6, 0] }], [0.9, {}]], // a snap, then it springs back out of reach
  cast: [[0, {}], [0.3, { neck1: [-0.4, 0, 0], head: [-0.4, 0, 0], jaw: [0.5, 0, 0], tail1: [-0.3, 0.3, 0] }], [0.9, { neck1: [-0.35, 0, 0], head: [-0.35, 0, 0], jaw: [0.45, 0, 0] }], [1.3, {}]],
  hurt: [[0, {}], [0.1, { _pos: [0, 0.05, -0.16], spine2: [-0.1, 0.2, 0.1], neck1: [-0.2, 0.35, 0], head: [-0.3, 0.4, 0.2], jaw: [0.4, 0, 0], ear_L: [0.6, 0, 0], ear_R: [0.6, 0, 0], tail1: [0.6, 0, 0] }], [0.32, { head: [0.1, -0.1, 0] }], [0.62, {}]],
  die: [[0, {}], [0.15, { neck1: [-0.3, 0.3, 0], head: [-0.4, 0.4, 0.2], jaw: [0.5, 0, 0] }], [0.7, { farm_L: [-0.3, 0, 0.3], farm_R: [0.3, 0, -0.3], thigh_L: [-0.3, 0, 0.3], thigh_R: [0.3, 0, -0.3], neck1: [-0.2, 0.4, 0], head: [0.1, 0.3, 0.3], tail1: [0.4, 0.4, 0], tail2: [0.3, 0.3, 0] }]],
};
const FOX_SPEC = {
  id: 'teumessian_fox', bones: FOXI.BONES, height: 0.98, scale: 1.25, asset: foxA, clips: FOX_CLIPS, impact: 0.38, lungeK: 0.07,
  follow: { neck2: [24, 0.5], head: [22, 0.42], ear_L: [12, 0.25], ear_R: [12, 0.25], jaw: [18, 0.3], tail1: [6, 0.32], tail2: [5.5, 0.3], tail3: [5, 0.28], tail4: [4.5, 0.26], tail5: [4, 0.25] },
  props(ctx) { // fine needle teeth and amber slit-pupilled eyes
    const fang = K.uvMat('fox-fang', 16, 32, (u, v, o) => K.tone(hex('#f0e8d6'), K.band(0.64 + Math.cos(u * 6.28) * 0.16 - v * 0.2, 3), o.col)); const hx = FOXI.place, k = FOXI.HK * 0.8;
    const parts = []; for (const s of [-1, 1]) parts.push([curved(hx([0.02 * s, 0.905, 0.876]), [0.06 * s, -1, 0.06], 0.022 * k, 0.005 * k, [0, 0, -0.003], 3, 4), 'head'], [curved(hx([0.015 * s, 0.894, 0.885]), [0.05 * s, 1, 0.05], 0.017 * k, 0.0045 * k, [0, 0, 0.002], 3, 4), 'jaw']);
    rigidSkinned(ctx.B, parts, ctx.own(fang), ctx.model);
    rigidSkinned(ctx.B, FOXI.EYES.map((e) => [eyeGeo(e, FOXI.HK), 'head']), ctx.own(eyeMat('fox', [[110, 52, 12], [236, 160, 48], [214, 128, 34]], 'slit')), ctx.model);
  },
  idle(P, t, st) {
    const br = Math.sin(t * 2.6), tilt = Math.sin(t * 0.5);
    add(P, 'spine2', br * 0.015); add(P, 'neck1', 0.02 + Math.sin(t * 0.8) * 0.05, Math.sin(t * 0.45) * 0.2); add(P, 'head', 0.05, Math.sin(t * 0.45 + 0.6) * 0.18, tilt * 0.22); // the sly head-tilt
    add(P, 'jaw', 0.012 + (st.talk > 0 ? Math.abs(Math.sin(t * 16)) * 0.4 : 0)); for (let i = 1; i <= 5; i++) add(P, 'tail' + i, 0.1 - i * 0.02, Math.sin(t * 1.4 - i * 0.6) * 0.12 * i, 0);
    add(P, 'ear_L', Math.max(0, Math.sin(t * 1.1) - 0.85) * 3, 0, Math.sin(t * 0.6) * 0.1); add(P, 'ear_R', Math.max(0, Math.sin(t * 0.9 + 2) - 0.85) * 3, 0, -Math.sin(t * 0.6) * 0.1);
  },
  gait(P, g, a) { for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, Math.sin(g * 1.3 + ph) * 0.7 * a); add(P, 'fore_L', -Math.max(0, Math.cos(g * 1.3)) * 0.8 * a); add(P, 'fore_R', -Math.max(0, -Math.cos(g * 1.3)) * 0.8 * a); },
  // never quite where you look: a faint flicker sideways now and then (it is fated not to be caught)
  after(dt, t, ctx) { if (ctx.st.dead > 0) return; const f = Math.max(0, Math.sin(t * 0.7)) ** 30; ctx.model.position.x += Math.sin(t * 40) * f * 0.05 * ctx.sc; },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.12, rot: 1.36, lift: 0.06, slide: 0.05, t0: 0.3, t1: 0.6 }),
};

// ================================================================== FIRE SALAMANDER
const SO = { Lb: 1.2, Hw: 0.4, W: 0.25, Ln: 0.12, Lh: 0.32, Hd: -0.04, tail: 6, tailDir: [0, -0.14, -1], tailLen: 1.3 };
const SAL = quadRows(SO); const SJ = J(SAL); const SH = SJ.head;
const ember = (c, o, q, L) => { // glowing ember cracks and molten spots through the charcoal hide
  const C = K.cells3(c.x / 0.05, c.y / 0.05, c.z / 0.05); const crack = C[1] - C[0] < 0.045 && c.ny > -0.3; const spot = K.vnoise(c.x * 9, c.y * 9, c.z * 9) > 0.66 && c.ny > 0;
  if (spot) { K.tone(hex('#f0a020'), Math.min(0.85, L + 0.25), o.col); o.em = [210, 110, 20]; } else if (crack) { K.tone(hex('#ff6a1a'), 0.62, o.col); o.em = [200, 70, 12]; }
};
const SAL_PAL = {
  skin: { s: 'skin', c: hex('#2a2422'), age: 0.6, fn: ember, ro: 0.5 }, belly: { s: 'skin', c: hex('#6a3a1e'), age: 0.3, fn: (c, o) => { if (K.vnoise(c.x * 20, c.y * 20, c.z * 20) > 0.6) { o.em = [120, 40, 8]; } } },
  gland: { s: 'skin', c: hex('#d87a1e'), e: [190, 90, 16], age: 0 }, eye: { s: 'eye', c: hex('#f0b040'), pupil: 'bar', rim: hex('#120a08') }, mouth: { s: 'dark', c: hex('#ff7a2a'), e: [220, 90, 20] },
  toe: { s: 'skin', c: hex('#3a2a24'), age: 0.4 }, default: { s: 'skin', c: hex('#2a2422') },
};
function salSculpt(S) {
  sculptQuad(S, SJ, SO, { bulk: 1.3, depth: 0.78, tuck: -0.12, legR: 1.25, tags: { body: 'skin', belly: 'belly', leg: 'skin', paw: 'toe' } });
  const [, hy, hz] = SH;
  S.limb([0, 0.4, 0.6], [0, 0.44, 0.72], 0.16, 0.14, ['neck1', 'neck2'], { k: 0.05, tag: 'skin' });
  S.blob([0, hy - 0.02, hz + 0.06], [0.15, 0.075, 0.15], 'head', { k: 0.05, tag: 'skin', imp: 3 }); // a broad flat head
  S.blob([0, hy - 0.03, hz + 0.17], [0.11, 0.055, 0.08], 'head', { k: 0.04, tag: 'skin', imp: 3 });
  S.limb([0, hy - 0.07, hz + 0.04], [0, hy - 0.075, hz + 0.21], 0.11, 0.075, 'jaw', { k: 0.03, tag: 'belly', imp: 3 });
  S.box([0, hy - 0.06, hz + 0.14], [0.11, 0.007, 0.09], 0.003, 'head', { k: 0.006, tag: 'mouth', sub: true });
  S.sym((s, L) => {
    S.blob([0.085 * s, hy + 0.03, hz + 0.1], [0.04, 0.038, 0.04], 'head', { k: 0.015, tag: 'skin', imp: 3 }); // eye turrets
    S.blob([0.092 * s, hy + 0.04, hz + 0.115], [0.026, 0.024, 0.026], 'head', { k: 0.006, tag: 'eye', dir: [0.6 * s, 0.4, 0.7], imp: 4 });
    S.blob([0.1 * s, hy + 0.01, hz - 0.04], [0.05, 0.03, 0.08], 'head', { k: 0.02, tag: 'gland', imp: 3 }); // the glowing parotoid glands
    for (const [bn, f] of [['fpaw' + L, 1], ['hock' + L, -1]]) { const p = SJ[bn]; for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.45 + 0.5 * s * f * 0; S.limb([p[0], 0.03, p[2] + (f > 0 ? 0.04 : 0.1)], [p[0] + Math.sin(a) * 0.09 * s + 0.04 * s, 0.012, p[2] + (f > 0 ? 0.04 : 0.1) + Math.cos(a) * 0.09], 0.02, 0.008, bn, { k: 0.01, tag: 'toe' }); } }
  });
  for (let i = 0; i < 10; i++) { const k = i / 9; const z = 0.5 - k * 0.95; S.blob([0, 0.42 + Math.sin(k * Math.PI) * 0.04, z], [0.05, 0.03, 0.06], k < 0.3 ? 'spine3' : k < 0.65 ? 'spine2' : 'spine1', { k: 0.03, tag: 'gland' }); } // a dorsal ridge of molten nodules
  const T = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6']; const tp = T.map((n) => SJ[n]); tp.push(SAL.tailEnd);
  S.chain(tp, [0.14, 0.12, 0.1, 0.08, 0.06, 0.04, 0.012], T, { k: 0.05, tag: 'skin' });
}
const salA = () => asset('salamander', { bones: SAL, sculpt: salSculpt, pal: SAL_PAL, cell: 0.014, target: 9000, atlas: 512, maxChart: 0.022, woundScale: 0.7, woundSkip: ['eye', 'mouth', 'gland'] });
const sprawl = { farm_L: [0, 0, 0.55], farm_R: [0, 0, -0.55], fore_L: [0.2, 0, -0.75], fore_R: [0.2, 0, 0.75], thigh_L: [0, 0, 0.5], thigh_R: [0, 0, -0.5], shin_L: [0, 0, -0.7], shin_R: [0, 0, 0.7] };
const SAL_CLIPS = {
  attack: [[0, {}], [0.28, { _pos: [0, 0.04, -0.15], neck1: [-0.35, 0, 0], head: [-0.25, 0, 0], jaw: [0.5, 0, 0], tail1: [0, 0.4, 0] }], [0.4, { _pos: [0, -0.02, 0.4], neck1: [0.2, 0, 0], head: [0.15, 0, 0], jaw: [0.05, 0, 0], tail1: [0, -0.3, 0] }], [0.62, { _pos: [0, 0, 0.2], jaw: [0.2, 0, 0] }], [0.95, {}]],
  cast: [[0, {}], [0.4, { neck1: [-0.45, 0, 0], head: [-0.35, 0, 0], jaw: [0.6, 0, 0], spine2: [-0.08, 0, 0] }], [0.9, { neck1: [-0.4, 0, 0], head: [-0.3, 0, 0], jaw: [0.55, 0, 0] }], [1.3, {}]], // rears and drinks the warmth
  hurt: [[0, {}], [0.1, { _pos: [0, 0.03, -0.16], spine2: [0, 0.3, 0.1], neck1: [-0.2, 0.4, 0], head: [-0.2, 0.4, 0.1], jaw: [0.4, 0, 0], tail1: [0, -0.6, 0], tail2: [0, -0.4, 0] }], [0.35, { head: [0.1, -0.1, 0] }], [0.7, {}]],
  die: [[0, {}], [0.2, { neck1: [-0.3, 0.3, 0], jaw: [0.5, 0, 0] }], [0.7, { neck1: [0.3, 0.4, 0], head: [0.2, 0.3, 0.2], jaw: [0.3, 0, 0], tail1: [0, 0.5, 0], tail2: [0, 0.4, 0], tail3: [0, 0.3, 0] }]],
};
const SAL_SPEC = {
  id: 'salamander', bones: SAL, height: 0.55, asset: salA, clips: SAL_CLIPS, impact: 0.4, lungeK: 0.06,
  follow: { neck2: [18, 0.5], head: [16, 0.45], jaw: [16, 0.3], tail1: [7, 0.35], tail2: [6, 0.32], tail3: [5.5, 0.3], tail4: [5, 0.28], tail5: [4.5, 0.26], tail6: [4, 0.25] },
  idle(P, t, st, ctx) {
    for (const [n, r] of Object.entries(sprawl)) add(P, n, r[0], r[1], r[2]);
    const br = Math.sin(t * 1.2); add(P, 'spine2', 0, 0, br * 0.02); add(P, 'neck1', Math.sin(t * 0.5) * 0.04, Math.sin(t * 0.33) * 0.15); add(P, 'head', 0, Math.sin(t * 0.33 + 0.5) * 0.12, 0);
    add(P, 'jaw', 0.02 + Math.max(0, Math.sin(t * 0.6)) ** 16 * 0.25 + (st.talk > 0 ? Math.abs(Math.sin(t * 12)) * 0.3 : 0)); // a slow gape, embers glowing in its throat
    for (let i = 1; i <= 6; i++) add(P, 'tail' + i, 0, Math.sin(t * 0.9 - i * 0.55) * 0.09 * i, 0);
    const glow = 1 + Math.sin(t * 2.3) * 0.25 + Math.sin(t * 5.1) * 0.1; for (const m of ctx.api.mats) if (m.emissive) m.emissiveIntensity = glow; // the embers breathe
  },
  gait(P, g, a) { for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, 0, Math.sin(g + ph) * 0.5 * a, 0); add(P, 'spine2', 0, Math.sin(g) * 0.15 * a, 0); add(P, 'pelvis', 0, -Math.sin(g) * 0.12 * a, 0); for (let i = 1; i <= 4; i++) add(P, 'tail' + i, 0, -Math.sin(g - i * 0.6) * 0.15 * a, 0); },
  death: (T, m, ctx) => { const u = Math.min(1, T / 1.2); for (const mm of ctx.api.mats) if (mm.emissive) mm.emissiveIntensity = Math.max(0.02, 1 - u); m.position.y = -u * 0.03; }, // it goes out like a coal
};

// ================================================================== STYMPHALIAN BIRD (custom bird rig)
const BIRD = [['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 0.95, -0.05]], ['spine', 'pelvis', [0, 1.05, 0.15]], ['neck1', 'spine', [0, 1.15, 0.3]], ['neck2', 'neck1', [0, 1.38, 0.37]], ['head', 'neck2', [0, 1.55, 0.42]], ['jaw', 'head', [0, 1.535, 0.5]], ['tail', 'pelvis', [0, 0.96, -0.34]]];
for (const [s, L] of [[1, '_L'], [-1, '_R']]) BIRD.push(['w1' + L, 'spine', [0.16 * s, 1.17, 0.12]], ['w2' + L, 'w1' + L, [0.44 * s, 1.24, 0.04]], ['w3' + L, 'w2' + L, [0.74 * s, 1.18, -0.06]], ['thigh' + L, 'pelvis', [0.1 * s, 0.88, 0.0]], ['shin' + L, 'thigh' + L, [0.11 * s, 0.52, 0.06]], ['foot' + L, 'shin' + L, [0.11 * s, 0.07, -0.01]]);
const BIJ = J(BIRD);
const BIRD_PAL = {
  plume: { s: 'feather', c: hex('#9a6a32'), tip: hex('#c89a52'), sz: 0.03, me: 0.55, ro: 0.38, age: 0.4, fn: (c, o) => { o.me = 0.55; } }, neck: { s: 'feather', c: hex('#7a5228'), tip: hex('#a87a40'), sz: 0.02, me: 0.5, ro: 0.4 },
  head: { s: 'feather', c: hex('#6a4a2a'), sz: 0.015, me: 0.4 }, beak: { s: 'metal', c: hex('#b88a48'), me: 0.8, ro: 0.25, patina: false }, leg: { s: 'scale', c: hex('#4a3a2a'), sz: 0.014 },
  talon: { s: 'keratin', c: hex('#1a1614') }, eye: { s: 'eye', c: hex('#d8401a'), pupil: 'round', pupilR: 0.25, rim: hex('#2a1408') }, default: { s: 'feather', c: hex('#9a6a32') },
};
function birdSculpt(S) {
  S.blob([0, 1.0, -0.02], [0.19, 0.2, 0.34], ['pelvis', 'spine'], { k: 0.06, tag: 'plume' });
  S.blob([0, 1.04, 0.18], [0.17, 0.2, 0.17], 'spine', { k: 0.06, tag: 'plume' });
  S.chain([[0, 1.12, 0.28], [0, 1.27, 0.37], [0, 1.4, 0.38], [0, 1.53, 0.41]], [0.1, 0.065, 0.055, 0.05], ['neck1', 'neck1', 'neck2', 'head'], { k: 0.03, tag: 'neck' });
  S.blob([0, 1.565, 0.43], [0.055, 0.058, 0.075], 'head', { k: 0.025, tag: 'head', imp: 3 });
  S.limb([0, 1.565, 0.48], [0, 1.53, 0.75], 0.03, 0.004, 'head', { k: 0.012, tag: 'beak', imp: 3 }); // the spear beak
  S.limb([0, 1.54, 0.48], [0, 1.525, 0.68], 0.022, 0.003, 'jaw', { k: 0.01, tag: 'beak', imp: 3 });
  for (let i = 0; i < 5; i++) S.limb([0, 1.6, 0.41 - i * 0.02], [0, 1.66 + i * 0.012, 0.33 - i * 0.05], 0.018, 0.003, 'head', { k: 0.01, tag: 'plume' }); // a swept crest of blades
  S.sym((s, L) => {
    S.blob([0.042 * s, 1.58, 0.47], [0.012, 0.012, 0.012], 'head', { k: 0.004, tag: 'eye', dir: [0.7 * s, 0.1, 0.6], imp: 4 });
    S.limb(BIJ['thigh' + L], BIJ['shin' + L], 0.065, 0.032, 'thigh' + L, { k: 0.03, tag: 'plume' });
    S.limb(BIJ['shin' + L], BIJ['foot' + L], 0.024, 0.02, 'shin' + L, { k: 0.01, tag: 'leg' });
    const f = BIJ['foot' + L]; for (const a of [-0.5, 0, 0.5]) S.limb([f[0], 0.04, f[2]], [f[0] + Math.sin(a) * 0.13, 0.012, f[2] + Math.cos(a) * 0.13], 0.016, 0.004, 'foot' + L, { k: 0.008, tag: 'talon' });
    S.limb([f[0], 0.04, f[2]], [f[0], 0.012, f[2] - 0.09], 0.014, 0.004, 'foot' + L, { k: 0.008, tag: 'talon' });
  });
}
const birdA = () => asset('stymphalian', { bones: BIRD, sculpt: birdSculpt, pal: BIRD_PAL, cell: 0.011, target: 8000, atlas: 512, maxChart: 0.018, woundScale: 0.6, woundSkip: ['eye', 'beak', 'talon'] });
const blade = (a, dir, len, w) => new K.Loft(8, 5).set(K.curve([a, [a[0] + dir[0] * len * 0.5, a[1] + dir[1] * len * 0.5 - 0.015, a[2] + dir[2] * len * 0.5], [a[0] + dir[0] * len, a[1] + dir[1] * len - 0.04, a[2] + dir[2] * len]]), (t) => [w * Math.sin(Math.min(1, t * 1.2 + 0.1) * Math.PI) * 0.9 + 0.003, 0.004], { ref: (t, n) => n.set(0, 1, 0) }).geo;
const BIRD_CLIPS = {
  attack: [[0, {}], [0.3, { _pos: [0, 0.25, -0.25], spine: [-0.3, 0, 0], neck1: [-0.4, 0, 0], neck2: [-0.3, 0, 0], head: [0.2, 0, 0], thigh_L: [-0.4, 0, 0], thigh_R: [-0.4, 0, 0] }],
    [0.42, { _pos: [0, -0.15, 0.55], spine: [0.35, 0, 0], neck1: [0.5, 0, 0], neck2: [0.2, 0, 0], head: [0.1, 0, 0], jaw: [0.3, 0, 0], thigh_L: [-0.9, 0, 0], thigh_R: [-0.9, 0, 0], shin_L: [0.4, 0, 0], shin_R: [0.4, 0, 0] }],
    [0.62, { _pos: [0, 0, 0.3], neck1: [0.2, 0, 0] }], [0.95, {}]],
  cast: [[0, {}], [0.35, { spine: [-0.2, 0, 0], neck1: [-0.5, 0, 0], head: [-0.4, 0, 0], jaw: [0.5, 0, 0] }], [0.9, { neck1: [-0.45, 0, 0], head: [-0.35, 0, 0], jaw: [0.45, 0, 0] }], [1.3, {}]],
  hurt: [[0, {}], [0.1, { _pos: [0, 0.05, -0.2], spine: [-0.2, 0.2, 0.1], neck1: [-0.3, 0.3, 0], head: [-0.4, 0.3, 0.2], jaw: [0.4, 0, 0] }], [0.35, { head: [0.1, -0.1, 0] }], [0.7, {}]],
  die: [[0, {}], [0.25, { neck1: [-0.4, 0.3, 0], head: [-0.5, 0.3, 0.3], jaw: [0.5, 0, 0] }], [0.7, { spine: [0.5, 0, 0], neck1: [0.6, 0.3, 0], neck2: [0.4, 0, 0], head: [0.3, 0.4, 0.4], thigh_L: [-0.8, 0, 0.2], thigh_R: [-0.6, 0, -0.2] }]],
};
const BIRD_SPEC = {
  id: 'stymphalian', bones: BIRD, height: 1.7, asset: birdA, clips: BIRD_CLIPS, impact: 0.42, lungeK: 0.08,
  follow: { neck2: [16, 0.45], head: [14, 0.42], jaw: [18, 0.3], tail: [8, 0.3] },
  props(ctx) { // hammered-bronze blade feathers on the wing bones and the tail, one draw call
    const m = K.uvMat('stym-blade', 32, 128, (u, v, o) => { const vane = Math.abs(u - 0.5) < 0.04; const ridge = Math.sin(v * 50 + Math.abs(u - 0.5) * 24) > 0.86; K.tone(v > 0.82 ? hex('#e2b468') : v > 0.5 ? hex('#b08040') : hex('#7a5228'), K.band(0.55 + Math.cos(u * 6.28) * 0.14 + (vane ? 0.22 : 0) + (ridge ? -0.08 : 0)), o.col); o.me = 0.75; o.ro = 0.28; });
    const parts = []; const B = ctx.B.map;
    for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
      const w1 = B['w1' + L].userData.rest.toArray(), w2 = B['w2' + L].userData.rest.toArray(), w3 = B['w3' + L].userData.rest.toArray(), tip = [1.05 * s, 1.1, -0.12];
      for (let i = 0; i < 9; i++) { const k = i / 8; parts.push([blade(lerp3(w3, tip, k), [s * (0.2 + k * 0.8), -0.15, -1 + k * 0.5], 0.55 - Math.abs(k - 0.5) * 0.2, 0.05), 'w3' + L]); }
      for (let i = 0; i < 8; i++) { const k = i / 7; parts.push([blade(lerp3(w2, w3, k), [s * 0.15, -0.2, -1], 0.44, 0.05), 'w2' + L]); }
      for (let i = 0; i < 6; i++) { const k = i / 5; const a = lerp3(w1, w2, k); parts.push([blade([a[0], a[1] + 0.02, a[2]], [s * 0.1, -0.1, -1], 0.26, 0.04), 'w1' + L]); }
      parts.push([new K.Loft(10, 8).set(K.curve([w1, w2, w3, tip]), (t) => 0.045 * (1 - t * 0.7)).geo, 'w2' + L]);
    }
    const tp = B.tail.userData.rest.toArray(); for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 0.9; parts.push([blade(tp, [Math.sin(a) * 0.5, -0.15, -1], 0.5, 0.05), 'tail']); }
    const mat = ctx.own(m); mat.metalness = 0.65; mat.roughness = 0.32; rigidSkinned(ctx.B, parts, mat, ctx.model);
  },
  idle(P, t, st) {
    const fl = Math.sin(t * 4.2); add(P, 'spine', -0.08 + Math.sin(t * 1.3) * 0.02); add(P, 'neck1', Math.sin(t * 0.7) * 0.06, Math.sin(t * 0.45) * 0.15); add(P, 'head', Math.sin(t * 2.7) * 0.02, Math.round(Math.sin(t * 0.6) * 3) / 3 * 0.3, 0); // jerky bird head turns
    add(P, 'jaw', 0.02 + (st.talk > 0 ? Math.abs(Math.sin(t * 15)) * 0.3 : 0)); add(P, 'tail', Math.sin(t * 1.1) * 0.05, Math.sin(t * 0.8) * 0.1, 0);
    for (const [s, L] of [[1, '_L'], [-1, '_R']]) { add(P, 'w1' + L, 0, -0.3 * s, (0.2 + fl * 0.5) * s); add(P, 'w2' + L, 0, 0.2 * s, (-0.1 - fl * 0.25) * s); add(P, 'w3' + L, 0, 0.15 * s, (-0.1 - fl * 0.2) * s); add(P, 'thigh' + L, -0.25); add(P, 'shin' + L, 0.4); add(P, 'foot' + L, -0.15); }
  },
  hover: (t, st) => (st.dead > 0 ? Math.max(0, 0.45 * (1 - Math.min(1, st.deadT / 0.45) ** 2)) : 0.45 + Math.sin(t * 4.2) * 0.05),
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.05, rot: 1.3, lift: 0.04, slide: 0.06, t0: 0.4, t1: 0.7 }),
};

// ================================================================== KHALKOTAUROS (the bronze bull)
const BU = { Lb: 1.35, Hw: 1.18, W: 0.26, Ln: 0.3, Lh: 0.55, Hd: -0.04, tail: 4, tailDir: [0, -0.85, -0.45], tailLen: 0.75 };
const BULL = quadRows(BU); const UJ = J(BULL); const UH = UJ.head;
const BULL_PAL = {
  bronze: { s: 'metal', c: hex('#9a6c38'), me: 0.7, ro: 0.36, seam: 0.0035, glowC: [255, 160, 60], e: [200, 90, 20], rivet: 0.06 },
  dark: { s: 'metal', c: hex('#5a3e22'), me: 0.65, ro: 0.45 }, glow: { s: 'dark', c: hex('#ffb040'), e: [255, 140, 30] }, hoof: { s: 'metal', c: hex('#2e2620'), me: 0.6, ro: 0.5, patina: false },
  default: { s: 'metal', c: hex('#8e6434'), me: 0.7 },
};
function bullSculpt(S) {
  sculptQuad(S, UJ, BU, { bulk: 1.28, depth: 1.15, tuck: 0.12, hoof: true, legR: 0.95, tags: { body: 'bronze', belly: 'bronze', leg: 'bronze', paw: 'hoof' } });
  const [, hy, hz] = UH;
  S.blob([0, 1.4, 0.42], [0.3, 0.2, 0.34], ['spine2', 'spine3'], { k: 0.08, tag: 'bronze' }); // the hump
  S.limb([0, 1.22, 0.6], [0, 1.34, 0.9], 0.34, 0.22, ['neck1', 'neck2'], { k: 0.08, tag: 'bronze' });
  S.blob([0, 1.0, 0.78], [0.12, 0.22, 0.15], 'neck1', { k: 0.06, tag: 'bronze' }); // dewlap
  S.box([0, hy + 0.01, hz + 0.05], [0.16, 0.17, 0.17], 0.08, 'head', { k: 0.05, tag: 'bronze', imp: 3 });
  S.limb([0, hy - 0.03, hz + 0.12], [0, hy - 0.12, hz + 0.38], 0.15, 0.12, 'head', { k: 0.05, tag: 'bronze', imp: 3 });
  S.limb([0, hy - 0.16, hz + 0.12], [0, hy - 0.19, hz + 0.34], 0.1, 0.08, 'jaw', { k: 0.04, tag: 'dark', imp: 3 });
  S.box([0, hy - 0.16, hz + 0.3], [0.1, 0.02, 0.12], 0.01, 'head', { k: 0.01, tag: 'glow', sub: true }); // the furnace maw
  S.sym((s, L) => {
    S.blob([0.065 * s, hy - 0.12, hz + 0.45], [0.035, 0.028, 0.025], 'head', { k: 0.01, tag: 'glow', sub: true }); // nostrils, lit from inside
    S.blob([0.14 * s, hy + 0.06, hz + 0.18], [0.03, 0.022, 0.02], 'head', { k: 0.006, tag: 'glow', imp: 4 }); // furnace eyes
    S.blob([0.15 * s, hy + 0.09, hz + 0.18], [0.05, 0.02, 0.04], 'head', { k: 0.015, tag: 'dark', imp: 3 });
    S.blob([0.19 * s, hy + 0.12, hz - 0.02], [0.08, 0.04, 0.02], 'ear' + L, { k: 0.015, tag: 'dark', rot: [0, 0, -0.4 * s] });
  });
  S.blob([0, 1.05, 0.0], [0.08, 0.08, 0.1], 'spine2', { k: 0.03, tag: 'glow' }); // the belly furnace door
  const T = ['tail1', 'tail2', 'tail3', 'tail4']; const tp = T.map((n) => UJ[n]); tp.push(BULL.tailEnd); S.chain(tp, [0.045, 0.035, 0.03, 0.025, 0.06], T, { k: 0.03, tag: 'dark' });
}
const bullA = () => asset('bronze_bull', { bones: BULL, sculpt: bullSculpt, pal: BULL_PAL, cell: 0.02, target: 10000, atlas: 512, maxChart: 0.03, woundScale: 1, woundSkip: ['glow', 'hoof'] });
const BULL_CLIPS = {
  attack: [[0, {}], [0.3, { _pos: [0, -0.06, -0.2], neck1: [0.4, 0, 0], head: [0.3, 0, 0], farm_L: [0.4, 0, 0], thigh_L: [-0.4, 0, 0], thigh_R: [-0.45, 0, 0] }],
    [0.42, { _pos: [0, 0.04, 0.6], neck1: [0.3, 0, 0], head: [-0.6, 0.25, 0.25], farm_L: [-0.8, 0, 0], farm_R: [-0.7, 0, 0], thigh_L: [0.5, 0, 0], thigh_R: [0.5, 0, 0] }], [0.62, { _pos: [0, 0, 0.35], head: [-0.2, -0.2, -0.15] }], [0.95, {}]],
  cast: [[0, {}], [0.35, { neck1: [-0.3, 0, 0], head: [-0.5, 0, 0], jaw: [0.5, 0, 0] }], [0.9, { neck1: [-0.2, 0, 0], head: [-0.35, 0, 0], jaw: [0.6, 0, 0] }], [1.3, {}]], // the fire breath
  hurt: [[0, {}], [0.1, { _pos: [0, 0.03, -0.14], spine2: [-0.06, 0.1, 0.05], neck1: [-0.15, 0.2, 0], head: [-0.2, 0.25, 0.1], jaw: [0.3, 0, 0], tail1: [-0.5, 0, 0] }], [0.35, { head: [0.1, -0.1, 0] }], [0.7, {}]],
  die: [[0, {}], [0.3, { neck1: [-0.2, 0, 0], head: [-0.2, 0, 0], farm_L: [0.4, 0, 0], farm_R: [0.4, 0, 0] }], [0.8, { farm_L: [0.9, 0, 0], farm_R: [0.9, 0, 0], thigh_L: [-0.7, 0, 0], thigh_R: [-0.7, 0, 0], neck1: [0.4, 0, 0], head: [0.3, 0, 0] }]],
};
const BULL_SPEC = {
  id: 'bronze_bull', bones: BULL, height: 1.75, asset: bullA, clips: BULL_CLIPS, impact: 0.42, lungeK: 0.08,
  follow: { neck2: [18, 0.5], head: [16, 0.45], jaw: [14, 0.3], tail1: [7, 0.25], tail2: [6.5, 0.25], tail3: [6, 0.25], tail4: [5.5, 0.25] },
  props(ctx) { // great forward-swept horns of dark iron
    const hm = K.uvMat('bull-horn', 16, 48, (u, v, o) => { K.tone(v > 0.8 ? hex('#d0b078') : hex('#3a2c22'), K.band(0.5 + Math.cos(u * 6.28) * 0.22 + (Math.sin(v * 50) > 0.8 ? -0.1 : 0), 3), o.col); o.me = 0.5; });
    const [, hy, hz] = UH; const parts = []; for (const s of [-1, 1]) parts.push([curved([0.15 * s, hy + 0.13, hz + 0.06], [1 * s, 0.25, 0.35], 0.5, 0.06, [-0.2 * s, 0.3, 0.25], 9, 7), 'head']);
    rigidSkinned(ctx.B, parts, ctx.own(hm), ctx.model);
    for (const m of ctx.api.mats) { m.metalness = 0.6; m.roughness = 0.38; }
  },
  idle(P, t, st, ctx) {
    const br = Math.sin(t * 1.3); add(P, 'spine2', br * 0.015); add(P, 'neck1', 0.06 + Math.sin(t * 0.5) * 0.04, Math.sin(t * 0.35) * 0.08); add(P, 'head', 0.05, Math.sin(t * 0.35 + 0.5) * 0.08, 0);
    add(P, 'jaw', 0.03 + (st.talk > 0 ? Math.abs(Math.sin(t * 12)) * 0.25 : 0)); add(P, 'tail1', 0.1, Math.sin(t * 2.2) * 0.25, 0); add(P, 'farm_R', Math.max(0, Math.sin(t * 0.31 + 2)) ** 14 * -0.5);
    const fu = 1.0 + Math.sin(t * 3.1) * 0.2 + Math.sin(t * 7.3) * 0.08; for (const m of ctx.api.mats) if (m.emissive) m.emissiveIntensity = st.dead > 0 ? Math.max(0.03, fu * (1 - st.deadT)) : fu; // the furnace flickers
  },
  gait(P, g, a) { for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, Math.sin(g + ph) * 0.5 * a); add(P, 'head', Math.sin(g * 2) * 0.05 * a); },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.08, rot: 1.45, lift: 0.08, slide: 0.05, t0: 0.4, t1: 0.75 }), // it topples like a statue
};

// ================================================================== LADON (serpent of the Hesperides)
const LAD = [['root', null, [0, 0, 0]], ['coil', 'root', [0, 0.35, -0.3]], ['n1', 'coil', [0.1, 0.55, 0.25]], ['n2', 'n1', [0.05, 0.98, 0.42]], ['n3', 'n2', [-0.02, 1.46, 0.36]], ['n4', 'n3', [0, 1.92, 0.18]], ['n5', 'n4', [0, 2.32, 0.18]], ['n6', 'n5', [0, 2.62, 0.38]], ['head', 'n6', [0, 2.78, 0.62]], ['jaw', 'head', [0, 2.71, 0.7]], ['t1', 'coil', [-0.7, 0.18, -0.9]], ['t2', 't1', [-1.15, 0.12, -0.65]], ['t3', 't2', [-1.45, 0.08, -0.3]]];
const LJ = J(LAD);
const plates = (c, o, q, L) => { if (c.nz > 0.55 && Math.abs(c.x) < 0.14 && c.y > 0.6) { const band = ((c.y * 9) % 1 + 1) % 1 < 0.12; K.tone(hex('#d6c486'), L + (band ? -0.18 : 0.04), o.col); } };
const LAD_PAL = {
  scale: { s: 'scale', c: hex('#5a6e2e'), back: hex('#33461c'), backY: 0.45, sz: 0.045, age: 0.85, fn: plates }, belly: { s: 'scale', c: hex('#d0bc80'), sz: 0.05, age: 0.5 },
  crest: { s: 'keratin', c: hex('#8a6a2a'), rings: 60 }, horn: { s: 'keratin', c: hex('#cbb27a'), rings: 80 }, eye: { s: 'eye', c: hex('#e8c030'), pupil: 'slit', rim: hex('#1a1408') },
  mouth: { s: 'dark', c: hex('#5a1420') }, gold: { s: 'metal', c: hex('#e8b830'), me: 0.85, ro: 0.25, patina: false, e: [70, 46, 6] }, wood: { s: 'wood', c: hex('#4a3626'), grain: 30 }, leaf: { s: 'cloth', c: hex('#3e5a26'), folds: 14 },
  default: { s: 'scale', c: hex('#5a6e2e') },
};
function ladSculpt(S) {
  // three coils stacked round the stump of the apple tree
  for (let r = 0; r < 3; r++) { const R = 1.0 - r * 0.24, y = 0.19 + r * 0.34, w = 0.2 - r * 0.02; const pts = []; const n = 16; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2 + r * 0.9; pts.push([Math.sin(a) * R, y + Math.sin(a * 2 + r) * 0.04, -0.3 + Math.cos(a) * R * 0.85]); } S.chain(pts, pts.map(() => w), 'coil', { k: 0.03, tag: 'scale' }); }
  // the stump and its three golden apples
  S.limb([0, 0.0, -0.3], [0.04, 1.05, -0.32], 0.16, 0.1, 'coil', { k: 0.06, tag: 'wood' }); S.limb([0.04, 0.95, -0.32], [0.3, 1.25, -0.4], 0.06, 0.03, 'coil', { k: 0.04, tag: 'wood' }); S.limb([0.04, 0.95, -0.32], [-0.25, 1.3, -0.25], 0.05, 0.025, 'coil', { k: 0.04, tag: 'wood' });
  for (const [x, y, z] of [[0.3, 1.18, -0.42], [-0.24, 1.22, -0.26], [0.05, 1.12, -0.12]]) { S.blob([x, y, z], [0.075, 0.07, 0.075], 'coil', { k: 0.02, tag: 'gold' }); S.blob([x + 0.04, y + 0.05, z], [0.05, 0.015, 0.03], 'coil', { k: 0.01, tag: 'leaf' }); }
  // the rising neck, belly plates forward, a crest of spines down its back
  const N = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'head']; const np = [[0.2, 0.42, 0.25], ...N.map((n) => LJ[n])];
  S.chain(np, [0.27, 0.25, 0.23, 0.21, 0.19, 0.17, 0.15, 0.13], ['n1', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'head'], { k: 0.08, tag: 'scale' });
  for (let i = 1; i < N.length; i++) for (let j = 0; j < 3; j++) { const p = lerp3(LJ[N[i - 1]], LJ[N[i]], j / 3); S.limb([p[0], p[1] + 0.02, p[2] - 0.17], [p[0], p[1] + 0.12, p[2] - 0.32], 0.05, 0.006, N[i - 1], { k: 0.03, tag: 'crest' }); }
  // the head: a long dragon-serpent skull, brow horns, a beard of spines (the hundred voices, as a hundred quills)
  const [, hy, hz] = LJ.head;
  S.blob([0, hy + 0.04, hz + 0.02], [0.17, 0.13, 0.22], 'head', { k: 0.06, tag: 'scale', imp: 3 }); S.limb([0, hy + 0.02, hz + 0.1], [0, hy - 0.02, hz + 0.4], 0.12, 0.07, 'head', { k: 0.05, tag: 'scale', imp: 3 });
  S.limb([0, hy - 0.08, hz + 0.08], [0, hy - 0.1, hz + 0.36], 0.09, 0.05, 'jaw', { k: 0.04, tag: 'belly', imp: 3 }); S.box([0, hy - 0.06, hz + 0.25], [0.09, 0.008, 0.16], 0.004, 'head', { k: 0.008, tag: 'mouth', sub: true, rot: [0.08, 0, 0] });
  S.sym((s) => {
    S.blob([0.1 * s, hy + 0.08, hz + 0.18], [0.03, 0.022, 0.026], 'head', { k: 0.006, tag: 'eye', dir: [0.7 * s, 0.2, 0.6], imp: 4 }); S.blob([0.11 * s, hy + 0.11, hz + 0.16], [0.05, 0.02, 0.06], 'head', { k: 0.02, tag: 'scale', imp: 3 });
    for (let i = 0; i < 6; i++) S.limb([0.12 * s, hy - 0.04 - i * 0.02, hz - 0.02 + i * 0.04], [0.26 * s, hy - 0.12 - i * 0.03, hz - 0.12 + i * 0.03], 0.025, 0.004, 'jaw', { k: 0.012, tag: 'crest' });
    S.blob([0.04 * s, hy - 0.01, hz + 0.42], [0.012, 0.01, 0.01], 'head', { k: 0.004, tag: 'mouth', sub: true });
  });
  const T = ['t1', 't2', 't3']; S.chain([[-0.4, 0.2, -1.0], ...T.map((n) => LJ[n]), [-1.55, 0.06, 0.0]], [0.22, 0.18, 0.13, 0.08, 0.02], ['coil', 't1', 't2', 't3', 't3'], { k: 0.06, tag: 'scale' });
}
const ladA = () => asset('ladon', { bones: LAD, sculpt: ladSculpt, pal: LAD_PAL, cell: 0.028, target: 12000, atlas: 1024, maxChart: 0.04, woundScale: 1.4, woundSkip: ['eye', 'gold', 'wood', 'leaf', 'crest', 'mouth'] });
const LAD_CLIPS = {
  attack: [[0, {}], [0.32, { n3: [-0.15, 0, 0], n4: [-0.3, 0, 0], n5: [-0.35, 0, 0], n6: [-0.2, 0, 0], head: [0.2, 0, 0], jaw: [0.3, 0, 0] }],
    [0.44, { _pos: [0, 0, 0.3], n2: [0.15, 0, 0], n3: [0.3, 0, 0], n4: [0.35, 0, 0], n5: [0.3, 0, 0], n6: [0.25, 0, 0], head: [0.1, 0, 0], jaw: [0.7, 0, 0] }],
    [0.64, { n3: [0.15, 0, 0], n4: [0.15, 0, 0], jaw: [0.1, 0, 0] }], [1.0, {}]],
  cast: [[0, {}], [0.4, { n4: [-0.15, 0, 0], n5: [-0.2, 0, 0], head: [-0.35, 0, 0], jaw: [0.6, 0, 0] }], [1.0, { n4: [-0.12, 0.1, 0], n5: [-0.18, 0.1, 0], head: [-0.3, -0.1, 0], jaw: [0.55, 0, 0] }], [1.4, {}]], // the hundred-voiced hiss
  hurt: [[0, {}], [0.12, { n3: [-0.1, 0.1, 0.05], n4: [-0.15, 0.15, 0.08], n5: [-0.2, 0.2, 0.1], head: [-0.3, 0.3, 0.2], jaw: [0.4, 0, 0] }], [0.4, { head: [0.1, -0.1, 0] }], [0.8, {}]],
  die: [[0, {}], [0.3, { n4: [-0.2, 0.2, 0], head: [-0.3, 0.2, 0.2], jaw: [0.5, 0, 0] }], [1.0, { n2: [0.35, 0.1, 0], n3: [0.45, 0.1, 0.1], n4: [0.5, 0, 0.1], n5: [0.45, 0, 0], n6: [0.3, 0, 0], head: [0.2, 0.3, 0.4], jaw: [0.35, 0, 0], t1: [0, 0.3, 0], t2: [0, 0.3, 0] }]], // the neck slumps across its own coils
};
const LAD_SPEC = {
  id: 'ladon', bones: LAD, height: 3.0, asset: ladA, clips: LAD_CLIPS, impact: 0.45, lungeK: 0.06,
  follow: { n4: [10, 0.5], n5: [9, 0.48], n6: [8, 0.46], head: [8, 0.45], jaw: [16, 0.3], t2: [6, 0.3], t3: [5, 0.3] },
  props(ctx) { // swept-back brow horns
    const hm = K.uvMat('ladon-horn', 16, 48, (u, v, o) => K.tone(v > 0.75 ? hex('#efe0b0') : hex('#9a7a42'), K.band(0.55 + Math.cos(u * 6.28) * 0.2 + (Math.sin(v * 40) > 0.82 ? -0.1 : 0), 3), o.col));
    const [, hy, hz] = LJ.head; const parts = []; for (const s of [-1, 1]) { parts.push([curved([0.11 * s, hy + 0.13, hz + 0.05], [0.4 * s, 0.5, -1], 0.42, 0.04, [0.05 * s, 0.15, 0], 8, 6), 'head'], [curved([0.15 * s, hy + 0.06, hz - 0.04], [0.7 * s, 0.2, -1], 0.22, 0.025, [0, 0.05, 0], 6, 5), 'head']); }
    rigidSkinned(ctx.B, parts, ctx.own(hm), ctx.model);
  },
  idle(P, t, st) {
    const sw = Math.sin(t * 0.6), sw2 = Math.sin(t * 0.6 - 0.8);
    add(P, 'n2', Math.sin(t * 0.9) * 0.02, sw * 0.04, 0); add(P, 'n3', 0, sw * 0.05, sw2 * 0.03); add(P, 'n4', Math.sin(t * 0.9 + 1) * 0.03, sw2 * 0.06, 0); add(P, 'n5', 0, sw2 * 0.07, 0); add(P, 'head', Math.sin(t * 1.4) * 0.03, Math.sin(t * 0.5 + 1) * 0.14, Math.sin(t * 0.4) * 0.08);
    add(P, 'jaw', 0.04 + Math.max(0, Math.sin(t * 0.8)) ** 18 * 0.35 + (st.talk > 0 ? Math.abs(Math.sin(t * 11)) * 0.4 : 0)); // a forked tongue-flick gape
    add(P, 't2', 0, Math.sin(t * 1.1) * 0.12, 0); add(P, 't3', 0, Math.sin(t * 1.1 - 0.7) * 0.2, 0);
  },
  death: () => {}, // the clip slumps the neck; the coils stay where they lie
};

const BUILD = { karkinos: CRAB_SPEC, boar: BOAR_SPEC, teumessian_fox: FOX_SPEC, salamander: SAL_SPEC, stymphalian: BIRD_SPEC, bronze_bull: BULL_SPEC, ladon: LAD_SPEC };
const ASSETS = { karkinos: crabA, boar: boarA, teumessian_fox: foxA, salamander: salA, stymphalian: birdA, bronze_bull: bullA, ladon: ladA };
export const BESTIARY_IDS = Object.keys(BUILD);
export function createBestiary(id, seed = 1) {
  const api = createGeneric(BUILD[id], seed);
  if (id === 'karkinos') { const st = api.root.userData; api.flip = (on) => { st.flipped = !!on; }; }
  return api;
}
export const warmBestiary = (id) => void ASSETS[id]?.();
void THREE;
