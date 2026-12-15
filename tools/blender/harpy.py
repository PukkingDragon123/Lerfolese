# THE HARPY (Act I regular): the Snatcher, a storm-spirit of Zeus. A gaunt, aged woman, wiry and starved (the ribs
# stand out under sallow skin, the collarbones and hip bones sharp), with a hawk-nosed, hollow-cheeked face, amber
# raptor's eyes and wild, matted grey-streaked black hair; her arms ARE her wings (a bony arm to the wrist, the
# claws of her old fingers hooked at the bend, great ragged umber feathers barred buff), a ruff of feathers over her
# shoulders and breast, feathered haunches, a short fan tail, and below the knee scaly yellow raptor shanks with long
# black hooked talons. Rig: the Limbo human names (uarm/farm/hand = the wing's arm, thigh/shin/foot = the bird legs)
# + jaw, eyes, lids, hair and tail1, so the acting layer flies her in and rakes; her own layer beats the wings.
#   blender -b --factory-startup --python tools/blender/harpy.py [-- --preview --shots=<dir>]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
import kit as K, paint as PA, styles as ST, human as HU, face as F
from kit import V

A = K.args(); K.reset(); NAME = 'harpy'; K.OUT = os.path.join(K.REPO, 'assets', 'models', 'greek')
PART = {'body': 0, 'head': 1, 'eye': 2, 'lid': 3, 'hair': 4, 'scalp': 5, 'feather': 6, 'primary': 7, 'talon': 8, 'ruff': 9, 'tail': 10}
FE, PR = PART['feather'], PART['primary']
E0, EK, HS = 1.665, 1.565, 0.93  # the head is sculpted at the standard size, then set (a little smaller) on her neck
J = dict(hips=V(0, 0.02, 0.93), spine=V(0, 0.02, 1.07), chest=V(0, 0.005, 1.24), neck=V(0, 0.02, 1.4), head=V(0, 0.012, 1.475), top=V(0, 0.0, 1.68),
         sh=V(0.15, 0.035, 1.365), el=V(0.39, 0.09, 1.43), wr=V(0.66, 0.15, 1.4), ha=V(0.97, 0.235, 1.3),
         hip=V(0.085, 0.035, 0.885), kn=V(0.105, -0.08, 0.6), an=V(0.105, 0.085, 0.21), to=V(0.105, -0.06, 0.03))
m = lambda p, s: Vector((p.x * s, p.y, p.z))
HM = Matrix.Translation(V(0, 0.0, EK)) @ Matrix.Scale(HS, 4) @ Matrix.Translation(V(0, 0, -E0)); HMi = HM.inverted()
hp = lambda v: HM @ Vector(v)

# ---------------------------------------------------------------- the body: starved and wiry, the wing-arms bony
TK = [(0.0, (0.11, 0.085)), (0.25, (0.098, 0.074)), (0.55, (0.118, 0.088)), (0.82, (0.13, 0.082)), (1.0, (0.06, 0.05))]
def tprof(t):
    for (t0, a), (t1, b) in zip(TK, TK[1:]):
        if t <= t1: k = (t - t0) / (t1 - t0); k = k * k * (3 - 2 * k); return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)
    return TK[-1][1]
parts = [K.loft('torso', [V(0, 0.035, 0.87), V(0, 0.03, 1.02), V(0, 0.01, 1.18), V(0, 0.02, 1.32), V(0, 0.035, 1.4)], tprof, sides=12, n=12, up=(1, 0, 0)),
         K.ellipsoid('ribcage', (0, 0.005, 1.22), (0.112, 0.088, 0.13)), K.ellipsoid('pelvis', (0, 0.03, 0.9), (0.12, 0.08, 0.07)),
         K.ellipsoid('rump', (0, 0.085, 0.87), (0.1, 0.06, 0.07)),
         K.loft('neck', [V(0, 0.035, 1.36), V(0, 0.03, 1.47)], lambda t: (0.036, 0.04), sides=10, n=4, up=(1, 0, 0))]
