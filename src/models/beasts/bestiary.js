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
import { K, THREE, hex, quadRows, sculptQuad, asset, createGeneric, curved, rigidSkinned, add, fallSide } from './kit.js';
import { WOLF_DATA, morphQuad, buildQuad, canidHead, quadBones, lpAsset, paintParts, paintEye, eyeUV, makeEye, ear, horn, ruff, ramp, lock, tick, lockL, mixc, fh, pw, V3,
  BULL_HEAD, bullHorns, bridgeNeck, place, jawPts, warpEye, LowPoly, buildHead, SERPENT_HEAD, serpentMouth } from './wolf.js';
import { body as lpBody } from './chimera.js';
const mirX = V3.mirX, mirB = (n) => (n.endsWith('_L') ? n.slice(0, -2) + '_R' : n.endsWith('_R') ? n.slice(0, -2) + '_L' : n);

const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const J = (rows) => Object.fromEntries(rows.map(([n, , p]) => [n, p]));

// ================================================================== KARKINOS (crab)
const CRAB = (() => {
  const rows = [['root', null, [0, 0, 0]], ['body', 'root', [0, 0.52, 0]], ['eye_L', 'body', [0.11, 0.7, 0.36]], ['eye_R', 'body', [-0.11, 0.7, 0.36]], ['mouth', 'body', [0, 0.5, 0.38]]];
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
    const big = s < 0 ? 1.25 : 1; // the right claw is the crusher
    rows.push(['carm1' + L, 'body', [0.3 * s, 0.5, 0.3]], ['carm2' + L, 'carm1' + L, [0.52 * s, 0.56, 0.5]], ['claw' + L, 'carm2' + L, [0.5 * s, 0.6, 0.78 * big]], ['pincer' + L, 'claw' + L, [0.44 * s, 0.56, 0.92 * big]]);
    for (let i = 0; i < 4; i++) { const z = 0.16 - i * 0.17; rows.push(['leg' + i + 'a' + L, 'body', [0.42 * s, 0.5, z]], ['leg' + i + 'b' + L, 'leg' + i + 'a' + L, [0.68 * s, 0.6, z * 1.1]], ['leg' + i + 'c' + L, 'leg' + i + 'b' + L, [0.86 * s, 0.3, z * 1.16]]); }
  }
  return rows;
})();
const CJ = J(CRAB);
const CRAB_PAL = {
  shell: { s: 'scale', c: hex('#8e3a22'), back: hex('#6a2a18'), backY: 0.55, sz: 0.05, seam: 0.05, age: 0.8, fn: (c, o, q, L) => { if (c.ny > 0.4 && K.vnoise(c.x * 14, c.y * 14, c.z * 14) > 0.7) K.tone(hex('#a85a34'), L + 0.05, o.col); } },
  belly: { s: 'scale', c: hex('#d2b48e'), sz: 0.06, age: 0.4 }, tip: { s: 'keratin', c: hex('#1e1614'), rings: 120 }, joint: { s: 'skin', c: hex('#c89070'), age: 0.6 },
  barn: { s: 'rock', c: hex('#bdb6a4'), age: 0.9 }, eye: { s: 'eye', c: hex('#1a1210'), pupil: 'none', iris: 0.95, rim: hex('#2a1810') }, mouth: { s: 'dark', c: hex('#3a1a14') },
  default: { s: 'scale', c: hex('#8e3a22') },
};
function crabSculpt(S) {
  // the domed carapace: wider than long, a scalloped spiny rim, a ridged brow between the eye stalks
  S.blob([0, 0.6, 0.0], [0.56, 0.24, 0.42], 'body', { k: 0.08, tag: 'shell' });
  S.blob([0, 0.72, -0.06], [0.42, 0.16, 0.32], 'body', { k: 0.08, tag: 'shell' });
  S.blob([0, 0.48, 0.0], [0.44, 0.1, 0.34], 'body', { k: 0.06, tag: 'belly' });
  S.blob([0, 0.62, 0.32], [0.2, 0.08, 0.08], 'body', { k: 0.04, tag: 'shell' }); // brow
  S.sym((s) => {
    for (let i = 0; i < 6; i++) { const a = 0.35 + i * 0.36; const p = [Math.sin(a) * 0.52 * s, 0.6, Math.cos(a) * 0.4]; S.limb(p, [p[0] * 1.12, 0.62, p[2] * 1.12 + 0.02], 0.035, 0.006, 'body', { k: 0.02, tag: 'tip' }); }
    for (const [x, z, r] of [[0.22, -0.18, 0.05], [0.3, 0.05, 0.035], [0.12, -0.28, 0.04], [0.36, -0.12, 0.03]]) S.blob([x * s, 0.74 - Math.abs(x) * 0.12, z], [r, r * 0.7, r], 'body', { k: 0.015, tag: 'barn' });
    S.limb([0.1 * s, 0.6, 0.32], [0.11 * s, 0.7, 0.36], 0.022, 0.018, ['body', 'eye' + (s > 0 ? '_L' : '_R')], { k: 0.01, tag: 'joint' });
    S.blob([0.11 * s, 0.72, 0.37], [0.028, 0.03, 0.028], 'eye' + (s > 0 ? '_L' : '_R'), { k: 0.006, tag: 'eye', dir: [0.2 * s, 0.3, 0.9], imp: 4 });
  });
  S.box([0, 0.5, 0.39], [0.08, 0.04, 0.02], 0.01, 'mouth', { k: 0.01, tag: 'mouth' });
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
    const big = s < 0 ? 1.25 : 1; const a1 = CJ['carm1' + L], a2 = CJ['carm2' + L], cl = CJ['claw' + L], pc = CJ['pincer' + L];
    S.limb(a1, a2, 0.07, 0.06, 'carm1' + L, { k: 0.03, tag: 'shell' }); S.limb(a2, cl, 0.065, 0.085 * big, 'carm2' + L, { k: 0.03, tag: 'shell' });
    S.blob(lerp3(cl, pc, 0.1), [0.14 * big, 0.12 * big, 0.2 * big], 'claw' + L, { k: 0.04, tag: 'shell', dir: [0, 0.05, 1] }); // the palm of the claw
    S.limb(pc, [pc[0], pc[1] - 0.06 * big, pc[2] + 0.2 * big], 0.06 * big, 0.012, 'claw' + L, { k: 0.02, tag: 'tip' }); // fixed finger
    S.limb([pc[0], pc[1] + 0.08 * big, pc[2] - 0.02], [pc[0], pc[1] + 0.02, pc[2] + 0.2 * big], 0.05 * big, 0.01, 'pincer' + L, { k: 0.02, tag: 'tip' }); // the moving finger
    for (let i = 0; i < 3; i++) S.blob([pc[0] + (i - 1) * 0.02, pc[1] + 0.01, pc[2] + 0.02 + i * 0.05], [0.012, 0.012, 0.012], 'claw' + L, { k: 0.006, tag: 'barn' }); // crushing teeth
    for (let i = 0; i < 4; i++) {
      const a = CJ['leg' + i + 'a' + L], b = CJ['leg' + i + 'b' + L], c = CJ['leg' + i + 'c' + L]; const tip = [c[0] + 0.03 * s, 0.0, c[2] * 1.04];
      S.limb(a, b, 0.06, 0.05, 'leg' + i + 'a' + L, { k: 0.02, tag: 'shell' }); S.limb(b, c, 0.05, 0.036, 'leg' + i + 'b' + L, { k: 0.02, tag: 'shell' }); S.limb(c, tip, 0.036, 0.008, 'leg' + i + 'c' + L, { k: 0.01, tag: 'tip' });
      S.blob(b, [0.035, 0.035, 0.035], ['leg' + i + 'a' + L, 'leg' + i + 'b' + L], { k: 0.01, tag: 'joint' });
    }
  }
}
const crabA = () => asset('karkinos', { bones: CRAB, sculpt: crabSculpt, pal: CRAB_PAL, cell: 0.016, target: 9000, atlas: 512, maxChart: 0.025, woundScale: 0.6, woundSkip: ['eye', 'tip', 'barn'] });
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
// a real wild boar, giant: the wedge body (a towering shoulder hump of bristle, narrow sloping hindquarters), almost no
// neck, a head a third of the body long ending in the flat snout disc, small eyes high on the skull, small pointed ears,
// slim legs on cloven hooves with dewclaws, a thin tasselled tail; lower tusks curving up out of the lips, whetters above
const BO = { Lb: 1.1, Hw: 0.9, W: 0.19, Ln: 0.2, Lh: 0.45, Hd: -0.12, tail: 3, tailDir: [0, -0.7, -0.6], tailLen: 0.32 };
const BEYE = makeEye([0.104, 0.846, 0.79], [0.86, 0.12, 0.48], 0.12, 0.0105, 0.0068, { UB: [-0.019, 0.016, 0.006], LB: [-0.021, -0.015, 0.002], LF: [0.019, -0.014, 0.001], UF: [0.017, 0.016, 0.006] });
const BD = {
  joints: { pelvis: [0, 0.78, -0.6], spine1: [0, 0.82, -0.3], spine2: [0, 0.86, 0], spine3: [0, 0.9, 0.3], neck1: [0, 0.86, 0.5], neck2: [0, 0.84, 0.6], head: [0, 0.82, 0.7], jaw: [0, 0.66, 0.76], ear_L: [0.075, 0.93, 0.71],
    tail1: [0, 0.76, -0.74], tail2: [0, 0.66, -0.782], tail3: [0, 0.56, -0.792], farm_L: [0.12, 0.55, 0.34], fore_L: [0.125, 0.36, 0.3], fpaw_L: [0.12, 0.17, 0.32], thigh_L: [0.12, 0.66, -0.58], shin_L: [0.14, 0.42, -0.5], hock_L: [0.13, 0.22, -0.63] },
  body: [
    [0, -0.75, 0.74, 0.6, [0.05, 0.09, 0.115, 0.1, 0.06]], [1, -0.7, 0.79, 0.52, [0.08, 0.14, 0.17, 0.16, 0.09], { 2: 1.05 }], [1.5, -0.64, 0.81, 0.5, [0.09, 0.155, 0.185, 0.17, 0.1], { 1: 1.06 }],
    [2, -0.56, 0.82, 0.49, [0.09, 0.16, 0.19, 0.175, 0.1]], [3, -0.38, 0.84, 0.47, [0.085, 0.155, 0.185, 0.17, 0.1]], [4, -0.18, 0.87, 0.43, [0.09, 0.17, 0.2, 0.19, 0.11]],
    [5, 0.02, 0.91, 0.39, [0.095, 0.18, 0.21, 0.2, 0.115]], [6, 0.18, 0.95, 0.36, [0.095, 0.185, 0.215, 0.2, 0.11]], [6.5, 0.26, 0.975, 0.355, [0.09, 0.185, 0.22, 0.2, 0.11], { 1: 1.05, 2: 1.04 }],
    [7, 0.33, 0.99, 0.36, [0.085, 0.18, 0.22, 0.205, 0.115], { 1: 1.06, 2: 1.05 }], [7.5, 0.4, 0.99, 0.375, [0.085, 0.18, 0.222, 0.21, 0.12], { 2: 1.04, 4: 1.04 }], [8, 0.46, 0.975, 0.4, [0.085, 0.18, 0.218, 0.205, 0.125], { 4: 1.05 }],
  ],
  neck: [[[0.965, 0.52], [0.42, 0.55], [0.088, 0.18, 0.215, 0.2, 0.125]], [[0.95, 0.58], [0.46, 0.63], [0.086, 0.172, 0.2, 0.185, 0.115]], [[0.935, 0.635], [0.5, 0.69], [0.08, 0.16, 0.18, 0.165, 0.1]]],
  head: [
    [[0, 0.93, 0.675], [0.07, 0.925, 0.68], [0.118, 0.882, 0.686], [0.138, 0.8, 0.692], [0.134, 0.7, 0.698], [0.104, 0.6, 0.705], [0, 0.56, 0.712]],
    [[0, 0.915, 0.752], [0.066, 0.91, 0.754], BEYE.UB, BEYE.LB, [0.132, 0.74, 0.766], [0.11, 0.645, 0.775], [0, 0.605, 0.78]],
    [[0, 0.885, 0.815], [0.058, 0.88, 0.817], BEYE.UF, BEYE.LF, [0.118, 0.73, 0.826], [0.095, 0.662, 0.832], [0, 0.636, 0.836]],
    [[0, 0.842, 0.876], [0.05, 0.837, 0.877], [0.076, 0.812, 0.879], [0.09, 0.762, 0.881], [0.088, 0.712, 0.883], [0.075, 0.677, 0.885], [0, 0.66, 0.886]],
    [[0, 0.792, 0.946], [0.042, 0.787, 0.947], [0.062, 0.767, 0.949], [0.072, 0.732, 0.951], [0.07, 0.701, 0.953], [0.06, 0.676, 0.954], [0, 0.668, 0.955]],
    [[0, 0.748, 1.015], [0.036, 0.744, 1.016], [0.052, 0.729, 1.018], [0.058, 0.705, 1.02], [0.056, 0.682, 1.022], [0.048, 0.665, 1.023], [0, 0.661, 1.024]],
    [[0, 0.728, 1.068], [0.035, 0.725, 1.07], [0.051, 0.71, 1.072], [0.057, 0.689, 1.074], [0.054, 0.667, 1.075], [0.046, 0.652, 1.076], [0, 0.65, 1.076]],
    [[0, 0.722, 1.083], [0.031, 0.72, 1.084], [0.046, 0.707, 1.085], [0.051, 0.689, 1.086], [0.048, 0.669, 1.087], [0.041, 0.657, 1.087], [0, 0.655, 1.087]],
  ],
  eye: BEYE, eyeK: 1, mouthK: 2, noseTip: [0, 0.689, 1.091], rump: [0, 0.66, -0.775],
  jaw: [[0.8, 0.612, [0.09, 0.64], [0.094, 0.57], 0.525], [0.86, 0.627, [0.074, 0.662], [0.078, 0.595], 0.562], [0.92, 0.636, [0.061, 0.669], [0.062, 0.614], 0.59],
    [0.98, 0.642, [0.05, 0.671], [0.05, 0.628], 0.613], [1.03, 0.645, [0.042, 0.668], [0.04, 0.635], 0.627], [1.058, 0.646, [0.033, 0.661], [0.03, 0.638], 0.635]],
  jawBack: [0, 0.58, 0.785], chin: [0, 0.641, 1.068],
  fore: [[[0.1, 0.6, 0.36], 0.122, 0.122, 0.085, 0.073], [[0.12, 0.5, 0.34], 0.105, 0.117, 0.088, 0.068, [1, 1.08, 1, 1.08, 1.05, 1, 1, 1]], [[0.125, 0.4, 0.31], 0.081, 0.093, 0.073, 0.061],
    [[0.125, 0.32, 0.31], 0.063, 0.061, 0.056, 0.051, [1.06, 1.1, 1, 1, 1, 1.06, 1, 1]], [[0.123, 0.23, 0.315], 0.049, 0.046, 0.044, 0.041], [[0.122, 0.17, 0.318], 0.048, 0.049, 0.044, 0.041],
    [[0.121, 0.11, 0.322], 0.034, 0.036, 0.032, 0.03], [[0.12, 0.068, 0.33], 0.038, 0.043, 0.036, 0.034], [[0.12, 0.04, 0.345], 0.046, 0.035, 0.039, 0.037], [[0.12, 0.0, 0.356], 0.055, 0.031, 0.044, 0.041]],
  hind: [[[0.1, 0.7, -0.58], 0.134, 0.134, 0.085, 0.073], [[0.13, 0.6, -0.56], 0.146, 0.159, 0.098, 0.073, [1.05, 1.1, 1, 1.1, 1.05, 1, 1, 1]], [[0.14, 0.5, -0.53], 0.122, 0.134, 0.085, 0.067, [1.08, 1.05, 1, 1.08, 1.05, 1, 1, 1]],
    [[0.145, 0.42, -0.5], 0.085, 0.104, 0.073, 0.059], [[0.14, 0.34, -0.55], 0.059, 0.085, 0.055, 0.049, [1, 1, 1, 1.06, 1.1, 1.04, 1, 1]], [[0.135, 0.27, -0.6], 0.044, 0.061, 0.041, 0.038],
    [[0.13, 0.22, -0.625], 0.039, 0.057, 0.038, 0.035], [[0.128, 0.14, -0.605], 0.034, 0.034, 0.031, 0.03], [[0.127, 0.075, -0.585], 0.036, 0.04, 0.034, 0.032], [[0.127, 0.04, -0.57], 0.044, 0.035, 0.038, 0.036],
    [[0.127, 0.0, -0.561], 0.053, 0.031, 0.043, 0.04]],
  foot: 'hoof', legTol: 0.03,
  tail: [[[0, 0.78, -0.722], 0.034], [[0, 0.742, -0.764], 0.024], [[0, 0.68, -0.784], 0.019], [[0, 0.6, -0.792], 0.017], [[0, 0.535, -0.795], 0.024], [[0, 0.49, -0.795], 0.027]],
  tailTip: [0, 0.44, -0.795], tailN: 3, tailEnd: [0, 0.46, -0.795], tailSides: 6,
  extras(M, { BN, H }) {
    // the bristle crest: stiff dark blades from the poll down the hump to mid-back
    ruff(M, BN, [5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((i) => [i, [0, 1], 0.06 + Math.sin(((i - 5) / 9) * Math.PI) * 0.05, 0.042, 0.25, 0.6]), null, 'crest');
    for (const s of [1, -1]) {
      const X = (p) => (s > 0 ? p : mirX(p)), up = [['head', 1]], lo = [['jaw', 1]], ee = 'ear' + (s > 0 ? '_L' : '_R');
      ear(M, X, ee, { base: [0.064, 0.912, 0.712], up: [0.3, 1, -0.25], fwd: [0.25, 0.05, 1], h: 0.1, w: 0.042, d: 0.02, mid: 0.5, midW: 0.85, tipW: 0.2 });
      horn(M, [[0.05, 0.645, 0.97], [0.068, 0.672, 0.985], [0.085, 0.705, 0.99], [0.095, 0.74, 0.978], [0.096, 0.765, 0.955]].map(X), [0.012, 0.011, 0.009, 0.006, 0.001], lo, 'tusk', 5); // the lower tusk
      horn(M, [[0.052, 0.67, 0.955], [0.068, 0.685, 0.958], [0.08, 0.705, 0.95], [0.084, 0.722, 0.936]].map(X), [0.009, 0.008, 0.005, 0.001], up, 'tusk', 5); // the whetter
      for (const [z, y] of [[0.84, 0.75], [0.82, 0.72], [0.8, 0.69]]) M.tuft(X([0.126, y, z]), X([0.6, -0.5, -0.6]), 0.07, 0.024, 0.006, [0, 1, 0], up, 'crest', [0.6, 13]); // cheek whiskers of bristle
    }
  },
};
const BOAR = quadBones(BO, BD.joints, 1, BD.tailEnd);
export const BOAR_DATA = BD; // the ungulate tables (the bull and the centaur's horse are warped from them)
const BC = { hair: hex('#3b2f27'), dark: hex('#241c17'), black: hex('#1a1512'), griz: hex('#6a5846'), grizL: hex('#857058'), face: hex('#4a3c31'), snout: hex('#5c4642'), disc: hex('#6a4c48'), lip: hex('#2a201e') };
const BP = { tooth: hex('#e2d6b8'), tusk: hex('#d8ccae'), tuskTip: 0.08, claw: hex('#201a16'), hoof: hex('#2a221d'), cloven: [0.12, 0.127], lip: BC.lip, tongue: hex('#8a4a4e'), gum: hex('#4a2a2a') };
const BFLOW = { body: [0, -0.5, -1], head: [0, 0.2, -1], leg: [0, -1, 0.05], crest: [0, 0.6, -1] };
function boarCoat(c, o) {
  const tag = c.tag; let col = BC.hair, L = 0.48 + (fh(c.f) - 0.5) * 0.04; o.ro = 0.9;
  if (tag === 'tusk') { ramp(BP.tusk, 0.5 + c.ny * 0.06 + (Math.sin(c.q0 * 40) > 0.7 ? -0.05 : 0) - (c.q0 < 0.25 ? 0.12 : 0), o.col); o.ro = 0.35; return; }
  if (paintParts(c, o, BP)) return;
  if (tag === 'eye') { paintEye(c, o, BD.eye, { iris: hex('#5a3018'), irisL: hex('#7a4a24'), rim: BC.black, pr: 0.32 }); return; }
  const lowN = K.vnoise(c.x * 7 + 1.3, c.y * 7, c.z * 7) - 0.5;
  if (tag === 'nose') { const nos = Math.hypot((Math.abs(c.x) - 0.017) / 0.008, (c.y - 0.69) / 0.012) < 1; ramp(nos ? [14, 10, 10] : BC.disc, nos ? 0.36 : 0.47 + (K.cells3(c.x / 0.006, c.y / 0.006, 1)[0] < 0.2 ? -0.05 : 0), o.col); o.ro = 0.5; return; }
  if (tag === 'crest') { const T = lock(c, BFLOW.crest, 0.006, 3); col = c.q0 > 0.5 || T.g > 0.6 ? BC.griz : BC.black; L += lockL(T, 2) + tick(T, 1.2); ramp(col, L, o.col); return; }
  const T = lock(c, tag === 'leg' || tag === 'hoof' ? BFLOW.leg : tag === 'head' || tag === 'jaw' ? BFLOW.head : BFLOW.body, tag === 'fur' ? 0.016 : 0.01, 3.4);
  if (tag === 'head' || tag === 'jaw') {
    const s = c.q1, h = c.q0;
    if (tag === 'jaw') col = h < 0.37 ? BC.lip : h > 0.7 ? BC.dark : BC.face;
    else if (s > 17.4) col = BC.snout; // the bare snout before the disc
    else { const [u, v] = eyeUV(c, BD.eye); const er = Math.hypot(u, v); col = er < 1.4 ? BC.black : s > 15.6 ? mixc(BC.face, BC.snout, (s - 15.6) / 1.8, [0, 0, 0]) : h > 0.55 ? mixc(BC.face, BC.griz, 0.3, [0, 0, 0]) : BC.face; if (er > 1.4 && er < 2.6 && v > 0) col = BC.dark; }
    L += lockL(T) + tick(T, 0.6);
  } else if (tag === 'fur') {
    const s = c.q1, h = c.q0 + lowN * 0.06; col = h < 0.24 || (s > 8.6 && h < 0.4) ? BC.dark : h > 0.78 ? BC.dark : T.g > 0.82 ? mixc(BC.hair, BC.griz, 0.25, [0, 0, 0]) : BC.hair; L += lockL(T, 2.2) + (T.r < 0.12 && T.g > 0.6 ? 0.05 : 0) + lowN * 0.05;
  } else if (tag === 'leg') { col = c.q0 > 0.35 ? BC.black : BC.dark; L += lockL(T) + tick(T, 0.5); }
  else if (tag === 'tail') { col = c.q0 > 0.6 ? BC.black : BC.dark; L += tick(T, 0.8); }
  else if (tag === 'ear' || tag === 'earIn') { col = tag === 'earIn' ? BC.griz : BC.dark; L += lockL(T) + tick(T, 0.8) - (tag === 'earIn' && c.q0 < 0.4 ? 0.1 : 0); }
  L += c.ny * 0.03 - (c.ny < -0.55 ? 0.04 : 0); ramp(col, L, o.col);
}
let BOARA = null;
const boarA = () => BOARA || (BOARA = lpAsset(buildQuad(BD), BOAR.map((b) => b[0]), boarCoat, { atlas: 512, dens: { head: 1.5, nose: 1.6, mouth: 1.3, eye: 6, ear: 1.3, earIn: 1.3, tusk: 1.4, crest: 1.1, hoof: 1.2 } }));
const BOAR_CLIPS = {
  attack: [[0, {}], [0.3, { _pos: [0, -0.06, -0.2], pelvis: [0.1, 0, 0], neck1: [0.35, 0, 0], head: [0.3, 0, 0], farm_L: [0.4, 0, 0], farm_R: [0.3, 0, 0], thigh_L: [-0.4, 0, 0], thigh_R: [-0.45, 0, 0] }],
    [0.42, { _pos: [0, 0.04, 0.55], neck1: [0.25, 0, 0], head: [-0.55, 0.2, 0.2], jaw: [0.3, 0, 0], farm_L: [-0.8, 0, 0], farm_R: [-0.7, 0, 0], thigh_L: [0.5, 0, 0], thigh_R: [0.5, 0, 0] }], // the upward tusk rip
    [0.62, { _pos: [0, 0, 0.35], head: [-0.2, -0.2, -0.15], neck1: [0.1, 0, 0] }], [0.95, {}]],
  cast: [[0, {}], [0.3, { neck1: [-0.3, 0, 0], head: [-0.4, 0, 0], jaw: [0.4, 0, 0], farm_L: [-0.3, 0, 0] }], [0.6, { farm_L: [0.4, 0, 0], neck1: [0.3, 0, 0], head: [0.2, 0, 0] }], [0.9, { farm_L: [-0.3, 0, 0], neck1: [0.25, 0, 0] }], [1.3, {}]], // snort and paw the ground
  hurt: [[0, {}], [0.1, { _pos: [0, 0.04, -0.16], spine2: [-0.08, 0.15, 0.08], neck1: [-0.2, 0.3, 0], head: [-0.25, 0.35, 0.15], jaw: [0.4, 0, 0], ear_L: [0.5, 0, 0], ear_R: [0.5, 0, 0], tail1: [-0.6, 0, 0] }], [0.35, { head: [0.1, -0.1, 0] }], [0.7, {}]],
  die: [[0, {}], [0.2, { neck1: [-0.3, 0.2, 0], head: [-0.3, 0.3, 0.2], jaw: [0.5, 0, 0] }], [0.6, { farm_L: [0.5, 0, 0.3], farm_R: [0.5, 0, -0.3], thigh_L: [-0.5, 0, 0.3], thigh_R: [-0.5, 0, -0.3], head: [0.3, 0, 0], jaw: [0.4, 0, 0] }]],
};
const BOAR_SPEC = {
  id: 'boar', bones: BOAR, height: 1.1, asset: boarA, clips: BOAR_CLIPS, impact: 0.42, lungeK: 0.08,
  follow: { neck2: [20, 0.5], head: [18, 0.45], ear_L: [10, 0.25], ear_R: [10, 0.25], jaw: [16, 0.3], tail1: [9, 0.25], tail2: [8, 0.25], tail3: [7, 0.25] },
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
// the fox is built on the wolf's anatomy (both are Canis-shaped canids), warped to a red fox: a slimmer, longer body on
// relatively shorter legs, a narrower skull and a long fine pointed muzzle, much bigger ears and the enormous brush
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const FOXW = (p) => {
  let [x, y, z] = p; const m = sm(0.62, 0.74, z);
  x *= 0.84 * (1 - 0.1 * sm(0.5, 0.6, z) - 0.2 * m); // slender; a narrow skull, a fine muzzle
  if (z > 0.6) { const yc = 0.81; y = yc + (y - yc) * (1 - 0.16 * m); z = 0.6 + (z - 0.6) * 1.12; } // the long pointed muzzle
  y = y < 0.56 ? y * 0.9 : y - 0.056; // relatively shorter legs
  return [x * 0.6, y * 0.6, z * 0.6];
};
const FT = [[[0, 0.712, -0.43], 0.036], [[0, 0.698, -0.5], 0.058], [[0, 0.668, -0.6], 0.08], [[0, 0.626, -0.71], 0.096], [[0, 0.578, -0.82], 0.104], [[0, 0.528, -0.93], 0.1], [[0, 0.478, -1.03], 0.086], [[0, 0.432, -1.12], 0.062], [[0, 0.398, -1.18], 0.036]];
const FD = (() => {
  const D = morphQuad(WOLF_DATA, FOXW, { legK: (k) => (k === 0 ? 0.95 : 0.86) });
  D.tail = FT.map(([p, r]) => [FOXW(p), r * 0.6 * 0.84]); D.tailTip = FOXW([0, 0.38, -1.215]); D.tailEnd = FOXW([0, 0.385, -1.2]); D.tailN = 5;
  for (const [k, p] of [['tail1', [0, 0.71, -0.45]], ['tail2', [0, 0.674, -0.58]], ['tail3', [0, 0.61, -0.74]], ['tail4', [0, 0.54, -0.9]], ['tail5', [0, 0.47, -1.04]]]) D.joints[k] = FOXW(p);
  D.claw = [0.0115 * 0.52, 0.0105 * 0.52]; D.clawL = 0.55; D.clawY = 0.6; D.legTol = 0.014;
  D.extras = (M) => canidHead(M, (p) => FOXW(WOLF_DATA.HX(p)), { k: 0.55, cheek: 1.2, ear: { h: 0.13, w: 0.047, d: 0.02, mid: 0.55, midW: 0.8, up: [0.26, 1, -0.05] } });
  return D;
})();
const FO = { Lb: 0.62, Hw: 0.5, W: 0.085, Ln: 0.24, Lh: 0.28, Hd: 0.03, tail: 5, tailDir: [0, 0.18, -1], tailLen: 0.8 };
const FOX = quadBones(FO, FD.joints, 1, FD.tailEnd);
const FX = { rust: hex('#94461a'), rustD: hex('#6e3214'), orange: hex('#ab5a24'), pale: hex('#b47f50'), cream: hex('#cbbca2'), white: hex('#d5cab6'), sock: hex('#211915'), dark: hex('#36271d'),
  nose: hex('#1c1818'), lip: hex('#191416'), earIn: hex('#bdac90'), grey: hex('#6e6054') };
const FOXP = { tooth: hex('#ddd2b8'), claw: hex('#241e1a'), pad: hex('#2a2424'), lip: FX.lip, tongue: hex('#a05058'), gum: hex('#4a2529') };
const FEYE = { iris: hex('#c4841e'), irisL: hex('#e6b04c'), rim: FX.lip, pupil: 'slit' };
const FFLOW = { body: [0, -0.3, -1], neck: [0, -0.7, -0.7], head: [0, 0.12, -1], leg: [0, -1, 0.06], tail: [0, -0.4, -1], ear: [0, 1, 0] };
const _f = [0, 0, 0];
function foxCoat(c, o) {
  const tag = c.tag, ax = Math.abs(c.x); let col = FX.orange, L = 0.49 + (fh(c.f) - 0.5) * 0.035; o.ro = 0.93;
  const lowN = K.vnoise(c.x * 10 + 3.1, c.y * 10, c.z * 10) - 0.5;
  if (paintParts(c, o, FOXP)) return;
  if (tag === 'eye') { paintEye(c, o, FD.eye, FEYE); return; }
  if (tag === 'nose' || (tag === 'head' && c.q1 >= 17.9 && c.q0 < 0.64)) {
    const NT = FD.noseTip; const nos = c.nz > 0.45 && Math.hypot((ax - 0.0042) / 0.0024, (c.y - NT[1] + 0.0004) / 0.0016) < 1;
    const cob = K.cells3(c.x / 0.0014, c.y / 0.0014, c.z / 0.0014); ramp(nos ? [8, 7, 8] : FX.nose, nos ? 0.38 : 0.45 + c.ny * 0.1 + (cob[1] - cob[0] < 0.12 ? -0.05 : 0.01), o.col); o.ro = 0.42; return;
  }
  if (tag === 'head' || tag === 'jaw') {
    const T = lock(c, FFLOW.head, 0.004, 2.4); L += lockL(T) + lowN * 0.03 + tick(T, 0.35);
    if (tag === 'jaw') { const h = c.q0; if (h < 0.37) { col = FX.lip; L = 0.42; } else col = h > 0.75 ? FX.white : FX.cream; }
    else {
      const h = c.q0, s = c.q1; const [u, v] = eyeUV(c, FD.eye); const er = Math.hypot(u, v); const v2 = h + (T.h - 0.5) * 0.06;
      const tear = u > 0.7 && u < 5.5 && Math.abs(v + 1.1 + (u - 0.7) * 0.55) < 0.9 + (u - 0.7) * 0.08; // the dark tear line from the eye down the muzzle
      if (s >= 12.9 && h > 0.805 && h < 0.86) { col = FX.lip; L = 0.42; } else if (er < 1.3 && s > 12.5 && s < 14.6) { col = FX.lip; L = 0.4 + (er - 1) * 0.15; }
      else if (tear && s < 17) { col = FX.dark; }
      else if (s < 12.6) col = v2 < 0.42 ? FX.orange : v2 < 0.55 ? FX.pale : FX.white; // the cheek ruff: orange above, white below
      else if (s < 14.6) col = v2 < 0.22 ? FX.rust : v2 < 0.5 ? FX.orange : v2 < 0.6 ? FX.pale : FX.white; // forehead, cheeks
      else col = v2 < 0.3 ? mixc(FX.orange, FX.rust, 0.4, _f) : v2 < 0.5 ? FX.orange : v2 < 0.58 ? FX.pale : FX.white; // the muzzle: rufous bridge, white lips
    }
  } else if (tag === 'fur') {
    const s = c.q1, h = c.q0; const neck = s > 8.6; const T = lock(c, neck ? FFLOW.neck : FFLOW.body, 0.008, 2.6); const v = h + (T.h - 0.5) * 0.06 + lowN * 0.05;
    const wh = neck ? 0.5 - (s - 8.6) * 0.04 : s > 7 ? 0.62 : s > 4.5 ? 0.82 : 0.86; // the white throat, chest and belly line
    if (v > wh + T.g * 0.06) col = neck || s > 7 ? FX.white : FX.cream;
    else if (v < 0.2 + T.g * 0.05) col = s < 2 ? FX.rust : FX.rustD; else col = v > wh - 0.12 ? FX.pale : FX.orange;
    if (!neck && s > 1 && s < 5 && v < 0.34 && v > 0.12 && T.g > 0.5) col = mixc(col, FX.grey, 0.35, _f); // grizzled over the loins
    L += lockL(T) + lowN * 0.03 + tick(T, 0.6);
  } else if (tag === 'leg' || tag === 'paw') {
    const fore = c.z > 0, k = c.q0, nIn = -c.nx * (c.x < 0 ? -1 : 1); const T = lock(c, FFLOW.leg, 0.005, 2.4);
    const sock = fore ? k > 0.36 && (c.nz > -0.2 || k > 0.55) : k > 0.6 && (c.nz > -0.4 || k > 0.75);
    col = sock ? FX.sock : nIn > 0.4 ? FX.pale : k < 0.3 && c.nz < -0.3 && fore ? FX.white : FX.orange; if (sock && k < (fore ? 0.45 : 0.68) && T.g > 0.45) col = FX.dark;
    L += lockL(T) - (k < 0.15 ? 0.06 : 0) + tick(T, 0.3);
  } else if (tag === 'tail') {
    const T = lock(c, FFLOW.tail, 0.01, 2.2); const k = c.q0 + (T.h - 0.5) * 0.06, top = c.q1;
    col = k > 0.86 ? FX.white : k > 0.78 && T.g > 0.4 ? FX.dark : top > 0.7 && k < 0.2 && k > 0.08 ? FX.dark : top < 0.3 ? FX.pale : FX.orange;
    L += lockL(T, 1.5) + (k < 0.86 ? tick(T, 1.1) : 0);
  } else if (tag === 'ear') { const T = lock(c, FFLOW.ear, 0.003, 2.2); col = c.q0 > 0.38 ? FX.sock : FX.rust; L += lockL(T); }
  else if (tag === 'earIn') { const T = lock(c, FFLOW.ear, 0.0028, 2.6); col = FX.earIn; L += (c.q0 - 0.5) * 0.14 - (Math.abs(c.q1 - 0.5) < 0.2 && c.q0 < 0.4 ? 0.14 : 0) + lockL(T) + tick(T, 0.6); }
  L += c.ny * 0.03 - (c.ny < -0.55 ? 0.04 : 0); ramp(col, L, o.col);
}
let FOXA = null;
const foxA = () => FOXA || (FOXA = lpAsset(buildQuad(FD), FOX.map((b) => b[0]), foxCoat, { atlas: 512, wl: 0.55, gap: 0.08, dens: { head: 1.8, nose: 1.8, mouth: 1.4, tongue: 1.2, eye: 6, earIn: 1.3, ear: 1.3, tooth: 1.2, paw: 1.2 } }));
const FOX_CLIPS = {
  attack: [[0, {}], [0.26, { _pos: [0, -0.06, -0.12], pelvis: [0.12, 0, 0], neck1: [0.25, 0, 0], head: [0.2, 0, 0], farm_L: [0.4, 0, 0], farm_R: [0.4, 0, 0], thigh_L: [-0.5, 0, 0], thigh_R: [-0.5, 0, 0], shin_L: [0.5, 0, 0], shin_R: [0.5, 0, 0], tail1: [0.4, 0, 0] }],
    [0.36, { _pos: [0, 0.18, 0.4], pelvis: [-0.1, 0, 0], neck1: [-0.15, 0, 0], jaw: [0.7, 0, 0], farm_L: [-1.0, 0, 0], farm_R: [-0.9, 0, 0], thigh_L: [0.6, 0, 0], thigh_R: [0.6, 0, 0], tail1: [-0.4, 0, 0] }],
    [0.46, { _pos: [0, 0.04, 0.5], head: [0.2, 0.2, 0.2], jaw: [0.0, 0, 0] }], [0.65, { _pos: [0, 0.1, 0.1], tail1: [0.2, 0.6, 0] }], [0.9, {}]], // a snap, then it springs back out of reach
  cast: [[0, {}], [0.3, { neck1: [-0.4, 0, 0], head: [-0.4, 0, 0], jaw: [0.5, 0, 0], tail1: [-0.3, 0.3, 0] }], [0.9, { neck1: [-0.35, 0, 0], head: [-0.35, 0, 0], jaw: [0.45, 0, 0] }], [1.3, {}]],
  hurt: [[0, {}], [0.1, { _pos: [0, 0.05, -0.16], spine2: [-0.1, 0.2, 0.1], neck1: [-0.2, 0.35, 0], head: [-0.3, 0.4, 0.2], jaw: [0.4, 0, 0], ear_L: [0.6, 0, 0], ear_R: [0.6, 0, 0], tail1: [0.6, 0, 0] }], [0.32, { head: [0.1, -0.1, 0] }], [0.62, {}]],
  die: [[0, {}], [0.15, { neck1: [-0.3, 0.3, 0], head: [-0.4, 0.4, 0.2], jaw: [0.5, 0, 0] }], [0.7, { farm_L: [-0.3, 0, 0.3], farm_R: [0.3, 0, -0.3], thigh_L: [-0.3, 0, 0.3], thigh_R: [0.3, 0, -0.3], neck1: [-0.2, 0.4, 0], head: [0.1, 0.3, 0.3], tail1: [0.4, 0.4, 0], tail2: [0.3, 0.3, 0] }]],
};
const FOX_SPEC = {
  id: 'teumessian_fox', bones: FOX, height: 0.6, scale: 1.75, asset: foxA, clips: FOX_CLIPS, impact: 0.38, lungeK: 0.07,
  follow: { neck2: [24, 0.5], head: [22, 0.42], ear_L: [12, 0.25], ear_R: [12, 0.25], jaw: [18, 0.3], tail1: [6, 0.32], tail2: [5.5, 0.3], tail3: [5, 0.28], tail4: [4.5, 0.26], tail5: [4, 0.25] },
  idle(P, t, st) {
    const br = Math.sin(t * 2.6), tilt = Math.sin(t * 0.5);
    add(P, 'spine2', br * 0.015); add(P, 'neck1', 0.02 + Math.sin(t * 0.8) * 0.05, Math.sin(t * 0.45) * 0.2); add(P, 'head', 0.05, Math.sin(t * 0.45 + 0.6) * 0.18, tilt * 0.22); // the sly head-tilt
    add(P, 'jaw', 0.06 + (st.talk > 0 ? Math.abs(Math.sin(t * 16)) * 0.4 : 0)); for (let i = 1; i <= 5; i++) add(P, 'tail' + i, 0.1 - i * 0.02, Math.sin(t * 1.4 - i * 0.6) * 0.12 * i, 0);
    add(P, 'ear_L', Math.max(0, Math.sin(t * 1.1) - 0.85) * 3, 0, Math.sin(t * 0.6) * 0.1); add(P, 'ear_R', Math.max(0, Math.sin(t * 0.9 + 2) - 0.85) * 3, 0, -Math.sin(t * 0.6) * 0.1);
  },
  gait(P, g, a) { for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, Math.sin(g * 1.3 + ph) * 0.7 * a); add(P, 'fore_L', -Math.max(0, Math.cos(g * 1.3)) * 0.8 * a); add(P, 'fore_R', -Math.max(0, -Math.cos(g * 1.3)) * 0.8 * a); },
  // never quite where you look: a faint flicker sideways now and then (it is fated not to be caught)
  after(dt, t, ctx) { if (ctx.st.dead > 0) return; const f = Math.max(0, Math.sin(t * 0.7)) ** 30; ctx.model.position.x += Math.sin(t * 40) * f * 0.05 * ctx.sc; },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.12, rot: 1.36, lift: 0.06, slide: 0.05, t0: 0.3, t1: 0.6 }),
};

