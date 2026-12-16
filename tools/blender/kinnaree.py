# THE KINNAREE (Act II): the swan-maiden of the lotus lake. Above the waist a slender dancer (a woman, about 2.2 m with
# her crown) in the gilded regalia of the Thai court dance: a tall pointed chada crown with ear flames, a broad collar,
# crossed breast chains, arm bands and bracelets, the hands bent back in a dancer's gesture; below the waist a swan's
# feathered body on long bird legs with gripping talons, a fan of tail plumes and two swan wings rising from her back.
# Rig: the Limbo human names (hips..head, uarm/farm/hand, thigh/shin/foot = the bird legs) plus wing1/wing2 L|R and
# tail1-2, so the acting layer walks her, spreads her arms in a gust, and her own layer beats the wings.
#   blender -b --factory-startup --python tools/blender/kinnaree.py
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU
from kit import V

A = K.args(); K.reset(); NAME = 'kinnaree'
PART = {'body': 0, 'gold': 1, 'eye': 2, 'feather': 3, 'talon': 4, 'jewel': 5}
G, FE = PART['gold'], PART['feather']
J = dict(hips=V(0, 0.05, 1.02), spine=V(0, 0.03, 1.2), chest=V(0, 0.0, 1.4), neck=V(0, 0.02, 1.62), head=V(0, 0.0, 1.71), top=V(0, -0.01, 1.92),
         sh=V(0.17, 0.02, 1.55), el=V(0.3, 0.06, 1.32), wr=V(0.4, 0.0, 1.12), ha=V(0.42, -0.06, 1.03),
         hip=V(0.1, 0.06, 0.94), kn=V(0.12, -0.08, 0.64), an=V(0.12, 0.1, 0.22), to=V(0.12, -0.12, 0.02))
m = lambda p, s: Vector((p.x * s, p.y, p.z))

# ---------------------------------------------------------------- the body: dancer above, swan below
tkey = [(0.0, (0.13, 0.1)), (0.25, (0.12, 0.095)), (0.55, (0.15, 0.11)), (0.8, (0.16, 0.1)), (1.0, (0.06, 0.055))]
def tprof(t):
    for (t0, a), (t1, b) in zip(tkey, tkey[1:]):
        if t <= t1: k = (t - t0) / (t1 - t0); return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)
    return tkey[-1][1]
parts = [K.loft('torso', [V(0, 0.04, 1.06), V(0, 0.02, 1.22), V(0, 0.0, 1.4), V(0, 0.01, 1.55), V(0, 0.02, 1.66)], tprof, sides=12, n=12, up=(1, 0, 0)),
         K.ellipsoid('swan', (0, 0.12, 0.92), (0.21, 0.34, 0.2)), K.ellipsoid('rump', (0, 0.38, 1.0), (0.16, 0.22, 0.15)), K.ellipsoid('breastfeathers', (0, -0.08, 0.96), (0.19, 0.17, 0.18))]
parts += HU.mirror(lambda s, L: [K.ellipsoid('bust', (0.06 * s, -0.07, 1.43), (0.06, 0.045, 0.05)), K.ellipsoid('shoulder', m(J['sh'], s), (0.06, 0.06, 0.06)),
                                 HU.limb('uarm', m(J['sh'], s), m(J['el'], s), 0.05, 0.04, 0.008, 0.4, sides=8), HU.limb('farm', m(J['el'], s), m(J['wr'], s), 0.042, 0.03, 0.006, 0.3, sides=8),
                                 K.ellipsoid('palm', m(J['wr'], s) + V(0.015 * s, -0.04, -0.04), (0.025, 0.05, 0.045), rot=(0.9, 0, 0)),
                                 *HU.bird_leg(m(J['hip'], s), m(J['kn'], s), m(J['an'], s), m(J['to'], s) + V(0, -0.01, -0.005), k=0.74)])
H = J['head']
parts += [K.ellipsoid('skull', H + V(0, 0.02, 0.06), (0.085, 0.1, 0.1)), K.ellipsoid('face', H + V(0, -0.05, 0.02), (0.075, 0.06, 0.095)),
          K.ellipsoid('nose', H + V(0, -0.1, 0.025), (0.01, 0.014, 0.022)), K.ellipsoid('chin', H + V(0, -0.08, -0.06), (0.04, 0.035, 0.03)),
          K.loft('neck', [J['neck'] - V(0, 0, 0.04), J['head'] + V(0, 0.02, 0.0)], lambda t: (0.042, 0.045), sides=8, n=4, up=(1, 0, 0))]
body = K.flesh(parts, NAME, voxel=0.0076, smooth=3, smooth_k=0.5, tris=12500)

