// The physical HUD (replaces the old DOM overlay). Everything lives in the UI scene as lit, shadow-casting objects:
// embroidered cloth pennants (banners), pinned paper slips that drop in and fall away (toasts), torn speech scraps,
// pinned parchment notes (tooltips) and the battle / map instrument cluster.
import * as THREE from 'three';
import { uiRig, uiPos, disposeTree, hudModel } from './craft.js';
import { Paper, NoteTip, Pennant, ChapterCard } from './objects.js';
import { Bell, EnemyBoard, roman, giltFrame, letterW, letterRuns, shieldBadge, FrameCorner } from './hudparts.js';
import { Hourglass, CoinJar, PlateTip } from './instruments.js';
import { TimeApple } from './timeapple.js';
import { FloatText } from './floatlabel.js';
import { Tag, readK } from './worldkit.js';
import { Backpack, SpoilsView } from './backpack.js';
import { audio } from '../core/audio.js';


const _v = new THREE.Vector3();
const plain = (t) => String(t ?? '').replace(/&middot;/g, '·').replace(/&times;/g, '×').replace(/&amp;/g, '&').replace(/<[^>]+>/g, '');

class Hud {
  constructor() { this.engine = null; this.input = null; this.root = null; this.slips = []; this.speech = new Set(); this.tips = new Set(); this.ptr = new THREE.Vector3(); }
  attach(engine, input) {
    if (this.root) return this; this.engine = engine; this.input = input || window.__game?.input || null;
    uiRig(engine); this.root = new THREE.Group(); this.root.name = 'hud'; engine.ui.scene.add(this.root);
    this.pennant = new Pennant(); this.root.add(this.pennant.group); this.chapterCard = new ChapterCard(); this.root.add(this.chapterCard.group); engine.add(this); return this;
  }
  get W() { return this.engine.uiW; } get H() { return this.engine.uiH; }
  pointer(z = 1) { const cam = this.engine.ui.camera; const ndc = this.input?.ndc || { x: 0, y: 0 }; _v.set(ndc.x, ndc.y, 0.5).unproject(cam).sub(cam.position).normalize(); return this.ptr.copy(cam.position).addScaledVector(_v, (z - cam.position.z) / _v.z); }
  clear() { for (const s of this.slips) s.T.dispose(); this.slips = []; for (const b of this.speech) this.root.remove(b.paper.group); this.speech.clear(); for (const t of this.tips) t.hide(); }
  // important events become pinned slips; the rest is shown by the scene itself (numbers, barks, banners)
  feed(text, kind = '') { if (kind === 'arc') this.toast(plain(text)); }
  // a caption in floating letters (a gold initial, then pale bone), dropping in under the top edge, folding away after a beat
  toast(text) {
    this.attach(window.__game?.engine); const tx = String(text); const T = new FloatText([[tx[0] || '', '#ffcc6a'], [tx.slice(1), '#f2ead8']], { font: 'body', align: 'center', lighten: false, plate: 'scrap' }); this.root.add(T.group); T.show();
    const s = { T, t: 0, life: 2.8, y: this.H + 1 }; this.slips.push(s); audio.play('page_turn', { vol: 0.2, minGap: 120 });
    while (this.slips.filter((x) => x.life > 0).length > 3) { const o = this.slips.find((x) => x.life > 0); o.life = 0; }
    return s;
  }
  banner(title, sub = '', kind = '', hold = 0.9) { this.attach(window.__game?.engine); this.pennant.y0 = this.H + 0.25; return this.pennant.show(title, plain(sub), kind, hold); }
  // battle start: an illuminated storybook leaf slides onto the table ("Chapter IV / In Which ...")
  chapter(num, title, note = '') { this.attach(window.__game?.engine); return this.chapterCard.show(roman(num), title, note); }
  skipChapter() { this.chapterCard?.away(); }
  bubble(text, kind = '', speaker = null) {
    this.attach(window.__game?.engine); const p = new Paper({ font: 'handS', maxW: 7.5, tail: kind === 'foe' ? 'right' : true, pin: false, kind: 'scrap', tone: kind === 'foe' ? 3 : 4, title: 'head' }); p.set(speaker ? [[[`Quoth ${speaker}`, '#8a1a1c']], [[String(text), '#2a160c']]] : [String(text)], { title: !!speaker });
    p.group.visible = true; p.st.set(0.2); p.st.target = 1; p.rz.kick((Math.random() - 0.5) * 20); this.root.add(p.group);
    const b = { paper: p, kind, at: (x, y) => { const off = kind === 'foe' ? -(p.w / 2 - 22 / 24 - 0.25) : p.w / 2 - 14 / 24 - 0.25; const k = 33 / 40; p.baseScale = k; p.group.position.set((x + off) * k, (y + p.h - 0.22) * k, 7); }, fall: null, remove: () => { this.root.remove(p.group); p.dispose(); this.speech.delete(b); }, drop: () => { if (!b.fall) b.fall = { vy: 1.5, vx: (Math.random() - 0.5) * 2, t: 0 }; } };
    this.speech.add(b); return b;
  }
  update(dt) {
    if (!this.root) return; const ptr = this.pointer(6);
    this.pennant.update(dt); this.chapterCard.update(dt);
    let i = 0;
    for (const s of this.slips) {
      s.t += dt; s.life -= dt; if (s.life > 0) { const ty = this.H - 3.4 - i * 1.1; i++; s.y += (ty - s.y) * Math.min(1, dt * 9); s.T.place(0, s.y, 9); } else s.T.hide(); s.T.update(dt);
    }
    this.slips = this.slips.filter((s) => { if (s.life < -0.6) { s.T.dispose(); return false; } return true; });
    for (const b of this.speech) {
      const p = b.paper; p.update(dt, null);
      if (b.fall) { b.fall.t += dt; b.fall.vy -= 9 * dt; p.group.position.y += b.fall.vy * dt; p.group.position.x += b.fall.vx * dt; p.group.rotation.z += b.fall.vx * dt * 0.4; p.st.target = 0; if (b.fall.t > 0.45) b.remove(); }
    }
    for (const t of this.tips) t.paper.update(dt, ptr);
  }
}
export const hud = new Hud();

