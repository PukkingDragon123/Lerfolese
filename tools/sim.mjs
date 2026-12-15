// Headless battle simulator: plays many battles to catch rule-engine errors and gauge balance (HARD difficulty).
// Every encounter is played at the point of a run where it is met: normals early with a near-starter deck, elites
// mid-run with a bigger deck and an artifact or two, guardians at the end with a full deck and a few artifacts.
// The player prepares objects greedily by the live calculation (so it seeks synergies and avoids anti-synergies),
// reads the thought bubbles and BLOCKS what it can of the telegraphed damage first (Slay-the-Spire style), eats when
// hurt, cycles with the draw / discard cards (Notebook, Hypothesis, Scratchpad, Recycle), uses the combinators
// (Echo clones, Looking-Glass twins), and answers each fight's story dilemma at random (riddles 70% right).
// Event bosses (the Sphinx, Prometheus' eagle) count as elites; guardians are the act bosses. ACT II (the Himmapan) is
// reported apart: normal2 / elite2 / guardian2 are its encounters met with the deck a run carries into Act II.
// Card economy (build loop): the extra cards a deck has by each tier come from the card pick after each won fight (one
// of three, at random here, sometimes skipped), Discoveries (first-time merges) and events; a few are upgraded (shop,
// laboratory). APPLE HEAT: the player vents before it would overheat, keeps merges that would
// overheat out unless they pay, and quenches / vents into Block with Quench and Bellows when the apple is hot.
// CHIPS × MULT and CHARMS: by each tier the run has bought / been offered charms (shop visits: the bot buys the best
// value it can afford, sells the weakest when full) and levelled a few hands (star charts, a boss's star); it orders
// its charms +chips, +mult, retriggers, then ×mult, uses ACTIVE charms when they pay, spends its free discard on
// Status cards (or digs for Matter), and plays the chips × mult hands the live arithmetic rates best.
//   node tools/sim.mjs [battles=200] [--quiet] [--picks] [--noheat] [--start=<id>] [--diff=<json>] [--charms]
import { newRun, battleRewards, discoveryChoices, mkCard, unlocked, canUpgrade, upgradeCard, charmChoices, addCharm, sellCharm, levelHand, charmSlots } from '../src/game/run.js';
import { CHARMS, charmPhase } from '../src/game/data/charms.js';
import { HAND_ORDER } from '../src/game/scoring.js';
import { Battle, DIFF } from '../src/game/battle.js';
import { RNG } from '../src/core/util.js';
import { BASICS, CARD_POOL } from '../src/game/data/cards.js';
import { ITEMS } from '../src/game/data/items.js';
import { ENCOUNTERS } from '../src/game/data/enemies.js';
import { flatten } from '../src/game/combos.js';

