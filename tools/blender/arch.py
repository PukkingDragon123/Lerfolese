# LERFOLESE - architecture kit for the Himmapan arena (tools/blender/arena.py): redented Khmer / Ayutthaya plans, stacked
# moulded tiers, block masonry, and the stone material styles (laterite, sandstone, brick under fallen lime stucco, moss,
# black lichen streaks). Same conventions as kit.py: Z up, the front faces -Y (glTF +Z, toward the battle camera).
import math
import numpy as np
import bmesh
from mathutils import Vector
import kit as K, paint as PA
from kit import V
from paint import ramp, vnoise, fbm, cells2, triplanar, _h3

TAU = math.pi * 2


# ------------------------------------------------------------------ plans and stacks
def redent(h, d, k, cx=0.0, cy=0.0):
    """a redented square (the Khmer plan): half-size h, k steps of d cut into every corner. CCW, 8 + 8k vertices"""
    q = [(h, 0.0), (h, h - k * d)]
    for i in range(1, k + 1): q += [(h - i * d, h - (k - i + 1) * d), (h - i * d, h - (k - i) * d)]
    out = []
    for r in range(4):
        c, s = math.cos(r * math.pi / 2), math.sin(r * math.pi / 2)
        out += [(cx + x * c - y * s, cy + x * s + y * c) for x, y in q]
    return out


def circle(r, n, rot=0.0):
    return [(math.cos(rot + i / n * TAU) * r, math.sin(rot + i / n * TAU) * r) for i in range(n)]


