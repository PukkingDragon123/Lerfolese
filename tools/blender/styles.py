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


def gold_leaf(pt, sel, sheet=0.034, wear=0.6, under=LACQ_RED, R=GOLD, rough=0.32, metal=0.92, sparkle=True):
    """gold leaf laid in square sheets over red lacquer: sheet seams, burnished edges, lacquer showing through the
    worn highs, grime in the hollows, a few hot sparkle texels"""
    P, N = pt.P, pt.N; u, v, ax = triplanar(P, N, 1.0 / sheet)
    sid = _h3(np.floor(u), np.floor(v), ax.astype(float), 3.0); seam = edge_lines(u, v, 0.07)
    L = pt.base_L(k_ao=0.7) + pt.wear * 0.32 + (sid - 0.5) * 0.12 - seam * 0.07 + (vnoise(P * 18.0, 1.0) - 0.5) * 0.06
    n2 = fbm(P * 14.0, 2, 5.0); worn = (pt.wear * wear > 0.35) & (n2 > 0.6)
    dirt = (pt.grime > 0.45) & (n2 < 0.62)
    pt.put(sel & dirt, GRIME, 0.4 + n2 - pt.grime * 0.6, rough=0.9)
    pt.put(sel & worn, under, 0.45 + (pt.light - 0.5) + n2 * 0.3 - (1 - pt.ao) * 0.5, rough=0.55)
    if sparkle:
        sp = (_h3(pt.tx.astype(float), pt.ty.astype(float), 7.0) > 0.985) & (pt.ao > 0.8)
        pt.put(sel & sp, R, 1.0, rough=0.2, metal=metal)
    return pt.put(sel, R, L, rough=rough, metal=metal)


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
    """kriang: little rectangles of coloured glass and mirror set in gilded mortar, offset in rows"""
    u, v, ax = triplanar(pt.P, pt.N, 1.0); row = np.floor(v / h); uu = u / w + (row % 2) * 0.5; col = np.floor(uu)
    fu = uu - col; fv = v / h - row; m = (fu < 0.14) | (fv < 0.18); hid = _h3(col, row, ax.astype(float), 21.0)
    pt.put(sel & m, mortar, pt.base_L(k_ao=0.6) + pt.wear * 0.2, rough=0.4, metal=0.8)
    L = pt.base_L(k_ao=0.5) + (fv - 0.5) * 0.22 + (fu < 0.35) * (fv > 0.6) * 0.25 + (hid - 0.5) * 0.18
    k = np.floor(hid * len(colors)).astype(int)
    for i, c in enumerate(colors):
        pt.put(sel & (k == i), GLASS[c], L, rough=0.12, metal=0.55 if c == 'mirror' else 0.05)
    return sel


def brocade(pt, sel, R, thread=GOLD, cell=0.06, weave=0.04, stripe_axis=None, stripes=None):
    """woven silk: a twill grain at texel scale, a gold-thread lozenge brocade, optional hem stripes (stripes: list of
    (lo, hi) along stripe_axis in metres)"""
    P = pt.P; u, v, ax = triplanar(P, pt.N, 1.0)
    tw = ((pt.tx + pt.ty) % 4 < 2) * 1.0; L = pt.base_L(k_ao=0.6) + (tw - 0.5) * weave + (fbm(P * 9.0, 2, 8.0) - 0.5) * 0.14
    a = (u + v) / cell; b = (u - v) / cell; fa = np.abs(a - np.floor(a) - 0.5); fb = np.abs(b - np.floor(b) - 0.5)
    loz = (np.abs(fa + fb - 0.34) < 0.05) | ((fa + fb) < 0.09)
    if stripes is not None:
        z = P[:, stripe_axis]; band = np.zeros(len(z), bool)
        for lo, hi in stripes: band |= (z > lo) & (z < hi)
        pt.put(sel & band, thread, L + 0.1, rough=0.35, metal=0.8)
    pt.put(sel & loz, thread, L + 0.05, rough=0.38, metal=0.75)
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


