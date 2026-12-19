// CARD FACES (user 2026-12-19: back to the OLD hand-built 2D pixel-art cards, improved). Everything is drawn on the
// 120 x 168 art grid as palette-indexed pixel art and blown up with nearest filtering: the carved brass frame with its
// enamel channel, swallowtail ribbon, medallions and parchment rules leaf (trimmed by rarity: leaf, folio, grimoire,
// spell), and a STATIC hand-pixelled illustration in the window (a subject on a nature or space backdrop). The face is
// then aged like an old book page and lettered in high-resolution Alagard.
// Sections: kit (sprite + shading tools), pal (ramps), magic (glow / runes / law sigils), subjects (the objects),
// backdrops (meadow, sea, valley, night, nebula, galaxy, planet, deep field), frame, powers, overlays (Spell cards),
// later subjects (every card added after the old set), the face, the rules text.
import { BASICS, POWERS, KIND_LABEL, cardRarity, FORM_NAME } from '../game/data/cards.js';
import { describeAttack } from '../game/combos.js';
import { roman, hashString } from '../core/util.js';
import { setIconRenderer } from './icon3d.js';
import { makeNoise } from './pixel.js';

// ======================================================================== kit
// Card-art pixel kit. Every illustration is a small palette-indexed sprite built from designed shapes:
// silhouettes are polygons / ellipses placed by hand, light comes from the top-left in hard bands
// (no gradients, no dithering), outlines are darker tints of the local colour, and orphan pixels are
// cleaned before hand-placed details (glints, speckles, grain) go on top.

// ---------- colour helpers ----------
const RAMP_OF = new Map(); // colour -> [ramp, index]
function ramp(...cols) { cols.forEach((c, i) => { if (!RAMP_OF.has(c)) RAMP_OF.set(c, [cols, i]); }); return cols; }
const rampOf = (c) => RAMP_OF.get(c);
// one step darker / lighter within the colour's ramp
function dk(c, n = 1) { const r = RAMP_OF.get(c); if (!r) return c; return r[0][Math.max(0, r[1] - n)]; }
function lt(c, n = 1) { const r = RAMP_OF.get(c); if (!r) return c; return r[0][Math.min(r[0].length - 1, r[1] + n)]; }

// ---------- the illustrator's hand: seeded value noise and the pen's WOBBLE ----------
// While an illustration is drawn (see illustration()), WARP holds a slow seeded wobble: every shape test below reads
// its pixel through it, so circles go lumpy, straight edges bow a hair and no two cards come out of one mould.
const hh = (x, y, s) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vn(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const a = hh(xi, yi, s), b = hh(xi + 1, yi, s), c = hh(xi, yi + 1, s), d = hh(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
let WARP = null; // { s: seed, X / Y: offset tables over [-WO, WN - WO) cells, a: amplitude }
const WO = 40, WN = 200;
function makeWarp(seed, a = 1.0, f = 1 / 9) {
  const X = new Float32Array(WN * WN), Y = new Float32Array(WN * WN);
  for (let j = 0; j < WN; j++) for (let i = 0; i < WN; i++) { const x = i - WO, y = j - WO; X[j * WN + i] = (vn(x * f, y * f, seed) - 0.5) * 2 * a + (vn(x * f * 2.3, y * f * 2.3, seed + 7) - 0.5) * a * 0.5; Y[j * WN + i] = (vn(x * f + 31.7, y * f + 17.3, seed + 1) - 0.5) * 2 * a + (vn(x * f * 2.3 + 9, y * f * 2.3 + 4, seed + 8) - 0.5) * a * 0.5; }
  return { s: seed, X, Y, a };
}
const wIdx = (x, y) => { const i = Math.round(x) + WO, j = Math.round(y) + WO; return i >= 0 && j >= 0 && i < WN && j < WN ? j * WN + i : -1; };
const wx = (x, y) => { if (!WARP) return x; const k = wIdx(x, y); return k < 0 ? x : x + WARP.X[k]; };
const wy = (x, y) => { if (!WARP) return y; const k = wIdx(x, y); return k < 0 ? y : y + WARP.Y[k]; };

// ---------- shape tests (pixel centres, read through the pen's wobble) ----------
const ell = (cx, cy, rx, ry = rx) => (x, y) => { if (WARP) { const k = wIdx(x, y); if (k >= 0) { const X = x + WARP.X[k]; y += WARP.Y[k]; x = X; } } const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; return dx * dx + dy * dy <= 1; };
const box = (x0, y0, w, h) => (x, y) => { if (WARP) { const k = wIdx(x, y); if (k >= 0) { const X = Math.round(x + WARP.X[k] * 0.6); y = Math.round(y + WARP.Y[k] * 0.6); x = X; } } return x >= x0 && y >= y0 && x < x0 + w && y < y0 + h; };
function poly(pts) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [a, b] of pts) { if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; }
  x0 -= 3; y0 -= 3; x1 += 2; y1 += 2; // the pen never wobbles further than this: everything outside is out at once
  return (x, y) => {
    if (x < x0 || y < y0 || x > x1 || y > y1) return false;
    if (WARP) { const k = wIdx(x, y); if (k >= 0) { const X = x + WARP.X[k]; y += WARP.Y[k]; x = X; } }
    const px = x + 0.5, py = y + 0.5; let ins = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  };
}
const and = (...f) => (x, y) => f.every((g) => g(x, y));
const or = (...f) => (x, y) => f.some((g) => g(x, y));
const not = (f) => (x, y) => !f(x, y);
const half = (nx, ny, c) => (x, y) => (x + 0.5) * nx + (y + 0.5) * ny < c; // half-plane
// thick segment
const seg = (x0, y0, x1, y1, r) => (x, y) => {
  if (WARP) { const k = wIdx(x, y); if (k >= 0) { const X = x + WARP.X[k] * 0.8; y += WARP.Y[k] * 0.8; x = X; } }
  const px = x + 0.5, py = y + 0.5, dx = x1 - x0, dy = y1 - y0; const L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / L)); const ex = x0 + dx * t - px, ey = y0 + dy * t - py;
  return ex * ex + ey * ey <= r * r;
};

// ---------- sprite ----------
class Spr {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
  ok(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(x, y) { x = Math.floor(x); y = Math.floor(y); return this.ok(x, y) ? this.d[y * this.w + x] : null; }
  px(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (c && this.ok(x, y)) this.d[y * this.w + x] = c; return this; }
  del(x, y) { x = Math.floor(x); y = Math.floor(y); if (this.ok(x, y)) this.d[y * this.w + x] = null; return this; }
  // paint every pixel passing test; c = colour or (x, y, old) => colour
  fill(test, c) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (test(x, y)) { const v = typeof c === 'function' ? c(x, y, this.d[y * this.w + x]) : c; if (v) this.d[y * this.w + x] = v; }
    return this;
  }
  // paint only over pixels that are already opaque (clip to the current silhouette)
  over(test, c) { return this.fill((x, y) => this.d[y * this.w + x] && test(x, y), c); }
  // recolour existing pixels of colour `from` (string or array) inside test
  swap(test, map) { for (let i = 0; i < this.d.length; i++) { const v = this.d[i]; if (v && map[v] !== undefined && test(i % this.w, (i / this.w) | 0)) this.d[i] = map[v]; } return this; }
  rect(x0, y0, w, h, c) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.px(x, y, c); return this; }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1; let err = dx + dy;
    for (;;) { this.px(x0, y0, typeof c === 'function' ? c(x0, y0) : c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
    return this;
  }
  // stamp a string grid; pal maps chars to colours (missing / '.' / ' ' = transparent)
  grid(rows, pal, ox = 0, oy = 0, flip = false) {
    const w = Math.max(...rows.map((r) => r.length));
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) { const c = pal[rows[y][x]]; if (c) this.px(ox + (flip ? w - 1 - x : x), oy + y, c); }
    return this;
  }
  mask() { const m = this.d.map((v) => !!v); const w = this.w, h = this.h; return (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x]; }
  copy() { const s = new Spr(this.w, this.h); s.d = this.d.slice(); return s; }
  // tinted outline: each transparent pixel touching the sprite takes a dark tint of its neighbour.
  // lit sides (top/left) get the softer ramp[1] tint, shadow sides ramp[0]; `col` forces one colour.
  outline({ col = null, soft = true, diag = false, only = null } = {}) {
    const src = this.d.slice(), W = this.w, H = this.h; const at = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? src[y * W + x] : null);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (src[y * W + x]) continue;
      const shadowN = at(x, y - 1) || at(x - 1, y), litN = at(x, y + 1) || at(x + 1, y);
      let n = shadowN || litN; const litSide = !shadowN && !!litN;
      if (!n && diag) n = at(x - 1, y - 1) || at(x + 1, y - 1) || at(x - 1, y + 1) || at(x + 1, y + 1);
      if (!n) continue; if (only && !only(x, y)) continue;
      let c = col; if (!c) { const r = RAMP_OF.get(n); c = r ? r[0][soft && litSide ? 1 : 0] : '#1a0c14'; }
      this.d[y * W + x] = c;
    }
    return this;
  }
  // inner outline: darken the sprite's own edge pixels (used on top of an outer outline for weight)
  innerEdge(test = () => true, steps = 1) {
    const src = this.d.slice(), W = this.w, H = this.h; const op = (x, y) => x >= 0 && y >= 0 && x < W && y < H && src[y * W + x];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (src[y * W + x] && test(x, y) && (!op(x + 1, y) || !op(x, y + 1))) this.d[y * W + x] = dk(src[y * W + x], steps);
    return this;
  }
  // remove orphan pixels: a pixel with no same-coloured 4-neighbour takes its most common neighbour colour
  clean(test = () => true, passes = 1) {
    const W = this.w, H = this.h;
    for (let p = 0; p < passes; p++) {
      const src = this.d.slice();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const c = src[y * W + x]; if (!c || !test(x, y)) continue;
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => (x + a >= 0 && y + b >= 0 && x + a < W && y + b < H ? src[(y + b) * W + x + a] : null));
        if (nb.some((v) => v === c)) continue;
        const cnt = {}; let best = null, bn = 0;
        for (const v of nb) if (v) { cnt[v] = (cnt[v] || 0) + 1; if (cnt[v] > bn) { bn = cnt[v]; best = v; } }
        if (best && nb.filter(Boolean).length >= 3) this.d[y * W + x] = best;
      }
    }
    return this;
  }
  flipX() { const s = new Spr(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) s.d[y * this.w + x] = this.d[y * this.w + this.w - 1 - x]; return s; }
  // draw into another Spr (or anything with px) at an offset
  draw(dst, ox = 0, oy = 0, map = null) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { let c = this.d[y * this.w + x]; if (c) { if (map) c = map(c, x, y); if (c) dst.px(ox + x, oy + y, c); } } return dst; }
  bounds() { let x0 = this.w, y0 = this.h, x1 = -1, y1 = -1; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.d[y * this.w + x]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 }; }
}

// ---------- light ----------
const LV = (() => { const v = [-0.62, -0.72, 0.62]; const l = Math.hypot(...v); return v.map((a) => a / l); })();
// the hand's terminator: while drawing an illustration, light bands break into hand-placed clusters (a seeded blotchy
// offset on the light term, about two pixels across), never the clean concentric rings of a computed sphere
const jit = (x, y) => (WARP ? (vn(x * 0.42, y * 0.42, WARP.s + 5) - 0.5) * 0.26 + (hh(x >> 1, y >> 1, WARP.s + 6) - 0.5) * 0.08 : 0);
// tone from a lambert term using thresholds (ascending), returns 0..thr.length
const band = (l, thr) => { let i = 0; while (i < thr.length && l >= thr[i]) i++; return i; };

// shade an ellipsoid-ish volume inside `test` with ramp tones r[lo..hi]; thresholds tuned for crisp crescents.
// rim: reflected light on the shadow-side rim; returns the Spr.
function orb(s, test, cx, cy, rx, ry, r, { lo = 1, hi = 5, thr = null, rim = true, squash = 1, light = LV } = {}) {
  const n = hi - lo; const T = thr || [[], [0], [-0.05, 0.6], [-0.1, 0.35, 0.75], [-0.2, 0.2, 0.55, 0.82], [-0.3, 0.05, 0.38, 0.66, 0.87]][n] || [-0.2, 0.2, 0.55, 0.82];
  s.fill((x, y) => test(x, y), (x, y) => {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; const d2 = Math.min(1, dx * dx + dy * dy); const nz = Math.sqrt(1 - d2) * squash;
    const L = Math.hypot(dx, dy, nz) || 1; const l = (dx * light[0] + dy * light[1] + nz * light[2]) / L + jit(x, y);
    let t = lo + band(l, T);
    if (rim && d2 > 0.8 && dx * light[0] + dy * light[1] < -0.55 && t <= lo + 1) t = lo + 1;
    return r[Math.min(hi, t)];
  });
  return s;
}

// height-field volume for arbitrary silhouettes: edges round over `round` px, plateau stays flat.
function vol(s, test, r, { lo = 1, hi = 5, round = 6, thr = null, smooth = 2, rim = true, bias = 0, light = LV } = {}) {
  const W = s.w, H = s.h; const inside = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) inside[y * W + x] = test(x, y) ? 1 : 0;
  const edge = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!inside[y * W + x]) { const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const X = x + a, Y = y + b; return X >= 0 && Y >= 0 && X < W && Y < H && inside[Y * W + X]; }); if (nb) edge.push([x + 0.5, y + 0.5]); }
  // also treat the sprite border as outside
  for (let x = -1; x <= W; x++) { edge.push([x + 0.5, -0.5]); edge.push([x + 0.5, H + 0.5]); } for (let y = 0; y < H; y++) { edge.push([-0.5, y + 0.5]); edge.push([W + 0.5, y + 0.5]); }
  let h = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside[y * W + x]) {
    let m = 1e9; for (const [ex, ey] of edge) { const d = (ex - x - 0.5) ** 2 + (ey - y - 0.5) ** 2; if (d < m) m = d; }
    const d = Math.sqrt(m); const t = Math.min(1, d / round); h[y * W + x] = round * Math.sqrt(1 - (1 - t) * (1 - t));
  }
  for (let k = 0; k < smooth; k++) { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let a = 0, c = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H) { a += h[Y * W + X]; c++; } } o[y * W + x] = inside[y * W + x] ? a / c : 0; } h = o; }
  const n = hi - lo; const T = thr || [[], [0.2], [0.15, 0.75], [0.1, 0.5, 0.85], [-0.05, 0.35, 0.65, 0.9], [-0.2, 0.15, 0.45, 0.72, 0.92]][n];
  const H0 = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? h[y * W + x] : 0);
  s.fill((x, y) => inside[y * W + x], (x, y) => {
    const gx = (H0(x + 1, y) - H0(x - 1, y)) / 2, gy = (H0(x, y + 1) - H0(x, y - 1)) / 2; const nx = -gx, ny = -gy, nz = 1; const L = Math.hypot(nx, ny, nz);
    const l = (nx * light[0] + ny * light[1] + nz * light[2]) / L + bias + jit(x, y);
    let t = lo + band(l, T);
    if (rim && (nx * light[0] + ny * light[1]) / L < -0.45 && h[y * W + x] < 1.2 && t <= lo + 1) t = lo + 1;
    return r[Math.min(hi, t)];
  });
  return s;
}

// flat-shaded facet: polygon in a single tone
const facet = (s, pts, c) => s.fill(poly(pts), c);

// cylinder banding across x (vertical cylinder) or y; table of tone indices from the lit edge to the dark edge
function cylX(s, test, x0, x1, r, table = [2, 4, 5, 4, 3, 3, 2, 2, 1]) {
  return s.fill(test, (x) => { const u = (x + 0.5 - x0) / Math.max(1, x1 - x0); return r[table[Math.max(0, Math.min(table.length - 1, Math.floor(u * table.length)))]]; });
}
function cylY(s, test, y0, y1, r, table = [2, 4, 5, 4, 3, 3, 2, 2, 1]) {
  return s.fill(test, (x, y) => { const u = (y + 0.5 - y0) / Math.max(1, y1 - y0); return r[table[Math.max(0, Math.min(table.length - 1, Math.floor(u * table.length)))]]; });
}

// small hand-made glints
const GLINT = {
  dot: ['w'],
  small: ['.w.', 'www', '.w.'],
  star: ['..w..', '..w..', 'wwWww', '..w..', '..w..'],
  big: ['...w...', '...w...', '..wWw..', 'wwWWWww', '..wWw..', '...w...', '...w...'],
  diag: ['w...w', '.w.w.', '..W..', '.w.w.', 'w...w'],
};
function glint(s, kind, cx, cy, c1, c2 = c1) { const g = GLINT[kind]; const h = g.length, w = g[0].length; s.grid(g, { w: c1, W: c2 }, Math.round(cx - (w - 1) / 2), Math.round(cy - (h - 1) / 2)); return s; }

// copy a Spr into an RGBA canvas scaled by an integer factor (nearest)
const packCache = new Map();
function pack(c) {
  let v = packCache.get(c); if (v !== undefined) return v;
  let a = 255, h = c; if (c.length === 9) { a = parseInt(c.slice(7, 9), 16); h = c.slice(0, 7); }
  const n = parseInt(h.slice(1), 16); v = ((a << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | ((n >> 16) & 255)) >>> 0; packCache.set(c, v); return v;
}
function toCanvas(s, scale = 1) {
  const c = document.createElement('canvas'); c.width = s.w * scale; c.height = s.h * scale; const g = c.getContext('2d');
  const img = g.createImageData(c.width, c.height); const d = new Uint32Array(img.data.buffer);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const v = s.d[y * s.w + x]; if (!v) continue; const p = pack(v); for (let j = 0; j < scale; j++) { const row = (y * scale + j) * c.width + x * scale; for (let i = 0; i < scale; i++) d[row + i] = p; } }
  g.putImageData(img, 0, 0); return c;
}

// deterministic tiny PRNG for placing texture details reproducibly
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// bevelled plate: polygon whose rim (width px) takes a tone by the edge's facing (lit edges light, far edges dark)
function bevel(s, pts, R, { width = 2, face = 3, litT = 5, darkT = 1, sideT = 4, sideD = 2, light = [-0.62, -0.72] } = {}) {
  const inside = poly(pts); const E = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; const dx = q[0] - p[0], dy = q[1] - p[1]; const L = Math.hypot(dx, dy) || 1; return { p, q, nx: dy / L, ny: -dx / L }; });
  // orientation: make normals point outward
  let area = 0; for (const e of E) area += e.p[0] * e.q[1] - e.q[0] * e.p[1]; const sg = area > 0 ? -1 : 1;
  const lL = Math.hypot(light[0], light[1]); const lx = light[0] / lL, ly = light[1] / lL;
  return s.fill(inside, (x, y) => {
    const px = x + 0.5, py = y + 0.5; let best = 1e9, be = null;
    for (const e of E) { const dx = e.q[0] - e.p[0], dy = e.q[1] - e.p[1]; const L2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((px - e.p[0]) * dx + (py - e.p[1]) * dy) / L2)); const d = Math.hypot(e.p[0] + dx * t - px, e.p[1] + dy * t - py); if (d < best) { best = d; be = e; } }
    if (best >= width) return R[face];
    const f = (be.nx * sg) * lx + (be.ny * sg) * ly;
    return R[f > 0.5 ? litT : f > 0 ? sideT : f > -0.5 ? sideD : darkT];
  });
}

// a shaded rod (thick segment) banded across its width, lit side toward the light
function rod(s, x0, y0, x1, y1, r, R, table = [5, 4, 4, 3, 3, 2, 1], light = [-0.62, -0.72]) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1; let nx = -dy / L, ny = dx / L; if (nx * light[0] + ny * light[1] < 0) { nx = -nx; ny = -ny; }
  return s.fill(seg(x0, y0, x1, y1, r), (x, y) => {
    const px = x + 0.5 - x0, py = y + 0.5 - y0; const off = px * nx + py * ny; const u = (r - off) / (2 * r);
    return R[table[Math.max(0, Math.min(table.length - 1, Math.floor(u * table.length)))]];
  });
}

// draw a part on its own layer (outlined separately) and composite it
function layer(s, draw, outline = {}) { const t = new Spr(s.w, s.h); draw(t); if (outline) t.outline(outline); t.draw(s, 0, 0); return t; }

// 3x5 glyphs for engraved / chalked lettering
const GLYPH = {
  '1': ['.X.', 'XX.', '.X.', '.X.', 'XXX'], '2': ['XX.', '..X', '.X.', 'X..', 'XXX'], K: ['X.X', 'XX.', 'XX.', 'X.X', 'X.X'], G: ['.XX', 'X..', 'X.X', 'X.X', '.XX'],
  '?': ['XX.', '..X', '.X.', '...', '.X.'], d: ['..X', '..X', '.XX', 'X.X', '.XX'], x: ['...', 'X.X', '.X.', 'X.X', '...'], f: ['.XX', '.X.', 'XXX', '.X.', '.X.'],
  '(': ['.X', 'X.', 'X.', 'X.', '.X'], ')': ['X.', '.X', '.X', '.X', 'X.'], '=': ['...', 'XXX', '...', 'XXX', '...'], m: ['...', 'XX.', 'XXX', 'X.X', 'X.X'], a: ['...', 'XX.', '.XX', 'X.X', 'XXX'], F: ['XXX', 'X..', 'XX.', 'X..', 'X..'],
};
// raised (embossed) or flat lettering
function letters(s, str, x, y, c, { hi = null, lo = null } = {}) {
  let cx = x;
  for (const ch of str) {
    const g = GLYPH[ch]; if (!g) { cx += 2; continue; }
    for (let j = 0; j < g.length; j++) for (let i = 0; i < g[j].length; i++) if (g[j][i] === 'X') {
      if (lo) { if (g[j + 1]?.[i] !== 'X') s.px(cx + i, y + j + 1, lo); if (g[j][i + 1] !== 'X') s.px(cx + i + 1, y + j, lo); }
    }
    for (let j = 0; j < g.length; j++) for (let i = 0; i < g[j].length; i++) if (g[j][i] === 'X') s.px(cx + i, y + j, hi && (g[j - 1]?.[i] !== 'X' || g[j][i - 1] !== 'X') ? hi : c);
    cx += g[0].length + 1;
  }
  return cx;
}

// a tube along a polyline, shaded across its width (lit side toward the light): springs, wires, handles
function tube(s, pts, r, R, table = [5, 4, 4, 3, 3, 2, 1], light = [-0.62, -0.72]) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  for (let y = Math.floor(y0 - r - 1); y <= Math.ceil(y1 + r + 1); y++) for (let x = Math.floor(x0 - r - 1); x <= Math.ceil(x1 + r + 1); x++) {
    const px = x + 0.5, py = y + 0.5; let best = 1e9, off = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
      const ex = px - (ax + dx * t), ey = py - (ay + dy * t); const d = Math.hypot(ex, ey);
      if (d < best) { best = d; const L = Math.sqrt(L2); let nx = -dy / L, ny = dx / L; if (nx * light[0] + ny * light[1] < 0) { nx = -nx; ny = -ny; } off = ex * nx + ey * ny; }
    }
    if (best > r) continue;
    const u = (r - off) / (2 * r); s.px(x, y, R[table[Math.max(0, Math.min(table.length - 1, Math.floor(u * table.length)))]]);
  }
  return s;
}

// ======================================================================== pal
// Hue-shifted material ramps for the card art. Index 0 is the tinted outline, 1 deep shadow, 2 shadow,
// 3 local colour, 4 light, 5 highlight, 6 glint. Shadows lean to violet/blue, lights to warm yellow.

const K = {
  red: ramp('#2a0a22', '#5a1034', '#8c1934', '#c02a33', '#de4a36', '#f6874a', '#fff0c4'),
  leaf: ramp('#0f2420', '#1b4230', '#2a6a36', '#4a9238', '#82bc3e', '#c4e26a', '#f4ffc0'),
  stem: ramp('#1f0e14', '#3d1c1c', '#63301f', '#8c4c26', '#b87336', '#dda25a', '#f7d898'),
  gold: ramp('#2a1012', '#5a2a14', '#93561a', '#cc8c1e', '#f2c032', '#ffe878', '#fffde0'),
  stone: ramp('#15112a', '#2a2650', '#45426e', '#6a6684', '#958c94', '#c4b29c', '#f0e2c2'),
  moss: ramp('#10200f', '#1e3a1a', '#33582a', '#517a34', '#7a9e42', '#a8c45a', '#dcec96'),
  lichen: ramp('#2a1810', '#5a3418', '#946020', '#c89a34', '#e8c858', '#f8ea96', '#fffbd8'),
  water: ramp('#0a1030', '#122a62', '#1a4f96', '#2a80c4', '#48b0e0', '#8adcf2', '#e8fcff'),
  elec: ramp('#2e1020', '#6a2418', '#b4501a', '#e88a1c', '#ffc430', '#fff07a', '#ffffff'),
  iron: ramp('#0c0a14', '#1a1824', '#2a2836', '#3e3c4c', '#575668', '#7a7c8e', '#aab0c2'),
  rust: ramp('#1c0a0e', '#3e1610', '#6a2814', '#984018', '#c0602a', '#dc8a48', '#f4bc80'),
  brass: ramp('#26100e', '#4e2418', '#83481e', '#b8782a', '#dfaa42', '#f4d878', '#fff8d0'),
  bronze: ramp('#1e0c10', '#42201a', '#6e3a20', '#9a5a2a', '#c4843a', '#e4b25e', '#fae0a0'),
  steel: ramp('#10131e', '#222a3c', '#394560', '#57688a', '#8094ac', '#b4c8d4', '#f0fafa'),
  flame: ramp('#3a0a1c', '#7c1420', '#c4301a', '#ec6418', '#ff9e24', '#ffd650', '#fff8c8'),
  ice: ramp('#121e44', '#1e3c72', '#3270a8', '#58a4d0', '#90d2ea', '#d0f2fa', '#ffffff'),
  violet: ramp('#0c0618', '#1c0f3a', '#341c64', '#55308e', '#7e4cbc', '#b282e2', '#ecd2ff'),
  magenta: ramp('#1c0618', '#420c34', '#761654', '#ae2a78', '#de4c9c', '#f88cc6', '#ffd8f0'),
  cyan: ramp('#081a2c', '#0e3450', '#12607a', '#1a9aa8', '#3ad0d0', '#8cf4ec', '#e4fffc'),
  wood: ramp('#24100e', '#4a2016', '#763a1e', '#a35d2c', '#cc8442', '#ecb468', '#fde6a8'),
  oak: ramp('#1a0c0c', '#3a1c14', '#5c301c', '#7e4824', '#a0642e', '#c48848', '#e6b670'),
  ocean: ramp('#0b1236', '#132a66', '#1c4c98', '#2a78bc', '#46a6da', '#86d2ee', '#e6fbff'),
  land: ramp('#0e2018', '#1a3e22', '#2c6428', '#4c8c30', '#80b43c', '#bcd860', '#f0f8b0'),
  sand: ramp('#2a1a14', '#523422', '#80582e', '#a87e40', '#cca460', '#e8cc8a', '#fbf0c8'),
  snow: ramp('#1c1c40', '#3a3c74', '#6a70a8', '#9aa4cc', '#c8d2e8', '#eef4fa', '#ffffff'),
  rot: ramp('#160c10', '#30201a', '#4c3420', '#6c4e28', '#8e6c36', '#b29050', '#d8bc7c'),
  bile: ramp('#141c0c', '#28381a', '#3e5420', '#5c7428', '#829434', '#aab44a', '#d6dc84'),
  pumice: ramp('#22181e', '#463634', '#6a584e', '#907e6a', '#b4a488', '#d6cba8', '#f3ecd4'),
  slate: ramp('#0a1412', '#132620', '#1c382e', '#26483a', '#33584a', '#4a6e5c', '#6a8a76'),
  chalk: ramp('#3a4a44', '#6a7a70', '#9aa89c', '#c4ccc0', '#e2e8dc', '#f4f8f0', '#ffffff'),
  copper: ramp('#200c10', '#48181a', '#7a2c1e', '#ae4a26', '#d47436', '#f0a660', '#ffdca6'),
  verd: ramp('#0a1c22', '#103434', '#1a5048', '#287060', '#3e9278', '#6cb898', '#b0e0c4'),
  bone: ramp('#2a2026', '#4e4044', '#7a6a66', '#a89688', '#d0c0a8', '#ece0c6', '#fffaea'),
  paint_red: ramp('#2a0816', '#58102a', '#8c1a30', '#bc2c34', '#e04c3c', '#f88a5c', '#ffd2a8'),
  paint_blue: ramp('#0c1030', '#18245e', '#22408e', '#2e64b8', '#4c90d8', '#86c2ee', '#dcf4ff'),
  cream: ramp('#2a1a18', '#5a4030', '#8e7050', '#bca274', '#e0cc9c', '#f6e8c4', '#fffbec'),
  rope: ramp('#1a1010', '#3a2618', '#5e4024', '#866034', '#ac844c', '#d2ae72', '#f0d8a0'),
  night: ramp('#05040c', '#0b0818', '#130e26', '#1c1536', '#271e4a', '#352862', '#4a3a80'),
  ghost: ramp('#10123a', '#1e2a6a', '#2e4a9c', '#4c7ccc', '#7cb0ec', '#bce0ff', '#ffffff'),
};

// card kinds: enamel ramps (6) for frames and banners
// card kinds: faded book inks (user: muted old-book look): oxblood, faded indigo, sepia, verdigris, olive, plum
const ENAMEL = {
  status: ramp('#141418', '#24242a', '#36363e', '#4a4a54', '#62626c', '#84848e', '#b0b0b8'),
  curse: ramp('#1a060c', '#300c16', '#4a1420', '#621e2a', '#7e2e38', '#a04a50', '#c87c7c'),
  spell: ramp('#0c0a1c', '#16122e', '#221c44', '#30285c', '#443a78', '#665aa0', '#a094cc'),
  matter: ramp('#1e0c0e', '#3e1618', '#5e2224', '#7c3230', '#9a4a40', '#b87060', '#d4a48c'),
  law: ramp('#0e121e', '#1a2236', '#28344e', '#3a4a66', '#566682', '#7e8ca2', '#b0b8c4'),
  energy: ramp('#1e140c', '#3a2614', '#5a3c1e', '#7a5428', '#9a7038', '#b89458', '#d6bc8a'),
  tool: ramp('#0c1816', '#162a26', '#223e38', '#30564c', '#467062', '#6a9080', '#a0b8a8'),
  move: ramp('#121610', '#20281a', '#323e24', '#465630', '#606e40', '#848e5e', '#b0b490'),
  power: ramp('#160e16', '#281a28', '#3e2a3c', '#544054', '#6e5a6c', '#8e7e8a', '#b8aab2'),
};
const TRIM = { // tarnished brass and old gilt
  brass: ramp('#1a120c', '#3a2614', '#5e421e', '#84622e', '#a88444', '#c8a86a', '#e4d2a0'),
  gold: ramp('#1e140a', '#46300e', '#725018', '#a07a26', '#c49c3e', '#dcc070', '#f0e0aa'),
};
const PARCH = ramp('#3a2818', '#6e5236', '#a08460', '#c4aa82', '#d8c29a', '#e6d4b0', '#efe2c4'); // aged paper
const INKC = '#241810'; // iron-gall ink, not black

// ======================================================================== hand
// THE ILLUSTRATOR'S HAND (user 2026-12-19: "make the 2d cards look better, more handdrawn"). Every picture is drawn as
// if inked and coloured by hand for an old natural-philosophy book, on top of the kit's designed shapes:
//  * WARP / jit (kit): the pen wobbles (lumpy, never compass-perfect silhouettes) and light bands break into clusters.
//  * handShade: shadows are ENGRAVED: hatched (/) in shade, cross-hatched in deep shade, the strokes wandering a pixel
//    and lifting now and then like pen lines; lights stay clean colour; magic light and flame are never hatched.
//  * handInk: the outline re-inked with a pen's weight: doubled and dark on the shadow side, thin and broken where the
//    light falls on it, and a few overshooting flicks where the nib left the paper.
//  * handPaint: backdrops laid in with short dabs of a loaded brush inside each colour family (no smooth bands), engraved
//    hatching in the near shadows.
let LIGHT_R = null, SKY_R = null;
const SKIES = () => SKY_R || (SKY_R = new Set([BGR.daySky, BGR.duskSky, BGR.valSky, BGR.nightSky, BGR.void, BGR.nebV, BGR.nebM, BGR.nebC, BGR.nebO, BGR.cloud, BGR.sea]));
const isLight = (R) => { if (!LIGHT_R) LIGHT_R = new Set([ARC, AUR, VIO, BRIGHT_GOLD, EMB, K.flame, K.elec, K.ghost, K.ice, BGR.sun, BGR.glow, BGR.star, BGR.sstar, BGR.lamp, BGR.gal, WIND]); return LIGHT_R.has(R); };
// HATCHING drawn as real pen strokes: parallel lines `sp` apart at angle `ang` (radians, screen y down), each one a run
// of strokes 3-8 px long with 1-3 px lifts between, wandering half a pixel and bending a little along its length.
// pick(x, y, c, k) -> the new colour (or null) for a pixel under the pen (k: 0 at a stroke's first pixel).
function hatch(s, seed, ang, sp, pick, { curve = 0.01, minLen = 3, maxLen = 8 } = {}) {
  const W = s.w, H = s.h, r = rng(seed); const D = Math.hypot(W, H) / 2 + 2, cx = W / 2, cy = H / 2;
  for (let o = -D + r() * sp; o < D; o += sp + (r() < 0.25 ? 1 : 0) - (r() < 0.12 ? 1 : 0)) {
    const wob = r() * 6.28, wf = 0.12 + r() * 0.16, cu = (r() - 0.5) * 2 * curve; let t = -D + r() * 3;
    while (t < D) {
      const len = minLen + Math.floor(r() * (maxLen - minLen + 1)); let last = -1;
      for (let k = 0; k < len; k++, t++) {
        const a = ang + t * cu, dx = Math.cos(a), dy = Math.sin(a); const off = o + Math.sin(t * wf + wob) * 0.5;
        const x = Math.round(cx + dx * t - dy * off), y = Math.round(cy + dy * t + dx * off); if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const i = y * W + x; if (i === last) continue; last = i; const c = s.d[i]; if (!c) continue; const v = pick(x, y, c, k); if (v) s.d[i] = v;
      }
      t += 1 + Math.floor(r() * 3);
    }
  }
  return s;
}
/** engrave a subject's shadows (in place): shade hatched one step darker, deep shade cross-hatched toward the ramp's
 *  ink, a few strokes running on into the half-tone; the contour and anything that gives light are left alone */
