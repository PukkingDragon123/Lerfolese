# THE SUVANNAMACCHA (Act II): the golden mermaid of the Ramakien's sea, queen of the fish. Above the waist a court
# dancer (crown, ear flames, collar, a brocade breast-cloth, arm bands, black hair down her back); below it a long
# golden fish tail laid in an S across the ground and lifting into a great forked kranok fin, with gilt fins along its
# ridge and at the hips. Gold scales rimmed in red lacquer, a pale pearl belly. Rig: hips, spine, chest, neck, head,
# uarm/farm/hand L|R (the Limbo names, no legs) and tail1-6 (the tail swings as a chain).
#   blender -b --factory-startup --python tools/blender/suvannamaccha.py [-- --preview --noexport]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU, himma as HM
from kit import V

A = K.args(); K.reset(); NAME = 'suvannamaccha'
PART = {'body': 0, 'gold': 1, 'eye': 2, 'fin': 3, 'jewel': 4}
G, JW = PART['gold'], PART['jewel']
J = dict(hips=V(0, 0.05, 0.96), spine=V(0, 0.03, 1.12), chest=V(0, 0.0, 1.3), neck=V(0, 0.02, 1.5), head=V(0, 0.0, 1.59), top=V(0, -0.01, 1.82),
         sh=V(0.18, 0.02, 1.44), el=V(0.33, 0.08, 1.22), wr=V(0.42, -0.02, 1.04), ha=V(0.45, -0.08, 0.96))
m = HM.mx; H = J['head']
TP = [V(0, 0.05, 0.96), V(0, 0.08, 0.8), V(0, 0.16, 0.55), V(0, 0.3, 0.26), V(0.12, 0.52, 0.13), V(0.24, 0.8, 0.11), V(0.12, 1.08, 0.1), V(-0.12, 1.28, 0.1), V(-0.3, 1.46, 0.16), V(-0.38, 1.6, 0.27)]
TAILC = K.catmull(TP, 60)
def tail_r(t):
    if t < 0.12: return 0.15 + 0.06 * t / 0.12
    if t < 0.3: return 0.21 - 0.02 * (t - 0.12) / 0.18
    return 0.19 * (1 - (t - 0.3) / 0.7) ** 1.1 + 0.035

# ---------------------------------------------------------------- flesh: the dancer above, the fish below, one skin
tkey = [(0.0, (0.15, 0.11)), (0.25, (0.13, 0.1)), (0.55, (0.155, 0.11)), (0.8, (0.17, 0.105)), (1.0, (0.065, 0.06))]
def tprof(t):
    for (t0, a), (t1, b) in zip(tkey, tkey[1:]):
        if t <= t1: k = (t - t0) / (t1 - t0); return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)
    return tkey[-1][1]
fl = [K.loft('torso', [V(0, 0.05, 0.92), V(0, 0.03, 1.1), V(0, 0.0, 1.28), V(0, 0.01, 1.42), V(0, 0.02, 1.54)], tprof, sides=12, n=12, up=(1, 0, 0)),
      K.loft('tail', TAILC, lambda t: (tail_r(t) * 1.05, tail_r(t) * (0.85 if t > 0.3 else 1.0)), sides=12, up=(0, 0, 1)),
      K.loft('hairfall', [H + V(0, 0.06, 0.14), H + V(0, 0.12, 0.0), V(0, 0.13, 1.4), V(0, 0.12, 1.2), V(0, 0.1, 1.08)], lambda t: (0.11 - 0.04 * t, 0.045 - 0.02 * t), sides=10, n=12, up=(1, 0, 0))]
fl += HU.mirror(lambda s, L: [K.ellipsoid('bust', (0.065 * s, -0.08, 1.33), (0.065, 0.05, 0.055)), K.ellipsoid('shoulder', m(J['sh'], s), (0.065, 0.065, 0.065)),
                              HU.limb('uarm', m(J['sh'], s), m(J['el'], s), 0.054, 0.043, 0.009, 0.4, sides=8), HU.limb('farm', m(J['el'], s), m(J['wr'], s), 0.045, 0.032, 0.006, 0.3, sides=8),
                              K.ellipsoid('palm', m(J['wr'], s) + V(0.015 * s, -0.04, -0.04), (0.027, 0.052, 0.047), rot=(0.9, 0, 0))])
