// Sir Isaac: a cool YOUNG Isaac Newton, feet on the ground, who fights with a MAGIC APPLE that orbits him (it bends
// physics and stops time). GROUNDED: a standing idle with weight shifts and contrapposto, a procedural walk cycle
// (locomote(speed)), smooth turning (face(ry)), and cinematic apple attacks: throw (a pitcher's wind-up), hurl (a
// two-handed heave), spin (twirled on a fingertip, then flicked), gravity (hand up, palm slammed down), timestop
// (palm out, the world freezes), grab (snatch from the air). Each returns its impact time.
// Body: the Limbo Phobia people port (src/models/limbo, from the user's own game), anime cel-shaded (MeshToon, the
// engine adds ink outlines): long wavy 17th-century hair, a long dark scholar-battlemage coat with brass buttons and
// gold rune trim, burgundy waistcoat, white lace cravat, boots. He floats with a gentle bob, coat tails drifting, a
// faint gravity-rune shimmer and a dust ring on the ground under him. A glossy red apple (stem + leaf) orbits him:
// he launches it (and it can split into several for multi-hits), it returns; he can bite it to heal.
// API (unchanged for the scenes): root, head, jaw, ctrl, arms, legs, torso, body, ghost, handWorld, headWorld,
// setExpr, talk, lookAt, act, update, impactTime; plus appleWorld(out). ctrl/ghost = the apple-orbit group.
// Motion layer: every joint is driven through a critically damped spring (overlapping action, no snapping between
// acts), spring-driven hair, coat tails and lace jabot, breathing, weight shifts, eyes-lead-head look-at with
// saccades and glances at the apple, analytic two-bone hand IK (chin, mouth, apple, casting palm), a hover bob that
// tilts into motion, and act('dodge'). attach(slot, obj) / detach(slot, obj) / boneWorld(name, out) for artifacts.
import * as THREE from 'three';
import { Spring } from '../core/tween.js';
import * as K from './charkit.js';
import { LimboAnim, IMPACT, toonMat } from './limbo/rig.js';
import { BONES, BONE_PARENT, rigDims } from './limbo/humanModel.js';
import { SEC_BONES, SEC_PARENT } from './limbo/gg/types.js';
import { SkinnedCloth } from './limbo/cloth.js';
import { runeRingTex } from '../gfx/pixeltex.js';

const { hex } = K;
const TAU = Math.PI * 2;
const HEIGHT = 1.88, FLOAT = 0; // grounded (he used to levitate 0.32 m)
const EXPR_MAP = { smug: 'smile', delight: 'happy', annoyed: 'angry', hurt: 'pain', shock: 'surprised', think: 'think' };

// ---------------------------------------------------------------- THE BODY: one continuous low-poly figure on the Limbo rig
// The Limbo skeleton (humanModel BONES / rigDims, the secondary hair + coat bones), the Limbo animator (LimboAnim) and its
// spring cloth (SkinnedCloth) drive a hand-planned low-poly mesh: every part is a ring loft with deliberate edge flow
// (columns at chosen angles, rows at anatomical landmarks), weights blended across the joints so the limbs bend as one
// surface, flat-shaded facets, and hand-pixelled textures (clean wool twill, damask, linen, stitched leather, gilt).
// Head: a planned plane head (brow ridge, eye sockets, cheekbones, jaw angle, chin, a wedge nose) with the face pixelled
// into its own small page, repainted for expressions, blinks, gaze and talk. Hair: a ridged cap and flowing faceted locks.
const ALLB = [...BONES, ...SEC_BONES]; const BIX = Object.fromEntries(ALLB.map((b, i) => [b, i]));
const lin = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const RAD = Math.PI / 180;
const ring = (angles, fn) => angles.map((a) => fn(a * RAD, a));
const around = (n, off = 0) => Array.from({ length: n + 1 }, (_, i) => -180 + off + (360 * i) / n);
const hh = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
class Geo { // faceted, non-indexed triangles: position, uv, four skin influences
  constructor() { this.P = []; this.U = []; this.SI = []; this.SW = []; }
  vert(v) { this.P.push(v.p[0], v.p[1], v.p[2]); this.U.push(v.uv[0], v.uv[1]); const e = Object.entries(v.w).filter((q) => q[1] > 1e-3).sort((a, b) => b[1] - a[1]).slice(0, 4); const s = e.reduce((a, q) => a + q[1], 0) || 1; for (let k = 0; k < 4; k++) { this.SI.push(e[k] ? BIX[e[k][0]] : 0); this.SW.push(e[k] ? e[k][1] / s : 0); } }
  tri(a, b, c) { const ab = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], ac = [c.p[0] - a.p[0], c.p[1] - a.p[1], c.p[2] - a.p[2]]; if (Math.hypot(ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]) < 1e-9) return; this.vert(a); this.vert(b); this.vert(c); }
  /** a quad, wound to face away from `ctr` (and inward when flip) */
  quad(a, b, c, d, ctr, flip = false) {
    const m = [0, 1, 2].map((k) => (a.p[k] + b.p[k] + c.p[k] + d.p[k]) / 4); const u = [c.p[0] - a.p[0], c.p[1] - a.p[1], c.p[2] - a.p[2]], v = [d.p[0] - b.p[0], d.p[1] - b.p[1], d.p[2] - b.p[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; let out = n[0] * (m[0] - ctr[0]) + n[1] * (m[1] - ctr[1]) + n[2] * (m[2] - ctr[2]) > 0; if (flip) out = !out;
    const nt = (x, y, z) => { const e1 = [y.p[0] - x.p[0], y.p[1] - x.p[1], y.p[2] - x.p[2]], e2 = [z.p[0] - x.p[0], z.p[1] - x.p[1], z.p[2] - x.p[2]]; const q = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l]; };
    const dt = (m1, m2) => m1[0] * m2[0] + m1[1] * m2[1] + m1[2] * m2[2]; const flatAC = dt(nt(a, b, c), nt(a, c, d)), flatBD = dt(nt(a, b, d), nt(b, c, d)); // the flatter diagonal: clean planes, no sawtooth
    if (flatAC >= flatBD - 1e-4) { if (out) { this.tri(a, b, c); this.tri(a, c, d); } else { this.tri(a, c, b); this.tri(a, d, c); } }
    else if (out) { this.tri(a, b, d); this.tri(b, c, d); } else { this.tri(a, d, b); this.tri(b, d, c); }
  }
  /** loft between rings (each an array of verts, closed by repeating the first point with u = 1); ctr(k) = the axis point */
  loft(rings, ctr = null, { flip = false, skip = null } = {}) { for (let k = 0; k < rings.length - 1; k++) { const A = rings[k], B = rings[k + 1]; let c = ctr?.(k); if (!c) { c = [0, 0, 0]; for (const v of [...A, ...B]) for (let q = 0; q < 3; q++) c[q] += v.p[q] / (A.length + B.length); } for (let i = 0; i < A.length - 1; i++) if (!skip?.(i, k)) this.quad(A[i], A[i + 1], B[i + 1], B[i], c, flip); } }
  cap(ring, mid, out) { const c = [mid.p[0] - out[0], mid.p[1] - out[1], mid.p[2] - out[2]]; for (let i = 0; i < ring.length - 1; i++) { const a = ring[i], b = ring[i + 1]; const n = [(b.p[1] - a.p[1]) * (mid.p[2] - a.p[2]) - (b.p[2] - a.p[2]) * (mid.p[1] - a.p[1]), (b.p[2] - a.p[2]) * (mid.p[0] - a.p[0]) - (b.p[0] - a.p[0]) * (mid.p[2] - a.p[2]), (b.p[0] - a.p[0]) * (mid.p[1] - a.p[1]) - (b.p[1] - a.p[1]) * (mid.p[0] - a.p[0])]; if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0) this.tri(a, b, mid); else this.tri(a, mid, b); } void c; }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.SW, 4)); g.computeVertexNormals(); return g;
  }
}
// ------------------------------------------------ the texture atlas: parts painted in (angle, height) space
class Atlas { // S: texels per layout unit (the page is painted S x finer: crisper hems, trims and seams; painters keep their layout px)
  constructor(W, H, S = 1) { this.W = W; this.H = H; this.S = S; this.parts = []; this.x = 0; this.y = 0; this.rowH = 0; }
  /** reserve a w x h part (plus a 1-texel apron); paint(th, y, out, px, py, fx, fy) with th in [-PI, PI] and y in [y0, y1] (fx, fy: fine texel) */
  part(w, h, y0, y1, paint) { if (this.x + w + 2 > this.W) { this.x = 0; this.y += this.rowH; this.rowH = 0; } const r = { x: this.x + 1, y: this.y + 1, w, h, y0, y1, paint }; this.x += w + 2; this.rowH = Math.max(this.rowH, h + 2); this.parts.push(r); return r; }
  uv(r, th, y) { return [(r.x + ((th + Math.PI) / TAU) * r.w) / this.W, 1 - (r.y + (1 - (y - r.y0) / (r.y1 - r.y0)) * r.h) / this.H]; }
  paint(fine = null) {
    const S = this.S, CW = this.W * S, CH = this.H * S; const c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'); const id = g.createImageData(CW, CH); const D = id.data; const o = [0, 0, 0];
    for (const r of this.parts) { const w = r.w * S, h = r.h * S; for (let py = -S; py < h + S; py++) for (let px = -S; px < w + S; px++) {
      const fx = Math.min(w - 1, Math.max(0, px)), fy = Math.min(h - 1, Math.max(0, py)); const th = ((fx + 0.5) / w) * TAU - Math.PI, y = r.y1 - ((fy + 0.5) / h) * (r.y1 - r.y0);
      r.paint(th, y, o, (fx / S) | 0, (fy / S) | 0, fx, fy); fine?.(o, fx, fy, th, y); const q = ((r.y * S + py) * CW + r.x * S + px) * 4; D[q] = o[0]; D[q + 1] = o[1]; D[q + 2] = o[2]; D[q + 3] = 255;
    } }
    g.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 4; return t;
  }
}
/** Isaac's fine pass at the doubled page: a woven fibre on the wool, linen and breeches (skin, gilt and hair stay clean) */
function isaacFine(o, fx, fy) {
  const r = o[0], g = o[1], b = o[2]; if (r > 150 && r > b * 1.25 && g > 110) return; // skin and gilt
  const k = ((fx + fy) & 3) === 1 ? 1.045 : ((fx - fy) & 7) === 0 ? 0.955 : 1; o[0] = Math.min(255, r * k); o[1] = Math.min(255, g * k); o[2] = Math.min(255, b * k);
}
// palette: navy wool, gilt, crimson damask, linen, deep-brown breeches, oxblood-brown leather, warm skin, chestnut hair
const NAVY = [34, 43, 86], NAVY_D = [22, 28, 60], NAVY_L = [50, 62, 112], GILT = [228, 182, 80], GILT_L = [255, 232, 150], GILT_D = [156, 108, 44];
const RED = [170, 40, 46], RED_D = [118, 24, 36], RED_L = [204, 70, 62], LINEN = [236, 230, 216], LINEN_D = [196, 190, 182];
const BREECH = [92, 66, 54], BREECH_D = [66, 46, 40], LEATH = [60, 38, 30], LEATH_L = [102, 68, 48], LEATH_D = [36, 22, 18], SKIN = [228, 170, 134], SKIN_D = [196, 132, 106];
const HAIR = [96, 58, 38], HAIR_D = [62, 36, 26], HAIR_L = [146, 96, 60];
const set3 = (o, c, k = 1) => { o[0] = Math.min(255, c[0] * k); o[1] = Math.min(255, c[1] * k); o[2] = Math.min(255, c[2] * k); };
const twill = (px, py) => ((px + py) & 3) === 0 ? 0.92 : ((px + py) & 3) === 2 ? 1.03 : 1; // clean diagonal wales, no noise
const angd = (a, b) => { let d = a - b; d = Math.atan2(Math.sin(d), Math.cos(d)); return Math.abs(d); };
// a gilt button, 3x3 texels: lit top-left, a dark rim bottom-right
function button(o, dx, dy) { if (Math.abs(dx) > 1 || Math.abs(dy) > 1) return false; set3(o, dx + dy < -1 ? GILT_L : dx + dy > 1 ? GILT_D : dx === 0 && dy === 0 ? GILT : dx + dy < 0 ? GILT_L : GILT, dx + dy === 0 && dx !== 0 ? 0.92 : 1); return true; }

// key head profiles (head-local metres; r from the head axis at z = HZ, y up from the head joint): rows are landmarks
// 0 throat, 1 under-chin, 2 chin, 3 mouth, 4 upper lip, 5 cheek / mid nose, 6 eyes, 7 brow, 8 forehead, 9 upper forehead, 10 top, 11 crown, 12 pole
const HZ = 0.026, HXS = 0.95; // (HXS: a touch narrower than deep, a lean face)
const HEADP = [
  [0, [[0.032, -0.064], [0.06, -0.072], [0.092, -0.054], [0.095, -0.014], [0.098, 0.014], [0.094, 0.04], [0.091, 0.063], [0.098, 0.083], [0.097, 0.113], [0.088, 0.142], [0.065, 0.17], [0.034, 0.186], [0, 0.191]]],
  [24, [[0.035, -0.06], [0.056, -0.068], [0.083, -0.054], [0.089, -0.013], [0.092, 0.014], [0.092, 0.039], [0.088, 0.063], [0.097, 0.083], [0.095, 0.113], [0.087, 0.142], [0.065, 0.17], [0.034, 0.186], [0, 0.191]]],
  [52, [[0.04, -0.046], [0.05, -0.056], [0.066, -0.046], [0.072, -0.01], [0.079, 0.016], [0.09, 0.042], [0.089, 0.064], [0.091, 0.085], [0.092, 0.114], [0.088, 0.143], [0.068, 0.17], [0.035, 0.186], [0, 0.191]]],
  [88, [[0.044, -0.032], [0.05, -0.04], [0.06, -0.03], [0.068, -0.004], [0.074, 0.02], [0.079, 0.044], [0.082, 0.066], [0.084, 0.086], [0.085, 0.114], [0.083, 0.143], [0.07, 0.17], [0.036, 0.186], [0, 0.191]]],
  [135, [[0.05, -0.016], [0.058, -0.01], [0.07, 0.004], [0.084, 0.028], [0.092, 0.05], [0.096, 0.072], [0.098, 0.092], [0.097, 0.11], [0.093, 0.13], [0.085, 0.152], [0.069, 0.172], [0.036, 0.187], [0, 0.191]]],
  [180, [[0.052, -0.016], [0.062, -0.006], [0.076, 0.012], [0.094, 0.036], [0.102, 0.06], [0.105, 0.082], [0.104, 0.1], [0.1, 0.12], [0.092, 0.14], [0.081, 0.158], [0.065, 0.175], [0.035, 0.188], [0, 0.191]]],
];
const HCOLS = [0, 24, 52, 70, 88, 110, 135, 158, 180]; // few, broad planes across the face
function headPt(thDeg, row) { // interpolate the key profiles at an angle (deg, symmetric) and a fractional row
  const a = Math.abs(thDeg); let i = 0; while (i < HEADP.length - 2 && HEADP[i + 1][0] < a) i++; const [a0, P0] = HEADP[i], [a1, P1] = HEADP[i + 1]; const t = Math.min(1, Math.max(0, (a - a0) / (a1 - a0)));
  const r0 = Math.min(12, Math.floor(row)), r1 = Math.min(12, r0 + 1), f = row - r0; const at = (P, k) => P[k]; const L = (P) => [at(P, r0)[0] * (1 - f) + at(P, r1)[0] * f, at(P, r0)[1] * (1 - f) + at(P, r1)[1] * f];
  const p0 = L(P0), p1 = L(P1); const r = p0[0] * (1 - t) + p1[0] * t, y = p0[1] * (1 - t) + p1[1] * t; const th = thDeg * RAD; return [Math.sin(th) * r * HXS, y, HZ + Math.cos(th) * r];
}
// the hairline (fractional head row where the hair starts) round the head: a centre part, temples covered, ears covered
const hairRow = (thDeg) => { const a = Math.abs(thDeg); return a < 10 ? 8.9 : a < 30 ? 8.9 - (a - 10) * 0.03 : a < 60 ? 8.3 - (a - 30) * 0.057 : a < 95 ? 6.6 - (a - 60) * 0.11 : a < 140 ? 2.75 - (a - 95) * 0.02 : 1.85; };