function handShade(s, seed, { deep = true } = {}) {
  const W = s.w, H = s.h, src = s.d.slice(); const op = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!src[y * W + x];
  const T = new Int8Array(W * H).fill(-1), RR = new Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = src[y * W + x]; if (!c) continue; const r = RAMP_OF.get(c); if (!r || r[0].length < 6 || isLight(r[0])) continue;
    if (!op(x - 1, y) || !op(x + 1, y) || !op(x, y - 1) || !op(x, y + 1)) continue; T[y * W + x] = r[1]; RR[y * W + x] = r[0]; }
  const q = rng(seed * 13 + 1); const a0 = -1.02 + (q() - 0.5) * 0.3; // a right-handed engraver: steep '/' strokes
  // the half-tone next to the shade (two pixels into it) takes the strokes too, so the hatching tapers off into the light
  const near = (i) => { for (const d of [1, -1, W, -W, 2, -2, 2 * W, -2 * W, W + 1, W - 1, -W + 1, -W - 1]) { const t = T[i + d]; if (t >= 0 && t <= 2) return true; } return false; };
  hatch(s, seed + 1, a0, 3, (x, y, c, k) => { const i = y * W + x, t = T[i]; if (t < 0) return null; if (t === 2) return RR[i][1]; if (t === 1) return RR[i][0]; if (t === 3 && k > 0 && near(i)) return RR[i][2]; return null; });
  if (deep) hatch(s, seed + 2, a0 + 1.35 + (q() - 0.5) * 0.2, 4, (x, y, c, k) => { const i = y * W + x; return T[i] === 1 ? RR[i][0] : T[i] === 2 && k > 0 && k < 4 ? RR[i][1] : null; }, { maxLen: 6 });
  return s;
}
/** re-ink a subject's contour (in place) with a pen's weight; `flicks` overshooting strokes */
function handInk(s, seed, { flicks = 2, ink = null } = {}) {
  const W = s.w, H = s.h, src = s.d.slice(); const op = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!src[y * W + x];
  const darkOf = (c) => { const r = RAMP_OF.get(c); return r ? r[0][0] : c; };
  const shadowSide = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = src[y * W + x]; if (!c) continue; let nx = 0, ny = 0, open = false;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && !op(x + i, y + j)) { nx += i; ny += j; if (!i || !j) open = true; }
    if (!open) continue; const r = RAMP_OF.get(c); if (r && (isLight(r[0]) || r[1] > 2)) continue; // light has no ink line; fills touching the edge stay
    const n = Math.hypot(nx, ny); if (n < 0.5) continue; const L = (nx * 0.62 + ny * 0.72) / n;
    const sx = Math.abs(nx) >= Math.abs(ny) ? Math.sign(nx) : 0, sy = sx ? 0 : Math.sign(ny);
    if (L > 0.2) { // the shadow side: the pen pressed harder, the line doubled in runs
      if (vn(x * 0.2, y * 0.2, seed + 11) > 0.4) { const qx = x + sx, qy = y + sy; if (qx >= 0 && qy >= 0 && qx < W && qy < H && !src[qy * W + qx]) { s.d[qy * W + qx] = ink || darkOf(c); s.d[y * W + x] = ink || darkOf(c); } }
      if (n >= 1.9) shadowSide.push([x, y, nx / n, ny / n]);
    } else if (L < -0.3 && vn(x * 0.28, y * 0.28, seed + 13) > 0.64) { // the lit side: the line lost in the light
      const ix = x - sx, iy = y - sy; const inner = op(ix, iy) ? src[iy * W + ix] : null; const ri = inner && RAMP_OF.get(inner);
      if (ri && ri[1] > 2) s.d[y * W + x] = ri[0][Math.min(ri[0].length - 2, ri[1] + 1)];
    }
  }
  // flicks: where the nib left the paper, the line runs on past the form for two or three pixels
  const q = rng(seed * 17 + 5); const used = [];
  for (let k = 0; k < shadowSide.length * 2 && used.length < flicks; k++) {
    const [x, y, nx, ny] = shadowSide[Math.floor(q() * shadowSide.length)]; if (used.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 12)) continue;
    for (const sg of [1, -1]) { const tx = -ny * sg, ty = nx * sg; const pts = []; for (let i = 1; i <= 3; i++) { const X = Math.round(x + tx * i + nx * 0.45 * i), Y = Math.round(y + ty * i + ny * 0.45 * i); if (X < 0 || Y < 0 || X >= W || Y >= H || src[Y * W + X]) break; pts.push([X, Y]); }
      if (pts.length >= 2) { for (const [X, Y] of pts) s.d[Y * W + X] = ink || darkOf(src[y * W + x]); used.push([x, y]); break; } }
  }
  return s;
}
/** a subject drawn by hand: engraved shadows, then the contour re-inked */
function handDrawn(s, seed, o = {}) { if (!s || s.handDone) return s; handShade(s, seed, o); handInk(s, seed, o); s.handDone = true; return s; }
/** lay a backdrop in with a loaded brush: short dabs that drag each colour a few pixels into its neighbours of the same
 *  family (so bands and fills break into brushwork), then engraved hatching in the near shadows */
function handPaint(s, seed, { hatchFrom = 0 } = {}) {
  const W = s.w, H = s.h; const r = rng(seed * 31 + 7);
  for (let i = 0, N = Math.round((W * H) / 14); i < N; i++) {
    const x0 = Math.floor(r() * W), y0 = Math.floor(r() * H); const c = s.get(x0, y0); const rc = c && RAMP_OF.get(c); if (!rc) continue;
    const a = (r() - 0.5) * 0.45 + (r() < 0.15 ? (r() - 0.5) * 1.6 : 0), L = 2 + Math.floor(r() * 4), dir = r() < 0.5 ? 1 : -1;
    for (let k = 1; k <= L; k++) { const x = Math.round(x0 + Math.cos(a) * k * dir), y = Math.round(y0 + Math.sin(a) * k * dir); const o = s.get(x, y); const ro = o && RAMP_OF.get(o); if (!ro || ro[0] !== rc[0] || Math.abs(ro[1] - rc[1]) > 1) break; s.px(x, y, c); }
  }
  const src = s.d.slice(); hatch(s, seed + 21, -1.0 + (r() - 0.5) * 0.25, 3, (x, y) => { if (y < hatchFrom) return null; const rc = RAMP_OF.get(src[y * W + x]); if (!rc || rc[0].length < 4 || isLight(rc[0]) || SKIES().has(rc[0])) return null; const n = rc[0].length; return rc[1] >= 1 && rc[1] <= Math.max(1, Math.floor(n / 3)) ? rc[0][rc[1] - 1] : null; });
  return s;
}

// ======================================================================== magic
// Arcane force effects for the law/power cards: rune circles, vortices, shock rings, light trails and motes.
// Light is built from stepped bands around designed curves (white core -> cyan -> blue -> violet halo),
// never a smooth gradient; runes and ticks are hand-placed 3x4 glyphs.

const ARC = ramp('#100828', '#24145a', '#3e2496', '#4e4ed2', '#3ea6ec', '#8cecff', '#f2ffff');
const AUR = ramp('#24080e', '#5e1c16', '#a2481a', '#e08a1e', '#ffc232', '#fff07c', '#fffff0');
const VIO = ramp('#12061e', '#2e0c52', '#56188a', '#8a30be', '#bc5ce6', '#eaa0ff', '#fff2ff');
const BRIGHT_GOLD = ramp('#5a2a14', '#93561a', '#cc8c1e', '#f2c032', '#ffe878', '#fffde0', '#ffffff');
const EMB = ramp('#1e0610', '#541024', '#9a1e2a', '#d8402a', '#ff7c3a', '#ffc070', '#fff4d8');

// ---------- glow layer: max-combined stepped tones ----------
class Glow {
  constructor(w, h) { this.w = w; this.h = h; this.t = new Int8Array(w * h).fill(-1); this.r = new Array(w * h).fill(null); }
  put(x, y, R, t) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; if (t > this.t[i]) { this.t[i] = t; this.r[i] = R; } }
  // stroke a polyline with stepped bands: widths for tones 6,5,4,3(,2)
  path(pts, R, wd = [0.7, 1.5, 2.3, 3.1], tones = [6, 5, 4, 3, 2]) {
    const W = this.w, H = this.h; const m = wd[wd.length - 1];
    if (WARP) pts = pts.map(([x, y]) => [x + (wx(x, y) - x) * 1.3, y + (wy(x, y) - y) * 1.3]); // a pen-drawn stroke, never a compass line
    const dist = new Map(); const N = pts.length - 1; const ws = WARP ? WARP.s + 81 : 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      // the pen's pressure: the line swells and thins along its length and tapers where the nib lands and lifts
      const pr = WARP ? (0.78 + 0.42 * vn(i * 0.07, 3.3, ws)) * Math.min(1, 0.55 + 0.45 * Math.min(i, N - 1 - i) / Math.max(1, N * 0.1)) : 1;
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - m)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + m)), y0 = Math.max(0, Math.floor(Math.min(ay, by) - m)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + m));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)); const e = Math.hypot(ax + dx * t - px, ay + dy * t - py) / pr;
        if (e < m) { const k = y * W + x; const o = dist.get(k); if (o === undefined || e < o) dist.set(k, e); }
      }
    }
    for (const [k, d] of dist) for (let j = 0; j < wd.length; j++) if (d < wd[j]) { this.put(k % W, Math.floor(k / W), R, tones[j]); break; }
    return this;
  }
  // a filled glowing disc / ellipse
  orb(cx, cy, r, R, bands = [0.45, 0.7, 0.88, 1], tones = [6, 5, 4, 3], ry = r) {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
      const d = Math.hypot((wx(x, y) + 0.5 - cx) / r, (wy(x, y) + 0.5 - cy) / ry) + (WARP ? (hh(x, y, WARP.s + 3) - 0.5) * 0.18 : 0); for (let k = 0; k < bands.length; k++) if (d <= bands[k]) { this.put(x, y, R, tones[k]); break; }
    }
    return this;
  }
  px(x, y, R, t) { this.put(x, y, R, t); return this; }
  draw(s, ox = 0, oy = 0) { for (let i = 0; i < this.t.length; i++) if (this.t[i] >= 0) s.px(ox + (i % this.w), oy + Math.floor(i / this.w), this.r[i][this.t[i]]); return s; }
}

// ---------- curve builders ----------
// drawn freehand inside an illustration (WARP set): the radius breathes a little along the curve and a full loop does not
// quite meet itself, as a pen's would
const handR = (a, cx, cy) => (WARP ? 1 + (vn(a * 1.1 + cx * 0.31, cy * 0.29, WARP.s + 73) - 0.5) * 0.11 : 1);
const arc = (cx, cy, rx, ry, a0, a1, n = 0) => { const N = n || Math.max(8, Math.ceil(Math.abs(a1 - a0) * Math.max(rx, ry) * 1.2)); const out = []; for (let i = 0; i <= N; i++) { const a = a0 + ((a1 - a0) * i) / N; const k = handR(a0 + ((a1 - a0) * i) / N * 0.999 + i * 0.0005, cx, cy); out.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); } return out; };
const spiral = (cx, cy, r0, r1, a0, turns, sq = 1, n = 120) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n; const a = a0 + t * turns * Math.PI * 2; const r = (r0 + (r1 - r0) * t) * handR(t * turns * 3.1, cx, cy); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * sq]); } return out; };

// ---------- runes ----------
const RUNES = [
  ['X.X', 'XXX', '.X.', '.X.'], ['XX.', 'X.X', 'XX.', 'X.X'], ['X..', 'XX.', 'X.X', 'X..'], ['.X.', 'X.X', '.X.', 'X.X'],
  ['XXX', '.X.', '.X.', 'XXX'], ['X.X', '.X.', 'X.X', '.X.'], ['X..', 'X..', 'XXX', '..X'], ['.XX', 'X..', '.X.', '..X'],
];
function rune(s, i, x, y, c) { const g = RUNES[i % RUNES.length]; for (let j = 0; j < 4; j++) for (let k = 0; k < 3; k++) if (g[j][k] === 'X') s.px(x + k, y + j, c); }
// thin rune circle (ellipse) with an inner ring, ticks and glyphs between
function runeCircle(s, cx, cy, rx, ry, R, { glyphs = 8, seed = 1, inner = 0.78, ticks = 24, bright = 5 } = {}) {
  const g = new Glow(s.w, s.h);
  g.path(arc(cx, cy, rx, ry, 0, Math.PI * 2), R, [0.6, 1.3], [bright, bright - 2]);
  g.path(arc(cx, cy, rx * inner, ry * inner, 0, Math.PI * 2), R, [0.55], [bright - 1]);
  g.draw(s);
  for (let i = 0; i < ticks; i++) { const a = (i / ticks) * Math.PI * 2; const x = cx + Math.cos(a) * rx * ((1 + inner) / 2 + 0.06), y = cy + Math.sin(a) * ry * ((1 + inner) / 2 + 0.06); if (i % 3 === 0) s.px(x, y, R[bright]); }
  const r = rng(seed);
  for (let i = 0; i < glyphs; i++) { const a = (i / glyphs) * Math.PI * 2 + 0.3; const x = cx + Math.cos(a) * rx * (1 + inner) / 2, y = cy + Math.sin(a) * ry * (1 + inner) / 2; if (ry / rx > 0.6) rune(s, Math.floor(r() * 8), Math.round(x - 1), Math.round(y - 2), R[bright + 1] || R[6]); }
}
// mote: a tiny 4-point sparkle
function mote(s, x, y, R, big = false) {
  x = Math.round(x); y = Math.round(y);
  s.px(x, y, R[6]); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) s.px(x + a, y + b, R[4]);
  if (big) for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) s.px(x + a, y + b, R[3]);
}
const anchor = (s, ax, ay, extra = {}) => Object.assign(s, { ax, ay }, extra);

// ---------- force: a bolt of pure push leaving a rune gate ----------
function forceBolt({ brute = false } = {}) {
  const W = 84, H = 50; const s = new Spr(W, H); const cy = 24; const C = brute ? AUR : ARC, C2 = brute ? EMB : VIO;
  // rune gate seen edge-on at the origin
  runeCircle(s, 12, cy, 5, 17, C2, { glyphs: 0, ticks: 18 });
  for (const [x, y, i] of [[4, cy - 4, 1], [16, cy - 12, 4], [16, cy + 9, 6]]) rune(s, i, x, y, C2[5]);
  const g = new Glow(W, H);
  // trail: three converging streams into the bolt head
  for (const [dy, len] of brute ? [[-9, 40], [0, 50], [9, 40], [-4, 46], [4, 46]] : [[-6, 38], [0, 48], [6, 38]]) g.path([[14, cy + dy], [14 + len * 0.5, cy + dy * 0.6], [14 + len, cy + dy * 0.1]], C, brute ? [0.6, 1.2, 1.9] : [0.5, 1.1, 1.8], [5, 4, 3]);
  // shock rings around the path, smaller toward the head
  for (const [x, r] of brute ? [[30, 15], [42, 12], [54, 9]] : [[30, 12], [44, 9]]) g.path(arc(x, cy, r * 0.28, r, -Math.PI / 2, Math.PI / 2), C2, [0.6, 1.3], [5, 3]), g.path(arc(x, cy, r * 0.28, r, Math.PI / 2, Math.PI * 1.5), C2, [0.5, 1.1], [3, 2]);
  // the head: a chevron of light
  const hx = brute ? 70 : 66, hh = brute ? 13 : 10;
  g.path([[hx - hh, cy - hh], [hx, cy], [hx - hh, cy + hh]], C, [0.8, 1.6, 2.5, 3.4], [6, 5, 4, 3]);
  g.path([[hx - hh - 6, cy - hh + 3], [hx - 6, cy], [hx - hh - 6, cy + hh - 3]], C, [0.6, 1.3, 2.1], [5, 4, 3]);
  g.orb(hx - 4, cy, 4.5, C);
  g.draw(s);
  if (brute) { // impact burst with flying shards
    const B = new Glow(W, H); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.2; const L = i % 2 ? 7 : 11; B.path([[hx + 2, cy], [hx + 2 + Math.cos(a) * L, cy + Math.sin(a) * L]], AUR, [0.6, 1.2], [6, 4]); }
    B.draw(s);
    for (const [x, y] of [[79, 8], [80, 40], [74, 3], [76, 45]]) s.grid(['.a', 'ab'], { a: EMB[5], b: EMB[3] }, x, y);
  }
  const r = rng(brute ? 5 : 4);
  for (let i = 0; i < 9; i++) mote(s, 20 + r() * 50, 6 + r() * 38, i % 2 ? C2 : C, i < 2);
  return anchor(s, 40, cy + 20, { float: true, sw: 40 });
}

// ---------- rotation: a spiral vortex over a rune circle ----------
function vortex({ twist = false } = {}) {
  const W = 70, H = 54; const s = new Spr(W, H); const cx = 35, cy = 26;
  runeCircle(s, cx, cy + 16, 30, 8, twist ? AUR : VIO, { glyphs: 0, ticks: 30, seed: 3 });
  const g = new Glow(W, H);
  if (!twist) {
    for (let k = 0; k < 3; k++) g.path(spiral(cx, cy, 3, 24, (k * Math.PI * 2) / 3, 0.8, 0.55), k === 1 ? VIO : ARC, [0.6, 1.3, 2.1, 2.9], [6, 5, 4, 3]);
    for (let k = 0; k < 3; k++) g.path(spiral(cx, cy, 6, 18, (k * Math.PI * 2) / 3 + 1, 0.6, 0.55), ARC, [0.5, 1.1], [4, 3]);
    g.orb(cx, cy, 5, ARC, [0.4, 0.7, 1, 1.3]);
    // arrowheads on the arm tips
    for (let k = 0; k < 3; k++) { const a = (k * Math.PI * 2) / 3 + 0.8 * Math.PI * 2; const x = cx + Math.cos(a) * 24, y = cy + Math.sin(a) * 24 * 0.55; const tx = -Math.sin(a), ty = Math.cos(a) * 0.55; const L = Math.hypot(tx, ty); const ux = tx / L, uy = ty / L; g.path([[x - ux * 4 - uy * 3, y - uy * 4 + ux * 3], [x + ux * 1, y + uy * 1], [x - ux * 4 + uy * 3, y - uy * 4 - ux * 3]], k === 1 ? VIO : ARC, [0.6, 1.3], [6, 4]); }
  } else {
    // torque: two ribbons twisting around a vertical axis, with a wrench-turn arrow ring
    for (const [ph, R] of [[0, AUR], [Math.PI, VIO]]) {
      const back = [], front = [];
      for (let i = 0; i <= 80; i++) { const t = i / 80; const y = cy + 18 - t * 40; const a = ph + t * Math.PI * 3; const x = cx + Math.cos(a) * (12 - t * 4); (Math.sin(a) > 0 ? front : back).push([x, y, i]); }
      const segs = (arr) => { const out = []; let cur = []; for (const p of arr) { if (cur.length && p[2] !== cur[cur.length - 1][2] + 1) { out.push(cur); cur = []; } cur.push(p); } if (cur.length) out.push(cur); return out; };
      for (const sg of segs(back)) if (sg.length > 1) g.path(sg.map(([x, y]) => [x, y]), R, [0.5, 1.1, 1.8], [4, 3, 2]);
      for (const sg of segs(front)) if (sg.length > 1) g.path(sg.map(([x, y]) => [x, y]), R, [0.7, 1.4, 2.2, 3], [6, 5, 4, 3]);
    }
    g.path(arc(cx, cy + 2, 24, 7, 0.4, Math.PI * 1.75), ARC, [0.6, 1.3, 2], [6, 4, 3]);
    const a = Math.PI * 1.75; const x = cx + Math.cos(a) * 24, y = cy + 2 + Math.sin(a) * 7; g.path([[x - 5, y - 2], [x + 1, y], [x - 3, y + 4]], ARC, [0.6, 1.3], [6, 4]);
    g.orb(cx, cy - 22, 3, AUR); g.orb(cx, cy + 18, 3, VIO);
  }
  g.draw(s);
  const r = rng(twist ? 8 : 7);
  for (let i = 0; i < 8; i++) { const a = r() * Math.PI * 2, d = 18 + r() * 12; mote(s, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.6, i % 3 ? ARC : AUR, i < 2); }
  return anchor(s, cx, cy + 16, { sw: 50 });
}

// ---------- momentum: an energy orb gathering itself as it rolls ----------
function snowballOrb() {
  const W = 84, H = 50; const s = new Spr(W, H); const cy = 26;
  const g = new Glow(W, H);
  // trail of growing rings: each echo bigger than the last
  const echoes = [[10, 3], [20, 4.5], [32, 6.5], [46, 9]];
  for (const [x, r] of echoes) { g.path(arc(x, cy, r * 0.45, r, 0, Math.PI * 2), VIO, [0.5, 1.1], [5, 3]); g.px(x, cy, ARC, 6); }
  g.path([[4, cy], [62, cy]], ARC, [0.5, 1.2, 2], [5, 4, 3]);
  for (const dy of [-8, 8]) g.path([[22, cy + dy * 0.4], [50, cy + dy]], ARC, [0.5, 1.1], [4, 3]);
  g.orb(64, cy, 13, ARC, [0.4, 0.62, 0.8, 0.93, 1.06], [6, 5, 4, 3, 2]);
  g.draw(s);
  // a rune band wrapping the orb, and motes being swept into it
  for (let a = 0.2; a <= 1.9; a += 0.05) s.px(Math.round(64 + Math.cos(a) * 10.5), Math.round(cy + Math.sin(a) * 10.5), ARC[3]);
  for (const [x, y, k] of [[74, 8, 1], [80, 18, 0], [52, 6, 0], [78, 40, 1], [56, 44, 0], [44, 12, 0]]) { mote(s, x, y, k ? AUR : VIO, !!k); }
  s.grid(['WW.', 'W..'], { W: '#ffffff' }, 58, cy - 8);
  return anchor(s, 50, cy + 20, { float: true, sw: 44 });
}

// ---------- powers ----------
function firstLaw() {
  const W = 100, H = 58; const s = new Spr(W, H);
  // a straight line of light receding to a vanishing point among the stars, gates along it
  const vx = 92, vy = 8, ox = 4, oy = 52;
  const P = (t) => [ox + (vx - ox) * t, oy + (vy - oy) * t];
  const g = new Glow(W, H);
  g.path([P(0), P(1)], ARC, [0.6, 1.3, 2, 2.8], [5, 4, 3, 2]);
  g.draw(s);
  for (const t of [0.82, 0.62, 0.42]) { const [x, y] = P(t); const k = 1 - t; const gg = new Glow(W, H); gg.path(arc(x, y, 2 + k * 5, 5 + k * 14, 0, Math.PI * 2), VIO, [0.5, 1.1], [5, 3]); gg.draw(s); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; s.px(Math.round(x + Math.cos(a) * (2 + k * 5) * 1.35), Math.round(y + Math.sin(a) * (5 + k * 14) * 1.15), VIO[5]); } }
  const g2 = new Glow(W, H);
  const [bx, by] = P(0.2); g2.orb(bx, by, 7, AUR, [0.4, 0.65, 0.85, 1.05], [6, 5, 4, 3]);
  g2.path([[ox, oy - 1], [bx - 5, by - 1]], AUR, [0.6, 1.3, 2], [5, 4, 3]);
  g2.draw(s);
  s.grid(['WW', 'W.'], { W: '#ffffff' }, Math.round(bx) - 3, Math.round(by) - 4);
  // the Roman numeral of the law, written in light at the vanishing point
  s.grid(['XXXXX', '..X..', '..X..', '..X..', 'XXXXX'], { X: AUR[5] }, vx - 2, vy - 6);
  for (const [x, y] of [[30, 12], [64, 46], [50, 6], [80, 30]]) mote(s, x, y, ARC, x > 60);
  return anchor(s, 50, 29, { float: true });
}

function thirdLaw() {
  const W = 100, H = 58; const s = new Spr(W, H); const cx = 50, cy = 29;
  runeCircle(s, cx, cy, 26, 26, VIO, { glyphs: 10, seed: 14, inner: 0.82 });
  const g = new Glow(W, H);
  // equal and opposite: two arrows of light meeting head-on, mirrored exactly
  for (const [dir, R] of [[1, ARC], [-1, AUR]]) {
    const x0 = cx - dir * 44, x1 = cx - dir * 5;
    g.path([[x0, cy], [x1, cy]], R, [0.7, 1.5, 2.3, 3.1], [6, 5, 4, 3]);
    g.path([[x1 - dir * 7, cy - 7], [x1, cy], [x1 - dir * 7, cy + 7]], R, [0.7, 1.5, 2.3], [6, 5, 4]);
    for (const dy of [-5, 5]) g.path([[x0 + dir * 4, cy + dy], [x1 - dir * 12, cy + dy]], R, [0.5, 1.1], [4, 3]);
  }
  // the clash: a shock ring and a vertical flare
  g.path(arc(cx, cy, 6, 14, 0, Math.PI * 2), ARC, [0.5, 1.1], [5, 3]);
  g.path([[cx, cy - 22], [cx, cy + 22]], AUR, [0.5, 1.2, 1.9], [6, 4, 3]);
  g.orb(cx, cy, 3.5, AUR);
  g.draw(s);
  for (const [x, y, k] of [[cx - 12, cy - 15, 0], [cx + 12, cy + 15, 1], [cx + 13, cy - 14, 1], [cx - 13, cy + 14, 0]]) mote(s, x, y, k ? AUR : ARC, true);
  return anchor(s, cx, cy, { float: true });
}

function gravitation() {
  const W = 100, H = 58; const s = new Spr(W, H); const cx = 50, cy = 33;
  // a well: perspective rings dipping toward the centre
  const g = new Glow(W, H);
  for (const [r, dy, t] of [[44, -2, 3], [34, 0, 4], [24, 2, 4], [15, 4, 5]]) g.path(arc(cx, cy + dy, r, r * 0.3, 0, Math.PI * 2), VIO, [0.5, 1.1], [t, t - 2]);
  // motes spiralling in along gold paths
  for (let k = 0; k < 3; k++) g.path(spiral(cx, cy + 4, 40, 6, (k * Math.PI * 2) / 3, 0.85, 0.3), AUR, [0.5, 1.1, 1.7], [5, 4, 3]);
  g.orb(cx, cy + 4, 7, VIO, [0.35, 0.6, 0.85, 1.1], [6, 5, 4, 3], 4);
  g.draw(s);
  for (let k = 0; k < 3; k++) { const a = (k * Math.PI * 2) / 3; mote(s, cx + Math.cos(a) * 40, cy + 4 + Math.sin(a) * 12, AUR, true); }
  // a golden apple hangs at the heart of the well
  const a = miniApple(BRIGHT_GOLD, K.leaf, K.stem); a.draw(s, cx - 6, cy - 19);
  for (const [x, y] of [[cx - 10, cy - 18], [cx + 9, cy - 14], [cx - 9, cy - 6]]) mote(s, x, y, AUR);
  for (const [x, y] of [[14, 8], [86, 10], [22, 48], [80, 50]]) mote(s, x, y, ARC);
  return anchor(s, cx, 29, { float: true });
}

function calculus() {
  const W = 100, H = 58; const s = new Spr(W, H); const cx = 50, cy = 29;
  runeCircle(s, cx, cy, 27, 27, ARC, { glyphs: 8, seed: 21, inner: 0.84, bright: 4 });
  // a curve of light, the area beneath it hatched in light
  const f = (x) => cy + 12 - 16 * Math.exp(-((x - cx - 4) ** 2) / 120);
  const g = new Glow(W, H);
  for (let x = cx - 16; x <= cx + 20; x += 3) g.path([[x, cy + 13], [x, f(x) + 2]], ARC, [0.5], [3]);
  const pts = []; for (let x = cx - 24; x <= cx + 26; x += 1) pts.push([x, f(x)]);
  g.path(pts, ARC, [0.6, 1.3, 2.1], [6, 5, 4]);
  g.path([[cx - 24, cy + 13], [cx + 25, cy + 13]], ARC, [0.5, 1.1], [5, 3]);
  // the integral sign, drawn tall in gold light
  const x0 = cx - 13, y0 = cy - 19;
  g.path([[x0 + 5, y0 + 3], [x0 + 4.5, y0 + 0.5], [x0 + 2.5, y0 - 0.5], [x0 + 0.5, y0 + 1], [x0 - 0.5, y0 + 5], [x0 - 4.5, y0 + 31], [x0 - 5.5, y0 + 34.5], [x0 - 7.5, y0 + 35.5], [x0 - 9.5, y0 + 34.5], [x0 - 10, y0 + 32]], AUR, [0.7, 1.4, 2.2, 3], [6, 5, 4, 3]);
  g.draw(s);
  // dx and f(x) written in light
  const gl = { d: ['..X', '..X', '.XX', 'X.X', '.XX'], x: ['...', 'X.X', '.X.', 'X.X', '...'], f: ['.XX', '.X.', 'XXX', '.X.', '.X.'] };
  let px = cx + 14; for (const ch of 'dx') { s.grid(gl[ch], { X: AUR[6] }, px, cy + 16); px += 4; }
  s.grid(gl.f, { X: ARC[6] }, cx + 18, cy - 14);
  for (const [x, y] of [[cx - 6, cy - 18], [cx + 22, cy - 4], [cx - 2, cy + 20]]) mote(s, x, y, AUR);
  return anchor(s, cx, cy, { float: true });
}

function thermo() {
  const W = 100, H = 58; const s = new Spr(W, H); const cx = 50, cy = 29;
  runeCircle(s, cx, cy, 27, 27, VIO, { glyphs: 10, seed: 31, inner: 0.84, bright: 4 });
  // fire and frost chasing each other around a hot core: entropy's wheel
  const g = new Glow(W, H);
  g.path(spiral(cx, cy, 2, 20, 0, 0.9, 1), EMB, [0.8, 1.6, 2.5, 3.3], [6, 5, 4, 3]);
  g.path(spiral(cx, cy, 2, 20, Math.PI, 0.9, 1), ARC, [0.8, 1.6, 2.5, 3.3], [6, 5, 4, 3]);
  g.path(spiral(cx, cy, 5, 14, 0.8, 0.6, 1), EMB, [0.5, 1.1], [4, 3]);
  g.path(spiral(cx, cy, 5, 14, Math.PI + 0.8, 0.6, 1), ARC, [0.5, 1.1], [4, 3]);
  g.orb(cx, cy, 4, AUR);
  g.draw(s);
  // sparks flung off the fire arm, snow motes off the frost arm
  for (const [x, y] of [[cx + 22, cy - 12], [cx + 25, cy - 4], [cx + 18, cy - 20]]) { s.px(x, y, EMB[6]); s.px(x, y + 1, EMB[4]); }
  for (const [x, y] of [[cx - 22, cy + 12], [cx - 25, cy + 4], [cx - 18, cy + 20]]) mote(s, x, y, ARC);
  return anchor(s, cx, cy, { float: true });
}

function orbitSigil() {
  const W = 100, H = 58; const s = new Spr(W, H); const cx = 50, cy = 29;
  const g = new Glow(W, H);
  const rings = [[18, 7, -0.25, ARC], [30, 10, 0.18, VIO], [42, 13, -0.08, AUR]];
  const pt = (rx, ry, tilt, a) => { const x = Math.cos(a) * rx, y = Math.sin(a) * ry; return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]; };
  for (const [rx, ry, tl, R] of rings) { const pts = []; for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.04) pts.push(pt(rx, ry, tl, a)); g.path(pts, R, [0.5, 1.1], [5, 3]); }
  g.orb(cx, cy, 8, AUR, [0.4, 0.62, 0.82, 1, 1.2], [6, 5, 4, 3, 2]);
  g.draw(s);
  // planets riding the rings: little lit spheres with a glow rim
  const planet = (x, y, r, R) => { const t = new Spr(W, H); const G = new Glow(W, H); G.orb(x, y, r + 2, R, [1], [2]); G.draw(t); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i + 0.5, j + 0.5) / r; if (d <= 1) { const l = -(i + 0.5) * 0.6 - (j + 0.5) * 0.7; t.px(x + i, y + j, R[l > r * 0.55 ? 6 : l > 0 ? 5 : l > -r * 0.5 ? 4 : 3]); } } t.draw(s); };
  const [ax, ay] = pt(18, 7, -0.25, 0.9); planet(Math.round(ax), Math.round(ay), 3, ARC);
  const [bx, by] = pt(30, 10, 0.18, 2.5); planet(Math.round(bx), Math.round(by), 4, VIO);
  const [dx, dy] = pt(42, 13, -0.08, -1.1); planet(Math.round(dx), Math.round(dy), 4, ARC);
  const [ex, ey] = pt(42, 13, -0.08, 1.9); planet(Math.round(ex), Math.round(ey), 3, AUR);
  s.grid(['WW', 'W.'], { W: '#ffffff' }, cx - 4, cy - 5);
  for (let i = 0; i < 6; i++) { const a = i * 1.05; s.px(Math.round(cx + Math.cos(a) * 11), Math.round(cy + Math.sin(a) * 11), AUR[5]); }
  return anchor(s, cx, cy, { float: true });
}

// a black hole: a lightless disc ringed by a photon ring, an accretion disc wrapping over and under it
function blackHole() {
  const W = 100, H = 58; const s = new Spr(W, H); const cx = 50, cy = 29;
  const g = new Glow(W, H);
  g.path(arc(cx, cy, 40, 9, Math.PI, Math.PI * 2), EMB, [0.7, 1.5, 2.4, 3.3], [5, 4, 3, 2]);
  g.path(arc(cx, cy - 2, 15, 14, Math.PI * 1.05, Math.PI * 1.95), AUR, [0.6, 1.3, 2.1], [6, 5, 3]);
  g.orb(cx, cy, 14, VIO, [1.05, 1.2], [4, 2]);
  g.draw(s);
  s.fill(ell(cx, cy, 12.5, 12.5), K.night[0]);
  const f = new Glow(W, H); f.path(arc(cx, cy, 40, 9, 0, Math.PI), EMB, [0.8, 1.6, 2.5, 3.4], [6, 5, 4, 3]); f.path(arc(cx, cy + 1, 26, 5, 0.15, Math.PI - 0.15), AUR, [0.5, 1.1], [6, 4]); f.draw(s);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; s.px(Math.round(cx + Math.cos(a) * 13.5), Math.round(cy + Math.sin(a) * 13.5), AUR[6]); }
  const r = rng(12); for (let i = 0; i < 8; i++) { const a = r() * Math.PI * 2, d = 20 + r() * 20; mote(s, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.55, i % 2 ? VIO : AUR, i < 2); }
  return anchor(s, cx, cy, { float: true });
}

// law cards drawn as magic (no hands): force, rotation and their mutants
const MAGIC = {
  force: () => forceBolt(), brute_force: () => forceBolt({ brute: true }),
  rotation: () => vortex(), torque: () => vortex({ twist: true }),
  momentum: () => snowballOrb(),
};

// ======================================================================== subjects
// Card subjects (basics + mutants): each returns a Spr with an anchor (ax, ay) at the ground contact point.

const tone = (c) => (rampOf(c) ? rampOf(c)[1] : -1);

// ---------- faceted volumes (convex polytope tangent to an ellipsoid) ----------
function gem(s, cx, cy, a, b, c, normals, R, { lo = 1, hi = 5, thr = [-0.3, 0.05, 0.38, 0.68], ridge = true, clip = null, floor = null, light = LV } = {}) {
  const P = normals.map((n) => { const L = Math.hypot(...n); const [nx, ny, nz] = n.map((v) => v / L); const k = Math.sqrt(a * a * nx * nx + b * b * ny * ny + c * c * nz * nz); return { nx, ny, nz, d: k }; });
  const W = s.w, H = s.h; const fid = new Int16Array(W * H).fill(-1); const tn = new Int8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x + 0.5 - cx, Y = y + 0.5 - cy; if (floor != null && Y > floor) continue; if (clip && !clip(x, y)) continue;
    let best = 1e9, bi = -1, side = false;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (p.nz < 0.05) { if (p.nx * X + p.ny * Y > p.d) { side = true; break; } continue; }
      const z = (p.d - p.nx * X - p.ny * Y) / p.nz; if (z < best) { best = z; bi = i; }
    }
    if (side || bi < 0 || best < 0) continue;
    const p = P[bi]; const l = p.nx * light[0] + p.ny * light[1] + p.nz * light[2];
    let t = lo; for (const th of thr) if (l >= th) t++; t = Math.min(hi, t);
    fid[y * W + x] = bi; tn[y * W + x] = t;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (fid[i] < 0) continue; let t = tn[i];
    if (ridge) { // catch-light on ridges between strongly different planes
      const r = x + 1 < W ? i + 1 : -1, d = y + 1 < H ? i + W : -1;
      for (const j of [r, d]) if (j >= 0 && fid[j] >= 0 && fid[j] !== fid[i] && tn[j] < t - 1 && t >= lo + 2) { t = Math.min(hi, t + 1); break; }
    }
    s.d[i] = R[t];
  }
  s.facetId = fid; return s;
}

