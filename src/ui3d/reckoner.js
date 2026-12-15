// THE RECKONER: how a strike's arithmetic is SHOWN (scoring.js steps). A walnut-and-brass calculating engine on two
// chains drops from the charm rail; its two parchment drums are inked by hand, CHIPS in blue, MULT in red, and roll
// over as numbers arrive. The scoring cards hang in a row beneath it and pop one by one, each throwing its inked numeral
// into a drum; the charms on the rail ring and throw theirs; the rule, the foe and the merge's effects are pinned on as
// parchment slips. The product slams down as a gilt-lettered iron DAMAGE plate, the cards burn into it, and it is flung
// at the foe (then the strike lands). Fast (about 1.2 to 2.5 s, quicker per step as the list grows); a tap, a click or
// Space runs it at four times the speed. Its clock is the UI's (time-stop and the golden apple do not slow it).
//   Reckoner          play(score, { to, rail }) -> Promise (resolves as the plate reaches the foe)
//   deckAttack()      a foe's deck attack: its cards fly from the foe into your piles (face up, then flipped)
//   PileMarks         wax tabs on the piles: the hand-size cut, the free discards (and their cut)
//   markDebuffed()    ink blots and cracks on the hand's cards of a debuffed kind
import * as THREE from 'three';
import { Surf, RAMP, rivet, inkHull, uiPos, pxTex } from './craft.js';
import { Tag, titleClear } from './worldkit.js';
import { giltFrame } from './hudparts.js';
import { hash2 } from '../gfx/art/core.js';
import { Card3D, CARD_W, CARD_H } from './cards3d.js';
import { COARSE_K } from './charms3d.js';
import { Spring } from '../core/tween.js';
import { audio } from '../core/audio.js';
import { BASICS } from '../game/data/cards.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const INK = { chips: '#1a3a92', mult: '#9c1a12', xmult: '#7a0c3a', again: '#1e6a52', grey: '#4a423c', gold: '#ffd970', rule: '#5a1a5e' };
const fmt = (v) => { const r = Math.round(v * 100) / 100; return Math.abs(r) >= 1000 ? Math.round(r).toLocaleString('en-US') : String(r); };
const _v = new THREE.Vector3();
const ENAMEL = { chips: ['#04071a', '#0a1440', '#14286c', '#203e94', '#3458b8', '#6a88d8'], mult: ['#160308', '#3e0812', '#721020', '#a41e24', '#cc4430', '#f08462'] };

