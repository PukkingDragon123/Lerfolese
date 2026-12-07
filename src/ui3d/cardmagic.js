// CARD MAGIC (cards pass, 2026-12): the enchantment shared by every card form. Rarity is still the object (paper leaf,
// leather folio, grimoire, indigo spell vellum); this layer makes each one more precious than the last:
//  * ILLUMINATION: a per-form ornament plan on the 120 x 168 art grid (gilt rules, pointille dots, fleurons with lapis /
//    vermilion hearts, star flecks on the spell vellum) painted INTO the face as pixel art, plus a matching MASK texture
//    the face shader reads: R = gold leaf that glints as the card tilts (a view-dependent sparkle, no bloom), G = the
//    order of a script / rune cell along its path, B = what it is (script that writes itself in on a folio, tooled runes
//    that pulse and crawl round a grimoire). Script and runes live only in the mask (the shader inks them), so the margin
//    stays clean until they are written. Nothing here ever sits over the title, the type line or the rules.
//  * MOTES: crisp 1-2 px gold dust (THREE.Points, square pixels, no round sprites) animated entirely in the vertex shader
//    from one shared geometry: folios drift, a hovered grimoire gathers an orbit round itself. Off on Low quality.
//  * PLAY: the face dissolves cell by cell into gold script while a stream of motes flies to the target (< 0.6 s).
import * as THREE from 'three';

export const AW = 120, AH = 168;
const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const quality = () => window.__game?.engine?.quality || 'high';
export const magicLevel = () => (quality() === 'low' ? 0 : COARSE || quality() === 'medium' ? 1 : 2); // 0: no motes, 1: fewer

// ---------------------------------------------------------------- the ornament plan (art cells)
// ids: 1 gold leaf, 2 gold, 3 gold shade, 4 ink, 5 lapis, 6 vermilion, 7 star, 8 dim star, 9 blind tooling (pressed), 10 tooling lip
const COL = [null, '#f4cf68', '#c8943a', '#7a5418', '#2a1a10', '#2e4f9a', '#b8342a', '#f6f0ff', '#9a94d0', 'rgba(0,0,0,0.38)', 'rgba(255,226,186,0.16)'];
const SCRIPT = [['###', '#.#', '#.#', '#.#', '...'], ['###', '#..', '.#.', '#..', '###'], ['...', '.#.', '#.#', '#.#', '###'], ['#..', '.#.', '.#.', '#.#', '#.#'], ['.#.', '###', '#.#', '###', '.#.'],
  ['#.#', '#.#', '###', '.#.', '.#.'], ['.##', '.#.', '.#.', '.#.', '##.'], ['.#.', '#.#', '###', '#.#', '.#.'], ['...', '#.#', '#.#', '##.', '#..'], ['.#.', '#.#', '#.#', '.#.', '#.#']]; // Π Σ Δ λ Φ Ψ ∫ θ μ Ω
const RUNES = [['#.#', '##.', '#.#', '##.', '#..'], ['#..', '##.', '#.#', '#.#', '#.#'], ['#..', '##.', '#.#', '##.', '#..'], ['##.', '#.#', '##.', '#.#', '#.#'], ['..#', '.#.', '#..', '.#.', '..#'],
  ['#.#', '.#.', '.#.', '.#.', '#.#'], ['##.', '#.#', '##.', '#..', '#..'], ['.#.', '###', '.#.', '.#.', '.#.'], ['#..', '#..', '.#.', '..#', '..#'], ['#.#', '#.#', '.#.', '.#.', '.#.'], ['#.#', '###', '#.#', '###', '#.#']];
