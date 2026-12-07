// THE CARD SPRITE PAINTER (user 2026-12-07: cards are NOT 3D models; they are FLAT 2D hand-made PIXEL ART, richly
// textured). Every card face and back is painted pixel by pixel on its own 120 x 168 art grid and shown crisp (nearest
// filtering, whole blocks); the lettering is set over it afterwards in high-resolution Alagard (gfx/cardart.js).
// Rarity is DRAWN, never modelled:
//  * common  = an aged PAPER SHEET: deckled edges with one torn side, a dog-eared corner, laid-paper chain lines,
//              fibres, foxing, a water tide-line, a fold crease, a printed double ink rule with ink bleed and dry-pen
//              dropouts, red-and-gold rosettes at its corners, an embossed plate mark round the picture.
//  * uncommon = a FOLIO PAGE in a drawn leather binding: pebbled, scuffed leather, blind tooling, a dotted gilt fillet,
//              a pasted title label, brass corner pieces (bevelled, riveted, a fleck of verdigris), a strap clasp, a
//              silk ribbon marker, and margin script that writes itself in gold (the shader animates it).
//  * rare    = a GRIMOIRE LEAF: dark tooled leather, a double gilt rule with a ring of tooled runes between (they pulse
//              and crawl), gilt corner settings with faceted gems, filigree caps, two gilt hasps, a star sigil.
//  * spell   = its own GILDED ARCANE FRAME on indigo vellum: a three-tone bevelled gilt border, a pointille fillet,
//              eight-point corner stars, an octagram diagram behind the rules, star flecks that breathe, a wax seal.
// Shading is ordered-dither (4x4 Bayer) through hand-picked muted ramps: no flat fills, no smooth gradients. Thin dark
// ink outlines everywhere. Each painting also writes a MASK (R gilt glint strength, G script / rune order along its
// path, B what it is: 64 star, 128 script, 255 rune) that the face shader in ui3d/cards3d.js animates.
export const AW = 120, AH = 168;
export const PIC_WIN = { x: 9, y: 22, w: 102, h: 61 }; // the picture window (art cells)
/** where each form's cost stamp sits (art cells: cx, cy, r); the number is lettered over it */
export const STAMP = { paper: [13, 12, 6], book: [17, 11, 6], grimoire: [21, 14, 5], spell: [16, 12, 5] };

// ---------------------------------------------------------------- palettes (muted old-book ramps, dark -> light)
const hx = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const R = (...a) => a.map(hx);
export const INKC = hx('#140c07');
const INKS = R('#140c07', '#2e1e10', '#4a331d'); // sepia-black ink: full, thin, dry
const PARCH = R('#3c2a16', '#5a4126', '#755a39', '#8c7049', '#a08358', '#b19465', '#bea270', '#c9ae7c', '#d3b987');
const VELLUM = R('#2a2012', '#43361f', '#5c4c2e', '#74633d', '#88774b', '#988757', '#a59462', '#b0a06c', '#baab77');
const GOLD = R('#2a1806', '#543610', '#83581a', '#ab7c2a', '#c99d40', '#e0bb5a', '#f0d68a', '#fdf0c4');
const BRASS = R('#251a0c', '#4a3416', '#715523', '#957534', '#b39248', '#cbae62', '#e0c98c', '#f6ecc4');
const INDIGO = R('#0b0a17', '#121126', '#191833', '#211f40', '#2a284d', '#34325b', '#41406c', '#545382');
const RUST = R('#5a321a', '#7a4826', '#94603a');
const LAPIS = R('#101c42', '#1c2e66', '#2a4490', '#4a68b4');
const RED = R('#3a0d0b', '#661713', '#8e2519', '#ac3a24', '#c65838');
const VERD = R('#34463a', '#4d6a55', '#6f8f74');
const SILK = { matter: '#8e2228', law: '#2e4c8a', energy: '#a8641e', tool: '#2e6a4c', power: '#66307e', move: '#8e2228' };
const LEA = { matter: '#5e2a1c', law: '#22305a', energy: '#5e3016', tool: '#22483a', power: '#34203f', move: '#34203f' };
const GRM = { matter: '#331113', law: '#131833', energy: '#33170c', tool: '#10261b', power: '#22112f', move: '#22112f' };
const GEM = { matter: '#c4303a', law: '#3870d4', energy: '#dc9228', tool: '#2aa474', power: '#9c56d4', move: '#9c56d4' };
/** a ramp from one base colour: darker toward a cool black, lighter toward a greyed highlight (muted) */
function rampOf(hex, ks) { const c = hx(hex); return ks.map((k) => c.map((v) => Math.round(Math.max(0, Math.min(255, k <= 1 ? v * k : v + (Math.min(235, v * 1.6 + 40) - v) * (k - 1)))))); }
const leaRamp = (kind) => rampOf(LEA[kind] || LEA.matter, [0.32, 0.46, 0.6, 0.74, 0.88, 1.0, 1.25, 1.55]);
const grmRamp = (kind) => rampOf(GRM[kind] || GRM.power, [0.4, 0.6, 0.8, 1.0, 1.2, 1.42, 1.65]);
const gemRamp = (kind) => [...rampOf(GEM[kind] || GEM.power, [0.28, 0.48, 0.72, 1.0, 1.4]), hx('#fff8ec')];
const silkRamp = (kind) => rampOf(SILK[kind] || SILK.matter, [0.4, 0.62, 0.82, 1.0, 1.35]);

// ---------------------------------------------------------------- noise + dither
const BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BY[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;
const hash = (x, y, s) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vnoise(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const fbm = (x, y, s) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.07, y * 2.07, s + 7) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 13) * 0.15;
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

// ---------------------------------------------------------------- the pixel buffer
class Pix {
  constructor(w = AW, h = AH) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); this.m = new Uint8Array(w * h * 4); this.v = new Float32Array(w * h); this.ri = new Uint8Array(w * h); this.R = [null]; }
  ok(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  /** an opaque pixel (clears the mask under it; gilt / mark set it again after) */
  put(x, y, c, a = 255) { x |= 0; y |= 0; if (!this.ok(x, y)) return; const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a; this.m[i] = this.m[i + 1] = this.m[i + 2] = 0; }
  alpha(x, y) { x |= 0; y |= 0; return this.ok(x, y) ? this.d[(y * this.w + x) * 4 + 3] : 0; }
  clear(x, y) { x |= 0; y |= 0; if (this.ok(x, y)) { const i = (y * this.w + x) * 4; this.d[i + 3] = 0; this.ri[y * this.w + x] = 0; } }
  /** pick from a ramp by tone v (0..1), ordered-dithered by `amp` steps */
  tone(x, y, ramp, v, amp = 1) { const n = ramp.length; this.put(x, y, ramp[Math.max(0, Math.min(n - 1, Math.round(v * (n - 1) + bayer(x, y) * amp)))]); }
  /** mix the pixel toward a colour (k 0..1), used for washes and stains */
  mix(x, y, c, k) { x |= 0; y |= 0; if (!this.ok(x, y)) return; const i = (y * this.w + x) * 4; for (let j = 0; j < 3; j++) this.d[i + j] = this.d[i + j] + (c[j] - this.d[i + j]) * k; }
  gilt(x, y, g) { x |= 0; y |= 0; if (this.ok(x, y)) this.m[(y * this.w + x) * 4] = g; }
  mark(x, y, order, kind) { x |= 0; y |= 0; if (!this.ok(x, y)) return; const i = (y * this.w + x) * 4; this.m[i + 1] = Math.max(1, Math.round(order * 254)); this.m[i + 2] = kind; }
  // the tone field: surfaces are laid in as continuous tone (v) on a ramp, aged and bled into, then quantized once
  ramp(r) { let k = this.R.indexOf(r); if (k < 0) { k = this.R.length; this.R.push(r); } return k; }
  lay(x, y, r, v) { if (!this.ok(x, y)) return; const i = y * this.w + x; this.ri[i] = r; this.v[i] = v; }
  dv(x, y, d) { if (this.ok(x, y)) this.v[y * this.w + x] += d; }
  quantize() { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const i = y * this.w + x; if (this.ri[i]) this.tone(x, y, this.R[this.ri[i]], this.v[i]); } this.ri.fill(0); }
  /** a thin dark ink outline round everything opaque */
  outline(c = INKC) { const out = []; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { if (!this.alpha(x, y)) continue; if (!this.alpha(x - 1, y) || !this.alpha(x + 1, y) || !this.alpha(x, y - 1) || !this.alpha(x, y + 1) || x === 0 || y === 0 || x === this.w - 1 || y === this.h - 1) out.push(x, y); } for (let i = 0; i < out.length; i += 2) this.put(out[i], out[i + 1], c); }
  canvas(U = 1) { const s = document.createElement('canvas'); s.width = this.w; s.height = this.h; s.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0); if (U === 1) return s; const c = document.createElement('canvas'); c.width = this.w * U; c.height = this.h * U; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(s, 0, 0, c.width, c.height); return c; }
}

