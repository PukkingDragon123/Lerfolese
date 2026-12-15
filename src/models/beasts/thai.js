// THE BLENDER MODELS: the Act II Himmapan bestiary (assets/models/thai) and the Greek act's remakes (assets/models/greek:
// Sir Isaac himself, the satyr, the kobalos, the harpy and the wolf), modelled, painted and rigged in Blender
// (tools/blender/*.py, see its README) and shipped as one skinned .glb per model (the hosted build reads each folder's
// pack.b64.json through core/binfetch.js). Isaac's glb is read by professor.js (glbData('isaac')) onto the Limbo rig. A glb's skin is re-expressed on the beasts kit's world-aligned
// bones (createGeneric), so acting.js (approach, lunge, strike), ragdoll.js (hit springs, the ragdoll death) and the
// keyed clips below drive it exactly like the Greek beasts. Loading is async: ensureThai(ids) before a battle; a
// creature asked for before its file arrives is an empty shell that fills itself in when it lands.
import { THREE, createGeneric, fallSide, add } from './kit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FILE = { naga: 'thai/naga', yaksha: 'thai/yaksha', yak_rook: 'thai/yak_rook', kinnaree: 'thai/kinnaree', singha: 'thai/singha', gate_singha: 'thai/singha', garuda: 'thai/garuda',
  isaac: 'greek/isaac', satyr: 'greek/satyr', kobalos: 'greek/kobalos', harpy: 'greek/harpy', wolf: 'greek/wolf' };
const GREEK = new Set(['isaac', 'satyr', 'kobalos', 'harpy', 'wolf']); // the Greek remakes replace the old builds only once their file has landed
export const THAI_IDS = Object.keys(FILE).filter((id) => !GREEK.has(id));
const BASE = new URL('../../../assets/models/', import.meta.url).href;
const short = (id) => FILE[id].slice(FILE[id].indexOf('/') + 1);
const DATA = new Map(), PENDING = new Map(); const loader = new GLTFLoader();
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** glb -> { rows (topological, world rest joints), geo (rest space, skin indices remapped to rows), mat, height } */
function convert(gltf) {
  let sk = null; gltf.scene.traverse((o) => { if (o.isSkinnedMesh && !sk) sk = o; }); gltf.scene.updateMatrixWorld(true);
  const bones = sk.skeleton.bones; const depth = (b) => { let d = 0; for (let p = b.parent; p && p.isBone; p = p.parent) d++; return d; };
  const order = bones.map((b, i) => [i, depth(b)]).sort((a, b) => a[1] - b[1] || a[0] - b[0]).map((x) => x[0]); const newIx = new Map(order.map((o, k) => [o, k]));
  const rows = order.map((i) => { const b = bones[i]; const p = b.getWorldPosition(new THREE.Vector3()); return [b.name, b.parent?.isBone ? b.parent.name : null, [p.x, p.y, p.z]]; });
  const geo = sk.geometry.clone(); geo.applyMatrix4(sk.bindMatrix); geo.deleteAttribute('normal');
  const si = geo.attributes.skinIndex; const out = new Uint16Array(si.count * 4); for (let i = 0; i < si.count * 4; i++) out[i] = newIx.get(si.array[i]) ?? 0;
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out, 4));
  const sw = geo.attributes.skinWeight; if (sw.normalized || !(sw.array instanceof Float32Array)) { const f = new Float32Array(sw.count * 4); for (let i = 0; i < sw.count; i++) for (let j = 0; j < 4; j++) f[i * 4 + j] = sw.getComponent(i, j); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(f, 4)); }
  weldNormals(geo); geo.computeBoundingBox(); geo.computeBoundingSphere();
  const src = sk.material; const tex = (t, srgb) => { if (!t) return null; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 2; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t; };
  const mat = new THREE.MeshStandardMaterial({ map: tex(src.map, true), roughnessMap: tex(src.roughnessMap, false), metalnessMap: src.metalnessMap || src.roughnessMap, roughness: 1, metalness: 1, flatShading: true, envMapIntensity: 0.42 });
  if (src.emissiveMap) { mat.emissiveMap = tex(src.emissiveMap, true); mat.emissive = new THREE.Color(1, 1, 1); mat.emissiveIntensity = 1.4; }
  const bb = geo.boundingBox; return { rows, geo, mat, height: bb.max.y - Math.min(0, bb.min.y) };
}
/** smooth normals averaged across UV seams (the ink pass reads them; flat shading ignores them) */
function weldNormals(geo) {
  const pos = geo.attributes.position, n = pos.count; const key = new Map(); const id = new Int32Array(n); const q = (v) => Math.round(v * 2e4);
  for (let i = 0; i < n; i++) { const k = q(pos.getX(i)) + ',' + q(pos.getY(i)) + ',' + q(pos.getZ(i)); let j = key.get(k); if (j === undefined) { j = key.size; key.set(k, j); } id[i] = j; }
  const acc = new Float32Array(key.size * 3); const ix = geo.index ? geo.index.array : null; const tri = ix ? ix.length / 3 : n / 3; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < tri; t++) { const i0 = ix ? ix[t * 3] : t * 3, i1 = ix ? ix[t * 3 + 1] : t * 3 + 1, i2 = ix ? ix[t * 3 + 2] : t * 3 + 2; a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2); c.sub(b); b.sub(a); c.cross(b); for (const i of [i0, i1, i2]) { acc[id[i] * 3] -= c.x; acc[id[i] * 3 + 1] -= c.y; acc[id[i] * 3 + 2] -= c.z; } }
  const N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const j = id[i] * 3; const l = Math.hypot(acc[j], acc[j + 1], acc[j + 2]) || 1; N[i * 3] = acc[j] / l; N[i * 3 + 1] = acc[j + 1] / l; N[i * 3 + 2] = acc[j + 2] / l; }
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
}
function load(file) {
  if (DATA.has(file)) return Promise.resolve(DATA.get(file));
  if (!PENDING.has(file)) PENDING.set(file, loader.loadAsync(BASE + file + '.glb').then((g) => { const d = convert(g); DATA.set(file, d); return d; }).catch((e) => { console.warn('glb model', file, e); PENDING.delete(file); return null; }));
  return PENDING.get(file);
}
export const isThai = (id) => id in FILE && !GREEK.has(id);
/** load (once) the models for these ids (Thai and Greek); resolves when all are ready (other ids are ignored) */
export function ensureThai(ids) { return Promise.all([].concat(ids || []).filter((id) => id in FILE).map((id) => load(FILE[id]))); }
export const thaiReady = (id) => DATA.has(FILE[id]);
/** the converted glb (rest-pose geometry with welded normals, material, height) once loaded: the arena casts its stone statues from it */
export const thaiData = (id) => DATA.get(FILE[id]) || null;
export const glbData = thaiData;
/** a Greek remake whose glb has landed (createCreature then builds it instead of the old procedural model) */
export const glbReady = (id) => GREEK.has(id) && DATA.has(FILE[id]);
export const createGlb = (id, seed = 1) => createGeneric(spec(id), seed);
export { weldNormals };

// ================================================================ the specs: idle life, clips, springs, deaths
const SPECS = {};
const spec = (id) => { const S = SPECS[id] || SPECS[short(id)]; const d = DATA.get(FILE[id]); return { ...S, id, bones: d.rows, height: S.height ?? d.height, scale: S.scale ?? (S.h0 ? S.h0 / d.height : undefined), asset: () => ({ geo: d.geo, mat: d.mat, wound: null }) }; };