const FLEUR = ['..1..', '.121.', '12c21', '.121.', '..1..'];
function rnd(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const PLANS = new Map();
function plan(form) {
  if (PLANS.has(form)) return PLANS.get(form);
  const id = new Uint8Array(AW * AH), M = new Uint8Array(AW * AH * 4); const r = rnd(form.length * 977 + 31);
  const set = (x, y, v, gilt = 0) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= AW || y >= AH) return; id[y * AW + x] = v; if (gilt) M[(y * AW + x) * 4] = gilt; };
  const mark = (x, y, order, kind) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= AW || y >= AH) return; const i = (y * AW + x) * 4; M[i + 1] = Math.max(1, Math.round(order * 254)); M[i + 2] = kind; M[i + 3] = 255; };
  const hline = (x0, x1, y, v, gilt = 0, dots = 0) => { for (let x = x0; x <= x1; x++) set(x, y, dots && (x % dots === 0) ? 1 : v, dots && x % dots === 0 ? 255 : gilt); };
  const vline = (x, y0, y1, v, gilt = 0, dots = 0) => { for (let y = y0; y <= y1; y++) set(x, y, dots && (y % dots === 0) ? 1 : v, dots && y % dots === 0 ? 255 : gilt); };
  const fleur = (cx, cy, heart) => FLEUR.forEach((row, j) => { for (let i = 0; i < 5; i++) { const ch = row[i]; if (ch === '.') continue; set(cx - 2 + i, cy - 2 + j, ch === 'c' ? heart : +ch, ch === '1' ? 230 : 0); } });
  const glyph = (G, x, y, order, kind) => G.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '#') mark(x + i, y + j, order, kind); });
  if (form === 'paper') { // a gilt rule, a run of gold pointille, an inked rule; gilt bosses with lapis / vermilion hearts
    hline(2, 117, 2, 3); hline(2, 117, 165, 3); vline(2, 2, 165, 3); vline(117, 2, 165, 3); hline(3, 116, 3, 2, 150, 3); hline(3, 116, 164, 2, 150, 3); vline(3, 3, 164, 2, 150, 3); vline(116, 3, 164, 2, 150, 3);
    for (let k = 7; k < 162; k += 4) { set(4, k, 1, 255); set(115, k, 1, 255); } for (let k = 21; k < 99; k += 4) set(k, 4, 1, 255); for (let k = 7; k < 113; k += 4) set(k, 163, 1, 255);
    hline(19, 112, 5, 4); hline(5, 114, 162, 4); vline(5, 19, 162, 4); vline(114, 5, 162, 4);
    fleur(3, 3, 5); fleur(116, 3, 6); fleur(3, 164, 6); fleur(116, 164, 5); fleur(3, 85, 6); fleur(116, 85, 5); }
  else if (form === 'book') { // a gilt fillet and a blind-tooled line; script columns down both margins and along the foot
    hline(1, 118, 1, 2, 160); hline(1, 118, 166, 2, 160); vline(1, 1, 166, 2, 160); vline(118, 1, 166, 2, 160); vline(2, 2, 165, 10); vline(117, 2, 165, 9); hline(2, 117, 2, 10); hline(2, 117, 165, 9);
    for (let y = 2; y < 166; y += 7) { set(2, y, 1, 255); set(117, y, 1, 255); }
    let n = 0; for (let y = 19; y <= 146; y += 6, n++) { const o = (y - 19) / 127 * 0.78; glyph(SCRIPT[n % SCRIPT.length], 4, y, o, 128); glyph(SCRIPT[(n + 5) % SCRIPT.length], 113, y, o + 0.01, 128); }
    for (let x = 18, k = 0; x <= 44; x += 4, k++) { const o = 0.8 + (k / 6) * 0.2; glyph(SCRIPT[(k * 3) % SCRIPT.length], x, 155, o, 128); glyph(SCRIPT[(k * 7 + 1) % SCRIPT.length], 120 - x - 3, 155, o, 128); }
    fleur(5, 84, 6); fleur(114, 84, 6); }
  else if (form === 'grimoire') { // double gilt rules with a ring of tooled runes between them (they pulse and crawl)
    hline(1, 118, 1, 1, 220); hline(1, 118, 166, 1, 220); vline(1, 1, 166, 1, 220); vline(118, 1, 166, 1, 220);
    hline(7, 112, 7, 2, 150); hline(7, 112, 160, 2, 150); vline(7, 7, 160, 2, 150); vline(112, 7, 160, 2, 150);
    const per = 2 * (110 + 157); const P = (x, y) => (y <= 6 ? x - 4 : x >= 113 ? 110 + y - 4 : y >= 160 ? 110 + 157 + (114 - x) : 2 * 110 + 157 + (164 - y)) / per; // clockwise from the top left
    let n = 0; for (let x = 9; x <= 108; x += 5, n++) { glyph(RUNES[n % RUNES.length], x, 2, P(x, 2), 255); if (x < 52 || x > 66) glyph(RUNES[(n + 4) % RUNES.length], x, 161, P(x, 161), 255); }
    for (let y = 10; y <= 152; y += 6, n++) { glyph(RUNES[n % RUNES.length], 3, y, P(3, y), 255); glyph(RUNES[(n + 3) % RUNES.length], 114, y, P(114, y), 255); }
    for (let k = 0; k < 4; k++) set(60 + (k - 1.5) * 4, 4, 1, 255); fleur(4, 85, 5); fleur(115, 85, 5); }
  else { // spell: an indigo vellum flecked with stars in its margins, a doubled gilt edge
    hline(1, 118, 1, 1, 200); hline(1, 118, 2, 3); hline(1, 118, 166, 1, 200); hline(1, 118, 165, 3); vline(1, 1, 166, 1, 200); vline(2, 2, 165, 3); vline(118, 1, 166, 1, 200); vline(117, 2, 165, 3);
    hline(5, 114, 5, 2, 120, 5); hline(5, 114, 162, 2, 120, 5); vline(5, 5, 162, 2, 120, 5); vline(114, 5, 162, 2, 120, 5);
    for (let i = 0; i < 150; i++) { const s = Math.floor(r() * 4); const d = 3 + Math.floor(r() * 2); const t = r(); const x = s === 0 ? d : s === 1 ? 119 - d : Math.floor(8 + t * 104), y = s >= 2 ? (s === 2 ? d : 167 - d) : Math.floor(8 + t * 152);
      if (s >= 2 && y > 150 && x > 44 && x < 76) continue; const big = r() < 0.12; set(x, y, big ? 7 : r() < 0.5 ? 7 : 8, big ? 255 : 170); if (big) { set(x - 1, y, 8, 120); set(x + 1, y, 8, 120); set(x, y - 1, 8, 120); set(x, y + 1, 8, 120); } } }
  for (let i = 0; i < AW * AH; i++) if (M[i * 4 + 3] === 0) M[i * 4 + 3] = 255;
  const tex = new THREE.DataTexture(M, AW, AH, THREE.RGBAFormat); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.flipY = false; tex.generateMipmaps = false; tex.needsUpdate = true;
  const out = { id, tex }; PLANS.set(form, out); return out;
}
/** the shader mask of a form (R gilt glint, G path order, B 128 script / 255 rune) */
export const maskTex = (form) => plan(form).tex;
/** paint a form's illumination into a face canvas (after the body is pixelated, before the lettering) */
export function drawOrnaments(g, form, U) {
  const { id } = plan(form); for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { const v = id[y * AW + x]; if (!v) continue; g.fillStyle = COL[v]; g.fillRect(x * U, y * U, U, U); } }