// ================================================================== FIRE SALAMANDER (realistic low-poly: a broad flat-headed amphibian in a true sprawl, charcoal hide split by ember cracks)
const SOH = [0, 0.3, 0.71]; const SHX0 = place(SOH, 0.56, 0.06); const SHX = (p) => SHX0([p[0] * (1 + 0.75 * Math.max(0, p[2])), p[1] * 0.7, p[2] * 0.56]); // a serpent skull made broad, flat and blunt
const SJ0 = { pelvis: [0, 0.27, -0.55], spine1: [0, 0.3, -0.22], spine2: [0, 0.31, 0.12], spine3: [0, 0.3, 0.42], neck1: [0, 0.29, 0.55], neck2: [0, 0.29, 0.63], head: SOH, jaw: SHX([0, -0.09, 0.1]),
  ear_L: SHX([0.2, 0.12, 0.12]), ear_R: SHX([-0.2, 0.12, 0.12]),
  tail1: [0, 0.26, -0.72], tail2: [0.03, 0.21, -0.98], tail3: [0.08, 0.16, -1.24], tail4: [0.1, 0.12, -1.5], tail5: [0.07, 0.09, -1.74], tail6: [0.01, 0.065, -1.95] };
const SLEG = { fore: [['farm', 'fore', 'fpaw'], 'spine3', [[0.12, 0.25, 0.42], [0.2, 0.24, 0.43], [0.37, 0.2, 0.47], [0.41, 0.05, 0.51], [0.43, 0.028, 0.58]], [0.105, 0.1, 0.078, 0.058, 0.04], 4],
  hind: [['thigh', 'shin', 'hock'], 'pelvis', [[0.12, 0.25, -0.52], [0.21, 0.24, -0.52], [0.42, 0.21, -0.53], [0.46, 0.05, -0.62], [0.48, 0.03, -0.52]], [0.135, 0.13, 0.098, 0.066, 0.046], 5] };
