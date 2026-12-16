# THE HASADILING (Act II elite): the elephant-trunked bird of the Himmapan, strong enough to carry off an elephant (about
# 3.2 m). A vast bird's body on heavy scaled legs with gripping talons, two great wings mantled half-open in tiers of
# indigo and teal feathers tipped with gold, a fan of long tail plumes, a feathered neck and, where a bird's head should
# be, an elephant's: twin-domed skull, ear flaps, a ringed trunk and two gilt-banded tusks under a gilt frontlet and a
# small pointed crown. Rig: hips, spine, chest, neck, head (+ jaw, trunk1-3, ear_L/R), thigh/shin/foot L|R (bird legs),
# wing1/wing2 L|R, tail1.
#   blender -b --factory-startup --python tools/blender/hasadiling.py [-- --preview --noexport]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU, himma as HM
from kit import V

A = K.args(); K.reset(); NAME = 'hasadiling'
PART = {'body': 0, 'gold': 1, 'eye': 2, 'fang': 3, 'jewel': 4, 'ear': 5, 'tusk': 6, 'feather': 7, 'primary': 8}
G, JW, FE, PR = PART['gold'], PART['jewel'], PART['feather'], PART['primary']
J = dict(hips=V(0, 0.22, 1.32), spine=V(0, 0.02, 1.55), chest=V(0, -0.18, 1.84), neck=V(0, -0.3, 2.12), head=V(0, -0.46, 2.6), top=V(0, -0.48, 2.95),
         hip=V(0.2, 0.18, 1.25), kn=V(0.27, -0.16, 0.86), an=V(0.25, 0.16, 0.36), to=V(0.25, -0.18, 0.02))
m = HM.mx; H = J['head']; KH = 1.05
TRUNK = [H + V(0, -0.2, -0.1) * KH, H + V(0, -0.3, -0.33) * KH, H + V(0, -0.3, -0.6) * KH, H + V(0, -0.22, -0.82) * KH, H + V(0, -0.28, -0.98) * KH, H + V(0, -0.38, -0.95) * KH]

# ---------------------------------------------------------------- flesh: an upright bird's body, a thick feathered S-neck, heavy legs, the head
fl = [K.loft('body', [V(0, 0.55, 1.12), V(0, 0.3, 1.3), V(0, 0.02, 1.52), V(0, -0.2, 1.8), V(0, -0.26, 2.0)], lambda t: (0.36 - 0.12 * t ** 2 + 0.05 * math.sin(t * math.pi), 0.3 - 0.06 * t ** 2 + 0.06 * math.sin(t * math.pi)), sides=14, n=14, up=(1, 0, 0)),
      K.ellipsoid('breast', V(0, -0.22, 1.6), (0.32, 0.26, 0.36)), K.ellipsoid('rump', V(0, 0.45, 1.15), (0.28, 0.24, 0.2)),
      K.loft('neck', [V(0, -0.24, 1.95), V(0, -0.32, 2.15), V(0, -0.36, 2.35), H + V(0, 0.08, -0.08)], lambda t: (0.19 - 0.04 * t, 0.2 - 0.03 * t), sides=12, n=10, up=(1, 0, 0)),
      K.ellipsoid('ruff', V(0, -0.3, 2.2), (0.24, 0.22, 0.16))]
fl += HU.mirror(lambda s, L: HU.bird_leg(m(J['hip'], s), m(J['kn'], s), m(J['an'], s), m(J['to'], s), k=1.55) + [K.ellipsoid('flank', V(0.22 * s, 0.1, 1.38), (0.15, 0.3, 0.24))])
efl, ehard, EYES, TR = HM.elephant_head(H, KH, TRUNK, G, PART['tusk'], PART['ear'], PART['eye'], JW)
fl += efl
body = K.flesh(fl, NAME, voxel=0.011, smooth=3, smooth_k=0.5, tris=13500)

