// Minotaur (+ Minotaur Rex) on the human base: a broad, heavy Limbo body (the same engine and low-poly pixel style as
// Newton) pushed toward the brute (bulk, mass, thick limbs), its human head folded away under a sculpted bull head:
// a massive neck-hump rolling into a broad skull, tiny sunk eyes under a heavy brow, jowls, wet nose pad and ring,
// chipped ringed horns, and a hinged jaw. Fur repainted over the shoulders, forearms and legs, scarred hide on the
// torso, cloven hooves over the feet, a tufted tail on its own bone chain, a labrys in the right fist.
// Animation: the engine's procedural human motion (axe swing = its overhead strike) plus head tosses, snorts,
// a head-down charge read from the root's speed, a jaw that roars and talks.
import { THREE, K, hex, limboBeast, mount, recolor, furTexel, near } from './humanoid.js';
import { prop } from './kit.js';
import { LowPoly, lpGeometry, lpPaint, buildHead, BULL_HEAD, place, warpEye, ear, horn as lpHorn, ruff, paintEye, eyeUV, paintParts, ramp, lock, lockL, tick, mixc, V3 } from './wolf.js';

const mat = (key, w, h, fn) => K.uvMat(key, w, h, fn);

// ---------------------------------------------------------------- bull head (realistic low-poly attachment, old 2.8 m rest space)
// the shared bovine head (wolf.js BULL_HEAD) scaled up and pitched nose-down, its back ring swept down into a massive
// neck and hump that sinks into the shoulders (one continuous faceted form), a mane of broad locks over the crest,
// curls on the poll, small dark eyes, the bare grey muzzle and wet nose pad, sideways ears, ringed ivory horns; split
// by bone into skull / jaw / ears so the jaw and ears still hinge (userData {jaw, ears})
const HEAD0 = [0, 2.58, 0.14];
const MX0 = place([0, 2.79, 0.1], 1.2, 0.6), MX = (p) => MX0([p[0] * 1.12, p[1], p[2]]);
const JAWP = MX([0, -0.12, 0.2]), EARB = [0.112, -0.02, 0.045];
const MEYE = warpEye(BULL_HEAD.eye, MX);
function minoHead(king) {
  const M = new LowPoly(); const hw = [['p', 1]];
  const { H } = buildHead(M, { ...BULL_HEAD, cap0: null }, { X: MX, head: 'p', jaw: 'j', w0: hw });
  // the neck: the skull's back ring swept back and down about a pivot under the skull, then down into the shoulders
  const r0 = BULL_HEAD.head[0], cy = (r0[0][1] + r0[6][1]) / 2, cz = (r0[0][2] + r0[6][2]) / 2, pv = [-0.2, 0.04]; const NR = [];
  for (const t of [0.33, 0.66, 1]) { const a = -t * 2.17, c = Math.cos(a), sn = Math.sin(a), g = 1 + 0.25 * t;
    NR.push(r0.map(([x, y, z], i) => { const yy = cy + (y - cy) * g - pv[0], zz = cz + (z - cz) * g - pv[1]; const q = MX([x * g, pv[0] + yy * c - zz * sn, pv[1] + yy * sn + zz * c]); if (i >= 4) q[2] += 0.06 * t * (i - 3) / 3; return q; })); } // the throat fills forward over the man's neck
  for (const [dy, dz, g] of [[-0.1, 0.1, 1.24], [-0.24, 0.17, 1.42], [-0.38, 0.2, 1.5]]) { const L = NR[2]; const c = [0, (L[0][1] + L[6][1]) / 2, (L[0][2] + L[6][2]) / 2];
    NR.push(L.map((p, i) => [p[0] * g * (i === 0 ? 1 : 1.06), c[1] + (p[1] - c[1]) * g + dy - (i <= 1 ? 0.05 * g : 0), c[2] + (p[2] - c[2]) * g + dz - (i <= 1 ? 0.06 : 0)])); } // the hump bulges over the nape
  const N = NR.map((half, k) => M.ring(half, hw, (i) => [i / 6, 11 - k])); M.tube([H[0], ...N], 'neck');
  const NL = N[N.length - 1]; M.fan(NL, [0, NR[5][3][1] - 0.04, NR[5][3][2]], hw, [0.5, 6], 'neck', M.centre(N[N.length - 2]));
  ruff(M, N, [[0, [0, 1], 0.1, 0.07, 1.2, 0.35], [1, [0, 1, 2], 0.12, 0.08, 1.4, 0.35], [2, [0, 1, 2], 0.13, 0.085, 1.6, 0.3], [3, [1, 2, 3], 0.12, 0.08, 1.8, 0.3]], null, 'mane');
  for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 1.8; M.tuft(MX([Math.sin(a) * 0.06, 0.07, 0.03 + Math.cos(a) * 0.02]), [Math.sin(a) * 0.5, 0.6, 0.6], 0.07, 0.035, 0.012, [Math.cos(a), 0, -Math.sin(a)], hw, 'curls', [0.2, 13]); } // curls on the poll
  const kk = king ? 1.22 : 1;
  for (const s of [1, -1]) {
    const hp = [[0.07 * s, 2.79, 0.12], [0.12 * s, 2.8, 0.13], [0.26 * s, 2.83 + 0.01 * kk, 0.12], [(0.38 + 0.04 * kk) * s, 2.86 + 0.06 * kk, 0.15], [(0.44 + 0.06 * kk) * s, 2.94 + 0.1 * kk, 0.24], [(0.45 + 0.06 * kk) * s, 2.99 + 0.15 * kk, 0.33 + 0.03 * kk], [(0.43 + 0.06 * kk) * s, 3.02 + 0.17 * kk, 0.38 + 0.05 * kk]];
    lpHorn(M, hp, [0.07, 0.07, 0.06, 0.047, 0.032, 0.016, 0].map((r) => r * kk), hw, 'horn', 7);
    const S = (p) => MX(s > 0 ? p : V3.mirX(p)); const eb = s > 0 ? 'eL' : 'eR';
    ear(M, S, eb, { base: EARB, up: [1, -0.3, -0.3], fwd: [0.1, 0.1, 1], h: 0.15, w: 0.055, d: 0.018, mid: 0.5, midW: 1.05, tipW: 0.35, wB: [[eb, 1]] });
  }
  return M;
}
const MC = (king) => ({ fur: king ? hex('#2a1c16') : hex('#3e2618'), furD: king ? hex('#1a1210') : hex('#2a1a12'), mane: king ? hex('#1e1410') : hex('#2e1c12'), maneL: king ? hex('#3a2a20') : hex('#4e3220'),
  muzzle: king ? hex('#7e7870') : hex('#7e6a5a'), nose: hex('#2a2224'), lip: hex('#1e1416'), earIn: hex('#8a6458'), horn: hex('#d6c6a2'), tip: hex('#3a2a24'), gold: hex('#c8a046') });
