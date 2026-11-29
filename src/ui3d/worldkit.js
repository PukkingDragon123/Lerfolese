// PERSONA KIT (UI remake, pass 2): our look (Greek gold / ivory / ink, Alagard, old-book restraint) with Persona MOTION:
// snappy angular entrances, slanted layered plates, bold cut-ins, camera punches, overshoot easing, staggered reveals.
//   SlantPlate  a physical slanted slab (bevelled, gold sides, thin ink outline) with a hi-res painted face and an offset
//               accent slab behind it that lags on entry (the layered cut-in look)
//   cutIn()     a full-width slanted banner cut-in (turns, victory / defeat, chapters); small: a quick strip
//   PTip        compact tooltips: stacked slanted ink panels, names in gold, small Alagard, staggered entrance
//   TimeRift    the battle's time stop: the frame cracks like glass (grade shader, engine.js) and 3D glass shards hang in
//               the frozen air; seal() rewinds it (the shards fly back, the cracks close, the sound plays backwards)
//   Backdrop    slanted ink / gold bands behind an overlay (spoils, deck, reward)
//   pushBack()  the browser / Android Back button closes the top overlay
import * as THREE from 'three';
import { FloatText, paintSlant, PLATE, uiTexel } from './floatlabel.js';
import { measure, wrapText, hiCanvas, hiK, inkHull } from './craft.js';
import { Spring, tweens } from '../core/tween.js';
import { audio } from '../core/audio.js';

const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const eng = () => window.__game?.engine;
export const ease = { out: (t) => 1 - Math.pow(1 - t, 3), in: (t) => t * t * t, back: (t, s = 1.7) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2)) };
export const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- Back button: a stack of overlay closers
const BACK = { stack: [], skip: 0, on: false };
/** register an overlay closer for the browser / Android Back button; returns release() to call when it closes normally */
export function pushBack(fn) {
  if (typeof history === 'undefined' || !history.pushState) return () => {};
  if (!BACK.on) { BACK.on = true; addEventListener('popstate', () => { if (BACK.skip > 0) { BACK.skip--; return; } const f = BACK.stack.pop(); if (f) try { f(); } catch (e) { console.warn('back', e); } }); }
  BACK.stack.push(fn); try { history.pushState({ lf: BACK.stack.length }, ''); } catch (e) { /* sandboxed */ }
  return () => { const i = BACK.stack.indexOf(fn); if (i < 0) return; BACK.stack.splice(i, 1); BACK.skip++; try { history.back(); } catch (e) { BACK.skip--; } };
}

