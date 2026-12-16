# LERFOLESE - the Himmapan material styles (pixel art, numpy). Each style writes into a Painter (paint.py) for the
# texels selected by `sel`. All lightness is built from structure + light + wear + grime, then quantised through a
# hand-set ramp with a Bayer dither: hue-shifted shadows (cool, violet) and warm-white lights, never flat fills.
import math
import numpy as np
from paint import ramp, vnoise, fbm, cells2, triplanar, _h3

TAU = math.pi * 2
# ---- ramps (dark -> light). Gold leaf over red lacquer, temple glass, jade, lacquer, ivory, silk
GOLD = ramp('#2a1608', '#4e300c', '#7a5014', '#a8761e', '#d0a030', '#ecc65a', '#f8e49a', '#fff6d6')
GOLD_DIM = ramp('#24140a', '#3e260e', '#664216', '#8e6420', '#b48a30', '#d4ae4c')
LACQ_RED = ramp('#2a0806', '#4a0e0a', '#6e1812', '#922418', '#b0382a')
LACQ_BLK = ramp('#07060c', '#0f0c16', '#191422', '#251e30', '#342a40', '#463a52')
GRIME = ramp('#100a08', '#1e1410', '#2e2018')
IVORY = ramp('#3a2a1c', '#6a5236', '#9a8058', '#c4ac80', '#e2d0a6', '#f4ead0', '#fffaec')
PEARL = [ramp('#3a3440', '#6a6078', '#a49ab8', '#d8d0e8', '#f4f0fc'), ramp('#2c3c3a', '#56746a', '#8eb4a4', '#c8e8d8', '#f0fff6'),
         ramp('#402c34', '#7a5862', '#b8909a', '#ead0d4', '#fff2f2'), ramp('#38382a', '#6e6c50', '#aeaa86', '#e4e0c0', '#fffff0')]
GLASS = {'green': ramp('#06201a', '#0c3a2a', '#16583c', '#24804e', '#46aa66', '#9ee0a0'), 'blue': ramp('#0a1430', '#122458', '#1c3c86', '#2e5cb4', '#5a8ede', '#b4d4ff'),
         'red': ramp('#2a0606', '#560c0c', '#8a1814', '#ba2c20', '#e25a40', '#ffb090'), 'mirror': ramp('#2a2c34', '#4e5260', '#7e8494', '#b0b8c8', '#e2e8f4', '#ffffff'),
         'amber': ramp('#2a1404', '#5a2c08', '#8e4c0c', '#c47a18', '#ecaa36', '#ffe08a'), 'white': ramp('#3a3c44', '#6e7280', '#a8aebc', '#d8dce6', '#f6f8fc')}


def edge_lines(u, v, w):
    fu = u - np.floor(u); fv = v - np.floor(v); return (fu < w) | (fv < w)


def gold_leaf(pt, sel, sheet=0.034, wear=0.6, under=LACQ_RED, R=GOLD, rough=0.32, metal=0.92, sparkle=True, chase=True):
    """gold leaf laid in square sheets over red lacquer: sheet seams, burnished edges, lacquer showing through the
    worn highs, grime in the hollows, a few hot sparkle texels"""
    P, N = pt.P, pt.N; u, v, ax = triplanar(P, N, 1.0 / sheet)
    sid = _h3(np.floor(u), np.floor(v), ax.astype(float), 3.0); seam = edge_lines(u, v, 0.07)
    L = pt.base_L(k_ao=0.7) + pt.wear * 0.32 + (sid - 0.5) * 0.12 - seam * 0.07 + (vnoise(P * 18.0, 1.0) - 0.5) * 0.06
    n2 = fbm(P * 14.0, 2, 5.0); worn = (pt.wear * wear > 0.42) & (n2 > 0.68) & ~plated(pt)
    dirt = (pt.grime > 0.45) & (n2 < 0.62)
    pt.put(sel & dirt, GRIME, 0.4 + n2 - pt.grime * 0.6, rough=0.9)
    pt.put(sel & worn, under, 0.45 + (pt.light - 0.5) + n2 * 0.3 - (1 - pt.ao) * 0.5, rough=0.55)
    if sparkle:
        sp = (_h3(pt.tx.astype(float), pt.ty.astype(float), 7.0) > 0.985) & (pt.ao > 0.8)
        pt.put(sel & sp, R, 1.0, rough=0.2, metal=metal)
    if chase:  # the goldsmith's chasing: engraved kranok veins on the carved plates, a running vine scroll elsewhere
        cut, rib = chased(pt)
        pt.put(sel & rib, R, L + 0.16, rough=rough * 0.7, metal=metal)
        pt.put(sel & cut, R, L - 0.3, rough=rough + 0.15, metal=metal)
    return pt.put(sel, R, L, rough=rough, metal=metal)


