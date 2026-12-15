// A single loop of the universe: deck, health, gold, curios, map. Dies with you (the Journal does not).
import { RNG, uid, hashString } from '../core/util.js';
import { STARTER_DECK, POWERS, BASICS, CARD_POOL, MUTATIONS } from './data/cards.js';
import { ITEMS, ITEM_POOLS } from './data/items.js';
import { ENCOUNTERS, ENEMIES } from './data/enemies.js';
import { LOOT, EXTRA_LOOT } from './data/items.js';
import { computeMove, baseOf } from './combos.js';
import { save, recordStudyUse } from '../core/save.js';
import { CHARMS, CHARM_SLOTS, CHARMS_BY_RARITY, sellValue } from './data/charms.js';
import { HANDS } from './scoring.js';
import { cardWeight } from './studies.js';

// content unlocked by the wizard frog (save.meta, from the star gallery). Anything not flagged `unlock` is base content.
const CARD_GROUP = { lens: 'optics', prism: 'optics', orbit: 'orbits', antigravity: 'orbits' }; // save.js STAR_UNLOCKS card sets
export function unlocked(id) {
  try {
    if (ITEMS[id]) return save.unlocked('artifact:' + id);
    if (BASICS[id] || POWERS[id]) return save.unlocked('card:' + id) && (!CARD_GROUP[id] || save.unlocked('card:' + CARD_GROUP[id]));
    return save.unlocked('event:' + id);
  } catch (e) { return true; }
}
export function mkCard(id, up = 0) { return { uid: uid('c'), id, type: POWERS[id] ? 'power' : 'basic', up }; }
export function mkMove(ids, name) { const comps = ids.map((id) => ({ id, up: 0 })); return { uid: uid('c'), type: 'move', comps, up: 0, name: name || computeMove(comps).name }; }

// THE GRANDMASTER'S GAME (story agent): a run crosses his board in acts, each ending at one of his pieces
// (data/chess.js): I THE OPENING (the Black Phalanx), II THE MIDDLEGAME (his Knight or his Bishop), III THE ENDGAME
// (the Rook), and the finale THE BOARD ABOVE OLYMPUS: a short fixed road to the Queen, then to the King himself.
// floor0: added to a node's row for the foes' floor scaling (the acts climb); rows: node rows + the boss.
export const AREAS = {
  wilderness: { name: 'Mythical Wilderness', act: 1, chapter: 'The Opening', rows: 11, floor0: 0, enc: ENCOUNTERS.wilderness, next: 'himmapan', piece: 'pawn' },
  himmapan: { name: 'The Himmapan Forest', act: 2, chapter: 'The Temple Gate', rows: 10, floor0: 5, enc: ENCOUNTERS.himmapan, next: 'highlands', piece: 'trook' }, // Act II: the Thai temple bestiary (data/enemies.js)
  highlands: { name: 'Highlands of Delphi', act: 3, chapter: 'The Middlegame', rows: 10, floor0: 7, enc: ENCOUNTERS.highlands, next: 'olympus', piece: 'minor' },
  olympus: { name: 'Slopes of Olympus', act: 4, chapter: 'The Endgame', rows: 10, floor0: 10, enc: ENCOUNTERS.olympus, next: 'board', piece: 'rook' },
  board: { name: 'The Board Above Olympus', act: 5, chapter: 'Checkmate', rows: 4, floor0: 12, enc: ENCOUNTERS.board, next: null, piece: 'king', fixed: true },
};
export const actOf = (run) => AREAS[run?.area || 'wilderness'] || AREAS.wilderness;
/** a node's floor for the difficulty scaling (the act's offset + its row) */
export const floorOf = (run, node) => (actOf(run).floor0 || 0) + (node?.row ?? 0);
/** after an act's boss: the next act's board (heals 75% of what is missing), or null when the game is won */
export function nextAct(run) {
  const A = actOf(run); if (!A.next) return null;
  run.area = A.next; run.act = AREAS[A.next].act; run.pos = null; run.path = []; run.floor = -1;
  const P = run.player; P.hp = Math.min(P.maxHp, P.hp + Math.ceil((P.maxHp - P.hp) * 0.75));
  run.map = genMap(new RNG((hashString(String(run.seed) + ':' + A.next) ^ 0x2545f491) >>> 0), A.next);
  for (const n of Object.values(run.map.nodes)) nodeEncounter(run, n);
  return run;
}

