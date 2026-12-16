// The FAT RACCOON (the prologue's tutorial foe, raiding the old garden's picnic basket): a chubby, low-slung raccoon
// on the quadruped template (src/models/beasts/kit.js): a barrel of a belly that sways when he waddles, short legs,
// clever black hand-paws, a broad face with fluffy cheek ruffs, the black bandit MASK with white brows and muzzle, a
// dark stripe down the nose, round ears rimmed in white, and a big bushy RINGED tail. Grizzled, lived-in fur (one
// torn ear, a scruffy belly). Oddworld-style character: the belly and the hands are pushed; the face is a real raccoon's.
// Attacks: 'attack' = rear up and SNATCH (both hand-paws grab forward, then clutch the loot to his chest),
// 'cast' = sit up and stuff his cheeks (chewing), plus hurt and a weighted belly-flop death. Waddle gait.
import { K, hex, quadRows, createGeneric, add } from './kit.js';
import { WOLF_DATA, morphQuad, buildQuad, canidHead, quadBones, lpAsset, paintParts, paintEye, eyeUV, ramp, lock, tick, lockL, mixc, fh } from './wolf.js';

// built on the wolf's carnivore anatomy (one continuous faceted body), warped to a real raccoon: short legs, the
// arched back (the hips the highest point), a heavy barrel belly, a broad skull with a short pointed muzzle
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (z, c, w) => Math.max(0, 1 - ((z - c) / w) ** 2);
const RACW = (p) => {
  let [x, y, z] = p; const z0 = z, mz = sm(0.62, 0.74, z0);
  x *= z0 < 0.3 ? 1.45 : z0 < 0.5 ? 1.45 - ((z0 - 0.3) / 0.2) * 0.25 : 1.2 + 0.16 * sm(0.5, 0.58, z0) - 0.4 * mz; // a fat barrel; a broad skull and cheeks; a fine muzzle
  if (z > 0.62) z = 0.62 + (z - 0.62) * 0.62; // a short pointed muzzle
  if (z < 0.4) z = 0.4 + (z - 0.4) * 0.88; // a compact trunk
  if (z0 < 0.36 && y < 0.62 && y > 0.3) y = 0.62 - (0.62 - y) * (1 + 0.42 * bump(z0, -0.05, 0.42)); // the sagging belly
  if (y > 0.5) y += 0.12 * bump(z0, -0.22, 0.5) * sm(0.5, 0.65, y); // the humped back, highest over the loins
  y = y < 0.56 ? y * 0.64 : y - 0.56 * 0.36; // short legs
  return [x * 0.42, y * 0.42, z * 0.42];
};
const RT = [[[0, 0.7, -0.43], 0.036], [[0, 0.68, -0.5], 0.06], [[0, 0.645, -0.58], 0.072], [[0, 0.6, -0.66], 0.076], [[0, 0.55, -0.74], 0.074], [[0, 0.5, -0.81], 0.066], [[0, 0.455, -0.87], 0.052], [[0, 0.42, -0.912], 0.034]];
const RD = (() => {
  const D = morphQuad(WOLF_DATA, RACW, { legK: (k, leg) => (k === 0 ? 1.1 : 1.08) });
  D.tail = RT.map(([p, r]) => [RACW(p), r * 0.42 * 1.45]); D.tailTip = RACW([0, 0.4, -0.935]); D.tailEnd = RACW([0, 0.41, -0.93]); D.tailN = 5;
  for (const [k, p] of [['tail1', [0, 0.69, -0.46]], ['tail2', [0, 0.655, -0.56]], ['tail3', [0, 0.61, -0.65]], ['tail4', [0, 0.555, -0.74]], ['tail5', [0, 0.49, -0.82]]]) D.joints[k] = RACW(p);
  D.claw = [0.0115 * 0.5, 0.0105 * 0.5]; D.clawL = 0.42; D.clawY = 0.5; D.legTol = 0.01;
  D.extras = (M) => canidHead(M, (p) => RACW(WOLF_DATA.HX(p)), { k: 0.42, cheek: 1.5, ear: { h: 0.062, w: 0.04, d: 0.016, mid: 0.6, midW: 0.98, tipW: 0.55, up: [0.32, 1, -0.12] } });
  return D;
})();
const O = { Lb: 0.48, Hw: 0.34, W: 0.1, Ln: 0.1, Lh: 0.2, Hd: -0.01, tail: 5, tailDir: [0, 0.12, -1], tailLen: 0.5 };
const BONES = quadBones(O, RD.joints, 1, RD.tailEnd);
const RC = { body: hex('#6a6157'), back: hex('#463f38'), griz: hex('#958977'), belly: hex('#857b6c'), mask: hex('#181514'), white: hex('#cfc8ba'), cream: hex('#aea493'), dark: hex('#2a2521'),
  ring: hex('#2b2622'), ringL: hex('#9a8a70'), nose: hex('#151313'), lip: hex('#1a1616'), leg: hex('#36302b'), earIn: hex('#9c9282') };
