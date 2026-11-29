// Spoils: gold flies into the jar and the foes' own curios are laid out (no card rewards: cards come from merging).
import * as THREE from 'three';
import { FloatText } from '../ui3d/floatlabel.js';
import { Backdrop } from '../ui3d/persona.js';
import { uiPos } from '../ui3d/craft.js';
import { UIScreen, tabletopWorld } from '../ui3d/widgets.js';
import { CloudButton as Button3D, CloudPanel as Panel } from '../ui3d/instruments.js'; // buttons are soft clouds
import { CoinJar as Pouch } from '../ui3d/instruments.js'; // the gold jar (coins drop in as they are counted)
import { CurioDisplay, rarityOf, RARITY } from '../models/items3d.js';
import { ITEMS } from '../game/data/items.js';
import { BASICS, POWERS } from '../game/data/cards.js';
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

export class RewardScene extends UIScreen {
  async enter(rewards, enc) {
    const run = this.game.run; this.world = tabletopWorld('study'); await this.world.ready; this.engine.setWorld(this.world.scene, this.world.camera);
    this.engine.setFx({ bloom: [0.6, 0.6, 0.75], tilt: { focus: 0.5, width: 0.22, amount: 2.5 }, grade: { warmth: 0.6, vignette: 0.55 } });
    this.engine.add(this); this.pushInput(); audio.playMusic('event');
    const W = this.W, H = this.H;
    // (UI remake) Persona layout: slanted gold / blood bands sweep across the table, the title slams in on an ink plate top-left
    this.bd = new Backdrop({ dim: 0.25, main: false }); this.bd.group.position.z = 0.5; this.root.add(this.bd.group);
    this.title = new FloatText([[enc.kind === 'guardian' ? 'The Piece Is Taken' : rewards.loot ? 'Spoils of Battle' : 'Spoils of Science', '#f0cf7a']], { font: 'title', plate: 'ink', italic: 0.14, accent: '#a3262a', anchor: 'left' }); this.root.add(this.title.group); this.title.place(-W + 0.8, H - 1.5, 3); setTimeout(() => this.title.show(), 140);
    this.pouch = new Pouch(); this.pouch.group.position.set(-W + 2.0, H - 4.4, 2); this.root.add(this.pouch.group); this.shownGold = run.gold - rewards.gold; this.pouch.set(this.shownGold);
    this.goldTag = new FloatText([[`+${rewards.gold} GOLD`, '#1a1018']], { font: 'head', plate: 'gold', italic: 0.1, anchor: 'left' }); this.goldTag.place(-W + 3.7, H - 3.9, 2); this.root.add(this.goldTag.group); setTimeout(() => this.goldTag.show(), 380);
    tweens.run(1.2, (e) => { this.pouch.set(Math.round(this.shownGold + rewards.gold * e)); }, { delay: 0.4 }); for (let i = 0; i < 8; i++) audio.play('coin_single', { delay: 0.4 + i * 0.12, vol: 0.6, minGap: 0 });
    this.picked = false; this.items = [];
    // only what the foes carried: gold and their curios, laid out on the table and pocketed. NO CARDS: new cards come
    // only from merging (Discoveries, in battle) and from events.
    this.lbl = new FloatText([[rewards.items.length ? 'THE FOES CARRIED' : 'THE FOES CARRIED ONLY GOLD', '#efe6d2']], { font: 'body', plate: 'ink', italic: 0.1 }); this.lbl.place(0, 3.6, 3.5); this.root.add(this.lbl.group); setTimeout(() => this.lbl.show(), 300);
    const n = rewards.items.length; rewards.items.forEach((id, i) => {
      const t = new ItemToken(id, { size: 2.6 }); t.group.position.set((i - (n - 1) / 2) * 4.2, 0.6, 3); this.root.add(t.group); this.items.push(t);
      if (!run.items.includes(id)) run.items.push(id); const j = this.game.journal; j.items[id] = (j.items[id] || 0) + 1;
      const nm = new FloatText([[(ITEMS[id]?.name || id).toUpperCase(), '#f0cf7a']], { font: 'body', plate: 'ink', accent: RAR_INK[rarityOf(id)] }); nm.place((i - (n - 1) / 2) * 4.2, -1.9, 3.4); this.root.add(nm.group); (this.names ||= []).push(nm); setTimeout(() => nm.show(), 520 + i * 90);
      audio.play('magic_shimmer', { delay: 0.6 + i * 0.3 });
    });
    this.game.saveJournal(); this.itemTaken = true; this.picked = true; this.lootMode = true;
    this.cont = this.addButton(new Button3D('Onward', () => this.leave(), { w: 4, h: 1.3, size: 60 }), 0, -H + 1.6, 2);
    this.enc = enc;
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
  update(dt, t) { this.world.update(dt, t); this.updateUI(dt); const pp = this.ptr(3); this.pouch.update(dt, pp); this.bd.update(dt); for (const it of this.items) it.update(dt, t); this.title.update(dt); this.goldTag.update(dt); this.lbl.update(dt); for (const n of this.names || []) n.update(dt); }
}

export function cardTip(c) {
  if (c.type === 'power') { const d = POWERS[c.id]; return [[[d.name + ' (Power)', '#3a2410']], [[d.text.join(' '), '#2a160c']], [[d.flavor, '#8a6a44']]]; }
  if (c.type === 'move') return [[[c.name + ' (Move)', '#3a2410']], [['A permanent combination. Add more cards to it in battle.', '#2a160c']]];
  const d = BASICS[c.id]; return [[[d.name + (c.up ? '+' : '') + ' (Basic)', '#3a2410']], ...(c.up && d.upText ? d.upText : d.text).map((l) => [[l, '#2a160c']]), [[d.flavor, '#8a6a44']]];
}