// ---------- apple family ----------
function appleShape(cx, cy, k = 1) {
  const body = or(ell(cx - 5 * k, cy - 1 * k, 14 * k, 15.5 * k), ell(cx + 5 * k, cy - 1 * k, 14 * k, 15.5 * k), ell(cx, cy + 4 * k, 15.5 * k, 13 * k));
  return and(body, not(ell(cx + 0.5 * k, cy - 17.6 * k, 4.6 * k, 3.6 * k)), not(ell(cx, cy + 18.2 * k, 3 * k, 1.7 * k)));
}
function leafTest(bx, by, tx, ty, wmax) {
  const dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  return (x, y) => { const px = x + 0.5 - bx, py = y + 0.5 - by; const t = (px * ux + py * uy) / L; if (t < 0 || t > 1) return 0; const q = -px * uy + py * ux; const w = wmax * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.08)), 0.75); if (Math.abs(q) > w) return 0; return q < -0.4 ? 1 : q > 0.6 ? 2 : 3; };
}
function drawLeaf(s, bx, by, tx, ty, wmax, L) {
  const lf = leafTest(bx, by, tx, ty, wmax);
  s.fill((x, y) => lf(x, y) === 1, L[4]); s.fill((x, y) => lf(x, y) === 2, L[3]); s.fill((x, y) => lf(x, y) === 3, L[5]);
  // underside shadow along the lower edge
  s.fill((x, y) => lf(x, y) === 2 && !lf(x, y + 1), L[2]);
}
function apple({ R = K.red, L = K.leaf, S = K.stem, leaf = true, streaks = true, specks = true, seed = 7, extra = null } = {}) {
  const s = new Spr(46, 50); const cx = 22, cy = 30;
  const shape = appleShape(cx, cy);
  vol(s, shape, R, { lo: 1, hi: 5, round: 19, smooth: 3, thr: [-0.22, 0.3, 0.68, 0.88] });
  s.clean(undefined, 2);
  if (extra) extra(s, cx, cy);
  const r = rng(seed);
  if (streaks) { // short meridian streaks following the curvature, only on the local colour
    for (const [u, y0, len] of [[-0.3, -12, 4], [0.12, -13, 3], [0.4, -11, 4], [-0.15, 2, 4], [0.3, 5, 3], [0.55, -3, 4]]) {
      for (let y = cy + y0; y < cy + y0 + len; y++) {
        const k = 1 - ((y - cy) / 17.5) ** 2; if (k <= 0) continue; const x = Math.round(cx + u * 17 * Math.sqrt(k));
        const c = s.get(x, y); if (rampOf(c)?.[0] !== R) continue; const t = tone(c); if (t === 3) s.px(x, y, R[2]); else if (t === 4) s.px(x, y, R[3]);
      }
    }
  }
  if (specks) for (let i = 0, n = 0; i < 300 && n < 9; i++) {
    const x = Math.floor(cx - 14 + r() * 26), y = Math.floor(cy - 10 + r() * 22); const c = s.get(x, y); if (rampOf(c)?.[0] !== R) continue; const t = tone(c);
    if (t === 3 && [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]].every(([a, b]) => s.get(x + a, y + b) === c)) { s.px(x, y, R[4]); n++; }
  }
  s.over(ell(cx + 1.5, cy - 14.6, 4.5, 1.6), (x, y, o) => (rampOf(o)?.[0] === R ? R[2] : o)); s.px(cx + 1, cy - 15, R[1]); s.px(cx + 2, cy - 15, R[1]);
  s.grid(['.WW', 'WWw', 'Ww.', 'w..'], { w: R[5], W: R[6] }, cx - 12, cy - 11);
  s.px(cx - 13, cy - 5, R[5]); s.px(cx + 7, cy - 13, R[5]); s.px(cx + 8, cy - 13, R[5]);
  s.grid(['....bc', '...ab.', '...ab.', '..ab..', '..ab..', '..ab..', '..ab..'], { a: S[4], b: S[2], c: S[3] }, cx - 1, cy - 23);
  s.px(cx + 3, cy - 23, S[5]);
  if (leaf) drawLeaf(s, cx + 3, cy - 18.5, cx + 20, cy - 25.5, 4, L);
  s.outline();
  return anchor(s, cx, cy + 18);
}

// hand-pixelled 13x16 apple for small appearances (falling apples, orrery, overlays)
const MINI_APPLE = [
  '.......c.....',
  '......cbkkk..',
  '......bkgggk.',
  '..ooo.bkgGGk.',
  '.ohhlo.okkk..',
  'ohwhllobmsmo.',
  'ohwllmmmmmsso',
  'olllmmmmmmsso',
  'olllmmmmmmsdo',
  'olmmmmmmmssdo',
  'osmmmmmmmssdo',
  'osmmmmmmssddo',
  '.osmmmmsssdo.',
  '.ossmsssdddo.',
  '..odsssdddo..',
  '...ooo.ooo...',
];
function miniApple(R = K.red, L = K.leaf, S = K.stem) {
  const s = new Spr(13, 16);
  s.grid(MINI_APPLE, { o: R[0], d: R[1], s: R[2], m: R[3], l: R[4], h: R[5], w: R[6], b: S[2], c: S[4], g: L[4], G: L[3], k: L[0] });
  return anchor(s, 6, 15);
}

// ---------- stone family ----------
// a boulder built from hand-placed facets (light from the top-left), with granite flecks, a chip, a crack and lichen
const ROCK_V = { A: [3, 30], B: [2, 22], C: [6, 14], D: [12, 8], E: [20, 5], F: [29, 4], G: [37, 7], H: [42, 13], I: [45, 21], J: [44, 29], Kk: [40, 33], L: [8, 33], P: [15, 13], Q: [27, 10], Rr: [36, 15], S: [22, 21], T: [33, 23], U: [11, 22], V: [26, 30] };
const ROCK_F = [['DEFQP', 5], ['BCDPU', 4], ['FGHRrQ', 4], ['PQRrTS', 3], ['UPSVLAB', 3], ['HIJTRr', 1], ['STJKkV', 2], ['LVKk', 1]];
const RK = 1.2; const rp = (x, y) => [Math.round((x - 2) * RK + 1), Math.round((y - 3) * RK + 1)]; // old layout -> scaled rock
function stone({ R = K.stone, seed = 3, vein = true, crack = true, tuft = true } = {}) {
  const s = new Spr(60, 46);
  const V = (k) => [ROCK_V[k][0] * RK + 1, ROCK_V[k][1] * RK + 1];
  const keys = (str) => str.match(/[A-Z][a-z]?/g).map(V);
  for (const [f, t] of ROCK_F) s.fill(poly(keys(f)), R[t]);
  // lit ridges where light catches an edge, shadowed creases below them
  for (const [a, b] of [['P', 'Q'], ['P', 'S'], ['Q', 'Rr'], ['U', 'P']]) s.line(...V(a), ...V(b), (x, y) => (s.get(x, y) ? lt(s.get(x, y)) : null));
  for (const [a, b] of [['Rr', 'T'], ['T', 'S'], ['S', 'V'], ['T', 'J']]) s.line(...V(a), ...V(b), (x, y) => (s.get(x, y) ? dk(s.get(x, y)) : null));
  const r = rng(seed);
  // granite flecks: a dark grain with a lit lower lip, never touching
  const ok = (x, y) => { const c = s.get(x, y); return c && rampOf(c)?.[0] === R && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => s.get(x + a, y + b) === c); };
  for (let i = 0, n = 0; i < 600 && n < 13; i++) { const x = Math.floor(6 + r() * 48), y = Math.floor(9 + r() * 30); if (!ok(x, y)) continue; const t = tone(s.get(x, y)); if (t < 3) continue; s.px(x, y, R[t - 1]); if (s.get(x + 1, y + 1)) s.px(x + 1, y + 1, R[Math.min(6, t + 1)]); n++; }
  if (crack) { const pts = [[29, 15], [28, 18], [30, 20], [29, 23], [31, 26]].map(([x, y]) => rp(x, y)); for (let i = 0; i + 1 < pts.length; i++) s.line(...pts[i], ...pts[i + 1], R[1]); for (const [x, y] of pts.slice(1)) if (s.get(x - 1, y)) s.px(x - 1, y, lt(s.get(x - 1, y))); }
  // chipped corner on the top-right shoulder
  s.grid(['...ab', '..ab.', '.ab..', 'ab...'], { a: R[6], b: R[5] }, ...rp(34, 9));
  if (vein) { const M = K.moss; s.grid(['....aab..', '..aabbbc.', '.abbbcc.c', 'abbcc.c..', 'bc..c....'], { a: M[5], b: M[4], c: M[3] }, ...rp(11, 9)); s.grid(['.ab', 'abc', '.c.'], { a: K.lichen[5], b: K.lichen[4], c: K.lichen[3] }, ...rp(33, 17)); }
  s.outline();
  if (tuft) { // grass tufts at the foot
    const G = K.leaf; s.grid(['..a....', '.ab.a..', '.bb.ab.', 'bcbbcb.'], { a: G[5], b: G[4], c: G[3] }, 2, 38);
    s.grid(['...a.', '.a.ba', 'abcbb'], { a: G[5], b: G[4], c: G[3] }, 49, 39);
  }
  return anchor(s, 29, 42);
}


// ---------- water ----------
const dropShape = (cx, cy, r, top) => or(ell(cx, cy, r, r), (x, y) => { const py = y + 0.5; if (py < top || py > cy) return false; const t = (py - top) / (cy - top); return Math.abs(x + 0.5 - cx) <= r * Math.pow(t, 1.35); });
function droplet({ W = K.water, r = 13, small = false } = {}) {
  const s = new Spr(small ? 16 : 44, small ? 22 : 52); const cx = small ? 8 : 22, cy = small ? 14 : 33, top = small ? 1 : 4; const rr = small ? 6.5 : r;
  if (!small) { // a little puddle the drop stands in
    s.fill(ell(cx, cy + rr + 1, 20, 4), W[3]); s.fill(ell(cx, cy + rr + 0.5, 17, 2.6), W[4]); s.fill(ell(cx - 3, cy + rr - 0.5, 9, 1.2), W[5]);
    s.outline();
  }
  const body = dropShape(cx, cy, rr, top);
  const t = new Spr(s.w, s.h);
  // transparent body: light refracts to the lower-right, the upper-left rim stays dark
  orb(t, body, cx, cy - rr * 0.2, rr, rr * 1.35, W, { lo: 2, hi: 5, thr: [-0.1, 0.35, 0.72], light: [0.5, 0.62, 0.6], rim: false });
  t.clean();
  if (!small) {
    t.over(and(ell(cx + 2, cy + 4, 9.5, 7), not(ell(cx + 0.5, cy + 2, 9, 7))), W[5]); // caustic crescent
    t.grid(['..WW', '.Ww.', 'Ww..', 'W...', 'w...', 'w...'], { w: W[5], W: W[6] }, cx - 9, cy - 7);
    t.grid(['W', 'w'], { w: W[5], W: W[6] }, cx - 3, top + 9); t.px(cx + 7, cy + 7, W[6]); t.px(cx + 8, cy + 6, W[6]);
  } else { t.px(cx - 3, cy - 2, W[6]); t.px(cx - 3, cy - 1, W[5]); t.px(cx - 2, cy - 3, W[6]); }
  t.outline(); t.draw(s, 0, 0);
  if (!small) { // satellite droplets
    for (const [x, y] of [[cx + 13, cy - 13], [cx - 18, cy - 4]]) s.grid(['..o..', '.ooo.', '.oco.', 'owcbo', 'ocbbo', 'obbao', '.ooo.'], { o: W[1], a: W[2], b: W[3], c: W[4], w: W[6] }, x, y);
  }
  return anchor(s, cx, small ? s.h - 1 : cy + rr + 4);
}

// ---------- spark ----------
const BOLT = [[25, 1], [12, 25], [20, 25], [13, 47], [33, 18], [24, 18], [32, 1]];
function bolt({ E = K.elec, pts = BOLT, w = 40, h = 50, extras = true } = {}) {
  const s = new Spr(w, h);
  const core = new Spr(w, h); bevel(core, pts, E, { width: 2.2, face: 4, litT: 5, sideT: 5, sideD: 3, darkT: 3 });
  // white-hot spine down the middle
  const spine = [[28.5, 3], [19, 22], [21, 23], [16, 42], [27, 22], [25, 21]];
  for (let i = 0; i + 1 < spine.length; i++) core.line(...spine[i], ...spine[i + 1], (x, y) => (core.get(x, y) ? E[6] : null));
  core.outline();
  if (extras) { // glow halo: a soft second rim in the bolt's lightest tone
    const halo = new Spr(w, h); halo.fill((x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) <= 3 && core.get(x + i, y + j)) return true; return false; }, E[5]);
    halo.fill((x, y) => !!core.get(x, y), null); halo.draw(s, 0, 0, (c, x, y) => (core.get(x, y) ? null : (x + y) % 2 === 0 && false ? null : '#fff6b2'));
    s.fill((x, y) => s.get(x, y) === '#fff6b2', (x, y) => { let n = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (core.get(x + a, y + b)) n++; return n ? '#fff6b2' : '#ffe58a'; });
  }
  core.draw(s, 0, 0);
  if (extras) { // stray sparks
    const sp = (x, y, g) => s.grid(g, { a: E[6], b: E[5], c: E[3] }, x, y);
    sp(2, 12, ['..a', '.ab', 'ab.', '.ba', 'a..']); sp(33, 30, ['a..', '.ab', '..a', '.a.']); sp(4, 38, ['.b.', 'bab', '.b.']); sp(34, 6, ['.b.', 'bab', '.b.']);
  }
  s.float = true; return anchor(s, 22, 47);
}

// ---------- Earth (shared by gravity / antigravity / powers) ----------
function earth(r = 13, { aura = null } = {}) {
  const d = Math.ceil(r * 2 + 4); const s = new Spr(d, d); const c = d / 2;
  orb(s, ell(c, c, r, r), c, c, r, r, K.ocean, { lo: 1, hi: 5, thr: [-0.25, 0.15, 0.5, 0.82] });
  // continents: designed blobs, tone-mapped so they keep the sphere's light
  const land = or(ell(c - r * 0.35, c - r * 0.3, r * 0.42, r * 0.3), ell(c - r * 0.15, c + r * 0.05, r * 0.22, r * 0.38), ell(c + r * 0.45, c + r * 0.35, r * 0.3, r * 0.22), ell(c + r * 0.3, c - r * 0.55, r * 0.22, r * 0.14), ell(c - r * 0.6, c + r * 0.55, r * 0.16, r * 0.12));
  s.over(land, (x, y, o) => K.land[Math.max(1, Math.min(5, tone(o)))]);
  s.over(ell(c, c - r * 0.95, r * 0.5, r * 0.18), (x, y, o) => K.snow[Math.max(2, Math.min(6, tone(o) + 1))]);
  // cloud streaks
  for (const [y, x0, x1] of [[-0.62, -0.1, 0.35], [0.22, -0.7, -0.35], [0.6, 0.05, 0.4], [-0.15, 0.4, 0.75]]) for (let x = Math.round(c + x0 * r); x <= Math.round(c + x1 * r); x++) { const yy = Math.round(c + y * r); const o = s.get(x, yy); if (o) s.px(x, yy, K.snow[Math.max(2, Math.min(6, tone(o) + 1))]); }
  s.clean();
  s.px(Math.round(c - r * 0.5), Math.round(c - r * 0.55), K.ocean[6]); s.px(Math.round(c - r * 0.5) + 1, Math.round(c - r * 0.55), K.ocean[5]);
  s.outline({ col: K.ocean[0] });
  // atmosphere: a bright rim on the lit side
  s.fill((x, y) => s.get(x, y) === K.ocean[0] && x + y < 2 * c - 2, aura || K.cyan[4]);
  return s;
}
const ARROW_DOWN = ['.aaaaa.', '.abbba.', '.abbba.', '.abbba.', 'aabbbaa', 'abbbbba', '.abbba.', '..aba..', '...a...'];
function arrow(s, x, y, up = false, a = '#3a1c2c', b = '#fff4d0') { const g = up ? [...ARROW_DOWN].reverse() : ARROW_DOWN; s.grid(g, { a, b }, x, y); }
function gravity({ anti = false } = {}) {
  const s = new Spr(60, 56); const e = earth(12, { aura: anti ? K.violet[5] : null }); const ey = 40;
  if (anti) { s.fill(ell(30, ey, 17, 15), K.violet[2]); s.fill(ell(30, ey, 15.5, 13.5), K.violet[3]); s.fill((x, y) => s.get(x, y) === K.violet[3] && (x * 3 + y * 5) % 11 === 0, K.violet[5]); }
  e.draw(s, 30 - Math.floor(e.w / 2), ey - Math.floor(e.h / 2));
  const a = miniApple(); const ay = anti ? 4 : 8; a.draw(s, 24, ay);
  // motion streaks trailing the apple
  const trail = anti ? [[27, 21, 24], [30, 21, 26], [33, 21, 23]] : [[27, ay - 3, ay + 1], [33, ay - 5, ay + 1], [30, ay - 4, ay - 1]];
  for (const [x, y0, y1] of trail) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) s.px(x, y, '#fff4d0');
  arrow(s, 9, 11, anti); arrow(s, 44, 11, anti);
  if (anti) for (const [x, y] of [[8, 4], [50, 6], [46, 0]]) { s.grid(['.ab', 'abc', 'bcc'], { a: K.stone[5], b: K.stone[4], c: K.stone[2] }, x, y); s.px(x + 1, y + 4, '#fff4d0'); s.px(x + 1, y + 5, '#fff4d0'); }
  s.float = true; return anchor(s, 30, 53);
}

// ---------- mass: a cast-iron 1 kg weight ----------
const WEIGHT_BODY = [[10, 17], [30, 17], [33, 20], [38, 38], [37, 40], [3, 40], [2, 38], [7, 20]];
function weight({ dark = false } = {}) {
  const s = new Spr(42, 44); const I = dark ? K.violet : K.iron;
  if (!dark) {
    // handle: a thick arch, shaded like a torus
    layer(s, (t) => {
      t.fill(and(ell(20, 16, 8.5, 11), not(ell(20, 16, 4.5, 6.5)), (x, y) => y < 18), (x, y) => {
        const a = Math.atan2(y + 0.5 - 16, x + 0.5 - 20); const rr = Math.hypot((x + 0.5 - 20) / 8.5, (y + 0.5 - 16) / 11);
        const inner = rr < 0.66; const lit = Math.cos(a + 2.3);
        return I[inner ? (lit > 0.3 ? 3 : 2) : lit > 0.6 ? 6 : lit > 0.2 ? 5 : lit > -0.3 ? 4 : 2];
      });
    });
    // top face (seen slightly from above)
    layer(s, (t) => { bevel(t, [[10, 15], [30, 15], [33, 18], [7, 18]], I, { width: 1, face: 5, litT: 6, sideT: 5, sideD: 4, darkT: 3 }); });
    layer(s, (t) => { bevel(t, WEIGHT_BODY, I, { width: 2, face: 3, litT: 5, sideT: 4, sideD: 2, darkT: 1 }); });
    // casting texture: a few pits, rust bloom along the foot, embossed 1KG
    for (const [x, y] of [[9, 30], [29, 23], [26, 35], [12, 35], [32, 31], [17, 22]]) { s.px(x, y, I[2]); s.px(x + 1, y + 1, I[4]); }
    for (const [x, y, c] of [[6, 38, 3], [7, 37, 4], [8, 38, 4], [10, 38, 2], [31, 37, 3], [32, 38, 4], [33, 37, 2], [34, 38, 3], [20, 38, 3], [21, 38, 4]]) s.px(x, y, K.rust[c]);
    letters(s, '1', 11, 26, I[4], { hi: I[5], lo: I[1] }); letters(s, 'KG', 17, 26, I[4], { hi: I[5], lo: I[1] });
    s.grid(['WW', 'W.'], { W: I[6] }, 8, 21); s.px(16, 7, I[6]); s.px(15, 8, I[6]);
  } else {
    // dark matter: the same weight cut out of the night sky, rimmed in violet glow
    const m = new Spr(42, 44);
    m.fill(and(ell(20, 16, 8.5, 11), not(ell(20, 16, 4.5, 6.5)), (x, y) => y < 18), K.night[2]);
    m.fill(poly([[10, 15], [30, 15], [33, 18], [7, 18]]), K.night[3]); m.fill(poly(WEIGHT_BODY), K.night[1]);
    const r = rng(11); m.fill((x, y) => !!m.get(x, y) && r() < 0.05, (x, y) => (r() < 0.3 ? '#ffffff' : K.violet[4]));
    // swirling galaxy inside
    for (let a = 0; a < 9; a += 0.15) { const rr = 1 + a * 0.85; const x = Math.round(20 + Math.cos(a) * rr), y = Math.round(29 + Math.sin(a) * rr * 0.55); if (m.get(x, y)) m.px(x, y, a < 3 ? K.magenta[5] : a < 6 ? K.violet[5] : K.violet[4]); }
    m.px(20, 29, '#ffffff'); m.px(19, 29, K.magenta[6]);
    m.innerEdge(() => true, 0); m.fill((x, y) => !!m.get(x, y) && (!m.get(x - 1, y) || !m.get(x, y - 1)), K.violet[5]);
    m.fill((x, y) => !!m.get(x, y) && (!m.get(x + 1, y) || !m.get(x, y + 1)), K.violet[3]);
    m.outline({ col: K.violet[1] });
    // dashed "hypothetical" outer contour
    m.fill((x, y) => !m.get(x, y) && (m.get(x + 1, y) === K.violet[1] || m.get(x - 1, y) === K.violet[1] || m.get(x, y + 1) === K.violet[1] || m.get(x, y - 1) === K.violet[1]) && (x + y) % 3 === 0, K.violet[4]);
    m.draw(s, 0, 0);
    letters(s, '?', 17, 22, K.violet[6]);
  }
  return anchor(s, 20, 41);
}

// ---------- inertia: a brass ball rolling along rails ----------
function railBall({ steel = false, len = 124, ballX = 66 } = {}) {
  const s = new Spr(len, 40); const B = steel ? K.steel : K.brass;
  // sleepers
  for (let x = 2; x < len - 2; x += 8) layer(s, (t) => { t.fill(poly([[x, 32], [x + 5, 32], [x + 4, 36], [x - 1, 36]]), (px, py) => K.oak[py === 32 ? 5 : py > 34 ? 2 : 3]); });
  // back rail, ball, front rail
  layer(s, (t) => { t.fill(box(0, 28, len, 2), (x, y) => K.steel[y === 28 ? 5 : 3]); });
  layer(s, (t) => {
    orb(t, ell(ballX, 21, 10.5, 10.5), ballX, 21, 10.5, 10.5, B, { lo: 1, hi: 5, thr: [-0.3, 0.1, 0.5, 0.8] });
    t.clean();
    // reflection of the rail and sky, bright window glint
    for (let x = ballX - 7; x <= ballX + 6; x++) { const y = Math.round(25 + ((x - ballX) / 10) ** 2 * 3); if (t.get(x, y)) t.px(x, y, B[4]); }
    t.grid(['.WW', 'WWw', 'Ww.'], { W: B[6], w: B[5] }, ballX - 6, 13); t.px(ballX + 5, 26, B[4]);
  });
  layer(s, (t) => { t.fill(box(0, 31, len, 3), (x, y) => K.steel[y === 31 ? 6 : y === 32 ? 4 : 2]); for (let x = 6; x < len; x += 16) t.px(x, 32, K.steel[1]); });
  return anchor(s, ballX, 36);
}

// ---------- heat: flames in a bronze brazier ----------
function flameShape(bx, by, w, h, sway = 0) {
  return (x, y) => { const t = (by - (y + 0.5)) / h; if (t < -0.12 || t > 1) return false; const cx = bx + sway * t * t; const hw = (w / 2) * Math.pow(Math.max(0, 1 - t), 0.85) * Math.min(1, Math.sqrt(Math.max(0, t + 0.12) / 0.3)); return Math.abs(x + 0.5 - cx) <= hw; };
}
function flames(s, tongues, F = K.flame) {
  const t = new Spr(s.w, s.h);
  for (const [bx, by, w, h, sw] of tongues) t.fill(flameShape(bx, by, w, h, sw), F[3]);
  for (const [bx, by, w, h, sw] of tongues) t.fill(flameShape(bx + sw * 0.05, by, w * 0.66, h * 0.72, sw * 0.6), F[4]);
  for (const [bx, by, w, h, sw] of tongues) t.fill(flameShape(bx, by, w * 0.42, h * 0.45, sw * 0.3), F[5]);
  for (const [bx, by, w, h] of tongues) t.fill(flameShape(bx, by, w * 0.2, h * 0.2, 0), F[6]);
  t.outline({ col: F[1] }); t.draw(s, 0, 0); return s;
}
function brazier({ F = K.flame } = {}) {
  const s = new Spr(48, 54); const cx = 24;
  // legs (tripod with lion-paw feet)
  layer(s, (t) => { rod(t, cx - 8, 36, cx - 13, 50, 1.2, K.bronze, [4, 3, 2]); rod(t, cx + 8, 36, cx + 13, 50, 1.2, K.bronze, [4, 3, 2]); rod(t, cx, 38, cx, 49, 1.2, K.bronze, [5, 3, 2]); for (const x of [cx - 15, cx + 12, cx - 1]) t.grid(['.ab.', 'abbc'], { a: K.bronze[5], b: K.bronze[3], c: K.bronze[2] }, x, 49); });
  flames(s, [[cx - 7, 27, 9, 17, -3], [cx + 7, 27, 9, 16, 3], [cx, 27, 13, 26, 1], [cx - 3, 27, 7, 13, -2], [cx + 4, 27, 6, 12, 2]], F);
  layer(s, (t) => {
    // bowl body with a frieze band
    const bowl = and(ell(cx, 27, 16, 12), (x, y) => y >= 27);
    t.fill(bowl, (x, y) => { const u = (x + 0.5 - cx) / 16; const tb = [5, 5, 4, 4, 3, 3, 3, 2, 2, 1]; const ti = tb[Math.max(0, Math.min(9, Math.floor(((u + 1) / 2) * 10)))]; return K.bronze[y > 34 ? Math.max(1, ti - 1) : ti]; });
    for (let x = cx - 14; x <= cx + 14; x++) { const c = t.get(x, 30); if (c) t.px(x, 30, dk(c, 2)); const c2 = t.get(x, 33); if (c2) t.px(x, 33, dk(c2, 2)); }
    for (let x = cx - 13; x <= cx + 12; x += 4) { const c = t.get(x, 31); if (c) { t.px(x, 31, lt(c)); t.px(x + 1, 32, lt(c)); t.px(x + 2, 31, lt(c)); } }
    // rim: an ellipse lip with glowing coals inside
    t.fill(and(ell(cx, 27, 17, 3.5), not(ell(cx, 26.6, 14.5, 2.4))), (x, y) => K.bronze[y < 26 ? 6 : x < cx ? 5 : 4]);
    t.fill(ell(cx, 26.6, 14.5, 2.4), (x, y) => (y < 26 ? K.flame[2] : (x * 3 + y) % 4 === 0 ? K.flame[5] : K.flame[4]));
    t.px(cx - 13, 26, K.bronze[6]); t.px(cx - 12, 25, K.bronze[6]);
  });
  // embers
  for (const [x, y, c] of [[cx - 12, 6, 5], [cx + 11, 3, 4], [cx + 6, 0, 5], [cx - 6, 2, 3], [cx + 14, 10, 5]]) s.px(x, y, F[c]);
  return anchor(s, cx, 50);
}

// ---------- lens: a brass magnifying glass ----------
function magnifier({ prism = false } = {}) {
  const s = new Spr(48, 48); const cx = 18, cy = 18, R0 = 15, R1 = 11.5;
  layer(s, (t) => { // handle: brass ferrule + turned dark wood grip
    rod(t, 28, 28, 44, 44, 3.6, K.oak, [5, 4, 3, 3, 2, 2, 1]);
    for (const k of [0.35, 0.65]) { const x = 28 + 16 * k, y = 28 + 16 * k; for (let i = -3; i <= 3; i++) { const c = t.get(Math.round(x + i * 0.7), Math.round(y - i * 0.7)); if (c) t.px(Math.round(x + i * 0.7), Math.round(y - i * 0.7), dk(c)); } }
    t.fill(ell(44, 44, 3.5, 3.5), K.oak[2]); t.px(43, 43, K.oak[4]);
    rod(t, 26, 26, 31, 31, 4.2, K.brass, [6, 5, 4, 3, 3, 2, 1]);
  });
  layer(s, (t) => { // glass with reflections
    t.fill(ell(cx, cy, R1, R1), (x, y) => { const d = (x - cx) + (y - cy); return d > 9 ? K.ice[3] : d > 2 ? K.ice[4] : K.ice[5]; });
    t.fill((x, y) => { const d = (x - cx) - (y - cy); const e = (x - cx) + (y - cy); return ell(cx, cy, R1, R1)(x, y) && Math.abs(d) <= 1 && e < 0 && e > -14; }, '#ffffff');
    t.fill((x, y) => { const d = (x - cx) - (y - cy); const e = (x - cx) + (y - cy); return ell(cx, cy, R1, R1)(x, y) && Math.abs(d - 5) <= 0 && e < -2 && e > -10; }, K.ice[6]);
    t.fill((x, y) => { const d = (x - cx) - (y - cy); return ell(cx, cy, R1, R1)(x, y) && Math.abs(d + 3) < 1 && (x - cx) + (y - cy) > 8; }, K.ice[5]);
    if (prism) for (let i = 0; i < 6; i++) { const C = [K.paint_red, K.flame, K.gold, K.leaf, K.paint_blue, K.violet][i]; t.fill((x, y) => ell(cx, cy, R1, R1)(x, y) && Math.round((x - cx) * 0.7 + (y - cy) * 0.7) === 3 + i, C[4]); }
  }, false);
  layer(s, (t) => { // brass rim, shaded as a ring: lit outer top-left, inner lip shadowed
    t.fill(and(ell(cx, cy, R0, R0), not(ell(cx, cy, R1, R1))), (x, y) => {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy; const d = Math.hypot(dx, dy); const a = (dx * -0.66 + dy * -0.75) / d;
      if (d < R1 + 1) return K.brass[a > 0 ? 2 : 4];
      if (d > R0 - 1) return K.brass[a > 0.3 ? 6 : a > -0.3 ? 4 : 2];
      return K.brass[a > 0.5 ? 5 : a > -0.2 ? 4 : a > -0.7 ? 3 : 2];
    });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const x = Math.round(cx - 0.5 + Math.cos(a) * 13.2), y = Math.round(cy - 0.5 + Math.sin(a) * 13.2); const c = t.get(x, y); if (c) t.px(x, y, dk(c)); }
  });
  glint(s, 'star', cx - 7, cy - 8, '#ffffff', '#ffffff');
  return anchor(s, 26, 46);
}

// ---------- spring: a steel coil ----------
function coil({ C = K.steel, turns = 5, rx = 12, top = 6, pitch = 7.5, w = 34, thick = 1.7, ry = 3.6 } = {}) {
  const s = new Spr(w, Math.ceil(top + turns * pitch + 10)); const cx = w / 2;
  const ring = (i, front) => { const pts = []; for (let k = 0; k <= 40; k++) { const a = front ? (k / 40) * Math.PI : Math.PI + (k / 40) * Math.PI; const f = front ? k / 80 : 0.5 + k / 80; pts.push([cx - Math.cos(a) * rx, top + (i + f) * pitch + Math.sin(a) * ry]); } return pts; };
  const back = new Spr(s.w, s.h); for (let i = 0; i < turns; i++) tube(back, ring(i, false), thick * 0.8, C, [2, 2, 1, 1]);
  back.outline({ col: C[0] }); back.draw(s);
  for (let i = 0; i < turns; i++) { const t = new Spr(s.w, s.h); tube(t, ring(i, true), thick, C, [6, 5, 4, 3, 3, 2]); t.outline({ col: C[0] }); t.draw(s); }
  // flat ground ends
  for (const yy of [top - 0.5, top + turns * pitch + 0.5]) layer(s, (t) => { tube(t, [[cx - rx, yy], [cx + rx, yy]], 1.4, C, [5, 4, 3, 2]); }, { col: C[0] });
  return anchor(s, Math.round(cx), Math.ceil(top + turns * pitch + 2));
}

