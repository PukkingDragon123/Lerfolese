// Pixel-art leaf-spray cards for the 3D trees and bushes (64x64, alpha cut-out): twigs radiating from the centre
// carrying faceted leaves (lit half / shaded half, bright tips), back leaves a tone darker, front leaves casting a 1px
// shadow, a tinted dark outline on the shadow side; fruit, blossoms and berries are hand-placed stamps.
import { Buf, PR } from './plants.js';
import { GR } from './ramps.js';
import { mulberry32 } from '../../core/util.js';

const LR = {
  olive: ['#141c20', '#26382e', '#3e5a40', '#64805a', '#94aa7c', '#ccd8aa'], oak: ['#0a1a14', '#163a1e', '#26602a', '#40862e', '#70b03c', '#b8dc64'],
  laurel: ['#08161a', '#123020', '#1e5028', '#30722e', '#58983a', '#9cc65a'], apple: ['#0a1a16', '#16381e', '#245c26', '#3c8630', '#68ae40', '#b0d866'],
  pine: ['#0a1820', '#14302a', '#204c32', '#346e3a', '#5a944a', '#9cc06a'], fir: ['#081420', '#10282a', '#1a4232', '#2a6040', '#48844e', '#80aa66'],
  cypress: ['#0a141a', '#142820', '#203e28', '#305a30', '#4e7c3c', '#86a85a'], myrtle: ['#0a1814', '#14341e', '#22522a', '#367632', '#5e9e40', '#a0c868'],
  broom: ['#101c10', '#22381a', '#3a5a22', '#5a822a', '#86ac38', '#c4d870'],
  // the Himmapan (Act II): glossy fig greens, the bodhi's fresh heart leaves, frangipani, bamboo, the sugar palm's fans
  ficus: ['#06141a', '#0e2c22', '#18482a', '#246432', '#3a8438', '#74b04e'], bodhi: ['#0a1a14', '#163a1e', '#245a24', '#3a7c2a', '#62a236', '#acd45e'],
  frangi: ['#0a1812', '#14341c', '#225424', '#36742a', '#5c9a34', '#a2c85a'], bamboo: ['#101c10', '#20381a', '#345a20', '#4e7c26', '#76a032', '#bcd462'],
  palm: ['#0c1a18', '#16322a', '#244e34', '#386c3c', '#5a8c46', '#94b462'],
};
const TWIG = GR.walnut;
export const LEAF_KINDS = {
  olive: { R: LR.olive, len: [7, 10], w: 1.1, n: 230 }, oak: { R: LR.oak, len: [7, 10], w: 2.6, n: 130, lobed: true }, laurel: { R: LR.laurel, len: [8, 11], w: 1.6, n: 170 },
  apple: { R: LR.apple, len: [6, 9], w: 2.2, n: 150, fruit: GR.apple, fruitN: 5 }, golden: { R: LR.apple, len: [6, 9], w: 2.2, n: 140, fruit: GR.gold, fruitN: 4 },
  pine: { R: LR.pine, needle: true, n: 40 }, fir: { R: LR.fir, fish: true, n: 8 }, cypress: { R: LR.cypress, scale: true, n: 10 },
  bush: { R: LR.apple, len: [5, 7], w: 2, n: 200 }, oleander: { R: LR.laurel, len: [7, 10], w: 1.3, n: 160, bloom: PR.pink, bloomN: 10 },
  broom: { R: LR.broom, needle: true, n: 30, small: true, pea: GR.gold, bloomN: 40 }, myrtle: { R: LR.myrtle, len: [4, 6], w: 1.6, n: 240, bloom: PR.white, bloomN: 12 },
  vine: { R: GR.leaf, len: [7, 9], w: 2.8, n: 100, lobed: true, grapes: true },
  ficus: { R: LR.ficus, len: [7, 10], w: 2.6, n: 150 }, bodhi: { R: LR.bodhi, len: [9, 12], w: 3.4, n: 95, drip: true },
  frangi: { R: LR.frangi, len: [12, 17], w: 2.4, n: 34, rosette: true, frangi: true }, bamboo: { R: LR.bamboo, len: [11, 15], w: 1.3, n: 70, droop: true },
  palm: { R: LR.palm, fan: true },
};
const FRANGI = { rows: ['..4..', '.454.', '45y54', '.454.', '..4..'], ax: 2, ay: 2 };
const APPLE = { rows: ['..s..', '.433.', '45432', '34321', '.221.'], ax: 2, ay: 2 };
const BLOOM = { rows: ['.4.', '5y3', '.3.'], ax: 1, ay: 1 };
const PEA = { rows: ['54', '42'], ax: 0, ay: 0 };

