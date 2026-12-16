# THE GARUDA (Act II elite): Phra Khrut, the king of birds and the devourer of nagas. A tall muscled man's torso and
# arms in red, an eagle's head with a hooked gilded beak (the lower beak opens on the jaw bone) under a pointed chada
# crown with flame brows, a feathered kilt over thick feathered thighs, scaly gold bird shanks with gripping talons,
# a fan of tail flames and two VAST wings spread up and out from his back in tiers of red and gold feathers.
# Rig: the Limbo human names (hips..head, jaw, uarm/farm/hand, thigh/shin/foot = the bird legs) plus wing1/wing2 L|R
# and tail1, so the acting layer walks and strikes him while his own layer beats the wings.
#   blender -b --factory-startup --python tools/blender/garuda.py -- --preview
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU
from kit import V

A = K.args(); K.reset(); NAME = 'garuda'
PART = {'body': 0, 'gold': 1, 'eye': 2, 'feather': 3, 'talon': 4, 'beak': 5, 'primary': 6, 'jewel': 7}
G, FE, PR = PART['gold'], PART['feather'], PART['primary']
J = dict(hips=V(0, 0.04, 1.2), spine=V(0, 0.02, 1.42), chest=V(0, 0.0, 1.66), neck=V(0, -0.02, 1.95), head=V(0, -0.04, 2.06), top=V(0, -0.04, 2.3),
         sh=V(0.25, 0.03, 1.86), el=V(0.47, 0.1, 1.6), wr=V(0.6, -0.02, 1.37), ha=V(0.64, -0.1, 1.26),
         hip=V(0.13, 0.05, 1.1), kn=V(0.19, -0.16, 0.74), an=V(0.18, 0.12, 0.27), to=V(0.18, -0.12, 0.02))
m = lambda p, s: Vector((p.x * s, p.y, p.z))
H = J['head']

# ---------------------------------------------------------------- the body: a warrior's torso, feathered kilt and thighs
tkey = [(0.0, (0.17, 0.12)), (0.22, (0.15, 0.11)), (0.55, (0.23, 0.15)), (0.82, (0.25, 0.14)), (1.0, (0.09, 0.08))]
def tprof(t):
    for (t0, a), (t1, b) in zip(tkey, tkey[1:]):
        if t <= t1: k = (t - t0) / (t1 - t0); return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)
    return tkey[-1][1]
parts = [K.loft('torso', [V(0, 0.04, 1.14), V(0, 0.02, 1.36), V(0, 0.0, 1.6), V(0, 0.02, 1.82), V(0, 0.0, 1.96)], tprof, sides=12, n=12, up=(1, 0, 0)),
         K.ellipsoid('abs', (0, -0.08, 1.42), (0.12, 0.06, 0.17)), K.ellipsoid('kilt', (0, 0.05, 1.07), (0.24, 0.2, 0.15)), K.ellipsoid('rump', (0, 0.16, 1.1), (0.2, 0.12, 0.13)),
         K.ellipsoid('traps', (0, 0.06, 1.9), (0.18, 0.08, 0.07))]
parts += HU.mirror(lambda s, L: [K.ellipsoid('pec', (0.1 * s, -0.09, 1.72), (0.11, 0.06, 0.08)), K.ellipsoid('delt', m(J['sh'], s) + V(0.02 * s, 0, 0), (0.09, 0.09, 0.085)),
                                 K.ellipsoid('lat', (0.17 * s, 0.05, 1.65), (0.07, 0.08, 0.14)),
                                 HU.limb('uarm', m(J['sh'], s), m(J['el'], s), 0.075, 0.055, 0.02, 0.4, sides=9), HU.limb('farm', m(J['el'], s), m(J['wr'], s), 0.06, 0.04, 0.012, 0.3, sides=8),
                                 K.ellipsoid('palm', m(J['wr'], s) + V(0.015 * s, -0.05, -0.05), (0.035, 0.05, 0.055), rot=(0.7, 0, 0)),
                                 *HU.bird_leg(m(J['hip'], s), m(J['kn'], s), m(J['an'], s), m(J['to'], s), k=1.0)])
# the eagle head: a round crown of the skull, a heavy brow ridge, the cheeks swept back
parts += [K.ellipsoid('skull', H + V(0, 0.03, 0.09), (0.11, 0.13, 0.12)), K.ellipsoid('brow', H + V(0, -0.07, 0.1), (0.1, 0.06, 0.045)),
          K.ellipsoid('cheek', H + V(0, -0.04, 0.03), (0.1, 0.08, 0.08)),
          K.loft('neck', [J['neck'] - V(0, 0, 0.06), H + V(0, 0.02, 0.02)], lambda t: (0.075, 0.08), sides=9, n=4, up=(1, 0, 0))]
