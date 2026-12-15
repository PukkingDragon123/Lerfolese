# THE SATYR (Act I regular): a drunken old woodland satyr, heavy and strong gone to seed. A barrel chest and a hard pot
# belly, thick hairy arms, a bull neck; the face of a man who laughs too loud (broad bulbous drinker's nose, heavy
# brows, full cheeks) under a mop of black curls and two ridged ram's horns curling back round his ears, pointed goat
# ears, an ivy wreath; a curly beard to the chest. Goat legs from the hips: shaggy thighs, a backward hock, black
# cloven hooves; a short goat's tail. A wine-stained purple sash with a gold border over one shoulder; a bulging
# wineskin in his left hand, a pan flute in his right.
# Rig: the Limbo human names (so acting.js walks him, butts and kicks) + jaw, eyes and lids (face.py) + tail1.
#   blender -b --factory-startup --python tools/blender/satyr.py [-- --preview --shots=<dir>]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
import kit as K, paint as PA, styles as ST, human as HU, face as F
from kit import V

A = K.args(); K.reset(); NAME = 'satyr'; K.OUT = os.path.join(K.REPO, 'assets', 'models', 'greek')
PART = {'body': 0, 'head': 1, 'eye': 2, 'lid': 3, 'hair': 4, 'horn': 5, 'hoof': 6, 'sash': 7, 'leaf': 8, 'skin': 9, 'reed': 10, 'fur': 11, 'scalp': 12, 'beard': 13}
E = 1.62
J = dict(hips=V(0, 0.03, 1.0), spine=V(0, 0.02, 1.12), chest=V(0, 0.01, 1.3), neck=V(0, 0.03, 1.47), head=V(0, 0.01, 1.53), top=V(0, 0.0, 1.8),
         sh=V(0.215, 0.03, 1.43), el=V(0.33, 0.07, 1.16), wr=V(0.375, -0.01, 0.93), ha=V(0.385, -0.05, 0.84),
         hip=V(0.11, 0.03, 0.95), kn=V(0.14, -0.1, 0.62), an=V(0.145, 0.11, 0.27), to=V(0.145, -0.05, 0.03))
m = lambda p, s: Vector((p.x * s, p.y, p.z))

# ---------------------------------------------------------------- the body (one remeshed skin)
TK = [(0.0, (0.19, 0.15)), (0.18, (0.2, 0.17)), (0.45, (0.23, 0.19)), (0.75, (0.245, 0.17)), (0.9, (0.2, 0.14)), (1.0, (0.1, 0.09))]
def tprof(t):
    for (t0, a), (t1, b) in zip(TK, TK[1:]):
        if t <= t1: k = (t - t0) / (t1 - t0); k = k * k * (3 - 2 * k); return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)
    return TK[-1][1]
parts = [K.loft('torso', [V(0, 0.04, 0.9), V(0, 0.03, 1.05), V(0, 0.02, 1.2), V(0, 0.02, 1.35), V(0, 0.03, 1.45), V(0, 0.035, 1.52)], tprof, sides=14, n=16, up=(1, 0, 0)),
         K.ellipsoid('belly', (0, -0.1, 1.07), (0.22, 0.2, 0.2)), K.ellipsoid('paunch', (0, -0.16, 1.02), (0.18, 0.13, 0.13)),
         K.ellipsoid('rump', (0, 0.12, 0.95), (0.2, 0.12, 0.13)), K.ellipsoid('traps', (0, 0.07, 1.47), (0.17, 0.09, 0.07)),
         K.loft('neck', [V(0, 0.03, 1.42), V(0, 0.02, 1.52)], lambda t: (0.085, 0.085), sides=12, n=4, up=(1, 0, 0))]
