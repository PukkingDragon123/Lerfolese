// CARD INSPECT (UI remake): click a card (long-press on touch) and the physical thing is LIFTED toward you with its weight
// (heavy springs: a grimoire rises slower and overshoots more), held in two hands (a breathing sway, tilting toward the
// pointer). A paper leaf flips and flutters; a book lands with a thump and its cover swings open on the hinge (a damped
// spring that overshoots and rocks back), the leaves turn after it, and inside: the card's LIVING picture pasted in as a
// frontispiece and the first page inked with its rules in big Alagard. The keywords drop in beside it on torn, pinned
// parchment scraps. Click, Esc or Back closes it (the same springs run home). Sounds: card_whoosh, book_open, page_turn,
// book_close, whoosh_soft (shipped sfx).
import * as THREE from 'three';
import { Card3D, CARD_W, CARD_H, cardFaceMat, buildForm, kindOf } from './cards3d.js';
import { cineText } from './cinetext.js';
import { BigPicture, warmCardPictures } from '../gfx/cardscene.js';
import { cardRules, PIC_WIN } from '../gfx/cardart.js';
import { BASICS, POWERS, KEYWORDS, describeCard, cardRarity, FORM_NAME, KIND_LABEL } from '../game/data/cards.js';
import { computeMove, flatten, describeAttack } from '../game/combos.js';
import { audio } from '../core/audio.js';
import { uiRig, Surf, parchment, wrapText } from './craft.js';
import { FloatText, agedParchment } from './floatlabel.js';
import { Tag, lift } from './worldkit.js';
import { Spring, Spring3 } from '../core/tween.js';
import { pushBack } from './worldkit.js';

const Z = 16, K = (40 - Z) / 40; // the overlay floats at depth Z; its children are laid out in screen-plane units
const ease = { out: (x) => 1 - Math.pow(1 - x, 3), back: (x) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }, io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2) };
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (t, a, b) => cl((t - a) / (b - a));
const INK = '#120a06', IVORY = '#efe3c4', GOLD = '#e0b452', CARMINE = '#c8443a';
const ICON_WORD = { kg: 'kg', v: 'm/s', hit: 'hit', blk: 'Block', heal: 'Heal', draw: 'Draw', disc: 'Discard', zap: 'Zap', burn: 'Burn', launch: '»', thorn: 'Thorns', heat: 'Heat' };
const KEYRX = /^(LAUNCH(ES)?|SELF:|EAT:|MERGE:|ZAP|BURN|HIT|BLOCK|Block|DRAW|Draw|DISCARD|DISCARDED:|THORNS|Thorns|WEAK|VENOM|WET|ALL|CARRY:|SHOVE:|FALLS:|PLACE:|HEAT|Heat|VENT|QUENCH|GRAB:)$/;

// ---------------------------------------------------------------- the book's leaves: aged mid-tone parchment, pixel art, crisp ink
function parchCanvas(W, H, seed = 3) { // pixel-art parchment (craft.js painter at 1 texel per 6 canvas px), scaled up crisp
  const S = new Surf(Math.round(W / 5), Math.round(H / 5)); agedParchment(S, 0, 0, S.w, S.h, { seed, torn: 0, tone: 3, calm: 7 }); /* a clean ground under the ink; the age shows only at the edges */ const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(S.toCanvas(), 0, 0, W, H); return c; }
