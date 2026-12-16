// Hound of Artemis: a grey wolf in REALISTIC LOW-POLY. Real Canis lupus proportions (0.8 m at the withers, 1.2 m nose
// to tail base, a 0.27 m head with a long muzzle and a clear stop, a deep narrow keel chest with the elbow at the chest
// floor, a tucked waist, high withers and a sloping croup, long digitigrade legs with the carpus, a strong thigh, a high
// hock and a long metatarsus, upright triangular ears, a thick neck ruff and a bushy hanging tail), hand-placed as
// cross-section rings on the anatomical landmarks and bridged into flat facets. Small amber almond eyes sit in insets
// under the brow ridge; the hinged jaw carries teeth and a tongue. The coat is painted per texel from the anatomy
// (dorsal-ventral and along-body coordinates): a grizzled dark saddle, agouti grey-tan flanks, a cream underside, tawny
// legs with a dark foreleg stripe, a pale cheek and lip mask with a black lip line, a black tail tip.
// Attack: crouch, pounce and snap (the bite lands at impact).
import * as THREE from 'three';
import { K, hex, quadRows, createGeneric, add, fallSide } from './kit.js';
import { paintWounds, woundTex } from './rig.js';

// =====================================================================================================================
// REALISTIC LOW-POLY TOOLKIT (the recipe for every animal; move to kit.js when the rest of the bestiary is batched)
//  1. author cross-section RINGS at real anatomical stations: half-profiles (top -> side -> bottom, +x = the _L side)
//     mirrored about x = 0; every vertex carries bone weights and paint coordinates q = [across, along];
//  2. bridge rings into quads, cap ends with fans, inset details (eye sockets); faces are wound outward from a hint;
//  3. lpGeometry: per-face normals (crisp facets, crease ink), normal-cone charts with per-tag texel density, skinning;
//  4. lpPaint: rasterise every face into the atlas and call a painter with the bind-pose point, the face normal, the
//     tag, the face id and the interpolated q, so the coat follows the anatomy instead of world space.
// =====================================================================================================================
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], addv = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mirX = (p) => [-p[0], p[1], p[2]];
const mirB = (n) => (n.endsWith('_L') ? n.slice(0, -2) + '_R' : n.endsWith('_R') ? n.slice(0, -2) + '_L' : n);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const V3 = { sub, add: addv, dot, cross, nrm, lerp: lerp3, mirX };

/** an authored low-poly mesh: vertices (point, weights, paint coords) and tagged faces */
export class LowPoly {
  constructor() { this.P = []; this.W = []; this.Q = []; this.F = []; }
  v(p, w, q = [0, 0]) { this.P.push(p); this.W.push(w); this.Q.push(q); return this.P.length - 1; }
  /** mirrored closed ring from a half profile (top .. bottom on the +x side); w(i, side) / q(i, side) per point */
  ring(half, w, q, mh = null) { // mh: the mirrored half (default: mirrored about x = 0)
    const n = half.length, wf = typeof w === 'function' ? w : () => w, qf = typeof q === 'function' ? q : () => q || [0, 0];
    const mw = (i, s) => (s > 0 ? wf(i, 1) : wf(i, -1).map(([b, x]) => [mirB(b), x]));
    const L = half.map((p, i) => this.v(p, mw(i, 1), qf(i, 1))); const loop = L.slice();
    for (let i = n - 2; i >= 1; i--) loop.push(this.v(mh ? mh[i] : mirX(half[i]), mw(i, -1), qf(i, -1)));
    loop.half = n; return loop;
  }
  /** face wound so its normal points away from hint (a point) or along hint.d (a direction) */
  face(a, b, c, tag, hint) {
    const P = this.P; const n = cross(sub(P[b], P[a]), sub(P[c], P[a]));
    const d = hint.d ? hint.d : sub([(P[a][0] + P[b][0] + P[c][0]) / 3, (P[a][1] + P[b][1] + P[c][1]) / 3, (P[a][2] + P[b][2] + P[c][2]) / 3], hint);
    this.F.push(dot(n, d) < 0 ? { v: [a, c, b], tag } : { v: [a, b, c], tag });
  }
  /** quad a-b-c-d split along its shorter diagonal */
  quad(a, b, c, d, tag, hint) {
    const P = this.P; const ac = Math.hypot(...sub(P[a], P[c])), bd = Math.hypot(...sub(P[b], P[d]));
    if (ac <= bd) { this.face(a, b, c, tag, hint); this.face(a, c, d, tag, hint); } else { this.face(a, b, d, tag, hint); this.face(b, c, d, tag, hint); }
  }
  centre(r) { const c = [0, 0, 0]; for (const i of r) { c[0] += this.P[i][0]; c[1] += this.P[i][1]; c[2] += this.P[i][2]; } return c.map((x) => x / r.length); }
  /** bridge two closed rings of equal length; tag(i) per segment, skip(i) leaves a hole (for an inset) */
  bridge(r0, r1, tag, skip = null) {
    const h = lerp3(this.centre(r0), this.centre(r1), 0.5); const tg = typeof tag === 'function' ? tag : () => tag;
    for (let i = 0; i < r0.length; i++) { if (skip?.(i)) continue; const j = (i + 1) % r0.length; this.quad(r0[i], r0[j], r1[j], r1[i], tg(i), h); }
  }
  /** chain of rings */
  tube(rings, tag, skip = null) { for (let k = 0; k + 1 < rings.length; k++) this.bridge(rings[k], rings[k + 1], (i) => (typeof tag === 'function' ? tag(k, i) : tag), skip ? (i) => skip(k, i) : null); }
  /** close a ring with a fan to a new apex vertex; hint = a point inside */
  fan(r, apex, w, q, tag, hint) { const c = this.v(apex, w, q); const tg = typeof tag === 'function' ? tag : () => tag; for (let i = 0; i < r.length; i++) this.face(r[i], r[(i + 1) % r.length], c, tg(i), hint); return c; }
  /** bridge closed rings of different counts (both start at the top and run the same way): a zipper by profile position */
  zip(rA, rB, tag) {
    const h = lerp3(this.centre(rA), this.centre(rB), 0.5), pos = (r, j) => { const n = r.half; return j <= n - 1 ? (j / (n - 1)) * 0.5 : 0.5 + ((j - (n - 1)) / (n - 1)) * 0.5; };
    let i = 0, j = 0; const NA = rA.length, NB = rB.length;
    while (i < NA || j < NB) { const ta = i < NA ? pos(rA, i + 1) : 2, tb = j < NB ? pos(rB, j + 1) : 2;
      if (ta <= tb) { this.face(rA[i % NA], rA[(i + 1) % NA], rB[j % NB], tag, h); i++; } else { this.face(rA[i % NA], rB[(j + 1) % NB], rB[j % NB], tag, h); j++; } }
  }
  /** a flat fur tuft: a diamond-section blade from base b along dir (len), w across side, t thick */
  tuft(b, dir, len, w, t, side, wts, tag, q) {
    const d = nrm(dir), sd = nrm(sub(side, d.map((x) => x * dot(side, d)))), th = cross(d, sd);
    const pts = [addv(b, sd, w), addv(b, th, t), addv(b, sd, -w), addv(b, th, -t)].map((p) => this.v(p, wts, q)); const tip = this.v(addv(b, d, len), wts, q); const hint = addv(b, d, len * 0.2);
    for (let i = 0; i < 4; i++) this.face(pts[i], pts[(i + 1) % 4], tip, tag, hint);
  }
  /** a small n-sided pyramid (tooth, claw) from base centre b along dir */
  spike(b, dir, len, r, w, tag, n = 3, up = [0, 1, 0]) {
    const d = nrm(dir); let s1 = cross(d, up); if (Math.hypot(...s1) < 1e-4) s1 = cross(d, [1, 0, 0]); s1 = nrm(s1); const s2 = cross(d, s1);
    const ring = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ring.push(this.v(addv(addv(b, s1, Math.cos(a) * r), s2, Math.sin(a) * r), w, [0, 0])); }
    const tip = this.v(addv(b, d, len), w, [1, 0]); const hint = addv(b, d, len * 0.3);
    for (let i = 0; i < n; i++) this.face(ring[i], ring[(i + 1) % n], tip, tag, hint);
  }
}

