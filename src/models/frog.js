// Archimage Croakley, the old toad-wizard of the star gallery: an original, Oddworld-flavoured creature (grotesque-
// charming, believable anatomy, grimy lived-in kit), built on the beasts pipeline (src/models/beasts): an SDF sculpt
// polygonised into one seamless skinned mesh with a custom skeleton; realistic low-poly (the shared look.js budget:
// faceted, flat-shaded, physically lit) wearing a nearest-filtered pixel-art skin page with natural seven-step ramps
// (mottling, pores, warts, a damp sheen; a homespun robe weave with patches, gold stitching and a grimy hem).
//   anatomy: broad flat skull, huge bulging eyes on top (gold irises, horizontal bar pupils, nictitating lids, eyes
//   that retract when he blinks or swallows), a wide lipless mouth with an overbite, tympanum discs, an inflating
//   throat sac, a hunched spine over a pot belly, lanky arms with knobbly elbows and long webbed fingers with round
//   pads, long folded hind legs with big webbed feet; warty, wrinkled, leathery skin mottled olive / ochre / bruise
//   violet with a pale speckled belly; chin barbels and bristly warts for age.
//   kit: patched, layered robe with a frayed hem and a rust mantle, a belt with pouches, bottles and bone charms, a
//   tooth necklace, a battered floppy hat, and a staff of gnarled root clutching a glowing crystal.
//   rig: root, hips, spine1-2, neck, head, jaw, throat (scale), eyes + lids, tongue (stretch), hat tip, clavicles, arms,
//   hands with per-finger two-joint curl, thighs, shins, ankles, feet, toes, four robe panel bones (spring follow).
//   clips: cast (fingers splayed, throat ballooning), tongue (catches a firefly), tap (staff), scratch, hop, shuffle,
//   nod, ribbit; idle breathing with throat pulse, slow blinks, talk mouth; head and eyes track the viewer.
// API (gallery.js): createFrog() -> { root, crystal, headTop(), act(name), lookAt(v3), update(dt, t) }
import { K, THREE, hex, cageAsset, createGeneric, rigidSkinned, add } from './beasts/kit.js';
import { sweep, PROF, ramp, lowN, mixq, sst, v3, eyeMat } from './beasts/wolf.js';
import { onBone } from './beasts/kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const OCHRE = hex('#b8902e'), VIOLET = hex('#6a4a6e'), DARK = hex('#3a3a1e'), SPECK = hex('#7a6a48'), GOLD = hex('#e0b040');
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------- skeleton (bind pose, metres, facing +z)
const FING = [[-0.03, 0.0], [-0.01, 0.35], [0.012, 0.7], [0.03, 1.05]];
function bones() {
  const R = [['root', null, [0, 0, 0]], ['hips', 'root', [0, 0.5, -0.04]], ['robeF', 'hips', [0, 0.4, 0.26]], ['robeB', 'hips', [0, 0.4, -0.28]], ['robeL', 'hips', [0.28, 0.4, -0.02]], ['robeR', 'hips', [-0.28, 0.4, -0.02]],
    ['spine1', 'hips', [0, 0.64, 0.0]], ['spine2', 'spine1', [0, 0.78, 0.02]], ['neck', 'spine2', [0, 0.88, 0.08]], ['head', 'neck', [0, 0.95, 0.12]], ['jaw', 'head', [0, 0.935, 0.06]], ['throat', 'jaw', [0, 0.895, 0.22]],
    ['tongue', 'jaw', [0, 0.935, 0.2]], ['hat', 'head', [0, 1.15, -0.03]], ['hatTip', 'hat', [0.04, 1.42, -0.06]]];
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
    R.push(['eye' + L, 'head', [0.12 * s, 1.088, 0.238]], ['lid' + L, 'head', [0.12 * s, 1.088, 0.238]]);
    const hand = s > 0 ? [0.26, 0.44, 0.2] : [-0.25, 0.72, 0.3]; const elbow = s > 0 ? [0.28, 0.6, 0.04] : [-0.3, 0.6, 0.08];
    R.push(['clav' + L, 'spine2', [0.08 * s, 0.84, 0.06]], ['uparm' + L, 'clav' + L, [0.2 * s, 0.82, 0.04]], ['forearm' + L, 'uparm' + L, elbow], ['hand' + L, 'forearm' + L, hand]);
    FING.forEach(([dx], k) => { const fa = [hand[0] + dx * s * 2, hand[1] - 0.035, hand[2] + 0.04]; R.push([`f${k}a${L}`, 'hand' + L, fa], [`f${k}b${L}`, `f${k}a${L}`, [fa[0] + dx * s * 1.2, fa[1] - 0.075, fa[2] + 0.075]]); });
    R.push(['thigh' + L, 'hips', [0.12 * s, 0.48, -0.04]], ['shin' + L, 'thigh' + L, [0.21 * s, 0.3, 0.2]], ['ankle' + L, 'shin' + L, [0.19 * s, 0.1, -0.06]], ['foot' + L, 'ankle' + L, [0.2 * s, 0.03, 0.05]], ['toes' + L, 'foot' + L, [0.23 * s, 0.015, 0.2]]);
  }
  return R;
}
const BONES = bones(); const J = Object.fromEntries(BONES.map(([n, , p]) => [n, p]));
const off = (p, d) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];

