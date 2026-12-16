// Event creatures on the beast pipeline: the Sphinx (a tawny lioness body, folded falcon wings, a woman's face under a
// striped nemes headdress), Prometheus' eagle (brown body, white head, hooked yellow beak, great feathered wings) and
// Schrodinger's cat (a small grey tabby that may or may not be there). Sculpted, skinned and cel-painted like the
// battle beasts; built lazily per event.
import { THREE, K, hex, quadRows, sculptQuad, asset, createGeneric, rigidSkinned, add, fallSide } from '../beasts/kit.js';
import { sculptHead } from './human.js';
import { lionDesc, lionCoat, body as lpBody } from '../beasts/chimera.js';
import { buildQuad, lpAsset, V3, LowPoly, horn, ruff, lock, lockL, ramp, mixc, paintEye, makeEye, paintParts, fh, WOLF_DATA, morphQuad, canidHead, quadBones } from '../beasts/wolf.js';
import { skinned } from '../beasts/rig.js';

const lerp = (a, b, t) => a + (b - a) * t;
const add3l = (a, d, l, dy) => { const n = Math.hypot(...d); return [a[0] + (d[0] / n) * l, a[1] + (d[1] / n) * l + dy * l, a[2] + (d[2] / n) * l]; };
const feather = (a, dir, len, w) => new K.Loft(10, 6).set(K.curve([a, add3l(a, dir, len * 0.5, -0.02), add3l(a, dir, len, -0.05)]), (t) => [w * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * 0.9 + 0.004, 0.006], { ref: (t, n) => n.set(0, 1, 0) }).geo;
const featherMat = (key, base, mid, tipC) => K.uvMat(key, 32, 128, (u, v, o) => {
  const shaft = Math.abs(u - 0.5) < 0.04; const barb = Math.sin(v * 70 + Math.abs(u - 0.5) * 30) > 0.8; const bar = Math.sin(v * 22) > 0.86;
  K.tone(v > 0.8 ? hex(tipC) : v > 0.5 ? hex(mid) : hex(base), K.band(0.52 + Math.cos(u * 6.28) * 0.2 + (shaft ? 0.25 : 0) + (barb ? -0.12 : 0) + (bar ? -0.1 : 0), 4), o.col);
});

