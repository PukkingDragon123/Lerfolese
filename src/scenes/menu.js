// LOADING: the first moments of LERFOLESE, a close little corner of the old apple garden in clear daylight. An apple lies
// in a patch of bare soil among warm grass, fallen leaves and the roots of its tree; light falls through a gap in the
// canopy in soft shafts with dust turning in them, and the leaves' shadows dapple the ground. The preload drives its
// decay: it ripens, bruises, rots and wrinkles (spores, mould, fruit flies, juice seeping into a dark stain), slumps
// softly, and worms push out of it: real spring-chain bodies that droop, wriggle, flinch and recoil. Click / tap the
// apple to push it (it rolls while fresh, rocks and squishes once soft), poke a worm, or brush the grass and leaves.
// The percent is gilded into a small walnut plaque at the bottom (painted by window.__lfPlaque in index.html, the
// same painter the boot screen uses, so the hand-off from the boot canvas is seamless). It just rots: no tree grows.
// MENU: re-exported from scenes/tower.js.
import * as THREE from 'three';
import { UIScreen } from '../ui3d/widgets.js';
import { appleTimelapse } from '../models/orchard.js';
import * as T from '../models/toon.js';
import * as F from '../models/flora.js';
import { plantField } from '../gfx/plants.js';
import { groundTex, barkTex, leafTex } from '../gfx/pixeltex.js';
import { Motes } from '../gfx/motes.js';
import { Tag } from '../ui3d/worldkit.js';
import { uiPos } from '../ui3d/craft.js';
import { audio } from '../core/audio.js';
import { mulberry32 } from '../core/util.js';
import { save } from '../core/save.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const sm = (a, b, x) => ease((x - a) / (b - a));
const hs = (x, y, s = 0) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
const vn = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y); let fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = hs(i, j, s), b = hs(i + 1, j, s), c = hs(i, j + 1, s), d = hs(i + 1, j + 1, s); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
/** a hand-pixelled texture: paint(set(x, y, '#hex' | [r,g,b], alpha)) on a w x h grid, nearest-filtered */
function pxTexture(w, h, paint, { repeat = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const im = g.createImageData(w, h), D = im.data;
  paint((x, y, col, a = 255) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= w || y >= h) return; const k = (y * w + x) * 4, q = typeof col === 'string' ? rgb(col) : col; D[k] = q[0]; D[k + 1] = q[1]; D[k + 2] = q[2]; D[k + 3] = a; }, (x, y) => D[((y | 0) * w + (x | 0)) * 4 + 3]);
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const ramp = (...h) => h.map(rgb);
const SOIL = ramp('#24160e', '#3a2616', '#52361e', '#6a4828', '#845e34', '#a07a46', '#bc9660');
const PEB = ramp('#2e2a26', '#4c4640', '#6e665c', '#928a7c', '#b8b0a0');
const LEAFR = [ramp('#2a1806', '#5e3a0e', '#90621c', '#c08e32', '#e0b450', '#f4d888'), ramp('#260f06', '#52240e', '#7c3c1a', '#a45a28', '#c47c3a', '#dea05c'), ramp('#22240a', '#464a14', '#6e7420', '#9a9c32', '#bebc4c', '#dcd878'), ramp('#20140c', '#3a2618', '#563c24', '#725432', '#906e44', '#ae8a5a')];
const WORM = ramp('#3a1612', '#5e2620', '#86382e', '#aa5040', '#c87058', '#e49a7e', '#f6c4aa');
const INK = rgb('#140a06');

/** the bare soil under the apple (2.2 units across): crumbly pixel earth with pebbles, twigs and moss specks, its edge
 *  breaking up into the grass; alpha marks where the soil is */
function soilTexture() {
  const N = 160; return pxTexture(N, N, (set, aAt) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x / N - 0.5, dy = y / N - 0.5, d = Math.hypot(dx, dy) * 2, an = Math.atan2(dy, dx);
      const thr = 0.66 + (vn(Math.cos(an) * 2.2 + 3, Math.sin(an) * 2.2 + 3, 1) - 0.5) * 0.34 + (hs(x, y, 2) - 0.5) * 0.08; if (d > thr) continue;
      let l = 2 + Math.round(vn(x * 0.09, y * 0.09, 3) * 2.2 + vn(x * 0.31, y * 0.31, 4) * 0.8 - 0.6); if (d < 0.22) l -= 1; // damp under the fruit
      const r = hs(x, y, 5); if (r < 0.07) l += 1; else if (r > 0.95) l -= 1; set(x, y, SOIL[Math.max(0, Math.min(6, l))]);
      if (d > thr - 0.1 && hs(x, y, 6) < 0.45) set(x, y, hs(x, y, 7) < 0.5 ? '#7a7432' : '#94883e'); // grass fringe
      else if (hs(x, y, 8) < 0.012) set(x, y, '#5e7026'); // moss specks
    }
    for (let i = 0; i < 60; i++) { const x = 8 + hs(i, 1, 9) * (N - 16), y = 8 + hs(i, 2, 9) * (N - 16); if (!aAt(x, y)) continue; const w = 2 + (hs(i, 3, 9) * 3 | 0), h = 1 + (hs(i, 4, 9) * 2 | 0); // pebbles: lit top-left, shadow under
      for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) set(x + u, y + v, PEB[u === 0 || v === 0 ? 3 + (u + v === 0 ? 1 : 0) : 2]); for (let u = 0; u < w; u++) set(x + u, y + h, SOIL[0]); set(x + w, y + h - 1, SOIL[1]); }
    for (let i = 0; i < 9; i++) { let x = 10 + hs(i, 5, 9) * (N - 20), y = 10 + hs(i, 6, 9) * (N - 20); const a = hs(i, 7, 9) * 6.28, L = 6 + hs(i, 8, 9) * 12; // twigs
      for (let k = 0; k < L; k++) { if (!aAt(x, y)) break; set(x, y, k % 5 === 0 ? '#9a7446' : '#5e3e22'); set(x, y + 1, SOIL[0]); x += Math.cos(a + Math.sin(k * 0.4) * 0.3); y += Math.sin(a + Math.sin(k * 0.4) * 0.3); } }
  });
}
/** the juice stain: dark wet earth, its alpha a radial ramp (alphaTest grows it), a few glossy wet pixels */
function stainTexture() {
  const N = 64; return pxTexture(N, N, (set) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x / N - 0.5, dy = y / N - 0.5, an = Math.atan2(dy, dx); const d = Math.hypot(dx, dy) * 2 / (0.75 + vn(Math.cos(an) * 1.8 + 5, Math.sin(an) * 1.8, 2) * 0.5); if (d >= 1) continue;
    const g = hs(x, y, 3); set(x, y, d > 0.86 ? '#1a0c06' : g < 0.03 ? '#b88a52' : g < 0.2 ? '#2e1a0c' : '#241208', Math.round((1 - d) * 250 + 4)); } });
}
/** four fallen apple leaves (ochre, russet, olive-yellow, dry brown) side by side, 16 x 26 each, tip up, inked */
function leafAtlas() {
  return pxTexture(64, 26, (set, aAt) => {
    for (let k = 0; k < 4; k++) { const R = LEAFR[k], ox = k * 16, cx = ox + 8;
      for (let y = 1; y < 22; y++) { const t = (y - 1) / 20, hw = 6.2 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.75) * (t > 0.6 ? 1 : 0.92 + t * 0.13);
        for (let x = Math.ceil(cx - hw); x <= Math.floor(cx + hw); x++) { const left = x < cx, e = Math.abs(x - cx) > hw - 1.2; let l = left ? 4 : 3; if (e) l -= 1; if ((y + Math.abs(x - cx)) % 5 === 0 && !e) l -= 1; if (x === cx) l = 5;
          if (hs(x, y, k + 11) < 0.07) l = 1; if (k === 3 && hs(x, y, 31) < 0.05 && !e) continue; set(x, y, R[Math.max(0, l)]); } }
      for (let y = 22; y < 26; y++) set(cx, y, R[1]); // the petiole
    }
    const out = []; for (let y = 0; y < 26; y++) for (let x = 0; x < 64; x++) if (!aAt(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => aAt(x + a, y + b) > 200)) out.push([x, y]); for (const [x, y] of out) set(x, y, INK); // thin ink line
  });
}
/** an earthworm's skin wrapped round its tube (u along, tail -> head; v round): ringed segments, a darker back, the
 *  smooth pale clitellum band, a pinker head */
