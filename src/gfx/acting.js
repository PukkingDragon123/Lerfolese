// ACTING: the procedural performance layer every battle rig shares (Limbo humanoids, the sculpted beasts, the chess
// pieces, the boss adapters). It sits between the rig's own animation (idle / clip, written every frame) and FLEX
// (gfx/ragdoll.js: hit wobble, ragdoll), and adds, additively:
//   * ROOT CHOREOGRAPHY: every attack is a performance on the ground. Anticipation (a crouch, a lean back, the head
//     dropping onto the target) -> the approach (a run toward Isaac, the body turning to face him; the rig's legs cycle
//     from the root's real speed, stride-locked, so feet do not skate) -> the rig's own strike clip, timed so it lands
//     on the impact -> follow-through (an overshoot that settles) -> a held, panting engagement for further blows -> a
//     backpedal home. Ranged foes rear and spit / beat a gust; chargers paw the ground and run THROUGH; fliers swoop.
//   * STRIKE ACCENTS per move set (bite: the neck coils back with the jaw open and SNAPS shut on the impact; claw: the
//     arm cocks out and rakes across; club: overhead and slammed down; kick; stab; spit; gust; charge; rear).
//   * IDLE LIFE: breathing (heavier after exertion), the head tracking Isaac, weight settling.
//   * HIT REACTIONS: a flinch scaled to the blow; a big one staggers it back a step on its own feet.
//   Springs everywhere (core/tween.js Spring), a stride-locked gait for the Limbo base, bone poses by ROLE (found by
//   name on any rig), all written into Flex.extra so the ragdoll and the stagger keep working on top.
//   const P = new Performer(view, S); per frame: api.update(dt); P.update(dt); flex.update(dt)
//   await P.strike({ style?, quick?, big? })  -> resolves on the impact frame;  P.flinch(dmg, frac, dir); P.knock(dir, k); P.cast(); P.die()
import * as THREE from 'three';
import { Spring } from '../core/tween.js';
import { audio } from '../core/audio.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4();

// ---------------------------------------------------------------- move sets: what each family does with its body
export const MOVES = {
  satyr: ['club', 'kick'], medusa: ['bite', 'claw'], kobalos: ['claw', 'stab'], minotaur: ['club', 'charge'], minotaur_king: ['club', 'charge'],
  hydra: ['bite'], hydra_elder: ['bite'], hydra_head: ['bite'], harpy: ['claw', 'gust'], centaur: ['rear', 'stab'], wolf: ['bite'], spartoi: ['club', 'stab'],
  cyclops: ['club'], chimera: ['bite', 'spit'], talos: ['club'], frog_wizard: ['spit'], bookworm_queen: ['bite'], bookworm: ['bite'], sphinx: ['claw', 'bite'],
  eagle: ['claw', 'gust'], raccoon: ['claw', 'bite'], karkinos: ['claw'], boar: ['charge', 'bite'], stymphalian: ['gust', 'claw'], salamander: ['spit', 'bite'],
  ice_nymph: ['spit', 'claw'], siren: ['claw', 'spit'], teumessian_fox: ['bite'], empusa: ['claw', 'bite'], automaton: ['club'], magnet_golem: ['club'],
  bronze_bull: ['charge', 'rear'], ladon: ['bite'], naga: ['bite'], yaksha: ['club', 'stomp'], yak_rook: ['club', 'stomp'], kinnaree: ['gust', 'claw'], singha: ['claw', 'bite'], gate_singha: ['claw', 'bite'], garuda: ['claw', 'gust'], black_pawn: ['stab'], pawn_guard: ['stab'], board_pawn: ['stab'], black_knight: ['rear', 'stab'],
  krasue: ['bite'], hera: ['bite'], ratchasi: ['claw', 'bite'], maeng_bong: ['bite', 'spit'], suvannamaccha: ['claw', 'spit'], gajasiha: ['charge', 'bite'], hasadiling: ['claw', 'gust'], wanon: ['claw', 'bite'],
  board_knight: ['stab'], oracle_bishop: ['spit', 'club'], board_bishop: ['spit'], rook_titan: ['club'], black_queen: ['claw', 'bite'], pessokrator: ['club', 'claw'],
};
const SPIT = { salamander: 'fire', chimera: 'fire', ice_nymph: 'ice', frog_wizard: 'venom', siren: 'water', oracle_bishop: 'light', board_bishop: 'light', suvannamaccha: 'water', maeng_bong: 'venom' };
// reach beyond the body (m, before size scaling) and how far the final lunge travels
const REACH = { bite: 0.15, claw: 0.3, club: 0.45, stab: 0.6, kick: 0.3, rear: 0.3, stomp: 0.35, charge: -0.2 };

