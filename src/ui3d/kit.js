// UI kit: canvas helpers (also used inside textures), the paper Note, and the physical card piles.
import * as THREE from 'three';
import { Spring } from '../core/tween.js';
import { Paper } from './objects.js';
import { hudModel, Surf, SurfTex, RAMP, pxTex, frontMat, sideMat, slab, wood, brass, groove, rivet, inscribe, measure, inkHull, drawPixelText, FONT, vecText } from './craft.js';
import { Tag, ScrapTip } from './worldkit.js';
import { giltFrame } from './hudparts.js';
import { audio } from '../core/audio.js';
import { GR } from '../gfx/art/ramps.js';
import { hash2 } from '../gfx/art/core.js';

function mk(g, m, p, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; }
export const UIF = (o) => new THREE.MeshStandardMaterial({ flatShading: false, roughness: 0.6, toneMapped: false, ...o });
// canvas -> texture: mipmapped (trilinear + anisotropic) when minified, NEAREST when magnified, so pixel art and pixel
// text drawn in whole blocks never go soft on a zoomed card or page
export function canvasTexture(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; return t; } // (linear: faces carry vector Alagard type at high resolution)

// text -> plane mesh (world units: w x h). Pixel fonts only: `font`/`size` pick the role font (Alagard for display
// faces, NanoPlus for numbers, RuneMono for runes, PixelSans for everything else) at the nearest whole multiple of its
// native size, drawn as crisp blocks on a canvas of ~2x the on-screen pixels.
const ROLE = (font, size) => /alagard/i.test(font) ? (size >= 40 ? 'cap' : size >= 24 ? 'title' : 'head') : /nano|num/i.test(font) ? 'num' : /rune/i.test(font) ? 'rune' : 'body';
export function textPlane(lines, { w = 4, h = 1, font = 'PixelSans', size = 48, color = '#2a160c', bg = null, align = 'center', stroke = null, pad = 10, lineH = 1.15, basic = true } = {}) {
  const px = 128; const cw = Math.max(16, Math.round(w * px)), ch = Math.max(16, Math.round(h * px));
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'); const f = ROLE(font, size); const F = FONT[f];
  const nat = F.cap / (F.scale || 1); const k = F.font === 'Alagard' ? 1 : Math.max(1, Math.round((size * 0.62) / nat));
  const draw = (ls) => {
    g.clearRect(0, 0, cw, ch); if (bg) bg(g, cw, ch);
    const arr = Array.isArray(ls) ? ls : [ls]; const LH = Math.round(F.lineH / (F.scale || 1) * k * lineH); let y = Math.round(ch / 2 - (arr.length * LH) / 2 + LH / 2 + (nat * k) / 2);
    for (const l of arr) {
      const segs = typeof l === 'string' ? [[l, color]] : l; const ws = segs.map(([t]) => measure(t, f) / (F.scale || 1) * k); const wsum = ws.reduce((a, b) => a + b, 0);
      let x = align === 'center' ? cw / 2 - wsum / 2 : align === 'left' ? pad : cw - pad - wsum;
      segs.forEach(([t, col], i) => { drawPixelText(g, t, x, y, f, { color: col || color, outline: stroke ? stroke[0] : null, k }); x += ws[i]; });
      y += LH;
    }
  };
  draw(lines);
  const tex = canvasTexture(c);
  const mat = basic ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }) : UIF({ map: tex, transparent: true });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.userData.setText = (ls) => { draw(ls); tex.needsUpdate = true; };
  return m;
}

// parchment backgrounds
export function parchmentBG(g, w, h, { torn = true, tint = '#f3e6c4', edge = '#b8935a' } = {}) {
  g.fillStyle = edge; g.beginPath(); const r = 14; g.roundRect ? g.roundRect(2, 2, w - 4, h - 4, r) : g.rect(2, 2, w - 4, h - 4); g.fill();
  g.fillStyle = tint; g.beginPath(); g.roundRect ? g.roundRect(7, 7, w - 14, h - 14, r - 4) : g.rect(7, 7, w - 14, h - 14); g.fill();
  for (let i = 0; i < (w * h) / 400; i++) { g.fillStyle = `rgba(${120 + Math.random() * 60},${90 + Math.random() * 40},50,${0.05 + Math.random() * 0.06})`; g.fillRect(8 + Math.random() * (w - 16), 8 + Math.random() * (h - 16), 2 + Math.random() * 6, 1 + Math.random() * 2); }
  const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.7); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(120,70,20,0.28)'); g.fillStyle = gr; g.fillRect(7, 7, w - 14, h - 14);
}