def side(s, L):
    sh, el, wr, ha = (m(J[k], s) for k in ('sh', 'el', 'wr', 'ha'))
    o = [K.ellipsoid('pec', (0.1 * s, -0.085, 1.35), (0.11, 0.06, 0.075), rot=(0.25, 0, 0)), K.ellipsoid('delt', sh + V(0.02 * s, 0, 0.01), (0.1, 0.1, 0.095)),
         K.ellipsoid('lat', (0.19 * s, 0.06, 1.28), (0.08, 0.1, 0.15)), K.ellipsoid('love', (0.18 * s, 0.0, 1.0), (0.09, 0.12, 0.09)),
         HU.limb('uarm', sh, el, 0.085, 0.066, 0.02, 0.45, sides=10), K.ellipsoid('elbow', el + V(0, 0.01, 0), (0.06, 0.06, 0.06)),
         HU.limb('farm', el, wr, 0.07, 0.048, 0.016, 0.3, sides=10),
         K.ellipsoid('fist', wr + V(0.006 * s, -0.025, -0.06), (0.044, 0.055, 0.058)), K.ellipsoid('knuck', wr + V(0.004 * s, -0.06, -0.085), (0.04, 0.03, 0.035)),
         K.ellipsoid('thumb', wr + V(-0.03 * s, -0.05, -0.045), (0.02, 0.035, 0.022), rot=(0.4, 0, 0))]
    # the goat leg: a shaggy haunch and thigh, the knee forward, the shank angled back to the hock, the cannon down to the hoof
    hip, kn, an, to = (m(J[k], s) for k in ('hip', 'kn', 'an', 'to'))
    o += [K.ellipsoid('haunch', hip + V(0.03 * s, 0.03, -0.06), (0.14, 0.16, 0.17)), HU.limb('thigh', hip, kn, 0.15, 0.1, 0.035, 0.3, sides=10),
          K.ellipsoid('knee', kn + V(0, -0.01, 0), (0.07, 0.07, 0.07)), HU.limb('shank', kn, an, 0.075, 0.045, 0.02, 0.25, sides=9),
          K.ellipsoid('hock', an + V(0, 0.01, 0), (0.042, 0.048, 0.045)), HU.limb('cannon', an, to + V(0, 0.02, 0.04), 0.036, 0.03, 0.0, 0.3, sides=8)]
    return o
parts += HU.mirror(side)
parts.append(K.loft('tail', [V(0, 0.15, 0.98), V(0, 0.22, 0.99), V(0, 0.26, 1.04)], lambda t: (0.03 - 0.015 * t, 0.026 - 0.012 * t), sides=7, n=5, up=(1, 0, 0)))
body = K.flesh(parts, NAME, voxel=0.009, smooth=3, smooth_k=0.5, tris=9000, part=PART['body'])

# ---------------------------------------------------------------- the head (face.py): a broad drinker's face
head, eyes_lids, LM = F.head(E, name='head', part=PART['head'], tris=3200, eye_part=PART['eye'], lid_part=PART['lid'], ears=False,
                             nose_k=1.45, brow_k=1.55, jaw_k=1.3, chin_k=1.2, cheek_k=1.25, neck=(E - 0.25, 0.08))
C = Vector((0, 0, E)); P_ = lambda x, y, z: C + V(x, y, z)
hard = []
def bound(ob, bone): K.rigid(ob, bone); hard.append(ob); return ob
# goat ears: pointed, flicked out sideways under the horns
for s in (1, -1):
    bound(K.loft('ear', [P_(0.068 * s, 0.006, -0.004), P_(0.1 * s, 0.016, 0.0), P_(0.13 * s, 0.03, -0.012)], lambda t: (0.009 * (1 - t) + 0.002, 0.022 * (1 - t ** 1.5) + 0.002), sides=6, n=6, up=(0, -1, 0.3), part=PART['skin']), 'head')
