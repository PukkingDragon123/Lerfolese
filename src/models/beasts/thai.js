// THE HIMMAPAN (Act II): the Thai temple bestiary, in two families.
// - The HUMANOIDS (yaksha, the Grandmaster's Rook yak_rook, ratchasi, wanon, kinnaree, garuda, suvannamaccha, krasue) are
//   built like the Greek humanoids: the Limbo human engine (limboBeast) in costume, with sculpted pixel-painted regalia
//   and lofted wings / bird legs / tails as attachments, LimboAnim motion and the battle's Flex ragdoll. Synchronous.
// - The ANIMALS (naga, singha, hera, maeng_bong, gajasiha, hasadiling) are still the Blender .glb models
//   (assets/models/thai/<file>.glb; the hosted build reads them from that folder's pack.b64.json / pack2.b64.json through
//   core/binfetch.js), their skin re-expressed on the beasts kit's world-aligned bones (createGeneric) and driven by the
//   keyed specs below. Loading is async: ensureThai(ids) before a battle; an animal asked for before its file arrives is
//   an empty shell that fills itself in when it lands.
import { THREE, K, createGeneric, fallSide, add, prop, asset, rigidSkinned, skinned } from './kit.js';
import { makeBones } from './rig.js';
import { hex, near, recolor, furTexel, limboBeast, mount } from './humanoid.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FILE = { naga: 'naga', singha: 'singha', gate_singha: 'singha', hera: 'hera', maeng_bong: 'maeng_bong', gajasiha: 'gajasiha', hasadiling: 'hasadiling' };
export const THAI_IDS = [...Object.keys(FILE), 'yaksha', 'yak_rook', 'ratchasi', 'wanon', 'kinnaree', 'garuda', 'suvannamaccha', 'krasue'];
const HUMAN = new Set(THAI_IDS.filter((id) => !(id in FILE)));
export const isThai = (id) => id in FILE || HUMAN.has(id);
/** load (once) the models for these ids; resolves when all are ready (non-Thai ids and the JS-built humanoids resolve at once) */
export function ensureThai(ids) { return Promise.all([].concat(ids || []).filter((id) => id in FILE).map((id) => load(FILE[id]))); }
export const thaiReady = (id) => HUMAN.has(id) || DATA.has(FILE[id]);
/** rest-pose geometry with welded normals, material and height: the arena casts its stone statues from it (a humanoid is baked from its JS model) */
export const thaiData = (id) => (HUMAN.has(id) ? statueOf(id) : DATA.get(FILE[id]) || null);
export { weldNormals };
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

// ---- wing poses for the glb animals that fly (hasadiling): wing1/wing2 L|R, world-aligned (+z lifts the left wing, -y sweeps it back)
const wings = (P, lift, sweep = 0, tip = 0, fold = 0) => { add(P, 'wing1L', 0, sweep, lift); add(P, 'wing1R', 0, -sweep, -lift); add(P, 'wing2L', fold, sweep * 0.4, tip); add(P, 'wing2R', fold, -sweep * 0.4, -tip); };
const W = (lift, sweep = 0, tip = 0, fold = 0) => ({ wing1L: [0, sweep, lift], wing1R: [0, -sweep, -lift], wing2L: [fold, sweep * 0.4, tip], wing2R: [fold, -sweep * 0.4, -tip] });

