# LERFOLESE - shared builders for the second Himmapan bestiary (krasue, hera, ratchasi, maeng_bong, suvannamaccha,
# gajasiha, hasadiling, wanon): quadruped legs and rig rows (the singha's names), the elephant head (trunk, tusks, ear
# flaps), bird wings in tiers (the garuda's), the chada crown, kranok fin rows along a spine, body coordinates for
# scales, and the common finish (1024 paint, 4 weights a vertex, export + slim, optional Cycles preview).
# Blender convention (kit.py): Z up, the creature faces -Y, its left is +X.
import math
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU
from kit import V


def mx(p, s):
    return Vector((p.x * s, p.y, p.z))


def finish(arm, mesh, name, paint, A, ao=0.25, h=2.0, close=None, size=1024):
    PA.texture(mesh, name, size, paint, ao_dist=ao)
    K.limit_weights(mesh)
    if not A['nopng']: K.export(arm, mesh, name)
    if A['preview']: K.preview(mesh, name, A['out'] or '/tmp/thai', h=h, close=close or [])


# ------------------------------------------------------------------ quadrupeds (pelvis, spine1-3, neck1-2, head, farm/fore/fpaw, thigh/shin/hock)
def quad_leg(J, s, k=1.0, paw=1.0, fk=1.0):
    """a big cat's leg pair on one side (fk thickens the forelimb): shoulder, upper arm, forearm, paw; haunch, thigh, shin, hock, paw"""
    m = lambda p: mx(p, s)
    return [K.ellipsoid('shoulder', m(J['farm']) + V(0.02 * s, 0.04, 0.06), (0.14 * k * fk, 0.21 * k, 0.23 * k)),
            HU.limb('farm', m(J['farm']), m(J['fore']), 0.17 * k * fk, 0.12 * k * fk, 0.04 * k, 0.3, back=0.5),
            HU.limb('fore', m(J['fore']), m(J['fpaw']), 0.11 * k * fk, 0.088 * k * fk, 0.015 * k, 0.2),
            K.ellipsoid('fpaw', m(J['fpaw']) + V(0, -0.07 * paw, -0.06 * paw), (0.11 * k * paw, 0.135 * k * paw, 0.072 * k * paw)),
            K.ellipsoid('haunch', m(J['thigh']) + V(0, 0, -0.05), (0.19 * k, 0.3 * k, 0.32 * k)),
            HU.limb('thigh', m(J['thigh']), m(J['shin']), 0.19 * k, 0.12 * k, 0.035 * k, 0.3),
            HU.limb('shin', m(J['shin']), m(J['hock']), 0.12 * k, 0.075 * k, 0.025 * k, 0.25, back=0.7),
            HU.limb('hock', m(J['hock']), m(J['htoe']) + V(0, 0.06, 0.02), 0.075 * k, 0.07 * k, 0.0, 0.3),
            K.ellipsoid('hpaw', m(J['htoe']) + V(0, -0.02, 0.02), (0.1 * k * paw, 0.12 * k * paw, 0.065 * k * paw))]


def quad_rows(J, H, tail, head_tip, jaw=None, extra=()):
    r = lambda p: tuple(p)
    rows = [('root', None, (0, 0, 0), (0, 0, 0.2)), ('pelvis', 'root', r(J['pelvis']), r(J['spine1'])), ('spine1', 'pelvis', r(J['spine1']), r(J['spine2'])),
            ('spine2', 'spine1', r(J['spine2']), r(J['spine3'])), ('spine3', 'spine2', r(J['spine3']), r(J['neck1'])), ('neck1', 'spine3', r(J['neck1']), r(J['neck2'])),
            ('neck2', 'neck1', r(J['neck2']), r(J['head'])), ('head', 'neck2', r(J['head']), r(head_tip))]
    if jaw: rows.append(('jaw', 'head', r(jaw[0]), r(jaw[1])))
    prev = 'pelvis'
    for i in range(len(tail) - 1): rows.append((f'tail{i + 1}', prev, r(tail[i]), r(tail[i + 1]))); prev = f'tail{i + 1}'
    for s, L in ((1, '_L'), (-1, '_R')):
        m = lambda p: tuple(mx(p, s))
        rows += [('farm' + L, 'spine3', m(J['farm']), m(J['fore'])), ('fore' + L, 'farm' + L, m(J['fore']), m(J['fpaw'])), ('fpaw' + L, 'fore' + L, m(J['fpaw']), m(J['ftoe'])),
                 ('thigh' + L, 'pelvis', m(J['thigh']), m(J['shin'])), ('shin' + L, 'thigh' + L, m(J['shin']), m(J['hock'])), ('hock' + L, 'shin' + L, m(J['hock']), m(J['htoe']))]
    return rows + list(extra)


