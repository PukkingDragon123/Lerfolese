# THE WANON (Act II): a monkey soldier of the Himmapan host (about 1.8 m, crouched), drawn from the khon stage's
# monkey warriors but as a beast, not a mask: a lean dusky langur with long arms that knuckle the ground, short bent
# legs, a long tail curled up behind, a dark face ringed in pale fur round the eyes and mouth, bared fangs, a small
# pointed crown with ear flames, gilt arm bands, collar and anklets, and a red sash hanging from a gilt belt.
# Rig: the Limbo human names (+ jaw, tail1-3).
#   blender -b --factory-startup --python tools/blender/wanon.py [-- --preview --noexport]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU, himma as HM
from kit import V

A = K.args(); K.reset(); NAME = 'wanon'
PART = {'body': 0, 'gold': 1, 'eye': 2, 'fang': 3, 'jewel': 4, 'cloth': 5}
G, JW = PART['gold'], PART['jewel']
J = dict(hips=V(0, 0.06, 0.84), spine=V(0, 0.03, 1.04), chest=V(0, -0.04, 1.26), neck=V(0, -0.1, 1.44), head=V(0, -0.14, 1.52), top=V(0, -0.15, 1.76),
         sh=V(0.19, -0.02, 1.37), el=V(0.36, 0.02, 1.04), wr=V(0.42, -0.08, 0.68), ha=V(0.44, -0.13, 0.54),
         hip=V(0.12, 0.07, 0.8), kn=V(0.21, -0.2, 0.5), an=V(0.19, 0.04, 0.13), to=V(0.19, -0.16, 0.03))
m = HM.mx; H = J['head']
TAIL = K.catmull([V(0, 0.14, 0.8), V(0, 0.36, 0.7), V(0, 0.6, 0.82), V(0, 0.72, 1.12), V(0, 0.62, 1.42), V(0, 0.46, 1.5)], 30)

# ---------------------------------------------------------------- flesh: a lean hunched body, long arms, the tail, the langur's head
key = [(0.0, (0.15, 0.12, 0, 0.0)), (0.3, (0.13, 0.11, 0, -0.01)), (0.65, (0.17, 0.14, 0, -0.01)), (0.85, (0.19, 0.13, 0, 0.0)), (1.0, (0.08, 0.08, 0, 0.01))]
def tp(t):
    for (t0, a), (t1, b) in zip(key, key[1:]):
        if t <= t1: k = (t - t0) / (t1 - t0); k = k * k * (3 - 2 * k); return tuple(a[i] + (b[i] - a[i]) * k for i in range(4))
    return key[-1][1]
fl = [K.loft('torso', [V(0, 0.08, 0.76), V(0, 0.05, 0.96), V(0, -0.01, 1.16), V(0, -0.05, 1.32), V(0, -0.09, 1.46)], tp, sides=12, n=14, up=(1, 0, 0)),
      K.loft('tail', TAIL, lambda t: (0.042 - 0.022 * t, 0.042 - 0.022 * t), sides=8, up=(1, 0, 0))]
def side(s, L):
    q = lambda p: m(p, s)
    return [K.ellipsoid('delt', q(J['sh']), (0.07, 0.07, 0.07)), K.ellipsoid('pec', (0.08 * s, -0.12, 1.3), (0.08, 0.05, 0.06)),
            HU.limb('uarm', q(J['sh']), q(J['el']), 0.06, 0.045, 0.014, 0.4, sides=9), HU.limb('farm', q(J['el']), q(J['wr']), 0.05, 0.035, 0.012, 0.3, sides=8),
            K.loft('hand', [q(J['wr']), q(J['wr']) + V(0.005 * s, -0.04, -0.07), q(J['ha']) + V(0, -0.02, 0.0)], lambda t: (0.035 + 0.006 * t, 0.024), sides=8, n=5, up=(0, -1, 0)),
            HU.limb('thigh', q(J['hip']), q(J['kn']), 0.085, 0.06, 0.016, 0.35, sides=9), HU.limb('shin', q(J['kn']), q(J['an']), 0.058, 0.04, 0.014, 0.3, back=0.9, sides=8),
            K.loft('foot', [q(J['an']) + V(0, 0.05, -0.04), q(J['an']) + V(0, -0.04, -0.07), q(J['to']) + V(0, 0.0, 0.0)], lambda t: (0.04 + 0.012 * t, 0.028 - 0.008 * t), sides=8, n=6, up=(0, 0, 1))]
fl += HU.mirror(side)
# the langur head: a round cranium with a pointed crest of fur, a heavy brow, a short muzzle over the open jaw
fl += [K.ellipsoid('skull', H + V(0, 0.03, 0.08), (0.095, 0.105, 0.1)), K.ellipsoid('brow', H + V(0, -0.075, 0.09), (0.085, 0.035, 0.03)),
       K.ellipsoid('muzzle', H + V(0, -0.1, 0.0), (0.06, 0.06, 0.055)), K.ellipsoid('jaw', H + V(0, -0.07, -0.055), (0.058, 0.06, 0.035)),
       K.loft('neck', [J['neck'] - V(0, -0.02, 0.05), H + V(0, 0.03, 0.02)], lambda t: (0.06, 0.065), sides=9, n=4, up=(1, 0, 0))]
