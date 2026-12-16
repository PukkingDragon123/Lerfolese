# THE SINGHA (Act II): the lion of the temple steps, woken. A big-chested lion (about 1.05 m at the shoulder) with the
# Thai guardian lion's face: bulging eyes under heavy brows, a broad snub muzzle, an open fanged mouth, whisker scrolls
# on the cheeks, and a mane that is a ruff of gilded kranok flames set with glass. Flame tufts at the elbows and the
# tail's tip. Golden fur, a pale belly, dark paws with ivory claws. Rig: the beasts kit's quadruped names (pelvis,
# spine1-3, neck1-2, head, jaw, ear_L/R, tail1-4, farm/fore/fpaw, thigh/shin/hock) so acting.js pounces and claws it.
#   blender -b --factory-startup --python tools/blender/singha.py
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU
from kit import V

A = K.args(); K.reset(); NAME = 'singha'
PART = {'body': 0, 'gold': 1, 'eye': 2, 'fang': 3, 'jewel': 4}
G = PART['gold']
J = dict(pelvis=V(0, 0.6, 1.0), spine1=V(0, 0.25, 1.02), spine2=V(0, -0.12, 1.06), spine3=V(0, -0.46, 1.1), neck1=V(0, -0.64, 1.2), neck2=V(0, -0.76, 1.42),
         head=V(0, -0.84, 1.6), jaw=V(0, -0.9, 1.5), farm=V(0.2, -0.5, 0.92), fore=V(0.22, -0.58, 0.5), fpaw=V(0.22, -0.6, 0.13), ftoe=V(0.22, -0.76, 0.04),
         thigh=V(0.2, 0.58, 0.94), shin=V(0.23, 0.4, 0.52), hock=V(0.23, 0.68, 0.22), htoe=V(0.23, 0.56, 0.04))
m = lambda p, s: Vector((p.x * s, p.y, p.z))
TAIL = K.catmull([V(0, 0.78, 1.02), V(0, 1.02, 0.94), V(0, 1.22, 1.05), V(0, 1.3, 1.3), V(0, 1.22, 1.5)], 5)

# ---------------------------------------------------------------- the body
BK = [(0.0, 0.22, 0.22), (0.3, 0.18, 0.17), (0.65, 0.27, 0.3), (1.0, 0.31, 0.35)]  # (t, width, depth): croup, the tucked waist, ribs, chest
def barrel(t):  # pelvis (t=0) to the chest (t=1)
    for (t0, w0, h0), (t1, w1, h1) in zip(BK, BK[1:]):
        if t <= t1: k = (t - t0) / (t1 - t0); k = k * k * (3 - 2 * k); w, h = w0 + (w1 - w0) * k, h0 + (h1 - h0) * k; break
    return (w, h, 0, -0.06 * t ** 2 + 0.03 * math.sin(t * math.pi))
parts = [K.loft('barrel', [J['pelvis'] + V(0, 0.12, 0), J['spine1'], J['spine2'], J['spine3'], J['spine3'] + V(0, -0.14, 0.02)], barrel, sides=12, n=14, up=(1, 0, 0)),
         # a lion's mass: the deep keeled ribcage slung low between the shoulders, the waist tucked up under the loin, the
         # croup over muscular haunches, the shoulder blades standing above the back, and a heavy mane over neck and chest
         K.ellipsoid('ribs', (0, -0.36, 0.95), (0.3, 0.44, 0.34)), K.ellipsoid('brisket', (0, -0.66, 0.88), (0.22, 0.16, 0.24)), K.ellipsoid('loin', (0, 0.24, 1.07), (0.2, 0.24, 0.17)),
         K.ellipsoid('croup', (0, 0.58, 1.05), (0.22, 0.18, 0.19)), K.ellipsoid('manevol', (0, -0.68, 1.33), (0.31, 0.27, 0.33)), K.ellipsoid('ruff', (0, -0.76, 1.08), (0.25, 0.17, 0.24)),
         K.loft('neck', [J['spine3'], J['neck1'], J['neck2'], J['head'] + V(0, 0.1, -0.04)], lambda t: (0.25 - 0.06 * t, 0.26 - 0.05 * t), sides=10, n=8, up=(1, 0, 0))]
