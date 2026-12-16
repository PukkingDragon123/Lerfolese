// THE HIMMAPAN (Act II): the Thai temple bestiary, modelled, painted and rigged in Blender (tools/blender/*.py, see its
// README) and shipped as one skinned .glb per creature (assets/models/thai/<file>.glb; the hosted build reads them from
// that folder's pack.b64.json through core/binfetch.js). A glb's skin is re-expressed on the beasts kit's world-aligned
// bones (createGeneric), so acting.js (approach, lunge, strike), ragdoll.js (hit springs, the ragdoll death) and the
// keyed clips below drive it exactly like the Greek beasts. Loading is async: ensureThai(ids) before a battle; a
// creature asked for before its file arrives is an empty shell that fills itself in when it lands.
import { THREE, createGeneric, fallSide, add } from './kit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FILE = { naga: 'naga', yaksha: 'yaksha', yak_rook: 'yak_rook', kinnaree: 'kinnaree', singha: 'singha', gate_singha: 'singha', garuda: 'garuda',
  krasue: 'krasue', hera: 'hera', ratchasi: 'ratchasi', maeng_bong: 'maeng_bong', suvannamaccha: 'suvannamaccha', gajasiha: 'gajasiha', hasadiling: 'hasadiling', wanon: 'wanon' };
export const THAI_IDS = Object.keys(FILE);
const BASE = new URL('../../../assets/models/thai/', import.meta.url).href;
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
  if (!PENDING.has(file)) PENDING.set(file, loader.loadAsync(BASE + file + '.glb').then((g) => { const d = convert(g); DATA.set(file, d); return d; }).catch((e) => { console.warn('thai model', file, e); PENDING.delete(file); return null; }));
  return PENDING.get(file);
}
export const isThai = (id) => id in FILE;
/** load (once) the models for these ids; resolves when all are ready (non-Thai ids are ignored) */
export function ensureThai(ids) { return Promise.all([].concat(ids || []).filter((id) => id in FILE).map((id) => load(FILE[id]))); }
export const thaiReady = (id) => DATA.has(FILE[id]);
/** the converted glb (rest-pose geometry with welded normals, material, height) once loaded: the arena casts its stone statues from it */
export const thaiData = (id) => DATA.get(FILE[id]) || null;
export { weldNormals };

// ================================================================ the specs: idle life, clips, springs, deaths
const SPECS = {};
const spec = (id) => { const S = SPECS[id] || SPECS[FILE[id]]; const d = DATA.get(FILE[id]); return { ...S, id, bones: d.rows, height: S.height ?? d.height, asset: () => ({ geo: d.geo, mat: d.mat, wound: null }) }; };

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

// ================================================================ ACT II, the deeper Himmapan (eight more)
const talk = (st, t, k = 0.35) => (st.talk > 0 ? Math.abs(Math.sin(t * 14)) * k : 0);
const flip = (T, m, ctx, c, r1 = 2.75) => { // rolled belly-up about its own body centre (c = centre height / model height)
  const u = ss(0.3, 0.72, T), r = u * r1 + (T > 0.72 ? Math.exp(-(T - 0.72) * 7) * Math.sin((T - 0.72) * 20) * 0.08 : 0), k = c * ctx.spec_h * ctx.sc;
  m.rotation.z = -r; m.position.x = -k * Math.sin(r); m.position.y = k * (1 - Math.cos(r)) - ss(0.08, 0.3, T) * (1 - u) * 0.05 * ctx.spec_h * ctx.sc;
};

// ---- THE KRASUE: a court lady's head that rides the night air with her heart, lungs and gut hanging beneath it
// (tail1-5). Idle: she bobs and turns on the dark, the organs swaying a beat behind like weights on a cord. Strike: the
// head tips back, the mouth unhinges, then she darts in and bites, the entrails whipping out behind. Death: the light
// goes out of her and she drops, the head striking the ground and the organs slapping down behind it.
SPECS.krasue = {
  impact: 0.4, lungeK: 0.2,
  follow: { head: [10, 0.35], jaw: [20, 0.3], hair: [6, 0.25], tail1: [6, 0.22], tail2: [5, 0.2], tail3: [4.5, 0.2], tail4: [4, 0.18], tail5: [3.5, 0.18] },
  hover: (t, st, ctx) => (st.dead > 0 ? 0 : (Math.sin(t * 1.3) * 0.025 + Math.sin(t * 0.47) * 0.015) * ctx.spec_h * ctx.sc),
  idle(P, t, st) {
    const d = Math.sin(t * 1.3), s = Math.sin(t * 0.47);
    add(P, 'spine', d * 0.04, s * 0.1, Math.sin(t * 0.6) * 0.05); add(P, 'head', -0.04 + Math.sin(t * 0.7) * 0.06, Math.sin(t * 0.33) * 0.22, Math.sin(t * 0.5 + 1) * 0.08);
    add(P, 'jaw', 0.05 + Math.pow(Math.max(0, Math.sin(t * 0.8)), 8) * 0.25 + talk(st, t)); add(P, 'hair', Math.sin(t * 0.9) * 0.05, 0, Math.sin(t * 0.7) * 0.06);
    for (let i = 1; i <= 5; i++) add(P, 'tail' + i, -d * 0.04 + Math.sin(t * 1.3 - i * 0.7) * 0.05, Math.sin(t * 0.6 - i * 0.5) * 0.05, Math.sin(t * 0.9 - i * 0.6) * 0.05);
  },
  gait(P, g, a) { add(P, 'spine', 0.08 * a); for (let i = 1; i <= 5; i++) add(P, 'tail' + i, (i === 1 ? 0.3 : 0.05) * a, 0, Math.sin(g - i * 0.8) * 0.12 * a); },
  clips: {
    attack: [[0, {}],
      [0.26, { _pos: [0, 0.08, -0.2], spine: [-0.2, 0, 0], head: [-0.3, 0, 0], jaw: [0.9, 0, 0], hair: [0.3, 0, 0], tail1: [-0.3, 0, 0], tail2: [-0.2, 0, 0] }],
      [0.38, { _pos: [0, -0.06, 0.45], spine: [0.25, 0, 0], head: [0.2, 0, 0], jaw: [1.1, 0, 0], hair: [-0.4, 0, 0], tail1: [0.6, 0, 0], tail2: [0.4, 0, 0], tail3: [0.3, 0, 0] }],
      [0.44, { _pos: [0, -0.08, 0.5], spine: [0.3, 0.1, 0.1], head: [0.3, 0.2, 0.15], jaw: [0, 0, 0], tail1: [0.7, 0, 0], tail2: [0.5, 0, 0] }],
      [0.75, { _pos: [0, 0, 0.2], head: [0.1, -0.15, 0], jaw: [0.3, 0, 0], tail1: [0.3, 0, 0] }], [1.1, {}]],
    cast: [[0, {}], [0.3, { _pos: [0, 0.12, -0.05], spine: [-0.25, 0, 0], head: [-0.4, 0, 0], jaw: [1.1, 0, 0], hair: [0.5, 0, 0], tail1: [0.2, 0, 0.3], tail2: [-0.3, 0, -0.3], tail3: [0.3, 0, 0.3] }],
      [0.9, { _pos: [0, 0.1, 0], spine: [-0.2, 0, 0], head: [-0.35, 0.1, 0], jaw: [1.0, 0, 0], tail1: [-0.2, 0, -0.3], tail2: [0.3, 0, 0.3], tail3: [-0.3, 0, -0.3] }], [1.3, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0.05, -0.18], spine: [-0.2, 0.2, 0.15], head: [-0.35, 0.4, 0.25], jaw: [0.7, 0, 0], hair: [0.4, 0, 0.3], tail1: [-0.5, 0, 0.3], tail2: [-0.4, 0, 0.2] }], [0.35, { head: [0.1, -0.15, 0] }], [0.7, {}]],
    die: [[0, {}], [0.15, { spine: [-0.3, 0.2, 0.1], head: [-0.5, 0.3, 0.2], jaw: [1.1, 0, 0], tail1: [-0.4, 0, 0.3] }],
      [0.5, { spine: [0.2, 0, 0.2], head: [0.3, 0.3, 0.3], jaw: [0.8, 0, 0], tail1: [0.9, 0, 0.3], tail2: [0.3, 0, 0.3], tail3: [0.3, 0, 0.3], tail4: [0.2, 0, 0.3] }],
      [0.9, { spine: [0.25, 0, 0.4], head: [0.35, 0.4, 0.5], jaw: [0.6, 0, 0], tail1: [1.45, 0, 0.2], tail2: [0.1, 0.2, 0.15], tail3: [0.05, -0.3, 0.1], tail4: [0, 0.3, 0.1], tail5: [0, -0.2, 0] }]],
  },
  death: (T, m, ctx) => { const k = ss(0.18, 0.55, T), b = T > 0.55 ? Math.exp(-(T - 0.55) * 8) * Math.abs(Math.sin((T - 0.55) * 18)) * 0.06 : 0; m.position.y = (-k * k * 0.66 + b) * ctx.spec_h * ctx.sc; m.rotation.z = -ss(0.4, 0.8, T) * 0.25; },
};