fl += [K.ellipsoid('skull', H + V(0, 0.02, 0.065), (0.09, 0.105, 0.105)), K.ellipsoid('face', H + V(0, -0.05, 0.02), (0.08, 0.064, 0.1)),
       K.ellipsoid('nose', H + V(0, -0.105, 0.025), (0.011, 0.015, 0.024)), K.ellipsoid('chin', H + V(0, -0.085, -0.065), (0.042, 0.037, 0.032)),
       K.loft('neck', [J['neck'] - V(0, 0, 0.04), J['head'] + V(0, 0.02, 0.0)], lambda t: (0.045, 0.048), sides=8, n=4, up=(1, 0, 0))]
body = K.flesh(fl, NAME, voxel=0.0082, smooth=3, smooth_k=0.5, tris=14000)

# ---------------------------------------------------------------- hard parts: fins, regalia, eyes, hands
hard = []
Fr = K.rmf(TAILC); NT = len(TAILC)
BONES = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6']
bone_at = lambda u: BONES[min(5, int(u * 6))]
# the great tail fin: two forked kranok lobes and a crest between, rising from the tip
tip = TAILC[-1]; tdir = (TAILC[-1] - TAILC[-4]).normalized()
for sgn in (1, -1):
    up = (V(0, 0, 1) * 0.9 + V(-tdir.y, tdir.x, 0) * 0.45 * sgn).normalized()
    hard.append(K.plate('caudal', K.kranok_outline(0.62, 0.3, 0.2 * sgn, 2, 12), 0.016, inset=0.26, relief=0.45, part=PART['fin'], bone='tail6',
                        place=K.placer(tip - tdir * 0.04, V(-tdir.y, tdir.x, 0) * sgn, (up + tdir * 0.5).normalized(), bend=0.0, bow=-0.4)))
hard.append(K.plate('caudal2', K.kranok_outline(0.4, 0.18, 0.1, 1, 10), 0.014, inset=0.3, relief=0.45, part=G, bone='tail6', place=K.placer(tip, V(-tdir.y, tdir.x, 0), (V(0, 0, 1) + tdir * 0.7).normalized(), bend=0.0)))
# gilt fins along the ridge of the tail (on its upper side) and two pectoral flames at the hips
for j in range(11):
    u = 0.32 + 0.6 * j / 10; i = int(u * (NT - 1)); p = TAILC[i]; t = Fr[i][0]; r = tail_r(u)
    sz = 0.1 + 0.06 * math.sin(j / 10 * math.pi)
    hard.append(K.plate('dorsal', K.kranok_outline(sz, sz * 0.55, sz * 0.3, 1, 8), 0.01, part=PART['fin'], bone=bone_at(u), place=K.placer(p + V(0, 0, r * 0.78), -t, V(0, 0, 1), bend=0.0)))
for s in (1, -1):
    hard.append(K.plate('pectoral', K.kranok_outline(0.34, 0.16, 0.1 * s, 2, 10), 0.012, inset=0.28, relief=0.4, part=PART['fin'], bone='tail1',
                        place=K.placer(V(0.17 * s, 0.1, 0.72), V(0, 1, 0.2), V(0.8 * s, 0.25, -0.5), bend=0.0, bow=-0.5)))
