# THE HIMMAPAN ARENA (Act II): the temple ruins round the lotus pond where Act II's battles are fought. One .glb of
# static props (assets/models/thai/arena.glb), each a separate node with its own pixel-art atlas, placed by
# src/models/himmapan.js:
#   prang        the Khmer / Ayutthaya corn-cob tower: laterite terraces, a stuccoed brick cella with four porches and
#                real doorways, six redented tiers with kranok antefixes, a lotus-bud crown and a bronze trident
#   chedi        a bell chedi: laterite terraces, three round mouldings, the bell, the harmika, the ringed spire
#   chedi_ruin   a small broken stupa, half its bell fallen
#   stairs       a laterite stair between two naga balustrades whose seven-headed hoods rise at the foot
#   plinth       a lotus throne for the guardian statues (the game sets stone-cast yaksha / singha figures on it)
#   wall         a ruined laterite enclosure wall, block by block, its top broken away
#   pillar       an octagonal vihara pillar of brick, stucco half gone, broken off
#   lotus_pad / lotus_leaf / lotus_flower / lotus_bud   the pond's sacred lotus (instanced by the game)
#   flag_light / flag_dark   courtyard flagstones (sandstone / laterite: the boss court is laid like a chessboard)
#   blender -b --factory-startup --python tools/blender/arena.py [-- --preview --shots=<dir> --only=prang,chedi]
import sys, os, math, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy, bmesh
from mathutils import Vector, Matrix, Euler
import kit as K, paint as PA, styles as ST, arch as AR
from kit import V

A = K.args(); K.reset()
ONLY = next((x.split('=', 1)[1].split(',') for x in sys.argv if x.startswith('--only=')), None)
PART = {'laterite': 0, 'stucco': 1, 'sand': 2, 'bronze': 3, 'void': 4, 'brick': 5, 'pad': 6, 'petal': 7, 'pod': 8, 'stalk': 9, 'stamen': 10}
P_ = PART
DONE = []
rng = np.random.default_rng(7)

# a ground plane for the occlusion bakes (contact darkening at every foot)
gm = bpy.data.meshes.new('bakeground'); gm.from_pydata([(-40, -40, -0.002), (40, -40, -0.002), (40, 40, -0.002), (-40, 40, -0.002)], [], [(0, 1, 2, 3)]); GROUND = K.link(bpy.data.objects.new('bakeground', gm))


def finish(ob, name, size, paint, ao_dist=0.6):
    """texture one prop with its own atlas, then hide it from the following bakes"""
    ob.name = name; ob.data.name = name
    ex = {'blk': AR.vattr(ob, 'blk')} if ob.data.attributes.get('blk') else None
    PA.texture(ob, name, size, paint, extra=ex, ao_dist=ao_dist)
    ob.hide_render = True; DONE.append(ob); print(f'  {name}: {K.tri_count(ob)} tris'); return ob


def want(n): return ONLY is None or n in ONLY


def kran(name, at, xdir, ydir, L, W, curl=0.0, barbs=1, part=P_['sand'], thick=0.04, bend=0.0, bow=0.0):
    return K.plate(name, K.kranok_outline(L, W, curl, barbs, 9), thick, inset=0.28, relief=0.45, part=part, place=K.placer(at, xdir, ydir, bend=bend, bow=bow))


def side_dirs():
    """the four faces of a square plan: (outward, tangent) with the front (-Y) first"""
    return [(V(0, -1, 0), V(1, 0, 0)), (V(1, 0, 0), V(0, 1, 0)), (V(0, 1, 0), V(-1, 0, 0)), (V(-1, 0, 0), V(0, -1, 0))]


def paint_arch(pt, stucco_keep=0.5, lat_pores=0.55):
    ex = pt.ex; blk = ex.get('blk')
    AR.void(pt, pt.part == P_['void'])
    AR.bronze(pt, pt.part == P_['bronze'])
    AR.carved(pt, pt.part == P_['sand'])
    AR.stucco(pt, pt.part == P_['stucco'], keep=stucco_keep)
    AR.bricks(pt, pt.part == P_['brick'])
    lat = pt.part == P_['laterite']
    if blk is not None: AR.blocks(pt, lat & (blk > 0.01), AR.LATERITE, joint=0.0, blk=blk, pores=lat_pores, chip=0.0)
    AR.blocks(pt, lat, AR.LATERITE, bw=0.6, bh=0.34, pores=lat_pores)


