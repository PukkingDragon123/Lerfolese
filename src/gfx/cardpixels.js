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
// STATUS (a soiled, ink-blotted scrap) and CURSE (a scorched, blackened leaf bound in a crimson thorn)
const SOIL = R('#2a2420', '#3e3530', '#52483f', '#655a4e', '#776b5c', '#877a69', '#958775', '#a09280', '#aa9c89');
const CHAR = R('#0e0a0a', '#1a1312', '#261c19', '#332521', '#40302a', '#4e3b32', '#5c473c', '#6a5446', '#776151');
const CRIM = R('#1e0408', '#3e0a12', '#64121c', '#8a1c26', '#b02c30', '#d44a3e');
const EMBR = R('#2a0804', '#5e1606', '#9a2e0a', '#d25414', '#f08c2c', '#ffc65a');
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
  if (kind === 'status' || kind === 'curse') return paintFoul(P, kind, seed, W);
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
  // (a gilt rope twisted of two strands, each strand lit on its upper turn and shadowed under; a vermilion knot every 16 cells)
  const cord = (x, y, i, row) => { if (!pr(x, y)) return; if (i % 16 === 8 || i % 16 === 9) { P.put(x, y, RED[(i % 16 === 8) !== (row === 1) ? 4 : 2]); return; } const k = (i + row * 2) % 4; P.put(x, y, GOLD[[6, 5, 3, 2][k]]); P.gilt(x, y, k === 0 ? 255 : k === 1 ? 170 : 70); };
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