def side(s, L):
    sh, el, wr, ha = (m(J[k], s) for k in ('sh', 'el', 'wr', 'ha'))
    return [K.ellipsoid('bust', (0.05 * s, -0.062, 1.25), (0.045, 0.035, 0.04)), K.ellipsoid('delt', sh + V(0.01 * s, 0.0, 0.0), (0.045, 0.045, 0.045)),
            K.loft('clavicle', [V(0.012 * s, -0.045, 1.36), sh + V(-0.02 * s, -0.025, 0.012)], lambda t: (0.011, 0.011), sides=6, n=4, up=(0, 0, 1)),
            HU.limb('uarm', sh, el, 0.038, 0.026, 0.008, 0.4, sides=8), K.ellipsoid('elbow', el + V(0, 0.006, 0), (0.026, 0.026, 0.028)),
            HU.limb('farm', el, wr, 0.027, 0.02, 0.006, 0.3, sides=8), K.ellipsoid('wrist', wr, (0.024, 0.022, 0.024)),
            HU.limb('hand', wr, ha, 0.02, 0.009, 0.0, 0.5, sides=7, flat=0.8),
            *HU.bird_leg(m(J['hip'], s), m(J['kn'], s), m(J['an'], s), m(J['to'], s) + V(0, -0.01, -0.005), k=0.62)]
parts += HU.mirror(side)
body = K.flesh(parts, NAME, voxel=0.0062, smooth=3, smooth_k=0.5, tris=6000, part=PART['body'])
# the starved trunk carved into the skin: ribs arching down from the sternum, a hollow under them, the hip bones
def gaunt(Pp, N):
    x, y, z = Pp[:, 0], Pp[:, 1], Pp[:, 2]; ax = np.abs(x)
    ph = (z + 0.42 * ax - 0.02 * (y > 0.03)) / 0.026; rib = np.cos(ph * math.tau)
    band = np.clip((z - 1.04) / 0.04, 0, 1) * np.clip((1.31 - z) / 0.04, 0, 1) * np.clip((ax - 0.022) / 0.02, 0, 1) * (ax < 0.16)
    band *= 1 - np.exp(-((ax - 0.05) / 0.035) ** 2 - ((z - 1.25) / 0.04) ** 2) * (y < -0.03)  # not over the breasts
    d = 0.0032 * rib * band
    d -= 0.006 * np.exp(-(x / 0.07) ** 2 - ((z - 1.0) / 0.035) ** 2) * (y < 0)  # the hollow belly under the ribs
    for s in (1, -1): d += 0.004 * np.exp(-((x - 0.095 * s) / 0.02) ** 2 - ((z - 0.95) / 0.02) ** 2) * (y < 0.03)  # hip bones
    d += 0.0018 * np.exp(-(x / 0.012) ** 2) * (z > 1.1) * (z < 1.36) * (y < -0.02)  # the sternum
    d -= 0.004 * np.exp(-(x / 0.014) ** 2 - ((z - 1.36) / 0.015) ** 2) * (y < 0)  # the hollow of the throat
    return d * ((z > 0.85) & (z < 1.42))
F.displace(body, gaunt)

# ---------------------------------------------------------------- the head: an old hawk-faced woman, sculpted on face.py
P0 = lambda x, y, z: (x, y, E0 + z)
def hollow(Pp, N):
    d = np.zeros(len(Pp)); c = np.array((0, 0, E0))
    g = lambda p, r: np.exp(-((Pp - (c + np.array(p))) ** 2).sum(1) / r ** 2)
    for s in (1, -1):
        d -= 0.0042 * g((0.047 * s, -0.064, -0.052), 0.015)  # hollow cheeks under the cheekbones
        d -= 0.0024 * g((0.064 * s, -0.035, 0.026), 0.013)  # sunken temples
        d -= 0.0014 * g((0.032 * s, -0.084, -0.014), 0.007)  # the eye bags' hollow
        d += 0.0012 * g((0.052 * s, -0.078, -0.026), 0.008)  # the cheekbone's ridge
    return d