export function leafCard(kind = 'oak') {
  const L = LEAF_KINDS[kind] || LEAF_KINDS.oak; const R = L.R; const S = new Buf(64, 64); const r = mulberry32(kind.length * 977 + kind.charCodeAt(0)); const c = 32;
  const lit = (x, y) => ((x - c) * -0.6 + (y - c) * -0.75 > 2 ? 0 : (x - c) * -0.6 + (y - c) * -0.75 < -9 ? -1 : r() < 0.5 ? 0 : -1); // the spray's own light side
  const twig = (a, len) => { const ex = c + Math.cos(a) * len, ey = c + Math.sin(a) * len; S.el(() => S.stroke(S.curve([c, c], [c + Math.cos(a + 0.25) * len * 0.5, c + Math.sin(a + 0.25) * len * 0.5], [ex, ey]), TWIG, 2, 1, (u) => (u < 0.4 ? 2 : 3), 0.35)); return [ex, ey]; };
  if (L.needle) { // fascicles: fans of 1px needles on short twigs
    const fans = []; for (let i = 0; i < L.n; i++) { const a = r() * Math.PI * 2, d = 2 + Math.pow(r(), 0.85) * 22; fans.push([c + Math.cos(a) * d, c + Math.sin(a) * d, a]); }
    fans.sort((p, q) => p[1] - q[1]); for (let i = 0; i < 6; i++) twig((i / 6) * Math.PI * 2 + 0.3, 20);
    for (const [x, y, a] of fans) S.el(() => { const sh = lit(x, y); const nn = L.small ? 8 : 13; for (let k = 0; k < nn; k++) { const b = a + (k / (nn - 1) - 0.5) * 2.6; const ln = (L.small ? 6 : 8) + r() * 4; for (let q = 1; q <= ln; q++) S.px(x + Math.cos(b) * q, y + Math.sin(b) * q, R, (q === Math.floor(ln) ? 5 : k % 3 ? 3 : 4) + sh); } });
    if (L.pea) for (let i = 0; i < L.bloomN; i++) { const [x, y, a] = fans[i % fans.length]; S.el(() => S.stamp(PEA, x + Math.cos(a) * (3 + r() * 4), y + Math.sin(a) * (3 + r() * 4), L.pea)); }
  } else if (L.fish) { // fir: flat sprays, a 1px rachis with needles both sides
    const sprig = (x, y, a, len, depth) => { const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; S.el(() => { const sh = lit(ex, ey); const n = Math.ceil(len); for (let i = 0; i <= n; i++) { const px = x + (ex - x) * (i / n), py = y + (ey - y) * (i / n); S.px(px, py, R, 1 + sh); if (i % 2 === 0 && i > 1) for (const sd of [-1, 1]) { const b = a + sd * 1.1; const nl = 3 * (1 - (i / n) * 0.5); for (let q = 1; q <= nl; q++) S.px(px + Math.cos(b) * q, py + Math.sin(b) * q, R, (sd < 0 ? 4 : 2) + sh + (q >= nl - 0.5 ? 1 : 0)); } } });
      if (depth > 0) for (let k = 0; k < 2; k++) { const t = 0.35 + k * 0.3; sprig(x + (ex - x) * t, y + (ey - y) * t, a + (k % 2 ? 0.75 : -0.75), len * 0.45, depth - 1); } };
    for (let i = 0; i < L.n; i++) sprig(c, c, (i / L.n) * Math.PI * 2 + r() * 0.4, 24 + r() * 4, 1);
  } else if (L.scale) { // cypress: dense scale-leaf fronds branching fractally, drawn as 2px clustered strokes
    const frond = (x, y, a, len, w, depth) => { const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; S.el(() => S.stroke(S.curve([x, y], [(x + ex) / 2 + Math.cos(a + 1.5) * 1.2, (y + ey) / 2 + Math.sin(a + 1.5) * 1.2], [ex, ey]), R, w, 1, (u, sd) => (u > 0.8 ? 4 : 3) + (sd > 0 ? -1 : 0) + lit(ex, ey), 0.9));
      if (depth <= 0) return; for (let k = 1; k <= 3; k++) { const t = k / 4; frond(x + (ex - x) * t, y + (ey - y) * t, a + (k % 2 ? 0.8 : -0.8), len * 0.45, Math.max(1, w - 1), depth - 1); } };
    for (let i = 0; i < L.n; i++) frond(c, c, (i / L.n) * Math.PI * 2 + r() * 0.5, 20 + r() * 6, 3, 2);
  } else if (L.fan) { // the sugar palm's fan: pleated segments radiating from the petiole's hastula, split ragged tips
    const ox = c, oy = 54; const nSeg = 23;
    S.el(() => S.stroke(S.curve([c, 63], [c, 60], [ox, oy]), TWIG, 2, 2, () => 2));
    for (let i = 0; i < nSeg; i++) { const a = -Math.PI * 0.95 + (i / (nSeg - 1)) * Math.PI * 0.9 - 0.08; const len = 30 + Math.sin((i / (nSeg - 1)) * Math.PI) * 18 + (r() - 0.5) * 4; const tipx = ox + Math.cos(a) * len, tipy = oy + Math.sin(a) * len * 0.95;
      S.el(() => { const n = Math.ceil(len); for (let k = 2; k <= n; k++) { const u = k / n; const x = ox + (tipx - ox) * u, y = oy + (tipy - oy) * u; const w = u < 0.85 ? 1.6 : 0.8; for (let q = -1; q <= 1; q++) { if (Math.abs(q) > w) continue; const sd = i % 2 ? -q : q; S.px(x - Math.sin(a) * q, y + Math.cos(a) * q, R, (u > 0.9 ? 4 : sd > 0 ? 4 : sd < 0 ? 2 : 3) - (u < 0.25 ? 1 : 0)); } } if (r() < 0.5) S.px(tipx + Math.cos(a + 0.3) * 2, tipy + Math.sin(a + 0.3) * 2, R, 3); }); }
  } else if (L.rosette) { // frangipani: long leathery leaves fanned from a few branch tips, blossom clusters in their hearts
    const hubs = [[c - 9, c + 6], [c + 8, c + 3], [c, c - 8]];
    for (const [hx, hy] of hubs) { const lv = []; for (let i = 0; i < L.n / hubs.length; i++) { const a = r() * Math.PI * 2; const ln = L.len[0] + r() * (L.len[1] - L.len[0]); lv.push([a, ln]); }
      lv.sort((p, q) => Math.sin(q[0]) - Math.sin(p[0]));
      for (const [a, ln] of lv) S.el(() => S.leaf(hx, hy, hx + Math.cos(a) * ln, hy + Math.sin(a) * ln * 0.8, L.w, R, lit(hx + Math.cos(a) * ln, hy + Math.sin(a) * ln)));
      for (let k = 0; k < 4; k++) S.el(() => S.stamp(FRANGI, hx + (r() - 0.5) * 9, hy + (r() - 0.5) * 7 - 2, PR.white, { y: [GR.amber, 4] })); }
  } else { // broadleaves along twigs, alternating sides, back to front
    const twigs = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + r() * 0.6; twigs.push([a, 22 + r() * 6]); }
    for (const [a, len] of twigs) twig(a, len);
    const lv = []; for (let i = 0; i < L.n; i++) { const [a, len] = twigs[i % twigs.length]; const t = 0.15 + Math.sqrt(r()) * 0.85; const aa = a + (r() - 0.5) * 0.9; const x = c + Math.cos(aa) * len * t + (r() - 0.5) * 3, y = c + Math.sin(aa) * len * t + (r() - 0.5) * 3; const la = a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.7); lv.push([x, y, la, L.len[0] + r() * (L.len[1] - L.len[0])]); }
    lv.sort((p, q) => (p[0] + p[1]) - (q[0] + q[1])).reverse(); // bottom-right leaves first: the lit top-left ones land on top
    for (const [x, y, a0, ln] of lv) S.el(() => { const sh = lit(x, y); const a = L.droop ? a0 * 0.4 + Math.PI * 0.3 : a0; const bx = x + Math.cos(a) * ln, by = y + Math.sin(a) * ln; S.leaf(x, y, bx, by, L.w, R, sh); if (L.drip) { S.px(bx + Math.cos(a) * 1.5, by + Math.sin(a) * 1.5, R, 3 + sh); S.px(bx + Math.cos(a) * 2.5, by + Math.sin(a) * 2.5, R, 2 + sh); } if (L.lobed) for (const u of [0.35, 0.65]) for (const sd of [-1, 1]) { const px = x + (bx - x) * u, py = y + (by - y) * u; const nx = -Math.sin(a) * sd, ny = Math.cos(a) * sd; S.px(px + nx * (L.w + 0.8), py + ny * (L.w + 0.8), R, (sd < 0 ? 4 : 2) + sh); } });
  }
  if (L.fruit) for (let i = 0; i < L.fruitN; i++) { const a = r() * 6.28, d = 6 + r() * 16; S.el(() => S.stamp(APPLE, c + Math.cos(a) * d, c + Math.sin(a) * d, L.fruit, { s: [TWIG, 1] })); }
  if (L.grapes) for (let i = 0; i < 3; i++) { const a = r() * 6.28, d = 8 + r() * 12; const x0 = c + Math.cos(a) * d, y0 = c + Math.sin(a) * d; S.el(() => { for (const [dx, dy] of [[0, 0], [2, 0], [1, 2], [-1, 2], [3, 2], [0, 4], [2, 4], [1, 6]]) { S.px(x0 + dx, y0 + dy, GR.purple, 4); S.px(x0 + dx + 1, y0 + dy, GR.purple, 2); S.px(x0 + dx, y0 + dy + 1, GR.purple, 2); S.px(x0 + dx + 1, y0 + dy + 1, GR.purple, 1); } }); }
  if (L.bloom) for (let i = 0; i < L.bloomN; i++) { const a = r() * 6.28, d = 5 + r() * 20; S.el(() => S.stamp(BLOOM, c + Math.cos(a) * d, c + Math.sin(a) * d, L.bloom, { y: [GR.amber, 4] })); }
  S.outline(); return S.canvas();
}

