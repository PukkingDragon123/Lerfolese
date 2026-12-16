# THE HERA (Act II): the crocodile-naga of the Himmapan rivers. A long armoured crocodile (about 3.5 m nose to tail) on
# four sprawling clawed legs, with a naga's regalia grown out of it: a gilt kranok crest standing on the skull, flame
# ears and a flame beard, a row of gilt fins down the back to the tail, a jewelled collar behind the head. Bronze-olive
# keeled back scutes, pale banded belly plates, interlocking teeth, gold slit-eyes. Rig: the singha's quadruped names
# (pelvis, spine1-3, neck1-2, head, jaw, tail1-5, farm/fore/fpaw, thigh/shin/hock).
#   blender -b --factory-startup --python tools/blender/hera.py [-- --preview --noexport]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU, himma as HM
from kit import V

A = K.args(); K.reset(); NAME = 'hera'
PART = {'body': 0, 'gold': 1, 'eye': 2, 'fang': 3, 'jewel': 4}
G = PART['gold']
J = dict(pelvis=V(0, 0.45, 0.42), spine1=V(0, 0.15, 0.45), spine2=V(0, -0.15, 0.46), spine3=V(0, -0.45, 0.44), neck1=V(0, -0.66, 0.43), neck2=V(0, -0.82, 0.43), head=V(0, -0.96, 0.44),
         farm=V(0.24, -0.46, 0.36), fore=V(0.46, -0.5, 0.25), fpaw=V(0.5, -0.56, 0.05), ftoe=V(0.5, -0.72, 0.02),
         thigh=V(0.23, 0.42, 0.38), shin=V(0.5, 0.42, 0.27), hock=V(0.54, 0.56, 0.06), htoe=V(0.54, 0.4, 0.02))
m = HM.mx
SPINE = K.catmull([V(0.08, 2.05, 0.07), V(0.1, 1.6, 0.15), V(0.02, 1.05, 0.29), V(0, 0.45, 0.42), V(0, 0.0, 0.46), V(0, -0.45, 0.44), V(0, -0.76, 0.43), V(0, -0.93, 0.44)], 70)
KEY = [(0.0, 0.02, 0.035), (0.2, 0.07, 0.095), (0.53, 0.19, 0.19), (0.68, 0.3, 0.2), (0.84, 0.27, 0.19), (0.94, 0.17, 0.15), (1.0, 0.15, 0.13)]
def prof(t):
    for (t0, w0, h0), (t1, w1, h1) in zip(KEY, KEY[1:]):
        if t <= t1: k = (t - t0) / (t1 - t0); k = k * k * (3 - 2 * k); return (w0 + (w1 - w0) * k, h0 + (h1 - h0) * k, 0, 0.0)
    return KEY[-1][1:] + (0, 0)
fl = [K.loft('body', SPINE, prof, sides=14, up=(1, 0, 0), shape=lambda th, t: 1 - 0.12 * max(0.0, -math.sin(th)) ** 2 + 0.06 * max(0.0, math.sin(th)) ** 8)]
fl += [K.ellipsoid('ribs', (0, -0.2, 0.4), (0.3, 0.42, 0.16)), K.ellipsoid('hips', (0, 0.42, 0.4), (0.24, 0.24, 0.16))]
def leg(s, L):
    q = lambda p: m(p, s)
    return [K.ellipsoid('shoulder', q(J['farm']) + V(0.02 * s, 0, 0.02), (0.11, 0.14, 0.1)), HU.limb('farm', q(J['farm']), q(J['fore']), 0.1, 0.075, 0.025, 0.35, sides=9),
            HU.limb('fore', q(J['fore']), q(J['fpaw']), 0.07, 0.05, 0.012, 0.3, sides=8), K.loft('fhand', [q(J['fpaw']) + V(0, 0.04, -0.01), q(J['ftoe']) + V(0, 0.02, 0.0)], lambda t: (0.065 + 0.02 * t, 0.035 - 0.01 * t), sides=8, n=5, up=(0, 0, 1)),
            K.ellipsoid('haunch', q(J['thigh']) + V(0.03 * s, 0.02, -0.02), (0.13, 0.17, 0.12)), HU.limb('thigh', q(J['thigh']), q(J['shin']), 0.12, 0.085, 0.03, 0.35, sides=9),
            HU.limb('shin', q(J['shin']), q(J['hock']), 0.08, 0.055, 0.015, 0.3, sides=8), K.loft('hfoot', [q(J['hock']) + V(0, 0.06, -0.01), q(J['htoe'])], lambda t: (0.07 + 0.025 * t, 0.035 - 0.012 * t), sides=8, n=5, up=(0, 0, 1))]