// ================================================================ ACT II, the deeper Himmapan (eight more)
const talk = (st, t, k = 0.35) => (st.talk > 0 ? Math.abs(Math.sin(t * 14)) * k : 0);
const flip = (T, m, ctx, c, r1 = 2.75) => { // rolled belly-up about its own body centre (c = centre height / model height)
  const u = ss(0.3, 0.72, T), r = u * r1 + (T > 0.72 ? Math.exp(-(T - 0.72) * 7) * Math.sin((T - 0.72) * 20) * 0.08 : 0), k = c * ctx.spec_h * ctx.sc;
  m.rotation.z = -r; m.position.x = -k * Math.sin(r); m.position.y = k * (1 - Math.cos(r)) - ss(0.08, 0.3, T) * (1 - u) * 0.05 * ctx.spec_h * ctx.sc;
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

// ================================================================ THE HIMMAPAN HUMANOIDS, on the Limbo human base
// Built exactly like the Greek humanoids (cyclops, harpy, siren, medusa): a Limbo body pushed through the engine's body
// parameters and repainted by a paint hook (skin dyed and weathered, garments re-woven as Thai silk with gilt hems), with
// sculpted pixel-painted attachments on the engine's bones (kit.js props: chada crowns, jewel collars, armlets, bangles,
// girdles, fangs, clubs, a beak, a muzzle, gilt nails) and lofted parts (wings, bird legs, tails), driven by LimboAnim's
// fluid human motion plus per-creature additive clips; the battle's Flex ragdoll takes the body on the killing blow.
const GOLDT = hex('#e0b24c');
const rgb = (n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
const gild = (sz) => (c, o, q, L) => { const C = K.cells3(c.x / sz, c.y / sz, c.z / sz); if (C[1] - C[0] < 0.05) K.tone(hex('#7a5422'), L - 0.08, o.col); }; // a few engraved lines, no glitter
const metal = (c, me, ro, fn) => ({ s: 'metal', c: hex(c), me, ro, patina: false, cav: 0.012, age: 0, fn });
const GILT = {
  gold: metal('#e4b650', 0.55, 0.34, gild(0.02)), goldD: metal('#a87a34', 0.5, 0.45), ruby: metal('#a8182c', 0.2, 0.14), emerald: metal('#167f50', 0.2, 0.14),
  lacq: { s: 'cloth', c: hex('#6a1a18'), folds: 0, cav: 0.012, age: 0.3 }, ink: { s: 'leather', c: hex('#221c1a'), cav: 0.012, age: 0.2 },
  ivory: { s: 'keratin', c: hex('#e4d4b0'), rings: 160, cav: 0.012 }, horn: { s: 'keratin', c: hex('#2a2224'), rings: 120, cav: 0.012 },
  beak: { s: 'keratin', c: hex('#d8a43a'), rings: 70, cav: 0.012, age: 0.3 }, beakD: { s: 'keratin', c: hex('#8a6428'), rings: 70, cav: 0.012 },
  muzzle: { s: 'skin', c: hex('#c49888'), cav: 0.012, age: 0.6 }, default: metal('#e4b650', 0.55, 0.34),
};
const gp = (key, fn, o = {}) => prop('thai:' + key, fn, GILT, { cell: 0.006, target: 2600, atlas: 192, maxChart: 0.02, ...o });
/** wear a prop drawn in body units around body-space point `at` on a Limbo bone (flip: mirrored for the right side) */
function wear(ctx, bone, A, at, { rot = null, s = 1, flip = false } = {}) {
  const m = K.mesh(A.geo, A.mat); m.scale.setScalar(ctx.sc * s); if (flip) m.scale.x *= -1; if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  const r = ctx.L.restOf(bone); mount(ctx, bone, m, { at: [(at[0] - r.x) * ctx.sc, (at[1] - r.y) * ctx.sc, (at[2] - r.z) * ctx.sc] }); return m;
}

// ---------------------------------------------------------------- the paint hook: dyed skin, Thai silk
/** Limbo paint hook: skin dyed and weathered, each garment re-woven as silk (gilt hem bands, an optional sparse gilt
 *  flower or lamellar scale pattern); fx(c, o, P, sk) may paint a skin texel itself (fur, feathers) and return true */
function thaiHook({ skin, age = 0.5, cloth = [], fx = null, tol = 0.13, dk = 0 }) {
  return (paint, P, spec) => {
    const sk = spec.skin;
    const wrap = (fn) => (c, o) => {
      fn(c, o);
      for (const g of cloth) if (near(o, g.ref, g.tol ?? 0.12)) return silk(c, o, g, P);
      if (!near(o, sk, tol)) return;
      if (fx && fx(c, o, P, sk)) return;
      recolor(o, skin, sk, dk, c, 'skin', age);
    };
    const out = { ...paint }; for (const k of ['body', 'skin', 'hand', 'head', 'ear', 'nose']) if (paint[k]) out[k] = wrap(paint[k]); out.acc = wrap(paint.acc || paint.body); out.shoe = wrap(paint.shoe || paint.body); return out;
  };
}
function silk(c, o, g, P) {
  const H = P.H; let col = g.col, add = 0;
  for (const h of g.hems(P)) { const d = Math.abs(c.y - h); if (d < 0.009 * H) { col = GOLDT; add = 0.06; break; } if (d < 0.014 * H) { col = g.alt; add = -0.04; } }
  if (col === g.col && g.motif) { const a = (Math.atan2(c.x, c.z) * 7) / Math.PI, b = c.y / (0.05 * H); const u = a - Math.floor(a), v = b - Math.floor(b); if (Math.abs(u - 0.5) < 0.1 && Math.abs(v - 0.5) < 0.1 && (Math.floor(a) + Math.floor(b)) & 1) { col = GOLDT; add = 0.02; } } // a sparse gilt flower, staggered
  if (col === g.col && g.scale) { const s = g.scale * H; const C = K.cells3(c.x / s, c.y / (s * 0.7), c.z / s); if (C[1] - C[0] < 0.07) add -= 0.14; else if (c.y / (s * 0.7) - C[3] > 0.2) add += 0.05; } // lamellar armour scales
  add += (K.vnoise(c.x * 34 / H, c.y * 7 / H, c.z * 34 / H) - 0.5) * 0.16 + ((Math.floor(c.x * 900 / H) + Math.floor(c.y * 900 / H)) & 1 ? 0.025 : -0.025); // drapery, weave
  recolor(o, col, g.ref, add + (g.dk ?? -0.15));
}
/** overlapping contour feathers in body space: a dark lower lip and a lit crest per feather */
const featherTexel = (c, o, col, ref, H, sz = 0.016, add = 0) => { const s = sz * H; const C = K.cells3(c.x / s, c.y / (s * 1.5), c.z / s); const dy = c.y / (s * 1.5) - C[3]; recolor(o, col, ref, add + (C[1] - C[0] < 0.07 && dy < 0 ? -0.3 : dy < -0.25 ? 0.1 : dy > 0.3 ? -0.06 : 0) + (K.vnoise(c.x * 140 / H, c.y * 30 / H, c.z * 140 / H) - 0.5) * 0.1); };
const feathered = (col, tip, below) => (c, o, P, sk) => { const H = P.H; if (c.y > below(P)) return false; featherTexel(c, o, c.y < P.kneeY + 0.07 * H ? tip : col, sk, H); return true; };

// ---------------------------------------------------------------- Thai regalia, sculpted in body units (a 1.75 Limbo body)
/** the chada crown: a skull cap and jewelled diadem, a brow flame, stacked bead-ringed tiers, the spire, ear flares */
const chada = ({ r, d, tiers = 5, tier = 0.03, spike = 0.14, cap = 0.07, flare = 1, gem = 'ruby', back = -0.004 }) => (S) => {
  S.blob([0, cap * 0.42, -0.006], [r * 1.02, cap, d], 'p', { k: 0.012, tag: 'gold' });
  S.blob([0, 0.01, 0], [r * 1.08, 0.018, d * 1.07], 'p', { k: 0.008, tag: 'goldD' });
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.4; S.blob([Math.sin(a) * r * 1.11, 0.012, Math.cos(a) * d * 1.1], [0.0095, 0.011, 0.007], 'p', { k: 0.003, tag: i % 2 ? 'gold' : gem, dir: [Math.sin(a), 0, Math.cos(a)] }); }
  S.chain([[0, 0.016, d * 1.07], [0, 0.06, d * 1.06], [0, 0.105, d * 0.88]], [0.02, 0.011, 0.002], 'p', { k: 0.005, tag: 'gold' }); // the brow flame (kranok)
  S.sym((s) => S.chain([[s * r * 0.6, 0.016, d * 0.98], [s * r * 0.76, 0.05, d * 0.9], [s * r * 0.78, 0.08, d * 0.74]], [0.014, 0.008, 0.002], 'p', { k: 0.004, tag: 'gold' }));
  let y = cap * 1.25, rr = r * 0.7;
  for (let i = 0; i < tiers; i++) {
    const z = back * i; S.blob([0, y, z], [rr, tier * 0.36, rr * 1.04], 'p', { k: 0.006, tag: 'gold' });
    S.limb([0, y, z], [0, y + tier, z + back], rr * 0.72, rr * 0.62, 'p', { k: 0.006, tag: 'goldD' });
    const n = Math.max(5, 11 - i * 2); for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2; S.blob([Math.sin(a) * rr * 0.96, y + tier * 0.15, z + Math.cos(a) * rr], [0.009, 0.009, 0.009], 'p', { k: 0.002, tag: j % 3 ? 'gold' : gem }); }
    y += tier; rr *= 0.8;
  }
  S.limb([0, y, back * tiers], [0, y + spike, back * tiers - 0.012], rr * 0.85, 0.0025, 'p', { k: 0.005, tag: 'gold' }); // the spire (yod)
  if (flare) S.sym((s) => { // the ear flares (krajang hu) and their pendants
    S.chain([[s * r * 0.98, -0.004, -0.006], [s * r * 1.2, 0.025, -0.04], [s * r * 1.32, 0.08 * flare, -0.07], [s * r * 1.22, 0.14 * flare, -0.055]], [0.017, 0.013, 0.008, 0.002], 'p', { k: 0.005, tag: 'gold' });
    S.limb([s * r * 1.04, -0.02, 0.004], [s * r * 1.1, -0.085, 0.014], 0.009, 0.004, 'p', { k: 0.003, tag: 'gold' }); S.blob([s * r * 1.1, -0.095, 0.014], [0.011, 0.015, 0.009], 'p', { k: 0.003, tag: gem });
  });
};
/** a broad jewel collar lying on the shoulders: a cord at the neck, a ring of gilt petals sloping down, a jewel at each tip, pendants in front */
const collar = ({ rx, rz, drop = 0.08, n = 15, w = 0.03, gem = 'ruby', ki = 0.45 }) => (S) => {
  const pt = (a, k) => [Math.sin(a) * rx * k, -((k - ki) / (1 - ki)) * drop * (0.75 + 0.25 * Math.cos(a)), Math.cos(a) * rz * k];
  const cord = []; for (let i = 0; i <= 18; i++) cord.push(pt(-2.4 + (i / 18) * 4.8, ki + 0.04)); S.chain(cord, cord.map(() => 0.008), 'p', { k: 0.003, tag: 'goldD' });
  for (let i = 0; i < n; i++) {
    const a = -2.3 + (i / (n - 1)) * 4.6; const p0 = pt(a, ki + 0.05), p1 = pt(a, 1); const dir = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]; const len = Math.hypot(...dir) / 2;
    S.blob(pt(a, (ki + 1.05) / 2), [w * 0.6, 0.009, len], 'p', { k: 0.004, tag: 'gold', dir, up: [0, 1, 0] });
    S.blob(pt(a, 0.97), [0.009, 0.009, 0.009], 'p', { k: 0.002, tag: i % 2 ? gem : 'emerald' });
    if (Math.abs(a) < 1.2 && i % 2 === 0) { const q = pt(a, 1.04); S.limb(q, [q[0], q[1] - 0.035, q[2] + 0.004], 0.006, 0.003, 'p', { k: 0.002, tag: 'gold' }); S.blob([q[0], q[1] - 0.042, q[2] + 0.004], [0.008, 0.011, 0.007], 'p', { k: 0.002, tag: gem }); }
  }
};
const armlet = ({ R, h = 0.012, fin = 1, gem = 'ruby' }) => (S) => { // an upper-arm band with a kranok fin on its outer (+x) side
  S.limb([0, -h, 0], [0, h, 0], R * 1.12, R * 1.1, 'p', { k: 0.004, tag: 'gold' });
  for (const y of [-h * 1.5, h * 1.5]) S.limb([0, y - 0.004, 0], [0, y + 0.004, 0], R * 1.16, R * 1.16, 'p', { k: 0.002, tag: 'goldD' });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5; S.blob([Math.sin(a) * R * 1.15, 0, Math.cos(a) * R * 1.15], [0.007, 0.008, 0.007], 'p', { k: 0.002, tag: i % 2 ? gem : 'gold' }); }
  if (fin) S.chain([[R * 1.08, 0.004, 0], [R * 1.34, 0.03 * fin, -0.004], [R * 1.26, 0.065 * fin, -0.01], [R * 1.08, 0.085 * fin, -0.008]], [0.012, 0.01, 0.006, 0.0015], 'p', { k: 0.004, tag: 'gold' });
};
const bangle = ({ R }) => (S) => { for (const y of [-0.012, 0.012]) S.limb([0, y - 0.008, 0], [0, y + 0.008, 0], R * 1.14, R * 1.14, 'p', { k: 0.003, tag: 'gold' }); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; S.blob([Math.sin(a) * R * 1.2, 0, Math.cos(a) * R * 1.2], [0.006, 0.006, 0.006], 'p', { k: 0.002, tag: i % 2 ? 'ruby' : 'goldD' }); } };
const girdle = ({ rx, rz, gem = 'ruby' }) => (S) => { // the jewelled belt over the sampot, a buckle, a fringe of drops
  S.blob([0, 0, 0], [rx, 0.022, rz], 'p', { k: 0.008, tag: 'gold' }); S.blob([0, -0.024, 0], [rx * 1.01, 0.008, rz * 1.01], 'p', { k: 0.004, tag: 'goldD' });
  S.box([0, -0.008, rz * 0.97], [0.04, 0.034, 0.01], 0.006, 'p', { k: 0.004, tag: 'gold' }); S.blob([0, -0.008, rz + 0.008], [0.014, 0.016, 0.008], 'p', { k: 0.003, tag: gem });
  for (let i = 0; i < 9; i++) { const a = -1.6 + (i / 8) * 3.2; if (Math.abs(a) < 0.3) continue; const p = [Math.sin(a) * rx * 1.01, -0.03, Math.cos(a) * rz * 1.01]; S.limb(p, [p[0], -0.065, p[2] * 1.02], 0.005, 0.003, 'p', { k: 0.002, tag: 'gold' }); S.blob([p[0], -0.07, p[2] * 1.02], [0.007, 0.01, 0.007], 'p', { k: 0.002, tag: i % 2 ? gem : 'gold' }); }
};
const apron = ({ len = 0.32, w = 0.06, gem = 'ruby' }) => (S) => { // the chai thong: a lacquered panel framed in gilt, a flame tip
  S.box([0, -len / 2, 0], [w, len / 2, 0.005], 0.004, 'p', { k: 0.003, tag: 'gold' }); S.box([0, -len / 2 + 0.004, 0.003], [w * 0.78, len / 2 - 0.018, 0.006], 0.003, 'p', { k: 0.002, tag: 'lacq' });
  S.blob([0, -len - 0.02, 0.002], [w * 0.8, 0.032, 0.006], 'p', { k: 0.004, tag: 'gold' }); S.limb([0, -len - 0.03, 0.002], [0, -len - 0.085, 0.006], w * 0.4, 0.002, 'p', { k: 0.003, tag: 'gold' });
  S.blob([0, -len * 0.22, 0.01], [0.014, 0.016, 0.008], 'p', { k: 0.003, tag: gem });
};
const fangs = ({ w = 0.026, len = 0.045, down = 0 }) => (S) => S.sym((s) => { // upturned tusks from the mouth corners (and fangs over the lip)
  S.chain([[s * w, -0.004, -0.01], [s * (w + 0.008), len * 0.5, 0.004], [s * (w + 0.004), len, -0.006]], [0.009, 0.006, 0.0015], 'p', { k: 0.003, tag: 'ivory' });
  if (down) S.chain([[s * w * 0.45, 0.004, -0.004], [s * w * 0.5, -down * 0.5, 0.006], [s * w * 0.45, -down, 0.002]], [0.006, 0.004, 0.001], 'p', { k: 0.002, tag: 'ivory' });
});
const gada = ({ len = 1.0, head = 1, shaft = 'lacq' }) => (S) => { // the temple guardian's club (along +Y from the grip)
  S.limb([0, -0.3, 0], [0, len * 0.62, 0], 0.024, 0.03, 'p', { k: 0.006, tag: shaft });
  for (const y of [-0.28, -0.1, 0.12, len * 0.35, len * 0.6]) S.limb([0, y - 0.014, 0], [0, y + 0.014, 0], 0.036, 0.036, 'p', { k: 0.004, tag: 'gold' });
  S.blob([0, -0.33, 0], [0.04, 0.035, 0.04], 'p', { k: 0.008, tag: 'gold' }); const y0 = len * 0.62, h = head;
  S.chain([[0, y0, 0], [0, y0 + 0.15 * h, 0], [0, y0 + 0.32 * h, 0]], [0.05 * h, 0.085 * h, 0.055 * h], 'p', { k: 0.012, tag: 'gold' });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; S.box([Math.sin(a) * 0.07 * h, y0 + 0.16 * h, Math.cos(a) * 0.07 * h], [0.012, 0.12 * h, 0.03 * h], 0.006, 'p', { k: 0.004, tag: i % 2 ? 'gold' : 'goldD', rot: [0, a, 0] }); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; S.blob([Math.sin(a) * 0.05 * h, y0 + 0.01, Math.cos(a) * 0.05 * h], [0.012, 0.012, 0.012], 'p', { k: 0.003, tag: i % 2 ? 'ruby' : 'emerald' }); }
  S.chain([[0, y0 + 0.32 * h, 0], [0, y0 + 0.4 * h, 0], [0, y0 + 0.52 * h, 0]], [0.04 * h, 0.03 * h, 0.003], 'p', { k: 0.006, tag: 'gold' });
};
const nails = ({ len = 0.05, tag = 'gold' }) => (S) => { for (const z of [-0.018, -0.006, 0.006, 0.018]) S.chain([[0, 0.006, z], [-0.006, -len * 0.5, z * 1.05], [-0.02, -len, z * 1.1]], [0.0065, 0.0045, 0.001], 'p', { k: 0.002, tag }); }; // long nails curling to the palm (-x)
function beak(S) { // the Garuda's hooked beak over the nose and mouth, a gilt cere, cheek flames
  S.chain([[0, 0.03, -0.03], [0, 0.02, 0.025], [0, -0.01, 0.07], [0, -0.05, 0.085], [0, -0.075, 0.06]], [0.036, 0.03, 0.022, 0.012, 0.002], 'p', { k: 0.008, tag: 'beak' });
  S.chain([[0, -0.035, -0.01], [0, -0.05, 0.03], [0, -0.058, 0.05]], [0.026, 0.017, 0.004], 'p', { k: 0.006, tag: 'beakD' });
  S.blob([0, 0.03, -0.012], [0.042, 0.024, 0.032], 'p', { k: 0.008, tag: 'gold' });
  S.sym((s) => { S.blob([s * 0.013, 0.02, 0.022], [0.005, 0.004, 0.007], 'p', { k: 0.002, tag: 'ink' }); S.chain([[s * 0.04, 0.0, -0.025], [s * 0.075, 0.02, -0.06], [s * 0.085, 0.06, -0.08]], [0.012, 0.008, 0.002], 'p', { k: 0.003, tag: 'gold' }); });
}
function muzzle(S) { // the monkey soldier's muzzle: a jutting mouth, nostrils, fangs over the lip
  S.blob([0, 0.0, 0.02], [0.05, 0.034, 0.04], 'p', { k: 0.012, tag: 'muzzle' }); S.blob([0, -0.03, 0.012], [0.04, 0.018, 0.032], 'p', { k: 0.008, tag: 'muzzle' });
  S.box([0, -0.012, 0.05], [0.038, 0.003, 0.012], 0.002, 'p', { k: 0.003, tag: 'ink', sub: true });
  S.sym((s) => { S.blob([s * 0.012, 0.022, 0.055], [0.006, 0.005, 0.004], 'p', { k: 0.002, tag: 'ink' }); S.chain([[s * 0.022, -0.008, 0.05], [s * 0.024, -0.03, 0.052], [s * 0.022, -0.042, 0.048]], [0.006, 0.004, 0.001], 'p', { k: 0.002, tag: 'ivory' }); });
}
/** crown, collar, armlets, bangles, girdle and apron on a Limbo body (o: sizes, and which pieces) */
function regalia(ctx, id, o) {
  const { P, L } = ctx;
  if (o.crown) wear(ctx, 'head', gp(id + '-chada', chada({ r: P.hw * (o.crown.rk ?? 1.04), d: P.hd * (o.crown.dk ?? 1.0), ...o.crown }), { cell: 0.0055, target: 3600, atlas: 256 }), [0, P.browY + (o.crown.y ?? 0.016), P.hcz]);
  if (o.collar) wear(ctx, 'chest', gp(id + '-collar', collar(o.collar), { cell: 0.0055, target: 2800, atlas: 192 }), [0, P.neckBase - (o.collar.y ?? 0.004), o.collar.z ?? -0.006]);
  for (const [s, Ls] of [[1, 'L'], [-1, 'R']]) {
    if (o.arm) { const r = L.restOf('uarm' + Ls); wear(ctx, 'uarm' + Ls, gp('armlet' + o.arm.toFixed(3), armlet({ R: o.arm })), [r.x, r.y - 0.075, r.z], { flip: s < 0 }); }
    if (o.wrist) { const r = L.restOf('hand' + Ls); wear(ctx, 'farm' + Ls, gp('bangle' + o.wrist.toFixed(3), bangle({ R: o.wrist })), [r.x, r.y + 0.035, r.z], { flip: s < 0 }); }
  }
  if (o.girdle) wear(ctx, 'hips', gp(id + '-girdle', girdle(o.girdle)), [0, o.girdle.y ?? P.hipY + 0.03, o.girdle.z ?? 0]);
  if (o.apron) wear(ctx, 'hips', gp(id + '-apron', apron(o.apron)), [0, o.apron.y ?? P.hipY + 0.005, o.apron.z], { rot: [-0.1, 0, 0] });
}