// ---------------------------------------------------------------- SLANT PLATE: the physical Persona plate
const GEO = new Map();
const q16 = (v) => Math.max(0.25, Math.round(v * 16) / 16);
export function slantGeo(w, h, d = 0.12, skew = 0.3, bev = 0.03) {
  const key = `${w}|${h}|${d}|${skew.toFixed(3)}|${bev}`; let g = GEO.get(key); if (g) return g;
  const s = new THREE.Shape(); s.moveTo(-w / 2 - skew / 2, -h / 2); s.lineTo(w / 2 - skew / 2, -h / 2); s.lineTo(w / 2 + skew / 2, h / 2); s.lineTo(-w / 2 + skew / 2, h / 2); s.closePath();
  g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 1, steps: 1, curveSegments: 1 }); g.translate(0, 0, -d);
  const uv = g.attributes.uv, pos = g.attributes.position, x0 = -w / 2 - skew / 2, X = w + skew; for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - x0) / X, (pos.getY(i) + h / 2) / h);
  g.userData.shared = true; GEO.set(key, g); return g;
}
let SIDE = null; export const goldSide = () => (SIDE ||= new THREE.MeshStandardMaterial({ color: 0xc8963c, metalness: 0.55, roughness: 0.32, flatShading: true, toneMapped: false, emissive: 0x4a2c08, emissiveIntensity: 0.55 }));
const ACC = new Map(); export const accMat = (c) => { let m = ACC.get(c); if (!m) { m = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.4, toneMapped: false }); ACC.set(c, m); } return m; };
export class SlantPlate {
  constructor({ w = 4, h = 1, kind = 'ink', accent = null, depth = 0.12, skew = null, ink = true, accOff = [0.16, -0.13] } = {}) {
    this.group = new THREE.Group(); this.pivot = new THREE.Group(); this.group.add(this.pivot); this.kind = kind; this.accent = accent ?? (PLATE[kind] || PLATE.ink).acc; this.depth = depth; this.skew0 = skew; this.accOff = accOff;
    this.faceM = new THREE.MeshLambertMaterial({ emissive: 0xffffff, emissiveIntensity: 0.45, toneMapped: false }); this.faceM.userData.own = true;
    this.face = new THREE.Mesh(undefined, [this.faceM, goldSide()]); this.face.castShadow = true; this.acc = new THREE.Mesh(undefined, accMat(this.accent)); this.acc.castShadow = false;
    this.pivot.add(this.acc, this.face); if (ink) inkHull(this.face, 0.025);
    this.inS = new Spring(1, 15, 0.5); this.accS = new Spring(1, 10, 0.62); this.hv = new Spring(0, 14, 0.5); this.shake = new Spring(0, 34, 0.22); this.flash = 0; this.hover = false; this.on = true; this._delay = 0;
    this.resize(w, h);
  }
  get px() { return this._px; }
  resize(w, h) {
    w = q16(w); h = q16(h); if (w === this.w && h === this.h && this.cv) return false; this.w = w; this.h = h; const sk = (this.skew = this.skew0 ?? Math.min(h * 0.42, 0.55));
    this.face.geometry = slantGeo(w, h, this.depth, sk); this.acc.geometry = slantGeo(w, h, this.depth * 0.6, sk, 0); this.acc.position.set(this.accOff[0], this.accOff[1], -this.depth * 0.9);
    const px = (this._px = 1 / Math.max(0.005, uiTexel())); const K = Math.min(COARSE ? 3 : 4, hiK()); const W = Math.max(8, Math.round((w + sk) * px)), H = Math.max(6, Math.round(h * px));
    if (!this.cv || this.cv.userData.lw !== W || this.cv.userData.lh !== H) { this.cv = hiCanvas(W, H, K); this.tex?.dispose(); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.faceM.map = this.tex; this.faceM.emissiveMap = this.tex; this.faceM.needsUpdate = true; }
    this.Wpx = W; this.Hpx = H; return true;
  }
  /** repaint the face: the slanted plate, then fn(g, W, H, plate) on top (layout px; x of the left edge at row y = skewAt(y)) */
  paint(fn) { const g = this.cv.getContext('2d'); g.clearRect(0, 0, this.Wpx, this.Hpx); paintSlant(g, this.Wpx, this.Hpx, this.kind, { skew: this.skew * this._px }); fn?.(g, this.Wpx, this.Hpx, this); this.tex.needsUpdate = true; }
  skewAt(y) { return this.skew * this._px * (1 - y / this.Hpx); }
  enter(delay = 0) { this.inS.value = 0; this.accS.value = 0; this.inS.vel = this.accS.vel = 0; this.inS.target = this.accS.target = 0; this._delay = delay; this.on = true; this.group.visible = true; }
  leave() { this.on = false; this.inS.target = 0; this.accS.target = 0; }
  hit(k = 1) { this.shake.kick(k * 9); this.flash = 1; }
  update(dt) {
    if (this._delay > 0) this._delay -= dt; else if (this.on) { this.inS.target = 1; this.accS.target = 1; }
    this.inS.update(dt); this.accS.update(dt); this.hv.target = this.hover ? 1 : 0; this.hv.update(dt); this.shake.update(dt); this.flash = Math.max(0, this.flash - dt * 5);
    const u = this.inS.value, a = this.accS.value, h = this.hv.value; const uc = Math.min(1, Math.max(0, u));
    this.pivot.scale.set(Math.max(0.001, u) * (1 + h * 0.05), 0.85 + 0.15 * Math.min(1.1, Math.max(0, u)) + h * 0.05, 1);
    this.pivot.position.set(-(1 - uc) * this.w * 0.4 + this.shake.value * 0.07, h * 0.06, h * 0.3); this.pivot.rotation.z = (1 - uc) * 0.1;
    this.acc.position.x = this.accOff[0] - (1 - Math.min(1, Math.max(0, a))) * this.w * 0.5 + h * 0.08; this.acc.position.y = this.accOff[1] * (1 + h * 0.7);
    this.faceM.emissiveIntensity = 0.45 + this.flash * 0.9 + h * 0.12; this.group.visible = this.on || u > 0.02;
  }
  dispose() { this.tex?.dispose(); this.faceM.dispose(); this.group.parent?.remove(this.group); }
}