nose = [('u', F.cap(P0(0, -0.099, -0.004), P0(0, -0.117, -0.038), 0.0062, 0.0075, sx=0.75), 0.007)]  # the hawk's bridge
head, eyes_lids, LM = F.head(E0, name='head', part=PART['head'], tris=2700, eye_part=PART['eye'], lid_part=PART['lid'], ears=True,
                             nose_k=1.15, brow_k=1.25, jaw_k=0.82, chin_k=1.15, cheek_k=1.3, neck=(E0 - 0.25, 0.05), extra=nose, sculpt=hollow)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def set_weights(ob, W):
    tot = sum(W.values()); tot = np.where(tot < 1e-6, 1, tot)
    for bone, w in W.items():
        vg = ob.vertex_groups.get(bone) or ob.vertex_groups.new(name=bone); w = w / tot
        for i in np.nonzero(w > 1e-3)[0]: vg.add([int(i)], float(w[i]), 'REPLACE')
def coords(ob): co = np.zeros(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('co', co); return co.reshape(-1, 3)
co = coords(head); x, y, z = co[:, 0], co[:, 1], co[:, 2]
wh = smooth(E0 - 0.15, E0 - 0.12, z - 0.28 * (y + 0.04)); mz = LM['mouth_z']
wj = smooth(-0.002, 0.004, mz + 0.42 * (y + 0.09) - z) * smooth(-0.005, -0.03, y) * smooth(0.08, 0.055, np.abs(x)) * wh
set_weights(head, {'head': np.clip(wh - wj, 0, 1), 'neck': 1 - wh, 'jaw': wj})
# the hair: a scalp shell and long matted locks, wild and lifting at the ends (isaac.py's comb, roughened)
SDF = F.head_sdf(E0); HC0 = np.array((0.0, 0.012, E0 + 0.02)); TAU = math.tau
def surf(d, off=0.0):
    d = np.array(tuple(d), float); d /= np.linalg.norm(d); ts = np.arange(0.2, 0.0, -0.0008); v = SDF(HC0 + d * ts[:, None]) - off
    k = np.nonzero((v[1:] <= 0) & (v[:-1] > 0))[0]
    if not len(k): return Vector(tuple(HC0 + d * 0.09))
    k = k[0]; t0 = ts[k + 1] + 0.0008 * (-v[k + 1]) / max(v[k] - v[k + 1], 1e-9); return Vector(tuple(HC0 + d * t0))
def hairline(x, y): return np.interp(y, [-0.12, -0.07, -0.045, -0.02, 0.02, 0.06, 0.12], [0.075, 0.066, 0.045, 0.005, -0.025, -0.08, -0.1]) - 0.12 * np.clip(np.abs(x) - 0.035, 0, 0.03) * (y < -0.04)
scalp = F.star_mesh('scalp', lambda Pp: SDF(Pp) - 0.0055, tuple(HC0), nu=64, nv=44, step=0.001, part=PART['scalp'])
bm = bmesh.new(); bm.from_mesh(scalp.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z - E0 < hairline(v.co.x, v.co.y)], context='VERTS'); bm.to_mesh(scalp.data); bm.free(); scalp.data.update()
F.decimate(scalp, 800); K.set_part(scalp, PART['scalp'])
def comb(d0, d1, fall, off, mm=6, wave=(0.012, 1.2, 0.0), wdir=(0, 1, 0), bulge=0.006):
    d0, d1 = Vector(d0).normalized(), Vector(d1).normalized(); pts = [surf(d0.slerp(d1, i / (mm - 1)), off + bulge * math.sin(i / (mm - 1) * math.pi * 0.8)) for i in range(mm)]
    p0 = pts[-1]; amp, fr, ph = wave; wd = Vector(wdir).normalized(); nf = len(fall)
    for j, f in enumerate(fall):
        t = (j + 1) / nf; pts.append(p0 + Vector(f) + wd * amp * math.sin(t * fr * TAU + ph) * min(1.0, t * 2))
    return pts