/** per-face normal geometry with normal-cone UV charts (texel density per tag: dens[tag] x base) and skin attributes */
export function lpGeometry(M, boneNames, { atlas = 512, pad = 2, cone = 0.8, maxArea = 0.01, dens = {} } = {}) {
  const { P, F } = M; const nf = F.length; const FN = new Array(nf), FA = new Float32Array(nf);
  for (let f = 0; f < nf; f++) { const [a, b, c] = F[f].v; const n = cross(sub(P[b], P[a]), sub(P[c], P[a])); const l = Math.hypot(...n) || 1e-12; FN[f] = [n[0] / l, n[1] / l, n[2] / l]; FA[f] = l / 2; }
  const E = new Map(), NB = Array.from({ length: nf }, () => []);
  for (let f = 0; f < nf; f++) for (let j = 0; j < 3; j++) { const a = F[f].v[j], b = F[f].v[(j + 1) % 3]; const k = Math.min(a, b) * 1e6 + Math.max(a, b); const g = E.get(k); if (g === undefined) E.set(k, f); else { NB[f].push(g); NB[g].push(f); } }
  const mul = (f) => dens[F[f].tag] ?? 1; const chart = new Int32Array(nf).fill(-1); const charts = [];
  for (let s = 0; s < nf; s++) {
    if (chart[s] >= 0) continue; const m = mul(s); const cn = FN[s].map((x) => x * FA[s]); let area = FA[s]; const faces = [s]; chart[s] = charts.length;
    for (let qi = 0; qi < faces.length; qi++) for (const h of NB[faces[qi]]) {
      if (chart[h] >= 0 || mul(h) !== m || area > maxArea) continue; const l = Math.hypot(...cn); if (dot(FN[h], cn) / l < cone) continue;
      chart[h] = charts.length; faces.push(h); area += FA[h]; for (let k = 0; k < 3; k++) cn[k] += FN[h][k] * FA[h];
    }
    const n = nrm(cn); let t1 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; t1 = nrm(sub(t1, n.map((x) => x * dot(t1, n)))); const t2 = cross(n, t1);
    const vs = new Map(); for (const f of faces) for (const v of F[f].v) if (!vs.has(v)) vs.set(v, [dot(P[v], t1), dot(P[v], t2)]);
    let best = null;
    for (let k = 0; k < 12; k++) { const a = (k / 12) * (Math.PI / 2), ca = Math.cos(a), sa = Math.sin(a); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const [u, v] of vs.values()) { const x = u * ca - v * sa, y = u * sa + v * ca; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (!best || (x1 - x0) * (y1 - y0) < best.A) best = { A: (x1 - x0) * (y1 - y0), ca, sa, x0, y0, w: (x1 - x0) * m, h: (y1 - y0) * m }; }
    charts.push({ faces, vs, m, ...best });
  }
  const order = charts.map((_, i) => i).sort((a, b) => charts[b].h - charts[a].h); let D = Math.sqrt((atlas * atlas * 0.82) / charts.reduce((s, c) => s + c.w * c.h, 0));
  for (let tries = 0; tries < 60; tries++, D *= 0.97) { let x = 0, y = 0, rowH = 0, ok = true;
    for (const i of order) { const c = charts[i]; const w = Math.ceil(c.w * D) + pad * 2, h = Math.ceil(c.h * D) + pad * 2; if (x + w > atlas) { x = 0; y += rowH; rowH = 0; } c.px = x; c.py = y; x += w; rowH = Math.max(rowH, h); if (y + rowH > atlas) { ok = false; break; } }
    if (ok) break; }
  const UV = new Float32Array(nf * 6);
  for (const c of charts) for (const f of c.faces) F[f].v.forEach((v, k) => { const [u0, v0] = c.vs.get(v); const x = (u0 * c.ca - v0 * c.sa - c.x0) * c.m * D, y = (u0 * c.sa + v0 * c.ca - c.y0) * c.m * D; UV[f * 6 + k * 2] = (c.px + pad + x) / atlas; UV[f * 6 + k * 2 + 1] = (c.py + pad + y) / atlas; });
  const ix = new Map(boneNames.map((b, i) => [b, i])); const pos = new Float32Array(nf * 9), nor = new Float32Array(nf * 9), si = new Uint16Array(nf * 12), sw = new Float32Array(nf * 12);
  for (let f = 0; f < nf; f++) F[f].v.forEach((v, k) => {
    const o = f * 3 + k; pos.set(P[v], o * 3); nor.set(FN[f], o * 3);
    const w = M.W[v].filter(([b]) => ix.has(b)).sort((a, b) => b[1] - a[1]).slice(0, 4); const s = w.reduce((a, x) => a + x[1], 0) || 1; w.forEach(([b, x], j) => { si[o * 4 + j] = ix.get(b); sw[o * 4 + j] = x / s; }); if (!w.length) sw[o * 4] = 1;
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); geo.computeBoundingSphere();
  geo.userData = { tris: nf, charts: charts.length, texelsPerM: D, atlas }; return { geo, UV, FN };
}

/** paint pages for an lpGeometry: fn(c, o) per texel, c = {x,y,z, nx,ny,nz (face), tag, f, q0, q1}, o = {col, ro, me, em};
 *  bg = colour for texels no face covers (wound maps: [255, 0, 0] = never wounded); orm: false paints the colour page only */
export function lpPaint(M, G, size, fn, { bg = null, orm = true } = {}) {
  const { F, P, Q } = M; const N = size * size; const col = new Uint8ClampedArray(N * 4), rgh = orm ? new Uint8ClampedArray(N * 4) : null, emi = orm ? new Uint8ClampedArray(N * 4) : null, cov = new Uint8Array(N);
  const c = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, tag: '', f: 0, q0: 0, q1: 0 }, o = { col: [0, 0, 0], ro: 0.9, me: 0, em: null }; let emUsed = false;
  for (let f = 0; f < F.length; f++) {
    const [a, b, cc] = F[f].v; const ax = G.UV[f * 6] * size, ay = G.UV[f * 6 + 1] * size, bx = G.UV[f * 6 + 2] * size, by = G.UV[f * 6 + 3] * size, cx = G.UV[f * 6 + 4] * size, cy = G.UV[f * 6 + 5] * size;
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-9) continue;
    const eL = [Math.hypot(bx - cx, by - cy), Math.hypot(cx - ax, cy - ay), Math.hypot(ax - bx, ay - by)]; const tol = eL.map((l) => (0.75 * l) / Math.abs(d)); // ~0.75 px of slack per edge
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 1)), x1 = Math.min(size - 1, Math.ceil(Math.max(ax, bx, cx) + 1)), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 1)), y1 = Math.min(size - 1, Math.ceil(Math.max(ay, by, cy) + 1));
    c.tag = F[f].tag; c.f = f; [c.nx, c.ny, c.nz] = G.FN[f];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5; let w0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, w1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d, w2 = 1 - w0 - w1;
      if (w0 < -tol[0] || w1 < -tol[1] || w2 < -tol[2]) continue; const t = y * size + x; if (cov[t] === 2) continue; // texels inside a face win over slack
      const inside = w0 >= 0 && w1 >= 0 && w2 >= 0; w0 = Math.max(0, w0); w1 = Math.max(0, w1); w2 = Math.max(0, w2); const s = w0 + w1 + w2; w0 /= s; w1 /= s; w2 /= s;
      c.x = P[a][0] * w0 + P[b][0] * w1 + P[cc][0] * w2; c.y = P[a][1] * w0 + P[b][1] * w1 + P[cc][1] * w2; c.z = P[a][2] * w0 + P[b][2] * w1 + P[cc][2] * w2;
      c.q0 = Q[a][0] * w0 + Q[b][0] * w1 + Q[cc][0] * w2; c.q1 = Q[a][1] * w0 + Q[b][1] * w1 + Q[cc][1] * w2;
      o.ro = 0.9; o.me = 0; o.em = null; fn(c, o); const p = t * 4;
      col[p] = o.col[0]; col[p + 1] = o.col[1]; col[p + 2] = o.col[2]; col[p + 3] = 255; cov[t] = inside ? 2 : 1;
      if (rgh) { rgh[p] = 255; rgh[p + 1] = o.ro * 255; rgh[p + 2] = o.me * 255; rgh[p + 3] = 255; if (o.em) { emi[p] = o.em[0]; emi[p + 1] = o.em[1]; emi[p + 2] = o.em[2]; emUsed = true; } emi[p + 3] = 255; }
    }
  }
  for (let pass = 0; pass < 3; pass++) { const fill = []; // grow islands so mips and filtering never reach unpainted texels
    for (let t = 0; t < N; t++) { if (cov[t]) continue; const x = t % size; const s = x > 0 && cov[t - 1] ? t - 1 : x < size - 1 && cov[t + 1] ? t + 1 : t >= size && cov[t - size] ? t - size : t < N - size && cov[t + size] ? t + size : -1; if (s >= 0) fill.push(t, s); }
    for (let i = 0; i < fill.length; i += 2) { const t = fill[i] * 4, s = fill[i + 1] * 4; for (let k = 0; k < 4; k++) { col[t + k] = col[s + k]; if (rgh) { rgh[t + k] = rgh[s + k]; emi[t + k] = emi[s + k]; } } cov[fill[i]] = 1; } }
  for (let t = 0; t < N; t++) if (!cov[t]) { const p = t * 4; if (bg) { col[p] = bg[0]; col[p + 1] = bg[1]; col[p + 2] = bg[2]; } col[p + 3] = 255; if (rgh) { rgh[p] = 255; rgh[p + 1] = 230; rgh[p + 3] = 255; emi[p + 3] = 255; } }
  const page = (data) => { const cv = document.createElement('canvas'); cv.width = cv.height = size; cv.getContext('2d').putImageData(new ImageData(data, size, size), 0, 0); return cv; };
  const res = { canvas: page(col) }; if (rgh) { res.orm = page(rgh); res.em = page(emi); res.em.used = emUsed; } return res;
}

// ---------------------------------------------------------------- painting helpers (pixel ramp, fur locks)
const SHD = [18, 20, 28], LIT = [250, 248, 242];
/** natural 13-step pixel ramp: L 0.5 = albedo, down to a cool dark, up to a neutral light (no dither, no noise) */
export function ramp(c, L, out) {
  L = Math.round(clamp01(L) * 12) / 12;
  if (L < 0.5) { const t = (0.5 - L) * 1.45; const g = (c[0] + c[1] + c[2]) / 3; for (let k = 0; k < 3; k++) out[k] = (c[k] * 0.9 + g * 0.1) * (1 - t) + SHD[k] * t; }
  else { const t = (L - 0.5) * 0.85; for (let k = 0; k < 3; k++) out[k] = c[k] + (LIT[k] - c[k]) * t; }
  return out;
}
const BASIS = new Map();
const LK = { u: 0, r: 0, e: 0, h: 0, g: 0 };
/** the fur lock under a point: elongated cells along flow f (size across, x stretch along). u = root(-) .. tip(+),
 *  e = distance to the lock's border (partings), h / g = per-lock hashes */
export function lock(c, f, size, stretch) {
  const key = f.join(); let B = BASIS.get(key); if (!B) { const d = nrm(f); const s1 = nrm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); B = [d, s1, cross(d, s1)]; BASIS.set(key, B); }
  const a = (c.x * B[0][0] + c.y * B[0][1] + c.z * B[0][2]) / (size * stretch), b = (c.x * B[1][0] + c.y * B[1][1] + c.z * B[1][2]) / size, e = (c.x * B[2][0] + c.y * B[2][1] + c.z * B[2][2]) / size;
  const C = K.cells3(a, b, e); LK.u = (a - C[2]) * 1.5; LK.r = Math.hypot(b - C[3], e - C[4]); LK.e = C[1] - C[0]; LK.h = C[5]; LK.g = (C[5] * 7.31) % 1; return LK;
}
const pw = (tab, s) => { const i = Math.max(0, Math.min(tab.length - 1.001, s)); const k = Math.floor(i); return tab[k] + (tab[k + 1] - tab[k]) * (i - k); };
const mixc = (a, b, t, out = [0, 0, 0]) => { t = clamp01(t); for (let k = 0; k < 3; k++) out[k] = a[k] + (b[k] - a[k]) * t; return out; };
const fh = (f) => { const h = Math.sin(f * 91.17 + 3.1) * 43758.5453; return h - Math.floor(h); };
export { pw, mixc, fh, clamp01 };

// =====================================================================================================================
// THE GENERIC QUADRUPED (every four-legged animal of the bestiary): anatomy tables -> rings -> one continuous faceted
// body on the quadruped template's bones (quadRows names; joints moved onto the species' landmarks)
// =====================================================================================================================
// trunk ring stations s: 0 rump .. 8 front of the shoulder, 9-11 neck, 12 head. Rings carry 9-point halves at F7.
export const FR = [0.06, 0.2, 0.45, 0.72, 0.92], F7 = [0.05, 0.15, 0.29, 0.45, 0.62, 0.78, 0.92];
export const w7 = (W) => F7.map((f) => { if (f <= FR[0]) return (W[0] * f) / FR[0]; let i = 0; while (i < FR.length - 2 && f > FR[i + 1]) i++; return W[i] + (W[i + 1] - W[i]) * Math.min(1, (f - FR[i]) / (FR[i + 1] - FR[i])); });
export const TRUNK_W = [[['pelvis', 1]], [['pelvis', 1]], [['pelvis', 0.65], ['spine1', 0.35]], [['spine1', 1]], [['spine1', 0.5], ['spine2', 0.5]], [['spine2', 1]], [['spine2', 0.5], ['spine3', 0.5]], [['spine3', 1]],
  [['spine3', 0.8], ['neck1', 0.2]], [['neck1', 0.7], ['spine3', 0.3]], [['neck1', 0.4], ['neck2', 0.6]], [['neck2', 0.75], ['head', 0.25]], [['head', 0.8], ['neck2', 0.2]]];
