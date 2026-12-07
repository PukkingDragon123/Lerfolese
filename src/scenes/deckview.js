// Deck overlay: a fan of physical cards you can browse (wheel to scroll). Pick mode for shop/lab/events.
import * as THREE from 'three';
import { FloatText } from '../ui3d/floatlabel.js';
import { Backdrop, pushBack, lift } from '../ui3d/worldkit.js';
import { cineText } from '../ui3d/cinetext.js';
import { Card3D } from '../ui3d/cards3d.js';
import { hoverSfx } from '../ui3d/cardmagic.js';
import { inspectCard } from '../ui3d/cardinspect.js';
import { PlateButton as Button3D } from '../ui3d/instruments.js';
import { textPlane } from '../ui3d/kit.js';
import { cardTip } from './reward.js';
import { audio } from '../core/audio.js';
import { Spring } from '../core/tween.js';

export class DeckView {
  // pick: { title, filter(card)=>bool, min=1, max=1, onDone(cards) }
  constructor(game, parent, cards, pick = null) {
    this.game = game; this.parent = parent; this.cards = cards; this.pick = pick; this.selected = [];
    this.group = new THREE.Group(); this.group.position.z = 10; this.group.scale.setScalar(28 / 40); this.views = []; this.scroll = new Spring(0, 10, 0.8); this.isOpen = false;
    const E = game.engine; this.W = E.uiW; this.H = E.uiH;
    // (UI remake) the room darkens and the cards are dealt in; the title in cast-gold letters drops in,
    // the count inked on a parchment scrap
    this.bd = new Backdrop({ dim: 0.82 }); this.bd.group.position.z = -1; this.group.add(this.bd.group);
    const tt = pick ? pick.title : 'Your Deck'; if (tt.length > 18) { this.titleT = new FloatText([[tt, '#24160c']], { font: 'head', plate: 'scrap', align: 'center' }); this.titleG = this.titleT.group; this.titleT.show(); } else this.titleG = cineText(tt, { height: 0.9, depth: 1.8, bevel: 0.22, style: 'gold', maxW: this.W * 1.3 }); this.group.add(this.titleG); /* (a long pick prompt is inked on a scrap: cast letters are costly) */ this.titleS = new Spring(this.H + 4, 9, 0.32); this.titleS.target = this.H - 1.2; this.titleG.position.set(0, this.H + 4, 1);
    this.title = { show() {}, update() {}, dispose() {} };
    this.count = new FloatText([[`${cards.length} card${cards.length === 1 ? '' : 's'}${pick ? '' : ' - click one to hold it'}`, '#24160c']], { font: 'body', plate: 'scrap', anchor: 'left' }); this.count.group.position.set(-this.W + 1.0, this.H - 1.3, 1.2); this.group.add(this.count.group);
    this.btns = [];
    const close = new Button3D(pick ? 'Cancel' : 'Close', () => this.close(true), { w: 3.0, h: 0.95, color: 'red' }); close.group.position.set(this.W - 2.6, -this.H + 1.4, 2); this.group.add(close.group); this.btns.push(close);
    if (pick && (pick.max || 1) > 1) { this.confirm = new Button3D('Confirm', () => this.done(), { w: 3.2, h: 0.95, color: 'teal', disabled: true }); this.confirm.group.position.set(this.W - 6.6, -this.H + 1.4, 2); this.group.add(this.confirm.group); this.btns.push(this.confirm); }
    const cols = Math.max(3, Math.min(10, Math.floor((this.W * 2 / 0.7 - 6) / 3.45))); this.cols = cols; // (cards pass) bigger, readable cards
    cards.forEach((c, i) => {
      const v = new Card3D(c, { live: false }); const r = Math.floor(i / cols), k = i % cols; const x = (k - (cols - 1) / 2) * 3.45, y = this.H - 5.3 - r * 4.75;
      v.home = { x, y }; v.pos.snap(x * 0.2, -this.H - 4 - i * 0.6, 1); /* dealt from below, each card arriving a beat after the last (springs) */ v.target = { x, y, z: 1, rz: 0, s: 0.98 }; v.ok = !pick || !pick.filter || pick.filter(c);
      if (!v.ok) v.front.color.setScalar(0.35);
      this.group.add(v.group); this.views.push(v);
    });
    this.rows = Math.ceil(cards.length / cols); lift(this.group, 60); // over the darkened room
    this.tipNote = null;
  }
  open() { this.parent.add(this.group); this.isOpen = true; audio.play('card_fan'); audio.play('transition_whoosh', { vol: 0.35, rate: 1.3 }); this.handler = this.game.input.push(this.inputHandler()); this.unback = pushBack(() => this.close(true)); setTimeout(() => { this.title.show(); }, 80); setTimeout(() => this.count.show(), 200); }
  close(cancel = false) { if (!this.isOpen) return; this.isOpen = false; this.unback?.(); this.unback = null; this.parent.remove(this.group); this.title.dispose(); this.titleT?.dispose(); this.count.dispose(); this.bd.dispose(); for (const v of this.views) v.dispose?.(); this.game.input.remove(this.handler); audio.play('ui_back'); if (cancel && this.pick?.onCancel) this.pick.onCancel(); }
  done() { const sel = this.selected.map((v) => v.card); this.close(); this.pick?.onDone?.(sel); }
  ray(objs) { const r = new THREE.Raycaster(); r.setFromCamera(this.game.input.ndc, this.game.engine.ui.camera); return r.intersectObjects(objs, true); }
  inputHandler() {
    const S = this;
    return {
      modal: true,
      move() { const b = S.ray(S.btns.flatMap((x) => [x.hit, x.hitFace]))[0]?.object.userData.button; S.btns.forEach((x) => (x.hover = x === b && !x.disabled)); const v = S.ray(S.views.map((x) => x.mesh))[0]?.object.userData.card3d; for (const x of S.views) { const h = x === v; if (h !== x.hover) { x.hover = h; x.hot = h; if (h) hoverSfx(audio, x.form); } } return true; },
      click() {
        const b = S.ray(S.btns.flatMap((x) => [x.hit, x.hitFace]))[0]?.object.userData.button; if (b) { b.press(); return true; }
        const v = S.ray(S.views.map((x) => x.mesh))[0]?.object.userData.card3d; if (v && !S.pick) { inspectCard(S.game, v.card, { from: v }); return true; } if (!v || !S.pick) return true;
        if (!v.ok) { audio.play('ui_error'); return true; }
        const i = S.selected.indexOf(v); if (i >= 0) S.selected.splice(i, 1); else S.selected.push(v); audio.play('card_pick');
        const max = S.pick.max || 1, min = S.pick.min || 1;
        if (max === 1) { S.done(); return true; }
        if (S.selected.length > max) S.selected.shift();
        S.confirm?.setDisabled(S.selected.length < min); return true;
      },
      wheel(e) { S.scroll.target = Math.max(0, Math.min(Math.max(0, S.rows * 4.75 - S.H * 1.4), S.scroll.target + e.dy * 0.01)); return true; },
      key(e) { if (e.code === 'Escape') S.close(true); return true; },
      dragstart() { return true; }, drag() { S.scroll.target = Math.max(0, Math.min(Math.max(0, S.rows * 4.75 - S.H * 1.4), S.scroll.target - S.game.input.vy * 0.0006)); return true; },
    };
  }
  update(dt, t) {
    if (!this.isOpen) return; this.scroll.update(dt);
    for (const v of this.views) { const sel = this.selected.includes(v); v.target = { x: v.home.x, y: v.home.y + this.scroll.value, z: v.hover || sel ? 3 : 1, rz: sel ? 0.05 : 0, s: v.hover ? 1.22 : sel ? 1.06 : 0.98 }; v.tilt.x = sel ? -0.15 : 0; v.update(dt, t); }
    const cam = this.game.engine.ui.camera; const v = new THREE.Vector3(this.game.input.ndc.x, this.game.input.ndc.y, 0.5).unproject(cam).sub(cam.position).normalize(); const p = cam.position.clone().addScaledVector(v, (12 - cam.position.z) / v.z);
    for (const b of this.btns) b.update(dt, p); this.count.update(dt); this.titleT?.update(dt); this.bd.update(dt); this.titleS.update(dt); this.titleG.position.y = this.titleS.value; this.titleG.rotation.z = (this.titleS.value - this.H + 1.2) * 0.015;
  }
}
export { cardTip };
