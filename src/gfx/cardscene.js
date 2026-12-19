// LIVING PICTURES: every card's art is a small animated 3D diorama, a moving picture like a page of a wizard's
// newspaper (cards remake, user 2026-11). A data-driven SCENE KIT: each card id is a short RECIPE { set, beat, obj,
// isaac, foe, cam, ... } read by a handful of reusable BEATS (throw, drop, float, orbit, roll, topple, swing, bounce,
// burn, zap, splash, beam, wave, pull, shield, study, lever, balance, timestop) on painted SETS (orchard, temple,
// cliff, pond, storm, forge, study, night, space). Props are sharp faceted low-poly with pixel textures and clean
// cel light (MeshToon, a 3-step ramp); effects are fine diamond shards, chevrons, octagonal rings and zigzag arcs.
//  * Hand cards: pictureFor(card) -> a shared Pic per recipe (3 Forces in hand = one render). ONE shared renderer
//    (the game's), pooled render targets; visible pictures update round-robin at low resolution and frame rate (Isaac
//    and the foes are baked stop-motion figurines here: the moving-picture look); hidden ones never render.
//  * Inspect: BigPicture(card) -> the same recipe at full resolution and frame rate, with the LIVE Isaac rig.
//  * pictureStill(card, w, h) -> a canvas snapshot for flat faces (journal, menus).
import * as THREE from 'three';
import { BASICS } from '../game/data/cards.js';
import { baseOf } from '../game/combos.js';
import { gradientMap } from '../models/toon.js';
import { miniTree } from '../models/minitrees.js';

const TAU = Math.PI * 2;
const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hs = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

// ---------------------------------------------------------------- pixel textures (hand-made, cached)
const TEX = new Map();
function ptex(key, w, h, paint, { rep = null, smooth = false } = {}) {
  let t = TEX.get(key); if (t) return t; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); paint(g, w, h, rng(hs(key)));
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } TEX.set(key, t); return t;
}
const dots = (g, w, h, r, cols, n, s = 1) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(Math.floor(r() * w), Math.floor(r() * h), s, s); } };
const T = {
  apple: (k) => ptex('apple:' + k, 64, 64, (g, w, h, r) => { const P = { red: ['#8e1a1e', '#b8282a', '#d84a32', '#e8a048'], gold: ['#9a6a18', '#d8a032', '#f0cc5a', '#fff0a8'], rotten: ['#3e2e14', '#5e4a1c', '#7a6a2a', '#9a8a3a'], ghost: ['#4a5a9a', '#7a8ad8', '#a8c0ff', '#e8f0ff'], hot: ['#a8280c', '#e85a14', '#ffa030', '#ffe080'] }[k] || ['#8e1a1e', '#b8282a', '#d84a32', '#e8a048'];
    g.fillStyle = P[1]; g.fillRect(0, 0, w, h); const streak = []; for (let x = 0; x < w; x++) streak.push(Math.sin(x * 0.55) * 0.6 + Math.sin(x * 1.7 + 2) * 0.4 + (r() - 0.5) * 0.7); // vertical streaks running stem to base
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = streak[x] + Math.sin(y * 0.12 + x * 0.05) * 0.3 + (r() - 0.5) * 0.35; const top = 1 - y / h; const c = v > 0.75 ? 2 : v < -0.55 ? 0 : 1; g.fillStyle = top > 0.82 && r() < (top - 0.82) * 4 ? P[3] : P[c]; g.fillRect(x, y, 1, 1); }
    dots(g, w, h, r, [P[3], P[3], '#fff4d8'], 70); if (k === 'rotten') { dots(g, w, h, r, ['#2a1a0a', '#4a3a18'], 120, 2); for (let i = 0; i < 4; i++) { const x = Math.floor(r() * (w - 10)), y = Math.floor(r() * (h - 8)); g.fillStyle = '#2a1a0a'; g.fillRect(x, y, 8, 5); g.fillStyle = '#5a4a1c'; g.fillRect(x + 1, y + 1, 6, 3); } } }, { smooth: true }),
  stone: (k) => ptex('stone:' + k, 32, 32, (g, w, h, r) => { const P = { stone: ['#6a645a', '#8a8478', '#a8a092', '#4e4a42'], pumice: ['#a8a090', '#c8c0ae', '#e0d8c6', '#8a8272'], lodestone: ['#2a2830', '#3e3a44', '#5a5462', '#9aa0b8'], clod: ['#5a3e22', '#7a5430', '#94683a', '#5a7a2c'], lava: ['#3a1a10', '#6a2a14', '#e8581a', '#ffb040'], marble: ['#d8d0c0', '#e8e0d0', '#f4eee2', '#b8ae9c'] }[k] || ['#6a645a', '#8a8478', '#a8a092', '#4e4a42'];
    g.fillStyle = P[1]; g.fillRect(0, 0, w, h); dots(g, w, h, r, [P[0], P[2], P[2], P[3]], 300); if (k === 'pumice') dots(g, w, h, r, ['#7a7262'], 70, 2); if (k === 'marble') for (let i = 0; i < 5; i++) { let x = r() * w, y = 0; g.fillStyle = '#a89c88'; while (y < h) { g.fillRect(Math.floor(x), y, 1, 1); x += (r() - 0.5) * 2; y++; } } }),
  metal: (k) => ptex('metal:' + k, 16, 16, (g, w, h, r) => { const P = { brass: ['#7a5418', '#b8862e', '#e0b452', '#fff0b0'], iron: ['#24242a', '#3a3a42', '#56565e', '#8a8a96'], copper: ['#6a2e14', '#a8582a', '#d88a4a', '#ffd0a0'], steel: ['#5a6070', '#8a92a4', '#b8c0d0', '#f0f4ff'], gold: ['#8a5a10', '#c8902a', '#f0c850', '#fff4c0'], bronze: ['#5a3418', '#8a5a2a', '#b8843e', '#e8c080'] }[k] || ['#7a5418', '#b8862e', '#e0b452', '#fff0b0'];
    for (let y = 0; y < h; y++) { g.fillStyle = P[Math.min(3, Math.floor((1 - y / h) * 3.6))]; g.fillRect(0, y, w, 1); } dots(g, w, h, r, [P[0], P[3]], 18); }),
  wood: (k = 'oak') => ptex('wood:' + k, 32, 32, (g, w, h, r) => { const P = k === 'dark' ? ['#2e1a0e', '#4a2c16', '#62401e'] : ['#5a3a1e', '#7e5430', '#9a6c3e']; g.fillStyle = P[1]; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x++) { const v = Math.sin(x * 0.7 + r()); if (v > 0.5) { g.fillStyle = P[2]; g.fillRect(x, 0, 1, h); } } for (let i = 0; i < 40; i++) { g.fillStyle = P[0]; g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 2 + Math.floor(r() * 4)); } for (let y = 0; y < h; y += 8) { g.fillStyle = P[0]; g.fillRect(0, y, w, 1); } }),
  paper: () => ptex('paper', 16, 16, (g, w, h, r) => { g.fillStyle = '#ece2c8'; g.fillRect(0, 0, w, h); dots(g, w, h, r, ['#d8ccae', '#f6eedc'], 50); g.fillStyle = '#9a8a6a'; for (let y = 3; y < h; y += 4) g.fillRect(2, y, w - 4, 1); }),
  ground: (k) => ptex('ground:' + k, 48, 48, (g, w, h, r) => {
    const P = { grass: ['#5c6224', '#727a2c', '#8a8c36', '#a89c46', '#464a1c'], night: ['#1e2a2a', '#26362e', '#30443a', '#3e5446', '#18201e'], marble: ['#86796a', '#948674', '#a29480', '#6a5e50', '#786c5c'], rock: ['#5a4e44', '#6e6052', '#847462', '#a08c74', '#463c34'], storm: ['#2e2a34', '#3a3640', '#4a4450', '#5e5664', '#221e28'], floor: ['#4a3e36', '#5a4c42', '#6a5a4c', '#7e6c5c', '#3a302a'], wood: ['#4a2e18', '#5e3c20', '#744a2a', '#8a5c34', '#3a2412'], sand: ['#9a8a5a', '#b0a06a', '#c4b47a', '#d6c68c', '#86784c'] }[k] || ['#6a6a24', '#82802e', '#9c923a', '#b8a44a', '#5a5420'];
    g.fillStyle = P[1]; g.fillRect(0, 0, w, h); const L = (n) => { const a = []; for (let i = 0; i < n * n; i++) a.push(r()); return (x, y) => { const f = x / w * n, e = y / h * n, xi = Math.floor(f), yi = Math.floor(e), u = f - xi, v = e - yi, s2 = (t) => t * t * (3 - 2 * t); const at = (i, j) => a[((j % n + n) % n) * n + ((i % n + n) % n)]; const p = s2(u), q = s2(v); return (at(xi, yi) * (1 - p) + at(xi + 1, yi) * p) * (1 - q) + (at(xi, yi + 1) * (1 - p) + at(xi + 1, yi + 1) * p) * q; }; }; const n1 = L(4), n2 = L(9); // tileable value noise (organic, never a checkerboard)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = (n1(x, y) - 0.5) * 2.6 + (n2(x, y) - 0.5) * 1.6 + (r() - 0.5) * 0.9; g.fillStyle = P[v > 1.4 ? 3 : v > 0.6 ? 2 : v < -1.1 ? 4 : v < -0.3 ? 0 : 1]; g.fillRect(x, y, 1, 1); }
    if (k === 'marble') { g.fillStyle = P[2]; g.fillRect(0, 0, w, h); for (let ty = 0; ty < h; ty += 16) for (let tx = 0; tx < w; tx += 16) { g.fillStyle = P[Math.floor(r() * 3)]; g.fillRect(tx, ty, 16, 16); for (let i = 0; i < 3; i++) { let x = tx + r() * 16, y = ty; g.fillStyle = P[3]; while (y < ty + 16) { g.fillRect(Math.floor(x), Math.floor(y), 1, 1); x += (r() - 0.5) * 1.6; y += 1; } } } g.fillStyle = P[4]; for (let i = 0; i < w; i += 16) { g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } }
    if (k === 'floor') { g.fillStyle = P[4]; for (let i = 0; i < w; i += 16) { g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } }
    if (k === 'wood') { g.fillStyle = P[4]; for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 1); for (let i = 0; i < 10; i++) g.fillRect(Math.floor(r() * w), Math.floor(r() * 6) * 8, 1, 8); }
    if (k === 'grass' || k === 'night') { // a meadow, not a checkerboard: soft clumps (wrapped so the tile is seamless), then blades with a lit tip and a dark root
      const wrap = (x, y, ww, hh) => { for (const ox of [0, -w, w]) for (const oy of [0, -h, h]) g.fillRect(x + ox, y + oy, ww, hh); };
      g.fillStyle = P[1]; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const cx = r() * w, cy = r() * h, rw = 3 + r() * 7, rh = 2 + r() * 4; g.fillStyle = P[i % 3 === 0 ? 0 : 2]; for (let yy = -rh; yy <= rh; yy++) { const hw = Math.round(rw * Math.sqrt(1 - (yy / (rh + 0.5)) ** 2) + (r() - 0.5) * 2); wrap(Math.round(cx - hw), Math.round(cy + yy), hw * 2, 1); } }
      for (let i = 0; i < 260; i++) { const x = Math.floor(r() * w), y = Math.floor(r() * h), l = 1 + Math.floor(r() * 3); g.fillStyle = P[4]; wrap(x, y + l, 1, 1); g.fillStyle = P[r() < 0.6 ? 2 : 3]; wrap(x, y, 1, l); if (r() < 0.35) { g.fillStyle = P[3]; wrap(x + (r() < 0.5 ? -1 : 1), y + 1, 1, 1); } }
      if (k === 'grass') for (let i = 0; i < 7; i++) { const x = Math.floor(r() * w), y = Math.floor(r() * h); g.fillStyle = ['#e8d8a0', '#d89a4a', '#f0ecd8', '#c8584a'][i % 4]; wrap(x, y, 1, 1); } } }, { rep: [12, 8] }),
  water: () => ptex('water', 32, 32, (g, w, h, r) => { g.fillStyle = '#2c6a7a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const x = Math.floor(r() * w), y = Math.floor(r() * h), l = 2 + Math.floor(r() * 6); g.fillStyle = r() < 0.5 ? '#4a96a0' : '#7ac4c0'; g.fillRect(x, y, l, 1); } dots(g, w, h, r, ['#d8f4ee'], 10); }, { rep: [3, 2] }),
  brick: (k, rep = null) => ptex('brick:' + k + (rep ? rep.join('x') : ''), 64, 64, (g, w, h, r) => { const P = k === 'shelf' ? null : ['#3a2a22', '#4e3a2e', '#5e4636', '#2a1e18']; if (!P) { g.fillStyle = '#2a1a10'; g.fillRect(0, 0, w, h); for (let s = 0; s < 4; s++) { const y0 = s * 16; g.fillStyle = '#5a3a20'; g.fillRect(0, y0 + 14, w, 2); let x = 1; while (x < w - 2) { const bw = 2 + Math.floor(r() * 3), bh = 9 + Math.floor(r() * 4); g.fillStyle = ['#6a2a22', '#2e4a3a', '#7a6a3a', '#3a3a5a', '#5a3a2a', '#8a7a5a'][Math.floor(r() * 6)]; g.fillRect(x, y0 + 14 - bh, bw, bh); g.fillStyle = '#c8a84a'; g.fillRect(x, y0 + 14 - bh + 2, bw, 1); x += bw + (r() < 0.15 ? 3 : 0); } } return; }
    g.fillStyle = P[3]; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 ? -8 : 0; x < w; x += 16) { g.fillStyle = P[Math.floor(r() * 3)]; g.fillRect(x + 1, y + 1, 14, 6); } dots(g, w, h, r, [P[3]], 60); }, { rep }),
  pips: () => ptex('pips', 16, 32, (g) => { g.fillStyle = '#efe6d0'; g.fillRect(0, 0, 16, 32); g.fillStyle = '#1e1810'; g.fillRect(0, 15, 16, 2); for (const [x, y] of [[3, 3], [10, 10], [6, 6], [3, 20], [10, 20], [3, 27], [10, 27], [6, 24]]) g.fillRect(x, y, 3, 3); }),
  stripes: (k) => ptex('stripes:' + k, 4, 32, (g, w, h) => { const C = k === 'rainbow' ? ['#c83a3a', '#e8902a', '#e8d03a', '#4aa84a', '#3a7ac8', '#7a4ac8'] : ['#c8443a', '#efe2c4', '#2d6e6a', '#f2c14e']; for (let y = 0; y < h; y++) { g.fillStyle = C[Math.floor(y / (h / C.length))]; g.fillRect(0, y, w, 1); } }),
  flute: () => ptex('flute', 32, 32, (g, w, h, r) => { for (let x = 0; x < w; x++) { g.fillStyle = x % 4 === 0 ? '#a89c86' : x % 4 === 1 ? '#f2ecde' : '#dcd2be'; g.fillRect(x, 0, 1, h); } dots(g, w, h, r, ['#b8ac96'], 30); }),
  leather: (c) => ptex('leather:' + c, 16, 16, (g, w, h, r) => { g.fillStyle = c; g.fillRect(0, 0, w, h); dots(g, w, h, r, ['rgba(0,0,0,0.25)', 'rgba(255,240,220,0.12)'], 60); }),
  wicker: () => ptex('wicker', 16, 16, (g) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = ((x >> 2) + (y >> 2)) % 2 ? (y % 4 === 0 ? '#6a4a22' : '#a8803e') : (x % 4 === 0 ? '#6a4a22' : '#c49a52'); g.fillRect(x, y, 1, 1); } }),
};

// ---------------------------------------------------------------- materials + faceted geometry
const MATS = new Map();
const RAMP = () => gradientMap([0.46, 0.74, 1.0]); // clean cel terminators: three tones
function toon(key, o) { let m = MATS.get(key); if (!m) { m = new THREE.MeshToonMaterial({ gradientMap: RAMP(), ...o }); MATS.set(key, m); } return m; }
function glowM(key, color, o = {}) { let m = MATS.get('g:' + key); if (!m) { m = new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o }); MATS.set('g:' + key, m); } return m; }
const addM = (key, color, op = 1) => glowM('a:' + key + op, color, { transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
function goldM(side = THREE.FrontSide) { const k = 'gold:' + side; let m = MATS.get(k); if (m) return m;
  const tx = ptex('goldcap', 48, 48, (g, w, h) => { const C = ['#3a2208', '#6e4410', '#a8701c', '#d8a232', '#f2cc58', '#fff0a8']; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const nx = (x + 0.5) / w * 2 - 1, ny = 1 - (y + 0.5) / h * 2; const r2 = nx * nx + ny * ny; if (r2 > 1) continue; const nz = Math.sqrt(1 - r2);
      const d = Math.max(0, -0.45 * nx + 0.62 * ny + 0.64 * nz); let i = Math.min(5, Math.floor(d * 5.2 + (ny > 0.35 ? 0.6 : 0))); if (ny < -0.55) i = Math.max(0, i - 2); if (r2 > 0.86) i = Math.max(0, i - 1); g.fillStyle = C[i]; if (ny > 0.5 && nz < 0.62) g.fillStyle = '#dfe8e4'; if (d > 0.97) g.fillStyle = '#ffffff'; g.fillRect(x, y, 1, 1); } });
  m = new THREE.MeshMatcapMaterial({ matcap: tx, flatShading: true, side }); MATS.set(k, m); return m; }
function facet(geo) { const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals(); return g; }
function jitter(geo, amt, seed, sy = 1) { const r = rng(seed); const p = geo.attributes.position; const k = new Map(); for (let i = 0; i < p.count; i++) { const id = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!k.has(id)) k.set(id, [(r() - 0.5) * amt, (r() - 0.5) * amt * sy, (r() - 0.5) * amt]); const d = k.get(id); p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]); } return geo; }
const GEO = new Map(); const geoC = (key, make) => { let g = GEO.get(key); if (!g) { g = make(); GEO.set(key, g); } return g; };
const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
function mesh(geo, mat, p, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (p) p.add(m); return m; }
const box = (w, h, d) => geoC(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));