const SAL = (() => { // the quadruped template's names and hierarchy, joints on the sprawled limbs
  const r = [['root', null, [0, 0, 0]], ['pelvis', 'root'], ['spine1', 'pelvis'], ['spine2', 'spine1'], ['spine3', 'spine2'], ['neck1', 'spine3'], ['neck2', 'neck1'], ['head', 'neck2'], ['jaw', 'head'], ['ear_L', 'head'], ['ear_R', 'head'],
    ['tail1', 'pelvis'], ['tail2', 'tail1'], ['tail3', 'tail2'], ['tail4', 'tail3'], ['tail5', 'tail4'], ['tail6', 'tail5']].map(([n, p, q]) => [n, p, q || SJ0[n]]);
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) for (const k of ['fore', 'hind']) { const [ch, par, P] = SLEG[k]; ch.forEach((n, i) => r.push([n + L, i ? ch[i - 1] + L : par, [P[i + 1][0] * s, P[i + 1][1], P[i + 1][2]]])); }
  return r;
})();
const SEYEW = warpEye(SERPENT_HEAD.eye, SHX);
const SC = { char: hex('#29221f'), charL: hex('#3d322c'), belly: hex('#5e3620'), spot: hex('#e8922a'), crack: hex('#ff6c1c'), lip: hex('#160d0a') };
function salPaint(c, o) {
  const t = c.tag;
  if (t === 'seye') { paintEye(c, o, SEYEW, { iris: hex('#c8861e'), irisL: hex('#f4c454'), rim: SC.lip, pupil: 'bar' }); return; }
  if (t === 'smouth' || t === 'stongue') { c.tag = t.slice(1); paintParts(c, o, { lip: SC.lip, tongue: hex('#c4521c'), gum: hex('#7a2c16') }); if (c.tag === 'tongue' || c.q0 >= 0.86) o.em = [200, 76, 14]; return; } // an ember-lit throat
  if (t === 'gland') { ramp(SC.spot, 0.5 + c.ny * 0.08 + (K.vnoise(c.x * 60, c.y * 60, c.z * 60) - 0.5) * 0.1, o.col); o.em = [214, 104, 18]; o.ro = 0.35; return; }
  const v = t === 'sal' ? c.q0 : t === 'sjaw' ? 0.92 : t === 'sleg' ? 0.4 + Math.max(0, -c.ny) * 0.5 : c.q0 * 0.8;
  const C = K.cells3(c.x / 0.075, c.y / 0.075, c.z / 0.075); const crack = C[1] - C[0] < 0.03 && v < 0.55; const spot = v < 0.5 && K.vnoise(c.x * 7 + 3, c.y * 7, c.z * 7) > 0.72;
  let col = v > 0.7 ? SC.belly : mixc(SC.char, SC.charL, Math.max(0, Math.min(1, (v - 0.2) * 2)), [0, 0, 0]); let L = 0.48 + (C[5] - 0.5) * 0.08 + c.ny * 0.04;
  if (v > 0.7 && t === 'sal' && (c.q1 * 3) % 1 < 0.1) L -= 0.06; // belly folds
  if (t === 'sjaw' && c.q0 < 0.37) col = SC.lip;
  if (spot) { col = SC.spot; L = 0.55; o.em = [210, 108, 20]; } else if (crack) { col = SC.crack; L = 0.52; o.em = [196, 66, 12]; }
  ramp(col, L, o.col); o.ro = spot || crack ? 0.4 : 0.62;
}
let SALA = null;
function salA() {
  if (SALA) return SALA;
  const M = new LowPoly(), A3 = V3.add, N3 = V3.nrm, S3 = V3.sub, J0 = SJ0; const tip = [-0.04, 0.05, -2.14];
  const C = [tip, J0.tail6, J0.tail5, J0.tail4, J0.tail3, J0.tail2, J0.tail1, J0.pelvis, J0.spine1, J0.spine2, J0.spine3, J0.neck1, J0.neck2, SOH];
  const R = [[0.014, 0.012], [0.03, 0.026], [0.045, 0.038], [0.06, 0.05], [0.078, 0.064], [0.1, 0.08], [0.13, 0.095], [0.17, 0.105], [0.2, 0.115], [0.21, 0.115], [0.19, 0.105], [0.165, 0.09], [0.155, 0.08], [0.15, 0.072]];
  const B = lpBody(M, C, R, ['tail6', 'tail5', 'tail4', 'tail3', 'tail2', 'tail1', 'pelvis', 'spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'head'],
    [tip, J0.tail6, J0.tail5, J0.tail4, J0.tail3, J0.tail2, J0.tail1, J0.spine1, J0.spine2, J0.spine3, J0.neck1, J0.neck2, SOH, SHX([0, 0, 0.5])], { tag: 'sal' });
  M.fan(B[0], A3(tip, N3(S3(tip, J0.tail6)), 0.02), [['tail6', 1]], [0.5, 0], 'sal', J0.tail6);
  const H = buildHead(M, { ...SERPENT_HEAD, cap0: null }, { X: SHX, tg: (t) => 's' + t, w0: [['head', 1]] }); const last = B[B.length - 1]; last.half = 5; M.zip(last, H.H[0], 'sal');
  for (const s of [1, -1]) { const X = (p) => SHX(s > 0 ? p : mirX(p)); // the glowing parotoid glands behind the eyes
    M.spike(X([0.16, 0.17, 0.06]), [0.35 * s, 1, -0.3], 0.035, 0.045, [['head', 1]], 'gland', 5); M.spike(X([0.23, 0.08, -0.02]), [0.6 * s, 0.6, -0.4], 0.025, 0.035, [['head', 1]], 'gland', 5); }
  B.forEach((r, i) => { const c = M.centre(r); if (c[2] < -1.6 || c[2] > 0.6 || i % 2) return; const top = M.P[r[0]], w = M.W[r[0]]; // two rows of ember warts down the back, one down the tail
    for (const s of c[2] > -0.6 ? [1, -1] : [0]) M.spike(A3(top, [s * 0.07, -0.012 * Math.abs(s), 0]), [s * 0.3, 1, 0], 0.022, 0.03, w, 'gland', 4); });
  for (const s of [1, -1]) { const L = s > 0 ? '_L' : '_R', F = (p) => [p[0] * s, p[1], p[2]]; // sprawled limbs: the upper limb out sideways, the forearm / shank down, broad blunt toes
    for (const k of ['fore', 'hind']) {
      const [ch, par, P, rr, toes] = SLEG[k]; const nm = ch.map((n) => n + L), pts = P.map(F);
      const T = lpBody(M, pts, rr, nm, [pts[1], pts[2], pts[3], pts[4]], { tag: 'sleg', parent: par, sub: 2, n: 6 }); const fp = pts[4];
      M.fan(T[T.length - 1], A3(fp, [0, -0.02, 0.02]), [[nm[2], 1]], [1, 0], 'sleg', pts[3]);
      for (let i = 0; i < toes; i++) { const a = ((i - (toes - 1) / 2) / toes) * 2 + (k === 'fore' ? 0.2 : -0.1); const d = N3([Math.sin(a) * s, -0.15, Math.cos(a)]);
        M.spike(A3(fp, d, 0.02), d, 0.07 + (i === (toes >> 1) ? 0.015 : 0), 0.021, [[nm[2], 1]], 'sleg', 4); }
    }
  }
  return (SALA = lpAsset(M, SAL.map((r) => r[0]), salPaint, { atlas: 768, wl: 0.8, gap: 0.14, ok: (t) => t === 'sal' || t === 'sleg', dens: { shead: 1.5, seye: 6, gland: 1.1 } }));
}
const sprawl = {}; // (the limbs are built in their sprawl)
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
for (const s of [1, -1]) { const L = s > 0 ? '_L' : '_R'; BIRD.find((r) => r[0] === 'shin' + L)[2] = [0.11 * s, 0.52, -0.09]; BIRD.find((r) => r[0] === 'foot' + L)[2] = [0.11 * s, 0.07, 0.02]; } // the ankle bends back, as a bird's does
const BIJ = J(BIRD);
const STEYE = makeEye([0.047, 1.583, 0.462], [0.75, 0.12, 0.62], 0.1, 0.0125, 0.0105, {});
const STC = { bronze: hex('#946330'), bronzeD: hex('#5e3c1e'), bronzeL: hex('#c8934a'), edge: hex('#e6b86c'), verd: hex('#4e7a62'), leg: hex('#4a3c2e'), beak: hex('#b88a48') };
function birdPaint(c, o) {
  const t = c.tag;
  if (t === 'beye') { paintEye(c, o, STEYE, { iris: hex('#c43a14'), irisL: hex('#f07a2a'), rim: hex('#1e1008'), pupil: 'round', pr: 0.26 }); return; }
  if (t === 'claw') { ramp(hex('#1c1714'), 0.44 + c.ny * 0.08, o.col); o.ro = 0.4; return; }
  if (t === 'beak') { ramp(STC.beak, 0.48 + c.ny * 0.1 + c.q0 * 0.1 + (Math.sin(c.q0 * 70) > 0.8 ? -0.06 : 0), o.col); o.me = 0.85; o.ro = 0.22; return; }
  if (t === 'leg') { const sc = K.cells3(c.x / 0.016, c.y / 0.012, c.z / 0.016); ramp(STC.leg, 0.47 + (sc[1] - sc[0] < 0.1 ? -0.1 : 0) + c.ny * 0.05, o.col); o.me = 0.3; o.ro = 0.55; return; }
  const dent = K.cells3(c.x / 0.03, c.y / 0.03, c.z / 0.03); const ham = (dent[0] - 0.3) * 0.1; const pat = K.vnoise(c.x * 14, c.y * 14, c.z * 14) > 0.7 && c.ny < 0.2; // hammered dents, verdigris in the hollows
  if (t === 'prim' || t === 'sec' || t === 'cov' || t === 'tailf' || t === 'crest') { // the bronze blade feathers: a raised vane, bright honed edges
    const k = c.q0; let col = t === 'cov' ? STC.bronze : mixc(STC.bronze, STC.bronzeL, k * 0.6, [0, 0, 0]); if (pat) col = mixc(col, STC.verd, 0.45, [0, 0, 0]);
    ramp(col, 0.5 + ham + c.ny * 0.06 + (Math.abs(c.nx) > 0.85 ? 0.08 : 0), o.col); o.me = 0.7; o.ro = 0.3; return;
  }
  const T = lock(c, [0, -0.5, -0.85], 0.024, 1.5); let col = t === 'plume' && c.q0 > 0.7 ? STC.bronzeD : STC.bronze; if (T.u > 0.4) col = mixc(col, STC.edge, 0.35, [0, 0, 0]); if (pat) col = mixc(col, STC.verd, 0.4, [0, 0, 0]);
  ramp(col, 0.48 + lockL(T, 1.5) + ham + c.ny * 0.04, o.col); o.me = 0.62; o.ro = 0.36;
}
let BIRDA = null;
function birdA() {
  if (BIRDA) return BIRDA;
  const M = new LowPoly(), A3 = V3.add, N3 = V3.nrm, S3 = V3.sub, W1 = (b) => [[b, 1]];
  const C = [[0, 0.99, -0.44], [0, 1.0, -0.3], [0, 1.0, -0.1], [0, 1.04, 0.1], [0, 1.1, 0.24], [0, 1.2, 0.31], [0, 1.3, 0.355], [0, 1.4, 0.375], [0, 1.5, 0.395], [0, 1.56, 0.41], [0, 1.578, 0.45], [0, 1.57, 0.49]];
  const R = [[0.06, 0.05], [0.15, 0.14], [0.19, 0.19], [0.18, 0.2], [0.14, 0.15], [0.09, 0.09], [0.066, 0.066], [0.056, 0.058], [0.05, 0.052], [0.05, 0.056], [0.052, 0.056], [0.034, 0.034]];
  const B = lpBody(M, C, R, ['tail', 'pelvis', 'spine', 'neck1', 'neck2', 'head'], [[0, 0.98, -0.5], BIJ.tail, BIJ.spine, BIJ.neck1, BIJ.neck2, BIJ.head, [0, 1.53, 0.75]], { tag: 'plume', n: 8 });
  M.fan(B[0], [0, 0.98, -0.5], W1('tail'), [0.5, 0], 'plume', C[1]); M.fan(B[B.length - 1], [0, 1.568, 0.5], W1('head'), [0.5, 40], 'beak', C[C.length - 2]);
  horn(M, [[0, 1.578, 0.48], [0, 1.568, 0.6], [0, 1.548, 0.77]], [0.03, 0.017, 0.003], W1('head'), 'beak', 4); horn(M, [[0, 1.548, 0.48], [0, 1.538, 0.6], [0, 1.531, 0.7]], [0.021, 0.011, 0.002], W1('jaw'), 'beak', 4); // the spear beak
  for (const s of [1, -1]) { const e = (u, v) => { const p = STEYE.at(u, v, 0.002); return [p[0] * s, p[1], p[2]]; }; const ring = []; for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; ring.push(M.v(e(Math.cos(a) * STEYE.len, Math.sin(a) * STEYE.hgt), W1('head'), [0.5, 41])); }
    M.fan(ring, e(0, 0), W1('head'), [0.5, 41], 'beye', [0, 1.578, 0.44]); }
  for (let i = 0; i < 5; i++) M.tuft([0, 1.605, 0.42 - i * 0.022], N3([0, 0.28 + i * 0.06, -1]), 0.11 + i * 0.025, 0.016, 0.005, [1, 0, 0], W1('head'), 'crest', [i / 4, 42]); // a swept crest of blades
  for (const r of B.slice(2, B.length - 4)) ruff(M, [r], [[0, [2, 4], 0.06, 0.05, 0.7, 0.5]], null, 'plumeL'); // overlapping contour feathers
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
    const w1 = BIJ['w1' + L], w2 = BIJ['w2' + L], w3 = BIJ['w3' + L], tip = [1.05 * s, 1.1, -0.12], F = (p) => [p[0] * s, p[1], p[2]];
    const A = lpBody(M, [[0.1 * s, 1.15, 0.12], w1, w2, w3, tip], [0.07, 0.06, 0.045, 0.03, 0.012], ['w1' + L, 'w2' + L, 'w3' + L], [w1, w2, w3, tip], { tag: 'wing', parent: 'spine', sub: 2, n: 6 });
    M.fan(A[A.length - 1], A3(tip, N3(S3(tip, w3)), 0.02), W1('w3' + L), [1, 0], 'wing', w3);
    for (let i = 0; i < 9; i++) { const k = i / 8; M.tuft(V3.lerp(w3, tip, k), N3([s * (0.2 + k * 0.8), -0.15, -1 + k * 0.5]), 0.55 - Math.abs(k - 0.5) * 0.2, 0.075, 0.008, F([0, 0, 1]), W1('w3' + L), 'prim', [k, 30]); }
    for (let i = 0; i < 8; i++) { const k = i / 7; M.tuft(V3.lerp(w2, w3, k), N3([s * 0.15, -0.2, -1]), 0.44, 0.085, 0.008, F([1, 0, 0]), W1(k < 0.85 ? 'w2' + L : 'w3' + L), 'sec', [k, 31]); }
    for (let i = 0; i < 7; i++) { const k = i / 6, a = V3.lerp(w1, w2, k); M.tuft(A3(a, [0, 0.02, 0]), N3([s * 0.1, -0.1, -1]), 0.26, 0.07, 0.008, F([1, 0, 0]), W1(k < 0.6 ? 'w1' + L : 'w2' + L), 'cov', [k, 32]); }
    for (let i = 0; i < 6; i++) { const k = i / 5, a = V3.lerp(w2, w3, k); M.tuft(A3(a, [0, 0.025, 0.01]), N3([s * 0.12, -0.15, -1]), 0.2, 0.07, 0.008, F([1, 0, 0]), W1(k < 0.8 ? 'w2' + L : 'w3' + L), 'cov', [k, 33]); }
    // legs: a feathered drumstick, the bare scaled shank bending back at the ankle, three toes forward and one back, iron talons
    const hp = F([0.1, 0.92, -0.02]), kn = BIJ['shin' + L], ft = BIJ['foot' + L];
    const Lg = lpBody(M, [F([0.08, 0.98, -0.02]), hp, kn, ft], [0.065, 0.055, 0.026, 0.019], ['thigh' + L, 'shin' + L, 'foot' + L], [hp, kn, ft, A3(ft, [0, -0.06, 0])], { tag: (k) => (k < 3 ? 'plume' : 'leg'), parent: 'pelvis', sub: 2, n: 6 });
    M.fan(Lg[Lg.length - 1], A3(ft, [0, -0.025, 0]), W1('foot' + L), [1, 0], 'leg', kn);
    for (let i = 1; i < 3; i++) ruff(M, [Lg[i]], [[0, [2, 4], 0.05, 0.03, 1.6, 0.25]], null, 'plumeL'); // feathered trousers
    for (const d of [[0.5, 0, 1], [0, 0, 1], [-0.5, 0, 1], [0, 0, -1]]) { const dd = N3(F(d)), b = A3(ft, [0, -0.03, 0]), l = d[2] < 0 ? 0.07 : 0.12; const tp = A3(b, dd, l);
      horn(M, [b, A3(b, dd, l * 0.5), tp], [0.016, 0.013, 0.01], W1('foot' + L), 'leg', 4); M.spike(tp, A3(dd, [0, -0.7, 0]), 0.045, 0.01, W1('foot' + L), 'claw', 4); }
  }
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 0.9; M.tuft([0, 0.98, -0.38], N3([Math.sin(a) * 0.5, -0.15, -1]), 0.5, 0.055, 0.009, [Math.cos(a), 0, Math.sin(a) * 0.5], W1('tail'), 'tailf', [i / 6, 34]); }
  return (BIRDA = lpAsset(M, BIRD.map((r) => r[0]), birdPaint, { atlas: 768, wl: 0.8, gap: 0.14, ok: (t) => t === 'plume', dens: { beye: 8, beak: 1.3, crest: 1.2, prim: 0.9, sec: 0.9, cov: 0.9, tailf: 0.9 } }));
}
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
  idle(P, t, st) {
    const fl = Math.sin(t * 4.2); add(P, 'spine', -0.08 + Math.sin(t * 1.3) * 0.02); add(P, 'neck1', Math.sin(t * 0.7) * 0.06, Math.sin(t * 0.45) * 0.15); add(P, 'head', Math.sin(t * 2.7) * 0.02, Math.round(Math.sin(t * 0.6) * 3) / 3 * 0.3, 0); // jerky bird head turns
    add(P, 'jaw', 0.02 + (st.talk > 0 ? Math.abs(Math.sin(t * 15)) * 0.3 : 0)); add(P, 'tail', Math.sin(t * 1.1) * 0.05, Math.sin(t * 0.8) * 0.1, 0);
    for (const [s, L] of [[1, '_L'], [-1, '_R']]) { add(P, 'w1' + L, 0, -0.3 * s, (0.2 + fl * 0.5) * s); add(P, 'w2' + L, 0, 0.2 * s, (-0.1 - fl * 0.25) * s); add(P, 'w3' + L, 0, 0.15 * s, (-0.1 - fl * 0.2) * s); add(P, 'thigh' + L, -0.25); add(P, 'shin' + L, 0.4); add(P, 'foot' + L, -0.15); }
  },
  hover: (t, st) => (st.dead > 0 ? Math.max(0, 0.45 * (1 - Math.min(1, st.deadT / 0.45) ** 2)) : 0.45 + Math.sin(t * 4.2) * 0.05),
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.05, rot: 1.3, lift: 0.04, slide: 0.06, t0: 0.4, t1: 0.7 }),
};