def plated(pt):
    """texels on carved plates (kranok flames, feathers, pendants: they carry plate coordinates)"""
    fu, fv = pt.ex.get('fu'), pt.ex.get('fv')
    return (np.abs(fu) + np.abs(fv) > 1e-4) if fu is not None else np.zeros(pt.n, bool)


def chased(pt, cell=0.05):
    """engraving masks (cut lines, burnished ridges). Carved plates (fu across, fv along) get a kranok's mid-rib and
    flame barbs raking back from it in chevrons; every other surface a running vine (lai) of S-stems and curls."""
    fu, fv = pt.ex.get('fu'), pt.ex.get('fv')
    plate = (np.abs(fu) + np.abs(fv) > 1e-4) if fu is not None else np.zeros(pt.n, bool)
    cut = np.zeros(pt.n, bool); rib = np.zeros(pt.n, bool)
    if plate.any():
        au = np.abs(fu); ch = (fv * 7.0 - au * 2.6) % 1.0
        cut |= plate & (((ch < 0.13) & (au > 0.12) & (au < 0.78)) | ((np.abs(au - 0.09) < 0.035) & (fv > 0.06) & (fv < 0.9)))
        rib |= plate & (au < 0.05) & (fv > 0.08) & (fv < 0.92)
    u, v, ax = triplanar(pt.P, pt.N, 1.0 / cell); fx = u - np.floor(u); fy = v - np.floor(v); odd = (np.floor(u) % 2) * 2 - 1
    stem = np.abs(fy - 0.5 - 0.22 * np.sin(fx * TAU) * odd) < 0.06
    cx = fx - 0.5; cy = fy - 0.5 + 0.2 * odd; r = np.hypot(cx * 1.2, cy); th = np.arctan2(cy, cx)
    curl = (np.abs(r - (0.1 + 0.035 * (th + math.pi))) < 0.035) & (r < 0.3)
    cut |= ~plate & (stem | curl) & (pt.wear < 0.5)
    return cut, rib


def prajam(u, v, cell):
    """the prajam-yam lattice: a four-petalled flower in every diamond; returns (petal, centre, rim, line) masks"""
    a = (u + v) / cell; b = (u - v) / cell; fa = a - np.floor(a) - 0.5; fb = b - np.floor(b) - 0.5
    x = (fa + fb) * 0.7071; y = (fa - fb) * 0.7071; r = np.hypot(x, y); th = np.arctan2(y, x)
    pr = 0.36 * np.abs(np.cos(2 * th)) ** 0.9 + 0.05; petal = r < pr; rim = (r < pr + 0.06) & ~petal; centre = r < 0.075
    line = (np.abs(fa) > 0.465) | (np.abs(fb) > 0.465)
    return petal, centre, rim, line