# ================================================================ PRANG
def prang():
    parts = []; R3 = lambda h, d: (lambda s: AR.redent(h * s, d * s, 3))
    # three laterite terraces
    parts.append(AR.stack('t1', AR.mould(R3(4.4, 0.24), [(1.0, 0), (1.0, 0.72), (1.035, 0.78), (1.035, 0.92), (0.97, 0.97)]), P_['laterite']))
    parts.append(AR.stack('t2', AR.mould(R3(3.8, 0.21), [(1.0, 0.95), (1.0, 1.62), (1.035, 1.68), (1.035, 1.82), (0.97, 1.87)]), P_['laterite']))
    parts.append(AR.stack('t3', AR.mould(R3(3.2, 0.19), [(1.0, 1.85), (0.95, 1.95), (0.95, 2.28), (1.03, 2.36), (1.03, 2.48), (0.95, 2.58), (0.9, 2.62)]), P_['laterite']))
    # the cella
    parts.append(AR.stack('cella', AR.mould(R3(2.3, 0.16), [(1.12, 2.6), (1.12, 2.8), (1.0, 2.92), (1.0, 6.2), (1.07, 6.32), (1.12, 6.46), (1.12, 6.6), (1.0, 6.7)]), P_['stucco']))
    # four porches with real doorways, each crowned by three receding pediments with flame antefixes
    for k, (out, tan) in enumerate(side_dirs()):
        rot = math.atan2(out.y, out.x) + math.pi / 2  # local +Y -> outward? build in local frame then rotate
        M = Matrix.Rotation(math.atan2(-out.x, out.y) + math.pi, 4, 'Z')  # maps local -Y (front) to `out`
        loc = []
        d0 = 2.25; d1 = 3.05; w = 1.05
        jamb = 0.36
        for sx in (-1, 1):  # jambs
            loc.append(AR.box('jamb', (sx * (w - jamb / 2), -(d0 + d1) / 2, 4.0), (jamb, d1 - d0, 2.8), P_['stucco']))
        loc.append(AR.box('lintel', (0, -(d0 + d1) / 2, 5.0), (2 * w - 2 * jamb + 0.02, d1 - d0, 0.8), P_['sand']))
        loc.append(AR.box('door', (0, -d0 - 0.12, 3.95), (2 * w - 2 * jamb + 0.04, 0.12, 2.3), P_['void']))
        loc.append(AR.box('sill', (0, -(d0 + d1) / 2 - 0.05, 2.66), (2 * w + 0.15, d1 - d0 + 0.2, 0.14), P_['laterite']))
        loc.append(AR.box('cornice', (0, -(d0 + d1) / 2 - 0.04, 5.5), (2 * w + 0.22, d1 - d0 + 0.22, 0.2), P_['stucco']))
        for i in range(3):  # pediments
            gw = 2 * w + 0.1 - i * 0.42; gh = 1.05 - i * 0.14; z0 = 5.6 + i * 0.62; yy = -d1 + 0.12 + i * 0.28
            sh = [(-gw / 2, 0), (gw / 2, 0), (0.18, gh), (-0.18, gh)]
            bm = bmesh.new(); vs0 = [bm.verts.new((x, yy, z0 + y)) for x, y in sh]; vs1 = [bm.verts.new((x, yy + 0.5, z0 + y)) for x, y in sh]
            bm.faces.new(vs0[::-1]); bm.faces.new(vs1)
            for j in range(4): bm.faces.new((vs0[j], vs0[(j + 1) % 4], vs1[(j + 1) % 4], vs1[j]))
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces); loc.append(K.from_bm('ped', bm, P_['stucco']))
            # the gable's inner tympanum, a little recessed and carved
            ins = [(-gw / 2 + 0.22, 0.12), (gw / 2 - 0.22, 0.12), (0.08, gh - 0.16), (-0.08, gh - 0.16)]
            loc.append(K.plate('tymp', ins, 0.03, inset=0.3, relief=0.6, part=P_['sand'], place=K.placer(V(0, yy - 0.02, z0), V(1, 0, 0), V(0, 0, 1))))
            # flame finials: at the apex and the two eaves (the hang hong / chofa of the gable)
            loc.append(kran('apex', V(0, yy - 0.04, z0 + gh - 0.05), V(1, 0, 0), V(0, 0, 1), 0.55 - i * 0.07, 0.22, 0.08))
            for sx in (-1, 1): loc.append(kran('eave', V(sx * (gw / 2 - 0.05), yy - 0.04, z0 + 0.02), V(1, 0, 0), V(sx * 0.6, 0, 1), 0.36, 0.16, 0.12 * sx))
        for o in loc:
            o.data.transform(M)
        parts += loc
    # the corn-cob: six redented tiers, each swelling and pinching, with antefixes at the corners and the side middles
    z = 6.68; h = 2.12
    for i in range(6):
        th = 1.28 * 0.9 ** i; hh = h * (1 - (i / 6) ** 1.6 * 0.62); dd = 0.15 * hh / 2.1
        parts.append(AR.stack(f'tier{i}', AR.mould(lambda s, hh=hh, dd=dd: AR.redent(hh * s, dd * s, 3), [(1.0, z), (1.07, z + 0.12 * th), (1.07, z + 0.34 * th), (1.0, z + 0.74 * th), (0.9, z + 0.9 * th), (0.92, z + th)]), P_['stucco']))
        top = z + 0.36 * th; L = 0.62 * th
        for out, tan in side_dirs():
            p = out * hh * 1.07 + V(0, 0, top)
            parts.append(kran('fix', p, tan, out * 0.25 + V(0, 0, 1), L, L * 0.48, 0.1 * L))
            c = (out + tan) * (hh * 1.07 - 3 * dd * 1.07) + (out + tan).normalized() * 0.05 + V(0, 0, top)
            parts.append(kran('fixc', c, (tan - out).normalized(), (out + tan).normalized() * 0.3 + V(0, 0, 1), L * 0.92, L * 0.44, -0.1 * L))
        z += th
    zt = z
    parts.append(K.lathe('bud', [(0.62, zt - 0.02), (0.7, zt + 0.18), (0.66, zt + 0.42), (0.5, zt + 0.72), (0.3, zt + 0.98), (0.1, zt + 1.18), (0.0, zt + 1.24)], sides=12, part=P_['stucco'],
                         lobe=lambda th, i: 1 + 0.06 * abs(math.cos(th * 4))))
    zt += 1.18
    parts.append(K.tube('spike', [V(0, 0, zt - 0.1), V(0, 0, zt + 1.4)], 0.055, 0.02, sides=6, part=P_['bronze']))
    for s in (-1, 0, 1):
        if s == 0: continue
        parts.append(K.tube('prong', [V(0, 0, zt + 0.7), V(s * 0.2, 0, zt + 0.78), V(s * 0.24, 0, zt + 1.05)], 0.025, 0.012, sides=5, part=P_['bronze'], n=6))
    for k in range(3): parts.append(K.lathe('disc', [(0.0, zt + 0.25 + k * 0.17), (0.12 - k * 0.02, zt + 0.27 + k * 0.17), (0.0, zt + 0.32 + k * 0.17)], sides=8, part=P_['bronze']))
    ob = K.join(parts, 'prang')
    return finish(ob, 'prang', 1024, lambda pt: paint_arch(pt, 0.55), ao_dist=0.9)