def scales(pt, sel, s, arc, R, rim=GOLD, h=0.034, w=0.04, belly=None, belly_R=None, chip=0.06):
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
    pt.put(sel & ch, GRIME, 0.3 + y * 0.6, rough=0.9)
    pt.put(sel & inside & (d < 0.1) & (row % 3 == 0), rim, L + 0.15, rough=0.3, metal=0.85)
    return pt.put(sel, R, L, rough=0.38, metal=0.08)


def feathers(pt, sel, fu, fv, R, tip=None, shaft=None, barb=34.0):
    """a feather card: the rachis down its middle, barbs raking out at an angle, a darker tip band, ragged vanes"""
    x = fu; y = fv; side = np.sign(x); bar = np.sin((y * 0.6 + np.abs(x) * 1.0) * barb) > 0.35
    L = pt.base_L(k_ao=0.5) + 0.05 + bar * 0.08 - np.abs(x) * 0.3 + (vnoise(pt.P * 22, 6.0) - 0.5) * 0.06
    rag = (np.abs(x) > 0.3) & (vnoise(pt.P * 40, 2.0) > 0.7); L -= rag * 0.15
    if shaft is not None: pt.put(sel & (np.abs(x) < 0.04), shaft, L + 0.12, rough=0.5)
    if tip is not None: pt.put(sel & (y > 0.78), tip, L, rough=0.6)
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


# ================================================================ the Greek act (Isaac, the satyr, the kobalos, the harpy,
# the wolf): woven wool and linen, lace, leather, human skin, hair, brass, horn, rusty iron, bronze
BRASS = ramp('#1e1206', '#3c260c', '#644214', '#8e6420', '#b88a30', '#dcb04a', '#f2d47c', '#fff0c0')
LINEN = ramp('#3e3628', '#625842', '#8a7e62', '#ac9f80', '#c6b99a', '#d8ccb0', '#e6dcc4')
VERDIGRIS = ramp('#0e1e18', '#1c3a2c', '#2e5a42', '#4a7e5a', '#72a27a')
RUST = ramp('#1a0a04', '#36160a', '#5a260e', '#7e3a14', '#a2561e', '#c27a34')