// ---- THE NAGA: a five-headed serpent reared out of its own coils. Idle: a slow wave climbs the body, the five heads
// weave out of phase, tongues of air taste the field. Strike: it draws back, coils tighten, then the whole column whips
// forward and the jaws snap; the side heads lunge in after. Death: the column sags, buckles and crashes onto the coil.
const HOODS = ['hoodL1', 'hoodR1', 'hoodL2', 'hoodR2'];
SPECS.naga = {
  impact: 0.42, lungeK: 0.16,
  follow: { neck2: [16, 0.45], head: [14, 0.4], jaw: [22, 0.35], hoodL1: [9, 0.32], hoodR1: [9.5, 0.32], hoodL2: [8, 0.3], hoodR2: [8.5, 0.3], tail5: [7, 0.3], tail6: [6, 0.28] },
  idle(P, t, st) {
    const w = 0.9; for (const [n, k, a] of [['spine1', 0, 0.04], ['spine2', 0.9, 0.05], ['neck1', 1.8, 0.07], ['neck2', 2.6, 0.06]]) add(P, n, Math.sin(t * 1.3 - k) * 0.012, Math.sin(t * w * 0.7 - k) * a * 0.8, Math.sin(t * w - k) * a);
    add(P, 'spine2', Math.sin(t * 1.5) * 0.02); add(P, 'head', 0.04 + Math.sin(t * 0.8) * 0.05, Math.sin(t * 0.55) * 0.18, Math.sin(t * 0.9 + 1) * 0.06);
    HOODS.forEach((n, i) => add(P, n, Math.sin(t * 1.1 + i * 1.7) * 0.07, Math.sin(t * 0.8 + i * 2.3) * 0.14, Math.sin(t * 0.95 + i) * 0.06));
    const flick = Math.pow(Math.max(0, Math.sin(t * 1.9)), 10); add(P, 'jaw', 0.06 + flick * 0.3 + (st.talk > 0 ? Math.abs(Math.sin(t * 15)) * 0.4 : 0));
    for (let i = 1; i <= 6; i++) add(P, 'tail' + i, 0, Math.sin(t * 1.4 - i * 0.6) * 0.02 * i, Math.sin(t * 1.1 - i * 0.5) * 0.015 * i);
  },
  gait(P, g, a) { for (let i = 1; i <= 6; i++) add(P, 'tail' + i, 0, Math.sin(g * 1.2 - i * 0.9) * 0.16 * a, 0); add(P, 'spine1', 0, 0, Math.sin(g * 1.2 + 0.6) * 0.08 * a); add(P, 'neck1', 0, 0, -Math.sin(g * 1.2 + 0.6) * 0.08 * a); },
  clips: {
    attack: [[0, {}],
      [0.28, { _pos: [0, -0.04, -0.16], spine1: [-0.16, 0, 0], spine2: [-0.26, 0, 0], neck1: [-0.32, 0, 0], neck2: [-0.22, 0, 0], head: [-0.3, 0, 0], jaw: [0.55, 0, 0], hoodL1: [-0.35, 0.2, 0.25], hoodR1: [-0.35, -0.2, -0.25], hoodL2: [-0.3, 0.25, 0.35], hoodR2: [-0.3, -0.25, -0.35], tail1: [0, 0.15, 0], tail2: [0, 0.12, 0] }],
      [0.4, { _pos: [0, -0.08, 0.3], spine1: [0.34, 0, 0], spine2: [0.4, 0, 0], neck1: [0.32, 0, 0], neck2: [0.2, 0, 0], head: [0.15, 0, 0], jaw: [1.0, 0, 0], hoodL1: [0.3, 0, 0], hoodR1: [0.3, 0, 0], hoodL2: [0.2, 0, 0.1], hoodR2: [0.2, 0, -0.1] }],
      [0.46, { _pos: [0, -0.1, 0.38], spine1: [0.38, 0, 0], spine2: [0.44, 0, 0], neck1: [0.38, 0, 0], neck2: [0.26, 0, 0], head: [0.25, 0.08, 0.05], jaw: [0.02, 0, 0], hoodL1: [0.5, -0.1, 0], hoodR1: [0.5, 0.1, 0], hoodL2: [0.4, -0.1, 0.1], hoodR2: [0.4, 0.1, -0.1] }],
      [0.75, { _pos: [0, -0.05, 0.2], spine1: [0.18, 0, 0], spine2: [0.2, 0, 0], neck1: [0.15, 0, 0], head: [0.1, -0.1, 0], jaw: [0.2, 0, 0], hoodL1: [0.15, 0, 0], hoodR1: [0.15, 0, 0] }], [1.15, {}]],
    cast: [[0, {}], [0.35, { spine1: [-0.2, 0, 0], spine2: [-0.22, 0, 0], neck1: [-0.25, 0, 0], head: [-0.3, 0, 0], jaw: [0.8, 0, 0], hoodL1: [-0.2, 0.3, 0.5], hoodR1: [-0.2, -0.3, -0.5], hoodL2: [-0.15, 0.4, 0.6], hoodR2: [-0.15, -0.4, -0.6] }],
      [0.95, { spine1: [-0.12, 0, 0], neck1: [-0.2, 0, 0], head: [-0.25, 0, 0], jaw: [0.6, 0, 0], hoodL1: [-0.2, 0.3, 0.45], hoodR1: [-0.2, -0.3, -0.45], hoodL2: [-0.1, 0.35, 0.55], hoodR2: [-0.1, -0.35, -0.55] }], [1.35, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0.02, -0.14], spine1: [-0.12, 0.1, 0.06], spine2: [-0.2, 0.12, 0.1], neck1: [-0.25, 0.2, 0], head: [-0.35, 0.35, 0.2], jaw: [0.6, 0, 0], hoodL1: [-0.3, 0.3, 0.3], hoodR1: [-0.3, -0.1, -0.4], hoodL2: [-0.2, 0.3, 0.4], hoodR2: [-0.25, -0.2, -0.3] }], [0.35, { head: [0.1, -0.15, 0], neck1: [0.05, 0, 0] }], [0.7, {}]],
    die: [[0, {}], [0.18, { spine1: [-0.25, 0, 0], spine2: [-0.3, 0, 0.1], neck1: [-0.35, 0.2, 0], head: [-0.45, 0.4, 0.2], jaw: [1.0, 0, 0], hoodL1: [-0.4, 0.3, 0.5], hoodR1: [-0.4, -0.3, -0.5], hoodL2: [-0.3, 0.4, 0.6], hoodR2: [-0.3, -0.4, -0.6] }],
      [0.55, { spine1: [0.35, 0, 0.35], spine2: [0.45, 0, 0.3], neck1: [0.5, 0.2, 0.2], neck2: [0.4, 0, 0], head: [0.3, 0.3, 0.2], jaw: [0.7, 0, 0], hoodL1: [0.5, 0.2, 0.3], hoodR1: [0.6, -0.2, -0.2], hoodL2: [0.4, 0.3, 0.4], hoodR2: [0.5, -0.3, -0.3] }],
      [0.85, { spine1: [0.55, 0, 0.5], spine2: [0.6, 0, 0.35], neck1: [0.55, 0.25, 0.25], neck2: [0.45, 0, 0], head: [0.2, 0.4, 0.4], jaw: [0.45, 0, 0], hoodL1: [0.7, 0.3, 0.4], hoodR1: [0.8, -0.3, -0.3], hoodL2: [0.6, 0.4, 0.6], hoodR2: [0.7, -0.4, -0.5], tail5: [0, 0.3, 0], tail6: [0, 0.5, 0] }]],
  },
  death: (T, m, ctx) => { const k = ss(0.5, 0.9, T); m.position.y = -k * 0.04 * ctx.spec_h * ctx.sc; m.rotation.z = -k * 0.12; },
};

// ---- THE YAKSHA / YAK PRANG: a temple-gate giant on the Limbo human names, so the acting layer walks him, crouches
// him and swings his club (and stamps his foot: acting.js 'stomp'). His own layer: a slow giant's breath, weight rolling
// from foot to foot, the club arm heavy; the strike twists the whole torso into the blow and the jaw roars open;
// hit: the head snaps back, the free arm flails; death: the knees go, he pitches over like a felled temple door.
const human = (ctx) => { const t = ctx.B.map.thighL; if (t) t.userData.humanGait = true; };
const giant = (big) => ({
  impact: 0.44, lungeK: 0.05, props: human,
  follow: { head: [14, 0.45], jaw: [20, 0.35], handL: [12, 0.4], handR: [11, 0.4], farmR: [12, 0.45] },
  idle(P, t, st) {
    const br = Math.sin(t * 1.1), sway = Math.sin(t * 0.55);
    add(P, 'chest', br * 0.03, sway * 0.04); add(P, 'spine', br * 0.012, 0, sway * 0.025); add(P, 'hips', 0, -sway * 0.03, -sway * 0.03);
    add(P, 'neck', 0.04, Math.sin(t * 0.37) * 0.12); add(P, 'head', -0.04 + Math.sin(t * 0.6) * 0.03, Math.sin(t * 0.37 + 0.6) * 0.14);
    add(P, 'jaw', 0.05 + Math.max(0, br) * 0.05 + (st.talk > 0 ? Math.abs(Math.sin(t * 13)) * 0.35 : 0));
    add(P, 'uarmL', -0.08 + br * 0.03, 0, 0.12 + br * 0.02); add(P, 'farmL', -0.25); add(P, 'uarmR', -0.15, 0, -0.1); add(P, 'farmR', -0.35 + br * 0.02);
    add(P, 'thighL', 0, 0, 0.06 + sway * 0.02); add(P, 'thighR', 0, 0, -0.06 + sway * 0.02); add(P, 'shinL', 0.06); add(P, 'shinR', 0.06); // a wide guardian's stance
  },
  clips: {
    attack: [[0, {}], [0.3, { _pos: [0, -0.04, -0.06], hips: [0, 0.18, 0], spine: [-0.06, 0.18, 0], chest: [-0.12, 0.28, 0], head: [-0.2, -0.2, 0], jaw: [0.6, 0, 0] }],
      [0.44, { _pos: [0, -0.07, 0.12], hips: [0.05, -0.2, 0], spine: [0.14, -0.22, 0], chest: [0.24, -0.36, 0], head: [0.12, 0.25, 0], jaw: [0.35, 0, 0] }],
      [0.8, { _pos: [0, -0.03, 0.06], spine: [0.06, -0.1, 0], chest: [0.1, -0.14, 0], jaw: [0.1, 0, 0] }], [1.25, {}]],
    cast: [[0, {}], [0.35, { chest: [-0.2, 0, 0], spine: [-0.08, 0, 0], head: [-0.35, 0, 0], jaw: [0.75, 0, 0], uarmL: [-0.9, 0, 0.3], farmL: [-0.5, 0, 0], uarmR: [-0.35, 0, -0.2] }],
      [0.95, { chest: [-0.16, 0, 0], head: [-0.3, 0, 0], jaw: [0.65, 0, 0], uarmL: [-0.8, 0, 0.28], farmL: [-0.45, 0, 0], uarmR: [-0.3, 0, -0.18] }], [1.35, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0.0, -0.1], spine: [-0.12, 0.1, 0.05], chest: [-0.2, 0.15, 0.08], neck: [-0.2, 0, 0], head: [-0.35, 0.3, 0.15], jaw: [0.6, 0, 0], uarmL: [-0.7, 0, 0.6], farmL: [-0.6, 0, 0] }], [0.35, { chest: [0.05, 0, 0], head: [0.1, -0.1, 0] }], [0.7, {}]],
    die: [[0, {}], [0.18, { chest: [-0.25, 0.2, 0], head: [-0.5, 0.3, 0.2], jaw: [0.8, 0, 0], uarmL: [-0.9, 0, 0.9], uarmR: [-0.6, 0, -0.7] }],
      [0.5, { hips: [0.1, 0, 0], spine: [0.35, 0, 0.1], chest: [0.3, 0, 0], head: [0.4, 0.3, 0.2], jaw: [0.5, 0, 0], thighL: [-0.7, 0, 0.1], thighR: [-0.5, 0, -0.1], shinL: [1.3, 0, 0], shinR: [1.1, 0, 0], uarmL: [-0.3, 0, 0.5], uarmR: [-0.2, 0, -0.4] }],
      [0.9, { spine: [0.2, 0, 0.15], chest: [0.15, 0.1, 0], head: [0.2, 0.5, 0.3], jaw: [0.45, 0, 0], thighL: [-0.4, 0, 0.2], thighR: [-0.2, 0, -0.2], shinL: [0.6, 0, 0], shinR: [0.4, 0, 0], uarmL: [0.2, 0, 1.0], uarmR: [0.3, 0, -1.2], farmL: [-0.3, 0, 0] }]],
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: big ? 0.2 : 0.18, rot: 1.42, lift: 0.04, slide: 0.06, t0: 0.42, t1: 0.82 }),
});
SPECS.yaksha = giant(false); SPECS.yak_rook = giant(true);

