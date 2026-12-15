# LERFOLESE - humanoid helpers for the Himmapan models (yaksha, kinnaree, garuda): muscled limb lofts, rings that
# wrap a limb (arm bands, anklets, belts), and the standard bone rows. Bone names follow the Limbo human base the game's
# acting layer reads (src/gfx/acting.js): hips, spine, chest, neck, head, jaw, uarm/farm/hand L|R, thigh/shin/foot L|R.
# Left = +X, the figure faces -Y, Z up (kit.py convention).
import math
from mathutils import Vector
import kit as K
from kit import V


def limb(name, a, b, r0, r1, bulge=0.0, at=0.4, sides=9, flat=1.0, back=0.0, part=0, bone=None, n=8, up=(0, -1, 0)):
    """a muscled segment from a to b: radius r0 -> r1 with a belly of muscle `bulge` around `at`; `back` shifts the
    belly behind the bone (calves), flat < 1 flattens it front-to-back"""
    a, b = Vector(a), Vector(b)
    def prof(t):
        r = r0 + (r1 - r0) * t + bulge * math.exp(-((t - at) / 0.28) ** 2)
        return (r, r * flat, back * bulge * math.exp(-((t - at) / 0.3) ** 2), 0)
    return K.loft(name, [a, b], prof, sides=sides, n=n, up=up, part=part, bone=bone)


def ring(name, c, axis, r, w=0.03, t=0.02, sides=16, part=1, bone=None, sx=1.0, sy=1.0, lobes=0, lobe_k=0.0):
    """a band around an axis: centre c, radius r (sx, sy stretch it), w wide along the axis, t thick"""
    c = Vector(c); ax = Vector(axis).normalized(); u = ax.orthogonal().normalized(); v = ax.cross(u).normalized()
    pts = []
    for k in range(sides + 1):
        th = k / sides * math.tau; f = 1 + lobe_k * max(0.0, math.cos(th * lobes)) if lobes else 1
        pts.append(c + (u * math.cos(th) * sx + v * math.sin(th) * sy) * (r + t * 0.5) * f)
    return K.loft(name, pts, lambda tt: (w * 0.5, t * 0.5), sides=4, up=tuple(ax), cap0=False, cap1=False, part=part, bone=bone, rot=math.pi / 4)


def human_rows(J, side_names=True, jaw=None):
    """standard rows from joints J (dict of Vectors): root, hips, spine, chest, neck, head (+ jaw), arms and legs"""
    rows = [('root', None, (0, 0, 0), (0, 0, 0.2)), ('hips', 'root', tuple(J['hips']), tuple(J['spine'])), ('spine', 'hips', tuple(J['spine']), tuple(J['chest'])),
            ('chest', 'spine', tuple(J['chest']), tuple(J['neck'])), ('neck', 'chest', tuple(J['neck']), tuple(J['head'])), ('head', 'neck', tuple(J['head']), tuple(J['top']))]
    if jaw: rows.append(('jaw', 'head', tuple(jaw[0]), tuple(jaw[1])))
    for s, L in ((1, 'L'), (-1, 'R')):
        m = lambda p: Vector((p.x * s, p.y, p.z))
        rows += [('uarm' + L, 'chest', tuple(m(J['sh'])), tuple(m(J['el']))), ('farm' + L, 'uarm' + L, tuple(m(J['el'])), tuple(m(J['wr']))), ('hand' + L, 'farm' + L, tuple(m(J['wr'])), tuple(m(J['ha'])))]
        if 'hip' in J: rows += [('thigh' + L, 'hips', tuple(m(J['hip'])), tuple(m(J['kn']))), ('shin' + L, 'thigh' + L, tuple(m(J['kn'])), tuple(m(J['an']))), ('foot' + L, 'shin' + L, tuple(m(J['an'])), tuple(m(J['to'])))]
    return rows


def mirror(fn):
    """build with fn(s, L) for the left (+x, 'L') and the right (-x, 'R'); flattens lists"""
    out = []
    for s, L in ((1, 'L'), (-1, 'R')):
        r = fn(s, L); out += r if isinstance(r, list) else [r]
    return out


def dist_seg(P, a, b):
    """numpy: distance of points P (n, 3) to segment a-b, and the parameter along it"""
    import numpy as np
    a = np.array(tuple(a)); b = np.array(tuple(b)); ab = b - a; t = np.clip(((P - a) @ ab) / max(1e-9, ab @ ab), 0, 1)
    return np.linalg.norm(P - (a + t[:, None] * ab), axis=1), t


def bird_leg(hip, kn, an, to, k=1.0, sides=8):
    """a raptor's leg for the Himmapan bird-folk (garuda, kinnaree): a heavy feathered thigh whose plumage hangs over
    the knee like trousers, a muscled drumstick, a knuckled ankle and a slim tarsus to the toes (k scales thickness)"""
    hip, kn, an, to = Vector(hip), Vector(kn), Vector(an), Vector(to)
    fwd = Vector((0, -1, 0))
    return [limb('thigh', hip, kn, 0.13 * k, 0.085 * k, 0.03 * k, 0.35, sides=sides + 1),
            K.ellipsoid('trouser', kn.lerp(an, 0.12) + Vector((0, 0.025, 0.0)), (0.095 * k, 0.1 * k, 0.15 * k)),
            limb('shin', kn, an, 0.068 * k, 0.04 * k, 0.014 * k, 0.3, sides=sides, back=0.6),
            K.ellipsoid('ankle', an + fwd * 0.004, (0.042 * k, 0.04 * k, 0.04 * k)),
            limb('tarsus', an, to + Vector((0, 0.07, 0.025)), 0.036 * k, 0.03 * k, 0.0, 0.5, sides=sides - 1, flat=0.85)]