export const wAtTab = (TW, s) => { const i = Math.max(0, Math.min(TW.length - 1.001, s)), k = Math.floor(i), t = i - k; const m = new Map(); for (const [b, x] of TW[k]) m.set(b, (m.get(b) || 0) + x * (1 - t)); for (const [b, x] of TW[k + 1]) m.set(b, (m.get(b) || 0) + x * t); return [...m].filter(([, x]) => x > 0.01); };
/** limb ring weights: the buried top ring shares the parent, a ring at a joint is split across it, else the segment's bone */
export function limbW(parent, chain, k, y, tol) {
  if (k === 0) return [[parent, 0.6], [chain[0][0], 0.4]];
  for (let i = 0; i < chain.length; i++) {
    if (i > 0 && Math.abs(y - chain[i][1]) <= tol) return [[chain[i - 1][0], 0.5], [chain[i][0], 0.5]];
    if (i === chain.length - 1 || y > chain[i + 1][1] + tol) return [[chain[i][0], 1]];
  }
  return [[chain[chain.length - 1][0], 1]];
}
/** weights along a bone chain (tails, necks, trunks): the nearest segment, blended across its joint */
export function polyW(parent, names, pts, p, blend = 0.25) {
  let best = null;
  for (let i = 0; i + 1 < pts.length; i++) { const ab = sub(pts[i + 1], pts[i]); const t = dot(sub(p, pts[i]), ab) / (dot(ab, ab) || 1e-9); const tc = Math.max(0, Math.min(1, t)); const d = Math.hypot(...sub(p, addv(pts[i], ab, tc))); if (!best || d < best.d) best = { i, t, d }; }
  const { i, t } = best; if (i === 0 && t < 0) return parent ? [[parent, 0.5], [names[0], 0.5]] : [[names[0], 1]];
  if (i > 0 && t < blend) { const w = 0.5 + (t / blend) * 0.5; return [[names[i - 1], 1 - w], [names[i], w]]; }
  return [[names[Math.min(i, names.length - 1)], 1]];
}
/** an eye frame: centre E, gaze, slant; C = socket corners {UB, LB, LF, UF: [u, v, k]} in the frame */
export function makeEye(E, gaze, slant, len, hgt, C) {
  const n = nrm(gaze); const up = nrm(sub([0, 1, 0], n.map((x) => x * n[1]))); const t = nrm(cross(n, up));
  const T = nrm(addv(t.map((x) => x * Math.cos(slant)), up, -Math.sin(slant))), U = nrm(addv(up.map((x) => x * Math.cos(slant)), t, Math.sin(slant)));
  const at = (u, v, k = 0) => addv(addv(addv(E, T, u), U, v), n, k); const o = { E, n, T, U, at, len, hgt }; for (const k in C) o[k] = at(...C[k]); return o;
}
export function eyeUV(c, EYE) { const S = c.x < 0 ? -1 : 1; const d = sub([c.x * S, c.y, c.z], EYE.E); const u = dot(d, EYE.T) / (EYE.plen ?? EYE.len), v = dot(d, EYE.U) / (EYE.phgt ?? EYE.hgt); return [u, v / Math.max(0.2, 1 - 0.28 * u * u)]; }
const _e = [0, 0, 0];
/** a small realistic eye: dark lid rim, a wet highlight, the pupil (round / slit / bar) and a fibred iris */
export function paintEye(c, o, EYE, { iris, irisL, rim = [30, 26, 26], pupil = 'round', pr = 0.3 }) {
  const [u, v] = eyeUV(c, EYE); const r = Math.hypot(u, v); const ir = Math.hypot(u - 0.04, (v - 0.06) * 0.9); let col, L; o.ro = 0.12;
  const pu = pupil === 'slit' ? Math.abs(u - 0.04) < 0.09 && Math.abs(v - 0.06) < 0.82 : pupil === 'bar' ? Math.abs(v - 0.04) < 0.2 && Math.abs(u - 0.04) < 0.52 : ir < pr;
  if (r > 0.84) { col = rim; L = 0.4; } else if (Math.hypot(u - 0.2, v - 0.42) < 0.15) { col = [232, 228, 216]; L = 0.6; } else if (pu) { col = [12, 9, 9]; L = 0.4; }
  else if (ir < 0.68) { col = mixc(irisL, iris, (ir - 0.3) / 0.38, _e); L = 0.5 + (K.vnoise(Math.atan2(v, u) * 5, ir * 3, 1) - 0.5) * 0.12 - (v > 0.45 ? 0.1 : 0); } else { col = mixc(iris, [50, 34, 20], 0.6, _e); L = 0.42; }
  ramp(col, L, o.col);
}
/** an upright ear (pointed or rounded) on the head: a cupped inner face and a furred back, base at B along up / fwd */
export function ear(M, S, eb, { base, up, fwd, h = 0.079, w = 0.031, d = 0.0175, mid = 0.55, midW = 0.72, tipW = 0.13, cup = 0.35, wB = null, tagIn = 'earIn', tag = 'ear' }) {
  const au = nrm(up), af = nrm(fwd), al = nrm(cross(au, af)); const P = (u, f, l) => S(addv(addv(addv(base, au, u), af, f), al, l));
  const wb = wB || [['head', 0.65], [eb, 0.35]], wE = [[eb, 1]];
  const A = M.v(P(0, d * 0.86, -w * 0.97), wb, [0, 0]), B = M.v(P(0, d * 0.8, w * 1.03), wb, [0, 1]), C = M.v(P(0, -d * 1.14, w * 0.94), wb, [0, 1]), Dd = M.v(P(0, -d * 1.14, -w * 0.87), wb, [0, 0]);
  const A2 = M.v(P(h * mid, d * 0.51, -w * midW * 0.94), wE, [0.5, 0]), B2 = M.v(P(h * mid * 0.95, d * 0.46, w * midW), wE, [0.5, 1]), C2 = M.v(P(h * mid * 0.95, -d * 0.63, w * midW * 0.92), wE, [0.5, 1]), D2 = M.v(P(h * mid, -d * 0.63, -w * midW * 0.85), wE, [0.5, 0]);
  const T = M.v(P(h, -d * 0.17, w * tipW), wE, [1, 0.6]), I = M.v(P(h * cup, -d * 0.29, w * 0.03), wE, [0.3, 0.5]);
  const sx = S([1, 0, 0])[0] - S([0, 0, 0])[0] > 0 ? 1 : -1; const SD = (v) => (sx > 0 ? v : mirX(v));
  const F = { d: SD(af) }, Bk = { d: SD(af.map((x) => -x)) }, Ou = { d: SD(al) }, In = { d: SD(al.map((x) => -x)) };
  for (const [a, b] of [[A, B], [B, B2], [B2, T], [T, A2], [A2, A]]) M.face(a, b, I, tagIn, F);
  M.quad(Dd, C, C2, D2, tag, Bk); M.face(D2, C2, T, tag, Bk); M.quad(B, C, C2, B2, tag, Ou); M.face(B2, C2, T, tag, Ou); M.quad(A, Dd, D2, A2, tag, In); M.face(A2, D2, T, tag, In);
}
/** the skeleton rows: quadRows names, joints from the table (mirrored for _R), z compressed by zs */
export function quadBones(O, JT, zs = 1, tailEnd = null) {
  const rows = quadRows(O); const JZ = {}; for (const k in JT) JZ[k] = [JT[k][0], JT[k][1], JT[k][2] * zs];
  for (const r of rows) { const k = r[0].endsWith('_R') ? r[0].slice(0, -2) + '_L' : r[0]; if (JZ[k]) r[2] = r[0].endsWith('_R') ? mirX(JZ[k]) : JZ[k].slice(); }
  if (tailEnd) rows.tailEnd = [tailEnd[0], tailEnd[1], tailEnd[2] * zs]; return rows;
}

/** a head from rings (7-point halves top .. bottom, eye corners at [2], [3] of rings eyeK, eyeK + 1), eye insets, a nose
 *  cap and the hinged jaw; X places the authored head (a sagittal transform), bones / tags can be renamed (tg) */
export function buildHead(M, D, { X = (p) => p, w0 = null, head = 'head', jaw = 'jaw', tg = (t) => t, q1 = 12 } = {}) {
  const hw = [[head, 1]], jw = [[jaw, 1]], hj = [[jaw, 0.5], [head, 0.5]];
  const H = D.head.map((half, j) => M.ring(half.map(X), j === 0 && w0 ? w0 : hw, (i) => [i / 6, q1 + j], half.map((p) => X(mirX(p))))); // mirrored in the head's own frame (off-centre heads)
  const eyeK = D.eyeK ?? 1, mouthK = D.mouthK ?? 1;
  M.tube(H, (k, i) => { const seg = i < 6 ? i : 11 - i; return tg(k >= mouthK && seg === 5 ? 'mouth' : 'head'); }, (k, i) => k === eyeK && (i === 2 || i === 9));
  if (D.cap0) M.fan(H[0], X(D.cap0), hw, [0.5, q1 - 0.5], tg('head'), M.centre(H[1]));
  if (D.noseTip) M.fan(H[H.length - 1], X(D.noseTip), hw, [0.4, q1 + 8], tg('nose'), M.centre(H[H.length - 2])); // (null: the last ring is left open for a trunk)
  const EYE = D.eye; // an almond inset into each socket, the lids as facets around it
  for (const s of [1, -1]) {
    const S = (p) => X(s > 0 ? p : mirX(p)); const ci = s > 0 ? [2, 3] : [10, 9]; const r0 = H[eyeK], r1 = H[eyeK + 1];
    const UB = r0[ci[0]], LB = r0[ci[1]], UF = r1[ci[0]], LF = r1[ci[1]]; const ring = [];
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, ca = Math.cos(a); ring.push(M.v(S(EYE.at(ca * EYE.len, Math.sin(a) * EYE.hgt * (1 - 0.28 * ca * ca), -0.0014)), hw, [0.42, q1 + 1.5])); }
    const lid = S(EYE.at(0, 0, -0.012)); const cor = [UF, UB, LB, LF];
    for (let k = 0; k < 8; k++) M.face(ring[k], ring[(k + 1) % 8], cor[Math.floor(((k + 0.5) / 8) * 4) % 4], tg('head'), lid);
    for (let q = 0; q < 4; q++) M.face(cor[q], cor[(q + 1) % 4], ring[(q * 2 + 2) % 8], tg('head'), lid);
    M.fan(ring, S(EYE.at(0, 0, -0.0004)), hw, [0.42, q1 + 1.5], tg('eye'), S(EYE.at(0, 0, -0.01)));
  }
  let JR = null;
  if (D.jaw) { // the hinged lower jaw: mouth floor (tongue), lips, the lower side, the underside
    JR = jawPts(D).map((pts, k) => M.ring(pts.map(X), k === 0 ? hj : jw, (i) => [i / 3, k], pts.map((p) => X(mirX(p)))));
    M.tube(JR, (k, i) => tg((i < 1 || i > 4) ? 'tongue' : 'jaw'));
    M.fan(JR[0], X(D.jawBack), hj, [0.5, -0.5], tg('jaw'), M.centre(JR[1]));
    M.fan(JR[JR.length - 1], X(D.chin), jw, [0.5, 6], (i) => tg(i === 0 || i === 5 ? 'tongue' : 'jaw'), M.centre(JR[JR.length - 2]));
  }
  return { H, JR };
}
/** a tube along a polyline (necks, serpent bodies, tails): rings of n points (radius r or [rx, ry]), parallel-transported,
 *  weights by the bone chain; returns the rings (first point at the top) */
export function chainTube(M, pts, rad, { names, parent = null, bonePts, n = 8, tag = 'body', q1 = 0, up = [0, 1, 0], twist = 0, clump = 1 } = {}) {
  const R = []; let s1 = null;
  for (let k = 0; k < pts.length; k++) {
    const d = nrm(sub(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(k - 1, 0)])); s1 = s1 ? nrm(sub(s1, d.map((x) => x * dot(s1, d)))) : nrm(sub(up, d.map((x) => x * dot(up, d)))); const s2 = cross(s1, d);
    const r = Array.isArray(rad[k]) ? rad[k] : [rad[k], rad[k]]; const w = polyW(parent, names, bonePts, pts[k]); const ring = [];
    for (let i = 0; i < n; i++) { const a = ((i + (k % 2) * twist) / n) * Math.PI * 2; const c = i % 2 ? clump : 1; ring.push(M.v(addv(addv(pts[k], s1, Math.cos(a) * r[1] * c), s2, Math.sin(a) * r[0] * c), w, [Math.abs(((i / n + 0.5) % 1) * 2 - 1), q1 + k])); }
    R.push(ring);
  }
  M.tube(R, tag); return R;
}
/** a serpent / reptile head in a local frame (origin at the back of the skull, facing +z, length 1): a flat broad crown
 *  with brow plates, eyes on the sides, a tapering snout, the jaw hinged at the back; place it with X (scale it there) */
