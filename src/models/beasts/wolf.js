// Hound of Artemis: a big grey wolf (0.85 m at the withers), HAND-BUILT as an authored low-poly cage the way a modeller
// would: edge loops placed on real wolf anatomy (deep narrow keel chest, tucked loin, withers above the croup, long
// digitigrade legs with the elbow, stifle and hock where they belong, a long muzzle with a clear stop, wide zygomatic
// arches, upright triangular ears, a thick ruff, a low bushy tail), bridged into flat-shaded facets (no sculpt, no remesh).
// The pixel page is painted calm and painterly: big coherent colour masses with soft stepped edges (a grizzled saddle,
// pale cheeks / throat / belly, grey leg fronts with tan backs), deliberate fur locks only where the saddle and the ruff
// meet the paler coat. Attack: crouch, spring, bite with a head shake, recover.
// The cage builder below (quadCage) is shared: the Teumessian fox is this wolf warped to fox proportions, and the raccoon
// and the Erymanthian boar are built from their own tables with it.
import { K, hex, cageAsset, createGeneric, curved, rigidSkinned, add, fallSide, THREE } from './kit.js';

// ---------------------------------------------------------------- small helpers (shared with the fox, raccoon and boar)
export const v3 = { add: (...a) => a.reduce((s, b) => [s[0] + b[0], s[1] + b[1], s[2] + b[2]]), mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } };
export const mir = (pts) => pts.map(([x, y, z]) => [-x, y, z]);
export const segD = (p, a, b) => { const ab = v3.sub(b, a); const t = Math.max(0, Math.min(1, v3.dot(v3.sub(p, a), ab) / v3.dot(ab, ab))); return Math.hypot(...v3.sub(p, v3.add(a, v3.mul(ab, t)))); };
export const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** an edge loop from two silhouette points A (top / front) and B (bottom / back), each [z, y], about lateral centre cx:
 *  half-widths W at fractions F along A->B down the +x side, back up the -x side (Wi: other-side widths) */
export function loop(A, B, cx, F, W, Wi = W) {
  const at = (t) => [A[1] + (B[1] - A[1]) * t, A[0] + (B[0] - A[0]) * t];
  const pts = [[cx, A[1], A[0]]];
  F.forEach((t, i) => { const [y, z] = at(t); pts.push([cx + W[i], y, z]); });
  pts.push([cx, B[1], B[0]]);
  for (let i = F.length - 1; i >= 0; i--) { const [y, z] = at(F[i]); pts.push([cx - Wi[i], y, z]); }
  return pts;
}
export const F8 = [0.05, 0.15, 0.28, 0.42, 0.56, 0.7, 0.83, 0.94], F8H = [0.05, 0.15, 0.28, 0.42, 0.56, 0.7, 0.86, 0.985], F4 = [0.12, 0.36, 0.64, 0.88], F3 = [0.1, 0.5, 0.82];

// ---------------------------------------------------------------- calm painterly pixel painting
const SHD = [24, 27, 40], LIT = [246, 248, 252];
/** shade colour col to light L (0..1, quantised to 8 steps: cool shadow below 0.5, cool light above) into out */
export function ramp(col, L, out) { L = Math.round(Math.max(0, Math.min(1, L)) * 8) / 8; if (L < 0.5) { const t = (0.5 - L) * 1.25; for (let k = 0; k < 3; k++) out[k] = col[k] + (SHD[k] - col[k]) * t; } else { const t = (L - 0.5) * 0.75; for (let k = 0; k < 3; k++) out[k] = col[k] + (LIT[k] - col[k]) * t; } return out; }
export const flow = (f) => { f = v3.norm(f); const s1 = v3.norm(v3.cross(f, Math.abs(f[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0])); return [f, s1, v3.cross(f, s1)]; };
const TF = { u: 0, e: 0, h: 0, h2: 0, r: 0 };
/** the fur lock under a texel: u = -1 root .. +1 tip along the flow, r = distance from the lock's axis, e = distance to its border, h/h2 = hashes */
export function tuft(c, F, size, stretch) {
  const [f, s1, s2] = F; const C = K.cells3((c.x * f[0] + c.y * f[1] + c.z * f[2]) / (size * stretch), (c.x * s1[0] + c.y * s1[1] + c.z * s1[2]) / size, (c.x * s2[0] + c.y * s2[1] + c.z * s2[2]) / size);
  TF.u = ((c.x * f[0] + c.y * f[1] + c.z * f[2]) / (size * stretch) - C[2]) * 1.6; TF.r = Math.hypot((c.x * s1[0] + c.y * s1[1] + c.z * s1[2]) / size - C[3], (c.x * s2[0] + c.y * s2[1] + c.z * s2[2]) / size - C[4]);
  TF.e = C[1] - C[0]; TF.h = C[5]; TF.h2 = (C[5] * 7.31) % 1; return TF;
}
/** smooth low-frequency noise 0..1 (s = features per metre) for big, calm colour masses */
export const lowN = (c, s, o = 0) => K.vnoise(c.x * s + 17.1 + o, c.y * s + 5.3, c.z * s + 9.7 - o);
const MQ = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]; let mqi = 0;
/** a soft-stepped mix of colours a -> b (t 0..1 quantised to n steps) */
export function mixq(a, b, t, n = 3) { t = Math.round(Math.max(0, Math.min(1, t)) * n) / n; const o = MQ[mqi = (mqi + 1) & 3]; for (let k = 0; k < 3; k++) o[k] = a[k] + (b[k] - a[k]) * t; return o; }
export const FE = { part: false };
/** a feathered border: within bw of threshold th, whole elongated fur locks cross the border as deliberate strokes
 *  (returns the shifted value; FE.part marks the thin dark parting under a lock) */
export function feather(v, th, bw, c, F, size, stretch = 2.6) {
  FE.part = false; if (Math.abs(v - th) > bw) return v; const T = tuft(c, F, size, stretch);
  FE.part = T.e < 0.05 && T.u < -0.25;
  return T.r < 0.36 && T.u > -0.8 && T.u < 0.85 ? v + (T.h - 0.5) * bw * 2.4 : v;
}