for s, L in ((1, 'L'), (-1, 'R')):
    hard.append(K.ellipsoid('eye', H + V(0.034 * s, -0.1, 0.047), (0.015, 0.009, 0.01), part=PART['eye'], bone='head'))
    hard.append(K.plate('earflame', K.kranok_outline(0.19, 0.075, -0.065 * s, 2, 8), 0.008, part=G, bone='head', place=K.placer(H + V(0.09 * s, 0.0, 0.04), V(0, -1, 0.1), V(0.3 * s, 0.25, -1), bend=0.0)))
    hard.append(K.plate('kundala', K.leaf_outline(0.075, 0.036, 6), 0.008, inset=0.3, relief=0.5, part=G, bone='head', place=K.placer(H + V(0.087 * s, 0.0, 0.0), V(0, -1, 0), V(0, 0, -1), bend=0.0)))
    el, wr, sh = m(J['el'], s), m(J['wr'], s), m(J['sh'], s)
    hard.append(HU.ring('armband', sh.lerp(el, 0.55), el - sh, 0.05, 0.036, 0.014, part=G, bone='uarm' + L, lobes=6, lobe_k=0.2))
    hard.append(HU.ring('bracelet', el.lerp(wr, 0.9), wr - el, 0.034, 0.03, 0.012, part=G, bone='farm' + L))
    hard.append(K.plate('epaulette', K.kranok_outline(0.18, 0.085, 0.06 * s, 1, 8), 0.01, part=G, bone='uarm' + L, place=K.placer(sh + V(0.02 * s, 0, 0.05), V(0, -1, 0), V(0.6 * s, 0.1, 1), bend=0.0)))
    hard.append(K.plate('fingers', K.leaf_outline(0.105, 0.052, 6), 0.012, part=PART['body'], bone='hand' + L, place=K.placer(wr + V(0.015 * s, -0.06, -0.06), V(1 * s, 0, 0), V(0, -0.8, 0.6), bend=0.0, bow=-1.5)))
hard.append(K.lathe('collar', [(0.05, 0.02), (0.115, 0.0), (0.17, -0.035), (0.175, -0.05), (0.1, -0.025), (0.05, 0.0)], sides=20, c=(0, 0.02, 1.49), part=G, bone='chest', lobe=lambda th, i: 1 + 0.12 * max(0.0, math.cos(10 * th)), sy=0.8))
hard += ST.pendants(K, lambda t: (V(math.sin((t - 0.5) * 2.3) * 0.16, -math.cos((t - 0.5) * 2.3) * 0.13 + 0.02, 1.45), V(math.cos((t - 0.5) * 2.3), math.sin((t - 0.5) * 2.3), 0), V(0, -0.25, -1)), 9, 0.06, 'chest', G)
hard.append(HU.ring('belt', V(0, 0.05, 0.96), V(0, 0, 1), 0.155, 0.05, 0.02, sides=18, part=G, bone='hips', sx=1.0, sy=0.8, lobes=9, lobe_k=0.1))
hard += ST.pendants(K, lambda t: (V(math.sin((t - 0.5) * 2.4) * 0.16, -math.cos((t - 0.5) * 2.4) * 0.13 + 0.05, 0.94), V(math.cos((t - 0.5) * 2.4), math.sin((t - 0.5) * 2.4), 0), V(0, -0.2, -1)), 7, 0.08, 'hips', G,
                    outline=lambda sz: K.kranok_outline(sz, sz * 0.45, 0.0, 1, 7))
hard += HM.chada(H + V(0, 0.01, 0.15), 0.095, 0.36, G, JW, bone='head', tiers=4)

# ---------------------------------------------------------------- the rig
rows = HU.human_rows(J)
prev = 'hips'; TJ = [TAILC[int(u * (NT - 1))] for u in (0.05, 0.22, 0.4, 0.56, 0.72, 0.88, 1.0)]
for i in range(6): rows.append((f'tail{i + 1}', prev, tuple(TJ[i]), tuple(TJ[i + 1]))); prev = f'tail{i + 1}'
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, hard, arm)