def lacquer_lai(pt, sel, base=LACQ_BLK, motif=GOLD, cell=0.07, dot=None, rough=0.42):
    """black (or red) lacquer inlaid with gold prajam-yam flowers and a gold lattice"""
    u, v, ax = triplanar(pt.P, pt.N, 1.0); petal, centre, rim, line = prajam(u, v, cell)
    Lb = pt.base_L(k_ao=0.5) + pt.wear * 0.2; worn = (pt.wear > 0.4) & (fbm(pt.P * 18.0, 2, 2.0) > 0.6)
    if dot is not None: pt.put(sel & centre, dot, 0.55 + (pt.light - 0.5), rough=0.2)
    pt.put(sel & (petal | line) & ~worn, motif, Lb + 0.12 + petal * 0.08, rough=0.32, metal=0.9)
    pt.put(sel & rim, motif, Lb - 0.22, rough=0.35, metal=0.8)
    return pt.put(sel, base, Lb + (vnoise(pt.P * 40.0, 4.0) - 0.5) * 0.12, rough=rough)


def pearl_inlay(pt, sel, cell=0.022, gap=LACQ_BLK):
    """mother-of-pearl shards set in black lacquer: per-shard pastel sheen that shifts with the facing"""
    u, v, ax = triplanar(pt.P, pt.N, 1.0 / cell); f1, f2, h, cu, cv = cells2(u, v, 0.9, 11.0); g = (f2 - f1) < 0.11
    pt.put(sel & g, gap, pt.base_L(k_ao=0.5) - 0.1, rough=0.4)
    sheen = 0.5 + 0.5 * np.sin((pt.N[:, 0] * 2.1 + pt.N[:, 1] * 1.3 + pt.N[:, 2] * 0.7) * 3.0 + h * 9.0)
    L = pt.base_L(k_ao=0.45) + 0.12 + (sheen - 0.5) * 0.4 + (f1 < 0.25) * 0.08
    for k in range(4): pt.put(sel & (np.floor(h * 4) == k), PEARL[k], L, rough=0.18, metal=0.15)
    return sel


def glass_mosaic(pt, sel, colors=('green', 'green', 'blue', 'mirror'), w=0.02, h=0.014, mortar=GOLD_DIM):
    """kriang: little rectangles of coloured glass and mirror set in gilded mortar, offset in rows (sizes are kept to at
    least ~4 texels a tessera at 1024: a calm, readable mosaic, never glitter noise)"""
    w, h = max(w, 0.016), max(h, 0.012)
    u, v, ax = triplanar(pt.P, pt.N, 1.0); row = np.floor(v / h); uu = u / w + (row % 2) * 0.5; col = np.floor(uu)
    fu = uu - col; fv = v / h - row; m = (fu < 0.14) | (fv < 0.18); hid = _h3(col, row, ax.astype(float), 21.0)
    pt.put(sel & m, mortar, pt.base_L(k_ao=0.6) + pt.wear * 0.2, rough=0.4, metal=0.8)
    L = pt.base_L(k_ao=0.5) + (fv - 0.5) * 0.22 + (fu < 0.35) * (fv > 0.6) * 0.25 + (hid - 0.5) * 0.18
    L = L + (fv > 0.84) * 0.16 - (fu > 0.88) * 0.16  # each tessera bevelled: a lit top edge, a shadowed side
    glint = sel & ~m & (hid > 0.93) & (fu < 0.42) & (fv > 0.62)
    pt.put(glint, GLASS['white'], 0.95, rough=0.05, metal=0.2)
    k = np.floor(hid * len(colors)).astype(int)
    for i, c in enumerate(colors):
        pt.put(sel & (k == i), GLASS[c], L, rough=0.12, metal=0.55 if c == 'mirror' else 0.05)
    return sel