// ---------------------------------------------------------------- slanted bands (cut-ins, backdrops)
const BAND = new Map();
export function bandTex(kind) { let t = BAND.get(kind); if (t) return t; const W = 720, H = 44; const c = hiCanvas(W, H, 2); paintSlant(c.getContext('2d'), W, H, kind, { skew: 18 }); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; BAND.set(kind, t); return t; }
const flatMat = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false, ...o });
const onTop = (X, ro) => X.group.traverse((o) => { if (o.isMesh) { o.renderOrder = ro + (o === X.faceM ? 3 : o === X.sideM ? 2 : o === X.plateM ? 1 : 0); o.material.depthTest = false; } });

// ---------------------------------------------------------------- CUT-IN: the Persona banner
const TONES = { player: ['ink', 'steel', '#f4ead4'], foe: ['ink', 'blood', '#f4ead4'], victory: ['gold', 'ink', '#1a1018'], defeat: ['blood', 'ink', '#f4ead4'], dread: ['blood', 'ink', '#ffe0d0'], chapter: ['ink', 'gold', '#f0cf7a'], arc: ['violet', 'gold', '#f2e2ff'] };
let CUR = null;
/** a bold slanted banner slams across (bands from both sides, the title shoots in, a gold sub-tag snaps under it), holds
 *  with streaking speed lines, then shears off. Resolves when gone. small: a slim strip high on the screen (turn cues). */
