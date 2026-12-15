// THE JOURNAL and THE SETTINGS of the tower menu, as PHYSICAL THINGS from Isaac's world (pixel-art skins from
// ui2d/scholar.js, crisp Alagard at device resolution, motion that has weight):
//   Codex (JOURNAL): a gilt-tooled leather book drops onto the view and its cover SWINGS OPEN on the spine (a spring
//     overshoot, a thump), revealing two vellum pages. Cloth INDEX TABS stick out of the top of the pages (Cards, Foes,
//     Laws); the chosen one stands tall. The left page lists what you have met (scrolls smoothly), the right page reads
//     the entry. Closing swings the cover shut and the book drops away.
//   SettingsPanel: a walnut INSTRUMENT CASE; its brass-bound lid swings up off the hinge to show the fittings: SOUND
//     (brass levers: all, music, effects, ambience, voices), PICTURE (quality Auto / High / Medium / Low, motion blur),
//     SPEECH (voices, subtitles) and, in the desktop app (window.desktop), WINDOW (fullscreen).
// Both share the same Back plaque top left (Scholar.back), Esc / Backspace / right-click / browser Back close them, and
// the keyboard walks every control (arrows or WASD, Enter / Space; left / right turn levers and pick options; Tab / Q / E
// turn the journal's tabs).
//   const C = new Codex(game, UI); C.open(); C.close(); C.isOpen; C.key(e)     const S = new SettingsPanel(game, UI) ...
import { BASICS, STARTER_DECK, CARD_POOL, describeCard, KIND_LABEL } from '../game/data/cards.js';
import { ENEMIES } from '../game/data/enemies.js';
import { SPECIALS } from '../game/combos.js';
import { STARTS } from '../game/run.js';
import { renderCardFace } from '../gfx/cardart.js';
import { save } from '../core/save.js';
import { audio } from '../core/audio.js';
import { voiceSettings } from '../story/voice.js';
import { pushBack } from '../ui3d/worldkit.js';
import { icon, folio, cover, lid, tab, slider, Nav } from './scholar.js';

const FOES = ['satyr', 'kobalos', 'medusa', 'minotaur', 'hydra', 'harpy', 'centaur', 'wolf', 'spartoi', 'cyclops', 'chimera', 'talos', 'bookworm_queen', 'frog_wizard'];
const portraits = new Map();
function portrait(game, id) { // a painted portrait of the creature from its own 3D model (cached)
  if (portraits.has(id)) return portraits.get(id);
  const p = (async () => { const [{ getForge }, { createCreature }] = await Promise.all([import('../gfx/forge.js'), import('../models/creatures.js')]); await (await import('../models/beasts/thai.js')).ensureThai([id]); const api = createCreature(id); const pc = getForge(game.engine.renderer).paint(api.root, { w: 120, h: 90, fit: 0.86, yaw: 0.55, levels: 6 }); return pc.scaled(2); })().catch(() => null);
  portraits.set(id, p); return p;
}
const px = (n) => `calc(var(--k) * ${n}px)`;
const url = (c) => `url(${c.toDataURL()})`;