// ================================================================== the Sphinx
const SO = { Lb: 1.15, Hw: 0.95, W: 0.2, Ln: 0.34, Lh: 0.3, Hd: 0.12, tail: 4, tailDir: [0, -0.4, -1], tailLen: 0.8 };
const SB = quadRows(SO); const STAIL = SB.tailEnd;
for (const [s, L] of [[1, '_L'], [-1, '_R']]) SB.push(['wing1' + L, 'spine3', [0.2 * s, 1.0, 0.34]], ['wing2' + L, 'wing1' + L, [0.3 * s, 1.18, 0.0]], ['wing3' + L, 'wing2' + L, [0.32 * s, 1.24, -0.42]]);
// the lion body in REALISTIC LOW-POLY (the chimera's lion warped down to 0.95 m, a lioness: no mane), its chest rising
// into the woman's breast; the sculpted human head, neck, nemes and wings are kept as they were (a second skinned mesh)
const SLD = (() => {
  const D = lionDesc({ k: 1.26, head: false, mane: false, tail: 'lion', legK: 0.84 }); D.head = null; D.jaw = null;
  const body = D.trunk.filter(([st]) => st < 9), b8 = body[body.length - 1][1];
  const ell = (y, cz, rx, rz) => Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * Math.PI; return [rx * Math.sin(t), y, cz - rz * Math.cos(t)]; });
  const top = ell(0.9, 0.6, 0.15, 0.12); const mid = b8.map((p, i) => { const q = V3.lerp(p, top[i], 0.5); return [q[0] * 1.06, q[1], q[2] + 0.03 * Math.sin((i / 8) * Math.PI)]; });
  D.trunk = [...body, [9, mid], [10, top]]; D.cap = [0, 0.96, 0.6]; return D;
})();
for (const r of SB) { const k = r[0].endsWith('_R') ? r[0].slice(0, -2) + '_L' : r[0]; if (/^(pelvis|spine\d|farm|fore|fpaw|thigh|shin|hock|tail\d)/.test(k) && SLD.joints[k]) r[2] = r[0].endsWith('_R') ? V3.mirX(SLD.joints[k]) : SLD.joints[k].slice(); }
SB.tailEnd = SLD.tailEnd;
const SJ = Object.fromEntries(SB.map(([n, , p]) => [n, p]));
const SPAL = {
  fur: { s: 'fur', c: hex('#c8913f'), belly: hex('#dcb070'), fs: 18 }, paw: { s: 'fur', c: hex('#a8743a') }, skin: { s: 'skin', c: hex('#d9a070') }, blush: { s: 'skin', c: hex('#d88070') },
  brow: { s: 'skin', c: hex('#2a1810') }, lip: { s: 'skin', c: hex('#9a3a3a') }, hair: { s: 'cloth', c: hex('#2a4a9a'), folds: 4 }, veil: { s: 'cloth', c: hex('#2a4a9a'), folds: 4 },
  nemes: { s: 'cloth', c: hex('#2a4a9a'), folds: 4, fn: (c, o) => { if (Math.sin(c.y * 70) > 0.3) K.tone(hex('#e8c050'), K.band(0.55 + c.ny * 0.2, 4), o.col); } },
  gold: { s: 'metal', c: hex('#e0b040') }, feather: { s: 'feather', c: hex('#b8823a'), tip: hex('#6a4a2a'), sz: 0.04 }, tuft: { s: 'hair', c: hex('#6a3a1a'), fs: 30 },
  eye: { s: 'eye', c: hex('#3a8a6a'), white: hex('#f2ece0'), irisR: 0.55, pupil: 'round', iris: 0.95 }, default: { s: 'fur', c: hex('#c8913f') },
};
function sphinxSculpt(S) { // the human parts only (the lion is low-poly)
  const n1 = SJ.neck1, n2 = SJ.neck2, h = SJ.head;
  S.limb(n1, n2, 0.15, 0.1, 'neck1', { k: 0.05, tag: 'skin' }); S.limb(n2, [h[0], h[1] - 0.1, h[2] - 0.02], 0.1, 0.07, 'neck2', { k: 0.04, tag: 'skin' });
  S.blob([0, SO.Hw * 0.95, SO.Lb * 0.5 + 0.05], [0.13, 0.12, 0.1], 'spine3', { k: 0.04, tag: 'skin' }); // a woman's breast and shoulders above the lion's chest
  sculptHead(S, { head: h }, 1.75, { sex: 'f', hair: 'none', headK: 1.15, browTilt: -0.1 });
  // nemes: the striped headcloth over the crown, flaring wings either side and lappets down onto the chest; a gold band
  S.blob([h[0], h[1] + 0.1, h[2] - 0.05], [0.13, 0.11, 0.13], 'head', { k: 0.03, tag: 'nemes' });
  S.sym((s) => { S.limb([0.1 * s, h[1] + 0.06, h[2] - 0.02], [0.16 * s, h[1] - 0.12, h[2] - 0.03], 0.06, 0.08, 'head', { k: 0.03, tag: 'nemes' }); S.limb([0.13 * s, h[1] - 0.1, h[2] + 0.0], [0.1 * s, h[1] - 0.36, h[2] + 0.06], 0.045, 0.04, 'neck2', { k: 0.02, tag: 'nemes' }); });
  S.limb([0, h[1] + 0.06, h[2] - 0.1], [0, h[1] - 0.25, h[2] - 0.2], 0.06, 0.03, 'neck2', { k: 0.02, tag: 'nemes' });
  S.blob([h[0], h[1] + 0.155, h[2] + 0.02], [0.12, 0.014, 0.12], 'head', { k: 0.008, tag: 'gold' });
  // folded wings sit along the back
  S.sym((s, L) => S.chain([SJ['wing1' + L], SJ['wing2' + L], SJ['wing3' + L], [0.32 * s, 1.22, -0.6]], [0.08, 0.07, 0.05, 0.02], ['wing1' + L, 'wing2' + L, 'wing3' + L], { k: 0.03, tag: 'feather' }));
}
const SHA = () => asset('npc:sphinx-head', { bones: SB, sculpt: sphinxSculpt, pal: SPAL, cell: 0.012, target: 8000, atlas: 512, maxChart: 0.025, wounds: 0 });
const lionessPaint = lionCoat(SLD, { tawny: hex('#a8763a'), tawnyD: hex('#7e5830'), sand: hex('#b8925e'), cream: hex('#c6aa7e'), white: hex('#d0bc94') });
let SAA = null;
const SA = () => SAA || (SAA = { ...lpAsset(buildQuad(SLD), SB.map((b) => b[0]), lionessPaint, { atlas: 640, dens: { paw: 1.2, tail: 1.1 } }), wound: null });
const SPHINX = {
  id: 'sphinx', bones: SB, height: 1.7, asset: SA, impact: 0.5, follow: { head: [16, 0.45], tail2: [7, 0.3], tail3: [6, 0.28], tail4: [5, 0.26] },
  clips: {
    laugh: [[0, {}], [0.2, { neck2: [-0.3, 0, 0], head: [-0.4, 0, 0], jaw: [0.35, 0, 0] }], [0.45, { neck2: [-0.15, 0, 0], head: [-0.2, 0, 0], jaw: [0.1, 0, 0] }], [0.7, { neck2: [-0.3, 0, 0], head: [-0.4, 0, 0], jaw: [0.35, 0, 0] }], [1.3, {}]],
    talk: [[0, {}], [0.3, { head: [0.1, -0.15, 0.05], jaw: [0.15, 0, 0] }], [1.0, { head: [-0.05, 0.1, -0.05] }], [1.4, {}]],
    attack: [[0, {}], [0.3, { _pos: [0, 0.1, -0.2], farm_L: [-1.2, 0, 0], fore_L: [-0.6, 0, 0], neck2: [-0.3, 0, 0] }], [0.45, { _pos: [0, 0, 0.3], farm_L: [-0.4, 0, 0], neck2: [0.2, 0, 0], jaw: [0.5, 0, 0] }], [0.9, {}]],
    cast: [[0, {}], [0.35, { wing1_L: [0, 0.4, 1.2], wing1_R: [0, -0.4, -1.2], wing2_L: [0, 0, 0.5], wing2_R: [0, 0, -0.5], neck2: [-0.25, 0, 0] }], [1.2, {}]],
  },
  props(ctx) {
    const ha = SHA(); skinned(ha.geo, ctx.own(ha.mat), ctx.B, ctx.model);
    const fm = ctx.own(featherMat('sphinx-feather', '#b8823a', '#8a5a2a', '#3a2a1a')); const parts = [];
    for (const [s, L] of [[1, '_L'], [-1, '_R']]) { const w2 = SJ['wing2' + L], w3 = SJ['wing3' + L];
      for (let i = 0; i < 10; i++) { const k = i / 9; const a = [lerp(w2[0], w3[0], k), lerp(w2[1], w3[1], k), lerp(w2[2], w3[2], k)]; parts.push([feather(a, [s * 0.15, -0.35 - k * 0.2, -1], 0.55 + k * 0.2, 0.08), k < 0.5 ? 'wing2' + L : 'wing3' + L]); }
      for (let i = 0; i < 6; i++) { const k = i / 5; const a = [lerp(SJ['wing1' + L][0], w2[0], k), lerp(SJ['wing1' + L][1], w2[1], k) + 0.03, lerp(SJ['wing1' + L][2], w2[2], k)]; parts.push([feather(a, [s * 0.2, -0.3, -1], 0.3, 0.07), 'wing1' + L]); } }
    rigidSkinned(ctx.B, parts, fm, ctx.model);
  },
  idle(P, t, st, ctx) {
    const br = Math.sin(t * 1.3), sw = Math.sin(t * 1.1); add(P, 'spine2', br * 0.015); add(P, 'neck2', 0.05 + (ctx.api.lookX ?? 0), Math.sin(t * 0.5) * 0.15 + (ctx.api.lookY ?? 0)); add(P, 'head', 0, Math.sin(t * 0.6) * 0.1);
    add(P, 'jaw', st.talk > 0 ? Math.abs(Math.sin(t * 15)) * 0.2 : 0); add(P, 'tail2', 0, sw * 0.4, 0.1); add(P, 'tail3', 0, sw * 0.3, 0.15); add(P, 'tail4', 0, sw * 0.3);
    const open = ctx.api.wingsOpen ?? 0; for (const [s, L] of [[1, '_L'], [-1, '_R']]) { add(P, 'wing1' + L, 0, 0.3 * s * open, (0.15 + open * 1.1 + Math.sin(t * 3) * 0.05 * open) * s); add(P, 'wing2' + L, 0, 0, 0.3 * open * s); }
    if (ctx.api.pose === 'lounge') { add(P, '_pos', 0, -0.38, 0); for (const L of ['_L', '_R']) { add(P, 'farm' + L, -1.25); add(P, 'fore' + L, 1.0); add(P, 'fpaw' + L, 0.3); add(P, 'thigh' + L, 0.9); add(P, 'shin' + L, -1.6); add(P, 'hock' + L, 0.8); } add(P, 'neck1', -0.15); }
  },
  death: (T, m, ctx) => fallSide(T, m, ctx),
};
export const createSphinx = (seed = 1) => { const a = createGeneric(SPHINX, seed); a.pose = 'lounge'; return a; };

