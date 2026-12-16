# THE RATCHASI (Act II): a giant ogress of the Himmapan (about 3 m with her crown), the yaksha's sister from the khon
# stage: long-limbed and lean, a mask-face with bulging eyes under knotted flame brows, two hooked fangs over a wide
# dark mouth, black hair falling to her waist, a tall pointed chada crown, a brocade breast-cloth and a pha nung wrapped
# to the knee, a gilt collar, arm bands and anklets, and on every finger a long curved gold nail guard (the court
# dancer's lep) for claws. Cold blue-violet skin. Rig: the Limbo human names (+ jaw, hair).
#   blender -b --factory-startup --python tools/blender/ratchasi.py [-- --preview --noexport]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU, himma as HM
from kit import V

A = K.args(); K.reset(); NAME = 'ratchasi'
PART = {'body': 0, 'gold': 1, 'eye': 2, 'fang': 3, 'jewel': 4, 'cloth': 5}
G, JW = PART['gold'], PART['jewel']
J = dict(hips=V(0, 0.02, 1.24), spine=V(0, 0.02, 1.48), chest=V(0, 0.0, 1.76), neck=V(0, 0.03, 2.08), head=V(0, 0.0, 2.2), top=V(0, -0.02, 2.5),
         sh=V(0.34, 0.03, 1.98), el=V(0.53, 0.08, 1.56), wr=V(0.61, 0.0, 1.18), ha=V(0.64, -0.05, 1.02),
         hip=V(0.15, 0.02, 1.2), kn=V(0.18, -0.04, 0.66), an=V(0.2, 0.04, 0.12), to=V(0.21, -0.2, 0.03))
m = HM.mx; H = J['head']

# ---------------------------------------------------------------- flesh: a lean giantess, the wrapped skirt, the hair fall, the mask-face
key = [(0.0, (0.24, 0.17, 0, 0.0)), (0.22, (0.22, 0.15, 0, -0.01)), (0.45, (0.2, 0.15, 0, -0.02)), (0.7, (0.27, 0.17, 0, -0.01)), (0.86, (0.31, 0.17, 0, 0.0)), (1.0, (0.12, 0.11, 0, 0.02))]
def torso_prof(t):
    for (t0, a), (t1, b) in zip(key, key[1:]):
        if t <= t1: k = (t - t0) / (t1 - t0); k = k * k * (3 - 2 * k); return tuple(a[i] + (b[i] - a[i]) * k for i in range(4))
    return key[-1][1]
fl = [K.loft('torso', [V(0, 0.03, 1.14), V(0, 0.02, 1.38), V(0, 0.0, 1.6), V(0, 0.0, 1.8), V(0, 0.02, 1.98), V(0, 0.03, 2.12)], torso_prof, sides=14, n=16, up=(1, 0, 0)),
      # the pha nung: a wrapped skirt from the hip to below the knee, flared a little, one pleat falling in front
      K.loft('skirt', [V(0, 0.03, 1.34), V(0, 0.0, 1.0), V(0, -0.01, 0.64), V(0, -0.0, 0.52)], lambda t: (0.27 + 0.05 * t, 0.2 + 0.04 * t), sides=16, n=10, up=(1, 0, 0)),
      K.loft('pleat', [V(0, -0.2, 1.2), V(0, -0.24, 0.85), V(0, -0.26, 0.55)], lambda t: (0.05 + 0.03 * t, 0.025), sides=8, n=6, up=(1, 0, 0)),
      K.loft('hairfall', [H + V(0, 0.08, 0.18), H + V(0, 0.18, 0.02), V(0, 0.2, 1.86), V(0, 0.19, 1.55), V(0, 0.17, 1.36)], lambda t: (0.17 - 0.05 * t, 0.07 - 0.03 * t), sides=12, n=14, up=(1, 0, 0))]