// ---------- mutants ----------
function goldenApple() {
  const s = new Spr(56, 52); const a = apple({ R: K.gold, specks: false, streaks: false }); a.draw(s, 5, 1);
  glint(s, 'big', 9, 12, K.gold[5], '#ffffff'); glint(s, 'star', 49, 22, K.gold[5], '#ffffff'); glint(s, 'small', 46, 42, K.gold[5], '#ffffff'); glint(s, 'small', 6, 34, K.gold[4], K.gold[6]);
  return anchor(s, 27, 49);
}
const WORM = ramp('#3a0e1e', '#6e2234', '#a8445a', '#d8707e', '#f4a6a8', '#ffd6d0', '#fff2ee');
function rottenApple() {
  const s = new Spr(60, 54);
  const a = apple({ L: K.rot, streaks: false, specks: false, leaf: false, extra: (t, cx, cy) => {
    const R = K.red; const patch = or(ell(cx + 7, cy + 4, 8.5, 7.5), ell(cx - 9, cy + 9, 4.5, 3.5), ell(cx - 4, cy - 9, 3, 2.2));
    t.over(patch, (x, y, o) => K.rot[Math.max(1, Math.min(5, tone(o)))]);
    t.over((x, y) => patch(x, y) && (!patch(x + 1, y) || !patch(x - 1, y) || !patch(x, y + 1) || !patch(x, y - 1)), (x, y, o) => K.rot[Math.max(1, tone(o) - 1)]);
    for (const [x, y] of [[cx + 4, cy + 2], [cx + 9, cy + 5], [cx + 6, cy + 8], [cx + 11, cy + 1], [cx - 9, cy + 9], [cx + 3, cy + 6]]) t.px(x, y, K.bile[5]);
    for (const [x, y] of [[cx + 8, cy + 3], [cx + 5, cy + 5]]) t.px(x, y, K.bile[3]);
    void R;
  } });
  a.draw(s, 4, 4);
  const cx = 26, cy = 34;
  // wilted leaf drooping off the stem
  layer(s, (t) => drawLeaf(t, cx + 3, cy - 18.5, cx + 15, cy - 11, 3.4, K.rot));
  // worm hole + worm curling out
  layer(s, (t) => {
    t.fill(ell(cx + 4.5, cy - 3.5, 2.2, 1.8), K.red[0]);
    const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push([cx + 5 + u * 9 + Math.sin(u * 5) * 1.5, cy - 4 - u * 9 + Math.cos(u * 4) * 1.2]); }
    pts.forEach(([x, y], i) => t.fill(ell(x, y, 1.6, 1.6), (px, py) => WORM[(px + py) % 3 === 0 && i % 3 === 0 ? 2 : py < y ? 4 : 3]));
    const [hx, hy] = pts[pts.length - 1]; t.px(hx, hy - 1, WORM[5]); t.px(hx + 1, hy, '#1a0c14');
  });
  // flies on looping paths
  for (const [fx, fy] of [[10, 10], [48, 18]]) {
    for (let a2 = 0; a2 < 6.2; a2 += 0.5) { const x = Math.round(fx + Math.cos(a2) * 5), y = Math.round(fy + 4 + Math.sin(a2) * 3); if (!s.get(x, y)) s.px(x, y, K.cream[3]); }
    s.grid(['w.w', '.b.', '.b.'], { w: '#d8ecff', b: '#1a1018' }, fx - 1, fy - 1);
  }
  // stink wisps
  for (const [x0, y0] of [[18, 6], [24, 2], [36, 8]]) for (let j = 0; j < 7; j++) s.px(x0 + Math.round(Math.sin(j * 0.9) * 1.5), y0 + j, K.bile[j < 2 ? 3 : 4]);
  return anchor(s, cx, 51);
}
function superposition() {
  const s = new Spr(70, 56);
  const ghost = apple({ R: K.ghost, L: K.cyan, S: K.ghost, streaks: false, specks: false });
  ghost.draw(s, 22, 0, (c, x, y) => (y % 3 === 0 ? lt(c) : c));
  // glitch: shift every third scanline of the ghost
  for (let y = 0; y < s.h; y += 3) { const row = []; for (let x = 0; x < s.w; x++) row.push(s.get(x, y)); for (let x = s.w - 1; x > 0; x--) { s.d[y * s.w + x] = row[x - 1]; } s.d[y * s.w] = null; }
  apple().draw(s, 2, 6);
  // a probability orbit around both, with an electron mote
  const g = new Glow(s.w, s.h); const pts = arc(34, 32, 32, 9, -0.2, Math.PI * 1.05); g.path(pts, ARC, [0.5, 1.1], [5, 3]); g.draw(s);
  mote(s, 66, 28, ARC, true); mote(s, 4, 38, VIO);
  s.grid(['....aa', '...ab.', '..abb.', '.abbbb', 'aaaab.', '...ab.', '..ab..', '.ab...', '.a....'].map((r) => r), { a: K.elec[2], b: K.elec[5] }, 31, 10);
  s.px(35, 13, '#ffffff'); s.px(33, 16, '#ffffff');
  return anchor(s, 24, 55);
}
function pumice() {
  const s = new Spr(54, 42); const cx = 27; const P = K.pumice;
  // pool and ripples
  layer(s, (t) => { t.fill(ell(cx, 33, 25, 6), K.water[3]); t.fill(ell(cx, 32.5, 22, 4.5), K.water[4]); for (const [rx, ry] of [[19, 3.6], [24.5, 5.6]]) t.fill(and(ell(cx, 32.5, rx, ry), not(ell(cx, 32.5, rx - 1.2, ry - 0.8)), (x, y) => y < 33), K.water[5]); });
  const rock = or(ell(cx, 22, 15, 11), ell(cx - 8, 25, 8.5, 7), ell(cx + 9, 24, 8.5, 7.5), ell(cx - 3, 14, 7, 4));
  layer(s, (t) => {
    vol(t, and(rock, (x, y) => y < 33), P, { lo: 1, hi: 5, round: 9, smooth: 2, thr: [-0.2, 0.25, 0.6, 0.85] });
    t.clean();
    // pores: dark pits with a lit lower-right lip, bigger toward the middle
    const r = rng(4);
    for (let gy = 9; gy < 31; gy += 3) for (let gx = cx - 20; gx < cx + 20; gx += 3) {
      const x = gx + Math.floor(r() * 2) + (gy % 2), y = gy + Math.floor(r() * 2); const c = t.get(x, y); if (!c || !t.get(x + 2, y + 2) || !t.get(x - 1, y - 1) || r() < 0.3) continue;
      const big = Math.abs(x - cx) < 10 && r() < 0.4; const tt = tone(c);
      t.px(x, y, P[Math.max(1, tt - 3)]); if (big) { t.px(x + 1, y, P[Math.max(1, tt - 3)]); t.px(x, y + 1, P[Math.max(1, tt - 2)]); }
      t.px(x + (big ? 2 : 1), y + (big ? 1 : 0), P[Math.min(6, tt + 1)]); t.px(x + (big ? 1 : 0), y + (big ? 2 : 1), P[Math.min(6, tt + 1)]);
    }
    // waterline: the submerged part takes on the water's colour
    t.over((x, y) => y >= 30, (x, y, o) => K.water[Math.max(2, Math.min(4, tone(o)))]);
    for (let x = 0; x < t.w; x++) if (t.get(x, 30)) t.px(x, 30, K.water[5]);
  });
  glint(s, 'small', cx - 7, 15, P[6], '#ffffff');
  return anchor(s, cx, 38);
}
const LODE = ramp('#0a0814', '#1a1630', '#2e2a4c', '#4a466a', '#6e6c8e', '#9ea4c0', '#dce4f0');
function lodestone() {
  const s = new Spr(64, 46); const cx = 32, cy = 27;
  // field lines arching between the poles
  for (const [rx, ry] of [[24, 18], [18, 12]]) for (let a = Math.PI * 1.05; a < Math.PI * 1.95; a += 0.025) { const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy - 2 + Math.sin(a) * ry); if (Math.floor(a * 60) % 4 < 2) s.px(x, y, a < Math.PI * 1.5 ? '#f08a8a' : '#8ab8f0'); }
  layer(s, (t) => {
    gem(t, cx, cy, 18, 12, 12, [[-0.4, -0.85, 0.4], [0.45, -0.8, 0.4], [-0.2, -0.3, 0.95], [0.5, -0.2, 0.85], [-0.7, 0.1, 0.7], [0.15, 0.35, 0.95], [0.75, 0.3, 0.6], [-0.4, 0.75, 0.55], [0.4, 0.8, 0.5], [-0.95, -0.2, 0.2], [0.95, -0.1, 0.25], [0, 1, 0.05]], LODE, { floor: 10, thr: [-0.3, 0.1, 0.45, 0.75] });
    t.clean();
    // metallic sheen streaks on the lit planes
    for (const [x, y, n] of [[cx - 8, cy - 7, 4], [cx + 2, cy - 9, 3], [cx - 12, cy - 1, 2]]) for (let i = 0; i < n; i++) t.px(x + i, y + Math.floor(i / 2), LODE[6]);
  });
  // iron filings bristling at the poles, nails clinging on
  for (const [x, y, dx, dy] of [[cx - 19, cy - 4, -1, -1], [cx - 20, cy, -1, 0], [cx - 19, cy + 4, -1, 1], [cx - 17, cy - 7, -1, -1], [cx + 19, cy - 4, 1, -1], [cx + 20, cy, 1, 0], [cx + 19, cy + 4, 1, 1], [cx + 17, cy - 7, 1, -1]]) { s.px(x, y, K.iron[2]); s.px(x + dx, y + dy, K.iron[4]); }
  layer(s, (t) => { rod(t, cx - 25, cy - 13, cx - 15, cy - 6, 0.9, K.steel, [5, 3, 2]); t.fill(seg(cx - 27, cy - 12, cx - 24, cy - 16, 1), K.steel[5]); });
  layer(s, (t) => { rod(t, cx + 12, cy - 22, cx + 9, cy - 10, 0.9, K.steel, [5, 3, 2]); t.fill(seg(cx + 10, cy - 23, cx + 14, cy - 22, 1), K.steel[5]); });
  return anchor(s, cx, cy + 11);
}
function plasmaGlobe() {
  const s = new Spr(48, 56); const cx = 24, cy = 22, r = 17; const M = K.magenta;
  // pedestal
  layer(s, (t) => { bevel(t, [[cx - 9, 38], [cx + 9, 38], [cx + 13, 50], [cx - 13, 50]], K.iron, { width: 2, face: 3, litT: 5, sideT: 4, sideD: 2, darkT: 1 }); t.fill(box(cx - 11, 44, 22, 2), (x, y) => K.brass[y === 44 ? 5 : 3]); t.px(cx - 9, 44, K.brass[6]); });
  layer(s, (t) => {
    t.fill(ell(cx, cy, r, r), K.violet[1]);
    t.fill(ell(cx, cy, 8, 8), K.violet[2]); t.fill(ell(cx, cy, 5, 5), K.violet[3]);
    const g = new Glow(s.w, s.h); const rr = rng(6);
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9 + 0.3; const pts = [[cx, cy]]; let px = cx, py = cy;
      for (let i = 1; i <= 6; i++) { const d = (i / 6) * (r - 1.5); px = cx + Math.cos(a + (rr() - 0.5) * 0.5) * d; py = cy + Math.sin(a + (rr() - 0.5) * 0.5) * d; pts.push([px, py]); }
      g.path(pts, M, [0.5, 1.1], [5, 3]); g.orb(px, py, 1.6, M, [0.6, 1], [6, 5]);
    }
    g.orb(cx, cy, 3.4, M, [0.5, 0.8, 1], [6, 5, 4]); g.draw(t);
    // glass: lit rim, window highlight, darker far rim
    t.fill((x, y) => ell(cx, cy, r, r)(x, y) && !ell(cx, cy, r - 1.2, r - 1.2)(x, y), (x, y) => (x + y < 2 * cy - 6 ? K.violet[4] : x + y > 2 * cy + 10 ? K.violet[0] : null));
    t.grid(['..WWW', '.W...', 'W....', 'W....', 'w....'], { W: '#ffffff', w: K.violet[5] }, cx - 12, cy - 12);
    t.px(cx + 9, cy + 10, K.violet[5]); t.px(cx + 10, cy + 9, K.violet[5]);
  });
  layer(s, (t) => { t.fill(box(cx - 6, 37, 12, 3), (x, y) => K.brass[y === 37 ? 5 : x < cx ? 4 : 2]); });
  return anchor(s, cx, 50);
}
function shard(s, bx, by, ang, len, w, R, tip = 6) {
  const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
  const P = (a, b) => [bx + dx * a + nx * b, by + dy * a + ny * b];
  const pts = [P(0, -w), P(len - tip, -w), P(len, 0), P(len - tip, w), P(0, w)];
  const inside = poly(pts); const litLeft = nx * -0.62 + ny * -0.72 < 0; // which side faces the light
  s.fill(inside, (x, y) => {
    const px = x + 0.5 - bx, py = y + 0.5 - by; const along = px * dx + py * dy; const across = (px * nx + py * ny) / w;
    const side = across < -0.3 ? -1 : across > 0.3 ? 1 : 0; const lit = litLeft ? -side : side;
    if (along > len - tip) return R[across < 0 === litLeft ? 6 : 3];
    return R[lit > 0 ? 5 : lit < 0 ? 2 : 4];
  });
  return pts;
}
function iceCrystal() {
  const s = new Spr(54, 50); const cx = 27, by = 42; const I = K.ice;
  layer(s, (t) => {
    shard(t, cx - 9, by, -Math.PI / 2 - 0.55, 22, 4, I, 5);
    shard(t, cx + 10, by, -Math.PI / 2 + 0.5, 24, 4.5, I, 6);
    shard(t, cx + 3, by - 1, -Math.PI / 2 + 0.12, 36, 5.5, I, 8);
    shard(t, cx - 4, by, -Math.PI / 2 - 0.18, 30, 5, I, 7);
    shard(t, cx - 15, by + 1, -Math.PI / 2 - 1.05, 14, 3, I, 4);
    // internal fractures
    t.line(cx + 1, by - 18, cx + 4, by - 24, (x, y) => (t.get(x, y) ? I[6] : null)); t.line(cx - 6, by - 10, cx - 4, by - 14, (x, y) => (t.get(x, y) ? I[6] : null));
  }, { soft: true });
  layer(s, (t) => { orb(t, and(ell(cx, by + 2, 21, 6), (x, y) => y <= by + 4), cx, by + 2, 21, 6, K.snow, { lo: 2, hi: 5, thr: [-0.2, 0.3, 0.7] }); for (const [x, y] of [[cx - 12, by - 1], [cx + 8, by], [cx - 2, by - 2]]) t.px(x, y, '#ffffff'); });
  glint(s, 'big', cx + 7, 5, I[5], '#ffffff'); glint(s, 'star', cx - 17, 14, I[5], '#ffffff'); glint(s, 'small', cx + 20, 20, I[5], '#ffffff');
  return anchor(s, cx, by + 4);
}
const RAINBOW = () => [K.paint_red, K.flame, K.gold, K.leaf, K.cyan, K.paint_blue, K.violet];
function prismSubject() {
  const s = new Spr(96, 48); const ax = 44, top = 4, base = 42;
  const L = [ax - 16, base], Rt = [ax + 16, base], T = [ax, top];
  // white beam in, rainbow fan out
  const g = new Glow(s.w, s.h); g.path([[0, 31], [ax - 8, 25]], ramp('#3a3a5a', '#6a6a8a', '#9a9ab8', '#c8c8e0', '#e8e8f4', '#f8f8ff', '#ffffff'), [0.6, 1.3, 2], [6, 5, 4]); g.draw(s);
  const RB = RAINBOW(); const ex = ax + 7, ey = 24;
  const XE = 96;
  for (let i = 0; i < 6; i++) { const y0 = 2 + i * 7, y1 = y0 + 7; s.fill(poly([[ex, ey + (i - 3) * 0.6], [XE, y0], [XE, y1], [ex, ey + (i - 2) * 0.6]]), (x) => RB[i][x > 80 ? 3 : 4]); }
  for (let i = 0; i < 6; i++) { const y0 = 2 + i * 7; for (let x = ex + 6; x < XE; x += 1) { const yy = Math.round(ey + (i - 3) * 0.6 + ((x - ex) / (XE - ex)) * (y0 - ey - (i - 3) * 0.6)); if (s.get(x, yy)) s.px(x, yy, RB[i][5]); } }
  layer(s, (t) => {
    bevel(t, [T, Rt, L], K.ice, { width: 2.2, face: 4, litT: 6, sideT: 5, sideD: 3, darkT: 2 });
    t.fill(poly([[ax - 2, 16], [ax + 7, 34], [ax - 10, 34]]), (x, y, o) => (o ? lt(o) : o));
    t.line(ax - 8, 25, ax + 7, 24, (x, y) => (t.get(x, y) ? '#ffffff' : null));
    t.px(ax - 1, top + 3, '#ffffff'); t.px(ax - 2, top + 5, '#ffffff');
  });
  glint(s, 'star', ax - 4, 10, K.ice[5], '#ffffff');
  return anchor(s, ax, base + 1);
}
function slinky() {
  const s = new Spr(70, 48); const RB = RAINBOW(); const x0 = 11, x1 = 59, gy = 44, apex = 7;
  const ring = (t, x, y, ax, ay, R, front) => {
    // ring seen at an angle: ellipse band, major axis along (ax, ay)
    const L = Math.hypot(ax, ay); const ux = ax / L, uy = ay / L; const a = 8, b = 2.6;
    t.fill((px, py) => { const dx = px + 0.5 - x, dy = py + 0.5 - y; const p = dx * ux + dy * uy, q = -dx * uy + dy * ux; const d = (p / a) ** 2 + (q / b) ** 2; const di = (p / (a - 1.8)) ** 2 + (q / (b - 1.3)) ** 2; return d <= 1 && di > 1; }, (px, py) => { const dx = px + 0.5 - x, dy = py + 0.5 - y; const l = -dx * 0.62 - dy * 0.72; return R[l > 3 ? 5 : l > 0 ? 4 : l > -3 ? 3 : 2]; });
    void front;
  };
  let k = 0;
  // stacked coils on the two feet
  for (const fx of [x0, x1]) for (let i = 0; i < 4; i++) layer(s, (t) => ring(t, fx, gy - i * 2.2, 1, 0, RB[(k++) % 7]), { soft: true });
  // the arch
  const N = 15;
  for (let i = 0; i <= N; i++) {
    const t0 = i / N; const a = Math.PI * t0; const x = (x0 + x1) / 2 - Math.cos(a) * ((x1 - x0) / 2), y = gy - 8 - Math.sin(a) * (gy - 8 - apex);
    const tx = Math.sin(a) * ((x1 - x0) / 2), ty = -Math.cos(a) * (gy - 8 - apex); // tangent
    layer(s, (t) => ring(t, x, y, -ty, tx, RB[(k++) % 7]), { soft: true });
  }
  return anchor(s, 35, gy + 3);
}
function lavaStone() {
  const LAVA = ramp('#0c060c', '#1e1018', '#33202a', '#4c3034', '#6a4440', '#8c5c4c', '#b0806a');
  const s = stone({ R: LAVA, vein: false, tuft: false, crack: false });
  const g = new Glow(s.w, s.h);
  for (const pts of [[[12, 14], [18, 18], [17, 24], [24, 28]], [[30, 10], [27, 17], [33, 21], [38, 28]], [[18, 18], [26, 17]], [[33, 21], [40, 18]]]) g.path(pts.map(([x, y]) => rp(x, y)), K.flame, [0.5, 1.1], [5, 3]);
  g.draw(s, 0, 0); s.fill((x, y) => !s.get(x, y + 1) && !!s.get(x, y) && false, null);
  return s;
}

const SUBJECTS = {
  apple: () => apple(),
  stone: () => stone(),
  water: () => droplet(),
  spark: () => bolt(),
  gravity: () => gravity(),
  mass: () => weight(),
  inertia: () => railBall(),
  heat: () => brazier(),
  lens: () => magnifier(),
  spring: () => coil(),
  golden_apple: goldenApple,
  rotten_apple: rottenApple,
  superposition,
  pumice,
  lodestone,
  antigravity: () => gravity({ anti: true }),
  dark_matter: () => weight({ dark: true }),
  plasma: plasmaGlobe,
  ice: iceCrystal,
  prism: prismSubject,
  slinky,
  lava: lavaStone,
  mini: () => miniApple(),
};

// ======================================================================== backdrops
// Backdrops for the 106x63 art window: pixel-art scenes, never cartoon effects.
// NATURE (matter / instrument / move cards): Greek meadows with olive groves, a sea horizon at dusk under
// limestone cliffs, a river valley and a starry night over the hills. Layers recede with atmospheric
// perspective (far ridges sit close to the sky colour); every material is a short hue-shifted ramp.
// SPACE (energy / law / power cards and named combos): nebulae, a spiral galaxy, a gas giant, Earth rising
// over a cratered moon, and star fields in three depths. Each card picks a variant from its seed.

const BW = 106, BH = 63;
const GY = 53; // ground line for scenes that have one

// ---------- palettes (all registered ramps so shadows can darken them) ----------
const P = {
  // golden-hour meadow
  daySky: ramp('#3a62a8', '#4874b6', '#5a88c2', '#729ccc', '#8eb0d4', '#acc4d8', '#cad4d2', '#e6dcc0'),
  dayFar: ramp('#5e6e9c', '#7282ac', '#8898ba', '#a0aec8'),
  dayMid: ramp('#465c5a', '#566e62', '#6a8268', '#82966e'),
  dayNear: ramp('#2c4426', '#3e5a2c', '#547234', '#6e8c3c', '#8ca648', '#aebe5e'),
  olive: ramp('#1e281e', '#2e3a28', '#46553a', '#62724a', '#82905c', '#a4ae78', '#c8cc9a'),
  oliveFar: ramp('#3a4c4a', '#4a5e56', '#5e7262', '#748870'),
  trunk: ramp('#22160f', '#3a2a20', '#5a4230', '#7a5a40'),
  cypress: ramp('#14221a', '#1e3224', '#2a442e', '#3a5a3a', '#4e7246'),
  meadow: ramp('#1a2a12', '#26401a', '#345a20', '#487428', '#628e30', '#80aa3e', '#a8c65a'),
  soil: ramp('#1c120e', '#2e1e16', '#46301e', '#5e4228', '#7a5a36'),
  cloud: ramp('#6a7ca4', '#8a9cbc', '#aebcd0', '#d0d8e2', '#eef0f0', '#ffffff'),
  poppy: ramp('#4a0c14', '#8a1a1e', '#c8302c', '#ec5a3a', '#ff9a6a'),
  // dusk sea and cliffs
  duskSky: ramp('#241a48', '#35225e', '#4c2a6e', '#6e3478', '#984278', '#c05a76', '#e47c6e', '#f6a86c', '#fcd08a'),
  sun: ramp('#e87a50', '#f8a860', '#ffd890', '#fff4c8'),
  sea: ramp('#1c1a40', '#24224e', '#2e2a5c', '#3a3268', '#4a3c76', '#5e4882'),
  glow: ramp('#8a4a6a', '#c46a6a', '#f09a70', '#ffd090', '#fff0c0'),
  cliff: ramp('#2a1a36', '#3e2648', '#583656', '#7a4a60', '#a0645e', '#c88466', '#e6aa7a'),
  headland: ramp('#20142a', '#322036', '#4a2e3e', '#664048', '#86584e', '#a8745a'),
  marble: ramp('#5a3a50', '#8a6070', '#c09090', '#ecc8b0', '#fff0dc'),
  // river valley morning
  valSky: ramp('#3c70b8', '#4c82c2', '#6096cc', '#7aaad4', '#98bedc', '#b8d2e2', '#d6e4e6'),
  valFar: ramp('#6e86b0', '#8298bc', '#98acc8', '#e2eaf2'),
  valMid: ramp('#3e5e56', '#4a705e', '#5a8466', '#6c9870'),
  river: ramp('#2c4a6a', '#3e6a8a', '#5a8eae', '#7cb0cc', '#a6d0e2', '#dcf0f8'),
  // starry night
  nightSky: ramp('#05061a', '#080b24', '#0c112e', '#111838', '#162042', '#1c284e', '#24325a'),
  star: ramp('#3a4478', '#5a68a8', '#8a9ad0', '#c8d4f4', '#ffffff'),
  moon: ramp('#8a8a9a', '#c2bea8', '#e8e2c4', '#fbf6e0'),
  nightFar: ramp('#1a2648', '#22305a', '#2c3c6c'),
  nightMid: ramp('#141e3a', '#1a2646', '#24325a', '#44609a'),
  nightNear: ramp('#0a1222', '#101a30', '#18243e', '#22324e', '#34486a', '#4a6488'),
  lamp: ramp('#5a2a10', '#c87a28', '#ffd070'),
  // space
  void: ramp('#020208', '#05040e', '#090718', '#0e0b22', '#15102e'),
  sstar: ramp('#2a2a52', '#4a4a80', '#7a80b8', '#b8c4ec', '#ffffff'),
  nebV: ramp('#0e0a22', '#1a1236', '#2a1a4e', '#3e2468', '#583284', '#7a46a2', '#a468c0'),
  nebM: ramp('#140818', '#2a0e2c', '#461640', '#682058', '#8e2c6e', '#b84886', '#e07aa6'),
  nebC: ramp('#06101e', '#0a1c30', '#0e2c44', '#14425a', '#1c5c72', '#2a7a8a', '#48a0a6'),
  nebO: ramp('#140a10', '#2c1218', '#4a1c20', '#702a26', '#9a3e2a', '#c45e32', '#ea8c46'),
  gal: ramp('#141a3e', '#232c5c', '#36427e', '#5262a0', '#7a8ac2', '#b0bce0', '#f2e8d0', '#fff8e8'),
  giant: ramp('#1a0e10', '#3a1e1a', '#5e3222', '#86502e', '#ae7440', '#cc9a5e', '#e6c28a', '#f6e2b8'),
  giantB: ramp('#160a0e', '#301414', '#4e2018', '#743020', '#9a4628', '#bc6234', '#d88a50', '#ecb27a'),
  ring: ramp('#3a2e2a', '#6a5a4a', '#9a8668', '#c4b088', '#e6d4aa'),
  rock: ramp('#0e0c14', '#1c1a24', '#2c2a36', '#403e4c', '#585666', '#747284', '#9896a6', '#c0beca'),
  dust: ramp('#120e10', '#22181a', '#342426', '#4a3434', '#664a44', '#866456', '#a6826a'),
};
const BGR = P;

// ---------- helpers ----------
const nz = (seed) => makeNoise(seed);
// a sky laid in with a broad brush: colour bands whose edges wander a few pixels (never ruled straight), then the
// engraver's sky over the zenith: fine horizontal lines, closer near the top, broken and wavering like a burin's
function sky(s, cols, stops, n, y1 = BH, { lines = true } = {}) {
  const sd = Math.floor(n(3.3, 7.1) * 9973) + 1;
  s.fill((x, y) => y < y1, (x, y) => { let k = 0; while (k + 1 < stops.length && y >= stops[k + 1] + Math.round((vn(x * 0.06 + k * 5.1, k * 2.3, sd) - 0.5) * 5 + (vn(x * 0.31, k * 1.7, sd + 1) - 0.5) * 1.6)) k++; return cols[Math.min(cols.length - 1, k)]; });
  if (!lines) return;
  const top = Math.min(y1 - 2, stops[Math.min(3, stops.length - 1)]); const r = rng(sd);
  for (let y = 1 + Math.floor(r() * 2); y < top; y += y < top * 0.4 ? 3 : 4) {
    let x = Math.floor(r() * 4) - 2, yy = y;
    while (x < BW) { const len = 3 + Math.floor(r() * 11); for (let i = 0; i < len && x < BW; i++, x++) { const c = s.get(x, yy); if (c && cols.includes(c)) s.px(x, yy, dk(c)); } x += 1 + Math.floor(r() * (y < top * 0.4 ? 3 : 6)); if (r() < 0.18) yy = y + (r() < 0.5 ? 1 : 0); }
  }
}
// a ridge line y = h(x)
const ridge = (n, base, amp, f, off = 0, oct = 4) => (x) => base - amp * n.fbm(x * f + off, off * 0.37, oct);
// a faceted range: lit where the terrain rises to the right (faces the light from the left)
function range(s, h, lit, shade, { rim = null, snow = null, snowLine = -1, until = BH, deep = null, deepAt = 99 } = {}) {
  for (let x = 0; x < BW; x++) {
    const top = Math.round(h(x));
    for (let y = Math.max(0, top); y < until; y++) {
      const k = y - h(x); const L = h(x + k * 0.8 + 1) < h(x - k * 0.8 - 1);
      let c = L ? lit : shade;
      if (deep && k > deepAt) c = deep;
      if (snow && top < snowLine && k < (snowLine - top) * 0.6 + 1) c = L ? snow[1] : snow[0];
      if (rim && y === top && L) c = rim;
      s.px(x, y, c);
    }
  }
}
// rolling hill band filled with a flat tone, a lit crest and a shaded lower edge
function hill(s, h, cols, until = BH) {
  for (let x = 0; x < BW; x++) { const top = Math.round(h(x)); for (let y = Math.max(0, top); y < until; y++) { const k = y - top; const slope = h(x + 2) - h(x - 2); s.px(x, y, k === 0 ? cols[slope > 0.4 ? 2 : 3] : k < 3 && slope < -0.3 ? cols[2] : cols[1]); } }
}
// a cumulus laid in by hand (never a round blob): a flat base, billowing heads of uneven size, a lit crown on each head,
// a cool belly inked along its underside (the line broken), and a wisp dragged off one end. C: 6 tones, dark -> light
function cloud(s, x0, yb, w, h, C, r) {
  const heads = []; for (let x = x0 + 1; x < x0 + w - 1;) { const rw = 1.6 + r() * Math.min(4.5, w * 0.2); const k = 1 - Math.abs((x + rw - x0) / w - 0.5) * 1.1; heads.push([x + rw, rw, Math.max(1.5, h * (0.5 + r() * 0.5) * k)]); x += rw * (1.2 + r() * 0.6); }
  const top = (px) => { let t = 1e9; for (const [cx, rw, hb] of heads) { const d = (px + 0.5 - cx) / (rw + 0.6); if (Math.abs(d) < 1) t = Math.min(t, yb - hb * Math.sqrt(1 - d * d)); } return t; };
  const ins = (px, py) => px >= x0 && px < x0 + w && py <= yb && py + 0.5 >= top(px);
  s.fill(ins, (px, py) => { if (!ins(px, py - 1)) return C[5]; if (!ins(px, py - 2) && !ins(px + 1, py - 1)) return C[5]; if (!ins(px, py - 2)) return C[4]; if (py >= yb) return C[2]; return py > yb - h * 0.4 ? C[3] : C[4]; });
  for (let px = x0; px < x0 + w; px++) if (ins(px, yb) && r() > 0.3) s.px(px, yb + 1, C[1]);
  const wl = 3 + Math.floor(r() * 6), dir = r() < 0.5 ? -1 : 1, sx = dir < 0 ? x0 - 1 : x0 + w; for (let i = 0; i < wl; i++) s.px(sx + dir * i, yb - (i > wl * 0.6 ? 1 : 0), i < wl - 2 ? C[3] : C[2]);
}
// stratus: a thin wisp of cloud, now a small flat-based cumulus dabbed by hand
function streak(s, x0, y, len, top, body, C = null) { const r = rng(x0 * 31 + y * 7 + len); cloud(s, x0, y, len, Math.max(2, Math.round(len / 5)), C || BGR.cloud, r); void top; void body; }
// a little v of a bird, two strokes of the pen
function bird(s, x, y, c, big = false) { if (big) s.grid(['a...a', '.a.a.', '..a..'], { a: c }, x, y); else s.grid(['a.a', '.a.'], { a: c }, x, y); }

const OLIVE = ['...aab...', '.aabbbcb.', 'abbbcbccd', '.bccdccd.', '..dd.cdd.', '....e....', '...ef....', '..eeff...'];
const OLIVE_S = ['.ab..', 'abbc.', '.ccd.', '..e..'];
const CYPRESS = ['.a.', '.ab', 'abb', 'abc', 'abc', 'bbc', 'bcc', 'bcc', '.c.', '.e.'];
function olive(s, x, y, small = false, O = P.olive, T = P.trunk) { s.grid(small ? OLIVE_S : OLIVE, { a: O[6], b: O[5], c: O[4], d: O[3], e: T[2], f: T[1] }, x, y); }
function oliveFar(s, x, y) { s.grid(OLIVE_S, { a: P.oliveFar[3], b: P.oliveFar[2], c: P.oliveFar[1], d: P.oliveFar[0], e: P.oliveFar[0] }, x, y); }
function cypress(s, x, y, C = P.cypress) { s.grid(CYPRESS, { a: C[4], b: C[3], c: C[2], e: P.trunk[1] }, x, y); }

// foreground meadow with grass blades, flowers and stones
function meadow(s, r, G = P.meadow, S = P.soil, flowers = true) {
  s.fill((x, y) => y >= GY, (x, y) => { const d = y - GY; if (d === 0) return G[5]; if (d === 1) return G[4]; if (d < 4) return (x * 7 + d * 3) % 9 === 0 ? G[4] : G[3]; if (d < 6) return (x * 5 + d) % 7 === 0 ? G[3] : G[2]; return d < 8 ? S[3] : S[2]; });
  for (let x = 1; x < BW - 1; x += 2 + Math.floor(r() * 3)) { const h = 1 + Math.floor(r() * 3); for (let j = 1; j <= h; j++) s.px(x + (j === 3 ? 1 : 0), GY - j, j === h ? G[6] : G[5]); }
  if (flowers) for (let i = 0; i < 9; i++) { const x = 2 + Math.floor(r() * (BW - 4)), y = GY + 1 + Math.floor(r() * 4); if (r() < 0.55) { s.px(x, y, P.poppy[3]); s.px(x, y + 1, P.poppy[1]); s.px(x + 1, y, P.poppy[2]); } else { s.px(x, y, '#f4f0e0'); s.px(x + 1, y, '#e8c040'); } }
  for (let i = 0; i < 4; i++) { const x = 3 + Math.floor(r() * (BW - 6)), y = GY + 7 + Math.floor(r() * 2); s.px(x, y, S[4]); s.px(x + 1, y, S[3]); s.px(x, y + 1, S[1]); }
}

