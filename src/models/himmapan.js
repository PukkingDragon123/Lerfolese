// THE HIMMAPAN (Act II): its battle places. A lotus pond below a ruined temple of the Ayutthaya kings for the forest
// fights ('himmapan'), and the temple court itself, laid like a chessboard before the prang, for Yak Prang, the
// Grandmaster's Rook ('himmapancourt'). The stone is Blender-built (tools/blender/arena.py -> assets/models/thai/arena.glb:
// prang, chedi, broken stupa, naga-balustrade ghat, lotus thrones, laterite walls, vihara pillars, the sacred lotus,
// flagstones), pixel-painted, flat-shaded and ink-outlined like the creatures; the guardian statues are the yaksha and
// singha models themselves, cast in weathered sandstone by a shader. The living layer is flora.js (banyan, bodhi,
// frangipani, bamboo, sugar palm). Both places plug into realworld.js realStage through places.js PLACES.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PLACES, woods } from './places.js';
import { ensureThai, thaiData, weldNormals } from './beasts/thai.js';

const URL_ = new URL('../../assets/models/thai/arena.glb', import.meta.url).href;
const PROPS = new Map(); let LOADING = null;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const nearest = (t, srgb) => { if (!t) return null; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 4; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t; };
/** load the arena glb once (and the yaksha / singha the statues are cast from) */
export function ensureHimmapan() {
  LOADING ||= Promise.all([
    new GLTFLoader().loadAsync(URL_).then((gl) => {
      gl.scene.traverse((o) => { if (!o.isMesh) return; const src = o.material; const geo = o.geometry; geo.deleteAttribute('normal'); weldNormals(geo); geo.computeBoundingBox(); geo.computeBoundingSphere();
        const mat = new THREE.MeshStandardMaterial({ map: nearest(src.map, true), roughnessMap: nearest(src.roughnessMap, false), metalnessMap: src.metalnessMap ? nearest(src.metalnessMap, false) : null, roughness: 1, metalness: src.metalnessMap ? 1 : 0, flatShading: true, envMapIntensity: 0.5 });
        if (/lotus/.test(o.name)) mat.side = THREE.DoubleSide;
        PROPS.set(o.name, { geo, mat }); });
    }).catch((e) => console.warn('himmapan arena', e)),
    ensureThai(['yaksha', 'singha']).catch(() => null),
  ]);
  return LOADING;
}
export const himmapanReady = () => PROPS.size > 0;
/** one placed prop (shared geometry and material) */
export function prop(name) {
  const d = PROPS.get(name); if (!d) return new THREE.Group();
  const m = new THREE.Mesh(d.geo, d.mat); m.name = 'him:' + name; m.castShadow = !/^flag|lotus_pad/.test(name); m.receiveShadow = true; return m;
}

