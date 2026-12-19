// Card faces (user 2026-12-07: cards are FLAT 2D hand-made PIXEL ART, never 3D models). The sprite itself (paper sheet,
// leather-bound folio page, grimoire leaf, gilded spell vellum) is painted pixel by pixel on the 120 x 168 art grid by
// ./cardpixels.js and blown up FACE_U times with nearest filtering (whole crisp blocks). The lettering is then set over
// it in high-resolution Alagard: the cost stamp's number, the name (a rubricated capital on paper, gilt on leather and
// vellum), the type line, the StS rules with inline pixel icons (keywords in carmine, numbers in indigo, live numbers
// green / red), the footer. The picture window is left clear on live cards (the shader in ui3d/cards3d.js draws the
// living scene there as pixel art); flat faces (journal, menus) get its still, pixelated, dithered and inked.
import { BASICS, POWERS, KIND_LABEL, cardRarity, FORM_NAME } from '../game/data/cards.js';
import { pictureStill } from './cardscene.js';
import { describeAttack } from '../game/combos.js';
import { roman, hashString } from '../core/util.js';
import { setIconRenderer } from './icon3d.js';
import { paintCard, pixelPicture, PIC_WIN, STAMP, bayer, foulPicture } from './cardpixels.js';

export { PIC_WIN };
export function setForgeRenderer(r) { setIconRenderer(r); } // the shared renderer for the 3D icon snapshots (gfx/icon3d.js)
export const RES = (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches) ? 1.25 : 1.5; // (the spell card's lettering scale)
export const FACE_U = (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches) ? 4 : 5; // canvas px per art cell (120 x 168 cells)
const KIND_INK = { matter: '#7a2a1e', law: '#2a3a66', energy: '#8a3a12', tool: '#24584a', power: '#4a2a5e', move: '#d8b25a', status: '#3e3a44', curse: '#5a1a36' };
const RIB = { matter: '#8a2a1e', law: '#2c4078', energy: '#94461a', tool: '#2a5e4a', power: '#55306a', move: '#7a1e2a', status: '#4a4650', curse: '#5a1a2e' }; // the type banner's silk
const GOLDS = ['#5a3a10', '#8a6220', '#c8963a', '#e8c062', '#fff0b0'];
const AF = (px) => `${Math.round(px)}px Alagard`;
function txt(g, s, x, y, px, col, o = {}) { g.font = AF(px); g.textAlign = o.align || 'center'; g.textBaseline = 'alphabetic'; if (o.track) g.letterSpacing = o.track + 'px';
  if (o.lift) { g.fillStyle = o.lift; g.fillText(s, x, y + Math.max(1, px * 0.07)); }
  if (o.bold) { g.lineJoin = 'round'; g.lineWidth = px * o.bold; g.strokeStyle = col; g.strokeText(s, x, y); }
  if (o.shadow) { g.fillStyle = o.shadow; g.fillText(s, x + Math.max(1, px * 0.05), y + Math.max(1, px * 0.06)); } if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.sw || px * 0.14; g.strokeStyle = o.stroke; g.strokeText(s, x, y); }
  if (o.gold) { const gr = g.createLinearGradient(0, y - px * 0.72, 0, y); for (const [a, b, k] of [[0, 0.34, 4], [0.34, 0.62, 3], [0.62, 1, 2]]) { gr.addColorStop(a, GOLDS[k]); gr.addColorStop(b, GOLDS[k]); } g.fillStyle = gr; } else g.fillStyle = col; g.fillText(s, x, y); if (o.track) g.letterSpacing = '0px'; }
function wOf(g, s, px) { g.font = AF(px); return g.measureText(s).width; }
const fitPx = (g, s, px, max, min = 0.5) => { const w = wOf(g, s, px); return w > max ? Math.max(px * min, Math.floor((px * max) / w)) : px; };

/** a RUBRICATED title: the first letter a size up in vermilion with a dark inked edge, the rest in firm ink, a pale
 *  letterpress catch-light under it (no boxed initial: it read as a glitch) */
