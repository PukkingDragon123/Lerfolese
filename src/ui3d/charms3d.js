// CHARMS ON THE RAIL (Balatro's jokers, in Isaac's world). Every charm is a small physical trinket: a faceted medallion
// whose silhouette tells its rarity (a bronze octagon for a common, a silver heater shield for an uncommon, a gold
// hexagonal reliquary for a rare, a gilt rosette for a legendary), an enamel field whose colour tells what it does
// (blue: chips, red: +mult, wine: x mult, verdigris: retriggers, amber: gold, violet: an ACTIVE ability) and, on that
// enamel, its own hand-pixelled emblem (54 of them, drawn below). They hang on brass hooks along a turned brass rail
// over a dagged velvet valance at the top of the screen and fire LEFT TO RIGHT: they swing on their rings (damped
// pendulums), jolt and ring when they fire, rattle their chains when a foe has locked them, and can be dragged along
// the rail to change the order. Hover / long-press reads one (name, rarity, rule) on a torn parchment scrap; an
// ACTIVE one wears a wax USE tab and is tapped to use (once a fight).
//   charmIcon(id)  -> 32 x 32 canvas: the charm's emblem (pixel art, ink outlined)
//   CharmToken     one trinket (3D, pixel-art faced): fire(), rattle(), setLocked(), setActive()
//   CharmRail      the rail: sync(), fire(slot), rattle(slot), slotUI(slot), its own input (hover, tap, drag, long-press)
//   RulePlaque     a chess boss's rule: an engraved iron plaque that drops in at fight start and stays readable
import * as THREE from 'three';
import { Surf, RAMP, cloth, rivet, inkHull, uiPos, sideMat, splitFront, pxTex } from './craft.js';
import { Tag, ScrapTip } from './worldkit.js';
import { CHARMS } from '../game/data/charms.js';
import { Spring } from '../core/tween.js';
import { audio } from '../core/audio.js';

