// THE FOUR MENU OBJECTS of the tower menu (menu agent): small, finely made 3D instruments floating bottom-left, each
// alive under the pointer (motion, light and sound; the scene plays the sounds):
//   STUDIES  a brass-and-glass ALEMBIC on a walnut stand: a spirit burner flickers under a round-bottomed flask of
//            glowing liquor, a swan neck runs to a receiving vial. Hover: the flame climbs, the liquor boils (bubbles
//            rise) and brightens. A completed study waiting to be claimed turns the liquor to molten gold.
//   STARS    a brass TELESCOPE on a walnut tripod over an unrolled lapis STAR CHART (a gold-inked constellation). Hover:
//            the telescope swings, its lens and the chart's stars ignite. An earned achievement waiting to be claimed
//            makes the chart glow gold.
//   JOURNAL  a stitched leather book with brass corners, a gilt apple, a red ribbon and a buckled strap. Hover: the
//            strap swings free, the cover lifts and the pages riffle; open: it opens wide.
//   SETTINGS two meshing brass GEARS around an engraved dial. Hover: the train turns; press: a quick wind.
//   const I = makeIcon('studies'); group.add(I.group); I.update(dt, t, hover 0..1, { ready, open })
// Every solid part gets a thin black ink hull (the UI layer has no ink pass). MenuShelf, FocusApple and QuitScrap below.
import * as THREE from 'three';
import { tex, lathe, tube, cbox, extrude, shape, facet } from '../models/lowprops.js';
import { gearGeo } from '../models/tower.js';
import { inkHull, Surf, waxSeal, RAMP } from './craft.js';
import { Tag, Backdrop, lift } from './worldkit.js';
import { Spring } from '../core/tween.js';
import { apple as apple3 } from '../models/props3d.js';
import { audio } from '../core/audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const MAT = new Map();
/** realistic lit low-poly material: a hand-pixelled texture, real metalness for the env reflections, flat facets */
function smat(kind, { metal = 0, rough = 0.6, color = 0xffffff, emissive = 0, ei = 1 } = {}) {
  const k = [kind, metal, rough, color, emissive, ei].join('|'); let m = MAT.get(k); if (m) return m;
  m = new THREE.MeshStandardMaterial({ map: kind ? tex(kind) : null, color: new THREE.Color(color), metalness: metal, roughness: rough, flatShading: true, emissive: new THREE.Color(emissive), emissiveIntensity: ei }); MAT.set(k, m); return m;
}
const brass = () => smat('brass', { metal: 0.9, rough: 0.32 }), gold = () => smat('gold', { metal: 0.95, rough: 0.26 }), walnut = () => smat('walnut', { rough: 0.7 });
function glass(tint = 0xcfe8ff, op = 0.3) { return new THREE.MeshStandardMaterial({ color: tint, metalness: 0.1, roughness: 0.04, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, flatShading: true, envMapIntensity: 2.2 }); }
const add = (p, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo.index ? facet(geo, 3) : geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; p.add(o); return o; };
const star4 = (r, k = 0.38) => { const p = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 2; const rr = i % 2 ? r * k : r; p.push([Math.cos(a) * rr, Math.sin(a) * rr]); } return extrude(shape(p), r * 0.22, r * 0.06); };