# ================================================================ CHEDI
def chedi(name='chedi', ruin=False):
    parts = []; R2 = lambda h, d, k=2: (lambda s: AR.redent(h * s, d * s, k))
    sc = 0.62 if ruin else 1.0
    def S(prof): return [(a, b * sc) for a, b in prof]
    parts.append(AR.stack('t1', AR.mould(R2(3.3 * sc, 0.22 * sc), S([(1.0, 0), (1.0, 0.58), (1.04, 0.64), (1.04, 0.74), (0.97, 0.78)])), P_['laterite']))
    parts.append(AR.stack('t2', AR.mould(R2(2.85 * sc, 0.2 * sc), S([(1.0, 0.76), (1.0, 1.3), (1.04, 1.36), (1.04, 1.46), (0.97, 1.5)])), P_['laterite']))
    if not ruin: parts.append(AR.stack('t3', AR.mould(R2(2.45, 0.18), [(1.0, 1.48), (1.0, 1.86), (1.04, 1.92), (1.04, 2.0), (0.97, 2.04)]), P_['laterite']))
    zb = 2.02 if not ruin else 1.48 * sc
    prof = []; r = 2.2 * sc
    for k in range(3):
        z0 = zb + k * 0.36 * sc; rk = r - k * 0.17 * sc
        prof += [(rk * 0.93, z0), (rk, z0 + 0.09 * sc), (rk, z0 + 0.2 * sc), (rk * 0.93, z0 + 0.3 * sc)]
    z = zb + 3 * 0.36 * sc
    bell = [(1.66, 0.0), (1.78, 0.14), (1.8, 0.4), (1.74, 0.86), (1.6, 1.36), (1.38, 1.86), (1.08, 2.32), (0.76, 2.66), (0.55, 2.8)]
    prof += [(a * sc, z + b * sc) for a, b in bell]
    jag = None
    if ruin:
        prof = prof[:-4]
        jag = lambda x, y, zz: -0.45 * (0.5 + 0.5 * math.sin(math.atan2(y, x) * 3 + 1.0)) - 0.15 * math.sin(math.atan2(y, x) * 7)
    # the round mouldings and the bell: one lathe; the ruin's broken rim is jagged
    lat = K.lathe('bell', prof, sides=24, part=P_['stucco'], cap=True)
    if jag:
        me = lat.data; zt = max(v.co.z for v in me.vertices)
        for v in me.vertices:
            if v.co.z > zt - 1e-3 or (abs(v.co.x) < 1e-6 and abs(v.co.y) < 1e-6 and v.co.z > zt - 0.6): v.co.z += jag(v.co.x, v.co.y, v.co.z)
        me.update()
    parts.append(lat)
    if not ruin:
        z = z + 2.8
        parts.append(AR.stack('harmika', AR.mould(lambda s: AR.redent(0.64 * s, 0.1 * s, 1), [(1.0, z - 0.04), (1.0, z + 0.42), (1.16, z + 0.5), (1.16, z + 0.6), (1.0, z + 0.64)]), P_['stucco']))
        z += 0.64; rings = []
        for k in range(9):
            rr = 0.42 - k * 0.028; h = 0.22 - k * 0.006
            rings += [(rr * 0.86, z), (rr, z + h * 0.35), (rr, z + h * 0.6), (rr * 0.86, z + h)]
            z += h
        rings += [(0.15, z), (0.11, z + 0.4), (0.15, z + 0.55), (0.1, z + 0.7), (0.05, z + 1.5), (0.0, z + 1.9)]
        parts.append(K.lathe('spire', rings, sides=10, part=P_['stucco']))
    else:  # fallen bricks of the bell at its foot
        for i in range(7):
            a = rng.uniform(0, TAU) if False else i * 0.9 + 0.3; d = 2.3 * sc + rng.uniform(0, 0.6)
            parts.append(AR.box('fallen', (math.cos(a) * d, math.sin(a) * d, 0.12), (0.5, 0.32, 0.24), P_['brick'], rot=rng.uniform(0, 3), tilt=(rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), ), bevel=0.03))
    ob = K.join(parts, name)
    if ruin: ob.data.transform(Matrix.Rotation(0.05, 4, 'X') @ Matrix.Rotation(-0.03, 4, 'Y'))
    return finish(ob, name, 512 if ruin else 1024, lambda pt: paint_arch(pt, 0.35 if ruin else 0.5), ao_dist=0.7)


