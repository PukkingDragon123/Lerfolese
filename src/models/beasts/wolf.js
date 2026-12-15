// Hound of Artemis: a big grey wolf (0.85 m at the withers), HAND-BUILT as an authored low-poly cage the way a modeller
// would: edge loops placed on real wolf anatomy (deep narrow keel chest, tucked loin, withers above the croup, scapula and
// thigh planes over the trunk, long digitigrade legs with the elbow, stifle and hock where they belong, a long muzzle with
// a clear stop, wide zygomatic arches, upright triangular ears, a thick ruff, a low bushy tail), bridged into flat-shaded
// facets (no sculpt, no remesh). The pixel page is painted in fur clusters that follow the hair flow: a grizzled saddle,
// pale cheeks / throat / belly / breeches, dark muzzle top, ear backs and foreleg stripes, black lips and nose, and the
// silver moon-sheen of Artemis on the guard hairs. Attack: crouch, spring, bite with a head shake, recover.
import { K, hex, cageAsset, createGeneric, curved, rigidSkinned, add, fallSide, THREE } from './kit.js';

// ---------------------------------------------------------------- skeleton (same bones and roles as the quadruped template)
const HK = 1.08, HJ = [0, 0.955, 0.645]; // the skull is authored at life size, then carried 8 % larger about the head joint
const hx = (p) => [p[0] * HK, HJ[1] + (p[1] - HJ[1]) * HK, HJ[2] + (p[2] - HJ[2]) * HK];
const hxi = (c) => ({ ...c, x: c.x / HK, y: HJ[1] + (c.y - HJ[1]) / HK, z: HJ[2] + (c.z - HJ[2]) / HK });
const BONES = [['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 0.74, -0.346]], ['spine1', 'pelvis', [0, 0.75, -0.138]], ['spine2', 'spine1', [0, 0.765, 0.1]], ['spine3', 'spine2', [0, 0.775, 0.33]],
  ['neck1', 'spine3', [0, 0.79, 0.45]], ['neck2', 'neck1', [0, 0.87, 0.55]], ['head', 'neck2', [0, 0.955, 0.645]], ['jaw', 'head', hx([0, 0.922, 0.7])],
  ['ear_L', 'head', hx([0.055, 1.01, 0.674])], ['ear_R', 'head', hx([-0.055, 1.01, 0.674])],
  ['tail1', 'pelvis', [0, 0.77, -0.449]], ['tail2', 'tail1', [0, 0.73, -0.519]], ['tail3', 'tail2', [0, 0.6, -0.567]], ['tail4', 'tail3', [0, 0.45, -0.592]]];
for (const [s, L] of [[1, '_L'], [-1, '_R']]) BONES.push(['farm' + L, 'spine3', [0.08 * s, 0.6, 0.43]], ['fore' + L, 'farm' + L, [0.074 * s, 0.43, 0.345]], ['fpaw' + L, 'fore' + L, [0.065 * s, 0.135, 0.375]],
  ['thigh' + L, 'pelvis', [0.085 * s, 0.665, -0.346]], ['shin' + L, 'thigh' + L, [0.094 * s, 0.445, -0.26]], ['hock' + L, 'shin' + L, [0.08 * s, 0.205, -0.432]]);
const J = Object.fromEntries(BONES.map(([n, , p]) => [n, p]));

// ---------------------------------------------------------------- small vector helpers
const v3 = { add: (...a) => a.reduce((s, b) => [s[0] + b[0], s[1] + b[1], s[2] + b[2]]), mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } };
const mir = (pts) => pts.map(([x, y, z]) => [-x, y, z]);
const segD = (p, a, b) => { const ab = v3.sub(b, a); const t = Math.max(0, Math.min(1, v3.dot(v3.sub(p, a), ab) / v3.dot(ab, ab))); return Math.hypot(...v3.sub(p, v3.add(a, v3.mul(ab, t)))); };

/** an edge loop from two silhouette points A (top / front) and B (bottom / back), each [z, y], about lateral centre cx:
 *  half-widths W at fractions F along A->B down the +x side, back up the -x side (Wi: other-side widths) */
function loop(A, B, cx, F, W, Wi = W) {
  const at = (t) => [A[1] + (B[1] - A[1]) * t, A[0] + (B[0] - A[0]) * t];
  const pts = [[cx, A[1], A[0]]];
  F.forEach((t, i) => { const [y, z] = at(t); pts.push([cx + W[i], y, z]); });
  pts.push([cx, B[1], B[0]]);
  for (let i = F.length - 1; i >= 0; i--) { const [y, z] = at(F[i]); pts.push([cx - Wi[i], y, z]); }
  return pts;
}