# ---------------------------------------------------------------- hard parts: wings, tail plumes, the head's regalia, talons, collar
hard = ehard + HM.chada(H + V(0, 0.02, 0.27) * KH, 0.1 * KH, 0.4, G, JW, bone='head', tiers=3)
for s, L in ((1, 'L'), (-1, 'R')):
    root = V(0.24 * s, 0.1, 1.92); w1 = V(0.82 * s, 0.28, 2.26); w2 = V(1.62 * s, 0.48, 2.42)
    hard += HM.wing(s, L, root, w1, w2, FE, PR, rows=((13, 0.16, 0.12, 0.05), (11, 0.26, 0.15, 0.02), (10, 0.42, 0.18, -0.05), (10, 0.62, 0.2, -0.12)), nprim=19, plen=(0.95, 0.4), pw=0.24, k=1.0, G=G, fall=(0.35, 0.15, -1))
    an, to = m(J['an'], s), m(J['to'], s)
    hard.append(HU.ring('anklet', an + V(0, 0, 0.05), m(J['kn'], s) - an, 0.06, 0.07, 0.022, part=G, bone='shin' + L, lobes=7, lobe_k=0.2))
    for k in (-1, 0, 1):
        tip = to + V(0.09 * k, -0.16 + abs(k) * 0.035, 0.0)
        hard.append(K.loft('toe', [to + V(0, 0.07, 0.035), tip], lambda t: (0.034 * (1 - t) + 0.012, 0.026 * (1 - t) + 0.011), sides=6, n=4, part=PART['body'], bone='foot' + L))
        hard.append(K.loft('talon', K.catmull([tip, tip + V(0, -0.06, 0.0), tip + V(0, -0.075, -0.04)], 4), lambda t: (0.014 * (1 - t) + 0.002, 0.012 * (1 - t) + 0.002), sides=5, part=PART['fang'], bone='foot' + L))
    hard.append(K.loft('heeltoe', [to + V(0, 0.07, 0.035), to + V(0, 0.22, 0.0)], lambda t: (0.024 * (1 - t) + 0.008, 0.02), sides=5, n=3, part=PART['fang'], bone='foot' + L))
for k in range(11):
    a = (k / 10 - 0.5) * 1.5; d = V(math.sin(a) * 0.5, 0.9, -0.15 + 0.25 * math.cos(a)).normalized(); L_ = 0.8 + 0.3 * math.cos(a)
    hard.append(K.plate('plume', K.leaf_outline(L_, 0.17, 8, notch=0.3), 0.01, part=PR, bone='tail1', place=K.placer(V(0, 0.62, 1.1), V(math.cos(a), -math.sin(a) * 0.3, 0), d, bend=0.0, bow=-0.5)))
nc = V(0, -0.3, 2.06)
hard.append(HU.ring('collar', nc, V(0, -0.35, 1), 0.2, 0.06, 0.024, sides=22, part=G, bone='neck', lobes=11, lobe_k=0.12))
hard += ST.pendants(K, lambda t: (nc + V(math.sin((t - 0.5) * 2.6) * 0.21, -math.cos((t - 0.5) * 2.6) * 0.2, -0.02), V(math.cos((t - 0.5) * 2.6), math.sin((t - 0.5) * 2.6), 0), V(0, -0.25, -1)), 9, 0.12, 'chest', G)

# ---------------------------------------------------------------- the rig
rows = [('root', None, (0, 0, 0), (0, 0, 0.2)), ('hips', 'root', tuple(J['hips']), tuple(J['spine'])), ('spine', 'hips', tuple(J['spine']), tuple(J['chest'])),
        ('chest', 'spine', tuple(J['chest']), tuple(J['neck'])), ('neck', 'chest', tuple(J['neck']), tuple(J['head'])), ('head', 'neck', tuple(J['head']), tuple(J['top'])),
        ('jaw', 'head', tuple(H + V(0, -0.1, -0.16) * KH), tuple(H + V(0, -0.2, -0.24) * KH)),
        ('trunk1', 'head', tuple(TR[0]), tuple(TR[7])), ('trunk2', 'trunk1', tuple(TR[7]), tuple(TR[14])), ('trunk3', 'trunk2', tuple(TR[14]), tuple(TR[-1])),
        ('tail1', 'hips', (0, 0.5, 1.12), (0, 0.95, 1.0))]
for s, L in ((1, 'L'), (-1, 'R')):
    rows += [('ear_' + L, 'head', tuple(H + V(0.17 * s, 0.02, 0.08) * KH), tuple(H + V(0.24 * s, 0.32, 0.04) * KH)),
             ('thigh' + L, 'hips', tuple(m(J['hip'], s)), tuple(m(J['kn'], s))), ('shin' + L, 'thigh' + L, tuple(m(J['kn'], s)), tuple(m(J['an'], s))), ('foot' + L, 'shin' + L, tuple(m(J['an'], s)), tuple(m(J['to'], s))),
             ('wing1' + L, 'chest', (0.24 * s, 0.1, 1.92), (0.82 * s, 0.28, 2.26)), ('wing2' + L, 'wing1' + L, (0.82 * s, 0.28, 2.26), (1.62 * s, 0.48, 2.42))]
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, hard, arm, bones_auto=[r[0] for r in rows if not r[0].startswith(('wing', 'tail', 'jaw', 'ear'))])
K.paint_weights(mesh, 'jaw', lambda co: 1.0 if ((co - (H + V(0, -0.16, -0.2) * KH)).length < 0.08 * KH and co.z < H.z - 0.2 * KH) else 0.0)

