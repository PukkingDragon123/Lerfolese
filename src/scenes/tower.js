// THE TOWER-TOP MENU. Sir Isaac stands on the prow of the SPIRAL OBSERVATORY (models/tower.js) on the RIGHT of the
// frame in clear daylight, the hill TOWN (models/town.js) far below round the tower's foot, the river and the wild
// land (models/vista.js) running out to the mountains. No title, very little text: the menu is the sky itself.
//   - On the LEFT a left-aligned list floats in the air (Hades-like): Alagard rendered high-res as bevelled cast gold
//     (ui3d/menuword.js, ui3d/cinetext.js): "Continue" (large, the primary) and "New Game", or "New Adventure" alone when
//     there is no run; in the desktop app a small bronze "Quit" (a wax-sealed parchment asks "Leave the tower?").
//     They float and sway; the focused one lifts, tilts to the pointer and a shimmer sweeps its face, and a small GOLDEN
//     APPLE springs to it (ui3d/menuicons.js FocusApple). One focus for pointer and keys: arrows / WASD walk the words
//     and then the instruments, Enter / Space act, Esc asks to quit (desktop). Continue goes straight into the run.
//   - New: the camera tilts up into the sky, the stars smear into TRAILS, night falls and the sky becomes the
//     PIXEL-ART ASTRAL SELECT (scenes/astral.js): the constellations draw themselves in one by one (a chime each); hover
//     one for its STAR CHART (a detailed 2D card: name, what it gives with its artifact or card, how hard it is);
//     click: its stars ignite one by one, the others dim, the sky WARPS into it and the run opens through the galaxy
//     transition centred on it (game.newRun({ start })). Esc, right-click or the moon-ward drag returns.
//   - FOUR MENU INSTRUMENTS bottom-left, small physical 3D objects (ui3d/menuicons.js: pixel-art textures, ink outlines,
//     a gilded walnut name plaque each; chained and wax-sealed while locked), alive under the pointer and the keys:
//       STUDIES  (a brass alembic)        -> the EXPERIMENT HALL (scenes/studies.js): the camera dives at the glowing
//                                           flask, steam billows over the view (cloud transition)
//       STARS    (a constellation crystal) -> the STARS (scenes/stars.js): the camera tilts up into the night, star
//                                           trails, and the galaxy transition into the achievements' sky
//       JOURNAL  (a strapped leather book) -> the journal (ui2d/menupanels.js): the book's cover swings open on its spine
//       SETTINGS (a brass gear train)      -> the settings: a walnut instrument case whose lid swings up
//     The alembic boils gold when a study is complete and the star chart glows gold when an achievement waits.
//     Every menu page has the same Back plaque top left (Scholar.back); Esc, right-click and the browser's Back work too.
//     You can no longer enter the tower (the old swipe into the Hall of Memories is gone).
//   - Click Isaac for a word from him and the credits.
// The first visit after loading opens on an establishing shot: from low over the roofs on the far side, a rising arc
// round the spiral tower past Isaac to the hero frame, then the words drop in (any click or key skips). Lighting is
// natural (lighting, 2026-12: clear daylight, no warm light): a high neutral-white sun from the left is the key, lighting
// the tower and catching the gold lettering; the blue day sky is the cool image-based fill; a few town lamps glow faintly.
//   game.toMenu({ from: 'loading' | 'studies' | 'stars' | 'prologue' | null })  ->  new MenuScene(game).enter(opts)
import * as THREE from 'three';
import { UIScreen } from '../ui3d/widgets.js';
import { createProfessor } from '../models/professor.js';
import { clockTower } from '../models/tower.js';
import { buildVista } from '../models/vista.js';
import { buildTown, HOLE } from '../models/town.js';
import { menuWord } from '../ui3d/menuword.js';
import { MenuShelf, FocusApple, QuitScrap } from '../ui3d/menuicons.js';
import { pushBack } from '../ui3d/worldkit.js';
import { Astral, startCons, ASTRAL } from './astral.js';
import { STARTS } from '../game/run.js';
import { TIERS, OMENS, masteryOf, omenMul } from '../game/mastery.js';
import { STARTER_DECK } from '../game/data/cards.js';
import { studyStarts, studiesReady } from '../game/studies.js';
import { ITEMS } from '../game/data/items.js';
import { BASICS } from '../game/data/cards.js';
import { Motes } from '../gfx/motes.js';
import { save, ACHIEVEMENTS } from '../core/save.js';
import { audio } from '../core/audio.js';
import { vpick, mulberry32 } from '../core/util.js';
import { fsay, fstop } from '../story/floattext.js';
import { Scholar, icon, bar } from '../ui2d/scholar.js';
import { Codex, SettingsPanel } from '../ui2d/menupanels.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const ease5 = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
const BASE = 26; // the terrace stands this high above the town square
export const HERO = { pos: V(-12.2, 2.8, 18.2), look: V(-5, 0, 0), fov: 40 };
const TOWER_NDC = 0.5, TOWER_AIM = V(0, 1.9, 0); // where the tower stands in the hero frame (the look point is solved from these)
const QUIPS = ['Every action has an equal and opposite god.', 'Somewhere down there, the Bookworm Queen is reading my notes.', 'Gravity: still undefeated.', 'Mass times velocity. Mostly velocity.', 'The stars are just apples that never fell.'];
const DIFF = ['', 'Gentle', 'Fair', 'Perilous'];
const SND = { studies: 'bottle_clink', stars: 'glass_clink', journal: 'paper_rustle', settings: 'lever' };

