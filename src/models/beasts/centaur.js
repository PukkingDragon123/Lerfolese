// Centaur archer: an AUTHORED low-poly cage horse (wolf.js quadCage, like the bronze bull), 1.35 m at the withers: a deep
// chest, a long sloping shoulder, a strong round hindquarter, fine clean legs (flat knees, hocks, fetlocks with the ergot,
// sloping pasterns, hooves) and a long flowing tail, painted a calm bay (black points and tail, muscle seams, a red sash
// at the join), carrying a human torso built on the SAME Limbo human base as Newton (legs severed at the hip, muscular,
// weathered, bearded, long hair, laurel wreath, quiver strap painted on). A recurve bow in the left fist.
// Attack: turn side-on, raise the bow, draw to the cheek, loose at impact, recoil; the horse rears on a cast.
import { THREE, K, hex, cageAsset, createGeneric, add, fallSide } from './kit.js';
import { quadCage, sweep, PROF, ramp, lowN, mixq, sst, furDetail } from './wolf.js';
import { limboBeast, mount, recolor, near } from './humanoid.js';

// the spine joints keep the old template's places (the rider rides 'withers'); the leg joints sit where a horse's do
const HBONES = () => {
  const B = [['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 1.2555, -0.525]], ['back1', 'pelvis', [0, 1.2825, -0.1785]], ['back2', 'back1', [0, 1.323, 0.1785]], ['withers', 'back2', [0, 1.35, 0.4725]]];
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) B.push(['farm' + L, 'withers', [0.15 * s, 1.06, 0.5]], ['fore' + L, 'farm' + L, [0.15 * s, 0.78, 0.44]], ['fpaw' + L, 'fore' + L, [0.14 * s, 0.17, 0.465]],
    ['thigh' + L, 'pelvis', [0.16 * s, 1.14, -0.5]], ['shin' + L, 'thigh' + L, [0.17 * s, 0.82, -0.37]], ['hock' + L, 'shin' + L, [0.15 * s, 0.5, -0.6]]);
  return B;
};
const HT = [ // [top [z, y], bottom [z, y], half-widths at F8] (final space): rump to breast, then the loops turn up into the rider's waist
  [[-0.72, 1.26], [-0.745, 1.08], [0.05, 0.1, 0.13, 0.14, 0.14, 0.125, 0.09, 0.04]], // the point of the buttock
  [[-0.66, 1.32], [-0.71, 0.94], [0.07, 0.15, 0.2, 0.22, 0.22, 0.2, 0.15, 0.06]], // the round croup over the hamstrings
  [[-0.54, 1.345], [-0.58, 0.86], [0.085, 0.18, 0.235, 0.25, 0.25, 0.23, 0.17, 0.07]], // the point of the hip, the strong haunch
  [[-0.4, 1.335], [-0.4, 0.84], [0.08, 0.17, 0.23, 0.25, 0.25, 0.24, 0.19, 0.08]], // the flank, the stifle fold
  [[-0.24, 1.305], [-0.24, 0.78], [0.07, 0.16, 0.22, 0.25, 0.26, 0.25, 0.2, 0.1]], // the loin, the back's low saddle
  [[-0.08, 1.3], [-0.08, 0.745], [0.07, 0.16, 0.225, 0.255, 0.265, 0.255, 0.21, 0.11]], // the barrel
  [[0.08, 1.32], [0.08, 0.725], [0.07, 0.16, 0.225, 0.252, 0.262, 0.25, 0.2, 0.1]], // the ribs
  [[0.22, 1.36], [0.24, 0.715], [0.065, 0.15, 0.21, 0.24, 0.245, 0.23, 0.18, 0.09]], // the girth: the deep chest
  [[0.33, 1.41], [0.4, 0.735], [0.06, 0.14, 0.2, 0.228, 0.232, 0.212, 0.16, 0.08]], // the withers, the elbows
  [[0.4, 1.455], [0.53, 0.8], [0.07, 0.15, 0.2, 0.218, 0.212, 0.19, 0.14, 0.07]], // the shoulder, the brisket
  [[0.43, 1.49], [0.63, 0.93], [0.1, 0.16, 0.19, 0.2, 0.19, 0.17, 0.13, 0.06]], // the breast
  [[0.42, 1.52], [0.68, 1.1], [0.12, 0.17, 0.19, 0.195, 0.18, 0.16, 0.12, 0.06]], // the chest rising into the waist
  [[0.4, 1.545], [0.67, 1.3], [0.13, 0.165, 0.18, 0.18, 0.17, 0.15, 0.12, 0.06]],
  [[0.39, 1.58], [0.63, 1.5], [0.11, 0.14, 0.155, 0.16, 0.16, 0.15, 0.12, 0.07]], // the sash, inside the rider's hips
];
const HFORE = [ // [front [z, y], back [z, y], cx, half-widths at F4, weights]: the left fore, shoulder to hoof
  [[0.6, 1.1], [0.36, 1.08], 0.13, [0.05, 0.075, 0.075, 0.05], [['withers', 0.6], ['farm', 0.4]]],
  [[0.6, 0.96], [0.36, 0.95], 0.145, [0.058, 0.08, 0.078, 0.058], [['withers', 0.3], ['farm', 0.7]]], // the arm, the point of the shoulder
  [[0.565, 0.84], [0.355, 0.83], 0.15, [0.055, 0.072, 0.07, 0.056], 'farm'], // the elbow, its point behind
  [[0.545, 0.74], [0.385, 0.735], 0.15, [0.05, 0.062, 0.06, 0.048], [['farm', 0.5], ['fore', 0.5]]], // the forearm's muscle
  [[0.525, 0.62], [0.41, 0.62], 0.148, [0.042, 0.05, 0.048, 0.038], 'fore'],
  [[0.512, 0.51], [0.423, 0.51], 0.146, [0.033, 0.04, 0.038, 0.03], 'fore'],
  [[0.518, 0.45], [0.425, 0.45], 0.145, [0.038, 0.045, 0.043, 0.034], 'fore'], // the knee, flat-fronted
  [[0.508, 0.39], [0.437, 0.39], 0.144, [0.027, 0.032, 0.03, 0.024], 'fore'], // the cannon, clean and flat
  [[0.508, 0.25], [0.437, 0.25], 0.143, [0.026, 0.031, 0.029, 0.024], 'fore'],
  [[0.512, 0.175], [0.414, 0.17], 0.142, [0.035, 0.041, 0.039, 0.031], [['fore', 0.5], ['fpaw', 0.5]]], // the fetlock, the ergot behind
  [[0.527, 0.105], [0.447, 0.1], 0.141, [0.027, 0.031, 0.029, 0.025], 'fpaw'], // the pastern, sloping forward
  [[0.545, 0.064], [0.442, 0.064], 0.14, [0.044, 0.05, 0.048, 0.04], 'fpaw'], // the coronet
  [[0.568, 0.006], [0.432, 0.006], 0.14, [0.052, 0.06, 0.058, 0.048], 'fpaw'], // the hoof wall's bearing edge
];
const HHIND = [ // the left hind, hip to hoof
  [[-0.34, 1.06], [-0.7, 1.06], 0.14, [0.07, 0.1, 0.1, 0.07], [['pelvis', 0.6], ['thigh', 0.4]]],
  [[-0.31, 0.93], [-0.71, 0.93], 0.16, [0.08, 0.115, 0.11, 0.075], [['pelvis', 0.3], ['thigh', 0.7]]], // the thigh, the hamstring behind
  [[-0.32, 0.82], [-0.68, 0.81], 0.165, [0.07, 0.1, 0.095, 0.065], 'thigh'], // the stifle, forward
  [[-0.38, 0.72], [-0.665, 0.71], 0.162, [0.06, 0.078, 0.072, 0.052], [['thigh', 0.5], ['shin', 0.5]]],
  [[-0.445, 0.62], [-0.66, 0.61], 0.158, [0.045, 0.056, 0.05, 0.036], 'shin'], // the gaskin
  [[-0.5, 0.54], [-0.665, 0.53], 0.154, [0.036, 0.044, 0.04, 0.03], [['shin', 0.6], ['hock', 0.4]]],
  [[-0.525, 0.48], [-0.675, 0.49], 0.152, [0.036, 0.046, 0.044, 0.03], 'hock'], // the hock, its point behind
  [[-0.548, 0.42], [-0.64, 0.42], 0.15, [0.028, 0.034, 0.032, 0.025], 'hock'],
  [[-0.552, 0.25], [-0.632, 0.25], 0.148, [0.026, 0.031, 0.029, 0.024], 'hock'], // the cannon
  [[-0.552, 0.175], [-0.652, 0.17], 0.147, [0.035, 0.041, 0.039, 0.031], 'hock'], // the fetlock
  [[-0.535, 0.105], [-0.615, 0.1], 0.146, [0.027, 0.031, 0.029, 0.025], 'hock'], // the pastern
  [[-0.518, 0.064], [-0.62, 0.064], 0.145, [0.044, 0.05, 0.048, 0.04], 'hock'], // the coronet
  [[-0.495, 0.006], [-0.628, 0.006], 0.145, [0.05, 0.058, 0.056, 0.046], 'hock'],
];
const HTAIL = [[-0.7, 1.3, 0.048], [-0.77, 1.25, 0.056], [-0.83, 1.15, 0.07], [-0.865, 1.02, 0.085], [-0.88, 0.88, 0.095], [-0.885, 0.74, 0.096], [-0.88, 0.61, 0.088], [-0.868, 0.5, 0.068], [-0.85, 0.41, 0.042]];
const HC = quadCage({
  bones: HBONES, tailBones: [['tail1', 'pelvis', [0, 1.3, -0.7]], ['tail2', 'tail1', [0, 1.15, -0.83]], ['tail3', 'tail2', [0, 0.88, -0.88]]],
  chain: ['pelvis', 'back1', 'back2', 'withers'], chainHw: [0.1, 0.05], HK: 1, HJ: [0, 1.5, 0.5], trunk: HT, dense: 13, trunkStart: [0, 1.17, -0.765], nose: [0, 1.64, 0.52],
  fore: HFORE, hind: HHIND, legMix: { fr: 0.14, fk: 0.4, hr: 0.16, hk: 0.5 },
  tail: { rows: HTAIL, tip: [0, 0.33, -0.835], bones: ['tail1', 'tail2', 'tail3'], root: 'pelvis', n: 10, flute: 0.62, twist: 0.4, squash: 0.85 },
});
const BONES = HC.BONES, J = HC.J;
function horseBuild(C) {
  HC.build(C);
  for (const th of [1.1, -1.1, 2.3, -2.3]) { // loose locks peeling off the tail, so it flows rather than hangs as one rope
    const d = [Math.sin(th), 0, -Math.cos(th)], at = (y, z, r, sw) => [d[0] * r + sw, y, z + d[2] * r];
    const sw = Math.sign(th) * 0.03;
    sweep(C, [{ p: at(0.98, -0.875, 0.07, 0), w: 0.03, h: 0.012 }, { p: at(0.78, -0.89, 0.1, sw), w: 0.034, h: 0.012 }, { p: at(0.58, -0.88, 0.1, sw * 0.4), w: 0.026, h: 0.01 }, { p: at(0.42, -0.86, 0.08, -sw * 0.5), w: 0.012, h: 0.006 }],
      { prof: PROF.hex, side: [Math.cos(th), 0, Math.sin(th)], b: 'tail3', start: 'flat', end: at(0.34, -0.85, 0.06, -sw) });
  }
}
const HX = { coat: hex('#7c4228'), coatD: hex('#5a2d1a'), coatL: hex('#93553a'), point: hex('#2a1f1b'), pointL: hex('#433229'), hoof: hex('#3a3634'), hoofL: hex('#5c5651'), tail: hex('#211713'), tailL: hex('#3b2a20'),
  sash: hex('#8a2424'), sashD: hex('#5c1618'), gold: hex('#c8963a'), skin: hex('#b08a6a') };
const seg2 = (z, y, a, b) => { const dz = b[0] - a[0], dy = b[1] - a[1], q = dz * dz + dy * dy; const t = Math.max(0, Math.min(1, ((z - a[0]) * dz + (y - a[1]) * dy) / q)); return Math.hypot(z - a[0] - dz * t, y - a[1] - dy * t); };
function horsePaint(c, o) {
  const g = HC.GROUP[c.b] || 'body', ax = Math.abs(c.x), n1 = lowN(c, 5) - 0.5; o.ro = 0.6; o.me = 0;
  let L = 0.5 + c.ny * 0.03 + n1 * 0.05;
  if (g === 'tail') { const st = Math.sin(Math.atan2(c.x, c.z + 0.87) * 9 + c.y * 4 + n1 * 2); o.ro = 0.5; return ramp(st > 0.5 ? HX.tailL : HX.tail, L + (st < -0.7 ? -0.06 : 0), o.col); }
  if (g === 'body' && c.z > 0.3 && c.y > 1.4) { // the red sash at the join, a gilt hem under it (skin above, inside the rider)
    if (c.y > 1.56) return ramp(HX.skin, 0.5, o.col);
    if (c.y < 1.425) { o.me = 0.7; o.ro = 0.35; return ramp(HX.gold, 0.6 + (Math.abs(((c.x * 30 + c.z * 30) % 1)) < 0.2 ? -0.08 : 0), o.col); }
    const fold = Math.sin((c.x * 0.8 + c.y * 1.7 + c.z * 0.4) * 55 + n1 * 3); o.ro = 0.8; return ramp(fold > 0.35 ? HX.sashD : HX.sash, L + (fold < -0.6 ? 0.06 : 0), o.col);
  }
  if (c.y < 0.064 && (g === 'paw')) { // the hoof: growth rings, a pale coronet band, the dark sole
    o.ro = 0.45; if (c.ny < -0.6) return ramp(HX.point, 0.4, o.col); if (c.y > 0.056) return ramp(HX.hoofL, 0.55, o.col);
    return ramp(Math.abs(((c.y * 130 + n1) % 1) - 0.5) < 0.12 ? HX.hoofL : HX.hoof, 0.48 + c.ny * 0.05, o.col);
  }
  // the bay coat: a darker top line and belly, a sunlit barrel, black points below the knees and hocks
  let col = mixq(HX.coat, HX.coatD, Math.max(sst(0.7, 0.98, c.ny) * 0.5, sst(-0.35, -0.85, c.ny)), 2);
  if (lowN(c, 3) > 0.6 && c.ny > -0.25 && c.y > 0.85) col = mixq(col, HX.coatL, 0.5, 2);
  const yP = (c.z > 0 ? 0.5 : 0.58) + n1 * 0.08; col = mixq(col, HX.point, sst(yP + 0.1, yP - 0.02, c.y), 3);
  if (c.y > 0.13 && c.y < 0.2 && c.nz < -0.45) col = HX.pointL; // the ergot's tuft behind the fetlock
  const side = ax > 0.11;
  if (side && seg2(c.z, c.y, [0.27, 1.38], [0.37, 0.88]) < 0.013) L -= 0.08; // the shoulder blade's back edge, the triceps
  if (side && seg2(c.z, c.y, [0.33, 1.37], [0.6, 1.02]) < 0.011) L += 0.06; // the long sloping spine of the shoulder
  if (side && seg2(c.z, c.y, [-0.47, 1.22], [-0.33, 0.86]) < 0.012) L -= 0.07; // the front of the haunch, down to the stifle
  if (side && seg2(c.z, c.y, [-0.62, 1.24], [-0.6, 0.82]) < 0.012) L -= 0.06; // the hamstring groove
  if (ax < 0.012 && c.z > 0.5 && c.y > 0.8 && c.y < 1.3) L -= 0.08; // the cleft between the breast muscles
  if (side && seg2(c.z, c.y, [0.3, 0.92], [0.37, 0.74]) < 0.012) L -= 0.05; // the girth crease behind the elbow
  ramp(col, L, o.col);
}
const A = () => cageAsset('centaur-horse', { bones: BONES, build: horseBuild, paint: horsePaint, detail: furDetail(HC.GROUP, { size: 0.02, stretch: 5, w: 0.22, tip: 0.07, root: 0.06, minRo: 0.5, dirt: 0.3, skip: (c, g) => g === 'tail' || g === 'head' || g === 'neck' || c.y < 0.1 }), atlas: 896, maxChart: 0.03, woundScale: 1,
  woundOk: (p, b) => ['pelvis', 'back1', 'back2', 'withers', 'thigh_L', 'thigh_R', 'farm_L', 'farm_R'].includes(b) && p[1] > 0.7 && p[1] < 1.38 });
const HCLIPS = {
  cast: [[0, {}], [0.4, { back2: [-0.15, 0, 0], withers: [-0.12, 0, 0], farm_L: [-0.9, 0, 0], fore_L: [-1.2, 0, 0], farm_R: [-0.7, 0, 0], fore_R: [-1.0, 0, 0], thigh_L: [0.2, 0, 0], thigh_R: [0.2, 0, 0] }], [0.9, { back2: [-0.05, 0, 0] }], [1.3, {}]],
  hurt: [[0, {}], [0.1, { _pos: [0, 0, -0.14], back2: [-0.05, 0.1, 0.04], farm_L: [-0.3, 0, 0], thigh_R: [0.3, 0, 0] }], [0.65, {}]],
  die: [[0, {}], [0.2, { back2: [-0.15, 0, 0], farm_L: [-0.8, 0, 0], fore_L: [-1, 0, 0] }], [0.5, { farm_L: [0.6, 0, 0.1], farm_R: [0.6, 0, -0.1], fore_L: [-1.2, 0, 0], fore_R: [-1.2, 0, 0], thigh_L: [-0.6, 0, 0.2], thigh_R: [-0.6, 0, -0.2] }],
    [0.85, { farm_L: [-0.3, 0, 0.3], farm_R: [0.3, 0, -0.3], thigh_L: [-0.3, 0, 0.3], thigh_R: [0.3, 0, -0.3] }]],
};
// the rider: Limbo torso, draw-and-loose on the engine's joints (right arm on -X)
const RCLIPS = {
  attack: [[0, {}], [0.22, { chest: [0, 0.4, 0], neck: [0, -0.35, 0], uarmL: [-1.45, 0, 0.25], farmL: [-0.1, 0, 0], uarmR: [-1.3, 0, -0.45], farmR: [-1.8, 0, 0] }],
    [0.48, { chest: [-0.04, 0.5, 0], neck: [0, -0.45, 0], uarmL: [-1.55, 0, 0.3], farmL: [0, 0, 0], uarmR: [-1.35, 0, -0.95], farmR: [-2.3, 0, 0] }],
    [0.55, { chest: [-0.1, 0.45, 0], neck: [0, -0.4, 0], uarmL: [-1.6, 0, 0.35], uarmR: [-1.0, 0, -1.3], farmR: [-1.2, 0, 0] }], [0.9, {}]],
};
const SKIN = hex('#b08a6a');
const riderHook = (paint, P, spec) => {
  const H = P.H, sk = spec.skin;
  const wrap = (fn) => (c, o) => {
    fn(c, o); if (c.lay || !near(o, sk, 0.12)) return;
    if (!c.tg && Math.abs(c.x * 0.8 + (c.y - P.bustY) * 0.6) < 0.018 * H && c.y > P.pelvisY && c.y < P.shoulderY) return recolor(o, hex('#4a2c1a'), sk, 0, c, 'leather'); // quiver strap
    recolor(o, SKIN, sk, 0, c, 'skin', 0.7);
  };
  return { ...paint, acc: wrap(paint.acc || paint.body), body: wrap(paint.body), skin: wrap(paint.skin), hand: wrap(paint.hand) };
};
function bow(ctx) {
  const wood = K.uvMat('cent-bow2', 32, 128, (u, v, o) => { const wrap = Math.abs(v - 0.5) < 0.07; K.tone(wrap ? hex('#5a2418') : hex('#4a3020'), K.band(0.5 + Math.cos(u * 6.28) * 0.15 + (Math.abs(v - 0.5) > 0.42 ? 0.12 : 0)), o.col); });
  const g = new THREE.Group(); const limb = new K.Loft(30, 8).set(K.curve([[0, -0.09, -0.68], [0, -0.13, -0.58], [0, -0.06, -0.32], [0, 0.02, 0], [0, -0.06, 0.32], [0, -0.13, 0.58], [0, -0.09, 0.68]]), (t) => { const e = Math.abs(t - 0.5) * 2; return [0.016 * (1 - e * 0.55), 0.024 * (1 - e * 0.6)]; });
  K.mesh(limb.geo, wood, g); const str = new K.Loft(3, 4).set(K.curve([[0, -0.09, -0.68], [0, -0.09, 0.68]]), () => 0.004); K.mesh(str.geo, K.uvMat('cent-string', 4, 4, (u, v, o) => K.tone(hex('#d8d0b8'), 0.55, o.col)), g);
  mount(ctx, 'handL', g, { at: [0, -0.08 * ctx.sc, 0.01 * ctx.sc] }); return g;
}
const RIDER = {
  id: 'centaur-rider', height: 1.75, attack: 'idle', clips: RCLIPS, impact: 0.5, sway: 0.6, blood: [0.12, 0.004, 0.006], fall: false,
  app: { skin: 0xb08a6a, hair: 0x2a1a12, hairStyle: 'long', facialHair: 'beard', build: 'broad', age: 0.55, eyeColor: 0x4a3420, height: 1 }, outfit: {}, severed: ['thigh_l', 'thigh_r'], hook: riderHook, overrides: { hairVolume: 1.3 },
  body: { traps: 0.4, straps: [{ from: 'L', col: 0x4a2c1a, w: 0.036, studs: 0x9a7a44 }] }, // the quiver's baldric
  build(ctx) {
    bow(ctx); const lm = K.uvMat('npc-laurel', 32, 16, (u, v, o) => { const leaf = Math.abs(((u * 18) % 1) - 0.5) < 0.3; K.tone(leaf ? hex('#4a7a34') : hex('#3a5a28'), K.band(0.5 + Math.cos(u * 6.28) * 0.15), o.col); });
    const hr = ctx.L.restOf('head'); const l = new K.Loft(4, 18).set((t, p) => p.set(0, t * 0.02, 0), () => [0.105, 0.11], {}); mount(ctx, 'head', K.mesh(l.geo, lm), { at: [0, (ctx.P.browY + 0.03 - hr.y) * ctx.sc, (ctx.P.hcz - hr.z) * ctx.sc] });
    const qm = K.uvMat('cent-quiver', 32, 64, (u, v, o) => K.tone(Math.abs(v - 0.85) < 0.05 ? hex('#a87a3a') : hex('#5a3420'), K.band(0.5 + Math.cos(u * 6.28) * 0.15), o.col));
    const q = K.mesh(new THREE.LatheGeometry([[0, -0.32], [0.055, -0.31], [0.062, 0], [0.07, 0.3], [0.072, 0.31]].map(([x, y]) => new THREE.Vector2(x, y)), 8), qm); q.rotation.set(0.25, 0, 0.5); mount(ctx, 'chest', q, { at: [-0.1, 0.18, -0.16] });
  },
  pose(add2, t, st, ctx) { if (ctx.anim.mode === 'idle' && st.mode !== 'attack') { add2('farmL', -0.5, 0.3, 0); add2('farmR', -0.3); } },
};
export function createCentaur(seed = 1) {
  const rider = limboBeast(RIDER, seed);
  const spec = {
    id: 'centaur', bones: BONES, height: 2.3, asset: A, clips: HCLIPS, impact: 0.5, follow: { tail1: [8, 0.3], tail2: [7, 0.28], tail3: [6, 0.26] },
    props(ctx) { const w = ctx.B.map.withers; rider.root.traverse((o) => { o.userData.keepMat = true; }); w.add(rider.root); rider.root.position.set(0, 1.42 - J.withers[1] - 0.94 * (1.75 / rider.L.P.crown), 0.02); },
    idle(P, t, st) { const br = Math.sin(t * 1.5); add(P, 'back2', br * 0.01); for (let i = 1; i <= 3; i++) add(P, 'tail' + i, [0.1, -0.05, -0.07][i - 1] + Math.sin(t * 1.6 - i * 0.5) * 0.04, Math.sin(t * 1.1 - i * 0.6) * 0.15 * i, 0); add(P, 'farm_R', Math.max(0, Math.sin(t * 0.3) - 0.9) * -3); add(P, 'fore_R', Math.max(0, Math.sin(t * 0.3) - 0.9) * -6); },
    gait(P, g, a) { for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, Math.sin(g + ph) * 0.55 * a); add(P, 'fore_L', -Math.max(0, Math.cos(g)) * 0.9 * a); add(P, 'fore_R', -Math.max(0, -Math.cos(g)) * 0.9 * a); },
    after(dt, t, ctx) { rider.root.userData.hl = ctx.root.userData.hl; rider.update(dt); },
    onAct(m) { rider.act(m === 'die' ? 'hurt' : m); },
    death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.1, rot: 1.36, lift: 0.07, slide: 0.03, t0: 0.32, t1: 0.68 }),
  };
  const api = createGeneric(spec, seed); api.impactTime = 0.5;
  const sw = api.setWounds.bind(api); api.setWounds = (v) => { sw(v); rider.setWounds(v); };
  const tk = api.talk.bind(api); api.talk = (s = 1) => { tk(s); rider.talk(s); };
  api.rider = rider; return api;
}
export const warmCentaur = () => void A();
