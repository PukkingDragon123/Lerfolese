// Physical UI toolkit. Every UI element is a crafted object: chamfered slabs of walnut, oak, brass, lacquer,
// parchment, leather and wax, wearing LOW-RES hand-placed pixel surfaces (tone-indexed, hue-shifted ramps,
// hard light/shadow splits, tinted edges) and inscriptions drawn with pixel fonts at native size:
// engraved into brass, carved/burnt into wood, inked on parchment, chalked, stamped or embroidered. Never glowing.
import * as THREE from 'three';
import { GR } from '../gfx/art/ramps.js';
import { hash2, fbm } from '../gfx/art/core.js';
import { Spring } from '../core/tween.js';

export const PX = 16;   // texels per world unit on wood / metal / leather objects
export const PXP = 24;  // texels per world unit on paper (handwriting needs the finer grain)
// the UI rig (ambient + key + rim + env) lifts a front-facing surface ~1.35x: materials take this albedo scale so the
// authored ramps land on screen as painted
export const LK = 0.8;

// ---------------------------------------------------------------- ramps (dark -> light, hue-shifted)
export const RAMP = {
  walnut: GR.walnut, oak: GR.oak, brass: GR.brass, gold: GR.gold, verd: GR.verdigris, iron: GR.iron, leather: GR.leather,
  wicker: GR.wicker, rope: GR.rope, amethyst: GR.purple, lacquer: ['#1a0612', '#4a0c1c', '#7e1424', '#b42a2a', '#de5a3c', '#f89a6a'],
  parch: ['#3a2216', '#6a4428', '#9e6e42', '#c89a64', '#e2c08a', '#f2dcaa', '#fcf0d0'],
  wax: ['#1c040e', '#480a1a', '#821424', '#bc2a2c', '#e25a40', '#fca07a'],
  slate: ['#0c0e14', '#181c26', '#252c3a', '#343e50', '#4a566c'], chalk: ['#7a8090', '#b4bac4', '#e8ecee'],
  cloth: GR.clothRed, teal: GR.clothTeal, violet: GR.clothPurple, night: ['#08060e', '#140e1e', '#221a30', '#342844', '#4a3c5e'],
  char: GR.charred, thread: ['#3a1408', '#7c3a10', '#c47a1c', '#f0b83a', '#ffe48a', '#fff8d0'], ivory: GR.bone, ink: GR.ink,
};
const rampIds = new Map(); const rampList = [];
const RID = (r) => { let i = rampIds.get(r); if (i == null) { i = rampList.length; rampList.push(r); rampIds.set(r, i); } return i; };
const pack = (hex) => { const n = parseInt(hex.slice(1, 7), 16); return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0; };
const packCache = new Map(); const P = (hex) => { let v = packCache.get(hex); if (v == null) { v = pack(hex); packCache.set(hex, v); } return v; };

// ---------------------------------------------------------------- tone-indexed pixel surface
// Each pixel is (ramp, tone) so all detail work (grain, engraving lips, bevels) stays inside hand-picked ramps.
export class Surf {
  constructor(w, h) { this.w = w | 0; this.h = h | 0; const n = this.w * this.h; this.r = new Int16Array(n).fill(-1); this.t = new Int8Array(n); this.fx = new Uint32Array(n); }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  has(x, y) { x |= 0; y |= 0; return this.in(x, y) && (this.r[y * this.w + x] >= 0 || this.fx[y * this.w + x] !== 0); }
  set(x, y, ramp, t) { x |= 0; y |= 0; if (!this.in(x, y)) return; const i = y * this.w + x; this.r[i] = RID(ramp); this.t[i] = Math.max(0, Math.min(ramp.length - 1, t | 0)); this.fx[i] = 0; }
  tone(x, y) { x |= 0; y |= 0; return this.in(x, y) && this.r[y * this.w + x] >= 0 ? this.t[y * this.w + x] : -1; }
  ramp(x, y) { x |= 0; y |= 0; const k = this.in(x, y) ? this.r[y * this.w + x] : -1; return k >= 0 ? rampList[k] : null; }
  shift(x, y, d) { x |= 0; y |= 0; if (!this.in(x, y)) return; const i = y * this.w + x; const k = this.r[i]; if (k < 0 || this.fx[i]) return; this.t[i] = Math.max(0, Math.min(rampList[k].length - 1, this.t[i] + d)); }
  setT(x, y, t) { x |= 0; y |= 0; if (!this.in(x, y)) return; const i = y * this.w + x; const k = this.r[i]; if (k < 0) return; this.t[i] = Math.max(0, Math.min(rampList[k].length - 1, t)); this.fx[i] = 0; }
  pix(x, y, hex) { x |= 0; y |= 0; if (!this.in(x, y)) return; if (hex == null) { this.r[y * this.w + x] = -1; this.fx[y * this.w + x] = 0; return; } this.fx[y * this.w + x] = P(hex); }
  erase(x, y) { this.pix(x, y, null); }
  fill(mask, ramp, tone = 3) { const tf = typeof tone === 'function'; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (mask(x, y)) this.set(x, y, ramp, tf ? tone(x, y) : tone); return this; }
  rect(x0, y0, w, h, ramp, tone = 3) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.set(x, y, ramp, typeof tone === 'function' ? tone(x, y) : tone); return this; }
  // inner bevel: lit top/left rim, shaded bottom/right rim (in-ramp shifts), w px wide
  bevel(mask = null, { lit = 1, dark = -1, w = 1, lit2 = 0 } = {}) {
    const inside = mask || ((x, y) => this.has(x, y)); const ops = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (!inside(x, y) || !this.has(x, y)) continue;
      for (let k = 1; k <= w; k++) {
        const up = !inside(x, y - k), lf = !inside(x - k, y), dn = !inside(x, y + k), rt = !inside(x + k, y);
        if (up || lf) { ops.push([x, y, k === 1 ? lit : lit2 || Math.max(0, lit - 1)]); break; }
        if (dn || rt) { ops.push([x, y, k === 1 ? dark : Math.min(0, dark + 1)]); break; }
      }
    }
    for (const [x, y, d] of ops) this.shift(x, y, d); return this;
  }
  // drawn ink outline: every filled pixel that touches transparency becomes ink (sheets, flags, cloth)
  inkEdge(color = '#1a0e12') { const ops = []; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { if (!this.has(x, y)) continue; if (!this.has(x - 1, y) || !this.has(x + 1, y) || !this.has(x, y - 1) || !this.has(x, y + 1)) ops.push([x, y]); } for (const [x, y] of ops) this.pix(x, y, color); return this; }
  line(x0, y0, x1, y1, fn) { x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0; const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (;;) { fn(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } }
  // copy a PixelCanvas (sprite) onto the surface as fixed colours
  blit(pc, ox, oy, { scale = 1 } = {}) { const d = pc.data; for (let y = 0; y < pc.h * scale; y++) for (let x = 0; x < pc.w * scale; x++) { const v = d[((y / scale) | 0) * pc.w + ((x / scale) | 0)]; if ((v >>> 24) > 100) { const X = ox + x, Y = oy + y; if (this.in(X, Y)) this.fx[Y * this.w + X] = (v | 0xff000000) >>> 0; } } }
  // rendered pre-scaled by an integer factor K (nearest), so linear sampling keeps every texel a crisp block even when
  // the object tilts, swings or sits at a non-integer scale (no rotated-nearest jaggies on 1px strokes)
  toCanvas(c, K = Surf.K(this.w, this.h)) {
    c = c || document.createElement('canvas'); const W = this.w * K, H = this.h * K; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d'); const img = g.createImageData(W, H); const D = new Uint32Array(img.data.buffer);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = y * this.w + x; let v = this.fx[i]; if (!v) { const k = this.r[i]; if (k < 0) continue; v = P(rampList[k][this.t[i]]); }
      for (let j = 0; j < K; j++) { const row = (y * K + j) * W + x * K; for (let q = 0; q < K; q++) D[row + q] = v; }
    }
    g.putImageData(img, 0, 0); if (this.texts?.length) { g.save(); g.setTransform(K, 0, 0, K, 0, 0); for (const J of this.texts) inkJob(g, J); g.restore(); } c.userData = { K }; return c;
  }
  // canvas resolution ~2x the on-screen pixels at 1080p (16 texels/unit x 6 = 96 px/unit), capped for very large sheets
  static K(w, h) { return Math.max(1, Math.min(6, Math.floor(3072 / Math.max(w, h)))); }
}