def brocade(pt, sel, R, thread=GOLD, cell=0.06, weave=0.04, stripe_axis=None, stripes=None):
    """woven silk: a twill grain at texel scale, a gold-thread lozenge brocade, optional hem stripes (stripes: list of
    (lo, hi) along stripe_axis in metres)"""
    P = pt.P; u, v, ax = triplanar(P, pt.N, 1.0)
    tw = ((pt.tx + pt.ty) % 4 < 2) * 1.0; L = pt.base_L(k_ao=0.6) + (tw - 0.5) * weave + (fbm(P * 9.0, 2, 8.0) - 0.5) * 0.14
    petal, centre, rim, line = prajam(u, v, cell * 1.8)  # big calm flowers: the silk stays the dominant colour
    line = line & ((pt.tx + pt.ty) % 2 == 0)  # the lattice is a couched thread: dotted, quiet
    loz = petal | line
    if stripes is not None:
        z = P[:, stripe_axis]; band = np.zeros(len(z), bool)
        for lo, hi in stripes: band |= (z > lo) & (z < hi)
        pt.put(sel & band, thread, L + 0.1, rough=0.35, metal=0.8)
    pt.put(sel & centre, GLASS['red'], L + 0.1, rough=0.2)
    pt.put(sel & rim, R, L - 0.2, rough=0.8)
    pt.put(sel & loz, thread, L + 0.05 + petal * 0.06, rough=0.38, metal=0.75)
    return pt.put(sel, R, L, rough=0.75)


def skin(pt, sel, R, age=0.7, pores=True):
    """demon hide: muscle light, low mottling, creased wrinkles in the hollows, warts and old scars"""
    P = pt.P; m = fbm(P * 5.0, 3, 1.0) - 0.5; L = pt.base_L(k_ao=0.85) + m * 0.16 * age + pt.wear * 0.12
    wr = np.sin(P[:, 2] * 140 + vnoise(P * np.array([14, 14, 4]), 2.0) * 7 + P[:, 0] * 30) > 0.84; L -= wr * np.clip((1 - pt.ao) * 3 + 0.2, 0, 1) * 0.16 * age
    if pores:  # pores in small clusters (3-4 texel freckles), not single-texel salt
        f1, f2, hh, cu, cv = cells2(*triplanar(P, pt.N, 1 / 0.018)[:2], 1.0, 4.0); L -= ((f1 < 0.18) & (hh > 0.7)) * 0.07
    f1, f2, h, cu, cv = cells2(*triplanar(P, pt.N, 1 / 0.22)[:2], 1.0, 9.0); scar = (np.abs(f2 - f1) < 0.03) & (h > 0.7); L += scar * 0.12 * age
    return pt.put(sel, R, L, rough=0.7)


def ivory(pt, sel, axis_z=None, R=IVORY):
    P = pt.P; rings = np.sin((P[:, 2] if axis_z is None else axis_z) * 160) > 0.7
    L = pt.base_L(k_ao=0.9) + 0.08 + pt.wear * 0.2 - rings * 0.06 + (vnoise(P * 50, 3.0) - 0.5) * 0.08
    return pt.put(sel, R, L, rough=0.45)


def scales(pt, sel, s, arc, R, rim=GOLD, h=0.034, w=0.04, belly=None, belly_R=None, chip=0.02):
    """overlapping serpent scales in body coordinates (s along the body, arc around it): each scale's free edge is
    rounded and lit, a dark crescent where it overlaps the next, a gold rim on a few rows, chipped scales"""
    row = np.floor(s / h); cu = arc / w + (row % 2) * 0.5; col = np.floor(cu); x = cu - col - 0.5; y = s / h - row
    edge = 0.92 - 1.6 * x * x; inside = y < edge; d = edge - y
    hid = _h3(col, row, 0.0, 5.0)
    L = pt.base_L(k_ao=0.75) + np.where(inside, (0.5 - np.abs(x)) * 0.25 + y * 0.25 + (d < 0.12) * 0.12, -0.3) + (hid - 0.5) * 0.12
    if belly is not None and belly_R is not None:
        bel = belly & sel; bl = np.floor(s / (h * 1.6)); by = s / (h * 1.6) - bl
        pt.put(bel & (by > 0.82), belly_R, pt.base_L() - 0.25, rough=0.5); pt.put(bel, belly_R, pt.base_L(k_ao=0.6) + by * 0.25 + pt.wear * 0.15, rough=0.45, metal=0.3)
    ch = (hid > 1 - chip) & inside
    pt.put(sel & ch, R, L - 0.2, rough=0.8)
    pt.put(sel & inside & (d < 0.055), R, L - 0.34, rough=0.5)  # the inked free edge
    pt.put(sel & inside & (row % 3 == 0) & (np.hypot(x * 1.4, y - 0.3) < 0.1), rim, L + 0.2, rough=0.3, metal=0.85)
    L = L + inside * (np.abs(x) < 0.06) * (y > 0.25) * 0.1
    pt.put(sel & inside & (d < 0.1) & (row % 3 == 0), rim, L + 0.15, rough=0.3, metal=0.85)
    return pt.put(sel, R, L, rough=0.38, metal=0.08)