// ---------------------------------------------------------------- the guardian statues: a creature cast in sandstone
// The creature's own painted atlas is read through a blurred mip (its carving and painted occlusion, not its mosaic), its
// brightness quantised into a sandstone ramp; moss gathers on what faces the sky, black lichen runs down the rest,
// in world-space pixel clusters so the stone reads as pixel art at any distance.
const STONE_MATS = new Map();
function stoneMat(src) {
  if (STONE_MATS.has(src)) return STONE_MATS.get(src);
  const m = new THREE.MeshStandardMaterial({ map: src.map, roughness: 0.92, metalness: 0, flatShading: true, envMapIntensity: 0.35 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vStW; varying vec3 vStN;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vStW = (modelMatrix * vec4(transformed, 1.0)).xyz; vStN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = 'varying vec3 vStW; varying vec3 vStN;\nfloat stH(vec3 q){ return fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' + sh.fragmentShader.replace('#include <map_fragment>', `
      vec3 sBlur = texture2D(map, vMapUv, 2.6).rgb; vec3 sFine = texture2D(map, vMapUv).rgb;
      float lb = dot(sBlur, vec3(0.3, 0.59, 0.11)), lf = dot(sFine, vec3(0.3, 0.59, 0.11));
      float l = clamp(pow(lb, 0.55) * 0.8 + (lf - lb) * 0.3 + 0.08, 0.0, 1.0);
      vec3 cq = floor(vStW * 12.0); l += (stH(cq) - 0.5) * 0.07 + (stH(floor(vStW * 3.0)) - 0.5) * 0.08;
      l = floor(l * 7.0 + 0.5) / 7.0;
      vec3 stone = l < 0.5 ? mix(vec3(0.09, 0.09, 0.10), vec3(0.30, 0.28, 0.25), l * 2.0) : mix(vec3(0.30, 0.28, 0.25), vec3(0.58, 0.54, 0.46), l * 2.0 - 1.0);
      float up = vStN.y; float mp = stH(floor(vStW * 4.0)) * 0.6 + stH(floor(vStW * 9.0)) * 0.4;
      float moss = step(0.42, up) * step(0.5, mp) + step(0.72, mp) * step(0.15, up) * step(vStW.y, 0.9);
      vec3 mossC = mix(vec3(0.13, 0.22, 0.09), vec3(0.36, 0.48, 0.18), floor(stH(cq + 3.0) * 3.0) / 3.0);
      float run = step(0.66, stH(vec3(floor(vStW.x * 7.0), floor(vStW.y * 0.6), floor(vStW.z * 7.0)))) * step(abs(up), 0.6);
      stone *= 1.0 - run * 0.32;
      diffuseColor.rgb = mix(stone, mossC, clamp(moss, 0.0, 1.0));`);
  };
  m.customProgramCacheKey = () => 'thaiStone'; STONE_MATS.set(src, m); return m;
}
export function statue(id) {
  const d = thaiData(id); if (!d) return new THREE.Group();
  const m = new THREE.Mesh(d.geo, stoneMat(d.mat)); m.name = 'statue:' + id; m.castShadow = true; m.receiveShadow = true; return m;
}
/** a guardian on its lotus throne (s: statue scale, ps: throne scale) */
function guardian(ctx, id, x, z, { ry = 0, s = 1, ps = 1 } = {}) {
  const g = new THREE.Group(); g.name = 'guardian:' + id; const p = prop('plinth'); p.scale.setScalar(ps); g.add(p);
  const st = statue(id); st.scale.setScalar(s); st.position.y = 1.0 * ps - 0.02; g.add(st); return ctx.add(g, x, z, { ry, y: -0.05, foot: 1.1 * ps });
}

// ---------------------------------------------------------------- the sacred lotus: floating pads, leaves held up on their stalks, flowers, buds
function lotusField(ctx, w, { pads = 70, leaves = 26, flowers = 16, buds = 12, avoid = null } = {}) {
  if (!w || !PROPS.size) return; const r = ctx.rnd; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = V(), p = V(); const col = new THREE.Color();
  const beds = []; for (let i = 0; i < 9; i++) beds.push([r() * Math.PI * 2, 0.45 + r() * 0.45]); // clusters along the banks, the middle of the pond left open to the sky
  const spot = () => { const [a0, d0] = beds[Math.floor(r() * beds.length)]; const pt = w.mesh.userData.edgePoint(a0 + (r() - 0.5) * 0.5, Math.min(0.94, d0 + (r() - 0.5) * 0.3)); return avoid && avoid(pt.x, pt.z) ? null : pt; };
  const field = (name, n, place) => { const d = PROPS.get(name); if (!d || !n) return; const im = new THREE.InstancedMesh(d.geo, d.mat, n); let k = 0;
    for (let t = 0; t < n * 6 && k < n; t++) { const pt = spot(); if (!pt) continue; place(pt); im.setMatrixAt(k, m4.compose(p, q, sc)); const j = r(); col.setRGB(0.86 + j * 0.14, 0.86 + j * 0.14, 0.8 + j * 0.2); if (name === 'lotus_pad' && r() < 0.15) col.setRGB(1, 0.9, 0.55); im.setColorAt(k, col); k++; }
    im.count = k; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = name !== 'lotus_pad'; im.receiveShadow = true; im.name = 'lotus:' + name; ctx.g.add(im); };
  const lv = w.level;
  field('lotus_pad', pads, (pt) => { p.set(pt.x, lv + 0.012, pt.z); q.setFromEuler(e.set((r() - 0.5) * 0.06, r() * 6.28, (r() - 0.5) * 0.06)); sc.setScalar(0.7 + r() * 0.6); });
  field('lotus_leaf', leaves, (pt) => { p.set(pt.x, lv - 0.05 + r() * 0.15, pt.z); q.setFromEuler(e.set((r() - 0.5) * 0.25, r() * 6.28, (r() - 0.5) * 0.25)); sc.setScalar(0.8 + r() * 0.5); });
  field('lotus_flower', flowers, (pt) => { p.set(pt.x, lv - 0.25 + r() * 0.3, pt.z); q.setFromEuler(e.set((r() - 0.5) * 0.2, r() * 6.28, (r() - 0.5) * 0.2)); sc.setScalar(0.85 + r() * 0.35); });
  field('lotus_bud', buds, (pt) => { p.set(pt.x, lv - 0.2 + r() * 0.3, pt.z); q.setFromEuler(e.set((r() - 0.5) * 0.25, r() * 6.28, (r() - 0.5) * 0.25)); sc.setScalar(0.8 + r() * 0.4); });
}

// a courtyard laid in sandstone and laterite flags like the Grandmaster's board
function flagCourt(ctx, { sq = 1.5, nx = 14, nz = 6, cx = 0.4, cz = 0.2 } = {}) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  for (const L of [true, false]) { const d = PROPS.get(L ? 'flag_light' : 'flag_dark'); if (!d) continue; const im = new THREE.InstancedMesh(d.geo, d.mat, (nx * nz) / 2); let i = 0;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { if (((a + b) % 2 === 0) !== L) continue; const x = cx + (a - (nx - 1) / 2) * sq, z = cz + (b - (nz - 1) / 2) * sq;
      const h = Math.sin(a * 12.9 + b * 78.2) * 43758.5 % 1; q.setFromEuler(new THREE.Euler((h - 0.5) * 0.012, ((a * 3 + b * 5) % 4) * Math.PI / 2, (Math.abs(h) - 0.5) * 0.012)); m4.compose(V(x, ctx.hAt(x, z) - 0.12 - Math.abs(h) * 0.03, z), q, V(1, 1, 1)); im.setMatrixAt(i, m4);
      const j = 0.9 + Math.abs(h) * 0.1; im.setColorAt(i, col.setRGB(j, j, j)); i++; ctx.solid.push([x, z, sq * 0.75]); }
    im.receiveShadow = true; im.name = 'flags'; ctx.g.add(im); }
}