def stack(name, rings, part=0, cap0=True, cap1=True, jag=None):
    """rings: [(poly2d, z)] with equal vertex counts -> a closed moulded solid (side quads + n-gon caps).
    jag(x, y, z) -> dz roughens the top ring (a broken top)"""
    bm = bmesh.new(); R = []
    for i, (poly, z) in enumerate(rings):
        ring = []
        for x, y in poly:
            dz = jag(x, y, z) if (jag and i == len(rings) - 1) else 0.0
            ring.append(bm.verts.new((x, y, z + dz)))
        R.append(ring)
    n = len(R[0])
    for a, b in zip(R, R[1:]):
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if cap0: bm.faces.new(list(reversed(R[0])))
    if cap1: bm.faces.new(R[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return K.from_bm(name, bm, part)


def mould(base, prof, scale_d=True):
    """prof: [(scale, z)] applied to a polygon factory base(scale) -> rings for stack()"""
    return [(base(s), z) for s, z in prof]


def box(name, c, size, part=0, rot=0.0, tilt=(0.0, 0.0), bevel=0.0):
    """a block: centre c, size (sx, sy, sz), yawed by rot, tilted (rx, ry); bevel chamfers its edges"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel / max(1e-6, min(size)), segments=1, affect='EDGES', profile=0.5)
    from mathutils import Matrix, Euler
    M = Matrix.Translation(Vector(c)) @ Euler((tilt[0], tilt[1], rot)).to_matrix().to_4x4() @ Matrix.Diagonal((size[0], size[1], size[2], 1))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return K.from_bm(name, bm, part)


def jitter_verts(ob, amp, seed=1, zonly=False, above=None):
    """roughen a solid: every vertex nudged by a hashed offset (shared positions move together, no cracks)"""
    me = ob.data
    for v in me.vertices:
        if above is not None and v.co.z < above: continue
        h = [_h3(np.array([round(v.co.x * 97)]), np.array([round(v.co.y * 97)]), np.array([round(v.co.z * 97)]), seed + i)[0] - 0.5 for i in range(3)]
        if zonly: v.co.z += h[2] * amp * 2
        else: v.co += Vector(h) * amp * 2
    me.update()


def set_vattr(ob, name, val):
    """a per-vertex float (block identity, weathering) that paint.surface carries as an extra"""
    me = ob.data; a = me.attributes.get(name) or me.attributes.new(name, 'FLOAT', 'POINT'); a.data.foreach_set('value', [float(val)] * len(me.vertices)); return ob


def vattr(ob, name):
    me = ob.data; a = me.attributes.get(name)
    arr = np.zeros(len(me.vertices), np.float32)
    if a: a.data.foreach_get('value', arr)
    return arr


# ------------------------------------------------------------------ palettes (dark -> light; hue-shifted, cool shadows)
LATERITE = ramp('#1c1210', '#30201a', '#462e24', '#5c3e2e', '#72503a', '#886448', '#9e7a5c', '#b49474')
SANDSTONE = ramp('#1a181c', '#2c282c', '#403a3c', '#56504e', '#6c6460', '#827a72', '#988e84', '#aca296')
STUCCO = ramp('#1a1c22', '#2a2c32', '#3c3d42', '#505052', '#666462', '#7c7870', '#908a7e', '#a29c8c')
BRICK = ramp('#1c0e0e', '#2e1614', '#42201a', '#562c22', '#6a3a2c', '#7e4a38', '#925c48')
MOSS = ramp('#0e180e', '#182a16', '#223c1c', '#2e5022', '#3e6428', '#52782e', '#6a8c38', '#86a446')
LICHEN = ramp('#121418', '#1e2024', '#2c2e30')
ORANGE_LICHEN = ramp('#6a4a1e', '#94702c', '#b8963a')
DARK = ramp('#04040a', '#0a0a12', '#12121c', '#1c1a26')
BRONZE = ramp('#14100c', '#2a2016', '#46361e', '#66502a', '#8a6e36', '#ae9048', '#d2b464', '#ecd690')
VERDI = ramp('#12221e', '#1e3a32', '#2e5a4a', '#46806a', '#6aa48a')


def _streaks(pt, k=1.0):
    """black lichen runs: tall thin streaks under ledges on the vertical faces (Ayutthaya's soot-dark stucco)"""
    P = pt.P; vert = np.abs(pt.N[:, 2]) < 0.5
    s = vnoise(P * np.array([5.0, 5.0, 0.35]), 31.0) * 0.6 + vnoise(P * np.array([17.0, 17.0, 0.9]), 32.0) * 0.4
    return vert & (s > 0.7 - 0.12 * k)


def _moss_mask(pt, k=1.0, low=0.5):
    """moss: on up-facing ledges and in the damp hollows and near the ground, in clumped patches"""
    P = pt.P; up = pt.N[:, 2]; patch = fbm(P * 2.2, 3, 41.0)
    m = ((up > 0.55) & (patch > 0.74 - 0.12 * k)) | ((pt.grime > 0.5) & (patch > 0.64 - 0.08 * k)) | ((P[:, 2] < low) & (patch > 0.62 - 0.1 * k) & (up > -0.3))
    return m, patch


def moss(pt, sel, k=1.0, low=0.5):
    m, patch = _moss_mask(pt, k, low)
    tuft = vnoise(pt.P * 40.0, 43.0)
    L = pt.base_L(k_ao=0.6) + (patch - 0.6) * 0.8 + (tuft - 0.5) * 0.25 + pt.N[:, 2] * 0.12
    return pt.put(sel & m, MOSS, L, rough=0.95, dither=0.7)


def blocks(pt, sel, R, bw=0.55, bh=0.32, joint=0.022, pores=0.0, blk=None, mossk=1.0, streak=0.6, chip=0.08, rough=0.9, low=0.5, moss_on=True, lichen_k=0.13):
    """coursed ashlar: offset rows of blocks (per-block tone, a lit top lip and a shaded foot, chipped arrises), dark
    joints, laterite pores, moss on the ledges and the damp foot, black lichen streaks down the faces"""
    P = pt.P; N = pt.N; up = np.abs(N[:, 2]) > 0.7
    ax = np.abs(N[:, :2]).argmax(1); hz = np.where(ax == 0, P[:, 1], P[:, 0])
    u = np.where(up, P[:, 0], hz); v = np.where(up, P[:, 1], P[:, 2]); bhh = np.where(up, bw, bh)
    row = np.floor(v / bhh); uu = u / bw + (row % 2) * 0.5 + _h3(row, ax * 1.0, 0.0, 5.0) * 0.3; col = np.floor(uu)
    fu = uu - col; fv = v / bhh - row; jw = joint / bw; jv = joint / bhh
    hid = _h3(col, row, ax * 1.0 + up * 3.0, 7.0) if blk is None else blk
    jnt = (fu < jw) | (fv < jv)
    if moss_on: moss(pt, sel & ~(jnt & (fbm(P * 3.0, 2, 3.0) < 0.4)), mossk, low)
    lich = _streaks(pt, streak)
    L = pt.base_L(k_ao=0.7) + (hid - 0.5) * 0.18 + (fv > 1 - 2.5 * jv) * 0.09 - (fv < 2.5 * jv) * 0.06 + (fu < 2.5 * jw) * 0.04 + pt.wear * 0.15
    L += (fbm(P * 1.3, 2, 9.0) - 0.5) * 0.18
    if chip > 0:
        cc = ((np.minimum(fu, 1 - fu) < 0.12) & (np.minimum(fv, 1 - fv) < 0.18)) & (_h3(col, row, 2.0, 11.0) < chip * 4)
        pt.put(sel & cc & ~jnt, R, L - 0.28, rough=rough)
    if pores > 0:
        f1, f2, h, cu, cv = cells2(u / 0.035, v / 0.035, 1.0, 13.0); pore = (f1 < 0.22 + 0.1 * pores) & (h < pores)
        pt.put(sel & pore & ~jnt, R, L - 0.32, rough=rough)
        pt.put(sel & (f1 < 0.36) & (h < pores) & ~jnt & (cv < v / 0.035), R, L + 0.06, rough=rough)
    pt.put(sel & jnt, R, L - 0.36, rough=rough)
    pt.put(sel & lich, LICHEN, 0.5 + (pt.ao - 0.8), rough=rough, dither=0.6) if lichen_k > 0 else None
    if lichen_k > 0:
        dots = (fbm(P * 6.0, 2, 17.0) > 0.7) & (vnoise(P * 55.0, 19.0) > 0.55)
        pt.put(sel & dots, ORANGE_LICHEN, 0.5 + (pt.light - 0.5), rough=rough, dither=0.5)
    return pt.put(sel, R, L, rough=rough, dither=0.8)


def bricks(pt, sel, R=BRICK, bw=0.3, bh=0.085, joint=0.016):
    return blocks(pt, sel, R, bw=bw, bh=bh, joint=joint, chip=0.04, mossk=0.6, streak=0.4, lichen_k=0)


def stucco(pt, sel, keep=0.5, R=STUCCO, mossk=0.8, low=0.6):
    """lime stucco over brick: patches fallen away (a dark broken rim, a lit lip), the brick courses behind;
    soot-black lichen runs, moss on the ledges"""
    P = pt.P; n = fbm(P * 1.4, 3, 21.0) + (fbm(P * 5.0, 2, 22.0) - 0.5) * 0.35
    thr = 0.3 + keep * 0.45; on = n < thr; rim = on & (n > thr - 0.03)
    moss(pt, sel, mossk, low)
    bricks(pt, sel & ~on)
    lich = _streaks(pt, 1.8)
    L = pt.base_L(k_ao=0.8) + (fbm(P * 2.5, 2, 23.0) - 0.5) * 0.22 + pt.wear * 0.1
    pt.put(sel & rim, R, L - 0.35, rough=0.9)
    pt.put(sel & lich, LICHEN, 0.45 + (pt.ao - 0.8) + (n - 0.5) * 0.3, rough=0.95, dither=0.6)
    return pt.put(sel, R, L, rough=0.92, dither=0.8)


def carved(pt, sel, R=SANDSTONE, mossk=0.8, low=0.4):
    """a carved sandstone ornament: no coursing, the relief read by occlusion, worn lit arrises, moss in the hollows"""
    P = pt.P; moss(pt, sel, mossk, low)
    lich = _streaks(pt, 0.5)
    L = pt.base_L(k_ao=1.0) + pt.wear * 0.25 + (fbm(P * 3.0, 2, 27.0) - 0.5) * 0.2 + (pt.inner * 0.06)
    pt.put(sel & lich, LICHEN, 0.5 + (pt.ao - 0.8), rough=0.95, dither=0.6)
    return pt.put(sel, R, L, rough=0.88, dither=0.8)


def bronze(pt, sel):
    P = pt.P; ver = fbm(P * 6.0, 2, 33.0) > 0.58
    pt.put(sel & ver & (pt.ao < 0.92), VERDI, 0.5 + (pt.light - 0.5) + (pt.ao - 0.8), rough=0.7)
    return pt.put(sel, BRONZE, pt.base_L(k_ao=0.6) + pt.wear * 0.3, rough=0.4, metal=0.8)


def void(pt, sel):
    """a doorway's dark: deep shade with a faint cool floor bounce"""
    return pt.put(sel, DARK, 0.2 + np.clip(-pt.P[:, 2] * 0.0, 0, 0) + (pt.ao - 0.5) * 0.4, rough=1.0, dither=0.5)
