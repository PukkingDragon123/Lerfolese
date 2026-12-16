// Battle instruments as physical objects: brass manometer (Integrity), oak heater shield (Ward), stitched leather
// pouch with a tag (Gold), brass desk bell (End Turn), wicker waste basket of crumpled theories (Second Thoughts),
// wax-sealed law tags, enemy tally boards with wax HP channels, parchment intent flags, wooden number chips.
import * as THREE from 'three';
import { PX, PXP, LK, RAMP, Surf, SurfTex, pxTex, frontMat, sideMat, plainMat, paperMat, slab, sheet, mesh, turned, TACK, Body,
  wood, brass, screw, rivet, groove, parchment, leather, waxSeal, wicker, inscribe, inscribeLines, measure, FONT, toon, inkHull } from './craft.js';
import { sprite } from '../gfx/sprites.js';
import { hash2 } from '../gfx/art/core.js';
import { Spring } from '../core/tween.js';
import { ink } from './objects.js';
import { vecText } from './craft.js';
import { Tag, readK } from './worldkit.js';

const round = Math.round;
const faceZ = (m) => { m.rotation.x = Math.PI / 2; return m; }; // lathe axis (Y) -> toward the camera
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
export const roman = (n) => ROMAN[n] || String(n);

// ================================================================ MANOMETER: Integrity
const DIAL_R = 1.62, DIAL_T = round(DIAL_R * 2 * PXP);
export class Manometer extends Body {
  constructor() {
    super(); this.tiltK = 0.05; this.hoverLift = 0.2; const p = this.pivot;
    // case + faceted turned bezel (16 facets) + hex stem with flange
    const brassM = plainMat('brass');
    faceZ(mesh(turned([[0, -0.32], [DIAL_R + 0.12, -0.32], [DIAL_R + 0.2, -0.22], [DIAL_R + 0.2, -0.04], [0, -0.04]], 64, { smooth: false }), brassM, p, { ink: 0.05 }));
    this.bezel = faceZ(mesh(turned([[DIAL_R - 0.02, 0.08], [DIAL_R + 0.04, 0.2], [DIAL_R + 0.16, 0.25], [DIAL_R + 0.3, 0.18], [DIAL_R + 0.37, 0.04], [DIAL_R + 0.33, -0.1], [DIAL_R + 0.2, -0.16]], 72), brassM, p, { ink: 0.05 }));
    const stem = mesh(turned([[0.18, 0], [0.2, 0.2], [0.2, 0.4], [0.3, 0.46], [0.32, 0.56], [0.26, 0.66], [0.22, 0.9]], 32), brassM, p, { ink: 0.04 }); stem.position.set(0, -DIAL_R - 1.22, -0.18);
    const nut = mesh(turned([[0.001, 0], [0.36, 0], [0.44, 0.06], [0.44, 0.24], [0.36, 0.3], [0.001, 0.3]], 32, { smooth: false }), brassM, p, { ink: 0.04 }); nut.position.set(0, -DIAL_R - 0.95, -0.18);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; const s = faceZ(mesh(turned([[0, 0.07], [0.06, 0.06], [0.09, 0.02], [0.09, 0], [0, 0]], 24), brassM, p)); s.position.set(Math.cos(a) * (DIAL_R + 0.22), Math.sin(a) * (DIAL_R + 0.22), 0.18); }
    // printed dial card (redrawn when the HP counter changes)
    this.dial = new SurfTex(DIAL_T, DIAL_T); const dm = frontMat(this.dial.tex, { rough: 0.85, alphaTest: 0.5 });
    this.dialMesh = mesh(new THREE.CircleGeometry(DIAL_R, 96), dm, p); this.dialMesh.position.z = 0.02; this.dialMesh.receiveShadow = true;
    // needle (blued steel blade + counterweight) on a brass hub
    const ns = new THREE.Shape([[-0.05, -0.3], [0.05, -0.3], [0.035, 0.0], [0.012, DIAL_R * 0.84], [-0.012, DIAL_R * 0.84], [-0.035, 0.0]].map(([x, y]) => new THREE.Vector2(x, y)));
    const ng = new THREE.ExtrudeGeometry(ns, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 2 }); this.needle = new THREE.Group(); this.needle.position.z = 0.12; p.add(this.needle);
    const nm = new THREE.MeshToonMaterial({ color: new THREE.Color(0xa01e26).multiplyScalar(LK), toneMapped: false }); mesh(ng, nm, this.needle, { ink: 0.018 });
    const hub = faceZ(mesh(turned([[0, 0.12], [0.1, 0.1], [0.16, 0.04], [0.15, 0], [0, 0]], 32), brassM, this.needle, { ink: 0.02 })); hub.position.z = 0.02;
    // domed glass with two hard glare strips (a reflection, not a glow)
    const gm = new THREE.MeshStandardMaterial({ color: 0xcfe8f0, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0, toneMapped: false, envMapIntensity: 1.6, depthWrite: false });
    faceZ(mesh(turned([[DIAL_R + 0.02, 0.12], [DIAL_R * 0.8, 0.26], [DIAL_R * 0.4, 0.32], [0, 0.33]], 64), gm, p, { cast: false }));
    const gl = new Surf(24, 24); for (let i = 0; i < 24; i++) for (let k = 0; k < 3; k++) { if (i + k < 22 && i > 3) gl.pix(i, 19 - i + k, k === 1 ? '#ffffff' : '#d8f0f4'); if (i > 9 && i < 17) gl.pix(i + 4, 24 - i + k - 2, '#e8f8fa'); }
    const glare = mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: pxTex(gl.toCanvas()), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }), p, { cast: false }); glare.position.set(-0.45, 0.4, 0.36);
    this.nS = new Spring(1, 7, 0.38); this.shake = new Spring(0, 30, 0.18); this.hp = null; this.max = 1; this.hitMesh = this.dialMesh;
  }
  paintDial(hp, max) {
    const C = DIAL_T / 2; const R = RAMP.ivory;
    this.dial.paint((S) => {
      for (let y = 0; y < DIAL_T; y++) for (let x = 0; x < DIAL_T; x++) { const d = Math.hypot(x + 0.5 - C, y + 0.5 - C); if (d > C) continue; S.set(x, y, R, d > C - 3 ? 2 : (hash2(x, y, 3) > 0.93 ? 3 : 4) - (d > C - 6 && (x + y) % 2 ? 0 : 0)); }
      for (let a = 0; a < Math.PI * 2; a += 0.01) { S.setT(round(C + Math.cos(a) * (C - 5)), round(C + Math.sin(a) * (C - 5)), 1); }
      const A0 = Math.PI * 0.75, SW = Math.PI * 1.5;
      for (let i = 0; i <= 40; i++) { const a = A0 + (i / 40) * SW; const major = i % 10 === 0, mid = i % 5 === 0; const r0 = C - (major ? 15 : mid ? 12 : 10), r1 = C - 7; const red = i <= 8;
        S.line(round(C + Math.cos(a) * r0), round(C + Math.sin(a) * r0), round(C + Math.cos(a) * r1), round(C + Math.sin(a) * r1), (x, y) => (red ? S.set(x, y, RAMP.wax, 2) : S.setT(x, y, 0))); }
      for (let i = 0; i <= 80; i++) { const a = A0 + (i / 80) * SW * 0.2; for (const r of [C - 8, C - 9]) S.set(round(C + Math.cos(a) * r), round(C + Math.sin(a) * r), RAMP.wax, r === C - 8 ? 3 : 2); }
      for (let i = 0; i <= 60; i++) { const a = A0 + SW * (0.8 + (i / 60) * 0.2); for (const r of [C - 8, C - 9]) S.set(round(C + Math.cos(a) * r), round(C + Math.sin(a) * r), RAMP.verd, r === C - 8 ? 3 : 2); }
      inscribeLines(S, ['INTEGRITY'], { x: 0, y: round(C - 19), w: DIAL_T, h: 8 }, 'tiny', 'ink', { color: '#3a2420' });
      // brass counter window with the reading on ivory number wheels
      const txt = `${Math.max(0, hp)}/${max}`; const tw = measure(txt, 'num') + 8; const wx = round(C - tw / 2), wy = round(C + 9);
      for (let y = wy - 2; y < wy + 15; y++) for (let x = wx - 2; x < wx + tw + 2; x++) S.set(x, y, RAMP.brass, y === wy - 2 || x === wx - 2 ? 5 : y === wy + 14 || x === wx + tw + 1 ? 1 : 3);
      for (let y = wy; y < wy + 13; y++) for (let x = wx; x < wx + tw; x++) S.set(x, y, R, y === wy ? 1 : y === wy + 1 ? 3 : y > wy + 10 ? 3 : 5);
      inscribe(S, txt, wx + 4, wy + 11, 'num', 'paint', { color: hp <= max * 0.3 ? '#9e1a14' : '#1a1012' });
      inscribeLines(S, ['PLUMB & CO'], { x: 0, y: round(C + 24), w: DIAL_T, h: 8 }, 'tiny', 'ink', { color: '#7a5a46' });
    });
  }
  set(hp, max) {
    if (hp === this.hp && max === this.max) return;
    if (this.hp != null && hp < this.hp) { this.shake.kick(14); this.kick(0.6); }
    this.hp = hp; this.max = max; this.paintDial(hp, max); this.nS.target = Math.max(0, Math.min(1, hp / max));
  }
  update(dt, p, t = performance.now() / 1000) {
    this.nS.update(dt); this.shake.update(dt); this.updateBody(dt, p);
    const low = this.hp != null && this.hp < this.max * 0.3;
    this.needle.rotation.z = Math.PI * 0.75 - this.nS.value * Math.PI * 1.5 + Math.sin(t * (low ? 40 : 18)) * (low ? 0.025 : 0.006);
    this.pivot.rotation.z += this.shake.value * 0.012; this.pivot.position.x = this.shake.value * 0.01;
  }
}