// ---------------------------------------------------------------- PROPS (sharp faceted low-poly, pixel textures)
const PROPS = {
  apple(o = {}) { const k = o.kind || 'red'; const g = new THREE.Group();
    const geo = geoC('apple2', () => facet(jitter(lathe([[0.001, -0.15], [0.03, -0.158], [0.075, -0.148], [0.118, -0.115], [0.15, -0.06], [0.168, 0.005], [0.17, 0.06], [0.155, 0.11], [0.12, 0.148], [0.072, 0.162], [0.036, 0.15], [0.012, 0.128], [0.001, 0.122]], 12), 0.004, 7)));
    const skin = k === 'gold' ? goldM() : k === 'ghost' ? toon('apple:ghost', { map: T.apple('ghost'), transparent: true, opacity: 0.45, depthWrite: false }) : k === 'hot' ? toon('apple:hot', { map: T.apple('hot'), emissive: 0x8a2a08 }) : toon('apple:' + k, { map: T.apple(k) });
    mesh(geo, skin, g); mesh(geoC('stem2', () => facet(new THREE.CylinderGeometry(0.01, 0.017, 0.11, 5).translate(0, 0.04, 0))), k === 'gold' ? goldM() : toon('stem', { color: 0x4a2e16 }), g, 0, 0.13, 0).rotation.z = 0.32;
    if (k !== 'rotten') { const lf = mesh(geoC('leaf', () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.05, 0.035); s.lineTo(0.13, 0.02); s.lineTo(0.06, -0.025); s.closePath(); return new THREE.ShapeGeometry(s); }), k === 'gold' ? goldM(THREE.DoubleSide) : toon('leaf', { color: 0x5a8a2a, side: THREE.DoubleSide }), g, 0.03, 0.175, 0); lf.rotation.set(0.3, 0.4, 0.2); }
    return g; },
  stone(o = {}) { const k = o.kind || 'stone', s = o.seed || 3; const g = new THREE.Group(); const geo = geoC('stone' + s, () => { const q = jitter(new THREE.IcosahedronGeometry(0.22, 1), 0.08, s); const p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-0.12, p.getY(i) * 0.78)); return facet(q); });
    mesh(geo, k === 'lava' ? toon('stone:lava', { map: T.stone('lava'), emissive: 0x6a1a04 }) : toon('stone:' + k, { map: T.stone(k) }), g); if (k === 'clod') { const top = mesh(geoC('clodtop', () => facet(new THREE.CylinderGeometry(0.14, 0.17, 0.05, 6))), toon('clodtop', { map: T.ground('grass') }), g, 0, 0.13, 0); top.rotation.y = 0.4; } return g; },
  weight(o = {}) { const g = new THREE.Group(); const m = o.dark ? toon('w:dark', { color: 0x2a1e3a, emissive: 0x1a0a2a }) : toon('w:iron', { map: T.metal('iron') });
    mesh(geoC('wbody', () => facet(new THREE.CylinderGeometry(0.17, 0.25, 0.3, 4).rotateY(Math.PI / 4))), m, g, 0, 0.15, 0); const hm = toon('w:handle', { map: T.metal(o.dark ? 'iron' : 'steel') });
    mesh(box(0.05, 0.12, 0.05), hm, g, -0.08, 0.36, 0); mesh(box(0.05, 0.12, 0.05), hm, g, 0.08, 0.36, 0); mesh(box(0.21, 0.05, 0.05), hm, g, 0, 0.43, 0); return g; },
  crystal(o = {}) { const g = new THREE.Group(); const c = new THREE.Color(o.color ?? 0xa8e0f0); const m = toon('cr:' + c.getHex(), { color: c, emissive: c.clone().multiplyScalar(0.25), transparent: true, opacity: 0.88 }); const r = rng(o.seed || 5);
    for (let i = 0; i < (o.n || 5); i++) { const h = 0.18 + r() * 0.26; const q = mesh(geoC('crys' + i, () => { const a = new THREE.CylinderGeometry(0.045, 0.05, h, 6); const t = new THREE.ConeGeometry(0.045, 0.07, 6); t.translate(0, h / 2 + 0.035, 0); const geo = facet(a); return mergeG([geo, facet(t)]); }), m, g, (r() - 0.5) * 0.18, h / 2, (r() - 0.5) * 0.14); q.rotation.set((r() - 0.5) * 0.9, r() * 3, (r() - 0.5) * 0.9); } return g; },
  flame(o = {}) { // licking tongues: thin faceted shards leaning out of a bright core, additive outer layers, each flickering
    const g = new THREE.Group(); const cols = o.cols || [0xc8300c, 0xf06a14, 0xffb030, 0xfff0a0]; const s = o.scale || 1; g.userData.shards = []; const oct = geoC('fl', () => new THREE.OctahedronGeometry(1, 0));
    for (let i = 0; i < 13; i++) { const ring = i < 5 ? 0 : i < 9 ? 1 : i < 12 ? 2 : 3; const c = cols[Math.min(cols.length - 1, ring)]; const a = i * 2.39996; const rr = [0.085, 0.055, 0.03, 0][ring] * s; const h = [0.2, 0.3, 0.36, 0.22][ring] * s;
      const sh = mesh(oct, ring < 2 ? addM('fla' + c, c, 0.8) : glowM('fl' + c, c), g, Math.cos(a) * rr, 0, Math.sin(a) * rr); sh.scale.set(0.05 * s * (ring === 3 ? 1.6 : 1), h, 0.05 * s * (ring === 3 ? 1.6 : 1)); sh.rotation.set(Math.sin(a) * 0.32 * (ring < 2 ? 1 : 0.4), 0, -Math.cos(a) * 0.32 * (ring < 2 ? 1 : 0.4)); sh.userData.h = h; sh.userData.ph = i * 1.7; g.userData.shards.push(sh); }
    g.userData.tick = (t) => { for (const sh of g.userData.shards) { const k = 0.72 + Math.sin(t * 13 + sh.userData.ph) * 0.2 + Math.sin(t * 29 + sh.userData.ph * 2.3) * 0.1; sh.scale.y = sh.userData.h * k; sh.position.y = sh.userData.h * k * 0.85; } }; return g; },
  droplet(o = {}) { const g = new THREE.Group(); mesh(geoC('drop', () => facet(lathe([[0.001, -0.1], [0.07, -0.08], [0.09, -0.02], [0.06, 0.05], [0.02, 0.11], [0.001, 0.14]], 6))), toon('drop' + (o.color || ''), { color: o.color || 0x4aa0c8, emissive: 0x0a2a3a, transparent: true, opacity: 0.85 }), g); return g; },
  spring(o = {}) { const g = new THREE.Group(); const geo = geoC('coil' + (o.turns || 6), () => { const n = o.turns || 6; const pts = []; for (let i = 0; i <= n * 8; i++) { const a = (i / 8) * TAU; pts.push(V(Math.cos(a) * 0.14, (i / (n * 8)) * 0.5, Math.sin(a) * 0.14)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 8, 0.022, 4, false); });
    const m = o.rainbow ? toon('coil:rb', { map: T.stripes('rainbow') }) : toon('coil', { map: T.metal('steel') }); g.userData.coil = mesh(geo, m, g); mesh(box(0.34, 0.04, 0.34), toon('w:base', { map: T.wood('dark') }), g, 0, -0.02, 0); return g; },
  lens(o = {}) { const g = new THREE.Group(); const rim = toon('lensrim', { map: T.metal('brass') }); mesh(geoC('lensring', () => facet(new THREE.TorusGeometry(0.2, 0.03, 4, 8))), rim, g);
    mesh(geoC('lensglass', () => new THREE.CylinderGeometry(0.19, 0.19, 0.02, 8).rotateX(Math.PI / 2)), toon('lensg', { color: 0xbfe8ff, transparent: true, opacity: 0.35, emissive: 0x204050 }), g); const h = mesh(box(0.05, 0.26, 0.05), toon('handle', { map: T.wood('dark') }), g, 0, -0.32, 0); void h; return g; },
  prism() { const g = new THREE.Group(); mesh(geoC('prism', () => facet(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 3))), toon('prismg', { color: 0xd8f0ff, emissive: 0x2a3a4a, transparent: true, opacity: 0.7 }), g, 0, 0.21, 0).rotation.y = 0.5; return g; },
  magnet(o = {}) { const g = new THREE.Group(); const s = new THREE.Shape(); s.moveTo(-0.2, 0.25); s.lineTo(-0.2, -0.02); for (let i = 0; i <= 6; i++) { const a = Math.PI + (i / 6) * Math.PI; s.lineTo(Math.cos(a) * 0.2, -0.02 + Math.sin(a) * 0.2); } s.lineTo(0.2, 0.25); s.lineTo(0.1, 0.25); s.lineTo(0.1, -0.02); for (let i = 6; i >= 0; i--) { const a = Math.PI + (i / 6) * Math.PI; s.lineTo(Math.cos(a) * 0.1, -0.02 + Math.sin(a) * 0.1); } s.lineTo(-0.1, 0.25); s.closePath();
    mesh(geoC('magnet', () => facet(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05))), toon('magnet' + (o.dark ? 'd' : ''), { color: o.dark ? 0x3a3640 : 0xb8302a }), g);
    for (const x of [-0.15, 0.15]) mesh(box(0.1, 0.07, 0.105), toon('mtip', { map: T.metal('steel') }), g, x, 0.23, 0); return g; },
  bell() { const g = new THREE.Group(); mesh(geoC('bell', () => facet(lathe([[0.001, 0.34], [0.08, 0.33], [0.11, 0.26], [0.13, 0.1], [0.2, 0.0], [0.22, -0.02], [0.001, -0.02]], 8))), toon('bell', { map: T.metal('bronze') }), g); mesh(box(0.06, 0.1, 0.06), toon('w:handle', { map: T.metal('steel') }), g, 0, 0.38, 0); return g; },
  fork() { const g = new THREE.Group(); const m = toon('fork', { map: T.metal('steel') }); mesh(box(0.04, 0.32, 0.04), m, g, -0.06, 0.38, 0); mesh(box(0.04, 0.32, 0.04), m, g, 0.06, 0.38, 0); mesh(box(0.16, 0.05, 0.04), m, g, 0, 0.21, 0); mesh(box(0.04, 0.22, 0.04), m, g, 0, 0.08, 0); return g; },
  horn() { const g = new THREE.Group(); mesh(geoC('horn', () => facet(lathe([[0.03, 0], [0.035, 0.2], [0.06, 0.32], [0.13, 0.4], [0.22, 0.44], [0.2, 0.45]], 8))), toon('horn', { map: T.metal('brass'), side: THREE.DoubleSide }), g).rotation.z = -Math.PI / 2; return g; },
  top() { const g = new THREE.Group(); mesh(geoC('top', () => facet(lathe([[0.001, -0.14], [0.05, -0.1], [0.16, 0.02], [0.17, 0.05], [0.1, 0.09], [0.03, 0.1], [0.025, 0.2], [0.001, 0.2]], 8))), toon('top', { map: T.stripes('top') }), g); return g; },
  ball(o = {}) { const g = new THREE.Group(); mesh(geoC('ball', () => facet(new THREE.IcosahedronGeometry(0.16, 1))), toon('ball' + (o.kind || 'brass'), { map: T.metal(o.kind || 'brass') }), g); return g; },
  boulder(o = {}) { const g = new THREE.Group(); const geo = geoC('boulder', () => facet(jitter(new THREE.IcosahedronGeometry(0.42, 1), 0.12, 21))); mesh(geo, toon('stone:rock', { map: T.stone('stone') }), g); return g; },
  planet(o = {}) { const g = new THREE.Group(); mesh(geoC('planet', () => facet(jitter(new THREE.IcosahedronGeometry(0.4, 1), 0.04, 9))), toon('planet' + (o.kind || 'moon'), { map: T.stone(o.kind === 'earth' ? 'clod' : 'marble'), emissive: o.glow ? 0x3a3a30 : 0 }), g); return g; },
  plane() { const g = new THREE.Group(); const geo = geoC('plane', () => { const P = [[0, 0, 0.3], [-0.03, 0, -0.2], [0, -0.05, -0.2], [0, 0, 0.3], [0, -0.05, -0.2], [0.03, 0, -0.2], [0, 0, 0.3], [-0.03, 0, -0.2], [-0.24, 0.03, -0.22], [0, 0, 0.3], [0.24, 0.03, -0.22], [0.03, 0, -0.2]]; const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); b.computeVertexNormals(); return b; });
    mesh(geo, toon('plane', { map: T.paper(), side: THREE.DoubleSide }), g); return g; },
  paperball() { const g = new THREE.Group(); mesh(geoC('pball', () => facet(jitter(new THREE.IcosahedronGeometry(0.12, 0), 0.07, 4))), toon('pball', { map: T.paper() }), g); return g; },
  domino() { const g = new THREE.Group(); mesh(box(0.14, 0.32, 0.05), toon('domino', { map: T.pips() }), g, 0, 0.16, 0); return g; },
  column(o = {}) { const g = new THREE.Group(); const h = o.h || 2.2; const m = toon('marble', { map: T.stone('marble') }); mesh(box(0.62, 0.1, 0.62), m, g, 0, 0.05, 0); mesh(geoC('col' + h, () => facet(new THREE.CylinderGeometry(0.22, 0.25, h, 10))), toon('flute', { map: T.flute() }), g, 0, 0.1 + h / 2, 0);
    if (!o.broken) { mesh(box(0.56, 0.08, 0.56), m, g, 0, h + 0.14, 0); mesh(box(0.66, 0.1, 0.66), m, g, 0, h + 0.23, 0); } return g; },
  tree(o = {}) { const g = miniTree(o.kind || 'olive', rng(o.seed || 3), o.s || 1.0); g.traverse((m) => { m.castShadow = false; }); return g; },
  brazier() { const g = new THREE.Group(); const m = toon('brz', { map: T.metal('bronze') }); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; const l = mesh(box(0.04, 0.5, 0.04), m, g, Math.cos(a) * 0.16, 0.24, Math.sin(a) * 0.16); l.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); }
    mesh(geoC('bowl', () => facet(lathe([[0.001, 0], [0.18, 0.02], [0.27, 0.12], [0.28, 0.16], [0.001, 0.12]], 8))), m, g, 0, 0.46, 0); for (let i = 0; i < 5; i++) mesh(geoC('coal', () => facet(new THREE.IcosahedronGeometry(0.07, 0))), glowM('coal', 0xd8481a), g, Math.cos(i * 1.3) * 0.12, 0.6, Math.sin(i * 1.3) * 0.1); return g; },
  crucible() { const g = new THREE.Group(); mesh(geoC('cruc', () => facet(lathe([[0.001, 0], [0.18, 0.0], [0.24, 0.12], [0.22, 0.32], [0.24, 0.34], [0.001, 0.3]], 8))), toon('cruc', { map: T.stone('rock'), color: 0x8a7a6a }), g); mesh(geoC('molten', () => new THREE.CylinderGeometry(0.2, 0.2, 0.02, 8)), glowM('molten', 0xffa030), g, 0, 0.32, 0); return g; },
  anvil() { const g = new THREE.Group(); const m = toon('anvil', { map: T.metal('iron') }); mesh(box(0.3, 0.2, 0.22), m, g, 0, 0.1, 0); mesh(box(0.16, 0.16, 0.16), m, g, 0, 0.28, 0); mesh(box(0.62, 0.12, 0.22), m, g, 0.06, 0.42, 0); mesh(geoC('horn4', () => facet(new THREE.ConeGeometry(0.08, 0.26, 4).rotateZ(Math.PI / 2))), m, g, -0.38, 0.43, 0); return g; },
  coil() { const g = new THREE.Group(); mesh(box(0.34, 0.08, 0.34), toon('w:base', { map: T.wood('dark') }), g, 0, 0.04, 0); mesh(box(0.06, 0.9, 0.06), toon('copper', { map: T.metal('copper') }), g, 0, 0.5, 0); const c = PROPS.spring({ turns: 7 }); c.children[1].visible = false; c.scale.set(0.8, 1.2, 0.8); c.position.y = 0.2; c.children[0].material = toon('copper', { map: T.metal('copper') }); g.add(c);
    mesh(geoC('crown', () => new THREE.OctahedronGeometry(0.1, 0)), toon('crown', { map: T.metal('brass') }), g, 0, 1.0, 0); return g; },
  lectern() { const g = new THREE.Group(); const w = toon('lect', { map: T.wood('dark') }); mesh(box(0.1, 0.9, 0.1), w, g, 0, 0.45, 0); mesh(box(0.4, 0.04, 0.3), w, g, 0, 0.02, 0); const top = mesh(box(0.56, 0.04, 0.4), w, g, 0, 0.92, 0); top.rotation.x = 0.5;
    const book = new THREE.Group(); book.position.set(0, 0.97, 0.02); book.rotation.x = 0.5; g.add(book); const pg = toon('pages', { map: T.paper() }); for (const s of [-1, 1]) { const p = mesh(box(0.24, 0.02, 0.32), pg, book, s * 0.12, 0.01, 0); p.rotation.z = -s * 0.08; mesh(box(0.25, 0.012, 0.33), toon('bcover', { map: T.leather('#5a1e1a') }), book, s * 0.125, -0.01, 0); }
    const leaf = new THREE.Group(); book.add(leaf); const lm = mesh(box(0.23, 0.006, 0.3), toon('pagesL', { map: T.paper(), side: THREE.DoubleSide }), leaf, 0.115, 0.025, 0); void lm; g.userData.leaf = leaf; return g; },
  lever() { const g = new THREE.Group(); mesh(geoC('fulcrum', () => facet(new THREE.CylinderGeometry(0.001, 0.2, 0.3, 3).rotateY(Math.PI / 6))), toon('stone:stone', { map: T.stone('stone') }), g, 0, 0.15, 0); const plank = new THREE.Group(); plank.position.y = 0.32; g.add(plank); mesh(box(2.0, 0.06, 0.2), toon('plank', { map: T.wood() }), plank); g.userData.plank = plank; return g; },
  scale() { const g = new THREE.Group(); const m = toon('scl', { map: T.metal('brass') }); mesh(box(0.5, 0.05, 0.3), toon('w:base', { map: T.wood('dark') }), g, 0, 0.025, 0); mesh(box(0.05, 1.0, 0.05), m, g, 0, 0.52, 0); const beam = new THREE.Group(); beam.position.y = 1.02; g.add(beam); mesh(box(1.3, 0.04, 0.04), m, beam);
    const pans = []; for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * 0.62, 0, 0); beam.add(p); mesh(box(0.01, 0.4, 0.01), m, p, 0, -0.2, 0); mesh(geoC('pan', () => facet(new THREE.CylinderGeometry(0.2, 0.14, 0.05, 6))), m, p, 0, -0.42, 0); pans.push(p); } g.userData.beam = beam; g.userData.pans = pans; return g; },
  bellows() { const g = new THREE.Group(); const w = toon('lect', { map: T.wood('dark') }); const top = new THREE.Group(); g.add(top); mesh(geoC('bw', () => facet(new THREE.CylinderGeometry(0.22, 0.12, 0.04, 4).rotateY(Math.PI / 4))), w, g, 0, 0.02, 0); mesh(geoC('bw', () => 0), w, top, 0, 0, 0).geometry = GEO.get('bw'); top.position.y = 0.16;
    const lea = mesh(geoC('bwl', () => facet(new THREE.CylinderGeometry(0.2, 0.11, 0.14, 4).rotateY(Math.PI / 4))), toon('bwl', { map: T.leather('#6a3a1e') }), g, 0, 0.09, 0); mesh(geoC('nozzle', () => facet(new THREE.ConeGeometry(0.04, 0.22, 4).rotateZ(-Math.PI / 2))), toon('nozzle', { map: T.metal('brass') }), g, 0.32, 0.08, 0); g.userData.top = top; g.userData.lea = lea; return g; },
  basket() { const g = new THREE.Group(); mesh(geoC('basket', () => facet(lathe([[0.001, 0], [0.2, 0.0], [0.26, 0.3], [0.25, 0.31], [0.19, 0.02], [0.001, 0.02]], 8))), toon('wicker', { map: T.wicker(), side: THREE.DoubleSide }), g); return g; },
  fireLogs() { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const l = mesh(geoC('log', () => facet(new THREE.CylinderGeometry(0.06, 0.07, 0.6, 5).rotateZ(Math.PI / 2))), toon('log', { map: T.wood('dark') }), g, 0, 0.07 + (i === 2 ? 0.1 : 0), (i - 1) * 0.12 * (i === 2 ? 0 : 1)); l.rotation.y = (i - 1) * 0.5; } const f = PROPS.flame({ scale: 1.2 }); f.position.y = 0.12; g.add(f); g.userData.tick = f.userData.tick; return g; },
  slab() { const g = new THREE.Group(); mesh(box(0.3, 1.5, 1.0), toon('slab', { map: T.brick('stone') }), g, 0, 0.75, 0); return g; },
  arrow() { const g = new THREE.Group(); mesh(box(0.7, 0.025, 0.025), toon('shaft', { map: T.wood() }), g); mesh(geoC('ahead', () => facet(new THREE.ConeGeometry(0.04, 0.12, 4).rotateZ(-Math.PI / 2))), toon('ahead', { map: T.metal('iron') }), g, 0.4, 0, 0); for (const s of [-1, 1]) mesh(box(0.14, 0.004, 0.06), toon('fletch', { color: 0xc8b89a }), g, -0.32, 0, s * 0.02).rotation.x = s * 0.6; return g; },
  wall() { const g = new THREE.Group(); mesh(new THREE.PlaneGeometry(14, 5), toon('wall', { map: T.brick('stone', [7, 2.5]) }), g, 0, 2.5, 0); return g; },
  shelf() { const g = new THREE.Group(); mesh(new THREE.PlaneGeometry(14, 5), toon('shelf', { map: T.brick('shelf', [5, 1.8]) }), g, 0, 2.5, 0); return g; },
};
function mergeG(gs) { // tiny merge for non-indexed geometries with position + normal
  let n = 0; for (const g of gs) n += g.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
  for (const g of gs) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return b;
}
const prop = (k, o) => { const f = PROPS[k] || PROPS.apple; const g = f(o || {}); g.userData.kind = k; return g; };