// ---------------------------------------------------------------- wings, bird legs, tail fans (lofted, on their own bones)
const add3l = (a, d, l, dy) => { const n = Math.hypot(...d); return [a[0] + (d[0] / n) * l, a[1] + (d[1] / n) * l + dy * l, a[2] + (d[2] / n) * l]; };
const feather = (a, dir, len, w, ref = [0, 1, 0]) => new K.Loft(10, 6).set(K.curve([a, add3l(a, dir, len * 0.5, -0.02), add3l(a, dir, len, -0.05)]), (t) => [w * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * 0.9 + 0.004, 0.005], { ref: (t, n) => n.set(ref[0], ref[1], ref[2]) }).geo;
const thaiFeather = (key, base, mid, tip) => K.uvMat('thai-feather-' + key, 32, 128, (u, v, o) => {
  const shaft = Math.abs(u - 0.5) < 0.035, barb = Math.sin(v * 70 + Math.abs(u - 0.5) * 30) > 0.8, gilt = v > 0.84 && v < 0.89;
  K.tone(gilt ? GOLDT : v > 0.78 ? hex(tip) : v > 0.5 ? hex(mid) : hex(base), K.band(0.5 + Math.cos(u * 6.28) * 0.12 + (shaft ? 0.18 : 0) + (barb ? -0.1 : 0) + (gilt ? 0.08 : 0)), o.col); if (gilt) { o.me = 0.7; o.ro = 0.3; }
});
const WING = (s, L, sp) => [['w1' + L, 'wroot', [0.14 * s, 0.17, -0.1]], ['w2' + L, 'w1' + L, [0.42 * s * sp, 0.3, -0.16]], ['w3' + L, 'w2' + L, [0.74 * s * sp, 0.3, -0.12]]];
/** a pair of feathered wings on their own bones, mounted on the back of the chest (k: size) */
function wingPair(ctx, mat, sp = 1, k = 1) {
  const wg = new THREE.Group(); mount(ctx, 'chest', wg, { at: [0, 0, -0.02 * ctx.sc] }); wg.scale.setScalar(k);
  const B = makeBones([['wroot', null, [0, 0, 0]], ...WING(1, '_L', sp), ...WING(-1, '_R', sp)]); const parts = []; const lerp = (a, b, q) => a.map((x, i) => x + (b[i] - x) * q);
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
    const w1 = B.map['w1' + L].userData.rest.toArray(), w2 = B.map['w2' + L].userData.rest.toArray(), w3 = B.map['w3' + L].userData.rest.toArray(), tip = [1.0 * s * sp, 0.22, -0.12];
    for (let i = 0; i < 11; i++) { const q = i / 10; parts.push([feather(lerp(w3, tip, q), [s * (0.25 + q * 0.9), -0.2, -1 + q * 0.6], 0.58 - Math.abs(q - 0.5) * 0.18, 0.06), 'w3' + L]); }
    for (let i = 0; i < 10; i++) { const q = i / 9; parts.push([feather(lerp(w2, w3, q), [s * 0.18, -0.25, -1], 0.47, 0.06), 'w2' + L]); }
    for (let i = 0; i < 9; i++) { const q = i / 8; const a = lerp(w1, w3, q); a[1] += 0.02; parts.push([feather(a, [s * 0.1, -0.12, -1], 0.24, 0.05), q < 0.5 ? 'w2' + L : 'w3' + L]); }
    parts.push([new K.Loft(10, 8).set(K.curve([w1, w2, w3, tip]), (t) => 0.05 * (1 - t * 0.7)).geo, 'w2' + L]);
  }
  rigidSkinned(B, parts, mat, wg); return B.map;
}
/** wing motion: a slow mantle (rate, k), raised for the wind-up and swept down on the strike, flung open when hit, slack in death */
function flap(W, t, st, k = 1, rate = 4.6) {
  const at = st.mode === 'attack' || st.mode === 'cast' ? st.modeT : -1; const fl = Math.sin(t * rate) * k; const dead = st.dead > 0 ? Math.min(1, st.deadT / 0.5) : 0;
  const raise = at >= 0 && at < 0.32 ? Math.sin((at / 0.32) * Math.PI * 0.5) : 0, sweep = at >= 0.32 && at < 0.6 ? 1 : 0, hurt = st.mode === 'hurt' ? Math.exp(-st.modeT * 5) : 0;
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
    W['w1' + L].rotation.set(0, (-0.3 - sweep * 0.5) * s, ((0.1 + fl * 0.5) * (1 - dead) + raise * 0.9 - sweep * 0.3 + hurt * 0.6 + dead * 0.6) * s);
    W['w2' + L].rotation.set(0, 0.25 * s, (-0.1 - fl * 0.22 * (1 - dead) - sweep * 0.3) * s); W['w3' + L].rotation.set(0, 0.2 * s, (-0.1 - fl * 0.18 * (1 - dead)) * s);
  }
}
/** scaled bird legs below the knee (the engine's shins are severed), hooked talons, a gilt anklet */
function birdLegs(ctx, col, talon, k = 1) {
  const lm = K.uvMat('thai-bleg-' + col, 32, 64, (u, v, o) => { const C = K.cells2(u * 8, v * 18); K.tone(hex(col), K.band(0.5 + Math.cos(u * 6.28) * 0.15 + (C[1] - C[0] < 0.1 ? -0.2 : 0)), o.col); });
  const tm = K.uvMat('thai-btal-' + talon, 16, 32, (u, v, o) => K.tone(hex(talon), K.band(0.5 + Math.cos(u * 6.28) * 0.25 + v * 0.1), o.col)); const out = [];
  for (const b of ['shinL', 'shinR']) {
    const g = new THREE.Group(); mount(ctx, b, g); g.scale.setScalar(k); const crv = K.curve([[0, 0, 0], [0, -0.12, 0.05], [0, -0.26, -0.06], [0, -0.4, -0.01], [0, -0.46, 0.04]]);
    const leg = K.skinnedLoft(18, 8, crv, (t) => { const r = t < 0.3 ? 0.055 - t * 0.08 : 0.03 - (t - 0.3) * 0.012; return [r, r]; }, {}, 3, g, lm); out.push(leg.bones);
    const toes = new THREE.Group(); const f = crv(1, new THREE.Vector3()); toes.position.copy(f).multiplyScalar(-1); leg.bones[3].add(toes);
    for (const a of [-0.45, 0, 0.45]) toes.add(K.mesh(new K.Loft(6, 5).set(K.curve([[f.x, f.y, f.z], [f.x + Math.sin(a) * 0.07, f.y - 0.025, f.z + 0.08], [f.x + Math.sin(a) * 0.11, f.y - 0.07, f.z + 0.12]]), (t) => 0.016 * (1 - t) + 0.002).geo, tm));
    toes.add(K.mesh(new K.Loft(6, 5).set(K.curve([[f.x, f.y, f.z], [f.x, f.y - 0.02, f.z - 0.07], [f.x, f.y - 0.06, f.z - 0.1]]), (t) => 0.014 * (1 - t) + 0.002).geo, tm));
    const A = gp('bangle0.045', bangle({ R: 0.045 })); const an = K.mesh(A.geo, A.mat); an.position.set(0, -0.07, 0.025); g.add(an);
  }
  return out;
}
const legRest = (legs) => legs.forEach((bs) => bs.forEach((b, i) => b.rotation.set(i === 1 ? -0.2 : i === 2 ? 0.5 : 0, 0, 0)));
/** a fan of long tail feathers behind the hips (k: size) */
function tailFan(ctx, mat, { n = 7, len = 0.6, w = 0.06, spread = 1.0, k = 1, y = 0 } = {}) {
  const B = makeBones([['fan', null, [0, 0, 0]]]); const parts = [];
  for (let i = 0; i < n; i++) { const f = (i / (n - 1) - 0.5) * spread; parts.push([feather([Math.sin(f) * 0.03, 0, 0], [Math.sin(f) * 0.75, -0.5, -1], len * (1 - Math.abs(f) * 0.3), w), 'fan']); }
  const g = new THREE.Group(); rigidSkinned(B, parts, mat, g); g.scale.setScalar(k); const P = ctx.P, r = ctx.L.restOf('hips');
  mount(ctx, 'hips', g, { at: [0, (P.pelvisY + y - r.y) * ctx.sc, (-P.hipsZ * 0.85 - r.z) * ctx.sc] }); return g;
}