// physical paper note (Note API: show(lines, x, y, z) / hide() / update(dt)) -> a pinned parchment scrap
export class Note {
  constructor({ w = 5, tail = false } = {}) { this.paper = new Paper({ font: 'hand', maxW: Math.max(6, w * 1.3), tail: tail ? true : false, pin: !tail, kind: tail ? 'scrap' : 'note' }); this.group = this.paper.group; }
  show(lines, x, y, z = 6) { this.paper.show(lines, x, y, z); }
  hide() { this.paper.hide(); }
  update(dt) { this.paper.update(dt, null); }
}

// draw / used pile (UI remake 3): no box. A neat stack of real card backs (a hair thick, each a little askew) lies in a gilt
// ghost outline of its place; the count is gilded BIG on a small walnut cartouche at its foot. Hover:
// the stack fans and its top card lifts toward you (a soft riffle); press: it squashes; a new card makes it bump.
const _ray = new THREE.Raycaster();
export class Pile {
  constructor(label, backTex) {
    const g = (this.group = new THREE.Group()); this.cards = []; this.label = label === 'USED' ? 'DISCARD' : label;
    // the card's place: a ghost outline in the HUD's gilt (corner brackets and a dotted run, an ink line under it), so a bare pile still reads
    { const S = new Surf(38, 51); const A = 38, B = 51; const put = (x, y, t) => { S.set(x, y, RAMP.gold, t); if (!S.has(x + 1, y + 1)) S.pix(x + 1, y + 1, '#0c0604'); };
      for (let i = 0; i < 8; i++) for (const [x, y, t] of [[1 + i, 1, 5], [1, 1 + i, 5], [A - 3 - i, 1, 4], [A - 3, 1 + i, 3], [1 + i, B - 3, 3], [1, B - 3 - i, 4], [A - 3 - i, B - 3, 2], [A - 3, B - 3 - i, 2]]) put(x, y, t);
      for (let i = 0; i < 5; i++) for (const [x, y, t] of [[2 + i, 2, 3], [2, 2 + i, 3], [A - 4 - i, 2, 2], [A - 4, 2 + i, 2], [2 + i, B - 4, 2], [2, B - 4 - i, 2], [A - 4 - i, B - 4, 1], [A - 4, B - 4 - i, 1]]) put(x, y, t); // (a second, darker bead so the empty place still reads)
      for (let x = 12; x < A - 12; x += 3) { put(x, 1, 4); put(x, B - 3, 2); } for (let y = 12; y < B - 12; y += 3) { put(1, y, 4); put(A - 3, y, 2); }
      const cx = 18, cy = 25; for (let y = 0; y < B; y++) for (let x = 0; x < A; x++) { const d = Math.abs(x - cx) + Math.abs(y - cy) * 0.8; if (Math.abs(d - 7) < 0.5 && (x + y) % 2 === 0) put(x, y, 3); }
      this.bed = new THREE.Mesh(new THREE.PlaneGeometry(38 / 16, 51 / 16), new THREE.MeshBasicMaterial({ map: pxTex(S.toCanvas()), transparent: true, alphaTest: 0.4, toneMapped: false, depthWrite: false })); this.bed.position.set(0, 0.32, -0.15); g.add(this.bed); }
    const edge = UIF({ color: 0xd8c49a }); const mat = [edge, edge, edge, edge, UIF({ map: backTex, roughness: 0.5, transparent: true, alphaTest: 0.5 }), UIF({ color: 0x2a1a12 })];
    for (let i = 0; i < 7; i++) { const c = mk(new THREE.BoxGeometry(2.1, 2.94, 0.035), mat, g, 0, 0.32, i * 0.045); c.userData.r = (hash2(i, 3, 7) - 0.5) * 0.09; c.userData.dx = (hash2(i, 5, 7) - 0.5) * 0.08; c.rotation.z = c.userData.r; inkHull(c, 0.03); this.cards.push(c); }
    this.plate = new Tag({ w: 1.75, h: 1.05, kind: 'walnut', depth: 0.16, shape: 'oct', seed: label.length }); this.plate._in = true; this.plate.group.position.set(0, -1.5, 0.7); g.add(this.plate.group);
    hudModel('tray', (tm) => { this.bed.visible = false; g.add(tm); }); // a walnut card tray with brass corners holds the pile
    this.n = -1; this.bump = new Spring(0, 20, 0.3); this.hv = new Spring(0, 14, 0.55); this.sq = new Spring(0, 24, 0.3); this.hover = false; this.top = -1;
    this.hit = mk(new THREE.BoxGeometry(2.6, 4.2, 1), new THREE.MeshBasicMaterial({ visible: false }), g, 0, -0.05, 0); this.hit.castShadow = false;
  }
  set(n) {
    if (n === this.n) return; const up = this.n >= 0 && n > this.n; this.bump.kick(up ? 6 : this.n >= 0 ? -4 : 0); this.n = n; const vis = n <= 0 ? 0 : Math.min(7, 1 + Math.ceil(n / 3)); this.top = vis - 1; this.cards.forEach((c, i) => (c.visible = i < vis));
    const P = this.plate; P.paint((S) => giltFrame(S, { cut: Math.round(Math.min(P.aw, P.ah) * 0.21), dots: false, deep: 1 }), (T) => { T.letter(String(n), 0, 0.1, 0.42, { style: 'gilded', color: n ? '#fff0c8' : '#a89878' }); T.letter(this.label, 0, -0.32, 0.17, { style: 'gilded', color: '#e0c890', maxW: T.w - 0.4 }); }); P.hit(0.3);
    if (this.hover) this.showTip();
  }
  showTip() { if (!this.tip) this.tip = new ScrapTip({ maxW: 8 }); const p = this.group.position, k = this.k ?? 1; const draw = this.label === 'DRAW'; this.tip.show([[[draw ? 'Draw pile' : 'Used pile', '#3a2410']], [[draw ? `${this.n} cards left to draw` : `${this.n} cards used. Drop a card here to discard it.`, '#2a160c']]], p.x + (draw ? 3.2 : -3.4) * k, p.y + 2.6 * k, 9); }
  update(dt) {
    const E = window.__game?.engine, inp = window.__game?.input; let h = false; // its own pointer ray: the piles stand apart from everything else
    if (E && inp && this.group.visible && this.group.parent) { _ray.setFromCamera(inp.ndc, E.ui.camera); h = _ray.intersectObject(this.hit, false).length > 0; }
    if (h !== this.hover) { this.hover = h; if (h) { audio.play('card_fan', { vol: 0.16, minGap: 150 }); this.plate.hit(0.4); this.showTip(); } else this.tip?.hide(); }
    if (h && inp?.down && !this._down) { this.sq.kick(9); audio.play('card_slide', { vol: 0.3, minGap: 100 }); } this._down = !!inp?.down;
    this.bump.update(dt); this.hv.target = h ? 1 : 0; this.hv.update(dt); this.sq.update(dt); const hv = this.hv.value; this.plate.hover = h; this.plate.update(dt); this.bed.material.opacity = 0.8 + hv * 0.2;
    this.cards.forEach((c, i) => { const top = i === this.top; c.position.x = c.userData.dx + hv * (i - 3) * 0.07; c.rotation.z = c.userData.r * (1 + hv * 3) + (top ? -hv * 0.08 : 0); c.position.y = 0.32 + (top ? hv * 0.3 : 0); c.position.z = i * 0.045 + (top ? hv * 0.35 : 0); });
    const s = (this.k ?? 1) * (1 + this.bump.value * 0.02); this.group.scale.set(s * (1 + this.sq.value * 0.02), s * (1 - this.sq.value * 0.03), s);
  }
  dispose() { this.tip?.dispose(); this.tip = null; this.bed.material.map.dispose(); this.bed.material.dispose(); this.bed.geometry.dispose(); this.plate.dispose(); }
}

// gold pouch and damage numbers are physical objects now (stitched leather pouch, painted wooden chips)
export { Pouch, NumberChips as Numbers } from './hudparts.js';
