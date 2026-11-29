// Card faces: hand-built pixel art at 120x168 (frame, backdrops, illustrations; see ./cards/*), upscaled 4x
// with nearest filtering. Text is set with the pixel fonts at whole multiples of their native size (crisp blocks).
import { BASICS, POWERS, KIND_LABEL, cardRarity, FORM_NAME } from '../game/data/cards.js';
import { pictureStill } from './cardscene.js';
import { baseOf, describeAttack } from '../game/combos.js';
import { roman, hashString } from '../core/util.js';
import { Spr, toCanvas } from './cards/kit.js';
import { K, TRIM, ENAMEL } from './cards/pal.js';
import { CW, CH, AX, AY, AW, AH, MED, drawFrame, medallion, emblem, windowCorners, backPanel } from './cards/frame.js';
import { backdrop, shadow, backlight } from './cards/backdrops.js';
import { SUBJECTS } from './cards/subjects.js';
import { MAGIC } from './cards/magic.js';
import { POWER_SUBJECTS } from './cards/powers.js';
import { moveArt, backArt } from './cards/overlays.js';
import { FONT, measure, wrapText, drawPixelText } from '../ui3d/craft.js';
import { hasIcon, iconSnapshot, setIconRenderer } from './icon3d.js';

export { CW, CH };
export const CS = 4;
export function setForgeRenderer(r) { setIconRenderer(r); } // the shared renderer for the 3D icon snapshots (gfx/icon3d.js)
// face resolution: the pixel art at CS x RES (whole blocks) and the lettering as vector Alagard at that resolution
export const RES = (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches) ? 1.25 : 1.5;

// ---------- illustrations ----------
const artCache = new Map();
// place a subject sprite on a backdrop: feet on the ground line (with a contact shadow) or centred when floating
export function compose(kind, sub, seed) {
  const bg = backdrop(kind, seed);
  const gx = Math.round(AW / 2);
  if (sub) {
    const bb = sub.bounds();
    const ax = sub.ax ?? Math.round((bb.x0 + bb.x1) / 2), ay = sub.ay ?? bb.y1;
    let ox = gx - ax + (sub.dx || 0), oy;
    if (bg.ground != null && !sub.float) { oy = bg.ground + 1 - ay + (sub.dy || 0); shadow(bg, gx + (sub.sx || 0), bg.ground, sub.sw || bb.w * 0.8); }
    else if (bg.ground != null && sub.float) { const lift = Math.max(0, Math.min(6, bg.ground - 2 - (bb.y1 - bb.y0))); oy = bg.ground - lift - bb.y1 + (sub.dy || 0); shadow(bg, gx + (sub.sx || 0), bg.ground, (sub.sw || bb.w) * 0.55); }
    else oy = Math.round(AH / 2 - (bb.y0 + bb.y1 + 1) / 2) + (sub.dy || 0);
    backlight(bg, sub, ox, oy);
    sub.draw(bg, ox, oy);
  }
  return bg;
}
function subjectFor(id) {
  const base = BASICS[id]?.mutantOf;
  const alias = BASICS[id]?.art; // newer science cards borrow a related subject
  const f = MAGIC[id] || SUBJECTS[id] || MAGIC[base] || SUBJECTS[base] || MAGIC[alias] || SUBJECTS[alias] || SUBJECTS.apple;
  return f();
}
function illustration(key, make) {
  if (!artCache.has(key)) { let s; try { s = make(); } catch (e) { console.warn('card art failed', key, e); s = backdrop('power', 1); } artCache.set(key, s); }
  return artCache.get(key);
}

// ---------- public ----------
const faceCache = new Map();
export function cardFaceKey(card, move) { return card.type === 'move' ? `move:${move?.key}:${card.up || 0}:${card.name || ''}` : `${card.type || 'basic'}:${card.petrified ? 'stone' : card.id}:${card.up || 0}`; }

// ================================================================ THE PHYSICAL FACES (cards remake, 2026-11)
// Rarity is the object: a common is a loose sheet of PAPER (deckled, torn, ink-stamped), an uncommon a leather FOLIO
// (a pasted title label, a gilt-framed picture, a pasted text panel), a rare a GRIMOIRE (dark tooled leather, gold-leaf
// title, a rune band, a vellum panel), a merged Move a SPELL (an indigo vellum codex leaf, gilt). Every face keeps the
// StS information: a stamp with the apple Heat (its "cost"), the name, the type line, the rules with live numbers in
// green / red and keywords in carmine. All lettering is Alagard, drawn as vector type at high resolution (crisp).
// The picture window is left transparent on 3D cards: the living 3D scene (gfx/cardscene.js) plays there; flat faces
// get its still painted in.
export const FACE_U = (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches) ? 4 : 5; // canvas px per art unit (120 x 168 units)
export const PIC_WIN = { x: 9, y: 22, w: 102, h: 61 }; // the picture window, in art units
const KIND_INK = { matter: '#7a2a1e', law: '#2a3a66', energy: '#8a3a12', tool: '#24584a', power: '#4a2a5e', move: '#c8a050' };
const LEATHER = { matter: ['#5a2418', '#6e2e1e', '#47190f'], law: ['#1e2a4e', '#28365e', '#141c38'], energy: ['#5e2a10', '#743818', '#44200a'], tool: ['#1e4234', '#28503e', '#143024'], power: ['#2e1838', '#3a2048', '#1e0e26'] };
const GRIM = { matter: ['#2e0e10', '#3e1418', '#1e0608'], law: ['#10142e', '#181e3e', '#080a1e'], energy: ['#2e120a', '#3e1a0e', '#1e0a04'], tool: ['#0e2218', '#142e22', '#06140e'], power: ['#1e0e2a', '#2a1438', '#120618'] };
const GOLDS = ['#5a3a10', '#8a6220', '#c8963a', '#e8c062', '#fff0b0'];
const THREE_C = function (hex) { const n = parseInt(hex.slice(1), 16); return `${Math.min(255, ((n >> 16) & 255) + 30)},${Math.min(255, ((n >> 8) & 255) + 18)},${Math.min(255, (n & 255) + 12)}`; };
const AF = (px) => `${Math.round(px)}px Alagard`;
function txt(g, s, x, y, px, col, o = {}) { g.font = AF(px); g.textAlign = o.align || 'center'; g.textBaseline = 'alphabetic'; if (o.track) g.letterSpacing = o.track + 'px';
  if (o.shadow) { g.fillStyle = o.shadow; g.fillText(s, x + Math.max(1, px * 0.05), y + Math.max(1, px * 0.06)); } if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.sw || px * 0.14; g.strokeStyle = o.stroke; g.strokeText(s, x, y); }
  if (o.gold) { const gr = g.createLinearGradient(0, y - px * 0.7, 0, y); gr.addColorStop(0, GOLDS[4]); gr.addColorStop(0.45, GOLDS[3]); gr.addColorStop(0.55, GOLDS[2]); gr.addColorStop(1, GOLDS[3]); g.fillStyle = gr; } else g.fillStyle = col; g.fillText(s, x, y); if (o.track) g.letterSpacing = '0px'; }
