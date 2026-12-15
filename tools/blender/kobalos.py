# THE KOBALOS (Act I regular): a thieving goblin sprite of Dionysus' rout, small and quick. Green warty hide, a big
# bald head with a long hooked nose, bat ears, yellow eyes and a wide sharp-toothed grin; a lean body in a patched red
# hooded tunic (the hood thrown back round his neck), ochre shorts patched and stitched, long arms with big knobbly
# hands (a bronze shiv in the right), big bare clawed feet, and a bulging burlap sack of stolen cards on his back.
# Rig: the Limbo human names (acting.js crouches him, darts him in and stabs) + jaw, eyes and lids (face.py).
#   blender -b --factory-startup --python tools/blender/kobalos.py [-- --preview --shots=<dir>]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
import kit as K, paint as PA, styles as ST, human as HU, face as F
from kit import V

A = K.args(); K.reset(); NAME = 'kobalos'; K.OUT = os.path.join(K.REPO, 'assets', 'models', 'greek')
PART = {'body': 0, 'head': 1, 'eye': 2, 'lid': 3, 'ear': 4, 'tooth': 5, 'nail': 6, 'cloth': 7, 'shorts': 8, 'sack': 9, 'card': 10, 'rope': 11, 'blade': 12}
E0, EK, HS = 1.665, 1.04, 1.32  # the head is sculpted at human size, then scaled up and set on the small body
J = dict(hips=V(0, 0.02, 0.56), spine=V(0, 0.015, 0.66), chest=V(0, 0.0, 0.79), neck=V(0, 0.02, 0.88), head=V(0, 0.01, 0.93), top=V(0, 0.0, 1.22),
         sh=V(0.135, 0.025, 0.83), el=V(0.21, 0.06, 0.62), wr=V(0.25, -0.01, 0.43), ha=V(0.26, -0.05, 0.34),
         hip=V(0.072, 0.02, 0.53), kn=V(0.088, -0.05, 0.3), an=V(0.09, 0.02, 0.075), to=V(0.1, -0.16, 0.02))
m = lambda p, s: Vector((p.x * s, p.y, p.z))
HM = Matrix.Translation(V(0, 0.0, EK)) @ Matrix.Scale(HS, 4) @ Matrix.Translation(V(0, 0, -E0))
hp = lambda v: HM @ Vector(v)

# ---------------------------------------------------------------- the body: lean, pot-bellied, long-armed, big-footed
TK = [(0.0, (0.105, 0.085)), (0.3, (0.1, 0.09)), (0.6, (0.115, 0.085)), (0.85, (0.12, 0.08)), (1.0, (0.06, 0.055))]
def tprof(t):
    for (t0, a), (t1, b) in zip(TK, TK[1:]):
        if t <= t1: k = (t - t0) / (t1 - t0); k = k * k * (3 - 2 * k); return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)
    return TK[-1][1]
parts = [K.loft('torso', [V(0, 0.03, 0.5), V(0, 0.02, 0.62), V(0, 0.01, 0.74), V(0, 0.02, 0.84), V(0, 0.03, 0.9)], tprof, sides=12, n=12, up=(1, 0, 0)),
         K.ellipsoid('belly', (0, -0.05, 0.62), (0.1, 0.085, 0.09)), K.ellipsoid('rump', (0, 0.07, 0.53), (0.1, 0.07, 0.07)),
         K.loft('neck', [V(0, 0.03, 0.84), V(0, 0.02, 0.95)], lambda t: (0.045, 0.045), sides=10, n=4, up=(1, 0, 0))]