const SEYE = makeEye([0.2, 0.105, 0.33], [0.92, 0.16, 0.34], 0.05, 0.05, 0.036, { UB: [-0.075, 0.06, 0.02], LB: [-0.08, -0.055, 0.005], LF: [0.075, -0.05, 0.005], UF: [0.07, 0.06, 0.02] });
export const SERPENT_HEAD = {
  head: [[[0, 0.2, 0], [0.14, 0.19, 0.0], [0.24, 0.14, 0], [0.27, 0.06, 0], [0.26, -0.02, 0.0], [0.18, -0.08, 0], [0, -0.1, 0]],
    [[0, 0.205, 0.2], [0.13, 0.2, 0.2], SEYE.UB, SEYE.LB, [0.24, 0.0, 0.21], [0.17, -0.06, 0.21], [0, -0.075, 0.21]],
    [[0, 0.185, 0.46], [0.11, 0.18, 0.46], SEYE.UF, SEYE.LF, [0.19, 0.0, 0.46], [0.14, -0.05, 0.46], [0, -0.06, 0.46]],
    [[0, 0.15, 0.65], [0.09, 0.145, 0.65], [0.13, 0.11, 0.65], [0.15, 0.06, 0.65], [0.15, 0.01, 0.65], [0.11, -0.04, 0.65], [0, -0.05, 0.65]],
    [[0, 0.11, 0.82], [0.07, 0.105, 0.82], [0.1, 0.08, 0.82], [0.11, 0.045, 0.82], [0.105, 0.01, 0.82], [0.08, -0.025, 0.82], [0, -0.035, 0.82]],
    [[0, 0.075, 0.94], [0.05, 0.07, 0.94], [0.07, 0.055, 0.94], [0.075, 0.035, 0.94], [0.07, 0.01, 0.94], [0.05, -0.012, 0.94], [0, -0.02, 0.94]]],
  eye: SEYE, eyeK: 1, mouthK: 1, noseTip: [0, 0.03, 1.0], cap0: [0, 0.05, -0.06],
  jaw: [[0.1, -0.085, [0.18, -0.075], [0.17, -0.11], -0.13], [0.3, -0.075, [0.16, -0.068], [0.15, -0.1], -0.12], [0.5, -0.066, [0.13, -0.058], [0.12, -0.085], -0.1],
    [0.68, -0.055, [0.1, -0.048], [0.09, -0.072], -0.085], [0.84, -0.04, [0.072, -0.033], [0.06, -0.055], -0.065], [0.94, -0.028, [0.045, -0.02], [0.035, -0.04], -0.048]],
  jawBack: [0, -0.11, 0.05], chin: [0, -0.035, 0.98],
};
/** a sagittal placement: scale k, pitch (nose down +), yaw, then translate to o (a head's X) */
export const place = (o, k = 1, pitch = 0, yaw = 0) => { const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw); return (p) => { const x = p[0] * k, y0 = p[1] * k, z0 = p[2] * k; const y = y0 * cp - z0 * sp, z = y0 * sp + z0 * cp; return [o[0] + x * cy + z * sy, o[1] + y, o[2] - x * sy + z * cy]; }; };
/** fangs and a forked tongue for a serpent head built with X (local units), on its head / jaw bones */
export function serpentMouth(M, X, k, head = 'head', jaw = 'jaw', tag = 'tooth') {
  for (const s of [1, -1]) { const S = (p) => X(s > 0 ? p : mirX(p)); M.spike(S([0.07, -0.03, 0.8]), [0, -1, 0.25], 0.12 * k, 0.018 * k, [[head, 1]], tag, 3, [0, 0, 1]); for (const z of [0.4, 0.6]) M.spike(S([0.11, -0.05, z]), [0, -1, -0.1], 0.04 * k, 0.01 * k, [[head, 1]], tag, 3, [0, 0, 1]); }
}
/** a bovine head in a local frame (origin at the poll, facing +z along the face, metres: a 0.53 m bull's head): the broad
 *  flat poll and forehead, eyes on the sides under the brow, the long face, the broad muzzle with the bare nose pad, the
 *  deep cheek and jowl; the jaw hinged under the cheek. Horns and ears are added by the user (see bullHorns) */
const BEYE2 = makeEye([0.118, 0.012, 0.135], [0.95, 0.1, 0.22], 0.12, 0.0175, 0.0115, { UB: [-0.027, 0.02, 0.006], LB: [-0.029, -0.018, 0.002], LF: [0.026, -0.016, 0.001], UF: [0.024, 0.019, 0.006] });
export const BULL_HEAD = {
  head: [[[0, 0.06, 0], [0.08, 0.065, 0], [0.12, 0.035, 0.005], [0.13, -0.04, 0.01], [0.12, -0.12, 0.02], [0.08, -0.18, 0.03], [0, -0.2, 0.035]],
    [[0, 0.075, 0.1], [0.09, 0.072, 0.1], BEYE2.UB, BEYE2.LB, [0.12, -0.1, 0.11], [0.082, -0.16, 0.115], [0, -0.175, 0.12]],
    [[0, 0.072, 0.17], [0.085, 0.07, 0.17], BEYE2.UF, BEYE2.LF, [0.11, -0.09, 0.18], [0.075, -0.14, 0.185], [0, -0.15, 0.19]],
    [[0, 0.058, 0.27], [0.068, 0.056, 0.27], [0.09, 0.03, 0.272], [0.095, -0.02, 0.275], [0.09, -0.07, 0.278], [0.068, -0.108, 0.28], [0, -0.115, 0.282]],
    [[0, 0.044, 0.37], [0.062, 0.042, 0.37], [0.084, 0.02, 0.372], [0.09, -0.02, 0.374], [0.086, -0.06, 0.376], [0.066, -0.092, 0.378], [0, -0.098, 0.38]],
    [[0, 0.034, 0.45], [0.064, 0.032, 0.45], [0.088, 0.012, 0.452], [0.096, -0.02, 0.454], [0.092, -0.055, 0.456], [0.072, -0.08, 0.458], [0, -0.085, 0.46]],
    [[0, 0.026, 0.5], [0.06, 0.023, 0.5], [0.084, 0.006, 0.502], [0.09, -0.022, 0.504], [0.087, -0.05, 0.506], [0.068, -0.07, 0.507], [0, -0.074, 0.508]],
    [[0, 0.016, 0.522], [0.05, 0.013, 0.523], [0.07, 0, 0.524], [0.075, -0.022, 0.525], [0.072, -0.045, 0.526], [0.056, -0.06, 0.526], [0, -0.064, 0.526]]],
  eye: BEYE2, eyeK: 1, mouthK: 3, noseTip: [0, -0.02, 0.534], cap0: [0, -0.07, -0.05],
  jaw: [[0.24, -0.118, [0.075, -0.11], [0.075, -0.15], -0.168], [0.32, -0.11, [0.066, -0.102], [0.066, -0.14], -0.155], [0.4, -0.1, [0.062, -0.092], [0.06, -0.128], -0.142],
    [0.46, -0.09, [0.066, -0.082], [0.06, -0.114], -0.13], [0.505, -0.08, [0.058, -0.072], [0.05, -0.1], -0.116]],
  jawBack: [0, -0.16, 0.2], chin: [0, -0.1, 0.515],
};
/** the bovine extras on a placed BULL_HEAD (X = its placement): sideways ears and the horns (pts, radii authored for
 *  side +1 in the head frame), on bones head / ear_L|R */
export function bullHorns(M, X, { horn: hp, rad, head = 'head', ears = ['ear_L', 'ear_R'], earH = 0.13, tag = 'horn', n = 7 }) {
  for (const s of [1, -1]) {
    const S = (p) => X(s > 0 ? p : mirX(p)); const hw = [[head, 1]];
    horn(M, hp.map(S), rad, hw, tag, n);
    if (ears) ear(M, S, ears[s > 0 ? 0 : 1], { base: [0.112, -0.02, 0.045], up: [1, -0.25, -0.25], fwd: [0.1, 0.1, 1], h: earH, w: earH * 0.36, d: earH * 0.12, mid: 0.5, midW: 1.05, tipW: 0.35, wB: [[head, 0.7], [ears[s > 0 ? 0 : 1], 0.3]] });
  }
}
/** resample a half profile to n points by arc length */
const resample = (half, n) => { const L = [0]; for (let i = 1; i < half.length; i++) L.push(L[i - 1] + Math.hypot(...sub(half[i], half[i - 1]))); const T = L[L.length - 1], out = [];
  for (let k = 0; k < n; k++) { const s = (k / (n - 1)) * T; let i = 1; while (i < half.length - 1 && L[i] < s) i++; out.push(lerp3(half[i - 1], half[i], Math.min(1, (s - L[i - 1]) / ((L[i] - L[i - 1]) || 1)))); } return out; };
/** neck rings (stations 9 ..) from the trunk's last body station to a placed head's first ring: bulge swells each ring
 *  about its centre, keel drops the underside (a dewlap), scale sizes the head end */
export function bridgeNeck(trunk, head0, { n = 3, bulge = [1.1, 1.08, 1.03], keel = 0, scale = 1.08 } = {}) {
  const body = trunk.filter(([st]) => st < 9), last = body[body.length - 1][1]; const h9 = resample(head0, 9);
  const hc = [0, (h9[0][1] + h9[8][1]) / 2, (h9[0][2] + h9[8][2]) / 2]; const hs = h9.map((p) => [p[0] * scale, hc[1] + (p[1] - hc[1]) * scale, hc[2] + (p[2] - hc[2]) * scale]);
  const out = [...body];
  for (let j = 1; j <= n; j++) {
    const t = j / (n + 1); const r = last.map((p, i) => lerp3(p, hs[i], t)); const c = [0, (r[0][1] + r[8][1]) / 2, (r[0][2] + r[8][2]) / 2]; const b = bulge[j - 1] ?? 1;
    out.push([8 + j, r.map((p, i) => { const q = [p[0] * b, c[1] + (p[1] - c[1]) * b, c[2] + (p[2] - c[2]) * b]; if (keel && i >= 6) q[1] -= keel * (i === 8 ? 1 : i === 7 ? 0.55 : 0.15) * Math.sin(Math.PI * Math.min(1, t * 1.25)); return q; })]);
  }
  return out;
}
/** the trunk and neck rings as explicit 9-point half profiles [station, half] */
export function trunkHalves(D) {
  if (D.trunk) return D.trunk; const out = [];
  for (const [st, z, top, bot, W, bulge = {}] of D.body) { const ww = w7(W).map((x, i) => x * (bulge[i] ?? 1)); out.push([st, [[0, top, z], ...F7.map((f, i) => [ww[i], top + (bot - top) * f, z]), [0, bot, z]]]); }
  D.neck.forEach(([T, B, W, bulge = {}], j) => { const ww = w7(W).map((x, i) => x * (bulge[i] ?? 1)); out.push([9 + j, [[0, T[0], T[1]], ...F7.map((f, i) => [ww[i], T[0] + (B[0] - T[0]) * f, T[1] + (B[1] - T[1]) * f]), [0, B[0], B[1]]]]); });
  return out;
}
/** jaw rings as explicit 4-point halves (floor, lip, lower side, underside) */
export const jawPts = (D) => D.jaw.map((r) => (typeof r[0] === 'number' ? [[0, r[1], r[0]], [r[2][0], r[2][1], r[0]], [r[3][0], r[3][1], r[0]], [0, r[4], r[0]]] : r));
/** an eye frame carried through a warp P (the inset is built from the warped points, the painter reads the warped frame) */
export function warpEye(E, P) {
  const E2 = P(E.E), t = sub(P(E.at(E.len, 0)), E2), u = sub(P(E.at(0, E.hgt)), E2);
  return { E: E2, T: nrm(t), U: nrm(u), n: nrm(sub(P(E.at(0, 0, 0.01)), E2)), len: E.len, hgt: E.hgt, plen: Math.hypot(...t), phgt: Math.hypot(...u), at: (a, b, k = 0) => P(E.at(a, b, k)) };
}
const partOf = (k) => (/^(head|jaw|ear)/.test(k) ? 'head' : /^tail/.test(k) ? 'tail' : /^(farm|fore|fpaw|thigh|shin|hock)/.test(k) ? 'leg' : 'trunk');
/** a species built from another's tables: every point through the warp P(p, part) (part: trunk | head | leg | tail), limb
 *  ring sizes measured through the warp and scaled by legK(ring, 'fore' | 'hind'); the head block's own transform is baked in */
