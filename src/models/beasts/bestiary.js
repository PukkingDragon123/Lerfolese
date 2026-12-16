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
import { quadCage, WOLF_DEF, eyeMat, eyeGeo, ramp, flow, feather, FE, lowN, mixq, sst, v3, lipY, jawTop, loop, F4, mir, sweep, PROF, chainWeights, eyePair, furDetail, clawParts, clawMat, scaleDetail } from './wolf.js';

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
const crabA = () => cageAsset('karkinos', { bones: CRAB, build: crabBuild, paint: crabPaint, detail: scaleDetail({ kind: 'pits', size: 0.016, sy: 1, dens: 0.3, tip: 0.12, root: 0.3 }), atlas: 768, maxChart: 0.025, woundScale: 0.6, woundOk: (p, b) => (b === 'body' && p[1] > 0.6) || b.startsWith('carm') || b === 'claw_L' || b === 'claw_R' });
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
const boarA = () => cageAsset('boar', { bones: BOARI.BONES, build: boarBuild, paint: boarPaint, detail: furDetail(BOARI.GROUP, { size: 0.024, stretch: 3.4, w: 0.26, tip: 0.16, root: 0.22, dirt: 0.2, skip: (c, g) => g === 'head' && c.z > 0.86 }), atlas: 768, maxChart: 0.03, woundScale: 0.9, woundOk: (p, b) => !['head', 'jaw', 'ear_L', 'ear_R', 'fpaw_L', 'fpaw_R', 'hock_L', 'hock_R'].includes(b) && p[1] > 0.2 && Math.abs(p[0]) > 0.03 });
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
const foxA = () => cageAsset('teumessian_fox', { bones: FOXI.BONES, build: FOXI.build, paint: foxPaint, detail: furDetail(FOXI.GROUP, { size: 0.019, dirt: 0.12, k: { tail: 1.5 }, skip: (c, g) => g === 'jaw' || g === 'head' || g === 'ear' }), atlas: 768, maxChart: 0.02, woundScale: 0.6, woundOk: (p, b) => !['head', 'jaw', 'ear_L', 'ear_R', 'fpaw_L', 'fpaw_R', 'hock_L', 'hock_R'].includes(b) && p[1] > 0.12 });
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
    rigidSkinned(ctx.B, clawParts(FOXI, { len: 0.017, r: 0.0034 }), ctx.own(clawMat('fox', [22, 18, 18], [118, 106, 92])), ctx.model);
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
// An authored cage: one continuous body from the tail tip to the blunt snout (a broad flat head wider than the neck, a long
// trunk ribbed by costal grooves, a laterally flattened tail), a tucked lower jaw, big kidney-shaped parotoid glands behind
// protruding black eyes, and truly sprawled limbs: the upper arm out sideways to the elbow, the forearm straight down, the
// hand flat with four short fingers (five toes behind). Glossy black hide, two dorsolateral rows of fire-yellow blotches that
// glow like embers, an ember-lit mouth.
const SAL = [['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 0.26, -0.5]], ['spine1', 'pelvis', [0, 0.27, -0.2]], ['spine2', 'spine1', [0, 0.275, 0.12]], ['spine3', 'spine2', [0, 0.27, 0.42]],
  ['neck1', 'spine3', [0, 0.265, 0.56]], ['neck2', 'neck1', [0, 0.265, 0.66]], ['head', 'neck2', [0, 0.27, 0.74]], ['jaw', 'head', [0, 0.215, 0.66]],
  ['tail1', 'pelvis', [0, 0.25, -0.68]], ['tail2', 'tail1', [0, 0.23, -0.9]], ['tail3', 'tail2', [0, 0.2, -1.12]], ['tail4', 'tail3', [0, 0.17, -1.33]], ['tail5', 'tail4', [0, 0.14, -1.53]], ['tail6', 'tail5', [0, 0.11, -1.72]]];
const SLEG = { fore: { S: [0.08, 0.25, 0.44], E: [0.3, 0.268, 0.42], W: [0.33, 0.07, 0.47], hand: [0.36, 0.022, 0.535], toes: [-0.55, -0.12, 0.3, 0.75], r: 1 }, hind: { S: [0.08, 0.25, -0.5], E: [0.31, 0.275, -0.45], W: [0.345, 0.07, -0.56], hand: [0.39, 0.022, -0.53], toes: [-0.1, 0.35, 0.8, 1.25, 1.75], r: 1.15 } };
for (const [s, L] of [[1, '_L'], [-1, '_R']]) for (const [k, n] of [['fore', ['farm', 'fore', 'fpaw']], ['hind', ['thigh', 'shin', 'hock']]]) { const G = SLEG[k], m = (p) => [p[0] * s, p[1], p[2]]; SAL.push([n[0] + L, k === 'fore' ? 'spine3' : 'pelvis', m(G.S)], [n[1] + L, n[0] + L, m(G.E)], [n[2] + L, n[1] + L, m(G.W)]); }
const SJ = J(SAL);
// body loops tail tip -> snout: [z, top, bottom, half-width]; costal grooves between the limbs
const SBODY = [[-1.9, 0.1, 0.068, 0.014], [-1.8, 0.128, 0.072, 0.024], [-1.65, 0.16, 0.08, 0.036], [-1.48, 0.192, 0.09, 0.048], [-1.3, 0.226, 0.1, 0.059], [-1.12, 0.258, 0.11, 0.069], [-0.95, 0.29, 0.122, 0.08],
  [-0.8, 0.315, 0.135, 0.087], [-0.68, 0.335, 0.14, 0.104], [-0.58, 0.345, 0.15, 0.126], [-0.48, 0.352, 0.155, 0.138]];
const GROOVES = []; for (let i = 0; i < 11; i++) { const z = -0.38 + i * 0.07, g = i % 2 === 1; if (g) GROOVES.push(z); SBODY.push([z, 0.358, g ? 0.15 : 0.143 + Math.abs(i - 5) * 0.002, g ? 0.141 : 0.15]); }
SBODY.push([0.4, 0.354, 0.155, 0.142], [0.48, 0.346, 0.16, 0.131], [0.56, 0.338, 0.172, 0.118], [0.62, 0.342, 0.184, 0.128], [0.68, 0.346, 0.206, 0.142], [0.74, 0.345, 0.213, 0.14], [0.8, 0.335, 0.217, 0.13], [0.86, 0.318, 0.221, 0.112], [0.91, 0.298, 0.226, 0.09], [0.945, 0.278, 0.23, 0.062]);
const SJAW = [[0.63, 0.27, 0.19, 0.115], [0.7, 0.275, 0.176, 0.132], [0.78, 0.275, 0.178, 0.124], [0.86, 0.27, 0.189, 0.104], [0.92, 0.262, 0.199, 0.08], [0.946, 0.255, 0.209, 0.05]];
const SGL = [[0.585, 0.335, 0.03, 0.016], [0.63, 0.35, 0.046, 0.03], [0.69, 0.352, 0.046, 0.03], [0.735, 0.342, 0.03, 0.018]]; // parotoid gland: [z, top, half-width, half-height] at x 0.088
const salTrunk = chainWeights(SJ, ['pelvis', 'spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'head'], 0.08), salTail = chainWeights(SJ, ['pelvis', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'], 0.07);
const salW = (p) => (p[2] < -0.5 ? salTail(p) : salTrunk(p));
let SEYES = [];
function salBuild(C) {
  sweep(C, SBODY.map(([z, t, b, w]) => ({ p: [0, (t + b) / 2, z], w, h: (t - b) / 2 })), { prof: PROF.keel, b: salW, start: [0, 0.082, -1.96], end: [0, 0.255, 0.964] });
  sweep(C, SJAW.map(([z, t, b, w]) => ({ p: [0, (t + b) / 2, z], w, h: (t - b) / 2 })), { prof: PROF.keel, b: 'jaw', end: [0, 0.232, 0.958] });
  for (const s of [1, -1]) {
    sweep(C, SGL.map(([z, t, w, h]) => ({ p: [0.088 * s, t - h, z], w, h })), { prof: PROF.hex, b: (p) => (p[2] < 0.66 ? [['neck2', 0.5], ['head', 0.5]] : [['head', 1]]), start: [0.086 * s, 0.32, 0.56], end: [0.086 * s, 0.33, 0.758] }); // parotoid
    sweep(C, [{ p: [0.088 * s, 0.322, 0.765], w: 0.03, h: 0.014 }, { p: [0.097 * s, 0.332, 0.8], w: 0.038, h: 0.024 }, { p: [0.092 * s, 0.326, 0.836], w: 0.03, h: 0.015 }], { up: [0.6 * s, 1, 0], prof: PROF.oct, b: 'head', start: [0.085 * s, 0.315, 0.75], end: [0.085 * s, 0.315, 0.85] }); // the eye turret
    for (const [k, n] of [['fore', ['farm', 'fore', 'fpaw']], ['hind', ['thigh', 'shin', 'hock']]]) {
      const G = SLEG[k], r = G.r, m = (p) => [p[0] * s, p[1], p[2]], L = s > 0 ? '_L' : '_R', [A, B, P] = n.map((x) => x + L);
      sweep(C, [{ p: m(G.S), w: 0.052 * r, h: 0.056 * r, b: A }, { p: m(lerp3(G.S, G.E, 0.55)), w: 0.05 * r, h: 0.05 * r, b: A }, { p: m(G.E), w: 0.044 * r, h: 0.05 * r, b: [[A, 0.5], [B, 0.5]] },
        { p: m(lerp3(G.E, G.W, 0.5)), w: 0.036 * r, h: 0.036 * r, b: B }, { p: m(G.W), w: 0.034 * r, h: 0.033 * r, b: [[B, 0.5], [P, 0.5]] }, { p: m([G.W[0] + 0.006, 0.035, G.W[2] + 0.01]), w: 0.04 * r, h: 0.03 * r, b: P }], { side: [0, 0, 1], prof: PROF.oct });
      const h0 = m([G.W[0] + 0.004, 0.03, G.W[2] + (k === 'fore' ? 0.005 : 0.01)]), h1 = m(G.hand); // the flat hand, then short spread fingers
      sweep(C, [{ p: h0, w: 0.044 * r, h: 0.017 }, { p: h1, w: 0.05 * r, h: 0.015 }], { prof: PROF.hex, b: P });
      for (const a of G.toes) { const d = [Math.sin(a) * s, 0, Math.cos(a)], l = (0.075 - Math.abs(a - 0.35) * 0.012) * r; sweep(C, [{ p: v3.add(h1, v3.mul(d, -0.01)), w: 0.016, h: 0.012 }, { p: v3.add(h1, v3.mul(d, l * 0.55), [0, 0.002, 0]), w: 0.014, h: 0.011 }], { prof: PROF.hex, b: P, end: v3.add(h1, v3.mul(d, l), [0, -0.006, 0]) }); }
    }
  }
  SEYES = eyePair(C, { from: [0.095, 0.332, 0.8], dir: [0.78, 0.62, 0.08], n: [0.78, 0.6, 0.18], up: [0, 0.4, -1], size: [0.027, 0.02], sink: 0.003 });
}
const SX = { black: hex('#1d1b20'), belly: hex('#2b2930'), yellow: hex('#eaab22'), ember: hex('#e07a1c'), mouth: hex('#ff7a2a'), toe: hex('#29262b') };
const inGland = (c) => Math.abs(Math.abs(c.x) - 0.088) < 0.05 && c.z > 0.57 && c.z < 0.75 && c.y > 0.33;
function salPaint(c, o) {
  const b = c.b, ax = Math.abs(c.x); let col = SX.black, L = 0.5 + c.ny * 0.06 + (lowN(c, 12) - 0.5) * 0.04, glow = false; o.ro = 0.44;
  const head = b === 'head' || b === 'neck2';
  if (b === 'jaw') { if (c.ny > 0.5 && ax < 0.07) { ramp(SX.mouth, 0.55, o.col); o.em = [210, 86, 18]; return; } col = c.ny < -0.3 ? SX.belly : SX.black; }
  else if (b.startsWith('f') || b.startsWith('thigh') || b.startsWith('shin') || b.startsWith('hock')) {
    const up = c.ny + (lowN(c, 9, 3) - 0.5) * 0.8; const fp = b.startsWith('fpaw') || b.startsWith('hock');
    if (!fp && up > 0.3 && lowN(c, 6, 7) > 0.5) glow = true; // a yellow patch over the upper arm and thigh
    if (fp && c.y < 0.03) col = SX.toe;
  } else {
    if (head && c.z > 0.66 && c.ny < -0.5 && ax < 0.06) { ramp(SX.mouth, 0.5, o.col); o.em = [200, 80, 16]; return; } // the ember-lit palate
    if (c.ny < -0.35) col = SX.belly;
    else if (head && inGland(c)) glow = true; // parotoids
    else if (head && c.z > 0.76 && c.z < 0.84 && ax > 0.07 && ax < 0.12 && c.ny > 0.5) glow = true; // over the eyes
    else { const row = 1 - Math.abs(c.ny - 0.6) / 0.38; const m = row * 0.5 + lowN(c, c.z < -0.6 ? 8 : 5.5) * 0.9; if (m > 0.86 && c.z < 0.9) glow = true; }
    if (GROOVES.some((z) => Math.abs(c.z - z) < 0.007) && c.ny > -0.6 && c.ny < 0.7) L -= 0.08; // the costal grooves
  }
  for (const e of SEYES) if (Math.hypot(c.x - e.c[0], (c.y - e.c[1]) * 1.2, c.z - e.c[2]) < 0.032) { glow = false; col = SX.black; L = 0.42; }
  if (glow) { col = lowN(c, 18, 5) > 0.66 ? SX.ember : SX.yellow; o.em = [96, 52, 8]; o.ro = 0.45; }
  ramp(col, L, o.col);
}
const salA = () => cageAsset('salamander', { bones: SAL, build: salBuild, paint: salPaint, detail: scaleDetail({ kind: 'pits', size: 0.011, sy: 1, dens: 0.4, tip: 0.16, root: 0.22 }), atlas: 768, maxChart: 0.025, woundScale: 0.7, woundOk: (p, b) => !['head', 'jaw', 'fpaw_L', 'fpaw_R', 'hock_L', 'hock_R'].includes(b) && p[1] > 0.12 });
const SAL_CLIPS = {
  attack: [[0, {}], [0.28, { _pos: [0, 0.04, -0.15], neck1: [-0.35, 0, 0], head: [-0.25, 0, 0], jaw: [0.5, 0, 0], tail1: [0, 0.4, 0] }], [0.4, { _pos: [0, -0.02, 0.4], neck1: [0.2, 0, 0], head: [0.15, 0, 0], jaw: [0.05, 0, 0], tail1: [0, -0.3, 0] }], [0.62, { _pos: [0, 0, 0.2], jaw: [0.2, 0, 0] }], [0.95, {}]],
  cast: [[0, {}], [0.4, { neck1: [-0.45, 0, 0], head: [-0.35, 0, 0], jaw: [0.6, 0, 0], spine2: [-0.08, 0, 0] }], [0.9, { neck1: [-0.4, 0, 0], head: [-0.3, 0, 0], jaw: [0.55, 0, 0] }], [1.3, {}]], // rears and drinks the warmth
  hurt: [[0, {}], [0.1, { _pos: [0, 0.03, -0.16], spine2: [0, 0.3, 0.1], neck1: [-0.2, 0.4, 0], head: [-0.2, 0.4, 0.1], jaw: [0.4, 0, 0], tail1: [0, -0.6, 0], tail2: [0, -0.4, 0] }], [0.35, { head: [0.1, -0.1, 0] }], [0.7, {}]],
  die: [[0, {}], [0.2, { neck1: [-0.3, 0.3, 0], jaw: [0.5, 0, 0] }], [0.7, { neck1: [0.3, 0.4, 0], head: [0.2, 0.3, 0.2], jaw: [0.3, 0, 0], tail1: [0, 0.5, 0], tail2: [0, 0.4, 0], tail3: [0, 0.3, 0] }]],
};
const SAL_SPEC = {
  id: 'salamander', bones: SAL, height: 0.55, asset: salA, clips: SAL_CLIPS, impact: 0.4, lungeK: 0.06,
  follow: { neck2: [18, 0.5], head: [16, 0.45], jaw: [16, 0.3], tail1: [7, 0.35], tail2: [6, 0.32], tail3: [5.5, 0.3], tail4: [5, 0.28], tail5: [4.5, 0.26], tail6: [4, 0.25] },
  props(ctx) { salA(); rigidSkinned(ctx.B, SEYES.map((e) => [eyeGeo(e), 'head']), ctx.own(eyeMat('salamander', [[12, 10, 10], [58, 42, 30], [40, 30, 24]])), ctx.model); },
  idle(P, t, st, ctx) {
    const br = Math.sin(t * 1.2); add(P, 'spine2', 0, 0, br * 0.02); add(P, 'neck1', Math.sin(t * 0.5) * 0.04, Math.sin(t * 0.33) * 0.15); add(P, 'head', 0, Math.sin(t * 0.33 + 0.5) * 0.12, 0);
    add(P, 'jaw', 0.02 + Math.max(0, Math.sin(t * 0.6)) ** 16 * 0.25 + (st.talk > 0 ? Math.abs(Math.sin(t * 12)) * 0.3 : 0)); // a slow gape, embers glowing in its throat
    for (let i = 1; i <= 6; i++) add(P, 'tail' + i, 0, Math.sin(t * 0.9 - i * 0.55) * 0.09 * i, 0);
    const glow = 1 + Math.sin(t * 2.3) * 0.25 + Math.sin(t * 5.1) * 0.1; for (const m of ctx.api.mats) if (m.emissive) m.emissiveIntensity = glow; // the embers breathe
  },
  gait(P, g, a) { for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, 0, Math.sin(g + ph) * 0.5 * a, 0); add(P, 'spine2', 0, Math.sin(g) * 0.15 * a, 0); add(P, 'pelvis', 0, -Math.sin(g) * 0.12 * a, 0); for (let i = 1; i <= 4; i++) add(P, 'tail' + i, 0, -Math.sin(g - i * 0.6) * 0.15 * a, 0); },
  death: (T, m, ctx) => { const u = Math.min(1, T / 1.2); for (const mm of ctx.api.mats) if (mm.emissive) mm.emissiveIntensity = Math.max(0.02, 1 - u); m.position.y = -u * 0.03; }, // it goes out like a coal
};