// ---- THE HERA: the crocodile-naga, low and sprawled on the quadruped names. Idle: stone-still but for the breath in
// its flanks, a slow gape to cool, the tail sweeping. Strike: a coiled pause, an explosive lunge with the jaws wide, the
// snap, and the death roll. Cast: it rears its head and bellows. Death: it rolls belly-up, legs to the sky.
SPECS.hera = {
  impact: 0.4, lungeK: 0.12,
  follow: { neck2: [18, 0.5], head: [16, 0.42], jaw: [24, 0.32], tail1: [7, 0.3], tail2: [6, 0.28], tail3: [5, 0.26], tail4: [4.5, 0.25], tail5: [4, 0.24] },
  idle(P, t, st) {
    const br = Math.sin(t * 0.9), sw = Math.sin(t * 0.35);
    add(P, 'spine2', br * 0.015, sw * 0.04); add(P, 'spine3', -br * 0.01, -sw * 0.03); add(P, 'neck1', Math.sin(t * 0.5) * 0.03, Math.sin(t * 0.3) * 0.1); add(P, 'head', -0.03, Math.sin(t * 0.3 + 0.5) * 0.08);
    add(P, 'jaw', 0.03 + Math.pow(Math.max(0, Math.sin(t * 0.4)), 12) * 0.5 + talk(st, t, 0.3));
    for (let i = 1; i <= 5; i++) add(P, 'tail' + i, 0, Math.sin(t * 0.8 - i * 0.6) * 0.03 * i, 0);
  },
  gait(P, g, a) { // the sprawled high-walk: diagonal pairs, the spine bending side to side
    for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, Math.sin(g + ph) * 0.5 * a);
    add(P, 'fore_L', -Math.max(0, Math.cos(g)) * 0.5 * a); add(P, 'fore_R', -Math.max(0, -Math.cos(g)) * 0.5 * a); add(P, 'shin_L', Math.max(0, -Math.cos(g)) * 0.4 * a); add(P, 'shin_R', Math.max(0, Math.cos(g)) * 0.4 * a);
    add(P, 'spine1', 0, Math.sin(g) * 0.12 * a); add(P, 'spine3', 0, -Math.sin(g) * 0.12 * a); add(P, 'neck1', 0, Math.sin(g) * 0.1 * a);
    for (let i = 1; i <= 5; i++) add(P, 'tail' + i, 0, Math.sin(g - i * 0.8) * 0.14 * a);
  },
  clips: {
    attack: [[0, {}],
      [0.26, { _pos: [0, -0.02, -0.12], spine1: [0, 0.12, 0], spine3: [0, -0.12, 0], neck1: [-0.18, 0, 0], head: [-0.15, 0, 0], jaw: [0.9, 0, 0], farm_L: [0.3, 0, 0], farm_R: [0.3, 0, 0], thigh_L: [-0.3, 0, 0], thigh_R: [-0.3, 0, 0], tail1: [0, 0.3, 0], tail2: [0, 0.25, 0] }],
      [0.36, { _pos: [0, 0.06, 0.5], neck1: [-0.05, 0, 0], jaw: [1.1, 0, 0], farm_L: [-0.6, 0, 0], farm_R: [-0.6, 0, 0], thigh_L: [0.5, 0, 0], thigh_R: [0.5, 0, 0], tail1: [0, -0.3, 0], tail2: [0, -0.25, 0] }],
      [0.42, { _pos: [0, 0, 0.55], neck1: [0.12, 0, 0], head: [0.1, 0, 0], jaw: [0, 0, 0] }],
      [0.6, { _pos: [0, 0.02, 0.45], spine1: [0, 0, 0.5], spine2: [0, 0, 0.6], spine3: [0, 0, 0.5], neck1: [0.1, 0, 0.4], head: [0.1, 0, 0.4], jaw: [0, 0, 0], farm_L: [0, 0, 0.6], farm_R: [0, 0, -0.2], tail1: [0, 0, 0.4] }],
      [0.8, { _pos: [0, 0, 0.3], spine1: [0, 0, -0.25], spine2: [0, 0, -0.3], neck1: [0, 0, -0.2], jaw: [0.1, 0, 0] }], [1.15, {}]],
    cast: [[0, {}], [0.3, { spine2: [-0.06, 0, 0], neck1: [-0.35, 0, 0], head: [-0.2, 0, 0], jaw: [1.0, 0, 0], farm_L: [-0.2, 0, 0], farm_R: [-0.2, 0, 0], tail2: [0.25, 0, 0], tail3: [0.2, 0.2, 0] }],
      [0.95, { neck1: [-0.3, 0, 0], head: [-0.15, 0, 0], jaw: [0.9, 0, 0], tail2: [0.2, 0, 0], tail3: [0.15, -0.2, 0] }], [1.3, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0.03, -0.14], spine2: [0, 0.15, 0.12], neck1: [-0.2, 0.3, 0], head: [-0.25, 0.35, 0.2], jaw: [0.7, 0, 0], tail1: [0, -0.3, 0], tail2: [0, -0.3, 0] }], [0.32, { head: [0.1, -0.1, 0] }], [0.65, {}]],
    die: [[0, {}], [0.15, { neck1: [-0.35, 0.3, 0], head: [-0.3, 0.3, 0.2], jaw: [1.0, 0, 0], tail1: [0, 0.4, 0] }],
      [0.55, { neck1: [0.1, 0.3, 0], head: [0.2, 0.2, 0], jaw: [0.7, 0, 0], farm_L: [-0.6, 0, 0.5], farm_R: [-0.6, 0, -0.5], thigh_L: [0.6, 0, 0.5], thigh_R: [0.6, 0, -0.5], tail1: [0, -0.3, 0], tail2: [0, -0.3, 0] }],
      [0.9, { neck1: [0.25, 0.2, 0], head: [0.3, 0.1, 0.2], jaw: [0.55, 0, 0], farm_L: [-0.9, 0, 0.7], farm_R: [-0.7, 0, -0.6], fore_L: [-0.6, 0, 0], fore_R: [-0.7, 0, 0], thigh_L: [0.8, 0, 0.6], thigh_R: [0.7, 0, -0.6], shin_L: [0.6, 0, 0], shin_R: [0.5, 0, 0], tail2: [0, 0.3, 0], tail3: [0, 0.4, 0] }]],
  },
  death: (T, m, ctx) => flip(T, m, ctx, 0.34),
};