body = K.flesh(parts, NAME, voxel=0.009, smooth=3, smooth_k=0.5, tris=12500)

# ---------------------------------------------------------------- beak, eyes, regalia, claws, talons, wings, tail
hard = []
# the hooked upper beak (gilded) and the lower beak on the jaw
beak = [H + V(0, -0.08, 0.08), H + V(0, -0.17, 0.075), H + V(0, -0.25, 0.045), H + V(0, -0.29, -0.01), H + V(0, -0.275, -0.07), H + V(0, -0.255, -0.085)]
hard.append(K.loft('beak', K.catmull(beak, 12), lambda t: (0.06 * (1 - t) ** 0.8 + 0.006, 0.055 * (1 - t) ** 0.7 + 0.005), sides=7, part=PART['beak'], bone='head', up=(1, 0, 0)))
hard.append(K.loft('cere', [H + V(0, -0.07, 0.07), H + V(0, -0.13, 0.065)], lambda t: (0.068, 0.06 - 0.01 * t), sides=8, n=3, part=G, bone='head', up=(1, 0, 0)))
low = [H + V(0, -0.08, 0.0), H + V(0, -0.15, -0.005), H + V(0, -0.21, -0.02), H + V(0, -0.235, -0.035)]
hard.append(K.loft('lowbeak', K.catmull(low, 8), lambda t: (0.045 * (1 - t) + 0.006, 0.03 * (1 - t) + 0.005), sides=6, part=PART['beak'], bone='jaw', up=(1, 0, 0)))
for s, L in ((1, 'L'), (-1, 'R')):
    hard.append(K.ellipsoid('eye', H + V(0.062 * s, -0.085, 0.085), (0.026, 0.016, 0.02), part=PART['eye'], bone='head'))
    # flame brows sweeping back over the eyes, ear flames
    hard.append(K.plate('brow', K.kranok_outline(0.2, 0.07, -0.08 * s, 2, 8), 0.01, part=G, bone='head', place=K.placer(H + V(0.03 * s, -0.11, 0.12), V(1 * s, 0.1, 0.2), V(0.6 * s, 0.6, 0.45), bend=0.0, bow=0.6)))
    hard.append(K.plate('earflame', K.kranok_outline(0.26, 0.09, -0.08 * s, 2, 8), 0.01, part=G, bone='head', place=K.placer(H + V(0.1 * s, 0.02, 0.06), V(0, -1, 0.1), V(0.35 * s, 0.35, -1), bend=0.0)))
    el, wr, sh = m(J['el'], s), m(J['wr'], s), m(J['sh'], s)
    hard.append(HU.ring('armband', sh.lerp(el, 0.5), el - sh, 0.072, 0.05, 0.018, part=G, bone='uarm' + L, lobes=6, lobe_k=0.25))
    hard.append(HU.ring('bracelet', el.lerp(wr, 0.88), wr - el, 0.046, 0.045, 0.016, part=G, bone='farm' + L, lobes=8, lobe_k=0.12))
    hard.append(K.plate('epaulette', K.kranok_outline(0.24, 0.11, 0.08 * s, 2, 8), 0.012, part=G, bone='uarm' + L, place=K.placer(sh + V(0.03 * s, 0, 0.07), V(0, -1, 0), V(0.65 * s, 0.1, 1), bend=0.0)))
    # the grasping hand: four hooked fingers and a thumb, each ending in a claw
    for k in range(4):
        b0 = wr + V((0.03 - 0.022 * k) * s + 0.02 * s, -0.08 + 0.01 * abs(k - 1.5), -0.07)
        f = [b0, b0 + V(0.01 * s, -0.045, -0.03), b0 + V(0.01 * s, -0.05, -0.08), b0 + V(0.005 * s, -0.02, -0.105)]
        hard.append(K.loft('finger', K.catmull(f, 6), lambda t: (0.013 * (1 - t) + 0.004, 0.012 * (1 - t) + 0.004), sides=5, part=PART['body'] if k < 9 else G, bone='hand' + L))
        hard.append(K.loft('claw', [f[-1], f[-1] + V(0, 0.025, -0.02)], lambda t: (0.006 * (1 - t) + 0.001, 0.005 * (1 - t) + 0.001), sides=4, n=2, part=PART['talon'], bone='hand' + L))
    th = [wr + V(-0.01 * s, -0.06, -0.02), wr + V(-0.03 * s, -0.1, -0.04), wr + V(-0.03 * s, -0.11, -0.08)]
    hard.append(K.loft('thumb', K.catmull(th, 5), lambda t: (0.015 * (1 - t) + 0.005, 0.014 * (1 - t) + 0.005), sides=5, part=PART['body'], bone='hand' + L))
    # anklets and the talons: three forward, one back
    an, to = m(J['an'], s), m(J['to'], s)
    hard.append(HU.ring('anklet', an + V(0, 0.0, 0.03), m(J['kn'], s) - an, 0.04, 0.05, 0.016, part=G, bone='shin' + L, lobes=7, lobe_k=0.2))
    hard.append(HU.ring('kneeband', m(J['kn'], s) + V(0, 0, 0.05), m(J['hip'], s) - m(J['kn'], s), 0.08, 0.05, 0.016, part=G, bone='thigh' + L, lobes=6, lobe_k=0.2))
    for k in (-1, 0, 1):
        tip = to + V(0.06 * k, -0.11 + abs(k) * 0.025, 0.0)
        hard.append(K.loft('toe', [to + V(0, 0.05, 0.025), tip], lambda t: (0.022 * (1 - t) + 0.008, 0.017 * (1 - t) + 0.007), sides=5, n=4, part=PART['body'], bone='foot' + L))
        hard.append(K.loft('talon', K.catmull([tip, tip + V(0, -0.04, 0.0), tip + V(0, -0.05, -0.025)], 4), lambda t: (0.009 * (1 - t) + 0.001, 0.008 * (1 - t) + 0.001), sides=4, part=PART['talon'], bone='foot' + L))
    hard.append(K.loft('heeltoe', [to + V(0, 0.05, 0.025), to + V(0, 0.15, 0.0)], lambda t: (0.016 * (1 - t) + 0.005, 0.013), sides=5, n=3, part=PART['talon'], bone='foot' + L))
    # the vast wing: three tiers of coverts on wing1, long primaries on wing2, spread up and out
    root = V(0.12 * s, 0.14, 1.82); w1 = V(0.62 * s, 0.24, 2.14); w2 = V(1.32 * s, 0.34, 2.46)
    span1 = (w1 - root).normalized(); span2 = (w2 - w1).normalized()
    for row, (k_n, L0, W0, dz) in enumerate(((12, 0.13, 0.1, 0.05), (10, 0.2, 0.13, 0.02), (9, 0.34, 0.15, -0.04), (9, 0.5, 0.16, -0.1))):
        for k in range(k_n):
            t = k / (k_n - 1); p = root.lerp(w1, t) + V(0, 0.02 + 0.016 * row, dz)
            F = V(0.3 * s, 0.1, -1).normalized(); F = (F - span1 * span1.dot(F)).normalized()
            hard.append(K.plate('covert', K.leaf_outline(L0 + 0.1 * t, W0, 7, notch=0.15 * row), 0.009, part=FE, bone='wing1' + L, place=K.placer(p, span1, F, bend=0.0, bow=-0.4)))
    for k in range(18):
        t = k / 17; p = w1.lerp(w2, t) + V(0, 0.06 + 0.008 * (k % 2), 0)
        F = V((0.2 + 0.6 * t) * s, 0.12, -1 + 0.7 * t).normalized(); F = (F - span2 * span2.dot(F) * 0.7).normalized()
        hard.append(K.plate('primary', K.leaf_outline(0.78 + 0.32 * t, 0.2, 8, notch=0.3), 0.009, part=PR, bone='wing2' + L, place=K.placer(p, span2, F, bend=0.0, bow=-0.3)))
    # a gilded flame on the wing's leading edge
    hard.append(K.loft('wingbone', [root, w1, w2 + (w2 - w1) * 0.12], lambda t: (0.035 * (1 - t) + 0.012, 0.03 * (1 - t) + 0.01), sides=6, n=10, part=G, bone='wing1' + L))