function rubricTitle(g, s, cx, y, px, col, U, cap = '#9e2414') {
  const pc = px * 1.22; const w0 = wOf(g, s[0], pc), w1 = wOf(g, s.slice(1), px); const x0 = cx - (w0 + w1 + px * 0.04) / 2;
  txt(g, s[0], x0, y + px * 0.04, pc, cap, { align: 'left', stroke: '#1a0c06', sw: U * 0.7, lift: 'rgba(255,238,200,0.45)' });
  txt(g, s.slice(1), x0 + w0 + px * 0.04, y, px, col, { align: 'left', bold: 0.05, lift: 'rgba(255,238,200,0.4)' });
}
/** the TYPE BANNER: a woven silk ribbon in the kind's colour, drawn cell by cell on the art grid (inked edge, a lit top
 *  thread, a shadowed foot, a weave), its forked tails folded behind; the type is lettered on it in pale ink */
function ribbon(g, cx, cy, hw, base, U) {
  const c = parseInt(base.slice(1), 16); const rgb = [(c >> 16) & 255, (c >> 8) & 255, c & 255]; const sh = (k) => `rgb(${rgb.map((v) => Math.round(Math.max(0, Math.min(255, k <= 1 ? v * k : v + (255 - v) * (k - 1))))).join(',')})`;
  const C = { ink: '#140c07', d: sh(0.55), m: sh(1.0), m2: sh(0.88), l: sh(1.28), h: sh(1.5), t: sh(0.42), t2: sh(0.66) };
  const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw), y0 = Math.round(cy) - 5, y1 = y0 + 9; const cell = (x, y, f) => { g.fillStyle = f; g.fillRect(x * U, y * U, U, U); };
  for (const sd of [-1, 1]) { const a = sd < 0 ? x0 - 6 : x1 + 1, b = sd < 0 ? x0 - 1 : x1 + 6; // the tails, folded behind and dropped two cells
    for (let x = a; x <= b; x++) { const out = sd < 0 ? x - a : b - x; for (let y = y0 + 2; y <= y1 + 2; y++) { const mid = Math.abs(y - (y0 + y1 + 4) / 2); if (out < 2 && mid < 2 - out) continue; // the swallow-tail notch
      const edge = y === y0 + 2 || y === y1 + 2 || (out < 2 && mid >= 2 - out - 1 && mid < 2.6 - out) || x === a && sd < 0 || x === b && sd > 0; const fold = sd < 0 ? x === b : x === a;
      cell(x, y, edge ? C.ink : fold ? C.ink : (sd < 0 ? x === b - 1 : x === a + 1) ? C.t : y === y0 + 3 ? C.t2 : C.t); } } }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const edge = y === y0 || y === y1 || x === x0 || x === x1; cell(x, y, edge ? C.ink : y === y0 + 1 ? ((x + y) % 5 === 0 ? C.h : C.l) : y === y1 - 1 ? C.d : (x + y) % 2 === 0 && y === y1 - 2 ? C.d : (x % 3 === 0 ? C.m2 : C.m)); }
}
/** snap a small pixel ornament to the art grid: a plus-shaped lozenge at art cell (ax, ay) */
function gridDot(g, ax, ay, col, U, hi = null) { ax = Math.round(ax); ay = Math.round(ay); g.fillStyle = col; for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) g.fillRect((ax + dx) * U, (ay + dy) * U, U, U); if (hi) { g.fillStyle = hi; g.fillRect(ax * U, (ay - 1) * U, U, U); } }
/** the cost stamp's lettering: the apple Heat a card adds (its "cost"), or the kind's mark when it adds none */
function stampText(g, form, def, kind, U) {
  const [ax, ay, r] = STAMP[form]; const cx = (ax + 0.5) * U, cy = (ay + 0.5) * U, s = r * U; const fr = def?.fric; const dark = form !== 'paper';
  if (fr) { const v = String(Math.abs(fr)); const px = s * (v.length > 1 ? 0.95 : 1.15); const col = fr < 0 ? (dark ? '#a8d0ff' : '#1e3a6a') : dark ? '#f6e6b8' : '#5e140e'; const wd = wOf(g, v, px); const ax0 = Math.round((cx - (wd + U * 3.6) / 2) / U); // the sign is a pixel cross / bar on the grid (Alagard's + reads as a 4)
    const sh = fr > 0 ? [[0, 0], [1, 0], [2, 0], [1, -1], [1, 1]] : [[0, 0], [1, 0], [2, 0]]; const on = (x, y) => sh.some(([a, b]) => a === x && b === y);
    if (dark) { g.fillStyle = '#140c07'; for (const [x, y] of sh) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!on(x + dx, y + dy)) g.fillRect((ax0 + x + dx) * U, (ay + y + dy) * U, U, U); }
    g.fillStyle = col; for (const [x, y] of sh) g.fillRect((ax0 + x) * U, (ay + y) * U, U, U);
    txt(g, v, (ax0 + 3.6) * U + wd / 2, cy + px * 0.36, px, col, dark ? { stroke: 'rgba(14,8,4,0.85)', sw: U * 0.6 } : {}); }
  else { const ic = { matter: 'kg', law: 'v', energy: 'zap', tool: 'draw', power: 'launch', move: 'hit' }[kind] || 'kg'; const k = Math.max(2, Math.round(U * 0.75)); drawIcon(g, ic, Math.round(cx - k * 4.5), Math.round(cy - k * 4.5), k); } }