TAU = math.pi * 2


# ================================================================ NAGA STAIRS
def naga_fan(xc, mirror_s):
    """the seven-headed hood rising at the foot of a balustrade (Khmer): heads fanned on an arc before a flame halo"""
    parts = []; flesh = []
    c = V(xc, -4.05, 1.45)
    # the body: along the cheek wall, then rearing up at the front
    path = [V(xc, 0.25, 2.25), V(xc, -0.6, 1.95), V(xc, -1.8, 1.45), V(xc, -3.0, 0.95), V(xc, -3.65, 0.72), V(xc, -4.0, 0.9), V(xc, -4.1, 1.25), c + V(0, 0.05, 0.05)]
    flesh.append(K.loft('nbody', path, lambda t: (0.19 - 0.02 * t, 0.17 - 0.02 * t), sides=10, n=24, up=(0, 0, 1)))
    flesh.append(K.loft('ntail', [V(xc, 0.2, 2.24), V(xc, 0.55, 2.3), V(xc, 0.68, 2.55), V(xc, 0.58, 2.78)], lambda t: (0.17 * (1 - t) + 0.03, 0.15 * (1 - t) + 0.03), sides=8, n=8))
    heads = []
    for i in range(7):
        a = (i / 6 - 0.5) * math.radians(150); rr = 0.6 + (0.06 if i == 3 else 0)
        hc = c + V(math.sin(a) * rr, -0.08 - 0.05 * math.cos(a), math.cos(a) * rr * 0.92 + 0.1)
        flesh.append(K.loft('nneck', [c + V(0, 0.08, 0), (c + hc) * 0.5 + V(0, 0.02, 0), hc], lambda t: (0.13 - 0.04 * t, 0.12 - 0.04 * t), sides=8, n=6))
        s = 1.4 if i == 3 else 1.2; f = V(math.sin(a) * 0.35, -1, 0.1).normalized()
        flesh.append(K.loft('nskull', [hc - f * 0.05 * s, hc + f * 0.08 * s, hc + f * 0.2 * s, hc + f * 0.27 * s], lambda t: ((0.095 - 0.045 * t) * s, (0.08 - 0.03 * t) * s, 0, 0.01), sides=8, n=6, up=(0, 0, 1)))
        for b in (1, -1): flesh.append(K.ellipsoid('nbrow', hc + f * 0.07 * s + V(0.05 * b * s, 0, 0.05 * s), (0.05 * s, 0.05 * s, 0.035 * s), seg=6, rings=5))
        heads.append((hc, f, s, a))
    body = K.flesh(flesh, 'nagaflesh', voxel=0.022, smooth=2, smooth_k=0.5, tris=4200, part=P_['sand'])
    parts.append(body)
    for hc, f, s, a in heads:  # a flame crest on every head
        parts.append(kran('ncrest', hc + V(0, 0.02, 0.06 * s), V(math.cos(a), 0, -math.sin(a)), V(math.sin(a) * 0.5, 0.35, 1), 0.24 * s, 0.11 * s, 0.05 * s, thick=0.03))
    # the halo behind the hood: a fan plate with a flame-scalloped rim
    out = []
    for k in range(61):
        th = (k / 60 - 0.5) * math.radians(186); r = 0.8 + 0.09 * abs(math.sin(th * 9)) ** 0.6
        out.append((math.sin(th) * r, math.cos(th) * r * 0.95))
    out = [(-0.5, -0.25)] + out + [(0.5, -0.25)]
    parts.append(K.plate('halo', out[::-1], 0.08, inset=0.12, relief=0.7, part=P_['sand'], place=K.placer(c + V(0, 0.12, 0.1), V(1, 0, 0), V(0, 0, 1))))
    return parts