export function morphQuad(D, P, { legK = () => 1, keepTail = false } = {}) {
  const HX = D.HX || ((p) => p), PH = (p) => P(HX(p), 'head'); const o = { ...D, HX: null, body: null, neck: null, zs: 1 };
  o.trunk = trunkHalves(D).map(([st, h]) => [st, h.map((p) => P(p, 'trunk'))]);
  o.head = D.head.map((r) => r.map(PH)); o.jaw = jawPts(D).map((r) => r.map(PH)); for (const k of ['jawBack', 'chin', 'noseTip']) o[k] = PH(D[k]);
  o.rump = P(D.rump, 'trunk'); o.eye = warpEye(D.eye, PH);
  const legs = (TAB, key) => TAB.map(([c, f, b, wo, wi, m], k) => { const c2 = P(c, 'leg'); const g = (d) => Math.hypot(...sub(P(addv(c, d), 'leg'), c2)) * legK(k, key); return [c2, g([0, 0, f]), g([0, 0, -b]), g([wo, 0, 0]), g([-wi, 0, 0]), m]; });
  o.fore = legs(D.fore, 'fore'); o.hind = legs(D.hind, 'hind');
  if (!keepTail && D.tail) { o.tail = D.tail.map(([p, r]) => { const p2 = P(p, 'tail'); return [p2, Math.hypot(...sub(P(addv(p, [r, 0, 0]), 'tail'), p2))]; }); o.tailTip = P(D.tailTip, 'tail'); o.tailEnd = P(D.tailEnd, 'tail'); }
  o.joints = {}; for (const k in D.joints) o.joints[k] = P(D.joints[k], partOf(k));
  return o;
}

/**
 * D: { joints (authored, _L side), body, neck, head (7-point half rings; eye corners at [2], [3] of rings eyeK, eyeK + 1), eye, noseTip, rump,
 *   jaw / jawBack / chin, fore / hind ([centre, front, back, outer, inner, mul8?] per ring), foot 'paw' | 'hoof', claw [fore, hind] spacing,
 *   tail [[axis point, radius], ...] / tailTip / tailN / tailClump, HX (head-block transform), zs, legPull(st, h), extras(M, ctx) }
 */
export function buildQuad(D) {
  const M = new LowPoly(); const HX = D.HX || ((p) => p); const J = D.joints; const TW = D.trunkW || TRUNK_W;
  const legPull = D.legPull || ((st, h) => { if (h < 0.4 || h > 0.97) return null; const k = Math.min(1, (h - 0.4) / 0.3); const sh = st >= 6 && st <= 9 ? 0.3 - Math.max(0, Math.abs(st - 7.5) - 0.5) * 0.15 : 0, hp = st <= 2 ? (st <= 1.5 ? 0.32 : 0.16) : 0; return sh ? ['farm_L', sh * k] : hp ? ['thigh_L', hp * k] : null; });
  const wTrunk = (st) => (i) => { const base = wAtTab(TW, st); const p = legPull(st, i / 8); return p ? [...base.map(([b, x]) => [b, x * (1 - p[1])]), p] : base; };
  const BN = trunkHalves(D).map(([st, half]) => M.ring(half, wTrunk(st), (i) => [i / 8, st]));
  M.tube(BN, 'fur');
  let H = null, JR = null; // D.head null: the front is closed with a cap at D.cap (a centaur's horse body)
  if (D.head) { ({ H, JR } = buildHead(M, D, { X: HX, w0: wTrunk(12) })); M.zip(BN[BN.length - 1], H[0], 'head'); } else M.fan(BN[BN.length - 1], D.cap, wTrunk(11)(4), [0.5, 12], 'fur', M.centre(BN[BN.length - 2]));
  M.fan(BN[0], D.rump, [['pelvis', 1]], [0.5, -0.5], 'fur', M.centre(BN[1]));
  const legs = { fore: [], hind: [] };
  const legRing = ([c, f, b, wo, wi, m], s, w, k, n) => {
    const pts = [[0, f], [wo * 0.74, f * 0.72], [wo, (f - b) * 0.12], [wo * 0.74, -b * 0.72], [0, -b], [-wi * 0.74, -b * 0.72], [-wi, (f - b) * 0.12], [-wi * 0.74, f * 0.72]];
    const ww = s > 0 ? w : w.map(([bn, x]) => [mirB(bn), x]);
    return pts.map(([x, z], i) => { const g = m ? m[i] : 1; return M.v([(c[0] + x * g) * s, c[1], c[2] + z * g], ww, [k / (n - 1), x]); });
  };
  const hoof = D.foot === 'hoof', tol = D.legTol ?? 0.022;
  for (const s of [1, -1]) for (const [TAB, ch, par, key, claw] of [[D.fore, ['farm_L', 'fore_L', 'fpaw_L'], 'spine3', 'fore', D.claw?.[0] ?? 0.0115], [D.hind, ['thigh_L', 'shin_L', 'hock_L'], 'pelvis', 'hind', D.claw?.[1] ?? 0.0105]]) {
    if (!TAB) continue; const chain = ch.map((n) => [n, J[n][1]]); const n = TAB.length;
    const WT = TAB.map((r, k) => limbW(par, chain, k, r[0][1], tol));
    const rings = TAB.map((r, k) => legRing(r, s, WT[k], k, n)); legs[key].push(rings);
    M.tube(rings, (k) => (hoof ? (k >= n - 2 ? 'hoof' : 'leg') : k >= n - 3 ? 'paw' : 'leg'));
    const last = TAB[n - 1], lw = WT[n - 1].map(([b, x]) => [s > 0 ? b : mirB(b), x]);
    M.fan(rings[n - 1], [last[0][0] * s, 0.002, last[0][2] - 0.004], lw, [1, 0], hoof ? 'sole' : 'pad', [last[0][0] * s, 0.06, last[0][2]]);
    if (!hoof && claw) for (let t = 0; t < 4; t++) { const x = (t - 1.5) * claw, zf = last[0][2] + last[1] - 0.006 - Math.abs(t - 1.5) * 0.004; M.spike([(last[0][0] + x) * s, 0.009 * (D.clawY ?? 1), zf], [0, -0.55, 1], 0.013 * (D.clawL ?? 1), 0.0032 * (D.clawL ?? 1), lw, 'claw', 3); }
  }
  let TR = null;
  if (D.tail) { // rings perpendicular to the axis, alternate points pulled in (faceted fur clumps), twisted per ring
    const names = []; for (let i = 1; i <= D.tailN; i++) names.push('tail' + i); const pts = names.map((n) => J[n]).concat([D.tailEnd]); const T = D.tail, cl = D.tailClump ?? 0.84, nS = D.tailSides ?? 8;
    TR = T.map(([p, r], k) => {
      const nx = T[Math.min(k + 1, T.length - 1)][0], pv = T[Math.max(k - 1, 0)][0]; const d = nrm(sub(k === T.length - 1 ? D.tailTip : nx, k === 0 ? p : pv));
      const s1 = [1, 0, 0], s2 = nrm(cross(d, s1)); const w = polyW('pelvis', names, pts, p); const out = [];
      for (let i = 0; i < nS; i++) { const a = ((i + (k % 2) * 0.5) / nS) * Math.PI * 2; const rr = r * (i % 2 ? cl : 1); out.push(M.v(addv(addv(p, s1, Math.sin(a) * rr * 0.92), s2, -Math.cos(a) * rr), w, [k / T.length, (1 + Math.cos(a)) / 2])); }
      return out;
    });
    M.tube(TR, 'tail'); M.fan(TR[TR.length - 1], D.tailTip, [[names[names.length - 1], 1]], [1, 0.5], 'tail', T[T.length - 1][0]);
  }
  D.extras?.(M, { H, BN, JR, TR, legs, HX, J, EYE: D.eye });
  if (D.zs && D.zs !== 1) { const seen = new Set(); for (const p of M.P) if (!seen.has(p)) { seen.add(p); p[2] *= D.zs; } }
  return M;
}
/** a ruff / mane of broad flat locks along trunk rings: rows of [ring index, profile points, len, width, droop] */
export function ruff(M, BN, rows, wOf, tag = 'fur') {
  for (const [ri, pts, len, w, droop = 0.6, out = 0.45] of rows) {
    const R = BN[ri], c = M.centre(R), last = (R.half ?? 9) - 1;
    for (const i of pts) for (const s of i === 0 || i === last ? [1] : [1, -1]) {
      const v = s > 0 ? R[i] : R[R.length - i]; const p = M.P[v]; const n = nrm([p[0], p[1] - c[1], (p[2] - c[2]) * 0.3]);
      const dir = nrm(addv([0, -droop, -0.75], n, out)); M.tuft(addv(p, n, -0.004), dir, len, w, w * 0.22, cross(dir, n), M.W[v], tag, M.Q[v]);
    }
  }
}
/** a tapering faceted horn / tusk / spur along a polyline: n-sided rings (parallel-transported), capped at both ends;
 *  rad per point (the last point is the tip), w = weights (or w(k)), q = [along, around] */
export function horn(M, pts, rad, w, tag, n = 5, flat = 1, up = [0, 1, 0]) {
  const W = typeof w === 'function' ? w : () => w; const R = []; let s1 = null;
  for (let k = 0; k < pts.length - 1; k++) {
    const d = nrm(sub(pts[k + 1], pts[Math.max(k - 1, 0)])); s1 = s1 ? nrm(sub(s1, d.map((x) => x * dot(s1, d)))) : nrm(cross(d, Math.abs(dot(d, up)) < 0.9 ? up : [1, 0, 0])); const s2 = cross(d, s1); const ring = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ring.push(M.v(addv(addv(pts[k], s1, Math.cos(a) * rad[k]), s2, Math.sin(a) * rad[k] * flat), W(k), [k / (pts.length - 1), i / n])); }
    R.push(ring);
  }
  M.tube(R, tag); const e = pts.length - 1; M.fan(R[R.length - 1], pts[e], W(e), [1, 0], tag, pts[e - 1]);
  M.fan(R[0], addv(pts[0], nrm(sub(pts[0], pts[1])), rad[0] * 0.4), W(0), [0, 0], tag, pts[1]); return R;
}
/** shared painters for the hard parts: teeth, claws, pads, hooves, tongue, gums; returns true when handled */
export function paintParts(c, o, P) {
  const t = c.tag;
  if (t === 'tooth') { ramp(P.tooth || [221, 210, 184], 0.5 + c.ny * 0.06 + (fh(c.f) - 0.5) * 0.08, o.col); o.ro = 0.35; return true; }
  if (t === 'claw' || t === 'horn' || t === 'tusk') { const b = P[t] || [46, 41, 37]; const k = t === 'claw' ? 0 : c.q0; ramp(b, 0.46 + c.ny * 0.1 + (t !== 'claw' && Math.sin(k * 60) > 0.6 ? -0.06 : 0) + k * (P[t + 'Tip'] ?? 0), o.col); o.ro = 0.4; return true; }
  if (t === 'pad') { ramp(P.pad || [51, 46, 47], 0.42 + (K.cells3(c.x / 0.007, 0, c.z / 0.007)[0] < 0.25 ? 0.05 : 0), o.col); o.ro = 0.75; return true; }
  if (t === 'hoof' || t === 'sole') { const b = P.hoof || [40, 34, 30]; const g = Math.sin(c.y * 900) > 0.7 ? -0.05 : 0; ramp(b, (t === 'sole' ? 0.36 : 0.46 + c.ny * 0.08) + g + (P.cloven && Math.abs(c.x * (c.x < 0 ? -1 : 1) - P.cloven[c.z > 0 ? 0 : 1]) < 0.0025 && c.nz > 0.2 ? -0.12 : 0), o.col); o.ro = 0.45; return true; }
  if (t === 'tongue') { ramp(c.q0 > 0.27 && c.q1 > 0.6 ? P.lip || [30, 26, 28] : P.tongue || [150, 80, 86], 0.48 + (Math.abs(c.x) < 0.0025 ? -0.1 : 0) + Math.sin(c.z * 420) * 0.03, o.col); o.ro = 0.5; return true; }
  if (t === 'mouth') { ramp(c.q0 < 0.86 ? P.lip || [30, 26, 28] : P.gum || [74, 37, 41], 0.45 + (Math.sin(c.z * 520) > 0.55 ? 0.07 : 0), o.col); o.ro = 0.5; return true; }
  return false;
}
/** finish an lpGeometry asset: painted material (crisp texels), wound map from sites on the allowed tags */
export function lpAsset(M, names, coat, { atlas = 512, dens = {}, ok = (t) => t === 'fur' || t === 'leg' || t === 'tail', wounds = 12, wl = 1, gap = 0.13, cone } = {}) {
  const G = lpGeometry(M, names, { atlas, dens, cone }); const mat = K.paintedMat(lpPaint(M, G, atlas, coat));
  for (const k of ['map', 'roughnessMap', 'metalnessMap', 'emissiveMap']) if (mat[k]) { mat[k].magFilter = THREE.NearestFilter; mat[k].minFilter = THREE.NearestMipmapLinearFilter; mat[k].needsUpdate = true; }
  const sites = []; let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let tries = 0; tries < 800 && sites.length < wounds; tries++) { const f = Math.floor(rnd() * M.F.length); if (!ok(M.F[f].tag)) continue; const [a, b, c] = M.F[f].v; const p = [0, 1, 2].map((k) => (M.P[a][k] + M.P[b][k] + M.P[c][k]) / 3);
    if (sites.some((s) => Math.hypot(...sub(s.p, p)) < gap * wl)) continue; sites.push({ p, n: G.FN[f], len: (0.07 + (sites.length % 3) * 0.03) * 0.85 * wl, wid: (0.011 + (sites.length % 2) * 0.005) * 0.85 * wl }); }
  const wf = paintWounds(null, { sites, seed: 3, select: (c) => ok(c.tag) });
  const wound = woundTex(lpPaint(M, G, atlas, (c, o) => { wf(c, o); }, { bg: [255, 0, 0], orm: false }).canvas);
  return { geo: G.geo, mat, wound };
}

