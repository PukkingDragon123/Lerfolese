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
  constructor(L, { sway = 1, speed = 1, fall = true, life = 1 } = {}) { this.fall = fall; this.L = L; this.t = Math.random() * 10; this.mode = 'idle'; this.mt = 0; this.hold = false; this.sway = sway; this.speed = speed; this.dead = 0; this.extra = null;
    this.life = life; this.ph = Math.random() * 9; this.gl = { y: 0, p: 0, ty: 0, tp: 0, next: 1 + Math.random() * 2 }; this.hitSide = 1; this.shift = 0; }
  play(mode, { hold = false } = {}) { this.mode = mode; this.mt = 0; this.hold = hold; if (mode === 'hit') this.hitSide = Math.random() < 0.5 ? -1 : 1; }
  /** pose = { joint: [x, y, z] } accumulated; extra(pose, t) may add per-character offsets */
  update(dt) {
    dt = Math.max(0, dt || 0); // time never runs backwards (a negative first-frame dt threw the eased glances off)
    const B = this.L.bones; this.t += dt * this.speed; this.mt += dt; const t = this.t, sw = this.sway;
    const P = {}; const add = (j, x = 0, y = 0, z = 0) => { const p = (P[j] ||= [0, 0, 0]); p[0] += x; p[1] += y; p[2] += z; };
    // idle: breathing (chest, shoulders, a little neck), relaxed arms
    const br = Math.sin(t * 1.6), lf = this.life * (this.mode === 'death' ? 0 : 1);
    add('chest', br * 0.02); add('neck', -br * 0.008); add('spine', 0, Math.sin(t * 0.7) * 0.04 * sw * (1 - lf * 0.6), Math.sin(t * 0.9) * 0.025 * sw * (1 - lf));
    add('head', Math.sin(t * 1.3) * 0.03 * (1 - lf * 0.5), Math.sin(t * 0.5) * 0.1 * sw * (1 - lf * 0.6), 0);
    const bk = 1 - (this.clipW || 0), ab = (j, x = 0, y = 0, z = 0) => add(j, x * bk, y * bk, z * bk); // base layers fade under a baked clip (applyClip); breathing and glances stay additive
    ab('uarmL', -0.05 + Math.sin(t * 1.6) * 0.03, 0, 0.1 + br * 0.012 * lf); ab('uarmR', -0.05 + Math.sin(t * 1.6 + 1) * 0.03, 0, -0.1 - br * 0.012 * lf); ab('farmL', -0.25); ab('farmR', -0.25);
    ab('fing1L', 0, 0, -0.5 - br * 0.06 * lf); ab('fing1R', 0, 0, 0.5 + br * 0.06 * lf); ab('fing2L', 0, 0, -0.6 - br * 0.08 * lf); ab('fing2R', 0, 0, 0.6 + br * 0.08 * lf);
    // LIFE: a weighted contrapposto that dwells on one leg, then shifts across (the loaded hip rides up and over the
    // planted foot, the free knee softens, the chest and head counter it), plus glances that snap to a look and hold
    if (lf > 0) {
      const ws = Math.tanh((Math.sin(t * 0.31 + this.ph) * 0.75 + Math.sin(t * 0.57 + this.ph * 2.3) * 0.35) * 2.4) * Math.min(1, sw) * lf; const roll = ws * 0.045, hipH = this.L.dims.off.hips[1];
      this.shift = ws * 0.028 * hipH * bk; const lean = roll + (this.shift / (0.9 * hipH));
      ab('hips', 0, ws * 0.05, roll); ab('spine', 0, -ws * 0.025, -roll * 0.45); ab('chest', 0, -ws * 0.02, -roll * 0.35); ab('head', 0, 0, -roll * 0.3);
      ab('thighL', 0, 0, -lean); ab('thighR', 0, 0, -lean); const fr = Math.max(0, -ws), fl = Math.max(0, ws); // the free leg: the knee softens, the foot turns out
      ab('thighL', -0.1 * fr, 0.08 * fr); ab('shinL', 0.2 * fr); ab('footL', -0.1 * fr); ab('thighR', -0.1 * fl, -0.08 * fl); ab('shinR', 0.2 * fl); ab('footR', -0.1 * fl);
      ab('uarmL', 0, 0, -roll * 0.2); ab('uarmR', 0, 0, -roll * 0.2); // arms keep hanging plumb
      const G = this.gl; if (t > G.next) { G.ty = (Math.random() - 0.5) * 0.6; G.tp = (Math.random() - 0.4) * 0.16; G.next = t + 1.8 + Math.random() * 3.4; }
      const ge = 1 - Math.exp(-dt * 7); G.y += (G.ty - G.y) * ge; G.p += (G.tp - G.p) * ge; add('head', G.p * 0.65 * lf, G.y * 0.6 * lf); add('neck', G.p * 0.35 * lf, G.y * 0.3 * lf);
    } else this.shift = 0;
    const d = DUR[this.mode] || 1; const p = this.mt / d; const e = Math.sin(Math.min(1, p) * Math.PI); this.drop = 0; this.fwd = 0;
    switch (this.mode) {
      case 'attack': case 'punch': { // anticipation (wind back + crouch) -> strike (step in, twist through) -> follow-through -> recover
        const a = ss(0, 0.4, p) * (1 - ss(0.4, 0.5, p)), k = ss(0.4, 0.5, p) * (1 - ss(0.68, 1.0, p));
        ab('uarmR', 0.95 * a - 1.75 * k, 0, -0.25 * a - 0.1 * k); ab('farmR', -1.1 * a - 0.25 * k); ab('handR', 0.4 * a - 0.3 * k);
        ab('chest', -0.12 * a + 0.32 * k, -0.55 * a + 0.5 * k); ab('spine', -0.05 * a + 0.2 * k, -0.2 * a + 0.2 * k); ab('head', 0.12 * a - 0.12 * k, 0.3 * a - 0.2 * k);
        ab('uarmL', -0.45 * a + 0.35 * k, 0, 0.35 * a + 0.2 * k); ab('farmL', -0.8 * a - 0.3 * k);
        ab('thighL', -0.3 * a - 0.55 * k); ab('shinL', 0.55 * a + 0.35 * k); ab('thighR', 0.1 * a + 0.35 * k); ab('shinR', 0.5 * a + 0.25 * k); ab('footL', -0.2 * a); ab('footR', -0.2 * a);
        // follow-through: the swing carries on past the target, the body rides after it, then a settling wobble
        const o = ss(0.47, 0.58, p) * (1 - ss(0.58, 0.95, p)), wb = p > 0.5 ? Math.sin((p - 0.5) * 26) * Math.exp(-(p - 0.5) * 7) : 0;
        ab('chest', 0.08 * o + 0.03 * wb, 0.22 * o); ab('spine', 0.05 * o, 0.1 * o); ab('uarmR', -0.3 * o, 0.2 * o, 0.2 * o); ab('farmR', 0.15 * o); ab('head', -0.06 * o + 0.04 * wb, -0.14 * o);
        this.drop = 0.07 * a + 0.04 * k + 0.02 * o; this.fwd = -0.05 * a + 0.13 * k + 0.04 * o; break; }
      case 'strike': { // serpent strike: coil back, lash forward with both claws
        const a = ss(0, 0.4, p) * (1 - ss(0.4, 0.5, p)), k = ss(0.4, 0.5, p) * (1 - ss(0.7, 1.0, p));
        ab('spine', -0.35 * a + 0.45 * k); ab('chest', -0.3 * a + 0.4 * k); ab('neck', -0.2 * a + 0.2 * k); ab('head', -0.25 * a - 0.1 * k);
        ab('uarmL', 0.6 * a - 1.5 * k, 0, 0.5 * a); ab('uarmR', 0.6 * a - 1.5 * k, 0, -0.5 * a); ab('farmL', -0.9 * a - 0.2 * k); ab('farmR', -0.9 * a - 0.2 * k);
        this.drop = 0.05 * a; this.fwd = -0.08 * a + 0.16 * k; break; }
      case 'throw': { const w = p < 0.4 ? ss(0, 0.4, p) : 1 - ss(0.4, 0.65, p) * 2; ab('uarmR', -1.2 * Math.max(0, w) + (p > 0.4 ? -1.6 * e : -1.2 * e), 0, -0.3 * e); ab('farmR', -1.0 * e); ab('chest', -0.1 * w + 0.15 * e, 0.3 * w); break; }
      case 'hit': { // stagger: snap back, a step back on one leg, arms flung, recover
        const k = ss(0, 0.1, p) * (1 - ss(0.35, 1, p)); const w = Math.sin(p * 18) * 0.06 * k, sd = this.hitSide; const wb = p > 0.08 ? Math.sin((p - 0.08) * 24) * Math.exp(-(p - 0.08) * 6) * 0.08 : 0; // the head whips, rebounds, wobbles out
        ab('spine', -0.38 * k + wb * 0.4); ab('chest', -0.25 * k, (0.18 * k + w) * sd); ab('head', -0.45 * k + wb, (0.25 * k) * sd + wb * 0.6 * sd, 0.12 * k * sd);
        ab('uarmL', -0.5 * k, 0, 0.65 * k); ab('uarmR', 0.35 * k, 0, -0.75 * k); ab('farmL', -0.7 * k); ab('farmR', -0.5 * k);
        ab('thighR', 0.4 * k); ab('shinR', 0.3 * k); ab('thighL', -0.15 * k); ab('shinL', 0.45 * k);
        this.drop = 0.05 * k; this.fwd = -0.12 * k; break; }
      case 'cast': ab('uarmL', -1.5 * e, 0, 0.2 * e); ab('uarmR', -1.5 * e, 0, -0.2 * e); ab('farmL', -0.3 * e); ab('farmR', -0.3 * e); ab('chest', -0.12 * e); ab('head', -0.15 * e); break;
      case 'cheer': { const k = Math.min(1, p * 4) * (1 - ss(0.8, 1, p)); ab('uarmL', -0.3 * k, 0, 2.5 * k); ab('uarmR', -0.3 * k, 0, -2.5 * k); ab('farmL', 0, 0, 0.3 * k + Math.sin(t * 14) * 0.15 * k); ab('farmR', 0, 0, -0.3 * k - Math.sin(t * 14) * 0.15 * k); ab('head', -0.2 * k); break; }
      case 'death': { // stagger, knees give, a gravity fall onto the back with a small bounce, limbs splay
        const k1 = ss(0, 0.2, p), f = p < 0.2 ? 0 : Math.min(1, ((p - 0.2) / 0.45) ** 2), b = p > 0.65 ? Math.sin(Math.min(1, (p - 0.65) / 0.2) * Math.PI) * 0.12 * (1 - ss(0.85, 1, p)) : 0;
        this.dead = Math.max(0, f - b * 0.6);
        ab('head', -0.4 * k1 + 0.5 * f, 0.3 * f); ab('spine', -0.2 * k1 + 0.15 * f); ab('chest', -0.15 * k1);
        ab('uarmL', -0.6 * k1 * (1 - f), 0, 0.5 * k1 + 0.7 * f); ab('uarmR', -0.4 * k1 * (1 - f), 0, -0.4 * k1 - 0.8 * f); ab('farmL', -0.5 * f); ab('farmR', -0.3 * f);
        ab('thighL', -0.5 * k1 - 0.4 * f); ab('thighR', -0.2 * k1 - 0.7 * f); ab('shinL', 0.9 * k1 + 0.3 * f); ab('shinR', 0.5 * k1 + 0.6 * f); this.drop = 0.1 * k1 * (1 - f); break; }
    }
    this.drop *= bk; this.fwd *= bk;
    if (this.mode !== 'idle' && this.mode !== 'death' && this.mt > d) this.mode = 'idle';
    this.extra?.(add, t, this);
    for (const j in B) { if (SEC_BONES.includes(j)) continue; const p2 = P[j]; if (p2) B[j].rotation.set(p2[0], p2[1], p2[2]); else B[j].rotation.set(0, 0, 0); }
    const hips = B.hips; hips.position.y = this.L.dims.off.hips[1] * (1 - this.drop); hips.position.z = this.fwd; hips.position.x = this.L.dims.off.hips[0] + this.shift; if (this.fall) { hips.position.y = this.L.dims.off.hips[1] - this.dead * this.L.dims.off.hips[1] * 0.78; hips.rotation.x += -this.dead * 1.25; }
    if (!this.deferSkin) this.L.update(dt); // (an owner that lays a baked clip on afterwards steps the skin itself)
  }
}