// ================================================================== Prometheus' eagle
const EB = [['root', null, [0, 0, 0]], ['body', 'root', [0, 0.42, 0]], ['neck', 'body', [0, 0.6, 0.12]], ['head', 'neck', [0, 0.72, 0.16]], ['jaw', 'head', [0, 0.7, 0.24]], ['tail1', 'body', [0, 0.36, -0.2]]];
for (const [s, L] of [[1, '_L'], [-1, '_R']]) EB.push(['wing1' + L, 'body', [0.11 * s, 0.56, 0.04]], ['wing2' + L, 'wing1' + L, [0.38 * s, 0.6, -0.02]], ['wing3' + L, 'wing2' + L, [0.68 * s, 0.6, -0.06]], ['thigh' + L, 'body', [0.07 * s, 0.32, 0.02]], ['foot' + L, 'thigh' + L, [0.07 * s, 0.06, 0.05]]);
const EJ = Object.fromEntries(EB.map(([n, , p]) => [n, p]));
const EEYE = makeEye([0.043, 0.757, 0.203], [0.72, 0.05, 0.69], 0.1, 0.0115, 0.0095, {});
const EC = { brown: hex('#5a3a22'), brownD: hex('#3a2416'), brownL: hex('#7a5232'), white: hex('#e8e2d4'), whiteS: hex('#b8b0a0'), yellow: hex('#e0a82c'), talon: hex('#1a1612') };
function eaglePaint(c, o) {
  const t = c.tag; o.ro = 0.85;
  if (t === 'eeye') { paintEye(c, o, EEYE, { iris: hex('#d8a020'), irisL: hex('#f4d050'), rim: hex('#3a2a10'), pupil: 'round', pr: 0.3 }); return; }
  if (t === 'claw') { ramp(EC.talon, 0.44 + c.ny * 0.08, o.col); o.ro = 0.4; return; }
  if (t === 'beak' || t === 'scale') { const sc = t === 'scale' ? K.cells3(c.x / 0.012, c.y / 0.009, c.z / 0.012) : null; ramp(EC.yellow, 0.5 + c.ny * 0.08 + (sc && sc[1] - sc[0] < 0.1 ? -0.1 : 0) + (t === 'beak' ? c.q0 * 0.06 : 0), o.col); o.ro = 0.45; return; }
  const head = c.y > 0.655 && c.z > 0.05; const T = lock(c, head ? [0, -0.3, -1] : [0, -0.6, -0.8], head ? 0.008 : 0.016, 1.6);
  let col = head ? EC.white : t === 'prim' || t === 'tailf' ? EC.brownD : t === 'cov' ? EC.brownL : EC.brown;
  if (!head && T.u > 0.45) col = mixc(col, EC.brownL, 0.4, [0, 0, 0]); if (head && T.u > 0.5) col = mixc(col, EC.whiteS, 0.3, [0, 0, 0]);
  ramp(col, 0.48 + lockL(T, 1.4) + c.ny * 0.04, o.col);
}
let EAA = null;
function EA() { // the low-poly eagle: an upright perched body, the white head and hooked beak, fingered primaries, feathered trousers, yellow scaled feet
  if (EAA) return EAA;
  const M = new LowPoly(), A3 = V3.add, N3 = V3.nrm, S3 = V3.sub, W1 = (b) => [[b, 1]];
  const C = [[0, 0.3, -0.24], [0, 0.35, -0.14], [0, 0.43, -0.02], [0, 0.52, 0.07], [0, 0.6, 0.11], [0, 0.68, 0.13], [0, 0.735, 0.16], [0, 0.752, 0.2], [0, 0.748, 0.226]];
  const R = [[0.05, 0.04], [0.12, 0.1], [0.155, 0.15], [0.14, 0.13], [0.09, 0.085], [0.07, 0.07], [0.066, 0.066], [0.056, 0.055], [0.034, 0.03]];
  const B = lpBody(M, C, R, ['tail1', 'body', 'neck', 'head'], [[0, 0.28, -0.3], EJ.tail1, EJ.neck, EJ.head, [0, 0.72, 0.31]], { tag: 'plume', n: 8 });
  M.fan(B[0], [0, 0.28, -0.28], W1('tail1'), [0.5, 0], 'plume', C[1]); M.fan(B[B.length - 1], [0, 0.746, 0.232], W1('head'), [0.5, 40], 'beak', C[C.length - 2]);
  horn(M, [[0, 0.752, 0.222], [0, 0.757, 0.262], [0, 0.743, 0.297], [0, 0.72, 0.307], [0, 0.703, 0.298]], [0.024, 0.018, 0.011, 0.005, 0.002], W1('head'), 'beak', 4); // the hooked beak
  horn(M, [[0, 0.733, 0.222], [0, 0.727, 0.262], [0, 0.722, 0.283]], [0.017, 0.01, 0.003], W1('jaw'), 'beak', 4);
  for (const s of [1, -1]) { const e = (u, v) => { const p = EEYE.at(u, v, 0.0015); return [p[0] * s, p[1], p[2]]; }; const ring = []; for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; ring.push(M.v(e(Math.cos(a) * EEYE.len, Math.sin(a) * EEYE.hgt), W1('head'), [0.5, 41])); }
    M.fan(ring, e(0, 0), W1('head'), [0.5, 41], 'eeye', [0, 0.75, 0.18]); M.spike([0.036 * s, 0.771, 0.19], N3([0.45 * s, 0.15, 1]), 0.04, 0.014, W1('head'), 'plume', 3); } // the stern brow
  for (const r of B.slice(3, B.length - 3)) ruff(M, [r], [[0, [2, 4], 0.05, 0.035, 0.8, 0.45]], null, 'plume'); // hackles and breast feathers
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
    const w1 = EJ['wing1' + L], w2 = EJ['wing2' + L], w3 = EJ['wing3' + L], tip = [0.82 * s, 0.58, -0.08], F = (p) => [p[0] * s, p[1], p[2]];
    const Aw = lpBody(M, [F([0.06, 0.55, 0.05]), w1, w2, w3, tip], [0.05, 0.045, 0.035, 0.024, 0.01], ['wing1' + L, 'wing2' + L, 'wing3' + L], [w1, w2, w3, tip], { tag: 'wing', parent: 'body', sub: 2, n: 6 });
    M.fan(Aw[Aw.length - 1], A3(tip, N3(S3(tip, w3)), 0.02), W1('wing3' + L), [1, 0], 'wing', w3);
    for (let i = 0; i < 9; i++) { const k = i / 8; M.tuft(V3.lerp(w3, tip, k), N3([s * (0.3 + k), -0.1, -1 + k * 0.6]), 0.42 - Math.abs(k - 0.5) * 0.12, 0.05, 0.007, F([0, 0, 1]), W1('wing3' + L), 'prim', [k, 30]); } // the fingered primaries
    for (let i = 0; i < 9; i++) { const k = i / 8; M.tuft(V3.lerp(w1, w3, k), N3([s * 0.15, -0.15, -1]), 0.36, 0.065, 0.007, F([1, 0, 0]), W1(k < 0.5 ? 'wing2' + L : 'wing3' + L), 'sec', [k, 31]); }
    for (let i = 0; i < 8; i++) { const k = i / 7; M.tuft(A3(V3.lerp(w1, w3, k), [0, 0.015, 0.01]), N3([s * 0.12, -0.12, -1]), 0.19, 0.06, 0.007, F([1, 0, 0]), W1(k < 0.3 ? 'wing1' + L : k < 0.6 ? 'wing2' + L : 'wing3' + L), 'cov', [k, 32]); }
    const Lg = lpBody(M, [F([0.07, 0.42, 0.0]), EJ['thigh' + L], F([0.07, 0.22, 0.04]), F([0.07, 0.14, 0.05]), EJ['foot' + L]], [0.06, 0.055, 0.04, 0.02, 0.018], ['thigh' + L, 'foot' + L], [EJ['thigh' + L], EJ['foot' + L], F([0.07, 0.0, 0.05])],
      { tag: (k) => (k < 5 ? 'plume' : 'scale'), parent: 'body', sub: 2, n: 6 });
    M.fan(Lg[Lg.length - 1], A3(EJ['foot' + L], [0, -0.025, 0]), W1('foot' + L), [1, 0], 'scale', EJ['thigh' + L]);
    for (let i = 1; i < 5; i += 2) ruff(M, [Lg[i]], [[0, [2, 4], 0.05, 0.03, 1.5, 0.3]], null, 'plume'); // feathered trousers
    const ft = EJ['foot' + L]; for (const d of [[0.45, 0, 1], [0, 0, 1], [-0.45, 0, 1], [0, 0, -1]]) { const dd = N3(F(d)), b = A3(ft, [0, -0.03, 0]), l = d[2] < 0 ? 0.045 : 0.065; const tp = A3(b, dd, l);
      horn(M, [b, A3(b, dd, l * 0.5), tp], [0.012, 0.01, 0.008], W1('foot' + L), 'scale', 4); M.spike(tp, A3(dd, [0, -0.9, 0]), 0.035, 0.008, W1('foot' + L), 'claw', 4); } // talons
  }
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 0.9; M.tuft([0, 0.32, -0.22], N3([Math.sin(a) * 0.5, -0.4, -Math.cos(a)]), 0.34, 0.05, 0.007, [Math.cos(a), 0, Math.sin(a) * 0.5], W1('tail1'), 'tailf', [i / 6, 34]); }
  return (EAA = { ...lpAsset(M, EB.map((r) => r[0]), eaglePaint, { atlas: 512, wounds: 0, dens: { eeye: 8, beak: 1.4, prim: 0.9, sec: 0.9, cov: 0.9, tailf: 0.9 } }), wound: null });
}
const EAGLE = {
  id: 'eagle', bones: EB, height: 0.85, asset: EA, impact: 0.4, follow: { head: [20, 0.4], wing3_L: [12, 0.3], wing3_R: [12, 0.3] },
  clips: { attack: [[0, {}], [0.25, { _pos: [0, 0.3, -0.2], head: [-0.3, 0, 0], jaw: [0.4, 0, 0] }], [0.4, { _pos: [0, -0.1, 0.4], body: [0.5, 0, 0], head: [0.5, 0, 0] }], [0.8, {}]], cast: [[0, {}], [0.3, { head: [-0.5, 0, 0], jaw: [0.5, 0, 0] }], [1, {}]] },
  idle(P, t, st, ctx) {
    const fly = ctx.api.pose === 'fly'; const fl = Math.sin(t * (fly ? 9 : 1.2));
    for (const [s, L] of [[1, '_L'], [-1, '_R']]) { if (fly) { add(P, 'wing1' + L, 0, 0, (0.1 + fl * 0.8) * s); add(P, 'wing2' + L, 0, 0, (-fl * 0.3) * s); } else { add(P, 'wing1' + L, 0, -0.9 * s, -0.35 * s); add(P, 'wing2' + L, 0, -1.6 * s, 0); add(P, 'wing3' + L, 0, -0.6 * s, 0); } }
    add(P, 'head', Math.sin(t * 0.7) * 0.1, Math.sin(t * 1.3) * 0.5 * (fly ? 0.2 : 1), 0); add(P, 'jaw', st.talk > 0 ? Math.abs(Math.sin(t * 14)) * 0.3 : 0); add(P, 'tail1', 0.1 + (fly ? fl * 0.1 : 0));
  },
};
export const createEagle = (seed = 1) => { const a = createGeneric(EAGLE, seed); a.pose = 'perch'; return a; };