// =====================================================================================================================
// THE WOLF
// =====================================================================================================================
// skeleton: the quadruped template's names and hierarchy (every clip / acting role keeps working), joints moved onto
// real wolf landmarks (hip, stifle, hock, shoulder, elbow, carpus, atlas, jaw hinge)
// the head block (skull, jaw, eyes, ears, teeth and their joints) is authored in place, then scaled about the occiput
// (the muzzle ahead of the stop is compressed by MZ)
const HP = [0, 0.895, 0.535], HS = 1.05, HT = [0, -0.014, -0.026], STOP = 0.66, MZ = 0.86;
const HX = (p) => { const z = p[2] > STOP ? STOP + (p[2] - STOP) * MZ : p[2]; return [HP[0] + (p[0] - HP[0]) * HS + HT[0], HP[1] + (p[1] - HP[1]) * HS + HT[1], HP[2] + (z - HP[2]) * HS + HT[2]]; };
const HXi = (c) => { c.x = HP[0] + (c.x - HT[0] - HP[0]) / HS; c.y = HP[1] + (c.y - HT[1] - HP[1]) / HS; const z = HP[2] + (c.z - HT[2] - HP[2]) / HS; c.z = z > STOP ? STOP + (z - STOP) / MZ : z; };
const O = { Lb: 0.95, Hw: 0.85, W: 0.16, Ln: 0.34, Lh: 0.4, Hd: 0, tail: 4, tailDir: [0, -0.55, -1], tailLen: 0.72 };
const JOINT = {
  pelvis: [0, 0.7, -0.36], spine1: [0, 0.71, -0.14], spine2: [0, 0.72, 0.08], spine3: [0, 0.725, 0.28], neck1: [0, 0.73, 0.39], neck2: [0, 0.79, 0.47], head: [0, 0.85, 0.548], jaw: [0, 0.8, 0.575],
  ear_L: [0.05, 0.9, 0.552], tail1: [0, 0.695, -0.45], tail2: [0, 0.632, -0.525], tail3: [0, 0.548, -0.585], tail4: [0, 0.455, -0.622],
  farm_L: [0.072, 0.585, 0.372], fore_L: [0.078, 0.44, 0.335], fpaw_L: [0.073, 0.148, 0.345], thigh_L: [0.072, 0.645, -0.37], shin_L: [0.09, 0.425, -0.272], hock_L: [0.081, 0.208, -0.428],
};
for (const k of ['head', 'jaw', 'ear_L']) JOINT[k] = HX(JOINT[k]);
const ZS = 0.94; // a wolf is only a little longer than tall: the whole animal is compressed front-to-back
const BONES = quadBones(O, JOINT, ZS, [0, 0.33, -0.65]);

// ---------------------------------------------------------------- anatomy tables (metres; +z forward, +x = left)
// trunk rings: [s, z, dorsal y, ventral y, half-widths at FR, landmark bulges {profile index: factor}]; neck rings: [[top y, z], [throat y, z], widths, bulges]
const BODY = [
  [0, -0.468, 0.69, 0.575, [0.03, 0.056, 0.072, 0.064, 0.036]], // rump: ischium, under the tail
  [1, -0.415, 0.737, 0.548, [0.047, 0.086, 0.11, 0.104, 0.058], { 2: 1.05, 3: 1.03 }], // croup, the hip joints
  [1.5, -0.365, 0.748, 0.55, [0.05, 0.092, 0.113, 0.103, 0.057], { 1: 1.1, 2: 1.05 }], // the points of the hip
  [2, -0.315, 0.754, 0.553, [0.051, 0.09, 0.112, 0.1, 0.055]], // ilium wings
  [3, -0.19, 0.758, 0.572, [0.047, 0.08, 0.097, 0.088, 0.05], { 5: 0.95, 6: 0.94 }], // loin: the tucked waist, flank fold
  [4, -0.07, 0.762, 0.522, [0.051, 0.09, 0.113, 0.104, 0.056], { 4: 1.03 }], // last ribs
  [5, 0.05, 0.768, 0.455, [0.055, 0.097, 0.123, 0.113, 0.06], { 3: 1.02 }], // ribcage
  [6, 0.16, 0.784, 0.415, [0.055, 0.098, 0.123, 0.108, 0.056]], // deepest chest, just behind the elbows
  [6.5, 0.21, 0.795, 0.414, [0.054, 0.098, 0.124, 0.109, 0.057], { 1: 1.05, 2: 1.06 }], // behind the scapula
  [7, 0.258, 0.806, 0.42, [0.052, 0.097, 0.124, 0.11, 0.058], { 1: 1.07, 2: 1.07 }], // withers, the shoulder blades
  [7.5, 0.3, 0.803, 0.432, [0.054, 0.1, 0.126, 0.114, 0.062], { 1: 1.06, 2: 1.05, 4: 1.04 }], // scapula spine, the shoulder mass
  [8, 0.34, 0.798, 0.444, [0.056, 0.104, 0.128, 0.118, 0.066], { 4: 1.06, 5: 1.04 }], // front of the shoulder, the chest ruff
];
// the neck carries the ruff: thick, alternate profile points pushed out (shaggy facets)
const SHAG = { 1: 1.04, 2: 0.98, 3: 1.06, 4: 0.97, 5: 1.07, 6: 0.98 };
const NECK = [
  [[0.806, 0.38], [0.482, 0.462], [0.062, 0.112, 0.134, 0.122, 0.066], SHAG], // base of the neck, prosternum
  [[0.842, 0.43], [0.55, 0.52], [0.062, 0.11, 0.13, 0.116, 0.062], SHAG], // the ruff, deepest under the throat
  [[0.872, 0.476], [0.642, 0.542], [0.054, 0.096, 0.112, 0.096, 0.052], { 3: 1.04, 5: 1.05 }], // throat latch
];
// the eye: centre, gaze (forward-lateral), slant; the socket corners become head-ring vertices
const EYE = makeEye([0.054, 0.866, 0.611], [0.72, 0.06, 0.69], 0.24, 0.0118, 0.0058, { UB: [-0.0175, 0.0165, 0.004], LB: [-0.02, -0.0145], LF: [0.018, -0.0135, -0.001], UF: [0.0148, 0.0152, 0.0045] });
const HEAD = [
  [[0, 0.905, 0.535], [0.042, 0.9, 0.54], [0.07, 0.876, 0.548], [0.083, 0.826, 0.556], [0.074, 0.788, 0.562], [0.052, 0.762, 0.568], [0, 0.748, 0.578]], // behind the skull, cheek ruff
  [[0, 0.913, 0.582], [0.04, 0.908, 0.585], EYE.UB, EYE.LB, [0.071, 0.806, 0.597], [0.05, 0.786, 0.606], [0, 0.792, 0.61]], // zygomatic arch
  [[0, 0.901, 0.624], [0.029, 0.898, 0.627], EYE.UF, EYE.LF, [0.052, 0.812, 0.637], [0.041, 0.789, 0.643], [0, 0.8, 0.643]], // brow and eye
  [[0, 0.875, 0.665], [0.026, 0.872, 0.666], [0.04, 0.86, 0.666], [0.048, 0.834, 0.668], [0.047, 0.808, 0.669], [0.039, 0.786, 0.67], [0, 0.798, 0.67]], // stop
  [[0, 0.86, 0.71], [0.021, 0.857, 0.71], [0.034, 0.846, 0.71], [0.041, 0.825, 0.711], [0.04, 0.8, 0.712], [0.034, 0.781, 0.712], [0, 0.794, 0.712]], // muzzle
  [[0, 0.844, 0.753], [0.017, 0.841, 0.753], [0.027, 0.831, 0.754], [0.032, 0.813, 0.755], [0.031, 0.793, 0.756], [0.027, 0.777, 0.756], [0, 0.788, 0.756]], // front muzzle
  [[0, 0.837, 0.776], [0.014, 0.835, 0.778], [0.021, 0.826, 0.78], [0.024, 0.81, 0.782], [0.022, 0.795, 0.782], [0.019, 0.779, 0.781], [0, 0.783, 0.781]], // nose leather
  [[0, 0.829, 0.789], [0.011, 0.827, 0.791], [0.017, 0.82, 0.793], [0.019, 0.809, 0.795], [0.017, 0.798, 0.794], [0.013, 0.787, 0.79], [0, 0.789, 0.789]], // the nose's front face
];
// lower jaw rings: [z, mouth-floor y, lip [x, y], lower side [x, y], underside y]
const JAW = [[0.568, 0.768, [0.048, 0.778], [0.048, 0.75], 0.756], [0.61, 0.768, [0.042, 0.784], [0.039, 0.747], 0.737], [0.66, 0.769, [0.033, 0.784], [0.03, 0.751], 0.741],
  [0.71, 0.769, [0.027, 0.78], [0.025, 0.755], 0.746], [0.752, 0.769, [0.021, 0.776], [0.019, 0.759], 0.752], [0.77, 0.77, [0.014, 0.775], [0.013, 0.762], 0.757]];
// legs (the _L side): horizontal 8-point rings [centre, front, back, outer, inner, muscle multipliers per point]; buried tops, flat soles
// fore: the triceps behind the elbow, the forearm's extensor (front-outer) and flexor (back-inner) masses over a slim cannon
const FORE = [[[0.064, 0.61, 0.36], 0.06, 0.066, 0.042, 0.034], [[0.071, 0.52, 0.352], 0.058, 0.084, 0.046, 0.036, [1, 1.08, 1, 1.1, 1.06, 1, 1, 1]],
  [[0.078, 0.44, 0.33], 0.048, 0.062, 0.042, 0.034, [1, 1.12, 1.04, 1, 1.08, 1.12, 1, 1]], [[0.078, 0.37, 0.333], 0.043, 0.038, 0.036, 0.031, [1.04, 1.14, 1, 0.96, 1, 1.12, 1, 1.04]],
  [[0.075, 0.25, 0.34], 0.029, 0.027, 0.025, 0.023], [[0.073, 0.15, 0.345], 0.026, 0.031, 0.025, 0.023], [[0.072, 0.098, 0.352], 0.023, 0.021, 0.023, 0.022],
  [[0.071, 0.048, 0.368], 0.037, 0.025, 0.03, 0.028], [[0.071, 0.014, 0.372], 0.049, 0.033, 0.033, 0.031]];