// ---- MENU AGENT EDIT (constellation start select, scenes/tower.js + scenes/astral.js): a run can begin under one
// of these constellations, newRun(seed, { start: 'prism' }). Each is a small starting artifact / deck twist; the
// numbers are a first pass for the RULES agent to rebalance (keep the ids; the menu reads name / blurb from here).
export const STARTS = {
  // (RULES agent rebalance, tools/sim.mjs --start=<id>: every start lands near the base 62/18/9; extra cards dilute
  // the tiny starter deck, so starts give curios rather than cards)
  apple: { name: 'The Apple', blurb: "The classic start, with Prometheus' Ember: your apple starts every battle warm.", items: ['ember'] },
  pendulum: { name: 'The Pendulum', blurb: "Foucault's Pendulum: every 3rd turn your best Move swings again.", items: ['pendulum'] },
  prism: { name: 'The Prism', blurb: "Newton's Prism (a charm) and a Spark.", charms: ['prism'], add: ['spark'] },
  comet: { name: 'The Comet', blurb: 'Winged Talaria. 16 less max health.', items: ['talaria'], maxHp: -16 },
  owl: { name: 'The Owl', blurb: 'Owl of Athena: a sharper first turn, and Lens and Notebook draw more.', items: ['owl'] },
};
export function applyStart(run, id) {
  const S = STARTS[id]; if (!S) return run; run.start = id;
  if (S.swap) run.deck = run.deck.map((c) => (S.swap[c.id] ? mkCard(S.swap[c.id]) : c));
  for (const c of S.add || []) run.deck.push(mkCard(c));
  for (const it of S.items || []) if (ITEMS[it] && !run.items.includes(it)) run.items.push(it);
  for (const ch of S.charms || []) addCharm(run, ch);
  if (S.maxHp) { run.player.maxHp += S.maxHp; run.player.hp = run.player.maxHp; }
  if (S.gold) run.gold += S.gold;
  return run;
}
// ---- END MENU AGENT EDIT (newRun below takes the optional { start } and calls applyStart)

export function newRun(seed = (Math.random() * 2 ** 31) | 0, { start = null } = {}) {
  const rng = new RNG(seed);
  const run = {
    seed, area: 'wilderness', act: 1, floor: -1, pos: null, player: { hp: 56, maxHp: 56 }, gold: 99,
    deck: STARTER_DECK.map((id) => mkCard(id)), items: ['spirit_cross'], charms: [], hands: {}, stats: { kills: 0, moves: 0, bestHit: 0, floors: 0, elites: 0, combos: 0 },
    flags: {}, foughtElites: [], seenEvents: [], loop: save.journal.loops + 1,
  };
  applyStart(run, start); // MENU AGENT EDIT: the constellation start
  run.rng = rng; run.map = genMap(rng.fork('map'), 'wilderness');
  for (const n of Object.values(run.map.nodes)) nodeEncounter(run, n); // every fight is rolled now, so the map's figurines show exactly who waits there
  attachRun(run);
  return run;
}

