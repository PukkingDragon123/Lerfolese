// SCORING: every strike is CHIPS × MULT (Balatro), grown out of Newton's own law p = m·v. An object's SPEED is its
// CHIPS (every m/s a card adds is CHIP_V chips) and its MASS is its MULT (every kg is +1 mult). The SHAPE of the merge
// is its HAND (Pair, Reaction, Compound...), which brings base chips and mult that LEVEL UP over the run (star charts,
// discovered Laws, a few charms and events). Then, in this order: the merge's effects (synergies, a Lens, a named
// discovery, the apple's Heat), the cards still in your hand (Paradox, curses), the CHARMS in slot order (left to
// right: order matters), the boss's rule, and the target (Vulnerable, resistances). Damage per hit is
// floor(chips × mult); the foe's Block (or a pierce) applies after. There is no hidden clamp: the number shown is
// the number dealt.
//
// ---- PRESENTATION HOOK API (the visuals animate this; every hook is optional, the rules apply either way) ----------
// scoreStrike(B, mv, e, { obj }) -> Score   (pure: Battle.calc wraps it; previews, the forecast and the strike agree)
//   Score = { hand: { id, name, level, chips, mult }, chips, mult, perHit, hits, zap, total, fizzle, steps, lines }
//   steps: the ORDERED list of sources; each step carries `at: { chips, mult }` (the running totals after it):
//     { src: 'hand',   id, name, level, chips, mult }                     the hand's levelled base
//     { src: 'card',   i, id, chips?, mult?, hits?, retrigger?, by?, debuffed?, faceDown? }   each card, merge order
//     { src: 'mod',    id, text, chips?, mult? }                          a Law / relic bending the physics (Calculus…)
//     { src: 'effect', id, kind, text, mult? | xmult? }                  merge effects (synergy, Lens, discovery, Heat)
//     { src: 'held',   id, text, mult? | xmult? }                         cards still in your hand (Paradox, Hubris…)
//     { src: 'charm',  slot, id, text, chips? | mult? | xmult?, locked? } a charm firing (or LOCKED), left to right
//     { src: 'rule',   id, text, xmult }                                  the boss's rule (a "boss blind")
//     { src: 'foe',    text, xmult }                                      the target
//     { src: 'total',  chips, mult, perHit, hits, zap, total, fizzle? }
//   Battle events (battle.js, all `await this.fx.x?.(…)`):
//     fx.score(res, { mv, target, obj })   right before a strike lands (res is the Score above)
//     fx.charmFired(slot, ch, what)         a charm's event hook did something (gold, growth, a free draw…)
//     fx.charmUsed(slot, ch)                a charm's ACTIVE ability (once per fight) was used
//     fx.deckEffect(ev)                     a foe acted on your deck: ev = { by, label, added:[{card, to}], curse,
//                                           debuff:{kind,turns}, hand, discards, locked:{slot,id}, text }
//     fx.bossRule(rule, foe)                a boss's rule took hold at battle start
//     fx.discarded(slot, why)               (existing) why = 'bin' for the free discard
//   Run state (run.js): run.hands {id: level}, run.charms [{ uid, id, n }]; levelHand / addCharm / sellCharm / moveCharm.
import { BASICS } from './data/cards.js';
import { CHARMS } from './data/charms.js';

/** chips per m/s a card adds (kg are mult 1:1) */
export const CHIP_V = 2;
// THE HANDS (best first). chips / mult at level 1; up: [+chips, +mult] per level.
export const HANDS = {
  law: { name: 'Law of Nature', rule: 'A hidden Law of Nature', chips: 60, mult: 7, up: [25, 3] },
  quartet: { name: 'Quartet', rule: 'One card four times', chips: 50, mult: 6, up: [20, 3] },
  orbit: { name: 'Full Orbit', rule: 'A Triple and a Pair in one object', chips: 36, mult: 4, up: [15, 2] },
  compound: { name: 'Compound', rule: 'All four kinds: Matter, Law, Energy, Instrument', chips: 30, mult: 4, up: [15, 2] },
  triple: { name: 'Triple', rule: 'One card three times', chips: 24, mult: 3, up: [12, 2] },
  twopair: { name: 'Two Pair', rule: 'Two different cards, twice each', chips: 16, mult: 2, up: [10, 1] },
  reaction: { name: 'Reaction', rule: 'Two of its properties react (a synergy)', chips: 12, mult: 2, up: [8, 1] },
  pair: { name: 'Pair', rule: 'One card twice (an Echo counts)', chips: 8, mult: 2, up: [8, 1] },
  toss: { name: 'Toss', rule: 'Any launched object', chips: 4, mult: 1, up: [6, 1] },
};
export const HAND_ORDER = Object.keys(HANDS);
const base = (id) => BASICS[id]?.mutantOf || id;