const THAI_MIX = [['bodhi', 2], ['banyan', 1.6], ['palm', 1.4], ['frangipani', 0.8], ['bamboo', 1.0]];
const FAR_MIX = [['palm', 3], ['bodhi', 2], ['banyan', 1.5], ['bamboo', 1]];
const box = (cx, cz, w, d) => (r) => [cx + (r() - 0.5) * w, cz + (r() - 0.5) * d];
function thaiWoods(ctx, n, area, mix, gap = 3.4) { woods(ctx, n, area, { mix, gap, under: 0 }); }
function rocks(ctx, list) { for (const [x, z, s, ry] of list) ctx.model('rock_moss_set_01', x, z, { s, ry, y: -0.08 }); }

Object.assign(PLACES, {
  // the forest fights: a lotus pond (the river's backwater) below the temple mound: the prang, a bell chedi, the naga ghat
  // with its guardian yakshas, a broken enclosure, vihara pillars, a banyan swallowing a stupa, frangipani, bamboo, palms
  himmapan: {
    plan(ctx) {
      ctx.water({ name: 'pool', pct: 0.5, cx: 0.5, cz: -9.6, rx: 22, rz: 5.2, seed: 15, deep: '#0e3436', mid: '#1f6a5e', shallow: '#6a9a70', sky: '#a6c6de', foam: '#eef8f4', sun: V(-0.4, 0.5, -0.77), clear: { foliage: '#2a5228', lit: '#86a64a', zenith: '#6a9ad0' } }); // (a high sun off to the left: the wide pond mirrors the sky, not a white glare strip)
      ctx.hill(-5.5, -32, 11, 2.4); ctx.hill(9, -28, 8, 1.6); ctx.hill(-21, -18, 8, 1.4);
    },
    build(ctx) {
      const pool = ctx.W.pool; const h0 = (x, z) => ctx.hAt(x, z);
      ctx.add(prop('prang'), -5.6, -33.5, { ry: 0.05, s: 1.25, y: -0.4, foot: 6.6 });
      { const st = prop('stairs'); st.position.set(-5.8, h0(-5.8, -14.9) - 0.15, -18.95); st.rotation.y = 0.04; ctx.g.add(st); ctx.clear(-5.8, -17.8, 3.2); }
      guardian(ctx, 'yaksha', -9.6, -16.3, { ry: 0.22, s: 1.0 }); guardian(ctx, 'yaksha', -2.1, -16.1, { ry: -0.12, s: 1.0 });
      ctx.add(prop('chedi'), 9.2, -29.5, { ry: 0.3, s: 1.12, y: -0.25, foot: 4 });
      ctx.add(prop('chedi_ruin'), 14.5, -17.5, { ry: 0.9, y: -0.1, foot: 2.2 }); ctx.add(prop('chedi_ruin'), -17, -17.5, { ry: 2.1, s: 1.15, y: -0.1, foot: 2.4 });
      ctx.add(prop('wall'), -15, -23, { ry: 0.12, foot: 1.6 }); ctx.add(prop('wall'), 2.6, -23.5, { ry: Math.PI - 0.05, foot: 1.6 }); ctx.add(prop('wall'), 19.2, -12, { ry: 1.35, foot: 1.6 });
      for (const [x, z, hy] of [[2.6, -17.2, 0.9], [4.7, -17.4, 0.62], [6.8, -17.5, 1.08], [2.8, -19.8, 0.5], [6.9, -20, 0.8]]) { const p = ctx.add(prop('pillar'), x, z, { ry: x, y: -0.05, foot: 0.6 }); p.scale.y = hy; }
      guardian(ctx, 'singha', 11.8, -6.4, { ry: -0.55, s: 0.85, ps: 0.85 });
      lotusField(ctx, pool, { pads: 80, leaves: 28, flowers: 18, buds: 14 });
      { const im = ctx.g.children.find((o) => o.name === 'lotus:lotus_pad'), U = pool?.mesh?.material?.uniforms?.uPads; const m4 = new THREE.Matrix4(), q = V(); // the pond's ripple rings start at sixteen of the pads
        if (im && U) for (let i = 0; i < Math.min(16, im.count); i++) { im.getMatrixAt(Math.floor(i * im.count / 16), m4); q.setFromMatrixPosition(m4); U.value[i].set(q.x, q.z, (i * 0.618) % 1); } }
      ctx.reeds(pool, 34, false, 0.8); ctx.dragonflies = { x: [-10, 10], z: [-13, -6] };
      rocks(ctx, [[-3.2, -14.9, 1.1, 0.4], [10.4, -14.4, 1.0, 2.1], [-13.2, -11.6, 1.2, 1.2], [14.2, -10.4, 0.8, 0.3]]);
      // the living frame: banyans at the corners, frangipani over the guardians, bamboo, the bodhi grove on the mound, palms beyond
      ctx.tree('banyan', -17.5, -8.4, { s: 1.0 }); ctx.tree('banyan', 18, -19.5, { s: 1.1 }); ctx.tree('frangipani', -12.8, -15.6, { s: 1.05 }); ctx.tree('frangipani', 11.2, -16.2, { s: 0.95 });
      ctx.tree('bodhi', 2.2, -31, { s: 1.15 }); ctx.tree('bodhi', 16.5, -28, { s: 1.0 }); ctx.tree('bodhi', -18.5, -29, { s: 1.1 });
      for (const [x, z, s] of [[-19.5, -12.5, 1.0], [20, -6, 0.95], [-21, -2.5, 1.05], [21, -21, 1.1], [-14, -27, 1.0]]) ctx.tree('bamboo', x, z, { s });
      for (const [x, z] of [[-14, -4], [15.5, -3], [12.5, -11]]) if (ctx.free(x, z, 0.8)) ctx.bush('oleander', x, z, 1.1);
      thaiWoods(ctx, 14, box(0, -40, 60, 8), THAI_MIX); thaiWoods(ctx, 40, (r) => [-58 + r() * 108, -44 - r() * 18], FAR_MIX, 3.6);
      thaiWoods(ctx, 30, (r) => [-46 + r() * 62, 7 + r() * 34], THAI_MIX, 3.2); // behind the battle camera, for the intro crane
      ctx.drifts(['buttercup', 'clover', 'daisy'], 7);
    },
  },
  // the Rook's court: a flagstone board before the prang, its naga stairs, two giant guardian yakshas, chedis in the
  // corners, the broken galleries down either side, gate lions at the front
  himmapancourt: {
    plan(ctx) { ctx.noThemeWater = true; ctx.hill(0.4, -27, 14, 2.2); ctx.hill(-18, -18, 8, 1.4); ctx.hill(19, -18, 8, 1.6); },
    build(ctx) {
      flagCourt(ctx, { nx: 14, nz: 10, cz: -2.2 }); // (the board runs back to the guardians' feet)
      ctx.add(prop('prang'), 0.4, -23.5, { s: 1.18, y: -0.35, foot: 6 });
      { const st = prop('stairs'); st.position.set(0.4, ctx.hAt(0.4, -10.6) - 0.1, -14.9); ctx.g.add(st); ctx.clear(0.4, -13.5, 3.4); }
      guardian(ctx, 'yaksha', -3.7, -12.2, { ry: 0.22, s: 1.5, ps: 1.22 }); guardian(ctx, 'yaksha', 4.5, -12.2, { ry: -0.22, s: 1.5, ps: 1.22 }); // close in on the stairs: they frame the gate (further out, the left one stood behind the HUD)
      ctx.add(prop('chedi'), -12.8, -18.5, { s: 0.8, ry: 0.2, y: -0.2, foot: 3 }); ctx.add(prop('chedi'), 13.6, -18.5, { s: 0.8, ry: -0.3, y: -0.2, foot: 3 });
      ctx.add(prop('wall'), -13.4, -12.8, { ry: 0, foot: 1.6 }); ctx.add(prop('wall'), 14.2, -12.8, { ry: Math.PI, foot: 1.6 });
      for (const sd of [-1, 1]) for (const [k, hy] of [[0, 1.0], [1, 0.7], [2, 0.95], [3, 0.55]]) { const p = ctx.add(prop('pillar'), 0.4 + sd * 12.2, -8.4 + k * 2.9, { ry: k + sd, y: -0.05, foot: 0.6 }); p.scale.y = hy; }
      guardian(ctx, 'singha', -10.6, -2.2, { ry: 0.7, s: 0.8, ps: 0.8 }); guardian(ctx, 'singha', 11.4, -2.4, { ry: -0.7, s: 0.8, ps: 0.8 });
      ctx.smoke([V(0.4, ctx.hAt(0.4, -15.5) + 2.3, -15.5), V(-3.7, ctx.hAt(-3.7, -12.2) + 1.4, -11.1), V(4.5, ctx.hAt(4.5, -12.2) + 1.4, -11.1)]);
      ctx.tree('banyan', -18.5, -9.5, { s: 1.15 }); ctx.tree('banyan', 19, -11, { s: 1.1 }); ctx.tree('frangipani', -9.2, -13.4, { s: 1.0 }); ctx.tree('frangipani', 10.2, -13.6, { s: 1.0 });
      ctx.tree('bodhi', -7.5, -28.5, { s: 1.15 }); ctx.tree('bodhi', 9, -29, { s: 1.1 });
      for (const [x, z] of [[-20, -3], [21, -4], [-16.5, -21], [17.5, -21.5]]) ctx.tree('bamboo', x, z, { s: 1.0 });
      thaiWoods(ctx, 18, box(0, -32, 60, 8), THAI_MIX); thaiWoods(ctx, 40, (r) => [-58 + r() * 108, -38 - r() * 22], FAR_MIX, 3.6); thaiWoods(ctx, 30, (r) => [-46 + r() * 62, 7 + r() * 34], THAI_MIX, 3.2);
      ctx.drifts(['clover', 'buttercup'], 4);
    },
  },
});