// ---------------------------------------------------------------- the cage (authored loops, beasts/wolf.js sweep)
// A toad's real build under the kit: a broad flat-topped skull with an overbite over a separate lower jaw, a throat sac on
// its own bone, big domed eyes in raised turrets, tympana, lanky arms in bell sleeves, long fingers with round pads, folded
// legs and long webbed toes peeking from the hem. The robe is one lofted, fluted skirt (four panel bones swing its hem),
// with a rust mantle, a belt and pouches; the floppy hat is a ring brim and a crumpled crown bending back to its tip.
const l3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const sideFor = (a, b) => (Math.abs(v3.norm(v3.sub(b, a))[0]) < 0.7 ? [1, 0, 0] : [0, 1, 0]);
const ringPts = (y, rx, rz, cz, n, flute = 0, fray = 0) => Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2, f = k % 2 ? 1 - flute : 1; return [Math.sin(a) * rx * f, y - (k % 2 ? fray : 0), cz + Math.cos(a) * rz * f]; });
const PANEL = (p) => { const a = Math.atan2(p[0], p[2] + 0.02), c = Math.cos(a), s = Math.sin(a); const w = [['robeF', Math.max(0, c)], ['robeB', Math.max(0, -c)], ['robeL', Math.max(0, s)], ['robeR', Math.max(0, -s)]].filter((x) => x[1] > 0.01); const t = w.reduce((q, x) => q + x[1], 0); return w.map(([n, x]) => [n, x / t]); };
const robeW = (p) => { if (p[1] > 0.7) return [['spine2', sst(0.7, 0.8, p[1])], ['spine1', 1 - sst(0.7, 0.8, p[1])]]; const k = sst(0.56, 0.16, p[1]) * 0.85; if (k <= 0.01) return [[p[1] > 0.6 ? 'spine1' : 'hips', 1]]; return [['hips', 1 - k], ...PANEL(p).map(([n, x]) => [n, x * k])]; };
const RB = [[0.86, 0.17, 0.15, 0.02, 0, 0], [0.76, 0.235, 0.215, 0.05, 0, 0], [0.66, 0.26, 0.26, 0.075, 0, 0], [0.585, 0.27, 0.255, 0.055, 0, 0], [0.45, 0.3, 0.28, 0.02, 0.03, 0], [0.3, 0.34, 0.31, 0.0, 0.045, 0], [0.17, 0.38, 0.35, -0.01, 0.05, 0], [0.085, 0.4, 0.37, -0.02, 0.05, 0.03]];
const HEADP = [[0, 1], [0.55, 0.95], [0.9, 0.6], [1, 0.1], [0.92, -0.5], [0.5, -0.9], [0, -1], [-0.5, -0.9], [-0.92, -0.5], [-1, 0.1], [-0.9, 0.6], [-0.55, 0.95]]; // broad and flat on top
const POUCH = [[0.2, 0.53, 0.24], [-0.25, 0.51, 0.13]];
function frogBuild(C) {
  C.loft(RB.map(([y, rx, rz, cz, fl, fr]) => ({ pts: ringPts(y, rx, rz, cz, 16, fl, fr), w: robeW, c: [0, y, cz] })), { start: [0, 0.9, 0.02], end: 'flat' }); // the robe
  C.loft([[0.935, 0.1, 0.09, 0.04, 0], [0.885, 0.22, 0.17, 0.02, 0], [0.805, 0.295, 0.235, 0.0, 0], [0.735, 0.305, 0.245, 0.0, 0.03]].map(([y, rx, rz, cz, fr]) => ({ pts: ringPts(y, rx, rz, cz, 14, 0, fr), w: (p) => (Math.abs(p[0]) > 0.17 && p[1] < 0.86 ? [['spine2', 0.6], ['clav' + (p[0] > 0 ? '_L' : '_R'), 0.4]] : [['spine2', 1]]), c: [0, y, cz] })), { start: [0, 0.95, 0.04], end: null }); // the mantle
  sweep(C, Array.from({ length: 17 }, (_, k) => { const a = (k / 16) * Math.PI * 2; return { p: [Math.sin(a) * 0.279, 0.6, 0.055 + Math.cos(a) * 0.263], w: 0.012, h: 0.022 }; }), { up: [0, 1, 0], prof: PROF.hex, b: 'hips', start: null, end: null }); // the belt
  for (const c of POUCH) { const r = v3.norm([c[0], 0, c[2] - 0.05]); sweep(C, [{ p: v3.add(c, [0, 0.035, 0]), w: 0.05, h: 0.028 }, { p: v3.add(c, [0, -0.035, 0]), w: 0.046, h: 0.032 }], { up: r, prof: PROF.oct, b: 'hips', start: 'flat', end: 'flat' }); }
  // head: the skull with its overbite, the jaw, the throat sac
  sweep(C, [[-0.02, 0.975, 0.13, 0.06], [0.05, 0.99, 0.19, 0.07], [0.13, 1.0, 0.21, 0.075], [0.22, 0.995, 0.2, 0.065], [0.29, 0.985, 0.17, 0.055], [0.34, 0.978, 0.13, 0.045], [0.375, 0.97, 0.08, 0.032]].map(([z, y, w, h]) => ({ p: [0, y, z], w, h })), { prof: HEADP, b: 'head', start: [0, 0.96, -0.05], end: [0, 0.965, 0.392] });
  sweep(C, [[0.04, 0.925, 0.18, 0.03], [0.14, 0.925, 0.2, 0.032], [0.24, 0.93, 0.18, 0.028], [0.31, 0.935, 0.14, 0.022], [0.36, 0.94, 0.085, 0.016]].map(([z, y, w, h]) => ({ p: [0, y, z], w, h })), { prof: HEADP, b: 'jaw', start: [0, 0.925, 0.0], end: [0, 0.942, 0.38] });
  sweep(C, [{ p: [0, 0.905, 0.1], w: 0.11, h: 0.03 }, { p: [0, 0.893, 0.2], w: 0.13, h: 0.042 }, { p: [0, 0.905, 0.29], w: 0.1, h: 0.03 }], { prof: PROF.oct, b: 'throat', start: [0, 0.912, 0.05], end: [0, 0.914, 0.33] });
  for (const [s, L] of [[1, '_L'], [-1, '_R']]) {
    const e = J['eye' + L], n = v3.norm([0.35 * s, 0.35, 0.87]); sweep(C, [{ p: v3.add(e, v3.mul(n, -0.085)), w: 0.06, h: 0.058 }, { p: v3.add(e, v3.mul(n, -0.03)), w: 0.077, h: 0.074 }, { p: v3.add(e, v3.mul(n, 0.006)), w: 0.073, h: 0.07 }], { up: [0, 1, 0], prof: PROF.oct, b: 'head', end: null }); // the eye turret
    // arms: a bell sleeve, the bare forearm, palm and four long fingers with round pads
    const sh = J['uparm' + L], el = J['forearm' + L], wr = J['hand' + L], U = 'uparm' + L, Fo = 'forearm' + L, H = 'hand' + L, ew = (k) => l3(el, wr, k);
    sweep(C, [{ p: v3.add(sh, [-0.03 * s, 0.01, 0]), w: 0.075, h: 0.07, b: U }, { p: l3(sh, el, 0.5), w: 0.072, h: 0.068, b: U }, { p: el, w: 0.078, h: 0.074, b: [[U, 0.5], [Fo, 0.5]] }, { p: ew(0.3), w: 0.098, h: 0.09, b: Fo }, { p: ew(0.52), w: 0.118, h: 0.105, b: Fo }], { side: sideFor(sh, el), prof: PROF.oct, end: 'flat' });
    sweep(C, [{ p: ew(0.3), w: 0.034, h: 0.032, b: Fo }, { p: ew(0.75), w: 0.028, h: 0.027, b: Fo }, { p: wr, w: 0.03, h: 0.026, b: [[Fo, 0.5], [H, 0.5]] }], { side: sideFor(el, wr), prof: PROF.oct, start: null, end: null });
    const kc = [0, 1, 2].map((j) => FING.reduce((q, _, k) => q + J[`f${k}a${L}`][j], 0) / 4);
    sweep(C, [{ p: wr, w: 0.035, h: 0.018 }, { p: l3(wr, kc, 0.6), w: 0.05, h: 0.016 }], { side: sideFor(wr, kc), prof: PROF.oct, b: H, end: kc });
    FING.forEach(([dx], k) => { const a = J[`f${k}a${L}`], bb = J[`f${k}b${L}`], fa = `f${k}a${L}`, fb = `f${k}b${L}`; const tip = [bb[0] + dx * s * 0.8, bb[1] - 0.06, bb[2] + 0.06]; const d = v3.norm(v3.sub(tip, bb));
      sweep(C, [{ p: l3(wr, a, 0.5), w: 0.014, h: 0.012, b: H }, { p: a, w: 0.013, h: 0.011, b: [[H, 0.5], [fa, 0.5]] }, { p: l3(a, bb, 0.5), w: 0.012, h: 0.01, b: fa }, { p: bb, w: 0.011, h: 0.01, b: [[fa, 0.5], [fb, 0.5]] }, { p: l3(bb, tip, 0.7), w: 0.012, h: 0.01, b: fb }, { p: tip, w: 0.019, h: 0.013, b: fb }], { side: sideFor(a, tip), prof: PROF.hex, end: v3.add(tip, v3.mul(d, 0.014)) }); });
    // legs folded under the robe; long webbed toes out from the hem
    const th = J['thigh' + L], kn = J['shin' + L], an = J['ankle' + L], ft = J['foot' + L], to = J['toes' + L], T = 'thigh' + L, Sh = 'shin' + L, An = 'ankle' + L, Ft = 'foot' + L, To = 'toes' + L;
    sweep(C, [{ p: th, w: 0.085, h: 0.08, b: T }, { p: l3(th, kn, 0.6), w: 0.075, h: 0.07, b: T }, { p: kn, w: 0.06, h: 0.055, b: [[T, 0.5], [Sh, 0.5]] }, { p: l3(kn, an, 0.5), w: 0.05, h: 0.045, b: Sh }, { p: an, w: 0.04, h: 0.038, b: [[Sh, 0.5], [An, 0.5]] }], { side: [1, 0, 0], prof: PROF.oct });
    sweep(C, [{ p: an, w: 0.038, h: 0.036, b: An }, { p: ft, w: 0.036, h: 0.024, b: [[An, 0.5], [Ft, 0.5]] }, { p: l3(ft, to, 0.5), w: 0.038, h: 0.02, b: Ft }, { p: to, w: 0.036, h: 0.016, b: [[Ft, 0.5], [To, 0.5]] }], { up: [0, 1, 0], prof: PROF.oct });
    const tips = []; for (let k = 0; k < 4; k++) { const a = (k - 1.5) * 0.32 + s * 0.1; const tip = [to[0] + Math.sin(a) * 0.15, 0.012, to[2] + Math.cos(a) * 0.15]; const d = v3.norm(v3.sub(tip, to)); tips.push(tip);
      sweep(C, [{ p: to, w: 0.017, h: 0.01 }, { p: l3(to, tip, 0.5), w: 0.013, h: 0.009 }, { p: v3.sub(tip, v3.mul(d, 0.012)), w: 0.019, h: 0.011 }], { up: [0, 1, 0], prof: PROF.hex, b: To, end: v3.add(tip, v3.mul(d, 0.006)) }); }
    for (let k = 0; k < 3; k++) { const m = v3.norm(v3.sub(l3(tips[k], tips[k + 1], 0.5), to)); sweep(C, [{ p: v3.add(to, v3.mul(m, 0.02)), w: 0.032, h: 0.003 }], { up: [0, 1, 0], prof: [[-1, 0], [0, 1], [1, 0], [0, -1]], b: To, start: v3.add(to, [0, 0.004, 0]), end: v3.add(to, v3.mul(m, 0.1), [0, -0.002, 0]) }); } // webs
  }
  // the hat: a floppy ring brim, a crumpled crown bending back to a drooping tip
  sweep(C, Array.from({ length: 19 }, (_, k) => { const a = (k / 18) * Math.PI * 2, dx = Math.sin(a) * 0.205, dz = Math.cos(a) * 0.205; return { p: [dx, 1.155 + dz * 0.2 - dx * 0.06 + Math.sin(a * 3) * 0.018, -0.035 + dz], w: 0.077, h: 0.009 }; }), { up: [0, 1, 0], prof: PROF.oct, b: 'hat', start: null, end: null });
  const crown = PROF.oct.map(([a, b], i) => (i % 2 ? [a * 0.86, b * 0.86] : [a, b]));
  sweep(C, [[[0, 1.155, -0.045], 0.15, 'hat'], [[0.012, 1.3, -0.065], 0.115, 'hat'], [[0.04, 1.41, -0.105], 0.08, [['hat', 0.5], ['hatTip', 0.5]]], [[0.085, 1.47, -0.195], 0.048, 'hatTip'], [[0.11, 1.475, -0.29], 0.022, 'hatTip']].map(([p, r, b]) => ({ p, w: r, h: r * 0.95, b })), { side: [1, 0, 0], prof: crown, start: [0, 1.14, -0.045], end: [0.12, 1.465, -0.33] });
}
const FX = { skin: hex('#6c7a3a'), skinD: hex('#525e2c'), ochre: hex('#a08a34'), violet: hex('#5e4a5e'), belly: hex('#d6cc98'), sac: hex('#e2d8a8'), pad: hex('#c8b47a'), web: hex('#8a9050'), mouth: hex('#2a1418'), tymp: hex('#6a5a32'),
  robe: hex('#3a3c6a'), robeD: hex('#26284a'), patch: hex('#7a5a2a'), patch2: hex('#5a3a4a'), stitch: hex('#e0b040'), mantle: hex('#7a3a26'), mantleD: hex('#56261a'), hat: hex('#4a3a5a'), hatD: hex('#33283f'), band: hex('#7a2a2a'), leather: hex('#6a4a2a') };
