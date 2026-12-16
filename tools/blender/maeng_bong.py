# THE MAENG BONG (Act II): a giant jewel beetle of the Himmapan (about 2.4 m long), the creature whose wing cases Thai
# craftsmen set into temple gold. Emerald-to-gold iridescent chitin with fine pits and ribbed striae, the wing cases
# (elytra, which lift to strike) edged in gilt lacquer, a pronotum shield inlaid with gilt kranok, bronze sickle mandibles,
# great dark compound eyes, long serrate antennae and six jointed legs ending in hooked tarsi.
# Rig: root, pelvis (the abdomen), spine (the thorax), head, mandL/R, antL/R, elyL/R, leg1-3 a|b L|R.
#   blender -b --factory-startup --python tools/blender/maeng_bong.py [-- --preview --noexport]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU, himma as HM
from kit import V

A = K.args(); K.reset(); NAME = 'maeng_bong'
PART = {'body': 0, 'gold': 1, 'eye': 2, 'fang': 3, 'jewel': 4, 'ely': 5, 'leg': 6}
G = PART['gold']

# ---------------------------------------------------------------- flesh: head, thorax and the abdomen beneath the wing cases
fl = [K.loft('head', [V(0, -0.72, 0.6), V(0, -0.86, 0.59), V(0, -1.0, 0.53), V(0, -1.06, 0.48)], lambda t: (0.2 - 0.08 * t, 0.15 - 0.05 * t), sides=12, n=8, up=(1, 0, 0)),
      K.loft('pronotum', [V(0, -0.34, 0.66), V(0, -0.5, 0.7), V(0, -0.66, 0.67), V(0, -0.76, 0.62)], lambda t: (0.33 - 0.11 * t, 0.2 - 0.04 * t), sides=14, n=10, up=(1, 0, 0),
              shape=lambda th, t: 1 + 0.08 * max(0.0, math.sin(th)) ** 4),
      K.loft('abdomen', [V(0, -0.34, 0.52), V(0, 0.1, 0.5), V(0, 0.6, 0.47), V(0, 1.05, 0.44), V(0, 1.16, 0.43)], lambda t: (0.3 - 0.14 * t ** 2, 0.17 - 0.08 * t ** 2), sides=14, n=14, up=(1, 0, 0)),
      K.loft('sternum', [V(0, -0.7, 0.45), V(0, -0.2, 0.4), V(0, 0.4, 0.38)], lambda t: (0.16, 0.08), sides=10, n=8, up=(1, 0, 0))]
body = K.flesh(fl, NAME, voxel=0.011, smooth=2, smooth_k=0.5, tris=7000)

# ---------------------------------------------------------------- hard parts
hard = []
def elytron(s):
    """one wing case: a long domed shell, ribbed with striae, its outer edge rolled down over the abdomen"""
    path = [V(0.165 * s, -0.33, 0.62), V(0.18 * s, 0.05, 0.64), V(0.16 * s, 0.55, 0.6), V(0.1 * s, 0.98, 0.52), V(0.035 * s, 1.24, 0.45)]
    return K.loft('ely', K.catmull(path, 26), lambda t: ((0.19 - 0.05 * t - 0.12 * max(0.0, t - 0.75) / 0.25) * (1 - 0.6 * max(0.0, (t - 0.85) / 0.15) ** 2), 0.17 * (1 - 0.35 * t ** 2), 0.0, 0.07),
                  sides=18, up=(1, 0, 0), part=PART['ely'], bone='ely' + ('L' if s > 0 else 'R'), shape=lambda th, t: 1 + 0.025 * math.cos(th * 16) * max(0.0, math.sin(th)))