// ---------------------------------------------------------------- STATUS + CURSE: what a foe slips into your deck
// status: a soiled grey-brown scrap, torn twice, thumbed with dirt, splattered with ink, ruled in smudged grey ink with
// pins at the corners (no gilt, no colour: it is junk). curse: a scorched, blackened leaf (char at its burnt edges,
// ember-red where it still smoulders, burn holes), bound in a crimson THORN cord, a broken red wax seal at its head.
function paintFoul(P, kind, seed, W) {
  const cu = kind === 'curse'; const S = sheetShape(seed + (cu ? 77 : 33)); const q = rng(seed * 3 + (cu ? 9 : 4));
  const holes = []; if (cu) for (let i = 0; i < 4; i++) { const side = i % 4; holes.push([side === 1 ? AW - 4 - q() * 8 : side === 3 ? 4 + q() * 8 : 10 + q() * (AW - (side === 2 ? 52 : 20)) /* the foot's hole keeps clear of the seal */, side === 0 ? 4 + q() * 7 : side === 2 ? AH - 4 - q() * 9 : 30 + q() * (AH - 60), 3 + q() * 4.5]); }
  const hole = (x, y) => holes.some(([hx0, hy0, r]) => Math.hypot(x - hx0, (y - hy0) * 1.2) + (vnoise(x * 0.45, y * 0.45, seed + 3) - 0.5) * 6 + (hash(x >> 1, y >> 1, seed) - 0.5) * 1.2 < r); // ragged burn holes
  const ins = (x, y) => S.inside(x, y) && !hole(x, y);
  const burnD = (x, y) => { let d = S.edge(x, y); for (const [hx0, hy0, r] of holes) d = Math.min(d, Math.hypot(x - hx0, (y - hy0) * 1.2) - r); return d + (vnoise(x * 0.35, y * 0.35, seed + 6) - 0.5) * 3; };
  paperField(P, cu ? CHAR : SOIL, seed, ins, S.edge, { base: cu ? 0.46 : 0.6, brown: cu ? 0.2 : 0.55, bw: cu ? 5 : 10 });
  if (!cu) { foxing(P, seed, ins, 10 + Math.floor(hash(2, 9, seed) * 6)); stains(P, seed, ins, 4); tideLine(P, seed, ins, 30 + q() * 60, 120 + q() * 30, 16 + q() * 8);
    for (let i = 0; i < 5; i++) { const x0 = 8 + q() * (AW - 16), y0 = 90 + q() * 70; for (let y = -3; y <= 3; y++) for (let x = -4; x <= 4; x++) if (ins(x0 + x, y0 + y) && hash(x0 + x, y0 + y, seed + i) < 0.5 - Math.hypot(x, y) * 0.09) P.dv(x0 + x, y0 + y, -0.22); } // grimy thumbprints
  } else for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { if (!ins(x, y)) continue; const d = burnD(x, y); if (d < 7) P.dv(x, y, -0.5 * Math.pow(1 - Math.max(0, d) / 7, 1.4)); } // scorched toward every burnt edge
  crease(P, ins, 0, 84 + Math.floor(hash(9, 1, seed) * 5), AW - 1, 88 + Math.floor(hash(9, 2, seed) * 4), cu ? 0.1 : 0.2); crease(P, ins, 30 + q() * 20, 0, 50 + q() * 30, AH - 1, cu ? 0.06 : 0.12);
  const pr = (x, y) => ins(x, y) && !S.flap(x, y);
  inkBleed(P, 3, 3, AW - 4, AH - 4, pr, 0.05); inkBleed(P, W.x - 1, W.y - 1, W.x + W.w, W.y + W.h, pr); P.quantize();
  if (!cu) { // smudged grey rules, dry-pen dropouts, thumb-smeared
    inkRect(P, 3, 3, AW - 4, AH - 4, pr, seed + 1, 0.22); inkRect(P, W.x - 1, W.y - 1, W.x + W.w, W.y + W.h, pr, seed + 3, 0.1);
    eachRect(5, 5, AW - 6, AH - 6, (x, y) => { if (pr(x, y) && hash(x, y, seed + 7) < 0.55) P.put(x, y, SOIL[hash(x, y, seed) < 0.5 ? 1 : 2]); });
    for (const [x, y] of [[6, 6], [AW - 8, 6], [6, AH - 8], [AW - 8, AH - 8]]) if (pr(x, y)) { P.put(x, y, hx('#8a8e96')); P.put(x + 1, y, hx('#5a5e66')); P.put(x, y + 1, hx('#5a5e66')); P.put(x + 1, y + 1, hx('#2e3038')); P.put(x + 2, y + 2, SOIL[1]); } // tarnished pins
    for (let i = 0; i < 3; i++) { const cx = i === 0 ? 16 + q() * 10 : i === 1 ? AW - 18 - q() * 8 : 20 + q() * 80, cy = i === 2 ? AH - 14 - q() * 8 : 92 + q() * 50; const rays = []; for (let k = 0; k < 11; k++) rays.push(1.5 + q() * (k % 3 ? 2 : 4.5)); // ink splatters (jagged, with droplets)
      for (let y = Math.floor(cy - 8); y <= cy + 8; y++) for (let x = Math.floor(cx - 8); x <= cx + 8; x++) { if (!pr(x, y)) continue; const a = Math.atan2(y - cy, x - cx); const f = ((a / (Math.PI * 2)) * 11 + 11) % 11; const r0 = rays[Math.floor(f)] * (1 - (f % 1)) + rays[(Math.floor(f) + 1) % 11] * (f % 1); if (Math.hypot(x - cx, y - cy) < r0) P.put(x, y, INKS[hash(x, y, i) < 0.8 ? 0 : 1]); }
      for (let k = 0; k < 6; k++) { const x = Math.round(cx + (q() - 0.5) * 18), y = Math.round(cy + (q() - 0.5) * 14); if (pr(x, y)) P.put(x, y, INKS[0]); } }
  } else { // the crimson thorn cord, wound along a printed rule; thorns point outward; the knots at the corners
    inkRect(P, 2, 2, AW - 3, AH - 3, pr, seed + 1, 0.15); inkRect(P, W.x - 1, W.y - 1, W.x + W.w, W.y + W.h, pr, seed + 3, 0.05);
    const vine = (x, y, i, out) => { if (!pr(x, y)) return; const k = i % 7; P.put(x, y, CRIM[k < 2 ? 5 : k < 4 ? 4 : k === 6 ? 2 : 3]); if (k === 3) { const [dx, dy] = out; if (pr(x + dx, y + dy)) P.put(x + dx, y + dy, CRIM[2]); if (pr(x + dx * 2, y + dy * 2)) P.put(x + dx * 2, y + dy * 2, INKS[0]); } };
    for (let x = 5; x <= AW - 6; x++) { const w = Math.round(Math.sin(x * 0.9) * 0.6); vine(x, 5 + w, x, [0, -1]); vine(x, AH - 6 + w, x, [0, 1]); } for (let y = 6; y <= AH - 7; y++) { const w = Math.round(Math.sin(y * 0.9) * 0.6); vine(5 + w, y, y, [-1, 0]); vine(AW - 6 + w, y, y, [1, 0]); }
    for (const [x, y] of [[5, 5], [AW - 6, 5], [5, AH - 6], [AW - 6, AH - 6]]) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) <= 2 && pr(x + dx, y + dy)) P.put(x + dx, y + dy, CRIM[Math.abs(dx) + Math.abs(dy) === 2 ? 1 : dx + dy < 0 ? 5 : 3]);
    for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { if (!ins(x, y)) continue; const d = burnD(x, y); if (d < 0.8 && hash(x, y, seed + 2) < 0.55) P.put(x, y, EMBR[hash(x, y, seed) < 0.6 ? 2 : 3]); else if (d < 2.2) P.put(x, y, d < 1.4 ? EMBR[1] : CHAR[hash(x, y, seed + 1) < 0.5 ? 0 : 1]); } // char, still smouldering in places
    // the broken wax seal at the foot: a struck octagonal seal (raised rim, a pressed apple), split by a jagged crack, the right half slid askew and chipped
    const cx = AW - 22, cy = AH - 17, oct = (x, y, ox = 0, oy = 0) => { const dx = Math.abs(x - ox - cx), dy = Math.abs(y - oy - cy); return dx <= 6 && dy <= 6 && dx + dy <= 9; };
    const cut = (y) => cx + Math.round((y - cy) * 0.45) + ((y & 1) ? 1 : 0); // the crack's jagged line
    const L = (x, y) => oct(x, y) && x < cut(y), Rt = (x, y) => oct(x, y, 1, 1) && x - 1 > cut(y - 1) && (x - 1 - cx) - (y - 1 - cy) < 8; // right half: slid 1 px down-right, its upper corner chipped off
    const shadow = (x, y) => Rt(x - 1, y - 1) || L(x - 1, y - 1); for (let y = cy - 6; y <= cy + 9; y++) for (let x = cx - 6; x <= cx + 9; x++) if (shadow(x, y) && !L(x, y) && !Rt(x, y) && pr(x, y)) P.put(x, y, CHAR[0]); // its cast shadow on the char
    metal(P, L, cx - 6, cy - 6, cx + 6, cy + 6, RED, { base: 0.6, glint: 0, rim: 0.3, seed: seed + 4 }); metal(P, Rt, cx - 5, cy - 5, cx + 7, cy + 7, RED, { base: 0.52, glint: 0, rim: 0.3, seed: seed + 6 });
    const own = (x, y) => (L(x, y) ? [x, y] : Rt(x, y) ? [x - 1, y - 1] : null); // each pixel's place on the unbroken seal
    for (let y = cy - 6; y <= cy + 7; y++) for (let x = cx - 6; x <= cx + 7; x++) { const o = own(x, y); if (!o) continue; const dx = o[0] - cx, dy = o[1] - cy, m = Math.abs(dx) + Math.abs(dy), c = Math.max(Math.abs(dx), Math.abs(dy));
      if ((m === 6 && c <= 5) || (c === 4 && m <= 6)) P.put(x, y, dx + dy < 0 ? RED[1] : RED[4]); // the struck ring: pressed in, lit on its lower lip
      const ap = (dy >= -1 && dy <= 2 && Math.abs(dx) + Math.max(0, dy - 1) <= 2 && !(dy === -1 && dx === 0)) || (dx === 0 && dy === -2) || (dx === 1 && dy === -3); // a little apple, stalk and leaf, sunk in the wax
      if (ap) P.put(x, y, dx === 1 && dy === -3 ? RED[3] : dx + dy >= 2 ? RED[3] : RED[0]); }
    for (let y = cy - 6; y <= cy + 7; y++) { const x = cut(y) + 1; if (oct(x, y) || oct(x, y, 1, 1)) P.put(x, y, INKS[0]); } // the crack, dark and clean
    for (const [x, y] of [[cx - 4, cy + 7], [cx - 3, cy + 7], [cx - 3, cy + 8], [cx + 3, cy + 8]]) if (pr(x, y)) P.put(x, y, RED[x === cx + 3 ? 1 : 2]); // a run of wax where it was pressed
  }
  stamp(P, 'paper', pr);
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) if (!S.body(x, y) || S.cut(x, y) || hole(x, y)) P.clear(x, y);
  P.outline();
}