export function cutIn({ title, sub = '', kind = 'chapter', hold = 0.6, small = false, y = null } = {}) {
  const E = eng(); if (!E) return Promise.resolve(); CUR?.kill();
  const W = E.uiW, H = E.uiH; const [k1, k2, tc] = TONES[kind] || TONES.chapter;
  const root = new THREE.Group(); root.name = 'cut-in'; const z = 15, kz = (40 - z) / 40; const cy = y ?? (small ? H * 0.5 : H * 0.14); root.position.set(0, cy * kz, z); root.scale.setScalar(kz); E.ui.scene.add(root);
  const rot = new THREE.Group(); rot.rotation.z = small ? -0.05 : -0.09; root.add(rot);
  const bh = small ? 1.0 : 1.65, span = W * 2.9; const own = [];
  const mk = (geo, mat, ro) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = ro; m.frustumCulled = false; rot.add(m); own.push(m); return m; };
  const acc = mk(new THREE.PlaneGeometry(span, bh * 1.24), flatMat({ map: bandTex(k2) }), 90); acc.rotation.z = -0.035;
  const main = mk(new THREE.PlaneGeometry(span, bh), flatMat({ map: bandTex(k1) }), 91);
  const rule = mk(new THREE.PlaneGeometry(span, 0.07), flatMat({ color: 0xe2b553 }), 92), rule2 = mk(new THREE.PlaneGeometry(span, 0.04), flatMat({ color: 0xf1e8d4, opacity: 0.85 }), 92);
  const sliver = mk(new THREE.PlaneGeometry(span, 0.16), flatMat({ color: kind === 'foe' || kind === 'defeat' || kind === 'dread' ? 0xa3262a : 0xe2b553, opacity: 0.95 }), 89); sliver.rotation.z = 0.07; // a crossing sliver at its own angle (layered stripes)
  const lines = []; for (let i = 0; i < (COARSE ? 3 : 5); i++) { const l = mk(new THREE.PlaneGeometry(6 + Math.random() * 10, 0.018), flatMat({ color: i % 2 ? 0xf1e8d4 : 0xe2b553, opacity: 0.4 }), 93); l.userData = { y: (Math.random() - 0.5) * bh * 0.8, v: 30 + Math.random() * 30, x: Math.random() * span }; l.visible = false; lines.push(l); }
  const long = String(title).length > 20; const T = new FloatText([[String(title), tc]], { font: small || long ? 'head' : 'title', align: 'center', lighten: false, italic: 0.16, depth: 0.1 }); rot.add(T.group); onTop(T, 95);
  const fit = Math.min(small ? 1.25 : 1.15, (W * 1.7) / Math.max(1, T.w)); T.group.scale.setScalar(fit);
  const U = sub ? new FloatText([[String(sub), '#1a1018']], { font: 'tiny', plate: 'gold', align: 'center', accent: kind === 'foe' || kind === 'defeat' || kind === 'dread' ? '#7a1418' : '#120c12' }) : null; if (U) { rot.add(U.group); onTop(U, 99); }
  audio.play('transition_whoosh', { vol: small ? 0.3 : 0.5, rate: small ? 1.4 : 1.1 }); let landed = false;
  let t = 0; const t1 = (small ? 0.2 : 0.3) + hold; let res; const done = new Promise((r) => (res = r));
  const up = { update: (dt) => {
    t += dt; const a = seg(t, 0, 0.2), b = seg(t, 0.03, 0.22), c = seg(t, 0.08, 0.3), o = ease.in(seg(t, t1, t1 + 0.2));
    main.position.x = -span * (1 - ease.back(b, 0.9)) + span * o; acc.position.set(span * (1 - ease.back(a, 0.9)) - span * o, -0.2, -0.01);
    rule.position.set(-span * (1 - ease.out(c)) + span * o, bh / 2 + 0.13, 0); rule2.position.set(span * (1 - ease.out(c)) - span * o, -bh / 2 - 0.11, 0); sliver.position.set(span * (1 - ease.out(seg(t, 0.05, 0.25))) - span * o, -bh * 0.1, -0.02);
    for (const l of lines) { l.visible = b > 0.6 && o < 0.6; l.position.set(((l.userData.x + t * l.userData.v) % span) - span / 2, l.userData.y, 0.01); }
    if (t > 0.07) T.show(); T.group.position.set(W * 1.4 * (1 - ease.back(c, 1.5)) - t * 0.28 - W * 2.2 * o, small ? 0.02 : 0.12, 0.2); T.update(dt);
    if (U) { if (t > 0.22 && o < 0.3) U.show(); if (o > 0.3) U.hide(); U.group.position.set(W * 0.34 - t * 0.12 - W * 2 * o, -bh / 2 + 0.02, 0.3); U.update(dt); }
    if (!landed && b >= 1) { landed = true; audio.play(kind === 'victory' || kind === 'defeat' ? 'stamp' : 'card_snap', { vol: small ? 0.25 : 0.45, rate: small ? 1.3 : 0.9 }); if (!small) E.shake?.(0.1); }
    if (t > t1 + 0.24) kill();
  } };
  const kill = () => { E.remove(up); root.parent?.remove(root); for (const m of own) { m.geometry.dispose(); m.material.dispose(); } T.dispose(); U?.dispose(); if (CUR?.kill === kill) CUR = null; res(); };
  E.add(up); CUR = { kill }; return done;
}

// ---------------------------------------------------------------- PTIP: compact Persona tooltips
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
 *  panels: several line-lists, each its own slanted plate (one per keyword), cascading down with a stagger */
