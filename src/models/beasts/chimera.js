// Chimera: a lion (1.1 m at the withers) with a she-goat rising from its back and a serpent for a tail, in REALISTIC
// LOW-POLY (one faceted body per beast part, flat planes on real anatomy, small realistic eyes, a painted coat).
// The lion is the carnivore anatomy of the wolf warped to a lion's build (a long deep body, short thick neck, massive
// forelegs and paws) with its own felid head (broad skull, short muzzle, big nose pad, small rounded ears) and a heavy
// auburn mane of broad locks; the goat neck and head (bar pupils, ridged swept-back horns, beard) rise from the back;
// the tail is a scaled serpent ending in a fanged viper head.
// Attack: all three strike together: the lion rears and lunges, the goat butts, the snake whips over the back.
import { K, hex, quadRows, createGeneric, add, fallSide } from './kit.js';
import { WOLF_DATA, morphQuad, buildQuad, buildHead, chainTube, warpEye, jawPts, quadBones, lpAsset, paintParts, paintEye, eyeUV, makeEye, ear, horn, ruff, place, SERPENT_HEAD, serpentMouth,
  ramp, lock, tick, lockL, mixc, fh, V3, bridgeNeck, LowPoly, polyW } from './wolf.js';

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

// =====================================================================================================================
// THE THAI ANIMALS OF ACT II (realistic low-poly on the same pipeline, Thai temple flavour: gilt bands, tiered crowns,
// jewelled collars). THAI_ANIMALS[id](opts) -> { rows (topological [name, parent, rest point]), geo, mat, height, wound },
// the same object thai.js builds from a glb, with the glb's bone names and hierarchy (its SPECS clips drive them).
// =====================================================================================================================
const A3 = V3.add, N3 = V3.nrm, S3 = V3.sub;
const GOLD = hex('#c49a3c'), GOLDD = hex('#80602a'), RUBY = hex('#a3202c'), EMER = hex('#1f7a52');
/** gilt and jewels (true when handled): engraved flame scrolls in the gold */
function thaiParts(c, o) {
  const t = c.tag;
  if (t === 'gilt') { const e = Math.sin(c.q0 * 38 + Math.sin(c.q1 * 9) * 2.2) > 0.72; ramp(e ? GOLDD : GOLD, 0.52 + c.ny * 0.1 - (e ? 0.05 : 0) + (fh(c.f) - 0.5) * 0.05, o.col); o.me = 0.65; o.ro = 0.32; return true; }
  if (t === 'jewel' || t === 'gem') { ramp(t === 'gem' ? EMER : RUBY, 0.5 + c.ny * 0.14 + (c.nz > 0.6 ? 0.08 : 0), o.col); o.ro = 0.12; o.me = 0.1; return true; }
  return false;
}
/** a gilt band round a closed vertex ring (pushed out from its centre), with jewels hanging off it */
function bandRing(M, ring, { out = 0.012, r = 0.014, jewels = 0, jl = 0.03, from = 0, to = 1 } = {}) {
  const c = M.centre(ring), n = ring.length; const P = (v) => { const p = M.P[v]; return A3(p, N3(S3(p, c)), out); };
  const ids = []; for (let i = Math.round(from * n); i <= Math.round(to * n); i++) ids.push(ring[i % n]);
  const loop = ids.map(P); horn(M, loop, loop.map(() => r), (k) => M.W[ids[Math.min(k, ids.length - 1)]], 'gilt', 5);
  for (let j = 0; j < jewels; j++) { const k = Math.floor(((j + 0.5) / jewels) * (ids.length - 1)); const p = loop[k], d = N3(S3(p, c)); M.spike(A3(p, d, r * 0.5), N3(A3(d, [0, -1.2, 0])), jl, jl * 0.42, M.W[ids[k]], 'jewel', 4, [0, 0, 1]); }
}
/** the chada: a tiered gilt spire crown on base (height h, radius r), a ruby at its brow */
function chada(M, base, h, r, w, lean = 0.08) {
  const T = [0, 0.1, 0.18, 0.3, 0.38, 0.5, 0.58, 0.7, 0.78, 0.88, 1], R = [1, 1.06, 0.76, 0.82, 0.6, 0.66, 0.45, 0.5, 0.3, 0.17, 0];
  horn(M, T.map((t) => [base[0], base[1] + t * h, base[2] - t * h * lean]), R.map((k) => k * r), w, 'gilt', 8);
  M.spike([base[0], base[1] + h * 0.05, base[2] + r * 1.02], [0, 0.2, 1], r * 0.35, r * 0.28, w, 'jewel', 4, [0, 1, 0]);
}
const finish = (A, rows) => { A.geo.computeBoundingBox(); return { rows, geo: A.geo, mat: A.mat, wound: A.wound, height: A.geo.boundingBox.max.y }; };
const QO = { Lb: 1, Hw: 1, W: 0.2, Ln: 0.3, Lh: 0.4, tail: 4 };

// ---------------------------------------------------------------- SINGHA: the temple lion, cream and gold, a curled gilt mane, crown and collar
let SINGHA = null;
function singha() {
  if (SINGHA) return SINGHA;
  const D = lionDesc({ k: 1.63 }); const f = D.f; const base = D.extras;
  D.extras = (M, ctx) => {
    base(M, ctx); const H = ctx.H, top = M.P[H[1][0]];
    chada(M, [0, top[1] - 0.01 * f, top[2] - 0.01 * f], 0.3 * f, 0.07 * f, [['head', 1]]);
    bandRing(M, ctx.BN[8], { out: 0.012 * f, r: 0.024 * f, jewels: 11, jl: 0.05 * f, from: 0.25, to: 0.75 });
    for (const L of ctx.legs.fore.concat(ctx.legs.hind)) bandRing(M, L[L.length - 4], { out: 0.004, r: 0.011 * f });
  };
  const paint = lionCoat(D, { tawny: hex('#b89458'), tawnyD: hex('#8e6c3a'), sand: hex('#cdb07a'), cream: hex('#dcc79a'), white: hex('#e2d3ae'), mane: hex('#946c24'), maneL: hex('#c49a3c'), maneD: hex('#5e4218'), earB: hex('#8e6c3a') });
  const rows = quadBones(QO, D.joints, 1, D.tailEnd);
  return (SINGHA = finish(lpAsset(buildQuad(D), rows.map((b) => b[0]), (c, o) => { if (!thaiParts(c, o)) paint(c, o); }, { atlas: 768, wl: 1.4, gap: 0.2, ok: (t) => t === 'fur' || t === 'leg' || t === 'mane',
    dens: { head: 1.6, nose: 1.6, mouth: 1.3, eye: 5, ear: 1.2, earIn: 1.2, mane: 0.9, tooth: 1.2, gilt: 1.3, jewel: 1.5 } }), rows));
}

