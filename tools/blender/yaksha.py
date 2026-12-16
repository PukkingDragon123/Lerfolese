# THE YAKSHA (Act II): a giant temple-gate guardian (about 3 m), modelled on the Thai yak of the great temple gates:
# a barrel chest and belly in a jacket sewn with mirror glass, brocade breeches, gilded collar, belt, apron and flame
# epaulettes, a mask face with bulging eyes and two tusks rising from the lower jaw, a tiered pointed crown, and the
# krabong club in his right fist. --rook builds YAK PRANG, the Grandmaster's queen-side Rook: ebony-lacquer skin, a
# black-and-gold jacket, and a PRANG tower crown ringed with battlements (a rook, in temple form).
# Rig: the Limbo human names (hips, spine, chest, neck, head, jaw, uarm/farm/hand, thigh/shin/foot) so the acting
# layer's club swing, stomp, crouch and walk all apply.   blender -b --factory-startup --python tools/blender/yaksha.py [-- --rook]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector, Matrix
import kit as K, paint as PA, styles as ST, human as HU
from kit import V

A = K.args(); ROOK = '--rook' in sys.argv; NAME = 'yak_rook' if ROOK else 'yaksha'; K.reset()
PART = {'body': 0, 'gold': 1, 'eye': 2, 'fang': 3, 'mosaic': 4, 'cloth': 5, 'club': 6, 'lacq': 7, 'jewel': 8}

# ---------------------------------------------------------------- joints (the left side; the right mirrors)
J = dict(hips=V(0, 0.02, 1.34), spine=V(0, 0.02, 1.62), chest=V(0, 0.0, 1.95), neck=V(0, 0.03, 2.34), head=V(0, 0.0, 2.48), top=V(0, -0.02, 2.86),
         sh=V(0.5, 0.03, 2.2), el=V(0.72, 0.07, 1.72), wr=V(0.83, 0.0, 1.3), ha=V(0.86, -0.04, 1.1),
         hip=V(0.2, 0.02, 1.3), kn=V(0.25, -0.05, 0.72), an=V(0.27, 0.04, 0.13), to=V(0.29, -0.24, 0.03))
m = lambda p, s: Vector((p.x * s, p.y, p.z))

# ---------------------------------------------------------------- the body (one remeshed skin)
key = [(0.0, (0.3, 0.22, 0, 0.0)), (0.2, (0.34, 0.28, 0, -0.04)), (0.42, (0.38, 0.34, 0, -0.08)), (0.62, (0.44, 0.3, 0, -0.03)), (0.82, (0.48, 0.26, 0, 0.0)), (1.0, (0.19, 0.17, 0, 0.02))]
def torso_prof(t):
    for (t0, a), (t1, b) in zip(key, key[1:]):
        if t <= t1: k = (t - t0) / (t1 - t0); k = k * k * (3 - 2 * k); return tuple(a[i] + (b[i] - a[i]) * k for i in range(4))
    return key[-1][1]
parts = [K.loft('torso', [V(0, 0.03, 1.2), V(0, 0.02, 1.45), V(0, 0, 1.7), V(0, 0, 1.95), V(0, 0.02, 2.2), V(0, 0.03, 2.4)], torso_prof, sides=14, n=16, up=(1, 0, 0))]
parts += [K.ellipsoid('belly', (0, -0.2, 1.66), (0.33, 0.25, 0.28)), K.ellipsoid('neck', (0, 0.02, 2.4), (0.17, 0.16, 0.14))]
def side(s, L):
    o = [K.ellipsoid('pec', (0.18 * s, -0.2, 2.08), (0.21, 0.12, 0.15), rot=(0.2, 0, 0)), K.ellipsoid('delt', (0.5 * s, 0.02, 2.2), (0.18, 0.18, 0.17)),
         K.ellipsoid('trap', (0.22 * s, 0.06, 2.32), (0.2, 0.12, 0.1)), K.ellipsoid('glute', (0.15 * s, 0.14, 1.3), (0.18, 0.15, 0.17)), K.ellipsoid('lat', (0.3 * s, 0.1, 1.92), (0.16, 0.16, 0.26)),
         HU.limb('uarm', m(J['sh'], s), m(J['el'], s), 0.15, 0.12, 0.035, 0.45), HU.limb('farm', m(J['el'], s), m(J['wr'], s), 0.13, 0.085, 0.03, 0.25),
         K.ellipsoid('fist', m(J['wr'], s) + V(0.02 * s, -0.03, -0.12), (0.095, 0.11, 0.12)), K.ellipsoid('knuckle', m(J['wr'], s) + V(0.02 * s, -0.11, -0.15), (0.08, 0.05, 0.07)),
         K.ellipsoid('thumb', m(J['wr'], s) + V(-0.04 * s, -0.08, -0.08), (0.04, 0.06, 0.04)),
         HU.limb('thigh', m(J['hip'], s), m(J['kn'], s), 0.21, 0.15, 0.03, 0.35), K.ellipsoid('knee', m(J['kn'], s) + V(0, -0.04, 0), (0.13, 0.12, 0.12)),
         HU.limb('shin', m(J['kn'], s), m(J['an'], s), 0.135, 0.085, 0.035, 0.3, back=0.9),
         K.loft('foot', [m(J['an'], s) + V(0, 0.1, -0.06), m(J['an'], s) + V(0, -0.05, -0.07), m(J['to'], s) + V(0, 0.02, 0.0)], lambda t: (0.075 + 0.03 * t, 0.06 - 0.02 * t), sides=8, n=6, up=(0, 0, 1))]
    return o