// ---- THE SINGHA: the temple lion on the quadruped names (farm/fore/fpaw, thigh/shin/hock). Idle: a proud, deep
// breath through the mane, the tail's flame flicking, ears turning. Strike: it sinks onto its haunches, springs, and
// rakes with a forepaw as the jaws snap; hit: a flinching snarl; death: it buckles and rolls onto its side.
SPECS.singha = {
  impact: 0.42, lungeK: 0.08,
  follow: { neck2: [22, 0.5], head: [18, 0.42], jaw: [20, 0.32], ear_L: [10, 0.28], ear_R: [10, 0.28], tail1: [8, 0.3], tail2: [7, 0.28], tail3: [6, 0.26], tail4: [5, 0.25] },
  idle(P, t, st) {
    const br = Math.sin(t * 1.6), sw = Math.sin(t * 0.5);
    add(P, 'spine3', br * 0.02); add(P, 'spine2', -br * 0.01, sw * 0.03); add(P, 'neck1', 0.02 + Math.sin(t * 0.6) * 0.04, Math.sin(t * 0.4) * 0.12); add(P, 'head', -0.05, Math.sin(t * 0.4 + 0.6) * 0.14, Math.sin(t * 0.3) * 0.06);
    add(P, 'jaw', 0.06 + Math.max(0, br) * 0.06 + (st.talk > 0 ? Math.abs(Math.sin(t * 14)) * 0.4 : 0));
    for (let i = 1; i <= 4; i++) add(P, 'tail' + i, -0.05, Math.sin(t * 1.7 - i * 0.7) * 0.08 * i, 0);
    add(P, 'ear_L', Math.max(0, Math.sin(t * 0.9) - 0.9) * 3); add(P, 'ear_R', Math.max(0, Math.sin(t * 0.8 + 2) - 0.9) * 3);
  },
  gait(P, g, a) { for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, Math.sin(g + ph) * 0.55 * a); add(P, 'fore_L', -Math.max(0, Math.cos(g)) * 0.6 * a); add(P, 'fore_R', -Math.max(0, -Math.cos(g)) * 0.6 * a); add(P, 'shin_L', Math.max(0, -Math.cos(g)) * 0.4 * a); add(P, 'shin_R', Math.max(0, Math.cos(g)) * 0.4 * a); },
  clips: {
    attack: [[0, {}],
      [0.28, { _pos: [0, -0.1, -0.12], pelvis: [0.12, 0, 0], spine1: [0.05, 0, 0], neck1: [0.15, 0, 0], head: [0.1, 0, 0], jaw: [0.3, 0, 0], farm_L: [0.35, 0, 0], farm_R: [0.35, 0, 0], fore_L: [-0.5, 0, 0], fore_R: [-0.5, 0, 0], thigh_L: [-0.4, 0, 0], thigh_R: [-0.4, 0, 0], shin_L: [0.5, 0, 0], shin_R: [0.5, 0, 0], hock_L: [-0.3, 0, 0], hock_R: [-0.3, 0, 0], tail1: [0.3, 0, 0] }],
      [0.38, { _pos: [0, 0.18, 0.28], pelvis: [-0.1, 0, 0], spine2: [-0.06, 0, 0], neck1: [-0.2, 0, 0], head: [-0.15, 0, 0], jaw: [0.8, 0, 0], farm_R: [-1.5, 0, -0.15], fore_R: [-0.2, 0, 0], farm_L: [-0.8, 0, 0], fore_L: [-0.5, 0, 0], thigh_L: [0.6, 0, 0], thigh_R: [0.6, 0, 0], shin_L: [-0.2, 0, 0], shin_R: [-0.2, 0, 0], tail1: [-0.3, 0, 0] }],
      [0.44, { _pos: [0, 0.06, 0.45], neck1: [0.1, 0, 0], head: [0.15, 0.15, 0.12], jaw: [0.05, 0, 0], farm_R: [-0.4, 0, 0.1], fore_R: [-0.5, 0, 0], farm_L: [-0.5, 0, 0], thigh_L: [0.3, 0, 0], thigh_R: [0.3, 0, 0] }],
      [0.65, { _pos: [0, -0.03, 0.3], neck1: [0.2, 0, 0], head: [0.2, -0.2, -0.2], jaw: [0.2, 0, 0], farm_L: [0.15, 0, 0] }], [0.95, {}]],
    cast: [[0, {}], [0.3, { pelvis: [0.1, 0, 0], spine3: [-0.1, 0, 0], neck1: [-0.45, 0, 0], neck2: [-0.25, 0, 0], head: [-0.4, 0, 0], jaw: [0.9, 0, 0], ear_L: [0.4, 0, 0], ear_R: [0.4, 0, 0], tail1: [-0.3, 0, 0] }], [0.9, { neck1: [-0.4, 0, 0], head: [-0.35, 0, 0], jaw: [0.8, 0, 0] }], [1.3, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0.03, -0.14], spine2: [-0.1, 0.15, 0.08], neck1: [-0.2, 0.3, 0], head: [-0.3, 0.4, 0.2], jaw: [0.6, 0, 0], ear_L: [0.5, 0, 0], ear_R: [0.5, 0, 0], tail1: [0.4, 0, 0], thigh_L: [-0.25, 0, 0], thigh_R: [-0.25, 0, 0] }], [0.32, { head: [0.1, -0.1, 0] }], [0.65, {}]],
    die: [[0, {}], [0.15, { neck1: [-0.35, 0.3, 0], head: [-0.4, 0.4, 0.2], jaw: [0.7, 0, 0], thigh_L: [-0.2, 0, 0] }], [0.45, { farm_L: [0.5, 0, 0.2], farm_R: [0.5, 0, -0.2], thigh_L: [-0.6, 0, 0.3], thigh_R: [-0.6, 0, -0.3], neck1: [0.2, 0, 0], head: [0.3, 0, 0], jaw: [0.4, 0, 0] }],
      [0.8, { farm_L: [-0.3, 0, 0.3], farm_R: [0.3, 0, -0.3], fore_L: [-0.4, 0, 0], thigh_L: [-0.3, 0, 0.3], thigh_R: [0.3, 0, -0.3], neck1: [-0.2, 0.4, 0], head: [0.1, 0.3, 0.3], jaw: [0.45, 0, 0], tail1: [0.4, 0, 0], tail2: [0.3, 0, 0] }]],
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.12, rot: 1.38, lift: 0.08, slide: 0.05, t0: 0.3, t1: 0.62 }),
};