def side(s, L):
    q = lambda p: m(p, s)
    return [K.ellipsoid('breast', (0.11 * s, -0.13, 1.82), (0.1, 0.07, 0.08), rot=(0.15, 0, 0)), K.ellipsoid('delt', q(J['sh']), (0.1, 0.1, 0.1)),
            K.ellipsoid('trap', (0.15 * s, 0.05, 2.04), (0.13, 0.08, 0.06)),
            HU.limb('uarm', q(J['sh']), q(J['el']), 0.085, 0.065, 0.02, 0.45, sides=10), HU.limb('farm', q(J['el']), q(J['wr']), 0.07, 0.045, 0.016, 0.25, sides=9),
            K.ellipsoid('palm', q(J['wr']) + V(0.01 * s, -0.04, -0.07), (0.04, 0.06, 0.07), rot=(0.4, 0, 0)),
            HU.limb('thigh', q(J['hip']), q(J['kn']), 0.13, 0.09, 0.02, 0.35, sides=10), K.ellipsoid('knee', q(J['kn']) + V(0, -0.03, 0), (0.08, 0.075, 0.08)),
            HU.limb('shin', q(J['kn']), q(J['an']), 0.085, 0.055, 0.022, 0.3, back=0.9, sides=9),
            K.loft('foot', [q(J['an']) + V(0, 0.07, -0.05), q(J['an']) + V(0, -0.04, -0.07), q(J['to']) + V(0, 0.02, 0.0)], lambda t: (0.05 + 0.02 * t, 0.045 - 0.015 * t), sides=8, n=6, up=(0, 0, 1))]
fl += HU.mirror(side)
# the khon ogress mask: a high brow, bulging cheekbones, a broad nose, a wide upper lip over the open jaw
fl += [K.ellipsoid('skull', H + V(0, 0.015, 0.14), (0.14, 0.16, 0.17)), K.ellipsoid('brow', H + V(0, -0.13, 0.19), (0.14, 0.06, 0.04)),
       K.loft('nose', [H + V(0, -0.15, 0.18), H + V(0, -0.19, 0.11), H + V(0, -0.21, 0.07)], lambda t: (0.022 + 0.03 * t, 0.022 + 0.016 * t), sides=8, n=6, up=(1, 0, 0)),
       K.ellipsoid('lip', H + V(0, -0.165, 0.035), (0.1, 0.06, 0.03)), K.ellipsoid('jaw', H + V(0, -0.1, -0.035), (0.1, 0.1, 0.045)), K.ellipsoid('chin', H + V(0, -0.16, -0.045), (0.05, 0.04, 0.04)),
       K.loft('neck', [J['neck'] - V(0, 0, 0.06), H + V(0, 0.01, 0.04)], lambda t: (0.075, 0.08), sides=10, n=4, up=(1, 0, 0))]
fl += HU.mirror(lambda s, L: [K.ellipsoid('cheek', H + V(0.085 * s, -0.12, 0.1), (0.07, 0.06, 0.055)), K.ellipsoid('ear', H + V(0.145 * s, 0.02, 0.11), (0.025, 0.05, 0.065))])
body = K.flesh(fl, NAME, voxel=0.0105, smooth=3, smooth_k=0.5, tris=14000)

