// Event creatures on the beast pipeline: the Sphinx (a tawny lioness body, folded falcon wings, a woman's face under a
// striped nemes headdress), Prometheus' eagle (brown body, white head, hooked yellow beak, great feathered wings) and
// Schrodinger's cat (a small grey tabby that may or may not be there). Sculpted, skinned and cel-painted like the
// battle beasts; built lazily per event.
import { THREE, K, hex, quadRows, sculptQuad, asset, cageAsset, createGeneric, rigidSkinned, add, fallSide } from '../beasts/kit.js';
import { quadCage, WOLF_DEF, sweep, PROF, chainWeights, eyePair, eyeMat, eyeGeo, ramp, lowN, mixq, sst, v3, furDetail, clawParts, clawMat } from '../beasts/wolf.js';
import { lionTrunk, lionWarp, legT } from '../beasts/chimera.js';
// (the sphinx's head is now authored loops; the old sculpted human head is no longer imported)

const lerp = (a, b, t) => a + (b - a) * t;
const add3l = (a, d, l, dy) => { const n = Math.hypot(...d); return [a[0] + (d[0] / n) * l, a[1] + (d[1] / n) * l + dy * l, a[2] + (d[2] / n) * l]; };
const feather = (a, dir, len, w) => new K.Loft(10, 6).set(K.curve([a, add3l(a, dir, len * 0.5, -0.02), add3l(a, dir, len, -0.05)]), (t) => [w * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * 0.9 + 0.004, 0.006], { ref: (t, n) => n.set(0, 1, 0) }).geo;
const featherMat = (key, base, mid, tipC) => K.uvMat(key, 32, 128, (u, v, o) => {
  const shaft = Math.abs(u - 0.5) < 0.04; const barb = Math.sin(v * 70 + Math.abs(u - 0.5) * 30) > 0.8; const bar = Math.sin(v * 22) > 0.86;
  K.tone(v > 0.8 ? hex(tipC) : v > 0.5 ? hex(mid) : hex(base), K.band(0.52 + Math.cos(u * 6.28) * 0.2 + (shaft ? 0.25 : 0) + (barb ? -0.12 : 0) + (bar ? -0.1 : 0), 4), o.col);
});

// ================================================================== the Sphinx
// The chimera's lion cage (wolf.js quadCage under the lion warp), maneless, ending at the chest; a woman's neck rises from
// it into a planar stylised head (stacked faceted loops: a strong brow, recessed eyes, a straight nose ridge, a small
// chin) under a striped nemes: a cap over the crown, flaps behind the cheeks falling as lappets to the collar, and a queue
// down the back. A broad gold collar hides the join; folded falcon wings ride the back (covert panels + flight feathers).
const SL = quadCage({ ...WOLF_DEF, warp: lionWarp, HK: 1.32, trunk: lionTrunk(false).slice(0, 12), nose: [0, 0.76, 0.55], jaw: null, ears: null, eyes: null, claws: { lat: [-0.027, -0.009, 0.009, 0.027], y: 0.02, sink: 0.006 },
  fore: legT(WOLF_DEF.fore, 1.15, 1.55, 1.35, 1.3), hind: legT(WOLF_DEF.hind, 1.15, 1.35, 1.35, 1.22), legMix: { fr: 0.12, fk: 0.45, hr: 0.14, hk: 0.6 }, chainHw: [0.08, 0.05],
  tailBones: [['tail1', 'pelvis', [0, 0.86, -0.64]], ['tail2', 'tail1', [0, 0.72, -0.84]], ['tail3', 'tail2', [0, 0.42, -0.91]], ['tail4', 'tail3', [0, 0.25, -1.0]]],
  tail: { rows: [[-0.64, 0.86, 0.042], [-0.75, 0.8, 0.034], [-0.85, 0.66, 0.029], [-0.9, 0.5, 0.026], [-0.92, 0.36, 0.025], [-0.97, 0.27, 0.027], [-1.04, 0.24, 0.042], [-1.1, 0.26, 0.052], [-1.15, 0.3, 0.038]], tip: [0, 0.33, -1.17], bones: ['tail1', 'tail2', 'tail3', 'tail4'], n: 8, flute: 0.75, twist: 0.25 } });