// ---------------------------------------------------------------- the elephant head (gajasiha, hasadiling): local frame, origin mid back of the skull, facing +z
const ELEYE = makeEye([0.215, 0.035, 0.22], [0.95, 0.05, 0.3], 0.05, 0.022, 0.012, { UB: [-0.03, 0.025, 0.006], LB: [-0.032, -0.02, 0.002], LF: [0.03, -0.018, 0], UF: [0.028, 0.024, 0.006] });
const ELEPHANT_HEAD = {
  head: [[[0, 0.2, 0], [0.14, 0.19, 0], [0.22, 0.1, 0], [0.24, -0.05, 0], [0.22, -0.2, 0], [0.14, -0.3, 0], [0, -0.32, 0]],
    [[0, 0.3, 0.15], [0.17, 0.285, 0.15], ELEYE.UB, ELEYE.LB, [0.25, -0.18, 0.16], [0.16, -0.3, 0.16], [0, -0.33, 0.16]],
    [[0, 0.31, 0.3], [0.12, 0.345, 0.3], ELEYE.UF, ELEYE.LF, [0.22, -0.17, 0.31], [0.13, -0.27, 0.32], [0, -0.29, 0.32]],
    [[0, 0.27, 0.42], [0.12, 0.28, 0.42], [0.17, 0.16, 0.43], [0.185, 0.02, 0.44], [0.165, -0.11, 0.45], [0.11, -0.19, 0.46], [0, -0.21, 0.46]],
    [[0, 0.17, 0.5], [0.09, 0.165, 0.5], [0.13, 0.08, 0.51], [0.14, -0.02, 0.52], [0.125, -0.1, 0.53], [0.085, -0.15, 0.53], [0, -0.165, 0.53]]],
  eye: ELEYE, eyeK: 1, mouthK: 2, noseTip: null,
  jaw: [[0.24, -0.29, [0.1, -0.28], [0.1, -0.33], -0.37], [0.32, -0.27, [0.085, -0.26], [0.08, -0.31], -0.35], [0.4, -0.245, [0.06, -0.235], [0.05, -0.28], -0.31], [0.46, -0.23, [0.035, -0.22], [0.025, -0.255], -0.275]],
  jawBack: [0, -0.34, 0.2], chin: [0, -0.25, 0.49],
};
/** the elephant's ears, tusks and trunk on a head placed with X (scale k); trunk = world polyline from the face down
 *  (bones trunk1..3), ears on ear_L / ear_R */
function elephantParts(M, H, X, k, trunk, { head = 'head', ears = ['ear_L', 'ear_R'] } = {}) {
  for (const s of [1, -1]) {
    const S = (p) => X(s > 0 ? p : mirX(p)), eb = ears[s > 0 ? 0 : 1];
    ear(M, S, eb, { base: [0.2, 0.15, 0.06], up: [0.35, -1, -0.3], fwd: [0.35, 0.05, 1], h: 0.5, w: 0.2, d: 0.03, mid: 0.48, midW: 1.15, tipW: 0.6, cup: 0.25, wB: [[head, 0.6], [eb, 0.4]], tag: 'eear', tagIn: 'eearIn' });
    horn(M, [[0.095, -0.12, 0.46], [0.11, -0.2, 0.56], [0.12, -0.27, 0.67], [0.12, -0.29, 0.78], [0.11, -0.26, 0.88]].map(S), [0.04, 0.036, 0.028, 0.016, 0].map((r) => r * k), [[head, 1]], 'tusk', 6);
  }
  const R = trunk.map((p, i) => { const t = i / (trunk.length - 1); return i === 0 ? [0.15 * k, 0.17 * k] : [(0.11 - 0.075 * t) * k, (0.11 - 0.075 * t) * k]; });
  const T = chainTube(M, trunk, R, { names: ['trunk1', 'trunk2', 'trunk3'], parent: head, bonePts: trunk.filter((_, i) => i % 2 === 0).slice(0, 4), n: 8, tag: 'trunk', q1: 0, up: [0, 0, 1] });
  T[0].half = 5; M.zip(H[H.length - 1], T[0], 'ehead');
  const tip = trunk[trunk.length - 1], pre = trunk[trunk.length - 2]; M.fan(T[T.length - 1], A3(tip, N3(S3(tip, pre)), 0.03 * k), [['trunk3', 1]], [0.5, trunk.length], 'trunk', pre);
  return T;
}
const EC = { hide: hex('#615954'), hideD: hex('#463f3c'), hideL: hex('#7c726c'), pink: hex('#a07e74'), tusk: hex('#e2d6b8'), lip: hex('#2a2224') };
function elephantPaint(c, o, EYEW) {
  const t = c.tag; o.ro = 0.9;
  if (t === 'eeye') { paintEye(c, o, EYEW, { iris: hex('#5a3418'), irisL: hex('#8a5a2a'), rim: EC.lip, pr: 0.3 }); return true; }
  if (t === 'tusk') { ramp(EC.tusk, 0.52 + c.ny * 0.06 - (c.q0 < 0.2 ? 0.1 : 0) + (Math.sin(c.q0 * 50) > 0.7 ? -0.04 : 0), o.col); o.ro = 0.35; return true; }
  if (t === 'emouth' || t === 'etongue') { c.tag = t.slice(1); paintParts(c, o, { lip: EC.lip, tongue: hex('#8a5058') }); return true; }
  if (t === 'ehead' || t === 'ejaw' || t === 'trunk' || t === 'eear' || t === 'eearIn') {
    const C = K.cells3(c.x / 0.03, c.y / 0.03, c.z / 0.03); let L = 0.48 + (C[1] - C[0] < 0.08 ? -0.07 : (C[5] - 0.5) * 0.05) + c.ny * 0.04; let col = EC.hide;
    if (t === 'trunk') { L += Math.sin(c.q1 * 9.5) > 0.55 ? -0.08 : 0.01; if (c.q0 > 0.75) col = EC.hideL; }
    if (t === 'eearIn') col = mixc(EC.hide, EC.pink, 0.35, [0, 0, 0]);
    if ((t === 'ehead' || t === 'eear') && K.vnoise(c.x * 22, c.y * 22, c.z * 22) > 0.8) col = mixc(col, EC.pink, 0.45, [0, 0, 0]); // depigmented freckles
    if (t === 'ejaw' && c.q0 < 0.37) col = EC.lip; ramp(col, L, o.col); return true;
  }
  return false;
}