// ---------------------------------------------------------------- surfaces (tone fields)
/** aged paper / vellum: mottling, grain, fibres, chain lines, browned edges (edge(x, y) = cells to the edge) */
function paperField(P, ramp, seed, inside, edge, { base = 0.66, calm = null, chain = true, brown = 0.42, bw = 8 } = {}) {
  const r = P.ramp(ramp); const co = Math.floor(hash(1, 2, seed) * 23);
  for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) { if (!inside(x, y)) continue; const k = calm ? calm(x, y) : 1;
    let v = base + (fbm(x / 26, y / 26, seed + 21) - 0.5) * 0.36 * (0.55 + 0.45 * k) + (fbm(x / 11, y / 11, seed) - 0.5) * 0.32 * k + (fbm(x / 3.5, y / 3.5, seed + 5) - 0.5) * 0.12 * k + (hash(x, y, seed) - 0.5) * 0.11 * k;
    if (chain && (x + co) % 23 === 0) v -= 0.035; // laid paper: the mould's chain lines
    const d = edge(x, y); if (d < bw) v -= brown * Math.pow(1 - d / bw, 1.6) * (0.75 + 0.5 * vnoise(x * 0.3, y * 0.3, seed + 2));
    P.lay(x, y, r, v); }
  const q = rng(seed * 7 + 3); // fibres: short streaks, mostly with the grain
  for (let i = 0; i < 90; i++) { const x0 = q() * P.w, y0 = q() * P.h, a = (q() - 0.5) * 0.7 + (q() < 0.2 ? 1.57 : 0), l = 3 + q() * 7, s = q() < 0.5 ? -0.07 : 0.06; for (let t = 0; t < l; t++) { const x = Math.round(x0 + Math.cos(a) * t), y = Math.round(y0 + Math.sin(a) * t); if (inside(x, y)) P.dv(x, y, s * (calm ? 0.4 + 0.6 * calm(x, y) : 1)); } }
}
/** foxing: rust speckle clusters, irregular (never round) */
function foxing(P, seed, inside, n = 5, avoid = null) {
  const q = rng(seed * 11 + 1); const rr = P.ramp(RUST);
  for (let f = 0; f < n; f++) { const cx = 6 + q() * (P.w - 12), cy = 6 + q() * (P.h - 12), rx = 1.5 + q() * 3.5, ry = 1.2 + q() * 2.6; if (avoid && avoid(cx, cy)) continue;
    for (let y = Math.floor(cy - ry * 2); y <= cy + ry * 2; y++) for (let x = Math.floor(cx - rx * 2); x <= cx + rx * 2; x++) { if (!inside(x, y)) continue; const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (vnoise(x * 0.7, y * 0.7, seed + f) - 0.5) * 1.1;
      if (d < 0.55 && hash(x, y, seed + f) < 0.7) P.lay(x, y, rr, 0.3 + hash(x, y, f) * 0.6); else if (d < 1.4) P.dv(x, y, -0.12 * (1.4 - d)); else if (d < 2 && hash(x, y, f + 9) < 0.18) P.dv(x, y, -0.09); } }
}
/** a dried water stain: a wandering tide line (noise-bent, never a circle) with a faint wash inside */
function tideLine(P, seed, inside, cx, cy, R0) {
  for (let y = Math.floor(cy - R0 * 1.6); y <= cy + R0 * 1.6; y++) for (let x = Math.floor(cx - R0 * 1.6); x <= cx + R0 * 1.6; x++) { if (!inside(x, y)) continue;
    const rr = Math.hypot(x - cx, (y - cy) * 1.25) / R0 + (fbm(x / 6, y / 6, seed + 31) - 0.5) * 0.7; if (rr < 1) P.dv(x, y, -0.03); if (Math.abs(rr - 1) < 0.05) P.dv(x, y, -0.13); else if (rr > 1 && rr < 1.1) P.dv(x, y, -0.05); }
}
/** age stains: irregular tea-brown blotches (noise-bent, darker at their dried rim), placed in the margins of the text */
function stains(P, seed, inside, n = 2) {
  const q = rng(seed * 13 + 7);
  for (let k = 0; k < n; k++) { const left = q() < 0.5; const cx = left ? 10 + q() * 22 : AW - 10 - q() * 22, cy = 30 + q() * 125, R0 = 6 + q() * 9;
    for (let y = Math.floor(cy - R0 * 1.8); y <= cy + R0 * 1.8; y++) for (let x = Math.floor(cx - R0 * 1.8); x <= cx + R0 * 1.8; x++) { if (!inside(x, y)) continue;
      const rr = Math.hypot(x - cx, (y - cy) * 1.15) / R0 + (fbm(x / 5, y / 5, seed + 50 + k) - 0.5) * 0.9; if (rr < 1) P.dv(x, y, -0.06 - (rr > 0.8 ? 0.1 : 0)); } }
}
/** a fold crease: a pressed line with a lit ridge beside it */
function crease(P, inside, x0, y0, x1, y1, depth = 0.15) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); if (!inside(x, y)) continue; P.dv(x, y, -depth); if (inside(x, y - 1)) P.dv(x, y - 1, depth * 0.55); if (inside(x, y + 1)) P.dv(x, y + 1, -depth * 0.3); }
}
/** leather: pebbled grain, mottling, scratches, lighter scuffed edges and corners */
function leatherField(P, ramp, seed, inside, edge, { base = 0.5, wear = 0.22 } = {}) {
  const r = P.ramp(ramp);
  for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) { if (!inside(x, y)) continue;
    const px = Math.floor((x + (Math.floor(y / 2) & 1)) / 2), py = Math.floor(y / 2); const peb = hash(px, py, seed) - 0.5; const inner = (x + (Math.floor(y / 2) & 1)) % 2 === 0 && y % 2 === 0;
    let v = base + (fbm(x / 13, y / 13, seed) - 0.5) * 0.34 + peb * 0.16 + (inner ? 0.05 : -0.03) + (hash(x, y, seed + 1) - 0.5) * 0.06;
    const d = edge(x, y); if (d < 4) v += wear * (1 - d / 4) * (0.5 + vnoise(x * 0.4, y * 0.4, seed + 3));
    P.lay(x, y, r, v); }
  const q = rng(seed * 5 + 9); for (let i = 0; i < 26; i++) { const x0 = q() * P.w, y0 = q() * P.h, a = q() * Math.PI, l = 2 + q() * 6; for (let t = 0; t < l; t++) { const x = Math.round(x0 + Math.cos(a) * t), y = Math.round(y0 + Math.sin(a) * t); if (inside(x, y)) P.dv(x, y, t === 0 ? -0.16 : 0.14); } } // scratches: a nick, then a pale drag
}
/** indigo vellum: a deep night mottle with drifting nebula and a fine speckle */
function vellumField(P, seed, inside, edge) {
  const r = P.ramp(INDIGO);
  for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) { if (!inside(x, y)) continue;
    let v = 0.36 + (fbm(x / 16, y / 16, seed) - 0.5) * 0.36 + Math.max(0, fbm(x / 7 + 3, y / 9, seed + 4) - 0.58) * 0.7 + (hash(x, y, seed) - 0.5) * 0.08; const d = edge(x, y); if (d < 6) v -= 0.12 * (1 - d / 6); P.lay(x, y, r, v); }
}