const N = +(process.argv[2] || 200); const quiet = process.argv.includes('--quiet');
const START = process.argv.find((x) => x.startsWith('--start='))?.slice(8) || null; // a constellation start (run.js STARTS)
const tune = process.argv.find((x) => x.startsWith('--diff=')); if (tune) Object.assign(DIFF, JSON.parse(tune.slice(7))); // e.g. --diff='{"hp":{"normal":2,"elite":2,"guardian":2}}'
const E = ENCOUNTERS.wilderness;
const TIER = {
  normal: { floor: [0, 4], extra: [0, 4], arts: [0, 1], ups: [0, 0], shops: [0, 1], levels: [0, 0] },
  elite: { floor: [5, 8], extra: [4, 7], arts: [0, 1], ups: [0, 2], shops: [1, 3], levels: [0, 2] },
  guardian: { floor: [11, 12], extra: [7, 11], arts: [1, 2], ups: [1, 3], shops: [3, 5], levels: [2, 4] },
  // ACT II (the Himmapan, floors 5-14): the deck that beat the Pawn, then growing through the act
  normal2: { floor: [5, 9], extra: [8, 12], arts: [1, 2], ups: [1, 3], shops: [3, 5], levels: [2, 4] },
  elite2: { floor: [9, 12], extra: [10, 14], arts: [1, 3], ups: [2, 4], shops: [4, 6], levels: [3, 5] },
  guardian2: { floor: [14, 14], extra: [12, 16], arts: [2, 3], ups: [3, 5], shops: [5, 7], levels: [4, 6] },
};
const E2 = ENCOUNTERS.himmapan; const ACT2 = new Set((E2?.guardian || []).map((g) => g.join()));
// the bot's taste in charms: ×mult and retriggers first, then +mult, then chips; downsides only when rare enough
const charmValue = (id) => { const C = CHARMS[id]; const t = C.tags; return ({ common: 1, uncommon: 2, rare: 3, legendary: 4 })[C.rarity] + (t.includes('xmult') ? 3 : 0) + (t.includes('retrigger') ? 2 : 0) + (t.includes('mult') ? 1.5 : 0) + (t.includes('active') ? 1 : 0) - (t.includes('downside') ? 1.5 : 0) - (t.includes('gold') ? 1 : 0); };
const charmUse = {}; const scoreByFloor = {}; let bestScore = 0; let deckFx = 0, statusDiscards = 0, activesUsed = 0; const ruleSeen = {};
// bosses: every act's piece of the Grandmaster (data/chess.js) plus the old guardians, now mid-bosses among the later acts' elites
const BOSSES = []; for (const A of Object.values(ENCOUNTERS)) for (const g of [...(A.guardian || []), ...(A.midboss || [])]) if (!BOSSES.some((b) => b.join() === g.join())) BOSSES.push(g);
const ONLY = process.argv.find((x) => x.startsWith('--only='))?.slice(7); // e.g. --only=guardian
const MATCH = (() => { const m = process.argv.find((x) => x.startsWith('--match='))?.slice(8); return m ? new RegExp(m) : null; })(); // e.g. --match=pawn|knight
const list = [...E.easy.map((g) => ['normal', g]), ...E.hard.map((g) => ['normal', g]), ...E.elite.map((g) => ['elite', g]), ...Object.values(E.event || {}).map((g) => ['elite', g]), ...BOSSES.filter((g) => !ACT2.has(g.join())).map((g) => ['guardian', g])].filter(([t, g]) => (!ONLY || t === ONLY) && (!MATCH || MATCH.test(g.join('+'))));
// ACT II runs after Act I's fights (so Act I's samples stay put): half normals, a quarter elites, a quarter the boss
const T2 = E2 ? { normal2: [...E2.easy, ...E2.hard], elite2: E2.elite, guardian2: E2.guardian } : {}; const N2 = E2 && !process.argv.includes('--act1') ? Math.round(N / 2) : 0;
const list2 = Array.from({ length: N2 }, (_, j) => { const t = ['normal2', 'normal2', 'elite2', 'guardian2'][j % 4]; const L = T2[t]; return [t, L[Math.floor(j / 4) % L.length]]; }).filter(([t, g]) => (!ONLY || t === ONLY || t === ONLY + '2') && (!MATCH || MATCH.test(g.join('+'))));
const ARTS = Object.keys(ITEMS).filter((id) => !ITEMS[id].charm && ['talaria', 'aegis', 'greaves', 'ram', 'lever', 'horn_shard', 'plumb_bob', 'gorgon_scale', 'wine_flask'].includes(id)).filter(unlocked);
const TOP = process.argv.includes('--top') ? [] : null; const stats = {}; const tiers = {}; const oneTurn = {}; const bigBlows = {}; let blockedTot = 0, takenTot = 0, discards = 0; let overheats = 0, vents = 0, heatSum = 0, heatN = 0; const tierN = {}; let errors = 0, placed = 0, laws = 0, fizzles = 0, best = 0, dilemmas = 0, twins = 0, clones = 0; const picks = {};