// ---------------------------------------------------------------- detail pass helpers (secondary loops, claws, hand-painted locks)
const crp = (a, b, c, d, t) => a.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
const wList = (w) => (typeof w === 'string' ? [[w, 1]] : w);
/** an extra loop between each authored pair of a limb's loops (Catmull-Rom through them): cleaner knees and hocks, same silhouette */
export function densify(R) {
  const out = [];
  for (let i = 0; i < R.length; i++) {
    out.push(R[i]); if (i + 1 >= R.length) break; const a = R[Math.max(0, i - 1)], b = R[i], c = R[i + 1], d = R[Math.min(R.length - 1, i + 2)];
    const pts = b.pts.map((_, k) => crp(a.pts[k], b.pts[k], c.pts[k], d.pts[k], 0.5));
    let w = b.w; if (typeof b.w !== 'function' && typeof c.w !== 'function' && b.w !== c.w) { const m = new Map(); for (const [n, x] of [...wList(b.w), ...wList(c.w)]) m.set(n, (m.get(n) || 0) + x * 0.5); w = [...m]; }
    out.push({ pts, w, c: b.c && c.c ? v3.mul(v3.add(b.c, c.c), 0.5) : undefined });
  }
  return out;
}
const CLAW_MATS = {};
/** keratin: a dark quick at the root, a paler worn point, a lit ridge along the top (pixel steps, never a gradient) */
export function clawMat(key, dark = [30, 26, 26], pale = [150, 138, 118]) {
  return CLAW_MATS[key] ||= K.uvMat('claw-' + key, 8, 16, (u, v, o) => { const t = Math.round(Math.min(1, Math.max(0, (v - 0.35) / 0.6)) * 3) / 3; const col = [0, 1, 2].map((k) => dark[k] + (pale[k] - dark[k]) * t * t); const ridge = Math.abs(u - 0.25) < 0.13; K.tone(col, K.band(ridge ? 0.72 : u > 0.5 ? 0.38 : 0.55, 3), o.col); o.ro = 0.35; });
}
/** rigid claw parts for rigidSkinned from a quadCage's found claw sites: o { len, r, down, splay, hook, flat } (final space) */
export function clawParts(Q, o = {}) {
  const len = o.len ?? 0.02, r = o.r ?? 0.0042;
  return Q.CLAWS.map((c) => { const L = len * (c.fore ? 1 : 0.88) * (Math.abs(c.lat) > (o.outer ?? 0.015) ? 0.85 : 1); const dir = v3.norm([c.s * c.lat * (o.splay ?? 2.5), -(o.down ?? 0.55), 1]);
    return [curved(c.p, dir, L, r, [0, -L * (o.hook ?? 0.4), 0], 8, 6, o.flat ?? 1.5), c.bone]; });
}
const LIT2 = [252, 250, 244], SHD2 = [14, 16, 30];
const hsh = (n, k) => { const h = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return h - Math.floor(h); };
/** a per-texel pass after a painter: hand-painted locks over the calm colour masses. Every lock gets a lit crown toward its tip and
 *  a cool dark root/parting, the odd darker guard lock, and earth on the lower legs. GROUP: bone -> group (quadCage's);
 *  o: { size, stretch, dirs {group: flow dir}, k {group: size mul}, skip(c, g, out), tip, root, dirt (y), minRo, guard } */
export function furDetail(GROUP, o = {}) {
  const dirs = { body: [0, -0.3, -1], neck: [0, -0.6, -1], head: [0, 0.12, -1], jaw: [0, -0.2, -1], ear: [0, 1, 0], leg: [0, -1, -0.12], paw: [0, -1, 0.15], tail: [0, -1, -0.3], ...(o.dirs || {}) };
  const FL = {}; for (const k in dirs) FL[k] = flow(dirs[k]);
  const size = o.size ?? 0.022, st = o.stretch ?? 2.2, tipK = o.tip ?? 0.16, rootK = o.root ?? 0.2, dirtY = o.dirt ?? 0, minRo = o.minRo ?? 0.8, guard = o.guard ?? 0.9, Q = [0, 0, 0];
  return (c, out) => {
    if (out.ro < minRo || out.em) return; const g = GROUP[c.b] || 'body'; if (o.skip?.(c, g, out)) return;
    const F = FL[g] || FL.body, sz = size * (o.k?.[g] ?? 1), q = out.col; Q[0] = q[0]; Q[1] = q[1]; Q[2] = q[2];
    // staggered rows of pointed locks along the flow (a fixed across-axis per region, so the pattern never swims): each lock's
    // tapering tip catches the light, a thin cool shadow tucks its root under the lock before it
    const [f, s1, s2] = F; const ac = Math.abs(c.nx * s1[0] + c.ny * s1[1] + c.nz * s1[2]) < Math.abs(c.nx * s2[0] + c.ny * s2[1] + c.nz * s2[2]) ? s1 : s2;
    const B = (c.x * ac[0] + c.y * ac[1] + c.z * ac[2]) / sz, row = Math.floor(B), fb = B - row - 0.5, hr = hsh(row, 7.1);
    const a = (c.x * f[0] + c.y * f[1] + c.z * f[2]) / (sz * st) + (row & 1) * 0.5 + hr * 0.35, li = Math.floor(a), t = a - li, h = hsh(row * 31 + li, 3.3), af = Math.abs(fb + (h - 0.5) * 0.25);
    // irregular like a painter's: each lock its own width and length, some left unpainted, and the strokes gathered in clumps (calm gaps between)
    const h2 = hsh(row * 17 + li, 9.7), w0 = (o.w ?? 0.36) * (0.65 + h2 * 0.6), tl = 0.28 + h * 0.3, clump = lowN(c, o.clump ?? 9, 3) > 0.36;
    let d = 0; if (t > tl && af < w0 * (1 - t) / (1 - tl)) d = h > guard || h2 < 0.22 || !clump ? 0 : 1; else if (t < 0.12 && af < w0 * 0.85 && h2 > 0.3) d = -1;
    const lum = (Q[0] * 0.3 + Q[1] * 0.59 + Q[2] * 0.11) / 255;
    if (d > 0) for (let k = 0; k < 3; k++) Q[k] += (LIT2[k] - Q[k]) * tipK * (1.25 - lum * 0.6); else if (d < 0) for (let k = 0; k < 3; k++) Q[k] += (SHD2[k] - Q[k]) * rootK * (1.05 - lum * 0.75);
    if (dirtY && c.y < dirtY && (g === 'leg' || g === 'paw')) { const t = Math.round(Math.min(1, (dirtY - c.y) / dirtY + (lowN(c, 22) - 0.5) * 0.9) * 2) / 2; if (t > 0) for (let k = 0; k < 3; k++) Q[k] += ([70, 58, 46][k] - Q[k]) * 0.3 * t; }
    out.col = Q;
  };
}

/** a per-texel pass for hides: hand-placed scales (or chitin granules, amphibian pores). Each scale has a lit leading rim, a shaded
 *  lower lip and a thin dark seam where the next overlaps it; a few scales sit a shade off. o: { size, sy (vertical squash),
 *  seam, tip, root, skip(c, out), kind: 'scale' | 'pits' (sparse dark pits with a lit lower rim: chitin, glossy amphibian skin) } */
export function scaleDetail(o = {}) {
  const size = o.size ?? 0.018, sy = o.sy ?? 0.8, seam = o.seam ?? 0.06, tipK = o.tip ?? 0.13, rootK = o.root ?? 0.26, Q = [0, 0, 0];
  return (c, out) => {
    if (out.em || out.me > 0.3 || o.skip?.(c, out)) return; const q = out.col; Q[0] = q[0]; Q[1] = q[1]; Q[2] = q[2];
    const C = K.cells3(c.x / size, c.y / (size * sy), c.z / size), e = C[1] - C[0], dy = c.y / (size * sy) - C[3]; let lit = 0, dk = 0;
    if (o.kind === 'pits') { if (C[5] < (o.dens ?? 0.35) && C[0] < 0.2) { if (dy > -0.05) dk = rootK; else lit = tipK; } }
    else { if (e < seam) dk = rootK * (dy < 0 ? 1 : 0.6); else if (dy > 0.16 && C[0] < 0.45) lit = tipK; else if (dy < -0.26) dk = rootK * 0.4; if (!dk && !lit) { if (C[5] > 0.86) lit = tipK * 0.5; else if (C[5] < 0.1) dk = rootK * 0.3; } }
    if (lit) for (let k = 0; k < 3; k++) Q[k] += (LIT2[k] - Q[k]) * lit; else if (dk) for (let k = 0; k < 3; k++) Q[k] += (SHD2[k] - Q[k]) * dk;
    out.col = Q;
  };
}