const faceCache = new Map();
const faceKey = (card, move) => (card.type === 'move' ? `move:${move?.key}:${card.up || 0}:${card.name || ''}` : `${card.type || 'basic'}:${card.petrified ? 'stone' : card.id}:${card.up || 0}`);
/** the face canvas of a card (userData: { form, U, mask (RGBA 120 x 168: gilt / script / runes / stars for the shader) }) */
export function renderCardFace(card, move, live = null, { live3d = false } = {}) {
  const key = faceKey(card, move) + (live ? '|' + JSON.stringify(live) : '') + (live3d ? '|3d' : ''); if (faceCache.has(key)) return faceCache.get(key);
  const isPower = card.type === 'power', isMove = card.type === 'move'; const id = card.petrified ? 'stone' : card.id; const def = isPower ? POWERS[id] : isMove ? null : BASICS[id];
  const kind = isPower ? 'power' : isMove ? 'move' : def?.kind || 'matter'; const form = cardRarity(isMove ? { type: 'move' } : card.petrified ? { id: 'stone' } : card); const up = card.up > 0; const seed = hashString(key.split('|')[0]);
  const U = FACE_U; const { canvas: c, mask } = paintCard(form, kind, seed, { U }); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const charred = !isMove && !isPower && def?.kind === 'curse'; // a curse's leaf is scorched dark: it is lettered in pale bone ink
  const ink = charred ? { base: '#ecdcc0', key: '#ff8e70', num: '#a8c6ff', up: '#9af294', down: '#ff8676', faint: '#c8b49c' } : form === 'spell' ? { base: '#ece2c6', key: '#ffb894', num: '#b4d0ff', up: '#9af294', down: '#ff8676', faint: '#b8a8d8' } : { base: '#1a0f08', key: '#821a10', num: '#172a66', up: '#14560e', down: '#8e0e14', faint: '#4a3018', lift: 'rgba(255,240,206,0.42)' };
  const WN = PIC_WIN; const wx = WN.x * U, wy = WN.y * U, ww = WN.w * U, wh = WN.h * U;
  // ---------------- the picture window (clear for the living scene, or its still as pixel art)
  let keep = true; const foul = !isMove && !isPower && (def?.kind === 'status' || def?.kind === 'curse') ? foulPicture(id) : null; // a foul card: its own painted picture (opaque: no living scene)
  if (foul) g.drawImage(foul, wx, wy, ww, wh); else if (live3d) g.clearRect(wx, wy, ww, wh);
  else { const still = pictureStill(card, move, WN.w * 3, WN.h * 3); keep = !!still?.userData?.final;
    if (still) { g.imageSmoothingEnabled = U % 2 === 1; g.drawImage(pixelPicture(still, WN.w * 2, WN.h * 2), wx, wy, ww, wh); g.imageSmoothingEnabled = false; } /* (an odd scale would give uneven 2 / 3 blocks: soften it instead) */ else for (let y = 0; y < WN.h; y++) for (let x = 0; x < WN.w; x++) { g.fillStyle = bayer(x, y) + y / WN.h * 0.6 > 0.25 ? '#4a4a52' : '#5e5e66'; g.fillRect(wx + x * U, wy + y * U, U, U); } }
  // ---------------- the name
  const title = (isMove ? card.name || move.name : isPower ? def.short || def.name : def.name) + (up ? '+' : '');
  if (form === 'paper') { const px = fitPx(g, title, U * 10.6, U * 76); rubricTitle(g, title, 66 * U, 16 * U, px, charred ? '#f0dcbc' : '#1e1209', U); }
  else if (form === 'book') { const px = fitPx(g, title, U * 9.4, U * 66); rubricTitle(g, title, 66 * U, 14.9 * U, px, '#1e1209', U); }
  else { const gr = form === 'grimoire'; const px = fitPx(g, title, U * 9.2, U * (gr ? 76 : 80)); txt(g, title, (gr ? 69 : 66) * U, (gr ? 17.2 : 15.8) * U, px, GOLDS[3], { gold: true, shadow: 'rgba(0,0,0,0.8)', stroke: 'rgba(20,10,4,0.9)', sw: U * 0.75 }); }
  if (up) gridDot(g, form === 'paper' ? 110 : form === 'book' ? 100 : 108, form === 'grimoire' ? 14 : 11, '#c8963a', U, '#fff0b0'); // an upgraded card wears a gilt pip
  stampText(g, form, def, kind, U);
  // ---------------- the type line, flanked by inked lozenges on the grid
  const typeLabel = card.petrified ? 'PETRIFIED' : isPower ? 'POWER · LAW OF NATURE' : isMove ? `SPELL · ${move.n} CARDS` : def.kind === 'status' ? 'STATUS · DISCARD IT' : def.kind === 'curse' ? 'CURSE · FOR THE RUN' : def.kind === 'matter' ? 'MATTER · PLACE IT' : def.launch ? `${KIND_LABEL[def.kind].toUpperCase()} · LAUNCHER` : `${KIND_LABEL[def.kind].toUpperCase()} · MERGE IT`;
  { const cy = form === 'paper' ? 92 : form === 'spell' ? 92.5 : 93.5; g.font = AF(U * 6.4); g.letterSpacing = U * 0.2 + 'px'; const px = fitPx(g, typeLabel, U * 6.4, U * 74); const tw = wOf(g, typeLabel, px) / 2 / U; g.letterSpacing = '0px';
    ribbon(g, 60, cy, Math.min(44, tw + 4), RIB[kind] || RIB.matter, U); txt(g, typeLabel, 60 * U, (cy + 2.2) * U, px, '#f6e9c8', { track: U * 0.2, stroke: 'rgba(16,8,4,0.9)', sw: U * 0.6 }); }
  let lines;
  if (isPower) lines = (up ? def.upText : def.text) || [];
  else if (isMove) { const a = move.attack; lines = []; if (a.perHit > 0) lines.push(`${a.chips} CHIPS x ${a.mult} MULT${a.hits > 1 ? ' x' + a.hits : ''}`); const extra = describeAttack(a).slice(a.perHit > 0 ? 1 : 0, 2).map((x) => x.replace(/\(.*\)/, '').trim()); lines.push(...extra);
    const sf = move.self; const ss = []; if (sf.block) ss.push(`{blk}${sf.block}`); if (sf.heal) ss.push(`{heal}${sf.heal}`); if (sf.draw) ss.push(`{draw}${sf.draw}`); if (ss.length && lines.length < 3) lines.push('SELF: ' + ss.join(' ')); }
  else lines = cardRules(def, up);
  lines = lines.filter(Boolean).slice(0, 3); const BOX = (form === 'paper' ? 100 : 94) * U; let px = U * 9.4; const lw = (l, p) => ruleW(g, l, p); while (px > U * 7.2 && lines.some((l) => lw(l, px) > BOX)) px -= U * 0.3;
  if (lines.some((l) => lw(l, px) > BOX)) lines = lines.flatMap((l) => (lw(l, px) <= BOX ? [l] : splitLine(g, l, px, BOX))).slice(0, 4); if (lines.length > 3) px = Math.min(px, U * 8.2);
  const n = lines.length; const lh = px * (n > 3 ? 1.22 : 1.42); const yc = (form === 'paper' ? 121 : 122) * U; const y0 = yc - ((n - 1) * lh) / 2 + px * 0.34;
  lines.forEach((l, i) => ruleLine(g, l, 60 * U, y0 + i * lh, px, live, ink));
  // ---------------- the footer
  const num = isMove ? '' : def.mutantOf ? roman(BASICS[def.mutantOf].num) + '*' : roman(def.num || 0); const foot = (FORM_NAME[form] || '').toUpperCase() + (num ? ' · ' + num : '');
  if (form === 'paper') txt(g, foot, 60 * U, 160.8 * U, U * 5, charred ? '#c8a888' : '#4a2c14', { track: U * 0.35 });
  else if (form === 'book') txt(g, foot, 60 * U, 159.8 * U, U * 5, '#3e2410', { track: U * 0.35 });
  else if (form === 'grimoire') { txt(g, num || '', 26 * U, 158.6 * U, U * 4.6, GOLDS[3], { gold: true, stroke: 'rgba(14,6,2,0.9)', sw: U * 0.5 }); txt(g, 'GRIMOIRE', 94 * U, 158.4 * U, U * 3.8, GOLDS[3], { gold: true, stroke: 'rgba(14,6,2,0.9)', sw: U * 0.5, track: U * 0.3 }); }
  c.userData = { form, U, mask };
  if (keep) faceCache.set(key, c); if (faceCache.size > 160) faceCache.delete(faceCache.keys().next().value); return c;
}
function splitLine(g, l, px, max) { const words = String(l).split(' '); const out = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ruleW(g, t, px) > max && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; }
const isIcon = (t) => /^\{[a-z]+\}$/.test(t) && ICONS[t.slice(1, -1)];
function ruleW(g, l, px) { const k = Math.max(1, Math.round(px / 9.6)); return tokens(l).reduce((w, t) => w + (isIcon(t) ? 10 * k : wOf(g, t.replace(/[\u0001]|\u0002[gr]/g, ''), px)), 0); }
// one rules line: Alagard words, pixel icons inline, keywords in carmine, numbers in indigo, live numbers green / red
function ruleLine(g, l, cx, y, px, live, ink) {
  let parts = tokens(l);
  if (live) parts = parts.map((t, i) => { if (!/^[+\-x×]?\d+$/.test(t.trim())) { if (/^\{[a-z]+\}$/.test(t)) return t; return t.replace(/(BLOCK|EAT:?)(\s+)([+\-]?\d+)/g, (m, kw, sp, n) => { const L = live.blk && kw === 'BLOCK' ? live.blk : live.heal && kw.startsWith('EAT') ? live.heal : null; return L && Math.abs(+n) === L[0] && L[1] !== L[0] ? `${kw}${sp}\u0001${L[1]}\u0002${L[1] > L[0] ? 'g' : 'r'}` : m; }); }
    const nx = /^\{([a-z]+)\}$/.exec(parts[i + 1] || ''); let st = nx && STATK[nx[1]]; if (!st) for (let j = i - 1; j >= 0 && !st; j--) { const ic = /^\{([a-z]+)\}$/.exec(parts[j]); if (ic) st = STATK[ic[1]]; } const L = st && live[st]; const n = +t.trim().replace(/^[x×]/, '');
    return L && Math.abs(n) === Math.abs(L[0]) && L[1] !== L[0] ? `${t.match(/^\s*/)[0]}\u0001${(t.trim().startsWith('+') ? '+' : '') + L[1]}\u0002${Math.abs(L[1]) > Math.abs(L[0]) ? 'g' : 'r'}` : t; });
  const k = Math.max(1, Math.round(px / 9.6)); let x = Math.round(cx - ruleW(g, parts.join(''), px) / 2);
  for (const t of parts) { if (isIcon(t)) { x += drawIcon(g, t.slice(1, -1), x, Math.round(y - px * 0.36 - 4.5 * k), k); continue; }
    for (const w0 of t.split(/(\s+)/)) { if (!w0) continue; const lv = /\u0001(.*)\u0002([gr])/.exec(w0); const w = lv ? w0.replace(/\u0001(.*)\u0002[gr]/, '$1') : w0; const ww = wOf(g, w, px);
      if (w.trim()) { const col = lv ? (lv[2] === 'g' ? ink.up : ink.down) : KEY.test(w) ? ink.key : /^[+\-x×]?\d/.test(w) ? ink.num : ink.base; if (lv) { g.fillStyle = lv[2] === 'g' ? 'rgba(150,230,120,0.35)' : 'rgba(255,150,130,0.35)'; g.fillRect(x - px * 0.08, y - px * 0.74, ww + px * 0.16, px * 0.86); } txt(g, w, x, y, px, col, { align: 'left', bold: KEY.test(w) || /^[+\-x×]?\d/.test(w) ? 0.07 : 0.045, lift: ink.lift }); } x += ww; } }
}