// ---------------------------------------------------------------- SETS: painted sky, ground, scenery, light
const SETS = {
  orchard: { sky: ['#3d74c6', '#6c9fdc', '#a9c9e6', '#dfeaee'], hills: ['#8eaa6a', '#6e9050', '#5a7a44'], ground: 'grass', fog: '#c9d8de', key: [0xfffaf2, 3.1], hemi: [0x9cc4ff, 0x6a7440, 1.35], rim: 0xe6f2ff, trees: ['olive', 'oak'], cypress: true },
  temple: { sky: ['#2f66b8', '#5a96d6', '#a6c8e6', '#dce8ee'], hills: ['#93a9b6', '#768c98', '#64787e'], ground: 'marble', fog: '#c8d6e0', key: [0xfffaf4, 2.05], hemi: [0xa8c8ff, 0x6e6658, 0.95], rim: 0xeef6ff, columns: true, ruins: true },
  cliff: { sky: ['#3e62b0', '#6e92cc', '#aabcdc', '#dfe4ec'], hills: ['#8a8aa0', '#6c6c88', '#585874'], ground: 'rock', fog: '#ccd2e0', key: [0xfff8f0, 3.1], hemi: [0xb4c8ff, 0x5e5448, 1.25], rim: 0xe0ecff, crags: true },
  pond: { sky: ['#4a80c4', '#7cb2de', '#b8d8ea', '#e2eeee'], hills: ['#7aa07e', '#5a8060', '#4a6e50'], ground: 'grass', fog: '#cddcd8', key: [0xfffaf0, 2.9], hemi: [0xa8d4ff, 0x5a6a3a, 1.35], rim: 0xd8f4ff, water: true, trees: ['oak'] },
  storm: { sky: ['#1a1a2e', '#2e2c4a', '#4a4466', '#6a5a7a'], hills: ['#3a3448', '#2e2a3a', '#24202e'], ground: 'storm', fog: '#3a3648', key: [0xb8c0ff, 2.4], hemi: [0x7a7ab8, 0x2a2030, 1.6], rim: 0x9ab8ff, crags: true, dark: true },
  forge: { sky: ['#12141c', '#1a1c26', '#242632', '#2e2e3a'], hills: null, ground: 'floor', fog: '#22242e', key: [0xf2f4ff, 2.7], hemi: [0x8a94b0, 0x2a2622, 1.15], rim: 0xc8d8ff, wall: 'wall', anvil: true, dark: true },
  study: { sky: ['#1e2028', '#2a2a32', '#36343c', '#423e44'], hills: null, ground: 'wood', fog: '#2e2c34', key: [0xf6f8ff, 2.8], hemi: [0xb8c4dc, 0x3a2e24, 1.3], rim: 0xe0eaff, wall: 'shelf' },
  night: { sky: ['#0c1028', '#18204a', '#2a3466', '#4a4a7a'], hills: ['#26304a', '#1e263a', '#161c2c'], ground: 'night', fog: '#2a3050', key: [0xb8c8ff, 2.2], hemi: [0x6a7ad0, 0x1a2030, 1.2], rim: 0xa8c0ff, stars: true, moon: true, trees: ['cypress'], dark: true },
  space: { sky: ['#06060e', '#0c0c1c', '#14142a', '#1c1a34'], hills: null, ground: null, fog: null, key: [0xfff0d8, 3.0], hemi: [0x6a6aa0, 0x1a1a2a, 0.9], rim: 0x9aa8ff, stars: true, planet: true, dark: true },
};
const SKY = new Map();
function skyTex(name) {
  if (SKY.has(name)) return SKY.get(name); const S = SETS[name]; const W = 320, H = 192; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); const r = rng(hs(name));
  const B2 = [0, 2, 3, 1]; const bay2 = (x, y) => (B2[(y & 1) * 2 + (x & 1)] + 0.5) / 4 - 0.5; const col = (s) => new THREE.Color(s); const hexOf = (C) => '#' + C.getHexString();
  const hor = Math.round(H * 0.47); const stops = S.sky.map(col);
  // the sky: a smooth painted wash from zenith to horizon, quantized in fine steps with a 2 x 2 ordered dither (clean, never noisy)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 1) { const k = Math.min(1, Math.pow(y / hor, 1.25)); const f = k * (stops.length - 1); const i = Math.min(stops.length - 2, Math.floor(f)); const d = Math.round((f - i) * 10 + bay2(x, y)) / 10; g.fillStyle = hexOf(stops[i].clone().lerp(stops[i + 1], cl(d))); g.fillRect(x, y, 1, 1); }
  const horC = stops[stops.length - 1];
  if (S.stars) for (let i = 0; i < 170; i++) { const x = Math.floor(r() * W), y = Math.floor(r() * hor * 1.05); g.fillStyle = r() < 0.2 ? '#f4ecd8' : r() < 0.5 ? '#9aa0c8' : '#5a6090'; g.fillRect(x, y, 1, 1); if (r() < 0.06) { g.fillStyle = 'rgba(240,232,210,0.55)'; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } }
  if (name === 'space') { // a muted nebula: two dusky veils (violet, slate blue) in stepped, dithered tones, with dark rifts
    const N = (sx, sy, o) => { const lat = []; for (let i = 0; i < 99; i++) lat.push(r()); const at = (i, j) => lat[((j % 9 + 9) % 9) * 11 + ((i % 11 + 11) % 11)]; return (x, y) => { const f = x / sx + o, e = y / sy, xi = Math.floor(f), yi = Math.floor(e), u = f - xi, v = e - yi, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v); return (at(xi, yi) * (1 - p) + at(xi + 1, yi) * p) * (1 - q) + (at(xi, yi + 1) * (1 - p) + at(xi + 1, yi + 1) * p) * q; }; };
    const n1 = N(70, 46, 0), n2 = N(28, 20, 3), n3 = N(40, 30, 7); const V1 = [col('#2a2244'), col('#3e3260'), col('#5a4a7a')], V2 = [col('#1e2a48'), col('#2c3e62')];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const band = Math.exp(-(((y - 70 - x * 0.22) / 46) ** 2)); const a = (n1(x, y) * 0.65 + n2(x, y) * 0.35) * band + bay2(x, y) * 0.08; const b = n3(x, y) * (1 - band * 0.6) + bay2(x, y) * 0.08;
      if (a > 0.36) { g.fillStyle = hexOf(V1[a > 0.6 ? 2 : a > 0.47 ? 1 : 0]); g.fillRect(x, y, 1, 1); } else if (b > 0.66) { g.fillStyle = hexOf(V2[b > 0.76 ? 1 : 0]); g.fillRect(x, y, 1, 1); } }
    for (let i = 0; i < 120; i++) { const x = Math.floor(r() * W), y = Math.floor(r() * H); g.fillStyle = r() < 0.25 ? '#f4ecd8' : '#a8b0d8'; g.fillRect(x, y, 1, 1); if (r() < 0.08) { g.fillStyle = 'rgba(244,236,216,0.55)'; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } } }
  if (name === 'space') for (let b = 0; b < 3; b++) { const y0 = 30 + r() * 120; for (let x = 0; x < W; x++) { const y = y0 + Math.sin(x * 0.02 + b) * 18; for (let k = 0; k < 10; k++) if (r() < 0.25) { g.fillStyle = ['rgba(120,90,150,0.22)', 'rgba(80,110,160,0.2)', 'rgba(170,120,110,0.16)'][b]; g.fillRect(x, Math.round(y + (r() - 0.5) * 26), 1, 1); } } }
  // CUMULUS: flat shadowed bases, billowing stepped tops lit from the upper left, crisp edges, a wisp trailing off (no round puffs)
  const night = name === 'night', dim = name === 'storm';
  const cumulus = (cx, by, w, h, pal) => { const n = 3 + Math.floor(r() * 3); const bu = []; for (let i = 0; i < n; i++) bu.push([cx - w * 0.42 + r() * w * 0.84, w * (0.16 + r() * 0.2), h * (0.4 + r() * 0.6)]); bu.push([cx - w * 0.08, w * 0.3, h]);
    const top = (x) => { let t = 0; for (const [bx, bw, bh] of bu) { const u = (x - bx) / bw; if (Math.abs(u) < 1) t = Math.max(t, bh * Math.pow(1 - u * u, 0.62)); } const e = Math.min(x - (cx - w / 2), cx + w / 2 - x) / (w * 0.12); return Math.round(t * cl(e, 0, 1)); };
    for (let x = Math.floor(cx - w / 2); x <= cx + w / 2; x++) { const t = top(x); if (t < 1) continue; const sl = top(x + 2) - top(x - 2); const rim = sl > 0 ? 3 : sl < -1 ? 1 : 2;
      for (let d = 0; d <= t; d++) { const y = by - t + d; const lo = t - d; g.fillStyle = d < rim ? pal[0] : lo <= 1 ? pal[3] : lo <= Math.max(2, t * 0.3) ? pal[2] : (bay2(x, y) > 0.1 && d < rim + 2 ? pal[0] : pal[1]); g.fillRect(x, y, 1, 1); } }
    g.fillStyle = pal[2]; for (let k = 0; k < 2; k++) { const ww = w * (0.35 + r() * 0.3), wx = cx + (r() < 0.5 ? -1 : 1) * w * 0.45 - ww / 2; g.fillRect(Math.round(wx), Math.round(by - k * 2 + 1), Math.round(ww), 1); } };
  if (!S.dark || night || dim) { const pal = night ? ['#5a6494', '#3e4676', '#2e3460', '#262a50'] : dim ? ['#6a6484', '#524c6a', '#423c58', '#34304a'] : name === 'cliff' ? ['#ffffff', '#e2e6f0', '#c2c8dc', '#a8b0c8'] : ['#ffffff', '#eef2f6', '#ccd8e6', '#b4c4d8'];
    const n = dim ? 7 : 4; for (let i = 0; i < n; i++) { const w = 46 + r() * 70; cumulus(16 + (i + r() * 0.8) * (W - 32) / n, Math.round(30 + r() * hor * 0.5), w, 8 + r() * 14, pal); } }
  // distant MOUNTAINS in aerial perspective: ridged peaks, a lit flank and a shaded flank, snow on the tall ones
  if (S.hills) { const m = col(S.hills[2]).lerp(horC, 0.55), ml = m.clone().lerp(col('#ffffff'), 0.22), md = m.clone().lerp(col(S.sky[1]), 0.25); const base = hor + 4; const ph = r() * 9;
    const ry = (x) => { const a = 1 - Math.abs(Math.sin(x * 0.021 + ph)), b = 1 - Math.abs(Math.sin(x * 0.047 + ph * 2.3)); return Math.round(base - 6 - (a * a * 26 + b * b * 9)); };
    for (let x = 0; x < W; x++) { const y0 = ry(x); const lit = ry(x + 1) <= y0; for (let y = y0; y < H; y++) { const snow = y - y0 < 3 && base - y0 > 26 && !dim && !night; g.fillStyle = snow ? (lit ? '#f4f6fa' : '#c4cede') : (lit && y - y0 < 14 ? (bay2(x, y) > -0.2 || y - y0 < 6 ? hexOf(ml) : hexOf(m)) : y - y0 > 14 ? hexOf(m) : hexOf(md)); g.fillRect(x, y, 1, 1); } }
    // rolling hills, each layer nearer, darker and greener, with a tree line on its crest (stepped crowns, a lit side)
    S.hills.forEach((hc, li) => { const C = col(hc).lerp(horC, 0.3 - li * 0.12), Cl = C.clone().lerp(col('#fff4d8'), 0.16), Cd = C.clone().multiplyScalar(0.8); const b0 = hor + 2 + li * 3, amp = 18 - li * 5, f = 0.012 + li * 0.01;
      const hy = (x) => Math.round(b0 - amp * (0.55 + 0.45 * Math.sin(x * f + li * 2.1 + Math.sin(x * f * 2.7) * 0.8)) - li * 2);
      for (let x = 0; x < W; x++) { const y0 = hy(x); for (let y = y0; y < H; y++) { g.fillStyle = y - y0 < 1 ? hexOf(Cl) : bay2(x, y) > 0.2 && y - y0 < 3 ? hexOf(Cl) : hexOf(C); g.fillRect(x, y, 1, 1); } }
      if (S.trees || S.cypress) { const T0 = C.clone().multiplyScalar(0.62).lerp(col('#2e4a2a'), 0.35), T1 = T0.clone().lerp(col('#c8d890'), 0.3); for (let x = Math.floor(r() * 4); x < W; x += 2 + Math.floor(r() * (li ? 4 : 7))) { if (r() < 0.25) continue; const cyp = S.cypress && r() < 0.3; const th = cyp ? 7 + Math.floor(r() * 6) : 3 + Math.floor(r() * (3 + li * 2)), tw = cyp ? 2 : 3 + Math.floor(r() * (2 + li)); const yb = hy(x + (tw >> 1)) + 1;
          for (let k = 0; k < th; k++) { const ww = cyp ? Math.max(1, Math.round(tw * (1 - k / th) + 0.6)) : Math.max(1, tw - Math.max(0, k - th + 3)); const xs = x + ((tw - ww) >> 1); g.fillStyle = hexOf(T0); g.fillRect(xs, yb - k, ww, 1); if (k > 0) { g.fillStyle = hexOf(T1); g.fillRect(xs, yb - k, 1, 1); } } } }
      if (S.columns && li === 0) { g.fillStyle = hexOf(C.clone().lerp(col('#ffffff'), 0.25)); for (let i = 0; i < 6; i++) { const x = 40 + i * 9; g.fillRect(x, b0 - 26, 3, 18); if (i === 0) g.fillRect(x - 2, b0 - 30, 6 * 9 + 2, 4); } } }); }
  if (name === 'forge' || name === 'study') { g.fillStyle = 'rgba(200,214,255,0.06)'; for (let y = 0; y < H; y++) if (y % 2 === 0) g.fillRect(0, y, W, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; SKY.set(name, t); return t;
}
function dress(S, name, big) {
  const D = SETS[name] || SETS.orchard; const sc = S.scene; sc.background = skyTex(name); if (D.fog) sc.fog = new THREE.Fog(D.fog, 10, 26); // (light aerial depth: the far field keeps its colour)
  const key = new THREE.DirectionalLight(D.key[0], D.key[1]); key.position.set(-2.5, 4.5, 3.5); sc.add(key, key.target); S.key = key;
  sc.add(new THREE.HemisphereLight(D.hemi[0], D.hemi[1], D.hemi[2])); const rim = new THREE.DirectionalLight(D.rim, 1.5); rim.position.set(3, 2.5, -3); sc.add(rim);
  if (big && S.shadows) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2, near: 0.5, far: 14 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; }
  if (D.ground) { const geo = geoC('ground', () => { const p = new THREE.PlaneGeometry(16, 11, 16, 11); p.rotateX(-Math.PI / 2); const a = p.attributes.position; const r = rng(4); for (let i = 0; i < a.count; i++) { const z = a.getZ(i); const far = cl((-z - 1) / 4); a.setY(i, (r() - 0.3) * 0.12 * far + far * far * 0.5 * (0.5 + Math.sin(a.getX(i) * 0.7) * 0.5)); } return facet(p); });
    const gr = mesh(geo, toon('ground:' + D.ground, { map: T.ground(D.ground) }), sc, 0, 0, -3); gr.receiveShadow = true; }
  const r = rng(hs(name) + 3);
  if (D.trees && !S.noTrees) D.trees.forEach((k, i) => { const t = prop('tree', { kind: k, seed: i + 2, s: k === 'cypress' ? 1.1 : 1.25 }); t.position.set(i ? -3.3 : 3.1, 0, i ? -4.6 : -3.4); sc.add(t); });
  if (D.columns) { for (const [x, z, h, b] of [[-2.9, -2.8, 2.6, 0], [2.7, -3.2, 2.6, 0], [0.9, -4.6, 1.2, 1], [-1.2, -5.2, 2.6, 0]]) { const c = prop('column', { h, broken: b }); c.position.set(x, 0, z); sc.add(c); } }
  if (D.crags) for (const [x, z, s] of [[-3.2, -3.6, 1.6], [3.3, -4.2, 2.1], [0.6, -6.0, 1.4]]) { const c = prop('boulder'); c.scale.set(s * 1.3, s * 1.9, s); c.position.set(x, s * 0.4, z); c.rotation.y = r() * 3; sc.add(c); }
  if (D.water) { const w = mesh(geoC('pondw', () => { const p = new THREE.CylinderGeometry(1.9, 1.9, 0.02, 8); return p; }), toon('pond', { map: T.water(), transparent: true, opacity: 0.92 }), sc, 0.6, 0.02, -0.6); w.scale.z = 0.55; S.water = w; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; const st = prop('stone', { seed: i + 3 }); st.scale.setScalar(0.5 + r() * 0.4); st.position.set(0.6 + Math.cos(a) * 1.95, 0.02, -0.6 + Math.sin(a) * 1.07); sc.add(st); } }
  if (D.wall) { const w = prop(D.wall); w.position.set(0, 0, -3.2); sc.add(w); if (name === 'forge') { const hs2 = new THREE.Shape(); hs2.moveTo(-0.75, 0); hs2.lineTo(0.75, 0); hs2.lineTo(0.75, 0.8); hs2.lineTo(0.35, 1.2); hs2.lineTo(-0.35, 1.2); hs2.lineTo(-0.75, 0.8); hs2.closePath(); const hg = new THREE.ShapeGeometry(hs2); mesh(hg, glowM('hearthD', 0x140806), sc, 2.4, 0, -3.17); const glow = mesh(hg, glowM('hearthG', 0xff7a28, { map: ptex('hearthgrad', 4, 32, (g, w, h) => { for (let y = 0; y < h; y++) { g.fillStyle = `rgba(255,${120 + y * 3},${40 + y},${Math.pow(y / h, 2.2)})`; g.fillRect(0, h - 1 - y, w, 1); } }, { smooth: true }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), sc, 2.4, 0, -3.15); hg.computeBoundingBox(); const uv = hg.attributes.uv; const pa = hg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, pa.getY(i) / 1.2); S.hearth = glow; const logs = prop('fireLogs'); logs.position.set(2.4, 0, -2.95); sc.add(logs); S.fireTick = logs.userData.tick; } else { const win = mesh(new THREE.PlaneGeometry(1.1, 1.5), glowM('window', 0xf8e0a8), sc, -2.4, 2.1, -3.15); void win; } }
  if (D.anvil && !S.noAnvil) { const a = prop('anvil'); a.position.set(-3.0, 0, -1.6); a.rotation.y = 0.4; sc.add(a); }
  if (D.moon) { const m = prop('planet', { glow: true }); m.scale.setScalar(1.3); m.position.set(3.6, 4.2, -9); sc.add(m); S.moon = m; }
  if (D.planet) { const p = prop('planet', { kind: 'earth' }); p.scale.setScalar(2.2); p.position.set(3.8, 2.5, -8); sc.add(p); S.planet = p; }
  if (D.ground === 'grass' || D.ground === 'night') { const tuft = toon('tuft:' + D.ground, { color: D.ground === 'night' ? 0x3a5446 : 0xb4a248, side: THREE.DoubleSide }); const tg = geoC('tuft', () => { const s = new THREE.Shape(); s.moveTo(-0.08, 0); s.lineTo(-0.05, 0.16); s.lineTo(-0.02, 0.03); s.lineTo(0.01, 0.22); s.lineTo(0.03, 0.03); s.lineTo(0.07, 0.14); s.lineTo(0.08, 0); s.closePath(); return new THREE.ShapeGeometry(s); });
    for (let i = 0; i < (big ? 40 : 16); i++) { const x = (r() - 0.5) * 8, z = 1.2 - r() * 5; if (D.water && Math.hypot((x - 0.6) / 1.9, (z + 0.6) / 1.05) < 1.15) continue; const m = mesh(tg, tuft, sc, x, 0, z); m.rotation.y = r() * 3; m.scale.setScalar(0.8 + r() * 0.8); }
    // foreground: a few tall, darker clumps close to the lens in the lower corners (a painter's repoussoir: depth, a frame for the action)
    const fg = toon('tuftF:' + D.ground, { color: D.ground === 'night' ? 0x22362e : 0x6e6a26, side: THREE.DoubleSide }); for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const m = mesh(tg, fg, sc, sd * (1.25 + r() * 0.75), -0.02, 2.4 + r() * 0.9); m.rotation.y = r() * 3; m.scale.set(2.2 + r() * 1.4, 2.4 + r() * 1.8, 2.2); } }
}