parts += HU.mirror(side)
# the mask face: heavy brow, bulging cheeks, a broad flat nose, the upper lip, an open lower jaw (the mouth gap)
parts += [K.ellipsoid('skull', (0, 0.01, 2.64), (0.19, 0.21, 0.22)), K.ellipsoid('brow', (0, -0.16, 2.71), (0.19, 0.08, 0.05)),
          K.loft('nose', [V(0, -0.19, 2.7), V(0, -0.24, 2.62), V(0, -0.27, 2.57)], lambda t: (0.03 + 0.04 * t, 0.03 + 0.02 * t), sides=8, n=6, up=(1, 0, 0)),
          K.ellipsoid('nostrils', (0, -0.245, 2.565), (0.075, 0.05, 0.035)), K.ellipsoid('lip', (0, -0.2, 2.52), (0.135, 0.08, 0.04)),
          K.ellipsoid('jaw', (0, -0.13, 2.42), (0.15, 0.13, 0.055)), K.ellipsoid('chin', (0, -0.21, 2.41), (0.08, 0.05, 0.05))]
parts += HU.mirror(lambda s, L: [K.ellipsoid('cheek', (0.115 * s, -0.15, 2.6), (0.1, 0.08, 0.075)), K.ellipsoid('ear', (0.2 * s, 0.02, 2.62), (0.03, 0.06, 0.08))])
body = K.flesh(parts, NAME, voxel=0.012, smooth=3, smooth_k=0.5, tris=14500)