// ---- THE RATCHASI: the ogress, on the Limbo human names (+ jaw, hair). A hunched, peering giantess, her clawed hands
// held up and curling. Strike: both arms rise overhead and rake down together with the long gilt nails, the jaw roaring;
// cast (her curse): she spreads her hands, throws her head back and shrieks it out. Death: the knees go, she topples.
SPECS.ratchasi = {
  impact: 0.42, lungeK: 0.07, props: human,
  follow: { head: [13, 0.42], jaw: [20, 0.32], hair: [6, 0.28], handL: [12, 0.38], handR: [12, 0.38] },
  idle(P, t, st) {
    const br = Math.sin(t * 1.05), sw = Math.sin(t * 0.5), c = Math.max(0, Math.sin(t * 1.4));
    add(P, 'chest', 0.04 + br * 0.03, sw * 0.05); add(P, 'spine', 0.05 + br * 0.01, 0, sw * 0.03); add(P, 'hips', 0, -sw * 0.04, -sw * 0.03);
    add(P, 'neck', 0.08, Math.sin(t * 0.4) * 0.14); add(P, 'head', 0.04 + Math.sin(t * 0.6) * 0.04, Math.sin(t * 0.4 + 0.5) * 0.16, Math.sin(t * 0.3) * 0.08);
    add(P, 'jaw', 0.08 + Math.pow(Math.max(0, Math.sin(t * 0.7)), 6) * 0.35 + talk(st, t)); add(P, 'hair', Math.sin(t * 0.8) * 0.04, 0, Math.sin(t * 0.6) * 0.05);
    add(P, 'uarmL', -0.45 + br * 0.04, 0, 0.3); add(P, 'farmL', -1.0 - c * 0.15); add(P, 'handL', 0.4 + c * 0.3);
    add(P, 'uarmR', -0.4 - br * 0.04, 0, -0.32); add(P, 'farmR', -0.95 - (1 - c) * 0.15); add(P, 'handR', 0.4 + (1 - c) * 0.3);
    add(P, 'thighL', -0.1, 0, 0.08); add(P, 'thighR', -0.1, 0, -0.08); add(P, 'shinL', 0.2); add(P, 'shinR', 0.2); add(P, 'footL', -0.1); add(P, 'footR', -0.1);
  },
  clips: {
    attack: [[0, {}],
      [0.3, { _pos: [0, -0.04, -0.08], hips: [0.05, 0.15, 0], spine: [-0.1, 0.1, 0], chest: [-0.2, 0.15, 0], head: [-0.25, 0, 0], jaw: [0.8, 0, 0], uarmL: [-2.4, 0, 0.5], uarmR: [-2.4, 0, -0.5], farmL: [-0.5, 0, 0], farmR: [-0.5, 0, 0], handL: [-0.4, 0, 0], handR: [-0.4, 0, 0], hair: [0.3, 0, 0], thighL: [-0.3, 0, 0], thighR: [-0.2, 0, 0], shinL: [0.5, 0, 0], shinR: [0.4, 0, 0] }],
      [0.42, { _pos: [0, -0.08, 0.22], hips: [0.1, -0.1, 0], spine: [0.2, -0.1, 0], chest: [0.32, -0.15, 0], head: [0.15, 0, 0], jaw: [1.0, 0, 0], uarmL: [-0.5, 0, 0.15], uarmR: [-0.7, 0, -0.1], farmL: [-0.2, 0, 0], farmR: [-0.3, 0, 0], handL: [0.8, 0, 0], handR: [0.8, 0, 0], hair: [-0.4, 0, 0], thighL: [-0.6, 0, 0], shinL: [0.7, 0, 0] }],
      [0.5, { _pos: [0, -0.08, 0.26], spine: [0.25, 0.15, 0], chest: [0.35, 0.25, 0], jaw: [0.4, 0, 0], uarmL: [0.1, 0, 0.3], uarmR: [-0.2, 0, -0.3], handL: [0.9, 0, 0], handR: [0.9, 0, 0], thighL: [-0.5, 0, 0], shinL: [0.6, 0, 0] }],
      [0.85, { _pos: [0, -0.03, 0.1], chest: [0.1, 0, 0], uarmL: [-0.3, 0, 0.3], uarmR: [-0.3, 0, -0.3], jaw: [0.2, 0, 0] }], [1.2, {}]],
    cast: [[0, {}], [0.35, { chest: [-0.22, 0, 0], head: [-0.4, 0, 0], jaw: [1.0, 0, 0], uarmL: [-1.3, 0, 1.0], uarmR: [-1.3, 0, -1.0], farmL: [-0.6, 0, 0], farmR: [-0.6, 0, 0], handL: [-0.6, 0, 0], handR: [-0.6, 0, 0], hair: [0.5, 0, 0] }],
      [0.6, { _pos: [0, -0.02, 0.08], chest: [0.15, 0, 0], head: [0.1, 0, 0], jaw: [1.0, 0, 0], uarmL: [-1.4, 0, 0.4], uarmR: [-1.4, 0, -0.4], farmL: [-0.1, 0, 0], farmR: [-0.1, 0, 0], handL: [0.4, 0, 0], handR: [0.4, 0, 0] }],
      [0.95, { chest: [0.05, 0, 0], jaw: [0.5, 0, 0], uarmL: [-0.9, 0, 0.4], uarmR: [-0.9, 0, -0.4] }], [1.35, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0, -0.1], spine: [-0.12, 0.1, 0.05], chest: [-0.2, 0.15, 0.08], neck: [-0.2, 0, 0], head: [-0.35, 0.3, 0.15], jaw: [0.7, 0, 0], hair: [0.4, 0, 0.2], uarmL: [-0.7, 0, 0.7], farmL: [-0.6, 0, 0], uarmR: [-0.5, 0, -0.6] }], [0.35, { chest: [0.05, 0, 0], head: [0.1, -0.1, 0] }], [0.7, {}]],
    die: [[0, {}], [0.18, { chest: [-0.25, 0.2, 0], head: [-0.5, 0.3, 0.2], jaw: [1.0, 0, 0], hair: [0.5, 0, 0], uarmL: [-1.2, 0, 0.9], uarmR: [-0.9, 0, -0.8] }],
      [0.5, { hips: [0.1, 0, 0], spine: [0.35, 0, 0.1], chest: [0.3, 0, 0], head: [0.4, 0.3, 0.2], jaw: [0.6, 0, 0], thighL: [-0.7, 0, 0.1], thighR: [-0.5, 0, -0.1], shinL: [1.3, 0, 0], shinR: [1.1, 0, 0], uarmL: [-0.3, 0, 0.5], uarmR: [-0.2, 0, -0.4] }],
      [0.9, { spine: [0.2, 0, 0.15], chest: [0.15, 0.1, 0], head: [0.2, 0.5, 0.3], jaw: [0.5, 0, 0], hair: [-0.3, 0, 0.3], thighL: [-0.4, 0, 0.2], thighR: [-0.2, 0, -0.2], shinL: [0.6, 0, 0], shinR: [0.4, 0, 0], uarmL: [0.2, 0, 1.0], uarmR: [0.3, 0, -1.2], farmL: [-0.3, 0, 0], handL: [0.6, 0, 0], handR: [0.5, 0, 0] }]],
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.18, rot: 1.42, lift: 0.04, slide: 0.06, t0: 0.42, t1: 0.82 }),
};