// ---------------------------------------------------------------- textures
// crisp pixel art at any size: a surface canvas pre-scaled by an integer K (Surf.toCanvas) is sampled LINEAR when
// magnified (every art pixel stays a sharp block, with one device pixel of anti-aliasing on its edges, so inscriptions
// never break into uneven, jaggy strokes at non-integer zoom or when the object tilts) and trilinear-mipmapped when
// small (no shimmer, no crawling text); a canvas at 1 texel per art pixel keeps nearest sampling. Max anisotropy.
export const TEXQ = { aniso: 8 };
export function pxTex(canvas, { repeat = false } = {}) {
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = TEXQ.aniso;
  if ((canvas.userData?.K || 1) >= 2) { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; }
  else { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// a surface bound to a texture: redraw(fn) repaints and uploads only when called
export class SurfTex {
  constructor(w, h) { this.w = w; this.h = h; this.canvas = new Surf(w, h).toCanvas(); this.tex = pxTex(this.canvas); }
  paint(fn) { const S = new Surf(this.w, this.h); fn(S); S.toCanvas(this.canvas); this.tex.needsUpdate = true; return S; }
  dispose() { this.tex.dispose(); }
}
const sideCache = new Map();
// small repeating texture for slab edges (end grain / brushed metal / paper edge), in world units via side UVs
export function sideTex(kind) {
  if (sideCache.has(kind)) return sideCache.get(kind);
  const S = new Surf(16, 16); const R = { walnut: RAMP.walnut, oak: RAMP.oak, brass: RAMP.brass, verd: RAMP.brass, lacquer: RAMP.lacquer, parch: RAMP.parch, leather: RAMP.leather, iron: RAMP.iron, amethyst: RAMP.walnut, slate: RAMP.walnut, wax: RAMP.wax, ivory: RAMP.ivory }[kind] || RAMP.walnut;
  const metal = kind === 'brass' || kind === 'verd' || kind === 'iron';
  S.rect(0, 0, 16, 16, R, (x, y) => (metal ? (y % 5 === 0 ? 2 : 3) : kind === 'parch' ? 3 + ((hash2(x, y, 3) > 0.8) | 0) : 2 + (((y + Math.round(Math.sin(x * 0.4) * 1.2)) % 4 === 0) ? -1 : 0) + (hash2(x >> 2, y, 7) > 0.85 ? 1 : 0)));
  const t = pxTex(S.toCanvas(), { repeat: true }); sideCache.set(kind, t); return t;
}

// ---------------------------------------------------------------- materials: cel / toon with hard light bands
// (3 bands for wood, paper, leather, cloth; metals get a 4th hot band so turned brass catches an anime highlight)
function bands(vals) { const d = new Uint8Array(vals.length * 4); vals.forEach((v, i) => { const b = Math.round(Math.min(1, v) * 255); d.set([b, b, b, 255], i * 4); }); const t = new THREE.DataTexture(d, vals.length, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }
export const GRAD = { matte: bands([0.42, 0.42, 0.74, 1.0, 1.0, 1.0]), metal: bands([0.3, 0.3, 0.6, 0.6, 0.84, 0.84, 1.0, 1.0]) };
export function toon({ map = null, color = LK, metal = false, alphaTest = 0, side = THREE.FrontSide, transparent = false, opacity = 1 } = {}) {
  const m = new THREE.MeshToonMaterial({ map, gradientMap: metal ? GRAD.metal : GRAD.matte, color: new THREE.Color().setScalar(color * (metal ? 1.12 : 1)), toneMapped: false, alphaTest, side, transparent, opacity }); m.userData.own = true; return m;
}
export function frontMat(map, { metal = 0, alphaTest = 0, side = THREE.FrontSide, k = 1 } = {}) { return toon({ map, color: LK * k * (metal ? 1.05 : 1), metal: metal > 0.2, alphaTest, side }); }
const sideMats = new Map();
export function sideMat(kind) {
  if (sideMats.has(kind)) return sideMats.get(kind);
  const metal = kind === 'brass' || kind === 'iron'; const m = toon({ map: sideTex(kind), metal });
  m.map.repeat.set(PX / 16, PX / 16); m.userData.own = false; sideMats.set(kind, m); return m;
}

// ---------------------------------------------------------------- material painters (all hand-placed, deterministic)
const hsh = (x, y, s) => hash2(x, y, s);
// wood: undulating broken grain streaks, a lit streak riding above some dark ones, occasional knot, plank seams
export function wood(S, x0, y0, w, h, ramp = RAMP.walnut, { seed = 1, base = 3, vertical = false, knots = 1, seams = 0, mask = null, quiet = false } = {}) {
  const inM = (x, y) => x >= x0 && y >= y0 && x < x0 + w && y < y0 + h && (!mask || mask(x, y));
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (inM(x, y)) S.set(x, y, ramp, base + (fbm(x * 0.05, y * 0.22, seed) > 0.62 ? 1 : 0) - (fbm(x * 0.07 + 9, y * 0.3, seed + 4) < 0.3 ? 1 : 0));
  const L = vertical ? h : w, Wd = vertical ? w : h;
  for (let j = 1; j < Wd - 1; j += (quiet ? 3 : 2) + ((hsh(j, seed, 2) * 2) | 0)) {
    let i = (hsh(j, seed, 3) * 6) | 0;
    while (i < L) {
      const len = 4 + ((hsh(i, j, seed) * 12) | 0); const lit = hsh(j, i, seed + 9) > 0.7;
      for (let k = 0; k < len && i + k < L; k++) {
        const u = i + k; const off = Math.round(Math.sin(u * 0.09 + j * 0.7 + seed) * 0.9);
        const x = vertical ? x0 + j + off : x0 + u, y = vertical ? y0 + u : y0 + j + off;
        if (!inM(x, y)) continue; S.shift(x, y, -1);
        if (lit) { const xl = vertical ? x - 1 : x, yl = vertical ? y : y - 1; if (inM(xl, yl) && S.tone(xl, yl) <= base) S.shift(xl, yl, 1); }
      }
      i += len + (quiet ? 6 : 2) + ((hsh(i, seed, 5) * 5) | 0);
    }
  }
  for (let k = 0; k < knots; k++) {
    if (hsh(k, seed, 11) > 0.75) continue;
    const cx = x0 + 4 + ((hsh(k, seed, 12) * (w - 8)) | 0), cy = y0 + 2 + ((hsh(k, seed, 13) * Math.max(1, h - 4)) | 0); const rx = vertical ? 1.6 : 3.2, ry = vertical ? 3.2 : 1.6;
    for (let y = -4; y <= 4; y++) for (let x = -6; x <= 6; x++) { const d = Math.hypot(x / rx, y / ry); const X = cx + x, Y = cy + y; if (!inM(X, Y)) continue; if (d < 0.6) S.setT(X, Y, 0); else if (d < 1.05) S.setT(X, Y, 1); else if (d < 1.5) S.setT(X, Y, base - 1); }
    if (inM(cx - 1, cy - 1)) S.setT(cx - 1, cy - 1, 2);
  }
  for (let s = 1; s <= seams; s++) { const p = Math.round((vertical ? w : h) * s / (seams + 1)); for (let u = 0; u < L; u++) { const x = vertical ? x0 + p : x0 + u, y = vertical ? y0 + u : y0 + p; if (!inM(x, y)) continue; S.setT(x, y, 0); const lx = vertical ? x + 1 : x, ly = vertical ? y : y + 1; if (inM(lx, ly)) S.setT(lx, ly, Math.min(ramp.length - 1, base + 1)); } }
}
// brass: brushed streaks, one hard diagonal sheen plane, verdigris patina in corners and around screws
export function brass(S, x0, y0, w, h, { seed = 1, ramp = RAMP.brass, patina = 0.5, sheen = true, mask = null, base = 3 } = {}) {
  const inM = (x, y) => x >= x0 && y >= y0 && x < x0 + w && y < y0 + h && (!mask || mask(x, y));
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (!inM(x, y)) continue; let t = base;
    if (sheen) { const d = (x - x0) * 0.55 + (y - y0) - (w * 0.55 + h) * 0.32; if (d > 0 && d < h * 0.55) t = base + 1; if (d > h * 0.55 && d < h * 0.55 + 2) t = base; if (d < -h * 0.9) t = base - 1 + (hsh(x >> 2, y, seed) > 0.6 ? 1 : 0); }
    S.set(x, y, ramp, t);
  }
  for (let y = y0 + 1; y < y0 + h - 1; y++) { let x = x0 + ((hsh(y, seed, 1) * 6) | 0); while (x < x0 + w) { const len = 2 + ((hsh(x, y, seed) * 7) | 0); if (hsh(y, x, seed + 3) > 0.62) for (let k = 0; k < len; k++) if (inM(x + k, y)) S.shift(x + k, y, hsh(x, y, 9) > 0.5 ? 1 : -1); x += len + 3 + ((hsh(x, seed, y) * 9) | 0); } }
  if (patina > 0) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (!inM(x, y)) continue; const e = Math.min(x - x0, y - y0, x0 + w - 1 - x, y0 + h - 1 - y); const n = fbm(x * 0.18, y * 0.18, seed + 21);
    if (n + (e < 4 ? 0.22 : 0) - (e > 8 ? 0.15 : 0) > 1.02 - patina * 0.35) S.set(x, y, RAMP.verd, n > 0.78 ? 3 : 2 + (hsh(x, y, seed) > 0.7 ? 1 : 0));
  }
}
export function screw(S, x, y, ramp = RAMP.brass, slot = 0) { // 4x4 slotted screw head
  const pts = [[1, 0], [2, 0], [0, 1], [3, 1], [0, 2], [3, 2], [1, 3], [2, 3]]; for (const [a, b] of pts) S.set(x + a, y + b, ramp, 1);
  S.set(x + 1, y + 1, ramp, 5); S.set(x + 2, y + 1, ramp, 4); S.set(x + 1, y + 2, ramp, 3); S.set(x + 2, y + 2, ramp, 2);
  if (slot === 0) { S.set(x + 1, y + 1, ramp, 0); S.set(x + 2, y + 2, ramp, 0); } else { S.set(x + 1, y + 2, ramp, 0); S.set(x + 2, y + 1, ramp, 0); }
  S.set(x + 1, y + 4, ramp, 1); S.set(x + 2, y + 4, ramp, 2);
}
export function rivet(S, x, y, ramp = RAMP.brass) { S.set(x, y, ramp, 5); S.set(x + 1, y, ramp, 3); S.set(x, y + 1, ramp, 3); S.set(x + 1, y + 1, ramp, 1); S.set(x + 1, y + 2, ramp, 0); S.set(x + 2, y + 1, ramp, 1); }
// engraved border groove (dark line + lit lip inside below/right), inset px from the box
export function groove(S, x0, y0, w, h, inset = 2, { cut = 2, deep = 0, lip = 5 } = {}) {
  const X0 = x0 + inset, Y0 = y0 + inset, X1 = x0 + w - 1 - inset, Y1 = y0 + h - 1 - inset;
  const path = [[X0 + cut, Y0], [X1 - cut, Y0], [X1, Y0 + cut], [X1, Y1 - cut], [X1 - cut, Y1], [X0 + cut, Y1], [X0, Y1 - cut], [X0, Y0 + cut], [X0 + cut, Y0]];
  for (let i = 0; i + 1 < path.length; i++) S.line(path[i][0], path[i][1], path[i + 1][0], path[i + 1][1], (x, y) => { S.setT(x, y, deep); });
  for (let i = 0; i + 1 < path.length; i++) S.line(path[i][0], path[i][1], path[i + 1][0], path[i + 1][1], (x, y) => { const lx = x < (X0 + X1) / 2 ? x + 1 : x - 1, ly = y < (Y0 + Y1) / 2 ? y + 1 : y - 1; const top = y === Y0 || x === X0; if (top) { if (S.tone(x, ly) > deep) S.setT(x, ly === y ? y + 1 : ly, lip); } else if (S.tone(lx, y) > deep && S.tone(lx, y) < lip) S.shift(x === X1 ? x + 1 : x, y === Y1 ? y + 1 : y, 1); });
}
// aged parchment: warm blotches, toned and darkened edges, fibres, foxing, optional torn alpha edge
export function parchment(S, x0, y0, w, h, { seed = 1, torn = 2, tone = 4, age = 1, mask = null, crease = false } = {}) {
  const R = RAMP.parch; const tear = (u, s) => (torn ? Math.floor(fbm(u * 0.35, s, seed) * torn * 2.2 + (hsh(u, s, seed) > 0.93 ? 1 : 0)) : 0);
  const inM = (x, y) => { if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h || (mask && !mask(x, y))) return false; return x - x0 >= tear(y, 1) && x0 + w - 1 - x >= tear(y, 2) && y - y0 >= tear(x, 3) && y0 + h - 1 - y >= tear(x, 4); };
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (!inM(x, y)) continue; const n = fbm(x * 0.06, y * 0.06, seed); let t = tone + (n > 0.64 ? 1 : 0) - (n < 0.3 ? 1 : 0);
    let e = 99; for (let k = 1; k <= 4; k++) if (!inM(x - k, y) || !inM(x + k, y) || !inM(x, y - k) || !inM(x, y + k)) { e = k; break; }
    if (e === 1) t = tone - 2 - (age > 1 ? 1 : 0); else if (e === 2) t = Math.min(t, tone - 1); else if (e <= 4 && fbm(x * 0.2, y * 0.2, seed + 3) < 0.45) t = Math.min(t, tone - 1);
    S.set(x, y, R, t);
  }
  for (let i = 0; i < (w * h) / 26; i++) { const x = x0 + ((hsh(i, 1, seed) * w) | 0), y = y0 + ((hsh(i, 2, seed) * h) | 0); const len = 2 + ((hsh(i, 3, seed) * 3) | 0); const d = hsh(i, 4, seed) > 0.45 ? -1 : 1; const dy = hsh(i, 5, seed) > 0.75 ? 1 : 0; for (let k = 0; k < len; k++) if (inM(x + k, y + (k > 1 ? dy : 0)) && S.tone(x + k, y + (k > 1 ? dy : 0)) >= tone - 1) S.shift(x + k, y + (k > 1 ? dy : 0), d); }
  for (let i = 0; i < Math.max(1, (w * h) / 900) * age; i++) { const cx = x0 + 3 + hsh(i, 7, seed) * (w - 6), cy = y0 + 3 + hsh(i, 8, seed) * (h - 6); const r = 0.8 + hsh(i, 9, seed) * 1.6; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = Math.hypot(x, y * 1.2); if (d <= r && inM(cx + x, cy + y)) S.setT(cx + x, cy + y, d < r * 0.5 ? tone - 2 : tone - 1); } }
  if (crease) { const cx = x0 + Math.round(w * (0.3 + hsh(1, 1, seed) * 0.4)); for (let y = y0; y < y0 + h; y++) { const x = cx + Math.round((y - y0) * 0.08); if (inM(x, y)) S.shift(x, y, -1); if (inM(x + 1, y)) S.shift(x + 1, y, 1); } }
  return inM;
}
// stitched leather: pebbled grain, darker edge, cream stitches with dark holes inset px from the edge
export function leather(S, x0, y0, w, h, { seed = 1, ramp = RAMP.leather, base = 2, stitch = 2, mask = null } = {}) {
  const inM = (x, y) => x >= x0 && y >= y0 && x < x0 + w && y < y0 + h && (!mask || mask(x, y));
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (inM(x, y)) { const n = fbm(x * 0.12, y * 0.12, seed); S.set(x, y, ramp, base + (n > 0.62 ? 1 : 0) - (n < 0.32 ? 1 : 0) + ((hsh(x, y, seed) > 0.9 && (x + y) % 2) ? 1 : 0)); }
  S.bevel(inM, { lit: 1, dark: -1 });
  if (stitch) { let k = 0; const X0 = x0 + stitch, Y0 = y0 + stitch, X1 = x0 + w - 1 - stitch, Y1 = y0 + h - 1 - stitch; const run = (x, y) => { if (!inM(x, y)) return; const m = k++ % 4; if (m < 2) { S.set(x, y, RAMP.rope, m ? 4 : 5); } else if (m === 2) S.setT(x, y, 0); }; S.line(X0, Y0, X1, Y0, run); S.line(X1, Y0, X1, Y1, run); S.line(X1, Y1, X0, Y1, run); S.line(X0, Y1, X0, Y0, run); }
  return inM;
}
// red sealing wax blob with drips, pressed ring and a raised apple monogram
export function waxSeal(S, cx, cy, r = 6, { seed = 1, ramp = RAMP.wax } = {}) {
  const R2 = (a) => r + (fbm(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5, seed) - 0.5) * 3.2;
  for (let y = -r - 3; y <= r + 5; y++) for (let x = -r - 3; x <= r + 3; x++) {
    const a = Math.atan2(y, x), d = Math.hypot(x, y); const drip = (Math.abs(x + 2) < 1.5 && y > 0 && y < r + 4 - (hsh(seed, 1, 1) * 2 | 0)) || (Math.abs(x - 3) < 1 && y > 0 && y < r + 2);
    if (d <= R2(a) || drip) { const lit = (-x - y) / (r * 1.4); let t = 3 + (lit > 0.35 ? 1 : 0) - (lit < -0.45 ? 1 : 0); if (d > R2(a) - 1.2 && !drip) t = lit > 0 ? 3 : 1; S.set(cx + x, cy + y, ramp, t); }
  }
  const ri = r * 0.62; for (let a = 0; a < Math.PI * 2; a += 0.08) { const x = Math.round(cx + Math.cos(a) * ri), y = Math.round(cy + Math.sin(a) * ri); S.set(x, y, ramp, 1); const lx = Math.round(cx + Math.cos(a) * (ri + 1)), ly = Math.round(cy + Math.sin(a) * (ri + 1)); if (Math.sin(a) > 0.2 || Math.cos(a) > 0.5) S.set(lx, ly, ramp, 4); }
  const ap = ['.##.', '####', '####', '.##.']; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (ap[j][i] === '#') S.set(cx - 2 + i, cy - 1 + j, ramp, i + j < 3 ? 5 : i + j > 4 ? 2 : 4);
  S.set(cx, cy - 2, ramp, 1); S.set(cx + 1, cy - 3, ramp, 4); S.set(cx - 2 + Math.round(r * -0.4), cy - Math.round(r * 0.6), ramp, 5);
}
// woven cloth with a stitched gold border
export function cloth(S, x0, y0, w, h, { ramp = RAMP.cloth, base = 3, border = 3, seed = 1, mask = null } = {}) {
  const inM = (x, y) => x >= x0 && y >= y0 && x < x0 + w && y < y0 + h && (!mask || mask(x, y));
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (inM(x, y)) S.set(x, y, ramp, base + ((x + y) % 4 === 0 ? -1 : 0) + (fbm(x * 0.04, y * 0.1, seed) > 0.68 ? 1 : 0) - (fbm(x * 0.05 + 7, y * 0.12, seed) < 0.3 ? 1 : 0));
  if (border) { let k = 0; const run = (x, y) => { if (!inM(x, y)) return; S.set(x, y, RAMP.thread, k++ % 3 === 2 ? 2 : 4); }; const X0 = x0 + border, Y0 = y0 + border, X1 = x0 + w - 1 - border; S.line(X0, Y0, X1, Y0, run); S.line(X0, Y0, X0, y0 + h - 1, run); S.line(X1, Y0, X1, y0 + h - 1, run); }
  return inM;
}
// woven wicker band pattern
export function wicker(S, x0, y0, w, h, { ramp = RAMP.wicker } = {}) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const row = Math.floor((y - y0) / 3), col = Math.floor((x - x0 + (row % 2) * 3) / 6); const over = (row + col) % 2 === 0; const ry = (y - y0) % 3, cx = (x - x0 + (row % 2) * 3) % 6;
    let t = over ? (ry === 0 ? 4 : ry === 1 ? 3 : 2) : (cx === 0 || cx === 5 ? 1 : 2); if (over && (cx === 0)) t = 2; if (!over && ry === 2) t = 1; if (hash2(x, y, 4) > 0.94) t = Math.max(0, t - 1);
    S.set(x, y, ramp, t);
  }
}