// the BACK of a form: a paper sheet's reverse (the frame and rules ghosting through, a red printer's mark), a folio's
// back board (blind tooling, brass corners, a gilt star), a grimoire's (gilt rules, corner gems, a jewelled sigil), a
// spell's (gilt on indigo, an octagram, a star)
const backCache = new Map();
export function renderFormBack(form = 'paper', kind = 'matter') {
  const key = form + kind; if (backCache.has(key)) return backCache.get(key); const U = FACE_U; const { canvas: c } = paintCard(form, kind, hashString(key), { U, back: true });
  if (form === 'paper') txt(c.getContext('2d'), 'N', 60.5 * U, 143.6 * U, U * 9, 'rgba(142,37,25,0.8)');
  backCache.set(key, c); return c;
}
let backCanvas = null;
/** the generic back used by the draw / used piles (a folio's tooled leather board) */
export function renderCardBack() { if (!backCanvas) backCanvas = renderFormBack('book', 'power'); return backCanvas; }

// ---------- short rules text: generated from a card's numbers (or its own `rules`), with inline pixel icons
const ICONS = {
  kg: ['...kkk...', '..k...k..', '..kkkkk..', '.kwwwwwk.', '.kwwhwwk.', 'kwwwwwwwk', 'kwwwwwwwk', 'kdddddddk', 'kkkkkkkkk'],
  v: ['.........', 'kk..kkk..', '.....kbk.', 'kkkkkbbbk', 'kbbbbbbbk', 'kkkkkbbbk', '.....kbk.', 'kk..kkk..', '.........'],
  hit: ['....k....', '.k.kyk.k.', '..kyyyk..', '.kyywyyk.', 'kyywwwyyk', '.kyywyyk.', '..kyyyk..', '.k.kyk.k.', '....k....'],
  blk: ['kkkkkkkkk', 'kbbbbbbbk', 'kbhbbbbbk', 'kbbbbbbbk', 'kbbbbbbbk', '.kbbbbbk.', '.kbbbbbk.', '..kbbbk..', '...kkk...'],
  heal: ['.........', '.kk...kk.', 'krrk.krrk', 'krhrkrrrk', 'krrrrrrrk', '.krrrrrk.', '..krrrk..', '...krk...', '....k....'],
  draw: ['.kkkkkk..', '.kppppk..', '.kppppkk.', '.kpkkpk..', '.kpkgkk..', '.kkgggk..', '..kkgkk..', '...kkk...', '.........'],
  disc: ['.kkkkkk..', '.kppppk..', '.krpprk..', '.kprrpk..', '.kprrpk..', '.krpprk..', '.kppppk..', '.kkkkkk..', '.........'],
  zap: ['....kkk..', '...kyyk..', '..kyyk...', '.kyyykk..', '.kkkyyk..', '...kyk...', '..kyk....', '..kk.....', '.........'],
  burn: ['....k....', '...kok...', '..kook.k.', '..koookok', '.kooyook.', '.koyyyok.', '.koyyyok.', '..kooook.', '...kkkk..'],
  launch: ['....kkkkk', '.....kwwk', '....kwwwk', '...kwwkwk', '..kwwk.kk', '.kwwk....', 'kwwk.....', 'kkk......', '.........'],
  heat: ['...kkk...', '...kwk...', '...kok...', '...krk...', '...krk...', '..kkrkk..', '.krrorrk.', '.krohork.', '..kkkkk..'], // apple Heat: a little thermometer (rules agent)
  thorn: ['....k....', '...kgk...', 'k..kgk..k', 'kk.kgk.kk', '.kkgggkk.', '..kgggk..', '.kkgggkk.', 'kk.kgk.kk', 'k...k...k'],
};
const IPAL = { k: '#241810', w: '#d2cabc', h: '#f4ecdc', d: '#8a8278', b: '#4e6e94', y: '#d4b456', r: '#a43a32', p: '#e8dcc0', g: '#567e3a', o: '#c27a3a' }; // faded inks
function drawIcon(g, name, x, y, k) { const I = ICONS[name]; if (!I) return 0; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const c = IPAL[I[j][i]]; if (c) { g.fillStyle = c; g.fillRect(x + i * k, y + j * k, k, k); } } return 10 * k; }
const tokens = (l) => String(l).split(/(\{[a-z]+\})/).filter(Boolean);
const KEY = /^(CHIPS|MULT|UNPLAYABLE|CURSE|LAUNCH(ES)?|SELF:|EAT:|MERGE:|ZAP|BURN|HIT|BLOCK|DRAW|DISCARD|DISCARDED:|THORNS|WEAK|VENOM|WET|KEPT|ALL|CARRY:|SHOVE:|FALLS:|PLACE:|DOUBLE|HEAT|VENT|QUENCH|GRAB:|x\d.*)$/;
const STATK = { blk: 'blk', heal: 'heal', kg: 'kg', v: 'v', BLOCK: 'blk', EAT: 'heal' };
export function cardRules(def, up) {
  if (def.rules) return (up && def.upRules) || def.rules;
  const S = (k) => (up && def.up?.[k] !== undefined ? def.up[k] : def[k]); const L = [];
  if (def.kind === 'matter') L.push(`{kg} ${S('m')} kg: +${S('m')} MULT`);
  const md = []; if (S('dm')) md.push(`${S('dm') > 0 ? '+' : ''}${S('dm')} MULT`); if (S('dv')) md.push(`${S('dv') > 0 ? '+' : ''}${S('dv') * 2} CHIPS`); if (S('hits')) md.push(`+${S('hits')}{hit}`);
  const fr = S('fric'); if (fr && md.length) md.push(`${fr > 0 ? '+' : ''}${fr}{heat}`); if (md.length) L.push(md.join('  ')); // apple Heat (friction)
  if (fr > 0 && !md.length) L.push(def.kind === 'matter' ? `GRAB: +${fr} {heat} HEAT` : `+${fr} {heat} HEAT`);
  if (def.launch) L.push('{launch} LAUNCHES');
  if (S('charge')) L.push(`{zap} ZAP ${S('charge')}`); if (S('burn')) L.push(`{burn} BURN ${S('burn')}`); if (S('focus')) L.push(`x${S('focus')} MULT`); if (def.prism || def.spread) L.push('Hits ALL foes'); if (S('bounce')) L.push(`Bounces +${S('bounce')}`);
  if (S('persist')) L.push(`Again +${S('persist')} turn${S('persist') > 1 ? 's' : ''}`); if (S('weakOnHit') || S('chill')) L.push(`Foe WEAK ${S('weakOnHit') || S('chill')}`); if (S('venom')) L.push(`VENOM ${S('venom')}`); if (S('wet')) L.push(`WET ${S('wet')}`); if (S('disarm')) L.push(`Foe -${S('disarm')} STR`);
  if (def.echo) L.push('Repeats its left card'); if (def.twin) L.push('CLONES the object'); if (def.amplify) L.push('DOUBLE the next card'); if (def.resonance) L.push('+3 MULT per repeat'); if (def.catalyst) L.push('Heat x2 (Water held)'); if (def.keystone) L.push(`+${def.keystone} MULT per Stone`); if (def.domino) L.push('+2 MULT per kind change'); if (def.lever) L.push('+4 MULT with Force'); if (S('pressure')) L.push(`+${S('pressure')} MULT per card`); if (S('swing')) L.push(`+${S('swing') * 2} CHIPS per card`); if (def.pierce) L.push('Ignores Block'); if (def.hard) L.push('Cracks Block');
  const self = []; if (S('heal')) self.push(`{heal}${S('heal')}`); if (S('block')) self.push(`{blk}${S('block')}`); if (S('draw')) self.push(`{draw}${S('draw')}`); if (S('thorns')) self.push(`{thorn}${S('thorns')}`); if (S('charged')) self.push(`{zap}+${S('charged')}`); if (S('kindle')) self.push(`{burn}+${S('kindle')}`); if (S('momentum')) self.push(`+${S('momentum')}{v} next`); if (def.retain) self.push('KEEP hand'); if (def.cleanse) self.push('cleanse');
  if (S('selfHeat')) self.splice(1, 0, `${S('selfHeat') > 0 ? '+' : ''}${S('selfHeat')}{heat}`); // rub / cool the apple on Newton
  const head = L.slice(0, self.length ? 2 : 3); if (self.length) head.push(`${def.kind === 'matter' && S('heal') ? 'EAT:' : 'SELF:'} ${self.slice(0, 2).join(' ')}`); return head;
}