const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
/** UI size boost on phones (the UI frame is a fixed height in units, so a small screen gets fewer px per unit) */
export const COARSE_K = COARSE ? 1.3 : 1;
const eng = () => window.__game?.engine;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ================================================================ the pixel emblem kit (32 x 32, ramps dark -> light)
const hx = (s) => { const n = parseInt(s.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; const bay = (x, y) => (BY[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;
const RP = (...a) => a.map(hx);
export const PR = {
  gold: RP('#3a2206', '#6e4410', '#a8701e', '#d8a238', '#f2cc62', '#fff0b0'), brass: RP('#2e2010', '#5c4220', '#8e6c34', '#bc9a4c', '#e0c47a', '#f8ecc0'),
  bronze: RP('#2a140a', '#56301a', '#8a5228', '#b8783a', '#dca060', '#f4d4a0'), silver: RP('#1e2230', '#3e4658', '#6a768a', '#9ca8ba', '#cdd6e2', '#f2f6fc'),
  iron: RP('#121218', '#262830', '#40444e', '#626876', '#8c92a0', '#b8bec8'), wood: RP('#241208', '#4a2812', '#74441e', '#9c6430', '#c28a4a', '#e0b070'),
  red: RP('#2e080a', '#5e1214', '#94201c', '#c83a28', '#e8664a', '#ffa080'), green: RP('#0c200e', '#1a4218', '#2e6a26', '#4e9838', '#80c45a', '#c0e890'),
  blue: RP('#0a1028', '#16245a', '#26428e', '#3e6cc0', '#74a4e4', '#bcdcff'), parch: RP('#3c2816', '#6a4c2c', '#9a7848', '#c4a46c', '#e2c896', '#f6e6c0'),
  stone: RP('#1e1c22', '#3a3740', '#5c5862', '#827e86', '#aaa6aa', '#d0ccca'), ember: RP('#300a04', '#6e1a06', '#b03a0a', '#e46c18', '#ffa83c', '#ffe490'),
  amber: RP('#2e1404', '#683208', '#a85e10', '#d89024', '#f4c050', '#fff0a0'), purple: RP('#160a24', '#301648', '#522a74', '#7c46a4', '#a878cc', '#dcc0f0'),
  teal: RP('#081e1c', '#123c36', '#22685a', '#3e9880', '#70c8aa', '#bcecdc'), black: RP('#08070a', '#16131a', '#28232e', '#3c3644', '#564e5e', '#766c7e'),
  feather: RP('#2e2a34', '#565260', '#86828e', '#b4b0b8', '#dcd8d2', '#f6f2e6'), glass: RP('#14303a', '#285664', '#468694', '#72b6c4', '#a8dce6', '#e2f8fc'),
  clay: RP('#2e120a', '#5e2612', '#924020', '#c0602e', '#e08a4e', '#f4b47a'), marble: RP('#3a3634', '#686260', '#948e88', '#bcb6ae', '#ddd8ce', '#f4f0e6'),
  leather: RP('#1e0e08', '#3e1e10', '#66341a', '#8e5028', '#b4743c', '#d8a062'), pink: RP('#3a1418', '#6e2a30', '#a24a4e', '#cc7470', '#eca49a', '#fcd6c8'),
  ice: RP('#0e2236', '#1c4466', '#326e9a', '#5aa2c8', '#94d2ea', '#dcf6ff'), wine: RP('#1a0612', '#3a0c24', '#621838', '#8e2a4e', '#b8506c', '#e08ca0'),
};
const INK = hx('#140c10');
export class Ico {
  constructor(n = 32) { this.n = n; this.d = new Uint8ClampedArray(n * n * 4); }
  ok(x, y) { return x >= 0 && y >= 0 && x < this.n && y < this.n; }
  put(x, y, c) { x |= 0; y |= 0; if (!this.ok(x, y)) return; const i = (y * this.n + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 255; }
  has(x, y) { x |= 0; y |= 0; return this.ok(x, y) && this.d[(y * this.n + x) * 4 + 3] > 0; }
  /** a tone (0..1) on a ramp, ordered-dithered */
  t(x, y, R, v, amp = 0.55) { const n = R.length; this.put(x, y, R[clamp(Math.round(v * (n - 1) + bay(x | 0, y | 0) * amp), 0, n - 1)]); }
  /** a filled polygon (pixel centres), bevelled on its own silhouette: lit up-left, shaded down-right */
  poly(pts, R, v = 0.55, bev = 0.2, shade = null) {
    const ins = (x, y) => { let c = false; const X = x + 0.5, Y = y + 0.5; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > Y) !== (yj > Y) && X < ((xj - xi) * (Y - yi)) / (yj - yi) + xi) c = !c; } return c; };
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
      if (!ins(x, y)) continue; let s = v + (shade ? shade(x, y) : 0); if (!ins(x - 1, y) || !ins(x, y - 1)) s += bev; if (!ins(x + 1, y) || !ins(x, y + 1)) s -= bev; this.t(x, y, R, s);
    }
    return ins;
  }
  /** a shaded ellipsoid (a bead, an apple, a boulder), lit from the upper left, one specular pixel */
  ell(cx, cy, rx, ry, R, v = 0.55, { k = 0.55, spec = true, cut = null } = {}) {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry; const d = nx * nx + ny * ny; if (d > 1 || (cut && cut(x, y))) continue;
      const nz = Math.sqrt(1 - d); const lam = -0.45 * nx - 0.55 * ny + 0.7 * nz; this.t(x, y, R, v + (lam - 0.55) * k * 1.5 - (d > 0.82 ? 0.08 : 0));
    }
    if (spec) this.put(Math.round(cx - rx * 0.42), Math.round(cy - ry * 0.48), R[R.length - 1]);
  }
  /** a ring (an elliptical band th px wide) */
  ring(cx, cy, rx, ry, th, R, v = 0.55, { from = 0, to = Math.PI * 2 } = {}) {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const dx = (x + 0.5 - cx), dy = (y + 0.5 - cy); const d = Math.hypot(dx / rx, dy / ry); const r0 = 1 - th / Math.min(rx, ry); if (d > 1 || d < r0) continue;
      let a = Math.atan2(dy, dx); if (a < 0) a += Math.PI * 2; if (a < from || a > to) continue; const lit = (-dx - dy) / (rx + ry); this.t(x, y, R, v + lit * 0.5 + (d > (1 + r0) / 2 ? -0.05 : 0.08));
    }
  }
  line(x0, y0, x1, y1, R, v = 0.5, w = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;) { for (let k = 0; k < w; k++) { if (dx >= -dy) this.t(x0, y0 + k, R, v - k * 0.18); else this.t(x0 + k, y0, R, v - k * 0.18); } if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  dot(x, y, R, v = 0.5) { this.t(x, y, R, v, 0); }
  /** a four-point glint (gold leaf catching the light) */
  glint(x, y, R = PR.gold) { this.put(x, y, R[5]); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.put(x + a, y + b, R[4]); }
  /** a long feather: a quill shaft, a vane that swells and tapers, darker barbs raking back */
  feather(x0, y0, x1, y1, wd, R, v = 0.6, { bare = 0.2, barbs = 4, notch = -1, shaft = PR.parch } = {}) {
    const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, px = -uy, py = ux; const A = [], B = [];
    for (let i = 0; i <= 12; i++) { const t = bare + ((1 - bare) * i) / 12; const u = (t - bare) / (1 - bare); const w = wd * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.04)), 0.55) * (u > 0.8 ? 0.6 + (1 - u) * 2 : 1); const cx = x0 + ux * L * t, cy = y0 + uy * L * t; A.push([cx + px * w, cy + py * w]); B.push([cx - px * w * 0.85, cy - py * w * 0.85]); }
    this.poly([...A, ...B.reverse()], R, v, 0.16, (x, y) => (bay(x, y) * 0.0) - 0.04 * ((((x - x0) * ux + (y - y0) * uy) | 0) % barbs === 0 ? 1 : 0));
    if (notch >= 0) { const t = bare + (1 - bare) * notch; const cx = x0 + ux * L * t, cy = y0 + uy * L * t; this.line(cx, cy, cx + px * wd * 1.1 + ux * 2, cy + py * wd * 1.1 + uy * 2, R, 0.08); }
    for (let t = bare + 0.06; t < 0.95; t += 0.11) { const cx = x0 + ux * L * t, cy = y0 + uy * L * t; this.line(cx, cy, cx + px * wd * 0.8 - ux * 2, cy + py * wd * 0.8 - uy * 2, R, v - 0.22); }
    this.line(x0, y0, x0 + ux * L * 0.98, y0 + uy * L * 0.98, shaft, 0.75);
  }
  /** an apple: a dimpled sphere, a stalk and a leaf */
  apple(cx, cy, r, R = PR.red, leaf = true) {
    this.ell(cx, cy + 0.5, r, r * 0.95, R, 0.55, { cut: (x, y) => Math.abs(x + 0.5 - cx) < r * 0.22 && y < cy - r * 0.78 });
    this.line(cx, cy - r * 0.7, cx + 1, cy - r - 2, PR.wood, 0.4); if (leaf) this.poly([[cx + 1, cy - r - 1], [cx + r * 0.9, cy - r - 2.5], [cx + r * 0.6, cy - r * 0.6]], PR.green, 0.6, 0.18);
    this.put(Math.round(cx - r * 0.45), Math.round(cy - r * 0.2), R[R.length - 1]);
  }
  /** a coin, struck: a thick rim, a raised field */
  coin(cx, cy, r, R = PR.gold, ry = null) { ry ??= r; this.ell(cx, cy + 1, r, ry, R, 0.25, { spec: false, k: 0.2 }); this.ell(cx, cy, r, ry, R, 0.62, { k: 0.35, spec: false }); this.ring(cx, cy, r, ry, 1.6, R, 0.48); }
  /** a cut gem: a table and four bevelled facets */
  gem(cx, cy, r, R) { this.poly([[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]], R, 0.5, 0.25); this.poly([[cx, cy - r * 0.45], [cx + r * 0.45, cy], [cx, cy + r * 0.45], [cx - r * 0.45, cy]], R, 0.78, 0.1); this.put(cx - 1, cy - 1, R[R.length - 1]); }
  star(cx, cy, r, R = PR.gold, n = 4, inner = 0.38) { const P = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2; const rr = i % 2 ? r * inner : r; P.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } this.poly(P, R, 0.62, 0.2); }
  /** the ink outline round everything drawn (pixel art's selout, in plum-black ink) */
  outline() { const out = []; for (let y = 0; y < this.n; y++) for (let x = 0; x < this.n; x++) { if (this.has(x, y)) continue; if (this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1)) out.push(x, y); } for (let i = 0; i < out.length; i += 2) this.put(out[i], out[i + 1], INK); return this; }
  canvas() { const c = document.createElement('canvas'); c.width = c.height = this.n; c.getContext('2d').putImageData(new ImageData(this.d, this.n, this.n), 0, 0); return c; }
}
const P = PR;
// ---------------------------------------------------------------- the 54 emblems (each its own object, drawn by hand)
const ICONS = {
  // ---- common
  inkwell(D) { D.poly([[6, 20], [26, 20], [28, 24], [28, 29], [4, 29], [4, 24]], P.black, 0.55, 0.25); D.poly([[10, 15], [22, 15], [25, 20], [7, 20]], P.black, 0.4, 0.2); D.poly([[11, 12], [21, 12], [21, 15], [11, 15]], P.brass, 0.62); D.poly([[8, 23], [24, 23], [24, 27], [8, 27]], P.parch, 0.62, 0.15); D.line(10, 25, 21, 25, P.black, 0.25); D.feather(15, 14, 28, 1, 3.2, P.feather, 0.68, { bare: 0.25 }); D.put(6, 22, P.black[5]); },
  quill(D) { D.feather(5, 29, 27, 3, 5, P.feather, 0.66, { bare: 0.18, notch: 0.55 }); D.poly([[4, 30], [6, 26], [8, 28]], P.gold, 0.6, 0.1); for (const [x, y] of [[20, 24], [23, 21], [26, 25]]) D.glint(x, y, P.gold); },
  sundial(D) { D.ell(16, 22, 13, 6, P.stone, 0.62, { spec: false, k: 0.35 }); D.ring(16, 22, 13, 6, 1.4, P.stone, 0.45); for (let a = 0; a < 7; a++) { const t = Math.PI * (0.95 + a * 0.18); D.dot(16 + Math.cos(t) * 10, 22 + Math.sin(t) * 4.3, P.stone, 0.15); } D.poly([[15, 22], [15, 6], [23, 22]], P.brass, 0.6, 0.25); D.line(16, 22, 8, 26, P.stone, 0.08, 2); },
  whetstone(D) { D.poly([[3, 22], [21, 12], [28, 15], [10, 26]], P.stone, 0.55, 0.22, (x, y) => ((x + y * 2) % 5 === 0 ? -0.1 : 0)); D.poly([[6, 9], [24, 3], [26, 5], [8, 11]], P.silver, 0.72, 0.2); D.poly([[3, 12], [6, 9], [8, 11], [5, 14]], P.leather, 0.5); for (const [x, y] of [[25, 9], [28, 11], [22, 8]]) D.glint(x, y, P.amber); },
  amber(D) { D.line(2, 16, 30, 16, P.parch, 0.45); D.ell(16, 16, 10, 11, P.amber, 0.55, { k: 0.4 }); D.poly([[13, 15], [19, 12], [20, 18], [14, 20]], P.amber, 0.25, 0.05); D.line(12, 14, 9, 11, P.amber, 0.1); D.line(20, 14, 23, 11, P.amber, 0.1); D.dot(15, 16, P.black, 0.4); D.dot(17, 17, P.black, 0.4); D.put(11, 9, P.amber[5]); D.put(12, 9, P.amber[5]); },
  compass(D) { D.ell(16, 17, 12, 12, P.brass, 0.62, { k: 0.4, spec: false }); D.ring(16, 17, 12, 12, 2, P.brass, 0.45); D.ell(16, 17, 9, 9, P.parch, 0.68, { k: 0.15, spec: false }); D.poly([[16, 8], [18, 17], [16, 26], [14, 17]], P.silver, 0.6, 0.15); D.poly([[16, 8], [18, 17], [14, 17]], P.red, 0.6, 0.15); D.dot(16, 17, P.brass, 0.9); D.poly([[14, 2], [18, 2], [18, 5], [14, 5]], P.brass, 0.7); },
  basket(D) { D.apple(10, 11, 5.5, P.red); D.apple(21, 10, 5.5, P.red, false); D.apple(16, 13, 5, P.red); D.poly([[3, 15], [29, 15], [26, 29], [6, 29]], P.wood, 0.55, 0.2, (x, y) => ((y % 3 === 0) ? -0.18 : (Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? 0.08 : -0.05)); D.ring(16, 15, 11, 10, 1.6, P.wood, 0.65, { from: Math.PI, to: Math.PI * 2 }); },
  tinder(D) { D.poly([[4, 18], [24, 18], [24, 28], [4, 28]], P.wood, 0.55, 0.22); D.poly([[4, 15], [24, 15], [27, 18], [7, 18]], P.wood, 0.75, 0.12); D.poly([[13, 21], [16, 21], [16, 25], [13, 25]], P.brass, 0.65); D.ring(23, 8, 6, 4, 1.6, P.iron, 0.65, { from: 0, to: Math.PI * 1.6 }); D.poly([[8, 13], [12, 4], [15, 12]], P.ember, 0.75, 0.2); D.poly([[10, 13], [12, 8], [13, 13]], P.ember, 0.95, 0.05); D.glint(18, 5, P.ember); D.glint(5, 7, P.ember); },
  sling(D) { D.line(4, 4, 13, 21, P.leather, 0.6); D.line(28, 5, 19, 21, P.leather, 0.6); D.poly([[11, 20], [21, 20], [23, 25], [16, 29], [9, 25]], P.leather, 0.5, 0.2); D.ell(16, 20, 4, 3.2, P.stone, 0.6, { k: 0.5 }); D.ell(4, 4, 2.2, 2.2, P.leather, 0.6, { spec: false }); D.ring(28, 5, 2.4, 2.4, 1, P.leather, 0.6); },
  tuning_fork(D) { D.poly([[9, 3], [12, 3], [12, 17], [20, 17], [20, 3], [23, 3], [23, 19], [18, 22], [14, 22], [9, 19]], P.silver, 0.62, 0.22); D.poly([[14, 22], [18, 22], [18, 29], [14, 29]], P.silver, 0.5, 0.2); D.ell(16, 29, 2.4, 1.6, P.silver, 0.6, { spec: false }); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) D.line(16 + s * (10 + k * 2), 5 + k, 16 + s * (10 + k * 2), 9 + k, P.blue, 0.75); },
  slate(D) { D.poly([[3, 5], [29, 5], [29, 27], [3, 27]], P.wood, 0.6, 0.22); D.poly([[6, 8], [26, 8], [26, 24], [6, 24]], P.black, 0.32, 0.08); for (const [x0, y0, x1, y1] of [[8, 11, 12, 11], [14, 10, 14, 14], [8, 16, 11, 19], [11, 16, 8, 19], [15, 18, 22, 18], [17, 13, 21, 13], [9, 21, 24, 21]]) D.line(x0, y0, x1, y1, P.marble, 0.75); D.poly([[22, 27], [28, 25], [29, 27], [23, 29]], P.marble, 0.8, 0.1); },
  pebbles(D) { D.poly([[7, 13], [24, 13], [27, 22], [22, 29], [9, 29], [4, 22]], P.leather, 0.55, 0.22, (x, y) => (((x * 3 + y) % 7) === 0 ? -0.12 : 0)); D.poly([[10, 9], [21, 9], [23, 13], [8, 13]], P.leather, 0.72); D.line(8, 13, 24, 13, P.parch, 0.55); D.line(23, 12, 28, 6, P.parch, 0.55); for (const [x, y, r] of [[25, 26, 2.6], [29, 22, 2], [20, 27, 2.2]]) D.ell(x, y, r, r * 0.8, P.stone, 0.6, { k: 0.6 }); },
  paper_crane(D) { D.poly([[3, 18], [16, 13], [12, 22]], P.parch, 0.85, 0.08); D.poly([[16, 13], [29, 9], [20, 22], [12, 22]], P.parch, 0.6, 0.1); D.poly([[14, 15], [20, 3], [21, 15]], P.parch, 0.95, 0.06); D.poly([[10, 21], [5, 10], [3, 9], [8, 21]], P.parch, 0.5, 0.06); D.poly([[22, 20], [27, 21], [29, 17]], P.parch, 0.45, 0.06); D.line(16, 13, 12, 22, P.parch, 0.2); D.line(2, 27, 30, 27, P.blue, 0.4); },
  obol(D) { D.coin(16, 16, 12, P.silver); D.poly([[8, 18], [24, 18], [21, 22], [11, 22]], P.silver, 0.3, 0.1); D.line(16, 17, 16, 8, P.silver, 0.25); D.poly([[16, 9], [21, 16], [16, 16]], P.silver, 0.85, 0.05); D.line(9, 23, 24, 23, P.silver, 0.2); },
  // ---- uncommon
  hourglass(D) { for (const y of [3, 27]) D.poly([[6, y], [26, y], [26, y + 3], [6, y + 3]], P.wood, 0.6, 0.22); D.poly([[9, 6], [23, 6], [17, 16], [23, 27], [9, 27], [15, 16]], P.glass, 0.72, 0.1); D.poly([[11, 8], [21, 8], [17, 13], [15, 13]], P.amber, 0.7, 0.12); D.poly([[12, 27], [16, 21], [20, 27]], P.amber, 0.6, 0.12); D.line(16, 14, 16, 22, P.amber, 0.8); for (const x of [7, 25]) D.line(x, 6, x, 27, P.wood, 0.45, 2); },
  spring_coil(D) { for (let i = 0; i < 6; i++) { const y = 5 + i * 4; D.line(8, y, 24, y + 2, P.brass, 0.72, 2); D.line(24, y + 2, 8, y + 4, P.brass, 0.35, 2); } D.poly([[6, 27], [26, 27], [26, 30], [6, 30]], P.iron, 0.55); D.poly([[6, 2], [26, 2], [26, 5], [6, 5]], P.iron, 0.6); },
  echo_shell(D) { D.poly([[4, 22], [10, 8], [20, 3], [28, 8], [26, 18], [18, 28], [9, 29]], P.pink, 0.6, 0.22); for (let i = 0; i < 4; i++) D.line(10 + i * 3, 10 + i, 20 - i, 26 - i * 2, P.pink, 0.35); D.poly([[18, 28], [24, 22], [29, 27], [24, 30]], P.pink, 0.8, 0.12); D.ring(19, 12, 5, 5, 1.4, P.pink, 0.85); for (const [x, y] of [[3, 5], [6, 3]]) D.glint(x, y, P.blue); },
  scrap_basket(D) { D.poly([[5, 11], [27, 11], [24, 29], [8, 29]], P.wood, 0.5, 0.2, (x, y) => ((x + y) % 4 === 0 ? -0.18 : (x - y + 64) % 4 === 0 ? 0.12 : 0)); D.ring(16, 11, 11, 3, 1.5, P.wood, 0.7); for (const [x, y, r] of [[11, 8, 4], [19, 6, 4.5], [24, 9, 3]]) D.poly([[x - r, y], [x - r * 0.4, y - r], [x + r * 0.5, y - r * 0.8], [x + r, y + 0.3], [x + r * 0.3, y + r * 0.7], [x - r * 0.6, y + r * 0.6]], P.parch, 0.75, 0.25, (a, b) => ((a * 3 + b * 5) % 7 === 0 ? -0.2 : 0)); },
  abacus(D) { D.poly([[3, 3], [29, 3], [29, 29], [3, 29]], P.wood, 0.55, 0.22); D.poly([[6, 6], [26, 6], [26, 26], [6, 26]], P.black, 0.2, 0.0); for (let r = 0; r < 4; r++) { const y = 9 + r * 5; D.line(6, y, 26, y, P.brass, 0.6); const n = [3, 5, 2, 4][r]; for (let i = 0; i < n; i++) { const x = r % 2 ? 8 + i * 3 : 24 - i * 3; D.ell(x, y, 1.6, 2, r % 2 ? P.red : P.wood, 0.62, { spec: false, k: 0.4 }); } } },
  laurel(D) { for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + s * (0.35 + i * 0.42); const x = 16 + Math.cos(a) * 11, y = 15 + Math.sin(a) * 11; const ang = a + s * Math.PI / 2; const lx = Math.cos(ang) * 4, ly = Math.sin(ang) * 4; D.poly([[x - lx * 0.2, y - ly * 0.2], [x + lx * 0.5 - ly * 0.5, y + ly * 0.5 + lx * 0.5], [x + lx, y + ly], [x + lx * 0.5 + ly * 0.4, y + ly * 0.5 - lx * 0.4]], P.green, 0.6 + (i % 2) * 0.12, 0.18); } } D.poly([[12, 26], [20, 26], [22, 30], [16, 28], [10, 30]], P.gold, 0.65, 0.2); },
  owl_feather(D) { D.feather(6, 30, 24, 3, 6.5, P.wood, 0.62, { bare: 0.12, barbs: 3 }); for (let i = 0; i < 5; i++) { const t = 0.3 + i * 0.13; const x = 6 + 18 * t, y = 30 - 27 * t; D.line(x - 4, y - 1, x + 4, y + 1, P.parch, 0.65); } D.put(23, 4, P.parch[5]); },
  bellows_ring(D) { D.ring(16, 19, 11, 8, 3, P.gold, 0.6); D.poly([[11, 6], [21, 6], [23, 12], [16, 15], [9, 12]], P.gold, 0.65, 0.2); D.gem(16, 10, 4, P.ember); D.poly([[14, 4], [16, -1], [18, 4]], P.ember, 0.8, 0.1); },
  frost_phial(D) { D.poly([[13, 3], [19, 3], [19, 9], [13, 9]], P.wood, 0.6); D.poly([[12, 9], [20, 9], [26, 18], [26, 27], [6, 27], [6, 18]], P.glass, 0.75, 0.12); D.poly([[7, 17], [25, 17], [25, 26], [7, 26]], P.ice, 0.6, 0.12); for (const [x, y] of [[11, 21], [20, 22]]) { D.line(x - 3, y, x + 3, y, P.ice, 0.95); D.line(x, y - 3, x, y + 3, P.ice, 0.95); D.line(x - 2, y - 2, x + 2, y + 2, P.ice, 0.85); D.line(x - 2, y + 2, x + 2, y - 2, P.ice, 0.85); } D.line(8, 11, 8, 15, P.glass, 0.95); },
  set_square(D) { D.poly([[4, 28], [4, 4], [28, 28]], P.wood, 0.62, 0.25); D.poly([[9, 23], [9, 14], [18, 23]], P.black, 0.25, 0.0); for (let i = 0; i < 8; i++) D.line(4, 6 + i * 3, i % 2 ? 6 : 7, 6 + i * 3, P.black, 0.3); for (let i = 0; i < 8; i++) D.line(6 + i * 3, 28, 6 + i * 3, i % 2 ? 26 : 25, P.black, 0.3); D.poly([[4, 26], [6, 26], [6, 28], [4, 28]], P.brass, 0.7); },
  gear(D) { const P0 = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; const r = i % 2 ? 9.6 : 13; P0.push([16 + Math.cos(a - 0.08) * r, 16 + Math.sin(a - 0.08) * r], [16 + Math.cos(a + 0.08) * r, 16 + Math.sin(a + 0.08) * r]); } D.poly(P0, P.bronze, 0.6, 0.22); D.ring(16, 16, 7, 7, 1.4, P.bronze, 0.35); D.ell(16, 16, 3, 3, P.black, 0.3, { spec: false }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; D.dot(16 + Math.cos(a) * 5, 16 + Math.sin(a) * 5, P.black, 0.35); } },
  thimble(D) { D.poly([[8, 27], [24, 27], [23, 9], [20, 4], [12, 4], [9, 9]], P.gold, 0.6, 0.25); for (let y = 8; y < 24; y += 3) for (let x = 11 + (y % 2) * 1.5; x < 22; x += 3) D.dot(x, y, P.gold, 0.3); D.poly([[7, 26], [25, 26], [25, 29], [7, 29]], P.gold, 0.8, 0.15); D.glint(26, 6, P.gold); },
  magpie(D) { D.feather(5, 30, 26, 2, 5.5, P.black, 0.5, { bare: 0.15 }); for (let i = 0; i < 3; i++) { const t = 0.5 + i * 0.12; const x = 5 + 21 * t, y = 30 - 28 * t; D.line(x - 3, y - 2, x + 2, y + 1, P.teal, 0.85); } D.poly([[7, 25], [11, 20], [13, 22], [9, 27]], P.feather, 0.8, 0.1); for (const [x, y] of [[25, 25], [28, 21]]) D.coin(x, y, 2.6, P.gold); },
  lodestar(D) { D.star(16, 16, 14, P.gold, 4, 0.3); D.star(16, 16, 9, P.silver, 4, 0.28); D.line(5, 27, 27, 5, P.silver, 0.75, 2); D.line(5, 27, 10, 22, P.red, 0.6, 2); D.ell(16, 16, 2, 2, P.gold, 0.8, { spec: false }); },
  spool(D) { D.poly([[7, 4], [25, 4], [25, 8], [7, 8]], P.wood, 0.65, 0.22); D.poly([[7, 23], [25, 23], [25, 27], [7, 27]], P.wood, 0.55, 0.22); D.poly([[9, 8], [23, 8], [23, 23], [9, 23]], P.red, 0.55, 0.15, (x, y) => (y % 2 ? -0.12 : 0.04)); D.line(22, 21, 26, 26, P.red, 0.6); D.line(26, 26, 22, 30, P.red, 0.6); D.line(22, 30, 30, 30, P.red, 0.5); },
  tyche(D) { const cube = (x, y, s, R) => { D.poly([[x, y], [x + s, y - s * 0.5], [x + s * 2, y], [x + s, y + s * 0.5]], R, 0.9, 0.06); D.poly([[x, y], [x + s, y + s * 0.5], [x + s, y + s * 1.6], [x, y + s * 1.1]], R, 0.6, 0.06); D.poly([[x + s, y + s * 0.5], [x + s * 2, y], [x + s * 2, y + s * 1.1], [x + s, y + s * 1.6]], R, 0.4, 0.06); }; cube(2, 16, 7, P.marble); cube(14, 8, 7, P.marble); for (const [x, y] of [[9, 16], [5, 21], [10, 25], [21, 8], [26, 14], [27, 18], [18, 13]]) D.put(x, y, P.black[1]); },
  horseshoe(D) { D.ring(16, 14, 11, 12, 4.4, P.iron, 0.6, { from: Math.PI * 0.82, to: Math.PI * 2.18 }); D.ring(16, 14, 11, 12, 4.4, P.iron, 0.6, { from: 0, to: Math.PI * 0.18 }); for (let i = 0; i < 6; i++) { const a = Math.PI * (0.95 + i * 0.22); D.dot(16 + Math.cos(a) * 9, 14 + Math.sin(a) * 10, P.black, 0.2); } D.poly([[3, 24], [8, 22], [11, 29], [5, 29]], P.iron, 0.55); D.poly([[21, 22], [27, 24], [27, 29], [22, 29]], P.iron, 0.55); D.poly([[24, 3], [31, 1], [30, 5], [26, 6]], P.feather, 0.8, 0.12); },
  nemesis(D) { D.coin(16, 16, 13, P.bronze); D.line(16, 7, 16, 23, P.bronze, 0.3); D.line(9, 10, 23, 10, P.bronze, 0.3); D.line(9, 10, 7, 16, P.bronze, 0.3); D.line(9, 10, 11, 16, P.bronze, 0.3); D.line(23, 10, 21, 14, P.bronze, 0.3); D.line(23, 10, 25, 14, P.bronze, 0.3); D.line(7, 16, 11, 16, P.bronze, 0.25); D.line(21, 14, 25, 14, P.bronze, 0.25); D.line(12, 23, 20, 23, P.bronze, 0.3); },
  lyre(D) { D.poly([[5, 3], [9, 3], [11, 20], [21, 20], [23, 3], [27, 3], [25, 24], [7, 24]], P.gold, 0.6, 0.22); D.poly([[6, 7], [26, 7], [26, 9], [6, 9]], P.wood, 0.55); D.poly([[8, 24], [24, 24], [22, 29], [10, 29]], P.wood, 0.6, 0.2); for (let i = 0; i < 5; i++) D.line(12 + i * 2, 9, 12 + i * 2, 24, P.parch, 0.8); },
  anvil(D) { D.poly([[3, 9], [26, 9], [29, 12], [20, 14], [19, 20], [24, 25], [24, 29], [7, 29], [7, 25], [12, 20], [11, 14], [6, 14], [3, 11]], P.iron, 0.6, 0.25); D.line(4, 9, 25, 9, P.iron, 0.9); for (const [x, y] of [[8, 4], [14, 2], [21, 5]]) D.glint(x, y, P.ember); },
  amphora(D) { D.poly([[12, 3], [20, 3], [19, 7], [24, 12], [24, 20], [19, 27], [16, 30], [13, 27], [8, 20], [8, 12], [13, 7]], P.clay, 0.58, 0.22); D.line(10, 15, 22, 15, P.black, 0.25, 2); D.ring(7, 10, 3, 4, 1.4, P.clay, 0.5, { from: Math.PI * 0.5, to: Math.PI * 1.6 }); D.ring(25, 10, 3, 4, 1.4, P.clay, 0.5, { from: -Math.PI * 0.6, to: Math.PI * 0.5 }); for (const [x, y] of [[22, 22], [23, 25], [25, 29]]) D.put(x, y, P.ice[4]); D.put(25, 28, P.ice[5]); },
  icarus_feather(D) { D.ell(26, 6, 4, 4, P.amber, 0.85, { spec: false }); D.feather(4, 29, 23, 6, 5.5, P.feather, 0.64, { bare: 0.15 }); for (const [x, y, l] of [[14, 18, 4], [18, 14, 3], [11, 22, 3]]) { D.line(x, y, x, y + l, P.amber, 0.65, 2); D.put(x, y + l + 1, P.amber[4]); } },
  lead_boots(D) { D.poly([[9, 3], [19, 3], [19, 18], [28, 21], [29, 28], [6, 28], [7, 18]], P.iron, 0.5, 0.25, (x, y) => (y > 24 ? -0.12 : 0)); D.poly([[8, 7], [20, 7], [20, 10], [8, 10]], P.iron, 0.75); D.poly([[5, 28], [30, 28], [30, 30], [5, 30]], P.black, 0.45); for (const x of [10, 15, 21]) D.dot(x, 25, P.iron, 0.9); },
  // ---- rare
  cerberus(D) { D.ring(16, 16, 12, 12, 4, P.leather, 0.55); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const x = 16 + Math.cos(a) * 12, y = 16 + Math.sin(a) * 12, tx = 16 + Math.cos(a) * 15.5, ty = 16 + Math.sin(a) * 15.5; const px = -Math.sin(a) * 1.8, py = Math.cos(a) * 1.8; D.poly([[x + px, y + py], [tx, ty], [x - px, y - py]], P.silver, 0.7, 0.1); } D.poly([[13, 26], [19, 26], [19, 30], [13, 30]], P.brass, 0.65); },
  achilles(D) { D.poly([[6, 4], [14, 4], [15, 20], [24, 23], [26, 28], [5, 28], [7, 20]], P.bronze, 0.58, 0.25); for (let y = 8; y < 18; y += 4) D.line(7, y, 14, y, P.bronze, 0.3); D.line(2, 30, 21, 17, P.wood, 0.55, 2); D.poly([[21, 13], [26, 15], [22, 19]], P.silver, 0.75, 0.1); D.poly([[2, 26], [5, 29], [1, 31]], P.feather, 0.7); D.put(18, 22, P.red[3]); D.put(19, 23, P.red[2]); },
  prism(D) { D.line(1, 20, 12, 17, P.feather, 0.95, 2); D.poly([[16, 4], [26, 25], [6, 25]], P.glass, 0.68, 0.18); D.poly([[16, 9], [22, 22], [16, 22]], P.glass, 0.9, 0.06); [P.red, P.amber, P.green, P.blue, P.purple].forEach((R, i) => D.line(21, 17 + i * 0.4, 31, 18 + i * 2.6, R, 0.7)); },
  philosopher(D) { D.poly([[16, 2], [26, 9], [26, 23], [16, 30], [6, 23], [6, 9]], P.red, 0.5, 0.25); D.poly([[16, 2], [26, 9], [16, 14], [6, 9]], P.red, 0.8, 0.1); D.poly([[6, 9], [16, 14], [16, 30], [6, 23]], P.red, 0.55, 0.08); D.line(16, 14, 16, 29, P.red, 0.3); D.glint(11, 7, P.gold); D.glint(23, 19, P.gold); },
  orrery(D) { D.ring(16, 16, 14, 6, 1.2, P.brass, 0.6); D.ring(16, 16, 9, 13, 1.2, P.brass, 0.5); D.ell(16, 16, 4, 4, P.amber, 0.75, { k: 0.4 }); for (const [x, y, r, R] of [[29, 15, 2, P.blue], [9, 4, 2, P.red], [5, 19, 1.6, P.silver], [21, 28, 2.2, P.teal]]) D.ell(x, y, r, r, R, 0.6, { k: 0.5 }); D.poly([[13, 29], [19, 29], [21, 31], [11, 31]], P.wood, 0.6); },
  ember_locket(D) { D.line(10, 1, 16, 7, P.gold, 0.6); D.line(22, 1, 16, 7, P.gold, 0.6); D.poly([[16, 6], [25, 12], [25, 22], [16, 29], [7, 22], [7, 12]], P.gold, 0.6, 0.25); D.poly([[16, 11], [21, 15], [21, 20], [16, 24], [11, 20], [11, 15]], P.black, 0.25, 0.05); D.poly([[13, 21], [16, 13], [19, 21]], P.ember, 0.8, 0.15); D.poly([[15, 21], [16, 17], [17, 21]], P.ember, 1.0, 0.0); },
  kronos(D) { D.poly([[7, 3], [25, 3], [25, 6], [7, 6]], P.iron, 0.55, 0.2); D.poly([[7, 26], [25, 26], [25, 29], [7, 29]], P.iron, 0.55, 0.2); D.poly([[10, 6], [22, 6], [17, 16], [22, 26], [10, 26], [15, 16]], P.glass, 0.6, 0.1); D.poly([[12, 8], [20, 8], [16, 14]], P.gold, 0.8, 0.1); D.poly([[12, 26], [16, 20], [20, 26]], P.gold, 0.7, 0.1); D.ring(23, 14, 6, 10, 1.8, P.silver, 0.7, { from: -Math.PI * 0.55, to: Math.PI * 0.25 }); D.line(27, 20, 29, 30, P.wood, 0.5, 2); },
  tongs(D) { D.line(3, 29, 18, 10, P.iron, 0.6, 2); D.line(9, 30, 20, 12, P.iron, 0.45, 2); D.ring(16, 14, 3, 3, 1.4, P.iron, 0.7); D.line(18, 10, 22, 4, P.iron, 0.6, 2); D.line(20, 12, 26, 8, P.iron, 0.45, 2); D.poly([[20, 3], [28, 2], [29, 9], [23, 10]], P.ember, 0.8, 0.2); D.poly([[23, 4], [26, 4], [27, 7], [24, 7]], P.ember, 1.0, 0.0); },
  lamp(D) { D.poly([[3, 20], [20, 16], [29, 18], [26, 24], [8, 25]], P.clay, 0.58, 0.22); D.poly([[10, 16], [18, 16], [17, 18], [11, 18]], P.clay, 0.3); D.poly([[12, 25], [20, 25], [21, 29], [11, 29]], P.clay, 0.5); D.ring(4, 21, 3, 3, 1.2, P.clay, 0.5); D.poly([[25, 17], [27, 6], [30, 17]], P.ember, 0.78, 0.2); D.poly([[26, 17], [27, 11], [29, 17]], P.amber, 1.0, 0.0); },
  midas_glove(D) { D.poly([[8, 29], [8, 16], [5, 9], [7, 8], [10, 14], [10, 4], [13, 4], [14, 13], [15, 2], [18, 2], [18, 13], [20, 4], [23, 4], [22, 15], [25, 9], [27, 10], [24, 22], [22, 29]], P.gold, 0.62, 0.22); D.poly([[8, 26], [22, 26], [22, 29], [8, 29]], P.gold, 0.35); for (const [x, y] of [[5, 4], [27, 4], [26, 25]]) D.glint(x, y, P.gold); },
  hubris_mask(D) { D.poly([[6, 6], [26, 6], [27, 16], [23, 26], [16, 30], [9, 26], [5, 16]], P.gold, 0.62, 0.25); D.poly([[9, 13], [14, 12], [14, 15], [9, 16]], P.black, 0.15, 0.0); D.poly([[18, 12], [23, 13], [23, 16], [18, 15]], P.black, 0.15, 0.0); D.poly([[12, 22], [20, 22], [18, 24], [14, 24]], P.black, 0.2, 0.0); D.line(16, 14, 16, 20, P.gold, 0.4); D.line(4, 4, 9, 7, P.green, 0.7); D.line(28, 4, 23, 7, P.green, 0.7); D.line(18, 6, 21, 11, P.gold, 0.25); },
  sisyphus(D) { D.poly([[1, 30], [31, 12], [31, 30]], P.stone, 0.4, 0.15, (x, y) => ((x + y * 3) % 6 === 0 ? -0.1 : 0)); D.ell(14, 15, 9, 8.5, P.stone, 0.6, { k: 0.6 }); for (const [x, y] of [[11, 12], [17, 17], [13, 19]]) D.dot(x, y, P.stone, 0.3); D.poly([[24, 4], [29, 4], [29, 9]], P.gold, 0.7, 0.1); D.line(29, 4, 22, 11, P.gold, 0.6); },
  // ---- legendary
  statues(D) { for (const [x, h] of [[3, 18], [12, 24], [21, 16]]) { const top = 29 - h; D.poly([[x, 26], [x + 8, 26], [x + 8, 30], [x, 30]], P.marble, 0.45, 0.15); D.poly([[x + 2, top + 6], [x + 6, top + 6], [x + 7, 26], [x + 1, 26]], P.marble, 0.66, 0.2); D.ell(x + 4, top + 3, 2.6, 3, P.marble, 0.7, { k: 0.5 }); } },
  pandora(D) { D.poly([[9, 8], [23, 8], [27, 15], [26, 24], [20, 30], [12, 30], [6, 24], [5, 15]], P.clay, 0.55, 0.22); D.line(7, 17, 25, 17, P.gold, 0.7); D.line(7, 21, 25, 21, P.black, 0.3); D.poly([[9, 4], [21, 2], [22, 5], [10, 7]], P.clay, 0.7, 0.2); for (const [x, y] of [[11, 0], [17, 0], [24, 1]]) D.glint(x, y + 2, P.purple); D.line(13, 6, 11, 1, P.purple, 0.5); D.line(19, 6, 22, 0, P.purple, 0.45); },
  golden_ratio(D) { D.poly([[2, 6], [30, 6], [30, 26], [2, 26]], P.black, 0.3, 0.05); const L = [[2, 6, 20, 26], [20, 6, 30, 16], [22, 16, 30, 26], [20, 20, 23, 26], [20, 16, 23, 20]]; for (const [a, b, c, d] of L) { D.line(a, b, c, b, P.gold, 0.55); D.line(c, b, c, d, P.gold, 0.55); D.line(c, d, a, d, P.gold, 0.55); D.line(a, d, a, b, P.gold, 0.55); } D.ring(20, 26, 18, 20, 1.6, P.gold, 0.85, { from: Math.PI, to: Math.PI * 1.5 }); D.ring(20, 16, 10, 10, 1.6, P.gold, 0.85, { from: Math.PI * 1.5, to: Math.PI * 2 }); D.ring(22, 16, 8, 8, 1.4, P.gold, 0.85, { from: 0, to: Math.PI * 0.5 }); },
  discord_apple(D) { D.apple(16, 17, 12, P.gold); D.line(6, 19, 26, 17, P.amber, 0.25); for (let x = 8; x < 25; x += 3) D.put(x, 18 - (x - 8) * 0.1, P.gold[5]); D.line(19, 9, 15, 15, P.black, 0.2); D.line(15, 15, 18, 20, P.black, 0.2); },
  principia(D) { D.poly([[4, 6], [26, 3], [28, 25], [6, 29]], P.leather, 0.5, 0.22); D.poly([[26, 3], [29, 5], [30, 27], [28, 25]], P.parch, 0.8, 0.1); D.poly([[6, 29], [28, 25], [30, 27], [8, 31]], P.parch, 0.65, 0.1); D.ring(16, 16, 7, 7, 1.4, P.gold, 0.75); D.apple(16, 16, 4, P.gold, false); for (const [x0, y0, x1, y1] of [[7, 8, 25, 5], [8, 26, 26, 23]]) D.line(x0, y0, x1, y1, P.gold, 0.7); },
};
const iconCache = new Map();
/** the charm's emblem: a 32 x 32 hand-pixelled canvas (outlined in ink); an unknown id gets the golden apple */
export function charmIcon(id) {
  let c = iconCache.get(id); if (c) return c; const D = new Ico(32); const f = ICONS[id] || ICONS[{ magpie_feather: 'magpie' }[id]] || ((d) => d.apple(16, 16, 11, P.gold));
  try { f(D); } catch (e) { console.warn('charm icon', id, e); } D.outline(); c = D.canvas(); iconCache.set(id, c); return c;
}
ICONS.magpie_feather = ICONS.magpie; // (the data's id)