def claws(paw, bone, part, n=4, spread=0.04, r=0.012, fwd=(0, -1, 0), down=0.03, length=0.05):
    out = []; f = Vector(fwd).normalized(); side = f.cross(V(0, 0, 1)).normalized()
    for k in range(n):
        c = paw + side * ((k - (n - 1) / 2) * spread) + f * 0.1
        out.append(K.loft('claw', K.catmull([c, c + f * length * 0.6 + V(0, 0, -down * 0.2), c + f * length - V(0, 0, down)], 4),
                          lambda t: (r * (1 - t) + 0.002, r * (1 - t) + 0.002), sides=5, part=part, bone=bone))
    return out


# ------------------------------------------------------------------ the elephant head (gajasiha, hasadiling)
def ear_outline(w=0.3, h=0.36, n=18):
    """an Asian elephant's ear: a broad top that folds over, a lobed hanging lower edge, narrowing to the lobe; not a disc"""
    pts = []
    for i in range(n):
        a = i / n * math.tau
        rx = w * (0.55 + 0.45 * max(0.0, math.cos(a + 0.6)) ** 0.7) * (1 + 0.06 * math.sin(a * 5))
        ry = h * (0.5 + 0.5 * max(0.0, -math.sin(a)) ** 0.6) * (1 + 0.05 * math.cos(a * 4))
        pts.append((math.cos(a) * rx, math.sin(a) * ry - h * 0.15 * max(0.0, -math.sin(a)) ** 2))
    return pts


def elephant_head(H, k, trunk, G, IV, EAR, EYE, JW, bone='head', trunk_bones=('trunk1', 'trunk2', 'trunk3')):
    """flesh: twin-domed crown, brow, cheeks, the trunk (a tapering ringed loft along `trunk`), the lower lip; hard: tusks
    with gilt rings, ear flaps (EAR part, on ear_L/R), eyes, a gilt head-plate. Returns flesh, hard, eye centres."""
    fl = [K.ellipsoid('cranium', H + V(0, 0.03, 0.05) * k, (0.21 * k, 0.24 * k, 0.22 * k)),
          K.ellipsoid('domeL', H + V(0.085, -0.04, 0.17) * k, (0.11 * k, 0.12 * k, 0.1 * k)), K.ellipsoid('domeR', H + V(-0.085, -0.04, 0.17) * k, (0.11 * k, 0.12 * k, 0.1 * k)),
          K.ellipsoid('face', H + V(0, -0.15, -0.02) * k, (0.16 * k, 0.12 * k, 0.21 * k)),
          K.ellipsoid('lip', H + V(0, -0.16, -0.2) * k, (0.08 * k, 0.08 * k, 0.05 * k))]
    fl += HU.mirror(lambda s, L: [K.ellipsoid('cheek', H + V(0.13 * s, -0.08, -0.06) * k, (0.09 * k, 0.11 * k, 0.12 * k)), K.ellipsoid('temple', H + V(0.15 * s, -0.02, 0.06) * k, (0.06 * k, 0.1 * k, 0.1 * k))])
    tr = K.catmull(trunk, 22)
    fl.append(K.loft('trunk', tr, lambda t: ((0.1 - 0.065 * t) * k, (0.085 - 0.055 * t) * k), sides=11, up=(1, 0, 0), shape=lambda th, t: 1 + 0.08 * math.cos(th * 2)))
    hard = []; eyes = []
    for s, L in ((1, 'L'), (-1, 'R')):
        b0 = H + V(0.085 * s, -0.19, -0.13) * k
        tusk = K.catmull([b0, b0 + V(0.03 * s, -0.12, -0.1) * k, b0 + V(0.05 * s, -0.3, -0.06) * k, b0 + V(0.04 * s, -0.42, 0.06) * k], 12)
        hard.append(K.loft('tusk', tusk, lambda t: ((0.04 - 0.034 * t) * k, (0.04 - 0.034 * t) * k), sides=8, part=IV, bone=bone))
        for t in (0.12, 0.3):
            i = int(t * (len(tusk) - 1)); d = (tusk[i + 1] - tusk[i]).normalized()
            hard.append(HU.ring('tuskring', tusk[i], d, (0.04 - 0.034 * t) * k, 0.03 * k, 0.012 * k, sides=10, part=G, bone=bone))
        ec = H + V(0.155 * s, -0.12, 0.04) * k; eyes.append(ec)
        hard.append(K.ellipsoid('eye', ec, (0.025 * k, 0.025 * k, 0.022 * k), seg=8, rings=6, part=EYE, bone=bone))
        hard.append(HU.ring('lid', ec + V(0.004 * s, -0.004, 0) * k, V(0.95 * s, -0.3, 0), 0.026 * k, 0.012 * k, 0.01 * k, sides=10, part=G, bone=bone))
        hard.append(K.plate('ear', ear_outline(0.3 * k, 0.36 * k), 0.022 * k, inset=0.22, relief=0.4, part=EAR, bone='ear_' + L,
                            place=K.placer(H + V(0.21 * s, 0.17, 0.05) * k, V(0.2 * s, 1, 0), V(0.35 * s, 0.1, 1), bend=0.0, bow=-0.6)))
    # the gilt head-plate (a caparison's frontlet) between the domes, a jewel at its heart
    hard.append(K.plate('frontlet', K.kranok_outline(0.3 * k, 0.2 * k, 0.0, 2, 10), 0.016 * k, inset=0.28, relief=0.45, part=G, bone=bone,
                        place=K.placer(H + V(0, -0.215, -0.06) * k, V(1, 0, 0), V(0, -0.38, 1), bend=0.0, bow=0.9)))
    hard.append(K.ellipsoid('fgem', H + V(0, -0.255, 0.05) * k, (0.025 * k, 0.018 * k, 0.025 * k), seg=8, rings=4, part=JW, bone=bone))
    return fl, hard, eyes, tr


