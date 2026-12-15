// ISAAC'S FLOATING APPLES: a small halo of real apples (the lofted, hand-painted apple of models/professor.js, never a
// sphere) that orbit him and are his weapons. Each apple is a little body on a spring: it chases its slot on a tilted,
// bobbing orbit round his chest, so it lags and swings out when he turns or walks, bunches up when the halo is
// "charged" (a strike is being counted) and spins faster as the APPLE HEAT rises (heat.js makes them glow and smoke).
// On a strike they LAUNCH, by the shape of the hand (scoring.js HANDS):
//   toss / pair / two pair -> ARC: flung on true gravity parabolas (pairs cross on different heights)
//   reaction -> CURVE: the path bends round a gravity lens (space ripples where it turns)
//   triple   -> SLAM: they climb above the foe, hang, and are hammered down (a debris shockwave)
//   compound -> SEEDS: the apple bursts mid-flight into a spray of pips
//   full orbit -> ORBIT: they circle the foe, then converge
//   quartet  -> FREEZE: they stop dead round the foe inside time-frozen glass, then snap in all at once
//   law of nature -> LAW: every apple spirals in on golden force trails into a lens
// Each impact is scaled by the reckoner's score (tier 0..4, fx3d.appleImpact). Afterwards an apple bounces off and is
// pulled home by its spring, or (slam / seeds) it is spent and REGROWS in its slot with a little burst of leaves.
import * as THREE from 'three';
import { makeApple } from './professor.js';
import { audio } from '../core/audio.js';