const minoCoat = (king) => { const C = MC(king); const _m = [0, 0, 0];
  return (c, o) => {
    const t = c.tag; o.ro = 0.9;
    if (t === 'horn') { const v = c.q0, ring = Math.sin(v * 60) > 0.45 && v < 0.62; let col = mixc(C.horn, C.tip, Math.max(0, (v - 0.6) / 0.35), _m), L = 0.5 + (ring ? -0.1 : 0.03) + c.ny * 0.06 - v * 0.04;
      if (king && (v > 0.86 || Math.abs(v - 0.16) < 0.04)) { col = C.gold; o.me = 0.6; o.ro = 0.35; L += 0.04; } else o.ro = 0.45; ramp(col, L, o.col); return; }
    if (t === 'eye') { paintEye(c, o, MEYE, { iris: hex('#3a2414'), irisL: hex('#5e3c22'), rim: C.lip, pupil: 'bar', pr: 0.28 }); return; }
    if (paintParts(c, o, { lip: C.lip, tongue: hex('#7a3a40'), gum: hex('#4a2226') })) return;
    if (t === 'nose') { const ax = Math.abs(c.x); const nos = c.q0 > 0.3 && c.q0 < 0.8 && ax > 0.022 && ax < 0.06; ramp(nos ? hex('#0e0a0a') : C.nose, nos ? 0.36 : 0.46 + c.ny * 0.08 + (K.cells3(c.x / 0.006, c.y / 0.006, c.z / 0.006)[0] < 0.2 ? -0.05 : 0), o.col); o.ro = 0.3; return; }
    if (t === 'ear' || t === 'earIn') { const T = lock(c, [1, -0.3, 0], 0.008, 2); ramp(t === 'earIn' && c.q0 > 0.2 ? C.earIn : C.fur, 0.48 + lockL(T) + tick(T, 0.5) - (t === 'earIn' ? 0.06 : 0), o.col); return; }
    if (t === 'mane' || t === 'curls') { const T = lock(c, t === 'curls' ? [0, 1, 0.3] : [0, -0.8, -0.6], t === 'curls' ? 0.008 : 0.014, 3); ramp(T.g > 0.66 ? C.maneL : C.mane, 0.47 + lockL(T, 2) + tick(T, 0.8) + c.q0 * 0.03, o.col); return; }
    const T = lock(c, t === 'neck' ? [0, -0.8, -0.5] : [0, -0.4, 0.9], t === 'neck' ? 0.018 : 0.009, 2.6); let col = C.fur, L = 0.48 + lockL(T) + tick(T, 0.45) + c.ny * 0.04;
    if (t === 'head') { const s = c.q1, h = c.q0; const [u, v] = eyeUV(c, MEYE); const er = Math.hypot(u, v);
      if (s > 17.2) { col = mixc(C.fur, C.muzzle, Math.min(1, (s - 17.2) * 1.5), _m); L += (K.cells3(c.x / 0.01, c.y / 0.01, c.z / 0.01)[0] < 0.2 ? -0.04 : 0); }
      else if (er < 2.2) col = C.furD; else if (s < 13.6 && h < 0.3) col = C.furD; }
    else if (t === 'jaw') col = c.q0 < 0.37 ? C.lip : mixc(C.fur, C.muzzle, 0.45, _m);
    else if (t === 'neck') { col = c.q0 < 0.35 ? C.furD : C.fur; L -= 0.02; }
    ramp(col, L, o.col);
  };
};
const MH = {};
function minoAsset(king) {
  if (MH[king]) return MH[king];
  const M = minoHead(king); const names = ['p', 'j', 'eL', 'eR']; const G = lpGeometry(M, names, { atlas: 384, dens: { head: 1.4, eye: 5, nose: 1.4, horn: 1.1, mouth: 1.2 } });
  const mat = K.paintedMat(lpPaint(M, G, 384, minoCoat(king))); for (const k of ['map', 'roughnessMap', 'metalnessMap', 'emissiveMap']) if (mat[k]) { mat[k].magFilter = THREE.NearestFilter; mat[k].minFilter = THREE.NearestMipmapLinearFilter; mat[k].needsUpdate = true; }
  const si = G.geo.attributes.skinIndex.array, A = ['position', 'normal', 'uv'].map((k) => G.geo.attributes[k]); const parts = names.map(() => A.map(() => []));
  for (let f = 0; f < si.length / 12; f++) { const b = si[f * 12]; for (let k = 0; k < 3; k++) A.forEach((at, j) => { for (let q = 0; q < at.itemSize; q++) parts[b][j].push(at.array[(f * 3 + k) * at.itemSize + q]); }); }
  const geos = parts.map((pp) => { const g = new THREE.BufferGeometry(); A.forEach((at, j) => g.setAttribute(['position', 'normal', 'uv'][j], new THREE.Float32BufferAttribute(pp[j], at.itemSize))); g.computeBoundingSphere(); return g; });
  return (MH[king] = { geos, mat });
}
function bullHead(king) {
  const { geos, mat: hm } = minoAsset(king);
  const g = new THREE.Group(); K.mesh(geos[0], hm, g);
  const jaw = new THREE.Group(); jaw.position.set(...JAWP); const jm = K.mesh(geos[1], hm); jm.position.set(-JAWP[0], -JAWP[1], -JAWP[2]); jaw.add(jm); g.add(jaw);
  for (const [i, s] of [[2, 1], [3, -1]]) { const b = MX([EARB[0] * s, EARB[1], EARB[2]]); const pivot = new THREE.Group(); pivot.position.set(...b); const em = K.mesh(geos[i], hm); em.position.set(-b[0], -b[1], -b[2]); pivot.add(em); g.add(pivot); (g.userData.ears ||= []).push(pivot); }
  g.add(noseRing(king));
  if (king) { const gm = mat('mino-crown', 32, 32, (u, v, o) => { K.tone(hex('#b8923e'), K.band(0.5 + Math.cos(u * 6.28) * 0.2 - v * 0.1), o.col); o.me = 0.6; o.ro = 0.45; });
    const ring = new K.Loft(4, 24).set((t, p) => p.set(0, 2.8 + t * 0.05, 0.16), () => [0.13, 0.11]); K.mesh(ring.geo, gm, g);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; const sp = new K.Loft(6, 6).set(K.curve([[Math.sin(a) * 0.125, 2.83, 0.16 + Math.cos(a) * 0.105], [Math.sin(a) * 0.15, 2.97 + (i % 2) * 0.04, 0.16 + Math.cos(a) * 0.13]]), (t) => 0.026 * (1 - t) + 0.003); K.mesh(sp.geo, gm, g); } }
  const inner = new THREE.Group(); g.position.set(-HEAD0[0], -HEAD0[1], -HEAD0[2]); inner.add(g); inner.userData = { jaw, ears: g.userData.ears }; return inner;
}
const HOOF_PAL = { hoof: { s: 'keratin', c: hex('#262022'), rings: 160 }, fur: { s: 'fur', c: hex('#2e1c12'), fs: 40, age: 0.6 }, cleft: { s: 'dark', c: hex('#100c0c') }, default: { s: 'keratin', c: hex('#262022') } };
function hoof(S) { // a cloven hoof with dewclaws and fetlock feathering, origin at the ankle (metres)
  S.box([0, -0.07, 0.05], [0.055, 0.045, 0.075], 0.022, 'p', { k: 0.02, tag: 'hoof', rot: [0.22, 0, 0] });
  S.box([0, -0.06, 0.13], [0.012, 0.07, 0.06], 0.004, 'p', { k: 0.01, tag: 'cleft', sub: true });
  S.blob([0, -0.005, -0.01], [0.07, 0.07, 0.075], 'p', { k: 0.03, tag: 'fur' });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; S.limb([Math.sin(a) * 0.06, 0.0, -0.01 + Math.cos(a) * 0.06], [Math.sin(a) * 0.1, -0.08, -0.01 + Math.cos(a) * 0.09], 0.035, 0.008, 'p', { k: 0.015, tag: 'fur' }); }
  for (const dx of [-0.04, 0.04]) S.blob([dx, -0.04, -0.08], [0.02, 0.026, 0.022], 'p', { k: 0.012, tag: 'hoof' });
}
// ---------------------------------------------------------------- body paint: hide, fur, hooves, leather skirt (from the engine's own shading)
const HIDE = hex('#6a3a2a'), HIDE_K = hex('#4e2c22'), FUR = hex('#2e1c12'), SKIRT = [124, 74, 40];
const minoHook = (king) => (paint, P, spec) => {
  const H = P.H; const skinC = spec.skin;
  const wrap = (fn) => (c, o) => {
    fn(c, o);
    if (near(o, SKIRT, 0.14)) { const a = Math.atan2(c.x, c.z); const f = ((a / Math.PI) * 9 % 1 + 1) % 1; if (f < 0.07 || f > 0.93) recolor(o, [40, 26, 20], SKIRT); else recolor(o, king ? hex('#7a1a22') : hex('#5a3420'), SKIRT, 0, c, 'leather'); if (king && Math.abs(c.y - (P.kneeY + 0.12 * H)) < 0.012 * H) recolor(o, hex('#b8923e'), SKIRT, 0.2); return; }
    if (!near(o, skinC, 0.12)) return;
    if (c.y < P.ankleY + 0.01 * H) return recolor(o, hex('#262022'), skinC);
    const shoulder = c.y > P.shoulderY - 0.05 * H && (c.part === 'uarm' || Math.abs(c.x) > 0.09 * H || c.nz < -0.2); const back = c.nz < -0.45 && c.y > P.bustY;
    if (c.y < P.crotchY || shoulder || back || c.part === 'farm' && c.nz < -0.2) return furTexel(c, o, king ? hex('#1e1410') : FUR, skinC, H, 0.02);
    if (king && Math.abs(-c.x * 0.75 + (c.y - P.bustY) * 0.66) < 0.022 * H && c.y > P.pelvisY) return recolor(o, Math.abs(((c.y * 14 / H) % 1)) < 0.2 ? hex('#b8923e') : hex('#3a2014'), skinC); // studded harness
    recolor(o, king ? HIDE_K : HIDE, skinC, 0, c, 'skin', king ? 0.9 : 0.75); // scarred, wrinkled hide
  };
  return { ...paint, acc: wrap(paint.acc || paint.body), body: wrap(paint.body), skin: wrap(paint.skin), hand: wrap(paint.hand) };
};
// ---------------------------------------------------------------- assembly
export const warmMinotaur = (king = false) => { minoAsset(king); prop('mino-hoof', hoof, HOOF_PAL, { cell: 0.012, target: 900, atlas: 128 }); };
export function createMinotaur(seed = 1, king = false) {
  const spec = {
    id: king ? 'minotaur_king' : 'minotaur', height: king ? 3.15 : 3.0, headScale: 0.01, chest: [1.32, 1.08, 1.25], blood: [0.12, 0.004, 0.005],
    app: { skin: 0x9a5a40, hair: 0x2a1810, hairStyle: 'bald', build: 'heavy', age: 0.5, height: 1 }, outfit: { legs: { tex: 'c_skirt', color: 0x7c4a28 }, legsKind: 'skirt' },
    overrides: { eyeW: 0.3, eyeH: 0.3 }, hook: minoHook(king), speed: 0.85, sway: 0.7, impact: 0.45,
    build(ctx) {
      const { L, sc } = ctx; const head = bullHead(king); const hs = 1.0; const hg = new THREE.Group(); hg.add(head); hg.scale.setScalar(hs); mount(ctx, 'head', hg, { cancel: 0.01 }); ctx.vars.head = head;
      const hf = prop('mino-hoof', hoof, HOOF_PAL, { cell: 0.012, target: 900, atlas: 128 }); for (const b of ['footL', 'footR']) mount(ctx, b, K.mesh(hf.geo, hf.mat), { at: [0, 0.02 * sc, 0.02 * sc] });
      const ax = labrys(king); ax.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))); // haft forward along the grip, blades up and down const axG = new THREE.Group(); axG.add(ax); mount(ctx, 'handR', axG, { at: [0, -0.08 * sc, 0.01 * sc] });
      // tufted tail on its own bone chain
      const tg = new THREE.Group(); mount(ctx, 'hips', tg, { at: [0, -0.02 * sc, -0.12 * sc] }); const tm = mat('mino-tail', 32, 64, (u, v, o) => K.fur2(u, v, o, hex('#2e1c12'), 8, 14, 0.5));
      const tail = K.skinnedLoft(24, 10, K.curve([[0, 0, 0], [0, -0.22, -0.12], [0, -0.48, -0.2], [0, -0.74, -0.22], [0, -0.96, -0.2]]), (t) => { const r = 0.05 * (1 - t * 0.55) + (t > 0.78 ? Math.sin((t - 0.78) / 0.22 * Math.PI) * 0.06 : 0); return [r, r]; }, { shape: (a, t) => (t > 0.78 ? 1 + Math.abs(Math.sin(a * 4 + t * 9)) * 0.3 : 1) }, 4, tg, tm);
      ctx.vars.tail = tail.bones; ctx.vars.lastX = null; ctx.vars.charge = 0;
      if (king) for (const [b, s] of [['uarmL', 1], ['uarmR', -1]]) { const gm = mat('mino-gold', 32, 32, (u, v, o) => { K.tone(hex('#b8923e'), K.band(0.5 + Math.cos(u * 6.28) * 0.2 - v * 0.12 + (Math.abs(((v * 5) % 1) - 0.5) < 0.08 ? -0.2 : 0)), o.col); o.me = 0.6; o.ro = 0.45; }); gm.side = THREE.DoubleSide;
        const pa = new THREE.Group(); K.mesh(new THREE.LatheGeometry([[0.001, 0.14], [0.1, 0.13], [0.18, 0.09], [0.24, 0.02], [0.25, -0.03], [0.24, -0.05]].map(([x, y]) => new THREE.Vector2(x, y)), 9), gm, pa); pa.rotation.z = -0.5 * s; mount(ctx, b, pa, { at: [0.02 * s * sc, 0.04 * sc, 0] }); }
    },
    pose(add, t, st, ctx) {
      // heavy brute stance, head carried low and forward; ambient snorts; a head-down charge when the root rushes in
      const v = ctx.vars; const x = ctx.root.position.x; const dt = 1 / 60; const vel = v.lastX === null ? 0 : (x - v.lastX) / dt; v.lastX = x; v.charge += ((Math.abs(vel) > 10 ? 1 : 0) - v.charge) * 0.15;
      add('spine', 0.08); add('chest', 0.06); add('neck', 0.18 + v.charge * 0.35); add('head', -0.05 + v.charge * 0.45 + Math.max(0, Math.sin(t * 0.8) - 0.92) * -3);
      add('uarmL', 0, 0, 0.18); add('uarmR', 0, 0, -0.14); add('thighL', -0.05, 0, -0.05); add('thighR', -0.05, 0, 0.05); add('shinL', 0.12); add('shinR', 0.12);
      if (ctx.anim.mode === 'idle') { add('farmR', -0.9); add('handR', 0.3); } // labrys carried at the ready
    },
    update(dt, ctx, t) {
      const st = ctx.st, h = ctx.vars.head.userData; const roar = st.mode === 'attack' || st.mode === 'cast' ? Math.sin(Math.min(1, st.modeT / 0.9) * Math.PI) * 0.4 : 0;
      h.jaw.rotation.x = 0.03 + roar + (st.talk > 0 ? Math.abs(Math.sin(t * 15)) * 0.3 : 0) + (st.dead > 0 ? 0.4 : 0);
      h.ears.forEach((e, i) => { e.rotation.z = (i ? -1 : 1) * (0.1 + Math.max(0, Math.sin(t * 0.9 + i * 2) - 0.93) * 6); });
      ctx.vars.tail.forEach((b, i) => { b.rotation.set(0.1 + Math.sin(t * 1.9 - i * 0.7) * 0.05 * (i + 1), Math.sin(t * 1.3 - i * 0.6) * 0.12 * (i + 1), 0); });
    },
  };
  return limboBeast(spec, seed);
}

