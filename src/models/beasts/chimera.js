// Chimera: a lion (1.1 m at the withers) with a she-goat rising from its back and a serpent for a tail, in REALISTIC
// LOW-POLY (one faceted body per beast part, flat planes on real anatomy, small realistic eyes, a painted coat).
// The lion is the carnivore anatomy of the wolf warped to a lion's build (a long deep body, short thick neck, massive
// forelegs and paws) with its own felid head (broad skull, short muzzle, big nose pad, small rounded ears) and a heavy
// auburn mane of broad locks; the goat neck and head (bar pupils, ridged swept-back horns, beard) rise from the back;
// the tail is a scaled serpent ending in a fanged viper head.
// Attack: all three strike together: the lion rears and lunges, the goat butts, the snake whips over the back.
import { K, hex, quadRows, createGeneric, add, fallSide } from './kit.js';
import { WOLF_DATA, morphQuad, buildQuad, buildHead, chainTube, warpEye, jawPts, quadBones, lpAsset, paintParts, paintEye, eyeUV, makeEye, ear, horn, ruff, place, SERPENT_HEAD, serpentMouth,
  ramp, lock, tick, lockL, mixc, fh, V3 } from './wolf.js';

const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mirX = V3.mirX;
// ================================================================== THE LION (shared: chimera, the Thai singha and gajasiha)
/** wolf -> lion warp: broader, a long trunk, a short neck, a deeper chest; k = overall size */
const lionW = (k) => (p) => {
  let [x, y, z] = p; x *= 1.3;
  z = z > 0.34 ? 0.34 * 1.28 + (z - 0.34) * 0.92 : z * 1.28;
  if (y < 0.64 && y > 0.36 && p[2] > -0.25 && p[2] < 0.42) y -= 0.065 * sm(0.64, 0.5, y) * sm(-0.25, 0.05, p[2]); // the deep chest
  y = y < 0.56 ? y * 0.9 : y - 0.056; return [x * k, y * k, z * k];
};
// the felid muzzle: short and broad (applied to the authored head below)
const LHX = (p) => (p[2] > 1.06 ? [p[0] * (1 + 0.22 * sm(1.06, 1.16, p[2])), p[1] - 0.012 * sm(1.1, 1.2, p[2]), 1.06 + (p[2] - 1.06) * 0.7] : p);
const LEYE = makeEye([0.085, 1.085, 1.0], [0.58, 0.05, 0.81], 0.08, 0.016, 0.0088, { UB: [-0.023, 0.02, 0.006], LB: [-0.025, -0.016, 0.002], LF: [0.022, -0.015, 0], UF: [0.02, 0.02, 0.006] });
// the felid head (k = 1.42 frame): occiput to nose 0.42 m, a broad skull, a short broad muzzle, the big nose pad
const LHEAD = {
  head: [[[0, 1.18, 0.85], [0.08, 1.17, 0.855], [0.13, 1.13, 0.86], [0.155, 1.06, 0.865], [0.15, 0.98, 0.87], [0.12, 0.9, 0.875], [0, 0.86, 0.885]],
    [[0, 1.19, 0.965], [0.075, 1.18, 0.966], LEYE.UB, LEYE.LB, [0.152, 0.99, 0.972], [0.122, 0.91, 0.976], [0, 0.885, 0.982]],
    [[0, 1.16, 1.022], [0.058, 1.155, 1.022], LEYE.UF, LEYE.LF, [0.13, 0.99, 1.04], [0.105, 0.915, 1.048], [0, 0.895, 1.054]],
    [[0, 1.125, 1.095], [0.05, 1.12, 1.097], [0.08, 1.09, 1.1], [0.1, 1.04, 1.103], [0.105, 0.98, 1.106], [0.09, 0.925, 1.108], [0, 0.905, 1.11]],
    [[0, 1.09, 1.155], [0.045, 1.085, 1.157], [0.072, 1.06, 1.16], [0.088, 1.02, 1.163], [0.09, 0.97, 1.166], [0.078, 0.93, 1.168], [0, 0.915, 1.17]],
    [[0, 1.065, 1.205], [0.04, 1.06, 1.207], [0.065, 1.04, 1.21], [0.08, 1.005, 1.214], [0.082, 0.965, 1.217], [0.07, 0.935, 1.219], [0, 0.925, 1.221]],
    [[0, 1.05, 1.24], [0.032, 1.045, 1.243], [0.05, 1.028, 1.247], [0.06, 0.998, 1.25], [0.062, 0.965, 1.252], [0.052, 0.942, 1.253], [0, 0.935, 1.254]],
    [[0, 1.035, 1.258], [0.026, 1.03, 1.26], [0.04, 1.015, 1.263], [0.045, 0.995, 1.265], [0.044, 0.97, 1.266], [0.036, 0.95, 1.266], [0, 0.944, 1.266]]],
  eye: LEYE, eyeK: 1, mouthK: 2, noseTip: [0, 0.99, 1.272],
  jaw: [[0.96, 0.885, [0.108, 0.9], [0.11, 0.85], 0.82], [1.03, 0.889, [0.094, 0.906], [0.092, 0.858], 0.834], [1.1, 0.894, [0.08, 0.912], [0.076, 0.868], 0.848],
    [1.16, 0.9, [0.066, 0.916], [0.061, 0.878], 0.858], [1.21, 0.905, [0.05, 0.92], [0.046, 0.888], 0.869], [1.245, 0.907, [0.035, 0.918], [0.03, 0.895], 0.877]],
  jawBack: [0, 0.86, 0.95], chin: [0, 0.9, 1.258],
};
/** the lion's tables at size k (1.42 = a 1.07 m lion), with options: head (false = no felid head), mane, tail ('lion' | false) */
export function lionDesc({ k = 1, head = true, mane = true, tail = 'lion', legK = 1 } = {}) {
  const f = k / 1.42, W = lionW(1.42 * f); const L = (p) => p.map((x) => x * f); // the head tables are authored at the 1.42 frame
  const D = morphQuad(WOLF_DATA, W, { legK: (i, leg) => (leg === 'fore' ? (i === 0 ? 1.25 : i < 4 ? 1.45 : i > 6 ? 1.6 : 1.4) : i === 0 ? 1.2 : i < 4 ? 1.32 : i > 7 ? 1.55 : 1.3) * legK });
  if (head) { D.head = LHEAD.head.map((r) => r.map((p) => L(LHX(p)))); D.jaw = jawPts(LHEAD).map((r) => r.map((p) => L(LHX(p))));
    D.eye = makeEye(L(LEYE.E), [0.58, 0.05, 0.81], 0.08, 0.016 * f, 0.0088 * f, { UB: [-0.023 * f, 0.02 * f, 0.006 * f], LB: [-0.025 * f, -0.016 * f, 0.002 * f], LF: [0.022 * f, -0.015 * f, 0], UF: [0.02 * f, 0.02 * f, 0.006 * f] });
    D.head[1][2] = D.eye.UB; D.head[1][3] = D.eye.LB; D.head[2][2] = D.eye.UF; D.head[2][3] = D.eye.LF;
    D.eyeK = 1; D.mouthK = 2; D.noseTip = L(LHX(LHEAD.noseTip)); D.jawBack = L(LHEAD.jawBack); D.chin = L(LHX(LHEAD.chin));
    Object.assign(D.joints, { head: L([0, 1.1, 0.88]), jaw: L([0, 0.9, 0.95]), ear_L: L([0.11, 1.165, 0.9]) }); }
  D.claw = [0.0115 * 1.9 * f, 0.0105 * 1.9 * f]; D.clawL = 1.5 * f; D.clawY = 1.6 * f; D.legTol = 0.03 * f;
  if (tail === 'lion') { // a long thin tail hanging in an arc, the black tuft at its end
    const T = [[0, 0.93, -0.8], [0, 0.88, -0.9], [0, 0.76, -1.0], [0, 0.6, -1.065], [0, 0.44, -1.09], [0, 0.3, -1.075], [0, 0.2, -1.04]];
    D.tail = T.map((p, i) => [L(p), (i === 0 ? 0.05 : i === 6 ? 0.045 : 0.032 - i * 0.002) * f]); D.tailTip = L([0, 0.12, -1.0]); D.tailEnd = L([0, 0.13, -1.01]); D.tailN = 4;
    for (const [n, p] of [['tail1', [0, 0.92, -0.82]], ['tail2', [0, 0.8, -0.98]], ['tail3', [0, 0.56, -1.07]], ['tail4', [0, 0.33, -1.08]]]) D.joints[n] = L(p);
  } else { D.tail = null; }
  D.extras = (M, ctx) => {
    if (head) for (const s of [1, -1]) {
      const X = (p) => LHX(s > 0 ? p : mirX(p)); const up = [['head', 1]], lo = [['jaw', 1]];
      ear(M, (p) => L(s > 0 ? p : mirX(p)), 'ear' + (s > 0 ? '_L' : '_R'), { base: [0.105, 1.158, 0.895], up: [0.5, 1, -0.15], fwd: [0.15, 0.05, 1], h: 0.075, w: 0.046, d: 0.018, mid: 0.62, midW: 1.02, tipW: 0.6 });
      M.spike(L(X([0.04, 0.925, 1.2])), [0, -1, 0.1], 0.05 * f, 0.009 * f, up, 'tooth', 4, [0, 0, 1]); M.spike(L(X([0.034, 0.905, 1.215])), [0, 1, -0.05], 0.04 * f, 0.008 * f, lo, 'tooth', 4, [0, 0, 1]); // canines
      for (const z of [1.08, 1.13]) M.spike(L(X([0.075, 0.92, z])), [0, -1, 0], 0.016 * f, 0.007 * f, up, 'tooth', 3, [0, 0, 1]);
      for (const [y, z] of [[0.96, 1.2], [0.975, 1.19], [0.99, 1.18]]) M.tuft(L(X([0.075, y, z])), (s > 0 ? (d) => d : mirX)([0.9, -0.15 + (y - 0.975) * 6, 0.4]), 0.03 * f, 0.004 * f, 0.001 * f, [0, 1, 0], up, 'whisker', [0, 0]); // whisker bristles
    }
    if (mane && head) { // the mane: heavy broad locks round the face, down the neck and onto the chest
      const H = ctx.H; ruff(M, H, [[0, [0, 1, 2, 3, 4, 5, 6], 0.21 * f, 0.1 * f, 0.6, 0.8], [1, [0, 1, 4, 5], 0.17 * f, 0.09 * f, 0.5, 0.85]], null, 'mane');
      ruff(M, ctx.BN, [[14, [0, 1, 2, 3, 4, 5, 6, 7, 8], 0.24 * f, 0.11 * f, 0.7, 0.6], [13, [0, 1, 2, 3, 4, 5, 6, 7, 8], 0.26 * f, 0.115 * f, 0.8, 0.5], [12, [0, 1, 2, 3, 4, 5, 6, 7, 8], 0.24 * f, 0.11 * f, 0.9, 0.45], [11, [5, 6, 7, 8], 0.22 * f, 0.1 * f, 1.3, 0.3], [10, [0, 1], 0.16 * f, 0.09 * f, 0.6, 0.45]], null, 'mane');
    }
  };
  D.f = f; return D;
}
const LC = { tawny: hex('#a07440'), tawnyD: hex('#7e5a32'), sand: hex('#b89466'), cream: hex('#c6ad84'), white: hex('#d2c3a4'), dark: hex('#2a2018'), nose: hex('#8a5848'), noseD: hex('#2e1c1a'),
  lip: hex('#211816'), mane: hex('#5a3a20'), maneL: hex('#7c5630'), maneD: hex('#352216'), earB: hex('#3a2c22'), earIn: hex('#b8a080'), spot: hex('#3e2e22') };