fl += HU.mirror(lambda s, L: [K.ellipsoid('cheek', H + V(0.065 * s, -0.04, 0.0), (0.045, 0.05, 0.05)), K.ellipsoid('ear', H + V(0.098 * s, 0.03, 0.05), (0.015, 0.03, 0.035))])
body = K.flesh(fl, NAME, voxel=0.0078, smooth=3, smooth_k=0.5, tris=13000)

# ---------------------------------------------------------------- hard parts: eyes, fangs, crown and regalia, fingers and claws, the sash
hard = []
for s, L in ((1, 'L'), (-1, 'R')):
    ec = H + V(0.036 * s, -0.098, 0.055)
    hard.append(K.ellipsoid('eye', ec, (0.018, 0.012, 0.014), seg=8, rings=6, part=PART['eye'], bone='head'))
    hard.append(K.loft('fang', [H + V(0.026 * s, -0.142, -0.012), H + V(0.025 * s, -0.142, -0.045)], lambda t: (0.008 * (1 - t) + 0.0012, 0.007 * (1 - t) + 0.0012), sides=5, n=3, part=PART['fang'], bone='head'))
    hard.append(K.loft('lfang', [H + V(0.024 * s, -0.13, -0.07), H + V(0.024 * s, -0.132, -0.045)], lambda t: (0.006 * (1 - t) + 0.001, 0.006 * (1 - t) + 0.001), sides=4, n=2, part=PART['fang'], bone='jaw'))
    hard.append(K.plate('earflame', K.kranok_outline(0.17, 0.07, -0.06 * s, 2, 8), 0.009, part=G, bone='head', place=K.placer(H + V(0.1 * s, 0.04, 0.09), V(0, -1, 0.2), V(0.4 * s, 0.25, 1), bend=0.0)))
    el, wr, sh = m(J['el'], s), m(J['wr'], s), m(J['sh'], s)
    hard.append(HU.ring('armband', sh.lerp(el, 0.5), el - sh, 0.058, 0.04, 0.016, part=G, bone='uarm' + L, lobes=6, lobe_k=0.22))
    hard.append(HU.ring('bracelet', el.lerp(wr, 0.85), wr - el, 0.042, 0.035, 0.014, part=G, bone='farm' + L, lobes=7, lobe_k=0.12))
    kn, an = m(J['kn'], s), m(J['an'], s)
    hard.append(HU.ring('anklet', kn.lerp(an, 0.85), an - kn, 0.046, 0.035, 0.014, part=G, bone='shin' + L, lobes=7, lobe_k=0.15))
    hard.append(K.plate('epaulette', K.kranok_outline(0.2, 0.09, 0.07 * s, 1, 8), 0.01, part=G, bone='uarm' + L, place=K.placer(sh + V(0.02 * s, 0, 0.05), V(0, -1, 0), V(0.6 * s, 0.1, 1), bend=0.0)))
    ha = m(J['ha'], s)
    for k in range(4):  # knuckling fingers, each with a dark claw
        b0 = ha + V((0.03 - 0.02 * k) * s, -0.02, 0.0); f = [b0, b0 + V(0, -0.04, -0.03), b0 + V(0, -0.06, -0.07)]
        hard.append(K.loft('finger', K.catmull(f, 5), lambda t: (0.011 * (1 - 0.3 * t), 0.01 * (1 - 0.3 * t)), sides=5, part=PART['body'], bone='hand' + L))
        hard.append(K.loft('claw', [f[-1], f[-1] + V(0, -0.012, -0.025)], lambda t: (0.006 * (1 - t) + 0.001, 0.005 * (1 - t) + 0.001), sides=4, n=2, part=PART['fang'], bone='hand' + L))
    to = m(J['to'], s)
    for k in range(4):
        hard.append(K.loft('toe', [to + V((0.03 - 0.02 * k) * s, 0.02, 0.01), to + V((0.035 - 0.023 * k) * s, -0.05, -0.005)], lambda t: (0.01 * (1 - 0.3 * t), 0.009), sides=5, n=3, part=PART['body'], bone='foot' + L))