let BODYTEX = null, HAIRTEX = null, BODYGEO = null, HEADGEO = null, HAIRGEO = null, HANDP = null, BOOTP = null;
function buildIsaacGeo(L) {
  if (BODYGEO) return BODYGEO; HANDP = BOOTP = null; const r = L.dims.rest; const AT = new Atlas(256, 256, 2); const G = new Geo();
  const sh = r.uarmL[0], hx = r.thighL[0];
  // ---------------- torso (coat over a crimson waistcoat, linen at the throat): rows at hip, waist, ribs, chest, shoulder, trapezius
  const TA = [-180, -158, -132, -106, -82, -58, -36, -22, -9, 9, 22, 36, 58, 82, 106, 132, 158, 180];
  const TROWS = [[0.8, 0.06, 0.05, 0.05, 0], [0.86, 0.135, 0.088, 0.094, -0.004], [0.95, 0.152, 0.094, 0.104, -0.006], [1.04, 0.133, 0.088, 0.09, 0], [1.13, 0.14, 0.098, 0.088, 0.004], [1.23, 0.15, 0.112, 0.092, 0.008],
    [1.32, 0.162, 0.11, 0.098, 0.006], [1.375, 0.175, 0.1, 0.097, 0.002], [1.415, 0.16, 0.084, 0.09, -0.004], [1.45, 0.116, 0.066, 0.075, -0.008], [1.48, 0.062, 0.056, 0.052, -0.006]];
  const edgeA = () => 22 * RAD; // where the coat fronts part over the waistcoat
  const torsoP = AT.part(128, 100, 0.8, 1.49, (th, y, o, px, py) => {
    const a = Math.abs(th), sd = th >= 0 ? 1 : -1, e = edgeA(y);
    if (y > 1.405 && a < 62 * RAD) { set3(o, LINEN, ((px + py) & 1) ? 1.02 : 0.97); if (y < 1.43 && a < 34 * RAD) set3(o, LINEN_D); return; } // shirt + stock at the throat
    if (a < e - 2 * RAD) { // the waistcoat front (crimson damask, gilt buttons, welted pockets), breeches below
      if (y < 1.0) { set3(o, BREECH, twill(px, py)); if (y > 0.985) set3(o, BREECH_D); if (a < 1.5 * RAD && y > 0.88) set3(o, BREECH_D, 0.9); return; }
      const dd = Math.abs(((px + 2) % 6) - 3) + Math.abs(((py + 1) % 6) - 3); set3(o, RED, dd === 3 ? 1.12 : dd === 0 ? 1.2 : ((px + py) & 1) ? 1 : 0.96);
      if (y < 1.016) set3(o, RED_D); if (a > e - 4.5 * RAD) set3(o, RED_D, 0.85); // the hem, and the shadow under the coat edge
      const by = Math.round((y - 1.04) / 0.032); if (by >= 0 && by <= 9 && button(o, Math.round((th) / (2.2 * RAD)), Math.round((y - 1.04 - by * 0.032) / 0.0069))) return;
      if (Math.abs(y - 1.085) < 0.004 && a > 8 * RAD && a < 18 * RAD) set3(o, RED_D, 0.8); // pocket welts
      return;
    }
    set3(o, NAVY, twill(px, py)); // the coat
    if (Math.abs(a - e) < 2.2 * RAD) { set3(o, GILT, ((py & 1) ? 1 : 0.86)); return; } // gilt braid along the fronts
    if (a < e + 12 * RAD && y > 1.07 && y < 1.37) { const by = Math.round((y - 1.1) / 0.06); const dy = y - 1.1 - by * 0.06; // buttons (his right), braided buttonholes (his left)
      if (sd < 0 && button(o, Math.round((a - e - 6 * RAD) / (2.2 * RAD)), Math.round(dy / 0.0069))) return;
      if (sd > 0 && Math.abs(dy) < 0.004 && a > e + 2.5 * RAD && a < e + 9 * RAD) { set3(o, GILT_D, (px & 1) ? 1 : 0.8); return; } }
    if (a > 177 * RAD) { set3(o, NAVY_D); return; } if (a > 174 * RAD && (py % 3) !== 2) set3(o, NAVY, 1.15); // centre-back seam, stitched
    if (Math.abs(a - 100 * RAD) < 1.5 * RAD) set3(o, NAVY_D); // side seams
    if (y > 1.37 && y < 1.39) set3(o, NAVY_D, 0.95); // shoulder seam
  });
    const torso = TROWS.map(([y, rx, rf, rb, cz]) => ring(TA, (th, deg) => { const s = Math.sin(th), c = Math.cos(th); let x = s * rx, z = cz + c * (c > 0 ? rf : rb);
    if (Math.abs(Math.abs(deg) - 22) < 1 && y > 1.0 && y < 1.4) { x *= 1.06; z += 0.006; } // the coat fronts stand proud of the waistcoat
    if (y > 1.3 && y < 1.42) { const k = lin(0.6, 1, Math.abs(s)); z -= k * 0.01; } // shoulders round off to the back
    const p = [x, y, z]; return { p, uv: AT.uv(torsoP, th, y), w: wTorso(y, x) }; }));
  G.loft(torso); G.cap(torso[0], { p: [0, 0.79, -0.002], uv: AT.uv(torsoP, 0, 0.8), w: { hips: 1 } }, [0, -1, 0]);
  // ---------------- the standing collar (open at the throat)
  const CA = around(16); const colP = AT.part(64, 8, 1.44, 1.53, (th, y, o, px) => { set3(o, NAVY, (px & 1) ? 1 : 0.94); if (y > 1.515) set3(o, GILT, (px & 1) ? 1 : 0.88); });
  const collar = [[1.445, 0.086, 0.078, 0.07], [1.5, 0.068, 0.07, 0.07], [1.525, 0.066, 0.07, 0.072]].map(([y, rx, rf, rb]) => ring(CA, (th) => { const c = Math.cos(th); const p = [Math.sin(th) * rx, y, -0.006 + c * (c > 0 ? rf : rb)]; return { p, uv: AT.uv(colP, th, y), w: { chest: 1 - lin(1.46, 1.52, y) * 0.5, neck: lin(1.46, 1.52, y) * 0.5 } }; }));
  const colSkip = (i) => Math.abs(CA[i] + 11.25) < 40; // the front open
  G.loft(collar, null, { skip: colSkip }); G.loft(collar.map((rg) => rg.map((v) => ({ ...v, p: [v.p[0] * 0.94, v.p[1], -0.006 + (v.p[2] + 0.006) * 0.94] }))), null, { skip: colSkip, flip: true });
  // ---------------- neck (with the linen stock)
  const neckP = AT.part(32, 22, 1.42, 1.58, (th, y, o, px, py) => { if (y < 1.5) { set3(o, LINEN, ((px + py) & 1) ? 1.02 : 0.97); if (y > 1.492) set3(o, LINEN_D); } else set3(o, SKIN, Math.cos(th) < 0 ? 0.94 : 1); });
  const neck = [[1.42, 0.05, 0.05, -0.004], [1.47, 0.054, 0.055, -0.002], [1.515, 0.05, 0.052, 0.004], [1.545, 0.042, 0.044, 0.01], [1.585, 0.04, 0.042, 0.014]].map(([y, rx, rz, cz]) => ring(around(10), (th) => { const p = [Math.sin(th) * rx, y, cz + Math.cos(th) * rz]; return { p, uv: AT.uv(neckP, th, y), w: { chest: 1 - lin(1.43, 1.48, y), neck: lin(1.43, 1.48, y) * (1 - lin(1.52, 1.56, y)), head: lin(1.52, 1.56, y) } }; }));
  G.loft(neck);
  // ---------------- the coat skirt to the knee: open in front, cut away, pleated at the back; lined in crimson (spring cloth)
  const SKY = [1.075, 1.0, 0.9, 0.78, 0.64, 0.5];
  const gapA = (y) => (18 + (1.075 - y) * 46) * RAD; const NS = 22;
  const skP = AT.part(176, 80, 0.5, 1.075, (ph, y, o, px, py) => { const f = (ph + Math.PI) / TAU, ga = gapA(y), tr = ga + (TAU - 2 * ga) * f, a = Math.min(tr, TAU - tr), th = tr - Math.PI; set3(o, NAVY, twill(px, py)); // (u = the column; th = 0 at the back)
    if (f < 0.018 || f > 0.982) { set3(o, GILT, (py & 1) ? 1 : 0.86); return; } // gilt braid down the fronts
    if (y < 0.517) { set3(o, y < 0.508 ? GILT_D : GILT, (px & 1) ? 1 : 0.88); return; } // gilt hem band
    if (f > 0.93 && f < 0.97 && y > 0.86) { const by = Math.round((y - 0.9) / 0.06); if (button(o, Math.round((f - 0.95) * 176), Math.round((y - 0.9 - by * 0.06) / 0.0072))) return; }
    const pa = Math.abs(a - 62 * RAD); if (pa < 13 * RAD && y > 0.84 && y < 0.92) { // pocket flaps with a scalloped edge, three buttons
      if (y < 0.85) return; set3(o, NAVY_L, twill(px, py)); if (y < 0.856 || y > 0.912 || pa > 12 * RAD) set3(o, NAVY_D);
      if (button(o, Math.round((a - 62 * RAD) / (1.6 * RAD)), Math.round((y - 0.872) / 0.0072))) return; return; }
    if (a > 177 * RAD && y < 0.9) { set3(o, NAVY_D, 0.8); return; } if (a > 174 * RAD && y < 0.9 && (py % 3) !== 1) set3(o, NAVY, 1.15); // the back vent
    const pl = ((a - 100 * RAD) / (16 * RAD)); if (a > 92 * RAD && Math.abs(pl - Math.round(pl)) < 0.05 && y < 0.98) set3(o, NAVY, 0.84); // pleat folds
  });
  const linP = AT.part(64, 24, 0.5, 1.075, (th, y, o, px, py) => { set3(o, RED_D, ((px + py) & 1) ? 1.04 : 0.96); if (y < 0.52) set3(o, GILT_D); });
  const skirtRing = (y, inner) => { const k = (1.075 - y) / 0.575, ga = gapA(y); const out = [];
    for (let i = 0; i <= NS; i++) { const th = ga + (TAU - 2 * ga) * (i / NS); const tt = th - Math.PI; const s = Math.sin(th), c = Math.cos(th);
      const pleat = Math.abs(tt) < 88 * RAD ? (i % 2 ? 0.026 : -0.008) * lin(0.98, 0.7, y) : 0; const rx = (0.152 + k * 0.072) * (1 + pleat), rf = (0.106 + k * 0.085) * (1 + pleat), rb = (0.112 + k * 0.06) * (1 + pleat);
      let x = s * rx, z = -0.004 + c * (c > 0 ? rf : rb); if (inner) { x *= 0.965; z *= 0.965; }
      const w = y > 1.05 ? { spine: 0.5, hips: 0.5 } : y > 0.95 ? { hips: 0.7, coat: 0.3 } : y > 0.85 ? { hips: 0.3, coat: 0.7 } : { coat: 1 };
      out.push({ p: [x, y, z], uv: AT.uv(inner ? linP : skP, inner ? tt : (i / NS) * TAU - Math.PI, y), w }); }
    return out; };
  const skirt = SKY.map((y) => skirtRing(y, false)), lining = SKY.map((y) => skirtRing(y, true)); G.loft(skirt); G.loft(lining, null, { flip: true });
  for (const [a, b] of [[skirt[SKY.length - 1], lining[SKY.length - 1]]]) for (let i = 0; i < a.length - 1; i++) G.quad(a[i], a[i + 1], b[i + 1], b[i], [0, 0.6, -0.004]); // the hem's thickness
  for (const i of [0, NS]) for (let k = 0; k < SKY.length - 1; k++) G.quad(skirt[k][i], skirt[k + 1][i], lining[k + 1][i], lining[k][i], [i ? -0.6 : 0.6, SKY[k], 0]); // the fronts' thickness
  // ---------------- arms: one sleeve from the deltoid to a deep turned-back cuff, a linen ruffle at the wrist; the hand
  const armP = AT.part(48, 84, 0.86, 1.46, (th, y, o, px, py) => { const a = Math.abs(th);
    if (y < 0.893) { set3(o, LINEN, ((px + py) & 1) ? 1.03 : 0.94); if ((px + (py >> 1)) % 3 === 0) set3(o, LINEN_D); return; } // the ruffle
    if (y < 0.985) { set3(o, NAVY_L, twill(px, py)); if (y > 0.968 || y < 0.902) { set3(o, GILT, (px & 1) ? 1 : 0.86); return; } // the cuff: gilt edges, three buttons up the outside
      for (const by of [0.92, 0.94, 0.96]) if (button(o, Math.round((th - 90 * RAD) / (7 * RAD)), Math.round((y - by) / 0.0071))) return; return; }
    set3(o, NAVY, twill(px, py)); if (a < 6 * RAD && (py % 3) !== 2) set3(o, NAVY_D); // the back seam, stitched
    if (Math.abs(y - 1.12) < 0.04 && Math.abs(th + Math.PI) < 0.8) set3(o, NAVY_L, twill(px, py) * 0.96); // worn at the elbow
  });
  const ARMR = [[1.425, -0.022, 0.042, 0.046], [1.372, 0.0, 0.053, 0.057], [1.33, 0.004, 0.055, 0.058], [1.23, 0, 0.048, 0.052], [1.15, 0, 0.043, 0.047], [1.1, 0, 0.042, 0.045], [1.03, 0, 0.044, 0.046], [0.99, 0, 0.039, 0.041],
    [0.984, 0, 0.056, 0.059], [0.9, 0, 0.059, 0.061], [0.897, 0, 0.036, 0.038], [0.875, 0, 0.034, 0.036]];
  for (const sd of [1, -1]) { const S = sd > 0 ? 'L' : 'R'; const ax = sh * sd, az = r.uarmL[2];
    const rings = ARMR.map(([y, dx, rx, rz]) => ring(around(10, 0), (th) => { const p = [ax + dx * sd + Math.sin(th) * rx, y, az + Math.cos(th) * rz]; return { p, uv: AT.uv(armP, th * sd, y), w: wArm(y, S) }; }));
    G.loft(rings);
    hand(G, AT, r, S, sd);
  }
  // ---------------- legs: breeches to the knee, tall riding boots with a turned-down cuff; the boot foot
  const legP = AT.part(64, 124, 0.08, 1.0, (th, y, o, px, py) => { const a = Math.abs(th);
    if (y > 0.512) { set3(o, BREECH, twill(px, py)); if (Math.abs(a - Math.PI / 2) < 3 * RAD && (py % 3) !== 2) set3(o, BREECH_D); if (y < 0.53) { set3(o, BREECH_D); if (Math.abs(th - 1.4) < 0.18) set3(o, GILT, py & 1 ? 1 : 0.8); } return; } // breeches: outseam stitches, the knee band and its buckle
    if (y > 0.44) { set3(o, LEATH_L, ((px + py) & 1) ? 1.02 : 0.97); if (y < 0.452) set3(o, LEATH_D); else if (y < 0.46 && (px % 3) !== 2) set3(o, [196, 160, 112]); if (y > 0.505) set3(o, LEATH, 0.9); return; } // the cuff, stitched
    set3(o, LEATH, 1); const crease = y < 0.22 && y > 0.12 && ((py % 4) === 0) && Math.abs(Math.cos(th)) > 0.3; if (crease) set3(o, LEATH_D, 1.1); // ankle creases
    if (a > 170 * RAD && (py % 3) !== 2) set3(o, [150, 112, 78]); if (a > 175 * RAD) set3(o, LEATH_D); // the back seam
    if (Math.cos(th) > 0.75 && y > 0.25 && y < 0.42) set3(o, LEATH_L, 0.95); // polished shin
    if (hh(px >> 1, py >> 1, 4) > 0.965) set3(o, [138, 98, 70]); // a few scuffs
  });
  const LEGR = [[1.0, 0.07, 0.074, 0], [0.92, 0.077, 0.082, 0.002], [0.8, 0.071, 0.076, 0.004], [0.67, 0.062, 0.067, 0.002], [0.56, 0.055, 0.058, 0.004], [0.515, 0.052, 0.055, 0.006],
    [0.512, 0.068, 0.07, 0.004], [0.445, 0.065, 0.066, 0.002], [0.44, 0.054, 0.056, 0], [0.35, 0.057, 0.062, -0.01], [0.25, 0.045, 0.049, -0.004], [0.15, 0.037, 0.042, 0], [0.1, 0.037, 0.043, 0.004]];
  for (const sd of [1, -1]) { const S = sd > 0 ? 'L' : 'R'; const ax = hx * sd;
    const rings = LEGR.map(([y, rx, rz, cz]) => ring(around(10, 0), (th) => { const p = [ax + Math.sin(th) * rx, y, cz + Math.cos(th) * rz]; return { p, uv: AT.uv(legP, th * sd, y), w: wLeg(y, S) }; }));
    G.loft(rings); boot(G, AT, r, S, sd);
  }
  // shared textures: the atlas and the hair page
  BODYTEX = AT.paint(isaacFine);
  return (BODYGEO = G.build());
}
function wTorso(y, x) {
  const h = 1 - lin(0.98, 1.07, y), c = lin(1.12, 1.25, y), n = lin(1.455, 1.49, y); const w = { hips: h, chest: c * (1 - n), neck: n, spine: Math.max(0, 1 - h - c) };
  const d = lin(0.1, 0.16, Math.abs(x)) * lin(1.3, 1.39, y) * (1 - lin(1.42, 1.46, y)) * 0.4; if (d > 0) { for (const k in w) w[k] *= 1 - d; w['uarm' + (x > 0 ? 'L' : 'R')] = d; } return w; // the deltoids follow the arm
}
function wArm(y, S) { const top = lin(1.38, 1.45, y) * 0.55, f = lin(1.17, 1.06, y), hd = lin(0.9, 0.87, y); return { chest: top, ['uarm' + S]: (1 - top) * (1 - f), ['farm' + S]: (1 - top) * f * (1 - hd), ['hand' + S]: (1 - top) * f * hd }; }
function wLeg(y, S) { const top = lin(0.9, 1.0, y) * 0.6, s = lin(0.56, 0.47, y), f = lin(0.13, 0.09, y); return { hips: top, ['thigh' + S]: (1 - top) * (1 - s), ['shin' + S]: (1 - top) * s * (1 - f), ['foot' + S]: (1 - top) * s * f }; }
function hand(G, AT, r, S, sd) { // a stylised working hand: a tapered palm, four jointed fingers, an opposed thumb (palm to the body)
  HANDP ||= AT.part(32, 30, 0.66, 0.9, (th, y, o, px, py) => { set3(o, SKIN, 1); if (Math.cos(th) < -0.2 && Math.abs(Math.sin(th)) < 0.9) set3(o, SKIN_D, 1.04); if (y < 0.712 && y > 0.7) set3(o, [236, 196, 178]); if (Math.abs(y - 0.79) < 0.003) set3(o, SKIN_D); });
  const P = HANDP; const hx0 = r['hand' + S][0], hz = r['hand' + S][2]; const ctr = [hx0, 0.83, hz];
  const box = (cx, cz, y, tx, tz, w) => ring(around(6, 30), (th) => { const p = [cx + Math.sin(th) * tx, y, cz + Math.cos(th) * tz]; return { p, uv: AT.uv(P, (th - 30 * RAD) * sd, y), w }; });
  const palm = [box(hx0, hz, 0.895, 0.019, 0.03, { ['farm' + S]: 0.5, ['hand' + S]: 0.5 }), box(hx0 - sd * 0.002, hz + 0.002, 0.84, 0.019, 0.041, { ['hand' + S]: 1 }), box(hx0 - sd * 0.003, hz + 0.002, 0.79, 0.016, 0.043, { ['hand' + S]: 1 })];
  G.loft(palm); G.cap(palm[2], { p: [hx0 - sd * 0.003, 0.786, hz + 0.002], uv: AT.uv(P, 0, 0.79), w: { ['hand' + S]: 1 } }, [0, -1, 0]);
  for (const [k, dz, len] of [[0, 0.028, 0.074], [1, 0.0095, 0.084], [2, -0.009, 0.08], [3, -0.026, 0.064]]) { void k; // index (front) to little finger
    const z = hz + 0.002 + dz, x = hx0 - sd * 0.004, y0 = 0.796, y1 = y0 - len * 0.5, y2 = y0 - len, wd = 0.0098 - Math.abs(dz) * 0.03;
    const f = [box(x, z, y0, 0.0085, wd, { ['fing1' + S]: 1 }), box(x - sd * 0.002, z, y1, 0.0078, wd * 0.95, { ['fing1' + S]: 0.5, ['fing2' + S]: 0.5 }), box(x - sd * 0.004, z, y2 + 0.006, 0.0068, wd * 0.85, { ['fing2' + S]: 1 })];
    G.loft(f); G.cap(f[2], { p: [x - sd * 0.005, y2, z], uv: AT.uv(P, 0, 0.705), w: { ['fing2' + S]: 1 } }, [0, -1, 0]);
  }
  const tb = (t) => [hx0 - sd * (0.012 + t * 0.012), 0.872 - t * 0.062, hz + 0.034 + t * 0.016];
  const th = [0, 0.5, 1].map((t, i) => { const c = tb(t), rr = 0.0105 - t * 0.003; return ring(around(6, 0), (a) => { const p = [c[0] + Math.sin(a) * rr, c[1] + Math.cos(a) * rr * 0.3, c[2] + Math.cos(a) * rr * 0.9]; return { p, uv: AT.uv(P, a * sd, 0.75 + t * 0.1), w: i === 0 ? { ['hand' + S]: 0.6, ['thumb' + S]: 0.4 } : { ['thumb' + S]: 1 } }; }); });
  G.loft(th); const tp = tb(1.12); G.cap(th[2], { p: tp, uv: AT.uv(P, 0, 0.705), w: { ['thumb' + S]: 1 } }, [0, -1, 0.3]);
}
function boot(G, AT, r, S, sd) { // the boot foot: a loft from heel to toe (a hexagonal section), a stacked heel and a welted sole
  BOOTP ||= AT.part(48, 40, -0.08, 0.2, (th0, z, o, px, py) => { const th = th0 + 22.5 * RAD; const down = Math.cos(th) < -0.55; set3(o, LEATH, 1);
    if (down) { set3(o, LEATH_D, 0.75); return; } if (Math.cos(th) < -0.3) { set3(o, [44, 28, 22]); if ((px + py) % 3 === 0) set3(o, [150, 118, 84]); return; } // sole, welt stitches
    if (z > 0.11 && Math.cos(th) > 0.2) set3(o, LEATH_L, 1.08); // the polished toe
    if (z < -0.02 && Math.abs(Math.sin(th)) > 0.5 && z > -0.045 && (py % 4) === 0) set3(o, LEATH_D); });
  const fx = r['foot' + S][0]; const SEC = [[-0.07, 0.03, 0, 0.075], [-0.045, 0.036, 0, 0.105], [0.0, 0.04, 0, 0.105], [0.05, 0.044, 0, 0.08], [0.1, 0.046, 0, 0.055], [0.148, 0.041, 0.002, 0.04], [0.18, 0.026, 0.004, 0.028]];
  const rings = SEC.map(([z, w, y0, y1]) => ring(around(8, 22.5), (th) => { const s = Math.sin(th), c = Math.cos(th); const ym = (y0 + y1) / 2, hy = (y1 - y0) / 2; const k = Math.pow(Math.pow(Math.abs(s), 3) + Math.pow(Math.abs(c), 3), -1 / 3);
    const p = [fx + s * k * w * (c > 0 ? 0.9 : 1), ym + c * k * hy, z + (z < -0.06 ? 0 : 0)]; return { p, uv: AT.uv(BOOTP, (th - 22.5 * RAD) * sd, z), w: p[1] > 0.085 && z < 0.03 ? { ['shin' + S]: 0.45, ['foot' + S]: 0.55 } : { ['foot' + S]: 1 } }; }));
  G.loft(rings);
  G.cap(rings[0], { p: [fx, 0.04, -0.074], uv: AT.uv(BOOTP, Math.PI, -0.07), w: { ['foot' + S]: 1 } }, [0, 0, -1]);
  G.cap(rings[rings.length - 1], { p: [fx, 0.016, 0.186], uv: AT.uv(BOOTP, 0, 0.19), w: { ['foot' + S]: 1 } }, [0, 0, 1]);
  // the stacked heel block
  const hb = [[-0.068, -0.012], [-0.068, 0.02]].map(([z0]) => z0); void hb;
  const hr = [-0.01, 0.02].map((y) => ring(around(4, 45), (th) => ({ p: [fx + Math.sin(th) * 0.03, y, -0.044 + Math.cos(th) * 0.026], uv: AT.uv(BOOTP, Math.PI, -0.06), w: { ['foot' + S]: 1 } })));
  G.loft(hr); G.cap(hr[0], { p: [fx, -0.01, -0.044], uv: AT.uv(BOOTP, Math.PI, -0.06), w: { ['foot' + S]: 1 } }, [0, -1, 0]);
}

