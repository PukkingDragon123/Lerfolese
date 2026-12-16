// Apple of Discord wrapper round the Limbo Phobia low-poly people (src/models/limbo/gg, ported from the user's own
// game, PukkingDragon123/fictional-octo-train): builds the bone hierarchy, the skinned body and its pixel-art page,
// and drives it with a small procedural animator (idle, attack, throw, hit, cast, cheer, death, talk).
// Bones are plain groups whose rest frames are world-aligned translations (the Limbo convention), so a joint's
// rotation.x swings a hanging limb back (negative = forward) and tips an upright one forward.
import * as THREE from 'three';
import { BONES, BONE_PARENT, rigDims } from './humanModel.js';
import { GGSkin } from './gg/skin.js';
import { specOf } from './gg/spec.js';
import { SEC_BONES, SEC_PARENT } from './gg/types.js';
import { clothRecorder, SkinnedCloth } from './cloth.js';
import { ggProps } from './gg/body.js';

const DEF = { skin: 0xe8b98f, hair: 0x3b2a1e, hairStyle: 'short', face: 0, build: 'average', height: 1 };
let GRAD = null;
/** 3-band cel ramp for MeshToonMaterial (clean planes that read under the ink outline pass) */
export function toonGradient() {
  if (!GRAD) { GRAD = new THREE.DataTexture(new Uint8Array([104, 104, 104, 255, 168, 168, 168, 255, 228, 228, 228, 255]), 3, 1, THREE.RGBAFormat); GRAD.minFilter = GRAD.magFilter = THREE.NearestFilter; GRAD.generateMipmaps = false; GRAD.needsUpdate = true; }
  return GRAD;
}
export const toonMat = (o = {}) => new THREE.MeshToonMaterial({ gradientMap: toonGradient(), ...o });
const hashApp = (a) => { const s = JSON.stringify(a); let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** smooth shading for the lofted segments: average side-face normals over coincident vertices (caps stay flat),
 *  and flip V (the Limbo page is addressed top-down; r170 uploads DataTexture rows bottom-up) */
export function smoothSkin(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv; const acc = new Map(); const key = (i) => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
  const side = (i) => Math.abs(n.getY(i)) < 0.92;
  for (let i = 0; i < p.count; i++) { if (!side(i)) continue; const k = key(i); const a = acc.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); acc.set(k, a); }
  for (let i = 0; i < p.count; i++) { if (!side(i)) continue; const a = acc.get(key(i)); const l = Math.hypot(a[0], a[1], a[2]); if (l > 0.3) n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  n.needsUpdate = true; uv.needsUpdate = true;
}

/** anime-clean the painted page: 3x3 median kills pixel dither and speckle (flat cel colour fields);
 *  the hand-drawn face block and lids are left as painted */
export function cleanPage(d, S, k) {
  const skip = (x, y) => (x < 113 * k && y < 97 * k) || (x >= 231 * k && x < 256 * k && y >= 63 * k && y < 79 * k);
  const src = d.slice(); const r = [], g = [], b = [];
  for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
    const p = (y * S + x) * 4; if (!src[p + 3] || skip(x, y)) continue; r.length = g.length = b.length = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = ((y + j) * S + x + i) * 4; if (!src[q + 3]) continue; r.push(src[q]); g.push(src[q + 1]); b.push(src[q + 2]); }
    r.sort((a, c) => a - c); g.sort((a, c) => a - c); b.sort((a, c) => a - c); const m = r.length >> 1;
    const mu = (r[m] + g[m] + b[m]) / 3; d[p] = Math.max(0, Math.min(255, (mu + (r[m] - mu) * 1.35) * 0.84)); d[p + 1] = Math.max(0, Math.min(255, (mu + (g[m] - mu) * 1.35) * 0.84)); d[p + 2] = Math.max(0, Math.min(255, (mu + (b[m] - mu) * 1.35) * 0.84)); // median, richer and a touch darker (no washed-out peach under the strong sun)
  }
}

const opts_cloth = (o) => o?.clothTex !== false;
export class LimboBody {
  /** app: Limbo Appearance; outfit: Limbo Outfit (LookParts); opts: { severed: ['shin_l', ...], overrides (SpecOverrides), hook(painters, P, spec), hd, paint, material } */
  constructor(app, outfit = {}, { severed = [], overrides = {}, hook = null, hd = true, paint = true, material = null, lowpoly = false } = {}) {
    this.app = { ...DEF, ...app }; const S = hd ? 512 : 256;
    const data = new Uint8Array(S * S * 4); const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; // smooth painted look (the page pads every face, so no bleeding) tex.generateMipmaps = false; tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace;
    this.tex = tex; this.gg = new GGSkin(hd ? 2 : 1, { tex, data });
    this.root = new THREE.Group(); this.bones = {};
    for (const b of BONES) { const g = new THREE.Group(); g.name = b; g.userData.rigBone = true; this.bones[b] = g; } // rigBone: the procedural layers (gfx/ragdoll.js Flex, gfx/acting.js) drive these too
    for (const b of BONES) { const p = BONE_PARENT[b]; (p ? this.bones[p] : this.root).add(this.bones[b]); }
    for (const b of SEC_BONES) { const g = new THREE.Group(); g.name = b; this.bones[SEC_PARENT[b]].add(g); this.bones[b] = g; }
    this.dims = rigDims(this.app); for (const b of BONES) this.bones[b].position.fromArray(this.dims.off[b]);
    const spec = specOf(this.app, outfit, this.dims, hashApp(this.app), {}, overrides); if (hook) spec.hook = hook; if (lowpoly) spec.lowpoly = true; this.spec = spec;
    const rec = paint && opts_cloth(overrides) ? clothRecorder(S, this.app) : null; if (rec) spec.hook = rec.hook(spec.hook); // real woven cloth on the page (cloth.js)
    const boneIndex = (b) => { const si = SEC_BONES.indexOf(b); return si >= 0 ? BONES.length + si : BONES.indexOf(b); };
    const geo = this.gg.build(spec, this.dims, new Set(severed), 0, boneIndex); this.P = this.gg.P;
    smoothSkin(geo);
    const inv = BONES.map((b) => { const r = this.dims.rest[b]; return new THREE.Matrix4().makeTranslation(-r[0], -r[1], -r[2]); });
    const piv = this.gg.plan?.pivots ?? {}; const r = this.dims.rest, s = this.dims.s;
    const def = { pack: [0, 1.42 * s, -0.14 * s], hair: [0, r.head[1] + 0.03 * s, r.head[2] - 0.05 * s], coat: [0, r.spine[1] + 0.02 * s, 0], badge: [0, r.neck[1] - 0.02 * s, 0.07 * s], bust: [0, r.chest[1] + 0.08 * s, 0.06 * s] };
    for (const b of SEC_BONES) { const p = piv[b] ?? def[b], par = r[SEC_PARENT[b]]; this.bones[b].position.set(p[0] - par[0], p[1] - par[1], p[2] - par[2]); inv.push(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])); this.rest = this.rest || {}; this.rest[b] = p; }
    this.skeleton = new THREE.Skeleton([...BONES, ...SEC_BONES].map((b) => this.bones[b]), inv);
    this.mesh = new THREE.SkinnedMesh(geo, material || toonMat({ map: tex })); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.root.add(this.mesh); this.mesh.bind(this.skeleton, new THREE.Matrix4());
    if (paint) { this.gg.paintAll(spec, this.app, {}, 'base'); cleanPage(this.tex.image.data, S, hd ? 2 : 1); rec?.apply(this.tex.image.data); this.gg.base?.set?.(this.tex.image.data); this.tex.needsUpdate = true; }
    geo.computeBoundingBox(); this.box = geo.boundingBox.clone(); this.height = this.box.max.y;
    this.cloth = overrides.clothSim === false ? null : new SkinnedCloth(this); if (this.cloth?.off) this.cloth = null; // coat tails / skirts swing on a verlet grid
  }
  /** rest-pose (body space) position of a bone */
  restOf(b) { return this.rest?.[b] ? new THREE.Vector3(...this.rest[b]) : new THREE.Vector3(...this.dims.rest[b]); }
  /** parent obj under `bone` so that its coordinates are rest-pose body-space coordinates */
  attach(obj, bone, cancelScale = 1) { const g = new THREE.Group(); g.position.copy(this.restOf(bone)).multiplyScalar(-1); g.add(obj); if (cancelScale !== 1) { const f = new THREE.Group(); f.scale.setScalar(1 / cancelScale); f.add(g); this.bones[bone].add(f); } else this.bones[bone].add(g); obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); return g; }
  setExpression(name, hold = 0) { this.gg.setExpression(name, hold); }
  talk(sec) { this.gg.talk(sec); }
  update(dt) { this.gg.update(dt); if (this.cloth && dt > 0) { this.root.updateWorldMatrix(true, true); this.cloth.step(dt); } }
}

// ---------------------------------------------------------------- procedural animator
const DUR = { attack: 1.0, strike: 1.0, throw: 0.8, hit: 0.75, cast: 1.1, cheer: 1.4, death: 1.5, punch: 1.0 };
/** seconds from act('attack') to the strike landing (anticipation -> strike) */
export const IMPACT = 0.45;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export class LimboAnim {
  constructor(L, { sway = 1, speed = 1, fall = true } = {}) { this.fall = fall; this.L = L; this.t = Math.random() * 10; this.mode = 'idle'; this.mt = 0; this.hold = false; this.sway = sway; this.speed = speed; this.dead = 0; this.extra = null; }
  play(mode, { hold = false } = {}) { this.mode = mode; this.mt = 0; this.hold = hold; }
  /** pose = { joint: [x, y, z] } accumulated; extra(pose, t) may add per-character offsets */
  update(dt) {
    const B = this.L.bones; this.t += dt * this.speed; this.mt += dt; const t = this.t, sw = this.sway;
    const P = {}; const add = (j, x = 0, y = 0, z = 0) => { const p = (P[j] ||= [0, 0, 0]); p[0] += x; p[1] += y; p[2] += z; };
    // idle: breathing, weight shift, relaxed arms
    add('chest', Math.sin(t * 1.6) * 0.02); add('spine', 0, Math.sin(t * 0.7) * 0.04 * sw, Math.sin(t * 0.9) * 0.025 * sw); add('hips', 0, 0, -Math.sin(t * 0.9) * 0.02 * sw);
    add('head', Math.sin(t * 1.3) * 0.03, Math.sin(t * 0.5) * 0.1 * sw, 0);
    add('uarmL', -0.05 + Math.sin(t * 1.6) * 0.03, 0, 0.1); add('uarmR', -0.05 + Math.sin(t * 1.6 + 1) * 0.03, 0, -0.1); add('farmL', -0.25); add('farmR', -0.25);
    add('fing1L', 0, 0, -0.5); add('fing1R', 0, 0, 0.5); add('fing2L', 0, 0, -0.6); add('fing2R', 0, 0, 0.6);
    const d = DUR[this.mode] || 1; const p = this.mt / d; const e = Math.sin(Math.min(1, p) * Math.PI); this.drop = 0; this.fwd = 0;
    switch (this.mode) {
      case 'attack': case 'punch': { // anticipation (wind back + crouch) -> strike (step in, twist through) -> follow-through -> recover
        const a = ss(0, 0.4, p) * (1 - ss(0.4, 0.5, p)), k = ss(0.4, 0.5, p) * (1 - ss(0.68, 1.0, p));
        add('uarmR', 0.95 * a - 1.75 * k, 0, -0.25 * a - 0.1 * k); add('farmR', -1.1 * a - 0.25 * k); add('handR', 0.4 * a - 0.3 * k);
        add('chest', -0.12 * a + 0.32 * k, -0.55 * a + 0.5 * k); add('spine', -0.05 * a + 0.2 * k, -0.2 * a + 0.2 * k); add('head', 0.12 * a - 0.12 * k, 0.3 * a - 0.2 * k);
        add('uarmL', -0.45 * a + 0.35 * k, 0, 0.35 * a + 0.2 * k); add('farmL', -0.8 * a - 0.3 * k);
        add('thighL', -0.3 * a - 0.55 * k); add('shinL', 0.55 * a + 0.35 * k); add('thighR', 0.1 * a + 0.35 * k); add('shinR', 0.5 * a + 0.25 * k); add('footL', -0.2 * a); add('footR', -0.2 * a);
        this.drop = 0.07 * a + 0.04 * k; this.fwd = -0.05 * a + 0.13 * k; break; }
      case 'strike': { // serpent strike: coil back, lash forward with both claws
        const a = ss(0, 0.4, p) * (1 - ss(0.4, 0.5, p)), k = ss(0.4, 0.5, p) * (1 - ss(0.7, 1.0, p));
        add('spine', -0.35 * a + 0.45 * k); add('chest', -0.3 * a + 0.4 * k); add('neck', -0.2 * a + 0.2 * k); add('head', -0.25 * a - 0.1 * k);
        add('uarmL', 0.6 * a - 1.5 * k, 0, 0.5 * a); add('uarmR', 0.6 * a - 1.5 * k, 0, -0.5 * a); add('farmL', -0.9 * a - 0.2 * k); add('farmR', -0.9 * a - 0.2 * k);
        this.drop = 0.05 * a; this.fwd = -0.08 * a + 0.16 * k; break; }
      case 'throw': { const w = p < 0.4 ? ss(0, 0.4, p) : 1 - ss(0.4, 0.65, p) * 2; add('uarmR', -1.2 * Math.max(0, w) + (p > 0.4 ? -1.6 * e : -1.2 * e), 0, -0.3 * e); add('farmR', -1.0 * e); add('chest', -0.1 * w + 0.15 * e, 0.3 * w); break; }
      case 'hit': { // stagger: snap back, a step back on one leg, arms flung, recover
        const k = ss(0, 0.1, p) * (1 - ss(0.35, 1, p)); const w = Math.sin(p * 18) * 0.06 * k;
        add('spine', -0.38 * k); add('chest', -0.25 * k, 0.18 * k + w); add('head', -0.45 * k, 0.25 * k);
        add('uarmL', -0.5 * k, 0, 0.65 * k); add('uarmR', 0.35 * k, 0, -0.75 * k); add('farmL', -0.7 * k); add('farmR', -0.5 * k);
        add('thighR', 0.4 * k); add('shinR', 0.3 * k); add('thighL', -0.15 * k); add('shinL', 0.45 * k);
        this.drop = 0.05 * k; this.fwd = -0.12 * k; break; }
      case 'cast': add('uarmL', -1.5 * e, 0, 0.2 * e); add('uarmR', -1.5 * e, 0, -0.2 * e); add('farmL', -0.3 * e); add('farmR', -0.3 * e); add('chest', -0.12 * e); add('head', -0.15 * e); break;
      case 'cheer': { const k = Math.min(1, p * 4) * (1 - ss(0.8, 1, p)); add('uarmL', -0.3 * k, 0, 2.5 * k); add('uarmR', -0.3 * k, 0, -2.5 * k); add('farmL', 0, 0, 0.3 * k + Math.sin(t * 14) * 0.15 * k); add('farmR', 0, 0, -0.3 * k - Math.sin(t * 14) * 0.15 * k); add('head', -0.2 * k); break; }
      case 'death': { // stagger, knees give, a gravity fall onto the back with a small bounce, limbs splay
        const k1 = ss(0, 0.2, p), f = p < 0.2 ? 0 : Math.min(1, ((p - 0.2) / 0.45) ** 2), b = p > 0.65 ? Math.sin(Math.min(1, (p - 0.65) / 0.2) * Math.PI) * 0.12 * (1 - ss(0.85, 1, p)) : 0;
        this.dead = Math.max(0, f - b * 0.6);
        add('head', -0.4 * k1 + 0.5 * f, 0.3 * f); add('spine', -0.2 * k1 + 0.15 * f); add('chest', -0.15 * k1);
        add('uarmL', -0.6 * k1 * (1 - f), 0, 0.5 * k1 + 0.7 * f); add('uarmR', -0.4 * k1 * (1 - f), 0, -0.4 * k1 - 0.8 * f); add('farmL', -0.5 * f); add('farmR', -0.3 * f);
        add('thighL', -0.5 * k1 - 0.4 * f); add('thighR', -0.2 * k1 - 0.7 * f); add('shinL', 0.9 * k1 + 0.3 * f); add('shinR', 0.5 * k1 + 0.6 * f); this.drop = 0.1 * k1 * (1 - f); break; }
    }
    if (this.mode !== 'idle' && this.mode !== 'death' && this.mt > d) this.mode = 'idle';
    this.extra?.(add, t, this);
    for (const j in B) { if (SEC_BONES.includes(j)) continue; const p2 = P[j]; if (p2) B[j].rotation.set(p2[0], p2[1], p2[2]); else B[j].rotation.set(0, 0, 0); }
    const hips = B.hips; hips.position.y = this.L.dims.off.hips[1] * (1 - this.drop); hips.position.z = this.fwd; if (this.fall) { hips.position.y = this.L.dims.off.hips[1] - this.dead * this.L.dims.off.hips[1] * 0.78; hips.rotation.x += -this.dead * 1.25; }
    this.L.update(dt);
  }
}