const RP = { tooth: hex('#ddd2b8'), claw: hex('#1e1a18'), pad: hex('#2a2626'), lip: RC.lip, tongue: hex('#9a5058'), gum: hex('#4a2529') };
const RFLOW = { body: [0, -0.4, -1], neck: [0, -0.7, -0.7], head: [0, 0.12, -1], leg: [0, -1, 0.06], tail: [0, -0.45, -1], ear: [0, 1, 0] };
const _r = [0, 0, 0];
function racCoat(c, o) {
  const tag = c.tag; let col = RC.body, L = 0.49 + (fh(c.f) - 0.5) * 0.035; o.ro = 0.93;
  if (paintParts(c, o, RP)) return;
  if (tag === 'eye') { paintEye(c, o, RD.eye, { iris: hex('#3a2414'), irisL: hex('#5a3a1e'), rim: RC.mask, pr: 0.42 }); return; }
  const lowN = K.vnoise(c.x * 14 + 3.1, c.y * 14, c.z * 14) - 0.5;
  if (tag === 'nose' || (tag === 'head' && c.q1 >= 17.9 && c.q0 < 0.64)) { const NT = RD.noseTip, ax = Math.abs(c.x); const nos = c.nz > 0.45 && Math.hypot((ax - 0.003) / 0.0018, (c.y - NT[1] + 0.0003) / 0.0012) < 1; ramp(nos ? [8, 7, 8] : RC.nose, nos ? 0.38 : 0.46 + c.ny * 0.1, o.col); o.ro = 0.42; return; }
  if (tag === 'head' || tag === 'jaw') {
    const T = lock(c, RFLOW.head, 0.003, 2.4); L += lockL(T) + lowN * 0.03 + tick(T, 0.4);
    if (tag === 'jaw') { col = c.q0 < 0.37 ? RC.lip : RC.white; }
    else {
      const h = c.q0, s = c.q1, ax = Math.abs(c.x); const [u0, v0] = eyeUV(c, RD.eye); const u = u0 * RD.eye.plen * 1000, v = v0 * RD.eye.phgt * 1000; const v2 = h + (T.h - 0.5) * 0.06; // u, v in mm around the eye
      const mask = v > -11 - Math.max(0, u) * 0.35 && v < 6 && u > -26 && u < 16 + Math.max(0, -v) * 0.5; // the bandit mask through the eyes, sweeping down onto the muzzle sides
      if (s >= 12.9 && h > 0.805 && h < 0.86) { col = RC.lip; L = 0.42; }
      else if (s > 14.4 && v2 < 0.2 && ax < 0.008) col = RC.dark; // the dark stripe down the nose
      else if (mask && s > 12.4) col = RC.mask;
      else if (v >= 6 && v < 13 && u > -18 && u < 12) col = RC.white; // white brows
      else if (s >= 14.4 && v2 > 0.36) col = RC.white; // white muzzle sides and lips
      else if (s < 12.6) col = v2 < 0.4 ? RC.body : v2 < 0.6 ? RC.cream : RC.white; // the cheek ruff
      else col = v2 < 0.3 ? mixc(RC.body, RC.griz, 0.25, _r) : RC.griz;
    }
  } else if (tag === 'fur') {
    const s = c.q1, h = c.q0; const T = lock(c, s > 8.6 ? RFLOW.neck : RFLOW.body, 0.006, 2.6); const v = h + (T.h - 0.5) * 0.08 + lowN * 0.05;
    col = v < 0.26 ? RC.back : v > 0.8 ? RC.belly : RC.body; L += lockL(T, 1.3) + tick(T, 1.1) + lowN * 0.03;
  } else if (tag === 'leg' || tag === 'paw') {
    const k = c.q0, T = lock(c, RFLOW.leg, 0.004, 2.4); col = k > 0.42 ? RC.leg : k > 0.3 ? mixc(RC.body, RC.leg, 0.5, _r) : RC.body; if (tag === 'paw') col = RC.dark; L += lockL(T) + tick(T, 0.4);
  } else if (tag === 'tail') {
    const T = lock(c, RFLOW.tail, 0.006, 2.2); const k = c.q0 + (T.h - 0.5) * 0.02; const band = Math.floor(k * 10.5); col = k > 0.86 ? RC.ring : band % 2 ? RC.ring : RC.ringL; L += lockL(T, 1.4) + tick(T, 0.6);
  } else if (tag === 'ear') { col = c.q0 > 0.68 || c.q1 < 0.12 || c.q1 > 0.9 ? RC.white : RC.dark; }
  else if (tag === 'earIn') { col = c.q0 > 0.7 ? RC.white : RC.earIn; L += (c.q0 - 0.5) * 0.12 - (c.q0 < 0.4 ? 0.1 : 0); }
  L += c.ny * 0.03 - (c.ny < -0.55 ? 0.04 : 0); ramp(col, L, o.col);
}
let RA = null;
const A = () => RA || (RA = lpAsset(buildQuad(RD), BONES.map((b) => b[0]), racCoat, { atlas: 512, wl: 0.45, gap: 0.07, dens: { head: 1.9, nose: 1.8, mouth: 1.4, tongue: 1.2, eye: 6, earIn: 1.3, ear: 1.3, tooth: 1.2, paw: 1.3 } }));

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
  id: 'raccoon', bones: BONES, height: 0.42, asset: A, clips: CLIPS, impact: 0.42, lungeK: 0.05,
  follow: { neck2: [24, 0.5], head: [20, 0.42], ear_L: [12, 0.25], ear_R: [12, 0.25], jaw: [18, 0.3], tail1: [7, 0.32], tail2: [6.5, 0.3], tail3: [6, 0.28], tail4: [5.5, 0.26], tail5: [5, 0.25], spine2: [14, 0.35] },
  idle(P, t, st) {
    const br = Math.sin(t * 2.4), sniff = Math.max(0, Math.sin(t * 0.9)) ** 6;
    add(P, 'spine2', br * 0.02, 0, Math.sin(t * 0.8) * 0.02); add(P, 'spine1', -br * 0.01); add(P, 'neck1', 0.04 + sniff * 0.12, Math.sin(t * 0.5) * 0.18); add(P, 'head', -0.05 - sniff * 0.1 + Math.sin(t * 9) * 0.03 * sniff, Math.sin(t * 0.5 + 0.6) * 0.2, Math.sin(t * 0.33) * 0.12);
    add(P, 'jaw', 0.03 + (st.talk > 0 ? Math.abs(Math.sin(t * 15)) * 0.35 : 0)); for (let i = 1; i <= 5; i++) add(P, 'tail' + i, 0.06 - i * 0.02, Math.sin(t * 1.6 - i * 0.55) * 0.08 * i, 0);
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
  props(ctx) { ctx.vars.jig = 0; ctx.vars.jv = 0; },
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