// ---------------------------------------------------------------- the trunk -> neck -> head -> muzzle loop chain
// [A top [z, y], B bottom [z, y], half-widths at F8 (top to bottom)]. One continuous tube: no seams between body, neck and head.
const F8 = [0.05, 0.15, 0.28, 0.42, 0.56, 0.7, 0.83, 0.94], F8H = [0.05, 0.15, 0.28, 0.42, 0.56, 0.7, 0.86, 0.985]; // head loops: the side wall runs down to the lip line
const TRUNK = [
  [[-0.4739, 0.765], [-0.4773, 0.665], [0.0242, 0.0462, 0.0638, 0.0748, 0.077, 0.0704, 0.055, 0.0286]], // rump, around the tail root
  [[-0.4238, 0.79], [-0.4324, 0.6], [0.0336, 0.0672, 0.0952, 0.112, 0.1176, 0.112, 0.0896, 0.0448]], // croup
  [[-0.3459, 0.802], [-0.3373, 0.58], [0.0358, 0.0728, 0.103, 0.1187, 0.121, 0.112, 0.084, 0.0392]], // hips
  [[-0.2508, 0.805], [-0.2335, 0.588], [0.033, 0.0682, 0.0935, 0.1034, 0.1012, 0.0902, 0.066, 0.0308]], // flank fold
  [[-0.1384, 0.805], [-0.1297, 0.575], [0.0324, 0.0648, 0.0896, 0.0983, 0.0961, 0.0853, 0.0616, 0.0292]], // loin (the waist)
  [[-0.0346, 0.808], [-0.0259, 0.52], [0.0358, 0.0717, 0.103, 0.1165, 0.1187, 0.1075, 0.0784, 0.0358]], // last ribs
  [[0.07, 0.815], [0.08, 0.465], [0.0388, 0.0775, 0.1117, 0.1288, 0.1311, 0.1186, 0.0844, 0.0365]], // mid ribs
  [[0.18, 0.828], [0.19, 0.435], [0.0403, 0.0805, 0.115, 0.1288, 0.1265, 0.1104, 0.0759, 0.0322]], // brisket, the deep keel
  [[0.275, 0.848], [0.29, 0.432], [0.0418, 0.0812, 0.1114, 0.1206, 0.1218, 0.1148, 0.087, 0.0393]], // withers
  [[0.36, 0.858], [0.38, 0.45], [0.0425, 0.0826, 0.1086, 0.1156, 0.1164, 0.1113, 0.0885, 0.0429]], // shoulders
  [[0.43, 0.878], [0.462, 0.505], [0.0456, 0.084, 0.108, 0.1174, 0.1192, 0.1132, 0.0922, 0.051]], // point of chest
  [[0.485, 0.912], [0.53, 0.58], [0.0475, 0.0875, 0.1125, 0.1225, 0.1313, 0.1293, 0.1079, 0.0575], 0.1], // neck base, ruff
  [[0.53, 0.943], [0.6, 0.645], [0.047, 0.0864, 0.1118, 0.1245, 0.1333, 0.1341, 0.1168, 0.0657], 0.14],
  [[0.575, 0.972], [0.66, 0.735], [0.0441, 0.0806, 0.1071, 0.1222, 0.131, 0.1307, 0.1109, 0.0624], 0.16],
  [[0.62, 0.998], [0.7, 0.83], [0.0384, 0.0696, 0.0936, 0.1104, 0.1164, 0.1104, 0.09, 0.048], 0.18], // cheek ruff
  [[0.665, 1.034], [0.715, 0.885], [0.031, 0.055, 0.073, 0.0906, 0.1038, 0.1015, 0.0832, 0.042]], // cranium, between the ears
  [[0.712, 1.043], [0.745, 0.892], [0.026, 0.048, 0.066, 0.0834, 0.0933, 0.0877, 0.0672, 0.0563]], // zygomatic arches
  [[0.75, 1.037], [0.77, 0.893], [0.022, 0.0418, 0.0539, 0.0594, 0.0594, 0.055, 0.0462, 0.0407]], // brow over the eyes
  [[0.787, 0.999], [0.792, 0.893], [0.0196, 0.0322, 0.0391, 0.0437, 0.046, 0.0448, 0.0391, 0.0344]], // the stop
  [[0.822, 0.986], [0.822, 0.894], [0.018, 0.03, 0.0372, 0.0408, 0.042, 0.0408, 0.036, 0.0317]], // muzzle
  [[0.858, 0.975], [0.858, 0.896], [0.0171, 0.0281, 0.0342, 0.0378, 0.039, 0.0378, 0.0342, 0.0301]],
  [[0.89, 0.967], [0.89, 0.896], [0.0159, 0.0256, 0.0317, 0.0342, 0.0354, 0.0342, 0.0305, 0.0268]], // whisker pad
  [[0.908, 0.964], [0.909, 0.897], [0.0144, 0.0228, 0.0276, 0.0288, 0.0288, 0.0276, 0.0252, 0.0222]], // nose leather
  [[0.923, 0.954], [0.92, 0.902], [0.0094, 0.0153, 0.0189, 0.0201, 0.0201, 0.0189, 0.0165, 0.0145]],
];
const NOSE_TIP = [0, 0.93, 0.928];
const LIP = TRUNK.slice(15).map(([, B]) => B); // the upper lip line [z, y] (bottom of the head loops)
const lipY = (z) => { for (let i = 0; i + 1 < LIP.length; i++) { const [z0, y0] = LIP[i], [z1, y1] = LIP[i + 1]; if (z <= z1 || i + 2 === LIP.length) return y0 + (y1 - y0) * Math.max(0, Math.min(1, (z - z0) / (z1 - z0))); } return 0.9; };