// ================================================================== HumanRig: one continuous low-poly body on the Limbo rig
// Isaac's body, generalised for every humanoid. The Limbo skeleton (BONES / rigDims, the secondary hair + coat bones),
// the Limbo animator and the spring cloth drive a hand-planned faceted mesh: ring lofts with deliberate edge flow
// (columns at chosen angles, rows at anatomical landmarks taken from the Limbo proportions P, so every attachment
// still lands where it did), weights blended across the joints so the limbs bend as one surface. Builds: lean, heavy,
// hulking, female (bust, waist, hips) from the Limbo body parameters; a planned plane head (jaw, chin, brow, cheek
// tunable), faceted hair locks or a beard, ears on short-haired heads. Textures: a pixel page baked per texel from
// the rest-pose surface (point, face normal, part, material) through the same painter / paint-hook interface as the
// Limbo page, so each creature's own hook (fur, scales, bronze, bone, cloth) paints its continuous body. The face is
// pixelled into its own small page (eyes, brows, mouth per expression, blinks, gaze, talk).
export const ALLB = [...BONES, ...SEC_BONES]; export const BIX = Object.fromEntries(ALLB.map((b, i) => [b, i]));
export const lin = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
export const RAD = Math.PI / 180; const TAU = Math.PI * 2;
export const ring = (angles, fn) => angles.map((a) => fn(a * RAD, a));
export const around = (n, off = 0) => Array.from({ length: n + 1 }, (_, i) => -180 + off + (360 * i) / n);
export const hh = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
export const set3 = (o, c, k = 1) => { o[0] = Math.min(255, c[0] * k); o[1] = Math.min(255, c[1] * k); o[2] = Math.min(255, c[2] * k); };
const rgbOf = (n) => (Array.isArray(n) ? n.slice(0, 3) : [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
const mulc = (c, k) => [Math.min(255, c[0] * k[0]), Math.min(255, c[1] * k[1]), Math.min(255, c[2] * k[2])];
export class Geo { // faceted, non-indexed triangles: position, uv, four skin influences, a painter tag per triangle
  constructor() { this.P = []; this.U = []; this.SI = []; this.SW = []; this.TG = []; this.tag = null; }
  vert(v) { this.P.push(v.p[0], v.p[1], v.p[2]); this.U.push(v.uv[0], v.uv[1]); const e = Object.entries(v.w).filter((q) => q[1] > 1e-3).sort((a, b) => b[1] - a[1]).slice(0, 4); const s = e.reduce((a, q) => a + q[1], 0) || 1; for (let k = 0; k < 4; k++) { this.SI.push(e[k] ? BIX[e[k][0]] : 0); this.SW.push(e[k] ? e[k][1] / s : 0); } }
  tri(a, b, c) { const ab = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], ac = [c.p[0] - a.p[0], c.p[1] - a.p[1], c.p[2] - a.p[2]]; if (Math.hypot(ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]) < 1e-9) return; this.vert(a); this.vert(b); this.vert(c); this.TG.push(this.tag); }
  /** a quad, wound to face away from `ctr` (and inward when flip), split along its flatter diagonal (clean planes, no sawtooth) */
  quad(a, b, c, d, ctr, flip = false) {
    const m = [0, 1, 2].map((k) => (a.p[k] + b.p[k] + c.p[k] + d.p[k]) / 4); const u = [c.p[0] - a.p[0], c.p[1] - a.p[1], c.p[2] - a.p[2]], v = [d.p[0] - b.p[0], d.p[1] - b.p[1], d.p[2] - b.p[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; let out = n[0] * (m[0] - ctr[0]) + n[1] * (m[1] - ctr[1]) + n[2] * (m[2] - ctr[2]) > 0; if (flip) out = !out;
    const nt = (x, y, z) => { const e1 = [y.p[0] - x.p[0], y.p[1] - x.p[1], y.p[2] - x.p[2]], e2 = [z.p[0] - x.p[0], z.p[1] - x.p[1], z.p[2] - x.p[2]]; const q = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l]; };
    const dt = (m1, m2) => m1[0] * m2[0] + m1[1] * m2[1] + m1[2] * m2[2]; const flatAC = dt(nt(a, b, c), nt(a, c, d)), flatBD = dt(nt(a, b, d), nt(b, c, d));
    if (flatAC >= flatBD - 1e-4) { if (out) { this.tri(a, b, c); this.tri(a, c, d); } else { this.tri(a, c, b); this.tri(a, d, c); } }
    else if (out) { this.tri(a, b, d); this.tri(b, c, d); } else { this.tri(a, d, b); this.tri(b, d, c); }
  }
  /** loft between rings (each an array of verts, closed by repeating the first point); ctr(k) = the axis point (default: the band's centroid) */
  loft(rings, ctr = null, { flip = false, skip = null } = {}) { for (let k = 0; k < rings.length - 1; k++) { const A = rings[k], B = rings[k + 1]; let c = ctr?.(k); if (!c) { c = [0, 0, 0]; for (const v of [...A, ...B]) for (let q = 0; q < 3; q++) c[q] += v.p[q] / (A.length + B.length); } for (let i = 0; i < A.length - 1; i++) if (!skip?.(i, k)) this.quad(A[i], A[i + 1], B[i + 1], B[i], c, flip); } }
  cap(ring, mid, out) { for (let i = 0; i < ring.length - 1; i++) { const a = ring[i], b = ring[i + 1]; const n = [(b.p[1] - a.p[1]) * (mid.p[2] - a.p[2]) - (b.p[2] - a.p[2]) * (mid.p[1] - a.p[1]), (b.p[2] - a.p[2]) * (mid.p[0] - a.p[0]) - (b.p[0] - a.p[0]) * (mid.p[2] - a.p[2]), (b.p[0] - a.p[0]) * (mid.p[1] - a.p[1]) - (b.p[1] - a.p[1]) * (mid.p[0] - a.p[0])]; if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0) this.tri(a, b, mid); else this.tri(a, mid, b); } }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.SW, 4)); g.computeVertexNormals(); g.userData.tags = this.TG; return g;
  }
}
/** a crisp pixel page from RGBA bytes */
export function pageTex(D, W, H) { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(new ImageData(D, W, H), 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 4; return t; }
const PARTOF = (b) => b === 'hips' || b === 'spine' || b === 'chest' || b === 'pack' || b === 'bust' || b === 'badge' ? 'torso' : b === 'coat' ? 'skirt' : b === 'hair' || b === 'head' || b === 'lids' ? 'head' : b === 'neck' ? 'neck' : /^(fing|thumb|hand)/.test(b) ? 'hand' : /^shin/.test(b) ? 'calf' : b.replace(/[LR]$/, '');
/** bake: every texel of every tagged triangle gets its rest-pose point, face normal, part and material, and is painted by painters[mat] */
export function rasterize(geo, W, H, D, done, painters) {
  const pa = geo.attributes.position.array, ua = geo.attributes.uv.array, si = geo.attributes.skinIndex.array, sw = geo.attributes.skinWeight.array, tags = geo.userData.tags || [];
  const c = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 1, part: '', mat: '', bone: '', side: 0, px: 0, py: 0 }, o = [0, 0, 0, 255];
  for (let t = 0; t < tags.length; t++) {
    const tg = tags[t]; if (!tg) continue; const i = t * 3, q = i * 3;
    const ax = ua[i * 2] * W, ay = (1 - ua[i * 2 + 1]) * H, bx = ua[i * 2 + 2] * W, by = (1 - ua[i * 2 + 3]) * H, cx = ua[i * 2 + 4] * W, cy = (1 - ua[i * 2 + 5]) * H;
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-9) continue;
    const e1 = [pa[q + 3] - pa[q], pa[q + 4] - pa[q + 1], pa[q + 5] - pa[q + 2]], e2 = [pa[q + 6] - pa[q], pa[q + 7] - pa[q + 1], pa[q + 8] - pa[q + 2]];
    const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], nl = Math.hypot(nx, ny, nz) || 1; c.nx = nx / nl; c.ny = ny / nl; c.nz = nz / nl;
    let bw = -1, bi = 0; for (let k = 0; k < 4; k++) if (sw[i * 4 + k] > bw) { bw = sw[i * 4 + k]; bi = si[i * 4 + k]; }
    c.bone = ALLB[bi]; c.part = tg.part || PARTOF(c.bone); c.mat = tg.mat; c.tg = tg; c.side = /L$/.test(c.bone) ? 1 : /R$/.test(c.bone) ? -1 : 0; const fn = painters[tg.mat] || painters.body;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5; const w0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, w1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d, w2 = 1 - w0 - w1;
      if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02) continue;
      c.x = pa[q] * w0 + pa[q + 3] * w1 + pa[q + 6] * w2; c.y = pa[q + 1] * w0 + pa[q + 4] * w1 + pa[q + 7] * w2; c.z = pa[q + 2] * w0 + pa[q + 5] * w1 + pa[q + 8] * w2; c.px = x; c.py = y;
      o[0] = o[1] = o[2] = 0; o[3] = 255; c.lay = null; fn(c, o); const k = (y * W + x) * 4; D[k] = o[0]; D[k + 1] = o[1]; D[k + 2] = o[2]; D[k + 3] = 255; done[y * W + x] = 1;
    }
  }
}
/** grow painted islands by a few texels so filtering never reaches the empty page */
export function dilate(D, done, W, H, passes = 2) {
  for (let p = 0; p < passes; p++) { const add = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x; if (done[o]) continue; const s = x > 0 && done[o - 1] ? o - 1 : x < W - 1 && done[o + 1] ? o + 1 : y > 0 && done[o - W] ? o - W : y < H - 1 && done[o + W] ? o + W : -1; if (s >= 0) add.push(o, s); }
    for (let i = 0; i < add.length; i += 2) { const o = add[i], s = add[i + 1]; D.copyWithin(o * 4, s * 4, s * 4 + 4); done[o] = 1; } }
}
export class Atlas { // parts packed in shelves; each painted in (angle, height) space by its own painter, or baked from the geometry
  constructor(W, H) { this.W = W; this.H = H; this.parts = []; this.x = 0; this.y = 0; this.rowH = 0; }
  /** reserve a w x h part (plus a 1-texel apron); paint(th, y, out, px, py) with th in [-PI, PI] and y in [y0, y1] (null: baked) */
  part(w, h, y0, y1, paint = null) { if (this.x + w + 2 > this.W) { this.x = 0; this.y += this.rowH; this.rowH = 0; } const r = { x: this.x + 1, y: this.y + 1, w, h, y0, y1, paint }; this.x += w + 2; this.rowH = Math.max(this.rowH, h + 2); this.parts.push(r); return r; }
  uv(r, th, y) { return [(r.x + ((th + Math.PI) / TAU) * r.w) / this.W, 1 - (r.y + (1 - (y - r.y0) / (r.y1 - r.y0)) * r.h) / this.H]; }
  paint(geo = null, painters = null) {
    const W = this.W, H = this.H, D = new Uint8ClampedArray(W * H * 4), done = new Uint8Array(W * H); const o = [0, 0, 0];
    for (const r of this.parts) { if (!r.paint) continue; for (let py = -1; py <= r.h; py++) for (let px = -1; px <= r.w; px++) {
      const qx = Math.min(r.w - 1, Math.max(0, px)), qy = Math.min(r.h - 1, Math.max(0, py)); const th = ((qx + 0.5) / r.w) * TAU - Math.PI, y = r.y1 - ((qy + 0.5) / r.h) * (r.y1 - r.y0);
      r.paint(th, y, o, qx, qy); const k = (r.y + py) * W + r.x + px, q = k * 4; D[q] = o[0]; D[q + 1] = o[1]; D[q + 2] = o[2]; D[q + 3] = 255; done[k] = 1; } }
    if (geo && painters) { rasterize(geo, W, H, D, done, painters); dilate(D, done, W, H, 3); }
    return pageTex(D, W, H);
  }
}

