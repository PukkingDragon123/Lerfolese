// WORLD KIT (UI remake): every piece of UI is an OBJECT FROM ISAAC'S WORLD (brass, glass, parchment, leather, ink, wax,
// gilt), pixel-art textured, never a white slab or a floating panel; TEXT is the hero (crisp Alagard inked, engraved or
// gilded into the thing it sits on); MOTION is physics (springs, pendulum swings, gravity, bounce), never a linear slide.
//   Tag         a physical label: an engraved brass plate, a torn parchment scrap, a wax tablet, an iron plate, a leather
//               tag or a walnut board, with a pixel-art face and crisp lettering (T.letter(str, x, y, cap)); it hangs, swings
//               when knocked (hit), drops in on a spring (enter)
//   ScrapTip    tooltips: one torn parchment scrap per idea, pinned and swinging, inked; staggered
//   titleDrop() a title in cast-gold 3D letters that falls in, bounces on its weight, holds, then drops away
//   TimeRift    the battle's time stop: the frame cracks like glass (grade shader, engine.js), glass shards hang in the frozen
//               air with gold light leaking; seal() rewinds it (the shards fly home, the cracks close, the shatter plays backwards)
//   Backdrop    an overlay's ground: the room darkens and (mat) a tooled leather mat is laid down for things to rest on
//   pushBack()  the browser / Android Back button closes the top overlay
import * as THREE from 'three';
import { FloatText, uiTexel, agedParchment } from './floatlabel.js';
import { Surf, RAMP, wood, brass, leather, parchment, rivet, slab, sideMat, inkHull, measure, wrapText } from './craft.js';
import { cineText } from './cinetext.js';
import { Spring, tweens } from '../core/tween.js';
import { audio } from '../core/audio.js';

const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const eng = () => window.__game?.engine;
export const ease = { out: (t) => 1 - Math.pow(1 - t, 3), in: (t) => t * t * t };
export const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** draw a group's transparent parts above a darkened room (keeps their own order: shadow < backing < letters) */
export const lift = (obj, base = 80) => obj.traverse((o) => { if (o.isMesh && o.renderOrder < 40) o.renderOrder = base + Math.max(0, o.renderOrder - 17); });
const GLYPH = { '·': '-', '→': '-', '×': 'x', '—': '-', '–': '-', '’': "'", '“': '"', '”': '"', '…': '...' };
const fixG = (s) => String(s).replace(/[·→×—–’“”…]/g, (c) => GLYPH[c]);

// ---------------------------------------------------------------- Back button: a stack of overlay closers
const BACK = { stack: [], skip: 0, on: false };
/** register an overlay closer for the browser / Android Back button; returns release() to call when it closes normally */
export function pushBack(fn) {
  if (typeof history === 'undefined' || !history.pushState) return () => {};
  if (!BACK.on) { BACK.on = true; addEventListener('popstate', () => { if (BACK.skip > 0) { BACK.skip--; return; } const f = BACK.stack.pop(); if (f) try { f(); } catch (e) { console.warn('back', e); } }); }
  BACK.stack.push(fn); try { history.pushState({ lf: BACK.stack.length }, ''); } catch (e) { /* sandboxed */ }
  return () => { const i = BACK.stack.indexOf(fn); if (i < 0) return; BACK.stack.splice(i, 1); BACK.skip++; try { history.back(); } catch (e) { BACK.skip--; } };
}

// ---------------------------------------------------------------- TAG: a physical label with crisp lettering
const SIDE_OF = { brass: 'brass', scrap: 'parch', wax: 'wax', iron: 'iron', leather: 'leather', walnut: 'walnut' };
const STYLE_OF = { brass: 'engraved', iron: 'engraved', scrap: 'inked', wax: 'gilded', leather: 'gilded', walnut: 'gilded' };
/** legibility on small screens: corner furniture, plates and price tags grow so their lettering stays readable (about
 *  13 css px and up); exactly 1 on a 720p desktop, up to `max` on a phone held wide */