// pinned parchment note tooltip (same API as before: show(lines, x, y, z) / hide() / update())
export class HudTip {
  constructor(opts = {}) { this.opts = opts; this.t = null; }
  get tip() { if (!this.t) { hud.attach(window.__game?.engine); this.t = new NoteTip(hud.engine, this.opts); hud.root.add(this.t.group); hud.tips.add(this.t); } return this.t; }
  get group() { return this.tip.group; }
  show(lines, x, y, z = 8, opts = {}) { this.on = true; this.tip.show(lines, x, y, Math.max(z, 8), opts); }
  hide() { if (this.t) this.t.hide(); this.on = false; }
  update() {}
  dispose() { if (!this.t) return; this.t.hide(); hud.tips.delete(this.t); hud.root.remove(this.t.group); this.t.paper.dispose(); this.t = null; }
}

// ---------------------------------------------------------------- the instrument cluster
// (UI remake 3) one frame language: every reading is lettered BIG in gilded Alagard on a small walnut cartouche with a
// thin gilt bead and an ink line (giltFrame). Top left, Isaac's own things in two neat rows: the sand-glass with his Health
// beside it, the coin jar and the bag under it (no shelf, no box). Top right: the turn. Bottom right: the golden apple.
const CART = (w, h, seed) => new Tag({ w, h, kind: 'walnut', depth: 0.16, seed });
// a soft pool of shade falling from a top corner (sx -1 left, 1 right), behind the furniture: no edge, no box, just the
// painting darkened a little so the cluster sits together and its lettering stays readable over a bright scene
const SHADE_FS = `uniform float uSx; varying vec2 vUv; void main(){ vec2 q = vec2(uSx < 0.0 ? vUv.x : 1.0 - vUv.x, 1.0 - vUv.y); float d = length(q * vec2(0.85, 1.0));
  float a = (1.0 - smoothstep(0.05, 1.05, d)) * 0.62; gl_FragColor = vec4(0.04, 0.025, 0.03, a); }`;