function pageTex(card, move) { // the folio's first page: its description inked large in Alagard (few words, high contrast)
  const W = 720, H = 1008; const c = parchCanvas(W, H, 5); const g = c.getContext('2d');
  const d = card.type === 'move' ? { title: move?.name || card.name, lines: [['SPELL', (describeAttack(move?.attack || {}) || []).slice(0, 2).join('. ')]], flavor: 'A permanent combination.' } : describeCard(card) || { title: card.id, lines: [], flavor: '' };
  g.textAlign = 'center'; g.fillStyle = '#1a0f08'; g.font = '72px Alagard'; let tw = g.measureText(d.title).width; if (tw > W - 80) g.font = `${Math.floor(72 * (W - 80) / tw)}px Alagard`; g.fillText(d.title, W / 2, 110); g.fillStyle = '#6e1410'; g.fillRect(W / 2 - 150, 132, 300, 5); g.fillRect(W / 2 - 110, 142, 220, 2);
  let y = 230; g.textAlign = 'left'; for (const [lab, text] of d.lines.slice(0, 2)) { if (y > H - 170) break; g.font = '54px Alagard'; g.fillStyle = '#6e1410'; g.fillText(lab, 48, y); y += 66; g.font = '52px Alagard'; g.fillStyle = '#0c0602'; const words = String(text).split(' '); let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > W - 96) { g.fillText(line, 48, y); y += 62; line = w; if (y > H - 160) break; } else line = t; } if (line && y <= H - 160) { g.fillText(line, 48, y); y += 62; } y += 30; }
  if (d.flavor) { g.font = '34px Alagard'; g.fillStyle = '#4a3018'; g.textAlign = 'center'; g.fillText('"' + d.flavor + '"', W / 2, H - 70, W - 80); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let _blankPage = null; function blankPage() { if (_blankPage) return _blankPage; const c = parchCanvas(240, 336, 9); const g = c.getContext('2d'); for (let i = 0; i < 22; i++) { g.fillStyle = 'rgba(30,18,8,0.45)'; g.fillRect(30, 40 + i * 12, 120 + ((i * 37) % 50), 4); } _blankPage = new THREE.CanvasTexture(c); _blankPage.colorSpace = THREE.SRGBColorSpace; return _blankPage; }

export class CardInspect {
  /** game: the Game; opts.onClose() */
  constructor(game, opts = {}) { this.game = game; this.E = game.engine; this.opts = opts; this.open = false; }
  /** card: the card; move: its Move (merged); from: { group } the Card3D it rises from (hidden meanwhile); live: StS live numbers.
   *  The physical card / book is LIFTED toward you with its weight (springs, inertia sway), held in the hand (it tilts with the
   *  pointer), and a book's cover swings open on its hinge (overshoot) onto a frontispiece plate with the living picture and a
   *  first page inked with the rules; torn parchment scraps with the keywords drop in beside it. No panels, no split screen. */
  show(card, { move = null, from = null, live = null, freeze = null } = {}) {
    if (this.open) return; this.open = true; this.closing = false; this.t = 0; this.ct = 0; this.freeze = freeze; this.card = card; this.move = move || (card.type === 'move' ? computeMove(flatten([card])) : null); this.src = from; this.live = live;
    const E = this.E; uiRig(E); warmCardPictures(); const W = E.uiW, H = E.uiH; this.W = W; this.H = H;
    const root = (this.root = new THREE.Group()); root.position.set(E.uiOX || 0, E.uiOY || 0, Z); root.scale.setScalar(K); E.ui.scene.add(root);
    this.dim = new THREE.Mesh(new THREE.PlaneGeometry(W * 3, H * 3), new THREE.MeshBasicMaterial({ color: 0x0a0608, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); this.dim.position.z = -2; this.dim.renderOrder = 50; root.add(this.dim); // the room darkens
    const v = (this.view = new Card3D(card, { live: true })); if (this.move && card.type === 'move') v.setFace(card, this.move); else if (live) v.refresh(null, live); v.hot = true; root.add(v.group); v.group.traverse((o) => { if (o.isMesh) o.renderOrder = 55; });
    this.form = v.form; const X = v.body.extra; this.cover = X.cover || null; this.pages = []; const heavy = this.form === 'grimoire' ? 6.5 : this.form === 'book' ? 7.5 : 10; v.pos = new Spring3(0, 0, 0, heavy, 0.5); // a book is heavy: it rises slower and overshoots
    if (this.cover) { const T = X.T, bt = X.bt; const pg = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W - 0.22, CARD_H - 0.28), new THREE.MeshLambertMaterial({ map: pageTex(card, this.move), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0.0, toneMapped: false })); pg.material.emissiveMap = pg.material.map; pg.material.emissiveIntensity = 0.08;
      pg.position.set(0.04, 0, -T / 2 + (T - (this.form === 'grimoire' ? 0.16 : 0.1)) / 2 + 0.003); v.pivot.add(pg); this.firstPage = pg;
      for (let i = 0; i < 0; i++) { const hinge = new THREE.Group(); hinge.position.set(-CARD_W / 2 + 0.08, 0, pg.position.z + 0.004 + i * 0.003); const m = cardFaceMat(blankPage(), { paper: true, back: blankPage(), age: 0 }); m.uniforms.size.value.set((CARD_W - 0.26) * 2, CARD_H - 0.3); const pl = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W - 0.26, CARD_H - 0.3, 8, 4).translate((CARD_W - 0.26) / 2, 0, 0), m); hinge.add(pl); v.pivot.add(hinge); pl.renderOrder = 55; this.pages.push({ hinge, m, sp: new Spring(0, 6 + i, 0.42) }); }
      // the frontispiece: the card's living picture pasted inside the front cover, under a gilt rule, its name on a parchment label
      const px = this.E.quality === 'low' ? 448 : 704; try { this.big = new BigPicture(card, this.move, px, px); } catch (e) { console.warn('inspect scene', e); this.big = null; }
      const cv = X.cv; const fr = new THREE.Group(); fr.position.set(0, 0.42, -bt - 0.006); fr.rotation.y = Math.PI; cv.add(fr); this.front = fr;
      const gilt = new THREE.Mesh(new THREE.PlaneGeometry(2.66, 2.66), new THREE.MeshLambertMaterial({ color: 0xc8963c, emissive: 0x5a3a10, toneMapped: false })); fr.add(gilt);
      if (this.big) { const pic = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), new THREE.MeshBasicMaterial({ map: this.big.rt.texture, toneMapped: false })); pic.position.z = 0.002; fr.add(pic); }
      const title = (card.type === 'move' ? this.move?.name || card.name : card.type === 'power' ? POWERS[card.id]?.name : BASICS[card.id]?.name) || ''; this.label = new Tag({ w: 2.5, h: 0.62, kind: 'scrap', depth: 0.01, mul: 7 }); this.label.paint(null, (Tg) => Tg.letter(title, 0, 0, 0.26)); this.label.group.position.set(0, -1.72, 0.004); fr.add(this.label.group);
      fr.traverse((o) => { if (o.isMesh) o.renderOrder = 56; }); }
    if (!this.cover) { try { const lo = this.E.quality === 'low'; this.big = new BigPicture(card, this.move, lo ? 400 : 640, lo ? 240 : 384); v.picOverride = this.big.rt.texture; } catch (e) { console.warn('inspect scene', e); this.big = null; } } // a leaf / spell held up: its picture at full resolution, the live rig
    const fromM = from?.group; if (fromM) { fromM.updateMatrixWorld(true); const p = fromM.getWorldPosition(new THREE.Vector3()); root.updateMatrixWorld(true); root.worldToLocal(p); this.p0 = { x: p.x, y: p.y, z: 0, s: (fromM.scale.x || 1) / K, rz: fromM.rotation.z }; fromM.visible = false; } else this.p0 = { x: 0, y: -H - 4, z: 0, s: 0.8, rz: 0.3 };
    const book = !!this.cover; const s = Math.min(2.3, (H * 2 - 2.6) / (CARD_H * 1.12)); this.p1 = { x: book ? -1.3 - 0.05 * CARD_W * s : -W * 0.3, y: -0.15, z: 3.0, s, rz: -0.03 };
    v.pos.snap(this.p0.x, this.p0.y, this.p0.z); v.sc.set(this.p0.s); v.rz.set(this.p0.rz || 0); v.target = { ...this.p0 }; if (this.form === 'paper') v.flip.set(1);
    this.hinge = new Spring(0, 6.5, 0.3); this.words = []; this.buildWords(); audio.play('card_whoosh'); audio.play('whoosh_soft', { vol: 0.5 });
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
    const x = this.cover ? W - 5.2 : W * 0.32; let y = H - 2.2;
    items.forEach((L, i) => { const kw = i < items.length - (flav ? 1 : 0); const T = new FloatText(L, { font: 'body', fonts: L.map(() => (kw ? 'head' : 'body')), plate: 'scrap', align: 'left', seed: i * 13 + 5 }); this.root.add(T.group); lift(T.group, 70); y -= T.h / 2; T.group.position.set(Math.min(x + (i % 2 ? 0.25 : -0.15), W - T.w / 2 - 0.35), y, 1); y -= T.h / 2 + 0.25; this.words.push({ T, delay: 0.45 + i * 0.12 }); });
    if (this.words.length) { const lo = Math.min(...this.words.map((w) => w.T.group.position.y - w.T.h / 2)); if (lo < -H + 1.6) { const up = -H + 1.6 - lo; for (const w of this.words) w.T.group.position.y = Math.min(H - w.T.h / 2 - 0.2, w.T.group.position.y + up); } for (const w of this.words) w.T.group.position.x = Math.max(-W + w.T.w / 2 + 0.3, Math.min(W - w.T.w / 2 - 0.35, w.T.group.position.x)); }
    const hint = new FloatText([['Esc, click or Back to close', '#3a2412']], { font: 'body', plate: 'scrap', anchor: 'left' }); this.root.add(hint.group); lift(hint.group, 70); hint.group.position.set(-W + 0.6, -H + 0.8, 1); this.words.push({ T: hint, delay: 0.9 });
  }
  input() {
    const S = this;
    return { modal: true, click() { S.close(); return true; }, key(e) { if (['Escape', 'Backspace', 'Space', 'Enter', 'BrowserBack'].includes(e.code)) S.close(); return true; }, move() { return true; }, dragstart() { return true; }, drag() { return true; }, dragend() { return true; }, wheel() { return true; }, longpress() { return true; } };
  }
  close(force = false) { if (!this.open || this.closing) return; if (this.t < 0.25 && !force) return; this.unback?.(); this.unback = null; this.closing = true; this.ct = 0; audio.play(this.cover ? 'book_close' : 'card_whoosh'); audio.play('whoosh_soft', { vol: 0.4 }); for (const w of this.words) w.T.hide(); }
  update(dt) {
    if (!this.open) return; const rdt = Math.min(0.05 * (window.__ff || 1), dt); if (this.freeze != null) this.t = this.freeze; else if (!this.closing) this.t += rdt; else this.ct += rdt;
    const t = this.t, v = this.view; const tm = performance.now() / 1000; const ndc = this.game.input.ndc;
    this.dim.material.opacity = 0.78 * (this.closing ? Math.max(0, 1 - this.ct * 3.5) : ease.out(seg(t, 0, 0.3)));
    if (this.closing) { v.target = { ...this.p0, z: 0 }; v.tilt.x = 0; v.tilt.y = 0; this.hinge.target = 0; for (const p of this.pages) p.sp.target = 0; if (this.ct > 0.5) { this.dispose(); return; } }
    else { const sway = seg(t, 0.4, 1.0); v.target = { x: this.p1.x, y: this.p1.y + Math.sin(tm * 0.9) * 0.05 * sway, z: this.p1.z, rz: this.p1.rz + Math.sin(tm * 0.7) * 0.012 * sway, s: this.p1.s }; // held in two hands: a slow breathing sway, tilted toward the pointer
      v.tilt.y = (this.cover ? 0.05 : 0.14) * sway + ndc.x * 0.12; v.tilt.x = -0.06 * sway - ndc.y * 0.09; }
    if (this.form === 'paper') { v.flip.target = !this.closing && t < 0.06 ? 1 : 0; v.front.uniforms?.bend?.value.set(Math.sin(t * 8) * 0.55 * Math.exp(-t * 2.4), 0, (v.curl || 0) * 0.5); } else v.flip.target = 0; // the leaf flutters as it is lifted
    let o = 0;
    if (this.cover) { // the cover swings open on its hinge (a damped spring: it overshoots, rocks back, settles); the leaves follow
      if (!this.closing && t > 0.34 && this.hinge.target === 0) { this.hinge.target = -(Math.PI - 0.24); audio.play('book_open', { vol: 0.7 }); }
      this.hinge.update(rdt); this.cover.rotation.y = Math.max(-(Math.PI - 0.04), Math.min(0.1, this.hinge.value)); o = Math.min(1, Math.max(0, -this.hinge.value / (Math.PI - 0.24)));
      this.pages.forEach((p, i) => { if (!this.closing && t > 0.52 + i * 0.13 && p.sp.target === 0) { p.sp.target = -(Math.PI - 0.32 - i * 0.03); audio.play('page_turn', { vol: 0.55 }); } p.sp.update(rdt); p.hinge.rotation.y = Math.max(-(Math.PI - 0.2), Math.min(0, p.sp.value)); const u = Math.min(1, -p.sp.value / Math.PI); p.m.uniforms.bend.value.set(Math.sin(u * Math.PI) * -0.9 - p.sp.vel * 0.04, 0, 0); });
      if (!this.thump && !this.closing && t > 0.25 && Math.abs(v.pos.y.vel) < 0.6) { this.thump = true; v.sc.kick(-1.6); audio.play('book_close', { vol: 0.25, rate: 1.3 }); } } // it lands in the hands with a thump
    v.update(rdt, tm); if (this.cover) v.group.position.x += CARD_W * 0.55 * o * v.sc.value; // (an open book is re-centred on its spine)
    if (this.big && t > 0.2) this.big.update(rdt);
    for (const w of this.words) { if (!this.closing && t > w.delay && !w.T.on) w.T.show(); w.T.update(rdt); }
  }
  dispose() {
    if (!this.open) return; this.open = false; this.unback?.(); this.unback = null; this.game.input.remove(this.handler); this.E.remove(this.upd); if (this.src?.group) this.src.group.visible = true;
    this.view.dispose(); for (const p of this.pages) p.m.dispose(); this.firstPage?.material.map?.dispose(); this.firstPage?.material.dispose(); this.big?.dispose(); this.label?.dispose(); for (const w of this.words) w.T.dispose();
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
export { cardRarity, kindOf, buildForm };