def wool(pt, sel, R, nap=0.12, twill=0.05, fold=0.16, scale=1.0, rough=0.88, worn=None):
    """fulled woollen broadcloth: a fine twill at texel scale, broad soft folds, the nap worn lighter and shinier on the
    edges (elbows, seams, the front edges), dust settled in the hollows. worn: an optional extra wear mask (0..1)."""
    P = pt.P; tw = (((pt.tx + pt.ty * 2) % 4) < 2) * 1.0
    L = pt.base_L(k_ao=0.8) + (tw - 0.5) * twill + (fbm(P * 7.0 / scale, 3, 2.0) - 0.5) * fold + (vnoise(P * 60.0, 5.0) - 0.5) * 0.05
    w = pt.wear if worn is None else np.maximum(pt.wear, worn); L = L + w * nap
    fleck = (_h3(pt.tx // 2 * 1.0, pt.ty // 2 * 1.0, 3.0) > 0.975)  # a few lighter fibre flecks, two texels wide
    pt.put(sel & fleck & (pt.ao > 0.6), R, L + 0.12, rough=rough, dither=0.4)
    return pt.put(sel, R, L, rough=np.where(w > 0.5, rough - 0.2, rough) if np.ndim(w) else rough, dither=0.6)


def linen(pt, sel, R, crease=0.12, rough=0.8):
    """linen: a plain weave, slubbed threads, soft creases that catch dark lines in the folds"""
    P = pt.P; wv = ((pt.tx + pt.ty) % 2) * 1.0; slub = (_h3(pt.tx // 3 * 1.0, pt.ty * 1.0, 6.0) > 0.92)
    n = fbm(P * 26.0, 2, 4.0); cr = np.abs(n - 0.5) < 0.03
    L = pt.base_L(k_ao=0.75) + (wv - 0.5) * 0.04 + slub * 0.05 - cr * crease + pt.wear * 0.1 + (fbm(P * 6, 2, 1.0) - 0.5) * 0.1
    return pt.put(sel, R, L, rough=rough, dither=0.5)


def lace(pt, sel, R, fu=None, fv=None, cell=0.011):
    """bobbin lace: an open mesh of round holes (dark, the shadow behind), scalloped flower motifs, a corded edge"""
    P = pt.P; u, v, ax = triplanar(P, pt.N, 1.0 / cell)
    f1, f2, h, cu, cv = cells2(u, v, 0.55, 17.0); hole = f1 < 0.16; cord = (f2 - f1) < 0.08
    L = pt.base_L(k_ao=0.6) + 0.16 + pt.wear * 0.1 + (h - 0.5) * 0.06
    pt.put(sel & hole, R, L - 0.26, rough=0.9, dither=0.25)
    pt.put(sel & cord, R, L + 0.1, rough=0.8, dither=0.25)
    return pt.put(sel, R, L, rough=0.85, dither=0.3)


def leather(pt, sel, R, grain=0.014, crease_z=None, polish=0.18, rough=0.55):
    """worked leather: a pebbled grain, creases across the bends (crease_z: list of heights), scuffed pale on the
    convex edges, a waxed polish highlight, dirt in the hollows"""
    P = pt.P; u, v, ax = triplanar(P, pt.N, 1.0 / grain); f1, f2, h, cu, cv = cells2(u, v, 0.9, 13.0)
    L = pt.base_L(k_ao=0.85) + (0.5 - f1) * 0.07 - ((f2 - f1) < 0.08) * 0.05 + (fbm(P * 5.0, 2, 3.0) - 0.5) * 0.14
    if crease_z:
        for zc in crease_z:
            ph = (P[:, 2] - zc) * 260 + vnoise(P * 30, 2.0) * 3.0; L -= ((np.abs(P[:, 2] - zc) < 0.03) & (np.sin(ph) > 0.75)) * 0.12
    scuff = (pt.wear > 0.45) & (fbm(P * 22.0, 2, 8.0) > 0.55); L = L + scuff * 0.22 + np.clip(pt.N[:, 2], 0, 1) * polish
    dirt = (pt.grime > 0.5) & (fbm(P * 15.0, 2, 1.0) > 0.5)
    pt.put(sel & dirt, GRIME, 0.5 + fbm(P * 15.0, 2, 1.0) - pt.grime * 0.5, rough=0.95)
    return pt.put(sel, R, L, rough=np.where(scuff, 0.8, rough), dither=0.55)


def human_skin(pt, sel, R, blush=None, Rb=None, k_ao=0.7, pores=0.012, dither=0.3):
    """living skin, painted: the form carried by soft light and warm occlusion, a faint mottle of colour, pores only as a
    whisper, and a blush ramp (Rb) where the mask blush (0..1) is up: cheeks, nose, ears, knuckles"""
    P = pt.P; m = fbm(P * 40.0, 2, 1.0) - 0.5
    L = pt.base_L(k_ao=k_ao) + m * 0.035 + pt.wear * 0.08 + (vnoise(P * 300.0, 3.0) - 0.5) * pores
    if blush is not None and Rb is not None:
        b = sel & (blush + (pt.bay - 0.5) * 0.2 > 0.5); pt.put(b, Rb, L, rough=0.6, dither=dither)
    return pt.put(sel, R, L, rough=0.62, dither=dither)


def hair(pt, sel, R, c, sheen=(0.45, 0.75), strand=60.0, clump=0.03, tip=None, tip_mask=None):
    """hair drawn in locks: strands run with the flow (round the head and down), clumps darker at their partings, a
    soft sheen band where the light rakes across (the halo), flyaway lighter strands; c = the head's centre"""
    P = pt.P; d = P - np.array(tuple(c)); az = np.arctan2(d[:, 0], -d[:, 1]); el = d[:, 2]
    u = az * 0.12 + vnoise(P * np.array([8, 8, 3.0]), 1.0) * 0.02; f1, f2, h, cu, cv = cells2(u / clump, el / (clump * 3.5), 0.9, 4.0)
    str_ = (np.sin(u * strand * 6.28 + h * 9.0) > 0.55) * 1.0
    nz = pt.N[:, 2]; band = np.exp(-((nz - sheen[0]) / 0.18) ** 2) * sheen[1]
    L = pt.base_L(k_ao=0.95) + (0.5 - f1) * 0.18 - ((f2 - f1) < 0.06) * 0.2 - str_ * 0.07 + band * 0.4 + (h - 0.5) * 0.08
    fly = (str_ < 0.5) & (_h3(np.floor(u * strand * 6.28), np.floor(el * 400), 2.0) > 0.93) & (band > 0.2)
    pt.put(sel & fly, R, L + 0.2, rough=0.5, dither=0.3)
    if tip is not None and tip_mask is not None: pt.put(sel & tip_mask, tip, L, rough=0.6, dither=0.5)
    return pt.put(sel, R, L, rough=0.55, dither=0.45)


def brass(pt, sel, R=BRASS, rough=0.3, metal=0.95, patina=0.0):
    """polished brass or gilt: a hot specular top, dark rims, burnished edges, verdigris in the hollows (patina)"""
    P = pt.P; L = 0.45 + pt.N[:, 2] * 0.3 - pt.N[:, 1] * 0.08 + pt.wear * 0.3 - (1 - pt.ao) * 0.6 + (vnoise(P * 90, 2.0) - 0.5) * 0.08
    if patina > 0: pt.put(sel & (pt.grime > 0.55 - patina * 0.3) & (fbm(P * 30, 2, 2.0) > 0.45), VERDIGRIS, 0.4 + fbm(P * 30, 2, 2.0) * 0.4, rough=0.8)
    hot = (_h3(pt.tx * 1.0, pt.ty * 1.0, 5.0) > 0.98) & (pt.N[:, 2] > 0.4)
    pt.put(sel & hot, R, 1.0, rough=0.15, metal=metal)
    return pt.put(sel, R, L, rough=rough, metal=metal, dither=0.5)


def horn(pt, sel, s, R, ring=0.012, streak=0.35, rough=0.5):
    """keratin horn: growth ridges round it (s = the length along the horn), long streaks, worn glossy on the tips"""
    P = pt.P; rg = np.sin(s / ring * 6.283 + vnoise(P * 40, 3.0) * 2.0); st = vnoise(P * np.array([60, 60, 8.0]), 7.0)
    L = pt.base_L(k_ao=0.8) + rg * 0.08 - (rg < -0.7) * 0.1 + (st - 0.5) * streak + pt.wear * 0.15
    return pt.put(sel, R, L, rough=rough, dither=0.5)


def iron(pt, sel, R, rust=0.5, rough=0.6):
    """forged iron: hammer facets, a dark scale, rust blooming orange in the hollows and pits, bright on worn edges"""
    P = pt.P; u, v, ax = triplanar(P, pt.N, 1 / 0.02); f1, f2, h, cu, cv = cells2(u, v, 0.9, 21.0)
    L = pt.base_L(k_ao=0.8) + (h - 0.5) * 0.12 + pt.wear * 0.4 - ((f2 - f1) < 0.06) * 0.06
    n = fbm(P * 18.0, 3, 6.0); r = (n + pt.grime * 0.5 > 1.05 - rust * 0.5)
    pt.put(sel & r, RUST, 0.3 + n * 0.6 - (1 - pt.ao) * 0.4, rough=0.95, dither=0.6)
    return pt.put(sel, R, L, rough=rough, metal=0.75, dither=0.5)


def bronze(pt, sel, R=None, patina=0.6):
    """cast bronze: warm metal, verdigris thick in the hollows and streaked down from them"""
    R = R if R is not None else ramp('#1a0e06', '#36200c', '#5a3814', '#80541e', '#a6722c', '#c89444', '#e2b864')
    return brass(pt, sel, R=R, rough=0.42, metal=0.85, patina=patina)