const segD = (p, a, b) => { const ab = v3.sub(b, a), t = Math.max(0, Math.min(1, v3.dot(v3.sub(p, a), ab) / v3.dot(ab, ab))); return Math.hypot(...v3.sub(p, v3.add(a, v3.mul(ab, t)))); };
function frogPaint(c, o) {
  const b = c.b, P = [c.x, c.y, c.z], ax = Math.abs(c.x), n1 = lowN(c, 5) - 0.5, n2 = lowN(c, 13) - 0.5; let L = 0.5 + c.ny * 0.05 + n2 * 0.04, col; o.ro = 0.85;
  const skin = () => { let k = mixq(FX.skin, FX.skinD, sst(0.05, 0.25, n1), 2); if (lowN(c, 3) > 0.7) k = FX.ochre; else if (lowN(c, 4) < 0.24) k = FX.violet; if (lowN(c, 36) > 0.86) k = mixq(k, FX.ochre, 0.5, 2); o.ro = 0.55; return k; };
  if (b === 'hat' || b === 'hatTip') col = c.y > 1.17 && c.y < 1.215 && Math.hypot(c.x, c.z + 0.045) < 0.165 && Math.abs(c.ny) < 0.7 ? FX.band : mixq(FX.hat, FX.hatD, sst(0.2, -0.5, c.ny), 2);
  else if (b === 'head') { col = skin(); if (c.ny < -0.3 && c.y < 0.96) col = FX.mouth; else if (Math.hypot(c.y - 0.99, c.z - 0.1) < 0.034 && ax > 0.15 && Math.abs(c.nx) > 0.6) col = FX.tymp; }
  else if (b === 'jaw') col = c.ny < -0.3 ? FX.belly : skin();
  else if (b === 'throat') col = FX.sac;
  else if (b.startsWith('uparm') || b.startsWith('forearm')) { const L2 = b.endsWith('_L') ? '_L' : '_R'; const d = segD(P, J['forearm' + L2], J['hand' + L2]); if (b.startsWith('forearm') && d < 0.04) col = skin(); else { const ax2 = v3.norm(v3.sub(J['hand' + L2], J['forearm' + L2])); col = Math.abs(v3.dot([c.nx, c.ny, c.nz], ax2)) > 0.8 && b.startsWith('forearm') ? FX.robeD : mixq(FX.robe, FX.robeD, sst(0.1, -0.6, c.ny), 2); if (col === FX.robeD && Math.abs(v3.dot([c.nx, c.ny, c.nz], ax2)) > 0.8) L = 0.3; } }
  else if (b.startsWith('hand') || b[0] === 'f' && b[1] !== 'o') { col = skin(); if (b[2] === 'b' && Math.hypot(...v3.sub(P, J[b])) > 0.075) col = FX.pad; }
  else if (b.startsWith('toes')) { col = c.y < 0.02 && c.ny > 0.8 && Math.hypot(c.x - J[b][0], c.z - J[b][2]) < 0.1 ? FX.web : skin(); if (Math.hypot(c.x - J[b][0], c.z - J[b][2]) > 0.125) col = FX.pad; }
  else if (/^(thigh|shin|ankle|foot)/.test(b)) col = skin();
  else if ((b === 'spine2' || b.startsWith('clav')) && c.y > 0.725) col = mixq(FX.mantle, FX.mantleD, sst(0.8, 0.74, c.y) * 0.6 + sst(0.2, -0.6, c.ny) * 0.5, 2); // the rust mantle
  else { // the robe: folds, two darned patches with gold stitching, the belt and pouches, a grimy frayed hem
    const a = Math.atan2(c.x, c.z - 0.02);
    if (Math.abs(c.y - 0.6) < 0.025 && Math.hypot(c.x, (c.z - 0.055) * (0.279 / 0.263)) > 0.268) col = FX.leather;
    else if (POUCH.some((q) => Math.hypot(...v3.sub(P, q)) < 0.075)) col = FX.leather;
    else { col = mixq(FX.robe, FX.robeD, sst(0.15, -0.55, c.nz * Math.cos(a) + c.nx * Math.sin(a) - 0.2 + c.ny * 0.3), 2);
      for (const [a0, a1, y0, y1, pc] of [[0.3, 0.75, 0.25, 0.4, FX.patch], [-2.6, -2.1, 0.38, 0.52, FX.patch2]]) if (a > a0 && a < a1 && c.y > y0 && c.y < y1) { const edge = Math.min(a - a0, a1 - a) * 0.3 < 0.01 || Math.min(c.y - y0, y1 - c.y) < 0.01; col = edge ? ((((c.y + a) * 90) | 0) % 2 ? FX.stitch : pc) : pc; }
      if (c.y < 0.17) { col = mixq(col, FX.robeD, sst(0.17, 0.09, c.y), 2); L -= 0.04; } }
  }
  ramp(col, L, o.col);
}
const A = () => cageAsset('frog_wizard', { bones: BONES, build: frogBuild, paint: frogPaint, atlas: 1024, maxChart: 0.02, woundOk: () => false });

