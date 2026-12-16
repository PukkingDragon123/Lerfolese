# THE KRASUE (Act II, the Himmapan's night): a noblewoman's head that leaves its body after dark and floats on the wind
# trailing its own heart, lungs and entrails, lit from within like a lantern. A pale, fine-boned face with sunken
# glowing eyes, dark lips over two small fangs, long black hair falling behind, gold kundala earrings, a court hairpin
# and a gilt choker round the torn neck; beneath it the wet viscera hang in loops. Rig: root, pelvis (the organ hub),
# spine (the neck stump), head, jaw, hair, tail1-5 (the entrails swing as a chain).
#   blender -b --factory-startup --python tools/blender/krasue.py [-- --preview --noexport]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU, himma as HM
from kit import V

A = K.args(); K.reset(); NAME = 'krasue'
PART = {'body': 0, 'gold': 1, 'eye': 2, 'fang': 3, 'jewel': 4, 'lock': 5}
G = PART['gold']
H = V(0, -0.02, 1.62)

# ---------------------------------------------------------------- flesh: the head, the hair mass, the torn neck, the viscera
fl = [K.ellipsoid('skull', H + V(0, 0.035, 0.09), (0.13, 0.155, 0.155)), K.ellipsoid('face', H + V(0, -0.07, 0.03), (0.11, 0.095, 0.145)),
      K.loft('nose', [H + V(0, -0.15, 0.085), H + V(0, -0.168, 0.04), H + V(0, -0.172, 0.02)], lambda t: (0.012 + 0.012 * t, 0.014 + 0.008 * t), sides=7, n=5, up=(1, 0, 0)),
      K.ellipsoid('chin', H + V(0, -0.12, -0.1), (0.055, 0.05, 0.045)), K.ellipsoid('lips', H + V(0, -0.15, -0.035), (0.05, 0.03, 0.03)),
      K.ellipsoid('brow', H + V(0, -0.13, 0.1), (0.1, 0.04, 0.03))]
fl += HU.mirror(lambda s, L: [K.ellipsoid('cheekbone', H + V(0.07 * s, -0.1, 0.035), (0.045, 0.04, 0.034)), K.ellipsoid('jawline', H + V(0.075 * s, -0.04, -0.05), (0.045, 0.06, 0.05)),
                              K.ellipsoid('ear', H + V(0.125 * s, 0.0, 0.03), (0.02, 0.035, 0.05)),
                              # side curtains of hair framing the face, falling to the collarbone line
                              K.loft('curtain', [H + V(0.115 * s, -0.04, 0.12), H + V(0.15 * s, 0.0, -0.06), H + V(0.15 * s, 0.03, -0.3), H + V(0.12 * s, 0.05, -0.5)],
                                     lambda t: (0.042 - 0.012 * t, 0.026), sides=8, n=10, up=(0, 1, 0))])
# the hair mass: from the crown down the back in a heavy fall
fl.append(K.loft('hair', [H + V(0, -0.02, 0.21), H + V(0, 0.12, 0.12), H + V(0, 0.18, -0.1), H + V(0, 0.19, -0.35), H + V(0, 0.16, -0.58)],
                 lambda t: (0.15 + 0.03 * math.sin(t * 3) - 0.07 * t ** 2, 0.07 - 0.03 * t), sides=12, n=14, up=(1, 0, 0)))
# the torn neck: a short ragged stump, the windpipe and two great vessels down to the heart
fl.append(K.loft('neck', [H + V(0, 0.0, -0.1), V(0, 0.0, 1.43), V(0, 0.01, 1.38)], lambda t: (0.06 + 0.012 * t, 0.058 + 0.01 * t), sides=10, n=6, up=(1, 0, 0),
                 shape=lambda th, t: 1 + (0.18 * math.sin(th * 5) if t > 0.8 else 0)))
fl += [K.loft('trachea', [V(0, -0.02, 1.4), V(0.0, -0.02, 1.3), V(0.0, 0.0, 1.24)], lambda t: (0.018, 0.018), sides=7, n=5),
       K.loft('aortaL', [V(0.025, 0.01, 1.4), V(0.04, 0.0, 1.32), V(0.03, -0.02, 1.25)], lambda t: (0.014, 0.014), sides=6, n=5),
       K.loft('aortaR', [V(-0.025, 0.015, 1.4), V(-0.035, 0.01, 1.32), V(-0.01, -0.03, 1.24)], lambda t: (0.012, 0.012), sides=6, n=5)]