// hind: the quadriceps over the stifle, the hamstring (biceps femoris) behind, the gaskin, the Achilles tendon to the hock
const HIND = [[[0.058, 0.665, -0.365], 0.074, 0.074, 0.046, 0.038], [[0.075, 0.575, -0.345], 0.092, 0.1, 0.058, 0.04, [1.06, 1.1, 1, 1.12, 1.04, 1, 1, 1]],
  [[0.085, 0.485, -0.31], 0.08, 0.088, 0.054, 0.038, [1.1, 1.08, 1, 1.1, 1.06, 1, 1, 1.04]], [[0.09, 0.415, -0.298], 0.06, 0.078, 0.047, 0.035, [1.08, 1.04, 1, 1.06, 1.1, 1.04, 1, 1]],
  [[0.088, 0.33, -0.355], 0.04, 0.06, 0.036, 0.031, [1, 1, 1, 1.08, 1.12, 1.06, 1, 1]], [[0.084, 0.255, -0.403], 0.029, 0.043, 0.027, 0.024],
  [[0.081, 0.205, -0.427], 0.025, 0.043, 0.025, 0.023], [[0.078, 0.12, -0.418], 0.022, 0.021, 0.021, 0.02], [[0.076, 0.047, -0.405], 0.032, 0.023, 0.027, 0.025],
  [[0.076, 0.013, -0.398], 0.044, 0.029, 0.03, 0.028]];
// tail: axis points, radii (bushy in the middle)
const TAIL = [[[0, 0.712, -0.425], 0.032], [[0, 0.692, -0.47], 0.04], [[0, 0.648, -0.522], 0.045], [[0, 0.588, -0.563], 0.048], [[0, 0.518, -0.598], 0.048], [[0, 0.447, -0.623], 0.044], [[0, 0.382, -0.638], 0.034]];

/** the canid head parts on the wolf's authored head: cheek ruff blades, teeth, ears; W maps a wolf-head point to the
 *  final model, k scales sizes, ear = overrides for the ear shape */
export function canidHead(M, W, { k = 1, ear: eo = {}, cheek = 1 } = {}) {
  for (const s of [1, -1]) {
    const X = (p) => W(s > 0 ? p : mirX(p)), D = (d) => (s > 0 ? d : mirX(d)); const up = [['head', 1]], lo = [['jaw', 1]];
    // the cheek ruff: broad flat blades flaring out and back below the ears (a canid's wide face)
    if (cheek) for (const [b, d, len, w, q] of [[[0.078, 0.836, 0.553], [0.72, -0.2, -0.66], 0.042, 0.02, 0.42], [[0.074, 0.806, 0.557], [0.7, -0.45, -0.55], 0.04, 0.019, 0.58], [[0.06, 0.776, 0.563], [0.55, -0.7, -0.45], 0.034, 0.016, 0.74]])
      M.tuft(X(b), D(d), len * k * cheek, w * k, 0.007 * k, [0, 0.4, -1], [['head', 0.7], ['neck2', 0.3]], 'head', [q, 12.2]);
    M.spike(X([0.021, 0.785, 0.749]), [-0.05 * s, -1, 0.15], 0.022 * k, 0.0045 * k, up, 'tooth', 3, [0, 0, 1]); // upper canine
    M.spike(X([0.017, 0.771, 0.765]), [0.04 * s, 1, -0.2], 0.019 * k, 0.004 * k, lo, 'tooth', 3, [0, 0, 1]); // lower canine
    for (const [x, z] of [[0.036, 0.664], [0.033, 0.694], [0.029, 0.722]]) M.spike(X([x, 0.787, z]), [0, -1, 0], 0.012 * k, 0.0048 * k, up, 'tooth', 3, [0, 0, 1]);
    for (const [x, z] of [[0.031, 0.68], [0.027, 0.71]]) M.spike(X([x, 0.771, z]), [0, 1, 0], 0.011 * k, 0.0045 * k, lo, 'tooth', 3, [0, 0, 1]);
    for (const x of [0.006, 0.014]) { M.spike(X([x, 0.783, 0.775 - x * 0.3]), [0, -1, 0.1], 0.008 * k, 0.003 * k, up, 'tooth', 3, [0, 0, 1]); M.spike(X([x * 0.9, 0.771, 0.773 - x * 0.3]), [0, 1, 0.1], 0.007 * k, 0.0028 * k, lo, 'tooth', 3, [0, 0, 1]); }
    // ears: upright triangles with a cupped inner face, tilted out a little
    ear(M, X, 'ear' + (s > 0 ? '_L' : '_R'), { base: [0.05, 0.89, 0.553], up: [0.2, 1, -0.07], fwd: [0.28, 0.02, 1], ...eo });
  }
}
function wolfExtras(M, { BN }) {
  canidHead(M, HX);
  // the neck and chest ruff: heavy locks lying back and down over the throat, a bib on the chest
  ruff(M, BN, [[12, [4, 5, 6], 0.05, 0.028, 0.75, 0.16], [13, [3, 5, 7], 0.054, 0.03, 0.8, 0.18], [14, [4, 6], 0.046, 0.026, 0.75, 0.16], [11, [6, 7, 8], 0.046, 0.028, 1.4, 0.2]]);
}
const WOLF = { joints: JOINT, body: BODY, neck: NECK, head: HEAD, eye: EYE, noseTip: [0, 0.81, 0.798], rump: [0, 0.625, -0.485], jaw: JAW, jawBack: [0, 0.762, 0.556], chin: [0, 0.766, 0.779],
  fore: FORE, hind: HIND, foot: 'paw', claw: [0.0115, 0.0105], tail: TAIL, tailTip: [0, 0.312, -0.646], tailN: 4, tailEnd: [0, 0.33, -0.65], HX, zs: ZS, extras: wolfExtras };

// ---------------------------------------------------------------- the coat (values set for the bright battle light)
const C = {
  black: hex('#1d1a18'), dark: hex('#33302c'), griz: hex('#4c4741'), grizL: hex('#70675b'), grey: hex('#625b52'), tan: hex('#7a5a36'), buff: hex('#866b48'),
  cream: hex('#a19275'), white: hex('#afa287'), nose: hex('#221f22'), lip: hex('#1a1618'), gum: hex('#4a2529'), mouth: hex('#63303a'), tongue: hex('#965056'),
  tooth: hex('#ddd2b8'), pad: hex('#2e2a2b'), claw: hex('#2a2521'), iris: hex('#c08a2a'), irisL: hex('#dcae4e'), stripe: hex('#433a31'), earIn: hex('#95886e'),
};
const FLOW = { body: [0, -0.32, -1], neck: [0, -0.72, -0.7], head: [0, 0.12, -1], leg: [0, -1, 0.06], tail: [0, -0.76, -0.64], ear: [0, 1, 0] };
// coat bands along the trunk ring index: dorsal saddle depth, the cream underside start
const SADDLE = [0.24, 0.28, 0.3, 0.3, 0.3, 0.31, 0.35, 0.46, 0.41, 0.35, 0.33, 0.31, 0.28];
const PALE = [0.6, 0.74, 0.82, 0.76, 0.78, 0.82, 0.84, 0.82, 0.7, 0.62, 0.56, 0.52, 0.6];
const HEADY = new Set(['eye', 'tooth', 'tongue', 'mouth', 'nose', 'head', 'jaw', 'ear', 'earIn']);
const _m = [0, 0, 0], _m2 = [0, 0, 0];
/** guard hairs: a thin strand along the axis of some locks (pale agouti or black-tipped), 1-2 texels wide, never blotches */
export const tick = (T, k) => (T.r > 0.21 || Math.abs(T.u) > 0.6 ? 0 : T.g > 0.55 ? 0.17 * k : T.g < 0.22 ? -0.12 * k : 0);
/** the quiet part of a lock: a little darker at the root, a hair lighter at the tip, faint partings */
export const lockL = (T, a = 1) => ((T.h - 0.5) * 0.03 + Math.max(-0.6, Math.min(0.6, T.u)) * 0.035 + (T.e < 0.04 && T.u < -0.1 ? -0.04 : 0)) * a;
const WEYE = { iris: C.iris, irisL: C.irisL, rim: C.lip };
function coat(c, o) {
  c.z /= ZS; if ((HEADY.has(c.tag) && c.tag !== 'head') || (c.tag === 'head' && c.q1 >= 11.9)) HXi(c); // paint the head block in its authored space
  const tag = c.tag, S = c.x < 0 ? -1 : 1, ax = Math.abs(c.x); let col = C.grey, L = 0.485 + (fh(c.f) - 0.5) * 0.035; o.ro = 0.93;
  const lowN = K.vnoise(c.x * 6 + 3.1, c.y * 6, c.z * 6) - 0.5;
  if (tag === 'eye') { paintEye(c, o, EYE, WEYE); return; }
  if (tag === 'tooth') { ramp(C.tooth, 0.5 + c.ny * 0.06 + (fh(c.f) - 0.5) * 0.08, o.col); o.ro = 0.35; return; }
  if (tag === 'claw') { ramp(C.claw, 0.48 + c.ny * 0.1, o.col); o.ro = 0.4; return; }
  if (tag === 'pad') { ramp(C.pad, 0.42 + (K.cells3(c.x / 0.007, 0, c.z / 0.007)[0] < 0.25 ? 0.05 : 0), o.col); o.ro = 0.75; return; }
  if (tag === 'tongue') { const groove = ax < 0.0025; ramp(c.q0 > 0.27 && c.q1 > 0.6 ? C.lip : C.tongue, 0.48 + (groove ? -0.1 : 0) + Math.sin(c.z * 420) * 0.03 - (c.z < 0.63 ? 0.12 : 0), o.col); o.ro = 0.5; return; }
  if (tag === 'mouth') { ramp(c.q0 < 0.86 ? C.lip : C.gum, 0.45 + (Math.sin(c.z * 520) > 0.55 ? 0.07 : 0) - (c.z < 0.63 ? 0.1 : 0), o.col); o.ro = 0.5; return; }
  if (tag === 'nose' || (tag === 'head' && c.z > 0.77 && c.q0 < 0.64)) {
    const front = c.nz > 0.5; const nos = front && Math.hypot((ax - 0.0085) / 0.0048, (c.y - 0.806) / 0.0032) < 1; const slit = front && ax > 0.0105 && ax < 0.0165 && Math.abs(c.y - 0.8035 + (ax - 0.0105) * 0.45) < 0.0011;
    const cob = K.cells3(c.x / 0.0026, c.y / 0.0026, c.z / 0.0026); L = 0.45 + c.ny * 0.1 + (cob[1] - cob[0] < 0.12 ? -0.05 : 0.01);
    ramp(nos || slit ? [8, 7, 8] : C.nose, nos || slit ? 0.4 : L, o.col); o.ro = 0.42; return;
  }
  if (tag === 'head' || tag === 'jaw') {
    const T = lock(c, FLOW.head, 0.0065, 2.4); L += lockL(T) + lowN * 0.03 + tick(T, 0.45);
    if (tag === 'jaw') {
      const h = c.q0; // 0 floor .. 1/3 lip .. 2/3 lower side .. 1 underside
      if (h < 0.37) { col = C.lip; L = 0.42 + (fh(c.f) - 0.5) * 0.03; } else col = c.z < 0.63 ? mixc(C.cream, C.griz, h > 0.6 ? 0.45 : 0.2, _m) : h > 0.75 ? C.white : C.cream;
    } else {
      const h = c.q0, s = c.q1; const [u, v] = eyeUV(c, EYE); const er = Math.hypot(u, v); const v2 = h + (T.h - 0.5) * 0.06;
      if (s >= 12.9 && h > 0.805 && h < 0.86) { col = C.lip; L = 0.42; } // the black lip line ahead of the mouth corner
      else if (er < 1.3 && s > 12.5 && s < 14.6) { col = C.lip; L = 0.4 + (er - 1) * 0.15; } // dark lid rims
      else if (Math.hypot(u + 0.15, v - 3.05) < 1.0 && s < 15) { col = C.white; } // pale brow spot above the eye
      else if (Math.hypot(u - 1.2, v + 1.9) < 0.9 && s < 15) { col = C.white; } // pale cheek spot under the eye
      else if (s < 12.6) { col = v2 < 0.28 ? C.griz : v2 < 0.5 ? mixc(C.griz, C.grizL, 0.45, _m) : mixc(C.cream, C.grey, 0.3, _m); } // cheek ruff behind the jaw
      else if (s < 14.6) { col = v2 < 0.2 ? (ax < 0.014 ? C.dark : C.griz) : v2 < 0.47 ? mixc(C.griz, C.dark, er < 2.4 ? 0.6 : 0.1, _m) : v2 < 0.68 ? mixc(C.cream, C.griz, er < 2.2 ? 0.55 : 0.3, _m) : C.cream; } // forehead, mask, cheeks
      else { col = v2 < 0.34 ? mixc(C.tan, C.griz, s < 15.6 ? 0.6 : 0.4, _m) : v2 < 0.54 ? mixc(C.buff, C.grey, 0.45, _m) : C.white; // muzzle bridge, whisker pad, lips
        if (s > 15.1 && s < 18 && h > 0.52 && h < 0.74) { const g1 = (s - 15.1) * 3.1, g2 = (h - 0.52) * 22; if (Math.abs(g1 - Math.round(g1)) < 0.12 && Math.abs(g2 - Math.round(g2)) < 0.2) { col = C.stripe; L -= 0.08; } } } // whisker rows
    }
  } else if (tag === 'fur') {
    const s = c.q1, h = c.q0; const neck = s > 8.6; const T = lock(c, neck ? FLOW.neck : FLOW.body, 0.012, 2.6);
    const v = h + (T.h - 0.5) * 0.07 + lowN * 0.06, sd = s < 0 ? 0.28 : pw(SADDLE, s), pl = s < 0 ? 0.6 : pw(PALE, s);
    let k = 0.5; // how much guard-hair ticking shows
    const bs = (v - sd) / 0.16, bp = (v - pl) / 0.12; // blend bands: each lock falls on one side or the other
    if (bs < T.g * 0.9) { col = bs < 0 ? C.dark : C.griz; k = 1; }
    else if (bp > 1 - T.g) { col = bp > 0.6 ? C.cream : mixc(C.cream, C.buff, 0.45, _m); k = 0.2; }
    else { const t = (v - sd) / Math.max(0.05, pl - sd); col = mixc(C.grey, C.tan, t > 0.45 ? (t - 0.45) * 1.3 : 0, _m); if (neck || (s > 6 && s < 8.4)) col = mixc(col, C.tan, 0.2, _m2); k = 0.6; }
    L += lockL(T) + lowN * 0.03 - (h > 0.86 && s < 6 ? 0.04 : 0) + tick(T, k);
  } else if (tag === 'leg' || tag === 'paw') {
    const fore = c.z > 0, k = c.q0, nIn = -c.nx * S; const T = lock(c, FLOW.leg, 0.0085, 2.4);
    if (nIn > 0.4) col = mixc(C.cream, C.buff, 0.35, _m);
    else if (fore) col = k < 0.3 ? (c.nz < -0.3 ? C.cream : C.grey) : k < 0.66 ? (c.nz > 0.72 && k > 0.36 && k < 0.62 ? C.stripe : C.tan) : C.buff;
    else col = k < 0.36 ? (c.nz < -0.45 ? mixc(C.cream, C.buff, 0.4, _m) : mixc(C.grey, C.tan, k * 1.5, _m)) : c.nz < -0.5 && k < 0.66 ? C.cream : k < 0.7 ? C.tan : C.buff;
    if (tag === 'paw' && c.nz > 0.2 && c.y < 0.05) { const t = c.q1 / (fore ? 0.0115 : 0.0105); if (Math.abs(t - Math.round(t)) < 0.14 && Math.abs(t) < 1.6) { col = C.stripe; L -= 0.1; } } // toe partings
    L += lockL(T) - (k < 0.18 ? 0.08 : 0) + lowN * 0.025 + tick(T, k < 0.3 ? 0.55 : 0.25);
  } else if (tag === 'tail') {
    const T = lock(c, FLOW.tail, 0.012, 2.5); const k = c.q0 + (T.h - 0.5) * 0.08, top = c.q1;
    col = k > 0.8 ? C.black : top > 0.72 ? (c.q0 > 0.14 && c.q0 < 0.3 && top > 0.88 ? C.black : C.dark) : top < 0.3 ? mixc(C.cream, C.buff, 0.3, _m) : C.grey;
    L += lockL(T, 1.4) + tick(T, top > 0.3 ? 0.9 : 0.3);
  } else if (tag === 'ear') {
    const T = lock(c, FLOW.ear, 0.005, 2.2); col = c.q0 > 0.84 || c.q1 < 0.1 || c.q1 > 0.92 ? C.dark : mixc(C.tan, C.griz, 0.45, _m); L += lockL(T) + tick(T, 0.4);
  } else if (tag === 'earIn') {
    const T = lock(c, FLOW.ear, 0.0045, 2.6); col = C.earIn; L += (c.q0 - 0.5) * 0.16 - (Math.abs(c.q1 - 0.5) < 0.2 && c.q0 < 0.4 ? 0.14 : 0) + lockL(T) + tick(T, 0.6);
  }
  L += c.ny * 0.03 - (c.ny < -0.55 ? 0.04 : 0); ramp(col, L, o.col);
}