// ---- THE MAENG BONG: the jewel beetle, six legs (leg{1-3}{a femur, b tibia}{L|R}), mandibles, antennae, elytra.
// Femurs point out sideways: +z lifts a left leg (-z a right), -y swings a left leg forward (+y a right). Idle: the
// mandibles scissor, the antennae taste, the wing cases breathe a crack open. Walk: the alternating tripod. Strike: it
// rears on its back legs, front legs and shears raised, then drops and the mandibles close. Death: it flips onto its
// back, legs folding over the belly.
const LEGS = [1, 2, 3];
SPECS.maeng_bong = {
  impact: 0.42, lungeK: 0.1,
  follow: { head: [16, 0.45], mandL: [22, 0.35], mandR: [22, 0.35], antL: [8, 0.22], antR: [8, 0.22], elyL: [14, 0.4], elyR: [14, 0.4] },
  idle(P, t, st) {
    add(P, 'spine', Math.sin(t * 1.4) * 0.012); add(P, 'pelvis', -0.02 + Math.sin(t * 0.5) * 0.015); add(P, 'head', Math.sin(t * 0.7) * 0.05, Math.sin(t * 0.45) * 0.12);
    const ch = Math.pow(Math.max(0, Math.sin(t * 1.1)), 4) * 0.3 + talk(st, t, 0.2); add(P, 'mandL', 0, 0.04 + ch, 0); add(P, 'mandR', 0, -0.04 - ch, 0);
    add(P, 'antL', Math.sin(t * 1.3) * 0.15, Math.sin(t * 0.9) * 0.2, Math.sin(t * 1.7) * 0.1); add(P, 'antR', Math.sin(t * 1.2 + 1) * 0.15, Math.sin(t * 0.8 + 2) * 0.2, Math.sin(t * 1.5 + 1) * 0.1);
    const e = Math.pow(Math.max(0, Math.sin(t * 0.6)), 3); add(P, 'elyL', e * 0.08, -e * 0.04, 0); add(P, 'elyR', e * 0.08, e * 0.04, 0);
    for (const n of LEGS) { const ph = n * 2.1; add(P, `leg${n}aL`, 0, Math.sin(t * 0.7 + ph) * 0.03, Math.sin(t * 1.1 + ph) * 0.02); add(P, `leg${n}aR`, 0, -Math.sin(t * 0.7 + ph + 1) * 0.03, -Math.sin(t * 1.1 + ph + 1) * 0.02); }
  },
  gait(P, g, a) {
    for (const n of LEGS) for (const [s, L] of [[1, 'L'], [-1, 'R']]) {
      const ph = g + ((n + (s > 0 ? 0 : 1)) % 2) * Math.PI, up = Math.max(0, Math.cos(ph));
      add(P, `leg${n}a${L}`, 0, -s * Math.sin(ph) * 0.35 * a, s * up * 0.3 * a); add(P, `leg${n}b${L}`, 0, 0, -s * up * 0.2 * a);
    }
    add(P, 'spine', 0, Math.sin(g) * 0.04 * a, 0); add(P, 'head', 0, -Math.sin(g) * 0.05 * a, 0);
  },
  clips: {
    attack: [[0, {}],
      [0.28, { _pos: [0, 0.06, -0.12], pelvis: [-0.3, 0, 0], head: [-0.2, 0, 0], mandL: [0, 0.6, 0], mandR: [0, -0.6, 0], leg1aL: [0, -0.3, 0.6], leg1aR: [0, 0.3, -0.6], leg1bL: [0, 0, -0.4], leg1bR: [0, 0, 0.4], elyL: [0.15, -0.1, 0], elyR: [0.15, 0.1, 0], antL: [-0.3, 0.3, 0], antR: [-0.3, -0.3, 0] }],
      [0.38, { _pos: [0, -0.02, 0.4], pelvis: [0.12, 0, 0], head: [0.2, 0, 0], mandL: [0, 0.7, 0], mandR: [0, -0.7, 0], leg1aL: [0, -0.5, 0.2], leg1aR: [0, 0.5, -0.2], leg3aL: [0, 0.3, 0], leg3aR: [0, -0.3, 0] }],
      [0.43, { _pos: [0, -0.03, 0.45], pelvis: [0.15, 0, 0], head: [0.25, 0.1, 0], mandL: [0, -0.15, 0], mandR: [0, 0.15, 0] }],
      [0.7, { _pos: [0, 0, 0.2], pelvis: [0.05, 0, 0], head: [0.1, -0.2, 0], mandL: [0, -0.05, 0], mandR: [0, 0.05, 0] }], [1.05, {}]],
    cast: [[0, {}], [0.3, { _pos: [0, 0.05, -0.05], pelvis: [-0.25, 0, 0], head: [-0.15, 0, 0], mandL: [0, 0.5, 0], mandR: [0, -0.5, 0], elyL: [0.6, -0.45, 0], elyR: [0.6, 0.45, 0], leg1aL: [0, 0, 0.4], leg1aR: [0, 0, -0.4], antL: [-0.4, 0.4, 0], antR: [-0.4, -0.4, 0] }],
      [0.55, { _pos: [0, 0, 0.08], pelvis: [0.05, 0, 0], head: [0.15, 0, 0], mandL: [0, 0.6, 0], mandR: [0, -0.6, 0], elyL: [0.5, -0.38, 0], elyR: [0.5, 0.38, 0] }],
      [0.95, { elyL: [0.3, -0.2, 0], elyR: [0.3, 0.2, 0], mandL: [0, 0.2, 0], mandR: [0, -0.2, 0] }], [1.3, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0.03, -0.14], pelvis: [-0.15, 0.1, 0.08], head: [-0.25, 0.3, 0.1], mandL: [0, 0.5, 0], mandR: [0, -0.5, 0], elyL: [0.3, -0.2, 0], elyR: [0.3, 0.2, 0], antL: [-0.5, 0.5, 0], antR: [-0.5, -0.5, 0], leg1aL: [0, 0, 0.4], leg1aR: [0, 0, -0.4] }], [0.35, { head: [0.1, -0.1, 0] }], [0.7, {}]],
    die: [[0, {}], [0.15, { pelvis: [-0.35, 0, 0], head: [-0.3, 0, 0], mandL: [0, 0.6, 0], mandR: [0, -0.6, 0], elyL: [0.5, -0.3, 0], elyR: [0.5, 0.3, 0], leg1aL: [0, 0, 0.6], leg1aR: [0, 0, -0.6] }],
      [0.55, { pelvis: [0.1, 0, 0], head: [0.2, 0, 0], elyL: [0.2, 0, 0], elyR: [0.2, 0, 0], leg1aL: [0, -0.3, -0.5], leg2aL: [0, 0, -0.5], leg3aL: [0, 0.3, -0.5], leg1aR: [0, 0.3, 0.5], leg2aR: [0, 0, 0.5], leg3aR: [0, -0.3, 0.5], leg1bL: [0, 0, -0.9], leg2bL: [0, 0, -0.9], leg3bL: [0, 0, -0.9], leg1bR: [0, 0, 0.9], leg2bR: [0, 0, 0.9], leg3bR: [0, 0, 0.9] }],
      [0.9, { head: [0.15, 0.1, 0], mandL: [0, 0.3, 0], mandR: [0, -0.3, 0], antL: [0.4, 0.3, 0], antR: [0.4, -0.3, 0], leg1aL: [0, -0.2, -0.65], leg2aL: [0, 0.1, -0.55], leg3aL: [0, 0.3, -0.6], leg1aR: [0, 0.2, 0.6], leg2aR: [0, -0.1, 0.65], leg3aR: [0, -0.3, 0.55], leg1bL: [0, 0, -1.1], leg2bL: [0, 0, -1.0], leg3bL: [0, 0, -1.1], leg1bR: [0, 0, 1.0], leg2bR: [0, 0, 1.1], leg3bR: [0, 0, 1.0] }]],
  },
  death: (T, m, ctx) => flip(T, m, ctx, 0.36, 2.95),
};