// ================================================================ WARD: oak heater shield hung on a nail, painted number
const SH_W = 1.9, SH_H = 2.2;
export class WardShield extends Body {
  constructor() {
    super(); this.tiltK = 0.04; this.tex = new SurfTex(round(SH_W * PX), round(SH_H * PX));
    this.mesh = mesh(slab(SH_W, SH_H, 0.24, { shape: 'shield', cut: 0, bevel: 0.08, round: 0.12 }), [frontMat(this.tex.tex), sideMat('oak')], this.pivot, { ink: 0.045 }); this.mesh.position.y = -SH_H / 2 + 0.15;
    const nail = mesh(turned([[0, 0.12], [0.1, 0.1], [0.12, 0.05], [0.03, 0], [0.03, -0.2], [0, -0.22]], 24), plainMat('iron'), this.pivot, { ink: 0.02 }); nail.rotation.x = Math.PI / 2; nail.position.set(0, 0.05, 0.2);
    this.show = new Spring(0, 14, 0.45); this.n = -1; this.swing = new Spring(0, 5, 0.12);
  }
  paint(n) {
    const W = this.tex.w, H = this.tex.h;
    this.tex.paint((S) => {
      wood(S, 0, 0, W, H, RAMP.oak, { seed: 4, base: 2, vertical: true, seams: 1, knots: 0, quiet: true });
      const inS = (x, y) => { const u = (x + 0.5) / W * 2 - 1, v = (y + 0.5) / H; const half = v < 0.62 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.62) / 0.4) ** 2)); return Math.abs(u) <= half * 0.97; };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!inS(x, y)) continue; let e = 0; for (let k = 1; k <= 3; k++) if (!inS(x - k, y) || !inS(x + k, y) || !inS(x, y - k) || !inS(x, y + k)) { e = k; break; } if (e) S.set(x, y, RAMP.iron, e === 1 ? 1 : e === 2 ? (y < H * 0.5 ? 4 : 3) : 2); }
      for (const [x, y] of [[5, 6], [W - 7, 6], [4, round(H * 0.5)], [W - 6, round(H * 0.5)], [round(W / 2) - 1, H - 6]]) rivet(S, x, y, RAMP.iron);
      // painted number (white lead paint, chipped)
      const txt = String(n); const f = txt.length > 2 ? 'num' : 'num2'; const tw = measure(txt, f); inscribe(S, txt, round(W / 2 - tw / 2), round(H * 0.5) + (f === 'num2' ? 9 : 4), f, 'paint', { ramp: RAMP.ivory });
      inscribeLines(S, ['WARD'], { x: 0, y: 4, w: W, h: 8 }, 'tiny', 'paint', { ramp: RAMP.ivory });
    });
  }
  set(block) { if (block === this.n) return; if (block > 0) { this.paint(block); if (block > this.n) { this.kick(0.8); this.swing.kick(6); } } this.n = block; this.show.target = block > 0 ? 1 : 0; }
  update(dt, p, t = performance.now() / 1000) { this.show.update(dt); this.swing.update(dt); this.updateBody(dt, p); const s = Math.max(0.001, this.show.value); this.group.scale.setScalar(s); this.group.visible = s > 0.02; this.pivot.rotation.z += this.swing.value * 0.04 + Math.sin(t * 1.3) * 0.015; }
}