// ---------------------------------------------------------------- FX: diamond shards, chevrons, octagon rings, arcs, beams, glyphs
class Shards {
  constructor(sc, n = 56) { this.n = n; this.m = new THREE.InstancedMesh(geoC('shard', () => new THREE.OctahedronGeometry(1, 0)), glowM('shard', 0xffffff), n); this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.m.frustumCulled = false; sc.add(this.m); this.p = []; this.i = 0; this._o = new THREE.Object3D(); this._c = new THREE.Color(); for (let k = 0; k < n; k++) this.p.push({ life: 0 }); this.flush(); }
  spawn(pos, o = {}) { const p = this.p[this.i++ % this.n]; const s = o.speed ?? 1.5; p.x = pos.x; p.y = pos.y; p.z = pos.z; const a = Math.random() * TAU, e = (Math.random() - 0.3) * 1.6; p.vx = (o.vx ?? 0) + Math.cos(a) * Math.cos(e) * s * (o.spread ?? 1); p.vy = (o.vy ?? 0) + Math.abs(Math.sin(e)) * s * (o.up ?? 1); p.vz = (o.vz ?? 0) + Math.sin(a) * s * 0.5; p.life = p.max = o.life ?? 0.7 + Math.random() * 0.4; p.s = (o.size ?? 0.035) * (0.6 + Math.random() * 0.8); p.g = o.grav ?? 5; p.c = Array.isArray(o.color) ? o.color[Math.floor(Math.random() * o.color.length)] : o.color ?? 0xe8d4a0; p.r = Math.random() * 3; }
  burst(pos, n, o) { for (let k = 0; k < n; k++) this.spawn(pos, o); }
  update(dt) { for (const p of this.p) if (p.life > 0) { p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02 && p.g > 0) { p.y = 0.02; p.vy *= -0.3; p.vx *= 0.6; } p.r += dt * 6; } this.flush(); }
  flush() { const o = this._o; for (let k = 0; k < this.n; k++) { const p = this.p[k]; if (p.life > 0) { const f = Math.min(1, p.life / (p.max * 0.4)); o.position.set(p.x, p.y, p.z); o.rotation.set(p.r, p.r * 0.7, 0); o.scale.set(p.s * f, p.s * f * 1.5, p.s * f); this._c.set(p.c); } else { o.scale.setScalar(0); this._c.setRGB(0, 0, 0); } o.updateMatrix(); this.m.setMatrixAt(k, o.matrix); this.m.setColorAt(k, this._c); } this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; }
}
const chevGeo = () => geoC('chev', () => { const s = new THREE.Shape(); s.moveTo(-0.12, 0.2); s.lineTo(0.06, 0); s.lineTo(-0.12, -0.2); s.lineTo(-0.04, -0.2); s.lineTo(0.14, 0); s.lineTo(-0.04, 0.2); s.closePath(); return new THREE.ShapeGeometry(s); });
const ringGeo = () => geoC('ring8', () => new THREE.RingGeometry(0.86, 1.0, 8, 1));
class Arc { // a zigzag lightning ribbon between two points (regenerated each frame it shows)
  constructor(sc, color = 0xfff0a0, segs = 9, w = 0.035) { this.segs = segs; this.w = w; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((segs + 1) * 2 * 3), 3)); const idx = []; for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx); this.m = new THREE.Mesh(g, glowM('arc' + color, color, { side: THREE.DoubleSide })); this.m.frustumCulled = false; sc.add(this.m); }
  set(a, b, jit = 0.12) { const P = this.m.geometry.attributes.position; for (let i = 0; i <= this.segs; i++) { const u = i / this.segs; const e = i === 0 || i === this.segs ? 0 : 1; const x = a.x + (b.x - a.x) * u + (Math.random() - 0.5) * jit * e, y = a.y + (b.y - a.y) * u + (Math.random() - 0.5) * jit * e, z = a.z + (b.z - a.z) * u; P.setXYZ(i * 2, x, y - this.w, z); P.setXYZ(i * 2 + 1, x, y + this.w, z); } P.needsUpdate = true; }
}
const GLY = new Map();
function glyphMat(s, color = '#f0dca0') { const k = s + color; if (GLY.has(k)) return GLY.get(k); const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.font = '48px Alagard'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(20,12,6,0.6)'; g.fillText(s, 66, 35); g.fillStyle = color; g.fillText(s, 64, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }); GLY.set(k, m); return m; }

// ---------------------------------------------------------------- ISAAC: stop-motion figurines (hand) or the live rig (inspect)
const IMPACT = { throw: 0.6, hurl: 0.85, spin: 0.78, gravity: 0.72, timestop: 0.95, grab: 0.3, think: 0.8, cast: 0.6 };
const ISAAC = { state: 'none', P: null, poses: new Map(), gen: 0, owner: null };
export function warmCardPictures() {
  if (ISAAC.state !== 'none') return; ISAAC.state = 'loading';
  Promise.all([import('../models/minis.js'), import('../models/professor.js')]).then(async ([{ bake }, { createProfessor }]) => {
    // (no stall) the rig is stepped in time slices of a few ms, yielding a frame between them, and each pose is baked in its own frame
    const idle = () => new Promise((r) => { if (typeof requestAnimationFrame === 'function' && !document.hidden) requestAnimationFrame(() => r()); else setTimeout(r, 16); });
    await idle(); await idle(); const P = createProfessor(); ISAAC.P = P; if (P.ctrl) P.ctrl.visible = false; if (P.ghost) P.ghost.visible = false; const dt = 1 / 60;
    const step = async (s) => { let t0 = performance.now(); for (let t = 0; t < s; t += dt) { P.update(dt); if (performance.now() - t0 > 5) { await idle(); t0 = performance.now(); } } };
    const snap = async (name) => { await idle(); P.root.updateMatrixWorld(true); const parts = bake(P.root); const g = new THREE.Group(); for (const p of parts) { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = true; g.add(m); } const h = P.handWorld ? P.handWorld(1, V()) : V(0.3, 1.2, 0.2); ISAAC.poses.set(name, { g, hand: h }); ISAAC.gen++; };
    for (const f of ['satyr', 'kobalos', 'boar']) loadFig(f);
    await step(1.2); await snap('idle');
    for (const a of ['throw', 'hurl', 'spin', 'gravity', 'timestop']) { await step(1.4); const I = P.act(a, { object: true }) ?? IMPACT[a]; await step(I * 0.55); await snap(a + '_w'); await step(I * 0.45 + 0.1); await snap(a + '_s'); }
    await step(1.6); P.act('think'); await step(0.9); await snap('think'); await step(2.4);
    ISAAC.state = 'ready'; ISAAC.gen++;
  }).catch((e) => { console.warn('card pictures: isaac', e); ISAAC.state = 'failed'; });
}
class Isaac {
  constructor(S, live) { this.S = S; this.live = live; this.root = new THREE.Group(); this.root.position.set(-1.7, 0, 0.15); this.root.rotation.y = Math.PI / 2 - 0.42; S.scene.add(this.root); this.cur = null; this.clones = new Map(); this.act = null; this.t0 = 0; this.gen = -1; this._h = V(); }
  /** the act playing this loop (from loop time t0), or null for idle */
  play(act, t0 = 0.25) { this.act = act; this.t0 = t0; this.fired = false; }
  poseName(t) { const a = this.act; if (!a) return 'idle'; if (a === 'think') return t >= this.t0 ? 'think' : 'idle'; const I = IMPACT[a] ?? 0.6; if (t < this.t0) return 'idle'; if (t < this.t0 + I * 0.8) return a + '_w'; if (t < this.t0 + I + 0.55) return a + '_s'; return 'idle'; }
  step(t, dt) {
    if (this.live && ISAAC.P && ISAAC.state === 'ready') { const P = ISAAC.P; if (this.curG) { this.curG.visible = false; this.curG = null; this.cur = null; } if (ISAAC.owner !== this) { ISAAC.owner = this; this.root.add(P.root); P.root.position.set(0, 0, 0); P.root.rotation.set(0, 0, 0); this.fired = false; }
      if (this.act && !this.fired && t >= this.t0) { this.fired = true; P.act(this.act, { object: true }); } if (t < this.t0) this.fired = false; P.update(dt); return; }
    const n = this.poseName(t); const key = ISAAC.poses.has(n) ? n : ISAAC.poses.has('idle') ? 'idle' : null; if (!key) return; if (this.cur === key && this.gen === ISAAC.gen) return; this.gen = ISAAC.gen;
    if (this.curG) this.curG.visible = false; let g = this.clones.get(key); if (!g) { g = ISAAC.poses.get(key).g.clone(); this.clones.set(key, g); this.root.add(g); } g.visible = true; this.curG = g; this.cur = key;
  }
  /** the throwing hand (world) */
  hand(out = V()) { if (this.live && ISAAC.owner === this && ISAAC.P) { return ISAAC.P.handWorld(1, out); } const p = ISAAC.poses.get(this.cur || 'idle'); if (!p) return out.set(this.root.position.x + 0.35, 1.15, 0.3); this.root.updateMatrixWorld(); return out.copy(p.hand).applyMatrix4(this.root.matrixWorld); }
  release() { if (ISAAC.owner === this && ISAAC.P) { this.root.remove(ISAAC.P.root); ISAAC.owner = null; } }
}
const FIG = new Map(); const FIGP = new Map();
function loadFig(id) { if (!FIGP.has(id)) FIGP.set(id, import('../models/minis.js').then(({ figureFor }) => figureFor(id)).then((f) => { if (f) FIG.set(id, f); return f; }).catch(() => null)); return FIGP.get(id); }
class Foe {
  constructor(S, id = 'satyr') { this.S = S; this.root = new THREE.Group(); this.root.position.set(1.75, 0, -0.05); this.home = 1.75; this.root.rotation.y = -Math.PI / 2 + 0.5; S.scene.add(this.root); this.k = 0; this.v = 0; this.ready = false;
    const put = (fig) => { if (!fig || S.dead || this.ready) return; const s = 1.55 / Math.max(0.5, fig.height); const g = new THREE.Group(); for (const p of fig.guard) { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = true; g.add(m); } g.scale.setScalar(s); g.position.y = -fig.box.min.y * s; this.root.add(g); this.ready = true; };
    if (FIG.has(id)) put(FIG.get(id)); else loadFig(id).then(put); }
  hit(k = 1) { this.v += 9 * k; }
  step(dt) { for (let n = Math.ceil(dt * 60), h = dt / Math.max(1, n), i = 0; i < n; i++) { this.v += (-this.k * 90 - this.v * 11) * h; this.k += this.v * h; } this.root.position.x = this.home + this.k * 0.35; this.root.rotation.z = -this.k * 0.35; this.root.scale.y = 1 - Math.abs(this.k) * 0.08; }
}

// ---------------------------------------------------------------- BEATS (the loop of each picture; t = loop time)
const FOE_AT = V(1.6, 0.95, 0);
const arcPos = (out, a, b, u, h) => out.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + Math.sin(u * Math.PI) * h, a.z + (b.z - a.z) * u);
function objFor(R) { const o = R.obj || 'apple'; const kinds = { apple: ['apple', {}], golden: ['apple', { kind: 'gold' }], rotten: ['apple', { kind: 'rotten' }], ghost: ['apple', { kind: 'ghost' }], hot: ['apple', { kind: 'hot' }], stone: ['stone', {}], pumice: ['stone', { kind: 'pumice' }], lodestone: ['stone', { kind: 'lodestone' }], clod: ['stone', { kind: 'clod' }], lava: ['stone', { kind: 'lava' }], weight: ['weight', {}], dark: ['weight', { dark: true }] };
  const [k, o2] = kinds[o] || [o, {}]; return prop(k, o2); }