// ---------------------------------------------------------------- baked clips (Blender pipeline, tools/blender/anim)
// Clips are authored in Blender on the exact game rig (dumped by tools/rig-dump.html), baked (IK feet, rigid-body hair
// and coat) and exported as glTF animations: per bone three.js-local quaternions (int16-normalised) + the hips
// translation, 30 fps. All of them ship in one pack (assets/models/anim/pack.b64.json, read through core/binfetch.js).
// loadClips(id) -> { clips: { name: { dur, loop, stride?, events?, tracks } }, meta } | null
// ClipPlayer.eval([[name, time, weight], ...]) blends any number of clips into .q (bone -> Quaternion) and .hips;
// LimboAnim.applyClip(player, w) lays that pose under the procedural residual: bone = slerp(1, clip, w) * procedural.
const CLIPSETS = {};
const ANIM_DIR = new URL('../../../assets/models/anim/', import.meta.url).href;
export function loadClips(id) {
  return (CLIPSETS[id] ??= fetch(ANIM_DIR + id + '.glb').then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => (b ? parseClips(b) : null)).catch(() => null));
}
function parseClips(buf) {
  const dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x46546c67) return null;
  const jl = dv.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), bin = 20 + jl + 8;
  const acc = (i) => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], n = a.count * { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], o = bin + (v.byteOffset || 0) + (a.byteOffset || 0);
    if (a.componentType === 5126) return new Float32Array(buf.slice(o, o + n * 4));
    const q = new Int16Array(buf.slice(o, o + n * 2)), f = new Float32Array(n); for (let k = 0; k < n; k++) f[k] = Math.max(-1, q[k] / 32767); return f; };
  const clips = {};
  for (const A of J.animations) { let dur = 0; const X = A.extras || {}, pk = X.pack; let tracks;
    if (pk) { // packed: one [frame][bone][xyzw] block for the animated bones, one quat per held bone, the hips path
      const n = pk.n, nb = pk.rb.length, R = pk.r != null ? acc(pk.r) : null, Cq = pk.c != null ? acc(pk.c) : null; dur = (n - 1) / (X.fps || 30); tracks = [];
      pk.rb.forEach((bone, j) => { const v = new Float32Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) v[i * 4 + k] = R[(i * nb + j) * 4 + k]; tracks.push({ bone, rot: true, n, v }); });
      pk.cb.forEach((bone, j) => tracks.push({ bone, rot: true, n: 1, v: Cq.slice(j * 4, j * 4 + 4) }));
      if (pk.p != null) tracks.push({ bone: pk.pb, rot: false, n, v: acc(pk.p) });
    } else tracks = A.channels.map((c) => { const sm = A.samplers[c.sampler], t = acc(sm.input); dur = Math.max(dur, t[t.length - 1]); return { bone: J.nodes[c.target.node].name, rot: c.target.path === 'rotation', n: t.length, v: acc(sm.output) }; });
    clips[A.name] = { name: A.name, dur, fps: X.fps || 30, loop: !!X.loop, stride: X.stride || 0, events: X.events || {}, brake: X.brake || null, hold: !!X.hold, tracks }; }
  return { clips, meta: J.asset?.extras || {} };
}
const _q = new THREE.Quaternion(), _p = new THREE.Vector3();
const mirrorBone = (n) => (n !== 'hips' && /[a-z0-9][LR]$/.test(n) ? n.slice(0, -1) + (n.endsWith('L') ? 'R' : 'L') : n);
export class ClipPlayer {
  constructor(set) { this.set = set; this.q = {}; this.hips = new THREE.Vector3(); this.hasHips = false; this.acc = {}; }
  /** layers: [[clipName, timeSec, weight, mirror?], ...] (weights need not sum to 1); loops wrap, one-shots clamp. mirror
   *  plays the clip left <-> right (the rig's rest frames are all identity, so a mirrored rotation is (x, -y, -z, w)). */
  eval(layers) {
    const C = this.set.clips; let wsum = 0; const A = this.acc; for (const k in A) A[k].w = 0; this.hips.set(0, 0, 0); let hw = 0;
    for (const [name, time, w, mir] of layers) { const c = C[name]; if (!c || w <= 1e-4) continue; wsum += w;
      let x = c.loop ? ((time % c.dur) + c.dur) % c.dur : Math.min(Math.max(0, time), c.dur);
      for (const tr of c.tracks) { let i = 0, k = 0; if (tr.n > 1) { const f = x * c.fps; i = Math.min(tr.n - 2, Math.floor(f)); k = Math.min(1, f - i); }
        const v = tr.v;
        if (tr.rot) { const a = i * 4, b = a + (tr.n > 1 ? 4 : 0); _q.set(v[a], v[a + 1], v[a + 2], v[a + 3]); if (k > 0) { let x2 = v[b], y2 = v[b + 1], z2 = v[b + 2], w2 = v[b + 3]; if (_q.x * x2 + _q.y * y2 + _q.z * z2 + _q.w * w2 < 0) { x2 = -x2; y2 = -y2; z2 = -z2; w2 = -w2; } _q.set(_q.x + (x2 - _q.x) * k, _q.y + (y2 - _q.y) * k, _q.z + (z2 - _q.z) * k, _q.w + (w2 - _q.w) * k).normalize(); }
          if (mir) { _q.y = -_q.y; _q.z = -_q.z; } const bn = mir ? (tr.mb ??= mirrorBone(tr.bone)) : tr.bone;
          const e = (A[bn] ||= { x: 0, y: 0, z: 0, w: 0, ref: null, q: new THREE.Quaternion() }); if (!e.w) { e.x = e.y = e.z = 0; e.qw = 0; e.ref = null; }
          if (!e.ref) e.ref = _q.clone(); const sg = _q.dot(e.ref) < 0 ? -w : w; e.x += _q.x * sg; e.y += _q.y * sg; e.z += _q.z * sg; e.qw += _q.w * sg; e.w += w;
        } else { const a = i * 3, b = a + (tr.n > 1 ? 3 : 0); _p.set(v[a] + (v[b] - v[a]) * k, v[a + 1] + (v[b + 1] - v[a + 1]) * k, v[a + 2] + (v[b + 2] - v[a + 2]) * k); if (mir) _p.x = -_p.x; this.hips.addScaledVector(_p, w); hw += w; } } }
    this.q = {}; if (wsum <= 1e-4) { this.hasHips = false; return this; }
    for (const k in A) { const e = A[k]; if (!e.w) continue; const r = wsum - e.w; if (r > 1e-4) { const s = e.ref && e.ref.w < 0 ? -r : r; e.qw += s; } e.q.set(e.x, e.y, e.z, e.qw).normalize(); this.q[k] = e.q; } // a clip without a track holds that bone at rest
    this.hasHips = hw > 1e-4; if (this.hasHips) this.hips.multiplyScalar(1 / hw); return this;
  }
}
LimboAnim.prototype.applyClip = function (player, w, { scale = 1, skip = null } = {}) {
  if (!player || w <= 1e-3) return; const B = this.L.bones;
  for (const j in player.q) { const b = B[j]; if (!b || skip?.has(j)) continue; _q.identity().slerp(player.q[j], Math.min(1, w)); b.quaternion.premultiply(_q); }
  if (player.hasHips) B.hips.position.lerp(_p.copy(player.hips).multiplyScalar(scale), Math.min(1, w));
};