# ram's horns: from the brow's corners, back and out in a curl round the ears, ridged and tapering
for s in (1, -1):
    pts = []  # a spiral round a centre behind and above the ear: up from the crown's front, back, down, and forward at the cheek
    for i in range(19):
        t = i / 18; a = -0.75 + t * 1.3 * math.tau; r = 0.078 * (1 - 0.5 * t)
        xo = 0.035 + 0.095 * (1 - (1 - min(1.0, t * 1.8)) ** 2) - 0.02 * max(0.0, t - 0.6)
        pts.append(P_(xo * s, 0.03 + r * math.sin(a), 0.028 + r * math.cos(a)))
    bound(K.loft('horn', pts, lambda t: (0.03 * (1 - t) ** 0.85 + 0.004, 0.024 * (1 - t) ** 0.85 + 0.004), sides=7, n=40, up=(s, 0, 0), part=PART['horn'],
                 shape=lambda th, t: 1.0 + 0.1 * (math.sin(t * 90) > 0.3)), 'head')
# the mop of black curls (a scalp shell under short spiralled curls) and the beard and moustache
SDF = F.head_sdf(E, nose_k=1.45, brow_k=1.55, jaw_k=1.3, chin_k=1.2, cheek_k=1.25, ears=False, neck=(E - 0.25, 0.08)); HC0 = np.array((0.0, 0.012, E + 0.02))
def surf(d, off=0.0):
    d = np.array(tuple(d), float); d /= np.linalg.norm(d); ts = np.arange(0.22, 0.0, -0.0008); v = SDF(HC0 + d * ts[:, None]) - off
    k = np.nonzero((v[1:] <= 0) & (v[:-1] > 0))[0]
    return Vector(tuple(HC0 + d * (ts[k[0] + 1] if len(k) else 0.09)))
scalp = F.star_mesh('scalp', lambda Pp: SDF(Pp) - 0.01, tuple(HC0), nu=48, nv=32, step=0.001, part=PART['scalp'])
bm = bmesh.new(); bm.from_mesh(scalp.data)
hl = lambda x, y: np.interp(y, [-0.12, -0.07, -0.04, 0.0, 0.05, 0.12], [0.075, 0.07, 0.03, -0.01, -0.06, -0.09])
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z - E < hl(v.co.x, v.co.y)], context='VERTS'); bm.to_mesh(scalp.data); bm.free(); scalp.data.update()
F.decimate(scalp, 900); K.set_part(scalp, PART['scalp'])
locks = []; lid = 0; rng = np.random.default_rng(7)
for k in range(26):  # short curls all over the crown: each a tight spiral lock
    g = k * 2.39996; zf = 1 - (k + 0.5) / 26 * 1.15; rr = math.sqrt(max(0.0, 1 - zf * zf)); d = Vector((math.cos(g) * rr, math.sin(g) * rr * 1.1 + 0.15, zf * 0.9 + 0.1))
    if d.y < -0.55 and d.z < 0.55: continue
    p0 = surf(d, 0.008); out = d.normalized(); tng = out.orthogonal().normalized(); bit = out.cross(tng); lid += 1
    path = [p0 + out * (0.006 + 0.012 * u) + (tng * math.cos(u * 7) + bit * math.sin(u * 7)) * 0.012 * (1 - 0.4 * u) + V(0, 0, -0.03 * u) for u in np.linspace(0, 1, 6)]
    locks.append(F.strand_tube('curl', path, 0.011, 0.01, 0.006, 0.005, tuple(out), lid, n=9, sides=5, tip=0.4, part=PART['hair']))
# the beard: a curly mass over the jaw and chin falling in a point onto the chest (an SDF shell), the moustache in locks
Pt = lambda x, y, z: (x, y, E + z)
bops = [('u', F.ell(Pt(0, -0.074, -0.122), (0.048, 0.032, 0.036)), 0), ('u', F.ell(Pt(0, -0.088, -0.175), (0.048, 0.034, 0.062)), 0.03),
        ('u', F.ell(Pt(0, -0.1, -0.235), (0.026, 0.022, 0.04)), 0.03)]
for s_ in (1, -1):
    bops += [('u', F.chain([Pt(0.064 * s_, -0.008, -0.07), Pt(0.06 * s_, -0.028, -0.1), Pt(0.042 * s_, -0.066, -0.122), Pt(0.0, -0.086, -0.13)], 0.017, 0.02), 0.02)]