export function readK(max = 1.5) { const E = eng(); const px = E?.uiPx || 33; return clamp(Math.max(COARSE ? 1.15 : 1, 33 / px), 1, max); }
/** canvas px per art pixel: enough that the lettering is drawn at least at device resolution on screen */
export function texMul() { const E = eng(); const sp = (window.innerHeight || 720) / (2 * (E?.uiH || 10)); const dpr = Math.min(3, window.devicePixelRatio || 1); return clamp(Math.ceil((sp * dpr * 2.5) / 16), 4, COARSE ? 8 : 10); } // >= 2.5x the on-screen size
export class Tag {
  constructor({ w = 2, h = 0.7, kind = 'brass', depth = null, shape = 'rect', seed = (Math.random() * 97) | 0, mul = null } = {}) {
    this.kind = kind; this.shape = shape; this.seed = seed; this.mul = mul; this.depth = depth ?? (kind === 'scrap' ? 0.03 : 0.12);
    this.group = new THREE.Group(); this.pivot = new THREE.Group(); this.group.add(this.pivot);
    this.faceM = new THREE.MeshLambertMaterial({ emissive: 0xffffff, emissiveIntensity: 0.06, toneMapped: false }); this.faceM.userData.own = true;
    this.mesh = new THREE.Mesh(undefined, [this.faceM, sideMat(SIDE_OF[kind] || 'walnut')]); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.pivot.add(this.mesh); inkHull(this.mesh, 0.025);
    this.rz = new Spring(0, 8, 0.2); this.pop = new Spring(1, 14, 0.4); this.drop = new Spring(0, 11, 0.42); this.hv = new Spring(0, 14, 0.5); this.flash = 0; this.on = true; this._delay = 0; this.hover = false;
    this.resize(w, h);
  }
  resize(w, h) {
    const q = (v) => Math.max(0.25, Math.round(v * 16) / 16); w = q(w); h = q(h); if (w === this.w && h === this.h && this.cv) return false; this.w = w; this.h = h;
    this.mesh.geometry = slab(w, h, this.depth, { shape: this.shape, cut: Math.min(w, h) * 0.2, bevel: Math.min(0.04, this.depth * 0.4) });
    this.aw = Math.max(4, Math.round(w * 16)); this.ah = Math.max(4, Math.round(h * 16)); const m = this.mul || texMul(); this.ppu = 16 * m;
    this.cv = document.createElement('canvas'); this.cv.width = this.aw * m; this.cv.height = this.ah * m; this.tex?.dispose(); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.faceM.map = this.tex; this.faceM.emissiveMap = this.tex; this.faceM.needsUpdate = true; return true;
  }
  /** the face: the object's own pixel art (plus pix(S) on top), then text(T) lettering crisp over it */
  paint(pix = null, text = null) {
    const S = new Surf(this.aw, this.ah); const A = this.aw, B = this.ah, k = this.kind, sd = this.seed;
    if (k === 'brass') { brass(S, 0, 0, A, B, { seed: sd, patina: 0.3 }); if (A > 8 && B > 6) S.rect(2, 2, A - 4, B - 4, RAMP.brass, 4); S.bevel(null, { lit: 2, dark: -2 }); /* a polished, clean field under the engraving */ if (B >= 9 && A >= 16) for (const [x, y] of [[1, 1], [A - 4, 1], [1, B - 4], [A - 4, B - 4]]) rivet(S, x, y); }
    else if (k === 'iron') { S.rect(0, 0, A, B, RAMP.iron, (x, y) => 2 + (((x + y * 3 + sd) % 13) === 0 ? 1 : 0)); S.bevel(null, { lit: 2, dark: -2 }); if (B >= 9) for (const [x, y] of [[1, 1], [A - 4, 1], [1, B - 4], [A - 4, B - 4]]) rivet(S, x, y, RAMP.iron); }
    else if (k === 'wax') { S.rect(0, 0, A, B, RAMP.wax, (x, y) => 2 + (((x * 7 + y * 13 + sd) % 11) === 0 ? 1 : 0) - (((x * 5 + y * 3 + sd) % 17) === 0 ? 1 : 0)); S.bevel(null, { lit: 2, dark: -1 }); }
    else if (k === 'leather') leather(S, 0, 0, A, B, { seed: sd, ramp: RAMP.leather, base: 2, stitch: B >= 10 ? 2 : 1 });
    else if (k === 'walnut') { wood(S, 0, 0, A, B, RAMP.walnut, { seed: sd, base: 2, knots: 1, quiet: true }); S.bevel(null, { lit: 2, dark: -2 }); }
    else agedParchment(S, 0, 0, A, B, { seed: sd, torn: 0, tone: 3, calm: 2 });
    pix?.(S, this); const g = this.cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height); g.imageSmoothingEnabled = false; g.drawImage(S.toCanvas(), 0, 0, this.cv.width, this.cv.height);
    this._g = g; text?.(this); this._g = null; this.tex.needsUpdate = true;
  }
  /** crisp lettering at (x, y) units from the centre, cap height in units: engraved (brass / iron), inked (parchment), gilded (wax / leather / wood) */
  letter(str, x = 0, y = 0, cap = 0.3, { color = null, align = 'center', style = STYLE_OF[this.kind] || 'inked', maxW = null } = {}) {
    const g = this._g; if (!g || !str) return 0; str = fixG(str); const k = this.ppu; let px = (cap * k) / 0.6875; g.font = `${px.toFixed(1)}px Alagard`; const mw = (maxW ?? this.w - 0.2) * k; let w = g.measureText(str).width; if (w > mw) { px *= mw / w; g.font = `${px.toFixed(1)}px Alagard`; w = mw; }
    g.textAlign = align; g.textBaseline = 'alphabetic'; const X = (this.w / 2 + x) * k, Y = (this.h / 2 - y) * k + px * 0.6875 * 0.5; g.lineJoin = 'round';
    if (style === 'engraved') { g.lineWidth = px * 0.07; g.strokeStyle = '#0a0602'; g.strokeText(str, X, Y); g.fillStyle = color || '#140a02'; g.fillText(str, X, Y); }
    else if (style === 'gilded') { g.lineWidth = px * 0.2; g.strokeStyle = '#140806'; g.strokeText(str, X, Y + px * 0.04); g.fillStyle = color || '#efc35a'; g.fillText(str, X, Y); g.save(); g.beginPath(); g.rect(0, Y - px * 0.69, this.cv.width, px * 0.2); g.clip(); g.fillStyle = '#fff3b8'; g.fillText(str, X, Y); g.restore(); }
    else { g.lineWidth = px * 0.07; g.strokeStyle = '#0a0604'; g.strokeText(str, X, Y); g.fillStyle = color || '#120a04'; g.fillText(str, X, Y); }
    return w / k;
  }
  enter(delay = 0) { this.on = true; this._delay = delay; this.drop.value = 1; this.drop.vel = 0; this.drop.target = 1; this._in = false; }
  leave() { this.on = false; this.drop.target = 2; this.rz.kick(3 * (Math.random() < 0.5 ? -1 : 1)); }
  hit(k = 1) { this.rz.kick(k * 3 * (Math.random() < 0.5 ? -1 : 1)); this.pop.kick(k * 2); this.flash = 1; }
  update(dt) {
    if (this.on && !this._in) { this._delay -= dt; if (this._delay <= 0) { this._in = true; this.drop.target = 0; this.rz.kick((Math.random() < 0.5 ? -1 : 1) * 2.5); } }
    for (const sp of [this.rz, this.pop, this.drop, this.hv]) sp.update(dt); this.hv.target = this.hover ? 1 : 0; this.flash = Math.max(0, this.flash - dt * 4);
    this.pivot.position.set(0, this.drop.value * 1.2 + this.hv.value * 0.05, this.hv.value * 0.25); this.pivot.rotation.z = this.rz.value * 0.12; this.pivot.scale.setScalar(Math.max(0.05, this.pop.value) * (1 + this.hv.value * 0.04));
    this.faceM.emissiveIntensity = 0.06 + this.flash * 0.3 + this.hv.value * 0.05; this.group.visible = this.on ? this._in !== false || this.drop.value < 0.99 : this.drop.value < 1.9;
  }
  dispose() { this.tex?.dispose(); this.faceM.dispose(); this.group.parent?.remove(this.group); }
}

