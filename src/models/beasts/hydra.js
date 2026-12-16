// Lernaean Hydra (+ elder): a heavy, low-slung reptilian body on its own skeleton (pelvis > spine1-3 shoulder mass,
// a 7-bone tail, sprawled four-legged stance: shoulder/elbow/wrist and hip/knee/ankle with clawed feet), dorsal
// spines, and a shoulder mass carrying seven neck roots (anchors). Each hydra_head is a separate enemy: a sculpted
// head (brow, snout, nostrils, hinged jaw, fangs, forked tongue, slit-pupil eyes, horn crest) on an 8-bone neck that
// lives in world space and is solved every frame from the body's anchor to the head (arc-length matched curve, spring
// lag on every joint). Heads bite, recoil, hiss and, on death, are severed: the stump stays with a bloody cap.
import * as THREE from 'three';
import { K, weather } from './look.js';
import { Spring } from '../../core/tween.js';
import { Sculpt, bake } from './flesh.js';
import { makeBones, skinned, onBone, skinAttrs, sample, add, apply, battleRig, paintWounds, woundMat, woundTex, rigidSkinned } from './rig.js';
import { cageAsset } from './kit.js';
import { sweep, PROF, chainWeights, eyePair, eyeMat, eyeGeo, ramp, lowN, mixq, sst, v3, scaleDetail } from './wolf.js';
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const { hex } = K;
const PAL = {
  base: { top: hex('#3a5638'), side: hex('#5a7446'), belly: hex('#c8b07a'), dark: hex('#24321e'), spine: hex('#7a3a2a'), claw: hex('#2a2224') },
  elder: { top: hex('#2e3c2c'), side: hex('#4a5638'), belly: hex('#b0a070'), dark: hex('#181e16'), spine: hex('#5a2a22'), claw: hex('#1e1a1a') },
};