def feathers(pt, sel, fu, fv, R, tip=None, shaft=None, barb=34.0):
    """a feather card: the rachis down its middle, barbs raking out at an angle, a darker tip band, ragged vanes"""
    x = fu; y = fv; ph = (y * barb / TAU * 0.6 + np.abs(x) * barb / TAU * 0.9) % 1.0; bar = ph < 0.42
    L = pt.base_L(k_ao=0.5) + 0.05 + bar * 0.07 - (ph > 0.86) * 0.08 - np.abs(x) * 0.26 + (x > 0) * 0.05 + (vnoise(pt.P * 22, 6.0) - 0.5) * 0.04
    rag = (np.abs(x) > 0.45) & (vnoise(pt.P * 40, 2.0) > 0.72); L -= rag * 0.18
    L += (y < 0.16) * 0.1  # the downy base
    if shaft is not None: pt.put(sel & (np.abs(x) < 0.045) & (y < 0.9), shaft, L + 0.14 - y * 0.1, rough=0.5)
    if tip is not None:
        pt.put(sel & (y > 0.74) & (y < 0.79), R, L - 0.35, rough=0.7)  # the dark bar before the tip
        pt.put(sel & (y > 0.79), tip, L + (np.abs(x) > 0.6) * 0.1, rough=0.6)
    return pt.put(sel, R, L, rough=0.75)


def plumage(pt, sel, R, tip=None, size=0.03):
    """small body feathers on the remeshed skin (triplanar rows of overlapping rounded feathers)"""
    u, v, ax = triplanar(pt.P, pt.N, 1.0 / size); row = np.floor(v); cu = u + (row % 2) * 0.5; col = np.floor(cu); x = cu - col - 0.5; y = v - row
    edge = 0.2 + 1.5 * x * x; ins = y > edge; L = pt.base_L(k_ao=0.7) + np.where(ins, (1 - y) * 0.2, -0.25) + (_h3(col, row, ax * 1.0, 8.0) - 0.5) * 0.12
    if tip is not None: pt.put(sel & ins & (y < edge + 0.18), tip, L + 0.05, rough=0.7)
    return pt.put(sel, R, L, rough=0.8)


def fur(pt, sel, R, size=0.026, stretch=2.4):
    """clumped fur drawn like a pixel artist would: locks that flow down the body, each lit along its upper edge and
    shaded into a dark parting at its tip, a few lighter guard hairs; tone changes in clusters, never texel salt"""
    P = pt.P; u, v, ax = triplanar(P, pt.N, 1.0 / size); Y = P[:, 2] / (size * stretch)
    f1, f2, h, cu, cv = cells2(u, Y, 0.9, 3.0)
    dy = np.clip((Y - cv) * 0.9 + 0.5, 0, 1)  # 0 at the lock's root (top), 1 at its tip (bottom)
    # the form is carried by the light and broad painted patches; the locks only whisper (no scale / pine-cone read)
    L = pt.base_L(k_ao=0.85) + (0.5 - dy) * 0.13 + (h - 0.5) * 0.07 + (fbm(P * 2.5, 2, 1.0) - 0.5) * 0.22
    part = (f2 - f1) < 0.055
    strand = ((u - cu) * 3.0 + h * 5.0) % 1.0 < 0.16
    L = L - part * 0.13 - strand * 0.06 - (dy > 0.88) * 0.05
    guard = (np.abs(u - cu) < 0.06) & (dy < 0.5) & (h > 0.65)
    pt.put(sel & guard & ~part, R, L + 0.12, rough=0.85, dither=0.4)
    return pt.put(sel, R, L, rough=0.9, dither=0.5)