function wOf(g, s, px) { g.font = AF(px); return g.measureText(s).width; }
const fitPx = (g, s, px, max, min = 0.5) => { const w = wOf(g, s, px); return w > max ? Math.max(px * min, Math.floor((px * max) / w)) : px; };
function grain(g, W, H, r, cols, n, s = 1) { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(Math.floor(r() * W), Math.floor(r() * H), s, s); } }
function mottle(g, W, H, r, a = 0.08, dark = '60,36,14', light = '255,246,226') { if (W < 2) return; const n = document.createElement('canvas'); n.width = 14; n.height = 20; const q = n.getContext('2d'); for (let y = 0; y < 20; y++) for (let x = 0; x < 14; x++) { q.fillStyle = `rgba(${r() < 0.5 ? dark : light},${r() * a * 1.6})`; q.fillRect(x, y, 1, 1); } // soft mottling: a tiny noise field blown up smooth
  g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(n, -W * 0.05, -H * 0.05, W * 1.1, H * 1.1); g.restore(); }
function fibres(g, W, H, r, U, n = 110) { for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, a = r() * Math.PI, l = (2 + r() * 5) * U; g.strokeStyle = `rgba(${r() < 0.5 ? '96,64,34' : '250,236,206'},${0.05 + r() * 0.08})`; g.lineWidth = Math.max(1, U * 0.2); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
function foxing(g, W, H, r, U) { for (let f = 0; f < 3 + Math.floor(r() * 4); f++) { const cx = r() * W, cy = r() * H; for (let n = 0; n < 50; n++) { const x = cx + (r() - 0.5) * 9 * U, y = cy + (r() - 0.5) * 6 * U; g.fillStyle = `rgba(132,84,38,${0.05 + r() * 0.12})`; g.fillRect(x, y, U * (0.3 + r() * 0.6), U * (0.3 + r() * 0.5)); } } }
/** the deckled / torn outline of a paper leaf (art units), deterministic per seed */
export function paperOutline(seed) { const r = mulberry(seed * 13 + 5); const P = []; const side = (x0, y0, x1, y1, nx, ny, n, torn) => { for (let i = 0; i < n; i++) { const u = i / n; const d = torn && r() < 0.25 ? 1.2 + r() * 2.6 : 0.2 + r() * 1.1; P.push([x0 + (x1 - x0) * u + nx * d, y0 + (y1 - y0) * u + ny * d]); } };
  const tornSide = Math.floor(r() * 4); side(1, 1, 119, 1, 0, 1, 40, tornSide === 0); side(119, 1, 119, 167, -1, 0, 56, tornSide === 1); side(119, 167, 1, 167, 0, -1, 40, tornSide === 2); side(1, 167, 1, 1, 1, 0, 56, tornSide === 3); return P; }
const tracePath = (g, P, U) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x * U, y * U) : g.moveTo(x * U, y * U))); g.closePath(); };
function lozenge(g, cx, cy, s, fill, stroke, lw) { g.beginPath(); g.moveTo(cx, cy - s); g.lineTo(cx + s, cy); g.lineTo(cx, cy + s); g.lineTo(cx - s, cy); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.lineWidth = lw; g.strokeStyle = stroke; g.stroke(); } }
function giltRect(g, x, y, w, h, t) { const L = [[GOLDS[4], 0], [GOLDS[3], 1], [GOLDS[2], 2], [GOLDS[1], 3]]; for (const [c, i] of L) { if (i >= t) break; g.strokeStyle = c; g.lineWidth = 1.2; g.strokeRect(x - i - 0.5, y - i - 0.5, w + i * 2 + 1, h + i * 2 + 1); } }
function bevelFrame(g, x, y, w, h, t, light, dark, mid) { g.fillStyle = mid; g.fillRect(x - t, y - t, w + t * 2, t); g.fillRect(x - t, y + h, w + t * 2, t); g.fillRect(x - t, y, t, h); g.fillRect(x + w, y, t, h); g.fillStyle = light; g.fillRect(x - t, y - t, w + t * 2, Math.max(1, t * 0.3)); g.fillRect(x - t, y - t, Math.max(1, t * 0.3), h + t * 2); g.fillStyle = dark; g.fillRect(x - t, y + h + t * 0.7, w + t * 2, t * 0.3); g.fillRect(x + w + t * 0.7, y - t, t * 0.3, h + t * 2); }
function leather(g, W, H, r, P, U, deep = false) { g.fillStyle = P[0]; g.fillRect(0, 0, W, H); const lc = THREE_C(P[1]); mottle(g, W, H, r, deep ? 0.16 : 0.12, '0,0,0', lc); grain(g, W, H, r, [P[1], P[2], 'rgba(0,0,0,0.3)', 'rgba(255,230,200,0.04)'], Math.floor(W * H / (deep ? 26 : 34)), Math.max(1, Math.round(U * 0.35)));
  for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H, l = (3 + r() * 8) * U; g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = Math.max(1, U * 0.2); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * (r() - 0.5), y + l * (r() - 0.5) * 0.4); g.stroke(); }
  const rub = g.createLinearGradient(0, 0, W, H); rub.addColorStop(0, 'rgba(255,230,190,0.08)'); rub.addColorStop(0.5, 'rgba(0,0,0,0)'); rub.addColorStop(1, 'rgba(0,0,0,0.18)'); g.fillStyle = rub; g.fillRect(0, 0, W, H); }