// ------------------------------------------------ the head: key profiles (head-local metres; r from the head axis at z = HZ, y up from the head joint)
// rows: 0 throat, 1 under-chin, 2 chin, 3 mouth, 4 upper lip, 5 cheek / mid nose, 6 eyes, 7 brow, 8 forehead, 9 upper forehead, 10 top, 11 crown, 12 pole
export const HZ = 0.026, HXS = 0.95;
export const HEADP = [
  [0, [[0.032, -0.064], [0.06, -0.072], [0.092, -0.054], [0.095, -0.014], [0.098, 0.014], [0.094, 0.04], [0.091, 0.063], [0.098, 0.083], [0.097, 0.113], [0.088, 0.142], [0.065, 0.17], [0.034, 0.186], [0, 0.191]]],
  [24, [[0.035, -0.06], [0.056, -0.068], [0.083, -0.054], [0.089, -0.013], [0.092, 0.014], [0.092, 0.039], [0.088, 0.063], [0.097, 0.083], [0.095, 0.113], [0.087, 0.142], [0.065, 0.17], [0.034, 0.186], [0, 0.191]]],
  [52, [[0.04, -0.046], [0.05, -0.056], [0.066, -0.046], [0.072, -0.01], [0.079, 0.016], [0.09, 0.042], [0.089, 0.064], [0.091, 0.085], [0.092, 0.114], [0.088, 0.143], [0.068, 0.17], [0.035, 0.186], [0, 0.191]]],
  [88, [[0.044, -0.032], [0.05, -0.04], [0.06, -0.03], [0.068, -0.004], [0.074, 0.02], [0.079, 0.044], [0.082, 0.066], [0.084, 0.086], [0.085, 0.114], [0.083, 0.143], [0.07, 0.17], [0.036, 0.186], [0, 0.191]]],
  [135, [[0.05, -0.016], [0.058, -0.01], [0.07, 0.004], [0.084, 0.028], [0.092, 0.05], [0.096, 0.072], [0.098, 0.092], [0.097, 0.11], [0.093, 0.13], [0.085, 0.152], [0.069, 0.172], [0.036, 0.187], [0, 0.191]]],
  [180, [[0.052, -0.016], [0.062, -0.006], [0.076, 0.012], [0.094, 0.036], [0.102, 0.06], [0.105, 0.082], [0.104, 0.1], [0.1, 0.12], [0.092, 0.14], [0.081, 0.158], [0.065, 0.175], [0.035, 0.188], [0, 0.191]]],
];
export const HCOLS = [0, 24, 52, 70, 88, 110, 135, 158, 180]; // few, broad planes across the face
/** head shapes: jaw / chin / brow ridge / cheekbones / width multipliers on the planned head */
export const HEADSHAPE = { male: null, female: { jaw: 0.93, chin: 0.95, brow: 0.975, cheek: 1.01, wide: 0.97 }, brute: { jaw: 1.1, chin: 1.05, brow: 1.06, cheek: 1.04, wide: 1.04 }, gaunt: { jaw: 0.97, chin: 1.03, brow: 1.04, cheek: 0.97, wide: 0.96 } };
export function headPt(thDeg, row, sh = null) { // interpolate the key profiles at an angle (deg, symmetric) and a fractional row
  const a = Math.abs(thDeg); let i = 0; while (i < HEADP.length - 2 && HEADP[i + 1][0] < a) i++; const [a0, P0] = HEADP[i], [a1, P1] = HEADP[i + 1]; const t = Math.min(1, Math.max(0, (a - a0) / (a1 - a0)));
  const r0 = Math.min(12, Math.floor(row)), r1 = Math.min(12, r0 + 1), f = row - r0; const L = (P) => [P[r0][0] * (1 - f) + P[r1][0] * f, P[r0][1] * (1 - f) + P[r1][1] * f];
  const p0 = L(P0), p1 = L(P1); let r = p0[0] * (1 - t) + p1[0] * t; const y = p0[1] * (1 - t) + p1[1] * t; const th = thDeg * RAD; let wx = 1;
  if (sh) { const jw = 1 - lin(3.5, 5.2, row), fr = 1 - lin(14, 40, a); r *= 1 + ((sh.jaw ?? 1) - 1) * jw * (1 - fr) + ((sh.chin ?? 1) - 1) * jw * fr + ((sh.brow ?? 1) - 1) * Math.max(0, 1 - Math.abs(row - 7.2) / 1.2) * (1 - lin(40, 80, a)) + ((sh.cheek ?? 1) - 1) * Math.max(0, 1 - Math.abs(row - 5) / 1.3) * lin(20, 45, a) * (1 - lin(80, 110, a)); wx = sh.wide ?? 1; }
  return [Math.sin(th) * r * HXS * wx, y, HZ + Math.cos(th) * r];
}
/** the hairline (fractional head row where the hair starts) round the head: a centre part, temples covered, ears covered */
export const hairRow = (thDeg) => { const a = Math.abs(thDeg); return a < 10 ? 8.9 : a < 30 ? 8.9 - (a - 10) * 0.03 : a < 60 ? 8.3 - (a - 30) * 0.057 : a < 95 ? 6.6 - (a - 60) * 0.11 : a < 140 ? 2.75 - (a - 95) * 0.02 : 1.85; };
const headCols = () => [...HCOLS.slice().reverse().map((a) => -a), ...HCOLS.slice(1)]; // -180 .. 180
/** the nose: a wedge with a bridge, a tip, wings and a base (head-local; n(x, y, z) builds a vertex) */
export function noseTris(G, n, nc, k = 1) {
  const top = n(0, 0.066, 0.09), tip = n(0, 0.027, 0.09 + 0.031 * k), base = n(0, 0.021, 0.09 + 0.018 * k), wl = n(0.014, 0.024, 0.099), wr = n(-0.014, 0.024, 0.099), sl = n(0.012, 0.05, 0.091), sr = n(-0.012, 0.05, 0.091), tl = n(0.008, 0.024, 0.09 + 0.023 * k), tr = n(-0.008, 0.024, 0.09 + 0.023 * k);
  for (const [a, b, c] of [[top, tip, tl], [top, tl, sl], [top, tr, tip], [top, sr, tr], [sl, tl, wl], [sr, wr, tr], [tl, tip, base], [tr, base, tip], [tl, base, wl], [tr, wr, base]]) { const m = [0, 1, 2].map((q) => (a.p[q] + b.p[q] + c.p[q]) / 3); const u = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], v = [c.p[0] - a.p[0], c.p[1] - a.p[1], c.p[2] - a.p[2]]; const nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (nn[0] * (m[0] - nc[0]) + nn[1] * (m[1] - nc[1]) + nn[2] * (m[2] - nc[2]) > 0) G.tri(a, b, c); else G.tri(a, c, b); }
}
/** the planned head: the face (front quarter planes, its own page by front projection) into Gf; sides, back and skull into Gb (atlas part pb) */
export function headGeo(Gf, Gb, hr, sh, AT, pb, noseK = 1) {
  const FX = (p) => [p[0] + hr[0], p[1] + hr[1], p[2] + hr[2]]; const cols = headCols(); const P = []; for (let k = 0; k <= 12; k++) P.push(cols.map((a) => FX(headPt(a, k, sh))));
  const fuv = (p) => [(p[0] - hr[0] + 0.1) / 0.2, (p[1] - hr[1] + 0.08) / 0.28];
  const buv = (a, k) => { const t = Math.min(1, Math.max(0, a >= 0 ? (a - 88) / 184 : (a + 272) / 184)); return [(pb.x + t * pb.w) / AT.W, 1 - (pb.y + (1 - k / 12) * pb.h) / AT.H]; };
  const W = (k) => (k < 1 ? { head: 0.8, neck: 0.2 } : { head: 1 }); const ctr = FX([0, 0.06, HZ]); Gf.tag = { mat: 'head', part: 'head' }; Gb.tag = { mat: 'head', part: 'head' };
  for (let k = 0; k < 12; k++) for (let i = 0; i < cols.length - 1; i++) { const front = Math.abs(cols[i]) <= 88 && Math.abs(cols[i + 1]) <= 88; const v = (kk, ii) => ({ p: P[kk][ii], uv: front ? fuv(P[kk][ii]) : buv(cols[ii], kk), w: W(kk) });
    (front ? Gf : Gb).quad(v(k, i), v(k, i + 1), v(k + 1, i + 1), v(k + 1, i), ctr); }
  Gb.cap(P[0].map((p, i) => ({ p, uv: buv(cols[i], 0), w: W(0) })), { p: FX([0, -0.045, HZ - 0.01]), uv: buv(180, 0), w: { head: 0.7, neck: 0.3 } }, [0, -1, 0]);
  const n = (x, y, z) => { const p = FX([x, y, HZ + z]); return { p, uv: fuv(p), w: { head: 1 } }; }; noseTris(Gf, n, FX([0, 0.04, HZ + 0.07]), noseK);
}
/** a faceted ear: a root sunk in the side of the head, a rim standing out and back, a hollowed bowl */
export function earGeo(G, hr, sd, AT, pe, k = 1) {
  const FX = (p) => [p[0] + hr[0], p[1] + hr[1], p[2] + hr[2]]; G.tag = { mat: 'ear', part: 'head' };
  const O = [[0.09, 0.0], [0.082, -0.022], [0.058, -0.03], [0.03, -0.022], [0.024, -0.006], [0.044, 0.008], [0.072, 0.008]]; const cy = 0.058, cz = -0.008;
  const rg = (x, s, dz) => [...O, O[0]].map(([y, z], i) => ({ p: FX([sd * x, cy + (y - cy) * s * k, HZ - 0.02 + cz + (z - cz) * s * k + dz]), uv: AT.uv(pe, (i / O.length) * TAU - Math.PI, s), w: { head: 1 } }));
  const R0 = rg(0.07, 0.8, 0.004), R1 = rg(0.086, 1, -0.004), R2 = rg(0.083, 0.62, -0.006); G.loft([R0, R1, R2]); G.cap(R2, { p: FX([sd * 0.079, cy, HZ - 0.028]), uv: AT.uv(pe, 0, 0.2), w: { head: 1 } }, [sd, 0, 0]);
}
/** a lock of hair (or beard): a faceted, tapering diamond-section clump along a curve of head-local points */
function lockPts(G, hr, pts, w0, u0, wt = null) {
  const FX = (p) => new THREE.Vector3(p[0] + hr[0], p[1] + hr[1], p[2] + hr[2]); const curve = new THREE.CatmullRomCurve3(pts.map(FX), false, 'centripetal');
  const N = Math.max(4, Math.min(10, pts.length * 2)), rings = []; const c = new THREE.Vector3(), tg = new THREE.Vector3(), rad = new THREE.Vector3(), side = new THREE.Vector3(), nrm = new THREE.Vector3();
  for (let i = 0; i <= N; i++) { const t = i / N; curve.getPoint(t, c); curve.getTangent(t, tg); rad.set(c.x - hr[0], 0, c.z - hr[2] - HZ); if (rad.lengthSq() < 1e-8) rad.set(0, 0, 1); rad.normalize(); side.crossVectors(tg, rad).normalize(); nrm.crossVectors(side, tg).normalize();
    const wd = w0 * (t < 0.12 ? 0.72 + t * 2.3 : 1 - Math.pow((t - 0.12) / 0.88, 1.7) * 0.88), dp = wd * 0.42; const by = c.y - hr[1]; const kk = lin(-0.1, 0.03, by); const w = wt || (kk >= 1 ? { head: 1 } : { head: kk, hair: 1 - kk });
    rings.push([0, 90, 180, 270, 360].map((q) => { const qa = q * RAD, x = Math.cos(qa) * wd, y = Math.sin(qa) * dp; return { p: [c.x + side.x * x + nrm.x * y, c.y + side.y * x + nrm.y * y, c.z + side.z * x + nrm.z * y], uv: [u0 + (q / 360) * 0.14, 1 - (0.3 + t * 0.68)], w }; })); }
  G.loft(rings); const e = curve.getPoint(1); G.cap(rings[N], { p: [e.x, e.y - 0.004, e.z], uv: [u0, 0.02], w: rings[N][0].w }, [0, -1, 0]);
}
/** a lock from cylindrical control points [angle deg, head-local y, radius] */
export function lockCyl(G, hr, ctl, w0, u0) { lockPts(G, hr, ctl.map(([a, y, rr]) => [Math.sin(a * RAD) * rr * (y > -0.04 ? HXS : 1), y, HZ + Math.cos(a * RAD) * rr]), w0, u0); }
/** the hair cap: the head surface pushed out, ridged into clumps that fan from the part, from the hairline to the crown */
export function hairCap(G, hr, sh = null, lift = 1, rowOf = hairRow) {
  const FX = (p) => [p[0] + hr[0], p[1] + hr[1], p[2] + hr[2]]; const huv = (a, t) => [(a + 180) / 180, 1 - t]; const cols = headCols();
  const capPt = (a, row) => { const p = headPt(a, Math.max(0, row), sh); const ci = HCOLS.indexOf(Math.abs(a)); const ridge = (ci >= 0 && ci % 2 ? 0.006 : 0) * lin(12, 9, row) * (Math.abs(a) > 5 ? 1 : 0); const k = (0.014 + ridge) * lift; const th = a * RAD; const nrm = [Math.sin(th), lin(10, 12, row) * 1.2, Math.cos(th)]; const l = Math.hypot(...nrm); return FX([p[0] + nrm[0] / l * k, p[1] + nrm[1] / l * k, p[2] + nrm[2] / l * k]); };
  const NR = 7; const rowsC = []; for (let j = 0; j <= NR; j++) rowsC.push(cols.map((a) => { const r0 = rowOf(a), row = r0 + (12 - r0) * (j / NR) ** 1.1; return { p: capPt(a, row), uv: huv(a, 0.35 - (j / NR) * 0.35), w: { head: 1 } }; }));
  G.loft(rowsC);
  const lip = cols.map((a) => { const p = headPt(a, rowOf(a), sh); const th = a * RAD; return { p: FX([p[0] - Math.sin(th) * 0.002, p[1] + 0.004, p[2] - Math.cos(th) * 0.002]), uv: huv(a, 0.38), w: { head: 1 } }; });
  G.loft([lip, rowsC[0]], () => FX([0, 0.3, HZ]));
}
/** Isaac's flowing shoulder-length locks; len stretches what falls below the jaw, vol pushes the mass out, wave ripples it */
export function longLocks(G, hr, { len = 1, vol = 1, wave = 0 } = {}) {
  let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const L = (ctl, w0) => lockCyl(G, hr, ctl.map(([a, y, rr], i) => [a, y < 0 ? y * len : y, rr * (1 + (vol - 1) * 0.22 * lin(0.16, 0.04, y)) + (wave && i > 1 ? Math.sin(i * 1.9 + a * 0.05) * wave * 0.012 : 0)]), w0 * (1 + (vol - 1) * 0.25), rnd());
  for (const s of [1, -1]) {
    L([[s * 4, 0.178, 0.05], [s * 18, 0.158, 0.1], [s * 40, 0.124, 0.108], [s * 60, 0.088, 0.108], [s * 71, 0.04, 0.1], [s * 77, -0.012, 0.102], [s * 79, -0.058, 0.114], [s * 77, -0.088, 0.128]], 0.03);
    L([[s * 12, 0.182, 0.045], [s * 32, 0.164, 0.102], [s * 56, 0.128, 0.112], [s * 76, 0.078, 0.112], [s * 86, 0.02, 0.106], [s * 90, -0.04, 0.11], [s * 92, -0.088, 0.126], [s * 90, -0.112, 0.14]], 0.034);
    L([[s * 94, 0.15, 0.094], [s * 99, 0.09, 0.11], [s * 102, 0.03, 0.118], [s * 104, -0.03, 0.112], [s * 103, -0.08, 0.124], [s * 99, -0.112, 0.146]], 0.036);
    L([[s * 116, 0.15, 0.098], [s * 120, 0.088, 0.114], [s * 122, 0.025, 0.122], [s * 124, -0.04, 0.116], [s * 123, -0.095, 0.13], [s * 118, -0.122, 0.154]], 0.036);
    L([[s * 138, 0.155, 0.098], [s * 141, 0.092, 0.116], [s * 143, 0.025, 0.124], [s * 145, -0.045, 0.118], [s * 145, -0.115, 0.128], [s * 141, -0.165, 0.142]], 0.038);
    L([[s * 157, 0.155, 0.098], [s * 159, 0.09, 0.118], [s * 160, 0.025, 0.126], [s * 161, -0.055, 0.12], [s * 161, -0.135, 0.13], [s * 158, -0.19, 0.144]], 0.038);
    L([[s * 172, 0.16, 0.098], [s * 173, 0.09, 0.118], [s * 174, 0.02, 0.126], [s * 174, -0.065, 0.122], [s * 174, -0.15, 0.134], [s * 172, -0.2, 0.146]], 0.034);
    L([[s * 70, 0.12, 0.1], [s * 82, 0.07, 0.112], [s * 88, 0.0, 0.116], [s * 88, -0.06, 0.12], [s * 84, -0.098, 0.136]], 0.022);
    L([[s * 106, 0.11, 0.106], [s * 110, 0.05, 0.124], [s * 112, -0.02, 0.124], [s * 112, -0.085, 0.13], [s * 108, -0.12, 0.15]], 0.024);
    L([[s * 148, 0.12, 0.106], [s * 150, 0.05, 0.126], [s * 152, -0.03, 0.126], [s * 152, -0.11, 0.134], [s * 149, -0.175, 0.15]], 0.026);
  }
}
/** short curls: a cap and a crop of tight, upturned tufts round the crown */
function curlyLocks(G, hr, sh, vol = 1) {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [row, step, off] of [[9.6, 30, 0], [11, 45, 22]]) for (let a = -180 + off; a < 180; a += step) {
    const p = headPt(a, row, sh), q = headPt(a, row + 1.2, sh); const out = (pp, k) => { const th = a * RAD; return [pp[0] + Math.sin(th) * k, pp[1] + 0.006 * k / 0.02, pp[2] + Math.cos(th) * k]; };
    const k = 0.026 * vol; lockPts(G, hr, [out(p, 0.006), out(q, k * 0.9), out(headPt(a + 12, row + 0.3, sh), k * 1.05), out(headPt(a + 18, row - 0.8, sh), k * 0.6)], 0.03 * vol, rnd(), { head: 1 });
  }
}
/** a beard of faceted locks from the cheeks and jaw, gathered at the chin; a moustache over the lip */
export function beardGeo(G, hr, sh = null, { len = 1, vol = 1, moustache = true } = {}) {
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const out = (a, row, k) => { const p = headPt(a, row, sh); const th = a * RAD; return [p[0] + Math.sin(th) * k * HXS, p[1], p[2] + Math.cos(th) * k]; };
  for (const a of [0, 16, -16, 34, -34, 52, -52, 70, -70, 84, -84]) {
    const A = Math.abs(a), row0 = A > 62 ? 5.6 : A > 40 ? 4.4 : A > 10 ? 3.4 : 3.1, tipY = -0.07 - 0.075 * len * (1 - A / 140);
    lockPts(G, hr, [out(a, row0, 0.003), out(a, Math.max(1.2, row0 - 2.2), 0.012 * vol), out(a * 0.82, 0.9, 0.016 * vol), [Math.sin(a * 0.6 * RAD) * 0.045, tipY, HZ + 0.07 - A * 0.00025]], (A > 60 ? 0.032 : 0.036) * vol, rnd(), { head: 1 });
  }
  if (moustache) for (const s of [1, -1]) lockPts(G, hr, [out(s * 3, 4.35, 0.004), out(s * 16, 4.0, 0.006), out(s * 28, 3.2, 0.004), out(s * 34, 2.4, 0.002)], 0.013 * vol, rnd(), { head: 1 });
}
/** the hair page: 8-texel clumps (a groove, lit strands, a quiet sheen band) in the given colour */
const HAIRTEX = new Map();
export function hairTex(col, light = null) {
  const key = col.join(',') + (light ? ':' + light.join(',') : ''); if (HAIRTEX.has(key)) return HAIRTEX.get(key);
  const W = 64, H = 64, D = new Uint8ClampedArray(W * H * 4), HL = light || mulc(col, [1.52, 1.66, 1.58]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = 1 - (y + 0.5) / H; const clump = Math.floor(x / 8), inC = x % 8; const o = [0, 0, 0];
    set3(o, col, 1); if (inC === 0) set3(o, col, 0.82); else if (inC === 1 || inC === 7) set3(o, col, 0.92); else if (inC === 4 && hh(clump, 1) > 0.3) set3(o, col, 1.1);
    const sheen = Math.abs(v - (0.74 - hh(clump, 3) * 0.06)); if (sheen < 0.025 && inC > 1 && inC < 7) set3(o, HL, 0.9); else if (sheen < 0.05 && inC > 2 && inC < 6) set3(o, col, 1.14);
    if (v < 0.12 && (inC === 0 || inC === 6)) set3(o, col, 0.84);
    const q = (y * W + x) * 4; D[q] = o[0]; D[q + 1] = o[1]; D[q + 2] = o[2]; D[q + 3] = 255; }
  const t = pageTex(D, W, H); t.wrapS = THREE.RepeatWrapping; HAIRTEX.set(key, t); return t;
}