// ---------------------------------------------------------------- flying inked numerals (crisp Alagard, ink-stroked)
const glyphCache = new Map();
function glyphTex(text, color) {
  const key = text + '|' + color; let g = glyphCache.get(key); if (g) return g;
  const px = 72; const c = document.createElement('canvas'); const x = c.getContext('2d'); x.font = `${px}px Alagard`; const w = Math.ceil(x.measureText(text).width + px * 0.5);
  c.width = w; c.height = Math.ceil(px * 1.15); x.font = `${px}px Alagard`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  const X = w / 2, Y = c.height / 2 + px * 0.04;
  x.lineWidth = px * 0.26; x.strokeStyle = '#f4e4bc'; x.strokeText(text, X, Y); // a parchment halo: the numeral reads over anything
  x.lineWidth = px * 0.1; x.strokeStyle = '#140a06'; x.strokeText(text, X, Y); x.fillStyle = color; x.fillText(text, X, Y);
  x.save(); x.beginPath(); x.rect(0, Y - px * 0.36, w, px * 0.16); x.clip(); x.fillStyle = 'rgba(255,255,255,0.28)'; x.fillText(text, X, Y); x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; g = { tex: t, ar: w / c.height }; glyphCache.set(key, g);
  if (glyphCache.size > 160) { const k0 = glyphCache.keys().next().value; glyphCache.get(k0).tex.dispose(); glyphCache.delete(k0); }
  return g;
}
const GPLANE = new THREE.PlaneGeometry(1, 1);
class Glyphs {
  constructor(scene) { this.scene = scene; this.list = []; }
  /** fly text from a to b (UI plane) on an arc; onArrive at the end; size: cap height (units) */
  fly(text, color, a, b, { dur = 0.3, size = 0.62, lift = 1.4, hold = 0, onArrive = null, z = 9 } = {}) {
    const g = glyphTex(text, color); const m = new THREE.Mesh(GPLANE, new THREE.MeshBasicMaterial({ map: g.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    m.renderOrder = 140; this.scene.add(m); const n = { m, g, a, b, t: -hold, dur, size, lift, onArrive, z, rz: (Math.random() - 0.5) * 0.5 }; this.list.push(n); this.place(n, 0); return n;
  }
  place(n, u) {
    const e = u * u * (3 - 2 * u); const x = n.a.x + (n.b.x - n.a.x) * e, y = n.a.y + (n.b.y - n.a.y) * e + Math.sin(Math.PI * u) * n.lift;
    const pop = n.t < 0 ? 1 + Math.max(0, 1 + n.t / 0.12) * 0.3 : u < 0.15 ? 1.3 - u * 2 : 1 - Math.max(0, u - 0.8) * 1.6; const h = n.size * 1.45 * pop;
    uiPos(n.m, x, y, n.z); const k = (40 - n.z) / 40; n.m.scale.set(h * n.g.ar * k, h * k, 1); n.m.rotation.z = n.rz * (1 - u);
  }
  update(dt, spd = 1) {
    for (const n of this.list) { n.t += dt * spd; const u = clamp(n.t / n.dur, 0, 1); this.place(n, u); if (n.t >= n.dur && !n.done) { n.done = true; n.onArrive?.(); } }
    this.list = this.list.filter((n) => { if (n.done) { this.scene.remove(n.m); n.m.material.dispose(); return false; } return true; });
  }
  clear() { for (const n of this.list) { if (!n.done) n.onArrive?.(); this.scene.remove(n.m); n.m.material.dispose(); } this.list = []; }
}

// ---------------------------------------------------------------- engine parts
function gearGeo(r, teeth, hole = 0.25) {
  const s = new THREE.Shape(); const ri = r * 0.8; const n = teeth * 4;
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; const ph = i % 4; const rr = ph === 1 || ph === 2 ? r : ri; const p = [Math.cos(a) * rr, Math.sin(a) * rr]; if (i === 0) s.moveTo(...p); else s.lineTo(...p); }
  const h = new THREE.Path(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2; const p = [Math.cos(a) * r * hole, Math.sin(a) * r * hole]; if (i === 0) h.moveTo(...p); else h.lineTo(...p); } s.holes.push(h);
  for (let k = 0; k < 4; k++) { const w = new THREE.Path(); const a0 = (k / 4) * Math.PI * 2 + 0.3, a1 = a0 + Math.PI / 2 - 0.6; const r0 = r * 0.36, r1 = r * 0.66; // four spokes: lightening windows between
    w.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0); w.lineTo(Math.cos(a0) * r1, Math.sin(a0) * r1); w.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1); w.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0); w.lineTo(Math.cos(a0) * r0, Math.sin(a0) * r0); s.holes.push(w); }
  return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 1, curveSegments: 2 });
}
const BRASS_M = () => new THREE.MeshLambertMaterial({ color: 0xc89a4a, emissive: 0x2a1806, flatShading: true });
const IRON_M = () => new THREE.MeshLambertMaterial({ color: 0x4a4c56, emissive: 0x0c0c10, flatShading: true });
/** a hanging chain of alternating links (from (x, y0) up to y1) */
function chain(x, y0, y1, mat) {
  const g = new THREE.Group(); const geo = new THREE.TorusGeometry(0.1, 0.032, 4, 8); const n = Math.ceil((y1 - y0) / 0.24);
  for (let i = 0; i < n; i++) { const l = new THREE.Mesh(geo, mat); l.scale.set(1, 1.55, 1); l.position.set(x, y0 + i * 0.24 + 0.12, 0); l.rotation.y = i % 2 ? Math.PI / 2 : 0; g.add(l); }
  return g;
}
/** the cabinet face: walnut, a gilt fillet, two brass-bezelled windows, a groove for the nameplate, rivets */
function paintCabinet(S) {
  const A = S.w, B = S.h; const win = (cx) => ({ x0: Math.round(cx - 29), x1: Math.round(cx + 29), y0: 15, y1: B - 11 });
  for (let x = 3; x < A - 3; x++) { S.set(x, 3, RAMP.gold, 4); S.set(x, B - 4, RAMP.gold, 2); } for (let y = 3; y < B - 3; y++) { S.set(3, y, RAMP.gold, 3); S.set(A - 4, y, RAMP.gold, 1); }
  for (const cx of [A / 2 - 37, A / 2 + 37]) {
    const w = win(cx);
    for (let y = w.y0 - 3; y <= w.y1 + 3; y++) for (let x = w.x0 - 3; x <= w.x1 + 3; x++) { const edge = x < w.x0 || x > w.x1 || y < w.y0 || y > w.y1; if (!edge) continue; const lit = x < w.x0 - 1 || y < w.y0 - 1; S.set(x, y, RAMP.brass, lit ? (y < w.y0 - 1 ? 5 : 4) : (x > w.x1 + 1 || y > w.y1 + 1) ? 1 : 3); }
    for (let y = w.y0; y <= w.y1; y++) for (let x = w.x0; x <= w.x1; x++) S.set(x, y, RAMP.walnut, y < w.y0 + 2 || x < w.x0 + 2 ? 0 : 1); // the dark well the drum turns in
    for (const [x, y] of [[w.x0 - 3, w.y0 - 3], [w.x1 + 2, w.y0 - 3], [w.x0 - 3, w.y1 + 2], [w.x1 + 2, w.y1 + 2]]) rivet(S, x, y);
  }
  for (let x = Math.round(A / 2 - 48); x < A / 2 + 48; x++) for (let y = 4; y < 12; y++) S.set(x, y, RAMP.walnut, y === 4 ? 0 : y === 11 ? 3 : 1); // the nameplate's groove
  for (const [x, y] of [[6, 6], [A - 9, 6], [6, B - 9], [A - 9, B - 9]]) rivet(S, x, y, RAMP.gold);
  for (let i = 0; i < 9; i++) { const y = B / 2 - 8 + i * 2; S.set(Math.round(A / 2), y, RAMP.gold, i % 2 ? 2 : 4); } // the gilt stile between the windows
}