const BEATS = {
  // ---- composed close-ups (cards remake round 2: every card its own picture, the subject big and near)
  // FLING: the apple caught mid-arc in close-up, its motion smeared behind it in fading ghost copies and speed streaks
  fling: { loop: (R) => R.flat ? 2.8 : 2.2,
    init(S, R) { const os = R.os || 2.0; S.obj = objFor(R); S.obj.scale.setScalar(os); S.scene.add(S.obj); S.ghost = [];
      for (let i = 0; i < 5; i++) { const g = objFor(R); g.scale.setScalar(os * (0.94 - i * 0.07)); g.traverse((m) => { if (m.isMesh) m.material = addM('flgh' + i + (R.gc || 0), R.gc ?? 0xb83a2a, 0.22 - i * 0.04); }); S.scene.add(g); S.ghost.push(g); }
      S.streak = []; for (let i = 0; i < 7; i++) S.streak.push(mesh(box(1, 0.012, 0.012), addM('flst' + (R.gc || 0), R.sc ?? 0xfff4dc, 0.55), S.scene));
      if (R.tree) { const t = prop('tree', { kind: 'olive', seed: 5, s: 1.7 }); t.position.set(...R.tree); S.scene.add(t); }
      if (R.basket) { const b = prop('basket'); b.scale.setScalar(2.2); b.position.set(...R.basket); S.scene.add(b); for (let i = 0; i < 3; i++) { const a = prop('apple'); a.scale.setScalar(1.6); a.position.set(R.basket[0] + (i - 1) * 0.16, R.basket[1] + 0.62, R.basket[2] + (i % 2) * 0.1); S.scene.add(a); } } },
    step(S, t, dt, R) { const L = S.loop, at = (k, out) => out.set((R.x0 ?? -2.4) + k * (R.dx ?? 4.8), R.flat ? (R.y ?? 1.0) + Math.sin(k * TAU) * 0.05 : (R.y ?? 0.55) + Math.sin(k * Math.PI) * (R.h ?? 1.0), R.z ?? 0.3);
      const k = t / L; at(k, S.obj.position); S.obj.rotation.z -= dt * (R.flat ? 2 : 7); S.obj.rotation.y += dt * 2;
      S.ghost.forEach((g, i) => { at(Math.max(0, k - (i + 1) * 0.028), g.position); g.rotation.copy(S.obj.rotation); g.visible = k - (i + 1) * 0.028 > 0; });
      const nx = at(Math.min(1, k + 0.01), S._v2).sub(S.obj.position).normalize(); const ang = Math.atan2(nx.y, nx.x);
      S.streak.forEach((q, i) => { const back = 0.45 + (i % 3) * 0.3 + i * 0.05, off = (i - 3) * 0.075; q.position.copy(S.obj.position).addScaledVector(nx, -back); q.position.y += off * Math.cos(ang); q.position.x -= off * Math.sin(ang); q.scale.x = 0.35 + (i % 2) * 0.45; q.rotation.z = ang; });
      if (Math.random() < dt * 14) S.fx.spawn(S.obj.position, { color: R.mote || [0xfff0c8, 0xf0dca0], speed: 0.15, grav: 0, life: 0.5, size: 0.018 }); } },
  // SHOCK: a force strikes the apple; a shockwave runs out across the meadow, flattening the grass and lifting dust
  shock: { loop: () => 2.4,
    init(S, R) { S.obj = objFor(R); S.obj.scale.setScalar(2.0); S.scene.add(S.obj); const r = rng(11); S.bl = []; const bm = toon('blade', { color: 0x9a9238, side: THREE.DoubleSide }), bm2 = toon('blade2', { color: 0x6e6c26, side: THREE.DoubleSide });
      const bg = geoC('blade', () => { const s = new THREE.Shape(); s.moveTo(-0.05, 0); s.lineTo(-0.035, 0.2); s.lineTo(-0.012, 0.06); s.lineTo(0.004, 0.3); s.lineTo(0.02, 0.06); s.lineTo(0.045, 0.22); s.lineTo(0.05, 0); s.closePath(); return new THREE.ShapeGeometry(s); });
      for (let i = 0; i < 90; i++) { const a = r() * TAU, d = 0.4 + Math.sqrt(r()) * 2.6; const m = mesh(bg, i % 3 ? bm : bm2, S.scene, Math.cos(a) * d, 0, Math.sin(a) * d * 0.8 - 0.2); const s = 0.42 + r() * 0.4; m.scale.set(s, s * (0.8 + r() * 0.6), s); m.userData = { d, a, yaw: r() * TAU }; S.bl.push(m); }
      S.ring = mesh(ringGeo(), addM('shock', 0xfff2d4, 0.85), S.scene); S.ring.rotation.x = -Math.PI / 2; S.ring2 = mesh(ringGeo(), addM('shock2', 0xf6e2b0, 0.5), S.scene); S.ring2.rotation.y = Math.PI / 2;
      S.chev = []; for (let i = 0; i < 3; i++) { const c = mesh(chevGeo(), addM('chevS', 0xfff0c8, 0.85), S.scene); S.chev.push(c); } S._q = new THREE.Quaternion(); S._q2 = new THREE.Quaternion(); S._ax = V(); },
    step(S, t, dt, R) { const ti = 0.45, r = Math.max(0, (t - ti) * 2.6); const o = S.obj;
      if (t < ti) { o.position.set(-0.35 + (Math.random() - 0.5) * 0.02 * t, 0.5, 0.2); o.scale.set(2.0 * (1 + t * 0.25), 2.0 * (1 - t * 0.3), 2.0); }
      else { const u = t - ti; o.scale.setScalar(2.0); const e = 1 - Math.exp(-u * 3.2); o.position.set(-0.35 + e * 1.75, 0.5 + e * 0.55 + Math.sin(u * 5) * 0.03 * e, 0.2); o.rotation.z -= dt * 12 * (1 - e) - dt; /* flung, then held by the air (in reach of the eye) */ o.rotation.z -= dt * 12; if (S.once('hit')) { S.punch = 1.3; S.fx.burst(V(-0.35, 0.3, 0.2), 16, { color: [0xfff4dc, 0xf0dca0], speed: 2.4, life: 0.5, size: 0.025 }); } }
      for (const b of S.bl) { const D = b.userData; const f = Math.exp(-((D.d - r) ** 2) / 0.09) * 1.1 + (D.d < r ? 0.3 * Math.exp(-(r - D.d) * 1.5) : 0); S._ax.set(Math.sin(D.a), 0, -Math.cos(D.a)); S._q.setFromAxisAngle(S._ax, -f); S._q2.setFromAxisAngle(V(0, 1, 0), D.yaw); b.quaternion.copy(S._q).multiply(S._q2); }
      const k = cl(r / 3.2); S.ring.visible = t > ti && k < 1; S.ring.position.set(0, 0.03, -0.2); S.ring.scale.set(r, r * 0.8, r); S.ring.material.opacity = 0.85 * (1 - k);
      const k2 = cl((t - ti) / 0.5); S.ring2.visible = t > ti && k2 < 1; S.ring2.position.set(-0.2 + k2 * 0.6, 0.42, 0.2); S.ring2.scale.setScalar(0.2 + k2 * 0.9); S.ring2.material.opacity = 0.5 * (1 - k2);
      S.chev.forEach((c, i) => { const q = cl((t - ti - i * 0.07) / 0.45); c.visible = q > 0 && q < 1; c.position.set(-0.1 + q * 1.6, 0.45 + (i - 1) * 0.16, 0.25); c.scale.setScalar(1.3 - i * 0.15); c.material.opacity = 0.85 * (1 - q); });
      if (t > ti && r < 3 && Math.random() < dt * 40) { const a = Math.random() * TAU; S.fx.spawn(V(Math.cos(a) * r, 0.05, Math.sin(a) * r * 0.8 - 0.2), { color: [0xc8b48a, 0xa89a7a, 0xe8d8b0], speed: 0.4, vy: 0.9, grav: 1.5, life: 0.7, size: 0.03 }); } } },
  // GYRO: the apple spun up like a gyroscope: an axle through it, two brass gimbal rings, speed arcs whirling round
  gyro: { loop: () => 3,
    init(S, R) { const g = new THREE.Group(); g.position.set(0, 1.05, 0.15); S.scene.add(g); S.g = g; S.obj = objFor(R); S.obj.scale.setScalar(2.5); g.add(S.obj);
      const br = toon('gyro', { map: T.metal('brass') }); mesh(box(0.035, 1.5, 0.035), toon('axle', { map: T.metal('steel') }), g);
      S.r1 = mesh(geoC('gyroR1', () => facet(new THREE.TorusGeometry(0.66, 0.028, 4, 28))), br, g); S.r2 = mesh(geoC('gyroR2', () => facet(new THREE.TorusGeometry(0.76, 0.024, 4, 32))), br, g);
      S.arcs = []; for (let i = 0; i < 3; i++) { const a = mesh(geoC('spinarc', () => new THREE.TorusGeometry(0.5, 0.012, 3, 18, Math.PI * 0.7)), addM('spinarc', 0xfff0c8, 0.75), g); a.rotation.x = Math.PI / 2; a.position.y = -0.12 + i * 0.12; a.scale.setScalar(1 + i * 0.12); S.arcs.push(a); }
      const st = prop('column', { h: 0.35 }); st.scale.setScalar(1.1); st.position.set(0, 0, 0.15); S.scene.add(st); },
    step(S, t, dt) { S.obj.rotation.y = t * 16; S.g.rotation.z = Math.sin(t * TAU / 3) * 0.22; S.g.rotation.x = Math.cos(t * TAU / 3) * 0.12; S.r1.rotation.set(Math.PI / 2 + Math.sin(t * 1.3) * 0.5, t * 2.2, 0); S.r2.rotation.set(0.3, 0, t * -1.6);
      S.arcs.forEach((a, i) => { a.rotation.z = t * (11 + i * 3) + i * 2; }); if (Math.random() < dt * 10) { const a = Math.random() * TAU; S.fx.spawn(V(Math.cos(a) * 0.7, 1.05 + Math.sin(a * 3) * 0.1, 0.15 + Math.sin(a) * 0.7), { color: [0xfff0c8, 0xf0c850], speed: 0.5, grav: 0, life: 0.35, size: 0.018 }); } } },
  // PRESS: a heavy mass slams down and sinks into the ground: cracks race out, dust rolls, a shock ring
  press: { loop: () => 2.8,
    init(S, R) { const sc = (R.scale || 1) * 1.15; S.obj = objFor(R); S.obj.scale.setScalar(sc); S.scene.add(S.obj); const rad = { boulder: 0.42, weight: 0, clod: 0.22, stone: 0.22 }[R.obj] ?? 0.22; S.y1 = rad ? rad * sc * 0.72 : -0.04;
      const cm = toon('crack', { color: 0x1c140e }); const r = rng(7); S.cr = []; for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + r() * 0.4; const m = mesh(box(1, 0.012, 0.045), cm, S.scene); m.rotation.y = -a; m.userData = { a, l: 0.5 + r() * 0.9, r0: Math.max(0.2, rad * sc * 0.8 + 0.12) }; S.cr.push(m); }
      S.pit = mesh(ringGeo(), toon('pit', { color: 0x2a2018, transparent: true, opacity: 0.6, depthWrite: false }), S.scene); S.pit.rotation.x = -Math.PI / 2; S.ring = mesh(ringGeo(), addM('pring', 0xf6e8c8, 0.7), S.scene); S.ring.rotation.x = -Math.PI / 2; },
    step(S, t, dt, R) { const u = cl((t - 0.2) / 0.42); const o = S.obj; const land = u >= 1; o.position.set(0, land ? S.y1 - Math.min(0.06, (t - 0.62) * 0.3) : 3.4 - (3.4 - S.y1) * u * u, 0.1); o.rotation.y = 0.5 + (land ? 0 : t * 1.5);
      const sq = land ? 1 - 0.12 * Math.exp(-(t - 0.62) * 9) * Math.cos((t - 0.62) * 30) : 1; o.scale.y = o.scale.x * sq;
      if (land && S.once('hit')) { S.punch = 1.5; S.ringT = 0; S.fx.burst(V(0, 0.08, 0.1), R.big ? 34 : 22, { color: R.shards || [0xc8b48a, 0x8a7a5a, 0xe8d8b0], speed: 1.8, vy: 0.9, life: 0.9, size: 0.035 }); }
      const ck = land ? sm((t - 0.62) / 0.22) * (1 - sm((t - S.loop + 0.25) / 0.25)) : 0; S.cr.forEach((m) => { const D = m.userData; const l = D.l * ck; m.visible = l > 0.02; m.scale.x = l; m.position.set(Math.cos(D.a) * (D.r0 + l / 2), 0.014, 0.1 + Math.sin(D.a) * (D.r0 + l / 2)); });
      S.pit.visible = ck > 0; S.pit.position.set(0, 0.012, 0.1); S.pit.scale.setScalar(Math.max(0.01, ck * 0.75)); S.ringT = (S.ringT ?? 9) + dt; const k = cl(S.ringT / 0.55); S.ring.visible = k < 1; S.ring.position.set(0, 0.04, 0.1); S.ring.scale.setScalar(0.3 + k * 2.2); S.ring.material.opacity = 0.7 * (1 - k); } },
  // Isaac throws / hurls / spins the object at the foe; it strikes, the foe recoils, shards fly
  throw: { loop: (R) => 0.25 + (IMPACT[R.act || 'throw'] || 0.6) + 0.5 + 1.25,
    init(S, R) { S.obj = objFor(R); S.obj.scale.setScalar(R.big ? 1.2 : 1.15); S.scene.add(S.obj); S.isaac?.play(R.act || 'throw', 0.25); S.trail = []; for (let i = 0; i < 4; i++) { const q = mesh(box(0.5, 0.012, 0.012), addM('trail' + (R.fx || ''), R.fx === 'hot' ? 0xff8a30 : R.fx === 'zap' ? 0xfff0a0 : 0xf0e6d0, 0.5), S.scene); q.visible = false; S.trail.push(q); } if (R.fx === 'hot') { S.fl = prop('flame', { scale: 0.6 }); S.obj.add(S.fl); } if (R.fx === 'zap') S.arcO = new Arc(S.scene, 0xfff0a0, 6, 0.012); },
    step(S, t, dt, R) { const I = IMPACT[R.act || 'throw'] || 0.6; const tr = 0.25 + I, fd = R.act === 'hurl' ? 0.55 : 0.42, th = tr + fd; const hand = S.isaac ? S.isaac.hand(S._v1) : S._v1.set(-1.3, 1.2, 0.3); const tgt = R.target === 'basket' ? S._v2.set(1.5, 0.35, 0) : S._v2.copy(FOE_AT); const o = S.obj;
      if (t < tr) { o.visible = true; o.position.copy(hand); if (R.act === 'spin') { o.position.y += 0.18; o.rotation.y += dt * 18; } else o.rotation.y += dt * 1.5; }
      else if (t < th) { const u = (t - tr) / fd; arcPos(o.position, hand, tgt, u, R.arc ?? (R.act === 'hurl' ? 0.6 : 0.35)); o.rotation.x += dt * 9; o.rotation.z += dt * (R.act === 'spin' ? 30 : 6); S.trail.forEach((q, i) => { q.visible = true; arcPos(q.position, hand, tgt, Math.max(0, u - (i + 1) * 0.07), R.arc ?? 0.35); q.material.opacity = 0.5 - i * 0.1; q.rotation.z = Math.atan2(tgt.y - hand.y, tgt.x - hand.x) * 0.5; }); }
      else { S.trail.forEach((q) => (q.visible = false)); if (S.once('hit')) { S.foe?.hit(R.act === 'hurl' ? 1.3 : 1); S.fx.burst(tgt, R.big ? 26 : 14, { color: R.shards || [0xe8d4a0, 0xc8443a, 0xf0e6d0], speed: 2.2, life: 0.8 }); S.punch = 1; S.vy = 1.2; S.vx = -0.8; }
        S.vy -= 9 * dt; o.position.x += S.vx * dt; o.position.y = Math.max(0.15, o.position.y + S.vy * dt); if (o.position.y <= 0.15) { S.vy = Math.abs(S.vy) * 0.35; S.vx *= 0.6; } o.visible = t < S.loop - 0.15; }
      if (S.fl) S.fl.userData.tick(t); if (S.arcO) { S.arcO.m.visible = Math.random() < 0.6; S.arcO.set(S._v3.copy(o.position).add(V(-0.15, 0.1, 0)), S._v4.copy(o.position).add(V(0.15, -0.1, 0)), 0.1); } } },
  // a weight / apples / boulder falls from the sky (Isaac hand up, palm slammed down)
  drop: { loop: () => 2.6,
    init(S, R) { S.objs = []; for (let i = 0; i < (R.n || 1); i++) { const o = objFor(R); o.scale.setScalar((R.big ? 1.5 : 1.15) * (R.scale || 1)); S.scene.add(o); S.objs.push(o); } S.isaac?.play('gravity', 0.2); S.ring = mesh(ringGeo(), addM('ring', 0xf0d8a0, 0.8), S.scene); S.ring.rotation.x = -Math.PI / 2; },
    step(S, t, dt, R) { const land = 0.2 + 0.72 + 0.15; const at = S.foe ? 1.55 : 0.3; S.objs.forEach((o, i) => { const d = i * 0.18; const u = cl((t - land + 0.5 - d) / 0.5); const x = at + (i - (S.objs.length - 1) / 2) * 0.45, y1 = S.foe ? 1.55 : 0.14 * (R.scale || 1) * 1.6; o.position.set(x, 3.4 - (3.4 - y1) * u * u, 0); o.rotation.y += dt; o.visible = t > land - 0.55 + d - 0.05;
        if (u >= 1 && S.once('hit' + i)) { S.fx.burst(V(x, y1, 0), R.big ? 22 : 12, { color: R.shards || [0xc8b48a, 0x8a7a5a, 0xe8d8b0], speed: 2, life: 0.7 }); S.foe?.hit(1.2); S.punch = 1.2; S.ringT = 0; }
        if (u >= 1 && S.foe) { o.position.y = y1 + Math.max(0, (t - land - d)) * -2.2; if (o.position.y < 0.18) o.position.y = 0.18; } });
      S.ringT = (S.ringT ?? 9) + dt; const k = cl(S.ringT / 0.5); S.ring.visible = k < 1; S.ring.scale.setScalar(0.2 + k * 1.4); S.ring.position.set(at, 0.04, 0); S.ring.material.opacity = (1 - k) * 0.8; } },
  // the object hovers and turns above its place (motes rising; ghosts, flies, rising stones as the recipe says)
  float: { loop: () => 4,
    init(S, R) { S.obj = objFor(R); S.obj.scale.setScalar(R.big ? 2.4 : 2.0); S.scene.add(S.obj); S.ghosts = []; if (R.ghosts) for (let i = 0; i < 2; i++) { const g = prop('apple', { kind: 'ghost' }); g.scale.setScalar(2.0); S.scene.add(g); S.ghosts.push(g); }
      S.rise = []; if (R.rise) for (let i = 0; i < 4; i++) { const s = prop(i % 2 ? 'stone' : 'apple', { seed: i + 2 }); s.scale.setScalar(1.1); S.scene.add(s); S.rise.push(s); } if (R.ped) { const p = prop('column', { h: 0.5 }); p.scale.setScalar(1.2); S.scene.add(p); } },
    step(S, t, dt, R) { const o = S.obj; const y0 = R.water ? 0.12 : R.ped ? 1.15 : 0.75; o.position.set(R.water ? 0.6 : 0, y0 + Math.sin(t * TAU / 2) * (R.water ? 0.04 : 0.09), 0.2); o.rotation.y = t * 0.9; o.rotation.z = Math.sin(t * 1.7) * (R.water ? 0.15 : 0.06);
      if (Math.random() < dt * (R.big ? 14 : 7)) S.fx.spawn(V(o.position.x + (Math.random() - 0.5) * 0.6, o.position.y - 0.2, 0.2), { color: R.mote || [0xf0dca0, 0xfff4c8], speed: 0.2, vy: 0.5, grav: -0.2, life: 1.4, size: 0.022 });
      S.ghosts.forEach((g, i) => { const a = t * 2.2 + i * Math.PI; g.position.set(o.position.x + Math.cos(a) * 0.5, o.position.y + Math.sin(a * 1.3) * 0.1, 0.2 + Math.sin(a) * 0.3); g.rotation.y = -t; g.visible = Math.sin(t * 9 + i * 2) > -0.6; });
      S.rise.forEach((s, i) => { const u = ((t / 4) + i / 4) % 1; s.position.set(-1.6 + i * 1.05, 0.15 + u * 2.0, -0.6 + (i % 2) * 0.4); s.rotation.set(u * 3 + i, u * 4, 0); s.visible = u < 0.9; });
      if (R.flies && Math.random() < dt * 5) S.fx.spawn(V(o.position.x + (Math.random() - 0.5) * 0.4, o.position.y + 0.1, 0.3), { color: 0x1a140c, speed: 0.6, grav: 0, life: 0.8, size: 0.02 }); } },
  // satellites orbit a centre (a moon round Isaac, apples round a dark mass)
  orbit: { loop: () => 4,
    init(S, R) { if (R.path) { const pts = []; for (let i = 0; i < 64; i++) { const a = (i / 64) * TAU, rr = R.rad || 0.9; pts.push(V(0.3 + Math.cos(a) * rr, 1.0 + Math.sin(a) * rr * 0.28 + Math.sin(a * 2) * 0.05, Math.sin(a) * rr * 0.7)); } S.scene.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xc8bce8, transparent: true, opacity: 0.45 }))); }
      S.c = R.centre ? objFor({ obj: R.centre }) : null; if (S.c) { S.c.scale.setScalar(R.big ? 2.2 : 1.8); S.c.position.set(0.3, 1.0, 0); S.scene.add(S.c); } S.sat = []; for (let i = 0; i < (R.n || 3); i++) { const o = R.sat ? prop(R.sat, {}) : objFor(R); o.scale.setScalar(R.satS || 0.9); S.scene.add(o); S.sat.push(o); } },
    step(S, t, dt, R) { const cx = S.c ? 0.3 : -1.7, cy = S.c ? 1.0 : 1.1; if (S.c) S.c.rotation.y = t * 0.6; S.sat.forEach((o, i) => { const a = t * TAU / 4 * (R.spd || 1) + (i / S.sat.length) * TAU; const rr = R.rad || 0.9; o.position.set(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.28 + Math.sin(a * 2) * 0.05, Math.sin(a) * rr * 0.7); o.rotation.y = a * 2;
      if (Math.random() < dt * 8) S.fx.spawn(o.position, { color: R.mote || 0xd8c8ff, speed: 0.05, grav: 0, life: 0.6, size: 0.018 }); }); } },
  // rolling on and on (inertia): a ball crossing the floor, or a boulder gathering size into the foe
  roll: { loop: () => 3.2,
    init(S, R) { S.obj = objFor(R); S.obj.scale.setScalar(R.big ? 1.8 : 1.5); S.scene.add(S.obj); },
    step(S, t, dt, R) { const u = t / S.loop; const o = S.obj; const x = -2.6 + u * (S.foe ? 4.0 : 5.4); const rr = (R.obj === 'boulder' ? 0.42 : 0.16) * o.scale.x * (R.grow ? 0.6 + u * 0.6 : 1); if (R.grow) o.scale.setScalar(1.2 * (0.6 + u * 0.6));
      o.position.set(S.foe ? Math.min(x, 1.1) : x, R.space ? 1.0 + Math.sin(t) * 0.1 : rr, 0.15); o.rotation.z = -x / Math.max(0.1, rr); if (!R.space && Math.random() < dt * 12) S.fx.spawn(V(o.position.x - rr * 0.6, 0.04, 0.2), { color: [0xc8b48a, 0xa89a7a], speed: 0.6, up: 0.6, life: 0.5, size: 0.02 }); if (R.space && Math.random() < dt * 20) S.fx.spawn(o.position, { color: 0xd8c8ff, speed: 0.02, grav: 0, life: 1.0, size: 0.016 });
      if (S.foe && x >= 1.1 && S.once('hit')) { S.foe.hit(1.4); S.fx.burst(V(1.3, 0.6, 0), 18, { color: [0xc8b48a, 0x8a7a5a], speed: 2.2 }); S.punch = 1; } } },
  // dominoes topple in a chain, then time rewinds them
  topple: { loop: () => 3.4,
    init(S) { S.dom = []; for (let i = 0; i < 8; i++) { const d = prop('domino'); d.scale.setScalar(1.5); d.position.set(-1.9 + i * 0.5, 0, 0.1 - i * 0.04); d.rotation.y = -0.15; S.scene.add(d); S.dom.push(d); } },
    step(S, t) { S.dom.forEach((d, i) => { const ts = 0.3 + i * 0.16; const u = t < 2.4 ? cl((t - ts) / 0.22) : 1 - cl((t - 2.4 - (7 - i) * 0.06) / 0.18); d.rotation.z = -u * 1.2; if (u > 0.98 && t < 2.4 && S.once('d' + i)) { S.fx.burst(V(d.position.x + 0.3, 0.05, 0.1), 3, { color: 0xc8b48a, speed: 0.5, life: 0.4, size: 0.02 }); } }); } },
  // a pendulum swings (or a cradle clicks)
  swing: { loop: () => 2.4,
    init(S, R) { const fr = new THREE.Group(); S.scene.add(fr); const m = toon('frame', { map: T.wood('dark') }); mesh(box(0.08, 2.2, 0.08), m, fr, -0.9, 1.1, 0); mesh(box(0.08, 2.2, 0.08), m, fr, 0.9, 1.1, 0); mesh(box(1.96, 0.08, 0.1), m, fr, 0, 2.2, 0);
      S.bobs = []; const n = R.cradle ? 5 : 1; for (let i = 0; i < n; i++) { const p = new THREE.Group(); p.position.set(n > 1 ? (i - 2) * 0.27 : 0, 2.18, 0); fr.add(p); mesh(box(0.012, 1.4, 0.012), toon('string', { color: 0xd8ccb0 }), p, 0, -0.7, 0); const b = n > 1 ? prop('ball', { kind: 'steel' }) : objFor(R); b.scale.setScalar(n > 1 ? 0.85 : 1.6); b.position.y = -1.48; p.add(b); S.bobs.push(p); } },
    step(S, t, dt, R) { if (S.bobs.length > 1) { const a = Math.sin(t * TAU / 1.2); S.bobs[0].rotation.z = -Math.max(0, -a) * 0.6; S.bobs[4].rotation.z = Math.max(0, a) * -0.6 * -1; if (Math.abs(a) < 0.08 && Math.random() < 0.5) S.fx.burst(V(0, 0.72, 0), 2, { color: 0xffffff, speed: 0.4, grav: 0, life: 0.2, size: 0.015 }); } else S.bobs[0].rotation.z = Math.sin(t * TAU / 2.4) * 0.65; } },
  // an object bouncing on a spring
  bounce: { loop: () => 1.6,
    init(S, R) { S.sp = prop('spring', { rainbow: R.rainbow }); S.sp.scale.setScalar(1.8); S.sp.position.set(0, 0, 0.1); S.scene.add(S.sp); S.obj = objFor(R); S.obj.scale.setScalar(R.big ? 1.7 : 1.4); S.scene.add(S.obj); },
    step(S, t) { const u = t / S.loop; const h = Math.sin(u * Math.PI); const squash = u < 0.12 ? 1 - (0.12 - u) / 0.12 * 0.5 : u > 0.88 ? 1 - (u - 0.88) / 0.12 * 0.5 : 1; S.sp.userData.coil.scale.y = 0.55 + 0.45 * squash; S.obj.position.set(0, 0.95 * (0.55 + 0.45 * squash) + h * 1.3, 0.1); S.obj.rotation.y = t * 3; if (u < 0.02) S.fx.burst(V(0, 0.9, 0.1), 4, { color: 0xf0e6d0, speed: 0.8, life: 0.3, size: 0.02 }); } },
  // a fire burns (brazier / crucible / bellows), embers rising
  burn: { loop: () => 2,
    init(S, R) { S.base = prop(R.base || 'brazier'); S.base.scale.setScalar(1.6); S.base.position.set(0.2, 0, 0); S.scene.add(S.base); const top = R.base === 'crucible' ? 0.55 : R.base === 'bellows' ? 0.3 : 0.95; S.fl = prop('flame', { scale: R.big ? 2.2 : 2.0, cols: R.cols }); S.fl.position.set(0.2, top, 0); S.scene.add(S.fl); S.top = top;
      if (R.extra) { S.ex = objFor({ obj: R.extra }); S.ex.scale.setScalar(1.3); S.ex.position.set(0.2, top + 0.35, 0); S.scene.add(S.ex); } if (R.base === 'bellows') { S.base.position.x = -0.6; S.fl.position.x = 0.5; S.fl.position.y = 0.15; S.top = 0.15; } S.lt = new THREE.PointLight(0xff8a3a, 3, 4); S.lt.position.set(0.2, top + 0.4, 0.3); S.scene.add(S.lt); },
    step(S, t, dt, R) { S.fl.userData.tick(t); S.lt.intensity = 3 + Math.sin(t * 13) * 0.6; const fx = S.fl.position.x; if (Math.random() < dt * (R.big ? 26 : 14)) S.fx.spawn(V(fx + (Math.random() - 0.5) * 0.3, S.top + 0.3, 0), { color: R.cols ? R.cols.slice(1) : [0xffb030, 0xff6a14, 0xfff0a0], speed: 0.3, vy: 1.3, grav: -0.4, life: 0.9, size: 0.02 });
      if (S.ex) { S.ex.rotation.y = t; S.ex.position.y = S.top + 0.4 + Math.sin(t * 3) * 0.05; } if (R.base === 'bellows') { const k = Math.abs(Math.sin(t * Math.PI)); S.base.userData.top.position.y = 0.06 + k * 0.12; S.base.userData.lea.scale.y = 0.4 + k * 0.9; S.fl.scale.setScalar(0.8 + (1 - k) * 0.6); } } },
  // electricity: arcs leap between two coil pylons through the object
  zap: { loop: () => 1.6,
    init(S, R) { S.c1 = prop('coil'); S.c1.position.set(-1.2, 0, -0.1); S.c2 = prop('coil'); S.c2.position.set(1.4, 0, -0.1); for (const c of [S.c1, S.c2]) { c.scale.setScalar(1.5); S.scene.add(c); } S.obj = objFor(R); S.obj.scale.setScalar(1.5); S.scene.add(S.obj); S.arcs = [new Arc(S.scene, R.col || 0xfff0a0), new Arc(S.scene, R.col || 0xfff0a0), new Arc(S.scene, R.col2 || 0xa8d8ff, 9, 0.02)]; S.lt = new THREE.PointLight(R.col || 0xfff0a0, 0, 5); S.lt.position.set(0.1, 1.3, 0.6); S.scene.add(S.lt); },
    step(S, t, dt, R) { const o = S.obj; o.position.set(0.1, 1.25 + Math.sin(t * 4) * 0.06, 0); o.rotation.y = t * 2; const on = (t % 0.4) < 0.22; const a = V(-1.2, 1.55, -0.1), b = V(1.4, 1.55, -0.1);
      S.arcs[0].m.visible = on; S.arcs[1].m.visible = on; S.arcs[2].m.visible = Math.random() < 0.5; if (on) { S.arcs[0].set(a, o.position, 0.22); S.arcs[1].set(o.position, b, 0.22); } S.arcs[2].set(o.position.clone().add(V(-0.25, 0.2, 0.1)), o.position.clone().add(V(0.25, -0.2, 0.1)), 0.15); S.lt.intensity = on ? 4 : 0.6; if (on && Math.random() < 0.3) S.fx.spawn(o.position, { color: [R.col || 0xfff0a0, 0xffffff], speed: 1.4, life: 0.3, size: 0.02 }); } },
  // drops fall into a pool (octagonal ripples); or a hot apple quenched in a burst of steam; or ice growing
  splash: { loop: () => 2.2,
    init(S, R) { S.drops = []; for (let i = 0; i < 3; i++) { const d = R.quench ? prop('apple', { kind: 'hot' }) : prop('droplet'); d.scale.setScalar(R.quench ? 1.4 : 1.6); S.scene.add(d); S.drops.push(d); if (R.quench) break; } S.rings = []; for (let i = 0; i < 3; i++) { const r = mesh(ringGeo(), addM('wring', 0xd8f4ff, 0.7), S.scene); r.rotation.x = -Math.PI / 2; S.rings.push(r); } if (R.ice) { S.ice = prop('crystal', { color: 0xb8e4f4, n: 7 }); S.ice.position.set(0.6, 0.02, -0.4); S.scene.add(S.ice); } },
    step(S, t, dt, R) { S.drops.forEach((d, i) => { const ts = 0.2 + i * 0.5; const u = cl((t - ts) / 0.55); const x = 0.2 + i * 0.5, z = -0.4 + i * 0.2; d.position.set(x, 3 - u * u * 2.95, z); d.visible = u < 1 || R.quench; d.rotation.y = t; if (R.quench && u >= 1) { d.position.y = 0.06 - Math.min(0.3, (t - ts - 0.55) * 0.4); }
      const rr = S.rings[i] || S.rings[0]; const k = cl((t - ts - 0.55) / 0.7); if (u >= 1) { rr.visible = k < 1; rr.position.set(x, 0.05, z); rr.scale.setScalar(0.1 + k * 0.9); rr.material.opacity = 0.7 * (1 - k); if (S.once('s' + i)) { if (R.crown) S.fx.burst(V(x, 0.06, z), 18, { color: [0xbfe8ff, 0xffffff, 0x8ac8e0], speed: 0.9, vy: 2.3, grav: 6, life: 0.8, size: 0.035 }); S.fx.burst(V(x, 0.1, z), R.quench ? 26 : 8, { color: R.quench ? [0xffffff, 0xe8f0f4, 0xd8e4ec] : [0xbfe8ff, 0xffffff], speed: R.quench ? 1.0 : 1.4, vy: R.quench ? 1.6 : 0, grav: R.quench ? -0.8 : 6, life: R.quench ? 1.4 : 0.5, size: R.quench ? 0.05 : 0.025 }); } } else rr.visible = false; });
      if (S.ice) { const k = sm((t % S.loop) / 1.4); S.ice.scale.setScalar(0.4 + k * 1.6); } } },
  // sunlight through a lens (or prism / mirror) focused on the target
  beam: { loop: () => 2.6,
    init(S, R) { S.tool = prop(R.tool || 'lens'); S.tool.scale.setScalar(1.8); S.tool.position.set(-0.4, 1.35, 0.2); S.tool.rotation.y = R.tool === 'lens' ? Math.PI / 2 - 0.3 : 0.3; S.scene.add(S.tool);
      S.b1 = mesh(box(1, 0.08, 0.08), addM('beam', 0xfff4c8, 0.55), S.scene); S.bs = []; const cols = R.tool === 'prism' ? [0xc83a3a, 0xe8902a, 0xe8d03a, 0x4aa84a, 0x3a7ac8, 0x7a4ac8] : [0xfff0b0]; for (const c of cols) S.bs.push(mesh(box(1, cols.length > 1 ? 0.035 : 0.04, 0.03), addM('beam' + c, c, 0.75), S.scene)); },
    step(S, t, dt, R) { const sun = V(-2.6, 3.0, -0.4), lens = S.tool.position, tgt = S.foe ? V(1.5, 1.05, 0) : V(1.6, 0.1, 0.2); const span = (m, a, b, w = 1) => { m.position.copy(a).lerp(b, 0.5); m.scale.set(a.distanceTo(b), w, w); m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x); };
      span(S.b1, sun, lens, 1.4); const k = sm(t / 1.2); S.bs.forEach((m, i) => { const n = S.bs.length; const end = n > 1 ? V(tgt.x + 0.2, tgt.y + 0.9 - i * 0.32, tgt.z) : tgt; span(m, lens, V().copy(lens).lerp(end, k), 1); });
      S.tool.rotation.z = Math.sin(t * 1.3) * 0.05; if (k > 0.95) { if (Math.random() < dt * 22) S.fx.spawn(tgt, { color: S.bs.length > 1 ? [0xe8902a, 0x4aa84a, 0x7a4ac8] : [0xffb030, 0xff6a14, 0x8a8478], speed: 0.4, vy: 0.8, grav: -0.3, life: 0.8, size: 0.025 }); if (S.once('hit')) S.foe?.hit(0.6); } } },
  // a struck bell / fork / horn sends octagonal shock rings into the foe
  wave: { loop: () => 2.2,
    init(S, R) { S.src = prop(R.src || 'bell'); S.src.scale.setScalar(1.9); S.src.position.set(-0.7, R.src === 'horn' ? 1.0 : 0.6, 0.1); S.scene.add(S.src); if (R.src !== 'horn') { const st = prop('column', { h: 0.4 }); st.scale.setScalar(1.3); st.position.set(-0.7, 0, 0.1); S.scene.add(st); S.src.position.y = 0.95; } S.rings = []; for (let i = 0; i < 4; i++) { const r = mesh(ringGeo(), addM('swave', 0xf0e0b0, 0.8), S.scene); r.rotation.y = Math.PI / 2; S.rings.push(r); } },
    step(S, t, dt, R) { S.src.rotation.z = Math.sin(t * 30) * 0.04 * Math.max(0, 1 - t * 2); S.rings.forEach((r, i) => { const ts = i * (R.echo ? 0.45 : 0.18); const k = cl((t - ts) / 1.0); r.visible = k > 0 && k < 1; r.position.set(S.src.position.x + 0.2 + k * 2.2, S.src.position.y + 0.1, 0.1); r.scale.setScalar(0.2 + k * 0.7); r.material.opacity = (1 - k) * (R.echo && i > 1 ? 0.4 : 0.85); });
      if (t > 0.9 && S.once('hit')) S.foe?.hit(0.9); } },
  // a magnet drags iron filings and nails out of the air
  pull: { loop: () => 2.4,
    init(S, R) { S.mag = R.lode ? objFor({ obj: 'lodestone' }) : prop('magnet'); S.mag.scale.setScalar(R.lode ? 2.4 : 2.0); S.mag.position.set(-0.6, 1.05, 0.1); S.mag.rotation.z = R.lode ? 0 : -Math.PI / 2; S.scene.add(S.mag); S.bits = []; for (let i = 0; i < 9; i++) { const b = mesh(box(0.14, 0.02, 0.02), toon('nail', { map: T.metal('iron') }), S.scene); S.bits.push(b); } },
    step(S, t) { S.bits.forEach((b, i) => { const u = ((t / S.loop) + i / 9) % 1; const e = u * u; const from = V(1.6 + Math.sin(i * 3.1) * 0.4, 0.3 + (i % 3) * 0.5, -0.3 + (i % 2) * 0.5); b.position.copy(from).lerp(V(-0.2, 1.05 + Math.sin(i) * 0.12, 0.1), e); b.rotation.z = Math.atan2(1.05 - from.y, -0.2 - from.x) + Math.sin(t * 9 + i) * 0.3 * (1 - e); b.visible = u < 0.97; }); S.mag.rotation.y = Math.sin(t * 2) * 0.1; } },
  // a wall rises; an arrow shatters on it (or rebounds into the foe: Reaction)
  shield: { loop: () => 2.6,
    init(S, R) { S.wall = R.arch ? archProp() : prop(R.wallKind || 'slab'); S.wall.position.set(-0.6, 0, 0.1); S.scene.add(S.wall); S.arrow = prop('arrow'); S.arrow.rotation.y = Math.PI; S.arrow.scale.setScalar(1.3); S.scene.add(S.arrow); S.isaac?.play('timestop', 0.0); },
    step(S, t, dt, R) { const rise = sm(t / 0.5); S.wall.position.y = (rise - 1) * 1.6; S.wall.scale.x = 1; const a = S.arrow; const ts = 0.7, hit = 1.15; if (t < ts) a.visible = false; else if (t < hit) { a.visible = true; const u = (t - ts) / (hit - ts); a.position.set(1.4 - u * 1.85, 1.0, 0.1); a.rotation.set(0, Math.PI, 0); }
      else { if (S.once('hit')) { S.fx.burst(V(-0.4, 1.0, 0.1), 14, { color: [0xd8c8a8, 0x8a7a5a, 0xf0e6d0], speed: 1.8 }); S.punch = 0.7; } if (R.reflect) { const u = cl((t - hit) / 0.35); a.position.set(-0.45 + u * 1.95, 1.0, 0.1); a.rotation.set(0, 0, 0); if (u >= 1 && S.once('hit2')) { S.foe?.hit(1); S.fx.burst(FOE_AT, 10, { color: 0xc8443a, speed: 1.6 }); } a.visible = u < 1; } else { a.position.y -= dt * 2; a.rotation.z += dt * 6; a.visible = a.position.y > 0.1; } } } },
  // Isaac at a lectern: pages flip, equations rise like steam
  study: { loop: () => 3.2,
    init(S, R) { S.lec = prop('lectern'); S.lec.scale.setScalar(1.5); S.lec.position.set(0.3, 0, 0.1); S.lec.rotation.y = -0.5; S.scene.add(S.lec); S.isaac?.play('think', 0.3); S.gl = []; const words = R.glyphs || ['F=ma', 'Δv', 'm·v', '∑F', 'g']; words.forEach((w, i) => { const m = mesh(geoC('glyph', () => new THREE.PlaneGeometry(0.5, 0.25)), glyphMat(w), S.scene); S.gl.push(m); });
      if (R.paper) { S.balls = []; for (let i = 0; i < 3; i++) { const b = prop('paperball'); b.scale.setScalar(1.2); S.scene.add(b); S.balls.push(b); } const bk = prop('basket'); bk.scale.setScalar(1.6); bk.position.set(1.7, 0, 0.2); S.scene.add(bk); } },
    step(S, t, dt, R) { const lf = S.lec.userData.leaf; const u = (t % 0.8) / 0.8; lf.rotation.z = -sm(u) * Math.PI; S.gl.forEach((m, i) => { const k = ((t / S.loop) + i / S.gl.length) % 1; m.position.set(0.3 + Math.sin(i * 2.1 + k * 3) * 0.6, 1.6 + k * 1.3, 0.2 + Math.cos(i) * 0.2); m.material.opacity = Math.sin(k * Math.PI); m.scale.setScalar(0.7 + k * 0.5); });
      if (S.balls) S.balls.forEach((b, i) => { const ts = 0.4 + i * 0.8; const v = cl((t - ts) / 0.6); b.visible = v > 0 && v < 1; arcPos(b.position, V(0.5, 1.5, 0.2), V(1.7, 0.4, 0.2), v, 0.7); b.rotation.x = t * 5; }); } },
  // a weight drops on a lever and catapults the apple at the foe
  lever: { loop: () => 2.6,
    init(S, R) { S.lv = prop('lever'); S.lv.position.set(-0.6, 0, 0.1); S.scene.add(S.lv); S.w = prop('weight'); S.w.scale.setScalar(1.3); S.scene.add(S.w); S.obj = objFor(R); S.obj.scale.setScalar(1.3); S.scene.add(S.obj); },
    step(S, t, dt) { const p = S.lv.userData.plank; const drop = cl((t - 0.3) / 0.35); const th = drop < 1 ? -0.28 : Math.min(0.28, -0.28 + (t - 0.65) * 7); p.rotation.z = th; const sn = Math.sin(th);
      const ly = 0.32 + sn * -1.0 + 0.16, ry = 0.32 + sn * 1.0 + 0.14; S.w.position.set(-1.55, drop < 1 ? 2.8 - drop * drop * (2.8 - ly) : ly, 0.1); const right = S._v1.set(0.35, ry, 0.1);
      const fly = cl((t - 0.72) / 0.6); if (fly <= 0) S.obj.position.copy(right); else { arcPos(S.obj.position, right, FOE_AT, fly, 1.0); S.obj.rotation.z += dt * 8; } S.obj.visible = fly < 1; if (drop >= 1 && S.once('thud')) S.fx.burst(V(-1.55, ly, 0.1), 6, { color: 0xc8b48a, speed: 0.8 }); if (fly >= 1 && S.once('hit')) { S.foe?.hit(1); S.fx.burst(FOE_AT, 12, { color: [0xc8443a, 0xf0e6d0] }); } } },
  // a balance scale weighing apples against a weight, settling into equilibrium
  balance: { loop: () => 3,
    init(S, R) { S.sc = prop('scale'); S.sc.scale.setScalar(1.4); S.sc.position.set(0.1, 0, 0.1); S.scene.add(S.sc); const [l, r] = S.sc.userData.pans; const w = prop('weight'); w.position.y = -0.4; l.add(w); for (let i = 0; i < 3; i++) { const a = prop('apple'); a.position.set((i - 1) * 0.12, -0.28 + (i === 1 ? 0.1 : 0), 0); r.add(a); } },
    step(S, t) { const a = Math.sin(t * 3.2) * 0.3 * Math.exp(-t * 0.9); S.sc.userData.beam.rotation.z = a; for (const p of S.sc.userData.pans) p.rotation.z = -a; if (t > 2.0 && Math.random() < 0.15) S.fx.spawn(V(0.1, 1.55, 0.2), { color: 0xfff4c8, speed: 0.3, grav: 0, life: 0.4, size: 0.02 }); } },
  // Isaac stops time: the apple hangs mid-flight inside a turning octagonal dial
  timestop: { loop: () => 3.2,
    init(S, R) { S.obj = objFor(R); S.obj.scale.setScalar(1.5); S.scene.add(S.obj); S.isaac?.play('timestop', 0.2); S.dial = new THREE.Group(); S.scene.add(S.dial); const rm = mesh(ringGeo(), addM('dial', 0xf0dca0, 0.8), S.dial); void rm; for (let i = 0; i < 12; i++) { const tk = mesh(box(0.03, 0.12, 0.01), addM('tick', 0xf0dca0, 0.9), S.dial); const a = (i / 12) * TAU; tk.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0); tk.rotation.z = a + Math.PI / 2; } S.hand1 = mesh(box(0.03, 0.55, 0.01), addM('hand', 0xfff4d0, 0.9), S.dial); S.hand1.geometry = geoC('handg', () => new THREE.BoxGeometry(0.03, 0.55, 0.01).translate(0, 0.27, 0)); },
    step(S, t, dt) { const I = 0.95, tf = 0.2 + I; const u = cl((t - 0.2) / I); S.obj.position.set(-1.0 + u * 1.6, 1.0 + Math.sin(u * Math.PI) * 0.4, 0.1); const frozen = t > tf; if (!frozen) S.obj.rotation.z += dt * 6; S.dial.position.copy(S.obj.position); S.dial.position.z += 0.05; const k = sm((t - tf) / 0.3) * (1 - sm((t - S.loop + 0.4) / 0.35)); S.dial.scale.setScalar(Math.max(0.001, k * 0.9)); S.dial.rotation.z = -t * 0.4; S.hand1.rotation.z = -t * 3; if (frozen && Math.random() < dt * 16) S.fx.spawn(S.obj.position, { color: 0xf0dca0, speed: 0.6, grav: 0, life: 0.5, size: 0.015 }); } },
};
function archProp() { const g = new THREE.Group(); const m = toon('stone:marble', { map: T.stone('marble') }); for (let i = 0; i < 7; i++) { const a = Math.PI - (i / 6) * Math.PI; const b = mesh(box(0.3, 0.26, 0.4), i === 3 ? toon('keystone', { map: T.metal('gold') }) : m, g, Math.cos(a) * 0.7, 0.6 + Math.sin(a) * 0.7, 0); b.rotation.z = a - Math.PI / 2; } for (const x of [-0.7, 0.7]) mesh(box(0.3, 0.6, 0.4), m, g, x, 0.3, 0); return g; }