// ---------------------------------------------------------------- the shared quadruped cage
/** D: { bones(hx) -> rows (authored), tailBones rows (final space), HK, HJ (head scale about the head joint), warp(p) (optional
 *  final-shape warp), chain, chainHw [body, neck], legMix {fr, fk, hr, hk}, trunk rows [A, B, W8, jag], hxFrom, lipFrom, dense,
 *  trunkStart, nose, jaw {rows, chin}, fore / hind rows [front, back, cx, W4, weights], tail {rows [z, y, r], tip, bones, n, flute,
 *  twist, squash}, ears {o, up, fw, base, H, tip, depth}, eyes {from, dir, n, up, size} }.
 *  Returns { BONES, J, hx, hxi, W, unW, build, EYES, EARS, GROUP, place } */
export function quadCage(D) {
  const HK = D.HK ?? 1, HJ = D.HJ;
  const hx = (p) => [p[0] * HK, HJ[1] + (p[1] - HJ[1]) * HK, HJ[2] + (p[2] - HJ[2]) * HK];
  const hxi = (c) => ({ ...c, x: c.x / HK, y: HJ[1] + (c.y - HJ[1]) / HK, z: HJ[2] + (c.z - HJ[2]) / HK });
  const W = D.warp || ((p) => p);
  const unW = D.warp ? (c) => { let p = [c.x, c.y, c.z]; for (let i = 0; i < 10; i++) { const q = W(p); p = [p[0] + c.x - q[0], p[1] + c.y - q[1], p[2] + c.z - q[2]]; } return { ...c, x: p[0], y: p[1], z: p[2] }; } : (c) => c;
  const BONES = D.bones(hx).map(([n, par, p]) => [n, par, W(p)]); for (const r of D.tailBones) BONES.push(r);
  const J = Object.fromEntries(BONES.map(([n, , p]) => [n, p]));
  const place = (p) => W(hx(p)); // an authored head-space point in the final shape (teeth, tusks)
  // spine chain weights: each loop rides the bone whose segment its centre projects onto, blended across the joints
  const CHAIN = D.chain || ['pelvis', 'spine1', 'spine2', 'spine3', 'neck1', 'neck2', 'head']; const CJ = CHAIN.map((n) => [J[n][2], J[n][1]]);
  const CS = [0]; for (let i = 1; i < CJ.length; i++) CS.push(CS[i - 1] + Math.hypot(CJ[i][0] - CJ[i - 1][0], CJ[i][1] - CJ[i - 1][1]));
  const [hwB, hwN] = D.chainHw || [0.06, 0.035];
  function chainW(z, y) {
    let best = 1e9, s = 0;
    for (let k = 0; k + 1 < CJ.length; k++) {
      const [az, ay] = CJ[k], [bz, by] = CJ[k + 1]; const dz = bz - az, dy = by - ay, L2 = dz * dz + dy * dy; let t = ((z - az) * dz + (y - ay) * dy) / L2; if (k > 0) t = Math.max(0, t); if (k + 2 < CJ.length) t = Math.min(1, t);
      const d = Math.hypot(z - az - dz * t, y - ay - dy * t); if (d < best) { best = d; s = CS[k] + t * Math.sqrt(L2); }
    }
    let k = 0; while (k + 1 < CS.length && s >= CS[k + 1]) k++; const hw = k >= 4 ? hwN : hwB;
    if (k > 0 && s - CS[k] < hw) { const t = (s - CS[k]) / hw; return [[CHAIN[k], 0.5 + 0.5 * t], [CHAIN[k - 1], 0.5 - 0.5 * t]]; }
    if (k + 1 < CS.length && CS[k + 1] - s < hw) { const t = (CS[k + 1] - s) / hw; return [[CHAIN[k], 0.5 + 0.5 * t], [CHAIN[k + 1], 0.5 - 0.5 * t]]; }
    return [[CHAIN[k], 1]];
  }
  // the trunk's skin over the shoulder and haunch follows the leg, so a swinging leg drags its muscle along (no lifting panel)
  const LM = { fr: 0.085, fk: 0.45, hr: 0.1, hk: 0.6, ...(D.legMix || {}) };
  const legMix = (base) => (p) => {
    const s = p[0] >= 0 ? 1 : -1, L = s > 0 ? '_L' : '_R', m = (q) => [q[0] * s, q[1], q[2]]; if (Math.abs(p[0]) < 0.03) return base;
    const fw = Math.max(0, 1 - segD(p, m(J.farm_L), m(J.fore_L)) / LM.fr) * LM.fk, hw = Math.max(0, 1 - segD(p, m(J.thigh_L), m(J.shin_L)) / LM.hr) * LM.hk;
    if (!fw && !hw) return base; const out = base.map(([b, w]) => [b, w * (1 - fw - hw)]); if (fw) out.push(['farm' + L, fw]); if (hw) out.push(['thigh' + L, hw]); return out;
  };
  const GROUP = { jaw: 'jaw', ear_L: 'ear', ear_R: 'ear' };
  for (const n of CHAIN) GROUP[n] = n === 'head' ? 'head' : n.startsWith('neck') ? 'neck' : 'body';
  for (const L of ['_L', '_R']) { for (const n of ['farm', 'fore', 'thigh', 'shin']) GROUP[n + L] = 'leg'; GROUP['fpaw' + L] = 'paw'; GROUP['hock' + L] = 'paw'; }
  for (const n of D.tail.bones) GROUP[n] = 'tail';
  const EYES = [], EARS = [], CLAWS = [];
  function build(C) {
    const hxFrom = D.hxFrom ?? 99, lipFrom = D.lipFrom ?? 99;
    // trunk + neck + head + muzzle: one tube
    let rings = D.trunk.map(([A, B, Wd, jag = 0], ri) => {
      const F = ri >= lipFrom ? F8H : F8; const ph = (p) => W(ri >= hxFrom ? hx(p) : p);
      const pts = loop(A, B, 0, F, Wd.map((w, i) => (i % 2 && i < 7 ? w * (1 + jag) : w))).map((p, k) => (jag && k % 2 === 0 && k !== 0 && k !== 9 ? [p[0], p[1] - jag * 0.06, p[2] - jag * 0.12] : p)).map(ph);
      const m = ph([0, (A[1] + B[1]) / 2, (A[0] + B[0]) / 2]); return { pts, w: legMix(chainW(m[2], m[1])) };
    });
    // the trunk gets an extra loop between each authored pair (Catmull-Rom through the loops), for a cleaner back and belly line
    const cr = (a, b, c, d, t) => a.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
    const dense = []; for (let i = 0; i < rings.length; i++) { dense.push(rings[i]); if (i < (D.dense ?? 10)) { const a = rings[Math.max(0, i - 1)], b = rings[i], c = rings[i + 1], d = rings[Math.min(rings.length - 1, i + 2)]; const pts = b.pts.map((_, k) => cr(a.pts[k], b.pts[k], c.pts[k], d.pts[k], 0.5)); const m = pts.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]).map((v) => v / pts.length); dense.push({ pts, w: legMix(chainW(m[2], m[1])) }); } }
    const AUTH = rings; rings = dense;
    C.loft(rings, { start: W(D.trunkStart), end: W(hx(D.nose)) });
    // fur fringe: flat clumps hanging from the chest and belly line, raked back (open at the root, inside the hide; painted with the body)
    const FR = D.fringe;
    if (FR) for (let i = 1; i + 1 < AUTH.length; i++) {
      const zc = (D.trunk[i][0][0] + D.trunk[i][1][0]) / 2; if (zc < FR.z0 || zc > FR.z1) continue; const R = AUTH[i], P = R.pts, n = P.length, cen = v3.mul(P.reduce((q, x) => v3.add(q, x), [0, 0, 0]), 1 / n);
      for (const k of FR.k || [7, 8, 9, 10, 11]) {
        const p = P[k], tg = v3.norm(v3.sub(P[(k + 1) % n], P[(k + n - 1) % n])), ax = v3.norm(v3.sub(AUTH[i + 1].pts[k], AUTH[i - 1].pts[k])), nr = v3.norm(v3.sub(p, cen));
        const h = hsh(i * 13 + k, 5.1), len = (FR.len ?? 0.03) * (0.7 + h * 0.6), wa = (FR.w ?? 0.022) * (0.8 + h * 0.4), q = v3.add(p, v3.mul(nr, -0.004));
        const base = [v3.add(q, v3.mul(ax, wa)), v3.add(q, v3.mul(ax, -wa * 0.6), v3.mul(tg, wa * 0.5)), v3.add(q, v3.mul(ax, -wa * 0.6), v3.mul(tg, -wa * 0.5))];
        C.loft([{ pts: base, w: R.w, c: v3.add(q, v3.mul(nr, -0.01)) }], { end: v3.add(p, v3.mul(v3.norm(v3.add(v3.mul(nr, 0.6), FR.dir || [0, -1, -0.7])), len)) });
      }
    }
    // lower jaw
    if (D.jaw) C.loft(D.jaw.rows.map(([A, B, Wd]) => ({ pts: loop(A, B, 0, F3, Wd).map((p) => W(hx(p))), w: 'jaw' })), { start: 'flat', end: W(hx(D.jaw.chin)) });
    // legs (built on the left, mirrored to the right)
    const keep = (b) => CHAIN.includes(b);
    for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
      for (const T of [D.fore, D.hind]) {
        const R = T.map(([A, B, cx, Wd, w]) => { const pts = loop(A, B, cx, F4, Wd).map(W); return { pts: s > 0 ? pts : mir(pts), w: typeof w === 'string' ? (keep(w) ? w : w + L) : w.map(([b, x]) => [keep(b) ? b : b + L, x]) }; });
        const last = R[R.length - 1].pts; const cap = v3.mul(last.reduce((a, p) => v3.add(a, p), [0, 0, 0]), 1 / last.length); cap[1] = 0.001;
        C.loft(D.legDense === false ? R : densify(R), { start: 'flat', end: cap });
      }
    }
    // claws: found on the toes by casting forward from inside each foot at claw height (rigid keratin, built in props by clawParts)
    const CW = D.claws;
    if (CW) for (const [s, L] of [[1, '_L'], [-1, '_R']]) for (const [T, pb] of [[D.fore, 'fpaw'], [D.hind, 'hock']]) {
      const [A, B, cx] = T[T.length - 1]; const zm = (A[0] + B[0]) / 2;
      for (const lat of CW.lat) { const o = W([s * (cx + lat), CW.y, zm]); const t = C.ray(o, [0, 0, 1]); if (!(t < 0.12)) continue; CLAWS.push({ p: v3.add(o, [0, 0, t - (CW.sink ?? 0.003)]), s, lat, bone: pb + L, fore: pb === 'fpaw' }); }
    }
    // tail (final space): fluted loops (alternate points pulled in) twisting a little, so the facets read as locks of fur
    const TL = D.tail, TR = TL.rows, TB = TL.bones, nP = TL.n ?? 10;
    const sR = [0]; for (let i = 1; i < TR.length; i++) sR.push(sR[i - 1] + Math.hypot(TR[i][0] - TR[i - 1][0], TR[i][1] - TR[i - 1][1]));
    const sJ = TB.map((n) => { const [, y, z] = J[n]; let best = 1e9, s = 0; for (let i = 0; i + 1 < TR.length; i++) { const [z0, y0] = TR[i], [z1, y1] = TR[i + 1]; const dz = z1 - z0, dy = y1 - y0, L2 = dz * dz + dy * dy; const t = Math.max(0, Math.min(1, ((z - z0) * dz + (y - y0) * dy) / L2)); const d = Math.hypot(z - z0 - dz * t, y - y0 - dy * t); if (d < best) { best = d; s = sR[i] + t * Math.sqrt(L2); } } return s; });
    const tr = TR.map(([z, y, r], i) => {
      const pz = TR[Math.max(0, i - 1)], nz = TR[Math.min(TR.length - 1, i + 1)]; const t = v3.norm([0, nz[1] - pz[1], nz[0] - pz[0]]); const u = v3.norm(v3.cross([1, 0, 0], t)); const c = [0, y, z];
      const pts = []; for (let j = 0; j < nP; j++) { const a = (j / nP) * Math.PI * 2 + i * (TL.twist ?? 0.22); const k = j % 2 ? TL.flute ?? 0.8 : 1; pts.push(v3.add(c, [Math.cos(a) * r * k * (TL.squash ?? 0.92), 0, 0], v3.mul(u, Math.sin(a) * r * k))); }
      let b = 0; for (let k = 0; k < TB.length; k++) if (sJ[k] <= sR[i] + 0.01) b = k; const last = TB.length - 1;
      const w = i === 0 ? [[TL.root ?? 'pelvis', 0.5], [TB[0], 0.5]] : b === last ? TB[last] : [[TB[b], 0.75], [TB[b + 1], 0.25]];
      return { pts, w };
    });
    C.loft(tr, { start: 'flat', end: TL.tip });
    // ears: a cupped triangle, the open front facing forward and out
    const E = D.ears;
    if (E) for (const s of [1, -1]) {
      const L = s > 0 ? '_L' : '_R'; const o = [E.o[0] * s, E.o[1], E.o[2]]; const up = v3.norm([E.up[0] * s, E.up[1], E.up[2]]); let fw = v3.norm([E.fw[0] * s, E.fw[1], E.fw[2]]); fw = v3.norm(v3.sub(fw, v3.mul(up, v3.dot(fw, up)))); const lat = v3.mul(v3.cross(up, fw), s);
      const R = E.H.map(([h, sl, sd]) => ({ pts: E.base.map(([a, f]) => W(hx(v3.add(o, v3.mul(up, h), v3.mul(lat, a * sl), v3.mul(fw, f * sd))))), w: h ? 'ear' + L : [['ear' + L, 0.7], ['head', 0.3]], c: W(hx(v3.add(o, v3.mul(up, h), v3.mul(fw, -(E.depth ?? 0.013) * sd)))) }));
      const tip = s < 0 && E.tipR ? E.tipR : E.tip; // (a torn right ear sits lower)
      C.loft(s < 0 && E.HR ? R.slice(0, E.HR) : R, { end: W(hx(v3.add(o, v3.mul(up, tip), v3.mul(fw, -0.004)))) });
      EARS.push({ o, up, fw, s, tip });
    }
    // eyes: found on the skull by casting from inside the head out through the orbit
    const Y = D.eyes;
    if (Y) for (const s of [1, -1]) {
      const o = W(hx(Y.from)), d = v3.norm([Y.dir[0] * s, Y.dir[1], Y.dir[2]]); const t = C.ray(o, d); const c = v3.add(o, v3.mul(d, t)); const n = v3.norm([Y.n[0] * s, Y.n[1], Y.n[2]]);
      const a = v3.norm(v3.sub(Y.up, v3.mul(n, v3.dot(Y.up, n)))); const b = v3.mul(v3.cross(n, a), s); const ci = hxi(unW({ x: c[0], y: c[1], z: c[2] })); EYES.push({ c, n, a, b, s, ca: [ci.x, ci.y, ci.z], size: Y.size });
    }
  }
  return { BONES, J, hx, hxi, W, unW, build, EYES, EARS, CLAWS, GROUP, place, HK, D };
}