# ---------------------------------------------------------------- hard parts: eyes, fangs, regalia, gold nail claws
hard = []
for s, L in ((1, 'L'), (-1, 'R')):
    ec = H + V(0.058 * s, -0.16, 0.14)
    hard.append(K.ellipsoid('eye', ec, (0.042, 0.036, 0.034), part=PART['eye'], bone='head'))
    hard.append(HU.ring('lid', ec + V(0, -0.012, 0), V(0.25 * s, -1, 0.05), 0.04, 0.012, 0.01, sides=12, part=G, bone='head'))
    hard.append(K.plate('brow', K.kranok_outline(0.17, 0.06, 0.07 * s, 2, 8), 0.012, part=G, bone='head', place=K.placer(H + V(0.02 * s, -0.19, 0.19), V(0, -0.35, 1), V(1 * s, 0.22, 0.55), bend=0.0, bow=0.3)))
    # two hooked fangs from the upper jaw, curving down past the lower lip; a row of small teeth between
    hard.append(K.loft('fang', K.catmull([H + V(0.06 * s, -0.17, 0.03), H + V(0.065 * s, -0.19, -0.02), H + V(0.055 * s, -0.17, -0.075)], 6), lambda t: (0.017 * (1 - t) + 0.002, 0.014 * (1 - t) + 0.002), sides=6, part=PART['fang'], bone='head'))
    for k in range(3):
        hard.append(K.ellipsoid('tooth', H + V((0.012 + 0.016 * k) * s, -0.2 + 0.006 * k, 0.012), (0.008, 0.006, 0.012), seg=4, rings=2, part=PART['fang'], bone='head'))
    hard.append(K.plate('earflame', K.kranok_outline(0.24, 0.11, -0.08 * s, 2, 9), 0.014, part=G, bone='head', place=K.placer(H + V(0.15 * s, 0.03, 0.15), V(0, -1, 0.2), V(0.35 * s, 0.25, -1), bend=0.0)))
    hard.append(K.plate('kundala', K.leaf_outline(0.14, 0.06, 7), 0.012, inset=0.3, relief=0.5, part=G, bone='head', place=K.placer(H + V(0.16 * s, 0.0, 0.07), V(0, -1, 0), V(0, 0, -1), bend=0.0)))
    hard.append(K.plate('epaulette', K.kranok_outline(0.28, 0.13, 0.1 * s, 2, 9), 0.014, part=G, bone='uarm' + L, place=K.placer(m(J['sh'], s) + V(0.02 * s, 0, 0.06), V(0, -1, 0), V(0.65 * s, 0.1, 1), bend=0.0, bow=-0.6)))
    el, wr, sh = m(J['el'], s), m(J['wr'], s), m(J['sh'], s)
    hard.append(HU.ring('armband', sh.lerp(el, 0.55), el - sh, 0.082, 0.05, 0.02, part=G, bone='uarm' + L, lobes=7, lobe_k=0.2))
    for t in (0.8, 0.9):
        hard.append(HU.ring('bracelet', el.lerp(wr, t), wr - el, 0.054, 0.03, 0.014, part=G, bone='farm' + L, lobes=8, lobe_k=0.1))
    kn, an = m(J['kn'], s), m(J['an'], s)
    hard.append(HU.ring('anklet', kn.lerp(an, 0.86), an - kn, 0.065, 0.045, 0.02, part=G, bone='shin' + L, lobes=8, lobe_k=0.12))
    # the hand: four long fingers bent into a hook, each sheathed at the tip in a curved gold nail; the thumb apart
    for k in range(4):
        b0 = wr + V((0.035 - 0.022 * k) * s, -0.07, -0.11); f = [b0, b0 + V(0.004 * s, -0.04, -0.05), b0 + V(0.002 * s, -0.035, -0.11)]
        hard.append(K.loft('finger', K.catmull(f, 6), lambda t: (0.014 * (1 - 0.3 * t), 0.013 * (1 - 0.3 * t)), sides=6, part=PART['body'], bone='hand' + L))
        nail = K.catmull([f[-1], f[-1] + V(0, 0.0, -0.06), f[-1] + V(0, 0.05, -0.1), f[-1] + V(0, 0.1, -0.1)], 8)
        hard.append(K.loft('lep', nail, lambda t: (0.012 * (1 - t) + 0.0015, 0.01 * (1 - t) + 0.0015), sides=5, part=G, bone='hand' + L))
    th = [wr + V(-0.03 * s, -0.06, -0.05), wr + V(-0.05 * s, -0.1, -0.08), wr + V(-0.05 * s, -0.11, -0.12)]
    hard.append(K.loft('thumb', K.catmull(th, 5), lambda t: (0.016 * (1 - 0.3 * t), 0.015 * (1 - 0.3 * t)), sides=6, part=PART['body'], bone='hand' + L))
    hard.append(K.loft('lep', K.catmull([th[-1], th[-1] + V(0, -0.02, -0.06), th[-1] + V(0, 0.03, -0.09)], 6), lambda t: (0.012 * (1 - t) + 0.0015, 0.01 * (1 - t) + 0.0015), sides=5, part=G, bone='hand' + L))
# collar, belt with the buckle, crown
hard.append(K.lathe('collar', [(0.1, 0.03), (0.2, 0.0), (0.3, -0.035), (0.31, -0.055), (0.2, -0.03), (0.1, 0.0)], sides=24, c=(0, 0.02, 2.06), part=G, bone='chest', lobe=lambda th, i: 1 + 0.1 * max(0.0, math.cos(12 * th)), sy=0.8))
hard += ST.pendants(K, lambda t: (V(math.sin((t - 0.5) * 2.2) * 0.29, -math.cos((t - 0.5) * 2.2) * 0.23 + 0.02, 2.02), V(math.cos((t - 0.5) * 2.2), math.sin((t - 0.5) * 2.2), 0), V(0, -0.25, -1)), 9, 0.1, 'chest', G)
hard.append(HU.ring('belt', V(0, 0.03, 1.34), V(0, 0, 1), 0.28, 0.06, 0.024, sides=22, part=G, bone='hips', sx=1.0, sy=0.75, lobes=11, lobe_k=0.08))
hard.append(K.plate('buckle', K.kranok_outline(0.24, 0.16, 0.0, 2, 9), 0.016, inset=0.28, relief=0.45, part=G, bone='hips', place=K.placer(V(0, -0.24, 1.34), V(1, 0, 0), V(0, -0.2, -1), bend=0.0, bow=0.5)))
hard += HM.chada(H + V(0, 0.015, 0.27), 0.15, 0.5, G, JW, bone='head', tiers=4)
for k in range(5):
    a = (k - 2) * 0.62
    hard.append(K.plate('crownflame', K.kranok_outline(0.13, 0.065, 0.04, 1, 7), 0.01, part=G, bone='head', place=K.placer(H + V(math.sin(a) * 0.16, -math.cos(a) * 0.16, 0.3), V(math.cos(a), math.sin(a), 0), V(math.sin(a) * 0.3, -math.cos(a) * 0.3, 1), bend=0.0)))