// ---------------------------------------------------------------- RECIPES: every card is a short line
const R = {
  apple: { set: 'orchard', beat: 'fling', obj: 'apple', x0: -1.4, dx: 2.6, h: 0.85, tree: [-1.9, 0, -1.8], basket: [1.35, 0, -0.5], view: [[-0.35, 1.1, 3.2], [0.15, 1.15, 0]] },
  force: { set: 'orchard', beat: 'shock', obj: 'apple', view: [[-0.1, 0.95, 3.2], [0.25, 0.45, -0.2]] },
  mass: { set: 'temple', beat: 'press', obj: 'weight', scale: 2.3, view: [[1.2, 1.15, 3.1], [0, 0.5, 0]] },
  motion: { set: 'pond', beat: 'fling', obj: 'apple', flat: 1, y: 0.55, z: 0.5, mote: [0xd8f4ff, 0xffffff], view: [[0.4, 0.75, 3.0], [0, 0.5, 0]] },
  stone: { set: 'cliff', beat: 'press', obj: 'boulder', scale: 1.35, shards: [0x8a8478, 0xa8a092, 0xe8d8b0], view: [[-1.25, 1.05, 3.7], [0, 0.55, 0]] },
  water: { set: 'pond', beat: 'splash', crown: 1, view: [[0.95, 0.95, 2.4], [0.6, 0.45, -0.4]] }, spark: { set: 'storm', beat: 'zap', obj: 'apple', view: [[0.15, 1.5, 3.3], [0.1, 1.2, 0]] }, heat: { set: 'forge', beat: 'burn', extra: 'apple', view: [[0.55, 1.15, 2.5], [0.2, 1.0, 0]] },
  gravity: { set: 'space', beat: 'orbit', centre: 'planet', obj: 'apple', n: 3, rad: 1.2, satS: 1.3, path: 1, mote: 0xe8dcc0, view: [[0.3, 1.85, 3.8], [0.3, 0.95, 0]] },
  rotation: { set: 'temple', beat: 'throw', obj: 'top', act: 'spin', isaac: 1, foe: 'satyr' },
  inertia: { set: 'temple', beat: 'roll', obj: 'ball' }, lens: { set: 'orchard', beat: 'beam', tool: 'lens', foe: 'satyr' },
  spring: { set: 'study', beat: 'bounce', obj: 'apple' }, friction: { set: 'forge', beat: 'roll', obj: 'lava', cam: 'mid' },
  pendulum: { set: 'temple', beat: 'swing', obj: 'weight', view: [[0.6, 1.3, 4.6], [0, 1.15, 0]] }, lever: { set: 'orchard', beat: 'lever', obj: 'apple', foe: 'satyr' },
  magnet: { set: 'forge', beat: 'pull' }, buoyancy: { set: 'pond', beat: 'float', obj: 'apple', water: 1, cam: 'close' },
  pressure: { set: 'cliff', beat: 'drop', obj: 'weight', scale: 2.2, n: 1 }, sound: { set: 'temple', beat: 'wave', src: 'bell', foe: 'satyr' },
  earth: { set: 'orchard', beat: 'press', obj: 'clod', scale: 2.6, shards: [0x7a5430, 0x5a7a2c, 0xc8b48a], view: [[1.0, 1.05, 3.5], [0, 0.5, 0]] }, echo: { set: 'night', beat: 'wave', src: 'fork', echo: 1, foe: 'satyr' },
  looking_glass: { set: 'temple', beat: 'beam', tool: 'lens', foe: 'satyr' }, resonance: { set: 'study', beat: 'swing', cradle: 1, view: [[0.5, 1.1, 3.2], [0, 0.95, 0]] },
  catalyst: { set: 'forge', beat: 'burn', extra: 'lava', cols: [0x2a8a6a, 0x4ac89a, 0xa8f0c8, 0xf0fff0] }, amplifier: { set: 'temple', beat: 'wave', src: 'horn', foe: 'boar' },
  keystone: { set: 'temple', beat: 'shield', arch: 1 }, domino: { set: 'study', beat: 'topple', cam: 'mid' },
  superposition: { set: 'night', beat: 'float', obj: 'apple', ghosts: 1, mote: [0xa8c0ff, 0xe8f0ff], cam: 'close' },
  golden_apple: { set: 'temple', beat: 'float', obj: 'golden', ped: 1, mote: [0xfff0a8, 0xf0c850], cam: 'close' },
  rotten_apple: { set: 'orchard', beat: 'float', obj: 'rotten', flies: 1, mote: [0x8a9a3a, 0x5a6a2a], cam: 'close' },
  pumice: { set: 'pond', beat: 'float', obj: 'pumice', water: 1, cam: 'close' }, lodestone: { set: 'storm', beat: 'pull', lode: 1 },
  ice: { set: 'night', beat: 'splash', ice: 1 }, antigravity: { set: 'night', beat: 'float', obj: 'apple', rise: 1, mote: [0xb8a8ff, 0xe8e0ff] },
  dark_matter: { set: 'space', beat: 'orbit', centre: 'dark', obj: 'stone', n: 4, mote: 0xa880ff, rad: 1.1 },
  brute_force: { set: 'cliff', beat: 'throw', obj: 'stone', act: 'hurl', isaac: 1, foe: 'boar', arc: 0.2, shards: [0x8a8478, 0xc8443a, 0xe8d8b0] },
  torque: { set: 'temple', beat: 'throw', obj: 'top', act: 'spin', isaac: 1, foe: 'boar' },
  momentum: { set: 'cliff', beat: 'roll', obj: 'boulder', grow: 1, foe: 'kobalos' },
  plasma: { set: 'storm', beat: 'zap', obj: 'hot', col: 0xd8a8ff, col2: 0xffa0d8 },
  prism: { set: 'temple', beat: 'beam', tool: 'prism' }, slinky: { set: 'study', beat: 'bounce', obj: 'apple', rainbow: 1 },
  spin: { set: 'pond', beat: 'gyro', obj: 'apple', view: [[0.4, 1.3, 2.7], [0.05, 0.95, 0]] },
  notebook: { set: 'study', beat: 'study', isaac: 1 }, hypothesis: { set: 'study', beat: 'study', isaac: 1, glyphs: ['?', 'if…', 'then', '∴', 'H₀'] },
  recycle: { set: 'study', beat: 'study', isaac: 1, paper: 1, glyphs: ['↺', '?'] }, scratchpad: { set: 'study', beat: 'study', isaac: 1, paper: 1, glyphs: ['x+y', '÷', '√2'] },
  paper_plane: { set: 'orchard', beat: 'throw', obj: 'plane', isaac: 1, foe: 'satyr', arc: 0.7 },
  equilibrium: { set: 'temple', beat: 'balance' }, impulse: { set: 'orchard', beat: 'bounce', obj: 'apple' },
  bulwark: { set: 'cliff', beat: 'shield', isaac: 1 }, third_reaction: { set: 'temple', beat: 'shield', reflect: 1, isaac: 1, foe: 'satyr' },
  bellows: { set: 'forge', beat: 'burn', base: 'bellows' }, crucible: { set: 'forge', beat: 'burn', base: 'crucible', extra: 'golden' },
  quench: { set: 'forge', beat: 'splash', quench: 1, noAnvil: 1 },
  // the Laws of nature (powers)
  first_law: { set: 'space', beat: 'fling', obj: 'apple', flat: 1, y: 1.0, gc: 0x8a78d8, sc: 0xd8d0ff, mote: [0xd8c8ff, 0xb8a8ff], view: [[0.2, 1.15, 3.0], [0, 1.0, 0]] }, third_law: { set: 'temple', beat: 'shield', reflect: 1, isaac: 1, foe: 'satyr' },
  gravitation: { set: 'orchard', beat: 'drop', obj: 'apple', n: 3, isaac: 1 }, calculus: { set: 'study', beat: 'study', isaac: 1, glyphs: ['∫', 'dx', 'dy/dt', 'lim', '∞'] },
  thermo: { set: 'forge', beat: 'burn', extra: 'hot' }, orbit: { set: 'night', beat: 'orbit', isaac: 1, sat: 'planet', satS: 0.42, n: 1, rad: 1.0 },
};
const CAMS = { prop: [V(-0.25, 1.2, 3.8), V(0.05, 0.92, 0)], wide: [V(-0.45, 1.0, 4.9), V(-0.12, 0.9, 0)], mid: [V(-0.3, 1.18, 5.35), V(-0.06, 0.82, 0)], close: [V(0.15, 1.15, 3.4), V(0.15, 0.85, 0)] };
function moveRecipe(mv) { const a = mv?.art || {}; const at = mv?.attack || {}; const ids = (mv?.comps || []).map((c) => baseOf(c.id)); const core = baseOf(a.core || 'apple');
  const act = mv?.special?.law || at.persist || ids.includes('inertia') ? 'timestop' : a.falling || at.fall ? 'gravity' : a.spin || at.hits > 1 ? 'spin' : (a.heavy || 0) >= 1 || ['stone', 'earth', 'bulwark', 'keystone', 'lodestone', 'pumice'].includes(core) ? 'hurl' : 'throw';
  const obj = core === 'stone' || core === 'earth' ? (a.hot ? 'lava' : 'stone') : core === 'mass' ? 'weight' : core === 'rotation' ? 'top' : core === 'inertia' ? 'ball' : a.core === 'golden_apple' ? 'golden' : a.core === 'rotten_apple' ? 'rotten' : a.hot ? 'hot' : 'apple';
  const set = a.hot ? 'forge' : a.electric ? 'storm' : act === 'timestop' ? 'night' : act === 'gravity' ? 'cliff' : ({ stone: 'cliff', earth: 'cliff', mass: 'temple', golden_apple: 'temple', rotation: 'pond', water: 'pond' }[core] || 'orchard');
  if (act === 'timestop') return { set, beat: 'timestop', obj, isaac: 1 }; if (act === 'gravity') return { set, beat: 'drop', obj, isaac: 1, foe: 'satyr' };
  return { set, beat: 'throw', obj, act, isaac: 1, foe: 'satyr', fx: a.hot ? 'hot' : a.electric ? 'zap' : null }; }
