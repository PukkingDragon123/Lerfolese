// Combination engine: any stack of cards -> a Move with three possible applications
// (drop on a foe = ATTACK, on Sir Isaac = SELF, on the ground = FIELD object).
import { BASICS, stat, isStatus as isStatusCard } from './data/cards.js';
import { hashString } from '../core/util.js';
import { synergiesOf, tagsOf } from './data/synergy.js';
import { CHIP_V, handOf, moveScore } from './scoring.js';

// Named discoveries. exact: the stack must be exactly these cards. Otherwise "at least".
export const SPECIALS = [
  { key: 'apple+gravity', name: 'Falling Apple', exact: true, note: 'It fell. On my head. I have never been happier.' },
  { key: 'apple+gravity+mass', name: 'Unreasonably Heavy Apple', exact: true, note: 'An apple with the soul of an anvil.' },
  { key: 'apple+apple+gravity', name: 'Apple Shower', exact: true, note: 'Two apples, one law. Both hit.' },
  { key: 'apple+gravity+mass+mass', name: 'The Big Apple', exact: true, bonus: 1.25, note: 'Start spreading the news.' },
  { key: 'apple+heat', name: 'Baked Apple', exact: true, selfHealMul: 2, note: 'Cinnamon would help. The gods would not.' },
  { key: 'apple+water', name: 'Apple Bobbing', exact: true, note: 'A festive way to drown a monster.' },
  { key: 'apple+force', name: 'Apple, Briskly', exact: true, note: 'Same apple. More opinions.' },
  { key: 'apple+motion', name: 'Flying Apple', exact: true, note: 'An apple with somewhere to be.' },
  { key: 'apple+force+motion', name: "Newton's Pitch", exact: true, bonus: 1.1, note: 'Push AND motion. The fastest fruit in Christendom.' },
  { key: 'apple+force+mass', name: 'Heavy Apple', exact: true, note: 'Slower. Much, much worse.' },
  { key: 'apple+mass+motion', name: 'Cannonball Apple', exact: true, note: 'Ballistics, but with a stalk.' },
  { key: 'apple+force+mass+motion', name: 'Principia Pitch', exact: true, bonus: 1.2, note: 'All four laws of the opening chapter. The universe flinched.' },
  { key: 'force+lever', name: 'Archimedean Shove', note: 'Give me a place to stand and I will ruin your day.' },
  { key: 'pendulum+stone', name: 'Wrecking Ball', exact: true, bonus: 1.2, note: 'Demolition, scientifically.' },
  { key: 'sound+water', name: 'Tsunami Note', exact: true, note: 'A wave you can hear coming. Too late.' },
  { key: 'apple+rotation', name: 'Curveball Apple', exact: true, note: 'It goes around corners. And morals.' },
  { key: 'apple+spin', name: 'Spinning Apple', exact: true, note: 'The first trick the master taught him. Still the best.' },
  { key: 'apple+force+spin', name: 'Screwball', exact: true, bonus: 1.15, note: 'Push it, spin it, apologise to no one.' },
  { key: 'apple+force+mass+spin', name: 'Gyroscope Pitch', exact: true, bonus: 1.2, note: 'Heavy, fast and stubbornly upright.' },
  { key: 'apple+inertia', name: 'Rolling Apple', exact: true, note: 'It simply does not stop. A role model.' },
  { key: 'apple+spark', name: 'Fruit Battery', exact: true, selfCharged: 8, note: 'Two wires and a Granny Smith. Electricity!' },
  { key: 'apple+apple+apple', name: 'Fruit Salad', exact: true, selfHealMul: 1.5, note: 'Nutritious. Ballistic.' },
  { key: 'stone+gravity', name: 'Rockslide', exact: true, note: 'Geology, abbreviated.' },
  { key: 'stone+inertia', name: 'Rolling Stone', exact: true, note: 'Gathers no moss. Gathers many Satyrs.' },
  { key: 'rotation+stone', name: 'Sling Stone', exact: true, note: 'Ancient technology. Modern regret.' },
  { key: 'heat+stone', name: 'Lava Rock', exact: true, note: 'A rock having the worst day of its life.' },
  { key: 'gravity+heat+stone', name: 'Meteor', exact: true, bonus: 1.2, note: 'Ask the dinosaurs. You cannot. Exactly.' },
  { key: 'mass+stone', name: 'Boulder, Probably', exact: true, note: 'Heavier than a stone, lighter than a mountain. Science.' },
  { key: 'heat+water', name: 'Steam', exact: true, steam: true, note: 'Water, but in a hurry. Blinds everything.' },
  { key: 'gravity+water', name: 'Rain', exact: true, rain: true, note: 'Falling water. Very British.' },
  { key: 'rotation+water', name: 'Whirlpool', exact: true, note: 'Water going nowhere, violently.' },
  { key: 'spark+water', name: 'Electrified Puddle', exact: true, note: 'Do NOT try this in the bath.' },
  { key: 'gravity+spark', name: 'Stolen Thunder', exact: true, bonus: 1.3, note: 'Zeus will want this back. He can ask nicely.' },
  { key: 'rotation+spark', name: 'Ball Lightning', exact: true, note: 'Lightning that learned to roll.' },
  { key: 'gravity+heat', name: 'Firefall', exact: true, note: 'Embers, delivered by gravity.' },
  { key: 'gravity+mass+mass+mass', name: 'Black Hole', exact: true, allFoes: true, note: 'Mass so dense even the jokes cannot escape.' },
  { key: 'gravity+inertia+rotation', name: 'Orbit', exact: true, moon: true, note: 'Falling forever and always missing. Relatable.' },
  { key: 'force+force+force', name: 'Unstoppable Force', exact: true, bonus: 1.25, note: 'Nobody has ever stopped it. Nobody has tried.' },
  { key: 'mass+mass+mass', name: 'Immovable Object', exact: true, selfBlockMul: 2, note: 'Paradox pending.' },
  { key: 'force+mass', name: 'F = ma', exact: true, bonus: 1.2, note: 'The equation, as a shockwave.' },
  { key: 'heat+lens', name: "Archimedes' Heat Ray", exact: true, burnMul: 2, note: 'Old Syracuse trick. Ships hated it.' },
  { key: 'lens+spark', name: 'Death Ray', exact: true, bonus: 1.4, note: 'I have named it responsibly.' },
  { key: 'spring+stone', name: 'Bouncing Boulder', exact: true, note: 'Boing, but geological.' },
  { key: 'rotation+rotation', name: 'Dizzy Spell', exact: true, note: 'Spin them until they doubt Euclid.' },
  { key: 'inertia+inertia', name: 'Couch Potato', exact: true, selfBlock: 6, note: 'An object at rest, by choice.' },
  { key: 'apple+force+gravity+inertia+mass+rotation', name: 'PRINCIPIA', bonus: 2, note: 'All six laws of my heart. The universe flinched.' },
  // ---- hidden Laws of Nature: unlisted until discovered ("at least" these cards), with big payoffs
  { key: 'apple+earth+gravity', name: 'Law of Universal Gravitation', law: true, hidden: true, bonus: 2, allFoes: true, note: 'Every apple attracts every Earth. It hits EVERY foe.', effect: 'Hits ALL foes ×2' },
  { key: 'force+inertia+motion', name: 'First Law of Motion', law: true, hidden: true, bonus: 3, note: 'The paradox resolves: rest and motion are the same law. ×3', effect: '×3, settles the Inertia + Motion paradox' },
  { key: 'heat+pressure+water', name: 'The Steam Engine', law: true, hidden: true, bonus: 2.5, allFoes: true, note: 'Heron dreamed it. You built it. Hits every foe ×2.5.', effect: 'Hits ALL foes ×2.5' },
  { key: 'magnet+spark', name: 'Electromagnetism', law: true, hidden: true, bonus: 2.5, pierce: true, disarm: 3, note: 'Lightning and lodestone are one force. ×2.5, ignores Block, disarms.', effect: '×2.5, ignores Block, −3 Strength' },
  { key: 'pendulum+spring', name: 'Simple Harmonic Motion', law: true, hidden: true, bonus: 2, persist: 1, grow: true, note: 'It swings back. And back. And back. ×2, strikes again next turn.', effect: '×2, strikes again next turn' },
  { key: 'lens+motion+spark', name: 'The Speed of Light', law: true, hidden: true, bonus: 3, pierce: true, note: 'Nothing is faster. Not even excuses. ×3, ignores Block.', effect: '×3, ignores Block' },
  { key: 'buoyancy+rock+water', name: "Archimedes' Principle", law: true, hidden: true, bonus: 2, float: true, note: 'Eureka! ×2, and you gain Block equal to twice its mass.', effect: '×2, Block = 2× its mass' },
  { key: 'apple+apple+apple+apple+apple', name: 'Orchard', bonus: 1.5, note: 'You could open a shop. Or a war.' },
];

