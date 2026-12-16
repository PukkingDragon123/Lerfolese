// THE BACKPACK (UI remake): Sir Isaac's bag on the battle and map HUD, a sharp low-poly leather rucksack: stitched
// pixel-art leather body and front pocket, a hinged flap with two straps and brass buckles, shoulder straps, and a wool
// bedroll with a Greek-key band strapped on top. Alive: it tilts toward the pointer, hops and lifts its flap on hover,
// squashes on press, hops with the curio's name when an artifact triggers in battle. Click = the SPOILS view: the room
// darkens, the bag is emptied onto a tooled leather mat, each curio as its 3D model over an engraved brass name plate.
//   const B = new Backpack(); parent.add(B.group); B.setCount(n); B.update(dt, ptr); B.hit (raycast); B.ping(id)
//   new SpoilsView(game, { items, gold }).open()   (click / Esc / Back closes)
import * as THREE from 'three';
import { Surf, RAMP, pxTex, leather, rivet, frontMat, sideMat, plainMat, slab, inkHull, Body, hudModel } from './craft.js';
import { FloatText } from './floatlabel.js';
import { Tag, ScrapTip, Backdrop, pushBack, ease, seg, lift } from './worldkit.js';
import { cineText } from './cinetext.js';
import { PlateButton } from './instruments.js';
import { CurioDisplay, rarityOf, RARITY } from '../models/items3d.js';
import { ITEMS } from '../game/data/items.js';
import { Spring } from '../core/tween.js';
import { audio } from '../core/audio.js';

const tex = (w, h, fn, repeat = false) => { const S = new Surf(w, h); fn(S); return pxTex(S.toCanvas(), { repeat }); };
let MATS = null;
function mats() {
  if (MATS) return MATS;
  const body = tex(30, 34, (S) => { leather(S, 0, 0, 30, 34, { seed: 2, ramp: RAMP.leather, base: 2, stitch: 2 }); for (const [x, y] of [[3, 30], [25, 30]]) rivet(S, x, y); });
  const pocket = tex(24, 15, (S) => { leather(S, 0, 0, 24, 15, { seed: 5, ramp: RAMP.oak, base: 3, stitch: 1 }); for (let x = 3; x < 21; x++) S.shift(x, 3, -1); });
  const flap = tex(30, 17, (S) => { leather(S, 0, 0, 30, 17, { seed: 9, ramp: RAMP.leather, base: 3, stitch: 2 }); for (const [x, y] of [[4, 3], [25, 3]]) rivet(S, x, y, RAMP.gold);
    // a tooled apple on the flap: the seal of the house of Newton
    for (const [x, y] of [[14, 6], [15, 6], [13, 7], [16, 7], [12, 8], [17, 8], [12, 9], [17, 9], [13, 10], [16, 10], [14, 11], [15, 11]]) S.shift(x, y, -2); S.shift(15, 5, -2); S.shift(16, 4, -1); });
  const strap = tex(4, 16, (S) => { leather(S, 0, 0, 4, 16, { seed: 3, ramp: RAMP.walnut, base: 2, stitch: 0 }); for (let y = 2; y < 15; y += 3) S.shift(1, y, 1); });
  const wool = tex(32, 8, (S) => { // a Greek-key (meander) band in ivory on wine-red wool, ochre borders
    for (let y = 0; y < 8; y++) for (let x = 0; x < 32; x++) S.pix(x, y, y === 0 || y === 7 ? '#c88a2e' : y === 1 || y === 6 ? '#5a0e18' : ((x * 7 + y * 3) % 11 === 0 ? '#6a1220' : '#7e1424'));
    const key = ['#####...', '#...#...', '#.#.#...', '#.###...']; for (let x = 0; x < 32; x++) for (let j = 0; j < 4; j++) if (key[j][x % 8] === '#') S.pix(x, 2 + j, '#eadcb8'); }, true);
  MATS = { body: frontMat(body), pocket: frontMat(pocket), flap: frontMat(flap), strap: frontMat(strap), side: sideMat('leather'), sideDark: sideMat('walnut'), brass: plainMat('brass'),
    wool: new THREE.MeshToonMaterial({ map: wool, toneMapped: false }), tie: new THREE.MeshToonMaterial({ color: 0x4a2a16, toneMapped: false }) };
  for (const m of Object.values(MATS)) m.userData.own = false;
  return MATS;
}
const mk = (geo, mat, parent, x = 0, y = 0, z = 0, ink = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); if (ink) inkHull(m, ink); return m; };
function buckle(parent, x, y, z) { // a brass frame buckle with its prong
  const M = mats().brass; const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  for (const [w, h, bx, by] of [[0.3, 0.05, 0, 0.1], [0.3, 0.05, 0, -0.1], [0.05, 0.25, -0.13, 0], [0.05, 0.25, 0.13, 0]]) mk(new THREE.BoxGeometry(w, h, 0.05), M, g, bx, by, 0);
  const pr = mk(new THREE.BoxGeometry(0.035, 0.22, 0.04), M, g, 0, 0.02, 0.02); pr.rotation.z = 0.08; return g;
}