const LP = { tooth: hex('#e6dcc0'), claw: hex('#2a221c'), pad: hex('#3a2c28'), lip: LC.lip, tongue: hex('#a8586a'), gum: hex('#5a2a30') };
const LF = { body: [0, -0.3, -1], neck: [0, -0.7, -0.7], head: [0, 0.12, -1], leg: [0, -1, 0.06], tail: [0, -1, -0.2], ear: [0, 1, 0], mane: [0, -0.7, -0.7] };
const _l = [0, 0, 0];
/** the lion's coat painter for a lionDesc (pal overrides the colours: the Thai singha is gilded) */
export function lionCoat(D, pal = {}) {
  const C = { ...LC, ...pal }; const f = D.f;
  return (c, o) => {
    const tag = c.tag; let col = C.tawny, L = 0.49 + (fh(c.f) - 0.5) * 0.035; o.ro = 0.92;
    if (paintParts(c, o, { ...LP, ...(pal.parts || {}) })) return;
    if (tag === 'eye') { paintEye(c, o, D.eye, { iris: hex('#b07a24'), irisL: hex('#d8a44a'), rim: C.lip, pr: 0.3 }); return; }
    if (tag === 'whisker') { ramp(C.white, 0.6, o.col); return; }
    const lowN = K.vnoise(c.x * 5 + 3.1, c.y * 5, c.z * 5) - 0.5;
    if (tag === 'nose' || (tag === 'head' && c.q1 >= 18 && c.q0 < 0.62)) { const NT = D.noseTip, ax = Math.abs(c.x); const dark = (c.y < NT[1] - 0.006 * f && ax > 0.012 * f && ax < 0.034 * f) || (ax < 0.0035 * f && c.y < NT[1]) || c.q0 > 0.52; ramp(dark ? C.noseD : C.nose, dark ? 0.4 : 0.5 + c.ny * 0.05, o.col); o.ro = 0.45; return; }
    if (tag === 'mane') { const T = lock(c, LF.mane, 0.02 * f, 3); col = T.g > 0.66 ? C.maneL : T.g < 0.2 ? C.maneD : C.mane; L += lockL(T, 2) + tick(T, 0.8) + (c.q0 < 0.3 ? 0.03 : 0); ramp(col, L, o.col); return; }
    if (tag === 'head' || tag === 'jaw') {
      const T = lock(c, LF.head, 0.006 * f, 2.4); L += lockL(T) + lowN * 0.03 + tick(T, 0.25);
      if (tag === 'jaw') col = c.q0 < 0.37 ? C.lip : C.white;
      else { const h = c.q0, s = c.q1; const [u, v] = eyeUV(c, D.eye); const er = Math.hypot(u, v);
        if (er < 1.3) { col = C.lip; L = 0.4; } else if (er < 1.9 && v < 0.4) col = C.white; // pale eye rings
        else if (s >= 15.6 && h > 0.5) { col = C.white; if (h > 0.58 && h < 0.82 && s < 18) { const g1 = (s - 15.6) * 4, g2 = (h - 0.58) * 26; if (Math.abs(g1 - Math.round(g1)) < 0.16 && Math.abs(g2 - Math.round(g2)) < 0.22) col = C.spot; } } // whisker pads
        else if (s > 14.2 && h < 0.2) col = C.tawnyD; else col = h > 0.6 ? C.sand : C.tawny;
        if (s >= 13.9 && h > 0.84 && h < 0.89) col = C.lip; }
    } else if (tag === 'fur') {
      const s = c.q1, h = c.q0; const T = lock(c, s > 8.6 ? LF.neck : LF.body, 0.016 * f, 2.6); const v = h + (T.h - 0.5) * 0.06 + lowN * 0.05;
      col = v < 0.14 ? C.tawnyD : v > (s > 6 ? 0.78 : 0.72) ? C.cream : v > 0.62 ? C.sand : C.tawny; L += lockL(T) + lowN * 0.04 + tick(T, 0.3);
    } else if (tag === 'leg' || tag === 'paw') { const T = lock(c, LF.leg, 0.01 * f, 2.4); col = -c.nx * (c.x < 0 ? -1 : 1) > 0.4 ? C.sand : c.q0 > 0.7 ? C.sand : C.tawny; L += lockL(T) + tick(T, 0.25); }
    else if (tag === 'tail') { const T = lock(c, LF.tail, 0.008 * f, 2.2); col = c.q0 > 0.8 ? C.dark : C.tawny; L += lockL(T, c.q0 > 0.8 ? 2 : 1) + tick(T, 0.4); }
    else if (tag === 'ear') col = c.q0 > 0.3 ? C.earB : C.tawny; else if (tag === 'earIn') { col = C.earIn; L += (c.q0 - 0.5) * 0.12 - (c.q0 < 0.4 ? 0.1 : 0); }
    L += c.ny * 0.03 - (c.ny < -0.55 ? 0.04 : 0); ramp(col, L, o.col);
  };
}