export const TIER = { paper: 0, book: 1, grimoire: 2, spell: 3 };

// ---------------------------------------------------------------- motes: square pixel dust, animated on the GPU
const MOTE_N = 40; let moteGeo = null; const MT = { value: 0 }; const PXR = { value: 1 };
function moteGeometry() {
  if (moteGeo) return moteGeo; const r = rnd(77); const P = new Float32Array(MOTE_N * 3), S = new Float32Array(MOTE_N * 4);
  for (let i = 0; i < MOTE_N; i++) { S.set([r(), r(), r(), r()], i * 4); }
  moteGeo = new THREE.BufferGeometry(); moteGeo.setAttribute('position', new THREE.BufferAttribute(P, 3)); moteGeo.setAttribute('seed', new THREE.BufferAttribute(S, 4)); moteGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6); return moteGeo;
}
const MOTE_VS = `attribute vec4 seed; uniform float time, px, lev, drift, phase; uniform vec2 size; varying float vA; varying vec3 vC;
  void main(){ float t = time + phase; vec4 s = seed;
    float u = fract(s.y + t * (0.05 + s.z * 0.05)); vec3 d = vec3((s.x - 0.5) * size.x * 1.08 + sin(t * 0.7 + s.w * 6.283) * 0.09, (u - 0.5) * size.y * 1.12, 0.12 + s.z * 0.22);
    float a = s.w * 6.283 + t * (0.55 + s.x * 0.55) * (s.z < 0.5 ? 1.0 : -1.0); vec3 o = vec3(cos(a) * (size.x * 0.62 + s.y * 0.35), (s.y - 0.5) * size.y * 0.95 + sin(t * 1.3 + s.w * 9.0) * 0.08, sin(a) * (0.55 + s.y * 0.35));
    vec3 p = mix(d, o, lev); float env = mix(min(u, 1.0 - u) * 6.0, 1.0, lev); vA = clamp(env, 0.0, 1.0) * (0.55 + 0.45 * sin(t * (2.0 + s.x * 3.0) + s.y * 40.0)) * mix(drift, 1.0, lev);
    vC = mix(vec3(1.0, 0.86, 0.48), vec3(1.0, 0.98, 0.86), step(0.7, s.x)); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = px * (s.z > 0.72 ? 2.0 : 1.0); }`;