// ================================================================== Schrodinger's cat (realistic low-poly: a grey mackerel tabby on the wolf's carnivore anatomy, a short muzzle, a broad round skull, the tail held up)
const CO = { Lb: 0.42, Hw: 0.26, W: 0.06, Ln: 0.08, Lh: 0.12, Hd: 0.04, tail: 4, tailDir: [0, 0.75, -0.6], tailLen: 0.36 };
const csm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const CT0 = [0, 0.695, -0.45];
const CATW = (p, part) => {
  let [x, y, z] = p;
  if (part === 'tail') { const vy = y - CT0[1], vz = z - CT0[2], ca = Math.cos(1.25), sa = Math.sin(1.25); y = CT0[1] + (vy * ca - vz * sa) * 1.2; z = CT0[2] + (vy * sa + vz * ca) * 1.2; x *= 0.6; } // carried up and back
  else if (part === 'head') { const m = csm(0.56, 0.7, z); x *= 1.2 - 0.2 * m; if (z > 0.56) { const yc = 0.82; y = yc + (y - yc) * (1 - 0.25 * m); z = 0.56 + (z - 0.56) * 0.3; } } // a broad round skull, a short muzzle
  if (part === 'trunk') { x *= 1.3; y = 0.64 + (y - 0.64) * 1.15; } // a fuller body
  y = y < 0.56 ? y * 0.68 : y - 0.179; // low on short legs
  return [x * 0.36, y * 0.36, z * 0.36 * 1.12];
};
const CD = (() => {
  const D = morphQuad(WOLF_DATA, CATW, { legK: (k) => (k === 0 ? 0.92 : 0.84) });
  D.claw = [0.0115 * 0.3, 0.0105 * 0.3]; D.clawL = 0.35; D.clawY = 0.6; D.legTol = 0.01;
  D.extras = (M) => canidHead(M, (p) => CATW(WOLF_DATA.HX(p), 'head'), { k: 0.36, cheek: 1.15, ear: { h: 0.1, w: 0.05, d: 0.02, mid: 0.5, midW: 0.85, up: [0.18, 1, 0.04] } });
  return D;
})();
const CB = quadBones(CO, CD.joints, 1, CD.tailEnd);
const CX = { grey: hex('#8a8690'), greyD: hex('#5c5864'), stripe: hex('#56525c'), white: hex('#d4d0ca'), cream: hex('#bab4aa'), nose: hex('#7e5c60'), lip: hex('#2a2226'), earIn: hex('#ae8a88') };
const CATP = { tooth: hex('#e6dece'), claw: hex('#d0c8bc'), pad: hex('#8a5c62'), lip: CX.lip, tongue: hex('#c07078'), gum: hex('#8a4a52') };
function catCoat(c, o) {
  const tag = c.tag; let col = CX.grey, L = 0.49 + (fh(c.f) - 0.5) * 0.035; o.ro = 0.9;
  if (paintParts(c, o, CATP)) return;
  if (tag === 'eye') { paintEye(c, o, CD.eye, { iris: hex('#7aa83a'), irisL: hex('#c8de70'), rim: CX.lip, pupil: 'slit' }); return; }
  if (tag === 'nose') { ramp(CX.nose, 0.5 + c.ny * 0.06, o.col); o.ro = 0.5; return; }
  const bar = Math.sin(c.z * 120 + Math.sin(c.y * 90 + c.x * 40) * 1.4) > 0.55; // mackerel bars
  if (tag === 'head' || tag === 'jaw') { const h = c.q0; col = tag === 'jaw' ? (h < 0.37 ? CX.lip : CX.white) : h > 0.62 || (c.q1 > 15 && h > 0.42) ? CX.white : h < 0.3 && Math.sin(c.x * 900) > 0.45 && c.q1 < 15.5 ? CX.stripe : CX.grey; } // the forehead 'M', a white muzzle
  else if (tag === 'fur') { const v = c.q0, s = c.q1; col = v > (s > 8.6 ? 0.62 : 0.84) ? CX.white : bar && v < 0.72 ? CX.stripe : v < 0.18 ? CX.greyD : CX.grey; }
  else if (tag === 'leg' || tag === 'paw') { const k = c.q0; col = k > 0.62 || tag === 'paw' ? CX.white : Math.sin(c.y * 260) > 0.7 && c.nz < 0.3 ? CX.stripe : CX.grey; }
  else if (tag === 'tail') col = c.q0 > 0.86 || Math.sin(c.q0 * 24) > 0.5 ? CX.stripe : CX.grey;
  else if (tag === 'ear') col = CX.greyD; else if (tag === 'earIn') col = CX.earIn;
  const T = lock(c, [0, -0.3, -1], 0.003, 2.4); L += lockL(T) + c.ny * 0.03; ramp(col, L, o.col);
}
let CAA = null;
const CA = () => CAA || (CAA = { ...lpAsset(buildQuad(CD), CB.map((b) => b[0]), catCoat, { atlas: 384, wounds: 0, dens: { eye: 6, nose: 1.6, ear: 1.3, earIn: 1.3, head: 1.4 } }), wound: null });
const CAT = {
  id: 'cat', bones: CB, height: 0.4, asset: CA, impact: 0.3, follow: { tail2: [6, 0.3], tail3: [5, 0.28], tail4: [4, 0.26] },
  clips: { cast: [[0, {}], [0.3, { neck2: [-0.4, 0, 0], head: [-0.3, 0, 0], jaw: [0.4, 0, 0] }], [1, {}]] },
  idle(P, t, st, ctx) { const sw = Math.sin(t * 2.2); add(P, 'tail2', 0, sw * 0.5); add(P, 'tail3', 0, sw * 0.4); add(P, 'tail4', 0, sw * 0.5); add(P, 'head', 0, Math.sin(t * 0.8) * 0.4); add(P, 'jaw', st.talk > 0 ? Math.abs(Math.sin(t * 12)) * 0.3 : 0);
    if (ctx.api.pose === 'sit') { add(P, '_pos', 0, -0.06, 0); add(P, 'pelvis', -0.6); for (const L of ['_L', '_R']) { add(P, 'thigh' + L, 0.9); add(P, 'shin' + L, -1.5); } } },
};
export const createCat = (seed = 1) => { const a = createGeneric(CAT, seed); a.pose = 'stand'; return a; };
export { THREE };