// ---------------------------------------------------------------- SCRAP TIP: tooltips on torn, pinned parchment
const normLines = (lines) => { const arr = typeof lines === 'string' ? [lines] : Array.isArray(lines) && Array.isArray(lines[0]) && typeof lines[0][0] === 'string' ? [lines] : lines || []; return arr.map((l) => (typeof l === 'string' ? [[l, null]] : l)); };
function wrapPanel(lines, maxW) {
  const out = [];
  for (const l of normLines(lines)) {
    const txt = l.map((r) => String(r[0] ?? '')).join(''); const f = out.length ? 'body' : 'head';
    if (measure(txt, f) <= maxW) { out.push(l); continue; }
    if (l.length > 1 && measure(String(l[0][0]), f) < maxW * 0.6) { out.push([l[0]]); for (const w of wrapText(l.slice(1).map((r) => r[0]).join('').trim(), 'body', maxW)) if (w) out.push([[w, l[1][1]]]); continue; }
    for (const w of wrapText(txt, 'body', maxW)) if (w) out.push([[w, l[0][1]]]);
  }
  return out.slice(0, 8);
}
/** HudTip / PlateTip api: show(lines, x, y, z, { maxW, panels }) / hide() / update(dt) / dispose() / on.
 *  panels: several line-lists, each its own torn scrap (one per keyword), pinned in a loose column, dropping in staggered */