// ---------------------------------------------------------------- drawn objects
const rectEdge = (x0, y0, x1, y1) => (x, y) => Math.min(x - x0, x1 - x, y - y0, y1 - y);
const inRect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
function eachRect(x0, y0, x1, y1, f) { for (let x = x0; x <= x1; x++) { f(x, y0, 'T'); f(x, y1, 'B'); } for (let y = y0 + 1; y < y1; y++) { f(x0, y, 'L'); f(x1, y, 'R'); } }
/** a bevelled metal / enamel shape: lit from the top left (light rims, shadowed rims, a specular pixel on outer
 *  top-left corners), faint brushed variation, a thin ink outline; gilt mask by tone */
function metal(P, inside, x0, y0, x1, y1, ramp, { base = 0.55, glint = 210, outline = true, seed = 3, rim = 0.3 } = {}) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!inside(x, y)) continue;
    const up = inside(x, y - 1), lf = inside(x - 1, y), dn = inside(x, y + 1), rt = inside(x + 1, y);
    let v = base - ((x - x0) / (x1 - x0 + 1) + (y - y0) / (y1 - y0 + 1)) * 0.12 + (hash(x, y, seed) - 0.5) * 0.1;
    if (!up || !lf) v += rim; if (!dn || !rt) v -= rim * 1.1; if (!up && !lf) v = 1.02;
    P.tone(x, y, ramp, v); if (glint) P.gilt(x, y, v > 0.72 ? glint : Math.round(glint * 0.35)); }
  if (outline) for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) if (!inside(x, y) && (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1))) P.put(x, y, INKC);
}
/** a gilt rule along a rectangle: bright on the top / left runs, darker on the bottom / right (a pressed bevel) */
function giltRule(P, x0, y0, x1, y1, { hi = 5, lo = 3, glint = 190, dots = 0 } = {}) {
  eachRect(x0, y0, x1, y1, (x, y, s) => { const lit = s === 'T' || s === 'L'; const dot = dots && ((s === 'T' || s === 'B') ? x : y) % dots === 0; P.put(x, y, GOLD[dot ? 7 : lit ? hi : lo]); P.gilt(x, y, dot ? 255 : lit ? glint : Math.round(glint * 0.6)); });
}
/** a faceted cut gem (octagonal, a lit table, crown facets light on the upper left, dark on the lower right) */
function gem(P, cx, cy, r, ramp, glint = 255) {
  const ins = (x, y) => { const dx = x - cx, dy = y - cy; return Math.abs(dx) <= r && Math.abs(dy) <= r && Math.abs(dx) + Math.abs(dy) <= r + Math.floor(r / 2); };
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) { if (!ins(x, y)) continue; const dx = x - cx, dy = y - cy; let k;
    const rim = !ins(x - 1, y) || !ins(x + 1, y) || !ins(x, y - 1) || !ins(x, y + 1);
    if (Math.abs(dx) <= Math.max(0, r - 2) && Math.abs(dy) <= Math.max(0, r - 2)) k = dx + dy < 0 ? 3 : dx + dy > 0 ? 2 : 3; else k = dx + dy < 0 ? 4 : dx + dy > 0 ? 1 : 2;
    if (rim) k = dx + dy < 0 ? 2 : 0; P.put(x, y, ramp[k]); P.gilt(x, y, k >= 3 ? glint : 0); }
  if (r >= 2) { P.put(cx - 1, cy - 1, ramp[5]); P.gilt(cx - 1, cy - 1, 255); } else { P.put(cx, cy, ramp[4]); P.gilt(cx, cy, 255); } if (r > 2) P.put(cx + r - 2, cy + 1, ramp[3]); // the spark + light through the pavilion
  for (let y = cy - r - 1; y <= cy + r + 1; y++) for (let x = cx - r - 1; x <= cx + r + 1; x++) if (!ins(x, y) && (ins(x - 1, y) || ins(x + 1, y) || ins(x, y - 1) || ins(x, y + 1))) P.put(x, y, INKC);
}
/** an eight-point star (diamond + diagonal rays), gilt */
function star8(P, cx, cy, r, ramp = GOLD, glint = 240) {
  const ins = (x, y) => { const dx = Math.abs(x - cx), dy = Math.abs(y - cy); return dx + dy <= r && (dx === 0 || dy === 0 || dx + dy <= Math.ceil(r * 0.55)) || (dx === dy && dx <= Math.round(r * 0.7)); };
  metal(P, ins, cx - r, cy - r, cx + r, cy + r, ramp, { base: 0.62, glint }); P.put(cx, cy, ramp[ramp.length - 1]); P.gilt(cx, cy, 255);
}
/** a diamond (lozenge) of radius r: filled (fill tone v) with a ramp, optional */
const diamond = (cx, cy, r) => (x, y) => Math.abs(x - cx) + Math.abs(y - cy) <= r;
/** pattern sprite: rows of chars, pal[char] = [colour, gilt] */
function sprite(P, rows, x0, y0, pal, flipX = false, flipY = false) { rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[i]; const e = pal[ch]; if (!e) continue; const x = x0 + (flipX ? row.length - 1 - i : i), y = y0 + (flipY ? rows.length - 1 - j : j); P.put(x, y, e[0]); if (e[1]) P.gilt(x, y, e[1]); } }); }
/** a hand-inked rule (dry-pen dropouts); its bleed is laid in the tone field beforehand by inkBleed */
function inkRect(P, x0, y0, x1, y1, inside, seed, drop = 0.08) { eachRect(x0, y0, x1, y1, (x, y) => { if (!inside(x, y)) return; const h = hash(x, y, seed); P.put(x, y, INKS[h < drop ? 2 : h < drop * 3 ? 1 : 0]); }); }
function inkBleed(P, x0, y0, x1, y1, inside, k = 0.07) { eachRect(x0, y0, x1, y1, (x, y) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inside(x + dx, y + dy)) P.dv(x + dx, y + dy, -k * (0.5 + hash(x + dx, y + dy, 77))); }); }

// script / rune glyphs (3 x 5): Greek letters of physics for the folio's margins, futhark-ish runes for the grimoire
const SCRIPT = [['###', '#.#', '#.#', '#.#', '...'], ['###', '#..', '.#.', '#..', '###'], ['...', '.#.', '#.#', '#.#', '###'], ['#..', '.#.', '.#.', '#.#', '#.#'], ['.#.', '###', '#.#', '###', '.#.'],
  ['#.#', '#.#', '###', '.#.', '.#.'], ['.##', '.#.', '.#.', '.#.', '##.'], ['.#.', '#.#', '###', '#.#', '.#.'], ['...', '#.#', '#.#', '##.', '#..'], ['.#.', '#.#', '#.#', '.#.', '#.#']];
const RUNES = [['#.#', '##.', '#.#', '##.', '#..'], ['#..', '##.', '#.#', '#.#', '#.#'], ['#..', '##.', '#.#', '##.', '#..'], ['##.', '#.#', '##.', '#.#', '#.#'], ['..#', '.#.', '#..', '.#.', '..#'],
  ['#.#', '.#.', '.#.', '.#.', '#.#'], ['##.', '#.#', '##.', '#..', '#..'], ['.#.', '###', '.#.', '.#.', '.#.'], ['#..', '#..', '.#.', '..#', '..#'], ['#.#', '#.#', '.#.', '.#.', '.#.'], ['#.#', '###', '#.#', '###', '#.#']];