const PAIR_NOUN = {
  'apple+stone': 'Apple-Flavoured Rock', 'apple+water': 'Cider', 'spark+stone': 'Lodestone', 'stone+water': 'Mud',
  'apple+spark': 'Fruit Battery', 'spark+water': 'Shock Puddle', 'heat+water': 'Steam', 'heat+spark': 'Plasma Ball', 'heat+stone': 'Lava Rock',
};
const LAW_NOUN = { motion: 'Projectile', friction: 'Drag', pendulum: 'Swing', lever: 'Lever', magnet: 'Lodestar', buoyancy: 'Bubble', pressure: 'Squeeze', sound: 'Shockwave', mass: 'Weight', force: 'Punch', gravity: 'Gravity Well', rotation: 'Spin', inertia: 'Momentum', lens: 'Glare', spring: 'Boing', heat: 'Fireball', spark: 'Spark' };
const ADJ_ORDER = ['mass', 'dark_matter', 'pressure', 'force', 'brute_force', 'motion', 'lever', 'pendulum', 'magnet', 'rotation', 'torque', 'gravity', 'antigravity', 'heat', 'plasma', 'spark', 'water', 'lens', 'prism', 'spring', 'slinky', 'inertia', 'momentum'];
const INTENS = ['', '', 'Very ', 'Absurdly ', 'Cosmically ', 'Illegally '];
const SUFFIX = ['Deluxe', 'Supreme', 'Allegedly', 'Probably', '(Patent Pending)', 'of Mild Concern', 'Extra Crispy', 'with Sprinkles', 'Unabridged', 'Mk. II', 'Do Not Try At Home', 'Peer Reviewed'];