// ---------------------------------------------------------------- bones by role (Limbo base names, then the beasts kit)
const NAMES = {
  earL: ['ear_L'], earR: ['ear_R'], pelvis: ['hips', 'pelvis'], spine: ['spine', 'spine1', 'back1'], chest: ['chest', 'spine3', 'withers', 'spine2'], neck: ['neck', 'neck1', 'n3'], neck2: ['neck2', 'n5'], head: ['head'], jaw: ['jaw'],
  uarmR: ['uarmR'], farmR: ['farmR'], handR: ['handR'], uarmL: ['uarmL'], farmL: ['farmL'], handL: ['handL'],
  thighL: ['thighL'], shinL: ['shinL'], footL: ['footL'], thighR: ['thighR'], shinR: ['shinR'], footR: ['footR'],
  fLegR: ['farm_R'], fKneeR: ['fore_R'], fLegL: ['farm_L'], fKneeL: ['fore_L'], hLegR: ['thigh_R'], hKneeR: ['shin_R'], hLegL: ['thigh_L'], hKneeL: ['shin_L'],
};
export function boneRoles(flex) {
  const by = new Map(); for (const B of flex?.bones || []) if (!by.has(B.name)) by.set(B.name, B.b);
  const R = {}; for (const [role, list] of Object.entries(NAMES)) { const n = list.find((x) => by.has(x)); if (n) R[role] = n; }
  R.tail = [...by.keys()].filter((n) => /^tail\d*$/.test(n)).sort(); R.limbo = !!(R.thighL && R.uarmR && ((by.get('thighL')?.userData?.rigBone && !by.get('thighL').isBone) || by.get('thighL')?.userData?.humanGait)); // (the Himmapan's Blender humanoids opt in: models/beasts/thai.js)
  R.quad = !!(R.fLegR && R.hLegR); R.headObj = R.head ? by.get(R.head) : null; return R;
}

// ---------------------------------------------------------------- the performer
export class Performer {
  constructor(v, S) {
    this.v = v; this.S = S; this.api = v.api; this.root = v.api.root; this.flex = v.flex; this.id = v.e.id; this.def = v.e.def;
    this.R = boneRoles(v.flex); this.moves = MOVES[this.id] || (this.R.quad ? ['bite'] : ['claw']); this.static = !!v.e.def.isHead; this.flying = !!v.e.def.flying;
    this.base = this.root.position.clone(); this.baseRy = this.root.rotation.y; this.off = new THREE.Vector3(); this.yaw = 0; this.active = false; this.dead = false;
    const sp = (w, z) => new Spring(0, w, z);
    this.c = { crouch: sp(11, 0.6), lean: sp(10, 0.55), headP: sp(13, 0.5), jaw: sp(26, 0.5), wind: sp(12, 0.62), strike: sp(24, 0.55), lookY: sp(5, 0.8), lookP: sp(5, 0.8), kb: sp(9, 0.42), kbz: sp(9, 0.42), exert: sp(1.2, 1) };
    this.style = this.moves[0]; this.gen = 0; this.jobs = []; this.holdT = 0; this.gaitPh = Math.random() * TAU; this.gaitK = 0; this.last = null; this.t = Math.random() * 9; this.foot = 0; this.trail = 0; this.bob = 0;
  }
  get h() { return this.v.h || 1.6; }
  get busy() { return this.active; }
  // ---- timing: during(sec, fn(k, dt)) resolves after sec of performer time (aborted by a newer action)
  during(sec, fn) { return new Promise((res) => this.jobs.push({ t: 0, sec: Math.max(0.001, sec), fn, res, gen: this.gen })); }
  cancel() { this.gen++; for (const j of this.jobs) j.res(false); this.jobs = []; }
  /** world-space: Isaac's feet and the direction to him */
  target() { const P = this.S.profHome || this.S.prof?.root.position || new THREE.Vector3(-3.5, 0, 0.9); return P; } // (his home spot: a knock or a cinematic never sends a foe running after a moving point)
  pick(it) { if (it?.charge && this.moves.includes('charge')) return 'charge'; if (it?.charge) return 'charge'; const m = this.moves.filter((x) => x !== 'charge' || it?.charge); const i = ((it?.hits || 1) + (this.v.e.turn || 0)) % Math.max(1, m.length); return m[i] || 'claw'; }
  mouth(out = new THREE.Vector3()) { const H = this.R.headObj; if (H) { H.getWorldPosition(out); _v.set(Math.sin(this.root.rotation.y), 0, Math.cos(this.root.rotation.y)); return out.addScaledVector(_v, 0.12 * this.h).add(_w.set(0, -0.02 * this.h, 0)); } return out.copy(this.root.position).add(_w.set(0, this.h * 0.75, 0)); }
  faceYaw() { const T = this.target(); const d = _v.subVectors(T, this.root.position); return wrap(Math.atan2(d.x, d.z) - this.baseRy) * 0.85; }