/** a glyph pressed into the surface (darker in the tone field) and marked for the shader to write in / pulse */
function glyph(P, G, x, y, order, kind, press = -0.2) { G.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '#') P.dv(x + i, y + j, press); }); }
function glyphMark(P, G, x, y, order, kind) { G.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '#') P.mark(x + i, y + j, order, kind); }); }

// ---------------------------------------------------------------- the picture window frames
function plateMark(P, W, inside) { // paper: an etching's plate mark pressed into the sheet, then an inked rule
  const x0 = W.x - 3, y0 = W.y - 3, x1 = W.x + W.w + 2, y1 = W.y + W.h + 2;
  eachRect(x0, y0, x1, y1, (x, y, s) => { if (!inside(x, y)) return; P.dv(x, y, s === 'T' || s === 'L' ? -0.16 : 0.1); });
  eachRect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, (x, y, s) => { if (inside(x, y)) P.dv(x, y, s === 'T' || s === 'L' ? 0.07 : -0.06); });
}
function giltFrame(P, W, { t = 2, caps = null, kind = 'power' } = {}) { // folio / grimoire / spell: a bevelled gilt frame round the window
  const x0 = W.x - t, y0 = W.y - t, x1 = W.x + W.w - 1 + t, y1 = W.y + W.h - 1 + t;
  for (let i = 0; i < t; i++) eachRect(x0 + i, y0 + i, x1 - i, y1 - i, (x, y, s) => { const outer = i === 0; const lit = s === 'T' || s === 'L'; const k = outer ? (lit ? 6 : 2) : (lit ? 4 : 5); P.put(x, y, GOLD[(x + y) % 7 === 0 && lit ? 7 : k]); P.gilt(x, y, lit ? 230 : 120); });
  eachRect(x0 - 1, y0 - 1, x1 + 1, y1 + 1, (x, y) => P.put(x, y, INKC));
  for (let x = W.x; x < W.x + W.w; x++) { P.put(x, W.y - 1 + 0, GOLD[1]); } // an inner shadow line on the top edge (the picture sits behind the frame)
  if (caps === 'diamond') for (const [cx, cy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) metal(P, diamond(cx, cy, 3), cx - 3, cy - 3, cx + 3, cy + 3, GOLD, { base: 0.6, glint: 240 });
  if (caps === 'star') for (const [cx, cy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) star8(P, cx, cy, 3);
  if (caps === 'gem') for (const [cx, cy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { metal(P, diamond(cx, cy, 4), cx - 4, cy - 4, cx + 4, cy + 4, GOLD, { base: 0.62, glint: 240 }); gem(P, cx, cy, 1, gemRamp(kind)); }
}

// ---------------------------------------------------------------- the cost stamps (the number is lettered on top)
function stamp(P, form, inside = () => true) {
  const [cx, cy, r] = STAMP[form];
  if (form === 'paper') { // a red ink stamp, unevenly inked
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) { if (!inside(x, y)) continue; const d = Math.abs(x - cx) + Math.abs(y - cy); const h = hash(x, y, 41);
      if (d === r || d === r - 1) { if (h > 0.1) P.put(x, y, RED[h < 0.35 ? 3 : 2]); } else if (d === r - 3 && h > 0.3) P.put(x, y, RED[3]); else if (d < r - 1 && h < 0.35) P.mix(x, y, RED[4], 0.28); }
    return; }
  if (form === 'book') { metal(P, diamond(cx, cy, r), cx - r, cy - r, cx + r, cy + r, BRASS, { base: 0.6, glint: 200 }); for (let y = cy - r + 2; y <= cy + r - 2; y++) for (let x = cx - r + 2; x <= cx + r - 2; x++) if (Math.abs(x - cx) + Math.abs(y - cy) <= r - 2) P.tone(x, y, leaRamp('matter'), 0.12 + (hash(x, y, 5) - 0.5) * 0.2 + (Math.abs(x - cx) + Math.abs(y - cy) === r - 2 && (x < cx || y < cy) ? -0.1 : 0)); return; }
  if (form === 'grimoire') { metal(P, diamond(cx, cy, r + 1), cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1, GOLD, { base: 0.62, glint: 230 }); for (let y = cy - r + 1; y <= cy + r - 1; y++) for (let x = cx - r + 1; x <= cx + r - 1; x++) if (Math.abs(x - cx) + Math.abs(y - cy) <= r - 1) P.tone(x, y, grmRamp('power'), 0.15 + (hash(x, y, 6) - 0.5) * 0.22); return; }
  metal(P, diamond(cx, cy, r + 1), cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1, GOLD, { base: 0.6, glint: 230 }); for (let y = cy - r + 1; y <= cy + r - 1; y++) for (let x = cx - r + 1; x <= cx + r - 1; x++) if (Math.abs(x - cx) + Math.abs(y - cy) <= r - 1) P.tone(x, y, INDIGO, 0.2 + (hash(x, y, 7) - 0.5) * 0.25);
}

// ---------------------------------------------------------------- COMMON: the paper sheet
function sheetShape(seed) {
  const torn = 1 + Math.floor(hash(5, 5, seed) * 3); // right, bottom or left
  const dk = (i, s, deep) => { let o = 0.35 + vnoise(i * 0.55, 0.5, s) * 1.7 + (hash(i, 3, s) < 0.09 ? 1 : 0); if (deep) o += Math.max(0, vnoise(i * 0.07, 1.5, s + 9) * 5.5 - 1.3) + vnoise(i * 0.3, 2.5, s + 4) * 1.4; return Math.floor(o); };
  const top = [], bot = [], lef = [], rig = []; for (let x = 0; x < AW; x++) { top[x] = dk(x, seed + 1, false); bot[x] = dk(x, seed + 2, torn === 2); } for (let y = 0; y < AH; y++) { lef[y] = dk(y, seed + 3, torn === 3); rig[y] = dk(y, seed + 4, torn === 1); }
  const dc = hash(7, 7, seed) < 0.5 ? 'BR' : 'BL', ds = 9 + Math.floor(hash(8, 8, seed) * 4); // the dog-eared corner
  const ab = (x, y) => [dc === 'BR' ? AW - 1 - x : x, AH - 1 - y];
  const cut = (x, y) => { const [a, b] = ab(x, y); return a + b < ds; };
  const flap = (x, y) => { const [a, b] = ab(x, y); return a <= ds - 1 && b <= ds - 1 && a + b >= ds; };
  const worn = (x, y) => { const a = Math.min(x, AW - 1 - x), b = Math.min(y, AH - 1 - y); return a + b < 2; };
  const body = (x, y) => x >= 0 && y >= 0 && x < AW && y < AH && y >= top[x] && y <= AH - 1 - bot[x] && x >= lef[y] && x <= AW - 1 - rig[y] && !worn(x, y);
  const inside = (x, y) => body(x, y) && !cut(x, y);
  const edge = (x, y) => Math.min(y - top[x], AH - 1 - bot[x] - y, x - lef[y], AW - 1 - rig[y] - x);
  return { inside, body, edge, flap, cut, dc, ds, ab, torn };
}
function paintPaper(P, kind, seed, W) {
  const S = sheetShape(seed); const ins = S.inside; const calm = (x, y) => (x > 9 && x < 111 && y > 87 && y < 156 ? 0.6 : 1);
  paperField(P, PARCH, seed, ins, S.edge, { calm });
  foxing(P, seed, ins, 6 + Math.floor(hash(2, 9, seed) * 5), (x, y) => x > 24 && x < 96 && y > 96 && y < 146); stains(P, seed, ins, 1 + Math.floor(hash(3, 9, seed) * 2));
  if (hash(3, 3, seed) < 0.6) { const sx = hash(4, 1, seed) < 0.5 ? 18 + hash(1, 4, seed) * 20 : 82 + hash(1, 4, seed) * 20; tideLine(P, seed, ins, sx, 130 + hash(6, 1, seed) * 26, 13 + hash(2, 2, seed) * 8); }
  crease(P, ins, 0, 86 + Math.floor(hash(9, 1, seed) * 3), AW - 1, 85 + Math.floor(hash(9, 2, seed) * 4), 0.13); // folded once, like a letter
  { const cx = hash(4, 4, seed) < 0.5; crease(P, ins, cx ? 0 : AW - 1, 26 + hash(5, 2, seed) * 20, cx ? 22 + hash(3, 6, seed) * 10 : AW - 23 - hash(3, 6, seed) * 10, 0, 0.09); } // a corner once bent
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { // the paper shadow under the dog-ear
    if (!ins(x, y) || S.flap(x, y)) continue; const [a, b] = S.ab(x, y); if ((a === S.ds || b === S.ds) && a + b >= S.ds && a <= S.ds && b <= S.ds) P.dv(x, y, -0.22); if ((a === S.ds + 1 || b === S.ds + 1) && a + b >= S.ds && a <= S.ds + 1 && b <= S.ds + 1) P.dv(x, y, -0.1); }
  const pr = (x, y) => ins(x, y) && !S.flap(x, y);
  inkBleed(P, 2, 2, AW - 3, AH - 3, pr); inkBleed(P, 5, 5, AW - 6, AH - 6, pr, 0.06); inkBleed(P, W.x - 1, W.y - 1, W.x + W.w, W.y + W.h, pr); plateMark(P, W, pr);
  P.quantize();
  inkRect(P, 2, 2, AW - 3, AH - 3, pr, seed + 1, 0.1); inkRect(P, 5, 5, AW - 6, AH - 6, pr, seed + 2, 0.12); inkRect(P, W.x - 1, W.y - 1, W.x + W.w, W.y + W.h, pr, seed + 3, 0.05);
  // the illuminated border: a twisted cord of vermilion and gold leaf run between the two printed rules
  const cord = (x, y, i, row) => { if (!pr(x, y)) return; const k = (i + row * 2) % 6; if (k < 3) { P.put(x, y, RED[k === 1 ? 4 : k === 0 ? 3 : 2]); } else { P.put(x, y, GOLD[k === 3 ? 7 : k === 4 ? 5 : 3]); P.gilt(x, y, k === 3 ? 255 : 160); } };
  for (let x = 3; x <= AW - 4; x++) { cord(x, 3, x, 0); cord(x, 4, x, 1); cord(x, AH - 4, x, 0); cord(x, AH - 5, x, 1); } for (let y = 5; y <= AH - 6; y++) { cord(3, y, y, 0); cord(4, y, y, 1); cord(AW - 4, y, y, 0); cord(AW - 5, y, y, 1); }
  // illuminated corner squares (gold leaf round a lapis field, a vermilion heart) and lapis lozenges mid-side
  const SQ = ['kkkkkkk', 'kGGGGgk', 'kGbbbdk', 'kGbrbdk', 'kGbbbdk', 'kgdddDk', 'kkkkkkk'], SP = { k: [INKC], G: [GOLD[6], 255], g: [GOLD[4], 170], d: [GOLD[2], 90], D: [GOLD[1]], b: [LAPIS[2]], r: [RED[4]] };
  for (const [x, y] of [[1, 1], [AW - 8, 1], [1, AH - 8], [AW - 8, AH - 8]]) if (pr(x + 3, y + 3)) { sprite(P, SQ, x, y, SP); P.put(x + 2, y + 2, LAPIS[3]); }
  const LZ = ['...k...', '..kGk..', '.kGbgk.', 'kGbrbdk', '.kgbdk.', '..kdk..', '...k...']; for (const [x, y] of [[1, 81], [AW - 8, 81]]) if (pr(x + 3, y + 3)) sprite(P, LZ, x, y, SP);
  for (const [x, y] of [[W.x - 1, W.y - 1], [W.x + W.w, W.y - 1], [W.x - 1, W.y + W.h], [W.x + W.w, W.y + W.h]]) { P.put(x, y, RED[2]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (pr(x + dx, y + dy) && (x + dx < W.x || x + dx >= W.x + W.w || y + dy < W.y || y + dy >= W.y + W.h)) P.put(x + dx, y + dy, RED[3]); }
  // the dog-ear flap: the sheet's reverse, folded over (lit along the fold, ink at its free edges)
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { if (!S.flap(x, y)) continue; const [a, b] = S.ab(x, y); const f = a + b - S.ds; P.tone(x, y, PARCH, 0.74 - f * 0.035 + (hash(x, y, seed + 8) - 0.5) * 0.12 + (f === 0 ? 0.12 : 0)); }
  stamp(P, 'paper', pr);
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) if (!S.body(x, y) || S.cut(x, y)) P.clear(x, y);
  P.outline();
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { if (!S.flap(x, y)) continue; const [a, b] = S.ab(x, y); if (a === S.ds - 1 || b === S.ds - 1) P.put(x, y, INKS[1]); }
}

// ---------------------------------------------------------------- UNCOMMON: the folio page in its leather binding
const notch = (n) => (x, y) => { const a = Math.min(x, AW - 1 - x), b = Math.min(y, AH - 1 - y); return a + b >= n; };
function brassCorner(P, cx, cy, sx, sy, seed) { // a corner protector: bevelled brass, a scalloped edge, an engraved line, a rivet, verdigris
  const L = 13; const ab = (x, y) => [(x - cx) * sx, (y - cy) * sy];
  const ins = (x, y) => { const [a, b] = ab(x, y); if (a < 0 || b < 0) return false; const s = a + b; return s <= L - ((a - b + 40) % 4 === 0 ? 1 : 0) && notch(2)(x, y); };
  const xs = [cx, cx + sx * L].sort((p, q) => p - q), ys = [cy, cy + sy * L].sort((p, q) => p - q);
  metal(P, ins, xs[0], ys[0], xs[1], ys[1], BRASS, { base: 0.58, glint: 180, seed });
  for (let y = ys[0]; y <= ys[1]; y++) for (let x = xs[0]; x <= xs[1]; x++) { const [a, b] = ab(x, y); if (!ins(x, y)) continue; if (a + b === 8) P.put(x, y, BRASS[1]); else if (a + b === 9 && hash(x, y, seed) < 0.6) P.put(x, y, BRASS[6]); }
  const rv = (a, b) => [cx + sx * a, cy + sy * b]; const [rx, ry] = rv(4, 4); sprite(P, ['.k.', 'kwm', '.mk'].map((r) => r), rx - 1, ry - 1, { k: [BRASS[1]], w: [BRASS[7], 255], m: [BRASS[4]] });
  for (let i = 0; i < 4; i++) { const a = 6 + Math.floor(hash(i, 1, seed) * 5), b = 9 - a + Math.floor(hash(i, 2, seed) * 3); const [x, y] = rv(a, b); if (ins(x, y)) P.put(x, y, VERD[Math.floor(hash(i, 3, seed) * 3)]); }
}
function paintBook(P, kind, seed, W) {
  const LR = leaRamp(kind); const body = notch(2); const page = inRect(6, 20, AW - 7, AH - 7);
  leatherField(P, LR, seed, (x, y) => body(x, y) && !page(x, y), rectEdge(0, 0, AW - 1, AH - 1));
  paperField(P, PARCH, seed + 3, page, rectEdge(6, 20, AW - 7, AH - 7), { base: 0.68, calm: (x, y) => (y > 86 && y < 156 ? 0.45 : 0.85), bw: 4, brown: 0.26, chain: false });
  foxing(P, seed, page, 5, (x, y) => x > 24 && x < 96 && y > 96 && y < 146); stains(P, seed, page, 1);
  for (let x = 7; x <= AW - 6; x++) P.dv(x, AH - 6, -0.3); for (let y = 21; y <= AH - 6; y++) P.dv(AW - 6, y, -0.3); // the page's shadow on the leather
  for (let x = 2; x <= AW - 3; x++) { P.dv(x, 2, -0.24); P.dv(x, 3, 0.12); P.dv(x, AH - 3, -0.24); } // blind tooling, top and foot
  // margin script, pressed into the leather (the shader writes it in gold)
  const cols = []; let n = 0; for (let y = 22; y <= 150; y += 7, n++) { const o = (y - 22) / 128 * 0.8; cols.push([SCRIPT[n % SCRIPT.length], 1, y, o], [SCRIPT[(n + 5) % SCRIPT.length], AW - 4, y, o + 0.01]); }
  for (const [G, x, y, o] of cols) glyph(P, G, x, y, o, 128, -0.22);
  // the title label pasted on the head: a lighter slip with nibbled edges and its shadow
  const lab = (x, y) => x >= 28 && x <= 104 && y >= 4 && y <= 17 && !((x === 28 || x === 104) && hash(x, y, seed) < 0.4) && !((y === 4 || y === 17) && hash(x, y, seed + 1) < 0.25);
  for (let x = 29; x <= 105; x++) P.dv(x, 18, -0.26); for (let y = 5; y <= 18; y++) P.dv(105, y, -0.26);
  paperField(P, PARCH, seed + 9, lab, rectEdge(28, 4, 104, 17), { base: 0.74, bw: 3, brown: 0.2, chain: false, calm: () => 0.5 });
  P.quantize();
  inkRect(P, 30, 6, 102, 15, lab, seed, 0.12);
  giltRule(P, 4, 18, AW - 5, AH - 5, { dots: 2, hi: 5, lo: 3, glint: 150 }); for (let y = 20; y < AH - 5; y++) { P.put(4, y, GOLD[y % 2 ? 4 : 6]); P.gilt(4, y, y % 2 ? 120 : 255); P.put(AW - 5, y, GOLD[y % 2 ? 2 : 4]); P.gilt(AW - 5, y, y % 2 ? 90 : 200); }
  for (const [G, x, y, o] of cols) glyphMark(P, G, x, y, o, 128);
  giltFrame(P, W, { t: 2, caps: 'diamond' });
  brassCorner(P, 0, 0, 1, 1, seed); brassCorner(P, AW - 1, 0, -1, 1, seed + 1); brassCorner(P, 0, AH - 1, 1, -1, seed + 2); brassCorner(P, AW - 1, AH - 1, -1, -1, seed + 3);
  // the clasp: a stitched leather strap over the fore-edge, a brass catch with a hooked tip, a pin and an engraved line
  const SR = rampOf(LEA[kind] || LEA.matter, [0.3, 0.45, 0.6, 0.78, 0.95]); const strap = (x, y) => y >= 89 && y <= 97 && x >= 110 && x <= AW - 1;
  metal(P, strap, 110, 89, AW - 1, 97, SR, { base: 0.5, glint: 0, rim: 0.25 }); for (let x = 111; x < AW - 1; x += 2) { P.put(x, 90, SR[4]); P.put(x, 96, SR[4]); }
  const plate = (x, y) => (x >= 107 && x <= 114 && y >= 88 && y <= 98 && !((x === 107 || x === 114) && (y === 88 || y === 98))) || (x >= 104 && x <= 106 && Math.abs(y - 93) <= x - 104); metal(P, plate, 104, 88, 114, 98, BRASS, { base: 0.6, glint: 210 });
  for (let y = 90; y <= 96; y++) { P.put(109, y, BRASS[2]); P.put(110, y, BRASS[6]); } sprite(P, ['.k.', 'kwm', '.mk'], 111, 92, { k: [BRASS[1]], w: [BRASS[7], 255], m: [BRASS[4]] }); P.put(106, 92, BRASS[7]); P.gilt(106, 92, 255);
  // the silk ribbon marker hanging from under the page, forked at its end
  const RB = silkRamp(kind); for (let y = AH - 8; y <= AH - 1; y++) for (let x = 90; x <= 94; x++) { if (y >= AH - 2 && x === 92) continue; if (y === AH - 1 && (x === 91 || x === 93)) continue; P.put(x, y, x === 90 || x === 94 ? INKC : RB[x === 91 ? 4 : x === 93 ? 1 : (y % 3 === 0 ? 3 : 2)]); }
  stamp(P, 'book'); sprite(P, ['..g..', '.gGg.', 'gGrGg', '.gGg.', '..g..'], 108, 9, { g: [GOLD[4], 170], G: [GOLD[6], 255], r: [RED[3]] }); // a gilt fleuron tooled beside the label
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) if (!body(x, y)) P.clear(x, y); P.outline();
}

// ---------------------------------------------------------------- RARE: the grimoire leaf
/** the grimoire's ring of runes between its two gilt rules: [glyph, x, y] */
function runeRing() { const runes = []; let n = 0;
  for (let x = 10; x <= AW - 13; x += 5, n++) { runes.push([RUNES[n % RUNES.length], x, 2]); runes.push([RUNES[(n + 4) % RUNES.length], x, AH - 7]); }
  for (let y = 11; y <= AH - 16; y += 6, n++) { runes.push([RUNES[n % RUNES.length], 3, y]); runes.push([RUNES[(n + 3) % RUNES.length], AW - 6, y]); } return runes; }
const giltGlyph = (P, G, x, y, seed) => G.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '#') { const h = hash(x + i, y + j, seed); P.put(x + i, y + j, GOLD[h < 0.18 ? 1 : j === 0 || i === 0 ? 3 : 2]); } });
function paintGrimoire(P, kind, seed, W) {
  const GR = grmRamp(kind); const body = notch(3); const leaf = inRect(8, 21, AW - 9, 152);
  leatherField(P, GR, seed, (x, y) => body(x, y) && !leaf(x, y), rectEdge(0, 0, AW - 1, AH - 1), { base: 0.4, wear: 0.12 });
  paperField(P, VELLUM, seed + 3, leaf, rectEdge(8, 21, AW - 9, 152), { base: 0.7, calm: (x, y) => (y > 86 ? 0.45 : 0.85), bw: 5, brown: 0.3, chain: false });
  foxing(P, seed + 1, leaf, 3, (x, y) => x > 14 && x < 106 && y > 88);
  // the rune ring between the two gilt rules: a pressed band, each rune tooled deeper (the shader lights them)
  const per = 2 * (AW - 8 + AH - 8); const P0 = (x, y) => (y <= 6 ? x - 4 : x >= AW - 7 ? (AW - 8) + y - 4 : y >= AH - 7 ? (AW - 8) + (AH - 8) + (AW - 4 - x) : 2 * (AW - 8) + (AH - 8) + (AH - 4 - y)) / per;
  const runes = runeRing();
  for (let x = 2; x <= AW - 3; x++) for (const y of [2, 3, 4, 5, 6, AH - 7, AH - 6, AH - 5, AH - 4, AH - 3]) P.dv(x, y, -0.08); for (let y = 7; y <= AH - 8; y++) for (const x of [2, 3, 4, 5, 6, AW - 7, AW - 6, AW - 5, AW - 4, AW - 3]) P.dv(x, y, -0.08);
  for (const [G, x, y] of runes) glyph(P, G, x, y, 0, 255, -0.24);
  for (let x = 9; x <= AW - 10; x++) P.dv(x, 153, -0.28); // the leaf's shadow on the foot band
  P.quantize();
  giltRule(P, 1, 1, AW - 2, AH - 2, { hi: 6, lo: 3, glint: 220 }); giltRule(P, 7, 7, AW - 8, AH - 8, { hi: 5, lo: 3, glint: 170 });
  for (const [G, x, y] of runes) { giltGlyph(P, G, x, y, seed); glyphMark(P, G, x, y, P0(x + 1, y + 2), 255); } // the runes: tooled and gilt (worn), lit by the shader
  giltRule(P, 8, 152, AW - 9, 152, { hi: 4, lo: 4, glint: 150 }); // the leaf's foot rule
  giltFrame(P, W, { t: 2, caps: 'gem', kind });
  // the corner settings: a bevelled gilt square, a faceted gem in each
  for (const [cx, cy] of [[4, 4], [AW - 5, 4], [4, AH - 5], [AW - 5, AH - 5]]) { metal(P, (x, y) => Math.abs(x - cx) <= 4 && Math.abs(y - cy) <= 4 && Math.abs(x - cx) + Math.abs(y - cy) <= 6, cx - 4, cy - 4, cx + 4, cy + 4, GOLD, { base: 0.62, glint: 240 }); gem(P, cx, cy, 2, gemRamp(kind)); }
  // two gilt hasps over the fore-edge
  for (const y0 of [86, 138]) { const SR = grmRamp(kind); const strap = (x, y) => y >= y0 && y <= y0 + 6 && x >= 109 && x <= AW - 1; metal(P, strap, 109, y0, AW - 1, y0 + 6, SR.slice(1), { base: 0.42, glint: 0, rim: 0.22 }); for (let x = 111; x < AW - 1; x += 2) { P.put(x, y0 + 1, SR[4]); P.put(x, y0 + 5, SR[4]); }
    const hp = (x, y) => x >= 111 && x <= 115 && y >= y0 - 2 && y <= y0 + 8 && !((x === 111 || x === 115) && (y === y0 - 2 || y === y0 + 8)); metal(P, hp, 111, y0 - 2, 115, y0 + 8, GOLD, { base: 0.62, glint: 230 }); gem(P, 113, y0 + 3, 1, gemRamp(kind)); }
  // the sigil on the foot band
  star8(P, 60, 156, 4); gem(P, 60, 156, 1, gemRamp(kind));
  stamp(P, 'grimoire');
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) if (!body(x, y)) P.clear(x, y); P.outline();
}