def leg(s, L):
    o = [K.ellipsoid('shoulder', m(J['farm'], s) + V(0.02 * s, 0.04, 0.06), (0.14, 0.21, 0.23)), K.ellipsoid('scapula', (0.12 * s, -0.42, 1.18), (0.09, 0.19, 0.1)),
         HU.limb('farm', m(J['farm'], s), m(J['fore'], s), 0.17, 0.12, 0.04, 0.3, back=0.5),
         HU.limb('fore', m(J['fore'], s), m(J['fpaw'], s), 0.11, 0.088, 0.015, 0.2), K.ellipsoid('fpaw', m(J['fpaw'], s) + V(0, -0.07, -0.06), (0.11, 0.135, 0.072)),
         K.ellipsoid('haunch', m(J['thigh'], s) + V(0.0, 0.0, -0.05), (0.19, 0.3, 0.32)), HU.limb('thigh', m(J['thigh'], s), m(J['shin'], s), 0.19, 0.12, 0.035, 0.3),
         HU.limb('shin', m(J['shin'], s), m(J['hock'], s), 0.12, 0.075, 0.025, 0.25, back=0.7), HU.limb('hock', m(J['hock'], s), m(J['htoe'], s) + V(0, 0.06, 0.02), 0.075, 0.07, 0.0, 0.3),
         K.ellipsoid('hpaw', m(J['htoe'], s) + V(0, -0.02, 0.02), (0.1, 0.12, 0.065))]
    return o
parts += HU.mirror(leg)
H = J['head']
parts += [K.ellipsoid('skull', H + V(0, 0.02, 0.04), (0.2, 0.2, 0.18)), K.ellipsoid('brow', H + V(0, -0.14, 0.08), (0.17, 0.07, 0.06)),
          K.ellipsoid('muzzle', H + V(0, -0.2, -0.04), (0.13, 0.12, 0.09)), K.ellipsoid('nose', H + V(0, -0.29, 0.0), (0.055, 0.04, 0.035)),
          K.ellipsoid('lip', H + V(0, -0.26, -0.08), (0.11, 0.07, 0.045)), K.ellipsoid('jaw', H + V(0, -0.16, -0.17), (0.11, 0.13, 0.045)),
          K.ellipsoid('chin', H + V(0, -0.25, -0.17), (0.06, 0.04, 0.04))]
parts += HU.mirror(lambda s, L: [K.ellipsoid('cheek', H + V(0.12 * s, -0.12, -0.03), (0.09, 0.09, 0.08)), K.ellipsoid('ear', H + V(0.15 * s, 0.06, 0.17), (0.05, 0.03, 0.06))])
parts.append(K.loft('tail', TAIL, lambda t: (0.06 - 0.035 * t, 0.06 - 0.035 * t), sides=7, n=14, up=(1, 0, 0)))
body = K.flesh(parts, NAME, voxel=0.0105, smooth=3, smooth_k=0.5, tris=13500)

