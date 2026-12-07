// Physical 3D cards: spring motion, velocity tilt, hover lift, drag, flick, shake-to-split, stack-to-combine.
// RARITY IS THE OBJECT (cards remake, 2026-11): a common is a loose sheet of PAPER (deckled, slightly curled, it flexes
// as it is dragged), an uncommon a leather FOLIO (boards, a page block, a rounded spine with raised bands, brass
// corners, a ribbon bookmark), a rare a GRIMOIRE (heavy tooled boards, gilt clasps across the fore-edge, corner gems,
// an embossed gold sigil and pages that breathe a faint arcane glow), a merged Move a SPELL (an indigo vellum codex
// leaf with gilt edges and a wax seal with two silk tails). The face is painted by gfx/cardart.js; its picture window
// shows the card's LIVING 3D scene (gfx/cardscene.js), drawn inside the same face shader (it bends with the paper).
import * as THREE from 'three';
import { renderCardFace, renderCardBack, renderFormBack, PIC_WIN } from '../gfx/cardart.js';
import { canvasTexture, UIF } from './kit.js';
import { slab, inkHull } from './craft.js';
import { Spring, Spring3 } from '../core/tween.js';
import { computeMove, flatten, baseOf } from '../game/combos.js';
import { BASICS, cardRarity } from '../game/data/cards.js';
import { pictureFor } from '../gfx/cardscene.js';
import { maskTex, TIER, makeMotes, tickMagic, playBurst, hoverSfx } from './cardmagic.js';
import { audio } from '../core/audio.js';

export const CARD_W = 3.0, CARD_H = 4.2;
const COARSE_H = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const texCache = new Map();
const tex = (c) => { if (!texCache.has(c)) texCache.set(c, canvasTexture(c)); return texCache.get(c); };
function faceTex(card, move, live = null) { return tex(renderCardFace(card, move, live, { live3d: true })); }
let backTex = null; export function cardBackTex() { if (!backTex) backTex = canvasTexture(renderCardBack()); return backTex; }
const formBackTex = (form, kind) => tex(renderFormBack(form, kind));
const PIC_RECT = new THREE.Vector4(PIC_WIN.x / 120, 1 - (PIC_WIN.y + PIC_WIN.h) / 168, (PIC_WIN.x + PIC_WIN.w) / 120, 1 - PIC_WIN.y / 168);
export const FORM_T = { paper: 0.02, spell: 0.06, book: 0.34, grimoire: 0.52 }; // thickness (for the hand's stacking depth)