// ================================================================ the trinket: a faceted medallion, enamel, emblem
const RARE_METAL = { common: P.bronze, uncommon: P.silver, rare: P.gold, legendary: P.gold };
const SIDE_OF = { common: 'brass', uncommon: 'iron', rare: 'brass', legendary: 'brass' };
/** the enamel by what the charm does (chips blue, +mult red, x mult wine, retriggers verdigris, gold amber, actives violet) */
export function charmTone(id) { const C = CHARMS[id]; const t = C?.tags || []; if (C?.active) return 'active'; if (t.includes('xmult')) return 'xmult'; if (t.includes('retrigger')) return 'retrigger'; if (t.includes('gold')) return 'gold'; if (t.includes('chips')) return 'chips'; if (C?.split) return 'xmult'; return 'mult'; }
const ENAMEL = { chips: P.blue, mult: P.red, xmult: P.wine, retrigger: P.teal, gold: P.amber, active: P.purple };
export const TONE_INK = { chips: '#2a5ad0', mult: '#c0281e', xmult: '#a01438', retrigger: '#227a62', gold: '#a06a10', active: '#6a3aa0' };
const TOK = { common: [1.5, 1.5], uncommon: [1.42, 1.66], rare: [1.5, 1.62], legendary: [1.72, 1.72] };
function tokenPts(r) {
  const [w, h] = TOK[r]; const W = w / 2, H = h / 2;
  if (r === 'uncommon') return [[-W, H], [W, H], [W, H * 0.12], [W * 0.78, -H * 0.5], [0, -H], [-W * 0.78, -H * 0.5], [-W, H * 0.12]];
  if (r === 'rare') return [[-W * 0.52, H], [W * 0.52, H], [W, H * 0.3], [W, -H * 0.3], [W * 0.52, -H], [-W * 0.52, -H], [-W, -H * 0.3], [-W, H * 0.3]];
  if (r === 'legendary') { const pts = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + Math.PI / 16; const rr = i % 2 ? 0.8 : 1; pts.push([Math.cos(a) * W * rr, Math.sin(a) * H * rr]); } return pts; }
  const k = Math.min(w, h) * 0.29; return [[-W + k, -H], [W - k, -H], [W, -H + k], [W, H - k], [W - k, H], [-W + k, H], [-W, H - k], [-W, -H + k]];
}
const geoCache = new Map();
function tokenGeo(r) {
  let g = geoCache.get(r); if (g) return g; const [w, h] = TOK[r]; const sh = new THREE.Shape(tokenPts(r).map(([x, y]) => new THREE.Vector2(x, y)));
  const d = 0.16, b = 0.04; const ex = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 1, steps: 1 }); ex.translate(0, 0, -d / 2 + b);
  g = splitFront(ex, w, h); geoCache.set(r, g); return g;
}
// point in polygon / distance to its edge (texture space)
const inPoly = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
function edgeInfo(pts, x, y) { let best = 1e9, nx = 0, ny = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, ay] = pts[j], [bx, by] = pts[i]; const vx = bx - ax, vy = by - ay; const L2 = vx * vx + vy * vy || 1; const t = clamp(((x - ax) * vx + (y - ay) * vy) / L2, 0, 1); const qx = ax + vx * t, qy = ay + vy * t; const d = Math.hypot(x - qx, y - qy); if (d < best) { best = d; const L = Math.sqrt(L2); nx = vy / L; ny = -vx / L; } } return { d: best, nx, ny }; }
const faceCache = new Map();
/** the medallion's face (48 px): a bevelled metal rim with punched dots, the enamel field, the emblem with its shadow */
export function charmFace(id) { return tokenFace(id); }
function tokenFace(id) {
  let c = faceCache.get(id); if (c) return c; const C = CHARMS[id] || {}; const r = C.rarity || 'common'; const [w, h] = TOK[r]; const N = 48; const pts = tokenPts(r); const M = RARE_METAL[r]; const E = ENAMEL[charmTone(id)];
  const D = new Ico(N); const ppu = N / Math.max(w, h); const ox = (N - w * ppu) / 2, oy = (N - h * ppu) / 2; const cw = (pts.reduce((s, p) => s + p[0] * p[1], 0) > 0) ? 1 : -1; void cw;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5 - ox) / ppu - w / 2, v = h / 2 - (y + 0.5 - oy) / ppu; if (!inPoly(pts, u, v)) continue; const e = edgeInfo(pts, u, v); const dpx = e.d * ppu;
    // the outward normal (toward the nearest edge) decides lit / shaded: up-left lit (texture y is down)
    const lit = clamp(-e.nx * 0.55 + e.ny * 0.75, -1, 1) * (inPoly(pts, u + e.nx * 0.01, v + e.ny * 0.01) ? -1 : 1);
    if (dpx < 4.2) { let t = 0.55 + lit * 0.3; if (dpx < 1) t += 0.08; if (dpx > 3.2) t = 0.22 - lit * 0.15; if (dpx > 1.4 && dpx < 2.4 && ((x * 7 + y * 5) % 9 === 0)) t -= 0.3; D.t(x, y, M, t); continue; }
    const g = (y / N) * 0.22; const sheen = Math.abs((x - y) - N * 0.1) < 3 ? 0.12 : 0; const guil = ((x + y * 2) % 6 === 0) ? -0.05 : 0; D.t(x, y, E, 0.5 - g + sheen + guil + (dpx < 5.6 ? -0.12 : 0), 0.6);
  }
  if (r === 'legendary' || r === 'rare') for (let i = 0; i < pts.length; i += r === 'legendary' ? 2 : 1) { const [u, v] = pts[i]; const k = 0.8; const X = Math.round(ox + (u * k + w / 2) * ppu), Y = Math.round(oy + (h / 2 - v * k) * ppu); D.put(X, Y, M[5]); D.put(X + 1, Y, M[3]); D.put(X, Y + 1, M[2]); }
  // the emblem, with its shadow on the enamel
  const ic = charmIcon(id); const id2 = ic.getContext('2d').getImageData(0, 0, 32, 32).data; const x0 = Math.round((N - 32) / 2), y0 = Math.round((N - 32) / 2) + (r === 'uncommon' ? 2 : 0);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { if (id2[(y * 32 + x) * 4 + 3] < 128) continue; const X = x0 + x + 1, Y = y0 + y + 1; if (D.has(X, Y)) { const i = (Y * N + X) * 4; for (let k = 0; k < 3; k++) D.d[i + k] = D.d[i + k] * 0.55; } }
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const i = (y * 32 + x) * 4; if (id2[i + 3] < 128) continue; D.put(x0 + x, y0 + y, [id2[i], id2[i + 1], id2[i + 2]]); }
  c = D.canvas(); faceCache.set(id, c); return c;
}
// the lock: two iron chains crossed over the trinket, a red wax seal where they meet
let LOCK_TEX = null;
function lockTex() {
  if (LOCK_TEX) return LOCK_TEX; const D = new Ico(40);
  const chain = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0); const ux = (x1 - x0) / L, uy = (y1 - y0) / L; for (let s = 0; s < L; s += 4.2) { const cx = x0 + ux * s, cy = y0 + uy * s; const k = Math.round(s / 4.2) % 2; if (k) D.ring(cx, cy, 2.6, 1.3, 1, P.iron, 0.55); else D.ring(cx, cy, 1.5, 2.6, 1, P.iron, 0.7); } };
  chain(2, 2, 38, 38); chain(38, 2, 2, 38);
  for (let y = -7; y <= 8; y++) for (let x = -7; x <= 7; x++) { const a = Math.atan2(y, x); const rr = 6.2 + Math.sin(a * 5) * 0.9 + (y > 3 && Math.abs(x + 2) < 1.3 ? 3 : 0); if (Math.hypot(x, y) <= rr) D.t(20 + x, 20 + y, P.red, 0.5 + (-x - y) / 18); }
  D.ring(20, 20, 4, 4, 1, P.red, 0.25); D.star(20, 20, 3, P.red, 4, 0.4); D.outline();
  LOCK_TEX = pxTex(D.canvas()); return LOCK_TEX;
}
const RING_GEO = new THREE.TorusGeometry(0.15, 0.045, 4, 8);
let RING_MAT = null; const ringMat = () => (RING_MAT ||= new THREE.MeshLambertMaterial({ color: 0xc89a48, emissive: 0x3a2408, flatShading: true }));
export class CharmToken {
  constructor(id) {
    this.id = id; const C = CHARMS[id] || {}; this.r = C.rarity || 'common'; const [w, h] = TOK[this.r]; this.w = w; this.h = h;
    this.group = new THREE.Group(); this.swing = new THREE.Group(); this.group.add(this.swing); this.body = new THREE.Group(); this.swing.add(this.body);
    this.tex = pxTex(tokenFace(id)); this.faceM = new THREE.MeshLambertMaterial({ map: this.tex, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: 0.16, toneMapped: false });
    this.mesh = new THREE.Mesh(tokenGeo(this.r), [this.faceM, sideMat(SIDE_OF[this.r])]); this.mesh.castShadow = true; this.mesh.position.y = -0.3 - h / 2; inkHull(this.mesh, 0.03); this.body.add(this.mesh);
    const ring = new THREE.Mesh(RING_GEO, ringMat()); ring.position.y = -0.16; ring.rotation.y = Math.PI / 2; this.body.add(ring); inkHull(ring, 0.02);
    this.lock = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: lockTex(), transparent: true, alphaTest: 0.5, toneMapped: false })); this.lock.position.set(0, this.mesh.position.y, 0.16); this.lock.visible = false; this.body.add(this.lock);
    this.hitM = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h + 0.6, 0.6), new THREE.MeshBasicMaterial({ visible: false })); this.hitM.position.y = this.mesh.position.y + 0.1; this.hitM.userData.token = this; this.body.add(this.hitM);
    this.rz = new Spring(0, 6.5, 0.16); this.pop = new Spring(1, 15, 0.38); this.bob = new Spring(0, 12, 0.3); this.hv = new Spring(0, 14, 0.6); this.lk = new Spring(0, 16, 0.45);
    this.flash = 0; this.hover = false; this.locked = false; this.state = null; this.t = Math.random() * 9; this.dim = 0;
  }
  /** fired: it jolts on its ring, rings like a bell and flashes (k: 1 normal, 2 for a x mult) */
  fire(k = 1) { this.rz.kick((Math.random() < 0.5 ? -1 : 1) * (5 + k * 3)); this.pop.kick(6 + k * 4); this.bob.kick(-3 - k); this.flash = 1; }
  /** a locked charm tries to fire: the chains rattle */
  rattle() { this.rz.kick((Math.random() < 0.5 ? -1 : 1) * 3); this.lk.kick(5); }
  setLocked(on) { if (on === this.locked) return; this.locked = on; this.lock.visible = true; if (on) { this.lk.set(0); this.lk.kick(9); this.rz.kick(4); } }
  /** an ACTIVE charm: 'ready' (a gilded wax USE tab), 'used' (an iron SPENT tab), 'off' (not your turn), null (passive) */
  setActive(st) {
    if (st === this.state) return; this.state = st;
    if (!st) { if (this.tab) { this.tab.dispose(); this.tab = null; } return; }
    const used = st === 'used'; if (!this.tab || this.tab.kind !== (used ? 'iron' : 'wax')) { this.tab?.dispose(); this.tab = new Tag({ w: 1.2, h: 0.46, kind: used ? 'iron' : 'wax', depth: 0.08, shape: 'notch' }); this.tab.group.position.set(0, this.mesh.position.y - this.h / 2 - 0.36, 0.1); this.body.add(this.tab.group); this.tab.enter(0.05); }
    this.tab.paint(null, (T) => T.letter(used ? 'SPENT' : 'USE', 0, -0.01, 0.24, { style: 'gilded', color: used ? '#b8b0a0' : st === 'off' ? '#c8a860' : '#ffd970' }));
  }
  update(dt, ptr) {
    this.t += dt; for (const s of [this.rz, this.pop, this.bob, this.hv, this.lk]) s.update(dt); this.hv.target = this.hover ? 1 : 0; this.flash = Math.max(0, this.flash - dt * 3.5);
    this.swing.rotation.z = this.rz.value * 0.09 + Math.sin(this.t * 1.3) * 0.015; this.swing.position.y = this.bob.value * 0.05;
    let tilt = 0; if (this.hover && ptr) { this.group.getWorldPosition(_w); tilt = clamp((ptr.x - _w.x) * 0.12, -0.35, 0.35); }
    this.body.rotation.y += (tilt - this.body.rotation.y) * Math.min(1, dt * 10); this.body.position.z = this.hv.value * 0.5; this.body.scale.setScalar(Math.max(0.2, this.pop.value) * (1 + this.hv.value * 0.1));
    const ready = this.state === 'ready'; const used = this.state === 'used';
    this.faceM.emissiveIntensity = 0.16 + this.flash * 0.6 + this.hv.value * 0.08 + (ready ? 0.1 + Math.sin(this.t * 3.2) * 0.07 : 0);
    const dk = this.locked || used ? 0.55 : 1; this.faceM.color.setRGB(dk, dk, dk * (used ? 0.95 : 1));
    if (this.lock.visible) { const s = this.locked ? 1 + this.lk.value * 0.04 : Math.max(0, this.lock.scale.x - dt * 5); this.lock.scale.setScalar(Math.max(0.001, s)); if (!this.locked && s <= 0.01) this.lock.visible = false; this.lock.rotation.z = this.lk.value * 0.03; }
    this.tab?.update(dt); if (this.tab) this.tab.pivot.rotation.z += Math.sin(this.t * 2) * 0.02;
  }
  dispose() { this.tab?.dispose(); this.tex.dispose(); this.faceM.dispose(); this.lock.geometry.dispose(); this.lock.material.dispose(); this.hitM.geometry.dispose(); this.group.parent?.remove(this.group); }
}
const _w = new THREE.Vector3();