def stairs():
    parts = []
    NS = 8; L = 3.6; H = 1.7; W = 1.35
    for i in range(NS):
        y0 = -L + i * L / NS; zt = (i + 1) * H / NS
        parts.append(AR.box('step', (0, y0 + L / NS / 2 + 0.02, zt / 2), (2 * W - 0.02, L / NS + 0.04, zt), P_['laterite'], bevel=0.025))
        AR.set_vattr(parts[-1], 'blk', 0.15 + 0.7 * ((i * 0.618) % 1))
    parts.append(AR.box('landing', (0, 0.6, H / 2), (2 * W + 1.1, 1.3, H), P_['laterite'], bevel=0.03)); AR.set_vattr(parts[-1], 'blk', 0.42)
    for sx in (-1, 1):
        # the cheek wall: a sloping block under the naga body
        bm = bmesh.new(); x0, x1 = sx * W, sx * (W + 0.42)
        pts = [(-L - 0.35, 0.0), (0.0, 0.0), (0.0, H + 0.42), (-L - 0.35, 0.55)]
        v0 = [bm.verts.new((x0, y, z)) for y, z in pts]; v1 = [bm.verts.new((x1, y, z)) for y, z in pts]
        bm.faces.new(v0); bm.faces.new(v1[::-1])
        for j in range(4): bm.faces.new((v0[j], v1[j], v1[(j + 1) % 4], v0[(j + 1) % 4]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); parts.append(K.from_bm('cheek', bm, P_['laterite'])); AR.set_vattr(parts[-1], 'blk', 0.66 if sx > 0 else 0.3)
        parts += naga_fan(sx * (W + 0.21), sx)
    ob = K.join(parts, 'stairs')
    return finish(ob, 'stairs', 1024, lambda pt: paint_arch(pt, 0.5), ao_dist=0.5)


# ================================================================ PLINTH (lotus throne)
def plinth():
    parts = []
    parts.append(AR.stack('pb', AR.mould(lambda s: AR.redent(0.95 * s, 0.08 * s, 2), [(1.0, 0), (1.0, 0.24), (1.06, 0.3), (1.06, 0.38), (0.92, 0.42)]), P_['laterite']))
    parts.append(AR.stack('pm', AR.mould(lambda s: AR.redent(0.78 * s, 0.07 * s, 2), [(1.0, 0.4), (0.94, 0.46), (0.94, 0.56), (1.02, 0.62), (0.98, 0.66)]), P_['sand']))
    parts.append(K.lathe('cushion', [(0.66, 0.64), (0.74, 0.7), (0.78, 0.78), (0.74, 0.88), (0.7, 0.92), (0.74, 0.95), (0.74, 1.0), (0.0, 1.0)], sides=20, part=P_['sand']))
    for row, (z, tilt, n, L) in enumerate(((0.71, -1, 14, 0.2), (0.85, 1, 14, 0.2))):
        for k in range(n):
            a = (k + 0.5 * row) / n * TAU; o = V(math.cos(a), math.sin(a), 0); t = V(-math.sin(a), math.cos(a), 0)
            yd = V(0, 0, tilt) + o * 0.55
            parts.append(K.plate('petal', K.leaf_outline(L, L * 1.05, 7), 0.03, inset=0.3, relief=0.6, part=P_['sand'], place=K.placer(o * 0.74 + V(0, 0, z), t, yd, bow=-1.2)))
    ob = K.join(parts, 'plinth')
    return finish(ob, 'plinth', 512, lambda pt: paint_arch(pt), ao_dist=0.25)


# ================================================================ WALL
def wall():
    parts = []; x = -3.2; c = 0
    top = lambda xx: 1.95 - 1.35 * min(1, max(0, (xx - 0.6) / 2.0)) ** 1.4 + 0.25 * math.sin(xx * 2.3)
    for course in range(6):
        z = course * 0.33; x = -3.2 + (0.3 if course % 2 else 0.0)
        while x < 3.2:
            bw = 0.55 + rng.uniform(0, 0.25); xm = x + bw / 2
            if z + 0.33 <= top(xm) + 0.05 or course == 0:
                miss = course > 1 and rng.uniform() < 0.06
                if not miss:
                    for side in (-1, 1):
                        parts.append(AR.box('blk', (xm + rng.uniform(-0.02, 0.02), side * 0.19 + rng.uniform(-0.025, 0.025), z + 0.165), (bw - 0.03, 0.37, 0.31), P_['laterite'], rot=rng.uniform(-0.03, 0.03), tilt=(rng.uniform(-0.02, 0.02), rng.uniform(-0.02, 0.02)), bevel=0.03))
                        AR.set_vattr(parts[-1], 'blk', 0.05 + 0.9 * rng.uniform())
            x += bw
    for i in range(5):  # fallen blocks at its broken end
        parts.append(AR.box('fallen', (1.4 + i * 0.5 + rng.uniform(-0.2, 0.2), -0.75 - rng.uniform(0, 0.6) * (i % 2), 0.13), (0.6, 0.37, 0.31), P_['laterite'], rot=rng.uniform(0, 3), tilt=(rng.uniform(-0.25, 0.25), rng.uniform(-0.2, 0.2)), bevel=0.03))
        AR.set_vattr(parts[-1], 'blk', 0.05 + 0.9 * rng.uniform())
    ob = K.join(parts, 'wall')
    return finish(ob, 'wall', 512, lambda pt: paint_arch(pt, lat_pores=0.6), ao_dist=0.35)


# ================================================================ PILLAR
def pillar():
    prof = [(0.52, 0.0), (0.52, 0.22), (0.46, 0.3), (0.42, 0.36), (0.4, 3.2)]
    ob = K.lathe('pillar', prof, sides=8, part=P_['stucco'], rot=math.pi / 8)
    me = ob.data
    for v in me.vertices:
        if v.co.z > 3.1:
            a = math.atan2(v.co.y, v.co.x); v.co.z += -0.55 * (0.5 + 0.5 * math.sin(a * 2 + 0.7)) - 0.2 * (0.5 + 0.5 * math.sin(a * 5))
    me.update()
    return finish(ob, 'pillar', 256, lambda pt: paint_arch(pt, 0.4), ao_dist=0.3)


# ================================================================ LOTUS
PAD = PA.ramp('#0a1e18', '#12322a', '#1c4a36', '#2a6442', '#3c7e4c', '#58985a', '#7eb26c', '#a8c888')
PAD_UNDER = PA.ramp('#2a1e22', '#4a3236', '#6e4a48', '#8e6458')
PETAL = PA.ramp('#4a1a2c', '#7a2a48', '#a8406a', '#cc6488', '#e48eaa', '#f2b6c8', '#fad8e2', '#fff0f2')
POD = PA.ramp('#3a3a10', '#5e6018', '#888a24', '#b0b23a', '#d4cc5a')
STAMEN = PA.ramp('#5a3a08', '#946a10', '#c89a1e', '#ecc83a', '#fae878')
STALK = PA.ramp('#14241a', '#203a24', '#2e5230', '#426c3a', '#5c8644')


def lotus_paint(pt):
    P = pt.P; r = np.hypot(P[:, 0], P[:, 1]); th = np.arctan2(P[:, 1], P[:, 0])
    pad = pt.part == P_['pad']
    vein = (np.abs(np.sin(th * 11)) < 0.12 + 0.05 * (r < 0.1)) & (r > 0.05)
    up = pt.N[:, 2] > -0.2
    pt.put(pad & ~up, PAD_UNDER, pt.base_L() + (vein * 0.15), rough=0.6)
    L = pt.base_L(k_ao=0.5) + 0.12 + (vein * 0.14) - (r > 0.38) * 0.08 + (PA.vnoise(P * 18.0, 3.0) - 0.5) * 0.12 - (r < 0.06) * 0.0
    pt.put(pad & (r < 0.045), POD, 0.55 + (pt.light - 0.5), rough=0.5)
    pt.put(pad, PAD, L, rough=0.35, dither=0.7)
    fu, fv = pt.ex.get('fu'), pt.ex.get('fv')
    pet = pt.part == P_['petal']
    if fu is not None:
        vein2 = np.abs(np.sin(fu * 9.0)) < 0.25
        Lp = pt.base_L(k_ao=0.6) + 0.25 + fv * 0.25 - vein2 * 0.06 + pt.inner * 0.05
        tip = np.clip(fv * 1.25 - 0.15, 0, 1)
        pt.put(pet & (fv < 0.3), PETAL, 0.78 + (pt.light - 0.5) * 0.6 + (pt.ao - 0.8) * 0.5, rough=0.5)
        pt.put(pet, PETAL, Lp * 0.55 + (1 - tip) * 0.35 - tip * 0.08, rough=0.5)
    pt.put(pt.part == P_['stamen'], STAMEN, pt.base_L() + 0.2, rough=0.6)
    pod = pt.part == P_['pod']
    holes = (np.hypot((P[:, 0] * 60) % 1 - 0.5, (P[:, 1] * 60) % 1 - 0.5) < 0.28) & (pt.N[:, 2] > 0.7)
    pt.put(pod & holes, POD, 0.2, rough=0.6)
    pt.put(pod, POD, pt.base_L() + 0.15, rough=0.5)
    pt.put(pt.part == P_['stalk'], STALK, pt.base_L(k_ao=0.4) + (PA.vnoise(P * 80, 5.0) > 0.7) * 0.1, rough=0.6)


def pad_mesh(name, R=0.45, cup=0.06, stalk=0.0, notch=True):
    prof = [(0.0, 0.016 + cup * 0.4), (0.04, 0.0 + cup * 0.3), (R * 0.4, cup * 0.12), (R * 0.75, cup * 0.45), (R, cup)]
    ob = K.lathe(name, prof, sides=28, part=P_['pad'], cap=False)
    me = ob.data
    for v in me.vertices:
        r = math.hypot(v.co.x, v.co.y); a = math.atan2(v.co.y, v.co.x)
        v.co.z += 0.022 * math.sin(a * 6 + 1.3) * (r / R) ** 2
        if notch and r > R * 0.95 and abs(math.sin(a * 0.5)) < 0.05: v.co.z -= 0.02
    me.update()
    m = ob.modifiers.new('so', 'SOLIDIFY'); m.thickness = 0.012; m.offset = -1; K.apply_mod(ob, m); K.set_part(ob, P_['pad'])
    parts = [ob]
    if stalk > 0: parts.append(K.tube('stalk', [V(0, 0, -0.3), V(0.04, 0.02, -stalk * 0.4), V(0.0, 0.0, -stalk)], 0.016, 0.02, sides=6, part=P_['stalk']))
    return parts


def lotus():
    # floating pad
    fp = K.join(pad_mesh('lotus_pad', 0.42, 0.025, 0, True), 'lotus_pad')
    finish(fp, 'lotus_pad', 256, lotus_paint, ao_dist=0.08)
    # emergent leaf: a cupped funnel held up on its stalk, tilted
    lp = pad_mesh('lotus_leaf', 0.4, 0.16, 0.0, False)
    for o in lp: o.data.transform(Matrix.Rotation(0.32, 4, 'X'))
    lp.append(K.tube('stalk', [V(0, 0.0, 0.0), V(0.03, 0.04, -0.35), V(0.0, 0.08, -0.85)], 0.015, 0.019, sides=6, part=P_['stalk'], n=6))
    ob = K.join(lp, 'lotus_leaf'); ob.data.transform(Matrix.Translation((0, -0.08, 0.85)))
    finish(ob, 'lotus_leaf', 256, lotus_paint, ao_dist=0.12)
    # the flower: a pod with a stamen ring, three rings of cupped petals, its stalk
    parts = [K.lathe('pod', [(0.0, 0.0), (0.035, 0.005), (0.06, 0.05), (0.065, 0.075), (0.0, 0.08)], sides=12, part=P_['pod']),
             K.lathe('stamen', [(0.05, 0.02), (0.085, 0.035), (0.08, 0.06), (0.055, 0.055)], sides=14, part=P_['stamen'])]
    for ring, (n, tilt, L, W, r0) in enumerate(((6, 0.32, 0.15, 0.1, 0.05), (7, 0.62, 0.17, 0.11, 0.06), (8, 0.95, 0.17, 0.12, 0.07))):
        for k in range(n):
            a = (k + 0.5 * ring) / n * TAU; o = V(math.cos(a), math.sin(a), 0); t = V(-math.sin(a), math.cos(a), 0)
            yd = o * math.sin(tilt) + V(0, 0, math.cos(tilt))
            parts.append(K.plate('petal', K.leaf_outline(L, W, 8), 0.006, inset=0.15, relief=0.4, part=P_['petal'], place=K.placer(o * r0 + V(0, 0, 0.01 - ring * 0.012), t, yd, bend=-2.2, bow=3.5)))
    parts.append(K.tube('stalk', [V(0, 0, 0.0), V(0.03, 0.0, -0.35), V(-0.02, 0.03, -0.75), V(0.0, 0.0, -1.1)], 0.016, 0.02, sides=6, part=P_['stalk'], n=8))
    ob = K.join(parts, 'lotus_flower'); ob.data.transform(Matrix.Translation((0, 0, 1.0)))
    finish(ob, 'lotus_flower', 256, lotus_paint, ao_dist=0.06)
    # the bud: a closed pointed flame on its stalk
    parts = []
    for k in range(5):
        a = k / 5 * TAU; o = V(math.cos(a), math.sin(a), 0); t = V(-math.sin(a), math.cos(a), 0)
        parts.append(K.plate('petal', K.leaf_outline(0.2, 0.11, 8), 0.006, inset=0.15, relief=0.4, part=P_['petal'], place=K.placer(o * 0.03, t, V(0, 0, 1) + o * 0.08, bend=-0.9, bow=6.0)))
    parts.append(K.ellipsoid('core', (0, 0, 0.075), (0.04, 0.04, 0.08), part=P_['petal']))
    parts.append(K.tube('stalk', [V(0, 0, 0.0), V(-0.03, 0.02, -0.4), V(0.0, 0.0, -1.0)], 0.014, 0.019, sides=6, part=P_['stalk'], n=6))
    ob = K.join(parts, 'lotus_bud'); ob.data.transform(Matrix.Translation((0, 0, 0.95)))
    finish(ob, 'lotus_bud', 256, lotus_paint, ao_dist=0.05)


# ================================================================ FLAGSTONES
def flags():
    for nm, part, R in (('flag_light', P_['sand'], AR.SANDSTONE), ('flag_dark', P_['laterite'], AR.LATERITE)):
        ob = AR.box(nm, (0, 0, 0.09), (1.47, 1.47, 0.18), part, bevel=0.035)  # (sits ON the bake ground: its top must see the sky)
        AR.jitter_verts(ob, 0.008, seed=3 if part else 5)
        def paint(pt, R=R, part=part):
            if part == P_['laterite']: AR.blocks(pt, pt.part >= 0, R, bw=1.47, bh=1.47, joint=0.0, pores=0.5, mossk=0.5, lichen_k=0, low=-1)
            else: AR.carved(pt, pt.part >= 0, R, mossk=0.5, low=-1)
        finish(ob, nm, 128, paint, ao_dist=0.1)


# ================================================================ build, export, preview
if want('prang'): prang()
if want('chedi'): chedi()
if want('chedi_ruin'): chedi('chedi_ruin', ruin=True)
if want('stairs'): stairs()
if want('plinth'): plinth()
if want('wall'): wall()
if want('pillar'): pillar()
if want('lotus'): lotus()
if want('flags'): flags()

bpy.data.objects.remove(GROUND)
for o in DONE: o.hide_render = False
path = os.path.join(K.OUT, 'arena.glb' if ONLY is None else 'arena_part.glb')
if not A['nopng']:
    bpy.ops.object.select_all(action='DESELECT')
    for o in DONE:
        o.select_set(True)
        for p in o.data.polygons: p.use_smooth = False
    bpy.context.view_layer.objects.active = DONE[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_texcoords=True, export_normals=False,
                              export_materials='EXPORT', export_image_format='AUTO', export_extras=False, export_cameras=False, export_lights=False, export_animations=False)
    print(f'  exported {path} ({os.path.getsize(path) / 1024:.0f} KB, {sum(K.tri_count(o) for o in DONE)} tris)')
    subprocess.run(['python3', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'slim.py'), path], check=False)
