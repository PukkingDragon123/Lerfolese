// The prologue's tutorial foe: a FAT raccoon, hand-built as an authored low-poly cage (wolf.js quadCage): a round sagging
// barrel on short legs with the rump carried high, plantigrade hind feet flat on the ground, clever black hands with
// five fingers, a broad face with sideways cheek ruffs, a short pointed muzzle, rounded ears (the right one torn), and a
// fat ringed tail. Painted calm: the bandit mask, white brows and muzzle, the dark nose stripe, a grizzled grey-brown
// coat with a darker back, dark legs and hands, the tail's rings feathered into locks where they meet.
// Attack: the BELLY FLOP. He rears up, wobbles, and throws his whole round self forward.
import { K, hex, cageAsset, createGeneric, curved, rigidSkinned, add } from './kit.js';
import { quadCage, eyeMat, eyeGeo, ramp, flow, feather, FE, lowN, mixq, sst, v3, loop, F4, furDetail, clawParts, clawMat } from './wolf.js';

// ---------------------------------------------------------------- the cage tables (see wolf.js for the layout of each)
const TRUNK = [ // [A top [z, y], B bottom [z, y], half-widths at F8, ruff jag]
  [[-0.295, 0.378], [-0.305, 0.27], [0.03, 0.06, 0.08, 0.09, 0.09, 0.08, 0.06, 0.03]], // rump, around the tail root
  [[-0.255, 0.402], [-0.265, 0.2], [0.04, 0.08, 0.11, 0.125, 0.128, 0.12, 0.095, 0.05]], // croup, carried high
  [[-0.19, 0.42], [-0.195, 0.15], [0.045, 0.09, 0.125, 0.142, 0.146, 0.138, 0.112, 0.06], 0.09], // hips
  [[-0.11, 0.426], [-0.105, 0.118], [0.048, 0.095, 0.132, 0.152, 0.158, 0.152, 0.126, 0.068], 0.09], // loin over the sagging belly
  [[-0.03, 0.42], [-0.025, 0.104], [0.05, 0.098, 0.136, 0.158, 0.166, 0.161, 0.135, 0.072], 0.09], // the belly, its lowest and widest
  [[0.05, 0.408], [0.055, 0.112], [0.048, 0.094, 0.13, 0.152, 0.158, 0.152, 0.126, 0.066], 0.09], // ribs
  [[0.125, 0.393], [0.13, 0.14], [0.045, 0.088, 0.12, 0.138, 0.14, 0.132, 0.106, 0.055], 0.09], // chest
  [[0.185, 0.379], [0.19, 0.18], [0.042, 0.08, 0.106, 0.118, 0.118, 0.108, 0.085, 0.045]], // shoulders, lower than the rump
  [[0.235, 0.374], [0.24, 0.22], [0.04, 0.074, 0.095, 0.104, 0.104, 0.095, 0.075, 0.04], 0.08], // neck base
  [[0.275, 0.386], [0.28, 0.252], [0.042, 0.078, 0.1, 0.112, 0.114, 0.106, 0.086, 0.045], 0.12],
  [[0.31, 0.416], [0.316, 0.28], [0.036, 0.068, 0.092, 0.108, 0.115, 0.108, 0.086, 0.045], 0.22], // the cheek ruffs, pointing back
  [[0.345, 0.432], [0.345, 0.304], [0.034, 0.062, 0.082, 0.093, 0.096, 0.088, 0.07, 0.036]], // broad cranium
  [[0.375, 0.42], [0.372, 0.318], [0.026, 0.047, 0.059, 0.064, 0.064, 0.058, 0.047, 0.03]], // the brow and the eyes
  [[0.398, 0.394], [0.395, 0.325], [0.019, 0.033, 0.041, 0.044, 0.044, 0.041, 0.035, 0.024]], // stop
  [[0.42, 0.373], [0.418, 0.329], [0.015, 0.025, 0.03, 0.032, 0.032, 0.03, 0.026, 0.018]], // muzzle
  [[0.44, 0.361], [0.438, 0.333], [0.011, 0.018, 0.021, 0.023, 0.023, 0.021, 0.018, 0.013]], // nose leather
];
const FORE = [ // the arm grows out of the barrel's underside; a little hand at the end
  [[0.22, 0.3], [0.15, 0.3], 0.055, [0.022, 0.0293, 0.0293, 0.022], [['spine3', 0.7], ['farm', 0.3]]],
  [[0.225, 0.24], [0.15, 0.24], 0.068, [0.0305, 0.039, 0.039, 0.0305], 'farm'],
  [[0.215, 0.18], [0.145, 0.18], 0.08, [0.0317, 0.039, 0.0366, 0.0268], 'farm'],
  [[0.205, 0.145], [0.15, 0.14], 0.084, [0.0293, 0.0366, 0.0342, 0.0244], [['farm', 0.5], ['fore', 0.5]]], // elbow
  [[0.2, 0.11], [0.16, 0.105], 0.084, [0.0244, 0.0305, 0.0281, 0.0207], 'fore'],
  [[0.2, 0.072], [0.165, 0.068], 0.083, [0.0207, 0.0256, 0.0244, 0.0183], 'fore'],
  [[0.2, 0.048], [0.168, 0.045], 0.082, [0.0195, 0.0244, 0.0232, 0.0183], [['fore', 0.5], ['fpaw', 0.5]]], // wrist
  [[0.218, 0.03], [0.168, 0.028], 0.082, [0.0268, 0.0317, 0.0317, 0.0244], 'fpaw'], // the palm
  [[0.232, 0.012], [0.166, 0.012], 0.082, [0.0293, 0.0342, 0.0342, 0.0268], 'fpaw'],
];
const HIND = [ // plantigrade: the knee forward under the belly, the heel down, a long flat sole
  [[-0.15, 0.36], [-0.26, 0.36], 0.055, [0.0244, 0.0342, 0.0342, 0.0244], [['pelvis', 0.6], ['thigh', 0.4]]],
  [[-0.13, 0.29], [-0.27, 0.29], 0.075, [0.0366, 0.0488, 0.0488, 0.0366], [['pelvis', 0.3], ['thigh', 0.7]]],
  [[-0.12, 0.22], [-0.25, 0.23], 0.09, [0.039, 0.0512, 0.0488, 0.0366], 'thigh'], // the haunch
  [[-0.11, 0.165], [-0.2, 0.17], 0.095, [0.0342, 0.0427, 0.039, 0.0293], [['thigh', 0.5], ['shin', 0.5]]], // the knee
  [[-0.15, 0.12], [-0.225, 0.12], 0.096, [0.0268, 0.0342, 0.0317, 0.0244], 'shin'],
  [[-0.18, 0.08], [-0.235, 0.075], 0.096, [0.0232, 0.0293, 0.0268, 0.0207], 'shin'],
  [[-0.195, 0.05], [-0.24, 0.042], 0.096, [0.022, 0.0268, 0.0256, 0.0195], [['shin', 0.5], ['hock', 0.5]]], // the heel
  [[-0.16, 0.035], [-0.245, 0.03], 0.096, [0.0268, 0.0317, 0.0317, 0.0244], 'hock'],
  [[-0.11, 0.018], [-0.25, 0.016], 0.097, [0.0293, 0.0342, 0.0342, 0.0268], 'hock'], // the sole
  [[-0.1, 0.006], [-0.25, 0.006], 0.097, [0.0293, 0.0342, 0.0342, 0.0268], 'hock'],
];
const JAW = [[[0.35, 0.318], [0.352, 0.296], [0.03, 0.03, 0.022]], [[0.38, 0.322], [0.382, 0.3], [0.024, 0.025, 0.018]], [[0.405, 0.326], [0.405, 0.307], [0.018, 0.018, 0.013]], [[0.428, 0.33], [0.426, 0.316], [0.012, 0.011, 0.008]]];
// a shorter, rounder barrel: everything behind the shoulders is drawn in toward them (the tail follows by hand)
const SZ = (z) => (z < 0.2 ? 0.2 + (z - 0.2) * 0.86 : z);
const RI = quadCage({
  warp: (p) => [p[0], p[1], SZ(p[2])],
  bones: (hx) => {
    const B = [['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 0.36, -0.2]], ['spine1', 'pelvis', [0, 0.37, -0.06]], ['spine2', 'spine1', [0, 0.355, 0.07]], ['spine3', 'spine2', [0, 0.33, 0.18]],
      ['neck1', 'spine3', [0, 0.32, 0.25]], ['neck2', 'neck1', [0, 0.335, 0.3]], ['head', 'neck2', [0, 0.355, 0.345]], ['jaw', 'head', hx([0, 0.33, 0.38])], ['ear_L', 'head', hx([0.055, 0.425, 0.335])], ['ear_R', 'head', hx([-0.055, 0.425, 0.335])]];
    for (const [s, L] of [[1, '_L'], [-1, '_R']]) B.push(['farm' + L, 'spine3', [0.085 * s, 0.25, 0.19]], ['fore' + L, 'farm' + L, [0.085 * s, 0.14, 0.17]], ['fpaw' + L, 'fore' + L, [0.082 * s, 0.045, 0.19]],
      ['thigh' + L, 'pelvis', [0.095 * s, 0.3, -0.19]], ['shin' + L, 'thigh' + L, [0.1 * s, 0.165, -0.13]], ['hock' + L, 'shin' + L, [0.096 * s, 0.055, -0.22]]);
    return B;
  },
  tailBones: [['tail1', 'pelvis', [0, 0.37, -0.28]], ['tail2', 'tail1', [0, 0.364, -0.36]], ['tail3', 'tail2', [0, 0.345, -0.44]], ['tail4', 'tail3', [0, 0.315, -0.52]], ['tail5', 'tail4', [0, 0.28, -0.6]]].map(([n, q, [x, y, z]]) => [n, q, [x, y, SZ(z) - 0.012]]),
  HK: 1.22, HJ: [0, 0.355, 0.345], trunk: TRUNK, hxFrom: 10, lipFrom: 12, dense: 8, trunkStart: [0, 0.32, -0.32], nose: [0, 0.348, 0.452], jaw: { rows: JAW, chin: [0, 0.322, 0.437] }, fore: FORE, hind: HIND,
  chainHw: [0.045, 0.025], legMix: { fr: 0.06, fk: 0.4, hr: 0.08, hk: 0.5 },
  tail: { rows: [[-0.27, 0.37, 0.034], [-0.31, 0.37, 0.06], [-0.36, 0.362, 0.074], [-0.42, 0.348, 0.08], [-0.48, 0.33, 0.08], [-0.54, 0.305, 0.074], [-0.6, 0.278, 0.063], [-0.65, 0.255, 0.044]].map(([z, y, r]) => [SZ(z) - 0.012, y, r]), tip: [0, 0.242, SZ(-0.688) - 0.012], bones: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'], n: 10, flute: 0.84, twist: 0.25, squash: 1 },
  ears: { o: [0.056, 0.414, 0.336], up: [0.5, 1, -0.2], fw: [0.3, 0, 1], base: [[0.022, 0.008], [0.002, -0.001], [-0.02, 0.008], [-0.018, -0.01], [0, -0.016], [0.02, -0.01]], H: [[0, 1, 1], [0.018, 1.04, 0.9], [0.032, 0.84, 0.72], [0.042, 0.5, 0.46]], tip: 0.049, tipR: 0.036, HR: 3, depth: 0.011 },
  eyes: { from: [0, 0.372, 0.365], dir: [1, 0.06, 0.62], n: [0.72, 0.14, 0.68], up: [0, 0.22, -1], size: [0.0105, 0.0078] },
  claws: { lat: [-0.014, -0.0047, 0.0047, 0.014], y: 0.008, sink: 0.003 },
});
// the hands: five short black fingers off each palm
function build(C) {
  RI.build(C);
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) for (let i = 0; i < 5; i++) {
    const x = (0.082 + (i - 2) * 0.0105) * s, z0 = 0.222 - Math.abs(i - 2) * 0.006, sp = (i - 2) * 0.004 * s, r = i === 0 || i === 4 ? 0.0045 : 0.0055;
    const ring = (z, y, x0, k) => ({ pts: [[x0 + r * k, y, z], [x0, y + r * k, z], [x0 - r * k, y, z], [x0, y - r * k * 0.6, z]], w: 'fpaw' + L });
    C.loft([ring(z0, 0.011, x, 1), ring(z0 + 0.02, 0.008, x + sp, 0.9)], { start: 'flat', end: [x + sp * 1.4, 0.004, z0 + 0.032] });
  }
}
// ---------------------------------------------------------------- the calm painter
const R_ = { fur: hex('#7e776e'), side: hex('#8a8379'), back: hex('#4d4842'), belly: hex('#9b9285'), mask: hex('#1d1a1a'), white: hex('#e2dccf'), cheek: hex('#cdc5b6'), crown: hex('#7a7268'), leg: hex('#4f4943'), legIn: hex('#776e64'),
  hand: hex('#2b2727'), nose: hex('#141212'), mouth: hex('#4a1418'), earIn: hex('#d4ccbe'), earBack: hex('#5f574f'), ring: hex('#38312c'), ringL: hex('#a9997f'), scar: hex('#4a3431') };
const RF = { body: flow([0, -0.3, -1]), neck: flow([0, -0.5, -1]), ruff: flow([0, -0.3, -1]), tail: flow([0, 0, -1]) };
const HZ = 0.345, EY = () => RI.EYES[0]?.ca || [0.03, 0.372, 0.385];
function paint(c, o) {
  const g = RI.GROUP[c.b] || 'body'; if (g === 'head' || g === 'jaw' || g === 'ear') c = RI.hxi(c); const side = c.x >= 0 ? 1 : -1, inner = -c.nx * side, ax = Math.abs(c.x);
  let col = R_.fur, L = 0.5 + c.ny * 0.035 + (lowN(c, 22) - 0.5) * 0.05; o.ro = 0.92; const n1 = lowN(c, 14) - 0.5;
  if (g === 'body') {
    const belly = -c.ny + n1 * 0.3;
    if (belly > 0.42) col = R_.belly;
    else { const sd = feather(c.ny + n1 * 0.5 + (c.z < -0.12 ? 0.08 : 0), 0.4, 0.16, c, RF.body, 0.018); col = mixq(R_.fur, R_.back, sst(0.05, 0.6, sd), 3); if (FE.part) L -= 0.07; }
  } else if (g === 'neck') { // the cheek ruffs: pale, their edge in locks
    const ru = feather((c.z - 0.262) * 12 + Math.abs(c.nx) * 0.6 - 0.3 - c.ny * 0.3 + n1 * 0.4, 0, 0.3, c, RF.ruff, 0.016);
    col = ru > 0 ? R_.cheek : mixq(R_.fur, R_.back, sst(0.2, 0.8, c.ny + n1 * 0.5), 2); if (FE.part) L -= 0.07;
  } else if (g === 'head') {
    const [ex, ey, ez] = EY(); const lip = 0.318 + (c.z - 0.372) * 0.2;
    if (c.z > 0.437 && c.y > 0.337) { L = 0.42 + c.ny * 0.16; o.ro = 0.35; ramp(R_.nose, L, o.col); return; }
    if (c.z > 0.36 && c.y < lip + 0.004 && c.ny < 0.2) { ramp(R_.mask, 0.45, o.col); return; } // the lip line
    const my = ey - (c.z < ez ? (ez - c.z) * 0.55 : 0); // the mask sweeps down and back from the eyes onto the cheeks
    const inMask = ax > 0.007 && c.z > ez - 0.05 && c.z < ez + 0.032 && Math.abs(c.y - my) < 0.0155 + Math.max(0, ez - c.z) * 0.12;
    if (ax < 0.0075 && c.y > lip + 0.01 && c.z > 0.36 && c.z < 0.437 && c.ny > 0.2) col = R_.mask; // the nose stripe
    else if (inMask) col = R_.mask;
    else if (c.y > my + 0.0155 && c.y < my + 0.029 && c.z > ez - 0.035 && c.z < ez + 0.03 && ax > 0.004) col = R_.white; // white brows
    else if (c.z > ez - 0.01 && c.y < my) col = R_.white; // white muzzle and upper lips
    else if (c.ny > 0.35 && c.z < ez + 0.01) col = R_.crown;
    else if (Math.abs(c.nx) > 0.35 || c.ny < 0) col = R_.cheek;
    else col = R_.crown;
  } else if (g === 'jaw') {
    col = c.ny < -0.4 ? R_.crown : R_.mask; L = 0.47; // the jaw wears the lip colour (a closed little mouth)
  } else if (g === 'ear') {
    const E = RI.EARS.find((e) => e.s === side); const rel = v3.sub([c.x, c.y, c.z], E.o); const h = v3.dot(rel, E.up); const lat = Math.abs(v3.dot(rel, v3.cross(E.up, E.fw))); const fwd = c.nx * E.fw[0] + c.ny * E.fw[1] + c.nz * E.fw[2];
    const rim = h > E.tip - 0.012 || lat > 0.017 - h * 0.25; // white-rimmed rounded ears
    col = rim ? R_.white : fwd > 0.3 ? R_.earIn : R_.earBack;
    if (side < 0 && h > E.tip - 0.006 && lat < 0.005) col = R_.scar; // the torn one
  } else if (g === 'leg') {
    col = c.y < 0.27 + n1 * 0.03 ? (inner > 0.35 ? R_.legIn : R_.leg) : R_.fur;
  } else if (g === 'paw') { col = c.y > 0.045 && c.ny > 0.2 && !c.b.startsWith('fpaw') ? R_.leg : R_.hand; L = 0.47 + c.ny * 0.05; o.ro = 0.6; }
  else if (g === 'tail') { // rings, their edges feathered into locks
    const zt = 0.2 + (c.z + 0.012 - 0.2) / 0.86; const k = feather(((-0.3 - zt) / 0.062 + (c.y - 0.33) * 1.2) % 1 + n1 * 0.08, 0.5, 0.12, c, RF.tail, 0.016); col = zt < -0.64 ? R_.ring : k > 0.5 ? R_.ring : mixq(R_.ringL, R_.fur, sst(0, 0.8, -c.ny + 0.4), 2);
    if (FE.part) L -= 0.07;
  }
  ramp(col, L, o.col);
}
const A = () => cageAsset('raccoon', { bones: RI.BONES, build, paint, detail: furDetail(RI.GROUP, { size: 0.016, stretch: 2.4, dirt: 0.06, k: { tail: 1.3 }, skip: (c, g) => g === 'jaw' || g === 'head' || g === 'ear' }), atlas: 768, maxChart: 0.014, woundScale: 0.5, woundOk: (p, b) => !['head', 'jaw', 'ear_L', 'ear_R', 'fpaw_L', 'fpaw_R', 'hock_L', 'hock_R'].includes(b) && p[1] > 0.1 });
const BONES = RI.BONES;

const up = { pelvis: [-0.85, 0, 0], thigh_L: [0.75, 0, 0], thigh_R: [0.75, 0, 0], shin_L: [-0.2, 0, 0], shin_R: [-0.2, 0, 0], hock_L: [0.3, 0, 0], hock_R: [0.3, 0, 0], neck1: [0.45, 0, 0], head: [0.3, 0, 0], tail1: [0.5, 0, 0] }; // reared up on his haunches
const CLIPS = {
  // the BELLY FLOP: he rears right up on his haunches, wobbles, then throws his whole round self forward onto you
  attack: [[0, {}],
    [0.28, { _pos: [0, 0.1, -0.12], ...up, pelvis: [-1.05, 0, 0], neck1: [0.6, 0, 0], head: [0.45, 0, 0], farm_L: [-1.4, 0, 0.6], farm_R: [-1.4, 0, -0.6], fore_L: [-0.6, 0, 0], fore_R: [-0.6, 0, 0], jaw: [0.45, 0, 0], tail1: [0.9, 0, 0] }],
    [0.36, { _pos: [0, 0.14, -0.08], ...up, pelvis: [-1.1, 0, 0.12], neck1: [0.6, 0, 0], head: [0.5, 0.2, 0.15], farm_L: [-1.6, 0, 0.8], farm_R: [-1.6, 0, -0.8], jaw: [0.5, 0, 0], tail1: [0.9, 0.3, 0] }],
    [0.44, { _pos: [0, -0.06, 0.48], pelvis: [0.25, 0, 0], spine1: [0.15, 0, 0], spine2: [0.12, 0, 0], neck1: [-0.2, 0, 0], head: [-0.3, 0, 0], farm_L: [-1.5, 0, -0.4], farm_R: [-1.5, 0, 0.4], thigh_L: [0.9, 0, 0], thigh_R: [0.9, 0, 0], jaw: [0.6, 0, 0], tail1: [-0.5, 0, 0] }],
    [0.6, { _pos: [0, -0.04, 0.4], pelvis: [0.15, 0, 0], farm_L: [-1.2, 0, -0.5], farm_R: [-1.2, 0, 0.5], thigh_L: [0.6, 0, 0], thigh_R: [0.6, 0, 0], head: [0.1, 0.3, 0.2], jaw: [0.2, 0, 0] }],
    [1.0, {}]],
  cast: [[0, {}], [0.35, { ...up, farm_L: [-1.0, 0, -0.4], farm_R: [-1.0, 0, 0.4], fore_L: [-1.6, 0, 0], fore_R: [-1.6, 0, 0], head: [0.55, 0, 0], jaw: [0.35, 0, 0] }], [0.6, { ...up, farm_L: [-1.0, 0, -0.4], farm_R: [-1.0, 0, 0.4], fore_L: [-1.6, 0, 0], fore_R: [-1.6, 0, 0], head: [0.6, 0.1, 0], jaw: [0.05, 0, 0] }], [0.85, { ...up, farm_L: [-1.0, 0, -0.4], farm_R: [-1.0, 0, 0.4], fore_L: [-1.6, 0, 0], fore_R: [-1.6, 0, 0], head: [0.55, -0.1, 0], jaw: [0.35, 0, 0] }], [1.3, {}]],
  hurt: [[0, {}], [0.1, { _pos: [0, 0.04, -0.16], spine2: [-0.12, 0.18, 0.12], neck1: [-0.25, 0.3, 0], head: [-0.3, 0.4, 0.2], jaw: [0.45, 0, 0], ear_L: [0.6, 0, 0], ear_R: [0.6, 0, 0], tail1: [-0.6, 0, 0], tail2: [-0.3, 0, 0] }], [0.35, { head: [0.1, -0.1, 0], tail1: [-0.3, 0, 0] }], [0.7, {}]],
  die: [[0, {}], [0.15, { neck1: [-0.3, 0.3, 0], head: [-0.4, 0.4, 0.2], jaw: [0.6, 0, 0] }], [0.5, { farm_L: [0.5, 0, 0.4], farm_R: [0.5, 0, -0.4], thigh_L: [-0.6, 0, 0.4], thigh_R: [-0.6, 0, -0.4], neck1: [0.2, 0, 0], head: [0.3, 0, 0], jaw: [0.4, 0, 0], tail1: [0.3, 0, 0] }],
    [0.9, { farm_L: [-0.4, 0, 0.6], farm_R: [0.3, 0, -0.5], fore_L: [-0.5, 0, 0], thigh_L: [-0.3, 0, 0.5], thigh_R: [0.3, 0, -0.4], neck1: [-0.2, 0.4, 0], head: [0.1, 0.4, 0.3], jaw: [0.5, 0, 0], tail1: [0.5, 0, 0], tail2: [0.4, 0, 0] }]],
};
const SPEC = {
  id: 'raccoon', bones: BONES, height: 0.5, scale: 1.1, asset: A, clips: CLIPS, impact: 0.42, lungeK: 0.05,
  follow: { neck2: [24, 0.5], head: [20, 0.42], ear_L: [12, 0.25], ear_R: [12, 0.25], jaw: [18, 0.3], tail1: [7, 0.32], tail2: [6.5, 0.3], tail3: [6, 0.28], tail4: [5.5, 0.26], tail5: [5, 0.25], spine2: [14, 0.35] },
  idle(P, t, st) {
    const br = Math.sin(t * 2.4), sniff = Math.max(0, Math.sin(t * 0.9)) ** 6;
    add(P, 'spine2', br * 0.02, 0, Math.sin(t * 0.8) * 0.02); add(P, 'spine1', -br * 0.01); add(P, 'neck1', 0.04 + sniff * 0.12, Math.sin(t * 0.5) * 0.18); add(P, 'head', -0.05 - sniff * 0.1 + Math.sin(t * 9) * 0.03 * sniff, Math.sin(t * 0.5 + 0.6) * 0.2, Math.sin(t * 0.33) * 0.12);
    add(P, 'jaw', 0.008 + (st.talk > 0 ? Math.abs(Math.sin(t * 15)) * 0.35 : 0)); for (let i = 1; i <= 5; i++) add(P, 'tail' + i, 0.06 - i * 0.02, Math.sin(t * 1.6 - i * 0.55) * 0.08 * i, 0);
    // now and then he washes his little hands
    const wash = Math.max(0, Math.sin(t * 0.37 + 1)) ** 8; if (wash > 0.01) { add(P, 'farm_L', -0.9 * wash, 0, -0.3 * wash + Math.sin(t * 14) * 0.15 * wash); add(P, 'farm_R', -0.9 * wash, 0, 0.3 * wash - Math.sin(t * 14) * 0.15 * wash); add(P, 'fore_L', -1.2 * wash); add(P, 'fore_R', -1.2 * wash); add(P, 'pelvis', -0.3 * wash); add(P, 'thigh_L', 0.3 * wash); add(P, 'thigh_R', 0.3 * wash); add(P, 'head', 0.4 * wash); }
    add(P, 'ear_L', Math.max(0, Math.sin(t * 0.8) - 0.9) * 4); add(P, 'ear_R', Math.max(0, Math.sin(t * 0.7 + 2) - 0.9) * 4);
    const pat = Math.max(0, Math.sin(t * 0.23 + 3.5)) ** 10; if (pat > 0.01) { add(P, 'pelvis', -0.55 * pat); add(P, 'thigh_L', 0.5 * pat); add(P, 'thigh_R', 0.5 * pat); add(P, 'farm_R', -0.9 * pat, 0, 0.5 * pat); add(P, 'fore_R', -0.9 * pat + Math.abs(Math.sin(t * 9)) * 0.3 * pat); add(P, 'head', -0.25 * pat, 0, 0.15 * pat); add(P, 'jaw', 0.35 * pat * Math.max(0, Math.sin(t * 3))); } // pats his full belly, very pleased with himself
  },
  gait(P, g, a) { // a fat waddle: short quick steps, the belly rolls side to side
    for (const [n, ph] of [['farm_L', 0], ['farm_R', Math.PI], ['thigh_L', Math.PI], ['thigh_R', 0]]) add(P, n, Math.sin(g * 1.3 + ph) * 0.45 * a);
    add(P, 'fore_L', -Math.max(0, Math.cos(g * 1.3)) * 0.6 * a); add(P, 'fore_R', -Math.max(0, -Math.cos(g * 1.3)) * 0.6 * a);
    add(P, 'spine2', 0, 0, Math.sin(g * 1.3) * 0.16 * a); add(P, 'pelvis', 0, Math.sin(g * 1.3) * 0.1 * a, -Math.sin(g * 1.3) * 0.12 * a); add(P, 'tail1', 0, -Math.sin(g * 1.3) * 0.3 * a, 0);
  },
  props(ctx) { // beady dark eyes; the big round bandit face is modelled at its own size
    ctx.vars.jig = 0; ctx.vars.jv = 0;
    rigidSkinned(ctx.B, RI.EYES.map((e) => [eyeGeo(e), 'head']), ctx.own(eyeMat('raccoon', [[22, 14, 10], [74, 46, 28], [58, 36, 22]])), ctx.model);
    rigidSkinned(ctx.B, clawParts(RI, { len: 0.013, r: 0.0028, down: 0.6, splay: 2 }), ctx.own(clawMat('raccoon', [20, 18, 20], [96, 88, 82])), ctx.model);
  },
  onAct(m, ctx) { if (m === 'hurt') ctx.vars.jv -= 9; if (m === 'attack') ctx.vars.flop = true; },
  // comedy in the body: puffed cheeks while he stuffs them, a belly that jiggles on every hit and on the landing of a flop
  after(dt, t, ctx) {
    const V = ctx.vars, st = ctx.st, B = ctx.B.map; if (V.flop && st.mode === 'attack' && st.modeT > 0.44) { V.flop = false; V.jv -= 14; }
    V.jv += (-V.jig * 170 - V.jv * 7) * dt; V.jig += V.jv * dt; const j = 1 + Math.max(-0.25, Math.min(0.25, V.jig * 0.5));
    if (B.spine2 && !(st.dead > 0)) B.spine2.scale.set(1 / Math.sqrt(j), j, 1 / Math.sqrt(j));
    const puff = st.mode === 'cast' ? 1 + Math.min(1, st.modeT * 3) * (0.16 + Math.abs(Math.sin(t * 14)) * 0.05) : 1; if (B.head) B.head.scale.set(puff, 1, 1 + (puff - 1) * 0.4);
  },
  hover: (t, st) => 0,
  death: (T, m, ctx) => ragdollFall(T, m, ctx),
};
// a procedural RAGDOLL fall: the fat body rolls over its side edge under gravity (a real pivot on the ground contact),
// slams, bounces twice, the belly jiggles on impact, the limbs and the tail flop and settle with lagging springs
function ragdollFall(T, model, ctx) {
  const V0 = ctx.vars; const sc = ctx.sc, H = ctx.spec_h * sc; const B = ctx.B.map;
  if (!V0.rd || T < V0.rd.T - 1e-3) V0.rd = { T: 0, th: 0, w: 0.6, slide: 0, vs: 0.9, hits: 0, jig: 0, jv: 0, limb: 0, lv: 0, side: Math.random() < 0.5 ? 1 : -1 };
  const R = V0.rd; const half = 0.26 * H, rest = Math.PI / 2 - 0.08;
  while (R.T < T) { // fixed-step integration
    const dt = Math.min(1 / 120, T - R.T); R.T += dt;
    const alpha = 13 * Math.sin(R.th + 0.35); R.w += alpha * dt; R.w *= Math.exp(-dt * 0.4); R.th += R.w * dt;
    if (R.th > rest) { R.th = rest; if (R.w > 0.4) { R.hits++; R.jv += -R.w * 2.6; R.lv += R.w * 3; R.w = -R.w * (R.hits < 3 ? 0.32 : 0); } else R.w = 0; }
    if (R.th < 0) { R.th = 0; R.w = Math.abs(R.w) * 0.3; }
    R.slide += R.vs * dt; R.vs *= Math.exp(-dt * (R.th > 1 ? 6 : 2));
    R.jv += (-R.jig * 180 - R.jv * 9) * dt; R.jig += R.jv * dt; R.lv += (-R.limb * 60 - R.lv * 5) * dt; R.limb += R.lv * dt;
  }
  const th = R.th; model.rotation.z = -th * R.side; model.rotation.x = 0.05 * Math.min(1, th); // pivot on the side edge: the origin moves so the contact stays put
  model.position.x = R.side * half * (1 - Math.cos(th)) * 0.9 - R.slide * 0.25 * sc; model.position.y = half * Math.sin(th) * 0.92;
  if (B.spine2) { const j = 1 + R.jig * 0.5; B.spine2.scale.set(1 / Math.sqrt(Math.max(0.6, j)), j, 1 / Math.sqrt(Math.max(0.6, j))); }
  const flop = R.limb, k = Math.min(1, th / rest);
  for (const [n, a, z] of [['farm_L', 0.6, 0.5], ['farm_R', 0.4, -0.6], ['thigh_L', -0.5, 0.4], ['thigh_R', -0.3, -0.5]]) if (B[n]) { B[n].rotation.x += (a * k + flop * 0.5) ; B[n].rotation.z += z * k * R.side + flop * 0.3; }
  for (let i = 1; i <= 5; i++) if (B['tail' + i]) B['tail' + i].rotation.z += (0.25 * k + flop * 0.35) * R.side * (i / 5);
  if (B.head) B.head.rotation.z += flop * 0.4 * R.side; if (B.jaw) B.jaw.rotation.x = Math.max(B.jaw.rotation.x, 0.35 * k);
}
export const createRaccoon = (seed) => createGeneric(SPEC, seed);
export const warmRaccoon = () => void A();