// ---------------------------------------------------------------- free sweeps (crab legs, bird necks, serpent necks, sprawled limbs)
/** cross-section profiles in (side, up) unit coords, round the loop: faceted, never round */
export const PROF = {
  hex: [[0, 1], [0.86, 0.5], [0.86, -0.5], [0, -1], [-0.86, -0.5], [-0.86, 0.5]],
  oct: [[0, 1], [0.7, 0.72], [1, 0.05], [0.74, -0.68], [0, -1], [-0.74, -0.68], [-1, 0.05], [-0.7, 0.72]],
  keel: [[0, 1], [0.62, 0.78], [1, 0.22], [0.92, -0.46], [0.48, -0.9], [0, -1], [-0.48, -0.9], [-0.92, -0.46], [-1, 0.22], [-0.62, 0.78]], // a back ridge, a flat belly
};
/** one authored tube through stations [{ p, w, h, b (bone | weights | fn(p)), up?, side?, prof?, rot? }]; each loop is the profile
 *  scaled by w (side) and h (up) in a frame from the path tangent and an up (or side) hint; o: { up, side, prof, b, start, end } */
export function sweep(C, S, o = {}) {
  const rings = S.map((s, i) => {
    const a = S[Math.max(0, i - 1)].p, b = S[Math.min(S.length - 1, i + 1)].p; const T = v3.norm(v3.sub(b, a)); let X, U; const sd = s.side || o.side;
    if (sd) { X = v3.norm(v3.sub(sd, v3.mul(T, v3.dot(sd, T)))); U = v3.cross(T, X); } else { const u0 = s.up || o.up || [0, 1, 0]; U = v3.norm(v3.sub(u0, v3.mul(T, v3.dot(u0, T)))); X = v3.cross(U, T); }
    if (s.rot) { const c = Math.cos(s.rot), n = Math.sin(s.rot); [X, U] = [v3.add(v3.mul(X, c), v3.mul(U, n)), v3.add(v3.mul(U, c), v3.mul(X, -n))]; }
    const pts = (s.prof || o.prof || PROF.oct).map(([pa, pb]) => v3.add(s.p, v3.mul(X, pa * s.w), v3.mul(U, pb * s.h)));
    return { pts, w: s.b ?? o.b, c: s.p };
  });
  return C.loft(rings, { start: o.start === undefined ? 'flat' : o.start, end: o.end === undefined ? 'flat' : o.end });
}
/** skin weights along a bone chain (root -> tip names, joint positions J): each point rides the bone whose segment it
 *  projects onto, blended 50/50 across a joint within hw */