# ---------------------------------------------------------------- regalia, eyes, fingers, talons, wings, tail plumes
hard = []
for s, L in ((1, 'L'), (-1, 'R')):
    hard.append(K.ellipsoid('eye', H + V(0.032 * s, -0.095, 0.045), (0.014, 0.008, 0.009), part=PART['eye'], bone='head'))
    hard.append(K.plate('earflame', K.kranok_outline(0.18, 0.07, -0.06 * s, 2, 8), 0.008, part=G, bone='head', place=K.placer(H + V(0.085 * s, 0.0, 0.04), V(0, -1, 0.1), V(0.3 * s, 0.25, -1), bend=0.0)))
    el, wr, sh = m(J['el'], s), m(J['wr'], s), m(J['sh'], s)
    hard.append(HU.ring('armband', sh.lerp(el, 0.55), el - sh, 0.047, 0.035, 0.014, part=G, bone='uarm' + L, lobes=6, lobe_k=0.2))
    hard.append(HU.ring('bracelet', el.lerp(wr, 0.9), wr - el, 0.032, 0.03, 0.012, part=G, bone='farm' + L))
    hard.append(K.plate('epaulette', K.kranok_outline(0.17, 0.08, 0.06 * s, 1, 8), 0.01, part=G, bone='uarm' + L, place=K.placer(sh + V(0.02 * s, 0, 0.05), V(0, -1, 0), V(0.6 * s, 0.1, 1), bend=0.0)))
    # the dancer's hand: four fingers in one sweep, bent back, the thumb apart
    hard.append(K.plate('fingers', K.leaf_outline(0.1, 0.05, 6), 0.012, part=PART['body'], bone='hand' + L, place=K.placer(wr + V(0.015 * s, -0.06, -0.06), V(1 * s, 0, 0), V(0, -0.8, 0.6), bend=0.0, bow=-1.5)))
    # talons: three toes forward, one back
    an, to = m(J['an'], s), m(J['to'], s)
    for k in (-1, 0, 1):
        tip = to + V(0.05 * k, -0.09 + abs(k) * 0.02, 0.0)
        hard.append(K.loft('toe', [to + V(0, 0.04, 0.02), tip], lambda t: (0.016 * (1 - t) + 0.006, 0.012 * (1 - t) + 0.005), sides=5, n=4, part=PART['talon'], bone='foot' + L))
    hard.append(K.loft('heeltoe', [to + V(0, 0.04, 0.02), to + V(0, 0.12, 0.0)], lambda t: (0.012 * (1 - t) + 0.004, 0.01), sides=5, n=3, part=PART['talon'], bone='foot' + L))
    # the swan wing: three tiers of feathers on wing1 (the arm of the wing) and long primaries on wing2
    root = V(0.08 * s, 0.12, 1.48); w1 = V(0.4 * s, 0.2, 1.72); w2 = V(0.78 * s, 0.28, 1.98)
    span1 = (w1 - root).normalized(); span2 = (w2 - w1).normalized()
    for row, (k_n, L0, W0, dz) in enumerate(((11, 0.14, 0.1, 0.03), (9, 0.22, 0.13, 0.0), (8, 0.34, 0.15, -0.05))):
        for k in range(k_n):
            t = k / (k_n - 1); p = root.lerp(w1, t) + V(0, 0.02 + 0.015 * row, dz)
            F = V(0.35 * s, 0.12, -1).normalized(); F = (F - span1 * span1.dot(F)).normalized()
            hard.append(K.plate('covert', K.leaf_outline(L0 + 0.08 * t, W0, 7), 0.008, part=FE, bone='wing1' + L, place=K.placer(p, span1, F, bend=0.0, bow=-0.4)))
    for k in range(16):
        t = k / 15; p = w1.lerp(w2, t) + V(0, 0.05 + 0.008 * (k % 2), 0)
        F = V((0.25 + 0.5 * t) * s, 0.15, -1 + 0.55 * t).normalized(); F = (F - span2 * span2.dot(F) * 0.7).normalized()
        hard.append(K.plate('primary', K.leaf_outline(0.5 + 0.3 * t, 0.17, 8, notch=0.25), 0.008, part=FE, bone='wing2' + L, place=K.placer(p, span2, F, bend=0.0, bow=-0.3)))