export function baseOf(id) { return BASICS[id]?.mutantOf || id; }

// flatten a list of hand cards (Basic or Move) into components
export function flatten(cards) {
  const out = [];
  for (const c of cards) {
    if (c.type === 'move') for (const k of c.comps) out.push({ id: k.id, up: k.up || c.up || 0, ...(c.fd ? { fd: true } : {}) });
    else if (c.type !== 'power' && !isStatusCard(c)) out.push({ id: c.petrified ? 'stone' : c.id, up: c.petrified ? 0 : c.up || 0, ...(c.bm && !c.petrified ? { bm: c.bm } : {}), ...(c.fd ? { fd: true } : {}) }); // bm: +kg from a Hypothesis; fd: face-down (the Knight)
  }
  return out;
}

export function recipeKey(comps) { return comps.map((c) => c.id).sort().join('+'); }

const ROCK = ['stone', 'pumice', 'lodestone', 'earth', 'keystone', 'bulwark'];
function countMap(comps) { const m = {}; for (const c of comps) m[c.id] = (m[c.id] || 0) + 1; return m; }

export function findSpecial(comps) {
  const key = recipeKey(comps); const cm = countMap(comps); const tg = tagsOf(comps); for (const t of tg) if (!cm[t]) cm[t] = 1; // tags (rock, ...) count as ingredients
  let best = null;
  for (const s of SPECIALS) {
    if (s.exact) { if (s.key === key) return s; continue; }
    const need = countMap(s.key.split('+').map((id) => ({ id })));
    let ok = true; for (const k in need) if ((cm[k] || 0) < need[k]) { ok = false; break; }
    if (ok && (!best || s.key.length > best.key.length)) best = s;
  }
  return best;
}

export function moveName(comps, special) {
  if (special) return special.name;
  if (comps.length === 1) return BASICS[comps[0].id].name;
  const cm = countMap(comps);
  const matter = Object.keys(cm).filter((k) => BASICS[k].kind === 'matter');
  let noun; const used = new Set();
  if (matter.length === 1) {
    const n = cm[matter[0]]; noun = BASICS[matter[0]].noun + (n === 2 ? 's' : n >= 3 ? ' Barrage' : ''); used.add(matter[0]);
  } else if (matter.length === 2) {
    const k = matter.map(baseOf).sort().join('+'); noun = PAIR_NOUN[k] || `${BASICS[matter[0]].noun}-${BASICS[matter[1]].noun}`; matter.forEach((m) => used.add(m));
  } else if (matter.length >= 3) { noun = 'Kitchen Sink'; matter.forEach((m) => used.add(m)); }
  else {
    const en = Object.keys(cm).filter((k) => BASICS[k].kind === 'energy');
    if (en.length) { const k = en.map(baseOf).sort().join('+'); noun = PAIR_NOUN[k] || BASICS[en[0]].noun || LAW_NOUN[baseOf(en[0])]; en.forEach((e) => used.add(e)); }
    else {
      // dominant law becomes the noun
      const dom = Object.keys(cm).sort((a, b) => cm[b] - cm[a] || ADJ_ORDER.indexOf(a) - ADJ_ORDER.indexOf(b))[0];
      noun = BASICS[dom].noun || LAW_NOUN[baseOf(dom)] || BASICS[dom].name; used.add(dom);
      if (cm[dom] > 1) noun = (['', '', 'Double ', 'Triple ', 'Quadruple '][cm[dom]] ?? 'Infinite ') + noun;
    }
  }
  const adjs = [];
  for (const id of ADJ_ORDER) if (cm[id] && !used.has(id) && BASICS[id].adj) adjs.push((INTENS[cm[id]] ?? 'Unholy ') + BASICS[id].adj);
  for (const id in cm) if (!used.has(id) && !ADJ_ORDER.includes(id) && BASICS[id].adj) adjs.push(BASICS[id].adj);
  if (adjs.length <= 3) return [...adjs, noun].join(' ');
  const suffix = SUFFIX[hashString(recipeKey(comps)) % SUFFIX.length];
  return `${adjs.slice(0, 2).join(' ')} ${noun}, ${suffix}`;
}