// ================================================================ the eight
// ---- THE YAKSHA / YAK PRANG (the Grandmaster's Rook): a temple-gate giant. A green (the Rook: indigo) Limbo giant in a
// lamellar tunic and a sampot with gilt hems, the tall chada crown, upturned tusks, a jewel collar, armlets, a girdle
// and its chai thong, and a gilt gada club. Animation: the engine's overhead strike (the club smash), a wide stance.
const YAK_CLIPS = {
  attack: [[0, {}], [0.3, { _pos: [0, -0.05, -0.08], hips: [0, 0.12, 0] }], [0.45, { _pos: [0, -0.08, 0.16], hips: [0.04, -0.14, 0] }], [0.8, { _pos: [0, -0.03, 0.06] }], [1.25, {}]],
  cast: [[0, {}], [0.35, { chest: [-0.16, 0, 0], neck: [-0.1, 0, 0], head: [-0.3, 0, 0], uarmL: [-0.5, 0, 0.3] }], [0.95, { chest: [-0.12, 0, 0], head: [-0.25, 0, 0], uarmL: [-0.45, 0, 0.28] }], [1.35, {}]], // the roar
};
const yakshaOf = (id, o) => (seed = 1) => limboBeast({
  id, height: o.h, chest: o.chest, blood: [0.12, 0.004, 0.006], speed: 0.78, sway: 0.75, impact: 0.45, attack: 'attack', expr: 'angry', angry: 'angry', clips: YAK_CLIPS,
  app: { skin: o.skin, hair: 0x121010, hairStyle: 'bald', build: 'heavy', age: 0.6, nose: 2, ears: 2, mouth: 1, brows: 1, eyeColor: o.eye, height: 1 },
  outfit: { torso: { tex: 'c_sweater', color: o.tunic, sleeve: 'short' }, legs: { tex: 'c_skirt', color: o.skirt }, legsKind: 'skirt' },
  overrides: { eyeW: 1.25, eyeH: 1.2, hairVolume: 0.4 },
  hook: thaiHook({ skin: hex(o.skinC), age: 0.75, dk: -0.1, cloth: [
    { ref: rgb(o.tunic), col: rgb(o.tunic), alt: hex(o.alt), hems: (P) => [P.hipY + 0.02 * P.H, P.elbowY + 0.06 * P.H], scale: 0.022 },
    { ref: rgb(o.skirt), col: rgb(o.skirt), alt: hex(o.alt), hems: (P) => [P.kneeY + 0.035 * P.H, P.kneeY + 0.075 * P.H], motif: true }] }),
  build(ctx) {
    const { P, sc } = ctx;
    regalia(ctx, id, { crown: { tiers: o.tiers, tier: 0.032, spike: o.spike, gem: o.gem }, collar: { rx: 0.16, rz: 0.125, drop: 0.09, w: 0.034, gem: o.gem }, arm: 0.048, wrist: 0.031, girdle: { rx: 0.182, rz: 0.158, gem: o.gem }, apron: { len: 0.3, w: 0.06, gem: o.gem, z: 0.172 } });
    wear(ctx, 'head', gp('yak-fangs', fangs({ w: 0.025, len: 0.05, down: 0.018 }), { cell: 0.004, target: 800, atlas: 64 }), [0, P.mouthY, P.zf - 0.016]);
    const G = gp(id + '-gada', gada({ len: o.club, head: o.head, shaft: o.shaft }), { cell: 0.009, target: 3000, atlas: 192 }); const cm = K.mesh(G.geo, G.mat); cm.scale.setScalar(sc); cm.rotation.x = Math.PI / 2; mount(ctx, 'handR', cm, { at: [0, -0.075 * sc, 0.012 * sc] });
  },
  pose(add, t, st, ctx) { add('spine', 0.05); add('neck', 0.1); add('head', -0.08); add('uarmL', 0, 0, 0.22); add('uarmR', 0, 0, -0.18); add('thighL', 0, 0, 0.07); add('thighR', 0, 0, -0.07); if (ctx.anim.mode === 'idle') { add('farmR', -0.75); add('handR', 0.45); add('farmL', -0.2); } },
}, seed);
const createYaksha = yakshaOf('yaksha', { h: 3.5, chest: [1.2, 1.05, 1.15], skin: 0x2f6a50, skinC: '#285a46', eye: 0xd83020, tunic: 0x7a2a22, skirt: 0x2a3c5e, alt: '#3a120e', tiers: 5, spike: 0.14, gem: 'ruby', club: 1.0, head: 1, shaft: 'lacq' });
const createYakRook = yakshaOf('yak_rook', { h: 3.6, chest: [1.24, 1.06, 1.18], skin: 0x2c3868, skinC: '#2a3464', eye: 0xf0c020, tunic: 0x1e4632, skirt: 0x6a1c1a, alt: '#0e2418', tiers: 7, spike: 0.18, gem: 'emerald', club: 1.1, head: 1.2, shaft: 'ink' });