// ================================================================ POUCH: stitched leather pouch with a cinched neck and a leather count tag
const pouchTex = (() => { let t = null; return () => { if (t) return t; const S = new Surf(64, 40); leather(S, 0, 0, 64, 40, { seed: 9, base: 3, stitch: 0 });
  for (let y = 0; y < 40; y++) { for (const x of [0, 63]) S.setT(x, y, 1); if (y % 3 === 0) { S.set(31, y, RAMP.rope, 5); S.set(32, y, RAMP.rope, 4); } else S.setT(31, y, 1); }
  for (let x = 0; x < 64; x++) for (let y = 28; y < 33; y++) S.set(x, y, RAMP.rope, y === 28 ? 5 : y === 32 ? 1 : (x + y) % 4 < 2 ? 4 : 3);
  for (let x = 0; x < 64; x += 4) for (let y = 18; y < 28; y++) if ((x + y) % 7 < 2) S.shift(x + ((y * 0.3) | 0), y, -1);
  t = pxTex(S.toCanvas()); return t; }; })();
export class Pouch extends Body {
  constructor() {
    super(); this.tiltK = 0.06; const p = this.pivot;
    const prof = [[0.001, 0], [0.45, 0.04], [0.8, 0.26], [0.95, 0.62], [0.9, 1.0], [0.62, 1.3], [0.36, 1.44], [0.3, 1.52], [0.44, 1.64], [0.56, 1.8], [0.4, 1.86], [0.001, 1.8]];
    const g = turned(prof, 40); const m = toon({ map: pouchTex() });
    this.bag = mesh(g, m, p, { ink: 0.05 }); this.bag.scale.set(1, 1, 0.72); this.bag.position.y = -0.95;
    // coins peeking from the neck
    for (const [x, z, r] of [[-0.12, 0.08, 0.3], [0.14, -0.02, -0.4]]) { const c = mesh(turned([[0.001, 0], [0.18, 0], [0.2, 0.025], [0.18, 0.05], [0.001, 0.05]], 32), plainMat('gold'), p, { ink: 0.02 }); c.position.set(x, 0.86, z); c.rotation.set(1.2, 0, r); }
    // leather tag on a thong, coin count burnt in
    this.tagTex = new SurfTex(36, 20); this.tag = mesh(slab(36 / PX, 20 / PX, 0.08, { shape: 'tag', cut: 0.1, bevel: 0.025 }), [frontMat(this.tagTex.tex), sideMat('leather')], p, { ink: 0.03 });
    this.tag.position.set(1.15, -0.2, 0.42); this.tag.rotation.z = -0.12;
    const th = mesh(turned([[0.025, 0], [0.025, 1]], 12), plainMat('rope'), p); th.position.set(0.32, 0.5, 0.3); th.rotation.z = Math.PI * 0.68; th.scale.y = 0.95;
    this.gold = -1; this.jig = new Spring(0, 22, 0.16); this.hit = this.bag;
  }
  set(n) {
    if (n === this.gold) return; if (this.gold >= 0) { this.jig.kick(n > this.gold ? 9 : -7); this.kick(0.4); } this.gold = n;
    this.tagTex.paint((S) => { leather(S, 0, 0, 36, 20, { seed: 3, base: 3, stitch: 2, ramp: RAMP.oak }); for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) S.set(30 + dx, 9 + dy, RAMP.ink, 0); const t = String(n); inscribe(S, t, round(15 - measure(t, 'num') / 2) + 1, 14, 'num', 'burn'); });
  }
  update(dt, p) { this.jig.update(dt); this.updateBody(dt, p); this.pivot.rotation.z += this.jig.value * 0.05; this.bag.scale.y = 1 - this.jig.value * 0.01; }
}