// ------------------------------------------------ the face page: brows, eyes, nose, mouth pixelled at 2.5 mm, per expression
export const FW = 80, FH = 112; const fpx = (x) => Math.round((x + 0.1) / 0.0025), fpy = (y) => Math.round((0.2 - y) / 0.0025);
const FACE_DEF = { skin: [228, 170, 134], brow: [70, 40, 28], browL: [100, 62, 42], lash: [34, 20, 18], scl: [232, 224, 214], iris: [58, 88, 128], irisL: [92, 128, 166], pupil: [18, 18, 28], lip: [192, 120, 100], lipD: [118, 62, 54], lipL: [218, 158, 130], eyes: true, fem: 0, liner: 0, shadow: null, stubble: null, bold: 0, expr: 'smile', revert: null, mouthW: 0.018 };
const FACE_ALIAS = { smile: 'smile', smug: 'smile', cool: 'smile', wink: 'smile', happy: 'happy', joy: 'happy', love: 'happy', delight: 'happy', grin: 'grin', angry: 'angry', mad: 'angry', annoyed: 'angry', pain: 'pain', hurt: 'pain', sad: 'pain', surprised: 'surprised', wow: 'surprised', shock: 'surprised', scared: 'surprised', fear: 'surprised', think: 'think', sleepy: 'sleepy', tired: 'sleepy', neutral: 'neutral', dead: 'sleepy' };
export class FacePage {
  /** cfg: colours (skin, brow, lash, iris, lips ...), eyes, fem, liner, shadow, stubble, bold, expr (rest expression), revert; base: baked FW x FH skin page */
  constructor(cfg = {}, base = null) {
    const C = this.C = { ...FACE_DEF, ...cfg }; const S = C.skin; C.skinD ||= mulc(S, [0.86, 0.776, 0.79]); C.lidLo ||= mulc(S, [0.868, 0.788, 0.82]); C.inner ||= mulc(S, [0.912, 0.86, 1.01]);
    const c = document.createElement('canvas'); c.width = FW; c.height = FH; this.g = c.getContext('2d'); this.id = this.g.createImageData(FW, FH); this.base = new Uint8ClampedArray(FW * FH * 4);
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.magFilter = THREE.NearestFilter; this.tex.minFilter = THREE.NearestMipmapLinearFilter;
    if (base) this.base.set(base); else for (let q = 0; q < FW * FH * 4; q += 4) { this.base[q] = S[0]; this.base[q + 1] = S[1]; this.base[q + 2] = S[2]; this.base[q + 3] = 255; }
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const wx = x * 0.0025 - 0.1, wy = 0.2 - y * 0.0025, q = (y * FW + x) * 4; const B = this.base;
      if (Math.abs(wy - 0.023) < 0.0015 && Math.abs(Math.abs(wx) - 0.0065) < 0.0015) { if (base) { B[q] *= 0.737; B[q + 1] *= 0.612; B[q + 2] *= 0.642; } else { B[q] = 168; B[q + 1] = 104; B[q + 2] = 86; } } // nostrils
      if (C.stubble && wy < 0.012 && wy > -0.074 && !(Math.abs(wx) < 0.024 && wy < 0.0 && wy > -0.022) && Math.abs(wx) < 0.074 - Math.max(0, wy + 0.03) * 0.4 && ((x + y * 3) % 4 === 0 || hh(x, y, 5) > 0.72)) { B[q] = B[q] * 0.6 + C.stubble[0] * 0.4; B[q + 1] = B[q + 1] * 0.6 + C.stubble[1] * 0.4; B[q + 2] = B[q + 2] * 0.6 + C.stubble[2] * 0.4; } }
    if (base && C.planes !== false) for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const wx = x * 0.0025 - 0.1, wy = 0.2 - y * 0.0025, ax = Math.abs(wx), q = (y * FW + x) * 4, B = this.base; let f = 1, warm = 0;
      if (ax > 0.008 && ax < 0.0125 && wy > 0.028 && wy < 0.066) f = wx < 0 ? 0.86 : 0.94; // the nose's side planes (the shadow side deeper)
      else if (ax < 0.013 && wy > 0.011 && wy < 0.0175) f = 0.84; // the shadow the nose throws on the lip
      else if (ax < 0.003 && wy > -0.003 && wy < 0.011) f = 0.94; // philtrum
      else if (ax < 0.015 && wy > -0.029 && wy < -0.022) f = 0.86; // under the lower lip
      else if (ax < 0.016 && wy > -0.05 && wy < -0.034) f = 1.07; // the chin's lit plane
      else if (ax > 0.032 && ax < 0.066 && wy > 0.018 && wy < 0.044) { f = 1.06; warm = C.blush ?? 1; } // cheekbones, a little warmth
      else if (ax > 0.042 && ax < 0.072 && wy > -0.012 && wy < 0.014) f = C.gaunt ? 0.84 : 0.93; // under the cheekbone
      else if (ax > 0.012 && ax < 0.021 && wy > 0.062 && wy < 0.082) f = 0.88; // the sockets' inner corners
      else if (ax < 0.045 && wy > 0.112 && wy < 0.15) f = 1.05; // the forehead
      else if (ax > 0.068 && wy > 0.05) f = 0.93; // temples
      if (wy < -0.066) f *= 0.9; // under the jaw
      if (f !== 1 || warm) { B[q] = Math.min(255, B[q] * f * (1 + 0.05 * warm)); B[q + 1] = Math.min(255, B[q + 1] * f * (1 - 0.03 * warm)); B[q + 2] = Math.min(255, B[q + 2] * f * (1 - 0.04 * warm)); } }
    this.def = FACE_ALIAS[C.expr] || 'smile'; this.expr = this.def; this.look = [0, 0]; this.blink = 0; this.talkT = 0; this.key = ''; this.mouthOpen = 0; this.t = Math.random() * 9; this.hold = 0; this.sacc = [0, 0]; this.saccT = 1; this.blinkT = 2 + Math.random() * 3; this.autoBlink = !!cfg.autoBlink; this.draw();
  }
  setExpression(name, hold = 0) {
    if (name === 'talk') { this.talk(hold || 1.5); return; } const e = FACE_ALIAS[name] || (this.C.revert ? 'smile' : this.def);
    if (this.C.revert) { this.expr = e; this.hold = hold; return; } // (Isaac: held moods fall back to his smirk)
    if (hold > 0) { this.expr = e; this.hold = hold; } else { this.def = e; this.expr = e; this.hold = 0; }
  }
  talk(sec) { this.talkT = Math.max(this.talkT, sec); }
  update(dt) {
    this.t += dt; if (this.talkT > 0) this.talkT -= dt; if (this.hold > 0) { this.hold -= dt; if (this.hold <= 0) this.expr = this.C.revert ? (this.expr === 'sleepy' ? 'sleepy' : this.C.revert) : this.def; }
    if (this.autoBlink) { this.blinkT -= dt; this.blink = this.blinkT < 0.12 ? 1 : 0; if (this.blinkT < 0) this.blinkT = 2.2 + Math.random() * 3.5; }
    this.saccT -= dt; if (this.saccT < 0) { this.saccT = 0.8 + Math.random() * 2.2; this.sacc = [Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? -0.6 : 0.6, 0]; }
    this.mouthOpen = this.talkT > 0 ? (Math.sin(this.t * 19) + Math.sin(this.t * 31) > 0.2 ? (Math.sin(this.t * 7) > 0 ? 2 : 1) : 0) : 0;
    const lx = Math.max(-1, Math.min(1, Math.round((this.look[0] + this.sacc[0]) * 0.55))), ly = (this.look[1] + this.sacc[1]) > 0.9 ? 1 : (this.look[1] + this.sacc[1]) < -0.6 ? -1 : 0;
    const key = this.expr + (this.blink > 0.5 ? 'b' : '') + lx + ',' + ly + 'm' + this.mouthOpen; if (key !== this.key) { this.key = key; this.lx = lx; this.ly = ly; this.draw(); }
  }
  draw() {
    const C = this.C, D = this.id.data; D.set(this.base); const put = (x, y, c, k = 1) => { if (x < 0 || y < 0 || x >= FW || y >= FH) return; const q = (y * FW + x) * 4; D[q] = Math.min(255, c[0] * k); D[q + 1] = Math.min(255, c[1] * k); D[q + 2] = Math.min(255, c[2] * k); };
    const e = this.expr, closed = this.blink > 0.5 || e === 'sleepy', lx = this.lx || 0, ly = this.ly || 0, fem = C.fem > 0.5;
    if (C.eyes) for (const sd of [1, -1]) { // sd = +1: the left eye (texture right); columns 0..10 run from the nose outward
      const cx = fpx(sd * 0.031), top = fpy(0.07); const X = (i) => cx + sd * (i - 5);
      const raise = e === 'surprised' ? 2 : e === 'think' && sd > 0 ? 2 : e === 'pain' ? 1 : 0, inner = e === 'angry' || e === 'grin' ? 2 : e === 'pain' ? -2 : e === 'think' && sd < 0 ? 1 : 0;
      for (let i = -1; i <= 11; i++) { const k = (i + 1) / 12; const by = top - (C.bold ? 6 : 4) - raise + Math.round(inner * (1 - k) * 1.2) - (i > 3 && i < 9 ? 1 : 0) - (fem && i > 2 && i < 8 ? 1 : 0); const thick = (fem ? (i < 6 ? 2 : 1) : i < 5 ? 3 : i < 9 ? 2 : 1) + (C.bold && !fem && i < 3 ? 1 : 0);
        for (let j = 0; j < thick; j++) put(X(i), by + j, j === 0 && (i & 1) && i < 9 ? C.browL : C.brow); }
      if (closed || e === 'pain') { for (let i = 0; i <= 10; i++) put(X(i), top + 2 + (i > 1 && i < 9 ? 1 : 0) - (e === 'pain' && i > 7 ? 1 : 0), C.lash); for (let i = 2; i <= 8; i++) put(X(i), top + 1, C.shadow || C.skinD); if (fem) put(X(11), top + 2, C.lash); continue; }
      const lidDrop = e === 'angry' || e === 'grin' ? 1 : 0, lower = e === 'happy' || e === 'grin' ? 1 : 0, wide = e === 'surprised' ? 1 : 0;
      for (let i = 2; i <= 9; i++) { put(X(i), top - 1 - wide - (C.bold ? 1 : 0), C.shadow || C.skinD, C.shadow ? 1 : 1.04); if (C.bold && C.shadow) put(X(i), top - 1 - wide, C.shadow); } // the lid crease (or eyeshadow)
      for (let i = 0; i <= 10; i++) put(X(i), top - wide + (i === 0 ? 1 : 0) + lidDrop * (i > 1 ? 1 : 0), C.lash); put(X(10), top + 1 - wide + lidDrop, C.lash); // the lash line, heavy at the outer corner
      if (fem || C.liner) { put(X(11), top - 1 - wide + lidDrop, C.lash); if (C.liner) for (let i = 6; i <= 10; i++) put(X(i), top - 1 - wide + lidDrop, C.lash); put(X(12), top - 2 - wide + lidDrop, C.lash); }
      if (C.bold) for (let i = 1; i <= 9; i++) put(X(i), top - wide + lidDrop, C.lash, 0.7);
      const rows = C.bold ? [top + 1, top + 2, top + 3, top + 4] : [top + 1, top + 2, top + 3]; if (wide) rows.unshift(top); if (lidDrop) rows.shift(); if (lower) rows.pop();
      for (const yy of rows) for (let i = 1; i <= 9; i++) put(X(i), yy, i === 1 ? C.inner : C.scl, yy === rows[0] ? 0.9 : 1); // the white (shaded under the lid)
      const ic = 5 + lx * sd + (e === 'think' ? sd : 0), i0 = Math.max(rows[0], top + 1 - (ly > 0 ? 1 : 0) + (ly < 0 ? 1 : 0)); // the iris: 3 x 3, looks where it looks
      for (const yy of rows) { if (yy < i0) continue; for (let i = ic - 1; i <= ic + 1; i++) put(X(i), yy, yy === rows[rows.length - 1] ? C.irisL : C.iris, yy === rows[0] ? 0.8 : 1); }
      put(X(ic), Math.min(rows[rows.length - 1], i0 + 1), C.pupil); put(X(ic) - sd, Math.min(rows[rows.length - 1], i0), [246, 246, 252]); // pupil and a catch-light
      const ly2 = rows[rows.length - 1] + 1; for (let i = 3; i <= 8; i++) put(X(i), ly2, lower ? C.skinD : C.lidLo); if (lower) for (let i = 3; i <= 8; i++) put(X(i), ly2 + 1, C.skinD, 1.04); // the lower lid
    }
    // the mouth: a firm line (a smirk at rest), open to talk / laugh / hurt, bared teeth for a grin
    const mw = C.mouthW * (e === 'grin' ? 1.25 : 1), my = fpy(-0.01), m0 = fpx(-mw), m1 = fpx(mw); const open = this.mouthOpen || (e === 'happy' ? 2 : e === 'pain' ? 2 : e === 'surprised' ? 1 : e === 'grin' ? 2 : 0);
    if (e === 'surprised' && !this.mouthOpen) { for (let x = fpx(-0.005); x <= fpx(0.005); x++) for (let y = my - 1; y <= my + 2; y++) put(x, y, (y === my - 1 || y === my + 2) ? C.lip : C.lipD); }
    else {
      const corner = (x) => { const k = (x - m0) / (m1 - m0); return e === 'angry' ? (k < 0.12 || k > 0.88 ? 1 : 0) : e === 'happy' || e === 'grin' ? (k < 0.15 || k > 0.85 ? -1 : 0) : e === 'smile' ? (k > 0.82 ? -1 : 0) : e === 'think' ? (k < 0.3 ? 1 : 0) : 0; };
      for (let x = m0; x <= m1; x++) { const c = corner(x); const inMid = x > m0 + 1 && x < m1 - 1; if (inMid) put(x, my - 1 + c, C.lip, 0.96);
        if (open && inMid) { for (let j = 0; j < open + 1; j++) put(x, my + j + c, j === 0 || (e === 'grin' && j === open) ? [244, 238, 226] : C.lipD, j === 0 ? 1 : 0.8 + j * 0.05); put(x, my + open + 1 + c, C.lipL); }
        else { put(x, my + c, C.lipD); if (inMid && x > m0 + 3 && x < m1 - 3) put(x, my + 1 + c, C.lipL); if (fem && inMid && x > m0 + 2 && x < m1 - 2) put(x, my + 1 + c, C.lip, 1.05); } }
    }
    this.g.putImageData(this.id, 0, 0); this.tex.needsUpdate = true;
  }
}

// ------------------------------------------------ shared limbs and weights
/** torso weights by height (the deltoids follow the arm) */
export function wTorso(y, x) {
  const h = 1 - lin(0.98, 1.07, y), c = lin(1.12, 1.25, y), n = lin(1.455, 1.49, y); const w = { hips: h, chest: c * (1 - n), neck: n, spine: Math.max(0, 1 - h - c) };
  const d = lin(0.1, 0.16, Math.abs(x)) * lin(1.3, 1.39, y) * (1 - lin(1.42, 1.46, y)) * 0.4; if (d > 0) { for (const k in w) w[k] *= 1 - d; w['uarm' + (x > 0 ? 'L' : 'R')] = d; } return w;
}
export function wArm(y, S) { const top = lin(1.38, 1.45, y) * 0.55, f = lin(1.17, 1.06, y), hd = lin(0.9, 0.87, y); return { chest: top, ['uarm' + S]: (1 - top) * (1 - f), ['farm' + S]: (1 - top) * f * (1 - hd), ['hand' + S]: (1 - top) * f * hd }; }
export function wLeg(y, S) { const top = lin(0.9, 1.0, y) * 0.6, s = lin(0.56, 0.47, y), f = lin(0.13, 0.09, y); return { hips: top, ['thigh' + S]: (1 - top) * (1 - s), ['shin' + S]: (1 - top) * s * (1 - f), ['foot' + S]: (1 - top) * s * f }; }
/** four jointed fingers (index to little) and an opposed thumb on the Limbo finger bones; k scales the hand */
export function fingers(G, AT, P, r, S, sd, k = 1, lk = 1) {
  const hx0 = r['hand' + S][0], hz = r['hand' + S][2]; const box = (cx, cz, y, tx, tz, w) => ring(around(6, 30), (th) => ({ p: [cx + Math.sin(th) * tx, y, cz + Math.cos(th) * tz], uv: AT.uv(P, (th - 30 * RAD) * sd, y), w }));
  const Y = (y) => 0.87 - (0.87 - y) * k;
  for (const [dz, len] of [[0.028, 0.074], [0.0095, 0.084], [-0.009, 0.08], [-0.026, 0.064]]) {
    const z = hz + (0.002 + dz) * k, x = hx0 - sd * 0.004 * k, y0 = Y(0.796), y1 = y0 - len * 0.5 * k * lk, y2 = y0 - len * k * lk, wd = (0.0098 - Math.abs(dz) * 0.03) * k;
    const f = [box(x, z, y0, 0.0085 * k, wd, { ['fing1' + S]: 1 }), box(x - sd * 0.002 * k, z, y1, 0.0078 * k, wd * 0.95, { ['fing1' + S]: 0.5, ['fing2' + S]: 0.5 }), box(x - sd * 0.004 * k, z, y2 + 0.006 * k, 0.0068 * k, wd * 0.85, { ['fing2' + S]: 1 })];
    G.loft(f); G.cap(f[2], { p: [x - sd * 0.005 * k, y2, z], uv: AT.uv(P, 0, 0.705), w: { ['fing2' + S]: 1 } }, [0, -1, 0]);
  }
  const tb = (t) => [hx0 - sd * (0.012 + t * 0.012) * k, Y(0.872 - t * 0.062), hz + (0.034 + t * 0.016) * k];
  const th = [0, 0.5, 1].map((t, i) => { const c = tb(t), rr = (0.0105 - t * 0.003) * k; return ring(around(6, 0), (a) => ({ p: [c[0] + Math.sin(a) * rr, c[1] + Math.cos(a) * rr * 0.3, c[2] + Math.cos(a) * rr * 0.9], uv: AT.uv(P, a * sd, 0.75 + t * 0.1), w: i === 0 ? { ['hand' + S]: 0.6, ['thumb' + S]: 0.4 } : { ['thumb' + S]: 1 } })); });
  G.loft(th); G.cap(th[2], { p: tb(1.12), uv: AT.uv(P, 0, 0.705), w: { ['thumb' + S]: 1 } }, [0, -1, 0.3]);
}
/** a foot (or boot) lofted heel to toe on an octagonal section: SEC rows [z, half-width, sole y, top y] */
export function footLoft(G, AT, P, r, S, sd, SEC, k = 1) {
  const fx = r['foot' + S][0];
  const rings = SEC.map(([z, w, y0, y1]) => ring(around(8, 22.5), (th) => { const s = Math.sin(th), c = Math.cos(th); const ym = (y0 + y1) / 2, hy = (y1 - y0) / 2; const q = Math.pow(Math.pow(Math.abs(s), 3) + Math.pow(Math.abs(c), 3), -1 / 3);
    const p = [fx + s * q * w * k * (c > 0 ? 0.9 : 1), ym + c * q * hy, z * k]; return { p, uv: AT.uv(P, (th - 22.5 * RAD) * sd, z), w: p[1] > 0.085 && z < 0.03 ? { ['shin' + S]: 0.45, ['foot' + S]: 0.55 } : { ['foot' + S]: 1 } }; }));
  G.loft(rings); const a = SEC[0], b = SEC[SEC.length - 1];
  G.cap(rings[0], { p: [fx, (a[2] + a[3]) / 2, (a[0] - 0.004) * k], uv: AT.uv(P, Math.PI, a[0]), w: { ['foot' + S]: 1 } }, [0, 0, -1]);
  G.cap(rings[rings.length - 1], { p: [fx, (b[2] + b[3]) / 2, (b[0] + 0.006) * k], uv: AT.uv(P, 0, b[0]), w: { ['foot' + S]: 1 } }, [0, 0, 1]);
  return rings;
}