function wormTexture() {
  return pxTexture(32, 8, (set) => { for (let x = 0; x < 32; x++) for (let y = 0; y < 8; y++) {
    let l = 3 + Math.round(Math.cos((y / 8 - 0.25) * Math.PI * 2) * 1.3); const cl = x >= 19 && x <= 23; if (!cl && x % 2 === 0) l -= 1; if (cl) l += 1; if (x >= 29) l += 1; if (hs(x, y, 4) < 0.06) l -= 1;
    set(x, y, cl ? [Math.min(255, WORM[Math.max(0, Math.min(6, l))][0] + 18), WORM[Math.max(0, Math.min(6, l))][1], WORM[Math.max(0, Math.min(6, l))][2] - 6] : WORM[Math.max(0, Math.min(6, l))]); } });
}
/** a root of the old tree: a tapering tube along a curve, half sunk into the soil */
function rootGeo(pts, r0, r1, seg = 28) {
  const cv = new THREE.CatmullRomCurve3(pts); const g = new THREE.TubeGeometry(cv, seg, 1, 7, false); const p = g.attributes.position, uv = g.attributes.uv; const c = V(), q = V();
  for (let i = 0; i <= seg; i++) { const t = i / seg; cv.getPointAt(t, c); const r = (r0 + (r1 - r0) * Math.pow(t, 0.8)) * (1 + 0.12 * Math.sin(t * 19 + r0 * 40)); for (let j = 0; j <= 7; j++) { const k = i * 8 + j; q.fromBufferAttribute(p, k).sub(c).multiplyScalar(r); q.y *= 0.82; p.setXYZ(k, c.x + q.x, c.y + q.y, c.z + q.z); uv.setXY(k, uv.getX(k) * cv.getLength() * 2.2, uv.getY(k)); } }
  g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- a worm: a spring chain (Verlet) rendered as a tube
const WN = 14, WR = 7; // points along, verts around (+1 seam)
class Worm {
  constructor(i, mat, hole, nrm) {
    this.i = i; this.hole = hole; this.nrm = nrm; this.p = []; this.o = []; for (let k = 0; k < WN; k++) { this.p.push(V()); this.o.push(V()); }
    this.L = 0.0175; this.rw = 0.0118 + i * 0.0006; this.e = 0; this.free = false; this.ph = i * 2.1; this.wander = i * 1.7; this.gone = 0; this.startle = 0; this.init = false; this.heading = i * 2.4 + 0.6;
    const n = WN * (WR + 1); const g = (this.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const uv = new Float32Array(n * 2), idx = []; for (let k = 0; k < WN; k++) for (let j = 0; j <= WR; j++) { uv[(k * (WR + 1) + j) * 2] = k / (WN - 1); uv[(k * (WR + 1) + j) * 2 + 1] = j / WR; }
    for (let k = 0; k < WN - 1; k++) for (let j = 0; j < WR; j++) { const a = k * (WR + 1) + j, b = a + WR + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  /** hw / nw: the hole and its outward normal in the world; C / Ra / ky: the fruit's collision ellipsoid */
  step(dt, t, hw, nw, C, Ra, ky, kick) {
    const P = this.p, O = this.o, L = this.L * (1 - 0.3 * this.startle); this.startle = Math.max(0, this.startle - dt * 1.4); this.ph += dt * (5.5 + 3 * this.startle);
    if (!this.init) { for (let k = 0; k < WN; k++) { P[k].copy(hw).addScaledVector(nw, -(WN - 1 - k) * L); O[k].copy(P[k]); } this.init = true; }
    const ef = this.free ? 1 : Math.max(0, this.e - 0.4 * this.startle); const kin = (1 - ef) * (WN - 1); this.kin = kin; this.mesh.visible = ef > 0.02 && this.gone < 1;
    // integrate the free points: gravity, the head's muscle (it lifts and casts about, or crawls when free), a little drag
    const hd = P[WN - 1].clone().sub(P[WN - 3]).normalize(); this.wander += dt * (0.9 + Math.sin(t * 0.7 + this.i) * 0.6);
    for (let k = Math.ceil(kin); k < WN; k++) { const p = P[k], o = O[k]; const v = p.clone().sub(o).multiplyScalar(p.y < this.rw * 1.3 ? 0.86 : 0.965); o.copy(p); const a = V(0, -3.2, 0);
      if (k >= WN - 3) { const lat = V().crossVectors(hd, V(0, 1, 0)).normalize().multiplyScalar(Math.sin(this.ph * 1.3 + k) * 2.6);
        if (this.free) { this.heading += Math.sin(this.wander) * dt * 0.8; a.add(V(Math.cos(this.heading), 0, Math.sin(this.heading)).multiplyScalar(2.2)).add(lat); }
        else a.add(nw.clone().multiplyScalar(1.6)).add(V(0, 3.6 + Math.sin(this.wander * 1.7) * 2.2, 0)).add(lat); }
      if (kick) v.add(V(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(kick * 0.02));
      p.add(v).addScaledVector(a, dt * dt); }
    for (let it = 0; it < 5; it++) {
      for (let k = 0; k <= Math.floor(kin) && !this.free; k++) P[k].copy(hw).addScaledVector(nw, -(kin - k) * L); // still inside: pushed out of the hole
      for (let k = 0; k < WN - 1; k++) { const a = P[k], b = P[k + 1]; const pa = !this.free && k <= kin, pb = !this.free && k + 1 <= kin; if (pa && pb) continue; const rest = L * (1 + 0.2 * Math.sin(this.ph - k * 0.85)); const d = b.clone().sub(a); const len = d.length() || 1e-6; const c = d.multiplyScalar((len - rest) / len); if (pa) b.sub(c); else if (pb) a.add(c); else { a.addScaledVector(c, 0.5); b.addScaledVector(c, -0.5); } }
      for (let k = 0; k < WN - 2; k++) { const a = P[k], b = P[k + 2]; if (!this.free && k + 2 <= kin) continue; const d = b.clone().sub(a); const len = d.length() || 1e-6, mn = 1.72 * L; if (len >= mn) continue; const c = d.multiplyScalar((len - mn) / len * 0.5); if (!this.free && k <= kin) b.sub(c); else { a.addScaledVector(c, 0.5); b.addScaledVector(c, -0.5); } }
      for (let k = Math.ceil(kin) + (this.free ? 0 : 1); k < WN; k++) { const p = P[k]; const q = p.clone().sub(C); q.y /= ky; const l = q.length(); const R = Ra + this.rw; if (l < R) { q.multiplyScalar(R / l); q.y *= ky; p.copy(C).add(q); } if (p.y < this.rw) p.y = this.rw; }
    }
    if (this.free) { const tail = P[0]; if (Math.hypot(tail.x - C.x, tail.z - C.z) > 1.1 || this.burrow) { this.burrow = true; this.gone = Math.min(1, this.gone + dt * 0.5); } }
    this.draw();
  }
  draw() {
    const P = this.P = this.p, pos = this.geo.attributes.position, nor = this.geo.attributes.normal; let up = V(0, 1, 0); const tg = V(), nx = V(), bx = V(), d = V();
    for (let k = 0; k < WN; k++) { tg.copy(P[Math.min(WN - 1, k + 1)]).sub(P[Math.max(0, k - 1)]).normalize(); nx.crossVectors(up, tg); if (nx.lengthSq() < 1e-6) nx.set(1, 0, 0); nx.normalize(); bx.crossVectors(tg, nx).normalize(); up = bx.clone();
      const s = k / (WN - 1); let r = this.rw * (s < 0.14 ? 0.4 + (s / 0.14) * 0.6 : s > 0.9 ? 1 - ((s - 0.9) / 0.1) * 0.5 : 1) * (s > 0.62 && s < 0.78 ? 1.13 : 1) * (1 + 0.13 * Math.sin(this.ph - k * 0.85)) * (1 - this.gone);
      if (!this.free && k < this.kin - 0.3) r = 0;
      for (let j = 0; j <= WR; j++) { const a = (j / WR) * Math.PI * 2; d.copy(nx).multiplyScalar(Math.cos(a)).addScaledVector(bx, Math.sin(a)); const m = k * (WR + 1) + j; pos.setXYZ(m, P[k].x + d.x * r, P[k].y + d.y * r, P[k].z + d.z * r); nor.setXYZ(m, d.x, d.y, d.z); } }
    pos.needsUpdate = nor.needsUpdate = true; this.geo.computeBoundingSphere();
  }
}

// ================================================================ LOADING: the apple rots in the garden
const SUN = V(-3.0, 3.4, -0.9).normalize(); // toward the sun: high on the left, a little behind (clean neutral daylight)
const HOLES = [V(0.62, 0.15, 0.75), V(-0.7, 0.3, 0.55), V(0.1, 0.55, 0.85)].map((d) => d.normalize()); // (orchard.js appleTimelapse's worm holes)
const AGE_MAX = 0.845; // the time-lapse stops at the full rot (past this it would shrink to a seed and sprout)
const SHAFT_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const SHAFT_FS = `uniform float uTime, uK, uSeed; uniform vec3 uCol; varying vec2 vUv;
  void main(){ float x = abs(vUv.x - 0.5) * 2.0; float edge = smoothstep(1.0, 0.2, x);
    float along = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.8, vUv.y) * (0.45 + 0.55 * vUv.y);
    float streak = 0.72 + 0.28 * sin(vUv.x * 21.0 + uSeed * 7.0 + sin(vUv.y * 4.0 + uTime * 0.21) * 1.3) * sin(vUv.x * 9.0 - uTime * 0.13 + uSeed);
    float a = edge * along * streak * uK * (0.86 + 0.14 * sin(uTime * 0.6 + uSeed * 3.0)); gl_FragColor = vec4(uCol * a, a); }`;
const GLINT_FS = `uniform float uT, uK; varying vec2 vUv; void main(){ float s = vUv.x + (vUv.y - 0.5) * 0.45; float b = smoothstep(0.07, 0.0, abs(s - uT)) * uK;
  float m = step(0.06, vUv.x) * step(vUv.x, 0.94) * step(0.1, vUv.y) * step(vUv.y, 0.9); gl_FragColor = vec4(vec3(1.0, 0.96, 0.84) * b * m * 0.55, 1.0); }`;

export class LoadingScene extends UIScreen {
  async enter({ preload = null } = {}) {
    const sc = (this.scene = new THREE.Scene()); this.own = []; const own = (x) => (this.own.push(x), x); const r = (this.rnd = mulberry32(1642));
    sc.add(T.animeSky('garden', SUN)); sc.fog = new THREE.Fog(0xd2e4f0, 9, 34); sc.userData.grassPushers = [];
    // LIGHT (no warm light): a clean neutral-white sun from high left, a cool blue sky fill and a soft olive bounce from the
    // ground, a faint cool kick from the right so the shadow side stays coloured; the canopy's leaves dapple the ground
    const sun = (this.sun = new THREE.DirectionalLight(0xfffcf6, 3.0)); sun.position.copy(SUN).multiplyScalar(9); sun.target.position.set(0, 0.1, 0); sun.castShadow = true;
    const S2 = sun.shadow; S2.mapSize.set(matchMedia('(pointer: coarse)').matches ? 1024 : 2048, matchMedia('(pointer: coarse)').matches ? 1024 : 2048); Object.assign(S2.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 22 }); S2.camera.updateProjectionMatrix(); S2.bias = -0.0005; S2.normalBias = 0.02;
    const fill = new THREE.DirectionalLight(0xc6d6ff, 0.55); fill.position.set(2.2, 1.2, 2.6);
    sc.add(sun, sun.target, fill, new THREE.HemisphereLight(0xbcd2ff, 0x8a8a52, 0.8));
    // the ground: warm golden-olive turf, the bare soil patch under the apple, its juice stain
    const gt = own(groundTex('meadow').clone()); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(40 * 1.15, 40 * 1.15); gt.needsUpdate = true;
    const gm = own(new THREE.MeshToonMaterial({ map: gt, color: '#ead9a0', gradientMap: T.gradientMap([0.55, 0.8, 1.0]) })); const ground = new THREE.Mesh(own(new THREE.PlaneGeometry(40, 40)), gm); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.userData.noInk = true; sc.add(ground); this.ground = ground;
    const soilM = own(new THREE.MeshToonMaterial({ map: own(soilTexture()), alphaTest: 0.5, gradientMap: T.gradientMap([0.55, 0.8, 1.0]), polygonOffset: true, polygonOffsetFactor: -2 })); const soil = new THREE.Mesh(own(new THREE.PlaneGeometry(2.2, 2.2)), soilM); soil.rotation.x = -Math.PI / 2; soil.position.y = 0.002; soil.receiveShadow = true; soil.userData.noInk = true; sc.add(soil);
    this.stainM = own(new THREE.MeshToonMaterial({ map: own(stainTexture()), alphaTest: 0.99, gradientMap: T.gradientMap([0.55, 0.8, 1.0]), polygonOffset: true, polygonOffsetFactor: -4 })); this.stain = new THREE.Mesh(own(new THREE.PlaneGeometry(1, 1)), this.stainM); this.stain.rotation.x = -Math.PI / 2; this.stain.position.y = 0.004; this.stain.receiveShadow = true; this.stain.userData.noInk = true; sc.add(this.stain);
    // the old tree behind, its roots snaking over the ground towards the fruit; more of the garden beyond
    { const tr = F.tree('apple', { v: 0, s: 1.15 }); tr.position.set(-1.7, 0, -2.6); tr.rotation.y = 0.7; sc.add(tr);
      for (const [x, z, s, v, k] of [[3.4, -6.5, 1.05, 1, 'apple'], [-5.2, -7.5, 1.2, 2, 'apple'], [0.6, -11, 1.3, 1, 'apple'], [6.5, -10, 1.2, 0, 'apple'], [-9, -13, 1.4, 2, 'apple'], [2.3, -3.6, 0.8, 0, 'myrtle'], [-3.6, -4.2, 0.85, 1, 'myrtle'], [4.6, -3.2, 0.7, 2, 'myrtle'], [-6.5, -4.5, 1.1, 0, 'oleander'], [6.8, -5.2, 1.0, 1, 'oleander'], [-1.2, -6.8, 1.0, 2, 'myrtle'], [3.2, -8.5, 1.1, 0, 'laurel'], [-3.4, -10, 1.2, 1, 'laurel'], [9, -7, 1.3, 2, 'apple'], [-10, -6, 1.2, 0, 'apple'], [7.5, -14, 1.5, 1, 'laurel'], [-7, -15, 1.5, 2, 'apple'], [1.5, -16, 1.6, 0, 'apple'], [-4.6, -2.6, 0.75, 0, 'broom'], [-2.6, -3.4, 0.7, 2, 'myrtle'], [0.2, -4.4, 0.85, 1, 'oleander'], [1.4, -3.1, 0.6, 1, 'broom'], [3.4, -4.6, 0.9, 0, 'myrtle'], [5.6, -3.6, 0.8, 2, 'broom'], [-5.8, -5.6, 1, 1, 'myrtle'], [7.4, -6.4, 1.1, 0, 'oleander']]) { const t = F.tree(k, { v, s, lod: Math.hypot(x, z) > 8 ? 1 : 0 }); t.position.set(x, 0, z); t.rotation.y = x * 1.7; sc.add(t); }
      const bm = own(new THREE.MeshToonMaterial({ map: barkTex('oak'), color: '#c8b8a0', gradientMap: T.gradientMap([0.45, 0.75, 1.0]) }));
      for (const [pts, r0, r1] of [[[[-1.55, 0.05, -2.35], [-1.15, 0.03, -1.7], [-0.95, 0.01, -1.15], [-0.62, -0.01, -0.78], [-0.42, -0.02, -0.66]], 0.12, 0.025], [[[-1.35, 0.05, -2.45], [-0.6, 0.02, -2.2], [0.25, 0.01, -1.5], [0.7, -0.01, -1.05], [0.95, -0.02, -0.9]], 0.1, 0.02], [[[-1.9, 0.05, -2.3], [-2.2, 0.02, -1.5], [-1.85, 0.0, -0.6], [-1.3, -0.01, -0.15], [-1.0, -0.02, 0.15]], 0.11, 0.022], [[[-0.95, -0.01, -1.15], [-0.4, 0.0, -1.3], [-0.05, -0.02, -1.0]], 0.035, 0.012]]) {
        const m = new THREE.Mesh(own(rootGeo(pts.map((p) => V(...p)), r0, r1)), bm); m.castShadow = m.receiveShadow = true; sc.add(m); } }
    // the canopy above (never in view): leaf sprays that only cast shadows, with a gap over the apple for the light to fall through
    { const lt = own(leafTex('apple').clone()); lt.wrapS = lt.wrapT = THREE.RepeatWrapping; lt.repeat.set(10, 10); lt.needsUpdate = true; const y = 3.4, k = y / SUN.y;
      const cm = own(new THREE.MeshBasicMaterial({ map: lt, alphaTest: 0.5, colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); const can = new THREE.Mesh(own(new THREE.RingGeometry(0.55, 5, 48, 2)), cm); can.rotation.x = -Math.PI / 2; can.position.set(SUN.x * k, y, SUN.z * k); can.castShadow = true; can.userData.noInk = true; can.userData.noAO = true; sc.add(can); this.canopy = can; }
    // light shafts through the gap (soft cool-white planes turned to the camera round their own axis) and dust turning in them
    this.shafts = []; for (const [ox, oz, w, k] of [[0, 0, 0.95, 0.8], [-0.9, -1.4, 0.45, 0.4], [1.2, -2.3, 0.6, 0.36], [-2.4, -0.8, 0.36, 0.3], [0.7, 0.9, 0.28, 0.22]]) {
      const m = own(new THREE.ShaderMaterial({ vertexShader: SHAFT_VS, fragmentShader: SHAFT_FS, uniforms: { uTime: { value: 0 }, uK: { value: k }, uSeed: { value: ox * 3.1 + oz }, uCol: { value: new THREE.Color(0xf2f6ff) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      const L = 4.2, mesh = new THREE.Mesh(own(new THREE.PlaneGeometry(1, 1)), m); mesh.scale.set(w, L, 1); mesh.userData.noInk = true; mesh.userData.noAO = true; mesh.renderOrder = 5; const foot = V(ox, 0, oz); mesh.userData.c = foot.clone().addScaledVector(SUN, L / 2); mesh.userData.foot = foot; mesh.userData.w = w; sc.add(mesh); this.shafts.push(mesh); }
    // warm grass and wildflowers (pixel-art tufts in the wind, parted by the apple and the pointer), leaving the soil bare
    { const items = []; const add = (x, z, kind, s) => items.push({ kind, x, y: 0, z, s, v: r() });
      for (let i = 0; i < 4600; i++) { const a = r() * Math.PI * 2, d = 0.62 + Math.pow(r(), 1.7) * 8; const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.9 - 0.2; if (z > 4.2) continue; const edge = vn(Math.cos(a) * 2.2 + 3, Math.sin(a) * 2.2 + 3, 1); if (d < 0.68 + (edge - 0.5) * 0.4) continue;
        const k = r(); const near = d < 1.4; add(x, z, near ? (k < 0.5 ? 'short' : k < 0.72 ? 'clover' : k < 0.86 ? 'wide' : k < 0.95 ? 'dry' : 'daisy') : k < 0.34 ? 'wide' : k < 0.58 ? 'dry' : k < 0.74 ? 'short' : k < 0.86 ? 'seed' : k < 0.93 ? 'wispy' : k < 0.97 ? 'daisy' : 'buttercup', (near ? 0.75 + d * 0.2 + r() * 0.15 : 0.95 + r() * 0.4)); }
      for (let i = 0; i < 1400; i++) { const x = (r() - 0.5) * 7, z = 0.7 + r() * 3.6; if (Math.hypot(x, z + 0.2) < 0.95) continue; const k = r(); add(x, z, k < 0.4 ? 'short' : k < 0.62 ? 'wide' : k < 0.78 ? 'dry' : k < 0.9 ? 'clover' : 'daisy', 0.85 + r() * 0.35); }
      sc.add(plantField(items, { wind: T.WIND, tick: T.tickWind, push: { value: F.GRASS_PUSH }, onScene: F.updatePushers, cam: V(0.5, 0.92, 2.3), tint: '#f2e2a4', texel: 0.0085, far: 10, ground: { map: gt, rep: 1.15, tint: '#ead9a0' }, hue: 0.5, rootH: 0.3 })); }
    // fallen leaves lying about (curled pixel-art cards; brushed by the apple and the pointer)
    { const tex = own(leafAtlas()); const lm = own(new THREE.MeshToonMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, gradientMap: T.gradientMap([0.5, 0.8, 1.0]) })); this.leaves = [];
      const geos = [0, 1, 2, 3].map((k) => { const g = own(new THREE.PlaneGeometry(0.09, 0.146, 2, 4)); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.abs(x) * 0.22 + y * y * 0.7); uv.setX(i, (k + uv.getX(i)) / 4); } g.computeVertexNormals(); return g; });
      for (let i = 0; i < 34; i++) { const a = r() * Math.PI * 2, d = 0.36 + Math.pow(r(), 0.8) * 1.5; const m = new THREE.Mesh(geos[(r() * 4) | 0], lm); m.castShadow = true; m.receiveShadow = true; m.userData.noInk = true;
        const L = { m, p: V(Math.cos(a) * d, 0.012, Math.sin(a) * d * 0.85 - 0.1), v: V(), yaw: r() * 6.28, tilt: (r() - 0.5) * 0.5, spin: 0, lift: 0, s: 1.05 + r() * 0.5 }; m.scale.setScalar(L.s); sc.add(m); this.leaves.push(L); } }
    // the apple (orchard.js time-lapse; its built-in shader worms are hidden: real ones crawl out below)
    const A = (this.A = appleTimelapse()); A.group.scale.setScalar(0.62); sc.add(A.group); A.set(0); A.rim(0.1); A.gloss(0.6, SUN, V(0.9, 0.35, -1)); A.apple.traverse((o) => { if (o.isMesh && o.userData.noAO) o.visible = false; });
    A.group.userData.grassPushR = 0.42; sc.userData.grassPushers.push(A.group);
    const wm = own(new THREE.MeshToonMaterial({ map: own(wormTexture()), gradientMap: T.gradientMap([0.48, 0.78, 1.0]) })); this.worms = HOLES.map((d, i) => { const w = new Worm(i, wm, d.clone().multiplyScalar(0.5).add(V(0, 0.42, 0)), d); sc.add(w.mesh); return w; });
    this.ph = { p: V(), v: V(), q: new THREE.Quaternion(), tilt: V(), tiltV: V(), sq: 0, sqV: 0, lift: 0 };
    this.motes = new Motes(1200, { px: 3 }); sc.add(this.motes.points);
    this.camera = new THREE.PerspectiveCamera(34, this.engine.aspect, 0.03, 80);
    this.engine.setWorld(sc, this.camera); this.engine.setFx({ pixel: 0, bloom: [0.32, 0.5, 0.88], tilt: false, exposure: 1.04, grade: { sat: 1.08, vib: 0.3, sel: [0.1, 0.03, 0.12], contrast: 1.05, vignette: 0.24, warmth: -0.12, lift: [0.0, 0.006, 0.024], gain: [0.99, 1.0, 1.02], rolloff: 0.28, toe: 0.01 }, ink: { strength: 0.85 }, atmo: { haze: '#cfe0f2', hazeK: 0.14 } });
    for (let i = 0; i < 60; i++) this.dust(true);
    // the percent: gilded into a small walnut plaque, in the same place and paint as the boot screen's
    const pl = (this.plaque = new Tag({ w: 3.6, h: 1.5, kind: 'walnut', depth: 0.18, seed: 5 })); pl._in = true; pl.drop.value = 0; this.root.add(pl.group);
    const gm2 = own(new THREE.ShaderMaterial({ vertexShader: SHAFT_VS, fragmentShader: GLINT_FS, uniforms: { uT: { value: -1 }, uK: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.glint = new THREE.Mesh(own(new THREE.PlaneGeometry(pl.w, pl.h)), gm2); this.glint.position.z = pl.depth / 2 + 0.012; pl.pivot.add(this.glint); this.glintT = 1.2;
    this.shown = -1; this.layoutPlaque(); this.paintPlaque(Math.round(window.__bootPct || 0));
    this.pre = preload; this.t0 = performance.now(); this.age = Math.min(0.06, (window.__bootPct || 0) / 100); this.acc = { dust: 0, spore: 0, mould: 0, fly: 0, drip: 0, shaft: 0 }; this.engine.add(this); this.pushInput();
    window.__loading = { scene: this, push: (x = 0, y = 0) => this.push({ x, y }) };
  }
  onResize() { this.layoutPlaque(); }
  layoutPlaque() { const E = this.engine, pl = this.plaque, z = 1; uiPos(pl.group, E.uiOX || 0, (E.uiOY || 0) - E.uiFullH + 1.75, z); pl.group.scale.setScalar((40 - z) / 40); this._lay = [E.uiFullW, E.uiFullH]; } // (full-bleed, as the boot screen lays it out)
  paintPlaque(pct) { if (pct === this.shown) return; this.shown = pct; const pl = this.plaque; const g = pl.cv.getContext('2d'); if (window.__lfPlaque) window.__lfPlaque(pl.cv, pct, pl.aw, pl.ah); else { g.fillStyle = '#3a2010'; g.fillRect(0, 0, pl.cv.width, pl.cv.height); g.fillStyle = '#f2c35a'; g.font = `${pl.cv.height * 0.5}px Alagard`; g.textAlign = 'center'; g.fillText(pct + '%', pl.cv.width / 2, pl.cv.height * 0.62); } pl.tex.needsUpdate = true; }
  /** the apple's heart in the world, its collision radius and its vertical squash (for pushes, worms and leaves) */
  body() { const c = this.A.collapse; const ph = this.ph; return { C: V(ph.p.x, 0.62 * (0.42 - 0.146 * c) + ph.lift, ph.p.z), Ra: 0.62 * 0.5 * (1 + 0.08 * c), ky: 1 - 0.38 * c }; }
  pointerRay(ndc = this.input.ndc) { const cam = this.camera; const ray = new THREE.Ray(); ray.origin.copy(cam.position); ray.direction.set(ndc.x, ndc.y, 0.5).unproject(cam).sub(cam.position).normalize(); return ray; }
  push(ndc = this.input.ndc) {
    const ray = this.pointerRay(ndc), B = this.body(), ph = this.ph, r = this.rnd; this.tapAt = performance.now();
    // a worm's head under the finger: poke it (it flinches back into the fruit)
    const sp = (p) => { const q = p.clone().project(this.camera); return [q.x * innerWidth / 2, q.y * innerHeight / 2]; }; const tp = [ndc.x * innerWidth / 2, ndc.y * innerHeight / 2];
    for (const w of this.worms) if (w.mesh.visible) { const h = sp(w.p[WN - 1]); if (Math.hypot(h[0] - tp[0], h[1] - tp[1]) < 30) { w.startle = 1.2; w.step(0.016, 0, this._hw?.[w.i] || w.p[0], this._nw?.[w.i] || V(0, 1, 0), B.C, B.Ra, B.ky, 3); audio.play('apple_squish', { vol: 0.3, rate: 1.7 + r() * 0.3 }); return; } }
    const q = ray.origin.clone().sub(B.C); q.y /= B.ky; const dir = ray.direction.clone(); dir.y /= B.ky; const a = dir.dot(dir), b = 2 * q.dot(dir), c = q.dot(q) - B.Ra * B.Ra * 1.25; const disc = b * b - 4 * a * c;
    if (disc < 0) { this.brush(ray); return; }
    const tt = (-b - Math.sqrt(disc)) / (2 * a); const hit = ray.at(tt, V()); const J = ray.direction.clone().setY(0).normalize().multiplyScalar(0.7).add(V(B.C.x - hit.x, 0, B.C.z - hit.z).multiplyScalar(2.2)); if (J.lengthSq() < 1e-4) J.set(0, 0, -1);
    const soft = ease(this.A.collapse * 3); J.setLength(0.95 * (1 - soft * 0.7)); ph.v.add(J); ph.tiltV.add(V(J.z, 0, -J.x).multiplyScalar(9 * (0.35 + soft * 0.5))); ph.sqV += 2.2 + soft * 5;
    for (const w of this.worms) { w.startle = Math.max(w.startle, 0.8); }
    this._kick = 1; audio.play('hit_light', { vol: 0.25, rate: 0.7 }); audio.play('apple_squish', { vol: 0.12 + soft * 0.3, rate: 1.3 - soft * 0.4 }); if (soft < 0.5) audio.play('whoosh_soft', { vol: 0.18, rate: 1.2 }); else audio.play('liquid_slosh', { vol: 0.12, rate: 1.4 });
    for (let i = 0; i < 12; i++) { const d = hit.clone().sub(B.C).normalize().multiplyScalar(0.15 + r() * 0.25).add(V((r() - 0.5) * 0.2, r() * 0.2, (r() - 0.5) * 0.2)); this.motes.spawn({ pos: hit, vel: d, drag: 2.6, grav: soft > 0.3 ? 0.6 : -0.05, life: 0.5 + r() * 0.6, seq: soft > 0.3 ? 'drip' : r() < 0.6 ? 'twinkle' : 'glint', fps: 8, color: soft > 0.3 ? (r() < 0.5 ? '#9a6a2a' : '#c8b47a') : r() < 0.5 ? '#ffffff' : '#fff4cc', bright: 1.1, fadeIn: 0.02, floor: 0.01 }); }
  }
  /** a tap on the grass: the leaves near it skitter away and the tufts bow */
  brush(ray) { const t = -ray.origin.y / ray.direction.y; if (!(t > 0)) return; const p = ray.at(t, V()); let n = 0; for (const L of this.leaves) { const d = Math.hypot(L.p.x - p.x, L.p.z - p.z); if (d < 0.45) { const k = (1 - d / 0.45); L.v.add(V(L.p.x - p.x, 0, L.p.z - p.z).normalize().multiplyScalar(0.8 * k)); L.spin += (Math.random() - 0.5) * 9 * k; L.lift = Math.max(L.lift, 0.06 * k); n++; } }
    T.WIND.ptrK.value = 2.5; audio.play('paper_rustle', { vol: 0.12 + Math.min(0.2, n * 0.04), rate: 1.3 }); }
  physics(dt) { // the apple on the ground: it rolls while fresh, then (soft) only rocks and squishes; soft walls keep it on its soil
    const ph = this.ph, col = this.A.collapse, soft = ease(col * 3); const R = 0.62 * 0.5;
    const L = Math.hypot(ph.p.x, ph.p.z); if (L > 0.38) ph.v.addScaledVector(V(ph.p.x, 0, ph.p.z), -(L - 0.38) * 9 * dt / L);
    ph.v.multiplyScalar(Math.exp(-dt * (1.7 + soft * 5))); ph.p.addScaledVector(ph.v, dt);
    const sp = ph.v.length(); if (sp > 1e-4 && soft < 0.6) { const w = V().crossVectors(V(0, 1, 0), ph.v).divideScalar(R).multiplyScalar(1 - soft); const wl = w.length(); if (wl > 1e-5) ph.q.premultiply(new THREE.Quaternion().setFromAxisAngle(w.divideScalar(wl), wl * dt)); }
    ph.q.slerp(this._qI || (this._qI = new THREE.Quaternion()), Math.min(1, dt * (sp < 0.08 ? 0.9 + col * 3 : 0.15))); // it settles back stem-up (so the slump stays upright)
    ph.tiltV.addScaledVector(ph.tilt, -38 * dt).multiplyScalar(Math.exp(-dt * 5.5)); ph.tilt.addScaledVector(ph.tiltV, dt); ph.sqV += (-ph.sq * 70) * dt; ph.sqV *= Math.exp(-dt * 7); ph.sq += ph.sqV * dt;
    const up = V(0, 1, 0).applyQuaternion(ph.q); ph.lift = 0.059 * Math.sqrt(Math.max(0, 1 - up.y * up.y));
    if (!this.ambOn && audio.manifest?.amb) { this.ambOn = true; audio.setAmbSet([audio.manifest.amb.wilderness ? 'wilderness' : 'wind']); } // birdsong and a breeze (starts on the first gesture: autoplay rules)
  }
  dust(initial = false) { // pollen and dust drifting slowly through the garden air (brighter where they cross a shaft)
    const r = this.rnd; const p = initial ? [(r() - 0.5) * 4, 0.05 + r() * 1.6, -2.5 + r() * 3.4] : [-2.3 - r() * 0.4, 0.05 + r() * 1.5, -2.5 + r() * 3.4];
    this.motes.spawn({ pos: p, vel: [0.04 + r() * 0.05, 0.004 + r() * 0.01, (r() - 0.5) * 0.02], wobble: 0.08, life: 9 + r() * 8, sprite: r() < 0.8 ? 'm1' : 'dust', color: r() < 0.5 ? '#fff8e0' : '#eef4ff', bright: 0.55 + r() * 0.4, twinkle: 0.6 + r() * 2, fadeIn: 0.25 });
  }
  get done() { return this.age >= 1 && (!this.pre || this.pre.progress() >= 1); }
  onClick() { this.push(); return true; }
  onMove() { const hv = !!this.ray([this.plaque.mesh])[0]; if (hv && !this.plaque.hover) { audio.play('ui_hover', { vol: 0.35 }); this.glintT = 0; } this.plaque.hover = hv; }
  // ROT: fine pixel particles as it decays: spores puff off the bruises and wander up; mould hyphae sprout on the rot;
  // fruit flies arrive and dart round it; juice drips from the slumping base and splashes; dust puffs as it slumps.
  rotFx(dt, prev, age) {
    const A = this.A, r = this.rnd, ac = this.acc, M = this.motes, B = this.body(); const C = B.C, base = V(C.x, 0.02, C.z);
    const rot = Math.max(0, Math.min(1, (age - 0.34) / 0.3)); const col = A.collapse; if (rot <= 0) return;
    const SP = ['#b4bc8a', '#9aa874', '#c8c4a0', '#86906a', '#d8d8b0'];
    ac.spore += dt * rot * 14; while (ac.spore > 1) { ac.spore--; const p = A.skinPoint(V(), r); const o = p.clone().sub(C).normalize();
      M.spawn({ pos: p.addScaledVector(o, 0.008), vel: [o.x * 0.03 + (r() - 0.5) * 0.04, 0.04 + r() * 0.05, o.z * 0.03 + (r() - 0.5) * 0.04], drag: 0.9, grav: -0.02, wobble: 0.2, life: 2 + r() * 2.4, sprite: r() < 0.6 ? 'm1' : r() < 0.7 ? 'spore1' : 'spore2', color: SP[Math.floor(r() * SP.length)], bright: 0.7 + r() * 0.3, fadeIn: 0.3 }); }
    ac.mould += dt * rot * 7; while (ac.mould > 1) { ac.mould--; const p = A.skinPoint(V(), r); if (p.y < 0.03) continue; p.addScaledVector(p.clone().sub(C).normalize(), 0.008); M.spawn({ pos: p, life: 2.2 + r() * 1.8, seq: 'mould', fps: 3 + r(), once: true, color: r() < 0.6 ? '#e2ead0' : '#b8c8a0', bright: 0.85, fadeIn: 0.04 }); }
    if (age > 0.4) { ac.fly += dt * 1.3; while (ac.fly > 1) { ac.fly--; const a = r() * Math.PI * 2; M.spawn({ pos: [C.x + Math.cos(a) * 0.9, 0.3 + r() * 0.5, C.z + Math.sin(a) * 0.6], vel: [0, 0, 0], life: 3 + r() * 2.5, seq: 'fly', fps: 24, buzz: { at: [C.x + (r() - 0.5) * 0.25, C.y + 0.1 + r() * 0.15, C.z + (r() - 0.5) * 0.25], k: 0.5 + r() * 0.3 }, color: '#2a2622', bright: 1, fadeIn: 0.25 }); } }
    if (col > 0.04) { ac.drip += dt * (0.5 + col * 2.5); while (ac.drip > 1) { ac.drip--; let lo = null; for (let k = 0; k < 4; k++) { const q = A.skinPoint(V(), r); if (!lo || q.y < lo.y) lo = q; } M.spawn({ pos: lo, vel: [0, -0.02, 0], grav: 1.1, drag: 0.3, life: 2.2, seq: 'drip', fps: 5, once: true, color: r() < 0.5 ? '#9a6a2a' : '#7a4a1e', bright: 0.95, fadeIn: 0.05, floor: 0.008 }); } }
    const cs = Math.floor(col * 4); if (cs > (this.cstep || 0)) { this.cstep = cs; this.puff(base, 10 + cs * 3, 0.6 + cs * 0.12); this.ph.sqV += 3; audio.play('apple_squish', { vol: 0.18, rate: 0.8 }); }
  }
  puff(p, n, s = 1) { const r = this.rnd; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r() * 0.4, sp = (0.12 + r() * 0.16) * s;
    this.motes.spawn({ pos: [p.x + Math.cos(a) * 0.12, p.y + r() * 0.03, p.z + Math.sin(a) * 0.1], vel: [Math.cos(a) * sp, 0.04 + r() * 0.06, Math.sin(a) * sp * 0.8], drag: 2.6, grav: -0.03, life: 1.1 + r() * 0.8, seq: 'puff', fps: 3.2 + r(), once: true, color: r() < 0.5 ? '#9a8a74' : '#7a6c5e', bright: 0.75, fadeIn: 0.02 }); } }
  update(dt, t) {
    const el = (performance.now() - this.t0) / 1000; const prog = this.pre ? Math.min(1, this.pre.progress()) : 1; const target = Math.min(prog, el / 7.5); const A = this.A, r = this.rnd, ac = this.acc;
    const prev = this.age * AGE_MAX; this.age = Math.min(1, this.age + Math.max(0, target - this.age) * Math.min(1, dt * 3) + (target > this.age ? 0.0006 : 0)); const age = this.age * AGE_MAX; A.set(age); A.gloss(0.6 * (1 - sm(0.12, 0.4, age)));
    const pct = Math.min(100, Math.max(Math.round(window.__bootPct || 0), Math.floor(this.age * 100 + 0.001))); if (pct !== this.shown) { const m = Math.floor(pct / 25) > Math.floor(Math.max(0, this.shown) / 25); this.paintPlaque(pct); if (m) { this.plaque.hit(pct >= 100 ? 1 : 0.45); this.glintT = 0; audio.play(pct >= 100 ? 'chime_soft' : 'wood_knock', { vol: pct >= 100 ? 0.5 : 0.12, rate: 1.4 }); } }
    if (this._lay?.[0] !== this.engine.uiFullW || this._lay?.[1] !== this.engine.uiFullH) this.layoutPlaque();
    this.physics(dt); const ph = this.ph, B = this.body();
    // the apple: rolled / rocked / squished about its heart
    { const sq = Math.max(-0.2, Math.min(0.3, ph.sq * 0.1)); A.group.position.set(ph.p.x, ph.lift, ph.p.z); A.group.scale.set(0.62 * (1 + sq * 0.5), 0.62 * (1 - sq), 0.62 * (1 + sq * 0.5));
      const tl = ph.tilt.length(); const q = ph.q.clone(); if (tl > 1e-5) q.premultiply(new THREE.Quaternion().setFromAxisAngle(ph.tilt.clone().divideScalar(tl), Math.min(0.45, tl * 0.4)));
      const ap = A.apple; const c = V(0, 0.42, 0); ap.quaternion.copy(q); ap.position.copy(c).sub(c.clone().applyQuaternion(q)); A.group.updateMatrixWorld(true); }
    // the worms push out of their holes (age 0.6 .. 0.8 of the time-lapse), one lets go and crawls off into the grass
    { const col = A.collapse; this._hw = []; this._nw = []; const kick = this._kick || 0; this._kick = 0;
      this.worms.forEach((w, i) => { const d = HOLES[i]; const lp = d.clone().multiplyScalar(0.5).add(V(0, 0.42, 0)); const yq = lp.y * (1 - 0.42 * col) + 0.03 * col; const sx = 1 + 0.17 * col * sm(0.85, 0.05, lp.y); const hl = V(lp.x * sx, yq, lp.z * sx).addScaledVector(d, -0.04 * col);
        const hw = A.apple.localToWorld(hl.clone()); const nw = V(d.x, d.y / Math.max(0.6, 1 - 0.42 * col), d.z).transformDirection(A.apple.matrixWorld); this._hw[i] = hw; this._nw[i] = nw;
        w.e = sm(0.6 + i * 0.035, 0.79 + i * 0.02, age); if (i === 1 && age > 0.8 && !w.free) { w.free = true; w.startle = 0; w.heading = Math.atan2(w.p[WN - 1].z - B.C.z, w.p[WN - 1].x - B.C.x); audio.play('apple_squish', { vol: 0.2, rate: 1.9 }); }
        if (w.e > 0 && !w.popped) { w.popped = true; audio.play('pop', { vol: 0.12, rate: 1.4 + i * 0.15 }); }
        if (w.e > 0 || w.free) { const n = dt > 1 / 45 ? 2 : 1; for (let s = 0; s < n; s++) w.step(dt / n, t, hw, nw, B.C, B.Ra, B.ky, s ? 0 : kick); } }); }
    // the juice stain spreads under the slumping fruit
    { const g = ease((A.collapse - 0.05) / 0.9); this.stain.visible = g > 0.01; this.stain.position.set(ph.p.x * 0.7, 0.004, ph.p.z * 0.7); this.stain.scale.setScalar(0.55 + g * 0.3); this.stainM.alphaTest = Math.max(0.3, 0.98 - g * 0.7); }
    // the leaves: brushed by the rolling apple, skittering and settling
    for (const L of this.leaves) { const dx = L.p.x - B.C.x, dz = L.p.z - B.C.z, d = Math.hypot(dx, dz), R = B.Ra + 0.06; if (d < R && ph.v.length() > 0.02) { L.v.add(V(dx, 0, dz).normalize().multiplyScalar((R - d) * 4 + ph.v.length() * 0.6)); L.spin += (Math.random() - 0.5) * 6; L.lift = Math.max(L.lift, 0.04); }
      L.v.multiplyScalar(Math.exp(-dt * 4)); L.p.addScaledVector(L.v, dt); L.yaw += L.spin * dt; L.spin *= Math.exp(-dt * 3); L.lift = Math.max(0, L.lift - dt * 0.12);
      L.m.position.set(L.p.x, L.p.y + L.lift + Math.sin(t * 1.3 + L.yaw * 3) * 0.002, L.p.z); L.m.rotation.set(-Math.PI / 2 + L.tilt * 0.3, 0, 0); L.m.rotateZ(L.yaw); if (L.lift > 0) L.m.rotateX(L.lift * 8); }
    // particles: dust in the air (and denser in the shafts), the rot's spores, mould, flies, drips
    ac.dust += dt * 6; while (ac.dust > 1) { ac.dust--; this.dust(); }
    ac.shaft += dt * 9; while (ac.shaft > 1) { ac.shaft--; const s = this.shafts[(r() * 3) | 0]; const u = 0.05 + r() * 0.55; const p = s.userData.foot.clone().addScaledVector(SUN, u * 3.6).add(V((r() - 0.5) * s.userData.w * 0.8, 0, (r() - 0.5) * s.userData.w * 0.8));
      this.motes.spawn({ pos: p, vel: [(r() - 0.5) * 0.03, (r() - 0.4) * 0.02, (r() - 0.5) * 0.03], wobble: 0.06, life: 3 + r() * 3, sprite: r() < 0.85 ? 'm1' : 't3', color: '#fffdf4', bright: 1.1 + r() * 0.6, twinkle: 1 + r() * 2, fadeIn: 0.5 }); }
    this.rotFx(dt, prev, age);
    // the pointer parts the grass a little where it rests on the ground (and a tap bows it hard)
    { const ray = this.pointerRay(); const tt = -ray.origin.y / ray.direction.y; if (tt > 0) { const p = ray.at(tt, V()); T.WIND.ptr.value.set(p.x, 0, p.z); T.WIND.ptrR.value = 0.32; } T.WIND.ptrK.value += ((this.input.isTouch ? 0 : 0.6) - T.WIND.ptrK.value) * Math.min(1, dt * 3); }
    // light: the shafts turn to face the lens round their own axes and breathe; the canopy sways so the dapples shimmer
    for (const s of this.shafts) { s.material.uniforms.uTime.value = t; const c = s.userData.c, ax = SUN.clone(), to = this.camera.position.clone().sub(c); const xa = V().crossVectors(ax, to).normalize(), za = V().crossVectors(xa, ax).normalize(); s.matrix.makeBasis(xa, ax, za).scale(s.scale).setPosition(c); s.matrixAutoUpdate = false; s.matrixWorldNeedsUpdate = true; }
    this.canopy.rotation.z = Math.sin(t * 0.31) * 0.018; this.canopy.position.x += Math.sin(t * 0.43) * 0.0004;
    // the plaque: a sweep of light across the gilt now and then (and on hover / milestones)
    this.glintT += dt * (this.plaque.hover ? 0.9 : 0.55); const gu = this.glint.material.uniforms; gu.uT.value = this.glintT < 1.4 ? -0.2 + this.glintT : 9; if (this.glintT > 6) this.glintT = 0; this.plaque.update(dt);
    // the camera: low over the grass, close on the fruit, drifting gently; held back on tall screens so it all fits
    { const asp = this.engine.aspect, kk = Math.pow(Math.max(1, 1.3 / asp), 0.5), fov = 34 * Math.pow(Math.max(1, 1.3 / asp), 0.35); const lv = this.leaving ? ease((performance.now() - this.leaving) / 1400) : 0;
      const cp = V(0.5 + Math.sin(t * 0.17) * 0.06, 0.92 + Math.sin(t * 0.23) * 0.025, 2.3).multiplyScalar(kk).add(V(ph.p.x * 0.3, 0, ph.p.z * 0.3)); const look = V(ph.p.x * 0.5, 0.14 - (kk - 1) * 0.16, ph.p.z * 0.5 - 0.05);
      if (lv > 0) { cp.lerp(V(0.3, 0.5, 1.2), lv * 0.6); look.lerp(V(-0.9, 1.6, -0.6), lv); }
      if (this.camera.aspect !== asp || this.camera.fov !== fov) { this.camera.aspect = asp; this.camera.fov = fov; this.camera.updateProjectionMatrix(); } this.camera.position.copy(cp); this.camera.lookAt(look); }
    this.motes.update(dt, t, this.engine.renderer); this.updateUI(dt);
    if (this.done && !this.leaving) { this.doneT = (this.doneT || 0) + dt; if (this.doneT > 0.9) this.leave(); }
  }
  leave() { // the apple has rotted away: the view lifts to the light through the leaves, then the galaxy swirl into the menu
    this.leaving = performance.now(); audio.play('magic_shimmer', { vol: 0.4 });
    setTimeout(() => { if (this.left) return; this.left = true; const wipe = { color: 0x0b0716, center: [0.5, 0.42], dur: 0.8, style: 'galaxy' };
      const j = this.game.journal; if (!j.seenPrologue && !j.loops && !save.loadRun() && !/[?&]noprologue\b/.test(location.search)) { this.game.playPrologue(); return; } // a FRESH boot: straight into the opening cinematic (the prologue ends in the tower menu)
      this.game.toMenu({ from: 'loading', wipe }); }, 1100);
  }
  dispose() { if (window.__loading?.scene === this) window.__loading = null; T.WIND.ptrK.value = 0; T.WIND.ptr.value.set(1e5, 0, 1e5); this.motes?.dispose(); for (const w of this.worms || []) w.geo.dispose(); for (const o of this.own || []) o.dispose?.(); super.dispose(); }
}

// ================================================================ THE MENU: the tower top at sunset (scenes/tower.js); the Hall of Memories is scenes/hall.js
export { MenuScene } from './tower.js';