// ---------------------------------------------------------------- APPLE HEAT (friction)
// The magic apple has a LOT of friction: grabbing it, rubbing, spinning and throwing it heats it up. Heat is one gauge
// per battle (0..10). Cards merged into an APPLE object add their `fric` (Force +1, Spin +2, Friction +3, Heat +2;
// Water and Ice cool it). Every apple Move reads the gauge when it strikes:
//   WARM 3+  Burn +2     HOT 6+  +3 mult, Burn +3     SCORCHING 9+  +3 mult then ×1.6, Burn +5, ignites ALL foes (Burn 2)
// Push it past 10 and it OVERHEATS: it scorches Newton (5, ignores Block), burns a card in his hand for the battle,
// and drops back to 5. When time flows it cools by 2. The thermometer's valve VENTS it once a turn (all foes Burn
// half the Heat). Bellows, Crucible, Quench and three curios play with it.
export const HEAT = { max: 10, warm: 3, hot: 6, scorch: 9, cool: 2, overTo: 5, scorchDmg: 5 };
export const HEAT_TIERS = [
  { id: 'cold', at: 0, name: 'Cool', mul: 1, burn: 0 },
  { id: 'warm', at: HEAT.warm, name: 'Warm', mul: 1, burn: 2 },
  { id: 'hot', at: HEAT.hot, name: 'Hot', mul: 1, plus: 3, burn: 3 },
  { id: 'scorch', at: HEAT.scorch, name: 'Scorching', mul: 1.6, plus: 3, burn: 5, ignite: 2 },
];
const r2 = (x) => +x.toFixed(2);
export function heatTier(h = 0) { let t = HEAT_TIERS[0]; for (const x of HEAT_TIERS) if (h >= x.at) t = x; return t; }
export const isAppleId = (id) => baseOf(id) === 'apple';
export const hasApple = (comps) => (comps || []).some((c) => isAppleId(c.id));
// the Heat a merge adds: the cards' friction, counted only when the object is (or becomes) an apple
export function heatGain(added, objComps = []) {
  if (!hasApple(added) && !hasApple(objComps)) return 0;
  return added.reduce((k, c) => k + (stat(c.id, c.up, 'fric') || 0), 0);
}

// mods: { gravityDv, firstMove:{dm,dv}, leverForce, hornForce, thermo, firstLaw, momentum, charged, kindle, bonusMul, heat }
// The combinators read the merge ORDER (left = merged earlier): an Echo becomes a copy of its left neighbour, an
// Amplifier doubles its right neighbour. effective() resolves that into the cards that actually count, each with a k.
export function effective(comps) {
  const eff = []; let amp = 1;
  for (const c of comps) {
    let cc = c, echoed = false;
    if (baseOf(c.id) === 'echo') { const prev = eff[eff.length - 1]; if (!prev || prev.dead) { eff.push({ c, k: 1, dead: true }); amp = 1; continue; } cc = { ...prev.c }; echoed = true; }
    const k = amp; amp = 1;
    if (baseOf(cc.id) === 'amplifier') amp = 2 * k; // an amplified Amplifier amplifies ×4
    eff.push({ c: cc, k, echoed });
  }
  return eff;
}