const TAU = Math.PI * 2, G = new THREE.Vector3(0, -9.8, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const FLIGHT = { toss: 'arc', pair: 'arc', twopair: 'arc', reaction: 'curve', triple: 'slam', compound: 'seeds', orbit: 'orbit', quartet: 'freeze', law: 'law' };
/** Newton's act for each flight (professor.js choreography) */
export const FLIGHT_ACT = { arc: 'throw', curve: 'spin', slam: 'gravity', seeds: 'hurl', orbit: 'spin', freeze: 'timestop', law: 'gravity' };
/** spectacle tier from the score: the raw number, or its bite out of the foe's health, whichever is bigger */
export function tierOf(total, maxHp = 100) { const a = total >= 1500 ? 4 : total >= 600 ? 3 : total >= 200 ? 2 : total >= 60 ? 1 : 0; const f = total / Math.max(1, maxHp); const b = f >= 0.5 ? 4 : f >= 0.3 ? 3 : f >= 0.15 ? 2 : f >= 0.07 ? 1 : 0; return Math.max(a, b); }

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
export class AppleHalo {
  constructor(S, n = 4) {
    this.S = S; this.prof = S.prof; this.group = new THREE.Group(); this.group.name = 'apple-halo'; S.scene.add(this.group);
    this.apples = []; this.jobs = []; this.t = 0; this.orbit = 0; this.charge = 0; this.init = false; this.kick = 0;
    for (let i = 0; i < n; i++) {
      const g = makeApple(); const s = 0.95 + ((i * 5) % 3) * 0.08; g.scale.setScalar(s); g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.noAO = false; } }); this.group.add(g);
      this.apples.push({ g, s, i, p: new THREE.Vector3(), v: new THREE.Vector3(), ph: (i / n) * TAU, tilt: (i % 2 ? 1 : -1) * (0.22 + 0.1 * i), r: 0.5 + 0.08 * (i % 2), y: 1.0 + 0.14 * ((i * 7) % 3) / 2, state: 'orbit', vis: 1, spin: new THREE.Vector3(Math.random() * 6, Math.random() * 6, 0), w: 1.4 + Math.random() * 1.2 });
    }
  }
  /** the slot an apple chases (world): a tilted, bobbing orbit round his chest that turns with him */
  home(a, out = new THREE.Vector3()) {
    const P = this.prof.root, th = a.ph + this.orbit, r = a.r * (1 - this.charge * 0.18); const bob = Math.sin(this.t * 1.7 + a.i * 1.9) * 0.05;
    out.set(Math.cos(th) * r, a.y + Math.sin(th) * a.tilt * r + bob + this.charge * 0.12, Math.sin(th) * r * 0.82);
    return out.applyAxisAngle(Y, P.rotation.y).add(P.position);
  }
  during(sec, fn) { return new Promise((res) => this.jobs.push({ t: 0, sec: Math.max(0.001, sec), fn, res })); }
  /** a ripple through the halo (the turn begins, a hit lands on him) */
  pulse(k = 1) { for (const a of this.apples) if (a.state === 'orbit') { this.home(a, _v); _w.subVectors(a.p, this.prof.root.position).setY(0).normalize(); a.v.addScaledVector(_w, 2.2 * k).y += 1.2 * k; } }
  update(dt, heat = 0) {
    this.t += dt; const S = this.S; const hk = clamp(heat / 10, 0, 1); const want = S.reck?.busy ? 1 : S.hand?.drag ? 0.45 : 0; this.charge += (want - this.charge) * Math.min(1, dt * 3);
    this.orbit += dt * (0.75 + hk * 1.6 + this.charge * 2.4);
    for (let i = this.jobs.length - 1; i >= 0; i--) { const j = this.jobs[i]; j.t += dt; j.fn(Math.min(1, j.t / j.sec), dt); if (j.t >= j.sec) { this.jobs.splice(i, 1); j.res(true); } }
    const dead = this.prof.mode === 'die', vis = this.prof.mode !== 'sleep'; const gy = this.prof.root.position.y + 0.06;
    for (const a of this.apples) {
      if (!this.init) { this.home(a, a.p); }
      if (dead && a.state === 'orbit') { a.v.y -= 9.8 * dt; a.p.addScaledVector(a.v, dt); if (a.p.y < gy) { a.p.y = gy; a.v.y = Math.abs(a.v.y) > 0.6 ? -a.v.y * 0.32 : 0; a.v.x *= 0.6; a.v.z *= 0.6; a.w *= 0.9; } } // his spell breaks: they drop and bounce in the grass
      else if (a.state === 'orbit') { this.home(a, _v); const K = 46, C = 8.5, ns = Math.ceil(dt / (1 / 90)), h = dt / ns; for (let j = 0; j < ns; j++) { a.v.addScaledVector(_w.subVectors(_v, a.p), K * h).multiplyScalar(1 - C * h); a.p.addScaledVector(a.v, h); } }
      if (a.state === 'regrow') { this.home(a, a.p); a.v.set(0, 0, 0); }
      const spin = (dead ? a.w * 0.3 : a.w + hk * 5 + this.charge * 4) * dt; a.spin.x += spin * 0.35; a.spin.y += spin; a.g.rotation.set(Math.sin(a.spin.x) * 0.35, a.spin.y, Math.cos(a.spin.x * 0.7) * 0.25);
      if (a.state !== 'fly') a.g.position.copy(a.p);
      const sv = a.vis * (vis ? 1 : 0); a.g.scale.setScalar(Math.max(0.001, a.s * sv)); a.g.visible = sv > 0.01;
    }
    this.init = true;
  }
  /** the apples heat.js should glow, shimmer and smoke */
  spots() { return this.apples.filter((a) => a.g.visible).map((a) => ({ key: 'halo' + a.i, root: a.g, pos: a.g.position, scale: 0.32 })); }

  // ================================================================ the volley
  /** launch apples at targets (world points + foe refs); resolves when the last one lands. o: { hand, total, maxHp, dur } */
  async volley(targets, o = {}) {
    if (!targets.length) return; const kind = FLIGHT[o.hand] || 'arc'; const tier = tierOf(o.total || 0, o.maxHp || 100); this.lastTier = tier;
    const ready = this.apples.filter((a) => a.state === 'orbit' && a.vis > 0.9); if (!ready.length) return;
    const all = kind === 'freeze' || kind === 'orbit' || kind === 'law'; const n = all ? ready.length : clamp(1 + tier, 1, ready.length) + (o.hand === 'pair' || o.hand === 'twopair' ? 1 : 0);
    const use = ready.slice(0, Math.min(ready.length, n)); const dur = clamp(o.dur ?? 0.45, 0.3, 0.7);
    audio.play(kind === 'freeze' ? 'clockwork' : kind === 'law' ? 'gravity_hum' : 'whoosh_soft', { vol: 0.45, minGap: 0.1 });
    await Promise.all(use.map((a, j) => this.fly(a, targets[j % targets.length], kind, j, use.length, tier, dur)));
  }
  async fly(a, tg, kind, j, n, tier, dur) {
    const S = this.S, F = S.fx3d; a.state = 'fly'; const p0 = a.p.clone(); const to = tg.pos.clone().add(_v.set((Math.random() - 0.5) * 0.3, (Math.random() - 0.3) * 0.3, 0.15 * ((j % 2) ? 1 : -1)));
    const trail = F?.follow(() => a.g.position, () => a.state === 'fly', tier >= 3 ? '#e0a040' : '#c8862a', 0.036 + tier * 0.008, 18); void trail;
    const side = new THREE.Vector3(-(to.z - p0.z), 0, to.x - p0.x).normalize(); const delay = j * (kind === 'freeze' || kind === 'law' ? 0.03 : 0.07);
    if (delay) await this.during(delay, () => { a.g.position.copy(a.p); });
    const P = a.g.position;
    if (kind === 'arc' || kind === 'seeds') { // a true ballistic arc: v0 chosen to land on the foe in T under gravity
      const T = dur * (1 + (j % 2) * 0.22); const v0 = _w.subVectors(to, p0).multiplyScalar(1 / T).addScaledVector(G, -0.5 * T).clone(); const split = kind === 'seeds' ? 0.72 : 2; let burst = false;
      await this.during(T, (k) => { const t = k * T; P.copy(p0).addScaledVector(v0, t).addScaledVector(G, 0.5 * t * t); a.g.rotation.x += 0.3;
        if (k >= split && !burst) { burst = true; a.vis = 0; F?.debris.burst('apple', P.clone(), 6, 1, 0.6); const n2 = Math.round(10 * (F?.Q ?? 1)); for (let i = 0; i < n2; i++) { const tt = T * (1 - k) * (0.9 + Math.random() * 0.3); const vv = _v.subVectors(to, P).multiplyScalar(1 / tt).add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.5 * 15 * tt + (Math.random() - 0.5), (Math.random() - 0.5) * 1.2)); F?.debris.burst('seed', P.clone(), 1, 1, 1, vv.clone()); } audio.play('apple_squish', { vol: 0.5 }); } });
    } else if (kind === 'curve') { // a quadratic path bent round a gravity lens
      const c = p0.clone().lerp(to, 0.5).addScaledVector(side, (j % 2 ? -1 : 1) * 1.6).add(_v.set(0, 0.9, 0)); let lensed = false; const T = dur * 1.25;
      await this.during(T, (k) => { const e = k; const u = 1 - e; P.set(0, 0, 0).addScaledVector(p0, u * u).addScaledVector(c, 2 * u * e).addScaledVector(to, e * e); if (k > 0.45 && !lensed) { lensed = true; F?.lens(c.clone().lerp(to, 0.25), 1.6 + tier * 0.3); } });
    } else if (kind === 'slam') { // up over the foe, a held beat, hammered down
      const hi = to.clone().add(_v.set((j - (n - 1) / 2) * 0.45, 2.1 + j * 0.2, 0)); await this.during(0.42, (k) => { P.lerpVectors(p0, hi, ss(k)); P.y += Math.sin(k * Math.PI) * 0.4; });
      await this.during(0.12 + (n - 1 - j) * 0.04, (k) => { P.copy(hi).add(_v.set(0, Math.sin(k * 20) * 0.02, 0)); a.g.rotation.y += 0.6; });
      await this.during(0.16, (k) => { P.lerpVectors(hi, to, k * k); });
    } else if (kind === 'orbit') { // ring the foe, then converge
      const r0 = 1.1, a0 = (j / n) * TAU; const entry = to.clone().add(_v.set(Math.cos(a0) * r0, 0.2, Math.sin(a0) * r0 * 0.7)); await this.during(0.3, (k) => { P.lerpVectors(p0, entry, ss(k)); P.y += Math.sin(k * Math.PI) * 0.5; });
      await this.during(0.5, (k) => { const th = a0 + k * TAU * 1.1; const r = r0 * (1 - k * 0.25); P.set(to.x + Math.cos(th) * r, to.y + 0.2 + Math.sin(k * 6) * 0.1, to.z + Math.sin(th) * r * 0.7); });
      const q0 = P.clone(); await this.during(0.1, (k) => { P.lerpVectors(q0, to, k * k); });
    } else if (kind === 'freeze') { // out to a ring round the foe, STOP inside frozen glass, then all snap in together
      const a0 = (j / n) * TAU + 0.4; const stop = to.clone().add(_v.set(Math.cos(a0) * 1.15, Math.sin(a0) * 0.85 + 0.2, 0.5)); await this.during(0.32, (k) => { P.lerpVectors(p0, stop, 1 - (1 - k) ** 3); });
      F?.freeze(stop.clone(), 0.75, 0.62, '#e0b060'); audio.play('glass_clink', { vol: 0.3, minGap: 0.05 }); await this.during(0.42, (k) => { P.copy(stop).add(_v.set(Math.sin(k * 60 + j) * 0.006, 0, 0)); });
      if (j === 0) { F?.lens(to.clone(), 2.2 + tier * 0.3); audio.play('glass_shatter', { vol: 0.35 }); } await this.during(0.09, (k) => { P.lerpVectors(stop, to, k); });
    } else { // law: wide spirals on golden trails into a lens
      const a0 = (j / n) * TAU; const wide = p0.clone().lerp(to, 0.4).add(_v.set(Math.cos(a0) * 2.2, 1.4 + Math.sin(a0) * 1.0, Math.sin(a0) * 1.2)); if (j === 0) F?.lens(to.clone(), 3 + tier * 0.4, '#ffe7a8', 1.4);
      await this.during(0.35, (k) => { P.lerpVectors(p0, wide, ss(k)); }); const w0 = P.clone();
      await this.during(0.4, (k) => { const e = k * k; const th = a0 + k * TAU * 0.75; P.lerpVectors(w0, to, e).add(_v.set(Math.cos(th) * (1 - e) * 0.6, Math.sin(th) * (1 - e) * 0.6, 0)); });
    }
    // impact: spectacle by score; the apple bounces off home, or is spent and regrows
    F?.appleImpact(to.clone(), Math.max(0, tier - (j > 0 ? 1 : 0)), { kind }); audio.play('apple_squish', { vol: 0.35 + tier * 0.08, minGap: 0.04 });
    if (j === 0 && tier >= 2) S.engine?.shake?.(0.15 + tier * 0.07);
    const spent = kind === 'slam' || kind === 'seeds' || tier >= 4;
    if (spent) { a.vis = 0; a.state = 'regrow'; this.regrow(a, 0.6 + j * 0.15); }
    else { a.p.copy(P); a.v.subVectors(p0, to).setY(0).normalize().multiplyScalar(3.2).add(_v.set(0, 3.5, 0)); a.state = 'orbit'; }
  }
  /** a spent apple grows back in its slot: it swells from a pip with a little burst of leaves */
  async regrow(a, after = 0.6) {
    await this.during(after, () => {}); a.state = 'regrow'; this.home(a, a.p); this.S.fx3d?.leaves(a.p.clone(), 5, 0.35, 0.2); this.S.fx3d?.sparkles.spawn(a.p.clone(), { vel: new THREE.Vector3(0, 0.6, 0), life: 0.5, col: '#cfe88a' });
    await this.during(0.45, (k) => { a.vis = k < 0.7 ? (k / 0.7) * 1.15 : 1.15 - (k - 0.7) / 0.3 * 0.15; }); a.vis = 1; a.v.set(0, 0, 0); a.state = 'orbit';
  }
  dispose() { this.group.removeFromParent(); }
}