// ---------------------------------------------------------------- clips (additive bone eulers; _pos = body offset)
const splay = (L, k) => Object.fromEntries(FING.flatMap((_, i) => [[`f${i}a${L}`, [-0.3 * k, 0, (i - 1.5) * 0.35 * k * (L === '_L' ? 1 : -1)]], [`f${i}b${L}`, [-0.25 * k, 0, 0]]]));
const curl = (L, k) => Object.fromEntries(FING.flatMap((_, i) => [[`f${i}a${L}`, [1.0 * k, 0, 0]], [`f${i}b${L}`, [1.2 * k, 0, 0]]]));
const CLIPS = {
  cast: [[0, {}], [0.35, { _pos: [0, -0.04, 0], spine2: [0.1, 0, 0], head: [0.15, 0, 0], uparm_L: [-0.3, 0, -0.3], forearm_L: [-0.4, 0, 0], ...curl('_L', 0.6), hips: [0.05, 0, 0] }],
    [0.75, { _pos: [0, 0.03, 0], spine2: [-0.22, 0, 0], neck: [-0.15, 0, 0], head: [-0.3, 0, 0], jaw: [0.25, 0, 0], uparm_L: [-1.9, 0, -0.5], forearm_L: [-0.6, 0, 0], ...splay('_L', 1), uparm_R: [-0.7, 0, 0.3], forearm_R: [-0.3, 0, 0], hatTip: [-0.3, 0, 0] }],
    [1.5, { _pos: [0, 0.03, 0], spine2: [-0.2, 0, 0], head: [-0.25, 0.1, 0], jaw: [0.2, 0, 0], uparm_L: [-1.8, 0.1, -0.5], forearm_L: [-0.55, 0, 0], ...splay('_L', 1), uparm_R: [-0.6, 0, 0.3] }], [2.1, {}]],
  tongue: [[0, {}], [0.25, { neck: [-0.15, 0, 0], head: [-0.25, 0, 0] }], [0.34, { neck: [-0.2, 0, 0], head: [-0.32, 0, 0], jaw: [0.55, 0, 0] }], [0.62, { head: [-0.28, 0, 0], jaw: [0.5, 0, 0] }], [0.78, { head: [0.05, 0, 0], jaw: [0.05, 0, 0], spine2: [0.06, 0, 0] }], [1.3, { head: [0.08, 0, 0] }], [1.6, {}]],
  tap: [[0, {}], [0.3, { uparm_R: [-0.5, 0, 0.1], forearm_R: [-0.2, 0, 0], spine2: [-0.04, 0, 0] }], [0.42, { uparm_R: [0.15, 0, 0], forearm_R: [0.1, 0, 0], spine2: [0.05, 0, 0], head: [0.08, 0, 0], _pos: [0, -0.015, 0] }], [0.7, { uparm_R: [-0.35, 0, 0.1] }], [0.82, { uparm_R: [0.1, 0, 0], _pos: [0, -0.01, 0] }], [1.1, {}]],
  scratch: [[0, {}], [0.35, { uparm_L: [-1.2, 0, -0.9], forearm_L: [-1.6, 0, 0], head: [0.12, -0.25, 0.25], ...curl('_L', 0.5) }], [0.5, { uparm_L: [-1.25, 0, -0.85], forearm_L: [-1.75, 0, 0], ...curl('_L', 0.9) }], [0.62, { uparm_L: [-1.2, 0, -0.9], forearm_L: [-1.6, 0, 0], ...curl('_L', 0.4) }], [0.74, { uparm_L: [-1.25, 0, -0.85], forearm_L: [-1.75, 0, 0], ...curl('_L', 0.9) }], [0.86, { uparm_L: [-1.2, 0, -0.9], forearm_L: [-1.6, 0, 0], ...curl('_L', 0.4) }], [1.0, { uparm_L: [-1.25, 0, -0.85], forearm_L: [-1.75, 0, 0], ...curl('_L', 0.9), head: [0.15, -0.3, 0.3] }], [1.5, {}]],
  hop: [[0, {}], [0.22, { _pos: [0, -0.09, 0], hips: [0.15, 0, 0], spine2: [0.12, 0, 0], thigh_L: [-0.5, 0, 0], thigh_R: [-0.5, 0, 0], shin_L: [0.8, 0, 0], shin_R: [0.8, 0, 0], ankle_L: [-0.5, 0, 0], ankle_R: [-0.5, 0, 0] }],
    [0.42, { _pos: [0, 0.28, 0.05], hips: [-0.1, 0, 0], spine2: [-0.15, 0, 0], thigh_L: [0.35, 0, 0], thigh_R: [0.35, 0, 0], shin_L: [-0.3, 0, 0], shin_R: [-0.3, 0, 0], ankle_L: [0.3, 0, 0], ankle_R: [0.3, 0, 0], hatTip: [0.4, 0, 0], uparm_L: [-0.4, 0, -0.3] }],
    [0.62, { _pos: [0, -0.07, 0.08], hips: [0.12, 0, 0], thigh_L: [-0.4, 0, 0], thigh_R: [-0.4, 0, 0], shin_L: [0.6, 0, 0], shin_R: [0.6, 0, 0], hatTip: [-0.4, 0, 0] }], [0.95, { _pos: [0, 0, 0.06] }], [1.2, {}]],
  shuffle: [[0, {}], [0.3, { _pos: [0.02, 0.02, 0], hips: [0, 0.12, 0.04], thigh_L: [-0.4, 0, 0], shin_L: [0.5, 0, 0], spine2: [0, -0.06, 0] }], [0.6, { _pos: [0.03, 0, 0], hips: [0, 0.06, 0] }],
    [0.9, { _pos: [0.05, 0.02, 0], hips: [0, -0.1, -0.04], thigh_R: [-0.4, 0, 0], shin_R: [0.5, 0, 0], spine2: [0, 0.06, 0] }], [1.2, { _pos: [0.06, 0, 0] }], [1.5, {}]],
  nod: [[0, {}], [0.25, { neck: [0.12, 0, 0], head: [0.2, 0, 0] }], [0.5, { head: [-0.05, 0, 0] }], [0.75, { neck: [0.1, 0, 0], head: [0.15, 0, 0] }], [1.1, {}]],
  ribbit: [[0, {}], [0.3, { head: [-0.2, 0, 0], neck: [-0.1, 0, 0], spine2: [-0.06, 0, 0] }], [0.8, { head: [-0.22, 0, 0] }], [1.2, {}]],
};