rng = np.random.default_rng(7); locks = []; lid = 0
for s in (1, -1):
    for i in range(7):  # from a ragged centre parting over the sides, down past the shoulders, ends lifting and splaying
        g = -0.9 + i * 0.24; lid += 1; r = rng.random(3)
        d0 = (0.01 * s, math.sin(g), math.cos(g)); d1 = (s, 0.5 * math.sin(g) + 0.26, -0.15)
        drop = 0.3 + 0.03 * i + 0.06 * r[0]; out = (0.05 + 0.05 * r[1]) * s
        fl = 0.06 * (i % 3 == 1)  # every third lock flicks out and up at its end (wind-torn)
        fw = -0.09 * (i < 3)  # the front locks fall forward over the collarbones
        fall = [(0.004 * s, 0.012 + fw * 0.2, -0.07), (out * 0.4, 0.03 + fw * 0.7, -drop * 0.45), (out * 0.8, 0.05 + 0.02 * r[2] + fw, -drop * 0.8), (out * 1.3 + fl * s, 0.075 + fw * 1.1, -drop + fl)]
        path = comb(d0, d1, fall, 0.004 + 0.0012 * (7 - i), wave=(0.018, 1.3 + 0.3 * r[2], i * 1.7), wdir=(0.6 * s, 1, 0), bulge=0.011)
        locks.append(F.strand_tube('lock', path, 0.016, 0.024, 0.005, 0.008, tuple(Vector(d0).normalized()), lid, part=PART['hair'], tip=0.35, n=11, sides=5))
for j in range(8):  # the back: crown to mid-back, matted
    xo = (j - 3.5) / 3.5 * 0.9; lid += 1; r = rng.random(2)
    d0 = (xo * 0.3, 0.7, 0.7); d1 = (xo * 1.25, 1.0, -0.4); drop = 0.38 + 0.08 * r[0]
    fall = [(xo * 0.03, 0.01, -0.08), (xo * 0.06, 0.03, -drop * 0.55), (xo * 0.1, 0.05, -drop)]
    path = comb(d0, d1, fall, 0.006, wave=(0.016, 1.2 + 0.3 * r[1], j * 2.1), wdir=(1, 0.3, 0))
    locks.append(F.strand_tube('lock', path, 0.019, 0.026, 0.005, 0.008, tuple(Vector(d0).normalized()), lid, part=PART['hair'], tip=0.35, n=11, sides=5))
hair = K.join([scalp] + locks, 'hair')
heads = [head, hair] + eyes_lids
for o in heads: o.data.transform(HM); o.data.update()
LM = {k: (hp(v) if isinstance(v, Vector) else v) for k, v in LM.items()}; LM['mouth_z'] = (HM @ V(0, 0, mz)).z
HC = hp(V(0, 0.008, E0 + 0.012))
P_ = coords(hair); wl = smooth(EK - 0.03, EK - 0.13, P_[:, 2]); set_weights(hair, {'head': 1 - wl, 'hair': wl})

# ---------------------------------------------------------------- the wings, the ruff, the claws, the talons, the tail
hard = []
def bound(ob, bone): K.rigid(ob, bone); hard.append(ob); return ob
def feather(o, span, d, L_, W_, part=FE, bone=None, n=7, notch=0.0, thick=0.006, inset=0.0, bow=-0.35, bend=0.0):
    return bound(K.plate('feather', K.leaf_outline(L_, W_, n, notch=notch), thick, inset=inset, relief=0.5, part=part,
                         place=K.placer(o, span, d, bend=bend, bow=bow)), bone)