fl += HU.mirror(leg)
# the head: a long armoured snout over an underslung lower jaw (the gap is the mouth), knuckled eye turrets, the nose knob
HD = [V(0, -0.9, 0.44), V(0, -1.08, 0.425), V(0, -1.32, 0.39), V(0, -1.56, 0.36), V(0, -1.66, 0.35)]
fl.append(K.loft('snout', HD, lambda t: (0.165 - 0.09 * t ** 0.8 + 0.012 * math.sin(t * 9) * (t > 0.6), 0.1 - 0.05 * t, 0, 0.0), sides=12, n=14, up=(1, 0, 0), shape=lambda th, t: 1 - 0.25 * max(0.0, -math.sin(th)) ** 3))
fl.append(K.loft('lowjaw', [V(0, -0.88, 0.32), V(0, -1.1, 0.29), V(0, -1.36, 0.27), V(0, -1.63, 0.265)], lambda t: (0.16 - 0.095 * t ** 0.8, 0.045 - 0.015 * t), sides=10, n=10, up=(1, 0, 0)))
fl += [K.ellipsoid('nosek', (0, -1.6, 0.4), (0.05, 0.045, 0.03)), K.ellipsoid('jowl', (0, -0.9, 0.34), (0.15, 0.1, 0.07))]
fl += HU.mirror(lambda s, L: [K.ellipsoid('eyeturret', (0.07 * s, -1.0, 0.51), (0.05, 0.065, 0.045)), K.ellipsoid('cheek', (0.12 * s, -0.95, 0.39), (0.06, 0.1, 0.07))])
body = K.flesh(fl, NAME, voxel=0.0095, smooth=3, smooth_k=0.5, tris=14000)

# ---------------------------------------------------------------- hard parts: teeth, eyes, the naga's crest, fins, collar, claws
hard = []
for s, L in ((1, 'L'), (-1, 'R')):
    hard += HM.jaw_teeth(V(0.135 * s, -0.98, 0.335), V(0.06 * s, -1.6, 0.31), 13, 0.011, 'head', PART['fang'], down=1.0, side=-0.003 * s)
    hard += HM.jaw_teeth(V(0.13 * s, -1.0, 0.3), V(0.055 * s, -1.58, 0.285), 11, 0.01, 'jaw', PART['fang'], down=-1.0, side=0.004 * s)
    ec = V(0.078 * s, -1.0, 0.535)
    hard.append(K.ellipsoid('eye', ec, (0.024, 0.028, 0.02), seg=8, rings=6, part=PART['eye'], bone='head'))
    hard.append(HU.ring('lid', ec, V(0.5 * s, -0.2, 1), 0.03, 0.012, 0.01, sides=10, part=G, bone='head'))
    # flame ears behind the eye turrets, flame beard down the jaw
    hard.append(K.plate('ear', K.kranok_outline(0.26, 0.11, -0.09 * s, 2, 9), 0.014, part=G, bone='head', place=K.placer(V(0.13 * s, -0.88, 0.47), V(0, -1, 0.1), V(0.6 * s, 0.6, 0.25), bend=0.0, bow=0.4)))
    hard.append(K.plate('beard', K.kranok_outline(0.2, 0.08, 0.06 * s, 1, 8), 0.012, part=G, bone='jaw', place=K.placer(V(0.07 * s, -1.05, 0.255), V(1 * s, 0, 0), V(0.25 * s, 0.6, -1), bend=0.0, bow=0.5)))
    for paw, bone in ((m(J['ftoe'], s), 'fpaw_' + L), (m(J['htoe'], s), 'hock_' + L)):
        hard += HM.claws(paw + V(0, 0.08, 0.02), bone, PART['fang'], n=4, spread=0.04, r=0.011, length=0.05)
# the crest: a gilt kranok flame standing on the brow, two smaller flames behind it
hard.append(K.plate('crest', K.kranok_outline(0.42, 0.2, -0.14, 2, 11), 0.018, inset=0.28, relief=0.45, part=G, bone='head', place=K.placer(V(0, -1.08, 0.5), V(1, 0, 0), V(0, 0.55, 1), bend=0.0)))
for k, (y, sz) in enumerate(((-0.92, 0.26), (-0.8, 0.2))):
    hard.append(K.plate('crest2', K.kranok_outline(sz, sz * 0.5, -sz * 0.3, 1, 9), 0.014, part=G, bone='head' if k == 0 else 'neck2', place=K.placer(V(0, y, 0.52 - 0.02 * k), V(1, 0, 0), V(0, 0.75, 1), bend=0.0)))