// ---------------------------------------------------------------- STUDIES: the alembic
function alembic() {
  const g = new THREE.Group(); const liquorM = new THREE.MeshStandardMaterial({ color: 0x1a8a7a, emissive: 0x2ad8b0, emissiveIntensity: 0.9, roughness: 0.2, flatShading: true, transparent: true, opacity: 0.92 });
  add(g, cbox(0.62, 0.06, 0.36, 0.015), walnut(), 0, -0.36, 0); add(g, cbox(0.56, 0.02, 0.3, 0.008), brass(), 0, -0.322, 0);
  // the spirit burner and its flame
  add(g, lathe([[0.0005, 0], [0.07, 0], [0.085, 0.03], [0.07, 0.07], [0.025, 0.085], [0.02, 0.11], [0.0005, 0.11]], 8), brass(), -0.08, -0.31, 0);
  const flameM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.9, 0.35), toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false });
  const flame = add(g, lathe([[0.0005, 0], [0.022, 0.02], [0.018, 0.05], [0.0005, 0.1]], 5), flameM, -0.08, -0.2, 0); flame.castShadow = false; flame.userData.noInk = true;
  // the tripod ring that holds the flask
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; add(g, cbox(0.012, 0.2, 0.012, 0.003), brass(), -0.08 + Math.cos(a) * 0.1, -0.24, Math.sin(a) * 0.1, Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); }
  const ring = add(g, new THREE.TorusGeometry(0.1, 0.008, 4, 12), brass(), -0.08, -0.15, 0, Math.PI / 2);
  // the flask: a round bulb (faceted), a long neck; the liquor inside
  const prof = [[0.0005, -0.16], [0.07, -0.15], [0.115, -0.1], [0.13, -0.03], [0.115, 0.04], [0.07, 0.085], [0.034, 0.11], [0.03, 0.26], [0.04, 0.28]];
  const flask = add(g, lathe(prof, 9), glass(0xe8f4ff, 0.16), -0.08, -0.0, 0); flask.castShadow = false; flask.renderOrder = 3;
  const liq = add(g, lathe([[0.0005, -0.15], [0.065, -0.142], [0.105, -0.1], [0.118, -0.04], [0.11, 0.0], [0.0005, 0.0]], 9), liquorM, -0.08, -0.0, 0); liq.castShadow = false; liq.renderOrder = 2;
  add(g, new THREE.TorusGeometry(0.036, 0.01, 4, 10), brass(), -0.08, 0.2, 0, Math.PI / 2);
  // the swan neck to the receiving vial
  const neck = add(g, tube([[-0.08, 0.28, 0], [-0.06, 0.36, 0], [0.04, 0.34, 0], [0.14, 0.18, 0], [0.19, 0.0, 0]], 0.012, { seg: 14, rad: 5 }), glass(0xe8f4ff, 0.4)); neck.castShadow = false;
  const vial = add(g, lathe([[0.0005, -0.08], [0.04, -0.075], [0.05, -0.04], [0.045, 0.02], [0.02, 0.05], [0.018, 0.07]], 7), glass(0xf4ecff, 0.3), 0.2, -0.24, 0); vial.castShadow = false;
  const drop = add(g, lathe([[0.0005, -0.07], [0.035, -0.065], [0.042, -0.04], [0.0005, -0.035]], 7), liquorM, 0.2, -0.24, 0); drop.castShadow = false;
  add(g, cbox(0.016, 0.18, 0.016, 0.004), brass(), 0.26, -0.24, 0); add(g, new THREE.TorusGeometry(0.05, 0.007, 4, 10), brass(), 0.2, -0.18, 0, Math.PI / 2);
  // bubbles
  const bubM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xc8fff0, emissiveIntensity: 1.2, transparent: true, opacity: 0.8, flatShading: true, depthWrite: false }); const bubs = [];
  for (let i = 0; i < 7; i++) { const b = add(g, new THREE.OctahedronGeometry(0.012 + (i % 3) * 0.004, 0), bubM, -0.08, -0.1, 0); b.castShadow = false; b.userData.ph = i / 7; bubs.push(b); }
  const light = new THREE.PointLight(0x5af0d0, 0.6, 1.6, 1.8); light.position.set(-0.08, -0.05, 0.25); g.add(light);
  const fl = new THREE.PointLight(0xffa040, 0.4, 1.2, 1.8); fl.position.set(-0.08, -0.18, 0.15); g.add(fl);
  const teal = new THREE.Color(0x2ad8b0), goldC = new THREE.Color(0xffb830);
  return { group: g, update(dt, t, h, o = {}) { const k = h; const boil = 0.25 + k * 0.75; const want = o.ready ? goldC : teal; liquorM.emissive.lerp(want, Math.min(1, dt * 3)); liquorM.color.copy(liquorM.emissive).multiplyScalar(0.55);
    liquorM.emissiveIntensity = 0.7 + k * 0.9 + (o.ready ? 0.4 + Math.sin(t * 4) * 0.3 : 0); light.color.copy(liquorM.emissive); light.intensity = 0.5 + k * 1.6 + (o.ready ? 0.8 : 0);
    const f = 1 + k * 0.9 + Math.sin(t * 23) * 0.12 + Math.sin(t * 37) * 0.08; flame.scale.set(1 + k * 0.3, f, 1 + k * 0.3); fl.intensity = 0.3 + k * 0.9 + Math.sin(t * 29) * 0.08;
    for (const b of bubs) { const u = (t * (0.35 + boil * 0.9) + b.userData.ph) % 1; b.visible = k > 0.05 || o.ready; b.position.set(-0.08 + Math.sin(u * 9 + b.userData.ph * 20) * 0.05 * (1 - u), -0.13 + u * 0.12, Math.cos(b.userData.ph * 30) * 0.04 * (1 - u)); b.scale.setScalar(0.4 + u); }
    drop.scale.y = 1 + Math.sin(t * 2) * 0.05; } };
}