# ---------------------------------------------------------------- the rig
rows = HU.human_rows(J, jaw=(H + V(0, -0.04, 0.05), H + V(0, -0.19, -0.03)))
rows.append(('hair', 'head', tuple(H + V(0, 0.18, 0.05)), (0, 0.19, 1.45)))
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, hard, arm)
K.paint_weights(mesh, 'jaw', lambda co: 1.0 if (H.z - 0.08 < co.z < H.z + 0.02 and co.y < H.y - 0.04 and abs(co.x) < 0.1) else 0.0)

# ---------------------------------------------------------------- the paint
SKIN = PA.ramp('#0e0c1e', '#1c1a36', '#2c2a50', '#403e6a', '#585a86', '#7676a2', '#9a9cbe', '#c4c6dc')
SABAI = PA.ramp('#2a0606', '#4a0c0c', '#6e1414', '#922018', '#b4321e', '#d0502a')
SKIRT = PA.ramp('#061410', '#0c241c', '#143a2a', '#1e523a', '#2c6c4a')
HAIR = PA.ramp('#040408', '#0a0a12', '#12121e', '#1c1c2c', '#2a2a40', '#3e3e58')
IRIS = PA.ramp('#2a0404', '#5a0a08', '#8e1a0c', '#c43a14', '#ec7a24', '#ffc060')

def paint_ratchasi(pt):
    P = pt.P; z = P[:, 2]; ax = np.abs(P[:, 0]); b = pt.part == PART['body']; Hn = np.array(tuple(H))
    for s in (1, -1): ST.eye(pt, (pt.part == PART['eye']) & (P[:, 0] * s > 0), tuple(H + V(0.058 * s, -0.16, 0.14)), (0.15 * s, -1, 0.05), IRIS, iris_r=0.5, pupil_r=0.18, glow=0.5, sclera=PA.ramp('#3a3020', '#8a7a50', '#d8cc98', '#f6f0d0'))
    ST.ivory(pt, pt.part == PART['fang'])
    ST.jewels(pt, pt.part == JW, colors=('red', 'green', 'red'))
    g = pt.part == G
    ST.glass_mosaic(pt, g & pt.inner, colors=('red', 'mirror', 'green', 'red'))
    ST.gold_leaf(pt, g, sheet=0.03, wear=0.35)
    # hair: behind the head and down the back
    ST.hair(pt, b & (P[:, 1] > 0.1) & (z > 1.36) & (ax < 0.22), HAIR, axis=(0, 0.2, -1), k=55.0, sheen=(2.0, 0.35))
    ST.mouth(pt, b & (z > Hn[2] - 0.02) & (z < Hn[2] + 0.03) & (P[:, 1] < Hn[1] - 0.12) & (pt.ao < 0.6))
    # the breast-cloth (sabai) over the chest and one shoulder; the pha nung below the belt, gold hem stripes
    sabai = b & (z > 1.62) & (z < 1.97) & (ax < 0.29) & ~((P[:, 0] < -0.12) & (z > 1.86))
    ST.brocade(pt, sabai, SABAI, cell=0.045, stripe_axis=2, stripes=[(1.62, 1.65)])
    ST.brocade(pt, b & (z > 0.5) & (z < 1.36) & ((ax < 0.36) | (z > 0.7)), SKIRT, cell=0.05, stripe_axis=2, stripes=[(0.52, 0.57), (1.29, 1.32)])
    ST.skin(pt, b, SKIN, age=0.55)

HM.finish(arm, mesh, NAME, paint_ratchasi, A, ao=0.28, h=3.0, close=[(tuple(H + V(0, -0.1, 0.1)), 1.1, -25), ((0, -0.2, 1.5), 2.6, 30)])