# detail: a fringe of pendants under the collar, ear pendants, crown cabochons, tassels from the belt
JW = PART['jewel']
hard += ST.pendants(K, lambda t: (V(math.sin((t - 0.5) * 2.3) * 0.15, -math.cos((t - 0.5) * 2.3) * 0.12 + 0.02, 1.56), V(math.cos((t - 0.5) * 2.3), math.sin((t - 0.5) * 2.3), 0), V(0, -0.25, -1)), 9, 0.06, 'chest', G)
for s in (1, -1):
    hard.append(K.plate('kundala', K.leaf_outline(0.07, 0.035, 6), 0.008, inset=0.3, relief=0.5, part=G, bone='head', place=K.placer(H + V(0.082 * s, 0.0, 0.0), V(0, -1, 0), V(0, 0, -1), bend=0.0)))
    hard.append(K.plate('tassel', K.kranok_outline(0.2, 0.07, 0.05 * s, 1, 8), 0.01, inset=0.3, relief=0.4, part=G, bone='hips', place=K.placer(V(0.1 * s, -0.1, 1.06), V(1, 0.2 * s, 0), V(0.15 * s, -0.2, -1), bend=0.0, bow=0.5)))
for j in range(10):
    a = j / 10 * math.tau
    hard.append(K.ellipsoid('cab', V(math.cos(a) * 0.1, math.sin(a) * 0.1, 1.83), (0.01, 0.01, 0.01), seg=6, rings=4, part=JW, bone='head'))
# collar, breast chains, waist belt, the crown
hard.append(K.lathe('collar', [(0.05, 0.02), (0.11, 0.0), (0.16, -0.035), (0.165, -0.05), (0.1, -0.025), (0.05, 0.0)], sides=20, c=(0, 0.02, 1.6), part=G, bone='chest', lobe=lambda th, i: 1 + 0.12 * max(0.0, math.cos(10 * th)), sy=0.8))
for s in (1, -1):
    chain = [V(0.13 * s, -0.04, 1.58), V(0.05 * s, -0.14, 1.42), V(-0.06 * s, -0.12, 1.24), V(-0.12 * s, -0.03, 1.12)]
    hard.append(K.loft('sangwan', K.catmull(chain, 12), lambda t: (0.012, 0.012), sides=5, part=G, bone='chest'))
hard.append(HU.ring('belt', V(0, 0.04, 1.08), V(0, 0, 1), 0.13, 0.045, 0.02, sides=18, part=G, bone='hips', sx=1.0, sy=0.85, lobes=9, lobe_k=0.1))
hard.append(K.plate('belly_flame', K.kranok_outline(0.22, 0.12, 0.0, 1, 8), 0.012, inset=0.3, relief=0.4, part=G, bone='hips', place=K.placer(V(0, -0.11, 1.07), V(1, 0, 0), V(0, -0.25, -1), bend=0.0, bow=0.6)))
hard.append(K.lathe('crown', [(0.093, 1.79), (0.098, 1.82), (0.088, 1.86), (0.072, 1.9), (0.078, 1.92), (0.058, 1.97), (0.062, 1.99), (0.04, 2.05), (0.044, 2.07), (0.024, 2.13), (0.008, 2.22), (0.002, 2.26)],
                    sides=12, part=G, bone='head', lobe=lambda th, i: 1 + 0.08 * max(0.0, math.cos(8 * th)) * (i % 2)))
# the tail: a fan of long plumes curving up behind her
for k in range(9):
    a = (k / 8 - 0.5) * 1.5; d = V(math.sin(a) * 0.55, 0.75, 0.55 + 0.25 * math.cos(a)).normalized(); L_ = 0.5 + 0.2 * math.cos(a)
    hard.append(K.plate('plume', K.leaf_outline(L_, 0.11, 8, notch=0.25), 0.008, part=FE, bone='tail2' if abs(k - 4) < 3 else 'tail1',
                        place=K.placer(V(0, 0.42, 1.04), V(math.cos(a), -math.sin(a) * 0.3, 0), d, bend=0.0, bow=-0.5)))

# ---------------------------------------------------------------- the rig
rows = HU.human_rows(J)
for s, L in ((1, 'L'), (-1, 'R')):
    rows += [('wing1' + L, 'chest', (0.08 * s, 0.12, 1.48), (0.4 * s, 0.2, 1.72)), ('wing2' + L, 'wing1' + L, (0.4 * s, 0.2, 1.72), (0.78 * s, 0.28, 1.98))]
rows += [('tail1', 'hips', (0, 0.3, 1.0), (0, 0.42, 1.04)), ('tail2', 'tail1', (0, 0.42, 1.04), (0, 0.6, 1.3))]
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, hard, arm, bones_auto=[r[0] for r in rows if not r[0].startswith(('wing', 'tail'))])