if A['preview']:
    out = A['out'] or '/tmp/thai'; os.makedirs(out, exist_ok=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False
    sc.render.resolution_x = 1280; sc.render.resolution_y = 720
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.62, 0.74, 0.9, 1); bg.inputs[1].default_value = 0.7
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.6; sun.angle = 0.05; so = K.link(bpy.data.objects.new('sun', sun)); so.rotation_euler = (math.radians(50), 0, math.radians(-40))
    for m in bpy.data.materials:
        if m.use_nodes:
            for nd in m.node_tree.nodes:
                if nd.type == 'TEX_IMAGE': nd.interpolation = 'Closest'
    x = 0.0
    for o in DONE:
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]; wdt = max(b.x for b in bb) - min(b.x for b in bb)
        o.location.x = x + wdt / 2 - min(b.x for b in bb) - wdt / 2; x += wdt + 0.6
    gm = bpy.data.meshes.new('g'); gm.from_pydata([(-50, -50, 0), (80, -50, 0), (80, 50, 0), (-50, 50, 0)], [], [(0, 1, 2, 3)]); g = K.link(bpy.data.objects.new('g', gm))
    gmat = bpy.data.materials.new('gm'); gmat.use_nodes = True; gmat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.36, 0.42, 0.26, 1); gm.materials.append(gmat)
    cam = bpy.data.cameras.new('cam'); cam.lens = 35; co = K.link(bpy.data.objects.new('cam', cam)); sc.camera = co
    ctr = V(x / 2, 0, 3.5); co.location = ctr + V(-x * 0.08, -x * 0.62, x * 0.16); co.rotation_euler = (ctr - co.location).normalized().to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(out, 'arena_lineup.png'); bpy.ops.render.render(write_still=True)
    for o in DONE:  # close-ups
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]; lo = Vector((min(b.x for b in bb), min(b.y for b in bb), min(b.z for b in bb))); hi = Vector((max(b.x for b in bb), max(b.y for b in bb), max(b.z for b in bb)))
        c = (lo + hi) / 2; s = max(hi - lo); co.location = c + V(s * 0.55, -s * 1.25, s * 0.25); co.rotation_euler = (c - co.location).normalized().to_track_quat('-Z', 'Y').to_euler()
        sc.render.resolution_x = 640; sc.render.resolution_y = 640
        sc.render.filepath = os.path.join(out, f'arena_{o.name}.png'); bpy.ops.render.render(write_still=True)