// ---------------------------------------------------------------- the face shader
// Unlit (the painted face at TRUE colour, CRISP: 4-tap supersampled so the small Alagard stays sharp), a whisper of
// form and sheen; the picture window samples the living scene (aged like a printed photograph: a warm fade, grain,
// a soft vignette); a paper leaf bends in the vertex shader (bend.xy: flex from its velocity, bend.z: its own curl)
// and shows its reverse on back faces (the same torn silhouette).
const FACE_VS = `uniform vec3 bend; uniform vec2 size; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main(){ vUv = uv; vec3 p = position; float nx = p.x / (size.x * 0.5), ny = p.y / (size.y * 0.5);
    p.z += bend.x * nx * nx * 0.22 + bend.y * ny * ny * 0.22 + bend.z * (0.05 * (1.0 - nx * nx) + 0.35 * pow(max(0.0, (nx - ny) * 0.5 - 0.45), 2.0));
    vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const FACE_FS = `uniform sampler2D map, pic, bmap, mask; uniform vec3 diffuse; uniform vec4 picRect, mg; uniform float sheen, fade, picK, paper, age, glow, time, flare; uniform vec2 smear; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){ vec2 cell = floor(vUv * vec2(120.0, 168.0)); float hc = h21(cell); float th = hc * 0.42 + (1.0 - vUv.y) * 0.58; // (mg.w: the play dissolve, top cells first)
    if (mg.w > 0.0 && mg.w > th + 0.14) discard;
    vec2 dx = dFdx(vUv) * 0.25, dy = dFdy(vUv) * 0.25; vec4 t = (texture2D(map, vUv + dx * 0.5 + dy * 1.5, -1.0) + texture2D(map, vUv - dx * 1.5 + dy * 0.5, -1.0) + texture2D(map, vUv - dx * 0.5 - dy * 1.5, -1.0) + texture2D(map, vUv + dx * 1.5 - dy * 0.5, -1.0)) * 0.25;
    if (dot(smear, smear) > 1e-7) { vec4 a = t; for (int i = 0; i < 6; i++) { float f = (float(i) + 0.5) / 6.0 - 0.5; a += texture2D(map, vUv + smear * f, -1.0); } t = a / 7.0; }
    if (paper > 0.5 && !gl_FrontFacing) { if (texture2D(map, vUv).a < 0.5) discard; vec3 b = texture2D(bmap, vec2(1.0 - vUv.x, vUv.y)).rgb * diffuse * 0.92; if (mg.w > 0.0) b = mix(b, vec3(1.0, 0.86, 0.5), clamp((mg.w - th) * 9.0, 0.0, 1.0)); gl_FragColor = vec4(b, fade);
      #include <colorspace_fragment>
      return; }
    vec2 q = (vUv - picRect.xy) / (picRect.zw - picRect.xy);
    if (t.a < 0.5 && q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
      vec2 qc = ((cell + 0.5) / vec2(120.0, 168.0) - picRect.xy) / (picRect.zw - picRect.xy); float ec = min(min(qc.x, 1.0 - qc.x) * 102.0, min(qc.y, 1.0 - qc.y) * 61.0); // art cells from the window's edge
      vec3 ph = vec3(0.30, 0.34, 0.40) * (0.9 + 0.1 * h21(floor(q * vec2(60.0, 36.0)))); // an unexposed plate
      vec3 p = texture2D(pic, q).rgb; float l = dot(p, vec3(0.3, 0.59, 0.11)); p = max(mix(vec3(l), p, 1.16), 0.0); p = mix(p, vec3(l) * vec3(1.04, 1.0, 0.94), age); // vivid, a breath of age
      p += vec3(0.035, 0.04, 0.045) * (step(5.0, ec) + step(11.0, ec)); // clean daylight behind the plate, in two quiet steps
      p = mix(p, vec3(0.05, 0.035, 0.045), ec < 1.0 ? 0.62 : ec < 2.0 ? 0.38 : ec < 3.0 ? 0.2 : ec < 5.0 ? 0.08 : 0.0); // the ink vignette (stepped, pixel-true)
      t = vec4(mix(ph, p, picK), 1.0); }
    if (t.a < 0.5) discard; vec3 n = normalize(vN), v = normalize(vV); if (!gl_FrontFacing) n = -n; vec3 L = normalize(vec3(-0.3, 0.42, 1.0));
    vec3 c = t.rgb * diffuse * (0.9 + 0.1 * max(dot(n, L), 0.0)); float sp = pow(max(dot(n, normalize(L + v)), 0.0), 70.0); c += vec3(1.0, 0.98, 0.95) * sp * sheen * (1.0 - dot(c, vec3(0.3, 0.5, 0.2)) * 0.6);
    c += glow * vec3(0.9, 0.62, 1.0) * 0.06 * (0.5 + 0.5 * sin(time * 1.7));
    // ---- the enchantment (gfx: ui3d/cardmagic.js): gold leaf glints with the tilt, script writes itself in, runes crawl
    vec4 mk = texture2D(mask, vec2(vUv.x, 1.0 - vUv.y)); float tw = 0.5 + 0.5 * sin(time * (0.7 + hc * 1.9) + hc * 37.0);
    if (mk.r > 0.0) { vec3 gn = normalize(n + vec3(hc - 0.5, h21(cell + 3.7) - 0.5, 0.0) * 1.2); float gs = pow(max(dot(reflect(-v, gn), normalize(vec3(-0.25, 0.55, 1.0))), 0.0), 30.0);
      if (mg.x > 2.5) c = c * (0.55 + 0.75 * tw * tw) + vec3(0.9, 0.92, 1.0) * pow(tw, 6.0) * 0.5 * mk.r; // spell vellum: the stars breathe
      c += mk.r * vec3(1.0, 0.94, 0.74) * (gs * 1.5 + pow(tw, 8.0) * 0.3); }
    if (mk.b > 0.3 && mk.b < 0.7) { float w = mg.y - mk.g; if (w > 0.0) { float pl = 0.5 + 0.5 * sin(time * 1.5 - mk.g * 22.0); c = mix(c, mix(vec3(0.74, 0.52, 0.2), vec3(0.98, 0.82, 0.46), pl), 0.95) + vec3(1.0, 0.97, 0.86) * clamp(1.0 - w * 7.0, 0.0, 1.0); } } // folio script
    else if (mk.b > 0.7) { float cr = pow(max(0.0, cos(6.2832 * (mk.g * 3.0 - time * 0.08))), 12.0); float gw = max(0.3 + 0.2 * sin(time * 0.9 + mk.g * 6.0), cr) * clamp(mg.y * 1.4, 0.0, 1.0); c = mix(c * 0.45, mix(vec3(0.62, 0.42, 0.16), vec3(1.0, 0.93, 0.7), cr), gw); } // grimoire runes
    if (mg.z > -0.5) { vec2 cu = (cell + 0.5) / vec2(120.0, 168.0); float b = abs(cu.x * 0.8 + (1.0 - cu.y) * 0.6 - mg.z); float band = step(b, 0.03) + step(b, 0.065) * 0.5; c += band * (mk.r * 0.9 + (mk.b > 0.3 ? 0.4 : 0.025)) * vec3(1.0, 0.96, 0.82); } // the hover light sweep
    c = mix(c, vec3(1.0, 0.97, 0.9), flare * 0.72); // a grimoire's page-light as it is played
    if (mg.w > 0.0) c = mix(c, vec3(1.0, 0.86, 0.5) * 1.25, clamp((mg.w - th) * 9.0, 0.0, 1.0)); // cells turn to gold before they go
    gl_FragColor = vec4(c, fade);
    #include <colorspace_fragment>
  }`;
const BLANK = new THREE.DataTexture(new Uint8Array([140, 120, 84, 255]), 1, 1); BLANK.needsUpdate = true;
const NOMASK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); NOMASK.needsUpdate = true;
export function cardFaceMat(map, { sheen = 0.14, paper = false, back = null, age = 0.22, glow = 0, form = null } = {}) {
  const U = { map: { value: map }, pic: { value: BLANK }, bmap: { value: back || BLANK }, mask: { value: form ? maskTex(form) : NOMASK }, mg: { value: new THREE.Vector4(form ? TIER[form] : 0, 1, -1, 0) }, flare: { value: 0 }, picRect: { value: PIC_RECT }, picK: { value: 0 }, diffuse: { value: new THREE.Color(1, 1, 1) }, sheen: { value: sheen }, fade: { value: 1 }, smear: { value: new THREE.Vector2() },
    bend: { value: new THREE.Vector3() }, size: { value: new THREE.Vector2(CARD_W, CARD_H) }, paper: { value: paper ? 1 : 0 }, age: { value: age }, glow: { value: glow }, time: GLOBAL_T };
  const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: FACE_VS, fragmentShader: FACE_FS, toneMapped: false, side: paper ? THREE.DoubleSide : THREE.FrontSide }); m.name = 'cardFace';
  Object.defineProperty(m, 'map', { get: () => U.map.value, set: (v) => { U.map.value = v; } }); m.color = U.diffuse.value; return m;
}
const GLOBAL_T = { value: 0 };

// ---------------------------------------------------------------- the forms (shared geometry + materials)
let F = null;
function pix(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
let _s = 9; const rnd = () => ((_s = (_s * 16807) % 2147483647) / 2147483647);
const LEATHER3 = { matter: 0x5a2418, law: 0x1e2a4e, energy: 0x5e2a10, tool: 0x1e4234, power: 0x2e1838, move: 0x2e1838 };
const GRIM3 = { matter: 0x2e0e10, law: 0x10142e, energy: 0x2e120a, tool: 0x0e2218, power: 0x1e0e2a, move: 0x1e0e2a };
const RIBBON = { matter: 0x8a1a22, law: 0x2a4a8a, energy: 0xb8661a, tool: 0x2a6a4a, power: 0x6a2a8a, move: 0x8a1a22 };
const GEM = { matter: 0xd83a3a, law: 0x4a8ae8, energy: 0xf0a030, tool: 0x3ac88a, power: 0xb86ae8, move: 0xb86ae8 };
function forms() {
  if (F) return F; const W = CARD_W, H = CARD_H;
  const leaves = (P) => (g, w, h) => { for (let x = 0; x < w; x++) { const k = x % 7 === 0 ? 3 : x % 3 === 0 ? 2 : x % 2 ? 0 : 1; for (let y = 0; y < h; y++) { g.fillStyle = P[(y % 9 === (x * 5) % 9 && k < 2) ? 2 : k]; g.fillRect(x, y, 1, 1); } } };
  const pagesTex = pix(64, 16, leaves(['#f0e6cc', '#dccca6', '#b8a47c', '#8a7452'])); // the page block's edge: stacked leaves, a darker one every few (pixel art)
  const giltTex = pix(64, 16, leaves(['#ffe9a0', '#e8bc58', '#b8862e', '#6a4614'])); // gilt edges: gold leaf laid over the leaves
  const brassTex = pix(16, 16, (g, w, h) => { for (let y = 0; y < h; y++) { g.fillStyle = ['#fff0b0', '#e0b452', '#b8862e', '#8a6220', '#b8862e'][Math.min(4, Math.floor(y / 3.4))]; g.fillRect(0, y, w, 1); } g.fillStyle = '#5a3a10'; for (let i = 0; i < 14; i++) g.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 1); });
  const leatherTex = pix(32, 32, (g, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = Math.sin(x * 1.7 + Math.sin(y * 0.9) * 2) + Math.sin(y * 1.3 + x * 0.4) + (rnd() - 0.5) * 1.6; g.fillStyle = n > 1.1 ? '#f4f0ea' : n > 0.1 ? '#d8d0c6' : n > -1.0 ? '#b8ada2' : '#8c8278'; g.fillRect(x, y, 1, 1); } }); // pebbled grain (tinted by the leather colour)
  const endTex = pix(48, 64, (g, w, h) => { const C = ['#7a3a2a', '#c89a5a', '#2a3a5a', '#e8dcc0', '#5a2a3a', '#a86a3a']; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = Math.sin(y * 0.35 + Math.sin(x * 0.22 + y * 0.05) * 2.4 + Math.sin(x * 0.09) * 1.5); g.fillStyle = C[Math.floor((v * 0.5 + 0.5) * 5.99)]; g.fillRect(x, y, 1, 1); } });
  const ribbonTex = pix(8, 32, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = 0; x < w; x += 2) g.fillRect(x, 0, 1, h); g.clearRect(2, h - 5, 4, 5); g.clearRect(3, h - 7, 2, 2); });
  ribbonTex.wrapS = ribbonTex.wrapT = THREE.ClampToEdgeWrapping;
  const tri = (s, d) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(s, 0); sh.lineTo(s * 0.18, s * 0.18); sh.lineTo(0, s); sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: d * 0.4, bevelSize: d * 0.4, bevelSegments: 1 }); };
  const star = (ro, ri, n, d) => { const sh = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2; const r = i % 2 ? ri : ro; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) sh.lineTo(x, y); else sh.moveTo(x, y); } sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: d * 0.5, bevelSize: d * 0.5, bevelSegments: 1 }); };
  const oct = (r, d) => { const sh = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; const x = Math.cos(a) * r * (0.92 + (i % 3) * 0.05), y = Math.sin(a) * r * (0.92 + ((i + 1) % 3) * 0.05); if (i) sh.lineTo(x, y); else sh.moveTo(x, y); } sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: d * 0.5, bevelSize: d * 0.6, bevelSegments: 2 }); };
  const halfCyl = (r, h) => { const g = new THREE.CylinderGeometry(r, r, h, 10, 1, false, 0, Math.PI); g.rotateY(Math.PI); return g; }; // a rounded spine (and its raised bands): ten facets
  // the book block: rounded and backed like a real binding (the spine side bulges, the fore-edge is hollow), its edges
  // showing the stacked leaves; uv u always runs across the leaves so the stripes lie parallel to the boards
  const pageBlock = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d, 1, 1, 6); const P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const z = P.getZ(i) / d * 2; P.setX(i, P.getX(i) - 0.045 * (1 - z * z)); if (Math.abs(N.getY(i)) > 0.5) UV.setXY(i, P.getZ(i) / d + 0.5, P.getX(i) / w + 0.5); }
    g.computeVertexNormals(); return g; };
  F = {
    plane: new THREE.PlaneGeometry(W, H, 10, 14), flat: new THREE.PlaneGeometry(W, H),
    book: { T: FORM_T.book, board: slab(W + 0.04, H + 0.04, 0.06, { cut: 0.1, bevel: 0.022 }), /* bevelled boards, chamfered corners */ pages: pageBlock(W - 0.16, H - 0.2, FORM_T.book - 0.1), spine: halfCyl(FORM_T.book / 2 + 0.01, H), band: halfCyl(FORM_T.book / 2 + 0.035, 0.075), corner: tri(0.4, 0.022), rivet: new THREE.OctahedronGeometry(0.035, 0), ribbon: new THREE.PlaneGeometry(0.12, 0.95, 1, 4).translate(0, -0.475, 0) },
    grim: { T: FORM_T.grimoire, board: slab(W + 0.1, H + 0.1, 0.09, { cut: 0.16, bevel: 0.032 }), pages: pageBlock(W - 0.14, H - 0.16, FORM_T.grimoire - 0.16), spine: halfCyl(FORM_T.grimoire / 2 + 0.02, H + 0.08), band: halfCyl(FORM_T.grimoire / 2 + 0.05, 0.09), corner: tri(0.4, 0.03),
      gem: new THREE.IcosahedronGeometry(0.105, 0).scale(1, 1, 0.6), setting: new THREE.CylinderGeometry(0.15, 0.18, 0.06, 8).rotateX(Math.PI / 2).rotateZ(Math.PI / 8), strap: new THREE.BoxGeometry(0.34, 0.2, 0.03), strapEdge: new THREE.BoxGeometry(0.03, 0.2, FORM_T.grimoire + 0.1), plate: new THREE.BoxGeometry(0.17, 0.27, 0.05), hasp: new THREE.BoxGeometry(0.06, 0.1, 0.05), sigil: star(0.2, 0.09, 8, 0.03), sigil2: star(0.09, 0.04, 4, 0.03) },
    spell: { T: FORM_T.spell, edgeH: new THREE.BoxGeometry(W + 0.08, 0.05, 0.06), edgeV: new THREE.BoxGeometry(0.05, H, 0.06), seal: oct(0.3, 0.05), sealStar: star(0.17, 0.07, 6, 0.012), tail: new THREE.PlaneGeometry(0.1, 0.62, 1, 3).translate(0, -0.31, 0) },
    hit: { paper: new THREE.BoxGeometry(W, H, 0.06), spell: new THREE.BoxGeometry(W + 0.1, H + 0.1, 0.1), book: new THREE.BoxGeometry(W + 0.1, H, FORM_T.book), grimoire: new THREE.BoxGeometry(W + 0.2, H + 0.1, FORM_T.grimoire) },
    m: { pages: UIF({ map: pagesTex, roughness: 0.55, metalness: 0.2, color: 0xfff0d4 }), /* a folio: aged leaves with a faint gilt */ brass: UIF({ map: brassTex, color: 0xd8b070, metalness: 0.75, roughness: 0.38 }), gold: UIF({ map: brassTex, color: 0xffd890, metalness: 0.85, roughness: 0.28, emissive: 0x3a2408 }),
      grimPages: UIF({ map: giltTex, roughness: 0.3, metalness: 0.85, color: 0xffffff, emissive: 0x3a2a6a, emissiveIntensity: 0.3 }), /* gilt edges that breathe */ strap: UIF({ map: leatherTex, color: 0x3a2214, roughness: 0.7 }), wax: UIF({ map: leatherTex, color: 0x8a1a1e, roughness: 0.42, metalness: 0.05 }), waxDeep: UIF({ color: 0x5a0e12, roughness: 0.5 }),
      endpaper: UIF({ map: endTex, roughness: 0.85, color: 0xb8a890 }), leather: new Map(), ribbon: new Map(), gem: new Map(), leatherTex, ribbonTex },
    hitMat: new THREE.MeshBasicMaterial({ visible: false }),
  };
  return F;
}
const leatherMat = (hex) => { const M = forms().m; if (!M.leather.has(hex)) M.leather.set(hex, UIF({ map: M.leatherTex, color: new THREE.Color(hex).multiplyScalar(0.85), roughness: 0.68 })); return M.leather.get(hex); };
const ribbonMat = (hex) => { const M = forms().m; if (!M.ribbon.has(hex)) M.ribbon.set(hex, UIF({ map: M.ribbonTex, color: hex, roughness: 0.5, side: THREE.DoubleSide, alphaTest: 0.5 })); return M.ribbon.get(hex); };
const gemMat = (hex) => { const M = forms().m; if (!M.gem.has(hex)) M.gem.set(hex, UIF({ color: hex, emissive: hex, emissiveIntensity: 0.4, metalness: 0.2, roughness: 0.12, flatShading: true })); return M.gem.get(hex); };
const mk = (geo, mat, p, x = 0, y = 0, z = 0, ink = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.raycast = () => {}; p.add(m); if (ink) inkHull(m, ink); return m; };
const kindOf = (card) => (card.type === 'power' ? 'power' : card.type === 'move' ? 'move' : BASICS[card.petrified ? 'stone' : card.id]?.kind || 'matter');

/** build the body of a form around a face material: { group, face (mesh), back (mesh), extra: { ribbon, tails, glow } } */
function buildForm(form, kind, front, back) {
  const f = forms(); const W = CARD_W, H = CARD_H; const g = new THREE.Group(); const out = { group: g, extra: {} };
  if (form === 'paper') { const face = new THREE.Mesh(f.plane, front); face.castShadow = true; face.raycast = () => {}; g.add(face); out.face = face; return out; }
  if (form === 'spell') { const S = f.spell; const face = mk(f.plane, front, g); out.face = face; const b = mk(f.flat, back, g, 0, 0, -0.02); b.rotation.y = Math.PI; out.back = b;
    for (const s of [-1, 1]) { mk(S.edgeH, f.m.gold, g, 0, s * (H / 2 + 0.01), -0.01, 0.014); mk(S.edgeV, f.m.gold, g, s * (W / 2 + 0.01), 0, -0.01, 0.014); }
    const seal = new THREE.Group(); seal.position.set(0, -H / 2 + 0.12, 0.03); g.add(seal); mk(S.seal, f.m.wax, seal); mk(S.sealStar, f.m.waxDeep, seal, 0, 0, 0.07);
    out.extra.tails = [-1, 1].map((s) => { const t = mk(S.tail, ribbonMat(s < 0 ? 0x8a1a22 : 0xc8a050), seal, s * 0.09, -0.1, -0.02); t.rotation.z = s * 0.18; return t; }); return out; }
  const grim = form === 'grimoire'; const B = grim ? f.grim : f.book; const T = B.T; const bt = grim ? 0.09 : 0.06; const lea = leatherMat((grim ? GRIM3 : LEATHER3)[kind] || 0x5a2418);
  // the FRONT COVER is hinged at the spine (pivot on the board's inner face) so the inspect view can open the book
  const cover = new THREE.Group(); cover.position.set(-W / 2, 0, -bt); g.add(cover); const cv = new THREE.Group(); cv.position.set(W / 2, 0, bt); cover.add(cv); out.extra.cover = cover; out.extra.cv = cv; out.extra.bt = bt; out.extra.T = T;
  mk(B.board, lea, cv, 0, 0, -bt / 2, 0.016); const face = new THREE.Mesh(f.flat, front); face.position.z = 0.002; face.raycast = () => {}; cv.add(face); out.face = face;
  const endp = mk(f.flat, f.m.endpaper, cv, 0, 0, -bt - 0.002); endp.rotation.y = Math.PI; endp.scale.set(0.96, 0.97, 1);
  mk(B.board, lea, g, 0, 0, -T + bt / 2, 0.016); const bk = mk(f.flat, back, g, 0, 0, -T - 0.002); bk.rotation.y = Math.PI; out.back = bk;
  mk(B.pages, grim ? f.m.grimPages : f.m.pages, g, 0.03, 0, -T / 2, 0.012); mk(B.spine, lea, g, -W / 2 - (grim ? 0.03 : 0.0), 0, -T / 2);
  for (let i = 0; i < (grim ? 5 : 4); i++) mk(B.band, grim ? f.m.gold : lea, g, -W / 2 - (grim ? 0.03 : 0.0), (i / ((grim ? 5 : 4) - 1) - 0.5) * H * 0.78, -T / 2, 0.01); // raised bands over the cords
  const cw = grim ? W / 2 + 0.04 : W / 2, ch = grim ? H / 2 + 0.04 : H / 2;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = mk(B.corner, grim ? f.m.gold : f.m.brass, cv, sx * cw, sy * ch, 0.0); c.rotation.z = sx < 0 ? (sy < 0 ? 0 : -Math.PI / 2) : sy < 0 ? Math.PI / 2 : Math.PI; if (!grim) mk(f.book.rivet, f.m.brass, cv, sx * (cw - 0.12), sy * (ch - 0.12), 0.04);
    if (grim) { mk(B.setting, f.m.gold, cv, sx * (cw - 0.17), sy * (ch - 0.17), 0.045); mk(B.gem, gemMat(GEM[kind] || 0xb86ae8), cv, sx * (cw - 0.17), sy * (ch - 0.17), 0.085); } }
  if (grim) { for (const y of [0.42, -1.22]) { mk(B.strap, f.m.strap, cv, W / 2 - 0.1, y, 0.015); mk(B.strapEdge, f.m.strap, g, W / 2 + 0.06, y, -T / 2); mk(B.plate, f.m.gold, cv, W / 2 - 0.1, y, 0.035); mk(B.hasp, f.m.gold, cv, W / 2 - 0.2, y, 0.06); }
    const sig = mk(B.sigil, f.m.gold, cv, 0, -1.83, 0.0); sig.rotation.z = Math.PI / 8; mk(B.sigil2, gemMat(GEM[kind] || 0xb86ae8), cv, 0, -1.83, 0.035); out.extra.glow = true; }
  const rib = mk(B.ribbon || f.book.ribbon, ribbonMat(RIBBON[kind] || 0x8a1a22), g, 0.55, -H / 2 + 0.16, -T / 2); out.extra.ribbon = rib;
  return out;
}

export class Card3D {
  /** card: the card; opts.live false: a still picture (deck views), drawn once and kept */
  constructor(card, opts = {}) {
    this.card = card; this.live = opts.live !== false; this.form = null; this.mv0 = card.type === 'move' ? computeMove(flatten([card])) : null;
    this.mesh = new THREE.Mesh(forms().hit.paper, forms().hitMat); this.mesh.userData.card3d = this;
    this.group = new THREE.Group(); this.group.add(this.mesh); this.pivot = new THREE.Group(); this.group.add(this.pivot);
    this.pos = new Spring3(0, -14, 0, 13, 0.62); this.rx = new Spring(0, 12, 0.5); this.ry = new Spring(0, 12, 0.5); this.rz = new Spring(0, 12, 0.5); this.sc = new Spring(1, 16, 0.5); this.flip = new Spring(0, 10, 0.6);
    this.target = { x: 0, y: -14, z: 0, rz: 0, s: 1 }; this.tilt = { x: 0, y: 0 }; this.wob = Math.random() * 10; this.dead = false; this.hot = false; this.flex = new THREE.Vector2(); this.curl = 0.25 + Math.random() * 0.5;
    this.setFace(card, this.mv0);
  }
  /** (re)dress the card: its form (by rarity, or SPELL for a Move), its face, its living picture */
  setFace(card, move, live = null) {
    const form = cardRarity(card.type === 'move' ? card : card.petrified ? { id: 'stone' } : card); const kind = kindOf(card); const t = faceTex(card, move, live);
    if (form !== this.form || kind !== this.kind) { this.form = form; this.kind = kind; if (this.body) { this.pivot.remove(this.body.group); this.front?.dispose(); this.back?.dispose(); }
      this.front = cardFaceMat(t, { form, paper: form === 'paper', back: form === 'paper' ? formBackTex('paper', kind) : null, age: form === 'paper' ? 0.08 : 0.04, glow: form === 'grimoire' ? 1 : 0, sheen: form === 'paper' ? 0.08 : 0.16 }); this.writeT = 0;
      this.back = cardFaceMat(form === 'paper' ? formBackTex('paper', kind) : formBackTex(form, kind), { sheen: 0.1 }); this.body = buildForm(form, kind, this.front, this.back); this.pivot.add(this.body.group);
      if (this.motes) { this.pivot.remove(this.motes); this.motes.material.dispose(); } this.pivot.position.set(0, 0, 0); this.pivot.rotation.set(0, 0, 0); this.lev = 0; this.motes = makeMotes(form, CARD_W, CARD_H); if (this.motes) { this.motes.position.z = form === 'book' || form === 'grimoire' ? 0.02 : 0; this.pivot.add(this.motes); }
      this.mesh.geometry = forms().hit[form] || forms().hit.paper; this.mesh.position.z = form === 'book' || form === 'grimoire' ? -FORM_T[form] / 2 : 0; this.T = FORM_T[form]; }
    if (this.front.map !== t) { this.front.map = t; this.front.needsUpdate = true; }
    const key = card.type === 'move' ? 'mv:' + (move?.key || '') : card.id + (card.petrified ? '!' : ''); if (key !== this.picKey) { this.pic?.release(); this.pic = pictureFor(card, move); this.picKey = key; this.front.uniforms.picK.value = 0; }
  }
  refresh(move, live = null) { const c = this.card; const mv = move || (c.type === 'move' ? computeMove(flatten([c])) : null); this.setFace(c, mv, live); }
  showFace(card, move) { this.setFace(card, move); }
  setIcon() {} // (the old live 3D icon: the living picture replaces it)
  update(dt, t) {
    this.pos.setTarget(this.target.x, this.target.y, this.target.z); this.pos.update(dt);
    const vx = this.pos.vx, vy = this.pos.vy; const heavy = this.form === 'grimoire' ? 0.6 : this.form === 'book' ? 0.8 : 1;
    this.rx.target = Math.max(-0.35, Math.min(0.35, vy * 0.012 * heavy)) + this.tilt.x; this.ry.target = Math.max(-0.35, Math.min(0.35, -vx * 0.012 * heavy)) + this.tilt.y;
    this.rz.target = this.target.rz + Math.max(-0.4, Math.min(0.4, -vx * 0.01 * heavy));
    this.sc.target = this.target.s; for (const s of [this.rx, this.ry, this.rz, this.sc, this.flip]) s.update(dt);
    this.group.position.set(this.pos.x.value, this.pos.y.value, this.pos.z.value);
    this.group.rotation.set(this.rx.value + Math.sin(t * 1.3 + this.wob) * 0.015, this.ry.value + this.flip.value * Math.PI, this.rz.value + Math.sin(t * 0.9 + this.wob) * 0.01);
    this.group.scale.setScalar(this.sc.value); GLOBAL_T.value = t;
    // a paper leaf flexes against its motion (trailing edges lag) and keeps its own curl; ribbons and seal tails swing
    const fk = 1 - Math.exp(-dt * 10); this.flex.x += (Math.max(-1.2, Math.min(1.2, -vx * 0.035)) - this.flex.x) * fk; this.flex.y += (Math.max(-1.2, Math.min(1.2, vy * 0.035)) - this.flex.y) * fk;
    if (this.form === 'paper' || this.form === 'spell') this.front.uniforms.bend.value.set(this.flex.x * (this.form === 'spell' ? 0.3 : 1), this.flex.y * (this.form === 'spell' ? 0.3 : 1), this.form === 'spell' ? 0.1 : this.curl);
    const X = this.body?.extra; if (X?.ribbon) { X.ribbon.rotation.z = Math.max(-0.9, Math.min(0.9, vx * 0.03)) + Math.sin(t * 1.4 + this.wob) * 0.05; X.ribbon.rotation.x = Math.max(-0.8, Math.min(0.8, -vy * 0.025)) + 0.12; }
    if (X?.tails) X.tails.forEach((tl, i) => { tl.rotation.z = (i ? 0.18 : -0.18) + Math.max(-0.7, Math.min(0.7, vx * 0.025)) + Math.sin(t * 1.7 + i + this.wob) * 0.04; tl.rotation.x = Math.max(-0.7, Math.min(0.7, -vy * 0.02)); });
    // the living picture: asked for while the face is up and shown (hidden cards never render)
    this.magic(dt, t);
    if (this.pic) { let vis = this.flip.value < 0.5 && this.pos.y.value > -40; for (let o = this.group; o && vis; o = o.parent) if (!o.visible) vis = false;
      if (vis) { this.pic.request(this.hot, this.live); const tx = this.picOverride || this.pic.tex; if (tx) { if (this.front.uniforms.pic.value !== tx) this.front.uniforms.pic.value = tx; this.front.uniforms.picK.value = Math.min(1, this.front.uniforms.picK.value + dt * 4); } } }
    this.blur(dt);
  }
  // MOTION BLUR for flying cards: the face smears along the card's own velocity, and a translucent shutter ghost trails
  // a frame behind (lazily made, hidden whenever the card is slow, so a resting or hovered card is perfectly crisp)
  blur(dt) {
    const vx = this.pos.vx, vy = this.pos.vy, sp = Math.hypot(vx, vy); const k = Math.max(0, Math.min(1, (sp - 7) / 30)) * CARD_BLUR.k; const s = Math.max(0.2, this.sc.value);
    const fl = this.flip.value > 0.5 ? -1 : 1; const T = 1 / 40;
    this.front.uniforms.smear.value.set(k > 0 ? (vx * T * fl) / (CARD_W * s) : 0, k > 0 ? (vy * T) / (CARD_H * s) : 0); this.back.uniforms.smear.value.set(k > 0 ? (-vx * T * fl) / (CARD_W * s) : 0, k > 0 ? (vy * T) / (CARD_H * s) : 0);
    if (k <= 0.02) { if (this.ghost) this.ghost.visible = false; return; }
    if (!this.ghost) { this.gmat = cardFaceMat(this.front.map, { sheen: 0 }); this.gmat.transparent = true; this.gmat.depthWrite = false; this.gmat.side = THREE.DoubleSide; this.ghost = new THREE.Mesh(ghostGeo, this.gmat); this.ghost.renderOrder = -1; this.ghost.raycast = () => {}; this.group.add(this.ghost); }
    this.gmat.map = fl > 0 ? this.front.map : this.back.map; this.gmat.uniforms.fade.value = 0.34 * k; this.gmat.uniforms.smear.value.copy((fl > 0 ? this.front : this.back).uniforms.smear.value).multiplyScalar(1.6);
    this.ghost.visible = true; _gq.copy(this.group.quaternion).invert(); this.ghost.position.set(-vx * T * 0.9, -vy * T * 0.9, -0.05).applyQuaternion(_gq).divideScalar(s);
  }
  // THE ENCHANTMENT: the script writes itself in once the face is up; hover sweeps a light across the gilt; a hovered
  // grimoire rises off the table with its motes gathering into an orbit; a played card burns into gold (see cardmagic.js)
  magic(dt, t) {
    const U = this.front.uniforms; if (!U.mg) return; const up = this.flip.value < 0.5; if (this.motes) tickMagic();
    if (up && this.writeT < 2) { this.writeT += dt; U.mg.value.y = Math.min(1.3, this.writeT / 1.15); }
    if (this.hot && !this._hot0 && up) this.sweepT = 0; this._hot0 = this.hot;
    if (this.sweepT != null) { this.sweepT += dt; U.mg.value.z = -0.12 + this.sweepT * 2.4; if (this.sweepT > 0.7) { this.sweepT = null; U.mg.value.z = -1; } }
    if (this.form === 'grimoire') { this.lev = (this.lev || 0) + ((this.hot && !this.dis ? 1 : 0) - (this.lev || 0)) * (1 - Math.exp(-dt * 3.2)); const L = this.lev; this.pivot.position.y = L * (0.2 + Math.sin(t * 1.7 + this.wob) * 0.05); this.pivot.rotation.x = -L * (0.07 + Math.sin(t * 1.3 + this.wob) * 0.02); this.pivot.rotation.z = L * Math.sin(t * 0.9 + this.wob) * 0.025; }
    if (this.motes) { this.motes.material.uniforms.lev.value = this.form === 'grimoire' ? this.lev : 0; this.motes.visible = up && !this.dis; this.motes.renderOrder = (this.body.face?.renderOrder || 0) + 1; }
    const D = this.dis; if (!D) return; D.t += dt; const g = this.form === 'grimoire';
    U.mg.value.w = Math.max(0, (D.t - 0.07) / 0.42) * 1.25; U.flare.value = Math.max(0, 1 - Math.abs(D.t - 0.06) / (g ? 0.16 : 0.08)) * (g ? 1 : 0.45);
    if (!D.fired && D.t > 0.06) { D.fired = true; const face = this.body.face; this.body.group.traverse((o) => { if (o.isMesh && o !== face) o.visible = false; }); this.disposeGhost();
      let sc = this.group; while (sc.parent) sc = sc.parent; this.group.updateMatrixWorld(true); const to = D.to || this.group.position.clone().add(new THREE.Vector3(0, 6, 0)); D.burst = playBurst(sc, face.matrixWorld, to, CARD_W, CARD_H); }
    if (D.burst) { D.burst.material.uniforms.t.value = D.t - 0.06; if (D.t > 0.7) { D.burst.userData.done(); D.burst = null; } }
  }
  /** the card is played: it flares, burns into gold cells and streams to `to` (scene space; null: upward) */
  dissolve(to = null) { if (this.dis) return; this.dis = { t: 0, to: to ? new THREE.Vector3(to.x, to.y, to.z || 0) : null }; this.hot = false; this.target = { ...this.target, y: this.target.y + 0.5, z: (this.target.z || 0) + 1 }; }
  /** undo a dissolve (the play was refused after all) */
  restore() { if (!this.dis) return; this.dis.burst?.userData.done(); this.dis = null; const U = this.front.uniforms; U.mg.value.w = 0; U.flare.value = 0; this.body.group.traverse((o) => { if (o.isMesh) o.visible = true; }); }
  disposeGhost() { if (this.ghost) { this.group.remove(this.ghost); this.gmat.dispose(); this.ghost = null; } }
  /** release the living picture (the card is gone) */
  dispose() { this.disposeGhost(); this.dis?.burst?.userData.done(); this.motes?.material.dispose(); this.pic?.release(); this.pic = null; this.picKey = null; this.front?.dispose(); this.back?.dispose(); }
}
const _gq = new THREE.Quaternion();
export const CARD_BLUR = { k: 0 }; // (remake) UI objects are never smeared (was 1) // 0 turns card motion blur off (settings / tests)
const ghostGeo = new THREE.PlaneGeometry(CARD_W, CARD_H).translate(0, 0, 0.024);
// the grimoires' pages breathe (one shared material)
let _breathT = 0; function breathe(dt) { _breathT += dt; const m = F?.m.grimPages; if (m) m.emissiveIntensity = 0.22 + 0.2 * (0.5 + 0.5 * Math.sin(_breathT * 1.6)); for (const [, gm] of F?.m.gem || []) gm.emissiveIntensity = 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(_breathT * 1.6 + 0.8)); }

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
      const k = i - (n - 1) / 2; let x = k * sp; let y = baseY - k * k * 0.08; let rz = -k * 0.05; let z = i * 0.06 + depth; let sc = 1.02;
      depth += Math.max(...s.views.map((v) => v.T || 0.02)) * 0.92; // books and grimoires stack by their real thickness
      if (this.hover && this.hover !== s && !this.drag) { const hi = this.slots.indexOf(this.hover); x += (i < hi ? -1 : 1) * Math.max(0, 1.5 - Math.abs(i - hi) * 0.35); }
      if (this.hover === s && !this.drag) { const big = COARSE_H ? 2.3 : 1.75; y = baseY + 1.0 + big * 1.35; rz = 0; z = 8; sc = big; } // Balatro-style: the hovered card rises big and readable
      if (this.dropTarget?.slot === s) { y = baseY + 1.1; sc = 1.15; z = 5; }
      if (this.selected?.has(s.uid)) { y = baseY + 2.0; rz = 0; z = 6; } // marked to discard
      if (this.inspecting === s) { y = baseY - 1.2; sc = 0.6; } // flown up into the inspect view (its stand-in leaves a gap)
      if (this.hideAll) { y = baseY - 7; }
      s.base = { x, y, z, rz, sc };
      if (this.drag?.slot === s) return;
      const marked = !!this.selected?.has(s.uid); s.views.forEach((v, j) => { if (v.dis) return; v.hot = this.hover === s; const off = s.views.length - 1 - j; v.target = { x: x - off * 0.18, y: y + off * 0.38, z: z - off * 0.08 - off * (v.T || 0.02), rz: rz + off * 0.06, s: sc }; v.tilt.x = 0; v.tilt.y = 0; v.front.color.setRGB(1, marked ? 0.62 : 1, marked ? 0.55 : 1); });
    });
  }
  /** the hover voice of a slot's top card (paper flutter, page, grimoire chime, spell sparkle) */
  hoverSfx(s) { const v = s?.views[s.views.length - 1]; if (v) hoverSfx(audio, v.form); }
  /** these cards were played at `to` (UI scene space): they burn into gold and stream there */
  markPlayed(uids, to) { for (const uid of uids) this.views.get(uid)?.dissolve(to); }
  unplay(uids) { for (const uid of uids) this.views.get(uid)?.restore(); }
  pick(hits) { for (const h of hits) { const v = h.object.userData.card3d; if (!v) continue; const s = this.slots.find((sl) => sl.views.includes(v)); if (s) return s; } return null; }
  update(dt, t) {
    breathe(dt);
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
export { buildForm, kindOf };