// ---------- NATURE scenes ----------
function meadowScene(s, r, n) {
  sky(s, P.daySky, [0, 7, 14, 20, 25, 30, 34, 38], n);
  streak(s, 8, 11, 16, P.cloud[5], P.cloud[3]); streak(s, 64, 8, 22, P.cloud[5], P.cloud[3]); streak(s, 80, 15, 10, P.cloud[4], P.cloud[2]);
  bird(s, 34 + Math.floor(r() * 14), 7, P.daySky[0], true); bird(s, 44 + Math.floor(r() * 12), 4, P.daySky[1]);
  range(s, ridge(n, 38, 16, 0.045, 3.1), P.dayFar[3], P.dayFar[1], { rim: P.dayFar[3] });
  hill(s, ridge(n, 44, 7, 0.03, 7.7, 3), P.dayMid);
  for (let x = 3; x < BW; x += 6 + Math.floor(r() * 5)) { const h = ridge(n, 44, 7, 0.03, 7.7, 3)(x); if (r() < 0.7) oliveFar(s, x, Math.round(h) - 2); }
  hill(s, ridge(n, 50, 5, 0.025, 13.3, 3), P.dayNear);
  for (const [x, sm] of [[6, 0], [18, 1], [84, 0], [97, 1]]) { const h = Math.round(ridge(n, 50, 5, 0.025, 13.3, 3)(x + 4)); olive(s, x, h - (sm ? 3 : 7), !!sm); }
  cypress(s, 31, Math.round(ridge(n, 50, 5, 0.025, 13.3, 3)(32)) - 9); cypress(s, 74, Math.round(ridge(n, 50, 5, 0.025, 13.3, 3)(75)) - 9);
  meadow(s, r);
}
function seaScene(s, r, n) {
  const hz = 37;
  sky(s, P.duskSky, [0, 5, 10, 15, 20, 25, 29, 33, 35], n, hz);
  // setting sun sitting on the horizon, a band of glow either side
  const sx = 24 + Math.floor(r() * 50);
  s.fill(ell(sx, hz, 6.5, 6.5), (x, y) => (y < hz ? (ell(sx - 1, hz - 1, 4.5, 4.5)(x, y) ? P.sun[3] : P.sun[2]) : null)); s.fill((x, y) => y === hz - 1 && Math.abs(x - sx) < 9 && !(Math.abs(x - sx) < 6), P.sun[1]);
  { const DC = P.duskSky.slice(3); streak(s, sx - 16, 18, 12, 0, 0, DC); streak(s, sx + 6, 13, 18, 0, 0, DC); streak(s, 4, 26, 10, 0, 0, DC); }
  bird(s, (sx + 30) % 90 + 6, 8, P.duskSky[0], true); bird(s, (sx + 40) % 90 + 6, 12, P.duskSky[1]);
  // sea: darkening toward the viewer, the sun's road in broken strokes, wave glints
  s.fill((x, y) => y >= hz, (x, y) => P.sea[Math.max(0, 5 - Math.floor((y - hz) / 3))]);
  for (let y = hz; y < GY; y += 1 + ((y - hz) > 6 ? 1 : 0)) { const w = 3 + (y - hz) * 0.6; const c = P.glow[y - hz < 2 ? 4 : y - hz < 6 ? 3 : 2]; let x = Math.round(sx - w + r() * 2); while (x < sx + w) { const len = 2 + Math.floor(r() * 4); for (let i = 0; i < len && x + i <= sx + w; i++) s.px(x + i, y, c); x += len + 1 + Math.floor(r() * 3); } }
  for (let i = 0; i < 12; i++) { const x = Math.floor(r() * BW), y = hz + 3 + Math.floor(r() * 12); for (let j = 0; j < 3; j++) s.px(x + j, y, P.sea[5]); }
  // limestone cliff on one side: faceted face with strata, a ruined temple on the flat top
  const left = r() < 0.5; const cx = (x) => (left ? x : BW - 1 - x);
  const ct = (x) => (x < 26 ? 15 + Math.round(2 * n.fbm(x * 0.15, 4.4, 2)) : 15 + (x - 26) * 2.6);
  for (let x = 0; x < 40; x++) {
    const top = Math.round(ct(x));
    for (let y = top; y < GY; y++) {
      const k = y - top; const plate = n.fbm(x * 0.22 + 3, y * 0.07, 2); const front = x > 25; let c = P.cliff[front ? (plate > 0.55 ? 6 : 5) : plate > 0.62 ? 4 : plate > 0.45 ? 3 : 2];
      if (k === 0) c = P.cliff[6]; else if (y > GY - 5) c = P.cliff[front ? 3 : 1];
      if (y % 8 === 3 && k > 2 && n(x * 0.3, y) > 0.45) c = dk(c);
      s.px(cx(x), y, c);
    }
  }
  s.grid(['...aaaaa...', '.aabbbbbcc.', 'abbbbbbbbcc', 'a.b.b.b...c', 'a.b.b.b...c', 'a.b.b.b..b.', 'aaaaaaaaacc'], { a: P.marble[4], b: P.marble[3], c: P.marble[2] }, left ? 7 : BW - 18, Math.round(ct(12)) - 7);
  // headland in the foreground
  s.fill((x, y) => y >= GY - (Math.sin(x * 0.2) > 0.6 ? 1 : 0), (x, y) => { const d = y - GY; return d <= 0 ? P.headland[5] : d === 1 ? P.headland[4] : (x * 3 + y * 5) % 11 === 0 ? P.headland[3] : d > 6 ? P.headland[1] : P.headland[2]; });
  for (let x = 2; x < BW; x += 3 + Math.floor(r() * 4)) { s.px(x, GY - 1, P.headland[5]); if (r() < 0.4) s.px(x, GY - 2, P.headland[5]); }
}
function valleyScene(s, r, n) {
  sky(s, P.valSky, [0, 8, 15, 21, 26, 30, 34], n);
  cloud(s, Math.round(10 + r() * 10), 12, 26, 9, P.cloud, r); cloud(s, Math.round(70 + r() * 10), 8, 20, 6, P.cloud, r);
  bird(s, 46 + Math.floor(r() * 10), 6, P.valSky[0], true); bird(s, 58 + Math.floor(r() * 8), 10, P.valSky[1]);
  range(s, ridge(n, 37, 18, 0.05, 5.3), P.valFar[2], P.valFar[0], { snow: [P.valFar[2], P.valFar[3]], snowLine: 27, rim: P.valFar[3] });
  // valley sides sloping down to the river
  const L = (x) => 40 + Math.max(0, x - 30) * 0.35 + 2 * n.fbm(x * 0.1, 2, 2), R = (x) => 40 + Math.max(0, 76 - x) * 0.35 + 2 * n.fbm(x * 0.1, 5, 2);
  for (let x = 0; x < BW; x++) { const t = Math.round(Math.min(L(x), R(x))); for (let y = t; y < GY; y++) s.px(x, y, y === t ? P.valMid[3] : y > t + 6 ? P.dayNear[2] : P.valMid[1]); }
  // the river: narrow far away, widening and bending toward us
  for (let y = 44; y < GY + 10; y++) { const t = (y - 44) / 19; const c = 53 + Math.sin(t * 3.2 + 0.5) * 9 * t; const w = 1 + t * 9; for (let x = Math.round(c - w); x <= Math.round(c + w); x++) { const e = Math.abs(x - c) > w - 1; const rip = (y % 3 === 0) && Math.abs(x - c + (y % 5) - 2) < w * 0.4; s.px(x, y, e ? P.river[1] : rip ? P.river[5] : y < 48 ? P.river[4] : P.river[3]); } }
  for (const [x, sm] of [[8, 0], [22, 1], [80, 0], [94, 1], [36, 1]]) { const h = Math.round(Math.min(L(x + 4), R(x + 4))); olive(s, x, h - (sm ? 3 : 7), !!sm); }
  cypress(s, 66, Math.round(R(67)) - 9); cypress(s, 70, Math.round(R(71)) - 8);
  meadow(s, r);
  for (let y = GY; y < BH; y++) { const t = (y - 44) / 19; const c = 53 + Math.sin(t * 3.2 + 0.5) * 9 * t; const w = 1 + t * 9; for (let x = Math.round(c - w); x <= Math.round(c + w); x++) s.px(x, y, Math.abs(x - c) > w - 1 ? P.river[1] : (y % 3 === 1 && Math.abs(x - c - (y % 4) + 1) < w * 0.45) ? P.river[4] : P.river[2]); }
}
function nightScene(s, r, n) {
  sky(s, P.nightSky, [0, 8, 16, 23, 29, 34, 38], n);
  // the milky way: a diagonal band of faint dust and dense small stars
  s.fill((x, y) => { const d = Math.abs(y - (4 + x * 0.32)); return d < 6 + 3 * n.fbm(x * 0.15, y * 0.15, 3) - 1.5; }, (x, y, o) => (n.fbm(x * 0.2, y * 0.25, 3) > 0.52 ? P.nightSky[Math.min(6, (P.nightSky.indexOf(o) + 2))] : P.nightSky[Math.min(6, (P.nightSky.indexOf(o) + 1))]));
  for (let i = 0; i < 70; i++) { const x = Math.floor(r() * BW), y = Math.floor(r() * 40); const band = Math.abs(y - (4 + x * 0.32)) < 6; if (!band && r() < 0.5) continue; s.px(x, y, P.star[band ? Math.floor(r() * 3) : Math.floor(r() * 2) + 1]); }
  for (let i = 0; i < 9; i++) { const x = 3 + Math.floor(r() * (BW - 6)), y = 2 + Math.floor(r() * 30); s.px(x, y, P.star[4]); if (i < 3) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) s.px(x + a, y + b, P.star[2]); }
  // crescent moon
  const mx = 14 + Math.floor(r() * 76), my = 9;
  s.fill((x, y) => ell(mx, my, 5, 5)(x, y) && !ell(mx + 2.4, my - 1.4, 4.6, 4.6)(x, y), (x, y) => P.moon[x < mx - 2 ? 3 : 2]);
  range(s, ridge(n, 40, 9, 0.04, 2.2), P.nightFar[2], P.nightFar[1], { rim: P.nightMid[3] });
  hill(s, ridge(n, 46, 5, 0.03, 8.8, 3), [P.nightMid[0], P.nightMid[1], P.nightMid[3], P.nightMid[2]]);
  const hx = 60 + Math.floor(r() * 30), hh = Math.round(ridge(n, 46, 5, 0.03, 8.8, 3)(hx + 3));
  s.grid(['..aa...', '.aaaa..', 'abbbbb.', 'bbcbbb.', 'bbcbbb.'], { a: P.nightMid[3], b: P.nightMid[1], c: P.lamp[2] }, hx, hh - 4);
  hill(s, ridge(n, 50, 4, 0.025, 15.1, 3), [P.nightNear[1], P.nightNear[2], P.nightNear[4], P.nightNear[3]]);
  for (const x of [10, 88]) olive(s, x, Math.round(ridge(n, 50, 4, 0.025, 15.1, 3)(x + 4)) - 7, false, ramp('#060a14', '#0a101e', '#101a2c', '#16223a', '#1e2e4a', '#2e4466', '#466088'), ramp('#04060c', '#080c16', '#0e1420', '#141c2c'));
  meadow(s, r, P.nightNear, ramp('#04060c', '#080c16', '#0c1220', '#121a2a', '#1a2434'), false);
  for (let i = 0; i < 6; i++) { const x = 4 + Math.floor(r() * (BW - 8)), y = GY - 6 + Math.floor(r() * 4); s.px(x, y, '#d8f07a'); } // fireflies
}

// ---------- SPACE scenes ----------
function starfield(s, r, n, dens = 1) {
  for (let i = 0; i < 110 * dens; i++) s.px(Math.floor(r() * BW), Math.floor(r() * BH), P.sstar[0]);
  for (let i = 0; i < 40 * dens; i++) s.px(Math.floor(r() * BW), Math.floor(r() * BH), P.sstar[r() < 0.5 ? 1 : 2]);
  for (let i = 0; i < 7 * dens; i++) { const x = 2 + Math.floor(r() * (BW - 4)), y = 2 + Math.floor(r() * (BH - 4)); const tint = ['#ffffff', '#cfe4ff', '#fff0c8', '#ffd0d0'][i % 4]; s.px(x, y, tint); if (i % 3 === 0) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) s.px(x + a, y + b, P.sstar[2]); }
}
// emission nebula, laid in with a dry brush: long filaments combed along a wandering spine (never a round cloud), its
// edge torn into wisps, dark dust lanes dragged through it in the same direction, a few brighter knots
function nebula(s, n, R, cx, cy, rx, ry, f = 0.07, warp = 0) {
  const a = -0.3 + (n.fbm(warp * 0.7 + 3.1, 1.7, 2) - 0.5) * 1.2, ca = Math.cos(a), sa = Math.sin(a); const bend = (n.fbm(warp + 9, 2.2, 2) - 0.5) * 0.04;
  s.fill(() => true, (x, y, o) => {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy; let u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
    v -= bend * u * u + (n.fbm(u * 0.05 + warp, 7.3, 2) - 0.5) * ry * 0.9; // the spine wanders
    const wv = ry * (0.55 + 0.7 * n.fbm(u * 0.04 + warp * 2, 3.9, 2)); // and swells and pinches along its length
    const env = 1 - Math.pow(Math.abs(u) / rx, 1.6) - Math.abs(v) / wv; if (env <= -0.25) return o;
    const comb = Math.sin(v * 1.9 + n.fbm(u * 0.07 + warp, 5.5, 2) * 9) > 0.55 ? 0.045 : 0; // the dry brush's bristles
    const vv = n.fbm(u * f * 0.42 + warp, v * f * 2.3 + warp * 0.5, 3) + env * 0.42 + 0.05 + comb; // combed: stretched along the spine
    const t = vv < 0.64 ? -1 : vv < 0.71 ? 1 : vv < 0.79 ? 2 : vv < 0.86 ? 3 : vv < 0.92 ? 4 : vv < 0.98 ? 5 : 6;
    if (t < 0) return o; const lane = n.fbm(u * 0.03 + 40, v * 0.2 + 40, 2); return R[Math.max(1, t - (lane > 0.6 ? 2 : lane > 0.55 ? 1 : 0))];
  });
}
function galaxy(s, r, cx, cy, size, tilt = 0.42, rot = 0.4) {
  const G = P.gal; const pts = [];
  for (let arm = 0; arm < 2; arm++) for (let i = 0; i < 160; i++) { const t = i / 160; const a = rot + arm * Math.PI + t * 4.2; const rr = 2 + t * size; const jx = (r() - 0.5) * 3 * t, jy = (r() - 0.5) * 3 * t; pts.push([cx + Math.cos(a) * rr + jx, cy + Math.sin(a) * rr * tilt + jy, t]); }
  // the halo brushed in: its edge frayed by the brush and dragged along the disc, never a clean oval
  const halo = (k, f) => (x, y) => { const dx = (x + 0.5 - cx) / (size * k), dy = (y + 0.5 - cy) / (size * k * tilt + 1); const a = Math.atan2(dy, dx); return Math.hypot(dx, dy) < 1 + (vn(a * 2.2 + f, Math.hypot(dx, dy) * 3, 17 + f) - 0.5) * 0.5 + (hh(x >> 1, y, 19 + f) - 0.5) * 0.12; };
  s.fill(halo(1.08, 0), (x, y, o) => (P.void.includes(o) || P.sstar.includes(o) ? G[0] : o));
  s.fill(halo(0.7, 5), (x, y, o) => (o === G[0] ? G[1] : o));
  for (const [x, y, t] of pts) { const c = t < 0.25 ? G[5] : t < 0.5 ? G[4] : t < 0.75 ? G[3] : G[2]; s.px(x, y, c); }
  s.fill(ell(cx, cy, size * 0.35, size * 0.35 * tilt + 0.5), (x, y, o) => (o === G[5] || o === G[4] ? o : G[4]));
  s.fill(ell(cx, cy, size * 0.2, size * 0.2 * tilt + 0.5), G[6]); s.fill(ell(cx, cy, 1.6, 1.1), G[7]);
}
function gasGiant(s, cx, cy, rad, ringTilt = 0.22) {
  const Gt = P.giant, Gb = P.giantB; const L = [-0.75, -0.35, 0.56];
  const ringPts = (front) => { for (let a = 0; a < Math.PI * 2; a += 0.004) { const isFront = Math.sin(a) > 0; if (isFront !== front) continue; for (const k of [1.45, 1.55, 1.62, 1.75]) { const x = cx + Math.cos(a) * rad * k, y = cy + Math.sin(a) * rad * k * ringTilt; if (k === 1.62) continue; s.px(x, y, P.ring[k > 1.7 ? 2 : front ? 4 : 3]); } } };
  ringPts(false);
  s.fill(ell(cx, cy, rad, rad), (x, y) => {
    const dx = (x + 0.5 - cx) / rad, dy = (y + 0.5 - cy) / rad; const nzv = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy)); const l = dx * L[0] + dy * L[1] + nzv * L[2];
    const lat = Math.asin(Math.max(-1, Math.min(1, dy))); const band = Math.floor((lat + 1.6) * 5.5 + Math.sin(dx * 3 + lat * 6) * 0.6) % 3; const R = band === 1 ? Gb : Gt;
    const t = l < -0.25 ? 1 : l < 0.05 ? 2 : l < 0.3 ? 3 : l < 0.55 ? 4 : l < 0.75 ? 5 : 6; return R[t];
  });
  ringPts(true);
}
function moonGround(s, r, n) {
  const R = P.rock; const top = (x) => GY - 1 + Math.round(((x - 53) / 53) ** 2 * 2.2 + 1.2 * n.fbm(x * 0.06, 11, 2) - 0.6);
  for (let x = 0; x < BW; x++) { const t = top(x); for (let y = t; y < BH; y++) { const d = y - t; const patch = n.fbm(x * 0.09, y * 0.22 + 5, 2); s.px(x, y, d === 0 ? R[6] : d === 1 ? R[5] : patch > 0.6 ? R[3] : patch < 0.38 ? R[5] : R[4]); } }
  s.clean((x, y) => y > GY, 2);
  // craters: raised rim lit on the far edge, a shadowed inner wall toward the light, a lit inner wall opposite
  const craters = [];
  for (let i = 0; i < 5; i++) { const y = GY + 2 + Math.floor(r() * 7); const rx = 2 + (y - GY) * 0.7 + r() * 2; craters.push([4 + Math.floor(r() * (BW - 8)), y, rx]); }
  for (const [x, y, rx] of craters.sort((a, b) => a[1] - b[1])) {
    const ry = Math.max(1, rx * 0.32);
    s.fill(ell(x, y - 0.4, rx + 1, ry + 1), (px, py) => (py < y ? R[6] : R[5]));
    s.fill(ell(x, y, rx, ry), R[3]);
    s.fill((px, py) => ell(x, y, rx, ry)(px, py) && !ell(x + rx * 0.35, y + ry * 0.3, rx, ry)(px, py), R[1]);
    s.fill((px, py) => ell(x, y, rx, ry)(px, py) && !ell(x - rx * 0.3, y - ry * 0.2, rx, ry)(px, py), R[5]);
  }
  for (let i = 0; i < 5; i++) { const x = Math.floor(r() * BW), y = GY + 1 + Math.floor(r() * 9); s.px(x, y, R[7]); s.px(x + 1, y, R[5]); s.px(x, y + 1, R[2]); s.px(x + 1, y + 1, R[2]); }
}

function nebulaScene(s, r, n, ground) {
  s.fill(() => true, P.void[1]);
  const which = Math.floor(r() * 3); const A = [P.nebM, P.nebC, P.nebO][which], Bn = [P.nebV, P.nebM, P.nebV][which];
  nebula(s, n, Bn, 72 + r() * 20, 16 + r() * 10, 34, 20, 0.05, 3);
  nebula(s, n, A, 24 + r() * 20, 26 + r() * 10, 34, 18, 0.06, 11);
  s.clean(undefined, 3);
  starfield(s, r, n);
  if (ground) moonGround(s, r, n);
}
function galaxyScene(s, r, n, ground) {
  s.fill(() => true, P.void[1]);
  nebula(s, n, P.nebV, 20, 44, 34, 18, 0.05, 21); s.clean(undefined, 3);
  starfield(s, r, n, 0.8);
  galaxy(s, r, 30 + r() * 46, 22 + r() * 8, 22 + r() * 6, 0.38 + r() * 0.12, r() * 6);
  for (let i = 0; i < 3; i++) { const x = 6 + Math.floor(r() * (BW - 12)), y = 4 + Math.floor(r() * 40); s.fill(ell(x, y, 2.2, 0.9), P.gal[2]); s.px(x, y, P.gal[4]); }
  if (ground) moonGround(s, r, n);
}
function planetScene(s, r, n, ground) {
  s.fill(() => true, P.void[1]);
  nebula(s, n, P.nebC, 26, 40, 40, 18, 0.05, 31); s.clean(undefined, 3);
  starfield(s, r, n, 0.8);
  if (ground) { // Earth rising over the moon
    const e = earth(7); e.draw(s, 66 + Math.floor(r() * 20), 6 + Math.floor(r() * 6));
    gasGiant(s, 14 + r() * 10, 12, 6, 0.3);
    moonGround(s, r, n);
  } else {
    const left = r() < 0.5; gasGiant(s, left ? 6 : 100, 52, 17, 0.24);
    const m = new Spr(BW, BH); m.fill(ell(left ? 86 : 22, 12, 4, 4), (x, y) => P.rock[x + y < (left ? 98 : 34) ? 6 : 4]); m.outline({ col: P.rock[1] }); m.draw(s);
  }
}
function deepFieldScene(s, r, n, ground) {
  s.fill(() => true, P.void[1]);
  nebula(s, n, P.nebV, 60, 26, 46, 22, 0.045, 41); s.clean(undefined, 3);
  starfield(s, r, n, 1.4);
  for (let i = 0; i < 6; i++) { const x = 6 + Math.floor(r() * (BW - 12)), y = 4 + Math.floor(r() * 44); const big = i < 2; s.fill(ell(x, y, big ? 3.5 : 2, big ? 1.4 : 0.9), P.gal[big ? 3 : 2]); s.fill(ell(x, y, big ? 1.6 : 1, 0.7), P.gal[big ? 5 : 4]); s.px(x, y, P.gal[6]); }
  if (ground) moonGround(s, r, n);
}

const NATURE = [meadowScene, seaScene, valleyScene, nightScene];
const SPACE = [nebulaScene, galaxyScene, planetScene, deepFieldScene];

function backdrop(kind, seed = 1) {
  const s = new Spr(BW, BH); const r = rng(seed * 7 + 3); const n = nz(seed % 997 + 1);
  const pick = (arr) => arr[((seed >>> 3) ^ (seed >>> 11)) % arr.length];
  if (kind === 'matter' || kind === 'tool' || kind === 'move') { pick(NATURE)(s, r, n); s.ground = GY; }
  else if (kind === 'energy' || kind === 'law') { pick(SPACE)(s, r, n, true); s.ground = GY - 1; }
  else { pick(SPACE)(s, r, n, false); s.ground = null; }
  handPaint(s, seed);
  return s;
}

// backlight: on very dark skies, a one-pixel dim halo around a subject keeps its silhouette readable
const DARK = new Set([...P.void, ...P.nightSky.slice(0, 3), P.sstar[0], P.sstar[1], P.nebV[0], P.nebV[1], P.nebC[0], P.nebC[1], P.nebM[0], P.nebM[1], P.nebO[0], P.nebO[1]]);
function backlight(s, sub, ox, oy, col = '#2c2a54') {
  const at = (x, y) => !!sub.get(x - ox, y - oy);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    if (at(x, y) || !DARK.has(s.get(x, y))) continue;
    let near = false; for (let j = -1; j <= 1 && !near; j++) for (let i = -1; i <= 1; i++) if (at(x + i, y + j)) { near = true; break; }
    if (near) s.px(x, y, col);
  }
}

// contact shadow on the ground under a subject: two flat steps darker than whatever is there
function shadow(s, cx, gy, w) {
  if (gy == null) return;
  const rx = Math.max(6, w / 2), ry = Math.max(1.5, w / 14);
  s.fill(ell(cx, gy + 0.5, rx, ry), (x, y, o) => (o ? dk(o, 1) : o));
  s.fill(ell(cx, gy + 0.5, rx * 0.68, ry * 0.7), (x, y, o) => (o ? dk(o, 1) : o));
}

// ======================================================================== frame
// The card frame as hand-built pixel art at 120x168: carved brass lip with beaded moulding, recessed enamel
// channel in the kind's colour, corner bosses with set stones, a swallowtail title ribbon, a brass type plaque,
// a parchment text box with brass photo-corners and a Greek-key footer around the numeral tab.

const CW = 120, CH = 168;
const AX = 7, AY = 21, AW = 106, AH = 63;
const MED = [[12, 12], [107, 12]];
const TEXT_BOX = { x: 6, y: 97, w: 108, h: 56 };

const CORNER = { 0: [], 1: [1], 2: [2, 1], 3: [3, 1, 1], 4: [4, 2, 1, 1], 5: [5, 3, 2, 1, 1], 6: [6, 4, 3, 2, 1, 1] };
function rr(x0, y0, w, h, r) {
  const t = CORNER[r];
  return (x, y) => {
    if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return false;
    const dy = Math.min(y - y0, y0 + h - 1 - y); if (dy < t.length) { const dx = Math.min(x - x0, x0 + w - 1 - x); if (dx < t[dy]) return false; }
    return true;
  };
}
// which side of a box a pixel is nearest to: lit (top/left) or shadow (bottom/right)
const litSide = (x, y, x0, y0, w, h) => { const t = y - y0, l = x - x0, b = y0 + h - 1 - y, r = x0 + w - 1 - x; return Math.min(t, l) <= Math.min(b, r); };

// ---- small hand-chased pieces (user 2026-12-19: hand-drawn; no circles: every boss and medallion is a cut octagon)
// a hand-cut octagon: vertices a hair off true (seeded), flat sides at distance R from the centre
function octPts(cx, cy, R, jit = 0, r = null) { const out = []; const k = R / Math.cos(Math.PI / 8); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; const f = r ? 1 + (r() - 0.5) * jit : 1; out.push([cx + Math.cos(a) * k * f, cy + Math.sin(a) * k * f]); } return out; }
// a brass boss with a faceted set stone, used on the corners
function boss(s, cx, cy, B, G, r = null) {
  s.fill(poly(octPts(cx, cy, 5.1, 0.06, r)), INKC);
  bevel(s, octPts(cx, cy, 4.3, 0.05, r), B, { width: 1.6, face: 4, litT: 6, sideT: 5, sideD: 3, darkT: 2 });
  s.fill(poly(octPts(cx, cy, 2.6, 0, null)), B[1]);
  bevel(s, octPts(cx, cy, 2.1, 0, null), G, { width: 1, face: 3, litT: 5, sideT: 4, sideD: 2, darkT: 2 });
  s.px(cx - 1, cy - 1, G[6]);
}
// the corner bracket: an L of chased brass ending in curls, with a boss over the corner
function cornerPiece(s, x, y, fx, fy, B, G, r = null) {
  const P = (dx, dy, c) => s.px(x + dx * fx, y + dy * fy, c); const worn = (i) => r && r() < 0.14; // a few rubbed spots on the arms
  for (let i = 4; i < 15; i++) { P(i, 1, i === 14 ? B[3] : worn(i) ? B[4] : B[5]); P(i, 2, i === 14 ? B[2] : B[3]); P(i, 3, INKC); P(1, i, i === 14 ? B[3] : worn(i) ? B[4] : B[5]); P(2, i, i === 14 ? B[2] : B[3]); P(3, i, INKC); }
  for (const [a, b, c] of [[15, 1, INKC], [15, 2, INKC], [14, 3, B[4]], [13, 4, B[3]], [12, 4, INKC], [14, 4, INKC], [15, 3, INKC], [1, 15, INKC], [2, 15, INKC], [3, 14, B[4]], [4, 13, B[3]], [4, 12, INKC], [4, 14, INKC], [3, 15, INKC]]) P(a, b, c);
  boss(s, x + 4 * fx + (fx < 0 ? 1 : 0), y + 4 * fy + (fy < 0 ? 1 : 0), B, G, r);
}

// Greek key (meander) band, carved into enamel; the chisel slips a little and the gilt is rubbed here and there
const MEANDER = ['XXXXXXX.', 'X.....X.', 'X.XXX.X.', 'X.X.X.X.', 'X.X...X.', 'X.XXXXX.', 'X.......', 'XXXXXXXX'];
function meander(s, x0, y0, w, E, sd = 1) {
  for (let y = 0; y < MEANDER.length; y++) for (let x = 0; x < w; x++) {
    const on = MEANDER[y][x % 8] === 'X'; if (!on) continue; if (hh(x0 + x, y0 + y, sd) < 0.05) continue; // a chipped cut
    s.px(x0 + x, y0 + y, vn((x0 + x) * 0.25, y * 0.3, sd + 1) > 0.7 ? E[0] : E[1]);
    const below = y + 1 < MEANDER.length ? MEANDER[y + 1][x % 8] === 'X' : false; if (!below && hh(x0 + x, y0 + y, sd + 2) > 0.2) s.px(x0 + x, y0 + y + 1, E[4]);
  }
}

const EMBLEM = {
  matter: ['...XX..', '..X....', '.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..X.X..'],
  law: ['..XXX..', '..XXX..', '..XXX..', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'],
  energy: ['...XXX.', '..XXX..', '.XXX...', 'XXXXXX.', '...XX..', '..XX...', '.X.....'],
  tool: ['..X.X..', '.XXXXX.', 'XXX.XXX', 'XX...XX', 'XXX.XXX', '.XXXXX.', '..X.X..'],
  move: ['X..X...', '.X..X..', '..X..X.', '...X..X', '..X..X.', '.X..X..', 'X..X...'],
  power: ['...X...', '..XXX..', 'XXXXXXX', '.XXXXX.', '..XXX..', '.XX.XX.', '.X...X.'],
};
// an unused medallion slot: the kind's emblem inlaid in brass on enamel
function emblem(s, mx, my, kind, B, seed = 1) {
  const E = ENAMEL[kind] || ENAMEL.power; medallion(s, mx, my, E, B, seed);
  const g = EMBLEM[kind] || EMBLEM.power;
  for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) if (g[j][i] === 'X') { const x = mx - 3 + i, y = my - 3 + j; if (g[j + 1]?.[i] !== 'X') s.px(x, y + 1, E[1]); }
  for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) if (g[j][i] === 'X') s.px(mx - 3 + i, my - 3 + j, g[j - 1]?.[i] !== 'X' ? B[6] : hh(i, j, seed) < 0.15 ? B[3] : B[4]);
}
// a medallion: a cut octagonal brass bezel (each face its own tone, a hand-knurled rim) round a sunk enamel field
// whose far walls catch the light; a scratch and a rubbed glint, placed by the seed
function medallion(s, mx, my, R, B, seed = 1) {
  const r = rng(seed * 5 + 3); const cx = mx + 0.5, cy = my + 0.5;
  s.fill(poly(octPts(cx, cy, 10.3, 0.05, r)), INKC);
  bevel(s, octPts(cx, cy, 9.4, 0.04, r), B, { width: 2.4, face: 4, litT: 6, sideT: 5, sideD: 3, darkT: 2 });
  for (let i = 0; i < 16; i++) { if (r() < 0.25) continue; const a = (i / 16) * Math.PI * 2 + 0.2; const x = Math.round(cx + Math.cos(a) * 8.2 - 0.5), y = Math.round(cy + Math.sin(a) * 8.2 - 0.5); const c = s.get(x, y); if (c) s.px(x, y, dk(c, 2)); } // knurling, cut by hand
  s.fill(poly(octPts(cx, cy, 6.9, 0.03, r)), B[1]);
  bevel(s, octPts(cx, cy, 6.3, 0.03, r), R, { width: 1.5, face: 3, litT: 5, sideT: 4, sideD: 2, darkT: 1, light: [0.62, 0.72] });
  hatch(s, seed + 9, -1.0, 3, (x, y, c) => (Math.abs(x + 0.5 - cx) + Math.abs(y + 0.5 - cy) < 7 && c === R[3] && x + y > mx + my + 2 ? R[2] : null), { maxLen: 4 }); // its shade, hatched
  s.px(mx - 5, my - 6, B[6]); s.px(mx - 6, my - 5, B[6]); s.px(mx - 4, my - 7, B[5]);
  if (r() < 0.7) { const a = r() * 6.28, x0 = Math.round(cx + Math.cos(a) * 8.6), y0 = Math.round(cy + Math.sin(a) * 8.6); for (let k = 0; k < 3; k++) { const c = s.get(x0 + k, y0 + (k >> 1)); if (c && rampOf(c)?.[0] === B) s.px(x0 + k, y0 + (k >> 1), lt(c)); } } // a scratch on the bezel
}