for s, L in ((1, 'L'), (-1, 'R')):
    hard.append(elytron(s))
    # the gilt lacquer border along each case's outer edge and the suture
    edge = [V(0.33 * s, -0.33, 0.62), V(0.35 * s, 0.05, 0.6), V(0.31 * s, 0.55, 0.56), V(0.2 * s, 0.98, 0.5), V(0.06 * s, 1.22, 0.45)]
    hard.append(K.loft('rim', K.catmull(edge, 24), lambda t: (0.014, 0.022), sides=5, part=G, bone='ely' + L))
    sut = [V(0.012 * s, -0.32, 0.81), V(0.012 * s, 0.1, 0.83), V(0.012 * s, 0.6, 0.78), V(0.01 * s, 1.0, 0.64), V(0.01 * s, 1.2, 0.5)]
    hard.append(K.loft('suture', K.catmull(sut, 20), lambda t: (0.012, 0.012), sides=5, part=G, bone='ely' + L))
    for k in range(5):  # gilt kranok inlays down each wing case
        y = -0.15 + 0.26 * k; z = 0.8 - 0.012 * k * k
        hard.append(K.plate('inlay', K.kranok_outline(0.16 - 0.012 * k, 0.08, 0.05 * s, 1, 8), 0.006, inset=0.3, relief=0.6, part=G, bone='ely' + L,
                            place=K.placer(V(0.17 * s, y, z + 0.005), V(0, -1, 0), V(0.45 * s, 0.25, 0.3), bend=0.0, bow=-1.5)))
    # compound eyes, mandibles, antennae
    hard.append(K.ellipsoid('eye', V(0.155 * s, -0.9, 0.6), (0.075, 0.09, 0.085), seg=12, rings=8, part=PART['eye'], bone='head'))
    md = K.catmull([V(0.09 * s, -1.02, 0.46), V(0.13 * s, -1.14, 0.45), V(0.1 * s, -1.26, 0.44), V(0.03 * s, -1.31, 0.43)], 10)
    hard.append(K.loft('mandible', md, lambda t: (0.04 * (1 - t) + 0.006, 0.026 * (1 - t) + 0.005), sides=6, part=PART['fang'], bone='mand' + L))
    for k in range(3):
        p = md[3 + 2 * k]
        hard.append(K.loft('mtooth', [p, p + V(-0.03 * s, -0.005, 0)], lambda t: (0.01 * (1 - t) + 0.002, 0.008 * (1 - t) + 0.002), sides=4, n=2, part=PART['fang'], bone='mand' + L))
    ant = K.catmull([V(0.09 * s, -0.98, 0.62), V(0.17 * s, -1.12, 0.74), V(0.26 * s, -1.2, 0.86), V(0.34 * s, -1.22, 0.95)], 12)
    for k in range(len(ant) - 1):  # serrate segments
        hard.append(K.loft('antseg', [ant[k], ant[k + 1]], lambda t: (0.018 * (1 - 0.4 * t) * (1 - k / 14), 0.012 * (1 - 0.4 * t) * (1 - k / 14) + 0.012 * t), sides=5, n=2, part=PART['leg'], bone='ant' + L))
# the pronotum's gilt kranok inlay, a jewel at its heart, a gilt rim along its rear edge
hard.append(K.plate('shield', K.kranok_outline(0.34, 0.24, 0.0, 2, 10), 0.008, inset=0.26, relief=0.5, part=G, bone='spine', place=K.placer(V(0, -0.36, 0.865), V(1, 0, 0), V(0, -1, 0.3), bend=0.0, bow=-1.6)))
hard.append(K.ellipsoid('gem', V(0, -0.5, 0.885), (0.03, 0.04, 0.02), seg=8, rings=4, part=PART['jewel'], bone='spine'))
hard.append(K.loft('collar', K.catmull([V(-0.3, -0.33, 0.62), V(-0.18, -0.34, 0.82), V(0, -0.345, 0.86), V(0.18, -0.34, 0.82), V(0.3, -0.33, 0.62)], 20), lambda t: (0.014, 0.02), sides=5, part=G, bone='spine'))
# six legs: coxa under the body, femur up and out, tibia down to the ground, a hooked tarsus
LEGS = [(-0.62, -0.9, (0.0, -0.32)), (-0.32, -0.18, (0.0, 0.0)), (-0.05, 0.55, (0.0, 0.3))]
JL = {}
for s, L in ((1, 'L'), (-1, 'R')):
    for i, (y0, y1, _) in enumerate(LEGS):
        cx = V(0.22 * s, y0, 0.42); kn = V(0.5 * s, (y0 + y1) * 0.5, 0.52); ft = V(0.66 * s, y1 * 0.85, 0.04)
        JL[(i, L)] = (cx, kn, ft)
        hard.append(K.loft('femur', [cx, cx.lerp(kn, 0.5) + V(0, 0, 0.03), kn], lambda t: (0.07 - 0.015 * t, 0.05 - 0.01 * t), sides=8, n=6, part=PART['leg'], bone=f'leg{i + 1}a{L}'))
        hard.append(K.loft('tibia', [kn, kn.lerp(ft, 0.5) + V(0.04 * s, 0, 0), ft + V(0, 0, 0.05)], lambda t: (0.046 - 0.014 * t, 0.036 - 0.01 * t), sides=7, n=6, part=PART['leg'], bone=f'leg{i + 1}b{L}'))
        for k in range(3):  # tibial spurs
            p = kn.lerp(ft, 0.3 + 0.22 * k)
            hard.append(K.loft('spur', [p, p + V(-0.04 * s, 0, -0.02)], lambda t: (0.009 * (1 - t) + 0.002, 0.009 * (1 - t) + 0.002), sides=4, n=2, part=PART['fang'], bone=f'leg{i + 1}b{L}'))
        fwd = V(0, -1 if i == 0 else 1 if i == 2 else 0.2, 0).normalized(); ta = ft + V(0, 0, 0.05)
        tar = [ta, ta + V(0.06 * s, 0, -0.035) + fwd * 0.05, ta + V(0.1 * s, 0, -0.045) + fwd * 0.12]
        hard.append(K.loft('tarsus', K.catmull(tar, 6), lambda t: (0.022 - 0.01 * t, 0.018 - 0.008 * t), sides=6, part=PART['leg'], bone=f'leg{i + 1}b{L}'))
        hard += HM.claws(tar[-1] - fwd * 0.1, f'leg{i + 1}b{L}', PART['fang'], n=2, spread=0.03, r=0.008, fwd=tuple(fwd), length=0.05)
        hard.append(HU.ring('legring', kn.lerp(ft, 0.08), ft - kn, 0.034, 0.03, 0.01, sides=10, part=G, bone=f'leg{i + 1}b{L}'))

