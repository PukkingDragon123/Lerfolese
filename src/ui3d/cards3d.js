// Cards as flat 2D PIXEL-ART SPRITES (user 2026-12-07: "it's a 2D model, pixel art"; no thickness, spines, page
// blocks or levitating books). Each card is ONE textured quad: its face painted pixel by pixel on the 120 x 168 art grid
// (gfx/cardpixels.js: an aged paper sheet for a common, a folio page in a drawn leather binding for an uncommon, a
// grimoire leaf with gilt corners, gems and runes for a rare, a gilded arcane frame on indigo vellum for a spell) and
// lettered in high-resolution Alagard (gfx/cardart.js); its reverse is the same sprite's back. The picture window shows
// the card's LIVING scene (gfx/cardscene.js) rendered AS PIXEL ART in the face shader: box-filtered to the art grid, a
// thin ink line where a dark shape meets a lighter one, quantized through a 4x4 ordered dither, an inked vignette.
// Motion stays physical: spring position, velocity tilt, hover lift, drag, flick, a flip as it is dealt, the play burn.
import * as THREE from 'three';
import { renderCardFace, renderCardBack, renderFormBack, PIC_WIN } from '../gfx/cardart.js';
import { canvasTexture } from './kit.js';
import { Spring, Spring3 } from '../core/tween.js';
import { computeMove, flatten, baseOf } from '../game/combos.js';
import { BASICS, cardRarity } from '../game/data/cards.js';
import { makeMotes, tickMagic, playBurst, hoverSfx } from './cardmagic.js';
import { audio } from '../core/audio.js';

export const CARD_W = 3.0, CARD_H = 4.2;
const COARSE_H = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const PIC_K = COARSE_H ? 1.5 : 2; // picture cells per art cell: the illustration is pixelled finer than the frame so it can hold real detail
const pixTex = (c) => { const t = canvasTexture(c); t.magFilter = THREE.NearestFilter; return t; }; // whole crisp blocks up close
const texCache = new Map();
const tex = (c) => { if (!texCache.has(c)) texCache.set(c, pixTex(c)); return texCache.get(c); };
function faceTex(card, move, live = null) { return tex(renderCardFace(card, move, live)); } // (the face carries its own static pixel-art picture)
let backTex = null; export function cardBackTex() { if (!backTex) backTex = pixTex(renderCardBack()); return backTex; }
const formBackTex = (form) => tex(renderFormBack(form));
const masks = new WeakMap(); // a face canvas's shader mask (gilt glint, script / rune order, stars, motion classes)
const unders = new WeakMap(); // the scene behind a face's bobbing subject
function underOf(c) { const a = c?.userData?.under; if (!a) return BLANK; let t = unders.get(a); if (!t) { t = pixTex(a); unders.set(a, t); } return t; }
function maskOf(c) { const a = c?.userData?.mask; if (!a) return NOMASK; let m = masks.get(a); if (!m) { m = new THREE.DataTexture(a, 120, 168, THREE.RGBAFormat); m.magFilter = m.minFilter = THREE.NearestFilter; m.flipY = false; m.generateMipmaps = false; m.needsUpdate = true; masks.set(a, m); } return m; }
const rectOf = (W) => new THREE.Vector4(W.x / 120, 1 - (W.y + W.h) / 168, (W.x + W.w) / 120, 1 - W.y / 168);

