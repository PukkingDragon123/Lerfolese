// THE SPELL CARD: merging cards is mixing an EQUATION, and its result is a complete spell card that hangs beside the
// object it will launch. A distinct gilded, arcane frame (night-indigo field, a double gold border, corner diamonds,
// rune ticks), the spell's name, its ingredients ("Apple + Force + Spin"), its equation ("1 kg × 5 m/s × 2 = 10"),
// its full stats (damage to its target, Burn, Zap, Heat...), and as its art an ANIMATED live 3D scene: a little stage
// on which Sir Isaac (the real professor rig) performs exactly this attack with exactly this object, on a loop.
// Like every card it is a FLAT 2D PIXEL-ART SPRITE (user 2026-12-07): the spell's gilded frame painted by
// gfx/cardpixels.js, its living picture drawn as pixel art by the shared card sprite shader (ui3d/cards3d.js).
import * as THREE from 'three';
import { drawPixelText, measure } from '../ui3d/craft.js';
import { RES, renderFormBack } from '../gfx/cardart.js';
import { paintCard, bayer } from '../gfx/cardpixels.js';
import { cardFaceMat } from '../ui3d/cards3d.js';
import { BASICS } from '../game/data/cards.js';
import { fmtMul } from './manifest.js';
import { pictureFor } from '../gfx/cardscene.js'; // cards remake: the art is the spell's shared living picture (no rig per card)

const PW = 120, PH = 168, CS = 4; // the face is pixel art at 120x168, blown up 4x with nearest filtering
export const ART = { x: 8, y: 25, w: 104, h: 60 };
export const SPELL_W = 3.0, SPELL_H = 4.2;
const GOLD = ['#2c1c0c', '#5c4018', '#8c6c32', '#b89a56', '#dcc690']; // tarnished gilt (an old book's gold tooling)

