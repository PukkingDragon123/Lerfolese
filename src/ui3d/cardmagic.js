// CARD MAGIC (cards pass, 2026-12; flat 2D pixel-art cards since 2026-12-07): the enchantment shared by every card.
// The gilt, the folio's margin script, the grimoire's rune ring and the spell's stars are painted into the sprite by
// gfx/cardpixels.js together with a MASK the face shader (ui3d/cards3d.js) reads: gold leaf glints as the card tilts,
// script writes itself in, runes pulse and crawl, stars breathe. This module adds:
//  * MOTES: crisp 1-2 px gold dust (THREE.Points, square pixels, no round sprites) animated entirely in the vertex shader
//    from one shared geometry: folios drift, a hovered grimoire gathers an orbit round itself. Off on Low quality.
//  * PLAY: the face dissolves cell by cell into gold while a stream of motes flies to the target (< 0.6 s).
//  * the hover voice of each form.
import * as THREE from 'three';

const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const quality = () => window.__game?.engine?.quality || 'high';
export const magicLevel = () => (quality() === 'low' ? 0 : COARSE || quality() === 'medium' ? 1 : 2); // 0: no motes, 1: fewer

function rnd(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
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