// ================================================================== the chimera: lion + goat + serpent
const O = { Lb: 1.3, Hw: 1.15, W: 0.24, Ln: 0.4, Lh: 0.55, Hd: 0.05, tail: 6, tailDir: [0, 0.45, -1], tailLen: 1.5 };
const LD = lionDesc({ k: 1.42, tail: false });
// the serpent tail: from the rump, back and up (the idle curls it over the back), the viper head at its end
const TJ = [[0, 0.99, -0.86], [0, 1.08, -1.08], [0, 1.18, -1.3], [0, 1.3, -1.5], [0, 1.43, -1.68], [0, 1.57, -1.83]], TE = [0, 1.7, -1.95];
TJ.forEach((p, i) => { LD.joints['tail' + (i + 1)] = p; });
// the goat: its neck rises from the lion's back over the shoulders, the head pitched forward-down
const GJ = { gneck1: [0, 1.1, 0.1], gneck2: [0, 1.3, 0.2], ghead: [0, 1.5, 0.32] }; const GX = place([0, 1.52, 0.34], 1.3, 0.85);
const GEYE = makeEye([0.05, 0.022, 0.07], [0.95, 0.15, 0.25], 0.1, 0.011, 0.0068, { UB: [-0.017, 0.015, 0.003], LB: [-0.019, -0.013], LF: [0.016, -0.012], UF: [0.014, 0.014, 0.003] });
const GOAT = {
  head: [[[0, 0.05, 0], [0.04, 0.048, 0.003], [0.06, 0.03, 0.006], [0.065, 0.0, 0.01], [0.06, -0.03, 0.015], [0.045, -0.06, 0.02], [0, -0.075, 0.025]],
    [[0, 0.056, 0.05], [0.036, 0.054, 0.052], GEYE.UB, GEYE.LB, [0.056, -0.03, 0.06], [0.041, -0.06, 0.064], [0, -0.07, 0.066]],
    [[0, 0.046, 0.09], [0.028, 0.044, 0.092], GEYE.UF, GEYE.LF, [0.045, -0.035, 0.1], [0.034, -0.058, 0.102], [0, -0.065, 0.104]],
    [[0, 0.025, 0.14], [0.022, 0.023, 0.141], [0.032, 0.012, 0.142], [0.036, -0.01, 0.144], [0.035, -0.033, 0.146], [0.027, -0.05, 0.147], [0, -0.056, 0.148]],
    [[0, 0.005, 0.19], [0.019, 0.003, 0.191], [0.027, -0.007, 0.192], [0.03, -0.025, 0.194], [0.029, -0.042, 0.196], [0.022, -0.054, 0.197], [0, -0.058, 0.198]],
    [[0, -0.012, 0.23], [0.016, -0.014, 0.231], [0.023, -0.022, 0.232], [0.025, -0.036, 0.234], [0.024, -0.049, 0.235], [0.018, -0.058, 0.236], [0, -0.061, 0.237]],
    [[0, -0.022, 0.248], [0.013, -0.024, 0.249], [0.018, -0.03, 0.25], [0.02, -0.04, 0.251], [0.019, -0.05, 0.252], [0.014, -0.057, 0.252], [0, -0.059, 0.252]]],
  eye: GEYE, eyeK: 1, mouthK: 2, noseTip: [0, -0.04, 0.256],
  jaw: [[0.04, -0.07, [0.038, -0.062], [0.038, -0.082], -0.092], [0.09, -0.066, [0.032, -0.06], [0.032, -0.077], -0.087], [0.14, -0.06, [0.027, -0.054], [0.026, -0.07], -0.08],
    [0.19, -0.061, [0.021, -0.056], [0.021, -0.067], -0.074], [0.235, -0.062, [0.016, -0.059], [0.015, -0.066], -0.07]],
  jawBack: [0, -0.082, 0.03], chin: [0, -0.066, 0.245],
};
const SX = place(TE, 0.2, -0.8, Math.PI); // the viper head continues the tail, looking back and up (the idle curls it over the back)
LD.extras = ((base) => (M, ctx) => {
  base(M, ctx);
  // the goat: neck tube from inside the back, the head zipped onto it, horns, ears, beard
  const gp = [[0, 1.0, 0.06], GJ.gneck1, [0, 1.2, 0.15], GJ.gneck2, [0, 1.41, 0.27], GX([0, 0.0, -0.03])];
  const neck = chainTube(M, gp, [[0.13, 0.1], [0.12, 0.095], [0.1, 0.085], [0.085, 0.078], [0.075, 0.07], [0.065, 0.068]], { names: ['gneck1', 'gneck2', 'ghead'], parent: 'spine2', bonePts: [GJ.gneck1, GJ.gneck2, GJ.ghead, GX([0, 0, 0.2])], n: 8, tag: 'goat', q1: 0, up: [0, 0, 1] });
  const G = buildHead(M, GOAT, { X: GX, head: 'ghead', jaw: 'gjaw', tg: (t) => 'g' + t, w0: [['ghead', 1]] }); const nk = neck[neck.length - 1]; nk.half = 5; M.zip(nk, G.H[0], 'goat');
  for (const s of [1, -1]) {
    const X = (p) => GX(s > 0 ? p : mirX(p)); const hw = [['ghead', 1]];
    horn(M, [[0.026, 0.045, 0.05], [0.034, 0.085, 0.03], [0.045, 0.115, -0.01], [0.06, 0.13, -0.07], [0.075, 0.12, -0.13], [0.088, 0.09, -0.17], [0.092, 0.055, -0.18]].map(X), [0.019, 0.018, 0.016, 0.013, 0.01, 0.006, 0.001].map((r) => r * 1.35), hw, 'horn', 6);
    ear(M, X, 'ghead', { base: [0.055, 0.03, 0.02], up: [1, -0.2, -0.35], fwd: [0, 1, 0.1], h: 0.085, w: 0.024, d: 0.01, mid: 0.55, midW: 0.9, tipW: 0.2, wB: hw, tagIn: 'gearIn', tag: 'goat' });
  }
  for (const [x, l] of [[0, 0.09], [0.012, 0.075], [-0.012, 0.075]]) M.tuft(GX([x, -0.085, 0.16]), [0, -0.75, -0.45], l * 1.35, 0.016, 0.006, [1, 0, 0], [['gjaw', 1]], 'beard', [0.5, 0]);
  // the serpent: a scaled tube from the rump, the viper head zipped on, fangs
  const tp = [[0, 0.93, -0.78], ...TJ, SX([0, 0, -0.02])];
  const T = chainTube(M, tp, [0.075, 0.07, 0.066, 0.062, 0.057, 0.052, 0.047, 0.044], { names: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'], parent: 'pelvis', bonePts: [...TJ, TE], n: 8, tag: 'snake', q1: 0, up: [0, 1, 0] });
  const SH = buildHead(M, SERPENT_HEAD, { X: SX, head: 'shead', jaw: 'sjaw', tg: (t) => 's' + t, w0: [['shead', 1]] }); const tl = T[T.length - 1]; tl.half = 5; M.zip(tl, SH.H[0], 'snake');
  serpentMouth(M, SX, 0.2, 'shead', 'sjaw', 'tooth');
})(LD.extras);
const BONES = quadBones(O, LD.joints, 1, TE);
for (const r of BONES) if (r[0] === 'tail1') r[1] = 'pelvis';
BONES.push(['gneck1', 'spine2', GJ.gneck1], ['gneck2', 'gneck1', GJ.gneck2], ['ghead', 'gneck2', GJ.ghead], ['gjaw', 'ghead', GX([0, -0.07, 0.04])], ['shead', 'tail6', TE], ['sjaw', 'shead', SX([0, -0.1, 0.05])]);
const GC = { goat: hex('#6a5a48'), goatD: hex('#4a3e32'), goatL: hex('#8a7a64'), beard: hex('#57504a'), horn: hex('#6e604c'), nose: hex('#2e2624'), lip: hex('#1e1816') };
const SC = { back: hex('#3e4a26'), side: hex('#5a6a36'), band: hex('#2a3018'), belly: hex('#bba86e'), head: hex('#4a5a2e'), lip: hex('#1a1c10') };
const lionPaint = lionCoat(LD); const GEYEW = warpEye(GEYE, GX), SEYEW = warpEye(SERPENT_HEAD.eye, SX);
function coat(c, o) {
  const t = c.tag;
  if (t === 'horn') { ramp(GC.horn, 0.5 + c.ny * 0.06 + (Math.sin(c.q0 * 70) > 0.4 ? -0.08 : 0.02) + c.q0 * 0.12, o.col); o.ro = 0.5; return; }
  if (t === 'beard') { const T = lock(c, [0, -1, 0], 0.006, 3); ramp(GC.beard, 0.47 + lockL(T, 2) + tick(T, 0.8), o.col); return; }
  if (t === 'goat' || t === 'ghead' || t === 'gjaw' || t === 'gearIn' || t === 'gnose' || t === 'gmouth' || t === 'gtongue' || t === 'geye') {
    if (t === 'geye') { paintEye(c, o, GEYEW, { iris: hex('#b48a34'), irisL: hex('#d4ac58'), rim: GC.lip, pupil: 'bar' }); return; }
    if (t === 'gmouth' || t === 'gtongue') { c.tag = t.slice(1); paintParts(c, o, { lip: GC.lip, tongue: hex('#8a4a50') }); return; }
    if (t === 'gnose') { ramp(GC.nose, 0.45 + c.ny * 0.08, o.col); return; }
    const T = lock(c, [0, -0.6, -0.8], 0.01, 2.6); let col = t === 'gearIn' ? hex('#8a7a66') : c.q0 > 0.7 ? GC.goatL : c.q0 < 0.2 ? GC.goatD : GC.goat;
    if (t === 'gjaw' && c.q0 < 0.37) col = GC.lip; ramp(col, 0.48 + lockL(T, 1.4) + tick(T, 0.7) + c.ny * 0.03, o.col); return;
  }
  if (t === 'snake' || t === 'shead' || t === 'sjaw' || t === 'snose' || t === 'seye' || t === 'smouth' || t === 'stongue') {
    if (t === 'seye') { paintEye(c, o, SEYEW, { iris: hex('#c8a030'), irisL: hex('#e8c860'), rim: SC.lip, pupil: 'slit' }); return; }
    if (t === 'smouth' || t === 'stongue') { c.tag = t.slice(1); paintParts(c, o, { lip: SC.lip, tongue: hex('#7a2a34'), gum: hex('#6a3038') }); return; }
    const sc = K.cells3(c.x / 0.022, c.y / 0.022, c.z / 0.022); const edge = sc[1] - sc[0] < 0.1; const v = t === 'snake' ? c.q0 : t === 'sjaw' ? 0.9 : c.q0 * 0.7;
    let col = v > 0.78 ? SC.belly : v < 0.3 ? SC.back : SC.side; if (t === 'snake' && v <= 0.78 && Math.floor(c.q1 * 2.2 + (v < 0.5 ? 0 : 0.5)) % 2 === 0 && v > 0.15) col = SC.band; // dark saddle bands
    if (t === 'snake' && v > 0.78 && (c.q1 * 9) % 1 < 0.16) col = mixc(SC.belly, SC.band, 0.5, _l);
    if (t === 'sjaw' && c.q0 < 0.37) col = SC.lip; ramp(col, 0.49 + (edge ? -0.08 : (sc[5] - 0.5) * 0.06) + c.ny * 0.04, o.col); o.ro = 0.55; return;
  }
  lionPaint(c, o);
}
let ASSET = null;
const A = () => ASSET || (ASSET = lpAsset(buildQuad(LD), BONES.map((b) => b[0]), coat, { atlas: 768, wl: 1.3, gap: 0.18, ok: (t) => t === 'fur' || t === 'leg' || t === 'mane' || t === 'snake' || t === 'goat',
  dens: { head: 1.6, nose: 1.6, mouth: 1.3, eye: 5, ear: 1.2, earIn: 1.2, ghead: 1.6, geye: 6, shead: 1.6, seye: 6, horn: 1.2, mane: 0.9, tooth: 1.2 } }));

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
  idle(P, t, st) {
    const br = Math.sin(t * 1.4), sw = Math.sin(t * 0.5);
    add(P, 'spine2', br * 0.015); add(P, 'neck1', 0.04, Math.sin(t * 0.4) * 0.12); add(P, 'head', 0.05, Math.sin(t * 0.4 + 0.4) * 0.12, Math.sin(t * 0.3) * 0.06); add(P, 'jaw', 0.06 + Math.max(0, br) * 0.06 + (st.talk > 0 ? Math.abs(Math.sin(t * 13)) * 0.4 : 0));
    add(P, 'gneck1', 0.1 + Math.sin(t * 0.9) * 0.08, Math.sin(t * 0.6 + 1) * 0.2); add(P, 'ghead', 0.15, Math.sin(t * 1.1) * 0.25, 0); add(P, 'gjaw', Math.max(0, Math.sin(t * 0.8) - 0.8) * 1.5);
    // the serpent tail curls up and forward over the back, swaying
    for (let i = 2; i <= 6; i++) add(P, 'tail' + i, -0.32 + Math.sin(t * 1.3 - i * 0.6) * 0.06, Math.sin(t * 0.9 - i * 0.5) * 0.12, 0); add(P, 'shead', 0.6, Math.sin(t * 1.7) * 0.3, 0); add(P, 'sjaw', Math.max(0, Math.sin(t * 1.1) - 0.85) * 3);
  },
  gait(P, g, a) { for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, Math.sin(g + ph) * 0.5 * a); },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.1, rot: 1.38, lift: 0.06, slide: 0.04, t0: 0.32, t1: 0.66 }),
};
export const createChimera = (seed) => createGeneric(SPEC, seed);
export const warmChimera = () => void A();