// ---------------------------------------------------------------- pixel fonts at native size
// hand-placed chunky numerals (2px strokes) for counters, HP and damage chips: always crisp, never binarised
const NUMG = {
  0: ['.####.', '##..##', '##..##', '##.###', '###.##', '##..##', '##..##', '##..##', '.####.'], 1: ['..##', '.###', '####', '..##', '..##', '..##', '..##', '..##', '..##'],
  2: ['.####.', '##..##', '....##', '....##', '...##.', '..##..', '.##...', '##....', '######'], 3: ['.####.', '##..##', '....##', '..###.', '....##', '....##', '....##', '##..##', '.####.'],
  4: ['...##.', '..###.', '.####.', '##.##.', '##.##.', '######', '...##.', '...##.', '...##.'], 5: ['######', '##....', '##....', '#####.', '....##', '....##', '....##', '##..##', '.####.'],
  6: ['..###.', '.##...', '##....', '#####.', '##..##', '##..##', '##..##', '##..##', '.####.'], 7: ['######', '....##', '....##', '...##.', '...##.', '..##..', '..##..', '..##..', '..##..'],
  8: ['.####.', '##..##', '##..##', '.####.', '##..##', '##..##', '##..##', '##..##', '.####.'], 9: ['.####.', '##..##', '##..##', '##..##', '.#####', '....##', '....##', '...##.', '.###..'],
  '/': ['....##', '....##', '...##.', '...##.', '..##..', '.##...', '.##...', '##....', '##....'], '×': ['.....', '.....', '##.##', '.###.', '..#..', '.###.', '##.##', '.....', '.....'], 'x': ['.....', '.....', '##.##', '.###.', '..#..', '.###.', '##.##', '.....', '.....'],
  '+': ['......', '..##..', '..##..', '######', '######', '..##..', '..##..', '......', '......'], '-': ['.....', '.....', '.....', '#####', '#####', '.....', '.....', '.....', '.....'], ' ': ['...', '...', '...', '...', '...', '...', '...', '...', '...'],
  '!': ['##', '##', '##', '##', '##', '##', '..', '##', '##'],
};
// The user's pixel font pack (assets/fonts/pack) + Alagard. Every font is rasterised at its NATIVE pixel size (measured
// in Chromium: the size with zero partial-alpha pixels) and binarised; larger sizes are integer pixel-doublings of that
// native raster (scale), never a re-hinted larger size. So one font pixel is always a whole number of texels and the
// surfaces (K-prescaled, nearest sampled) keep every stroke crisp at any zoom.
//   Alagard 16 / 32 / 48 (native)  titles, labels, buttons, banners, card names
//   PixelSans 11 (x1, x2, x3)      body text, dialogue, card text        (cap 7, x 5, asc 8, desc 3)
//   NanoPlus 13 (x1, x2, x3)       numbers, damage, counters             (cap 8, x 6)
//   RuneMono 12 / 24 (native)      magic and astral inscriptions         (caps only, cap 5 / 10)
//   MicroPixel 9                   micro captions on tight plates        (cap 5)
// lineH = line pitch (leading included), base = line top -> baseline; space = word gap in native px (tighter than the
// fonts' 5px defaults so lines read as words, not letters); track = extra px between letters.
export const NATIVE = { Alagard: [16, 32, 48], PixelSans: [11], NanoPlus: [13], RuneMono: [12, 24], MicroPixel: [9] };
export const FONT = {
  title: { font: 'Alagard', size: 32, weight: 400, lineH: 30, base: 23, space: 8, cap: 22 }, head: { font: 'Alagard', size: 16, weight: 400, lineH: 16, base: 12, space: 4, cap: 11 },
  cap: { font: 'Alagard', size: 48, weight: 400, lineH: 44, base: 34, cap: 33 },
  body: { font: 'PixelSans', size: 11, weight: 400, lineH: 13, base: 9, space: 3 }, body2: { font: 'PixelSans', size: 11, scale: 2, weight: 400, lineH: 26, base: 18, space: 3 },
  hand: { font: 'PixelSans', size: 11, weight: 400, lineH: 13, base: 9, space: 3 }, handS: { font: 'PixelSans', size: 11, weight: 400, lineH: 12, base: 9, space: 3 },
  print: { font: 'PixelSans', size: 11, weight: 400, lineH: 12, base: 9, space: 3 }, caps: { font: 'PixelSans', size: 11, weight: 400, lineH: 10, base: 8, space: 3 }, capsB: { font: 'PixelSans', size: 11, weight: 400, lineH: 10, base: 8, space: 3 },
  tiny: { font: 'MicroPixel', size: 9, weight: 400, lineH: 8, base: 6, space: 2 },
  num: { font: 'NanoPlus', size: 13, weight: 400, lineH: 11, base: 9, space: 3 }, num2: { font: 'NanoPlus', size: 13, scale: 2, weight: 400, lineH: 20, base: 18, space: 3 },
  bold: { font: 'NanoPlus', size: 13, weight: 400, lineH: 12, base: 10, space: 3 }, big: { font: 'NanoPlus', size: 13, scale: 2, weight: 400, lineH: 22, base: 18, space: 3 },
  rune: { font: 'RuneMono', size: 12, weight: 400, lineH: 9, base: 7, space: 4 }, runeL: { font: 'RuneMono', size: 24, weight: 400, lineH: 15, base: 12, space: 8 },
  numg: { bitmap: NUMG, scale: 1, lineH: 11, base: 9 },
};
const CAPH = { Alagard: 11 / 16, PixelSans: 7, NanoPlus: 8, RuneMono: 5 / 12, MicroPixel: 5 };
for (const f of Object.values(FONT)) if (f.font && f.cap == null) { const c = CAPH[f.font]; f.cap = (c < 1 ? Math.round(c * f.size) : c) * (f.scale || 1); }
const gCanvas = document.createElement('canvas'); const gCtx = gCanvas.getContext('2d', { willReadFrequently: true });
const glyphCache = new Map(); const advCache = new Map();
function fontOf(f) { return typeof f === 'string' ? FONT[f] : f; }
const cssFont = (f) => `${f.weight || 400} ${f.size}px "${f.font}"`;
// glyphs each pixel font lacks (measured in Chromium): substituted with the font's own glyphs so a fallback system
// font never sneaks in (a middle dot becomes a raised full stop)
const MISSING = { PixelSans: '×·★◆φöé…—–’‘“”°½→←♥', Alagard: '×·★◆φöé…—–’‘“”°½→←♥', MicroPixel: '×·★◆φöé…—–’‘“”½→←♥', NanoPlus: '★◆—–’‘“”→←♥', RuneMono: '★–’‘“”½' };
const SUBS = { '×': 'x', '★': '*', '◆': '*', 'φ': 'phi', 'ö': 'o', 'é': 'e', '…': '...', '—': '-', '–': '-', '’': "'", '‘': "'", '“': '"', '”': '"', '°': 'o', '½': '1/2', '→': '->', '←': '<-', '♥': '<3' };
const fixGlyphs = (str, f) => { const miss = MISSING[f.font]; if (!miss) return String(str); let o = ''; for (const ch of String(str)) o += ch !== '·' && miss.includes(ch) ? SUBS[ch] ?? ch : ch; return o; };
// word layout at native size: [[run, x, dy]], total advance (custom word gap + tracking, whole pixels)
function layout(str, f) {
  const key = cssFont(f) + '|' + (f.space ?? '') + '|' + (f.track || 0) + '|' + str; let L = advCache.get(key); if (L) return L;
  gCtx.font = cssFont(f); const words = fixGlyphs(str, f).split(' '); const sp = f.space ?? Math.round(gCtx.measureText(' ').width); const tr = f.track || 0; let x = 0; const runs = [];
  const dot = MISSING[f.font]?.includes('·') ? -Math.round(((f.cap || 8) / (f.scale || 1)) * 0.4) : 0;
  const put = (w) => { if (!w) return; if (tr) { for (const ch of w) { runs.push([ch, x, 0]); x += Math.round(gCtx.measureText(ch).width) + tr; } x -= tr; } else { runs.push([w, x, 0]); x += Math.round(gCtx.measureText(w).width); } };
  words.forEach((w, i) => { if (i) x += sp; if (!w) return; if (!dot || !w.includes('·')) return put(w); w.split('·').forEach((part, j) => { if (j) { runs.push(['.', x, dot]); x += Math.round(gCtx.measureText('.').width); } put(part); }); });
  L = { runs, w: x }; if (advCache.size > 4000) advCache.clear(); advCache.set(key, L); return L;
}
export function measure(str, f) { f = fontOf(f); if (f.bitmap) { let w = 0; for (const ch of String(str)) w += ((f.bitmap[ch] || f.bitmap[' '])[0].length + 1) * f.scale; return Math.max(0, w - f.scale); } return layout(str, f).w * (f.scale || 1); }
// binarised glyph run: { w, h, base, on(x,y) } with the baseline at row 0 (y < 0 above it); drawn at native size and
// pixel-multiplied by f.scale
export function runMask(str, f) {
  f = fontOf(f); const key = f.bitmap ? `#bm${f.scale}|${str}` : `${cssFont(f)}|${f.scale || 1}|${f.space ?? ''}|${f.track || 0}|${str}`; let m = glyphCache.get(key); if (m) return m;
  if (f.bitmap) { const sc = f.scale; const cols = []; for (const ch of String(str)) { const g = f.bitmap[ch] || f.bitmap[' ']; for (let i = 0; i < g[0].length; i++) cols.push(g.map((r) => r[i] === '#')); cols.push(null); }
    const gh = 9 * sc; m = { w: Math.max(0, cols.length - 1) * sc, h: gh, by: gh, top: -gh, bot: 0, on: (x, y) => { const c = cols[Math.floor(x / sc)]; const r = Math.floor((y + gh) / sc); return x >= 0 && y < 0 && y >= -gh && !!c && !!c[r]; } }; glyphCache.set(key, m); return m; }
  const L = layout(str, f); const k = f.scale || 1; const w = Math.max(1, L.w + 6), h = Math.ceil(f.size * 1.6) + 4; gCanvas.width = w; gCanvas.height = h;
  gCtx.font = cssFont(f); gCtx.textBaseline = 'alphabetic'; gCtx.fillStyle = '#fff'; gCtx.clearRect(0, 0, w, h); const by = Math.ceil(f.size * 1.15);
  for (const [t, x, dy] of L.runs) gCtx.fillText(t, 2 + x, by + dy);
  const id = gCtx.getImageData(0, 0, w, h).data; const bits = new Uint8Array(w * h); let x1 = 0;
  for (let i = 0; i < w * h; i++) if (id[i * 4 + 3] >= 120) { bits[i] = 1; x1 = Math.max(x1, i % w); }
  const on1 = (x, y) => { x += 2; y += by; return x >= 0 && y >= 0 && x < w && y < h && bits[y * w + x] === 1; };
  m = k === 1 ? { w: Math.max(0, x1 - 1), h, by, on: on1, top: -by, bot: h - by } : { w: Math.max(0, x1 - 1) * k, h: h * k, by: by * k, on: (x, y) => on1(Math.floor(x / k), Math.floor(y / k)), top: -by * k, bot: (h - by) * k };
  if (glyphCache.size > 800) glyphCache.clear(); glyphCache.set(key, m); return m;
}
// greedy wrap, then rebalance so the last line never holds a lone short word (no orphans) when it can borrow one
export function wrapText(str, f, maxW) {
  const words = String(str).split(' '); const out = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (measure(t, f) > maxW && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur);
  if (out.length > 1) { const last = out[out.length - 1]; if (!last.includes(' ') || measure(last, f) < maxW * 0.28) { const prev = out[out.length - 2].split(' '); if (prev.length > 2) { const moved = prev.pop(); const nl = moved + ' ' + last; if (measure(nl, f) <= maxW) { out[out.length - 2] = prev.join(' '); out[out.length - 1] = nl; } } } }
  return out;
}