// hooks used by battles to write knowledge into the persistent Journal
export function attachRun(run) {
  run.journal = save.journal;
  run.onDiscover = (mv) => {
    try { recordStudyUse(mv); } catch (e) { console.warn('[studies]', e); } // research progress (forecast clones null onDiscover, so previews never count)
    const j = save.journal; const e = j.combos[mv.key];
    const math = (mv.attack.lines || []).map((l) => (l.mul != null ? `×${+(l.mul ?? 1).toFixed(3)} ${l.text}` : l.text)).slice(0, 6); // chips × mult steps (scoring.js)
    if (!e) { j.combos[mv.key] = { name: mv.name, count: 1, loop: run.loop, special: !!mv.special, law: !!mv.special?.law, note: mv.special?.note || '', best: mv.attack.total, math }; run.stats.combos++; }
    else { e.count++; e.best = Math.max(e.best || 0, mv.attack.total); e.math = math; if (mv.special?.law) e.law = true; }
    j.bestHit = Math.max(j.bestHit || 0, mv.attack.total);
    save.saveJournal();
  };
  // the Best Combinations leaderboard: the hardest hits (one per recipe) and the longest merge chain
  run.onRecord = (mv, dmg) => {
    const j = save.journal; const R = (j.records ||= { hits: [], chain: null }); const row = { name: mv.name, key: mv.key, dmg, n: mv.n, loop: run.loop, law: !!mv.special?.law };
    const old = R.hits.find((x) => x.key === mv.key); if (old) { if (dmg <= old.dmg) row.skip = true; else Object.assign(old, row); } else R.hits.push(row);
    R.hits.sort((a, b) => b.dmg - a.dmg); R.hits.length = Math.min(R.hits.length, 8);
    if (!R.chain || mv.n > R.chain.n || (mv.n === R.chain.n && dmg > R.chain.dmg)) R.chain = { name: mv.name, key: mv.key, n: mv.n, dmg, loop: run.loop };
    run.stats.bestCombo = Math.max(run.stats.bestCombo || 0, dmg); save.saveJournal();
  };
  run.onLearn = (enemyId, key) => { const j = save.journal; const e = (j.enemies[enemyId] ||= { seen: 0, killed: 0, learned: {} }); if (!e.learned[key]) { e.learned[key] = run.loop; save.saveJournal(); } };
  return run;
}

export function serializeRun(run) { const { rng, journal, onDiscover, onLearn, onRecord, ...rest } = run; return { ...rest, rngSeed: rng.seed, rngCalls: rng.calls }; }
export function restoreRun(data) { const run = { ...data }; run.rng = RNG.restore(data.rngSeed, data.rngCalls); run.charms ||= []; run.hands ||= {}; syncCharms(run); return attachRun(run); }

// ---------------------------------------------------------------- CHARMS and HANDS (run state; the UI calls these)
// run.charms: [{ uid, id, n }] in SLOT ORDER (they fire left to right: order matters). run.hands: { handId: level }.
/** charm slots: 5, or 6 with Daedalus' Charm Case */
export const charmSlots = (run) => CHARM_SLOTS + (run?.items?.includes('charm_case') ? 1 : 0);
export const hasCharmId = (run, id) => (run?.charms || []).some((c) => c.id === id);
/** add a charm in the rightmost slot; false when there is no room (or no such charm) */
export function addCharm(run, id) { if (!CHARMS[id]) return false; run.charms ||= []; if (run.charms.length >= charmSlots(run)) return false; run.charms.push({ uid: uid('ch'), id, n: 0 }); return true; }
/** sell the charm in slot i for half its price: the gold gained */
export function sellCharm(run, i) { const c = (run.charms || [])[i]; if (!c) return 0; const g = sellValue(c.id); run.charms.splice(i, 1); run.gold = (run.gold || 0) + g; return g; }
/** move a charm from one slot to another (the others shift) */
export function moveCharm(run, from, to) { const L = run.charms || []; if (from < 0 || from >= L.length) return false; const [c] = L.splice(from, 1); L.splice(Math.max(0, Math.min(L.length, to)), 0, c); return true; }
/** level up a hand (a star chart, a Law, a boss): the new level */
export function levelHand(run, id, n = 1) { if (!HANDS[id]) return 0; run.hands ||= {}; run.hands[id] = Math.max(1, (run.hands[id] || 1) + n); return run.hands[id]; }
/** the hand this run has struck with most (a boss's star chart levels it) */
export function favouriteHand(run) { const u = run.stats?.hands || {}; return Object.keys(u).sort((a, b) => u[b] - u[a])[0] || 'pair'; }
/** pocket a curio or a charm. Charms take a slot (no room: they are sold at once for half). -> 'charm' | 'item' | 'sold' | false */
export function acquire(run, id) {
  if (CHARMS[id]) { if (hasCharmId(run, id)) return false; if (addCharm(run, id)) return 'charm'; run.gold = (run.gold || 0) + sellValue(id); return 'sold'; }
  if (!ITEMS[id] || run.items.includes(id)) return false; run.items.push(id); return 'item';
}
/** old saves and old code paths put the math curios (now charms) in run.items: move them into the charm slots */
export function syncCharms(run) {
  run.charms ||= []; const keep = [];
  for (const id of run.items || []) { if (!CHARMS[id] || ITEMS[id]?.relic) { keep.push(id); continue; } if (!hasCharmId(run, id) && !addCharm(run, id)) run.gold = (run.gold || 0) + sellValue(id); }
  run.items = keep; return run;
}
/** a seeded offer of n different charms the run does not own (rarer with `rare` 0..3) */
export function charmChoices(run, n = 3, { rare = 0, rng = run.rng } = {}) {
  const W = { common: Math.max(10, 58 - rare * 14), uncommon: 32, rare: 9 + rare * 7, legendary: 1 + rare * 2 }; const out = []; let guard = 0;
  while (out.length < n && guard++ < 120) {
    let x = rng.next() * Object.values(W).reduce((a, b) => a + b, 0); let r = 'common'; for (const k of Object.keys(W)) { x -= W[k]; if (x <= 0) { r = k; break; } }
    const pool = CHARMS_BY_RARITY[r].filter((id) => !hasCharmId(run, id) && !out.includes(id) && unlocked(id) !== false); if (pool.length) out.push(rng.pick(pool));
  }
  return out;
}