bsdf = F.compose(bops)
beardm = F.star_mesh('beard', bsdf, Pt(0, -0.05, -0.14), nu=48, nv=36, tmax=0.2, step=0.0008, part=PART['beard'])
F.displace(beardm, lambda Pp, N: 0.003 * np.sin(Pp[:, 0] * 260 + Pp[:, 2] * 90) * np.sin(Pp[:, 2] * 210 + Pp[:, 1] * 70))  # curls
F.decimate(beardm, 1400); K.set_part(beardm, PART['beard'])
cb = np.zeros(len(beardm.data.vertices) * 3); beardm.data.vertices.foreach_get('co', cb); cb = cb.reshape(-1, 3)
wj_ = np.clip((E - 0.085 - cb[:, 2]) / 0.03, 0, 1) * np.clip((-cb[:, 1] - 0.02) / 0.03, 0, 1)
for bone_, w_ in (('jaw', wj_), ('head', 1 - wj_)):
    vg = beardm.vertex_groups.new(name=bone_)
    for i in np.nonzero(w_ > 1e-3)[0]: vg.add([int(i)], float(w_[i]), 'REPLACE')
beard = [beardm]
for s in (1, -1):  # the moustache, drooping into the beard
    lid += 1; r0 = P_(0.006 * s, -0.1, -0.066)
    beard.append(F.strand_tube('stache', [r0, r0 + V(0.022 * s, -0.004, -0.006), r0 + V(0.038 * s, 0.006, -0.03), r0 + V(0.042 * s, 0.012, -0.06)], 0.009, 0.008, 0.006, 0.005, (0, -1, 0.3), lid, n=8, sides=5, tip=0.4, part=PART['hair'], bone='head'))
hair = K.join([scalp] + locks, 'hair'); K.rigid(hair, 'head')
for b in beard: hard.append(b)
# the ivy wreath: leaves round the crown over the horns' roots, black berries
ring_pts = [P_(math.sin(a) * 0.088, 0.012 - math.cos(a) * 0.1, 0.078 + 0.012 * math.cos(a)) for a in np.linspace(0, math.tau, 17)[:-1]]
for i, p in enumerate(ring_pts):
    a = i / 16 * math.tau; out = Vector((math.sin(a), -math.cos(a), 0.25)).normalized(); tang = Vector((math.cos(a), math.sin(a), 0))
    lv = K.plate('ivy', K.leaf_outline(0.05, 0.05, 7, notch=0.25), 0.004, inset=0.25, relief=0.4, part=PART['leaf'], place=K.placer(p + out * 0.006, (out * 0.75 + V(0, 0, 0.6)).normalized(), (tang * (1 if i % 2 else -1) + V(0, 0, 0.35) - out * 0.15).normalized(), bend=0.0, bow=-0.8))
    bound(lv, 'head')
    if i % 3 == 0: bound(K.ellipsoid('berry', p + out * 0.012 + V(0, 0, -0.008), (0.007, 0.007, 0.007), seg=6, rings=4, part=PART['eye']), 'head')

# ---------------------------------------------------------------- hooves, tufts, the sash, the wineskin, the pan flute
for s, L in ((1, 'L'), (-1, 'R')):
    to = m(J['to'], s)
    for h in (1, -1):  # cloven: two toes
        bound(K.lathe('hoof', [(0.0, 0.0), (0.024, 0.0), (0.026, 0.02), (0.018, 0.05), (0.0, 0.055)], sides=7, c=(to.x + 0.014 * h, to.y - 0.02, 0.0), part=PART['hoof'],
                      lobe=lambda th, i: 1.0 + 0.3 * max(0.0, -math.sin(th)), sy=1.3), 'foot' + L)
    for k in range(22):  # shaggy fur hanging off the haunch and the thigh in two tiers, like a goat's breeches
        a = (k / 11) * math.tau + (0.3 if k >= 11 else 0); tier = k // 11; lid += 1
        tl = 0.2 + 0.4 * tier; hp, kp = m(J['hip'], s), m(J['kn'], s); base = hp.lerp(kp, tl); rr = 0.135 - 0.04 * tier
        out = Vector((math.cos(a), math.sin(a), 0.0)); base = base + out * rr
        bound(F.strand_tube('tuft', [base, base + out * 0.025 + V(0, 0, -0.07), base + out * 0.03 + V(0.01 * math.sin(k), 0.01, -0.15 - 0.03 * (k % 2))], 0.03, 0.026, 0.009, 0.007, tuple(out), lid, n=7, sides=5, tip=0.45, part=PART['fur']), 'thigh' + L)
    for k in range(6):
        a = (k / 6) * math.tau + 0.4; lid += 1; an = m(J['an'], s); base = an + Vector((math.cos(a) * 0.04, math.sin(a) * 0.045, 0.06)); out = Vector((math.cos(a), math.sin(a), 0.0))
        bound(F.strand_tube('fetlock', [base, base + out * 0.02 + V(0, 0, -0.05), base + out * 0.02 + V(0, 0, -0.09)], 0.014, 0.012, 0.005, 0.004, tuple(out), lid, n=6, sides=5, tip=0.5, part=PART['fur']), 'shin' + L)