function cornerShade(sx) { const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SHADE_FS, uniforms: { uSx: { value: sx } }, transparent: true, depthWrite: false, toneMapped: false });
  const g = new THREE.PlaneGeometry(11, 7.5); g.translate(-sx * 5.5, -3.75, 0); const o = new THREE.Mesh(g, m); o.renderOrder = -5; o.raycast = () => {}; o.userData.noInk = true; return o; }
export class BattleHUD {
  constructor({ area = 'The Mythical Wilderness', floor = 1, kind = 'battle', foes = [], onEnd, onWell, mode = 'battle', sub = null, plain: isPlain = false }) {
    const E = window.__game?.engine; hud.attach(E); this.engine = hud.engine; this.mode = mode; this.onEnd = onEnd; this.onWell = onWell;
    this.root = new THREE.Group(); this.root.name = 'battle-hud'; this.engine.ui.scene.add(this.root);
    this.area = area; this.floor = floor; this.kind = kind; this.sub = sub ? plain(sub) : null; this.turn = 1; this.objective = foes.length ? `Defeat ${foes.join(' & ')}` : '';
    this.gauge = new Hourglass(); this.gauge.lab.group.parent?.remove(this.gauge.lab.group); // the sand-glass (its count moves to the cartouche beside it)
    this.pouch = new CoinJar(); this.pouch.tag.parent?.remove(this.pouch.tag); // the coin jar (its count: the small cartouche beside it)
    this.hpT = CART(3.5, 1.12, 5); this.goldT = CART(1.9, 0.82, 8); this.turnT = CART(3.9, 1.36, 9);
    this.root.add(this.gauge.group, this.pouch.group, this.hpT.group, this.goldT.group, this.turnT.group);
    for (const T of [this.hpT, this.goldT, this.turnT]) T._in = true;
    hudModel('bz_hp', (m) => this.hpT.pivot.add(m)); hudModel('bz_gold', (m) => this.goldT.pivot.add(m)); // carved walnut bezels with brass rosettes // (furniture: no swing-in)
    const self = this; this.note = { get group() { return self.turnT.group; }, get w() { return self.turnT.w * self.kt; }, get h() { return self.turnT.h * self.kt; } }; // (the boss's rule plaque hangs under it)
    this.pack = new Backpack(); this.root.add(this.pack.group); this.pack.setCount(window.__game?.run?.items?.length || 0); // the bag: click for the run's spoils
    this.tip = new PlateTip({ maxW: 10 });
    this.shadeL = cornerShade(-1); this.shadeR = cornerShade(1); this.root.add(this.shadeL, this.shadeR); // a soft pool of shade under each corner cluster: one composed piece, readable over any scene
    this.corners = (mode === 'map' ? [[-1, 1, 8.6, 4.4], [1, 1, 4.8, 2.6]] : [[-1, 1, 8.6, 7.9], [1, 1, 4.8, 2.6], [-1, -1, 3.2, 4.6], [1, -1, 3.2, 4.6]]).map(([sx, sy, ax, ay]) => { const C = new FrameCorner(sx, sy, ax, ay); this.root.add(C.group); return C; }); // the gilt frame's corners
    if (mode !== 'map') {
      this.bell = isPlain ? new Bell() : new TimeApple(); this.root.add(this.bell.group); // End Turn: the golden apple that lets time go (plain, the prologue: a wooden bell stand, 'Throw!')
      this.laws = []; this.lawTip = this.tip;
    }
    this.handler = window.__game.input.push({ move: () => this.move(), click: () => this.click() });
    this.plates = new Set(); this.v = {}; this.writeNote(); this.layout(); this.engine.add(this);
  }
  get k() { return Math.max(0.42, Math.min(1, this.engine.uiW / 17)); }
  get kt() { return this.k * readK(1.5); } // (phones: the corner furniture larger so its lettering stays legible)
  layout() {
    const W = this.engine.uiW, H = this.engine.uiH, k = this.k, kt = this.kt; this._W = W; const at = (o, x, y, z, s) => { uiPos(o, x, y, z); o.scale.setScalar(s * (40 - z) / 40); };
    for (const C of this.corners) at(C.group, C.sx * (W - 0.1 * k), C.sy * (H - 0.1 * k), 0.6, C.sy > 0 ? kt : k);
    // two neat rows beside the sand-glass on one left edge: Health on top, the jar, the gold and the bag under it
    at(this.gauge.group, -W + 1.55 * kt, H - 2.12 * kt, 1, 0.7 * kt);
    at(this.hpT.group, -W + 4.95 * kt, H - 1.4 * kt, 1.2, kt);
    at(this.pouch.group, -W + 3.62 * kt, H - 3.12 * kt, 1.1, 0.62 * kt);
    at(this.goldT.group, -W + 5.2 * kt, H - 3.02 * kt, 1.2, kt);
    at(this.pack.group, -W + 6.75 * kt, H - 3.0 * kt, 1.3, 0.56 * kt);
    at(this.shadeL, -W, H, 0.2, kt * (this.mode === 'map' ? 0.85 : 1)); at(this.shadeR, W, H, 0.2, kt * 0.7);
    at(this.turnT.group, W - 0.4 * k - (this.turnT.w * kt) / 2, H - 0.4 * k - (this.turnT.h * kt) / 2, 1.2, kt);
    if (this.mode === 'map') return;
    at(this.bell.group, W - 2.75 * k, -H + 3.0 * k, 1.2, 0.85 * k); this.layoutForecast?.();
  }
  layoutLaws() {}
  onResize() { this.layout(); }
  writeNote() {
    const elite = this.kind === 'elite' || this.kind === 'guardian'; const T = this.turnT;
    if (this.sub) { const [a, ...b] = this.sub.split(' · '); T.paint((S) => giltFrame(S, { deep: 1 }), (t) => { t.letter(a.toUpperCase(), 0, b.length ? 0.17 : 0, 0.36, { style: 'gilded', color: '#ffe6a0', maxW: t.w - 0.5 }); if (b.length) t.letter(b.join(' · ').toUpperCase(), 0, -0.3, 0.17, { style: 'gilded', color: '#d8c08a', maxW: t.w - 0.5 }); }); }
    else T.paint((S) => giltFrame(S, { deep: 1 }), (t) => { t.letter(`TURN ${roman(this.turn)}`, 0, 0.16, 0.44, { style: 'gilded', color: '#ffe6a0', maxW: t.w - 0.5 }); t.letter(`FLOOR ${roman(this.floor)}${elite ? (this.kind === 'guardian' ? ' · GUARDIAN' : ' · ELITE') : ''}`, 0, -0.37, 0.22, { style: 'gilded', color: elite ? '#ffb8a0' : '#d8c08a', maxW: t.w - 0.5 }); });
    T.hit(0.6); if (this._W != null) this.layout();
  }
  _set(k, v, fn) { if (this.v[k] !== v) { this.v[k] = v; fn(v); } }
  setVitals(hp, max, block, gold) {
    block = this.mode === 'map' ? 0 : block; this.gauge.set(hp, max, 0); this.pouch.set(gold); this.v.blk = block; // (Block is lettered on the Health cartouche, big: the glass's little shield was unreadable)
    this._set('hp', `${hp}/${max}/${block}`, () => { const low = hp <= max * 0.3; const was = this._hp, wasB = this._blk || 0; this._hp = hp; this._blk = block; const A = this.hpT.aw;
      this.hpT.paint((S) => { giltFrame(S, { deep: 1 }); if (block > 0) shieldBadge(S, A - 18, 2); }, (t) => { t.letter(`${Math.max(0, hp)}/${max}`, block > 0 ? -0.45 : 0, -0.02, 0.5, { style: 'gilded', color: low ? '#ff9a84' : '#fff0c8', maxW: t.w - (block > 0 ? 1.5 : 0.45) }); if (block > 0) t.letter(String(block), (A - 11.5) / 16 - t.w / 2, 0.02, 0.36, { style: 'gilded', color: '#eef4ff' }); });
      if (was != null) this.hpT.hit(hp < was ? Math.min(1.5, 0.5 + (was - hp) / 10) : block > wasB ? 0.9 : 0.4); if (block > wasB && was != null) audio.play('metal_clang', { vol: 0.18, rate: 1.5, minGap: 120 }); this.hpLow = low; });
    this._set('gold', gold, () => { const was = this._gold; this._gold = gold; this.goldT.paint((S) => giltFrame(S, { dots: false, deep: 1 }), (t) => t.letter(String(gold), 0, -0.02, 0.4, { style: 'gilded', color: '#ffd970', maxW: t.w - 0.35 })); if (was != null) this.goldT.hit(0.5); });
  }
  setObjective(text) { this._set('obj', text, () => { this.objective = plain(text); }); }
  setTurn(n) { this._set('turn', n, () => { this.turn = n; this.writeNote(); for (const C of this.corners) C.glint(1); }); }
  setRedraws() {} // (Second Thoughts were removed)
  setEnd(on, label) { if (!this.bell) return; this._set('end', on + (label || ''), () => { this.bell.setEnabled(on); this.bell.setLabel(label && /Throw|Wait/.test(label) ? label : on ? 'End Turn' : 'Time flows', on ? 'SPACE' : ''); }); }
  ringEnd() { this.bell?.ring(); }
  /** THE HYPOTHESIS over the golden apple: what ringing it will do, one gilded line on a small cartouche */
  setForecast(fc) {
    if (!this.bell) return; if (!fc) { this.fcT?.leave(); this._fcK = ''; return; }
    const you = fc.you, lose = Math.max(0, you.hp0 - you.hp), dealt = fc.dealt || 0;
    const runs = fc.won ? [['VICTORY', '#ffd36a'], [lose ? `  -${lose} HP` : '', '#ff9a84']] : fc.lost ? [['YOU FALL', '#ff7a66'], ['  block or kill first', '#ffc8b6']]
      : [[lose ? `-${lose} HP` : 'NO HARM', lose ? '#ff9a84' : '#bfe8a6'], ['   ', '#fff'], [`${dealt}`, '#ffd970'], [' DEALT', '#f0dcb0']];
    const k = JSON.stringify(runs); if (k === this._fcK) return; this._fcK = k; this.fcT = this.readout(this.fcT, runs, 'IF TIME FLOWS'); this.layoutForecast();
  }
  /** a gilded one-line readout cartouche (made / re-lettered): a small caption on top, the line big */
  readout(T, runs, cap) {
    const w = Math.max(3.8, runs.reduce((a, [s]) => a + letterW(s, 0.36), 0) + 0.9); if (!T) { T = CART(w, 1.12, 13); this.root.add(T.group); } else T.resize(w, 1.12);
    T.paint((S) => giltFrame(S, { dots: false, deep: 1 }), (t) => { t.letter(cap, 0, 0.28, 0.17, { style: 'gilded', color: '#d2bc8a' }); letterRuns(t, runs, 0, -0.14, 0.36, { style: 'gilded' }); });
    if (!T.on) T.enter(0.02); else T.hit(0.5); return T;
  }
  /** THE RESULT, after time flowed: the same cartouche, checked */
  showResult(rows) { if (!this.bell) return; const runs = (rows[1] || rows[0] || []).map(([s, c]) => [String(s).toUpperCase(), c]); this.resT = this.readout(this.resT, runs, 'RESULT'); this.resLife = 2.8; this.layoutForecast(); }
  layoutForecast() { if (!this.bell) return; const W = this.engine.uiW, H = this.engine.uiH, k = this.k; for (const T of [this.fcT, this.resT]) { if (!T) continue; const hw = (T.w * k) / 2; uiPos(T.group, Math.min(W - 2.75 * k, W - hw - 0.25), -H + 5.25 * k, 1.3); T.group.scale.setScalar(k * (40 - 1.3) / 40); } }
  edgeX(T, W, k) { const hw = ((T.w || 0) * k) / 2; return Math.min(W - 2.75 * k, W - hw - 0.25); }
  // hit tests: the current pointer ray
  ray(objs) { const r = new THREE.Raycaster(); r.setFromCamera(hud.input.ndc, this.engine.ui.camera); return r.intersectObjects(objs, true)[0]; }
  wellHit() { return false; } wellUI() { return [0, 0]; } setWellHot() {}
  /** UI-plane position of an instrument (for coins / sand flying to it): 'hp' | 'gold' */
  instrumentUI(which) { (which === 'gold' ? this.pouch : this.gauge).group.getWorldPosition(_v); return [_v.x, _v.y]; }
  addLaw() {} // (UI remake) the artifacts live in the backpack now; ping(id) when one triggers
  ping(id) { this.pack?.ping(id); }
  openSpoils() { const r = window.__game?.run; if (!r || this._spoils) return; this.pack.squash(1); this.pack.open.kick(9); audio.play('pouch_jingle', { vol: 0.5 }); this._spoils = new SpoilsView(window.__game, { items: r.items, gold: r.gold, onClose: () => { this._spoils = null; } }).open(); }
  plate(name) { const p = new EnemyBoard(name); this.root.add(p.group); this.plates.add(p); return p; }
  move() {
    const inst = [this.gauge.hit, this.hpT.mesh, this.pouch.hit, this.goldT.mesh, this.pack.hit, this.turnT.mesh]; const hit = this.ray([...(this.bell?.hit || []), ...(this.bell?.labelHit ? [this.bell.labelHit] : []), ...inst]); const o = hit?.object;
    const g = o === this.gauge.hit || o === this.hpT.mesh, j = o === this.pouch.hit || o === this.goldT.mesh, b = o === this.pack.hit, tn = o === this.turnT.mesh;
    if ((g && !this.gauge.hover) || (j && !this.pouch.hover) || (tn && !this.turnT.hover)) audio.play(j ? 'coin_single' : g ? 'glass_clink' : 'ui_hover', { vol: 0.25, minGap: 80 });
    this.gauge.hover = g; this.hpT.hover = g; this.pouch.hover = j; this.goldT.hover = j; this.pack.hover = b; this.turnT.hover = tn;
    const which = g ? 'hp' : j ? 'gold' : b ? 'bag' : tn ? 'turn' : null;
    if (which !== this._tipOn) { this._tipOn = which; const P = (T, dx, dy) => { T.group.getWorldPosition(_v); return [_v.x + dx, _v.y + dy]; };
      if (which === 'hp') { const [x, y] = P(this.hpT, 1.2, -2.2); const blk = this.v.blk || 0; this.tip.show([[[`Health ${this._hp ?? ''}`, '#5e120e']], [['When the sand runs out, Isaac falls.', '#2a160c']], ...(blk ? [[[`Block ${blk}: soaks blows until your next turn`, '#1e3a6a']]] : [])], x, y, 9); }
      else if (which === 'gold') { const [x, y] = P(this.goldT, 1.2, -1.8); this.tip.show([[[`${this._gold ?? 0} gold`, '#6a4a08']], [['Spend it at the merchant. Click to shake.', '#2a160c']]], x, y, 9); }
      else if (which === 'bag') { const [x, y] = P(this.pack, 1.4, -1.8); this.tip.show([[['Your bag', '#3a2410']], [[`${window.__game?.run?.items?.length || 0} curios. Click to look inside.`, '#2a160c']]], x, y, 9); }
      else if (which === 'turn' && !this.sub) { const [x, y] = P(this.turnT, -1.5, -2.0); this.tip.show([[[`Turn ${this.turn}`, '#3a2410']], [['Time is stopped: plan, then ring the golden apple.', '#2a160c']]], x, y, 9); }
      else this.tip.hide(); }
    if (!this.bell) return;
    const bell = !!o?.userData.bell || this.bell.hit.includes(o);
    if (bell !== this.bell.hover && bell && this.bell.enabled) audio.play('ui_hover', { vol: 0.4 }); this.bell.hover = bell && this.bell.enabled;
  }
  click() {
    if (hud.chapterCard?._done) { hud.skipChapter(); return true; }
    const hit = this.ray([...(this.bell?.hit || []), this.gauge.hit, this.hpT.mesh, this.pouch.hit, this.goldT.mesh, this.pack.hit, this.turnT.mesh]); if (!hit) return; const o = hit.object;
    if (o === this.pack.hit) { this.openSpoils(); return true; }
    if (o === this.gauge.hit || o === this.hpT.mesh) { this.gauge.flip(); this.hpT.hit(0.8); return true; }
    if (o === this.pouch.hit || o === this.goldT.mesh) { this.pouch.shakeIt(); this.goldT.hit(0.9); return true; }
    if (o === this.turnT.mesh) { this.turnT.hit(1); audio.play('wood_knock', { vol: 0.35 }); return true; }
    if (this.bell?.hit.includes(o)) { if (this.bell.enabled) this.onEnd?.(); else { this.bell.rz.kick(4); audio.play('ui_error'); } return true; }
  }
  update(dt) {
    const p = hud.pointer(2); this.t = (this.t || 0) + dt;
    this.gauge.update(dt, p); this.pouch.update(dt, p); this.pack.setCount(window.__game?.run?.items?.length || 0); this.pack.update(dt, p);
    for (const T of [this.hpT, this.goldT, this.turnT]) T.update(dt); for (const C of this.corners) C.update(dt);
    if (this.hpLow) this.hpT.faceM.emissiveIntensity += Math.max(0, Math.sin(this.t * 5)) * 0.14; // low: the plate throbs
    if (this.mode !== 'map') { this.bell.update(dt, p); this.fcT?.update(dt); if (this.resT) { this.resLife -= dt; if (this.resLife <= 0 && this.resT.on) this.resT.leave(); this.resT.update(dt); } }
  }
  dispose() {
    this.engine.remove(this); this._spoils?.dispose(); this.pack.dispose(); this.tip.dispose(); for (const T of [this.hpT, this.goldT, this.turnT, this.fcT, this.resT]) T?.dispose(); for (const C of this.corners) C.dispose(); this.engine.ui.scene.remove(this.root); if (this.handler) window.__game.input.remove(this.handler); disposeTree(this.root);
    for (const p of this.plates) p.dispose(); this.plates.clear();
  }
}