# ---------------------------------------------------------------- hard parts: regalia, eyes, tusks, the club
hard = []
G, CL = PART['gold'], PART['cloth']
for s, L in ((1, 'L'), (-1, 'R')):
    hard.append(K.ellipsoid('eye', (0.075 * s, -0.195, 2.645), (0.056, 0.05, 0.05), part=PART['eye'], bone='head'))  # bulging, staring
    # the khon mask's fury: gilt flame brows knotted over the eyes and sweeping up and out, a gilt rim round each eye
    hard.append(K.plate('brow', K.kranok_outline(0.2, 0.075, 0.07 * s, 2, 8), 0.014, part=G, bone='head',
                        place=K.placer(V(0.03 * s, -0.232, 2.69), V(0, -0.35, 1), V(1 * s, 0.22, 0.5), bend=0.0, bow=0.3)))
    hard.append(HU.ring('lid', V(0.075 * s, -0.215, 2.645), V(0.25 * s, -1, 0.05), 0.052, 0.014, 0.01, sides=12, part=G, bone='head'))
    for k in range(3):  # the upper teeth, square and bared, in the grin between the tusks
        hard.append(K.ellipsoid('tooth', (0.02 * s + 0.026 * k * s, -0.268 + 0.012 * k, 2.487), (0.012, 0.008, 0.016), seg=4, rings=2, part=PART['fang'], bone='head'))
    hard.append(K.loft('tusk', [V(0.1 * s, -0.2, 2.44), V(0.13 * s, -0.25, 2.53), V(0.15 * s, -0.25, 2.62)], lambda t: (0.03 * (1 - t) + 0.004, 0.026 * (1 - t) + 0.004), sides=6, n=6, part=PART['fang'], bone='jaw'))
    # flame epaulettes, arm bands, bracelets, anklets
    hard.append(K.plate('epaulette', K.kranok_outline(0.42, 0.2, 0.14 * s, 2, 10), 0.02, part=G, bone='uarm' + L,
                        place=K.placer(V(0.5 * s, 0.03, 2.3), V(0, -1, 0), V(0.65 * s, 0.1, 1), bend=0.0, bow=-0.6)))
    hard.append(K.plate('epaulette2', K.kranok_outline(0.3, 0.16, 0.1 * s, 1, 9), 0.018, part=G, bone='uarm' + L,
                        place=K.placer(V(0.56 * s, 0.03, 2.22), V(0, -1, 0), V(1 * s, 0.05, 0.35), bend=0.0, bow=-0.5)))
    el, wr, sh = m(J['el'], s), m(J['wr'], s), m(J['sh'], s)
    hard.append(HU.ring('armband', sh.lerp(el, 0.62), el - sh, 0.142, 0.06, 0.03, part=G, bone='uarm' + L, lobes=8, lobe_k=0.12))
    hard.append(HU.ring('bracelet', el.lerp(wr, 0.88), wr - el, 0.1, 0.07, 0.03, part=G, bone='farm' + L))
    kn, an = m(J['kn'], s), m(J['an'], s)
    hard.append(HU.ring('anklet', kn.lerp(an, 0.86), an - kn, 0.1, 0.06, 0.03, part=G, bone='shin' + L))
    hard.append(HU.ring('kneeband', kn.lerp(an, 0.04) + V(0, -0.01, 0.04), an - kn, 0.155, 0.07, 0.03, part=G, bone='thigh' + L))
    # hip flaps (the jacket's side panels) and the ear flames under the crown
    hard.append(K.plate('flap', K.leaf_outline(0.42, 0.2, 9), 0.018, inset=0.3, relief=0.4, part=CL, bone='hips',
                        place=K.placer(V(0.33 * s, -0.08, 1.5), V(0.1, -1, 0), V(0.25 * s, 0, -1), bend=0.0, bow=0.6)))
    hard.append(K.plate('earflame', K.kranok_outline(0.3, 0.14, -0.1 * s, 2, 9), 0.016, part=G, bone='head',
                        place=K.placer(V(0.2 * s, 0.02, 2.66), V(0, -1, 0.2), V(0.35 * s, 0.25, -1), bend=0.0)))
# detail: scale-mail on the upper arms, knuckles, ear pendants, a fringe of pendants under the collar and from the belt
JW = PART['jewel']
for s, L in ((1, 'L'), (-1, 'R')):
    sh, el = m(J['sh'], s), m(J['el'], s); ad = (el - sh).normalized(); out_ = V(1 * s, 0.1, 0.05).normalized(); out_ = (out_ - ad * ad.dot(out_)).normalized(); fw_ = ad.cross(out_).normalized() * s
    for row in range(2):
        for k in range(4):
            a = (k - 1.5) * 0.42; d = (out_ * math.cos(a) + fw_ * math.sin(a)).normalized()
            c = sh.lerp(el, 0.2 + 0.17 * row) + d * (0.15 - 0.01 * row)
            hard.append(K.plate('mail', K.leaf_outline(0.13, 0.08, 6), 0.012, inset=0.3, relief=0.5, part=G, bone='uarm' + L, place=K.placer(c, d.cross(ad).normalized(), ad, bend=0.0, bow=-1.2)))
    wr = m(J['wr'], s)
    for k in range(4):
        hard.append(K.ellipsoid('knuck', wr + V((0.045 - 0.03 * k) * s + 0.02 * s, -0.135, -0.135 - 0.01 * abs(k - 1.5)), (0.022, 0.024, 0.03), seg=6, rings=4, part=PART['body'], bone='hand' + L))
    hard.append(K.plate('kundala', [(math.sin(a) * 0.045 * (1 - 0.4 * math.cos(a)), -0.09 * (1 - math.cos(a)) * 0.6) for a in np.linspace(0, math.tau, 17)[:-1]], 0.014, inset=0.25, relief=0.5,
                        part=G, bone='head', place=K.placer(V(0.215 * s, 0.0, 2.55), V(0, -1, 0), V(0, 0, 1), bend=0.0)))
    hard.append(K.ellipsoid('kgem', V(0.225 * s, 0.0, 2.505), (0.012, 0.022, 0.022), seg=6, rings=4, part=JW, bone='head'))