// ================================================================ BELL: brass desk bell on a walnut base with an engraved nameplate
export class Bell extends Body {
  constructor() {
    super(); this.tiltK = 0.05; this.hoverLift = 0.25; const p = this.pivot;
    const bw = 3.2, bh = 0.78; const bt = new SurfTex(round(bw * PX), round(bh * PX)); bt.paint((S) => { wood(S, 0, 0, bt.w, bt.h, RAMP.walnut, { seed: 8, base: 2, knots: 1 }); S.bevel(null, { lit: 2, dark: -2 }); });
    this.base = mesh(slab(bw, bh, 1.3, { shape: 'rect', cut: 0.14, bevel: 0.12 }), [frontMat(bt.tex), sideMat('walnut')], p, { ink: 0.045 }); this.base.position.y = -0.95;
    const foot = mesh(slab(bw + 0.25, 0.18, 1.5, { cut: 0.06, bevel: 0.06 }), [sideMat('walnut'), sideMat('walnut')], p, { ink: 0.04 }); foot.position.y = -1.33;
    this.plate = new SurfTex(round(2.9 * PX), 11); this.plateMesh = mesh(slab(2.9, 11 / PX, 0.06, { shape: 'rect', cut: 0.06, bevel: 0.02 }), [frontMat(this.plate.tex, { metal: 0.3 }), sideMat('brass')], p, { ink: 0.025 }); this.plateMesh.position.set(0, -0.92, 0.68);
    this.dome = new THREE.Group(); this.dome.position.y = -0.64; p.add(this.dome);
    const dm = plainMat('brass').clone(); this.domeMat = dm;
    mesh(turned([[1.12, 0], [1.17, 0.05], [1.1, 0.16], [0.97, 0.42], [0.76, 0.7], [0.47, 0.9], [0.18, 0.985], [0.001, 1.0]], 72), dm, this.dome, { ink: 0.045 });
    mesh(turned([[0.001, 0], [0.9, 0], [0.92, 0.02], [0.9, 0.04], [0.001, 0.04]], 48), plainMat('iron'), this.dome);
    this.plunger = new THREE.Group(); this.plunger.position.y = 0.98; this.dome.add(this.plunger);
    mesh(turned([[0.06, 0], [0.06, 0.26], [0.18, 0.29], [0.24, 0.37], [0.2, 0.46], [0.08, 0.5], [0.001, 0.505]], 40), dm, this.plunger, { ink: 0.025 });
    this.press = new Spring(0, 30, 0.28); this.wob = new Spring(0, 9, 0.08); this.enabled = true; this.label = '';
    this.base.userData.bell = this; this.hit = [this.base, this.plateMesh]; this.dome.traverse((o) => { if (o.isMesh) { o.userData.bell = this; this.hit.push(o); } });
    this.setLabel('End Turn', 'SPACE');
  }
  setLabel(t, sub) { const k = t + sub; if (k === this.label) return; this.label = k; this.plate.paint((S) => { brass(S, 0, 0, this.plate.w, this.plate.h, { seed: 2, patina: 0.25 }); S.bevel(null, { lit: 2, dark: -2 }); screw(S, 3, 3); screw(S, this.plate.w - 7, 3, RAMP.brass, 1); inscribeLines(S, [t.toUpperCase()], { x: 0, y: 1, w: this.plate.w, h: this.plate.h - 1 }, measure(t.toUpperCase(), 'caps') <= this.plate.w - 18 ? 'caps' : 'tiny', 'enamel', { fill: RAMP.night }); }); }
  setEnabled(on) { if (on === this.enabled) return; this.enabled = on; this.domeMat.color.setScalar(LK * (on ? 1 : 0.62)); this.restRz = on ? 0 : 0.5; }
  ring() { this.press.kick(-16); this.wob.kick(14); this.squash(0.6); }
  update(dt, p, t = performance.now() / 1000) {
    this.press.update(dt); this.wob.update(dt); this.updateBody(dt, this.enabled ? p : null);
    this.plunger.position.y = 0.98 + Math.max(-0.2, this.press.value * 0.012); this.dome.rotation.z = this.wob.value * 0.02 * Math.sin(t * 40); this.dome.rotation.x = this.wob.value * 0.01 * Math.cos(t * 37);
  }
}