for (let i = process.argv.includes('--act2') ? N : 0; i < N + list2.length; i++) { // --act2: only Act II (same seeds)
  const [tier, enemies] = i < N ? list[i % list.length] : list2[i - N]; const T = TIER[tier]; const base = tier.replace(/2$/, ''); const key = enemies.join('+');
  const run = newRun(1000 + i, { start: START }); const r = new RNG(i * 13 + 5);
  run.floor = r.int(T.floor[0], T.floor[1]); if (process.argv.includes('--noheat')) run.flags.noHeat = true; // compare: the same fights without apple Heat
  // a deck and curios found by this point of a run
  for (let k = r.int(T.extra[0], T.extra[1]); k > 0; k--) { const opts = discoveryChoices(run, 3); run.deck.push(mkCard(r.pick(opts))); }
  for (let k = r.int(T.ups[0], T.ups[1]); k > 0; k--) { const c = r.pick(run.deck.filter(canUpgrade)); if (c) upgradeCard(c); }
  for (let k = r.int(T.arts[0], T.arts[1]); k > 0; k--) { const a = r.pick(ARTS); if (!run.items.includes(a)) run.items.push(a); }
  // CHARMS: a few shop visits (3 on offer, buy the best value, sell the weakest when full), elite offers; then order them
  run.gold = 0; for (let k = r.int(T.shops[0], T.shops[1]); k > 0; k--) {
    run.gold += r.int(70, 130); const offer = charmChoices(run, 3, { rare: base === 'guardian' ? 1 : 0, rng: r }).sort((x, y) => charmValue(y) - charmValue(x));
    for (const id of offer) { if (run.gold < CHARMS[id].price) continue; if (run.charms.length >= charmSlots(run)) { const worst = run.charms.reduce((a, c, i) => (charmValue(c.id) < charmValue(run.charms[a].id) ? i : a), 0); if (charmValue(run.charms[worst].id) >= charmValue(id)) continue; sellCharm(run, worst); } run.gold -= CHARMS[id].price; addCharm(run, id); break; }
  }
  run.charms.sort((x, y) => charmPhase(x.id) - charmPhase(y.id)); for (const c of run.charms) if (CHARMS[c.id].on?.win || CHARMS[c.id].on?.discard || CHARMS[c.id].on?.overheat) c.n = base === 'guardian' ? (tier === 'guardian2' ? 9 : 6) : base === 'elite' ? (tier === 'elite2' ? 5 : 2) : (tier === 'normal2' ? 4 : 0); // (the scaling ones have grown a little)
  for (let k = r.int(T.levels[0], T.levels[1]); k > 0; k--) levelHand(run, r.pick(['pair', 'reaction', 'toss', 'twopair', 'triple', r.pick(HAND_ORDER)]));
  run.gold = r.int(20, 120); const charmsHeld = run.charms.map((c) => c.id);
  const fx = {
    async chooseCards(pool, o) { // keep matter and launchers, throw away the weakest; Recycle tosses everything below the bar
      const val = (s) => { const mv = b.moveOf(s); const d = BASICS[s.cards[0]?.id] || {}; return (d.kind === 'matter' ? 10 : 0) + (d.launch ? 6 : 0) + (mv?.self.block || 0) * 0.5 + (mv?.attack.perHit || 0) * 0.2; };
      const sorted = [...pool].sort((x, y) => val(x) - val(y)); const n = o.recycle ? sorted.filter((s) => val(s) < 4).length : o.min || 0; discards += n; return sorted.slice(0, n).map((s) => s.uid); },
    async discoverPick(mv, opts) { if (mv.special?.law) laws++; return r.pick(opts); },
    async fizzle() { fizzles++; },
    async dilemma(d) { dilemmas++; const i = d.riddle ? (r.chance(0.7) ? d.options.findIndex((o) => o.right) : r.int(0, d.options.length - 1)) : r.int(0, d.options.length - 1); const k = `${d.title}: ${d.options[i].label}`; picks[k] = (picks[k] || 0) + 1; return i; },
    async mirrored() { twins++; },
    async cloned() { clones++; },
  };
  fx.vented = async () => { vents++; };
  fx.score = async (res) => { if (!res.total) return; const f = run.floor; (scoreByFloor[f] ||= []).push(res.total); bestScore = Math.max(bestScore, res.total); };
  fx.deckEffect = async () => { deckFx++; }; fx.bossRule = async (rule) => { ruleSeen[rule.id] = (ruleSeen[rule.id] || 0) + 1; };
  // PACING metrics: every enemy blow (before Block, after Vulnerable) as a share of max HP, the raw damage of each
  // whole enemy turn, the hardest single strike the player lands and the damage dealt in one player round
  const M = { blow: 0, foeTurn: 0, foeLoss: 0, round: 0 }; let turnRaw = 0, turnLoss = 0, roundDmg = 0;
  fx.playerHit = async (dmg, o) => { if (!o.source) return; const raw = dmg + (o.blocked || 0); M.blow = Math.max(M.blow, raw / b.player.maxHp); turnRaw += raw; turnLoss += dmg; if (raw / b.player.maxHp > 0.3) bigBlows[`${o.source.id}:${o.source.intent?.label}`] = Math.max(bigBlows[`${o.source.id}:${o.source.intent?.label}`] || 0, raw); };
  fx.enemyHit = async (e, dmg) => { roundDmg += dmg; };
  fx.enemyAct = async () => { if (roundDmg) { M.round = Math.max(M.round, roundDmg); roundDmg = 0; } };
  fx.release = async (o, mv, t) => { if (mv.attack.heatTier) { tierN[mv.attack.heatTier] = (tierN[mv.attack.heatTier] || 0) + 1; heatSum += b.heat; heatN++; }
    if (TOP) { const c = b.calc(mv, t, { obj: o }); TOP.push({ total: c.total, tier, key: mv.key, lines: c.lines.map((l) => l.kind === 'base' || l.kind === 'total' ? l.text : `x${+(l.mul ?? 1).toFixed(2)} ${l.text}`).join(' | ') }); } };
  const b = new Battle({ run, enemies, rng: new RNG(i * 7 + 1), fx, kind: base });
  try {
    await b.start(); let guard = 0;
    const TRACE = process.argv.includes('--trace') && i < 3; // print each turn: your HP and Block, the foes' HP and intents
    while (!b.over && guard++ < 40) {
      await playTurn(b, r);
      if (TRACE) console.log(`  T${b.turn} you ${b.player.hp}/${b.player.maxHp} blk ${b.player.block} | ` + b.alive().map((e) => `${e.id} ${e.hp}/${e.maxHp}${e.block ? ' b' + e.block : ''} -> ${e.intent?.label || e.intent?.kind} ${e.intent?.dmg ? b.attackValue(e, e.intent.dmg) + 'x' + (e.intent.hits || 1) : ''}`).join(' ; '));
      if (!b.over) { const full = b.player.hp >= b.player.maxHp; turnRaw = 0; turnLoss = 0; await b.endTurn(); M.foeTurn = Math.max(M.foeTurn, turnRaw / b.player.maxHp); M.foeLoss = Math.max(M.foeLoss, turnLoss / b.player.maxHp); if (full && b.phase === 'lost') oneTurn[tier] = (oneTurn[tier] || 0) + 1; }
      M.round = Math.max(M.round, roundDmg); roundDmg = 0;
    }
    if (TRACE) console.log(`  => ${b.phase} after ${b.turn} turns, hp ${b.player.hp}`);
    b.finish();
    const s = (stats[key] ||= { tier, n: 0, won: 0, turns: 0, hpLeft: 0, foeTurn: 0 }); s.n++; if (b.phase === 'won') s.won++; s.turns += b.turn; s.hpLeft += b.player.hp; s.foeTurn = Math.max(s.foeTurn, M.foeTurn);
    const t = (tiers[tier] ||= { n: 0, won: 0, turns: [], wturns: [], blow: 0, foeTurn: 0, foeLoss: 0, hit: [], quick: 0, round: [] }); t.foeLoss = Math.max(t.foeLoss, M.foeLoss); t.n++; if (b.phase === 'won') { t.won++; t.wturns.push(b.turn); if (b.turn <= 2) t.quick++; }
    t.turns.push(b.turn); t.blow = Math.max(t.blow, M.blow); t.foeTurn = Math.max(t.foeTurn, M.foeTurn); t.hit.push(run.stats.bestHit || 0); t.round.push(M.round / Math.max(1, b.enemies.reduce((k, e) => k + (e.def.isHead || e.def.minion ? 0 : e.maxHp), 0)));
    blockedTot += b.stats.blocked; takenTot += b.stats.taken; overheats += b.flags.overheats || 0;
    best = Math.max(best, run.stats.bestHit || 0);
    battleRewards(run, base, enemies);
    for (const id of new Set(charmsHeld)) { const u = (charmUse[id] ||= { n: 0, won: 0 }); u.n++; if (b.phase === 'won') u.won++; }
  } catch (e) { errors++; if (errors < 4) console.error(key, e.stack); }
}