class Modal {
  constructor(game, UI) { this.game = game; this.UI = UI; this.isOpen = false; this.nav = null; this.shutT = 0; }
  /** a centred stage W x H art px; its body drops in on a spring and tips up from the table */
  stage(W, H) {
    const UI = this.UI; const dim = (this.dim = UI.el('div', 'lf-veil', null, UI.root)); dim.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.close(); }); dim.addEventListener('contextmenu', (e) => { e.preventDefault(); this.close(); }); requestAnimationFrame(() => dim.classList.add('lf-on')); // the room darkens round the thing you hold; a click on it puts it away
    const st = UI.el('div', 'lf-stage lf-alg', null, UI.root);
    Object.assign(st.style, { left: `calc(50% - var(--k) * ${W / 2}px)`, top: `calc(50% - var(--k) * ${H / 2 - 8}px)`, width: px(W), height: px(H) });
    const body = UI.el('div', '', null, st); Object.assign(body.style, { position: 'absolute', inset: 0, perspective: 'calc(var(--k) * 1100px)', transition: 'transform .6s cubic-bezier(.2,1.45,.4,1), opacity .22s', transform: 'translateY(calc(var(--k) * 70px)) rotateX(24deg) scale(.82)', opacity: 0 });
    requestAnimationFrame(() => requestAnimationFrame(() => { body.style.transform = ''; body.style.opacity = 1; }));
    st.addEventListener('pointerdown', (e) => e.stopPropagation()); st.addEventListener('contextmenu', (e) => { e.preventDefault(); this.close(); });
    this.st = st; this.body = body; return body;
  }
  skin(par, x, y, w, h, canvas, z = 0, cls = '') { const e = this.UI.el('div', 'lf-skin ' + cls, null, par); Object.assign(e.style, { left: px(x), top: px(y), width: px(w), height: px(h), zIndex: z }); if (canvas) e.style.backgroundImage = url(canvas); return e; }
  opened() { this.isOpen = true; this.backB = this.UI.back(() => this.close()); this.rel = pushBack(() => this.close(true)); this.nav = new Nav(); }
  close(fromHistory = false) {
    if (!this.isOpen) return; this.isOpen = false; if (!fromHistory) this.rel?.(); this.rel = null; this.backB?.hide(); this.backB = null; this.nav?.dispose(); this.nav = null;
    const st = this.st, body = this.body; try { this.shut?.(); } catch (e) { /* */ }
    setTimeout(() => { body.style.transition = 'transform .4s cubic-bezier(.5,0,.8,.4), opacity .3s .1s'; body.style.transform = 'translateY(calc(var(--k) * 90px)) rotateX(-12deg) scale(.9)'; body.style.opacity = 0; st.style.pointerEvents = 'none'; }, this.shutT);
    const dim = this.dim; setTimeout(() => dim?.classList.remove('lf-on'), this.shutT); setTimeout(() => { st.remove(); dim?.remove(); }, this.shutT + 480); this.onClose?.();
  }
  key(e) { const code = e?.code || e?.key || e; if (code === 'Escape' || code === 'Backspace') { this.close(); return true; } return this.nav?.key(code) || false; }
}