# the heart (tapering to its apex) between the two lungs (keeled lobes), the liver's dark wedge below
fl.append(K.loft('heart', [V(0.0, -0.035, 1.27), V(0.01, -0.045, 1.21), V(0.025, -0.045, 1.14)], lambda t: (0.065 * (1 - 0.75 * t ** 1.4), 0.055 * (1 - 0.7 * t ** 1.4)), sides=10, n=7, up=(1, 0, 0)))
fl += HU.mirror(lambda s, L: [K.loft('lung', [V(0.06 * s, 0.03, 1.33), V(0.1 * s, 0.045, 1.23), V(0.09 * s, 0.04, 1.11)], lambda t: (0.052 * math.sin(math.pi * (0.25 + 0.7 * t)), 0.045 * math.sin(math.pi * (0.25 + 0.7 * t))), sides=9, n=8, up=(1, 0, 0),
                                      shape=lambda th, t: 1 + 0.12 * math.cos(th * 3))])
fl.append(K.loft('liver', [V(-0.08, -0.01, 1.08), V(0.0, -0.02, 1.07), V(0.07, 0.0, 1.06)], lambda t: (0.03 * math.sin(math.pi * (0.15 + 0.7 * t)), 0.045 * math.sin(math.pi * (0.15 + 0.7 * t))), sides=8, n=8, up=(0, 0, 1)))
# the entrails: loops of gut hanging from the hub, the longest nearly brushing the ground
GUTS = [[V(0.02, 0.0, 1.06), V(0.09, -0.04, 0.95), V(0.04, -0.06, 0.82), V(-0.06, -0.01, 0.7), V(0.0, 0.05, 0.57), V(0.08, 0.03, 0.44), V(0.04, -0.03, 0.33), V(-0.02, -0.02, 0.27)],
        [V(-0.04, 0.02, 1.05), V(-0.1, 0.04, 0.92), V(-0.04, 0.06, 0.8), V(0.04, 0.03, 0.72), V(-0.03, -0.04, 0.6), V(-0.09, 0.0, 0.5), V(-0.05, 0.04, 0.42)],
        [V(0.0, 0.04, 1.04), V(0.05, 0.09, 0.9), V(0.0, 0.07, 0.78), V(-0.05, 0.08, 0.86), V(-0.03, 0.05, 0.98)],
        [V(0.05, -0.03, 1.05), V(0.12, -0.05, 0.96), V(0.11, -0.01, 0.84), V(0.06, 0.02, 0.9)]]
for i, g in enumerate(GUTS):
    fl.append(K.loft('gut', K.catmull(g, 8 * len(g)), lambda t, i=i: ((0.03 - 0.006 * t) * (1 - 0.15 * (i > 1)), (0.028 - 0.006 * t) * (1 - 0.15 * (i > 1))), sides=8))
body = K.flesh(fl, NAME, voxel=0.0068, smooth=3, smooth_k=0.5, tris=15000)

# ---------------------------------------------------------------- hard parts: eyes, fangs, locks of hair, gold
hard = []
for s, L in ((1, 'L'), (-1, 'R')):
    hard.append(K.ellipsoid('eye', H + V(0.048 * s, -0.135, 0.065), (0.022, 0.013, 0.015), seg=8, rings=6, part=PART['eye'], bone='head'))
    hard.append(K.loft('fang', [H + V(0.022 * s, -0.158, -0.03), H + V(0.021 * s, -0.162, -0.062)], lambda t: (0.007 * (1 - t) + 0.001, 0.006 * (1 - t) + 0.001), sides=5, n=3, part=PART['fang'], bone='head'))
    # kundala: a long gold drop with a red stone, swinging from each lobe
    hard.append(K.plate('kundala', K.kranok_outline(0.13, 0.06, 0.03 * s, 1, 8), 0.01, inset=0.3, relief=0.5, part=G, bone='head', place=K.placer(H + V(0.13 * s, -0.005, -0.01), V(0, -1, 0), V(0.1 * s, 0, -1), bend=0.0)))
    hard.append(K.ellipsoid('kgem', H + V(0.137 * s, -0.01, -0.06), (0.012, 0.012, 0.018), seg=6, rings=4, part=PART['jewel'], bone='head'))