// ================================================================== STYMPHALIAN BIRD (custom bird rig)
// A bronze crane-heron as an authored cage: one continuous form from the tail coverts through a deep keeled breast and an
// S-curved neck to a long skull and a dagger beak (a separate lower mandible); long legs with feathered drumsticks, a bare
// knobbed heel, scaled tarsi and four taloned toes; each wing a covert panel on the real arm (humerus, forearm, hand) with
// every flight feather a hammered-bronze plane: slotted primaries on the hand, overlapping secondaries and tertials.
const BIRD = [['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 0.97, -0.1]], ['spine', 'pelvis', [0, 1.03, 0.14]], ['neck1', 'spine', [0, 1.14, 0.31]], ['neck2', 'neck1', [0, 1.36, 0.29]], ['head', 'neck2', [0, 1.54, 0.37]], ['jaw', 'head', [0, 1.535, 0.45]], ['tail', 'pelvis', [0, 0.99, -0.32]]];
const WLE = [[0.08, 1.1, 0.2], [0.25, 1.14, 0.14], [0.42, 1.17, 0.08], [0.58, 1.165, 0.06], [0.74, 1.15, 0.04], [0.9, 1.13, 0.01]]; // the wing's leading edge, shoulder -> hand
for (const [s, L] of [[1, '_L'], [-1, '_R']]) BIRD.push(['w1' + L, 'spine', [0.1 * s, 1.1, 0.16]], ['w2' + L, 'w1' + L, [0.42 * s, 1.17, 0.06]], ['w3' + L, 'w2' + L, [0.74 * s, 1.15, 0.02]], ['thigh' + L, 'pelvis', [0.08 * s, 0.94, 0.02]], ['shin' + L, 'thigh' + L, [0.1 * s, 0.55, 0.06]], ['foot' + L, 'shin' + L, [0.1 * s, 0.085, 0.0]]);
const BIJ = J(BIRD);
// the body, neck, head and upper beak in one tube: [z, y, half-width, half-height, up hint]
const BBODY = [[-0.34, 1.0, 0.05, 0.035, 0], [-0.26, 0.985, 0.09, 0.07, 0], [-0.15, 0.975, 0.125, 0.11, 0], [-0.02, 0.98, 0.14, 0.135, 0], [0.1, 0.995, 0.14, 0.145, 0], [0.2, 1.02, 0.128, 0.14, 0], [0.27, 1.06, 0.105, 0.12, 0], [0.31, 1.12, 0.075, 0.085, 1],
  [0.33, 1.2, 0.047, 0.05, 1], [0.32, 1.28, 0.039, 0.042, 1], [0.295, 1.36, 0.035, 0.037, 1], [0.293, 1.43, 0.033, 0.035, 1], [0.315, 1.49, 0.033, 0.035, 1], [0.355, 1.535, 0.037, 0.04, 1],
  [0.39, 1.556, 0.046, 0.05, 0], [0.43, 1.562, 0.044, 0.048, 0], [0.47, 1.557, 0.034, 0.037, 0], [0.52, 1.553, 0.022, 0.025, 0], [0.6, 1.548, 0.015, 0.018, 0], [0.68, 1.54, 0.009, 0.011, 0]];
const BJAW = [[0.45, 1.527, 0.026, 0.016], [0.52, 1.525, 0.019, 0.013], [0.6, 1.522, 0.013, 0.01], [0.67, 1.518, 0.008, 0.007]];
const birdTrunk = chainWeights(BIJ, ['pelvis', 'spine', 'neck1', 'neck2', 'head'], 0.06);
const birdW = (p) => (p[2] < -0.2 ? [['tail', sst(-0.2, -0.3, p[2])], ['pelvis', 1 - sst(-0.2, -0.3, p[2])]] : birdTrunk(p));
const FEATH = []; // [root, dir, length, half-width, bone, kind] (left wing; mirrored) and the tail fan
for (let i = 0; i < 6; i++) { const k = i / 5; FEATH.push([v3.add(lerp3(WLE[0], WLE[2], 0.1 + k * 0.85), [0, 0.004 - i * 0.002, -0.15]), v3.norm([0.03 + k * 0.05, -0.04, -1]), 0.24 + k * 0.06, 0.042, 'w1', 1]); }
for (let i = 0; i < 10; i++) { const k = i / 9; FEATH.push([v3.add(lerp3(WLE[2], WLE[4], k), [0, -0.004 - i * 0.002, -0.13 + k * 0.03]), v3.norm([0.08 + k * 0.12, -0.04, -1]), 0.34 - k * 0.02, 0.042, 'w2', 2]); }
for (let i = 0; i < 9; i++) { const k = i / 8; FEATH.push([v3.add(lerp3(WLE[4], WLE[5], k * 1.1), [0, -0.024 - i * 0.002, -0.06 + k * 0.03]), v3.norm([0.3 + k * 1.1, -0.05, -1 + k * 0.62]), 0.36 + Math.sin(k * 2.6) * 0.16, 0.036 - k * 0.006, 'w3', 3]); }
const TAILF = []; for (let i = 0; i < 8; i++) { const a = (i / 7 - 0.5) * 1.0; TAILF.push([[Math.sin(a) * 0.03, 1.0 - Math.abs(a) * 0.01 + (i % 2) * 0.004, -0.3], v3.norm([Math.sin(a) * 0.5, -0.12, -1]), 0.38 - Math.abs(a) * 0.08, 0.042, 'tail', 4]); }
let BEYES = [];
function birdBuild(C) {
  sweep(C, BBODY.map(([z, y, w, h, u]) => ({ p: [0, y, z], w, h, up: u ? [0, 0.35, -1] : [0, 1, 0] })), { prof: PROF.keel, b: birdW, start: [0, 1.0, -0.37], end: [0, 1.528, 0.765] });
  sweep(C, BJAW.map(([z, y, w, h]) => ({ p: [0, y, z], w, h })), { prof: PROF.hex, b: 'jaw', end: [0, 1.514, 0.748] });
  const blade = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const feather = (r, d, l, w, b, mirror) => { const m = mirror ? (p) => [-p[0], p[1], p[2]] : (p) => p; const D = m(d), R = m(r); sweep(C, [{ p: R, w: w * 0.35, h: 0.004 }, { p: v3.add(R, v3.mul(D, l * 0.18)), w: w * 0.9, h: 0.006 }, { p: v3.add(R, v3.mul(D, l * 0.6)), w, h: 0.005 }, { p: v3.add(R, v3.mul(D, l * 0.88)), w: w * 0.7, h: 0.004 }], { prof: blade, b, end: v3.add(R, v3.mul(D, l)) }); };
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
    const m = (p) => [p[0] * s, p[1], p[2]];
    const ws = [['spine', 'w1'], 'w1', ['w1', 'w2'], 'w2', ['w2', 'w3'], 'w3'].map((x) => (Array.isArray(x) ? [[x[0] + (x[0] === 'spine' ? '' : L), 0.5], [x[1] + L, 0.5]] : x + L));
    const air = [[-1, 0], [-0.55, 0.85], [0.3, 0.45], [1, 0], [0.3, -0.25], [-0.55, -0.55]].map(([a, b]) => [a, b * s]);
    sweep(C, WLE.map((le, i) => { const w = [0.12, 0.11, 0.1, 0.085, 0.07, 0.05][i]; return { p: m(v3.add(le, [0, 0, -w])), w, h: [0.03, 0.028, 0.026, 0.022, 0.02, 0.014][i], b: ws[i] }; }), { side: [0, 0, -1], prof: air, end: m([1.02, 1.12, -0.03]) }); // the covert panel on the arm
    for (const [r, d, l, w, b] of FEATH) feather(r, d, l, w, b + L, s < 0);
    const T = 'thigh' + L, S = 'shin' + L, F = 'foot' + L;
    sweep(C, [{ p: m([0.07, 0.97, 0.02]), w: 0.06, h: 0.06, b: T }, { p: m([0.085, 0.85, 0.035]), w: 0.048, h: 0.052, b: T }, { p: m([0.092, 0.75, 0.045]), w: 0.026, h: 0.03, b: T }, { p: m([0.098, 0.62, 0.055]), w: 0.017, h: 0.02, b: T },
      { p: m([0.1, 0.55, 0.06]), w: 0.023, h: 0.025, b: [[T, 0.5], [S, 0.5]] }, { p: m([0.1, 0.47, 0.052]), w: 0.016, h: 0.018, b: S }, { p: m([0.1, 0.22, 0.02]), w: 0.015, h: 0.017, b: S }, { p: m([0.1, 0.095, 0.002]), w: 0.019, h: 0.019, b: [[S, 0.5], [F, 0.5]] }], { side: [1, 0, 0], prof: PROF.hex });
    for (const [dx, dz, l] of [[-0.38, 1, 0.13], [0, 1, 0.15], [0.38, 1, 0.13], [0, -1, 0.08]]) { const d = v3.norm([dx * s, -0.12, dz]), o = m([0.1, 0.075, 0.0]); sweep(C, [{ p: o, w: 0.014, h: 0.012 }, { p: v3.add(o, v3.mul(d, l * 0.5)), w: 0.012, h: 0.011 }, { p: v3.add(o, v3.mul(d, l * 0.85), [0, -0.008, 0]), w: 0.009, h: 0.01 }], { up: [0, 1, 0], prof: PROF.hex, b: F, end: v3.add(o, v3.mul(d, l), [0, -0.03, 0]) }); } // toes and hooked talons
  }
  for (const [r, d, l, w, b] of TAILF) feather(r, d, l, w, b, false);
  BEYES = eyePair(C, { from: [0, 1.565, 0.44], dir: [1, 0.12, 0.2], n: [0.88, 0.12, 0.42], up: [0, 0.5, -1], size: [0.013, 0.011], sink: 0.001 });
}
const BX2 = { back: hex('#6e4a24'), side: hex('#946634'), breast: hex('#c09050'), crown: hex('#3e2a18'), face: hex('#8a6030'), beak: hex('#d2a45a'), beakTip: hex('#4a3420'), leg: hex('#3e3226'), talon: hex('#18140f'),
  cov: hex('#a87a40'), covEdge: hex('#d8b06a'), flight: hex('#7e5426'), flightTip: hex('#d6a85e'), shaft: hex('#4a2e14') };
function nearFeather(c) { // the flight feather under a texel: [u along 0..1, v across -1..1] or null
  const s = c.x >= 0 ? 1 : -1, p = [c.x * (c.b === 'tail' ? 1 : s), c.y, c.z]; let best = null, bd = 1e9;
  for (const [r, d, l, w, b] of c.b === 'tail' ? TAILF : FEATH) { if (c.b !== 'tail' && !c.b.startsWith(b)) continue; const q = v3.sub(p, r); const u = v3.dot(q, d) / l; if (u < -0.05 || u > 1.02) continue; const off = v3.sub(q, v3.mul(d, u * l)); const v = Math.hypot(off[0], off[2]) / w; if (Math.abs(off[1]) > 0.02 || v > 1.15) continue; if (v + Math.abs(off[1]) * 20 < bd) { bd = v + Math.abs(off[1]) * 20; best = [u, v]; } }
  return best;
}
function birdPaint(c, o) {
  const b = c.b, n1 = lowN(c, 9) - 0.5; let col = BX2.side, L = 0.5 + c.ny * 0.05 + n1 * 0.06; o.ro = 0.4; o.me = 0.55;
  if (b.startsWith('w') || (b === 'tail' && c.z < -0.32)) {
    const f = nearFeather(c);
    if (f) { const [u, v] = f; col = mixq(BX2.flight, BX2.flightTip, sst(0.72, 0.96, u + n1 * 0.08), 2); if (v < 0.09 && u < 0.92) col = BX2.shaft; else { if (v > 0.8) L += 0.125; if ((((u * 30 + v * 2.4) % 1) + 1) % 1 < 0.16) L -= 0.125; if (v > 0.5 && Math.abs(((u * 7 + n1 * 2) % 1) - 0.5) < 0.035) L -= 0.25; } o.me = 0.65; o.ro = 0.32; } // the shaft, raked barbs, a split in the vane
    else { const le = c.nz > 0.35 || c.ny > 0.5; col = le ? BX2.covEdge : BX2.cov; } // coverts: a bright leading edge over darker rows
  } else if (b === 'jaw') { col = mixq(BX2.beak, BX2.beakTip, sst(0.62, 0.72, c.z), 2); o.me = 0.75; o.ro = 0.28; }
  else if (b === 'head' && c.z > 0.462) { col = mixq(BX2.beak, BX2.beakTip, sst(0.64, 0.74, c.z), 2); o.me = 0.75; o.ro = 0.28; }
  else if (b.startsWith('thigh') && c.y < 0.76 || b.startsWith('shin') || b.startsWith('foot')) { col = BX2.leg; o.me = 0.3; o.ro = 0.6; if (c.y < 0.5 && ((c.y * 42) % 1) < 0.18 && c.y > 0.1) L -= 0.08; if (b.startsWith('foot') && c.y < 0.06) col = BX2.talon; } // scaled tarsi, black talons
  else if (b === 'head' || b === 'neck2' && c.y > 1.5) { col = c.ny > 0.45 ? BX2.crown : BX2.face; let ed = 9; for (const e of BEYES) ed = Math.min(ed, Math.hypot(c.x - e.c[0], c.y - e.c[1], c.z - e.c[2])); if (ed < 0.02) col = BX2.crown; }
  else { const br = c.nz * 0.7 - c.ny * 0.5 + n1 * 0.4; col = c.ny > 0.45 + n1 * 0.3 ? BX2.back : mixq(BX2.side, BX2.breast, sst(0.05, 0.5, br), 2); if (b.startsWith('neck')) col = mixq(col, BX2.back, 0.34, 3); }
  ramp(col, L, o.col);
}
const birdA = () => cageAsset('stymphalian', { bones: BIRD, build: birdBuild, paint: birdPaint, detail: furDetail({}, { size: 0.02, stretch: 1.5, w: 0.44, tip: 0.12, root: 0.2, minRo: 0.3, dirs: { body: [0, -0.4, -1] }, skip: (c) => /^(w|foot|shin|jaw|head)/.test(c.b) || c.b === 'tail' && c.z < -0.32 || c.b.startsWith('thigh') && c.y < 0.76 }), atlas: 768, maxChart: 0.02, woundScale: 0.6, woundOk: (p, b) => ['pelvis', 'spine', 'neck1'].includes(b) });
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
  props(ctx) { // a swept crest of bronze blades, red eyes
    const m = K.uvMat('stym-blade', 32, 128, (u, v, o) => { const vane = Math.abs(u - 0.5) < 0.04; K.tone(v > 0.82 ? hex('#e2b468') : v > 0.5 ? hex('#b08040') : hex('#7a5228'), K.band(0.55 + Math.cos(u * 6.28) * 0.14 + (vane ? 0.22 : 0)), o.col); o.me = 0.75; o.ro = 0.28; });
    const parts = []; for (let i = 0; i < 4; i++) parts.push([curved([0, 1.598 - i * 0.012, 0.4 - i * 0.012], [0, 0.22 - i * 0.12, -1], 0.13 + i * 0.02, 0.011, [0, -0.02, 0], 4, 4, 0.3), 'head']);
    const mat = ctx.own(m); rigidSkinned(ctx.B, parts, mat, ctx.model);
    rigidSkinned(ctx.B, BEYES.map((e) => [eyeGeo(e), 'head']), ctx.own(eyeMat('stymph', [[90, 20, 8], [226, 76, 30], [200, 56, 24]])), ctx.model);
  },
  idle(P, t, st) {
    const fl = Math.sin(t * 4.2); add(P, 'spine', -0.08 + Math.sin(t * 1.3) * 0.02); add(P, 'neck1', Math.sin(t * 0.7) * 0.06, Math.sin(t * 0.45) * 0.15); add(P, 'head', Math.sin(t * 2.7) * 0.02, Math.round(Math.sin(t * 0.6) * 3) / 3 * 0.3, 0); // jerky bird head turns
    add(P, 'jaw', 0.02 + (st.talk > 0 ? Math.abs(Math.sin(t * 15)) * 0.3 : 0)); add(P, 'tail', Math.sin(t * 1.1) * 0.05, Math.sin(t * 0.8) * 0.1, 0);
    for (const [s, L] of [[1, '_L'], [-1, '_R']]) { add(P, 'w1' + L, 0, -0.1 * s, (0.15 + fl * 0.45) * s); add(P, 'w2' + L, 0, 0.2 * s, (-0.1 - fl * 0.25) * s); add(P, 'w3' + L, 0, 0.15 * s, (-0.1 - fl * 0.2) * s); add(P, 'thigh' + L, -0.25); add(P, 'shin' + L, 0.4); add(P, 'foot' + L, -0.15); }
  },
  hover: (t, st) => (st.dead > 0 ? Math.max(0, 0.45 * (1 - Math.min(1, st.deadT / 0.45) ** 2)) : 0.45 + Math.sin(t * 4.2) * 0.05),
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.05, rot: 1.3, lift: 0.04, slide: 0.06, t0: 0.4, t1: 0.7 }),
};