// ---------------------------------------------------------------- map
const TYPES = ['battle', 'event', 'elite', 'lab', 'shop'];
export function genMap(rng, areaId) {
  const A = AREAS[areaId]; if (A.fixed) return finaleMap(areaId); const ROWS = A.rows - 1, COLS = 7; const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  const edges = new Set();
  const node = (r, c) => (grid[r][c] ||= { id: `n${r}_${c}`, row: r, col: c, next: new Set(), prev: new Set(), type: null });
  let firstCols = [];
  for (let p = 0; p < 6; p++) {
    let c = rng.int(0, COLS - 1); if (p < 2) { while (firstCols.includes(c)) c = rng.int(0, COLS - 1); firstCols.push(c); }
    for (let r = 0; r < ROWS - 1; r++) {
      const a = node(r, c); let nc;
      for (let tries = 0; tries < 8; tries++) {
        nc = Math.max(0, Math.min(COLS - 1, c + rng.int(-1, 1)));
        // avoid crossing edges
        const cross = nc !== c && edges.has(`${r}:${nc}->${c}`);
        if (!cross) break;
        nc = c;
      }
      const b = node(r + 1, nc); a.next.add(b.id); b.prev.add(a.id); edges.add(`${r}:${c}->${nc}`); c = nc;
    }
  }
  const nodes = {}; for (const row of grid) for (const n of row) if (n) nodes[n.id] = n;
  // assign types
  const w = { battle: 45, event: 22, elite: 12, lab: 12, shop: 9 };
  for (let r = 0; r < ROWS; r++) for (const n of grid[r]) {
    if (!n) continue;
    if (r === 0) { n.type = 'battle'; continue; }
    if (r === ROWS - 1) { n.type = 'lab'; continue; }
    if (r === 6) { n.type = rng.chance(0.5) ? 'event' : 'shop'; continue; }
    const prevTypes = [...n.prev].map((id) => nodes[id].type);
    let pool = TYPES.filter((t) => {
      if (t === 'elite' && r < 4) return false; if (t === 'lab' && (r < 4 || r === ROWS - 2)) return false; if (t === 'shop' && r < 3) return false;
      if (['elite', 'lab', 'shop'].includes(t) && prevTypes.includes(t)) return false;
      return true;
    });
    n.type = rng.weighted(pool, (t) => w[t]);
  }
  const boss = { id: 'guardian', row: ROWS, col: 3, next: new Set(), prev: new Set(), type: 'guardian' };
  for (const n of grid[ROWS - 1]) if (n) { n.next.add(boss.id); boss.prev.add(n.id); }
  nodes[boss.id] = boss;
  // positions on the diorama
  for (const id in nodes) { const n = nodes[id]; n.x = (n.col - 3) * 2.3 + (id === 'guardian' ? 0 : rng.range(-0.55, 0.55)); n.z = -n.row * 2.25 + (id === 'guardian' ? -1.2 : rng.range(-0.4, 0.4)); n.next = [...n.next]; n.prev = [...n.prev]; }
  return { area: areaId, rows: ROWS + 1, nodes, starts: grid[0].filter(Boolean).map((n) => n.id) };
}