// ---- THE KINNAREE and THE GARUDA: winged figures on the Limbo human names (the acting layer walks them on their bird
// legs) plus wing1/wing2 L|R. Wing bones are world-aligned: +z on the left wing (and -z on the right) lifts it, +y on the
// left (-y on the right) sweeps it back. wings(P, lift, sweep, tip) poses both symmetrically.
const wings = (P, lift, sweep = 0, tip = 0, fold = 0) => { add(P, 'wing1L', 0, sweep, lift); add(P, 'wing1R', 0, -sweep, -lift); add(P, 'wing2L', fold, sweep * 0.4, tip); add(P, 'wing2R', fold, -sweep * 0.4, -tip); };
const W = (lift, sweep = 0, tip = 0, fold = 0) => ({ wing1L: [0, sweep, lift], wing1R: [0, -sweep, -lift], wing2L: [fold, sweep * 0.4, tip], wing2R: [fold, -sweep * 0.4, -tip] });
// the kinnaree dances: the arms held in the court dance's curve (forearms raised, the hands bent back), the hips
// swaying, the wings breathing open and shut; her strike is a pirouetting talon kick under a down-beat of the wings, her
// cast a great forward gust; hit: the wings flare; death: they crumple as she folds onto her side.
SPECS.kinnaree = {
  impact: 0.44, lungeK: 0.06, props: human,
  follow: { head: [12, 0.4], handL: [10, 0.35], handR: [10, 0.35], wing2L: [7, 0.3], wing2R: [7, 0.3], tail1: [7, 0.3], tail2: [6, 0.28] },
  idle(P, t, st) {
    const br = Math.sin(t * 1.2), sw = Math.sin(t * 0.7), beat = Math.sin(t * 0.9);
    add(P, 'hips', 0, sw * 0.08, sw * 0.04); add(P, 'spine', 0, -sw * 0.05, -sw * 0.05); add(P, 'chest', br * 0.02, -sw * 0.04, -sw * 0.03);
    add(P, 'neck', 0, sw * 0.08, sw * 0.08); add(P, 'head', -0.03, Math.sin(t * 0.5) * 0.12, sw * 0.1 + 0.05);
    add(P, 'jaw', st.talk > 0 ? Math.abs(Math.sin(t * 14)) * 0.2 : 0);
    // the dance: one hand raised palm-out, the other low and curled, trading slowly
    const a = 0.5 + 0.5 * Math.sin(t * 0.45);
    add(P, 'uarmL', -0.35 - 0.3 * a, 0, 0.35 + 0.2 * a); add(P, 'farmL', -0.9 - 0.6 * a, 0, 0); add(P, 'handL', 0.7, 0, 0);
    add(P, 'uarmR', -0.35 - 0.3 * (1 - a), 0, -0.35 - 0.2 * (1 - a)); add(P, 'farmR', -0.9 - 0.6 * (1 - a), 0, 0); add(P, 'handR', 0.7, 0, 0);
    wings(P, 0.05 + beat * 0.08, -0.05 + beat * 0.04, beat * 0.1, 0);
    add(P, 'tail1', 0.05 + Math.sin(t * 1.3) * 0.05, Math.sin(t * 0.7) * 0.06); add(P, 'tail2', Math.sin(t * 1.3 - 0.6) * 0.06, Math.sin(t * 0.7 - 0.5) * 0.08);
  },
  gait(P, g, a) { wings(P, (0.15 + Math.sin(g * 2) * 0.08) * a, 0.1 * a, Math.sin(g * 2 - 0.5) * 0.08 * a); },
  clips: {
    attack: [[0, {}],
      [0.3, { _pos: [0, -0.06, -0.08], hips: [0.08, 0.5, 0], chest: [-0.1, 0.3, 0], ...W(0.55, 0.45, 0.3), thighR: [0.3, 0, 0], shinR: [0.9, 0, 0], uarmL: [-0.8, 0, 0.8], uarmR: [0.3, 0, -0.6] }],
      [0.44, { _pos: [0, 0.16, 0.18], hips: [-0.1, -0.9, 0], chest: [0.15, -0.4, 0], head: [0.1, 0.5, 0], ...W(-0.35, -0.6, -0.4), thighR: [-1.3, 0, -0.1], shinR: [0.2, 0, 0], footR: [0.5, 0, 0], thighL: [0.2, 0, 0], shinL: [0.4, 0, 0], uarmL: [-0.4, 0, 1.1], uarmR: [-0.4, 0, -1.1] }],
      [0.7, { _pos: [0, 0.02, 0.08], hips: [0, -0.3, 0], ...W(-0.1, -0.2, -0.1), thighR: [-0.4, 0, 0], uarmL: [-0.3, 0, 0.6], uarmR: [-0.3, 0, -0.6] }], [1.1, {}]],
    cast: [[0, {}],
      [0.35, { _pos: [0, 0.06, -0.06], chest: [-0.15, 0, 0], head: [-0.2, 0, 0], ...W(0.75, 0.6, 0.45), uarmL: [-1.2, 0, 0.9], uarmR: [-1.2, 0, -0.9], farmL: [-0.4, 0, 0], farmR: [-0.4, 0, 0], tail1: [-0.3, 0, 0] }],
      [0.55, { _pos: [0, 0.1, 0.06], chest: [0.15, 0, 0], head: [0.1, 0, 0], ...W(-0.25, -0.9, -0.5), uarmL: [-1.4, 0, 0.3], uarmR: [-1.4, 0, -0.3], farmL: [-0.2, 0, 0], farmR: [-0.2, 0, 0], tail1: [0.3, 0, 0] }],
      [0.95, { chest: [0.05, 0, 0], ...W(0.1, -0.3, -0.1), uarmL: [-0.8, 0, 0.5], uarmR: [-0.8, 0, -0.5] }], [1.35, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0.02, -0.12], spine: [-0.12, 0.1, 0.06], chest: [-0.2, 0.12, 0.08], head: [-0.35, 0.3, 0.2], ...W(0.6, 0.3, 0.5), uarmL: [-0.6, 0, 0.9], uarmR: [-0.4, 0, -0.8], tail1: [-0.4, 0, 0] }], [0.35, { head: [0.1, -0.1, 0], ...W(0.1) }], [0.7, {}]],
    die: [[0, {}], [0.16, { chest: [-0.25, 0.2, 0], head: [-0.5, 0.3, 0.2], ...W(0.7, 0.4, 0.6), uarmL: [-1.0, 0, 1.0], uarmR: [-0.6, 0, -0.9] }],
      [0.5, { spine: [0.3, 0, 0.1], chest: [0.25, 0, 0], head: [0.4, 0.3, 0.2], ...W(-0.2, 0.2, -0.3, 0.3), thighL: [-0.8, 0, 0.1], thighR: [-0.6, 0, -0.1], shinL: [1.4, 0, 0], shinR: [1.2, 0, 0] }],
      [0.9, { spine: [0.15, 0, 0.15], head: [0.2, 0.5, 0.3], ...W(-0.55, 0.35, -0.5, 0.5), thighL: [-0.5, 0, 0.2], shinL: [0.8, 0, 0], shinR: [0.5, 0, 0], uarmL: [0.2, 0, 1.0], uarmR: [0.3, 0, -1.1], tail1: [0.4, 0, 0] }]],
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.16, rot: 1.36, lift: 0.05, slide: 0.06, t0: 0.4, t1: 0.78 }),
};
// the garuda: a raptor's stillness broken by quick head-jerks, the vast wings mantled half-open and breathing, talon
// hands flexing. Strike: the wings heave up and back, he springs, and dives in under a down-beat, hands seizing and
// the beak snapping; cast (the gust / the soar): one enormous beat that lifts him off his feet; death: the wings
// tent, he pitches over and they crash down over him.
SPECS.garuda = {
  impact: 0.46, lungeK: 0.08, props: human,
  follow: { head: [20, 0.5], jaw: [22, 0.35], handL: [12, 0.4], handR: [12, 0.4], wing2L: [6, 0.3], wing2R: [6, 0.3], tail1: [6, 0.28] },
  idle(P, t, st) {
    const br = Math.sin(t * 1.0), beat = Math.sin(t * 0.75);
    add(P, 'chest', br * 0.03); add(P, 'spine', 0.04 + br * 0.01); add(P, 'hips', 0.04);
    const jerk = (k) => { const s = Math.floor(t * 0.7 + k); return Math.sin(s * 12.9898 + k) * 0.5; }; // a raptor's snapped glances
    add(P, 'neck', 0.06, jerk(0) * 0.25); add(P, 'head', -0.06 + jerk(3) * 0.08, jerk(1) * 0.3, jerk(2) * 0.12);
    add(P, 'jaw', Math.pow(Math.max(0, Math.sin(t * 0.6 + 1)), 16) * 0.5 + (st.talk > 0 ? Math.abs(Math.sin(t * 13)) * 0.35 : 0));
    add(P, 'uarmL', -0.2, 0, 0.25 + br * 0.03); add(P, 'farmL', -0.7); add(P, 'handL', 0.3 + Math.max(0, Math.sin(t * 1.3)) * 0.3);
    add(P, 'uarmR', -0.2, 0, -0.25 - br * 0.03); add(P, 'farmR', -0.7); add(P, 'handR', 0.3 + Math.max(0, Math.sin(t * 1.1 + 2)) * 0.3);
    add(P, 'thighL', -0.1, 0, 0.05); add(P, 'thighR', -0.1, 0, -0.05); add(P, 'shinL', 0.2); add(P, 'shinR', 0.2); add(P, 'footL', -0.1); add(P, 'footR', -0.1); // a crouched, springy stance
    wings(P, 0.04 + beat * 0.1, -0.08 + beat * 0.05, beat * 0.14, 0);
    add(P, 'tail1', 0.05 + Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.6) * 0.08);
  },
  gait(P, g, a) { wings(P, (0.2 + Math.sin(g * 2) * 0.12) * a, 0.15 * a, Math.sin(g * 2 - 0.5) * 0.12 * a); },
  clips: {
    attack: [[0, {}],
      [0.3, { _pos: [0, -0.1, -0.1], hips: [0.15, 0, 0], spine: [-0.1, 0, 0], chest: [-0.2, 0, 0], head: [-0.25, 0, 0], jaw: [0.6, 0, 0], ...W(0.7, 0.55, 0.5), uarmL: [0.5, 0, 0.6], uarmR: [0.5, 0, -0.6], farmL: [-0.5, 0, 0], farmR: [-0.5, 0, 0], thighL: [-0.5, 0, 0], thighR: [-0.5, 0, 0], shinL: [0.9, 0, 0], shinR: [0.9, 0, 0], footL: [-0.4, 0, 0], footR: [-0.4, 0, 0] }],
      [0.4, { _pos: [0, 0.35, 0.2], hips: [-0.1, 0, 0], spine: [0.15, 0, 0], chest: [0.25, 0, 0], head: [0.1, 0, 0], jaw: [0.9, 0, 0], ...W(0.2, -0.3, 0.1), uarmL: [-1.5, 0, 0.35], uarmR: [-1.5, 0, -0.35], farmL: [-0.2, 0, 0], farmR: [-0.2, 0, 0], handL: [-0.4, 0, 0], handR: [-0.4, 0, 0], thighL: [-0.9, 0, 0], thighR: [-0.9, 0, 0], shinL: [1.1, 0, 0], shinR: [1.1, 0, 0] }],
      [0.48, { _pos: [0, 0.05, 0.42], spine: [0.25, 0, 0], chest: [0.3, 0, 0], head: [0.3, 0.1, 0], jaw: [0.0, 0, 0], ...W(-0.4, -0.7, -0.45), uarmL: [-1.2, 0, 0.1], uarmR: [-1.2, 0, -0.1], farmL: [-0.9, 0, 0], farmR: [-0.9, 0, 0], handL: [0.9, 0, 0], handR: [0.9, 0, 0], thighL: [-0.3, 0, 0], thighR: [-0.6, 0, 0], shinL: [0.5, 0, 0], shinR: [0.6, 0, 0] }],
      [0.8, { _pos: [0, -0.03, 0.2], chest: [0.1, 0, 0], head: [0.05, -0.2, 0], jaw: [0.3, 0, 0], ...W(-0.1, -0.2, -0.1), uarmL: [-0.5, 0, 0.3], uarmR: [-0.5, 0, -0.3], farmL: [-0.8, 0, 0], farmR: [-0.8, 0, 0] }], [1.2, {}]],
    cast: [[0, {}],
      [0.35, { _pos: [0, -0.08, 0], chest: [-0.2, 0, 0], head: [-0.35, 0, 0], jaw: [0.8, 0, 0], ...W(0.85, 0.5, 0.55), uarmL: [-0.4, 0, 0.9], uarmR: [-0.4, 0, -0.9], thighL: [-0.4, 0, 0], thighR: [-0.4, 0, 0], shinL: [0.8, 0, 0], shinR: [0.8, 0, 0] }],
      [0.55, { _pos: [0, 0.4, 0.05], chest: [0.1, 0, 0], head: [-0.1, 0, 0], jaw: [0.5, 0, 0], ...W(-0.45, -0.8, -0.55), uarmL: [-0.6, 0, 0.5], uarmR: [-0.6, 0, -0.5], thighL: [-0.3, 0, 0], thighR: [-0.2, 0, 0], shinL: [0.6, 0, 0], shinR: [0.5, 0, 0], footL: [0.6, 0, 0], footR: [0.6, 0, 0] }],
      [0.85, { _pos: [0, 0.18, 0], ...W(0.3, 0.1, 0.25), jaw: [0.3, 0, 0] }], [1.3, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0.02, -0.14], spine: [-0.14, 0.1, 0.06], chest: [-0.22, 0.15, 0.08], neck: [-0.2, 0, 0], head: [-0.4, 0.35, 0.2], jaw: [0.8, 0, 0], ...W(0.65, 0.35, 0.5), uarmL: [-0.7, 0, 0.8], uarmR: [-0.5, 0, -0.7] }], [0.35, { head: [0.1, -0.15, 0], ...W(0.15) }], [0.7, {}]],
    die: [[0, {}], [0.16, { chest: [-0.3, 0.2, 0], head: [-0.55, 0.3, 0.2], jaw: [1.0, 0, 0], ...W(0.8, 0.4, 0.6), uarmL: [-1.0, 0, 1.0], uarmR: [-0.7, 0, -0.9] }],
      [0.5, { hips: [0.1, 0, 0], spine: [0.35, 0, 0.1], chest: [0.3, 0, 0], head: [0.45, 0.3, 0.2], jaw: [0.6, 0, 0], ...W(0.1, 0.3, -0.2, 0.2), thighL: [-0.8, 0, 0.1], thighR: [-0.6, 0, -0.1], shinL: [1.4, 0, 0], shinR: [1.2, 0, 0] }],
      [0.9, { spine: [0.2, 0, 0.15], chest: [0.15, 0.1, 0], head: [0.2, 0.5, 0.3], jaw: [0.5, 0, 0], ...W(-0.6, 0.4, -0.55, 0.5), thighL: [-0.4, 0, 0.2], shinL: [0.6, 0, 0], shinR: [0.4, 0, 0], uarmL: [0.2, 0, 1.0], uarmR: [0.3, 0, -1.2], tail1: [0.4, 0, 0] }]],
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.18, rot: 1.4, lift: 0.05, slide: 0.07, t0: 0.42, t1: 0.8 }),
};