// ---------------------------------------------------------------- GAJASIHA: a lion's body with an elephant's head and trunk, a lion's mane at the throat
let GAJA = null;
function gajasiha() {
  if (GAJA) return GAJA;
  const D = lionDesc({ k: 1.7, head: false, mane: false }); const f = D.f;
  const EX0 = place([0, 1.62, 1.04], 1.3, 0.05), EX = (p) => EX0(p); const EH = ELEPHANT_HEAD;
  D.head = EH.head.map((r) => r.map(EX)); D.jaw = jawPts(EH).map((r) => r.map(EX)); D.eye = warpEye(EH.eye, EX); D.eyeK = 1; D.mouthK = EH.mouthK; D.noseTip = null; D.jawBack = EX(EH.jawBack); D.chin = EX(EH.chin);
  D.trunk = bridgeNeck(D.trunk, D.head[0], { bulge: [1.1, 1.08, 1.04] });
  const TR = [EX([0, 0.0, 0.53]), EX([0, -0.14, 0.6]), EX([0, -0.36, 0.65]), EX([0, -0.62, 0.66]), EX([0, -0.86, 0.64]), EX([0, -1.02, 0.68]), EX([0, -1.1, 0.78]), EX([0, -1.08, 0.86])];
  Object.assign(D.joints, { neck1: [0, 1.32, 0.7], neck2: [0, 1.48, 0.86], head: EX([0, -0.05, 0.02]), jaw: EX([0, -0.22, 0.2]), ear_L: EX([0.2, 0.15, 0.06]) });
  const tj = { trunk1: TR[0], trunk2: TR[2], trunk3: TR[4] };
  D.extras = (M, ctx) => {
    elephantParts(M, ctx.H, EX, 1.3, TR);
    ruff(M, ctx.BN, [[11, [0, 1, 2, 3, 4, 5, 6, 7, 8], 0.24 * f, 0.1 * f, 0.8, 0.6], [10, [0, 1, 2, 3, 4, 5, 6, 7, 8], 0.26 * f, 0.11 * f, 0.9, 0.5], [9, [0, 1, 2, 3, 4], 0.22 * f, 0.1 * f, 1.2, 0.35]], null, 'mane');
    chada(M, EX([0, 0.32, 0.26]), 0.36, 0.085, [['head', 1]], 0.2);
    bandRing(M, ctx.BN[8], { out: 0.012 * f, r: 0.024 * f, jewels: 11, jl: 0.05 * f, from: 0.25, to: 0.75 });
    for (const L of ctx.legs.fore.concat(ctx.legs.hind)) bandRing(M, L[L.length - 4], { out: 0.004, r: 0.012 * f });
  };
  const rows = quadBones(QO, D.joints, 1, D.tailEnd); rows.push(['trunk1', 'head', tj.trunk1], ['trunk2', 'trunk1', tj.trunk2], ['trunk3', 'trunk2', tj.trunk3]);
  const EYEW = D.eye; const lion = lionCoat(D, { mane: hex('#7a2a1e'), maneL: hex('#a84a2a'), maneD: hex('#4a1a14') });
  const ET = new Set(['head', 'jaw', 'eye', 'mouth', 'tongue']);
  const paint = (c, o) => { if (ET.has(c.tag)) c.tag = 'e' + c.tag; if (thaiParts(c, o) || elephantPaint(c, o, EYEW)) return; lion(c, o); };
  return (GAJA = finish(lpAsset(buildQuad({ ...D, extras: D.extras }), rows.map((b) => b[0]), paint, { atlas: 768, wl: 1.5, gap: 0.22, ok: (t) => t === 'fur' || t === 'leg' || t === 'trunk',
    dens: { ehead: 1.3, eeye: 6, tusk: 1.2, trunk: 1.1, eear: 1, gilt: 1.3, jewel: 1.5, mane: 0.9 } }), rows));
}

// ---------------------------------------------------------------- serpent bodies: a Catmull-Rom spine through control points, rings along it
const crs = (P, sub) => { const out = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(i + 2, P.length - 1)];
  for (let k = 0; k < sub; k++) { const t = k / sub, t2 = t * t, t3 = t2 * t; out.push([0, 1, 2].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))); } }
  out.push(P[P.length - 1]); return out; };
const r2 = (x) => (Array.isArray(x) ? x : [x, x]);
const crsR = (R0, sub) => { const R = R0.map(r2), out = []; for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < sub; k++) { const t = k / sub, a = R[i], b = R[i + 1]; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } out.push(R[R.length - 1]); return out; };
/** a body tube through control points C (radii R per control point), weighted along the bone polyline (names / bonePts) */
export const body = (M, C, R, names, bonePts, { sub = 3, n = 8, tag = 'body', up = [0, 1, 0], parent = null } = {}) => chainTube(M, crs(C, sub), crsR(R, sub), { names, parent, bonePts, n, tag, q1: 0, up });
/** eye painter for several heads: every eye frame on the +x side; the point is folded onto +x, the nearest frame paints it */
function eyesPaint(c, o, frames, style) { const cc = { ...c, x: Math.abs(c.x) }; let best = frames[0], bd = 1e9; for (const F of frames) { const d = Math.hypot(cc.x - F.E[0], cc.y - F.E[1], cc.z - F.E[2]); if (d < bd) { bd = d; best = F; } } paintEye(cc, o, best, style); }
const eyePair = (E, X) => [warpEye(E, X), warpEye(E, (p) => X(mirX(p)))].map((F) => (F.E[0] < 0 ? warpEye(E, (p) => mirX(X(p))) : F));