# the sash: from the left shoulder across the chest and belly to the right hip and back round
sp = F.wrap_ring(body, V(-0.035, 0.03, 1.215), V(-0.818, 0.0, 0.574), 0.29, 0.3, n=36, off=0.008, xdir=(0.575, 0, 0.818))
lid += 1; sash = F.strand_tube('sash', sp + [sp[0]], 0.034, 0.034, 0.006, 0.006, (-0.818, 0.0, 0.574), 900, n=60, sides=4, tip=0.0, part=PART['sash'], root=1.0)
bound(sash, 'chest')
knot = min(sp, key=lambda p: p.z)
for k, dx in enumerate((-0.01, 0.025)):  # the knot's hanging ends
    e0 = knot + V(dx, -0.02, -0.01)
    bound(F.strand_tube('sashend', [e0, e0 + V(-0.02, -0.02, -0.1), e0 + V(-0.015 + 0.02 * k, -0.01, -0.22)], 0.03, 0.026, 0.005, 0.005, (0, -1, 0), 901 + k, n=8, sides=4, tip=0.08, part=PART['sash'], root=1.0), 'hips')
bound(K.ellipsoid('knot', knot + V(0, -0.012, 0), (0.035, 0.03, 0.03), seg=8, rings=6, part=PART['sash']), 'hips')
# the wineskin, held by its neck in the left fist
wl = m(J['wr'], 1) + V(0.005, -0.03, -0.07)
bag = K.ellipsoid('wineskin', wl + V(0.02, 0.0, -0.16), (0.085, 0.065, 0.12), seg=14, rings=10, part=PART['skin'])
bm = bmesh.new(); bm.from_mesh(bag.data)
for v in bm.verts:  # sagging: fuller at the bottom, a crease across it
    d = v.co - (wl + V(0.02, 0.0, -0.16)); v.co += V(d.x * 0.25 * max(0.0, -d.z / 0.12), d.y * 0.2 * max(0.0, -d.z / 0.12), 0) - V(0, 0, 0.01 * math.exp(-(d.z / 0.02) ** 2))
bm.to_mesh(bag.data); bm.free(); bag.data.update()
bound(bag, 'handL')
bound(K.loft('skinneck', [wl + V(0.01, 0, -0.05), wl + V(0.0, 0, 0.02), wl + V(-0.005, 0, 0.045)], lambda t: (0.018 - 0.004 * t, 0.018 - 0.004 * t), sides=7, n=4, up=(1, 0, 0), part=PART['skin']), 'handL')
bound(K.ellipsoid('stopper', wl + V(-0.005, 0, 0.055), (0.013, 0.013, 0.014), seg=6, rings=4, part=PART['reed']), 'handL')
# the pan flute: seven reeds bound with two cords, held upright in the right fist
wr_ = m(J['wr'], -1) + V(-0.0, -0.06, -0.06)
for k in range(7):
    L_ = 0.17 - 0.017 * k; c0 = wr_ + V(0.0, -0.03 + 0.019 * k - 0.05, 0.0)
    bound(K.loft('reed', [c0 + V(0, 0, -0.03), c0 + V(0, 0, L_ - 0.03)], lambda t: (0.0095, 0.0095), sides=6, n=2, up=(1, 0, 0), part=PART['reed']), 'handR')