const SPEC = {
  id: 'frogWizard', bones: BONES, height: 1.45, asset: A, clips: CLIPS,
  follow: { robeF: [6, 0.3], robeB: [6, 0.3], robeL: [6, 0.3], robeR: [6, 0.3], hatTip: [7, 0.22], throat: [14, 0.4], head: [16, 0.5] },
  props(ctx) {
    const { B, model, own } = ctx;
    // the staff: a gnarled root through the right fist, roots knotted around a glowing crystal, a little bone charm
    const wood = own(K.uvMat('frog-staff', 16, 64, (u, v, o) => { const g = Math.sin(v * 90 + Math.sin(u * 6.28 * 2) * 3); K.tone(hex('#6a4a2a'), K.band(0.55 + Math.cos(u * 6.28) * 0.18 + (g > 0.6 ? -0.2 : 0), 4), o.col); }));
    const hr = J.hand_R; const path = new THREE.CatmullRomCurve3([V(hr[0] - 0.01, 0.02, hr[2] + 0.04), V(hr[0] + 0.015, 0.35, hr[2] + 0.02), V(hr[0] - 0.01, 0.7, hr[2] + 0.03), V(hr[0] + 0.02, 1.0, hr[2] + 0.01), V(hr[0], 1.24, hr[2] + 0.02)]);
    const parts = [[new THREE.TubeGeometry(path, 40, 0.026, 8), 'hand_R']]; const top = V(hr[0], 1.3, hr[2] + 0.02);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; parts.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(hr[0], 1.2, hr[2] + 0.02), top.clone().add(V(Math.cos(a) * 0.07, 0.02, Math.sin(a) * 0.07)), top.clone().add(V(Math.cos(a + 1) * 0.04, 0.12, Math.sin(a + 1) * 0.04)), top.clone().add(V(Math.cos(a + 2) * 0.015, 0.17, Math.sin(a + 2) * 0.015))]), 12, 0.011, 5), 'hand_R']); }
    rigidSkinned(B, parts, wood, model);
    const cry = new THREE.OctahedronGeometry(0.055, 0); cry.scale(1, 1.6, 1); cry.translate(top.x, top.y + 0.06, top.z); const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 0.95, 1.7), toneMapped: false });
    ctx.vars.crystal = rigidSkinned(B, [[cry, 'hand_R']], glow, model); ctx.vars.crystal.userData.noAO = true;
    const pl = new THREE.PointLight(0x9cc8ff, 2.4, 4, 2); pl.position.set(top.x, top.y + 0.06, top.z); onBone(B, 'hand_R', pl); ctx.vars.glow = pl;
    // charms: bottles and bones on the belt, a tooth necklace, chin barbels and wart bristles, nictitating lids, the tongue
    const misc = own(K.uvMat('frog-charms', 32, 32, (u, v, o) => { const cols = [hex('#4a7a5a'), hex('#8a3a2a'), hex('#e8dcc0'), hex('#c8a040')]; K.tone(cols[Math.floor(u * 4)], K.band(0.5 + (v - 0.5) * 0.4, 4), o.col); }));
    const atU = (g, k) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (k + 0.5) / 4, uv.getY(i)); return g; };
    const lathe = (pts, x, y, z, k, rz = 0) => { const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 16); g.rotateZ(rz); g.translate(x, y, z); return atU(g, k); };
    const cp = [[lathe([[0.001, -0.05], [0.025, -0.045], [0.03, -0.01], [0.012, 0.01], [0.01, 0.03], [0.001, 0.03]], 0.12, 0.5, 0.28, 0), 'hips'], [lathe([[0.001, 0.03], [0.012, 0.035], [0.012, 0.05], [0.001, 0.05]], 0.12, 0.5, 0.28, 1), 'hips'],
      [lathe([[0.001, -0.04], [0.022, -0.035], [0.022, 0.0], [0.009, 0.015], [0.001, 0.025]], -0.08, 0.5, 0.29, 0), 'hips'], [lathe([[0.008, -0.04], [0.016, -0.045], [0.006, 0.0], [0.016, 0.045], [0.008, 0.04]], 0.27, 0.48, 0.12, 2, 0.4), 'hips']];
    for (let i = 0; i < 9; i++) { const a = -1.1 + (i / 8) * 2.2; cp.push([lathe([[0.001, 0], [0.009, 0.005], [0.006, 0.025], [0.001, 0.04]], Math.sin(a) * 0.2, 0.86 - Math.cos(a) * 0.02, 0.12 + Math.cos(a) * 0.11, 2, Math.PI), 'spine2']); }
    for (const [x, z, len] of [[-0.06, 0.32, 0.13], [0.0, 0.34, 0.16], [0.06, 0.32, 0.12], [0.1, 0.28, 0.09]]) cp.push([atU(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x, 0.905, z), V(x * 1.1, 0.905 - len * 0.5, z + 0.02), V(x * 1.2, 0.905 - len, z - 0.01)]), 8, 0.004, 4), 2), 'jaw']);
    rigidSkinned(B, cp, misc, model);
    const skinLid = own(K.uvMat('frog-lid', 8, 8, (u, v, o) => K.tone(hex('#8a9050'), K.band(0.55 + v * 0.2, 4), o.col)));
    const lp = []; for (const [s, L] of [[1, '_L'], [-1, '_R']]) { const e = J['lid' + L]; const g = new THREE.SphereGeometry(0.078, 9, 3, 0, Math.PI * 2, 0, Math.PI * 0.4); g.rotateX(Math.PI * 0.62); g.translate(e[0] + 0.003 * s, e[1] + 0.008, e[2] + 0.015); lp.push([g, 'lid' + L]); }
    void lp; void skinLid; // (the sphere-cap lids are retired: he blinks by drawing the domed eyes down into their turrets, as toads do)
    const dome = (e, n, R) => { const ax = v3.norm(v3.cross([0, 1, 0], n)), bx = v3.cross(n, ax); const pos = [], uv = []; const PH = [0, 0.45, 0.9, 1.35, 1.75], N = 10;
      const P = (j, k) => { const f = PH[j], t = (k / N) * Math.PI * 2; const d = v3.add(v3.mul(n, Math.cos(f)), v3.mul(ax, Math.cos(t) * Math.sin(f)), v3.mul(bx, Math.sin(t) * Math.sin(f))); return v3.add(e, v3.mul(d, R)); };
      const push = (...q) => { const [a, b, c] = q; const nn = v3.cross(v3.sub(b, a), v3.sub(c, a)); if (v3.dot(nn, v3.sub(a, e)) < 0) q = [a, c, b]; for (const p of q) { pos.push(...p); const r = v3.sub(p, e); uv.push(0.5 + 0.5 * v3.dot(r, ax) / R, 0.5 + 0.3 * v3.dot(r, bx) / R); } };
      for (let j = 0; j + 1 < PH.length; j++) for (let k = 0; k < N; k++) { const a = P(j, k), b = P(j, k + 1), c = P(j + 1, k), d = P(j + 1, k + 1); if (j > 0) push(a, b, c); push(b, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
    rigidSkinned(B, [[1, '_L'], [-1, '_R']].map(([s, L]) => [dome(J['eye' + L], v3.norm([0.35 * s, 0.35, 0.87]), 0.071), 'eye' + L]), own(eyeMat('frog', [[96, 64, 16], [224, 174, 64], [196, 144, 40]], 'bar')), model); // the great domed eyes
    const tongueM = own(K.uvMat('frog-tongue', 8, 16, (u, v, o) => K.tone(hex('#d86a7a'), K.band(0.5 + Math.cos(u * 6.28) * 0.2, 4), o.col)));
    const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.935, 0.2), V(0, 0.938, 0.25), V(0, 0.94, 0.3)]), 8, 0.02, 8); const tip = new THREE.OctahedronGeometry(0.03, 1); tip.scale(1, 0.6, 1.2); tip.translate(0, 0.94, 0.3);
    rigidSkinned(B, [[tg, 'tongue'], [tip, 'tongue']], tongueM, model);
  },
  idle(P, t, st, ctx) {
    const br = Math.sin(t * 1.4); const lk = ctx.vars.look || [0, 0];
    add(P, 'spine1', br * 0.02); add(P, 'spine2', 0.12 + br * 0.015, lk[0] * 0.2); add(P, 'neck', 0.05 - lk[1] * 0.3, lk[0] * 0.35); add(P, 'head', -lk[1] * 0.35, lk[0] * 0.45, Math.sin(t * 0.37) * 0.05);
    add(P, 'jaw', st.talk > 0 ? Math.max(0, Math.sin(t * 15)) * 0.22 + 0.04 : 0.01);
    add(P, 'uparm_L', 0.1, 0, -0.08); add(P, 'forearm_L', -0.2 + Math.sin(t * 0.8) * 0.04); for (let i = 0; i < 4; i++) { add(P, `f${i}a_L`, 0.35 + Math.sin(t * 1.1 + i) * 0.06); add(P, `f${i}b_L`, 0.45); add(P, `f${i}a_R`, 1.15); add(P, `f${i}b_R`, 1.3); }
    add(P, 'thigh_L', -0.05); add(P, 'thigh_R', -0.05); add(P, 'hatTip', Math.sin(t * 0.9) * 0.08, 0, Math.sin(t * 0.7) * 0.06);
    const bl = ctx.vars.blink || 0; add(P, 'lid_L', 1.1 * (1 - bl)); add(P, 'lid_R', 1.1 * (1 - bl));
  },
  after(dt, t, ctx) {
    ctx.api.onVars?.(ctx.vars); const { B, st, vars } = ctx; const m = st.mode, u = st.modeT;
    // throat sac: a slow pulse; balloons when casting or croaking; gulps after the tongue
    let k = 0.06 * Math.max(0, Math.sin(t * 2.1)) ** 2; if (m === 'cast') k += 0.9 * ease(u / 0.6) * (1 - ease((u - 1.6) / 0.4)); if (m === 'ribbit') k += 1.1 * Math.sin(Math.min(1, u / 0.9) * Math.PI); if (m === 'tongue' && u > 0.75) k += 0.35 * Math.sin(Math.min(1, (u - 0.75) / 0.5) * Math.PI);
    B.map.throat.scale.set(1 + k * 0.5, 1 + k * 0.9, 1 + k * 0.7);
    // tongue: shoots out, snaps back with the firefly
    const tk = m === 'tongue' ? (u < 0.34 ? 0 : u < 0.46 ? (u - 0.34) / 0.12 : u < 0.62 ? 1 : Math.max(0, 1 - (u - 0.62) / 0.12)) : 0; B.map.tongue.scale.set(1, 1, 1 + tk * 7); vars.tongue = tk;
    // blinks: the lids sweep up while the eyes retract into the skull (and again when he swallows)
    vars.bt = (vars.bt ?? 3) - dt; if (vars.bt < 0) { vars.bt = 2.5 + Math.random() * 4; vars.bs = 0.32; } vars.bs = Math.max(0, (vars.bs || 0) - dt);
    const swallow = m === 'tongue' && u > 0.8 && u < 1.15 ? 1 : 0; vars.blink = Math.max(Math.sin(Math.min(1, (0.32 - vars.bs) / 0.32) * Math.PI) * (vars.bs > 0 ? 1 : 0), swallow * 0.8);
    for (const L of ['_L', '_R']) { const e = B.map['eye' + L]; const r = e.userData.rest, pr = e.parent.userData.rest; e.position.set(r.x - pr.x, r.y - pr.y - vars.blink * 0.022, r.z - pr.z - vars.blink * 0.01); const tg = vars.eyeLook || [0, 0]; e.rotation.set(-tg[1] * 0.5, tg[0] * 0.6, 0); }
    vars.glow && (vars.glow.intensity = 2.4 + (m === 'cast' ? 10 * ease(u / 0.5) * (1 - ease((u - 1.6) / 0.4)) : 0) + Math.sin(t * 3) * 0.3);
  },
};