# collar, chest chains, the naga sash (a garuda wears the serpent he conquered), belt and belly flame, the crown
hard.append(K.lathe('collar', [(0.08, 0.025), (0.16, 0.0), (0.24, -0.045), (0.25, -0.065), (0.15, -0.035), (0.08, 0.0)], sides=22, c=(0, 0.02, 1.92), part=G, bone='chest', lobe=lambda th, i: 1 + 0.14 * max(0.0, math.cos(11 * th)), sy=0.8))
for s in (1, -1):
    chain = [V(0.2 * s, -0.06, 1.88), V(0.07 * s, -0.17, 1.66), V(-0.08 * s, -0.15, 1.4), V(-0.17 * s, -0.04, 1.22)]
    hard.append(K.loft('sangwan', K.catmull(chain, 12), lambda t: (0.016, 0.016), sides=5, part=G, bone='chest'))
hard.append(HU.ring('belt', V(0, 0.04, 1.17), V(0, 0, 1), 0.2, 0.06, 0.024, sides=20, part=G, bone='hips', sx=1.0, sy=0.8, lobes=10, lobe_k=0.1))
hard.append(K.plate('belly_flame', K.kranok_outline(0.3, 0.16, 0.0, 2, 8), 0.014, inset=0.3, relief=0.4, part=G, bone='hips', place=K.placer(V(0, -0.15, 1.16), V(1, 0, 0), V(0, -0.25, -1), bend=0.0, bow=0.6)))
for s in (1, -1):
    hard.append(K.plate('hipflap', K.kranok_outline(0.3, 0.13, 0.08 * s, 2, 8), 0.012, part=G, bone='hips', place=K.placer(V(0.19 * s, -0.04, 1.14), V(0.2, -1, 0), V(0.35 * s, 0.0, -1), bend=0.0, bow=0.5)))