// ------------------------------------------------ the generic body
const ISO = { hipsX: 0.176, waistX: 0.156, bustX: 0.171, shX: 0.177, hipsZ: 0.113, waistZ: 0.102, chestZ: 0.112 }; // the reference (Newton's) proportions the rows were drawn on
const TA = [-180, -158, -132, -106, -82, -58, -36, -22, -9, 9, 22, 36, 58, 82, 106, 132, 158, 180];
// torso rows: y, rx, r front, r back, z offset, which proportion scales it (h hips, w waist, b bust, s shoulders, n neck)
const TROWS = [[0.8, 0.055, 0.048, 0.05, 0, 'h'], [0.86, 0.13, 0.08, 0.096, -0.006, 'h'], [0.95, 0.158, 0.086, 0.104, -0.006, 'h'], [1.04, 0.136, 0.084, 0.086, 0, 'hw'], [1.11, 0.128, 0.088, 0.08, 0.004, 'w'], [1.19, 0.138, 0.096, 0.084, 0.006, 'wb'],
  [1.27, 0.15, 0.104, 0.09, 0.008, 'b'], [1.33, 0.154, 0.1, 0.094, 0.006, 'b'], [1.38, 0.148, 0.086, 0.09, 0, 's'], [1.42, 0.118, 0.07, 0.078, -0.006, 's'], [1.455, 0.082, 0.06, 0.064, -0.008, 'n'], [1.48, 0.058, 0.052, 0.05, -0.006, 'n']];
// arm rows: y, dx (in toward the neck), rx, rz, then the muscle masses pushed out of the tube: front (biceps, the forearm
// flexors), back (triceps, the elbow's point), outer (deltoid, brachioradialis); the wrist pinches in before the hand
const ARMB = [[1.445, -0.04, 0.026, 0.032, 0, 0, 0], [1.42, -0.018, 0.042, 0.048, 0, 0, 0.003], [1.375, -0.002, 0.048, 0.051, 0.002, 0.002, 0.007], [1.325, 0.004, 0.044, 0.048, 0.003, 0.003, 0.006],
  [1.285, 0.003, 0.038, 0.043, 0.004, 0.004, -0.002], [1.235, 0.001, 0.035, 0.041, 0.008, 0.004, 0], [1.175, 0, 0.033, 0.039, 0.005, 0.004, 0], [1.122, 0, 0.031, 0.033, -0.002, 0.005, 0],
  [1.075, 0, 0.035, 0.034, 0.003, 0, 0.006], [1.0, 0, 0.03, 0.029, 0.002, 0, 0.002], [0.935, 0, 0.024, 0.025, 0, 0, 0], [0.9, 0, 0.0195, 0.024, 0, 0, 0]];
const PALM = [[0.875, 0.002, 0.021, 0.036], [0.83, 0.003, 0.019, 0.043], [0.792, 0.003, 0.017, 0.044]]; // [y, inward, rx, rz]
const LEGB = [[1.0, 0.062, 0.066, 0], [0.92, 0.078, 0.084, 0.002], [0.8, 0.07, 0.076, 0.004], [0.67, 0.058, 0.064, 0.006], [0.57, 0.048, 0.054, 0.008], [0.5, 0.044, 0.05, 0.01], [0.44, 0.043, 0.049, 0.002], [0.36, 0.046, 0.056, -0.01], [0.26, 0.037, 0.043, -0.008], [0.16, 0.029, 0.034, -0.002], [0.09, 0.027, 0.032, 0]];
// a digitigrade (goat / donkey) leg: y, z, rx, rz: a heavy haunch, the stifle pushed forward, the shank swept back to a
// high hock, the cannon bone dropping to the fetlock (the hoof is lofted under it)
const DIGI = [[1.0, 0, 0.066, 0.066], [0.92, 0.006, 0.09, 0.094], [0.8, 0.022, 0.084, 0.088], [0.68, 0.044, 0.068, 0.074], [0.6, 0.064, 0.054, 0.06], [0.545, 0.072, 0.045, 0.05], [0.48, 0.04, 0.036, 0.042],
  [0.4, -0.03, 0.03, 0.036], [0.33, -0.096, 0.026, 0.032], [0.27, -0.09, 0.018, 0.022], [0.17, -0.05, 0.0155, 0.018], [0.1, -0.024, 0.018, 0.02]];
const HOOF = { goat: [[-0.05, 0.02, 0, 0.055], [-0.032, 0.025, 0, 0.064], [0, 0.027, 0, 0.05], [0.03, 0.025, 0, 0.026], [0.046, 0.019, 0, 0.01]], donkey: [[-0.045, 0.026, 0, 0.05], [-0.025, 0.031, 0, 0.062], [0.005, 0.033, 0, 0.05], [0.03, 0.03, 0, 0.022], [0.042, 0.024, 0, 0.008]] };
const FOOTB = [[-0.066, 0.024, 0.0, 0.06], [-0.046, 0.031, 0, 0.098], [0, 0.034, 0, 0.1], [0.05, 0.038, 0, 0.068], [0.1, 0.041, 0, 0.042], [0.138, 0.039, 0.001, 0.029], [0.162, 0.028, 0.003, 0.019]];
const NECKB = [[1.42, 0.05, 0.05, -0.004], [1.47, 0.052, 0.053, -0.002], [1.515, 0.048, 0.05, 0.004], [1.545, 0.041, 0.043, 0.01], [1.585, 0.039, 0.041, 0.014]];
// ---------------- calm painting: smooth noise for big masses, stepped shade factors (a pixel ramp, never a gradient)
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let u = x - xi, v = y - yi, w = z - zi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const n = (i, j, k) => hh(xi + i + (zi + k) * 0.37, yi + j - (zi + k) * 0.71, zi + k), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(n(0, 0, 0), n(1, 0, 0), u), L(n(0, 1, 0), n(1, 1, 0), u), v), L(L(n(0, 0, 1), n(1, 0, 1), u), L(n(0, 1, 1), n(1, 1, 1), u), v), w);
}
const lowN = (c, s, o = 0) => vnoise(c.x * s + 17.1 + o, c.y * s + 5.3, c.z * s + 9.7 - o);
const stp = (f) => 1 + Math.round((f - 1) * 12) / 12;
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** hanging-cloth folds round a drape (th radians, y metres): -1 a valley .. +1 a ridge */
const foldF = (th, y, sd = 0) => Math.sin(th * 6 + sd + Math.sin(th * 2 + sd * 1.7) * 0.9 + y * 1.5) * 0.62 + Math.sin(th * 11 + sd * 2.3 - y * 2) * 0.38;
const KEY = ['#####.', '....#.', '###.#.', '#.#.#.', '#...#.', '######']; // a running Greek key, one 6 x 6 tile
/** fine bright scratches on worn metal: a short straight stroke in some 16-texel tiles, its own angle each (page space) */
const scratch = (c) => { const tx = c.px >> 4, ty = c.py >> 4, h = hh(tx, ty, 41); if (h < 0.55) return 1; const a = hh(tx, ty, 43) * Math.PI, x = c.px - tx * 16 - 8, y = c.py - ty * 16 - 8; const across = Math.abs(x * Math.sin(a) - y * Math.cos(a)), along = Math.abs(x * Math.cos(a) + y * Math.sin(a)); return across < 0.6 && along < 3 + h * 6 ? 1.16 : across < 1.4 && along < 3 + h * 6 ? 0.94 : 1; };
/** the outfit as layers: top (torso and sleeves), legs (trousers), skirt and overfold (draped geometry), belt, straps, fur, leg kinds */
function wearOf(H) {
  const { outfit, body, P } = H; const kind = (t) => String(t || '').replace(/^c_/, ''); const W = { top: null, legs: null, skirt: null, over: null, belt: null, straps: [], fur: null };
  const lk = body.legs || 'human'; W.legK = typeof lk === 'string' ? [lk, lk] : [lk.L || 'human', lk.R || 'human'];
  const D = body.dress;
  if (D) {
    const lay = { kind: D.kind || 'cloth', col: rgbOf(D.col ?? 0x8a7a64), trim: D.trim != null ? rgbOf(D.trim) : null, trim2: D.trim2 != null ? rgbOf(D.trim2) : null, trimW: D.trimW || 1, orph: D.orphrey != null ? rgbOf(D.orphrey) : null, patina: D.patina ?? 1, anat: D.anat ? 1 : 0, pat: D.pat || 'band', patches: (D.patches || []).map(rgbOf), ragged: D.ragged || 0, drape: D.top || 'chiton', seed: 3 };
    if (D.top !== 'none') W.top = { ...lay, band: D.top === 'bandeau' ? [P.bustY - 0.055, P.bustY + 0.05] : [P.hipY + 0.02, P.neckBase - 0.004], scoop: D.top !== 'bandeau', tk: D.top === 'bandeau' ? 0.004 : lay.kind === 'wool' ? 0.009 : 0.006,
      sleeve: D.sleeves || 'none', sleeveTo: D.sleeves === 'long' ? P.wristY + 0.024 : D.sleeves === 'short' ? P.elbowY + 0.1 : D.sleeves === 'loose' ? P.elbowY + 0.07 : 9 };
    const hem = typeof D.len === 'number' ? D.len : { ankle: P.ankleY + 0.045, calf: P.kneeY - 0.14, knee: P.kneeY + 0.02, thigh: P.kneeY + 0.17 }[D.len || 'knee'];
    const by = D.beltY ?? P.waistY + (D.top === 'peplos' || D.top === 'chiton' ? 0.02 : -0.01);
    if (D.len !== 'none') W.skirt = { ...lay, kind: D.skirtKind || lay.kind, col: D.skirtCol != null ? rgbOf(D.skirtCol) : lay.col, orph: D.skirtKind ? null : lay.orph, tabs: D.tabs ? 1 : 0, top: by + 0.012, hem, flare: D.flare ?? 0.1, amp: D.folds ?? 0.016 };
    if (D.over) W.over = { ...lay, col: D.overCol != null ? rgbOf(D.overCol) : lay.col, top: P.bustY + 0.035, hem: typeof D.over === 'number' ? D.over : by - 0.07, amp: 0.008, flare: 0.05, seed: 7, ragged: 0 };
    if (D.belt !== false) W.belt = { kind: D.beltKind || 'cloth', col: D.belt != null ? rgbOf(D.belt) : mulc(lay.col, [0.62, 0.6, 0.6]), y: by, w: 0.026, buckle: D.buckle != null ? rgbOf(D.buckle) : null, seed: 5 };
  } else {
    const t = outfit.torso; if (t) { const k = kind(t.tex); W.top = { kind: k === 'hoodie' ? 'wool' : 'cloth', col: rgbOf(t.color ?? 0x888888), drape: k, band: k === 'bandeau' ? [P.bustY - 0.055, P.bustY + 0.05] : [P.hipY + (k === 'hoodie' ? 0.016 : 0.032), P.neckBase - 0.004],
      scoop: k !== 'bandeau', tk: k === 'bandeau' ? 0.004 : k === 'hoodie' ? 0.009 : 0.006, sleeve: t.sleeve, sleeveTo: k === 'bandeau' || t.sleeve === 'none' ? 9 : t.sleeve === 'long' || k === 'hoodie' ? P.wristY + 0.024 : P.elbowY + 0.1, seed: 1 }; }
    const l = outfit.legs; if (l) { const lk2 = outfit.legsKind || 'pants', col = rgbOf(l.color ?? 0x665544);
      if (lk2 === 'skirt') W.skirt = { kind: 'cloth', col, top: P.pelvisY + 0.03, hem: body.hem ?? P.kneeY + 0.08, flare: body.flare ?? 0.13, amp: 0.014, drape: 'skirt', seed: 2 };
      else W.legs = { kind: 'cloth', col, top: P.pelvisY + 0.006, to: lk2 === 'shorts' ? P.kneeY + 0.17 : P.ankleY + 0.035, tk: 0.005, seed: 4 }; }
  }
  if (body.skirt === false) W.skirt = null;
  if (body.belt) W.belt = { kind: body.belt.kind || 'leather', col: rgbOf(body.belt.col ?? 0x4a3020), y: body.belt.y ?? P.waistY - 0.01, w: body.belt.w ?? 0.028, buckle: body.belt.buckle !== undefined ? (body.belt.buckle == null ? null : rgbOf(body.belt.buckle)) : [176, 130, 60], seed: 6 };
  W.straps = (body.straps || []).map((s, i) => ({ kind: s.kind || 'leather', col: rgbOf(s.col ?? 0x4a3020), from: s.from || 'L', w: s.w ?? 0.032, hi: s.hi ?? 1.44, lo: s.lo ?? P.pelvisY - 0.02, trim: s.edge != null ? rgbOf(s.edge) : null, studs: s.studs != null ? rgbOf(s.studs) : null, seed: 8 + i }));
  if (W.legK.some((k) => k === 'goat' || k === 'donkey')) W.fur = { kind: 'fur', col: rgbOf(body.furCol ?? 0x6a4a30), top: body.furTop ?? (W.legK.includes('goat') ? P.waistY - 0.03 : P.kneeY + 0.08) };
  if (W.legK.includes('bronze')) W.bronze = { kind: 'metal', col: rgbOf(body.metalCol ?? 0x9a6a34) };
  W.hoofCol = rgbOf(body.hoofCol ?? 0x2e2628); W.cloven = W.legK.includes('goat');
  for (const k of ['greaves', 'bracers']) if (body[k]) W[k] = { kind: 'metal', col: rgbOf(body[k].col ?? 0xb08a44), patina: body[k].patina ?? 0.5 };
  return W;
}
/** the default painters: skin painted in planes (collarbones, pecs, deltoid, biceps, the knee ...), the outfit's layers as
 *  woven cloth (twill, folds, seams, a stitched hem, trim bands), grained leather, hammered metal and locks of fur; the hair */
/** a plated body's seams: signed height above the nearest ring seam between its armour plates (engine units) */
export function plateSeam(P, c) { let b = 9; for (const y of [P.neckBase - 0.03, P.shoulderY - 0.075, P.bustY - 0.06, P.waistY + 0.014, P.pelvisY - 0.012, P.wristY + 0.028, P.kneeY + 0.055, P.kneeY - 0.045, P.ankleY + 0.06]) { const d = c.y - y; if (Math.abs(d) < Math.abs(b)) b = d; }
  if (c.nz > 0.3 && Math.abs(c.x) < 0.085 && c.y < P.bustY - 0.07) for (const y of [P.waistY + 0.054, P.waistY + 0.094]) { const d = c.y - y; if (Math.abs(d) < Math.abs(b)) b = d; } // the belly's lames
  return b; }