for s, L in ((1, 'L'), (-1, 'R')):
    sh, el, wr, ha = (m(J[k], s) for k in ('sh', 'el', 'wr', 'ha'))
    back = V(0, 0.55, -1).normalized()  # the trailing direction: down and back (the wing hangs open like a torn sail in the hover)
    def frame(a, b):
        sp = (b - a).normalized(); d = (back - sp * sp.dot(back)).normalized(); return sp, d, sp.cross(d) * s
    # primaries on the hand: a ragged fan from pointing back at the wrist to raking out past the tip
    sp, d, nw = frame(wr, ha)
    for k in range(9):
        t = k / 8; o = wr.lerp(ha, 0.1 + 0.9 * t) + d * 0.01 - nw * 0.004 * (k % 2)
        dd = (d * (1 - 0.72 * t) + sp * 0.72 * t).normalized()
        feather(o, (sp - dd * sp.dot(dd)).normalized() if t < 0.95 else nw.cross(dd), dd, 0.44 + 0.14 * math.sin(t * 2.6), 0.1, part=PR, bone='hand' + L, n=7, notch=0.35, bow=-0.25, inset=0.2)
    # secondaries on the forearm and tertials toward the body, long and tattered at the ends
    sp, d, nw = frame(el, wr)
    for k in range(8):
        t = k / 7; o = el.lerp(wr, t) + d * 0.012 - nw * 0.003 * (k % 2)
        feather(o, sp, (d - sp * 0.12 * (1 - t)).normalized(), 0.36 + 0.05 * t, 0.12, part=PR, bone='farm' + L, n=7, notch=0.3, bow=-0.3)
    sp1, d1, nw1 = frame(sh, el)
    for k in range(4):
        t = k / 3; o = sh.lerp(el, 0.2 + 0.8 * t) + d1 * 0.012
        feather(o, sp1, (d1 - sp1 * 0.25).normalized(), 0.26 + 0.07 * t, 0.11, part=FE, bone='uarm' + L, n=6, notch=0.2, bow=-0.3)
    # coverts: two overlapping rows along the whole arm, shorter, on top
    for row, (cnt, L0, W0, lift, off) in enumerate(((9, 0.19, 0.095, 0.012, 0.01), (9, 0.1, 0.07, 0.02, -0.004))):
        for k in range(cnt):
            t = k / (cnt - 1); u = t * 2.0
            a, b = (sh, el) if u < 1 else (el, wr); uu = u if u < 1 else u - 1; p = a.lerp(b, uu)
            sp_, d_, nw_ = frame(a, b)
            feather(p + d_ * off + nw_ * lift, sp_, (d_ - sp_ * 0.1).normalized(), L0 + 0.03 * math.sin(t * math.pi), W0, part=FE, bone=('uarm' if u < 1 else 'farm') + L, n=5, notch=0.0, inset=0.0, thick=0.005, bow=-0.25)
    # her old fingers, become hooked claws at the wing's bend
    for k in range(3):
        b0 = wr + V(-0.005 * s, -0.02 + 0.008 * k, -0.01 - 0.008 * k); dirc = V((0.25 - 0.2 * k) * s, -0.8, -0.45).normalized()
        f = [b0, b0 + dirc * 0.035, b0 + dirc * 0.06 + V(0, 0, -0.012)]
        bound(K.loft('finger', K.catmull(f, 5), lambda t: (0.0085 * (1 - 0.35 * t), 0.0075 * (1 - 0.35 * t)), sides=6, part=PART['body'], up=(0, 0, 1)), 'hand' + L)
        tip = f[-1]; bound(K.loft('claw', K.catmull([tip, tip + dirc * 0.02 + V(0, 0, -0.004), tip + dirc * 0.028 + V(0, 0, -0.02)], 5), lambda t: (0.005 * (1 - t) + 0.0008, 0.0042 * (1 - t) + 0.0008), sides=5, part=PART['talon']), 'hand' + L)
    # the talons: three long toes forward, one back, black hooked claws
    to = m(J['to'], s) + V(0, -0.01, -0.005)
    for k in (-1, 0, 1):
        tip = to + V(0.04 * k * s, -0.085 + abs(k) * 0.018, -0.008)
        bound(K.loft('toe', K.catmull([to + V(0, 0.035, 0.018), to.lerp(tip, 0.5) + V(0, 0, 0.012), tip], 5), lambda t: (0.013 * (1 - t) + 0.006, 0.01 * (1 - t) + 0.005), sides=6, part=PART['body'], up=(0, 0, 1)), 'foot' + L)
        bound(K.loft('talon', K.catmull([tip, tip + V(0, -0.025, 0.0), tip + V(0, -0.035, -0.022)], 5), lambda t: (0.0068 * (1 - t) + 0.0008, 0.006 * (1 - t) + 0.0008), sides=5, part=PART['talon']), 'foot' + L)
    hb = to + V(0, 0.035, 0.018)
    bound(K.loft('heeltoe', [hb, hb + V(0, 0.06, -0.01)], lambda t: (0.011 * (1 - t) + 0.004, 0.009), sides=5, n=3, part=PART['body'], up=(0, 0, 1)), 'foot' + L)
    bound(K.loft('heeltalon', K.catmull([hb + V(0, 0.06, -0.01), hb + V(0, 0.085, -0.012), hb + V(0, 0.095, -0.03)], 4), lambda t: (0.005 * (1 - t) + 0.0008, 0.0045 * (1 - t) + 0.0008), sides=5, part=PART['talon']), 'foot' + L)