export function computeMove(comps, mods = {}) {
  const eff = effective(comps); const ec = eff.map((x) => x.c); // ec: the cards that count (Echoes resolved)
  const cm = countMap(ec); const special = findSpecial(ec);
  const S0 = (c, k) => stat(c.id, c.up, k) || 0; let K = 1; const S = (c, k) => S0(c, k) * K;
  let m = 0, baseV = 0, dv = 0, hits = 1, charge = 0, burn = 0, wet = 0, persist = 0, bounce = 0, venom = 0, disarm = 0, chill = 0, weakOnHit = 0, goldOnKill = 0, recoil = 0;
  let focus = 1, spread = false, prism = false, fall = false, hard = false, pierce = false, grow = false, bounceFalloff = 0;
  let hasMatter = false, lensCount = 0, forceCount = 0, gravityCount = 0, launched = false, shove = 0, carry = false, float = false, dizzyOnHit = 0, seek = null, lever = false, swing = 0, press = 0, waveMul = 1;
  const self = { heal: 0, block: 0, cleanse: false, charged: 0, momentum: 0, thorns: 0, retain: false, kindle: 0, draw: 0, recycle: null, scratch: 0, hypo: 0, keepBlock: false, heat: 0, vent: false, quench: false };
  let impulse = 0;
  const rockN = ec.filter((c) => ROCK.includes(baseOf(c.id))).length; let ksKg = 0;
  // CHIPS × MULT (scoring.js): every card of the merge is one scoring PART: its m/s become chips (CHIP_V each), its kg mult
  const parts = []; const more = Math.max(0, comps.length - 1);
  for (let i = 0; i < eff.length; i++) {
    const { c, k, dead } = eff[i]; const d = BASICS[c.id];
    const part = { i, id: c.id, kind: d?.kind || null, chips: 0, mult: 0, hits: 0, launch: !!d?.launch, ...(c.fd || comps[i]?.fd ? { fd: true } : {}) }; parts.push(part);
    if (!d || dead) { part.dead = true; continue; } K = k;
    if (d.kind === 'matter') { hasMatter = true; const kg = S(c, 'm') + (c.bm || 0); m += kg; part.mult += kg; const v0 = S(c, 'v'); if (v0 > baseV) { part.chips += CHIP_V * (v0 - baseV); baseV = v0; } if (d.hard) hard = true; }
    const imp = S(c, 'impulse'); impulse += imp; if (imp && mods.block) part.chips += CHIP_V * imp * Math.floor(mods.block / 4); // Impulse: your Block becomes the swing
    if (d.keystone) { const kg = d.keystone * Math.max(0, rockN - 1) * k; m += kg; ksKg += kg; part.mult += kg; } // +2 kg for every other stone in the object
    if (d.spread) spread = true; if (d.launch) launched = true; shove += S(c, 'shove'); if (d.carry) carry = true; if (d.float) float = true; dizzyOnHit += S(c, 'dizzyOnHit'); if (d.seek) seek = d.seek;
    if (d.lever) lever = true; if (d.waveMul) waveMul *= d.waveMul;
    const sw = S(c, 'swing'); if (sw) { swing += sw; part.chips += CHIP_V * sw * more; } // a longer swing for a bigger build
    const pr = S(c, 'pressure'); if (pr) { press += pr; part.mult += pr * more; } // packed dense
    const dm = S(c, 'dm') * (mods.massMul && ['mass', 'dark_matter'].includes(baseOf(c.id)) ? mods.massMul : 1); m += dm; part.mult += dm;
    let thisDv = S(c, 'dv');
    if (baseOf(c.id) === 'gravity') { gravityCount++; thisDv += mods.gravityDv || 0; if (mods.plumb) thisDv += ec.filter((x) => baseOf(x.id) === 'mass').length; }
    if (baseOf(c.id) === 'force') { forceCount++; if (mods.leverForce && forceCount === 1) thisDv *= 2; thisDv += mods.hornForce || 0; }
    dv += thisDv; part.chips += CHIP_V * thisDv;
    const h = S(c, 'hits'); hits += h; part.hits = h; charge += S(c, 'charge'); burn += S(c, 'burn'); wet += S(c, 'wet'); persist += S(c, 'persist'); bounce += S(c, 'bounce');
    venom += S(c, 'venom'); disarm += S(c, 'disarm'); chill += S(c, 'chill'); weakOnHit += S(c, 'weakOnHit'); goldOnKill += S(c, 'goldOnKill'); recoil += S(c, 'recoil');
    if (d.focus) { focus *= S0(c, 'focus') ** k; lensCount++; }
    if (d.prism) prism = true; if (d.fall) fall = true; if (d.pierce) pierce = true; if (d.grow) grow = true; if (d.bounceFalloff) bounceFalloff = d.bounceFalloff;
    if (baseOf(c.id) === 'heat') burn += mods.thermo || 0;
    // self parts
    self.heal += S(c, 'heal'); self.block += S(c, 'block'); self.charged += S(c, 'charged'); self.momentum += S(c, 'momentum');
    self.thorns += S(c, 'thorns'); self.kindle += S(c, 'kindle'); self.draw += S(c, 'draw');
    if (d.cleanse) self.cleanse = true; if (d.retain) self.retain = true; if (d.keepBlock) self.keepBlock = true;
    self.heat += S(c, 'selfHeat'); if (d.vent) self.vent = true; if (d.quench) self.quench = true; // apple Heat on Newton: rub (+), cool (-), vent, quench
    if (d.recycle !== undefined) self.recycle = Math.max(self.recycle ?? 0, S0(c, 'recycle')); if (d.scratch) self.scratch += d.scratch; self.hypo += S0(c, 'hypo');
  }
  K = 1;
  if (swing) dv += swing * more;
  if (press) m += press * more;
  if (impulse && mods.block) dv += impulse * Math.floor(mods.block / 4);
  // the synergy matrix: anti-synergies cancel parts of the merge, synergies add mult (see data/synergy.js)
  const syn = synergiesOf(ec, special); const has = (id) => syn.some((r) => r.id === id);
  if (has('melt')) { for (const c of ec) if (c.id === 'ice') m -= S(c, 'm'); m = Math.max(0, m); burn = 0; chill = 0; for (const p of parts) if (p.id === 'ice') p.mult = 0; }
  // the combinators: Resonance (repeats), Catalyst (Heat while Water waits in the hand), Domino (alternating kinds)
  const combo = []; const effects = []; // effects: the merge's own steps after the cards (scoring.js 'effect')
  const has1 = (b) => ec.some((c) => baseOf(c.id) === b);
  if (has1('resonance')) {
    const cnt = {}; for (const c of ec) cnt[baseOf(c.id)] = (cnt[baseOf(c.id)] || 0) + 1;
    const reps = Math.min(5, Object.values(cnt).reduce((a, x) => a + Math.max(0, x - 1), 0));
    combo.push(reps ? { id: 'resonance', kind: 'syn', text: `Resonance: ${reps} repeated card${reps > 1 ? 's' : ''}`, mult: 3 * reps } : { id: 'resonance', kind: 'anti', text: 'Resonance: no card appears twice' });
  }
  if (has1('catalyst')) {
    const heat = ec.filter((c) => ['heat', 'plasma'].includes(baseOf(c.id))).length;
    if (heat && mods.waterInHand) { combo.push({ id: 'catalyst', kind: 'syn', text: 'Catalyst: Heat doubles (Water waits in your hand)', xmult: 2 }); burn *= 2; }
    else combo.push({ id: 'catalyst', kind: 'anti', text: heat ? 'Catalyst: no Water in your hand' : 'Catalyst: no Heat to speed up' });
  }
  const dom = ec.reduce((a, c) => a + (BASICS[c.id]?.domino || 0), 0);
  if (dom) {
    let ch = 0; for (let i = 1; i < ec.length; i++) if (BASICS[ec[i].id]?.kind !== BASICS[ec[i - 1].id]?.kind) ch++;
    combo.push(ch ? { id: 'domino', kind: 'syn', text: `Domino: the kind changes ${ch} time${ch > 1 ? 's' : ''}`, mult: Math.round(dom * 10) * ch } : { id: 'domino', kind: 'anti', text: 'Domino: nothing topples (one kind only)' });
  }
  const echoes = eff.filter((x) => x.echoed).length, amps = eff.filter((x) => x.k > 1);
  if (echoes) combo.push({ id: 'echo', kind: 'note', text: `Echo: ${eff.filter((x) => x.echoed).map((x) => BASICS[x.c.id]?.name).join(', ')} again` });
  if (amps.length) combo.push({ id: 'amplifier', kind: 'note', text: `Amplifier: ${amps.map((x) => `${BASICS[x.c.id]?.name} ×${x.k}`).join(', ')}` });
  if (comps.length > 1 && eff.some((x) => x.dead)) combo.push({ id: 'echo', kind: 'anti', text: 'Echo first: nothing to repeat yet' });
  if (ksKg) { const ks = ec.filter((c) => baseOf(c.id) === 'keystone').length; combo.push({ id: 'keystone', kind: 'note', text: `Keystone${ks > 1 ? ' ×' + ks : ''}: +${ksKg} kg (${rockN} stones in the arch)` }); }
  if (has('insulated')) charge = 0;
  if (has('darklens')) { focus = 1; lensCount = 0; }
  for (const r of syn) burn += r.burn || 0;
  void lever;
  // the physics mods: Calculus, a bare-fisted push, the momentum (wind-up) the object carries
  const pmods = [];
  let fist = false;
  if (!hasMatter && m === 0 && forceCount > 0) { m = 1; fist = true; pmods.push({ id: 'fist', text: 'A bare push (1 kg)', mult: 1 }); }
  if (mods.firstMove) { const fm = mods.firstMove; if (m > 0) m += fm.dm; dv += fm.dv; pmods.push({ id: 'calculus', text: 'Calculus (first Move)', chips: CHIP_V * fm.dv, ...(m > 0 ? { mult: fm.dm } : {}) }); }
  if (mods.ramV) { dv += mods.ramV; pmods.push({ id: 'ram', text: 'Battering ram', chips: CHIP_V * mods.ramV }); }
  let v = m > 0 ? Math.max(0, baseV + dv) : 0;
  if (mods.momentum && m > 0) { v += mods.momentum; pmods.push({ id: 'momentum', text: 'Momentum (wind-up)', chips: CHIP_V * mods.momentum }); }
  if (lensCount && !prism) spread = false; // a lens focuses a wave into a jet
  if (prism) { spread = true; focus = 1; }
  // the merge's effects, in order: the lens, a wave, the discovery, the synergies, the combinators, the apple's Heat
  if (focus !== 1) effects.push({ id: 'lens', kind: 'syn', text: 'Lens focus', xmult: r2(focus) });
  if (waveMul !== 1) effects.push({ id: 'sound', kind: 'anti', text: 'Sound: a wave, at half strength', xmult: waveMul });
  if (special?.law) effects.push({ id: 'law', kind: 'law', text: `${special.name} (a Law of Nature!)`, xmult: special.bonus || 1 });
  else if (special?.bonus && special.bonus > 1) effects.push({ id: 'named', kind: 'named', text: `${special.name} (named discovery)`, mult: Math.max(1, Math.round((special.bonus - 1) * 10)) });
  for (const r of syn) {
    if (r.anti) effects.push(r.mul !== 1 && !r.fizzle ? { id: r.id, kind: 'anti', text: r.text, xmult: r.mul } : { id: r.id, kind: 'anti', text: r.text });
    else effects.push(r.plus ? { id: r.id, kind: 'syn', text: r.text, mult: r.plus } : { id: r.id, kind: 'note', text: r.text });
  }
  effects.push(...combo);
  if (mods.bonusMul && mods.bonusMul !== 1) effects.push({ id: 'bonus', kind: 'syn', text: 'Bonus', xmult: mods.bonusMul });
  // APPLE HEAT: an apple Move reads the gauge (warm / hot / scorching); a Crucible scales any Move with it
  const heatNow = Math.max(0, mods.heat || 0); const apple = hasApple(ec); const tier = apple ? heatTier(heatNow) : HEAT_TIERS[0]; let ignite = 0;
  if (apple && tier.id !== 'cold') {
    const nm = `${tier.name} apple (${heatNow} Heat)`;
    if (tier.plus) effects.push({ id: 'heat', kind: 'heat', text: nm, mult: tier.plus }); else effects.push({ id: 'heat', kind: 'heat', text: `${nm}: Burn +${tier.burn}` });
    if (tier.mul !== 1) effects.push({ id: 'scorch', kind: 'heat', text: `${tier.name}!`, xmult: tier.mul });
    burn += tier.burn; ignite = tier.ignite || 0;
  }
  const cruc = ec.reduce((k, c) => k + (stat(c.id, c.up, 'crucible') || 0), 0);
  if (cruc) effects.push(heatNow ? { id: 'crucible', kind: 'heat', text: `Crucible: +${Math.round(cruc * 100)}% per Heat (${heatNow})`, xmult: +(1 + cruc * heatNow).toFixed(2) } : { id: 'crucible', kind: 'anti', text: 'Crucible: the apple is cold' });
  const fizzle = syn.find((r) => r.fizzle)?.fizzle || null;
  const n = comps.length;
  const steam = !!special?.steam, moon = !!special?.moon, allFoes = !!special?.allFoes;
  if (special?.pierce) pierce = true; if (special?.disarm) disarm += special.disarm; if (special?.persist) { persist = Math.max(persist, special.persist); grow = grow || !!special.grow; } if (special?.float) float = true;
  if (has('ricochet')) bounceFalloff = 0;
  if (special?.burnMul) burn *= special.burnMul;
  const hand = handOf(ec, syn, special);
  const attack = {
    m, v, hits, perHit: 0, focus, spread: spread || allFoes, fall, hard, pierce, charge: charge + (mods.charged || 0), burn: burn + (burn > 0 || (m > 0 && v > 0) ? (mods.kindle || 0) : 0), wet, persist: persist ? persist + (mods.firstLaw || 0) : 0, grow,
    bounce, bounceFalloff, venom, disarm, chill, weakOnHit, goldOnKill, recoil, steam, fist, launched, shove, carry, float, dizzyOnHit, seek,
    moving: m > 0 && v > 0, hand, parts, mods: pmods, effects, compMul: 1, fizzle, chainWet: has('chain'), floatK: special?.float ? 2 : 1,
    weak: 0, vulnerable: 0, dizzy: 0, valid: false, ignite, heat: apple ? heatNow : 0, heatTier: tier.id,
  };
  // the score with no battle around it (level-1 hands, or the run's levels when given): the card face, the lab
  const mv0 = { hand, attack }; const sc = moveScore(mv0, mods.levels || null);
  attack.perHit = sc.perHit; attack.chips = sc.chips; attack.mult = sc.mult; attack.base = sc.perHit; attack.lines = sc.lines; attack.steps = sc.steps; attack.handAt = sc.hand;
  const perHit = attack.perHit;

  // lone-law effects on a foe
  const alone = n === 1 ? baseOf(comps[0].id) : null;
  if (alone === 'echo') self.clone = 1; // on Newton: the leftmost card in the hand is cloned
  if (alone === 'gravity' || (n === 1 && comps[0].id === 'antigravity')) attack.weak = 2;
  if (alone === 'rotation') attack.dizzy = 1;
  if (alone === 'lens') { if (comps[0].id === 'prism') { attack.vulnerable = 1; attack.spread = true; } else attack.vulnerable = 2; }
  if (steam) { attack.blind = 1; attack.spread = true; }
  if (has('steam')) attack.blind = Math.max(attack.blind || 0, 1);
  attack.total = perHit * hits;
  attack.valid = !!fizzle || perHit > 0 || attack.charge > 0 || attack.burn > 0 || attack.weak > 0 || attack.dizzy > 0 || attack.vulnerable > 0 || steam || attack.wet > 0 || attack.venom > 0;
  if (alone === 'inertia' || alone === 'spring') attack.valid = false;

  // self application: parts add up, bigger stacks are more efficient
  const stackMul = 1 + 0.25 * Math.max(0, n - 1);
  self.heal = Math.round(self.heal * stackMul * (special?.selfHealMul || 1));
  self.block = Math.round((self.block + (special?.selfBlock || 0)) * stackMul * (special?.selfBlockMul || 1));
  self.charged += special?.selfCharged || 0;
  self.moon = moon;
  self.valid = self.heal > 0 || self.block > 0 || self.charged > 0 || self.momentum > 0 || self.thorns > 0 || self.retain || self.kindle > 0 || self.draw > 0 || self.heat !== 0 || self.vent || self.quench || self.cleanse || moon || !!self.clone || self.recycle != null || self.scratch > 0 || self.keepBlock;

  const field = fieldFor(ec, cm, special, { m, v, burn, charge, wet, persist, mods });
  const name = moveName(comps, special);
  return { comps, n, key: recipeKey(comps), name, special, attack, self, field, art: artSpec(ec, cm, special), tags: tagsOf(ec), syn, combo, ec, hand };
}