// ------------------------------------------------ the head and the hair
function buildHeadGeo(L) {
  if (HEADGEO) return HEADGEO;
  const hr = L.dims.rest.head; const G = new Geo(); const FX = (p) => [p[0] + hr[0], p[1] + hr[1], p[2] + hr[2]];
  const fuv = (p) => [(p[0] + 0.1) / 0.2, (p[1] + 0.08) / 0.28]; // the face page: a front projection, 2.5 mm texels
  const W = { head: 1 };
  const cols = [...HCOLS.slice().reverse().map((a) => -a), ...HCOLS.slice(1)]; // -180 .. 180
  const rows = []; for (let k = 0; k <= 12; k++) rows.push(cols.map((a) => { const p = headPt(a, k); const back = Math.abs(a) > 100; return { p: FX(p), uv: back ? [0.02, fuv(p)[1]] : fuv(p), w: k < 1 ? { head: 0.8, neck: 0.2 } : W }; }));
  G.loft(rows);
  G.cap(rows[0], { p: FX([0, -0.045, HZ - 0.01]), uv: fuv([0, -0.06]), w: { head: 0.7, neck: 0.3 } }, [0, -1, 0]);
  // the nose: a wedge with a bridge, a tip, wings and a base
  const n = (x, y, z) => { const p = [x, y, HZ + z]; return { p: FX(p), uv: fuv(p), w: W }; };
  const top = n(0, 0.066, 0.09), tip = n(0, 0.027, 0.121), base = n(0, 0.021, 0.108), wl = n(0.014, 0.024, 0.099), wr = n(-0.014, 0.024, 0.099), sl = n(0.012, 0.05, 0.091), sr = n(-0.012, 0.05, 0.091), tl = n(0.008, 0.024, 0.113), tr = n(-0.008, 0.024, 0.113);
  const tris = [[top, tip, tl], [top, tl, sl], [top, tr, tip], [top, sr, tr], [sl, tl, wl], [sr, wr, tr], [tl, tip, base], [tr, base, tip], [tl, base, wl], [tr, wr, base]];
  const nc = FX([0, 0.04, HZ + 0.07]); for (const [a, b, c] of tris) { const m = [0, 1, 2].map((k) => (a.p[k] + b.p[k] + c.p[k]) / 3); const u = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], v = [c.p[0] - a.p[0], c.p[1] - a.p[1], c.p[2] - a.p[2]]; const nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (nn[0] * (m[0] - nc[0]) + nn[1] * (m[1] - nc[1]) + nn[2] * (m[2] - nc[2]) > 0) G.tri(a, b, c); else G.tri(a, c, b); }
  return (HEADGEO = G.build());
}
function buildHairGeo(L) {
  if (HAIRGEO) return HAIRGEO;
  const hr = L.dims.rest.head; const G = new Geo(); const FX = (p) => [p[0] + hr[0], p[1] + hr[1], p[2] + hr[2]];
  const huv = (a, t) => [(a + 180) / 180, 1 - t]; // the hair page: strands run down v
  // the cap: the head surface pushed out, ridged into clumps that fan from the part, from the hairline to the crown
  const cols = [...HCOLS.slice().reverse().map((a) => -a), ...HCOLS.slice(1)];
  const capPt = (a, row, lift = 1) => { const p = headPt(a, Math.max(0, row)); const ci = HCOLS.indexOf(Math.abs(a)); const ridge = (ci >= 0 && ci % 2 ? 0.006 : 0) * lin(12, 9, row) * (Math.abs(a) > 5 ? 1 : 0); const k = (0.014 + ridge) * lift; const th = a * RAD; const nrm = [Math.sin(th), lin(10, 12, row) * 1.2, Math.cos(th)]; const l = Math.hypot(...nrm); return FX([p[0] + nrm[0] / l * k, p[1] + nrm[1] / l * k, p[2] + nrm[2] / l * k]); };
  const NR = 7; const rowsC = []; for (let j = 0; j <= NR; j++) rowsC.push(cols.map((a) => { const r0 = hairRow(a), row = r0 + (12 - r0) * (j / NR) ** 1.1; return { p: capPt(a, row), uv: huv(a, 0.35 - (j / NR) * 0.35), w: { head: 1 } }; }));
  G.loft(rowsC); // (the pole row collapses to a point)
  const lip = cols.map((a) => { const p = headPt(a, hairRow(a)); const th = a * RAD; return { p: FX([p[0] - Math.sin(th) * 0.002, p[1] + 0.004, p[2] - Math.cos(th) * 0.002]), uv: huv(a, 0.38), w: { head: 1 } }; });
  G.loft([lip, rowsC[0]], () => FX([0, 0.3, HZ])); // the hairline's thickness
  // locks: faceted, tapering clumps laid along art-directed curves (cylindrical control points: angle deg, head-local y, radius)
  let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const lock = (ctl, w0) => {
    const curve = new THREE.CatmullRomCurve3(ctl.map(([a, y, rr]) => new THREE.Vector3(...FX([Math.sin(a * RAD) * rr * (y > -0.04 ? HXS : 1), y, HZ + Math.cos(a * RAD) * rr]))), false, 'centripetal');
    const N = 10, rings = [], u0 = rnd(); const c = new THREE.Vector3(), tg = new THREE.Vector3(), rad = new THREE.Vector3(), side = new THREE.Vector3(), nrm = new THREE.Vector3();
    for (let i = 0; i <= N; i++) { const t = i / N; curve.getPoint(t, c); curve.getTangent(t, tg); rad.set(c.x - hr[0], 0, c.z - hr[2] - HZ).normalize(); side.crossVectors(tg, rad).normalize(); nrm.crossVectors(side, tg).normalize();
      const wd = w0 * (t < 0.12 ? 0.72 + t * 2.3 : 1 - Math.pow((t - 0.12) / 0.88, 1.7) * 0.88), dp = wd * 0.42; const by = c.y - hr[1]; const k = lin(-0.1, 0.03, by); const wt = k >= 1 ? { head: 1 } : { head: k, hair: 1 - k };
      rings.push([0, 90, 180, 270, 360].map((q) => { const qa = q * RAD, x = Math.cos(qa) * wd, y = Math.sin(qa) * dp; return { p: [c.x + side.x * x + nrm.x * y, c.y + side.y * x + nrm.y * y, c.z + side.z * x + nrm.z * y], uv: [u0 + (q / 360) * 0.14, 1 - (0.3 + t * 0.68)], w: wt }; })); }
    G.loft(rings); const e = curve.getPoint(1); G.cap(rings[N], { p: [e.x, e.y - 0.004, e.z], uv: [u0, 0.02], w: rings[N][0].w }, [0, -1, 0]);
  };
  for (const s of [1, -1]) {
    lock([[s * 4, 0.178, 0.05], [s * 18, 0.158, 0.1], [s * 40, 0.124, 0.108], [s * 60, 0.088, 0.108], [s * 71, 0.04, 0.1], [s * 77, -0.012, 0.102], [s * 79, -0.058, 0.114], [s * 77, -0.088, 0.128]], 0.03); // curtains from the centre part over the forehead corners, waving out at the jaw
    lock([[s * 12, 0.182, 0.045], [s * 32, 0.164, 0.102], [s * 56, 0.128, 0.112], [s * 76, 0.078, 0.112], [s * 86, 0.02, 0.106], [s * 90, -0.04, 0.11], [s * 92, -0.088, 0.126], [s * 90, -0.112, 0.14]], 0.034);
    lock([[s * 94, 0.15, 0.094], [s * 99, 0.09, 0.11], [s * 102, 0.03, 0.118], [s * 104, -0.03, 0.112], [s * 103, -0.08, 0.124], [s * 99, -0.112, 0.146]], 0.036); // over the ears to the shoulders
    lock([[s * 116, 0.15, 0.098], [s * 120, 0.088, 0.114], [s * 122, 0.025, 0.122], [s * 124, -0.04, 0.116], [s * 123, -0.095, 0.13], [s * 118, -0.122, 0.154]], 0.036);
    lock([[s * 138, 0.155, 0.098], [s * 141, 0.092, 0.116], [s * 143, 0.025, 0.124], [s * 145, -0.045, 0.118], [s * 145, -0.115, 0.128], [s * 141, -0.165, 0.142]], 0.038); // down the back, over the collar
    lock([[s * 157, 0.155, 0.098], [s * 159, 0.09, 0.118], [s * 160, 0.025, 0.126], [s * 161, -0.055, 0.12], [s * 161, -0.135, 0.13], [s * 158, -0.19, 0.144]], 0.038);
    lock([[s * 172, 0.16, 0.098], [s * 173, 0.09, 0.118], [s * 174, 0.02, 0.126], [s * 174, -0.065, 0.122], [s * 174, -0.15, 0.134], [s * 172, -0.2, 0.146]], 0.034);
    lock([[s * 70, 0.12, 0.1], [s * 82, 0.07, 0.112], [s * 88, 0.0, 0.116], [s * 88, -0.06, 0.12], [s * 84, -0.098, 0.136]], 0.022); // finer strands breaking the silhouette
    lock([[s * 106, 0.11, 0.106], [s * 110, 0.05, 0.124], [s * 112, -0.02, 0.124], [s * 112, -0.085, 0.13], [s * 108, -0.12, 0.15]], 0.024);
    lock([[s * 148, 0.12, 0.106], [s * 150, 0.05, 0.126], [s * 152, -0.03, 0.126], [s * 152, -0.11, 0.134], [s * 149, -0.175, 0.15]], 0.026);
  }
  HAIRTEX ||= (() => { const W = 64, H = 64; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); const id = g.createImageData(W, H); const D = id.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = 1 - (y + 0.5) / H; const clump = Math.floor(x / 8), inC = x % 8; const o = [0, 0, 0]; // 8-texel clumps: a groove, a lit strand, a soft sheen
      set3(o, HAIR, 1); if (inC === 0) set3(o, HAIR, 0.82); else if (inC === 1 || inC === 7) set3(o, HAIR, 0.92); else if (inC === 4 && hh(clump, 1) > 0.3) set3(o, HAIR, 1.1);
      const sheen = Math.abs(v - (0.74 - hh(clump, 3) * 0.06)); if (sheen < 0.025 && inC > 1 && inC < 7) set3(o, HAIR_L, 0.9); else if (sheen < 0.05 && inC > 2 && inC < 6) set3(o, HAIR, 1.14); // a quiet sheen band
      if (v < 0.12 && (inC === 0 || inC === 6)) set3(o, HAIR, 0.84);
      const q = (y * W + x) * 4; D[q] = o[0]; D[q + 1] = o[1]; D[q + 2] = o[2]; D[q + 3] = 255; }
    g.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.wrapS = THREE.RepeatWrapping; return t; })();
  return (HAIRGEO = G.build());
}
// ------------------------------------------------ the face page: skin, brows, eyes, nose, mouth pixelled at 2.5 mm, per expression
const FW = 80, FH = 112; const fpx = (x) => Math.round((x + 0.1) / 0.0025), fpy = (y) => Math.round((0.2 - y) / 0.0025);
const BROW = [70, 40, 28], BROW_L = [100, 62, 42], LASH = [34, 20, 18], SCL = [232, 224, 214], IRIS = [58, 88, 128], IRIS_L = [92, 128, 166], PUPIL = [18, 18, 28], LIP = [192, 120, 100], LIP_D = [118, 62, 54], LIP_L = [218, 158, 130];
class IsaacFace {
  constructor() {
    const c = document.createElement('canvas'); c.width = FW; c.height = FH; this.g = c.getContext('2d'); this.id = this.g.createImageData(FW, FH); this.base = new Uint8ClampedArray(FW * FH * 4);
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.magFilter = THREE.NearestFilter; this.tex.minFilter = THREE.NearestMipmapLinearFilter;
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const o = [...SKIN]; const wx = x * 0.0025 - 0.1, wy = 0.2 - y * 0.0025;
      if (Math.abs(wy - 0.023) < 0.0015 && Math.abs(Math.abs(wx) - 0.0065) < 0.0015) set3(o, [168, 104, 86]); // nostrils
      const q = (y * FW + x) * 4; this.base[q] = o[0]; this.base[q + 1] = o[1]; this.base[q + 2] = o[2]; this.base[q + 3] = 255; }
    this.expr = 'smile'; this.look = [0, 0]; this.blink = 0; this.talkT = 0; this.key = ''; this.mouthOpen = 0; this.t = 0; this.hold = 0; this.sacc = [0, 0]; this.saccT = 1; this.draw();
  }
  setExpression(name, hold = 0) { const A = { smile: 'smile', smug: 'smile', happy: 'happy', angry: 'angry', mad: 'angry', pain: 'pain', hurt: 'pain', surprised: 'surprised', wow: 'surprised', scared: 'surprised', think: 'think', sleepy: 'sleepy' }; this.expr = A[name] || 'smile'; this.hold = hold; }
  talk(sec) { this.talkT = Math.max(this.talkT, sec); }
  update(dt) {
    this.t += dt; if (this.talkT > 0) this.talkT -= dt; if (this.hold > 0) { this.hold -= dt; if (this.hold <= 0 && this.expr !== 'sleepy') this.expr = 'smile'; }
    this.saccT -= dt; if (this.saccT < 0) { this.saccT = 0.8 + Math.random() * 2.2; this.sacc = [Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? -0.6 : 0.6, 0]; }
    this.mouthOpen = this.talkT > 0 ? (Math.sin(this.t * 19) + Math.sin(this.t * 31) > 0.2 ? (Math.sin(this.t * 7) > 0 ? 2 : 1) : 0) : 0;
    const lx = Math.max(-1, Math.min(1, Math.round((this.look[0] + this.sacc[0]) * 0.55))), ly = (this.look[1] + this.sacc[1]) > 0.9 ? 1 : (this.look[1] + this.sacc[1]) < -0.6 ? -1 : 0;
    const key = this.expr + (this.blink > 0.5 ? 'b' : '') + lx + ',' + ly + 'm' + this.mouthOpen; if (key !== this.key) { this.key = key; this.lx = lx; this.ly = ly; this.draw(); }
  }
  draw() {
    const D = this.id.data; D.set(this.base); const put = (x, y, c, k = 1) => { if (x < 0 || y < 0 || x >= FW || y >= FH) return; const q = (y * FW + x) * 4; D[q] = Math.min(255, c[0] * k); D[q + 1] = Math.min(255, c[1] * k); D[q + 2] = Math.min(255, c[2] * k); };
    const e = this.expr, closed = this.blink > 0.5 || e === 'sleepy', lx = this.lx || 0, ly = this.ly || 0;
    for (const sd of [1, -1]) { // sd = +1: his left eye (texture right); columns 0..10 run from the nose outward
      const cx = fpx(sd * 0.031), top = fpy(0.07); const X = (i) => cx + sd * (i - 5);
      // brows: heavy, low and nearly straight, thinning to the tail; expressions tilt and lift them
      const raise = e === 'surprised' ? 2 : e === 'think' && sd > 0 ? 2 : e === 'pain' ? 1 : 0, inner = e === 'angry' ? 2 : e === 'pain' ? -2 : e === 'think' && sd < 0 ? 1 : 0;
      for (let i = -1; i <= 11; i++) { const k = (i + 1) / 12; const by = top - 4 - raise + Math.round(inner * (1 - k) * 1.2) - (i > 3 && i < 9 ? 1 : 0); const thick = i < 5 ? 3 : i < 9 ? 2 : 1;
        for (let j = 0; j < thick; j++) put(X(i), by + j, j === 0 && (i & 1) && i < 9 ? BROW_L : BROW); }
      if (closed || e === 'pain') { for (let i = 0; i <= 10; i++) put(X(i), top + 2 + (i > 1 && i < 9 ? 1 : 0) - (e === 'pain' && i > 7 ? 1 : 0), LASH); for (let i = 2; i <= 8; i++) put(X(i), top + 1, SKIN_D); continue; }
      const lidDrop = e === 'angry' ? 1 : 0, lower = e === 'happy' ? 1 : 0, wide = e === 'surprised' ? 1 : 0;
      for (let i = 2; i <= 9; i++) put(X(i), top - 1 - wide, SKIN_D, 0.96); // the lid crease
      for (let i = 0; i <= 10; i++) put(X(i), top - wide + (i === 0 ? 1 : 0) + lidDrop * (i > 1 ? 1 : 0), LASH); put(X(10), top + 1 - wide + lidDrop, LASH); // the lash line, heavy at the outer corner
      const rows = [top + 1, top + 2, top + 3]; if (wide) rows.unshift(top); if (lidDrop) rows.shift(); if (lower) rows.pop();
      for (const yy of rows) for (let i = 1; i <= 9; i++) put(X(i), yy, i === 1 ? [208, 146, 136] : SCL, yy === rows[0] ? 0.9 : 1); // the white (shaded under the lid)
      const ic = 5 + lx * sd + (e === 'think' ? sd : 0), i0 = Math.max(rows[0], top + 1 - (ly > 0 ? 1 : 0) + (ly < 0 ? 1 : 0)); // the iris: 3 x 3, looks where he looks
      for (const yy of rows) { if (yy < i0) continue; for (let i = ic - 1; i <= ic + 1; i++) put(X(i), yy, yy === rows[rows.length - 1] ? IRIS_L : yy === rows[0] ? IRIS : IRIS, yy === rows[0] ? 0.8 : 1); }
      put(X(ic), Math.min(rows[rows.length - 1], i0 + 1), PUPIL); put(X(ic) - sd, Math.min(rows[rows.length - 1], i0 + (rows.length > 2 ? 0 : 0)), [246, 246, 252]); // pupil and a catch-light
      const ly2 = rows[rows.length - 1] + 1; for (let i = 2; i <= 9; i++) put(X(i), ly2, lower ? SKIN_D : [198, 134, 110]); if (lower) for (let i = 3; i <= 8; i++) put(X(i), ly2 + 1, SKIN_D, 1.04); // the lower lid
    }
    // the mouth: a firm, slightly lopsided line (a smirk), or open when he talks / laughs / hurts
    const my = fpy(-0.01), m0 = fpx(-0.018), m1 = fpx(0.018); const open = this.mouthOpen || (e === 'happy' ? 2 : e === 'pain' ? 2 : e === 'surprised' ? 1 : 0);
    if (e === 'surprised' && !this.mouthOpen) { for (let x = fpx(-0.005); x <= fpx(0.005); x++) for (let y = my - 1; y <= my + 2; y++) put(x, y, (y === my - 1 || y === my + 2) ? LIP : LIP_D); }
    else {
      const corner = (x) => { const k = (x - m0) / (m1 - m0); return e === 'angry' ? (k < 0.12 || k > 0.88 ? 1 : 0) : e === 'happy' ? (k < 0.15 || k > 0.85 ? -1 : 0) : e === 'smile' ? (k > 0.82 ? -1 : 0) : e === 'think' ? (k < 0.3 ? 1 : 0) : 0; };
      for (let x = m0; x <= m1; x++) { const c = corner(x); const inMid = x > m0 + 1 && x < m1 - 1; if (inMid) put(x, my - 1 + c, LIP, 0.96); // upper lip
        if (open && inMid) { for (let j = 0; j < open + 1; j++) put(x, my + j + c, j === 0 ? [244, 238, 226] : LIP_D, j === 0 ? 1 : 0.8 + j * 0.05); put(x, my + open + 1 + c, LIP_L); }
        else { put(x, my + c, LIP_D); if (inMid && x > m0 + 3 && x < m1 - 3) put(x, my + 1 + c, LIP_L);  } }
    }
    this.g.putImageData(this.id, 0, 0); this.tex.needsUpdate = true;
  }
}
const ISAAC_APP = { skin: 0xe4aa86, hair: 0x603a26, build: 'broad', bodyShape: 0.08, height: 1 };
/** the Limbo rig (skeleton, rest frames, secondary hair / coat bones, spring coat skirt) carrying Isaac's own mesh */
class IsaacRig {
  constructor() {
    this.app = ISAAC_APP; this.dims = rigDims(this.app); const r = this.dims.rest, s = this.dims.s; this.root = new THREE.Group(); this.bones = {};
    for (const b of BONES) { const g = new THREE.Group(); g.name = b; g.userData.rigBone = true; this.bones[b] = g; }
    for (const b of BONES) { const p = BONE_PARENT[b]; (p ? this.bones[p] : this.root).add(this.bones[b]); this.bones[b].position.fromArray(this.dims.off[b]); }
    const piv = { pack: [0, 1.42 * s, -0.14 * s], hair: [0, r.head[1] - 0.004, r.head[2] - 0.05], coat: [0, r.spine[1] + 0.02 * s, 0], badge: [0, r.neck[1] - 0.02 * s, 0.07 * s], bust: [0, r.chest[1] + 0.08 * s, 0.06 * s] }; this.rest = {};
    for (const b of SEC_BONES) { const g = new THREE.Group(); g.name = b; this.bones[SEC_PARENT[b]].add(g); this.bones[b] = g; const p = piv[b], par = r[SEC_PARENT[b]]; g.position.set(p[0] - par[0], p[1] - par[1], p[2] - par[2]); this.rest[b] = p; }
    this.skeleton = new THREE.Skeleton(ALLB.map((b) => this.bones[b]), ALLB.map((b) => { const q = this.restOf(b); return new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z); }));
    this.face = new IsaacFace(); this.gg = this.face;
    const geo = buildIsaacGeo(this), hgeo = buildHeadGeo(this), hairGeo = buildHairGeo(this);
    const mk = (g, map) => { const m = new THREE.SkinnedMesh(g, toonMat({ map })); m.material.flatShading = true; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.root.add(m); m.bind(this.skeleton, new THREE.Matrix4()); return m; };
    this.mesh = mk(geo.clone(), BODYTEX); this.headMesh = mk(hgeo, this.face.tex); this.hairMesh = mk(hairGeo, HAIRTEX);
    this.mesh.geometry.computeBoundingBox(); this.box = this.mesh.geometry.boundingBox.clone(); this.height = 1.765 * s; this.P = { crown: 1.765 * s };
    this.cloth = new SkinnedCloth(this, { cols: 18, rows: 6 }); if (this.cloth.off) this.cloth = null;
  }
  restOf(b) { return this.rest?.[b] ? new THREE.Vector3(...this.rest[b]) : new THREE.Vector3(...this.dims.rest[b]); }
  attach(obj, bone, cancelScale = 1) { const g = new THREE.Group(); g.position.copy(this.restOf(bone)).multiplyScalar(-1); g.add(obj); if (cancelScale !== 1) { const f = new THREE.Group(); f.scale.setScalar(1 / cancelScale); f.add(g); this.bones[bone].add(f); } else this.bones[bone].add(g); obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); return g; }
  setExpression(name, hold = 0) { this.face.setExpression(name, hold); }
  talk(sec) { this.face.talk(sec); }
  update(dt) { this.face.update(dt); if (this.cloth && dt > 0) { this.root.updateWorldMatrix(true, true); this.cloth.step(dt); } }
}