export class ScrapTip {
  constructor(opts = {}) { this.E = eng(); this.opts = opts; this.group = new THREE.Group(); this.group.name = 'scraptip'; this.E?.ui.scene.add(this.group); this.T = []; this.q = []; this.on = false; this.E?.add(this); this._key = ''; }
  show(lines, x, y, z = 9.5, o = {}) {
    const maxW = Math.round((o.maxW || this.opts.maxW || 12) * 15); const panels = (o.panels || [lines]).slice(0, 4).map((p) => wrapPanel(p, maxW)).filter((p) => p.length);
    if (!panels.length) return this.hide(); const key = JSON.stringify(panels); const fresh = key !== this._key || !this.on;
    while (this.T.length < panels.length) { const T = new FloatText(null, { font: 'body', plate: 'scrap', align: 'left', depth: 0.05, lineGap: 2, seed: this.T.length * 17 + 3 }); this.group.add(T.group); this.T.push(T); }
    panels.forEach((p, i) => { this.T[i].set(p, { fonts: p.map((_, j) => (j === 0 && p.length > 1 ? 'head' : 'body')) }); lift(this.T[i].group, 80); });
    const used = this.T.slice(0, panels.length); const gap = 0.08; const totalH = used.reduce((k, T) => k + T.h + gap, -gap); const wMax = Math.max(...used.map((T) => T.w));
    const EW = this.E?.uiW ?? 20, EH = this.E?.uiH ?? 11; const cx = clamp(x, -EW + wMax / 2 + 0.25, EW - wMax / 2 - 0.25); let top = clamp(y + totalH / 2, -EH + totalH + 0.25, EH - 0.25);
    used.forEach((T, i) => { T.place(cx + (i % 2 ? 0.12 : -0.08), top - T.h / 2, z + i * 0.06); top -= T.h + gap; if (fresh) { T.hide(); this.q[i] = 0.02 + i * 0.07; } else this.q[i] = -1; });
    for (let i = panels.length; i < this.T.length; i++) { this.T[i].hide(); this.q[i] = -1; }
    if (fresh) audio.play('paper_rustle', { vol: 0.14, minGap: 120 }); this._key = key; this.on = true;
  }
  hide() { this.on = false; this._key = ''; for (let i = 0; i < this.T.length; i++) { this.T[i].hide(); this.q[i] = -1; } }
  update(dt) { for (let i = 0; i < this.T.length; i++) { if (this.q[i] >= 0) { this.q[i] -= dt; if (this.q[i] < 0 && this.on) this.T[i].show(); } this.T[i].update(dt); } }
  dispose() { this.E?.remove(this); for (const T of this.T) T.dispose(); this.T = []; this.group.parent?.remove(this.group); }
}
export { ScrapTip as PTip };