def side(s, L):
    sh, el, wr = m(J['sh'], s), m(J['el'], s), m(J['wr'], s); hip, kn, an, to = (m(J[k], s) for k in ('hip', 'kn', 'an', 'to'))
    o = [K.ellipsoid('delt', sh + V(0.01 * s, 0, 0), (0.05, 0.05, 0.048)), HU.limb('uarm', sh, el, 0.042, 0.032, 0.008, 0.4, sides=9),
         K.ellipsoid('elbow', el + V(0, 0.008, 0), (0.034, 0.034, 0.036)), HU.limb('farm', el, wr, 0.036, 0.028, 0.008, 0.3, sides=9),
         K.ellipsoid('palm', wr + V(0.004 * s, -0.018, -0.05), (0.028, 0.045, 0.055)),
         HU.limb('thigh', hip, kn, 0.06, 0.042, 0.01, 0.3, sides=9), K.ellipsoid('knee', kn + V(0, -0.008, 0), (0.042, 0.042, 0.045)),
         HU.limb('shin', kn, an, 0.04, 0.03, 0.012, 0.3, sides=9, back=-0.6),
         K.loft('foot', [an + V(0, 0.05, -0.05), an + V(0, -0.02, -0.055), to + V(0, 0.03, 0.0)], lambda t: (0.032 + 0.008 * t, 0.042 + 0.012 * t), sides=9, n=7, up=(0, 0, 1))]
    return o
parts += HU.mirror(side)
body = K.flesh(parts, NAME, voxel=0.0055, smooth=3, smooth_k=0.5, tris=6500, part=PART['body'])

# ---------------------------------------------------------------- the head: a goblin's face sculpted on face.py, scaled up
P0 = lambda x, y, z: (x, y, E0 + z)
nose = [('u', F.cap(P0(0, -0.096, 0.004), P0(0, -0.145, -0.036), 0.008, 0.012, sx=0.8), 0.012), ('u', F.ell(P0(0, -0.142, -0.046), (0.012, 0.012, 0.011)), 0.008)]  # the long hooked nose
head, eyes_lids, LM = F.head(E0, name='head', part=PART['head'], tris=3000, eye_part=PART['eye'], lid_part=PART['lid'], ears=False, eye_r=0.0145,
                             nose_k=1.6, brow_k=1.7, jaw_k=1.15, chin_k=1.5, cheek_k=1.3, neck=(E0 - 0.25, 0.04), extra=nose)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def set_weights(ob, W):
    tot = sum(W.values()); tot = np.where(tot < 1e-6, 1, tot)
    for bone, w in W.items():
        vg = ob.vertex_groups.get(bone) or ob.vertex_groups.new(name=bone); w = w / tot
        for i in np.nonzero(w > 1e-3)[0]: vg.add([int(i)], float(w[i]), 'REPLACE')
co = np.zeros(len(head.data.vertices) * 3); head.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3); x, y, z = co[:, 0], co[:, 1], co[:, 2]
wh = smooth(E0 - 0.15, E0 - 0.12, z - 0.28 * (y + 0.04)); mz = LM['mouth_z']
wj = smooth(-0.002, 0.004, mz + 0.42 * (y + 0.09) - z) * smooth(-0.005, -0.03, y) * smooth(0.08, 0.055, np.abs(x)) * wh
set_weights(head, {'head': np.clip(wh - wj, 0, 1), 'neck': 1 - wh, 'jaw': wj})
hard = []
def bound(ob, bone): K.rigid(ob, bone); hard.append(ob); return ob
# teeth: a row of small sharp ones along the upper lip, two bigger at the corners, a few in the jaw
for k in range(9):
    u = (k / 8 - 0.5) * 2; xx = u * 0.022; yy = -0.093 + 0.016 * u * u; big = 1.5 if abs(abs(u) - 0.75) < 0.15 else 1.0
    t0 = P0(xx, yy, mz - E0 + 0.001)
    bound(K.loft('tooth', [Vector(t0), Vector(t0) + V(0, -0.001, -0.007 * big)], lambda t: (0.0028 * (1 - t) + 0.0004, 0.0022 * (1 - t) + 0.0004), sides=4, n=3, part=PART['tooth']), 'head')
for k in range(6):
    u = (k / 5 - 0.5) * 2; t0 = P0(u * 0.018, -0.089 + 0.014 * u * u, mz - E0 - 0.006)
    bound(K.loft('tooth', [Vector(t0), Vector(t0) + V(0, -0.001, 0.006)], lambda t: (0.0024 * (1 - t) + 0.0004, 0.002 * (1 - t) + 0.0004), sides=4, n=3, part=PART['tooth']), 'jaw')