hard += ST.pendants(K, lambda t: (V(math.sin((t - 0.5) * 2.2) * 0.4, -math.cos((t - 0.5) * 2.2) * 0.34 + 0.02, 2.25 - 0.02 * abs(t - 0.5)), V(math.cos((t - 0.5) * 2.2), math.sin((t - 0.5) * 2.2), 0), V(0, -0.25, -1)), 9, 0.13, 'chest', G)
hard += ST.pendants(K, lambda t: (V(math.sin((t - 0.5) * 2.6) * 0.42, -math.cos((t - 0.5) * 2.6) * 0.37 + 0.02, 1.45), V(math.cos((t - 0.5) * 2.6), math.sin((t - 0.5) * 2.6), 0), V(0, -0.2, -1)), 8, 0.15, 'hips', G,
                    outline=lambda sz: K.kranok_outline(sz, sz * 0.45, 0.0, 1, 7))
# the gilded collar, belt with its buckle, the apron
hard.append(K.lathe('collar', [(0.16, 0.035), (0.3, 0.0), (0.43, -0.04), (0.44, -0.06), (0.3, -0.03), (0.16, 0.0)], sides=24, c=(0, 0.02, 2.3), part=G, bone='chest', lobe=lambda th, i: 1 + 0.08 * max(0.0, math.cos(12 * th)), sy=0.85))
belt = []
for k in range(33):
    th = k / 32 * math.tau; rx, ry, ox, oy = torso_prof(0.24); belt.append(V(math.cos(th) * (rx + 0.03), oy + math.sin(th) * (ry + 0.03) - (0.07 if math.sin(th) < 0 else 0) * abs(math.sin(th)), 1.47))
hard.append(K.loft('belt', belt, lambda t: (0.05, 0.022), sides=4, up=(0, 0, 1), cap0=False, cap1=False, part=G, bone='hips', rot=math.pi / 4))
hard.append(K.plate('buckle', [(math.cos(a) * 0.12 * (1 + 0.25 * math.cos(4 * a)), math.sin(a) * 0.09 * (1 + 0.25 * math.cos(4 * a))) for a in np.linspace(0, math.tau, 25)[:-1]], 0.03, inset=0.22, relief=0.5,
                    part=G, bone='hips', place=K.placer(V(0, -0.42, 1.47), V(1, 0, 0), V(0, -0.15, 1), bend=0.0)))
hard.append(K.plate('apron', [(-0.13, 0.0), (0.13, 0.0), (0.15, -0.3), (0.12, -0.55), (0.0, -0.66), (-0.12, -0.55), (-0.15, -0.3)], 0.02, inset=0.2, relief=0.35, part=CL, bone='hips',
                    place=K.placer(V(0, -0.43, 1.44), V(1, 0, 0), V(0, 0.18, 1), bend=0.0, bow=0.5)))
# the crown
if not ROOK:  # the chada: tiered and pointed, flame-gabled
    hard.append(K.lathe('crown', [(0.205, 2.74), (0.215, 2.8), (0.2, 2.86), (0.17, 2.9), (0.182, 2.93), (0.15, 2.99), (0.16, 3.02), (0.12, 3.1), (0.13, 3.12), (0.085, 3.2), (0.095, 3.22), (0.05, 3.3), (0.02, 3.42), (0.003, 3.48)],
                        sides=16, part=G, bone='head', lobe=lambda th, i: 1 + 0.07 * max(0.0, math.cos(8 * th)) * (i % 2)))
    for k, (r_, z_) in enumerate(((0.215, 2.8), (0.18, 2.93), (0.155, 3.02), (0.125, 3.12))):  # glass cabochons on each tier
        for j in range(10 - 2 * k):
            a = j / (10 - 2 * k) * math.tau + 0.3 * k
            hard.append(K.ellipsoid('cab', V(math.cos(a) * (r_ + 0.006), math.sin(a) * (r_ + 0.006), z_), (0.016 - 0.002 * k, 0.016 - 0.002 * k, 0.016 - 0.002 * k), seg=6, rings=4, part=JW, bone='head'))
    for k in range(5):
        a = (k - 2) * 0.62
        hard.append(K.plate('crownflame', K.kranok_outline(0.16, 0.08, 0.05, 1, 7), 0.012, part=G, bone='head',
                            place=K.placer(V(math.sin(a) * 0.22, -math.cos(a) * 0.22, 2.8), V(math.cos(a), math.sin(a), 0), V(math.sin(a) * 0.3, -math.cos(a) * 0.3, 1), bend=0.0)))