# the court hairpin: a gilt kranok spray standing from the knot at the crown, with a pendant of beads
hard.append(K.plate('hairpin', K.kranok_outline(0.2, 0.1, 0.06, 2, 10), 0.012, inset=0.3, relief=0.45, part=G, bone='head', place=K.placer(H + V(0.0, 0.1, 0.18), V(1, 0, 0), V(0.0, 0.5, 1), bend=0.0, bow=0.4)))
for k in range(4):
    hard.append(K.ellipsoid('bead', H + V(0.06, 0.13, 0.12 - 0.03 * k), (0.009,) * 3, seg=6, rings=4, part=PART['jewel'] if k % 2 else G, bone='head'))
# loose locks breaking the hair's silhouette: long strand cards curving down the back (they sway on the hair bone)
for k in range(9):
    a = (k / 8 - 0.5) * 2.2; o = H + V(math.sin(a) * 0.15, 0.06 + math.cos(a) * 0.12, 0.08)
    ln = 0.5 + 0.12 * math.cos(a * 2.3) + 0.06 * (k % 2)
    hard.append(K.plate('lock', K.leaf_outline(ln, 0.06, 9, notch=0.3), 0.006, inset=0.0, part=PART['lock'], bone='hair',
                        place=K.placer(o, V(math.cos(a), -math.sin(a) * 0.4, 0), V(math.sin(a) * 0.25, 0.32, -1), bend=0.5, bow=-2.0)))
# the gilt choker round the torn throat, with a fringe of leaf pendants
nc = V(0, 0.0, 1.45)
hard.append(HU.ring('choker', nc, V(0, 0, 1), 0.07, 0.032, 0.014, sides=18, part=G, bone='spine', lobes=9, lobe_k=0.15))
hard += ST.pendants(K, lambda t: (nc + V(math.sin((t - 0.5) * 3.4) * 0.08, -math.cos((t - 0.5) * 3.4) * 0.08, -0.012), V(math.cos((t - 0.5) * 3.4), math.sin((t - 0.5) * 3.4), 0), V(0, -0.2, -1)), 7, 0.06, 'spine', G)

# ---------------------------------------------------------------- the rig
TAIL = [V(0, 0, 1.18), V(0.04, -0.02, 1.0), V(0.0, -0.03, 0.82), V(-0.03, 0.0, 0.64), V(0.03, 0.02, 0.46), V(0.03, 0.0, 0.28)]
rows = [('root', None, (0, 0, 0), (0, 0, 0.2)), ('pelvis', 'root', (0, 0, 1.2), (0, 0, 1.36)), ('spine', 'pelvis', (0, 0, 1.36), (0, 0.01, 1.48)),
        ('head', 'spine', (0, 0.0, 1.48), (0, -0.02, 1.86)), ('jaw', 'head', tuple(H + V(0, -0.03, -0.03)), tuple(H + V(0, -0.14, -0.11))),
        ('hair', 'head', tuple(H + V(0, 0.16, 0.0)), tuple(H + V(0, 0.19, -0.5)))]
prev = 'pelvis'
for i in range(5): rows.append((f'tail{i + 1}', prev, tuple(TAIL[i]), tuple(TAIL[i + 1]))); prev = f'tail{i + 1}'
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, hard, arm)
K.paint_weights(mesh, 'head', lambda co: 1.0 if (co.z > H.z - 0.06 and co.y < H.y + 0.1) else 0.0)
K.paint_weights(mesh, 'jaw', lambda co: 1.0 if (co.z < H.z - 0.055 and co.z > H.z - 0.16 and co.y < H.y - 0.05 and abs(co.x) < 0.085 and co.z > 1.47) else 0.0)