# bat ears: big leaf-shaped plates out to the sides and up, the inner bowl pinker
for s in (1, -1):
    bound(K.plate('ear', [(0.0, 0.0), (0.028, 0.008), (0.046, 0.035), (0.05, 0.07), (0.038, 0.11), (0.018, 0.15), (0.004, 0.19), (-0.004, 0.14), (-0.014, 0.09), (-0.022, 0.045), (-0.02, 0.015)], 0.005, inset=0.35, relief=0.7, part=PART['ear'],
                  place=K.placer(Vector(P0(0.07 * s, 0.005, -0.01)), V(0, -0.3, 1).normalized() * -1, V(1 * s, 0.25, 0.35).normalized(), bend=0.0, bow=-1.8)), 'head')
heads = [head] + eyes_lids + hard
for o in heads: o.data.transform(HM); o.data.update()
LM = {k: (hp(v) if isinstance(v, Vector) else v) for k, v in LM.items()}; LM['mouth_z'] = (HM @ V(0, 0, mz)).z
hard = list(hard)

# ---------------------------------------------------------------- the clothes, the hands, the feet, the sack and the shiv
CL = PART['cloth']
cowl = F.wrap_ring(body, V(0, 0.03, 0.885), V(0, 0.25, 1), 0.08, 0.075, n=24, off=0.004, xdir=(1, 0, 0))
bound(K.loft('cowl', cowl + cowl[:1], lambda t: (0.024, 0.03), sides=7, n=None, up=(0, 0, 1), part=CL, cap0=False, cap1=False), 'chest')
hood = [V(0.07, 0.07, 0.9), V(0.05, 0.13, 0.86), V(0.0, 0.15, 0.82), V(-0.05, 0.13, 0.86), V(-0.07, 0.07, 0.9)]
bound(K.loft('hood', K.catmull(hood, 12), lambda t: (0.03 + 0.03 * math.sin(t * math.pi), 0.05 + 0.03 * math.sin(t * math.pi)), sides=8, up=(0, 0.6, 1), part=CL), 'chest')
for s, L in ((1, 'L'), (-1, 'R')):
    wr = m(J['wr'], s); to = m(J['to'], s)
    bound(HU.ring('cuff', m(J['el'], s).lerp(wr, 0.12), wr - m(J['el'], s), 0.04, 0.03, 0.012, sides=10, part=CL), 'farm' + L)
    for k in range(4):  # long knobbly fingers, curled, each with a dark claw
        b0 = wr + V((0.016 - 0.011 * k) * s, -0.03 + 0.012 * abs(k - 1.5), -0.095)
        f = [b0, b0 + V(0.004 * s, -0.025, -0.035), b0 + V(0.004 * s, -0.035, -0.07), b0 + V(0.002 * s, -0.02, -0.095)]
        bound(K.loft('finger', K.catmull(f, 7), lambda t: (0.0095 * (1 - 0.3 * t), 0.0085 * (1 - 0.3 * t)), sides=6, part=PART['body'], up=(1, 0, 0)), 'hand' + L)
        bound(K.loft('claw', [f[-1], f[-1] + V(0, 0.012, -0.012)], lambda t: (0.0045 * (1 - t) + 0.0008, 0.004 * (1 - t) + 0.0008), sides=4, n=2, part=PART['nail']), 'hand' + L)
    th = [wr + V(-0.02 * s, -0.04, -0.04), wr + V(-0.03 * s, -0.07, -0.06), wr + V(-0.025 * s, -0.085, -0.085)]
    bound(K.loft('thumb', K.catmull(th, 5), lambda t: (0.011 * (1 - 0.3 * t), 0.01 * (1 - 0.3 * t)), sides=6, part=PART['body'], up=(1, 0, 0)), 'hand' + L)
    for k in range(4):  # toes with claws
        tx = (k - 1.2) * 0.02 * s; b0 = to + V(tx, 0.03, 0.012)
        tp = b0 + V(tx * 0.3, -0.05 + 0.006 * k, -0.004)
        bound(K.loft('toe', [b0, tp], lambda t: (0.011 * (1 - 0.3 * t), 0.0095 * (1 - 0.3 * t)), sides=6, n=4, part=PART['body'], up=(0, 0, 1)), 'foot' + L)
        bound(K.loft('tclaw', [tp, tp + V(0, -0.014, -0.009)], lambda t: (0.005 * (1 - t) + 0.001, 0.004 * (1 - t) + 0.001), sides=4, n=2, part=PART['nail']), 'foot' + L)
    # the shorts' legs: a loose ochre tube over the thighs, ragged hem
    hip, kn = m(J['hip'], s), m(J['kn'], s)
    bound(K.loft('shortleg', [hip + V(0, 0, 0.04), hip.lerp(kn, 0.72)], lambda t: (0.072 + 0.008 * t, 0.075 + 0.008 * t), sides=12, n=5, up=(0, -1, 0), part=PART['shorts'], cap0=False, cap1=False,
                 shape=lambda th, t: 1.0 + 0.06 * math.sin(th * 5) * t), 'thigh' + L)