// form (rarity): a LEAF (paper) wears plain brass studs; a FOLIO (book) a stitched, grained leather field and
// sapphires; a GRIMOIRE old gilt, rubies, a darker field with gilt studs and clasps; a SPELL gilt on starry indigo.
// Everything is chased and laid by hand, seeded per card: the beads drift, tarnish gathers, the enamel is mottled, the
// text leaf is hand-ruled (heavier at its foot, lost where the light falls, the rules overshooting at the corners) on
// grained, foxed and tide-stained paper, and the outer edge is worn and chipped.
function drawFrame(s, kind, up, { ribbon = true, plaque = true, textBox = true, footer = true, form = 'paper', seed = 1 } = {}) {
  const gilt = form === 'grimoire' || form === 'spell'; const B = gilt || up ? TRIM.gold : TRIM.brass; const E = ENAMEL[form === 'spell' ? 'spell' : kind] || ENAMEL.matter;
  const G = up ? K.cyan : form === 'grimoire' ? K.paint_red : form === 'spell' ? K.violet : form === 'book' ? K.paint_blue : B;
  const sd = (seed % 100003) + 3, r = rng(sd * 7 + 1);
  // body
  s.fill(rr(0, 0, CW, CH, 6), INKC);
  // brass lip: beaded moulding chased by hand (the beads drift, a few are worn flat, tarnish and rubbed gilt in patches)
  const lip = and(rr(1, 1, CW - 2, CH - 2, 5), not(rr(3, 3, CW - 6, CH - 6, 3)));
  s.fill(lip, (x, y) => {
    const lit = litSide(x, y, 1, 1, CW - 2, CH - 2); const outer = !rr(2, 2, CW - 4, CH - 4, 4)(x, y);
    const vert = x === 1 || x === 2 || x === CW - 2 || x === CW - 3; const along = vert ? y : x; const sideK = vert ? (x < 9 ? 1 : 2) : (y < 9 ? 3 : 4);
    const ph = along + 1 + Math.floor(vn(along * 0.06, sideK * 3.1, sd) * 3.2); const bead = ph % 5; const flat = hh(Math.floor(ph / 5), sideK, sd) < 0.1;
    let t;
    if (bead === 0) t = lit ? 2 : 1;
    else if (outer) t = lit ? (bead === 1 && !flat ? 6 : 5) : (bead === 1 && !flat ? 4 : 3);
    else t = lit ? (bead === 4 ? 3 : 4) : (bead === 4 ? 2 : 3);
    const m = vn(x * 0.16, y * 0.16, sd + 4); if (m > 0.72 && t > 1) t--; else if ((gilt || up) && m < 0.22 && t < 6) t++;
    return B[t];
  });
  s.fill(and(rr(3, 3, CW - 6, CH - 6, 3), not(rr(4, 4, CW - 8, CH - 8, 2))), B[1]);
  // enamel field, laid by hand: mottled in clusters, shadowed under the lit lip (and hatched there), bright along the far edges
  s.fill(rr(4, 4, CW - 8, CH - 8, 2), (x, y) => {
    if (x === 4 || y === 4) return E[2]; if (x === CW - 5 || y === CH - 5) return E[4];
    if ((x === 5 || y === 5) && hh(x, y, sd + 5) < 0.55) return E[2];
    const m = vn(x * 0.28, y * 0.28, sd + 9) + (hh(x >> 1, y >> 1, sd + 10) - 0.5) * 0.22; return m > 0.68 ? E[2] : m < 0.22 ? E[4] : E[3];
  });
  // header: a darker band behind the ribbon
  s.fill((x, y) => x >= 5 && x <= CW - 6 && y >= 5 && y <= 18, (x, y, o) => (o === E[3] || o === E[4] ? dk(o) : o));
  if (form === 'book') { // grained leather and a running stitch inside the lip (stitches of uneven length, one or two missed)
    s.fill(rr(5, 5, CW - 10, CH - 10, 2), (x, y, o) => { const h = ((x * 73856093) ^ (y * 19349663)) >>> 0; return h % 13 === 0 ? E[2] : h % 17 === 0 ? E[4] : o; });
    const st = (i, k) => (i + Math.floor(vn(i * 0.1, k, sd + 6) * 2)) % 3 !== 0 && hh(i, k, sd + 7) > 0.06;
    for (let i = 7; i < CW - 7; i++) { if (st(i, 1)) s.px(i, 6, E[5]); if (st(i, 2)) s.px(i, CH - 7, E[5]); } for (let j = 7; j < CH - 7; j++) { if (st(j, 3)) s.px(5, j, E[5]); if (st(j, 4)) s.px(CW - 6, j, E[5]); } }
  if (form === 'grimoire') s.fill(rr(4, 4, CW - 8, CH - 8, 2), (x, y, o) => (o === E[3] ? E[2] : o === E[2] ? E[1] : o === E[4] ? E[3] : o));
  if (form === 'spell') { s.fill(rr(4, 4, CW - 8, CH - 8, 2), (x, y, o) => { const h = ((x * 2654435761) ^ (y * 40503) ^ sd) >>> 0; return h % 41 === 0 ? E[6] : h % 23 === 0 ? E[5] : o; }); }
  // art window: inked by hand (the line heavier along its foot and far side), a shadow under the top, a lit sill
  s.fill((x, y) => (x === AX - 1 || x === AX + AW || y === AY - 1 || y === AY + AH) && x >= AX - 1 && x <= AX + AW && y >= AY - 1 && y <= AY + AH, INKC);
  for (let i = AX - 2; i <= AX + AW + 1; i++) { s.px(i, AY - 2, E[2]); s.px(i, AY + AH + 1, vn(i * 0.16, 1, sd + 20) > 0.58 ? INKC : E[5]); }
  for (let j = AY - 2; j <= AY + AH + 1; j++) { s.px(AX - 2, j, E[2]); s.px(AX + AW + 1, j, vn(j * 0.16, 2, sd + 20) > 0.6 ? INKC : E[5]); }
  if (textBox) {
    const { x, y, w, h } = TEXT_BOX; const box0 = rr(x, y, w, h, 2), inner = rr(x + 1, y + 1, w - 2, h - 2, 1);
    s.fill(box0, INKC);
    const calm = (px, py) => px > x + 5 && px < x + w - 6 && py > y + 5 && py < y + h - 6; // where the words sit: the grain stays quiet
    s.fill(inner, (px, py) => {
      if (py === y + 1) return vn(px * 0.2, 1, sd + 30) > 0.22 ? PARCH[3] : PARCH[4];
      if (py === y + 2 || px === x + 1) return vn(px * 0.2, py * 0.2, sd + 31) > 0.3 ? PARCH[4] : PARCH[5];
      if (py === y + h - 2 || px === x + w - 2) return PARCH[6];
      const q = calm(px, py); const m = vn(px * 0.2, py * 0.26, sd + 32) + (hh(px, py, sd + 33) - 0.5) * (q ? 0.1 : 0.24);
      return m > (q ? 0.7 : 0.64) ? PARCH[6] : !q && m < 0.18 ? PARCH[4] : PARCH[5];
    });
    // fibres, a tide-line stain in one corner, foxing toward the edges (all quiet under the words)
    for (let i = 0; i < 12; i++) { let fx = x + 3 + r() * (w - 6), fy = y + 3 + r() * (h - 6); const a = (r() - 0.5) * 0.9 + (r() < 0.3 ? 1.5 : 0), L = 2 + Math.floor(r() * 3); for (let k = 0; k < L; k++) { const X = Math.round(fx), Y = Math.round(fy); if (inner(X, Y) && s.get(X, Y) !== PARCH[3]) s.px(X, Y, calm(X, Y) ? PARCH[6] : PARCH[4]); fx += Math.cos(a); fy += Math.sin(a); } }
    { const cxS = r() < 0.5 ? x + 9 + r() * 6 : x + w - 9 - r() * 6, cyS = r() < 0.5 ? y + 9 + r() * 4 : y + h - 9 - r() * 4, R0 = 5 + r() * 4;
      for (let py = y + 3; py < y + h - 2; py++) for (let px = x + 2; px < x + w - 2; px++) { const d = Math.hypot(px + 0.5 - cxS, (py + 0.5 - cyS) * 1.2) / R0 + (vn(px * 0.3, py * 0.3, sd + 34) - 0.5) * 0.5; if (Math.abs(d - 1) < 0.07 && hh(px, py, sd + 35) > 0.3) s.px(px, py, PARCH[4]); } }
    for (let i = 0; i < 6; i++) { const edge = r() < 0.5; const fx = edge ? (r() < 0.5 ? x + 3 + r() * 6 : x + w - 4 - r() * 6) : x + 4 + r() * (w - 8), fy = edge ? y + 4 + r() * (h - 8) : (r() < 0.5 ? y + 3 + r() * 3 : y + h - 4 - r() * 3); for (let k = 0; k < 4; k++) { const X = Math.round(fx + (r() - 0.5) * 3), Y = Math.round(fy + (r() - 0.5) * 2.4); if (inner(X, Y) && !calm(X, Y)) s.px(X, Y, k === 0 ? PARCH[2] : PARCH[3]); } }
    // the hand-ruled rule: pressed harder along the foot and far side, lost here and there in the light, overshooting
    for (let px = x + 2; px < x + w - 2; px++) { if (vn(px * 0.14, 3, sd + 36) > 0.52) s.px(px, y + h, INKC); if (vn(px * 0.2, 4, sd + 37) > 0.74) s.px(px, y, PARCH[3]); }
    for (let py = y + 2; py < y + h - 2; py++) { if (vn(py * 0.14, 5, sd + 36) > 0.55) s.px(x + w, py, INKC); if (vn(py * 0.2, 6, sd + 37) > 0.76) s.px(x, py, PARCH[3]); }
    for (const [cx0, cy0, dx, dy] of [[x, y, -1, -1], [x + w - 1, y, 1, -1], [x, y + h - 1, -1, 1], [x + w - 1, y + h - 1, 1, 1]]) { if (r() < 0.4) continue; const L = 1 + Math.floor(r() * 3); for (let k = 0; k <= L; k++) { s.px(cx0 + dx * k, cy0, INKC); } const L2 = 1 + Math.floor(r() * 2); for (let k = 0; k <= L2; k++) s.px(cx0, cy0 + dy * k, INKC); } // the rules cross at the corner
    // brass photo-corners (one a little bent)
    for (const [cx, cy, fx, fy] of [[x + 1, y + 1, 1, 1], [x + w - 2, y + 1, -1, 1], [x + 1, y + h - 2, 1, -1], [x + w - 2, y + h - 2, -1, -1]]) {
      const n = r() < 0.2 ? 3 : 4; for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) s.px(cx + i * fx, cy + j * fy, i + j === n - 1 ? INKC : i === 0 || j === 0 ? (hh(i, j, sd + cx) < 0.2 ? B[4] : B[5]) : B[3]);
    }
  }
  if (footer) {
    meander(s, 8, 155, 36, E, sd); meander(s, 76, 155, 36, E, sd + 1);
    const tx = 46, ty = 153, tw = 28, th = 12; // numeral tab
    s.fill(rr(tx, ty, tw, th, 2), INKC);
    s.fill(rr(tx + 1, ty + 1, tw - 2, th - 2, 1), (x, y) => { let t = y === ty + 1 ? 6 : y === ty + th - 2 ? 2 : x === tx + 1 ? 5 : x === tx + tw - 2 ? 3 : 4; if (vn(x * 0.3, y * 0.3, sd + 40) > 0.72 && t > 2) t--; return B[t]; });
    s.px(tx + 3, ty + 3, B[3]); s.px(tx + tw - 4, ty + 3, B[3]); s.px(tx + 3, ty + th - 4, B[3]); s.px(tx + tw - 4, ty + th - 4, B[3]);
  }
  if (plaque) {
    const px0 = 14, py0 = 85, pw = 92, ph = 11;
    s.fill(rr(px0, py0, pw, ph, 2), INKC);
    s.fill(rr(px0 + 1, py0 + 1, pw - 2, ph - 2, 1), (x, y) => { let t = y === py0 + 1 ? 6 : y === py0 + ph - 2 ? 3 : x === px0 + 1 ? 5 : x === px0 + pw - 2 ? 3 : 5; if (t === 6 && vn(x * 0.25, 1, sd + 41) > 0.7) t = 5; else if (t === 5 && vn(x * 0.18, y * 0.4, sd + 42) > 0.74) t = 4; return B[t]; });
    for (const rx of [px0 + 3, px0 + pw - 5]) { s.px(rx, py0 + 4, B[6]); s.px(rx + 1, py0 + 4, B[3]); s.px(rx, py0 + 5, B[3]); s.px(rx + 1, py0 + 5, B[2]); }
    // pen flourishes either side of the plaque, inked onto the enamel
    const FL = ['..kk...', '.k..k..', 'k..k.kk', '.kk....'];
    s.grid(FL, { k: INKC }, 6, py0 + 3); s.grid(FL, { k: INKC }, CW - 13, py0 + 3, true);
  }
  // corner bosses (top ones are hidden by medallions on most cards)
  cornerPiece(s, 0, 0, 1, 1, B, G, r); cornerPiece(s, CW - 1, 0, -1, 1, B, G, r); cornerPiece(s, 0, CH - 1, 1, -1, B, G, r); cornerPiece(s, CW - 1, CH - 1, -1, -1, B, G, r);
  if (form === 'grimoire') { // gilt studs either side of the plaque, a pair of clasps over the text leaf
    for (const x of [8, 111]) { s.fill(poly(octPts(x + 0.5, 90.5, 2.6)), INKC); bevel(s, octPts(x + 0.5, 90.5, 2.0), G, { width: 1, face: 3, litT: 5, sideT: 4, sideD: 2, darkT: 2 }); s.px(x, 90, G[6]); }
    for (const [x0, fx] of [[0, 1], [CW - 1, -1]]) { for (let i = 0; i < 10; i++) for (let j = 0; j < 9; j++) { const X = x0 + i * fx, Y = 120 + j; s.px(X, Y, j === 0 || j === 8 || i === 9 ? INKC : j === 1 ? B[6] : j === 7 ? B[2] : i % 4 === 3 ? B[3] : B[5]); } s.fill(poly(octPts(x0 + 6 * fx + 0.5, 124.5, 2.2)), G[3]); s.px(x0 + 6 * fx - (fx > 0 ? 1 : 0), 123, G[6]); }
  }
  if (ribbon) drawRibbon(s, E, sd);
  // the worn edge: the card's rim chipped and rubbed in a few places (the ink of the edge follows the chip inward)
  const ring = (x, y) => rr(0, 0, CW, CH, 6)(x, y) && !rr(1, 1, CW - 2, CH - 2, 5)(x, y);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { if (!ring(x, y)) continue; const p = y === 0 || y === CH - 1 ? x * 1.0 + (y ? 400 : 0) : y + (x ? 800 : 1200); if (vn(p * 0.13, 0.5, sd + 50) > 0.79 && x > 8 && x < CW - 9 || vn(p * 0.13, 0.5, sd + 50) > 0.79 && y > 8 && y < CH - 9) { s.del(x, y); const ix = x === 0 ? 1 : x === CW - 1 ? CW - 2 : x, iy = y === 0 ? 1 : y === CH - 1 ? CH - 2 : y; s.px(ix, iy, INKC); } }
}

// swallowtail ribbon across the header (the stitching sewn by hand: uneven, a stitch missed)
function drawRibbon(s, E, sd = 1) {
  const y0 = 5, y1 = 17, x0 = 18, x1 = CW - 19;
  const t = new Spr(CW, CH);
  for (const side of [-1, 1]) {
    const X = (v) => (side < 0 ? v : CW - 1 - v);
    t.fill(poly([[X(5), 9], [X(x0 + 1), 9], [X(x0 + 1), 21], [X(5), 21], [X(9.5), 15]].map(([a, b]) => [side < 0 ? a : a + 1, b])), (x, y) => (y === 9 ? E[3] : y >= 20 ? E[1] : E[2]));
  }
  t.outline({ col: INKC }); t.draw(s, 0, 0);
  for (let k = 0; k < 3; k++) for (let j = 0; j <= 2 - k; j++) { s.px(x0 + j, y1 + 1 + k, INKC); s.px(x1 - j, y1 + 1 + k, INKC); }
  s.fill((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1, (x, y) => {
    if (y === y0) return vn(x * 0.2, 0, sd + 60) > 0.75 ? E[5] : E[6]; if (y === y0 + 1) return E[5]; if (y === y1) return E[1]; if (y === y1 - 1) return E[2];
    const end = Math.min(x - x0, x1 - x);
    if (end < 1) return E[2]; if (end < 3) return E[3];
    const m = vn(x * 0.12, y * 0.4, sd + 61); return m > 0.74 ? E[5] : m < 0.2 ? E[3] : E[4]; // the cloth's weave catching the light unevenly
  });
  for (let x = x0 + 3; x <= x1 - 3; x++) { const ph = x + Math.floor(vn(x * 0.1, 1, sd + 62) * 2); if (ph % 3 !== 0 && hh(x, 1, sd + 63) > 0.05) s.px(x, y0 + 2, E[5]); if ((ph + 1) % 3 !== 0 && hh(x, 2, sd + 63) > 0.05) s.px(x, y1 - 2, E[3]); }
  for (let x = x0 - 1; x <= x1 + 1; x++) { s.px(x, y0 - 1, INKC); s.px(x, y1 + 1, INKC); if (vn(x * 0.18, 7, sd + 64) > 0.62) s.px(x, y1 + 2, INKC); } // the pen heavier under the ribbon
  for (let y = y0; y <= y1; y++) { s.px(x0 - 1, y, INKC); s.px(x1 + 1, y, INKC); }
}

// brass L-brackets over the four corners of the art window
function windowCorners(s, B) {
  for (const [x, y, fx, fy] of [[AX - 1, AY - 1, 1, 1], [AX + AW, AY - 1, -1, 1], [AX - 1, AY + AH, 1, -1], [AX + AW, AY + AH, -1, -1]]) {
    const inL = (i, j) => (i >= 0 && j >= 0 && ((i < 7 && j < 2) || (i < 2 && j < 7)));
    for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) {
      const X = x + i * fx, Y = y + j * fy;
      if (inL(i, j)) {
        const topEdge = j === 0 ? fy > 0 : j === 1 && i >= 2 ? fy < 0 : false; const leftEdge = i === 0 ? fx > 0 : i === 1 && j >= 2 ? fx < 0 : false;
        s.px(X, Y, i === 0 && j === 0 ? B[6] : topEdge || leftEdge ? B[5] : (i === 1 && j >= 1) || (j === 1 && i >= 1) ? B[2] : B[4]);
      } else if (inL(i - 1, j) || inL(i + 1, j) || inL(i, j - 1) || inL(i, j + 1)) s.px(X, Y, INKC);
    }
  }
}

// the lower panel on the card back: deep enamel with a stitched border and a scatter of stars
function backPanel(s) {
  const E = ENAMEL.power; const x = 6, y = 88, w = 108, h = 64;
  s.fill(rr(x, y, w, h, 2), INKC);
  s.fill(rr(x + 1, y + 1, w - 2, h - 2, 1), (px, py) => (py === y + 1 || px === x + 1 ? E[0] : E[1]));
  for (let i = x + 3; i < x + w - 3; i++) if (i % 3) { s.px(i, y + 3, E[3]); s.px(i, y + h - 4, E[3]); }
  for (let j = y + 3; j < y + h - 3; j++) if (j % 3) { s.px(x + 3, j, E[3]); s.px(x + w - 4, j, E[3]); }
  for (const [a, b] of [[14, 96], [101, 99], [22, 143], [96, 140], [60, 95], [40, 146], [80, 147], [12, 120], [107, 124]]) s.px(a, b, E[5]);
  for (const [a, b] of [[60, 95], [12, 120], [107, 124]]) { s.px(a - 1, b, E[3]); s.px(a + 1, b, E[3]); s.px(a, b - 1, E[3]); s.px(a, b + 1, E[3]); s.px(a, b, '#ffffff'); }
}

// ======================================================================== powers
// Power cards: Newton's laws as arcane force effects (see ./magic.js).
const POWER_SUBJECTS = { first_law: firstLaw, third_law: thirdLaw, gravitation, calculus, thermo, orbit: orbitSigil };

// ======================================================================== overlays
// Move cards: the core subject layered with hand-drawn modifier overlays (motion lines, weight tags, swirls,
// dust, flames, arcs, droplets, a lens glint, a spring) on a banded sky, or a cosmic sky for named specials.

const WIND = ramp('#3a4a6e', '#6a7aa0', '#9aaac4', '#c4d0e0', '#e4ecf4', '#f8fbff', '#ffffff');
const DUST = ramp('#3a2a22', '#5e4634', '#86684c', '#a88a68', '#c8ac88', '#e2ccaa', '#f6eedc');

const MINI_WEIGHT = [
  '...oooo...',
  '..ohhllo..',
  '..oh..lo..',
  '.oooooooo.',
  '.ohhhmmmo.',
  'ohmmmmmmdo',
  'ohmmmmmmdo',
  'ohmmmmmmdo',
  'ommmmmmddo',
  'oddddddddo',
  'oooooooooo',
];
const MINI_LENS = [
  '..oooo.......',
  '.obhhbo......',
  'obwccdbo.....',
  'ohwcccdo.....',
  'ohccccbo.....',
  'obcccdbo.....',
  '.obbbbbo.....',
  '..ooooobo....',
  '......owko...',
  '.......okko..',
  '........okko.',
  '.........oko.',
  '..........o..',
];

function coreSubject(id, art) {
  const base = BASICS[id]?.mutantOf || id;
  if (art.hot && base === 'stone') return SUBJECTS.lava();
  const f = SUBJECTS[id] || MAGIC[id] || SUBJECTS[base] || MAGIC[base] || SUBJECTS.apple;
  return f();
}

const SPECIAL_ART = { 'Black Hole': blackHole, Orbit: orbitSigil };
function moveArt(move, compose) {
  const art = move.art; const special = !!move.special;
  if (special && SPECIAL_ART[move.special.name]) return compose('special', SPECIAL_ART[move.special.name](), hashString(move.key));
  const bg = backdrop(special ? 'special' : 'move', hashString(move.key));
  const sub = handDrawn(coreSubject(art.core, art), hashString(move.key));
  const bb = sub.bounds(); const gy = bg.ground; const r = rng(move.key.length * 13 + 5);
  const lift = (art.falling ? 6 : 0) + (art.bouncy ? 13 : 0);
  // place the core
  let ox = Math.round(AW / 2 - (sub.ax ?? (bb.x0 + bb.x1) / 2)) + (art.fast || art.rolling ? 6 : 0);
  let oy;
  if (gy != null) oy = gy + 1 - (sub.ay ?? bb.y1) - lift - (sub.float ? 4 : 0);
  else oy = Math.round(AH / 2 - (bb.y0 + bb.y1 + 1) / 2) + (art.falling ? Math.max(0, Math.min(8, AH - 2 - (bb.y1 - bb.y0) - Math.round(AH / 2 - (bb.y1 - bb.y0) / 2))) : 0);
  if (oy + bb.y0 < 1) oy = 1 - bb.y0;
  const X0 = ox + bb.x0, X1 = ox + bb.x1, Y0 = oy + bb.y0, Y1 = oy + bb.y1, CX = Math.round((X0 + X1) / 2), CY = Math.round((Y0 + Y1) / 2);
  if (gy != null) shadow(bg, CX, gy, Math.min(60, bb.w * (lift ? 0.6 : 0.8)));
  // ---- behind the core ----
  // motion: a fading afterimage of the subject, lifting the scene behind it like air smeared by speed
  // motion: fading afterimages of the subject itself, each echo a step darker, drawn far to near
  const after = (dx, dy, n) => { for (let k = n; k >= 1; k--) sub.draw(bg, ox + dx * k, oy + dy * k, (c) => dk(c, 1 + k)); };
  if (art.fast) after(-6, 0, 2);
  if (art.falling) after(0, -6, 2);
  if (art.rolling && gy != null) { for (const [x, y, rr] of [[X0 - 6, gy - 2, 4], [X0 - 13, gy - 1, 3], [X0 - 19, gy, 2]]) { const t = new Spr(AW, AH); t.fill(ell(x, y, rr + 1, rr), DUST[3]); t.fill(ell(x - 0.7, y - 0.7, rr, rr - 0.5), DUST[4]); t.fill(ell(x - 1.2, y - 1.2, rr * 0.5, rr * 0.45), DUST[5]); t.outline({ col: DUST[1] }); t.draw(bg); } }
  // spin: a whirl of disturbed air (the scene lightened along two rings) carrying leaves and grit
  const swirl = art.spin ? (front) => { const rx = Math.max(16, bb.w * 0.62), ry = 5; const a0 = front ? 0.15 : Math.PI + 0.2, a1 = front ? Math.PI - 0.25 : Math.PI * 2 - 0.2;
    for (const [k, yo, w] of [[1, 2, 1], [0.8, -6, 0]]) for (const [x, y] of arc(CX, CY + yo, rx * k, ry * k, a0, a1)) for (let j = 0; j <= w; j++) { const X = Math.round(x), Y = Math.round(y) + j; if (front && sub.get(X - ox, Y - oy)) continue; const o = bg.get(X, Y); if (o) bg.px(X, Y, lt(o, 2 - j)); }
    for (const t of [0.12, 0.3, 0.5, 0.7, 0.88]) { const a = a0 + (a1 - a0) * t; const x = Math.round(CX + Math.cos(a) * rx), y = Math.round(CY + 2 + Math.sin(a) * ry); if (special) { bg.px(x, y, front ? '#e8e0ff' : '#8a80b8'); } else if (front && t > 0.2) bg.grid(['ab', 'b.'], { a: K.leaf[5], b: K.leaf[3] }, x, y - 1); } } : null;
  if (swirl) swirl(false);
  if (art.electric) { const g = new Glow(AW, AH); for (let k = 0; k < 3; k++) { const a0 = 0.6 + k * 2.1; const pts = []; for (let i = 0; i <= 7; i++) { const a = a0 + i * 0.22; const d = Math.max(bb.w, bb.h) * 0.62 + (i % 2 ? 3 : -2); pts.push([CX + Math.cos(a) * d, CY + Math.sin(a) * d * 0.8]); } g.path(pts, K.elec, [0.5, 1.1, 1.7], [6, 5, 3]); } g.draw(bg); }
  if (art.bouncy && gy != null) { const sp = coil({ turns: 3, rx: 7, pitch: 3.5, top: 3, w: 20, thick: 1.2, ry: 1.8 }); const sb = sp.bounds(); sp.draw(bg, CX - 10, gy - sb.y1); }
  // ---- the core ----
  backlight(bg, sub, ox, oy);
  sub.draw(bg, ox, oy);
  // ---- in front ----
  if (swirl) swirl(true);
  if (art.hot && !(BASICS[art.core]?.mutantOf === 'stone' || art.core === 'stone' || art.core === 'heat' || art.core === 'plasma')) {
    const t = new Spr(AW, AH); flames(t, [[X0 + 3, Y1 + 1, 7, 13, -2], [X0 + 8, Y1 + 1, 5, 9, -1], [X1 - 3, Y1 + 1, 7, 14, 2], [X1 - 8, Y1 + 1, 5, 8, 1]]); t.draw(bg);
    for (const [x, y] of [[X0 + 2, Y0 + 4], [X1 - 1, Y0 + 2], [CX + 4, Y0 - 3]]) { bg.px(x, y, K.flame[5]); bg.px(x, y + 1, K.flame[3]); }
  }
  if (art.wet) { const d = droplet({ small: true }); for (const [x, y] of [[X0 - 8, Y0 + 2], [X1 + 1, Y0 + 8], [X0 - 3, Y1 - 14]]) d.draw(bg, Math.max(0, Math.min(AW - d.w, x)), Math.max(0, y)); }
  if (art.heavy) { const I = K.iron; const n = Math.min(3, art.heavy); for (let i = 0; i < n; i++) { const x = Math.max(1, X0 - 13) + (i % 2) * 2, y = (gy ?? AH - 4) - 10 - i * 10; bg.grid(MINI_WEIGHT, { o: I[0], d: I[2], m: I[3], l: I[4], h: I[5] }, x, y); } if (gy != null && art.heavy >= 2) for (const [x0, len] of [[CX - 14, 5], [CX + 9, 6]]) for (let i = 0; i < len; i++) bg.px(x0 + i, gy + 1 + (i % 2), K.stone[1]); }
  if (art.focus) { bg.grid(MINI_LENS, { o: '#1a0c14', b: K.brass[4], h: K.brass[5], c: K.ice[4], d: K.ice[3], w: '#ffffff', k: K.oak[3] }, Math.min(AW - 14, X1 + 1), Math.max(1, Y0 - 2)); glint(bg, 'big', Math.min(AW - 5, X1 + 4), Math.max(4, Y0 + 2), '#fff4c0', '#ffffff'); }
  if (special) { for (let i = 0; i < 6; i++) { const a = r() * Math.PI * 2, d = Math.max(bb.w, bb.h) * 0.55 + r() * 8; mote(bg, CX + Math.cos(a) * d, CY + Math.sin(a) * d * 0.7, i % 2 ? AUR : ARC, i === 0); } }
  return bg;
}

function backArt() {
  const bg = backdrop('special', 77);
  runeCircle(bg, 53, 31, 28, 28, AUR, { glyphs: 10, seed: 5, inner: 0.84, bright: 5 });
  const a = handDrawn(goldenApple(), 77); const bb = a.bounds();
  a.draw(bg, Math.round(53 - (bb.x0 + bb.x1) / 2), Math.round(32 - (bb.y0 + bb.y1) / 2));
  return bg;
}
void layer;

// ======================================================================== later cards: subjects in the same hand
// (every card added after the old set gets its own illustration, built with the same kit: designed silhouettes,
// banded top-left light, tinted outlines, a few hand-placed glints)
const trail = (s, pts, R, wd = [0.6, 1.25], tones = [5, 3]) => new Glow(s.w, s.h).path(pts, R, wd, tones).draw(s);
const dots = (s, pts, c, step = 3) => pts.forEach(([x, y], i) => { if (i % step === 0) s.px(Math.round(x), Math.round(y), c); });
const fly = (s, x, y) => { s.px(x, y, '#1a1012'); s.px(x + 1, y, '#1a1012'); s.px(x, y - 1, '#c8d0e0'); s.px(x + 1, y - 1, '#8a94b0'); };
const waves = (s, cx, cy, sd, n = 3, r0 = 6, step = 5, sq = 1.2) => { for (let i = 0; i < n; i++) { const r = r0 + i * step; trail(s, arc(cx, cy, r, r * sq, sd < 0 ? Math.PI - 0.6 : -0.6, sd < 0 ? Math.PI + 0.6 : 0.6), WIND, [0.6], [5 - i]); } };
const MW_PAL = () => ({ o: K.iron[0], d: K.iron[2], m: K.iron[3], l: K.iron[4], h: K.iron[5] });