def scutes(pt, sel, s, arc, R, rim=None, h=0.03, front=None):
    """a bird's shank: broad transverse plates (scutella) stacked down the front, small reticulate scales behind; s is
    the length along the leg, arc the signed distance round it (0 = the front)"""
    fr = np.abs(arc) < (0.6 if front is None else front)
    row = np.floor(s / h); fv = s / h - row
    L = pt.base_L(k_ao=0.8) + (1 - fv) * 0.22 - (fv > 0.85) * 0.22 + (_h3(row, 0.0, 0.0, 9.0) - 0.5) * 0.08 - np.abs(arc) * 0.15
    if rim is not None: pt.put(sel & fr & (fv < 0.12), rim, L + 0.12, rough=0.4, metal=0.5)
    pt.put(sel & fr, R, L, rough=0.45, dither=0.5)
    f1, f2, hh, cu, cv = cells2(arc / (h * 0.45), s / (h * 0.45), 0.8, 12.0)
    Lb = pt.base_L(k_ao=0.8) + (0.5 - f1) * 0.3 - ((f2 - f1) < 0.12) * 0.25
    return pt.put(sel, R, Lb, rough=0.55, dither=0.5)


def eye(pt, sel, c, fwd, iris, pupil_r=0.32, iris_r=0.72, sclera=None, slit=False, glow=0.0):
    """an eyeball (a separate part): sclera, a fibred iris with a dark limbal ring, the pupil, a wet glint"""
    d = pt.P - np.array(c); f = np.array(fwd) / np.linalg.norm(fwd); up = np.array([0, 0, 1.0]); x = np.cross(up, f); x /= np.linalg.norm(x); y = np.cross(f, x)
    lx, ly, lz = d @ x, d @ y, d @ f; r = np.hypot(lx, ly) / (np.linalg.norm(d, axis=1) + 1e-9)
    glint = (np.hypot(lx / (np.abs(lz) + 1e-3) - 0.25, ly / (np.abs(lz) + 1e-3) - 0.28) < 0.12) & (lz > 0)
    pt.put(sel & glint, ramp('#fffaf0'), 1.0, rough=0.05)
    pup = (np.abs(lx / (np.abs(lz) + 1e-6)) < 0.08) & (r < iris_r * 0.9) if slit else r < pupil_r
    pt.put(sel & pup & (lz > 0), ramp('#050306', '#0e0810'), 0.3, rough=0.05)
    em = None
    if glow > 0: em = np.tile(iris[-2] * glow, (pt.n, 1))
    pt.put(sel & (r < iris_r) & (lz > 0), iris, 0.62 - r * 0.45 + (np.sin(np.arctan2(ly, lx) * 18) > 0.5) * 0.08 - (r > iris_r - 0.1) * 0.25, rough=0.1, em=em)
    return pt.put(sel, sclera if sclera is not None else ramp('#4a3a30', '#9a8a70', '#d8ccb0', '#f2ead6'), 0.7 - (1 - pt.ao) * 0.8 - r * 0.1, rough=0.15)


def mouth(pt, sel):
    return pt.put(sel, ramp('#1a0408', '#3a0a10', '#62141a', '#8a2228', '#b04040'), pt.base_L(k_ao=1.0), rough=0.3)


def shank(pt, sel, an, to, R, rim=None, h=0.02, r=0.034):
    """paint a bird's tarsus from ankle an to toes to with scutes: (s, arc) measured round the bone, 0 = the front"""
    P = pt.P; a = np.array(tuple(an)); b = np.array(tuple(to)); ab = b - a; L = np.linalg.norm(ab); ax = ab / max(L, 1e-9)
    t = (P - a) @ ax; q = P - a - t[:, None] * ax
    fwd = np.array([0.0, -1.0, 0.0]); fwd = fwd - ax * (fwd @ ax); fwd /= np.linalg.norm(fwd); side = np.cross(ax, fwd)
    ang = np.arctan2(q @ side, q @ fwd)
    return scutes(pt, sel, t, ang * r, R, rim=rim, h=h, front=1.1 * r)


