// The battle: a dusk diorama, Sir Isaac (on his feet) vs. monsters, a physical hand of cards, all juice. While you
// prepare, time crawls (battlecine.js Prepare); End Turn snaps it back and everything resolves in cinematic shots.
// The UI is physical and alive: an hourglass of Integrity with a Block shield, a coin jar, a bell to end the turn,
// and every word in crisp floating 3D letters (tooltips, intents, speech, numbers) instead of paper.
import * as THREE from 'three';
import { buildStage } from '../models/world.js';
import { realStage, firePit, cosmicStage } from '../models/realworld.js';
import { loadModel } from '../gfx/assets.js';
import { createProfessor } from '../models/professor.js';
import { wearArtifacts } from '../models/wearables.js';
import { createCreature } from '../models/creatures.js';
import { ensureThai, isThai } from '../models/beasts/thai.js'; // Act II (the Himmapan): glb creatures load before their battle
import { Particles } from '../gfx/particles.js';
import { Critters } from '../gfx/critters.js';
import { makeSun } from '../gfx/vfx.js';
import { stageLights, ContactShadows, GRADE_BATTLE, EXPOSURE } from '../gfx/lighting.js';
import { FX3D } from '../gfx/fx3d.js';
import { HandView, cardBackTex, liveStats } from '../ui3d/cards3d.js';
import { inspectCard } from '../ui3d/cardinspect.js'; // cards remake: click a card to hold it and see its power
import { warmCardPictures } from '../gfx/cardscene.js';
import { Pile } from '../ui3d/kit.js';
import { hud, BattleHUD, chapterTitle } from '../ui3d/hud.js';
import { FloatNumbers, FloatSpeech } from '../ui3d/floatlabel.js';
import { titleDrop, ScrapTip, TimeRift } from '../ui3d/worldkit.js'; // UI remake: cast-gold titles, parchment-scrap tips, the time rift
import { Flex } from '../gfx/ragdoll.js';
import { AppleHalo, FLIGHT_ACT, FLIGHT } from '../models/orbitapples.js'; // Isaac's floating apples: his orbiting weapons
import { Performer } from '../gfx/acting.js'; // the shared acting layer: approach / strike / recover, idle life, flinches
import { ShotCam, Prepare, dilemmaScene, dilemmaReply, chooseCards, Tutorial } from './battlecine.js';
import { uiRig } from '../ui3d/craft.js';
import { fieldView, projectileModel } from './fieldviews.js';
import { Battle } from '../game/battle.js';
import { describeAttack, describeSelf, FIELD_INFO } from '../game/combos.js';
import { tweens } from '../core/tween.js';
import { audio } from '../core/audio.js';
import { vpick, vrange, clamp, roman } from '../core/util.js';
import { RNG } from '../core/util.js';
import { POWERS, BASICS, KEYWORDS } from '../game/data/cards.js';
import { HeldLayer, heldFx, loreLines, mathLines } from './manifest.js';
import { cardRules } from '../gfx/cardart.js';
import { ITEMS } from '../game/data/items.js';
import { CHARMS } from '../game/data/charms.js';
import { foeNature } from '../game/data/synergy.js';
import { IntentLayer } from './intents.js';
import { battleIntro } from './cinematic.js';
import { boardMove, chessFx, pieceOfEncounter } from './chesscine.js'; // story agent: the Grandmaster's chess cinematics
import { HeatLayer, heatFx, heatPreviewLine } from '../ui3d/heat.js'; // APPLE HEAT gauge + glowing apples (rules agent)
import { CharmRail, RulePlaque } from '../ui3d/charms3d.js'; // the charm rail (Balatro's jokers as trinkets) and a chess boss's rule plaque
import { Reckoner, deckAttack, PileMarks, markDebuffed } from '../ui3d/reckoner.js'; // the scoring count-up, deck attacks, pile tabs, blotted cards
import { charmSlots } from '../game/run.js';

/** the Himmapan's placeholder look: a borrowed arena washed toward jade foliage and temple gold through its light, sky and
 *  distance (no material is touched, so the Wilds' stages that share them stay exactly as they are) */
function himmapanTint(S) {
  const L = S.lights; if (L) { L.hemi.color.lerp(new THREE.Color(0xc8f0d8), 0.35); L.hemi.groundColor.lerp(new THREE.Color(0x8a7a3a), 0.3); L.bounce.color.lerp(new THREE.Color(0xa8d890), 0.4); L.fill.color.lerp(new THREE.Color(0x9ad8c8), 0.3); }
  const sc = S.scene; if (sc.fog?.color) { sc.fog = sc.fog.clone(); sc.fog.color.lerp(new THREE.Color(0xb4dcc4), 0.4); }
  if (sc.background?.isColor) sc.background = sc.background.clone().lerp(new THREE.Color(0xbfe0d0), 0.3); else if (sc.background) sc.backgroundIntensity *= 0.95;
  const jade = new THREE.HemisphereLight(0xbff2d8, 0x6a5a20, 0.22); jade.name = 'himmapanWash'; sc.add(jade);
}
const THEME = { satyr: 'meadow', medusa: 'garden', kobalos: 'gully', minotaur: 'labyrinth', minotaur_king: 'labyrinth', hydra: 'marsh', hydra_elder: 'marsh', karkinos: 'marsh', siren: 'marsh', ladon: 'garden', empusa: 'gully', boar: 'gully', bronze_bull: 'labyrinth', automaton: 'labyrinth', magnet_golem: 'gully' };
const PLAYER_BARKS = {
  start: ['Ah. Violence. The least elegant of the sciences.', 'Hypothesis: you lose. Let us test it.', 'I have died before. Dreadfully overrated.', 'Stand still. I need you for an experiment.'],
  hit: ['Ow. Metaphorically.', 'Mind the coat!', 'Rude. And unscientific.', 'That was load-bearing!'], kill: ['Q.E.D.', 'Gravity: one. You: zero.', 'Equal and opposite, darling.', 'Noted. Filed. Defeated.'],
  low: ['I am running low on composure. And blood.', 'Structural integrity: theoretical.'], win: ['Write that down. No, I will. I always do.', 'Science! Mildly violent science!'],
};

export class BattleScene {
  constructor(game) { this.game = game; this.engine = game.engine; this.input = game.input; }

  async run(run, encounter) {
    this.runData = run; this.encounter = encounter; this.done = false; this.plain = !!encounter.tutorial; // PLAIN: the prologue's fight (kid Isaac has no magic yet): no time stop, no apple, no arcane UI
    let readyRes; this.ready = new Promise((r) => (readyRes = r));
    await this.buildWorld(encounter); this.buildUI(); readyRes();
    const rng = new RNG((run.seed ^ (run.stats.floors * 7919)) >>> 0);
    this.battle = new Battle({ run, enemies: encounter.enemies, rng, fx: this.fx(), kind: encounter.kind, deck: encounter.deck || null, ordered: !!encounter.ordered });
    if (encounter.tutorial) { this.tut = new Tutorial(this, encounter.tutorial); this.battle.tutorial = { did: (k) => { this.tut.did(k); encounter.tutorial.did?.(k, this); }, onTurn: async (B) => encounter.tutorial.onTurn?.(B, this), heat: !!encounter.tutorial.heat, safe: true }; } // story agent hook (a tutorial fight cannot be lost)
    for (const e of this.battle.enemies) this.addEnemyView(e);
    this.held = new HeldLayer(this); // PLACE -> MERGE -> End Turn RELEASES (prepared objects wait in the air)
    // the artifacts that bend the arithmetic hang as leather tags on the HUD (they twitch when they trigger)
    // (UI remake) the artifacts live in the backpack on the HUD; it hops with the curio's name when one triggers
    this.intents = this.plain ? null : new IntentLayer(this); this.thinkK = 0; // foes' thought bubbles; the camera's 'thinking' zoom
    { const names = [...new Set(this.battle.enemies.filter((e) => !e.def.isHead && !e.def.minion).map((e) => e.def.name))]; this.hudB.setObjective(`Defeat ${names.length > 1 ? names.slice(0, -1).join(', ') + ' & ' + names.at(-1) : names[0] || 'the foe'}`); }
    this.engine.setWorld(this.scene, this.camera); this.rift = this.plain ? null : new TimeRift(this); // THE TIME RIFT: the planning turn's time stop, made visible
    this.engine.setFx({ rays: this.stage?.sunPos ? { pos: this.stage.sunPos, strength: 0.22, thresh: 0.86, decay: 0.955, density: 0.85, tint: 0xf2f6ff } : null, exposure: EXPOSURE.battle, bloom: [0.22, 0.5, 0.9], tilt: false, ao: 1.15, grade: GRADE_BATTLE });
    this.handler = this.input.push(this.makeInput());
    this.heatUI = this.plain ? null : new HeatLayer(this); // APPLE HEAT (rules agent): the thermometer (click = vent) and the apples' glow
    this.engine.add(this);
    const kind = encounter.kind; audio.playMusic(kind === 'guardian' || encounter.boss ? 'boss' : kind === 'elite' ? 'elite' : vpick(['battle', 'battle2']));
    audio.setAmbSet(this.theme === 'marsh' ? ['wilderness', 'stream'] : ['wilderness']);
    for (const e of this.battle.enemies) { const j = this.game.journal; (j.enemies[e.id] ||= { seen: 0, killed: 0, learned: {} }).seen++; }
    this.game.saveJournal();
    await this.intro();
    this.buildCharmUI(); await this.battle.start(); this.tut?.start();
    return new Promise((res) => (this.resolve = res));
  }

  // the chronicle opens on the road: a crane over the stage, Sir Isaac walks in, the foes step out (cinematic.js).
  // The HUD and the battle wait for it; click / Space skips straight to the settled battle framing.
  async intro() {
    const held = [this.ui.root, this.hudB.root]; for (const g of held) g.visible = false;
    const reveal = () => held.forEach((g, i) => { if (g.visible) return; g.visible = true; g.position.y = i ? 3.2 : -3.6; tweens.to(g.position, { y: 0 }, 0.6, { ease: 'outBack' }); });
    let cine = null;
    if (this.encounter.tutorial) { await this.tutorialHook('intro'); reveal(); return; } // story agent: the prologue's tutorial stages its own opening
    const piece = pieceOfEncounter(this.encounter); if (piece && !this.encounter.noCine) { try { await boardMove(this, piece); } catch (e) { console.warn('chess cinematic skipped', e); this.engine.setWorld(this.scene, this.camera); } } // the god's hand moves his piece, then the arena reveal
    try { cine = this.cine = battleIntro(this, { onReveal: reveal }); await cine.done; } catch (e) { console.warn('battle intro skipped', e); cine?.abort(); }
    this.cine = null; reveal();
  }