function basePainters(H, W) {
  const { spec, P, app, r, sh, body } = H; const S = spec.skin, HC = rgbOf(app.hair ?? 0x3b2a1e), fem = H.fem, male = H.male; const legK = (sd) => W.legK[sd > 0 ? 0 : 1];
  const cover = (c) => {
    const tg = c.tg; if (tg?.lay) return [tg.lay, tg.dist ? tg.dist(c) : 1];
    const p = c.part, y = c.y, leg = p === 'thigh' || p === 'calf' || p === 'foot', sd = leg ? c.side || Math.sign(c.x) : Math.sign(c.x) || 1, k = legK(sd);
    if (leg && k === 'bronze') return [W.bronze, Math.abs(P.crotchY - 0.01 - y)];
    if (W.fur && (k === 'goat' || k === 'donkey') && (leg || p === 'torso')) { const e = W.fur.top + (hh(Math.floor(Math.atan2(c.x, c.z) * 7), 3, 1) - 0.5) * 0.04; if (y < e) return [W.fur, e - y]; }
    if (W.greaves && p === 'calf' && y > P.ankleY + 0.035 && y < P.kneeY + 0.035 && c.nz > -0.55) return [W.greaves, Math.min(y - P.ankleY - 0.035, P.kneeY + 0.035 - y, (c.nz + 0.55) * 0.04)];
    if (W.bracers && p === 'farm' && y > P.wristY + 0.012 && y < P.elbowY - 0.05) return [W.bracers, Math.min(y - P.wristY - 0.012, P.elbowY - 0.05 - y)];
    if (W.legs && ((leg && p !== 'foot') || p === 'torso') && y < W.legs.top && y > W.legs.to) return [W.legs, Math.min(W.legs.top - y, y - W.legs.to)];
    const T = W.top; if (T && p === 'torso' && y > T.band[0] && y < T.band[1] && !(T.scoop && c.nz > 0.3 && Math.abs(c.x) < 0.052 && y > P.neckBase - 0.042)) return [T, Math.min(y - T.band[0], T.band[1] - y)];
    if (T && (p === 'uarm' || p === 'farm') && y > T.sleeveTo) return [T, y - T.sleeveTo];
    return null;
  };
  // ---- skin: the planes a painter would block in, in two or three soft steps
  const skinPx = (c, o) => {
    let f = 1; const y = c.y, ax = Math.abs(c.x), sd = c.x >= 0 ? 1 : -1, p = c.part, fr = c.nz, out = c.nx * sd;
    if (p === 'torso') {
      const cb = P.neckBase - 0.05 + (ax - 0.03) * 0.09, pl = P.bustY - 0.05 - 0.02 * fem;
      if (fr > 0.2 && ax > 0.022 && ax < 0.15 && y < P.neckBase - 0.02 && Math.abs(y - cb) < 0.016) f = Math.abs(y - cb) < 0.006 ? 1.1 : y < cb ? 0.9 : 1; // collarbones: a lit ridge, the hollow under it
      else if (fr > 0.25 && ax > 0.01 && ax < 0.13 + 0.02 * fem && y > pl - 0.012 && y < pl + 0.05) f = y < pl ? 0.84 : 1.07; // pecs / bust: the lit upper plane, the shadow under
      if (fr > 0.5 && ax < 0.0065 && y > P.pelvisY + 0.03 && y < P.bustY + 0.03) f = 0.9; // sternum, linea alba
      if (male > 0.5 && fr > 0.55 && ax > 0.012 && ax < 0.06 && y > P.waistY - 0.05 && y < pl - 0.02 && ((y - P.waistY + 0.05) % 0.042) < 0.0055) f = 0.92; // the abdominal rows
      if (fr > 0.6 && ax < 0.0075 && Math.abs(y - (P.waistY - 0.04)) < 0.0065) f = 0.72; // navel
      if (fr > 0.2 && y < P.waistY - 0.03 && y > P.crotchY && Math.abs(ax - 0.06 - (y - P.crotchY) * 0.45) < 0.006) f = 0.9; // the groin's V
      if (fr < -0.5 && ax < 0.0065 && y > P.pelvisY && y < P.neckBase - 0.03) f = 0.88; // the spine
      if (fr < -0.3 && ax > 0.035 && ax < 0.12 && Math.abs(y - P.bustY + (ax - 0.035) * 0.35) < 0.006) f = 0.88; // shoulder blades
      if (Math.abs(c.nx) > 0.8 && y > P.waistY && y < P.bustY) f *= 0.94; // flanks
      if (ax > P.shX - 0.05 && y > P.shoulderY - 0.13 && y < P.shoulderY - 0.05 && Math.abs(c.nx) > 0.5) f *= 0.88; // the armpit
    } else if (p === 'uarm' || p === 'farm') {
      if (y > 1.27 && y < 1.295 && (out > 0.15 || fr > 0.4)) f = 0.86; else if (y >= 1.295 && out > 0.25) f = 1.08; // the deltoid
      else if (y > 1.15 && y < 1.27 && fr > 0.5) f = 1.07; // biceps
      if (Math.abs(y - P.elbowY - 0.004) < 0.0065 && fr > 0.35) f = 0.85; // the elbow's crease
      if (Math.abs(y - P.elbowY) < 0.016 && fr < -0.55) f = 0.92; // ... and its point
      if (y > P.elbowY - 0.11 && y < P.elbowY - 0.015 && (out > 0.4 || fr > 0.55)) f = 1.06; // the forearm's muscle
      if (Math.abs(y - P.wristY - 0.028) < 0.004 && fr > 0) f = 0.88; // the wrist
      if (out < -0.55) f *= 1.03;
    } else if (p === 'thigh' || p === 'calf') {
      const k = P.kneeY;
      if (fr > 0.35 && y > k - 0.035 && y < k + 0.05) f = y > k - 0.02 && y < k + 0.035 ? 1.08 : 0.86; // the kneecap, ringed
      if (fr > 0.65 && y < k - 0.06 && y > 0.14) f = 1.05; // the shin's edge
      if (fr < -0.5 && y > 0.24 && y < k - 0.04) f = y > 0.33 ? 1.05 : 0.93; // the calf
      if (fr > 0.4 && y > k + 0.12 && y < P.crotchY - 0.02) f = 1.04; // quadriceps
      if (out < -0.5 && y > k + 0.06) f *= 0.94; // inner thigh
    } else if (p === 'neck') {
      if (Math.abs(ax - 0.014 - (1.47 - y) * 0.22) < 0.005 && fr > -0.2) f = 1.06; // the neck's long muscle
      if (fr > 0.4 && ax < 0.01 && y < 1.47) f = 0.92; // the throat's hollow
    }
    if (c.ny < -0.55) f *= 0.9;
    f *= 1 + (lowN(c, 7) - 0.5) * 0.07;
    set3(o, S, stp(f));
  };
  // ---- a body of metal plates (Talos, the clockwork): the painted anatomy pushed harder, ring seams with a bright
  //      overlapping lip and a row of rivets, hammered facets, verdigris in the seams and hollows
  const MT = body.metal ? { col: rgbOf(body.metal.col ?? 0x8a6436), col2: body.metal.col2 != null ? rgbOf(body.metal.col2) : null, zone2: body.metal.zone2 || null, patina: body.metal.patina ?? 0.6, rivets: body.metal.rivets ?? 1 } : null;
  const T4 = [0, 0, 0, 255], lum3 = (q) => q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11;
  const platePx = (c, o, base = skinPx) => {
    base(c, T4); let f = 1 + (lum3(T4) / Math.max(1, lum3(S)) - 1) * 1.5; const d = plateSeam(P, c), ad = Math.abs(d), ax = Math.abs(c.x);
    if (ad < 0.0032) f = 0.5; else if (d > 0 && d < 0.0068) f *= 1.24; else if (d < 0 && d > -0.007) f *= 0.84; // the gap, the lip of the plate above lapping over, its shadow
    else if (MT.rivets && d > 0.0085 && d < 0.0135 && c.px % 14 < 2) f = d < 0.0115 ? 1.36 : 0.72; // rivets just above each seam
    if (c.part === 'torso' && c.y > P.pelvisY && c.y < P.neckBase - 0.03) { if (ax < 0.003) f = 0.52; else if (ax < 0.0062) f *= 1.16; } // the keel seam down the sternum and spine
    const gy = Math.floor(c.y / 0.02), gx = Math.floor((c.x + c.z) / 0.02 + (gy & 1) * 0.5); f *= 0.96 + hh(gx, gy, 23) * 0.08; // hammered facets
    for (const jy of [P.kneeY, P.elbowY]) { const r = Math.abs(c.y - jy); if (r < 0.034 && (c.part === 'thigh' || c.part === 'calf' || c.part === 'uarm' || c.part === 'farm')) { const ring = (r / 0.0115) % 1; f *= ring < 0.18 ? 0.62 : ring < 0.4 ? 1.22 : 1; } } // knee and elbow cops: stacked rings
    if ((c.part === 'thigh' || c.part === 'calf' || c.part === 'uarm' || c.part === 'farm') && Math.abs(c.y - P.kneeY) > 0.04 && Math.abs(c.y - P.elbowY) > 0.04 && ad > 0.02) { const lm = ((c.y / 0.058) % 1 + 1) % 1; if (lm < 0.05) f *= 0.68; else if (lm < 0.13) f *= 1.15; } // segmented lames down the limbs, each lapping the one below
    if (c.part === 'torso' && c.nz > 0.2) { const px = Math.abs(ax - 0.074); if (px < 0.0026 && c.y > P.waistY && c.y < P.neckBase - 0.04) f = 0.55; else if (px < 0.0055 && c.y > P.waistY && c.y < P.neckBase - 0.04) f *= ax > 0.074 ? 1.18 : 0.86; } // the breastplate's panel seams
    if (c.part === 'torso' && c.nz > 0.35 && Math.abs(c.y - P.bustY - 0.035) < 0.0085 && ax < 0.07) { const row = Math.floor((c.y - P.bustY - 0.035 + 0.0085) / 0.0028); f *= row <= 0 || row >= 5 ? 0.7 : KEY[row][((c.px % 6) + 6) % 6] === '#' ? 0.66 : 1.06; } // an engraved key band across the chest
    f *= scratch(c);
    if (c.ny > 0.45) f *= 1.1; else if (c.ny < -0.5) f *= 0.84;
    let col = MT.col2 && MT.zone2 && MT.zone2(c, P) ? MT.col2 : MT.col;
    if (MT.patina && ((lowN(c, 11, 4) > 0.66 && f < 1.02) || (ad < 0.012 && lowN(c, 30, 2) > 0.58))) col = mix3(col, [74, 132, 112], 0.45 * MT.patina);
    set3(o, col, stp(Math.max(0.45, Math.min(1.45, f))));
  };
  // ---- cloth: a calm twill, folds, seams, a stitched hem, trim, wear
  const drapeShade = (c, L, th) => {
    const y = c.y, ax = Math.abs(c.x); let f = 1;
    if (c.part === 'torso') {
      if (L.drape === 'chiton' || L.drape === 'peplos' || L.drape === 'robe' || L.drape === 'tunic') { const v = Math.sin(th * 15 + Math.sin(th * 4) * 1.2 + (y - P.bustY) * 3); f = v > 0.72 ? 1.07 : v < -0.8 ? 0.88 : 1; } // gathered pleats falling from the pins
      else if (ax > 0.05 && y < P.shoulderY - 0.05 && y > P.waistY && Math.abs((y - (P.shoulderY - 0.09)) + (ax - 0.13) * 1.3) < 0.007) f = 0.88; // tension folds from the armpits
      if (W.belt && y > W.belt.y && y < W.belt.y + 0.05 && Math.sin(th * 21 + y * 40) > 0.55) f *= 0.88; // blousing over the belt
      if (c.ny < -0.4) f *= 0.9;
    } else if (c.part === 'uarm' || c.part === 'farm') { if (Math.abs(y - P.elbowY) < 0.04 && c.nz > 0.2 && Math.sin(y * 260) > 0.5) f = 0.9; }
    else if (c.part === 'thigh' || c.part === 'calf') { if (Math.abs(y - P.kneeY) < 0.05 && c.nz < -0.2 && Math.sin(y * 230) > 0.4) f = 0.88; if (c.nx * Math.sign(c.x) < -0.6) f *= 0.94; }
    return f;
  };
  const clothPx = (c, o, L, d) => {
    const tg = c.tg; let col = L.col, f = 1; const th = Math.atan2(c.x, c.z + 0.004);
    if (L.patches?.length) { // a rag mended many times: offset patches, whip-stitched round
      const by = c.y / 0.085, row = Math.floor(by), bx = (th + Math.PI) * 2.4 + row * 0.5, cell = Math.floor(bx), fx = bx - cell, fy = by - row, h = hh(cell, row, 11);
      if (h > 0.6 && fx > 0.12 && fx < 0.88 && fy > 0.14 && fy < 0.86) { col = L.patches[Math.floor(hh(cell, row, 4) * L.patches.length) % L.patches.length]; if (fx < 0.18 || fx > 0.82 || fy < 0.2 || fy > 0.8) f = (c.px + c.py) % 3 === 0 ? 1.16 : 0.84; }
    }
    const tw = (c.px + c.py) & 3; f *= tw === 0 ? 0.93 : 1; if (tw === 2 && hh(c.px >> 2, c.py >> 3, 17) > 0.86) f *= 1.08; // the twill's diagonal ribs, a few lit slubs
    if (L.hem != null && c.y < L.hem + 0.09 && lowN(c, 16, 2) > 0.42 - (L.hem + 0.09 - c.y) * 4) f *= 0.9; // grime climbing from the hem
    if (tg?.fold) { const v = tg.fold(th, c.y) * Math.min(1, (L.top ?? 9) - c.y > 0 ? ((L.top ?? 9) - c.y) / 0.12 : 1); f *= v < -0.42 ? 0.84 : v < -0.12 ? 0.93 : v > 0.55 ? 1.08 : 1; } else f *= drapeShade(c, L, th);
    if (c.part === 'torso' && Math.abs(c.x) / (Math.hypot(c.x, c.z) || 1) > 0.988) f *= c.py % 3 === 0 ? 1.06 : 0.82; // side seams
    if (d < 0.0028) f *= 1.1; else if (d > 0.0055 && d < 0.008) f *= c.px % 3 === 0 ? 0.8 : 0.95; else if (d > 0.0095 && d < 0.0125) f *= 0.86; // the hem: a worn edge, stitches, the fold line
    const tW = L.trimW || 1, tx = (tg?.tex || 0.0026) * tW, qx = Math.floor(c.px / tW); // (a wider band draws its pattern in bigger pixels)
    if (L.trim && d > 0.0135 && d < 0.0135 + tx * 8) { const row = Math.floor((d - 0.0135) / tx); col = L.trim; f = row === 0 || row === 7 ? 0.7 : 1; if (row > 0 && row < 7 && L.pat === 'key' && KEY[row - 1][((qx % 6) + 6) % 6] === '#') f = 0.6; else if (row > 2 && row < 5 && L.pat === 'dots' && qx % 5 < 2) f = 0.66; else if (row > 0 && row < 7 && L.pat === 'checker' && (Math.floor(qx / 3) + (row > 3 ? 1 : 0)) % 2) { col = L.trim2 || mulc(L.col, [0.5, 0.5, 0.5]); f = 1; } }
    if (L.orph && c.nz > 0.25 && Math.abs(c.x) < 0.016 && (c.part === 'torso' || c.part === 'skirt') && d > 0.012) { const e = Math.abs(c.x); col = L.orph; f = e > 0.0125 ? 0.7 : (L.pat === 'key' && KEY[Math.min(5, Math.floor((0.0125 - e) / 0.0042) * 2)][((c.py % 6) + 6) % 6] === '#') ? 0.72 : 1.04; } // an orphrey: the gold band down the front
    if (lowN(c, 5, L.seed || 0) > 0.7) f *= 0.92; if (c.ny > 0.55) f *= 1.04; // a few soft stains, sun-faded tops
    set3(o, col, stp(f));
  };
  const leatherPx = (c, o, L, d) => {
    let f = 1 + (lowN(c, 45, L.seed || 0) - 0.5) * 0.16 + (lowN(c, 12, 3) - 0.5) * 0.1; let col = L.col;
    if (Math.sin(c.py * 0.9 + lowN(c, 22, 5) * 9) > 0.94 && d > 0.008) f *= 0.86; else if (lowN(c, 34, 7) > 0.7) f *= 1.09; // flex creases, worn scuffs
    if (d < 0.003) f *= 0.76; else if (d > 0.0048 && d < 0.0072) f *= (c.px + c.py) % 3 === 0 ? 1.22 : 1; // a burnished edge, saddle stitching
    if (L.studs && Math.abs(d - (L.w || 0.03) / 2) < 0.004 && c.px % 12 < 3) { col = L.studs; f = 1.15 + c.ny * 0.1; }
    if (L.buckle && Math.abs(Math.atan2(c.x, c.z)) < 0.16) { col = L.buckle; f = d < 0.004 ? 0.7 : 1.1 + c.ny * 0.1; }
    if (L.trim && d < 0.004) col = L.trim;
    if (L.tabs) { const q = (((Math.atan2(c.x, c.z + 0.004) + Math.PI) / TAU) * 36) / 3, e = Math.abs(q - Math.round(q)); if (e < 0.05) f *= 0.55; else if (e < 0.1) f *= 1.12; } // pteruges: hanging strips, their slits
    set3(o, col, stp(f));
  };
  const metalPx = (c, o, L, d) => {
    const s = 0.024, gy = Math.floor(c.y / s), gx = Math.floor(c.x / s + (gy & 1) * 0.5), gz = Math.floor(c.z / s + (gy & 1) * 0.5);
    let f = 0.9 + hh(gx * 7 + gz, gy, 21) * 0.16 + c.ny * 0.08; if (c.y / s - gy < 0.09) f *= 0.86; // hammered facets, their rims
    if (L.anat && c.part === 'torso') { skinPx(c, T4); f = f * 0.5 + 0.5 * (1 + (lum3(T4) / Math.max(1, lum3(S)) - 1) * 1.6); } // a muscle cuirass: the anatomy beaten into the plate
    f *= scratch(c);
    if (d < 0.006) f = 1.3; else if (d < 0.011) f *= 0.8; else if (d > 0.013 && d < 0.019 && c.px % 11 < 2) f = d < 0.016 ? 1.34 : 0.7; // a polished rolled edge, the groove behind it, a row of rivets
    let col = L.col; if ((L.patina ?? 1) && lowN(c, 11, 4) > 0.7 && f < 1.05) col = mix3(col, [74, 132, 112], 0.4 * (L.patina ?? 1)); // verdigris in the low places
    set3(o, col, stp(f));
  };
  const furPx = (c, o, L, d) => {
    const sx = 0.013, sy = 0.032, cx = Math.floor(c.x / sx), cz = Math.floor(c.z / sx), v = c.y / sy + hh(cx, cz, 5), t = v - Math.floor(v), id = hh(cx, cz, Math.floor(v));
    let f = 0.84 + (1 - t) * 0.26 + (id - 0.5) * 0.08; // a lock: its root in the shadow of the one above, its tip catching the light
    if (c.y < 0.3) f *= 0.84; if (c.nz > 0.45 && c.y > P.kneeY) f *= 1.06; if (d < 0.02 && t > 0.5) f *= 0.9; if (c.ny < -0.5) f *= 0.88;
    set3(o, L.col, stp(f));
  };
  const layerPx = (c, o, L, d) => (L.kind === 'leather' ? leatherPx(c, o, L, d) : L.kind === 'metal' ? metalPx(c, o, L, d) : L.kind === 'fur' ? furPx(c, o, L, d) : clothPx(c, o, L, d));
  const garb = (c, o) => { const g = cover(c); c.lay = g ? g[0] : null; if (g) layerPx(c, o, g[0], g[1]); else if (MT) platePx(c, o); else skinPx(c, o); }; // (c.lay tells a hook what it is painting)
  const handPx = (c, o) => {
    const sd = c.side || Math.sign(c.x) || 1, out = c.nx * sd, k = H.gH || 1; let f = 1;
    if (out > 0.35 && c.y < 0.87 - 0.066 * k && c.y > 0.87 - 0.084 * k) f = 1.08; // knuckles (the backs of the hands face out at rest)
    if (out > 0.3 && c.y < 0.87 - 0.132 * k * (H.fingerK || 1)) f = 1.12; // nails
    if (out < -0.4) f = 1.05; if (c.ny < -0.5) f *= 0.9;
    set3(o, S, stp(f));
  };
  const buzz = app.hairStyle === 'buzz', hr = r.head;
  const R = { body: garb, skin: garb, hand: handPx, ear: (c, o) => set3(o, S, c.nx * (c.x > 0 ? 1 : -1) < 0.2 ? 0.84 : 1),
    head: (c, o) => { skinPx(c, o); if (!buzz) return; const a = Math.atan2(c.x - hr[0], c.z - hr[2] - HZ) / RAD; if (c.y - hr[1] > headPt(a, hairRow(a), sh)[1] - 0.003) set3(o, HC, hh(c.px, c.py, 2) > 0.7 ? 1.18 : 1); },
    shoe: (c, o) => { if (legK(c.side || Math.sign(c.x)) === 'bronze') return metalPx(c, o, W.bronze, 1); let f = 1; if (c.z > 0.118 && c.ny > 0.2 && c.px % 4 === 0) f = 0.84; if (c.ny < -0.6) f = 0.8; if (c.ny > 0.5 && c.z < 0.05) f = 1.06; set3(o, S, stp(f)); },
    hoof: (c, o) => { let f = 0.86 + (Math.sin(c.y * 420) > 0.6 ? 0.1 : 0) + c.ny * 0.12; if (c.ny < -0.6) f = 0.66; const fx = r[(c.side || Math.sign(c.x)) > 0 ? 'footL' : 'footR'][0]; if (W.cloven && Math.abs(c.x - fx) < 0.003 && c.nz > 0) f = 0.45; set3(o, W.hoofCol, stp(f)); },
    hair: (c, o) => set3(o, HC), overlay: () => {} };
  if (MT) for (const k of ['hand', 'ear', 'head', 'shoe']) { const b = R[k]; R[k] = (c, o) => platePx(c, o, b); }
  return R;
}
/** rows (arrays led by y, sorted either way) with extra rows lerped in just either side of each edge (a hem's ledge) */
function withEdges(rows, edges, eps = 0.0035) {
  if (!edges.length) return rows; const desc = rows[0][0] > rows[rows.length - 1][0], out = rows.slice();
  for (const e of edges) for (const y of [e - eps, e + eps]) { let i = 0; while (i < rows.length - 2 && (desc ? rows[i + 1][0] > y : rows[i + 1][0] < y)) i++; const A = rows[i], B = rows[i + 1], t = (y - A[0]) / (B[0] - A[0]); if (t > 0 && t < 1) out.push(A.map((v, k) => (k === 0 ? y : typeof v === 'number' ? v + (B[k] - v) * t : v))); }
  return out.sort((a, b) => (desc ? b[0] - a[0] : a[0] - b[0]));
}
const HUMANS = new Map();
function buildHuman(H) {
  const { P, r, dims, body, sev } = H; const fem = H.fem = dims.fem, mass = dims.mass; const male = H.male = 1 - Math.min(1, fem * 1.2); const W = H.W = wearOf(H); const legK = (sd) => W.legK[sd > 0 ? 0 : 1];
  const AT = new Atlas(1024, 1024), G = new Geo(), Gf = new Geo(), Gh = new Geo();
  const legCut = (sd) => sev.has((sd > 0 ? 'thigh_l' : 'thigh_r')) ? 'thigh' : sev.has(sd > 0 ? 'shin_l' : 'shin_r') ? 'shin' : null; const armCut = (sd) => sev.has(sd > 0 ? 'uarm_l' : 'uarm_r') || sev.has(sd > 0 ? 'farm_l' : 'farm_r');
  const SK = W.skirt, OV = W.over, ph = (top, hem) => Math.max(40, Math.min(330, Math.round((top - hem + 0.06) / 0.0026)));
  const pLeg = [AT.part(154, 325, 0.06, 1.02), AT.part(154, 325, 0.06, 1.02)], pTorso = AT.part(358, 280, 0.78, 1.5), pArm = [AT.part(123, 218, 0.77, 1.44), AT.part(123, 218, 0.77, 1.44)];
  const pSkirt = SK ? AT.part(420, ph(SK.top, SK.hem), SK.hem - 0.05, SK.top + 0.01) : null;
  const pHead = AT.part(168, 100, 0, 12), pNeck = AT.part(84, 56, 1.41, 1.6), pHand = [AT.part(62, 88, 0.5, 0.9), AT.part(62, 88, 0.5, 0.9)], pFoot = [AT.part(118, 78, -0.08, 0.2), AT.part(118, 78, -0.08, 0.2)], pEar = [AT.part(28, 28, 0, 1), AT.part(28, 28, 0, 1)];
  const pOver = OV ? AT.part(420, ph(OV.top, OV.hem), OV.hem - 0.05, OV.top + 0.01) : null, pBelt = W.belt ? AT.part(420, 14, 0, 1) : null, pStrap = W.straps.map(() => AT.part(420, 16, 0, 1));
  const dmp = (k, a = 0.7) => 1 + (k - 1) * a; const g = body.girth ?? 1;
  const KX = { h: dmp(P.hipsX / ISO.hipsX), w: dmp(P.waistX / ISO.waistX, 0.55), b: dmp(P.bustX / ISO.bustX), s: dmp(P.shX / ISO.shX) }; KX.hw = (KX.h + KX.w) / 2; KX.wb = (KX.w + KX.b) / 2; KX.n = dmp(Math.sqrt(mass), 0.6);
  const KZ = { h: dmp(P.hipsZ / ISO.hipsZ), w: dmp(P.waistZ / ISO.waistZ), b: dmp(P.chestZ / ISO.chestZ) }; KZ.s = KZ.b; KZ.hw = (KZ.h + KZ.w) / 2; KZ.wb = (KZ.w + KZ.b) / 2; KZ.n = KX.n;
  const bust = (P.bust || 0) * 1.2, belly = Math.max(0, (P.belly || 0) - 0.008) * (body.belly ?? 1) + (body.potBelly || 0);
  // ---------------- torso: the anatomical rows, then the clothes as a shell over them (a ledge at every hem)
  const base = TROWS.map(([y, rx, rf, rb, cz, key]) => ({ y, pts: TA.map((deg) => { const th = deg * RAD, a = Math.abs(deg), s = Math.sin(th), c = Math.cos(th); let X = rx * KX[key] * g, F = rf * KZ[key] * g, Bk = rb * KZ[key] * g;
    if (y > 1.24 && y < 1.36 && a >= 15 && a <= 40) F += 0.011 * male * g; if (y > 1.24 && y < 1.36 && a < 12) F -= 0.003 * male; // pecs, sternum
    if (y > 1.17 && y < 1.21 && a >= 15 && a <= 40) F -= 0.003 * male; // the pecs' lower edge
    if (y > 1.25 && y < 1.36 && a >= 125 && a <= 165) Bk += 0.006 * g; if (y > 1.0 && y < 1.36 && a > 170) Bk -= 0.006; if (y > 0.84 && y < 0.96 && a >= 120) Bk += 0.008 + 0.01 * fem; // shoulder blades, spine, glutes
    if (bust > 0) { const wg = a <= 12 ? 0.5 : a <= 40 ? 1 : a <= 60 ? 0.4 : 0; F += bust * wg * (y === 1.27 ? 1 : y === 1.33 ? 0.55 : y === 1.19 ? 0.15 : 0); }
    if (belly > 0 && c > 0) F += belly * c * c * (y === 1.11 ? 1 : y === 1.04 ? 0.85 : y === 1.19 ? 0.55 : y === 0.95 ? 0.3 : 0);
    if (body.traps && y > 1.39 && y < 1.43) { X *= 1 + body.traps * 0.4; F += body.traps * 0.01; } // a hulking neck-to-shoulder slope
    let z = cz + c * (c > 0 ? F : Bk); if (y > 1.3 && y < 1.42) z -= lin(0.6, 1, Math.abs(s)) * 0.01; return [s * X, y, z]; }) }));
  const lerpRing = (y) => { let i = 0; while (i < base.length - 2 && base[i + 1].y < y) i++; const A = base[i], B = base[i + 1], t = Math.max(0, Math.min(1, (y - A.y) / (B.y - A.y))); return A.pts.map((p, j) => [p[0] + (B.pts[j][0] - p[0]) * t, y, p[2] + (B.pts[j][2] - p[2]) * t]); };
  const tsurf = (y, deg) => { const R = lerpRing(y); let j = 0; while (j < TA.length - 2 && TA[j + 1] < deg) j++; const t = (deg - TA[j]) / (TA[j + 1] - TA[j]), a = R[j], b = R[j + 1]; return [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t]; };
  const T = W.top, LG = W.legs;
  const shellT = (y, deg) => { let t = 0; if (T && y >= T.band[0] && y <= T.band[1] && !(T.scoop && Math.abs(deg) < 28 && y > P.neckBase - 0.042)) t = T.tk; if (LG && y <= LG.top) t = Math.max(t, LG.tk); if (W.fur && y <= W.fur.top && W.legK.some((k) => k === 'goat')) t = Math.max(t, 0.005); return t; };
  const edges = []; if (T) { edges.push(T.band[0]); if (T.band[1] < 1.47) edges.push(T.band[1]); } if (LG) edges.push(LG.top);
  const fill = T && T.drape !== 'bandeau' ? (T.drape === 'tee' || T.drape === 'hoodie' ? 0.5 : 1) : 0, zB = fill ? lerpRing(P.bustY + 0.01) : null;
  const torsoR = withEdges(TROWS.map((q) => [q[0]]), edges.filter((e) => e > 0.81 && e < 1.47)).map(([y]) => lerpRing(y).map((p, j) => { const deg = TA[j], th = deg * RAD, t = shellT(y, deg); const x = p[0] + Math.sin(th) * t; let z = p[2] + Math.cos(th) * t;
    if (fill && t > 0 && y < P.bustY + 0.01 && y > T.band[0] && Math.abs(deg) <= 58) z = Math.max(z, zB[j][2] + Math.cos(th) * t - ((P.bustY + 0.01 - y) * 0.3) / fill); // cloth falls straight from the chest
    return { p: [x, y, z], uv: AT.uv(pTorso, th, y), w: wTorso(y, x) }; }));
  G.tag = { mat: 'body', tex: 0.72 / 280 }; G.loft(torsoR); G.cap(torsoR[0], { p: [0, 0.79, -0.002], uv: AT.uv(pTorso, 0, 0.8), w: { hips: 1 } }, [0, -1, 0]);
  // ---------------- neck
  G.tag = { mat: 'skin' }; const nk = (y) => 1 + ((body.neck ?? 1) - 1) * (1 - lin(1.5, 1.59, y) * 0.45); // a bull neck
  G.loft(NECKB.map(([y, rx, rz, cz]) => ring(around(10), (th) => ({ p: [Math.sin(th) * rx * KX.n * g * nk(y), y, cz + Math.cos(th) * rz * KX.n * g * nk(y)], uv: AT.uv(pNeck, th, y), w: { chest: 1 - lin(1.43, 1.48, y), neck: lin(1.43, 1.48, y) * (1 - lin(1.52, 1.56, y)), head: lin(1.52, 1.56, y) } }))));
  // ---------------- arms: one tube from the deltoid through the wrist into the palm, muscle masses on it; jointed fingers
  const gA = dmp(mass, 0.62) * (1 - 0.1 * fem) * (body.arm ?? 1) * g, gH = H.gH = dmp(mass, 0.25) * (1 - 0.06 * fem) * (body.hand ?? 1) * 1.08; H.fingerK = body.fingerK ?? 1;
  const sleeveTo = T ? T.sleeveTo : 9, slk = T?.sleeve === 'loose' ? 0.012 : T?.kind === 'wool' ? 0.009 : 0.006;
  for (const sd of [1, -1]) { if (armCut(sd)) continue; const S = sd > 0 ? 'L' : 'R', i = sd > 0 ? 0 : 1; const ax = r['uarm' + S][0], az = r['uarm' + S][2], hx = r['hand' + S][0], hz = r['hand' + S][2]; G.tag = { mat: 'body' };
    const rows = withEdges(ARMB.map(([y, dx, rx, rz, bf, bb, bo]) => { const k = y > 1.3 ? Math.pow(gA, 0.65) : gA; return [y, ax + dx * sd * k, az, rx * k, rz * k, bf * k, bb * k, bo * k]; }), sleeveTo < 1.43 && sleeveTo > 0.91 ? [sleeveTo] : []);
    const rg = rows.map(([y, cx, cz, rx, rz, bf, bb, bo]) => { const sl = y > sleeveTo ? slk : 0; return ring(around(10, 0), (th) => { const c = Math.cos(th), s = Math.sin(th); const b = bf * Math.max(0, c) ** 2 + bb * Math.max(0, -c) ** 2 + bo * Math.max(0, s * sd) ** 2 + sl;
      return { p: [cx + s * (rx + b), y, cz + c * (rz + b)], uv: AT.uv(pArm[i], th * sd, Math.max(0.77, y)), w: wArm(y, S) }; }); });
    for (const [y, din, rx, rz] of PALM) { const yy = 0.9 - (0.9 - y) * gH; rg.push(ring(around(10, 0), (th) => ({ p: [hx - sd * din * gH + Math.sin(th) * rx * gH, yy, hz + 0.002 + Math.cos(th) * rz * gH], uv: AT.uv(pHand[i], th * sd, yy), w: { ['hand' + S]: 1 } }))); }
    G.loft(rg); const lr = PALM[PALM.length - 1]; G.cap(rg[rg.length - 1], { p: [hx - sd * lr[1] * gH, 0.9 - (0.9 - lr[0]) * gH - 0.004, hz + 0.002], uv: AT.uv(pHand[i], 0, 0.79), w: { ['hand' + S]: 1 } }, [0, -1, 0]);
    G.tag = { mat: 'hand' }; fingers(G, AT, pHand[i], r, S, sd, gH, H.fingerK); }
  // ---------------- legs: one tube from the hip to the ankle (human), or a digitigrade goat / donkey leg on a hoof; a bronze leg is a human one in metal
  const gL = dmp(mass, 0.5) * (1 + 0.04 * fem) * (body.leg ?? 1) * g, gF = dmp(mass, 0.25) * (body.foot ?? 1);
  for (const sd of [1, -1]) { const lc = legCut(sd); if (lc === 'thigh') continue; const S = sd > 0 ? 'L' : 'R', i = sd > 0 ? 0 : 1, ax = r['thigh' + S][0], k = legK(sd), digi = k === 'goat' || k === 'donkey'; G.tag = { mat: 'body' };
    const pant = LG && !digi ? LG : null; let rows = digi ? DIGI.map((q) => q.slice()) : LEGB.map(([y, rx, rz, cz]) => [y, cz, rx, rz]); if (lc) rows = rows.filter(([y]) => y >= 0.5); if (pant && pant.to > 0.1 && pant.to < 0.95) rows = withEdges(rows, [pant.to]);
    const rg = rows.map(([y, cz, rx, rz]) => { const tk = pant && y < pant.top && y > pant.to ? pant.tk : digi && W.fur && y < W.fur.top ? 0.004 : 0; return ring(around(10, 0), (th) => { const s = Math.sin(th), c = Math.cos(th);
      const fx = !digi && y > 0.75 && y < 0.95 ? 1 + 0.12 * fem * Math.max(0, s * sd) : 1;
      const b = digi ? (Math.abs(y - 0.33) < 0.03 ? 0.012 * Math.max(0, -c) ** 3 : 0) + (Math.abs(y - 0.545) < 0.03 ? 0.006 * Math.max(0, c) ** 2 : 0) - (y > 0.3 && Math.round(th / (TAU / 10)) % 2 ? 0.006 : 0) : (y > 0.62 && y < 0.86 ? 0.006 * Math.max(0, c) ** 2 : 0) + (y > 0.27 && y < 0.42 ? 0.006 * Math.max(0, -c) ** 2 : 0); // the hock's point, the stifle; quadriceps, calf
      return { p: [ax + s * (rx * gL * fx + b + tk), y, cz + c * (rz * gL + b + tk)], uv: AT.uv(pLeg[i], th * sd, y), w: wLeg(y, S) }; }); });
    G.loft(rg); if (lc) { G.cap(rg[rg.length - 1], { p: [ax, 0.49, 0.008], uv: AT.uv(pLeg[i], 0, 0.5), w: wLeg(0.5, S) }, [0, -1, 0]); continue; }
    if (digi) { G.tag = { mat: 'hoof', part: 'foot' }; footLoft(G, AT, pFoot[i], r, S, sd, HOOF[k], gF); G.cap(rg[rg.length - 1], { p: [ax, 0.07, -0.024], uv: AT.uv(pLeg[i], 0, 0.08), w: wLeg(0.08, S) }, [0, -1, 0]); continue; }
    G.tag = { mat: 'shoe', part: 'foot' }; footLoft(G, AT, pFoot[i], r, S, sd, FOOTB, gF); }
  // ---------------- draped cloth (skirt, overfold): hung from the widest the body gets below its top, flaring, folded, double-sided
  const SZ = -0.004, hullS = []; for (let y = 1.47; y >= 0.79; y -= 0.02) { const R = lerpRing(y); hullS.push({ y, pts: R.map((p, j) => { const t = shellT(y, TA[j]), th = TA[j] * RAD; return [p[0] + Math.sin(th) * t, p[2] + Math.cos(th) * t - SZ]; }) }); }
  const hullR = (phi, top, y) => { const dx = Math.sin(phi), dz = Math.cos(phi); let m = 0; for (const h of hullS) { if (h.y > top + 0.005 || h.y < y - 0.02) continue; for (const p of h.pts) m = Math.max(m, p[0] * dx + p[1] * dz); } return m; };
  const drape = (L, part, rigid) => { const { top, hem, flare: fl, amp } = L, seed = L.seed || 0, NS = 36, NR = 8, fold = (th, y) => foldF(th, y, seed);
    const hj = (k) => (hh(((k % NS) + NS) % NS, 3, seed) - 0.5) * 0.05 * L.ragged + (k % 2 ? 0.014 : -0.008) * L.ragged + (L.tabs && ((k % 3) + 3) % 3 === 0 ? 0.04 : 0);
    const hemAt = (th) => { if (!L.ragged && !L.tabs) return hem; const f = ((th + Math.PI) / TAU) * NS, i = Math.floor(f), t = f - i; return hem + hj(i) + (hj(i + 1) - hj(i)) * t; };
    const mk = (inner) => Array.from({ length: NR + 1 }, (_, k) => { const u = k / NR, out = []; for (let i = 0; i <= NS; i++) { const th = (i / NS) * TAU - Math.PI, hy = L.ragged || L.tabs ? hem + hj(i) : hem, y = top - (top - hy) * Math.pow(u, 0.9), drop = top - y;
      let rr = hullR(th, top, y) + 0.008 + fl * Math.max(0, Math.min(top, 1.0) - y) + amp * fold(th, y) * Math.min(1, drop / 0.12); if (inner) rr -= 0.006; const x = Math.sin(th) * rr, f = drop / Math.max(0.05, top - hem);
      out.push({ p: [x, y, SZ + Math.cos(th) * rr], uv: AT.uv(part, th, y), w: rigid ? wTorso(y, x) : f < 0.08 ? { spine: 0.5, hips: 0.5 } : f < 0.2 ? { hips: 0.7, coat: 0.3 } : f < 0.35 ? { hips: 0.3, coat: 0.7 } : { coat: 1 } }); } return out; });
    const tag = { mat: 'body', part: rigid ? 'torso' : 'skirt', lay: L, fold, dist: (c) => c.y - hemAt(Math.atan2(c.x, c.z - SZ)), tex: (part.y1 - part.y0) / part.h }; const so = mk(false), si = mk(true);
    G.tag = tag; G.loft(so, (k) => [0, so[k][0].p[1], SZ]); G.tag = null; G.loft(si, (k) => [0, si[k][0].p[1], SZ], { flip: true }); // (the inside shares the outside's texels: left unpainted so it never overwrites them)
    G.tag = tag; const a = so[NR], b = si[NR]; for (let i = 0; i < NS; i++) G.quad(a[i], a[i + 1], b[i + 1], b[i], [0, hem + 0.3, SZ]); };
  if (SK) drape(SK, pSkirt, false); if (OV) drape(OV, pOver, true);
  // ---------------- belts and straps: a band with thickness round the torso (yAt(deg) = its centre height)
  const band = (L, part, w, yAt) => { const N = 36, cols = [];
    for (let i = 0; i <= N; i++) { const deg = (i / N) * 360 - 180, th = deg * RAD, y = yAt(deg); const e = (yy, o) => { const p = tsurf(yy, deg), t = shellT(yy, deg) + o; return [p[0] + Math.sin(th) * t, yy, p[2] + Math.cos(th) * t]; };
      const yt = Math.min(1.465, y + w / 2), yb = y - w / 2; cols.push({ th, pts: [e(yt, 0.002), e(yt, 0.008), e(yb, 0.008), e(yb, 0.002)] }); }
    const ts = [1, 0.97, 0.03, 0]; const V = (p, th, t) => ({ p, uv: AT.uv(part, th, t), w: wTorso(p[1], p[0]) });
    G.tag = { mat: 'body', part: 'strap', lay: { ...L, w }, dist: (c) => (Math.min(c.py - part.y + 0.5, part.y + part.h - c.py - 0.5) / part.h) * w };
    for (let i = 0; i < N; i++) { const A = cols[i], B = cols[i + 1], ctr = [0, 1, 2].map((k) => (A.pts[0][k] + A.pts[2][k] + B.pts[0][k] + B.pts[2][k]) / 4);
      for (const [a, b] of [[0, 1], [1, 2], [2, 3]]) G.quad(V(A.pts[a], A.th, ts[a]), V(B.pts[a], B.th, ts[a]), V(B.pts[b], B.th, ts[b]), V(A.pts[b], A.th, ts[b]), ctr); } };
  if (W.belt) band(W.belt, pBelt, W.belt.w, () => W.belt.y);
  W.straps.forEach((st, k) => { const s = st.from === 'R' ? -1 : 1, m = (st.hi - st.lo) / 0.22; band(st, pStrap[k], st.w, (deg) => { let y = (st.hi + st.lo) / 2; for (let n = 0; n < 4; n++) y = Math.max(st.lo - 0.03, Math.min(1.45, st.lo + m * (s * tsurf(y, deg)[0] + 0.12))); return y; }); });
  // ---------------- head (the face into its own page), ears, hair, beard
  const sh = H.sh; headGeo(Gf, G, r.head, sh, AT, pHead, body.nose ?? 1);
  const style = body.hair ?? H.app.hairStyle ?? 'short', vol = H.overrides.hairVolume ?? 1;
  if (body.ears ?? !['long', 'wavy'].includes(style)) for (const sd of [1, -1]) earGeo(G, r.head, sd, AT, pEar[sd > 0 ? 0 : 1], body.earK ?? 1);
  Gh.tag = { mat: 'hair' };
  if (style === 'long' || style === 'wavy') { hairCap(Gh, r.head, sh, 1 + (vol - 1) * 0.3); longLocks(Gh, r.head, { len: body.hairLen ?? (fem > 0.5 ? 1.7 : 1), vol, wave: style === 'wavy' ? 1 : 0 }); }
  else if (style === 'curly') { hairCap(Gh, r.head, sh, 1 + (vol - 1) * 0.4); curlyLocks(Gh, r.head, sh, vol); }
  else if (style === 'short') hairCap(Gh, r.head, sh, 0.7);
  if (H.app.facialHair === 'beard' || body.beard) beardGeo(Gh, r.head, sh, body.beard || {});
  const geo = G.build(), fgeo = Gf.build(), hgeo = Gh.TG.length ? Gh.build() : null;
  const pb = basePainters(H, W); const paint = H.spec.hook ? H.spec.hook(pb, P, H.spec) || pb : pb;
  const tex = AT.paint(geo, paint); const fbase = new Uint8ClampedArray(FW * FH * 4), done = new Uint8Array(FW * FH); rasterize(fgeo, FW, FH, fbase, done, paint); dilate(fbase, done, FW, FH, 6);
  return { geo, fgeo, hgeo, tex, fbase };
}
/**
 * A Limbo-rigged humanoid with one continuous low-poly mesh (the LimboBody API: root, bones, dims, P, spec, mesh, tex,
 * restOf, attach, setExpression, talk, update, gg = the face). body: { hair, hairLen, beard, ears, head ('male'|'female'
 * |'brute'|'gaunt' or a shape), headK (head scale, 1.12), neck (thickness), girth, arm, leg, hand, fingerK, foot, belly, potBelly, traps,
 * skirt, hem, flare, nose, eyes, face (FacePage overrides), legs ('human'|'goat'|'donkey'|'bronze' or { L, R }), furCol,
 * furTop, hoofCol, metalCol, dress { top ('chiton'|'peplos'|'tunic'|'robe'|'bandeau'|'none'), col, trim, pat ('key'|'dots'
 * |'band'), len ('ankle'|'calf'|'knee'|'thigh'|'none'|y), sleeves, over, overCol, belt, beltY, beltKind, buckle, ragged,
 * patches, flare, folds, kind }, belt { col, y, w, kind, buckle }, straps [{ from ('L'|'R'), col, w, hi, lo, kind, edge, studs }] }.
 */