# ---------------------------------------------------------------- the rig
rows = [('root', None, (0, 0, 0), (0, 0, 0.2)), ('pelvis', 'root', (0, 0.45, 0.5), (0, -0.3, 0.56)), ('spine', 'pelvis', (0, -0.3, 0.6), (0, -0.74, 0.63)),
        ('head', 'spine', (0, -0.74, 0.6), (0, -1.08, 0.52))]
for s, L in ((1, 'L'), (-1, 'R')):
    rows += [('mand' + L, 'head', (0.09 * s, -1.02, 0.46), (0.06 * s, -1.3, 0.44)), ('ant' + L, 'head', (0.09 * s, -0.98, 0.62), (0.34 * s, -1.22, 0.95)),
             ('ely' + L, 'pelvis', (0.16 * s, -0.33, 0.7), (0.06 * s, 1.2, 0.5))]
    for i in range(3):
        cx, kn, ft = JL[(i, L)]
        rows += [(f'leg{i + 1}a{L}', 'spine', tuple(cx), tuple(kn)), (f'leg{i + 1}b{L}', f'leg{i + 1}a{L}', tuple(kn), tuple(ft))]
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, hard, arm, bones_auto=['pelvis', 'spine', 'head'])

# ---------------------------------------------------------------- the paint
EMER = PA.ramp('#020e08', '#06200e', '#0c3a18', '#145a24', '#1e7a2e', '#36a03a', '#78c84a', '#d0f08a')
TEAL = PA.ramp('#020a12', '#061a26', '#0c3040', '#14485a', '#1e6874', '#349294', '#6ac4b4', '#c0f0e0')
COPPER = PA.ramp('#140802', '#2e1406', '#4e260a', '#7a4212', '#a8661c', '#d0922c', '#f0c45a', '#fff0b0')
LEGC = PA.ramp('#04080a', '#0a1416', '#122226', '#1c3436', '#2a4a48', '#3e6460')
MAND = PA.ramp('#060404', '#140c08', '#24160c', '#3a2412', '#5a3a1c', '#86602e')
EYEC = PA.ramp('#020204', '#080a10', '#12161e', '#20283a', '#3a4a64', '#8aa0c0')

def paint_beetle(pt):
    P = pt.P; b = pt.part == PART['body']
    ey = pt.part == PART['eye']
    u, v, ax = PA.triplanar(P, pt.N, 1 / 0.016); f1, f2, h, cu, cv = PA.cells2(u, v, 0.6, 3.0)  # compound-eye facets
    pt.put(ey & ((f2 - f1) < 0.12), EYEC, 0.1 + pt.wear * 0.3, rough=0.2)
    pt.put(ey, EYEC, 0.35 + (0.5 - f1) * 0.4 + (pt.N[:, 2] > 0.5) * 0.25, rough=0.08)
    ST.jewels(pt, pt.part == PART['jewel'], colors=('red',))
    g = pt.part == G
    ST.glass_mosaic(pt, g & pt.inner, colors=('green', 'blue', 'green', 'mirror'))
    ST.gold_leaf(pt, g, sheet=0.022, wear=0.3)
    ST.ivory(pt, pt.part == PART['fang'], R=MAND)
    ST.chitin(pt, pt.part == PART['ely'], [TEAL, EMER, EMER, COPPER], sheen_axis=(0.4, -0.5, 0.75), striae=(np.abs(P[:, 0]), 0.026))
    ST.chitin(pt, pt.part == PART['leg'], [LEGC, EMER], sheen_axis=(0.2, -0.4, 0.9), pits=0.01, rough=0.3)
    ST.chitin(pt, b & (pt.N[:, 2] < -0.3), [LEGC, TEAL], sheen_axis=(0, -0.3, -1))
    ST.chitin(pt, b, [TEAL, EMER, COPPER], sheen_axis=(0.3, -0.7, 0.65))

HM.finish(arm, mesh, NAME, paint_beetle, A, ao=0.22, h=1.3, close=[((0, -0.9, 0.6), 1.0, -35), ((0, 0.2, 0.6), 2.4, 40)])
