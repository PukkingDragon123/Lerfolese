// Clear daylight for the cel-shaded stages (battle, event, travel): a physically placed neutral-white sun whose
// soft PCF shadow frustum is fitted tightly round the action, a sky / ground hemisphere (cool skylight from above, soft
// green grass bounce on undersides), a low neutral bounce from the sunlit ground, a cool sky fill from the opposite side,
// plus pixel-banded contact shadows under every character (they ground the figures even where shadow maps are off).
import * as THREE from 'three';

// per theme: sun colour / intensity, sky + ground (hemisphere) colours and level, bounce, fill
// (lighting, 2026-12, user: NO warm lights) clear, clean DAYLIGHT painted like a landscape: a neutral-white sun (a
// hair cool at most) that really lights the stage, a clear blue sky dome so every shadow reads cool and coloured (never
// grey, black or brown), a soft green / neutral bounce from the sunlit ground, a cool sky fill from the opposite side.
// Each place keeps a soft colour of its own (greener garden, stony labyrinth, teal marsh, violet guardian sky).
export const LIGHT_LOOKS = {
  meadow: { sun: '#fbfcff', k: 3.0, sky: '#92b4ea', gnd: '#6e8a4c', hemi: 0.88, bounce: '#c4d6a8', bk: 0.3, fill: '#88a6ec', fk: 0.42 },
  garden: { sun: '#fbfdff', k: 2.95, sky: '#94b6ea', gnd: '#5e8a4e', hemi: 0.9, bounce: '#bcdaa8', bk: 0.3, fill: '#8aa8ea', fk: 0.42 },
  gully: { sun: '#fcfcff', k: 3.05, sky: '#90b0e8', gnd: '#7e8064', hemi: 0.84, bounce: '#d0d2bc', bk: 0.3, fill: '#86a2e8', fk: 0.4 },
  labyrinth: { sun: '#fafbff', k: 3.0, sky: '#92aae6', gnd: '#787a70', hemi: 0.84, bounce: '#ccccc4', bk: 0.3, fill: '#889ce6', fk: 0.42 },
  marsh: { sun: '#f6faff', k: 2.75, sky: '#88b4dc', gnd: '#4e7058', hemi: 0.9, bounce: '#b0ccb4', bk: 0.26, fill: '#78a4dc', fk: 0.42 },
  guardian: { sun: '#f6f6ff', k: 2.9, sky: '#7a88e6', gnd: '#5c6460', hemi: 0.82, bounce: '#b8bcc8', bk: 0.28, fill: '#8a82e6', fk: 0.44 },
  himmapan: { sun: '#fbfcff', k: 3.05, sky: '#86b6ea', gnd: '#5a8448', hemi: 0.9, bounce: '#b6d8a8', bk: 0.3, fill: '#80a8ea', fk: 0.44 }, // Act II: clean tropical daylight, jade bounce off the pond and the grass
  himmapancourt: { sun: '#fbfcff', k: 3.05, sky: '#88b4ea', gnd: '#6c8050', hemi: 0.88, bounce: '#c4d4b4', bk: 0.3, fill: '#84a6ea', fk: 0.44 },
};

/** fit a directional light's ortho shadow camera round a world box (8 corners), tight on every side */
export function fitShadow(light, box, pad = 0.6) {
  light.updateMatrixWorld(true); light.target.updateMatrixWorld(true);
  const cam = light.shadow.camera; cam.position.copy(light.position); cam.lookAt(light.target.position); cam.updateMatrixWorld(true);
  const inv = cam.matrixWorldInverse; const v = new THREE.Vector3(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < 8; i++) { v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }
  Object.assign(cam, { left: x0 - pad, right: x1 + pad, bottom: y0 - pad, top: y1 + pad, near: Math.max(0.1, -z1 - 8), far: -z0 + 8 }); cam.updateProjectionMatrix();
}

/**
 * the stage light rig. sunDir: direction TO the sun (key). box: what must cast / receive crisp shadows.
 * returns { sun, hemi, bounce, fill, group } (group already added to the scene)
 */
export function stageLights(scene, { theme = 'meadow', sunDir = new THREE.Vector3(-0.55, 0.62, 0.42), box = new THREE.Box3(new THREE.Vector3(-13, -0.5, -7.5), new THREE.Vector3(13, 4.5, 5.5)), target = new THREE.Vector3(0.3, 0, 0.2), mapSize = 4096, look = null } = {}) {
  const L = { ...(LIGHT_LOOKS[theme] || LIGHT_LOOKS.meadow), ...(look || {}) }; const g = new THREE.Group(); g.name = 'stageLights';
  const d = sunDir.clone().normalize(); if (d.y < 0.5) { d.y = 0.5; d.normalize(); } // a high daylight sun: short, readable shadows
  const sun = new THREE.DirectionalLight(L.sun, L.k); sun.position.copy(target).addScaledVector(d, 30); sun.target.position.copy(target);
  sun.castShadow = true; sun.shadow.mapSize.set(mapSize, mapSize); sun.shadow.bias = -0.00022; sun.shadow.normalBias = 0.028; sun.shadow.radius = 4; sun.shadow.blurSamples = 16; /* soft penumbrae */ g.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(L.sky, L.gnd, L.hemi); g.add(hemi);
  // soft light thrown back up by the sunlit ground (green / neutral): lights chins, sleeves, the undersides of crowns
  const bounce = new THREE.DirectionalLight(L.bounce, L.bk); bounce.position.copy(target).add(new THREE.Vector3(-d.x * 6, -8, -d.z * 6 + 4)); bounce.target.position.copy(target).setY(1); g.add(bounce, bounce.target);
  // the open sky opposite the sun: a cool fill that keeps shadow sides blue-violet rather than black
  const fill = new THREE.DirectionalLight(L.fill, L.fk); fill.position.copy(target).add(new THREE.Vector3(-d.x * 20, 14, -d.z * 20)); fill.target.position.copy(target); g.add(fill, fill.target);
  scene.add(g); fitShadow(sun, box); return { sun, hemi, bounce, fill, group: g };
}