// ================================================================ BIN: wicker waste basket, a burnt leather tag, crumpled theories
const wickerTex = (() => { let t = null; return () => { if (t) return t; const S = new Surf(48, 30); wicker(S, 0, 0, 48, 30); t = pxTex(S.toCanvas(), { repeat: true }); t.repeat.set(3, 1); return t; }; })();
function crumple(seed) { // 14x14 crumpled paper ball, faceted creases, tinted outline
  const S = new Surf(14, 14); const R = RAMP.parch; const c = 6.5;
  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) { const a = Math.atan2(y - c, x - c), d = Math.hypot(x - c, y - c); const rr = 6 + Math.sin(a * 5 + seed) * 0.7 + Math.cos(a * 3 + seed * 2) * 0.5; if (d > rr) continue; const facet = Math.floor((a + Math.PI) / (Math.PI / 3.5) + seed) % 3; const lit = (-(x - c) - (y - c)) / 9; S.set(x, y, R, Math.max(1, Math.min(6, 4 + (lit > 0.25 ? 1 : 0) + (lit < -0.35 ? -1 : 0) + (facet === 1 ? -1 : facet === 2 && lit > 0 ? 1 : 0)))); if (d > rr - 1) S.setT(x, y, lit > 0.2 ? 3 : 1); }
  for (let i = 0; i < 4; i++) { const a = seed + i * 1.7; S.line(round(c), round(c), round(c + Math.cos(a) * 5), round(c + Math.sin(a) * 5), (x, y) => S.shift(x, y, -1)); }
  for (const [x, y] of [[4, 3], [9, 4], [5, 9]]) if (hash2(x, y, seed) > 0.3) S.pix(x, y, '#3a2a30');
  return pxTex(S.toCanvas());
}
// (the wicker basket of Second Thoughts was removed with the redraw mechanic)
export class LawTag extends Body {
  constructor(name, tip) {
    super(); this.name = name; this.tip = tip; this.tiltK = 0.04; this.hoverLift = 0.25; this.seed = (hash2(name.length, name.charCodeAt(0), 2) * 99) | 0;
    const f = measure(name, 'handS') > 70 ? 'tiny' : 'handS'; const Wt = Math.max(36, measure(name, f) + 12), Ht = 34; const S = new Surf(Wt, Ht);
    parchment(S, 0, 0, Wt, Ht, { seed: this.seed, torn: 1, tone: 4, mask: (x, y) => !(y < 6 && (x < 6 - y || x > Wt - 7 + y)) });
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]]) S.shift(round(Wt / 2) + dx, 4 + dy, dx || dy ? -1 : -3);
    inscribeLines(S, [name], { x: 2, y: 8, w: Wt - 4, h: 14 }, f, 'ink', { color: '#3a1c3a' }); waxSeal(S, round(Wt / 2), Ht - 7, 5, { seed: this.seed }); S.inkEdge();
    this.sheet = mesh(sheet(Wt / PXP, Ht / PXP, { curl: 0.06, sag: 0.02, segX: 3, segY: 3 }), paperMat(), this.pivot); this.sheet.material.map = pxTex(S.toCanvas()); this.sheet.position.y = -Ht / PXP / 2 - 0.25;
    const str = mesh(turned([[0.018, 0], [0.018, 0.42]], 12), plainMat('rope'), this.pivot); str.position.y = -0.42; void str;
    const nail = mesh(TACK(), plainMat('iron'), this.pivot); nail.rotation.x = Math.PI / 2; nail.position.z = 0.05;
    this.w = Wt / PXP; this.h = Ht / PXP + 0.3; this.sheet.userData.law = this; this.hit = this.sheet; this.ph = Math.random() * 6; this.pop.value = 0.01; this.pop.target = 1; this.rz.kick(8);
  }
  update(dt, p, t = performance.now() / 1000) { this.updateBody(dt, p); this.pivot.rotation.z += Math.sin(t * 1.4 + this.ph) * 0.03; }
}

// ================================================================ ENEMY BOARD: walnut tally board under a foe + parchment intent flag above it
// ================================================================ THE HUD'S FRAME LANGUAGE: one thin gilt bead, one ink line
/** paint a fine gilt frame round a Surf: an ink hairline, a two-row gilt bead lit from the top left (a glint here and
 *  there), a dark sight edge, an optional dotted fillet; `deep` darkens the field so gilded letters stand out; `cut`
 *  follows an 'oct' slab's chamfer (px). Returns inside(x, y, inset). Every HUD cartouche shares it. */
export function giltFrame(S, { cut = 0, dots = true, deep = 0, band = 2 } = {}) {
  const A = S.w, B = S.h; const inO = (x, y, i) => x >= i && y >= i && x < A - i && y < B - i && (!cut || Math.min(x, A - 1 - x) + Math.min(y, B - 1 - y) >= cut + Math.round(i * 0.42));
  for (let y = 0; y < B; y++) for (let x = 0; x < A; x++) {
    if (!inO(x, y, 0)) continue; const lit = Math.min(y, x) <= Math.min(B - 1 - y, A - 1 - x);
    if (!inO(x, y, 1)) { S.pix(x, y, '#0c0604'); continue; } // the ink line
    if (!inO(x, y, 1 + band)) { const outer = !inO(x, y, 2); let t = lit ? (outer ? 5 : 4) : (outer ? 2 : 1); if ((x * 7 + y * 5) % 13 === 0) t = Math.min(6, t + 1); S.set(x, y, RAMP.gold, t); continue; } // the gilt bead
    if (!inO(x, y, 2 + band)) { S.pix(x, y, lit ? '#140a06' : '#3a2410'); continue; } // the sight edge
    if (deep) S.shift(x, y, -deep);
    if (dots && inO(x, y, 3 + band) && !inO(x, y, 4 + band) && (x + y) % 3 === 0) S.set(x, y, RAMP.gold, (x + y) % 6 === 0 ? 4 : 3); // a dotted gilt fillet
  }
  return inO;
}
/** width (UI units) of `str` lettered at cap height `cap` (Tag.letter's metrics) */
const _mc = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
export function letterW(str, cap) { if (!_mc) return String(str).length * cap; _mc.font = '100px Alagard'; return (_mc.measureText(String(str)).width / 100) * (cap / 0.6875); }
/** coloured runs [[text, colour], ...] lettered side by side, centred at (x, y) on a Tag */
export function letterRuns(T, runs, x, y, cap, o = {}) { const ws = runs.map(([s]) => letterW(s, cap)); let cx = x - ws.reduce((a, b) => a + b, 0) / 2; runs.forEach(([s, c], i) => { if (s) T.letter(s, cx, y, cap, { ...o, align: 'left', color: c, maxW: 99 }); cx += ws[i]; }); }