// ---------------------------------------------------------------- NAGA: the five-headed serpent reared out of its coils, emerald scales, gold belly plates, gilt crests and crown
let NAGA = null;
function naga() {
  if (NAGA) return NAGA;
  const M = new LowPoly();
  const J = { pelvis: [0, 0.18, 0.42], spine1: [0.03, 0.34, 0.54], spine2: [0, 0.95, 0.53], neck1: [0, 1.58, 0.33], neck2: [0, 1.92, 0.37],
    tail2: [-0.45, 0.17, 0.28], tail3: [-0.61, 0.16, -0.11], tail4: [-0.21, 0.13, -0.49], tail5: [0.47, 0.11, -0.72], tail6: [0.82, 0.09, -1.17] };
  const tip = [0.98, 0.06, -1.5], Oh = [0, 2.17, 0.47]; const HX = place(Oh, 0.38, 0.22);
  const C = [tip, J.tail6, J.tail5, J.tail4, J.tail3, J.tail2, J.pelvis, J.spine1, J.spine2, J.neck1, J.neck2, [0, 2.06, 0.37], [0, 2.14, 0.42], Oh];
  const R = [0.035, 0.07, 0.1, 0.13, 0.15, 0.16, 0.17, 0.17, 0.155, [0.15, 0.13], [0.16, 0.12], [0.14, 0.11], [0.12, 0.1], [0.1, 0.085]];
  const B = body(M, C, R, ['tail6', 'tail5', 'tail4', 'tail3', 'tail2', 'tail1', 'pelvis', 'spine1', 'spine2', 'neck1', 'neck2', 'head'], [tip, J.tail6, J.tail5, J.tail4, J.tail3, J.tail2, J.pelvis, J.spine1, J.spine2, J.neck1, J.neck2, Oh, HX([0, 0, 1])], { tag: 'naga' });
  M.fan(B[0], A3(tip, N3(S3(tip, J.tail6)), 0.04), [['tail6', 1]], [0.5, 0], 'naga', J.tail6);
  const nh = { ...SERPENT_HEAD, cap0: null }; const tg = (t) => 'n' + t;
  const H = buildHead(M, nh, { X: HX, head: 'head', jaw: 'jaw', tg, w0: [['head', 1]] }); const last = B[B.length - 1]; last.half = 5; M.zip(last, H.H[0], 'naga');
  serpentMouth(M, HX, 0.38, 'head', 'jaw', 'tooth');
  const frames = eyePair(nh.eye, HX); const crest = (X, k, bone) => { for (const [z, l] of [[0.12, 0.5], [0.3, 0.62], [0.5, 0.55], [0.7, 0.4]]) M.tuft(X([0, 0.19, z]), N3(S3(X([0, 1, z - 0.9]), X([0, 0.19, z]))), l * k, 0.18 * k, 0.04 * k, [1, 0, 0], [[bone, 1]], 'gilt', [0.5, 20]); };
  crest(HX, 0.38, 'head'); chada(M, HX([0, 0.21, 0.42]), 0.42, 0.075, [['head', 1]], 0.15);
  // the four side heads fan out of the neck on the hood bones
  const rows = [['root', null, [0, 0, 0]], ['pelvis', 'root', J.pelvis], ['spine1', 'pelvis', J.spine1], ['spine2', 'spine1', J.spine2], ['neck1', 'spine2', J.neck1], ['neck2', 'neck1', J.neck2], ['head', 'neck2', Oh], ['jaw', 'head', HX([0, -0.09, 0.15])]];
  for (const [nm, j, path, o, k] of [['1', [0.1, 1.96, 0.38], [[0.1, 1.96, 0.36], [0.22, 2.05, 0.35], [0.32, 2.1, 0.38]], [0.37, 2.12, 0.42], 0.27], ['2', [0.13, 1.84, 0.36], [[0.12, 1.84, 0.34], [0.28, 1.88, 0.33], [0.44, 1.9, 0.36]], [0.5, 1.91, 0.4], 0.25]]) {
    for (const s of [1, -1]) {
      const bn = 'hood' + (s > 0 ? 'L' : 'R') + nm, F = (p) => [p[0] * s, p[1], p[2]]; const X0 = place(F(o), k, 0.2, s * 0.3), X = (p) => X0(p);
      const T = body(M, [...path.map(F), F(o)], [0.07, 0.068, 0.062, 0.055], [bn], [F(path[0]), F(o), X([0, 0, 1])], { tag: 'naga', parent: 'neck2', sub: 2 });
      const SH = buildHead(M, nh, { X, head: bn, jaw: bn, tg, w0: [[bn, 1]] }); const tl = T[T.length - 1]; tl.half = 5; M.zip(tl, SH.H[0], 'naga');
      serpentMouth(M, X, k, bn, bn, 'tooth'); crest(X, k, bn); if (s > 0) frames.push(...eyePair(nh.eye, X)); rows.push([bn, 'neck2', F(j)]);
    }
  }
  rows.push(['tail1', 'pelvis', J.pelvis], ['tail2', 'tail1', J.tail2], ['tail3', 'tail2', J.tail3], ['tail4', 'tail3', J.tail4], ['tail5', 'tail4', J.tail5], ['tail6', 'tail5', J.tail6]);
  // a jewelled gilt collar under the heads, gilt rings down the column
  const near = (p) => { let bi = 0, bd = 1e9; B.forEach((r, i) => { const d = Math.hypot(...S3(M.centre(r), p)); if (d < bd) { bd = d; bi = i; } }); return B[bi]; };
  bandRing(M, near([0, 1.72, 0.34]), { out: 0.01, r: 0.022, jewels: 8, jl: 0.05 }); for (const p of [J.spine2, [0, 1.3, 0.47]]) bandRing(M, near(p), { out: 0.006, r: 0.014 });
  const NC = { back: hex('#1e4a34'), side: hex('#2e6a46'), band: hex('#163626'), belly: hex('#c4a04a'), bellyD: hex('#8a6a2a'), lip: hex('#121a12') };
  const paint = (c, o) => {
    const t = c.tag; if (thaiParts(c, o)) return;
    if (t === 'neye') { eyesPaint(c, o, frames, { iris: hex('#c89a20'), irisL: hex('#f0cc50'), rim: NC.lip, pupil: 'slit' }); return; }
    if (t === 'nmouth' || t === 'ntongue' || t === 'tooth') { if (t !== 'tooth') c.tag = t.slice(1); paintParts(c, o, { lip: NC.lip, tongue: hex('#7a2a34'), gum: hex('#6a3038') }); return; }
    const sc = K.cells3(c.x / 0.03, c.y / 0.03, c.z / 0.03); const edge = sc[1] - sc[0] < 0.1; const v = t === 'naga' ? c.q0 : t === 'njaw' ? 0.95 : c.q0 * 0.7;
    let col = v > 0.74 ? NC.belly : v < 0.3 ? NC.back : NC.side; if (t === 'naga' && v < 0.5) { const dz = Math.abs(((c.q1 * 0.55) % 1) - 0.5) * 2 + v * 3.2; if (dz < 0.55) col = dz < 0.3 ? NC.belly : NC.band; } // a chain of gold diamonds down the spine
    if (v > 0.74 && t === 'naga' && (c.q1 * 3) % 1 < 0.14) col = NC.bellyD; if (t === 'njaw' && c.q0 < 0.37) col = NC.lip;
    ramp(col, 0.49 + (edge ? -0.08 : (sc[5] - 0.5) * 0.06) + c.ny * 0.04, o.col); o.ro = 0.45; o.me = v > 0.74 ? 0.25 : 0.1;
  };
  return (NAGA = finish(lpAsset(M, rows.map((r) => r[0]), paint, { atlas: 1024, wl: 1.3, gap: 0.2, ok: (t) => t === 'naga', dens: { nhead: 1.5, neye: 6, gilt: 1.2, jewel: 1.5, tooth: 1.2 } }), rows));
}