const BONE_NAMES = BONES.map((b) => b[0]);
let ASSET = null;
function A() {
  if (ASSET) return ASSET;
  ASSET = lpAsset(buildQuad(WOLF), BONE_NAMES, coat, { atlas: 512, dens: { head: 1.7, nose: 1.7, mouth: 1.4, tongue: 1.2, eye: 5, earIn: 1.4, ear: 1.4, tooth: 1.2, claw: 1, paw: 1.2 } });
  return ASSET;
}

const CLIPS = {
  attack: [[0, {}],
    [0.28, { _pos: [0, -0.1, -0.14], pelvis: [0.12, 0, 0], spine1: [0.06, 0, 0], spine2: [0.05, 0, 0], neck1: [0.2, 0, 0], head: [0.15, 0, 0], jaw: [0.15, 0, 0], farm_L: [0.4, 0, 0], farm_R: [0.4, 0, 0], fore_L: [-0.6, 0, 0], fore_R: [-0.6, 0, 0], thigh_L: [-0.45, 0, 0], thigh_R: [-0.45, 0, 0], shin_L: [0.55, 0, 0], shin_R: [0.55, 0, 0], hock_L: [-0.35, 0, 0], hock_R: [-0.35, 0, 0], tail1: [0.3, 0, 0] }],
    [0.36, { _pos: [0, 0.16, 0.3], pelvis: [-0.08, 0, 0], spine1: [-0.05, 0, 0], neck1: [-0.15, 0, 0], head: [-0.1, 0, 0], jaw: [0.75, 0, 0], farm_L: [-1.0, 0, 0], farm_R: [-0.9, 0, 0], fore_L: [-0.3, 0, 0], fore_R: [-0.3, 0, 0], thigh_L: [0.6, 0, 0], thigh_R: [0.6, 0, 0], shin_L: [-0.25, 0, 0], shin_R: [-0.25, 0, 0], tail1: [-0.3, 0, 0] }],
    [0.42, { _pos: [0, 0.06, 0.5], pelvis: [-0.02, 0, 0], neck1: [0.1, 0, 0], head: [0.15, 0.15, 0.15], jaw: [0.0, 0, 0], farm_L: [-0.6, 0, 0], farm_R: [-0.5, 0, 0], fore_L: [-0.1, 0, 0], thigh_L: [0.3, 0, 0], thigh_R: [0.3, 0, 0] }],
    [0.6, { _pos: [0, -0.04, 0.35], neck1: [0.2, 0, 0], head: [0.25, -0.25, -0.25], jaw: [0.05, 0, 0], farm_L: [0.2, 0, 0], fore_L: [-0.3, 0, 0] }], [0.9, {}]],
  cast: [[0, {}], [0.3, { pelvis: [0.05, 0, 0], neck1: [-0.5, 0, 0], neck2: [-0.3, 0, 0], head: [-0.5, 0, 0], jaw: [0.6, 0, 0], ear_L: [-0.3, 0, 0], ear_R: [-0.3, 0, 0] }], [0.9, { neck1: [-0.45, 0, 0], head: [-0.45, 0, 0], jaw: [0.5, 0, 0] }], [1.3, {}]],
  hurt: [[0, {}], [0.1, { _pos: [0, 0.03, -0.15], spine2: [-0.1, 0.15, 0.08], neck1: [-0.2, 0.3, 0], head: [-0.3, 0.4, 0.2], jaw: [0.4, 0, 0], ear_L: [0.5, 0, 0], ear_R: [0.5, 0, 0], tail1: [0.5, 0, 0], thigh_L: [-0.3, 0, 0], thigh_R: [-0.3, 0, 0] }], [0.32, { head: [0.1, -0.1, 0], tail1: [0.4, 0, 0] }], [0.65, {}]],
  die: [[0, {}], [0.15, { neck1: [-0.3, 0.3, 0], head: [-0.4, 0.4, 0.2], jaw: [0.5, 0, 0], thigh_L: [-0.2, 0, 0] }], [0.45, { farm_L: [0.5, 0, 0.2], farm_R: [0.5, 0, -0.2], thigh_L: [-0.6, 0, 0.3], thigh_R: [-0.6, 0, -0.3], neck1: [0.2, 0, 0], head: [0.3, 0, 0], jaw: [0.35, 0, 0] }],
    [0.8, { farm_L: [-0.3, 0, 0.3], farm_R: [0.3, 0, -0.3], fore_L: [-0.4, 0, 0], thigh_L: [-0.3, 0, 0.3], thigh_R: [0.3, 0, -0.3], neck1: [-0.2, 0.4, 0], head: [0.1, 0.3, 0.3], jaw: [0.4, 0, 0], tail1: [0.4, 0, 0], tail2: [0.3, 0, 0] }]],
};
const SPEC = {
  id: 'wolf', bones: BONES, height: 1.08, scale: 1.1 /* a real grey wolf's build, a little larger than life */, asset: A, clips: CLIPS, impact: 0.42, lungeK: 0.06,
  follow: { neck2: [26, 0.5], head: [22, 0.42], ear_L: [10, 0.25], ear_R: [10, 0.25], jaw: [18, 0.3], tail1: [8, 0.3], tail2: [7, 0.28], tail3: [6, 0.26], tail4: [5.5, 0.25] },
  idle(P, t, st) {
    const br = Math.sin(t * 2.2), sw = Math.sin(t * 0.6);
    add(P, 'spine2', br * 0.015); add(P, 'spine3', -br * 0.01, sw * 0.03); add(P, 'neck1', 0.05 + Math.sin(t * 0.7) * 0.05, Math.sin(t * 0.45) * 0.15); add(P, 'head', 0.05, Math.sin(t * 0.45 + 0.5) * 0.15, Math.sin(t * 0.3) * 0.08);
    add(P, 'jaw', 0.008 + Math.max(0, br) * 0.02 + (st.talk > 0 ? Math.abs(Math.sin(t * 16)) * 0.4 : 0)); // panting
    for (let i = 1; i <= 4; i++) add(P, 'tail' + i, 0.04, Math.sin(t * 2.5 - i * 0.6) * 0.05 * i, 0);
    add(P, 'ear_L', Math.max(0, Math.sin(t * 0.8) - 0.9) * 4); add(P, 'ear_R', Math.max(0, Math.sin(t * 0.7 + 2) - 0.9) * 4);
  },
  gait(P, g, a) { for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) { add(P, n, Math.sin(g + ph) * 0.6 * a); } add(P, 'fore_L', -Math.max(0, Math.cos(g)) * 0.7 * a); add(P, 'fore_R', -Math.max(0, -Math.cos(g)) * 0.7 * a); add(P, 'hock_L', -Math.max(0, -Math.cos(g)) * 0.5 * a); add(P, 'hock_R', -Math.max(0, Math.cos(g)) * 0.5 * a); },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.12, rot: 1.38, lift: 0.08, slide: 0.05, t0: 0.3, t1: 0.62 }),
};
/** the wolf's tables, for the canids built from it (the fox) */
export const WOLF_DATA = WOLF;
export const createWolf = (seed) => createGeneric(SPEC, seed);
export const warmWolf = () => void A();