// ---- THE RATCHASI: the ogress. A gaunt rust-red Limbo giantess, wild black hair, a low chada tiara, fangs up and down,
// long gilt dancer's nails, a jewel collar over a green bandeau, a plum sampot. Hunched, peering, claws held up; her
// strike is the engine's double lash (both arms) with a hunched lunge.
const RAT_CLIPS = { attack: [[0, {}], [0.3, { _pos: [0, -0.04, -0.08], head: [-0.15, 0, 0], handL: [-0.4, 0, 0], handR: [-0.4, 0, 0] }], [0.45, { _pos: [0, -0.08, 0.22], chest: [0.15, 0, 0], handL: [0.6, 0, 0], handR: [0.6, 0, 0] }], [0.8, { _pos: [0, -0.03, 0.08] }], [1.2, {}]] };
const createRatchasi = (seed = 1) => limboBeast({
  id: 'ratchasi', height: 3.0, chest: [1.08, 1.02, 1.06], blood: [0.12, 0.004, 0.006], speed: 0.85, sway: 1.0, impact: 0.42, attack: 'strike', expr: 'grin', angry: 'angry', clips: RAT_CLIPS,
  app: { skin: 0x8a4030, hair: 0x0e0c0e, hairStyle: 'long', build: 'wiry', bodyShape: 1, age: 0.8, eyeColor: 0xe0c020, mouth: 3, face: 6, brows: 1, nose: 2, height: 1 },
  outfit: { torso: { tex: 'c_bandeau', color: 0x2a4a34 }, legs: { tex: 'c_skirt', color: 0x3e1a30 }, legsKind: 'skirt' },
  overrides: { hairVolume: 1.9, eyeW: 1.35, eyeH: 1.3, makeup: { liner: 1, lash: 0, shadow: [90, 30, 20] }, lipstick: 0x3a0a10 },
  hook: thaiHook({ skin: hex('#7e3a2c'), age: 0.9, dk: -0.06, cloth: [
    { ref: rgb(0x2a4a34), col: rgb(0x2a4a34), alt: hex('#123020'), hems: (P) => [P.bustY - 0.022 * P.H] },
    { ref: rgb(0x3e1a30), col: rgb(0x3e1a30), alt: hex('#1a0a14'), hems: (P) => [P.kneeY + 0.035 * P.H], motif: true, dk: -0.28 }] }),
  build(ctx) {
    const { P } = ctx;
    regalia(ctx, 'ratchasi', { crown: { tiers: 2, tier: 0.03, spike: 0.08, cap: 0.06, flare: 0.8, rk: 1.16, dk: 1.1, y: 0.02 }, collar: { rx: 0.14, rz: 0.11, drop: 0.08, w: 0.03 }, arm: 0.04, wrist: 0.027, girdle: { rx: 0.16, rz: 0.13, y: P.hipY + 0.06 } });
    wear(ctx, 'head', gp('rat-fangs', fangs({ w: 0.028, len: 0.075, down: 0.042 }), { cell: 0.004, target: 800, atlas: 64 }), [0, P.mouthY, P.zf - 0.014]);
    const N = gp('nails-gold', nails({ len: 0.07, tag: 'gold' }), { cell: 0.004, target: 700, atlas: 64 }); for (const [b, s] of [['fing2L', 1], ['fing2R', -1]]) { const r = ctx.L.restOf(b); wear(ctx, b, N, [r.x, r.y - 0.035, r.z], { flip: s < 0 }); }
  },
  pose(add, t, st, ctx) {
    add('spine', 0.2); add('chest', 0.1); add('neck', 0.22); add('head', -0.2, Math.sin(t * 0.4) * 0.12); add('thighL', -0.08, 0, 0.06); add('thighR', -0.08, 0, -0.06); add('shinL', 0.16); add('shinR', 0.16); add('footL', -0.08); add('footR', -0.08);
    if (ctx.anim.mode === 'idle') { const c = Math.max(0, Math.sin(t * 1.4)); add('uarmL', -0.35, 0, 0.26); add('farmL', -1.0 - c * 0.15); add('handL', 0.35 + c * 0.25); add('uarmR', -0.32, 0, -0.28); add('farmR', -0.95 - (1 - c) * 0.15); add('handR', 0.35 + (1 - c) * 0.25); } // claws held up, curling
  },
}, seed);

// ---- THE WANON: the monkey soldier. A wiry Limbo body under white fur (a bare mauve face and palms), a jutting fanged
// muzzle, a small three-tier crown, a green sleeveless jacket and red breeches with gilt hems, a long curling tail.
// Restless crouch; the strike is a leaping double rake.
const WAN_CLIPS = {
  attack: [[0, {}], [0.22, { _pos: [0, -0.08, -0.08], thighL: [-0.6, 0, 0], thighR: [-0.6, 0, 0], shinL: [1.0, 0, 0], shinR: [1.0, 0, 0], footL: [-0.3, 0, 0], footR: [-0.3, 0, 0] }],
    [0.36, { _pos: [0, 0.3, 0.32], thighL: [-0.9, 0, 0], thighR: [-0.5, 0, 0], shinL: [0.6, 0, 0], shinR: [1.0, 0, 0] }], [0.46, { _pos: [0, 0.06, 0.42] }],
    [0.75, { _pos: [0, -0.02, 0.18], thighL: [-0.3, 0, 0], thighR: [-0.3, 0, 0], shinL: [0.4, 0, 0], shinR: [0.4, 0, 0] }], [1.0, {}]],
  cast: [[0, {}], [0.5, { farmL: [-1.4, 0, 0], farmR: [-1.4, 0, 0] }], [0.62, { farmL: [-1.0, 0, 0], farmR: [-1.0, 0, 0] }], [0.75, { farmL: [-1.4, 0, 0], farmR: [-1.4, 0, 0] }], [1.2, {}]], // the war-whoop, drumming the chest
};
const FUR_W = hex('#d9d3c6');
const wanonFur = (c, o, P, sk) => {
  const H = P.H, face = (c.mat === 'head' || c.mat === 'nose') && c.nz > 0.4 && c.y < P.browY + 0.014 * H && c.y > P.chin - 0.01 * H && Math.abs(c.x) < 0.062 * H;
  if (face) { recolor(o, hex('#b88a84'), sk, 0, c, 'skin', 0.6); return true; }
  if (c.mat === 'hand' && c.nx * Math.sign(c.x || 1) < -0.2) { recolor(o, hex('#6a5450'), sk, 0); return true; } // bare palms
  furTexel(c, o, FUR_W, sk, H, 0.01, (c.ny < -0.3 ? -0.12 : 0) + (K.vnoise(c.x * 60 / H, c.y * 14 / H, c.z * 60 / H) - 0.5) * 0.25 - 0.06); return true;
};
const createWanon = (seed = 1) => limboBeast({
  id: 'wanon', height: 1.98, chest: [1.06, 1.02, 1.04], blood: [0.12, 0.004, 0.006], speed: 1.15, sway: 1.3, impact: 0.42, attack: 'strike', expr: 'grin', angry: 'angry', clips: WAN_CLIPS,
  app: { skin: 0xd0c8bc, hair: 0xe8e4dc, hairStyle: 'buzz', build: 'wiry', age: 0.35, eyeColor: 0xd8a020, mouth: 3, ears: 2, nose: 1, brows: 1, height: 1 },
  outfit: { torso: { tex: 'c_sweater', color: 0x2a5a3a, sleeve: 'none' }, legs: { tex: 'c_shorts', color: 0x7a2420 }, legsKind: 'shorts' }, overrides: { hairVolume: 0.6 },
  hook: thaiHook({ skin: FUR_W, age: 0.4, fx: wanonFur, cloth: [
    { ref: rgb(0x2a5a3a), col: rgb(0x2a5a3a), alt: hex('#123a20'), hems: (P) => [P.hipY + 0.02 * P.H, P.bustY - 0.03 * P.H], scale: 0.02 },
    { ref: rgb(0x7a2420), col: rgb(0x7a2420), alt: hex('#3a0c0c'), hems: (P) => [P.kneeY + 0.16 * P.H], motif: true }] }),
  hover: () => -0.035,
  build(ctx) {
    const { P, L } = ctx;
    regalia(ctx, 'wanon', { crown: { tiers: 3, tier: 0.026, spike: 0.1, cap: 0.06, flare: 0.6, rk: 1.06, dk: 1.02 }, collar: { rx: 0.13, rz: 0.1, drop: 0.07, w: 0.026, n: 13 }, arm: 0.036, wrist: 0.025 });
    wear(ctx, 'head', gp('wanon-muzzle', muzzle, { cell: 0.004, target: 1200, atlas: 96 }), [0, P.mouthY + 0.008, P.zf - 0.022]);
    const fm = K.uvMat('wanon-fur', 64, 128, (u, v, o) => K.fur2(u, v, o, FUR_W, 12, 7, 0.52)); const tg = new THREE.Group(); L.attach(tg, 'hips'); const ty = P.pelvisY - 0.02, tz = -P.hipsZ * 0.92;
    ctx.vars.tail = K.skinnedLoft(20, 10, K.curve([[0, ty, tz], [0, ty - 0.08, tz - 0.12], [0.02, ty - 0.06, tz - 0.32], [0.03, ty + 0.1, tz - 0.46], [0, ty + 0.3, tz - 0.44], [-0.04, ty + 0.38, tz - 0.33]]), (t) => { const r = 0.022 - t * 0.011; return [r, r]; }, { ref: (t, n) => n.set(1, 0, 0) }, 5, tg, fm).bones;
  },
  pose(add, t, st, ctx) {
    const jerk = (k) => Math.sin(Math.floor(t * 1.1 + k) * 12.9898 + k) * 0.5; add('spine', 0.1); add('chest', 0.05); add('neck', -0.06, jerk(0) * 0.25); add('head', jerk(3) * 0.08, jerk(1) * 0.3, jerk(2) * 0.12);
    add('thighL', -0.25, 0, 0.08); add('thighR', -0.25, 0, -0.08); add('shinL', 0.45); add('shinR', 0.45); add('footL', -0.2); add('footR', -0.2);
    if (ctx.anim.mode === 'idle') { add('uarmL', -0.2, 0, 0.12); add('farmL', -0.35); add('uarmR', -0.2, 0, -0.12); add('farmR', -0.4); }
  },
  update(dt, ctx, t) { const st = ctx.st, a = st.mode === 'attack' ? Math.exp(-st.modeT * 2) : 0; ctx.vars.tail.forEach((b, k) => { b.rotation.z = Math.sin(t * 1.6 - k * 0.7) * (0.1 + k * 0.05); b.rotation.x = Math.sin(t * 0.9 + k) * 0.08 - a * 0.25; }); },
}, seed);