// ================================================================== body
export const BODY = [
  ['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 0.95, -0.7]], ['spine1', 'pelvis', [0, 1.0, -0.25]], ['spine2', 'spine1', [0, 1.06, 0.2]], ['spine3', 'spine2', [0, 1.1, 0.6]],
  ['tail1', 'pelvis', [0, 0.9, -1.15]], ['tail2', 'tail1', [0, 0.76, -1.62]], ['tail3', 'tail2', [0.08, 0.58, -2.05]], ['tail4', 'tail3', [0.22, 0.4, -2.42]], ['tail5', 'tail4', [0.4, 0.26, -2.75]], ['tail6', 'tail5', [0.58, 0.16, -3.05]], ['tail7', 'tail6', [0.72, 0.1, -3.32]],
  ['farm_L', 'spine3', [0.45, 0.92, 0.55]], ['fore_L', 'farm_L', [0.78, 0.6, 0.5]], ['fhand_L', 'fore_L', [0.82, 0.2, 0.66]],
  ['farm_R', 'spine3', [-0.45, 0.92, 0.55]], ['fore_R', 'farm_R', [-0.78, 0.6, 0.5]], ['fhand_R', 'fore_R', [-0.82, 0.2, 0.66]],
  ['thigh_L', 'pelvis', [0.4, 0.88, -0.75]], ['shin_L', 'thigh_L', [0.74, 0.6, -0.5]], ['hfoot_L', 'shin_L', [0.78, 0.2, -0.82]],
  ['thigh_R', 'pelvis', [-0.4, 0.88, -0.75]], ['shin_R', 'thigh_R', [-0.74, 0.6, -0.5]], ['hfoot_R', 'shin_R', [-0.78, 0.2, -0.82]],
];
const TAIL = [[0, 0.93, -0.85, 0.42], [0, 0.9, -1.15, 0.36], [0, 0.76, -1.62, 0.3], [0.08, 0.58, -2.05, 0.23], [0.22, 0.4, -2.42, 0.17], [0.4, 0.26, -2.75, 0.125], [0.58, 0.16, -3.05, 0.09], [0.72, 0.1, -3.32, 0.065], [0.84, 0.07, -3.56, 0.035]];
const TB = ['pelvis', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6', 'tail7'];
// neck roots on the shoulder mass: 0 = the creature's right/front (first head, nearest the player), 1 centre, 2 left, then between and outside
const ANCH = [[-0.36, 1.44, 0.84], [0, 1.52, 0.9], [0.36, 1.44, 0.84], [-0.2, 1.58, 0.68], [0.2, 1.58, 0.68], [-0.56, 1.3, 0.7], [0.56, 1.3, 0.7]];
const SHC = new THREE.Vector3(0, 1.08, 0.5);

// the body as an authored cage: one tube from the tail tip through heavy hips, a deep barrel and a towering shoulder mass
// (the neck stumps rise out of it), sprawled thick legs with broad four-toed hands and feet
const HB = [[-0.95, 1.26, 0.56, 0.44], [-0.75, 1.32, 0.52, 0.5], [-0.5, 1.36, 0.46, 0.55], [-0.25, 1.38, 0.43, 0.59], [0, 1.42, 0.42, 0.62], [0.25, 1.5, 0.45, 0.62], [0.45, 1.57, 0.52, 0.63], [0.65, 1.58, 0.6, 0.58], [0.82, 1.5, 0.7, 0.47], [0.95, 1.34, 0.8, 0.3]]; // [z, top, belly, half-width]
const BJ = Object.fromEntries(BODY.map(([n, , p]) => [n, p]));
const bTrunk = chainWeights(BJ, ['pelvis', 'spine1', 'spine2', 'spine3'], 0.18), bTail = chainWeights(BJ, ['pelvis', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6', 'tail7'], 0.14);
const neckDir = (a) => v3.norm(v3.add(v3.norm(v3.sub(a, SHC.toArray())), [0, 0.83, 0.55]));
const HLEG = { fore: { s: [0.36, 0.95, 0.55], e: [0.78, 0.6, 0.5], w: [0.82, 0.2, 0.66], hand: [0.84, 0.07, 0.8], toe: (a) => [Math.sin(a) * 0.16, -0.012, 0.04 + Math.cos(a) * 0.15], spread: 0.32, b: ['farm', 'fore', 'fhand'] },
  hind: { s: [0.3, 0.92, -0.75], e: [0.74, 0.6, -0.5], w: [0.78, 0.2, -0.82], hand: [0.8, 0.07, -0.68], toe: (a) => [Math.sin(a) * 0.16, -0.012, 0.04 + Math.cos(a) * 0.18], spread: 0.3, b: ['thigh', 'shin', 'hfoot'] } };
function bodyBuild(elder) {
  const e = elder ? 1.06 : 1;
  return (C) => {
    const tail = TAIL.slice(1).reverse().filter((t) => t[2] <= -1.1).map(([x, y, z, r]) => ({ p: [x, y, z], w: r * e, h: r }));
    sweep(C, [...tail, ...HB.map(([z, t, b, w]) => ({ p: [0, (t + b) / 2, z], w: w * e, h: (t - b) / 2 }))], { prof: PROF.keel, b: (p) => (p[2] < -0.7 ? bTail(p) : bTrunk(p)), start: [0.9, 0.06, -3.68], end: [0, 1.08, 1.02] });
    for (const a of ANCH) { const d = neckDir(a); sweep(C, [{ p: v3.add(a, v3.mul(d, -0.42)), w: 0.31, h: 0.29 }, { p: v3.add(a, v3.mul(d, -0.2)), w: 0.29, h: 0.27 }, { p: v3.add(a, v3.mul(d, -0.02)), w: 0.27, h: 0.25 }], { up: [0, 0.3, -1], prof: PROF.oct, b: 'spine3', start: null }); } // the neck stumps
    for (const [s, L] of [[1, '_L'], [-1, '_R']]) for (const G of [HLEG.fore, HLEG.hind]) {
      const m = (p) => [p[0] * s, p[1], p[2]]; const [A, B, P] = G.b.map((x) => x + L); const k = G === HLEG.hind ? 1.12 : 1;
      sweep(C, [{ p: m(G.s), w: 0.24 * k, h: 0.25 * k, b: A }, { p: m(lerp3(G.s, G.e, 0.45)), w: 0.2 * k, h: 0.2 * k, b: A }, { p: m(G.e), w: 0.155 * k, h: 0.16 * k, b: [[A, 0.5], [B, 0.5]] }, { p: m(lerp3(G.e, G.w, 0.4)), w: 0.13 * k, h: 0.125 * k, b: B },
        { p: m(G.w), w: 0.1 * k, h: 0.1 * k, b: [[B, 0.5], [P, 0.5]] }, { p: m(v3.add(G.w, [0.01, -0.08, 0.04])), w: 0.11 * k, h: 0.085, b: P }], { side: [0, 0, 1], prof: PROF.oct });
      const h0 = m(v3.add(G.w, [0.01, -0.13, 0.0])), h1 = m(G.hand); sweep(C, [{ p: h0, w: 0.12 * k, h: 0.055 }, { p: h1, w: 0.14 * k, h: 0.05 }], { prof: PROF.hex, b: P });
      for (let i = 0; i < 4; i++) { const a = (i - 1.5) * G.spread, t = G.toe(a); const o = v3.add(h1, m([Math.sin(a) * 0.05, 0.005, 0])), tip = v3.add(h1, m([t[0], t[1], t[2] - 0.04])); sweep(C, [{ p: o, w: 0.05, h: 0.04 }, { p: lerp3(o, tip, 0.55), w: 0.042, h: 0.034 }], { up: [0, 1, 0], prof: PROF.hex, b: P, end: tip }); }
    }
  };
}
function bodyPainter(P) {
  return (c, o) => {
    const n1 = lowN(c, 2.2) - 0.5; let col = P.side, L = 0.5 + c.ny * 0.05 + (lowN(c, 6) - 0.5) * 0.05; o.ro = 0.42;
    if (c.ny < -0.35 + n1 * 0.2) { col = P.belly; if ((((c.z + (c.b.startsWith('tail') ? 0 : 0)) * 7) % 1 + 1) % 1 < 0.12) L -= 0.08; } // transverse belly scutes
    else {
      const top = c.ny + n1 * 0.5; col = mixq(P.side, P.top, sst(0.15, 0.6, top), 2);
      const band = Math.sin(c.z * 3.1 + n1 * 2.4) > 0.72 && c.ny > -0.1; if (band) col = mixq(col, P.dark, 0.67, 3); // a few broad dark cross-bands, monitor-like
      if (c.ny > 0.8 && Math.abs(c.x) < 0.1 + n1 * 0.06) col = P.dark; // the dorsal stripe
    }
    if (c.b.startsWith('fhand') || c.b.startsWith('hfoot')) { col = c.y < 0.1 && c.ny < 0.3 ? P.dark : mixq(col, P.dark, 0.34, 3); }
    ramp(col, L, o.col);
  };
}
const spineMat = (P, key) => K.uvMat(key, 32, 64, (u, v, o) => { K.tone(P.spine, K.band(0.58 + Math.cos(u * 6.28) * 0.25 - v * 0.15 + (Math.sin(v * 40) > 0.7 ? -0.1 : 0), 4), o.col); if (v > 0.72) K.mixc(o.col, hex('#f0d8b0'), K.sstep(0.72, 0.9, v) * 0.85); o.ro = 0.4; });
const clawMat = (P, key) => K.uvMat(key, 16, 32, (u, v, o) => { K.tone(P.claw, K.band(0.55 + Math.cos(u * 6.28) * 0.3 + v * 0.15, 4), o.col); if (v > 0.8) K.mixc(o.col, hex('#d8c8b0'), 0.5); o.ro = 0.3; });
const curved = (a, dir, len, r, bend = [0, 0, 0], rings = 8, sides = 8) => new K.Loft(rings, sides).set(K.curve([a, [a[0] + dir[0] * len * 0.5 + bend[0] * 0.5, a[1] + dir[1] * len * 0.5 + bend[1] * 0.5, a[2] + dir[2] * len * 0.5 + bend[2] * 0.5], [a[0] + dir[0] * len + bend[0], a[1] + dir[1] * len + bend[1], a[2] + dir[2] * len + bend[2]]]), (t) => r * (1 - t) + 0.003).geo;

const bodyAsset = (elder) => cageAsset(elder ? 'hydra_elder' : 'hydra', { bones: BODY, build: bodyBuild(elder), paint: bodyPainter(elder ? PAL.elder : PAL.base), detail: scaleDetail({ size: 0.034, seam: 0.055 }), atlas: 1024, maxChart: 0.06, woundScale: 1.6,
  woundOk: (p, b) => !b.startsWith('fhand') && !b.startsWith('hfoot') && p[1] > 0.45 && p[2] > -2.3 });

const BODY_CLIPS = {
  // tail lash: coil the tail and haunches away (anticipation), whip it round (impact), overshoot, settle
  attack: [[0, {}], [0.3, { pelvis: [0, -0.18, 0], spine1: [0, -0.12, 0.04], spine3: [-0.12, 0.15, 0], tail1: [0.1, -0.35, 0], tail2: [0.05, -0.35, 0], tail3: [0, -0.3, 0], tail4: [0, -0.25, 0], farm_L: [0.1, 0, 0], thigh_R: [0.15, 0, 0] }],
    [0.48, { pelvis: [0, 0.22, 0], spine1: [0, 0.12, -0.04], spine3: [0.1, -0.15, 0], tail1: [-0.05, 0.4, 0], tail2: [0, 0.45, 0], tail3: [0, 0.45, 0], tail4: [0, 0.4, 0], tail5: [0, 0.3, 0], farm_L: [-0.1, 0, 0] }],
    [0.6, { pelvis: [0, 0.25, 0], spine1: [0, 0.13, 0], spine3: [0.08, -0.12, 0], tail2: [0, 0.3, 0], tail3: [0, 0.45, 0], tail4: [0, 0.5, 0], tail5: [0, 0.5, 0], tail6: [0, 0.4, 0] }], [0.9, {}]],
  // rearing roar: the shoulder mass lifts on locked forelegs, tail rises behind
  cast: [[0, {}], [0.3, { pelvis: [0.08, 0, 0], spine1: [-0.1, 0, 0], spine2: [-0.12, 0, 0], spine3: [-0.18, 0, 0], farm_L: [0.2, 0, 0.15], farm_R: [0.2, 0, -0.15], fore_L: [-0.2, 0, 0], fore_R: [-0.2, 0, 0], tail1: [-0.2, 0, 0], tail2: [-0.15, 0, 0] }],
    [0.8, { pelvis: [0.05, 0, 0], spine2: [-0.06, 0, 0], spine3: [-0.1, 0, 0], tail1: [-0.1, 0, 0] }], [1.3, {}]],
  hurt: [[0, {}], [0.1, { pelvis: [-0.06, 0.1, 0.05], spine1: [-0.08, 0.06, 0.06], spine2: [-0.1, 0.08, 0.05], spine3: [-0.14, 0.1, 0.04], tail1: [0.2, -0.2, 0], tail2: [0.15, -0.2, 0], tail3: [0.1, -0.15, 0], farm_L: [0.2, 0, 0.1], thigh_R: [0.15, 0, 0] }], [0.32, { spine3: [0.05, -0.04, 0], tail2: [-0.05, 0.1, 0] }], [0.65, {}]],
  die: [[0, {}], [0.2, { spine3: [-0.25, 0, 0.05], spine2: [-0.12, 0, 0], tail1: [-0.3, 0, 0], tail2: [-0.2, 0.1, 0], farm_L: [0, 0, 0.2], farm_R: [0, 0, -0.2] }],
    [0.6, { spine3: [0.15, 0, 0.1], spine2: [0.08, 0, 0.06], farm_L: [0, 0, 0.75], farm_R: [0, 0, -0.75], fore_L: [0, 0, -0.6], fore_R: [0, 0, 0.6], thigh_L: [0, 0, 0.7], thigh_R: [0, 0, -0.7], shin_L: [0, 0, -0.5], shin_R: [0, 0, 0.5], tail1: [0.15, 0, 0], tail2: [0.1, 0.1, 0], tail3: [0.05, 0.15, 0] }]],
};
/** build (and cache) geometry + textures ahead of a fight */
export const warmHydra = (elder = false) => { bodyAsset(elder); headAsset(); };

export function createHydra(seed = 1, elder = false) {
  const A = bodyAsset(elder); const P = elder ? PAL.elder : PAL.base; const root = new THREE.Group(); root.name = elder ? 'hydra_elder' : 'hydra';
  const model = new THREE.Group(); root.add(model); const sc = elder ? 1.1 : 1; model.scale.setScalar(sc);
  const api = battleRig(root, 2.2 * sc); const B = makeBones(BODY);
  skinned(A.geo, woundMat(api.own(A.mat), A.wound, [0.1, 0.003, 0.008]), B, model);
  // dorsal spines (bigger over the shoulders), elbow spurs, claws
  const sm = api.own(spineMat(P, elder ? 'hyd-spine-e' : 'hyd-spine')), cm = api.own(clawMat(P, elder ? 'hyd-claw-e' : 'hyd-claw'));
  const ridge = [[0, 1.6, 0.42, 'spine3', 0.36], [0, 1.6, 0.18, 'spine2', 0.4], [0, 1.54, -0.08, 'spine2', 0.38], [0, 1.46, -0.34, 'spine1', 0.34], [0, 1.38, -0.6, 'pelvis', 0.3], [0, 1.32, -0.86, 'pelvis', 0.27], [0, 1.24, -1.1, 'tail1', 0.24], [0, 1.08, -1.4, 'tail1', 0.21], [0, 1.0, -1.65, 'tail2', 0.18], [0, 0.84, -1.9, 'tail2', 0.15], [0.08, 0.74, -2.1, 'tail3', 0.13], [0.15, 0.6, -2.32, 'tail3', 0.11], [0.24, 0.5, -2.5, 'tail4', 0.09], [0.36, 0.4, -2.7, 'tail4', 0.08], [0.48, 0.3, -2.9, 'tail5', 0.07], [0.6, 0.22, -3.08, 'tail6', 0.06], [0.7, 0.16, -3.26, 'tail6', 0.05]];
  const spikes = [], claws = [];
  for (const [x, y, z, b, h] of ridge) { const k = (elder ? 1.35 : 1) * h; spikes.push([curved([x, y - k * 0.35, z], [0, 0.85, -0.5], k, k * 0.22, [0, 0, -k * 0.25]), b]); }
  for (const s of [-1, 1]) {
    const L = s > 0 ? '_L' : '_R';
    for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.32, b = (i - 1.5) * 0.3; claws.push([curved([0.84 * s + Math.sin(a) * 0.16, 0.055, 0.84 + Math.cos(a) * 0.15], [Math.sin(a), -0.35, Math.cos(a)], 0.12, 0.026, [0, -0.04, 0]), 'fhand' + L], [curved([0.8 * s + Math.sin(b) * 0.16, 0.055, -0.64 + Math.cos(b) * 0.18], [Math.sin(b), -0.35, Math.cos(b)], 0.13, 0.026, [0, -0.04, 0]), 'hfoot' + L]); }
    spikes.push([curved([0.86 * s, 0.66, 0.4], [0.3 * s, 0.3, -1], 0.16, 0.04), 'fore' + L]);
    if (elder) spikes.push([curved([0.55 * s, 1.36, 0.45], [0.6 * s, 0.6, -0.5], 0.3, 0.06, [0, 0.05, -0.1]), 'spine3']);
  }
  rigidSkinned(B, spikes, sm, model); rigidSkinned(B, claws, cm, model);
  // neck anchors ride the shoulder bone; +Z points out along the root
  const anchors = ANCH.map((a) => { const o = new THREE.Object3D(); o.position.set(...a); o.lookAt(new THREE.Vector3(...a).sub(SHC).normalize().add(new THREE.Vector3(0, 0.6, 0.4)).normalize().add(new THREE.Vector3(...a))); onBone(B, 'spine3', o); return o; });
  let maxS = 0; const _q = new THREE.Quaternion();
  api.anchor = (i, out = new THREE.Vector3()) => {
    const o = anchors[((i % anchors.length) + anchors.length) % anchors.length]; o.updateWorldMatrix(true, false); out.setFromMatrixPosition(o.matrixWorld);
    out.dir = (out.dir || new THREE.Vector3()).set(0, 0, 1).applyQuaternion(o.getWorldQuaternion(_q)); out.up = (out.up || new THREE.Vector3()).set(0, 0.5, -1).normalize().applyQuaternion(root.getWorldQuaternion(_q)); maxS = Math.max(maxS, root.scale.x); out.s = maxS > 0 ? root.scale.x / maxS : 1; out.elder = elder; out.dead = st.dead > 0; return out;
  };
  for (const m of [...root.children]) m.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && api.mats.indexOf(o.material) < 0 && o.material.map) o.material = api.own(o.material); });
  api.head = B.map.spine3; api.bones = B.map; api.impactTime = 0.48; api.attackTime = 0.9;
  const st = api.st; const PZ = {}; let impactDone = true; const kb = new Spring(0, 8, 0.5);
  const FOL = { tail1: [7, 0.32], tail2: [6, 0.3], tail3: [5.2, 0.28], tail4: [4.6, 0.26], tail5: [4.2, 0.25], tail6: [3.8, 0.24], tail7: [3.5, 0.24] };
  const parentOf = Object.fromEntries(BODY.map(([n, p]) => [n, p])); const SPR = {}; for (const [n, [w, z]] of Object.entries(FOL)) { const a = []; for (let p = parentOf[n]; p; p = parentOf[p]) a.push(p); SPR[n] = { anc: a, s: [0, 1, 2].map(() => new Spring(0, w, z)) }; }
  api.onAct = (m) => { if (m === 'attack') impactDone = false; if (m === 'hurt') kb.kick(-2); };
  api.update = (dt) => {
    api.common(dt, st.mode === 'attack' ? 0.9 : st.mode === 'hurt' ? 0.65 : 1.3); kb.update(dt); const t = st.t + seed * 0.9;
    if (!impactDone && st.mode === 'attack' && st.modeT >= api.impactTime) { impactDone = true; api.onImpact?.(); }
    for (const k in PZ) delete PZ[k];
    const br = Math.sin(t * 1.2), sw = Math.sin(t * 0.5);
    add(PZ, 'pelvis', 0, sw * 0.03, 0); add(PZ, 'spine1', br * 0.012, -sw * 0.02, 0); add(PZ, 'spine2', br * 0.02, -sw * 0.02, 0); add(PZ, 'spine3', -br * 0.03, -sw * 0.03, sw * 0.02);
    for (let i = 1; i <= 7; i++) add(PZ, 'tail' + i, Math.sin(t * 0.9 - i * 0.5) * 0.015 * i, Math.sin(t * 0.8 - i * 0.55) * 0.07 + sw * 0.03, 0);
    add(PZ, 'farm_L', br * 0.01); add(PZ, 'farm_R', -br * 0.01);
    const clip = st.dead > 0 ? 'die' : BODY_CLIPS[st.mode] ? st.mode : null; if (clip) sample(BODY_CLIPS[clip], st.dead > 0 ? st.deadT : st.modeT, PZ);
    for (const [n, S] of Object.entries(SPR)) { const own = PZ[n] || [0, 0, 0]; const base = [0, 0, 0]; for (const a of S.anc) { const p = PZ[a]; if (p) { base[0] += p[0]; base[1] += p[1]; base[2] += p[2]; } } const o = (PZ[n] = [0, 0, 0]); for (let j = 0; j < 3; j++) { S.s[j].target = base[j] + own[j]; S.s[j].update(dt); o[j] = S.s[j].value - base[j]; } }
    apply(B, PZ);
    model.position.set(0, br * 0.015, st.lunge.value * 0.06 + kb.value * 0.08); model.rotation.set(-kb.value * 0.02 - st.lift.value * 0.03, 0, 0);
    if (st.dead > 0) { const T = st.deadT; const f = Math.min(1, Math.max(0, (T - 0.2) / 0.4)); let d = f * f; if (T > 0.6) { const u = T - 0.6; d = 1 - Math.exp(-u * 8) * Math.sin(u * 24) * 0.08; } model.position.y = -d * 0.42 * sc; model.rotation.z = d * 0.12; }
  };
  return api;
}