/** a small iron heater shield with a gilt rim and an ink line (13 x 15 px), lit from the top left: Block's badge */
export function shieldBadge(S, bx, by) {
  const inS = (x, y) => x >= 0 && x < 13 && y >= 0 && y < 15 && Math.abs(x - 6) / 6.5 <= 1 - Math.max(0, y / 15 - 0.45) * 1.7;
  for (let y = 0; y < 15; y++) for (let x = 0; x < 13; x++) { if (!inS(x, y)) continue; const e1 = !inS(x - 1, y) || !inS(x + 1, y) || !inS(x, y - 1) || !inS(x, y + 1); const e2 = !inS(x - 2, y) || !inS(x + 2, y) || !inS(x, y - 2) || !inS(x, y + 2);
    if (e1) S.pix(bx + x, by + y, '#0c0604'); else if (e2) S.set(bx + x, by + y, RAMP.gold, x < 6 || y < 3 ? 5 : 2); else S.set(bx + x, by + y, RAMP.iron, y < 5 ? (x < 6 ? 5 : 4) : x < 6 ? 3 : 2); }
}
const ST_INK = { burn: '#ff9a5a', wet: '#8ac8ff', venom: '#a8e070', weak: '#c8a8ff', vulnerable: '#ff8a70', strength: '#ffb0a0', stun: '#ffd870', prone: '#ffd870', evade: '#8ae0c8', blind: '#c8a8ff', dizzy: '#ff8a70' };
const PLW = 4.9; // a foe plate's width (UI units)
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
export class EnemyBoard {
  constructor(name) {
    this.name = name; this.group = new THREE.Group(); this.plate = new Tag({ w: PLW, h: 1.45, kind: 'walnut', depth: 0.2 }); this.group.add(this.plate.group); this.plate.enter(0.1);
    this.flag = new Body(); this.flag.tiltK = 0; this.group.add(this.flag.group); this.flagTex = new SurfTex(68, 26);
    this.flagGeo = new THREE.PlaneGeometry(68 / PX, 26 / PX, 16, 4); this.flagMesh = mesh(this.flagGeo, paperMat(), this.flag.pivot); this.flagMesh.material.map = this.flagTex.tex; this.flagMesh.position.x = 68 / PX / 2 + 0.06; this.flagBase = Float32Array.from(this.flagGeo.attributes.position.array);
    const pole = mesh(turned([[0.05, -1.25], [0.05, 0.85], [0.1, 0.9], [0.11, 0.97], [0.06, 1.04], [0.001, 1.06]], 28), plainMat('walnut'), this.flag.pivot, { ink: 0.025 }); pole.position.y = -0.05; void pole;
    this.flag.group.visible = false; this.hpKey = ''; this.key = ''; this.vis = true; this.bob = Math.random() * 6; this.hover = false; this.t = 0;
  }
  /** the forecast: how much HP this foe will have after the coming turn (null = none); the loss is hatched on the wax */
  setForecast(hpAfter) { const h = hpAfter == null ? null : Math.max(0, hpAfter); if (h === this.fcHp) return; this.fcHp = h; if (this.hp != null) { this.hpKey = ''; this.setHP(this.hp, this.max, this.block, this.st); } }
  // a gilt-framed walnut plate: the name gilded small, a wax channel poured to the current HP with the count BIG on it (the
  // predicted loss hatched pale, its amount in red at the end), an iron Block shield at the right, status chips under it
  setHP(hp, max, block, st) {
    const keys = Object.keys(st || {}).filter((k) => st[k] && typeof st[k] !== 'object'); const fh = this.fcHp != null && this.fcHp < hp ? this.fcHp : null; const key = `${hp}/${max}/${block}/${keys.map((k) => k + st[k]).join(',')}/${fh}`; if (key === this.hpKey) return;
    const prev = this.hp; const hurt = prev != null && hp < prev; this.hpKey = key; this.hp = hp; this.max = max; this.block = block; this.st = st; if (hurt) this.plate.hit(Math.min(1.4, 0.45 + (prev - hp) / 16));
    const sh = keys.length ? 1.95 : 1.45; this.plate.resize(PLW, sh); const chips = []; const Y0 = 10, Y1 = 17; const A = this.plate.aw; const X0 = 6, X1 = block > 0 ? A - 21 : A - 7;
    this.plate.paint((S) => {
      giltFrame(S, { dots: false, deep: 1 }); const f = Math.max(0, hp / max); const xf = X0 + round((X1 - X0) * f);
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const edge = y === Y0 || y === Y1 || x === X0 || x === X1; if (edge) { S.pix(x, y, y === Y1 || x === X1 ? '#5a3a1c' : '#0c0604'); continue; } if (x < xf) S.set(x, y, RAMP.wax, y === Y0 + 1 ? 5 : y === Y0 + 2 ? 4 : y === Y1 - 1 ? 1 : (x + y) % 9 === 0 ? 4 : 3); else S.pix(x, y, y === Y0 + 1 ? '#0a0504' : '#1a0d08'); }
      for (let i = 1; i < 10; i++) { const x = X0 + round((X1 - X0) * i / 10); S.pix(x, Y0 + 1, '#0c0604'); }
      if (fh != null) { const xa = X0 + round((X1 - X0) * Math.max(0, fh / max)); for (let y = Y0 + 1; y < Y1; y++) for (let x = Math.max(X0 + 1, xa); x < xf; x++) S.pix(x, y, (x - y) % 3 === 0 ? '#ffd0a0' : '#e8784c'); }
      if (block > 0) shieldBadge(S, A - 18, 3);
      let x = 6; for (const k of keys) { const t = `${k.slice(0, 4).toUpperCase()} ${st[k] === true ? '' : st[k]}`.trim(); const w = Math.round(t.length * 2.4 + 5); if (x + w > A - 6) break; for (let yy = 20; yy < 27; yy++) for (let xx = x; xx < x + w; xx++) { const e = yy === 20 || yy === 26 || xx === x || xx === x + w - 1; S.pix(xx, yy, e ? '#0c0604' : yy === 21 ? '#3a2a20' : '#22160f'); } chips.push([t, x + w / 2, k]); x += w + 2; }
    }, (T) => {
      const py = (px) => T.h / 2 - px / 16, ux = (px) => px / 16 - T.w / 2;
      T.letter(this.name.toUpperCase(), ux(7), py(6.4), 0.25, { align: 'left', maxW: T.w - (block > 0 ? 1.9 : 0.9), color: '#f3d98e' });
      T.letter(`${Math.max(0, hp)}/${max}`, ux((X0 + X1) / 2) - (fh != null ? 0.35 : 0), py((Y0 + Y1 + 1) / 2), 0.32, { style: 'gilded', color: '#fff4dc' });
      if (fh != null) T.letter(`-${hp - fh}`, ux(X1) - 0.08, py((Y0 + Y1 + 1) / 2), 0.26, { style: 'gilded', align: 'right', color: '#ffb08a' });
      if (block > 0) T.letter(String(block), ux(A - 11.5), py(10.2), 0.3, { style: 'gilded', color: '#eef4ff' });
      for (const [t, cx, k] of chips) T.letter(t, ux(cx), py(23.4), 0.17, { style: 'gilded', color: ST_INK[k] || '#f0dcb0' });
    });
  }
  setIntent(it, value, hits) {
    const key = it ? `${it.icon}:${value}:${hits}:${it.label}:${it.kind}` : ''; if (key === this.key) return; this.key = key;
    if (!it) { this.flag.group.visible = false; return; } const was = this.flag.group.visible; this.flag.group.visible = true; if (!was) { this.flag.pop.value = 0.05; } this.flag.kick(0.6);
    const atk = it.kind === 'attack' || it.dmg; const col = atk ? '#8a1a1c' : it.kind === 'buff' ? '#3e6a22' : '#4e2e7e';
    this.flagTex.paint((S) => {
      parchment(S, 0, 0, 68, 26, { seed: 3, torn: 1, tone: 4, mask: (x, y) => x < 60 + Math.abs(y - 12.5) * 0.65 });
      for (let y = 0; y < 26; y++) { S.shift(0, y, -1); S.shift(1, y, -1); }
      try { S.blit(sprite(it.icon || 'question'), 4, 5); } catch { /* icon missing */ }
      const txt = value != null ? `${value}${hits > 1 ? '×' + hits : ''}` : ''; if (txt) inscribe(S, txt, 23, 15, 'bold', 'ink', { color: col });
      if (it.label) { const lt = measure(it.label, 'tiny') > 46 ? it.label.slice(0, 12) : it.label; inscribe(S, lt, 23, 23, 'tiny', 'ink', { color: '#4e2e1a' }); }
      for (let x = 2; x < 56; x++) if (hash2(x, 1, 9) > 0.5) S.pix(x, 1, atk ? '#9e2218' : col);
      S.inkEdge();
    });
  }
  update(dt, x, y, yTop, t = performance.now() / 1000) {
    if (!this.vis) return; this.bob += dt; this.plate.hover = this.hover; this.plate.update(dt); this.flag.updateBody(dt, null);
    const W = window.__game?.engine?.uiW ?? 19, ks = readK(1.35); x = clampN(x, -W + (this.plate.w * ks) / 2 + 0.3, W - (this.plate.w * ks) / 2 - 0.3); // never off the edge (a foe at the frame's side)
    this.group.position.set(0, 0, 0); this.plate.group.scale.setScalar(ks); this.plate.group.position.set(x, y - (this.plate.h * ks) / 2, 1); this.plate.group.rotation.z = Math.sin(t * 1.1 + this.bob) * 0.012; // it hangs, swaying a little
    this.flag.group.position.set(x - 2.0 * ks, yTop + 0.35 + Math.sin(this.bob * 2.2) * 0.08, 1.5);
    if (this.flag.group.visible) { const a = this.flagGeo.attributes.position; const b = this.flagBase; for (let i = 0; i < a.count; i++) { const u = (b[i * 3] + 68 / PX / 2) / (68 / PX); a.setZ(i, Math.sin(t * 5 + u * 4 + this.bob) * 0.12 * u); a.setY(i, b[i * 3 + 1] - u * u * 0.08); } a.needsUpdate = true; }
  }
  setVisible(b) { if (this.vis === b) return; this.vis = b; this.group.visible = b; if (b) this.plate.enter(0.02); }
  dispose() { this.plate.dispose(); this.flagTex.dispose(); this.group.parent?.remove(this.group); }
}
// ================================================================ FRAME CORNERS: the screen reads as a painting in its gilt frame
// A fine gilt moulding L at a screen corner: two thin arms (an ink line, a lit gilt ogee, a bead-and-reel run, a shaded
// fillet, an ink line; a clean cut end) meeting at a small carved corner block with a lozenge and a garnet. The HUD's
// instruments sit inside these corners, so the whole interface is one frame, not boxes stuck on the picture.
const MOULD = 0.375;
function paintArm(S) {
  const A = S.w, B = S.h; const BEAD = [6, 4, 2, 3];
  for (let x = 0; x < A; x++) for (let y = 0; y < B; y++) {
    if (y === 0 || y === B - 1 || x === A - 1) { S.pix(x, y, '#0c0604'); continue; } // ink lines and the cut end
    if (x === A - 2) { S.set(x, y, RAMP.gold, 2); continue; }
    const t = y === 1 ? 5 : y === 2 ? BEAD[x % 4] : y === 3 ? 3 : 1; S.set(x, y, RAMP.gold, (x * 5 + y * 3) % 17 === 0 ? Math.min(6, t + 1) : t);
  }
}
function paintBlock(S) {
  const A = S.w, B = S.h, c = (A - 1) / 2;
  for (let y = 0; y < B; y++) for (let x = 0; x < A; x++) {
    const e = Math.min(x, y, A - 1 - x, B - 1 - y); const lit = x + y < A - 1; const d = Math.abs(x - c) + Math.abs(y - c);
    if (e === 0) S.pix(x, y, '#0c0604'); else if (e === 1) S.set(x, y, RAMP.gold, lit ? 6 : 2); else if (d <= 1) S.pix(x, y, d < 1 ? '#ff8a7a' : x + y < A ? '#c8283a' : '#6a0c1c'); else if (d <= 3.2) S.set(x, y, RAMP.gold, lit ? 5 : 3); else S.set(x, y, RAMP.gold, lit ? 3 : 1);
  }
}
export class FrameCorner {
  /** sx, sy: -1 / 1 (left / right, bottom / top); ax, ay: arm lengths (UI units) along x and y */
  constructor(sx, sy, ax, ay) {
    this.sx = sx; this.sy = sy; this.group = new THREE.Group(); this.group.name = 'frame-corner'; this.parts = [];
    const arm = (len, seed) => { const T = new Tag({ w: len, h: MOULD, kind: 'brass', depth: 0.12, seed }); T._in = true; T.paint(paintArm); this.group.add(T.group); this.parts.push(T); return T; };
    const H = arm(ax, 3), V = arm(ay, 4);
    H.group.position.set(-sx * ax / 2, -sy * MOULD / 2, 0); if (sx > 0) H.group.scale.x = -1; // the cut end points inward, the lit edge stays up
    V.group.position.set(-sx * MOULD / 2, -sy * ay / 2, 0); V.group.rotation.z = sy > 0 ? -Math.PI / 2 : Math.PI / 2;
    this.block = new Tag({ w: 0.75, h: 0.75, kind: 'brass', depth: 0.2, seed: 5 }); this.block._in = true; this.block.paint(paintBlock); this.block.group.position.set(-sx * 0.3, -sy * 0.3, 0.06); this.group.add(this.block.group); this.parts.push(this.block);
  }
  /** a glint runs along it (the turn changes, a blow lands near) */
  glint(k = 1) { for (const T of this.parts) T.flash = Math.max(T.flash, 0.5 * k); this.block.hit(0.3 * k); }
  update(dt) { for (const T of this.parts) T.update(dt); }
  dispose() { for (const T of this.parts) T.dispose(); this.group.parent?.remove(this.group); }
}