// pixel text straight onto a 2D canvas (card faces, journal pages, canvas labels): the binarised native raster drawn as
// k x k blocks (k = f.scale), with an optional 1-font-pixel outline and drop shadow on the same grid. Row runs are
// filled as rectangles, so there is never a soft or partial pixel. (x, baseY) in canvas px; returns the drawn width.
// ---------------------------------------------------------------- HIGH-RES ALAGARD (user: the main font almost everywhere)
// Every lettering role (titles, rules text, numbers, captions) is now SET IN ALAGARD as real vector type at the full
// resolution of the canvas it lands on (canvases are painted at device-pixel x2 or more; see hiCanvas / Surf.toCanvas),
// never a low-res pixel raster. The role table (FONT) still gives each role its cap height and its advance widths, so every
// existing layout keeps its measure: the Alagard run is sized to the role's cap height and fitted to the role's width
// (a touch of size, then tracking, then at most a slight condense). Laws/runes keep RuneMono, also as vector type.
const CAP_RATIO = { Alagard: 0.6875, RuneMono: 5 / 12 };
const famOf = (f) => (f.font === 'RuneMono' ? 'RuneMono' : 'Alagard');
export function vecText(g, str, x, baseY, f, { color = '#2a160c', outline = null, shadow = null, align = 'left', k = null, width = null, ow = 1 } = {}) {
  f = fontOf(f); str = String(str); if (!str) return 0; const K = k || f.scale || 1; const fam = famOf(f); str = fixGlyphs(str, { font: fam }).replace(/·/g, fam === 'Alagard' ? '-' : '·');
  const capN = (f.cap ?? 8) / (f.scale || 1); const W = width ?? (measure(str, f) / (f.scale || 1)) * K;
  let px = (capN * K) / CAP_RATIO[fam]; g.save(); g.font = `${px.toFixed(2)}px "${fam}"`; let aw = g.measureText(str).width;
  const one = [...str].length === 1; // a single glyph (typewriter reveals) keeps Alagard's own size and sits centred in its cell
  const s = one ? 1 : Math.max(0.84, Math.min(1.12, W / Math.max(1e-3, aw))); px *= s; aw *= s; g.font = `${px.toFixed(2)}px "${fam}"`;
  let sx = 1; if (one) { x += (W - aw) / 2 * (align === 'center' ? 0 : align === 'right' ? -1 : 1); } else if (aw > W * 1.01) sx = W / aw; else if (str.length > 1 && 'letterSpacing' in g) { const ls = Math.min(px * 0.14, (W - aw) / (str.length - 1)); if (ls > 0.05) g.letterSpacing = ls.toFixed(2) + 'px'; }
  const Wd = one ? aw : W; const x0 = align === 'center' ? x - Wd / 2 : align === 'right' ? x - Wd : x; g.translate(x0, baseY); if (sx !== 1) g.scale(sx, 1);
  g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.lineJoin = 'round'; const o = K; // one role pixel
  if (shadow) { g.fillStyle = g.strokeStyle = shadow; if (outline) { g.lineWidth = o * 2; g.strokeText(str, 0, o); } g.fillText(str, 0, o); }
  if (outline) { g.strokeStyle = outline; g.lineWidth = o * 2 * ow; g.strokeText(str, 0, 0); }
  g.fillStyle = color; g.fillText(str, 0, 0); g.restore(); return W;
}
/** a canvas painted at K x its layout size (layout coordinates stay W x H): for crisp vector type at device resolution */
export function hiCanvas(W, H, K = 3) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * K)); c.height = Math.max(1, Math.round(H * K)); c.getContext('2d').setTransform(K, 0, 0, K, 0, 0); c.userData = { hiK: K, K, lw: W, lh: H }; return c; }
export const hiK = () => Math.max(3, Math.min((typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches) ? 4 : 6, Math.ceil(2 * Math.max(1, Math.min(3, window.devicePixelRatio || 1)) * Math.max(1, (window.innerHeight || 720) / 720)))); // (capped: mobile memory)
export function drawPixelText(g, str, x, baseY, f, o = {}) { return vecText(g, str, x, baseY, f, o); }
// the old block renderer (pixel-art lettering), kept for sprites that really are pixel art
export function drawPixelBlocks(g, str, x, baseY, f, { color = '#2a160c', outline = null, shadow = null, align = 'left', k = null } = {}) {
  f = fontOf(f); str = String(str); if (!str) return 0; const K = k || f.scale || 1; const nf = (f.scale || 1) === 1 ? f : { ...f, scale: 1, cap: f.cap / f.scale }; const m = runMask(str, nf);
  const W = m.w * K; x = Math.round(align === 'center' ? x - W / 2 : align === 'right' ? x - W : x); baseY = Math.round(baseY);
  const X0 = -2, X1 = m.w + 3, Y0 = m.top, Y1 = m.bot; const lit = (X, Y) => m.on(X, Y);
  const fillSet = (test, col, dy = 0) => { g.fillStyle = col; for (let Y = Y0 - 1; Y <= Y1 + 1; Y++) { let run = -1; for (let X = X0; X <= X1 + 1; X++) { const on = X <= X1 && test(X, Y); if (on && run < 0) run = X; if (!on && run >= 0) { g.fillRect(x + run * K, baseY + (Y + dy) * K, (X - run) * K, K); run = -1; } } } };
  const dil = (X, Y) => lit(X, Y) || lit(X - 1, Y) || lit(X + 1, Y) || lit(X, Y - 1) || lit(X, Y + 1) || lit(X - 1, Y - 1) || lit(X + 1, Y - 1) || lit(X - 1, Y + 1) || lit(X + 1, Y + 1);
  if (shadow) fillSet(outline ? dil : lit, shadow, 1);
  if (outline) fillSet(dil, outline);
  fillSet(lit, color); return W;
}