# ---------------------------------------------------------------- the paint
SKIN = PA.ramp('#3a1e14', '#6a3c26', '#9a6040', '#c08660', '#dcaa82', '#f0caa4', '#fde6cc')
SCALE = PA.ramp('#2a1404', '#4e2a08', '#7a480e', '#a86e18', '#d09a2a', '#ecc450', '#fae69a', '#fffadc')
PEARLB = PA.ramp('#3a3440', '#6a6078', '#a49ab8', '#d8d0e8', '#f4f0fc')
FIN = PA.ramp('#2a0606', '#4a0c0a', '#741810', '#a02a18', '#c84a24', '#e47a3a', '#f6b060')
HAIR = PA.ramp('#040408', '#0a0a12', '#12121e', '#1c1c2c', '#2a2a40', '#3e3e58')
IRIS = PA.ramp('#0a0604', '#1e120a', '#3a2412')

def paint_mermaid(pt):
    P = pt.P; z = P[:, 2]; b = pt.part == PART['body']; Hn = np.array(tuple(H))
    ST.eye(pt, pt.part == PART['eye'], tuple(H + V(0.0, -0.105, 0.047)), (0, -1, 0.0), IRIS, iris_r=0.8, pupil_r=0.3, sclera=PA.ramp('#2a1a10', '#5a3a24'))
    ST.jewels(pt, pt.part == JW, colors=('red', 'blue', 'green'))
    g = pt.part == G
    ST.glass_mosaic(pt, g & pt.inner, colors=('red', 'blue', 'mirror', 'red'))
    ST.gold_leaf(pt, g, sheet=0.025, wear=0.3)
    fn = pt.part == PART['fin']
    fu, fv = pt.ex.get('fu', np.zeros(pt.n)), pt.ex.get('fv', np.zeros(pt.n))
    ST.glass_mosaic(pt, fn & pt.inner & (fv > 0.55), colors=('red', 'amber', 'red'))
    ST.feathers(pt, fn, fu, fv, FIN, tip=ST.GOLD, shaft=ST.GOLD_DIM, barb=30.0)  # fin rays
    face = b & (np.linalg.norm(P - Hn, axis=1) < 0.17)
    pt.put(face & (np.abs(P[:, 0]) < 0.02) & (np.abs(z - (Hn[2] - 0.032)) < 0.0065) & (P[:, 1] < Hn[1] - 0.075), PA.ramp('#4a0c10', '#8a2028', '#b83a40'), pt.base_L(k_ao=0.3), rough=0.4)
    pt.put(face & (np.abs(z - (Hn[2] + 0.08)) < 0.0085) & (np.abs(P[:, 0]) > 0.016) & (np.abs(P[:, 0]) < 0.064) & (P[:, 1] < Hn[1] - 0.055), PA.ramp('#100808', '#2a1a14'), 0.4)
    ST.hair(pt, b & (((z > Hn[2] + 0.045) & (P[:, 1] > Hn[1] - 0.045)) | ((P[:, 1] > 0.07) & (z > 1.06) & (z < Hn[2]) & (np.abs(P[:, 0]) < 0.13))), HAIR, axis=(0, 0.2, -1), k=80.0, sheen=(1.6, 0.25))
    ST.brocade(pt, b & (z > 1.2) & (z < 1.4) & (np.abs(P[:, 0]) < 0.2) & (P[:, 1] < 0.1), PA.ramp('#06102a', '#0c1c4a', '#16306e', '#244a92', '#3a68b4'), cell=0.03, stripe_axis=2, stripes=[(1.2, 1.22), (1.38, 1.4)])
    # the fish: gold scales in tail coordinates, a pale pearl belly underneath
    s_, arc, bel = HM.body_coords([np.array([tuple(p) for p in TAILC])], P, belly_dir=(0, -0.3, -1))
    fish = b & (z < 0.97)
    ST.scales(pt, fish, s_, arc, SCALE, rim=ST.LACQ_RED, h=0.036, w=0.042, belly=bel & fish & (pt.N[:, 2] < -0.1), belly_R=PEARLB)
    ST.skin(pt, b, SKIN, age=0.25, pores=False)

HM.finish(arm, mesh, NAME, paint_mermaid, A, ao=0.18, h=1.9, close=[(tuple(H + V(0, -0.05, 0.05)), 0.6, -25), ((0, 0.6, 0.5), 2.2, 35)])