  // ================================================================ the strike (resolves on the impact frame)
  async strike(o = {}) {
    if (this.dead) return; const style = o.style || this.pick(o.it); this.style = style;
    if (this.static) { this.api.act('attack'); await this.waitT(this.api.impactTime ?? 0.35); return; }
    if (style === 'spit' || style === 'gust') return this.ranged(style, o);
    if (style === 'charge') return this.charge(o);
    const quick = o.quick && this.active && this.off.length() > 0.5; this.cancel(); const gen = this.gen; this.active = true; this.holdT = 0;
    const h = this.h, T = this.target(), dir = _w.subVectors(T, this.base).setY(0); const dist = Math.min(14, dir.length()); dir.normalize(); const D = dir.clone();
    const stand = 0.35 + 0.18 * h + (REACH[style] ?? 0.4) * Math.min(1.6, 0.7 + h * 0.3); const lungeL = 0.3 + 0.12 * h; const goal = Math.max(0, dist - stand - lungeL); // stand: centre to centre at the impact
    const yaw0 = this.yaw, yaw1 = this.faceYaw(); const C = this.c; const big = !!o.big || h > 2.4;
    const windT = quick ? 0.16 : clamp(0.3 + 0.07 * h, 0.3, 0.62) * (big ? 1.15 : 1); const run = clamp(7.4 - 0.9 * h, 3.8, 6.8);
    // 1. anticipation: crouch, lean back, the head drops onto the target; a short pull-back step (or a coil if already close)
    const from = this.off.clone(); const back = from.clone().addScaledVector(D, quick ? -0.22 : -0.18 - 0.05 * h);
    C.wind.target = 1; C.strike.target = 0; C.crouch.target = quick ? 0.55 : 0.75; C.lean.target = -0.55; C.headP.target = 0.25; if (style === 'bite') C.jaw.target = 0.55;
    if (!quick) audio.play('whoosh_soft', { vol: 0.25, rate: 0.7, minGap: 0.2 });
    await this.during(windT, (k) => { const e = ss(0, 1, k); this.off.lerpVectors(from, back, e); this.yaw = yaw0 + (yaw1 - yaw0) * ss(0, 0.7, k); }); if (gen !== this.gen) return;
    // 2. the approach: a run on its own feet (the gait reads the root's speed), leaning into it, the strike clip starting late
    const imp = clamp(this.api.impactTime ?? 0.4, 0.12, 0.7); const lunge = 0.12; let fired = false;
    const fire = () => { if (fired) return; fired = true; this.api.act('attack'); };
    const p0 = this.off.clone(), p1 = D.clone().multiplyScalar(goal); const len = p0.distanceTo(p1); const runT = len > 0.05 ? clamp(len / run, 0.18, 2.4) : 0;
    C.crouch.target = 0.35; C.lean.target = 0.45; C.headP.target = 0.1;
    if (runT > 0) await this.during(runT, (k) => { const e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; this.off.lerpVectors(p0, p1, e); if (this.flying) this.off.y = -Math.sin(k * Math.PI * 0.5) * Math.max(0, this.base.y - 0.9) * 0.85; if (runT - k * runT <= imp - lunge) fire(); });
    if (gen !== this.gen) return; fire();
    // 3. plant + the rig's own wind-up, then the explosive final lunge: impact
    const plantT = Math.max(0.05, imp - lunge - (runT > 0 ? Math.min(runT, imp - lunge) : 0)); C.crouch.target = 0.6; C.lean.target = -0.2;
    await this.during(plantT, () => {}); if (gen !== this.gen) return;
    const q0 = this.off.clone(), q1 = q0.clone().addScaledVector(D, lungeL); C.wind.target = 0; C.strike.target = 1; C.lean.target = 0.75; C.crouch.target = style === 'club' ? 0.9 : 0.45; C.headP.target = style === 'bite' ? -0.1 : 0.15;
    await this.during(lunge, (k) => { this.off.lerpVectors(q0, q1, k * k); if (this.flying) this.off.y = -Math.max(0, this.base.y - 0.9) * (0.85 + 0.15 * k); }); if (gen !== this.gen) return;
    if (style === 'bite') { C.jaw.target = 0; C.jaw.value = 0.6; C.jaw.vel = -30; C.headP.kick(-3); } // the jaw SNAPS shut on the impact
    this.impactFx(style, D, big);
    // 4. follow-through: an overshoot that settles, then a held, panting engagement (more blows may come)
    const f0 = this.off.clone(), f1 = f0.clone().addScaledVector(D, 0.12 + 0.04 * h);
    this.during(0.26, (k) => { this.off.lerpVectors(f0, f1, Math.sin(k * Math.PI) * 0.9); if (k > 0.5) { C.strike.target = 0.35; C.lean.target = 0.25; C.crouch.target = 0.35; } }).then((ok) => { if (ok !== false && gen === this.gen) { this.holdT = 0.75; C.exert.target = 1; } });
  }
  waitT(s) { return this.during(s, () => {}); }
  /** a blow landed: dust and weight at the feet, a bite's spray, a club's slam */
  impactFx(style, D, big) {
    const F = this.S.fx3d, h = this.h; const feet = this.root.position.clone(); feet.y = 0.05;
    F?.dust(feet.clone().addScaledVector(D, 0.3), big ? 10 : 5); this.S.engine?.shake?.(Math.min(0.35, 0.06 + h * 0.05) * (style === 'club' || style === 'rear' || style === 'stomp' ? 1.5 : 1));
    if (style === 'stomp') { F?.shockwave?.(feet.clone().addScaledVector(D, 0.45), 0.7 + h * 0.2, { dust: true }); F?.dust(feet.clone().addScaledVector(D, 0.5), 12); audio.play('hoof_stomp', { vol: 0.6, rate: 0.6, minGap: 0.1 }); }
    if (style === 'club' || style === 'rear') F?.shockwave?.(feet.clone().addScaledVector(D, 0.9 + 0.2 * h), 0.5 + h * 0.18, { dust: true });
    if (style === 'bite') audio.play('apple_crunch', { vol: 0.35, rate: 0.6, minGap: 0.1 });
  }
  // ================================================================ ranged: rear back, then spit / beat a gust at Isaac
  async ranged(style, o) {
    this.cancel(); const gen = this.gen; this.active = true; this.holdT = 0; const C = this.c, h = this.h; const yaw0 = this.yaw, yaw1 = this.faceYaw();
    const T = this.target(); const D = _w.subVectors(T, this.base).setY(0).normalize().clone(); const from = this.off.clone(), step = from.clone().addScaledVector(D, 0.35 + 0.1 * h);
    C.wind.target = 1; C.strike.target = 0; C.crouch.target = 0.3; C.lean.target = -0.8; C.headP.target = -0.45; C.jaw.target = style === 'spit' ? 0.9 : 0.2;
    await this.during(o.quick ? 0.2 : clamp(0.38 + 0.05 * h, 0.38, 0.6), (k) => { this.off.lerpVectors(from, step, ss(0, 1, k)); this.yaw = yaw0 + (yaw1 - yaw0) * ss(0, 0.6, k); if (this.flying) this.off.y = Math.sin(k * Math.PI * 0.5) * 0.35; }); if (gen !== this.gen) return;
    this.api.act('attack'); C.wind.target = 0; C.strike.target = 1; C.lean.target = 0.6; C.headP.target = 0.35; C.crouch.target = 0.5; C.lean.kick(6);
    const mouth = this.mouth(new THREE.Vector3()); const to = this.S.prof?.headWorld?.(new THREE.Vector3()) || T.clone().add(_v.set(0, 1.3, 0)); const F = this.S.fx3d; const fly = 0.3;
    if (style === 'spit') { F?.spit?.(mouth, to.clone().add(_v.set(0, -0.35, 0)), SPIT[this.id] || 'venom', fly); audio.play('sizzle', { vol: 0.3, rate: 1.4, minGap: 0.1 }); }
    else { F?.gust?.(mouth.clone().add(_v.set(0, -0.2 * h, 0)), to, fly); audio.play('whoosh_heavy', { vol: 0.5, rate: 0.8, minGap: 0.1 }); }
    await this.during(fly, (k) => { if (this.flying) this.off.y = 0.35 * (1 - k); }); if (gen !== this.gen) return;
    C.jaw.target = 0; this.during(0.3, () => {}).then((ok) => { if (ok !== false && gen === this.gen) { this.holdT = 0.5; C.strike.target = 0; C.lean.target = 0; C.headP.target = 0; C.exert.target = 1; } });
  }
  // ================================================================ charge: paw the ground, head down, run THROUGH
  async charge(o) {
    this.cancel(); const gen = this.gen; this.active = true; this.holdT = 0; const C = this.c, h = this.h; const yaw0 = this.yaw, yaw1 = this.faceYaw();
    const T = this.target(); const D = _w.subVectors(T, this.base).setY(0); const dist = Math.min(14, D.length()); D.normalize(); const Dn = D.clone();
    const from = this.off.clone(), back = from.clone().addScaledVector(Dn, -0.45); C.wind.target = 1; C.crouch.target = 0.8; C.lean.target = 0.5; C.headP.target = 0.6;
    const F = this.S.fx3d; let paws = 0;
    await this.during(0.75, (k) => { this.off.lerpVectors(from, back, ss(0, 0.4, k)); this.yaw = yaw0 + (yaw1 - yaw0) * ss(0, 0.4, k); const n = Math.floor(k * 3); if (n > paws) { paws = n; F?.dust(this.root.position.clone().addScaledVector(Dn, 0.4 * h).setY(0.05), 6); this.S.engine?.shake?.(0.06); audio.play('hoof_stomp', { vol: 0.35, minGap: 0.12 }); } }); if (gen !== this.gen) return;
    this.api.act('attack'); const p0 = this.off.clone(), p1 = Dn.clone().multiplyScalar(Math.max(0, dist - 0.7 - 0.25 * h)); const runT = clamp(p0.distanceTo(p1) / 9.5, 0.25, 2); C.crouch.target = 0.4; C.lean.target = 0.8;
    await this.during(runT, (k) => { this.off.lerpVectors(p0, p1, k * k * (1.6 - 0.6 * k)); this.trail += 1; if (this.trail % 3 === 0) F?.dust(this.root.position.clone().setY(0.05), 3); }); if (gen !== this.gen) return;
    this.impactFx('rear', Dn, true); this.S.engine?.hitStop?.(70); C.strike.target = 1; C.wind.target = 0;
    const s0 = this.off.clone(), s1 = s0.clone().addScaledVector(Dn, 0.45); // the skid
    this.during(0.4, (k) => { this.off.lerpVectors(s0, s1, 1 - (1 - k) ** 2); if (k < 0.7 && Math.random() < 0.5) F?.dust(this.root.position.clone().setY(0.05), 2); }).then((ok) => { if (ok !== false && gen === this.gen) { this.holdT = 0.35; C.strike.target = 0; C.lean.target = 0; C.headP.target = 0.1; C.exert.target = 1; } });
  }
  /** a spell / buff / guard: rear up, swell, release (non-blocking) */
  cast() { if (this.dead || this.static) return; const C = this.c; C.lean.target = -0.6; C.headP.target = -0.4; C.crouch.target = 0.2; C.jaw.target = 0.35; C.wind.target = 0.6; this.during(0.5, () => {}).then(() => { C.lean.target = 0.2; C.headP.target = 0.1; C.jaw.target = 0; C.wind.target = 0; C.lean.kick(4); this.during(0.4, () => {}).then(() => { C.lean.target = 0; C.headP.target = 0; C.crouch.target = 0; }); }); }
  /** walk home (backpedal, still facing Isaac), then turn back to the slot's facing */
  async recover() {
    const gen = this.gen; const C = this.c; C.strike.target = 0; C.wind.target = 0; C.lean.target = -0.1; C.crouch.target = 0.15; C.headP.target = 0; C.jaw.target = 0;
    const p0 = this.off.clone(); const L = p0.length(); const walk = clamp(3.4 - 0.3 * this.h, 2.2, 3.4);
    if (L > 0.02) await this.during(Math.max(0.3, L / walk), (k) => { const e = k * k * (3 - 2 * k); this.off.copy(p0).multiplyScalar(1 - e); }); if (gen !== this.gen) return;
    C.lean.target = 0; C.crouch.target = 0; const y0 = this.yaw; await this.during(0.35, (k) => { this.yaw = y0 * (1 - ss(0, 1, k)); }); if (gen !== this.gen) return;
    this.off.set(0, 0, 0); this.yaw = 0; this.active = false;
  }
  // ================================================================ hit reactions
  /** a blow from Isaac: flinch scaled to its share of the foe's HP; a big one staggers it back a step */
  flinch(dmg, frac, dir) {
    if (this.dead || this.static) return; const C = this.c; const k = clamp(frac * 3.2 + dmg / 60, 0.15, 1.3);
    C.headP.kick(-9 * k); C.lean.kick(-7 * k); C.crouch.kick(5 * k); this.knock(dir, 0.6 * k);
    const ry = this.root.rotation.y, lx = dir.x * Math.cos(ry) - dir.z * Math.sin(ry); C.lookY.kick(clamp(lx * 9, -9, 9) * k); this.shud = Math.max(this.shud || 0, k); // the head whips away from the blow; a shudder runs through the body
    if (k > 0.55 && !this.active) { // stagger: a step back on its own feet, then a step forward again
      this.cancel(); const gen = this.gen; this.active = true; const p0 = this.off.clone(), p1 = p0.clone().addScaledVector(_v.copy(dir).setY(0).normalize(), 0.35 + 0.35 * k);
      this.during(0.32, (q) => { this.off.lerpVectors(p0, p1, 1 - (1 - q) ** 2); }).then((ok) => { if (ok !== false && gen === this.gen) this.holdT = 0.35; });
    }
  }
  /** a spring shove (replaces the old root-x knock for performed rigs) */
  knock(dir, k) { this.c.kb.kick(dir.x * k * 7); this.c.kbz.kick(dir.z * k * 7); }
  die() { this.dead = true; this.cancel(); }