// ---------------------------------------------------------------- STARS: a brass telescope on its tripod over an unrolled star chart
let CHART = null;
function chartTex() { // a lapis sky chart: graticule, a constellation inked in gold, pixel stars
  if (CHART) return CHART; const w = 64, h = 40; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); let a = 77; const r = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  const NV = ['#0a0e26', '#101838', '#182450', '#22306a']; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { g.fillStyle = NV[Math.min(3, Math.max(0, ((Math.sin(x * 0.17) + Math.cos(y * 0.23 + x * 0.05)) * 0.8 + 1.6 + r() * 0.5) | 0))]; g.fillRect(x, y, 1, 1); }
  g.fillStyle = '#34447e'; for (let x = 8; x < w; x += 12) for (let y = 0; y < h; y += 2) g.fillRect(x, y, 1, 1); for (let y = 6; y < h; y += 12) for (let x = 0; x < w; x += 2) g.fillRect(x, y, 1, 1);
  for (let i = 0; i < 70; i++) { const v = r(); g.fillStyle = v > 0.85 ? '#e8ecff' : v > 0.5 ? '#8a9ad8' : '#4e5c9c'; g.fillRect((r() * w) | 0, (r() * h) | 0, 1, 1); }
  const P = [[10, 28], [20, 18], [31, 22], [40, 12], [52, 16], [46, 30]]; g.fillStyle = '#c89a3a'; for (let i = 0; i < P.length - 1; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1]; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k += 2) g.fillRect(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), 1, 1); }
  for (const [x, y] of P) { g.fillStyle = '#fff4c8'; g.fillRect(x, y, 1, 1); g.fillStyle = '#f2c868'; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.fillRect(x + dx, y + dy, 1, 1); }
  g.fillStyle = '#c8a050'; for (let x = 0; x < w; x++) { g.fillRect(x, 0, 1, 1); g.fillRect(x, h - 1, 1, 1); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; CHART = { tex: t, P: P.map(([x, y]) => [x / w, y / h]) }; return CHART;
}
function telescope() {
  const g = new THREE.Group(); const C = chartTex();
  // the star chart, unrolled over the stand's foot, its ends curling round two walnut rollers
  const sheet = new THREE.PlaneGeometry(0.66, 0.4, 10, 1); { const p = sheet.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.pow(Math.abs(x) / 0.33, 4) * 0.05); } sheet.rotateX(-Math.PI / 2); sheet.computeVertexNormals(); }
  const chartM = new THREE.MeshStandardMaterial({ map: C.tex, roughness: 0.85, emissive: 0x2a2a6a, emissiveIntensity: 0.25, emissiveMap: C.tex, side: THREE.DoubleSide });
  const ch = new THREE.Mesh(sheet, chartM); ch.position.set(0, -0.44, 0.06); ch.rotation.y = -0.18; ch.receiveShadow = true; g.add(ch); inkHull(ch, 0.006);
  for (const s of [-1, 1]) { const rl = add(ch, lathe([[0.0005, -0.23], [0.034, -0.22], [0.034, 0.22], [0.0005, 0.23]], 7), walnut(), s * 0.345, 0.03, 0, Math.PI / 2, 0, 0); rl.rotation.set(Math.PI / 2, 0, 0); }
  // gold stars over the chart's figure (they ignite on hover; pulse gold when an achievement waits)
  const starM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.3, 0.8), toneMapped: false }); const stars = [];
  for (const [u, v] of C.P) { const st = add(ch, star4(0.026), starM, (u - 0.5) * 0.66, 0.012, (v - 0.5) * 0.4, -Math.PI / 2, 0, 0); st.castShadow = false; st.userData.noInk = true; stars.push(st); }
  // the tripod: three walnut legs, a brass head, a fork
  const head = V(0, -0.05, -0.02);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.6; const foot = V(Math.cos(a) * 0.24, -0.44, Math.sin(a) * 0.16 - 0.02); const d = foot.clone().sub(head); const L = d.length();
    const leg = add(g, cbox(0.028, L, 0.028, 0.006), walnut()); leg.position.copy(head).lerp(foot, 0.5); leg.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); add(g, cbox(0.04, 0.03, 0.04, 0.008), brass(), foot.x, foot.y + 0.01, foot.z); }
  add(g, lathe([[0.0005, -0.03], [0.05, -0.03], [0.06, 0.0], [0.035, 0.03], [0.0005, 0.035]], 8), brass(), head.x, head.y, head.z);
  const yaw = new THREE.Group(); yaw.position.set(head.x, head.y + 0.04, head.z); g.add(yaw); for (const s of [-1, 1]) add(yaw, cbox(0.014, 0.1, 0.03, 0.004), brass(), s * 0.06, 0.05, 0);
  const pitch = new THREE.Group(); pitch.position.y = 0.09; yaw.add(pitch);
  // the tube: a tapering brass barrel with draw tubes, gilt bands, a dew cap and an eyepiece
  const prof = [[0.0005, -0.34], [0.016, -0.34], [0.02, -0.3], [0.03, -0.28], [0.03, -0.2], [0.038, -0.18], [0.04, 0.0], [0.046, 0.02], [0.046, 0.2], [0.05, 0.22], [0.06, 0.24], [0.062, 0.34], [0.052, 0.34]];
  const tubeM = add(pitch, lathe(prof, 10), brass()); for (const y of [-0.18, 0.02, 0.22]) add(pitch, new THREE.TorusGeometry(prof.find((q) => q[1] >= y)[0] + 0.004, 0.006, 4, 12), gold(), 0, y, 0, Math.PI / 2, 0, 0); void tubeM;
  const lensM = new THREE.MeshStandardMaterial({ color: 0x8ab0ff, emissive: 0x6a8aff, emissiveIntensity: 0.4, metalness: 0.2, roughness: 0.05, flatShading: true }); const lens = add(pitch, new THREE.CircleGeometry(0.05, 10), lensM, 0, 0.335, 0, -Math.PI / 2, 0, 0); lens.userData.noInk = true;
  add(pitch, cbox(0.03, 0.05, 0.03, 0.006), smat('iron', { metal: 0.85, rough: 0.4 }), 0.05, -0.05, 0); // the finder's clamp
  add(pitch, lathe([[0.0005, -0.07], [0.012, -0.07], [0.012, 0.07], [0.0005, 0.07]], 6), brass(), 0.07, -0.04, 0, 0, 0, 0); // the finder scope
  pitch.rotation.set(0, 0, -0.95);
  const light = new THREE.PointLight(0x9ab0ff, 0.5, 1.8, 1.8); light.position.set(0, -0.2, 0.4); g.add(light);
  const vio = new THREE.Color(0x2a2a6a), goldC = new THREE.Color(0xc89020);
  return { group: g, kick() { yaw.userData.k = 1; }, update(dt, t, h, o = {}) { const k = h; yaw.userData.k = Math.max(0, (yaw.userData.k || 0) - dt * 1.5);
    yaw.rotation.y = Math.sin(t * 0.4) * 0.25 + k * Math.sin(t * 1.3) * 0.5 + (yaw.userData.k || 0) * Math.sin(t * 9) * 0.25; pitch.rotation.z = -0.95 + Math.sin(t * 0.31) * 0.06 + k * 0.2;
    chartM.emissive.lerp(o.ready ? goldC : vio, Math.min(1, dt * 3)); chartM.emissiveIntensity = 0.22 + k * 0.5 + (o.ready ? 0.4 + Math.sin(t * 4) * 0.3 : 0); lensM.emissiveIntensity = 0.35 + k * 1.2; light.intensity = 0.4 + k * 1.6 + (o.ready ? 0.8 : 0);
    stars.forEach((s, i) => { const tw = 0.75 + 0.25 * Math.sin(t * 5 + i * 2.1); s.scale.setScalar(Math.max(0.15, (0.45 + k * 0.9 + (o.ready ? 0.4 : 0)) * tw)); s.rotation.y = t * 0.8 + i; }); } };
}