// ---------------------------------------------------------------- HERA: the naga-crocodile: a crocodile's armoured body and sprawl, a naga's gilt crest
const CEYE = makeEye([0.07, 0.085, 0.11], [0.6, 0.75, 0.1], 0, 0.014, 0.009, { UB: [-0.02, 0.012, 0.004], LB: [-0.022, -0.011, 0.001], LF: [0.02, -0.01, 0], UF: [0.018, 0.012, 0.004] });
const CROC_HEAD = {
  head: [[[0, 0.07, 0], [0.08, 0.07, 0], [0.12, 0.04, 0], [0.13, 0, 0], [0.12, -0.04, 0], [0.08, -0.07, 0], [0, -0.08, 0]],
    [[0, 0.08, 0.08], [0.045, 0.085, 0.08], CEYE.UB, CEYE.LB, [0.115, -0.03, 0.085], [0.08, -0.06, 0.085], [0, -0.065, 0.085]],
    [[0, 0.07, 0.14], [0.04, 0.08, 0.14], CEYE.UF, CEYE.LF, [0.1, -0.03, 0.145], [0.07, -0.055, 0.145], [0, -0.06, 0.145]],
    [[0, 0.045, 0.24], [0.05, 0.043, 0.24], [0.075, 0.025, 0.242], [0.08, 0, 0.244], [0.077, -0.02, 0.246], [0.055, -0.035, 0.247], [0, -0.038, 0.248]],
    [[0, 0.035, 0.36], [0.04, 0.034, 0.36], [0.06, 0.02, 0.362], [0.064, 0, 0.364], [0.061, -0.016, 0.366], [0.044, -0.027, 0.367], [0, -0.03, 0.368]],
    [[0, 0.032, 0.46], [0.038, 0.031, 0.46], [0.058, 0.018, 0.462], [0.063, 0, 0.464], [0.06, -0.014, 0.465], [0.042, -0.024, 0.466], [0, -0.027, 0.466]],
    [[0, 0.026, 0.5], [0.03, 0.025, 0.5], [0.045, 0.015, 0.501], [0.048, 0, 0.502], [0.045, -0.012, 0.503], [0.032, -0.02, 0.503], [0, -0.022, 0.503]]],
  eye: CEYE, eyeK: 1, mouthK: 2, noseTip: [0, 0.03, 0.512],
  jaw: [[0.1, -0.07, [0.1, -0.062], [0.1, -0.085], -0.1], [0.2, -0.045, [0.074, -0.038], [0.07, -0.06], -0.07], [0.3, -0.035, [0.066, -0.028], [0.064, -0.048], -0.056],
    [0.4, -0.03, [0.06, -0.024], [0.058, -0.042], -0.048], [0.48, -0.026, [0.05, -0.02], [0.045, -0.036], -0.04]],
  jawBack: [0, -0.09, 0.05], chin: [0, -0.028, 0.5],
};
let HERA = null;
function hera() {
  if (HERA) return HERA;
  const M = new LowPoly();
  const J = { pelvis: [0, 0.42, -0.45], spine1: [0, 0.45, -0.15], spine2: [0, 0.46, 0.15], spine3: [0, 0.44, 0.45], neck1: [0, 0.43, 0.66], neck2: [0, 0.43, 0.82],
    tail1: [0, 0.4, -0.62], tail2: [0, 0.34, -0.92], tail3: [0.02, 0.26, -1.22], tail4: [0.06, 0.18, -1.52], tail5: [0.09, 0.12, -1.78] };
  const tip = [0.11, 0.08, -2.02], Oh = [0, 0.44, 0.94]; const HX = place(Oh, 1.4, 0.04);
  const C = [tip, J.tail5, J.tail4, J.tail3, J.tail2, J.tail1, J.pelvis, J.spine1, J.spine2, J.spine3, J.neck1, J.neck2, Oh];
  const R = [[0.02, 0.04], [0.035, 0.07], [0.055, 0.1], [0.08, 0.12], [0.12, 0.13], [0.18, 0.14], [0.24, 0.15], [0.28, 0.16], [0.29, 0.16], [0.26, 0.15], [0.21, 0.13], [0.18, 0.115], [0.17, 0.105]];
  const B = body(M, C, R, ['tail5', 'tail4', 'tail3', 'tail2', 'tail1', 'pelvis', 'spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'head'], [tip, J.tail5, J.tail4, J.tail3, J.tail2, J.tail1, J.spine1, J.spine2, J.spine3, J.neck1, J.neck2, Oh, HX([0, 0, 0.5])], { tag: 'croc' });
  M.fan(B[0], A3(tip, N3(S3(tip, J.tail5)), 0.03), [['tail5', 1]], [0.5, 0], 'croc', J.tail5);
  const tg = (t) => 'c' + t; const H = buildHead(M, CROC_HEAD, { X: HX, tg, w0: [['head', 1]] }); const last = B[B.length - 1]; last.half = 5; M.zip(last, H.H[0], 'croc');
  for (const s of [1, -1]) { const X = (p) => HX(s > 0 ? p : mirX(p)); // the interlocking teeth
    for (let z = 0.17; z < 0.48; z += 0.042) { M.spike(X([0.062 - z * 0.03, -0.024, z]), [0.15, -1, 0], 0.024, 0.006, [['head', 1]], 'tooth', 3, [0, 0, 1]); M.spike(X([0.058 - z * 0.03, -0.03, z + 0.021]), [0.15, 1, 0], 0.02, 0.005, [['jaw', 1]], 'tooth', 3, [0, 0, 1]); } }
  // scutes: two rows of keeled osteoderms down the back, a double crest of scales along the tail
  B.forEach((r, i) => { if (i < 4 || i > B.length - 4) return; const top = M.P[r[0]], c = M.centre(r), w = M.W[r[0]]; for (const s of i < 18 ? [0] : [1, -1]) { const p = A3(top, [s * Math.max(0.03, Math.abs(c[1] - top[1]) * 0.5), 0, 0]); M.spike(p, [s * 0.15, 1, -0.3], i < 18 ? 0.05 : 0.035, i < 18 ? 0.03 : 0.024, w, 'scute', 3, [0, 0, 1]); } });
  for (const [x, z] of [[0.05, 0.02], [0.08, 0.06]]) for (const s of [1, -1]) M.spike(HX([x * s, 0.06, z]), [s * 0.3, 1, -0.4], 0.03, 0.018, [['head', 1]], 'scute', 3, [0, 0, 1]);
  // the naga crest and crown
  for (const [z, l] of [[0.0, 0.18], [0.06, 0.24], [0.13, 0.2], [0.2, 0.14]]) M.tuft(HX([0, 0.075, z]), N3([0, 1, -0.7]), l, 0.08, 0.02, [1, 0, 0], [['head', 1]], 'gilt', [0.5, 20]);
  chada(M, HX([0, 0.085, 0.06]), 0.2, 0.04, [['head', 1]], 0.25);
  // sprawled legs: the upper limb out sideways, the forearm / shank down, a splayed clawed foot
  const rows = [['root', null, [0, 0, 0]], ['pelvis', 'root', J.pelvis], ['spine1', 'pelvis', J.spine1], ['spine2', 'spine1', J.spine2], ['spine3', 'spine2', J.spine3], ['neck1', 'spine3', J.neck1], ['neck2', 'neck1', J.neck2], ['head', 'neck2', Oh], ['jaw', 'head', HX([0, -0.07, 0.06])]];
  for (const s of [1, -1]) {
    const L = s > 0 ? '_L' : '_R', F = (p) => [p[0] * s, p[1], p[2]];
    for (const [ch, par, P, rr, toes] of [[['farm', 'fore', 'fpaw'], 'spine3', [[0.14, 0.38, 0.46], [0.24, 0.36, 0.46], [0.46, 0.25, 0.5], [0.5, 0.05, 0.56], [0.52, 0.03, 0.66]], [0.1, 0.095, 0.072, 0.052, 0.036], 5],
      [['thigh', 'shin', 'hock'], 'pelvis', [[0.14, 0.4, -0.42], [0.23, 0.38, -0.42], [0.5, 0.27, -0.42], [0.54, 0.06, -0.56], [0.56, 0.03, -0.4]], [0.13, 0.125, 0.09, 0.06, 0.04], 4]]) {
      const names = ch.map((n) => n + L), pts = P.map(F);
      const T = body(M, pts, rr, names, [pts[1], pts[2], pts[3], pts[4]], { tag: 'cleg', parent: par, sub: 2, n: 6 });
      const fp = pts[4]; M.fan(T[T.length - 1], A3(fp, [0, -0.02, 0.02]), [[names[2], 1]], [1, 0], 'cleg', pts[3]);
      for (let k = 0; k < toes; k++) { const a = ((k - (toes - 1) / 2) / toes) * 1.6 + (ch[0] === 'thigh' ? 0 : 0); const d = N3([Math.sin(a) * s, -0.1, Math.cos(a)]); const b = A3(fp, d, 0.03);
        M.spike(b, d, 0.09, 0.018, [[names[2], 1]], 'cleg', 4, [0, 1, 0]); M.spike(A3(b, d, 0.085), A3(d, [0, -0.5, 0]), 0.03, 0.007, [[names[2], 1]], 'claw', 3); }
      rows.push([names[0], par, pts[1]], [names[1], names[0], pts[2]], [names[2], names[1], pts[3]]);
    }
  }
  rows.push(['tail1', 'pelvis', J.tail1], ['tail2', 'tail1', J.tail2], ['tail3', 'tail2', J.tail3], ['tail4', 'tail3', J.tail4], ['tail5', 'tail4', J.tail5]);
  const ord = []; const seen = new Set(); const add1 = (r) => { if (seen.has(r[0])) return; if (r[1] && !seen.has(r[1])) add1(rows.find((x) => x[0] === r[1])); seen.add(r[0]); ord.push(r); }; rows.forEach(add1);
  bandRing(M, B.find((r, i) => i > 3 && M.centre(r)[2] > 0.62) || B[B.length - 3], { out: 0.008, r: 0.02, jewels: 7, jl: 0.04 });
  const HC = { back: hex('#38442a'), side: hex('#56603a'), belly: hex('#b4a676'), bellyD: hex('#8a7e56'), scute: hex('#2a3220'), lip: hex('#1a1c12') };
  const EYEW = warpEye(CEYE, HX);
  const paint = (c, o) => {
    const t = c.tag; if (thaiParts(c, o)) return;
    if (t === 'ceye') { paintEye(c, o, EYEW, { iris: hex('#a8a030'), irisL: hex('#d8d060'), rim: HC.lip, pupil: 'slit' }); return; }
    if (t === 'cmouth' || t === 'ctongue' || t === 'tooth' || t === 'claw') { if (t[0] === 'c' && t !== 'claw') c.tag = t.slice(1); paintParts(c, o, { lip: HC.lip, tongue: hex('#a88a60'), gum: hex('#8a6a50'), tooth: hex('#d8cca8'), claw: hex('#2a2620') }); return; }
    if (t === 'scute') { ramp(HC.scute, 0.46 + c.ny * 0.1, o.col); o.ro = 0.7; return; }
    const v = t === 'croc' ? c.q0 : t === 'cjaw' ? 0.9 : t === 'cleg' ? 0.5 : c.q0 * 0.75; const sq = K.cells3(c.x / 0.04, c.y / 0.04, c.z / 0.025); const edge = sq[1] - sq[0] < 0.1;
    let col = v > 0.7 ? HC.belly : v < 0.3 ? HC.back : HC.side; if (t === 'croc' && v > 0.7 && (c.q1 * 2.5) % 1 < 0.12) col = HC.bellyD; if (t === 'croc' && v < 0.7 && Math.floor(c.q1 * 0.6) % 2 === 0 && c.q1 < 18) col = mixc(col, HC.scute, 0.5, [0, 0, 0]);
    if (t === 'cjaw' && c.q0 < 0.37) col = HC.lip; ramp(col, 0.49 + (edge ? -0.07 : (sq[5] - 0.5) * 0.05) + c.ny * 0.04, o.col); o.ro = 0.6;
  };
  return (HERA = finish(lpAsset(M, ord.map((r) => r[0]), paint, { atlas: 768, wl: 0.9, gap: 0.15, ok: (t) => t === 'croc', dens: { chead: 1.5, ceye: 6, gilt: 1.2, tooth: 1.3 } }), ord));
}

// ---------------------------------------------------------------- MAENG BONG: the giant jewel beetle: metallic emerald-gold wing cases, a gilt-edged shield, mandibles and clubbed feelers
let BEETLE = null;
function maengBong() {
  if (BEETLE) return BEETLE;
  const M = new LowPoly(); const W1 = (b) => [[b, 1]];
  const B = body(M, [[0, 0.44, -1.14], [0, 0.5, -0.85], [0, 0.53, -0.4], [0, 0.55, 0], [0, 0.56, 0.22], [0, 0.6, 0.36], [0, 0.6, 0.56], [0, 0.58, 0.66], [0, 0.57, 0.8], [0, 0.55, 0.95]],
    [[0.08, 0.06], [0.24, 0.13], [0.3, 0.16], [0.3, 0.16], [0.24, 0.13], [0.28, 0.17], [0.26, 0.16], [0.15, 0.11], [0.16, 0.12], [0.1, 0.08]], ['pelvis', 'spine', 'head'], [[0, 0.44, -1.2], [0, 0.58, 0.28], [0, 0.6, 0.68], [0, 0.55, 1.0]], { tag: 'shell', n: 10, sub: 2 });
  M.fan(B[0], [0, 0.43, -1.19], W1('pelvis'), [0.5, 0], 'shell', [0, 0.5, -0.9]); M.fan(B[B.length - 1], [0, 0.54, 0.99], W1('head'), [0.5, 20], 'shell', [0, 0.56, 0.9]);
  const rows = [['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 0.5, -0.45]], ['spine', 'pelvis', [0, 0.6, 0.3]], ['head', 'spine', [0, 0.6, 0.74]]];
  const legRows = [], ely = [];
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R', F = (p) => [p[0] * s, p[1], p[2]];
    // the wing case: a long faceted dome over the abdomen, hinged at the shield
    const E = body(M, [[0.13, 0.64, 0.26], [0.14, 0.68, 0.1], [0.145, 0.69, -0.3], [0.13, 0.66, -0.7], [0.09, 0.58, -1.0], [0.04, 0.5, -1.16]].map(F), [[0.15, 0.1], [0.16, 0.12], [0.165, 0.125], [0.15, 0.115], [0.1, 0.08], [0.04, 0.035]], ['ely' + L], [F([0.13, 0.64, 0.3]), F([0.04, 0.5, -1.2])], { tag: 'ely', n: 10, sub: 2, parent: 'pelvis' });
    M.fan(E[0], F([0.13, 0.64, 0.3]), W1('ely' + L), [0.5, 0], 'ely', F([0.14, 0.68, 0.1])); M.fan(E[E.length - 1], F([0.03, 0.48, -1.19]), W1('ely' + L), [0.5, 12], 'ely', F([0.09, 0.58, -1.0])); ely.push(['ely' + L, 'pelvis', F([0.16, 0.7, 0.33])]);
    horn(M, [[0.07, 0.5, 0.92], [0.12, 0.48, 1.0], [0.11, 0.46, 1.08], [0.05, 0.45, 1.14]].map(F), [0.035, 0.03, 0.018, 0], W1('mand' + L), 'chitin', 5); // the mandible
    horn(M, [[0.08, 0.6, 0.94], [0.14, 0.68, 1.02], [0.2, 0.76, 1.08], [0.28, 0.84, 1.12], [0.34, 0.88, 1.13], [0.4, 0.9, 1.12]].map(F), [0.016, 0.013, 0.011, 0.03, 0.028, 0], W1('ant' + L), 'chitin', 5); // the clubbed feeler
    horn(M, [[0.1, 0.6, 0.8], [0.14, 0.61, 0.81], [0.165, 0.615, 0.815]].map(F), [0.055, 0.05, 0], W1('head'), 'ceye', 6); // the compound eye
    rows.push(['mand' + L, 'head', F([0.09, 0.46, 1.02])], ['ant' + L, 'head', F([0.09, 0.62, 0.98])]);
    for (const [i, P] of [[1, [[0.16, 0.46, 0.62], [0.32, 0.52, 0.7], [0.5, 0.53, 0.76], [0.6, 0.3, 0.86], [0.64, 0.03, 0.95]]], [2, [[0.18, 0.45, 0.32], [0.34, 0.52, 0.28], [0.5, 0.53, 0.25], [0.64, 0.3, 0.22], [0.72, 0.03, 0.18]]],
      [3, [[0.18, 0.45, 0.05], [0.34, 0.52, -0.1], [0.5, 0.53, -0.25], [0.6, 0.3, -0.45], [0.66, 0.03, -0.65]]]]) {
      const a = 'leg' + i + 'a' + L, b = 'leg' + i + 'b' + L, pts = P.map(F);
      const T = body(M, pts, [0.05, 0.048, 0.042, 0.032, 0.02], [a, b], [pts[0], pts[2], pts[4], A3(pts[4], [0, -0.02, 0], 1)], { tag: 'leg', parent: 'spine', sub: 2, n: 5 });
      M.fan(T[T.length - 1], A3(pts[4], [0, -0.03, 0]), W1(b), [1, 0], 'leg', pts[3]);
      for (const k of [0.3, 0.55, 0.8]) { const p = V3.lerp(pts[2], pts[4], k); M.spike(p, N3([s * 0.4, 0.2, -0.6]), 0.05, 0.01, W1(b), 'chitin', 3); } // tibial spurs
      for (const d of [[0.6, -0.4, 0.5], [-0.3, -0.4, 0.6]]) M.spike(A3(pts[4], [0, -0.01, 0]), N3(F(d)), 0.07, 0.012, W1(b), 'claw', 3);
      legRows.push([a, 'spine', pts[0]], [b, a, pts[2]]);
    }
  }
  const ring = B.reduce((best, r) => (Math.abs(M.centre(r)[2] - 0.24) < Math.abs(M.centre(best)[2] - 0.24) ? r : best), B[0]); bandRing(M, ring, { out: 0.01, r: 0.02 });
  const ring2 = B.reduce((best, r) => (Math.abs(M.centre(r)[2] - 0.64) < Math.abs(M.centre(best)[2] - 0.64) ? r : best), B[0]); bandRing(M, ring2, { out: 0.006, r: 0.016, jewels: 6, jl: 0.035 });
  const order = [...rows.slice(0, 4), ...rows.slice(4).filter((r) => /^mandL|^antL/.test(r[0])), ...rows.slice(4).filter((r) => /^mandR|^antR/.test(r[0])), ...legRows.filter((r) => r[0].endsWith('L')), ...legRows.filter((r) => r[0].endsWith('R')), ...ely];
  const EM = hex('#167a4a'), GD = hex('#c49a34'), CU = hex('#a8582a'), DK = hex('#0e2a1e');
  const paint = (c, o) => {
    const t = c.tag; if (thaiParts(c, o)) return;
    if (t === 'ceye') { ramp(hex('#201810'), 0.42 + c.ny * 0.1 + (K.cells3(c.x / 0.012, c.y / 0.012, c.z / 0.012)[0] < 0.2 ? 0.06 : 0), o.col); o.ro = 0.1; return; }
    if (t === 'claw') { ramp(hex('#1a1612'), 0.44, o.col); o.ro = 0.4; return; }
    const ir = 0.5 + 0.5 * Math.sin((c.nx * 0.5 + c.ny * 0.8 + c.nz * 0.3) * 4 + c.z * 3); let col = mixc(EM, ir > 0.7 ? GD : CU, Math.max(0, ir - 0.45) * 1.2, [0, 0, 0]), L = 0.5 + c.ny * 0.08;
    if (t === 'ely') { const gr = Math.abs(Math.sin(c.q0 * Math.PI * 7)) < 0.12; if (gr) L -= 0.1; if (K.cells3(c.x / 0.018, c.y / 0.018, c.z / 0.018)[0] < 0.12) L -= 0.06; if (c.q0 > 0.86 || Math.abs(c.x) < 0.008) { col = GD; o.me = 0.7; } }
    if (t === 'leg' || t === 'chitin') { col = mixc(DK, EM, 0.4, [0, 0, 0]); L = 0.46 + c.ny * 0.1; }
    if (t === 'shell' && c.q0 > 0.72) col = mixc(col, DK, 0.5, [0, 0, 0]);
    ramp(col, L, o.col); o.me = Math.max(o.me, t === 'leg' || t === 'chitin' ? 0.4 : 0.75); o.ro = 0.24;
  };
  return (BEETLE = finish(lpAsset(M, order.map((r) => r[0]), paint, { atlas: 768, wl: 1, gap: 0.2, ok: (t) => t === 'shell' || t === 'ely', dens: { ceye: 2, gilt: 1.2 } }), order));
}

// ---------------------------------------------------------------- HASADILING: the great bird with an elephant's head: red-gold plumage, blue-green wings, a crown on the elephant brow
let HASA = null;
function hasadiling() {
  if (HASA) return HASA;
  const M = new LowPoly(); const W1 = (b) => [[b, 1]];
  const J = { hips: [0, 1.32, -0.22], spine: [0, 1.55, -0.02], chest: [0, 1.84, 0.18], neck: [0, 2.12, 0.3], tail1: [0, 1.12, -0.5] };
  const EX = place([0, 2.5, 0.5], 0.82, 0.12); const EH = ELEPHANT_HEAD;
  const B = body(M, [[0, 1.0, -0.64], [0, 1.14, -0.48], [0, 1.32, -0.25], [0, 1.56, -0.03], [0, 1.86, 0.16], [0, 2.08, 0.26], [0, 2.26, 0.3], [0, 2.4, 0.36], [0, 2.47, 0.44], EX([0, -0.05, 0])],
    [[0.12, 0.1], [0.22, 0.2], [0.34, 0.32], [0.4, 0.4], [0.37, 0.4], [0.26, 0.26], [0.2, 0.2], [0.18, 0.18], [0.18, 0.2], [0.19, 0.22]], ['tail1', 'hips', 'spine', 'chest', 'neck', 'head'],
    [[0, 0.95, -0.68], J.tail1, J.spine, J.chest, J.neck, [0, 2.45, 0.42], EX([0, 0, 0.5])], { tag: 'plume', n: 10 });
  M.fan(B[0], [0, 0.96, -0.68], W1('tail1'), [0.5, 0], 'plume', [0, 1.14, -0.48]);
  const H = buildHead(M, { ...EH, cap0: null }, { X: EX, tg: (t) => 'e' + t, w0: W1('head') }); const last = B[B.length - 1]; last.half = 6; M.zip(last, H.H[0], 'plume');
  const TR = [EX([0, 0.0, 0.53]), EX([0, -0.14, 0.6]), EX([0, -0.36, 0.65]), EX([0, -0.62, 0.66]), EX([0, -0.86, 0.64]), EX([0, -1.02, 0.68]), EX([0, -1.1, 0.78]), EX([0, -1.08, 0.86])];
  elephantParts(M, H.H, EX, 0.82, TR); chada(M, EX([0, 0.32, 0.26]), 0.42, 0.075, W1('head'), 0.2);
  bandRing(M, B[Math.round(B.length * 0.72)], { out: 0.02, r: 0.024, jewels: 9, jl: 0.05 });
  const rows = [['root', null, [0, 0, 0]], ['hips', 'root', J.hips], ['spine', 'hips', J.spine], ['chest', 'spine', J.chest], ['neck', 'chest', J.neck], ['head', 'neck', EX([0, -0.05, 0.02])], ['jaw', 'head', EX([0, -0.22, 0.2])],
    ['trunk1', 'head', TR[0]], ['trunk2', 'trunk1', TR[2]], ['trunk3', 'trunk2', TR[4]], ['ear_L', 'head', EX([0.2, 0.15, 0.06])], ['ear_R', 'head', EX([-0.2, 0.15, 0.06])]];
  const wingRows = [], legRows = [];
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R', F = (p) => [p[0] * s, p[1], p[2]]; const w1 = F([0.24, 1.92, -0.1]), w2 = F([0.82, 2.26, -0.28]), hand = F([1.32, 2.32, -0.46]);
    const A = body(M, [F([0.12, 1.9, -0.06]), w1, w2, hand], [0.12, 0.1, 0.07, 0.035], ['wing1' + L, 'wing2' + L], [w1, w2, A3(hand, N3(S3(hand, w2)), 0.1)], { tag: 'wing', parent: 'chest', sub: 2, n: 6 });
    M.fan(A[A.length - 1], A3(hand, N3(S3(hand, w2)), 0.06), W1('wing2' + L), [1, 0], 'wing', w2);
    for (let i = 0; i < 9; i++) { const k = i / 8, p = V3.lerp(w2, hand, k); M.tuft(p, N3(F([0.45 + k * 0.5, -0.55, -0.7 - k * 0.2])), 0.55 + k * 0.45, 0.1, 0.02, F([0, 0, 1]), W1('wing2' + L), 'prim', [k, 30]); } // primaries
    for (let i = 0; i < 8; i++) { const k = i / 7, p = V3.lerp(w1, w2, k); M.tuft(p, N3(F([0.15, -0.65, -0.75])), 0.42 + k * 0.1, 0.11, 0.02, F([1, 0, 0]), W1(k < 0.5 ? 'wing1' + L : 'wing2' + L), 'sec', [k, 31]); } // secondaries
    for (let i = 0; i < 7; i++) { const k = i / 6, p = V3.lerp(w1, hand, k * 0.9); M.tuft(A3(p, [0, 0.02, 0]), N3(F([0.25, -0.35, -0.9])), 0.2, 0.09, 0.015, F([1, 0, 0]), W1(k < 0.4 ? 'wing1' + L : 'wing2' + L), 'cov', [k, 32]); } // coverts
    wingRows.push(['wing1' + L, 'chest', w1], ['wing2' + L, 'wing1' + L, w2]);
    const th = F([0.2, 1.25, -0.18]), kn = F([0.27, 0.86, 0.16]), an = F([0.25, 0.36, -0.16]), ft = F([0.25, 0.06, -0.08]);
    const Lg = body(M, [F([0.14, 1.3, -0.2]), th, kn, an, ft], [0.17, 0.16, 0.1, 0.055, 0.045], ['thigh' + L, 'shin' + L, 'foot' + L], [th, kn, an, A3(ft, [0, -0.05, 0])], { tag: 'leg', parent: 'hips', sub: 2, n: 7 });
    M.fan(Lg[Lg.length - 1], A3(ft, [0, -0.04, 0.02]), W1('foot' + L), [1, 0], 'scale', an);
    for (const d of [[0.35, 0, 1], [0, 0, 1], [-0.35, 0, 1], [0, 0, -1]]) { const dd = N3(F(d)), b = A3(ft, [0, -0.03, 0]); const tp = A3(b, dd, d[2] < 0 ? 0.16 : 0.26); horn(M, [b, A3(b, dd, 0.12), tp], [0.035, 0.03, 0.022], W1('foot' + L), 'scale', 5); M.spike(tp, A3(dd, [0, -0.6, 0]), 0.08, 0.018, W1('foot' + L), 'claw', 4); }
    bandRing(M, Lg[Math.round(Lg.length * 0.62)], { out: 0.004, r: 0.018 });
    legRows.push(['thigh' + L, 'hips', th], ['shin' + L, 'thigh' + L, kn], ['foot' + L, 'shin' + L, an]);
  }
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 1.3; M.tuft(V3.lerp(J.tail1, [0, 1.0, -0.64], 0.5), N3([Math.sin(a) * 0.5, -0.5, -1]), 0.9 - Math.abs(a) * 0.25, 0.12, 0.02, [Math.cos(a), 0, Math.sin(a) * 0.5], W1('tail1'), 'tailf', [i / 8, 33]); }
  for (const r of B.slice(3, B.length - 5)) ruff(M, [r], [[0, [2, 4], 0.1, 0.09, 1.4, 0.3]], null, 'plumeL'); // breast and back contour feathers
  const order = [...rows, ...wingRows.filter((r) => r[0].endsWith('L')), ...wingRows.filter((r) => r[0].endsWith('R')), ['tail1', 'hips', J.tail1], ...legRows.filter((r) => r[0].endsWith('L')), ...legRows.filter((r) => r[0].endsWith('R'))];
  const PC = { red: hex('#7a2a1e'), redD: hex('#5a1a14'), gold: hex('#b8862a'), blue: hex('#24505a'), blueD: hex('#163440'), green: hex('#2e6a3a'), leg: hex('#c89030'), cream: hex('#d8b070') };
  const EYEW = warpEye(EH.eye, EX);
  const paint = (c, o) => {
    const t = c.tag; if (thaiParts(c, o) || elephantPaint(c, o, EYEW)) return;
    if (t === 'claw') { ramp(hex('#201a16'), 0.44 + c.ny * 0.08, o.col); o.ro = 0.4; return; }
    if (t === 'scale' || (t === 'leg' && c.q1 > 5)) { const sc = K.cells3(c.x / 0.02, c.y / 0.012, c.z / 0.02); ramp(PC.leg, 0.48 + (sc[1] - sc[0] < 0.1 ? -0.1 : 0) + c.ny * 0.05, o.col); o.ro = 0.6; return; }
    const T = lock(c, [0, -0.5, -0.8], 0.03, 1.6); let col = PC.red, L = 0.48 + lockL(T, 1.5) + c.ny * 0.04 + (T.u > 0.35 ? 0.06 : 0);
    if (t === 'prim' || t === 'sec' || t === 'cov') { col = c.q0 > 0.82 ? PC.gold : t === 'cov' ? PC.green : PC.blue; L = 0.48 + (c.q0 - 0.5) * 0.12 + (Math.abs(c.q1 % 1) < 0.08 ? -0.08 : 0); }
    else if (t === 'tailf') col = c.q0 > 0.85 ? PC.gold : PC.green; else if (t === 'wing') col = PC.blueD;
    else if (t === 'plume' || t === 'plumeL' || t === 'leg') { col = c.q0 > 0.62 && t !== 'leg' ? PC.gold : PC.red; if (T.u > 0.42) col = mixc(col, PC.cream, 0.35, [0, 0, 0]); }
    ramp(col, L, o.col);
  };
  return (HASA = finish(lpAsset(M, order.map((r) => r[0]), paint, { atlas: 1024, wl: 1.5, gap: 0.25, ok: (t) => t === 'plume', dens: { ehead: 1.4, eeye: 6, tusk: 1.2, trunk: 1.1, gilt: 1.3, prim: 0.8, sec: 0.8, cov: 0.8, tailf: 0.8 } }), order));
}

export const THAI_ANIMALS = { naga: () => naga(), singha: () => singha(), hera: () => hera(), maeng_bong: () => maengBong(), gajasiha: () => gajasiha(), hasadiling: () => hasadiling() };