  // ================================================================ per frame (after api.update, before flex.update)
  update(dt) {
    if (this.dead) return; this.t += dt; const C = this.c;
    for (const k in C) C[k].update(dt);
    for (let i = this.jobs.length - 1; i >= 0; i--) { const j = this.jobs[i]; if (j.gen !== this.gen) { this.jobs.splice(i, 1); j.res(false); continue; } j.t += dt; j.fn(Math.min(1, j.t / j.sec), dt); if (j.t >= j.sec) { this.jobs.splice(i, 1); j.res(true); } }
    if (this.holdT > 0 && !this.jobs.length) { this.holdT -= dt; if (this.holdT <= 0) this.recover(); }
    C.exert.target = Math.max(0, C.exert.target - dt * 0.15); this.shud = (this.shud || 0) * Math.exp(-dt * 3.5);
    // root: base + offset + knockback (only while performing; otherwise the slot stays free for cinematics)
    const kbx = C.kb.value * 0.1, kbz = C.kbz.value * 0.1; const live = this.active || Math.abs(kbx) + Math.abs(kbz) > 0.002 || this.off.lengthSq() > 1e-6;
    const ry = this.root.rotation.y; const crouchY = -C.crouch.value * 0.07 * this.h * (this.flying ? 0 : 1);
    if (live) { this.root.position.set(this.base.x + this.off.x + kbx, this.base.y + this.off.y + crouchY + this.bob, this.base.z + this.off.z + kbz); this.root.rotation.y = this.baseRy + this.yaw; }
    else { this.base.copy(this.root.position); this.baseRy = ry; this.yaw = 0; }
    // the gait: stride-locked from the root's real ground speed (signed along the facing), for the Limbo base
    const p = this.root.position; let sp = 0; if (this.last && dt > 0) { _v.subVectors(p, this.last).setY(0); const fy = this.root.rotation.y; sp = (_v.x * Math.sin(fy) + _v.z * Math.cos(fy)) / dt; } (this.last ||= new THREE.Vector3()).copy(p);
    const runK = clamp(Math.abs(sp) / 5, 0, 1); this.gaitK += ((Math.abs(sp) > 0.25 ? 1 : 0) - this.gaitK) * Math.min(1, dt * 10); const cyc = 0.8 * this.h * (1 + 0.6 * runK); this.gaitPh += (sp * dt / cyc) * TAU;
    this.bob = this.R.limbo && !this.flying ? -Math.abs(Math.cos(this.gaitPh)) * 0.03 * this.h * this.gaitK : 0;
    const fp = Math.floor(this.gaitPh / Math.PI); if (fp !== this.foot) { this.foot = fp; if (this.gaitK > 0.5 && !this.flying) { if (this.h > 2.2) { this.S.fx3d?.dust(p.clone().setY(0.05), 3); this.S.engine?.shake?.(0.04); audio.play('hoof_stomp', { vol: 0.18, rate: 0.7, minGap: 0.15 }); } else if (Math.random() < 0.4) this.S.fx3d?.dust(p.clone().setY(0.05), 2); } }
    this.pose(dt, runK);
  }
  /** the additive bone pose: look, breath, crouch, lean, gait, and the move set's accent */
  pose(dt, runK) {
    const F = this.flex; if (!F) return; const R = this.R, C = this.c, X = {}; F.extra = X; const add = (n, x = 0, y = 0, z = 0) => { if (!n) return; const o = (X[n] ||= [0, 0, 0]); o[0] += x; o[1] += y; o[2] += z; };
    const w = C.wind.value, s = C.strike.value, cr = C.crouch.value, ln = C.lean.value, t = this.t;
    // look at Isaac (eyes on the target during an attack)
    const H = R.headObj; if (H) { this.root.updateMatrixWorld(); const tg = this.S.prof?.headWorld?.(_v) || _v.set(-3.5, 1.6, 0.9); _m.copy(this.root.matrixWorld).invert(); tg.applyMatrix4(_m); H.getWorldPosition(_w).applyMatrix4(_m);
      const dx = tg.x - _w.x, dy = tg.y - _w.y, dz = tg.z - _w.z; C.lookY.target = clamp(Math.atan2(dx, dz), -0.9, 0.9) * (this.active ? 1 : 0.75); C.lookP.target = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.35, 0.35); }
    const ly = C.lookY.value, lp = C.lookP.value; add(R.head, lp * 0.6 + C.headP.value * 0.5, ly * 0.55); add(R.neck, lp * 0.3 + C.headP.value * 0.25, ly * 0.3); add(R.neck2, C.headP.value * 0.15, ly * 0.15);
    // breathing (heavier after exertion) and a slow settling of weight
    const ex = C.exert.value, br = Math.sin(t * (1.6 + ex * 2.2)) * (0.022 + ex * 0.035); add(R.chest, br); add(R.spine, br * 0.5, Math.sin(t * 0.43) * 0.03);
    if (R.jaw) add(R.jaw, Math.max(0, C.jaw.value) * 0.55 + Math.max(0, ex * 0.08 * (0.5 + 0.5 * Math.sin(t * 3.8))));
    // crouch (knees bend, the root drops in update) and the lean (spine; quads pitch a little at the root)
    if (R.limbo) { const c = clamp(cr, -0.3, 1.2); for (const sd of ['L', 'R']) { add(R['thigh' + sd], -0.55 * c); add(R['shin' + sd], 1.1 * c); add(R['foot' + sd], -0.55 * c); } }
    if (R.quad) { add(R.hLegL, -0.25 * cr); add(R.hLegR, -0.25 * cr); add(R.hKneeL, 0.4 * cr); add(R.hKneeR, 0.4 * cr); add(R.fLegL, 0.15 * cr); add(R.fLegR, 0.15 * cr); add(R.fKneeL, -0.3 * cr); add(R.fKneeR, -0.3 * cr); }
    add(R.spine, 0.22 * ln); add(R.chest, 0.2 * ln); F.pitch = R.limbo ? 0 : clamp(ln * 0.08, -0.12, 0.12);
    // the gait (Limbo base: legs swing and plant, the swing knee folds, arms counter-swing)
    const gk = this.gaitK; if (R.limbo && gk > 0.01 && !this.flying) { const ph = this.gaitPh, sL = Math.sin(ph), cL = Math.cos(ph), sw = (c) => Math.pow(Math.max(0, c), 1.3); const A = 0.5 + 0.3 * runK;
      add(R.thighL, -A * sL * gk); add(R.thighR, A * sL * gk); add(R.shinL, (0.1 + (0.95 + 0.5 * runK) * sw(cL)) * gk); add(R.shinR, (0.1 + (0.95 + 0.5 * runK) * sw(-cL)) * gk);
      add(R.footL, (-0.28 * sw(cL) + 0.2 * sL) * gk); add(R.footR, (-0.28 * sw(-cL) - 0.2 * sL) * gk); const arms = gk * (1 - Math.max(w, s));
      add(R.uarmL, 0.45 * sL * arms); add(R.uarmR, -0.45 * sL * arms); add(R.farmL, -0.4 * runK * arms); add(R.farmR, -0.4 * runK * arms); add(R.chest, 0.08 * runK * gk, 0.12 * sL * gk); }
    if (R.quad && gk > 0.01) add(R.chest, 0, 0.05 * Math.sin(this.gaitPh) * gk);
    const sh = this.shud || 0; if (sh > 0.01) { add(R.chest, Math.sin(t * 41) * 0.035 * sh, Math.sin(t * 33) * 0.03 * sh); add(R.neck, 0, 0, Math.sin(t * 37) * 0.045 * sh); add(R.spine, Math.sin(t * 29 + 1) * 0.02 * sh); }
    if (w > 0.02 && s < 0.1) { const tr = Math.sin(t * 52) * 0.012 * w; add(R.chest, tr); add(R.neck, -tr, tr * 0.5); } // coiled: a fine tremble while it gathers itself
    const pin = Math.max(w * (1 - s * 0.5), Math.min(1, sh)) * 0.5; add(R.earL, -0.6 * pin, 0, -0.3 * pin); add(R.earR, -0.6 * pin, 0, 0.3 * pin); // ears flatten for the attack and after a blow
    for (let i = 0; i < R.tail.length; i++) add(R.tail[i], -0.12 * w + 0.1 * s, Math.sin(t * 2.2 - i * 0.7) * (0.05 + 0.1 * ex) * (1 + i * 0.2) + 0.25 * s * Math.sin(t * 9 - i));
    // the move set's accent: w = the wind-up, s = the strike
    const st = this.active ? this.style : null; const a = w * (1 - s);
    if (st === 'bite') { add(R.neck, -0.35 * a + 0.4 * s); add(R.neck2, -0.25 * a + 0.3 * s); add(R.head, -0.25 * a + 0.12 * s); if (R.limbo) { add(R.uarmL, -1.3 * s - 0.4 * a, 0, 0.5 * a); add(R.uarmR, -1.3 * s - 0.4 * a, 0, -0.5 * a); add(R.farmL, -0.8 * a - 0.2 * s); add(R.farmR, -0.8 * a - 0.2 * s); } if (R.quad) { add(R.fLegL, -0.35 * s); add(R.fLegR, -0.35 * s); } }
    if (st === 'claw') { if (R.uarmR) { add(R.uarmR, -1.4 * a - 1.2 * s, 0.3 * s, -0.9 * a + 0.6 * s); add(R.farmR, -1.3 * a - 0.15 * s); add(R.handR, 0.6 * a - 0.4 * s); add(R.chest, 0, -0.45 * a + 0.55 * s); add(R.uarmL, -0.4 * a, 0, 0.45 * a); }
      if (R.quad) { add(R.fLegR, -1.1 * a - 0.4 * s, 0, -0.2 * a); add(R.fKneeR, 0.9 * a - 0.2 * s); F.pitch += -0.12 * a; } }
    if (st === 'club') { if (R.uarmR) { add(R.uarmR, -2.7 * a - 0.95 * s, 0, -0.15 * a); add(R.farmR, -0.5 * a - 0.15 * s); add(R.uarmL, -2.2 * a - 0.8 * s, 0, 0.2 * a); add(R.farmL, -0.5 * a); add(R.chest, -0.25 * a + 0.45 * s, -0.25 * a + 0.15 * s); add(R.spine, -0.12 * a + 0.2 * s); }
      if (R.quad) { F.pitch += -0.2 * a + 0.1 * s; add(R.fLegL, -0.9 * a + 0.3 * s); add(R.fLegR, -0.9 * a + 0.3 * s); } }
    if (st === 'stab') { if (R.uarmR) { add(R.uarmR, 0.55 * a - 1.55 * s, 0, -0.2 * a); add(R.farmR, -1.6 * a - 0.1 * s); add(R.chest, 0, -0.5 * a + 0.45 * s); add(R.uarmL, -0.7 * a + 0.4 * s, 0, 0.4 * a); add(R.thighL, -0.5 * s); add(R.shinL, 0.4 * s); add(R.thighR, 0.3 * s); } }
    if (st === 'kick' && R.thighR) { add(R.thighR, -0.9 * a - 1.5 * s); add(R.shinR, 1.4 * a + 0.1 * s); add(R.footR, 0.3 * s); add(R.spine, -0.25 * (a + s)); add(R.uarmL, -0.6 * s, 0, 0.6 * (a + s)); add(R.uarmR, -0.4 * a, 0, -0.6 * (a + s)); }
    if (st === 'rear') { if (R.quad) { F.pitch += -0.5 * a + 0.08 * s; add(R.fLegL, -1.3 * a + 0.2 * s); add(R.fLegR, -1.0 * a + 0.4 * s); add(R.fKneeL, 1.2 * a); add(R.fKneeR, 1.1 * a); add(R.hKneeL, 0.3 * a); add(R.hKneeR, 0.3 * a); }
      if (R.uarmR) { add(R.uarmR, -2.4 * a - 1.0 * s); add(R.farmR, -0.4 * a); } }
    if (st === 'charge') { add(R.neck, 0.35 * (w + s)); add(R.head, 0.25 * (w + s)); }
    if (st === 'stomp' && R.thighR) { add(R.thighR, -1.25 * a + 0.1 * s); add(R.shinR, 1.35 * a - 0.05 * s); add(R.footR, 0.35 * a); add(R.spine, -0.12 * a + 0.22 * s, 0, 0.12 * a); add(R.chest, -0.1 * a + 0.2 * s); add(R.thighL, 0.15 * a - 0.3 * s); add(R.shinL, 0.25 * a + 0.5 * s); add(R.uarmL, -0.3 * a, 0, 0.7 * a + 0.3 * s); add(R.uarmR, -0.2 * a, 0, -0.6 * a - 0.3 * s); add(R.head, 0.15 * s); } // a giant's stamp: the knee comes up, the whole weight comes down
    if (st === 'spit' || st === 'gust') { add(R.neck, -0.3 * a + 0.35 * s); add(R.head, -0.2 * a + 0.15 * s);
      if (st === 'gust' && R.uarmR) { add(R.uarmL, -0.6 * a, 0, 1.5 * a + 0.2 * s); add(R.uarmR, -0.6 * a, 0, -1.5 * a - 0.2 * s); add(R.farmL, -0.3 * a); add(R.farmR, -0.3 * a); }
      if (st === 'spit' && R.uarmR) { add(R.uarmL, -0.8 * a - 1.2 * s, 0, 0.6 * a); add(R.uarmR, -0.8 * a - 1.2 * s, 0, -0.6 * a); } }
  }
}