// ---------------------------------------------------------------- TITLE DROP: cast-gold letters with weight
let CUR = null;
/** a title in cast 3D Alagard (gold; bronze for dread / defeat; silver for a discovery) falls in from above, lands with a
 *  bounce and a swing on its own weight, a small inked parchment scrap with the sub-line drops under it; after the hold,
 *  gravity takes it down out of sight. Resolves when gone. */
export function titleDrop({ title, sub = '', kind = 'chapter', hold = 0.8, y = null } = {}) {
  const E = eng(); if (!E) return Promise.resolve(); CUR?.kill();
  const W = E.uiW, H = E.uiH; const z = 14, kz = (40 - z) / 40; const root = new THREE.Group(); root.name = 'title-drop'; root.scale.setScalar(kz); E.ui.scene.add(root);
  const style = kind === 'defeat' || kind === 'dread' || kind === 'foe' ? 'bronze' : kind === 'arc' ? 'silver' : 'gold'; const long = String(title).length > 18;
  // short titles are cast as real 3D letters; a long chapter line is inked on a hung parchment banner instead (casting a long
  // string's bevelled glyph geometry is too slow for a phone / software GL at battle start)
  let T, FT = null; if (long) { FT = new FloatText([[fixG(title), '#24160c']], { font: String(title).length > 34 ? 'head' : 'title', plate: 'scrap', align: 'center', seed: 11 }); if (FT.w > W * 1.8) FT.set([[fixG(title), '#24160c']], { font: 'head' }); T = FT.group; T.userData.size = [FT.w, FT.h]; FT.show(); }
  else T = cineText(fixG(title), { height: 1.15, depth: 1.8, bevel: 0.22, style, maxW: W * 1.6 }); root.add(T); T.traverse((o) => { if (o.isMesh) { o.renderOrder = 60; } });
  const U = sub ? new FloatText([[fixG(sub), '#24160c']], { font: 'tiny', plate: 'scrap', align: 'center' }) : null; if (U) root.add(U.group);
  const y0 = (y ?? H * 0.32); const th = T.userData.size?.[1] || 1; let py = H + 3, vy = 0, rz = (Math.random() - 0.5) * 0.3, vr = 0, t = 0, landed = 0, falling = false; let res; const done = new Promise((r) => (res = r));
  const sp = new Spring(1, 9, 0.3); audio.play('whoosh_soft', { vol: 0.35, rate: 0.8 });
  const up = { update: (dt) => {
    t += dt; if (!falling) { vy -= 60 * dt; py += vy * dt; if (py <= y0) { if (landed < 3 && Math.abs(vy) > 2) { landed++; if (landed === 1) { audio.play('metal_clang', { vol: 0.32, rate: 0.75 }); E.shake?.(0.08); U?.show(); } vy = -vy * 0.32; vr += vy * 0.02 * (Math.random() < 0.5 ? -1 : 1); } else { vy = 0; } py = Math.max(py, y0); } if (landed && t > hold + 0.5) { falling = true; vy = 2; } }
    else { vy -= 70 * dt; py += vy * dt; if (py < -H - 4) kill(); } // it drops straight out of sight (no tumbling over the hand)
    vr += -rz * 30 * dt - vr * 4 * dt; rz = Math.max(-0.25, Math.min(0.25, rz + vr * dt)); sp.update(dt);
    root.position.set(0, py * kz, z); root.rotation.z = rz; if (falling) root.scale.setScalar(kz * Math.max(0.05, 1 + (py - y0) * 0.04)); const Us = T.userData.U; if (Us?.uSweep) Us.uSweep.value = -2.2 + ((t * 0.7) % 1.6) * 2.8; if (Us?.uShine) Us.uShine.value = 0.5;
    if (U) { U.group.position.set(0.4, -th * 0.5 - 0.5, 0.3); U.update(dt); if (falling) U.hide(); } FT?.update(dt);
  } };
  const kill = () => { E.remove(up); root.parent?.remove(root); T.traverse((o) => { if (o.isMesh && !o.geometry?.userData?.shared) { /* cached geometry is shared */ } }); U?.dispose(); FT?.dispose(); if (CUR?.kill === kill) CUR = null; res(); };
  E.add(up); CUR = { kill, falling: () => falling, drop: () => { if (!falling) { falling = true; vy = 2; } } }; return done;
}
/** a title is hanging on screen (not yet falling away): other floating labels keep clear of it */
export const titleUp = () => !!CUR && !CUR.falling?.();
/** drop the hanging title now (a strike is being counted up where it hangs) */
export const titleClear = () => CUR?.drop?.();