// chapter titles in the manner of an old chronicle
const WHO = { frog_wizard: 'Archimage Croakley', bookworm_queen: 'the Bookworm Queen', sphinx: 'the Sphinx', eagle: 'the Eagle of Zeus', satyr: 'a Drunken Satyr', kobalos: 'a Thieving Kobalos', medusa: 'the Gorgon Medusa', minotaur: 'the Minotaur', minotaur_king: 'the Minotaur King', hydra: 'the Hydra', hydra_elder: 'the Elder Hydra' };
// (story agent) the Grandmaster's pieces: proper names and their chess deeds
Object.assign(WHO, { black_pawn: 'the Black Phalanx', black_knight: 'Hippolochos the Black Knight', oracle_bishop: 'the Hierophant of Delphi', rook_titan: 'Pyrgos the Walking Bastion', black_queen: 'Ophira the Black Queen', pessokrator: 'the Grandmaster' });
const CHESS_DOES = { black_pawn: 'Advances Two Squares', black_knight: 'Never Rides Straight', oracle_bishop: 'Walks the Long Diagonal', rook_titan: 'Castles', black_queen: 'Moves However She Pleases', pessokrator: 'Calls Check' };
const DOES = { ...CHESS_DOES, frog_wizard: 'Sets the Final Examination', bookworm_queen: 'Devours the Principia', sphinx: 'Grades with Teeth', eagle: 'Comes for the Liver', satyr: 'Objects to Physics', kobalos: 'Pockets the Laws of Motion', medusa: 'Takes a Hard Look at Science', minotaur: 'Charges Headlong at Reason', minotaur_king: 'Will Not Be Reasoned With', hydra: 'Grows More Heads Than Arguments', hydra_elder: 'Has Heard All Your Theories Before' };
export function chapterTitle(foes) {
  const ids = [...new Set(foes.filter((e) => !e.def?.minion).map((e) => e.id))]; const name = (id, d) => WHO[id] || ('the ' + (d || id));
  const names = ids.slice(0, 2).map((id) => name(id, foes.find((e) => e.id === id)?.def?.name)); const lead = ids[0];
  if (ids.length === 1) return `In Which ${names[0]} ${DOES[lead] || 'Objects to Physics'}`;
  return `In Which ${names.join(' and ')}${ids.length > 2 ? ' and Company' : ''} Conspire Against Physics`;
}