// ---- THE SUVANNAMACCHA: the golden mermaid, a dancer's upper body (Limbo arm names) on a long fish tail (tail1-6).
// Idle: the court dance's arms trade slowly while the tail ripples. Strike: she coils, rises and slashes down with
// the dancer's gilt nails; cast (her song): arms spread, head back, the tail beating. Death: she slumps onto the tail.
SPECS.suvannamaccha = {
  impact: 0.42, lungeK: 0.1,
  follow: { head: [12, 0.4], handL: [10, 0.35], handR: [10, 0.35], tail3: [8, 0.3], tail4: [7, 0.28], tail5: [6, 0.26], tail6: [5, 0.24] },
  idle(P, t, st) {
    const br = Math.sin(t * 1.1), sw = Math.sin(t * 0.6), a = 0.5 + 0.5 * Math.sin(t * 0.4);
    add(P, 'hips', 0, sw * 0.06, sw * 0.05); add(P, 'spine', 0, -sw * 0.04, -sw * 0.05); add(P, 'chest', br * 0.02, -sw * 0.03, -sw * 0.03);
    add(P, 'neck', 0, sw * 0.06, sw * 0.06); add(P, 'head', -0.02, Math.sin(t * 0.45) * 0.14, sw * 0.08 + 0.04);
    add(P, 'uarmL', -0.3 - 0.35 * a, 0, 0.4 + 0.15 * a); add(P, 'farmL', -1.0 - 0.5 * a); add(P, 'handL', 0.8);
    add(P, 'uarmR', -0.3 - 0.35 * (1 - a), 0, -0.4 - 0.15 * (1 - a)); add(P, 'farmR', -1.0 - 0.5 * (1 - a)); add(P, 'handR', 0.8);
    add(P, 'tail1', 0, 0, sw * 0.03); add(P, 'tail2', Math.sin(t * 0.9) * 0.03, 0, -sw * 0.04);
    for (let i = 3; i <= 6; i++) add(P, 'tail' + i, Math.sin(t * 0.9 - i * 0.7) * 0.04, Math.sin(t * 0.7 - i * 0.8) * 0.06 * (i - 1.5), 0);
  },
  gait(P, g, a) { add(P, 'tail1', 0, 0, Math.sin(g) * 0.08 * a); for (let i = 2; i <= 6; i++) add(P, 'tail' + i, 0, Math.sin(g - i * 0.9) * 0.18 * a, 0); add(P, 'hips', 0, Math.sin(g) * 0.08 * a, 0); },
  clips: {
    attack: [[0, {}],
      [0.3, { _pos: [0, -0.06, -0.1], hips: [0.1, 0.3, 0], chest: [-0.2, 0.25, 0], head: [-0.15, -0.2, 0], uarmL: [-2.2, 0, 0.7], farmL: [-0.4, 0, 0], handL: [-0.5, 0, 0], uarmR: [-0.6, 0, -0.6], tail1: [-0.25, 0, 0], tail2: [0.3, 0, 0], tail3: [0, 0.3, 0] }],
      [0.42, { _pos: [0, 0.12, 0.3], hips: [-0.1, -0.4, 0], chest: [0.3, -0.35, 0], head: [0.15, 0.25, 0], uarmL: [-0.5, 0, 0.0], farmL: [-0.1, 0, 0], handL: [0.9, 0, 0], uarmR: [-1.4, 0, -0.3], tail1: [0.3, 0, 0], tail2: [-0.2, 0, 0], tail3: [0, -0.4, 0], tail4: [0, -0.3, 0] }],
      [0.5, { _pos: [0, 0.06, 0.34], chest: [0.35, -0.2, 0], uarmL: [0.2, 0, 0.3], handL: [0.9, 0, 0], uarmR: [-0.8, 0, -0.2], handR: [0.6, 0, 0], tail4: [0, -0.4, 0], tail5: [0, -0.3, 0] }],
      [0.85, { _pos: [0, 0, 0.12], chest: [0.1, 0, 0], uarmL: [-0.4, 0, 0.3], uarmR: [-0.4, 0, -0.3] }], [1.2, {}]],
    cast: [[0, {}], [0.35, { _pos: [0, 0.08, 0], chest: [-0.25, 0, 0], neck: [-0.15, 0, 0], head: [-0.35, 0, 0], uarmL: [-1.6, 0, 1.2], uarmR: [-1.6, 0, -1.2], farmL: [-0.3, 0, 0], farmR: [-0.3, 0, 0], handL: [-0.6, 0, 0], handR: [-0.6, 0, 0], tail3: [0, 0.3, 0], tail5: [0, -0.4, 0] }],
      [0.7, { _pos: [0, 0.06, 0.04], chest: [-0.15, 0, 0], head: [-0.25, 0, 0], uarmL: [-1.3, 0, 0.9], uarmR: [-1.3, 0, -0.9], farmL: [-0.6, 0, 0], farmR: [-0.6, 0, 0], handL: [0.6, 0, 0], handR: [0.6, 0, 0], tail3: [0, -0.3, 0], tail5: [0, 0.4, 0] }], [1.3, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0.02, -0.12], spine: [-0.12, 0.1, 0.06], chest: [-0.2, 0.12, 0.08], head: [-0.35, 0.3, 0.2], uarmL: [-0.6, 0, 0.9], uarmR: [-0.4, 0, -0.8], tail3: [0, 0.4, 0], tail4: [0, 0.3, 0] }], [0.35, { head: [0.1, -0.1, 0] }], [0.7, {}]],
    die: [[0, {}], [0.16, { chest: [-0.25, 0.2, 0], head: [-0.5, 0.3, 0.2], uarmL: [-1.0, 0, 1.0], uarmR: [-0.6, 0, -0.9], tail3: [0, 0.3, 0] }],
      [0.5, { spine: [0.3, 0, 0.1], chest: [0.25, 0, 0], head: [0.4, 0.3, 0.2], uarmL: [-0.4, 0, 0.6], uarmR: [-0.3, 0, -0.5], tail4: [0, -0.3, 0], tail5: [0, -0.3, 0] }],
      [0.9, { spine: [0.15, 0, 0.15], head: [0.2, 0.5, 0.3], uarmL: [0.2, 0, 1.0], uarmR: [0.3, 0, -1.1], farmL: [-0.4, 0, 0], handL: [0.5, 0, 0], tail5: [0, 0.3, 0], tail6: [0, 0.4, 0] }]],
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.1, rot: 1.3, lift: 0.08, slide: 0.06, t0: 0.38, t1: 0.75 }),
};