// ---------------------------------------------------------------- contact shadows (pixel-banded, no soft gradients)
const CS_VS = `attribute vec4 aS; varying vec2 vP; varying float vA; void main(){ vP = position.xy * 2.0; vA = aS.w; vec3 p = aS.xyz + vec3(position.x * aS.w * 2.0, 0.0, position.y * aS.w * 1.1); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
const CS_FS = `uniform float uAlpha; varying vec2 vP; varying float vA; void main(){ vec2 q = floor(vP * 12.0) / 12.0; float d = dot(q, q); if (d > 1.0) discard; float a = (d < 0.3 ? 1.0 : d < 0.62 ? 0.62 : 0.3) * uAlpha; gl_FragColor = vec4(0.13, 0.08, 0.22, a * 0.82); }`;
const WHO = /^(professor|hero|satyr|kobalos|medusa|minotaur|hydra(?!_head)|centaur|harpy|cyclops|wolf|chimera|talos|spartoi|creature|npc|icarus|daedalus|sphinx|pythia|pan\b|archimedes|prometheus|sisyphus|narcissus)/i;
export class ContactShadows {
  constructor(scene, { hAt = null, cap = 16, alpha = 0.42 } = {}) {
    this.scene = scene; this.hAt = hAt; this.cap = cap; this.scan = 0; this.list = []; this.size = new WeakMap();
    const geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); geo.index = q.index; geo.setAttribute('position', q.attributes.position);
    this.attr = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aS', this.attr); geo.instanceCount = 0; this.geo = geo;
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: CS_VS, fragmentShader: CS_FS, uniforms: { uAlpha: { value: alpha } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.userData.noInk = true; this.mesh.userData.noAO = true; this.mesh.name = 'contactShadows'; scene.add(this.mesh);
    this.mesh.onBeforeRender = () => this.update();
  }
  radius(o) { if (this.size.has(o)) return this.size.get(o); const b = new THREE.Box3().setFromObject(o); const s = b.isEmpty() ? 0.6 : Math.max(0.35, Math.min(2.2, Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * 0.42)); this.size.set(o, s); return s; }
  update() {
    const now = performance.now(); if (now - this.scan > 1000) { this.scan = now; this.list = this.scene.children.filter((o) => o.visible && (o.userData.contactShadow || WHO.test(o.name || ''))).slice(0, this.cap); }
    const a = this.attr.array, p = new THREE.Vector3(); let n = 0;
    for (const o of this.list) { if (!o.visible || !o.parent) continue; o.getWorldPosition(p); const y = this.hAt ? this.hAt(p.x, p.z) : 0; const lift = Math.max(0, p.y - y); a.set([p.x, y + 0.025, p.z, this.radius(o) * Math.max(0.55, 1 - lift * 0.3)], n * 4); n++; }
    this.geo.instanceCount = n; this.attr.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- grades (engine GradeShader params): like a painting
// (lighting, 2026-12) bright clear daylight: neutral lights (no warm gain, no warmth), cool blue-violet shadows (a faint
// lift in the darks), a gentle S-curve with a soft highlight roll-off so whites keep their detail, real vibrance (skin
// protected in the shader) and a selective lift for greens and skies. Only a whisper of vignette: the frame stays bright.
// No hue harmony and no saturation pull. (The old-book muting lives on the card faces only.)
export const GRADE_DAY = { sat: 1.08, vib: 0.3, sel: [0.1, 0.03, 0.1], contrast: 1.05, vignette: 0.16, grain: 0.005, warmth: -0.15, lift: [0.0, 0.006, 0.024], gain: [0.99, 1.0, 1.02], rolloff: 0.28, toe: 0.008 };
export const GRADE_BATTLE = { ...GRADE_DAY, contrast: 1.06, vignette: 0.18 };
export const GRADE_TRAVEL = { ...GRADE_DAY, vignette: 0.18 };
export const GRADE_MAP = { ...GRADE_DAY, sat: 1.07, vib: 0.28, sel: [0.08, 0.03, 0.1], vignette: 0.2 };
export const EXPOSURE = { battle: 1.08, travel: 1.08, event: 1.1, map: 1.06 };