// ---------------------------------------------------------------- the sprite shader
// Unlit: the painted face at TRUE colour, crisp (4-tap supersampled so the Alagard stays sharp when small); the
// reverse shows the back sprite inside the same silhouette. The enchantment reads the face's mask: gold leaf glints
// pixel by pixel as the card tilts, folio script writes itself in, grimoire runes pulse and crawl, spell stars breathe,
// a light sweeps the gilt on hover, and a played card burns away cell by cell into gold.
const FACE_VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const FACE_FS = `uniform sampler2D map, pic, bmap, mask, under; uniform vec3 diffuse; uniform vec4 picRect, mg; uniform vec2 picCells; uniform float picK, time, flare, hasUnder, bobP; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float bay(vec2 p){ p = mod(p, 4.0); vec2 a = mod(p, 2.0), b = floor(p / 2.0); return (mod(a.x * 2.0 + a.y * 3.0, 4.0) * 4.0 + mod(b.x * 2.0 + b.y * 3.0, 4.0) + 0.5) / 16.0 - 0.5; }
  float lum(vec3 c){ return dot(c, vec3(0.3, 0.59, 0.11)); }
  vec3 srgb(vec3 c){ return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
  vec4 face4(vec2 uv, vec2 dx, vec2 dy){ return (texture2D(map, uv + dx * 0.5 + dy * 1.5, -1.0) + texture2D(map, uv - dx * 1.5 + dy * 0.5, -1.0) + texture2D(map, uv - dx * 0.5 - dy * 1.5, -1.0) + texture2D(map, uv + dx * 1.5 - dy * 0.5, -1.0)) * 0.25; }
  float animA(vec2 ct){ return floor(texture2D(mask, (ct + 0.5) / vec2(120.0, 168.0)).a * 255.0 + 0.5); }
  // the living picture (mask alpha classes, gfx/cardart.js animMask): every change is stepped, so it stays pixel art
  vec3 animate(vec3 c, float k, vec2 p){ float hp = h21(p);
    if (k < 0.5) return c;
    if (k < 1.5) { float tw = 0.5 + 0.5 * sin(time * (1.1 + hp * 2.3) + hp * 40.0); tw = floor(tw * 4.0) / 4.0; return c * (0.4 + 0.95 * tw) + vec3(0.9, 0.93, 1.0) * step(0.99, tw) * 0.35; } // stars twinkle
    if (k < 2.5) { float w = sin(p.x * 0.42 - time * 1.8 + sin(p.y * 1.3 + time * 0.7) * 1.6); float sp = step(0.988, h21(p + floor(time * 3.0) * 7.13)); return c * (w > 0.8 ? 1.3 : w > 0.35 ? 1.1 : 0.94) + vec3(0.8, 0.92, 1.0) * sp * 0.5; } // glints run over water
    if (k < 3.5) { float b = 0.5 + 0.5 * sin(p.y * 0.9 + time * 11.0 + p.x * 0.7) * 0.7 + 0.15 * h21(vec2(p.x, floor(time * 9.0))); return c * (floor((0.74 + 0.5 * b) * 4.0) / 4.0); } // flame flickers and licks up
    if (k < 4.5) { float m = 0.5 + 0.5 * sin(time * 2.4 - (p.x + p.y) * 0.22); m = floor(m * 4.0) / 4.0; return c * (0.8 + 0.45 * m); } // magic pulses along itself
    if (k < 5.5) { float w = sin(p.x * 0.16 - time * 1.5 + p.y * 0.07); return c * (w > 0.78 ? 1.2 : w > 0.45 ? 1.08 : 1.0); } // wind waves through grass and leaves
    float n = 0.5 + 0.5 * sin(time * 0.55 + p.x * 0.07 - p.y * 0.05); return c * (0.88 + 0.2 * floor(n * 3.0) / 3.0); } // nebulae breathe
  vec3 cellOf(vec2 cq){ vec2 qc = (clamp(cq, vec2(0.0), picCells - 1.0) + 0.5) / picCells; vec2 o = 0.25 / picCells; return srgb((texture2D(pic, qc - o).rgb + texture2D(pic, qc + o).rgb + texture2D(pic, qc + vec2(o.x, -o.y)).rgb + texture2D(pic, qc + vec2(-o.x, o.y)).rgb) * 0.25); }
  void main(){ vec2 cell = floor(vUv * vec2(120.0, 168.0)); float hc = h21(cell); float th = hc * 0.42 + (1.0 - vUv.y) * 0.58; // (mg.w: the play dissolve, top cells first)
    if (mg.w > 0.0 && mg.w > th + 0.14) discard;
    vec2 q = (vUv - picRect.xy) / (picRect.zw - picRect.xy); bool win = q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0;
    if (!gl_FrontFacing) { if (texture2D(map, vUv).a < 0.5 && !win) discard; vec3 b = texture2D(bmap, vec2(1.0 - vUv.x, vUv.y)).rgb * diffuse; if (mg.w > 0.0) b = mix(b, vec3(1.0, 0.86, 0.5), clamp((mg.w - th) * 9.0, 0.0, 1.0)); gl_FragColor = vec4(b, 1.0);
      #include <colorspace_fragment>
      return; }
    vec2 dx = dFdx(vUv) * 0.25, dy = dFdy(vUv) * 0.25; vec4 t = face4(vUv, dx, dy);
    if (win && t.a > 0.5) { vec2 ct = vec2(cell.x, 167.0 - cell.y); float a0 = animA(ct), k = mod(a0, 128.0) / 16.0;
      if (hasUnder > 0.5) { float o = clamp(floor(sin(time * 1.6 + bobP) * 1.45 + 0.5), -1.0, 1.0); float as = animA(ct - vec2(0.0, o)); // a floating subject bobs a whole pixel
        if (as >= 128.0) { t = face4(vUv + vec2(0.0, o / 168.0), dx, dy); k = mod(as, 128.0) / 16.0; } else if (a0 >= 128.0) { t = vec4(texture2D(under, q).rgb, 1.0); k = 0.0; } }
      t.rgb = animate(t.rgb, floor(k + 0.5), ct); }
    if (t.a < 0.5 && win) { // the living picture, as pixel art on its own cell grid
      vec2 cq = floor(q * picCells); vec3 p = cellOf(cq); float l = lum(p);
      float e = max(max(lum(cellOf(cq + vec2(1.0, 0.0))), lum(cellOf(cq - vec2(1.0, 0.0)))), max(lum(cellOf(cq + vec2(0.0, 1.0))), lum(cellOf(cq - vec2(0.0, 1.0))))) - l;
      p = max(vec3(l) + (p - vec3(l)) * 1.06, 0.0); p = clamp((p - 0.5) * 1.08 + 0.5, 0.0, 1.0); // clear, rich colour with a painter's contrast
      if (e > 0.24) p = p * 0.3 + vec3(0.035, 0.025, 0.03); // a thin ink line where a dark shape meets a lighter one
      p = clamp(floor(p * 11.0 + 0.5 + bay(cq) * 0.7) / 11.0, 0.0, 1.0); // eleven steps a channel, a light ordered dither (clean clusters, no noise)
      float ec = min(min(cq.x, picCells.x - 1.0 - cq.x), min(cq.y, picCells.y - 1.0 - cq.y));
      p = mix(p, vec3(0.06, 0.04, 0.05), ec < 1.0 ? 0.6 : ec < 2.0 ? 0.36 : ec < 3.0 ? (bay(cq) > 0.0 ? 0.3 : 0.08) : 0.0); // the inked vignette (stepped, pixel-true)
      // while the living scene warms up: an old sepia plate developing (an aged wash with pixel hatching, inked at its edge,
      // a slow sheen sweeping across), never a flat grey slab
      float hy = (cq.y + 0.5) / picCells.y; vec3 ph = mix(vec3(0.27, 0.2, 0.14), vec3(0.5, 0.4, 0.28), hy) * (1.0 - step(2.5, mod(cq.x + cq.y, 4.0)) * 0.12) + (bay(cq) > 0.1 ? 0.02 : 0.0);
      float swp = fract(time * 0.32) * 1.5 - 0.25, band = 1.0 - smoothstep(0.0, 0.1, abs((cq.x + cq.y * 0.6) / (picCells.x + picCells.y * 0.6) - swp)); ph += vec3(0.15, 0.12, 0.07) * band;
      ph = mix(ph, vec3(0.06, 0.04, 0.05), ec < 1.0 ? 0.6 : ec < 2.0 ? 0.36 : 0.0);
      t = vec4(pow(mix(ph, p, picK), vec3(2.2)), 1.0); }
    if (t.a < 0.5) discard; vec3 c = t.rgb * diffuse;
    // ---- the enchantment (mask: R gilt, G path order, B 64 star / 128 script / 255 rune)
    vec3 n = normalize(vN), v = normalize(vV); vec4 mk = texture2D(mask, vec2(vUv.x, 1.0 - vUv.y)); float tw = 0.5 + 0.5 * sin(time * (0.7 + hc * 1.9) + hc * 37.0);
    if (mk.b > 0.15 && mk.b < 0.4) c = c * (0.55 + 0.75 * tw * tw) + vec3(0.9, 0.92, 1.0) * pow(tw, 6.0) * 0.45; // spell stars breathe
    if (mk.r > 0.0) { vec3 gn = normalize(n + vec3(hc - 0.5, h21(cell + 3.7) - 0.5, 0.0) * 1.2); float gs = pow(max(dot(reflect(-v, gn), normalize(vec3(-0.25, 0.55, 1.0))), 0.0), 30.0);
      c += mk.r * vec3(1.0, 0.96, 0.8) * (gs * 1.5 + pow(tw, 8.0) * 0.3); } // gold leaf: a glint per pixel as the card tilts, a slow twinkle
    if (mk.b > 0.4 && mk.b < 0.7) { float w = mg.y - mk.g; if (w > 0.0) { float pl = 0.5 + 0.5 * sin(time * 1.5 - mk.g * 22.0); c = mix(c, mix(vec3(0.74, 0.52, 0.2), vec3(0.98, 0.82, 0.46), pl), 0.95) + vec3(1.0, 0.97, 0.86) * clamp(1.0 - w * 7.0, 0.0, 1.0); } } // folio script writes itself in
    else if (mk.b > 0.7) { float cr = pow(max(0.0, cos(6.2832 * (mk.g * 3.0 - time * 0.08))), 12.0); float gw = max(0.3 + 0.2 * sin(time * 0.9 + mk.g * 6.0), cr) * clamp(mg.y * 1.4, 0.0, 1.0); c = mix(c * 0.45, mix(vec3(0.62, 0.42, 0.16), vec3(1.0, 0.93, 0.7), cr), gw); } // grimoire runes
    if (mg.z > -0.5) { vec2 cu = (cell + 0.5) / vec2(120.0, 168.0); float b = abs(cu.x * 0.8 + (1.0 - cu.y) * 0.6 - mg.z); float band = step(b, 0.03) + step(b, 0.065) * 0.5; c += band * (mk.r * 0.9 + (mk.b > 0.3 ? 0.4 : 0.025)) * vec3(1.0, 0.96, 0.82); } // the hover light sweep
    c = mix(c, vec3(1.0, 0.97, 0.9), flare * 0.72); // a grimoire's page-light as it is played
    if (mg.w > 0.0) c = mix(c, vec3(1.0, 0.86, 0.5) * 1.25, clamp((mg.w - th) * 9.0, 0.0, 1.0)); // cells turn to gold before they go
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;
const BLANK = new THREE.DataTexture(new Uint8Array([140, 120, 84, 255]), 1, 1); BLANK.needsUpdate = true;
const NOMASK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); NOMASK.needsUpdate = true;
const GLOBAL_T = { value: 0 };
/** the sprite material: face `map` (its mask is found from the canvas), reverse `back`; `win` / `cells`: the picture
 *  window (art cells) and its pixel grid (default: the card's own window at one pixel per art cell) */
export function cardFaceMat(map, { back = null, win = PIC_WIN, cells = null } = {}) {
  const im = map?.image; const U = { map: { value: map }, pic: { value: BLANK }, bmap: { value: back || BLANK }, mask: { value: maskOf(im) }, under: { value: underOf(im) }, hasUnder: { value: im?.userData?.under ? 1 : 0 }, bobP: { value: im?.userData?.bob || 0 }, mg: { value: new THREE.Vector4(0, 1, -1, 0) }, flare: { value: 0 }, picRect: { value: rectOf(win) }, picCells: { value: new THREE.Vector2(...(cells || [win.w * PIC_K, win.h * PIC_K])) }, picK: { value: 0 }, diffuse: { value: new THREE.Color(1, 1, 1) }, time: GLOBAL_T };
  const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: FACE_VS, fragmentShader: FACE_FS, toneMapped: false, side: THREE.DoubleSide }); m.name = 'cardFace';
  Object.defineProperty(m, 'map', { get: () => U.map.value, set: (v) => { const i = v?.image; U.map.value = v; U.mask.value = maskOf(i); U.under.value = underOf(i); U.hasUnder.value = i?.userData?.under ? 1 : 0; U.bobP.value = i?.userData?.bob || 0; } }); m.color = U.diffuse.value; return m;
}
const PLANE = new THREE.PlaneGeometry(CARD_W, CARD_H), HIT = new THREE.BoxGeometry(CARD_W, CARD_H, 0.06), HITMAT = new THREE.MeshBasicMaterial({ visible: false });
const kindOf = (card) => (card.type === 'power' ? 'power' : card.type === 'move' ? 'move' : BASICS[card.petrified ? 'stone' : card.id]?.kind || 'matter');

export class Card3D {
  /** card: the card; opts.live false: a still picture (deck views), drawn once and kept */
  constructor(card, opts = {}) {
    this.card = card; this.live = opts.live !== false; this.form = null; this.mv0 = card.type === 'move' ? computeMove(flatten([card])) : null;
    this.mesh = new THREE.Mesh(HIT, HITMAT); this.mesh.userData.card3d = this;
    this.group = new THREE.Group(); this.group.add(this.mesh); this.pivot = new THREE.Group(); this.group.add(this.pivot);
    this.pos = new Spring3(0, -14, 0, 13, 0.62); this.rx = new Spring(0, 12, 0.5); this.ry = new Spring(0, 12, 0.5); this.rz = new Spring(0, 12, 0.5); this.sc = new Spring(1, 16, 0.5); this.flip = new Spring(0, 10, 0.6);
    this.target = { x: 0, y: -14, z: 0, rz: 0, s: 1 }; this.tilt = { x: 0, y: 0 }; this.wob = Math.random() * 10; this.dead = false; this.hot = false; this.T = 0.02;
    this.setFace(card, this.mv0);
  }
  /** (re)dress the card: its form (by rarity, or SPELL for a Move), its face, its living picture */
  setFace(card, move, live = null) {
    const form = cardRarity(card.type === 'move' ? card : card.petrified ? { id: 'stone' } : card); const kind = kindOf(card); const t = faceTex(card, move, live);
    if (form !== this.form || kind !== this.kind) { this.form = form; this.kind = kind; this.front?.dispose(); this.front = cardFaceMat(t, { back: formBackTex(form, kind) }); this.writeT = 0;
      if (!this.face) { this.face = new THREE.Mesh(PLANE, this.front); this.face.raycast = () => {}; this.pivot.add(this.face); } else this.face.material = this.front;
      if (this.motes) { this.pivot.remove(this.motes); this.motes.material.dispose(); } this.lev = 0; this.motes = makeMotes(form, CARD_W, CARD_H); if (this.motes) this.pivot.add(this.motes); }
    if (this.front.map !== t) this.front.map = t;
    const key = card.type === 'move' ? 'mv:' + (move?.key || '') : card.id + (card.petrified ? '!' : ''); if (key !== this.picKey) { this.pic?.release(); this.pic = null; this.picKey = key; } // (no living 3D picture: the illustration is painted on the face)
  }
  refresh(move, live = null) { const c = this.card; const mv = move || (c.type === 'move' ? computeMove(flatten([c])) : null); this.setFace(c, mv, live); }
  showFace(card, move) { this.setFace(card, move); }
  setIcon() {} // (the old live 3D icon: the living picture replaces it)
  update(dt, t) {
    this.pos.setTarget(this.target.x, this.target.y, this.target.z); this.pos.update(dt);
    const vx = this.pos.vx, vy = this.pos.vy; const heavy = this.form === 'grimoire' ? 0.7 : this.form === 'book' ? 0.85 : 1; // (a grimoire leaf is drawn heavier: it sways less)
    this.rx.target = Math.max(-0.35, Math.min(0.35, vy * 0.012 * heavy)) + this.tilt.x; this.ry.target = Math.max(-0.35, Math.min(0.35, -vx * 0.012 * heavy)) + this.tilt.y;
    this.rz.target = this.target.rz + Math.max(-0.4, Math.min(0.4, -vx * 0.01 * heavy));
    this.sc.target = this.target.s; for (const s of [this.rx, this.ry, this.rz, this.sc, this.flip]) s.update(dt);
    this.group.position.set(this.pos.x.value, this.pos.y.value, this.pos.z.value);
    this.group.rotation.set(this.rx.value + Math.sin(t * 1.3 + this.wob) * 0.015, this.ry.value + this.flip.value * Math.PI, this.rz.value + Math.sin(t * 0.9 + this.wob) * 0.01);
    this.group.scale.setScalar(this.sc.value); GLOBAL_T.value = t;
    this.magic(dt, t);
    // the living picture: asked for while the face is up and shown (hidden cards never render)
    if (this.pic) { let vis = this.flip.value < 0.5 && this.pos.y.value > -40; for (let o = this.group; o && vis; o = o.parent) if (!o.visible) vis = false;
      if (vis) { this.pic.request(this.hot, this.live); const tx = this.picOverride || this.pic.tex; if (tx) { if (this.front.uniforms.pic.value !== tx) this.front.uniforms.pic.value = tx; this.front.uniforms.picK.value = Math.min(1, this.front.uniforms.picK.value + dt * 4); } } }
  }
  // THE ENCHANTMENT: the script writes itself in once the face is up; hover sweeps a light across the gilt; a hovered
  // grimoire gathers its motes into an orbit; a played card burns into gold (see cardmagic.js)
  magic(dt, t) {
    const U = this.front.uniforms; const up = this.flip.value < 0.5; if (this.motes) tickMagic();
    if (up && this.writeT < 2) { this.writeT += dt; U.mg.value.y = Math.min(1.3, this.writeT / 1.15); }
    if (this.hot && !this._hot0 && up) this.sweepT = 0; this._hot0 = this.hot;
    if (this.sweepT != null) { this.sweepT += dt; U.mg.value.z = -0.12 + this.sweepT * 2.4; if (this.sweepT > 0.7) { this.sweepT = null; U.mg.value.z = -1; } }
    if (this.motes) { this.lev += ((this.form === 'grimoire' && this.hot && !this.dis ? 1 : 0) - this.lev) * (1 - Math.exp(-dt * 3.2)); this.motes.material.uniforms.lev.value = this.lev; this.motes.visible = up && !this.dis; this.motes.renderOrder = (this.face.renderOrder || 0) + 1; }
    const D = this.dis; if (!D) return; D.t += dt; const g = this.form === 'grimoire';
    U.mg.value.w = Math.max(0, (D.t - 0.07) / 0.42) * 1.25; U.flare.value = Math.max(0, 1 - Math.abs(D.t - 0.06) / (g ? 0.16 : 0.08)) * (g ? 1 : 0.45);
    if (!D.fired && D.t > 0.06) { D.fired = true; let sc = this.group; while (sc.parent) sc = sc.parent; this.group.updateMatrixWorld(true); const to = D.to || this.group.position.clone().add(new THREE.Vector3(0, 6, 0)); D.burst = playBurst(sc, this.face.matrixWorld, to, CARD_W, CARD_H); }
    if (D.burst) { D.burst.material.uniforms.t.value = D.t - 0.06; if (D.t > 0.7) { D.burst.userData.done(); D.burst = null; } }
  }
  /** the card is played: it flares, burns into gold cells and streams to `to` (scene space; null: upward) */
  dissolve(to = null) { if (this.dis) return; this.dis = { t: 0, to: to ? new THREE.Vector3(to.x, to.y, to.z || 0) : null }; this.hot = false; this.target = { ...this.target, y: this.target.y + 0.5, z: (this.target.z || 0) + 1 }; }
  /** undo a dissolve (the play was refused after all) */
  restore() { if (!this.dis) return; this.dis.burst?.userData.done(); this.dis = null; const U = this.front.uniforms; U.mg.value.w = 0; U.flare.value = 0; }
  /** release the living picture (the card is gone) */
  dispose() { this.dis?.burst?.userData.done(); this.motes?.material.dispose(); this.pic?.release(); this.pic = null; this.picKey = null; this.front?.dispose(); }
}

// A hand of slots. Each slot = one Card3D per card; stacks show the combined Move on top.
export class HandView {
  constructor(ui) { this.ui = ui; this.views = new Map(); this.slots = []; this.hover = null; this.drag = null; this.dropTarget = null; this.enabled = true; this.dealN = 0; this.hideAll = false; this.selected = null; this.inspecting = null; }
  viewFor(card) { let v = this.views.get(card.uid); if (!v) { v = new Card3D(card); this.views.set(card.uid, v); this.ui.scene.add(v.group); } return v; }
  // sync with battle.hand (array of {uid, cards}); spawnFrom = where new cards fly in from
  sync(hand, battle, spawnFrom) {
    const live = new Set();
    this.slots = hand.map((s) => {
      const cards = s.cards.map((c) => { live.add(c.uid); const v = this.viewFor(c); if (v.isNew === undefined) { v.isNew = false; v.pos.snap(spawnFrom.x, spawnFrom.y, 1); v.flip.set(1); v.flip.target = 1; v.deal = { t: -(this.dealN++ % 10) * 0.075, from: { x: spawnFrom.x, y: spawnFrom.y } }; } return v; });
      const move = s.cards.length > 1 ? battle.moveOf(s) : null;
      cards.forEach((v, i) => { if (i === cards.length - 1 && move) v.showFace({ type: 'move', up: 0, name: move.name }, move); else v.refresh(v.card.petrified ? null : undefined, liveStats(battle, v.card)); if (v.card.petrified) v.showFace({ ...v.card, petrified: true }); });
      return { uid: s.uid, slot: s, views: cards, move };
    });
    for (const [uid, v] of this.views) if (!live.has(uid) && !v.leaving) { v.leaving = true; }
    this.dealN = 0; this.layout();
  }
  removeViews(uids, to) { for (const uid of uids) { const v = this.views.get(uid); if (!v) continue; v.leaving = true; if (!to.flip) v.dissolve({ x: to.x, y: to.y, z: to.z ?? 2 }); v.target = { x: to.x, y: to.y, z: to.z ?? 2, rz: (Math.random() - 0.5) * 2, s: to.s ?? 0.5 }; v.flip.target = to.flip ?? 1; v.killAt = v.dis ? 0.62 : 0.45; } } // (a card fed into a placed object burns into it)
  layout() {
    const n = this.slots.length; const W = this.ui.W; const maxW = Math.min(W * 1.1, 21); const sp = n > 1 ? Math.min(2.75, maxW / (n - 1 + 0.001)) : 0;
    const baseY = -this.ui.H + 2.4; let depth = 0;
    this.slots.forEach((s, i) => {
      const k = i - (n - 1) / 2; let x = k * sp; let y = baseY - k * k * 0.08; let rz = -k * 0.05; let z = i * 0.06 + depth; let sc = 1.1;
      depth += 0.02; // flat sprites: a hair apart so they never z-fight
      if (this.hover && this.hover !== s && !this.drag) { const hi = this.slots.indexOf(this.hover); x += (i < hi ? -1 : 1) * Math.max(0, 1.5 - Math.abs(i - hi) * 0.35); }
      if (this.hover === s && !this.drag) { const big = COARSE_H ? 2.6 : 2.35; const k = 40 / 32; y = (-this.ui.H + 0.3) / k + (CARD_H / 2) * big; rz = 0; z = 8; sc = big; } // Balatro-style: the hovered card rises big and readable (z 8 = 1.25x nearer the camera; its foot sits just above the screen's edge)
      if (this.dropTarget?.slot === s) { y = baseY + 1.1; sc = 1.15; z = 5; }
      if (this.selected?.has(s.uid)) { y = baseY + 2.0; rz = 0; z = 6; } // marked to discard
      if (this.inspecting === s) { y = baseY - 1.2; sc = 0.6; } // flown up into the inspect view (its stand-in leaves a gap)
      if (this.hideAll) { y = baseY - 7; }
      s.base = { x, y, z, rz, sc };
      if (this.drag?.slot === s) return;
      const marked = !!this.selected?.has(s.uid); s.views.forEach((v, j) => { if (v.dis) return; v.hot = this.hover === s; const off = s.views.length - 1 - j; v.target = { x: x - off * 0.18, y: y + off * 0.38, z: z - off * 0.1, rz: rz + off * 0.06, s: sc }; v.tilt.x = 0; v.tilt.y = 0; v.front.color.setRGB(1, marked ? 0.62 : 1, marked ? 0.55 : 1); });
    });
  }
  /** the hover voice of a slot's top card (paper flutter, page, grimoire chime, spell sparkle) */
  hoverSfx(s) { const v = s?.views[s.views.length - 1]; if (v) hoverSfx(audio, v.form); }
  /** these cards were played at `to` (UI scene space): they burn into gold and stream there */
  markPlayed(uids, to) { for (const uid of uids) this.views.get(uid)?.dissolve(to); }
  unplay(uids) { for (const uid of uids) this.views.get(uid)?.restore(); }
  pick(hits) { for (const h of hits) { const v = h.object.userData.card3d; if (!v) continue; const s = this.slots.find((sl) => sl.views.includes(v)); if (s) return s; } return null; }
  update(dt, t) {
    // the hovered card leans toward the pointer (a physical card held up to the light)
    if (this.hover && !this.drag) { const p = this.ui.pointerPlane?.(6); if (p) for (const v of this.hover.views) { const b = this.hover.base; v.tilt.y = Math.max(-0.4, Math.min(0.4, (p.x - b.x) * 0.16)); v.tilt.x = Math.max(-0.35, Math.min(0.35, -(p.y - (b.y + 0.4)) * 0.12)); } }
    for (const [uid, v] of this.views) {
      // dealt in an arc from the draw pile, face down, flipping face up as it lands
      if (v.deal) { const D = v.deal; D.t += dt; const tg = v.target; if (D.t < 0) { v.pos.snap(D.from.x, D.from.y, 1); } else if (D.t < 0.34) { const u = D.t / 0.34, e = 1 - (1 - u) * (1 - u); const mx = (D.from.x + tg.x) / 2, my = Math.max(D.from.y, tg.y) + 3.2; const x = (1 - e) * (1 - e) * D.from.x + 2 * (1 - e) * e * mx + e * e * tg.x, y = (1 - e) * (1 - e) * D.from.y + 2 * (1 - e) * e * my + e * e * tg.y; v.pos.snap(x, y, 2 + Math.sin(u * Math.PI) * 4); v.rz.value = (1 - e) * 1.2; if (u > 0.45) v.flip.target = 0; } else { v.deal = null; v.flip.target = 0; v.sc.kick(3); } }
      v.update(dt, t);
      if (v.killAt != null) { v.killAt -= dt; if (v.killAt <= 0) { this.ui.scene.remove(v.group); v.dispose(); this.views.delete(uid); } }
      else if (v.leaving && v.dis && !this.slots.some((s) => s.views.includes(v))) v.killAt = Math.max(0.05, 0.6 - v.dis.t);
      else if (v.leaving && !this.slots.some((s) => s.views.includes(v))) { v.killAt = 0.5; v.target = { x: v.target.x, y: -this.ui.H - 6, z: 0, rz: 0, s: 0.6 }; }
    }
    if (this.drag) {
      const d = this.drag; const p = this.ui.pointerPlane(4);
      d.slot.views.forEach((v, j) => { const off = d.slot.views.length - 1 - j; v.target = { x: p.x - off * 0.18, y: p.y + off * 0.38 - 0.4, z: 9 + j * 0.05, rz: 0, s: 1.12 }; });
    }
  }
}

// ---------------------------------------------------------------- StS-style live numbers for a card in hand
/** { blk|heal|kg|v: [base, now] } for one card under the battle's current modifiers (only the numbers that differ) */
export function liveStats(B, card) {
  if (!B || !card || card.type === 'power' || card.petrified) return null; const d = BASICS[card.id]; if (!d) return null; const up = card.up > 0;
  const S = (k) => (up && d.up?.[k] !== undefined ? d.up[k] : d[k]) || 0; const base = baseOf(card.id); const out = {}; const P = B.player;
  const blk = S('block'); if (blk) { let n = blk; if (P.st.corrode) n = Math.floor(n / 2); if (P.st.frail) n = Math.floor(n * 0.75); if (n !== blk) out.blk = [blk, n]; }
  const heal = S('heal'); if (heal && base === 'apple' && B.has?.('golden_apple')) out.heal = [heal, heal + 3];
  const dm = S('dm'); if (dm && B.has?.('lead_boots') && ['mass', 'dark_matter'].includes(base)) out.kg = [dm, dm * 2];
  let dv = S('dv'); if (dv) { const m = B.mods(); let n = dv; if (base === 'force') { if (m.leverForce) n *= 2; n += m.hornForce || 0; } if (base === 'gravity') n += m.gravityDv || 0; if (n !== dv) out.v = [dv, n]; }
  return Object.keys(out).length ? out : null;
}
export { kindOf };