export class Backpack extends Body {
  constructor() {
    super(); this.tiltK = 0.08; this.hoverLift = 0.35; const M = mats(); const p = (this.model = new THREE.Group()); this.pivot.add(p); p.rotation.set(0.16, -0.62, 0.04); // seen three-quarter: its depth, side straps and bedroll read
    this.body = mk(slab(1.8, 2.0, 0.85, { cut: 0.24, bevel: 0.08 }), [M.body, M.side], p, 0, 0, 0, 0.035);
    for (const s of [-1, 1]) { const st = mk(slab(0.16, 1.7, 0.07, { cut: 0.04, bevel: 0.02 }), [M.strap, M.sideDark], p, s * 0.93, -0.05, -0.18, 0.02); st.rotation.z = s * 0.07; } // the shoulder straps at its sides
    this.pocket = mk(slab(1.3, 0.78, 0.3, { cut: 0.14, bevel: 0.05 }), [M.pocket, M.side], p, 0, -0.5, 0.52, 0.025);
    for (const s of [-1, 1]) { mk(slab(0.15, 0.62, 0.04, { cut: 0.03, bevel: 0.01 }), [M.strap, M.sideDark], p, s * 0.42, -0.44, 0.69, 0); }
    // the flap: hinged on the top front edge, hanging over the face of the bag
    this.flapG = new THREE.Group(); this.flapG.position.set(0, 0.96, 0.44); p.add(this.flapG);
    this.flap = mk(slab(1.86, 0.98, 0.1, { cut: 0.22, bevel: 0.03 }), [M.flap, M.side], this.flapG, 0, -0.42, 0.04, 0.03);
    for (const s of [-1, 1]) { mk(slab(0.15, 0.62, 0.04, { cut: 0.03, bevel: 0.01 }), [M.strap, M.sideDark], this.flapG, s * 0.42, -0.72, 0.11, 0); buckle(this.flapG, s * 0.42, -0.96, 0.13); }
    // the bedroll strapped on top: wool with a Greek-key band, two leather ties
    this.roll = new THREE.Group(); this.roll.position.set(0, 1.26, -0.08); p.add(this.roll);
    const rg = new THREE.CylinderGeometry(0.3, 0.3, 2.0, 7, 1); rg.rotateZ(Math.PI / 2); const r = mk(rg, M.wool, this.roll, 0, 0, 0, 0.03); r.material.map.repeat.set(1, 3); r.rotation.x = 0.3;
    for (const s of [-1, 1]) { const tg = new THREE.CylinderGeometry(0.32, 0.32, 0.11, 7, 1); tg.rotateZ(Math.PI / 2); mk(tg, M.tie, this.roll, s * 0.62, 0, 0).rotation.x = 0.3; }
    this.hit = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.9, 1.2), new THREE.MeshBasicMaterial({ visible: false })); this.hit.position.y = 0.2; p.add(this.hit); this.hit.userData.backpack = this;
    // the count: a small brass tag
    this.tag = new Tag({ w: 0.95, h: 0.55, kind: 'brass', depth: 0.07, shape: 'notch' }); this.tag.group.position.set(0.98, -1.0, 0.75); p.add(this.tag.group); // a brass tag riveted to the pocket
    hudModel('pk_body', (bm) => { for (const c of p.children) if (c !== this.flapG && c !== this.hit && c !== this.tag.group) c.visible = false; p.add(bm); }); // the Blender satchel: stitched leather, bedroll, brass
    hudModel('pk_flap', (fm) => { for (const c of this.flapG.children) c.visible = false; this.flapG.add(fm); });
    this.open = new Spring(0, 12, 0.45); this.hop = new Spring(0, 16, 0.35); this.n = -1; this.pings = []; this.t = 0;
  }
  setCount(n) { if (n === this.n) return; const up = this.n >= 0 && n > this.n; this.n = n; this.tag.paint(null, (T) => T.letter(`x${n}`, 0, 0, 0.26)); if (up) { this.hop.kick(8); this.tag.hit(0.5); } }
  /** an artifact in the bag triggered: the pack hops, its flap flicks, the curio's name rises out of it on a gold tag */
  ping(id) {
    this.hop.kick(7); this.open.kick(5); const name = ITEMS[id]?.name; if (!name || this.pings.length > 2) return;
    const T = new FloatText([[name.toUpperCase(), '#24160c']], { font: 'tiny', plate: 'scrap', align: 'center' }); this.group.parent?.add(T.group); T.show(); this.pings.push({ T, t: 0 });
  }
  update(dt, ptr) {
    this.t += dt; this.updateBody(dt, ptr); if (this.hover && !this._hv) { this.hop.kick(6); audio.play('pouch_jingle', { vol: 0.3, minGap: 200 }); } this._hv = this.hover;
    this.open.target = this.hover ? 0.75 : 0; this.open.update(dt); this.hop.update(dt);
    this.flapG.rotation.x = -Math.max(0, this.open.value) * 1.05 + Math.sin(this.t * 2.1) * 0.015; this.pivot.position.y = this.hop.value * 0.04; this.roll.rotation.z = Math.sin(this.t * 1.3) * 0.02 + this.hop.value * 0.01;
    this.tag.update(dt);
    const g = this.group; for (const P of this.pings) { P.t += dt; const kz = (40 - 3) / 40; P.T.group.position.set(g.position.x, g.position.y + (1.2 + ease.out(seg(P.t, 0, 0.5)) * 1.0) * g.scale.y * 1.4, 3); P.T.group.scale.setScalar(kz); if (P.t > 1.4) P.T.hide(); P.T.update(dt); }
    this.pings = this.pings.filter((P) => { if (P.t > 1.9) { P.T.dispose(); return false; } return true; });
  }
  dispose() { this.tag.dispose(); for (const P of this.pings) P.T.dispose(); this.pings = []; this.group.parent?.remove(this.group); }
}