# ---------------------------------------------------------------- hard parts: the mane of flames, tufts, eyes, fangs, claws
hard = []
for s, L in ((1, 'L'), (-1, 'R')):
    hard.append(K.ellipsoid('eye', H + V(0.075 * s, -0.17, 0.05), (0.042, 0.04, 0.04), part=PART['eye'], bone='head'))
    for k, (dy, dz) in enumerate(((0.0, 0.0), (0.012, -0.04))):
        hard.append(K.loft('fang', [H + V(0.055 * s, -0.27 + dy, -0.09 + dz), H + V(0.058 * s, -0.27 + dy, -0.15 + dz)], lambda t: (0.016 * (1 - t) + 0.002, 0.016 * (1 - t) + 0.002), sides=5, n=3, part=PART['fang'], bone='head' if k == 0 else 'jaw'))
    # whisker scrolls on the cheeks, brow flames
    hard.append(K.plate('whisker', K.kranok_outline(0.2, 0.09, -0.08 * s, 2, 8), 0.012, part=G, bone='head', place=K.placer(H + V(0.15 * s, -0.16, -0.06), V(0, -1, 0.1), V(1 * s, 0.25, 0.1), bend=0.0)))
    hard.append(K.plate('browflame', K.kranok_outline(0.18, 0.08, 0.07 * s, 1, 8), 0.012, part=G, bone='head', place=K.placer(H + V(0.09 * s, -0.15, 0.13), V(0, -1, 0), V(0.6 * s, 0.4, 1), bend=0.0)))
    # elbow and hock tufts, claws
    hard.append(K.plate('tuft', K.kranok_outline(0.17, 0.08, 0.06, 1, 7), 0.012, part=G, bone='farm' + ('_L' if s > 0 else '_R'), place=K.placer(m(J['fore'], s) + V(0.03 * s, 0.07, 0.06), V(1 * s, 0, 0), V(0, 1, -0.3), bend=0.0)))
    hard.append(K.plate('htuft', K.kranok_outline(0.15, 0.07, 0.05, 1, 7), 0.012, part=G, bone='shin' + ('_L' if s > 0 else '_R'), place=K.placer(m(J['hock'], s) + V(0.02 * s, 0.05, 0.05), V(1 * s, 0, 0), V(0, 1, 0.2), bend=0.0)))
    for paw, bone in ((m(J['fpaw'], s) + V(0, -0.07, -0.06), 'fpaw' + ('_L' if s > 0 else '_R')), (m(J['htoe'], s) + V(0, -0.02, 0.02), 'hock' + ('_L' if s > 0 else '_R'))):
        for k in range(4):
            x = (k - 1.5) * 0.04; c = paw + V(x, -0.1, -0.02)
            hard.append(K.loft('claw', [c, c + V(0, -0.05, -0.03)], lambda t: (0.012 * (1 - t) + 0.002, 0.012 * (1 - t) + 0.002), sides=4, n=3, part=PART['fang'], bone=bone))
# the mane: four rows of broad kranok locks laid over the head and neck, overlapping like roof tiles, curling back
NECKC = [H + V(0, 0.05, 0.0), J['neck2'] + V(0, 0.0, 0.02), J['neck1'] + V(0, 0.02, 0.04), J['spine3'] + V(0, 0.0, 0.08)]
for ring_i, (r, n, size, span) in enumerate(((0.25, 14, 0.3, 250), (0.3, 15, 0.34, 270), (0.31, 15, 0.34, 280), (0.29, 14, 0.3, 270))):
    c = NECKC[ring_i]; nxt = NECKC[min(3, ring_i + 1)]; back = (nxt - c).normalized() if ring_i < 3 else V(0, 1, -0.2).normalized()
    if ring_i == 0: back = V(0, 1, 0.1).normalized()
    u0 = V(0, 0, 1) - back * back.z; u0.normalize(); w0 = back.cross(u0).normalized()
    for k in range(n):
        a = (k / (n - 1) - 0.5) * math.radians(span) + (0.12 if ring_i % 2 else 0)
        out = (u0 * math.cos(a) + w0 * math.sin(a)).normalized(); base = c + out * r * (0.8 if ring_i == 0 else 0.92)
        yd = (back + out * 0.45).normalized(); xd = out.cross(yd).normalized()
        bone = 'head' if ring_i == 0 else 'neck2' if ring_i == 1 else 'neck1' if ring_i == 2 else 'spine3'
        hard.append(K.plate('mane', K.kranok_outline(size, size * 0.5, size * 0.28 * (1 if math.sin(a) >= 0 else -1), 1, 8), 0.016, inset=0.3, relief=0.4, part=G, bone=bone,
                            place=K.placer(base, xd, yd, bend=0.0, bow=-0.8)))
# detail: chest curls under the mane, a gilt collar with bells, incisors, gilded eye rims
for k in range(5):
    a = (k - 2) * 0.32; c = V(math.sin(a) * 0.2, -0.82 - 0.04 * math.cos(a), 0.98 - 0.05 * abs(k - 2))
    hard.append(K.plate('curl', K.kranok_outline(0.18, 0.09, 0.07 * (1 if k % 2 else -1), 1, 8), 0.012, inset=0.3, relief=0.4, part=G, bone='spine3',
                        place=K.placer(c, V(math.cos(a), math.sin(a) * 0.3, 0), V(math.sin(a) * 0.3, -0.35, -1), bend=0.0, bow=-0.6)))