const MOTE_FS = `varying float vA; varying vec3 vC; void main(){ if (vA < 0.04) discard; gl_FragColor = vec4(vC * vA * 1.4, 1.0); }`;
/** the motes of one card (folio: drifting dust; grimoire: dust that gathers into an orbit while hovered), or null */
export function makeMotes(form, W, H) {
  const lvl = magicLevel(); if (!lvl || (form !== 'book' && form !== 'grimoire')) return null;
  const U = { time: MT, px: PXR, lev: { value: 0 }, drift: { value: form === 'book' ? 1 : 0.55 }, phase: { value: Math.random() * 50 }, size: { value: new THREE.Vector2(W, H) } };
  const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: MOTE_VS, fragmentShader: MOTE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const p = new THREE.Points(moteGeometry(), m); p.raycast = () => {}; p.frustumCulled = false; const n = form === 'book' ? 18 : 40; p.geometry.setDrawRange(0, MOTE_N); p.userData.n = lvl === 1 ? Math.ceil(n * 0.55) : n;
  p.onBeforeRender = (R, sc, cam, geo) => { geo.setDrawRange(0, p.userData.n); }; return p;
}
/** advance the shared mote clock + pixel size (once per frame) */
export function tickMagic() { MT.value = performance.now() / 1000 % 10000; const R = window.__game?.engine?.renderer; if (R) PXR.value = Math.max(1, Math.round(R.getPixelRatio() * 1.6)); }

// ---------------------------------------------------------------- the play: a stream of gold motes flying to the target
const BURST_N = 64; let burstGeo = null;
const BURST_VS = `attribute vec4 seed; uniform mat4 from; uniform vec3 to; uniform vec2 size; uniform float t, px; varying float vA;
  void main(){ vec4 s = seed; vec3 a = (from * vec4((s.x - 0.5) * size.x, (s.y - 0.5) * size.y, 0.06, 1.0)).xyz; float k = clamp((t - s.z * 0.2) / 0.36, 0.0, 1.0); float e = k * k * (3.0 - 2.0 * k);
    vec3 dir = to - a; vec3 side = normalize(vec3(-dir.y, dir.x, 0.0) + 1e-4); vec3 mid = a + dir * 0.45 + side * (s.w - 0.5) * 3.2 + vec3(0.0, 1.2 + s.w, 1.5);
    vec3 p = mix(mix(a, mid, e), mix(mid, to, e), e); vA = (t > s.z * 0.2 && k < 1.0) ? (1.0 - k * 0.6) : 0.0; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = px * (s.w > 0.55 ? 2.0 : 1.5); }`;
const BURST_FS = `varying float vA; void main(){ if (vA < 0.02) discard; gl_FragColor = vec4(vec3(1.0, 0.92, 0.62) * vA * 1.5, 1.0); }`;
/** stream motes from a card (its world matrix now) to a point (the same scene's space); the caller drives
 *  `.material.uniforms.t` (seconds, its own clock) and calls `.userData.done()` when it is over */
export function playBurst(scene, fromMatrix, to, W, H) {
  if (!scene || !magicLevel()) return; if (!burstGeo) { const r = rnd(9); const S = new Float32Array(BURST_N * 4); for (let i = 0; i < BURST_N; i++) S.set([r(), r(), r(), r()], i * 4); burstGeo = new THREE.BufferGeometry(); burstGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BURST_N * 3), 3)); burstGeo.setAttribute('seed', new THREE.BufferAttribute(S, 4)); }
  const m = new THREE.ShaderMaterial({ uniforms: { from: { value: fromMatrix.clone() }, to: { value: to.clone() }, size: { value: new THREE.Vector2(W, H) }, t: { value: 0 }, px: PXR }, vertexShader: BURST_VS, fragmentShader: BURST_FS, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const p = new THREE.Points(burstGeo, m); p.frustumCulled = false; p.renderOrder = 120; p.raycast = () => {}; scene.add(p);
  p.userData.done = () => { if (p.parent) { scene.remove(p); m.dispose(); } }; return p;
}

// ---------------------------------------------------------------- sounds (shipped sfx only)
/** the hover voice of a form: a paper flutter, a page turn, a grimoire's chime, a spell's sparkle */
export function hoverSfx(audio, form) {
  if (form === 'paper') audio.play('paper_rustle', { vol: 0.32, rate: 1.15 }); else if (form === 'book') audio.play('page_turn', { vol: 0.34, rate: 1.1 });
  else if (form === 'grimoire') { audio.play('page_turn', { vol: 0.3, rate: 0.9 }); audio.play('chime_soft', { vol: 0.22 }); } else audio.play('magic_sparkle', { vol: 0.26 });
}