// spine chain weights: each loop rides the bone whose segment its centre projects onto, blended across the joints
const CHAIN = ['pelvis', 'spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'head']; const CJ = CHAIN.map((n) => [J[n][2], J[n][1]]);
const CS = [0]; for (let i = 1; i < CJ.length; i++) CS.push(CS[i - 1] + Math.hypot(CJ[i][0] - CJ[i - 1][0], CJ[i][1] - CJ[i - 1][1]));
function chainW(z, y) {
  let best = 1e9, s = 0;
  for (let k = 0; k + 1 < CJ.length; k++) {
    const [az, ay] = CJ[k], [bz, by] = CJ[k + 1]; const dz = bz - az, dy = by - ay, L2 = dz * dz + dy * dy; let t = ((z - az) * dz + (y - ay) * dy) / L2; if (k > 0) t = Math.max(0, t); if (k + 2 < CJ.length) t = Math.min(1, t);
    const d = Math.hypot(z - az - dz * t, y - ay - dy * t); if (d < best) { best = d; s = CS[k] + t * Math.sqrt(L2); }
  }
  let k = 0; while (k + 1 < CS.length && s >= CS[k + 1]) k++; const hw = k >= 4 ? 0.035 : 0.06;
  if (k > 0 && s - CS[k] < hw) { const t = (s - CS[k]) / hw; return [[CHAIN[k], 0.5 + 0.5 * t], [CHAIN[k - 1], 0.5 - 0.5 * t]]; }
  if (k + 1 < CS.length && CS[k + 1] - s < hw) { const t = (CS[k + 1] - s) / hw; return [[CHAIN[k], 0.5 + 0.5 * t], [CHAIN[k + 1], 0.5 - 0.5 * t]]; }
  return [[CHAIN[k], 1]];
}
// the trunk's skin near the shoulder blade and thigh follows the leg a little, so a swinging leg drags its muscle along
function legMix(base) {
  return (p) => {
    const s = p[0] >= 0 ? 1 : -1, L = s > 0 ? '_L' : '_R', m = (q) => [q[0] * s, q[1], q[2]]; if (Math.abs(p[0]) < 0.03) return base;
    const fw = Math.max(0, 1 - segD(p, m(J.farm_L), m(J.fore_L)) / 0.085) * 0.55, hw = Math.max(0, 1 - segD(p, m(J.thigh_L), m(J.shin_L)) / 0.1) * 0.6;
    if (!fw && !hw) return base; const out = base.map(([b, w]) => [b, w * (1 - fw - hw)]); if (fw) out.push(['farm' + L, fw]); if (hw) out.push(['thigh' + L, hw]); return out;
  };
}

// ---------------------------------------------------------------- legs: loops [front [z, y], back [z, y], lateral centre, half-widths at F4, weights]
const F4 = [0.12, 0.36, 0.64, 0.88];
const FORE = [
  [[0.33, 0.8], [0.24, 0.79], 0.055, [0.012, 0.016, 0.016, 0.012], 'spine3'], // top of the shoulder blade (under the withers)
  [[0.4, 0.72], [0.25, 0.7], 0.072, [0.0187, 0.0262, 0.0262, 0.0168], [['spine3', 0.65], ['farm', 0.35]]], // scapula plane
  [[0.448, 0.6], [0.28, 0.6], 0.08, [0.0264, 0.0377, 0.0396, 0.0283], [['farm', 0.75], ['spine3', 0.25]]], // point of shoulder / triceps
  [[0.422, 0.515], [0.3, 0.5], 0.079, [0.029, 0.0387, 0.0397, 0.0319], 'farm'], // upper arm
  [[0.405, 0.43], [0.288, 0.418], 0.075, [0.0281, 0.0346, 0.0324, 0.0173], [['farm', 0.5], ['fore', 0.5]]], // elbow, the olecranon point behind
  [[0.402, 0.36], [0.338, 0.37], 0.071, [0.0268, 0.0354, 0.0317, 0.0195], 'fore'], // forearm muscle
  [[0.4, 0.22], [0.348, 0.22], 0.067, [0.0205, 0.0269, 0.0243, 0.0154], 'fore'],
  [[0.4, 0.145], [0.35, 0.14], 0.065, [0.0213, 0.0275, 0.0263, 0.0187], [['fore', 0.5], ['fpaw', 0.5]]], // wrist, the carpal pad behind
  [[0.414, 0.098], [0.364, 0.102], 0.064, [0.0187, 0.0238, 0.0225, 0.0163], 'fpaw'], // pastern, sloping forward
  [[0.432, 0.062], [0.368, 0.066], 0.064, [0.0216, 0.0288, 0.0288, 0.0204], 'fpaw'], // foot
  [[0.482, 0.036], [0.36, 0.042], 0.064, [0.032, 0.04, 0.037, 0.026], 'fpaw'], // toes
  [[0.484, 0.012], [0.364, 0.012], 0.064, [0.031, 0.039, 0.036, 0.024], 'fpaw'], // sole edge
];
const HIND = [
  [[-0.2594, 0.78], [-0.3978, 0.78], 0.06, [0.016, 0.02, 0.02, 0.016], 'pelvis'], // ilium (inside the croup)
  [[-0.2335, 0.69], [-0.4583, 0.7], 0.083, [0.0293, 0.0439, 0.0439, 0.0332], [['pelvis', 0.45], ['thigh', 0.55]]], // hip, the haunch
  [[-0.2162, 0.58], [-0.4497, 0.6], 0.092, [0.0378, 0.054, 0.054, 0.0378], 'thigh'], // thigh
  [[-0.2335, 0.46], [-0.4238, 0.49], 0.094, [0.0331, 0.0464, 0.0442, 0.0287], [['thigh', 0.6], ['shin', 0.4]]], // stifle in front, hamstring behind
  [[-0.2681, 0.38], [-0.4151, 0.39], 0.09, [0.0288, 0.0384, 0.0336, 0.0192], 'shin'], // gaskin
  [[-0.3286, 0.29], [-0.4324, 0.3], 0.086, [0.02, 0.0275, 0.0238, 0.0137], 'shin'],
  [[-0.3805, 0.21], [-0.4653, 0.215], 0.08, [0.0187, 0.025, 0.0225, 0.0125], [['shin', 0.5], ['hock', 0.5]]], // hock, the calcaneus point
  [[-0.3935, 0.15], [-0.4367, 0.15], 0.077, [0.0163, 0.0213, 0.02, 0.0137], 'hock'], // metatarsus
  [[-0.3892, 0.088], [-0.4281, 0.092], 0.075, [0.0163, 0.0213, 0.02, 0.0137], 'hock'],
  [[-0.3719, 0.058], [-0.4254, 0.064], 0.075, [0.0192, 0.0264, 0.0264, 0.018], 'hock'], // foot
  [[-0.3356, 0.035], [-0.4324, 0.04], 0.075, [0.0253, 0.0322, 0.031, 0.0207], 'hock'], // toes
  [[-0.3321, 0.012], [-0.4289, 0.012], 0.075, [0.0242, 0.031, 0.0299, 0.0196], 'hock'],
];
// ---------------------------------------------------------------- tail: centre line [z, y] and radius; a fluted bushy loop
const TAIL = [[-0.4324, 0.775, 0.03], [-0.4843, 0.766, 0.04], [-0.5275, 0.722, 0.05], [-0.5578, 0.652, 0.058], [-0.5777, 0.572, 0.064], [-0.5907, 0.49, 0.064], [-0.5984, 0.41, 0.058], [-0.601, 0.342, 0.046], [-0.5993, 0.288, 0.028]];
const TAIL_TIP = [0, 0.248, -0.597];
const TB = ['tail1', 'tail2', 'tail3', 'tail4'];
// ---------------------------------------------------------------- lower jaw loops [top [z, y], bottom [z, y], half-widths at F3]
const F3 = [0.1, 0.5, 0.82];
const JAW = [[[0.68, 0.9], [0.69, 0.862], [0.04, 0.045, 0.034]], [[0.74, 0.896], [0.745, 0.856], [0.036, 0.038, 0.029]], [[0.8, 0.897], [0.8, 0.861], [0.029, 0.03, 0.023]], [[0.855, 0.899], [0.855, 0.869], [0.025, 0.025, 0.019]], [[0.9, 0.9], [0.898, 0.88], [0.019, 0.018, 0.013]]];
const CHIN = [0, 0.89, 0.91];
const jawTop = (z) => { for (let i = 0; i + 1 < JAW.length; i++) { const [z0, y0] = JAW[i][0], [z1, y1] = JAW[i + 1][0]; if (z <= z1 || i + 2 === JAW.length) return y0 + (y1 - y0) * Math.max(0, Math.min(1, (z - z0) / (z1 - z0))); } return 0.9; };

const EYES = []; // eye frames found on the finished skull (for the painter and the eye lenses)
const EARS = []; // ear frames (base, up, forward) for the painter

function build(C) {
  // trunk + neck + head + muzzle: one tube
    let rings = TRUNK.map(([A, B, W, jag = 0], ri) => ({ pts: loop(A, B, 0, ri >= 16 ? F8H : F8, W.map((w, i) => (i % 2 && i < 7 ? w * (1 + jag) : w))).map((p, k) => (jag && k % 2 === 0 && k !== 0 && k !== 9 ? [p[0], p[1] - jag * 0.06, p[2] - jag * 0.12] : p)).map((p) => (ri >= 15 ? hx(p) : p)), w: legMix(chainW((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)) }));
  // the trunk gets an extra loop between each authored pair (Catmull-Rom through the loops), for a cleaner back and belly line
  const cr = (a, b, c, d, t) => a.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
  const dense = []; for (let i = 0; i < rings.length; i++) { dense.push(rings[i]); if (i < 10) { const a = rings[Math.max(0, i - 1)], b = rings[i], c = rings[i + 1], d = rings[Math.min(rings.length - 1, i + 2)]; const pts = b.pts.map((_, k) => cr(a.pts[k], b.pts[k], c.pts[k], d.pts[k], 0.5)); const m = pts.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]).map((v) => v / pts.length); dense.push({ pts, w: legMix(chainW(m[2], m[1])) }); } }
  rings = dense;
  C.loft(rings, { start: [0, 0.715, -0.49], end: hx(NOSE_TIP) });
  // lower jaw
  C.loft(JAW.map(([A, B, W]) => ({ pts: loop(A, B, 0, F3, W).map(hx), w: 'jaw' })), { start: 'flat', end: hx(CHIN) });
  // legs (built on the left, mirrored to the right)
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
    for (const T of [FORE, HIND]) {
      const R = T.map(([A, B, cx, W, w]) => { const pts = loop(A, B, cx, F4, W); return { pts: s > 0 ? pts : mir(pts), w: typeof w === 'string' ? (w.includes('spine') || w === 'pelvis' ? w : w + L) : w.map(([b, x]) => [b.includes('spine') || b === 'pelvis' ? b : b + L, x]) }; });
      const last = R[R.length - 1].pts; const cap = v3.mul(last.reduce((a, p) => v3.add(a, p), [0, 0, 0]), 1 / last.length); cap[1] = 0.001;
      C.loft(R, { start: 'flat', end: cap });
    }
  }
  // tail: fluted loops (alternate points pulled in) twisting a little, so the facets read as locks of fur
  const tr = TAIL.map(([z, y, r], i) => {
    const pz = TAIL[Math.max(0, i - 1)], nz = TAIL[Math.min(TAIL.length - 1, i + 1)]; const t = v3.norm([0, nz[1] - pz[1], nz[0] - pz[0]]); const u = v3.norm(v3.cross([1, 0, 0], t)); const c = [0, y, z];
    const pts = []; for (let j = 0; j < 10; j++) { const a = (j / 10) * Math.PI * 2 + i * 0.22; const k = j % 2 ? 0.8 : 1; pts.push(v3.add(c, [Math.cos(a) * r * k * 0.92, 0, 0], v3.mul(u, Math.sin(a) * r * k))); }
    // the bone that owns this loop: nearest tail joint at or before it, blended with the pelvis at the root
    let b = 0; for (let k = 0; k < TB.length; k++) if (y <= J[TB[k]][1] + 0.01) b = k; const w = i === 0 ? [['pelvis', 0.5], ['tail1', 0.5]] : [[TB[b], 0.75], [TB[Math.min(3, b + 1)], 0.25]];
    return { pts, w: i === 0 ? w : b === 3 ? 'tail4' : w };
  });
  C.loft(tr, { start: 'flat', end: TAIL_TIP });
  // ears: a cupped triangle, the open front facing forward and out
  for (const s of [1, -1]) {
    const L = s > 0 ? '_L' : '_R'; const o = [0.052 * s, 0.996, 0.674]; const up = v3.norm([0.42 * s, 1, -0.16]); let fw = v3.norm([0.34 * s, 0, 1]); fw = v3.norm(v3.sub(fw, v3.mul(up, v3.dot(fw, up)))); const lat = v3.mul(v3.cross(up, fw), s);
    const base = [[0.034, 0.008], [0.003, -0.002], [-0.029, 0.008], [-0.026, -0.01], [0, -0.018], [0.03, -0.011]];
    const H = [[0, 1.05, 1], [0.031, 0.98, 0.92], [0.057, 0.68, 0.66], [0.077, 0.34, 0.36]];
    const R = H.map(([h, sl, sd]) => ({ pts: base.map(([a, f]) => hx(v3.add(o, v3.mul(up, h), v3.mul(lat, a * sl), v3.mul(fw, f * sd)))), w: h ? 'ear' + L : [['ear' + L, 0.7], ['head', 0.3]], c: hx(v3.add(o, v3.mul(up, h), v3.mul(fw, -0.013 * sd))) }));
    C.loft(R, { end: hx(v3.add(o, v3.mul(up, 0.095), v3.mul(fw, -0.004))) });
    EARS.push({ o, up, fw, s });
  }
  // eyes: found on the skull by casting from inside the head out through the orbit
  for (const s of [1, -1]) {
    const o = hx([0, 0.99, 0.765]), d = v3.norm([s, 0.02, 0.32]); const t = C.ray(o, d); const c = v3.add(o, v3.mul(d, t)); const n = v3.norm([0.86 * s, 0.14, 0.5]);
    const a = v3.norm(v3.sub([0, 0.36, -1], v3.mul(n, v3.dot([0, 0.36, -1], n)))); const b = v3.mul(v3.cross(n, a), s); const ci = hxi({ x: c[0], y: c[1], z: c[2] }); EYES.push({ c, n, a, b, s, ca: [ci.x, ci.y, ci.z] });
  }
}