function pastedPanel(g, x, y, w, h, U, r, tint = '#c9a874') { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + U * 0.6, y + U * 0.8, w, h); g.fillStyle = tint; g.fillRect(x, y, w, h); mottle(g, 0, 0, r, 0); grain(g, w, h, r, ['rgba(120,90,50,0.10)', 'rgba(255,250,236,0.25)'], Math.floor(w * h / 50)); g.save(); g.translate(x, y); fibres(g, w, h, r, U, 40); foxing(g, w, h, r, U * 0.7); g.restore();
  g.strokeStyle = 'rgba(90,60,30,0.55)'; g.lineWidth = Math.max(1, U * 0.3); g.strokeRect(x + U, y + U, w - U * 2, h - U * 2); const e = g.createLinearGradient(x, y, x, y + h); e.addColorStop(0, 'rgba(120,80,40,0.10)'); e.addColorStop(0.1, 'rgba(0,0,0,0)'); e.addColorStop(0.9, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(120,80,40,0.16)'); g.fillStyle = e; g.fillRect(x, y, w, h); }
function heatStamp(g, cx, cy, s, def, kind, form, U) { // the card's "cost" seal: its apple Heat (friction), or the kind's mark
  const fr = def?.fric; const ink = form === 'paper' ? KIND_INK[kind] || '#7a2a1e' : null;
  if (form === 'paper') { g.globalAlpha = 0.85; lozenge(g, cx, cy, s, 'rgba(250,240,220,0.35)', ink, U * 0.9); lozenge(g, cx, cy, s * 0.72, null, ink, U * 0.35); g.globalAlpha = 1; }
  else { lozenge(g, cx + U * 0.5, cy + U * 0.6, s, 'rgba(0,0,0,0.45)'); lozenge(g, cx, cy, s, form === 'spell' ? '#2a2244' : '#3a1e10', GOLDS[3], U * 0.8); lozenge(g, cx, cy, s * 0.74, null, GOLDS[1], U * 0.35); }
  const col = form === 'paper' ? ink : '#f6e6b8'; if (fr) { const v = (fr > 0 ? '+' : '') + fr; const px = s * (v.length > 2 ? 0.72 : 0.86); const k = Math.max(1, Math.round(s / 16)); const tw = wOf(g, v, px), iw = 9 * k; const x0 = cx - (tw + iw + k) / 2; txt(g, v, x0, cy + px * 0.34, px, fr < 0 ? (form === 'paper' ? '#2a4a7a' : '#a8d0ff') : col, { align: 'left' }); drawIcon(g, 'heat', Math.round(x0 + tw + k), Math.round(cy - 4.5 * k), k); }
  else { const ic = { matter: 'kg', law: 'v', energy: 'zap', tool: 'draw', power: 'launch', move: 'hit' }[kind] || 'kg'; const k = Math.max(1, Math.round(U * 0.62)); drawIcon(g, ic, Math.round(cx - k * 4.5), Math.round(cy - k * 4.5), k); } }

export function renderCardFace(card, move, live = null, { live3d = false } = {}) {
  const key = cardFaceKey(card, move) + (live ? '|' + JSON.stringify(live) : '') + (live3d ? '|3d' : ''); if (faceCache.has(key)) return faceCache.get(key);
  const isPower = card.type === 'power', isMove = card.type === 'move'; const id = card.petrified ? 'stone' : card.id; const def = isPower ? POWERS[id] : isMove ? null : BASICS[id];
  const kind = isPower ? 'power' : isMove ? 'move' : def?.kind || 'matter'; const form = cardRarity(isMove ? { type: 'move' } : card.petrified ? { id: 'stone' } : card); const up = card.up > 0; const seed = hashString(key.split('|')[0]); const r = mulberry(seed);
  const U = FACE_U, W = 120 * U, H = 168 * U; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const ink = form === 'spell' ? { base: '#e8dcbc', key: '#ffb08a', num: '#a8c8ff', up: '#8ff08a', down: '#ff7a6a', faint: '#b8a8d8' } : { base: '#1a0f08', key: '#6e1410', num: '#16245a', up: '#14560e', down: '#8e0e14', faint: '#4a3018' };
  const P = form === 'paper' ? paperOutline(seed) : null; const WN = PIC_WIN; const wx = WN.x * U, wy = WN.y * U, ww = WN.w * U, wh = WN.h * U;
  // ---------------- the body of the face
  if (form === 'paper') { g.save(); tracePath(g, P, U); g.clip(); g.fillStyle = up ? '#cfae78' : '#c4a26c'; g.fillRect(0, 0, W, H); mottle(g, W, H, r, 0.14); grain(g, W, H, r, ['rgba(120,90,50,0.10)', 'rgba(255,250,236,0.3)'], Math.floor(W * H / 60)); fibres(g, W, H, r, U); foxing(g, W, H, r, U);
    const k2 = KIND_INK[kind]; g.globalAlpha = 0.08; g.fillStyle = k2; g.fillRect(0, 0, W, U * 3); g.globalAlpha = 1;
    tracePath(g, P, U); g.lineWidth = U * 3.2; g.strokeStyle = 'rgba(132,88,42,0.30)'; g.stroke(); g.lineWidth = U * 1.1; g.strokeStyle = 'rgba(96,58,24,0.45)'; g.stroke(); g.restore(); }
  else if (form === 'book') { leather(g, W, H, r, LEATHER[kind] || LEATHER.matter, U); const T2 = (o, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(o, o, W - o * 2, H - o * 2); }; T2(U * 3.2, 'rgba(0,0,0,0.45)', U * 0.6); T2(U * 3.9, 'rgba(255,220,170,0.14)', U * 0.3); T2(U * 5.2, 'rgba(0,0,0,0.35)', U * 0.35);
    for (const [x, y] of [[8, 8], [112, 8], [8, 160], [112, 160]]) lozenge(g, x * U, y * U, U * 1.6, 'rgba(0,0,0,0.35)', 'rgba(255,220,170,0.12)', U * 0.3); }
  else if (form === 'grimoire') { leather(g, W, H, r, GRIM[kind] || GRIM.power, U, true); giltRect(g, U * 3, U * 3, W - U * 6, H - U * 6, Math.max(2, Math.round(U * 0.7))); g.strokeStyle = GOLDS[2]; g.lineWidth = Math.max(1, U * 0.3); g.strokeRect(U * 5.2, U * 5.2, W - U * 10.4, H - U * 10.4);
    for (let i = 0; i < 26; i++) { const x = (8 + i * 4.1) * U; txt(g, 'ᚠᚢᚦᚨᚱᚲᚷᚹ'[i % 8], x, 164.6 * U, U * 3.2, 'rgba(232,192,98,0.55)'); } // the rune band
    for (const [x, y, sx, sy] of [[6, 6, 1, 1], [114, 6, -1, 1], [6, 162, 1, -1], [114, 162, -1, -1]]) { g.strokeStyle = GOLDS[3]; g.lineWidth = U * 0.35; g.beginPath(); g.moveTo(x * U, (y + sy * 12) * U); g.quadraticCurveTo((x + sx * 6) * U, (y + sy * 6) * U, (x + sx * 12) * U, y * U); g.stroke(); lozenge(g, (x + sx * 4) * U, (y + sy * 4) * U, U * 1.3, GOLDS[2]); } }
  else { g.fillStyle = '#1c1830'; g.fillRect(0, 0, W, H); mottle(g, W, H, r, 0.12, '0,0,20'); grain(g, W, H, r, ['rgba(200,180,255,0.06)', 'rgba(0,0,0,0.2)'], Math.floor(W * H / 40)); for (let i = 0; i < 90; i++) { g.fillStyle = r() < 0.3 ? 'rgba(240,230,200,0.6)' : 'rgba(150,140,190,0.4)'; g.fillRect(Math.floor(r() * W), Math.floor(r() * H), U * 0.4, U * 0.4); }
    giltRect(g, U * 2.5, U * 2.5, W - U * 5, H - U * 5, Math.max(2, Math.round(U * 0.8))); g.strokeStyle = GOLDS[2]; g.lineWidth = U * 0.3; g.strokeRect(U * 5, U * 5, W - U * 10, H - U * 10); }
  // ---------------- the picture window (left clear for the live 3D scene, or the still painted in)
  if (form === 'paper') { g.strokeStyle = 'rgba(42,26,14,0.85)'; g.lineWidth = U * 0.55; g.strokeRect(wx - U * 1.4, wy - U * 1.4, ww + U * 2.8, wh + U * 2.8); g.lineWidth = U * 0.25; g.strokeRect(wx - U * 2.4, wy - U * 2.4, ww + U * 4.8, wh + U * 4.8);
    for (const [x, y, sx, sy] of [[wx, wy, -1, -1], [wx + ww, wy, 1, -1], [wx, wy + wh, -1, 1], [wx + ww, wy + wh, 1, 1]]) { g.lineWidth = U * 0.6; g.beginPath(); g.moveTo(x + sx * U * 3.4, y - sy * U * 2); g.lineTo(x + sx * U * 3.4, y + sy * U * 3.4); g.lineTo(x - sx * U * 2, y + sy * U * 3.4); g.stroke(); } }
  else if (form === 'book') bevelFrame(g, wx, wy, ww, wh, U * 2, GOLDS[4], GOLDS[0], GOLDS[2]);
  else { bevelFrame(g, wx, wy, ww, wh, U * 2.6, GOLDS[4], GOLDS[0], GOLDS[2]); g.strokeStyle = GOLDS[1]; g.lineWidth = U * 0.4; g.strokeRect(wx - U * 1.3, wy - U * 1.3, ww + U * 2.6, wh + U * 2.6); for (const [x, y] of [[wx - U * 1.3, wy - U * 1.3], [wx + ww + U * 1.3, wy - U * 1.3], [wx - U * 1.3, wy + wh + U * 1.3], [wx + ww + U * 1.3, wy + wh + U * 1.3]]) lozenge(g, x, y, U * 1.2, GOLDS[4]); }
  pixelate(c, U); // the body becomes real pixel art on the 120 x 168 art grid; text and picture stay crisp on top
  let keep = true; if (live3d) g.clearRect(wx, wy, ww, wh); else { const still = pictureStill(card, move, Math.round(WN.w * 2), Math.round(WN.h * 2)); keep = !!still?.userData?.final; if (still) { g.imageSmoothingEnabled = true; g.drawImage(still, wx, wy, ww, wh); g.imageSmoothingEnabled = false; } else { g.fillStyle = '#c8b894'; g.fillRect(wx, wy, ww, wh); } }
  // ---------------- the title
  const title = (isMove ? card.name || move.name : isPower ? def.short || def.name : def.name) + (up ? '+' : '');
  if (form === 'paper') { const px = fitPx(g, title, U * 9.6, U * 84); txt(g, title, 64 * U, 15.2 * U, px, '#2a1a10', { shadow: 'rgba(120,80,40,0.25)' }); heatStamp(g, 11 * U, 10.5 * U, U * 6.4, def, kind, form, U); if (up) { lozenge(g, 110 * U, 11 * U, U * 2.6, '#c8963a', '#5a3a10', U * 0.4); lozenge(g, 110 * U, 11 * U, U * 1.1, '#fff0b0'); } }
  else if (form === 'book') { pastedPanel(g, 16 * U, 4.6 * U, 92 * U, 14.2 * U, U, r); const px = fitPx(g, title, U * 8.8, U * 70); txt(g, title, 66 * U, 15 * U, px, '#2a1a10'); heatStamp(g, 23 * U, 11.7 * U, U * 5.2, def, kind, form, U); }
  else { const gr = form === 'grimoire'; const px = fitPx(g, title, U * 9.6, U * (gr ? 72 : 86)); txt(g, title, (gr ? 67 : 64) * U, 15.4 * U, px, GOLDS[3], { gold: true, shadow: 'rgba(0,0,0,0.75)', stroke: 'rgba(30,14,4,0.8)', sw: U * 0.7 }); heatStamp(g, (gr ? 21 : 10.5) * U, (gr ? 12 : 10.5) * U, U * (gr ? 5.4 : 6), def, kind, form, U); g.fillStyle = GOLDS[2]; g.fillRect(28 * U, 18.2 * U, 72 * U, U * 0.35); }
  // ---------------- the text panel: type line, rules, footer
  const tp = { y0: 86, y1: 151 }; if (form === 'book') pastedPanel(g, 8 * U, 87 * U, 104 * U, 64 * U, U, r); if (form === 'grimoire') { pastedPanel(g, 9 * U, 88 * U, 102 * U, 62 * U, U, r, '#bf9c66'); giltRect(g, 9 * U, 88 * U, 102 * U, 62 * U, 2); }
  const typeLabel = card.petrified ? 'PETRIFIED' : isPower ? 'POWER · LAW OF NATURE' : isMove ? `SPELL · ${move.n} CARDS` : def.kind === 'matter' ? 'MATTER · PLACE IT' : def.launch ? `${KIND_LABEL[def.kind].toUpperCase()} · LAUNCHER` : `${KIND_LABEL[def.kind].toUpperCase()} · MERGE IT`;
  { const y = (form === 'paper' ? 92.2 : form === 'spell' ? 92 : 94) * U; const px = fitPx(g, typeLabel, U * 4.8, U * 92); const col = form === 'spell' ? GOLDS[3] : KIND_INK[kind] || ink.key; txt(g, typeLabel, 60 * U, y, px, col, { track: U * 0.3 }); const tw = wOf(g, typeLabel, px) / 2 + U * 2.4; g.fillStyle = col; g.globalAlpha = 0.6; g.fillRect(60 * U - tw - U * 6, y - px * 0.32, U * 5, Math.max(1, U * 0.3)); g.fillRect(60 * U + tw + U, y - px * 0.32, U * 5, Math.max(1, U * 0.3)); g.globalAlpha = 1; }
  let lines;
  if (isPower) lines = (up ? def.upText : def.text) || [];
  else if (isMove) { const a = move.attack; lines = []; if (a.perHit > 0) lines.push(`${a.m}{kg} x ${a.v}{v} = ${a.perHit}${a.hits > 1 ? ' x' + a.hits : ''}`); const extra = describeAttack(a).slice(a.perHit > 0 ? 1 : 0, 2).map((x) => x.replace(/\(.*\)/, '').trim()); lines.push(...extra);
    const sf = move.self; const ss = []; if (sf.block) ss.push(`{blk}${sf.block}`); if (sf.heal) ss.push(`{heal}${sf.heal}`); if (sf.draw) ss.push(`{draw}${sf.draw}`); if (ss.length && lines.length < 3) lines.push('SELF: ' + ss.join(' ')); }
  else lines = cardRules(def, up);
  lines = lines.filter(Boolean).slice(0, isPower ? 3 : 3); const BOX = (form === 'paper' ? 102 : 96) * U; let px = U * 9.4; const lw = (l, p) => ruleW(g, l, p); while (px > U * 7.2 && lines.some((l) => lw(l, px) > BOX)) px -= U * 0.3;
  if (lines.some((l) => lw(l, px) > BOX)) lines = lines.flatMap((l) => (lw(l, px) <= BOX ? [l] : splitLine(g, l, px, BOX))).slice(0, 4); if (lines.length > 3) px = Math.min(px, U * 8.2);
  const n = lines.length; const lh = px * (n > 3 ? 1.22 : 1.42); const yc = (form === 'paper' ? 121 : 122) * U; const y0 = yc - ((n - 1) * lh) / 2 + px * 0.34;
  lines.forEach((l, i) => ruleLine(g, l, 60 * U, y0 + i * lh, px, live, ink));
  const num = isMove ? '' : def.mutantOf ? roman(BASICS[def.mutantOf].num) + '*' : roman(def.num || 0); const foot = (FORM_NAME[form] || '').toUpperCase() + (num ? ' · ' + num : '');
  if (form === 'paper') { txt(g, foot, 60 * U, 161 * U, U * 4, 'rgba(70,44,20,0.7)', { track: U * 0.4 }); }
  else if (form === 'book') txt(g, foot, 60 * U, 161.4 * U, U * 4, GOLDS[3], { gold: true, shadow: 'rgba(0,0,0,0.6)', track: U * 0.4 });
  else if (form === 'grimoire') { txt(g, num || '', 24 * U, 157.6 * U, U * 4.4, GOLDS[3], { gold: true, shadow: 'rgba(0,0,0,0.6)' }); txt(g, 'GRIMOIRE', 96 * U, 157.6 * U, U * 3.6, GOLDS[3], { gold: true, shadow: 'rgba(0,0,0,0.6)', track: U * 0.3 }); lozenge(g, 60 * U, 157 * U, U * 5.4, 'rgba(0,0,0,0.4)', GOLDS[1], U * 0.4); }
  if (form !== 'paper') { const ag = g.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.85); ag.addColorStop(0, 'rgba(0,0,0,0)'); ag.addColorStop(1, 'rgba(0,0,0,0.28)'); g.fillStyle = ag; g.globalCompositeOperation = 'source-atop'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; if (live3d) g.clearRect(wx, wy, ww, wh); }
  c.userData = { form, U };
  if (keep) faceCache.set(key, c); if (faceCache.size > 160) faceCache.delete(faceCache.keys().next().value); return c;
}
function pixelate(c, U) { const w = Math.round(c.width / U), h = Math.round(c.height / U); const t = document.createElement('canvas'); t.width = w; t.height = h; const tg = t.getContext('2d'); tg.imageSmoothingEnabled = true; tg.imageSmoothingQuality = 'medium'; tg.drawImage(c, 0, 0, w, h);
  const d = tg.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { const x = (i >> 2) % w, y = ((i >> 2) / w) | 0; const n = ((x * 7 + y * 13) % 5 - 2) * 2.2; for (let k = 0; k < 3; k++) a[i + k] = Math.max(0, Math.min(255, Math.round((a[i + k] + n) / 6) * 6)); a[i + 3] = a[i + 3] < 128 ? 0 : 255; } tg.putImageData(d, 0, 0); // a few quantised tones, a fixed grain, hard alpha
  const g = c.getContext('2d'); g.save(); g.globalCompositeOperation = 'copy'; g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, c.width, c.height); g.restore(); }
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
      if (w.trim()) { const col = lv ? (lv[2] === 'g' ? ink.up : ink.down) : KEY.test(w) ? ink.key : /^[+\-x×]?\d/.test(w) ? ink.num : ink.base; if (lv) { g.fillStyle = lv[2] === 'g' ? 'rgba(150,230,120,0.35)' : 'rgba(255,150,130,0.35)'; g.fillRect(x - px * 0.08, y - px * 0.74, ww + px * 0.16, px * 0.86); } txt(g, w, x, y, px, col, { align: 'left' }); if (KEY.test(w)) { g.fillStyle = col; g.globalAlpha = 0.5; g.fillRect(x, y + px * 0.1, ww, Math.max(1, px * 0.06)); g.globalAlpha = 1; } } x += ww; } }
}