/** the hand a merge makes: ec = the cards that count (Echoes resolved), syn = its synergies, special = its discovery */
export function handOf(ec, syn = [], special = null) {
  if (special?.law) return 'law';
  const cnt = {}; for (const c of ec) { const b = base(c.id); cnt[b] = (cnt[b] || 0) + 1; }
  const n = Object.values(cnt).sort((a, b) => b - a); const [a = 0, b = 0] = n;
  if (a >= 4) return 'quartet';
  if (a >= 3 && b >= 2) return 'orbit';
  const kinds = new Set(ec.map((c) => BASICS[c.id]?.kind)); if (['matter', 'law', 'energy', 'tool'].every((k) => kinds.has(k))) return 'compound';
  if (a >= 3) return 'triple';
  if (a >= 2 && b >= 2) return 'twopair';
  if (syn.some((r) => !r.anti && (r.plus || r.chain))) return 'reaction';
  if (a >= 2) return 'pair';
  return 'toss';
}
/** a hand at a level: { id, name, level, chips, mult } */
export function handAt(id, level = 1) {
  const H = HANDS[id] || HANDS.toss; const L = Math.max(1, level | 0);
  return { id, name: H.name, level: L, chips: H.chips + H.up[0] * (L - 1), mult: H.mult + H.up[1] * (L - 1) };
}
export const handLevel = (run, id) => Math.max(1, run?.hands?.[id] || 1);

// ---------------------------------------------------------------- the move's own score (no battle: cards, menus, lab)
/** steps for the hand, the cards, the physics mods and the merge effects. hand: a handAt(); x: options */
function coreSteps(mv, hand, x = {}) {
  const a = mv.attack; const steps = []; let chips = hand.chips, mult = hand.mult; const at = () => ({ chips, mult });
  steps.push({ src: 'hand', id: hand.id, name: hand.name, level: hand.level, chips: hand.chips, mult: hand.mult, at: at() });
  const parts = a.parts || [];
  parts.forEach((p, i) => {
    const off = x.debuff?.(p) || (p.fd ? 'faceDown' : null);
    const once = (extra = {}) => { if (off) { steps.push({ src: 'card', i, id: p.id, chips: 0, mult: 0, [off === 'faceDown' ? 'faceDown' : 'debuffed']: true, ...extra, at: at() }); return; }
      chips += p.chips; mult += p.mult; const s = { src: 'card', i, id: p.id, ...extra, at: at() }; if (p.chips) s.chips = p.chips; if (p.mult) s.mult = p.mult; if (p.hits && !extra.retrigger) s.hits = p.hits; steps.push(s); };
    if (p.dead) { steps.push({ src: 'card', i, id: p.id, chips: 0, mult: 0, dead: true, at: at() }); return; }
    once();
    for (const r of x.retrigger?.(p, i) || []) once({ retrigger: true, by: r.by }); // charms (and Kronos) that score a card again
  });
  for (const m of a.mods || []) { chips += m.chips || 0; mult += m.mult || 0; steps.push({ src: 'mod', ...m, at: at() }); }
  for (const f of a.effects || []) { if (f.mult) mult += f.mult; if (f.xmult != null) mult *= f.xmult; steps.push({ src: 'effect', ...f, at: at() }); }
  return { steps, chips, mult };
}
/** a Move's score with no battle around it (level-1 hands unless given): what the card face and the lab show */
export function moveScore(mv, levels = null) {
  const hand = handAt(mv.hand || 'toss', levels?.[mv.hand] || 1); const { steps, chips: c0, mult: m0 } = coreSteps(mv, hand);
  const chips = Math.max(0, Math.round(c0)), mult = Math.max(0, m0); const a = mv.attack;
  const perHit = a.fizzle || !a.moving ? 0 : Math.floor(chips * mult);
  steps.push({ src: 'total', chips, mult: r2(mult), perHit, hits: a.hits, total: perHit * a.hits, at: { chips, mult } });
  return { hand, chips, mult: r2(mult), perHit, steps, lines: stepLines(steps) };
}
const r2 = (x) => Math.round(x * 100) / 100;
const fm = (k) => String(r2(k));

