// Spoils: gold flies into the jar, the foes' own curios are laid out, and a CARD PICK: take one of three or skip.
import * as THREE from 'three';
import { FloatText } from '../ui3d/floatlabel.js';
import { cineText } from '../ui3d/cinetext.js';
import { uiPos } from '../ui3d/craft.js';
import { UIScreen, tabletopWorld } from '../ui3d/widgets.js';
import { CloudButton as Button3D, CloudPanel as Panel } from '../ui3d/instruments.js'; // buttons are soft clouds
import { CoinJar as Pouch } from '../ui3d/instruments.js'; // the gold jar (coins drop in as they are counted)
import { CurioDisplay, rarityOf, RARITY } from '../models/items3d.js';
import { ITEMS } from '../game/data/items.js';
import { BASICS, POWERS } from '../game/data/cards.js';
import { mkCard } from '../game/run.js';
import { tweens, Spring } from '../core/tween.js';
import { audio } from '../core/audio.js';

// a curio on display: the detailed 3D model floating over a marble pedestal (rarity aura, astral rune band, glints;
// idle spin and bob, lifts and brightens on hover, spins up when taken). Small tokens (map inventory) float bare.
const RAR_INK = { common: '#8a7a64', uncommon: '#1e6a4a', rare: '#4e2e9e', legendary: '#b8862e' };
export class ItemToken {
  constructor(id, { size = 2.2 } = {}) {
    this.id = id; const g = (this.group = new THREE.Group()); const ped = size >= 2;
    this.disp = new CurioDisplay(id, { size: ped ? size : size * 1.1, pedestal: ped }); const d = this.disp.group; d.position.y = -size * (ped ? 0.58 : 0.42); d.rotation.x = 0.3; g.add(d);
    this.hit = this.disp.hit; this.hit.userData.item = this; this.s = new Spring(1, 16, 0.4); this.spin = 0; this.hover = false;
  }
  update(dt, t) { this.s.target = this.hover ? 1.1 : 1; this.s.update(dt); this.group.scale.setScalar(this.s.value); if (this.spin > 1) { this.disp.pop(); this.spin = 0; } this.disp.update(dt, t, this.hover); }
  tipLines() { const d = ITEMS[this.id] || { name: this.id, text: '', flavor: '' }; const r = rarityOf(this.id); return [[[d.name, '#3a2410']], [[`${RARITY[r].name} curio`, RAR_INK[r]]], ...wrap(d.text, 46).map((l) => [[l, '#2a160c']]), [[d.flavor, '#8a6a44']]]; }
}
export function wrap(t, n) { const w = t.split(' '); const out = []; let c = ''; for (const x of w) { if ((c + ' ' + x).trim().length > n) { out.push(c.trim()); c = x; } else c += ' ' + x; } if (c.trim()) out.push(c.trim()); return out; }