# ================================================================ the new Himmapan bestiary (2026-12-16)
def chitin(pt, sel, ramps, sheen_axis=(0.3, -0.6, 0.75), pits=0.012, striae=None, rough=0.22):
    """jewel-beetle chitin (the wing cases Thai craftsmen inlay): the hue walks through `ramps` with the facing (green ->
    blue -> gold), fine punctate pits in clusters, optional striae (longitudinal ridges: (axis coord, spacing)), lit rims"""
    a = np.array(sheen_axis); a = a / np.linalg.norm(a); f = pt.N @ a
    band = np.clip(((f + 1) * 0.5 * len(ramps)).astype(int), 0, len(ramps) - 1)
    L = pt.base_L(k_ao=0.7) + pt.wear * 0.35 + (f * 0.18)
    u, v, ax = triplanar(pt.P, pt.N, 1.0 / pits); f1, f2, h, cu, cv = cells2(u, v, 0.8, 31.0)
    pit = (f1 < 0.2) & (h > 0.45)
    if striae is not None:
        c, sp = striae; ph = (c / sp) % 1.0; L = L + (ph < 0.18) * 0.12 - ((ph > 0.5) & (ph < 0.62)) * 0.16
    for k, R in enumerate(ramps):
        m = sel & (band == k)
        pt.put(m & pit, R, L - 0.22, rough=rough + 0.2, metal=0.6)
        pt.put(m, R, L, rough=rough, metal=0.75)
    return sel


def gore(pt, sel, s=None, R=None, wet=True):
    """raw viscera: ring-creased gut (s = length along it), glossy wet highlights, blue-black veins, darker clotted hollows"""
    R = R if R is not None else ramp('#1a0206', '#3a060c', '#620c14', '#8e1a20', '#b83434', '#d86058', '#f09a88')
    P = pt.P; L = pt.base_L(k_ao=1.0) + (fbm(P * 9.0, 2, 3.0) - 0.5) * 0.18 + pt.wear * 0.18
    if s is not None: ring = (s / 0.035) % 1.0; L = L - (ring < 0.16) * 0.22 + ((ring > 0.3) & (ring < 0.6)) * 0.06
    vein = np.abs(fbm(P * np.array([7.0, 7.0, 3.0]), 3, 9.0) - 0.5) < 0.018
    pt.put(sel & vein, ramp('#10060e', '#241030', '#3c1a46'), L + 0.2, rough=0.3)
    if wet:
        hi = (pt.N[:, 2] > 0.55) & (pt.wear > 0.15) & (vnoise(P * 30, 5.0) > 0.55)
        pt.put(sel & hi, ramp('#f8c8b8', '#fff0e8'), 0.6 + pt.wear * 0.4, rough=0.05)
    return pt.put(sel, R, L, rough=0.18 if wet else 0.5)


def hair(pt, sel, R, axis=(0, 0, 1), k=60.0, sheen=None):
    """long hair: strands running along `axis` (partings every few texels, never salt), a lit sheen band, dark roots"""
    P = pt.P; a = np.array(axis, float); a /= np.linalg.norm(a); side = np.cross(pt.N, a); side /= (np.linalg.norm(side, axis=1, keepdims=True) + 1e-9)
    w = (P * side).sum(1) * k + fbm(P * np.array([6, 6, 1.5]), 2, 4.0) * 5.0; st = w % 1.0
    along = P @ a
    L = pt.base_L(k_ao=0.9) - (st < 0.18) * 0.18 + (np.abs(st - 0.6) < 0.12) * 0.08
    if sheen is not None: L = L + (np.abs((along - sheen[0]) % sheen[1] - sheen[1] * 0.5) < sheen[1] * 0.08) * 0.18
    return pt.put(sel, R, L, rough=0.55, dither=0.4)


