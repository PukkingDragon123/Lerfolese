// CARD INSPECT: click a card (long-press on touch) and the card is LIFTED toward you with its weight (springs: a
// grimoire leaf rises slower and overshoots more than a paper sheet), turning over as it comes up, then held: a breathing
// sway, tilting toward the pointer so its gilt glints pixel by pixel. Its picture runs at full frame rate with the live
// Isaac rig, still drawn as pixel art on the card's own grid. The keywords drop in beside it on torn, pinned parchment
// scraps. Click, Esc or Back closes it (the same springs run home). Sounds: card_whoosh, whoosh_soft, page_turn (shipped).
import * as THREE from 'three';
import { Card3D, CARD_H, kindOf } from './cards3d.js';
import { BigPicture, warmCardPictures } from '../gfx/cardscene.js';
import { cardRules, PIC_WIN } from '../gfx/cardart.js';
import { BASICS, POWERS, KEYWORDS, cardRarity } from '../game/data/cards.js';
import { computeMove, flatten, describeAttack } from '../game/combos.js';
import { audio } from '../core/audio.js';
import { uiRig, wrapText } from './craft.js';
import { FloatText } from './floatlabel.js';
import { lift, pushBack } from './worldkit.js';
import { Spring3 } from '../core/tween.js';

const Z = 16, K = (40 - Z) / 40; // the overlay floats at depth Z; its children are laid out in screen-plane units
const ease = { out: (x) => 1 - Math.pow(1 - x, 3) };
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (t, a, b) => cl((t - a) / (b - a));