// ---------------------------------------------------------------- the apple: a real apple, never a tomato
// A lathed apple silhouette (broad shoulders, a body tapering to five little calyx feet, a deep stem cavity), faceted
// low poly; a pixel-art skin of red streaks washed over yellow-green with pale lenticels and a russet star round the
// stem; a woody stem with one veined leaf; the dried calyx sepals underneath. Heat (ui3d/heat.js) lights a network of
// EMBER CRACKS in its emissive map: the skin keeps its colours, only the cracks glow (warm -> scorching).
let APPLE = null;
const APPLE_PROFILE = [[0, -0.66], [0.13, -0.73], [0.27, -0.86], [0.47, -0.9], [0.67, -0.79], [0.84, -0.56], [0.95, -0.27], [1, 0.05], [0.99, 0.33], [0.9, 0.58], [0.72, 0.77], [0.47, 0.86], [0.26, 0.78], [0.11, 0.6], [0, 0.52]];
function appleParts() {
  if (APPLE) return APPLE;
  const R = 0.072, sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const geo = new THREE.LatheGeometry(APPLE_PROFILE.map(([r, y]) => new THREE.Vector2(Math.max(0.0004, r * R), y * R)), 10);
  { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < 1e-5) continue; const a = Math.atan2(x, z), yn = y / R;
    const k = 1 + 0.08 * Math.cos(a * 5) * sst(-0.3, -0.82, yn) + 0.045 * Math.cos(a - 0.8) * sst(-0.9, 0.2, yn) + 0.025 * Math.cos(a * 2 + 1.3) * sst(0.1, 0.8, yn); // five calyx feet, one fuller cheek, a lopsided shoulder
    p.setXYZ(i, x * k, y + 0.035 * R * Math.cos(a - 0.8) * sst(0.2, 0.85, yn), z * k); } geo.computeVertexNormals(); }
  const bitten = geo.clone(); { const p = bitten.attributes.position; const d = new THREE.Vector3(1, 0.1, 0.25).normalize(); for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const k = v.clone().normalize().dot(d); if (k > 0.55) { v.multiplyScalar(1 - (k - 0.55) * 1.1); p.setXYZ(i, v.x, v.y, v.z); } } bitten.computeVertexNormals(); }
  const TAUp = Math.PI * 2, G = 48; const ring = (u, f) => [Math.cos(u * TAUp) * f, Math.sin(u * TAUp) * f]; // seamless round the apple
  const hp = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const skin = (bite) => K.uvMat(bite ? 'apple2-bitten' : 'apple2', 96, 96, (u, v, o) => {
    const px = Math.floor(u * G), py = Math.floor(v * G), uu = (px + 0.5) / G, vv = (py + 0.5) / G; const [cx, cy] = ring(uu, 2.4), [sx, sy] = ring(uu, 10);
    const side = 0.5 + 0.5 * Math.cos((uu - 0.15) * TAUp); const blot = K.fbm(cx, cy, vv * 2.6, 3); const streak = K.vnoise(sx, sy, vv * 0.9 + 7.3), fine = K.vnoise(sx * 1.9, sy * 1.9, vv * 0.7 + 3.1);
    const cap = sst(0.7, 0.88, vv), foot = sst(0.22, 0.06, vv); // the stem cavity and the calyx end stay paler
    const red = 0.5 + side * 0.42 + (blot - 0.5) * 0.8 - cap * 0.45 - foot * 0.3 + (streak - 0.5) * 0.3; // the blush: most of the apple, thinning to the shaded cheek
    let c;
    if (red > 0.66) c = fine > 0.64 ? [128, 18, 32] : fine < 0.3 ? [192, 40, 40] : [164, 26, 36]; // deep red with darker and brighter fine streaks
    else if (red > 0.5) c = fine > 0.5 ? [160, 28, 36] : fine > 0.36 ? [196, 64, 44] : [214, 124, 62]; // the blush breaks up into streaks over orange
    else c = fine > 0.66 ? [196, 84, 48] : blot > 0.5 ? [210, 192, 92] : [186, 182, 78]; // yellow-green ground colour, a stray streak
    if (vv > 0.86) { const rad = Math.floor(uu * 14) % 2; c = vv > 0.95 ? [92, 76, 38] : rad ? [148, 126, 60] : [122, 136, 58]; } // russet star into the stem cavity
    if (vv < 0.07) c = vv < 0.035 ? [70, 52, 34] : [128, 118, 54]; // the dried calyx eye
    const lent = hp(px, py, 3) > 0.976 - vv * 0.016 && vv > 0.1 && vv < 0.9; if (lent) c = red > 0.5 ? [238, 206, 150] : [150, 140, 66]; // lenticels: pale freckles on the red, darker on the green
    K.tone(c, 0.5 + (hp(px, py, 9) - 0.5) * 0.06, o.col);
    if (bite) { const bd = Math.hypot((u - 0.21) * 2.2, v - 0.55); if (bd < 0.2) { K.tone(bd > 0.17 ? [236, 214, 160] : [250, 238, 196], bd > 0.17 ? 0.45 : 0.6, o.col); if (bd < 0.03) K.tone([70, 44, 28], 0.4, o.col); } }
  });
  // EMBER CRACKS (heat.js): bright where the skin splits, a faint seep round them, a whisper everywhere else
  const cr = K.paintUV(G, G, (u, v, o) => { const [a, b] = ring(u, 1.7), [a2, b2] = ring(u, 4.2);
    const c1 = K.cells3(a, b, v * 2.6), e1 = c1[1] - c1[0]; const c2 = K.cells3(a2 + 11, b2, v * 6), e2 = c2[1] - c2[0];
    let k = 0.02; if (e1 < 0.045 && c1[5] > 0.25) k = 1; else if (e1 < 0.1 && c1[5] > 0.25) k = 0.12; if (e2 < 0.035 && c2[5] > 0.6 && v > 0.15 && v < 0.85) k = Math.max(k, 0.45); if (v > 0.94) k = Math.max(k, 0.5); // a few splits (not every cell edge), finer hairline cracks off them, the stem cavity smouldering
    const g = Math.round(k * 255); o.col[0] = g; o.col[1] = g; o.col[2] = g; });
  const crackTex = K.canvasTex(cr.canvas); crackTex.magFilter = crackTex.minFilter = THREE.NearestFilter; crackTex.wrapS = THREE.RepeatWrapping;
  const mat = skin(false), matB = skin(true);
  for (const m of [mat, matB]) { m.flatShading = true; if (m.map) m.map.magFilter = THREE.NearestFilter; m.emissiveMap = crackTex; m.emissive = new THREE.Color(0x000000); m.emissiveIntensity = 1; m.userData.cracks = true; m.needsUpdate = true; }
  // the stem: woody, bent, a flared foot in the cavity and a cut tip
  const stem = new K.Loft(6, 5).set(K.curve([[0, R * 0.5, 0], [0.004, R * 0.85, 0.001], [0.013, R * 1.18, 0.003], [0.024, R * 1.36, 0.005]]), (t) => R * (t < 0.15 ? 0.1 - t * 0.2 : 0.07 - t * 0.012), { ref: (t, n) => n.set(0, 0, 1) }).geo;
  const stemMat = K.uvMat('apple2-stem', 8, 16, (u, v, o) => { const px = Math.floor(u * 8), py = Math.floor(v * 16); const c = v > 0.92 ? [150, 118, 78] : v < 0.16 ? [92, 96, 44] : px % 3 === 0 ? [74, 48, 28] : [112, 76, 42]; K.tone(c, py % 5 === 0 ? 0.44 : 0.5, o.col); });
  // one leaf off the stem: an ovate blade with a drip tip, folded along its midrib and curling at the end, on a short petiole
  const LL = R * 1.15, LW = R * 0.36; const ls = new THREE.Shape(); ls.moveTo(0, 0);
  for (let i = 1; i <= 10; i++) { const t = i / 10; ls.lineTo(t * LL, LW * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.8) * (1 - t * 0.35) + (i % 2 ? 0.0012 : 0)); } // serrated upper edge
  for (let i = 9; i >= 1; i--) { const t = i / 10; ls.lineTo(t * LL, -LW * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.8) * (1 - t * 0.35) - (i % 2 ? 0.0012 : 0)); }
  ls.closePath(); const leaf = new THREE.ShapeGeometry(ls, 1);
  { const p = leaf.attributes.position, uv = leaf.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), t = x / LL; uv.setXY(i, t, 0.5 + y / (2 * LW)); p.setZ(i, Math.abs(y) * 0.55 + t * t * R * 0.35); } leaf.translate(R * 0.12, 0, 0); leaf.computeVertexNormals(); }
  const leafMat = K.uvMat('apple2-leaf', 32, 16, (u, v, o) => { const px = Math.floor(u * 32), py = Math.floor(v * 16), dv = Math.abs(v - 0.5);
    let c = [70, 132, 50], L = 0.5 + (v > 0.5 ? 0.06 : -0.04); if (dv > 0.36) { c = [52, 102, 40]; L = 0.44; } if (u > 0.85) c = [104, 140, 52];
    if (py === 7 || py === 8) { c = [160, 196, 104]; L = 0.56; } else if ((px - Math.round(dv * 16) * 0.9 + 64) % 5 === 0 && dv < 0.34 && u > 0.12) { c = [118, 168, 78]; L = 0.52; } // the midrib, slanted veins
    if (u < 0.1) c = [92, 104, 48]; K.tone(c, L, o.col); }, { side: THREE.DoubleSide });
  // the dried calyx underneath: five little dark sepals in a star
  const cs = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = (i / 10) * TAUp, r = (i % 2 ? 0.05 : 0.2) * R; cs[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const calyx = new THREE.ShapeGeometry(cs); calyx.rotateX(Math.PI / 2); calyx.translate(0, -0.67 * R, 0);
  const calyxMat = new THREE.MeshToonMaterial({ color: 0x4a3420, side: THREE.DoubleSide });
  APPLE = { geo, bitten, mat, matB, stem, leaf, calyx, calyxMat, stemMat, leafMat, R };
  for (const k of ['stemMat', 'leafMat']) { APPLE[k].flatShading = true; if (APPLE[k].map) APPLE[k].map.magFilter = THREE.NearestFilter; }
  return APPLE;
}
export function makeApple() {
  const A = appleParts(); const g = new THREE.Group(); const body = K.mesh(A.geo, A.mat, g); const stem = K.mesh(A.stem, A.stemMat, g); const cal = K.mesh(A.calyx, A.calyxMat, g);
  const leaf = K.mesh(A.leaf, A.leafMat, g); leaf.position.set(0.006, A.R * 1.02, 0.002); leaf.rotation.set(0.5, 0.35, 0.55);
  for (const m of [stem, cal, leaf]) m.userData.noHeat = true; // only the flesh splits and glows
  g.userData = { body, bite: (on) => { body.geometry = on ? A.bitten : A.geo; body.material = on ? A.matB : A.mat; } }; return g;
}
// ---------------------------------------------------------------- floating props: inventor's gadgets, notebook + quill, a "!" take
const PROPM = {};
function propMats() {
  if (PROPM.brass) return PROPM;
  PROPM.brass = K.uvMat('prop-brass', 64, 64, (u, v, o) => { K.tone([226, 178, 76], Math.cos(u * TAU) > 0.4 ? 0.7 : Math.cos(u * TAU) < -0.4 ? 0.34 : 0.52, o.col); if (((u * 8) % 1) < 0.05) K.tone([150, 104, 40], 0.4, o.col); });
  PROPM.glass = new THREE.MeshToonMaterial({ color: 0xbfefff, transparent: true, opacity: 0.55, depthWrite: false });
  PROPM.wood = K.uvMat('prop-wood', 32, 64, (u, v, o) => { K.tone([150, 92, 52], ((u * 9 + v * 2) % 1) < 0.15 ? 0.36 : 0.52, o.col); });
  PROPM.leather = K.uvMat('prop-leather', 64, 64, (u, v, o) => { K.tone([110, 46, 36], Math.min(u, 1 - u, v, 1 - v) < 0.05 ? 0.34 : 0.5, o.col); if (Math.abs(Math.min(u, 1 - u, v, 1 - v) - 0.08) < 0.01 && ((u + v) * 40) % 1 < 0.5) K.tone([230, 200, 140], 0.6, o.col); }, { side: THREE.DoubleSide });
  PROPM.page = K.uvMat('prop-page', 128, 128, (u, v, o) => { K.tone([248, 240, 216], 0.6, o.col); const row = (v * 14) % 1; if (u > 0.1 && u < 0.9 && row < 0.1 && Math.sin(u * 60 + Math.floor(v * 14) * 3) > -0.3) K.tone([40, 34, 60], 0.4, o.col); if (Math.hypot(u - 0.7, v - 0.3) < 0.12 && Math.abs(Math.hypot(u - 0.7, v - 0.3) - 0.1) < 0.01) K.tone([40, 34, 60], 0.4, o.col); }, { side: THREE.DoubleSide });
  PROPM.feather = K.uvMat('prop-feather', 32, 128, (u, v, o) => { K.tone([250, 248, 240], Math.abs(u - 0.5) < 0.04 ? 0.35 : u > 0.5 ? 0.46 : 0.62, o.col); if (Math.sin(v * 140 + u * 6) > 0.85) K.tone([200, 196, 210], 0.5, o.col); }, { side: THREE.DoubleSide });
  PROPM.ink = new THREE.MeshToonMaterial({ color: 0xfff6e0, emissive: 0xffe9a0, emissiveIntensity: 0.6 });
  return PROPM;
}
function gear(teeth, r, depth, M) { const s = new THREE.Shape(); for (let i = 0; i <= teeth * 4; i++) { const a = (i / (teeth * 4)) * TAU, rr = i % 4 < 2 ? r : r * 0.8; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
  for (let k = 0; k < 4; k++) { const h = new THREE.Path(); const a0 = (k / 4) * TAU + 0.3; h.absarc(0, 0, r * 0.55, a0, a0 + 1.1, false); h.absarc(0, 0, r * 0.25, a0 + 1.1, a0, true); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: depth * 0.25, bevelThickness: depth * 0.25, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -depth / 2); g.computeVertexNormals(); return K.mesh(g, M.brass); }
function gadgets(M) { // a little inventor's kit that assembles and comes apart: two meshing gears, a glass prism, a pendulum, a lens
  const g = new THREE.Group(); const parts = [];
  parts.push(gear(12, 0.05, 0.012, M), gear(8, 0.034, 0.012, M));
  const tri = new THREE.Shape(); tri.moveTo(0, 0.045); tri.lineTo(-0.039, -0.022); tri.lineTo(0.039, -0.022); tri.closePath(); const pg = new THREE.ExtrudeGeometry(tri, { depth: 0.07, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }); pg.translate(0, 0, -0.035); parts.push(K.mesh(pg, M.glass));
  const pend = new THREE.Group(); K.mesh(new K.Loft(6, 8).set((t, p) => p.set(0, -t * 0.1, 0), () => 0.003).geo, M.brass, pend); const bob = K.mesh(new K.Loft(12, 14).set((t, p) => p.set(0, -0.1 - t * 0.04, 0), (t) => 0.018 * Math.sin(Math.PI * (0.1 + t * 0.8)) * (t < 0.5 ? 1 : 1 - (t - 0.5) * 0.6)).geo, M.brass, pend); void bob;
  K.mesh(new K.Loft(14, 8).set((t, p) => p.set(Math.cos(t * Math.PI) * 0.03, Math.sin(t * Math.PI) * 0.02, 0), () => 0.004).geo, M.wood, pend); parts.push(pend);
  const lens = new THREE.Group(); K.mesh(new K.Loft(10, 24).set((t, p) => p.set(0, 0, (t - 0.5) * 0.012), (t) => 0.034 * Math.sqrt(1 - Math.pow(2 * t - 1, 2) * 0.85)).geo, M.glass, lens); K.mesh(K.jointRing(new THREE.Vector3(), new THREE.Vector3(0, 0, 1), 0.036, 0.0045, M.brass).geometry, M.brass, lens); parts.push(lens);
  for (const q of parts) g.add(q); return { g, parts };
}
function notebook(M) { // open floating notebook (leather cover, curved pages, a page that flips) + quill
  const g = new THREE.Group(); const page = (side) => { const pos = []; const uv = []; const idx = []; const W = 10, Hh = 6; for (let j = 0; j <= Hh; j++) for (let i = 0; i <= W; i++) { const u = i / W, v = j / Hh; pos.push(side * u * 0.14, Math.sin(u * Math.PI) * 0.012 + 0.006, (v - 0.5) * 0.2); uv.push(u, v); }
    for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i, b = a + W + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); return geo; };
  K.mesh(page(1), M.page, g); K.mesh(page(-1), M.page, g); const cover = K.mesh(page(1), M.leather, g); cover.scale.set(1.08, 0.5, 1.06); cover.position.y = -0.006; const c2 = K.mesh(page(-1), M.leather, g); c2.scale.set(1.08, 0.5, 1.06); c2.position.y = -0.006;
  const flip = new THREE.Group(); g.add(flip); K.mesh(page(1), M.page, flip);
  const quill = new THREE.Group(); const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.quadraticCurveTo(0.03, 0.08, 0.008, 0.2); fs.quadraticCurveTo(-0.01, 0.1, 0, 0);
  const fg = new THREE.ShapeGeometry(fs, 8); { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getY(i) * 12) * 0.006); fg.computeVertexNormals(); } K.mesh(fg, M.feather, quill);
  K.mesh(new K.Loft(6, 6).set((t, p) => p.set(0, -0.04 + t * 0.06, 0), (t) => 0.0025 * (t < 0.2 ? t / 0.2 : 1)).geo, M.wood, quill);
  return { g, flip, quill };
}
function bangMark() { // the "!" take: a tapered bar over a dot, white with ink outline by the engine
  const g = new THREE.Group(); const m = new THREE.MeshToonMaterial({ color: 0xfff4c0, emissive: 0xffd860, emissiveIntensity: 0.5 });
  K.mesh(new K.Loft(10, 10).set((t, p) => p.set(0, 0.03 + t * 0.12, 0), (t) => 0.014 + t * 0.012).geo, m, g); K.mesh(new K.Loft(6, 10).set((t, p) => p.set(0, -0.005 + t * 0.022, 0), (t) => 0.016 * Math.sin(Math.PI * (0.15 + t * 0.7))).geo, m, g);
  return g;
}