export function chainWeights(J, names, hw = 0.06) {
  const P = names.map((n) => J[n]); const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(...v3.sub(P[i], P[i - 1])));
  return (p) => {
    let best = 1e9, s = 0;
    for (let k = 0; k + 1 < P.length; k++) { const ab = v3.sub(P[k + 1], P[k]); const L2 = v3.dot(ab, ab) || 1e-9; let t = v3.dot(v3.sub(p, P[k]), ab) / L2; if (k > 0) t = Math.max(0, t); if (k + 2 < P.length) t = Math.min(1, t); const d = Math.hypot(...v3.sub(p, v3.add(P[k], v3.mul(ab, t)))); if (d < best) { best = d; s = S[k] + t * Math.sqrt(L2); } }
    let k = 0; while (k + 1 < S.length && s >= S[k + 1]) k++; k = Math.min(k, names.length - 1);
    if (k > 0 && s - S[k] < hw) { const t = (s - S[k]) / hw; return [[names[k], 0.5 + 0.5 * t], [names[k - 1], 0.5 - 0.5 * t]]; }
    if (k + 1 < S.length && S[k + 1] - s < hw) { const t = (S[k + 1] - s) / hw; return [[names[k], 0.5 + 0.5 * t], [names[k + 1], 0.5 - 0.5 * t]]; }
    return [[names[k], 1]];
  };
}
/** a pair of eyes found on the mesh built so far by casting from inside the head out through the orbit (quadCage's, unwarped) */
export function eyePair(C, Y) {
  return [1, -1].map((s) => {
    const o = [Y.from[0] * s, Y.from[1], Y.from[2]], d = v3.norm([Y.dir[0] * s, Y.dir[1], Y.dir[2]]); const c = v3.add(o, v3.mul(d, C.ray(o, d) - (Y.sink ?? 0))); const n = v3.norm([Y.n[0] * s, Y.n[1], Y.n[2]]);
    const a = v3.norm(v3.sub(Y.up, v3.mul(n, v3.dot(Y.up, n)))); const b = v3.mul(v3.cross(n, a), s); return { c, n, a, b, s, ca: c, size: Y.size };
  });
}