// ---------------------------------------------------------------- the face (canvas)
function px(g, x, y, c, w = 1, h = 1) { g.fillStyle = c; g.fillRect(x * CS, y * CS, w * CS, h * CS); }
let SPRITE = null; // the gilded arcane frame (painted once; its mask drives the glints and the breathing stars)
function frame(g) {
  if (!SPRITE) SPRITE = paintCard('spell', 'move', 7, { win: ART, panel: false }); g.imageSmoothingEnabled = false; g.drawImage(SPRITE.canvas, 0, 0, PW * CS, PH * CS); g.clearRect(ART.x * CS, ART.y * CS, ART.w * CS, ART.h * CS); // (the window stays clear: the shader draws the living picture there)
  for (let xx = 10; xx < PW - 10; xx++) { px(g, xx, 104, GOLD[3]); px(g, xx, 105, GOLD[1]); px(g, xx, 150, GOLD[2]); px(g, xx, 151, GOLD[0]); } // gilt rules under the window and over the footer
  for (let d = -2; d <= 2; d++) { px(g, 60 + d, 104 - (2 - Math.abs(d)), '#b0566a'); px(g, 60 + d, 104 + (2 - Math.abs(d)), '#6a2a3e'); } px(g, 59, 103, '#f0c8d0');
}
/** the face for a held object's Move: { name, recipe, eq, total, target, hits, chips:[[text, col]], law } */
export function spellFace(info) {
  const c = document.createElement('canvas'); c.width = Math.round(PW * CS * RES); c.height = Math.round(PH * CS * RES); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.setTransform(RES, 0, 0, RES, 0, 0);
  frame(g); c.userData = { mask: SPRITE.mask }; // the painted sprite, then crisp lettering on top
  const T = (s, x, y, f, color, o = {}) => drawPixelText(g, s, x, y, f, { color, align: 'center', ...o });
  const fit = (s, f, max, ks) => { for (const k of ks) if (measure(s, f) * k <= max) return k; return 0; };
  // the name, Alagard on the title band
  const name = info.name; let k = fit(name, 'head', 104 * CS, [2, 1]); if (k) T(name, (PW / 2) * CS, 18 * CS, 'head', '#ecdcae', { k, outline: '#22160c', shadow: '#0c0806' }); else T(name, (PW / 2) * CS, 17 * CS, 'body', '#ecdcae', { k: 2, outline: '#22160c' });
  // the ingredients and the equation
  const rec = info.recipe; k = fit(rec, 'body', 108 * CS, [2, 1]); T(rec, (PW / 2) * CS, 95 * CS, 'body', '#bdb2c0', { k: k || 1 });
  const eq = info.eq; k = fit(eq, 'body', 108 * CS, [3, 2, 1]); T(eq, (PW / 2) * CS, 101.5 * CS, 'body', '#e6d6a6', { k: k || 1, outline: '#1a0c08' });
  // the result: the big number, at whom, then the effect chips
  const big = info.fizzle ? 'FIZZLE' : String(info.total); T(big, (PW / 2) * CS, 124 * CS, info.fizzle ? 'body' : 'num', info.fizzle ? '#dcae9c' : '#e09272', { k: info.fizzle ? 3 : 4, outline: '#2a0e0c', shadow: '#0a0606' });
  if (!info.fizzle) T(info.target ? `DAMAGE → ${info.target.toUpperCase()}` : info.launched ? 'DAMAGE' : 'NOT LAUNCHED: ADD FORCE', (PW / 2) * CS, 131.5 * CS, 'body', info.launched ? '#e0d4c0' : '#dcae9c', { k: fit(info.target ? `DAMAGE → ${info.target.toUpperCase()}` : 'NOT LAUNCHED: ADD FORCE', 'body', 106 * CS, [2, 1]) || 1 });
  let x = 10; const y0 = 137; const chips = info.chips.slice(0, 4); const ws = chips.map(([t]) => measure(t, 'body') + 8); const tot = ws.reduce((a, b) => a + b + 3, -3); x = Math.round((PW * CS - tot * 2) / 2 / CS);
  chips.forEach(([t, col], i) => { const w = ws[i]; for (let yy = 0; yy < 10; yy++) for (let xx = 0; xx < w / 2 + 1; xx++) px(g, x + xx, y0 + yy, yy === 0 || yy === 9 ? GOLD[1] : bayer(x + xx, y0 + yy) + yy / 18 > 0.2 ? '#231c2a' : '#2e2638'); drawPixelText(g, t, (x + 1) * CS + 4, (y0 + 7.5) * CS, 'body', { color: col, k: 2 }); x += Math.round(w / 2) + 3; });
  T(info.law ? 'A LAW OF NATURE' : `SPELL · ${info.n} CARDS`, (PW / 2) * CS, 160 * CS, 'rune', info.law ? '#d8bc72' : '#a49ab4', { k: 2 });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
/** what the spell card says, from a held object's preview */
export function spellInfo(pv, o, B) {
  const mv = pv.mv, a = mv.attack, e = pv.est; const names = []; const seen = new Map(); for (const c of o.comps) seen.set(c.id, (seen.get(c.id) || 0) + 1);
  for (const [id, n] of seen) names.push((n > 1 ? n + '× ' : '') + (BASICS[id]?.name || id));
  const hits = e ? e.hits : a.hits || 1; const chipsN = e ? e.chips : a.chips, multN = e ? e.mult : a.mult; void fmtMul;
  const eq = a.fizzle || e?.fizzle ? 'it fizzles: 0' : `${chipsN} chips × ${multN} mult${hits > 1 ? ` × ${hits}` : ''}${e?.zap ? ` + ${e.zap}` : ''} = ${e ? e.total : a.total}`; // chips × mult (scoring.js)
  const chips = []; if (a.spread) chips.push(['ALL', '#d6a8ff']); if (a.burn) chips.push([`BURN ${a.burn}`, '#ffb070']); if (a.charge) chips.push([`ZAP ${a.charge}`, '#fff3b0']); if (a.wet) chips.push([`WET ${a.wet}`, '#9fd6ff']);
  if (a.weak || a.chill || a.weakOnHit) chips.push([`WEAK ${a.weak || a.chill || a.weakOnHit}`, '#bfe8a6']); if (a.venom) chips.push([`VENOM ${a.venom}`, '#bfe08a']); if (a.fall) chips.push(['FALLS', '#cdb6ff']); if (a.pierce) chips.push(['PIERCE', '#e8dcc8']);
  if (a.heat) chips.push([`HEAT ${a.heat}`, '#ff9a5a']);
  return { name: mv.name, recipe: names.join(' + '), eq, total: e ? e.total : a.total, target: pv.target?.def.name || '', launched: a.launched, fizzle: !!a.fizzle || !!e?.fizzle, chips, law: !!mv.special?.law, n: o.comps.length, seed: o.uid.length * 31 + o.comps.length };
}

// ---------------------------------------------------------------- the card (UI layer)
export class SpellCard {
  constructor(engine) {
    this.E = engine; this.group = new THREE.Group(); this.key = ''; this.vis = 0; this.target = 0; this.hover = false; this.t = 0;
    const back = new THREE.CanvasTexture(renderFormBack('spell', 'move')); back.colorSpace = THREE.SRGBColorSpace; back.magFilter = THREE.NearestFilter; this.backT = back;
    this.faceM = cardFaceMat(null, { win: ART, back }); // one flat sprite: the painted face, the living picture as pixel art, the back on its reverse
    const face = new THREE.Mesh(new THREE.PlaneGeometry(SPELL_W, SPELL_H), this.faceM); face.renderOrder = 22;
    this.pivot = new THREE.Group(); this.pivot.add(face); this.group.add(this.pivot); this.group.visible = false; this.mesh = face; face.userData.spell = this;
  }
  set(pv, o, B) {
    const info = pv && o.comps.length > 1 ? spellInfo(pv, o, B) : null; const key = info ? JSON.stringify(info) : '';
    if (key === this.key) return false; const first = !this.key; this.key = key; this.target = info ? 1 : 0; if (!info) return false;
    this.faceM.map?.dispose(); this.faceM.map = spellFace(info);
    const pk = pv.mv.key; if (pk !== this.picKey) { this.pic?.release(); this.pic = pictureFor({ type: 'move', name: pv.mv.name }, pv.mv); this.picKey = pk; } this.flipT = first ? 0 : 0.35; return true;
  }
  update(dt, x, y, z, hover) {
    this.t += dt; this.vis += (this.target - this.vis) * Math.min(1, dt * 7); this.hover = hover; this.group.visible = this.vis > 0.02;
    if (!this.group.visible) return; const s = this.vis * (hover ? 0.92 : 0.52); const kz = (40 - z) / 40;
    this.group.position.set(x * kz, y * kz, z + (hover ? 0.6 : 0)); this.group.scale.setScalar(s * kz);
    this.flipT = Math.max(0, (this.flipT || 0) - dt); this.pivot.rotation.set(Math.sin(this.t * 1.1) * 0.03, Math.sin(this.flipT / 0.35 * Math.PI) * 1.2 + Math.sin(this.t * 0.8) * 0.06, Math.sin(this.t * 0.9) * 0.02);
    const U = this.faceM.uniforms; if (this.pic) { this.pic.request(hover, true); const tx = this.pic.tex; if (tx) { U.pic.value = tx; U.picK.value = Math.min(1, U.picK.value + dt * 4); } }
  }
  dispose() { this.group.parent?.remove(this.group); this.faceM.map?.dispose(); this.faceM.dispose(); this.backT.dispose(); this.pic?.release(); this.pic = null; }
}