// the BACK of a form: the reverse of a paper leaf (ink bled through, a printer's mark) or a book's back board
const backCache = new Map();
export function renderFormBack(form = 'paper', kind = 'matter') {
  const key = form + kind; if (backCache.has(key)) return backCache.get(key); const U = FACE_U, W = 120 * U, H = 168 * U; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); const r = mulberry(hashString(key));
  if (form === 'paper') { g.fillStyle = '#c09c66'; g.fillRect(0, 0, W, H); mottle(g, W, H, r, 0.14); grain(g, W, H, r, ['rgba(120,90,50,0.10)', 'rgba(255,250,236,0.3)'], Math.floor(W * H / 60)); fibres(g, W, H, r, U); foxing(g, W, H, r, U); g.globalAlpha = 0.12; g.strokeStyle = '#3a2616'; g.lineWidth = U * 0.5; g.strokeRect(9 * U, 22 * U, 102 * U, 61 * U); for (let i = 0; i < 5; i++) g.fillRect(20 * U, (100 + i * 9) * U, (60 + r() * 20) * U, U * 1.4); g.globalAlpha = 1;
    lozenge(g, 60 * U, 140 * U, U * 9, null, 'rgba(122,34,40,0.5)', U * 0.8); txt(g, 'N', 60 * U, 143 * U, U * 9, 'rgba(122,34,40,0.55)'); }
  else if (form === 'spell') { g.fillStyle = '#1c1830'; g.fillRect(0, 0, W, H); grain(g, W, H, r, ['rgba(200,180,255,0.06)', 'rgba(0,0,0,0.2)'], Math.floor(W * H / 40)); giltRect(g, U * 2.5, U * 2.5, W - U * 5, H - U * 5, 3); lozenge(g, W / 2, H / 2, U * 22, null, GOLDS[2], U * 0.8); lozenge(g, W / 2, H / 2, U * 16, null, GOLDS[1], U * 0.4); txt(g, '∴', W / 2, H / 2 + U * 4, U * 14, GOLDS[3], { gold: true }); }
  else { const grim = form === 'grimoire'; leather(g, W, H, r, (grim ? GRIM : LEATHER)[kind] || LEATHER.matter, U, grim); if (grim) giltRect(g, U * 3, U * 3, W - U * 6, H - U * 6, 3); else { g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = U * 0.6; g.strokeRect(U * 3.2, U * 3.2, W - U * 6.4, H - U * 6.4); }
    lozenge(g, W / 2, H / 2, U * 18, 'rgba(0,0,0,0.25)', grim ? GOLDS[2] : 'rgba(255,220,170,0.18)', U * 0.7); lozenge(g, W / 2, H / 2, U * 11, null, grim ? GOLDS[3] : 'rgba(0,0,0,0.35)', U * 0.5); txt(g, 'N', W / 2, H / 2 + U * 4.4, U * 13, grim ? GOLDS[3] : 'rgba(0,0,0,0.35)', { gold: grim }); }
  pixelate(c, U); backCache.set(key, c); return c;
}
let backCanvas = null;
/** the generic back used by the draw / used piles (a paper leaf's reverse) */
export function renderCardBack() { if (!backCanvas) backCanvas = renderFormBack('book', 'power'); return backCanvas; } // (piles: a stack of tooled leather backs)