hard += HM.chada(H + V(0, 0.02, 0.165), 0.08, 0.28, G, JW, bone='head', tiers=3)
hard.append(K.lathe('collar', [(0.06, 0.02), (0.13, 0.0), (0.19, -0.03), (0.195, -0.045), (0.12, -0.02), (0.06, 0.0)], sides=20, c=(0, -0.07, 1.43), part=G, bone='chest', lobe=lambda th, i: 1 + 0.12 * max(0.0, math.cos(10 * th)), sy=0.85))
hard.append(HU.ring('belt', V(0, 0.06, 0.86), V(0, 0.1, 1), 0.155, 0.045, 0.018, sides=18, part=G, bone='hips', sx=1.0, sy=0.85, lobes=9, lobe_k=0.1))
hard.append(K.plate('sash', [(-0.08, 0.0), (0.08, 0.0), (0.09, -0.18), (0.07, -0.34), (0.0, -0.4), (-0.07, -0.34), (-0.09, -0.18)], 0.012, inset=0.2, relief=0.35, part=PART['cloth'], bone='hips',
                    place=K.placer(V(0, -0.1, 0.85), V(1, 0, 0), V(0, -0.35, 1), bend=0.0, bow=0.6)))
hard.append(K.plate('tailflame', K.kranok_outline(0.16, 0.08, 0.06, 1, 8), 0.01, part=G, bone='tail3', place=K.placer(TAIL[-1], V(1, 0, 0), (TAIL[-1] - TAIL[-4]).normalized(), bend=0.0)))

# ---------------------------------------------------------------- the rig
rows = HU.human_rows(J, jaw=(H + V(0, -0.04, -0.02), H + V(0, -0.13, -0.065)))
TJ = [TAIL[0], TAIL[9], TAIL[19], TAIL[-1]]; prev = 'hips'
for i in range(3): rows.append((f'tail{i + 1}', prev, tuple(TJ[i]), tuple(TJ[i + 1]))); prev = f'tail{i + 1}'
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, hard, arm)
K.paint_weights(mesh, 'jaw', lambda co: 1.0 if (H.z - 0.1 < co.z < H.z - 0.025 and co.y < H.y - 0.03 and abs(co.x) < 0.065) else 0.0)

# ---------------------------------------------------------------- the paint
FUR = PA.ramp('#0c0c10', '#18181e', '#26262e', '#363640', '#4a4a54', '#62626c', '#80808a')
PALE = PA.ramp('#3a3a3e', '#5e5e62', '#86868a', '#acacac', '#cfcdca', '#ebe9e4')
FACE = PA.ramp('#08080c', '#121218', '#1e1e26', '#2c2c36', '#3e3e4a')
SASH = PA.ramp('#2a0606', '#4a0c0c', '#6e1414', '#922018', '#b4321e', '#d0502a')
IRIS = PA.ramp('#2a1604', '#5a3008', '#8e5410', '#c48420', '#ecbc40')

def paint_wanon(pt):
    P = pt.P; z = P[:, 2]; b = pt.part == PART['body']; Hn = np.array(tuple(H))
    for s in (1, -1): ST.eye(pt, (pt.part == PART['eye']) & (P[:, 0] * s > 0), tuple(H + V(0.036 * s, -0.098, 0.055)), (0.2 * s, -1, 0.05), IRIS, iris_r=0.8, pupil_r=0.28, glow=0.2, sclera=PA.ramp('#1a1208', '#3a2a14'))
    ST.ivory(pt, pt.part == PART['fang'])
    ST.jewels(pt, pt.part == JW, colors=('red', 'green', 'red'))
    g = pt.part == G
    ST.glass_mosaic(pt, g & pt.inner, colors=('red', 'green', 'mirror'))
    ST.gold_leaf(pt, g, sheet=0.022, wear=0.35)
    ST.brocade(pt, pt.part == PART['cloth'], SASH, cell=0.035)
    face = b & (np.linalg.norm(P - Hn, axis=1) < 0.14) & (P[:, 1] < Hn[1] - 0.03)
    ST.mouth(pt, face & (z > Hn[2] - 0.06) & (z < Hn[2] - 0.02) & (P[:, 1] < Hn[1] - 0.1) & (pt.ao < 0.6))
    for s in (1, -1):  # the pale spectacle rings round the eyes
        ec = Hn + np.array([0.036 * s, -0.09, 0.055]); r = np.linalg.norm(P - ec, axis=1)
        ST.fur(pt, face & (r > 0.016) & (r < 0.034), PALE, size=0.008)
    ST.fur(pt, face & (z < Hn[2] - 0.02) & (P[:, 1] < Hn[1] - 0.11), PALE, size=0.01)  # the pale muzzle
    ST.skin(pt, face & (z < Hn[2] + 0.08), FACE, age=0.4, pores=False)
    ST.fur(pt, b & (np.abs(P[:, 0]) < 0.07) & (z > 1.1) & (z < 1.36) & (P[:, 1] < -0.05) & (pt.N[:, 1] < -0.5), PA.ramp('#2a2a30', '#44444c', '#5e5e66', '#7a7a82', '#96969c'), size=0.018)  # a soft grey chest blaze
    ST.fur(pt, b, FUR, size=0.022)

HM.finish(arm, mesh, NAME, paint_wanon, A, ao=0.2, h=1.8, close=[(tuple(H + V(0, -0.06, 0.03)), 0.6, -25), ((0, 0, 1.0), 2.0, 35)])