hard.append(K.lathe('crown', [(0.12, 2.15), (0.125, 2.19), (0.112, 2.23), (0.094, 2.28), (0.1, 2.3), (0.076, 2.36), (0.08, 2.38), (0.054, 2.45), (0.058, 2.47), (0.032, 2.54), (0.01, 2.64), (0.002, 2.69)],
                    sides=12, part=G, bone='head', lobe=lambda th, i: 1 + 0.09 * max(0.0, math.cos(8 * th)) * (i % 2), c=(0, 0.02, 0)))
# detail: pendants under the collar, crown cabochons, ear pendants, gilded eye rims
JW = PART['jewel']
hard += ST.pendants(K, lambda t: (V(math.sin((t - 0.5) * 2.3) * 0.235, -math.cos((t - 0.5) * 2.3) * 0.19 + 0.02, 1.87), V(math.cos((t - 0.5) * 2.3), math.sin((t - 0.5) * 2.3), 0), V(0, -0.25, -1)), 9, 0.09, 'chest', G)
for j in range(10):
    a = j / 10 * math.tau
    hard.append(K.ellipsoid('cab', V(math.cos(a) * 0.123, math.sin(a) * 0.123 + 0.02, 2.19), (0.012, 0.012, 0.012), seg=6, rings=4, part=JW, bone='head'))
for s in (1, -1):
    hard.append(HU.ring('lid', H + V(0.062 * s, -0.09, 0.085), V(0.9 * s, -0.4, 0.05), 0.026, 0.01, 0.008, sides=10, part=G, bone='head'))
    hard.append(K.plate('kundala', K.leaf_outline(0.1, 0.045, 6), 0.01, inset=0.3, relief=0.5, part=G, bone='head', place=K.placer(H + V(0.1 * s, 0.03, 0.0), V(0, -1, 0), V(0, 0, -1), bend=0.0)))
# the tail: a fan of flame feathers behind the kilt
for k in range(11):
    a = (k / 10 - 0.5) * 1.7; d = V(math.sin(a) * 0.6, 0.85, 0.2 + 0.3 * math.cos(a)).normalized(); L_ = 0.55 + 0.2 * math.cos(a)
    hard.append(K.plate('plume', K.leaf_outline(L_, 0.13, 8, notch=0.3), 0.009, part=PR, bone='tail1', place=K.placer(V(0, 0.22, 1.08), V(math.cos(a), -math.sin(a) * 0.3, 0), d, bend=0.0, bow=-0.5)))

# ---------------------------------------------------------------- the rig
rows = HU.human_rows(J, jaw=((0, -0.06, H.z + 0.01), (0, -0.23, H.z - 0.035)))
for s, L in ((1, 'L'), (-1, 'R')):
    rows += [('wing1' + L, 'chest', (0.12 * s, 0.14, 1.82), (0.62 * s, 0.24, 2.14)), ('wing2' + L, 'wing1' + L, (0.62 * s, 0.24, 2.14), (1.32 * s, 0.34, 2.46))]
rows += [('tail1', 'hips', (0, 0.18, 1.08), (0, 0.5, 1.12))]
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, hard, arm, bones_auto=[r[0] for r in rows if not r[0].startswith(('wing', 'tail', 'jaw'))])