bound(K.loft('shortseat', [V(0, 0.025, 0.47), V(0, 0.025, 0.62)], lambda t: (0.128, 0.105), sides=16, n=5, up=(1, 0, 0), part=PART['shorts'], cap0=False, cap1=False), 'hips')
bound(HU.ring('belt', V(0, 0.025, 0.615), V(0, 0, 1), 0.13, 0.025, 0.012, sides=16, part=PART['rope'], sy=0.82), 'hips')
# the sack: over the left shoulder, bulging on the back, its neck tied, cards spilling out of the mouth
sc = V(0.03, 0.17, 0.74)
sack = K.ellipsoid('sack', sc, (0.13, 0.09, 0.16), seg=16, rings=12, part=PART['sack'])
F.displace(sack, lambda Pp, N: 0.012 * np.sin(Pp[:, 0] * 60 + Pp[:, 2] * 30) * np.sin(Pp[:, 2] * 45) - 0.02 * np.exp(-((Pp[:, 2] - 0.6) / 0.03) ** 2))
bound(sack, 'chest')
neck_ = [sc + V(0.07, -0.01, 0.13), sc + V(0.1, -0.03, 0.2), sc + V(0.11, -0.05, 0.24)]
bound(K.loft('sackneck', neck_, lambda t: (0.035 + 0.012 * t, 0.03 + 0.01 * t), sides=10, n=5, up=(1, 0, 0), part=PART['sack'], cap1=False), 'chest')
bound(HU.ring('tie', neck_[0].lerp(neck_[1], 0.4), neck_[1] - neck_[0], 0.04, 0.018, 0.01, sides=10, part=PART['rope']), 'chest')
strap = F.wrap_ring(body, V(0.0, 0.03, 0.72), V(0.55, 0.0, 0.83), 0.15, 0.14, n=24, off=0.006, xdir=(-0.83, 0, 0.55))
bound(K.loft('strap', strap + strap[:1], lambda t: (0.008, 0.016), sides=4, up=(0.55, 0, 0.83), part=PART['rope'], cap0=False, cap1=False), 'chest')
for k in range(6):  # stolen cards, fanned out of the sack's mouth
    a = (k - 2.5) * 0.28; c0 = neck_[2] + V(0.0, 0.0, 0.02)
    bound(K.plate('card', [(-0.024, 0.0), (0.024, 0.0), (0.024, 0.068), (-0.024, 0.068)], 0.0025, inset=0.15, relief=0.3, part=PART['card'],
                  place=K.placer(c0 + V(0.012 * math.sin(a * 3), 0.01 * k - 0.025, 0.0), V(math.cos(a), 0.2, math.sin(a) * 0.3).normalized(), V(-math.sin(a) * 0.5, -0.25, 1).normalized(), bend=0.0, bow=0.6)), 'chest')
# the shiv: a short leaf-bladed bronze knife with a rag-wrapped grip, point forward, in the right fist
g0 = m(J['wr'], -1) + V(0.0, -0.045, -0.075); dirb = V(0.0, -1, -0.15).normalized()
bound(K.loft('grip', [g0 - dirb * 0.035, g0 + dirb * 0.035], lambda t: (0.009, 0.009), sides=6, n=3, up=(1, 0, 0), part=PART['rope']), 'handR')
bound(K.plate('blade', [(0.0, -0.012), (0.012, 0.0), (0.008, 0.06), (0.0, 0.095), (-0.008, 0.06), (-0.012, 0.0)], 0.004, inset=0.2, relief=0.3, part=PART['blade'],
              place=K.placer(g0 + dirb * 0.04, V(1, 0, 0), dirb, bend=0.0)), 'handR')