# ---------------------------------------------------------------- the paint
HIDE = PA.ramp('#14161e', '#262a36', '#3c4250', '#565c6a', '#727886', '#9298a4', '#b6bac2')
INDIGO = PA.ramp('#04061a', '#0a1030', '#121c4a', '#1c2c68', '#2a428a', '#3e5ea8', '#6488c8')
TEAL = PA.ramp('#021012', '#06222a', '#0c3a42', '#16545c', '#227078', '#389298', '#62bab6')
TIP = PA.ramp('#2a1608', '#5a3a14', '#9a7020', '#d0a030', '#f0d070')
SCALE = PA.ramp('#2a1a0a', '#4e3214', '#7a5420', '#a87a30', '#cfa048', '#e8c468')
EARIN = PA.ramp('#2a1418', '#4e2a2e', '#7a4a4a', '#a06a66', '#c49088')
IRIS = PA.ramp('#1a0e04', '#3a2208', '#6a3e0c', '#9a6418', '#c89a30')

def paint_hasa(pt):
    P = pt.P; z = P[:, 2]; b = pt.part == PART['body']
    for e in EYES: ST.eye(pt, (pt.part == PART['eye']) & (np.linalg.norm(P - np.array(tuple(e)), axis=1) < 0.06), tuple(e), (0.8 * np.sign(e.x), -0.6, 0.0), IRIS, iris_r=0.75, pupil_r=0.25, glow=0.25)
    ST.ivory(pt, pt.part == PART['tusk'])
    ST.ivory(pt, pt.part == PART['fang'], R=PA.ramp('#0e0a08', '#241a12', '#4a3622', '#7a5e3c', '#a8885c'))
    ST.jewels(pt, pt.part == JW, colors=('red', 'green', 'red'))
    g = pt.part == G
    ST.glass_mosaic(pt, g & pt.inner, colors=('blue', 'green', 'mirror', 'blue'))
    ST.gold_leaf(pt, g, sheet=0.03)
    fu, fv = pt.ex.get('fu', np.zeros(pt.n)), pt.ex.get('fv', np.zeros(pt.n))
    ST.feathers(pt, pt.part == FE, fu, fv, TEAL, tip=TIP, shaft=ST.GOLD_DIM, barb=40.0)
    ST.feathers(pt, pt.part == PR, fu, fv, INDIGO, tip=TIP, shaft=ST.GOLD_DIM, barb=46.0)
    ea = pt.part == PART['ear']
    ST.wrinkled(pt, ea & pt.inner & (P[:, 0] * pt.N[:, 0] < 0), EARIN, age=0.7)
    ST.wrinkled(pt, ea, HIDE, age=0.8)
    near = np.min(np.stack([np.linalg.norm(P - np.array(tuple(p)), axis=1) for p in TR[::2]]), axis=0) < 0.13 * KH
    ST.wrinkled(pt, b & near & (z < H.z - 0.12 * KH), HIDE, s=HM.body_coords([np.array([tuple(p) for p in TR])], P)[0], ring=0.032, age=1.0)
    ST.wrinkled(pt, b & (np.linalg.norm(P - np.array(tuple(H)), axis=1) < 0.3 * KH) & (z > H.z - 0.25 * KH), HIDE, age=0.8)
    for s in (1, -1):
        an, to = m(J['an'], s), m(J['to'], s) + V(0, 0.07, 0.035)
        ST.shank(pt, b & (z < an.z + 0.03) & (P[:, 0] * s > 0), an, to, SCALE, rim=PA.ramp('#6a4a14', '#c09030', '#f0d068'), h=0.03, r=0.055)
    hem = 0.7 + (PA.vnoise(P * 20, 3.0) - 0.5) * 0.1
    ST.skin(pt, b & (z < hem), SCALE, age=0.8)
    ST.plumage(pt, b & (z > 1.95), TEAL, tip=TIP, size=0.03)
    ST.plumage(pt, b, INDIGO, tip=PA.ramp('#2a4a6a', '#4a7aa0'), size=0.045)

HM.finish(arm, mesh, NAME, paint_hasa, A, ao=0.25, h=3.2, close=[(tuple(H + V(0, -0.15, -0.2)), 1.3, -30), ((0, 0, 1.6), 3.6, 35)])