// ---- THE KINNAREE: the half-swan dancer. A slim Limbo woman in a crimson bandeau under a tall chada; below the waist
// white plumage gilt at the knee, scaled gold bird legs (the shins severed), swan wings and a fan tail; the court
// dance's arms trade slowly. Strike: the engine's lash plus a pirouetting talon kick under a down-beat of the wings.
const KIN_CLIPS = {
  attack: [[0, {}], [0.3, { _pos: [0, -0.03, -0.06], hips: [0.05, 0.35, 0], thighR: [0.3, 0, 0] }], [0.45, { _pos: [0, 0.08, 0.14], hips: [-0.05, -0.5, 0], thighR: [-1.1, 0, -0.1], thighL: [0.15, 0, 0] }], [0.7, { _pos: [0, 0.01, 0.05], hips: [0, -0.15, 0], thighR: [-0.3, 0, 0] }], [1.05, {}]],
  cast: [[0, {}], [0.35, { _pos: [0, 0.04, -0.06], chest: [-0.15, 0, 0], head: [-0.2, 0, 0] }], [0.55, { _pos: [0, 0.08, 0.06], chest: [0.12, 0, 0] }], [1.35, {}]],
};
const dance = (add, t, k = 1) => { const a = 0.5 + 0.5 * Math.sin(t * 0.45); add('uarmL', -0.3 - 0.3 * a * k, 0, 0.35 + 0.2 * a); add('farmL', -0.9 - 0.6 * a * k); add('handL', 0.7); add('uarmR', -0.3 - 0.3 * (1 - a) * k, 0, -0.35 - 0.2 * (1 - a)); add('farmR', -0.9 - 0.6 * (1 - a) * k); add('handR', 0.7); };
const createKinnaree = (seed = 1) => limboBeast({
  id: 'kinnaree', height: 2.26, blood: [0.12, 0.004, 0.006], speed: 1.0, sway: 1.2, impact: 0.44, attack: 'strike', expr: 'cool', angry: 'angry', clips: KIN_CLIPS,
  app: { skin: 0xe6c4a2, hair: 0x16100c, hairStyle: 'bun', build: 'slim', bodyShape: 1, age: 0.08, eyeColor: 0x3a2618, mouth: 2, face: 5, brows: 2, height: 1 },
  outfit: { torso: { tex: 'c_bandeau', color: 0xa82636 } }, severed: ['shin_l', 'shin_r'],
  overrides: { hairVolume: 1.0, makeup: { liner: 1, lash: 1, shadow: [150, 90, 60] }, lipstick: 0x9a2a30 },
  hook: thaiHook({ skin: hex('#e8c8a6'), age: 0.15, fx: feathered(hex('#d6c8ac'), GOLDT, (P) => P.pelvisY + 0.025 * P.H), cloth: [{ ref: rgb(0xa82636), col: rgb(0xa82636), alt: hex('#50101a'), hems: (P) => [P.bustY - 0.022 * P.H] }] }),
  build(ctx) {
    const { P, sc } = ctx;
    ctx.vars.wings = wingPair(ctx, thaiFeather('kinnaree', '#d8d2c6', '#f0ebe2', '#fbf8f0'), 0.95, sc / 1.04); ctx.vars.legs = birdLegs(ctx, '#c89a3c', '#2a2226', sc / 1.04);
    tailFan(ctx, thaiFeather('kinnaree', '#d8d2c6', '#f0ebe2', '#fbf8f0'), { n: 7, len: 0.62, w: 0.065, k: sc / 1.04 });
    regalia(ctx, 'kinnaree', { crown: { tiers: 5, tier: 0.028, spike: 0.16, rk: 1.1, dk: 1.06 }, collar: { rx: 0.125, rz: 0.1, drop: 0.075, w: 0.026, n: 13 }, arm: 0.035, wrist: 0.023, girdle: { rx: 0.15, rz: 0.115, y: P.pelvisY + 0.02 } });
  },
  pose(add, t, st, ctx) { const sw = Math.sin(t * 0.7); add('hips', 0, sw * 0.06, sw * 0.03); add('chest', 0, -sw * 0.04, -sw * 0.03); add('head', -0.03, 0, sw * 0.08 + 0.04); add('thighL', -0.3); add('thighR', -0.25); if (ctx.anim.mode === 'idle') dance(add, t); },
  update(dt, ctx, t) { flap(ctx.vars.wings, t, ctx.st, 0.22, 1.1); legRest(ctx.vars.legs); },
}, seed);

// ---- THE GARUDA: the king of birds. A broad red Limbo body, feathered head and thighs, a hooked gilt beak, the tallest
// chada, vast crimson wings and tail tipped green, talon hands, scaled bird legs. Strike: wings heave up, he springs
// and dives in under a down-beat, talons first; cast (the gust): one enormous beat that lifts him off his feet.
const GAR_CLIPS = {
  attack: [[0, {}], [0.3, { _pos: [0, -0.08, -0.1], hips: [0.12, 0, 0], thighL: [-0.4, 0, 0], thighR: [-0.4, 0, 0] }], [0.42, { _pos: [0, 0.3, 0.3], thighL: [-0.8, 0, 0], thighR: [-0.8, 0, 0] }], [0.5, { _pos: [0, 0.06, 0.42] }], [0.85, { _pos: [0, -0.02, 0.18] }], [1.2, {}]],
  cast: [[0, {}], [0.35, { _pos: [0, -0.08, 0], thighL: [-0.3, 0, 0], thighR: [-0.3, 0, 0] }], [0.55, { _pos: [0, 0.4, 0.05] }], [0.85, { _pos: [0, 0.18, 0] }], [1.3, {}]],
};
const createGaruda = (seed = 1) => limboBeast({
  id: 'garuda', height: 2.7, chest: [1.14, 1.04, 1.1], blood: [0.12, 0.004, 0.006], speed: 1.0, sway: 0.7, impact: 0.46, attack: 'strike', expr: 'angry', angry: 'angry', clips: GAR_CLIPS,
  app: { skin: 0xb8342a, hair: 0x1a0e0a, hairStyle: 'bald', build: 'broad', age: 0.4, eyeColor: 0xf0c020, mouth: 1, brows: 1, height: 1 }, outfit: {}, severed: ['shin_l', 'shin_r'], overrides: { eyeW: 1.15, eyeH: 1.1, hairVolume: 0.4 },
  hook: thaiHook({ skin: hex('#b83a2c'), age: 0.5, fx: (c, o, P, sk) => {
    const H = P.H; if (c.y < P.pelvisY + 0.03 * H) { featherTexel(c, o, c.y < P.kneeY + 0.07 * H ? GOLDT : hex('#a8302a'), sk, H, 0.018); return true; }
    if ((c.mat === 'head' || c.mat === 'ear') && (c.y > P.browY + 0.01 * H || c.nz < 0.3)) { featherTexel(c, o, hex('#c0402e'), sk, H, 0.01); return true; } return false; } }),
  build(ctx) {
    const { P, sc } = ctx; const fm = thaiFeather('garuda', '#7a1a18', '#c03a28', '#2e6a4a');
    ctx.vars.wings = wingPair(ctx, fm, 1.12, (sc / 1.04) * 1.12); ctx.vars.legs = birdLegs(ctx, '#d0a030', '#221c1c', sc / 1.04); tailFan(ctx, fm, { n: 9, len: 0.7, w: 0.07, spread: 1.2, k: sc / 1.04 });
    regalia(ctx, 'garuda', { crown: { tiers: 6, tier: 0.03, spike: 0.18 }, collar: { rx: 0.155, rz: 0.12, drop: 0.09, w: 0.032 }, arm: 0.045, wrist: 0.03, girdle: { rx: 0.17, rz: 0.13, y: P.pelvisY + 0.03 }, apron: { len: 0.26, w: 0.055, z: 0.14, y: P.pelvisY + 0.01 } });
    wear(ctx, 'head', gp('garuda-beak', beak, { cell: 0.004, target: 1400, atlas: 96 }), [0, P.noseY + 0.004, P.zf - 0.01]);
    const N = gp('nails-horn', nails({ len: 0.055, tag: 'horn' }), { cell: 0.004, target: 700, atlas: 64 }); for (const [b, s] of [['fing2L', 1], ['fing2R', -1]]) { const r = ctx.L.restOf(b); wear(ctx, b, N, [r.x, r.y - 0.035, r.z], { flip: s < 0 }); }
  },
  pose(add, t, st, ctx) {
    add('spine', 0.06); add('hips', 0.04); add('thighL', -0.2, 0, 0.05); add('thighR', -0.2, 0, -0.05);
    const jerk = (k) => Math.sin(Math.floor(t * 0.7 + k) * 12.9898 + k) * 0.5; add('neck', 0.06, jerk(0) * 0.25); add('head', -0.06 + jerk(3) * 0.06, jerk(1) * 0.28, jerk(2) * 0.1); // a raptor's snapped glances
    if (ctx.anim.mode === 'idle') { add('uarmL', -0.2, 0, 0.25); add('farmL', -0.7); add('handL', 0.3 + Math.max(0, Math.sin(t * 1.3)) * 0.3); add('uarmR', -0.2, 0, -0.25); add('farmR', -0.7); add('handR', 0.3 + Math.max(0, Math.sin(t * 1.1 + 2)) * 0.3); }
  },
  update(dt, ctx, t) { flap(ctx.vars.wings, t, ctx.st, 0.3, 1.0); legRest(ctx.vars.legs); },
}, seed);