// draw one run of text with a style; (x, baseline). Returns width.
// styles: ink | engrave | carve | gild | burn | chalk | stamp | emb | enamel
export function inscribe(S, str, x, baseY, f, style = 'ink', { color = '#2a160c', ramp = null, seed = 1, fill = null } = {}) {
  if (!str) return 0; f = fontOf(f);
  if (S.vecText !== false) { // high-res Alagard: recorded here, set as vector type when the surface is rendered (Surf.toCanvas)
    const w = measure(String(str), f); const under = S.ramp(x + Math.min(w, 3), baseY - Math.max(1, Math.round((f.cap || 8) / 2))) || S.ramp(x, baseY);
    (S.texts ||= []).push({ str: String(str), x, baseY, f, style, color, ramp, fill, under, w }); return w;
  } const m = runMask(str, f); const on = (X, Y) => m.on(X - x, Y - baseY);
  const X0 = x - 2, X1 = x + m.w + 3, Y0 = baseY + m.top - 1, Y1 = baseY + m.bot + 1; const pts = [];
  for (let Y = Y0; Y < Y1; Y++) for (let X = X0; X < X1; X++) if (on(X, Y)) pts.push([X, Y]);
  const rampAt = (X, Y) => ramp || S.ramp(X, Y);
  switch (style) {
    case 'ink': case 'stamp': {
      const small = f.bitmap || f.lineH <= 11 || ((f.scale || 1) === 1 && f.size <= 13); const drop = small ? 0 : style === 'stamp' ? 0.16 : 0.03; const c2 = color; let i = 0;
      for (const [X, Y] of pts) { i++; if (hsh(X, Y, seed) < drop) { S.shift(X, Y, -1); continue; } S.pix(X, Y, c2); }
      if (style === 'ink' && !small) for (const [X, Y] of pts) if (hsh(X, Y, seed + 7) > 0.985 && !on(X + 1, Y + 1)) S.shift(X + 1, Y + 1, -1);
      break;
    }
    case 'engrave': case 'enamel': { // cut into metal: dark groove (or enamel fill), shadowed upper rim, bright lower lip
      for (const [X, Y] of pts) { if (!on(X, Y - 1) && S.has(X, Y - 1)) S.shift(X, Y - 1, -1); }
      for (const [X, Y] of pts) { if (!on(X + 1, Y + 1) && S.has(X + 1, Y + 1) && !on(X + 1, Y + 1)) { const r = rampAt(X + 1, Y + 1); if (r) S.setT(X + 1, Y + 1, r.length - 1); } }
      for (const [X, Y] of pts) { if (fill) S.set(X, Y, fill, on(X, Y - 1) ? 2 : 1); else S.setT(X, Y, on(X, Y - 1) ? 1 : 0); }
      break;
    }
    case 'carve': { // V-cut into wood: deep shadow on upper wall, lit lower wall, crisp lit lip below
      for (const [X, Y] of pts) { if (!on(X + 1, Y + 1) && S.has(X + 1, Y + 1)) { const r = rampAt(X + 1, Y + 1); if (r) S.setT(X + 1, Y + 1, r.length - 2); } }
      for (const [X, Y] of pts) if (!on(X, Y - 1) && S.has(X, Y - 1)) S.shift(X, Y - 1, -1);
      for (const [X, Y] of pts) S.setT(X, Y, !on(X, Y + 1) && on(X, Y - 1) ? 1 : 0);
      break;
    }
    case 'gild': { // raised gold-leaf letters on the surface with a cast shadow
      const G = ramp || RAMP.gold;
      for (const [X, Y] of pts) { for (const [dx, dy] of [[1, 1], [2, 2]]) if (!on(X + dx, Y + dy) && S.has(X + dx, Y + dy)) S.shift(X + dx, Y + dy, dx === 1 ? -2 : -1); }
      for (const [X, Y] of pts) { const tl = !on(X - 1, Y) || !on(X, Y - 1), br = !on(X + 1, Y) || !on(X, Y + 1); S.set(X, Y, G, tl && !br ? 5 : br && !tl ? 2 : tl && br ? 3 : 4); }
      break;
    }
    case 'burn': { // pyrography: charred strokes with a scorched halo
      for (const [X, Y] of pts) if (!on(X + 1, Y + 1) && S.has(X + 1, Y + 1) && hsh(X, Y, seed + 2) > 0.35) S.shift(X + 1, Y + 1, -1);
      for (const [X, Y] of pts) S.set(X, Y, RAMP.char, hsh(X, Y, seed) > 0.86 ? 2 : on(X, Y - 1) ? 0 : 1);
      break;
    }
    case 'paint': { // lead paint / bone inlay: solid, crisp, with a 1px cast shadow
      for (const [X, Y] of pts) if (!on(X + 1, Y + 1) && S.has(X + 1, Y + 1)) S.shift(X + 1, Y + 1, -2);
      for (const [X, Y] of pts) { if (ramp) S.set(X, Y, ramp, !on(X, Y - 1) ? ramp.length - 1 : ramp.length - 2); else S.pix(X, Y, color); }
      break;
    }
    case 'chalk': { for (const [X, Y] of pts) { const h = hsh(X, Y, seed); if (h < 0.18) continue; S.set(X, Y, RAMP.chalk, h > 0.75 ? 2 : 1); } break; }
    case 'emb': { // embroidered thread: satin stitch tones, shadow under
      const T = ramp || RAMP.thread;
      for (const [X, Y] of pts) if (!on(X + 1, Y + 1) && S.has(X + 1, Y + 1)) S.shift(X + 1, Y + 1, -2);
      for (const [X, Y] of pts) S.set(X, Y, T, (X + Y) % 3 === 0 ? 3 : !on(X, Y - 1) ? 5 : 4);
      break;
    }
  }
  return m.w;
}
// lay out lines (strings or [[text, color], ...] segments) in a box; returns used height
// one recorded inscription as vector Alagard, in the style's own light: grooves, lips, cast shadows, leaf, char
function inkJob(g, J) {
  const { str, x, baseY, f, style, color, ramp, fill, under: U, w } = J; const T = (c, dx = 0, dy = 0, o = {}) => vecText(g, str, x + dx, baseY + dy, f, { color: c, width: w, ...o });
  const top = (r) => r[r.length - 1], lo = (r) => r[Math.min(1, r.length - 1)];
  switch (style) {
    case 'engrave': case 'enamel': case 'carve': { const R = U || RAMP.brass; T(top(R), 0.5, 0.6); T(R[0], 0, -0.35); T(fill ? fill[Math.min(2, fill.length - 1)] : style === 'carve' ? lo(R) : R[0]); break; }
    case 'gild': { const G = ramp || RAMP.gold; T('rgba(20,8,4,0.55)', 1, 1); const fs = g.fillStyle; void fs; T(G[4]); g.save(); g.beginPath(); const cap = (f.cap || 8) / (f.scale || 1) * (f.scale || 1); g.rect(x - 2, baseY - cap - 2, w + 4, cap * 0.45 + 2); g.clip(); T(G[5]); g.restore(); break; }
    case 'burn': T('rgba(70,24,6,0.45)', 0.6, 0.6); T(RAMP.char[1]); break;
    case 'chalk': T(RAMP.chalk[2]); break;
    case 'emb': { const R = ramp || RAMP.thread; T('rgba(0,0,0,0.35)', 0.7, 0.7); T(R[4]); break; }
    case 'paint': T('rgba(10,4,6,0.45)', 0.7, 0.7); T(ramp ? ramp[ramp.length - 2] : color); break;
    default: T(color); // ink, stamp
  }
}
export function inscribeLines(S, lines, box, f, style = 'ink', { align = 'center', valign = 'middle', lineH = null, color = '#2a160c', seed = 1, ramp = null, fill = null, fonts = null } = {}) {
  const arr = Array.isArray(lines) ? lines : [lines]; const fl = (i) => fontOf((fonts && fonts[i]) || f);
  const LH = (i) => lineH || fl(i).lineH; let total = 0; for (let i = 0; i < arr.length; i++) total += LH(i);
  let y = valign === 'top' ? box.y : valign === 'bottom' ? box.y + box.h - total : Math.round(box.y + (box.h - total) / 2);
  for (let i = 0; i < arr.length; i++) {
    const F = fl(i); const segs = typeof arr[i] === 'string' ? [[arr[i], color]] : arr[i]; const wsum = segs.reduce((s, [t]) => s + measure(t, F), 0);
    let x = align === 'left' ? box.x : align === 'right' ? box.x + box.w - wsum : Math.round(box.x + (box.w - wsum) / 2);
    const base = y + F.base + Math.round((LH(i) - F.lineH) / 2);
    for (const [t, c] of segs) { inscribe(S, t, x, base, F, style, { color: c || color, seed: seed + i, ramp, fill }); x += measure(t, F); }
    y += LH(i);
  }
  return total;
}