for zc in (0.0, 0.07):
    bound(K.ellipsoid('cord', wr_ + V(0, 0.007 - 0.05, zc), (0.014, 0.075, 0.008), seg=8, rings=4, part=PART['skin']), 'handR')

# ---------------------------------------------------------------- the rig
rows = HU.human_rows(J, jaw=(LM['jaw'], LM['chin']))
rows += [('eyeL', 'head', tuple(LM['eyeL']), tuple(LM['eyeL'] + V(0, -0.03, 0))), ('eyeR', 'head', tuple(LM['eyeR']), tuple(LM['eyeR'] + V(0, -0.03, 0))),
         ('lids', 'head', (0, LM['eyeL'].y, LM['eyeL'].z), (0, LM['eyeL'].y - 0.03, LM['eyeL'].z)), ('tail1', 'hips', (0, 0.16, 0.98), (0, 0.27, 1.05))]
arm = K.armature(NAME + '_rig', rows)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def set_weights(ob, W):
    tot = sum(W.values()); tot = np.where(tot < 1e-6, 1, tot)
    for bone, w in W.items():
        vg = ob.vertex_groups.get(bone) or ob.vertex_groups.new(name=bone); w = w / tot
        for i in np.nonzero(w > 1e-3)[0]: vg.add([int(i)], float(w[i]), 'REPLACE')
co = np.zeros(len(head.data.vertices) * 3); head.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3); x, y, z = co[:, 0], co[:, 1], co[:, 2]
wh = smooth(E - 0.14, E - 0.1, z - 0.28 * (y + 0.04)); wn = 1 - wh; wc = wn * smooth(E - 0.2, E - 0.24, z)
mz = LM['mouth_z']; wj = smooth(-0.002, 0.004, mz + 0.42 * (y + 0.09) - z) * smooth(-0.005, -0.03, y) * smooth(0.08, 0.055, np.abs(x)) * wh
set_weights(head, {'head': np.clip(wh - wj, 0, 1), 'neck': wn - wc, 'chest': wc, 'jaw': wj})
mesh = K.bind(body, [head, hair] + eyes_lids + hard, arm, bones_auto=[r[0] for r in rows if r[0] not in ('root', 'jaw', 'eyeL', 'eyeR', 'lids', 'tail1')])
K.paint_weights(mesh, 'tail1', lambda co: 1.0 if (co.y > 0.17 and 0.96 < co.z < 1.08 and abs(co.x) < 0.04) else 0.0)
K.limit_weights(mesh)

# ---------------------------------------------------------------- the paint
SKIN = PA.ramp('#2a1610', '#46261a', '#643826', '#804a32', '#9a5e42', '#b07454', '#c48c6a', '#d6a684')
BLUSH = PA.ramp('#3a1010', '#5e1c18', '#822a22', '#a23c2e', '#bc5440', '#d06c54', '#e08a6c')
FUR = PA.ramp('#0c0806', '#18100a', '#26180e', '#362214', '#482e1a', '#5c3c22', '#72502e')
CURL = PA.ramp('#060504', '#0e0b08', '#18130e', '#241c14', '#32281c', '#443626', '#5a4834')
HORN = PA.ramp('#1a140c', '#32281a', '#4e402a', '#6c5a3c', '#8c7852', '#ac9870', '#cab88e')
HOOF = PA.ramp('#060505', '#0e0c0b', '#1a1614', '#28221e', '#3a3028')
PURPLE = PA.ramp('#10060e', '#200a1c', '#341030', '#4c1846', '#66245c', '#823474', '#9e4c8c')
WINE = PA.ramp('#14040a', '#280810', '#3e0e18', '#561620')
IVY = PA.ramp('#08140a', '#0e2210', '#163418', '#204a20', '#2e622a', '#427c38', '#5e9a4c')
REED = PA.ramp('#2a1e0e', '#4a3818', '#6e5626', '#927436', '#b4964c', '#d0b468')
LEATHER = PA.ramp('#140a06', '#26140a', '#3a2010', '#522e18', '#6a3e22', '#844e2c', '#9e6238')
IRIS = PA.ramp('#1a0e02', '#3e2204', '#6a3c08', '#9a5e10', '#c8861c', '#e8b040')