export class PTip {
  constructor(opts = {}) { this.E = eng(); this.opts = opts; this.group = new THREE.Group(); this.group.name = 'ptip'; this.E?.ui.scene.add(this.group); this.T = []; this.q = []; this.on = false; this.E?.add(this); this._key = ''; }
  show(lines, x, y, z = 9.5, o = {}) {
    const maxW = Math.round((o.maxW || this.opts.maxW || 12) * 15); const panels = (o.panels || [lines]).slice(0, 4).map((p) => wrapPanel(p, maxW)).filter((p) => p.length);
    if (!panels.length) return this.hide(); const key = JSON.stringify(panels); const fresh = key !== this._key || !this.on;
    while (this.T.length < panels.length) { const T = new FloatText(null, { font: 'body', plate: 'ink', align: 'left', depth: 0.05, lineGap: 2 }); this.group.add(T.group); this.T.push(T); }
    panels.forEach((p, i) => this.T[i].set(p, { fonts: p.map((_, j) => (j === 0 && p.length > 1 ? 'head' : 'body')) }));
    const used = this.T.slice(0, panels.length); const gap = 0.1, step = 0.28; const totalH = used.reduce((k, T) => k + T.h + gap, -gap); const wMax = Math.max(...used.map((T, i) => T.w + i * step));
    const EW = this.E?.uiW ?? 20, EH = this.E?.uiH ?? 11; const x0 = clamp(x - wMax / 2, -EW + 0.25, EW - wMax - 0.25); let top = clamp(y + totalH / 2, -EH + totalH + 0.25, EH - 0.25);
    used.forEach((T, i) => { T.place(x0 + i * step + T.w / 2, top - T.h / 2, z + i * 0.06); top -= T.h + gap; if (fresh) { T.hide(); this.q[i] = 0.02 + i * 0.055; } else this.q[i] = -1; });
    for (let i = panels.length; i < this.T.length; i++) { this.T[i].hide(); this.q[i] = -1; }
    if (fresh) audio.play('card_snap', { vol: 0.1, rate: 1.8, minGap: 90 }); this._key = key; this.on = true;
  }
  hide() { this.on = false; this._key = ''; for (let i = 0; i < this.T.length; i++) { this.T[i].hide(); this.q[i] = -1; } }
  update(dt) { for (let i = 0; i < this.T.length; i++) { if (this.q[i] >= 0) { this.q[i] -= dt; if (this.q[i] < 0 && this.on) this.T[i].show(); } this.T[i].update(dt); } }
  dispose() { this.E?.remove(this); for (const T of this.T) T.dispose(); this.T = []; this.group.parent?.remove(this.group); }
}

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
    audio.play(big ? 'glass_shatter' : 'glass_break', { vol: big ? 0.55 : 0.28, rate: big ? 0.85 : 1.2 }); audio.play('rumble', { vol: big ? 0.8 : 0.3, rate: 0.6 }); if (big) audio.play('implosion', { vol: 0.32, rate: 0.55, delay: 0.04 });
    if (big) { this.E.shake?.(0.3); this.E.hitStop?.(90); this.S.camPunch = Math.max(this.S.camPunch || 0, 0.5); this.E.flash?.(0.16, 0xffe6a8, 0.22); }
    this.E.ndcToUI({ x: cx * 2 - 1, y: cy * 2 - 1 }, this.c); this.spawn(big ? (COARSE ? 7 : 14) : (COARSE ? 3 : 6), big);
  }
  spawn(n, big) {
    for (let i = 0; i < n; i++) {
      const s = this.shards.find((x) => !x.live) || this.make(); const a = Math.random() * Math.PI * 2, sp = (big ? 7 : 4) + Math.random() * (big ? 10 : 5);
      s.live = true; s.p.set(this.c.x, this.c.y, 2 + Math.random() * 7); s.o.copy(s.p); s.v.set(Math.cos(a) * sp, Math.sin(a) * sp * 0.7, (Math.random() - 0.3) * 3); s.w.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 12);
      s.m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); s.s0 = 0.55 + Math.random() * (big ? 0.9 : 0.45); s.m.scale.setScalar(s.s0); s.m.visible = true;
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
      else { const d = Math.exp(-rdt * 4.5); s.v.multiplyScalar(d); s.p.addScaledVector(s.v, rdt); s.w.multiplyScalar(Math.exp(-rdt * 2.6)); s.m.rotation.x += (s.w.x + 0.12) * rdt; s.m.rotation.y += (s.w.y + 0.08) * rdt; s.m.rotation.z += s.w.z * rdt; } // a burst, then they HANG: time has stopped
      const kz = (40 - s.p.z) / 40; s.m.position.set(s.p.x * kz, (s.p.y + Math.sin(this.t * 0.7 + s.o.z * 3) * 0.02) * kz, s.p.z);
    }
    if (this.sealing && this.st > 0.5) this.sealing = false;
  }
  dispose() { this.E.remove(this); if (this.u) { for (const k of [this.u.uRift, this.u.uRiftK, this.u.uRiftG]) { tweens.killTarget(k); k.value = 0; } } this.root.parent?.remove(this.root); for (const s of this.shards) { s.m.geometry.dispose(); s.m.children[0]?.geometry.dispose(); } this.shards = []; }
}