// ---- THE GAJASIHA: the elephant-lion, a lion's body (quadruped names) under an elephant's head (trunk1-3, ear_L/R).
// The trunk points down: -x curls it forward and up. Ears: -y fans the left ear out (+y the right). Idle: heavy breath,
// the trunk testing the air, the ears fanning. Strike: it rears with the trunk raised, drives the tusks down and in,
// then tosses its head to gore. Cast (the trumpet): reared, trunk high and curled, ears spread wide.
const trunkIdle = (P, t) => { add(P, 'trunk1', -0.05 + Math.sin(t * 0.7) * 0.08, 0, Math.sin(t * 0.5) * 0.12); add(P, 'trunk2', -0.1 + Math.sin(t * 0.7 - 0.6) * 0.14, 0, Math.sin(t * 0.5 - 0.5) * 0.12); add(P, 'trunk3', -0.15 + Math.sin(t * 0.7 - 1.2) * 0.2, 0, Math.sin(t * 0.5 - 1) * 0.14); const f = Math.sin(t * 1.6) * 0.5 + 0.5; add(P, 'ear_L', 0, -0.08 - f * 0.18, 0); add(P, 'ear_R', 0, 0.08 + f * 0.18, 0); };
SPECS.gajasiha = {
  impact: 0.44, lungeK: 0.07,
  follow: { neck2: [16, 0.5], head: [14, 0.45], jaw: [18, 0.32], trunk1: [10, 0.32], trunk2: [8, 0.28], trunk3: [7, 0.26], ear_L: [7, 0.25], ear_R: [7, 0.25], tail1: [7, 0.3], tail2: [6, 0.28], tail3: [5, 0.26], tail4: [4.5, 0.25] },
  idle(P, t, st) {
    const br = Math.sin(t * 1.1), sw = Math.sin(t * 0.45);
    add(P, 'spine3', br * 0.02); add(P, 'spine2', -br * 0.01, sw * 0.03); add(P, 'neck1', 0.02 + Math.sin(t * 0.5) * 0.03, Math.sin(t * 0.35) * 0.1); add(P, 'head', -0.03, Math.sin(t * 0.35 + 0.6) * 0.1, Math.sin(t * 0.3) * 0.05);
    add(P, 'jaw', 0.04 + talk(st, t, 0.3)); trunkIdle(P, t);
    for (let i = 1; i <= 4; i++) add(P, 'tail' + i, -0.05, Math.sin(t * 1.4 - i * 0.7) * 0.07 * i, 0);
  },
  gait(P, g, a) { for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, Math.sin(g + ph) * 0.45 * a); add(P, 'fore_L', -Math.max(0, Math.cos(g)) * 0.55 * a); add(P, 'fore_R', -Math.max(0, -Math.cos(g)) * 0.55 * a); add(P, 'shin_L', Math.max(0, -Math.cos(g)) * 0.4 * a); add(P, 'shin_R', Math.max(0, Math.cos(g)) * 0.4 * a); add(P, 'spine2', 0, 0, Math.sin(g) * 0.04 * a); add(P, 'trunk2', 0, 0, Math.sin(g + 1) * 0.15 * a); },
  clips: {
    attack: [[0, {}],
      [0.3, { _pos: [0, 0.04, -0.12], pelvis: [-0.08, 0, 0], neck1: [-0.3, 0, 0], head: [-0.15, 0, 0], jaw: [0.5, 0, 0], trunk1: [-0.7, 0, 0], trunk2: [-0.6, 0, 0], trunk3: [-0.6, 0, 0], ear_L: [0, -0.6, 0], ear_R: [0, 0.6, 0], farm_L: [-0.6, 0, 0], fore_L: [-0.7, 0, 0], thigh_L: [-0.3, 0, 0], thigh_R: [-0.3, 0, 0], shin_L: [0.3, 0, 0], shin_R: [0.3, 0, 0], tail1: [0.4, 0, 0] }],
      [0.42, { _pos: [0, -0.04, 0.42], pelvis: [0.05, 0, 0], neck1: [0.35, 0, 0], head: [0.25, 0, 0], jaw: [0.2, 0, 0], trunk1: [0.4, 0, 0], trunk2: [0.2, 0, 0], trunk3: [0.1, 0, 0], ear_L: [0, -0.3, 0], ear_R: [0, 0.3, 0], farm_L: [0.4, 0, 0], farm_R: [-0.5, 0, 0], fore_R: [-0.4, 0, 0], thigh_L: [0.4, 0, 0], thigh_R: [0.4, 0, 0] }],
      [0.5, { _pos: [0, 0.02, 0.48], neck1: [-0.25, 0, 0.1], head: [-0.25, 0.1, 0.15], trunk1: [-0.3, 0, 0.2], trunk2: [-0.3, 0, 0], jaw: [0.4, 0, 0] }],
      [0.8, { _pos: [0, 0, 0.25], neck1: [0.05, 0, 0], head: [0.05, -0.1, 0], trunk1: [0.1, 0, 0] }], [1.2, {}]],
    cast: [[0, {}], [0.32, { _pos: [0, 0.06, -0.05], pelvis: [-0.1, 0, 0], farm_L: [-0.7, 0, 0], fore_L: [-0.8, 0, 0], farm_R: [-0.5, 0, 0], fore_R: [-0.6, 0, 0], thigh_L: [-0.35, 0, 0], thigh_R: [-0.35, 0, 0], neck1: [-0.4, 0, 0], head: [-0.3, 0, 0], jaw: [0.7, 0, 0], trunk1: [-0.9, 0, 0], trunk2: [-0.8, 0, 0], trunk3: [-0.7, 0, 0], ear_L: [0, -0.8, 0], ear_R: [0, 0.8, 0], tail1: [0.5, 0, 0] }],
      [0.9, { _pos: [0, 0.03, 0], neck1: [-0.35, 0, 0], head: [-0.25, 0, 0], jaw: [0.6, 0, 0], trunk1: [-0.8, 0, 0], trunk2: [-0.7, 0, 0.15], trunk3: [-0.6, 0, 0.2], ear_L: [0, -0.7, 0], ear_R: [0, 0.7, 0] }], [1.3, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0.03, -0.14], spine2: [-0.1, 0.15, 0.08], neck1: [-0.2, 0.3, 0], head: [-0.3, 0.4, 0.2], jaw: [0.6, 0, 0], trunk1: [-0.4, 0, 0.3], trunk2: [-0.3, 0, 0.2], ear_L: [0, -0.6, 0], ear_R: [0, 0.6, 0], tail1: [0.4, 0, 0], thigh_L: [-0.25, 0, 0], thigh_R: [-0.25, 0, 0] }], [0.32, { head: [0.1, -0.1, 0] }], [0.65, {}]],
    die: [[0, {}], [0.15, { neck1: [-0.35, 0.3, 0], head: [-0.4, 0.4, 0.2], jaw: [0.7, 0, 0], trunk1: [-0.8, 0, 0], trunk2: [-0.6, 0, 0], ear_L: [0, -0.7, 0], ear_R: [0, 0.7, 0], thigh_L: [-0.2, 0, 0] }],
      [0.45, { farm_L: [0.5, 0, 0.2], farm_R: [0.5, 0, -0.2], thigh_L: [-0.6, 0, 0.3], thigh_R: [-0.6, 0, -0.3], neck1: [0.2, 0, 0], head: [0.3, 0, 0], jaw: [0.4, 0, 0], trunk1: [0.3, 0, 0.3] }],
      [0.8, { farm_L: [-0.3, 0, 0.3], farm_R: [0.3, 0, -0.3], fore_L: [-0.4, 0, 0], thigh_L: [-0.3, 0, 0.3], thigh_R: [0.3, 0, -0.3], neck1: [-0.2, 0.4, 0], head: [0.1, 0.3, 0.3], jaw: [0.45, 0, 0], trunk1: [0.2, 0, 0.6], trunk2: [0.3, 0, 0.4], trunk3: [0.2, 0, 0.3], ear_L: [0, 0.2, 0], tail1: [0.4, 0, 0], tail2: [0.3, 0, 0] }]],
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.12, rot: 1.38, lift: 0.08, slide: 0.05, t0: 0.32, t1: 0.66 }),
};