// ================================================================ the Greek act's regulars (assets/models/greek)
// Their glb is modelled at true size; h0 keeps the height the old builds promised (the battle scales by def.scale on
// top), so hp plates, reach and camera framing stay put. Face life shared by the humanoids: blinks (the lid shells on
// 'lids', +x shuts them), small saccades of the eye bones, the jaw flapping while they talk.
const face = (P, t, st, open = 0) => {
  const ph = (t * 0.29 + 0.17) % 1, bl = ph < 0.05 ? Math.sin((ph / 0.05) * Math.PI) : 0; const sh = Math.floor(t * 0.8);
  add(P, 'lids', bl * 0.66 + (st.dead ? 0.66 : 0)); const ex = Math.sin(sh * 12.9898) * 0.12, ey = Math.sin(sh * 4.1414) * 0.06; add(P, 'eyeL', ey, ex); add(P, 'eyeR', ey, ex);
  add(P, 'jaw', open + (st.talk > 0 ? Math.abs(Math.sin(t * 14)) * 0.22 : 0));
};
const jerk = (t, k, f = 0.7) => Math.sin(Math.floor(t * f + k) * 12.9898 + k) * 0.5; // a snapped, held glance (birds, goblins)
// ---- THE SATYR: Dionysus' drunk, heavy and pot-bellied on goat legs. Idle: a drunk's sway that never quite settles,
// the head lolling, a hiccup that jolts the chest, the wineskin hand drifting up to drink; the tail flicks. Strike: he
// rocks back, lowers the horns and butts forward with the whole belly behind it, then a kick for the stagger; cast:
// a long pull from the wineskin; death: the knees go and he topples like a dropped amphora.
SPECS.satyr = {
  h0: 2.0, impact: 0.44, lungeK: 0.1, props: human,
  follow: { head: [10, 0.35], jaw: [18, 0.3], tail1: [7, 0.25], handL: [9, 0.35], handR: [10, 0.35] },
  idle(P, t, st) {
    const sw = Math.sin(t * 0.7) + 0.4 * Math.sin(t * 1.9 + 1), br = Math.sin(t * 1.3); const hic = Math.pow(Math.max(0, Math.sin(t * 0.43 + 2)), 40);
    add(P, 'hips', 0, sw * 0.05, sw * 0.06); add(P, 'spine', br * 0.02 - 0.03, -sw * 0.03, -sw * 0.05); add(P, 'chest', br * 0.03 - hic * 0.25, 0, -sw * 0.03);
    add(P, 'neck', 0.06 + hic * 0.2, Math.sin(t * 0.37) * 0.12, sw * 0.06); add(P, 'head', 0.04 + Math.sin(t * 0.5) * 0.06 + hic * 0.15, Math.sin(t * 0.31 + 1) * 0.18, sw * 0.12);
    const sip = Math.max(0, Math.sin(t * 0.21 - 1)) ** 6; // now and then the wineskin comes up for a pull
    add(P, 'uarmL', -0.25 - sip * 0.9, 0, 0.18 + sip * 0.15); add(P, 'farmL', -0.55 - sip * 1.0); add(P, 'head', -sip * 0.35);
    add(P, 'uarmR', -0.15 + br * 0.03, 0, -0.16); add(P, 'farmR', -0.6 + br * 0.04); add(P, 'handR', 0.2);
    add(P, 'thighL', -0.04, 0, 0.06 + sw * 0.02); add(P, 'thighR', -0.04, 0, -0.06 + sw * 0.02); add(P, 'shinL', 0.08); add(P, 'shinR', 0.08);
    add(P, 'tail1', 0.2 + Math.sin(t * 2.3) * 0.15, Math.sin(t * 3.1) * 0.35); face(P, t, st, 0.04 + sip * 0.15 + hic * 0.2);
  },
  clips: {
    attack: [[0, {}],
      [0.3, { _pos: [0, -0.03, -0.12], hips: [-0.1, 0.1, 0], spine: [-0.2, 0, 0], chest: [-0.18, 0.1, 0], neck: [0.2, 0, 0], head: [0.45, 0, 0], jaw: [0.3, 0, 0], uarmL: [0.4, 0, 0.5], uarmR: [0.3, 0, -0.6], farmL: [-0.8, 0, 0], thighL: [-0.3, 0, 0], shinL: [0.5, 0, 0] }],
      [0.44, { _pos: [0, -0.06, 0.3], hips: [0.15, 0, 0], spine: [0.35, 0, 0], chest: [0.3, 0, 0], neck: [0.3, 0, 0], head: [0.5, 0, 0], jaw: [0.1, 0, 0], uarmL: [0.7, 0, 0.6], uarmR: [0.6, 0, -0.6], thighL: [-0.6, 0, 0], shinL: [0.2, 0, 0], thighR: [0.3, 0, 0] }],
      [0.62, { _pos: [0, -0.02, 0.24], spine: [0.15, 0, 0], chest: [0.1, -0.2, 0], head: [0.1, 0.2, 0], thighR: [-1.1, 0, 0], shinR: [0.1, 0, 0], footR: [0.4, 0, 0], uarmL: [0.2, 0, 0.8], uarmR: [-0.2, 0, -0.9] }],
      [0.85, { _pos: [0, 0, 0.1], spine: [0.05, 0, 0.1], head: [-0.1, -0.2, 0.1], thighR: [-0.2, 0, 0], uarmL: [0, 0, 0.4] }], [1.25, {}]],
    cast: [[0, {}], [0.35, { chest: [-0.15, 0, 0], neck: [-0.25, 0, 0], head: [-0.45, 0, 0], jaw: [0.35, 0, 0], uarmL: [-1.5, 0, 0.35], farmL: [-1.3, 0, 0], handL: [-0.4, 0, 0], uarmR: [-0.3, 0, -0.5] }],
      [0.95, { spine: [-0.08, 0, 0.05], chest: [-0.2, 0, 0], neck: [-0.3, 0, 0], head: [-0.55, 0, 0], jaw: [0.3, 0, 0], uarmL: [-1.7, 0, 0.3], farmL: [-1.4, 0, 0], handL: [-0.6, 0, 0], uarmR: [-0.2, 0, -0.7] }], [1.35, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0, -0.12], spine: [-0.16, 0.12, 0.08], chest: [-0.2, 0.15, 0.08], neck: [-0.2, 0, 0], head: [-0.4, 0.3, 0.2], jaw: [0.5, 0, 0], uarmL: [-0.5, 0, 0.8], uarmR: [-0.4, 0, -0.9], tail1: [-0.4, 0, 0] }], [0.35, { chest: [0.06, 0, 0], head: [0.15, -0.1, 0] }], [0.7, {}]],
    die: [[0, {}], [0.16, { chest: [-0.25, 0.2, 0], head: [-0.5, 0.3, 0.2], jaw: [0.7, 0, 0], uarmL: [-0.9, 0, 0.9], uarmR: [-0.6, 0, -0.8], tail1: [-0.5, 0, 0] }],
      [0.5, { hips: [0.1, 0, 0], spine: [0.35, 0, 0.1], chest: [0.3, 0, 0], head: [0.4, 0.3, 0.2], jaw: [0.5, 0, 0], thighL: [-0.8, 0, 0.1], thighR: [-0.6, 0, -0.1], shinL: [1.3, 0, 0], shinR: [1.1, 0, 0], uarmL: [-0.3, 0, 0.5], uarmR: [-0.2, 0, -0.4] }],
      [0.9, { spine: [0.2, 0, 0.15], chest: [0.15, 0.1, 0], head: [0.2, 0.5, 0.3], jaw: [0.45, 0, 0], thighL: [-0.4, 0, 0.2], thighR: [-0.2, 0, -0.2], shinL: [0.6, 0, 0], shinR: [0.4, 0, 0], uarmL: [0.2, 0, 1.0], uarmR: [0.3, 0, -1.2], tail1: [0.3, 0.4, 0] }]],
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.18, rot: 1.42, lift: 0.04, slide: 0.06, t0: 0.42, t1: 0.82 }),
};
// ---- THE KOBALOS: a goblin thief, crouched low and never still: quick snapped glances, the shiv hand twitching, the
// weight bouncing on the balls of his big feet. Strike: he coils, darts in under the guard and jabs the shiv twice;
// cast: a snatch (the long left arm whips out and stuffs the prize over his shoulder into the sack); death: a squeal,
// the legs kick out and he flops on his back with the sack spilling.
SPECS.kobalos = {
  h0: 1.5, impact: 0.36, lungeK: 0.14, props: human,
  follow: { head: [16, 0.4], jaw: [20, 0.3], handL: [14, 0.35], handR: [14, 0.35] },
  idle(P, t, st) {
    const bo = Math.abs(Math.sin(t * 3.1)), br = Math.sin(t * 2.2);
    P._pos = [0, -0.03 - bo * 0.012, 0];
    add(P, 'hips', 0.12, Math.sin(t * 0.9) * 0.08); add(P, 'spine', 0.18 + br * 0.02); add(P, 'chest', 0.1 + br * 0.03, -Math.sin(t * 0.9) * 0.06);
    add(P, 'neck', -0.18 + jerk(t, 0, 1.3) * 0.1, jerk(t, 1, 1.3) * 0.5); add(P, 'head', -0.12 + jerk(t, 3, 1.1) * 0.12, jerk(t, 2, 1.1) * 0.4, jerk(t, 5, 0.9) * 0.2);
    add(P, 'uarmL', -0.35, 0, 0.3); add(P, 'farmL', -0.7 + br * 0.08); add(P, 'handL', 0.3 + Math.max(0, Math.sin(t * 2.7)) * 0.3);
    add(P, 'uarmR', -0.55, 0, -0.25); add(P, 'farmR', -1.1 + Math.pow(Math.max(0, Math.sin(t * 1.7)), 8) * 0.4); add(P, 'handR', -0.2);
    add(P, 'thighL', -0.4 - bo * 0.05, 0, 0.12); add(P, 'thighR', -0.4 - bo * 0.05, 0, -0.12); add(P, 'shinL', 0.7 + bo * 0.08); add(P, 'shinR', 0.7 + bo * 0.08); add(P, 'footL', -0.3); add(P, 'footR', -0.3);
    face(P, t, st, 0.08 + Math.max(0, Math.sin(t * 0.7)) * 0.1);
  },
  clips: {
    attack: [[0, {}],
      [0.22, { _pos: [0, -0.07, -0.1], spine: [0.3, 0.3, 0], chest: [0.15, 0.3, 0], head: [-0.3, -0.3, 0], uarmR: [0.8, 0, -0.5], farmR: [-1.6, 0, 0], uarmL: [-0.9, 0, 0.4], thighL: [-0.4, 0, 0], thighR: [-0.4, 0, 0], shinL: [0.6, 0, 0], shinR: [0.6, 0, 0], footL: [-0.3, 0, 0], footR: [-0.3, 0, 0] }],
      [0.36, { _pos: [0, -0.02, 0.42], spine: [0.4, -0.3, 0], chest: [0.2, -0.4, 0], head: [-0.2, 0.3, 0], jaw: [0.35, 0, 0], uarmR: [-1.5, 0, -0.1], farmR: [-0.1, 0, 0], handR: [-0.2, 0, 0], uarmL: [0.6, 0, 0.6], thighR: [-0.9, 0, 0], shinR: [0.4, 0, 0], thighL: [0.4, 0, 0], shinL: [0.3, 0, 0] }],
      [0.48, { _pos: [0, -0.02, 0.38], spine: [0.3, 0, 0], uarmR: [-0.6, 0, -0.3], farmR: [-1.4, 0, 0] }],
      [0.58, { _pos: [0, -0.03, 0.44], spine: [0.4, -0.2, 0], jaw: [0.4, 0, 0], uarmR: [-1.45, 0, -0.15], farmR: [-0.15, 0, 0] }],
      [0.8, { _pos: [0, 0.04, 0.12], spine: [0.1, 0.1, 0], head: [-0.2, 0.3, 0.2], jaw: [0.3, 0, 0], uarmR: [-0.6, 0, -0.4], farmR: [-1.0, 0, 0], thighL: [-0.6, 0, 0], shinL: [1.0, 0, 0] }], [1.0, {}]],
    cast: [[0, {}], [0.3, { _pos: [0, -0.02, 0.18], spine: [0.35, -0.3, 0], chest: [0.2, -0.3, 0], uarmL: [-1.6, 0, 0.1], farmL: [-0.1, 0, 0], handL: [0.6, 0, 0], head: [-0.2, 0.3, 0] }],
      [0.55, { _pos: [0, 0, 0.05], spine: [0.1, 0.3, 0], chest: [0, 0.4, 0], uarmL: [-2.6, 0, -0.4], farmL: [-1.6, 0, 0], handL: [0.4, 0, 0], head: [-0.1, -0.4, 0], jaw: [0.4, 0, 0] }],
      [0.9, { uarmL: [-0.5, 0, 0.3], farmL: [-0.8, 0, 0], jaw: [0.3, 0, 0] }], [1.2, {}]],
    hurt: [[0, {}], [0.08, { _pos: [0, 0.02, -0.16], spine: [-0.25, 0.2, 0.1], chest: [-0.2, 0.2, 0.1], head: [-0.5, 0.4, 0.3], jaw: [0.6, 0, 0], uarmL: [-0.9, 0, 1.0], uarmR: [-0.6, 0, -1.0], thighL: [-0.5, 0, 0], shinL: [0.9, 0, 0] }], [0.3, { head: [0.15, -0.15, 0] }], [0.6, {}]],
    die: [[0, {}], [0.12, { _pos: [0, 0.08, -0.05], chest: [-0.35, 0.2, 0], head: [-0.6, 0.4, 0.2], jaw: [0.8, 0, 0], uarmL: [-1.4, 0, 1.0], uarmR: [-1.2, 0, -1.0] }],
      [0.45, { hips: [-0.3, 0, 0], spine: [-0.3, 0, 0.1], head: [-0.2, 0.3, 0.2], jaw: [0.6, 0, 0], thighL: [-1.2, 0, 0.3], thighR: [-0.9, 0, -0.2], shinL: [0.4, 0, 0], shinR: [0.8, 0, 0], uarmL: [-0.6, 0, 1.3], uarmR: [-0.4, 0, -1.2] }],
      [0.85, { hips: [-0.1, 0, 0], spine: [-0.15, 0, 0.1], head: [0.2, 0.6, 0.3], jaw: [0.5, 0, 0], thighL: [-0.5, 0, 0.3], thighR: [-0.3, 0, -0.2], shinL: [0.5, 0, 0], shinR: [0.6, 0, 0], uarmL: [0.2, 0, 1.4], uarmR: [0.2, 0, -1.3] }]],
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.1, rot: 1.4, lift: 0.06, slide: 0.08, t0: 0.32, t1: 0.66, pitch: -0.3 }),
};
// ---- THE HARPY: her arms are her wings (uarm/farm/hand), spread on the world X axis: +z on the left wing (-z on the
// right) lifts it, +y on the left (-y on the right) sweeps it back. She hangs in the air on heavy beats: a fast
// down-stroke that heaves her body up, a slower up-stroke with the hands folding; the talons dangle and flex, the hair
// trails. Strike: she climbs with the wings high and the legs drawn up, then drops talons-first and rakes them back;
// cast (the shriek, the gust): one enormous beat forward with the jaw wide; death: the wings crumple and she falls.
const beat = (P, lift, sweep = 0, fold = 0, twist = 0) => {
  add(P, 'uarmL', twist, sweep, lift); add(P, 'uarmR', twist, -sweep, -lift); add(P, 'farmL', 0, sweep * 0.5 + fold, lift * 0.35); add(P, 'farmR', 0, -sweep * 0.5 - fold, -lift * 0.35);
  add(P, 'handL', 0, fold * 1.2, lift * 0.25 - fold * 0.2); add(P, 'handR', 0, -fold * 1.2, -lift * 0.25 + fold * 0.2);
};
const WB = (lift, sweep = 0, fold = 0, twist = 0) => ({ uarmL: [twist, sweep, lift], uarmR: [twist, -sweep, -lift], farmL: [0, sweep * 0.5 + fold, lift * 0.35], farmR: [0, -sweep * 0.5 - fold, -lift * 0.35], handL: [0, fold * 1.2, lift * 0.25 - fold * 0.2], handR: [0, -fold * 1.2, -lift * 0.25 + fold * 0.2] });
const flapPh = (t) => t * 5.2;
SPECS.harpy = {
  h0: 1.7, impact: 0.46, lungeK: 0.12,
  follow: { head: [12, 0.4], hair: [6, 0.25], tail1: [7, 0.28], shinL: [8, 0.3], shinR: [8.5, 0.3], footL: [10, 0.3], footR: [10, 0.3], handL: [11, 0.35], handR: [11, 0.35] },
  hover: (t, st) => { const up = 0.5 + Math.sin(flapPh(t) + 1.2) * 0.06; if (!st.dead) return up; const f = Math.min(1, st.deadT / 0.4); return up * (1 - f * f); },
  idle(P, t, st) {
    const ph = flapPh(t), s = Math.sin(ph), down = Math.max(0, Math.cos(ph)); // the up-stroke is slow and folded, the down-stroke fast and open
    if (!st.dead) beat(P, -0.05 + s * 0.42, -0.06 + down * 0.1, Math.max(0, -Math.cos(ph)) * 0.35, s * 0.12);
    add(P, 'spine', 0.08 + s * 0.03); add(P, 'chest', 0.06 - s * 0.05); add(P, 'hips', -0.1 + s * 0.04);
    add(P, 'neck', 0.1 + jerk(t, 0) * 0.12, jerk(t, 1) * 0.4); add(P, 'head', -0.18 + jerk(t, 3) * 0.1, jerk(t, 2) * 0.35, jerk(t, 4) * 0.15);
    add(P, 'thighL', -0.35 + s * 0.06, 0, 0.08); add(P, 'thighR', -0.3 + s * 0.06, 0, -0.08); add(P, 'shinL', 0.55); add(P, 'shinR', 0.6); add(P, 'footL', 0.4 + Math.max(0, Math.sin(t * 1.3)) * 0.3); add(P, 'footR', 0.4 + Math.max(0, Math.sin(t * 1.1 + 2)) * 0.3);
    add(P, 'hair', -0.15 - s * 0.08); add(P, 'tail1', 0.1 + s * 0.12, Math.sin(t * 0.8) * 0.1);
    face(P, t, st, 0.05 + Math.pow(Math.max(0, Math.sin(t * 0.5 + 2)), 14) * 0.45);
  },
  gait(P, g, a) { beat(P, Math.sin(g * 1.6) * 0.25 * a, 0.12 * a); add(P, 'spine', 0.2 * a); add(P, 'thighL', 0.2 * a); add(P, 'thighR', 0.2 * a); },
  clips: {
    attack: [[0, {}],
      [0.3, { _pos: [0, 0.28, -0.22], spine: [-0.2, 0, 0], chest: [-0.15, 0, 0], head: [-0.25, 0, 0], jaw: [0.5, 0, 0], ...WB(0.95, 0.3, 0.2), thighL: [-1.1, 0, 0.1], thighR: [-1.0, 0, -0.1], shinL: [1.5, 0, 0], shinR: [1.4, 0, 0], footL: [0.6, 0, 0], footR: [0.6, 0, 0] }],
      [0.46, { _pos: [0, -0.28, 0.5], spine: [0.35, 0, 0], chest: [0.25, 0, 0], head: [0.05, 0, 0], jaw: [0.9, 0, 0], ...WB(0.35, 0.7, 0.1), thighL: [-1.55, 0, 0.15], thighR: [-1.45, 0, -0.15], shinL: [0.15, 0, 0], shinR: [0.2, 0, 0], footL: [-0.6, 0, 0], footR: [-0.6, 0, 0] }],
      [0.6, { _pos: [0, -0.2, 0.42], spine: [0.2, 0, 0], ...WB(-0.55, 0.2, 0, -0.2), thighL: [-0.4, 0, 0.1], thighR: [-0.5, 0, -0.1], shinL: [0.9, 0, 0], shinR: [0.8, 0, 0], footL: [1.0, 0, 0], footR: [1.0, 0, 0] }],
      [0.85, { _pos: [0, 0.05, 0.15], ...WB(0.3, 0.05, 0.25), thighL: [-0.5, 0, 0], thighR: [-0.5, 0, 0], shinL: [0.7, 0, 0], shinR: [0.7, 0, 0] }], [1.15, {}]],
    cast: [[0, {}],
      [0.35, { _pos: [0, 0.12, -0.12], chest: [-0.2, 0, 0], neck: [-0.15, 0, 0], head: [-0.3, 0, 0], jaw: [0.7, 0, 0], ...WB(1.05, 0.45, 0.15), thighL: [-0.6, 0, 0], thighR: [-0.6, 0, 0], shinL: [1.0, 0, 0], shinR: [1.0, 0, 0] }],
      [0.52, { _pos: [0, 0.2, 0.08], chest: [0.25, 0, 0], neck: [0.2, 0, 0], head: [0.15, 0, 0], jaw: [1.0, 0, 0], ...WB(-0.7, -0.55, 0, -0.4) }],
      [0.9, { _pos: [0, 0.08, 0], chest: [0.1, 0, 0], jaw: [0.6, 0, 0], ...WB(0.2, -0.1) }], [1.3, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, -0.06, -0.16], spine: [-0.18, 0.12, 0.06], chest: [-0.25, 0.15, 0.08], head: [-0.45, 0.35, 0.2], jaw: [0.8, 0, 0], ...WB(0.9, 0.35, 0.1), thighL: [-0.8, 0, 0], shinL: [1.1, 0, 0], footL: [0.8, 0, 0], footR: [0.8, 0, 0] }], [0.35, { head: [0.1, -0.1, 0], ...WB(0.2) }], [0.7, {}]],
    die: [[0, {}], [0.15, { chest: [-0.3, 0.2, 0], head: [-0.6, 0.3, 0.2], jaw: [1.0, 0, 0], ...WB(1.0, 0.3, 0.1) }],
      [0.45, { spine: [0.3, 0, 0.1], chest: [0.25, 0, 0], head: [0.4, 0.3, 0.2], jaw: [0.6, 0, 0], ...WB(0.2, 0.6, 0.6), thighL: [-0.8, 0, 0.1], thighR: [-0.6, 0, -0.1], shinL: [1.3, 0, 0], shinR: [1.1, 0, 0] }],
      [0.85, { spine: [0.15, 0, 0.15], head: [0.2, 0.5, 0.3], jaw: [0.5, 0, 0], ...WB(-0.5, 0.9, 0.9, 0.5), thighL: [-0.5, 0, 0.2], shinL: [0.8, 0, 0], shinR: [0.5, 0, 0], footL: [1.2, 0, 0], footR: [1.1, 0, 0], tail1: [0.4, 0, 0] }]],
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.1, rot: 1.36, lift: 0.04, slide: 0.08, t0: 0.38, t1: 0.72 }),
};
// ---- THE HOUND OF ARTEMIS: a wolf on the quadruped names. Idle: the stalk, head carried low and level with the back,
// the ears swivelling, the lip lifting off the fangs in a silent snarl, the tail held straight out; breath working the
// deep chest. Strike: it sinks on its haunches, springs, the jaws snap shut on the impact and it shakes its head to
// tear, then drops back; cast: the howl (it sits back, head thrown up); death: it staggers, the legs fold, it rolls.
SPECS.wolf = {
  h0: 1.2, impact: 0.42, lungeK: 0.1,
  follow: { neck2: [18, 0.45], head: [16, 0.4], jaw: [22, 0.32], ear_L: [12, 0.28], ear_R: [12, 0.28], tail1: [8, 0.3], tail2: [7, 0.28], tail3: [6, 0.26], tail4: [5, 0.25] },
  idle(P, t, st) {
    const br = Math.sin(t * 2.0), sn = Math.max(0, Math.sin(t * 0.33 + 1)) ** 4;
    add(P, 'spine3', br * 0.02); add(P, 'spine2', -br * 0.01, Math.sin(t * 0.5) * 0.03); add(P, 'pelvis', 0.03);
    add(P, 'neck1', 0.32 + Math.sin(t * 0.6) * 0.04, Math.sin(t * 0.4) * 0.12); add(P, 'neck2', 0.1); add(P, 'head', -0.18 + sn * 0.12 * Math.sin(t * 9), Math.sin(t * 0.4 + 0.6) * 0.16 + jerk(t, 2, 0.5) * 0.15, Math.sin(t * 0.3) * 0.05);
    add(P, 'jaw', 0.05 + sn * 0.08 + (st.talk > 0 ? Math.abs(Math.sin(t * 12)) * 0.4 : 0));
    add(P, 'ear_L', jerk(t, 5, 0.9) * 0.4, 0, jerk(t, 6, 0.9) * 0.3); add(P, 'ear_R', jerk(t, 7, 0.8) * 0.4, 0, jerk(t, 8, 0.8) * 0.3);
    for (let i = 1; i <= 4; i++) add(P, 'tail' + i, i === 1 ? 0.35 : -0.05, Math.sin(t * 1.4 - i * 0.6) * 0.05 * i, 0);
    add(P, 'farm_L', -0.05); add(P, 'farm_R', -0.05); add(P, 'thigh_L', 0.06); add(P, 'thigh_R', 0.06); add(P, 'shin_L', -0.06); add(P, 'shin_R', -0.06); // weight a little forward, ready
  },
  gait(P, g, a) {
    for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, Math.sin(g + ph) * 0.6 * a);
    add(P, 'fore_L', -Math.max(0, Math.cos(g)) * 0.8 * a); add(P, 'fore_R', -Math.max(0, -Math.cos(g)) * 0.8 * a); add(P, 'hock_L', -Math.max(0, -Math.cos(g)) * 0.5 * a); add(P, 'hock_R', -Math.max(0, Math.cos(g)) * 0.5 * a);
    add(P, 'shin_L', Math.max(0, -Math.cos(g)) * 0.4 * a); add(P, 'shin_R', Math.max(0, Math.cos(g)) * 0.4 * a); add(P, 'spine2', Math.sin(g * 2) * 0.03 * a); add(P, 'neck1', -Math.sin(g * 2) * 0.05 * a);
  },
  clips: {
    attack: [[0, {}],
      [0.28, { _pos: [0, -0.1, -0.1], pelvis: [0.14, 0, 0], spine1: [0.05, 0, 0], neck1: [0.3, 0, 0], head: [-0.2, 0, 0], jaw: [0.35, 0, 0], ear_L: [-0.6, 0, 0], ear_R: [-0.6, 0, 0], farm_L: [0.35, 0, 0], farm_R: [0.35, 0, 0], fore_L: [-0.6, 0, 0], fore_R: [-0.6, 0, 0], thigh_L: [-0.45, 0, 0], thigh_R: [-0.45, 0, 0], shin_L: [0.6, 0, 0], shin_R: [0.6, 0, 0], hock_L: [-0.4, 0, 0], hock_R: [-0.4, 0, 0], tail1: [-0.2, 0, 0] }],
      [0.38, { _pos: [0, 0.16, 0.3], pelvis: [-0.12, 0, 0], neck1: [-0.1, 0, 0], head: [-0.3, 0, 0], jaw: [1.0, 0, 0], ear_L: [-0.8, 0, 0], ear_R: [-0.8, 0, 0], farm_L: [-1.2, 0, 0], farm_R: [-1.1, 0, 0], fore_L: [-0.6, 0, 0], fore_R: [-0.5, 0, 0], thigh_L: [0.7, 0, 0], thigh_R: [0.7, 0, 0], shin_L: [-0.3, 0, 0], shin_R: [-0.3, 0, 0], tail1: [0.3, 0, 0] }],
      [0.44, { _pos: [0, 0.03, 0.46], neck1: [0.2, 0, 0], head: [0.1, 0.1, 0], jaw: [0.0, 0, 0], farm_L: [-0.4, 0, 0], farm_R: [-0.5, 0, 0], thigh_L: [0.3, 0, 0], thigh_R: [0.3, 0, 0] }],
      [0.52, { _pos: [0, 0.0, 0.44], neck1: [0.25, 0.2, 0], head: [0.15, 0.35, 0.25], jaw: [0.05, 0, 0] }],
      [0.6, { _pos: [0, 0.0, 0.42], neck1: [0.25, -0.2, 0], head: [0.15, -0.35, -0.25], jaw: [0.05, 0, 0] }],
      [0.7, { _pos: [0, 0.0, 0.4], neck1: [0.2, 0.15, 0], head: [0.1, 0.25, 0.15], jaw: [0.1, 0, 0] }],
      [0.9, { _pos: [0, -0.02, 0.15], neck1: [0.25, 0, 0], head: [0.0, 0, 0], jaw: [0.25, 0, 0], farm_L: [0.1, 0, 0] }], [1.15, {}]],
    cast: [[0, {}], [0.35, { pelvis: [0.25, 0, 0], spine1: [-0.2, 0, 0], spine3: [-0.25, 0, 0], neck1: [-0.7, 0, 0], neck2: [-0.35, 0, 0], head: [-0.45, 0, 0], jaw: [0.55, 0, 0], ear_L: [-0.5, 0, 0], ear_R: [-0.5, 0, 0], thigh_L: [-0.7, 0, 0], thigh_R: [-0.7, 0, 0], shin_L: [1.1, 0, 0], shin_R: [1.1, 0, 0], tail1: [-0.3, 0, 0] }],
      [1.0, { pelvis: [0.25, 0, 0], spine3: [-0.25, 0, 0], neck1: [-0.75, 0, 0], neck2: [-0.4, 0, 0], head: [-0.5, 0, 0], jaw: [0.6, 0, 0], thigh_L: [-0.7, 0, 0], thigh_R: [-0.7, 0, 0], shin_L: [1.1, 0, 0], shin_R: [1.1, 0, 0] }], [1.4, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0.04, -0.15], spine2: [-0.1, 0.15, 0.08], neck1: [-0.25, 0.3, 0], head: [-0.35, 0.4, 0.2], jaw: [0.7, 0, 0], ear_L: [-0.9, 0, 0], ear_R: [-0.9, 0, 0], tail1: [-0.6, 0, 0], thigh_L: [-0.3, 0, 0], thigh_R: [-0.3, 0, 0] }], [0.32, { head: [0.1, -0.1, 0] }], [0.65, {}]],
    die: [[0, {}], [0.15, { neck1: [-0.4, 0.3, 0], head: [-0.4, 0.4, 0.2], jaw: [0.8, 0, 0], ear_L: [-0.9, 0, 0], ear_R: [-0.9, 0, 0], thigh_L: [-0.2, 0, 0] }],
      [0.45, { farm_L: [0.5, 0, 0.2], farm_R: [0.5, 0, -0.2], fore_L: [-0.6, 0, 0], thigh_L: [-0.6, 0, 0.3], thigh_R: [-0.6, 0, -0.3], neck1: [0.3, 0, 0], head: [0.3, 0, 0], jaw: [0.5, 0, 0] }],
      [0.8, { farm_L: [-0.3, 0, 0.3], farm_R: [0.3, 0, -0.3], fore_L: [-0.5, 0, 0], thigh_L: [-0.3, 0, 0.3], thigh_R: [0.3, 0, -0.3], neck1: [-0.2, 0.4, 0], head: [0.1, 0.3, 0.3], jaw: [0.45, 0, 0], tail1: [-0.4, 0, 0], tail2: [0.3, 0, 0] }]],
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.12, rot: 1.4, lift: 0.08, slide: 0.05, t0: 0.32, t1: 0.64 }),
};