// ---------------------------------------------------------------- the strike in battle
/** the context a charm's score() reads */
function strikeCtx(B, mv, e, obj) {
  const run = B.run; const a = mv.attack; const ec = mv.ec || mv.comps;
  const kinds = { matter: 0, law: 0, energy: 0, tool: 0 }; for (const c of ec) { const k = BASICS[c.id]?.kind; if (k in kinds) kinds[k]++; }
  const inHand = []; for (const sl of B.hand || []) for (const c of sl.cards) inHand.push(c);
  const held = (B.held || []); const hi = obj ? held.findIndex((h) => h.uid === obj.uid) : -1;
  return { B, run, mv, a, e, obj, hand: mv.hand, ec, kinds, n: mv.n, inHand, heat: B.heatOn?.() ? B.heat : 0,
    strikeN: B.strikeN?.(obj) ?? 0, turnStrike: (B.flags?.turnStrikes || 0) + Math.max(0, hi), throwN: B.throwN?.(obj) ?? 0,
    has: (b) => ec.some((c) => base(c.id) === b), tags: mv.tags || new Set() };
}
export function scoreStrike(B, mv, e, { obj = null } = {}) {
  const a = mv.attack; const run = B.run; const R = B.rules || {}; const charms = B.charmList?.() || [];
  const x = strikeCtx(B, mv, e, obj);
  // the hand, levelled; the King plays every hand at level 1, a Discord in your hand drops it one level
  const L0 = handLevel(run, mv.hand); let lvl = R.flat ? 1 : charms.some((c) => c.id === 'principia' && !B.charmLocked(c.slot)) ? 1 + (L0 - 1) * 2 : L0;
  const discord = x.inHand.filter((c) => c.id === 'discord').length; if (discord) lvl = Math.max(1, lvl - discord);
  const hand = handAt(mv.hand || 'toss', lvl);
  // the cards: debuffed kinds (an enemy's curse, the Bishop's diagonal) and retriggers (charms, Kronos)
  const deb = [].concat(B.debuffedKind?.() || []);
  const retrigger = (p, i) => {
    const out = []; if (B.flags?.kronos) out.push({ by: 'kronos' });
    for (const ch of charms) { const C = CHARMS[ch.id]; if (!C?.retrigger || B.charmLocked(ch.slot)) continue; const n = C.retrigger(x, p, i, ch) || 0; for (let k = 0; k < n; k++) out.push({ by: ch.slot }); }
    return out;
  };
  const core = coreSteps(mv, hand, { debuff: (p) => (deb.includes(p.kind) ? 'debuffed' : null), retrigger });
  const steps = core.steps; let chips = core.chips, mult = core.mult; const at = () => ({ chips: Math.round(chips), mult: r2(mult) });
  let fizzle = a.fizzle || null; let split = false;
  // cards still in your hand
  const para = x.inHand.filter((c) => c.id === 'paradox').length;
  if (para) { const d = Math.min(para * 2, Math.max(0, mult - 1)); mult -= d; steps.push({ src: 'held', id: 'paradox', text: `Paradox in hand: −${para * 2} mult`, mult: -d, at: at() }); }
  if (x.turnStrike === 0 && x.inHand.some((c) => c.id === 'hubris')) { mult *= 0.75; steps.push({ src: 'held', id: 'hubris', text: 'Hubris in hand: the first strike ×0.75', xmult: 0.75, at: at() }); }
  // the charms, left to right
  x.chips = chips; x.mult = mult;
  for (const ch of charms) {
    const C = CHARMS[ch.id]; if (!C) continue;
    if (B.charmLocked(ch.slot)) { if (C.score) steps.push({ src: 'charm', slot: ch.slot, id: ch.id, locked: true, text: `${C.name}: locked`, at: at() }); continue; }
    if (!C.score) continue; x.chips = chips; x.mult = mult; const r = C.score(x, ch); if (!r) continue;
    const s = { src: 'charm', slot: ch.slot, id: ch.id, text: r.text || C.name };
    if (r.chips) { chips += r.chips; s.chips = r.chips; }
    if (r.mult) { mult += r.mult; s.mult = r.mult; }
    if (r.xmult != null && r.xmult !== 1) { mult *= r.xmult; s.xmult = r.xmult; }
    if (r.fizzle) { fizzle = r.text; s.fizzle = true; }
    if (r.split) split = true;
    s.at = at(); steps.push(s);
  }
  // the boss's rule (a boss blind)
  for (const rule of B.ruleLines?.(mv, x) || []) { mult *= rule.xmult; steps.push({ src: 'rule', ...rule, at: at() }); }
  // the target
  for (const l of B.targetLines?.(mv, e) || []) { if ((l.mul ?? 1) === 1) { steps.push({ src: 'foe', text: l.text, note: true, at: at() }); continue; } mult *= l.mul; steps.push({ src: 'foe', text: l.text, xmult: l.mul, at: at() }); }
  chips = Math.max(0, Math.round(chips)); mult = Math.max(0, mult);
  const moving = a.moving; const hits = (a.hits || 1) * (split ? 3 : 1);
  let perHit = fizzle || !moving ? 0 : Math.floor(chips * mult); if (split) perHit = Math.floor(perHit * 0.4);
  const zap = !fizzle && a.charge && !(e && B.immune?.(e, 'electric')) ? Math.round(a.charge * (e && (e.st?.wet || a.wet) ? 2 : 1) * (B.dotK?.(e) ?? 1)) : 0; // (the same per-point scale as Battle.strike)
  const total = perHit * hits + zap;
  steps.push({ src: 'total', chips, mult: r2(mult), perHit, hits, zap, total, ...(fizzle ? { fizzle } : {}), at: { chips, mult: r2(mult) } });
  return { hand, chips, mult: r2(mult), perHit, hits, zap, total, fizzle, split, steps, lines: stepLines(steps) };
}