# ---------------------------------------------------------------- the paint
SKIN = PA.ramp('#2a0604', '#521008', '#7e1a0e', '#a62a16', '#c8442a', '#e26a44', '#f49a70')
RED = PA.ramp('#240604', '#4a0e08', '#781a0e', '#a42a14', '#c8461e', '#e06a2a', '#f29a44')
DEEP = PA.ramp('#14060a', '#2c0a0e', '#521212', '#7a1c14', '#a43018', '#c84e20')
TIP = PA.ramp('#2a1608', '#5a3a14', '#9a7020', '#d0a030', '#f0d070')
SCALE = PA.ramp('#2a1a0a', '#4e3214', '#7a5420', '#a87a30', '#cfa048', '#e8c468')
TALON = PA.ramp('#0e0a08', '#241a12', '#4a3622', '#7a5e3c', '#a8885c')
IRIS = PA.ramp('#3a1a02', '#7a4204', '#c07a0a', '#f0b020', '#ffe060')

def paint_garuda(pt):
    P = pt.P; z = P[:, 2]; b = pt.part == PART['body']; Hn = np.array(tuple(H))
    ST.eye(pt, pt.part == PART['eye'], tuple(H + V(0.0, -0.09, 0.085)), (0, -1, 0.0), IRIS, iris_r=0.85, pupil_r=0.32, sclera=PA.ramp('#3a2004', '#7a4a10'))
    ST.ivory(pt, pt.part == PART['talon'], R=TALON)
    ST.jewels(pt, pt.part == PART['jewel'], colors=('green', 'blue', 'green'))
    ST.gold_leaf(pt, pt.part == PART['beak'], sheet=0.03, wear=0.3)
    g = pt.part == G
    ST.glass_mosaic(pt, g & pt.inner, colors=('green', 'red', 'green', 'mirror'), w=0.014, h=0.01)
    ST.gold_leaf(pt, g, sheet=0.028, wear=0.35)
    fu, fv = pt.ex.get('fu', np.zeros(pt.n)), pt.ex.get('fv', np.zeros(pt.n))
    ST.feathers(pt, pt.part == FE, fu, fv, RED, tip=TIP, shaft=ST.GOLD_DIM, barb=40.0)
    ST.feathers(pt, pt.part == PR, fu, fv, DEEP, tip=TIP, shaft=ST.GOLD_DIM, barb=46.0)
    # the head: a dark ring around the eyes, feathered crown of the skull
    head = b & (np.linalg.norm(P - Hn, axis=1) < 0.2) & (z > Hn[2] - 0.06)
    for s in (1, -1):
        ec = Hn + np.array([0.062 * s, -0.085, 0.085]); pt.put(head & (np.linalg.norm(P - ec, axis=1) < 0.045), PA.ramp('#0a0404', '#200a06', '#3a120a'), pt.base_L(k_ao=0.5), rough=0.6)
    ST.plumage(pt, head, RED, tip=PA.ramp('#c88a30', '#f0c060'), size=0.022)
    # scaly gold shanks and toes, feathered kilt and thighs, red skin above
    # the legs: gold scutella down the front of each tarsus, a knuckled ankle, reticulate scaly skin up the drumstick
    # to where the thigh feathers hang over it in a ragged hem
    hem = 0.5 + (PA.vnoise(P * 26, 3.0) - 0.5) * 0.08 + 0.03 * np.sin(np.arctan2(P[:, 1], np.abs(P[:, 0]) - 0.18) * 7)
    for s in (1, -1):
        an, to = m(J['an'], s), m(J['to'], s) + V(0, 0.07, 0.025)
        ST.shank(pt, b & (z < an.z + 0.02) & (P[:, 0] * s > 0), an, to, SCALE, rim=PA.ramp('#6a4a14', '#c09030', '#f0d068'), h=0.022, r=0.036)
    ST.skin(pt, b & (z < hem), SCALE, age=0.8)
    ST.plumage(pt, b & (z < 1.2), RED, tip=TIP, size=0.034)
    ST.skin(pt, b, SKIN, age=0.4)

PA.texture(mesh, NAME, 1024, paint_garuda, ao_dist=0.2)
K.limit_weights(mesh)
if not A['nopng']: K.export(arm, mesh, NAME)
if A['preview']: K.preview(mesh, NAME, A['out'] or '/tmp/thai', h=2.7, close=[(tuple(H + V(0, -0.08, 0.05)), 0.75, -25), ((0, 0.1, 1.5), 2.6, 35)])