const H0 = { naga: 2.7, yaksha: 3.5, yak_rook: 3.6, kinnaree: 2.26, singha: 1.9, garuda: 2.7 };
/** a Thai creature api (createCreature shape); an empty shell that fills itself in if the model is still loading */
export function createThai(id, seed = 1) {
  if (DATA.has(FILE[id])) return createGeneric(spec(id), seed);
  const root = new THREE.Group(); root.name = id; let inner = null; const st = { t: 0, mode: 'idle', modeT: 0, dead: 0, deadT: 0, lunge: { value: 0 } };
  const h0 = H0[short(id)] ?? 2; // the shell promises this height; the model is scaled to keep that promise when it lands
  const api = { root, height: h0, st, mats: [], impactTime: 0.4, bones: {}, act(m) { inner?.act(m); }, talk(s) { inner?.talk(s); }, setWounds(v) { inner?.setWounds?.(v); }, update(dt) { inner?.update(dt); }, common() {}, own: (m) => m };
  load(FILE[id]).then((d) => { if (!d) return; inner = createGeneric(spec(id), seed); inner.root.scale.multiplyScalar(h0 / inner.height); for (const k of ['impactTime', 'attackTime', 'head', 'bones', 'st', 'mats']) api[k] = inner[k]; root.add(inner.root); });
  return api;
}
export { fallSide };