// ---------------------------------------------------------------- eyes: almond lenses set in the orbit, a pixel-painted iris
const EYE_MATS = {};
/** iris [rim, lower, upper] colours; pupil 'round' | 'slit' */
export function eyeMat(key, iris = [[104, 62, 20], [232, 172, 64], [204, 140, 44]], pupil = 'round') {
  if (EYE_MATS[key]) return EYE_MATS[key]; const W = 24, H = 12; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); const im = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = ((x + 0.5) / W) * 2 - 1, v = ((y + 0.5) / H) * 2 - 1; const r = Math.hypot(x + 0.5 - 12.5, y + 0.5 - 6.2); let c;
    const lid = Math.pow(Math.max(0, 1 - u * u), 0.6);
    const pup = pupil === 'slit' ? Math.abs(x + 0.5 - 12.5) < 1.1 && r < 4.4 : pupil === 'bar' ? Math.abs(y + 0.5 - 6.2) < 1.05 && r < 4.6 : r < 2.1;
    if (Math.abs(v) > lid * 0.7 || Math.abs(u) > 0.86) c = [14, 12, 14]; // lids and corners
    else if (pup) c = [8, 6, 8];
    else if (r < 4.9) c = r > 4.1 ? iris[0] : y > 6 ? iris[1] : iris[2]; // iris lit from below, dark limbal ring
    else c = [46, 30, 22];
    if ((x === 10 && (y === 4 || y === 5)) || (x === 11 && y === 4)) c = [250, 246, 236]; // wet glint
    const p = (y * W + x) * 4; im.data[p] = c[0]; im.data[p + 1] = c[1]; im.data[p + 2] = c[2]; im.data[p + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return (EYE_MATS[key] = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color(0.5, 0.42, 0.3), emissiveIntensity: 0.42, roughness: 0.25, metalness: 0, flatShading: true }));
}
export function eyeGeo(e, HK = 1) {
  const R = [[-1, -0.05], [-0.5, 0.72], [0.3, 0.92], [1, 0.24], [0.42, -0.7], [-0.42, -0.74]]; const hl = e.size[0] * HK, hh = e.size[1] * HK;
  const P = (u, v, lift) => v3.add(e.c, v3.mul(e.a, u * hl), v3.mul(e.b, v * hh), v3.mul(e.n, lift)); const pos = [], uv = [];
  for (let i = 0; i < 6; i++) {
    const [u0, v0] = R[i], [u1, v1] = R[(i + 1) % 6]; let tri = [[0, 0, 0.0034], [u0, v0, 0.0012], [u1, v1, 0.0012]]; const p = tri.map(([u, v, l]) => P(u, v, l));
    if (v3.dot(v3.cross(v3.sub(p[1], p[0]), v3.sub(p[2], p[0])), e.n) < 0) tri = [tri[0], tri[2], tri[1]];
    for (const [u, v, l] of tri) { pos.push(...P(u, v, l)); uv.push((u + 1) / 2, (v + 1) / 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

// ================================================================== the wolf's tables
// trunk -> neck -> head -> muzzle loops [A top [z, y], B bottom [z, y], half-widths at F8 (top to bottom), ruff jag]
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
// legs: loops [front [z, y], back [z, y], lateral centre, half-widths at F4, weights]. The shoulder-blade and haunch loops sit
// inside the trunk, so the leg grows out from under the body's own skin instead of riding on it as a panel.
const FORE = [
  [[0.33, 0.8], [0.24, 0.79], 0.04, [0.01, 0.013, 0.013, 0.01], 'spine3'], // top of the shoulder blade (under the withers)
  [[0.4, 0.72], [0.25, 0.7], 0.05, [0.016, 0.022, 0.022, 0.015], [['spine3', 0.75], ['farm', 0.25]]], // scapula plane
  [[0.448, 0.6], [0.28, 0.6], 0.062, [0.022, 0.03, 0.032, 0.024], [['farm', 0.7], ['spine3', 0.3]]], // point of shoulder / triceps
  [[0.422, 0.515], [0.3, 0.5], 0.076, [0.0275, 0.0365, 0.0375, 0.03], 'farm'], // upper arm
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
  [[-0.2594, 0.78], [-0.3978, 0.78], 0.045, [0.013, 0.016, 0.016, 0.013], 'pelvis'], // ilium (inside the croup)
  [[-0.2335, 0.69], [-0.4583, 0.7], 0.068, [0.024, 0.036, 0.036, 0.027], [['pelvis', 0.5], ['thigh', 0.5]]], // hip, the haunch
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
// tail: centre line [z, y] and radius; a fluted bushy loop
const TAIL = [[-0.4324, 0.775, 0.03], [-0.4843, 0.766, 0.04], [-0.5275, 0.722, 0.05], [-0.5578, 0.652, 0.058], [-0.5777, 0.572, 0.064], [-0.5907, 0.49, 0.064], [-0.5984, 0.41, 0.058], [-0.601, 0.342, 0.046], [-0.5993, 0.288, 0.028]];
const TAIL_TIP = [0, 0.248, -0.597];
// lower jaw loops [top [z, y], bottom [z, y], half-widths at F3], tucked inside the upper lips
const JAW = [[[0.68, 0.9], [0.69, 0.862], [0.0344, 0.0387, 0.0292]], [[0.74, 0.896], [0.745, 0.856], [0.031, 0.0327, 0.0249]], [[0.8, 0.897], [0.8, 0.856], [0.0249, 0.0267, 0.0206]], [[0.852, 0.899], [0.852, 0.863], [0.0215, 0.0224, 0.0172]], [[0.89, 0.9], [0.888, 0.874], [0.0172, 0.0172, 0.0129]]];
const CHIN = [0, 0.886, 0.9];
const HJ = [0, 0.955, 0.645];
/** the wolf's skeleton (same bones and roles as the quadruped template); hx carries head-attached joints with the skull */
const wolfBones = (hx) => {
  const B = [['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 0.74, -0.346]], ['spine1', 'pelvis', [0, 0.75, -0.138]], ['spine2', 'spine1', [0, 0.765, 0.1]], ['spine3', 'spine2', [0, 0.775, 0.33]],
    ['neck1', 'spine3', [0, 0.79, 0.45]], ['neck2', 'neck1', [0, 0.87, 0.55]], ['head', 'neck2', HJ], ['jaw', 'head', hx([0, 0.922, 0.7])], ['ear_L', 'head', hx([0.055, 1.01, 0.674])], ['ear_R', 'head', hx([-0.055, 1.01, 0.674])]];
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) B.push(['farm' + L, 'spine3', [0.08 * s, 0.6, 0.43]], ['fore' + L, 'farm' + L, [0.074 * s, 0.43, 0.345]], ['fpaw' + L, 'fore' + L, [0.065 * s, 0.135, 0.375]],
    ['thigh' + L, 'pelvis', [0.085 * s, 0.665, -0.346]], ['shin' + L, 'thigh' + L, [0.094 * s, 0.445, -0.26]], ['hock' + L, 'shin' + L, [0.08 * s, 0.205, -0.432]]);
  return B;
};
/** the wolf, as data for quadCage (the fox reuses it under a warp) */
export const WOLF_DEF = {
  bones: wolfBones, tailBones: [['tail1', 'pelvis', [0, 0.77, -0.449]], ['tail2', 'tail1', [0, 0.73, -0.519]], ['tail3', 'tail2', [0, 0.6, -0.567]], ['tail4', 'tail3', [0, 0.45, -0.592]]],
  HK: 1.08, HJ, trunk: TRUNK, hxFrom: 15, lipFrom: 16, dense: 10, trunkStart: [0, 0.715, -0.49], nose: NOSE_TIP, jaw: { rows: JAW, chin: CHIN }, fore: FORE, hind: HIND,
  legMix: { fr: 0.085, fk: 0.45, hr: 0.1, hk: 0.6 },
  tail: { rows: TAIL, tip: [0, 0.248, -0.597], bones: ['tail1', 'tail2', 'tail3', 'tail4'] },
  ears: { o: [0.052, 0.996, 0.674], up: [0.42, 1, -0.16], fw: [0.34, 0, 1], base: [[0.034, 0.0135], [0.003, -0.0014], [-0.029, 0.0135], [-0.026, -0.0176], [0, -0.0324], [0.03, -0.0189]], H: [[0, 1.05, 1], [0.031, 0.98, 0.92], [0.057, 0.68, 0.66], [0.077, 0.34, 0.36]], tip: 0.095, depth: 0.017 },
  eyes: { from: [0, 0.99, 0.765], dir: [1, 0.02, 0.32], n: [0.86, 0.14, 0.5], up: [0, 0.36, -1], size: [0.0158, 0.0088] },
  claws: { lat: [-0.019, -0.0065, 0.0065, 0.019], y: 0.016, sink: 0.004 },
  fringe: { z0: -0.05, z1: 0.48, len: 0.032, w: 0.02 },
};
/** the upper lip line [z, y] and the jaw's top line, for painters working in authored head space */
export const lipY = (z) => { const LIP = TRUNK.slice(16).map(([, B]) => B); for (let i = 0; i + 1 < LIP.length; i++) { const [z0, y0] = LIP[i], [z1, y1] = LIP[i + 1]; if (z <= z1 || i + 2 === LIP.length) return y0 + (y1 - y0) * Math.max(0, Math.min(1, (z - z0) / (z1 - z0))); } return 0.9; };
export const jawTop = (z) => { for (let i = 0; i + 1 < JAW.length; i++) { const [z0, y0] = JAW[i][0], [z1, y1] = JAW[i + 1][0]; if (z <= z1 || i + 2 === JAW.length) return y0 + (y1 - y0) * Math.max(0, Math.min(1, (z - z0) / (z1 - z0))); } return 0.9; };
const WI = quadCage(WOLF_DEF);
const BONES = WI.BONES;

// ---------------------------------------------------------------- the pixel painter: calm masses, soft steps, locks only at the borders
const C_ = {
  grey: hex('#6e6b69'), side: hex('#7a746c'), buff: hex('#8e7a60'), cream: hex('#b8ad99'), dark: hex('#232328'), mid: hex('#56544f'), tawny: hex('#8d7257'), black: hex('#141317'), saddle: hex('#34353c'),
  nose: hex('#151518'), mouth: hex('#4c1a20'), tongue: hex('#9a4a52'), pad: hex('#28252a'), earIn: hex('#b2a898'), tan: hex('#8c6e4e'), legGrey: hex('#7c7874'), paw: hex('#8a847b'), pawIn: hex('#9c8a72'),
  jaw: hex('#232226'), chin: hex('#3d3c42'), stripe: hex('#3b3633'), silver: hex('#b9c2ce'),
};
const FLOW = { body: flow([0, -0.3, -1]), neck: flow([0, -0.6, -1]), tail: flow([0, -1, -0.2]) };
function paint(c0, o) {
  const g = WI.GROUP[c0.b] || 'body'; let c = c0; if (g === 'head' || g === 'jaw' || g === 'ear') c = WI.hxi(c); const side = c.x >= 0 ? 1 : -1, inner = -c.nx * side;
  let col = C_.grey, L = 0.5 + c.ny * 0.035 + (lowN(c, 14) - 0.5) * 0.05; o.ro = 0.92;
  if (g === 'body' || (g === 'leg' && c.y > 0.5 && inner < 0.3)) {
    const n1 = lowN(c, 8) - 0.5; const belly = -c.ny + n1 * 0.3;
    let sd = c.ny + n1 * 0.45 + (c.z > 0.12 && c.z < 0.42 ? 0.22 : 0) + (c.z < -0.42 ? 0.1 : 0); // the saddle, with the shoulder cape
    sd = feather(sd, 0.4, 0.16, c, FLOW.body, 0.026);
    if (belly > 0.58) col = C_.cream; else if (belly > 0.24 || (c.y < 0.56 && belly > 0)) col = C_.buff;
    else { col = mixq(c.y < 0.62 ? C_.side : C_.grey, C_.saddle, sst(0.16, 0.66, sd), 3); if (FE.part) L -= 0.07; }
    if (c.z < -0.45 && c.nz < -0.4 && c.y < 0.72) col = C_.cream; // pale breeches
  } else if (g === 'neck') {
    const n1 = lowN(c, 8) - 0.5; let th = -c.ny + (c.nz > 0.5 && c.y < 0.76 ? 0.45 : 0) + n1 * 0.3;
    th = feather(th, 0.05, 0.15, c, FLOW.neck, 0.024); // the ruff: pale throat locks over the grey
    if (th > 0.05) col = C_.cream; else col = mixq(C_.grey, C_.saddle, sst(0.25, 0.75, c.ny + n1 * 0.4), 3);
    if (FE.part) L -= 0.07;
  } else if (g === 'head') {
    const ly = lipY(c.z);
    if (c.z > 0.904 && c.y > 0.909) { L = 0.42 + c.ny * 0.16; if (c.nz > 0.55 && Math.abs(Math.abs(c.x) - 0.008) < 0.0045 && Math.abs(c.y - 0.931) < 0.005) L = 0.12; o.ro = 0.35; ramp(C_.nose, L, o.col); return; }
    if (c.z > 0.7 && c.ny < -0.55 && Math.abs(c.x) < 0.014) { ramp(C_.mouth, 0.4, o.col); return; } // palate
    if (c.z > 0.735 && (c.y < ly + 0.0065 || c.ny < -0.55)) { ramp(C_.black, 0.45, o.col); return; } // black lips
    let eyeD = 9, brow = 9; for (const e of WI.EYES) { eyeD = Math.min(eyeD, Math.hypot(c.x - e.ca[0], (c.y - e.ca[1]) * 1.25, c.z - e.ca[2])); brow = Math.min(brow, Math.hypot((c.x - e.ca[0]) * 1.1, (c.y - e.ca[1] - 0.0135) * 1.7, c.z - e.ca[2] + 0.003)); }
    if (eyeD < 0.0135) { ramp(C_.black, 0.4, o.col); return; } // the dark rim the eye is set in
    const tear = WI.EYES.some((e) => e.s === side && c.z > e.ca[2] + 0.006 && c.z < e.ca[2] + 0.034 && Math.abs(c.y - (e.ca[1] - 0.004 - (c.z - e.ca[2] - 0.006) * 0.5)) < 0.003);
    if (c.y > 1.02 && Math.abs(c.z - 0.712) < 0.03) { const d1 = Math.hypot(c.x, c.z - 0.712), d2 = Math.hypot(c.x, c.z - 0.718); if (d1 < 0.017 && d2 > 0.0135) { o.em = [70, 82, 100]; ramp(C_.silver, 0.62, o.col); return; } } // Artemis' crescent
    if (brow < 0.0095) col = C_.cream;
    else if (tear) col = C_.stripe;
    else if ((c.z < 0.79 && c.y < 0.958 && Math.abs(c.nx) > 0.25) || (c.z >= 0.79 && c.y < ly + 0.03 && c.ny < 0.45) || c.ny < -0.3) col = C_.cream; // pale cheeks and upper lips
    else if (c.z > 0.79 && c.ny > 0.3) col = c.ny > 0.62 ? C_.mid : C_.tawny; // darker muzzle bridge
    else if (c.ny > 0.25) col = mixq(C_.grey, C_.saddle, sst(0.25, 0.9, c.ny + (lowN(c, 30) - 0.5) * 0.3), 2);
  } else if (g === 'jaw') { // the lower jaw wears the lip colour: one dark line with the mouth, never a pale slab
    if (c.ny > 0.5 && Math.abs(c.x) < 0.012 && c.z < 0.888) { col = Math.abs(c.x) < 0.007 ? C_.tongue : C_.mouth; L = 0.45; } else { col = c.ny < -0.45 ? C_.chin : C_.jaw; L = 0.46; }
  } else if (g === 'ear') {
    const E = WI.EARS.find((e) => e.s === side); const rel = v3.sub([c.x, c.y, c.z], E.o); const h = v3.dot(rel, E.up); const fwd = c.nx * E.fw[0] + c.ny * E.fw[1] + c.nz * E.fw[2];
    if (fwd > 0.3) { const lat = Math.abs(v3.dot(rel, v3.cross(E.up, E.fw))); col = h < 0.022 && lat < 0.012 ? C_.mid : C_.earIn; if (h > 0.075) col = C_.dark; }
    else col = h > 0.066 || fwd > 0.12 ? C_.dark : h > 0.03 ? C_.tawny : C_.grey;
  } else if (g === 'leg') { // grey on the fronts and outsides, warm tan only on the backs and insides
    const tn = Math.max(inner, -c.nz * 0.85) + (lowN(c, 12) - 0.5) * 0.2;
    if (c.b.startsWith('fore') && c.nz > 0.6 && Math.abs(c.nx) < 0.3 && c.y > 0.17 && c.y < 0.33 - Math.abs(c.nx) * 0.2) col = C_.mid; // dark line down the front of the foreleg
    else col = mixq(C_.legGrey, C_.tan, sst(0.25, 0.65, tn), 2);
  } else if (g === 'paw') {
    col = inner > 0.35 || c.nz < -0.5 ? C_.pawIn : C_.paw;
    if (c.y < 0.075) {
      const cx = side * (c.b.startsWith('fpaw') ? 0.064 : 0.075); const lx = (c.x - cx) * side;
      if (c.ny < -0.6) { col = C_.pad; L = 0.4; }
      else if (c.nz > 0.25 && c.y < 0.05) { if ([-0.0125, 0, 0.0125].some((t) => Math.abs(lx - t) < 0.0022)) { col = C_.stripe; L = 0.45; } if (c.y < 0.02 && [-0.019, -0.0065, 0.0065, 0.019].some((t) => Math.abs(lx - t) < 0.004)) { col = C_.black; L = 0.55; } } // toes and claws
    }
  } else if (g === 'tail') {
    const n1 = lowN(c, 10) - 0.5; const tip = feather(c.y - 0.335 + n1 * 0.03, 0, 0.04, c, FLOW.tail, 0.02);
    if (tip < 0) col = C_.black; else if (c.nz > 0.3 + n1 * 0.3) col = C_.buff; else col = mixq(C_.mid, C_.saddle, sst(0.1, 0.8, -c.nz + (c.y - 0.5) + n1 * 0.4), 2);
  }
  ramp(col, L, o.col);
}

const A = () => cageAsset('wolf', { bones: BONES, build: WI.build, paint, detail: furDetail(WI.GROUP, { size: 0.021, dirt: 0.16, skip: (c, g) => g === 'jaw' || g === 'head' || g === 'ear' }), atlas: 768, maxChart: 0.02, woundScale: 0.8, woundOk: (p, b) => !['head', 'jaw', 'ear_L', 'ear_R', 'fpaw_L', 'fpaw_R', 'hock_L', 'hock_R'].includes(b) && p[1] > 0.14 });

// ---------------------------------------------------------------- motion
const CLIPS = {
  attack: [[0, {}],
    [0.24, { _pos: [0, -0.055, -0.13], pelvis: [-0.06, 0, 0], spine1: [0.05, 0, 0], spine3: [0.03, 0, 0], neck1: [0.3, 0, 0], neck2: [0.08, 0, 0], head: [-0.2, 0, 0], jaw: [0.14, 0, 0], ear_L: [-0.7, 0, 0.25], ear_R: [-0.7, 0, -0.25],
      farm_L: [0.26, 0, 0], farm_R: [0.22, 0, 0], fore_L: [-0.5, 0, 0], fore_R: [-0.46, 0, 0], fpaw_L: [0.24, 0, 0], fpaw_R: [0.24, 0, 0], thigh_L: [-0.62, 0, 0], thigh_R: [-0.66, 0, 0], shin_L: [0.92, 0, 0], shin_R: [0.96, 0, 0], hock_L: [-0.5, 0, 0], hock_R: [-0.52, 0, 0], tail1: [0.35, 0, 0], tail2: [0.15, 0, 0] }],
    [0.36, { _pos: [0, 0.13, 0.3], pelvis: [-0.1, 0, 0], spine1: [-0.05, 0, 0], neck1: [-0.1, 0, 0], head: [-0.12, 0, 0], jaw: [0.85, 0, 0], ear_L: [-0.8, 0, 0.3], ear_R: [-0.8, 0, -0.3],
      farm_L: [-0.8, 0, 0], farm_R: [-0.72, 0, 0], fore_L: [-0.45, 0, 0], fore_R: [-0.5, 0, 0], thigh_L: [0.65, 0, 0], thigh_R: [0.6, 0, 0], shin_L: [-0.2, 0, 0], shin_R: [-0.2, 0, 0], hock_L: [0.35, 0, 0], hock_R: [0.3, 0, 0], tail1: [-0.1, 0, 0] }],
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
    const parts = [], hx = WI.place, HK = WI.HK;
    for (const s of [-1, 1]) {
      parts.push([curved(hx([0.021 * s, 0.905, 0.876]), [0.08 * s, -1, 0.06], 0.024 * HK, 0.0055 * HK, [0, 0, -0.003], 3, 4), 'head'], [curved(hx([0.0155 * s, 0.894, 0.885]), [0.05 * s, 1, 0.05], 0.019 * HK, 0.005 * HK, [0, 0, 0.002], 3, 4), 'jaw']); // canines
      for (const z of [0.85, 0.815]) parts.push([curved(hx([0.023 * s, 0.904, z]), [0, -1, 0], 0.008 * HK, 0.0045 * HK, [0, 0, 0], 3, 4), 'head'], [curved(hx([0.019 * s, 0.894, z + 0.012]), [0, 1, 0], 0.006 * HK, 0.0035 * HK, [0, 0, 0], 3, 4), 'jaw']); // carnassial row
    }
    rigidSkinned(ctx.B, parts, ctx.own(fang), ctx.model);
    rigidSkinned(ctx.B, WI.EYES.map((e) => [eyeGeo(e, HK), 'head']), ctx.own(eyeMat('wolf')), ctx.model);
    rigidSkinned(ctx.B, clawParts(WI, { len: 0.021, r: 0.0042 }), ctx.own(clawMat('wolf')), ctx.model);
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