// ---------------------------------------------------------------- TIME RIFT: the time stop, made visible
let SM = null, SE = null;
const shardMat = () => (SM ||= new THREE.MeshStandardMaterial({ color: 0xd8ecff, metalness: 0.35, roughness: 0.05, transparent: true, opacity: 0.4, flatShading: true, toneMapped: false, emissive: 0xffc86a, emissiveIntensity: 0.14, side: THREE.DoubleSide, depthWrite: false }));
const shardEdge = () => (SE ||= new THREE.LineBasicMaterial({ color: 0xffd88a, transparent: true, opacity: 0.95, toneMapped: false }));
export class TimeRift {
  constructor(S) { this.S = S; this.E = S.engine; this.u = this.E.grade?.uniforms || null; this.shards = []; this.root = new THREE.Group(); this.root.name = 'rift-shards'; this.E.ui.scene.add(this.root); this.open = false; this.sealing = false; this.t = 0; this.E.add(this); this.c = new THREE.Vector3(); }
  /** where the tear opens: between the fighters, over their heads (screen uv, y up) */
  center() { const S = this.S; const p = new THREE.Vector3((S.prof.root.position.x + 3.0) * 0.5, 2.3, 0.3).project(S.camera); return [clamp(p.x * 0.5 + 0.5, 0.2, 0.8), clamp(p.y * 0.5 + 0.5, 0.35, 0.8)]; }
  /** the world freezes and cracks: big = the battle's first stop (a hard tear, shards burst, a bass sting); else a quick smaller one */
  crack(big = true) {
    if (!this.u || this.open) return; this.open = true; this.sealing = false; const u = this.u; const [cx, cy] = this.center(); u.uRiftC.value.set(cx, cy); u.uRiftS.value = 1 + Math.random() * 40;
    for (const k of [u.uRift, u.uRiftK, u.uRiftG]) tweens.killTarget(k);
    u.uRift.value = 0.02; tweens.to(u.uRift, { value: big ? 1.0 : 0.55 }, big ? 0.34 : 0.2, { ease: 'outQuad' });
    u.uRiftK.value = big ? 1.5 : 1.0; tweens.to(u.uRiftK, { value: big ? 0.8 : 0.5 }, 0.6, { ease: 'outQuad' });
    u.uRiftG.value = big ? 2.4 : 1.5; tweens.to(u.uRiftG, { value: big ? 0.9 : 0.6 }, 0.7, { ease: 'outQuad' });
    tweens.killTarget(u.uRiftE); u.uRiftE.value = 0; tweens.to(u.uRiftE, { value: 1 }, 0.5, { delay: 0.3, ease: 'inOutQuad' }); // the shatter, then (by ~0.8 s) the cracks retreat to the edges
    audio.play(big ? 'glass_shatter' : 'glass_break', { vol: big ? 0.55 : 0.28, rate: big ? 0.85 : 1.2 }); audio.play('rumble', { vol: big ? 0.8 : 0.3, rate: 0.6 }); if (big) audio.play('implosion', { vol: 0.32, rate: 0.55, delay: 0.04 });
    if (big) { this.E.shake?.(0.3); this.E.hitStop?.(90); this.S.camPunch = Math.max(this.S.camPunch || 0, 0.5); this.E.flash?.(0.16, 0xffe6a8, 0.22); }
    this.E.ndcToUI({ x: cx * 2 - 1, y: cy * 2 - 1 }, this.c); this.spawn(big ? (COARSE ? 7 : 14) : (COARSE ? 3 : 6), big);
  }
  spawn(n, big) {
    for (let i = 0; i < n; i++) {
      const s = this.shards.find((x) => !x.live) || this.make(); const a = Math.random() * Math.PI * 2, sp = (big ? 7 : 4) + Math.random() * (big ? 10 : 5);
      s.live = true; s.p.set(this.c.x, this.c.y, 2 + Math.random() * 7); s.o.copy(s.p); s.v.set(Math.cos(a) * sp, Math.sin(a) * sp * 0.7, (Math.random() - 0.3) * 3); s.w.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 12);
      s.m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); s.s0 = 0.55 + Math.random() * (big ? 0.9 : 0.45); s.m.scale.setScalar(s.s0); s.m.visible = true; s.age = 0;
      const E = this.E, W = E.uiW * 0.9, H = E.uiH * 0.88, ca = Math.cos(a), sa = Math.sin(a) || 1e-3; const r = Math.min(W / Math.max(1e-3, Math.abs(ca)), H / Math.abs(sa)); s.tgt = new THREE.Vector2(clamp(ca * r * (0.86 + Math.random() * 0.14), -W, W), clamp(sa * r * (0.86 + Math.random() * 0.14), -H, H)); // where it will hang: out at the frame's edge
    }
  }
  make() { // a sliver of broken glass: 3-5 sides, thin, faceted, a gold-lit rim
    const pts = []; const k = 3 + ((Math.random() * 3) | 0); for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2 + (Math.random() - 0.5) * 0.8; const r = 0.2 + Math.random() * 0.4; pts.push(new THREE.Vector2(Math.cos(a) * r * 1.5, Math.sin(a) * r * 0.55)); }
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.035, bevelEnabled: false, curveSegments: 1 }); geo.center();
    const m = new THREE.Mesh(geo, shardMat()); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), shardEdge())); m.renderOrder = 30; m.castShadow = false; m.visible = false; this.root.add(m);
    const s = { m, p: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3(), o: new THREE.Vector3(), from: new THREE.Vector3(), live: false, s0: 1 }; this.shards.push(s); return s;
  }
  /** time comes back: the shards fly home along their paths, the cracks close with a gold flash, the shatter plays backwards */
  seal() {
    if (!this.u || !this.open) return Promise.resolve(); this.open = false; this.sealing = true; this.st = 0; const u = this.u;
    for (const s of this.shards) if (s.live) s.from.copy(s.p);
    for (const k of [u.uRift, u.uRiftK, u.uRiftG]) tweens.killTarget(k);
    tweens.to(u.uRift, { value: 0 }, 0.44, { ease: 'inQuad' }); tweens.to(u.uRiftK, { value: 0 }, 0.44, { ease: 'inQuad' }); u.uRiftG.value = Math.max(u.uRiftG.value, 1.2); tweens.to(u.uRiftG, { value: 2.2 }, 0.3, { ease: 'inQuad' }).then(() => tweens.to(u.uRiftG, { value: 0 }, 0.15));
    audio.play('glass_shatter', { vol: 0.42, reverse: true, rate: 1.15 }); audio.play('chime_soft', { vol: 0.35, delay: 0.42 });
    return tweens.wait(0.46);
  }
  update(dt) {
    const rdt = Math.min(dt, 0.05); this.t += rdt; if (this.sealing) this.st += rdt;
    const hide = !!(this.S.dilemmaOn || this.S.choosing || this.S.cine); this.root.visible = !hide; // the zoom-in scenes are not seen through the cracked glass
    if (this.u) { if (hide && this._hid == null && !this.sealing) { this._hid = this.u.uRift.value; this.u.uRift.value = 0; } else if (!hide && this._hid != null) { if (this.open) this.u.uRift.value = this._hid; this._hid = null; } }
    for (const s of this.shards) {
      if (!s.live) continue;
      if (this.sealing) { const k = ease.in(seg(this.st, 0, 0.42)); s.p.lerpVectors(s.from, s.o, k); s.m.rotation.x -= s.w.x * rdt * 0.6; s.m.rotation.y -= s.w.y * rdt * 0.6; s.m.scale.setScalar(s.s0 * (1 - k * 0.9)); if (k >= 1) { s.live = false; s.m.visible = false; } }
      else { const d = Math.exp(-rdt * 4.5); s.v.multiplyScalar(d); s.p.addScaledVector(s.v, rdt); s.age = (s.age || 0) + rdt; if (s.age > 0.3 && s.tgt) { const k = Math.min(1, rdt * 3); s.p.x += (s.tgt.x - s.p.x) * k; s.p.y += (s.tgt.y - s.p.y) * k; } /* then drift out to the edges and hang */ s.w.multiplyScalar(Math.exp(-rdt * 2.6)); s.m.rotation.x += (s.w.x + 0.12) * rdt; s.m.rotation.y += (s.w.y + 0.08) * rdt; s.m.rotation.z += s.w.z * rdt; } // a burst, then they HANG: time has stopped
      const kz = (40 - s.p.z) / 40; s.m.position.set(s.p.x * kz, (s.p.y + Math.sin(this.t * 0.7 + s.o.z * 3) * 0.02) * kz, s.p.z);
    }
    if (this.sealing && this.st > 0.5) this.sealing = false;
  }
  dispose() { this.E.remove(this); if (this.u) { for (const k of [this.u.uRift, this.u.uRiftK, this.u.uRiftG, this.u.uRiftE]) { tweens.killTarget(k); k.value = 0; } } this.root.parent?.remove(this.root); for (const s of this.shards) { s.m.geometry.dispose(); s.m.children[0]?.geometry.dispose(); } this.shards = []; }
}