// ---- THE SUVANNAMACCHA: the golden mermaid. A slim Limbo dancer in a gold bandeau, crown and collar; the thighs are
// severed and a long golden fish tail (a skinned loft, like Medusa's) lies along the ground and lifts its fan fin.
// The court dance's arms; the tail ripples, coils for the strike and beats for her song; she slumps onto it in death.
const SUV_CLIPS = {
  attack: [[0, {}], [0.3, { _pos: [0, -0.06, -0.1], hips: [0.1, 0.3, 0], chest: [-0.15, 0.2, 0] }], [0.45, { _pos: [0, 0.1, 0.28], hips: [-0.1, -0.35, 0], chest: [0.25, -0.3, 0] }], [0.85, { _pos: [0, 0, 0.1] }], [1.2, {}]],
  cast: [[0, {}], [0.35, { _pos: [0, 0.06, 0], chest: [-0.22, 0, 0], neck: [-0.12, 0, 0], head: [-0.3, 0, 0] }], [0.95, { chest: [-0.15, 0, 0], head: [-0.22, 0, 0] }], [1.3, {}]],
};
const scaleTail = () => K.uvMat('suvanna-tail', 128, 256, (u, v, o) => {
  const belly = Math.abs(u - 0.5) < 0.1; if (belly) { const pl = (v * 40) % 1; K.tone(hex('#dcb66a'), K.band(0.54 - pl * 0.16 + (pl > 0.88 ? -0.14 : 0), 4), o.col); o.ro = 0.4; o.me = 0.3; return; }
  const C = K.cells2(u * 30, v * 96); const dy = v * 96 - C[3]; K.tone(v > 0.93 ? hex('#a8642a') : hex('#c08a30'), K.band(0.52 + Math.cos(u * Math.PI * 2) * 0.14 + (C[1] - C[0] < 0.09 ? -0.22 : dy > 0.2 ? 0.1 : 0), 4), o.col); o.me = 0.45; o.ro = 0.32;
});
const finMat = () => K.uvMat('suvanna-fin', 32, 96, (u, v, o) => { const ray = Math.abs(((u * 5) % 1) - 0.5) < 0.12; K.tone(v > 0.8 ? hex('#f0c060') : hex('#d49a34'), K.band(0.55 + (ray ? 0.12 : -0.04) - v * 0.1, 4), o.col); o.me = 0.4; o.ro = 0.35; });
const createSuvannamaccha = (seed = 1) => limboBeast({
  id: 'suvannamaccha', height: 2.16, blood: [0.12, 0.004, 0.006], speed: 1.0, sway: 1.1, impact: 0.42, attack: 'strike', expr: 'cool', angry: 'angry', fall: false, clips: SUV_CLIPS,
  app: { skin: 0xe8c8a2, hair: 0x120e0c, hairStyle: 'long', build: 'slim', bodyShape: 1, age: 0.08, eyeColor: 0x2a2014, mouth: 1, face: 7, brows: 2, height: 1 },
  outfit: { torso: { tex: 'c_bandeau', color: 0xb8862a } }, severed: ['thigh_l', 'thigh_r'],
  overrides: { hairVolume: 1.6, makeup: { liner: 1, lash: 1, shadow: [170, 120, 60] }, lipstick: 0x9a2a30 },
  hook: thaiHook({ skin: hex('#eccaa8'), age: 0.1, cloth: [{ ref: rgb(0xb8862a), col: rgb(0xb8862a), alt: hex('#5a3a10'), hems: (P) => [P.bustY - 0.022 * P.H] }] }),
  build(ctx) {
    const { P, L } = ctx; const tg = new THREE.Group(); L.attach(tg, 'hips'); const hy = L.restOf('hips').y, hr = P.hipsX * 0.98;
    const cv = new THREE.CatmullRomCurve3([[0, hy + 0.05, 0], [0, hy * 0.62, 0.04], [0, 0.24, 0.1], [0, 0.1, -0.02], [0.03, 0.085, -0.26], [0.02, 0.095, -0.5], [-0.03, 0.15, -0.7], [-0.04, 0.3, -0.82]].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    const T = K.skinnedLoft(64, 18, (u, out) => cv.getPoint(u, out), (u) => { const r = u < 0.06 ? hr : hr * (1 - (u - 0.06) * 0.88) + 0.012; return [r * 1.04, r * 0.92]; },
      { ref: (u, n) => { const k = K.sstep(0.1, 0.4, u); return n.set(0, k, -(1 - k) + 0.001); } }, 10, tg, scaleTail()); ctx.vars.tail = T.bones;
    const end = cv.getPoint(1); const fin = new THREE.Group(); fin.position.copy(end).multiplyScalar(-1); T.bones[10].add(fin); const fm = finMat(); const B = makeBones([['f', null, [0, 0, 0]]]); const parts = [];
    for (let i = 0; i < 9; i++) { const a = -0.35 + (i / 8) * 1.9; parts.push([feather(end.toArray(), [0, Math.sin(a), -Math.cos(a)], 0.24 - Math.abs(i - 4) * 0.008, 0.035, [1, 0, 0]), 'f']); } rigidSkinned(B, parts, fm, fin);
    regalia(ctx, 'suvannamaccha', { crown: { tiers: 4, tier: 0.028, spike: 0.14, rk: 1.14, dk: 1.08, y: 0.02 }, collar: { rx: 0.125, rz: 0.1, drop: 0.075, w: 0.026, n: 13 }, arm: 0.035, wrist: 0.023, girdle: { rx: hr * 0.98, rz: P.hipsZ * 1.05, y: hy + 0.02 } });
  },
  pose(add, t, st, ctx) { const d = ctx.anim.dead, sw = Math.sin(t * 0.6); add('hips', 0, sw * 0.05, sw * 0.04); add('chest', 0.5 * d, -sw * 0.03, -sw * 0.03); add('spine', 0.45 * d); add('head', -0.02, Math.sin(t * 0.45) * 0.14, sw * 0.08 + 0.04); if (ctx.anim.mode === 'idle') dance(add, t, 1.1); },
  update(dt, ctx, t) {
    const st = ctx.st, a = st.mode === 'attack' ? Math.sin(Math.min(1, st.modeT / 0.6) * Math.PI) : 0, c = st.mode === 'cast' ? Math.sin(Math.min(1, st.modeT / 1.2) * Math.PI) : 0, d = st.dead > 0 ? Math.min(1, st.deadT) : 0;
    ctx.vars.tail.forEach((b, k) => { if (k < 3) return; const w = (k - 2) / 8; b.rotation.y = Math.sin(t * (1.3 + c * 5) - k * 0.6) * (0.05 + c * 0.1) * (0.5 + w) * (1 - d); b.rotation.x = -a * 0.18 * w + (k > 8 ? Math.sin(t * 1.7) * 0.12 * (1 - d) - d * 0.3 : 0); });
  },
}, seed);

// ---- THE KRASUE: the lantern head. A pale court lady's Limbo head and long hair; the body below the neck is folded away
// (hips collapsed to a point, the neck scaled back up) and her heart, lungs and gut hang beneath it on their own sculpted,
// skinned bone chain, swinging a beat behind every move. She floats and bobs; strikes by darting in to bite.
const GUT_ROWS = [['e0', null, [0, 0, 0]], ['tail1', 'e0', [0, -0.06, 0]], ['tail2', 'tail1', [0, -0.22, 0.0]], ['tail3', 'tail2', [0, -0.4, -0.01]], ['tail4', 'tail3', [0, -0.58, -0.02]], ['tail5', 'tail4', [0, -0.74, -0.02]]];
const GUT_PAL = {
  heart: { s: 'skin', c: hex('#8a1a22'), ro: 0.25, age: 0.3, e: [26, 4, 6] }, lung: { s: 'skin', c: hex('#c07070'), ro: 0.35, age: 0.5 }, gut: { s: 'skin', c: hex('#b67c6e'), ro: 0.28, age: 0.4 },
  liver: { s: 'skin', c: hex('#6a2422'), ro: 0.3, age: 0.3 }, vessel: { s: 'skin', c: hex('#5a1018'), ro: 0.3, age: 0.2 }, blood: { s: 'dark', c: hex('#5a0a10') }, default: { s: 'skin', c: hex('#b67c6e') },
};
function guts(S) {
  S.limb([0, 0.02, 0], [0, -0.12, -0.01], 0.032, 0.022, 'tail1', { k: 0.01, tag: 'vessel' }); S.limb([0.016, 0.0, -0.012], [0.02, -0.1, 0.004], 0.014, 0.012, 'tail1', { k: 0.006, tag: 'vessel' }); // windpipe, gullet
  S.sym((s) => S.blob([0.058 * s, -0.17, -0.005], [0.05, 0.085, 0.045], 'tail2', { k: 0.02, tag: 'lung' }));
  S.blob([0.01, -0.2, 0.035], [0.038, 0.048, 0.036], 'tail2', { k: 0.012, tag: 'heart', rot: [0.2, 0, 0.3] }); S.limb([0.01, -0.16, 0.03], [0.0, -0.1, 0.01], 0.013, 0.01, 'tail2', { k: 0.005, tag: 'vessel' });
  S.blob([0.0, -0.3, 0.0], [0.06, 0.045, 0.045], 'tail2', { k: 0.015, tag: 'gut' }); S.blob([-0.035, -0.33, 0.02], [0.05, 0.035, 0.04], 'tail3', { k: 0.012, tag: 'liver' });
  const pts = []; for (let i = 0; i <= 24; i++) { const q = i / 24; pts.push([Math.sin(q * 19) * 0.045 * (1 - q * 0.3), -0.35 - q * 0.46, Math.cos(q * 19) * 0.035]); }
  S.chain(pts, pts.map((_, i) => 0.022 - i * 0.0004), pts.map((p) => (p[1] > -0.48 ? 'tail3' : p[1] > -0.64 ? 'tail4' : 'tail5')), { k: 0.008, tag: 'gut' }); // the coiled gut
  S.limb([0.004, -0.8, 0.0], [0.004, -0.87, 0.0], 0.008, 0.002, 'tail5', { k: 0.003, tag: 'blood' });
}
const KRA_CLIPS = {
  attack: [[0, {}], [0.26, { _pos: [0, 0.08, -0.2], neck: [-0.3, 0, 0], head: [-0.3, 0, 0] }], [0.38, { _pos: [0, -0.06, 0.45], neck: [0.25, 0, 0], head: [0.2, 0, 0] }], [0.44, { _pos: [0, -0.08, 0.5], head: [0.3, 0.2, 0.15] }], [0.75, { _pos: [0, 0, 0.2] }], [1.1, {}]],
  cast: [[0, {}], [0.3, { _pos: [0, 0.12, -0.05], neck: [-0.25, 0, 0], head: [-0.4, 0, 0] }], [0.9, { _pos: [0, 0.1, 0], head: [-0.35, 0.1, 0] }], [1.3, {}]],
};
const KR_FLOAT = 0.42;
const createKrasue = (seed = 1) => limboBeast({
  id: 'krasue', height: 1.7, blood: [0.12, 0.004, 0.006], speed: 0.9, sway: 0.6, impact: 0.4, attack: 'strike', expr: 'cool', angry: 'angry', fall: false, clips: KRA_CLIPS,
  app: { skin: 0xdcc8b6, hair: 0x0c0a0e, hairStyle: 'long', build: 'slim', bodyShape: 1, age: 0.15, eyeColor: 0x7a1414, mouth: 2, face: 7, brows: 2, height: 1 },
  outfit: {}, severed: ['uarm_l', 'uarm_r', 'thigh_l', 'thigh_r'], overrides: { hairVolume: 1.15, makeup: { liner: 1, lash: 1, shadow: [70, 40, 60] }, lipstick: 0x6a0c18 },
  hook: thaiHook({ skin: hex('#d8cabe'), age: 0.2, fx: (c, o, P, sk) => { if (c.y < P.neckBase + 0.012 * P.H && c.mat !== 'head') { recolor(o, hex('#7a1c22'), sk, -0.05); return true; } return false; } }), // a raw stump below the jaw
  hover: (t, st) => (st.dead > 0 ? KR_FLOAT * Math.max(0, 1 - st.deadT * 1.8) ** 2 : KR_FLOAT + Math.sin(t * 1.3) * 0.04 + Math.sin(t * 0.47) * 0.025),
  build(ctx) {
    const { L, sc } = ctx; L.bones.hips.scale.setScalar(0.02); L.bones.neck.scale.setScalar(50); // the body folded away below the neck
    const A = asset('krasue-guts', { bones: GUT_ROWS, sculpt: guts, pal: GUT_PAL, cell: 0.009, target: 5200, atlas: 256, maxChart: 0.02, wounds: 0 });
    const B = makeBones(GUT_ROWS); const g = new THREE.Group(); mount(ctx, 'neck', g, { at: [0, -0.01 * sc, -0.004 * sc] }); g.scale.setScalar(sc); skinned(A.geo, ctx.own(A.mat), B, g); ctx.vars.gut = B; ctx.vars.lag = new THREE.Vector3(); ctx.vars.prev = null;
  },
  update(dt, ctx, t) { // the organs swing a beat behind the head (a spring on its world velocity, in model space)
    const V = ctx.vars, st = ctx.st; const hp = ctx.root.localToWorld(new THREE.Vector3()).add(ctx.model.position);
    if (V.prev && dt > 0) { const v = hp.clone().sub(V.prev).divideScalar(dt).applyQuaternion(ctx.root.quaternion.clone().invert()).clampLength(0, 4); V.lag.lerp(v, 1 - Math.exp(-dt * 4)); } V.prev = hp;
    const d = st.dead > 0 ? Math.min(1, st.deadT * 2) : 0;
    for (let i = 1; i <= 5; i++) { const b = V.gut.map['tail' + i]; const w = 0.4 + i * 0.12; b.rotation.x = (Math.sin(t * 1.3 - i * 0.7) * 0.05 + V.lag.z * 0.12 * w) * (1 - d); b.rotation.z = (Math.sin(t * 0.9 - i * 0.6) * 0.05 - V.lag.x * 0.12 * w) * (1 - d); }
  },
}, seed);

/** time never runs backwards for these bodies (a negative frame dt would throw LimboAnim's eased glances off) */
const fwd = (mk) => (seed) => { const api = mk(seed); const u = api.update; api.update = (dt) => u(Math.max(0, dt || 0)); return api; };
const HUMANOIDS = { yaksha: createYaksha, yak_rook: createYakRook, ratchasi: createRatchasi, wanon: createWanon, kinnaree: createKinnaree, garuda: createGaruda, suvannamaccha: createSuvannamaccha, krasue: createKrasue };

// ---------------------------------------------------------------- the guardian statues (himmapan.js casts them in sandstone)
// A humanoid is built once, posed, and baked into one rest-space mesh; its painted value is carried as a grey ramp
// coordinate (uv.x) so the stone shader still reads the carving's light and dark.
const STATUE = new Map(); const IMG = new WeakMap();
function texLum(tex, u, v) {
  const im = tex?.image; if (!im) return 0.55; let px = IMG.get(im);
  if (!px) { if (im.data) px = { d: im.data, w: im.width, h: im.height }; else { const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const c2 = cv.getContext('2d'); c2.drawImage(im, 0, 0); px = { d: c2.getImageData(0, 0, im.width, im.height).data, w: im.width, h: im.height }; } IMG.set(im, px); }
  const x = Math.min(px.w - 1, Math.floor((u - Math.floor(u)) * px.w)), y = Math.min(px.h - 1, Math.floor((v - Math.floor(v)) * px.h)); const i = (y * px.w + x) * 4; return (px.d[i] * 0.3 + px.d[i + 1] * 0.59 + px.d[i + 2] * 0.11) / 255;
}
function statueOf(id) {
  if (STATUE.has(id)) return STATUE.get(id);
  const api = HUMANOIDS[id](7); api.update(0.016); const root = api.root; root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); const m = new THREE.Matrix4(), v = new THREE.Vector3();
  const pos = [], uv = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.visible) return; const g = o.geometry, p = g.attributes.position, tu = g.attributes.uv, ix = g.index; const map = o.material?.map; m.multiplyMatrices(inv, o.matrixWorld);
    const n = ix ? ix.count : p.count; for (let i = 0; i < n; i++) { const j = ix ? ix.getX(i) : i; v.fromBufferAttribute(p, j); if (o.isSkinnedMesh) o.applyBoneTransform(j, v); v.applyMatrix4(m); pos.push(v.x, v.y, v.z); uv.push(tu ? texLum(map, tu.getX(j), tu.getY(j)) : 0.55, 0.5); }
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); weldNormals(geo); geo.computeBoundingBox(); geo.computeBoundingSphere();
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 4; const c2 = cv.getContext('2d'); for (let x = 0; x < 256; x++) { c2.fillStyle = `rgb(${x},${x},${x})`; c2.fillRect(x, 0, 1, 4); }
  const ramp = new THREE.CanvasTexture(cv); ramp.colorSpace = THREE.SRGBColorSpace; ramp.flipY = false;
  const d = { geo, mat: new THREE.MeshStandardMaterial({ map: ramp, flatShading: true }), height: geo.boundingBox.max.y, rows: [] }; STATUE.set(id, d); return d;
}