// ================================================================ THE JOURNAL: a leather book
const BW = 444, BH = 272, PAD = 7, TABH = 20;
export class Codex extends Modal {
  open(tabK = 'cards') {
    if (this.isOpen) return; const UI = this.UI; this.opened(); audio.play('whoosh_soft', { vol: 0.3 }); audio.play('book_open', { vol: 0.7, delay: 0.3 });
    const SW = BW + PAD * 2, SH = BH + PAD * 2 + TABH; const B = this.stage(SW, SH);
    this.skin(B, 0, TABH, SW, BH + PAD * 2, cover(SW, BH + PAD * 2, { boss: false, seed: 4 }), 0); // the boards behind the pages
    this.tabs = {}; [['cards', 'Cards', 'red'], ['foes', 'Foes', 'teal'], ['laws', 'Laws', 'blue']].forEach(([k, l, c], i) => {
      const t = this.skin(B, PAD + BW / 2 + 16 + i * 62, 0, 58, TABH + 12, tab(58, TABH + 12, c), 1, 'lf-ribbon'); t.textContent = l;
      t.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.tab(k, true); }); t.addEventListener('pointerenter', () => audio.play('paper_rustle', { vol: 0.14 })); this.tabs[k] = t; });
    const pageL = this.skin(B, PAD, TABH + PAD, BW / 2, BH, folio(BW / 2, BH, { frame: 'none', seed: 31 }), 2, 'lf-leaf lf-hid');
    const pageR = this.skin(B, PAD + BW / 2, TABH + PAD, BW / 2, BH, folio(BW / 2, BH, { frame: 'none', seed: 32 }), 2);
    pageL.style.backgroundImage = 'linear-gradient(90deg, rgba(70,36,14,0) 78%, rgba(70,36,14,.4)), ' + pageL.style.backgroundImage; // the gutter's shadow
    pageR.style.backgroundImage = 'linear-gradient(270deg, rgba(70,36,14,0) 80%, rgba(70,36,14,.42)), ' + pageR.style.backgroundImage;
    // the cover swings open on its hinge at the spine
    const hinge = UI.el('div', 'lf-hinge', null, B); Object.assign(hinge.style, { left: px(PAD + BW / 2), top: px(TABH), width: px(BW / 2 + PAD), height: px(BH + PAD * 2), transformOrigin: 'left center', zIndex: 5 });
    const front = UI.el('div', 'lf-face', null, hinge); front.style.backgroundImage = url(cover(BW / 2 + PAD, BH + PAD * 2, { seed: 7 }));
    const tt = UI.el('div', 'lf-title lf-gold', 'Journal', front); Object.assign(tt.style, { position: 'absolute', left: 0, right: 0, top: '66%', textAlign: 'center', fontSize: px(24), lineHeight: px(24) });
    const inside = UI.el('div', 'lf-face lf-in', null, hinge); inside.style.backgroundImage = url(folio(BW / 2 + PAD, BH + PAD * 2, { frame: 'none', seed: 33 })); inside.style.filter = 'brightness(.82) sepia(.3)';
    setTimeout(() => { if (this.isOpen) hinge.style.transform = 'rotateY(-180deg)'; }, 300);
    setTimeout(() => { if (this.isOpen) pageL.classList.remove('lf-hid'); }, 640);
    setTimeout(() => { if (this.isOpen) hinge.style.visibility = 'hidden'; }, 1250);
    this.shut = () => { hinge.style.visibility = ''; hinge.style.transition = 'transform .45s cubic-bezier(.5,0,.75,.5)'; requestAnimationFrame(() => { hinge.style.transform = ''; }); setTimeout(() => pageL.classList.add('lf-hid'), 160); audio.play('book_close', { vol: 0.6, delay: 0.38 }); }; this.shutT = 460;
    // the pages' contents
    this.headL = UI.el('div', 'lf-title', '', pageL); Object.assign(this.headL.style, { position: 'absolute', left: px(14), right: px(12), top: px(10), color: '#5a1410' });
    this.countL = UI.el('div', 'lf-num lf-soft', '', pageL); Object.assign(this.countL.style, { position: 'absolute', right: px(14), top: px(12) });
    this.left = UI.el('div', 'lf-list', null, pageL); Object.assign(this.left.style, { position: 'absolute', left: px(12), right: px(10), top: px(30), bottom: px(10) });
    this.right = UI.el('div', 'lf-list', null, pageR); Object.assign(this.right.style, { position: 'absolute', left: px(16), right: px(12), top: px(12), bottom: px(10) });
    this.tab(tabK);
  }
  tab(k, user = false) {
    if (!this.isOpen || (k === this.cur && user)) return; if (user) audio.play('page_turn', { vol: 0.5 }); this.cur = k;
    for (const [x, t] of Object.entries(this.tabs)) t.classList.toggle('lf-on', x === k); this.left.innerHTML = ''; this.right.innerHTML = ''; this.left.scrollTop = 0;
    this.items = []; ({ cards: () => this.cards(), foes: () => this.foes(), laws: () => this.laws() })[k]();
    this.nav.set(this.items.map((it) => ({ el: it.el, go: () => it.pick(), onFocus: () => it.pick(true), left: it.left, right: it.right, up: it.up, down: it.down })), Math.max(0, this.items.findIndex((it) => it.el.classList.contains('lf-sel'))));
  }
  cycleTab(d) { const ks = ['cards', 'foes', 'laws']; this.tab(ks[(ks.indexOf(this.cur) + d + 3) % 3], true); }
  key(e) { const code = e?.code || e?.key || e; if (code === 'Tab' || code === 'KeyE' || code === 'PageDown') { this.cycleTab(1); return true; } if (code === 'KeyQ' || code === 'PageUp') { this.cycleTab(-1); return true; } if (code === 'KeyJ') { this.close(); return true; } return super.key(e); }
  select(row, fn, quiet = false) { for (const r of this.left.querySelectorAll('.lf-sel')) r.classList.remove('lf-sel'); row?.classList.add('lf-sel'); this.right.innerHTML = ''; this.right.scrollTop = 0; fn(); if (!quiet) audio.play('page_turn', { vol: 0.3, rate: 1.2 }); }
  entry(el, fn, extra = {}) { const it = { el, pick: (q) => this.select(el, fn, q), ...extra }; this.items.push(it); el.addEventListener('pointerdown', () => it.pick()); this.UI.hoverSound(el, 'ui_hover', 0.18); return it; }
  // ---- cards met: the starter deck, every card in a discovered combination, the constellation starts
  cards() {
    const UI = this.UI, j = save.journal; const met = new Set(STARTER_DECK); for (const k of Object.keys(j.combos || {})) for (const id of k.split('+')) met.add(id); for (const S of Object.values(STARTS)) for (const c of S.add || []) met.add(c);
    const all = [...new Set([...STARTER_DECK, ...CARD_POOL.basic, ...CARD_POOL.discover, ...CARD_POOL.rare])].filter((id) => BASICS[id]);
    const ordered = [...all.filter((id) => met.has(id)), ...all.filter((id) => !met.has(id))]; this.headL.textContent = 'Cards'; this.countL.textContent = `${ordered.filter((id) => met.has(id)).length} / ${ordered.length}`;
    const grid = UI.el('div', 'lf-grid', null, this.left); grid.style.padding = px(2); const cw = 62, COLS = 3; let first = null; const n = ordered.length;
    ordered.forEach((id, i) => { const known = met.has(id); const cell = UI.el('div', 'lf-row', null, grid); Object.assign(cell.style, { padding: 0, border: 0, margin: 0, display: 'block' });
      if (known) { let face; try { face = renderCardFace({ id, type: 'basic', up: 0 }); } catch (e) { face = null; } if (face) { const c = document.createElement('canvas'); c.width = face.width; c.height = face.height; c.getContext('2d').drawImage(face, 0, 0); c.className = 'lf-cv lf-smooth'; c.dataset.w = cw; c.dataset.h = cw * 1.4; UI.add(c, cell); } }
      else { const c = icon('lock'); c.dataset.w = cw; c.dataset.h = cw * 1.4; UI.add(c, cell); Object.assign(c.style, { background: 'rgba(60,34,20,.18)', boxSizing: 'border-box', padding: `${UI.px(cw * 0.5)} ${UI.px(cw * 0.32)}`, objectFit: 'contain', opacity: 0.45, border: 'var(--k-px) dashed rgba(90,54,34,.45)' }); }
      const it = this.entry(cell, () => this.cardInfo(id, known), { up: () => (i - COLS >= 0 ? i - COLS : i), down: () => Math.min(n - 1, i + COLS) }); it.right = () => this.nav.focus(i + 1); it.left = () => this.nav.focus(i - 1); if (!first && known) first = it; });
    first?.pick(true);
  }
  cardInfo(id, known) {
    const UI = this.UI, R = this.right, d = BASICS[id]; if (!known) { UI.el('div', 'lf-title', 'Unmet', R); UI.el('div', 'lf-body lf-soft', 'Not yet met in any loop. Discover it in a merge, a reward or on the road.', R).style.marginTop = UI.px(6); return; }
    const D = describeCard({ id, type: 'basic', up: 0 }); UI.el('div', 'lf-title lf-wrap', d.name, R).style.fontSize = px(20); UI.el('div', 'lf-body lf-red', KIND_LABEL[d.kind] || '', R).style.marginTop = UI.px(3);
    let face = null; try { face = renderCardFace({ id, type: 'basic', up: 0 }); } catch (e) { /* */ }
    if (face) { const c = document.createElement('canvas'); c.width = face.width; c.height = face.height; c.getContext('2d').drawImage(face, 0, 0); c.className = 'lf-cv lf-smooth'; c.dataset.w = 84; c.dataset.h = 118; UI.add(c, R); Object.assign(c.style, { float: 'right', margin: `${UI.px(4)} 0 ${UI.px(4)} ${UI.px(6)}`, transform: 'rotate(2deg)', boxShadow: `${UI.px(2)} ${UI.px(3)} 0 rgba(40,20,8,.35)` }); }
    if (D) for (const [h, t] of D.lines) { if (!t) continue; const b = UI.el('div', 'lf-body', null, R); b.style.marginTop = UI.px(5); UI.el('span', 'lf-goldt', h + '  ', b); UI.el('span', '', t, b); }
    const n = Object.keys(save.journal.combos || {}).filter((k) => k.split('+').includes(id)).length; const f = UI.el('div', 'lf-body lf-soft', `In ${n} known combination${n === 1 ? '' : 's'}.`, R); f.style.marginTop = UI.px(6);
    if (D?.flavor) { const q = UI.el('div', 'lf-body lf-soft', '"' + D.flavor + '"', R); q.style.marginTop = UI.px(6); }
  }
  // ---- foes faced
  foes() {
    const UI = this.UI, j = save.journal; let first = null; const ids = FOES.filter((x) => ENEMIES[x]); this.headL.textContent = 'Foes'; this.countL.textContent = `${ids.filter((x) => j.enemies?.[x]).length} / ${ids.length}`;
    for (const id of ids) { const e = j.enemies?.[id]; const d = ENEMIES[id]; const row = UI.el('div', 'lf-row' + (e ? '' : ' lf-dim'), null, this.left);
      const nm = UI.el('div', 'lf-title', e ? d.name : 'Unknown foe', row); nm.style.flex = '1'; nm.style.fontSize = px(15); if (e) UI.el('div', 'lf-num lf-soft', `${e.killed || 0}`, row);
      const it = this.entry(row, () => this.foeInfo(id, e), { left: () => this.cycleTab(-1), right: () => this.cycleTab(1) }); if (!first && e) first = it; }
    if (first) first.pick(true); else UI.el('div', 'lf-body lf-soft', 'No foe faced yet. The Wilds are waiting.', this.right);
  }
  foeInfo(id, e) {
    const UI = this.UI, R = this.right, d = ENEMIES[id]; if (!e) { UI.el('div', 'lf-title', 'Unknown foe', R); UI.el('div', 'lf-body lf-soft', 'Not yet encountered in any loop.', R).style.marginTop = UI.px(6); return; }
    UI.el('div', 'lf-title lf-wrap', d.name, R).style.fontSize = px(20); UI.el('div', 'lf-body lf-red', d.title || '', R).style.marginTop = UI.px(2);
    const pic = UI.el('div', '', null, R); Object.assign(pic.style, { height: UI.px(96), margin: `${UI.px(5)} 0`, background: 'rgba(90,54,34,.12)', border: 'var(--k-px) solid rgba(90,54,34,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' });
    portrait(this.game, id).then((c) => { if (!c || !pic.isConnected) return; const cv = document.createElement('canvas'); cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); cv.className = 'lf-cv'; cv.dataset.w = 120; cv.dataset.h = 90; UI.add(cv, pic); });
    UI.el('div', 'lf-body', `Seen ${e.seen || 0}    Defeated ${e.killed || 0}`, R);
    const learned = Object.keys(e.learned || {}); const w = UI.el('div', 'lf-body', learned.length ? 'Weaknesses learned:' : (d.weakness ? 'Weakness unknown. Experiment on it.' : ''), R); w.style.marginTop = UI.px(4);
    import('../scenes/journal.js').then(({ LEARN }) => { for (const k of learned.slice(0, 4)) { if (!R.isConnected) return; const l = UI.el('div', 'lf-body lf-soft', '- ' + (LEARN?.[k] || k), R); l.style.marginTop = UI.px(2); } }).catch(() => {});
  }
  // ---- Laws of Nature
  laws() {
    const UI = this.UI, j = save.journal; const found = new Set(Object.values(j.combos || {}).map((e) => e.name)); let first = null; const L = SPECIALS.filter((x) => x.law); this.headL.textContent = 'Laws of Nature'; this.countL.textContent = `${L.filter((s) => found.has(s.name)).length} / ${L.length}`;
    for (const s of L) { const has = found.has(s.name); const row = UI.el('div', 'lf-row' + (has ? '' : ' lf-dim'), null, this.left); row.appendChild(UI.fit(icon(has ? 'star' : 'lock')));
      const nm = UI.el('div', 'lf-title', has ? s.name : 'Unwritten Law', row); nm.style.fontSize = px(15);
      const it = this.entry(row, () => this.lawInfo(s, has), { left: () => this.cycleTab(-1), right: () => this.cycleTab(1) }); if (!first) first = it; }
    first?.pick(true);
  }
  lawInfo(s, has) {
    const UI = this.UI, R = this.right; UI.el('div', 'lf-title lf-wrap', has ? s.name : 'A hidden Law', R).style.fontSize = px(20);
    if (!has) { UI.el('div', 'lf-body lf-soft', `Still unwritten. It needs ${s.key.split('+').length} kinds of card, merged at once.`, R).style.marginTop = UI.px(6); return; }
    const rec = UI.el('div', 'lf-body lf-red', s.key.split('+').map((id) => BASICS[id]?.name || id).join(' + '), R); rec.style.marginTop = UI.px(4);
    if (s.effect) { const e = UI.el('div', 'lf-body', s.effect, R); e.style.marginTop = UI.px(6); }
    const n = UI.el('div', 'lf-body lf-soft', '"' + s.note + '"', R); n.style.marginTop = UI.px(6);
  }
}