// ================================================================ the rail: turned brass over a dagged velvet valance
const SP = 1.95; // slot pitch (units)
const VELVET = ['#120a0e', '#26121a', '#3a1c24', '#4e2830', '#66373c', '#82504e']; // deep wine velvet, low saturation: the scene breathes past it
function valanceTex(n, A, B) { // a SHORT valance under the rail: deep wine velvet with a crushed-pile sheen, a gold galloon along the top, small
  // scalloped dags (three to a hook) edged in gold thread, a fine knotted fringe below them, a small gold-thread arch round each empty hook
  const S = new Surf(A, B); const pitch = A / (n + 0.36), x0 = (A - pitch * n) / 2, sc = pitch / 3; const FR = 4; // fringe length (px)
  const edge = (x) => { const f = ((x - x0) / sc) % 1, k = Math.sqrt(Math.max(0, 1 - ((f + 1) % 1 - 0.5) ** 2 * 4)); return B - FR - 4 + Math.round(k * 3); }; // the scallop's lower edge (y)
  const inside = (x, y) => x >= 1 && x < A - 1 && y < (x < x0 || x >= A - x0 ? B - FR - 4 : edge(x));
  cloth(S, 0, 0, A, B, { ramp: VELVET, base: 2, border: 0, seed: 5, mask: inside });
  for (let y = 0; y < B; y++) for (let x = 0; x < A; x++) if (inside(x, y)) { if ((x * 3 + y * 5) % 23 === 0) S.shift(x, y, 1); if (y > 6 && Math.sin(x * 0.21 + y * 0.05) > 0.92) S.shift(x, y, 1); } // the pile catching light in soft folds
  S.bevel(inside, { lit: 0, dark: -1 }); for (let y = 0; y < B; y++) for (let x = 0; x < A; x++) if (inside(x, y) && y < 6) S.shift(x, y, -1); // the rail's shadow on the velvet
  for (let x = 1; x < A - 1; x++) for (let y = 1; y < 4; y++) S.set(x, y, RAMP.gold, y === 1 ? 4 : y === 2 ? ((x % 4) < 2 ? 5 : 3) : 2); // the galloon
  for (let x = 1; x < A - 1; x++) { let y = B - 1; while (y > 0 && !inside(x, y)) y--; S.set(x, y, RAMP.gold, (x % 3) ? 3 : 4); // gold thread round each scallop
    if (x % 2 === 0) for (let k = 1; k <= FR; k++) S.set(x, y + k, RAMP.thread, k === FR ? 2 : (x % 4 === 0 ? 3 : 4)); } // the fringe: fine knotted threads
  for (let i = 0; i < n; i++) { const cx = x0 + pitch * (i + 0.5), cy = 10; for (let a = Math.PI * 0.05; a < Math.PI * 0.95; a += 0.16) { const x = Math.round(cx + Math.cos(a) * 6), y = Math.round(cy + Math.sin(a) * 5); if (inside(x, y)) S.set(x, y, RAMP.thread, 3); } } // a small arch under each hook
  return pxTex(S.toCanvas());
}
const ROD_M = () => new THREE.MeshLambertMaterial({ color: 0xd2a452, emissive: 0x2a1806, flatShading: true });
export class CharmRail {
  /** opts: { list() -> [{ id, uid }], slots() -> n, locked(i), active(i) -> 'ready'|'used'|'off'|null, onUse(i), onMove(from, to), canMove() } */
  constructor(S, opts) {
    this.S = S; this.E = S.engine; this.o = opts; this.root = new THREE.Group(); this.root.name = 'charm-rail'; this.E.ui.scene.add(this.root);
    this.tokens = []; this.says = []; this.n = -1; this.tip = new ScrapTip({ maxW: 11 }); this.drag = null; this.hoverT = null; this.enter = new Spring(1, 9, 0.5); this.enter.set(1); this.enter.target = 0;
    this.build(); this.handler = this.input(); this.S.input.push(this.handler); this.E.add(this);
  }
  build() {
    const n = Math.max(1, this.o.slots()); if (n === this.n) return; this.n = n; const L = n * SP + 0.9;
    if (this.frame) { this.root.remove(this.frame); this.frame.traverse((o) => { if (o.isMesh && o.userData.own) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); }
    const f = (this.frame = new THREE.Group()); this.root.add(f); this.L = L;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, L, 8, 1), ROD_M()); rod.rotation.z = Math.PI / 2; rod.userData.own = true; f.add(rod); inkHull(rod, 0.025);
    for (const s of [-1, 1]) { const fin = new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.16, 0.04], [0.2, 0.14], [0.12, 0.24], [0.16, 0.34], [0.001, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)), 8), ROD_M()); fin.rotation.z = -s * Math.PI / 2; fin.position.x = s * L / 2; fin.userData.own = true; f.add(fin); inkHull(fin, 0.02);
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.2, 0.16), new THREE.MeshLambertMaterial({ color: 0x6a3c1e, flatShading: true })); br.position.set(s * (L / 2 - 0.55), 0.6, -0.1); br.userData.own = true; f.add(br); inkHull(br, 0.02); }
    for (let i = 0; i < n; i++) { const hk = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 3, 6, Math.PI * 1.3), ROD_M()); hk.position.set(this.slotX(i), -0.1, 0.06); hk.rotation.z = Math.PI * 0.85; hk.userData.own = true; f.add(hk); }
    const A = Math.round((L - 0.2) * 16), B = 24; const vel = new THREE.Mesh(new THREE.PlaneGeometry(A / 16, B / 16), new THREE.MeshLambertMaterial({ map: valanceTex(n, A, B), transparent: true, alphaTest: 0.5, emissive: 0xffffff, emissiveIntensity: 0.06 })); vel.material.emissiveMap = vel.material.map; vel.position.set(0, -B / 32 + 0.15, -0.3); vel.receiveShadow = true; vel.userData.own = true; f.add(vel);
    this.layout();
  }
  slotX(i) { return (i - (this.n - 1) / 2) * SP; }
  get k() { return Math.min(1, this.E.uiW / 17) * COARSE_K; }
  layout() { const z = 1.6, k = this.k; this.z = z; this.y0 = this.E.uiH - 0.42 * k; uiPos(this.root, 0, this.y0 + this.enter.value * 4, z); this.root.scale.setScalar(k * (40 - z) / 40); }
  onResize() { this.layout(); }
  /** the rail follows the run's charms (a new one is hung on its hook, a sold one is taken off) */
  sync() {
    this.build(); const L = this.o.list(); const keep = new Map(this.tokens.map((t) => [t.uid, t])); const next = [];
    L.forEach((c, i) => { let t = keep.get(c.uid); if (!t || t.id !== c.id) { t = new CharmToken(c.id); t.uid = c.uid; this.root.add(t.group); t.group.position.set(this.slotX(i), 3, 0.1); t.pop.set(0.3); t.pop.target = 1; t.pop.kick(10); } else keep.delete(c.uid); next.push(t); });
    for (const t of keep.values()) t.dispose(); this.tokens = next; this.refresh();
  }
  refresh() { this.tokens.forEach((t, i) => { t.slot = i; t.setLocked(!!this.o.locked(i)); t.setActive(this.o.active(i)); }); }
  /** UI-plane position of a slot's trinket (numbers fly from it) */
  slotUI(i) { const t = this.tokens[i]; const v = new THREE.Vector3(); if (t) t.mesh.getWorldPosition(v); else this.root.localToWorld(v.set(this.slotX(i), -1.1, 0)); const k = 40 / (40 - v.z); return { x: v.x * k, y: v.y * k }; }
  fire(i, k = 1) { const t = this.tokens[i]; if (!t) return; t.fire(k); audio.play('bell_ding', { vol: 0.32, rate: 1.25 + Math.min(0.6, i * 0.08), variance: 0, minGap: 0 }); }
  rattle(i) { const t = this.tokens[i]; if (!t) return; t.rattle(); audio.play('metal_clang', { vol: 0.22, rate: 1.7 }); }
  /** a charm did something off the strike (gold, block, a card): it rings and a parchment slip under it says what */
  say(i, text) {
    const t = this.tokens[i]; if (!t || !text) return; this.fire(i, 1); const T = new Tag({ w: clamp(String(text).length * 0.15 + 0.6, 2.2, 5.4), h: 0.5, kind: 'scrap', depth: 0.03, seed: i * 13 + 5 });
    T.paint(null, (q) => q.letter(text, 0, -0.01, 0.22, { style: 'inked', color: '#2a160c', maxW: T.w - 0.25 })); T.group.position.set(t.group.position.x, -3.05 - (this.says.length % 2) * 0.55, 0.5); this.root.add(T.group); T.enter(0); this.says.push({ T, t: 1.9 });
  }
  /** a charm was used (ACTIVE): it swings hard and its tab turns to iron */
  used(i) { const t = this.tokens[i]; if (!t) return; t.fire(2); audio.play('bell_ding', { vol: 0.45, rate: 0.9, variance: 0 }); audio.play('magic_shimmer', { vol: 0.4 }); this.refresh(); }
  // ---------------------------------------------------------------- input: hover / long-press reads, tap uses, drag reorders
  pick() { const r = new THREE.Raycaster(); r.setFromCamera(this.S.input.ndc, this.E.ui.camera); const h = r.intersectObjects(this.tokens.map((t) => t.hitM), false)[0]; return h?.object.userData.token || null; }
  showTip(t) {
    if (!t) { this.tip.hide(); return; } const C = CHARMS[t.id]; if (!C) return; const RN = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' }[C.rarity] || '';
    const L = [[[C.name, '#5e120e']], [[`${RN} charm${C.active ? ' · ACTIVE' : ''}`, '#6a4a2a']], [[C.text, '#1c120a']]];
    if (t.locked) L.push([['LOCKED this turn', '#9a1a14']]); else if (C.active) L.push([[t.state === 'used' ? 'Spent for this fight' : COARSE ? 'Tap it to use (once a fight)' : 'Click it to use (once a fight)', t.state === 'used' ? '#6a5a4a' : '#4a2a7a']]);
    const p = this.slotUI(t.slot); const panels = [L]; if (C.flavor) panels.push([[[C.flavor, '#6a4a2e']]]); if (this.o.canMove?.() && this.tokens.length > 1) panels.push([[['Drag along the rail: charms fire left to right', '#3a2a1a']]]);
    this.tip.show(null, p.x, p.y - 3.3 * this.k, 10, { maxW: 11, panels });
  }
  input() {
    const R = this;
    return {
      move() { if (R.drag) return; const t = R.pick(); if (t !== R.hoverT) { if (R.hoverT) R.hoverT.hover = false; R.hoverT = t; if (t) { t.hover = true; audio.play('glass_clink', { vol: 0.18, rate: 1.6, minGap: 60 }); } R.showTip(t); } },
      longpress() { const t = R.pick(); if (!t) return; if (R.hoverT && R.hoverT !== t) R.hoverT.hover = false; R.hoverT = t; t.hover = true; R.showTip(t); return true; },
      dragstart() { const t = R.pick(); if (!t) return; if (!R.o.canMove?.() || R.tokens.length < 2) { t.rattle(); return true; } R.drag = { t, from: t.slot }; t.hover = true; R.tip.hide(); audio.play('card_pick', { vol: 0.5 }); return true; },
      drag() { if (R.drag) return true; },
      dragend() { const d = R.drag; if (!d) return; R.drag = null; d.t.hover = false; const to = R.dropIndex(); if (to !== d.from) { audio.play('metal_clang', { vol: 0.25, rate: 1.4 }); R.o.onMove?.(d.from, to); } else audio.play('card_place', { vol: 0.4 }); d.t.fire(0.5); return true; },
      dragcancel() { if (R.drag) { R.drag.t.hover = false; R.drag = null; } },
      click(e) { const t = R.pick(); if (!t) return; if (e?.long) return true; const C = CHARMS[t.id]; if (C?.active && !t.locked && R.o.active(t.slot) === 'ready') { R.o.onUse?.(t.slot); return true; } t.rattle(); if (COARSE || !C?.active) R.showTip(t); else audio.play('ui_error', { vol: 0.4 }); return true; },
    };
  }
  /** where a dragged trinket would land */
  dropIndex() { const p = this.pointerLocal(); return clamp(Math.round(p.x / SP + (this.n - 1) / 2), 0, this.tokens.length - 1); }
  pointerLocal() { const cam = this.E.ui.camera; const v = new THREE.Vector3(this.S.input.ndc.x, this.S.input.ndc.y, 0.5).unproject(cam).sub(cam.position).normalize(); const t = (this.z - cam.position.z) / v.z; const w = cam.position.clone().addScaledVector(v, t); return this.root.worldToLocal(w); }
  update(dt) {
    this.enter.update(dt); if (Math.abs(this.enter.value) > 0.001 || this._lk !== this.k) { this._lk = this.k; this.layout(); }
    const ptr = this.S.ui?.pointerPlane?.(2); const d = this.drag; const to = d ? this.dropIndex() : -1;
    this.tokens.forEach((t, i) => {
      let x = this.slotX(i), y = 0, z = 0.1; if (d) { if (t === d.t) { const p = this.pointerLocal(); x = clamp(p.x, this.slotX(0) - 0.4, this.slotX(this.tokens.length - 1) + 0.4); y = 0.15; z = 0.6; } else { let j = i; if (i > d.from) j--; if (j >= to) j++; x = this.slotX(j); } }
      const g = t.group.position; const vx = (x - g.x); g.x += vx * Math.min(1, dt * (t === d?.t ? 22 : 10)); g.y += (y - g.y) * Math.min(1, dt * 10); g.z += (z - g.z) * Math.min(1, dt * 10); if (Math.abs(vx) > 0.02) t.rz.vel -= vx * dt * 30; t.update(dt, ptr);
    });
    this.tip.update(dt);
    this.says = this.says.filter((q) => { q.t -= dt; q.T.update(dt); if (q.t <= 0 && q.T.on) q.T.leave(); if (q.t < -0.6) { q.T.dispose(); return false; } return true; });
  }
  hide(on = true) { this.root.visible = !on; if (on) this.tip.hide(); }
  dispose() { this.E.remove(this); this.S.input.remove(this.handler); this.tip.dispose(); for (const q of this.says) q.T.dispose(); this.says = []; for (const t of this.tokens) t.dispose(); this.tokens = []; this.root.parent?.remove(this.root); }
}