nc = J['neck1'] + V(0, -0.02, -0.02); nd_ = (J['neck2'] - J['neck1']).normalized()
hard.append(HU.ring('collar', nc, nd_, 0.27, 0.05, 0.022, sides=22, part=G, bone='neck1', sx=1.0, sy=1.0, lobes=11, lobe_k=0.12))
for k in range(5):
    a = (k - 2) * 0.42; u_ = V(1, 0, 0); w_ = nd_.cross(u_).normalized(); q = nc + (u_ * math.sin(a) + w_ * -math.cos(a)) * 0.29 - nd_ * 0.03
    hard.append(K.plate('bpend', K.kranok_outline(0.13, 0.07, 0.0, 1, 7), 0.01, inset=0.3, relief=0.5, part=G, bone='neck1', place=K.placer(q, V(math.cos(a), math.sin(a) * 0.3, 0), V(0, -0.3, -1), bend=0.0, bow=-0.6)))
    hard.append(K.ellipsoid('bgem', q + V(0, -0.012, 0.0), (0.011, 0.011, 0.011), seg=6, rings=4, part=PART['jewel'], bone='neck1'))
for s in (1, -1):
    for k in range(2):
        hard.append(K.loft('incisor', [H + V((0.012 + 0.02 * k) * s, -0.285, -0.095), H + V((0.012 + 0.02 * k) * s, -0.285, -0.12)], lambda t: (0.008 * (1 - t) + 0.002, 0.008 * (1 - t) + 0.002), sides=4, n=2, part=PART['fang'], bone='head'))
    hard.append(HU.ring('lid', H + V(0.075 * s, -0.19, 0.05), V(0.25 * s, -1, 0.05), 0.04, 0.012, 0.01, sides=12, part=G, bone='head'))
hard.append(K.plate('tailflame', K.kranok_outline(0.3, 0.14, 0.12, 2, 9), 0.014, part=G, bone='tail4', place=K.placer(TAIL[-1] + V(0, 0.0, -0.02), V(1, 0, 0), V(0, -0.5, 1), bend=0.0)))

# ---------------------------------------------------------------- the rig
rows = [('root', None, (0, 0, 0), (0, 0, 0.2)), ('pelvis', 'root', tuple(J['pelvis']), tuple(J['spine1'])), ('spine1', 'pelvis', tuple(J['spine1']), tuple(J['spine2'])),
        ('spine2', 'spine1', tuple(J['spine2']), tuple(J['spine3'])), ('spine3', 'spine2', tuple(J['spine3']), tuple(J['neck1'])), ('neck1', 'spine3', tuple(J['neck1']), tuple(J['neck2'])),
        ('neck2', 'neck1', tuple(J['neck2']), tuple(J['head'])), ('head', 'neck2', tuple(J['head']), tuple(H + V(0, -0.32, 0))), ('jaw', 'head', tuple(H + V(0, -0.02, -0.12)), tuple(H + V(0, -0.26, -0.18))),
        ('ear_L', 'head', tuple(H + V(0.15, 0.06, 0.14)), tuple(H + V(0.17, 0.06, 0.24))), ('ear_R', 'head', tuple(H + V(-0.15, 0.06, 0.14)), tuple(H + V(-0.17, 0.06, 0.24)))]
prev = 'pelvis'
for i in range(4): rows.append((f'tail{i + 1}', prev, tuple(TAIL[i]), tuple(TAIL[i + 1]))); prev = f'tail{i + 1}'
for s, L in ((1, '_L'), (-1, '_R')):
    rows += [('farm' + L, 'spine3', tuple(m(J['farm'], s)), tuple(m(J['fore'], s))), ('fore' + L, 'farm' + L, tuple(m(J['fore'], s)), tuple(m(J['fpaw'], s))), ('fpaw' + L, 'fore' + L, tuple(m(J['fpaw'], s)), tuple(m(J['ftoe'], s))),
             ('thigh' + L, 'pelvis', tuple(m(J['thigh'], s)), tuple(m(J['shin'], s))), ('shin' + L, 'thigh' + L, tuple(m(J['shin'], s)), tuple(m(J['hock'], s))), ('hock' + L, 'shin' + L, tuple(m(J['hock'], s)), tuple(m(J['htoe'], s)))]
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, hard, arm)
K.paint_weights(mesh, 'jaw', lambda co: 1.0 if ((co - (H + V(0, -0.18, -0.17))).length < 0.12 and co.z < H.z - 0.12) else 0.0)

