// THE PAINTED CUTSCENE: Isaac and the white god-entity, composed like Michelangelo's Creation of Adam, built as a real 3D
// set (so the camera can breathe and push in) and run through the fresco painter (fx.js paintPass): plaster sky, a slope
// of green earth on the left where the boy reclines on one elbow and reaches out, and on the right the god-entity, pure
// white and radiant, flying out of a vast swirling crimson cloak, reaching back; their fingers almost touch.
//   const P = buildCreation(); scene = P.scene; P.update(dt, t); P.touch(k 0..1) closes the gap; P.spots = { hands, kid, god }
import * as THREE from 'three';
import { createKidIsaac, createGod } from '../models/npcs/story.js';
import { tree } from '../models/flora.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const h2 = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
function canvasTex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const id = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = fn(x, y); const q = (y * w + x) * 4; id.data[q] = o[0]; id.data[q + 1] = o[1]; id.data[q + 2] = o[2]; id.data[q + 3] = o[3] ?? 255; } g.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; }

export function buildCreation() {
  const api0 = { kidY: 0.6 };
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xd4d8dc); scene.fog = new THREE.Fog(0xd4d8dc, 24, 64);
  // the fresco's world (painted on the plaster, behind the figures): a muted fresco-blue sky with lit cumulus banks, three
  // ranges of hills fading into the lime-white haze (aerial perspective), cypress rows and a little white temple on a far
  // hill, terraced fields below; plaster grain over all. (The figures stay the subject: the land sits low, the sky is quiet.)
  const vn = (x, y, s) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
  const fbm = (x, y, s) => vn(x, y, s) * 0.55 + vn(x * 2.1, y * 2.1, s + 1) * 0.28 + vn(x * 4.3, y * 4.3, s + 2) * 0.17;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k); const clamp = (v) => Math.max(0, Math.min(1, v));
  const SW = 480, SH = 270; const hill = (u, base, amp, f, s) => base - amp * (fbm(u * f, 0.5, s) - 0.35); // v of a ridge line
  const temple = (u, v) => { const tu = 0.47, tv = hill(0.47, 0.54, 0.14, 4, 11) + 0.004; const dx = (u - tu) * SW, dy = (v - tv) * SH; // a tiny Doric temple (columns, pediment)
    if (dy > -5 && dy < -1 && Math.abs(dx) < 7) return Math.round(dx + 7) % 2 ? [236, 230, 216] : [176, 172, 168]; if (dy >= -1 && dy < 0.5 && Math.abs(dx) < 8) return [214, 208, 194]; if (dy > -8 && dy <= -5 && Math.abs(dx) < 8 - (-5 - dy) * 2.4) return [226, 220, 204]; return null; };
  const sky = canvasTex(SW, SH, (x, y) => { const u = x / SW, v = y / SH;
    let c = mix([132, 156, 178], [230, 222, 204], clamp((v - 0.18) / 0.42)); // fresco blue overhead, lime-white haze at the horizon
    const band = Math.exp(-Math.pow((v - 0.36) / 0.14, 2)); const cd = fbm(u * 7 + 3, v * 13, 5) * (0.55 + band * 0.75) - 0.52; // cumulus banks
    if (cd > 0) { const lit = fbm(u * 7 + 3 - 0.08, v * 13 - 0.16, 5) * (0.55 + band * 0.75) - 0.52 - cd; const k = clamp(cd * 6); c = mix(c, lit < 0 ? [244, 240, 230] : [188, 190, 204], k * 0.85); }
    const L1 = hill(u, 0.54, 0.14, 4, 11), L2 = hill(u, 0.615, 0.06, 7, 12), L3 = hill(u, 0.69, 0.05, 9, 13); // far, mid and near ranges
    const t = temple(u, v); if (t) c = t;
    else if (v > L3) { const k = clamp((v - L3) / 0.25); c = mix([120, 132, 92], [92, 80, 58], k); if (Math.sin(v * 120 + fbm(u * 6, v * 4, 14) * 9) > 0.6) c = c.map((q) => q * 0.9); } // terraced fields, umber below
    else if (v > L2) { c = mix([132, 148, 124], [150, 160, 140], clamp((L3 - v) / 0.06)); }
    else if (v > L1) { c = mix([142, 162, 184], [186, 194, 200], clamp((L2 - v) / 0.1)); if (v - L1 < 0.012 && fbm(u * 30, 1, 15) > 0.5) c = [214, 220, 226]; } // far blue ranges, a lit crest
    for (const [L, sp, sd, h, col] of [[L2, 0.021, 21, 16, [70, 92, 70]], [L3, 0.017, 22, 22, [58, 78, 54]]]) { const cu = Math.round(u / sp) * sp; if (h2(Math.round(u / sp), sd) < 0.45) continue; const top = hill(cu, L === L2 ? 0.615 : 0.69, L === L2 ? 0.06 : 0.05, L === L2 ? 7 : 9, L === L2 ? 12 : 13) + 0.004; const dy = (top - v) * SH, dx = Math.abs(u - cu) * SW, hh = h * (0.7 + h2(Math.round(u / sp), sd + 1) * 0.5); if (dy > 0 && dy < hh && dx < 2.4 * Math.sin(Math.PI * Math.min(1, (dy + 2) / (hh + 2)))) c = dx < 0.9 ? col.map((q) => q * 1.12) : col; } // cypress rows
    return c.map((k) => k * (0.95 + h2(x >> 1, y >> 1) * 0.07)); });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(48, 27), new THREE.MeshBasicMaterial({ map: sky, fog: false, toneMapped: false })); back.position.set(0, 2.5, -14); back.userData.noInk = true; scene.add(back);
  // light: a clear white high key from the upper left (the chapel windows), a cool soft sky fill, a soft neutral bounce from below
  const key = new THREE.DirectionalLight(0xfbfcff, 2.6); key.position.set(-6, 9, 7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 7, bottom: -5, near: 1, far: 40 }); key.shadow.bias = -0.0006; scene.add(key);
  scene.add(new THREE.HemisphereLight(0xdce8fa, 0x7a8a6a, 1.15));
  const bounce = new THREE.DirectionalLight(0xd4dcc8, 0.45); bounce.position.set(2, -4, 5); scene.add(bounce);
  // the slope of green earth (faceted low poly, fresco greens and umber)
  const earthT = canvasTex(64, 64, (x, y) => { const g = y < 20 + Math.sin(x * 0.3) * 4; const k = 0.88 + h2(x >> 1, y >> 1, 3) * 0.2; const c = g ? [96, 118, 74] : y < 30 ? [118, 104, 70] : [96, 78, 56]; return c.map((v) => v * k); });
  const eg = new THREE.IcosahedronGeometry(1, 2); const ep = eg.attributes.position; for (let i = 0; i < ep.count; i++) { const x = ep.getX(i), y = ep.getY(i), z = ep.getZ(i); const n = 1 + (h2(Math.round(x * 5), Math.round(y * 5), Math.round(z * 5)) - 0.5) * 0.18; ep.setXYZ(i, x * n, y * n, z * n); }
  eg.computeVertexNormals();
  const earth = new THREE.Mesh(eg, new THREE.MeshStandardMaterial({ map: earthT, roughness: 0.95, flatShading: true })); earth.scale.set(5.2, 1.6, 3.2); earth.position.set(-5.4, -1.0, -0.6); earth.rotation.z = 0.32; earth.castShadow = earth.receiveShadow = true; scene.add(earth);
  const ridge = earth.clone(); ridge.scale.set(4, 1.1, 2.4); ridge.position.set(-7.6, -0.2, -2.6); ridge.rotation.z = 0.45; scene.add(ridge);
  // the middle distance: an old olive leaning off the ridge (framing the left), weathered rocks on the slope, and banks of
  // faceted cumulus round the god (he arrives in his clouds) and far off behind the earth
  { scene.updateMatrixWorld(true); const ol = tree('olive', { v: 1, s: 1.05 }); const rc = new THREE.Raycaster(V(-8.6, 12, -3.4), V(0, -1, 0)); const hit = rc.intersectObjects([earth, ridge])[0]; ol.position.set(-8.6, hit ? hit.point.y - 0.1 : 0.4, -3.4); ol.rotation.set(0, 0.6, 0.12); ol.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(ol);
    const rockM = new THREE.MeshStandardMaterial({ map: earthT, color: 0xb8ae9c, roughness: 0.95, flatShading: true });
    for (const [x, z, s] of [[-6.4, 0.9, 0.42], [-1.6, 1.3, 0.26], [-5.2, -2.0, 0.55], [-9.8, -1.2, 0.7]]) { const rg = new THREE.DodecahedronGeometry(1, 0); const rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) rp.setY(i, Math.max(-0.35, rp.getY(i) * 0.62)); rg.computeVertexNormals(); const rk = new THREE.Mesh(rg, rockM); rk.scale.setScalar(s); rk.rotation.y = x; const h = new THREE.Raycaster(V(x, 12, z), V(0, -1, 0)).intersectObjects([earth, ridge])[0]; rk.position.set(x, h ? h.point.y : -0.6, z); rk.castShadow = rk.receiveShadow = true; scene.add(rk); }
    const cm = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, emissive: 0x6a7488, emissiveIntensity: 0.22, roughness: 1, flatShading: true });
    const lump = (g, x, y, z, sx, sy, sz, sd) => { const geo = new THREE.IcosahedronGeometry(1, 1); const p = geo.attributes.position; for (let v = 0; v < p.count; v++) { const yy = p.getY(v); if (yy < -0.2) p.setY(v, -0.2 - (yy + 0.2) * 0.15); p.setX(v, p.getX(v) * (1 + (h2(v, sd) - 0.5) * 0.14)); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, cm); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.y = h2(sd, v0) * 3; m.receiveShadow = true; g.add(m); };
    const v0 = 3; for (const [x, y, z, s, n] of [[5.6, -0.9, -3.6, 1.0, 4], [8.6, 1.9, -6.5, 1.3, 4], [3.6, -1.8, -1.6, 0.7, 3], [9.2, -1.4, -3.0, 0.9, 3], [-10.5, 4.6, -9.5, 0.9, 3], [6.8, 4.8, -9.0, 0.8, 3]]) { const g = new THREE.Group(); for (let k = 0; k < n; k++) lump(g, (k - (n - 1) / 2) * 1.5, 0, (h2(k, x) - 0.5) * 0.8, 1.2 + h2(k, y) * 0.4, 0.75 + h2(k, z) * 0.3, 1.0, k + x * 7); for (let k = 0; k < n - 1; k++) lump(g, (k - (n - 2) / 2) * 1.5, 0.75, 0, 0.9, 0.75, 0.8, k + 40 + x); g.scale.setScalar(s); g.position.set(x, y, z); scene.add(g); } }
  // ISAAC, reclining on his elbow, reaching out with a limp, hopeful hand
  const kid = createKidIsaac(); const kyaw = new THREE.Group(); const kpitch = new THREE.Group(); kyaw.add(kpitch); kpitch.add(kid.root); scene.add(kyaw);
  kyaw.position.set(-3.0, 0.62, 0.6); kyaw.scale.setScalar(1.25); { scene.updateMatrixWorld(true); const rc = new THREE.Raycaster(V(-3.0, 12, 0.6), V(0, -1, 0)); const hit = rc.intersectObjects([earth, ridge])[0]; if (hit) kyaw.position.y = hit.point.y + 0.02; } api0.kidY = kyaw.position.y; /* he lies ON the slope */ kyaw.rotation.y = Math.PI / 2 - 0.35; kpitch.rotation.x = -1.02; kid.root.position.y = -0.62; kid.st.tremble = 0;
  kid.pose = (add, t) => {
    add('thighL', -1.05); add('shinL', 0.15); add('thighR', -1.6, 0, -0.15); add('shinR', 1.45); // one leg long, one knee raised
    add('uarmL', 0.75, 0, 0.35); add('farmL', -1.2); add('handL', 0.3); // propped on the far elbow
    add('uarmR', -1.45 + Math.sin(t * 0.6) * 0.02, 0, -0.2); add('farmR', -0.18); add('handR', 0.55, 0, 0.1); // reaching out
    add('chest', -0.12, 0.1); add('head', 0.1, 0.25, 0.12); add('spine', 0.05, 0.12);
  };
  kid.setExpr('think');
  kid.holdClip('recline', () => api.gap * kid.clipDur('recline')); // the baked reach (tools/blender/anim/kid.py): limp hand -> reaching, scrubbed by the touch; kid.pose is its fallback
  // THE WHITE ONE, flying out of the swirl of his cloak, reaching back
  const god = createGod(); const gyaw = new THREE.Group(); const gpitch = new THREE.Group(); gyaw.add(gpitch); gpitch.add(god.root); scene.add(gyaw);
  gyaw.position.set(2.3, 1.55, 0.1); gyaw.scale.setScalar(1.3); gyaw.rotation.y = -Math.PI / 2 + 0.3; gpitch.rotation.x = 1.2; god.root.position.y = -1.05;
  god.pose = (add, t) => {
    add('uarmR', -1.55 + Math.sin(t * 0.5) * 0.02, 0, -0.1); add('farmR', -0.05); add('handR', -0.1); // the reaching arm, a pointing hand
    add('uarmL', -0.9, 0, 0.6); add('farmL', -1.1); // the other arm round the swirl
    add('thighL', 0.15); add('shinL', 0.5); add('thighR', -0.3); add('shinR', 0.9); add('head', -0.75, 0.1); add('neck', -0.3); add('chest', -0.1, -0.1);
  };
  god.setExpr('neutral');
  // the swirling cloak: a vast hollow shell of crimson cloth, its rim rolled, its inside in shadow, a long streaming tail
  const cloakT = canvasTex(64, 64, (x, y) => { const fold = Math.sin(x * 0.4 + Math.sin(y * 0.12) * 3); const k = (fold > 0.5 ? 1.08 : fold < -0.5 ? 0.78 : 0.94) * (0.94 + h2(x >> 1, y >> 1, 9) * 0.1); return [150 * k, 58 * k, 52 * k]; });
  const cg = new THREE.SphereGeometry(1, 11, 7, Math.PI * 0.15, Math.PI * 1.35, Math.PI * 0.12, Math.PI * 0.78); { const q = cg.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i); const f = 1 + Math.sin(Math.atan2(z, x) * 7 + y * 3) * 0.12 + (h2(Math.round(x * 9), Math.round(y * 9), Math.round(z * 9)) - 0.5) * 0.14; q.setXYZ(i, x * f, y * (1 + (x > 0.3 ? 0.25 : 0)), z * f); } } const cp = cg.attributes.position; const base = cp.array.slice(); // faceted, folded, swept back: cloth, not a ball
  const cloak = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ map: cloakT, side: THREE.DoubleSide, roughness: 0.85, flatShading: true })); cloak.scale.set(2.7, 1.55, 1.3); cloak.position.set(3.4, 1.5, -1.1); cloak.rotation.set(0.2, -0.5, -0.25); cloak.castShadow = cloak.receiveShadow = true; scene.add(cloak);
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9, 16, 2), cloak.material); const tbase = tail.geometry.attributes.position.array.slice(); tail.position.set(4.6, 0.3, -0.2); tail.rotation.set(-0.4, 0.2, -0.35); scene.add(tail);
  const scarf = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.35, 14, 1), new THREE.MeshStandardMaterial({ color: 0x7aa88a, side: THREE.DoubleSide, roughness: 0.8, flatShading: true })); const sbase = scarf.geometry.attributes.position.array.slice(); scarf.position.set(3.4, 0.25, 0.6); scarf.rotation.set(0.3, -0.3, -0.45); scene.add(scarf);
  // the radiance of the god: a fan of thin, sharp light shafts (triangles, never a round glow), turning very slowly
  const rayGeo = new THREE.BufferGeometry(); { const P = [], C = []; for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2 + h2(i, 1) * 0.2, w = 0.025 + h2(i, 2) * 0.04, L = 2.2 + h2(i, 3) * 2.6; P.push(0, 0, 0, Math.cos(a - w) * L, Math.sin(a - w) * L, 0, Math.cos(a + w) * L, Math.sin(a + w) * L, 0); const k = 0.5 + h2(i, 4) * 0.5; C.push(k, k * 0.97, k * 0.9, 0, 0, 0, 0, 0, 0); } rayGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); rayGeo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); }
  const halo = new THREE.Mesh(rayGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35, side: THREE.DoubleSide, toneMapped: false })); halo.position.set(2.5, 1.7, -1.6); halo.userData.noInk = true; scene.add(halo);
  // the spark between the fingertips: a sharp four-pointed star of light
  const starGeo = new THREE.BufferGeometry(); { const P = []; for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2, L = 0.5, w = 0.05; P.push(0, 0, 0, Math.cos(a - Math.PI / 2) * w, Math.sin(a - Math.PI / 2) * w, 0, Math.cos(a) * L, Math.sin(a) * L, 0, 0, 0, 0, Math.cos(a) * L, Math.sin(a) * L, 0, Math.cos(a + Math.PI / 2) * w, Math.sin(a + Math.PI / 2) * w, 0); } starGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); }
  const spark = new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, side: THREE.DoubleSide, toneMapped: false })); spark.userData.noInk = true; scene.add(spark);
  const api = {
    scene, kid, god, halo, spark, kpitch, gpitch,
    spots: { hands: V(0.0, 1.35, 0), kidHead: V(-3.0, 1.2, 0.4), godHead: V(2.2, 2.0, -0.2) },
    gap: 0, t: 0,
    /** k 0..1: the two hands drift together */
    touch(k) { api.gap = k; },
    handsWorld(out = V()) { const a = kid.handWorld(1, V()), b = god.handWorld(1, V()); return out.copy(a).lerp(b, 0.5); },
    update(dt) {
      api.t += dt; const t = api.t;
      kid.update(dt); god.update(dt);
      gyaw.position.x = 2.3 - api.gap * 0.5 + Math.sin(t * 0.4) * 0.03; gyaw.position.y = 1.55 + Math.sin(t * 0.55) * 0.05; kyaw.position.y = api0.kidY + Math.sin(t * 0.5) * 0.008;
      const P = cp.array; for (let i = 0; i < P.length; i += 3) { const w = Math.sin(t * 0.8 + base[i] * 2.5 + base[i + 1] * 1.7) * 0.035; P[i] = base[i] * (1 + w); P[i + 1] = base[i + 1] * (1 + w * 0.6); P[i + 2] = base[i + 2] * (1 + w); } cp.needsUpdate = true;
      for (const [m, b, a] of [[tail, tbase, 0.18], [scarf, sbase, 0.12]]) { const Q = m.geometry.attributes.position.array; for (let i = 0; i < Q.length; i += 3) { const x = b[i]; Q[i + 2] = Math.sin(t * 1.4 - x * 1.6) * a * (x + 2) * 0.4; Q[i + 1] = b[i + 1] + Math.sin(t * 1.1 - x * 2) * a * 0.3; } m.geometry.attributes.position.needsUpdate = true; }
      halo.material.opacity = 0.3 + Math.sin(t * 1.3) * 0.05; halo.rotation.z = t * 0.03;
      const hp = api.handsWorld(); spark.position.copy(hp).add(V(0, 0, 0.3)); spark.material.opacity = Math.min(1, Math.max(0, api.gap - 0.6) * 2.4) * (0.8 + Math.sin(t * 9) * 0.2); spark.scale.setScalar(0.3 + api.gap * 1.4); spark.rotation.z = t * 0.4;
    },
  };
  api.update(0.016);
  return api;
}