// ---- THE HASADILING: the elephant-headed bird, vast enough to carry off elephants: bird legs (thigh/shin/foot), the
// wings (wing1/wing2), an elephant's head and trunk. Idle: a slow mantle of the wings, the trunk swaying, a bird's
// crouch. Walk: a heavy stride with the head bobbing. Strike: it heaves the wings up, springs, and stamps a talon
// down under the down-beat as the trunk lashes. Cast (the storm of wings): one enormous beat. Death: it pitches over.
SPECS.hasadiling = {
  impact: 0.46, lungeK: 0.07,
  follow: { neck: [14, 0.45], head: [12, 0.42], jaw: [18, 0.32], trunk1: [9, 0.3], trunk2: [8, 0.28], trunk3: [7, 0.26], ear_L: [7, 0.25], ear_R: [7, 0.25], wing2L: [6, 0.3], wing2R: [6, 0.3], tail1: [6, 0.28] },
  idle(P, t, st) {
    const br = Math.sin(t * 0.95), beat = Math.sin(t * 0.6);
    add(P, 'chest', br * 0.03); add(P, 'spine', 0.03 + br * 0.01); add(P, 'neck', 0.04 + Math.sin(t * 0.5) * 0.03, Math.sin(t * 0.3) * 0.12); add(P, 'head', -0.04, Math.sin(t * 0.3 + 0.7) * 0.12, Math.sin(t * 0.4) * 0.05);
    add(P, 'jaw', 0.04 + talk(st, t, 0.3)); trunkIdle(P, t);
    wings(P, 0.05 + beat * 0.1, -0.06 + beat * 0.05, beat * 0.14, 0);
    add(P, 'tail1', 0.05 + Math.sin(t * 0.8) * 0.05, Math.sin(t * 0.5) * 0.08);
    add(P, 'thighL', -0.1, 0, 0.04); add(P, 'thighR', -0.1, 0, -0.04); add(P, 'shinL', 0.2); add(P, 'shinR', 0.2); add(P, 'footL', -0.1); add(P, 'footR', -0.1);
  },
  gait(P, g, a) {
    for (const [L, ph] of [['L', 0], ['R', Math.PI]]) { const s = Math.sin(g + ph), c = Math.max(0, Math.cos(g + ph)); add(P, 'thigh' + L, -s * 0.45 * a); add(P, 'shin' + L, c * 0.7 * a); add(P, 'foot' + L, -c * 0.4 * a); }
    add(P, 'hips', 0, Math.sin(g) * 0.06 * a, Math.sin(g) * 0.05 * a); add(P, 'neck', Math.cos(g * 2) * 0.06 * a); wings(P, (0.15 + Math.sin(g * 2) * 0.08) * a, 0.1 * a, Math.sin(g * 2 - 0.5) * 0.1 * a);
  },
  clips: {
    attack: [[0, {}],
      [0.3, { _pos: [0, -0.1, -0.1], hips: [0.15, 0, 0], chest: [-0.2, 0, 0], neck: [-0.15, 0, 0], head: [-0.25, 0, 0], jaw: [0.6, 0, 0], trunk1: [-0.8, 0, 0], trunk2: [-0.7, 0, 0], trunk3: [-0.5, 0, 0], ear_L: [0, -0.6, 0], ear_R: [0, 0.6, 0], ...W(0.75, 0.5, 0.5), thighL: [-0.5, 0, 0], thighR: [-0.5, 0, 0], shinL: [0.9, 0, 0], shinR: [0.9, 0, 0], footL: [-0.4, 0, 0], footR: [-0.4, 0, 0] }],
      [0.42, { _pos: [0, 0.3, 0.25], hips: [-0.15, 0, 0], chest: [0.2, 0, 0], head: [0.15, 0, 0], jaw: [0.3, 0, 0], trunk1: [0.5, 0, 0], trunk2: [0.3, 0, 0], ...W(-0.4, -0.7, -0.45), thighR: [-1.3, 0, 0], shinR: [0.3, 0, 0], footR: [0.6, 0, 0], thighL: [-0.4, 0, 0], shinL: [0.6, 0, 0] }],
      [0.5, { _pos: [0, 0.08, 0.4], chest: [0.25, 0, 0], head: [0.25, 0, 0], trunk1: [0.7, 0, 0.2], trunk2: [0.4, 0, 0.2], ...W(-0.3, -0.5, -0.3), thighR: [-0.7, 0, 0], shinR: [0.5, 0, 0] }],
      [0.85, { _pos: [0, -0.02, 0.18], chest: [0.08, 0, 0], trunk1: [0.1, 0, 0], ...W(-0.05, -0.15, -0.05) }], [1.25, {}]],
    cast: [[0, {}],
      [0.35, { _pos: [0, -0.08, 0], chest: [-0.2, 0, 0], head: [-0.35, 0, 0], jaw: [0.8, 0, 0], trunk1: [-0.9, 0, 0], trunk2: [-0.8, 0, 0], trunk3: [-0.7, 0, 0], ear_L: [0, -0.8, 0], ear_R: [0, 0.8, 0], ...W(0.85, 0.5, 0.55), thighL: [-0.4, 0, 0], thighR: [-0.4, 0, 0], shinL: [0.8, 0, 0], shinR: [0.8, 0, 0] }],
      [0.55, { _pos: [0, 0.4, 0.05], chest: [0.1, 0, 0], head: [-0.1, 0, 0], jaw: [0.5, 0, 0], trunk1: [-0.5, 0, 0], ...W(-0.45, -0.8, -0.55), thighL: [-0.3, 0, 0], thighR: [-0.2, 0, 0], shinL: [0.6, 0, 0], shinR: [0.5, 0, 0], footL: [0.6, 0, 0], footR: [0.6, 0, 0] }],
      [0.85, { _pos: [0, 0.18, 0], ...W(0.3, 0.1, 0.25), jaw: [0.3, 0, 0], trunk1: [-0.3, 0, 0] }], [1.3, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0.02, -0.14], spine: [-0.14, 0.1, 0.06], chest: [-0.22, 0.15, 0.08], neck: [-0.2, 0, 0], head: [-0.4, 0.35, 0.2], jaw: [0.8, 0, 0], trunk1: [-0.5, 0, 0.3], ear_L: [0, -0.6, 0], ear_R: [0, 0.6, 0], ...W(0.65, 0.35, 0.5) }], [0.35, { head: [0.1, -0.15, 0], ...W(0.15) }], [0.7, {}]],
    die: [[0, {}], [0.16, { chest: [-0.3, 0.2, 0], head: [-0.55, 0.3, 0.2], jaw: [1.0, 0, 0], trunk1: [-0.9, 0, 0], ...W(0.8, 0.4, 0.6) }],
      [0.5, { hips: [0.1, 0, 0], spine: [0.35, 0, 0.1], chest: [0.3, 0, 0], head: [0.45, 0.3, 0.2], jaw: [0.6, 0, 0], trunk1: [0.4, 0, 0.3], ...W(0.1, 0.3, -0.2, 0.2), thighL: [-0.8, 0, 0.1], thighR: [-0.6, 0, -0.1], shinL: [1.4, 0, 0], shinR: [1.2, 0, 0] }],
      [0.9, { spine: [0.2, 0, 0.15], chest: [0.15, 0.1, 0], head: [0.2, 0.5, 0.3], jaw: [0.5, 0, 0], trunk1: [0.3, 0, 0.6], trunk2: [0.3, 0, 0.4], ...W(-0.6, 0.4, -0.55, 0.5), thighL: [-0.4, 0, 0.2], shinL: [0.6, 0, 0], shinR: [0.4, 0, 0], tail1: [0.4, 0, 0] }]],
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.18, rot: 1.4, lift: 0.05, slide: 0.07, t0: 0.42, t1: 0.8 }),
};