// ================================================================ NUMBER CHIPS: painted wooden chips that pop out and tumble (damage / heal)
const chipTex = new Map();
function chipFor(ch, kind) {
  const key = ch + kind; if (chipTex.has(key)) return chipTex.get(key);
  const S = new Surf(12, 14); wood(S, 0, 0, 12, 14, RAMP.ivory, { seed: ch.charCodeAt(0), base: 4, knots: 0, quiet: true }); S.bevel(null, { lit: 1, dark: -2 });
  const col = { dmg: '#9e1a14', heal: '#2e6a1a', hurt: '#7a0c18', crit: '#9e1a14', gold: '#8a5a08' }[kind] || '#2a1a14';
  const m = measure(ch, 'num'); inscribe(S, ch, round(6 - m / 2), 11, 'num', 'paint', { color: col });
  const t = pxTex(S.toCanvas()); chipTex.set(key, t); return t;
}
const chipGeo = () => slab(12 / PX, 14 / PX, 0.24, { cut: 0.1, bevel: 0.06 });
export class NumberChips {
  constructor(scene) { this.scene = scene; this.list = []; this.mats = new Map(); }
  mat(ch, kind) { const k = ch + kind; let m = this.mats.get(k); if (!m) { m = [frontMat(chipFor(ch, kind)), sideMat('ivory')]; this.mats.set(k, m); } return m; }
  spawn(text, x, y, { color = '#fff6cf', size = 1.4, vx = (Math.random() - 0.5) * 4, vy = 7, life = 1.5, floor = null, kind = null } = {}) {
    const k = kind || (/^#(f6b3|e870|c844)/i.test(color) ? 'hurt' : /^#(9cb8|cfe0|7cb4)/i.test(color) ? 'heal' : 'dmg');
    const g = new THREE.Group(); g.position.set(x, y, 8); this.scene.add(g); const s = size / 1.4; const chars = String(text).split(''); const sp = 12 / PX * 0.98 * s;
    const chips = chars.map((ch, i) => { const m = mesh(chipGeo(), this.mat(ch, k), g, { ink: 0.035 }); m.position.x = (i - (chars.length - 1) / 2) * sp; m.scale.setScalar(s); m.userData.spin = (Math.random() - 0.5) * 3; return m; });
    this.list.push({ g, chips, vx, vy, life, max: life, floor: floor ?? y - 1.2, rot: (Math.random() - 0.5) * 2 });
  }
  update(dt) {
    for (const n of this.list) {
      n.life -= dt; n.vy -= 22 * dt; n.g.position.x += n.vx * dt; n.g.position.y += n.vy * dt; n.g.rotation.z += n.rot * dt * (n.vy > 0 ? 1 : 0.3);
      if (n.g.position.y < n.floor) { n.g.position.y = n.floor; n.vy = Math.abs(n.vy) * 0.38; n.vx *= 0.6; n.rot *= 0.5; for (const c of n.chips) c.userData.spin *= -0.6; }
      for (const c of n.chips) { c.rotation.y += c.userData.spin * dt; c.rotation.x = Math.sin(n.life * 9 + c.position.x) * 0.15; }
      const k = n.max - n.life; const s = k < 0.12 ? 0.4 + k * 5 : n.life < 0.25 ? Math.max(0.01, n.life * 4) : 1; n.g.scale.setScalar(s);
    }
    this.list = this.list.filter((n) => { if (n.life <= 0) { this.scene.remove(n.g); return false; } return true; });
  }
  clear() { for (const n of this.list) this.scene.remove(n.g); this.list = []; }
}