export function clearFaceCache() { faceCache.clear(); }


// ---------- THE OLD BOOK: faded inks, aged paper, an etched print, worn edges (user: muted, not bold)
export const INK = { oxblood: '#7a2228', indigo: '#2e3a5e', sepia: '#3a2616', verdigris: '#2f5a50' };
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** age a face canvas in place: sepia-faded colour, a warm ink instead of black, soft mottling, engraved hatching in
 *  the art window, darkened and rubbed edges, paper fibres and irregular foxing (speckle clusters, never round spots) */
export function agePaper(c, seed = 1, kind = 'matter') {
  const g = c.getContext('2d'); const W = c.width, H = c.height; const img = g.getImageData(0, 0, W, H); const d = img.data; const r = mulberry(seed * 9 + 1);
  const GX = 16, GY = 22; const grid = new Float32Array((GX + 1) * (GY + 1)); for (let i = 0; i < grid.length; i++) grid[i] = 0.9 + r() * 0.13; // mottling
  const ax0 = (AX / CW) * W, ax1 = ((AX + AW) / CW) * W, ay0 = (AY / CH) * H, ay1 = ((AY + AH) / CH) * H; const hatch = Math.max(2, Math.round(W / 240));
  const tint = { matter: [1.0, 0.97, 0.93], law: [0.97, 0.98, 1.0], energy: [1.0, 0.97, 0.9], tool: [0.96, 1.0, 0.97], move: [0.98, 1.0, 0.94], power: [0.99, 0.96, 1.0] }[kind] || [1, 1, 1];
  for (let y = 0; y < H; y++) { const gy = (y / H) * GY, j = Math.floor(gy), fy = gy - j; const art = y > ay0 && y < ay1;
    for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (d[i + 3] === 0) continue;
      let R = d[i], G = d[i + 1], B = d[i + 2]; const L = R * 0.3 + G * 0.59 + B * 0.11;
      const sp = art && x > ax0 && x < ax1 ? 0.74 : 0.55; R += (L * 1.08 + 10 - R) * sp; G += (L * 0.96 + 4 - G) * sp; B += (L * 0.78 - 2 - B) * sp; // faded toward sepia
      R = 128 + (R - 128) * 0.9; G = 128 + (G - 128) * 0.9; B = 128 + (B - 128) * 0.9; const dk = Math.max(0, 1 - L / 90); R += 20 * dk; G += 13 * dk; B += 8 * dk; // warm ink, never black
      const gx = (x / W) * GX, k = Math.floor(gx), fx = gx - k; const m0 = grid[j * (GX + 1) + k] * (1 - fx) + grid[j * (GX + 1) + k + 1] * fx, m1 = grid[(j + 1) * (GX + 1) + k] * (1 - fx) + grid[(j + 1) * (GX + 1) + k + 1] * fx; let m = m0 * (1 - fy) + m1 * fy;
      if (art && x > ax0 && x < ax1 && y % hatch === 0) m *= 0.95; // the etched print
      const de = Math.min(x, y, W - 1 - x, H - 1 - y) / W; m *= 0.72 + 0.28 * Math.min(1, de / 0.06); // edges handled and darkened
      d[i] = Math.min(255, R * m * tint[0]); d[i + 1] = Math.min(255, G * m * tint[1]); d[i + 2] = Math.min(255, B * m * tint[2]);
    } }
  g.putImageData(img, 0, 0);
  const u = W / 120; g.save();
  for (let n = 0; n < 140; n++) { const x = r() * W, y = r() * H, a = r() * Math.PI, l = (2 + r() * 5) * u; g.strokeStyle = `rgba(${r() < 0.5 ? '96,64,34' : '250,236,206'},${0.05 + r() * 0.07})`; g.lineWidth = Math.max(1, u * 0.22); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * u, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } // fibres
  for (let f = 0; f < 4 + Math.floor(r() * 4); f++) { const cx = r() * W, cy = r() * H, sx = (2 + r() * 4) * u, sy = (1.5 + r() * 3) * u; for (let n = 0; n < 70; n++) { const q = r() * r(); const x = cx + (r() - 0.5) * 2 * sx * (0.3 + q), y = cy + (r() - 0.5) * 2 * sy * (0.3 + q); g.fillStyle = `rgba(132,84,38,${0.05 + r() * 0.12})`; g.fillRect(x, y, Math.max(1, u * (0.25 + r() * 0.5)), Math.max(1, u * (0.25 + r() * 0.4))); } } // foxing: speckle clusters
  g.globalCompositeOperation = 'source-atop'; for (let n = 0; n < 34; n++) { const side = Math.floor(r() * 4), t = r(), len = (2 + r() * 8) * u, th = (0.3 + r() * 0.7) * u; g.fillStyle = `rgba(236,214,168,${0.1 + r() * 0.14})`; // rubbed gilt / worn corners
    if (side === 0) g.fillRect(t * W, u * 1.2, len, th); else if (side === 1) g.fillRect(t * W, H - u * 1.2 - th, len, th); else if (side === 2) g.fillRect(u * 1.2, t * H, th, len); else g.fillRect(W - u * 1.2 - th, t * H, th, len); }
  g.restore();
}
void baseOf;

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
function lineW(l, k) { return tokens(l).reduce((w, t) => w + (/^\{[a-z]+\}$/.test(t) && ICONS[t.slice(1, -1)] ? 10 * k : measure(t, 'body') * k), 0); }
const KEY = /^(LAUNCH(ES)?|SELF:|EAT:|MERGE:|ZAP|BURN|HIT|BLOCK|DRAW|DISCARD|DISCARDED:|THORNS|WEAK|VENOM|WET|KEPT|ALL|CARRY:|SHOVE:|FALLS:|PLACE:|DOUBLE|HEAT|VENT|QUENCH|GRAB:|x\d.*)$/;
const STATK = { blk: 'blk', heal: 'heal', kg: 'kg', v: 'v', BLOCK: 'blk', EAT: 'heal' };
function drawRuleLine(g, l, cx, y, k, T, live = null) {
  // live numbers: a number takes the stat of the icon right after it, else of the last icon / keyword before it
  let parts = tokens(l);
  if (live) parts = parts.map((t, i) => { if (!/^[+\-x×]?\d+$/.test(t.trim())) { if (/^\{[a-z]+\}$/.test(t)) return t; return t.replace(/(BLOCK|EAT:?)(\s+)([+\-]?\d+)/g, (m, kw, sp, n) => { const L = live.blk && kw === 'BLOCK' ? live.blk : live.heal && kw.startsWith('EAT') ? live.heal : null; return L && Math.abs(+n) === L[0] && L[1] !== L[0] ? `${kw}${sp}\u0001${L[1]}\u0002${L[1] > L[0] ? 'g' : 'r'}` : m; }); }
    const nx = /^\{([a-z]+)\}$/.exec(parts[i + 1] || ''); let st = nx && STATK[nx[1]]; if (!st) for (let j = i - 1; j >= 0 && !st; j--) { const ic = /^\{([a-z]+)\}$/.exec(parts[j]); if (ic) st = STATK[ic[1]]; } const L = st && live[st]; const n = +t.trim().replace(/^[x×]/, '');
    return L && Math.abs(n) === Math.abs(L[0]) && L[1] !== L[0] ? `${t.match(/^\s*/)[0]}\u0001${(t.trim().startsWith('+') ? '+' : '') + L[1]}\u0002${Math.abs(L[1]) > Math.abs(L[0]) ? 'g' : 'r'}` : t; });
  const W = parts.reduce((w, t) => w + (/^\{[a-z]+\}$/.test(t) && ICONS[t.slice(1, -1)] ? 10 * k : measure(t.replace(/[\u0001]|\u0002[gr]/g, ''), 'body') * k), 0); let x = Math.round(cx - W / 2);
  for (const t of parts) {
    const ic = /^\{([a-z]+)\}$/.exec(t); if (ic && ICONS[ic[1]]) { x += drawIcon(g, ic[1], x, Math.round(y - 5 * k), k); continue; }
    // keywords in carmine, numbers in deep blue (a live number: green when buffed, red when weakened), the rest in ink
    for (const w0 of t.split(/(\s+)/)) { if (!w0) continue; const lv = /\u0001(.*)\u0002([gr])/.exec(w0); const w = lv ? w0.replace(/\u0001(.*)\u0002[gr]/, '$1') : w0; const ww = measure(w, 'body') * k;
      if (w.trim()) T(w, x + ww / 2, y, 'body', lv ? (lv[2] === 'g' ? '#1e6a16' : '#a8141c') : KEY.test(w) ? INK.oxblood : /^[+\-x×]?\d/.test(w) ? INK.indigo : INK.sepia, { k, ...(lv ? { outline: lv[2] === 'g' ? '#d4f0b8' : '#f6d2c8' } : {}) }); x += ww; }
  }
}
export function cardRules(def, up) {
  if (def.rules) return (up && def.upRules) || def.rules;
  const S = (k) => (up && def.up?.[k] !== undefined ? def.up[k] : def[k]); const L = [];
  if (def.kind === 'matter') L.push(`{kg} ${S('m')} kg MATTER`);
  const md = []; if (S('dm')) md.push(`${S('dm') > 0 ? '+' : ''}${S('dm')}{kg}`); if (S('dv')) md.push(`${S('dv') > 0 ? '+' : ''}${S('dv')}{v}`); if (S('hits')) md.push(`+${S('hits')}{hit}`);
  const fr = S('fric'); if (fr && md.length) md.push(`${fr > 0 ? '+' : ''}${fr}{heat}`); if (md.length) L.push(md.join('  ')); // apple Heat (friction)
  if (fr > 0 && !md.length) L.push(def.kind === 'matter' ? `GRAB: +${fr} {heat} HEAT` : `+${fr} {heat} HEAT`);
  if (def.launch) L.push('{launch} LAUNCHES');
  if (S('charge')) L.push(`{zap} ZAP ${S('charge')}`); if (S('burn')) L.push(`{burn} BURN ${S('burn')}`); if (S('focus')) L.push(`x${S('focus')} damage`); if (def.prism || def.spread) L.push('Hits ALL foes'); if (S('bounce')) L.push(`Bounces +${S('bounce')}`);
  if (S('persist')) L.push(`Again +${S('persist')} turn${S('persist') > 1 ? 's' : ''}`); if (S('weakOnHit') || S('chill')) L.push(`Foe WEAK ${S('weakOnHit') || S('chill')}`); if (S('venom')) L.push(`VENOM ${S('venom')}`); if (S('wet')) L.push(`WET ${S('wet')}`); if (S('disarm')) L.push(`Foe -${S('disarm')} STR`);
  if (def.echo) L.push('Repeats its left card'); if (def.twin) L.push('CLONES the object'); if (def.amplify) L.push('DOUBLE the next card'); if (def.resonance) L.push('x1.5 per repeat'); if (def.catalyst) L.push('Heat x2 (Water held)'); if (def.keystone) L.push(`+${def.keystone}{kg} per Stone`); if (def.domino) L.push('+20% per kind change'); if (def.lever) L.push('x2 FORCE damage'); if (S('pressure')) L.push(`+${S('pressure')}{kg} per card`); if (S('swing')) L.push(`+${S('swing')}{v} per card`); if (def.pierce) L.push('Ignores Block'); if (def.hard) L.push('Cracks Block');
  const self = []; if (S('heal')) self.push(`{heal}${S('heal')}`); if (S('block')) self.push(`{blk}${S('block')}`); if (S('draw')) self.push(`{draw}${S('draw')}`); if (S('thorns')) self.push(`{thorn}${S('thorns')}`); if (S('charged')) self.push(`{zap}+${S('charged')}`); if (S('kindle')) self.push(`{burn}+${S('kindle')}`); if (S('momentum')) self.push(`+${S('momentum')}{v} next`); if (def.retain) self.push('KEEP hand'); if (def.cleanse) self.push('cleanse');
  if (S('selfHeat')) self.splice(1, 0, `${S('selfHeat') > 0 ? '+' : ''}${S('selfHeat')}{heat}`); // rub / cool the apple on Newton
  const head = L.slice(0, self.length ? 2 : 3); if (self.length) head.push(`${def.kind === 'matter' && S('heal') ? 'EAT:' : 'SELF:'} ${self.slice(0, 2).join(' ')}`); return head;
}