# ---------------------------------------------------------------- the paint
FUR = PA.ramp('#2a1406', '#4a2a0c', '#704210', '#985e1a', '#bc7e2a', '#d8a044', '#ecc470', '#f8e4a8')
PALE = PA.ramp('#3a2a14', '#6a5230', '#9a8058', '#c4ac80', '#e2d0a6', '#f6ecd0')
MANE = PA.ramp('#1e0e04', '#3a1e08', '#5c320c', '#844c14', '#a8681e', '#c88a32', '#e0ae54')
PAW = PA.ramp('#100808', '#24140e', '#3a2416', '#523420')
IRIS = PA.ramp('#1a1004', '#3e2a06', '#6e4a0a', '#a8780e', '#dcb020', '#fff070')

def paint_singha(pt):
    P = pt.P; z = P[:, 2]; b = pt.part == PART['body']
    eye = pt.part == PART['eye']
    for s in (1, -1): ST.eye(pt, eye & (P[:, 0] * s > 0), tuple(H + V(0.075 * s, -0.17, 0.05)), (0.25 * s, -1, 0.05), IRIS, iris_r=0.7, pupil_r=0.22, glow=0.25)
    ST.ivory(pt, pt.part == PART['fang'])
    ST.jewels(pt, pt.part == PART['jewel'])
    g = pt.part == G
    pick = PA.vnoise(pt.P * 4.0, 3.0)
    ST.glass_mosaic(pt, g & pt.inner & (pick > 0.55), colors=('green', 'green', 'mirror'), w=0.02, h=0.015)
    ST.glass_mosaic(pt, g & pt.inner & (pick < 0.3), colors=('red', 'red', 'amber'), w=0.02, h=0.015)
    ST.gold_leaf(pt, g, sheet=0.03)
    Hn = np.array(tuple(H))
    ST.mouth(pt, b & (np.linalg.norm(P - (Hn + [0, -0.2, -0.12]), axis=1) < 0.12) & (pt.ao < 0.55))
    ST.skin(pt, b & (np.linalg.norm(P - (Hn + [0, -0.3, 0.0]), axis=1) < 0.06), PA.ramp('#140808', '#2a1010', '#462020', '#683434'), age=0.3)  # the nose leather
    ST.fur(pt, b & (z < 0.07), PAW, size=0.02)
    belly = b & (pt.N[:, 2] < -0.35) & (z > 0.5) & (z < 1.1)
    ST.fur(pt, belly | (b & (np.linalg.norm(P - (Hn + [0, -0.22, -0.1]), axis=1) < 0.13)), PALE, size=0.02)
    # the mane: long dark-rooted locks over the neck, shoulders and chest (the face and muzzle stay short-furred)
    nd, _ = HU.dist_seg(P, H + V(0, 0.08, 0.02), J['spine3'] + V(0, 0.05, 0.05))
    mane = b & (nd < 0.36 + (PA.vnoise(P * 14, 4.0) - 0.5) * 0.08) & (np.linalg.norm(P - (Hn + [0, -0.2, -0.02]), axis=1) > 0.2) & (z > 0.82)
    ST.fur(pt, mane, MANE, size=0.05)
    ST.fur(pt, b, FUR, size=0.028)

PA.texture(mesh, NAME, 1024, paint_singha, ao_dist=0.25)
K.limit_weights(mesh)
if not A['nopng']: K.export(arm, mesh, NAME)
if A['preview']: K.preview(mesh, NAME, A['out'] or '/tmp/thai', h=1.9, close=[(tuple(H + V(0, -0.1, -0.05)), 1.1, -30), ((0, -0.2, 0.9), 2.2, 50)])