// ---------------------------------------------------------------- JOURNAL: the leather book
function book() {
  const g = new THREE.Group(); const leather = smat('leather', { rough: 0.75, color: 0xb06048 }); const pagesM = smat('parch', { rough: 0.9 });
  const body = new THREE.Group(); g.add(body); body.rotation.x = 0.95;
  const pages = add(body, cbox(0.5, 0.07, 0.37, 0.01), pagesM, 0.01, 0.045, 0); void pages;
  add(body, cbox(0.56, 0.022, 0.41, 0.006), leather, 0, 0, 0); add(body, cbox(0.04, 0.11, 0.41, 0.01), leather, -0.27, 0.05, 0); // back board, spine
  for (const z of [-0.12, 0, 0.12]) add(body, cbox(0.046, 0.115, 0.02, 0.005), gold(), -0.272, 0.05, z); // raised spine bands
  const hinge = new THREE.Group(); hinge.position.set(-0.27, 0.1, 0); body.add(hinge);
  add(hinge, cbox(0.56, 0.022, 0.41, 0.006), leather, 0.28, 0, 0);
  for (const [x, z] of [[0.52, -0.17], [0.52, 0.17]]) add(hinge, cbox(0.07, 0.03, 0.07, 0.008), brass(), x, 0.004, z); // brass corners
  const apple = add(hinge, extrude(shape([[0, -0.07], [0.05, -0.065], [0.07, -0.02], [0.065, 0.03], [0.035, 0.055], [0.008, 0.045], [0, 0.04], [-0.008, 0.045], [-0.035, 0.055], [-0.065, 0.03], [-0.07, -0.02], [-0.05, -0.065]]), 0.01, 0.004), gold(), 0.29, 0.016, 0, -Math.PI / 2);
  add(hinge, cbox(0.012, 0.01, 0.05, 0.003), gold(), 0.3, 0.018, -0.07); void apple;
  const clasp = add(hinge, cbox(0.08, 0.028, 0.06, 0.006), brass(), 0.56, -0.03, 0);
  const ribbon = add(body, cbox(0.02, 0.004, 0.14, 0.001), smat('clothRed', { rough: 0.8 }), 0.12, 0.012, 0.25); void ribbon; void clasp;
  const strap = new THREE.Group(); strap.position.set(0.24, 0.05, 0); body.add(strap); const strapM = smat('leather', { rough: 0.7, color: 0x6a3a28 }); add(strap, cbox(0.05, 0.135, 0.07, 0.01), strapM, 0.045, 0.0, 0); add(strap, cbox(0.2, 0.012, 0.07, 0.004), strapM, -0.05, 0.07, 0); const buckle = add(strap, new THREE.TorusGeometry(0.036, 0.009, 4, 8), brass(), 0.06, 0.018, 0, 0, Math.PI / 2, 0); void buckle;
  const leaves = []; for (let i = 0; i < 4; i++) { const p = new THREE.Group(); p.position.set(-0.24, 0.085, 0); body.add(p); add(p, cbox(0.47, 0.004, 0.35, 0.001), pagesM, 0.235, 0, 0); leaves.push(p); }
  const light = new THREE.PointLight(0xffc880, 0, 1.4, 1.8); light.position.set(0, 0.3, 0.2); body.add(light);
  let open = 0;
  return { group: g, update(dt, t, h, o = {}) { const want = o.open ? 1 : 0; open += (want - open) * Math.min(1, dt * 6); const k = h;
    strap.rotation.z = -Math.min(1, k * 2.2 + open) * 1.9; hinge.rotation.z = 0.04 + Math.max(0, k - 0.25) * 0.65 + open * (Math.PI * 0.9 - 0.62) + Math.sin(t * 5) * 0.025 * k; light.intensity = k * 1.4 + open * 2;
    leaves.forEach((p, i) => { const u = ((t * 1.6 + i * 0.25) % 1); p.rotation.z = k > 0.2 || open > 0.2 ? Math.min(hinge.rotation.z - 0.05, (k * 0.4 + open) * Math.PI * 0.85 * Math.max(0, Math.sin(u * Math.PI)) * (0.4 + i * 0.12)) : 0; }); } };
}

