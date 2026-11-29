// CARD INSPECT (cards remake, 2026-11): click a card (long-press on touch) and it is SEEN: a Persona-style cut-in in
// our palette (ink, aged ivory, Greek gold): an ink slash tears across with a gold edge, the camera punches in, a
// slanted ivory panel wipes behind, and the card flies up into a held framing close to the camera (a hand-held sway).
// A folio or grimoire physically OPENS (the hinged cover swings, three pages turn and settle on its full description);
// a paper leaf flips over and flutters; a spell leaf's seal cracks. The picture window then EXPANDS into a big slanted
// frame where the card's power plays as a full 3D scene (gfx/cardscene.js BigPicture: the live Isaac, full rate).
// Small crisp Alagard floats in on angular ink strips: the rules with live numbers (green up, red down), its keywords
// with short tips, a line of flavour. Click, Esc or Back closes it with the reverse transition. Sounds are the shipped
// sfx (card_whoosh, book_open, page_turn, book_close, whoosh_heavy).
import * as THREE from 'three';
import { Card3D, CARD_W, CARD_H, cardFaceMat, buildForm, kindOf } from './cards3d.js';
import { cineText } from './cinetext.js';
import { BigPicture, warmCardPictures } from '../gfx/cardscene.js';
import { cardRules, PIC_WIN } from '../gfx/cardart.js';
import { BASICS, POWERS, KEYWORDS, describeCard, cardRarity, FORM_NAME, KIND_LABEL } from '../game/data/cards.js';
import { computeMove, flatten, describeAttack } from '../game/combos.js';
import { audio } from '../core/audio.js';
import { uiRig } from './craft.js';
import { pushBack } from './persona.js';

const Z = 16, K = (40 - Z) / 40; // the overlay floats at depth Z; its children are laid out in screen-plane units
const ease = { out: (x) => 1 - Math.pow(1 - x, 3), back: (x) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }, io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2) };
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (t, a, b) => cl((t - a) / (b - a));
const INK = '#120a06', IVORY = '#efe3c4', GOLD = '#e0b452', CARMINE = '#c8443a';
const ICON_WORD = { kg: 'kg', v: 'm/s', hit: 'hit', blk: 'Block', heal: 'Heal', draw: 'Draw', disc: 'Discard', zap: 'Zap', burn: 'Burn', launch: '»', thorn: 'Thorns', heat: 'Heat' };
const KEYRX = /^(LAUNCH(ES)?|SELF:|EAT:|MERGE:|ZAP|BURN|HIT|BLOCK|Block|DRAW|Draw|DISCARD|DISCARDED:|THORNS|Thorns|WEAK|VENOM|WET|ALL|CARRY:|SHOVE:|FALLS:|PLACE:|HEAT|Heat|VENT|QUENCH|GRAB:)$/;

// ---------------------------------------------------------------- slanted shapes (never round: Persona cuts)
function para(w, h, skew, color, opacity = 1, add = false) { const s = new THREE.Shape(); s.moveTo(-w / 2 - skew / 2, -h / 2); s.lineTo(w / 2 - skew / 2, -h / 2); s.lineTo(w / 2 + skew / 2, h / 2); s.lineTo(-w / 2 + skew / 2, h / 2); s.closePath();
  return new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); }