# ---------------------------------------------------------------- the paint
SKIN = PA.ramp('#3a1e14', '#6a3c26', '#9a6040', '#c08660', '#dcaa82', '#f0caa4', '#fde6cc')
WHITE = PA.ramp('#5a5e70', '#868ca0', '#b0b6c6', '#d2d8e2', '#eaeef4', '#f8f9fc', '#ffffff')
TIP = PA.ramp('#2a1608', '#5a3a14', '#9a7020', '#d0a030', '#f0d070')
TALON = PA.ramp('#1a1208', '#3a2810', '#6a4a1c', '#9a7030', '#c89a48')
IRIS = PA.ramp('#0a0604', '#1e120a', '#3a2412')

def paint_kinnaree(pt):
    P = pt.P; z = P[:, 2]; b = pt.part == PART['body']; Hn = np.array(tuple(H))
    ST.eye(pt, pt.part == PART['eye'], tuple(H + V(0.0, -0.1, 0.045)), (0, -1, 0.0), IRIS, iris_r=0.8, pupil_r=0.3, sclera=PA.ramp('#2a1a10', '#5a3a24'))
    ST.ivory(pt, pt.part == PART['talon'], R=TALON)
    ST.jewels(pt, pt.part == PART['jewel'], colors=('red', 'green', 'red'))
    g = pt.part == G
    ST.glass_mosaic(pt, g & pt.inner, colors=('red', 'green', 'red', 'mirror'), w=0.012, h=0.009)
    ST.gold_leaf(pt, g, sheet=0.025, wear=0.25)
    fe = pt.part == FE
    fu, fv = pt.ex.get('fu', np.zeros(pt.n)), pt.ex.get('fv', np.zeros(pt.n))
    ST.feathers(pt, fe, fu, fv, WHITE, tip=TIP, shaft=ST.GOLD_DIM, barb=40.0)
    # the face: lips, brows; the dancer's black hair under the crown
    face = b & (np.linalg.norm(P - Hn, axis=1) < 0.16)
    pt.put(face & (np.abs(P[:, 0]) < 0.018) & (np.abs(z - (Hn[2] - 0.03)) < 0.006) & (P[:, 1] < Hn[1] - 0.07), PA.ramp('#4a0c10', '#8a2028', '#b83a40'), pt.base_L(k_ao=0.3), rough=0.4)
    pt.put(face & (np.abs(z - (Hn[2] + 0.075)) < 0.008) & (np.abs(P[:, 0]) > 0.015) & (np.abs(P[:, 0]) < 0.06) & (P[:, 1] < Hn[1] - 0.05), PA.ramp('#100808', '#2a1a14'), 0.4)
    pt.put(b & (z > Hn[2] + 0.04) & (P[:, 1] > Hn[1] - 0.04), PA.ramp('#06060a', '#100e16', '#1e1a26', '#2e2a3a'), pt.base_L(k_ao=0.6) + (np.sin(P[:, 2] * 300) > 0.6) * 0.15, rough=0.4)
    ST.brocade(pt, b & (z > 1.27) & (z < 1.5) & (np.abs(P[:, 0]) < 0.2) & (P[:, 1] < 0.12), PA.ramp('#2a0608', '#4e0c12', '#7a1820', '#a42a2c', '#c84a3a'), cell=0.03, stripe_axis=2, stripes=[(1.27, 1.29), (1.48, 1.5)])
    # the swan below the waist (and the legs: scaly bird skin)
    LEG = PA.ramp('#2a1a0a', '#4e3214', '#7a5420', '#a87a30', '#cfa048')
    hem = 0.44 + (PA.vnoise(P * 26, 3.0) - 0.5) * 0.07
    for s in (1, -1):  # scutella down each tarsus, reticulate scales up the drumstick to the ragged hem of white thigh down
        an, to = m(J['an'], s), m(J['to'], s) + V(0, 0.06, 0.02)
        ST.shank(pt, b & (z < an.z + 0.02) & (P[:, 0] * s > 0), an, to, LEG, rim=PA.ramp('#6a4a14', '#c09030', '#f0d068'), h=0.018, r=0.026)
    ST.skin(pt, b & (z < hem), LEG, age=0.6)
    ST.plumage(pt, b & (z < 1.1), WHITE, tip=PA.ramp('#a4a8b6', '#d6dae2'), size=0.03)
    ST.skin(pt, b, SKIN, age=0.25, pores=False)

PA.texture(mesh, NAME, 1024, paint_kinnaree, ao_dist=0.18)
K.limit_weights(mesh)
if not A['nopng']: K.export(arm, mesh, NAME)
if A['preview']: K.preview(mesh, NAME, A['out'] or '/tmp/thai', h=2.3, close=[(tuple(H + V(0, -0.05, 0.05)), 0.6, -25), ((0, 0.1, 1.2), 2.0, 35)])