# gilt fins down the back to the tail; gilt cabochons between them
R_ = lambda i: prof(i / (len(SPINE) - 1))[1]
BONES = ['tail5', 'tail4', 'tail3', 'tail2', 'tail1', 'pelvis', 'spine1', 'spine2', 'spine3', 'neck1']
hard += HM.fin_row(SPINE, 8, 62, 17, lambda u: 0.08 + 0.13 * math.sin(u * math.pi * 0.85 + 0.15), G, lambda u: BONES[min(9, int(u * 10))], R_, k_out=0.9)
for j in range(16):
    u = (j + 0.5) / 17; i = int(8 + 54 * u); p = SPINE[i]
    hard.append(K.ellipsoid('cab', p + V(0, 0, R_(i) * 0.95), (0.018, 0.018, 0.012), seg=8, rings=4, part=PART['jewel'], bone=BONES[min(9, int(u * 10))]))
# the jewelled collar behind the head, with a fringe of pendants over the throat
cc = V(0, -0.78, 0.44)
hard.append(HU.ring('collar', cc, V(0, -1, 0.05), 0.17, 0.05, 0.022, sides=22, part=G, bone='neck1', sx=1.1, sy=0.9, lobes=11, lobe_k=0.12))
hard += ST.pendants(K, lambda t: (cc + V(math.sin((t - 0.5) * 3.2) * 0.2, 0.0, -math.cos((t - 0.5) * 3.2) * 0.16), V(math.cos((t - 0.5) * 3.2), 0, math.sin((t - 0.5) * 3.2)), V(0, -0.1, -1)), 7, 0.11, 'neck1', G)

# ---------------------------------------------------------------- the rig
TAIL = [V(0, 0.62, 0.4), V(0.0, 0.92, 0.34), V(0.02, 1.22, 0.27), V(0.06, 1.52, 0.18), V(0.09, 1.78, 0.12), V(0.08, 2.05, 0.07)]
rows = HM.quad_rows(J, J['head'], TAIL, V(0, -1.6, 0.4), jaw=(V(0, -0.92, 0.32), V(0, -1.58, 0.27)))
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, hard, arm)
K.paint_weights(mesh, 'jaw', lambda co: 1.0 if (co.y < -0.93 and co.z < 0.312 and abs(co.x) < 0.2) else 0.0)

# ---------------------------------------------------------------- the paint
HIDE = PA.ramp('#0a0c06', '#161a0c', '#262c12', '#3a421a', '#525a24', '#6c7230', '#8c8a44', '#b4aa64')
BELLY = PA.ramp('#2a2410', '#4e4420', '#786a36', '#a49456', '#ccbc7e', '#e8dca6')
IRIS = PA.ramp('#2a2004', '#5a4808', '#8e7410', '#c4a420', '#ecd040', '#fff6a0')
MOUTH = PA.ramp('#1a0606', '#3a1010', '#62221e', '#8a3a30', '#b46050')

def paint_hera(pt):
    P = pt.P; z = P[:, 2]; b = pt.part == PART['body']
    for s in (1, -1): ST.eye(pt, (pt.part == PART['eye']) & (P[:, 0] * s > 0), (0.078 * s, -1.0, 0.535), (0.7 * s, -0.5, 0.4), IRIS, iris_r=0.9, slit=True, glow=0.3, sclera=PA.ramp('#3a2a04', '#8a6a10', '#d4aa2a'))
    ST.ivory(pt, pt.part == PART['fang'])
    ST.jewels(pt, pt.part == PART['jewel'], colors=('red', 'green', 'blue'))
    g = pt.part == G
    ST.glass_mosaic(pt, g & pt.inner, colors=('green', 'green', 'mirror', 'blue'))
    ST.gold_leaf(pt, g, sheet=0.03, wear=0.35)
    ST.mouth(pt, b & (P[:, 1] < -0.9) & (z > 0.285) & (z < 0.34) & (pt.ao < 0.55))
    s_, arc, bel = HM.body_coords([np.array([tuple(p) for p in SPINE + HD[1:]])], P)
    bel = bel & (z < 0.42) & (pt.N[:, 2] < -0.3)
    legs = b & (np.abs(P[:, 0]) > 0.3) & (P[:, 1] > -0.75) & (P[:, 1] < 0.7)
    ST.osteoderms(pt, legs, P[:, 2] * 2 + P[:, 1], P[:, 0] * 2, HIDE, h=0.05, w=0.05, flank=0.0)
    ST.osteoderms(pt, b, s_, arc, HIDE, h=0.075, w=0.065, belly=bel, belly_R=BELLY, flank=0.16)

HM.finish(arm, mesh, NAME, paint_hera, A, ao=0.22, h=1.0, close=[((0, -1.2, 0.45), 1.0, -35), ((0, 0.3, 0.4), 2.6, 40)])