// ---------------------------------------------------------------- SPELL: the gilded arcane frame on indigo vellum
function octagram(P, cx, cy, r, d = 0.07) { // the {8/3} star polygon, faint, behind the rules (straight strokes only)
  const pts = []; for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.82]); }
  for (let i = 0; i < 8; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 3) % 8]; const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))); for (let k = 0; k <= n; k++) P.dv(Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), d); }
}
function paintSpell(P, kind, seed, W, { panel = true } = {}) {
  const body = notch(2);
  vellumField(P, seed, body, rectEdge(0, 0, AW - 1, AH - 1));
  if (panel) { for (let y = 88; y <= 150; y++) for (let x = 10; x <= AW - 11; x++) P.dv(x, y, -0.1); octagram(P, 60, 119, 27, 0.08); }
  P.quantize();
  // the three-tone bevelled border and the pointille fillet
  for (let i = 1; i <= 3; i++) eachRect(i, i, AW - 1 - i, AH - 1 - i, (x, y, s) => { const lit = s === 'T' || s === 'L'; const k = i === 1 ? (lit ? 6 : 3) : i === 2 ? (lit ? 5 : 4) : (lit ? 3 : 6); if (body(x, y)) { P.put(x, y, GOLD[k]); P.gilt(x, y, lit ? 220 : 140); } });
  eachRect(5, 5, AW - 6, AH - 6, (x, y, s) => { if (((s === 'T' || s === 'B') ? x : y) % 2 === 0) { P.put(x, y, GOLD[(x + y) % 6 === 0 ? 7 : 5]); P.gilt(x, y, 200); } });
  if (panel) eachRect(9, 87, AW - 10, 151, (x, y, s) => { if (((s === 'T' || s === 'B') ? x : y) % 3 === 0) { P.put(x, y, GOLD[4]); P.gilt(x, y, 150); } });
  // star flecks in the margins (the shader makes them breathe)
  const q = rng(seed * 3 + 17);
  for (let i = 0; i < 70; i++) { const x = 6 + Math.floor(q() * (AW - 12)), y = 6 + Math.floor(q() * (AH - 12)); const inWin = x >= W.x - 3 && x <= W.x + W.w + 2 && y >= W.y - 3 && y <= W.y + W.h + 2; const inPan = panel && x >= 9 && x <= AW - 10 && y >= 87 && y <= 151; const inTitle = y >= 6 && y <= 19 && x >= 20 && x <= 108;
    if (inWin || inPan || inTitle || P.m[(y * AW + x) * 4]) continue; const big = q() < 0.14; P.put(x, y, big ? GOLD[7] : INDIGO[7]); P.mark(x, y, q(), 64); P.gilt(x, y, 160);
    if (big) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (!P.m[((y + dy) * AW + x + dx) * 4]) { P.put(x + dx, y + dy, INDIGO[6]); P.mark(x + dx, y + dy, q(), 64); } } }
  for (const [cx, cy] of [[5, 5], [AW - 6, 5], [5, AH - 6], [AW - 6, AH - 6]]) star8(P, cx, cy, 4);
  for (const [cx, cy] of [[2, 84], [AW - 3, 84]]) metal(P, diamond(cx, cy, 3), cx - 3, cy - 3, cx + 3, cy + 3, GOLD, { base: 0.62, glint: 230 });
  giltFrame(P, W, { t: 2, caps: 'star' });
  if (panel) { // the wax seal at the foot, an impressed star, two silk tails
    const SR = silkRamp('move'), GT = rampOf('#b8903c', [0.45, 0.65, 0.85, 1.0, 1.3]);
    for (let y = AH - 7; y <= AH - 1; y++) { for (const [x0, R0] of [[54, SR], [64, GT]]) for (let x = x0; x <= x0 + 2; x++) { if (y === AH - 1 && x === x0 + 1) continue; P.put(x, y, x === x0 ? R0[1] : x === x0 + 2 ? R0[3] : R0[2]); } }
    const oct = (x, y) => { const dx = Math.abs(x - 60), dy = Math.abs(y - 157); return dx <= 6 && dy <= 6 && dx + dy <= 9; };
    metal(P, oct, 54, 151, 66, 163, RED, { base: 0.62, glint: 0, rim: 0.28 }); for (let y = 152; y <= 162; y++) for (let x = 55; x <= 65; x++) { if (!oct(x, y)) continue; const dx = Math.abs(x - 60), dy = Math.abs(y - 157); if (dx + dy <= 6 && dx + dy >= 5) P.put(x, y, RED[1]); if (dx + dy <= 3 && (dx === 0 || dy === 0)) P.put(x, y, x < 60 || y < 157 ? RED[0] : RED[3]); }
  }
  if (panel) stamp(P, 'spell'); // (the manifest's spell card has no cost)
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) if (!body(x, y)) P.clear(x, y); P.outline();
}

