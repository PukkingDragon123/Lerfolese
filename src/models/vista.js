// THE VISTA: the land in clear daylight seen from the top of the clockwork tower (the LERFOLESE menu), painted like a landscape
// canvas: one big faceted heightfield (flat-shaded, per-face colour from height, slope and land use: golden meadows,
// dark forest floor, ploughed fields with furrows and olive orchards in rows, rock, snow) with a river meandering out of
// the far mountains through a valley and a lake; villages of gabled houses with chimneys, a chapel, lamplit windows;
// woods of REAL trees from models/flora.js (branching wood, pixel-art leaf-spray cards: oak, stone pine, fir, cypress,
// olive): the nearer belt as instanced models, everything beyond as baked impostor cards (gfx/impostor.js, one draw
// call for thousands of trees, lit by the same sun). Aerial perspective: the land fades into a sky-matched haze that is
// pale and airy toward the sun and clear blue away from it, and the farthest woods go a touch soft-focus. A clear day sky
// (deep blue zenith, cerulean, a pale airy horizon, the sun's white disc and corona, white cirrus) and a flock of
// birds wheeling round the tower.
//   const VZ = buildVista({ groundY }); scene.add(VZ.group); scene.fog = VZ.fog; VZ.update(dt, t); VZ.sunDir / VZ.sunPos
//   cloudGeo(seed, { n, w, h }) -> faceted cumulus geometry (shared with the menu's cloud buttons)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeNoise } from '../gfx/pixel.js';
import { mulberry32 } from '../core/util.js';
import { Grove } from './flora.js';
import { bakeImpostors, impostorForest } from '../gfx/impostor.js';
import { terrainMaterial, smoothNormals } from '../gfx/terrain.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const SUN_DIR = new THREE.Vector3(-0.66, 0.62, 0.3).normalize(); // (lighting, 2026-12: clear daylight) a high late-morning sun from the left, a little behind the menu's eye, so the tower's front and the land read lit, with clean cool shadows
// (was: low in the west, about 7 degrees up) // low in the west (about 7 degrees up), just off the left of the menu's frame (its glow warms the left of the sky): it rakes warm gold across the land and side-lights the tower

// ---------------------------------------------------------------- the pixel grain used on clouds and land (one texel = one art pixel)
let GRAIN = null;
export function grainTex() {
  if (GRAIN) return GRAIN; const N = 32; const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); const r = mulberry32(77);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = 222 + Math.floor(r() * 4) * 9 + ((x + y) % 4 === 0 ? 6 : 0); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); }
  GRAIN = new THREE.CanvasTexture(c); GRAIN.wrapS = GRAIN.wrapT = THREE.RepeatWrapping; GRAIN.magFilter = THREE.NearestFilter; GRAIN.minFilter = THREE.NearestMipmapLinearFilter; GRAIN.colorSpace = THREE.SRGBColorSpace; return GRAIN;
}
const boxUV = (geo, s) => { const p = geo.attributes.position, n = geo.attributes.normal; const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ay >= ax && ay >= az) { uv[i * 2] = x * s; uv[i * 2 + 1] = z * s; } else if (ax >= az) { uv[i * 2] = z * s; uv[i * 2 + 1] = y * s; } else { uv[i * 2] = x * s; uv[i * 2 + 1] = y * s; } }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo; };