export class MenuScene extends UIScreen {
  async enter({ from = null } = {}) {
    const sc = (this.scene = new THREE.Scene()); save.evaluate(); this.fresh = this.freshCount(); this.ready = studiesReady();
    this.upgrades = new Set(Object.keys(save.meta.cosmetics || {}));
    // solve the hero framing: the tower stands right of centre; the prow juts toward the frame's left (Isaac against the open sky)
    this.frame();
    const viewA = Math.atan2(HERO.pos.x, HERO.pos.z); const PROW_A = this.leftA + 0.62, FACE_A = this.leftA + 0.3;
    const T = (this.tower = clockTower({ upgrades: this.upgrades, base: BASE, prowA: PROW_A, viewA })); sc.add(T.group);
    const VZ = (this.vista = buildVista({ groundY: -BASE - 2.6, hole: HOLE })); sc.add(VZ.group); sc.fog = VZ.fog;
    const gateA = viewA - 0.5; const gate = V(Math.sin(gateA) * 7.5, 0, Math.cos(gateA) * 7.5);
    const TW = (this.town = buildTown({ hAt: VZ.hAt, riverX: VZ.riverX, gate, keepTree: this.keepTree(), square: this.groundAt(-0.22, -0.62, VZ.hAt) })); sc.add(TW.group);
    this.camera = new THREE.PerspectiveCamera(HERO.fov, this.engine.aspect, 0.1, 4000); this.camera.position.copy(HERO.pos); this.look = HERO.look.clone(); this.camera.lookAt(this.look);
    this.lights(sc);
    // Sir Isaac on the prow in his heroic stance, turned out over the land toward the low sun
    const prof = (this.prof = createProfessor()); sc.add(prof.root); prof.root.position.copy(T.prow); prof.root.rotation.y = FACE_A; prof.setIdleMode?.('heroic');
    this.crownHit = new THREE.Mesh(new THREE.SphereGeometry(1.7, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); this.crownHit.position.copy(T.crown); sc.add(this.crownHit); this.crownK = 0; // the magic orrery crown
    this.profHit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.9), new THREE.MeshBasicMaterial({ visible: false })); this.profHit.position.copy(T.prow).add(V(0, 1, 0)); sc.add(this.profHit);
    this.motes = new Motes(1100, { px: 2 }); sc.add(this.motes.points); this.rnd = mulberry32(31); this.acc = 0;
    this.hasRun = !!save.loadRun();
    this.astral = new Astral({ cons: startCons(STARTS, studyStarts()), models: true }); this.astral.engine = this.engine; this.astral.frame(ASTRAL.dir, ASTRAL.fov, this.engine.aspect); sc.add(this.astral.group);
    await this.buildMenu(sc);
    this.envMap(sc);
    this.UI = new Scholar(); this.codex = new Codex(this.game, this.UI); this.settingsP = new SettingsPanel(this.game, this.UI); this.buildIcons(); this.mark = new FocusApple(this.engine); this.navI = 0;
    this.engine.setWorld(sc, this.camera);
    this.engine.setFx({ bloom: [0.3, 0.5, 0.92], ao: 0.85, exposure: 1.0, rays: null, // (lighting, 2026-12) a bright clear-daylight painting: neutral sun, cool coloured shadows, bloom only on the hottest lights
      grade: { sat: 1.1, vib: 0.32, sel: [0.1, 0.03, 0.16], contrast: 1.05, vignette: 0.16, warmth: -0.15, lift: [0.0, 0.006, 0.024], gain: [0.99, 1.0, 1.02], rolloff: 0.28, toe: 0.008 }, atmo: { haze: '#c4d4ee', hazeK: 0.18, start: 40, density: 0.004, sky: '#a8c4f2', gnd: '#8aa070', shade: '#6a7ae8', fogTop: -20, fogK: 0.0, micro: 0.5 }, ink: { fade: [25, 160], strength: 0.75 } });
    // AMBIENT LIFE: the town's lamps and windows come on group by group, faint against the bright day (shared glow materials: restored on dispose)
    this.lamps = []; this.lifeT = from === 'studies' || from === 'stars' || from === 'hall' ? 99 : 0; TW.group.traverse((o) => { const m = o.material; if (o.isMesh && m?.isMeshBasicMaterial && m.toneMapped === false && !this.lamps.some((l) => l.m === m)) this.lamps.push({ m, c: m.color.clone(), at: 1.2 + this.lamps.length * 1.3 }); });
    this.engine.add(this); this.pushInput(); audio.setAmbSet(['wind']); audio.playMusic('menu');
    this.mode = 'hero'; this.skyT = 0; this.skyDir = 0;
    this.intro = from === 'loading' ? { t: 0, dur: 7.5 } : null;
    if (this.intro) { this.mode = 'intro'; this.camera.position.copy(this.introPath()[0][0]); this.look.copy(this.introPath()[0][1]); for (const w of this.words) w.vis.value = w.vis.target = 0; }
    if (from === 'studies') { this.back = { t: 0, from: this.camPt(-0.5, -0.62, 3.2), look: this.camPt(-0.5, -0.66, 9) }; this.camera.position.copy(this.back.from); this.look.copy(this.back.look); }
    if (from === 'stars' || from === 'hall') { audio.playMusic(audio.manifest?.music?.hall ? 'hall' : 'menu'); this.mode = 'skyback'; this.skyT = 1; this.skyDir = -1; this.astral.showFigures = false; for (const w of this.words) w.vis.value = w.vis.target = 0; this.astral.trail = 0.6; }
    if (this.mode === 'hero') this.shelf.show(true);
  }
  /** solve the hero framing for this aspect: the tower stands right of centre, the prow juts toward the frame's left */
  frame() { const f = TOWER_AIM.clone().sub(HERO.pos); const dist = f.length(); f.normalize(); const right = V().crossVectors(f, V(0, 1, 0)).normalize(); const asp = Math.max(1.1, this.engine.aspect); const tanX = Math.tan((HERO.fov * Math.PI) / 360) * asp;
    HERO.look.copy(TOWER_AIM).addScaledVector(right, -(asp < 1.5 ? TOWER_NDC * 0.82 : TOWER_NDC) * tanX * dist); this.leftA ??= Math.atan2(-right.x, -right.z); }
  onResize() { if (!this.words) return; this.frame(); this.placeWords(); this.shelf?.layout(); this.astral?.frame(ASTRAL.dir, ASTRAL.fov, this.engine.aspect); }
  groundAt(nx, ny, hAt) { // where the hero view's ray through (nx, ny) meets the land (the town square goes there, in sight)
    const c = new THREE.PerspectiveCamera(HERO.fov, this.engine.aspect, 0.1, 1000); c.position.copy(HERO.pos); c.lookAt(HERO.look); c.updateMatrixWorld(); const d = V(nx, ny, 0.5).unproject(c).sub(c.position).normalize();
    const p = HERO.pos.clone(); for (let i = 0; i < 400; i++) { p.addScaledVector(d, 0.5); if (p.y < hAt(p.x, p.z)) break; } const k = Math.min(1, 62 / Math.max(1, Math.hypot(p.x, p.z))); return V(p.x * k, 0, p.z * k); }
  keepTree() { // thin the grove where it would stand in front of the town in the hero frame (left and lower middle, near)
    const c = new THREE.PerspectiveCamera(HERO.fov, this.engine.aspect, 0.1, 1000); c.position.copy(HERO.pos); c.lookAt(HERO.look); c.updateMatrixWorld(); const r = mulberry32(5);
    return (x, y, z) => { const p = V(x, y + 4, z); const d = p.distanceTo(HERO.pos); p.project(c); const inFrame = Math.abs(p.x) < 1.05 && p.y > -1.1 && p.y < 0.2; return !(inFrame && p.x < 0.32 && d < 85 && r() < 0.88); }; }
  introPath() { // the establishing shot: from low over the town's roofs on the far side, a rising arc round the spiral tower to the hero frame
    if (this._ip) return this._ip; const B = -BASE, a0 = Math.atan2(HERO.pos.x, HERO.pos.z), hAt = this.vista.hAt;
    const P = (da, r, y, ly) => { const x = Math.sin(a0 + da) * r, z = Math.cos(a0 + da) * r; return [V(x, Math.max(y, hAt(x, z) + 7), z), V(0, ly, 0)]; };
    return (this._ip = [P(1.75, 44, B + 9, B + 7), P(1.2, 33, B + 14, B + 12), P(0.62, 25, -9, -5), P(0.2, 22.5, -1, 0.6), [HERO.pos.clone(), HERO.look.clone()]]); }
  envMap(sc) { // image-based light from the day sky itself, so brass, gold and stone pick up real reflections and sky fill
    try { const pm = new THREE.PMREMGenerator(this.engine.renderer); const es = new THREE.Scene(); const sky = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), this.vista.sky.material); es.add(sky);
      const rt = pm.fromScene(es, 0.03, 0.1, 100); sc.environment = rt.texture; sc.environmentIntensity = 0.42; this._env = rt; pm.dispose(); } catch (e) { console.warn('env map', e); } }
  freshCount() { const m = save.meta; return ACHIEVEMENTS.filter((a) => m.achievements[a.id] && !(m.claimed || {})[a.id]).length + (save.CHALLENGES || []).filter((a) => m.achievements[a.id] && !(m.claimed || {})[a.id]).length; }
  lights(sc) {
    const VZ = this.vista; const sun = new THREE.DirectionalLight(0xfbfcff, 3.3); sun.position.copy(VZ.sunDir).multiplyScalar(60); sun.target.position.set(0, -2, 0); sun.castShadow = true;
    const s = sun.shadow; s.mapSize.set(2048, 2048); s.camera.left = -12; s.camera.right = 12; s.camera.top = 12; s.camera.bottom = -12; s.camera.near = 20; s.camera.far = 140; s.bias = -0.0004; s.normalBias = 0.03; sc.add(sun, sun.target); this.sun = sun;
    sc.add(new THREE.HemisphereLight(0x7aa8f0, 0x66804c, 1.3)); // the clear day sky above (blue, so shadows read cool and coloured, never grey), the green land below
    const bounce = new THREE.DirectionalLight(0x8aa4ee, 0.5); bounce.position.set(30, 18, 30); sc.add(bounce); // the open blue sky fills the faces turned from the sun
    const face = new THREE.DirectionalLight(0xdce6f6, 0.5); face.position.copy(HERO.pos).add(V(-2, 3, 2)); face.target.position.copy(this.tower.prow).add(V(0, 1, 0)); sc.add(face, face.target); // soft fill from the bright sky behind us, so faces read
    const land = new THREE.DirectionalLight(0xa8bc90, 0.3); land.position.set(0, -30, -40); sc.add(land); // the sunlit land bounces a soft green up
  }
  // ---------------------------------------------------------------- the menu: cast gold words on the left, four instruments below
  camPt(nx, ny, d, cam = { pos: HERO.pos, look: HERO.look, fov: HERO.fov }) { const c = new THREE.PerspectiveCamera(cam.fov, this.engine.aspect, 0.1, 100); c.position.copy(cam.pos); c.lookAt(cam.look); c.updateMatrixWorld(); return V(nx, ny, 0.5).unproject(c).sub(c.position).normalize().multiplyScalar(d).add(c.position); }
  async buildMenu(sc) {
    this.words = []; const D = 11; const tanY = Math.tan((HERO.fov * Math.PI) / 360); const maxW = 2 * D * tanY * Math.min(this.engine.aspect, 2.0) * 0.36;
    const defs = this.hasRun ? [['Continue', 'continue', 0.82, 'gold'], ['New Game', 'new', 0.5, 'gold']] : [['New Adventure', 'new', 0.72, 'gold']];
    if (typeof window !== 'undefined' && typeof window.desktop?.quit === 'function') defs.push(['Quit', 'quit', 0.36, 'bronze']); // the desktop app only
    const q = this.heroQuat();
    defs.forEach(([label, act, h, style], i) => { const W = menuWord(label, { height: h, seed: 3 + i * 5, maxW, style }); W.act = act; W.primary = i === 0; W.h = h; { const bb = new THREE.Box3().setFromObject(W.group.children[0]); W.left = bb.min.x; W.width = bb.max.x - bb.min.x; } W.group.quaternion.copy(q); sc.add(W.group); W.hit.userData.word = W; this.words.push(W); });
    this.placeWords();
  }
  /** a LEFT-ALIGNED column on the open sky (Hades-like): every word's left edge on one line, the primary one largest */
  placeWords() {
    const D = 11, tanY = Math.tan((HERO.fov * Math.PI) / 360), asp = this.engine.aspect; const q = this.heroQuat(); const right = V(1, 0, 0).applyQuaternion(q); const nx = asp < 1.4 ? -0.88 : -0.8;
    let ny = 0.42; this.words.forEach((W, i) => { if (i) ny -= ((this.words[i - 1].h * 0.5 + W.h * 0.5) * 1.25 + (i === 1 ? 0.28 : 0.12)) / (D * tanY); W.base = this.camPt(nx, ny, D).addScaledVector(right, -W.left); W.group.position.copy(W.base); W.group.quaternion.copy(q); W.ny = ny; });
  }
  heroQuat() { const c = new THREE.PerspectiveCamera(); c.position.copy(HERO.pos); c.lookAt(HERO.look); return c.quaternion.clone(); }
  buildIcons() { // the four instruments, bottom-left, as small physical 3D objects in the UI layer (ui3d/menuicons.js)
    this.shelf = new MenuShelf(this.engine, [['studies', 'Studies'], ['stars', 'Stars'], ['journal', 'Journal'], ['settings', 'Settings']].map(([key, label]) => ({ key, label, locked: !save.featureOpen(key) }))); // MENU LOCKS: chained until the first won run
    this.icons = this.shelf.items;
  }
  // ---------------------------------------------------------------- one focus for pointer and keys: the words, then the instruments
  navItems() { return [...this.words, ...this.icons]; }
  get navCur() { return this.navItems()[this.navI] || this.words[0]; }
  setNav(it, quiet = false) { const i = this.navItems().indexOf(it); if (i < 0 || i === this.navI) return; const was = this.navCur; this.navI = i; if (this.icons.includes(was)) this.shelf.hover(was, false);
    if (this.icons.includes(it)) { this.shelf.hover(it, true); if (!quiet) { audio.play(it.locked ? 'metal_clang' : SND[it.key], { vol: it.locked ? 0.14 : 0.4, rate: it.locked ? 1.6 : 1 }); audio.play('ui_hover', { vol: 0.2 }); } }
    else if (!quiet) { audio.play('chime_soft', { vol: 0.35, rate: 1 + this.words.indexOf(it) * 0.08 }); this.glints(it, 7); } }
  navMove(dx, dy) { const W = this.words, I = this.icons, cur = this.navCur; let to = cur;
    if (W.includes(cur)) { if (dy) { const j = W.indexOf(cur) + dy; to = j >= W.length ? I[0] : W[Math.max(0, j)]; } else if (dx > 0) to = I[0]; }
    else { if (dy < 0) to = W[W.length - 1]; else if (dx) to = I[(I.indexOf(cur) + dx + I.length) % I.length]; }
    this.setNav(to); }
  activate(it) { if (!it || this.busy()) return;
    if (this.words.includes(it)) { if (it.act === 'continue') this.resume(it); else if (it.act === 'quit') this.askQuit(it); else this.toAstral(it); return; }
    if (it.locked) { this.lockedPress(it); return; } if (it.key === 'studies') this.toStudies(it); else if (it.key === 'stars') this.toStars(it); else this.openPanel(it.key, it); }
  /** QUIT (the desktop app): a torn parchment scrap with a wax seal asks; Yes closes the window */
  askQuit(W) { if (this.mode !== 'hero' || typeof window.desktop?.quit !== 'function') return; W?.press?.(); this.mode = 'quit'; this.engine.renderer.domElement.style.cursor = '';
    const rel = pushBack(() => this.quit?.choose(1)); this.quit = new QuitScrap(this.engine, { onYes: () => { try { window.desktop.quit(); } catch (e) { /* */ } }, onNo: () => { rel(); this.mode = 'hero'; this.quitOld = this.quit; this.quit = null; } }); }
  /** a locked instrument: the chains rattle, the padlock clanks, Isaac shrugs */
  lockedPress(S) { this.shelf.press(S); this.shelf.hover(S, true); /* the pinned note says how to open it (touch has no hover) */ audio.play('metal_clang', { vol: 0.3, rate: 1.35 }); audio.play('ui_error', { vol: 0.25 }); if (!this._lockSaid || performance.now() - this._lockSaid > 4000) { this._lockSaid = performance.now(); this.say?.('Sealed. Win a run and the tower opens it.'); } }
  /** the world point behind a pixel icon (the camera dives at it) */
  iconWorld(S) { const E = this.engine; const x = (S.base[0] - E.uiOX) / (E.uiFullW || E.uiW), y = (S.base[1] - E.uiOY) / (E.uiFullH || E.uiH); return this.camPt(x, y, 7.6, { pos: this.camera.position, look: this.look, fov: this.camera.fov }); }
  // ---------------------------------------------------------------- actions
  say(t) { if (!this.prof) return; try { fsay('newton', t, { anchor: this.prof, wait: false }); } catch (e) { /* */ } this.prof.talk(1.5); }
  glints(W, n) { const r = this.rnd; for (let i = 0; i < n; i++) { const q = W.sparkPoint(); this.motes.spawn({ pos: q, vel: [(r() - 0.5) * 0.08, 0.05 + r() * 0.1, 0], drag: 1.2, life: 0.5 + r() * 0.5, seq: r() < 0.6 ? 'glint' : 'twinkle', fps: 8, color: r() < 0.6 ? '#fff2c8' : '#ffd890', bright: 1.5, fadeIn: 0.03 }); } }
  burst(p, n, cols, sp = 0.6) { const r = this.rnd; for (let i = 0; i < n; i++) this.motes.spawn({ pos: [p.x, p.y, p.z], vel: [(r() - 0.5) * sp, (r() - 0.2) * sp, (r() - 0.5) * sp * 0.5], drag: 1.6, life: 0.5 + r() * 0.7, seq: r() < 0.5 ? 'glint' : 'twinkle', fps: 9, color: cols[(r() * cols.length) | 0], bright: 1.6, fadeIn: 0.02 }); }
  resume(W) { if (this.mode !== 'hero') return; this.mode = 'resume'; this.resumeT = 0; W.press(); this.glints(W, 24); audio.play('chime_soft', { vol: 0.5 }); audio.play('ui_click'); audio.play('magic_shimmer', { vol: 0.5 }); for (const w of this.words) if (w !== W) w.vis.target = 0; this.shelf.show(false); this.prof.act?.('cheer'); }
  revealMenu() { this.words.forEach((w, i) => { w.vis.target = 0; w._delay = 0.08 + i * 0.12; }); this.shelf.show(true); this.navI = 0; }
  hideMenu() { for (const w of this.words) w.vis.target = 0; this.shelf.show(false); this.hover = null; this.hoverKey = null; this.engine.renderer.domElement.style.cursor = ''; }
  toAstral(W) { if (this.mode !== 'hero') return; this.mode = 'astral'; this.skyDir = 1; this.astral.showFigures = true; this.astral.revealT = 0; this.chimed = new Set(); if (W) { W.press(); this.glints(W, 24); }
    audio.play('ui_click'); audio.play('chime_soft', { vol: 0.5 }); audio.play('whoosh_soft', { vol: 0.7 }); audio.play('magic_shimmer', { vol: 0.4, delay: 0.7 }); audio.playMusic(audio.manifest?.music?.hall ? 'hall' : 'menu', { fade: 2.4 }); audio.setAmbSet?.(['cosmos', 'wind']); // night falls: the sky's own music
    this.hideMenu(); this.prof.lookAt(-0.2, 0.9); this.skyBack(); }
  skyBack() { this.relSky?.(); this.relSky = pushBack(() => { this.relSky = null; this.stepBack(); if (this.mode === 'astral' && this.skyDir >= 0 && !this.chosen) this.skyBack(); }); } // the browser / Android Back steps back through the select
  fromAstral() { if (this.mode !== 'astral' || this.skyT < 0.85 || this.chosen) return; this.relSky?.(); this.relSky = null; this.skyDir = -1; this.astral.hover = -1; this.showChart(-1); audio.play('whoosh_soft', { vol: 0.5 }); audio.playMusic('menu', { fade: 2.0 }); audio.setAmbSet?.(['wind']); }
  choose(i) {
    if (this.mode !== 'astral' || this.chosen) return; this.relSky?.(); this.relSky = null; const c = this.astral.cons[i]; this.chosen = { t: 0, i, id: c.id, dir: this.astral.centerDir(i), warp: 0, from: this.camDir() }; this.astral.burst(i); this.astral.pickIdx = i; this.astral.pickT = 0; this.astral.hover = -1; this.engine.renderer.domElement.style.cursor = ''; this.showChart(i, true);
    const n = c.fig.stars.length; audio.play('magic_sparkle', { vol: 0.7 }); audio.duckMusic?.(0.25, 3);
    for (let k = 0; k < n; k++) audio.play('chime_soft', { vol: 0.35 + k * 0.03, delay: 0.05 + (k / n) * 0.9, rate: 0.9 + k * 0.07, variance: 0, minGap: 0 }); // the stars ignite one by one, rising
    audio.play('whoosh_heavy', { vol: 0.55, delay: 1.0 }); audio.play('magic_shimmer', { vol: 0.6, delay: 1.1 }); audio.play('transition_whoosh', { vol: 0.6, delay: 1.75, minGap: 0 }); }
  // ---------------------------------------------------------------- the constellation chooser, in steps: 1 pick, 2 its chart (deck, curio, masteries), 3 omens, then begin
  stepBack() { if (this.chosen) return; if ((this.step || 1) === 3) return this.detail(this.focus.i, true); if (this.step === 2) { this.step = 1; this.astral.pickIdx = -1; this.closeDetail(); audio.play('whoosh_soft', { vol: 0.45 }); audio.play('chime_soft', { vol: 0.25, rate: 0.8, variance: 0 }); return; } this.fromAstral(); }
  closeDetail() { if (this.detailP) { const P = this.detailP; this.UI.show(P, false); setTimeout(() => this.UI.remove(P), 400); this.detailP = null; } }
  detail(i, fromOmens = false) {
    const c = this.astral.cons[i]; const S = c.start || {}; this.step = 2; this.omens ||= new Set(); if (!fromOmens) { this.omens.clear(); this.focus = { i, k: this.focus?.k || 0 }; this.astral.pickIdx = i; this.astral.pickT = 0; this.astral.hover = -1; this.astral.trail = 0.55; this.showChart(-1);
      const n = c.fig.stars.length; audio.play('whoosh_soft', { vol: 0.6 }); for (let k = 0; k < n; k++) audio.play('chime_soft', { vol: 0.22 + k * 0.02, delay: 0.1 + (k / n) * 0.7, rate: 0.95 + k * 0.06, variance: 0, minGap: 0 }); }
    else audio.play('page_turn', { vol: 0.4 });
    const UI = this.UI; this.closeDetail(); const P = (this.detailP = UI.panel({ w: 296, h: 336, theme: 'night', anchor: 'right', mx: 10, seed: 70 + i, pad: 10 })); UI.show(P, false); setTimeout(() => UI.show(P, true), fromOmens ? 0 : 450);
    const M = masteryOf(c.id); const el = (cls, t, par = P.inner) => UI.el('div', cls, t, par); const row = (par = P.inner) => { const r = UI.el('div', '', null, par); Object.assign(r.style, { display: 'flex', alignItems: 'center', gap: UI.px(4) }); return r; };
    { const r = row(); r.style.justifyContent = 'space-between'; el('lf-title lf-big', c.name, r).style.fontSize = 'calc(var(--k) * 16px * 1.5)'; const d = row(r); for (let k = 1; k <= 3; k++) { const st = icon('star', { ramp: k <= c.diff ? undefined : ['#000', '#141a30', '#222a48', '#323c60', '#424e78', '#5a6890', '#7a88b0'] }); st.dataset.w = 9; st.dataset.h = 10; d.appendChild(UI.fit(st)); } el('lf-body lf-soft', DIFF[c.diff] || '', d); }
    { const b = (S.blurb || c.blurb || '').replace(/^[^:]*:\s*/, ''); el('lf-body', b.charAt(0).toUpperCase() + b.slice(1)).style.margin = `${UI.px(2)} 0`; }
    el('lf-rule');
    // step 2: the chart
    const body = UI.el('div', '', null, P.inner); body.style.minHeight = UI.px(214);
    if (this.step === 2 && !fromOmens || this.step === 2) {
      el('lf-title lf-gold', 'Opening deck', body).style.fontSize = 'calc(var(--k) * 16px)';
      const cards = row(body); cards.style.margin = `${UI.px(3)} 0`; const deck = STARTER_DECK.map((id) => S.swap?.[id] || id).concat(S.add || []); const move = S.cards || null;
      Promise.all([import('../gfx/cardart.js'), import('../game/combos.js')]).then(([{ renderCardFace }, { computeMove }]) => { if (!cards.isConnected) return; const faces = deck.map((id) => { try { return renderCardFace({ id, type: 'basic', up: M.tier >= 4 && id === deck[0] ? 1 : 0 }); } catch (e) { return null; } });
        if (move) { try { const comps = move.map((id) => ({ id, up: 0 })); faces.push(renderCardFace({ type: 'move', up: 0, name: c.name, comps }, computeMove(comps))); } catch (e) { /* */ } }
        faces.filter(Boolean).forEach((f, k) => { const cv = document.createElement('canvas'); cv.width = f.width; cv.height = f.height; cv.getContext('2d').drawImage(f, 0, 0); cv.className = 'lf-cv lf-smooth'; cv.dataset.w = 44; cv.dataset.h = 62; UI.add(cv, cards); cv.style.transition = 'transform .25s'; cv.style.transform = `translateY(${UI.k * 6}px)`; cv.style.opacity = 0; setTimeout(() => { cv.style.transform = ''; cv.style.opacity = 1; audio.play('card_slide', { vol: 0.15, rate: 1 + k * 0.05 }); }, 500 + k * 90); }); });
      const items = S.items || []; if (items.length) { const r = row(body); r.style.margin = `${UI.px(2)} 0`; const pic = UI.el('div', '', null, r); Object.assign(pic.style, { width: UI.px(36), height: UI.px(36), flex: '0 0 auto' });
        import('../models/items3d.js').then(({ itemIcon }) => { try { const ic = itemIcon(items[0], 48); const cv = document.createElement('canvas'); cv.width = ic.width; cv.height = ic.height; cv.getContext('2d').drawImage(ic, 0, 0); cv.className = 'lf-cv lf-smooth'; cv.dataset.w = 36; cv.dataset.h = 36; if (pic.isConnected) UI.add(cv, pic); } catch (e) { /* */ } });
        const t = UI.el('div', '', null, r); el('lf-body lf-goldt', ITEMS[items[0]]?.name || '', t); const tx = el('lf-body lf-soft', ITEMS[items[0]]?.text || '', t); Object.assign(tx.style, { maxHeight: UI.px(26), overflow: 'hidden' }); }
      // masteries I..V: each tier a lit star and a lasting bonus
      { const r = row(body); r.style.justifyContent = 'space-between'; r.style.marginTop = UI.px(3); el('lf-title lf-gold', 'Mastery' + (M.tier ? '  ' + TIERS[M.tier - 1].name : ''), r).style.fontSize = 'calc(var(--k) * 16px)'; const xr = row(r); xr.appendChild(UI.fit(bar(70, M.frac, { night: true, done: !M.next }))); el('lf-num lf-soft', M.next ? `${M.xp}/${M.next.xp}` : 'max', xr); }
      for (const [k, T] of TIERS.entries()) { const on = k < M.tier; const r = row(body); r.style.opacity = on ? 1 : 0.5; const st = icon('star', { ramp: on ? undefined : ['#000', '#141a30', '#222a48', '#323c60', '#424e78', '#5a6890', '#7a88b0'] }); st.dataset.w = 9; st.dataset.h = 10; r.appendChild(UI.fit(st)); const n = el('lf-title', T.name, r); Object.assign(n.style, { width: UI.px(16), fontSize: 'calc(var(--k) * 16px)', color: on ? '#f2c868' : '#98a4c8' }); el('lf-body' + (on ? '' : ' lf-soft'), T.text, r); }
      if (M.runs) el('lf-body lf-soft', `${M.runs} run${M.runs > 1 ? 's' : ''}, ${M.wins} won, best floor ${M.best}`, body).style.marginTop = UI.px(2);
    }
    const foot = row(); Object.assign(foot.style, { position: 'absolute', left: 0, right: 0, bottom: 0, justifyContent: 'space-between' });
    const om = UI.button(this.omens.size ? `Omens ${this.omens.size}` : 'Omens', () => this.omenStep(), { parent: foot, w: 84, red: true, sound: 'magic_shimmer' }); void om;
    const go = UI.button('Begin', () => this.begin(), { parent: foot, w: 112, sound: 'magic_sparkle' }); go.classList.add('lf-ready');
  }
  omenStep() {
    if (this.chosen) return; this.step = 3; const i = this.focus.i; const UI = this.UI; audio.play('whoosh_soft', { vol: 0.4 }); audio.play('debuff', { vol: 0.25, delay: 0.1 }); this.astral.trail = 0.35;
    const P = this.detailP; P.inner.innerHTML = ''; const el = (cls, t, par = P.inner) => UI.el('div', cls, t, par);
    el('lf-title lf-big', 'Omens').style.color = '#ff9a8a'; el('lf-body lf-soft', 'Take a darker road under ' + this.astral.cons[i].name + '. Each omen makes the run harder and its mastery grow faster.').style.margin = `${UI.px(3)} 0`; el('lf-rule');
    const total = el('lf-title lf-gold', ''); const upd = () => { total.textContent = `Mastery x${omenMul([...this.omens]).toFixed(1)}`; };
    for (const O of OMENS) { const r = UI.el('div', 'lf-row' + (this.omens.has(O.id) ? ' lf-sel' : ''), null, P.inner); Object.assign(r.style, { flexDirection: 'column', alignItems: 'flex-start' }); const n = el('lf-title', O.name, r); n.style.color = '#ff9a8a'; el('lf-body', O.text, r); el('lf-body lf-goldt', `+${Math.round(O.mul * 100)}% mastery`, r);
      UI.hoverSound(r, 'ui_hover', 0.2); r.addEventListener('pointerdown', () => { if (this.omens.has(O.id)) { this.omens.delete(O.id); audio.play('chime_soft', { vol: 0.3, rate: 1.2, variance: 0 }); } else { this.omens.add(O.id); audio.play('debuff', { vol: 0.35 }); audio.play('thunder', { vol: 0.08 }); this.engine.flash(0.08, 0x8a2a3a, 0.4); } r.classList.toggle('lf-sel', this.omens.has(O.id)); upd(); }); }
    P.inner.appendChild(total); total.style.marginTop = UI.px(6); upd();
    const foot = UI.el('div', '', null, P.inner); Object.assign(foot.style, { position: 'absolute', left: 0, right: 0, bottom: 0, display: 'flex', justifyContent: 'space-between' });
    UI.el('div', '', null, foot); const go = UI.button('Begin', () => this.begin(), { parent: foot, w: 112, sound: 'magic_sparkle' }); go.classList.add('lf-ready');
  }
  begin() { if (this.chosen || !this.focus) return; const i = this.focus.i; this.closeDetail(); this.step = 1; this.focus.k = 1; const keepFocus = this.focus; this.choose(i); this.focusAtChoose = keepFocus; }
  camDir() { return this.look.clone().sub(this.camera.position).normalize(); }
  // the STUDIES: dive at the alembic, its liquor flares, steam rolls over the view
  toStudies(b) { if (this.mode !== 'hero') return; this.mode = 'leave'; this.leave = { t: 0, kind: 'studies', from: this.camera.position.clone(), look: this.look.clone(), at: this.iconWorld(b) }; this.shelf.press(b); this.hideMenu();
    audio.play('liquid_slosh', { vol: 0.6 }); audio.play('steam_hiss', { vol: 0.4, delay: 0.35 }); audio.play('transition_whoosh', { vol: 0.5, delay: 0.55 }); this.burst(this.leave.at, 30, ['#c8fff0', '#5af0d0', '#fff6d0'], 0.9); }
  // the STARS: tilt up into the night (trails), then the galaxy transition
  toStars(b) { if (this.mode !== 'hero') return; this.mode = 'leave'; this.leave = { t: 0, kind: 'stars' }; this.shelf.press(b); const at = this.iconWorld(b); this.hideMenu(); this.skyDir = 1; this.astral.showFigures = false;
    audio.play('magic_sparkle', { vol: 0.6 }); audio.play('whoosh_soft', { vol: 0.7, delay: 0.1 }); audio.play('magic_shimmer', { vol: 0.5, delay: 0.8 }); this.burst(at, 26, ['#c8b0ff', '#fff2c8', '#8aa8ff'], 0.8); this.prof.lookAt(-0.2, 0.9); }
  openPanel(kind, b) { if (this.mode !== 'hero') return; this.shelf.press(b); const P = kind === 'journal' ? this.codex : this.settingsP; if (kind === 'journal') { audio.play('page_turn', { vol: 0.5, delay: 0.2 }); } else { audio.play('clockwork', { vol: 0.6 }); } this.mode = 'panel'; this.panelKind = kind;
    P.onClose = () => { this.mode = 'hero'; this.panelKind = null; }; P.open(); this.hover = null; this.hoverKey = null; }
  async credits() {
    const lines = ['LERFOLESE. Code, models, cards & design: made for this game.', 'Fonts: Alagard, PixelSans, NanoPlus, RuneMono and others (OFL / free licences).', 'three.js (MIT). 3D assets: Poly Haven (CC0).'];
    try { const r = await fetch('assets/audio/credits.json'); if (r.ok) { const c = await r.json(); lines.push(`Audio: ${c.length} recordings, CC0 / CC BY. Full list in assets/audio/CREDITS.md`); lines.push(...c.filter((x) => /BY/.test(x.license)).slice(0, 4).map((x) => `"${x.title}" by ${x.author} (${x.license})`)); } } catch (e) { /* */ }
    const UI = this.UI; if (this.creditP) UI.remove(this.creditP); const P = (this.creditP = UI.panel({ w: 300, h: 26 + Math.min(8, lines.length) * 14, anchor: 'top', my: 8, seed: 61, pad: 9 })); P.el.style.pointerEvents = 'none'; UI.show(P, false); requestAnimationFrame(() => UI.show(P, true));
    lines.slice(0, 8).forEach((l, i) => { const e = UI.el('div', 'lf-body' + (i ? ' lf-soft' : ''), l, P.inner); e.style.whiteSpace = 'nowrap'; e.style.overflow = 'hidden'; e.style.textOverflow = 'ellipsis'; });
    clearTimeout(this._ct); this._ct = setTimeout(() => { UI.show(P, false); }, 8000);
  }
  // ---------------------------------------------------------------- the astral STAR CHART: a detailed 2D card for the hovered constellation
  showChart(i, chosen = false) {
    if (i === this.chartI && !chosen) return; this.chartI = i; const UI = this.UI; if (this.chart) { const old = this.chart; UI.show(old, false); setTimeout(() => UI.remove(old), 400); this.chart = null; } if (i < 0) return;
    const c = this.astral.cons[i]; const S = c.start || {}; const low = this.astral.screenOf(i, this.camera).y < -0.05; const P = (this.chart = UI.panel({ w: 344, h: 92, theme: 'night', anchor: low ? 'top' : 'bottom', my: 8, seed: 7 + i, pad: 9 })); /* the chart sits on the other side of the sky from its figure */ P.el.style.pointerEvents = 'none'; UI.show(P, false); requestAnimationFrame(() => UI.show(P, true));
    const row = UI.el('div', '', null, P.inner); Object.assign(row.style, { display: 'flex', gap: UI.px(8), height: '100%' });
    const pic = UI.el('div', '', null, row); Object.assign(pic.style, { flex: `0 0 ${UI.px(74)}`, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(120,140,255,.08)', border: 'var(--k-px) solid rgba(200,210,255,.25)' });
    const things = [...(S.items || []).map((id) => ['item', id]), ...(S.add || []).map((id) => ['card', id]), ...(S.cards ? [['move', S.cards]] : [])];
    const first = things[0]; if (first?.[0] === 'item') import('../models/items3d.js').then(({ itemIcon }) => { try { const ic = itemIcon(first[1], 48); const cv = document.createElement('canvas'); cv.width = ic.width; cv.height = ic.height; cv.getContext('2d').drawImage(ic, 0, 0); cv.className = 'lf-cv'; cv.dataset.w = 48; cv.dataset.h = 48; if (pic.isConnected) UI.add(cv, pic); } catch (e) { /* */ } });
    else if (first) { const ids = first[0] === 'card' ? [first[1]] : first[1]; Promise.all([import('../gfx/cardart.js'), import('../game/combos.js')]).then(([{ renderCardFace }, { computeMove }]) => { try { let face; if (first[0] === 'move') { const comps = ids.map((id) => ({ id, up: 0 })); const mv = computeMove(comps); face = renderCardFace({ type: 'move', up: 0, name: c.name, comps }, mv); } else face = renderCardFace({ id: ids[0], type: 'basic', up: 0 }); if (face && pic.isConnected) { const cv = document.createElement('canvas'); cv.width = face.width; cv.height = face.height; cv.getContext('2d').drawImage(face, 0, 0); cv.className = 'lf-cv lf-smooth'; cv.dataset.w = 48; cv.dataset.h = 67; UI.add(cv, pic); } else if (pic.isConnected) pic.appendChild(UI.fit(icon('flask', { accent: '#ffd040' }))); } catch (e) { /* */ } }); }
    const txt = UI.el('div', '', null, row); Object.assign(txt.style, { flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: UI.px(3) });
    const top = UI.el('div', '', null, txt); Object.assign(top.style, { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }); UI.el('div', 'lf-title', c.name, top);
    const pips = UI.el('div', '', null, top); Object.assign(pips.style, { display: 'flex', gap: UI.px(1), alignItems: 'center' }); for (let k = 1; k <= 3; k++) { const s = UI.fit(icon('star', { ramp: k <= c.diff ? undefined : ['#000', '#141a30', '#222a48', '#323c60', '#424e78', '#5a6890', '#7a88b0'] })); s.dataset.w = 9; s.dataset.h = 10; UI.fit(s); pips.appendChild(s); }
    UI.el('div', 'lf-body lf-soft', DIFF[c.diff] || '', pips).style.marginLeft = UI.px(3);
    const gives = things.map(([k, id]) => (k === 'item' ? ITEMS[id]?.name : k === 'card' ? BASICS[id]?.name + ' card' : 'A studied Move in your deck')).filter(Boolean);
    if (S.maxHp) gives.push(`${S.maxHp > 0 ? '+' : ''}${S.maxHp} max health`); if (S.gold) gives.push(`+${S.gold} gold`);
    const g = UI.el('div', 'lf-body lf-goldt', gives.join('  -  '), txt); void g;
    { const b = (S.blurb || c.blurb || '').replace(/^[^:]*:\s*/, ''); UI.el('div', 'lf-body', b.charAt(0).toUpperCase() + b.slice(1), txt); }
    if (chosen) P.el.style.filter = 'brightness(1.2)';
  }
  // ---------------------------------------------------------------- input
  rc() { const r = new THREE.Raycaster(); r.setFromCamera(this.input.ndc, this.camera); return r; }
  uiRc() { const r = new THREE.Raycaster(); r.setFromCamera(this.input.ndc, this.engine.ui.camera); return r; }
  busy() { return !!(this.mode !== 'hero' || this.back); }
  pick() {
    if (this.mode === 'astral') { if (this.chosen || this.skyT < 0.95 || (this.step || 1) > 1) return null; const i = this.astral.pick(this.input.ndc, this.camera); return i >= 0 ? { star: i } : null; }
    if (this.mode === 'quit') { const i = this.quit?.pick(this.uiRc()); return i != null ? { quit: i } : null; }
    if (this.busy()) return null; const ic = this.shelf.pick(this.uiRc()); if (ic) return { icon: ic };
    const r = this.rc(); const h = r.intersectObjects([...this.words.map((w) => w.hit), this.profHit, this.crownHit], true)[0]; if (!h) return null; const o = h.object;
    if (o.userData.word) return { word: o.userData.word }; if (o === this.profHit) return { isaac: true }; if (o === this.crownHit) return { crown: true }; return null;
  }
  onMove() { const p = this.pick(); const key = p ? (p.word ? 'w:' + p.word.label : p.crown ? 'crown' : p.icon ? 'c:' + p.icon.key : p.star != null ? 's:' + p.star : p.quit != null ? 'q:' + p.quit : 'isaac') : null;
    if (key === this.hoverKey) return; this.hoverKey = key; this.hover = p;
    if (this.mode === 'quit') { if (p) this.quit.hover(p.quit); this.engine.renderer.domElement.style.cursor = p ? 'pointer' : ''; return; }
    if (this.mode === 'astral' && (this.step || 1) === 1) { this.astral.hover = p ? p.star : -1; if (p) { this.showChart(p.star); audio.play('magic_sparkle', { vol: 0.3 }); } }
    if (p?.word) this.setNav(p.word); else if (p?.icon) { this.setNav(p.icon); this.shelf.hover(p.icon, true); } else if (this.icons.includes(this.navCur)) this.shelf.hover(this.navCur, false); // the sealed note is a tooltip: it goes when the pointer leaves
    if (p?.crown) { audio.play('gravity_hum', { vol: 0.35 }); audio.play('magic_shimmer', { vol: 0.25 }); } else if (p?.isaac) audio.play('ui_hover', { vol: 0.3 });
    this.engine.renderer.domElement.style.cursor = p ? 'pointer' : ''; }
  onClick(e) {
    if (this.mode === 'intro') { this.skipIntro(); return true; }
    if (this.mode === 'panel') { (this.panelKind === 'journal' ? this.codex : this.settingsP).close(); return true; }
    if (this.mode === 'quit') { const p = this.pick(); this.quit?.choose(e?.button === 2 ? 1 : p ? p.quit : 1); return true; }
    if (this.mode === 'astral') { if (e?.button === 2) { this.stepBack(); return true; } if ((this.step || 1) > 1) return true; const p = this.pick(); if (p) this.detail(p.star); return true; }
    if (this.busy()) return true; if (e?.button === 2) return true; const p = this.pick(); if (!p) return;
    if (p.word || p.icon) { this.activate(p.word || p.icon); return true; }
    if (p.crown) { audio.play('chime_soft', { vol: 0.5 }); audio.play('magic_sparkle', { vol: 0.5 }); this.crownK = 2.2; this.burst(this.tower.crown, 40, ['#ffe2a0', '#c8b0ff', '#8ad8ff'], 1.4); return true; }
    if (p.isaac) { audio.play('pop', { vol: 0.4 }); this.prof.act?.('cheer'); this.say(vpick(QUIPS)); this.credits(); return true; }
  }
  onDragStart(e) { this.dragX = e.x; this.dragY = e.y; }
  onDrag(e) { if (this.dragX == null) return; if (this.mode === 'astral') { if (e.y - this.dragY > 140 && Math.abs(e.x - this.dragX) < 160) { this.dragX = null; this.fromAstral(); } } }
  onDragEnd() { this.dragX = null; }
  onWheel(e) { if (this.mode === 'astral' && (e?.dy || 0) > 60) this.fromAstral(); }
  skipIntro() { if (this.intro) this.intro.t = Math.max(this.intro.t, this.intro.dur - 0.7); }
  onKey(e) { const k = e?.key || e?.code || e; const code = e?.code || k;
    if (this.mode === 'intro') { this.skipIntro(); return true; }
    if (this.mode === 'panel') { (this.panelKind === 'journal' ? this.codex : this.settingsP).key(e); return true; }
    if (this.mode === 'quit') { this.quit?.key(code); return true; }
    if (this.mode === 'astral') { const st = this.step || 1;
      if (code === 'Escape' || code === 'Backspace' || (st === 1 && (code === 'ArrowDown' || code === 'KeyS'))) { this.stepBack(); return true; }
      if ((code === 'Enter' || code === 'NumpadEnter' || code === 'Space') && st >= 2) { this.begin(); return true; }
      if (st === 1 && this.skyT > 0.95 && !this.chosen) { const n = this.astral.cons.length; const num = parseInt(k, 10);
        if (num >= 1 && num <= n) { this.detail(num - 1); return true; }
        const d = code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowUp' || code === 'KeyW' ? -1 : code === 'ArrowRight' || code === 'KeyD' ? 1 : 0;
        if (d) { const h = this.astral.hover >= 0 ? (this.astral.hover + d + n) % n : d > 0 ? 0 : n - 1; this.astral.hover = h; this.hoverKey = 's:' + h; this.showChart(h); audio.play('magic_sparkle', { vol: 0.3 }); return true; }
        if ((code === 'Enter' || code === 'NumpadEnter' || code === 'Space') && this.astral.hover >= 0) { this.detail(this.astral.hover); return true; } }
      if (st === 3 && (code === 'KeyO')) return true; return; }
    if (this.busy()) return;
    if (code === 'ArrowUp' || code === 'KeyW') { this.navMove(0, -1); return true; } if (code === 'ArrowDown' || code === 'KeyS') { this.navMove(0, 1); return true; }
    if (code === 'ArrowLeft' || code === 'KeyA') { this.navMove(-1, 0); return true; } if (code === 'ArrowRight' || code === 'KeyD') { this.navMove(1, 0); return true; }
    if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space' || k === ' ') { this.activate(this.navCur); return true; }
    if (code === 'Escape') { if (this.words.some((w) => w.act === 'quit')) this.askQuit(this.words.find((w) => w.act === 'quit')); return true; }
    if (code === 'KeyN') { this.toAstral(this.words.find((x) => x.act === 'new')); return true; }
    if (code === 'KeyJ') { const J = this.icons[2]; this.setNav(J, true); this.activate(J); return true; } }
  // ---------------------------------------------------------------- frame
  update(dt, t) {
    const T = this.tower, prof = this.prof, cam = this.camera; T.update(dt, t);
    if (this.lifeT < 60) { this.lifeT += dt; for (const L of this.lamps) { const u = Math.max(0, Math.min(1, (this.lifeT - L.at) / 1.6)); const fl = u > 0 && u < 1 ? 0.75 + 0.25 * Math.sin(this.lifeT * 40 + L.at) : 1; L.m.color.copy(L.c).multiplyScalar((0.12 + 0.23 * u * u) * fl); } /* (daylight) a few lamps lit, faint against the day */ } this.vista.update(dt, t); this.town.update(dt, t); prof.update(dt);
    const nd = this.input.ndc;
    // the sky: night falls and the astral cosmos reveals as we look up (and lifts again on the way back)
    if (this.skyDir) { this.skyT = Math.max(0, Math.min(1, this.skyT + this.skyDir * dt / (this.mode === 'skyback' ? 2.6 : 2.1))); if (this.skyT <= 0 && this.skyDir < 0) { if (this.mode === 'skyback') { audio.playMusic('menu', { fade: 2.0 }); audio.setAmbSet?.(['wind']); } this.skyDir = 0; this.mode = 'hero'; this.astral.showFigures = true; this.revealMenu(); } }
    const sk = ease5(this.skyT);
    { const px = this.skyT > 0.6 ? 0.6 : 0; if (px !== this._pix) { this._pix = px; this.engine.setPixel?.(px); } } /* the astral sky alone gets the engine's slight pixel look; the tower menu stays full resolution */ this.vista.sky.material.uniforms.uNight.value = sk; this.astral.fade = ease(Math.max(0, (this.skyT - 0.2) / 0.8));
    // star trails while the camera tilts up or down through the sky
    { const moving = this.skyDir !== 0 && this.skyT > 0.12 && this.skyT < 0.98; const want = moving ? Math.sin(Math.PI * Math.min(1, (this.skyT - 0.12) / 0.86)) * (this.mode === 'skyback' ? 0.7 : 1) : 0; this.astral.trail += (want - this.astral.trail) * Math.min(1, dt * 5); }
    // the figures draw themselves in, a soft rising chime for each
    if (this.mode === 'astral' && this.astral.fade > 0.6 && this.chimed) for (const c of this.astral.cons) if (!this.chimed.has(c.gi) && this.astral.revealT > c.rev) { this.chimed.add(c.gi); audio.play('chime_soft', { vol: 0.28, rate: 0.85 + c.gi * 0.09, variance: 0, minGap: 0 }); }
    // camera: establishing rise -> hero shot (breathing, parallax) | back from the studies | up into the stars | a chosen constellation's warp | leaving
    if (this.mode === 'intro') { this.intro.t += dt; const u = ease5(this.intro.t / this.intro.dur); const P = this.introPath();
      const curve = this._ic || (this._ic = new THREE.CatmullRomCurve3(P.map((q) => q[0]), false, 'centripetal')); const lcurve = this._il || (this._il = new THREE.CatmullRomCurve3(P.map((q) => q[1]), false, 'centripetal'));
      cam.position.copy(curve.getPoint(u)); this.look.copy(lcurve.getPoint(u)); cam.fov = 34 + (HERO.fov - 34) * u; cam.updateProjectionMatrix(); if (this.intro.t >= this.intro.dur) { this.mode = 'hero'; this.intro = null; this.revealMenu(); } }
    else if (this.mode === 'resume') { this.resumeT += dt; const u = ease(this.resumeT / 1.0); cam.position.lerp(HERO.pos.clone().add(V(0.6, 0.4, -1.2)), dt * 1.5 * u); this.look.lerp(this.words[0].group.position, dt * 0.8 * u); if (this.resumeT > 0.75 && !this.left) { this.left = true; audio.play('transition_whoosh'); this.game.continueRun(); } }
    else if (this.mode === 'leave' && this.leave.kind === 'studies') { const L = this.leave; L.t += dt; const u = ease5(L.t / 1.25); const tgt = L.at.clone().add(V(0, -0.12, 0)); cam.position.copy(L.from).lerp(tgt.clone().addScaledVector(L.from.clone().sub(tgt).normalize(), 1.6), u); this.look.copy(L.look).lerp(tgt, ease(L.t / 0.6)); cam.fov = HERO.fov - 10 * u; cam.updateProjectionMatrix();
      if (L.t > 0.3 && Math.random() < dt * 30) this.burst(L.at, 2, ['#e8fff8', '#c8fff0'], 1.2);
      if (L.t > 0.95 && !this.left) { this.left = true; this.game.toStudies(); } }
    else if (this.mode === 'astral' || this.mode === 'skyback' || (this.mode === 'leave' && this.leave.kind === 'stars') || (this.skyT > 0 && this.mode !== 'hero')) { const d0 = HERO.look.clone().sub(HERO.pos).normalize(); const d = d0.clone().lerp(ASTRAL.dir, sk).normalize();
      if (this.chosen) { const C = this.chosen; C.t += dt; const u1 = ease5(Math.max(0, (C.t - 0.25) / 1.6)); d.copy(C.from).lerp(C.dir, u1).normalize(); C.warp = Math.max(0, Math.min(1, (C.t - 0.9) / 0.8)); this.astral.warp(C.i, ease(C.warp)); cam.fov = (C.fov0 ??= cam.fov) + (14 - C.fov0) * ease5(Math.max(0, (C.t - 0.8) / 1.1)); cam.updateProjectionMatrix();
        if (C.t > 1.15 && !this.flashed) { this.flashed = true; this.engine.flash(0.25, 0xd8d0ff, 0.9); }
        if (C.t > 1.85 && !this.left) { this.left = true; const s = this.astral.screenOf(C.i, cam); this.showChart(-1); this.game.newRun({ start: C.id, omens: [...(this.omens || [])], wipe: { center: [s.x * 0.5 + 0.5, 0.5 - s.y * 0.5] } }); } }
      else { const F = this.focus; if (F) { F.k += ((this.step >= 2 ? 1 : 0) - F.k) * Math.min(1, dt * 2.2); if (F.k < 0.01 && this.step < 2) this.focus = null; else { const fk = F.k * F.k * (3 - 2 * F.k); d.lerp(this.astral.centerDir(F.i), fk * 0.62).addScaledVector(this.astral.e1, fk * 0.2).normalize(); } }
        const f = HERO.fov + (ASTRAL.fov - HERO.fov) * sk - (this.focus ? 16 * this.focus.k * this.focus.k * (3 - 2 * this.focus.k) : 0); if (Math.abs(cam.fov - f) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); } d.addScaledVector(this.astral.e1 || V(), nd.x * 0.012 * sk).addScaledVector(this.astral.e2 || V(), nd.y * 0.008 * sk).normalize(); }
      if (this.mode === 'leave' && this.leave.kind === 'stars') { this.leave.t += dt; if (this.skyT > 0.86 && !this.left) { this.left = true; this.game.toStars(); } }
      cam.position.lerp(HERO.pos.clone().add(V(0, 0.25 * sk, 0)), Math.min(1, dt * 3)); this.look.copy(cam.position).addScaledVector(d, 10); }
    else { let fov = HERO.fov, look = HERO.look.clone(), pos = HERO.pos.clone();
      if (this.back) { this.back.t += dt; const u = ease5(this.back.t / 1.8); pos = this.back.from.clone().lerp(HERO.pos, u); look = this.back.look.clone().lerp(HERO.look, u); if (u >= 1) this.back = null; }
      const drift = V(Math.sin(t * 0.13) * 0.08 + nd.x * 0.16, Math.sin(t * 0.09) * 0.05 + nd.y * 0.09, Math.sin(t * 0.07) * 0.06);
      cam.position.lerp(pos.add(drift), this.back ? 1 : Math.min(1, dt * 2.5)); this.look.lerp(look.add(V(nd.x * 0.5, nd.y * 0.3, 0)), this.back ? 1 : Math.min(1, dt * 2.5)); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); } }
    cam.lookAt(this.look);
    this.astral.pointer.copy(nd); this.astral.update(dt, t, cam, this.engine.renderer);
    // the words and the four instruments
    const hov = this.hover; const fc = this.mode === 'hero' && !this.back ? this.navCur : null; for (const w of this.words) { w.update(dt, t, fc === w, cam, this.vista.sunDir, nd); { const b = w.group.children[0]; b.position.x = -w.left * (b.scale.x - 1); } /* a focused word grows from its left edge: the column stays aligned */ if (w._delay > 0) { w._delay -= dt; if (w._delay <= 0) { w.vis.target = 1; w.press(); } } w.group.position.set(w.base.x + Math.sin(t * 0.21 + w.base.y) * 0.08, w.base.y + Math.sin(t * 0.37 + w.base.x) * 0.06, w.base.z); }
    { const want = this.hover?.crown ? 1 : 0; this.crownK = Math.max(want, this.crownK - dt * 1.5); this.tower.group.userData.crownBoost = Math.min(1.5, this.crownK); // the crown's arcane motes and runes of light
      if (Math.random() < dt * (3 + this.crownK * 14)) { const r = this.rnd; const a = r() * 6.28, R = 0.6 + r() * 1.6; const c = this.tower.crown; this.motes.spawn({ pos: [c.x + Math.cos(a) * R, c.y + (r() - 0.5) * 1.2, c.z + Math.sin(a) * R], vel: [-Math.sin(a) * 0.25, 0.12 + r() * 0.15, Math.cos(a) * 0.25], drag: 0.4, life: 1.6 + r() * 1.2, seq: r() < 0.5 ? 'twinkle' : 'glint', fps: 6, color: r() < 0.5 ? '#ffe2a0' : r() < 0.5 ? '#c8b0ff' : '#9ae0ff', bright: 1.5, fadeIn: 0.2 }); } }
    this.shelf.update(dt, t, fc && this.icons.includes(fc) ? fc : null, { ptr: this.ptr(4), studies: this.ready > 0, stars: this.fresh > 0, open: this.panelKind });
    // the golden apple points at the focus: left of a word, above an instrument
    if (fc && this.mode === 'hero' && !this.back) { if (this.words.includes(fc)) { const p = fc.group.children[0].localToWorld(V(fc.left - fc.h * 0.5, fc.h * 0.04, 0)).project(cam); const u = this.engine.ndcToUI(p, V()); this.mark.to(fc.vis.value > 0.5 ? [u.x, u.y] : null); } else this.mark.to([fc.base[0], fc.base[1] + 1.7 * this.shelf.k]); } else this.mark.to(null);
    this.mark.update(dt, t);
    // the astral select's Back plaque (top left, as on every menu page)
    { const want = this.mode === 'astral' && this.skyT > 0.9 && !this.chosen && this.skyDir >= 0; if (want && !this.astralBack) this.astralBack = this.UI.back(() => this.stepBack(), { night: true }); else if (!want && this.astralBack) { this.astralBack.hide(); this.astralBack = null; } }
    // Isaac: gazes over the land, glances at what you point at, looks up with you into the stars
    if (this.mode === 'astral' || this.skyT > 0.3) prof.lookAt(-0.3, 0.95); else { const tgt = hov?.word ? hov.word.group.position : null; if (tgt) { const p = tgt.clone().project(cam); prof.lookAt(p.x, p.y); } else if (hov?.icon) prof.lookAt(-0.8, -0.6); else prof.lookAt(-0.55 + nd.x * 0.3, 0.05 + nd.y * 0.2); }
    // ambient: bright motes drifting in the sunlight near the lens (stardust once we look up)
    this.acc += dt * 6; const r = this.rnd; while (this.acc > 1) { this.acc--; const z = -(1.2 + r() * 7); const p = cam.localToWorld(V((r() - 0.5) * -z * 1.6, (r() - 0.5) * -z * 0.9, z)); const night = this.skyT > 0.5;
      this.motes.spawn({ pos: p, vel: [0.25 + r() * 0.2, (r() - 0.5) * 0.05, 0.05], wobble: 0.3, drag: 0.3, life: 3 + r() * 3, sprite: r() < 0.7 ? 'm1' : 'dust', color: night ? (r() < 0.5 ? '#c8d0ff' : '#e8d8ff') : r() < 0.7 ? '#f4f8ff' : '#fffcf2', bright: 0.9 + r() * 0.5, twinkle: 2 + r() * 3, fadeIn: 0.3 }); }
    this.motes.px = Math.max(2, Math.round(this.engine.renderer.getDrawingBufferSize(this._bs || (this._bs = new THREE.Vector2())).y / 320)); this.motes.update(dt, t, this.engine.renderer);
    this.updateUI(dt);
  }
  dispose() { for (const L of this.lamps || []) L.m.color.copy(L.c); this.relSky?.(); this.relSky = null; this.engine.renderer.domElement.style.cursor = ''; try { fstop(); } catch (e) { /* */ } this.codex?.isOpen && this.codex.close(); this.settingsP?.isOpen && this.settingsP.close(); this.UI?.dispose(); this.shelf?.dispose(); this.mark?.dispose(); this.quit?.dispose(); this.quitOld?.dispose(); this._env?.dispose(); this.motes?.dispose(); for (const w of this.words || []) w.dispose(); this.astral?.dispose(); super.dispose(); }
}