// ---------------------------------------------------------------- the pixel painter: fur clusters along the hair flow
const C_ = {
  grey: hex('#9b978f'), side: hex('#a69c8e'), buff: hex('#b89d7a'), cream: hex('#e4ddcf'), dark: hex('#2c2c31'), mid: hex('#6c6a68'), silver: hex('#b9c2ce'), tawny: hex('#a88a66'),
  black: hex('#18171b'), saddle: hex('#45464d'), nose: hex('#151518'), mouth: hex('#4c1a20'), tongue: hex('#9a4a52'), pad: hex('#28252a'), earIn: hex('#dcd3c4'), legIn: hex('#cdbfa6'), earDeep: hex('#3a3032'), stripe: hex('#3b3633'),
};
const SHD = [24, 27, 40], LIT = [246, 248, 252];
function ramp(col, L, out) { L = Math.round(Math.max(0, Math.min(1, L)) * 8) / 8; if (L < 0.5) { const t = (0.5 - L) * 1.25; for (let k = 0; k < 3; k++) out[k] = col[k] + (SHD[k] - col[k]) * t; } else { const t = (L - 0.5) * 0.75; for (let k = 0; k < 3; k++) out[k] = col[k] + (LIT[k] - col[k]) * t; } return out; }
const flow = (f) => { f = v3.norm(f); const s1 = v3.norm(v3.cross(f, Math.abs(f[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0])); return [f, s1, v3.cross(f, s1)]; };
const FLOW = { body: flow([0, -0.3, -1]), neck: flow([0, -0.6, -1]), head: flow([0, 0.18, -1]), jaw: flow([0, -0.1, -1]), leg: flow([0, -1, -0.12]), paw: flow([0, -1, 0.3]), tail: flow([0, -1, -0.2]), ear: flow([0, 1, 0]) };
const GROUP = { pelvis: 'body', spine1: 'body', spine2: 'body', spine3: 'body', neck1: 'neck', neck2: 'neck', head: 'head', jaw: 'jaw', ear_L: 'ear', ear_R: 'ear' };
for (const L of ['_L', '_R']) { for (const n of ['farm', 'fore', 'thigh', 'shin']) GROUP[n + L] = 'leg'; GROUP['fpaw' + L] = 'paw'; GROUP['hock' + L] = 'paw'; }
for (const n of TB) GROUP[n] = 'tail';
const TF = { u: 0, e: 0, h: 0, h2: 0, r: 0 };
/** the fur cluster under a texel: u = -1 root .. +1 tip along the flow, e = distance to the cluster border, h/h2 = cluster hashes */
function tuft(c, F, size, stretch) {
  const [f, s1, s2] = F; const C = K.cells3((c.x * f[0] + c.y * f[1] + c.z * f[2]) / (size * stretch), (c.x * s1[0] + c.y * s1[1] + c.z * s1[2]) / size, (c.x * s2[0] + c.y * s2[1] + c.z * s2[2]) / size);
  TF.u = ((c.x * f[0] + c.y * f[1] + c.z * f[2]) / (size * stretch) - C[2]) * 1.6; TF.r = Math.hypot((c.x * s1[0] + c.y * s1[1] + c.z * s1[2]) / size - C[3], (c.x * s2[0] + c.y * s2[1] + c.z * s2[2]) / size - C[4]);
  TF.e = C[1] - C[0]; TF.h = C[5]; TF.h2 = (C[5] * 7.31) % 1; return TF;
}
/** grizzled guard hair: a coherent dark saddle; black-tipped and silver-tipped locks only as accents (sd = how dark it runs) */
function grizzle(T, sd, sheen = true) { if (sheen && sd < 0.75 && T.u > 0.3 && T.h2 > 0.86 && T.r < 0.35) return C_.silver; if (sd > 0.8 && T.u > 0.1 && T.r < 0.45 && T.h < (sd - 0.6) * 0.9) return C_.dark; return sd > 0.7 ? C_.saddle : C_.mid; }
const near = (c, p, r) => Math.hypot(c.x - p[0], c.y - p[1], c.z - p[2]) < r;
function paint(c, o) {
  const g0 = GROUP[c.b] || 'body'; if (g0 === 'head' || g0 === 'jaw' || g0 === 'ear') c = hxi(c); const g = g0; const small = g === 'head' || g === 'jaw' || g === 'ear' || g === 'paw'; const T = tuft(c, FLOW[g], small ? 0.0095 : 0.016, g === 'head' ? 2.0 : 2.4); const side = c.x >= 0 ? 1 : -1; const inner = -c.nx * side;
  let col = C_.grey, L = 0.5 + (T.h - 0.5) * 0.04 + c.ny * 0.04; const jit = (T.h - 0.5) * 0.18;
  const stroke = T.r < 0.2 && T.u > -0.1 && T.u < 0.9 && T.h > 0.35 ? 1 : T.e < 0.075 && T.u < -0.15 ? -1 : 0; // a lit stroke down each lock, a dark parting where it overlaps the next
  o.ro = 0.92;
  if (g === 'body' || (g === 'leg' && c.y > 0.62 && inner < 0.3)) {
    const belly = -c.ny + jit, sd = c.ny + jit + (c.z > 0.12 && c.z < 0.42 ? 0.22 : 0) + (c.z < -0.42 ? 0.12 : 0);
    if (belly > 0.62) col = C_.cream; else if (belly > 0.28 || (c.y < 0.58 && belly > 0)) col = C_.buff;
    else if (sd > 0.32) col = grizzle(T, Math.min(1, (sd - 0.32) * 2 + 0.45)); else if (sd > 0.12) col = T.u > 0.3 && T.h2 > 0.72 && T.r < 0.4 ? C_.silver : C_.grey; else col = c.y < 0.62 ? C_.side : C_.grey;
    if (c.z < -0.45 && c.nz < -0.4 && c.y < 0.72 && col !== C_.dark) col = C_.cream; // pale breeches
  } else if (g === 'neck') {
    const sd = c.ny + jit - 0.05;
    if (c.ny + jit < -0.1 || (c.nz > 0.55 && c.y < 0.75)) col = C_.cream; else if (sd > 0.35) col = grizzle(T, 0.85); else col = c.ny < 0.1 && T.h > 0.55 ? C_.cream : C_.grey;
  } else if (g === 'head') {
    const ly = lipY(c.z); col = C_.grey;
    if (c.z > 0.904 && c.y > 0.909) { col = C_.nose; L = 0.42 + c.ny * 0.16; if (c.nz > 0.55 && Math.abs(Math.abs(c.x) - 0.008) < 0.0045 && Math.abs(c.y - 0.931) < 0.005) L = 0.12; o.ro = 0.35; ramp(col, L, o.col); return; }
    if (c.z > 0.7 && c.ny < -0.55 && Math.abs(c.x) < 0.014) { col = C_.mouth; L = 0.4 + ((c.z * 90) % 1 < 0.3 ? -0.08 : 0); ramp(col, L, o.col); return; } // palate
    if (c.z > 0.735 && (c.y < ly + 0.0065 || c.ny < -0.55)) { ramp(C_.black, 0.45, o.col); return; } // black lips
    let eyeD = 9; for (const e of EYES) eyeD = Math.min(eyeD, Math.hypot(c.x - e.ca[0], (c.y - e.ca[1]) * 1.25, c.z - e.ca[2]));
    if (eyeD < 0.0135) { ramp(C_.black, 0.4, o.col); return; } // the dark rim the eye is set in
    let brow = 9; for (const e of EYES) brow = Math.min(brow, Math.hypot((c.x - e.ca[0]) * 1.1, (c.y - e.ca[1] - 0.0135) * 1.7, c.z - e.ca[2] + 0.003));
    const tear = EYES.some((e) => e.s === side && c.z > e.ca[2] + 0.006 && c.z < e.ca[2] + 0.034 && Math.abs(c.y - (e.ca[1] - 0.004 - (c.z - e.ca[2] - 0.006) * 0.5)) < 0.003);
    if (c.y > 1.02 && Math.abs(c.z - 0.712) < 0.03) { const d1 = Math.hypot(c.x, c.z - 0.712), d2 = Math.hypot(c.x, c.z - 0.718); if (d1 < 0.017 && d2 > 0.0135) { col = C_.silver; o.em = [70, 82, 100]; ramp(col, 0.62, o.col); return; } } // Artemis' crescent
    if (brow < 0.0095) col = C_.cream;
    else if (tear) col = C_.stripe;
    else if ((c.z < 0.79 && c.y < 0.958 && Math.abs(c.nx) > 0.25) || (c.z >= 0.79 && c.y < ly + 0.03 && c.ny < 0.45) || c.ny < -0.3) col = T.h > 0.82 ? C_.grey : C_.cream; // pale cheeks and lips
    else if (c.z > 0.79 && c.ny > 0.3) col = T.h < 0.45 ? C_.mid : C_.tawny; // darker muzzle bridge
    else if (c.ny > 0.25) col = grizzle(T, 0.6, false);
  } else if (g === 'jaw') {
    const ty = jawTop(c.z);
    if (c.ny > 0.5 && Math.abs(c.x) < 0.012 && c.z < 0.888) { col = Math.abs(c.x) < 0.007 ? C_.tongue : C_.mouth; L = 0.45; } else if (c.y > ty - 0.006 || c.ny > 0.5) { col = C_.black; L = 0.45; } else col = C_.cream;
  } else if (g === 'ear') {
    const E = EARS.find((e) => e.s === side); const rel = v3.sub([c.x, c.y, c.z], E.o); const h = v3.dot(rel, E.up); const fwd = c.nx * E.fw[0] + c.ny * E.fw[1] + c.nz * E.fw[2];
    if (fwd > 0.3) { const lat = Math.abs(v3.dot(rel, v3.cross(E.up, E.fw))); col = h < 0.022 && lat < 0.012 ? C_.mid : C_.earIn; if (h > 0.075) col = C_.dark; }
    else col = h > 0.066 || fwd > 0.12 ? C_.dark : T.h > 0.6 ? C_.tawny : C_.grey;
  } else if (g === 'leg') {
    if (inner > 0.35) col = C_.legIn;
    else if (c.b.startsWith('fore') && c.nz > 0.6 && Math.abs(c.nx) < 0.3 && c.y > 0.17 && c.y < 0.33 - Math.abs(c.nx) * 0.2) col = C_.mid; // dark line down the front of the foreleg
    else if ((c.b.startsWith('thigh') || c.b.startsWith('shin')) && c.nz < -0.55) col = C_.cream; // pale hamstrings
    else col = c.y + jit * 0.25 > 0.5 ? C_.side : c.y + jit * 0.25 > 0.36 ? C_.tawny : C_.buff;
  } else if (g === 'paw') {
    col = inner > 0.35 ? C_.legIn : C_.buff;
    if (c.y < 0.075) {
      const cx = side * (c.b.startsWith('fpaw') ? 0.064 : 0.075); const lx = (c.x - cx) * side; col = inner > 0.3 || c.nz < -0.4 ? C_.legIn : C_.buff;
      if (c.ny < -0.6) { col = C_.pad; L = 0.4; }
      else if (c.nz > 0.25 && c.y < 0.05) { if ([-0.0125, 0, 0.0125].some((t) => Math.abs(lx - t) < 0.0022)) { col = C_.stripe; L = 0.45; } if (c.y < 0.02 && [-0.019, -0.0065, 0.0065, 0.019].some((t) => Math.abs(lx - t) < 0.004)) { col = C_.black; L = 0.55; } } // toes and claws
    }
  } else if (g === 'tail') {
    if (c.y < 0.33 + jit * 0.06) col = C_.black; else if (c.nz > 0.25 + jit) col = C_.buff; else col = grizzle(T, c.y > 0.66 && c.nz < -0.3 ? 0.95 : 0.6);
  }
  if (L > 0.3 && L < 0.7) L += stroke > 0 ? (col === C_.saddle || col === C_.dark || col === C_.black ? 0.04 : 0.08) : stroke * 0.11;
  ramp(col, L, o.col);
}

// ---------------------------------------------------------------- eyes: almond lenses set in the orbit, a pixel-painted amber iris
let EYE_MAT = null;
function eyeMat() {
  if (EYE_MAT) return EYE_MAT; const W = 24, H = 12; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); const im = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = ((x + 0.5) / W) * 2 - 1, v = ((y + 0.5) / H) * 2 - 1; const r = Math.hypot((x + 0.5 - 12.5) / 1, (y + 0.5 - 6.2) / 1); let c;
    const lid = Math.pow(Math.max(0, 1 - u * u), 0.6);
    if (Math.abs(v) > lid * 0.7 || Math.abs(u) > 0.86) c = [14, 12, 14]; // lids and corners
    else if (r < 2.1) c = [8, 6, 8]; // pupil
    else if (r < 4.9) c = r > 4.1 ? [104, 62, 20] : y > 6 ? [232, 172, 64] : [204, 140, 44]; // amber iris, lit from below, dark limbal ring
    else c = [46, 30, 22];
    if ((x === 10 && (y === 4 || y === 5)) || (x === 11 && y === 4)) c = [250, 246, 236]; // wet glint
    const p = (y * W + x) * 4; im.data[p] = c[0]; im.data[p + 1] = c[1]; im.data[p + 2] = c[2]; im.data[p + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  EYE_MAT = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color(0.5, 0.42, 0.3), emissiveIntensity: 0.3, roughness: 0.25, metalness: 0, flatShading: true });
  return EYE_MAT;
}
function eyeGeo(e) {
  const R = [[-1, -0.05], [-0.5, 0.72], [0.3, 0.92], [1, 0.24], [0.42, -0.7], [-0.42, -0.74]]; const hl = 0.0158 * HK, hh = 0.0088 * HK;
  const P = (u, v, lift) => v3.add(e.c, v3.mul(e.a, u * hl), v3.mul(e.b, v * hh), v3.mul(e.n, lift)); const pos = [], uv = [];
  for (let i = 0; i < 6; i++) {
    const [u0, v0] = R[i], [u1, v1] = R[(i + 1) % 6]; let tri = [[0, 0, 0.0034], [u0, v0, 0.0012], [u1, v1, 0.0012]]; const p = tri.map(([u, v, l]) => P(u, v, l));
    if (v3.dot(v3.cross(v3.sub(p[1], p[0]), v3.sub(p[2], p[0])), e.n) < 0) tri = [tri[0], tri[2], tri[1]];
    for (const [u, v, l] of tri) { pos.push(...P(u, v, l)); uv.push((u + 1) / 2, (v + 1) / 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

const A = () => cageAsset('wolf', { bones: BONES, build, paint, atlas: 512, maxChart: 0.02, woundScale: 0.8, woundOk: (p, b) => !['head', 'jaw', 'ear_L', 'ear_R', 'fpaw_L', 'fpaw_R', 'hock_L', 'hock_R'].includes(b) && p[1] > 0.14 });

// ---------------------------------------------------------------- motion
const CLIPS = {
  attack: [[0, {}],
    [0.24, { _pos: [0, -0.055, -0.13], pelvis: [-0.06, 0, 0], spine1: [0.05, 0, 0], spine3: [0.03, 0, 0], neck1: [0.3, 0, 0], neck2: [0.08, 0, 0], head: [-0.2, 0, 0], jaw: [0.14, 0, 0], ear_L: [-0.7, 0, 0.25], ear_R: [-0.7, 0, -0.25],
      farm_L: [0.26, 0, 0], farm_R: [0.22, 0, 0], fore_L: [-0.5, 0, 0], fore_R: [-0.46, 0, 0], fpaw_L: [0.24, 0, 0], fpaw_R: [0.24, 0, 0], thigh_L: [-0.62, 0, 0], thigh_R: [-0.66, 0, 0], shin_L: [0.92, 0, 0], shin_R: [0.96, 0, 0], hock_L: [-0.5, 0, 0], hock_R: [-0.52, 0, 0], tail1: [0.35, 0, 0], tail2: [0.15, 0, 0] }],
    [0.36, { _pos: [0, 0.13, 0.3], pelvis: [-0.1, 0, 0], spine1: [-0.05, 0, 0], neck1: [-0.1, 0, 0], head: [-0.12, 0, 0], jaw: [0.85, 0, 0], ear_L: [-0.8, 0, 0.3], ear_R: [-0.8, 0, -0.3],
      farm_L: [-1.05, 0, 0], farm_R: [-0.95, 0, 0], fore_L: [-0.25, 0, 0], fore_R: [-0.3, 0, 0], thigh_L: [0.65, 0, 0], thigh_R: [0.6, 0, 0], shin_L: [-0.2, 0, 0], shin_R: [-0.2, 0, 0], hock_L: [0.35, 0, 0], hock_R: [0.3, 0, 0], tail1: [-0.1, 0, 0] }],
    [0.44, { _pos: [0, 0.04, 0.5], pelvis: [-0.03, 0, 0], neck1: [0.16, 0, 0], head: [0.2, 0.1, 0.12], jaw: [0.0, 0, 0], ear_L: [-0.6, 0, 0], ear_R: [-0.6, 0, 0], farm_L: [-0.55, 0, 0], farm_R: [-0.45, 0, 0], fore_L: [-0.1, 0, 0], thigh_L: [0.3, 0, 0], thigh_R: [0.3, 0, 0] }],
    [0.56, { _pos: [0, -0.02, 0.44], neck1: [0.2, 0, 0], neck2: [0, -0.16, 0], head: [0.22, -0.32, -0.3], jaw: [0.05, 0, 0], ear_L: [-0.5, 0, 0], ear_R: [-0.5, 0, 0], farm_L: [-0.2, 0, 0], thigh_L: [0.15, 0, 0], thigh_R: [0.2, 0, 0] }], // the shake
    [0.66, { _pos: [0, -0.03, 0.42], neck1: [0.2, 0, 0], neck2: [0, 0.16, 0], head: [0.22, 0.32, 0.3], jaw: [0.05, 0, 0], ear_L: [-0.5, 0, 0], ear_R: [-0.5, 0, 0], thigh_L: [0.2, 0, 0], thigh_R: [0.15, 0, 0] }],
    [0.76, { _pos: [0, -0.03, 0.4], neck1: [0.18, 0, 0], neck2: [0, -0.1, 0], head: [0.18, -0.2, -0.2], jaw: [0.04, 0, 0], ear_L: [-0.4, 0, 0], ear_R: [-0.4, 0, 0] }],
    [0.98, { _pos: [0, 0, 0.12], neck1: [0.06, 0, 0], ear_L: [-0.15, 0, 0], ear_R: [-0.15, 0, 0], farm_R: [-0.2, 0, 0], thigh_L: [-0.15, 0, 0] }], [1.15, {}]],
  cast: [[0, {}], [0.3, { pelvis: [0.06, 0, 0], neck1: [-0.55, 0, 0], neck2: [-0.3, 0, 0], head: [-0.5, 0, 0], jaw: [0.6, 0, 0], ear_L: [-0.3, 0, 0], ear_R: [-0.3, 0, 0], tail1: [0.15, 0, 0] }], [0.9, { neck1: [-0.5, 0, 0], head: [-0.45, 0, 0], jaw: [0.5, 0, 0] }], [1.3, {}]],
  hurt: [[0, {}], [0.08, { _pos: [0, 0.02, -0.16], pelvis: [-0.06, 0, 0.05], spine2: [-0.1, 0.15, 0.08], neck1: [-0.25, 0.3, 0], head: [-0.3, 0.4, 0.2], jaw: [0.4, 0, 0], ear_L: [-0.9, 0, 0.3], ear_R: [-0.9, 0, -0.3], tail1: [-0.5, 0, 0], thigh_L: [-0.3, 0, 0], thigh_R: [-0.25, 0, 0], shin_L: [0.3, 0, 0], shin_R: [0.25, 0, 0], farm_L: [0.2, 0, 0] }],
    [0.3, { _pos: [0, -0.02, -0.06], head: [0.12, -0.12, 0], ear_L: [-0.5, 0, 0], ear_R: [-0.5, 0, 0], tail1: [-0.35, 0, 0], thigh_L: [-0.12, 0, 0], shin_L: [0.12, 0, 0] }], [0.65, {}]],
  die: [[0, {}], [0.15, { neck1: [-0.3, 0.3, 0], head: [-0.4, 0.4, 0.2], jaw: [0.5, 0, 0], ear_L: [-0.8, 0, 0], ear_R: [-0.8, 0, 0], thigh_L: [-0.2, 0, 0] }], [0.45, { farm_L: [0.5, 0, 0.2], farm_R: [0.5, 0, -0.2], thigh_L: [-0.6, 0, 0.3], thigh_R: [-0.6, 0, -0.3], neck1: [0.2, 0, 0], head: [0.3, 0, 0], jaw: [0.35, 0, 0] }],
    [0.8, { farm_L: [-0.3, 0, 0.3], farm_R: [0.3, 0, -0.3], fore_L: [-0.4, 0, 0], thigh_L: [-0.3, 0, 0.3], thigh_R: [0.3, 0, -0.3], neck1: [-0.2, 0.4, 0], head: [0.1, 0.3, 0.3], jaw: [0.4, 0, 0], tail1: [0.4, 0, 0], tail2: [0.3, 0, 0] }]],
};
const SPEC = {
  id: 'wolf', bones: BONES, height: 1.2, scale: 1.12, asset: A, clips: CLIPS, impact: 0.44, lungeK: 0.06,
  follow: { neck2: [24, 0.5], head: [20, 0.42], ear_L: [11, 0.28], ear_R: [11, 0.28], jaw: [20, 0.32], tail1: [7, 0.32], tail2: [6.5, 0.3], tail3: [6, 0.28], tail4: [5.5, 0.26] },
  props(ctx) {
    const fang = K.uvMat('wolf-fang', 16, 32, (u, v, o) => K.tone(hex('#efe6d2'), K.band(0.64 + Math.cos(u * 6.28) * 0.16 - v * 0.2, 3), o.col));
    const parts = [];
    for (const s of [-1, 1]) {
      parts.push([curved(hx([0.0205 * s, 0.905, 0.893]), [0.08 * s, -1, 0.06], 0.024 * HK, 0.0055 * HK, [0, 0, -0.003], 3, 4), 'head'], [curved(hx([0.0165 * s, 0.894, 0.898]), [0.05 * s, 1, 0.05], 0.019 * HK, 0.005 * HK, [0, 0, 0.002], 3, 4), 'jaw']); // canines
      for (const z of [0.85, 0.815]) parts.push([curved(hx([0.023 * s, 0.904, z]), [0, -1, 0], 0.008 * HK, 0.0045 * HK, [0, 0, 0], 3, 4), 'head'], [curved(hx([0.02 * s, 0.894, z + 0.012]), [0, 1, 0], 0.006 * HK, 0.0035 * HK, [0, 0, 0], 3, 4), 'jaw']); // carnassial row
    }
    rigidSkinned(ctx.B, parts, ctx.own(fang), ctx.model);
    rigidSkinned(ctx.B, EYES.map((e) => [eyeGeo(e), 'head']), ctx.own(eyeMat()), ctx.model);
  },
  idle(P, t, st) {
    const br = Math.sin(t * 2.1), sw = Math.sin(t * 0.55), shift = Math.sin(t * 0.37);
    // weight: a slow side-to-side settle between the forelegs, breathing through the ribs, a low, watchful head carriage
    add(P, 'pelvis', 0, shift * 0.025, shift * 0.02); add(P, 'spine2', br * 0.014); add(P, 'spine3', -br * 0.01, sw * 0.03, -shift * 0.015);
    add(P, 'neck1', 0.2 + Math.sin(t * 0.7) * 0.04, Math.sin(t * 0.45) * 0.12); add(P, 'head', -0.1 + Math.sin(t * 0.9) * 0.03, Math.sin(t * 0.45 + 0.6) * 0.12, Math.sin(t * 0.3) * 0.06);
    add(P, 'jaw', 0.015 + Math.max(0, br) * 0.025 + (st.talk > 0 ? Math.abs(Math.sin(t * 16)) * 0.4 : 0)); // panting
    for (let i = 1; i <= 4; i++) add(P, 'tail' + i, 0.06, Math.sin(t * 1.6 - i * 0.6) * 0.05 * i, 0);
    add(P, 'ear_L', -Math.max(0, Math.sin(t * 0.8) - 0.92) * 5, 0, 0); add(P, 'ear_R', -Math.max(0, Math.sin(t * 0.7 + 2) - 0.92) * 5, 0, 0);
    add(P, 'farm_L', shift * 0.03); add(P, 'farm_R', -shift * 0.03); add(P, 'fore_L', -Math.max(0, shift) * 0.04); add(P, 'fore_R', -Math.max(0, -shift) * 0.04);
  },
  gait(P, g, a) {
    for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, Math.sin(g + ph) * 0.55 * a);
    add(P, 'fore_L', -Math.max(0, Math.cos(g)) * 0.75 * a); add(P, 'fore_R', -Math.max(0, -Math.cos(g)) * 0.75 * a); add(P, 'shin_L', Math.max(0, -Math.cos(g)) * 0.35 * a); add(P, 'shin_R', Math.max(0, Math.cos(g)) * 0.35 * a);
    add(P, 'hock_L', -Math.max(0, -Math.cos(g)) * 0.5 * a); add(P, 'hock_R', -Math.max(0, Math.cos(g)) * 0.5 * a);
    const bob = Math.abs(Math.sin(g)); add(P, '_pos', 0, (bob - 0.5) * 0.025 * a, 0); add(P, 'neck1', (0.5 - bob) * 0.06 * a); add(P, 'spine3', 0, 0, Math.sin(g) * 0.03 * a);
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.12, rot: 1.38, lift: 0.08, slide: 0.05, t0: 0.3, t1: 0.62 }),
};
export const createWolf = (seed) => createGeneric(SPEC, seed);
export const warmWolf = () => void A();