export class HumanRig {
  constructor(app, outfit = {}, { severed = [], overrides = {}, hook = null, body = {}, material = null, key = null } = {}) {
    this.app = { ...DEF, ...app }; const dims = this.dims = rigDims(this.app); const r = dims.rest, s = dims.s; this.root = new THREE.Group(); this.bones = {};
    const spec = specOf(this.app, outfit, dims, hashApp(this.app), {}, overrides); if (hook) spec.hook = hook; this.spec = spec; const P = this.P = ggProps(spec, dims);
    for (const b of BONES) { const g = new THREE.Group(); g.name = b; g.userData.rigBone = true; this.bones[b] = g; }
    for (const b of BONES) { const p = BONE_PARENT[b]; (p ? this.bones[p] : this.root).add(this.bones[b]); this.bones[b].position.fromArray(dims.off[b]); }
    const piv = { pack: [0, 1.42 * s, -0.14 * s], hair: [0, r.head[1] + 0.03 * s, r.head[2] - 0.05 * s], coat: [0, r.spine[1] + 0.02 * s, 0], badge: [0, r.neck[1] - 0.02 * s, 0.07 * s], bust: [0, r.chest[1] + 0.08 * s, 0.06 * s] }; this.rest = {};
    for (const b of SEC_BONES) { const g = new THREE.Group(); g.name = b; this.bones[SEC_PARENT[b]].add(g); this.bones[b] = g; const p = piv[b], par = r[SEC_PARENT[b]]; g.position.set(p[0] - par[0], p[1] - par[1], p[2] - par[2]); this.rest[b] = p; }
    this.skeleton = new THREE.Skeleton(ALLB.map((b) => this.bones[b]), ALLB.map((b) => { const q = this.restOf(b); return new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z); }));
    const fem = dims.fem, sh = typeof body.head === 'object' ? body.head : HEADSHAPE[body.head || (fem > 0.5 ? 'female' : dims.mass >= 1.3 ? 'brute' : 'male')];
    const k = key || JSON.stringify([this.app, outfit, severed, body, overrides.hairVolume]); let B = HUMANS.get(k);
    if (!B) { B = buildHuman({ P, r, dims, body, sev: new Set(severed), outfit, spec, app: this.app, overrides, sh }); HUMANS.set(k, B); }
    const mat = material || ((map) => { const m = toonMat({ map }); m.flatShading = true; return m; });
    const mk = (g, map) => { const m = new THREE.SkinnedMesh(g, mat(map)); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.root.add(m); m.bind(this.skeleton, new THREE.Matrix4()); return m; };
    const hc = rgbOf(this.app.hair ?? 0x3b2a1e), ey = rgbOf(this.app.eyeColor ?? 0x4a6a8a), lip = overrides.lipstick != null ? rgbOf(overrides.lipstick) : null, mk2 = overrides.makeup || {};
    const S = spec.skin; const eyes = body.eyes ?? !((overrides.eyeW ?? 1) < 0.2 || (overrides.eyeH ?? 1) < 0.2);
    this.face = new FacePage({ skin: S, brow: mulc(hc, [0.74, 0.7, 0.74]), browL: mulc(hc, [1.05, 1.07, 1.1]), iris: mulc(ey, [0.8, 0.8, 0.8]), irisL: mulc(ey, [1.25, 1.25, 1.25]), eyes, fem, liner: mk2.liner ? 1 : 0, shadow: mk2.shadow || null,
      lip: lip || mulc(S, [0.842, 0.706, 0.746]), lipD: lip ? mulc(lip, [0.6, 0.55, 0.6]) : mulc(S, [0.518, 0.365, 0.403]), lipL: lip ? mulc(lip, [1.25, 1.2, 1.2]) : mulc(S, [0.956, 0.929, 0.97]), stubble: this.app.facialHair === 'stubble' ? mulc(hc, [0.8, 0.8, 0.8]) : null,
      bold: 1, expr: 'neutral', autoBlink: true, mouthW: fem > 0.5 ? 0.016 : 0.019, gaunt: body.head === 'gaunt' ? 1 : 0, ...(body.face || {}) }, B.fbase); this.gg = this.face;
    this.tex = B.tex; this.mesh = mk(B.geo.clone(), B.tex); this.headMesh = mk(B.fgeo, this.face.tex); this.hairMesh = B.hgeo ? mk(B.hgeo, hairTex(body.hairCol || hc)) : null;
    this.mesh.geometry.computeBoundingBox(); this.box = this.mesh.geometry.boundingBox.clone(); this.height = this.box.max.y;
    this.cloth = overrides.clothSim === false ? null : new SkinnedCloth(this, { cols: 18, rows: 6 }); if (this.cloth?.off) this.cloth = null;
    const hk = body.headK ?? 1.12; if (hk !== 1) this.bones.head.scale.setScalar(hk); // heads that read at battle distance
  }
  restOf(b) { return this.rest?.[b] ? new THREE.Vector3(...this.rest[b]) : new THREE.Vector3(...this.dims.rest[b]); }
  attach(obj, bone, cancelScale = 1) { const g = new THREE.Group(); g.position.copy(this.restOf(bone)).multiplyScalar(-1); g.add(obj); if (cancelScale !== 1) { const f = new THREE.Group(); f.scale.setScalar(1 / cancelScale); f.add(g); this.bones[bone].add(f); } else this.bones[bone].add(g); obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); return g; }
  setExpression(name, hold = 0) { this.face.setExpression(name, hold); }
  talk(sec) { this.face.talk(sec); }
  update(dt) { this.face.update(dt); if (this.cloth && dt > 0) { this.root.updateWorldMatrix(true, true); this.cloth.step(dt); } }
}