# the ruff: a ragged tippet of feathers round the shoulders, over the breast and the back
ruff = F.wrap_ring(body, V(0, 0.02, 1.36), V(0, 0.15, 1), 0.15, 0.11, n=16, off=0.003, xdir=(1, 0, 0))
for k, p in enumerate(ruff):
    a = k / len(ruff) * TAU; out = (p - V(0, 0.02, 1.36)); out.z = 0; out = out.normalized()
    d = (out * 0.45 + V(0, 0, -1)).normalized(); sp = V(0, 0, 1).cross(out).normalized()
    L_ = 0.15 + 0.03 * math.sin(k * 2.3) + 0.03 * (abs(out.x) < 0.5)
    for j, (dl, lift) in enumerate(((0.0, 0.0), (-0.05, 0.012))):
        bound(K.plate('ruff', K.leaf_outline(L_ * (1 - 0.35 * j), 0.1, 5, notch=0.25), 0.005, inset=0.0, part=PART['ruff'],
                      place=K.placer(p + V(0, 0, 0.02 - dl) + out * lift, sp, d, bend=0.0, bow=-0.5)), 'chest')
# the tail: a short fan of barred feathers from the rump
for k in range(7):
    a = (k / 6 - 0.5) * 1.1; d = V(math.sin(a) * 0.5, 0.75, -0.55).normalized()
    bound(K.plate('tailf', K.leaf_outline(0.34 - 0.06 * abs(a), 0.09, 7, notch=0.25), 0.006, inset=0.2, relief=0.5, part=PART['tail'],
                  place=K.placer(V(0, 0.1, 0.9) + V(math.sin(a) * 0.03, 0, 0), V(math.cos(a), -math.sin(a) * 0.4, 0), d, bend=0.0, bow=-0.3)), 'tail1')

# ---------------------------------------------------------------- the rig
rows = HU.human_rows(J, jaw=(LM['jaw'], LM['chin']))
rows += [('eyeL', 'head', tuple(LM['eyeL']), tuple(LM['eyeL'] + V(0, -0.03, 0))), ('eyeR', 'head', tuple(LM['eyeR']), tuple(LM['eyeR'] + V(0, -0.03, 0))),
         ('lids', 'head', (0, LM['eyeL'].y, LM['eyeL'].z), (0, LM['eyeL'].y - 0.03, LM['eyeL'].z)),
         ('hair', 'head', tuple(HC + V(0, 0.03, -0.06)), tuple(HC + V(0, 0.06, -0.32))), ('tail1', 'hips', (0, 0.08, 0.9), (0, 0.3, 0.75))]
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, [head, hair] + eyes_lids + hard, arm, bones_auto=[r[0] for r in rows if r[0] not in ('root', 'jaw', 'eyeL', 'eyeR', 'lids', 'hair', 'tail1')])
K.limit_weights(mesh)

# ---------------------------------------------------------------- the paint
SKIN = PA.ramp('#1a1210', '#33241c', '#4e3a2c', '#6a5240', '#866a52', '#a08466', '#b89e7e', '#ccb496', '#dcc8ac')
BRUISE = PA.ramp('#20141a', '#3a2428', '#583a38', '#74504a')
UMBER = PA.ramp('#0e0a08', '#1c1510', '#2c2219', '#3e3024', '#523f2e', '#68503a', '#7e6448')
BUFF = PA.ramp('#2e2418', '#4e3e2a', '#6e5a3e', '#8e7854', '#ac966c', '#c4b088')
SHAFT = PA.ramp('#3a3226', '#6a5c48', '#9a8a6e', '#bcae90')
HAIR = PA.ramp('#08070a', '#121014', '#1e1a1e', '#2c2629', '#3c3436', '#4e4646')
GREY = PA.ramp('#2c2a2a', '#4a4646', '#6a6464', '#8a8482', '#a8a29e')
LEG = PA.ramp('#211a0e', '#3a2e18', '#564426', '#725c34', '#8c7444', '#a48c58')
TALON = PA.ramp('#050405', '#0e0b0c', '#1c1618', '#2c2426', '#40363a')
IRIS = PA.ramp('#1a0c00', '#4a2402', '#7e4408', '#b06c12', '#d89a24', '#f2c64a')
LIPS = PA.ramp('#1e0e0e', '#341a1a', '#4a2826', '#5e3632', '#70443e')