// ================================================================ the boss's rule: an engraved iron plaque
const PIECE = { phalanx: 'pawn', knight: 'knight', bishop: 'bishop', rook: 'rook', gate: 'rook', queen: 'queen', king: 'king' };
const PIECES = {
  pawn(D) { D.ell(16, 8, 4.5, 4.5, P.black, 0.6); D.poly([[12, 13], [20, 13], [21, 16], [11, 16]], P.black, 0.55); D.poly([[13, 16], [19, 16], [22, 25], [10, 25]], P.black, 0.5); D.poly([[7, 25], [25, 25], [26, 29], [6, 29]], P.black, 0.6); },
  knight(D) { D.poly([[10, 29], [10, 22], [13, 16], [8, 17], [6, 13], [12, 6], [16, 3], [22, 6], [25, 14], [23, 22], [24, 29]], P.black, 0.58, 0.22); D.put(15, 9, P.gold[4]); D.line(16, 4, 21, 10, P.black, 0.85); D.poly([[6, 27], [26, 27], [27, 30], [5, 30]], P.black, 0.65); },
  bishop(D) { D.poly([[16, 2], [21, 9], [20, 15], [12, 15], [11, 9]], P.black, 0.58, 0.22); D.line(15, 6, 18, 10, P.gold, 0.5); D.poly([[12, 15], [20, 15], [22, 25], [10, 25]], P.black, 0.5); D.poly([[7, 25], [25, 25], [26, 29], [6, 29]], P.black, 0.62); D.dot(16, 1, P.black, 0.8); },
  rook(D) { D.poly([[8, 3], [11, 3], [11, 6], [14, 6], [14, 3], [18, 3], [18, 6], [21, 6], [21, 3], [24, 3], [24, 10], [8, 10]], P.black, 0.62, 0.2); D.poly([[10, 10], [22, 10], [22, 25], [10, 25]], P.black, 0.5); D.poly([[7, 25], [25, 25], [26, 29], [6, 29]], P.black, 0.62); },
  queen(D) { D.poly([[7, 4], [11, 11], [13, 3], [16, 11], [19, 3], [21, 11], [25, 4], [23, 15], [9, 15]], P.black, 0.6, 0.2); for (const x of [7, 13, 19, 25]) D.put(x, 3, P.gold[5]); D.poly([[10, 15], [22, 15], [23, 25], [9, 25]], P.black, 0.5); D.poly([[6, 25], [26, 25], [27, 29], [5, 29]], P.black, 0.62); },
  king(D) { D.line(16, 1, 16, 7, P.gold, 0.8, 2); D.line(13, 3, 19, 3, P.gold, 0.8, 2); D.poly([[10, 8], [22, 8], [21, 15], [11, 15]], P.black, 0.6, 0.2); D.poly([[11, 15], [21, 15], [23, 25], [9, 25]], P.black, 0.5); D.poly([[6, 25], [26, 25], [27, 29], [5, 29]], P.black, 0.62); },
};
let pieceCache = {};
function pieceIcon(p) { if (pieceCache[p]) return pieceCache[p]; const D = new Ico(32); (PIECES[p] || PIECES.pawn)(D); D.outline(); return (pieceCache[p] = D.canvas()); }
const SHORT = { phalanx: 'Fewer than 3 cards: x0.5 mult', rook: 'First strike each turn: x0.5 mult', gate: 'Same hand twice running: x0.5 mult', king: 'Every hand scores at level 1', knight: 'Every 3rd card is face-down', bishop: 'One kind scores 0 each turn', queen: 'One charm is locked each turn' };
const LINK = new THREE.TorusGeometry(0.1, 0.032, 4, 8);
/** an iron chain of alternating links, hanging up from its foot (0, 0) for len */
function linkChain(len, mat) { const g = new THREE.Group(); const n = Math.max(1, Math.ceil(len / 0.24)); for (let i = 0; i < n; i++) { const l = new THREE.Mesh(LINK, mat); l.scale.set(1, 1.55, 1); l.position.set(0, i * 0.24 + 0.12, 0); l.rotation.y = i % 2 ? Math.PI / 2 : 0; g.add(l); } return g; }
const wrapWords = (text, n) => { const lines = ['']; for (const w of String(text).split(' ')) { const t = (lines.at(-1) + ' ' + w).trim(); if (t.length > n && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = t; } return lines; };
export class RulePlaque {
  /** rule: { id, name, text }; S (optional): the scene, for the hover tip on the resting plaque */
  constructor(rule, S = null) {
    const E = eng(); this.E = E; this.S = S; this.rule = rule; this.note = ''; this.root = new THREE.Group(); this.root.name = 'rule-plaque'; E.ui.scene.add(this.root);
    this.T = new Tag({ w: 7.4, h: 2.15, kind: 'iron', depth: 0.18, shape: 'tag' }); this.root.add(this.T.group);
    this.chainMat = new THREE.MeshLambertMaterial({ color: 0x4a4c56, emissive: 0x0c0c10, flatShading: true }); this.chains = []; this.chainLen = 0;
    this.mode = 'enter'; this.t = 0; this.y = new Spring(14, 10, 0.32); this.s = new Spring(1.5, 7, 0.7); this.x = new Spring(0, 7, 0.75); this.layout(); this.paint(); E.add(this);
    this.tip = S ? new ScrapTip({ maxW: 11 }) : null; if (S) { const R = this; this.handler = { move() { const on = R.mode === 'rest' && R.root.visible && R.pick(); if (on === R._hov) return; R._hov = on; R.T.hover = on; if (on) { const p = R.rest; R.tip.show(null, p.x - 1, p.y - 3.4 * R.k, 10, { maxW: 11, panels: [[[[R.rule.name, '#5e120e']], [[R.rule.text, '#1c120a']], ...(R.note ? [[[R.note, '#8a1a14']]] : [])]] }); } else R.tip.hide(); }, longpress() { if (R.mode === 'rest' && R.pick()) { R._hov = false; this.move(); return true; } } }; S.input.push(this.handler); }
    audio.play('whoosh_heavy', { vol: 0.35, rate: 0.8 });
  }
  pick() { const r = new THREE.Raycaster(); r.setFromCamera(this.S.input.ndc, this.E.ui.camera); return r.intersectObject(this.T.mesh, false).length > 0; }
  /** the full plaque (as it drops in) or, at rest in the corner, the compact one: the rule's name and what it does now */
  paint() {
    const R = this.rule; const full = this.mode !== 'rest'; const pc = pieceIcon(PIECE[R.id] || 'pawn'); const pd = pc.getContext('2d').getImageData(0, 0, 32, 32).data;
    const lines = full ? wrapWords(R.text, 36).slice(0, 3) : []; const note = this.note || (full ? '' : SHORT[R.id] || ''); const rows = lines.length + (note ? 1 : 0);
    const w = full ? 7.4 : 6.2, h = full ? Math.max(2.15, 1.25 + rows * 0.4) : 1.62; this.T.resize(w, h); this.w = w; this.h = h;
    const m = this.mid || { y: 0, s: 1.2 }, len = full ? (this.E.uiH + 1 - (m.y + (h / 2) * m.s)) / m.s : this.restChain || 0.6; // dropping in: chains from above the screen; at rest: hooked under the floor plate
    if (Math.abs(len - this.chainLen) > 0.05) { for (const [c] of this.chains) this.T.pivot.remove(c); this.chains = [-1, 1].map((s) => { const c = linkChain(len, this.chainMat); this.T.pivot.add(c); return [c, s]; }); this.chainLen = len; }
    for (const [c, s] of this.chains) c.position.set(s * w * 0.35, h / 2 - 0.06, -0.05);
    const em = full ? 1 : 0.75; // the piece emblem (scaled into the compact plaque)
    this.T.paint((S) => { const A = S.w, B = S.h; for (const o of [2, 4]) { for (let x = o; x < A - o; x++) { S.set(x, o, RAMP.gold, o === 2 ? 4 : 2); S.set(x, B - 1 - o, RAMP.gold, o === 2 ? 2 : 1); } for (let y = o; y < B - o; y++) { S.set(o, y, RAMP.gold, o === 2 ? 3 : 2); S.set(A - 1 - o, y, RAMP.gold, 1); } }
      for (const [x, y] of [[6, 6], [A - 9, 6], [6, B - 9], [A - 9, B - 9]]) rivet(S, x, y, RAMP.gold);
      const sz = Math.round(32 * em), ox = full ? 8 : 6, oy = Math.round((B - sz) / 2); for (let y = 0; y < sz; y++) for (let x = 0; x < sz; x++) { const i = (((y / em) | 0) * 32 + ((x / em) | 0)) * 4; if (pd[i + 3] < 128) continue; const lum = (pd[i] + pd[i + 1] + pd[i + 2]) / 765; S.set(ox + x, oy + y, lum > 0.5 ? RAMP.gold : RAMP.iron, lum > 0.5 ? 4 : Math.round(lum * 9)); } },
    (T) => {
      if (!full) { const tx = 0.55; T.letter(R.name, tx, 0.3, 0.34, { style: 'gilded', color: '#f2c860', maxW: 4.6 }); if (note) T.letter(note, tx, -0.32, 0.27, { style: 'gilded', color: this.note ? '#ffb08a' : '#e8dcc4', maxW: 4.7 }); return; }
      const tx = 0.75; let y = h / 2 - 0.55; T.letter(R.name, tx, y, 0.42, { style: 'gilded', color: '#f2c860', maxW: 5.4 }); y -= 0.58;
      for (const l of lines) { T.letter(l, tx, y, 0.26, { style: 'gilded', color: '#e8dcc4', maxW: 5.6 }); y -= 0.4; }
      if (note) T.letter(note, tx, y, 0.26, { style: 'gilded', color: '#ff9a6a', maxW: 5.6 });
    });
  }
  /** a live line under the rule (the Bishop's kind this turn, the Queen's locked charm, the Knight's count) */
  setNote(text) { if ((text || '') === this.note) return; this.note = text || ''; this.paint(); this.T.hit(0.6); if (this.mode === 'rest') audio.play('stamp', { vol: 0.22, rate: 1.3 }); }
  get k() { return Math.min(1, this.E.uiW / 17) * COARSE_K; }
  layout() {
    const W = this.E.uiW, H = this.E.uiH, k = this.k; let top = H - 0.4, cx = W - 3.5 * k; const B = this.S?.hudB, N = B?.note; // it hangs under the brass floor / turn plate (placed top-right by the HUD, its size in UI units)
    if (N?.group?.parent && N.group.visible && N.h > 0) { const hk = B.k || 1; top = H - 0.4 * hk - N.h; cx = W - 0.4 * hk - N.w / 2; }
    const hw = 3.1 * k, gap = 0.45 * k; this.rest = { x: Math.min(W - 0.25 - hw, Math.max(-W + hw, cx)), y: top - gap - 0.81 * k, s: k }; this.mid = { x: 0, y: H * 0.02, s: 1.2 * k };
    const rc = gap / k + 0.12; if (Math.abs(rc - (this.restChain || 0)) > 0.05) { this.restChain = rc; if (this.mode === 'rest') this.paint(); }
  }
  onResize() { this.layout(); }
  update(dt) {
    this.t += dt; if (this.mode === 'rest' && (this._lt = (this._lt || 0) - dt) <= 0) { this._lt = 0.5; this.layout(); } // (the floor plate's text changes each turn)
    const m = this.mode === 'enter' ? this.mid : this.rest; this.y.target = 0; this.x.target = m.x; this.s.target = m.s; for (const s of [this.y, this.s, this.x]) s.update(dt);
    if (this.mode === 'enter') { if (!this._land && this.y.value < 0.4) { this._land = true; audio.play('metal_clang', { vol: 0.4, rate: 0.7 }); audio.play('stamp', { vol: 0.35, rate: 0.8 }); this.E.shake?.(0.12); this.T.hit(1.2); } if (this.t > 3.2) this.settle(); }
    const yb = m.y + this.y.value; const z = 2.2; uiPos(this.root, this.x.value, yb, z); this.root.scale.setScalar(this.s.value * (40 - z) / 40); this.T.update(dt); this.T.pivot.rotation.z = Math.sin(this.t * 0.9) * 0.012 + this.T.rz.value * 0.12;
  }
  /** to the corner: it swings up on its chains and turns into the compact plaque */
  settle() { if (this.mode !== 'enter') return; this.mode = 'rest'; this.y.vel = 6; this.paint(); this.T.hit(0.8); audio.play('whoosh_soft', { vol: 0.3 }); }
  dispose() { this.E.remove(this); if (this.handler) this.S.input.remove(this.handler); this.tip?.dispose(); this.T.dispose(); this.root.parent?.remove(this.root); }
}