// ---------------------------------------------------------------- SETTINGS: the gear train and dial
function gears() {
  const g = new THREE.Group(); const big = add(g, gearGeo(0.24, 14, 0.05), brass(), -0.05, 0.03, 0); const small = add(g, gearGeo(0.14, 9, 0.05), smat('bronze', { metal: 0.9, rough: 0.34 }), 0.27, -0.17, -0.01);
  const tiny = add(g, gearGeo(0.09, 7, 0.045), smat('iron', { metal: 0.85, rough: 0.4 }), 0.12, 0.27, -0.015);
  const dialS = (() => { const c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d'); for (let y = 0; y < 40; y++) for (let X = 0; X < 40; X++) { const d = Math.hypot(X - 19.5, y - 19.5); if (d > 19.5) continue; const an = Math.atan2(y - 19.5, X - 19.5); const tick = d > 14.5 && d < 18 && Math.abs((((an / TAU) * 24 + 48) % 1) - 0.5) > 0.36;
    x.fillStyle = d > 18.5 ? '#4b2a17' : tick ? '#24130f' : d > 13.5 ? '#d8a63a' : (X + y) % 7 === 0 ? '#f2d36c' : '#fff0c0'; x.fillRect(X, y, 1, 1); } const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.115, 16), new THREE.MeshStandardMaterial({ map: dialS, metalness: 0.4, roughness: 0.45 })); face.position.set(-0.05, 0.03, 0.04); g.add(face);
  add(g, new THREE.TorusGeometry(0.118, 0.012, 4, 16), gold(), -0.05, 0.03, 0.04);
  const needle = add(g, cbox(0.018, 0.1, 0.008, 0.003), smat('iron', { metal: 0.9, rough: 0.3, color: 0x404050 }), -0.05, 0.03, 0.055); needle.geometry.translate(0, 0.04, 0);
  add(g, lathe([[0.0005, 0], [0.025, 0], [0.02, 0.03], [0.0005, 0.035]], 6), gold(), -0.05, 0.03, 0.05, Math.PI / 2);
  const light = new THREE.PointLight(0xffd090, 0, 1.4, 1.8); light.position.set(0, 0.1, 0.35); g.add(light);
  let spin = 0, v = 0;
  return { group: g, kick() { v += 9; }, update(dt, t, h) { v *= Math.exp(-dt * 2.2); spin += dt * (0.15 + h * 1.4) + v * dt; big.rotation.z = spin; small.rotation.z = -spin * (14 / 9) + 0.2; tiny.rotation.z = -spin * 2 + 0.1;
    needle.rotation.z = -spin * 0.5 + Math.sin(t * 9) * 0.04 * h; light.intensity = h * 1.6; } };
}

const MAKERS = { studies: alembic, stars: telescope, journal: book, settings: gears };
export function makeIcon(kind) {
  const I = MAKERS[kind](); const hulls = [];
  I.group.traverse((o) => { if (!o.isMesh) return; o.receiveShadow = true; const m = o.material; if (o.userData.noInk || o.userData.hull || m?.transparent || m?.isMeshBasicMaterial || o.geometry?.type === 'CircleGeometry') return; hulls.push(o); });
  for (const o of hulls) inkHull(o, 0.011); return I; // thin black ink round every solid part (the UI scene has no ink pass)
}