function flight() { // MOTION: an apple thrown along its parabola, the path dotted out behind it
  const s = new Spr(72, 46); const P = []; for (let i = 0; i <= 40; i++) { const t = i / 40; P.push([3 + 52 * t, 42 - 36 * (1 - (1 - t) * (1 - t))]); }
  trail(s, P.slice(0, 33), WIND, [0.5, 1.1], [4, 2]); dots(s, P.slice(0, 36), WIND[6], 4);
  for (const [y, x0, l] of [[7, 42, 9], [11, 40, 12], [15, 43, 8]]) for (let x = x0; x < x0 + l; x++) s.px(x, y, x < x0 + 3 ? WIND[3] : WIND[5]);
  miniApple().draw(s, 55, 1); glint(s, 'small', 64, 3, '#fff6dc');
  return anchor(s, 36, 45, { float: true });
}
function dragBlock() { // FRICTION: a crate dragged over rough flagstone, scorching a track, sparks at its heel
  const s = new Spr(66, 42); const r = rng(5);
  layer(s, (t) => { bevel(t, [[0, 31], [66, 31], [66, 41], [0, 41]], K.stone, { width: 1 }); t.fill((x, y) => y > 32 && y < 40 && r() < 0.12, (x, y, o) => o && dk(o)); for (const x of [17, 41, 60]) t.line(x, 32, x - 2, 40, K.stone[1]); });
  for (let x = 2; x < 22; x++) if (x % 3) { s.px(x, 32, x < 10 ? K.rust[2] : K.rust[3]); if (x > 12) s.px(x, 33, K.rust[2]); }
  layer(s, (t) => { bevel(t, [[22, 11], [48, 11], [48, 31], [22, 31]], K.wood, { width: 2 }); for (const y of [17, 24]) t.line(24, y, 46, y, K.wood[1]); t.line(25, 14, 45, 28, K.wood[2]); t.line(25, 13, 45, 27, K.wood[5]); for (const [x, y] of [[24, 13], [46, 13], [24, 29], [46, 29]]) t.px(x, y, K.iron[5]); });
  tube(s, [[48, 19], [56, 16], [65, 13]], 0.9, K.rope);
  for (const [x, y, c] of [[20, 29, 6], [18, 27, 5], [16, 30, 5], [14, 26, 4], [19, 24, 4], [12, 29, 3], [16, 22, 3], [21, 26, 6], [10, 27, 2]]) s.px(x, y, K.flame[c]);
  mote(s, 18, 28, K.flame); for (const [x, y] of [[26, 7], [32, 5], [38, 8], [44, 6]]) { s.px(x, y, K.flame[4]); s.px(x + 1, y - 1, K.flame[3]); s.px(x, y - 2, K.flame[2]); }
  return anchor(s, 33, 41);
}
function pendulum() { // PENDULUM: a brass bob on a cord from an oak gallows, its swing ghosted along the arc
  const s = new Spr(60, 52); const cx = 30, py = 6, L = 31; const sw = (a) => [cx + Math.sin(a) * L, py + Math.cos(a) * L];
  layer(s, (t) => { rod(t, 6, 6, 3, 50, 1.6, K.oak); rod(t, 54, 6, 57, 50, 1.6, K.oak); rod(t, 2, 5, 58, 5, 2, K.oak); t.rect(1, 49, 8, 2, K.oak[2]); t.rect(52, 49, 8, 2, K.oak[2]); });
  dots(s, arc(cx, py, L + 5, L + 5, Math.PI / 2 - 0.72, Math.PI / 2 + 0.72), WIND[5], 3);
  { const [x, y] = sw(-0.5); dots(s, [[cx, py + 1], [x, y]].reduce((o, p, i, A) => (i ? o.concat(Array.from({ length: 16 }, (_, k) => [A[0][0] + (p[0] - A[0][0]) * k / 16, A[0][1] + (p[1] - A[0][1]) * k / 16])) : o), []), K.rope[2], 2); s.fill(ell(x, y + 1, 4.4, 4.4), WIND[1]); s.fill(ell(x - 0.6, y + 0.4, 3, 3), WIND[2]); } // where it swung from (a faint ghost)
  const [bx, by] = sw(0.5); s.line(cx, py + 1, bx, by, K.rope[4]);
  layer(s, (t) => orb(t, ell(bx, by + 1, 5.5, 5.5), bx, by + 1, 5.5, 5.5, K.brass)); glint(s, 'small', Math.round(bx - 2), Math.round(by - 1), K.brass[6]); s.px(cx, py + 1, K.iron[5]);
  return anchor(s, 30, 51);
}
function lever() { // LEVER: a plank on a stone fulcrum; a little apple on the long arm lifts a boulder
  const s = new Spr(80, 42);
  layer(s, (t) => bevel(t, [[17, 41], [35, 41], [26, 26]], K.stone, { width: 2 }));
  layer(s, (t) => { rod(t, 3, 19, 77, 37, 1.8, K.wood); for (const x of [14, 40, 62]) t.px(x, Math.round(19 + (x - 3) * 18 / 74), K.wood[1]); });
  layer(s, (t) => { bevel(t, [[3, 17], [4, 8], [10, 3], [18, 4], [22, 11], [20, 19]], K.stone, { width: 2, face: 3 }); t.line(10, 4, 13, 11, K.stone[5]); t.line(13, 11, 20, 13, K.stone[2]); t.px(7, 12, K.stone[2]); t.px(16, 8, K.stone[2]); });
  s.grid(['....aab..', '..aabbbc.', 'abbcc.c..'], { a: K.moss[5], b: K.moss[4], c: K.moss[3] }, 6, 3);
  miniApple().draw(s, 62, 18); for (const y of [12, 14, 16]) s.px(68, y - 8, WIND[5]); // the apple's weight, pressing
  return anchor(s, 40, 41);
}
function magnet() { // MAGNET: a red horseshoe magnet with steel poles; filings trace its field, nails leap up
  const s = new Spr(56, 52); const cx = 28;
  const U = or(and(ell(cx, 20, 17, 17), not(ell(cx, 20, 8, 8)), (x, y) => y < 20), box(11, 20, 9, 14), box(36, 20, 9, 14));
  layer(s, (t) => { vol(t, U, K.red, { round: 4 }); t.fill(and(U, (x, y) => y >= 30), (x) => K.steel[x < 14 || (x >= 36 && x < 39) ? 5 : x < 17 || x < 42 && x >= 36 ? 4 : 2]); t.fill(and(U, (x, y) => y === 29), K.red[1]); });
  s.px(14, 6, K.red[6]); s.px(15, 5, K.red[6]); s.px(13, 8, K.red[5]);
  for (const k of [0, 1, 2]) dots(s, arc(cx, 34, 12 + k * 5, 4 + k * 4, 0.1, Math.PI - 0.1), K.iron[k === 0 ? 5 : 4], 2);
  for (const [x, a] of [[18, -2], [26, 1], [34, 2], [40, -1]]) { s.line(x, 51, x + a, 45, K.steel[4]); s.px(x + a - 1, 45, K.steel[5]); s.px(x + a + 1, 45, K.steel[3]); }
  return anchor(s, 28, 51);
}
function buoyancy() { // BUOYANCY: a little ship riding a stone basin of water, bubbles rising under it
  const s = new Spr(72, 42); const hull = poly([[18, 18], [54, 18], [48, 28], [24, 28]]);
  layer(s, (t) => { bevel(t, [[0, 22], [72, 22], [66, 41], [6, 41]], K.stone, { width: 2 }); t.fill(poly([[4, 25], [68, 25], [64, 36], [8, 36]]), (x, y) => K.water[y < 27 ? 4 : y < 31 ? 3 : 2]); });
  for (const [x0, y, l] of [[9, 28, 6], [52, 27, 9], [56, 32, 5], [14, 33, 7], [36, 34, 6]]) for (let x = x0; x < x0 + l; x++) s.px(x, y, K.water[5]);
  layer(s, (t) => { bevel(t, [[18, 18], [54, 18], [48, 28], [24, 28]], K.wood, { width: 1 }); t.line(20, 20, 51, 20, K.wood[5]); rod(t, 36, 2, 36, 18, 0.8, K.oak); t.fill(poly([[37, 3], [37, 16], [49, 15]]), (x) => K.cream[x < 41 ? 5 : 4]); for (const x of [26, 31, 41, 46]) t.px(x, 22, K.wood[1]); });
  s.fill((x, y) => hull(x, y) && y >= 26, (x, y) => K.water[y === 26 ? 5 : 3]);
  for (const [x, y] of [[30, 33], [33, 31], [40, 34], [38, 30]]) s.px(x, y, K.water[6]); for (const x of [15, 57]) { s.px(x, 25, K.water[6]); s.px(x + 1, 25, K.water[5]); s.px(x - 1, 25, K.water[5]); }
  return anchor(s, 36, 41);
}
function boiler() { // PRESSURE: a riveted brass boiler, its gauge needle in the red, a valve hissing steam
  const s = new Spr(50, 54); const cx = 25;
  layer(s, (t) => { cylX(t, box(11, 18, 29, 28), 11, 40, K.brass); orb(t, and(ell(cx + 0.5, 18, 14.5, 7), (x, y) => y < 18), cx + 0.5, 18, 14.5, 7, K.brass); rod(t, 14, 46, 12, 52, 1.2, K.iron); rod(t, 36, 46, 38, 52, 1.2, K.iron); rod(t, cx, 4, cx, 11, 1.4, K.copper); t.rect(cx - 3, 3, 7, 2, K.copper[4]); });
  for (const y of [21, 43]) for (let x = 13; x <= 38; x += 3) { s.px(x, y, K.brass[6]); s.px(x, y + 1, K.brass[1]); }
  layer(s, (t) => { t.fill(ell(cx + 0.5, 31, 7, 7), K.bronze[2]); t.fill(ell(cx + 0.5, 31, 5.6, 5.6), K.cream[5]); t.fill(and(ell(cx + 0.5, 31, 5.6, 5.6), (x, y) => x > cx + 1 && y < 31), K.paint_red[4]); for (const [x, y] of [[cx - 4, 31], [cx, 26], [cx + 4, 31]]) t.px(x, y, '#3a2618'); t.line(cx, 31, cx + 4, 27, '#1a1010'); t.px(cx, 31, '#1a1010'); });
  trail(s, [[cx + 3, 3], [cx + 8, 1], [cx + 14, 3], [cx + 19, 1]], WIND, [0.7, 1.4], [5, 4]); trail(s, [[cx - 3, 3], [cx - 8, 1], [cx - 13, 3]], WIND, [0.6, 1.2], [5, 3]);
  return anchor(s, 25, 52);
}
function lyre() { // SOUND: Apollo's lyre, its strings humming, the note rippling off as rings of air
  const s = new Spr(62, 54); const cx = 24;
  layer(s, (t) => { tube(t, [[14, 44], [8, 32], [9, 20], [15, 10], [11, 3]], 1.8, K.oak); tube(t, [[34, 44], [40, 32], [39, 20], [33, 10], [37, 3]], 1.8, K.oak); rod(t, 9, 9, 39, 9, 1.4, K.brass); });
  layer(s, (t) => { bevel(t, [[11, 41], [37, 41], [40, 52], [8, 52]], K.wood, { width: 2 }); t.fill(ell(cx, 46.5, 3, 2.5), K.wood[0]); t.line(12, 43, 36, 43, K.wood[5]); });
  for (let x = 17; x <= 31; x += 3) s.line(x, 10, x, 42, x === 23 ? K.bone[6] : K.bone[4]);
  waves(s, 42, 24, 1, 3, 6, 6); s.grid(['.aa', '.a.', 'aa.'], { a: K.cream[5] }, 54, 8); s.grid(['aa', 'a.', 'a.'], { a: K.cream[4] }, 50, 36);
  return anchor(s, 24, 53);
}
function earthMoon() { // EARTH: the whole globe hung in the sky, a small moon on its dotted orbit
  const s = new Spr(64, 48); const o = (a0, a1) => dots(s, arc(23, 24, 29, 8, a0, a1), WIND[4], 3);
  o(Math.PI, Math.PI * 2); earth(17).draw(s, 4, 5); o(0, Math.PI);
  layer(s, (t) => orb(t, ell(55, 10, 4.5, 4.5), 55, 10, 4.5, 4.5, K.stone)); s.px(54, 9, K.stone[6]);
  return anchor(s, 23, 47, { float: true });
}
function bell() { // ECHO: a bronze temple bell struck once, its note coming back in fainter rings
  const s = new Spr(64, 50); const cx = 32;
  layer(s, (t) => { rod(t, cx - 12, 3, cx + 12, 3, 1.6, K.oak); rod(t, cx, 4, cx, 8, 1.2, K.iron); });
  const B = poly([[cx - 6, 8], [cx + 6, 8], [cx + 9, 14], [cx + 10, 28], [cx + 15, 36], [cx - 15, 36], [cx - 10, 28], [cx - 9, 14]]);
  layer(s, (t) => { vol(t, B, K.bronze, { round: 5 }); t.fill((x, y) => B(x, y) && (y === 31 || y === 17), (x, y, o) => dk(o)); t.fill(and(B, (x, y) => (x * 7 + y * 3) % 23 === 0), K.verd[3]); t.fill(ell(cx, 37, 15, 2.2), K.bronze[1]); });
  layer(s, (t) => orb(t, ell(cx + 2, 40, 2.6, 2.6), cx + 2, 40, 2.6, 2.6, K.iron));
  waves(s, cx - 14, 26, -1, 3, 5, 5, 1.4); waves(s, cx + 14, 26, 1, 3, 5, 5, 1.4);
  return anchor(s, 32, 49, { float: true });
}
function mirror() { // LOOKING-GLASS: a brass hand mirror; the glass shows the scene turned the other way
  const s = new Spr(40, 50); const cx = 20, cy = 16;
  layer(s, (t) => { orb(t, ell(cx, cy, 13, 15), cx, cy, 13, 15, K.brass, { lo: 2, hi: 6 }); rod(t, cx, 31, cx, 46, 1.8, K.brass); t.fill(ell(cx, 47.5, 3, 1.8), K.brass[2]); t.fill(ell(cx, 32, 3.5, 1.6), K.brass[5]); });
  s.fill(ell(cx, cy, 10.5, 12.5), (x, y) => { const d = (x - cx) * 0.8 + (y - cy); return d < -9 ? K.ice[5] : d < -2 ? K.ice[4] : d < 6 ? K.ice[3] : K.ice[2]; });
  const a = miniApple().flipX(); a.draw(s, cx - 6, cy - 6, (c) => lt(c));
  for (let i = 0; i < 6; i++) { s.px(cx - 7 + i, cy - 9 + i, K.ice[6]); s.px(cx - 5 + i, cy - 9 + i, K.ice[6]); }
  for (const a2 of [0.5, 1.6, 2.7, 3.8, 4.9]) s.px(Math.round(cx + Math.cos(a2) * 11.8), Math.round(cy + Math.sin(a2) * 13.8), K.paint_red[4]); // set garnets
  return anchor(s, 20, 49, { float: true });
}
function tuningFork() { // RESONANCE: a steel tuning fork on its sounding box, prongs blurred with the hum
  const s = new Spr(56, 50); const cx = 28;
  layer(s, (t) => { bevel(t, [[8, 37], [48, 37], [48, 49], [8, 49]], K.wood, { width: 2 }); t.fill(box(23, 41, 10, 4), K.wood[0]); });
  for (const o of [-2, 2]) { s.line(cx - 5 + o, 6, cx - 5 + o, 25, WIND[3]); s.line(cx + 5 + o, 6, cx + 5 + o, 25, WIND[3]); }
  layer(s, (t) => { rod(t, cx - 5, 5, cx - 5, 27, 1.3, K.steel); rod(t, cx + 5, 5, cx + 5, 27, 1.3, K.steel); t.fill(and(ell(cx, 27, 6.3, 5), not(ell(cx, 27, 3.7, 3)), (x, y) => y >= 27), (x) => K.steel[x < cx ? 4 : 2]); rod(t, cx, 31, cx, 37, 1.3, K.steel); });
  waves(s, cx - 9, 15, -1, 3, 5, 6); waves(s, cx + 9, 15, 1, 3, 5, 6);
  return anchor(s, 28, 49);
}
function flask() { // CATALYST: an alchemist's flask fizzing green, sparks of the reaction rising from its throat
  const s = new Spr(48, 52); const cx = 24; const body = poly([[cx - 4, 16], [cx + 4, 16], [cx + 17, 44], [cx + 15, 47], [cx - 15, 47], [cx - 17, 44]]);
  layer(s, (t) => { t.fill(box(cx - 4, 4, 8, 13), K.ice[3]); t.fill(body, K.ice[3]); t.fill(and(body, (x, y) => y >= 30), (x) => K.bile[x - cx < -6 ? 5 : x - cx < 6 ? 4 : 3]); t.fill(and(body, (x, y) => y === 30), K.bile[6]); t.rect(cx - 5, 3, 10, 2, K.ice[5]); }, { col: K.ice[0] });
  s.line(cx - 2, 6, cx - 2, 15, K.ice[6]); s.line(cx - 6, 21, cx - 12, 38, K.ice[5]); s.line(cx - 5, 21, cx - 11, 38, K.ice[6]);
  for (const [x, y] of [[cx - 3, 40], [cx + 4, 36], [cx + 1, 33], [cx - 7, 35], [cx + 8, 42], [cx - 1, 25], [cx + 1, 20]]) { s.px(x, y, K.bile[6]); s.px(x + 1, y + 1, K.bile[2]); }
  trail(s, [[cx, 3], [cx - 3, 0]], K.bile, [0.6], [4]); mote(s, cx + 6, 4, AUR); mote(s, cx - 7, 8, ARC); s.px(cx + 9, 11, AUR[5]);
  return anchor(s, 24, 47);
}
function horn() { // AMPLIFIER: a great brass horn, a whisper going in and a roar of rings coming out
  const s = new Spr(66, 46); const H = poly([[3, 20], [12, 19], [30, 15], [44, 7], [52, 2], [52, 42], [44, 37], [30, 29], [12, 25], [3, 24]]);
  layer(s, (t) => { vol(t, H, K.brass, { round: 6 }); t.fill(ell(53, 22, 5, 20), K.brass[5]); t.fill(ell(54, 22, 3.6, 18), K.brass[1]); t.fill(ell(54.6, 23, 2.4, 15), K.brass[0]); rod(t, 0, 22, 4, 22, 1.6, K.brass); });
  for (const x of [14, 26, 38]) for (let y = 0; y < 46; y++) if (H(x, y)) s.px(x, y, dk(s.get(x, y)));
  waves(s, 58, 22, 1, 2, 3, 4, 3);
  return anchor(s, 30, 45, { float: true });
}
function arch() { // KEYSTONE: a stone arch, its keystone gilt: take it away and everything falls
  const s = new Spr(62, 48); const cx = 31, cy = 34, r0 = 13, r1 = 22, n = 7;
  for (let i = 0; i < n; i++) { const a0 = Math.PI + (i / n) * Math.PI, a1 = Math.PI + ((i + 1) / n) * Math.PI; const key = i === 3, R1 = r1 + (key ? 3 : 0);
    layer(s, (t) => bevel(t, [[cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0], [cx + Math.cos(a0) * R1, cy + Math.sin(a0) * R1], [cx + Math.cos(a1) * R1, cy + Math.sin(a1) * R1], [cx + Math.cos(a1) * r0, cy + Math.sin(a1) * r0]], key ? K.lichen : K.stone, { width: 1, face: key ? 4 : 3 })); }
  for (const x0 of [cx - r1, cx + r0]) for (let j = 0; j < 2; j++) layer(s, (t) => bevel(t, [[x0, cy + j * 7], [x0 + 9, cy + j * 7], [x0 + 9, cy + 6 + j * 7], [x0, cy + 6 + j * 7]], K.stone, { width: 1, face: 3 - j }));
  mote(s, cx, cy - r1 - 4, AUR); s.grid(['..a..', '.abc.', 'abbcc'], { a: K.moss[5], b: K.moss[4], c: K.moss[3] }, cx - r1 - 2, 43);
  return anchor(s, cx, 47);
}
function dominoes() { // DOMINO: a row of bone tiles going over, each knocking the next
  const s = new Spr(76, 40); const W = 5, H = 17;
  for (const [bx, a] of [[14, 1.02], [27, 0.56], [39, 0.22], [51, 0], [63, 0]]) { const c = Math.cos(a), sn = Math.sin(a); const R = (x, y) => [bx + x * c - y * sn, 38 + x * sn + y * c];
    layer(s, (t) => { bevel(t, [[-W, 0], [0, 0], [0, -H], [-W, -H]].map(([x, y]) => R(x, y)), K.bone, { width: 1, face: 5, litT: 6, sideT: 5, sideD: 3, darkT: 2 }); for (const [x, y] of [[-2.5, -4], [-2.5, -13]]) t.px(...R(x, y), K.night[2]); const [ax, ay] = R(-W + 0.5, -8.5), [bx2, by2] = R(-0.5, -8.5); t.line(ax, ay, bx2, by2, K.bone[2]); }); }
  for (const [x, y] of [[6, 10], [4, 14], [8, 18]]) for (let i = 0; i < 4; i++) s.px(x + i, y, WIND[4]);
  return anchor(s, 38, 38);
}
function spinTop() { // SPIN: a painted wooden top whirling on its steel point, the air wound round it
  const s = new Spr(50, 50); const cx = 25; const back = arc(cx, 22, 23, 6, Math.PI + 0.35, Math.PI * 2 - 0.5);
  const front = [arc(cx, 22.5, 23, 6.4, 0.15, 0.95), arc(cx, 22, 22, 6, 1.15, 2.15), arc(cx, 21.5, 23.5, 6.2, 2.3, Math.PI - 0.3)]; // the air drawn in three sweeps of the pen
  trail(s, back, WIND, [0.55], [3]);
  layer(s, (t) => { bevel(t, [[cx - 17, 22], [cx - 1, 13], [cx + 16, 20], [cx + 2, 45], [cx, 45]], K.wood, { width: 2, face: 4, litT: 5, sideT: 4, sideD: 3, darkT: 2 }); rod(t, cx - 1, 4, cx - 1, 14, 1.5, K.oak); t.px(cx + 1, 46, K.steel[5]); t.px(cx + 1, 47, K.steel[3]);
    for (let i = 0; i < 4; i++) { const y0 = 15 + i * 2; for (let x = cx - 12 + i * 2; x < cx + 12 - i; x++) if (t.get(x, y0 + Math.round(Math.sin(x * 0.5 + i) * 0.5)) && hh(x, i, 5) < 0.7) t.px(x, y0 + Math.round(Math.sin(x * 0.5 + i) * 0.5), K.wood[x > cx + 3 ? 2 : 3]); } }); // turned grain
  s.fill((x, y) => s.get(x, y) && rampOf(s.get(x, y))?.[0] === K.wood && rampOf(s.get(x, y))[1] > 0 && ((y >= 22 && y <= 25) || (y >= 32 && y <= 33)), (x, y, o) => (y < 30 ? K.paint_red : K.cream)[Math.max(1, Math.min(5, tone(o)))]);
  for (const f of front) trail(s, f, WIND, [0.55, 1.1], [5, 3]); for (const a of [0.6, 1.9]) mote(s, cx + Math.cos(a) * 23, 22 + Math.sin(a) * 6, WIND);
  return anchor(s, 25, 47);
}
function notebook() { // NOTEBOOK: Newton's open notebook, cramped lines and a sketch of the apple's fall, a quill
  const s = new Spr(66, 44); const r = rng(3); const ink = '#2c1e26';
  layer(s, (t) => t.fill(poly([[2, 12], [33, 16], [64, 12], [64, 37], [33, 41], [2, 37]]), K.oak[2]));
  layer(s, (t) => { t.fill(poly([[4, 9], [32, 13], [32, 38], [4, 34]]), (x) => K.cream[x < 8 ? 4 : 5]); t.fill(poly([[34, 13], [62, 9], [62, 34], [34, 38]]), (x) => K.cream[x > 58 ? 4 : 5]); t.line(33, 13, 33, 38, K.cream[2]); }, { col: K.oak[0] });
  for (let j = 0; j < 7; j++) for (let x = 7; x < 30; x++) if (r() < 0.78 && !(j === 6 && x > 20)) s.px(x, Math.round(14 + j * 3 + (x - 4) * 4 / 28), r() < 0.2 ? K.paint_red[2] : ink);
  dots(s, arc(48, 34, 11, 18, Math.PI + 0.3, Math.PI * 1.5), ink, 2); s.grid(['.k.', 'rrr', 'rrr', '.r.'], { k: K.leaf[2], r: K.paint_red[3] }, 47, 14); s.line(38, 33, 59, 30, ink);
  layer(s, (t) => { tube(t, [[44, 36], [61, 5]], 0.8, K.bone); for (let i = 0; i < 9; i++) { const y = 9 + i * 2.6, x = 59 - i * 1.5; t.px(x - 2, y + 1, K.bone[4]); t.px(x + 2, y - 1, K.bone[3]); } });
  return anchor(s, 33, 42);
}
function slate() { // HYPOTHESIS: a chalk slate on an easel: a guess, a sketch, a question
  const s = new Spr(58, 50); const C = K.chalk;
  layer(s, (t) => { rod(t, 12, 30, 6, 49, 1.2, K.oak); rod(t, 46, 30, 52, 49, 1.2, K.oak); rod(t, 29, 30, 29, 47, 1.1, K.oak); });
  layer(s, (t) => { bevel(t, [[4, 3], [54, 3], [54, 35], [4, 35]], K.oak, { width: 2 }); t.fill(box(7, 6, 44, 26), (x, y) => K.slate[(x * 3 + y * 5) % 13 === 0 ? 3 : 2]); });
  letters(s, 'F=ma?', 10, 9, C[4]); dots(s, arc(33, 32, 18, 16, Math.PI + 0.25, Math.PI * 1.75), C[3], 2);
  s.grid(['.a.', 'aba', 'a.a', '.a.'], { a: C[4], b: C[2] }, 42, 9); s.line(10, 27, 24, 27, C[3]); s.line(10, 23, 20, 23, C[2]); s.rect(42, 34, 5, 1, C[5]);
  return anchor(s, 29, 49);
}
function waterWheel() { // RECYCLE: a mill wheel: the same water poured round and round again
  const s = new Spr(60, 52); const cx = 31, cy = 25, R0 = 15, R1 = 19; const oct = (r) => Array.from({ length: 8 }, (_, i) => [cx + Math.cos(i * Math.PI / 4 + Math.PI / 8) * r, cy + Math.sin(i * Math.PI / 4 + Math.PI / 8) * r]);
  layer(s, (t) => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; rod(t, cx, cy, cx + Math.cos(a) * R0, cy + Math.sin(a) * R0, 0.9, K.oak); } t.fill(and(poly(oct(R1)), not(poly(oct(R0)))), (x, y) => K.oak[x + y < cx + cy - 6 ? 4 : x + y < cx + cy + 6 ? 3 : 2]);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; rod(t, cx + Math.cos(a) * R1, cy + Math.sin(a) * R1, cx + Math.cos(a) * (R1 + 4), cy + Math.sin(a) * (R1 + 4), 1.4, K.wood); } t.fill(ell(cx, cy, 2.6, 2.6), K.iron[4]); });
  layer(s, (t) => { bevel(t, [[0, 0], [17, 0], [17, 4], [0, 4]], K.wood, { width: 1 }); t.fill(box(13, 4, 4, 9), (x, y) => K.water[x === 13 ? 5 : y % 3 ? 4 : 3]); });
  layer(s, (t) => t.fill(poly([[4, 46], [58, 46], [55, 51], [7, 51]]), (x, y) => K.water[y === 46 ? 5 : y < 49 ? 3 : 2]));
  for (const [x, y] of [[10, 14], [18, 12], [12, 11], [20, 15]]) s.px(x, y, K.water[6]); trail(s, arc(cx, cy, 27, 27, -0.6, 0.6), WIND, [0.6], [4]);
  return anchor(s, 31, 51);
}
function waxTablet() { // SCRATCHPAD: a hinged wax tablet, scratched full of sums, its bronze stylus beside
  const s = new Spr(64, 44); const r = rng(8);
  for (const [P, I] of [[[[3, 10], [30, 7], [30, 37], [3, 40]], [[6, 13], [27, 10.5], [27, 34], [6, 37]]], [[[33, 7], [61, 10], [61, 40], [33, 37]], [[36, 10.5], [58, 13], [58, 37], [36, 34]]]])
    layer(s, (t) => { bevel(t, P, K.oak, { width: 2 }); t.fill(poly(I), (x, y) => K.lichen[(x * 3 + y) % 11 === 0 ? 2 : 1]); });
  for (const [x0, x1, sl] of [[8, 26, -2.5 / 21], [37, 57, 2.5 / 22]]) for (let j = 0; j < 7; j++) for (let x = x0; x < x1; x++) if (r() < 0.62) s.px(x, Math.round(15 + j * 3 + (x - x0) * sl), K.lichen[4]);
  for (const y of [14, 30]) { s.px(31, y, K.bronze[5]); s.px(32, y, K.bronze[3]); s.px(31, y + 1, K.bronze[2]); s.px(32, y + 1, K.bronze[2]); }
  layer(s, (t) => rod(t, 40, 41, 62, 25, 1, K.bronze));
  return anchor(s, 32, 41);
}
function paperPlane() { // PAPER PLANE: a folded page sailing off on a looping trail
  const s = new Spr(62, 40); trail(s, [[1, 32], [6, 36], [12, 34], [14, 28], [10, 25], [8, 29], [14, 32], [22, 28]], WIND, [0.5, 1.1], [4, 2]);
  layer(s, (t) => { t.fill(poly([[18, 15], [24, 24], [33, 21]]), K.cream[3]); t.fill(poly([[18, 15], [60, 6], [33, 21]]), K.cream[6]); t.fill(poly([[33, 21], [60, 6], [32, 31]]), K.cream[4]); t.line(33, 21, 59, 7, K.cream[2]); }, { col: K.oak[1] });
  return anchor(s, 32, 39, { float: true });
}
function balance() { // EQUILIBRIUM: a bronze balance, an apple and an iron weight hanging level
  const s = new Spr(66, 50); const cx = 33;
  layer(s, (t) => { bevel(t, [[cx - 10, 44], [cx + 10, 44], [cx + 13, 49], [cx - 13, 49]], K.bronze, { width: 1 }); rod(t, cx, 8, cx, 44, 1.5, K.bronze); rod(t, 8, 10, 58, 10, 1.3, K.bronze); t.fill(poly([[cx - 3, 8], [cx + 3, 8], [cx, 2]]), K.bronze[5]); });
  for (const px of [12, 54]) { s.line(px, 11, px - 7, 28, K.iron[4]); s.line(px, 11, px + 7, 28, K.iron[4]); layer(s, (t) => t.fill(and(ell(px, 28, 10, 4), (x, y) => y >= 28), (x) => K.brass[x < px ? 5 : 3])); }
  miniApple().draw(s, 6, 12); s.grid(MINI_WEIGHT, MW_PAL(), 49, 17); s.px(cx, 9, K.bronze[6]);
  return anchor(s, 33, 49);
}
function mallet() { // IMPULSE: an oak mallet's blow, the whole push of it delivered in an instant
  const s = new Spr(66, 40);
  layer(s, (t) => { rod(t, 6, 38, 21, 12, 1.4, K.oak); bevel(t, [[11, 8], [25, 1], [31, 13], [17, 20]], K.wood, { width: 2 }); t.line(14, 9, 26, 3, K.wood[5]); });
  for (const [x, y] of [[38, 18], [33, 14], [40, 23], [31, 23]]) s.line(35, 21, x, y, K.gold[5]); glint(s, 'star', 35, 21, K.gold[5], K.gold[6]);
  layer(s, (t) => orb(t, ell(45, 31, 7, 7), 45, 31, 7, 7, K.iron)); glint(s, 'dot', 42, 27, K.iron[6]);
  for (const [y, x0] of [[27, 55], [31, 54], [35, 56]]) for (let x = x0; x < x0 + 9; x++) s.px(x, y, x < x0 + 3 ? WIND[3] : WIND[5]);
  return anchor(s, 42, 38);
}
function rampart() { // BULWARK: a battlemented stone wall, a bronze shield hung at its heart
  const s = new Spr(62, 46); const r = rng(4); const box4 = (x0, y0, x1, y1, face) => layer(s, (t) => bevel(t, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], K.stone, { width: 1, face }));
  for (let row = 0; row < 4; row++) { const y = 14 + row * 8, off = row % 2 ? 5 : 0; for (let x = 2 - off; x < 60; x += 11) { const x0 = Math.max(2, x), x1 = Math.min(59, x + 10); if (x1 - x0 >= 3) box4(x0, y, x1, y + 7, r() < 0.3 ? 2 : 3); } }
  for (const x of [2, 18, 34, 50]) box4(x, 4, x + 9, 13, 4);
  const oct = Array.from({ length: 8 }, (_, i) => [31 + Math.cos(i * Math.PI / 4 + Math.PI / 8) * 10, 29 + Math.sin(i * Math.PI / 4 + Math.PI / 8) * 10]);
  layer(s, (t) => { bevel(t, oct, K.bronze, { width: 2, face: 4 }); t.line(27, 34, 31, 23, K.bronze[1]); t.line(31, 23, 35, 34, K.bronze[1]); t.px(27, 24, K.bronze[6]); });
  s.grid(['..a....a..', '.abc..abc.', 'abbcc.bbcc'], { a: K.moss[5], b: K.moss[4], c: K.moss[3] }, 6, 43);
  return anchor(s, 31, 45);
}
function cradle() { // REACTION: Newton's cradle: one ball swings in, one leaps out the other side
  const s = new Spr(64, 50); const xs = [24, 30, 36, 42, 48], L = 28;
  layer(s, (t) => { bevel(t, [[1, 44], [63, 44], [63, 49], [1, 49]], K.oak, { width: 1 }); rod(t, 4, 44, 4, 4, 1.2, K.brass); rod(t, 60, 44, 60, 4, 1.2, K.brass); rod(t, 4, 4, 60, 4, 1.2, K.brass); });
  const ball = (x, y) => { s.line(x - 3, 5, x, y - 3, K.bone[3]); s.line(x + 3, 5, x, y - 3, K.bone[3]); layer(s, (t) => orb(t, ell(x, y, 3.2, 3.2), x, y, 3.2, 3.2, K.steel)); };
  for (const [a, k] of [[-0.3, 2], [-0.15, 1]]) { const x = xs[0] + Math.sin(a) * L, y = 5 + Math.cos(a) * L; s.fill(ell(x, y, 3, 3), WIND[k]); }
  ball(xs[0] - Math.sin(0.55) * L, 5 + Math.cos(0.55) * L); for (const x of xs.slice(1)) ball(x, 5 + L);
  dots(s, arc(xs[0], 5, L + 4, L + 4, Math.PI / 2 + 0.1, Math.PI / 2 + 0.62), WIND[5], 2); glint(s, 'small', xs[1] - 3, 5 + L, '#fff8e8');
  return anchor(s, 32, 49);
}
function bellows() { // BELLOWS: a smith's bellows breathing hard into the coals, a gust of embers
  const s = new Spr(66, 42);
  layer(s, (t) => t.fill(poly([[7, 13], [44, 19], [44, 24], [7, 31]]), (x, y) => K.rust[(x + 1) % 5 === 0 ? 1 : y < 22 ? 4 : 2]));
  layer(s, (t) => { bevel(t, [[6, 8], [44, 17], [44, 20], [6, 14]], K.oak, { width: 1 }); bevel(t, [[6, 30], [44, 23], [44, 26], [6, 36]], K.oak, { width: 1 }); rod(t, 0, 9, 8, 11, 1.2, K.oak); rod(t, 0, 35, 8, 33, 1.2, K.oak); });
  layer(s, (t) => rod(t, 44, 22, 56, 22, 1.5, K.brass)); for (const [x, y] of [[10, 11], [40, 18], [10, 33], [40, 24]]) s.px(x, y, K.brass[5]);
  trail(s, [[57, 22], [61, 20], [65, 21]], WIND, [0.6, 1.2], [5, 3]); for (const [x, y, c] of [[60, 16, 5], [63, 26, 4], [58, 27, 6], [64, 14, 3], [62, 18, 6]]) s.px(x, y, K.flame[c]);
  return anchor(s, 30, 37);
}
function crucible() { // CRUCIBLE: a clay crucible of molten metal in the coals, gripped by iron tongs
  const s = new Spr(58, 50); const cx = 26;
  layer(s, (t) => { for (let x = 6; x < 48; x++) for (let y = 44; y < 50; y++) if ((x * 5 + y * 3) % 7 < 5) t.px(x, y, y < 46 && x % 4 ? K.flame[3] : K.rust[1]); });
  flames(s, [[cx - 9, 45, 7, 11, -1], [cx, 45, 9, 14, 1], [cx + 9, 45, 7, 10, 2]]);
  layer(s, (t) => { bevel(t, [[cx - 11, 21], [cx + 11, 21], [cx + 8, 42], [cx - 8, 42]], K.pumice, { width: 2 }); t.fill(ell(cx, 21.5, 10, 2.4), (x, y) => K.flame[(x + y) % 4 === 0 ? 6 : 5]); });
  tube(s, [[56, 4], [42, 13], [cx + 9, 25]], 1, K.iron); tube(s, [[56, 10], [44, 18], [cx + 9, 31]], 1, K.iron);
  mote(s, cx - 4, 14, EMB); mote(s, cx + 3, 9, AUR); s.px(cx - 8, 8, AUR[5]);
  return anchor(s, 26, 49);
}
function quench() { // QUENCH: a red-hot blade plunged into a water bucket, steam rushing up
  const s = new Spr(56, 52); const cx = 28; const B = poly([[cx - 13, 30], [cx + 13, 30], [cx + 11, 51], [cx - 11, 51]]);
  layer(s, (t) => { cylX(t, B, cx - 13, cx + 13, K.oak); t.fill((x, y) => B(x, y) && (y === 34 || y === 35 || y === 46 || y === 47), (x) => K.iron[x < cx ? 4 : 2]); t.fill(ell(cx, 30.5, 12.5, 2.5), K.water[3]); });
  layer(s, (t) => { t.fill(poly([[cx - 2, 8], [cx + 2, 8], [cx + 2, 30], [cx, 33], [cx - 2, 30]]), (x, y) => (y < 16 ? K.steel[x < cx ? 5 : 3] : K.flame[y < 22 ? 4 : y < 27 ? 5 : 6])); rod(t, cx - 6, 7, cx + 6, 7, 1, K.bronze); rod(t, cx, 0, cx, 6, 1.2, K.oak); });
  trail(s, [[cx - 5, 28], [cx - 9, 20], [cx - 6, 12], [cx - 11, 4]], WIND, [0.7, 1.4], [5, 4]); trail(s, [[cx + 5, 28], [cx + 10, 21], [cx + 7, 14], [cx + 12, 7]], WIND, [0.6, 1.2], [5, 3]);
  return anchor(s, 28, 51);
}
const QMARK = ['..XXXXX..', '.XX...XX.', 'XX.....XX', '.......XX', '......XX.', '....XXX..', '...XX....', '...XX....', '.........', '...XX....', '...XX....'];
function doubtTablet() { // DOUBT: a cracked stone tablet carved with nothing but a question
  const s = new Spr(46, 50);
  layer(s, (t) => bevel(t, [[5, 9], [11, 3], [35, 3], [41, 9], [41, 47], [5, 47]], K.stone, { width: 2 }));
  QMARK.forEach((row, j) => { for (let i = 0; i < 9; i++) if (row[i] === 'X') for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = 14 + i * 2 + a, y = 13 + j * 2 + b; s.px(x, y, K.stone[1]); if (QMARK[j + (b ? 1 : 0)]?.[i + (a ? 1 : 0)] !== 'X' && (a || b)) s.px(x + 1, y + 1, K.stone[5]); } });
  s.line(31, 4, 28, 13, K.stone[0]); s.line(28, 13, 33, 22, K.stone[0]); s.line(33, 22, 30, 30, K.stone[0]); s.px(29, 13, K.stone[5]);
  s.grid(['..a....', '.abc.a.', 'abbcbbc'], { a: K.moss[5], b: K.moss[4], c: K.moss[3] }, 3, 45);
  return anchor(s, 23, 47);
}
function rotting() { const s = rottenApple(); for (const [x, y] of [[8, 8], [50, 12], [44, 4], [14, 3], [55, 20]]) fly(s, x, y); return s; } // ROT: a spoiled apple and its flies
function penrose() { // PARADOX: the impossible triangle, three straight beams that cannot meet as they do
  const s = new Spr(58, 50); const A = [29, 2], B = [3, 47], C = [55, 47]; const m = [29, 32], k = 0.42; const I = (p) => [m[0] + (p[0] - m[0]) * k, m[1] + (p[1] - m[1]) * k]; const [a, b, c] = [I(A), I(B), I(C)]; const V = K.violet;
  layer(s, (t) => { t.fill(poly([A, B, b, a]), V[5]); t.fill(poly([B, C, c, b]), V[3]); t.fill(poly([C, A, a, c]), V[2]);
    const sl = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; t.fill(poly([A, sl(A, C, 0.22), sl(a, c, 0.3), a]), V[5]); t.fill(poly([B, sl(B, A, 0.22), sl(b, a, 0.3), b]), V[3]); t.fill(poly([C, sl(C, B, 0.22), sl(c, b, 0.3), c]), V[2]);
    t.line(...sl(A, C, 0.22), ...sl(a, c, 0.3), V[0]); t.line(...sl(B, A, 0.22), ...sl(b, a, 0.3), V[0]); t.line(...sl(C, B, 0.22), ...sl(c, b, 0.3), V[0]); }, { col: V[0] });
  for (const [x, y] of [[8, 10], [50, 12], [12, 28], [46, 30]]) mote(s, x, y, VIO);
  return anchor(s, 29, 47, { float: true });
}
function fallenWing() { // HUBRIS: Icarus' wing fallen to the ground, its wax run, loose feathers still drifting down
  const s = new Spr(66, 48); mote(s, 58, 6, AUR, true); glint(s, 'big', 58, 6, AUR[5], AUR[6]); const W = K.bone;
  const feather = (t, x, y, dx, dy, len, w, c) => { const L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, px = -uy, py = ux; t.fill(poly([[x + px * w, y + py * w], [x + ux * len * 0.7 + px * w * 0.8, y + uy * len * 0.7 + py * w * 0.8], [x + ux * len, y + uy * len], [x + ux * len * 0.7 - px * w * 0.8, y + uy * len * 0.7 - py * w * 0.8], [x - px * w, y - py * w]]), c); t.line(x, y, x + ux * len * 0.9, y + uy * len * 0.9, W[2]); };
  layer(s, (t) => { for (let i = 0; i < 7; i++) { const u = i / 6; feather(t, 14 + u * 32, 37 - u * 19, 1 + u * 0.4, 1.3 - u * 0.5, 13 + u * 6, 2.6, W[i % 2 ? 4 : 5]); } }, { col: W[0] });
  layer(s, (t) => { t.fill(poly([[4, 41], [12, 30], [26, 20], [46, 12], [50, 14], [42, 21], [28, 29], [14, 38]]), (x, y) => W[(x + y * 2) % 7 === 0 ? 4 : 6]); for (let i = 0; i < 6; i++) { const x = 10 + i * 6.5, y = 36 - i * 4.4; t.line(x, y, x + 4, y - 1, W[3]); } }, { col: W[0] });
  tube(s, [[4, 41], [12, 30], [26, 20], [46, 12]], 1.2, K.lichen);
  for (const [x, y, l] of [[10, 34, 3], [20, 25, 4], [32, 19, 3], [42, 14, 2]]) for (let k = 0; k < l; k++) s.px(x, y + 2 + k, K.lichen[k ? 3 : 4]);
  layer(s, (t) => { feather(t, 22, 6, 1, 0.5, 9, 1.6, W[5]); feather(t, 38, 2, -1, 0.7, 8, 1.5, W[4]); }, { col: W[0] });
  return anchor(s, 30, 45);
}
function hourglass() { // ENTROPY: a cracked hourglass bleeding its sand away
  const s = new Spr(48, 52); const cx = 18; const S = K.sand;
  s.fill(poly([[cx - 8, 7], [cx + 8, 7], [cx + 1, 25], [cx + 8, 43], [cx - 8, 43], [cx - 1, 25]]), (x, y) => K.ice[x < cx - 3 ? 5 : x < cx + 2 ? 4 : 3]);
  s.fill(poly([[cx - 7, 43], [cx + 7, 43], [cx, 35]]), (x) => S[x < cx ? 5 : 3]); s.fill(poly([[cx - 3, 20], [cx + 3, 20], [cx + 1, 24], [cx - 1, 24]]), S[4]); s.line(cx, 25, cx, 35, S[5]);
  s.line(cx + 3, 10, cx + 6, 15, K.ice[0]); s.line(cx + 6, 15, cx + 5, 19, K.ice[0]); s.line(cx + 4, 10, cx + 7, 15, '#ffffff');
  s.outline({ col: K.ice[0] });
  layer(s, (t) => { bevel(t, [[cx - 12, 2], [cx + 12, 2], [cx + 12, 6], [cx - 12, 6]], K.oak, { width: 1 }); bevel(t, [[cx - 12, 44], [cx + 12, 44], [cx + 12, 48], [cx - 12, 48]], K.oak, { width: 1 }); rod(t, cx - 10, 6, cx - 10, 44, 1, K.oak); rod(t, cx + 10, 6, cx + 10, 44, 1, K.oak); });
  layer(s, (t) => t.fill(poly([[30, 49], [46, 49], [38, 43]]), (x) => S[x < 38 ? 5 : 3])); for (const [x, y] of [[26, 18], [28, 24], [31, 30], [34, 36], [36, 40]]) s.px(x, y, S[5]);
  return anchor(s, 24, 49);
}
function discordApple() { // DISCORD: the golden apple of Eris, split by a black crack, strife smoking from it
  const s = goldenApple(); const b = s.bounds(); const cx = Math.round((b.x0 + b.x1) / 2), cy = Math.round((b.y0 + b.y1) / 2);
  const P = [[cx - 1, b.y0 + 9], [cx + 2, cy - 4], [cx - 2, cy + 3], [cx + 1, b.y1 - 6]]; for (let i = 0; i < 3; i++) { s.line(...P[i], ...P[i + 1], K.night[1]); s.line(P[i][0] + 1, P[i][1], P[i + 1][0] + 1, P[i + 1][1], K.gold[1]); }
  trail(s, [[b.x0 + 4, b.y0 + 6], [b.x0 + 1, b.y0], [b.x0 + 6, b.y0 - 4]].map(([x, y]) => [x, Math.max(1, y)]), VIO, [0.6, 1.2], [5, 3]);
  return s;
}
Object.assign(SUBJECTS, { motion: flight, friction: dragBlock, pendulum, lever, magnet, buoyancy, pressure: boiler, sound: lyre, earth: earthMoon, echo: bell, looking_glass: mirror, resonance: tuningFork, catalyst: flask, amplifier: horn, keystone: arch, domino: dominoes, spin: spinTop, notebook, hypothesis: slate, recycle: waterWheel, scratchpad: waxTablet, paper_plane: paperPlane, equilibrium: balance, impulse: mallet, bulwark: rampart, third_reaction: cradle, bellows, crucible, quench, doubt: doubtTablet, rot: rotting, paradox: penrose, hubris: fallenWing, entropy: hourglass, discord: discordApple });