const ppu = () => (innerHeight / (2 * Math.tan(Math.PI / 12) * 40)) * Math.min(2.5, devicePixelRatio || 1); // canvas px per screen-plane unit
/** one line of floating Alagard on an angular ink strip: parts [[text, colour], ...] -> Group (userData.w) */
function strip(parts, { h = 0.56, plate = INK, plateOp = 0.86, edge = GOLD, maxW = 20, pad = 0.32 } = {}) {
  const P = ppu(); const px = Math.round(h * 0.62 * P); const c = document.createElement('canvas'); const g = c.getContext('2d'); g.font = `${px}px Alagard`;
  const segs = []; for (const [t0, col] of parts) { const t = String(t0).replace(/\{(heat|burn|zap|blk|thorn|draw)\}\s*(HEAT|BURN|ZAP|BLOCK|THORNS|DRAW)/gi, '$2').replace(/\{kg\}\s*(\d+)\s*kg/gi, '$1 kg'); for (const tok of String(t).split(/(\{[a-z]+\})/).filter(Boolean)) { const ic = /^\{([a-z]+)\}$/.exec(tok); segs.push([ic ? (ICON_WORD[ic[1]] || ic[1]) : tok, col, !!ic]); } }
  let tw = 0; for (const s of segs) tw += g.measureText(s[0]).width + (s[2] ? px * 0.55 : 0); const wu = Math.min(maxW, tw / P + pad * 2); c.width = Math.ceil(wu * P); c.height = Math.ceil(h * P); g.font = `${px}px Alagard`; g.textBaseline = 'middle';
  let x = pad * P; for (const [t, col, ic] of segs) { if (ic) x += px * 0.25; const words = t.split(/(\s+)/); for (const w of words) { if (!w) continue; const cc = col === 'auto' ? (KEYRX.test(w.trim()) ? '#ffb08a' : /^[+\-x×]?\d/.test(w.trim()) ? '#a8c8ff' : IVORY) : col; g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillText(w, x + px * 0.05, c.height / 2 + px * 0.07); g.fillStyle = cc; g.fillText(w, x, c.height / 2 + px * 0.04); x += g.measureText(w).width; } if (ic) x += px * 0.3; }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const G = new THREE.Group(); const skew = h * 0.42; if (plate) { const sh = para(wu + skew, h, skew, plate, plateOp); sh.position.set(wu / 2 + 0.08, -0.07, -0.02); sh.material.color.set('#000'); sh.material.opacity = 0.35; G.add(sh); const pl = para(wu + skew, h, skew, plate, plateOp); pl.position.x = wu / 2; G.add(pl); }
  if (edge) { const e = para(0.09, h, skew, edge, 1); e.position.x = -skew / 2 + 0.02; G.add(e); }
  const tp = new THREE.Mesh(new THREE.PlaneGeometry(wu, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); tp.position.set(wu / 2, 0, 0.01); G.add(tp);
  G.userData.w = wu; G.traverse((o) => { if (o.isMesh) o.renderOrder = 60; }); return G;
}
function pageTex(card, move) { // the folio's first page: its full description in ink (Alagard), aged paper
  const W = 600, H = 840; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#eadfc2'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 4000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(120,90,50,0.08)' : 'rgba(255,250,236,0.25)'; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  const d = card.type === 'move' ? { title: move?.name || card.name, lines: [['SPELL', (describeAttack(move?.attack || {}) || []).slice(0, 3).join('. ')]], flavor: 'A permanent combination.' } : describeCard(card) || { title: card.id, lines: [], flavor: '' };
  g.textAlign = 'center'; g.fillStyle = '#2a1a10'; g.font = '48px Alagard'; g.fillText(d.title, W / 2, 90); g.fillStyle = '#7a2228'; g.fillRect(W / 2 - 120, 110, 240, 3);
  let y = 170; g.textAlign = 'left'; for (const [lab, text] of d.lines) { g.font = '28px Alagard'; g.fillStyle = '#7a2228'; g.fillText(lab, 50, y); y += 40; g.font = '26px Alagard'; g.fillStyle = '#3a2616'; const words = String(text).split(' '); let line = ''; for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > W - 100) { g.fillText(line, 50, y); y += 36; line = w; } else line = t; } if (line) { g.fillText(line, 50, y); y += 36; } y += 22; if (y > H - 120) break; }
  if (d.flavor) { g.font = '24px Alagard'; g.fillStyle = '#7a5a3a'; g.textAlign = 'center'; g.fillText('“' + d.flavor + '”', W / 2, H - 70); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let _blankPage = null; function blankPage() { if (_blankPage) return _blankPage; const c = document.createElement('canvas'); c.width = 120; c.height = 168; const g = c.getContext('2d'); g.fillStyle = '#e6dabc'; g.fillRect(0, 0, 120, 168); for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(60,40,20,0.18)'; g.fillRect(14, 20 + i * 7, 70 + Math.random() * 22, 2); } _blankPage = new THREE.CanvasTexture(c); _blankPage.colorSpace = THREE.SRGBColorSpace; return _blankPage; }

// ---------------------------------------------------------------- the picture panel shader: the scene, a gilt inner rim, a whisper of grain
const PANEL_FS = `uniform sampler2D map; uniform float k, time; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){ vec3 c = texture2D(map, vUv).rgb; float e = min(min(vUv.x, 1.0 - vUv.x) * 1.8, min(vUv.y, 1.0 - vUv.y)); c *= mix(0.62, 1.0, smoothstep(0.0, 0.14, e)); c *= 0.96 + 0.04 * h(floor(vUv * 600.0) + floor(time * 12.0)); gl_FragColor = vec4(c * k, 1.0);
    #include <colorspace_fragment>
  }`;

export class CardInspect {
  /** game: the Game; opts.onClose() */
  constructor(game, opts = {}) { this.game = game; this.E = game.engine; this.opts = opts; this.open = false; }
  /** card: the card; move: its Move (merged); from: { group } the Card3D it rises from (hidden meanwhile); live: StS live numbers */
  show(card, { move = null, from = null, live = null, freeze = null } = {}) {
    if (this.open) return; this.open = true; this.closing = false; this.t = 0; this.freeze = freeze; this.card = card; this.move = move || (card.type === 'move' ? computeMove(flatten([card])) : null); this.src = from; this.live = live;
    const E = this.E; uiRig(E); warmCardPictures(); const W = E.uiW, H = E.uiH; this.W = W; this.H = H;
    const root = (this.root = new THREE.Group()); root.position.set(E.uiOX || 0, E.uiOY || 0, Z); root.scale.setScalar(K); E.ui.scene.add(root);
    // the dim and the cut-in
    this.dim = para(W * 2.6, H * 2.6, 0, INK, 0); this.dim.position.z = -2; this.dim.renderOrder = 50; root.add(this.dim);
    this.slash = new THREE.Group(); const sb = para(W * 3.2, 2.4, 1.4, INK, 0.96); const sg = para(W * 3.2, 0.16, 0.1, GOLD, 1); sg.position.y = 1.28; const sg2 = para(W * 3.2, 0.06, 0.05, IVORY, 0.9); sg2.position.y = -1.3; this.slash.add(sb, sg, sg2); this.slash.rotation.z = 0.32; this.slash.position.z = -1.2; root.add(this.slash);
    this.ivory = new THREE.Group(); const IW = W * 0.66; const iv = para(IW, H * 2.4, H * 0.62, IVORY, 0.95); iv.position.x = IW / 2; const ivg = para(0.26, H * 2.4, H * 0.62, GOLD, 1); ivg.position.x = IW + 0.22; const ivi = para(0.1, H * 2.4, H * 0.62, INK, 1); ivi.position.x = IW + 0.58; const ivs = para(IW * 0.5, H * 2.4, H * 0.62, '#d8c6a0', 0.55); ivs.position.x = IW * 0.25; this.ivory.add(iv, ivs, ivg, ivi);
    for (let i = 0; i < 16; i++) { const l = para(0.05, H * 2.4, H * 0.62, '#b89c6a', 0.28); l.position.set(IW * 0.06 + i * 0.32, 0, 0.01); this.ivory.add(l); } // engraved hatching on the panel (diagonal, never round)
    this.shards = new THREE.Group(); for (let i = 0; i < 7; i++) { const sh = para(W * (0.5 + (i % 3) * 0.25), 0.05 + (i % 2) * 0.06, 0.3, i % 3 ? GOLD : IVORY, 0.9, true); sh.position.set(0, (i - 3) * 1.6 + (i % 2) * 0.5, -1.0); sh.userData.v = 1 + (i % 4) * 0.35; sh.renderOrder = 52; this.shards.add(sh); } this.shards.rotation.z = 0.32; root.add(this.shards); // speed shards of the cut-in
    this.ivory.position.set(-W, 0, -1.6); root.add(this.ivory); this.ivory.traverse((o) => { if (o.isMesh) o.renderOrder = 51; });
    this.slash.traverse((o) => { if (o.isMesh) o.renderOrder = 52; });
    // the held card (its own physical copy; a book gets a first page and three turning pages)
    const v = (this.view = new Card3D(card, { live: true })); if (this.move && card.type === 'move') v.setFace(card, this.move); else if (live) v.refresh(null, live); v.hot = true; root.add(v.group); v.group.traverse((o) => { if (o.isMesh) o.renderOrder = 55; });
    this.form = v.form; const X = v.body.extra; this.cover = X.cover || null; this.pages = [];
    if (this.cover) { const T = X.T, bt = X.bt; const pz = -bt - 0.004; const pg = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W - 0.22, CARD_H - 0.28), new THREE.MeshBasicMaterial({ map: pageTex(card, this.move), toneMapped: false })); pg.position.set(0.04, 0, -bt * 0.15 - (T - (T - (this.form === 'grimoire' ? 0.16 : 0.1))) / 2 + 0.003); pg.position.z = -T / 2 + (T - (this.form === 'grimoire' ? 0.16 : 0.1)) / 2 + 0.003; v.pivot.add(pg); this.firstPage = pg; void pz;
      for (let i = 0; i < 3; i++) { const hinge = new THREE.Group(); hinge.position.set(-CARD_W / 2 + 0.08, 0, pg.position.z + 0.004 + i * 0.003); const m = cardFaceMat(blankPage(), { paper: true, back: blankPage(), age: 0 }); m.uniforms.size.value.set((CARD_W - 0.26) * 2, CARD_H - 0.3); const pl = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W - 0.26, CARD_H - 0.3, 8, 4).translate((CARD_W - 0.26) / 2, 0, 0), m); hinge.add(pl); v.pivot.add(hinge); pl.renderOrder = 55; this.pages.push({ hinge, m }); } }
    const fromM = from?.group; if (fromM) { fromM.updateMatrixWorld(true); const p = fromM.getWorldPosition(new THREE.Vector3()); root.updateMatrixWorld(true); root.worldToLocal(p); this.p0 = { x: p.x, y: p.y, z: 0, s: (fromM.scale.x || 1) / K, rz: fromM.rotation.z }; fromM.visible = false; } else this.p0 = { x: 0, y: -H - 4, z: 0, s: 0.8, rz: 0.3 };
    const book = !!this.cover; this.p1 = { x: book ? -W * 0.5 : -W * 0.58, y: -0.7, z: 3.2, s: Math.min(book ? 1.72 : 1.75, (H * 2 - 4) / (CARD_H * 1.1)) };
    v.pos.snap(this.p0.x, this.p0.y, this.p0.z); v.sc.set(this.p0.s); if (this.form === 'paper') { v.flip.set(1); }
    // the picture panel (expands from the card's window) and its frame
    const pw = W * 1.06, ph = H * 0.98; this.panel = { x0: -W * 0.12, x1: -W * 0.12 + pw, y0: -H * 0.08, y1: -H * 0.08 + ph, skew: 0.9 }; const pxW = Math.min(this.E.quality === 'low' ? 720 : 1280, Math.round(pw * ppu())), pxH = Math.round(pxW * (ph / pw));
    try { this.big = new BigPicture(card, this.move, pxW, pxH); } catch (e) { console.warn('inspect scene', e); this.big = null; }
    const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
    this.pU = { map: { value: this.big?.tex || null }, k: { value: 0 }, time: { value: 0 } }; this.pic = new THREE.Mesh(quad(), new THREE.ShaderMaterial({ uniforms: this.pU, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: PANEL_FS, toneMapped: false, depthWrite: false, transparent: true }));
    this.frameG = new THREE.Mesh(quad(), new THREE.MeshBasicMaterial({ color: GOLD, toneMapped: false, depthWrite: false, transparent: true })); this.frameI = new THREE.Mesh(quad(), new THREE.MeshBasicMaterial({ color: INK, toneMapped: false, depthWrite: false, transparent: true })); this.shadowQ = new THREE.Mesh(quad(), new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0.5, transparent: true, toneMapped: false, depthWrite: false }));
    for (const [m, ro, z] of [[this.shadowQ, 53, -0.9], [this.frameI, 53, -0.86], [this.frameG, 53, -0.84], [this.pic, 54, -0.8]]) { m.renderOrder = ro; m.position.z = z; m.frustumCulled = false; root.add(m); }
    // the floating words
    this.words = []; this.buildWords(); audio.play('card_whoosh'); audio.play('whoosh_heavy', { vol: 0.5 }); if (book) setTimeout(() => this.open && !this.closing && audio.play('book_open'), 260);
    this.handler = this.game.input.push(this.input()); this.upd = this.E.add({ update: (dt) => this.update(dt) }); this.punch = 1; this.unback = pushBack(() => this.close(true)); // the browser / Android Back closes it
    return this;
  }
  buildWords() {
    const W = this.W, H = this.H, card = this.card, mv = this.move, isMove = card.type === 'move', isPower = card.type === 'power'; const def = isPower ? POWERS[card.id] : BASICS[card.id];
    const form = this.form; const add = (G, x, y, delay, from = 1) => { G.position.set(x, y, 1.2); G.userData.home = { x, y }; G.userData.delay = delay; G.userData.from = from; this.root.add(G); this.words.push(G); return G; };
    // the name in cast-gold Alagard (3D), on a slanted ink plate; the form and type line beneath
    const title = (isMove ? card.name || mv?.name : isPower ? def.name : def.name) + (card.up > 0 ? '+' : ''); const T = cineText(title, { height: 0.78, style: 'gold', maxW: W * 0.78 }); const tw = T.userData.size[0];
    const tg = new THREE.Group(); const pl = para(tw + 1.6, 1.36, 0.6, INK, 0.92); pl.position.set(tw / 2 + 0.5, 0, -0.3); pl.renderOrder = 58; const plg = para(tw + 1.6, 0.08, 0.05, GOLD, 1); plg.position.set(tw / 2 + 0.62, -0.72, -0.28); plg.renderOrder = 58; T.position.set(tw / 2 + 0.4, 0.02, 0.1); T.traverse((o) => { if (o.isMesh) o.renderOrder = 59; }); tg.add(pl, plg, T); tg.userData.w = tw + 1.6; this.titleT = T;
    add(tg, -W + 0.9, H - 1.25, 0.32, -1);
    const Pn = this.panel; add(strip([['FIG.  ', GOLD], [title.toUpperCase(), IVORY]], { h: 0.46, edge: null }), Pn.x0 + Pn.skew + 0.5, Pn.y1 + 0.05, 0.62);
    const kindL = isPower ? 'POWER · LAW OF NATURE' : isMove ? `SPELL · ${mv?.n || 2} CARDS` : `${(KIND_LABEL[def.kind] || '').toUpperCase()}${def.launch ? ' · LAUNCHER' : def.kind === 'matter' ? ' · PLACE IT' : ' · MERGE IT'}`;
    add(strip([[isMove ? '' : (FORM_NAME[form] || '').toUpperCase() + '  ', GOLD], [kindL, IVORY]], { h: 0.52 }), -W + 1.1, H - 2.5, 0.38, -1);
    // the rules, line by line (keywords carmine-gold, numbers blue, live numbers green / red)
    let lines; if (isPower) lines = (card.up > 0 ? def.upText : def.text) || []; else if (isMove) { const a = mv.attack; lines = []; if (a.perHit > 0) lines.push(`${a.m}{kg} x ${a.v}{v} = ${a.perHit}${a.hits > 1 ? ' x' + a.hits : ''}`); lines.push(...describeAttack(a).slice(a.perHit > 0 ? 1 : 0, 3)); } else lines = cardRules(def, card.up > 0);
    const L = this.live || {}; const liveFix = (l) => { let s = l; for (const [k, [a, b]] of Object.entries(L)) if (a !== b) s = s.replace(new RegExp(`(^|[^0-9])${a}(?=\\s*\\{${k === 'blk' ? 'blk' : k === 'heal' ? 'heal' : k}\\}|\\b)`), `$1\u0001${b}\u0002${b > a ? 'g' : 'r'}`); return s; };
    let y = -H * 0.08 - 0.75; const x0 = -W * 0.12 + 0.2;
    lines.filter(Boolean).slice(0, 4).forEach((l, i) => { const s = liveFix(l); const parts = []; for (const p of s.split(/(\u0001[^\u0002]*\u0002[gr])/)) { const m = /\u0001([^\u0002]*)\u0002([gr])/.exec(p); if (m) parts.push([m[1], m[2] === 'g' ? '#8ff08a' : '#ff7a6a']); else if (p) parts.push([p, 'auto']); } add(strip(parts, { h: 0.74 }), x0 + i * 0.22, y, 0.5 + i * 0.06); y -= 0.92; });
    // keyword tips (StS): the words this card uses, each with its short meaning
    const text = [...lines].join(' '); const kws = Object.keys(KEYWORDS).filter((k) => new RegExp(`(^|[^A-Za-z])${k.replace(/[{}]/g, '\\$&')}`, 'i').test(text)); const seen = new Set(); let n = 0;
    for (const k of kws) { const [name, tip] = KEYWORDS[k]; if (seen.has(name) || n >= 3) continue; seen.add(name); n++; add(strip([[name + '  ', '#ffb08a'], [tip, IVORY]], { h: 0.56, plate: '#2a1a12', plateOp: 0.82, edge: CARMINE, maxW: W * 1.05 }), x0 + 0.5 + (n - 1) * 0.16, y - 0.06, 0.66 + n * 0.05); y -= 0.7; }
    const flav = isMove ? 'A permanent combination.' : def?.flavor; if (flav && y > -H + 0.9) add(strip([['“' + flav + '”', '#d8c8a0']], { h: 0.5, plate: null, edge: null }), x0 + 0.6, y - 0.12, 0.82);
    add(strip([['ESC · CLICK TO CLOSE', '#bca98a']], { h: 0.42, plate: null, edge: GOLD }), -W + 0.9, -H + 0.7, 0.9, -1);
  }
  input() {
    const S = this;
    return { modal: true, click() { S.close(); return true; }, key(e) { if (['Escape', 'Backspace', 'Space', 'Enter', 'BrowserBack'].includes(e.code)) S.close(); return true; }, move() { return true; }, dragstart() { return true; }, drag() { return true; }, dragend() { return true; }, wheel() { return true; }, longpress() { return true; } };
  }
  close(force = false) { if (!this.open || this.closing) return; if (this.t < 0.25 && !force) return; this.unback?.(); this.unback = null; this.closing = true; this.ct = 0; audio.play(this.cover ? 'book_close' : 'card_whoosh'); audio.play('whoosh_soft', { vol: 0.5 }); }
  update(dt) {
    if (!this.open) return; const rdt = Math.min(0.05 * (window.__ff || 1), dt); if (this.freeze != null) this.t = this.freeze; else if (!this.closing) this.t += rdt; else this.ct += rdt;
    // the reverse transition runs the same timeline backwards, faster
    const t = this.closing ? Math.max(0, Math.min(this.t, 1.2) - this.ct * 2.6) : this.t; if (this.closing && t <= 0) { this.dispose(); return; }
    const W = this.W, H = this.H, v = this.view;
    this.punch = Math.max(0, this.punch - rdt * 3.5); const pk = this.closing ? 1 : 1 + Math.sin(Math.min(1, t / 0.22) * Math.PI) * 0.06; this.root.scale.setScalar(K * pk); // the camera punch
    this.dim.material.opacity = 0.86 * ease.out(seg(t, 0, 0.18)); this.shards.children.forEach((sh) => { const u = seg(t, 0.02, 0.36 / sh.userData.v); sh.position.x = W * 2.4 - u * W * 4.8; sh.visible = u > 0 && u < 1; });
    const sl = seg(t, 0, 0.24); this.slash.position.x = (1 - ease.out(sl)) * W * 3 - (sl >= 1 ? Math.min(0.6, (t - 0.24) * 0.4) : 0); this.slash.scale.y = sl < 1 ? 1 : Math.max(0.0, 1 - seg(t, 0.32, 0.5)) * 1; this.slash.visible = this.slash.scale.y > 0.01;
    const iv = ease.out(seg(t, 0.1, 0.38)); this.ivory.position.x = -W - W * 1.2 * (1 - iv) + 0.0; this.ivory.scale.x = 0.3 + iv * 0.7;
    // the card flies into the held framing (a full spin in, a hand-held sway after)
    const f = seg(t, 0.02, 0.42), e = ease.back(f); const P0 = this.p0, P1 = this.p1; const tm = performance.now() / 1000;
    v.target = { x: P0.x + (P1.x - P0.x) * e, y: P0.y + (P1.y - P0.y) * e + Math.sin(f * Math.PI) * 1.2, z: P0.z + (P1.z - P0.z) * e, rz: (P0.rz || 0) * (1 - e) - 0.05 * e, s: P0.s + (P1.s - P0.s) * e };
    v.pos.snap(v.target.x, v.target.y, v.target.z); v.sc.set(v.target.s);
    const sway = seg(t, 0.4, 0.8); v.tilt.y = (1 - e) * Math.PI * 2 * (this.form === 'paper' ? 0 : 1) + sway * (0.36 + Math.sin(tm * 0.9) * 0.05); v.tilt.x = -0.2 * sway + Math.sin(tm * 1.3) * 0.02 * sway; v.ry.set(v.tilt.y); v.rx.set(v.tilt.x); v.rz.set(v.target.rz + Math.sin(tm * 0.7) * 0.015 * sway);
    if (this.form === 'paper') { v.flip.set(Math.max(0, 1 - ease.out(seg(t, 0.08, 0.4)))); v.front.uniforms.bend.value.set(Math.sin(t * 9) * 0.4 * (1 - seg(t, 0.3, 0.9)), 0, v.curl * 0.5); }
    else v.flip.set(0);
    // a book OPENS: the cover swings on its hinge, three pages turn and settle (a slight V, as held in two hands)
    if (this.cover) { const o = ease.io(seg(t, 0.3, 0.72)); this.cover.rotation.y = -(Math.PI - 0.24) * o; this.pages.forEach((p, i) => { const u = ease.io(seg(t, 0.46 + i * 0.1, 0.78 + i * 0.1)); p.hinge.rotation.y = -(Math.PI - 0.32 - i * 0.03) * u; p.m.uniforms.bend.value.set(Math.sin(u * Math.PI) * -0.9, 0, 0); if (!this.closing && u > 0.02 && !p.snd) { p.snd = true; audio.play('page_turn', { vol: 0.6 }); } }); v.group.position.x += 0; }
    v.update(rdt, tm); v.group.position.x = v.target.x + (this.cover ? CARD_W * 0.55 * ease.io(seg(t, 0.3, 0.72)) * v.sc.value : 0); // (an open book is re-centred on its spine)
    // the picture expands out of the card's window into the slanted panel
    this.pU.time.value = tm; const pe = ease.out(seg(t, 0.3, 0.66)); this.pU.k.value = seg(t, 0.28, 0.4);
    const Pn = this.panel; const win = this.winCorners(); const tgt = [[Pn.x0, Pn.y0], [Pn.x1, Pn.y0], [Pn.x1 + Pn.skew, Pn.y1], [Pn.x0 + Pn.skew, Pn.y1]];
    const setQ = (m, grow, dx = 0, dy = 0) => { const a = m.geometry.attributes.position; for (let i = 0; i < 4; i++) { const sx = i === 1 || i === 2 ? 1 : -1, sy = i >= 2 ? 1 : -1; const x = win[i][0] + (tgt[i][0] - win[i][0]) * pe + sx * grow * pe + dx, y = win[i][1] + (tgt[i][1] - win[i][1]) * pe + sy * grow * pe + dy; a.setXYZ(i, x, y, 0); } a.needsUpdate = true; m.geometry.computeBoundingSphere(); };
    const vis = t > 0.28; for (const m of [this.pic, this.frameG, this.frameI, this.shadowQ]) m.visible = vis; if (vis) { setQ(this.pic, 0); setQ(this.frameI, 0.12); setQ(this.frameG, 0.24); setQ(this.shadowQ, 0.24, 0.35, -0.35); }
    if (this.big && t > 0.2) this.big.update(rdt);
    // the floating words slam in from the side (staggered), and leave the same way
    for (const G of this.words) { const u = seg(t, G.userData.delay, G.userData.delay + 0.22); const k = ease.back(u); G.position.x = G.userData.home.x + (1 - k) * 6 * G.userData.from; G.scale.set(Math.max(0.001, u < 1 ? 0.4 + 0.6 * k : 1), 1, 1); G.visible = u > 0; G.rotation.z = (1 - k) * 0.08 * G.userData.from; }
    if (this.titleT?.userData.U?.uSweep) this.titleT.userData.U.uSweep.value = ((tm * 0.6) % 2.4) * 2 - 2;
  }
  /** the card's picture window, in overlay coordinates (bottom-left, bottom-right, top-right, top-left) */
  winCorners() { const v = this.view; const cv = v.body.extra.cv; const host = cv || v.pivot; host.updateMatrixWorld(true); const W = CARD_W, H = CARD_H; const x0 = (PIC_WIN.x / 120 - 0.5) * W, x1 = ((PIC_WIN.x + PIC_WIN.w) / 120 - 0.5) * W, y1 = (0.5 - PIC_WIN.y / 168) * H, y0 = (0.5 - (PIC_WIN.y + PIC_WIN.h) / 168) * H; const out = []; const p = new THREE.Vector3();
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { p.set(x, y, 0.01); host.localToWorld(p); this.root.worldToLocal(p); out.push([p.x, p.y]); } return out; }
  dispose() {
    if (!this.open) return; this.open = false; this.unback?.(); this.unback = null; this.game.input.remove(this.handler); this.E.remove(this.upd); if (this.src?.group) this.src.group.visible = true;
    this.view.dispose(); for (const p of this.pages) p.m.dispose(); this.firstPage?.material.map?.dispose(); this.big?.dispose(); this.E.ui.scene.remove(this.root); this.root.remove(this.view.group);
    for (const G of [this.dim, this.slash, this.ivory, this.shards, this.pic, this.frameG, this.frameI, this.shadowQ, ...this.words.filter((w) => !w.children.includes(this.titleT?.parent))]) G.traverse((o) => { if (!o.isMesh || o.geometry?.userData?.shared || o.parent === this.titleT) return; o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { if (m.map?.isCanvasTexture) m.map.dispose(); m.dispose(); } });
    this.opts.onClose?.();
  }
}