// ================================================================== KHALKOTAUROS (the bronze bull)
// a real bull's build cast in bronze: the boar's wedge carcass warped to a bull (a level topline, a deep barrel, long
// legs on cloven hooves), a short thick crested neck with a hanging dewlap, the long bovine head pitched nose-down, iron
// horns swept forward; riveted plates of hammered bronze with the furnace glowing through every seam, eyes, nostrils, maw
const BU = { Lb: 1.35, Hw: 1.18, W: 0.26, Ln: 0.3, Lh: 0.55, Hd: -0.04, tail: 4, tailDir: [0, -0.85, -0.45], tailLen: 0.75 };
const BUP0 = place([0, 1.32, 0.98], 1.15, 0.75), BUP = (p) => BUP0([p[0] * 1.18, p[1], p[2]]); // the head: poll over the end of the neck, the broad face pitched down
const UBW = (p, part) => { let [x, y, z] = p; y += 0.1 * sm(0.3, -0.6, z) * sm(0.3, 0.75, y); if (part === 'trunk') y -= 0.075 * sm(0.62, 0.4, y) * sm(-0.78, -0.45, z); y = y < 0.36 ? y * 1.25 : y + 0.09; return [x * 1.55, y * 1.32, z * 1.32]; };
const BULL_HORN = [[0.1, 0.05, 0.02], [0.2, 0.048, 0.006], [0.29, 0.087, -0.015], [0.35, 0.168, -0.042], [0.37, 0.263, -0.072], [0.35, 0.345, -0.1], [0.31, 0.4, -0.12]];
const UD = (() => {
  const D = morphQuad(BD, UBW, { legK: (i) => (i < 3 ? 1.38 : i < 6 ? 1.3 : 1.2) }); const H = BULL_HEAD;
  D.head = H.head.map((r) => r.map(BUP)); D.jaw = jawPts(H).map((r) => r.map(BUP)); D.eye = warpEye(H.eye, BUP); D.eyeK = 1; D.mouthK = H.mouthK;
  D.noseTip = BUP(H.noseTip); D.jawBack = BUP(H.jawBack); D.chin = BUP(H.chin);
  D.trunk = bridgeNeck(D.trunk, D.head[0], { keel: 0.07, bulge: [1.1, 1.08, 1.03] });
  Object.assign(D.joints, { neck1: [0, 1.12, 0.66], neck2: [0, 1.22, 0.82], head: BUP([0, -0.05, -0.02]), jaw: BUP([0, -0.12, 0.2]), ear_L: BUP([0.112, -0.02, 0.045]),
    tail1: [0, 1.22, -1.0], tail2: [0, 1.1, -1.075], tail3: [0, 0.86, -1.1], tail4: [0, 0.6, -1.11] });
  D.tail = [[[0, 1.24, -0.97], 0.05], [[0, 1.22, -1.04], 0.042], [[0, 1.12, -1.08], 0.034], [[0, 0.95, -1.1], 0.028], [[0, 0.78, -1.11], 0.024], [[0, 0.62, -1.11], 0.022], [[0, 0.5, -1.1], 0.042], [[0, 0.4, -1.09], 0.052], [[0, 0.3, -1.08], 0.036]];
  D.tailTip = [0, 0.22, -1.07]; D.tailEnd = [0, 0.3, -1.08]; D.tailN = 4; D.tailSides = 6; D.tailClump = 0.8;
  D.extras = (M) => { bullHorns(M, BUP, { horn: BULL_HORN, rad: [0.04, 0.037, 0.032, 0.025, 0.017, 0.009, 0], earH: 0.12 }); };
  return D;
})();
const BULL = quadBones(BU, UD.joints, 1, UD.tailEnd);
const UC = { bronze: hex('#9a6a36'), bronzeD: hex('#6a4626'), bronzeL: hex('#b88a4e'), patina: hex('#5a7a62'), iron: hex('#38322e'), seam: hex('#2a1a10') };
const GLOW = [255, 150, 50], _u = [0, 0, 0];
const UEYE = warpEye(BULL_HEAD.eye, BUP);
function bullCoat(c, o) {
  const t = c.tag; o.ro = 0.38; o.me = 0.62;
  const glow = (k) => { o.em = [GLOW[0] * k, GLOW[1] * k, GLOW[2] * k]; };
  if (t === 'horn' || t === 'hoof' || t === 'sole' || t === 'claw') { ramp(UC.iron, 0.46 + c.ny * 0.08 + (Math.sin((t === 'horn' ? c.q0 : c.y) * 70) > 0.7 ? -0.07 : 0.01) + (t === 'horn' ? c.q0 * 0.1 : 0), o.col); o.ro = 0.5; o.me = 0.7; return; }
  if (t === 'eye') { const [u, v] = eyeUV(c, UEYE); const r = Math.hypot(u, v); if (r > 0.84) ramp(UC.bronzeD, 0.38, o.col); else { ramp(mixc([255, 200, 110], GLOW, r / 0.84, _u), 0.62, o.col); glow(1.2 - r * 0.6); o.me = 0; } return; }
  if (t === 'mouth' || t === 'tongue') { ramp(mixc([255, 190, 90], [200, 70, 20], c.q0, _u), 0.55, o.col); glow(0.9); o.me = 0; return; }
  if (t === 'nose') { const ax = Math.abs(c.x); const nos = c.q0 > 0.35 && c.q0 < 0.85 && ax > 0.018 && ax < 0.05; ramp(nos ? [255, 170, 70] : UC.bronzeD, nos ? 0.6 : 0.46 + c.ny * 0.06, o.col); if (nos) { glow(1.1); o.me = 0; } return; }
  // hammered plates: the ring stations and two lines along the body are plate seams with rivets; the furnace shows through
  const s = c.q1, h = c.q0; let L = 0.5 + c.ny * 0.05 + (fh(c.f) - 0.5) * 0.04, col = UC.bronze;
  const dent = K.cells3(c.x / 0.03, c.y / 0.03, c.z / 0.03); L += (dent[0] < 0.18 ? -0.035 : 0) + (dent[5] - 0.5) * 0.04;
  let seam = false, rivet = false;
  if (t === 'fur') { const ds = Math.abs(s - 1 - Math.round((s - 1) / 2.5) * 2.5), dh = Math.abs(h - 0.56); seam = (ds < 0.03 && h > 0.12) || (dh < 0.007 && s > 0.6 && s < 8.4); rivet = (ds > 0.06 && ds < 0.1 && ((h * 22) % 1) < 0.3 && h > 0.12) || (dh > 0.018 && dh < 0.032 && ((s * 6) % 1) < 0.25 && s < 8.4); }
  else if (t === 'head' || t === 'jaw') { const ds = Math.abs(s - Math.round(s / 2) * 2); seam = t === 'head' && (ds < 0.035 || (Math.abs(h - 0.5) < 0.012 && s > 13)); rivet = t === 'head' && ds > 0.07 && ds < 0.11 && ((h * 12) % 1) < 0.3; if (t === 'jaw' && h < 0.37) { col = UC.bronzeD; L -= 0.06; } }
  else if (t === 'leg') { seam = Math.abs(h - 0.42) < 0.012 || Math.abs(h - 0.7) < 0.012; rivet = (Math.abs(h - 0.42) > 0.025 && Math.abs(h - 0.42) < 0.04) && ((Math.atan2(c.z, c.x) * 3) % 1 + 1) % 1 < 0.3; }
  else if (t === 'tail') { seam = ((c.q0 * 9) % 1) < 0.08; }
  else if (t === 'ear' || t === 'earIn') { col = t === 'earIn' ? UC.bronzeD : UC.bronze; L += t === 'earIn' ? -0.06 : 0; }
  if (t === 'fur' && h > 0.86 && s > 3.4 && s < 5.4) { const bar = ((s * 9) % 1) < 0.45; if (bar) { ramp([255, 160, 60], 0.58, o.col); glow(0.95); o.me = 0; return; } col = UC.iron; } // the belly furnace grille
  const crev = c.ny < -0.45 || K.vnoise(c.x * 6 + 2, c.y * 6, c.z * 6) > 0.7; if (crev) col = mixc(col, UC.patina, c.ny < -0.45 ? 0.45 : 0.3, _u); // verdigris where rain pools and in the hollows
  if (seam) { const k = Math.min(1, Math.max(0, (K.vnoise(c.x * 9, c.y * 9, c.z * 9) - 0.15) * 1.6)) * (0.3 + 0.7 * sm(0.2, 0.8, t === 'leg' ? 0.5 : h)); ramp(mixc(UC.seam, [255, 130, 40], k, _u), 0.36 + k * 0.22, o.col); if (k > 0.05) glow(k); o.me = 0.2; return; }
  if (rivet) { col = UC.bronzeL; L += 0.08; }
  L += (c.ny > 0.55 ? 0.05 : 0) - (c.ny < -0.55 ? 0.05 : 0); ramp(col, L, o.col);
}
let BULLA = null;
const bullA = () => BULLA || (BULLA = lpAsset(buildQuad(UD), BULL.map((b) => b[0]), bullCoat, { atlas: 768, wl: 1.3, gap: 0.2, dens: { head: 1.5, nose: 1.6, mouth: 1.2, eye: 5, ear: 1.2, earIn: 1.2, horn: 1.1, hoof: 1.2 } }));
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
const LHX = place([0, 2.73, 0.5], 0.62, 0.3); // the head: a long serpent skull, snout pitched down toward the hero
LAD.find((r) => r[0] === 'jaw')[2] = LHX([0, -0.1, 0.08]); // the jaw bone on the hinge
const LJ = J(LAD);
const LC = { back: hex('#2e4019'), side: hex('#52662a'), belly: hex('#cdb87c'), bellyD: hex('#94844f'), crest: hex('#8a6a2a'), horn: hex('#c8ae76'), lip: hex('#1a1408'), bark: hex('#4a3626'), barkD: hex('#2c2016'), leaf: hex('#3e5a26') };
const LEYEW = warpEye(SERPENT_HEAD.eye, LHX);
function ladPaint(c, o) {
  const t = c.tag;
  if (t === 'leye') { paintEye(c, o, LEYEW, { iris: hex('#c8a018'), irisL: hex('#f0d050'), rim: LC.lip, pupil: 'slit' }); return; }
  if (t === 'lmouth' || t === 'ltongue' || t === 'tooth') { if (t !== 'tooth') c.tag = t.slice(1); paintParts(c, o, { lip: LC.lip, tongue: hex('#7a2a34'), gum: hex('#5a1420'), tooth: hex('#e0d6b8') }); return; }
  if (t === 'horn' || t === 'crest') { ramp(t === 'horn' ? LC.horn : LC.crest, 0.45 + c.ny * 0.08 + c.q0 * (t === 'horn' ? 0.12 : 0.06) + (Math.sin(c.q0 * 50) > 0.7 ? -0.05 : 0), o.col); o.ro = 0.45; return; }
  if (t === 'wood') { const g = K.vnoise(c.x * 30, c.y * 4, c.z * 30); ramp(g > 0.62 ? LC.barkD : LC.bark, 0.46 + (g - 0.5) * 0.12 + (c.ny > 0.8 ? 0.06 : 0), o.col); o.ro = 0.85; return; }
  if (t === 'gold') { ramp(hex('#e0aa2c'), 0.5 + c.ny * 0.1 + (K.vnoise(c.x * 80, c.y * 80, c.z * 80) - 0.5) * 0.06, o.col); o.me = 0.85; o.ro = 0.25; o.em = [64, 42, 6]; return; }
  if (t === 'leaf') { ramp(LC.leaf, 0.48 + c.ny * 0.06 + (Math.abs(c.q1 - 20) < 0.02 ? -0.05 : 0), o.col); o.ro = 0.6; return; }
  const v = t === 'lad' ? c.q0 : t === 'ljaw' ? 0.92 : c.q0 * 0.7;
  const sc = K.cells3(c.x / 0.035, c.y / 0.035, c.z / 0.035); const edge = sc[1] - sc[0] < 0.1;
  let col = v > 0.72 ? LC.belly : v < 0.3 ? LC.back : LC.side; const L = 0.48 + (edge ? -0.07 : (sc[5] - 0.5) * 0.06) + c.ny * 0.03;
  if (v > 0.72 && t === 'lad' && (c.q1 * 2) % 1 < 0.14) col = LC.bellyD; // the ventral plates
  if (t === 'lad' && v < 0.5 && Math.abs(((c.q1 * 0.34) % 1) - 0.5) < 0.12) col = mixc(col, LC.back, 0.65, [0, 0, 0]); // dark saddles across the back
  if (t === 'ljaw' && c.q0 < 0.37) col = LC.lip; ramp(col, L, o.col); o.ro = 0.5; o.me = v > 0.72 ? 0.15 : 0.05;
}
let LADA = null;
function ladA() {
  if (LADA) return LADA;
  const M = new LowPoly(), A3 = V3.add, N3 = V3.nrm, S3 = V3.sub;
  // the body: the tail on the ground, then nearly two turns of coil round the stump, rising and tightening
  const tip = [-1.62, 0.05, 0.08], sp = []; const th0 = -2.28, th1 = -4 * Math.PI + 0.15, NS = 22;
  for (let i = 1; i <= NS; i++) { const u = i / NS, th = th0 + (th1 - th0) * u, Rr = 0.92 - 0.38 * u; sp.push([Math.sin(th) * Rr, 0.18 + 0.44 * u + 0.025 * Math.sin(u * 9), -0.3 + Math.cos(th) * Rr]); }
  const C = [tip, LJ.t3, LJ.t2, LJ.t1, ...sp], R = [[0.03, 0.025], [0.075, 0.065], [0.12, 0.1], [0.17, 0.145], ...sp.map((p, i) => [0.2 - i * 0.0015, 0.17 - i * 0.001])];
  const B = lpBody(M, C, R, ['t3', 't2', 't1', 'coil'], [tip, LJ.t3, LJ.t2, LJ.t1, LJ.coil], { tag: 'lad', sub: 2 });
  B.forEach((r, i) => { if (i > 7) for (const v of r) M.W[v] = [['coil', 1]]; }); // the coils lie still on the coil bone
  M.fan(B[0], A3(tip, N3(S3(tip, LJ.t3)), 0.03), [['t3', 1]], [0.5, 0], 'lad', LJ.t3); const E = B[B.length - 1]; M.fan(E, A3(M.centre(E), [-0.12, 0, 0]), [['coil', 1]], [0.5, 30], 'lad', M.centre(B[B.length - 2]));
  B.forEach((r, i) => { if (i < 4 || i % 3) return; const p = M.P[r[0]], c = M.centre(r); M.spike(A3(p, N3(S3(p, c)), -0.01), A3(N3(S3(p, c)), [0, 0.3, 0]), 0.07, 0.035, M.W[r[0]], 'crest', 3); }); // a keel of spines on the coils
  // the neck rises out of the top coil to the head (its back kept dorsal: up = back)
  const NB = [[0.1, 0.42, 0.2], LJ.n1, LJ.n2, LJ.n3, LJ.n4, LJ.n5, LJ.n6, LHX([0, 0.04, -0.12]), LHX([0, 0.04, 0])];
  const NR = [[0.19, 0.17], [0.19, 0.17], [0.18, 0.165], [0.17, 0.155], [0.16, 0.145], [0.15, 0.13], [0.14, 0.12], [0.16, 0.1], [0.165, 0.095]];
  const NT = lpBody(M, NB, NR, ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'head'], [LJ.n1, LJ.n2, LJ.n3, LJ.n4, LJ.n5, LJ.n6, LJ.head, LHX([0, 0, 0.6])], { tag: 'lad', up: [0, 0, -1], parent: 'coil' });
  M.fan(NT[0], [0.1, 0.3, 0.18], [['coil', 1]], [0.5, 0], 'lad', LJ.n1);
  const H = buildHead(M, { ...SERPENT_HEAD, cap0: null }, { X: LHX, tg: (t) => 'l' + t, w0: [['head', 1]] }); const nl = NT[NT.length - 1]; nl.half = 5; M.zip(nl, H.H[0], 'lad');
  serpentMouth(M, LHX, 0.62, 'head', 'jaw', 'tooth');
  NT.forEach((r, i) => { if (i < 2 || i > NT.length - 3 || i % 2) return; const p = M.P[r[0]], c = M.centre(r), d = N3(S3(NT[Math.min(i + 1, NT.length - 1)].map ? M.centre(NT[i + 1]) : c, M.centre(NT[i - 1]))); // the dorsal fin of spines
    M.tuft(A3(p, N3(S3(p, c)), -0.01), A3(N3(S3(p, c)), d, -0.7), 0.13 + 0.05 * Math.sin(i), 0.035, 0.012, d, M.W[r[0]], 'crest', [0.5, 20]); });
  for (const [z, l] of [[0.0, 0.16], [0.14, 0.2], [0.3, 0.16]]) M.tuft(LHX([0, 0.2, z]), N3(S3(LHX([0, 1, z - 0.9]), LHX([0, 0.2, z]))), l, 0.04, 0.012, LHX([0, 0, 1]).map((x, k) => x - LHX([0, 0, 0])[k]), [['head', 1]], 'crest', [0.5, 20]);
  for (const s of [1, -1]) { const X = (p) => LHX(s > 0 ? p : mirX(p)); const hw = [['head', 1]];
    horn(M, [X([0.12, 0.17, 0.22]), X([0.2, 0.3, -0.1]), X([0.27, 0.37, -0.45]), X([0.3, 0.38, -0.78])], [0.04, 0.03, 0.019, 0.008], hw, 'horn', 5); // the swept brow horns
    horn(M, [X([0.22, 0.1, 0.14]), X([0.32, 0.13, -0.12]), X([0.4, 0.12, -0.36])], [0.025, 0.016, 0.006], hw, 'horn', 4);
    for (let i = 0; i < 3; i++) M.spike(X([0.16, 0.19, 0.3 + i * 0.07]), [0.4 * s, 1, -0.3], 0.04, 0.018, hw, 'crest', 3); // brow scales
    for (let i = 0; i < 6; i++) M.tuft(X([0.12, -0.08, 0.14 + i * 0.075]), N3([0.55 * s, -0.6, -0.55]), 0.13 + (i % 2) * 0.04, 0.018, 0.007, [0, 0, 1], [['jaw', 1]], 'crest', [0.5, 20]); // the hundred voices: a beard of quills
  }
  // the broken stump of the apple tree, its roots and two branches, three golden apples
  const cw = [['coil', 1]]; const ST = lpBody(M, [[0, -0.02, -0.3], [0.01, 0.4, -0.31], [0.03, 0.78, -0.32], [0.04, 1.04, -0.32]], [0.21, 0.17, 0.145, 0.125], ['coil'], [[0, 0, -0.3], [0, 1.1, -0.3]], { tag: 'wood', n: 7, sub: 2 });
  const top = ST[ST.length - 1]; M.fan(top, [0.04, 0.96, -0.32], cw, [0.5, 9], 'wood', [0.04, 1.2, -0.32]); top.forEach((v, i) => { if (i % 2 === 0) M.spike(M.P[v], [0, 1, 0], 0.08 + (i % 3) * 0.04, 0.03, cw, 'wood', 3); });
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; horn(M, [[Math.sin(a) * 0.15, 0.12, -0.3 + Math.cos(a) * 0.15], [Math.sin(a) * 0.32, 0.03, -0.3 + Math.cos(a) * 0.32], [Math.sin(a) * 0.46, 0.0, -0.3 + Math.cos(a) * 0.46]], [0.07, 0.04, 0.01], cw, 'wood', 5); }
  const AP = [];
  for (const br of [[[0.04, 0.92, -0.32], [0.24, 1.16, -0.4], [0.42, 1.38, -0.45]], [[0.04, 0.88, -0.32], [-0.18, 1.18, -0.26], [-0.32, 1.4, -0.22]], [[0.04, 0.84, -0.33], [0.1, 1.1, -0.52], [0.14, 1.3, -0.66]]]) {
    horn(M, br, [0.055, 0.035, 0.01], cw, 'wood', 5); const e = br[2]; AP.push([e[0], e[1] - 0.12, e[2]]); M.tuft(e, [0.6, 0.4, 0.3], 0.16, 0.05, 0.008, [0, 0, 1], cw, 'leaf', [0.5, 20]); M.tuft(e, [-0.5, 0.5, -0.3], 0.14, 0.045, 0.008, [0, 0, 1], cw, 'leaf', [0.5, 20]);
  }
  const prof = [[0.3, -0.92], [0.72, -0.78], [0.98, -0.32], [1, 0.16], [0.86, 0.58], [0.46, 0.84], [0.2, 0.74]]; // an apple: flat base, broad shoulders, a dimpled crown
  for (const ac of AP) { const r = 0.08; const rings = prof.map(([rr, h], k) => { const out = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + (k % 2) * 0.2; out.push(M.v([ac[0] + Math.sin(a) * rr * r, ac[1] + h * r, ac[2] + Math.cos(a) * rr * r], cw, [k / 6, i / 8])); } return out; });
    M.tube(rings, 'gold'); M.fan(rings[0], [ac[0], ac[1] - 0.95 * r, ac[2]], cw, [0, 0], 'gold', ac); M.fan(rings[rings.length - 1], [ac[0], ac[1] + 0.6 * r, ac[2]], cw, [1, 0], 'gold', ac);
    M.spike([ac[0], ac[1] + 0.6 * r, ac[2]], [0.2, 1, 0], 0.06, 0.008, cw, 'wood', 3); }
  return (LADA = lpAsset(M, LAD.map((r) => r[0]), ladPaint, { atlas: 1024, wl: 1.4, gap: 0.2, ok: (t) => t === 'lad', dens: { lhead: 1.5, leye: 6, gold: 1.3, crest: 1.1, horn: 1.2, tooth: 1.2 } }));
}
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