// ======================================================================== the face
// The sprite (frame + illustration) is drawn on the 120 x 168 art grid and blown up FACE_U times with nearest
// filtering (whole crisp blocks); it is then aged like an old book page, and all lettering is set over it in
// high-resolution Alagard: the name on the ribbon, the medallion numbers, the type on the brass plaque, the StS rules
// with inline pixel icons (keywords in carmine, numbers in indigo, live numbers green / red), the numeral tab.
export const PIC_WIN = { x: AX, y: AY, w: AW, h: AH };
export function setForgeRenderer(r) { setIconRenderer(r); } // the shared renderer for the 3D icon snapshots (gfx/icon3d.js)
const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
export const RES = COARSE ? 1.25 : 1.5; // (the spell card's lettering scale)
export const FACE_U = COARSE ? 4 : 5; // canvas px per art cell

const artCache = new Map();
// place a subject sprite on a backdrop: feet on the ground line (with a contact shadow) or centred when floating
function compose(kind, sub, seed) {
  const bg = backdrop(kind, seed); const gx = Math.round(AW / 2);
  if (sub) { handDrawn(sub, seed);
    const bb = sub.bounds(); const ax = sub.ax ?? Math.round((bb.x0 + bb.x1) / 2), ay = sub.ay ?? bb.y1;
    const ox = gx - ax + (sub.dx || 0); let oy;
    if (bg.ground != null && !sub.float) { oy = bg.ground + 1 - ay + (sub.dy || 0); shadow(bg, gx + (sub.sx || 0), bg.ground, sub.sw || bb.w * 0.8); }
    else if (bg.ground != null && sub.float) { const lift = Math.max(0, Math.min(6, bg.ground - 2 - (bb.y1 - bb.y0))); oy = bg.ground - lift - bb.y1 + (sub.dy || 0); shadow(bg, gx + (sub.sx || 0), bg.ground, (sub.sw || bb.w) * 0.55); }
    else oy = Math.round(AH / 2 - (bb.y0 + bb.y1 + 1) / 2) + (sub.dy || 0);
    oy = Math.max(oy, 1 - bb.y0);
    const under = bg.copy(); backlight(bg, sub, ox, oy); sub.draw(bg, ox, oy);
    // the living card (user: "animate them a little"): a floating subject bobs in whole pixels over its scene, so keep
    // the scene as it is behind it (`under`) and which cells the subject and its halo cover (`subMask`)
    if (sub.float || bg.ground == null) { const m = new Uint8Array(bg.w * bg.h); for (let i = 0; i < m.length; i++) if (bg.d[i] !== under.d[i]) m[i] = 1; bg.under = under; bg.subMask = m; }
  }
  return bg;
}
function subjectFor(id) {
  const base = BASICS[id]?.mutantOf, alias = BASICS[id]?.art;
  const f = SUBJECTS[id] || MAGIC[id] || SUBJECTS[base] || MAGIC[base] || SUBJECTS[alias] || MAGIC[alias] || SUBJECTS.apple; return f();
}
function illustration(key, make) {
  if (!artCache.has(key)) { let s; WARP = makeWarp(hashString(key) % 100003 + 11); try { s = make(); } catch (e) { console.warn('card art failed', key, e); s = backdrop('power', 1); } finally { WARP = null; } artCache.set(key, s); }
  return artCache.get(key);
}
// the window is set INTO the frame: the lip throws a two-step shadow over the top and left of the picture, the far
// corners sink a step (a printer's vignette), and a lit sill catches the light along the bottom edge
function windowShade(s) {
  for (let y = AY; y < AY + AH; y++) for (let x = AX; x < AX + AW; x++) {
    const c = s.get(x, y); if (!c) continue; const t = y - AY, l = x - AX, b = AY + AH - 1 - y, r = AX + AW - 1 - x;
    let n = t === 0 || l === 0 ? 2 : t === 1 || l === 1 ? 1 : 0;
    const cx = Math.min(l, r) / AW, cy = Math.min(t, b) / AH; if (cx * cx * 3 + cy * cy * 3 < 0.018 && n === 0) n = 1;
    if (n) s.px(x, y, dk(c, n)); else if (b === 0) s.px(x, y, lt(c, 1));
  }
}
const SCENE_OF = { status: 'matter', curse: 'law' }; // a foul card's picture: a dim meadow (status), a dark sky (curse)
const FOUL_TINT = { status: '#a6a2b4', curse: '#c08088' };

const GOLDS = ['#5a3a10', '#8a6220', '#c8963a', '#e8c062', '#fff0b0'];
const AF = (px) => `${Math.round(px)}px Alagard`;
function txt(g, s, x, y, px, col, o = {}) { g.font = AF(px); g.textAlign = o.align || 'center'; g.textBaseline = 'alphabetic'; if (o.track) g.letterSpacing = o.track + 'px';
  if (o.lift) { g.fillStyle = o.lift; g.fillText(s, x, y + Math.max(1, px * 0.07)); }
  if (o.bold) { g.lineJoin = 'round'; g.lineWidth = px * o.bold; g.strokeStyle = col; g.strokeText(s, x, y); }
  if (o.shadow) { g.fillStyle = o.shadow; g.fillText(s, x + Math.max(1, px * 0.05), y + Math.max(1, px * 0.07)); } if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.sw || px * 0.14; g.strokeStyle = o.stroke; g.strokeText(s, x, y); }
  if (o.gold) { const gr = g.createLinearGradient(0, y - px * 0.72, 0, y); for (const [a, b, k] of [[0, 0.34, 4], [0.34, 0.62, 3], [0.62, 1, 2]]) { gr.addColorStop(a, GOLDS[k]); gr.addColorStop(b, GOLDS[k]); } g.fillStyle = gr; } else g.fillStyle = col; g.fillText(s, x, y); if (o.track) g.letterSpacing = '0px'; }
function wOf(g, s, px) { g.font = AF(px); return g.measureText(s).width; }
const fitPx = (g, s, px, max, min = 0.5) => { const w = wOf(g, s, px); return w > max ? Math.max(px * min, Math.floor((px * max) / w)) : px; };

// the medallion stats: the Heat a card adds (its cost) on the left, its main number on the right
const MED_COL = { HEAT: K.paint_red, MULT: K.gold, CHIPS: K.paint_blue, HITS: ENAMEL.tool, ZAP: K.elec, BURN: K.flame };
function medalsOf(def, up, isMove, move) {
  if (isMove) { const a = move?.attack || {}; return [a.chips ? ['CHIPS', a.chips] : null, a.mult ? ['MULT', 'x' + a.mult] : null]; }
  if (!def) return [null, null]; const S = (k) => (up && def.up?.[k] !== undefined ? def.up[k] : def[k]);
  const fr = S('fric'); const L = fr ? ['HEAT', (fr > 0 ? '+' : '') + fr] : null;
  const R = def.kind === 'matter' && S('m') ? ['MULT', '+' + S('m')] : S('dm') ? ['MULT', (S('dm') > 0 ? '+' : '') + S('dm')] : S('dv') ? ['CHIPS', (S('dv') > 0 ? '+' : '') + S('dv') * 2] : S('focus') ? ['MULT', 'x' + S('focus')] : S('hits') ? ['HITS', '+' + S('hits')] : S('charge') ? ['ZAP', S('charge')] : S('burn') ? ['BURN', S('burn')] : null;
  return [L, R];
}
// motion classes for the picture window (mask alpha = class * 16, + 128 where a bobbing subject sits): the shader
// twinkles stars, runs glints over water, flickers flame, pulses magic, sends wind waves through grass and leaves,
// and lets nebulae breathe; all stepped, so it stays pixel art
const ANIM = new Map(); const animRamps = (k, ...rs) => rs.forEach((r) => r.forEach((c, i) => { if (!ANIM.has(c)) ANIM.set(c, [k, i]); }));
animRamps(2, K.water, K.ocean, P.river, P.sea); animRamps(3, K.flame, K.elec, P.lamp); animRamps(4, VIO, K.magenta, K.cyan, K.ghost, K.violet);
animRamps(5, P.meadow, P.dayNear, P.olive, P.cypress); animRamps(6, P.nebV, P.nebM, P.nebC, P.nebO, P.gal); animRamps(1, P.star, P.sstar);
function animMask(m, s, ill) {
  for (let y = AY; y < AY + AH; y++) for (let x = AX; x < AX + AW; x++) {
    const c = s.get(x, y); const a = c && ANIM.get(c); let v = 0; if (a && !(a[0] === 1 && a[1] < 2)) v = a[0] * 16;
    const j = (y - AY) * AW + (x - AX); const corner = Math.min(x - AX, AX + AW - 1 - x) < 4 && Math.min(y - AY, AY + AH - 1 - y) < 4;
    if (ill?.subMask?.[j] && !corner && rampOf(c)?.[0] === rampOf(ill.d[j])?.[0]) v += 128;
    m[(y * CW + x) * 4 + 3] = v;
  }
  return m;
}
// the scene behind a bobbing subject, windowed, shaded and aged exactly like the face (cropped to the picture window)
function underPlate(ill, U, seed, kind, foul) {
  const s2 = new Spr(CW, CH); ill.under.draw(s2, AX, AY); windowShade(s2); const c2 = toCanvas(s2, U);
  if (foul) { const g2 = c2.getContext('2d'); g2.save(); g2.globalCompositeOperation = 'multiply'; g2.fillStyle = FOUL_TINT[kind]; g2.fillRect(AX * U, AY * U, AW * U, AH * U); g2.restore(); }
  agePaper(c2, seed, kind); const c = document.createElement('canvas'); c.width = AW * U; c.height = AH * U;
  c.getContext('2d').drawImage(c2, AX * U, AY * U, AW * U, AH * U, 0, 0, AW * U, AH * U); return c;
}
// gilt mask for the live card shader (R: gold leaf that glints as the card tilts; B 64: spell stars that breathe)
function maskOf(s, form) {
  const m = new Uint8Array(CW * CH * 4); const star = ENAMEL.spell;
  for (let i = 0; i < s.d.length; i++) { const c = s.d[i]; if (!c) continue; const r = rampOf(c); if (!r) continue;
    if (r[0] === TRIM.gold && r[1] >= 4) m[i * 4] = 110 + (r[1] - 4) * 70; else if (r[0] === K.gold && r[1] >= 4) m[i * 4] = 90;
    if (form === 'spell' && r[0] === star && r[1] >= 5) m[i * 4 + 2] = 64; }
  return m;
}

const faceCache = new Map();
const faceKey = (card, move) => (card.type === 'move' ? `move:${move?.key}:${card.up || 0}:${card.name || ''}` : `${card.type || 'basic'}:${card.petrified ? 'stone' : card.id}:${card.up || 0}`);
/** the face canvas of a card (userData: { form, U, mask (RGBA 120 x 168 for the card shader) }) */
export function renderCardFace(card, move, live = null) {
  const key = faceKey(card, move) + (live ? '|' + JSON.stringify(live) : ''); if (faceCache.has(key)) return faceCache.get(key);
  const isPower = card.type === 'power', isMove = card.type === 'move'; const id = card.petrified ? 'stone' : card.id; const def = isPower ? POWERS[id] : isMove ? null : BASICS[id];
  const kind = isPower ? 'power' : isMove ? 'move' : def?.kind || 'matter'; const form = cardRarity(isMove ? { type: 'move' } : card.petrified ? { id: 'stone' } : card); const up = card.up > 0;
  const U = FACE_U; const B = form === 'grimoire' || form === 'spell' || up ? TRIM.gold : TRIM.brass; const foul = kind === 'status' || kind === 'curse';
  const fs = hashString(faceKey(card, move)); const s = new Spr(CW, CH); drawFrame(s, kind, up, { form, seed: fs });
  const ill = isMove ? illustration('m:' + move.key, () => moveArt(move, compose)) : isPower ? illustration('p:' + id, () => compose('power', (POWER_SUBJECTS[id] || POWER_SUBJECTS.first_law)(), hashString(id)))
    : illustration('c:' + id, () => compose(SCENE_OF[kind] || kind, subjectFor(id), hashString(id)));
  ill.draw(s, AX, AY); windowShade(s); windowCorners(s, B);
  const medal = medalsOf(def, up, isMove, move);
  for (let i = 0; i < 2; i++) { const m = medal[i]; if (m) medallion(s, MED[i][0], MED[i][1], MED_COL[m[0]] || K.paint_red, B, fs + i); else emblem(s, MED[i][0], MED[i][1], kind, B, fs + i); }
  const mask = animMask(maskOf(s, form), s, ill);
  const c = toCanvas(s, U); const g = c.getContext('2d');
  if (foul) { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = FOUL_TINT[kind]; g.fillRect(AX * U, AY * U, AW * U, AH * U); g.restore(); }
  agePaper(c, hashString(key.split('|')[0]), kind);
  // ---- the name on the ribbon
  const title = (isMove ? card.name || move.name : isPower ? def.short || def.name : def?.name || id) + (up ? '+' : '');
  { const px = fitPx(g, title, U * 10.2, U * 78, 0.6); txt(g, title, 60 * U, 11.6 * U + px * 0.34, px, gildTitle(form, up) ? GOLDS[3] : '#f8ecd2', { gold: gildTitle(form, up), stroke: 'rgba(18,10,6,0.95)', sw: U * 0.85, shadow: 'rgba(10,6,4,0.75)' }); }
  // ---- the medallion numbers
  medal.forEach((m, i) => { if (!m) return; const v = String(m[1]); const px = U * (v.length > 2 ? 5.6 : v.length > 1 ? 7 : 8.6); txt(g, v, (MED[i][0] + 0.5) * U, (MED[i][1] + 0.5) * U + px * 0.36, px, '#fff4dc', { stroke: 'rgba(14,8,4,0.95)', sw: U * 0.9, shadow: 'rgba(0,0,0,0.6)' }); });
  // ---- the type, engraved on the plaque
  const typeLabel = card.petrified ? 'PETRIFIED' : isPower ? 'POWER · LAW OF NATURE' : isMove ? `SPELL · ${move.n} CARDS` : kind === 'status' ? 'STATUS · DISCARD IT' : kind === 'curse' ? 'CURSE · FOR THE RUN' : kind === 'matter' ? 'MATTER · PLACE IT' : def.launch ? `${KIND_LABEL[kind].toUpperCase()} · LAUNCHER` : `${KIND_LABEL[kind].toUpperCase()} · MERGE IT`;
  { g.letterSpacing = U * 0.25 + 'px'; const px = fitPx(g, typeLabel, U * 6.2, U * 84); g.letterSpacing = '0px'; txt(g, typeLabel, 60 * U, 90.5 * U + px * 0.34, px, '#2a1708', { track: U * 0.25, lift: 'rgba(255,240,196,0.55)' }); }
  // ---- the rules
  let lines;
  if (isPower) lines = (up ? def.upText : def.text) || [];
  else if (isMove) { const a = move.attack; lines = []; if (a.perHit > 0) lines.push(`${a.chips} CHIPS x ${a.mult} MULT${a.hits > 1 ? ' x' + a.hits : ''}`); const extra = describeAttack(a).slice(a.perHit > 0 ? 1 : 0, 2).map((x) => x.replace(/\(.*\)/, '').trim()); lines.push(...extra);
    const sf = move.self; const ss = []; if (sf.block) ss.push(`{blk}${sf.block}`); if (sf.heal) ss.push(`{heal}${sf.heal}`); if (sf.draw) ss.push(`{draw}${sf.draw}`); if (ss.length && lines.length < 3) lines.push('SELF: ' + ss.join(' ')); }
  else lines = cardRules(def, up);
  lines = lines.filter(Boolean).slice(0, 3); const BOX = 98 * U; let px = U * 9.4; const lw = (l, p) => ruleW(g, l, p); while (px > U * 7.2 && lines.some((l) => lw(l, px) > BOX)) px -= U * 0.3;
  if (lines.some((l) => lw(l, px) > BOX)) lines = lines.flatMap((l) => (lw(l, px) <= BOX ? [l] : splitLine(g, l, px, BOX))).slice(0, 4); if (lines.length > 3) px = Math.min(px, U * 8);
  const n = lines.length; const lh = px * (n > 3 ? 1.2 : 1.36); const y0 = 124.5 * U - ((n - 1) * lh) / 2 + px * 0.34;
  lines.forEach((l, i) => ruleLine(g, l, 60 * U, y0 + i * lh, px, live, INKS_FACE));
  // ---- the numeral tab
  const num = isMove ? (move.special ? '★' : '◆') : isPower ? 'LAW' : def.mutantOf ? roman(BASICS[def.mutantOf].num) + '*' : def.num ? roman(def.num) : (FORM_NAME[form] || '').toUpperCase();
  txt(g, num, 60 * U, 158.9 * U + U * 2, U * (num.length > 4 ? 4.4 : 5.6), '#2a1608', { lift: 'rgba(255,240,196,0.6)' });
  c.userData = { form, U, mask, under: ill.under ? underPlate(ill, U, hashString(key.split('|')[0]), kind, foul) : null, bob: (fs % 628) / 100 };
  faceCache.set(key, c); if (faceCache.size > 160) faceCache.delete(faceCache.keys().next().value); return c;
}
const gildTitle = (form, up) => form === 'grimoire' || form === 'spell' || up;
const INKS_FACE = { base: '#1e1209', key: '#8a1a10', num: '#1a2a6a', up: '#13600c', down: '#9c0e12', faint: '#4a3018', lift: 'rgba(255,240,206,0.4)' };

// ---------- THE OLD BOOK: aged paper, faded (not bleached) inks, an etched print, worn edges
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function agePaper(c, seed = 1, kind = 'matter') {
  // every factor is taken per art CELL (not per screen pixel), so the ageing stays pixel art: no sub-cell streaks
  const g = c.getContext('2d'); const W = c.width, H = c.height; const U = Math.max(1, Math.round(W / CW)); const img = g.getImageData(0, 0, W, H); const d = img.data; const r = mulberry(seed * 9 + 1);
  const GX = 16, GY = 22; const grid = new Float32Array((GX + 1) * (GY + 1)); for (let i = 0; i < grid.length; i++) grid[i] = 0.93 + r() * 0.1; // mottling
  const tint = { matter: [1.0, 0.98, 0.94], law: [0.98, 0.99, 1.0], energy: [1.0, 0.97, 0.92], tool: [0.97, 1.0, 0.97], move: [0.98, 1.0, 0.95], power: [0.99, 0.97, 1.0], status: [0.97, 0.97, 0.99], curse: [1.0, 0.95, 0.95] }[kind] || [1, 1, 1];
  const M = new Float32Array(CW * CH); // per-cell light factor: mottling, handled edges, a few foxed cells
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) {
    const gx = ((cx + 0.5) / CW) * GX, gy = ((cy + 0.5) / CH) * GY, k = Math.floor(gx), j = Math.floor(gy), fx = gx - k, fy = gy - j;
    const m0 = grid[j * (GX + 1) + k] * (1 - fx) + grid[j * (GX + 1) + k + 1] * fx, m1 = grid[(j + 1) * (GX + 1) + k] * (1 - fx) + grid[(j + 1) * (GX + 1) + k + 1] * fx; let m = m0 * (1 - fy) + m1 * fy;
    const de = Math.min(cx, cy, CW - 1 - cx, CH - 1 - cy); m *= 0.8 + 0.2 * Math.min(1, de / 5) + (hh(cx, cy, seed) - 0.5) * 0.03; // handled, darkened edges (worn unevenly)
    M[cy * CW + cx] = m;
  }
  const inText = (cx, cy) => cx > TEXT_BOX.x + 3 && cx < TEXT_BOX.x + TEXT_BOX.w - 4 && cy > TEXT_BOX.y + 3 && cy < TEXT_BOX.y + TEXT_BOX.h - 4;
  for (let f = 0; f < 3 + Math.floor(r() * 3); f++) { const fx0 = 4 + r() * (CW - 8), fy0 = 4 + r() * (CH - 8); for (let n = 0; n < 5 + Math.floor(r() * 6); n++) { const cx = Math.round(fx0 + (r() - 0.5) * 5), cy = Math.round(fy0 + (r() - 0.5) * 4); if (cx < 0 || cy < 0 || cx >= CW || cy >= CH || inText(cx, cy)) continue; M[cy * CW + cx] *= 0.9 + r() * 0.05; } } // foxing
  for (let y = 0; y < H; y++) { const cy = Math.min(CH - 1, (y / U) | 0);
    for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (d[i + 3] === 0) continue; const cx = Math.min(CW - 1, (x / U) | 0);
      let R = d[i], G = d[i + 1], B = d[i + 2]; const L = R * 0.3 + G * 0.59 + B * 0.11; const inArt = cx >= AX && cx < AX + AW && cy >= AY && cy < AY + AH;
      const sp = inArt ? 0.36 : 0.3; R += (L * 1.08 + 10 - R) * sp; G += (L * 0.97 + 4 - G) * sp; B += (L * 0.8 - 2 - B) * sp; // faded toward sepia (still colour)
      const dk2 = Math.max(0, 1 - L / 80); R += 16 * dk2; G += 10 * dk2; B += 6 * dk2; // warm ink, never black
      const m = M[cy * CW + cx];
      d[i] = Math.min(255, R * m * tint[0]); d[i + 1] = Math.min(255, G * m * tint[1]); d[i + 2] = Math.min(255, B * m * tint[2]);
    } }
  g.putImageData(img, 0, 0);
}

// ---------- the BACK: the old card's reverse (the golden apple in its rune ring, a stitched night panel, the motto),
// trimmed by form
const backCache = new Map();
export function renderFormBack(form = 'paper') {
  if (backCache.has(form)) return backCache.get(form); const U = FACE_U;
  const s = new Spr(CW, CH); drawFrame(s, 'power', false, { plaque: false, textBox: false, form, seed: 77 }); backPanel(s);
  illustration('back', () => backArt()).draw(s, AX, AY); const B = form === 'grimoire' || form === 'spell' ? TRIM.gold : TRIM.brass;
  emblem(s, MED[0][0], MED[0][1], 'power', B, 78); emblem(s, MED[1][0], MED[1][1], 'power', B, 79);
  s.grid(['..a..', '.aba.', 'abbba', '.aba.', '..a..'], { a: B[2], b: B[6] }, CW / 2 - 3, 156); windowCorners(s, B);
  const c = toCanvas(s, U); agePaper(c, 77, 'power'); const g = c.getContext('2d');
  ['Every action has an', 'equal and opposite', 'god.'].forEach((l, i) => txt(g, l, 60 * U, (113 + i * 12) * U, U * 7.4, '#e6dcc4', { stroke: 'rgba(12,8,6,0.9)', sw: U * 0.7 }));
  c.userData = { form, U, mask: maskOf(s, form) }; backCache.set(form, c); return c;
}
/** the hanging SPELL card's sprite (scenes/spellcard.js): the old gilt-on-indigo spell frame with no parchment leaf
 *  (its lettering is light on the starry field) and the Move's own static illustration, at `scale` canvas px a cell */
export function spellSprite(move, scale = FACE_U) {
  const ms = hashString('spell:' + (move?.key || '')); const s = new Spr(CW, CH); drawFrame(s, 'move', false, { form: 'spell', textBox: false, footer: false, seed: ms });
  if (move) { illustration('m:' + move.key, () => moveArt(move, compose)).draw(s, AX, AY); windowShade(s); }
  windowCorners(s, TRIM.gold); emblem(s, MED[0][0], MED[0][1], 'move', TRIM.gold, ms); emblem(s, MED[1][0], MED[1][1], 'move', TRIM.gold, ms + 1);
  const c = toCanvas(s, scale); agePaper(c, 31, 'move'); c.userData = { form: 'spell', U: scale, mask: animMask(maskOf(s, 'spell'), s, null) }; return c;
}
/** the generic back used by the draw / used piles */
export function renderCardBack() { return renderFormBack('paper'); }

function splitLine(g, l, px, max) { const words = String(l).split(' '); const out = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ruleW(g, t, px) > max && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; }
const isIcon = (t) => /^\{[a-z]+\}$/.test(t) && ICONS[t.slice(1, -1)];
function ruleW(g, l, px) { const k = Math.max(1, Math.round(px / 9.6)); return tokens(l).reduce((w, t) => w + (isIcon(t) ? 10 * k : wOf(g, t.replace(/[\u0001]|\u0002[gr]/g, ''), px)), 0); }
// one rules line: Alagard words, pixel icons inline, keywords in carmine, numbers in indigo, live numbers green / red
function ruleLine(g, l, cx, y, px, live, ink) {
  let parts = tokens(l);
  if (live) parts = parts.map((t, i) => { if (!/^[+\-x×]?\d+$/.test(t.trim())) { if (/^\{[a-z]+\}$/.test(t)) return t; return t.replace(/(BLOCK|EAT:?)(\s+)([+\-]?\d+)/g, (m, kw, sp, n) => { const L = live.blk && kw === 'BLOCK' ? live.blk : live.heal && kw.startsWith('EAT') ? live.heal : null; return L && Math.abs(+n) === L[0] && L[1] !== L[0] ? `${kw}${sp}\u0001${L[1]}\u0002${L[1] > L[0] ? 'g' : 'r'}` : m; }); }
    const nx = /^\{([a-z]+)\}$/.exec(parts[i + 1] || ''); let st = nx && STATK[nx[1]]; if (!st) for (let j = i - 1; j >= 0 && !st; j--) { const ic = /^\{([a-z]+)\}$/.exec(parts[j]); if (ic) st = STATK[ic[1]]; } const L = st && live[st]; const n = +t.trim().replace(/^[x×]/, '');
    return L && Math.abs(n) === Math.abs(L[0]) && L[1] !== L[0] ? `${t.match(/^\s*/)[0]}\u0001${(t.trim().startsWith('+') ? '+' : '') + L[1]}\u0002${Math.abs(L[1]) > Math.abs(L[0]) ? 'g' : 'r'}` : t; });
  const k = Math.max(1, Math.round(px / 9.6)); let x = Math.round(cx - ruleW(g, parts.join(''), px) / 2);
  for (const t of parts) { if (isIcon(t)) { x += drawIcon(g, t.slice(1, -1), x, Math.round(y - px * 0.36 - 4.5 * k), k); continue; }
    for (const w0 of t.split(/(\s+)/)) { if (!w0) continue; const lv = /\u0001(.*)\u0002([gr])/.exec(w0); const w = lv ? w0.replace(/\u0001(.*)\u0002[gr]/, '$1') : w0; const ww = wOf(g, w, px);
      if (w.trim()) { const col = lv ? (lv[2] === 'g' ? ink.up : ink.down) : KEY.test(w) ? ink.key : /^[+\-x×]?\d/.test(w) ? ink.num : ink.base; if (lv) { g.fillStyle = lv[2] === 'g' ? 'rgba(150,230,120,0.35)' : 'rgba(255,150,130,0.35)'; g.fillRect(x - px * 0.08, y - px * 0.74, ww + px * 0.16, px * 0.86); } txt(g, w, x, y, px, col, { align: 'left', bold: KEY.test(w) || /^[+\-x×]?\d/.test(w) ? 0.07 : 0.045, lift: ink.lift }); } x += ww; } }
}

// ---------- short rules text: generated from a card's numbers (or its own `rules`), with inline pixel icons
const ICONS = {
  kg: ['...kkk...', '..k...k..', '..kkkkk..', '.kwwwwwk.', '.kwwhwwk.', 'kwwwwwwwk', 'kwwwwwwwk', 'kdddddddk', 'kkkkkkkkk'],
  v: ['.........', 'kk..kkk..', '.....kbk.', 'kkkkkbbbk', 'kbbbbbbbk', 'kkkkkbbbk', '.....kbk.', 'kk..kkk..', '.........'],
  hit: ['....k....', '.k.kyk.k.', '..kyyyk..', '.kyywyyk.', 'kyywwwyyk', '.kyywyyk.', '..kyyyk..', '.k.kyk.k.', '....k....'],
  blk: ['kkkkkkkkk', 'kbbbbbbbk', 'kbhbbbbbk', 'kbbbbbbbk', 'kbbbbbbbk', '.kbbbbbk.', '.kbbbbbk.', '..kbbbk..', '...kkk...'],
  heal: ['.........', '.kk...kk.', 'krrk.krrk', 'krhrkrrrk', 'krrrrrrrk', '.krrrrrk.', '..krrrk..', '...krk...', '....k....'],
  draw: ['.kkkkkk..', '.kppppk..', '.kppppkk.', '.kpkkpk..', '.kpkgkk..', '.kkgggk..', '..kkgkk..', '...kkk...', '.........'],
  disc: ['.kkkkkk..', '.kppppk..', '.krpprk..', '.kprrpk..', '.kprrpk..', '.krpprk..', '.kppppk..', '.kkkkkk..', '.........'],
  zap: ['....kkk..', '...kyyk..', '..kyyk...', '.kyyykk..', '.kkkyyk..', '...kyk...', '..kyk....', '..kk.....', '.........'],
  burn: ['....k....', '...kok...', '..kook.k.', '..koookok', '.kooyook.', '.koyyyok.', '.koyyyok.', '..kooook.', '...kkkk..'],
  launch: ['....kkkkk', '.....kwwk', '....kwwwk', '...kwwkwk', '..kwwk.kk', '.kwwk....', 'kwwk.....', 'kkk......', '.........'],
  heat: ['...kkk...', '...kwk...', '...kok...', '...krk...', '...krk...', '..kkrkk..', '.krrorrk.', '.krohork.', '..kkkkk..'], // apple Heat: a little thermometer (rules agent)
  thorn: ['....k....', '...kgk...', 'k..kgk..k', 'kk.kgk.kk', '.kkgggkk.', '..kgggk..', '.kkgggkk.', 'kk.kgk.kk', 'k...k...k'],
};
const IPAL = { k: '#241810', w: '#d2cabc', h: '#f4ecdc', d: '#8a8278', b: '#4e6e94', y: '#d4b456', r: '#a43a32', p: '#e8dcc0', g: '#567e3a', o: '#c27a3a' }; // faded inks
function drawIcon(g, name, x, y, k) { const I = ICONS[name]; if (!I) return 0; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const c = IPAL[I[j][i]]; if (c) { g.fillStyle = c; g.fillRect(x + i * k, y + j * k, k, k); } } return 10 * k; }
const tokens = (l) => String(l).split(/(\{[a-z]+\})/).filter(Boolean);
const KEY = /^(CHIPS|MULT|UNPLAYABLE|CURSE|LAUNCH(ES)?|SELF:|EAT:|MERGE:|ZAP|BURN|HIT|BLOCK|DRAW|DISCARD|DISCARDED:|THORNS|WEAK|VENOM|WET|KEPT|ALL|CARRY:|SHOVE:|FALLS:|PLACE:|DOUBLE|HEAT|VENT|QUENCH|GRAB:|x\d.*)$/;
const STATK = { blk: 'blk', heal: 'heal', kg: 'kg', v: 'v', BLOCK: 'blk', EAT: 'heal' };
export function cardRules(def, up) {
  if (def.rules) return (up && def.upRules) || def.rules;
  const S = (k) => (up && def.up?.[k] !== undefined ? def.up[k] : def[k]); const L = [];
  if (def.kind === 'matter') L.push(`{kg} ${S('m')} kg: +${S('m')} MULT`);
  const md = []; if (S('dm')) md.push(`${S('dm') > 0 ? '+' : ''}${S('dm')} MULT`); if (S('dv')) md.push(`${S('dv') > 0 ? '+' : ''}${S('dv') * 2} CHIPS`); if (S('hits')) md.push(`+${S('hits')}{hit}`);
  const fr = S('fric'); if (fr && md.length) md.push(`${fr > 0 ? '+' : ''}${fr}{heat}`); if (md.length) L.push(md.join('  ')); // apple Heat (friction)
  if (fr > 0 && !md.length) L.push(def.kind === 'matter' ? `GRAB: +${fr} {heat} HEAT` : `+${fr} {heat} HEAT`);
  if (def.launch) L.push('{launch} LAUNCHES');
  if (S('charge')) L.push(`{zap} ZAP ${S('charge')}`); if (S('burn')) L.push(`{burn} BURN ${S('burn')}`); if (S('focus')) L.push(`x${S('focus')} MULT`); if (def.prism || def.spread) L.push('Hits ALL foes'); if (S('bounce')) L.push(`Bounces +${S('bounce')}`);
  if (S('persist')) L.push(`Again +${S('persist')} turn${S('persist') > 1 ? 's' : ''}`); if (S('weakOnHit') || S('chill')) L.push(`Foe WEAK ${S('weakOnHit') || S('chill')}`); if (S('venom')) L.push(`VENOM ${S('venom')}`); if (S('wet')) L.push(`WET ${S('wet')}`); if (S('disarm')) L.push(`Foe -${S('disarm')} STR`);
  if (def.echo) L.push('Repeats its left card'); if (def.twin) L.push('CLONES the object'); if (def.amplify) L.push('DOUBLE the next card'); if (def.resonance) L.push('+3 MULT per repeat'); if (def.catalyst) L.push('Heat x2 (Water held)'); if (def.keystone) L.push(`+${def.keystone} MULT per Stone`); if (def.domino) L.push('+2 MULT per kind change'); if (def.lever) L.push('+4 MULT with Force'); if (S('pressure')) L.push(`+${S('pressure')} MULT per card`); if (S('swing')) L.push(`+${S('swing') * 2} CHIPS per card`); if (def.pierce) L.push('Ignores Block'); if (def.hard) L.push('Cracks Block');
  const self = []; if (S('heal')) self.push(`{heal}${S('heal')}`); if (S('block')) self.push(`{blk}${S('block')}`); if (S('draw')) self.push(`{draw}${S('draw')}`); if (S('thorns')) self.push(`{thorn}${S('thorns')}`); if (S('charged')) self.push(`{zap}+${S('charged')}`); if (S('kindle')) self.push(`{burn}+${S('kindle')}`); if (S('momentum')) self.push(`+${S('momentum')}{v} next`); if (def.retain) self.push('KEEP hand'); if (def.cleanse) self.push('cleanse');
  if (S('selfHeat')) self.splice(1, 0, `${S('selfHeat') > 0 ? '+' : ''}${S('selfHeat')}{heat}`); // rub / cool the apple on Newton
  const head = L.slice(0, self.length ? 2 : 3); if (self.length) head.push(`${def.kind === 'matter' && S('heal') ? 'EAT:' : 'SELF:'} ${self.slice(0, 2).join(' ')}`); return head;
}