/** open the inspect view on a card (one at a time); returns the CardInspect */
let CURRENT = null;
export function inspectCard(game, card, opts = {}) { if (CURRENT?.open) return CURRENT; CURRENT = new CardInspect(game, { onClose: opts.onClose }); window.__inspect = CURRENT; return CURRENT.show(card, opts); }

// ---------------------------------------------------------------- debug: ?scene=cards (the forms side by side; &inspect=id [&freeze=s] opens one)
export function cardShowcase(game) {
  const E = game.engine; const q = new URLSearchParams(location.search); uiRig(E); warmCardPictures();
  E.world.scene.background = new THREE.Color(0x3a2a24); E.world.scene.fog = null;
  const ids = (q.get('ids') || 'apple,stone,sound,catalyst,golden_apple,first_law').split(','); const cards = ids.map((id, i) => ({ uid: 'show' + i, id, type: POWERS[id] ? 'power' : 'basic', up: 0 }));
  if (q.get('spell') !== '0') cards.push({ uid: 'showS', type: 'move', up: 0, comps: [{ id: 'apple', up: 0 }, { id: 'force', up: 0 }, { id: 'spin', up: 0 }], name: '' });
  const views = cards.map((c, i) => { const mv = c.type === 'move' ? computeMove(c.comps) : null; if (mv) c.name = mv.name; const v = new Card3D(c); if (mv) v.setFace(c, mv); const n = cards.length; const x = (i - (n - 1) / 2) * Math.min(8, (E.uiW * 2 - 3) / n); v.pos.snap(x, 0.2, 0); v.target = { x, y: 0.2, z: 0, rz: 0, s: Math.min(Number(q.get("s") || 2.3), (E.uiW * 2 - 3) / n / 3.4, (E.uiH * 2 - 1) / 4.4) }; v.home = v.target; E.ui.scene.add(v.group); return v; });
  let t = 0; const tilt = q.get('tilt') !== '0';
  E.add({ update(dt) { t += dt; views.forEach((v, i) => { v.tilt.y = tilt ? 0.42 + Math.sin(t * 0.5 + i) * 0.12 : 0; v.tilt.x = tilt ? -0.18 : 0; v.hot = false; v.update(dt, t); }); } });
  const ins = q.get('inspect'); if (ins) setTimeout(() => { const i = Math.max(0, cards.findIndex((c) => c.id === ins || (ins === 'spell' && c.type === 'move'))); const c = cards[i]; inspectCard(game, c, { from: views[i], move: c.type === 'move' ? computeMove(c.comps) : null, freeze: q.get('freeze') != null ? Number(q.get('freeze')) : null }); }, Number(q.get('delay') || 1500));
  window.__cards = { views, cards, inspect: (i, o = {}) => inspectCard(game, cards[i], { from: views[i], move: cards[i].type === 'move' ? computeMove(cards[i].comps) : null, ...o }) };
  game.scene = { dispose() {} };
}
export { cardRarity, kindOf, buildForm };