# ------------------------------------------------------------------ wings (the garuda's tiers)
def wing(s, L, root, w1, w2, FE, PR, rows=((12, 0.13, 0.1, 0.05), (10, 0.2, 0.13, 0.02), (9, 0.34, 0.15, -0.04), (9, 0.5, 0.16, -0.1)),
         nprim=18, plen=(0.78, 0.32), pw=0.2, k=1.0, G=None, fall=(0.3, 0.1, -1)):
    out = []; span1 = (w1 - root).normalized(); span2 = (w2 - w1).normalized()
    for row, (k_n, L0, W0, dz) in enumerate(rows):
        for i in range(k_n):
            t = i / (k_n - 1); p = root.lerp(w1, t) + V(0, 0.02 + 0.016 * row, dz) * k
            F = V(fall[0] * s, fall[1], fall[2]).normalized(); F = (F - span1 * span1.dot(F)).normalized()
            out.append(K.plate('covert', K.leaf_outline((L0 + 0.1 * t) * k, W0 * k, 7, notch=0.15 * row), 0.009 * k, part=FE, bone='wing1' + L, place=K.placer(p, span1, F, bend=0.0, bow=-0.4 / k)))
    for i in range(nprim):
        t = i / (nprim - 1); p = w1.lerp(w2, t) + V(0, 0.06 + 0.008 * (i % 2), 0) * k
        F = V((0.2 + 0.6 * t) * s, 0.12, -1 + 0.7 * t).normalized(); F = (F - span2 * span2.dot(F) * 0.7).normalized()
        out.append(K.plate('primary', K.leaf_outline((plen[0] + plen[1] * t) * k, pw * k, 8, notch=0.3), 0.009 * k, part=PR, bone='wing2' + L, place=K.placer(p, span2, F, bend=0.0, bow=-0.3 / k)))
    if G is not None:
        out.append(K.loft('wingbone', [root, w1, w2 + (w2 - w1) * 0.12], lambda t: ((0.035 * (1 - t) + 0.012) * k, (0.03 * (1 - t) + 0.01) * k), sides=6, n=10, part=G, bone='wing1' + L))
    return out