export function recipeKey(card, move) { if (card?.type === 'move' || (move && card?.type !== 'basic')) return 'mv:' + (move?.key || card?.name || 'x'); if (card?.type === 'power') return card.id; const id = card?.petrified ? 'stone' : card?.id; return R[id] ? id : R[BASICS[id]?.mutantOf] ? BASICS[id].mutantOf : 'apple'; }
function recipeOf(card, move) { const k = recipeKey(card, move); return k.startsWith('mv:') ? moveRecipe(move) : R[k] || R.apple; }

// ---------------------------------------------------------------- the stage
class Stage {
  constructor(rec, big = false) {
    this.rec = { ...rec, big }; this.big = big; this.flags = new Set(); this.scene = new THREE.Scene(); this.t = 0; this.punch = 0; this._v1 = V(); this._v2 = V(); this._v3 = V(); this._v4 = V(); this.shadows = big && (window.__game?.engine?.quality || 'high') !== 'low'; this.noTrees = rec.noTrees; this.noAnvil = rec.noAnvil;
    dress(this, rec.set, big); this.fx = new Shards(this.scene, big ? 96 : 48);
    if (rec.isaac) this.isaac = new Isaac(this, big); if (rec.foe) this.foe = new Foe(this, rec.foe); this.camK = big && rec.cam === 'close' ? 1.35 : 1;
    const B = BEATS[rec.beat] || BEATS.throw; this.B = B; this.loop = B.loop(this.rec); B.init(this, this.rec);
    if (rec.chev) { this.chev = []; for (let i = 0; i < 3; i++) { const c = mesh(chevGeo(), addM('chev', 0xf0dca0, 0.85), this.scene); c.visible = false; this.chev.push(c); } }
    const C = rec.view ? [V(...rec.view[0]), V(...rec.view[1])] : CAMS[rec.cam || (rec.isaac || rec.foe ? 'wide' : 'prop')] || CAMS.wide; this.cam = new THREE.PerspectiveCamera(30, 5 / 3, 0.1, 40); this.l0 = C[1].clone(); this.c0 = C[0].clone().sub(this.l0).multiplyScalar(this.camK).add(this.l0); this.cam.position.copy(this.c0); this.cam.lookAt(this.l0);
    this.scene.traverse((o) => { if (o.isMesh) { o.receiveShadow = this.shadows; if (!this.shadows) o.castShadow = false; } });
    this.step(0.001);
  }
  /** true the first time per loop (hit flags) */
  once(k) { if (this.flags.has(k)) return false; this.flags.add(k); return true; }
  get complete() { return (!this.isaac || ISAAC.state === 'ready' || ISAAC.state === 'failed') && (!this.foe || this.foe.ready); }
  step(dt) {
    dt = Math.min(0.25, dt); let t = this.t + dt; if (t >= this.loop) { t %= this.loop; if (this.isaac) this.isaac.fired = false; this.flags.clear(); } this.t = t;
    this.isaac?.step(t, dt); this.B.step(this, t, dt, this.rec); this.foe?.step(dt); this.fx.update(dt);
    if (this.chev) this.chev.forEach((c, i) => { const k = cl((t - 0.25 - (IMPACT.hurl - 0.2) - i * 0.08) / 0.4); c.visible = k > 0 && k < 1; c.position.set(-1.0 + k * 2.4, 1.05 + (i - 1) * 0.12, 0.2); c.scale.setScalar(1.2 - i * 0.2); c.material.opacity = 0.85 * (1 - k); });
    if (this.water) this.water.material.map.offset.x = (this.t * 0.03) % 1; if (this.hearth) this.hearth.material.opacity = 0.75 + Math.sin(this.t * 9) * 0.12; this.fireTick?.(this.t);
    this.punch = Math.max(0, this.punch - dt * 4); const p = this.punch * this.punch; const T0 = performance.now() / 1000;
    this.cam.position.copy(this.c0); this.cam.position.x += Math.sin(T0 * 0.3) * (this.big ? 0.35 : 0.12) + (Math.random() - 0.5) * p * 0.08; this.cam.position.y += Math.sin(T0 * 0.23) * 0.06 + (Math.random() - 0.5) * p * 0.06; this.cam.position.z -= p * 0.25; this.cam.lookAt(this.l0);
  }
  render(R, rt) { const prev = R.getRenderTarget(), tm = R.toneMapping, ac = R.autoClear, sh = R.shadowMap.enabled; R.setRenderTarget(rt); R.toneMapping = THREE.NoToneMapping; R.autoClear = true; R.shadowMap.enabled = this.shadows; try { R.render(this.scene, this.cam); } finally { R.setRenderTarget(prev); R.toneMapping = tm; R.autoClear = ac; R.shadowMap.enabled = sh; } }
  dispose() { this.dead = true; this.isaac?.release(); const keep = new Set(GEO.values()); this.scene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh && o.geometry && !keep.has(o.geometry) && !o.geometry.userData?.shared && !o.parent?.name?.startsWith('tree')) { let fig = false; for (let p = o.parent; p; p = p.parent) if (p === this.foe?.root || p === this.isaac?.root) fig = true; if (!fig) o.geometry.dispose(); } }); }
}