// ---------------------------------------------------------------- the pictures of the foul cards (painted, opaque)
// Each is a small hand-painted scene on the card's own art grid (102 x 61), shaded through ramps with ordered dither and
// inked where shapes meet: doubt (a signpost pointing both ways in the fog), rot (a rotting apple, a worm, flies),
// paradox (an hourglass whose sand runs UP), hubris (Icarus falling, his feathers shed), entropy (a fire burnt down to
// ash, its last smoke), discord (the golden apple, split by a crack, in a thorn briar).
class Canvas2 {
  constructor(w = PIC_WIN.w, h = PIC_WIN.h) { this.w = w; this.h = h; this.P = new Pix(w, h); this.id = new Int16Array(w * h); this.n = 0; }
  t(x, y, R, v, id = 0, amp = 1) { x |= 0; y |= 0; if (!this.P.ok(x, y)) return; this.P.tone(x, y, R, v, amp); this.id[y * this.w + x] = id; }
  fill(R, f) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.t(x, y, R, f(x, y)); }
  poly(pts, R, f = 0.55, bev = 0.14) {
    const id = ++this.n; const ins = (x, y) => { let c = false; const X = x + 0.5, Y = y + 0.5; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > Y) !== (yj > Y) && X < ((xj - xi) * (Y - yi)) / (yj - yi) + xi) c = !c; } return c; };
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) { if (!ins(x, y)) continue; let v = typeof f === 'function' ? f(x, y) : f; if (!ins(x - 1, y) || !ins(x, y - 1)) v += bev; if (!ins(x + 1, y) || !ins(x, y + 1)) v -= bev; this.t(x, y, R, v, id); }
    return id;
  }
  ell(cx, cy, rx, ry, R, v = 0.55, { k = 0.6, cut = null, spec = true, taper = 0 } = {}) {
    const id = ++this.n; for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx); x++) {
      const ny = (y + 0.5 - cy) / ry, nx = (x + 0.5 - cx) / (rx * (1 - taper * ny)); /* taper: an apple, broad in the shoulders */ const d = nx * nx + ny * ny; if (d > 1 || (cut && cut(x, y))) continue; const nz = Math.sqrt(1 - d); const lam = -0.5 * nx - 0.55 * ny + 0.67 * nz; this.t(x, y, R, v + (lam - 0.5) * k * 1.4, id); }
    if (spec) this.P.put(Math.round(cx - rx * 0.4), Math.round(cy - ry * 0.45), R[R.length - 1]); return id;
  }
  line(x0, y0, x1, y1, R, v = 0.5, w = 1) { const id = ++this.n; const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; for (let k = 0; k < w; k++) this.t(Math.round(x + (Math.abs(x1 - x0) < Math.abs(y1 - y0) ? k : 0)), Math.round(y + (Math.abs(x1 - x0) < Math.abs(y1 - y0) ? 0 : k)), R, v - k * 0.15, id); } return id; }
  /** ink the silhouette of shapes ids (where they meet anything else) */
  ink(ids, c = INKC) { const S = new Set([].concat(ids)); const out = []; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const i = this.id[y * this.w + x]; if (!S.has(i)) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) continue; if (!S.has(this.id[yy * this.w + xx])) { out.push([x, y]); break; } } } for (const [x, y] of out) this.P.put(x, y, c); }
  dot(x, y, c) { this.P.put(x, y, c); }
  canvas() { return this.P.canvas(1); }
}
const PR2 = {
  dusk: R('#1c1828', '#2a2438', '#3c3449', '#52475a', '#6a5d6c', '#86787f', '#a39391', '#bcaba2'), fog: R('#6c6470', '#8a828a', '#a89fa2', '#c2b9b6'),
  hill: R('#12160f', '#1c2318', '#283022', '#353e2c', '#434c36'), wood: R('#241208', '#432612', '#653a1c', '#86542a', '#a6703c', '#c08c52'),
  mud: R('#121008', '#1e1b0e', '#2c2914', '#3c381b', '#4d4824', '#5f592e'), rot: R('#1e0a06', '#3a160a', '#5a2610', '#783818', '#954e22', '#ad6630', '#c2804a'),
  mold: R('#465238', '#647252', '#8a9672', '#b6bf9e', '#dde2cc'), worm: R('#4a1e22', '#7a3a3a', '#a65a56', '#cc8278', '#e8aaa0'), soil: R('#160f08', '#261a10', '#382818', '#4a3622', '#5e462e'),
  night: R('#0a0716', '#120d24', '#1c1434', '#271c46', '#342658', '#43326a', '#55437c'), glass: R('#22303e', '#3a5064', '#5a7a92', '#86a8bc', '#bcd6e2', '#ecf6fa'),
  brass: BRASS, sand: R('#5a3e1c', '#7c5a2c', '#a07c40', '#c09c58', '#dcbc78', '#f0dca0'),
  day: R('#2e5a90', '#4676ac', '#6a96c6', '#92b4d8', '#bccfe2', '#e2e2dc', '#f6eccc', '#fff6dc'), sea: R('#0a1e32', '#12324e', '#1c4a6c', '#2c648a', '#4a82a6', '#7aa8c4'),
  sun: R('#c0761e', '#e09a32', '#f4bc52', '#ffd884', '#fff0c0', '#fffbea'), flesh: R('#3e2218', '#6a3e2a', '#98643f', '#c08a5e', '#dcae82'),
  feather: R('#6e6860', '#958f86', '#bcb6aa', '#ddd8cc', '#f6f2e8'), ash: R('#161414', '#262222', '#383232', '#4c4545', '#625a58', '#7a716e', '#958c86'),
  ember: EMBR, smoke: R('#2c282a', '#423c3e', '#5a5456', '#76706e', '#948c88'), crim: R('#120308', '#1e060c', '#2e0a14', '#40101c', '#561826', '#6e2232'),
  gold: GOLD, thorn: R('#0e0806', '#1e120a', '#321e12', '#48301c', '#5e4026'), leaf: R('#0e1a0c', '#1a2e14', '#2a4420', '#3e5c2c'),
};
const PICS = {
  doubt(C) { const P = PR2;
    C.fill(P.dusk, (x, y) => 0.95 - y / 52 + (fbm(x / 14, y / 7, 3) - 0.5) * 0.25 + (y > 22 && y < 30 ? 0.12 * Math.sin(x * 0.12 + 1) : 0)); // a grey-violet dusk, a fog bank
    for (let x = 0; x < C.w; x++) { const ht = 40 + Math.round(Math.sin(x * 0.07 + 1) * 3 + Math.sin(x * 0.19) * 1.5); for (let y = ht; y < C.h; y++) C.t(x, y, P.hill, 0.55 - (y - ht) / 40 + (fbm(x / 6, y / 4, 8) - 0.5) * 0.3, 90); } // the moor
    const post = C.poly([[48, 12], [52, 11], [53, 50], [47, 51]], P.wood, (x, y) => 0.5 + (x < 50 ? 0.12 : -0.1) + (hash(x, (y / 3) | 0, 5) - 0.5) * 0.2);
    const a1 = C.poly([[50, 15], [27, 16], [22, 20], [27, 24], [50, 23]], P.wood, (x, y) => 0.6 + (fbm(x / 4, y, 6) - 0.5) * 0.3); // WEST
    const a2 = C.poly([[50, 27], [75, 25], [80, 29], [75, 33], [50, 34]], P.wood, (x, y) => 0.55 + (fbm(x / 4, y, 7) - 0.5) * 0.3); // EAST
    const a3 = C.poly([[50, 37], [55, 38], [66, 50], [62, 52]], P.wood, 0.35); // and a broken one, hanging
    for (const [x0, y0, x1] of [[29, 20, 46], [55, 30, 72]]) for (let x = x0; x <= x1; x += 2) C.dot(x, y0 - (x % 4 === 0 ? 1 : 0), INKS[1]); // illegible lettering
    C.ink([post, a1, a2, a3]);
    const crow = C.poly([[47, 11], [49, 7], [52, 6], [54, 8], [57, 7], [55, 10], [52, 11]], P.hill, 0.15, 0); C.ink(crow); C.dot(53, 7, hx('#d8c890'));
    for (let y = 44; y < 56; y++) for (let x = 0; x < C.w; x++) if (bayer(x, y) + Math.sin(x * 0.15 + y * 0.6) * 0.3 > 0.25 - (y - 44) * 0.03) C.t(x, y, P.fog, 0.4 + (y - 44) / 30); // ground fog over the post's foot
  },
  rot(C) { const P = PR2;
    C.fill(P.mud, (x, y) => 0.55 - y / 90 + (fbm(x / 9, y / 9, 11) - 0.5) * 0.4);
    for (let x = 0; x < C.w; x++) for (let y = 46 + Math.round(Math.sin(x * 0.1) * 2); y < C.h; y++) C.t(x, y, P.soil, 0.5 - (y - 46) / 30 + (hash(x, y, 4) < 0.08 ? 0.35 : 0), 90);
    const ap = C.ell(51, 33, 17, 15, P.rot, 0.5, { taper: 0.14, cut: (x, y) => Math.hypot(x - 63, y - 22) < 6 + Math.sin(y) || (y < 21 && Math.abs(x - 52) < 4 - (y - 18)) }); // the apple, a bite gone
    for (let y = 18; y < 49; y++) for (let x = 34; x < 69; x++) { const i = C.id[y * C.w + x]; if (i !== ap) continue; const m = fbm(x / 4, y / 4, 21); if (m > 0.62) C.t(x, y, P.mold, (m - 0.62) * 6, ap); else if (m < 0.3) C.P.mix(x, y, hx('#1a0c06'), 0.5); } // mould, soft brown rot
    for (let y = 26; y < 46; y++) for (let x = 38; x < 50; x++) if (Math.hypot(x - 43, y - 36) < 6 && Math.hypot(x - 46, y - 34) > 5.2 && C.id[y * C.w + x] === ap) C.P.mix(x, y, hx('#140804'), 0.6); // a slumped dent
    const stem = C.line(52, 18, 55, 12, P.wood, 0.3, 2); const leaf = C.poly([[55, 13], [61, 9], [66, 11], [60, 15]], PR2.leaf, 0.45); C.ink([ap, stem, leaf]);
    const wm = []; for (let i = 0; i < 6; i++) wm.push(C.ell(62 + i * 1.6, 23 - Math.sin(i * 0.9) * 3, 1.5, 1.5, P.worm, 0.6 - i * 0.04, { spec: false })); C.ink(wm); C.dot(71, 19, INKC); // the worm, out of the bite
    for (const [x, y] of [[30, 12], [38, 8], [70, 6], [78, 14], [24, 20]]) { C.dot(x, y, INKC); C.dot(x + 1, y, INKC); C.dot(x, y - 1, hx('#b8c4c8')); C.dot(x + 1, y - 1, hx('#8a969a')); } // flies
    for (let i = 0; i < 4; i++) { const x = 40 + i * 6; for (let k = 0; k < 3 + i; k++) C.t(x, 49 + k, P.rot, 0.25, 0); } // the juice gone to slime
  },
  paradox(C) { const P = PR2;
    C.fill(P.night, (x, y) => 0.55 - Math.abs(y - 30) / 70 + (fbm(x / 12, y / 8, 31) - 0.5) * 0.4);
    for (let i = 0; i < 40; i++) { const x = (hash(i, 1, 9) * C.w) | 0, y = (hash(i, 2, 9) * C.h) | 0; C.dot(x, y, hash(i, 3, 9) < 0.3 ? hx('#fff4d8') : hx('#9c8cc8')); }
    const fr = [C.poly([[33, 4], [69, 4], [70, 8], [32, 8]], P.brass, 0.6), C.poly([[33, 53], [69, 53], [70, 57], [32, 57]], P.brass, 0.5), C.poly([[34, 8], [37, 8], [37, 53], [34, 53]], P.wood, 0.5), C.poly([[65, 8], [68, 8], [68, 53], [65, 53]], P.wood, 0.4)];
    const gl = C.poly([[40, 9], [62, 9], [62, 14], [55, 26], [52, 30], [55, 34], [62, 46], [62, 52], [40, 52], [40, 46], [47, 34], [50, 30], [47, 26], [40, 14]], P.glass, (x, y) => 0.4 + (x < 46 ? 0.25 : 0) - (x > 58 ? 0.12 : 0), 0.1);
    // the sand: heaped in the TOP bulb (against the glass roof), and a stream falling UPWARD from the empty bottom
    for (let y = 10; y < 22; y++) for (let x = 41; x < 62; x++) { const tri = y < 14 || Math.abs(x - 51) < (22 - y) * 0.9; if (tri && C.id[y * C.w + x] === gl) C.t(x, y, P.sand, 0.7 - (y - 10) / 18 + (x < 50 ? 0.1 : -0.05), gl); }
    for (let y = 23; y < 50; y++) { const x = 51 + (y % 3 === 0 ? 1 : 0); C.t(x, y, P.sand, 0.85 - (y - 23) / 50, gl); if (y > 40 && hash(y, 3, 2) < 0.5) C.t(x + (y % 2 ? 1 : -1) * 2, y, P.sand, 0.6, gl); }
    for (let i = 0; i < 9; i++) { const x = 44 + ((hash(i, 6, 1) * 14) | 0), y = 38 + ((hash(i, 7, 1) * 12) | 0); C.dot(x, y, hx('#f0dca0')); } // grains rising
    C.ink([...fr, gl]); for (let y = 12; y < 50; y += 3) C.dot(42, y, hx('#ecf6fa'));
    for (const [x, y] of [[22, 12], [80, 44], [18, 46], [84, 10]]) { C.dot(x, y, hx('#fff4d8')); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) C.dot(x + dx, y + dy, hx('#b4a4e0')); }
  },
  hubris(C) { const P = PR2;
    C.fill(P.day, (x, y) => 0.95 - y / 75 + Math.max(0, 0.4 - Math.hypot(x - 78, y - 10) / 40) + (fbm(x / 14, y / 6, 41) - 0.5) * 0.15);
    const sun = []; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; const r0 = 9, r1 = k % 2 ? 13 : 16; sun.push([78 + Math.cos(a) * r1, 10 + Math.sin(a) * r1], [78 + Math.cos(a + Math.PI / 12) * r0, 10 + Math.sin(a + Math.PI / 12) * r0]); }
    const s1 = C.poly(sun, P.sun, (x, y) => 0.85 - Math.hypot(x - 78, y - 10) / 40, 0.05); C.ink(s1, hx('#8a4a10'));
    for (let x = 0; x < C.w; x++) for (let y = 47 + Math.round(Math.sin(x * 0.3) * 0.7); y < C.h; y++) C.t(x, y, P.sea, 0.6 - (y - 47) / 20 + (((x + y * 3) % 9 === 0) ? 0.35 : 0), 90); // the sea, glinting
    const body = C.poly([[38, 26], [41, 24], [44, 30], [42, 33], [44, 38], [41, 39], [39, 34], [36, 31]], P.flesh, 0.55); const head = C.ell(43, 41, 2.6, 2.6, P.flesh, 0.55, { spec: false }); // falling, head first
    const w1 = C.poly([[39, 27], [28, 18], [22, 17], [26, 22], [24, 24], [30, 27], [36, 30]], P.feather, (x, y) => 0.55 + (x - 22) / 60); const w2 = C.poly([[42, 27], [50, 17], [55, 15], [53, 20], [56, 21], [48, 28]], P.feather, 0.65);
    C.ink([body, head, w1, w2]);
    for (let i = 0; i < 12; i++) { const x = 18 + hash(i, 1, 7) * 50, y = 6 + hash(i, 2, 7) * 36; const f = C.line(x, y, x + 2, y + 1, P.feather, 0.8); void f; if (i % 3 === 0) C.dot(Math.round(x + 1), Math.round(y + 3), hx('#e8a43a')); } // shed feathers, wax drops
  },
  entropy(C) { const P = PR2;
    C.fill(P.ash, (x, y) => 0.2 + y / 160 + (fbm(x / 10, y / 10, 51) - 0.5) * 0.25);
    for (let y = 30; y < C.h; y++) for (let x = 0; x < C.w; x++) { const g = Math.max(0, 0.35 - Math.hypot(x - 51, (y - 52) * 1.6) / 70); if (g > 0) C.P.mix(x, y, hx('#7a2a0c'), g); } // the last warm glow
    const hp = [[14, 61]]; for (let i = 0; i <= 16; i++) { const x = 18 + i * 4.3; const t = (x - 51) / 34; hp.push([x, 58 - (1 - t * t) * 19 + (hash(i, 2, 77) - 0.5) * 4]); } hp.push([90, 61]); const heap = C.poly(hp, P.ash, (x, y) => 0.65 - (y - 38) / 50 + (fbm(x / 3, y / 3, 52) - 0.5) * 0.4, 0.1);
    for (let i = 0; i < 46; i++) { const x = 26 + ((hash(i, 1, 3) * 54) | 0), y = 44 + ((hash(i, 2, 3) * 13) | 0); if (C.id[y * C.w + x] === heap && (y > 46 || hash(i, 4, 3) < 0.4)) { C.t(x, y, P.ember, 0.4 + hash(i, 5, 3) * 0.6, heap); if (hash(i, 6, 3) < 0.4) C.t(x + 1, y, P.ember, 0.3, heap); } } // the coals still in it
    const logs = [C.poly([[30, 50], [58, 41], [60, 45], [32, 54]], P.thorn, 0.35), C.poly([[48, 47], [74, 50], [73, 54], [46, 51]], P.thorn, 0.3)]; for (let x = 33; x < 58; x += 3) C.t(x, 50 - (x - 30) * 0.32, P.ember, 0.5, logs[0]);
    C.ink([heap, ...logs]);
    for (let y = 2; y < 40; y++) { const x = 51 + Math.sin(y * 0.28) * (3 + (40 - y) * 0.05) + Math.sin(y * 0.09) * 4; C.t(Math.round(x), y, P.smoke, 0.25 + y / 60, 0); if (y % 2) C.t(Math.round(x) + 1, y, P.smoke, 0.2 + y / 80, 0); } // one thread of smoke
    for (let i = 0; i < 9; i++) C.dot(35 + ((hash(i, 8, 2) * 32) | 0), 18 + ((hash(i, 9, 2) * 20) | 0), hash(i, 1, 2) < 0.5 ? EMBR[4] : EMBR[3]);
  },
  discord(C) { const P = PR2;
    C.fill(P.crim, (x, y) => 0.45 + Math.sin(x * 0.35 + Math.sin(y * 0.2) * 2) * 0.18 - Math.abs(x - 51) / 160 + (fbm(x / 8, y / 8, 61) - 0.5) * 0.2); // folds of a crimson drape
    const thorns = []; for (const [x0, y0, x1, y1] of [[0, 52, 34, 40], [102, 50, 70, 40], [0, 14, 30, 24], [102, 10, 74, 22]]) { thorns.push(C.line(x0, y0, x1, y1, P.wood, 0.42, 2)); for (let k = 1; k < 6; k++) { const x = x0 + (x1 - x0) * k / 6, y = y0 + (y1 - y0) * k / 6; thorns.push(C.line(x, y, x + (k % 2 ? 2 : -2), y - 3, P.wood, 0.7)); } }
    const ap = C.ell(51, 33, 15, 14, P.gold, 0.62, { taper: 0.16, cut: (x, y) => y < 23 && Math.abs(x - 51) < 4 - (y - 19) * 0.9 }); // the golden apple (a dimple at its stem)
    for (let y = 19; y < 48; y++) { const cx = 51 + Math.round(Math.sin(y * 0.8) * 1.5 + (y - 33) * 0.12); for (const x of [cx, cx + 1]) if (C.id[y * C.w + x] === ap) C.t(x, y, P.crim, x === cx ? 0.05 : 0.45, ap); } // split by a crack
    const stem = C.line(51, 20, 49, 14, P.thorn, 0.5, 2); const lf = C.poly([[49, 15], [42, 11], [38, 13], [44, 17]], P.leaf, 0.5);
    C.ink([ap, stem, lf, ...thorns]); for (const [x, y] of [[44, 28], [45, 27], [46, 26]]) C.dot(x, y, hx('#fff6d0'));
  },
};
const picCache = new Map();
/** the painted picture of a status / curse card (102 x 61 canvas), or null */
export function foulPicture(id) { if (!PICS[id]) return null; let c = picCache.get(id); if (!c) { const C = new Canvas2(); PICS[id](C); c = C.canvas(); picCache.set(id, c); } return c; }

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
    P.quantize(); const c = [60, 140]; for (let y = c[1] - 9; y <= c[1] + 9; y++) for (let x = c[0] - 9; x <= c[0] + 9; x++) { const d = Math.abs(x - c[0]) + Math.abs(y - c[1]); const h = hash(x, y, 3); if ((d === 9 || d === 8 || d === 5) && h > 0.18) P.put(x, y, RED[h < 0.4 ? 3 : 2]); }
    // (UI remake 3) a PRINTED reverse, never a blank sheet: a woodblock double rule in printer's red and sepia with a worn
    // impression, corner fleurons, and the press's device in the middle (a hatched lozenge round an apple)
    for (const [i, col] of [[6, RED[2]], [8, PARCH[1]], [10, RED[1]]]) eachRect(i, i, AW - 1 - i, AH - 1 - i, (x, y) => { if (hash(x, y, seed + i) > 0.12) P.put(x, y, col); });
    for (let x = 12; x < AW - 12; x += 3) for (const y of [8, AH - 9]) if (hash(x, y, seed) > 0.2) P.put(x, y, RED[3]); // a bead run between the rules
    const FLR = ['..r..', '.rkr.', 'rkRkr', '.rkr.', '..r..'], PAL = { r: RED[2], R: RED[4], k: PARCH[0] };
    for (const [x0, y0] of [[12, 12], [AW - 17, 12], [12, AH - 17], [AW - 17, AH - 17]]) FLR.forEach((row, j) => { for (let i = 0; i < 5; i++) { const c = PAL[row[i]]; if (c) P.put(x0 + i, y0 + j, c); } });
    const cx = 60, cy = 76; for (let y = cy - 24; y <= cy + 24; y++) for (let x = cx - 24; x <= cx + 24; x++) { const d = Math.abs(x - cx) + Math.abs(y - cy) * 0.9; const h = hash(x, y, seed + 9); if (Math.abs(d - 22) < 0.6 && h > 0.1) P.put(x, y, RED[2]); else if (Math.abs(d - 19.5) < 0.6 && h > 0.15) P.put(x, y, PARCH[1]); else if (d < 18.5 && (x + y) % 4 === 0 && h > 0.3) P.put(x, y, PARCH[3]); }
    const APL = ['....kk....', '...kgk....', '..kkgkkk..', '.krrkrrrk.', 'krhrrrrrrk', 'krhrrrrrrk', 'krrrrrrrrk', '.krrrrrrk.', '..krrrrk..', '...kkkk...'], AP = { k: PARCH[0], r: RED[3], h: RED[4], g: PARCH[2] };
    APL.forEach((row, j) => { for (let i = 0; i < 10; i++) { const c = AP[row[i]]; if (!c) continue; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) P.put(cx - 10 + i * 2 + dx, cy - 10 + j * 2 + dy, c); } });
    return; }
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
