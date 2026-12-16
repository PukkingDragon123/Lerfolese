// Chimera: a lion (1.15 m at the withers) with a she-goat rising from its back and a serpent for a tail. Lion head
// with a heavy auburn mane, fanged hinged jaw and a throat that glows with banked fire; a goat neck and head with
// curling ridged horns, beard and bar pupils; a six-bone scaled tail ending in a fanged snake head.
// Attack: all three strike together: the lion rears and lunges with fire in its maw, the goat butts, the snake whips
// over the back.
import { K, hex, cageAsset, createGeneric, curved, rigidSkinned, add, fallSide } from './kit.js';
import { quadCage, WOLF_DEF, sweep, PROF, eyePair, eyeMat, eyeGeo, ramp, lowN, mixq, sst, feather, FE, flow, v3, furDetail, clawParts, clawMat } from './wolf.js';

// The lion is the approved wolf cage re-proportioned (wolf.js quadCage): a longer, broader body with less tuck, a deep keel,
// a mane built from the neck loops (swollen, jagged, ending in a collar round the face), a broad skull, a short deep muzzle,
// small round-tipped ears, thick forearms and big paws. The goat's neck and head rise from the back (a long face, a bar-pupil
// eye, a beard, ridged horns curling back); the tail is the serpent, ending in its own head and hinged jaw.
export const lionTrunk = (maned = true) => WOLF_DEF.trunk.map(([A, B, W, jag = 0], i) => { // (the sphinx borrows it, maneless)
  A = [...A]; B = [...B]; let k = 1.18; const mane = !maned ? 0 : [0, 0, 0, 0, 0, 0, 0, 0, 0, 1.08, 1.3, 1.62, 1.86, 1.96, 1.82][i];
  if (i === 3) B[1] = 0.54; if (i === 4) B[1] = 0.53; if (i === 5) B[1] = 0.5; // a lion's deep, untucked belly
  if (mane) { k *= mane; const g = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.02, 0.04, 0.07, 0.08, 0.075][i]; A[1] += g; B[1] -= g * 0.85; jag = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.03, 0.08, 0.2, 0.24, 0.26, 0.3][i]; }
  if (i >= 15 && i <= 17) k = 1.2; // the broad skull
  if (i >= 18) { const sz = (z) => (z > 0.787 ? 0.787 + (z - 0.787) * 0.6 : z); A[0] = sz(A[0]); B[0] = sz(B[0]); B[1] -= 0.012; A[1] += 0.004; k = 1.32; } // a short, deep, blunt muzzle
  return [A, B, W.map((w) => w * k), maned ? jag : 0];
});
const LT = lionTrunk(true);
const LJAW = WOLF_DEF.jaw.rows.map(([A, B, W]) => { const sz = (z) => (z > 0.787 ? 0.787 + (z - 0.787) * 0.6 : z); return [[sz(A[0]), A[1]], [sz(B[0]), B[1] - 0.01], W.map((w) => w * 1.32)]; });
export const legT = (rows, kx, kw, paw, kd) => rows.map(([A, B, cx, W, w], i) => { const p = i >= rows.length - 4 ? paw : 1; const toe = i >= rows.length - 2 ? 0.03 : 0; const m = (A[0] + B[0]) / 2, d = i < 2 ? 1 : kd * (i >= rows.length - 4 ? 1.1 : 1); return [[m + (A[0] - m) * d + toe, A[1]], [m + (B[0] - m) * d, B[1]], cx * kx, W.map((x) => x * kw * p), w]; });
export const lionWarp = ([x, y, z]) => [x * 1.3, (y < 0.6 ? y * 0.85 : y - 0.09) * 1.3, (z < 0.43 ? z * 1.1 : z + 0.043) * 1.3]; // shorter, heavier legs
const DY = -0.117, dy = (p) => [p[0], p[1] + DY, p[2]];
// the serpent tail (final space): [z, y, r] from the rump back and up
const STAIL = [[-0.64, 0.885, 0.078], [-0.78, 0.91, 0.074], [-0.93, 0.96, 0.068], [-1.07, 1.03, 0.062], [-1.19, 1.13, 0.057], [-1.28, 1.26, 0.052], [-1.33, 1.4, 0.047], [-1.34, 1.52, 0.043], [-1.32, 1.6, 0.04]];
const TE = [0, 1.64, -1.3]; const SH = v3.norm([0, 0.25, 1]); // the serpent's head looks forward over the lion's back
const LI = quadCage({
  ...WOLF_DEF, warp: lionWarp, HK: 1.32, trunk: LT, jaw: { rows: LJAW, chin: [0, 0.876, 0.855] }, nose: [0, 0.925, 0.872],
  fore: legT(WOLF_DEF.fore, 1.17, 1.72, 1.4, 1.36), hind: legT(WOLF_DEF.hind, 1.15, 1.45, 1.4, 1.25), legMix: { fr: 0.12, fk: 0.45, hr: 0.14, hk: 0.6 }, chainHw: [0.08, 0.05],
  tailBones: [['tail1', 'pelvis', [0, 0.885, -0.66]], ['tail2', 'tail1', [0, 0.94, -0.88]], ['tail3', 'tail2', [0, 1.03, -1.07]], ['tail4', 'tail3', [0, 1.15, -1.2]], ['tail5', 'tail4', [0, 1.3, -1.29]], ['tail6', 'tail5', [0, 1.46, -1.33]]],
  tail: { rows: STAIL, tip: TE, bones: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'], n: 8, flute: 1, twist: 0, squash: 1 },
  ears: { o: [0.068, 0.99, 0.665], up: [0.7, 1, -0.2], fw: [0.4, 0, 1], base: WOLF_DEF.ears.base.map(([a, f]) => [a * 1.15, f * 1.1]), H: [[0, 1.05, 1], [0.02, 1.0, 0.92], [0.036, 0.8, 0.72], [0.046, 0.48, 0.42]], tip: 0.053, depth: 0.012 },
  eyes: { from: [0, 0.985, 0.76], dir: [1, 0.06, 0.62], n: [0.62, 0.12, 0.78], up: [0, 0.36, -1], size: [0.0165, 0.0105] },
  claws: { lat: [-0.03, -0.01, 0.01, 0.03], y: 0.02, sink: 0.006 },
});
const BONES = LI.BONES;
BONES.push(['gneck1', 'spine2', [0, 0.98, 0.09]], ['gneck2', 'gneck1', [0, 1.22, 0.155]], ['ghead', 'gneck2', [0, 1.4, 0.22]], ['gjaw', 'ghead', [0, 1.37, 0.29]], ['shead', 'tail6', TE], ['sjaw', 'shead', v3.add(TE, [0, -0.02, 0.02])]);
const GOAT = [[0, 0.86, 0.06, 0.13, 0.12], [0, 0.98, 0.09, 0.115, 0.105], [0, 1.1, 0.12, 0.095, 0.088], [0, 1.2, 0.15, 0.08, 0.075], [0, 1.3, 0.18, 0.068, 0.066], // [x, y, z, w, h]: a stout neck out of the back,
  [0, 1.41, 0.22, 0.06, 0.066], [0, 1.42, 0.28, 0.058, 0.062], [0, 1.398, 0.34, 0.045, 0.05], [0, 1.372, 0.4, 0.036, 0.04], [0, 1.347, 0.45, 0.03, 0.032]]; // then the long goat face
let GEYES = [], SEYES = [];
const goatW = (p) => (p[1] < 1.08 ? [['gneck1', sst(0.86, 1.02, p[1])], ['spine2', 1 - sst(0.86, 1.02, p[1])]] : p[1] < 1.22 ? [['gneck1', 1]] : p[2] < 0.205 ? [['gneck2', 1]] : [['ghead', 1]]);
function build(C) {
  LI.build(C);
  sweep(C, GOAT.map(([x, y, z, w, h], i) => ({ p: [x, y, z], w, h, up: i < 5 ? [0, 0.2, -1] : [0, 1, 0.3] })), { prof: PROF.keel, b: goatW, start: null, end: [0, 1.33, 0.48] });
  sweep(C, [{ p: [0, 1.366, 0.3], w: 0.04, h: 0.022 }, { p: [0, 1.348, 0.38], w: 0.031, h: 0.018 }, { p: [0, 1.33, 0.435], w: 0.022, h: 0.013 }], { prof: PROF.hex, b: 'gjaw', end: [0, 1.324, 0.46] });
  sweep(C, [{ p: [0, 1.335, 0.35], w: 0.022, h: 0.008 }, { p: [0, 1.28, 0.345], w: 0.019, h: 0.007 }], { side: [1, 0, 0], prof: PROF.hex, b: 'gjaw', end: [0, 1.22, 0.33] }); // the beard
  for (const s of [1, -1]) sweep(C, [{ p: [0.045 * s, 1.445, 0.24], w: 0.024, h: 0.009 }, { p: [0.1 * s, 1.435, 0.232], w: 0.026, h: 0.008 }], { up: [0, 1, 0.2], prof: PROF.hex, b: 'ghead', end: [0.15 * s, 1.42, 0.225] }); // goat ears
  GEYES = eyePair(C, { from: [0, 1.42, 0.29], dir: [1, 0.1, 0.25], n: [0.9, 0.15, 0.36], up: [0, 0.4, -1], size: [0.015, 0.01], sink: 0.001 });
  const at = (t, y = 0) => v3.add(TE, v3.mul(SH, t), [0, y, 0]); // the serpent's head and jaw
  sweep(C, [{ p: at(-0.04), w: 0.046, h: 0.044 }, { p: at(0.05, 0.01), w: 0.076, h: 0.048 }, { p: at(0.13, 0.008), w: 0.068, h: 0.04 }, { p: at(0.2, 0.002), w: 0.044, h: 0.029 }], { prof: PROF.keel, b: 'shead', end: at(0.24, -0.003) });
  sweep(C, [{ p: at(0.0, -0.03), w: 0.056, h: 0.018 }, { p: at(0.1, -0.032), w: 0.054, h: 0.016 }, { p: at(0.18, -0.026), w: 0.035, h: 0.012 }], { prof: PROF.hex, b: 'sjaw', end: at(0.22, -0.022) });
  SEYES = eyePair(C, { from: v3.add(at(0.08), [0, 0.016, 0]), dir: [1, 0.35, 0.3], n: [0.8, 0.45, 0.4], up: [0, 0.3, -1], size: [0.015, 0.01], sink: 0.001 });
}
const CC = { lion: hex('#b98c56'), back: hex('#9c703f'), pale: hex('#dcc296'), cream: hex('#ece0c6'), mane: hex('#5e3a20'), maneL: hex('#8a5a2e'), maneD: hex('#3e2414'), nose: hex('#6a3c34'), lip: hex('#231816'), pad: hex('#3a2a24'), ember: hex('#ff8a30'),
  goat: hex('#4c3e32'), goatD: hex('#2e241e'), goatL: hex('#7a6a58'), beard: hex('#5c5450'), snake: hex('#5c6c3a'), snakeD: hex('#384424'), snakeB: hex('#cdbd8a') };
const MF = { mane: flow([0, -0.6, -1]), body: flow([0, -0.3, -1]) };
function paint(c0, o) {
  const b = c0.b; let col = CC.lion, L = 0.5 + c0.ny * 0.04 + (lowN(c0, 8) - 0.5) * 0.05; o.ro = 0.9; const n1 = lowN(c0, 5) - 0.5;
  if (b[0] === 'g') { // the goat
    col = mixq(CC.goat, CC.goatD, sst(0.4, 0.85, c0.ny + n1 * 0.4), 2); if (c0.ny < -0.4 && c0.y < 1.33) col = CC.goatL;
    if (b === 'gjaw' && c0.y < 1.315) col = CC.beard; if (b === 'ghead' && c0.z > 0.41) col = CC.goatL; // pale muzzle
    for (const e of GEYES) if (Math.hypot(c0.x - e.c[0], c0.y - e.c[1], c0.z - e.c[2]) < 0.02) col = CC.goatD;
    ramp(col, L, o.col); return;
  }
  if (b.startsWith('tail') || b === 'shead' || b === 'sjaw') { // the serpent
    const top = c0.ny + n1 * 0.3; col = top < -0.3 ? CC.snakeB : mixq(CC.snake, CC.snakeD, sst(0.2, 0.7, top), 2); o.ro = 0.45;
    if (top < -0.3 && ((Math.hypot(c0.y, c0.z) * 30) % 1) < 0.14) L -= 0.07; // ventral scutes
    if (b === 'sjaw' && c0.ny > 0.5) col = hex('#7a2028'); for (const e of SEYES) if (Math.hypot(c0.x - e.c[0], c0.y - e.c[1], c0.z - e.c[2]) < 0.016) col = CC.snakeD;
    if (b === 'tail1' && c0.z > -0.7) col = mixq(col, CC.lion, 0.5, 2);
    ramp(col, L, o.col); return;
  }
  const g = LI.GROUP[b] || 'body'; let c = LI.unW(c0); if (g === 'head' || g === 'jaw' || g === 'ear') c = LI.hxi(c); const side = c.x >= 0 ? 1 : -1, inner = -c.nx * side;
  const maneZ = g === 'neck' || (g === 'head' && c.z < 0.668) || (g === 'body' && c.z > 0.36 && c.ny < 0.7 && c.y > 0.5);
  if (maneZ) { const m = feather(c.z - (g === 'body' ? 0.4 : 0) + n1 * 0.04 + (c.ny < -0.3 ? 0.06 : 0), g === 'body' ? 0 : -9, 0.05, c, MF.mane, 0.03); if (m >= 0 || g !== 'body') { col = mixq(CC.maneL, CC.mane, sst(0.0, 0.5, (c.ny + 0.5) * 0.5 + n1 * 0.5 + (c.z < 0.55 ? 0.3 : 0)), 2); if (c.z < 0.5 && c.ny > 0.3) col = CC.maneD; if (FE.part) L -= 0.08; ramp(col, L, o.col); return; } }
  if (g === 'body' || (g === 'leg' && c.y > 0.5 && inner < 0.3)) { const belly = -c.ny + n1 * 0.3; col = belly > 0.45 ? CC.pale : mixq(CC.lion, CC.back, sst(0.45, 0.85, c.ny + n1 * 0.4), 2); }
  else if (g === 'head') {
    if (c.z > 0.86 && c.y > 0.9) { ramp(CC.nose, 0.42 + c.ny * 0.1, o.col); o.ro = 0.4; return; } // the nose leather
    if (c.z > 0.7 && c.ny < -0.55 && Math.abs(c.x) < 0.02) { ramp(CC.ember, 0.6, o.col); o.em = [150, 50, 10]; return; } // banked fire in the throat
    let eyeD = 9; for (const e of LI.EYES) eyeD = Math.min(eyeD, Math.hypot(c.x - e.ca[0], (c.y - e.ca[1]) * 1.2, c.z - e.ca[2])); if (eyeD < 0.014) { ramp(CC.lip, 0.4, o.col); return; }
    if (c.z > 0.74 && c.y < 0.905) col = c.y < 0.885 ? CC.lip : CC.cream; // black lip line, white upper lips
    else if (c.z > 0.785 && c.ny < 0.5) col = CC.pale; // the muzzle
    else if (eyeD < 0.022 && c.y < LI.EYES[0].ca[1]) col = CC.pale; // pale under the eyes
    else col = mixq(CC.lion, CC.back, sst(0.5, 0.9, c.ny + n1 * 0.3), 2);
  } else if (g === 'jaw') { col = c.ny > 0.5 && Math.abs(c.x) < 0.02 ? CC.ember : c.y > 0.88 ? CC.lip : CC.cream; if (col === CC.ember) o.em = [130, 44, 8]; }
  else if (g === 'ear') { const E = LI.EARS.find((e) => e.s === side); const fwd = c.nx * E.fw[0] + c.ny * E.fw[1] + c.nz * E.fw[2]; col = fwd > 0.3 ? CC.pale : CC.maneD; }
  else if (g === 'leg' || g === 'paw') { col = inner > 0.3 || c.nz < -0.4 ? CC.pale : CC.lion; if (g === 'paw' && c.y < 0.06 && c.ny < -0.5) col = CC.pad; }
  ramp(col, L, o.col);
}
const A = () => cageAsset('chimera', { bones: BONES, build, paint, detail: furDetail(LI.GROUP, { size: 0.027, dirt: 0.2, k: { neck: 1.3 }, skip: (c, g) => g === 'jaw' || g === 'head' || g === 'ear' || g === 'tail' || /^(g|sh|sj)/.test(c.b) }), atlas: 1024, maxChart: 0.03, woundScale: 1.2, woundOk: (p, b) => ['pelvis', 'spine1', 'spine2', 'spine3', 'thigh_L', 'thigh_R', 'farm_L', 'farm_R'].includes(b) && p[1] > 0.4 });

const CLIPS = {
  attack: [[0, {}],
    [0.32, { _pos: [0, 0.02, -0.18], pelvis: [0.08, 0, 0], spine2: [-0.06, 0, 0], neck1: [-0.35, 0, 0], neck2: [-0.2, 0, 0], head: [-0.3, 0, 0], jaw: [0.55, 0, 0], gneck1: [-0.4, 0, 0], ghead: [-0.3, 0, 0], tail2: [0.35, 0, 0], tail3: [0.35, 0, 0], tail4: [0.3, 0, 0], tail5: [0.2, 0, 0], sjaw: [0.6, 0, 0], farm_L: [0.3, 0, 0], farm_R: [0.3, 0, 0], thigh_L: [-0.3, 0, 0], thigh_R: [-0.3, 0, 0], shin_L: [0.35, 0, 0], shin_R: [0.35, 0, 0] }],
    [0.45, { _pos: [0, -0.04, 0.38], pelvis: [-0.05, 0, 0], spine2: [0.06, 0, 0], neck1: [0.3, 0, 0], neck2: [0.15, 0, 0], head: [0.15, 0, 0], jaw: [0.85, 0, 0], gneck1: [0.5, 0, 0], ghead: [0.4, 0, 0], tail2: [-0.6, 0, 0], tail3: [-0.6, 0, 0], tail4: [-0.55, 0, 0], tail5: [-0.4, 0, 0], tail6: [-0.3, 0, 0], sjaw: [0.7, 0, 0], farm_L: [-0.6, 0, 0], farm_R: [-0.4, 0, 0], thigh_L: [0.3, 0, 0], thigh_R: [0.3, 0, 0] }],
    [0.62, { _pos: [0, -0.04, 0.32], neck1: [0.35, 0, 0], head: [0.2, 0.15, 0.1], jaw: [0.7, 0, 0], gneck1: [0.35, 0, 0], tail3: [-0.4, 0, 0], tail4: [-0.4, 0, 0], sjaw: [0.2, 0, 0], farm_L: [-0.3, 0, 0] }], [1.0, {}]],
  cast: [[0, {}], [0.35, { neck1: [-0.45, 0, 0], neck2: [-0.25, 0, 0], head: [-0.4, 0, 0], jaw: [0.8, 0, 0], gneck1: [-0.4, 0.2, 0], ghead: [-0.4, 0, 0], gjaw: [0.4, 0, 0], tail4: [-0.4, 0, 0], sjaw: [0.6, 0, 0] }], [0.9, { neck1: [-0.35, 0, 0], head: [-0.3, 0.2, 0], jaw: [0.7, 0, 0], gjaw: [0.3, 0, 0] }], [1.3, {}]],
  hurt: [[0, {}], [0.1, { _pos: [0, 0.03, -0.18], spine2: [-0.1, 0.12, 0.06], neck1: [-0.3, 0.3, 0], head: [-0.3, 0.4, 0.2], jaw: [0.5, 0, 0], gneck1: [-0.3, -0.3, 0], ghead: [-0.3, 0, 0], tail3: [0.4, 0.3, 0], thigh_L: [-0.3, 0, 0] }], [0.32, { head: [0.1, -0.1, 0] }], [0.65, {}]],
  die: [[0, {}], [0.18, { neck1: [-0.35, 0.3, 0], head: [-0.4, 0.3, 0.2], jaw: [0.7, 0, 0], gneck1: [-0.4, 0, 0], tail3: [0.3, 0, 0] }],
    [0.5, { farm_L: [0.5, 0, 0.2], farm_R: [0.5, 0, -0.2], thigh_L: [-0.6, 0, 0.3], thigh_R: [-0.6, 0, -0.3], neck1: [0.2, 0, 0], head: [0.3, 0, 0], gneck1: [0.4, 0.3, 0.3], ghead: [0.3, 0, 0], jaw: [0.5, 0, 0] }],
    [0.85, { farm_L: [-0.3, 0, 0.3], farm_R: [0.3, 0, -0.3], thigh_L: [-0.3, 0, 0.3], thigh_R: [0.3, 0, -0.3], neck1: [-0.2, 0.4, 0], head: [0.1, 0.3, 0.3], jaw: [0.6, 0, 0], gneck1: [0.6, 0.5, 0.4], ghead: [0.4, 0, 0], tail2: [0.4, 0.3, 0], tail3: [0.4, 0.3, 0], tail4: [0.3, 0.3, 0] }]],
};
const SPEC = {
  id: 'chimera', bones: BONES, height: 1.9, asset: A, clips: CLIPS, impact: 0.45, lungeK: 0.06,
  follow: { neck2: [24, 0.5], head: [20, 0.42], jaw: [16, 0.3], gneck2: [16, 0.4], ghead: [14, 0.38], tail2: [9, 0.3], tail3: [8, 0.28], tail4: [7, 0.26], tail5: [6.5, 0.25], tail6: [6, 0.25], shead: [7, 0.3] },
  props(ctx) {
    const ivory = K.uvMat('chim-fang', 16, 32, (u, v, o) => K.tone(hex('#f2e8d0'), K.band(0.62 + Math.cos(u * 6.28) * 0.2 - v * 0.15, 3), o.col));
    const horn = K.uvMat('chim-horn', 32, 64, (u, v, o) => { K.tone(hex('#6a5a4a'), K.band(0.5 + Math.cos(u * 6.28) * 0.22 + (Math.sin(v * 60) > 0.5 ? -0.14 : 0.04), 4), o.col); });
    const hx = LI.place, k = LI.HK * 1.3, f = [];
    for (const s of [-1, 1]) f.push([curved(hx([0.024 * s, 0.9, 0.85]), [0.05 * s, -1, 0.06], 0.026 * k, 0.006 * k, [0, 0, -0.003], 3, 4), 'head'], [curved(hx([0.019 * s, 0.886, 0.845]), [0.05 * s, 1, 0.05], 0.02 * k, 0.005 * k, [0, 0, 0.002], 3, 4), 'jaw']);
    const at = (t, y = 0) => v3.add(TE, v3.mul(SH, t), [0, y, 0]); for (const s of [-1, 1]) f.push([curved(v3.add(at(0.17, -0.016), [0.019 * s, 0, 0]), [0, -1, -0.25], 0.04, 0.008, [0, 0, 0], 3, 4), 'shead']);
    rigidSkinned(ctx.B, f, ctx.own(ivory), ctx.model);
    const hp = []; for (const s of [-1, 1]) { const l = new K.Loft(24, 10).set(K.curve([[0.03 * s, 1.46, 0.24], [0.06 * s, 1.56, 0.19], [0.09 * s, 1.59, 0.07], [0.12 * s, 1.51, -0.01], [0.13 * s, 1.41, 0.03]]), (t) => 0.03 * (1 - t * 0.85) + 0.003); hp.push([l.geo, 'ghead']); }
    rigidSkinned(ctx.B, hp, ctx.own(horn), ctx.model);
    rigidSkinned(ctx.B, clawParts(LI, { len: 0.034, r: 0.0062, down: 0.7, hook: 0.55, outer: 0.02 }), ctx.own(clawMat('lion', [38, 30, 26], [198, 186, 160])), ctx.model);
    rigidSkinned(ctx.B, LI.EYES.map((e) => [eyeGeo(e, LI.HK), 'head']), ctx.own(eyeMat('chimera-lion', [[96, 58, 16], [214, 150, 54], [188, 124, 40]])), ctx.model);
    rigidSkinned(ctx.B, GEYES.map((e) => [eyeGeo(e), 'ghead']), ctx.own(eyeMat('chimera-goat', [[110, 84, 30], [212, 176, 84], [190, 150, 64]], 'bar')), ctx.model);
    rigidSkinned(ctx.B, SEYES.map((e) => [eyeGeo(e), 'shead']), ctx.own(eyeMat('chimera-snake', [[120, 104, 20], [214, 196, 70], [190, 170, 50]], 'slit')), ctx.model);
  },
  idle(P, t, st) {
    const br = Math.sin(t * 1.4), sw = Math.sin(t * 0.5);
    add(P, 'spine2', br * 0.015); add(P, 'neck1', 0.04, Math.sin(t * 0.4) * 0.12); add(P, 'head', 0.05, Math.sin(t * 0.4 + 0.4) * 0.12, Math.sin(t * 0.3) * 0.06); add(P, 'jaw', 0.06 + Math.max(0, br) * 0.06 + (st.talk > 0 ? Math.abs(Math.sin(t * 13)) * 0.4 : 0));
    add(P, 'gneck1', 0.1 + Math.sin(t * 0.9) * 0.08, Math.sin(t * 0.6 + 1) * 0.2); add(P, 'ghead', 0.15, Math.sin(t * 1.1) * 0.25, 0); add(P, 'gjaw', Math.max(0, Math.sin(t * 0.8) - 0.8) * 1.5);
    // the serpent tail curls up and forward over the back, swaying
    for (let i = 2; i <= 6; i++) add(P, 'tail' + i, -0.1 + Math.sin(t * 1.3 - i * 0.6) * 0.06, Math.sin(t * 0.9 - i * 0.5) * 0.12, 0); add(P, 'shead', 0.1, Math.sin(t * 1.7) * 0.3, 0); add(P, 'sjaw', Math.max(0, Math.sin(t * 1.1) - 0.85) * 3);
  },
  gait(P, g, a) { for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, Math.sin(g + ph) * 0.5 * a); },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.1, rot: 1.38, lift: 0.06, slide: 0.04, t0: 0.32, t1: 0.66 }),
};
export const createChimera = (seed) => createGeneric(SPEC, seed);
export const warmChimera = () => void A();