// the lace jabot under his chin: three ruffled tiers (pixel lace texture) on a spring pivot so it swings and lifts
function laceJabot(L, sc) {
  const m = K.uvMat('hero-jabot', 32, 32, (u, v, o) => { const px = Math.floor(u * 32), py = Math.floor(v * 32); const hole = (px + (py % 4 < 2 ? 0 : 2)) % 4 === 0 && py % 4 === 1; const edge = v > 0.82 && (px % 3 === 0);
    K.tone(hole ? [176, 172, 196] : edge ? [255, 255, 250] : [238, 234, 228], hole ? 0.4 : u < 0.5 ? 0.62 : 0.52, o.col); }, { side: THREE.DoubleSide }); m.flatShading = true;
  const piv = new THREE.Group(); const k = 1 / sc;
  for (let tier = 0; tier < 3; tier++) { const W = (0.05 + tier * 0.012) * k, Hh = 0.03 * k, pos = [], uv = [], idx = []; const NU = 12, NV = 3;
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const u = i / NU, v = j / NV; pos.push((u - 0.5) * W * (1 + v * 0.5), -v * Hh - tier * 0.017 * k, (Math.sin(u * Math.PI * 6) * 0.004 * v + Math.sin(u * Math.PI) * 0.008 + v * 0.006) * k); uv.push(u, v); }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + NU + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); K.mesh(g, m, piv); }
  // hung from the stock at the throat, tipped forward to lie down the shirt front (the spring swings the outer pivot)
  const tilt = new THREE.Group(); while (piv.children.length) tilt.add(piv.children[0]); tilt.rotation.x = -0.5; piv.add(tilt);
  const nr = L.restOf('neck'); piv.position.set(0, nr.y - 0.012, 0.074); L.attach(piv, 'neck'); return piv;
}
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const JOINTS = { hips: 14, spine: 13, chest: 14, neck: 12, head: 11, uarmL: 20, farmL: 17, handL: 13, uarmR: 20, farmR: 17, handR: 13, thighL: 9, shinL: 8, footL: 7, thighR: 9, shinR: 8, footR: 7 };
// acts with their own choreography (anticipation -> action -> follow-through -> settle)
const ACT = {
  throw(a, m) { // a pitcher's throw: gather (lead knee up, arm drops back) -> stride -> cock overhead -> whip (release 0.6) -> follow through
    const gather = ss(0, 0.26, m) * (1 - ss(0.3, 0.46, m)), stride = ss(0.26, 0.48, m) * (1 - ss(0.75, 1.3, m)), cock = ss(0.3, 0.5, m) * (1 - ss(0.54, 0.62, m)), whip = ss(0.54, 0.64, m) * (1 - ss(0.72, 1.25, m)), fol = ss(0.6, 0.8, m) * (1 - ss(0.95, 1.4, m));
    a('uarmR', 0.7 * gather - 2.5 * cock - 1.1 * whip + 0.3 * fol, 0, -0.35 * gather - 0.5 * cock - 0.15 * whip); a('farmR', -0.4 * gather - 1.7 * cock - 0.2 * whip); a('handR', 0.6 * cock - 0.8 * whip);
    a('chest', 0.06 * gather - 0.1 * cock + 0.3 * whip + 0.12 * fol, -0.55 * gather - 0.7 * cock + 0.55 * whip); a('spine', -0.04 * cock + 0.16 * whip, -0.25 * gather - 0.3 * cock + 0.3 * whip); a('head', -0.06 * cock + 0.12 * whip, 0.35 * gather + 0.45 * cock - 0.2 * whip);
    a('uarmL', -1.1 * cock - 0.5 * gather + 0.5 * whip, 0, 0.5 * cock + 0.4 * whip); a('farmL', -0.5 * cock - 0.9 * whip);
    a('thighL', -1.05 * gather - 0.55 * stride * (1 - gather)); a('shinL', 1.3 * gather + 0.35 * stride * (1 - gather)); a('footL', 0.5 * gather - 0.2 * stride);
    a('thighR', 0.2 * stride - 0.55 * fol); a('shinR', 0.25 * gather + 0.5 * fol); a('footR', 0.35 * stride);
    return { lean: 0.04 * gather - 0.1 * cock + 0.26 * whip + 0.1 * fol, drop: 0.05 * stride + 0.04 * gather, fwd: 0.12 * stride + 0.08 * fol };
  },
  hurl(a, m) { // two-handed heave of something heavy: crouch, rise with it overhead, step and heave (release 0.85)
    const dip = ss(0, 0.3, m) * (1 - ss(0.3, 0.55, m)), up = ss(0.25, 0.6, m) * (1 - ss(0.78, 0.9, m)), heave = ss(0.78, 0.9, m) * (1 - ss(1.05, 1.5, m)), step = ss(0.6, 0.85, m) * (1 - ss(1.2, 1.6, m));
    for (const [s, sd] of [[1, 'L'], [-1, 'R']]) { a('uarm' + sd, -0.6 * dip - 2.85 * up - 1.4 * heave, 0, s * (0.25 * dip + 0.15 * up)); a('farm' + sd, -0.9 * dip - 0.5 * up - 0.3 * heave); a('hand' + sd, 0.4 * up); }
    a('chest', 0.25 * dip - 0.22 * up + 0.35 * heave); a('spine', 0.12 * dip - 0.12 * up + 0.2 * heave); a('head', 0.2 * dip - 0.35 * up + 0.1 * heave);
    a('thighL', -0.55 * dip - 0.6 * step); a('shinL', 0.9 * dip + 0.35 * step); a('footL', -0.35 * dip); a('thighR', -0.5 * dip + 0.25 * step); a('shinR', 0.85 * dip + 0.3 * step); a('footR', -0.3 * dip + 0.3 * step);
    return { lean: 0.12 * dip - 0.08 * up + 0.3 * heave, drop: 0.13 * dip + 0.05 * step, fwd: 0.16 * step };
  },
  spin(a, m) { // twirl the apple on a raised fingertip, a little showman's sway, then a sidearm flick (release 0.78)
    const show = ss(0, 0.25, m) * (1 - ss(0.62, 0.72, m)), flick = ss(0.68, 0.8, m) * (1 - ss(0.95, 1.4, m)), sway = Math.sin(m * 9) * show;
    a('uarmR', -1.2 * show - 0.4 * flick, -0.6 * flick, -0.3 * show - 1.0 * flick); a('farmR', -1.9 * show + 0.2 * flick); a('handR', -0.3 * show);
    a('chest', 0.02 * sway, -0.5 * show + 0.7 * flick + 0.05 * sway); a('head', -0.15 * show, 0.2 * show - 0.2 * flick); a('uarmL', -0.3 * show, 0, 0.4 * show + 0.3 * flick); a('farmL', -0.9 * show);
    a('thighL', -0.25 * flick); a('shinL', 0.2 * flick); a('thighR', 0.08 * sway); a('shinR', 0.15 * show);
    return { lean: 0.15 * flick, drop: 0.03 * flick, fwd: 0.05 * flick };
  },
  gravity(a, m) { // a hand raised to the sky (the apple climbs above the foe), rise on the toes, then the palm slams down (0.72)
    const raise = ss(0, 0.4, m) * (1 - ss(0.6, 0.72, m)), slam = ss(0.6, 0.72, m) * (1 - ss(1.0, 1.5, m));
    a('uarmR', -3.0 * raise - 1.0 * slam, 0, -0.15 * raise); a('farmR', -0.2 * raise - 0.2 * slam); a('handR', -0.5 * raise + 0.9 * slam);
    a('uarmL', -0.4 * raise + 0.2 * slam, 0, 0.55 * raise + 0.5 * slam); a('farmL', -0.5 * raise);
    a('chest', -0.18 * raise + 0.35 * slam); a('head', -0.45 * raise + 0.25 * slam); a('spine', -0.08 * raise + 0.15 * slam);
    a('footL', 0.35 * raise - 0.3 * slam); a('footR', 0.35 * raise - 0.3 * slam); a('thighL', -0.55 * slam); a('shinL', 0.95 * slam); a('thighR', -0.35 * slam); a('shinR', 0.8 * slam);
    return { lean: -0.04 * raise + 0.2 * slam, drop: -0.025 * raise + 0.12 * slam, fwd: 0.06 * slam };
  },
  timestop(a, m) { // palm thrust out, feet set wide: time freezes (hold), then a click of the fingers lets it go (0.95)
    const out = ss(0, 0.3, m) * (1 - ss(1.25, 1.75, m)), snap = ss(0.88, 0.98, m) * (1 - ss(1.05, 1.4, m));
    a('uarmL', -1.45 * out, 0.15 * out, 0.15 * out); a('farmL', -0.12 * out); a('handL', 0.85 * out);
    a('uarmR', -0.6 * out - 0.5 * snap, 0, -0.4 * out); a('farmR', -1.6 * out - 0.3 * snap); a('handR', 0.3 * snap);
    a('chest', -0.05 * out, 0.3 * out); a('head', -0.05 * out, -0.2 * out); a('thighL', -0.3 * out, 0, -0.18 * out); a('thighR', 0.15 * out, 0, 0.18 * out); a('shinL', 0.35 * out); a('shinR', 0.25 * out);
    return { lean: 0.06 * out, drop: 0.06 * out, fwd: 0.03 * out };
  },
  grab(a, m) { const r = ss(0, 0.22, m) * (1 - ss(0.3, 0.7, m)), back = ss(0.3, 0.5, m) * (1 - ss(0.65, 0.9, m)); a('uarmR', -1.7 * r - 0.7 * back, 0, -0.2 * r); a('farmR', -0.15 * r - 1.6 * back); a('handR', 0.4 * r); a('chest', 0.08 * r, -0.2 * r + 0.15 * back); a('thighL', -0.2 * r); a('shinL', 0.2 * r); return { lean: 0.12 * r, drop: 0.03 * r, fwd: 0.06 * r }; },
  cast(a, m) { // rise, left palm up under the apple, the right hand traces a sigil, settle
    const rise = ss(0, 0.35, m) * (1 - ss(1.3, 1.7, m)), tr = ss(0.25, 0.5, m) * (1 - ss(1.05, 1.4, m)), g = m * 7.5;
    a('uarmL', -1.15 * rise, 0, 0.3 * rise); a('farmL', -0.6 * rise); a('handL', 0.55 * rise);
    a('uarmR', (-1.05 + Math.sin(g) * 0.25) * tr, Math.cos(g) * 0.2 * tr, (-0.45 + Math.cos(g) * 0.22) * tr); a('farmR', -0.65 * tr); a('handR', (0.3 + Math.sin(g * 1.3) * 0.2) * tr);
    a('chest', -0.14 * rise, 0.16 * rise); a('head', -0.2 * rise, 0.1 * rise); a('thighL', -0.3 * rise); a('shinL', 0.55 * rise); a('thighR', 0.12 * rise); a('shinR', 0.35 * rise); a('footL', 0.3 * rise); a('footR', 0.3 * rise);
    return { lean: -0.06 * rise, lift: 0.12 * rise };
  },
  eat(a, m) { const k = ss(0, 0.35, m) * (1 - ss(1.55, 2.0, m)), bite = ss(0.45, 0.6, m) * (1 - ss(0.7, 0.95, m)); a('uarmR', -0.95 * k, 0, -0.2 * k); a('farmR', -1.8 * k); a('head', 0.12 * k + 0.12 * bite, -0.1 * k); a('chest', 0.05 * k + 0.06 * bite); a('uarmL', -0.2 * k, 0, 0.15 * k); a('farmL', -0.5 * k); return { lean: 0.04 * bite, lift: 0 }; },
  dodge(a, m, o) { const out = ss(0, 0.14, m) * (1 - ss(0.45, 0.9, m)); const d = o.dir || 1; a('chest', 0, 0, d * 0.25 * out); a('spine', -0.1 * out, 0, d * 0.15 * out); a('head', 0.1 * out, -d * 0.2 * out, -d * 0.2 * out); a('uarmL', -0.5 * out, 0, (0.6 + d * 0.3) * out); a('uarmR', -0.5 * out, 0, -(0.6 - d * 0.3) * out); a('farmL', -0.8 * out); a('farmR', -0.8 * out);
    a('thighL', -0.7 * out); a('thighR', -0.6 * out); a('shinL', 1.2 * out); a('shinR', 1.1 * out); return { lean: 0, lift: 0.06 * out, side: d * 0.62 * (ss(0, 0.16, m) - ss(0.42, 0.95, m)), roll: -d * 0.32 * (ss(0, 0.1, m) - ss(0.18, 0.7, m)) }; },
};
const ACT_DUR = { throw: 1.45, cast: 1.7, eat: 2.1, dodge: 1.0, hurl: 1.6, spin: 1.45, gravity: 1.5, timestop: 1.8, grab: 0.9 };
const ACT_IMPACT = { throw: 0.6, hurl: 0.85, spin: 0.78, gravity: 0.72, timestop: 0.95, grab: 0.3 };
const ATTACKS = ['throw', 'hurl', 'spin', 'gravity', 'timestop', 'grab'];
const IDLES = ['float', 'chill', 'think', 'ponder', 'invent', 'write', 'heroic', 'ready'];
export function createProfessor() {
  const root = new THREE.Group(); root.name = 'professor';
  const body = new THREE.Group(); body.name = 'hero'; root.add(body);
  const L = new IsaacRig(); const sc = HEIGHT / L.P.crown; L.root.scale.setScalar(sc); body.add(L.root); // his own low-poly body on the Limbo rig
  const B = L.bones; const anim = new LimboAnim(L, { sway: 0.6 }); const HIP_H = L.dims.off.hips[1] * sc; // grounded crouch depth unit
  const jabot = laceJabot(L, sc);
  const head = new THREE.Group(); B.head.add(head); head.position.set(0, 0.12, 0.03); const jaw = new THREE.Group(); head.add(jaw); jaw.position.set(0, -0.06, 0.06);
  const headTop = new THREE.Group(); B.head.add(headTop); headTop.position.set(0, 0.22, 0.01);
  const torso = B.chest;
  const hands = [new THREE.Group(), new THREE.Group()]; B.handL.add(hands[0]); B.handR.add(hands[1]); hands[0].position.set(0, -0.08, 0.01); hands[1].position.set(0, -0.08, 0.01);
  const arms = [{ sh: B.uarmR, el: B.farmR, wr: B.handR, hand: B.handR, s: -1 }, { sh: B.uarmL, el: B.farmL, wr: B.handL, hand: B.handL, s: 1 }];
  const legs = [{ hip: B.thighR, kn: B.shinR, an: B.footR, s: -1 }, { hip: B.thighL, kn: B.shinL, an: B.footL, s: 1 }];
  const ctrl = new THREE.Group(); ctrl.name = 'apple-orbit'; root.add(ctrl); const ghost = ctrl;
  const apple = makeApple(); ctrl.add(apple); const extras = [];
  const shim = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: runeRingTex(), color: new THREE.Color(0x9fe8ff).multiplyScalar(1.4), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
  shim.rotation.x = -Math.PI / 2; shim.position.y = 0.02; shim.castShadow = false; root.add(shim);
  const ND = 36; const dp = new Float32Array(ND * 3); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xe8dcc0, size: 0.03, transparent: true, opacity: 0.7, depthWrite: false })); dust.frustumCulled = false; root.add(dust);
  const dseed = Array.from({ length: ND }, () => [Math.random() * TAU, Math.random(), 0.6 + Math.random() * 0.8]);
  // props (live in the floating body's frame)
  const PM = propMats(); const kit = gadgets(PM); kit.g.position.set(0, 1.18, 0.34); body.add(kit.g);
  const nb = notebook(PM); nb.g.position.set(0.02, 1.12, 0.36); nb.g.rotation.set(-0.85, 0, 0); body.add(nb.g); hands[1].add(nb.quill); nb.quill.position.set(0, -0.02, 0.03); nb.quill.rotation.set(0.6, 0, 0.3);
  const NI = 14; const ip = new Float32Array(NI * 3); const ig = new THREE.BufferGeometry(); ig.setAttribute('position', new THREE.BufferAttribute(ip, 3));
  const ink = new THREE.Points(ig, new THREE.PointsMaterial({ color: 0x3a3060, size: 0.018, transparent: true, opacity: 0.9, depthWrite: false })); ink.frustumCulled = false; body.add(ink);
  const bang = bangMark(); bang.visible = false; root.add(bang);

  const sp = (v, w = 7, z = 0.5) => new Spring(v, w, z);
  const st = { t: Math.random() * 5, mode: 'idle', modeT: 9, talk: 0, look: new THREE.Vector2(), expr: 'smug', shown: '', hold: 0, blink: 0, orbit: 0, orbitSpd: 1.3, dead: 0, count: 1, bitten: 0,
    lift: sp(FLOAT, 5, 0.45), kx: sp(0, 6, 0.5), kz: sp(0, 6, 0.5), spin: sp(0, 6, 0.6), tilt: sp(0, 7, 0.4), jolt: sp(0, 14, 0.35),
    idleMode: 'battle', idle: 'float', idleT: 0, nextIdle: 8, lock: null, w: Object.fromEntries([...IDLES, 'sleep'].map((k) => [k, k === 'float' ? 1 : 0])), appleVis: 1, twitch: 0, onDone: null, done: null, actOut: null, actOpts: {},
    walkK: 0, walkPh: 0, walkSpd: 0, faceRy: null, squash: sp(0, 9, 0.4), appleOut: 0,
    ws: sp(0, 2.2, 0.9), wsT: 2, gx: sp(0, 6, 0.85), gy: sp(0, 6, 0.85), glanceT: 3, glance: 0, leanX: sp(0, 6, 0.7), leanZ: sp(0, 6, 0.7), hairX: sp(0, 9, 0.32), hairZ: sp(0, 9, 0.32), coatX: sp(0.12, 6, 0.3), coatZ: sp(0, 6, 0.3), jabX: sp(0, 11, 0.3), jabZ: sp(0, 11, 0.3),
    ikL: sp(0, 9, 1), ikR: sp(0, 9, 1), reachT: 9, tgR: new THREE.Vector3(), tgL: new THREE.Vector3(), prev: new THREE.Vector3(), vel: new THREE.Vector3() };
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), inv = new THREE.Matrix4();
  const localOf = (obj, out) => { obj.getWorldPosition(out); root.updateMatrixWorld(true); return out.applyMatrix4(inv.copy(root.matrixWorld).invert()); };
  const EXPR = new Set(Object.keys(EXPR_MAP));
  const ease = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  // ------------------------------------------------ poses (joint offsets, scaled by their blend weight k)
  const POSE = {
    float(a, t) { // (the old key) standing idle: weight on the right leg, the left knee relaxed, a hand at the coat
      a('thighL', -0.08, 0, -0.06); a('shinL', 0.16); a('footL', -0.06); a('thighR', 0.03, 0, 0.04); a('shinR', 0.02); a('hips', 0, 0.06, -0.04); a('chest', -0.03, -0.05, 0.03); a('head', -0.04, 0.08, 0.02);
      a('uarmR', 0.05, 0, -0.08); a('farmR', -0.5); a('uarmL', -0.12, 0, 0.12); a('farmL', -0.35); },
    chill(a, t) { a('uarmL', -2.65, 0, 0.55); a('uarmR', -2.65, 0, -0.55); a('farmL', -1.95); a('farmR', -1.95); a('head', -0.12, Math.sin(t * 0.4) * 0.15, 0.06); a('thighL', -0.06, 0, -0.1); a('thighR', 0.04, 0, 0.12); a('shinL', 0.1); a('footL', -0.05); a('hips', 0, 0, -0.05); a('chest', 0.06); },
    think(a, t) { a('uarmR', -0.5, 0, -1.2); a('farmR', -2.1); a('handR', -0.4); a('head', 0.15, -0.15, -0.08); a('uarmL', -0.3, 0, 0.35); a('farmL', -1.4); a('thighL', -0.06, 0, -0.05); a('shinL', 0.14); a('footL', -0.05); },
    ponder(a, t) { a('uarmR', -1.15, 0, -0.35); a('farmR', -2.0 + Math.sin(t * 5) * 0.08); a('handR', -0.3); a('uarmL', 0.35, 0, 0.1); a('farmL', -1.2); a('head', 0.12 + Math.sin(t * 0.7) * 0.08, Math.sin(t * 0.9) * 0.55, Math.sin(t * 0.6) * 0.08); a('thighL', -0.04); a('shinL', 0.08); },
    invent(a, t) { a('uarmL', -0.95 + Math.sin(t * 3) * 0.06, 0, 0.25); a('uarmR', -0.95 + Math.sin(t * 3.4 + 1) * 0.06, 0, -0.25); a('farmL', -0.95); a('farmR', -1.0); a('handL', 0.3); a('handR', 0.3); a('head', 0.32); a('thighL', -0.05); a('shinL', 0.1); },
    write(a, t) { a('uarmL', -0.75, 0, 0.3); a('farmL', -1.2); a('handL', 0.4); a('uarmR', -0.85 + Math.sin(t * 9) * 0.03, 0, -0.15); a('farmR', -1.05 + Math.sin(t * 13) * 0.05); a('handR', 0.5 + Math.sin(t * 11) * 0.1); a('head', 0.4, -0.05); a('chest', 0.06); a('thighL', -0.06); a('shinL', 0.12); a('footL', -0.06); },
    heroic(a, t) { // a planted hero's stance: feet wide, right hand on the hip, chin up into the wind, left palm open under the apple
      a('thighL', -0.04, 0.1, -0.2); a('thighR', 0.02, -0.1, 0.18); a('shinL', 0.08); a('shinR', 0.04); a('footL', -0.03, 0, 0.12); a('footR', 0, 0, -0.12); a('hips', 0, 0.05, 0);
      a('chest', -0.1, -0.08, 0); a('neck', -0.06); a('head', -0.12, 0.28 + Math.sin(t * 0.3) * 0.05, 0.03);
      a('uarmR', 0.25, 0, -0.75); a('farmR', -1.7); a('handR', 0.5); a('uarmL', -0.55, 0.1, 0.35); a('farmL', -0.9); a('handL', 0.4); },
    ready(a, t) { // BATTLE STANCE, a loose CONTRAPPOSTO: weight sunk on the back (right) leg, the left foot forward and light with
      // the knee soft, the free hip dropped and the shoulders countering it; the left hand CONDUCTS the orbiting apples (palm
      // up, a slow stirring figure that beckons them round), the right hand hangs open off the hip, fingers spread to feel
      // their pull; the chest breathes, the whole frame sways a little over the planted foot, the head cocked at the foe
      const br = Math.sin(t * 1.7), c = Math.sin(t * 1.15), c2 = Math.cos(t * 0.85), sw = Math.sin(t * 0.55), beck = Math.max(0, Math.sin(t * 0.42)) ** 6; // breath, the conducting figure, the sway, a beckon now and then
      a('thighL', -0.27, 0.16, -0.08); a('shinL', 0.36 + sw * 0.04); a('footL', -0.12, 0, 0.1); a('thighR', 0.12, -0.12, 0.13); a('shinR', 0.1); a('footR', -0.02, 0, -0.1);
      a('hips', 0.03, 0.24 + sw * 0.04, -0.075 + sw * 0.015); a('spine', 0.02, -0.08, 0.04); a('chest', 0.04 + br * 0.022, -0.17 + sw * 0.03, 0.065 - sw * 0.01);
      a('neck', -0.04, 0.02, -0.03); a('head', -0.05 + br * 0.01, -0.02, -0.07 + sw * 0.02);
      a('uarmL', -0.6 + c * 0.1 - beck * 0.25, 0.28 + c2 * 0.12, 0.34 + c2 * 0.06); a('farmL', -1.08 + c2 * 0.16 + beck * 0.5); a('handL', 0.4 + c * 0.16 - beck * 0.5, 0.42, 0.1 * c2);
      a('uarmR', 0.08 + br * 0.02, -0.06, -0.27 - sw * 0.02); a('farmR', -0.6 + sw * 0.05); a('handR', 0.22, 0.25, -0.38); },
    sleep(a, t) { a('uarmL', -2.7, 0, 0.6); a('uarmR', -2.7, 0, -0.6); a('farmL', -2.0); a('farmR', -2.0); a('chest', Math.sin(t * 1.1) * 0.04); a('head', 0.25 + Math.sin(t * 1.1) * 0.02, 0.35, 0.1); a('thighL', -0.7); a('shinL', 1.3); a('thighR', -0.08, 0, 0.12); a('shinR', 0.05); a('footR', 0.3); },
  };
  // body offsets per pose: [lift (m), rotX (recline), posZ, posX]
  const BODY = { ready: [0, 0, 0, 0], heroic: [0, 0, 0, 0], float: [0, 0, 0, 0], chill: [0, -0.06, 0, 0], think: [0, 0, 0, 0], ponder: [0, 0, 0, 0], invent: [0, 0, 0, 0], write: [0, 0.04, 0, 0], sleep: [0.08, -1.42, 0.0, 0] }; // grounded
  const bonkPose = (a, m) => { // ~2.5 s from lying asleep: jolt -> sit up rubbing head -> look up -> EUREKA finger up -> rise into the float
    const sit = ease((m - 0.12) / 0.5), rub = m > 0.25 && m < 1.0 ? 1 : 0, look = ease((m - 0.9) / 0.3) * (1 - ease((m - 2.0) / 0.4)), eur = ease((m - 1.35) / 0.25) * (1 - ease((m - 2.15) / 0.3));
    a('uarmR', -2.3 * rub - 2.6 * eur, 0, -0.5 * rub); a('farmR', (-1.7 + Math.sin(m * 22) * 0.25) * rub - 0.2 * eur); a('handR', 0.4 * rub - 0.5 * eur);
    a('uarmL', -0.4 * sit * (1 - eur) + 0.3 * eur, 0, 0.5 * sit); a('farmL', -0.6 * sit);
    a('head', 0.3 * rub - 0.55 * look - 0.25 * eur, 0, 0); a('chest', 0.25 * sit * (1 - look) - 0.15 * eur);
    const legs = 1 - ease((m - 1.9) / 0.5); a('thighL', -1.3 * sit * legs); a('thighR', -1.2 * sit * legs); a('shinL', 1.6 * sit * legs); a('shinR', 1.5 * sit * legs);
    return { lift: 0.08 + (FLOAT - 0.08) * ease((m - 1.95) / 0.5), rotX: -1.42 * (1 - sit) * (1 - ease((m - 1.9) / 0.4)) };
  };
  anim.extra = (add, t, A) => {
    const md = st.mode, m = st.modeT;
    // the walk cycle (locomote): legs swing and plant, the swing knee folds, arms counter-swing, hips roll, a heel-strike bob
    const wk = st.walkK; if (wk > 0.003) { const ph = st.walkPh, sL = Math.sin(ph), cL = Math.cos(ph), sw = (c) => Math.pow(Math.max(0, c), 1.3); const kk = wk * (1 - (st.w.sleep || 0));
      add('thighL', -0.5 * sL * kk); add('thighR', 0.5 * sL * kk); add('shinL', (0.08 + 0.95 * sw(cL)) * kk); add('shinR', (0.08 + 0.95 * sw(-cL)) * kk);
      add('footL', (-0.28 * sw(cL) + 0.22 * sL) * kk); add('footR', (-0.28 * sw(-cL) - 0.22 * sL) * kk);
      if (!ATTACKS.includes(md)) { add('uarmL', 0.42 * sL * kk, 0, 0.04 * kk); add('uarmR', -0.42 * sL * kk, 0, -0.04 * kk); add('farmL', -0.25 * kk); add('farmR', -0.25 * kk); }
      add('chest', 0.06 * kk, 0.14 * sL * kk); add('hips', 0, -0.12 * sL * kk, 0.04 * sL * kk); add('head', -0.04 * kk, -0.08 * sL * kk); }

    for (const k in st.w) { const w = st.w[k]; if (w > 0.002) POSE[k]((j, x = 0, y = 0, z = 0) => add(j, x * w, y * w, z * w), t); }
    if (md === 'bonk') bonkPose(add, m);
    st.actOut = ACT[md] && m < ACT_DUR[md] ? ACT[md](add, m, st.actOpts) : null;
    // grounded: a hip drop (crouch / stride / impact) bends both knees and keeps the feet planted
    const dropK = Math.max(0, (st.actOut?.drop || 0) + st.squash.value * 0.08 + (st.walkK * (Math.abs(Math.cos(st.walkPh)) * 0.025)));
    st.dropK = dropK; if (dropK > 0.002) { const th = Math.sqrt(2 * Math.min(0.4, dropK)) * 0.9; for (const sd of ['L', 'R']) { add('thigh' + sd, -th); add('shin' + sd, th * 2); add('foot' + sd, -th); } }
    if (A) A.fwd = (A.fwd || 0) + (st.actOut?.fwd || 0);
    // breathing (chest and shoulders), slow weight shifts, legs trailing them
    const br = Math.sin(t * 1.05), wsv = st.ws.value; add('chest', br * 0.022); add('uarmL', 0, 0, br * 0.018); add('uarmR', 0, 0, -br * 0.018); add('neck', -br * 0.01);
    add('hips', 0, wsv * 0.05, wsv * 0.05); add('spine', 0, -wsv * 0.03, -wsv * 0.04); add('thighL', wsv * 0.08); add('thighR', -wsv * 0.08); add('shinL', Math.max(0, wsv) * 0.12); add('shinR', Math.max(0, -wsv) * 0.12);
    if (st.twitch > 0) { add('handL', Math.sin(st.twitch * 40) * 0.3 * st.twitch); add('footR', Math.sin(st.twitch * 30) * 0.4 * st.twitch); }
    add('head', st.gy.value * -0.25, st.gx.value * 0.45, 0); add('neck', st.gy.value * -0.08, st.gx.value * 0.12, 0); // the head follows the eyes
  };
  // ------------------------------------------------ motion layer: joint springs, two-bone hand IK, secondary motion
  const js = {}; for (const j in JOINTS) js[j] = { x: new THREE.Vector3(), v: new THREE.Vector3(), init: false };
  const filterPose = (dt, boost) => { const n = Math.ceil(dt * 30 * boost / 0.4); const h = dt / n; for (const j in JOINTS) { const b = B[j]; if (!b) continue; const S = js[j], tg = b.rotation; if (!S.init) { S.x.set(tg.x, tg.y, tg.z); S.init = true; } const w = JOINTS[j] * boost;
    for (let i = 0; i < n; i++) for (const ax of ['x', 'y', 'z']) { S.v[ax] += (w * w * (tg[ax] - S.x[ax]) - 2 * w * S.v[ax]) * h; S.x[ax] += S.v[ax] * h; } b.rotation.set(S.x.x, S.x.y, S.x.z); } };
  const V3X = new THREE.Vector3(1, 0, 0), IM = new THREE.Matrix4(), IQ = new THREE.Quaternion(), IQ2 = new THREE.Quaternion();
  const armLen = (sd) => { const u = L.restOf('uarm' + sd), f = L.restOf('farm' + sd), h = L.restOf('hand' + sd); return [u.distanceTo(f), f.distanceTo(h) + 0.075]; }; const LEN = { L: armLen('L'), R: armLen('R') };
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  function ik(sd, target, w) { // analytic two-bone IK in the chest frame: the palm reaches `target` (world), elbow tucked back and out
    if (w < 0.01) return; const ua = B['uarm' + sd], fa = B['farm' + sd]; const [L1, L2] = LEN[sd]; B.chest.updateMatrixWorld(true);
    const t = target.clone().applyMatrix4(IM.copy(B.chest.matrixWorld).invert()).sub(ua.position); const D = clampN(t.length(), Math.abs(L1 - L2) + 1e-3, (L1 + L2) * 0.995); const dh = t.normalize();
    const pole = new THREE.Vector3(sd === 'L' ? 0.45 : -0.45, -0.35, -1).normalize(); const n = new THREE.Vector3().crossVectors(dh, pole); if (n.lengthSq() < 1e-6) n.set(1, 0, 0); n.normalize();
    const a1 = Math.acos(clampN((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)); let u = dh.clone().applyAxisAngle(n, a1); const u2 = dh.clone().applyAxisAngle(n, -a1); if (u2.dot(pole) > u.dot(pole)) u = u2;
    const hx = n.clone(), yc = u.clone().negate(), zc = new THREE.Vector3().crossVectors(hx, yc); if (zc.dot(pole) > 0) { hx.negate(); zc.negate(); }
    IM.makeBasis(hx, yc, zc); IQ.setFromRotationMatrix(IM); ua.quaternion.slerp(IQ, w);
    const f = dh.clone().multiplyScalar(D).sub(u.clone().multiplyScalar(L1)).normalize(); IQ2.setFromAxisAngle(V3X, Math.atan2(-f.dot(zc), f.dot(u))); fa.quaternion.slerp(IQ2, w);
  }
  const W = new THREE.Vector3(), W2 = new THREE.Vector3();
  function motion(dt, t) {
    const md = st.mode, m = st.modeT; const fast = (md === 'throw' && m > 0.28 && m < 0.7) || (md === 'dodge' && m < 0.3) || md === 'hurt' ? 1.7 : 1;
    filterPose(dt, fast); root.updateMatrixWorld(true);
    // IK targets: chin (think / ponder), mouth (eat), the casting palm under the apple, an idle touch of the orbiting apple
    let wl = 0, wr = 0; const tR = W.set(0, 0, 0), tL = W2.set(0, 0, 0);
    if (st.w.think > 0.05 || st.w.ponder > 0.05) { jaw.localToWorld(tR.set(0.01, -0.05 + Math.sin(t * 5) * 0.004 * st.w.ponder, 0.07)); wr = Math.max(st.w.think * 0.9, st.w.ponder * 0.55); }
    if (md === 'eat' && m < ACT_DUR.eat) { jaw.localToWorld(tR.set(0.02, -0.01, 0.13 - ss(0.45, 0.6, m) * 0.05 + ss(0.7, 0.95, m) * 0.05)); wr = ss(0.05, 0.4, m) * (1 - ss(1.5, 1.95, m)); }
    if (md === 'cast' && m < ACT_DUR.cast) { B.chest.localToWorld(tL.set(0.1, 0.14, 0.36)); wl = ss(0.05, 0.35, m) * (1 - ss(1.3, 1.7, m)) * 0.85; }
    st.reachT -= dt; if (md === 'idle' && st.idleMode === 'battle' && st.reachT < 0) { st.reachT = 9 + Math.random() * 6; st.reach = 1.4; }
    if (st.reach > 0) { st.reach -= dt; const k = Math.sin(Math.max(0, st.reach / 1.4) * Math.PI); if (md === 'idle') { apple.getWorldPosition(tR).add(new THREE.Vector3(0, -0.05, 0)); wr = Math.max(wr, k * 0.6); } }
    if (wr > 0.01) st.tgR.copy(tR); if (wl > 0.01) st.tgL.copy(tL); // keep the last target while the weight eases out
    st.ikR.target = wr; st.ikL.target = wl; st.ikR.update(dt); st.ikL.update(dt); if (st.ikR.value > 0.01) ik('R', st.tgR, clampN(st.ikR.value, 0, 1)); if (st.ikL.value > 0.01) ik('L', st.tgL, clampN(st.ikL.value, 0, 1));
    // eyes lead, the head follows: glances at the apple now and then, saccades from the face rig
    st.glanceT -= dt; if (st.glanceT < 0) { st.glance = st.glance ? 0 : 1; st.glanceT = st.glance ? 0.5 + Math.random() * 0.6 : 2.5 + Math.random() * 4; }
    let lx = st.look.x, ly = st.look.y;
    if (st.track && md !== 'die' && st.w.sleep < 0.5) { const hd = localOf(head, W2.set(0, 0, 0)); const tg = W.copy(st.track).applyMatrix4(inv.copy(root.matrixWorld).invert()).sub(hd); const yaw = Math.atan2(tg.x, tg.z), pit = Math.atan2(tg.y, Math.hypot(tg.x, tg.z)); lx = clampN(yaw / 1.4, -0.62, 0.62) + st.look.x * 0.2; ly = clampN(pit / 0.4 + st.look.y * 0.2, -0.6, 0.8); } // eyes and head on the foe
    if (st.glance && md === 'idle' && st.w.sleep < 0.5) { const ap = localOf(apple, W.set(0, 0, 0)); const hd = localOf(head, new THREE.Vector3()); lx = clampN((ap.x - hd.x) * 1.4, -1, 1); ly = clampN(-(ap.y - hd.y) * 1.6, -0.6, 0.8); }
    if (md === 'cast' || md === 'eat') { lx *= 0.3; ly = md === 'eat' ? 0.4 : 0.25; } st.gx.target = lx; st.gy.target = ly; st.gx.update(dt); st.gy.update(dt);
    L.gg.look[0] = clampN(lx * 2.2, -2.2, 2.2); L.gg.look[1] = clampN(ly * 1.6, -1, 2);
    // weight shifts every few seconds
    st.wsT -= dt; if (st.wsT < 0) { st.wsT = 2.5 + Math.random() * 3.5; st.ws.target = (Math.random() * 2 - 1) * (st.w.sleep > 0.5 ? 0.2 : 1); } st.ws.update(dt);
    // secondary: hair, coat tails and jabot lag behind the head and the body, flutter in the wind
    const v = st.vel, hv = js.head.v, cv = js.chest.v, wind = Math.sin(t * 2.3) * 0.5 + Math.sin(t * 3.7 + 1) * 0.3;
    st.hairX.target = clampN(-hv.x * 0.07 - cv.x * 0.04 + v.y * 0.12 + v.z * 0.1 + wind * 0.03, -0.35, 0.35); st.hairZ.target = clampN(-hv.z * 0.07 - hv.y * 0.03 + v.x * 0.14 + wind * 0.02, -0.3, 0.3);
    st.coatX.target = 0.12 + Math.sin(t * 1.3) * 0.05 + clampN(v.y * 0.25 + v.z * 0.35 + Math.abs(v.x) * 0.15, -0.2, 0.7) + (md === 'cast' && m < 1.5 ? 0.3 : 0) - (st.dead ? 0.1 : 0); st.coatZ.target = Math.sin(t * 0.9) * 0.04 + clampN(v.x * 0.35, -0.4, 0.4);
    st.jabX.target = clampN(-v.z * 0.4 + v.y * 0.3 - cv.x * 0.08 + wind * 0.05, -0.6, 0.5); st.jabZ.target = clampN(v.x * 0.4 - cv.z * 0.05, -0.4, 0.4);
    for (const k of ['hairX', 'hairZ', 'coatX', 'coatZ', 'jabX', 'jabZ']) st[k].update(dt);
    if (B.hair) B.hair.rotation.set(st.hairX.value, 0, st.hairZ.value); if (B.coat) B.coat.rotation.set(st.coatX.value, 0, st.coatZ.value); jabot.rotation.set(st.jabX.value, 0, st.jabZ.value);
  }
  // ------------------------------------------------ artifact slots: objects worn or used by Newton (sizes in metres at hero scale)
  const SLOT = { head: ['head', [0, 0.2, 0]], neck: ['neck', [0, 0.02, 0.06]], back: ['chest', [0, 0.06, -0.16]], belt: ['hips', [0.13, 0.0, 0.08]], leftHand: ['handL', [0, -0.08, 0.02]], rightHand: ['handR', [0, -0.08, 0.02]], feet: [['footL', 'footR'], [0, -0.03, 0.04]], coat: ['chest', [0, 0.06, 0.13]], orbit: [null, [0, 0, 0]] };
  const anchors = new Map(); const orbitAnchor = new THREE.Group(); orbitAnchor.name = 'orbitSlot'; root.add(orbitAnchor); const orbitList = [];
  const anchor = (bone, off) => { const k = bone + ':' + off.join(); if (anchors.has(k)) return anchors.get(k); const a = new THREE.Group(); a.scale.setScalar(1 / sc); a.position.set(off[0] / sc, off[1] / sc, off[2] / sc); B[bone].add(a); anchors.set(k, a); return a; };
  const pickIdle = () => { const pool = ['chill', 'ponder', 'invent', 'write', 'think'].filter((k) => k !== st.idle); st.idle = pool[Math.floor(Math.random() * pool.length)]; st.idleT = 0; st.nextIdle = 6 + Math.random() * 4; };

  const api = {
    root, head, jaw, ctrl, arms, legs, torso, body, ghost, impactTime: ACT_IMPACT.throw, actImpact: ACT_IMPACT, actDur: ACT_DUR,
    get mode() { return st.mode; }, get modeT() { return st.modeT; },
    handWorld(i = 1, out = new THREE.Vector3()) { root.updateMatrixWorld(true); return hands[i].getWorldPosition(out); },
    headWorld(out = new THREE.Vector3()) { root.updateMatrixWorld(true); return head.getWorldPosition(out); },
    headTopWorld(out = new THREE.Vector3()) { root.updateMatrixWorld(true); return headTop.getWorldPosition(out); },
    appleWorld(out = new THREE.Vector3()) { root.updateMatrixWorld(true); return apple.getWorldPosition(out); },
    /** world position of a rig bone (hips, spine, chest, neck, head, uarmL/R, farmL/R, handL/R, thighL/R, shinL/R, footL/R, hair, coat) */
    boneWorld(name, out = new THREE.Vector3()) { root.updateMatrixWorld(true); return (B[name] || root).getWorldPosition(out); },
    /** wear / hold an object: slot = head | neck | back | belt | leftHand | rightHand | feet (both; a clone goes on the right foot) | orbit | coat. Units are metres at hero scale. */
    attach(slot, obj) { const S = SLOT[slot]; if (!S || !obj) return obj; if (slot === 'orbit') { orbitAnchor.add(obj); orbitList.push(obj); return obj; }
      if (slot === 'feet') { anchor('footL', [S[1][0], S[1][1], S[1][2]]).add(obj); const c = obj.clone(); c.userData.slotTwin = true; obj.userData.slotTwinOf = c; anchor('footR', S[1]).add(c); return obj; }
      anchor(S[0], S[1]).add(obj); return obj; },
    detach(slot, obj) { if (!obj) return; if (slot === 'orbit') { const i = orbitList.indexOf(obj); if (i >= 0) orbitList.splice(i, 1); } obj.userData.slotTwinOf?.removeFromParent(); obj.removeFromParent(); },
    setExpr(e) { st.expr = EXPR.has(e) ? e : 'smug'; st.hold = 0; },
    talk(sec = 1.2) { st.talk = Math.max(st.talk, sec); L.talk(sec); },
    lookAt(x, y) { st.look.set(x, y); },
    /** keep the eyes and head on a world point (the foe he is facing), or null; lookAt() then only nudges it */
    track(p) { if (!p) st.track = null; else (st.track ||= new THREE.Vector3()).copy(p); },
    /** 'battle' (float, think on demand) | 'menu' (cycles chill/ponder/invent/write/think) | 'still' (float only) | or a pose name to hold */
    setIdleMode(mode) { if (IDLES.includes(mode)) { st.idleMode = 'lock'; st.lock = mode; st.idle = mode; } else { st.idleMode = mode; st.lock = null; st.idle = 'float'; if (mode === 'menu') { st.nextIdle = 2 + Math.random() * 2; st.idleT = 0; } } },
    /** throw (opts.count splits the apple) | attack | cast | think | eat | hurt | cheer | die | sleep (looped) | bonk (returns a Promise; opts.onDone) */
    act(mode, opts = {}) {
      if (mode === 'attack') mode = 'throw';
      if (mode === 'sleep') { st.mode = 'sleep'; st.modeT = 0; st.dead = 0; L.setExpression('sleepy'); st.shown = 'sleep'; if (opts.instant !== false) { for (const k in st.w) st.w[k] = k === 'sleep' ? 1 : 0; st.lift.value = st.lift.target = BODY.sleep[0]; st.appleVis = 0; } return undefined; }
      st.mode = mode; st.modeT = 0; st.actOpts = opts;
      if (mode === 'dodge') { st.actOpts = { dir: opts.dir ?? (Math.random() < 0.5 ? -1 : 1) }; st.expr = 'shock'; st.hold = 0.7; return 0.16; }
      if (mode === 'bonk') { st.jolt.kick(14); st.onDone = opts.onDone || null; L.setExpression('surprised'); st.shown = 'bonk'; return new Promise((res) => { st.done = res; }); }
      if (mode === 'throw') { st.count = Math.max(1, opts.count | 0 || 1); st.expr = 'smug'; st.hold = 1; st.appleOut = opts.object ? 1 : 0; return ACT_IMPACT.throw; }
      if (ATTACKS.includes(mode)) { st.expr = mode === 'timestop' || mode === 'gravity' ? 'annoyed' : 'smug'; st.hold = ACT_DUR[mode]; st.appleOut = opts.object ? 1 : 0; if (mode === 'gravity' || mode === 'timestop') L.setExpression('angry', 0.4); return ACT_IMPACT[mode]; }
      if (mode === 'cast') { L.setExpression('surprised', 0.4); st.hold = 0; }
      if (mode === 'think') { st.expr = 'think'; st.hold = 2.2; }
      if (mode === 'eat') { st.expr = 'delight'; st.hold = 2.4; }
      if (mode === 'hurt') { anim.play('hit'); st.kz.kick(-6 * (opts.k ?? 1)); st.kx.kick(3); st.spin.kick(-3); st.squash.kick(7 * (opts.k ?? 1)); st.expr = 'hurt'; st.hold = 1.0; }
      if (mode === 'cheer') { anim.play('cheer'); st.spin.target += TAU; st.lift.kick(3); st.expr = 'delight'; st.hold = 1.5; }
      if (mode === 'die') { anim.play('death', { hold: true }); st.dead = 1; }
      return undefined;
    },
    /** grounded locomotion: ground speed in m/s (the scene moves root); the walk cycle blends in above ~0.12 m/s */
    /** the kick of a launch through his body: a half step back, a dip, a twist (k ~0.5..1.5) */
    recoil(k = 1) { st.kz.kick(-2.6 * k); st.squash.kick(3.5 * k); st.kx.kick(1.2 * k); st.jolt.kick(4 * k); },
    locomote(speed = 0) { st.walkSpd = Math.max(0, speed); },
    /** turn smoothly to a heading (root.rotation.y), or null to stop steering */
    face(ry) { st.faceRy = ry; },
    get walking() { return st.walkK > 0.3; },
    update(dt) {
      dt = Math.min(dt, 0.05); st.t += dt; st.modeT += dt; const t = st.t, md = st.mode, m = st.modeT;
      const dur = { think: 2.3, bonk: 2.5, ...ACT_DUR }[md] ?? 1.6;
      if (md !== 'idle' && md !== 'die' && md !== 'sleep' && m > dur) { st.mode = 'idle'; if (md === 'bonk') { st.shown = ''; st.onDone?.(); st.done?.(); st.onDone = st.done = null; } }
      // which pose is wanted, blended smoothly
      st.idleT += dt; if (st.idleMode === 'menu' && st.mode === 'idle' && st.idleT > st.nextIdle) pickIdle();
      const busy = ['throw', 'cast', 'eat', 'hurt', 'cheer', 'bonk', 'die', 'dodge', ...ATTACKS].includes(st.mode);
      // walking: blend the cycle in / out with the ground speed; one stride (two steps) covers ~1.45 m; turn toward face(ry)
      { const want = st.walkSpd > 0.12 && !st.dead ? 1 : 0; st.walkK += (want - st.walkK) * (1 - Math.exp(-dt * (want ? 7 : 5))); st.walkPh += dt * Math.max(st.walkSpd, st.walkK * 0.9) * (TAU / 1.45);
        if (st.faceRy != null) { let d = st.faceRy - root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); root.rotation.y += d * Math.min(1, dt * 6); } }
      const want = st.mode === 'sleep' ? 'sleep' : st.mode === 'think' ? 'think' : busy ? 'float' : st.idleMode === 'menu' || st.idleMode === 'lock' ? st.idle : 'float';
      for (const k in st.w) st.w[k] += ((k === want && st.mode !== 'bonk' ? 1 : 0) - st.w[k]) * Math.min(1, dt * (st.mode === 'bonk' ? 6 : 2.2));
      // body: blended levitation height, recline and drift; knockback springs; dying drops him
      let lift = 0, rotX = 0, pz = 0, px = 0, ws = 0; for (const k in st.w) { const w = st.w[k]; ws += w; lift += BODY[k][0] * w; rotX += BODY[k][1] * w; pz += BODY[k][2] * w; px += BODY[k][3] * w; } if (ws > 1e-3) { lift /= ws; rotX /= ws; pz /= ws; px /= ws; } else lift = FLOAT; // normalised blend: never snaps
      if (st.mode === 'bonk') { const b = bonkPose(() => {}, m); lift = b.lift; rotX = b.rotX; }
      px += st.w.ponder * Math.sin(t * 0.45) * 0.45; const bob = 0; // grounded: no levitation bob
      st.lift.target = st.dead ? 0 : lift + bob; for (const k of ['lift', 'kx', 'kz', 'spin', 'tilt', 'jolt', 'squash']) st[k].update(dt); if (st.lift.value < 0 && st.w.sleep < 0.5) { st.lift.value = 0; st.lift.vel = Math.max(0, st.lift.vel); }
      st.tilt.target = md === 'hurt' && m < 0.6 ? -0.35 : 0;
      const ao = st.actOut || {}; body.position.set(st.kx.value * 0.1 + px + (ao.side || 0) + st.ws.value * 0.02, st.lift.value + st.jolt.value * 0.02 + (ao.lift || 0) - (st.dropK || 0) * HIP_H, st.kz.value * 0.1 + pz);
      if (dt > 0) { st.vel.subVectors(body.position, st.prev).multiplyScalar(1 / dt); st.vel.clampLength(0, 6); } st.prev.copy(body.position);
      st.leanX.target = clampN(st.vel.z * 0.22 + (ao.lean || 0), -0.4, 0.4); st.leanZ.target = clampN(-st.vel.x * 0.28 + (ao.roll || 0), -0.45, 0.45); st.leanX.update(dt); st.leanZ.update(dt); // tilt into motion
      body.rotation.set(st.tilt.value + rotX + st.leanX.value, st.spin.value + st.w.ponder * Math.cos(t * 0.45) * 0.6, Math.sin(t * 0.9) * 0.03 * (1 - st.w.sleep) + st.leanZ.value);
      if (st.spin.value > TAU * 0.98 && st.spin.target >= TAU) { st.spin.value -= TAU; st.spin.target -= TAU; }
      if (st.mode === 'sleep') { st.twitch = Math.max(0, st.twitch - dt * 2); if (Math.random() < dt * 0.12) { st.twitch = 1; if (Math.random() < 0.5) L.talk(0.5); } }
      anim.update(dt); motion(dt, t);
      orbitList.forEach((o, i) => { const a2 = st.orbit + Math.PI + (i / Math.max(1, orbitList.length)) * TAU; o.position.set(Math.cos(a2) * 0.7 + px, st.lift.value + 1.15 + Math.sin(a2 * 2) * 0.08, Math.sin(a2) * 0.6 + pz); o.rotation.y = a2; });
      // face
      if (st.talk > 0) st.talk -= dt; if (st.hold > 0) st.hold -= dt; else if (st.expr !== 'smug' && st.expr !== 'annoyed') st.expr = 'smug';
      if (st.mode === 'bonk') { const ph = m < 0.9 ? 'surprised' : m < 1.35 ? 'surprised' : m < 2.2 ? 'happy' : 'smile'; if (st.shown !== 'bonk:' + ph) { st.shown = 'bonk:' + ph; L.setExpression(ph); } }
      else if (st.mode !== 'sleep' && st.shown !== st.expr) { st.shown = st.expr; L.setExpression(EXPR_MAP[st.expr] || 'smile'); }
      st.blink -= dt; if (st.blink < -3.3) st.blink = 0.12; L.gg.blink = st.blink > 0 || st.mode === 'sleep' || st.w.think > 0.6 || (st.mode === 'bonk' && m < 0.12) ? 1 : 0;
      // "!" take over his head
      bang.visible = st.mode === 'bonk' && m > 0.06 && m < 1.0; if (bang.visible) { localOf(headTop, bang.position); bang.position.y += 0.12; bang.scale.setScalar(Math.min(1, m * 8) * (1 + Math.max(0, 0.25 - m) * 2)); bang.rotation.z = Math.sin(m * 30) * 0.15 * Math.max(0, 0.6 - m); }
      // props: gadgets assemble and come apart while inventing; the notebook + quill while writing; ink motes
      const wi = st.w.invent, ww = st.w.write;
      kit.g.visible = wi > 0.03; if (kit.g.visible) { const asm = 0.5 - 0.5 * Math.cos(t * 1.2); kit.g.scale.setScalar(wi); kit.parts.forEach((q, i) => { const a = t * (0.7 + i * 0.15) + i * 1.3, r = 0.16 * asm + 0.03; const tx = [-0.03, 0.035, 0, 0, 0][i], ty = [0, 0.02, 0.07, -0.05, 0.03][i]; q.position.set(tx * (1 - asm) + Math.cos(a) * r, ty * (1 - asm) + Math.sin(a * 1.3) * r * 0.5, Math.sin(a) * r * 0.6); q.rotation.set(t * (i % 2 ? 1.2 : -0.9), t * 0.7 + i, i === 0 ? t * 2 : i === 1 ? -t * 3 : 0); }); kit.parts[3].children[0].parent.rotation.z = Math.sin(t * 3) * 0.6; }
      nb.g.visible = ww > 0.03; nb.quill.visible = ww > 0.3; if (nb.g.visible) { nb.g.scale.setScalar(ww); const fl = (t * 0.4) % 1; nb.flip.rotation.z = fl > 0.8 ? -ease((fl - 0.8) / 0.2) * Math.PI : 0; }
      ink.visible = ww > 0.5; if (ink.visible) for (let i = 0; i < NI; i++) { const ph = (t * 0.6 + i / NI) % 1; ip.set([0.02 + Math.sin(i * 7.1) * 0.06, 1.16 + ph * 0.18, 0.4 + Math.cos(i * 3.3) * 0.04], i * 3); } ig.attributes.position.needsUpdate = true;
      // the apple: orbit (lazy when chilling, slow when thinking), throw / cast / eat, hidden while he sleeps until he rises
      st.orbitSpd += ((st.w.think > 0.5 ? 0.25 : st.w.chill > 0.5 ? 0.5 : 1.3) - st.orbitSpd) * Math.min(1, dt * 3); st.orbit += dt * st.orbitSpd;
      const a = st.orbit; const orbitPos = tmp.set(Math.cos(a) * 0.62 + px, st.lift.value + 1.22 + Math.sin(a * 2) * 0.08, Math.sin(a) * 0.55 + pz);
      let pos = orbitPos.clone(); apple.rotation.y += dt * 2; apple.rotation.z = Math.sin(t * 1.3) * 0.2;
      const TI = ACT_IMPACT.throw;
      if (md === 'throw' && m < 1.45) {
        const hand = localOf(hands[1], tmp2); const fwd = new THREE.Vector3(0.25, 1.35, 3.2);
        if (m < TI - 0.04) pos.lerp(hand, ss(0, 0.25, m)); else if (m < TI + 0.12) pos.copy(hand).lerp(fwd, (m - TI + 0.04) / 0.16); else if (m < 1.2) pos.copy(fwd).lerp(orbitPos, (m - TI - 0.12) / (1.08 - TI)).add(new THREE.Vector3(0, Math.sin(Math.min(1, (m - TI - 0.12) / (1.08 - TI)) * Math.PI) * 0.6, 0));
        apple.rotation.x += dt * 18;
        while (extras.length < st.count - 1) { const e = makeApple(); ctrl.add(e); extras.push(e); }
        extras.forEach((e, i) => { e.visible = m > 0.3 && m < 1.0; const s2 = (i + 1) * (i % 2 ? -1 : 1) * 0.55; e.position.copy(pos).add(new THREE.Vector3(s2, Math.abs(s2) * 0.3, -Math.abs(s2) * 0.2).multiplyScalar(Math.sin(Math.min(1, Math.max(0, (m - 0.3) / 0.25)) * Math.PI / 2) * (m < IMPACT ? 1 : Math.max(0, 1 - (m - IMPACT) * 2)))); e.rotation.x += dt * 18; });
      } else extras.forEach((e) => (e.visible = false));
      if (md === 'cast' && m < ACT_DUR.cast) { const palm = localOf(hands[0], tmp2); pos.lerp(palm.add(new THREE.Vector3(0.0, 0.14 + Math.sin(m * 6) * 0.015, 0.03)), ss(0.05, 0.4, m) * (1 - ss(1.3, 1.7, m))); apple.rotation.y += dt * (6 + 10 * ss(0.4, 1.1, m)); }
      if (md === 'eat' && m < ACT_DUR.eat) { const hd = localOf(hands[1], tmp2).add(new THREE.Vector3(0, 0.03, 0.03)); const k = ss(0.05, 0.4, m) * (1 - ss(1.5, 1.95, m)); pos.lerp(hd, k); if (m > 0.6 && !st.bitten) { st.bitten = 1; apple.userData.bite(true); L.talk(0.7); } }
      if (st.bitten && md !== 'eat') { st.bitten += dt; if (st.bitten > 2.5) { st.bitten = 0; apple.userData.bite(false); } }
      // the other apple attacks: in the hand / on a fingertip / overhead / before the open palm, then away and home again
      if (ATTACKS.includes(md) && md !== 'throw' && m < ACT_DUR[md]) {
        const I = ACT_IMPACT[md], hold = ss(0.02, 0.25, m) * (1 - ss(I + 0.05, Math.min(ACT_DUR[md], I + 0.6), m)); const tgt = tmp2;
        if (md === 'spin') { localOf(hands[1], tgt).add(new THREE.Vector3(0, 0.12, 0)); apple.rotation.y += dt * 26; }
        else if (md === 'hurl') { localOf(hands[0], tgt).add(localOf(hands[1], new THREE.Vector3())).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.08, 0.04)); }
        else if (md === 'timestop') { localOf(hands[0], tgt).add(new THREE.Vector3(0.0, 0.05, 0.22)); apple.rotation.y += dt * (m < I ? 1 : 12); }
        else localOf(hands[1], tgt).add(new THREE.Vector3(0, md === 'gravity' ? 0.14 : 0.03, 0.03));
        if (m > I && m < I + 0.25 && md !== 'timestop') tgt.lerp(new THREE.Vector3(0.3, 1.4, 3.0), ss(I, I + 0.12, m));
        pos.lerp(tgt, hold);
      }
      if (st.appleOut && (!ATTACKS.includes(md) || m > ACT_DUR[md] - 0.3)) st.appleOut = Math.max(0, st.appleOut - dt * 3);
      if (st.dead) pos.y = Math.max(0.08, pos.y - st.modeT * 1.2);
      st.appleVis += ((st.mode === 'sleep' || (st.mode === 'bonk' && m < 1.9) || st.appleOut > 0.5 ? 0 : 1) - st.appleVis) * Math.min(1, dt * 4); apple.scale.setScalar(Math.max(0.001, st.appleVis)); apple.visible = st.appleVis > 0.02;
      ctrl.position.set(0, 0, 0); apple.position.copy(pos);
      // ground shimmer and dust (only while floating)
      const f = 0; void ease; // grounded: no levitation shimmer or dust ring shim.rotation.z = t * 0.3; shim.material.opacity = (0.16 + Math.sin(t * 2.2) * 0.05) * f; shim.scale.setScalar(1 + Math.sin(t * 1.6) * 0.04); shim.position.x = px; shim.position.z = pz;
      for (let i = 0; i < ND; i++) { const [a0, r0, s0] = dseed[i]; const ph = (t * 0.25 * s0 + r0) % 1; const r = 0.25 + ph * 0.5; dp.set([px + Math.cos(a0 + t * 0.2) * r, 0.03 + Math.sin(ph * Math.PI) * 0.12, pz + Math.sin(a0 + t * 0.2) * r], i * 3); }
      dg.attributes.position.needsUpdate = true; dust.material.opacity = 0.55 * f; dust.visible = f > 0.02;
    },
  };
  root.userData.api = api;
  api.update(0.016);
  return api;
}