const H0 = { naga: 2.7, singha: 1.9, hera: 0.88, maeng_bong: 1.3, gajasiha: 2.63, hasadiling: 3.3 };
/** a Thai creature api (createCreature shape): a humanoid at once; an animal, or an empty shell that fills itself in if its model is still loading */
export function createThai(id, seed = 1) {
  if (HUMAN.has(id)) return fwd(HUMANOIDS[id])(seed);
  if (DATA.has(FILE[id])) return createGeneric(spec(id), seed);
  const root = new THREE.Group(); root.name = id; let inner = null; const st = { t: 0, mode: 'idle', modeT: 0, dead: 0, deadT: 0, lunge: { value: 0 } };
  const h0 = H0[FILE[id]] ?? 2; // the shell promises this height; the model is scaled to keep that promise when it lands
  const api = { root, height: h0, st, mats: [], impactTime: 0.4, bones: {}, act(m) { inner?.act(m); }, talk(s) { inner?.talk(s); }, setWounds(v) { inner?.setWounds?.(v); }, update(dt) { inner?.update(dt); }, common() {}, own: (m) => m };
  load(FILE[id]).then((d) => { if (!d) return; inner = createGeneric(spec(id), seed); inner.root.scale.multiplyScalar(h0 / inner.height); for (const k of ['impactTime', 'attackTime', 'head', 'bones', 'st', 'mats']) api[k] = inner[k]; root.add(inner.root); });
  return api;
}
export { fallSide };