// the finale: one road up the board, a field laboratory, the Queen's square, a last laboratory, the King
function finaleMap(areaId) {
  const nodes = {}; const types = ['lab', 'elite', 'lab'];
  types.forEach((t, r) => { nodes[`n${r}_3`] = { id: `n${r}_3`, row: r, col: 3, type: t, next: [r < 2 ? `n${r + 1}_3` : 'guardian'], prev: r ? [`n${r - 1}_3`] : [], x: 0, z: -r * 2.25 }; });
  nodes.n1_3.fixed = { enemies: ['black_queen'], kind: 'elite', boss: true };
  nodes.guardian = { id: 'guardian', row: 3, col: 3, type: 'guardian', next: [], prev: ['n2_3'], x: 0, z: -3 * 2.25 - 1.2 };
  return { area: areaId, rows: 4, nodes, starts: ['n0_3'] };
}

export function reachable(run) {
  if (!run.pos) return run.map.starts;
  const cur = run.map.nodes[run.pos];
  if (run.items.includes('thread') && cur.row + 1 < run.map.rows - 1) return Object.values(run.map.nodes).filter((n) => n.row === cur.row + 1).map((n) => n.id);
  return cur.next;
}

// a node's fight, rolled once from the run seed and the node id and stored on the node (node.enc). Old saves that
// predate pre-rolled maps get theirs lazily, the first time the map or the battle asks.
export const isFight = (node) => node && (node.type === 'battle' || node.type === 'elite' || node.type === 'guardian');
export function rollEncounter(run, node) {
  if (node.fixed) return { ...node.fixed, enemies: [...node.fixed.enemies] };
  const enc = AREAS[run.area || 'wilderness'].enc; const r = new RNG((hashString(String(run.seed) + ':' + (run.area || 'wilderness') + ':' + node.id) ^ 0x5bd1e995) >>> 0);
  if (node.type === 'guardian') { const pool = enc.guardian.filter((g) => g.every((id) => unlocked(id) !== false)); return { enemies: [...r.pick(pool.length ? pool : enc.guardian)], kind: 'guardian' }; }
  if (node.type === 'elite') { // elites in the same row differ, and the map avoids repeating one elite on consecutive rows
    const rowSeed = new RNG((hashString(String(run.seed) + ':elites') >>> 0)); const order = rowSeed.shuffle([...enc.elite]);
    return { enemies: [...order[(node.row + node.col) % order.length]], kind: 'elite' };
  }
  const pool = node.row < 3 ? enc.easy : enc.hard; return { enemies: [...r.pick(pool)], kind: 'normal' };
}
export function nodeEncounter(run, node) {
  if (!isFight(node)) return null; if (!node.enc) node.enc = rollEncounter(run, node);
  return node.enc;
}
export function encounterFor(run, node) { const e = nodeEncounter(run, node); return { ...e, enemies: [...e.enemies] }; }
// an event's optional boss (the Sphinx, Prometheus' eagle): its fight, or null
export function eventBoss(eventId) { const e = AREAS.wilderness.enc.event?.[eventId]; return e ? { enemies: [...e], kind: 'elite', boss: true, event: eventId } : null; }