// ================================================================== KHALKOTAUROS (the bronze bull)
// An authored cage (wolf.js quadCage, like the boar) under a warp to bull size: a deep barrel on straight columns of legs, a
// muscled hump over the withers, a hanging dewlap, a short thick neck, a broad flat forehead under the horns, a deep square
// muzzle, cloven hooves and a long tail with a tuft. It is cast bronze: riveted plates, a polished back, verdigris low down,
// and the furnace inside shows through the rib gaps, the nostrils, the mouth seam and a grated door under the belly.
const UTR = [ // [A top [z, y], B bottom [z, y], half-widths at F8] (authored space; the warp makes it bull-sized)
  [[-0.68, 0.9], [-0.7, 0.72], [0.05, 0.1, 0.13, 0.14, 0.14, 0.13, 0.1, 0.05]], // rump, the pin bones square
  [[-0.62, 0.94], [-0.63, 0.58], [0.06, 0.12, 0.155, 0.17, 0.172, 0.165, 0.13, 0.07]], // croup
  [[-0.52, 0.955], [-0.52, 0.5], [0.07, 0.13, 0.165, 0.18, 0.182, 0.172, 0.14, 0.07]], // hips, the haunch
  [[-0.36, 0.95], [-0.36, 0.44], [0.065, 0.125, 0.165, 0.185, 0.19, 0.182, 0.15, 0.08]], // loin
  [[-0.2, 0.955], [-0.2, 0.4], [0.065, 0.13, 0.18, 0.2, 0.205, 0.198, 0.165, 0.09]], // flank
  [[-0.06, 0.965], [-0.06, 0.37], [0.065, 0.135, 0.19, 0.212, 0.216, 0.208, 0.172, 0.095]], // barrel
  [[0.08, 0.985], [0.08, 0.36], [0.065, 0.135, 0.19, 0.215, 0.22, 0.21, 0.17, 0.09]], // ribs
  [[0.22, 1.05], [0.22, 0.36], [0.062, 0.13, 0.188, 0.215, 0.222, 0.21, 0.17, 0.088]],
  [[0.34, 1.13], [0.35, 0.37], [0.055, 0.12, 0.183, 0.218, 0.226, 0.212, 0.17, 0.085]], // the hump over the withers
  [[0.45, 1.15], [0.49, 0.41], [0.05, 0.11, 0.17, 0.205, 0.214, 0.2, 0.15, 0.07]], // shoulders, the brisket
  [[0.55, 1.1], [0.55, 0.46], [0.046, 0.1, 0.155, 0.182, 0.186, 0.16, 0.1, 0.04]], // the neck crest; the dewlap hangs below
  [[0.63, 1.035], [0.6, 0.53], [0.044, 0.092, 0.14, 0.162, 0.162, 0.13, 0.075, 0.03]],
  [[0.7, 0.985], [0.645, 0.6], [0.042, 0.086, 0.125, 0.142, 0.138, 0.11, 0.07, 0.03]], // throat
  [[0.765, 0.965], [0.69, 0.67], [0.07, 0.1, 0.118, 0.124, 0.12, 0.104, 0.075, 0.036]], // the poll, between the horns
  [[0.81, 0.94], [0.72, 0.68], [0.08, 0.104, 0.112, 0.114, 0.11, 0.098, 0.074, 0.04]], // the broad flat forehead
  [[0.86, 0.885], [0.75, 0.665], [0.07, 0.092, 0.1, 0.1, 0.096, 0.086, 0.068, 0.038]], // the eyes
  [[0.91, 0.82], [0.8, 0.648], [0.058, 0.075, 0.082, 0.083, 0.08, 0.075, 0.062, 0.035]], // the face
  [[0.955, 0.76], [0.86, 0.636], [0.054, 0.07, 0.076, 0.077, 0.076, 0.071, 0.06, 0.034]], // the muzzle
  [[0.99, 0.712], [0.915, 0.628], [0.05, 0.066, 0.073, 0.075, 0.074, 0.07, 0.058, 0.034]], // the nose pad
  [[1.008, 0.684], [0.955, 0.628], [0.044, 0.058, 0.066, 0.068, 0.066, 0.062, 0.052, 0.032]],
];
const UTRH = UTR.map(([A, B, W], i) => [A, B, i >= 13 ? W.map((w) => w * 1.15) : W]); // the broad bull's head
const legU = (rows, kd, hoof) => rows.map(([A, B, cx, W, w], i) => { const m = (A[0] + B[0]) / 2, d = i < 2 ? 1 : kd, h = i >= rows.length - 3 ? hoof : 1; return [[m + (A[0] - m) * d * h, A[1]], [m + (B[0] - m) * d * h, B[1]], cx * 1.02, W.map((x) => x * (i < 2 ? 1.15 : 1.04) * h), w]; });
const bullWarp = ([x, y, z]) => [x * 1.5, y < 0.45 ? y * 1.55 : 0.6975 + (y - 0.45) * 1.25, z * 1.3];
const UTAIL = [[-0.9, 1.25, 0.05], [-0.95, 1.13, 0.036], [-0.98, 0.96, 0.028], [-0.995, 0.77, 0.025], [-1.0, 0.6, 0.026], [-1.0, 0.5, 0.042], [-0.995, 0.42, 0.054], [-0.99, 0.35, 0.044]];
const BUI = quadCage({
  bones: () => {
    const B = [['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 0.84, -0.5]], ['spine1', 'pelvis', [0, 0.88, -0.2]], ['spine2', 'spine1', [0, 0.92, 0.1]], ['spine3', 'spine2', [0, 0.95, 0.38]],
      ['neck1', 'spine3', [0, 0.9, 0.55]], ['neck2', 'neck1', [0, 0.87, 0.66]], ['head', 'neck2', [0, 0.86, 0.76]], ['jaw', 'head', [0, 0.68, 0.8]], ['ear_L', 'head', [0.1, 0.88, 0.79]], ['ear_R', 'head', [-0.1, 0.88, 0.79]]];
    for (const [s, L] of [[1, '_L'], [-1, '_R']]) B.push(['farm' + L, 'spine3', [0.15 * s, 0.68, 0.44]], ['fore' + L, 'farm' + L, [0.155 * s, 0.38, 0.43]], ['fpaw' + L, 'fore' + L, [0.156 * s, 0.1, 0.445]],
      ['thigh' + L, 'pelvis', [0.14 * s, 0.7, -0.46]], ['shin' + L, 'thigh' + L, [0.148 * s, 0.43, -0.42]], ['hock' + L, 'shin' + L, [0.15 * s, 0.2, -0.515]]);
    return B;
  },
  warp: bullWarp,
  tailBones: [['tail1', 'pelvis', [0, 1.24, -0.92]], ['tail2', 'tail1', [0, 1.02, -0.97]], ['tail3', 'tail2', [0, 0.76, -0.995]], ['tail4', 'tail3', [0, 0.5, -1.0]]],
  HK: 1, HJ: [0, 0.86, 0.76], trunk: UTRH, lipFrom: 17, dense: 9, trunkStart: [0, 0.81, -0.71], nose: [0, 0.656, 1.012],
  jaw: { rows: [[[0.84, 0.645], [0.82, 0.598], [0.066, 0.071, 0.055]], [[0.89, 0.634], [0.875, 0.592], [0.064, 0.067, 0.05]], [[0.93, 0.63], [0.92, 0.594], [0.058, 0.06, 0.044]], [[0.962, 0.63], [0.955, 0.602], [0.05, 0.05, 0.037]]], chin: [0, 0.61, 0.978] },
  fore: legU(B_FORE, 1.35, 1.25), hind: legU(B_HIND, 1.28, 1.25), chainHw: [0.08, 0.05], legMix: { fr: 0.12, fk: 0.4, hr: 0.14, hk: 0.55 },
  tail: { rows: UTAIL, tip: [0, 0.29, -0.985], bones: ['tail1', 'tail2', 'tail3', 'tail4'], root: 'pelvis', n: 8, flute: 0.75, twist: 0.3 },
  ears: { o: [0.1, 0.875, 0.79], up: [1, 0.15, -0.25], fw: [0.2, -0.3, 1], base: [[0.05, 0.02], [0.005, -0.002], [-0.042, 0.02], [-0.04, -0.026], [0, -0.046], [0.044, -0.028]], H: [[0, 1, 1], [0.035, 0.95, 0.92], [0.065, 0.7, 0.66], [0.088, 0.34, 0.34]], tip: 0.105, depth: 0.022 },
  eyes: { from: [0, 0.83, 0.84], dir: [1, 0.12, 0.28], n: [0.9, 0.18, 0.38], up: [0, 0.3, -1], size: [0.018, 0.011] },
});
const UX = { bronze: hex('#a2703a'), polish: hex('#c89a58'), dark: hex('#5e3e22'), seam: hex('#2e1e12'), verd: hex('#4e7a64'), verdD: hex('#355446'), iron: hex('#2e2620'), ember: hex('#ff9a3a'), coal: hex('#ffd27a') };
const RIBS = [-0.3, -0.18, -0.06, 0.06, 0.18]; // the glowing gaps between the rib plates, in authored z
function bullPaint(c0, o) {
  const c = BUI.unW(c0), g = BUI.GROUP[c0.b] || 'body', ax = Math.abs(c.x), side = c.x >= 0 ? 1 : -1, inner = -c.nx * side; const n1 = lowN(c0, 6) - 0.5;
  let col = mixq(UX.bronze, UX.polish, sst(0.45, 0.9, c.ny + n1 * 0.3), 2), L = 0.5 + c.ny * 0.04 + (lowN(c0, 9) - 0.5) * 0.04; o.me = 0.72; o.ro = 0.36;
  const glow = (k = 1) => { ramp(UX.ember, 0.62, o.col); o.em = [255 * k, 120 * k, 26 * k]; o.me = 0.1; o.ro = 0.7; };
  const seam = () => { ramp(UX.seam, 0.42, o.col); o.me = 0.5; o.ro = 0.6; };
  if (g === 'body' || g === 'neck' || (g === 'leg' && c.y > 0.55 && inner < 0.3)) {
    if (c.ny < -0.55 && ax < 0.075 && c.z > -0.1 && c.z < 0.14) { const bar = ((c.z + 0.1) / 0.048) % 1; if (ax > 0.064 || c.z < -0.088 || c.z > 0.128) return seam(); return bar < 0.45 ? glow(0.9) : (ramp(UX.iron, 0.45, o.col), (o.me = 0.6), (o.ro = 0.45)); } // the furnace door under the belly
    for (const z of RIBS) if (Math.abs(c.z - z + (c.y - 0.7) * 0.12) < 0.0075 && c.y > 0.5 && c.y < 0.86 && c.ny > -0.4) return glow(sst(0.5, 0.62, c.y) * sst(0.86, 0.76, c.y) * 0.6 + 0.4); // fire through the ribs
    const pl = [c.z > -0.36 ? 1 : 0, c.z > 0.26 ? 1 : 0, c.y > 0.86 ? 1 : 0].join(''); // plate seams: haunch, barrel, shoulder; the back strip
    if (Math.abs(c.z + 0.36) < 0.006 || Math.abs(c.z - 0.26 + (c.y - 0.7) * 0.25) < 0.006 || (Math.abs(c.y - 0.86) < 0.005 && c.z > -0.5 && c.z < 0.5)) return seam();
    const rv = [[-0.36, 0], [0.26, 0.25]].some(([z, k]) => { const zz = z - (c.y - 0.7) * k; return Math.abs(c.z - zz - 0.018) < 0.006 && Math.abs(((c.y * 22) % 1) - 0.5) < 0.16; }); // rivet rows
    if (rv) { ramp(UX.polish, 0.66, o.col); return; }
    if (c.z > 0.5 && c.ny < -0.2 && ax < 0.06) col = mixq(UX.verd, UX.verdD, sst(-0.4, -0.9, c.ny), 2); // verdigris in the dewlap folds
    else if (c.ny < -0.5 + n1 * 0.2) col = mixq(UX.dark, UX.verdD, sst(-0.6, -0.95, c.ny), 2);
    L += (pl.charCodeAt(0) + pl.charCodeAt(1) * 3 + pl.charCodeAt(2) * 7) % 5 * 0.012 - 0.024; // each plate a slightly different cast
  } else if (g === 'head') {
    if (c.z > 0.97 && c.nz > 0.3) { const d = Math.hypot(ax - 0.034, (c.y - 0.662) * 0.8); if (d < 0.013) return glow(1); ramp(UX.dark, 0.46, o.col); o.ro = 0.5; return; } // the nose pad, the nostrils lit from inside
    if (c.z > 0.84 && c.y < 0.644 && c.ny < 0.2) return glow(0.8); // the mouth seam
    let eyeD = 9; for (const e of BUI.EYES) eyeD = Math.min(eyeD, Math.hypot(c.x - e.ca[0], (c.y - e.ca[1]) * 1.2, c.z - e.ca[2])); if (eyeD < 0.026) return seam(); // the deep cast orbit
    if (c.ny > 0.55 && c.z < 0.86) col = UX.polish; else if (c.ny < -0.3) col = UX.dark;
    if (Math.abs(c.z - 0.79 + (c.y - 0.86) * 0.3) < 0.005 && c.ny > -0.2) return seam(); // the brow plate edge
  } else if (g === 'jaw') { col = c.y > 0.624 ? UX.seam : UX.dark; if (c.y > 0.624 && c.ny > 0) return glow(0.8); }
  else if (g === 'ear') { const E = BUI.EARS.find((e) => e.s === side); const fwd = c.nx * E.fw[0] + c.ny * E.fw[1] + c.nz * E.fw[2]; col = fwd > 0.35 ? UX.seam : UX.bronze; }
  else if (g === 'leg' || g === 'paw') {
    if (c.y < 0.05) { ramp(UX.iron, 0.42 + c.ny * 0.06, o.col); o.me = 0.6; o.ro = 0.5; if (ax > 0.15 && ax < 0.162 && c.nz > 0.3) ramp(UX.seam, 0.3, o.col); return; } // iron hooves, the cleft
    if (Math.abs(c.y - 0.11) < 0.006 || Math.abs(c.y - 0.45) < 0.006) return seam(); // jointed greaves at the knee and fetlock
    col = inner > 0.3 ? UX.dark : mixq(UX.bronze, UX.dark, sst(0.3, 0.08, c.y) * 0.6, 2);
  } else if (g === 'tail') { col = c0.y < 0.5 ? UX.iron : UX.dark; o.ro = 0.5; }
  ramp(col, L, o.col);
}
const bullA = () => cageAsset('bronze_bull', { bones: BUI.BONES, build: (C) => BUI.build(C), paint: bullPaint, detail: scaleDetail({ kind: 'pits', size: 0.034, sy: 1, dens: 0.32, tip: 0.16, root: 0.24 }), atlas: 896, maxChart: 0.03, woundScale: 1, woundOk: (p, b) => ['pelvis', 'spine1', 'spine2', 'spine3', 'neck1', 'thigh_L', 'thigh_R', 'farm_L', 'farm_R'].includes(b) && p[1] > 0.6 });
const BULL_CLIPS = {
  attack: [[0, {}], [0.3, { _pos: [0, -0.06, -0.2], neck1: [0.4, 0, 0], head: [0.3, 0, 0], farm_L: [0.4, 0, 0], thigh_L: [-0.4, 0, 0], thigh_R: [-0.45, 0, 0] }],
    [0.42, { _pos: [0, 0.04, 0.6], neck1: [0.3, 0, 0], head: [-0.6, 0.25, 0.25], farm_L: [-0.8, 0, 0], farm_R: [-0.7, 0, 0], thigh_L: [0.5, 0, 0], thigh_R: [0.5, 0, 0] }], [0.62, { _pos: [0, 0, 0.35], head: [-0.2, -0.2, -0.15] }], [0.95, {}]],
  cast: [[0, {}], [0.35, { neck1: [-0.3, 0, 0], head: [-0.5, 0, 0], jaw: [0.5, 0, 0] }], [0.9, { neck1: [-0.2, 0, 0], head: [-0.35, 0, 0], jaw: [0.6, 0, 0] }], [1.3, {}]], // the fire breath
  hurt: [[0, {}], [0.1, { _pos: [0, 0.03, -0.14], spine2: [-0.06, 0.1, 0.05], neck1: [-0.15, 0.2, 0], head: [-0.2, 0.25, 0.1], jaw: [0.3, 0, 0], tail1: [-0.5, 0, 0] }], [0.35, { head: [0.1, -0.1, 0] }], [0.7, {}]],
  die: [[0, {}], [0.3, { neck1: [-0.2, 0, 0], head: [-0.2, 0, 0], farm_L: [0.4, 0, 0], farm_R: [0.4, 0, 0] }], [0.8, { farm_L: [0.9, 0, 0], farm_R: [0.9, 0, 0], thigh_L: [-0.7, 0, 0], thigh_R: [-0.7, 0, 0], neck1: [0.4, 0, 0], head: [0.3, 0, 0] }]],
};
const BULL_SPEC = {
  id: 'bronze_bull', bones: BUI.BONES, height: 1.75, asset: bullA, clips: BULL_CLIPS, impact: 0.42, lungeK: 0.08,
  follow: { neck2: [18, 0.5], head: [16, 0.45], jaw: [14, 0.3], tail1: [7, 0.25], tail2: [6.5, 0.25], tail3: [6, 0.25], tail4: [5.5, 0.25] },
  props(ctx) { // great forward-swept horns of dark iron, and furnace eyes
    const hm = K.uvMat('bull-horn', 16, 48, (u, v, o) => { K.tone(v > 0.8 ? hex('#d0b078') : hex('#3a2c22'), K.band(0.5 + Math.cos(u * 6.28) * 0.22 + (Math.sin(v * 50) > 0.8 ? -0.1 : 0), 3), o.col); o.me = 0.5; });
    const parts = []; for (const s of [-1, 1]) { const a = BUI.place([0.09 * s, 0.935, 0.775]); const l = new K.Loft(20, 8).set(K.curve([[0, 0, 0], [0.14 * s, 0, 0.02], [0.25 * s, 0.05, 0.08], [0.31 * s, 0.15, 0.16], [0.32 * s, 0.26, 0.2]].map((d) => v3.add(a, d))), (t) => 0.056 * (1 - t) ** 0.8 + 0.005); parts.push([l.geo, 'head']); } // out sideways, then forward and up
    rigidSkinned(ctx.B, parts, ctx.own(hm), ctx.model);
    rigidSkinned(ctx.B, BUI.EYES.map((e) => [eyeGeo(e), 'head']), ctx.own(eyeMat('bronze_bull', [[150, 50, 10], [255, 196, 90], [255, 150, 50]], 'bar')), ctx.model);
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
// One authored tube (wolf.js sweep, frames carried along the path so the loops never twist): the tail trails out over the
// ground, the body winds one and a half turns up round the stump of the apple tree, then rises in an S into a long
// dragon-serpent head (brow ridges, a hinged jaw, a beard of quills for the hundred voices). Standing crest blades run down
// the neck. The stump, its branches, three low-poly golden apples and their leaves are part of the same cage.
const LAD = [['root', null, [0, 0, 0]], ['coil', 'root', [0, 0.35, -0.3]], ['n1', 'coil', [0.2, 0.9, 0.24]], ['n2', 'n1', [0.05, 0.98, 0.42]], ['n3', 'n2', [-0.02, 1.46, 0.36]], ['n4', 'n3', [0, 1.92, 0.18]], ['n5', 'n4', [0, 2.32, 0.18]], ['n6', 'n5', [0, 2.62, 0.38]], ['head', 'n6', [0, 2.78, 0.62]], ['jaw', 'head', [0, 2.71, 0.7]], ['t1', 'coil', [-0.7, 0.18, -0.9]], ['t2', 't1', [-1.15, 0.12, -0.65]], ['t3', 't2', [-1.45, 0.08, -0.3]]];
const LJ = J(LAD);
const crSpline = (P, n) => { const out = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n; out.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } } out.push(P[P.length - 1]); return out; };
const LPATH = (() => { // [p, r, bone weights]: tail tip -> coils -> neck
  const S = []; const tw = chainWeights(LJ, ['t3', 't2', 't1', 'coil'], 0.12);
  for (const [p, r] of [[[-1.55, 0.03, 0.02], 0.025], [[-1.45, 0.07, -0.3], 0.065], [[-1.15, 0.11, -0.65], 0.105], [[-0.92, 0.14, -0.84], 0.13]]) S.push([p, r, tw(p)]);
  const a0 = 3.927, da = 9.512, N = 28; for (let i = 0; i <= N; i++) { const k = i / N, a = a0 - k * da, R = 1.0 - 0.42 * k; S.push([[Math.sin(a) * R, 0.18 + 0.62 * k, -0.3 + Math.cos(a) * 0.85 * R], 0.17 - 0.025 * k, i < 3 ? [['coil', 0.5 + i * 0.17], ['t1', 0.5 - i * 0.17]] : 'coil']); }
  const nw = chainWeights(LJ, ['coil', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'head'], 0.12); const NP = crSpline([S[S.length - 1][0], LJ.n1, LJ.n2, LJ.n3, LJ.n4, LJ.n5, LJ.n6, [0, 2.74, 0.54]], 4);
  NP.slice(1).forEach((p, i, A) => { const k = (i + 1) / A.length; S.push([p, 0.16 - 0.06 * k, k < 0.08 ? [['coil', 0.5], ['n1', 0.5]] : nw(p)]); });
  return S;
})();
const LHEAD = [[-0.2, 0.1, -0.06, 0.1], [-0.12, 0.15, -0.042, 0.135], [-0.03, 0.162, -0.032, 0.142], [0.06, 0.15, -0.026, 0.13], [0.14, 0.116, -0.025, 0.1], [0.24, 0.096, -0.025, 0.086], [0.34, 0.085, -0.022, 0.075], [0.41, 0.07, -0.018, 0.058], [0.45, 0.05, -0.012, 0.04]];
const LJAWT = [[-0.1, 0.085, -0.1, 0.126], [-0.02, 0.097, -0.1, 0.13], [0.1, 0.088, -0.092, 0.106], [0.22, 0.067, -0.082, 0.082], [0.33, 0.058, -0.073, 0.07], [0.41, 0.05, -0.064, 0.053]];
const LK = 1.15, lh = (p) => v3.add(LJ.head, v3.mul(p, LK)); // head-local -> world
const APL = [[0.3, 1.18, -0.42], [-0.24, 1.22, -0.26], [0.05, 1.12, -0.12]];
let LEYES = [];
function ladBuild(C) {
  // the serpent: frames carried along the path (rotation-minimising), so the loops keep their facets in line
  let up = [0, 1, 0]; const st = LPATH.map(([p, r, b], i) => { const a = LPATH[Math.max(0, i - 1)][0], c = LPATH[Math.min(LPATH.length - 1, i + 1)][0]; const T = v3.norm(v3.sub(c, a)); up = v3.norm(v3.sub(up, v3.mul(T, v3.dot(up, T)))); return { p, w: r, h: r * 0.94, b, up }; });
  sweep(C, st, { prof: PROF.oct, start: [-1.6, 0.025, 0.08], end: null });
  // crest blades down the back of the neck
  const blade = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  for (let i = LPATH.length - 26; i < LPATH.length - 3; i += 2) { const [p, r, b] = LPATH[i]; const T = v3.norm(v3.sub(LPATH[i + 1][0], LPATH[i - 1][0])); const bk = v3.norm(v3.cross(T, [1, 0, 0])); const h = 0.07 + Math.sin(((i - LPATH.length + 26) / 23) * Math.PI) * 0.09; const d = v3.norm(v3.sub(v3.mul(bk, 0.75), v3.mul(T, 0.65))); const o = v3.add(p, v3.mul(bk, r * 0.7));
    sweep(C, [{ p: o, w: 0.012, h: 0.06 }, { p: v3.add(o, v3.mul(d, h * 0.5)), w: 0.009, h: 0.04 }], { side: [1, 0, 0], prof: blade, b, end: v3.add(o, v3.mul(d, h + 0.08)) }); }
  // the head and jaw (the hydra's skull, larger), brow ridges, the beard of quills along the jaw
  sweep(C, LHEAD.map(([z, t, bt, w]) => ({ p: lh([0, (t + bt) / 2, z]), w: w * LK, h: ((t - bt) / 2) * LK })), { prof: PROF.keel, b: 'head', end: lh([0, 0.02, 0.472]) });
  sweep(C, LJAWT.map(([z, t, bt, w]) => ({ p: lh([0, (t + bt) / 2, z]), w: w * LK, h: ((t - bt) / 2) * LK })), { prof: PROF.keel, b: 'jaw', end: lh([0, -0.048, 0.44]) });
  for (const s of [1, -1]) {
    sweep(C, [{ p: lh([0.075 * s, 0.13, -0.04]), w: 0.025, h: 0.018 }, { p: lh([0.098 * s, 0.145, 0.03]), w: 0.04, h: 0.03 }, { p: lh([0.1 * s, 0.135, 0.1]), w: 0.034, h: 0.025 }], { up: [0.4 * s, 1, 0], prof: PROF.hex, b: 'head', start: lh([0.06 * s, 0.12, -0.08]), end: lh([0.09 * s, 0.11, 0.15]) });
    for (let i = 0; i < 6; i++) { const o = lh([0.105 * s, -0.06 - i * 0.004, -0.04 + i * 0.07]); const d = v3.norm([0.55 * s, -0.75, -0.35]); const l = 0.13 + Math.sin((i / 5) * Math.PI) * 0.07; sweep(C, [{ p: o, w: 0.012, h: 0.03 }, { p: v3.add(o, v3.mul(d, l * 0.5)), w: 0.009, h: 0.022 }], { side: [0, 0, 1], prof: blade, b: 'jaw', end: v3.add(o, v3.mul(d, l)) }); }
  }
  LEYES = eyePair(C, { from: lh([0.04, 0.08, 0.07]), dir: [1, 0.22, 0.35], n: [0.86, 0.2, 0.46], up: [0, 0.5, -1], size: [0.034, 0.02], sink: 0.002 });
  // the stump of the apple tree, two branches, three golden apples with a leaf each
  sweep(C, [{ p: [0, -0.02, -0.3], w: 0.26, h: 0.24 }, { p: [0, 0.12, -0.3], w: 0.18, h: 0.17 }, { p: [0.02, 0.5, -0.31], w: 0.15, h: 0.14 }, { p: [0.03, 0.85, -0.32], w: 0.12, h: 0.115 }, { p: [0.04, 1.02, -0.32], w: 0.1, h: 0.095 }], { side: [1, 0, 0], prof: PROF.oct, b: 'coil', end: [0.04, 1.07, -0.32] });
  for (const tip of [[0.3, 1.25, -0.4], [-0.25, 1.3, -0.25], [0.06, 1.2, -0.12]]) { const o = [0.04, 0.96, -0.32]; sweep(C, [{ p: o, w: 0.05, h: 0.05 }, { p: lerp3(o, tip, 0.55), w: 0.035, h: 0.035 }], { up: [0, 0, 1], prof: PROF.hex, b: 'coil', end: tip }); }
  for (const c of APL) {
    sweep(C, [{ p: v3.add(c, [0, -0.055, 0]), w: 0.045, h: 0.045 }, { p: v3.add(c, [0, -0.025, 0]), w: 0.072, h: 0.072 }, { p: v3.add(c, [0, 0.015, 0]), w: 0.078, h: 0.078 }, { p: v3.add(c, [0, 0.045, 0]), w: 0.062, h: 0.062 }], { side: [1, 0, 0], prof: PROF.oct, b: 'coil', start: v3.add(c, [0, -0.072, 0]), end: v3.add(c, [0, 0.038, 0]) });
    sweep(C, [{ p: v3.add(c, [0.005, 0.05, 0]), w: 0.04, h: 0.004 }, { p: v3.add(c, [0.04, 0.07, 0.01]), w: 0.03, h: 0.004 }], { up: [0, 1, 0.3], prof: blade, b: 'coil', end: v3.add(c, [0.08, 0.075, 0.02]) });
  }
}
const LX = { top: hex('#4c6228'), back: hex('#2e4018'), side: hex('#6a7e34'), belly: hex('#d0bc80'), bellyD: hex('#a89458'), crest: hex('#8a6a2a'), crestT: hex('#d8c088'), mouth: hex('#6a1a2a'), wood: hex('#4a3626'), woodL: hex('#6a5038'), gold: hex('#e8b830'), goldD: hex('#b07c18'), leaf: hex('#3e5a26') };
function ladPaint(c, o) {
  const b = c.b, ax = Math.abs(c.x), n1 = lowN(c, 6) - 0.5; let col = LX.side, L = 0.5 + c.ny * 0.05 + (lowN(c, 14) - 0.5) * 0.05; o.ro = 0.5;
  if (b === 'coil') {
    for (const a of APL) { const d = Math.hypot(c.x - a[0], c.y - a[1], c.z - a[2]); if (d < 0.085) { if (c.y > a[1] + 0.045) { ramp(LX.leaf, 0.48, o.col); return; } ramp(mixq(LX.gold, LX.goldD, sst(0.2, -0.6, c.ny), 2), 0.56, o.col); o.me = 0.85; o.ro = 0.25; o.em = [70, 46, 6]; return; } if (d < 0.13 && c.y > a[1] + 0.04) { ramp(LX.leaf, 0.46 + c.ny * 0.06, o.col); return; } }
    if ((Math.hypot(c.x - 0.03, c.z + 0.31) < 0.27 && c.y < 1.08) || c.y > 1.0) { const g = Math.sin(Math.atan2(c.x, c.z + 0.3) * 9 + n1 * 3) > 0.55; ramp(g ? LX.woodL : LX.wood, 0.46 + c.ny * 0.05, o.col); o.ro = 0.9; return; } // bark, in vertical plates
  }
  if (b === 'head' || b === 'jaw') {
    const hlp = v3.sub([c.x, c.y, c.z], LJ.head).map((v) => v / LK); const lx = Math.abs(hlp[0]);
    if (b === 'jaw' && c.nz < 0.9 && ax > 0.09 && hlp[1] < -0.06 && hlp[2] < 0.36 && hlp[2] > -0.06 && c.nx * Math.sign(c.x) > -0.2 && Math.abs(c.ny) < 0.9 && (hlp[1] < -0.075 || ax > 0.13)) { ramp(mixq(LX.crest, LX.crestT, sst(0.14, 0.2, ax / LK), 2), 0.5, o.col); return; } // the quills
    if (b === 'jaw') { if (c.ny > 0.5 && lx < 0.06) { ramp(LX.mouth, 0.42, o.col); return; } col = c.ny < -0.3 ? LX.belly : LX.side; if (c.ny < -0.3 && ((hlp[2] * 26) % 1 + 1) % 1 < 0.14) L -= 0.07; }
    else { if (c.ny < -0.5 && lx < 0.05 && hlp[2] > -0.1) { ramp(LX.mouth, 0.42, o.col); return; } if (hlp[2] > 0.4 && Math.hypot(lx - 0.032, hlp[1] - 0.052) < 0.011 && c.nz > 0.2) { o.col = [16, 12, 14]; return; }
      col = mixq(LX.side, LX.top, sst(0.3, 0.7, c.ny + n1 * 0.4), 2); for (const e of LEYES) { const d = v3.sub([c.x, c.y, c.z], e.c).map((v) => v / LK); if (Math.sign(c.x) === e.s && Math.abs(d[1] + d[2] * 0.25) < 0.012 && d[2] < -0.02 && d[2] > -0.17) col = LX.back; } if (hlp[1] > 0.12 && lx > 0.07 && hlp[2] > -0.06 && hlp[2] < 0.13) col = mixq(LX.top, LX.back, 0.5, 2); }
    ramp(col, L, o.col); return;
  }
  const neck = b[0] === 'n'; const belly = neck ? c.nz - Math.abs(c.nx) * 0.3 > 0.45 && c.y > 0.95 : c.ny < -0.35;
  if (Math.abs(c.nx) < 0.3 && c.ny > -0.2 && neck && c.nz < -0.7 && ax < 0.03) { ramp(mixq(LX.crest, LX.crestT, sst(0.0, 0.08, Math.abs(c.nx) + 0.0), 2), 0.5, o.col); return; }
  if (belly) { col = LX.belly; if (((c.y * 11 + (neck ? 0 : Math.atan2(c.x, c.z + 0.3) * 1.6)) % 1 + 1) % 1 < 0.12) col = LX.bellyD; }
  else { const top = neck ? -c.nz : c.ny; col = mixq(LX.side, LX.top, sst(0.1, 0.55, top + n1 * 0.5), 2); if (top > 0.75 + n1 * 0.2) col = LX.back; }
  ramp(col, L, o.col);
}
const ladA = () => cageAsset('ladon', { bones: LAD, build: ladBuild, paint: ladPaint, detail: scaleDetail({ size: 0.024, skip: (c, o) => o.ro > 0.6 || c.b === 'coil' && (c.y > 1.0 || Math.hypot(c.x - 0.03, c.z + 0.31) < 0.27) }), atlas: 1024, maxChart: 0.04, woundScale: 1.4, woundOk: (p, b) => !['head', 'jaw'].includes(b) && !(Math.hypot(p[0], p[2] + 0.3) < 0.3 && p[1] < 1.1) && p[1] < 2.6 });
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
  props(ctx) { // swept-back brow horns, slit eyes
    const hm = K.uvMat('ladon-horn', 16, 48, (u, v, o) => K.tone(v > 0.75 ? hex('#efe0b0') : hex('#9a7a42'), K.band(0.55 + Math.cos(u * 6.28) * 0.2 + (Math.sin(v * 40) > 0.82 ? -0.1 : 0), 3), o.col));
    const parts = []; for (const s of [-1, 1]) for (const [o, pts, r] of [[[0.085 * s, 0.13, -0.06], [[0, 0, 0], [0.05 * s, 0.1, -0.12], [0.09 * s, 0.16, -0.28], [0.1 * s, 0.15, -0.42]], 0.042], [[0.12 * s, 0.07, -0.1], [[0, 0, 0], [0.08 * s, 0.03, -0.08], [0.13 * s, 0.04, -0.2]], 0.026]]) {
      const l = new K.Loft(14, 7).set(K.curve(pts.map((d) => lh(v3.add(o, d)))), (t) => r * (1 - t) ** 0.9 + 0.003); parts.push([l.geo, 'head']); }
    rigidSkinned(ctx.B, parts, ctx.own(hm), ctx.model);
    rigidSkinned(ctx.B, LEYES.map((e) => [eyeGeo(e), 'head']), ctx.own(eyeMat('ladon', [[120, 84, 10], [240, 196, 52], [214, 166, 36]], 'slit')), ctx.model);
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