// ---------------------------------------------------------------- the arithmetic as ink (manifest.js mathLines)
/** steps -> legacy breakdown lines { kind, text, mul?, value? } (hand, chips, mult, xmult, charm, foe, total) */
export function stepLines(steps) {
  const L = [];
  for (const s of steps) {
    if (s.src === 'hand') L.push({ kind: 'hand', text: `${s.name.toUpperCase()}${s.level > 1 ? ' lv' + s.level : ''}: ${s.chips} chips × ${s.mult} mult` });
    else if (s.src === 'card') { const nm = BASICS[s.id]?.name || s.id; if (s.dead) continue; if (s.faceDown) L.push({ kind: 'anti', text: `${nm}: face-down, scores nothing` }); else if (s.debuffed) L.push({ kind: 'anti', text: `${nm}: debuffed, scores nothing` }); else { const p = []; if (s.chips) p.push(`${s.chips > 0 ? '+' : ''}${s.chips} chips`); if (s.mult) p.push(`${s.mult > 0 ? '+' : ''}${s.mult} mult`); if (s.hits) p.push(`+${s.hits} hit`); if (p.length) L.push({ kind: s.retrigger ? 'charm' : 'card', text: `${nm}${s.retrigger ? ' again' : ''}: ${p.join(', ')}` }); } }
    else if (s.src === 'mod') L.push({ kind: 'card', text: `${s.text}: ${[s.chips ? `+${s.chips} chips` : '', s.mult ? `+${s.mult} mult` : ''].filter(Boolean).join(', ')}` });
    else if (s.src === 'effect' || s.src === 'held' || s.src === 'charm' || s.src === 'rule' || s.src === 'foe') {
      if (s.locked) { L.push({ kind: 'anti', text: s.text }); continue; } if (s.note && s.xmult == null) { L.push({ kind: 'note', text: s.text }); continue; }
      const neg = (s.xmult != null && s.xmult < 1) || (s.mult || 0) < 0;
      const kind = s.src === 'charm' ? 'charm' : s.src === 'foe' ? 'foe' : s.src === 'rule' ? 'anti' : s.kind || (neg ? 'anti' : 'syn');
      if (s.xmult != null) L.push({ kind: s.xmult < 1 && s.src !== 'foe' ? 'anti' : kind, text: s.text, mul: s.xmult });
      else { const p = [s.chips ? `+${s.chips} chips` : '', s.mult ? `${s.mult > 0 ? '+' : ''}${s.mult} mult` : ''].filter(Boolean).join(', '); L.push({ kind, text: p ? `${s.text}: ${p}` : s.text }); }
    } else if (s.src === 'total') L.push({ kind: 'total', text: s.fizzle ? `fizzles: 0` : `= ${s.chips} × ${fm(s.mult)}${s.perHit !== Math.floor(s.chips * s.mult) ? ` → ${s.perHit}` : ''}${s.hits > 1 ? ` × ${s.hits} hits` : ''}${s.zap ? ` + zap ${s.zap}` : ''} = ${s.total}`, chips: s.chips, mult: s.mult });
  }
  return L;
}
/** a short equation for a card face / spell card: "12 × 4 = 48" (× hits) */
export function equation(sc, hits = 1) { if (!sc) return ''; return `${sc.chips} × ${fm(sc.mult)}${hits > 1 ? ` × ${hits}` : ''} = ${sc.perHit * hits}`; }