// ---- the player: survive first, then build the best objects the live arithmetic allows
async function playTurn(b, r) {
  const P = b.player; const kindOf = (s) => BASICS[s.cards[0]?.id]?.kind; const id = (s) => s.cards[0]?.id;
  const threat = b.alive().reduce((k, e) => k + b.threatOf(e), 0);
  // ACTIVE charms that pay now: draw (turn 1), strip a big Block, burn Status cards
  for (let i = 0; i < (b.run.charms || []).length; i++) { const c = b.run.charms[i]; if (!b.charmActive(i)) continue;
    const go = c.id === 'spool' ? b.turn === 1 : c.id === 'lodestar' ? (b.front()?.block || 0) >= 20 : c.id === 'lamp' ? b.hand.filter((s) => s.cards.some((x) => BASICS[x.id]?.unplayable)).length >= 2 : false;
    if (go && await b.useCharm(i)) activesUsed++; if (b.over) return; }
  // the FREE DISCARD: a Status card first (Rot, then Paradox, the curses...), else dig for Matter when there is none
  { const st = b.hand.filter((s) => s.cards.some((x) => BASICS[x.id]?.unplayable)).sort((x, y) => (BASICS[id(y)]?.rot ? 3 : BASICS[id(y)]?.paradox ? 2 : 1) - (BASICS[id(x)]?.rot ? 3 : BASICS[id(x)]?.paradox ? 2 : 1));
    while (b.flags.discardsLeft > 0 && st.length && !b.over) { const s = st.shift(); if (BASICS[id(s)]?.ethereal && st.length) continue; if (await b.play(s.uid, { type: 'bin' })) statusDiscards++; }
    if (b.flags.discardsLeft > 0 && !b.hand.some((s) => kindOf(s) === 'matter') && b.draw.length + b.discard.length > 0) { const lone = b.hand.filter((s) => s.cards.length === 1 && s.cards[0].type !== 'power' && !BASICS[id(s)]?.launch); if (lone.length) await b.play(lone[0].uid, { type: 'bin' }); } }
  // an Echo on Newton clones the leftmost card first (so it is played like the original)
  for (const s of [...b.hand]) if (id(s) === 'echo' && s.cards.length === 1 && b.hand.length > 1 && r.chance(0.5)) await b.play(s.uid, { type: 'self' });
  // powers are enacted at once
  for (const s of [...b.hand]) if (s.cards[0].type === 'power') await b.play(s.uid, { type: 'self' });
  // cycle first: draw cards, Scratchpad / Recycle (more options before committing)
  for (const s of [...b.hand]) if (['notebook', 'hypothesis', 'scratchpad', 'recycle'].includes(id(s)) && s.cards.length === 1 && r.chance(0.85)) { if (b.over) return; await b.play(s.uid, { type: 'self' }); }
  // APPLE HEAT: let it out before it would overheat (all foes Burn half); a hot apple feeds Quench / Bellows
  if (b.heat >= 8 && b.canVent() && r.chance(0.85)) await b.vent();
  for (const s of [...b.hand]) if (['quench', 'bellows'].includes(id(s)) && s.cards.length === 1 && b.heat >= 6 && r.chance(0.8)) { if (b.over) return; await b.play(s.uid, { type: 'self' }); }
  // eat when hurt; then BLOCK what the bubbles promise (the most Block per card first, keep one Matter to throw)
  for (const s of [...b.hand]) if (/apple/.test(id(s)) && P.hp < P.maxHp * 0.45 && r.chance(0.8)) await b.play(s.uid, { type: 'self' });
  let need = threat - P.block - (P.hp > P.maxHp * 0.7 ? 6 : 2);
  const braces = b.hand.map((s) => ({ s, mv: b.moveOf(s) })).filter((x) => x.mv?.self.block > 0).sort((x, y) => y.mv.self.block - x.mv.self.block);
  for (const { s, mv } of braces) {
    if (need <= 0 || b.over) break; const matterLeft = b.hand.filter((x) => kindOf(x) === 'matter').length;
    if (kindOf(s) === 'matter' && matterLeft <= 1 && need < P.hp * 0.5) continue; // keep something to throw unless the blow would be ruinous
    if (!b.hand.includes(s) || r.chance(0.12)) continue; await b.play(s.uid, { type: 'self' }); need -= mv.self.block;
  }
  // place matter (the heaviest first)
  const matter = b.hand.filter((s) => b.preview(s.uid, { type: 'air' }).ok).sort((x, y) => (BASICS[id(y)]?.m || 0) - (BASICS[id(x)]?.m || 0));
  for (const s of matter.slice(0, 2)) { await b.play(s.uid, { type: 'air', pos: { x: 0, y: 2.5, z: 1 } }); placed++; }
  // merge every other card where it adds the most (expected damage after artifacts, synergies and the target)
  for (let pass = 0; pass < 8; pass++) {
    let bestGain = 0, move = null;
    for (const s of b.hand) {
      if (s.cards[0].type === 'power' || kindOf(s) === 'matter') continue;
      for (const o of b.held) {
        const cur = b.heldPreview(o).est?.ev || 0; const pv = b.preview(s.uid, { type: 'held', uid: o.uid }); const nxt = pv.est?.ev || 0;
        const burn = pv.heat?.over ? 25 : 0; // an overheat scorches you and burns a card: only if it really pays
        const gain = -burn + (pv.kind === 'mirror' ? (pv.ok && b.heldMove(o).attack.launched ? cur * 0.9 : 0) : nxt - cur + (pv.move?.attack.launched && !b.heldMove(o).attack.launched ? 3 : 0)); // a twin doubles a launched object
        if (gain > bestGain) { bestGain = gain; move = [s, o]; }
      }
    }
    if (!move || r.chance(0.08)) break; // (people miss things)
    await b.play(move[0].uid, { type: 'held', uid: move[1].uid });
  }
  // ACTIVE charms for the release: Kronos (two launched objects or more), the Tongs (a warm apple object)
  for (let i = 0; i < (b.run.charms || []).length; i++) { const c = b.run.charms[i]; if (!b.charmActive(i)) continue; const launched = b.held.filter((o) => b.heldMove(o).attack.launched).length;
    const go = c.id === 'kronos' ? launched >= 2 || (launched >= 1 && b.turn >= 3) : c.id === 'tongs' ? b.held.some((o) => o.comps.some((k) => /apple/.test(k.id))) && b.heat >= 3 : false;
    if (go && await b.useCharm(i)) activesUsed++; }
  // leftovers: anything useful on Newton
  for (const s of [...b.hand]) { const mv = b.moveOf(s); if (mv?.self.valid && kindOf(s) !== 'matter' && !((mv.self.quench || mv.self.vent) && b.heat < 4) && !(b.preview(s.uid, { type: 'self' }).heat?.over) && r.chance(0.7)) await b.play(s.uid, { type: 'self' }); }
}