// ---------------------------------------------------------------- rewards
// a discovery's offer: three different new cards (science cards mostly, now and then a rare one or a Law of nature)
// studied cards turn up more often: a weighted pick by cardWeight (1 for unstudied cards)
function wpick(r, arr) { const w = arr.map((id) => cardWeight(id)); let x = r.next() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < arr.length; i++) { x -= w[i]; if (x <= 0) return arr[i]; } return arr[arr.length - 1]; }
export function discoveryChoices(run, n = 3, rare = 0) {
  const r = run.rng; const out = []; let guard = 0;
  while (out.length < n && guard++ < 80) { const roll = r.next(); const id = roll < 0.08 + rare * 0.1 ? wpick(r, CARD_POOL.powers) : roll < 0.2 + rare * 0.3 ? wpick(r, CARD_POOL.rare) : wpick(r, CARD_POOL.discover); if (!out.includes(id) && unlocked(id)) out.push(id); }
  return out;
}
export function itemChoices(run, pool, n = 1) {
  const avail = ITEM_POOLS[pool].filter((i) => !run.items.includes(i) && !hasCharmId(run, i) && unlocked(i));
  return run.rng.shuffle([...avail]).slice(0, n);
}
// a won battle pays what the foes carried (gold and their curios) and offers a CARD PICK: take one of three new cards
// or skip (elites and bosses offer rarer ones). Discoveries (first-time merges) and events add cards too.
export function battleRewards(run, kind, enemies = []) {
  const r = run.rng; const gm = run.items.includes('sack') ? 1.25 : 1; const loot = [];
  let gold = 0;
  for (const id of enemies) {
    const def = ENEMIES[id] || {}; const L = def.loot || LOOT[id] || LOOT[id?.replace(/_.*$/, '')] || null;
    gold += Math.round((L?.gold ? r.int(L.gold[0], L.gold[1]) : def.guardian ? r.int(60, 80) : def.elite ? r.int(25, 35) : r.int(8, 14)) * gm);
    const chance = def.guardian || def.elite ? 1 : L?.chance ?? 0.4;
    const drop = [...(L?.items || []), ...(EXTRA_LOOT[id] || [])].filter((x) => ITEMS[x] && !run.items.includes(x) && !hasCharmId(run, x) && !loot.includes(x) && unlocked(x));
    if (drop.length && r.chance(chance)) loot.push(r.pick(drop)); else gold += Math.round(r.int(4, 9) * gm);
  }
  if (kind === 'guardian') for (const x of itemChoices(run, 'guardian', 2)) if (!loot.includes(x)) loot.push(x);
  const cards = discoveryChoices(run, 3, kind === 'normal' || kind === 'battle' ? 0 : 1);
  // CHARMS: elites offer two (take one or none), bosses two rarer ones; a boss also brightens your favourite hand's star
  const charms = kind === 'elite' || kind === 'guardian' ? charmChoices(run, 2, { rare: kind === 'guardian' ? 2 : 1 }) : [];
  const hand = kind === 'guardian' ? favouriteHand(run) : null;
  return { gold, cards, lootCards: [], items: loot, charms, hand, loot: true };
}

export function upgradeCard(c) { c.up = 1; }
// only cards an upgrade actually changes are offered (Laws and Moves always; a basic needs an upgraded form)
export function canUpgrade(c) { if (!c || c.up) return false; if (c.type === 'power') return true; if (c.type === 'move') return c.comps.some((k) => !k.up && BASICS[k.id]?.up); return !!BASICS[c.id]?.up; }
export function mutateCard(run, c) {
  if (c.type !== 'basic') return null; const opts = MUTATIONS[baseOf(c.id)] || []; if (!opts.length) return null;
  const to = run.rng.pick(opts); c.id = to; c.up = 0; return to;
}
export function mergeCards(run, cards) {
  const comps = []; for (const c of cards) { if (c.type === 'move') comps.push(...c.comps); else if (c.type === 'basic') comps.push({ id: c.id, up: c.up }); }
  const mv = { uid: uid('c'), type: 'move', comps, up: 0, name: computeMove(comps).name };
  run.deck = run.deck.filter((c) => !cards.includes(c)); run.deck.push(mv); return mv;
}
export { ITEMS, BASICS };