CHEST = PA.ramp('#24160e', '#382316', '#4e321f', '#664429', '#7e5836', '#966c46')  # chest hair: a brown mat that lets the skin's form through

def paint_satyr(pt):
    P = pt.P; x, y, z = P[:, 0], P[:, 1], P[:, 2]; part = pt.part; ax = np.abs(x)
    for s, k in ((1, 'eyeL'), (-1, 'eyeR')): ST.eye(pt, (part == PART['eye']) & (x * s > 0) & (z > E - 0.03) & (z < E + 0.03) & (ax < 0.06), tuple(LM[k]), (0.08 * s, -1, 0.02), IRIS, iris_r=0.6, pupil_r=0.22)
    pt.put(part == PART['eye'], PA.ramp('#04020a', '#140a1c', '#2a1630', '#3e2244'), pt.base_L(k_ao=0.5) + 0.1, rough=0.2)  # ivy berries
    lid = part == PART['lid']; pt.put(lid & pt.inner, PA.ramp('#0a0605', '#1a0e0a'), pt.base_L(k_ao=0.3), rough=0.6); ST.human_skin(pt, lid, SKIN, k_ao=0.3)
    hd = part == PART['head']
    if hd.any():
        mz = LM['mouth_z']; ST.mouth(pt, hd & (y > -0.094) & (np.abs(z - mz) < 0.005) & (ax < 0.024) & (pt.ao < 0.75))
        pt.put(hd & ((x / 0.022) ** 2 + ((z - (mz - 0.006)) / 0.006) ** 2 < 1) & (pt.N[:, 1] < -0.2), PA.ramp('#3a1010', '#5a1c1a', '#7a2c28', '#943c36', '#a84e46'), pt.base_L(k_ao=0.7) + 0.05, rough=0.4, dither=0.4)
        for s in (1, -1):
            bx = ax / 0.056; curve = E + 0.019 + 0.008 * np.sin(np.clip(bx, 0, 1) * math.pi * 0.9) - 0.006 * bx ** 3
            st = np.sin(x * s * 1300 - (z - curve) * 2600) > 0.2
            pt.put(hd & (x * s > 0.008) & (ax < 0.058) & (np.abs(z - curve) < 0.0058) & (y < -0.06), CURL, pt.base_L(k_ao=0.4) + 0.06 + st * 0.06, rough=0.7, dither=0.25)
        nose = np.exp(-((P - np.array([0, -0.11, E - 0.05])) ** 2).sum(1) / 0.016 ** 2) * 1.2  # the drinker's nose and cheeks
        cheeks = sum(np.exp(-((P - np.array([0.045 * s, -0.08, E - 0.035])) ** 2).sum(1) / 0.022 ** 2) for s in (1, -1))
        ST.human_skin(pt, hd, SKIN, blush=nose + cheeks * 0.8, Rb=BLUSH, k_ao=0.8, pores=0.02, dither=0.35)
    ST.horn(pt, part == PART['horn'], P[:, 2] * 3 + P[:, 0] * 2, HORN)
    pt.put(part == PART['hoof'], HOOF, pt.base_L(k_ao=0.8) + 0.1 + (np.sin(z * 900) > 0.6) * 0.05, rough=0.35, dither=0.3)
    F.paint_strands(pt, (part == PART['hair']), CURL, sheen=0.25, root_dark=0.1)
    ST.fur(pt, part == PART['beard'], CURL, size=0.009, stretch=2.2)
    pt.put(part == PART['scalp'], CURL, pt.base_L(k_ao=0.9) - 0.08, rough=0.6, dither=0.3)
    F.paint_strands(pt, part == PART['fur'], FUR, sheen=0.15, root_dark=0.12, n1=2.0, n2=5.0)
    lf = part == PART['leaf']
    if lf.any():
        fu, fv = pt.ex['fu'], pt.ex['fv']; vein = (np.abs(fu) < 0.08) | (np.abs(np.abs(fu) - (1 - np.abs(fv)) * 0.5) < 0.06)
        pt.put(lf & vein & pt.inner, IVY, pt.base_L(k_ao=0.7) + 0.22, rough=0.5); pt.put(lf, IVY, pt.base_L(k_ao=0.7) + (pt.inner * 0.05) - (~pt.inner) * 0.12, rough=0.45, dither=0.35)
    sa = part == PART['sash']
    if sa.any():
        fu, fv = pt.ex['fu'], pt.ex['fv']; ac = fu - np.round(fu / 10.0) * 10
        stain = (PA.vnoise(P * 22, 5.0) > 0.6) | (PA.fbm(P * 9, 2, 3.0) > 0.68)
        pt.put(sa & (np.abs(ac) > 0.78), ST.BRASS, pt.base_L(k_ao=0.7) - 0.05 + (np.sin(fv * 900) > 0.5) * 0.08, rough=0.4, metal=0.7)
        pt.put(sa & stain, WINE, pt.base_L(k_ao=0.8), rough=0.6, dither=0.4)
        ST.wool(pt, sa, PURPLE, nap=0.12, fold=0.2)
    sk = part == PART['skin']
    ST.leather(pt, sk & (z < 1.0) & (x > 0.2), LEATHER, polish=0.3)  # the wineskin and its cords
    ST.leather(pt, sk & (z < 1.0), PA.ramp('#2a1c10', '#4a3420', '#6a4c30', '#8a6640'), polish=0.1)
    ST.human_skin(pt, sk, SKIN, k_ao=0.8, pores=0.02)  # the ears
    rd = part == PART['reed']
    pt.put(rd, REED, pt.base_L(k_ao=0.7) + (np.abs(((z - 0.9) * 60) % 1 - 0.5) < 0.05) * -0.15 + (PA.vnoise(P * np.array([200, 200, 20.0]), 3.0) - 0.5) * 0.12, rough=0.45, dither=0.35)
    b = part == PART['body']
    if b.any():
        legs = b & (z < 0.97 + 0.03 * (y > 0))
        ST.fur(pt, legs | (b & (y > 0.12) & (z < 1.02)), FUR, size=0.022, stretch=2.8)  # the shaggy goat legs and rump
        hz = np.exp(-(x / 0.09) ** 2 - ((z - 1.33) / 0.09) ** 2) + 0.7 * np.exp(-(x / 0.03) ** 2 - ((z - 1.15) / 0.12) ** 2)  # chest hair: a dark mat down to the navel
        ST.fur(pt, b & (y < -0.02) & (hz + (PA.vnoise(P * 40, 2.0) - 0.5) * 0.7 > 0.62), CHEST, size=0.012, stretch=1.6)
        ST.human_skin(pt, b, SKIN, blush=np.exp(-((P - np.array([0, -0.2, 1.06])) ** 2).sum(1) / 0.12 ** 2) * 0.7, Rb=BLUSH, k_ao=0.85, pores=0.02, dither=0.35)

HCs = Vector((0, 0.0, E))
F.texture_scaled(mesh, NAME, 1024, paint_satyr, {PART['head']: (1.6, HCs), PART['beard']: (1.3, HCs), PART['eye']: (1.6, HCs), PART['lid']: (1.6, HCs), PART['body']: (0.85, V(0, 0, 1.0)), PART['scalp']: (0.7, HCs)})
if not A['nopng']: K.export(arm, mesh, NAME)
if A['preview']: K.preview(mesh, NAME, A['out'] or '/tmp/greek', h=1.95, close=[((0, -0.05, E - 0.02), 0.75, -25), ((0, -0.1, 1.1), 2.0, 35)])