// ---------------------------------------------------------------- single hand-pixelled leaves (the loading apple's leaf,
// the sprout's seed leaves and first true leaves): petiole at the left middle, tip at the right. Serrated edge, a pale
// midrib, paired secondary veins as grooves with a lit lip, lit upper half / shaded lower half, 1px rim light on the lit
// edge, speckle, a tinted outline; `stage` 0 fresh, 1 yellowing (blotches), 2 dry (brown, nibbled holes, dark curl).
const LEAF1 = {
  fresh: ['#0c1e0c', '#1a3a14', '#2a5c1e', '#3e7e28', '#5ea236', '#9ccc5a', '#d4ec98'],
  young: ['#10260e', '#225218', '#367a22', '#52a02e', '#78c040', '#b0e070', '#e2f6b0'],
  yellow: ['#241c08', '#4a3c10', '#76661a', '#a49226', '#cab83c', '#e8da72', '#fbf2b8'],
  dry: ['#180c06', '#34190c', '#562c14', '#7a4620', '#9e6634', '#c48e52', '#e6c08a'],
};
export function leafSprite(kind = 'apple', stage = 0, seed = 1) {
  const cot = kind === 'cotyledon'; const W = cot ? 30 : kind === 'young' ? 28 : 44, H = cot ? 16 : kind === 'young' ? 14 : 20;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); const r = mulberry32(seed * 31 + W);
  const base = cot || kind === 'young' ? LEAF1.young : LEAF1.fresh; const RR = stage >= 2 ? LEAF1.dry : base;
  const tone = new Int8Array(W * H).fill(-1); const ramp = new Array(W * H).fill(null); const cy = (H - 1) / 2; const x0 = cot ? 3 : 5, x1 = W - 2;
  const hw = (u) => cot ? Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.03)), 0.62) * (H * 0.44) : Math.pow(Math.sin(Math.PI * u), 0.85) * (1 - 0.28 * u) * (H * 0.46) * (u < 0.12 ? 0.6 + u * 3.3 : 1);
  const mid = (u) => cy + Math.sin(u * Math.PI) * (cot ? 0.3 : 1.1) - u * 0.6; // a slight curve, tip dipping
  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / (x1 - x0); let w = hw(u); if (!cot && u > 0.12 && u < 0.97 && ((x + Math.round(u * 2)) % 3 === 0)) w -= 1; // serrations
    const m = mid(u);
    for (let y = 0; y < H; y++) {
      const dy = y + 0.5 - m; if (Math.abs(dy) > w) continue; const up = dy < 0; const edge = w - Math.abs(dy); let t = up ? 4 : 3;
      if (edge < 1.1) t = up ? (u < 0.75 ? 5 : 4) : 2; // rim light on the upper (lit) edge, dark lower edge
      const vein = !cot && Math.abs(dy) > 0.9 && edge > 1.2 && (((x - x0) - Math.abs(dy) * 1.3 + 40) % 5) < 1; if (vein) t -= 1; else if (!cot && Math.abs(dy) > 0.9 && edge > 1.2 && (((x - x0) - Math.abs(dy) * 1.3 + 40) % 5) < 2) t += up ? 1 : 0;
      if (Math.abs(dy) < 0.6 && u < 0.92) t = up || cot ? 5 : 4; // midrib
      if (r() < 0.08) t += r() < 0.5 ? -1 : 1;
      let R = RR; if (stage === 1) { const bl = Math.sin(x * 0.7 + seed) * Math.cos(y * 0.9 + seed * 2) + r() * 0.6; if (bl > 0.55) R = LEAF1.yellow; if (bl > 1.15) { R = LEAF1.dry; t -= 1; } }
      if (stage >= 2) { if (edge < 1.6) t -= 1; if (r() < 0.035 && edge > 1.5) continue; if (Math.sin(x * 1.3 + y * 0.7 + seed) > 0.93) t -= 2; }
      const i = y * W + x; tone[i] = Math.max(1, Math.min(6, t)); ramp[i] = R;
    }
  }
  // petiole
  const pr = stage >= 2 ? LEAF1.dry : base; for (let x = 0; x < x0 + 1; x++) { const y = Math.round(cy + (x0 - x) * 0.18); const i = y * W + x; tone[i] = 3; ramp[i] = pr; if (x < x0 - 1) { const j = (y + 1) * W + x; if (y + 1 < H) { tone[j] = 1; ramp[j] = pr; } } }
  // tinted outline (shadow side darker)
  const out = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (tone[i] >= 0) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X; if (tone[j] >= 0) { out.push([i, ramp[j], dy < 0 || dx < 0 ? 0 : 1]); break; } } }
  for (let i = 0; i < W * H; i++) if (tone[i] >= 0) { g.fillStyle = ramp[i][tone[i]]; g.fillRect(i % W, (i / W) | 0, 1, 1); }
  for (const [i, R, k] of out) { g.fillStyle = R[k]; g.fillRect(i % W, (i / W) | 0, 1, 1); }
  return c;
}