// ---------------------------------------------------------------- backs
function paintBack(P, form, kind, seed) {
  const all = () => true, E = rectEdge(0, 0, AW - 1, AH - 1);
  if (form === 'paper') { // the sheet's reverse: plain laid paper, the frame and the rules ghosting through (mirrored), a printer's mark
    paperField(P, PARCH, seed, all, E, { base: 0.6 }); foxing(P, seed + 3, all, 6);
    eachRect(4, 4, AW - 5, AH - 5, (x, y) => P.dv(AW - 1 - x, y, -0.06)); eachRect(PIC_WIN.x - 1, PIC_WIN.y - 1, PIC_WIN.x + PIC_WIN.w, PIC_WIN.y + PIC_WIN.h, (x, y) => P.dv(AW - 1 - x, y, -0.07));
    for (let l = 0; l < 4; l++) { const w = 50 + hash(l, 1, seed) * 30; for (let x = 0; x < w; x++) if (hash(x, l, seed) > 0.25) P.dv(AW - 1 - (60 - w / 2 + x | 0), 104 + l * 11, -0.06); }
    P.quantize(); const c = [60, 140]; for (let y = c[1] - 9; y <= c[1] + 9; y++) for (let x = c[0] - 9; x <= c[0] + 9; x++) { const d = Math.abs(x - c[0]) + Math.abs(y - c[1]); const h = hash(x, y, 3); if ((d === 9 || d === 8 || d === 5) && h > 0.18) P.put(x, y, RED[h < 0.4 ? 3 : 2]); } return; }
  if (form === 'spell') { vellumField(P, seed, notch(2), E); octagram(P, 60, 84, 44, 0.2); octagram(P, 60, 84, 24, 0.14); P.quantize(); { const q = rng(seed + 5); for (let i = 0; i < 90; i++) { const x = 7 + Math.floor(q() * (AW - 14)), y = 7 + Math.floor(q() * (AH - 14)); P.put(x, y, q() < 0.15 ? GOLD[7] : INDIGO[7]); } } for (let i = 1; i <= 3; i++) eachRect(i, i, AW - 1 - i, AH - 1 - i, (x, y, s) => { const lit = s === 'T' || s === 'L'; P.put(x, y, GOLD[i === 1 ? (lit ? 6 : 3) : i === 2 ? 4 : (lit ? 3 : 6)]); });
    eachRect(5, 5, AW - 6, AH - 6, (x, y, s) => { if (((s === 'T' || s === 'B') ? x : y) % 2 === 0) P.put(x, y, GOLD[5]); }); for (const [cx, cy] of [[5, 5], [AW - 6, 5], [5, AH - 6], [AW - 6, AH - 6]]) star8(P, cx, cy, 4); star8(P, 60, 84, 12); gem(P, 60, 84, 2, gemRamp('move')); }
  else if (form === 'grimoire') { leatherField(P, grmRamp(kind), seed, notch(3), E, { base: 0.4, wear: 0.12 }); for (let y = 30; y <= 138; y++) for (let x = 16; x <= 104; x++) { const d = Math.abs(x - 60) + Math.abs(y - 84) * 0.82; if (Math.abs(d - 40) < 0.6 || Math.abs(d - 33) < 0.6) P.dv(x, y, -0.24); } P.quantize(); giltRule(P, 1, 1, AW - 2, AH - 2, { hi: 6, lo: 3 }); giltRule(P, 7, 7, AW - 8, AH - 8, { hi: 5, lo: 3 }); giltRule(P, 12, 12, AW - 13, AH - 13, { hi: 4, lo: 2, dots: 3 }); for (const [G, x, y] of runeRing()) giltGlyph(P, G, x, y, seed);
    for (const [cx, cy] of [[4, 4], [AW - 5, 4], [4, AH - 5], [AW - 5, AH - 5]]) { metal(P, (x, y) => Math.abs(x - cx) <= 4 && Math.abs(y - cy) <= 4 && Math.abs(x - cx) + Math.abs(y - cy) <= 6, cx - 4, cy - 4, cx + 4, cy + 4, GOLD, { base: 0.62 }); gem(P, cx, cy, 2, gemRamp(kind)); }
    metal(P, diamond(60, 84, 22), 38, 62, 82, 106, grmRamp(kind), { base: 0.36, glint: 0, rim: 0.2 }); star8(P, 60, 84, 15); gem(P, 60, 84, 3, gemRamp(kind)); }
  else { // a folio's back board: blind-tooled panels, a dotted gilt fillet, a tooled lozenge medallion with diagonal hatching
    leatherField(P, leaRamp(kind), seed, notch(2), E); eachRect(3, 3, AW - 4, AH - 4, (x, y, s) => P.dv(x, y, -0.24)); eachRect(4, 4, AW - 5, AH - 5, (x, y) => P.dv(x, y, 0.12));
    eachRect(12, 12, AW - 13, AH - 13, (x, y) => P.dv(x, y, -0.22)); eachRect(13, 13, AW - 14, AH - 14, (x, y) => P.dv(x, y, 0.1));
    for (let y = 58; y <= 110; y++) for (let x = 34; x <= 86; x++) { const d = Math.abs(x - 60) + Math.abs(y - 84); if (d === 26 || d === 18) P.dv(x, y, -0.26); if (d === 27 || d === 19) P.dv(x, y, 0.12); if (d < 18 && (x + y) % 4 === 0) P.dv(x, y, -0.12); if (d < 18 && (x - y + 400) % 4 === 0) P.dv(x, y, -0.12); }
    for (const [x0, y0, x1, y1] of [[13, 13, 34, 34], [AW - 14, 13, AW - 35, 34], [13, AH - 14, 34, AH - 35], [AW - 14, AH - 14, AW - 35, AH - 35]]) { const n = Math.abs(x1 - x0); for (let i = 0; i <= n; i++) { P.dv(x0 + Math.sign(x1 - x0) * i, y0 + Math.sign(y1 - y0) * i, -0.2); } } // tooled diagonals from the panel's corners
    P.quantize(); giltRule(P, 7, 7, AW - 8, AH - 8, { dots: 2, hi: 5, lo: 3 });
    const FL = ['..g..', '.gGg.', 'gGrGg', '.gGg.', '..g..'], FP = { g: [GOLD[4], 170], G: [GOLD[6], 255], r: [RED[3]] }; for (const [x, y] of [[10, 10], [AW - 15, 10], [10, AH - 15], [AW - 15, AH - 15], [58, 10], [58, AH - 15], [10, 82], [AW - 15, 82]]) sprite(P, FL, x, y, FP);
    metal(P, diamond(60, 84, 9), 51, 75, 69, 93, BRASS, { base: 0.58, glint: 200 }); star8(P, 60, 84, 6); gem(P, 60, 84, 1, gemRamp(kind));
    brassCorner(P, 0, 0, 1, 1, seed); brassCorner(P, AW - 1, 0, -1, 1, seed + 1); brassCorner(P, 0, AH - 1, 1, -1, seed + 2); brassCorner(P, AW - 1, AH - 1, -1, -1, seed + 3); }
  const body = notch(form === 'grimoire' ? 3 : 2); for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) if (!body(x, y)) P.clear(x, y); P.outline();
}