// ================================================================ THE SHELF: the four instruments bottom left, labelled and alive
// Each floats over a soft shadow with a small walnut plaque under it, its name gilded in crisp Alagard. Hover or keyboard
// focus: it lifts and turns to you on a spring, a warm lamp comes up, the plaque swings. Press: a squash and its own action
// (the gears wind, the telescope swings). LOCKED (until the first won run): an iron plaque, two iron CHAINS crossed over
// it and a red WAX SEAL stamped with the apple where they meet; hover rattles the chains and a pinned scrap says how to
// open it.
//   const S = new MenuShelf(engine, [{ key, label, locked }]); S.pick(raycaster) -> item; S.update(dt, t, hoverItem, opts)
const SC = 2.45, GAP = 3.35;
let SEALTEX = null;
function sealTex() { if (SEALTEX) return SEALTEX; const S = new Surf(22, 24); waxSeal(S, 11, 10, 7, { seed: 5, ramp: RAMP.wax }); S.inkEdge('#1a0608'); const t = new THREE.CanvasTexture(S.toCanvas()); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return (SEALTEX = t); }
function chain(from, to, parent) { // iron links along a line, each turned a quarter to the last
  const g = new THREE.Group(); const d = to.clone().sub(from); const L = d.length(); const n = Math.max(3, Math.round(L / 0.1)); const iron = smat('iron', { metal: 0.7, rough: 0.38, color: 0xc8ccd8 }); const geo = new THREE.TorusGeometry(0.05, 0.016, 4, 8); geo.scale(1.45, 1, 1);
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, iron); m.position.copy(from).addScaledVector(d, (i + 0.5) / n); m.rotation.z = Math.atan2(d.y, d.x); m.rotation.x = i % 2 ? Math.PI / 2 : 0; m.castShadow = true; g.add(m); inkHull(m, 0.009); }
  parent.add(g); return g;
}
export class MenuShelf {
  constructor(E, defs) {
    this.E = E; this.root = new THREE.Group(); this.root.name = 'menu-shelf'; E.ui.scene.add(this.root); this.vis = new Spring(0, 8, 0.8); this.on = false;
    const key = new THREE.DirectionalLight(0xffd6a8, 1.25); key.position.set(-14, 9, 30); this.root.add(key); // a warm key from the sunset side (the UI rig alone is an even studio light)
    this.note = new Tag({ w: 6.4, h: 1.7, kind: 'scrap', depth: 0.04, seed: 19 }); this.note.leave(); this.note.drop.set(2); this.root.add(this.note.group); this.noteFor = null;
    this.items = defs.map((d, i) => this.make(d, i)); this.layout();
  }
  make(d, i) {
    const I = makeIcon(d.key); const it = { ...d, I, i, g: new THREE.Group(), body: new THREE.Group(), hov: new Spring(0, 9, 0.55), sq: new Spring(0, 18, 0.3), rz: new Spring(0, 9, 0.22), shake: 0 }; it.g.name = 'icon:' + d.key;
    it.g.add(it.body); it.body.add(I.group); I.group.scale.setScalar(SC); this.root.add(it.g);
    const T = (it.tag = new Tag({ w: 2.95, h: 0.82, kind: d.locked ? 'iron' : 'walnut', depth: 0.12, shape: 'notch', seed: 11 + i * 7 })); T.group.position.set(0, -1.62, 0.2); it.g.add(T.group);
    T.paint(null, (P) => P.letter(d.label, 0, 0, 0.36, d.locked ? { style: 'gilded', color: '#b8b4c0' } : {})); T.enter(0.15 + i * 0.08);
    if (d.locked) { const L = (it.lock = new THREE.Group()); it.body.add(L); L.position.z = 0.45;
      it.chains = [chain(V(-0.72, 0.62, 0), V(0.72, -0.5, 0), L), chain(V(-0.72, -0.5, 0.06), V(0.72, 0.62, 0.06), L)];
      const seal = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.68), new THREE.MeshStandardMaterial({ map: sealTex(), roughness: 0.42, metalness: 0.05, alphaTest: 0.5, side: THREE.DoubleSide })); seal.position.set(0, 0.06, 0.16); L.add(seal); it.seal = seal; }
    const hit = (it.hit = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.7, 1.2), new THREE.MeshBasicMaterial({ visible: false }))); hit.position.y = -0.3; hit.userData.shelf = it; it.g.add(hit);
    it.lamp = new THREE.PointLight(0xffc888, 0, 4, 1.6); it.lamp.position.set(0, 0.6, 1.6); it.g.add(it.lamp);
    return it;
  }
  /** bottom left, in a row, inside the safe frame (phones get them a little larger, for the thumb) */
  layout() { const E = this.E; const k = E.isTouch || matchMedia?.('(pointer: coarse)').matches ? 1.45 : 1; this.k = k; for (const it of this.items) { it.g.scale.setScalar(k); it.base = [-E.uiW + 2.05 * k + it.i * GAP * k, -E.uiH + 2.75 * k]; } }
  pick(rc) { if (!this.on) return null; const h = rc.intersectObjects(this.items.map((it) => it.hit), false)[0]; return h ? h.object.userData.shelf : null; }
  show(on) { this.on = on; this.vis.target = on ? 1 : 0; for (const it of this.items) { if (on) it.tag.enter(0.1 + it.i * 0.07); else it.tag.leave(); } if (!on && this.noteFor) { this.noteFor = null; this.note.leave(); } }
  press(it) { it.sq.kick(-10); it.rz.kick(4 * (Math.random() < 0.5 ? -1 : 1)); it.tag.hit(1.2); it.I.kick?.(); if (it.locked) it.shake = 1; }
  /** a locked instrument under the pointer or the keys: its chains rattle and a pinned parchment note says how to open it */
  hover(it, on) { const N = this.note;
    if (on && it.locked) { it.shake = Math.max(it.shake, 0.6); if (this.noteFor !== it) { this.noteFor = it; N.paint(null, (T) => { T.letter('Sealed', 0, 0.3, 0.34, { color: '#7a1410' }); T.letter(`Win a run to open the ${it.label}.`, 0, -0.32, 0.25); }); N.enter(0.02); audio.play('paper_rustle', { vol: 0.2 }); } }
    else if (!on && this.noteFor === it) { this.noteFor = null; N.leave(); } }
  update(dt, t, hovered, o = {}) {
    this.vis.update(dt); const v = Math.max(0, this.vis.value);
    for (const it of this.items) {
      const h = hovered === it; it.hov.target = h && this.on ? 1 : 0; it.hov.update(dt); it.sq.update(dt); it.rz.update(dt); it.tag.hover = h; it.tag.update(dt); const k = Math.max(0, it.hov.value);
      const [bx, by] = it.base; const z = 4 + k * 1.2; uiPosV(it.g, bx, by + Math.sin(t * 0.9 + it.i * 1.7) * 0.07 * (1 - k) + k * 0.35 - (1 - v) * 3, z);
      it.g.visible = v > 0.01; const s = Math.max(0.001, v) * (1 + k * 0.12);
      it.body.scale.set(s * (1 - it.sq.value * 0.03), s * (1 + it.sq.value * 0.05), s); it.body.rotation.set(-0.05 + k * 0.08, Math.sin(t * 0.5 + it.i) * 0.18 * (1 - k) + (o.ptr ? (o.ptr.x - bx) * 0.02 * k : 0), it.rz.value * 0.06);
      it.lamp.intensity = k * 3.2 * v;
      it.I.update(dt, t, it.locked ? k * 0.25 : k, { ready: !it.locked && o[it.key], open: o.open === it.key });
      if (it.lock) { it.shake = Math.max(0, it.shake - dt * 1.6); const sh = it.shake; it.lock.rotation.z = Math.sin(t * 38) * 0.05 * sh; it.lock.position.x = Math.sin(t * 31) * 0.05 * sh; it.chains.forEach((c, j) => { c.position.y = Math.sin(t * 27 + j * 2) * 0.03 * sh; }); }
    }
    { const N = this.note, f = this.noteFor; if (f) { const x = Math.min(f.base[0] + 1.6 * this.k, this.E.uiW - 4.4); uiPosV(N.group, Math.max(-this.E.uiW + 4.4, x), f.base[1] + 3.5 * this.k, 9); } N.update(dt); }
  }
  dispose() { this.note.dispose(); for (const it of this.items) it.tag.dispose(); this.root.parent?.remove(this.root); }
}
const uiPosV = (o, x, y, z) => { const k = (40 - z) / 40; o.position.set(x * k, y * k, z); };