// ---------------------------------------------------------------- aerial perspective (the painter's distance)
// replaces the flat fog on the vista's own materials: the haze takes the sky's horizon colour in the direction you look
// (hot gold toward the low sun, cool violet-blue away from it), builds gently with distance and never fully swallows the
// far ridges, so the land recedes in soft, coloured layers instead of a grey or pink murk
export const HAZE = { warm: new THREE.Color(0.78, 0.84, 0.92), cool: new THREE.Color(0.52, 0.64, 0.84), max: 0.36 }; // (daylight) pale, airy toward the sun, a clear sky blue away from it: never gold, never murk
const AP_U = { uApSun: { value: SUN_DIR.clone() }, uApWarm: { value: HAZE.warm }, uApCool: { value: HAZE.cool }, uApMax: { value: HAZE.max } };
export function aerial(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => { prev?.call(mat, sh, r); Object.assign(sh.uniforms, AP_U);
    sh.fragmentShader = 'uniform vec3 uApSun, uApWarm, uApCool; uniform float uApMax;\n' + sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
      { vec3 apD = normalize((vec4(-vViewPosition, 0.0) * viewMatrix).xyz); float apS = pow(max(dot(normalize(apD.xz + vec2(1e-4, 0.0)), normalize(uApSun.xz)), 0.0), 2.6);
        vec3 apC = mix(uApCool, uApWarm, apS); float apF = min(uApMax, 1.0 - exp(-pow(fogDensity * vFogDepth, 1.3))); gl_FragColor.rgb = mix(gl_FragColor.rgb, apC, apF); }
      #endif`); };
  const key = mat.customProgramCacheKey?.bind(mat); mat.customProgramCacheKey = () => (key ? key() : '') + '|aerial'; return mat;
}

// ---------------------------------------------------------------- faceted cumulus: overlapping jittered icosahedra, a flattened base, baked AO
export function cloudGeo(seed = 1, { n = 7, w = 3, h = 1.2, d = 1.6, detail = 1, lumps = 0.08, bake = true } = {}) {
  const r = mulberry32(seed); const parts = [];
  for (let i = 0; i < n; i++) { const u = n === 1 ? 0.5 : i / (n - 1); const mid = Math.sin(u * Math.PI); const s = (0.32 + mid * 0.42 + r() * 0.14) * h;
    const g = new THREE.IcosahedronGeometry(1, detail); const p = g.attributes.position; const j = mulberry32(seed * 31 + i);
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const q = 1 + (j() - 0.5) * lumps * 2; p.setXYZ(k, x * q, y * q, z * q); }
    g.scale(s * (1.1 + r() * 0.3), s, s * (0.9 + r() * 0.3)); g.translate((u - 0.5) * w * 0.82 + (r() - 0.5) * 0.25 * w * 0.2, s * 0.35 + mid * h * 0.22 + (r() - 0.3) * 0.12 * h, (r() - 0.5) * d * 0.45); parts.push(g.toNonIndexed()); }
  for (let i = 0; i < Math.ceil(n / 2); i++) { const s = (0.3 + r() * 0.2) * h; const g = new THREE.IcosahedronGeometry(s, detail).toNonIndexed(); g.translate((r() - 0.5) * w * 0.5, s * 0.2 + h * 0.4 + r() * h * 0.25, (r() - 0.5) * d * 0.4); parts.push(g); } // the towering heads
  const geo = mergeGeometries(parts); const p = geo.attributes.position;
  for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) p.setY(k, p.getY(k) * 0.18); // flat-bottomed
  geo.computeVertexNormals(); geo.computeBoundingBox(); const bb = geo.boundingBox;
  if (bake) { const col = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) { const y = (p.getY(k) - bb.min.y) / Math.max(1e-3, bb.max.y - bb.min.y); const a = 0.55 + 0.45 * sm(0, 0.75, y); col[k * 3] = a; col[k * 3 + 1] = a * 0.98; col[k * 3 + 2] = a * 1.02; } geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  boxUV(geo, 1.4 / h); return geo;
}

// ---------------------------------------------------------------- sky: clear daylight gradient, sun, cirrus
function sky(sunDir) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: { value: sunDir.clone() }, uTime: { value: 0 }, uNight: { value: 0 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 uSun; uniform float uTime; uniform float uNight; varying vec3 vW;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.07 + vec2(3.1, 1.7); a *= 0.5; } return s; }
      void main(){ vec3 d = normalize(vW - cameraPosition); float e = d.y; float s = max(0.0, dot(d, uSun)); float az = max(0.0, dot(normalize(d.xz), normalize(uSun.xz)));
        // (lighting, 2026-12) a painted CLEAR DAYLIGHT sky: a deep clean blue zenith easing through cerulean to a pale airy
        // horizon, a touch brighter and whiter toward the sun; soft colour variation, never gold or rose
        vec3 zen = vec3(0.055, 0.15, 0.46), hi = vec3(0.1, 0.24, 0.58), mid = vec3(0.22, 0.4, 0.72), low = vec3(0.42, 0.58, 0.82), hor = vec3(0.64, 0.75, 0.88);
        vec3 lowA = mix(vec3(0.36, 0.52, 0.78), vec3(0.56, 0.68, 0.86), pow(az, 3.0)), horA = mix(vec3(0.6, 0.71, 0.86), vec3(0.78, 0.84, 0.92), pow(az, 2.2));
        vec3 c = mix(horA, lowA, smoothstep(0.0, 0.08, e)); c = mix(c, mid, smoothstep(0.06, 0.22, e)); c = mix(c, hi, smoothstep(0.18, 0.45, e)); c = mix(c, zen, smoothstep(0.4, 0.9, e));
        if (e < 0.0) c = mix(horA, vec3(0.42, 0.5, 0.58), smoothstep(0.0, -0.2, e));
        // cirrus: long white streaks with cool blue-grey shading
        vec2 q = d.xz / max(0.06, d.y + 0.08); float ci = fbm(vec2(q.x * 0.35 + uTime * 0.004, q.y * 1.6)) * fbm(q * 0.6 + 7.0); ci = smoothstep(0.24, 0.5, ci) * smoothstep(0.02, 0.12, e) * (1.0 - smoothstep(0.5, 0.9, e));
        c = mix(c, mix(vec3(0.66, 0.74, 0.88), vec3(0.95, 0.96, 0.98), 0.4 + 0.6 * pow(az, 2.0)), ci * 0.5);
        // the sun: a white disc, a corona and a soft bright glow
        c += vec3(1.0, 0.99, 0.96) * (pow(s, 600.0) * 3.0 + pow(s, 60.0) * 0.35 + pow(s, 8.0) * 0.12); c = mix(c, vec3(1.6, 1.58, 1.52), smoothstep(0.99955, 0.99975, s));
        // night falls over the upper sky as the menu looks up into the astral select (scenes/astral.js paints the stars)
        c = mix(c, mix(vec3(0.03, 0.025, 0.07), vec3(0.012, 0.01, 0.03), smoothstep(0.1, 0.7, e)), uNight * smoothstep(-0.05, 0.35, e));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 24), m); mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.userData.noInk = true; mesh.userData.noAO = true; mesh.name = 'sunsetSky'; return mesh;
}