# ---------------------------------------------------------------- the rig
rows = HU.human_rows(J, jaw=(LM['jaw'], LM['chin']))
rows += [('eyeL', 'head', tuple(LM['eyeL']), tuple(LM['eyeL'] + V(0, -0.03, 0))), ('eyeR', 'head', tuple(LM['eyeR']), tuple(LM['eyeR'] + V(0, -0.03, 0))),
         ('lids', 'head', (0, LM['eyeL'].y, LM['eyeL'].z), (0, LM['eyeL'].y - 0.03, LM['eyeL'].z))]
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, [head] + eyes_lids + hard, arm, bones_auto=[r[0] for r in rows if r[0] not in ('root', 'jaw', 'eyeL', 'eyeR', 'lids')])
K.limit_weights(mesh)

# ---------------------------------------------------------------- the paint
SKIN = PA.ramp('#101208', '#1c2010', '#2a3018', '#3a4220', '#4c552a', '#606a34', '#787e42', '#909654', '#a8ac6c')
EARIN = PA.ramp('#2a0e0a', '#4a1c14', '#6e2e20', '#904634', '#ae624a', '#c88066')
RED = PA.ramp('#140406', '#28080a', '#420c10', '#5e1216', '#7c1a1c', '#982824', '#b23c30', '#c85a44')
OCHRE = PA.ramp('#1e1406', '#3a280c', '#5a4014', '#7a581e', '#9a722a', '#b88c3a', '#d0a650')
PATCH = PA.ramp('#10140e', '#1e2418', '#2e3626', '#424a36', '#5a6248')
BURLAP = PA.ramp('#1c140a', '#342614', '#4e3a20', '#6a522e', '#86683e', '#a08252', '#b89c68')
ROPE = PA.ramp('#1a1208', '#30220e', '#4a3618', '#664c24', '#826434')
IRIS = PA.ramp('#2a1a00', '#5a3a02', '#94660a', '#c89418', '#ecc030', '#fff070')
NAIL = PA.ramp('#0a0806', '#1a140e', '#2e241a', '#463828', '#5e4e3a')