def loc(P):  # world -> the head's sculpting frame (face formulas in standard head units)
    return (np.c_[P, np.ones(len(P))] @ np.array(HMi).T)[:, :3]

def paint_harpy(pt):
    P = pt.P; part = pt.part; Q = loc(P); x, y, z = Q[:, 0], Q[:, 1], Q[:, 2]; ax = np.abs(x)
    for s, k in ((1, 'eyeL'), (-1, 'eyeR')): ST.eye(pt, (part == PART['eye']) & (P[:, 0] * s > 0), tuple(LM[k]), (0.1 * s, -1, 0.0), IRIS, iris_r=0.72, pupil_r=0.26, sclera=PA.ramp('#3a3020', '#7a6a4a', '#a89878', '#c4b494'))
    lid = part == PART['lid']; pt.put(lid & pt.inner, PA.ramp('#060404', '#140c0a'), pt.base_L(k_ao=0.3), rough=0.6); ST.human_skin(pt, lid, SKIN, blush=np.ones(pt.n) * 0.6, Rb=BRUISE, k_ao=0.4)
    hd = part == PART['head']
    if hd.any():
        mz = (HMi @ V(0, 0, LM['mouth_z'])).z
        ST.mouth(pt, hd & (y > -0.094) & (np.abs(z - mz) < 0.0045) & (ax < 0.022) & (pt.ao < 0.75))
        pt.put(hd & ((x / 0.02) ** 2 + ((z - (mz - 0.004)) / 0.0045) ** 2 < 1) & (pt.N[:, 1] < -0.2), LIPS, pt.base_L(k_ao=0.7), rough=0.45, dither=0.35)
        pt.put(hd & (np.abs(z - mz) < 0.0012) & (ax < 0.019) & (y < -0.08), PA.ramp('#140606', '#2a0e0c'), 0.5, rough=0.4)  # the lip line
        for s in (1, -1):  # nostrils; thin, high-arched grey-black brows; the lower lids' rims
            pt.put(hd & (np.linalg.norm(Q - np.array([0.0088 * s, -0.098, E0 - 0.0628]), axis=1) < 0.0034) & (pt.N[:, 2] < 0.1), PA.ramp('#140806', '#2a120c', '#3e1c14'), pt.base_L(k_ao=0.5) - 0.1, rough=0.6)
            bx = ax / 0.054; curve = E0 + 0.02 + 0.0105 * np.sin(np.clip(bx, 0, 1) * math.pi * 0.85) - 0.007 * bx ** 3
            thick = 0.0036 * (1.15 - 0.6 * np.clip(bx - 0.3, 0, 1) / 0.7)
            stroke = np.sin(x * s * 1300 - (z - curve) * 2600) > 0.3
            brow = hd & (x * s > 0.009) & (ax < 0.055) & (np.abs(z - curve) < thick * (1 - 0.35 * (np.abs(z - curve) > thick * 0.7) * ~stroke)) & (y < -0.062)
            pt.put(brow, HAIR, pt.base_L(k_ao=0.4) + 0.1 + (z - curve) / thick * 0.08 + stroke * 0.06, rough=0.7, dither=0.2)
            d = Q - np.array(tuple(HMi @ LM['eyeL' if s > 0 else 'eyeR'])); r = np.linalg.norm(d, axis=1)
            pt.put(hd & (r > 0.0131) & (r < 0.0155) & (d[:, 2] < -0.0035) & (d[:, 1] < -0.004), BRUISE, pt.base_L(k_ao=0.75) + 0.05, rough=0.5, dither=0.2)
        sock = sum(np.exp(-((Q - np.array([0.032 * s, -0.082, E0 - 0.004])) ** 2).sum(1) / 0.016 ** 2) for s in (1, -1))  # dark sunken sockets
        hol = sum(np.exp(-((Q - np.array([0.047 * s, -0.064, E0 - 0.052])) ** 2).sum(1) / 0.016 ** 2) for s in (1, -1))
        ST.human_skin(pt, hd, SKIN, blush=sock * 0.9 + hol * 0.45, Rb=BRUISE, k_ao=0.85, pores=0.012, dither=0.28)
    F.paint_strands(pt, part == PART['hair'], HAIR, sheen=0.14, root_dark=0.12, tip=GREY, tip_from=0.62)
    sc = part == PART['scalp']; pt.put(sc & (np.abs(x) < 0.006 + 0.004 * PA.vnoise(P * 80, 2.0)) & (y < 0.04), SKIN, pt.base_L(k_ao=0.9) - 0.1, rough=0.6)
    pt.put(sc, HAIR, pt.base_L(k_ao=0.9) - 0.04 + (np.sin(y * 700 + PA.vnoise(P * 60, 2.0) * 3.0) > 0.5) * 0.08, rough=0.6, dither=0.3)
    fu, fv = pt.ex.get('fu', np.zeros(pt.n)), pt.ex.get('fv', np.zeros(pt.n))
    # the feathers: umber with buff bars across the vanes, pale worn tips, a light rachis
    for sel, R, bar in ((part == PR, UMBER, 7.0), (part == FE, UMBER, 5.0), (part == PART['tail'], UMBER, 6.0), (part == PART['ruff'], UMBER, 4.0)):
        if not sel.any(): continue
        bars = np.sin(fv * bar * math.pi * 2 + np.abs(fu) * 1.2) > 0.55
        pt.put(sel & bars & (np.abs(fu) > 0.08) & (fv > 0.15), BUFF, pt.base_L(k_ao=0.6) - 0.05 + (np.sin((fv * 0.6 + np.abs(fu)) * 40) > 0.4) * 0.07, rough=0.75, dither=0.3)
        ST.feathers(pt, sel, fu, fv, R, tip=BUFF, shaft=SHAFT, barb=38.0)
    ST.ivory(pt, part == PART['talon'], R=TALON)
    b = part == PART['body']
    if b.any():
        Z = P[:, 2]; X = P[:, 0]; Y = P[:, 1]
        hem = 0.6 + (PA.vnoise(P * 26, 3.0) - 0.5) * 0.06  # the feathered haunches end in a ragged hem above the knee
        for s in (1, -1):
            an, to = m(J['an'], s), m(J['to'], s) + V(0, 0.05, 0.02)
            ST.shank(pt, b & (Z < an.z + 0.02) & (X * s > 0), an, to, LEG, rim=PA.ramp('#4a3410', '#946c24', '#d0aa50'), h=0.016, r=0.022)
        ST.skin(pt, b & (Z < hem), LEG, age=0.8)
        hips = b & (Z < 0.99) & (Z >= hem)
        ST.plumage(pt, hips, UMBER, tip=BUFF, size=0.032)
        breast = b & (Z > 1.2) & (Z < 1.33) & (np.abs(X) < 0.11) & (Y < -0.02)
        ST.plumage(pt, breast, UMBER, tip=BUFF, size=0.018)
        ribs = np.clip(np.cos((Z + 0.42 * np.abs(X)) / 0.026 * math.tau), 0, 1) * (Z > 1.05) * (Z < 1.3) * (np.abs(X) > 0.03) * (np.abs(X) < 0.15)
        ST.human_skin(pt, b, SKIN, blush=ribs * 0.7 + np.exp(-((Z - 1.0) / 0.03) ** 2) * 0.4 * (Y < 0), Rb=BRUISE, k_ao=0.9, pores=0.02, dither=0.35)

F.texture_scaled(mesh, NAME, 1024, paint_harpy, {PART['head']: (1.9, HC), PART['eye']: (1.9, HC), PART['lid']: (1.9, HC), PART['scalp']: (0.7, HC), PART['ruff']: (0.7, V(0, 0, 1.3)),
                                             PR: (0.72, V(0, 0.2, 1.2)), FE: (0.72, V(0, 0.2, 1.3)), PART['tail']: (0.72, V(0, 0.2, 0.8))})
pa = np.zeros(len(mesh.data.polygons), np.int64); mesh.data.attributes['part'].data.foreach_get('value', pa); print('  tris by part', {k: int((pa == v).sum()) for k, v in PART.items()})
if not A['nopng']: K.export(arm, mesh, NAME)
if A['preview']: K.preview(mesh, NAME, A['out'] or '/tmp/greek', h=1.75, close=[(tuple(hp(V(0, -0.05, E0 - 0.02))), 0.6, -25), ((0, 0.1, 1.1), 2.6, 35)])