def osteoderms(pt, sel, s, arc, R, h=0.07, w=0.06, belly=None, belly_R=None, flank=0.55):
    """crocodile hide: keeled square back scutes in rows (s along the body, arc round it, 0 = the spine), small round
    tubercles on the flanks, broad rectangular belly plates; every scute's keel lit, its seams inked"""
    row = np.floor(s / h); fv = s / h - row; cu = arc / w + (row % 2) * 0.0; col = np.floor(cu); fu = cu - col
    hid = _h3(col, row, 0.0, 17.0); back = np.abs(arc) < flank
    L = pt.base_L(k_ao=0.8) + (fv - 0.5) * 0.2 + (hid - 0.5) * 0.1
    seam = (fu < 0.1) | (fv < 0.12)
    keel = (np.abs(fu - 0.55) < 0.09) & (fv > 0.25)
    if belly is not None and belly_R is not None:
        bl = sel & belly; br = np.floor(s / (h * 0.7)); bv = s / (h * 0.7) - br
        pt.put(bl & (bv < 0.12), belly_R, pt.base_L() - 0.3, rough=0.6); pt.put(bl, belly_R, pt.base_L(k_ao=0.6) + bv * 0.2 + pt.wear * 0.15, rough=0.55)
    pt.put(sel & back & seam, R, L - 0.35, rough=0.7)
    pt.put(sel & back & keel, R, L + 0.2 + pt.wear * 0.2, rough=0.45)
    pt.put(sel & back, R, L, rough=0.6)
    f1, f2, hh, cu2, cv2 = cells2(arc / (h * 0.35), s / (h * 0.35), 0.85, 23.0)
    Lf = pt.base_L(k_ao=0.8) + (0.4 - f1) * 0.35 - ((f2 - f1) < 0.1) * 0.25
    return pt.put(sel, R, Lf, rough=0.65, dither=0.5)


def wrinkled(pt, sel, R, s=None, ring=0.028, age=1.0):
    """elephant hide: deep cross-hatched creases (rings round a trunk when `s` runs along it), plates of thick skin
    between them lit on their upper edges, a few warts; muted, never noisy"""
    P = pt.P; L = pt.base_L(k_ao=0.85) + (fbm(P * 4.0, 2, 6.0) - 0.5) * 0.14 + pt.wear * 0.12
    u, v, ax = triplanar(P, pt.N, 1.0 / 0.05); f1, f2, h, cu, cv = cells2(u, v * 1.6, 0.9, 13.0)
    L = L - ((f2 - f1) < 0.09) * 0.2 * age + (f1 < 0.25) * 0.05
    if s is not None:
        rr = (s / ring) % 1.0; L = L - (rr < 0.2) * 0.22 * age + ((rr > 0.25) & (rr < 0.45)) * 0.07
    return pt.put(sel, R, L, rough=0.85)


def jewels(pt, sel, colors=('red', 'green', 'blue'), seed=8.0):
    """cabochons of temple glass set in gilt: one colour per stone, a lit dome and a hot glint, dark at the setting"""
    pick = vnoise(pt.P * 7.0, seed); k = np.minimum((pick * 1.6 * len(colors)).astype(int) % len(colors), len(colors) - 1)
    L = 0.32 + pt.wear * 0.4 + (pt.N[:, 2] > 0.55) * 0.28 - (1 - pt.ao) * 0.5
    for i, c in enumerate(colors): pt.put(sel & (k == i), GLASS[c], L, rough=0.06, metal=0.1)
    return sel


def pendants(K, place_fn, n, size, bone, part, spread=1.0, outline=None):
    """a fringe of n leaf pendants hanging from a curve: place_fn(t) -> (origin, across, down) for t in 0..1"""
    out = []
    for i in range(n):
        t = i / max(1, n - 1); o, xa, dn = place_fn(t)
        sz = size * (1 - 0.25 * abs(t - 0.5) * 2 * spread)
        out.append(K.plate('pendant', outline(sz) if outline else K.leaf_outline(sz, sz * 0.42, 7), 0.01, inset=0.3, relief=0.5, part=part, bone=bone,
                           place=K.placer(o, xa, dn, bend=0.0, bow=-0.8)))
    return out