export class CardInspect {
  /** game: the Game; opts.onClose() */
  constructor(game, opts = {}) { this.game = game; this.E = game.engine; this.opts = opts; this.open = false; }
  /** card: the card; move: its Move (merged); from: { group } the Card3D it rises from (hidden meanwhile); live: StS live numbers */
  show(card, { move = null, from = null, live = null, freeze = null } = {}) {
    if (this.open) return; this.open = true; this.closing = false; this.t = 0; this.ct = 0; this.freeze = freeze; this.card = card; this.move = move || (card.type === 'move' ? computeMove(flatten([card])) : null); this.src = from; this.live = live;
    const E = this.E; uiRig(E); warmCardPictures(); const W = E.uiW, H = E.uiH; this.W = W; this.H = H;
    const root = (this.root = new THREE.Group()); root.position.set(E.uiOX || 0, E.uiOY || 0, Z); root.scale.setScalar(K); E.ui.scene.add(root);
    this.dim = new THREE.Mesh(new THREE.PlaneGeometry(W * 3, H * 3), new THREE.MeshBasicMaterial({ color: 0x0a0608, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); this.dim.position.z = -2; this.dim.renderOrder = 50; root.add(this.dim); // the room darkens
    const v = (this.view = new Card3D(card, { live: true })); if (this.move && card.type === 'move') v.setFace(card, this.move); else if (live) v.refresh(null, live); v.hot = true; root.add(v.group); v.group.traverse((o) => { o.renderOrder = 55; });
    this.form = v.form; const heavy = this.form === 'grimoire' ? 6.5 : this.form === 'book' ? 7.5 : 10; v.pos = new Spring3(0, 0, 0, heavy, 0.5);
    // the picture at full frame rate with the live rig; the shader still draws it on the card's pixel grid (4 texels a cell)
    try { const lo = this.E.quality === 'low'; this.big = new BigPicture(card, this.move, PIC_WIN.w * (lo ? 2 : 4), PIC_WIN.h * (lo ? 2 : 4)); v.picOverride = this.big.rt.texture; } catch (e) { console.warn('inspect scene', e); this.big = null; }
    const fromM = from?.group; if (fromM) { fromM.updateMatrixWorld(true); const p = fromM.getWorldPosition(new THREE.Vector3()); root.updateMatrixWorld(true); root.worldToLocal(p); this.p0 = { x: p.x, y: p.y, z: 0, s: (fromM.scale.x || 1) / K, rz: fromM.rotation.z }; fromM.visible = false; } else this.p0 = { x: 0, y: -H - 4, z: 0, s: 0.8, rz: 0.3 };
    const s = Math.min(3.4, (H * 2 - 1.6) / CARD_H); this.p1 = { x: -W * 0.3, y: 0, z: 3.0, s, rz: -0.03 }; // held up close: the pixel art reads cell by cell
    v.pos.snap(this.p0.x, this.p0.y, this.p0.z); v.sc.set(this.p0.s); v.rz.set(this.p0.rz || 0); v.target = { ...this.p0 }; v.flip.set(1);
    this.words = []; this.buildWords(); audio.play('card_whoosh'); audio.play('whoosh_soft', { vol: 0.5 });
    this.handler = this.game.input.push(this.input()); this.upd = this.E.add({ update: (dt) => this.update(dt) }); this.unback = pushBack(() => this.close(true)); // the browser / Android Back closes it
    return this;
  }
  /** the keywords, each on its own torn parchment scrap, pinned in a column beside the held card; the flavour on a slip */
  buildWords() {
    const W = this.W, H = this.H, card = this.card, isPower = card.type === 'power', isMove = card.type === 'move'; const def = isPower ? POWERS[card.id] : BASICS[card.id];
    let lines = []; if (isPower) lines = (card.up > 0 ? def.upText : def.text) || []; else if (isMove) lines = describeAttack(this.move?.attack || {}).slice(0, 3); else lines = cardRules(def, card.up > 0);
    const text = [...lines].join(' '); const kws = Object.keys(KEYWORDS).filter((k) => new RegExp(`(^|[^A-Za-z])${k.replace(/[{}]/g, '\\$&')}`, 'i').test(text)); const seen = new Set(); const items = [];
    for (const k of kws) { const [name, tip] = KEYWORDS[k]; if (seen.has(name) || items.length >= 3) continue; seen.add(name); items.push([[[name.toUpperCase(), '#560a08']], ...wrapText(tip, 'head', 250).map((l) => [[l, '#1e120a']])]); }
    const flav = isMove ? 'A permanent combination.' : def?.flavor; if (flav) items.push(wrapText(`"${flav}"`, 'body', 240).map((l) => [[l, '#3a2412']]));
    const x = W * 0.32; let y = H - 2.2;
    items.forEach((L, i) => { const kw = i < items.length - (flav ? 1 : 0); const T = new FloatText(L, { font: 'body', fonts: L.map(() => (kw ? 'head' : 'body')), plate: 'scrap', align: 'left', seed: i * 13 + 5 }); this.root.add(T.group); lift(T.group, 70); y -= T.h / 2; T.group.position.set(Math.min(x + (i % 2 ? 0.25 : -0.15), W - T.w / 2 - 0.35), y, 1); y -= T.h / 2 + 0.25; this.words.push({ T, delay: 0.45 + i * 0.12 }); });
    if (this.words.length) { const lo = Math.min(...this.words.map((w) => w.T.group.position.y - w.T.h / 2)); if (lo < -H + 1.6) { const up = -H + 1.6 - lo; for (const w of this.words) w.T.group.position.y = Math.min(H - w.T.h / 2 - 0.2, w.T.group.position.y + up); } for (const w of this.words) w.T.group.position.x = Math.max(-W + w.T.w / 2 + 0.3, Math.min(W - w.T.w / 2 - 0.35, w.T.group.position.x)); }
    const hint = new FloatText([['Esc, click or Back to close', '#3a2412']], { font: 'body', plate: 'scrap', anchor: 'left' }); this.root.add(hint.group); lift(hint.group, 70); hint.group.position.set(-W + 0.6, -H + 0.8, 1); this.words.push({ T: hint, delay: 0.9 });
  }
  input() {
    const S = this;
    return { modal: true, click() { S.close(); return true; }, key(e) { if (['Escape', 'Backspace', 'Space', 'Enter', 'BrowserBack'].includes(e.code)) S.close(); return true; }, move() { return true; }, dragstart() { return true; }, drag() { return true; }, dragend() { return true; }, wheel() { return true; }, longpress() { return true; } };
  }
  close(force = false) { if (!this.open || this.closing) return; if (this.t < 0.25 && !force) return; this.unback?.(); this.unback = null; this.closing = true; this.ct = 0; audio.play('card_whoosh'); audio.play('whoosh_soft', { vol: 0.4 }); for (const w of this.words) w.T.hide(); }
  update(dt) {
    if (!this.open) return; const rdt = Math.min(0.05 * (window.__ff || 1), dt); if (this.freeze != null) this.t = this.freeze; else if (!this.closing) this.t += rdt; else this.ct += rdt;
    const t = this.t, v = this.view; const tm = performance.now() / 1000; const ndc = this.game.input.ndc;
    this.dim.material.opacity = 0.78 * (this.closing ? Math.max(0, 1 - this.ct * 3.5) : ease.out(seg(t, 0, 0.3)));
    if (this.closing) { v.target = { ...this.p0, z: 0 }; v.tilt.x = 0; v.tilt.y = 0; if (this.ct > 0.5) { this.dispose(); return; } }
    else { const sway = seg(t, 0.4, 1.0); v.target = { x: this.p1.x, y: this.p1.y + Math.sin(tm * 0.9) * 0.05 * sway, z: this.p1.z, rz: this.p1.rz + Math.sin(tm * 0.7) * 0.012 * sway, s: this.p1.s }; // held: a slow breathing sway, tilted toward the pointer
      v.tilt.y = 0.12 * sway + ndc.x * 0.14; v.tilt.x = -0.06 * sway - ndc.y * 0.1; }
    if (!this.closing && t > 0.06 && v.flip.target !== 0) { v.flip.target = 0; audio.play('page_turn', { vol: 0.35, rate: 1.2 }); } // it turns face up as it rises
    v.update(rdt, tm); if (this.big && t > 0.2) this.big.update(rdt);
    for (const w of this.words) { if (!this.closing && t > w.delay && !w.T.on) w.T.show(); w.T.update(rdt); }
  }
  dispose() {
    if (!this.open) return; this.open = false; this.unback?.(); this.unback = null; this.game.input.remove(this.handler); this.E.remove(this.upd); if (this.src?.group) this.src.group.visible = true;
    this.view.dispose(); this.big?.dispose(); for (const w of this.words) w.T.dispose();
    this.dim.geometry.dispose(); this.dim.material.dispose(); this.E.ui.scene.remove(this.root); this.root.remove(this.view.group); this.opts.onClose?.();
  }
}

/** open the inspect view on a card (one at a time); returns the CardInspect */
let CURRENT = null;
export function inspectCard(game, card, opts = {}) { if (CURRENT?.open) return CURRENT; CURRENT = new CardInspect(game, { onClose: opts.onClose }); window.__inspect = CURRENT; return CURRENT.show(card, opts); }

// ---------------------------------------------------------------- debug: ?scene=cards (the forms side by side; &inspect=id [&freeze=s] opens one)
export function cardShowcase(game) {
  const E = game.engine; const q = new URLSearchParams(location.search); uiRig(E); warmCardPictures();
  E.world.scene.background = new THREE.Color(0x3a2a24); E.world.scene.fog = null;
  const ids = (q.get('ids') || 'apple,stone,sound,catalyst,golden_apple,first_law').split(','); const cards = ids.map((id, i) => ({ uid: 'show' + i, id, type: POWERS[id] ? 'power' : 'basic', up: 0 }));
  if (q.get('spell') !== '0') cards.push({ uid: 'showS', type: 'move', up: 0, comps: [{ id: 'apple', up: 0 }, { id: 'force', up: 0 }, { id: 'spin', up: 0 }], name: '' });
  const views = cards.map((c, i) => { const mv = c.type === 'move' ? computeMove(c.comps) : null; if (mv) c.name = mv.name; const v = new Card3D(c); if (mv) v.setFace(c, mv); const n = cards.length; const x = (i - (n - 1) / 2) * Math.min(Number(q.get('sp') || 8), (E.uiW * 2 - 3) / n); v.pos.snap(x, 0.2, 0); v.target = { x, y: 0.2, z: 0, rz: 0, s: Math.min(Number(q.get("s") || 2.3), (E.uiW * 2 - 3) / n / 3.4, (E.uiH * 2 - 1) / 4.4) }; v.home = v.target; E.ui.scene.add(v.group); return v; });
  let t = 0; const tilt = q.get('tilt') !== '0';
  E.add({ update(dt) { t += dt; views.forEach((v, i) => { v.tilt.y = tilt ? Number(q.get('ty') ?? 0.42) + Math.sin(t * 0.5 + i) * 0.12 : 0; v.tilt.x = tilt ? -0.18 : 0; v.hot = q.get('hot') === '1' || q.get('hot') === String(i); v.update(dt, t); }); } });
  const ins = q.get('inspect'); if (ins) setTimeout(() => { const i = Math.max(0, cards.findIndex((c) => c.id === ins || (ins === 'spell' && c.type === 'move'))); const c = cards[i]; inspectCard(game, c, { from: views[i], move: c.type === 'move' ? computeMove(c.comps) : null, freeze: q.get('freeze') != null ? Number(q.get('freeze')) : null }); }, Number(q.get('delay') || 1500));
  window.__cards = { views, cards, inspect: (i, o = {}) => inspectCard(game, cards[i], { from: views[i], move: cards[i].type === 'move' ? computeMove(cards[i].comps) : null, ...o }) };
  game.scene = { dispose() {} };
}
export { cardRarity, kindOf };