// ---------------------------------------------------------------- the land
// built once and kept: the menu returns to the same land (and the loading screen can pre-build it while the apple's
// time-lapse plays), so a menu visit never rebuilds the heightfield, the woods or the impostor atlas
const VISTA_CACHE = new Map();
export function buildVista(opts = {}) { const key = `${opts.groundY ?? -64}|${opts.seed ?? 5}|${opts.hole ?? 0}`; let v = VISTA_CACHE.get(key); if (!v) { v = buildVistaNow(opts); VISTA_CACHE.set(key, v); } return v; }
function buildVistaNow(opts = {}) { const { groundY = -64, seed = 5, hole = 0 } = opts; const api_ = {}; // hole: radius left open round the tower for the town's finer ground (models/town.js)
  const G = new THREE.Group(); G.name = 'vista'; const n = makeNoise(seed), n2 = makeNoise(seed + 7), r = mulberry32(seed);
  const riverX = (z) => -38 + Math.sin(z * 0.0042 + 0.2) * 60 + Math.sin(z * 0.011) * 20 + Math.max(0, -z - 300) * 0.05;
  const lake = { x: 160, z: -330, r: 46 };
  const villages = [[-95, -170], [120, -420], [-180, -520], [40, -760], [260, -240], [-320, -300]];
  const ridged = (x, z) => { let s = 0, a = 1, f = 1; for (let i = 0; i < 5; i++) { s += a * (1 - Math.abs(n2(x * f, z * f) * 2 - 1)); a *= 0.5; f *= 2.1; } return s / 1.9; };
  const hAt = (x, z) => {
    const d = Math.hypot(x, z); const dx = x - riverX(z); const valley = Math.exp(-(dx * dx) / (90 * 90)); const bed = Math.exp(-(dx * dx) / (14 * 14));
    let h = (n.fbm(x * 0.006 + 3, z * 0.006, 5) - 0.5) * 46 + (n.fbm(x * 0.02, z * 0.02, 3) - 0.5) * 8;
    h -= valley * 14 + bed * 5;
    const far = sm(900, 1700, d) * (z < 200 ? 1 : 0.6); h += far * (ridged(x * 0.0028, z * 0.0028) * 170 + 20) * (1 - valley * 0.5) + sm(1700, 2300, d) * 60;
    const ld = Math.hypot(x - lake.x, z - lake.z); h = h - sm(lake.r * 1.4, lake.r * 0.6, ld) * Math.max(0, h + 6) ;
    for (const [vx, vz] of villages) { const vd = Math.hypot(x - vx, z - vz); const k = sm(70, 25, vd); h = h * (1 - k * 0.7) + (n.fbm(vx * 0.006 + 3, vz * 0.006, 5) - 0.5) * 46 * k * 0.7; }
    // the hill town round the tower: a knoll under the tower, gentle slopes down to the river, blended into the wild land
    const kT = sm(130, 70, d); const ht = sm(34, 6, d) * 2.6 + (n.fbm(x * 0.04 + 9, z * 0.04, 2) - 0.5) * 2.2 - bed * 3.4 - valley * 2.2 - sm(40, 120, d) * 2;
    h = h * (1 - kT) + ht * kT;
    return h; };
  // grid: fine round the tower and growing smoothly outward in both axes (about 2-5 m facets in the ring just past the
  // town, 30 m at the horizon), so the land seen from the terrace never breaks into big cardboard triangles
  const NX = 280, NZ = 230, X = 2400, ZF = 2500; const spread = (u) => Math.sign(u) * (0.12 * Math.abs(u) + 0.88 * Math.pow(Math.abs(u), 2.4));
  const xs = [], zs = []; for (let i = 0; i <= NX; i++) xs.push(spread(i / NX * 2 - 1) * X); for (let j = 0; j <= NZ; j++) zs.push(-spread(-0.335 + (j / NZ) * 1.335) * ZF);
  const H = []; for (let j = 0; j <= NZ; j++) { const row = new Float32Array(NX + 1); for (let i = 0; i <= NX; i++) row[i] = hAt(xs[i], zs[j]); H.push(row); }
  const pos = new Float32Array(NX * NZ * 6 * 3), col = new Float32Array(NX * NZ * 6 * 3), use = new Float32Array(NX * NZ * 6); let o = 0;
  const cMeadow = C('#867634'), cMeadow2 = C('#9c8a3e'), cForest = C('#3e4220'), cField = C('#b08a3a'), cField2 = C('#8a7a30'), // warm grass: golden, olive, ochre
    cRock = C('#6a5c50'), cRock2 = C('#8a7666'), cSnow = C('#e2dce8'), cBank = C('#5a5034'), cOrch = C('#7a6a34'), cc = new THREE.Color(), cv = new THREE.Color();
  // fields round each village in a patchwork: wheat (furrows across), barley (furrows along), olive orchards in rows
  // ... and a ring of farmland round the tower's hill, just past the town, so the near view is worked land, not blank
  const FIELDS = [[0, 0, 96, 220, 1], ...villages.map(([vx, vz]) => [vx, vz, 22, 95, 0])];
  const fieldAt = (x, z) => { for (const [vx, vz, r0, r1, near] of FIELDS) { const vd = Math.hypot(x - vx, z - vz); if (vd < r1 && vd > r0) { if (near && (n.fbm(x * 0.011 + 17, z * 0.011, 2) < 0.47 || Math.abs(x - riverX(z)) < 26)) continue; const fx = Math.floor((x - vx) / 14), fz = Math.floor((z - vz) / 9); const h = Math.abs(Math.sin(fx * 12.9898 + fz * 78.233 + vx) * 43758.5453) % 1; return h < 0.36 ? 1 : h < 0.68 ? 2 : 3; } } return 0; };
  const tri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3; const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const slope = 1 - Math.abs(ny) / Math.hypot(nx, ny, nz);
    const rel = my; const dx = Math.abs(mx - riverX(mz)); let f = 0; const fm = n.fbm(mx * 0.012 + 40, mz * 0.012, 3); const jit = (n(mx * 0.3, mz * 0.3) - 0.5) * 0.12;
    if (rel > 120 + (n(mx * 0.02, mz * 0.02) - 0.5) * 50 && slope < 0.75) { cc.copy(cSnow); f = 9; } else if (slope > 0.55 || rel > 95) { cc.copy(cRock).lerp(cRock2, n(mx * 0.05, mz * 0.05)); f = 8; } else if (dx < 20) { cc.copy(cBank).lerp(cMeadow, sm(12, 20, dx)); f = dx < 12 ? 6 : 0; }
    else { f = fieldAt(mx, mz); if (f) cc.copy(f === 1 ? cField : f === 2 ? cField2 : cOrch); else f = -1; }
    cc.offsetHSL(0, 0, jit * 0.12);
    for (const [x, y, z] of [[ax, ay, az], [cx, cy, cz], [bx, by, bz]]) { // meadow and forest floor blend per VERTEX (soft painted edges, never a staircase of facets)
      if (f < 0) { cv.copy(cMeadow).lerp(cMeadow2, n.fbm(x * 0.03, z * 0.03, 2)).lerp(cForest, sm(0.46, 0.6, n.fbm(x * 0.012 + 40, z * 0.012, 3)) * 0.85); use[o / 3] = 0; col[o] = cv.r; col[o + 1] = cv.g; col[o + 2] = cv.b; }
      else { use[o / 3] = f; col[o] = cc.r; col[o + 1] = cc.g; col[o + 2] = cc.b; }
      pos[o] = x; pos[o + 1] = y + groundY; pos[o + 2] = z; o += 3; } };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1]; const a = H[j][i], b = H[j][i + 1], c = H[j + 1][i], d = H[j + 1][i + 1];
    if (hole && Math.max(Math.hypot(x0, z0), Math.hypot(x1, z1), Math.hypot(x0, z1), Math.hypot(x1, z0)) < hole) continue; // the town's own ground covers this
    if ((i + j) & 1) { tri(x0, a, z0, x0, c, z1, x1, b, z0); tri(x1, b, z0, x0, c, z1, x1, d, z1); } else { tri(x0, a, z0, x0, c, z1, x1, d, z1); tri(x0, a, z0, x1, d, z1, x1, b, z0); } }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, o), 3)); tg.setAttribute('color', new THREE.BufferAttribute(col.slice(0, o), 3)); tg.setAttribute('aUse', new THREE.BufferAttribute(use.slice(0, o / 3), 1)); smoothNormals(tg);
  // the land's paint (gfx/terrain.js): pixel-art ground tiles splatted by land use, slope and a macro variation map in ONE
  // material (meadow grass drifting to dry, ploughed soil with furrows, orchard rows, banks, forest floor, triplanar rock),
  // smooth light across the facets, then the aerial perspective
  const landMat = aerial(terrainMaterial({ scale: 0.25 }));
  const land = new THREE.Mesh(tg, landMat); land.receiveShadow = true; land.name = 'land'; land.userData.noInk = true; G.add(land);
  // the river ribbon (a mirror of the sunset: hot gold toward the sun, violet near) and the lake
  { const pts = []; for (let z = 240; z > -1500; z -= 12) pts.push(V(riverX(z), 0, z)); const P = [], Cc = [], I = []; const warm = C('#c8dcf0'), cool = C('#3a5a88'), mid = C('#6a90c0'); // (daylight) the river mirrors a clear blue sky, paler far off
    pts.forEach((p, k) => { const w = 5 + Math.min(14, -p.z * 0.012) + Math.sin(k * 0.7) * 1.2; const nx = k < pts.length - 1 ? pts[k + 1].x - p.x : 0; const L = Math.hypot(nx, 12); const sx = 12 / L, sz = nx / L; const y = Math.min(hAt(p.x, p.z), hAt(p.x + 6, p.z), hAt(p.x - 6, p.z)) + groundY + 0.6;
      for (const s of [-1, 1]) { P.push(p.x + s * w * sx, y, p.z + s * w * sz); const k2 = sm(-40, -900, p.z); const c = cool.clone().lerp(mid, sm(0, 0.5, k2)).lerp(warm, sm(0.45, 1, k2)); if (s > 0) c.multiplyScalar(0.85); Cc.push(c.r, c.g, c.b); }
      if (k < pts.length - 1) { const a = k * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I); g.computeVertexNormals();
    const w = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, side: THREE.DoubleSide })); w.userData.noInk = true; w.userData.noAO = true; w.name = 'river'; G.add(w);
    const lg = new THREE.CircleGeometry(lake.r, 28); { const p = lg.attributes.position; for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)); const k = 1 + 0.16 * Math.sin(a * 3 + 0.7) + 0.09 * Math.sin(a * 7 + 2.1); p.setXY(i, p.getX(i) * k * 1.25, p.getY(i) * k * 0.8); } } // an irregular shoreline, never a disc
    const lm = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: C('#7aa0cc'), fog: true })); lm.rotation.x = -Math.PI / 2; lm.position.set(lake.x, groundY + Math.min(hAt(lake.x, lake.z) + 1.2, -2), lake.z); lm.userData.noInk = true; G.add(lm); }
  // villages: whitewashed and stone houses with deep-eaved gabled or hipped terracotta roofs, chimneys, a chapel with a
  // belfry and a slate spire, lamplit windows; merged into a few draw calls
  const villageSpots = [];
  { const body = [], roof = [], win = []; const wallC = [C('#d8c8a6'), C('#bca482'), C('#a08a72'), C('#e2d4b4'), C('#c8a878')], roofC = [C('#9a4630'), C('#7e3a28'), C('#a8583a'), C('#6a3a30')]; const cc2 = new THREE.Color();
    const paint = (g, c) => { const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); if (g.index) return g.toNonIndexed(); return g; };
    // a roof as a closed mesh: two eaved slopes and two gables (gable) or four slopes to a short ridge (hip)
    const roofGeo = (w, l, rh, o, hip) => { const W = w / 2 + o, L = l / 2 + o, rl = hip ? Math.max(0.2, L - W * 0.9) : L; const P = [[-W, 0, -L], [W, 0, -L], [W, 0, L], [-W, 0, L], [0, rh, -rl], [0, rh, rl]];
      const F = [[0, 4, 5], [0, 5, 3], [1, 2, 5], [1, 5, 4], [0, 1, 4], [3, 5, 2], [0, 3, 2], [0, 2, 1]]; const pos = []; for (const f of F) for (const k of f) pos.push(...P[k]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
    villages.forEach(([vx, vz], vi) => { const R = mulberry32(vi * 13 + 3); const nH = 12 + Math.floor(R() * 10); villageSpots.push([vx, vz]);
      for (let k = 0; k < nH; k++) { const a = R() * Math.PI * 2, d = 4 + Math.pow(R(), 0.8) * 30; const x = vx + Math.cos(a) * d, z = vz + Math.sin(a) * d; const y = hAt(x, z) + groundY; const w = 3 + R() * 3, l = 4 + R() * 4.5, h = 2.4 + R() * 2.6, ry = Math.round(a / (Math.PI / 2)) * (Math.PI / 2) + (R() - 0.5) * 0.3;
        const m4 = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(1, 1, 1));
        const b = new THREE.BoxGeometry(w, h + 2, l); b.translate(0, (h + 2) / 2 - 2, 0); b.applyMatrix4(m4); body.push(paint(b, cc2.copy(wallC[Math.floor(R() * wallC.length)]).offsetHSL(0, 0, (R() - 0.5) * 0.06)));
        const hip = R() < 0.35; const rg = roofGeo(w, l, w * (0.36 + R() * 0.14), 0.45, hip); rg.translate(0, h, 0); rg.applyMatrix4(m4); roof.push(paint(rg, cc2.copy(roofC[Math.floor(R() * 4)]).offsetHSL(0, 0, (R() - 0.5) * 0.05)));
        if (R() < 0.8) { const ch = new THREE.BoxGeometry(0.55, 1.6, 0.55); ch.translate((R() - 0.5) * w * 0.5, h + w * 0.32, (R() < 0.5 ? -1 : 1) * l * 0.28); ch.applyMatrix4(m4); body.push(paint(ch, C('#8a7a6a'))); }
        for (let q = 0; q < 2; q++) if (R() < 0.7) { const wg = new THREE.PlaneGeometry(0.6, 0.85); wg.translate((q - 0.5) * w * 0.45, h * 0.55, l / 2 + 0.03); wg.applyMatrix4(m4); win.push(wg); } }
      if (vi % 2 === 0) { const x = vx + 3, z = vz - 2, y = hAt(x, z) + groundY; const nave = new THREE.BoxGeometry(5, 6, 9); nave.translate(x, y + 2, z + 5); body.push(paint(nave, C('#e0d2b6'))); const nr = roofGeo(5, 9, 2.2, 0.35, false); nr.translate(x, y + 5, z + 5); roof.push(paint(nr, C('#8a3e2a')));
        const t = new THREE.BoxGeometry(3.4, 14, 3.4); t.translate(x, y + 5, z); body.push(paint(t, C('#cfc2a8'))); const bel = new THREE.BoxGeometry(3.8, 0.4, 3.8); bel.translate(x, y + 12.2, z); body.push(paint(bel, C('#8a7a6a')));
        const sp = new THREE.ConeGeometry(2.7, 6.5, 4, 1); sp.rotateY(Math.PI / 4); sp.translate(x, y + 15.4, z); roof.push(paint(sp, C('#4a4250'))); const wg = new THREE.PlaneGeometry(0.8, 1.6); wg.translate(x, y + 9, z + 1.72); win.push(wg); } });
    const mat = aerial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true })); for (const gs of [body, roof]) { const g = mergeGeometries(gs); const m = new THREE.Mesh(g, mat); m.castShadow = false; m.receiveShadow = true; m.userData.noInk = true; G.add(m); }
    const wm = new THREE.Mesh(mergeGeometries(win), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.3, 0.5), toneMapped: false, fog: false })); wm.userData.noInk = true; wm.userData.noAO = true; G.add(wm);
  }
  // woods: REAL trees (models/flora.js). Spots come from a forest mask (and the field orchards, the river's poplar-dark
  // cypresses, the firs up the mountain flanks); the belt nearest the tower is instanced models, everything beyond is
  // baked impostor cards (one draw call). Species by place: oak and stone pine in the lowland woods, fir up high,
  // cypress by villages and water, olive in the orchards.
  const near = [], far = []; const NEAR_R = hole ? hole + 110 : 150;
  { const pick = (x, y, z, d) => { const rv = Math.abs(x - riverX(z)); const vd = Math.min(...villages.map(([vx, vz]) => Math.hypot(x - vx, z - vz))); const u = r();
      if (y > 70) return u < 0.85 ? 'fir' : 'pine'; if (rv < 40 || vd < 70) return u < 0.45 ? 'cypress' : u < 0.75 ? 'olive' : 'oak'; if (y > 40) return u < 0.5 ? 'fir' : u < 0.8 ? 'pine' : 'oak'; return u < 0.5 ? 'oak' : u < 0.82 ? 'pine' : u < 0.92 ? 'cypress' : 'fir'; };
    const put = (kind, x, z, s) => { const y = hAt(x, z); const d = Math.hypot(x, z); const it = { kind, x, y: y + groundY - 0.15, z, s, d }; (d < NEAR_R ? near : far).push(it); };
    for (let k = 0; k < 26000 && far.length + near.length < 5200; k++) { const x = (r() - 0.5) * 1700, z = 220 - r() * 1350; const d = Math.hypot(x, z); if (d < Math.max(26, hole + 4)) continue;
      const fm = n.fbm(x * 0.012 + 40, z * 0.012, 3); const edge = fm < 0.5 ? (fm > 0.46 && r() < 0.12) : true; if (!edge) continue; // woods, plus a few lone trees at their edges
      if (Math.abs(x - riverX(z)) < 16) continue; if (Math.hypot(x - lake.x, z - lake.z) < lake.r + 5) continue; if (villages.some(([vx, vz]) => Math.hypot(x - vx, z - vz) < 36)) continue; if (fieldAt(x, z)) continue;
      const y = hAt(x, z); if (y > 112) continue; put(pick(x, y, z, d), x, z, 0.85 + r() * 0.6); }
    // olive orchards: trees in rows on the orchard fields; cypress lines along the lanes into each village
    for (const [vx, vz, , r1] of FIELDS) { const R = Math.ceil(r1 / 14), RZ = Math.ceil(r1 / 9); for (let fx = -R; fx <= R; fx++) for (let fz = -RZ; fz <= RZ; fz++) { const x0 = vx + fx * 14, z0 = vz + fz * 9; if (fieldAt(x0 + 7, z0 + 4.5) !== 3) continue;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = x0 + 2.5 + i * 4.6 + (r() - 0.5) * 0.6, z = z0 + 2.2 + j * 4.0 + (r() - 0.5) * 0.6; if (fieldAt(x, z) === 3) put('olive', x, z, 0.62 + r() * 0.2); } }
      // hedgerows of myrtle and bramble along most field edges (a patchwork, with gaps), as impostor cards
      for (let fx = -R; fx <= R; fx++) for (let fz = -RZ; fz <= RZ; fz++) { const x0 = vx + fx * 14, z0 = vz + fz * 9; if (!fieldAt(x0 + 7, z0 + 4.5) || r() < 0.4) continue;
        for (let t = 0.6; t < 14; t += 2.1 + r() * 0.6) { const x = x0 + t, z = z0 + (r() - 0.5) * 0.5; if (!fieldAt(x, z + 1) && !fieldAt(x, z - 1)) continue; const y = hAt(x, z); far.push({ kind: r() < 0.6 ? 'bush' : 'myrtle', x, y: y + groundY - 0.1, z, s: 0.7 + r() * 0.4, d: Math.hypot(x, z) }); } } }
    for (const [vx, vz] of villages) { const a0 = r() * 6.28; for (let k = 0; k < 9; k++) { const d = 26 + k * 6; const x = vx + Math.cos(a0) * d + Math.sin(a0) * 3 * (k % 2 ? 1 : -1), z = vz + Math.sin(a0) * d - Math.cos(a0) * 3 * (k % 2 ? 1 : -1); put('cypress', x, z, 0.9 + r() * 0.3); } }
    // the near belt: instanced tree models (lower detail), thinned so it stays light
    const grove = new Grove({ shadows: false }); near.sort((p, q) => p.d - q.d); near.slice(0, 320).forEach((it) => grove.add(it.kind, it.x, it.y, it.z, { s: it.s, lod: 1 })); far.push(...near.slice(320)); G.add(grove.build());
    // everything beyond: impostor cards baked from the same models
    const renderer = opts.renderer || window.__game?.engine?.renderer;
    if (renderer && far.length) { const KINDS = ['oak', 'pine', 'fir', 'cypress', 'olive', 'bush', 'myrtle']; const list = []; for (const kind of KINDS) for (let v = 0; v < 2; v++) list.push({ kind, v, lod: 0, yaw: v * 1.9 });
      const IM = bakeImpostors(renderer, list, { cell: 256 }); const items = far.map((it) => ({ x: it.x, y: it.y, z: it.z, s: it.s, cell: KINDS.indexOf(it.kind) * 2 + (Math.floor(it.x * 3.1 + it.z * 7.7) & 1) }));
      const forest = impostorForest(IM, items, { soft: [320, 1300], softK: 1.3 }); aerial(forest.material); G.add(forest); api_.impostors = IM; } }
  // clouds BELOW the tower top: a scattered deck of faceted cumulus, lit by the low sun (hot rims toward it, violet bellies)
  const clouds = []; const cmat = new THREE.MeshStandardMaterial({ vertexColors: true, map: grainTex(), color: C('#ffffff'), roughness: 1, metalness: 0, flatShading: true, emissive: C('#5a6a8a'), emissiveIntensity: 0.45, fog: true });
  for (let k = 0; k < 0; k++) { const a = r() * Math.PI * 2, d = 160 + Math.pow(r(), 0.7) * 560; const x = Math.cos(a) * d * 1.3, z = -Math.abs(Math.sin(a)) * d * 1.1 - 10 + (r() < 0.25 ? d * 0.7 : 0); const s = 6 + r() * 14 + d * 0.025;
    const m = new THREE.Mesh(cloudGeo(100 + k, { n: 5 + Math.floor(r() * 5), w: s * 2.4, h: s * 0.75, d: s * 1.4, detail: 1 }), cmat); m.position.set(x, -4 - r() * 12 - d * 0.012, z); m.rotation.y = r() * Math.PI; m.userData.noInk = true; m.castShadow = false; m.receiveShadow = false; G.add(m); clouds.push({ m, v: 0.4 + r() * 0.6 }); }
  // birds: a loose flock wheeling round the tower (dark silhouettes against the sunset)
  const birds = []; { const bm = new THREE.MeshStandardMaterial({ color: 0x1a1418, roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
    for (let k = 0; k < 14; k++) { const b = new THREE.Group(); const body = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 4), bm); body.rotation.x = Math.PI / 2; b.add(body);
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.08, 0, 0, 0.1, 0.55, 0.0, -0.06, 0.55, 0, -0.06, 0, 0, 0.1, 0.9, -0.02, 0.05], 3)); wg.computeVertexNormals();
      const L = new THREE.Mesh(wg, bm), R = new THREE.Mesh(wg, bm); R.scale.x = -1; b.add(L, R); b.userData = { L, R, ph: r() * 10, rad: 42 + r() * 36, h: 4 + r() * 16, sp: (0.12 + r() * 0.08) * (k % 4 === 0 ? -1 : 1), off: r() * 6.3, bob: r() * 3 }; G.add(b); birds.push(b); } }
  const sk = sky(SUN_DIR); G.add(sk);
  const fog = new THREE.FogExp2(new THREE.Color(0.62, 0.72, 0.86), 0.0005); // linear haze between the warm and cool horizon (the vista's own materials use the directional aerial perspective)
  const sunPos = SUN_DIR.clone().multiplyScalar(1800);
  const api = {
    group: G, fog, hAt: (x, z) => hAt(x, z) + groundY, riverX, sunDir: SUN_DIR, sunPos, sky: sk, clouds, birds, impostors: api_.impostors || null,
    update(dt, t) { sk.material.uniforms.uTime.value = t;
      for (const c of clouds) { c.m.position.x += c.v * dt * 0.8; if (c.m.position.x > 900) c.m.position.x = -900; }
      for (const b of birds) { const u = b.userData; const a = u.off + t * u.sp; b.position.set(Math.cos(a) * u.rad, u.h + Math.sin(t * 0.4 + u.bob) * 1.5, Math.sin(a) * u.rad * 0.8 - 6); b.rotation.set(0, -a + (u.sp > 0 ? 0 : Math.PI), Math.sin(t * 0.5 + u.bob) * 0.3 * Math.sign(u.sp));
        const glide = Math.sin(t * 0.3 + u.ph) > 0.3; const f = glide ? 0.12 : Math.sin(t * 11 + u.ph) * 0.7; u.L.rotation.z = f; u.R.rotation.z = -f; } },
  };
  return api;
}
function paintC(g, hex) { const c = C(hex); const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; }