// ---------------------------------------------------------------- public
/** paint a card sprite: { canvas (120 x 168 x U, nearest), mask (Uint8Array RGBA, 120 x 168) } */
export function paintCard(form, kind = 'matter', seed = 1, { U = 1, back = false, win = PIC_WIN, panel = true } = {}) {
  const P = new Pix();
  if (back) paintBack(P, form, kind, seed);
  else if (form === 'paper') paintPaper(P, kind, seed, win); else if (form === 'book') paintBook(P, kind, seed, win); else if (form === 'grimoire') paintGrimoire(P, kind, seed, win); else paintSpell(P, kind, seed, win, { panel });
  return { canvas: P.canvas(U), mask: P.m };
}
/** a picture as PIXEL ART on the art grid: box-filtered down to w x h cells, a thin ink line where a dark shape meets a
 *  lighter one, clear daylight kept, quantized through a 4x4 ordered dither (the shader in cards3d.js does the same live) */
export function pixelPicture(src, w, h) {
  const t = document.createElement('canvas'); t.width = w; t.height = h; const g = t.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h);
  const img = g.getImageData(0, 0, w, h), d = img.data, L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
  const o = new Uint8ClampedArray(d.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; const l = L[i]; let e = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) e = Math.max(e, L[yy * w + xx] - l); }
    let c = [d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255]; c = c.map((v) => Math.max(0, l + (v - l) * 0.86)); // a breath of the old book: slightly muted
    if (e > 0.2) c = c.map((v) => v * 0.22 + 0.03); // the ink line
    const b = bayer(x, y); for (let j = 0; j < 3; j++) o[i * 4 + j] = Math.round(cl(Math.floor(c[j] * 7 + 0.5 + b) / 7) * 255); o[i * 4 + 3] = 255; }
  g.putImageData(new ImageData(o, w, h), 0, 0); return t;
}