const H_T = (S) => S.H - 1.4;
export class RewardScene extends UIScreen {
  async enter(rewards, enc) {
    const run = this.game.run; this.world = tabletopWorld('study'); await this.world.ready; this.engine.setWorld(this.world.scene, this.world.camera);
    this.engine.setFx({ bloom: [0.6, 0.6, 0.75], tilt: { focus: 0.5, width: 0.22, amount: 2.5 }, grade: { warmth: 0.6, vignette: 0.55 } });
    this.engine.add(this); this.pushInput(); audio.playMusic('event');
    const W = this.W, H = this.H;
    // (UI remake) the title in cast-gold letters, dropped onto the table with a bounce; labels on brass and parchment
    this.title = cineText(enc.kind === 'guardian' ? 'The Piece Is Taken' : rewards.loot ? 'Spoils of Battle' : 'Spoils of Science', { height: 0.95, depth: 1.8, bevel: 0.22, style: 'gold', maxW: W * 1.5 }); this.root.add(this.title); this.titleS = new Spring(H + 4, 9, 0.32); this.titleS.target = H - 1.4; audio.play('metal_clang', { vol: 0.25, delay: 0.35, rate: 0.8 });
    this.pouch = new Pouch(); this.pouch.group.position.set(-W + 2.0, H - 4.4, 2); this.root.add(this.pouch.group); this.shownGold = run.gold - rewards.gold; this.pouch.set(this.shownGold);
    this.goldTag = new FloatText([[`+${rewards.gold} gold`, '#24160c']], { font: 'head', plate: 'brass', anchor: 'left' }); this.goldTag.place(-W + 3.7, H - 3.9, 2); this.root.add(this.goldTag.group); setTimeout(() => this.goldTag.show(), 380);
    tweens.run(1.2, (e) => { this.pouch.set(Math.round(this.shownGold + rewards.gold * e)); }, { delay: 0.4 }); for (let i = 0; i < 8; i++) audio.play('coin_single', { delay: 0.4 + i * 0.12, vol: 0.6, minGap: 0 });
    this.picked = false; this.items = [];
    // what the foes carried: gold and their curios, laid out on the table and pocketed; then a card pick (one of three,
    // or skip with Onward) on the row below. The curios sit a little higher when there are cards to choose.
    const offer = rewards.cards || []; const iy = offer.length ? 1.9 : 0.6;
    this.lbl = new FloatText([[rewards.items.length ? 'The foes carried:' : 'The foes carried only gold.', '#24160c']], { font: 'body', plate: 'scrap' }); this.lbl.place(0, iy + 3, 3.5); this.root.add(this.lbl.group); setTimeout(() => this.lbl.show(), 300);
    const n = rewards.items.length; rewards.items.forEach((id, i) => {
      const t = new ItemToken(id, { size: 2.6 }); t.group.position.set((i - (n - 1) / 2) * 4.2, iy, 3); this.root.add(t.group); this.items.push(t);
      if (!run.items.includes(id)) run.items.push(id); const j = this.game.journal; j.items[id] = (j.items[id] || 0) + 1;
      const nm = new FloatText([[(ITEMS[id]?.name || id).toUpperCase(), '#24160c']], { font: 'body', plate: 'brass' }); nm.place((i - (n - 1) / 2) * 4.2, iy - 2.5, 3.4); this.root.add(nm.group); (this.names ||= []).push(nm); setTimeout(() => nm.show(), 520 + i * 90);
      audio.play('magic_shimmer', { delay: 0.6 + i * 0.3 });
    });
    this.game.saveJournal(); this.itemTaken = true; this.picked = true; this.lootMode = true;
    if (offer.length) this.offerCards(offer, n ? -1.4 : 1.2);
    this.cont = this.addButton(new Button3D('Onward', () => this.leave(), { w: 4, h: 1.3, size: 60 }), 0, -H + 1.6, 2);
    this.enc = enc;
  }
  // the card pick: three cards dealt face up; take one into the deck (the others fly away) or leave them all (Onward)
  offerCards(ids, top) {
    const sp = Math.min(3.7, (2 * this.W - 0.6) / 3); const s = Math.min(1, sp / 3.5); const y = top - 2.3 * s - 0.5;
    this.cardLbl = new FloatText([['Take one card, or none', '#24160c']], { font: 'body', plate: 'scrap' }); this.cardLbl.place(0, top, 3.5); this.root.add(this.cardLbl.group); setTimeout(() => this.cardLbl.show(), 700);
    ids.forEach((id, i) => { const c = mkCard(id); this.addCard(c, (i - (ids.length - 1) / 2) * sp, y, { scale: s, tip: cardTip(c), onClick: (v) => this.takeCard(v) }); });
    audio.play('card_fan', { delay: 0.6 });
  }
  takeCard(v) {
    if (this.cardTaken) return; this.cardTaken = true; this.game.run.deck.push(v.card); audio.play('chime_soft'); this.tip.hide();
    for (const c of this.cards) { c.onClick = null; c.tipLines = null; if (c === v) { c.target = { ...c.target, x: -this.W + 2, y: -this.H - 4, rz: 0.5, s: 0.5 }; c.home = { ...c.home, s: 0.5 }; } else { c.flip.target = 1; c.target = { ...c.target, y: this.H + 8 }; } }
    this.cardLbl?.set([[[`${v.card.type === 'power' ? POWERS[v.card.id]?.name : BASICS[v.card.id]?.name || v.card.id} joins your deck`, '#24160c']]]);
  }
  onClick() {
    if (this.lootMode) return;
    const hit = this.ray(this.items.map((t) => t.hit))[0]?.object.userData.item; if (!hit || this.itemTaken) return;
    this.itemTaken = true; this.game.run.items.push(hit.id); audio.play('magic_shimmer'); audio.play('glass_clink'); hit.spin = 12;
    const j = this.game.journal; j.items[hit.id] = (j.items[hit.id] || 0) + 1; this.game.saveJournal();
    for (const t of this.items) if (t !== hit) tweens.to(t.group.scale, { x: 0.01, y: 0.01, z: 0.01 }, 0.4, { ease: 'inBack' });
    tweens.to(hit.group.position, { x: -this.W + 5, y: this.H - 2 }, 0.8, { ease: 'inOutCubic' }).then(() => tweens.to(hit.group.scale, { x: 0.01, y: 0.01, z: 0.01 }, 0.3));
    this.itemLbl?.set([[[`${ITEMS[hit.id].name}!`, '#7a4a14']]]);
    return true;
  }
  onMove() { const hit = this.ray(this.items.map((t) => t.hit))[0]?.object.userData.item; for (const t of this.items) { const h = t === hit; if (h && !t.hover) { audio.play('chime_soft', { vol: 0.5 }); this.tip.show(t.tipLines(), Math.max(-this.W + 4, t.group.position.x - 5), t.group.position.y + 3, 8); } if (!h && t.hover) this.tip.hide(); t.hover = h; } }
  leave() { if (this.leaving) return; this.leaving = true; if (this.enc?.kind === 'guardian') this.game.areaComplete(); else this.game.afterNode(); }
  update(dt, t) { this.world.update(dt, t); this.updateUI(dt); const pp = this.ptr(3); this.pouch.update(dt, pp); for (const it of this.items) it.update(dt, t); this.titleS.update(dt); uiPos(this.title, 0, this.titleS.value, 3); this.title.rotation.z = (this.titleS.value - H_T(this)) * 0.015; this.goldTag.update(dt); this.lbl.update(dt); for (const n of this.names || []) n.update(dt); }
}

export function cardTip(c) {
  if (c.type === 'power') { const d = POWERS[c.id]; return [[[d.name + ' (Power)', '#3a2410']], [[d.text.join(' '), '#2a160c']], [[d.flavor, '#8a6a44']]]; }
  if (c.type === 'move') return [[[c.name + ' (Move)', '#3a2410']], [['A permanent combination. Add more cards to it in battle.', '#2a160c']]];
  const d = BASICS[c.id]; return [[[d.name + (c.up ? '+' : '') + ' (Basic)', '#3a2410']], ...(c.up && d.upText ? d.upText : d.text).map((l) => [[l, '#2a160c']]), [[d.flavor, '#8a6a44']]];
}