const FIELD_INFO = {
  sapling: { name: 'Apple Sapling', turns: 0 }, boulder: { name: 'Boulder', turns: 0 }, puddle: { name: 'Puddle', turns: 3 }, coil: { name: 'Tesla Coil', turns: 3 },
  campfire: { name: 'Campfire', turns: 3 }, well: { name: 'Gravity Well', turns: 3 }, whirl: { name: 'Whirlwind', turns: 2 }, glass: { name: 'Burning Glass', turns: 3 },
  catapult: { name: 'Catapult', turns: 0 }, rain: { name: 'Rain Cloud', turns: 3 }, steam: { name: 'Steam Cloud', turns: 2 }, moon: { name: 'Little Moon', turns: 0 }, rolling: { name: 'Rolling Boulder', turns: 0 },
};
export { FIELD_INFO };

function fieldFor(comps, cm, special, p) {
  const has = (b) => comps.some((c) => baseOf(c.id) === b);
  const count = (b) => comps.filter((c) => baseOf(c.id) === b).length;
  let type = null;
  if (special?.moon) type = 'moon';
  else if (special?.steam) type = 'steam';
  else if (special?.rain) type = 'rain';
  else if (has('stone') && (has('inertia') || has('force'))) type = 'rolling';
  else if (has('apple')) type = 'sapling'; else if (has('stone')) type = 'boulder'; else if (has('water')) type = 'puddle';
  else if (has('spark')) type = 'coil'; else if (has('heat')) type = 'campfire'; else if (has('gravity')) type = 'well';
  else if (has('rotation')) type = 'whirl'; else if (has('lens')) type = 'glass'; else if (has('spring')) type = 'catapult';
  if (!type) return { valid: false };
  const info = FIELD_INFO[type];
  let turns = info.turns ? info.turns + 2 * count('inertia') + (p.mods.firstLaw || 0) : 0;
  const golden = comps.some((c) => c.id === 'golden_apple');
  const params = {
    turns, mass: p.m, v: p.v, burn: p.burn, charge: p.charge, wet: p.wet, golden,
    hot: has('heat') && type !== 'campfire' && type !== 'steam', electric: has('spark') && type !== 'coil', heavy: count('mass'), spin: count('rotation'), fall: count('gravity'), lens: count('lens'),
    guard: type === 'boulder' || type === 'rolling' ? 10 + 6 * count('mass') + (comps.find((c) => baseOf(c.id) === 'stone')?.up ? 4 : 0) : 0,
  };
  return { valid: true, type, name: info.name, params };
}