def paint_kob(pt):
    P = pt.P; x, y, z = P[:, 0], P[:, 1], P[:, 2]; part = pt.part; ax = np.abs(x)
    for s, k in ((1, 'eyeL'), (-1, 'eyeR')): ST.eye(pt, (part == PART['eye']) & (x * s > 0), tuple(LM[k]), (0.1 * s, -1, 0.0), IRIS, iris_r=0.7, pupil_r=0.16, glow=0.15, sclera=PA.ramp('#3a3010', '#7a6a2a', '#b0a050', '#d0c47a'))
    lid = part == PART['lid']; pt.put(lid & pt.inner, PA.ramp('#060804', '#10160a'), pt.base_L(k_ao=0.3), rough=0.6); ST.skin(pt, lid, SKIN, age=0.6)
    ST.ivory(pt, part == PART['tooth'])
    pt.put(part == PART['nail'], NAIL, pt.base_L(k_ao=0.7) + 0.1, rough=0.35, dither=0.3)
    er = part == PART['ear']; pt.put(er & pt.inner, EARIN, pt.base_L(k_ao=0.8) + 0.05 + (np.sin((P[:, 2] - 1.0) * 500) > 0.7) * -0.08, rough=0.6, dither=0.35); ST.skin(pt, er, SKIN, age=0.8)
    hd = part == PART['head']
    if hd.any():
        mz = LM['mouth_z']; ST.mouth(pt, hd & (np.abs(z - mz) < 0.006) & (ax < 0.032) & (pt.ao < 0.8) & (y < -0.06))
        lips = hd & (np.abs(z - mz) < 0.011) & (ax < 0.034) & (y < -0.07)
        pt.put(lips, PA.ramp('#1a1208', '#2e2010', '#46301c', '#5e4228'), pt.base_L(k_ao=0.7), rough=0.5, dither=0.3)
        warts = hd & (PA.vnoise(P * 320, 9.0) > 0.87)
        pt.put(warts, SKIN, pt.base_L(k_ao=0.8) + 0.1, rough=0.6, dither=0.2)
        for s_ in (1, -1):  # the grin: the mouth line hooked up into the cheeks
            gx = ax / 0.04; gz = mz + 0.012 * np.clip(gx - 0.6, 0, 1) ** 2 * 6
            pt.put(hd & (x * s_ > 0.024) & (ax < 0.046) & (np.abs(z - gz) < 0.0022) & (y < -0.05), PA.ramp('#0a0604', '#1a1008'), pt.base_L(k_ao=0.6), rough=0.6)
        ST.skin(pt, hd, SKIN, age=1.0)
    cl = part == PART['cloth']
    pt.put(cl & (PA.vnoise(P * 30, 3.0) > 0.72), PA.ramp('#2a0e0a', '#4a1a14', '#6a2a1e'), pt.base_L(k_ao=0.8), rough=0.9, dither=0.4)  # grime
    ST.wool(pt, cl, RED, nap=0.15, fold=0.22)
    sh_ = part == PART['shorts']
    if sh_.any():
        cu = np.floor(P * 14.0); h = (np.sin(cu[:, 0] * 12.9898 + cu[:, 1] * 78.233 + cu[:, 2] * 37.719) * 43758.5453) % 1
        fr = P * 14.0 - cu; edge = (np.min(np.minimum(fr, 1 - fr), axis=1) < 0.08)
        patch = sh_ & (h > 0.82)
        pt.put(patch & edge & (((pt.tx + pt.ty) % 3) == 0), ROPE, pt.base_L() + 0.15, rough=0.8)  # stitches round the patch
        ST.wool(pt, patch, PATCH, nap=0.1)
        ST.wool(pt, sh_, OCHRE, nap=0.15, fold=0.25)
    sk = part == PART['sack']
    if sk.any():
        wv = (((pt.tx // 2) + (pt.ty // 2)) % 2) * 1.0
        pt.put(sk, BURLAP, pt.base_L(k_ao=0.85) + (wv - 0.5) * 0.12 + (PA.fbm(P * 8, 2, 1.0) - 0.5) * 0.2, rough=0.9, dither=0.4)
    cd = part == PART['card']
    if cd.any():
        fu, fv = pt.ex['fu'], pt.ex['fv']; border = (np.abs(fu) > 0.78) | (fv > 0.9) | (fv < 0.08)
        pt.put(cd & pt.inner & ~border & (np.abs(np.sin(fu * 9) * np.sin(fv * 14)) > 0.5), RED, pt.base_L(k_ao=0.6) + 0.1, rough=0.6)
        pt.put(cd & border, ST.BRASS, pt.base_L(k_ao=0.6), rough=0.4, metal=0.6)
        pt.put(cd, PA.ramp('#3a2e1e', '#6a5a3e', '#9a8862', '#c4b48a', '#ddd0a8'), pt.base_L(k_ao=0.6) - 0.05, rough=0.7, dither=0.3)
    ST.leather(pt, part == PART['rope'], ROPE, grain=0.008, polish=0.05)
    ST.bronze(pt, part == PART['blade'])
    b = part == PART['body']
    if b.any():
        tunic = b & (z > 0.6) & (z < 0.87)
        pt.put(b & ~tunic & (PA.vnoise(P * 240, 4.0) > 0.87), SKIN, pt.base_L(k_ao=0.8) + 0.1, rough=0.6, dither=0.2)  # warts
        ST.wool(pt, tunic, RED, nap=0.15, fold=0.22)
        ST.skin(pt, b, SKIN, age=1.0)

HCk = hp(V(0, 0, E0))
F.texture_scaled(mesh, NAME, 1024, paint_kob, {PART['head']: (1.3, HCk), PART['eye']: (1.3, HCk), PART['lid']: (1.3, HCk), PART['ear']: (1.1, HCk)})
if not A['nopng']: K.export(arm, mesh, NAME)
if A['preview']: K.preview(mesh, NAME, A['out'] or '/tmp/greek', h=1.3, close=[((0, -0.05, EK - 0.02), 0.6, -25), ((0, 0.0, 0.7), 1.5, 140)])