const SH = [0, 1.33, 0.76]; // the head's centre
const SB = SL.BONES.map(([n, par, p]) => [n, par, { neck1: [0, 1.02, 0.66], neck2: [0, 1.12, 0.7], head: [0, 1.29, 0.75], jaw: [0, 1.25, 0.79] }[n] || p]);
for (const [s, L] of [[1, '_L'], [-1, '_R']]) SB.push(['wing1' + L, 'spine3', [0.2 * s, 1.0, 0.34]], ['wing2' + L, 'wing1' + L, [0.3 * s, 1.18, 0.0]], ['wing3' + L, 'wing2' + L, [0.32 * s, 1.24, -0.42]]);
const SJ = Object.fromEntries(SB.map(([n, , p]) => [n, p]));
const HR = [[-0.128, 0.034, 0.07, 0.012], [-0.106, 0.052, 0.088, 0.03], [-0.077, 0.064, 0.096, 0.05], [-0.043, 0.071, 0.1, 0.07], [-0.01, 0.078, 0.094, 0.085], [0.03, 0.08, 0.085, 0.095], [0.06, 0.081, 0.094, 0.1], [0.1, 0.078, 0.09, 0.1], [0.14, 0.068, 0.072, 0.088], [0.17, 0.045, 0.045, 0.06]]; // [y, half-width, front, back]
const hring = ([y, w, f, bk], d = 0) => { const pts = []; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, c = Math.cos(a); pts.push(v3.add(SH, [Math.sin(a) * (w + d), y, c >= 0 ? (f + d) * c ** 0.7 : -(bk + d) * (-c) ** 0.9])); } return pts; };
const sh = (p) => v3.add(SH, p);
const lp3 = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
let SEYE = [];
function sphinxBuild(C) {
  SL.build(C);
  sweep(C, [{ p: [0, 0.98, 0.62], w: 0.13, h: 0.1, b: 'spine3' }, { p: [0, 1.05, 0.67], w: 0.1, h: 0.085, b: [['neck1', 0.6], ['spine3', 0.4]] }, { p: [0, 1.12, 0.705], w: 0.064, h: 0.062, b: [['neck2', 0.6], ['neck1', 0.4]] }, { p: [0, 1.19, 0.725], w: 0.058, h: 0.058, b: 'neck2' }, { p: [0, 1.24, 0.74], w: 0.056, h: 0.057, b: [['head', 0.5], ['neck2', 0.5]] }], { side: [1, 0, 0], prof: PROF.oct, start: null, end: null }); // a woman's neck
  const jw = (y) => (y < -0.09 ? [['jaw', 0.5], ['head', 0.5]] : 'head');
  C.loft(HR.map((r) => ({ pts: hring(r), w: jw(r[0]), c: sh([0, r[0], 0.02]) })), { start: sh([0, -0.135, 0.045]), end: sh([0, 0.185, -0.005]) });
  sweep(C, [{ p: sh([0, 0.042, 0.09]), w: 0.01, h: 0.006 }, { p: sh([0, 0.0, 0.103]), w: 0.014, h: 0.012 }, { p: sh([0, -0.026, 0.108]), w: 0.018, h: 0.014 }], { up: [0, 0.3, 1], prof: [[0, 1], [1, -0.6], [-1, -0.6]], b: 'head', end: sh([0, -0.04, 0.1]) }); // the nose
  SEYE = eyePair(C, { from: sh([0.033, 0.028, 0.0]), dir: [0.12, 0, 1], n: [0.22, 0.04, 1], up: [1, 0, 0], size: [0.021, 0.0105], sink: 0.003 });
  // the nemes: cap, flaps and lappets, queue; the broad collar
  C.loft(HR.slice(6).map((r) => ({ pts: hring(r, 0.014), w: 'head', c: sh([0, r[0], 0]) })), { start: 'flat', end: sh([0, 0.2, -0.01]) });
  const nw = (p) => (p[1] - SH[1] > -0.13 ? 'head' : [['neck2', 0.7], ['neck1', 0.3]]);
  for (const s of [1, -1]) sweep(C, [[0.088, 0.065, -0.01, 0.055], [0.11, 0.0, -0.02, 0.07], [0.125, -0.07, -0.02, 0.075], [0.12, -0.14, 0.0, 0.05], [0.1, -0.22, 0.035, 0.035], [0.09, -0.29, 0.05, 0.035]].map(([x, y, z, w]) => { const p = sh([x * s, y, z]); return { p, w, h: 0.011, b: nw(p) }; }), { up: [s, 0, 0], prof: PROF.hex, end: sh([0.09 * s, -0.31, 0.052]) });
  sweep(C, [{ p: sh([0, 0.06, -0.1]), w: 0.065, h: 0.012, b: 'head' }, { p: sh([0, -0.1, -0.12]), w: 0.06, h: 0.012, b: 'head' }, { p: sh([0, -0.22, -0.1]), w: 0.045, h: 0.011, b: [['neck2', 0.7], ['head', 0.3]] }], { up: [0, 0, -1], prof: PROF.hex, end: sh([0, -0.28, -0.09]) });
  sweep(C, [{ p: [0, 1.02, 0.675], w: 0.175, h: 0.145 }, { p: [0, 1.085, 0.695], w: 0.115, h: 0.098 }], { side: [1, 0, 0], prof: PROF.oct, b: [['neck1', 0.6], ['spine3', 0.4]], start: 'flat', end: 'flat' });
  // folded wings: a covert panel along the arm (the flight feathers are props)
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) { const W = (n, d) => v3.add(SJ[n + L], d); sweep(C, [{ p: W('wing1', [0, -0.03, 0]), w: 0.06, h: 0.022, b: 'wing1' + L }, { p: W('wing2', [0, -0.05, 0]), w: 0.085, h: 0.024, b: [['wing2' + L, 0.6], ['wing1' + L, 0.4]] }, { p: W('wing3', [0, -0.05, 0]), w: 0.07, h: 0.02, b: 'wing3' + L }], { up: [s, 0.25, 0], prof: PROF.hex, end: [0.32 * s, 1.2, -0.6] });
    const blade = [[-1, 0], [0, 1], [1, 0], [0, -1]]; const fe = (r, d, l, w, b) => sweep(C, [{ p: r, w: w * 0.4, h: 0.005 }, { p: v3.add(r, v3.mul(d, l * 0.2)), w: w * 0.9, h: 0.007 }, { p: v3.add(r, v3.mul(d, l * 0.62)), w, h: 0.006 }, { p: v3.add(r, v3.mul(d, l * 0.9)), w: w * 0.7, h: 0.005 }], { up: [s, 0.3, 0], prof: blade, b, end: v3.add(r, v3.mul(d, l)) });
    for (let i = 0; i < 9; i++) { const k = i / 8; fe(v3.add(lp3(SJ['wing2' + L], SJ['wing3' + L], k), [0, -0.04, 0]), v3.norm([s * 0.12, -0.32 - k * 0.2, -1]), 0.5 + k * 0.2, 0.055, k < 0.5 ? 'wing2' + L : 'wing3' + L); }
    for (let i = 0; i < 5; i++) { const k = i / 4; fe(v3.add(lp3(SJ['wing1' + L], SJ['wing2' + L], k), [0, -0.02, 0]), v3.norm([s * 0.15, -0.3, -1]), 0.3, 0.05, 'wing1' + L); } }
}
const SX = { fur: hex('#c8913f'), back: hex('#a8742e'), belly: hex('#e0b878'), tuft: hex('#5a3418'), skin: hex('#d9a070'), skinD: hex('#b87e54'), lip: hex('#9a3a3a'), brow: hex('#2a1810'), blue: hex('#2a4a9a'), blueD: hex('#1c3270'), gold: hex('#e0b040'), goldD: hex('#a8781c'), wing: hex('#b8823a'), wingD: hex('#7a5226') };
function sphinxPaint(c0, o) {
  const b = c0.b, n1 = lowN(c0, 6) - 0.5; let L = 0.5 + c0.ny * 0.05 + (lowN(c0, 12) - 0.5) * 0.04, col = SX.fur; o.ro = 0.85;
  const r = v3.sub([c0.x, c0.y, c0.z], SH), ax = Math.abs(c0.x);
  if (b.startsWith('wing')) { const d = Math.hypot(c0.y - SJ[b][1], c0.z - SJ[b][2]); col = mixq(SX.wing, SX.wingD, sst(0.25, 0.45, d + n1 * 0.08), 2); if (d < 0.09) col = mixq(SX.wing, SX.fur, 0.5, 2); ramp(col, L, o.col); return; }
  const nemes = () => { const stripe = Math.sin(c0.y * 70) > 0.3; ramp(stripe ? SX.gold : mixq(SX.blue, SX.blueD, sst(0.2, -0.6, c0.ny), 2), L, o.col); if (stripe) { o.me = 0.6; o.ro = 0.4; } };
  if (b === 'head' || b === 'jaw' || b === 'neck2' || b === 'neck1') {
    if ((b === 'neck1' || b === 'spine3') && Math.hypot(c0.x, (c0.z - 0.685) * 0.8) > 0.09 && c0.y > 0.995 && c0.y < 1.1) { const ring = Math.floor(Math.hypot(c0.x, c0.z - 0.68) / 0.03) % 2; ramp(ring ? SX.gold : SX.blue, L + 0.04, o.col); if (ring) { o.me = 0.7; o.ro = 0.35; } return; } // the broad collar
    if (r[1] > 0.05 || r[2] < -0.095 || (ax > 0.083 && r[2] < 0.04) || (r[1] < -0.13 && ax > 0.066)) return nemes();
    if (r[1] > -0.13 || b !== 'neck1') { // the face and neck
      col = SX.skin; const eyeD = Math.min(...SEYE.map((e) => Math.hypot(c0.x - e.c[0], (c0.y - e.c[1]) * 1.6, c0.z - e.c[2])));
      if (Math.abs(r[1] + 0.088) < 0.009 && ax < 0.03 && c0.nz > 0.4) col = SX.lip; // the lips
      else if (r[1] > 0.038 && r[1] < 0.05 && ax > 0.012 && ax < 0.055 && c0.nz > 0.3) col = SX.brow; // the brows
      else if (eyeD < 0.024) col = SX.skinD; // the orbit shadow
      else if (c0.nz < 0.2 && r[1] < -0.1) col = SX.skinD;
      ramp(col, L, o.col); o.ro = 0.6; return;
    }
  }
  const g = SL.GROUP[b] || 'body';
  if (g === 'tail' && c0.y < 0.34) col = SX.tuft;
  else if (g === 'paw' && c0.y < 0.05 && c0.ny < -0.5) col = SX.tuft;
  else { const belly = -c0.ny + n1 * 0.3; col = belly > 0.45 ? SX.belly : mixq(SX.fur, SX.back, sst(0.5, 0.9, c0.ny + n1 * 0.4), 2); }
  ramp(col, L, o.col);
}
const SA = () => cageAsset('npc:sphinx', { bones: SB, build: sphinxBuild, paint: sphinxPaint, detail: furDetail(SL.GROUP, { size: 0.026, dirt: 0.18, skip: (c, g) => g === 'head' || g === 'neck' || g === 'jaw' || c.b === 'spine3' && c.y > 0.99 || c.b.startsWith('wing') }), atlas: 768, maxChart: 0.025, woundOk: () => false });
const SPHINX = {
  id: 'sphinx', bones: SB, height: 1.7, asset: SA, impact: 0.5, follow: { head: [16, 0.45], tail2: [7, 0.3], tail3: [6, 0.28], tail4: [5, 0.26] },
  clips: {
    laugh: [[0, {}], [0.2, { neck2: [-0.3, 0, 0], head: [-0.4, 0, 0], jaw: [0.35, 0, 0] }], [0.45, { neck2: [-0.15, 0, 0], head: [-0.2, 0, 0], jaw: [0.1, 0, 0] }], [0.7, { neck2: [-0.3, 0, 0], head: [-0.4, 0, 0], jaw: [0.35, 0, 0] }], [1.3, {}]],
    talk: [[0, {}], [0.3, { head: [0.1, -0.15, 0.05], jaw: [0.15, 0, 0] }], [1.0, { head: [-0.05, 0.1, -0.05] }], [1.4, {}]],
    attack: [[0, {}], [0.3, { _pos: [0, 0.1, -0.2], farm_L: [-1.2, 0, 0], fore_L: [-0.6, 0, 0], neck2: [-0.3, 0, 0] }], [0.45, { _pos: [0, 0, 0.3], farm_L: [-0.4, 0, 0], neck2: [0.2, 0, 0], jaw: [0.5, 0, 0] }], [0.9, {}]],
    cast: [[0, {}], [0.35, { wing1_L: [0, 0.4, 1.2], wing1_R: [0, -0.4, -1.2], wing2_L: [0, 0, 0.5], wing2_R: [0, 0, -0.5], neck2: [-0.25, 0, 0] }], [1.2, {}]],
  },
  props(ctx) {
    rigidSkinned(ctx.B, SEYE.map((e) => [eyeGeo(e), 'head']), ctx.own(eyeMat('sphinx', [[30, 80, 60], [80, 170, 130], [58, 138, 106]])), ctx.model);
    rigidSkinned(ctx.B, clawParts(SL, { len: 0.03, r: 0.0058, down: 0.7, hook: 0.5, outer: 0.02 }), ctx.own(clawMat('sphinx', [40, 30, 24], [204, 186, 150])), ctx.model);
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
// An authored cage like the Stymphalian bird: one tube from the tail coverts up the upright body and short neck into a heavy
// skull and a deep hooked beak (the lower mandible apart, on the jaw), a jutting brow shelf over each eye, feathered
// trousers to the ankle, bare scaled yellow feet, four toes with black hooked talons; each wing a covert panel on the arm
// with every flight feather a plane (broad secondaries and tertials, slotted 'finger' primaries); a white fan tail.
const EB = [['root', null, [0, 0, 0]], ['body', 'root', [0, 0.42, 0]], ['neck', 'body', [0, 0.6, 0.12]], ['head', 'neck', [0, 0.72, 0.16]], ['jaw', 'head', [0, 0.7, 0.24]], ['tail1', 'body', [0, 0.36, -0.2]]];
for (const [s, L] of [[1, '_L'], [-1, '_R']]) EB.push(['wing1' + L, 'body', [0.11 * s, 0.56, 0.04]], ['wing2' + L, 'wing1' + L, [0.38 * s, 0.6, -0.02]], ['wing3' + L, 'wing2' + L, [0.68 * s, 0.6, -0.06]], ['thigh' + L, 'body', [0.07 * s, 0.32, 0.02]], ['foot' + L, 'thigh' + L, [0.07 * s, 0.06, 0.05]]);
const EJ = Object.fromEntries(EB.map(([n, , p]) => [n, p]));
const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const EBODY = [[[0, 0.3, -0.19], 0.04, 0.03], [[0, 0.31, -0.14], 0.085, 0.07], [[0, 0.36, -0.07], 0.13, 0.11], [[0, 0.43, -0.01], 0.15, 0.13], [[0, 0.5, 0.04], 0.145, 0.13], [[0, 0.565, 0.08], 0.125, 0.11], [[0, 0.62, 0.11], 0.095, 0.09], [[0, 0.665, 0.125], 0.084, 0.082],
  [[0, 0.705, 0.15], 0.08, 0.074], [[0, 0.725, 0.19], 0.074, 0.066], [[0, 0.728, 0.225], 0.058, 0.054], [[0, 0.722, 0.253], 0.037, 0.046], [[0, 0.712, 0.282], 0.027, 0.038], [[0, 0.695, 0.304], 0.018, 0.027], [[0, 0.673, 0.314], 0.01, 0.015]];
const ELE = [[0.1, 0.57, 0.06], [0.24, 0.59, 0.03], [0.38, 0.6, 0.0], [0.53, 0.6, -0.02], [0.68, 0.6, -0.04], [0.8, 0.59, -0.06]];
const EF = []; // [root, dir, length, half-width, bone]
for (let i = 0; i < 6; i++) { const k = i / 5; EF.push([v3.add(lerp3(ELE[0], ELE[2], 0.1 + k * 0.85), [0, -0.003, -0.1]), v3.norm([0.03 + k * 0.05, -0.04, -1]), 0.2 + k * 0.05, 0.04, 'wing1']); }
for (let i = 0; i < 10; i++) { const k = i / 9; EF.push([v3.add(lerp3(ELE[2], ELE[4], k), [0, -0.004 - i * 0.001, -0.1 + k * 0.02]), v3.norm([0.06 + k * 0.1, -0.04, -1]), 0.3 - k * 0.02, 0.045, 'wing2']); }
for (let i = 0; i < 7; i++) { const k = i / 6; EF.push([v3.add(lerp3(ELE[4], ELE[5], k * 1.1), [0, -0.02 - i * 0.002, -0.04 + k * 0.03]), v3.norm([0.35 + k * 1.3, -0.04, -1 + k * 0.7]), 0.34 + Math.sin(k * 2.6) * 0.1, 0.034 - k * 0.004, 'wing3']); }
const ETF = []; for (let i = 0; i < 10; i++) { const a = (i / 9 - 0.5) * 1.0; ETF.push([[Math.sin(a) * 0.03, 0.3 + (i % 2) * 0.004, -0.18], v3.norm([Math.sin(a) * 0.45, -0.55, -1]), 0.3 - Math.abs(a) * 0.06, 0.042, 'tail1']); }
let EEYES = [];
const eBodyW = (() => { const cw = chainWeights(EJ, ['body', 'neck', 'head'], 0.05); return (p) => (p[2] < -0.12 && p[1] < 0.4 ? [['tail1', sst(-0.12, -0.18, p[2])], ['body', 1 - sst(-0.12, -0.18, p[2])]] : cw(p)); })();
function eagleBuild(C) {
  sweep(C, EBODY.map(([p, w, h]) => ({ p, w, h })), { side: [1, 0, 0], prof: PROF.oct, b: eBodyW, start: [0, 0.29, -0.21], end: [0, 0.652, 0.309] });
  sweep(C, [{ p: [0, 0.698, 0.232], w: 0.04, h: 0.013 }, { p: [0, 0.694, 0.262], w: 0.028, h: 0.011 }, { p: [0, 0.69, 0.285], w: 0.018, h: 0.008 }], { prof: PROF.hex, b: 'jaw', end: [0, 0.689, 0.298] });
  const blade = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const feather = (r, d, l, w, b, m) => { const R = m(r), D = m(d); sweep(C, [{ p: R, w: w * 0.35, h: 0.004 }, { p: v3.add(R, v3.mul(D, l * 0.18)), w: w * 0.9, h: 0.006 }, { p: v3.add(R, v3.mul(D, l * 0.6)), w, h: 0.005 }, { p: v3.add(R, v3.mul(D, l * 0.88)), w: w * 0.72, h: 0.004 }], { prof: blade, b, end: v3.add(R, v3.mul(D, l)) }); };
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
    const m = (p) => [p[0] * s, p[1], p[2]];
    sweep(C, [{ p: m([0.042, 0.748, 0.165]), w: 0.016, h: 0.008 }, { p: m([0.05, 0.752, 0.197]), w: 0.017, h: 0.008 }], { up: [0.3 * s, 1, 0], prof: PROF.hex, b: 'head', start: m([0.035, 0.744, 0.15]), end: m([0.04, 0.742, 0.224]) }); // the brow shelf
    const ws = [['body', 'wing1'], 'wing1', ['wing1', 'wing2'], 'wing2', ['wing2', 'wing3'], 'wing3'].map((x) => (Array.isArray(x) ? [[x[0] + (x[0] === 'body' ? '' : L), 0.5], [x[1] + L, 0.5]] : x + L));
    const air = [[-1, 0], [-0.55, 0.85], [0.3, 0.45], [1, 0], [0.3, -0.25], [-0.55, -0.55]].map(([a, b]) => [a, b * s]);
    sweep(C, ELE.map((le, i) => { const w = [0.1, 0.1, 0.095, 0.085, 0.07, 0.05][i]; return { p: m(v3.add(le, [0, 0, -w])), w, h: [0.03, 0.028, 0.025, 0.022, 0.018, 0.012][i], b: ws[i] }; }), { side: [0, 0, -1], prof: air, end: m([0.86, 0.585, -0.06]) });
    for (const [r, d, l, w, b] of EF) feather(r, d, l, w, b + L, m);
    const T = 'thigh' + L, F = 'foot' + L;
    sweep(C, [{ p: m([0.07, 0.38, 0.0]), w: 0.05, h: 0.055, b: T }, { p: m([0.075, 0.3, 0.02]), w: 0.05, h: 0.052, b: T }, { p: m([0.075, 0.22, 0.04]), w: 0.036, h: 0.038, b: T }, { p: m([0.072, 0.16, 0.05]), w: 0.025, h: 0.027, b: [[T, 0.5], [F, 0.5]] }, { p: m([0.071, 0.12, 0.05]), w: 0.016, h: 0.018, b: F }, { p: m([0.07, 0.06, 0.05]), w: 0.017, h: 0.018, b: F }], { side: [1, 0, 0], prof: PROF.oct }); // trousers, then the bare tarsus
    for (const [dx, dz, l] of [[-0.4, 1, 0.07], [0, 1, 0.08], [0.4, 1, 0.07], [0, -1, 0.05]]) { const d = v3.norm([dx * s, -0.15, dz]), o = m([0.07, 0.045, 0.05]); const tp = v3.add(o, v3.mul(d, l));
      sweep(C, [{ p: o, w: 0.012, h: 0.011 }, { p: v3.add(o, v3.mul(d, l * 0.5)), w: 0.011, h: 0.01 }, { p: tp, w: 0.009, h: 0.009 }, { p: v3.add(tp, v3.mul(d, 0.012), [0, 0.002, 0]), w: 0.006, h: 0.008 }], { up: [0, 1, 0], prof: PROF.hex, b: F, end: v3.add(tp, v3.mul(d, 0.03), [0, -0.03, 0]) }); } // toes and hooked talons
  }
  for (const [r, d, l, w, b] of ETF) feather(r, d, l, w, b, (p) => p);
  EEYES = eyePair(C, { from: [0, 0.728, 0.19], dir: [1, 0.05, 0.3], n: [0.85, 0.06, 0.52], up: [0, 0.4, -1], size: [0.013, 0.011], sink: 0.001 });
}
const EX = { body: hex('#5a3a22'), back: hex('#3e2716'), cov: hex('#6a4528'), covEdge: hex('#8a6038'), flight: hex('#2e1e12'), flightB: hex('#4a3020'), shaft: hex('#1a120a'), white: hex('#f2eee4'), whiteD: hex('#cfc8b8'), beak: hex('#e8b030'), beakD: hex('#b88018'), cere: hex('#f0cc60'), leg: hex('#e0b040'), legD: hex('#b88a2a'), talon: hex('#1a1410') };
function nearEF(c) { // the flight feather under a texel: [u 0..1 along, v 0..1 across] or null
  const s = c.x >= 0 ? 1 : -1, tail = c.b === 'tail1', p = [c.x * (tail ? 1 : s), c.y, c.z]; let best = null, bd = 1e9;
  for (const [r, d, l, w, b] of tail ? ETF : EF) { if (!tail && !c.b.startsWith(b)) continue; const q = v3.sub(p, r); const u = v3.dot(q, d) / l; if (u < -0.05 || u > 1.02) continue; const off = v3.sub(q, v3.mul(d, u * l)); const v = Math.hypot(off[0], off[2]) / w; if (Math.abs(off[1]) > 0.02 || v > 1.15) continue; const sc = v + Math.abs(off[1]) * 20; if (sc < bd) { bd = sc; best = [u, v]; } }
  return best;
}
function eaglePaint(c, o) {
  const b = c.b, n1 = lowN(c, 9) - 0.5; let col = EX.body, L = 0.5 + c.ny * 0.05 + n1 * 0.05; o.ro = 0.8;
  if (b.startsWith('wing') || (b === 'tail1' && c.z < -0.2)) {
    const f = nearEF(c);
    if (f) { const [u, v] = f; if (b === 'tail1') { col = v < 0.08 && u < 0.9 ? EX.whiteD : EX.white; } else { col = mixq(EX.flightB, EX.flight, sst(0.2, 0.45, u + n1 * 0.1), 2); if (v < 0.08 && u < 0.92) col = EX.shaft; } if (v >= 0.08) { if (v > 0.82) L += 0.125; if ((((u * 30 + v * 2.4) % 1) + 1) % 1 < 0.16) L -= 0.125; if (v > 0.5 && Math.abs(((u * 7 + n1 * 2) % 1) - 0.5) < 0.035) L -= 0.25; } } // raked barbs, a split vane
    else { col = c.nz > 0.35 || c.ny > 0.5 ? EX.covEdge : EX.cov; }
  } else if (b === 'jaw') { col = mixq(EX.beak, EX.beakD, sst(0.27, 0.29, c.z), 2); o.ro = 0.4; }
  else if (b === 'head' && c.z > 0.212) { col = c.z < 0.236 ? EX.cere : mixq(EX.beak, EX.beakD, sst(0.29, 0.31, c.z) + sst(0.69, 0.66, c.y) * 0.5, 2); o.ro = 0.4; if (c.z > 0.214 && c.z < 0.24 && Math.hypot(Math.abs(c.x) - 0.022, c.y - 0.733) < 0.006) col = EX.talon; } // cere and nostril, the hooked beak
  else if (b.startsWith('foot')) { if (c.y < 0.032) { col = EX.talon; o.ro = 0.35; } else { col = EX.leg; if (((c.y * 90) % 1) < 0.2 && c.y > 0.06) col = EX.legD; } }
  else if (b === 'head' || b === 'neck' || c.y > 0.635 + n1 * 0.03) { col = c.ny > 0.6 ? EX.white : mixq(EX.white, EX.whiteD, sst(0.0, -0.6, c.ny), 2); let ed = 9; for (const e of EEYES) ed = Math.min(ed, Math.hypot(c.x - e.c[0], c.y - e.c[1], c.z - e.c[2])); if (ed < 0.018) col = EX.whiteD; }
  else { col = c.ny > 0.4 + n1 * 0.3 || c.nz < -0.5 ? EX.back : EX.body; if (b.startsWith('thigh')) col = mixq(EX.body, EX.back, sst(0.3, 0.15, c.y), 2); }
  ramp(col, L, o.col);
}
const EA = () => cageAsset('npc:eagle', { bones: EB, build: eagleBuild, paint: eaglePaint, detail: furDetail({}, { size: 0.016, stretch: 1.5, w: 0.44, tip: 0.12, root: 0.2, minRo: 0.5, dirs: { body: [0, -0.5, -1] }, skip: (c) => /^(wing|foot|jaw|head)/.test(c.b) || c.b === 'tail1' && c.z < -0.2 }), atlas: 768, maxChart: 0.02, woundOk: () => false });
const EAGLE = {
  id: 'eagle', bones: EB, height: 0.85, asset: EA, impact: 0.4, follow: { head: [20, 0.4], wing3_L: [12, 0.3], wing3_R: [12, 0.3] },
  clips: { attack: [[0, {}], [0.25, { _pos: [0, 0.3, -0.2], head: [-0.3, 0, 0], jaw: [0.4, 0, 0] }], [0.4, { _pos: [0, -0.1, 0.4], body: [0.5, 0, 0], head: [0.5, 0, 0] }], [0.8, {}]], cast: [[0, {}], [0.3, { head: [-0.5, 0, 0], jaw: [0.5, 0, 0] }], [1, {}]] },
  props(ctx) { rigidSkinned(ctx.B, EEYES.map((e) => [eyeGeo(e), 'head']), ctx.own(eyeMat('eagle', [[150, 110, 20], [250, 204, 70], [230, 174, 44]])), ctx.model); },
  idle(P, t, st, ctx) {
    const fly = ctx.api.pose === 'fly'; const fl = Math.sin(t * (fly ? 9 : 1.2));
    for (const [s, L] of [[1, '_L'], [-1, '_R']]) { if (fly) { add(P, 'wing1' + L, 0, 0, (0.1 + fl * 0.8) * s); add(P, 'wing2' + L, 0, 0, (-fl * 0.3) * s); } else { add(P, 'wing1' + L, 0, -0.9 * s, -0.35 * s); add(P, 'wing2' + L, 0, -1.6 * s, 0); add(P, 'wing3' + L, 0, -0.6 * s, 0); } }
    add(P, 'head', Math.sin(t * 0.7) * 0.1, Math.sin(t * 1.3) * 0.5 * (fly ? 0.2 : 1), 0); add(P, 'jaw', st.talk > 0 ? Math.abs(Math.sin(t * 14)) * 0.3 : 0); add(P, 'tail1', 0.1 + (fly ? fl * 0.1 : 0));
  },
};
export const createEagle = (seed = 1) => { const a = createGeneric(EAGLE, seed); a.pose = 'perch'; return a; };

// ================================================================== Schrodinger's cat
const CO = { Lb: 0.42, Hw: 0.26, W: 0.06, Ln: 0.08, Lh: 0.12, Hd: 0.04, tail: 4, tailDir: [0, 0.75, -0.6], tailLen: 0.36 };
const CB = quadRows(CO); const CTAIL = CB.tailEnd; const CJ = Object.fromEntries(CB.map(([n, , p]) => [n, p]));
const tabby = (c, o) => { if (Math.sin(c.x * 26 + c.z * 9 + Math.sin(c.y * 30) * 2) > 0.55) K.tone(hex('#4a4650'), K.band(0.45 + c.ny * 0.15, 4), o.col); };
const CPAL = { fur: { s: 'fur', c: hex('#9a96a0'), belly: hex('#d8d4d0'), fs: 40, fn: tabby }, paw: { s: 'fur', c: hex('#e8e4e0'), fs: 40 }, nose: { s: 'skin', c: hex('#d88890') }, ear: { s: 'skin', c: hex('#c88890') }, eye: { s: 'eye', c: hex('#a0e040'), pupil: 'slit', glow: [120, 200, 60] }, default: { s: 'fur', c: hex('#9a96a0') } };
function catSculpt(S) {
  sculptQuad(S, CJ, CO, { bulk: 0.95, depth: 0.85, legR: 0.8, tags: { body: 'fur', paw: 'paw' } }); const h = CJ.head;
  S.limb(CJ.neck1, CJ.neck2, 0.055, 0.045, 'neck1', { k: 0.02, tag: 'fur' }); S.blob(h, [0.065, 0.058, 0.06], 'head', { k: 0.02, tag: 'fur', imp: 3 }); S.blob([h[0], h[1] - 0.015, h[2] + 0.045], [0.035, 0.028, 0.03], 'head', { k: 0.012, tag: 'paw', imp: 3 });
  S.blob([h[0], h[1] - 0.004, h[2] + 0.074], [0.009, 0.006, 0.006], 'head', { k: 0.003, tag: 'nose', imp: 4 });
  S.sym((s) => { S.blob([0.028 * s, h[1] + 0.012, h[2] + 0.052], [0.012, 0.01, 0.008], 'head', { k: 0.003, tag: 'eye', dir: [0.3 * s, 0, 1], imp: 4 }); S.limb([0.035 * s, h[1] + 0.04, h[2] - 0.005], [0.045 * s, h[1] + 0.09, h[2] - 0.01], 0.022, 0.003, 'head', { k: 0.006, tag: 'fur' }); S.blob([0.038 * s, h[1] + 0.055, h[2] + 0.004], [0.01, 0.022, 0.004], 'head', { k: 0.003, tag: 'ear', imp: 4 }); });
  const tp = ['tail1', 'tail2', 'tail3', 'tail4'].map((n) => CJ[n]); S.chain([...tp, CTAIL], [0.022, 0.02, 0.018, 0.016, 0.012], ['tail1', 'tail2', 'tail3', 'tail4'], { k: 0.01, tag: 'fur' });
}
const CA = () => asset('npc:cat', { bones: CB, sculpt: catSculpt, pal: CPAL, cell: 0.005, target: 6000, atlas: 384, maxChart: 0.02, wounds: 0 });
const CAT = {
  id: 'cat', bones: CB, height: 0.4, asset: CA, impact: 0.3, follow: { tail2: [6, 0.3], tail3: [5, 0.28], tail4: [4, 0.26] },
  clips: { cast: [[0, {}], [0.3, { neck2: [-0.4, 0, 0], head: [-0.3, 0, 0], jaw: [0.4, 0, 0] }], [1, {}]] },
  idle(P, t, st, ctx) { const sw = Math.sin(t * 2.2); add(P, 'tail2', 0, sw * 0.5); add(P, 'tail3', 0, sw * 0.4); add(P, 'tail4', 0, sw * 0.5); add(P, 'head', 0, Math.sin(t * 0.8) * 0.4); add(P, 'jaw', st.talk > 0 ? Math.abs(Math.sin(t * 12)) * 0.3 : 0);
    if (ctx.api.pose === 'sit') { add(P, '_pos', 0, -0.06, 0); add(P, 'pelvis', -0.6); for (const L of ['_L', '_R']) { add(P, 'thigh' + L, 0.9); add(P, 'shin' + L, -1.5); } } },
};
export const createCat = (seed = 1) => { const a = createGeneric(CAT, seed); a.pose = 'stand'; return a; };
export { THREE };