// ---- THE WANON: the monkey soldier on the Limbo human names (+ jaw, tail1-3). Idle: a coiled, restless crouch, snapped
// glances, a bared-fang grimace now and then, the tail curling. Strike: a leaping flurry, left rake, right rake, the
// bite. Cast (the war-whoop): arms flung up, then he drums his chest. Death: he spins and sprawls.
SPECS.wanon = {
  impact: 0.36, lungeK: 0.12, props: human,
  follow: { head: [16, 0.45], jaw: [22, 0.32], handL: [12, 0.38], handR: [12, 0.38], tail1: [7, 0.28], tail2: [6, 0.26], tail3: [5, 0.24] },
  idle(P, t, st) {
    const br = Math.sin(t * 1.6), sw = Math.sin(t * 0.8), jerk = (k) => Math.sin(Math.floor(t * 1.1 + k) * 12.9898 + k) * 0.5;
    add(P, 'hips', 0.05, sw * 0.06); add(P, 'spine', 0.08 + br * 0.015); add(P, 'chest', 0.06 + br * 0.03, -sw * 0.05);
    add(P, 'neck', -0.08, jerk(0) * 0.3); add(P, 'head', -0.05 + jerk(3) * 0.1, jerk(1) * 0.35, jerk(2) * 0.15);
    add(P, 'jaw', 0.05 + Math.pow(Math.max(0, Math.sin(t * 0.9 + 1)), 10) * 0.55 + talk(st, t));
    add(P, 'uarmL', -0.25 + br * 0.04, 0, 0.15); add(P, 'farmL', -0.3); add(P, 'handL', 0.3); add(P, 'uarmR', -0.25 - br * 0.04, 0, -0.15); add(P, 'farmR', -0.35); add(P, 'handR', 0.3);
    add(P, 'thighL', -0.12, 0, 0.1); add(P, 'thighR', -0.12, 0, -0.1); add(P, 'shinL', 0.22); add(P, 'shinR', 0.22); add(P, 'footL', -0.1); add(P, 'footR', -0.1);
    for (let i = 1; i <= 3; i++) add(P, 'tail' + i, Math.sin(t * 1.2 - i * 0.7) * 0.08, Math.sin(t * 0.9 - i * 0.8) * 0.12, 0);
  },
  gait(P, g, a) { for (let i = 1; i <= 3; i++) add(P, 'tail' + i, 0.1 * a, Math.sin(g - i * 0.8) * 0.15 * a, 0); },
  clips: {
    attack: [[0, {}],
      [0.22, { _pos: [0, -0.08, -0.08], hips: [0.2, 0, 0], spine: [0.1, 0, 0], chest: [-0.1, 0.2, 0], head: [-0.2, 0, 0], jaw: [0.7, 0, 0], uarmL: [-2.2, 0, 0.4], farmL: [-0.6, 0, 0], uarmR: [-0.6, 0, -0.5], thighL: [-0.7, 0, 0], thighR: [-0.7, 0, 0], shinL: [1.1, 0, 0], shinR: [1.1, 0, 0], footL: [-0.4, 0, 0], footR: [-0.4, 0, 0], tail1: [0.4, 0, 0] }],
      [0.32, { _pos: [0, 0.25, 0.3], hips: [-0.1, -0.2, 0], chest: [0.25, -0.3, 0], head: [0.1, 0.2, 0], jaw: [0.9, 0, 0], uarmL: [-0.4, 0, 0.1], farmL: [-0.1, 0, 0], handL: [0.8, 0, 0], uarmR: [-2.0, 0, -0.4], farmR: [-0.6, 0, 0], thighL: [-1.0, 0, 0], thighR: [-0.6, 0, 0], shinL: [0.6, 0, 0], shinR: [1.0, 0, 0], tail1: [-0.4, 0, 0], tail2: [-0.3, 0, 0] }],
      [0.4, { _pos: [0, 0.08, 0.42], chest: [0.3, 0.3, 0], head: [0.2, -0.2, 0], jaw: [0, 0, 0], uarmL: [-0.9, 0, 0.4], uarmR: [-0.3, 0, -0.1], farmR: [-0.1, 0, 0], handR: [0.8, 0, 0], thighL: [-0.5, 0, 0], thighR: [-0.5, 0, 0], shinL: [0.6, 0, 0], shinR: [0.6, 0, 0] }],
      [0.7, { _pos: [0, -0.02, 0.2], chest: [0.1, 0, 0], jaw: [0.3, 0, 0], uarmL: [-0.4, 0, 0.2], uarmR: [-0.4, 0, -0.2], thighL: [-0.3, 0, 0], thighR: [-0.3, 0, 0], shinL: [0.4, 0, 0], shinR: [0.4, 0, 0] }], [1.0, {}]],
    cast: [[0, {}], [0.25, { chest: [-0.2, 0, 0], head: [-0.45, 0, 0], jaw: [1.0, 0, 0], uarmL: [-2.6, 0, 0.6], uarmR: [-2.6, 0, -0.6], farmL: [-0.3, 0, 0], farmR: [-0.3, 0, 0], tail1: [-0.5, 0, 0] }],
      [0.5, { chest: [0.1, 0, 0], head: [-0.2, 0, 0], jaw: [0.9, 0, 0], uarmL: [-0.9, 0, -0.3], uarmR: [-0.9, 0, 0.3], farmL: [-1.6, 0, 0], farmR: [-1.6, 0, 0] }],
      [0.62, { uarmL: [-1.1, 0, 0.1], uarmR: [-1.1, 0, -0.1], farmL: [-1.3, 0, 0], farmR: [-1.3, 0, 0], jaw: [0.9, 0, 0] }],
      [0.75, { uarmL: [-0.9, 0, -0.3], uarmR: [-0.9, 0, 0.3], farmL: [-1.6, 0, 0], farmR: [-1.6, 0, 0], jaw: [0.8, 0, 0] }], [1.2, {}]],
    hurt: [[0, {}], [0.1, { _pos: [0, 0.02, -0.14], spine: [-0.14, 0.1, 0.06], chest: [-0.22, 0.15, 0.08], neck: [-0.2, 0, 0], head: [-0.4, 0.35, 0.2], jaw: [0.8, 0, 0], uarmL: [-0.7, 0, 0.8], uarmR: [-0.5, 0, -0.7], tail1: [0.4, 0.3, 0] }], [0.35, { head: [0.1, -0.15, 0] }], [0.7, {}]],
    die: [[0, {}], [0.16, { chest: [-0.3, 0.3, 0], head: [-0.55, 0.3, 0.2], jaw: [1.0, 0, 0], uarmL: [-1.2, 0, 1.0], uarmR: [-0.7, 0, -0.9] }],
      [0.5, { hips: [0.1, 0.3, 0], spine: [0.35, 0, 0.1], chest: [0.3, 0, 0], head: [0.45, 0.3, 0.2], jaw: [0.6, 0, 0], thighL: [-0.8, 0, 0.1], thighR: [-0.6, 0, -0.1], shinL: [1.4, 0, 0], shinR: [1.2, 0, 0] }],
      [0.9, { spine: [0.2, 0, 0.15], chest: [0.15, 0.1, 0], head: [0.2, 0.5, 0.3], jaw: [0.5, 0, 0], thighL: [-0.4, 0, 0.2], shinL: [0.6, 0, 0], shinR: [0.4, 0, 0], uarmL: [0.2, 0, 1.0], uarmR: [0.3, 0, -1.2], tail1: [0.4, 0.4, 0], tail2: [0, 0.5, 0] }]],
  },
  death: (T, m, ctx) => fallSide(T, m, ctx, { drop: 0.16, rot: 1.42, lift: 0.04, slide: 0.08, t0: 0.38, t1: 0.74 }),
};

const H0 = { naga: 2.7, yaksha: 3.5, yak_rook: 3.6, kinnaree: 2.26, singha: 1.9, garuda: 2.7, krasue: 1.96, hera: 0.88, ratchasi: 3.0, maeng_bong: 1.3, suvannamaccha: 2.16, gajasiha: 2.63, hasadiling: 3.3, wanon: 1.98 };
/** a Thai creature api (createCreature shape); an empty shell that fills itself in if the model is still loading */
export function createThai(id, seed = 1) {
  if (DATA.has(FILE[id])) return createGeneric(spec(id), seed);
  const root = new THREE.Group(); root.name = id; let inner = null; const st = { t: 0, mode: 'idle', modeT: 0, dead: 0, deadT: 0, lunge: { value: 0 } };
  const h0 = H0[FILE[id]] ?? 2; // the shell promises this height; the model is scaled to keep that promise when it lands
  const api = { root, height: h0, st, mats: [], impactTime: 0.4, bones: {}, act(m) { inner?.act(m); }, talk(s) { inner?.talk(s); }, setWounds(v) { inner?.setWounds?.(v); }, update(dt) { inner?.update(dt); }, common() {}, own: (m) => m };
  load(FILE[id]).then((d) => { if (!d) return; inner = createGeneric(spec(id), seed); inner.root.scale.multiplyScalar(h0 / inner.height); for (const k of ['impactTime', 'attackTime', 'head', 'bones', 'st', 'mats']) api[k] = inner[k]; root.add(inner.root); });
  return api;
}
export { fallSide };