else:  # the prang: a corn-cob temple tower, ringed with battlements at its foot (the Rook)
    hard.append(K.lathe('crown', [(0.205, 2.74), (0.22, 2.8), (0.225, 2.86), (0.2, 2.88), (0.21, 2.96), (0.185, 3.0), (0.19, 3.08), (0.16, 3.12), (0.165, 3.19), (0.13, 3.23), (0.13, 3.29), (0.095, 3.33), (0.09, 3.38), (0.05, 3.43), (0.02, 3.52), (0.004, 3.6)],
                        sides=16, part=G, bone='head', lobe=lambda th, i: 1 + 0.09 * max(0.0, math.cos(16 * th)) * (1 if i % 2 == 0 else 0.3)))
    for k in range(10):
        a = k / 10 * math.tau; c = V(math.cos(a) * 0.235, math.sin(a) * 0.235, 2.9)
        hard.append(K.ellipsoid('merlon', tuple(c), (0.045, 0.045, 0.05), rot=(0, 0, a), seg=4, rings=2, part=G, bone='head'))
    for k in range(4):
        a = k / 4 * math.tau + 0.4
        hard.append(K.plate('prangflame', K.kranok_outline(0.14, 0.07, 0.04, 1, 7), 0.012, part=G, bone='head',
                            place=K.placer(V(math.cos(a) * 0.17, math.sin(a) * 0.17, 3.12), V(-math.sin(a), math.cos(a), 0), V(math.cos(a) * 0.4, math.sin(a) * 0.4, 1), bend=0.0)))
# the krabong: an octagonal club held in the right fist, hanging forward and down, gilded bands
grip = m(J['wr'], -1) + V(-0.02, -0.06, -0.13); cd = V(-0.04, -0.45, -1).normalized(); CLEN = 1.2
def club_r(t): return 0.045 + 0.02 * t + 0.05 * max(0.0, (t - 0.55) / 0.45) ** 0.7 - 0.03 * max(0.0, (t - 0.94) / 0.06)
hard.append(K.loft('club', [grip - cd * 0.18, grip + cd * CLEN], lambda t: (club_r(t), club_r(t)), sides=8, n=20, part=PART['club'], bone='handR', up=(1, 0, 0)))
for t in (0.02, 0.55, 0.7, 0.85, 0.97):
    hard.append(HU.ring('clubband', grip + cd * (-0.18 + (CLEN + 0.18) * t), cd, club_r(t) + 0.004, 0.035, 0.022, sides=8, part=G, bone='handR'))
for t in (0.62, 0.78, 0.91):  # iron studs round the club's head
    for j in range(8):
        a = j / 8 * math.tau + t * 3; u_ = cd.orthogonal().normalized(); w_ = cd.cross(u_)
        q = grip + cd * (-0.18 + (CLEN + 0.18) * t); rr = club_r(t)
        hard.append(K.ellipsoid('stud', q + (u_ * math.cos(a) + w_ * math.sin(a)) * rr, (0.016, 0.016, 0.016), seg=5, rings=3, part=G, bone='handR'))
hard.append(K.lathe('pommel', [(0.0, 0.0), (0.06, 0.02), (0.07, 0.05), (0.03, 0.08), (0.0, 0.1)], sides=8, c=tuple(grip - cd * 0.18 - V(0, 0, 0.09)), part=G, bone='handR'))

# ---------------------------------------------------------------- the rig
rows = HU.human_rows(J, jaw=((0, -0.04, 2.5), (0, -0.22, 2.42)))
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, hard, arm)
# the lower jaw (below the lip line, in front of the ears) follows the jaw bone
K.paint_weights(mesh, 'jaw', lambda co: 1.0 if (2.33 < co.z < 2.47 and co.y < -0.02 and abs(co.x) < 0.18) else 0.0)