// ---------------------------------------------------------------- geometry: chamfered slabs with front-projected UVs
const geoCache = new Map();
export function outline(shape, w, h, c) {
  const W = w / 2, H = h / 2; c = Math.min(c, W * 0.9, H * 0.9);
  switch (shape) {
    case 'notch': { const n = Math.min(h * 0.32, 0.5); return [[-W + n, -H], [W - n, -H], [W, -H + n * 0.9], [W - n * 0.75, 0], [W, H - n * 0.9], [W - n, H], [-W + n, H], [-W, H - n * 0.9], [-W + n * 0.75, 0], [-W, -H + n * 0.9]]; }
    case 'tag': { const n = Math.min(w * 0.3, h * 0.3); return [[-W, -H + c], [-W + c, -H], [W - c, -H], [W, -H + c], [W, H - n], [W - n, H], [-W + n, H], [-W, H - n]]; }
    case 'arch': { const pts = [[-W, -H + c], [-W + c, -H], [W - c, -H], [W, -H + c], [W, H - h * 0.22]]; const ar = h * 0.22; for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; pts.push([Math.cos(a) * W, H - ar + Math.sin(a) * ar]); } pts.push([-W, H - ar]); return pts; }
    case 'shield': return [[0, -H], [W * 0.62, -H * 0.62], [W * 0.92, -H * 0.05], [W, H * 0.62], [W * 0.94, H], [-W * 0.94, H], [-W, H * 0.62], [-W * 0.92, -H * 0.05], [-W * 0.62, -H * 0.62]];
    case 'oct': { const k = Math.min(W, H) * 0.42; return [[-W + k, -H], [W - k, -H], [W, -H + k], [W, H - k], [W - k, H], [-W + k, H], [-W, H - k], [-W, -H + k]]; }
    case 'flag': { const n = w * 0.16; return [[-W, -H], [W, -H], [W - n, 0], [W, H], [-W, H]]; }
    case 'swallow': { const n = h * 0.22; return [[-W, -H], [0, -H + n], [W, -H], [W, H], [-W, H]]; }
    default: return [[-W + c, -H], [W - c, -H], [W, -H + c], [W, H - c], [W - c, H], [-W + c, H], [-W, H - c], [-W, -H + c]];
  }
}
// round every corner of a polygon with a small fillet arc (smooth silhouettes, never faceted)
export function fillet(pts, r, seg = 4) {
  if (r <= 0) return pts; const out = []; const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const v1x = a[0] - p[0], v1y = a[1] - p[1], v2x = b[0] - p[0], v2y = b[1] - p[1]; const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
    const rr = Math.min(r, l1 * 0.45, l2 * 0.45); if (rr < 1e-4) { out.push(p); continue; }
    const s1 = [p[0] + v1x / l1 * rr, p[1] + v1y / l1 * rr], s2 = [p[0] + v2x / l2 * rr, p[1] + v2y / l2 * rr];
    for (let k = 0; k <= seg; k++) { const t = k / seg, u = 1 - t; out.push([u * u * s1[0] + 2 * u * t * p[0] + t * t * s2[0], u * u * s1[1] + 2 * u * t * p[1] + t * t * s2[1]]); }
  }
  return out;
}
export function slab(w, h, d, { shape = 'rect', cut = 0.12, bevel = 0.05, round: rnd = null } = {}) {
  const key = `${shape}|${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${cut}|${bevel}|${rnd}`; let g = geoCache.get(key); if (g) return g;
  const base = shape === 'rect' ? outline('rect', w, h, 0) : outline(shape, w, h, cut);
  const pts = fillet(base, rnd ?? (shape === 'rect' ? Math.max(cut, 0.06) : Math.max(0.04, Math.min(w, h) * 0.06)), shape === 'rect' ? 6 : 3);
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const b = Math.min(bevel, d * 0.45);
  const ex = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, d - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 4, steps: 1 });
  ex.translate(0, 0, -d / 2 + b);
  g = splitFront(ex, w, h); geoCache.set(key, g); return g;
}
// smooth vertex normals across coincident vertices whose faces meet under the crease angle
export function creaseNormals(geo, crease = Math.PI / 3) {
  const pos = geo.attributes.position; const n = pos.count; const fn = new Float32Array(n * 3); const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2); const nn = c.sub(b).cross(a.sub(b)); for (let k = 0; k < 3; k++) fn.set([nn.x, nn.y, nn.z], (i + k) * 3); }
  const map = new Map(); const key = (i) => `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
  for (let i = 0; i < n; i++) { const k = key(i); let l = map.get(k); if (!l) map.set(k, (l = [])); l.push(i); }
  const out = new Float32Array(n * 3); const cosC = Math.cos(crease);
  for (const l of map.values()) for (const i of l) {
    const ix = fn[i * 3], iy = fn[i * 3 + 1], iz = fn[i * 3 + 2]; const il = Math.hypot(ix, iy, iz) || 1; let sx = 0, sy = 0, sz = 0;
    for (const j of l) { const jx = fn[j * 3], jy = fn[j * 3 + 1], jz = fn[j * 3 + 2]; const jl = Math.hypot(jx, jy, jz) || 1; if ((ix * jx + iy * jy + iz * jz) / (il * jl) >= cosC) { sx += jx; sy += jy; sz += jz; } }
    const L = Math.hypot(sx, sy, sz) || 1; out.set([sx / L, sy / L, sz / L], i * 3);
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return geo;
}
// regroup a non-indexed geometry: group 0 = faces looking forward (planar XY UV over w x h), group 1 = sides (world-unit UV)
export function splitFront(geo, w, h) {
  geo = geo.index ? geo.toNonIndexed() : geo; creaseNormals(geo, Math.PI / 3.2);
  const pos = geo.attributes.position, nrm = geo.attributes.normal, uv = geo.attributes.uv; const n = pos.count / 3; const front = [], side = [];
  const fn = new THREE.Vector3(), a = new THREE.Vector3(), b2 = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < n; i++) { a.fromBufferAttribute(pos, i * 3); b2.fromBufferAttribute(pos, i * 3 + 1); c.fromBufferAttribute(pos, i * 3 + 2); fn.subVectors(c, b2).cross(a.clone().sub(b2)).normalize(); (fn.z > 0.25 ? front : side).push(i); }
  const P2 = new Float32Array(pos.count * 3), N2 = new Float32Array(pos.count * 3), U2 = new Float32Array(pos.count * 2); let k = 0;
  const put = (tri, planar) => { for (let j = 0; j < 3; j++) { const s = tri * 3 + j; const x = pos.getX(s), y = pos.getY(s), z = pos.getZ(s); P2.set([x, y, z], k * 3); N2.set([nrm.getX(s), nrm.getY(s), nrm.getZ(s)], k * 3); if (planar) U2.set([x / w + 0.5, y / h + 0.5], k * 2); else { const nx = Math.abs(nrm.getX(s)); U2.set([nx > 0.7 ? y : x, z], k * 2); } k++; } };
  front.forEach((t) => put(t, true)); side.forEach((t) => put(t, false));
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P2, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N2, 3)); out.setAttribute('uv', new THREE.BufferAttribute(U2, 2));
  out.addGroup(0, front.length * 3, 0); out.addGroup(front.length * 3, side.length * 3, 1); out.computeBoundingSphere(); out.computeBoundingBox(); return out;
}
// paper: a thin sheet with gentle curl (bends in z along x and y), double sided
const sheetCache = new Map();
export function sheet(w, h, { curl = 0.12, sag = 0.05, segX = 16, segY = 10 } = {}) {
  const key = `${w.toFixed(3)}|${h.toFixed(3)}|${curl}|${sag}|${segX}|${segY}`; let g = sheetCache.get(key); if (g) return g;
  g = new THREE.PlaneGeometry(w, h, segX, segY); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w * 2, v = p.getY(i) / h * 2; p.setZ(i, curl * (u * u) * 0.5 + sag * (v * v) * 0.5 - curl * 0.25 + Math.sin(u * 3.1 + v * 2.3) * 0.012); }
  g.computeVertexNormals(); sheetCache.set(key, g); return g;
}
export function mesh(geo, mats, parent, { cast = true, recv = true, ink = 0 } = {}) { const m = new THREE.Mesh(geo, mats); m.castShadow = cast; m.receiveShadow = recv; if (parent) parent.add(m); if (ink) inkHull(m, ink); return m; }

// turned wood / brass parts (rollers, finials, knobs, bezels, domes): lathe from a profile of [r, y] pairs, the profile
// smoothed through a centripetal Catmull-Rom spline and swept with enough segments to read as a real turned object
const latheCache = new Map();
export function turned(profile, sides = 32, { smooth = true, sub = 4 } = {}) {
  sides = Math.max(sides, 28);
  const key = JSON.stringify(profile) + sides + smooth + sub; let g = latheCache.get(key); if (g) return g;
  let pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y));
  if (smooth && pts.length > 2) { const cv = new THREE.SplineCurve(pts); pts = cv.getPoints(pts.length * sub).map((p) => new THREE.Vector2(Math.max(0.0001, p.x), p.y)); }
  // face outward whatever order the profile was written in (closing the profile through the axis gives its winding)
  { const poly = [new THREE.Vector2(0, pts[0].y), ...pts, new THREE.Vector2(0, pts[pts.length - 1].y)]; let A = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; A += p.x * q.y - q.x * p.y; } if (A < 0) pts.reverse(); }
  g = new THREE.LatheGeometry(pts, sides); g.computeVertexNormals(); latheCache.set(key, g); return g;
}
const flatMats = new Map();
export function plainMat(kind) { // ramp-coloured cel material for turned parts (wood or metal), with a tiny banded texture
  if (flatMats.has(kind)) return flatMats.get(kind);
  const S = new Surf(8, 16); const R = { walnut: RAMP.walnut, oak: RAMP.oak, brass: RAMP.brass, iron: RAMP.iron, gold: RAMP.gold, rope: RAMP.rope, wax: RAMP.wax, leather: RAMP.leather, ivory: RAMP.ivory, glass: RAMP.verd }[kind] || RAMP.walnut;
  const metal = ['brass', 'iron', 'gold'].includes(kind);
  S.rect(0, 0, 8, 16, R, (x, y) => (metal ? 3 + (y % 8 === 0 ? 1 : 0) : kind === 'rope' ? 3 + (((x + y) % 4 < 2) ? 1 : -1) : 2 + (((y + x * 3) % 5 === 0) ? 1 : 0) - (hash2(x, y, 3) > 0.8 ? 1 : 0)));
  const m = toon({ map: pxTex(S.toCanvas(), { repeat: true }), metal }); m.userData.own = false;
  flatMats.set(kind, m); return m;
}
export const ROLLER = (L, r = 0.14) => turned([[0, -L / 2 - 0.22], [r * 0.9, -L / 2 - 0.2], [r * 1.25, -L / 2 - 0.12], [r * 0.7, -L / 2 - 0.04], [r, -L / 2], [r, L / 2], [r * 0.7, L / 2 + 0.04], [r * 1.25, L / 2 + 0.12], [r * 0.9, L / 2 + 0.2], [0, L / 2 + 0.22]], 28, { smooth: false });
export const TACK = () => turned([[0, 0.09], [0.1, 0.075], [0.13, 0.03], [0.12, 0], [0.02, 0], [0.02, -0.12], [0, -0.13]], 24);

// ---------------------------------------------------------------- springy bodies
// group (placed by the owner) > pivot (tilts toward the pointer, squashes when pressed, wobbles when kicked)
const _w = new THREE.Vector3();
export class Body {
  constructor() {
    this.group = new THREE.Group(); this.pivot = new THREE.Group(); this.group.add(this.pivot);
    this.tx = new Spring(0, 14, 0.42); this.ty = new Spring(0, 14, 0.42); this.rz = new Spring(0, 11, 0.22); this.lift = new Spring(0, 16, 0.5); this.sq = new Spring(0, 26, 0.32); this.pop = new Spring(1, 15, 0.42);
    this.hover = false; this.tiltK = 0.07; this.hoverLift = 0.35; this.restRz = 0;
  }
  kick(k = 1) { this.rz.kick(k * 2.2 * (Math.random() < 0.5 ? -1 : 1)); this.pop.kick(k * 1.4); }
  squash(k = 1) { this.sq.kick(-k * 9); this.rz.kick((Math.random() - 0.5) * 3 * k); }
  updateBody(dt, ptr) {
    if (this.hover && ptr) { this.group.getWorldPosition(_w); this.tx.target = Math.max(-0.35, Math.min(0.35, -(ptr.y - _w.y) * this.tiltK)); this.ty.target = Math.max(-0.45, Math.min(0.45, (ptr.x - _w.x) * this.tiltK)); }
    else { this.tx.target = 0; this.ty.target = 0; }
    this.lift.target = this.hover ? this.hoverLift : 0; this.rz.target = this.restRz;
    for (const s of [this.tx, this.ty, this.rz, this.lift, this.sq, this.pop]) s.update(dt);
    const sq = this.sq.value * 0.04; const p = Math.max(0.001, this.pop.value);
    this.pivot.rotation.set(this.tx.value, this.ty.value, this.rz.value * 0.05); this.pivot.position.z = this.lift.value;
    this.pivot.scale.set(p * (1 - sq * 0.5), p * (1 - sq * 0.5), p * (1 + sq * 2.2));
  }
}

// ---------------------------------------------------------------- the UI scene's light rig (shared by every screen)
export function uiRig(engine) {
  const sc = engine.ui.scene; if (sc.userData.rig) return sc.userData.rig; TEXQ.aniso = engine.renderer?.capabilities?.getMaxAnisotropy?.() || 8;
  const g = new THREE.Group(); g.name = 'ui-rig';
  const key = new THREE.DirectionalLight(0xfff6ec, 2.0); // (remake) neutral, even UI light: a soft key and ambient, a faint rim key.position.set(-8, 12, 30); key.castShadow = true; key.shadow.mapSize.set(2048, 1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -34, right: 34, top: 20, bottom: -20, near: 1, far: 80 }); key.target.position.set(0, 0, 0); g.add(key, key.target);
  const amb = new THREE.AmbientLight(0xfff6ea, 1.35); g.add(amb);
  const rim = new THREE.DirectionalLight(0xffe8cc, 0.25); rim.position.set(14, 8, 6); g.add(rim);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(160, 100), new THREE.ShadowMaterial({ opacity: 0.32 })); catcher.position.z = -2; catcher.receiveShadow = true; g.add(catcher);
  sc.add(g); sc.userData.rig = { group: g, key, amb, rim, catcher }; return sc.userData.rig;
}

export function paperMat() { return toon({ alphaTest: 0.5, side: THREE.DoubleSide, color: LK * 0.98 }); }

// ---------------------------------------------------------------- ink outlines for the UI scene (the world InkPass skips it)
// inverted hull: a back-face shell pushed out along averaged normals, drawn in near-black plum ink
export const INK = new THREE.MeshBasicMaterial({ color: 0x120a10, side: THREE.BackSide, toneMapped: false });
const hullCache = new WeakMap(); const EMPTY_GEO = new THREE.BufferGeometry();
export function hullGeo(geo, t) {
  if (!geo.attributes.position) return EMPTY_GEO;
  let per = hullCache.get(geo); if (!per) hullCache.set(geo, (per = new Map())); let h = per.get(t); if (h) return h;
  const src = geo.index ? geo.toNonIndexed() : geo; const pos = src.attributes.position; const n = pos.count; const acc = new Map();
  const key = (i) => `${Math.round(pos.getX(i) * 1e3)},${Math.round(pos.getY(i) * 1e3)},${Math.round(pos.getZ(i) * 1e3)}`; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i + 2 < n; i += 3) { a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2); const nn = c.clone().sub(b).cross(a.clone().sub(b)); const L = nn.length(); if (L < 1e-9) continue; nn.divideScalar(L); for (let k = 0; k < 3; k++) { const kk = key(i + k); const v = acc.get(kk) || acc.set(kk, new THREE.Vector3()).get(kk); v.add(nn); } }
  const out = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = acc.get(key(i)); const nn = v ? v.clone().normalize() : new THREE.Vector3(); out.set([pos.getX(i) + nn.x * t, pos.getY(i) + nn.y * t, pos.getZ(i) + nn.z * t], i * 3); }
  h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(out, 3)); h.computeBoundingSphere(); per.set(t, h); return h;
}
export function inkHull(m, t = 0.04) {
  const hull = new THREE.Mesh(hullGeo(m.geometry, t), INK); hull.castShadow = false; hull.receiveShadow = false; hull.frustumCulled = false; hull.raycast = () => {};
  hull.onBeforeRender = () => { const g = hullGeo(m.geometry, t); if (hull.geometry !== g) hull.geometry = g; }; m.add(hull); m.userData.hull = hull; return m;
}


// place an object at depth z so it projects where (x, y) would on the z=0 UI plane (UI camera at z=40)
export function uiPos(o, x, y, z = 1) { const k = (40 - z) / 40; o.position.set(x * k, y * k, z); return o; }

// free the GPU copies of textures / materials this toolkit created under a root (shared ramps and cached geometry stay;
// a cached texture that is used again later is simply re-uploaded)
export function disposeTree(root) {
  root.traverse((o) => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (!m?.userData?.own) continue; m.map?.dispose(); m.dispose(); } });
}

// ---------------------------------------------------------------- illuminated manuscript work (gold leaf, vines, drop caps, marginalia)
export function goldRule(S, x0, y, x1) { for (let x = x0; x <= x1; x++) { S.set(x, y, RAMP.gold, (x % 5 === 0) ? 5 : 4); S.set(x, y + 1, RAMP.gold, 2); } }
// a green vine with leaves, red berries and gold bezants climbing inside a gold-ruled frame
export function vineBorder(S, x0, y0, w, h, { inset = 4, seed = 3 } = {}) {
  const X0 = x0 + inset, Y0 = y0 + inset, X1 = x0 + w - 1 - inset, Y1 = y0 + h - 1 - inset; const G = GR.leaf;
  goldRule(S, X0, Y0, X1); goldRule(S, X0, Y1 - 1, X1); for (let y = Y0; y < Y1; y++) { S.set(X0, y, RAMP.gold, 4); S.set(X0 + 1, y, RAMP.gold, 2); S.set(X1 - 1, y, RAMP.gold, 4); S.set(X1, y, RAMP.gold, 2); }
  const run = (pts) => { // stem along a polyline of [u, x, y] samples, leaves alternate sides
    pts.forEach(([u, x, y, nx, ny], i) => { const o = Math.round(Math.sin(u * 0.35 + seed) * 1.6); const X = Math.round(x + nx * o), Y = Math.round(y + ny * o); S.set(X, Y, G, 2);
      if (i % 9 === 0) { const sd = (i / 9) % 2 ? 1 : -1; for (const [a, b, t] of [[1, 0, 3], [2, 0, 4], [1, 1, 3], [2, 1, 3], [3, 1, 4], [2, 2, 2]]) S.set(X + nx * sd * (a) + (nx ? 0 : b * sd), Y + ny * sd * (a) + (ny ? 0 : b * sd), G, t); }
      if (i % 23 === 11) { S.set(X + 1, Y - 1, RAMP.wax, 3); S.set(X + 2, Y - 1, RAMP.wax, 2); S.set(X + 1, Y - 2, RAMP.wax, 4); }
      if (i % 31 === 20) for (const [a, b, t] of [[0, 0, 4], [1, 0, 3], [0, 1, 3], [1, 1, 2]]) S.set(X - nx * 3 + a, Y - ny * 3 + b, RAMP.gold, t); });
  };
  const side = []; for (let y = Y0 + 4; y < Y1 - 4; y++) side.push([y, X0 + 5, y, 1, 0]); run(side);
  const side2 = []; for (let y = Y0 + 4; y < Y1 - 4; y++) side2.push([y + 7, X1 - 5, y, -1, 0]); run(side2);
  const bot = []; for (let x = X0 + 8; x < X1 - 8; x++) bot.push([x, x, Y1 - 5, 0, -1]); run(bot);
}
// illuminated initial: gold-leaf frame, coloured field with white filigree, the letter in raised gold
export function dropCap(S, x, y, size, letter, { field = GR.blue, seed = 1 } = {}) {
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const e = Math.min(i, j, size - 1 - i, size - 1 - j);
    if (e < 3) S.set(x + i, y + j, RAMP.gold, e === 0 ? (i === 0 || j === 0 ? 5 : 1) : e === 1 ? 4 : 2);
    else S.set(x + i, y + j, field, ((i + j) % 6 === 0 && (i * 3 + j) % 4 === 0) ? 4 : (fbm(i * 0.2, j * 0.2, seed) > 0.6 ? 3 : 2));
  }
  for (let k = 0; k < size - 8; k += 3) { S.set(x + 4 + k, y + size - 5 - Math.round(Math.sin(k * 0.5) * 1.5), field, 5); }
  const f = size >= 44 ? 'cap' : 'title'; const F = FONT[f]; const m = runMask(letter, F); const lx = x + Math.round((size - m.w) / 2), by = y + Math.round(size / 2 + (F.base - F.lineH / 2)) + (f === 'cap' ? 3 : 1);
  inscribe(S, letter, lx, by, f, 'gild', { ramp: RAMP.gold });
}
// marginalia: little ink doodles a bored monk would draw (manicule, snail knight's snail, apple, vine curl)
const DOODLES = {
  manicule: ['##..............', '#.#####.........', '#......#######..', '#.............##', '#......#######..', '#.....#.........', '#......####.....', '#.##...#........', '##..###.........'],
  snail: ['....####......', '...#....#.....', '..#..##..#....', '..#.#..#.#....', '..#.#.##.#..#.', '..#..#..#..#..', '#..#....#.#...', '.###########..'],
  apple: ['....#....', '....#.##.', '..##.#...', '.#.....#.', '#.......#', '#.......#', '#.......#', '.#.....#.', '..#.#.#..', '...#.#...'],
  curl: ['......##........', '....##..#.......', '...#..#..#..##..', '...#.#...#.#..#.', '....#...#..#.#..', '#......#....#...', '.######.........'],
};
export function doodle(S, name, x, y, color = '#4a2c1a') { const g = DOODLES[name]; if (!g) return; g.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') S.pix(x + i, y + j, color); }); if (name === 'apple') { S.pix(x + 6, y + 1, '#3e6a22'); S.pix(x + 7, y + 1, '#3e6a22'); S.pix(x + 3, y + 5, '#9e2218'); S.pix(x + 3, y + 6, '#9e2218'); } }

// ---------------------------------------------------------------- the Blender-made HUD shells (tools/blender/ui_hud.py)
// One hud.glb (in assets/models/ui/pack.b64.json): the walnut-and-brass frames of the hourglass, thermometer, jar seal,
// backpack, card tray and cartouche bezels. Each class builds its procedural stand-in first and swaps the model in when
// the pack arrives: hudModel(name, (mesh) => ...) hands over a fresh, faceted, cel-lit, ink-outlined clone.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
let HUDP = null;
function hudPack() {
  return (HUDP ??= fetch(new URL('../../assets/models/ui/pack.b64.json', import.meta.url).href).then((r) => r.json()).then((j) => {
    const s = atob(j['hud.glb']); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return new Promise((res, rej) => new GLTFLoader().parse(u.buffer, '', res, rej));
  }).then((g) => { const N = {}; g.scene.traverse((o) => { if (!o.isMesh) return;
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; geo.computeVertexNormals(); geo.computeBoundingSphere(); // faceted: every triangle its own normal
    const map = o.material.map; if (map) { map.magFilter = THREE.NearestFilter; map.minFilter = THREE.NearestMipmapLinearFilter; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true; }
    N[o.name] = { geo, mat: toon({ map, color: LK }) }; }); return N; }).catch((e) => { console.warn('hud models', e); return {}; }));
}
export function hudModel(name, fn, ink = 0.022) {
  hudPack().then((N) => { const n = N[name]; if (!n) return; const m = new THREE.Mesh(n.geo, n.mat); m.castShadow = true; m.receiveShadow = true; if (ink) inkHull(m, ink); fn(m); });
}