// ================================================================ SPOILS: the run's curios, laid out
const RAR_COL = { common: '#5a4a3a', uncommon: '#1e6a4a', rare: '#4e2e9e', legendary: '#8a5a08' }; const RAR_STEP = { common: 1, uncommon: 3, rare: 4, legendary: 5 };
let OPEN = null; const H_OUT = 30;
export class SpoilsView {
  constructor(game, { items = [], gold = 0, onClose = null } = {}) { this.game = game; this.E = game.engine; this.items = [...items]; this.gold = gold; this.onClose = onClose; this.t = 0; this.closing = false; }
  open() {
    if (OPEN) return OPEN; OPEN = this; const E = this.E, W = E.uiW, H = E.uiH; const z = 12, k = (40 - z) / 40;
    this.root = new THREE.Group(); this.root.name = 'spoils'; this.root.position.z = z; this.root.scale.setScalar(k); E.ui.scene.add(this.root);
    this.back = new Backdrop({ dim: 0.8 }); this.back.group.position.z = -2; this.root.add(this.back.group); // the bag is emptied onto a tooled leather mat
    const n = this.items.length; this.title = cineText('Spoils', { height: 1.0, depth: 1.8, bevel: 0.22, style: 'gold' }); this.root.add(this.title); this.titleY = H - 1.35; this.titleS = new Spring(H + 3, 10, 0.35); this.title.position.set(-W + 1.2 + (this.title.userData.size?.[0] || 4) / 2, H + 3, 0.5);
    this.sub = new FloatText([[`${n} curio${n === 1 ? '' : 's'} carried - ${this.gold} gold`, '#24160c']], { font: 'body', plate: 'scrap', align: 'left', anchor: 'left' }); this.root.add(this.sub.group); this.sub.group.position.set(-W + 1.3, H - 2.55, 0.6);
    this.hint = new FloatText([['click, Esc or Back to close', '#24160c']], { font: 'tiny', plate: 'scrap', anchor: 'right' }); this.root.add(this.hint.group); this.hint.group.position.set(W - 0.6, -H + 0.7, 0.5);
    this.closeB = new PlateButton('Close', () => this.close(), { w: 2.6, h: 0.9, color: 'red' }); this.closeB.group.position.set(W - 2.2, H - 1.3, 0.6); this.root.add(this.closeB.group);
    // the curios on slanted plates, a grid that cascades in from the right
    const cols = Math.max(1, Math.min(n, Math.floor((W * 2 - 2) / 3.8), 6)); const rows = Math.ceil(n / cols); const sx = 3.8, sy = Math.min(4.0, (H * 2 - 5.6) / Math.max(1, rows)); const top = Math.min(H - 4.4, ((rows - 1) * sy) / 2 + 0.6);
    this.tiles = this.items.map((id, i) => {
      const r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, n - r * cols); const x = (c - (inRow - 1) / 2) * sx, y = top - r * sy;
      const g = new THREE.Group(); g.position.set(x, y, 0.4); this.root.add(g);
      const rar = rarityOf(id); const plate = new Tag({ w: 3.0, h: 0.6, kind: 'brass', depth: 0.08, shape: 'notch', seed: i * 7 + 1 }); plate.group.position.set(0, -1.05, 0); g.add(plate.group); plate.enter(0.12 + i * 0.06);
      const nm = (ITEMS[id]?.name || id).toUpperCase(); plate.paint((S) => { for (let x = 3; x < S.w - 3; x++) S.set(x, S.h - 2, RAMP.gold, RAR_STEP[rar] ?? 2); }, (T) => T.letter(nm, 0, 0.03, 0.2));
      const d = new CurioDisplay(id, { size: 1.9, pedestal: false }); d.group.position.y = -0.55; d.group.rotation.x = 0.28; g.add(d.group); d.hit.userData.spoil = i;
      const s = new Spring(0, 13, 0.5); return { id, g, plate, d, s, x, y, delay: 0.1 + i * 0.05, hover: false, rar };
    });
    if (!n) { this.empty = new FloatText([['The pack is empty: curios come from the foes you fell.', '#24160c']], { font: 'body', plate: 'scrap', align: 'center' }); this.root.add(this.empty.group); this.empty.group.position.set(0, 0.5, 0.5); }
    this.tip = new ScrapTip({ maxW: 13 }); lift(this.root, 60); // drawn over the darkened room
    this.handler = this.game.input.push(this.input()); this.unback = pushBack(() => this.close()); this.E.add(this);
    audio.play('pouch_jingle', { vol: 0.5 }); audio.play('book_open', { vol: 0.35, delay: 0.06 }); this.titleS.target = this.titleY; audio.play('metal_clang', { vol: 0.25, delay: 0.25, rate: 0.8 }); setTimeout(() => { this.sub.show(); this.hint.show(); }, 260); setTimeout(() => this.empty?.show(), 220);
    return this;
  }
  ray() { const r = new THREE.Raycaster(); r.setFromCamera(this.game.input.ndc, this.E.ui.camera); return r; }
  pick() { const h = this.ray().intersectObjects(this.tiles.map((T) => T.d.hit), false)[0]; return h ? this.tiles[h.object.userData.spoil] : null; }
  input() {
    const S = this; const btn = () => S.ray().intersectObjects([S.closeB.hit, S.closeB.hitFace].filter(Boolean), false)[0];
    return { modal: true,
      move() { const b = !!btn(); if (b && !S.closeB.hover) audio.play('ui_hover', { vol: 0.35 }); S.closeB.hover = b; const T = S.pick(); if (T !== S.hot) { if (S.hot) S.hot.hover = false; S.hot = T; if (T) { T.hover = true; audio.play('chime_soft', { vol: 0.3, minGap: 80 }); const d = ITEMS[T.id] || { name: T.id, text: '' }; const panels = [[[[d.name, '#f0cf7a']], [[`${RARITY[T.rar]?.name || ''} curio`, RAR_COL[T.rar]]], [[d.text || '', '#efe6d2']]], ...(d.flavor ? [[[[`"${d.flavor}"`, '#c8b896']]]] : [])]; S.tip.show(null, T.x + (T.x > 0 ? -4.6 : 4.6), T.y + 0.4, 14, { panels, maxW: 12 }); } else S.tip.hide(); } return true; },
      click() { if (btn()) { S.closeB.press(); return true; } const T = S.pick(); if (T) { T.d.pop(); T.plate.hit(0.6); audio.play('glass_clink', { vol: 0.4 }); return true; } S.close(); return true; },
      key(e) { if (['Escape', 'Backspace', 'BrowserBack', 'KeyB'].includes(e.code)) S.close(); return true; },
      wheel() { return true; }, dragstart() { return true; }, drag() { return true; }, dragend() { return true; }, longpress() { return true; }, pinch() { return true; } };
  }
  close() { if (this.closing) return; this.closing = true; this.ct = 0; this.tip.hide(); this.back.leave(); for (const T of this.tiles) T.plate.leave(); this.titleS.target = H_OUT; for (const X of [this.sub, this.hint, this.empty]) X?.hide(); audio.play('ui_back', { vol: 0.5 }); audio.play('whoosh_soft', { vol: 0.4 }); this.unback?.(); this.unback = null; }
  update(dt) {
    const d = Math.min(dt, 0.05); this.t += d; this.back.update(d); const W = this.E.uiW;
    for (const T of this.tiles) { T.ent ||= new Spring(1, 8, 0.42); if (this.t > T.delay) T.ent.target = this.closing ? -1.6 : 0; T.ent.update(d); const u = Math.max(0, 1 - Math.abs(T.ent.value)); T.g.position.x = T.x; T.g.position.y = T.y + T.ent.value * 6; /* each curio drops in on a spring (and is tossed up and out on close) */ T.s.target = T.hover ? 1.18 : 1; T.s.update(d); T.d.group.scale.setScalar(Math.max(0.001, u * T.s.value)); T.d.update(d, this.t, T.hover); T.plate.hover = T.hover; T.plate.update(d); }
    const p = this.game.input.ndc; this.closeB.update(d, new THREE.Vector3(p.x * W, p.y * this.E.uiH, 2)); for (const X of [this.sub, this.hint, this.empty]) X?.update(d); this.tip.update(d); this.titleS.update(d); this.title.position.y = this.titleS.value; this.title.rotation.z = (this.titleS.value - this.titleY) * 0.02;
    if (this.closing) { this.ct += d; if (this.ct > 0.3) this.dispose(); }
  }
  dispose() {
    if (!this.root) return; this.E.remove(this); this.game.input.remove(this.handler); this.unback?.(); this.tip.dispose(); for (const T of this.tiles) { T.plate.dispose(); T.d.group.parent?.remove(T.d.group); }
    for (const X of [this.sub, this.hint, this.empty]) X?.dispose(); this.back.dispose(); this.E.ui.scene.remove(this.root); this.root = null; if (OPEN === this) OPEN = null; this.onClose?.();
  }
}