// ================================================================ THE FOCUS APPLE: a small golden apple that springs to whatever is chosen
export class FocusApple {
  constructor(E) {
    this.E = E; this.g = new THREE.Group(); this.g.name = 'focus-apple'; E.ui.scene.add(this.g); const a = apple3({ kind: 'gold' }); a.scale.setScalar(0.62); this.a = a; this.g.add(a);
    const solid = []; a.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.material.alphaTest && o.geometry.type !== 'ShapeGeometry') solid.push(o); }); for (const o of solid) inkHull(o, 0.03); this.x = new Spring(-30, 13, 0.62); this.y = new Spring(0, 13, 0.62); this.vis = new Spring(0, 9, 0.7); this.spin = 0; this.want = null;
    this.lamp = new THREE.PointLight(0xffd890, 1.6, 3, 1.6); this.lamp.position.set(0, 0.2, 1); this.g.add(this.lamp);
  }
  /** point at UI-plane (x, y); null hides it */
  to(p) { if (!p) { this.vis.target = 0; return; } if (this.vis.target === 0 && this.vis.value < 0.05) { this.x.set(p[0] - 1.5); this.y.set(p[1]); } else if (!this.want || Math.abs(this.want[0] - p[0]) + Math.abs(this.want[1] - p[1]) > 0.05) this.spin += 3; this.want = p; this.x.target = p[0]; this.y.target = p[1]; this.vis.target = 1; }
  update(dt, t) { for (const s of [this.x, this.y, this.vis]) s.update(dt); const v = Math.max(0.001, this.vis.value); this.spin = Math.max(0, this.spin - dt * 4);
    uiPosV(this.g, this.x.value, this.y.value + Math.sin(t * 2.2) * 0.06, 6); this.g.visible = v > 0.02; this.a.scale.setScalar(0.62 * v); this.a.rotation.set(0.25 + Math.sin(t * 1.3) * 0.08, t * 1.1 + this.spin * this.spin * 0.6, Math.sin(t * 1.7) * 0.1); this.lamp.intensity = 1.6 * v; }
  dispose() { this.g.parent?.remove(this.g); }
}