function labrys(king) { // turned haft, leather grip, double crescent blades with bevelled edges (local: haft +Y, blades +-X)
  const g = new THREE.Group(); const L0 = -0.42, L1 = 1.08, hk = king ? 1.15 : 1;
  const haft = new K.Loft(30, 10).set((t, p) => p.set(0, L0 + t * (L1 - L0), 0), (t) => { const y = L0 + t * (L1 - L0); return 0.028 * (y < -0.36 ? 1.5 : Math.abs(y) < 0.16 ? 1.12 : 1) * (y > 0.95 ? 1.3 : 1); });
  K.mesh(haft.geo, mat(king ? 'labrys-haft-k' : 'labrys-haft', 32, 128, (u, v, o) => { const y = L0 + v * (L1 - L0); const grip = Math.abs(y) < 0.16; const cap = y < -0.36 || y > 0.95; if (cap) { K.tone(king ? hex('#c8a046') : hex('#9a6a30'), K.band(0.55 + Math.cos(u * 6.28) * 0.25, 4), o.col); o.me = 0.6; return; } if (grip) { K.tone(hex('#3a2416'), K.band(0.5 + Math.cos(u * 6.28) * 0.2 + (Math.sin((y + u * 0.05) * 160) > 0.6 ? -0.2 : 0), 4), o.col); return; } K.tone(hex('#8a5a32'), K.band(0.5 + Math.cos(u * 6.28) * 0.22 + (Math.sin(u * 40 + y * 3) > 0.9 ? -0.15 : 0), 4), o.col); }), g);
  const s = new THREE.Shape(); s.moveTo(0, -0.08); s.lineTo(0.12, -0.1); s.quadraticCurveTo(0.22, -0.2, 0.34, -0.32); s.quadraticCurveTo(0.44, 0, 0.34, 0.32); s.quadraticCurveTo(0.22, 0.2, 0.12, 0.1); s.lineTo(0, 0.08); s.closePath();
  const bm = mat(king ? 'labrys-blade-k' : 'labrys-blade', 128, 128, (u, v, o) => { const edge = u > 0.55 || u < 0.08; const etch = Math.abs(((u * 10 + v * 3) % 1) - 0.5) < 0.05 && !edge; K.tone(king ? hex('#c8a048') : hex('#a8783e'), K.band(0.5 + (edge ? 0.3 : 0) + (etch ? -0.25 : 0) + (v - 0.5) * 0.2, 4), o.col); o.me = 0.6; o.ro = 0.5; });
  for (const sg of [-1, 1]) {
    const bg = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.016, bevelSegments: 1, curveSegments: 6 }); bg.translate(0, 0, -0.015);
    const uv = bg.attributes.uv, p = bg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 0.46, p.getY(i) / 0.7 + 0.5);
    bg.scale(0.95 * hk, 0.95 * hk, 1); if (sg < 0) bg.rotateY(Math.PI);
    bg.translate(0, 0.86, 0); bg.computeVertexNormals(); K.mesh(bg, bm, g);
  }
  const boss = new K.Loft(10, 14).set((t, p) => p.set(0, 0.74 + t * 0.24, 0), (t) => 0.05 * Math.sin(Math.min(1, t * 1.1 + 0.05) * Math.PI) + 0.03);
  K.mesh(boss.geo, bm, g);
  if (king) { const sp = new K.Loft(12, 10).set((t, p) => p.set(0, 1.08 + t * 0.22, 0), (t) => 0.035 * (1 - t) + 0.002); K.mesh(sp.geo, bm, g); }
  return g;
}
function noseRing(king) {
  const l = new K.Loft(24, 10).set((t, p) => { const a = t * Math.PI * 2 * 0.86 + 0.45; return p.set(0, 2.43 - Math.cos(a) * 0.05 + 0.02, 0.628 + Math.sin(a) * 0.035); }, () => 0.011);
  return K.mesh(l.geo, mat(king ? 'ring-k' : 'ring', 16, 16, (u, v, o) => { K.tone(king ? hex('#c8a046') : hex('#b08a40'), K.band(0.55 + Math.cos(u * 6.28) * 0.3, 4), o.col); o.me = 0.7; o.ro = 0.25; }));
}