# ------------------------------------------------------------------ regalia
def chada(c, r, h, G, JW=None, bone='head', tiers=4, sides=16, gems=True):
    """the Thai pointed crown: stacked flared tiers narrowing to a spire, glass cabochons round each tier"""
    c = Vector(c); prof = []; z = 0.0; dz = h * 0.6 / tiers
    for i in range(tiers):
        ri = r * (1 - 0.2 * i); prof += [(ri, z), (ri * 1.05, z + dz * 0.3), (ri * 0.9, z + dz * 0.8)]; z += dz
    prof += [(r * (1 - 0.2 * tiers) * 0.6, z + h * 0.12), (r * 0.12, z + h * 0.32), (r * 0.015, h)]
    out = [K.lathe('crown', [(a, b + c.z) for a, b in prof], sides=sides, c=(c.x, c.y, 0), part=G, bone=bone, lobe=lambda th, i: 1 + 0.07 * max(0.0, math.cos(8 * th)) * (i % 3 == 1))]
    if gems and JW is not None:
        z = 0.0
        for i in range(tiers):
            ri = r * (1 - 0.2 * i) * 1.06; n = max(4, 10 - 2 * i)
            for j in range(n):
                a = j / n * math.tau + 0.3 * i
                out.append(K.ellipsoid('cab', c + V(math.cos(a) * ri, math.sin(a) * ri, z + dz * 0.32), (r * 0.075,) * 3, seg=6, rings=4, part=JW, bone=bone))
            z += dz
    return out


def fin_row(path, i0, i1, n, size, G, bone_fn, r_fn, back=V(0, 0, 1), curl=0.3, k_out=0.85):
    """a row of gilt kranok fins standing on a body's spine line between path indices i0..i1"""
    out = []; Fr = K.rmf(path)
    for j in range(n):
        u = j / max(1, n - 1); i = int(i0 + (i1 - i0) * u); p = path[i]; t = Fr[i][0]; b = Vector(back); b = (b - t * t.dot(b)).normalized()
        sz = size(u) if callable(size) else size
        out.append(K.plate('fin', K.kranok_outline(sz, sz * 0.55, sz * curl, 1, 9), 0.012, part=G, bone=bone_fn(u), place=K.placer(p + b * r_fn(i) * k_out, -t, b, bend=0.0)))
    return out


def body_coords(lines, Pts, belly_dir=(0, 0, -1)):
    """(s along the nearest body line, arc round it, belly mask) for scale styles. lines: [np.array (n, 3)]"""
    best = np.full(len(Pts), 1e9); S = np.zeros(len(Pts)); ARC = np.zeros(len(Pts)); BEL = np.zeros(len(Pts), bool); off = 0.0
    for L in lines:
        seg = np.diff(L, axis=0); sl = np.linalg.norm(seg, axis=1); cum = np.concatenate([[0], np.cumsum(sl)])
        for j in range(len(seg)):
            a = L[j]; ab = seg[j]; tt = np.clip(((Pts - a) @ ab) / max(1e-9, ab @ ab), 0, 1); q = a + tt[:, None] * ab; d = np.linalg.norm(Pts - q, axis=1); nb = d < best
            if not nb.any(): continue
            best[nb] = d[nb]; S[nb] = off + cum[j] + tt[nb] * sl[j]
            tdir = ab / max(1e-9, sl[j]); rel = Pts[nb] - q[nb]; bel = np.array(belly_dir, float)
            bel = bel - tdir * (bel @ tdir); bel /= np.linalg.norm(bel) + 1e-9; side_ = np.cross(tdir, bel)
            ang = np.arctan2(rel @ side_, rel @ bel); ARC[nb] = (math.pi - np.abs(ang)) * np.sign(ang + 1e-9) * np.maximum(0.05, d[nb]); BEL[nb] = np.abs(ang) < 0.7
        off += cum[-1] + 3.0
    return S, ARC, BEL


def jaw_teeth(P0, P1, n, r, bone, part, down=1.0, side=0.0):
    """a row of conical teeth along a jaw edge P0->P1 (down = +1 hanging, -1 standing up)"""
    out = []
    for i in range(n):
        p = P0.lerp(P1, (i + 0.5) / n); ln = r * (2.6 if i % 3 == 0 else 1.8)
        out.append(K.loft('tooth', [p, p + V(side, 0, -ln * down)], lambda t: (r * (1 - t) + 0.0015, r * (1 - t) + 0.0015), sides=4, n=2, part=part, bone=bone))
    return out