// ---------------------------------------------------------------- BACKDROP: slanted bands behind an overlay
export class Backdrop {
  constructor({ dim = 0.84, tone = 'ink', accent = 'gold', main = true } = {}) {
    const E = eng(); this.E = E; const W = E?.uiW ?? 20, H = E?.uiH ?? 11; this.group = new THREE.Group(); this.group.name = 'backdrop'; this.own = []; this.t = 0; this.on = true; this.W = W; this.H = H;
    const mk = (geo, mat, ro) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = ro; m.frustumCulled = false; this.group.add(m); this.own.push(m); return m; };
    this.dimM = mk(new THREE.PlaneGeometry(W * 5, H * 5), new THREE.MeshBasicMaterial({ color: 0x0a0710, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), -5); this.dim = dim;
    this.bands = [[tone, H * 0.9, -0.42, -H * 0.15, 0], [accent, H * 0.12, -0.42, H * 0.42, 0.04], ['blood', H * 0.07, -0.42, -H * 0.78, 0.08], [accent, H * 0.05, -0.42, H * 0.62, 0.12]].slice(main ? 0 : 1).map(([k, h, a, y, d], i) => { const m = mk(new THREE.PlaneGeometry(W * 4, h), new THREE.MeshBasicMaterial({ map: bandTex(k), transparent: true, opacity: i ? 0.95 : 0.86, depthWrite: false, toneMapped: false }), -4 + i); m.rotation.z = a; m.userData = { y, d, dir: i % 2 ? 1 : -1 }; m.position.z = 0.01 * i; return m; });
  }
  leave() { this.on = false; this.t = Math.min(this.t, 0.4); this.lt = 0; }
  update(dt) {
    this.t += Math.min(dt, 0.05); const W = this.W; const out = this.on ? 0 : ease.in(seg((this.lt = (this.lt || 0) + dt), 0, 0.22));
    this.dimM.material.opacity = this.dim * ease.out(seg(this.t, 0, 0.18)) * (1 - out);
    for (const m of this.bands) { const u = ease.back(seg(this.t, m.userData.d, m.userData.d + 0.26), 0.8); m.position.x = m.userData.dir * W * 4 * (1 - u) - m.userData.dir * W * 4 * out + Math.sin(this.t * 0.4 + m.userData.d * 9) * 0.15; m.position.y = m.userData.y; }
  }
  get gone() { return !this.on && (this.lt || 0) > 0.24; }
  dispose() { for (const m of this.own) { m.geometry.dispose(); m.material.dispose(); } this.group.parent?.remove(this.group); }
}