# ---------------------------------------------------------------- the paint
SKIN = PA.ramp('#3a2a2e', '#664e50', '#927876', '#b89e98', '#d6c0b6', '#ecdcd0', '#faf0e6')  # a court lady's moon-pale skin
HAIR = PA.ramp('#040408', '#0a0a12', '#12121e', '#1c1c2c', '#2a2a40', '#40405a')
LIPS = PA.ramp('#1a0408', '#3a0810', '#5e1018', '#7e1c22')
IRIS = PA.ramp('#04140a', '#0a3416', '#18602a', '#34a04a', '#7ae07a', '#d0ffc0')
GUT = PA.ramp('#1a0206', '#3a060c', '#620c14', '#8e1a20', '#b83434', '#d86058', '#f09a88')
LUNG = PA.ramp('#3a0e18', '#6a2232', '#98424e', '#c06a70', '#dc9690', '#f0bcb0')
HEART = PA.ramp('#140206', '#2e040c', '#500814', '#741020', '#982030', '#bc4048')
LIVER = PA.ramp('#100206', '#24060c', '#3e0c14', '#5a1820', '#78262c')
GLOW = np.array([0.18, 0.05, 0.03])

def paint_krasue(pt):
    P = pt.P; z = P[:, 2]; b = pt.part == PART['body']; Hn = np.array(tuple(H))
    for s in (1, -1): ST.eye(pt, (pt.part == PART['eye']) & (P[:, 0] * s > 0), tuple(H + V(0.048 * s, -0.135, 0.065)), (0.2 * s, -1, 0.05), IRIS, iris_r=0.8, pupil_r=0.22, glow=0.9, sclera=PA.ramp('#2a2a20', '#6a6a50', '#b8b494'))
    ST.ivory(pt, pt.part == PART['fang'])
    ST.jewels(pt, pt.part == PART['jewel'], colors=('red', 'red', 'green'))
    g = pt.part == G
    ST.glass_mosaic(pt, g & pt.inner, colors=('red', 'green', 'red', 'mirror'))
    ST.gold_leaf(pt, g, sheet=0.022, wear=0.3)
    ST.hair(pt, pt.part == PART['lock'], HAIR, axis=(0, 0.3, -1), k=90.0, sheen=(1.5, 0.3))
    # the viscera (below the choker): gut rings, the heart, the spongy lungs, the dark liver; a faint lantern glow
    vis = b & (z < 1.42)
    gl = (vis & (pt.N[:, 1] < 0.2)); pt.em[gl & ~pt.done] = GLOW * np.clip(1.2 - (1 - pt.ao) * 2, 0, 1)[gl & ~pt.done][:, None]
    ST.gore(pt, vis & (z > 1.12) & (z < 1.31) & (np.abs(P[:, 0]) < 0.04) & (P[:, 1] < -0.03), R=HEART, wet=1.0)
    ST.gore(pt, vis & (z > 1.1) & (np.abs(P[:, 0]) > 0.045) & (P[:, 1] > -0.03), R=LUNG)
    ST.gore(pt, vis & (z > 1.03) & (z < 1.11) & (P[:, 1] > -0.05), R=LIVER)
    ST.gore(pt, vis & (z > 1.12), R=GUT)
    ST.gore(pt, vis, s=z * 1.0 + P[:, 0] * 0.6, R=GUT)
    # the head: hair over the crown and behind; lips, the sunken eye hollows; pale skin
    face = b & (P[:, 1] < Hn[1] - 0.02) & (z < Hn[2] + 0.13) & (np.abs(P[:, 0]) < 0.115)
    ST.hair(pt, b & ~face & ((z > Hn[2] - 0.1) | (P[:, 1] > 0.07) | (np.abs(P[:, 0]) > 0.095)), HAIR, axis=(0, 0.25, -1), k=70.0, sheen=(1.7, 0.25))
    pt.put(face & (np.abs(z - (Hn[2] - 0.04)) < 0.014) & (np.abs(P[:, 0]) < 0.045) & (P[:, 1] < Hn[1] - 0.12), LIPS, pt.base_L(k_ao=0.4) + 0.1, rough=0.3)
    for s in (1, -1):
        ec = Hn + np.array([0.048 * s, -0.12, 0.065]); r = np.linalg.norm((P - ec) * [1, 0.7, 1.3], axis=1)
        pt.put(face & (r < 0.03), PA.ramp('#4a3440', '#664c58', '#806470', '#9a7e86'), 0.2 + r * 18, rough=0.6)  # the shadowed lids
    ST.skin(pt, b, SKIN, age=0.35, pores=False)

HM.finish(arm, mesh, NAME, paint_krasue, A, ao=0.2, h=1.9, close=[(tuple(H + V(0, -0.05, 0)), 0.7, -25), ((0, 0, 1.0), 1.6, 30)])