// ---------------------------------------------------------------- BACKDROP: the room darkens; a tooled leather mat is laid down
export class Backdrop {
  constructor({ dim = 0.8, mat = false } = {}) {
    const E = eng(); this.E = E; const W = E?.uiW ?? 20, H = E?.uiH ?? 11; this.group = new THREE.Group(); this.group.name = 'backdrop'; this.t = 0; this.on = true; this.dim = dim;
    this.dimM = new THREE.Mesh(new THREE.PlaneGeometry(W * 5, H * 5), new THREE.MeshBasicMaterial({ color: 0x0a0608, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); this.dimM.renderOrder = 45; /* over the HUD's own text; the overlay's text draws above it */ this.group.add(this.dimM);
    if (mat) { // a tooled leather mat (gilt fillets, brass corner studs), dropped onto the table with a thump
      this.mat = new Tag({ w: Math.min(W * 1.8, 26), h: Math.min(H * 1.45, 15), kind: 'leather', depth: 0.1 }); this.mat.paint((S) => { const A = S.w, B = S.h; for (const o of [5, 7]) { for (let x = o; x < A - o; x++) { S.set(x, o, RAMP.gold, 4); S.set(x, B - 1 - o, RAMP.gold, 2); } for (let y = o; y < B - o; y++) { S.set(o, y, RAMP.gold, 3); S.set(A - 1 - o, y, RAMP.gold, 2); } } for (const [x, y] of [[2, 2], [A - 5, 2], [2, B - 5], [A - 5, B - 5]]) rivet(S, x, y, RAMP.gold); });
      this.mat.group.position.z = -0.4; this.mat.group.rotation.x = -0.05; this.group.add(this.mat.group); this.mat.enter(0.02); audio.play('book_close', { vol: 0.3, delay: 0.16 });
    }
  }
  leave() { this.on = false; this.lt = 0; this.mat?.leave(); }
  update(dt) { this.t += dt; if (!this.on) this.lt += dt; this.dimM.material.opacity = this.dim * ease.out(seg(this.t, 0, 0.25)) * (this.on ? 1 : 1 - seg(this.lt, 0, 0.25)); this.mat?.update(dt); }
  get gone() { return !this.on && (this.lt || 0) > 0.3; }
  dispose() { this.dimM.geometry.dispose(); this.dimM.material.dispose(); this.mat?.dispose(); this.group.parent?.remove(this.group); }
}