export function createFrog() {
  const api = createGeneric(SPEC, 3); const root = api.root; root.name = 'frogWizard'; const ctx = { vars: null };
  // reach the spec's shared vars (createGeneric keeps them in its ctx): mirror through the closure the spec hooks receive
  let vars = null; api.onVars = (v) => { vars = v; ctx.vars = v; };
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // a firefly that hangs around his face (and gets eaten now and then)
  const fly = new THREE.Mesh(new THREE.OctahedronGeometry(0.012, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.0, 0.7), toneMapped: false })); fly.userData.noAO = true; root.add(fly); const flyL = new THREE.PointLight(0xd8ff90, 0.5, 1.2, 2); fly.add(flyL);
  const st = { look: V(0, 1.1, 5), near: false, next: 3, act: null, flyGone: 0 };
  const head = api.bones.head;
  const wrap = {
    root, api, get crystal() { return vars?.crystal; },
    headTop: () => head.localToWorld(V(0, 0.4, 0)),
    act(a) { if (a === 'nod' || a === 'ribbit' || a === 'cast' || a === 'tongue' || a === 'tap' || a === 'scratch' || a === 'hop' || a === 'shuffle') { api.act(a); if (a === 'nod' || a === 'ribbit') api.talk(1.2); } },
    lookAt(v) { st.look.copy(v); },
    update(dt, t) {
      dt = Math.min(dt, 0.05);
      // head / eyes toward the viewer (head space)
      root.updateMatrixWorld(); const hp = head.getWorldPosition(V()); const to = st.look.clone().sub(hp); const inv = root.getWorldQuaternion(new THREE.Quaternion()).invert(); to.applyQuaternion(inv);
      const yaw = Math.max(-0.7, Math.min(0.7, Math.atan2(to.x, to.z))), pitch = Math.max(-0.5, Math.min(0.5, Math.atan2(to.y, Math.hypot(to.x, to.z))));
      if (vars) { vars.look = [yaw * 0.7, pitch * 0.6]; vars.eyeLook = [yaw * 0.3, pitch * 0.3]; }
      // behaviour: greet the viewer when they come close; otherwise an idle habit every few seconds
      const d = Math.hypot(to.x, to.z); if (d < 3.0 && !st.near) { st.near = true; wrap.act('nod'); } if (d > 3.6) st.near = false;
      st.next -= dt; if (st.next < 0 && api.st.mode === 'idle') { st.next = 4 + Math.random() * 4; const pick = ['tongue', 'tap', 'scratch', 'tongue', 'hop', 'shuffle'][Math.floor(Math.random() * 6)]; wrap.act(pick); }
      // the firefly: wanders before his face; the tongue catches it, it reappears later
      const m = api.st.mode, u = api.st.modeT; st.flyGone = Math.max(0, st.flyGone - dt);
      if (m === 'tongue' && u > 0.3 && u < 0.62) fly.position.set(0, 1.12, 0.66); else if (m === 'tongue' && u >= 0.62) { fly.visible = false; st.flyGone = 2.5; }
      else { fly.visible = st.flyGone <= 0; fly.position.set(Math.sin(t * 1.3) * 0.35, 1.25 + Math.sin(t * 2.1) * 0.12, 0.55 + Math.cos(t * 0.9) * 0.15); }
      flyL.intensity = fly.visible ? 0.5 + Math.sin(t * 9) * 0.2 : 0;
      api.update(dt);
    },
  };
  return wrap;
}