# ---------------------------------------------------------------- the paint
if ROOK:
    SKIN = PA.ramp('#050408', '#0c0a12', '#16121e', '#221c2c', '#30283c', '#40364e', '#5a4e68')
    CLOTH = PA.ramp('#08060c', '#120e18', '#1e1828', '#2c2438', '#3e344c'); JACK = ('mirror', 'red', 'mirror', 'amber'); TROUSER = ST.LACQ_RED
else:
    SKIN = PA.ramp('#061410', '#0c241a', '#143826', '#1e4e32', '#2c6640', '#428052', '#62a06a', '#9ccc94')
    CLOTH = PA.ramp('#2a0806', '#4a0e0a', '#6e1812', '#922418', '#b83a24', '#d86040'); JACK = ('green', 'mirror', 'blue', 'green'); TROUSER = PA.ramp('#0a0a24', '#141640', '#1e245e', '#2c367e', '#3e4c9c')
IRIS = PA.ramp('#2a0404', '#5a0a08', '#8e1a0c', '#c43a14', '#ec7a24', '#ffc060')
CLUB = PA.ramp('#100808', '#24120c', '#3a1e12', '#56301a', '#744424')

def paint_yaksha(pt):
    P = pt.P; ax = np.abs(P[:, 0]); z = P[:, 2]
    eye = pt.part == PART['eye']
    for s in (1, -1): ST.eye(pt, eye & (P[:, 0] * s > 0), (0.075 * s, -0.19, 2.645), (0.15 * s, -1, 0.05), IRIS, iris_r=0.5, pupil_r=0.18, glow=0.5, sclera=PA.ramp('#3a3020', '#8a7a50', '#d8cc98', '#f6f0d0'))
    ST.ivory(pt, pt.part == PART['fang'])
    ST.jewels(pt, pt.part == PART['jewel'], colors=('red', 'green', 'blue') if not ROOK else ('red', 'amber', 'mirror'))
    g = pt.part == PART['gold']
    ST.glass_mosaic(pt, g & pt.inner, colors=JACK, w=0.016, h=0.012)
    ST.gold_leaf(pt, g, sheet=0.04)
    cl = pt.part == PART['cloth']
    ST.brocade(pt, cl & pt.inner, CLOTH, cell=0.05)
    ST.gold_leaf(pt, cl, sheet=0.03)
    club = pt.part == PART['club']
    ST.lacquer_lai(pt, club, base=ST.LACQ_RED if not ROOK else ST.LACQ_BLK, cell=0.06)
    b = pt.part == PART['body']
    head = b & (z > 2.36)
    # mouth: the gap between the upper lip and the lower jaw
    ST.mouth(pt, head & (z > 2.43) & (z < 2.5) & (P[:, 1] < -0.1) & (pt.ao < 0.6))
    ST.skin(pt, head | (b & (z < 0.7)) | (b & (ax > 0.62) & (z < 1.72)), SKIN, age=0.9)
    # the jacket: a breastplate of mirror glass, brocade elsewhere, gold hems
    hem = b & (((z > 1.46) & (z < 1.53)) | ((ax > 0.6) & (z > 1.7) & (z < 1.78)))
    ST.gold_leaf(pt, hem, sheet=0.03)
    breast = b & (z > 1.82) & (z < 2.3) & (P[:, 1] < -0.12) & (ax < 0.34)
    ST.glass_mosaic(pt, breast, colors=JACK, w=0.022, h=0.016)
    ST.brocade(pt, b & (z > 1.5) & (z < 2.36), CLOTH, cell=0.07)
    # breeches: brocade with a gold hem at the knee
    ST.gold_leaf(pt, b & (z > 0.68) & (z < 0.76), sheet=0.03)
    ST.brocade(pt, b & (z >= 0.7) & (z <= 1.5), TROUSER, cell=0.06, stripe_axis=2, stripes=[(0.82, 0.85), (1.38, 1.41)])
    ST.skin(pt, b, SKIN, age=0.9)

PA.texture(mesh, NAME, 1024, paint_yaksha, ao_dist=0.3)
K.limit_weights(mesh)
if not A['nopng']: K.export(arm, mesh, NAME)
if A['preview']: K.preview(mesh, NAME, A['out'] or '/tmp/thai', h=3.4, close=[((0, -0.2, 2.6), 1.3, -25), ((0, -0.2, 1.7), 2.6, 30)])