  // ---------------------------------------------------------------- world
  async buildWorld(enc) {
    const lead = enc.enemies[0]; this.theme = enc.theme || (enc.kind === 'guardian' ? 'guardian' : THEME[lead] || 'meadow'); if (lead.startsWith('hydra')) this.theme = 'marsh'; if (lead.startsWith('minotaur')) this.theme = 'labyrinth';
    const thai = enc.enemies.some(isThai); if (thai) { this.theme = enc.theme || (enc.kind === 'guardian' ? 'chesstemple' : 'marsh'); await ensureThai([...enc.enemies, ...(enc.enemies.includes('yak_rook') ? ['gate_singha'] : [])]); } // the Himmapan: placeholder arena (tinted below) until its own stage lands
    { const pc = pieceOfEncounter(enc); if (pc && !enc.theme) this.theme = { pawn: 'chesscourt', knight: 'chesscourt', bishop: 'chesstemple', rook: 'chessrampart', trook: 'chesstemple', queen: 'chessmirror', king: 'cosmic' }[pc]; } // story agent: the Grandmaster's arenas
    const sc = (this.scene = new THREE.Scene());
    let stage = null;
    try { stage = this.theme === 'cosmic' ? await cosmicStage(7 + this.runData.stats.floors, this.engine.renderer) : await realStage(this.theme, 7 + this.runData.stats.floors, this.engine.renderer); sc.environment = stage.env; sc.environmentIntensity = 0.32; sc.background = stage.background; sc.backgroundIntensity = 0.62; }
    catch (e) { console.warn('realistic stage failed, using fallback', e); stage = buildStage(this.theme, 7 + this.runData.stats.floors); }
    sc.add(stage.group); this.stage = stage;
    this.critters = new Critters(70); this.critters.bounds = { x: [-15, 15], y: [1.5, 8], z: [-10, 1] }; sc.add(this.critters.mesh); this.fx3d = new FX3D(this);
    sc.updateMatrixWorld(true); for (const t of stage.trees) this.critters.perchesFrom(t, 4);
    if (this.theme !== 'cosmic') this.critters.spawnBirds(14, this.theme === 'garden' ? ['crow', 'dove', 'sparrow'] : this.theme === 'marsh' ? ['swallow', 'crow'] : ['sparrow', 'swallow', 'hoopoe', 'dove']); if (this.theme !== 'cosmic') this.critters.spawnButterflies(this.theme === 'labyrinth' ? 2 : 6, new THREE.Vector3(0, 0.5, -2), 14);
    sc.fog = stage.fog || new THREE.Fog(this.theme === 'marsh' ? 0xbcd8e2 : 0xc6d6ee, 30, 160); /* light, slightly blue daylight haze, only at distance */ stage.animals?.(this.critters);
    // clear-daylight rig: neutral-white sun with a shadow frustum fitted round the arena, sky / ground hemisphere, green-neutral ground bounce, cool sky fill
    this.lights = stageLights(sc, { theme: this.theme, sunDir: stage.sunDir || new THREE.Vector3(-0.5, 0.6, 0.4), mapSize: this.engine.quality === 'low' ? 1024 : this.engine.quality === 'medium' ? 2048 : 4096 }); this.contact = new ContactShadows(sc, { hAt: stage.hAt }); if (thai) himmapanTint(this);
    // 2D pixel-art sun billboard far behind the stage, along the sky dome's setting-sun direction
    // practicals, R.O.O.M.-style: braziers (their own fire glow, faint by day), clean sky-white rims, Sir Isaac's spirit glow
    const rim = new THREE.DirectionalLight(0xf4f8ff, 0.5); rim.position.set(6, 5, -9); const arc = new THREE.DirectionalLight(0x9ab8ff, 0.4); /* rim lights: separate the silhouettes from the sky */ arc.position.set(-7, 6, -10); sc.add(rim, arc);
    this.fires = [];
    for (const [x, z, s] of [[-6.4, -2.4, 1.6], [7.0, -3.2, 1.7]]) {
      const l = new THREE.PointLight(0xff8a3a, 8, 9, 1.8); l.position.set(x, 1.5, z + 0.4); sc.add(l); this.fires.push({ l, x, z, s, ph: Math.random() * 9 });
      { const o = firePit({ seed: Math.round(x * 3 + z) }); o.position.set(x, 0, z); o.scale.multiplyScalar(s); sc.add(o); }
    }
    this.spirit = new THREE.PointLight(0xa58cff, 1.6, 5, 2); this.spirit.position.set(-3.5, 2.6, 1.8); sc.add(this.spirit);
    this.camera = new THREE.PerspectiveCamera(32, this.engine.aspect, 0.1, 400); this.camBase = new THREE.Vector3(-0.1, 3.0, 11.4); this.camLook = new THREE.Vector3(0.3, 1.7, 0);
    this.camera.position.copy(this.camBase); this.camera.lookAt(this.camLook); this.camOff = new THREE.Vector3(); this.camPunch = 0; this.baseFov = 32;
    this.shotCam = new ShotCam(this); this.prepT = new Prepare(this); this.wt = 0; // cinematic shots; slow-motion prepare
    // professor
    this.prof = enc.tutorial?.hero?.(this) || createProfessor(); this.prof.root.position.set(-3.5, stage.hAt ? stage.hAt(-3.5, 0.9) : 0, 0.9); this.prof.root.rotation.y = this.profRy = 0.55; this.profHome = this.prof.root.position.clone(); sc.add(this.prof.root); // on his feet
    this.wear = wearArtifacts(this.prof, this.runData?.items); this.halo = this.plain ? null : new AppleHalo(this); if (!this.plain) this.prof.setIdleMode('ready'); // he wears / uses every curio he owns (models/wearables.js)
    this.profHit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 1.2), new THREE.MeshBasicMaterial({ visible: false })); this.profHit.position.set(-3.5, 1.3, 0.9); this.profHit.userData.target = { type: 'self' }; sc.add(this.profHit);
    // field target (the ground between the fighters)
    this.fieldHit = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 3.2), new THREE.MeshBasicMaterial({ visible: false })); this.fieldHit.position.set(-1.0, 0.1, 1.3); this.fieldHit.userData.target = { type: 'field' }; sc.add(this.fieldHit);
    this.fieldMarker = new THREE.Mesh(new THREE.RingGeometry(1.6, 1.8, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8fe3ff).multiplyScalar(2), transparent: true, opacity: 0, depthWrite: false })); this.fieldMarker.rotation.x = -Math.PI / 2; this.fieldMarker.position.set(-1.0, 0.06, 1.3); sc.add(this.fieldMarker);
    this.parts = new Particles(2500); sc.add(this.parts.points); this.glowParts = new Particles(1500, { additive: true }); sc.add(this.glowParts.points);
    this.enemyViews = new Map(); this.fieldViews = new Map(); this.projectiles = [];
    this.ambientT = 0;
  }
  enemySlotPos(e) {
    const B = this.battle; const main = B.enemies.filter((x) => !x.def.isHead && !x.def.minion);
    if (e.def.minion) { const ms = B.enemies.filter((x) => x.def.minion); const i = Math.max(0, ms.indexOf(e)); return new THREE.Vector3(1.3 + (i % 3) * 1.15, 0, 1.15 - (i % 2) * 0.55 - Math.floor(i / 3) * 0.5); } // the brood crawls in front of its queen
    if (e.def.brood) return new THREE.Vector3(4.7, 0, -1.5);
    if (e.def.flying && main.length === 1) return new THREE.Vector3(3.1, 2.0, -0.3);
    if (e.def.isHead) { const body = B.enemies.find((x) => x.uid === e.parent); const bp = body ? this.enemyViews.get(body.uid)?.api.root.position : new THREE.Vector3(5, 0, -1); const heads = B.enemies.filter((x) => x.def.isHead && x.parent === e.parent); const i = heads.indexOf(e); const n = Math.max(3, heads.length); const a = (i / (n - 1) - 0.5) * 2; return new THREE.Vector3((bp?.x ?? 5) - 1.6 + a * 2.0, 2.0 + Math.cos(a * 1.4) * 0.6 + (i % 2) * 0.4, (bp?.z ?? -1) + 1.6 - Math.abs(a) * 0.3); }
    const i = main.indexOf(e); const n = main.length; const xs = n === 1 ? [2.9] : n === 2 ? [2.0, 4.6] : [1.5, 3.6, 5.7];
    if (e.def.heads) return new THREE.Vector3(4.4, 0, -1.6);
    return new THREE.Vector3(xs[i] ?? 3 + i * 2, 0, (i % 2) * -0.6);
  }
  addEnemyView(e) {
    const api = createCreature(e.id, e.uid.length); const s = (e.def.scale || 1) * (e.id === 'kobalos' ? 1.15 : 1);
    api.root.scale.setScalar(s); const p = this.enemySlotPos(e); api.root.position.copy(p); api.root.rotation.y = -0.55; this.scene.add(api.root);
    const h = api.height * s; const hit = new THREE.Mesh(new THREE.BoxGeometry(e.def.isHead ? 1.2 : 1.6 * s, e.def.isHead ? 1.2 : h, 1.4), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.copy(p).add(new THREE.Vector3(0, e.def.isHead ? 0 : h / 2, 0)); hit.userData.target = { type: 'enemy', uid: e.uid }; this.scene.add(hit);
    if (e.def.isHead) { const body = this.enemyViews.get(e.parent); if (body) { api.anchorPos = new THREE.Vector3(); api.anchorIdx = this.battle.enemies.filter((x) => x.parent === e.parent).indexOf(e); this.scene.add(api.neckGroup); } }
    const v = { e, api, hit, hud: this.hudB.plate(e.def.name), h, flash: 0, spawnT: 0, flex: e.def.isHead ? null : new Flex(api, { ground: e.def.flying ? 0 : p.y }) }; v.perf = new Performer(v, this); this.enemyViews.set(e.uid, v); this.refreshEnemy(e); // procedural reactions + ragdoll
    if (this.battle.phase !== 'start') { api.root.scale.setScalar(0.01); tweens.to(api.root.scale, { x: s, y: s, z: s }, 0.6, { ease: 'outBack' }); }
    return v;
  }
  refreshEnemy(e) {
    const v = this.enemyViews.get(e.uid); if (!v) return; v.hud.setHP(e.hp, e.maxHp, e.block, e.st); const it = e.intent; v.hud.setIntent(this.plain && e.alive && it ? it : null, it && (it.kind === 'attack' || it.dmg) ? this.battle.attackValue(e, it.dmg) : null, it?.hits || 1); this.intents?.refresh(e); // plain: the wooden plate's parchment flag says what he will do
    const ud = v.api.root.userData; ud.flipped = !!e.st.stun; ud.polarity = e.turn % 2; ud.pressure = e.st.pressure || 0; // readable states on the models (a flipped crab, the golem's polarity, the siren's song)
    const f = this.fc?.foes?.[e.uid]; v.hud.setForecast?.(this.battle.phase === 'player' && f && e.alive ? f.hp : null);
  }
  // THE HYPOTHESIS: whenever the set-up changes, the battle runs the coming turn in a sandbox (exact, deterministic);
  // the echoes, the plates and the golden apple's readout all show that one prediction
  stateKey() { const B = this.battle, P = B.player; return `${(this.runData.charms || []).map((c) => c.uid).join(',')}|${B.turn}|${B.phase}|${B.heat}|${P.hp}|${P.block}|${JSON.stringify(P.st)}|${B.held.map((o) => o.uid + ':' + o.comps.length + ':' + o.target).join(',')}|${B.enemies.map((e) => e.hp + '/' + e.block + '/' + JSON.stringify(e.st) + (e.alive ? '' : 'x')).join(',')}|${B.field.map((f) => f.type + f.turns).join(',')}|${B.hand.length}|${Object.keys(B.powers).join()}`; }
  async updateForecast(force = false) {
    const B = this.battle; if (!B || this.plain) return; const key = this.stateKey(); if (!force && key === this._fcKey) return; this._fcKey = key; const tok = (this._fcTok = (this._fcTok || 0) + 1);
    const fc = B.phase === 'player' && !B.over ? await B.forecast() : null; if (tok !== this._fcTok) return;
    this.fc = fc; for (const e of B.enemies) this.refreshEnemy(e); this.hudB.setForecast?.(fc, B);
  }

  // ---------------------------------------------------------------- UI
  buildUI() {
    const ui = (this.ui = { scene: this.engine.ui.scene, W: this.engine.uiW, H: this.engine.uiH });
    ui.root = new THREE.Group(); ui.scene.add(ui.root);
    ui.pointerPlane = (z = 4) => { const ndc = this.input.ndc; const cam = this.engine.ui.camera; const v = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(cam).sub(cam.position).normalize(); const t = (z - cam.position.z) / v.z; return cam.position.clone().addScaledVector(v, t); };
    // shared UI light rig: key light + ambient + rim, and a shadow catcher behind the physical objects
    uiRig(this.engine);
    this.hand = new HandView(ui); warmCardPictures();
    this.drawPile = new Pile('DRAW', cardBackTex()); this.discardPile = new Pile('USED', cardBackTex()); ui.root.add(this.drawPile.group, this.discardPile.group);
    hud.attach(this.engine, this.input); hud.clear();
    const enc = this.encounter; this.hudB = new BattleHUD({ floor: (this.runData.stats.floors || 0) + 1, kind: enc.kind, onEnd: () => this.endTurn(), plain: !!enc.tutorial });
    this.tooltip = new ScrapTip({ maxW: 12 }); this.preview = new ScrapTip({ maxW: 12 });
    this.barks = []; this.numbers = new FloatNumbers(ui.scene);
    this.layoutUI(); this.onResize = () => this.layoutUI();
  }
  layoutUI() {
    const W = (this.ui.W = this.engine.uiW), H = (this.ui.H = this.engine.uiH);
    const k = this.hudB?.k ?? 1; this.drawPile.group.position.set(-W + 1.95 * k, -H + 2.7 * k, 0.5); this.discardPile.group.position.set(W - 7.6 * k, -H + 2.7 * k, 0.5); this.drawPile.k = k; this.discardPile.k = k;
    this.hand?.layout();
  }

  // ---------------------------------------------------------------- loop
  update(dt, t) {
    if (!this.battle) return;
    const B = this.battle; const rdt = dt;
    // PREPARE in slow motion: while you plan, the world (foes, field, fires, particles, critters, grass) crawls
    const prep = B.phase === 'player' && !this.busy && !this.done && !this.cine && !this.dilemmaOn && !this.choosing;
    const ws = this.prepT.update(rdt, prep && !this.plain); // (plain: the world never freezes or greys) dt = rdt * ws; this.wt += dt; t = this.wt;
    this.prof.update(rdt); this.wear?.update(rdt); this.halo?.update(rdt, B.heatOn?.() ? B.heat : 0);
    for (const [, v] of this.enemyViews) {
      v.api.update(dt); v.perf?.update(dt); v.flex?.update(dt);
      if (v.api.anchorPos) { const body = this.enemyViews.get(v.e.parent); if (body?.api.anchor) body.api.anchor(v.api.anchorIdx ?? 0, v.api.anchorPos); if (!body?.e.alive) v.api.anchorPos = null; }
      const top = new THREE.Vector3().copy(v.api.root.position); top.y += v.e.def.isHead ? 1.0 : v.h + 0.45; const bot = v.api.root.position.clone(); bot.y += v.e.def.isHead ? -0.9 : -0.1;
      const pt = this.engine.worldToUI(top), pb = this.engine.worldToUI(bot);
      v.hud.update(dt, pb.x, Math.max(pb.y - 0.5, -this.ui.H + 7.4), pt.y + 0.6); v.hud.setVisible(v.e.alive && !this.dilemmaOn && !v.perf?.active); // (hidden while it performs a blow: the side-on shot needs the body clear)
    }
    for (const [, fv] of this.fieldViews) fv.update(dt, t);
    for (const f of this.fires) {
      f.l.intensity = 12 + Math.sin(t * 9 + f.ph) * 2 + Math.sin(t * 23 + f.ph * 2) * 1.2 + (Math.random() - 0.5) * 1.5; // a fire's glow, faint against daylight
      if (Math.random() < dt * 22) this.glowParts.spawn({ pos: [f.x + vrange(-0.35, 0.35), 0.55, f.z + vrange(-0.3, 0.3)], vel: [vrange(-0.2, 0.2), vrange(1.4, 2.6), 0], life: vrange(0.5, 0.9), size: vrange(34, 52), size1: 6, color: vpick(['#ff9a3a', '#ffc45a', '#ff6a2a']), sprite: 'ember', grav: -1 });
      if (Math.random() < dt * 3) this.glowParts.spawn({ pos: [f.x, 1.2, f.z], vel: [vrange(-0.4, 0.4), vrange(1.5, 3), 0], life: vrange(1.2, 2.2), size: vrange(10, 16), color: '#ffd08a', sprite: 'dot', wobble: 0.8 });
    }
    this.spirit.intensity = this.plain ? 0 : 5 + Math.sin(t * 2.1) * 1.2;
    this.parts.update(dt, t); this.glowParts.update(dt, t); this.critters.update(dt, t); this.fx3d?.update(rdt);
    // ambient pixel particles: pollen + fireflies + leaves
    this.ambientT -= dt;
    // (visuals: less floating junk, a calm frame round the fighters) a few fireflies and falling leaves, kept off the centre
    if (this.ambientT <= 0) { this.ambientT = 0.32; let x = vrange(-13, 13); if (Math.abs(x) < 5) x += Math.sign(x || 1) * 5; const z = vrange(-7, 3);
      if (Math.random() < 0.45) this.glowParts.spawn({ pos: [x, vrange(0.3, 4), z], vel: [vrange(-0.2, 0.2), vrange(0.05, 0.3), 0], life: vrange(3, 6), size: vrange(10, 16), color: this.theme === 'marsh' ? '#c8ff90' : '#ffe08a', sprite: 'firefly', wobble: 0.6 });
      else this.parts.spawn({ pos: [x, 7, z], vel: [vrange(0.3, 0.9), -0.6, 0], life: 8, size: vrange(20, 30), color: vpick(['#9cb84a', '#cfe07a', '#e0a83a']), sprite: 'leaf', wobble: 1.2, spin: vrange(-2, 2), floor: 0.05 }); }
    // camera drift + punch
    this.camPunch = Math.max(0, this.camPunch - rdt * 2.5); dt = rdt;
    const cx = this.camBase.x + Math.sin(t * 0.21) * 0.25 + this.input.view.x * 0.25, cy = this.camBase.y + Math.sin(t * 0.17) * 0.12 + this.input.view.y * 0.12;
    this.camera.position.set(cx, cy, this.camBase.z - this.camPunch * 1.6); this.camera.lookAt(this.camLook);
    this.thinkCam(dt, t); this.shotCam.apply(rdt, this.camera, this.baseFov);
    // UI
    this.hand.update(dt, t);
    const P = B.player; this.hudB.setVitals(P.hp, P.maxHp, P.block, this.runData.gold);
    this._fcT = (this._fcT || 0) - rdt; if (this._fcT <= 0) { this._fcT = 0.15; if (B.phase === 'player' && !this.busy) this.updateForecast(); else if (this.fc && B.phase !== 'player') { this.fc = null; this._fcKey = ''; this.hudB.setForecast?.(null, B); for (const e of B.enemies) this.enemyViews.get(e.uid)?.hud.setForecast?.(null); } }
    this.hudB.setEnd(B.phase === 'player' && !this.busy && !this.done, this.plain ? (B.phase === 'player' ? 'Throw!' : 'Wait...') : B.phase === 'player' || this.done ? 'End Turn' : 'Foes act');
    this.drawPile.set(B.draw.length); this.discardPile.set(B.discard.length); this.drawPile.update(dt); this.discardPile.update(dt); this.marks?.update(dt, B);
    this._chT = (this._chT || 0) - rdt; if (this._chT <= 0) { this._chT = 0.2; markDebuffed(this.hand, B.phase === 'player' ? B.debuffedKind() : []); this.rail?.refresh(); this.rail?.hide(!!(this.dilemmaOn || this.choosing || this.cine)); if (this.plaque) { this.plaque.setNote(this.ruleNote()); this.plaque.root.visible = !this.dilemmaOn && !this.choosing; } }
    this.tooltip.update(dt); this.preview.update(dt); this.numbers.update(dt);
    for (const b of this.barks) { const p = this.engine.worldToUI(b.anchor()); b.note.at(p.x + b.ox, p.y + b.oy); b.note.update(dt); }
    this.barks = this.barks.filter((b) => { if (b.note.dead) { b.note.dispose(); return false; } return true; });
    this.fieldMarker.material.opacity = this.hand.drag && this.dropTarget?.type === 'field' ? 0.85 : 0;
    this.prof.lookAt(this.input.view.x * 0.6, this.input.view.y * 0.4);
  }

  // preparing your turn: the camera eases in on Newton (thinking pose, calm vignette); End Turn pulls back wide to watch
  thinkCam(dt, t) {
    const B = this.battle; const prep = B.phase === 'player' && !this.busy && !this.done && !this.cine && !this.dilemmaOn;
    this.thinkK += ((prep ? 1 : 0) - this.thinkK) * Math.min(1, dt * (prep ? 1.6 : 3.2)); const k = this.thinkK * this.thinkK * (3 - 2 * this.thinkK);
    if (k > 0.001) {
      let maxX = -1; for (const [, v] of this.enemyViews) if (v.e.alive && !v.e.def.isHead) maxX = Math.max(maxX, v.api.root.position.x + (v.h > 2.6 ? 1.2 : 0.6));
      const lookX = -0.1, half = Math.max(maxX + 1.0 - lookX, lookX + 4.6) / 0.52; const near = Math.min(this.camBase.z, Math.max(7.6, half));
      const tp = new THREE.Vector3(lookX - 0.4, 2.55, near), tl = new THREE.Vector3(lookX, 1.65, 0.2);
      this.camera.position.lerp(tp.add(new THREE.Vector3(Math.sin(t * 0.21) * 0.12, Math.sin(t * 0.17) * 0.06, 0)), k * 0.9); this.camera.lookAt(this.camLook.clone().lerp(tl, k * 0.9));
    }
    const g = this.engine.grade?.uniforms; void g; // (remake) no planning vignette: the world stays bright and daylit
    if (prep) { this.thinkT = (this.thinkT ?? 0.6) - dt; if (this.thinkT <= 0 && !this.hand.drag) { this.thinkT = 3.2; if (this.halo) this.halo.pulse(0.35); else this.prof.act('think'); } } else this.thinkT = 0.4; // (with his apples he holds the battle stance and stirs them; the kid ponders)
  }
  // where a dropped card really goes: Matter is PLACED (on the field, or aimed at the foe it was dropped on); Laws
  // MERGE into the object they land on (or the newest one); on Newton it is used on him. One objective: build, merge.
  resolveDrop(slotV, tgt) {
    const B = this.battle, s = slotV.slot; if (!tgt) return null; const power = s.cards.some((c) => c.type === 'power');
    const placeable = !B.manifestBlock(s); const newest = B.held.at(-1);
    if (tgt.type === 'enemy') { if (placeable) return { type: 'air', aim: tgt.uid }; if (newest && !power) return { type: 'held', uid: newest.uid, aim: tgt.uid }; return { type: 'none', text: power ? 'A Law of nature: drop it on Newton' : 'Place Matter first, then merge this into it' }; }
    if (tgt.type === 'air' || tgt.type === 'field') { if (placeable) return { type: 'air' }; if (newest && !power) return { type: 'held', uid: newest.uid }; return { type: 'none', text: power ? 'A Law of nature: drop it on Newton' : B.manifestBlock(s) === 'Only Matter or Energy can be manifested' ? 'Place Matter first, then merge this into it' : B.manifestBlock(s) }; }
    return tgt;
  }

  // ---------------------------------------------------------------- input
  rayUI(objs) { const r = new THREE.Raycaster(); r.setFromCamera(this.input.ndc, this.engine.ui.camera); return r.intersectObjects(objs, true); }
  rayWorld() {
    const r = new THREE.Raycaster(); r.setFromCamera(this.input.ndc, this.camera);
    const held = this.held?.pick(); if (held) return held;
    const objs = [this.profHit, this.fieldHit, ...(this.held?.hits() || [])]; for (const [, v] of this.enemyViews) if (v.e.alive) objs.push(v.hit); for (const [, fv] of this.fieldViews) if (fv.hit) objs.push(fv.hit);
    const h = r.intersectObjects(objs, false); return h.length ? h[0].object.userData.target : null;
  }
  cardMeshes() { const out = []; for (const s of this.hand.slots) if (!this.hand.drag || s !== this.hand.drag.slot) for (const v of s.views) out.push(v.mesh); return out; }
  makeInput() {
    const S = this;
    return {
      move() {
        if (S.done || S.hand.drag) return;
        const hits = S.rayUI(S.cardMeshes()); const s = S.hand.pick(hits);
        if (s !== S.hand.hover) { S.hand.hover = s; S.hand.layout(); if (s) { S.hand.hoverSfx(s); S.showCardTip(s); } else S.tooltip.hide(); }
        if (!s) { const h = S.held?.pick(); if (h || S._heldTip) S.showHeldTip(h); if (!h) S.showFoeTip(S.rayWorld()); }
        S.engine.canvas.classList.toggle('show-cursor', true);
      },
      dragstart() {
        if (S.done || S.battle.phase !== 'player' || S.busy) return;
        const s = S.hand.pick(S.rayUI(S.cardMeshes())); if (!s) { if (S.held?.beginAim()) { S.tooltip.hide(); return true; } return; }
        S.hand.drag = { slot: s }; S.hand.hover = null; S.tooltip.hide(); S.hand.layout(); audio.play('card_pick');
        return true;
      },
      drag() { if (S.hand.drag) S.updateDrop(); else if (S.held?.aiming) { const w = S.rayWorld(); S.held.aimMove(w?.type === 'enemy' ? w.uid : null); } },
      shake() { const d = S.hand.drag; if (!d || d.slot.slot.cards.length < 2) return; const uid = d.slot.uid; S.hand.drag = null; S.dropTarget = null; S.preview.hide(); S.battle.split(uid); audio.play('paper_rustle'); audio.play('card_fan'); S.syncHand(); S.bark('player', vpick(['Fine. Back to basics.', 'Decombobulated.', 'Unmixing. Very scientific.'])); },
      async dragend(e) {
        if (S.held?.aiming) { const w = S.rayWorld(); S.held.endAim(w?.type === 'enemy' ? w.uid : null); return; }
        const d = S.hand.drag; if (!d) return; S.hand.drag = null; S.preview.hide(); S.held?.ghost(null); let tgt = S.dropTarget; S.dropTarget = null; S.hand.dropTarget = null;
        if (!tgt && e.flick && e.vy < -300) tgt = S.flickTarget(e);
        tgt = S.resolveDrop(d.slot, tgt);
        if (tgt?.type === 'none') { audio.play('ui_error'); S.bark('player', tgt.text, 2); S.syncHand(); return; }
        if (tgt?.type === 'air') { const pos = tgt.aim ? S.held.freeSpot() : S.held.airPoint(); tgt = { type: 'air', pos: { x: pos.x, y: pos.y, z: pos.z }, aim: tgt.aim }; } // aimed only when dropped on a foe; else the smartest target
        if (tgt?.type === 'combine') { const ok = S.battle.combine(d.slot.uid, tgt.slot.uid); if (ok) { audio.play('card_snap'); S.snapFX(tgt.slot); } else { audio.play('ui_error'); S.bark('player', 'Laws do not mix with matter. Or each other. Rules.'); } S.syncHand(); return; }
        if (tgt && tgt.type !== 'combine') { await S.playSlot(d.slot, tgt); return; }
        // reorder within hand
        const p = S.ui.pointerPlane(4); const idx = S.hand.slots.filter((s) => s !== d.slot && s.base.x < p.x).length; S.battle.reorder(d.slot.uid, idx); audio.play('card_place'); S.syncHand();
      },
      dragcancel() { S.held?.ghost(null); if (S.held?.aiming) S.held.endAim(null); if (S.hand.drag) { S.hand.drag = null; S.syncHand(); } },
      click(e) {
        if (S.done) return;
        if (S.held?.insp) { S.held.closeInspect(); return true; }
        const h = S.held?.pick(); if (h && !S.busy) { S._heldTip = null; S.held.inspect(h.uid); return true; }
        const s = S.hand.pick(S.rayUI(S.cardMeshes())); if (s && s.slot.cards.length > 1 && e.long) { S.battle.split(s.uid); S.syncHand(); return true; }
        if (s && !e.long) { S.inspectSlot(s); return true; } // click a card: hold it up and see its power (cards remake)
      },
      longpress() { // touch: hold a merged card to split it (the desktop long click); hold anything else to read its tooltip (shown on touch-down)
        if (S.done) return; const s = S.hand.pick(S.rayUI(S.cardMeshes())); if (s && s.slot.cards.length > 1 && S.battle.phase === 'player' && !S.busy) { S.battle.split(s.uid); S.syncHand(); audio.play('paper_rustle'); return true; }
        if (s) { if (S.hand.hover !== s) { S.hand.hover = s; S.hand.layout(); } S.showCardTip(s); return true; } // touch: hold a card to peek (it rises, its keyword scraps drop in); a TAP holds it up (inspect)
        const h = S.held?.pick(); if (h) { S._heldTip = null; S.showHeldTip(h); return true; } },
      key(e) { if (S.done) return; if (e.code === 'Space' || e.code === 'Enter') S.endTurn(); const m = /^Digit([1-6])$/.exec(e.code); if (m) S.useCharm(+m[1] - 1); }, // 1-6: use the ACTIVE charm in that slot
    };
  }
  flickTarget(e) {
    let best = null, bd = 1e9; const dir = new THREE.Vector2(e.vx, -e.vy).normalize();
    for (const [, v] of this.enemyViews) { if (!v.e.alive) continue; const p = this.engine.worldToUI(v.api.root.position.clone().add(new THREE.Vector3(0, v.h / 2, 0))); const from = this.ui.pointerPlane(0); const to = new THREE.Vector2(p.x - from.x, p.y - from.y); const ang = Math.acos(clamp(to.clone().normalize().dot(dir), -1, 1)); if (ang < 0.6 && ang < bd) { bd = ang; best = v; } }
    return best ? { type: 'enemy', uid: best.e.uid } : null;
  }
  updateDrop() {
    const d = this.hand.drag; let tgt = null;
    const other = this.hand.pick(this.rayUI(this.cardMeshes()));
    if (other && other !== d.slot) tgt = null; // (cards merge on the placed object now, not in the hand)
    else if (this.rayUI([this.discardPile.group]).length) tgt = { type: 'bin' }; // the FREE DISCARD: drop a card on the used pile
    else { const w = this.rayWorld(); if (w) tgt = w; }
    const changed = JSON.stringify(tgt && { ...tgt, slot: tgt.slot?.uid }) !== JSON.stringify(this.dropTarget && { ...this.dropTarget, slot: this.dropTarget.slot?.uid });
    this.dropTarget = tgt; this.hand.dropTarget = tgt?.type === 'combine' ? tgt : null;
    const real = this.resolveDrop(d.slot, tgt); this.held?.ghost(real?.type === 'air' && !real.aim ? d.slot : null);
    for (const [, v] of this.enemyViews) v.api.root.userData.hl = tgt?.uid === v.e.uid || this.held?.isTargeted(v.e.uid);
    if (changed) { this.hand.layout(); if (tgt) audio.play('ui_hover', { vol: 0.35 }); }
    const p = this.ui.pointerPlane(8);
    const lines = this.previewLines(d.slot, tgt);
    if (lines) this.preview.show(lines, clamp(p.x + 5.2, -this.ui.W + 4, this.ui.W - 4), clamp(p.y + 2.2, -this.ui.H + 2, this.ui.H - 1.5), 10); else this.preview.hide();
  }
  // APPLE HEAT (rules agent): the drop preview gains a line when the drop would heat / cool the apple (or overheat it)
  previewLines(slotV, tgt) { this._heatPv = null; const L = this.previewLinesBase(slotV, tgt); if (L && this._heatPv) L.push(heatPreviewLine(this._heatPv)); return L; }
  previewLinesBase(slotV, tgt) {
    const B = this.battle; const s = slotV.slot;
    if (!tgt) { const mv = B.moveOf(s); if (!mv) return null; return [[[mv.name, '#3a2410']], [[!B.manifestBlock(s) ? 'Drop it on the field to PLACE it, or on Newton' : B.held.length ? 'Drop it on an object to MERGE it, or on Newton' : 'Place Matter first, or drop it on Newton', '#8a6a44']]]; }
    tgt = this.resolveDrop(slotV, tgt); if (tgt?.type === 'none') return [[[tgt.text, '#8f2a2e']]];
    if (tgt.type === 'combine') { const tmp = { uid: 'x', cards: [...tgt.slot.slot.cards, ...s.cards] }; if (tmp.cards.some((c) => c.type === 'power')) return [[['Laws do not combine', '#8f2a2e']]]; const mv = B.moveOf(tmp); const a = mv.attack; return [[['COMBINE → ', '#8f2a2e'], [mv.name, '#3a2410']], [[a.perHit ? `${a.chips} chips × ${a.mult} mult = ${a.perHit}${a.hits > 1 ? ' ×' + a.hits : ''}` : describeSelf(mv.self).slice(0, 2).join(', '), '#2a160c']]]; }
    const pv = B.preview(s.uid, tgt); if (pv.ok) this._heatPv = pv.heat || null;
    if (pv.kind === 'power') return [[[pv.text, pv.ok ? '#2a160c' : '#8f2a2e']]];
    if (pv.kind === 'discard' || pv.kind === 'status') return [[[pv.kind === 'discard' ? 'DISCARD ' : 'STATUS ', '#8f2a2e'], [pv.text, pv.ok ? '#2a160c' : '#8f2a2e']]];
    if (!pv.ok) return [[[pv.text || 'No effect', '#8f2a2e']]];
    const mv = pv.move;
    if (pv.kind === 'attack') { const e = B.enemies.find((x) => x.uid === tgt.uid); const est = pv.est; const ex = describeAttack(mv.attack).slice(mv.attack.perHit > 0 ? 1 : 0, 3).join(' · '); return [[['ATTACK ', '#8f2a2e'], [e.def.name, '#3a2410'], [`  ${est.total}${mv.attack.spread ? ' each' : ''}`, '#c8443a']], [[mv.name + (ex ? ' · ' + ex : ''), '#2a160c']]]; }
    if (pv.kind === 'self') return [[[mv.comps.some((c) => /apple/.test(c.id)) ? 'EAT ' : 'ON NEWTON ', '#2d6e6a'], [mv.name, '#3a2410']], [[describeSelf(mv.self).join(' · '), '#2a160c']]];
    if (pv.kind === 'field') return [[['FIELD ', '#5f8a3a'], [mv.field.name, '#3a2410']], [[fieldDesc(mv.field), '#2a160c']], ...(B.manifestBlock(s) ? [] : [[['Higher up, in the air: MANIFEST it instead', '#8a6a44']]])];
    if (pv.kind === 'manifest') { const a = mv.attack; const foe = tgt.aim && B.enemies.find((e) => e.uid === tgt.aim); return [[['PLACE ', '#4e2e7e'], [mv.name, '#3a2410'], [foe ? `  aimed at ${foe.def.name}` : '', '#8a1a1c']], [['Its 3D model appears on the field. Merge Laws into it.', '#2a160c']], [[a.launched ? `${a.hand ? (a.handAt?.name || a.hand) + ': ' : ''}${a.chips} chips × ${a.mult} mult, launched at End Turn` : 'Needs Force or Motion to fly at End Turn', '#5a3622']]]; }
    if (pv.kind === 'manipulate') { const t = pv.target; return [[['MERGE → ', '#4e2e7e'], [mv.name, '#3a2410'], [t ? `  → ${t.def.name}` : '', '#8a1a1c']], ...mathLines(pv.est?.lines || mv.attack.lines, 13, 7)]; }
    if (pv.kind === 'manipulate-old') { const a = mv.attack; const t = pv.target; return [[['MERGE → ', '#4e2e7e'], [mv.name, '#3a2410']], [[a.perHit ? `${a.chips} chips × ${a.mult} mult${a.hits > 1 ? ' ×' + a.hits : ''}` : describeAttack(a)[0] || '', '#2a160c'], [t && pv.est ? `  → ${t.def.name} ${pv.est.total}` : '', '#c8443a']], [[describeAttack(a).slice(a.perHit ? 1 : 0, 3).join(' · ') || 'Winds it up: +1 m/s', '#5a3622']]]; }
    if (pv.kind === 'object') return [[['USE ON OBJECT', '#6b4c9a']], [[pv.text, '#2a160c']]];
    return null;
  }
  showCardTip(s) {
    const mv = s.move || this.battle.moveOf(s.slot); const c = s.slot.cards[0];
    let lines;
    if (c.type === 'power') lines = [[[POWERS[c.id].name, '#3a2410']], [['Drop on Newton to enact this Law.', '#2a160c']], [[POWERS[c.id].flavor, '#8a6a44']]];
    else if (s.slot.cards.length > 1) lines = [[[mv.name, '#3a2410']], [['Drag to a target. Shake to split.', '#2a160c']], [[`ATK ${mv.attack.perHit}${mv.attack.hits > 1 ? '×' + mv.attack.hits : ''} · SELF ${describeSelf(mv.self).slice(0, 2).join(', ')}`, '#5a3622']]];
    else lines = [[[mv.name, '#3a2410']], [['Stack cards to combine. m × v = damage.', '#2a160c']], [[(c.petrified ? 'PETRIFIED: acts as Stone this battle.' : '') || flavorOf(c), '#8a6a44']]];
    // the card itself shows the big rules; the tip explains its keywords (Slay-the-Spire style): the skill, launcher, flavour
    void lines;
    // Slay-the-Spire keyword tips: beside the raised card, one short plate line per keyword it uses
    const d = BASICS[c.id]; const P = POWERS[c.id]; const text = (d ? [...cardRules(d, c.up > 0), ...(d.launch ? ['LAUNCH'] : [])] : P ? [...(P.text || [])] : []).join(' ');
    const kws = Object.keys(KEYWORDS).filter((k) => new RegExp(`(^|[^A-Za-z])${k.replace(/[{}]/g, '\\$&')}`, 'i').test(text)).filter((k, i, a) => a.findIndex((x) => KEYWORDS[x][0] === KEYWORDS[k][0]) === i).slice(0, 3); // (one tip per keyword; the inspect view has the rest)
    if (!kws.length || s.slot.cards.length > 1) { this.tooltip.hide(); return; }
    const panels = kws.map((k) => [[[KEYWORDS[k][0], '#6e1410']], [[KEYWORDS[k][1], '#24160c']]]); // one torn parchment scrap per keyword, the word in oxblood
    const b = s.base || { x: 0, y: 0 }; const right = b.x < this.ui.W * 0.35; const x = clamp(b.x + (right ? 6.6 : -6.6), -this.ui.W + 4.5, this.ui.W - 4.5);
    this.tooltip.show(null, x, Math.min(this.ui.H - 3, b.y + 2.8), 9.5, { maxW: 10, panels });
  }
  /** CARD INSPECT: the slot's card (or its merged spell) flies up into a held framing; its power plays as a full 3D scene */
  inspectSlot(s) {
    const merged = s.slot.cards.length > 1; const mv = merged ? s.move || this.battle.moveOf(s.slot) : null; const top = s.views[s.views.length - 1];
    const card = merged ? { type: 'move', up: 0, name: mv?.name || '', comps: s.slot.cards } : s.slot.cards[0];
    this.tooltip.hide(); this.hand.hover = null; this.hand.layout(); audio.play('card_pick');
    inspectCard(this.game, card, { from: top, move: mv, live: merged ? null : liveStats(this.battle, card) });
  }
  // hovering something held in the air: its Move, its target, how to aim and release it
  // hovering a foe: its nature (what it resists, what breaks it), so the merge can be planned against it
  showFoeTip(t) {
    const uid = t?.type === 'enemy' ? t.uid : null; if (uid === this._foeTip) return; this._foeTip = uid; if (!uid) { this.tooltip.hide(); return; }
    const e = this.battle.enemies.find((x) => x.uid === uid); if (!e) return; const nat = foeNature(e); const v = this.enemyViews.get(uid); const p = this.engine.worldToUI(v.api.root.position.clone().add(new THREE.Vector3(0, v.h * 0.7, 0)));
    const lines = [[[e.def.name, '#3a2410'], [`  ${e.hp}/${e.maxHp}`, '#8a1a1c']], ...nat.map((x) => [[x.mul < 1 ? 'RESISTS: ' : 'WEAK: ', x.mul < 1 ? '#9e2218' : '#2e6a1e'], [x.text, '#2a160c']]), ...(e.def.weakness ? [[[e.def.weakness, '#8a6a44']]] : [])];
    this.tooltip.show(lines, clamp(p.x - 7, -this.ui.W + 4, this.ui.W - 4.5), p.y + 3, 10, { maxW: 13 });
  }
  showHeldTip(h) {
    if (h?.uid === this._heldTip) return; this._heldTip = h?.uid || null; if (!h) { this.tooltip.hide(); return; }
    const o = this.battle.held.find((x) => x.uid === h.uid); if (!o) return; const pv = this.battle.heldPreview(o); const a = pv.mv.attack; const v = this.held.views.get(o.uid); const p = this.engine.worldToUI(v.g.position);
    if (pv.est || a.fizzle) { this.tooltip.show([[[pv.mv.name, '#3a2410'], [pv.target ? `  → ${pv.target.def.name}` : '', '#8a1a1c']], ...mathLines(pv.est?.lines || a.lines, 14), [['Drop Laws on it. Click it for its card. Drag it onto a foe to aim.', '#8a6a44']]], clamp(p.x + 6, -this.ui.W + 4, this.ui.W - 4.5), p.y + 3.2, 10, { maxW: 14 }); return; }
    this.tooltip.show([[[pv.mv.name, '#3a2410']], [[a.perHit ? `${a.chips} chips × ${a.mult} mult${a.hits > 1 ? ' ×' + a.hits : ''}` : describeAttack(a)[0] || '', '#2a160c'], [pv.target && pv.est ? `  → ${pv.target.def.name} ${pv.est.total}` : '', '#c8443a']], [['Drop Laws on it to change it. Drag it onto a foe to aim.', '#5a3622']], [['The bell releases it.', '#8a6a44']]], clamp(p.x + 4.5, -this.ui.W + 4, this.ui.W - 4.5), p.y + 2.5, 10);
  }
  toast(text) { hud.toast(text); }
  // CHARMS (scoring.js hooks): fallback presentation until the charm rail exists: keys 1-6 use an active charm
  async useCharm(i) {
    const B = this.battle; if (this.busy || B.over || B.phase !== 'player') return; const ch = B.charmList()[i]; if (!ch) return;
    const ok = await B.useCharm(i); if (!ok) { audio.play('ui_error'); if (this.rail) { this.rail.rattle(i); this.rail.say(i, CHARMS[ch.id]?.active ? 'Not now' : 'Not an active charm'); } else this.toast(`${CHARMS[ch.id]?.name || 'Charm'}: ${CHARMS[ch.id]?.active ? 'not now' : 'not an active charm'}`); return; }
    this.syncHand(); for (const x of B.enemies) this.refreshEnemy(x); this.afterAction();
  }
  /** the charm rail (top), the reckoner (the count-up), the pile tabs (not in the prologue's plain fight) */
  buildCharmUI() {
    const B = this.battle; this.reck = new Reckoner(this); this.marks = new PileMarks(this.drawPile, this.discardPile); if (this.plain) return;
    this.rail = new CharmRail(this, {
      list: () => B.charmList(), slots: () => charmSlots(this.runData), locked: (i) => B.charmLocked(i),
      active: (i) => { const ch = (this.runData.charms || [])[i]; if (!ch || !CHARMS[ch.id]?.active) return null; if (B.flags.usedCharms.includes(ch.uid)) return 'used'; return B.charmActive(i) && !this.busy && !this.done ? 'ready' : 'off'; },
      onUse: (i) => this.useCharm(i),
      onMove: (from, to) => { if (!B.moveCharm(from, to)) return; this.rail.sync(); this.updateForecast(true); },
      canMove: () => B.phase === 'player' && !this.busy && !B.over && !this.done,
    });
    this.rail.sync();
  }
  /** the boss's rule, live: the Bishop's kind this turn, the Queen's locked charm, the Knight's count */
  ruleNote() {
    const B = this.battle, R = B.rules.boss; if (!R) return ''; const cap = (k) => String(k || '').replace(/^./, (c) => c.toUpperCase());
    if (R === 'bishop') { const k = B.debuffedKind().at(-1); return k ? `This turn: ${cap(k)} cards score 0` : ''; }
    if (R === 'queen') { const L = this.runData.charms || []; const i = L.findIndex((_, j) => B.charmLocked(j)); return i >= 0 ? `Locked: ${CHARMS[L[i].id]?.name || 'a charm'}` : ''; }
    if (R === 'knight') { const n = 3 - ((B.flags.cardsPlayed || 0) % 3); return n === 1 ? 'Your next card is face-down' : `Face-down in ${n} cards`; }
    return '';
  }

  syncHand(from) { const W = this.ui.W, H = this.ui.H; this.hand.sync(this.battle.hand, this.battle, from || { x: -W + 2.2, y: -H + 2.4 }); }

  async playSlot(slotV, tgt) {
    this.busy = true; const uids = slotV.slot.cards.map((c) => c.uid);
    try { const pv = this.battle.preview(slotV.uid, tgt); if (pv?.ok && pv.kind !== 'manifest' && pv.kind !== 'discard') { // the card burns into gold and streams to its target (a placed one flies into its object instead)
      const w = tgt.type === 'enemy' ? this.enemyViews.get(tgt.uid)?.hit.position : tgt.type === 'self' ? this.profHit.position : tgt.pos ? new THREE.Vector3(tgt.pos.x, tgt.pos.y, tgt.pos.z) : null; this.hand.markPlayed(uids, w ? this.engine.worldToUI(w) : null); } } catch (e) { console.warn('card play fx', e); }
    const ok = await this.battle.play(slotV.uid, tgt);
    if (!ok) { audio.play('ui_error'); this.hand.unplay(uids); this.busy = false; this.syncHand(); return; }
    this.syncHand(); this.busy = false; this.afterAction();
  }
  async endTurn() {
    if (this.battle.phase !== 'player' || this.busy) return;
    this.busy = true; try { this.hudB.ringEnd(); } catch (e) { console.warn('end turn button', e); } this.tooltip.hide(); this.preview.hide();
    this.hypo = this.fc && !this.plain ? { fc: this.fc, hp: this.battle.player.hp, foes: Object.fromEntries(this.battle.enemies.map((e) => [e.uid, e.hp])) } : null; // the hypothesis this turn is tested against
    // time flows again: a ripple races out from the golden apple, colour returns, the hanging dust drifts on; then it all plays out
    if (this.plain) { audio.play('whoosh_soft', { vol: 0.5 }); await tweens.wait(0.2); } // plain: just throw
    else { const ap = new THREE.Vector3(); this.hudB.bell.group.getWorldPosition(ap); ap.project(this.engine.ui.camera); this.engine.ripple([ap.x * 0.5 + 0.5, ap.y * 0.5 + 0.5], 1.2, 1);
    audio.play('clockwork', { vol: 0.6 }); audio.play('whoosh_heavy', { vol: 0.4, delay: 0.1 }); await (this.rift?.seal() || tweens.wait(0.4)); // the rift REVERSES: shards fly home, the cracks seal, time flows
    }
    try { await this.battle.endTurn(); } finally { this.busy = false; } this.afterAction();
  }
  // THE RESULT: what time actually did, next to what the apple predicted (they match: the rules are deterministic)
  showResult(B) {
    const H = this.hypo; this.hypo = null; if (!H || B.over) return; const taken = Math.max(0, H.hp - B.player.hp); let dealt = 0; for (const e of B.enemies) if (e.uid in H.foes) dealt += Math.max(0, H.foes[e.uid] - Math.max(0, e.hp));
    const ok = B.player.hp === H.fc.you.duskHp;
    this.hudB.showResult?.([[['RESULT', '#cdb68a']], [[`${dealt}`, '#ffd36a'], [' dealt · ', '#efe4cf'], [`${taken}`, taken ? '#ff8a6a' : '#bfe8a6'], [' taken', '#efe4cf'], [ok ? '  as predicted' : '', '#bfe8a6']]]);
    if (ok) audio.play('chime_soft', { vol: 0.35 });
  }
  afterAction() {
    this._throwNext = null; this.rail?.refresh(); for (const e of this.battle.enemies) this.refreshEnemy(e); this.updateForecast();
    if (this.battle.phase === 'won' || this.battle.phase === 'lost') this.finish();
  }
  async finish() {
    if (this.done) return; this.done = true; const won = this.battle.phase === 'won';
    this.battle.finish(); await tweens.wait(0.6);
    this.rift?.seal(); if (won) { audio.play('sting_victory'); this.prof.act('cheer'); this.bark('player', vpick(PLAYER_BARKS.win), 2.5); this.hudB.setEnd(false); await this.showBanner('Victory', 'THE WILDS GROW QUIET', 'victory', 1.1); }
    else { audio.stopMusic(1); audio.play('sting_defeat'); await this.showBanner('The Universe Resets', 'THE JOURNAL REMEMBERS', 'defeat', 1.3); }
    await tweens.wait(0.5); await this.tutorialHook('finish', won);
    this.resolve({ won, kind: this.encounter.kind, enemies: this.encounter.enemies });
  }
  /** story agent: the prologue's tutorial (encounter.tutorial = { hero(S), on(event, S, ...args) }; events: intro, battleStart, playerTurn, steal, finish) */
  async tutorialHook(ev, ...a) { const t = this.encounter?.tutorial; if (!t?.on) return; try { await t.on(ev, this, ...a); } catch (e) { console.warn('tutorial', ev, e); } }
  // the battle opens like a chapter of a storybook (an illuminated leaf slides onto the table, then away)
  async chapterCard(B) { // the chapter heading, in big floating letters (no paper leaf in battle)
    const foes = B.enemies.filter((e) => !e.def.isHead && !e.def.minion); const kind = this.encounter.kind;
    const note = kind === 'guardian' || this.encounter.boss ? 'THE LAST CHAPTER · A BOSS' : kind === 'elite' ? 'A MOST PERILOUS CHAPTER' : `CHAPTER ${roman(Math.max(1, this.runData.stats.floors || 1))}`;
    await this.showBanner(chapterTitle(foes), note, kind === 'guardian' ? 'dread' : '', 0.9);
  }
  // a banner in big floating letters (Alagard 32), springing up mid-screen, then folding away
  // a title in cast-gold letters that falls in, bounces on its weight and drops away (worldkit.js titleDrop)
  async showBanner(title, sub = '', kind = '', hold = 0.7) { await titleDrop({ title, sub, kind: kind || 'chapter', hold }); }
  bark(who, text, life = 2.4, important = false) {
    if (!text) return; if (!important && (this.barks.some((b) => !b.note.dropped) || Math.random() < 0.45)) return; // spoken lines kept rare and short
    for (const o of this.barks) if (o.who === who) o.note.drop(); // one line per speaker
    const note = new FloatSpeech(this.ui.scene, text, { who: who === 'player' ? 'Isaac' : who.def?.name || 'Foe', color: who === 'player' ? '#9ad8ff' : '#ff9a7a', life });
    const anchor = who === 'player' ? () => this.prof.headWorld(new THREE.Vector3()).add(new THREE.Vector3(0, 0.45, 0)) : () => { const v = this.enemyViews.get(who.uid); return v ? v.api.root.position.clone().add(new THREE.Vector3(0, v.h + 0.15, 0)) : new THREE.Vector3(); };
    const b = { note, anchor, who, ox: who === 'player' ? 0.6 : -0.6, oy: who === 'player' ? 0.6 : 2.6 }; this.barks.push(b);
    if (who === 'player') { this.prof.talk(Math.min(2, text.length * 0.05)); audio.play('wood_knock', { vol: 0.35 }); } else { const v = this.enemyViews.get(who.uid); v?.api.talk(1.2); }
    if (this.barks.filter((b) => !b.note.dropped).length > 3) this.barks.find((b) => !b.note.dropped)?.note.drop();
  }
  snapFX(slotV) { const v = slotV.views[slotV.views.length - 1]; if (!v) return; v.sc.kick(4); v.rz.kick(3); }

  // ---------------------------------------------------------------- presentation hooks
  enemyPos(e, dy = 0.5) { const v = this.enemyViews.get(e.uid); return v ? v.api.root.position.clone().add(new THREE.Vector3(0, v.e.def.isHead ? 0 : v.h * dy, 0)) : new THREE.Vector3(4, 1, 0); }
  popNumber(worldPos, text, opts) { const p = this.engine.worldToUI(worldPos); this.numbers.spawn(text, p.x, p.y, opts); }
  burst(pos, kind, n = 20) {
    const n0 = n; n = Math.max(3, Math.round(n * 0.45)); // particles toned down; the pixel flipbook carries the hit
    const P = this.parts, G = this.glowParts; const [x, y, z] = [pos.x, pos.y, pos.z];
    const sets = {
      apple: () => P.burst(n, () => ({ pos: [x, y, z], vel: [vrange(-4, 4), vrange(1, 6), vrange(-2, 2)], life: vrange(0.6, 1.2), size: vrange(30, 50), color: vpick(['#c8443a', '#f6b3a0', '#fff3d0', '#9cb84a']), sprite: vpick(['applebit', 'chip', 'dot']), grav: 14, floor: 0.05, spin: vrange(-8, 8) })),
      stone: () => P.burst(n, () => ({ pos: [x, y, z], vel: [vrange(-5, 5), vrange(2, 7), vrange(-2, 2)], life: vrange(0.7, 1.4), size: vrange(30, 55), color: vpick(['#8f8a90', '#736c74', '#b8b2b4']), sprite: 'stonechip', grav: 16, floor: 0.05, spin: vrange(-6, 6) })),
      zap: () => G.burst(n, () => ({ pos: [x, y, z], vel: [vrange(-6, 6), vrange(-3, 6), vrange(-2, 2)], life: vrange(0.25, 0.6), size: vrange(30, 50), color: vpick(['#fff3b0', '#8fe3ff', '#ffffff']), sprite: vpick(['spark', 'spark2']), drag: 3 })),
      fire: () => G.burst(n, () => ({ pos: [x, y, z], vel: [vrange(-2, 2), vrange(1, 5), vrange(-1, 1)], life: vrange(0.5, 1.1), size: vrange(30, 55), size1: 8, color: vpick(['#f08a2a', '#f2c14e', '#d8502a']), sprite: 'ember', grav: -2 })),
      water: () => P.burst(n, () => ({ pos: [x, y, z], vel: [vrange(-4, 4), vrange(2, 7), vrange(-2, 2)], life: vrange(0.5, 1.0), size: vrange(26, 44), color: vpick(['#7cc6e8', '#d2f2fb', '#3f9ac8']), sprite: 'drop', grav: 16, floor: 0.05 })),
      wood: () => P.burst(n, () => ({ pos: [x, y, z], vel: [vrange(-4, 4), vrange(1, 5), vrange(-2, 2)], life: vrange(0.5, 1.0), size: vrange(26, 40), color: vpick(['#b07444', '#d39a62', '#8a5634']), sprite: 'chip', grav: 14, floor: 0.05, spin: vrange(-8, 8) })),
      magic: () => G.burst(n, () => ({ pos: [x, y, z], vel: [vrange(-3, 3), vrange(-1, 4), vrange(-1, 1)], life: vrange(0.6, 1.2), size: vrange(26, 48), color: vpick(['#b48cff', '#8fe3ff', '#e8fbff']), sprite: vpick(['star4', 'spark2']), drag: 1.5 })),
      heal: () => G.burst(n, () => ({ pos: [x + vrange(-0.6, 0.6), y - 0.5, z], vel: [0, vrange(1.5, 3), 0], life: vrange(0.8, 1.4), size: vrange(30, 46), color: vpick(['#9cb84a', '#cfe07a', '#ffffff']), sprite: vpick(['heart', 'star4']) })),
      block: () => G.burst(n, () => ({ pos: [x, y, z], vel: [vrange(-2, 2), vrange(0, 3), vrange(-1, 1)], life: vrange(0.5, 0.9), size: vrange(26, 40), color: vpick(['#6fb7d6', '#e3f6fb']), sprite: 'spark2', drag: 2 })),
      // (no cloud puffs in battle) a physical burst: real 3D grit thrown out and a low skirt of earthy dust that settles
      smoke: () => { this.fx3d?.debris?.burst('stone', new THREE.Vector3(x, y, z), Math.ceil(n * 0.45), Math.random() < 0.5 ? 1 : -1, 0.55);
        P.burst(n, () => ({ pos: [x + vrange(-0.3, 0.3), Math.max(0.08, y - 0.4), z + vrange(-0.2, 0.2)], vel: [vrange(-1.8, 1.8), vrange(0.1, 0.7), vrange(-0.8, 0.8)], life: vrange(0.45, 0.8), size: vrange(8, 14), size1: 16, color: vpick(['#9a8466', '#7e6a52', '#b49c7c']), alpha: 0.55, sprite: 'chip', drag: 3.2, grav: 1.4, floor: 0.04 })); },
    };
    (sets[kind] || sets.magic)();
  }

  fx() {
    const S = this; const W = () => S.ui.W, H = () => S.ui.H;
    return {
      ...heldFx(S),
      ...heatFx(S), // APPLE HEAT hooks (rules agent): heat, overheat, vented, burnt, quench
      ...chessFx(S), // the Grandmaster's pieces (story agent): leaps, beams, promotion, fork, CHECK
      // a blow lands: the foe lunges (the camera has already cut to it in enemyAct)
      async blow(e, h, it, dmg) {
        const v = S.enemyViews.get(e.uid); if (!v) return; if (h > 0) { if (v.perf && !v.perf.dead) { await v.perf.strike({ quick: true, it }); return; } v.api.act('attack'); if (!it?.charge) await S.fx3d.lunge(v.api.root, S.enemySlotPos(e), S.prof.root.position.x); else await tweens.wait(0.15); }
      },
      // a story dilemma (data/dilemmas.js): a full zoom-in scene (battlecine.js): the camera moves in, the foe speaks, the
      // options float as 3D letters, and Isaac physically does what you chose
      async dilemma(d, e) { S.tooltip.hide(); S.preview.hide(); try { return await dilemmaScene(S, d, e); } catch (err) { console.warn('dilemma scene', err); S.dilemmaOn = false; S.hand.hideAll = false; S.shotCam.release(); return d.options.length - 1; } },
      async dilemmaResult(d, opt, e, res) {
        const head = S.enemyPos(e, 1.15);
        if (d.riddle) { S.popNumber(head, opt.right ? 'RIGHT!' : 'WRONG!', { color: opt.right ? '#cfe07a' : '#f6b3a0', size: 1.5 }); audio.play(opt.right ? 'magic_sparkle' : 'ui_error'); }
        if (res?.odds != null) { S.popNumber(head, res.odds ? 'LUCKY!' : 'UNLUCKY', { color: res.odds ? '#ffe08a' : '#f6b3a0', size: 1.4 }); audio.play(res.odds ? 'coins_handful' : 'ui_error', { vol: 0.6 }); }
        if (res?.lost?.length) S.toast(`Lost for good: ${res.lost.map((id) => BASICS[id]?.name || id).join(', ')}`);
        S.syncHand(); for (const x of S.battle.enemies) S.refreshEnemy(x);
        try { await dilemmaReply(S, d, opt, e); } catch (err) { console.warn('dilemma reply', err); S.dilemmaOn = false; S.hand.hideAll = false; S.shotCam.release(); S.hand.layout(); }
      },
      // Recycle / Scratchpad: pick cards in the hand (battlecine.js chooser)
      async chooseCards(pool, o) { S.choosing = true; S.tooltip.hide(); try { return await chooseCards(S, pool, o); } finally { S.choosing = false; } },
      // SCORING (scoring.js): the resolved chips × mult of a strike; the full step list is res.steps (charm rail: later)
      // the reckoner counts it up (chips, mult, the cards, the charms one by one), then the strike is thrown
      async score(res, ctx = {}) {
        if (res?.total > 0 && res.hand) S._lastScore = res; const go = S._throwNext; S._throwNext = null;
        if (S.reck && res?.steps?.length && !S.done) { const e = ctx.target; const to = e && e.alive !== false ? S.engine.worldToUI(S.enemyPos(e)) : null; try { await S.reck.play(res, { to, rail: S.rail }); } catch (err) { console.warn('reckoner', err); } }
        if (go) await go();
      },
      charmFired(slot, ch, what) { if (!what) return; if (S.rail) S.rail.say(slot, what); else S.toast(`${CHARMS[ch.id]?.name || 'Charm'}: ${what}`); },
      charmUsed(slot, ch) { if (S.rail) { S.rail.used(slot); S.rail.say(slot, `${CHARMS[ch.id]?.name || 'Charm'}!`); } else { audio.play('magic_shimmer'); S.toast(`${CHARMS[ch.id]?.name || 'Charm'}!`); } },
      // ENEMIES AFFECT YOUR DECK: status cards and curses fly from the foe into your piles; debuffs blot cards; locks chain a charm
      async deckEffect(ev) {
        if (!ev) return; const nm = (id) => BASICS[id]?.name || id; const by = ev.by;
        const from = by?.uid ? S.engine.worldToUI(S.enemyPos(by, 0.8)) : { x: 0, y: 1 };
        const cnt = {}; for (const x of ev.added || []) if (x.to !== 'hand') { const k = (x.to === 'discard' ? 'discard' : 'draw') + '|' + x.card.id; cnt[k] = (cnt[k] || 0) + 1; }
        try { await deckAttack(S.engine, ev, from, { draw: S.drawPile, discard: S.discardPile }); } catch (err) { console.warn('deck attack', err); }
        for (const [k, n] of Object.entries(cnt)) { const [to, id] = k.split('|'); S.marks?.note(to, ev.curse === id ? `CURSE: ${nm(id)}` : `+${n} ${nm(id)}`, ev.curse === id); }
        if (ev.debuff) { S.toast(`${String(ev.debuff.kind).replace(/^./, (c) => c.toUpperCase())} cards score 0 for ${ev.debuff.turns} turn${ev.debuff.turns > 1 ? 's' : ''}`); audio.play('debuff', { vol: 0.5 }); }
        if (ev.locked && S.rail) { S.rail.refresh(); S.rail.rattle(ev.locked.slot); S.rail.say(ev.locked.slot, 'Locked!'); }
        if (ev.heat && !(ev.added || []).length) audio.play('sizzle', { vol: 0.4 });
        if (!S.rail && ev.text && !(ev.added || []).length && !ev.debuff) S.toast(ev.text);
        S.syncHand();
      },
      bossRule(rule, foe) { if (!rule) return; S.plaque?.dispose(); S.plaque = new RulePlaque(rule, S); S.plaque.setNote(S.ruleNote()); audio.play('magic_shimmer', { vol: 0.5 }); void foe; },
      async discarded(slot, why) { const to = S.discardPile.group.position; S.hand.removeViews(slot.cards.map((c) => c.uid), { x: to.x, y: to.y, s: 0.35 }); audio.play(why === 'nibble' ? 'paper_crumple' : 'card_slide', { vol: 0.7 }); await tweens.wait(0.12); },
      async paperPlane(t) { const from = S.prof.handWorld(1, new THREE.Vector3()); await S.throwProjectile({ art: { core: 'paper', fast: true }, attack: {} }, { uid: t.uid }); void from; audio.play('whoosh_soft'); },
      async nibbled(slots) { S.bark(S.battle.enemies.find((x) => x.def.minion && x.alive) || 'player', 'nibble nibble', 1.2); audio.play('paper_crumple'); await tweens.wait(0.2); },
      async hexed(slots) { audio.play('magic_shimmer'); S.burst(S.prof.headWorld(new THREE.Vector3()), 'magic', 24); S.syncHand(); S.bark('player', 'My cards! Warts! Rotten warts!', 1.8); await tweens.wait(0.4); },
      async devoured(e, cards) { audio.play('paper_crumple'); audio.play('monster_growl', { vol: 0.6 }); S.toast(`${e.def.name} devours ${cards.length} card${cards.length > 1 ? 's' : ''} from your draw pile`); await tweens.wait(0.3); },
      async hypothesis(slot) { audio.play('pencil_scribble', { vol: 0.6 }); S.syncHand(); },
      async mirrored(twin, o, slot) {
        const L = S.held; const src = L.views.get(o.uid); const ui = L.uiOf(o); S.hand.removeViews(slot.cards.map((c) => c.uid), { x: ui.x, y: ui.y, s: 0.2, flip: 0 });
        const v = L.add(twin); if (src) { const to = v.g.position.clone(); v.g.position.copy(src.g.position); tweens.to(v.g.position, { x: to.x, y: to.y, z: to.z }, 0.45, { ease: 'outBack' }); S.burst(src.g.position, 'magic', 16); }
        audio.play('glass_clink'); audio.play('magic_shimmer', { delay: 0.1 }); S.prof.act('cast'); S.bark('player', vpick(['Two of everything. Narcissus would be jealous.', 'A reflection with mass. Unsettling.', 'Mirror, mirror: hit him twice.']), 1.8); await tweens.wait(0.4);
      },
      async cloned(copy, src) { audio.play('string_pluck', { vol: 0.6 }); S.bark('player', `An echo of ${BASICS[src.cards[0].id]?.name || 'that'}. Again!`, 1.6); await tweens.wait(0.15); },
      artifact(id) { S.wear?.trigger(id); if (!String(id).startsWith('law:')) { S.hudB.ping?.(id); audio.play('chime_soft', { vol: 0.35, minGap: 0.2 }); } },
      async battleStart(B) { S.syncHand(); for (const e of B.enemies) S.refreshEnemy(e); await S.chapterCard(B); await tweens.wait(0.25); const lead = B.enemies.find((e) => !e.def.isHead); if (lead) S.bark(lead, vpick(lead.def.barks.start), 2.6); await tweens.wait(0.8); S.bark('player', vpick(PLAYER_BARKS.start), 2.4); await S.tutorialHook('battleStart', B); },
      async playerTurn(B) { S.shotCam.release(2.2); S.syncHand(); for (const e of B.enemies) S.refreshEnemy(e); S.hudB.setTurn(B.turn); S.rail?.sync();
        if (!S.plain && !B.over) { S.rift?.crack(B.turn === 1); if (B.turn === 1) S.showBanner('Time Stops', 'plan, predict, then ring the apple', 'player'); } // time freezes: the world cracks like glass (a hard tear on the first turn)
        audio.play('clockwork', { vol: 0.35 }); if (B.player.hp < B.player.maxHp * 0.3) S.bark('player', vpick(PLAYER_BARKS.low)); await S.tutorialHook('playerTurn', B); },
      async drew(slots) { S.syncHand(); audio.play('card_slide', { vol: 0.8 }); for (let i = 0; i < Math.min(slots.length, 6); i++) audio.play('card_slide', { delay: i * 0.07, vol: 0.6 }); await tweens.wait(0.12); },
      async reshuffle() { audio.play('card_shuffle'); },
      async petrified(cards) { audio.play('stone_grind'); S.syncHand(); S.bark('player', 'My cards! They are... gravel now.'); await tweens.wait(0.4); },
      async invalid(text) { audio.play('ui_error'); if (text) S.bark('player', text); },
      async power(c) { audio.play('magic_shimmer'); S.prof.act('cast'); S.burst(S.prof.headWorld(new THREE.Vector3()), 'magic', 40); S.fx3d.cast(S.prof.root.position); S.hand.removeViews([c.uid], { x: 0, y: 2, s: 0.1 }); S.bark('player', `${POWERS[c.id].name}: ${POWERS[c.id].flavor}`, 3); S.addPowerToken(c); await tweens.wait(0.5); },
      async played(slot, mv, target, kind) {
        const p = kind === 'attack' ? S.enemyPos(S.battle.enemies.find((e) => e.uid === target.uid) || S.battle.alive()[0]) : kind === 'self' ? S.prof.headWorld(new THREE.Vector3()) : new THREE.Vector3(-1, 0.5, 1.1);
        const to = S.engine.worldToUI(p);
        hud.feed(`${mv.name}${kind === 'self' ? ' on Sir Isaac' : kind === 'field' ? ' takes the field' : ''}`, 'hit'); audio.play('card_whoosh'); S._throwNext = null;
        if (kind === 'attack' && S.reck) { // the cards burn into the reckoner; the count-up runs (fx.score), THEN he throws
          const k = S.reck.k; S.hand.removeViews(slot.cards.map((c) => c.uid), { x: 0, y: S.reck.yc - 2.9 * k, s: 0.3, flip: 0 }); S.prof.setExpr('think');
          S._throwNext = async () => { const act = S.halo ? FLIGHT_ACT[FLIGHT[S._lastScore?.hand?.id] || 'arc'] || 'throw' : 'throw'; const imp = S.prof.act(act) ?? 0.6; S.prof.setExpr('smug'); await tweens.wait(Math.max(0.18, imp - 0.42)); S.prof.recoil?.(0.8); await S.throwProjectile(mv, target); };
          await tweens.wait(0.12); return;
        }
        S.hand.removeViews(slot.cards.map((c) => c.uid), { x: to.x, y: to.y, s: 0.3, flip: 0 });
        S.prof.act(kind === 'attack' ? 'throw' : kind === 'self' && mv.comps.some((c) => /apple/.test(c.id)) ? 'eat' : 'cast'); S.prof.setExpr(kind === 'attack' ? 'smug' : 'think');
        await tweens.wait(0.18);
        if (kind === 'attack') await S.throwProjectile(mv, target);
      },
      eureka(mv) { S.eureka(mv); },
      async enemyHit(e, dmg, o) {
        const v = S.enemyViews.get(e.uid); const p = S.enemyPos(e);
        if (v) { v.api.act('hurt'); v.lastDmg = dmg; if (dmg > 0 && v.flex) { const dir = p.clone().sub(S.prof.root.position).setY(0).normalize(); v.perf?.flinch(dmg, dmg / Math.max(1, e.maxHp), dir); v.flex.hit(o.fall ? new THREE.Vector3(0, -1, 0).add(dir.multiplyScalar(0.3)) : dir, Math.min(2, 0.35 + dmg / 18)); } }
        const big = dmg >= 25; const col = o.kind === 'zap' ? '#fff3b0' : o.kind === 'burn' ? '#f08a2a' : o.kind === 'venom' ? '#9cb84a' : '#fff6cf';
        if (dmg > 0) { S.popNumber(p.clone().add(new THREE.Vector3(0, 0.6, 0)), dmg, { color: col, size: big ? 2.0 : 1.4, stroke: '#5a1a22' }); hud.feed(`${e.def.name} takes ${dmg}${o.kind && o.kind !== 'hit' ? ' ' + o.kind : ''}${big ? '!' : ''}`); }
        if (o.blocked) S.popNumber(p.clone().add(new THREE.Vector3(-0.6, 1.2, 0)), `-${o.blocked}`, { color: '#a8dcef', stroke: '#16304f', size: 1.0 });
        const kindFx = o.kind === 'zap' ? 'zap' : o.kind === 'burn' ? 'fire' : o.kind === 'apple' ? 'apple' : o.move?.art?.core === 'stone' ? 'stone' : o.move?.art?.core === 'water' ? 'water' : o.move?.art?.core?.includes('apple') ? 'apple' : 'magic';
        S.burst(p, kindFx, big ? 40 : 18);
        if (dmg > 0) S.fx3d.hit(e, p, { dmg, kind: kindFx, core: o.move?.art?.core, okind: o.kind, big, crit: dmg >= 45 }); // debris, dust, knockback (+ magic only for energy moves)
        if (dmg >= 45) { S.engine.hitStop(110); S.camPunch = Math.max(S.camPunch || 0, 0.6); }
        audio.play(o.kind === 'zap' ? 'electric_zap' : o.kind === 'burn' ? 'sizzle' : big ? 'hit_heavy' : dmg > 10 ? 'hit_medium' : 'hit_light');
        if (kindFx === 'apple') audio.play('apple_squish', { vol: 0.7 }); if (kindFx === 'stone') audio.play('rock_impact', { vol: 0.8 });
        S.engine.shake(Math.min(0.6, 0.08 + dmg / 80)); if (dmg >= 12) S.critters.scare(p, 6 + dmg / 4); if (big) { S.engine.hitStop(70); S.camPunch = Math.min(1, dmg / 60); } if (dmg >= 45) S.engine.flash(0.25, 0xfff6cf, 0.3);
        if (v && Math.random() < 0.1 && dmg > 0) S.bark(e, vpick(e.def.barks.hurt), 1.3);
        S.refreshEnemy(e); await tweens.wait(dmg > 0 ? 0.16 : 0.05);
      },
      async miss(t, src, why) { if (why === 'wings') S.wear?.trigger('wings'); const p = t === 'player' ? S.prof.headWorld(new THREE.Vector3()) : S.enemyPos(t); S.popNumber(p, why === 'wings' ? 'FLAP!' : 'MISS', { color: '#cdb6f0', stroke: '#22183f', size: 1.2 }); audio.play('whoosh_soft'); await tweens.wait(0.25); },
      async enemyDie(e) { const v = S.enemyViews.get(e.uid); if (!v) return; v.perf?.die(); v.api.act('die'); S.fx3d.death(e, v.api.root);
        // the ragdoll: the killing blow's knockback, a topple, slack limbs; dust, grit and a thud where it lands
        if (v.flex) { const dir = v.api.root.position.clone().sub(S.prof.root.position).setY(0).normalize(); v.flex.die(dir, Math.min(2, 0.4 + (v.lastDmg || 10) / 20), (pos) => { S.burst(pos.clone().add(new THREE.Vector3(0, 0.15, 0)), 'smoke', 22); S.burst(pos.clone().add(new THREE.Vector3(0, 0.2, 0)), 'stone', 10); S.engine.shake(0.2 + Math.min(0.3, v.h * 0.06)); audio.play('body_fall', { vol: 0.8 }); }); v.corpse = true; } S.burst(S.enemyPos(e), 'smoke', 30); S.burst(S.enemyPos(e), 'magic', 24); audio.play('enemy_death'); if (!e.def.isHead) S.bark('player', vpick(PLAYER_BARKS.kill), 1.6); const j = S.game.journal; if (j.enemies[e.id]) j.enemies[e.id].killed++; v.hud.setVisible(false); hud.feed(`${e.def.name} falls.`, 'kill'); if (!v.flex) setTimeout(() => { tweens.to(v.api.root.scale, { x: 0.001, y: 0.001, z: 0.001 }, 0.5, { ease: 'inBack' }); }, 900); else setTimeout(() => { if (S.battle && v.flex) { v.flex.sinking = true; tweens.to(v.api.root.position, { y: v.api.root.position.y - 1.6 }, 2.5, { ease: 'inQuad' }); } }, 5000); await tweens.wait(0.3); },
      async enemySpawn(e) { S.addEnemyView(e); audio.play('monster_roar', { vol: 0.6 }); S.burst(S.enemyPos(e), 'smoke', 14); await tweens.wait(0.3); },
      status(t, k, n) { if (t === S.battle.player) return; S.refreshEnemy(t); },
      async heal(who, n) { if (!n) return; const p = who === 'player' ? S.prof.headWorld(new THREE.Vector3()) : S.enemyPos(who); S.popNumber(p, `+${n}`, { color: '#cfe07a', stroke: '#1e3320', size: 1.3, vy: 5 }); S.burst(p, 'heal', 16); audio.play('heal'); if (who !== 'player') S.refreshEnemy(who); await tweens.wait(0.2); },
      async block(who, n) { if (!n) return; S.burst(S.prof.headWorld(new THREE.Vector3()).add(new THREE.Vector3(0, -0.8, 0)), 'block', 16); audio.play('shield_block'); await tweens.wait(0.15); },
      async enemyBlock(e, n) { S.burst(S.enemyPos(e), 'block', 14); audio.play('shield_block'); S.refreshEnemy(e); await tweens.wait(0.3); },
      async cleanse() { audio.play('water_splash'); S.syncHand(); },
      async selfApplied(mv) { S.prof.setExpr('delight'); S.burst(S.prof.headWorld(new THREE.Vector3()), 'magic', 20); S.fx3d.cast(S.prof.root.position, '#ffd86a'); S.syncHand(); await tweens.wait(0.2); },
      async placed(type) { audio.play(type === 'puddle' || type === 'rain' ? 'water_splash' : type === 'campfire' ? 'fire_ignite' : type === 'coil' ? 'electric_zap' : type === 'boulder' ? 'rock_impact' : 'magic_sparkle'); await tweens.wait(0.25); },
      fieldAdd(f) { S.addFieldView(f); },
      fieldRemove(f) { const fv = S.fieldViews.get(f.uid); if (!fv) return; S.fieldViews.delete(f.uid); S.burst(fv.group.position.clone().add(new THREE.Vector3(0, 0.6, 0)), 'smoke', 12); tweens.to(fv.group.scale, { x: 0.001, y: 0.001, z: 0.001 }, 0.35, { ease: 'inBack' }).then(() => S.scene.remove(fv.group)); },
      fieldUpdate(f) { const fv = S.fieldViews.get(f.uid); fv?.group.scale.setScalar(1.15); fv && tweens.to(fv.group.scale, { x: 1, y: 1, z: 1 }, 0.4, { ease: 'outBack' }); },
      async enemyAct(e, it) {
        const v = S.enemyViews.get(e.uid); if (!v) return;
        // a cut to the foe: over Newton's shoulder for a blow (a harder push-in for a big one), a closer look for a spell
        const fp = S.enemyPos(e, 0.6), pp = S.prof.root.position; const big = (it.dmg || 0) * (it.hits || 1) >= 14 || e.def.boss || e.def.guardian || e.def.elite;
        const melee = v.perf && !v.perf.dead && !v.perf.static && it.kind === 'attack'; // a performed blow: a side-on two-shot that holds the run-in and the bite
        if (melee) { const sty = v.perf.pick(it), wide = sty === 'charge' || sty === 'spit' || sty === 'gust'; // a charge paws and a spitter rears at home: hold both of them in frame
          const my = 1.0 + Math.min(1.0, v.h * 0.2); const mid = wide ? new THREE.Vector3((pp.x + fp.x) / 2 - 0.3, my, (pp.z + fp.z) / 2) : new THREE.Vector3(pp.x + 1.7 + Math.min(1.2, v.h * 0.25), my, (pp.z + fp.z) / 2);
          const back = wide ? Math.max(8.2, Math.abs(fp.x - pp.x) * 1.45) : 6.4 + Math.min(3, v.h * 0.6); S.shotCam.shot(mid.clone().add(new THREE.Vector3(0.5, 0.9 + Math.min(1, v.h * 0.15), back)), mid, { snap: big, speed: 6, fov: 30 }); }
        else if (it.kind === 'attack' || it.dmg) S.shotCam.shot(new THREE.Vector3(pp.x - 1.4, 2.0 + (big ? -0.2 : 0), pp.z + (big ? 3.4 : 4.6)), new THREE.Vector3((fp.x * 2 + pp.x) / 3, fp.y, fp.z), { snap: big, speed: 7, fov: big ? 28 : 31 });
        else S.shotCam.shot(new THREE.Vector3(fp.x - 2.2, fp.y + 0.6, fp.z + 4.2), fp, { speed: 5, fov: 30 });
        S.foeLabel?.(e, it); const perf = v.perf && !v.perf.dead ? v.perf : null; // the acting layer performs the blow: wind-up, the run in, the strike landing on the impact frame
        if (perf && it.kind === 'attack') await perf.strike({ it, big }); else { v.api.act(it.kind === 'attack' ? 'attack' : 'cast'); if (it.kind !== 'attack') perf?.cast(); if (it.kind === 'attack' && !it.charge) await S.fx3d.lunge(v.api.root, S.enemySlotPos(e), S.prof.root.position.x); }
        if (it.label) S.bark(e, it.kind === 'attack' ? null : vpick(e.def.barks.special), 1.4);
        audio.play(it.kind === 'attack' ? 'whoosh_heavy' : it.kind === 'buff' ? 'buff' : 'debuff', { vol: 0.8 });
        const sfx = { satyr: it.kind === 'attack' ? 'drunk_laugh' : 'hiccup', medusa: 'snake_hiss', kobalos: 'goblin_laugh', minotaur: it.charge ? 'bull_roar' : 'bull_snort', minotaur_king: 'bull_roar', hydra: 'monster_growl', hydra_head: 'monster_growl', hydra_elder: 'monster_roar', frog_wizard: it.kind === 'attack' ? 'gurgle' : 'magic_shimmer', bookworm_queen: 'monster_growl', bookworm: 'goblin_squeak', sphinx: 'monster_roar', eagle: 'whoosh_heavy', karkinos: 'stone_grind', boar: it.charge ? 'bull_roar' : 'bull_snort', teumessian_fox: 'goblin_laugh', salamander: 'sizzle', stymphalian: 'glass_clink', ice_nymph: 'magic_shimmer', siren: 'pan_flute', empusa: 'snake_hiss', automaton: 'clockwork', magnet_golem: 'stone_grind', bronze_bull: it.charge ? 'bull_roar' : 'fire_whoosh', ladon: 'snake_hiss' }[e.id];
        if (sfx) audio.play(sfx, { vol: 0.8 });
        if (it.charge && !perf) { await tweens.to(v.api.root.position, { x: v.api.root.position.x - 4.5 }, 0.35, { ease: 'inQuad' }); audio.play('hoof_stomp'); S.engine.shake(0.5); setTimeout(() => tweens.to(v.api.root.position, { x: S.enemySlotPos(e).x }, 0.6, { ease: 'outCubic' }), 300); }
        await tweens.wait(perf && it.kind === 'attack' ? 0.02 : 0.35); setTimeout(() => { if (S.battle?.phase === 'enemy') S.shotCam.release(3); }, 700);
      },
      async playerHit(dmg, o) {
        S.prof.act('hurt', { k: Math.min(1.6, 0.5 + dmg / 12) }); S.halo?.pulse(Math.min(1.5, 0.4 + dmg / 15)); /* the blow jolts his orbiting apples */ if (dmg >= 10) { S.camPunch = Math.min(1, dmg / 30); S.engine.hitStop(60); } const p = S.prof.headWorld(new THREE.Vector3()); if (dmg > 0) S.fx3d.hitPlayer(S.prof.root, p, dmg);
        if (dmg > 0) { hud.feed(`Sir Isaac takes ${dmg}`, 'hurt'); S.popNumber(p, dmg, { color: '#f6b3a0', stroke: '#3a0f18', size: 1.5 }); S.burst(p.clone().add(new THREE.Vector3(0, -0.6, 0)), 'wood', 16); audio.play('hit_wood'); S.engine.shake(Math.min(0.55, 0.12 + dmg / 50)); S.engine.flash(0.12, 0xc8443a, 0.25); if (Math.random() < 0.12) S.bark('player', vpick(PLAYER_BARKS.hit), 1.3); }
        if (o.blocked) { S.popNumber(p.clone().add(new THREE.Vector3(0.8, 0.4, 0)), `-${o.blocked}`, { color: '#a8dcef', stroke: '#16304f', size: 1.0 }); audio.play('shield_block'); }
        await tweens.wait(0.22);
      },
      async friendlyFire(e, t) { S.bark(e, t === e ? vpick(['*staggers into itself*', 'Ow. Me. Why.']) : vpick(['Oops.', 'Wrong face!', '*hic* ...sorry, Dave.']), 1.4); await tweens.wait(0.2); },
      async stunned(e, k) { S.popNumber(S.enemyPos(e, 1), k === 'stall' ? 'STALLED' : 'STUNNED', { color: '#ffe08a', stroke: '#3a1f08', size: 1.0 }); await tweens.wait(0.35); },
      async munch(e) { const v = S.enemyViews.get(e.uid); v?.api.act('cast'); audio.play('apple_crunch', { vol: 0.8 }); S.bark(e, vpick(['*munch munch munch*', '*stuffs a whole sandwich in*', '*burp*']), 1.4); await tweens.wait(0.5); },
      async enemyBuff(e, n) { S.popNumber(S.enemyPos(e, 1), `+${n} STR`, { color: '#ffd36a', stroke: '#3a1f08', size: 1.0 }); audio.play('buff'); S.refreshEnemy(e); await tweens.wait(0.3); },
      async reflect(e) { S.bark('player', 'Mirror, mirror!'); S.burst(S.enemyPos(e, 0.9), 'magic', 30); audio.play('glass_shatter', { vol: 0.6 }); audio.play('stone_grind'); await tweens.wait(0.4); },
      async gaze(e) { S.engine.flash(0.3, 0x7dff8a, 0.5); audio.play('stone_grind'); await tweens.wait(0.3); },
      async steal(e, c) { S.tutorialHook('steal', e, c); audio.play('goblin_laugh'); S.bark(e, vpick(e.def.barks.special), 1.5); await tweens.wait(0.3); },
      async lootBack(e, c) { audio.play('coin_single'); S.bark('player', 'My card! You pickpocketing parenthesis.'); },
      async flee(e) { const v = S.enemyViews.get(e.uid); if (v) { tweens.to(v.api.root.position, { x: v.api.root.position.x + 14 }, 0.9, { ease: 'inQuad' }); v.hud.setVisible(false); hud.feed(`${e.def.name} flees!`, 'foe'); } S.bark('player', 'Thief! Come back with my... physics.'); await tweens.wait(0.6); },
      async flute(e) { audio.play('pan_flute'); for (let i = 0; i < 8; i++) S.glowParts.spawn({ pos: [S.enemyPos(e).x, S.enemyPos(e).y + 0.6, 0.5], vel: [vrange(-2, 2), vrange(1, 3), 0], life: 1.6, size: 40, color: '#ffe08a', sprite: 'note', wobble: 1 }); await tweens.wait(0.5); },
      async crash(e, obj) { audio.play('rock_crumble'); audio.play('hit_heavy'); S.engine.shake(0.8); S.engine.hitStop(120); S.burst(S.fieldViews.get(obj.uid)?.group.position.clone().add(new THREE.Vector3(0, 0.8, 0)) || S.enemyPos(e), 'stone', 50); await tweens.wait(0.5); },
      async coverHit(obj, n) { const fv = S.fieldViews.get(obj.uid); if (fv) { S.burst(fv.group.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 'stone', 10); S.popNumber(fv.group.position.clone().add(new THREE.Vector3(0, 1.5, 0)), `-${n}`, { color: '#b8b2b4', stroke: '#211d24', size: 1.0 }); } audio.play('rock_impact'); },
      async steam(t) { S.burst(S.enemyPos(t), 'smoke', 12); audio.play('steam_hiss'); },
      async chain(e) { S.burst(S.enemyPos(e), 'zap', 20); audio.play('electric_zap'); },
      async ricochet(t) { audio.play('spin_whoosh'); },
      async bounce(t) { audio.play('pop'); },
      async launch(f, t) { audio.play('whoosh_heavy'); },
      async shakeTree(f) { audio.play('wood_creak'); },
      async electrify(f) { audio.play('electric_zap'); audio.play('thunder', { vol: 0.5 }); S.engine.flash(0.25, 0xfff3b0, 0.3); },
      async wineFire() { audio.play('fire_whoosh'); S.engine.flash(0.2, 0xf08a2a, 0.4); },
      async blackHole() { audio.play('implosion'); S.engine.flash(0.4, 0x22183f, 0.6); S.engine.shake(0.7); },
      async fallingApple(t) { await S.dropOnto(S.enemyPos(t), { core: 'apple', falling: true }); },
      async moonStrike(t) { await S.dropOnto(S.enemyPos(t), { core: 'gravity', falling: true }); },
      async momentumHit(f, t) { audio.play('boulder_roll', { vol: 0.6 }); },
      async zapFrom(f, t) { S.burst(S.enemyPos(t), 'zap', 16); audio.play('electric_zap'); },
      async leyden() { audio.play('thunder'); S.engine.flash(0.35, 0xfff3b0, 0.4); },
      async pendulum(t) { audio.play('clockwork'); },
      async revive() { S.wear?.trigger('golden_apple'); audio.play('apple_crunch'); S.bark('player', 'A golden apple a day keeps the reaper away!', 2.5); S.burst(S.prof.headWorld(new THREE.Vector3()), 'heal', 50); },
      async endTurn(B) { S.prepT.k = 0; S.syncHand(); S.hand.removeViews([...S.hand.views.keys()].filter((uid) => !B.hand.some((s) => s.cards.some((c) => c.uid === uid))), { x: W() - 7.4, y: -H() + 2.4, s: 0.4 }); audio.play('card_fan', { vol: 0.6 }); await tweens.wait(0.35); },
      async intents(B) { for (const e of B.enemies) S.refreshEnemy(e); S.showResult(B); },
      won() {}, lost() { S.prof.act('die'); S.engine.shake(0.45); S.engine.hitStop(140); audio.play('body_fall', { vol: 0.9 }); S.burst(S.prof.root.position.clone().add(new THREE.Vector3(0, 0.3, 0)), 'smoke', 20); },
      async bark(who, text) { S.bark(who, text); },
    };
  }

  addFieldView(f) {
    const fv = fieldView(f); const slots = [-2.3, -1.0, 0.3, -1.7, -0.4]; const used = [...this.fieldViews.values()].map((x) => x.slotIdx);
    let idx = slots.findIndex((_, i) => !used.includes(i)); if (idx < 0) idx = this.fieldViews.size % slots.length;
    fv.slotIdx = idx; fv.group.position.set(slots[idx], 0, idx >= 3 ? 2.0 : 0.9);
    if (f.type === 'moon') fv.update = ((u) => (dt, t) => { u(dt, t); fv.group.position.set(-3.9 + Math.cos(t * 1.4) * 1.4, 2.3 + Math.sin(t * 2) * 0.2, 0.8 + Math.sin(t * 1.4) * 1.2); })(fv.update);
    if (f.type === 'momentum') fv.update = ((u) => (dt, t) => { u(dt, t); const e = this.battle.enemies.find((x) => x.uid === f.target); const p = e ? this.enemyPos(e, 0.5) : new THREE.Vector3(3, 1, 0); fv.group.position.set(p.x + Math.cos(t * 3) * 1.1, p.y + 0.4, p.z + Math.sin(t * 3) * 0.8); })(fv.update);
    fv.hit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2, 1.6), new THREE.MeshBasicMaterial({ visible: false })); fv.hit.position.y = 1; fv.hit.userData.target = { type: 'object', uid: f.uid }; fv.group.add(fv.hit);
    fv.group.scale.setScalar(0.01); tweens.to(fv.group.scale, { x: 1, y: 1, z: 1 }, 0.5, { ease: 'outBack' });
    this.scene.add(fv.group); this.fieldViews.set(f.uid, fv); this.burst(fv.group.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 'magic', 18);
  }
  addPowerToken(c) {
    this.hudB.addLaw(POWERS[c.id].short || POWERS[c.id].name, POWERS[c.id].flavor); hud.feed(`And lo, the law of ${POWERS[c.id].name} was enacted.`, 'arc');
  }

  async throwProjectile(mv, target) {
    const art = mv.art; const e = this.battle.enemies.find((x) => x.uid === target.uid) || this.battle.alive()[0]; if (!e) return;
    const targets = mv.attack.spread ? this.battle.alive() : [e];
    const from = this.prof.handWorld(1, new THREE.Vector3());
    const flights = targets.map(async (t, i) => {
      const to = this.enemyPos(t);
      if (art.falling) return this.dropOnto(to, art, i * 0.08);
      const obj = projectileModel(art); obj.position.copy(from); this.scene.add(obj);
      const dur = art.fast ? 0.22 : 0.42; const arc = art.fast ? 0.4 : 2.0; const o = { k: 0 };
      await tweens.to(o, { k: 1 }, dur, { delay: i * 0.06, ease: 'inQuad', onUpdate: () => { obj.position.lerpVectors(from, to, o.k); obj.position.y += Math.sin(o.k * Math.PI) * arc; obj.rotation.x += 0.3; obj.rotation.z += art.spin ? 0.6 : 0.15; if (Math.random() < 0.5) this.glowParts.spawn({ pos: [obj.position.x, obj.position.y, obj.position.z], vel: [0, 0, 0], life: 0.35, size: 26, color: art.hot ? '#f08a2a' : art.electric ? '#fff3b0' : '#e8fbff', sprite: 'spark2' }); } });
      this.scene.remove(obj);
    });
    flights.push(this.haloVolley(targets)); // the orbiting apples go with it, flown by the shape of the hand
    await Promise.all(flights);
  }
  /** Isaac's floating apples launch at the foes (orbitapples.js), shaped by the scored hand and scaled by its total */
  haloVolley(targets, dur) {
    if (!this.halo || !targets?.length) return Promise.resolve(); const res = this._lastScore; this._lastScore = null; const e0 = targets[0];
    const tg = targets.map((t) => ({ pos: this.enemyPos(t), e: t }));
    return this.halo.volley(tg, { hand: res?.hand?.id || 'toss', total: res?.total || 0, maxHp: e0?.maxHp || 60, dur }).catch((err) => console.warn('halo', err));
  }
  async dropOnto(to, art, delay = 0) {
    const obj = projectileModel(art); const start = to.clone().add(new THREE.Vector3(vrange(-0.3, 0.3), 7, 0)); obj.position.copy(start); this.scene.add(obj);
    audio.play('whoosh_soft', { delay }); const o = { k: 0 };
    await tweens.to(o, { k: 1 }, 0.45, { delay, ease: 'inQuad', onUpdate: () => { obj.position.lerpVectors(start, to, o.k); obj.rotation.y += 0.2; if (Math.random() < 0.6) this.glowParts.spawn({ pos: [obj.position.x, obj.position.y + 0.4, obj.position.z], vel: [0, 2, 0], life: 0.3, size: 22, color: '#e8fbff', sprite: 'spark2' }); } });
    this.scene.remove(obj);
  }

  eureka(mv) {
    audio.play('eureka'); audio.duckMusic(0.3, 2.5); this.prof.act('cheer'); this.engine.flash(0.18, 0xffe08a, 0.4);
    this.showBanner('Eureka!', mv.name.toUpperCase(), 'arc', 1.0); 
    this.bark('player', mv.special?.note || vpick(['EUREKA! ...I am writing that down.', 'Note to self: that was brilliant.', 'Peer review is for cowards.']), 3);
    for (let i = 0; i < 30; i++) this.glowParts.spawn({ pos: [this.prof.headWorld(new THREE.Vector3()).x, 3, 1], vel: [vrange(-4, 4), vrange(2, 7), vrange(-1, 1)], life: 1.5, size: 40, color: vpick(['#ffe08a', '#e8fbff', '#b48cff']), sprite: 'star4', grav: 4 });
  }

  dispose() {
    this.input.remove(this.handler); this.engine.remove(this); this.prepT?.dispose(); this.rift?.dispose(); this.tut?.dispose(); for (const b of this.barks || []) b.note.dispose(); this.camera.fov = this.baseFov;
    this.ui.scene.remove(this.ui.root); this.heatUI?.dispose(); this.heatUI = null; this.rail?.dispose(); this.rail = null; this.reck?.dispose(); this.reck = null; this.halo?.dispose(); this.halo = null; this.plaque?.dispose(); this.plaque = null; this.marks?.dispose(); this.marks = null; this.hudB.dispose(); this.tooltip.dispose(); this.preview.dispose(); hud.clear(); for (const [, v] of this.hand.views) this.ui.scene.remove(v.group);
    this.numbers.clear(); this.battle = null;
  }
}

function fieldDesc(f) {
  const d = { sapling: 'Grows into an apple tree: free Apples each turn', boulder: `Cover: absorbs ${f.params.guard} damage. Minotaurs hate it.`, rolling: 'Rolls into a foe each turn', puddle: 'Attackers get Wet. Zap it!', coil: 'Zaps the front foe each turn', campfire: 'Burn 2 to all foes each turn', well: 'Your hits +2 v. Nothing escapes.', whirl: 'Foes hit 3 weaker; wind damage', glass: 'Burns the biggest foe each turn', catapult: 'Load a Move: fires x2 next turn', rain: 'All foes Wet each turn', steam: 'All foes Blind', moon: 'Block 4 each turn; Gravity calls it down' };
  return d[f.type] || FIELD_INFO[f.type]?.name || '';
}
function flavorOf(c) { return c.type === 'move' ? 'A permanent combination.' : POWERS[c.id]?.flavor || BASICS[c.id]?.flavor || ''; }
function splitHalf(t) { const i = t.indexOf(' ', Math.floor(t.length / 2)); return i < 0 ? [t] : [t.slice(0, i), t.slice(i + 1)]; }