// ================================================================ THE SETTINGS: a walnut instrument case
const QUAL = [['auto', 'Auto'], ['high', 'High'], ['medium', 'Med'], ['low', 'Low']]; // Auto: detected per device (phones start Low), then held at a steady frame rate
const CW = 344, CH = 236;
export class SettingsPanel extends Modal {
  open() {
    if (this.isOpen) return; const UI = this.UI, s = this.game.settings, E = this.game.engine; this.opened(); audio.play('metal_clang', { vol: 0.2, rate: 1.6 }); audio.play('wood_creak', { vol: 0.5, delay: 0.25 });
    const B = this.stage(CW, CH); const inner = this.skin(B, 0, 0, CW, CH, folio(CW, CH, { seed: 21 }), 1);
    const hinge = UI.el('div', 'lf-hinge', null, B); Object.assign(hinge.style, { left: 0, top: 0, width: px(CW), height: px(CH), transformOrigin: 'center top', zIndex: 5 });
    const front = UI.el('div', 'lf-face', null, hinge); front.style.backgroundImage = url(lid(CW, CH));
    const tt = UI.el('div', 'lf-title', 'Settings', front); Object.assign(tt.style, { position: 'absolute', left: 0, right: 0, top: '50%', marginTop: px(-8), textAlign: 'center', color: '#1c0e06', textShadow: '0 var(--k-px) 0 rgba(255,244,196,.7)' });
    setTimeout(() => { if (this.isOpen) hinge.style.transform = 'rotateX(115deg)'; }, 260); setTimeout(() => { if (this.isOpen) hinge.style.visibility = 'hidden'; }, 1100);
    this.shut = () => { hinge.style.visibility = ''; hinge.style.transition = 'transform .42s cubic-bezier(.5,0,.75,.5)'; requestAnimationFrame(() => { hinge.style.transform = ''; }); audio.play('wood_knock', { vol: 0.5, delay: 0.36 }); }; this.shutT = 440;
    const colL = UI.el('div', '', null, inner), colR = UI.el('div', '', null, inner);
    Object.assign(colL.style, { position: 'absolute', left: px(18), top: px(16), width: px(148) }); Object.assign(colR.style, { position: 'absolute', left: px(180), top: px(16), width: px(146) });
    const items = [];
    const sect = (t, par) => UI.el('div', 'lf-sect', t, par);
    const lever = (label, get, set, par) => { // a brass lever in an engraved groove: drag it, click along it, or left / right
      const row = UI.el('div', 'lf-ctl', null, par); UI.el('div', 'lf-lab', label, row).style.width = px(60); const W = 62; const wrap = UI.el('div', '', null, row); Object.assign(wrap.style, { position: 'relative', width: px(W), height: px(11), cursor: 'ew-resize', touchAction: 'none' });
      let cv = UI.fit(slider(W, get())); wrap.appendChild(cv); const val = UI.el('div', 'lf-num lf-soft', '', row); Object.assign(val.style, { width: px(16), textAlign: 'right' });
      const draw = () => { const nc = UI.fit(slider(W, get())); wrap.replaceChild(nc, cv); cv = nc; val.textContent = Math.round(get() * 10); }; draw();
      const setV = (v) => { v = Math.round(Math.max(0, Math.min(1, v)) * 20) / 20; if (Math.abs(v - get()) < 1e-3) return; set(v); draw(); audio.play('lever', { vol: 0.22, rate: 0.75 + v * 0.6, minGap: 70 }); };
      let drag = false; const at = (e) => { const r = wrap.getBoundingClientRect(); setV((e.clientX - r.left - r.width * 0.06) / (r.width * 0.88)); };
      wrap.addEventListener('pointerdown', (e) => { e.stopPropagation(); wrap.setPointerCapture?.(e.pointerId); drag = true; at(e); }); wrap.addEventListener('pointermove', (e) => { if (drag) at(e); });
      wrap.addEventListener('pointerup', () => { if (!drag) return; drag = false; save.saveSettings(); audio.play('chime_soft', { vol: 0.25, rate: 0.8 + get() * 0.5 }); });
      items.push({ el: row, left: () => { setV(get() - 0.1); save.saveSettings(); }, right: () => { setV(get() + 0.1); save.saveSettings(); } }); };
    const seg = (label, opts, get, set, par, w = 34) => { // a row of brass push plaques; the chosen one stays pressed in
      const row = UI.el('div', 'lf-ctl', null, par); if (label) UI.el('div', 'lf-lab', label, row).style.width = px(70); const r = UI.el('div', 'lf-seg', null, row);
      const paint = () => bs.forEach((b, i) => b.classList.toggle('lf-on', opts[i][0] === get()));
      const pick = (k) => { if (k === get()) return; set(k); paint(); save.saveSettings(); audio.play('lever', { vol: 0.35 }); };
      const bs = opts.map(([k, l]) => UI.button(l, () => pick(k), { parent: r, w, plain: true, sound: 'ui_click' })); paint();
      const step = (d) => { const i = opts.findIndex((o) => o[0] === get()); pick(opts[(i + d + opts.length) % opts.length][0]); };
      items.push({ el: row, left: () => step(-1), right: () => step(1), go: () => step(1) }); return row; };
    const onoff = (label, get, set, par) => seg(label, [[true, 'On'], [false, 'Off']], get, set, par, 30);
    // SOUND
    sect('Sound', colL); const A = (k) => () => s[k] ?? 0.8; const SA = (k) => (v) => { s[k] = v; audio.vol[k] = v; audio.applyVolumes?.(); };
    lever('All', A('master'), SA('master'), colL); lever('Music', A('music'), SA('music'), colL); lever('Effects', A('sfx'), SA('sfx'), colL); lever('Ambience', A('amb'), SA('amb'), colL); lever('Voices', () => voiceSettings.vol, (v) => voiceSettings.set('vol', v), colL);
    sect('Speech', colL); onoff('Voices', () => !!voiceSettings.voice, (on) => voiceSettings.set('voice', on), colL); onoff('Subtitles', () => !!voiceSettings.subtitles, (on) => voiceSettings.set('subtitles', on), colL);
    // PICTURE
    sect('Picture', colR); UI.el('div', 'lf-lab', 'Quality', colR).style.margin = `${UI.px(1)} 0 ${UI.px(1)} 0`;
    seg(null, QUAL, () => s.quality || 'auto', (k) => { s.quality = k; E.setQuality?.(k); }, colR, 34);
    onoff('Motion blur', () => s.motionBlur !== false, (on) => { s.motionBlur = on; E.motionBlur = on ? 0.8 : 0; }, colR);
    const hint = UI.el('div', 'lf-body lf-soft', 'Auto keeps the frame rate steady on any machine.', colR); hint.style.margin = `${UI.px(3)} 0 0`; hint.style.fontSize = px(11);
    // WINDOW (the desktop app only)
    const D = typeof window !== 'undefined' ? window.desktop : null;
    if (D && typeof D.fullscreen === 'function') { sect('Window', colR); let fs = false; const row = onoff('Fullscreen', () => fs, (on) => { fs = on; try { D.fullscreen(on); } catch (e) { /* */ } }, colR);
      Promise.resolve().then(() => D.isFullscreen?.()).then((v) => { fs = !!v; for (const [i, b] of [...row.querySelectorAll('.lf-btn')].entries()) b.classList.toggle('lf-on', (i === 0) === fs); }).catch(() => {}); }
    this.nav.set(items);
  }
}