// ---------------------------------------------------------------- the picture pool (hand cards) + scheduler
let ENG = null; const PICS = new Map(); const RTS = [];
const qual = () => ENG?.quality || 'high';
const picSize = () => (qual() === 'low' ? [160, 96] : qual() === 'medium' ? [240, 144] : [320, 192]); // (the face shader pixels it on a grid twice the frame's)
function takeRT(w, h) { const i = RTS.findIndex((r) => r.width === w && r.height === h); if (i >= 0) return RTS.splice(i, 1)[0]; const rt = new THREE.WebGLRenderTarget(w, h, { samples: 0 }); rt.texture.minFilter = THREE.LinearFilter; rt.texture.generateMipmaps = false; return rt; }
function giveRT(rt) { if (RTS.length < 12) RTS.push(rt); else rt.dispose(); }
class Pic {
  constructor(key, rec) { this.key = key; this.rec = rec; this.refs = 0; this.stage = null; this.rt = null; this.wantF = -9; this.hot = 0; this.live = true; this.last = -9; this.acc = 0; this.rendered = false; this.final = false; this.idle = 0; }
  get tex() { return this.rendered ? this.rt.texture : null; }
  /** a visible card asks for this picture this frame (hot: hovered / held; live false: a still, drawn once) */
  request(hot = false, live = true) { this.wantF = ENG ? ENG.frame : 0; this.hot = Math.max(this.hot, hot ? 1 : 0); if (live) this.live = true; }
  release() { this.refs = Math.max(0, this.refs - 1); }
}
/** the shared living picture of a card (refcounted; call pic.release() when the card goes) */
export function pictureFor(card, move) { const key = recipeKey(card, move); let p = PICS.get(key); if (!p) { p = new Pic(key, recipeOf(card, move)); PICS.set(key, p); } p.refs++; return p; }
export function initCardPictures(engine) { if (ENG) return; ENG = engine; engine.add({ update: (dt, t, rdt) => pump(rdt ?? dt) }); }
function pump(dt) {
  if (!ENG || ENG.contextLost) return; const now = performance.now() / 1000; const F = ENG.frame; const due = []; const low = qual() === 'low';
  for (const [k, p] of PICS) {
    p.acc += dt; const wanted = p.wantF >= F - 1 && p.refs > 0;
    if (!wanted) { p.idle += dt; if (p.idle > (p.refs ? 20 : 4) && (p.stage || p.rt)) { p.stage?.dispose(); p.stage = null; if (p.rt) giveRT(p.rt); p.rt = null; p.rendered = false; p.final = false; } if (!p.refs && p.idle > 30) PICS.delete(k); continue; }
    p.idle = 0; const fps = p.hot ? (low ? 12 : 24) : low ? 6 : qual() === 'medium' ? 9 : 12; const still = !p.live && p.final;
    if (still) { if (p.stage) { p.stage.dispose(); p.stage = null; } continue; } // a finished still keeps only its picture
    if (!p.stage || now - p.last >= 1 / fps || (p.stage && !p.final && p.stage.complete)) due.push(p);
  }
  due.sort((a, b) => (a.stage ? 1 : 0) - (b.stage ? 1 : 0) || a.last - b.last); let budget = low ? 1 : 2; let builds = 1;
  for (const p of due) { if (budget <= 0) break; if (!p.stage) { if (builds-- <= 0) continue; try { p.stage = new Stage(p.rec, false); } catch (e) { console.warn('card picture', p.key, e); PICS.delete(p.key); continue; } if (!p.rt) { const [w, h] = picSize(); p.rt = takeRT(w, h); } p.acc = 0.3; }
    p.stage.step(p.live ? p.acc : 0.3 + p.stage.loop * 0.35); p.acc = 0; p.stage.render(ENG.renderer, p.rt); p.rendered = true; if (p.stage.complete) p.final = true; p.last = now; budget--; }
  for (const [, p] of PICS) { p.hot = 0; p.live = false; }
}

// ---------------------------------------------------------------- the inspect: full resolution, full frame rate, the live rig
export class BigPicture {
  constructor(card, move, w = 960, h = 576) { this.stage = new Stage(recipeOf(card, move), true); const ms = (ENG?.quality || 'high') === 'low' ? 0 : 4; this.rt = new THREE.WebGLRenderTarget(w, h, { samples: ms }); this.rt.texture.minFilter = THREE.LinearFilter; this.rt.texture.generateMipmaps = false; this.stage.cam.aspect = w / h; this.stage.cam.updateProjectionMatrix(); this.tex = this.rt.texture; if (ISAAC.state === 'none') warmCardPictures(); }
  update(dt) { if (!ENG) return; this.stage.step(dt); this.stage.render(ENG.renderer, this.rt); }
  dispose() { this.stage.dispose(); this.rt.dispose(); }
}

// ---------------------------------------------------------------- stills for flat faces (journal, menus)
const STILLS = new Map(); const BUD = { t: 0, n: 0 };
/** a canvas snapshot of a card's picture (null without a renderer); cached, re-shot once its figurines are ready */
export function pictureStill(card, move, w = 240, h = 144) {
  const key = recipeKey(card, move) + '|' + w + 'x' + h; const c = STILLS.get(key); if (c && c.final) return c.canvas; const R0 = ENG?.renderer; if (!R0) return c?.canvas || null;
  const now = performance.now(); if (now - BUD.t > 250) { BUD.t = now; BUD.n = 0; } if (BUD.n++ >= 12) return c?.canvas || null; // a budget: a long list never hitches
  let S; try { S = new Stage(recipeOf(card, move), false); } catch (e) { return null; } S.cam.aspect = w / h; S.cam.updateProjectionMatrix(); S.step(S.loop * 0.42);
  const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace; let canvas = null;
  try { S.render(R0, rt); const px = new Uint8Array(w * h * 4); R0.readRenderTargetPixels(rt, 0, 0, w, h, px); canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; const g = canvas.getContext('2d'); const img = g.createImageData(w, h); for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255; g.putImageData(img, 0, 0); }
  catch (e) { canvas = null; } finally { rt.dispose(); S.dispose(); }
  if (canvas) canvas.userData = { final: S.complete }; STILLS.set(key, { canvas, final: S.complete }); return canvas;
}
export { recipeOf };