const pct = (a, b) => `${(100 * a / Math.max(1, b)).toFixed(0)}%`;
if (!quiet) for (const k in stats) { const s = stats[k]; console.log(`${s.tier.padEnd(9)} ${k.padEnd(24)} win ${pct(s.won, s.n).padStart(4)}  turns ${(s.turns / s.n).toFixed(1)}  hpLeft ${(s.hpLeft / s.n).toFixed(0)}  worst foe turn ${pct(s.foeTurn, 1)}  (n=${s.n})`); }
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };
for (const t of ['normal', 'elite', 'guardian', 'normal2', 'elite2', 'guardian2']) if (tiers[t]) { const T = tiers[t];
  console.log(`TIER ${t.padEnd(9)} win ${pct(T.won, T.n).padStart(4)}  turns med ${q(T.turns, 0.5)} p90 ${q(T.turns, 0.9)} (won: med ${q(T.wturns, 0.5)})  max blow ${pct(T.blow, 1)} of max HP  worst foe turn ${pct(T.foeTurn, 1)} raw / ${pct(T.foeLoss, 1)} lost  1-turn deaths from full ${oneTurn[t] || 0}  best hit ${Math.max(...T.hit)} (p90 ${q(T.hit, 0.9)}, med ${q(T.hit, 0.5)})  best round ${pct(Math.max(...T.round), 1)} of foe HP${t.startsWith('normal') ? `  won T1-2 ${pct(T.quick, T.n)}` : ''}  (n=${T.n})`); }