function artSpec(comps, cm, special) {
  const has = (b) => comps.some((c) => baseOf(c.id) === b);
  const matter = comps.find((c) => BASICS[c.id].kind === 'matter');
  return {
    core: matter ? matter.id : (comps.find((c) => BASICS[c.id].kind === 'energy')?.id || comps[0]?.id),
    falling: has('gravity'), heavy: comps.filter((c) => baseOf(c.id) === 'mass').length, fast: has('force'), spin: has('rotation'), rolling: has('inertia'),
    hot: has('heat'), electric: has('spark'), wet: has('water') && !(matter && baseOf(matter.id) === 'water'), focus: has('lens'), bouncy: has('spring'), special: special?.name,
  };
}

// short human-readable lines for previews/tooltips
export function describeAttack(a) {
  const out = [];
  if (a.perHit > 0) out.push(`${a.chips} chips × ${a.mult} mult = ${a.perHit}${a.hits > 1 ? ` × ${a.hits} hits` : ''}`);
  if (a.spread) out.push('Hits ALL foes');
  if (a.fall) out.push('Falls from above (ignores Guard)');
  if (a.hard) out.push('Cracks Block (x2 vs Block)');
  if (a.pierce) out.push('Ignores Block');
  if (a.charge) out.push(`Zap ${a.charge} (x2 Wet, chains)`);
  if (a.burn) out.push(`Burn ${a.burn}`);
  if (a.wet) out.push(`Wet ${a.wet}`);
  if (a.venom) out.push(`Venom ${a.venom}`);
  if (a.persist) out.push(`Keeps going ${a.persist} turn${a.persist > 1 ? 's' : ''}${a.grow ? ' (speeds up!)' : ' (v-2 each)'}`);
  if (a.bounce) out.push(`Bounces to ${a.bounce} more`);
  if (a.weak || a.chill || a.weakOnHit) out.push(`Weak ${a.weak || a.chill || a.weakOnHit}`);
  if (a.vulnerable) out.push(`Vulnerable ${a.vulnerable}`);
  if (a.dizzy) out.push('Dizzy: its first blow hits its friend');
  if (a.blind) out.push('Blind ALL foes (blows halved)');
  if (a.disarm) out.push(`-${a.disarm} Strength`);
  if (a.recoil) out.push(`You take ${a.recoil}`);
  if (a.shove) out.push(`Shove: its next attack -${a.shove}`);
  if (a.carry) out.push('Carry: overkill flies on');
  if (a.dizzyOnHit) out.push(`Dizzy ${a.dizzyOnHit}`);
  if (a.float) out.push('You gain Block = its mass');
  if (a.ignite) out.push(`Ignites ALL foes: Burn ${a.ignite}`);
  return out;
}
export function describeSelf(s) {
  const out = [];
  if (s.block) out.push(`Block ${s.block}`); if (s.heal) out.push(`Heal ${s.heal}`); if (s.cleanse) out.push('Cleanse Burn/Wet/Venom');
  if (s.charged) out.push(`Next hit +${s.charged} zap`); if (s.momentum) out.push(`Next Move +${s.momentum} v`); if (s.thorns) out.push(`Thorns ${s.thorns}`);
  if (s.kindle) out.push(`Hits Burn +${s.kindle}`); if (s.draw) out.push(`Draw ${s.draw}`); if (s.scratch) out.push(`Discard ${s.scratch}`); if (s.recycle != null) out.push(`Discard any, draw that many${s.recycle ? ' +' + s.recycle : ''}`); if (s.hypo) out.push(`Matter drawn +${s.hypo} kg`); if (s.keepBlock) out.push('Block is kept'); if (s.retain) out.push('Keep hand & Block'); if (s.moon) out.push('Summon a little moon'); if (s.heat) out.push(`${s.heat > 0 ? '+' : ''}${s.heat} apple Heat`); if (s.vent) out.push('Vent Heat into Block'); if (s.quench) out.push('Quench: Heat hits ALL foes'); if (s.clone) out.push('Clone your leftmost card');
  return out;
}