// ---------------------------------------------------------------- the engine
const BW = 9.4, BH = 3.3, DRX = 2.31;
export class Reckoner {
  constructor(S) {
    this.S = S; this.E = S.engine; this.root = new THREE.Group(); this.root.name = 'reckoner'; this.E.ui.scene.add(this.root); this.root.visible = false;
    this.rig = new THREE.Group(); this.root.add(this.rig); this.glyphs = new Glyphs(this.E.ui.scene);
    this.body = new Tag({ w: BW, h: BH, kind: 'walnut', depth: 0.34, shape: 'oct', seed: 11 }); this.rig.add(this.body.group);
    this.body.paint(paintCabinet, (T) => { T.letter('x', 0, -0.2, 0.5, { style: 'gilded' }); T.letter('CHIPS', -DRX, -1.33, 0.22, { style: 'gilded', color: '#a8ccff' }); T.letter('MULT', DRX, -1.33, 0.22, { style: 'gilded', color: '#ffa890' }); });
    this.plate = new Tag({ w: 5.6, h: 0.56, kind: 'brass', depth: 0.08, shape: 'notch', seed: 4 }); this.plate.group.position.set(0, 1.12, 0.22); this.body.pivot.add(this.plate.group);
    this.drums = [-DRX, DRX].map((x, i) => { const T = new Tag({ w: 3.4, h: 1.42, kind: 'iron', depth: 0.08, seed: 7 + i * 5 }); T.group.position.set(x, -0.2, 0.2); this.body.pivot.add(T.group); return { T, v: null, roll: new Spring(0, 18, 0.45), ink: i ? INK.mult : INK.chips }; });
    const bm = BRASS_M(); this.gears = [[-BW / 2 - 0.05, 0.85, 0.85, 12, 1], [BW / 2 + 0.1, -0.75, 0.72, 10, -1.2]].map(([x, y, r, n, d]) => { const m = new THREE.Mesh(gearGeo(r, n), bm); m.position.set(x, y, -0.18); inkHull(m, 0.025); this.body.pivot.add(m); return { m, d, w: 0.6 }; });
    const im = IRON_M(); for (const s of [-1, 1]) this.rig.add(chain(s * 3.5, BH / 2 - 0.1, BH / 2 + 9, im));
    this.y = new Spring(12, 9, 0.42); this.y.set(12); this.sway = new Spring(0, 6, 0.18); this.cards = []; this.slips = []; this.dmg = null; this.spd = 1; this.waits = []; this.t = 0; this.leaveT = -1; this.busy = false;
    this.E.add(this); this.layout();
  }
  get k() { return Math.min(1, this.E.uiW / 17) * COARSE_K; }
  layout() { const k = this.k, z = 5; this.z = z; this.yc = this.E.uiH - 5.05 * k; uiPos(this.root, 0, this.yc, z); this.root.scale.setScalar(k * (40 - z) / 40); }
  onResize() { this.layout(); }
  /** a point in the engine's own frame -> the UI plane */
  ui(x, y, z = 0) { this.rig.localToWorld(_v.set(x, y, z)); const s = 40 / (40 - _v.z); return { x: _v.x * s, y: _v.y * s }; }
  wait(s) { return new Promise((r) => this.waits.push({ t: s, r })); }
  setDrum(i, v, kick = 1) {
    const d = this.drums[i]; if (d.v === v) { d.T.hit(0.3 * kick); return; } d.v = v; d.roll.value = -1.1 * kick; d.roll.vel = 0;
    const R = ENAMEL[i ? 'mult' : 'chips']; // (UI remake 3) no pale slabs: a drum of deep blue (chips) or red (mult) enamel in a gilt bead, the count gilded on it
    d.T.paint((S) => { const A = S.w, B = S.h; for (let y = 0; y < B; y++) for (let x = 0; x < A; x++) { const fy = y / B; let t = fy < 0.16 ? 4 : fy < 0.3 ? 3 : fy > 0.8 ? 1 : 2; if (hash2(x, y, 5 + i) > 0.94) t++; S.set(x, y, R, t); } giltFrame(S, { dots: false }); }, (T) => T.letter(fmt(v), 0, -0.02, 0.74, { style: 'gilded', color: i ? '#ffe2d4' : '#e2ecff', maxW: 3.0 })); d.T.hit(0.5 * kick);
  }
  setHand(h) { this.plate.paint(null, (T) => T.letter(`${String(h.name || 'Toss').toUpperCase()}  -  LV ${h.level || 1}`, 0, -0.01, 0.25, { maxW: 5.2 })); this.plate.hit(0.8); }
  turn(k = 1) { for (const g of this.gears) g.w += 5 * k; this.sway.kick((Math.random() < 0.5 ? -1 : 1) * 0.6 * k); }
  // ---- the scoring cards hang in a row under the engine
  makeCards(steps) {
    const ids = []; for (const s of steps) if (s.src === 'card' && ids[s.i] == null) ids[s.i] = s.id;
    const list = ids.map((id, i) => ({ id, i })).filter((c) => c.id); const n = list.length; const sc = n > 6 ? 0.38 : n > 4 ? 0.46 : n > 2 ? 0.54 : 0.62; const gap = CARD_W * sc + 0.14;
    this.cards = list.map((c, j) => {
      const v = new Card3D({ uid: 'rk' + c.i + '-' + this.t, id: c.id, type: 'basic', up: 0 }, { live: false }); this.rig.add(v.group);
      const x = (j - (n - 1) / 2) * gap, y = -BH / 2 - 0.3 - CARD_H * sc / 2; v.pos.snap(x, y + 2.4, -0.3); v.sc.set(0.02); v.target = { x, y, z: 0.25, rz: (j - (n - 1) / 2) * -0.03, s: sc }; v.rz.kick((Math.random() - 0.5) * 6);
      v.home = { x, y, s: sc }; v.i = c.i; return v;
    });
  }
  cardOf(i) { return this.cards.find((v) => v.i === i); }
  slip(text, color = '#2a1a0e') {
    const T = new Tag({ w: clamp(String(text).length * 0.16 + 0.6, 2.6, 5.4), h: 0.56, kind: 'scrap', depth: 0.03, seed: (Math.random() * 90) | 0 });
    T.paint(null, (t) => t.letter(text, 0, -0.01, 0.23, { style: 'inked', color, maxW: T.w - 0.3 })); this.rig.add(T.group); T.enter(0);
    const i = this.slips.length; T.group.position.set(BW / 2 + 0.35 + T.w / 2, BH / 2 - 0.45 - i * 0.66, 0.3); T.rz.kick((i % 2 ? 1 : -1) * 3); this.slips.push(T);
    if (this.slips.length > 4) { const o = this.slips.shift(); o.leave(); setTimeout(() => o.dispose(), 600); this.slips.forEach((s, j) => { s.group.position.y = BH / 2 - 0.45 - j * 0.66; }); }
    audio.play('paper_rustle', { vol: 0.2, minGap: 60 }); return T;
  }
  /** play one strike's step list; resolves once the DAMAGE plate reaches the foe */
  async play(res, { to = null, rail = null } = {}) {
    if (!res?.steps?.length) return; titleClear(); this.busy = true; /* a title still hanging drops away: the plate never sits under it */ this.leaveT = -1; this.spd = 1; this.root.visible = true; this.layout(); this.clearRow();
    const inH = { down: () => { this.spd = 4; return true; }, click: () => true, dragstart: () => true, key: (e) => { if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') this.spd = 4; return true; } }; this.S.input.push(inH);
    try {
      const steps = res.steps; if (this.y.value > 1) { this.y.target = 0; audio.play('metal_clang', { vol: 0.22, rate: 0.75 }); audio.play('clockwork', { vol: 0.3, rate: 1.2 }); }
      this.drums.forEach((d) => { d.v = null; }); this.setDrum(0, 0, 0.3); this.setDrum(1, 0, 0.3); this.makeCards(steps); if (this.cards.length) audio.play('card_fan', { vol: 0.35 });
      await this.wait(0.2);
      // pacing: fast, quicker per step; the whole count stays near 1.5 s however long the list
      const live = steps.filter((s) => s.src !== 'total'); const dts = live.map((_, i) => clamp(0.24 * Math.pow(0.9, i), 0.08, 0.24)); const sum = dts.reduce((a, b) => a + b, 0); const f = sum > 1.5 ? 1.5 / sum : 1;
      let n = 0; const rate = () => Math.min(2.1, 0.8 * Math.pow(1.06, n));
      for (const s of steps) {
        if (s.src === 'total') break; const dt = (dts[n] || 0.08) * f; n++;
        this.step(s, rate(), rail); await this.wait(dt);
      }
      const tot = steps.find((s) => s.src === 'total') || { chips: res.chips, mult: res.mult, perHit: res.perHit, hits: res.hits, zap: res.zap, total: res.total, fizzle: res.fizzle };
      await this.wait(0.12); this.glyphs.clear(); this.setDrum(0, tot.chips, 0.5); this.setDrum(1, tot.mult, 0.5);
      await this.slam(tot, to);
    } catch (e) { console.warn('reckoner', e); } finally { this.S.input.remove(inH); this.spd = 1; this.busy = false; this.leaveT = 0.55; }
  }
  step(s, rate, rail) {
    const A = this.ui.bind(this); const dChips = this.ui(-DRX, -0.2, 0.3), dMult = this.ui(DRX, -0.2, 0.3); const G = this.glyphs; const sz = 0.5;
    const toChips = (from, txt, at, o = {}) => G.fly(txt, INK.chips, from, dChips, { size: sz, ...o, onArrive: () => { this.setDrum(0, at.chips); audio.play('coin_single', { vol: 0.32, rate, variance: 0, minGap: 0 }); this.turn(0.5); } });
    const toMult = (from, txt, at, color = INK.mult, o = {}) => G.fly(txt, color, from, dMult, { size: sz, ...o, onArrive: () => { this.setDrum(1, at.mult, color === INK.xmult ? 1.6 : 1); audio.play(color === INK.xmult ? 'bell_ding' : 'pin', { vol: color === INK.xmult ? 0.4 : 0.35, rate: color === INK.xmult ? rate * 0.8 : rate, variance: 0, minGap: 0 }); this.turn(color === INK.xmult ? 1.4 : 0.6); if (color === INK.xmult) this.E.shake?.(0.06); } });
    if (s.src === 'hand') { this.setHand(s); this.setDrum(0, s.at.chips); this.setDrum(1, s.at.mult); this.turn(1.2); this.body.hit(0.5); audio.play('lever', { vol: 0.4, rate: 1.1 }); audio.play('stamp', { vol: 0.2, rate: 1.5 }); return; }
    if (s.src === 'card') {
      const v = this.cardOf(s.i); const p = v ? A(v.home.x, v.home.y + 0.5, 0.4) : A(0, -BH / 2 - 1, 0.4); const off = s.debuffed || s.faceDown || s.dead;
      if (v) { v.pos.y.kick(off ? 2 : 9); v.sc.kick(off ? 0.5 : 3); v.rz.kick((Math.random() - 0.5) * (off ? 10 : 4)); }
      if (off) { G.fly(s.dead ? 'spent' : s.faceDown ? 'face down' : '0', INK.grey, p, { x: p.x, y: p.y + 0.9 }, { size: 0.36, lift: 0.2, dur: 0.4 }); audio.play('wood_knock', { vol: 0.35, rate: 0.7 }); return; }
      if (s.retrigger) { G.fly('Again!', INK.again, p, { x: p.x, y: p.y + 1.2 }, { size: 0.42, lift: 0.2, dur: 0.38 }); audio.play('string_pluck', { vol: 0.4, rate: rate * 1.2, variance: 0, minGap: 0 }); if (rail && typeof s.by === 'number') rail.fire(s.by, 0.6); }
      if (s.chips) toChips(p, `+${fmt(s.chips)}`, s.at, { hold: s.retrigger ? 0.06 : 0 }); if (s.mult) toMult({ x: p.x + 0.3, y: p.y }, `+${fmt(s.mult)}`, s.at, INK.mult, { hold: 0.05 });
      if (!s.chips && !s.mult) audio.play('card_flip', { vol: 0.3, rate });
      return;
    }
    if (s.src === 'charm') {
      const p = rail ? rail.slotUI(s.slot) : A(0, BH / 2 + 2, 0);
      if (s.locked) { rail?.rattle(s.slot); G.fly('locked', INK.grey, p, { x: p.x, y: p.y - 0.8 }, { size: 0.34, lift: 0, dur: 0.45 }); return; }
      rail?.fire(s.slot, s.xmult ? 2 : 1);
      if (s.chips) toChips(p, `+${fmt(s.chips)}`, s.at, { lift: -0.6 }); if (s.mult) toMult(p, `${s.mult > 0 ? '+' : ''}${fmt(s.mult)}`, s.at, INK.mult, { lift: -0.6 });
      if (s.xmult) toMult(p, `x${fmt(s.xmult)}`, s.at, INK.xmult, { lift: -0.6, size: 0.6, hold: s.mult ? 0.08 : 0 });
      if (!s.chips && !s.mult && !s.xmult) G.fly(s.fizzle ? 'empty!' : '!', INK.grey, p, { x: p.x, y: p.y - 0.9 }, { size: 0.36, lift: 0, dur: 0.4 });
      return;
    }
    // the merge's physics mods and effects, the cards left in your hand, the boss's rule, the foe: pinned slips
    const txt = s.text || s.name || s.id || ''; const col = s.src === 'rule' ? INK.rule : s.src === 'held' ? INK.mult : s.src === 'foe' ? '#3a2a1a' : '#2a1a0e';
    const T = txt ? this.slip(txt, col) : null; const p = T ? A(T.group.position.x - T.w / 2, T.group.position.y, 0.3) : A(BW / 2, 0, 0.3);
    if (s.chips) toChips(p, `${s.chips > 0 ? '+' : ''}${fmt(s.chips)}`, s.at); if (s.mult) toMult(p, `${s.mult > 0 ? '+' : ''}${fmt(s.mult)}`, s.at);
    if (s.xmult != null && s.xmult !== 1) toMult(p, `x${fmt(s.xmult)}`, s.at, INK.xmult, { size: 0.58, hold: s.mult ? 0.08 : 0 });
    if (!s.chips && !s.mult && !(s.xmult != null && s.xmult !== 1)) audio.play('paper_rustle', { vol: 0.2 });
  }
  /** the product: a gilt-lettered iron DAMAGE plate slams down, the cards burn into it, then it is flung at the foe */
  async slam(tot, to) {
    const fz = !!tot.fizzle || !(tot.total > 0); const T = new Tag({ w: 5.8, h: 1.9, kind: 'iron', depth: 0.2, shape: 'oct', seed: 3 }); this.dmg = T;
    T.paint((S) => { const A = S.w, B = S.h; for (const o of [2, 4]) { for (let x = o; x < A - o; x++) { S.set(x, o, RAMP.gold, o === 2 ? 4 : 2); S.set(x, B - 1 - o, RAMP.gold, o === 2 ? 2 : 1); } for (let y = o; y < B - o; y++) { S.set(o, y, RAMP.gold, o === 2 ? 3 : 2); S.set(A - 1 - o, y, RAMP.gold, 1); } } for (const [x, y] of [[6, 6], [A - 9, 6], [6, B - 9], [A - 9, B - 9]]) rivet(S, x, y, RAMP.gold); },
      (t) => {
        if (fz) { t.letter('FIZZLE', 0, 0.12, 0.62, { style: 'gilded', color: '#b8b0a0' }); t.letter(String(tot.fizzle || 'no damage').slice(0, 40), 0, -0.58, 0.19, { style: 'gilded', color: '#d8ccb4', maxW: 5.2 }); return; }
        t.letter('DAMAGE', 0, 0.62, 0.2, { style: 'gilded', color: '#d8c8a0' }); t.letter(fmt(tot.total), 0, -0.05, 0.82, { style: 'gilded', color: INK.gold, maxW: 5.2 });
        const sub = []; if (tot.hits > 1) sub.push(`${fmt(tot.perHit)} x ${tot.hits} hits`); else sub.push(`${fmt(tot.chips)} chips x ${fmt(tot.mult)} mult`); if (tot.zap) sub.push(`+${tot.zap} zap`); t.letter(sub.join('   '), 0, -0.68, 0.18, { style: 'gilded', color: '#e8dcc4', maxW: 5.3 });
      });
    this.rig.add(T.group); const py = -BH / 2 - 1.15; T.group.position.set(0, py, 0.9); T.enter(0); T.drop.value = 2.2; T.pop.value = 1.5;
    for (const v of this.cards) { v.dissolve(this.rig.localToWorld(new THREE.Vector3(0, py, 0.9))); }
    audio.play('whoosh_soft', { vol: 0.3, rate: 0.8 }); await this.wait(0.16);
    audio.play('stamp', { vol: 0.55, rate: 0.8 }); audio.play('metal_clang', { vol: fz ? 0.25 : 0.4, rate: fz ? 1.2 : 0.62 }); if (!fz && tot.total >= 100) audio.play('crit', { vol: 0.25, rate: 0.9 });
    this.E.shake?.(fz ? 0.05 : clamp(0.08 + Math.log10(Math.max(1, tot.total)) * 0.05, 0.08, 0.3)); this.body.hit(1.2); this.turn(2); this.sway.kick(2);
    await this.wait(fz ? 0.5 : 0.42);
    if (fz || !to) { T.leave(); await this.wait(0.2); return; }
    // flung at the foe: it shrinks into the distance along an arc, the strike lands right after
    const a = this.ui(0, py, 0.9); const st = { u: 0 }; audio.play('whoosh_heavy', { vol: 0.35, rate: 1.3 });
    const loc = (p) => { const z = this.z + 0.9; const k = (40 - z) / 40; const w = new THREE.Vector3(p.x * k, p.y * k, z); return this.rig.worldToLocal(w); };
    await new Promise((r) => { this.flyPlate = { T, a, b: to, t: 0, dur: 0.26, r, loc }; void st; });
  }
  clearRow() { for (const v of this.cards) { v.dispose(); v.group.parent?.remove(v.group); } this.cards = []; for (const T of this.slips) T.dispose(); this.slips = []; if (this.dmg) { this.dmg.dispose(); this.dmg = null; } this.flyPlate = null; }
  update(dt) {
    this.t += dt; const sdt = dt * this.spd;
    this.waits = this.waits.filter((w) => { w.t -= sdt; if (w.t <= 0) { w.r(); return false; } return true; });
    this.glyphs.update(dt, this.spd);
    if (this.leaveT > 0) { this.leaveT -= dt; if (this.leaveT <= 0) { this.leaveT = -1; this.y.target = 12; audio.play('clockwork', { vol: 0.18, rate: 1.5 }); } }
    if (!this.root.visible) return;
    this.y.update(sdt); this.sway.update(sdt); this.rig.position.y = this.y.value; this.rig.rotation.z = this.sway.value * 0.03 + Math.sin(this.t * 1.1) * 0.004;
    for (const g of this.gears) { g.w += (0.35 - g.w) * Math.min(1, sdt * 2.5); g.m.rotation.z += g.w * g.d * sdt; }
    this.body.update(sdt); this.plate.update(sdt); for (const d of this.drums) { d.roll.update(sdt); d.T.update(sdt); d.T.pivot.rotation.x = d.roll.value; d.T.faceM.emissiveIntensity += 0.22; }
    for (const v of this.cards) v.update(sdt, this.t); for (const T of this.slips) T.update(sdt);
    if (this.dmg) this.dmg.update(sdt);
    const F = this.flyPlate; if (F) { F.t += sdt; const u = clamp(F.t / F.dur, 0, 1); const e = u * u; const x = F.a.x + (F.b.x - F.a.x) * e, y = F.a.y + (F.b.y - F.a.y) * e + Math.sin(Math.PI * u) * 1.2; F.T.group.position.copy(F.loc({ x, y })); F.T.group.scale.setScalar(1 - u * 0.78); F.T.group.rotation.z = u * 0.5;
      if (u >= 1) { this.flyPlate = null; F.T.group.visible = false; F.r(); } }
    if (this.y.target > 6 && this.y.value > 11) { this.root.visible = false; this.clearRow(); }
  }
  dispose() { this.E.remove(this); this.glyphs.clear(); this.clearRow(); for (const w of this.waits) w.r(); this.waits = []; this.body.dispose(); this.plate.dispose(); for (const d of this.drums) d.T.dispose(); this.root.parent?.remove(this.root); }
}

// ---------------------------------------------------------------- a foe's deck attack: its cards fly into your piles
/** ev (battle.js deckEffect): { added: [{ card, to }], curse }; from: UI point (the foe); piles: { draw, discard } (Pile) */
export async function deckAttack(E, ev, from, piles) {
  const list = (ev.added || []).filter((x) => x.to !== 'hand').slice(0, 6); if (!list.length) return;
  const g = new THREE.Group(); g.name = 'deck-attack'; E.ui.scene.add(g); const z = 6; const k = (40 - z) / 40;
  const views = list.map((x, i) => {
    const v = new Card3D({ ...x.card, uid: 'dk' + x.card.uid }, { live: false }); g.add(v.group); const fx = from.x + (i - (list.length - 1) / 2) * 1.5, fy = from.y + 1.4 + Math.abs(i - (list.length - 1) / 2) * -0.15;
    v.pos.snap(from.x * k, from.y * k, z); v.sc.set(0.05); v.target = { x: fx * k, y: fy * k, z, rz: (i - (list.length - 1) / 2) * -0.08, s: 0.5 }; v.rz.kick((Math.random() - 0.5) * 12); v.pile = x.to === 'discard' ? piles.discard : piles.draw; return v;
  });
  const curse = !!ev.curse; audio.play(curse ? 'monster_growl' : 'card_fan', { vol: 0.5 }); audio.play('card_whoosh', { vol: 0.45, delay: 0.05 }); if (curse) audio.play('debuff', { vol: 0.4, delay: 0.1 });
  let t = 0; const due = []; const at = (s, fn) => due.push({ s, fn }); const until = (s) => new Promise((r) => at(s, r)); // the UI's clock (a slow frame never skips a beat)
  const tick = { update(dt) { t += Math.min(dt, 0.05); for (const v of views) v.update(Math.min(dt, 0.05), t); for (const d of due) if (!d.done && t >= d.s) { d.done = true; d.fn(); } } }; E.add(tick);
  try {
    await until(0.62);
    views.forEach((v, i) => at(0.62 + i * 0.09, () => { const p = v.pile?.group.position || { x: 0, y: -8 }; v.target = { x: p.x * k, y: p.y * k, z, rz: 0.4, s: 0.22 }; v.flip.target = 1; v.pos.params(11, 0.75); audio.play('card_whoosh', { vol: 0.3, rate: 1.1 + i * 0.05 }); }));
    await until(1.12 + list.length * 0.09);
    for (const p of new Set(views.map((v) => v.pile))) { p?.bump.kick(10); p?.plate.hit(0.8); } audio.play('card_place', { vol: 0.5 });
  } finally { E.remove(tick); for (const v of views) v.dispose(); g.parent?.remove(g); }
}

// ---------------------------------------------------------------- tabs on the piles: the hand cut, the free discards
export class PileMarks {
  constructor(drawPile, discardPile) {
    this.draw = drawPile; this.disc = discardPile; this.a = this.tab(drawPile); this.b = this.tab(discardPile); this.notes = []; this.keyA = ''; this.keyB = ''; this.cut = { hand: 0, handTurn: -1, disc: 0, discTurn: -1, pendH: 0, pendD: 0 };
  }
  tab(pile) { const T = new Tag({ w: 2.3, h: 0.5, kind: 'wax', depth: 0.07, shape: 'notch' }); T.group.position.set(0, 2.08, 0.4); pile.group.add(T.group); T.on = false; T.drop.set(2); return T; }
  /** called every frame with the battle (reads rules.handDown / discDown before they are spent, flags.discardsLeft) */
  update(dt, B) {
    const c = this.cut; const R = B.rules || {};
    if (R.handDown > 0) c.pendH = R.handDown; else if (c.pendH) { c.hand = c.pendH; c.handTurn = B.turn; c.pendH = 0; }
    if (R.discDown > 0) c.pendD = R.discDown; else if (c.pendD) { c.disc = c.pendD; c.discTurn = B.turn; c.pendD = 0; }
    const pl = B.phase === 'player' && !B.over;
    const ka = c.pendH ? `NEXT HAND -${c.pendH}` : c.handTurn === B.turn && pl ? `HAND -${c.hand}` : '';
    const left = B.flags?.discardsLeft || 0; const cutNow = c.discTurn === B.turn ? c.disc : 0;
    const kb = c.pendD ? `NEXT DISCARDS -${c.pendD}` : pl ? `${left} FREE${cutNow ? ` (-${cutNow})` : ''}` : '';
    this.set(this.a, ka, this.keyA, (k) => (this.keyA = k), '#ffd0b0'); this.set(this.b, kb, this.keyB, (k) => (this.keyB = k), cutNow || c.pendD ? '#ffd0b0' : left ? '#ffe2a0' : '#c8a890');
    this.a.update(dt); this.b.update(dt);
    this.notes = this.notes.filter((q) => { q.t -= dt; q.T.update(dt); if (q.t <= 0 && q.T.on) q.T.leave(); if (q.t < -0.6) { q.T.dispose(); return false; } return true; });
  }
  /** a short parchment slip above a pile for a moment ('+2 Doubt', 'CURSE: Rot') */
  note(which, text, curse = false) {
    const pile = which === 'discard' ? this.disc : this.draw; const T = new Tag({ w: clamp(String(text).length * 0.17 + 0.7, 2.2, 4.6), h: 0.58, kind: curse ? 'wax' : 'scrap', depth: 0.04, seed: (Math.random() * 80) | 0 });
    T.paint(null, (t) => t.letter(text, 0, -0.01, 0.26, { style: curse ? 'gilded' : 'inked', color: curse ? '#ffd0a0' : '#5a120e', maxW: T.w - 0.25 })); const n = this.notes.filter((q) => q.pile === pile).length;
    T.group.position.set(0, 2.85 + n * 0.68, 0.6); pile.group.add(T.group); T.enter(0.02); this.notes.push({ T, pile, t: 2.4 });
  }
  set(T, key, old, save, color) {
    if (key === old) return; save(key); if (!key) { T.leave(); return; }
    T.paint(null, (t) => t.letter(key, 0, -0.01, 0.2, { style: 'gilded', color, maxW: 2.1 })); if (!T.on) T.enter(0.05); else T.hit(0.8); audio.play('stamp', { vol: 0.2, rate: 1.4 });
  }
  dispose() { this.a.dispose(); this.b.dispose(); for (const q of this.notes) q.T.dispose(); this.notes = []; }
}

// ---------------------------------------------------------------- debuffed cards: an ink blot and a crack across the face
let blotTexes = null; const BLOT_INK = ['#06060c', '#121626', '#222a40', '#3a4866', '#5a6c90'];
function paintBlot(seed) {
  const W = 120, H = 168; const S = new Surf(W, H); let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const cx = 60 + (rnd() - 0.5) * 16, cy = 50 + (rnd() - 0.5) * 10; const rays = []; for (let i = 0; i < 17; i++) rays.push(9 + rnd() * 16 * (i % 3 === 0 ? 1.4 : 0.8));
  const R = (a) => { const f = ((a / (Math.PI * 2)) * rays.length + rays.length) % rays.length; const i = Math.floor(f), u = f - i; return rays[i] * (1 - u) + rays[(i + 1) % rays.length] * u; };
  const inBlot = (x, y) => { const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) * 1.15; const a = Math.atan2(dy, dx); const r = Math.hypot(dx, dy); return r < R(a) * (0.86 + 0.14 * Math.sin(a * 7 + seed)); };
  const INKR = BLOT_INK;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inBlot(x, y)) S.set(x, y, INKR, (x + y) % 7 === 0 ? 1 : 0);
  for (let i = 0; i < 16; i++) { const a = rnd() * Math.PI * 2, r = 14 + rnd() * 26; const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r * 0.85); const sz = rnd() < 0.4 ? 2 : 1; for (let dy = 0; dy < sz; dy++) for (let dx = 0; dx < sz + (rnd() < 0.5 ? 1 : 0); dx++) S.set(x + dx, y + dy, INKR, 0); }
  for (let i = 0; i < 4; i++) { let x = Math.round(cx + (rnd() - 0.5) * 26), y = Math.round(cy + 8); while (y < H - 8 && inBlot(x, y)) y++; const L = 6 + rnd() * 20; for (let k = 0; k < L; k++) { S.set(x, y + k, INKR, 0); if (k > L - 3) S.set(x + 1, y + k, INKR, 0); } S.set(x, y + Math.round(L), INKR, 0); S.set(x + 1, y + Math.round(L), INKR, 0); }
  for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) if (S.has(x, y) && !S.has(x - 1, y - 1) && S.has(x + 1, y + 1)) S.set(x, y, INKR, Math.min(INKR.length - 1, 3)); // the wet ink's gloss on its upper-left lip
  // the crack: from the blot to three edges, jagged, a dark split with a pale torn lip
  for (let j = 0; j < 3; j++) { let x = cx, y = cy; const a0 = [-2.4, 0.5, 2.0][j] + (rnd() - 0.5) * 0.4; for (let k = 0; k < 70; k++) { const a = a0 + Math.sin(k * 0.7 + seed + j) * 0.5; x += Math.cos(a) * 1.4; y += Math.sin(a) * 1.4; if (x < 3 || y < 3 || x > W - 4 || y > H - 4) break; S.pix(Math.round(x), Math.round(y), '#140a06'); if (!S.has(Math.round(x) + 1, Math.round(y))) S.pix(Math.round(x) + 1, Math.round(y), '#e8d4a8'); } }
  return pxTex(S.toCanvas(null, 1));
}
const BLOT_GEO = new THREE.PlaneGeometry(CARD_W, CARD_H);
/** blot every hand card of a debuffed kind (kinds: B.debuffedKind()); a card that is no longer debuffed is cleaned */
export function markDebuffed(hand, kinds) {
  if (!blotTexes) blotTexes = [paintBlot(3), paintBlot(7), paintBlot(12)];
  for (const [, v] of hand.views) {
    const on = !!kinds.length && v.card?.type === 'basic' && kinds.includes(BASICS[v.card.id]?.kind);
    if (on && !v.blot) { let h = 0; for (const ch of String(v.card.uid)) h = (h * 31 + ch.charCodeAt(0)) | 0; v.blot = new THREE.Mesh(BLOT_GEO, new THREE.MeshBasicMaterial({ map: blotTexes[Math.abs(h) % 3], transparent: true, alphaTest: 0.5, toneMapped: false })); v.blot.position.z = 0.02; v.blot.raycast = () => {}; v.pivot.add(v.blot); v.rz?.kick(3); }
    else if (!on && v.blot) { v.pivot.remove(v.blot); v.blot.material.dispose(); v.blot = null; }
  }
}