// ================================================================== head + neck
const HEAD = [['head', null, [0, 0, 0]], ['jaw', 'head', [0, -0.035, -0.06]]];
// the head as an authored cage (head space: +z forward, the neck enters the back of the skull): a long reptile skull widest
// over the jaw muscles, heavy brow ridges over slit-pupilled eyes, a tapering snout, and a lower jaw tucked inside the lips
const HHEAD = [[-0.2, 0.1, -0.06, 0.1], [-0.12, 0.15, -0.042, 0.135], [-0.03, 0.162, -0.032, 0.142], [0.06, 0.15, -0.026, 0.13], [0.14, 0.116, -0.025, 0.1], [0.24, 0.096, -0.025, 0.086], [0.34, 0.085, -0.022, 0.075], [0.41, 0.07, -0.018, 0.058], [0.45, 0.05, -0.012, 0.04]];
const HJAW = [[-0.1, 0.085, -0.1, 0.126], [-0.02, 0.097, -0.1, 0.13], [0.1, 0.088, -0.092, 0.106], [0.22, 0.067, -0.082, 0.082], [0.33, 0.058, -0.073, 0.07], [0.41, 0.05, -0.064, 0.053]]; // its widest line meets the lips
let HEYES = [];
function headBuild(C) {
  sweep(C, HHEAD.map(([z, t, b, w]) => ({ p: [0, (t + b) / 2, z], w, h: (t - b) / 2 })), { prof: PROF.keel, b: 'head', end: [0, 0.02, 0.472] });
  sweep(C, HJAW.map(([z, t, b, w]) => ({ p: [0, (t + b) / 2, z], w, h: (t - b) / 2 })), { prof: PROF.keel, b: 'jaw', end: [0, -0.048, 0.44] });
  for (const s of [1, -1]) sweep(C, [{ p: [0.075 * s, 0.13, -0.04], w: 0.022, h: 0.016 }, { p: [0.098 * s, 0.142, 0.03], w: 0.034, h: 0.026 }, { p: [0.1 * s, 0.132, 0.1], w: 0.03, h: 0.022 }], { up: [0.4 * s, 1, 0], prof: PROF.hex, b: 'head', start: [0.06 * s, 0.12, -0.08], end: [0.09 * s, 0.11, 0.15] }); // brow ridges
  HEYES = eyePair(C, { from: [0.04, 0.08, 0.07], dir: [1, 0.22, 0.35], n: [0.86, 0.2, 0.46], up: [0, 0.5, -1], size: [0.03, 0.017], sink: 0.002 });
}
function headPainter(P) {
  return (c, o) => {
    const ax = Math.abs(c.x); let col = P.side, L = 0.5 + c.ny * 0.06 + (lowN(c, 20) - 0.5) * 0.05; o.ro = 0.4;
    if (c.b === 'jaw') { if (c.ny > 0.5 && ax < 0.06) { ramp(hex('#6a1a2a'), 0.42, o.col); return; } col = c.ny < -0.3 ? P.belly : P.side; if (c.ny < -0.3 && ((c.z * 26) % 1 + 1) % 1 < 0.14) L -= 0.07; }
    else {
      if (c.ny < -0.5 && ax < 0.05 && c.z > -0.1) { ramp(hex('#6a1a2a'), 0.42, o.col); return; } // palate
      if (c.z > 0.4 && Math.hypot(ax - 0.032, c.y - 0.052) < 0.011 && c.nz > 0.2) { o.col = [16, 12, 14]; return; } // nostrils
      col = mixq(P.side, P.top, sst(0.3, 0.7, c.ny + (lowN(c, 12) - 0.5) * 0.4), 2);
      for (const e of HEYES) { const d = v3.sub([c.x, c.y, c.z], e.c); if (Math.sign(c.x) === e.s && Math.abs(d[1] + d[2] * 0.25) < 0.012 && d[2] < -0.02 && d[2] > -0.17) col = P.dark; } // the dark stripe back from the eye
      if (c.y > 0.12 && ax > 0.07 && c.z > -0.06 && c.z < 0.13) col = mixq(P.top, P.dark, 0.5, 2); // brow ridges
    }
    ramp(col, L, o.col);
  };
}
const HL = 2.1, NB = 8; // neck rest length (world units) and bone count
const neckR = (v) => (0.25 - v * 0.1) * (1 + Math.sin(v * Math.PI * 3) * 0.04);
let HCACHE = null;
function headAsset() {
  if (HCACHE) return HCACHE;
  const P = PAL.base; const HA = cageAsset('hydra_head', { bones: HEAD, build: headBuild, paint: headPainter(P), detail: scaleDetail({ size: 0.016, seam: 0.07, tip: 0.1, skip: (c, o) => o.ro < 0.38 }), atlas: 768, maxChart: 0.02, woundScale: 0.4, woundOk: (p, b) => b === 'head' && p[2] < 0.3 && p[1] > 0.0 });
  // neck: straight rest tube along +Z (dorsal +Y), skinned across the 8 neck bones
  const neck = new K.Loft(32, 16).set((t, p) => p.set(0, 0, t * HL), (t) => [neckR(t) * 1.12, neckR(t)], {});
  skinAttrs(neck.geo, { names: [...Array(NB).keys()].map((i) => 'n' + i) }, (i) => { const v = Math.floor(i / (neck.M + 1)) / (neck.R - 1); const x = Math.min(NB - 1e-3, v * NB); const b = Math.floor(x), f = x - b; if (f < 0.5) return b > 0 ? [['n' + b, 0.5 + f], ['n' + (b - 1), 0.5 - f]] : [['n0', 1]]; return b < NB - 1 ? [['n' + b, 1.5 - f], ['n' + (b + 1), f - 0.5]] : [['n' + b, 1]]; });
  const neckMat = K.paintedMat(K.paintUV(256, 1024, (u, v, o) => {
    const vv = v * 7; const belly = Math.abs(u - 0.5) < 0.15; o.ro = 0.4;
    if (belly) { const pl = (vv * 3.2) % 1; K.tone(P.belly, K.band(0.55 + Math.cos((u - 0.5) * 9) * 0.08 - pl * 0.24 + (pl > 0.88 ? -0.2 : 0), 4), o.col); return; }
    const n1 = K.vnoise(u * 3, vv * 0.8, 5) - 0.5; const dors = Math.abs(u - 0.5) > 0.36 + n1 * 0.06, band = Math.sin(vv * 1.4 + n1 * 2.4) > 0.75;
    let c = dors ? P.top : P.side; if (band && Math.abs(u - 0.5) > 0.22) c = K.mixc([...c], P.dark, 0.6); if (Math.abs(u - 0.5) > 0.47) c = P.dark;
    // keeled diamond scales in rows down the neck: a lit rim toward the head, a dark overlap seam behind (UV space: no swimming)
    const sp = u * 18 + vv * 4.2, sq = u * 18 - vv * 4.2, fp = sp - Math.floor(sp), fq = sq - Math.floor(sq), e = Math.min(fp, 1 - fp, fq, 1 - fq), lb = (fp - fq) / 2, hs = K.vnoise(Math.floor(sp) * 3.1, Math.floor(sq) * 1.7, 2);
    K.tone(c, K.band(0.55 + Math.cos(u * Math.PI * 2) * 0.12 + (e < 0.07 ? -0.2 : lb > 0.16 ? 0.12 : lb < -0.2 ? -0.08 : 0) + (hs > 0.72 ? 0.06 : 0), 5), o.col);
  }));
  for (const k of ['map', 'emissiveMap']) if (neckMat[k]) neckMat[k].wrapS = neckMat[k].wrapT = THREE.RepeatWrapping;
  const nw = K.paintUV(128, 512, (u, v, o) => { // neck gashes in UV space (u round, v along)
    let thr = 1, kind = 0; const cuts = [[0.22, 0.35, 0.15], [0.72, 0.6, 0.35], [0.3, 0.78, 0.55], [0.85, 0.2, 0.75], [0.6, 0.45, 0.9]];
    for (const [cu, cv, th] of cuts) { const du = u - cu, dv = (v - cv) * 4; const a = du * 0.8 + dv * 0.6, x = -du * 0.6 + dv * 0.8; const half = 0.035 * Math.sqrt(Math.max(0, 1 - (a / 0.1) ** 2)); let k = Math.abs(a) < 0.1 ? (Math.abs(x) < half * 0.5 ? 1 : Math.abs(x) < half ? 0.6 : Math.abs(x) < half * 2.4 ? 0.3 : 0) : 0; if (k && th < thr) { thr = th; kind = k; } }
    o.col[0] = thr * 255; o.col[1] = kind * 255; o.col[2] = 0;
  });
  return (HCACHE = { geo: HA.geo, mat: HA.mat, wound: HA.wound, neckGeo: neck.geo, neckMat, neckWound: woundTex(nw.canvas) });
}
function capGeo() { // the bloody cut face of a severed neck: flesh rings round a white bone core
  const g = new THREE.LatheGeometry([[0, 0.025], [0.04, 0.024], [0.09, 0.016], [0.13, 0.006], [0.15, -0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 9); g.rotateX(Math.PI / 2); return g;
}
const capMat = () => K.uvMat('hyd-cap', 64, 64, (u, v, o) => { const r = v + Math.sin(u * 37) * 0.03; if (r < 0.14) K.tone(hex('#eadcc0'), K.band(0.62 - r, 3), o.col); else if (r < 0.86) { const pool = K.vnoise(u * 9, r * 6, 4) > 0.55; K.tone(pool ? hex('#4a0610') : hex('#9a1424'), K.band(0.5 + Math.sin(r * 34) * 0.08 - (r - 0.14) * 0.25, 4), o.col); } else K.tone(PAL.base.side, 0.4, o.col); o.ro = 0.2; });

const HEAD_CLIPS = { // head-group offsets: [px, py, pz, rx, ry, rz]; bite anticipation (rear back, gape), strike, snap shut, recover
  attack: [[0, {}], [0.24, { h: [0, 0.32, -0.42], r: [-0.55, 0, 0], jaw: [0.95, 0, 0] }], [0.32, { h: [0, -0.32, 0.75], r: [0.4, 0, 0], jaw: [0.9, 0, 0] }], [0.37, { h: [0, -0.36, 0.82], r: [0.45, 0, 0], jaw: [0.0, 0, 0] }], [0.5, { h: [0, -0.3, 0.7], r: [0.35, 0, 0.05], jaw: [0.05, 0, 0] }], [0.8, {}]],
  cast: [[0, {}], [0.3, { h: [0, 0.3, -0.25], r: [-0.5, 0, 0.2], jaw: [0.85, 0, 0] }], [0.6, { h: [0, 0.32, -0.22], r: [-0.45, 0.3, -0.25], jaw: [0.8, 0, 0] }], [0.9, { h: [0, 0.2, -0.1], r: [-0.3, -0.3, 0.2], jaw: [0.6, 0, 0] }], [1.3, {}]],
  hurt: [[0, {}], [0.08, { h: [0.1, 0.12, -0.38], r: [-0.4, 0.55, 0.35], jaw: [0.7, 0, 0] }], [0.28, { h: [0.04, 0.02, -0.12], r: [-0.1, 0.15, 0.1], jaw: [0.3, 0, 0] }], [0.65, {}]],
  die: [[0, {}], [0.12, { h: [0.05, 0.25, -0.35], r: [-0.6, 0.4, 0.3], jaw: [1.0, 0, 0] }]],
};
export function createHydraHead(seed = 1) {
  const A = headAsset(); const root = new THREE.Group(); root.name = 'hydra_head';
  const api = battleRig(root, 0.8); const st = api.st;
  const hb = makeBones(HEAD); const head = new THREE.Group(); head.scale.setScalar(1.35); root.add(head);
  const hmat = woundMat(api.own(A.mat), A.wound, [0.1, 0.003, 0.008]); const hm = skinned(A.geo, hmat, hb, head);
  const P = PAL.base; const fang = api.own(K.uvMat('hyd-fang', 16, 32, (u, v, o) => { K.tone(hex('#f2e6c8'), K.band(0.62 + Math.cos(u * 6.28) * 0.2 - v * 0.15, 3), o.col); o.ro = 0.3; }));
  const teeth = [], crest = [];
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { // fangs: long front pair, rows tapering back; lower row on the jaw
    const z = 0.36 - i * 0.05, x = s * (0.05 + i * 0.006); const L = i === 1 ? 0.075 : 0.045 - i * 0.003;
    teeth.push([curved([x, -0.022, z], [0, -1, 0.15], L, 0.011 - i * 0.0008, [0, 0, -0.01], 5, 5), 'head'], [curved([x * 0.9, -0.045, z - 0.02], [0, 1, 0.1], L * 0.75, 0.009, [0, 0, 0.005], 5, 5), 'jaw']);
  }
  const tongue = new K.Loft(14, 8).set(K.curve([[0, -0.06, -0.02], [0, -0.055, 0.14], [0, -0.05, 0.28]]), (t) => [0.028 * (1 - t * 0.5), 0.008]);
  rigidSkinned(hb, [[tongue.geo, 'jaw']], api.own(K.uvMat('hyd-tongue', 16, 32, (u, v, o) => K.tone(hex('#b8384a'), K.band(0.5 + Math.cos(u * 6.28) * 0.2, 3), o.col))), head);
  const sm = api.own(spineMat(P, 'hyd-spine')); // horn crest fanning back off the skull, cheek spurs
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.32; crest.push([curved([Math.sin(a) * 0.08, 0.1 + Math.cos(a) * 0.03, -0.1], [Math.sin(a) * 0.5, 0.55, -1], 0.2 - Math.abs(i - 2) * 0.03, 0.026, [0, 0.05, 0]), 'head']); }
  for (const s of [-1, 1]) crest.push([curved([0.13 * s, -0.01, -0.08], [0.7 * s, -0.1, -1], 0.12, 0.018), 'head'], [curved([0.1 * s, 0.13, 0.04], [0.5 * s, 0.7, -0.6], 0.09, 0.016), 'head']);
  rigidSkinned(hb, teeth, fang, head); rigidSkinned(hb, crest, sm, head); rigidSkinned(hb, HEYES.map((e) => [eyeGeo(e), 'head']), api.own(eyeMat('hydra', [[96, 70, 12], [222, 182, 64], [196, 154, 48]], 'slit')), head);
  // neck: skinned tube on a bone chain whose world matrices are solved each frame (lives in api.neckGroup)
  const neckGroup = new THREE.Group(); neckGroup.name = 'hydra_neck';
  const nb = makeBones([...Array(NB).keys()].map((i) => ['n' + i, i ? 'n' + (i - 1) : null, [0, 0, (i * HL) / NB]]));
  const nmat = woundMat(api.own(A.neckMat), A.neckWound, [0.1, 0.003, 0.008]); const neck = skinned(A.neckGeo, nmat, nb, neckGroup);
  for (const b of nb.bones) b.matrixAutoUpdate = false;
  rigidSkinned(nb, [...Array(NB - 1).keys()].map((j) => { const i = j + 1; return [curved([0, neckR(i / NB) * 0.92, (i * HL) / NB], [0, 0.8, -0.6], 0.09, 0.02), 'n' + i]; }), sm, neckGroup);
  const capM = api.own(capMat()); capM.side = THREE.DoubleSide; const cap = K.mesh(capGeo(), capM); cap.position.set(0, 0, HL / NB); cap.visible = false; nb.map['n' + (NB - 1)].add(cap);
  api.neckGroup = neckGroup; api.anchorPos = null; api.head = head; api.jaw = hb.map.jaw; api.impactTime = 0.34; api.attackTime = 0.8;
  for (const m of [...head.children, ...neckGroup.children]) m.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && api.mats.indexOf(o.material) < 0 && o.material.map) o.material = api.own(o.material); });

  // ---- neck solver state
  const pts = Array.from({ length: NB + 1 }, () => new THREE.Vector3()); const spr = Array.from({ length: NB + 1 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), init: false }));
  const W = Array.from({ length: NB }, () => new THREE.Matrix4()); const inv = new THREE.Matrix4(), tmp = new THREE.Matrix4();
  const upA = new THREE.Vector3(0, 0.45, -0.9), A0 = new THREE.Vector3(), dA = new THREE.Vector3(), H = new THREE.Vector3(), dH = new THREE.Vector3(), hUp = new THREE.Vector3(), up = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), q = new THREE.Vector3();
  const bez = (s, out) => { const u = 1 - s; return out.copy(A0).multiplyScalar(u * u * u).addScaledVector(c1, 3 * u * u * s).addScaledVector(c2, 3 * u * s * s).addScaledVector(H, s * s * s); };
  const samp = Array.from({ length: 33 }, () => new THREE.Vector3()); const cum = new Float32Array(33);
  const arc = (h1, h2) => { c1.copy(A0).addScaledVector(dA, h1); c2.copy(H).addScaledVector(dH, h2); let L = 0; for (let i = 0; i <= 32; i++) { bez(i / 32, samp[i]); if (i) L += samp[i].distanceTo(samp[i - 1]); cum[i] = L; } return L; };
  let lostT = 0, severed = false, cut = 0, headFree = null, lastA = new THREE.Vector3(0, 0, 0), haveA = false, sAnchor = 1, maxRS = 0, elderTint = false;
  const hv = new THREE.Vector3(), hw = new THREE.Vector3();
  api.severHead = () => { // detach the head (world transform kept) and leave a capped stump; returns the head for VFX to drop
    if (!severed) { severed = true; cut = 0; cap.visible = true; }
    if (headFree !== 'external') { let sc = root; while (sc.parent) sc = sc.parent; head.updateWorldMatrix(true, false); if (sc !== root) sc.attach(head); headFree = 'external'; }
    return head;
  };
  const HP = {}; let impactDone = true;
  api.onAct = (m) => { if (m === 'attack') impactDone = false; };
  api.update = (dt) => {
    api.common(dt, st.mode === 'attack' ? 0.8 : st.mode === 'hurt' ? 0.65 : 1.3); const t = st.t + seed * 2.1;
    if (!impactDone && st.mode === 'attack' && st.modeT >= api.impactTime) { impactDone = true; api.onImpact?.(); }
    if (st.dead > 0 && !severed && st.deadT > 0.14) { severed = true; cut = 0; cap.visible = true; headFree = 'drop'; hv.set(0.4, 1.2, -0.6); hw.set(3, 1.5, 2); }
    // head: weaving idle + clip offsets (position in root space, rotation as euler)
    for (const k in HP) delete HP[k];
    const clip = st.dead > 0 ? 'die' : HEAD_CLIPS[st.mode] ? st.mode : null; if (clip) sample(HEAD_CLIPS[clip], st.dead > 0 ? st.deadT : st.modeT, HP);
    const h = HP.h || [0, 0, 0], r = HP.r || [0, 0, 0];
    if (!headFree) {
      head.position.set(Math.sin(t * 1.1) * 0.1 + h[0], Math.sin(t * 1.5) * 0.08 + Math.sin(t * 0.6) * 0.05 + h[1] - st.hit.value * 0.02, Math.sin(t * 0.8) * 0.05 + h[2] + st.lunge.value * 0.08);
      head.rotation.set(0.12 + Math.sin(t * 1.3 + 0.5) * 0.1 + r[0], Math.sin(t * 0.7) * 0.25 + r[1], Math.sin(t * 0.9) * 0.1 + r[2], 'YXZ');
    } else if (headFree === 'drop') { // our own fall when nobody took the head: gravity, ground bounce, tumble
      hv.y -= 9.8 * dt; head.position.addScaledVector(hv, dt); head.rotation.x += hw.x * dt; head.rotation.z += hw.z * dt;
      const gy = -root.position.y / (root.scale.y || 1) + 0.12; if (head.position.y < gy) { head.position.y = gy; if (hv.y < -1) { hv.y *= -0.32; hv.x *= 0.6; hv.z *= 0.6; hw.multiplyScalar(0.5); } else { hv.set(0, 0, 0); hw.multiplyScalar(0.9); } }
    }
    hb.map.jaw.rotation.x = (HP.jaw ? HP.jaw[0] : 0) + (headFree ? 0.9 : 0.035 + Math.max(0, Math.sin(t * 0.9)) ** 8 * 0.22 + (st.talk > 0 ? Math.abs(Math.sin(t * 16)) * 0.45 : 0)); // mostly shut, a slow hiss now and then
    // ---- neck: anchor (from the body) to the back of the skull
    if (!neckGroup.parent) root.add(neckGroup);
    root.updateWorldMatrix(true, true);
    const aOK = api.anchorPos && api.anchorPos.lengthSq() > 1e-8;
    if (aOK) { A0.copy(api.anchorPos); dA.copy(api.anchorPos.dir || Y.set(0, 1, 0)); if (api.anchorPos.up) upA.copy(api.anchorPos.up); sAnchor = api.anchorPos.s ?? 1; lastA.copy(A0); haveA = true; if (api.anchorPos.elder && !elderTint) { elderTint = true; for (const m of api.mats) { m.userData.tint = new THREE.Color(0.66, 0.76, 0.62); m.color.copy(m.userData.tint); } } }
    else if (haveA) { A0.copy(lastA); lostT += dt; }
    else { A0.set(0, -1.7, -1.5).applyMatrix4(root.matrixWorld); dA.set(0, 0.7, 0.7).transformDirection(root.matrixWorld); }
    maxRS = Math.max(maxRS, root.scale.x); const rs = maxRS > 0 ? root.scale.x / maxRS : 1;
    let len = HL;
    if (!severed) {
      H.set(0, -0.01, -0.12).applyMatrix4(head.matrixWorld); dH.set(0, 0, -1).transformDirection(head.matrixWorld); hUp.set(0, 1, 0).transformDirection(head.matrixWorld);
      const D = A0.distanceTo(H); const want = Math.max(0.9, D * 1.14); let lo = 0.05, hi = 3.5; if (arc(lo * D, lo * D) < want) for (let it = 0; it < 12; it++) { const m = (lo + hi) / 2; if (arc(m * D, m * D) < want) lo = m; else hi = m; } arc(lo * D, lo * D); len = cum[32];
    } else { // stump: retracts and droops, the cut face capped
      cut = Math.min(1, cut + dt * 2.5); len = HL * (1 - cut * 0.72); const droop = 0.25 + cut * 0.35 + Math.sin(t * 2) * 0.03;
      H.copy(A0).addScaledVector(dA, len * 0.85); H.y -= droop * len; dH.copy(dA).multiplyScalar(-1); dH.y += 0.6; dH.normalize(); hUp.set(0, 1, 0);
      arc(len * 0.4, len * 0.3); len = cum[32];
    }
    // points evenly along the arc, each on a spring (secondary motion) except the pinned ends
    for (let i = 0; i <= NB; i++) {
      const s = (i / NB) * cum[32]; let j = 1; while (j < 32 && cum[j] < s) j++; const f = (s - cum[j - 1]) / Math.max(1e-6, cum[j] - cum[j - 1]); q.copy(samp[j - 1]).lerp(samp[j], f);
      if (!severed) q.addScaledVector(Y.set(0, 1, 0), Math.sin(t * 1.7 - i * 0.7) * 0.03 * Math.sin((i / NB) * Math.PI));
      const S = spr[i]; if (!S.init || i === 0 || (i === NB && !severed)) { S.p.copy(q); S.v.set(0, 0, 0); S.init = true; }
      else { const w = 26 - i * 1.6, z = 0.55; const n = Math.ceil(dt / 0.008); const hh = dt / n; for (let k = 0; k < n; k++) { S.v.x += ((q.x - S.p.x) * w * w - S.v.x * 2 * z * w) * hh; S.v.y += ((q.y - S.p.y) * w * w - S.v.y * 2 * z * w) * hh; S.v.z += ((q.z - S.p.z) * w * w - S.v.z * 2 * z * w) * hh; S.p.addScaledVector(S.v, hh); } }
      pts[i].copy(S.p);
    }
    // frames: chord-aligned Z, parallel-transported dorsal Y blended toward the head's up near the skull
    up.copy(upA); const thick = (severed ? 1 : rs) * Math.max(0.001, sAnchor) * Math.max(0, 1 - lostT / 0.7);
    for (let i = 0; i < NB; i++) {
      Z.subVectors(pts[i + 1], pts[i]); const segL = Math.max(1e-4, Z.length()); Z.divideScalar(segL);
      up.addScaledVector(Z, -up.dot(Z)); const w = (i / (NB - 1)) ** 2; Y.copy(hUp).addScaledVector(Z, -hUp.dot(Z)); up.lerp(Y, w * 0.6); if (up.lengthSq() < 1e-6) up.set(1, 0, 0).addScaledVector(Z, -Z.x); up.normalize();
      X.crossVectors(up, Z).normalize(); const rad = thick * (severed && i >= NB - 2 ? 1.25 : 1);
      W[i].makeBasis(X.clone().multiplyScalar(rad), up.clone().multiplyScalar(rad), Z.clone().multiplyScalar((segL / (HL / NB)) * Math.max(0.05, 1))).setPosition(pts[i]);
    }
    neckGroup.updateWorldMatrix(true, false); inv.copy(neckGroup.matrixWorld).invert();
    for (let i = 0; i < NB; i++) { const b = nb.map['n' + i]; if (i === 0) b.matrix.multiplyMatrices(inv, W[0]); else b.matrix.multiplyMatrices(tmp.copy(W[i - 1]).invert(), W[i]); b.matrixWorldNeedsUpdate = true; }
    neckGroup.visible = thick > 0.02;
  };
  return api;
}