// ================================================================ LEAVE THE TOWER? a torn parchment scrap, a wax seal, Yes / No
export class QuitScrap {
  constructor(E, { onYes, onNo } = {}) {
    this.E = E; this.onYes = onYes; this.onNo = onNo; this.g = new THREE.Group(); this.g.name = 'quit-scrap'; E.ui.scene.add(this.g); this.dim = new Backdrop({ dim: 0.55 }); this.dim.group.position.z = 8; this.g.add(this.dim.group); this.sel = 1; this.on = true; this.t = 0;
    const P = (this.P = new Tag({ w: 7.6, h: 3.9, kind: 'scrap', depth: 0.05, seed: 23 })); P.group.position.set(0, 0.6, 10); this.g.add(P.group);
    P.paint((S) => { waxSeal(S, (S.w / 2) | 0, 9, 7, { seed: 9 }); }, (T) => { T.letter('Leave the tower?', 0, 0.25, 0.46); T.letter('Everything is saved.', 0, -0.45, 0.22, { color: '#5a3a22' }); }); P.enter(0.02);
    this.btn = ['Yes', 'No'].map((l, i) => { const B = new Tag({ w: 2.2, h: 0.86, kind: 'brass', depth: 0.14, shape: 'notch', seed: 40 + i }); B.paint(null, (T) => T.letter(l, 0, 0, 0.36)); B.group.position.set(i ? 1.45 : -1.45, -1.05, 10.2); B.enter(0.12 + i * 0.06); B.mesh.userData.qbtn = i; this.g.add(B.group); return B; });
    lift(this.g, 80); audio.play('paper_rustle', { vol: 0.4 }); audio.play('stamp', { vol: 0.35, delay: 0.15 }); E.add(this); // it animates itself (also while it drops away after the answer)
  }
  pick(rc) { const h = rc.intersectObjects(this.btn.map((b) => b.mesh), false)[0]; return h ? h.object.userData.qbtn : null; }
  hover(i) { if (i != null && i !== this.sel) { this.sel = i; audio.play('ui_hover', { vol: 0.3 }); } }
  choose(i = this.sel) { if (!this.on) return; this.on = false; this.btn[i].hit(1.4); audio.play(i === 0 ? 'stamp' : 'ui_back', { vol: 0.5 }); setTimeout(() => this.close(), 180); setTimeout(() => (i === 0 ? this.onYes : this.onNo)?.(), i === 0 ? 420 : 0); }
  key(code) { if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD' || code === 'Tab') { this.hover(1 - this.sel); return true; } if (code === 'KeyY') { this.choose(0); return true; } if (code === 'KeyN' || code === 'Escape' || code === 'Backspace') { this.choose(1); return true; } if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') { this.choose(); return true; } return true; }
  close() { this.P.leave(); for (const b of this.btn) b.leave(); this.dim.leave(); this.closing = true; }
  update(dt) { this.t += dt; this.P.update(dt); this.dim.update(dt); this.btn.forEach((b, i) => { const on = i === this.sel && this.on; b.hover = on; b.update(dt); const k = 1 - Math.exp(-dt * 14); const s = b.group.scale.x + ((on ? 1.14 : 0.9) - b.group.scale.x) * k; b.group.scale.setScalar(s); b.faceM.color.setScalar(on ? 1 : 0.62); }); if (this.closing && this.dim.gone) this.dispose(); }
  get gone() { return !!this.disposed; }
  dispose() { if (this.disposed) return; this.disposed = true; this.E.remove(this); this.P.dispose(); for (const b of this.btn) b.dispose(); this.dim.dispose(); this.g.parent?.remove(this.g); }
}