if (TOP) { TOP.sort((a, b) => b.total - a.total); for (const h of TOP.slice(0, 15)) console.log('   hit', h.total, h.tier, h.key, '::', h.lines); const ks = {}; for (const h of TOP) for (const m of h.lines.matchAll(/x([0-9.]+) ([^|]+)/g)) if (+m[1] > 1) { const k = m[2].replace(/[0-9]+/g, '#').trim().slice(0, 40); ks[k] = (ks[k] || 0) + 1; } console.log('   mult lines >1:', Object.entries(ks).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k}: ${v}`).join(' ; ')); }
if (process.argv.includes('--blows')) for (const [k, v] of Object.entries(bigBlows).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log('   big blow', k, v);
console.log(`dilemmas ${dilemmas} (${(dilemmas / Math.max(1, N)).toFixed(2)} per fight) · twins ${twins} · clones ${clones}`);
if (process.argv.includes('--picks')) for (const [k, n] of Object.entries(picks).sort()) console.log('  ', k, n);
console.log(`objects placed ${placed} · laws discovered ${laws} · fizzles ${fizzles} · best hit ${best} · discards ${discards} · damage blocked ${pct(blockedTot, blockedTot + takenTot)} of blows`);
console.log(`apple heat: avg ${(heatSum / Math.max(1, heatN)).toFixed(1)} at release · apple strikes ${Object.entries(tierN).map(([k, v]) => `${k} ${v}`).join(', ')} · overheats ${overheats} (${(overheats / Math.max(1, N)).toFixed(2)}/fight) · vents ${vents}`);
// CHIPS × MULT: the median score per strike by floor, the best score; the charms (how often they sat in a fight, and how often that fight was won)
{ const bands = [[0, 2], [3, 4], [5, 6], [7, 8], [9, 10], [11, 12]]; console.log('score per strike by floor: ' + bands.map(([a, z]) => { const v = []; for (let f = a; f <= z; f++) v.push(...(scoreByFloor[f] || [])); return v.length ? `f${a}-${z} med ${q(v, 0.5)} p90 ${q(v, 0.9)}` : null; }).filter(Boolean).join(' · ') + ` · best score ${bestScore}`); }
console.log(`deck effects ${deckFx} (${(deckFx / Math.max(1, N)).toFixed(2)}/fight) · status discards ${statusDiscards} · actives used ${activesUsed} · boss rules ${Object.entries(ruleSeen).map(([k, v]) => `${k} ${v}`).join(', ')}`);
if (process.argv.includes('--charms') || !quiet) { const rows = Object.entries(charmUse).sort((a, b) => b[1].won / b[1].n - a[1].won / a[1].n); console.log('charms (fights held · win%): ' + rows.map(([k, u]) => `${k} ${u.n}·${pct(u.won, u.n)}`).join('  ')); }
console.log('errors', errors);
