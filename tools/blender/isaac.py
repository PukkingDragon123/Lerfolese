# SIR ISAAC (the hero): a young Isaac Newton in his twenties, rebuilt in Blender for the Greek act. A lean, well-made
# young man (1.77 m to the crown before the game's scale) in a navy wool frock coat, open over a crimson waistcoat, with
# brass buttons and gilt braid, deep crimson turned-back cuffs over linen lace, a lace jabot at the throat, dark woollen
# breeches and tall brown riding boots with turned-down tops; long, centre-parted, wavy brown hair to the shoulders.
# The face is a signed-distance sculpt (face.py): real planes and a nose, eyes that roll and blink, a mouth that opens.
#
# RIG: the Limbo human names (hips, spine, chest, neck, head, uarm/farm/hand, fing1/fing2/thumb, thigh/shin/foot, lids)
# + the Limbo secondary bones (pack, hair, coat, badge, bust) + face bones (jaw, eyeL/R, browL/R, mouthL/R) + jabot.
# The rest pose is the Limbo I-pose (arms hanging straight down, facing -Y here / +Z in the game), with every joint at
# the Limbo rest position, so the game's professor.js poses, IK and cloth (SkinnedCloth on the 'coat' bone) apply as is.
# The body is modelled and skinned in an A-pose (arms 29 degrees out: a clean armpit for the voxel union and the heat
# weights), painted, then posed down and the pose applied as the rest.
#   blender -b --factory-startup --python tools/blender/isaac.py [-- --preview --shots=<dir>]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix
import kit as K, paint as PA, styles as ST, human as HU, face as F
from kit import V

A = K.args(); K.reset(); NAME = 'isaac'; K.OUT = os.path.join(K.REPO, 'assets', 'models', 'greek'); TAU = math.tau
PART = {'body': 0, 'head': 1, 'eye': 2, 'lid': 3, 'hair': 4, 'skirt': 5, 'cuff': 6, 'lace': 7, 'hand': 8, 'gold': 9, 'collar': 10, 'linen': 11, 'scalp': 12}
ALPHA = 0.5  # the A-pose: arms out this far (radians) while modelled and skinned
E = 1.665  # the eye line

# ---------------------------------------------------------------- joints (Blender: Z up, facing -Y, left = +X): the Limbo rest
J = dict(hips=V(0, 0, 0.94), spine=V(0, 0, 1.01), chest=V(0, 0, 1.21), neck=V(0, 0.008, 1.48), head=V(0, -0.004, 1.558), top=V(0, -0.004, 1.8),
         sh=V(0.172, 0.012, 1.406), el=V(0.172, 0.012, 1.121), wr=V(0.172, 0.012, 0.871), f1=V(0.172, 0.012, 0.783), f2=V(0.172, 0.012, 0.743), th=V(0.168, -0.014, 0.849),
         hip=V(0.08, 0.0, 0.92), kn=V(0.08, -0.004, 0.49), an=V(0.08, 0.004, 0.075), to=V(0.08, -0.15, 0.02))
m = lambda p, s: Vector((p.x * s, p.y, p.z))
def arm_M(s, a=ALPHA):
    """I-pose -> A-pose for the arm on side s: a rotation about the shoulder joint, round Y"""
    sh = m(J['sh'], s); return Matrix.Translation(sh) @ Matrix.Rotation(-a * s, 4, 'Y') @ Matrix.Translation(-sh)
def to_A(ob, s): ob.data.transform(arm_M(s)); ob.data.update(); return ob
def zA(p, s): return arm_M(s) @ Vector(p)

# ---------------------------------------------------------------- a ring loft driven by height
def zloft(name, zs, prof, shape=None, sides=28, part=0, cap0=True, cap1=True):
    """rings at heights zs; prof(z) -> (rx, ry, cx, cy); shape(theta, z) -> radial factor. theta = -pi/2 faces front (-Y)."""
    bm = bmesh.new(); rings = []
    for z in zs:
        rx, ry, cx, cy = prof(z); ring = []
        for k in range(sides):
            th = k / sides * TAU; f = shape(th, z) if shape else 1.0
            ring.append(bm.verts.new((cx + math.cos(th) * rx * f, cy + math.sin(th) * ry * f, z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        for k in range(sides): bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    for cap, ring in ((cap0, rings[0]), (cap1, rings[-1])):
        if cap: bm.faces.new(ring)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return K.from_bm(name, bm, part)

def keyed(keys):
    """piecewise smooth interpolation of (z, (values...)) keys"""
    keys = sorted(keys)
    def f(z):
        if z <= keys[0][0]: return keys[0][1]
        for (z0, a), (z1, b) in zip(keys, keys[1:]):
            if z <= z1: t = (z - z0) / (z1 - z0); t = t * t * (3 - 2 * t); return tuple(a[i] + (b[i] - a[i]) * t for i in range(len(a)))
        return keys[-1][1]
    return f

def front_angle(th): return math.atan2(math.sin(th + math.pi / 2), math.cos(th + math.pi / 2))  # 0 at the front, +-pi at the back

# the waistcoat-level torso: (rx, ry, cx, cy)
TORSO = keyed([(0.84, (0.158, 0.112, 0, 0.012)), (0.92, (0.165, 0.116, 0, 0.01)), (1.0, (0.148, 0.106, 0, 0.004)), (1.06, (0.14, 0.102, 0, 0.002)),
               (1.16, (0.148, 0.109, 0, 0.0)), (1.26, (0.16, 0.117, 0, -0.004)), (1.34, (0.165, 0.113, 0, 0.0)), (1.4, (0.155, 0.1, 0, 0.008)),
               (1.45, (0.115, 0.08, 0, 0.012)), (1.49, (0.066, 0.06, 0, 0.01))])
COAT_T = 0.013  # the coat's wool over the waistcoat
def OPEN(z):  # the coat's front opening: half-angle from the front, wide at the waist, narrow at the chest, out to the collar
    return keyed([(0.98, (0.62,)), (1.1, (0.42,)), (1.22, (0.3,)), (1.34, (0.27,)), (1.43, (0.36,)), (1.5, (0.6,))])(z)[0]
def coat_shape(th, z):
    rx, ry, _, _ = TORSO(z); r = math.hypot(rx * math.cos(th), ry * math.sin(th)); a = abs(front_angle(th)); o = OPEN(z)
    k = min(1.0, max(0.0, (a - o) / 0.035)); return 1.0 + (COAT_T * k - 0.014 * (1 - k)) / r

# ---------------------------------------------------------------- the body (one remeshed skin, arms in the A-pose)
parts = [zloft('torso', np.linspace(0.84, 1.5, 34), TORSO, sides=30),
         zloft('coat', np.linspace(0.985, 1.47, 26), TORSO, coat_shape, sides=72, cap0=False),
         K.loft('neckstub', [V(0, 0.012, 1.42), V(0, 0.008, 1.53)], lambda t: (0.052, 0.054), sides=12, n=4, up=(1, 0, 0))]
def side(s, L):
    o = [K.ellipsoid('delt', m(J['sh'], s) + V(0.004 * s, 0.002, 0.0), (0.056, 0.063, 0.055), seg=14, rings=9),
         K.ellipsoid('trap', V(0.085 * s, 0.022, 1.438), (0.075, 0.06, 0.04), seg=12, rings=8),
         K.ellipsoid('seat', V(0.072 * s, 0.05, 0.875), (0.085, 0.072, 0.09), seg=12, rings=8)]
    arm = [HU.limb('uarm', m(J['sh'], s) + V(0, 0, 0.02), m(J['el'], s), 0.054, 0.047, 0.004, 0.4, sides=12),
           K.ellipsoid('elbow', m(J['el'], s) + V(0, 0.008, 0), (0.048, 0.05, 0.05), seg=10, rings=7),
           HU.limb('farm', m(J['el'], s), m(J['wr'], s) + V(0, 0, 0.03), 0.048, 0.04, 0.005, 0.25, sides=12)]
    for a in arm: to_A(a, s)
    legs = [HU.limb('thigh', m(J['hip'], s) + V(0, 0, 0.03), m(J['kn'], s), 0.09, 0.061, 0.01, 0.3, sides=12),
            K.ellipsoid('knee', m(J['kn'], s) + V(0, -0.012, 0.01), (0.059, 0.06, 0.062), seg=10, rings=7),
            # the boot: a bucket top over the knee, the shaft round the calf, a square toe and a stacked heel
            K.lathe('boottop', [(0.064, 0.5), (0.076, 0.53), (0.081, 0.585), (0.074, 0.59)], sides=14, c=tuple(m(J['kn'], s) + V(0, 0.004, 0) - V(0, 0, J['kn'].z)), sy=1.0),
            HU.limb('shaft', m(J['kn'], s) + V(0, 0.004, 0.02), m(J['an'], s) + V(0, 0, -0.01), 0.064, 0.047, 0.009, 0.35, sides=12, back=-0.8),
            K.loft('foot', [m(J['an'], s) + V(0, 0.07, -0.045), m(J['an'], s) + V(0, 0.0, -0.04), m(J['an'], s) + V(0, -0.11, -0.05), m(J['to'], s) + V(0, -0.045, -0.002)],
                   lambda t: (0.045 - 0.004 * t, 0.042 - 0.02 * t), sides=10, n=10, up=(0, 0, 1), shape=lambda th, t: 1.0 + 0.18 * max(0.0, abs(math.cos(th)) - 0.5) * t),
            K.ellipsoid('heel', m(J['an'], s) + V(0, 0.055, -0.058), (0.036, 0.034, 0.02), seg=8, rings=5)]
    return o + arm + legs
parts += HU.mirror(side)
body = K.flesh(parts, NAME, voxel=0.0062, smooth=3, smooth_k=0.5, tris=8200, part=PART['body'])

# ---------------------------------------------------------------- the head (face.py) and the hair
head, eyes_lids, LM = F.head(E, name='head', part=PART['head'], tris=3600, eye_part=PART['eye'], lid_part=PART['lid'])
HC = Vector((0, 0.008, E + 0.012))  # the head's middle (hair flow, the head bone's pivot region)
# the hair: a snug scalp shell (the head's own SDF pushed out 6 mm, trimmed along a natural hairline) under 21 separate
# locks, each a flattened tapering ribbon combed from the centre parting over the skull (on the SDF surface) and
# falling in loose waves to the shoulders; the locks carry (fu, fv) = (lock id * 10 + across, along) for strand paint
SDF = F.head_sdf(E); HC0 = np.array((0.0, 0.012, E + 0.02))
def surf(d, off=0.0):
    """the point `off` metres outside the head's surface along direction d from HC0 (the outermost crossing)"""
    d = np.array(tuple(d), float); d /= np.linalg.norm(d); ts = np.arange(0.2, 0.0, -0.0008); v = SDF(HC0 + d * ts[:, None]) - off
    k = np.nonzero((v[1:] <= 0) & (v[:-1] > 0))[0]
    if not len(k): return Vector(tuple(HC0 + d * 0.09))
    k = k[0]; t0 = ts[k + 1] + 0.0008 * (-v[k + 1]) / max(v[k] - v[k + 1], 1e-9); return Vector(tuple(HC0 + d * t0))
def hairline(x, y):  # (relative to the eye line) the scalp keeps what is above this
    return np.interp(y, [-0.12, -0.07, -0.045, -0.02, 0.02, 0.06, 0.12], [0.08, 0.072, 0.05, 0.01, -0.02, -0.075, -0.1]) - 0.12 * np.clip(np.abs(x) - 0.035, 0, 0.03) * (y < -0.04)
scalp = F.star_mesh('scalp', lambda Pp: SDF(Pp) - 0.0055, tuple(HC0), nu=64, nv=44, step=0.001, part=PART['scalp'])
bm = bmesh.new(); bm.from_mesh(scalp.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z - E < hairline(v.co.x, v.co.y)], context='VERTS'); bm.to_mesh(scalp.data); bm.free(); scalp.data.update()
F.decimate(scalp, 1300); K.set_part(scalp, PART['scalp'])
def hlock(path, w0, w1, t0, t1, up, lid, n=13, sides=6, tip=0.3):
    pts = K.catmull([Vector(tuple(p)) for p in path], n); Fr = K.rmf(pts, up)
    bm = bmesh.new(); FU = bm.verts.layers.float.new('fu'); FV = bm.verts.layers.float.new('fv'); rings = []
    for i, (p, (t, nn, bb)) in enumerate(zip(pts, Fr)):
        u = i / (n - 1); tp = max(0.06, min(1.0, (1 - u) / tip) ** 0.75) if u > 1 - tip else 1.0
        w = (w0 + (w1 - w0) * min(1.0, u * 1.6)) * tp; th_ = (t0 + (t1 - t0) * u) * tp * (0.45 + 0.55 * min(1.0, u * 6)); ring = []
        for k in range(sides):
            a = k / sides * TAU; v = bm.verts.new(p + nn * (math.cos(a) * th_) + bb * (math.sin(a) * w)); v[FU] = lid * 10 + math.sin(a); v[FV] = u; ring.append(v)
        rings.append(ring)
    for i in range(n - 1):
        for k in range(sides): bm.faces.new((rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]))
    for r in (rings[0], rings[-1]): bm.faces.new(r)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return K.from_bm('lock', bm, PART['hair'])
def comb(d0, d1, fall, off, m=6, wave=(0.008, 1.2, 0.0), wdir=(0, 1, 0), bulge=0.003):
    """the lock's path: an arc over the skull from d0 to d1 (directions from HC0), then the fall (offsets from there)"""
    d0, d1 = Vector(d0).normalized(), Vector(d1).normalized(); pts = [surf(d0.slerp(d1, i / (m - 1)), off + bulge * math.sin(i / (m - 1) * math.pi * 0.8)) for i in range(m)]
    p0 = pts[-1]; amp, fr, ph = wave; wd = Vector(wdir).normalized(); nf = len(fall)
    for j, f in enumerate(fall):
        t = (j + 1) / nf; pts.append(p0 + Vector(f) + wd * amp * math.sin(t * fr * TAU + ph) * min(1.0, t * 2))
    return pts
locks = []; lid = 0
for s in (1, -1):
    for i in range(7):  # from the parting (front to crown) over the side of the head, falling to the shoulders
        g = -0.86 + i * 0.235; lid += 1
        d0 = (0.006 * s, math.sin(g), math.cos(g)); d1 = (s, 0.55 * math.sin(g) + 0.24, -0.2)
        drop = 0.19 + 0.012 * i + 0.01 * ((i * 7) % 3)
        fall = [(-0.003 * s, 0.01, -0.06), (0.0, 0.022, -0.12), (0.016 * s, 0.036, -drop * 0.8), (0.032 * s, 0.046, -drop)]
        path = comb(d0, d1, fall, 0.0045 + 0.0011 * (7 - i), wave=(0.011, 1.1 + 0.15 * (i % 3), i * 1.3), wdir=(0.5 * s, 1, 0), bulge=0.008)
        locks.append(hlock(path, 0.0155, 0.02, 0.0045, 0.0075, tuple(Vector(d0).normalized()), lid))
for j in range(7):  # the back: from the crown down over the occiput to the collar
    xo = (j - 3) / 3 * 0.85; lid += 1
    d0 = (xo * 0.3, 0.72, 0.68); d1 = (xo * 1.3, 1.0, -0.4); drop = 0.2 + 0.015 * ((j * 5) % 3)
    fall = [(xo * 0.02, 0.004, -0.06), (xo * 0.04, 0.008, -0.12), (xo * 0.06, 0.012, -drop)]
    path = comb(d0, d1, fall, 0.0055, wave=(0.008, 1.0 + 0.2 * (j % 2), j * 2.1), wdir=(1, 0.3, 0))
    locks.append(hlock(path, 0.017, 0.021, 0.0045, 0.007, tuple(Vector(d0).normalized()), lid))
hair = K.join([scalp] + locks, 'hair')

# ---------------------------------------------------------------- the coat skirt: an open shell from the waist to the knees (the cloth)
def skirt():
    bm = bmesh.new(); IN = bm.faces.layers.int.new('inner'); NA, NZ = 44, 12; grid = []
    for j in range(NZ):
        v = j / (NZ - 1); row = []
        for i in range(NA):
            u = i / (NA - 1)
            o = 0.6 + 0.36 * v ** 1.2  # the front edges recede to the sides as they fall
            a = o + (TAU - 2 * o) * u; th = a - math.pi / 2  # a: from the front
            zt = 1.012; zh = 0.505 + 0.03 * math.cos(a) - 0.012 * (1 - abs(math.cos(a))); z = zt + (zh - zt) * v
            rx, ry, cx, cy = TORSO(1.0); rx += COAT_T + 0.004 + 0.11 * v ** 1.15; ry += COAT_T + 0.004 + 0.09 * v ** 1.15
            side = math.exp(-((abs(math.cos(a)) - 0.0) / 0.35) ** 2)  # the side pleats at the hips
            fold = 1.0 + (0.045 * math.sin(a * 9 + 0.5) + 0.06 * side * math.sin(a * 16)) * v ** 1.3
            row.append(bm.verts.new((cx + math.cos(th) * rx * fold, cy + math.sin(th) * ry * fold, z)))
        grid.append(row)
    for j in range(NZ - 1):
        for i in range(NA - 1): bm.faces.new((grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        c = f.calc_center_median(); out = Vector((c.x, c.y - 0.004, 0))
        if f.normal.dot(out) < 0: f.normal_flip()
    ob = K.from_bm('skirt', bm, PART['skirt'])
    mo = ob.modifiers.new('so', 'SOLIDIFY'); mo.thickness = 0.007; mo.offset = -1.0; mo.use_rim = True; K.apply_mod(ob, mo)
    return ob
sk = skirt()
# pocket flaps on the skirt, each with three buttons
flaps = []
for s in (1, -1):
    a = 1.32; th = a * s - math.pi / 2; rx, ry, cx, cy = TORSO(1.0); z0 = 0.885; v = (1.012 - z0) / (1.012 - 0.5)
    r = Vector((math.cos(th) * (rx + COAT_T + 0.012 + 0.11 * v), math.sin(th) * (ry + COAT_T + 0.012 + 0.09 * v), z0)); tang = Vector((-math.sin(th), math.cos(th), 0)).normalized()
    flaps.append(K.plate('flap', [(-0.075, 0.0), (0.075, 0.0), (0.07, -0.035), (0.035, -0.05), (0.0, -0.04), (-0.035, -0.05), (-0.07, -0.035)], 0.006, inset=0.2, relief=0.3,
                         part=PART['skirt'], bone='coat', place=K.placer(r, tang, V(0, 0, 1), bend=0.0, bow=0.6)))
    for k in (-1, 0, 1):
        q = r + tang * (k * 0.045) + V(0, 0, -0.03 + abs(k) * 0.008) + Vector((math.cos(th), math.sin(th), 0)) * 0.006
        flaps.append(K.lathe('btn', [(0.0, 0.004), (0.006, 0.0032), (0.0075, 0.0), (0.0, -0.001)], sides=6, c=(0, 0, 0), part=PART['gold']))
        b = flaps[-1]; b.data.transform(Matrix.Translation(q) @ Vector((math.cos(th), math.sin(th), 0)).to_track_quat('Z', 'Y').to_matrix().to_4x4()); K.rigid(b, 'coat')
for o in [sk] + flaps:
    if 'coat' not in o.vertex_groups: K.rigid(o, 'coat')

# ---------------------------------------------------------------- hard parts: cuffs, lace, hands, buttons, collar, stock and jabot
hard = []
def bound(ob, bone): K.rigid(ob, bone); hard.append(ob); return ob
for s, L in ((1, 'L'), (-1, 'R')):
    wr = m(J['wr'], s)
    cuff = K.lathe('cuff', [(0.047, 0.995), (0.062, 0.993), (0.066, 0.986), (0.068, 0.885), (0.064, 0.876), (0.05, 0.876), (0.047, 0.88), (0.047, 0.995)], sides=14,
                   c=(wr.x, wr.y, 0), part=PART['cuff'], cap=False, lobe=lambda th, i: 1.0 + 0.04 * math.cos(th - (0 if s > 0 else math.pi)))
    bound(to_A(cuff, s), 'farm' + L)
    for k in range(3):  # buttons up the cuff's outer face
        b = K.lathe('btn', [(0.0, 0.0035), (0.005, 0.0028), (0.0065, 0.0), (0.0, -0.001)], sides=6, c=(0, 0, 0), part=PART['gold'])
        q = wr + V(0.069 * s, 0, 0.905 - wr.z + k * 0.03); b.data.transform(Matrix.Translation(q) @ Vector((s, 0, 0)).to_track_quat('Z', 'Y').to_matrix().to_4x4())
        bound(to_A(b, s), 'farm' + L)
    lc = K.lathe('lace', [(0.032, 0.9), (0.044, 0.876), (0.056, 0.85), (0.06, 0.838)], sides=20, c=(wr.x, wr.y, 0), part=PART['lace'], cap=False, lobe=lambda th, i: 1.0 + 0.12 * math.cos(th * 9) * (i / 3))
    mo = lc.modifiers.new('so', 'SOLIDIFY'); mo.thickness = 0.003; K.apply_mod(lc, mo); bound(to_A(lc, s), 'farm' + L)
    # the hand: palm, four fingers (proximal on fing1, distal on fing2), the thumb; palm to the thigh (-x on the left), thumb forward
    palm = K.loft('palm', [wr + V(0.0, 0.004, 0.012), wr + V(0.002 * s, 0.004, -0.04), V(wr.x + 0.0, 0.006, J['f1'].z + 0.004)],
                  lambda t: (0.016 - 0.004 * t, 0.028 + 0.013 * t), sides=10, n=6, up=(1, 0, 0), part=PART['hand'])
    bound(to_A(palm, s), 'hand' + L)
    for k, (dy, ln) in enumerate(((-0.028, 0.082), (-0.0095, 0.09), (0.0095, 0.085), (0.026, 0.068))):
        base = V(wr.x - 0.001 * s, wr.y + dy, J['f1'].z + 0.008); cur = lambda t: base + V(-0.024 * s * t ** 1.6, 0.003 * k * t, -ln * t)
        r0 = 0.0092 - 0.0006 * k
        prox = K.loft('finger', [cur(0.0), cur(0.3), cur(0.55)], lambda t: (r0 * 0.82, r0), sides=6, n=4, up=(1, 0, 0), part=PART['hand'])
        dist = K.loft('finger', [cur(0.52), cur(0.78), cur(1.0)], lambda t: (r0 * 0.8 * (1 - 0.2 * t), r0 * (1 - 0.15 * t)), sides=6, n=4, up=(1, 0, 0), part=PART['hand'])
        bound(to_A(prox, s), 'fing1' + L); bound(to_A(dist, s), 'fing2' + L)
    tb = m(J['th'], s)
    thumb = K.loft('thumb', K.catmull([tb + V(0.004 * s, 0.006, 0.01), tb + V(-0.002 * s, -0.012, -0.012), tb + V(-0.01 * s, -0.026, -0.036), tb + V(-0.016 * s, -0.03, -0.058)], 6),
                   lambda t: (0.0105 * (1 - 0.25 * t), 0.012 * (1 - 0.2 * t)), sides=7, up=(1, 0, 0), part=PART['hand'])
    bound(to_A(thumb, s), 'thumb' + L)
# brass buttons down both front edges of the coat, the waistcoat's small buttons down its middle
def coat_point(z, a, out=0.0):
    rx, ry, cx, cy = TORSO(z); th = a - math.pi / 2; f = coat_shape(th, z)
    p = Vector((cx + math.cos(th) * rx * f, cy + math.sin(th) * ry * f, z)); n = Vector((math.cos(th) / rx, math.sin(th) / ry, 0)).normalized(); return p + n * out, n
BTN = []
for s in (1, -1):
    for z in np.linspace(1.02, 1.38, 8):
        p, n = coat_point(z, (OPEN(z) + 0.075) * s, 0.002); BTN.append((p, n, 'chest' if z > 1.2 else 'spine', 0.0085))
for z in np.linspace(0.94, 1.4, 11):
    rx, ry, cx, cy = TORSO(z); BTN.append((Vector((0, cy - ry - 0.001, z)), Vector((0, -1, 0)), 'chest' if z > 1.2 else 'spine' if z > 1.0 else 'hips', 0.0055))
for p, n, bone, r in BTN:
    b = K.lathe('btn', [(0.0, r * 0.55), (r * 0.75, r * 0.45), (r, 0.0), (0.0, -0.001)], sides=7, c=(0, 0, 0), part=PART['gold'])
    b.data.transform(Matrix.Translation(p) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4()); bound(b, bone)
# the coat's stand collar (round the back of the neck, open in front), the linen stock and the lace jabot
col = [Vector((math.sin(a) * 0.07, 0.012 - math.cos(a) * 0.066, 1.488 - 0.01 * math.cos(a))) for a in np.linspace(0.75, TAU - 0.75, 22)]
bound(K.loft('collar', col, lambda t: (0.024, 0.006), sides=4, up=(0, 0, 1), part=PART['collar'], cap0=True, cap1=True, rot=math.pi / 4), 'chest')
bound(HU.ring('stock', V(0, 0.008, 1.5), V(0, 0, 1), 0.0615, 0.04, 0.008, sides=16, part=PART['linen'], sx=1.0, sy=1.04), 'neck')
def ruffle(k):
    """one tier of the jabot: a gathered strip of lace hanging from the stock, rippled, flaring and leaning out over the chest"""
    bm = bmesh.new(); NU, NV = 19, 5; W0 = 0.05 - k * 0.007; Hh = 0.05 - k * 0.008; z0 = 1.49 - k * 0.022; grid = []
    for j in range(NV):
        v = j / (NV - 1); row = []
        for i in range(NU):
            u = i / (NU - 1); x = (u - 0.5) * W0 * (1 + 0.75 * v); fold = math.sin(u * math.pi * 7 + k * 1.3) * 0.0042 * (0.3 + v)
            z = z0 - v * Hh * (1 - 0.12 * math.cos(u * math.pi * 8)) ; y = -0.064 - k * 0.006 - v * (0.016 + 0.007 * k) - fold - 0.004 * math.cos((u - 0.5) * math.pi)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for j in range(NV - 1):
        for i in range(NU - 1): bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    ob = K.from_bm('jabot', bm, PART['lace']); mo = ob.modifiers.new('so', 'SOLIDIFY'); mo.thickness = 0.0014; K.apply_mod(ob, mo); return ob
for k in range(3): bound(ruffle(k), 'jabot')

# ---------------------------------------------------------------- the rig (built in the A-pose)
R = lambda p: tuple(p)
rows = [('hips', None, R(J['hips']), R(J['spine'])), ('spine', 'hips', R(J['spine']), R(J['chest'])), ('chest', 'spine', R(J['chest']), R(J['neck'])),
        ('neck', 'chest', R(J['neck']), R(J['head'])), ('head', 'neck', R(J['head']), R(J['top'])),
        ('jaw', 'head', R(LM['jaw']), R(LM['chin'])), ('lids', 'head', R(V(0, LM['eyeL'].y, LM['eyeL'].z)), R(V(0, LM['eyeL'].y - 0.03, LM['eyeL'].z))),
        ('eyeL', 'head', R(LM['eyeL']), R(LM['eyeL'] + V(0, -0.03, 0))), ('eyeR', 'head', R(LM['eyeR']), R(LM['eyeR'] + V(0, -0.03, 0))),
        ('browL', 'head', R(LM['browL']), R(LM['browL'] + V(0, -0.02, 0))), ('browR', 'head', R(LM['browR']), R(LM['browR'] + V(0, -0.02, 0))),
        ('mouthL', 'head', R(V(0.0205, -0.086, LM['mouth_z'])), R(V(0.0205, -0.106, LM['mouth_z']))), ('mouthR', 'head', R(V(-0.0205, -0.086, LM['mouth_z'])), R(V(-0.0205, -0.106, LM['mouth_z']))),
        ('hair', 'head', R(HC + V(0, 0.025, -0.03)), R(HC + V(0, 0.03, -0.2))), ('jabot', 'neck', R(V(0, -0.064, 1.486)), R(V(0, -0.1, 1.38))),
        ('coat', 'hips', R(V(0, 0, 1.0)), R(V(0, 0, 0.6))), ('pack', 'chest', R(V(0, 0.14, 1.42)), R(V(0, 0.14, 1.3))), ('badge', 'chest', R(V(0, -0.1, 1.46)), R(V(0, -0.12, 1.46))),
        ('bust', 'chest', R(V(0, -0.06, 1.29)), R(V(0, -0.1, 1.29)))]
for s, L in ((1, 'L'), (-1, 'R')):
    A_ = lambda k: R(zA(m(J[k], s), s))
    rows += [('uarm' + L, 'chest', A_('sh'), A_('el')), ('farm' + L, 'uarm' + L, A_('el'), A_('wr')), ('hand' + L, 'farm' + L, A_('wr'), A_('f1')),
             ('fing1' + L, 'hand' + L, A_('f1'), A_('f2')), ('fing2' + L, 'fing1' + L, A_('f2'), R(zA(m(J['f2'], s) + V(0, 0, -0.04), s))), ('thumb' + L, 'hand' + L, A_('th'), R(zA(m(J['th'], s) + V(-0.01 * s, -0.03, -0.04), s))),
             ('thigh' + L, 'hips', R(m(J['hip'], s)), R(m(J['kn'], s))), ('shin' + L, 'thigh' + L, R(m(J['kn'], s)), R(m(J['an'], s))), ('foot' + L, 'shin' + L, R(m(J['an'], s)), R(m(J['to'], s)))]
arm = K.armature(NAME + '_rig', rows)
AUTO = ['hips', 'spine', 'chest', 'neck', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']

# procedural weights for the head and the hair (separate skins): neck -> head along a sloped line under the jaw, the jaw
# below the mouth line, the brows, the mouth corners; the hair rides the head and hands its lower locks to the hair bone
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def set_weights(ob, W):
    """W: {bone: per-vertex weight array}; normalised"""
    tot = sum(W.values()); tot = np.where(tot < 1e-6, 1, tot)
    for bone, w in W.items():
        vg = ob.vertex_groups.get(bone) or ob.vertex_groups.new(name=bone); w = w / tot
        for i in np.nonzero(w > 1e-3)[0]: vg.add([int(i)], float(w[i]), 'REPLACE')
def coords(ob):
    co = np.zeros(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('co', co); return co.reshape(-1, 3)
P_ = coords(head); x, y, z = P_[:, 0], P_[:, 1], P_[:, 2]
wh = smooth(1.5, 1.545, z - 0.28 * (y + 0.04)); wn = 1 - wh; wc = wn * smooth(1.47, 1.43, z)
mz = LM['mouth_z']; plane = mz + 0.42 * (y + 0.09)
wj = smooth(-0.002, 0.004, plane - z) * smooth(-0.005, -0.03, y) * smooth(0.072, 0.05, np.abs(x)) * smooth(1.515, 1.54, z - 0.25 * (y + 0.06)) * wh
def g(c, r): d = P_ - np.array(tuple(c)); return np.exp(-(d * d).sum(1) / (r * r))
wbL = g(LM['browL'] + V(0.0, -0.002, -0.002), 0.017) * smooth(E + 0.002, E + 0.01, z) * (x > 0.004); wbR = g(LM['browR'] + V(0.0, -0.002, -0.002), 0.017) * smooth(E + 0.002, E + 0.01, z) * (x < -0.004)
wmL = g(V(0.0205, -0.086, mz), 0.0085) * 0.9; wmR = g(V(-0.0205, -0.086, mz), 0.0085) * 0.9
wh2 = np.clip(wh - wj - wbL - wbR - wmL - wmR, 0, 1)
set_weights(head, {'head': wh2, 'neck': wn - wc, 'chest': wc, 'jaw': wj, 'browL': wbL, 'browR': wbR, 'mouthL': wmL, 'mouthR': wmR})
P_ = coords(hair); wl = smooth(E - 0.02, E - 0.11, P_[:, 2]); set_weights(hair, {'head': 1 - wl, 'hair': wl})

mesh = K.bind(body, [head, hair, sk] + flaps + eyes_lids + hard, arm, bones_auto=AUTO)
K.limit_weights(mesh)

# ---------------------------------------------------------------- the paint (in the A-pose; the head gets extra texels)
NAVY = PA.ramp('#07080f', '#0c1020', '#121a32', '#192544', '#213258', '#2c426e', '#3c5888', '#5674a2')
CRIMSON = PA.ramp('#1c0508', '#36090e', '#540f16', '#741820', '#94242a', '#b23a36', '#cc5a48', '#e2846a')
BREECH = PA.ramp('#0c0a0c', '#161216', '#211b20', '#2c252a', '#3a3136', '#4a4044', '#5e5356')
BOOT = PA.ramp('#0a0706', '#140d0a', '#1e140e', '#2a1c14', '#38261a', '#4a3222', '#5e402c', '#76543a')
SKIN = PA.ramp('#3a1e18', '#5a3024', '#7a4634', '#985e48', '#b27860', '#c6927a', '#d6ab94', '#e4c3ae', '#efd8c6')
BLUSH = PA.ramp('#3e1a16', '#5e2a22', '#803c32', '#9e5044', '#b6665a', '#c87e70', '#d69686', '#e2ae9e', '#ecc4b6')
LIP = PA.ramp('#3a1010', '#561a1a', '#742a28', '#8e3a36', '#a44c46', '#b8605a', '#c87870')
BROW = PA.ramp('#0c0604', '#180c08', '#26140c', '#341c10', '#442614')
HAIR = PA.ramp('#0c0705', '#170d08', '#23140c', '#311c10', '#412616', '#53311c', '#683f24', '#7e4f2e', '#96633c', '#ae7a4e')
IRIS = PA.ramp('#0a0c10', '#141a22', '#1e2a36', '#2a3c4a', '#3a5060', '#506878', '#6e8696')
SCLERA = PA.ramp('#5a4a42', '#8e7e72', '#b8aa9a', '#d4c8b6', '#e4dac8')

def paint_isaac(pt):
    P = pt.P; x, y, z = P[:, 0], P[:, 1], P[:, 2]; part = pt.part; ax = np.abs(x)
    # eyes and lids
    for s, k in ((1, 'eyeL'), (-1, 'eyeR')):
        ST.eye(pt, (part == PART['eye']) & (x * s > 0), tuple(LM[k]), (0.06 * s, -1, 0.02), IRIS, iris_r=0.5, pupil_r=0.2, sclera=SCLERA)
    lid = part == PART['lid']
    pt.put(lid & pt.inner, PA.ramp('#0a0605', '#1a0e0a', '#2a1810'), pt.base_L(k_ao=0.3), rough=0.6)  # the lash line on the lid's rim
    ST.human_skin(pt, lid, SKIN, k_ao=0.3)
    # the face
    hd = part == PART['head']; mz = LM['mouth_z']
    if hd.any():
        e = E
        inside = hd & (y > -0.092) & (np.abs(z - mz) < 0.004) & (ax < 0.021) & (pt.ao < 0.75)
        ST.mouth(pt, inside)
        upper = hd & ((x / 0.0215) ** 2 + ((z - (mz + 0.0038)) / 0.0044) ** 2 < 1) & (pt.N[:, 1] < -0.25)
        lower = hd & ((x / 0.0195) ** 2 + ((z - (mz - 0.0052)) / 0.0056) ** 2 < 1) & (pt.N[:, 1] < -0.2)
        pt.put(hd & (np.abs(z - mz) < 0.0012) & (ax < 0.02) & (y < -0.08), PA.ramp('#1e0808', '#3a1010'), 0.5, rough=0.4)  # the lip line
        pt.put(upper, LIP, pt.base_L(k_ao=0.7) - 0.08 + pt.wear * 0.1, rough=0.45, dither=0.5)
        pt.put(lower, LIP, pt.base_L(k_ao=0.7) + 0.08 + pt.wear * 0.18, rough=0.4, dither=0.5)
        for s in (1, -1):  # nostrils, brows
            pt.put(hd & (np.linalg.norm(P - np.array([0.0088 * s, -0.096, e - 0.0628]), axis=1) < 0.0034) & (pt.N[:, 2] < 0.1), PA.ramp('#1e0a08', '#3a160e', '#5a2416'), pt.base_L(k_ao=0.5) - 0.1, rough=0.6)
            bx = ax / 0.052; curve = e + 0.0175 + 0.0065 * np.sin(np.clip(bx, 0, 1) * math.pi * 0.95) - 0.004 * bx ** 3
            thick = 0.0042 * (1.15 - 0.55 * np.clip(bx - 0.3, 0, 1) / 0.7)
            stroke = np.sin(x * s * 1300 - (z - curve) * 2600) > 0.3  # hairs slanting up and out
            brow = hd & (x * s > 0.0085) & (ax < 0.054) & (np.abs(z - curve) < thick * (1 - 0.35 * (np.abs(z - curve) > thick * 0.7) * ~stroke)) & (y < -0.062)
            pt.put(brow, BROW, pt.base_L(k_ao=0.4) + 0.04 + (z - curve) / thick * 0.08 + stroke * 0.06, rough=0.7, dither=0.2)
            d = P - np.array(tuple(LM['eyeL' if s > 0 else 'eyeR'])); r = np.linalg.norm(d, axis=1)  # the lower lid's rim, a soft shadow under it
            pt.put(hd & (r > 0.0131) & (r < 0.0152) & (d[:, 2] < -0.0035) & (d[:, 1] < -0.004), BLUSH, pt.base_L(k_ao=0.75) - 0.05, rough=0.5, dither=0.2)
            pt.put(hd & (r > 0.0152) & (r < 0.0185) & (d[:, 2] < -0.006) & (d[:, 1] < -0.002), SKIN, pt.base_L(k_ao=0.75) - 0.04, rough=0.6, dither=0.3)
        blush = np.zeros(pt.n)
        for s in (1, -1):
            blush += 0.75 * np.exp(-((P - np.array([0.044 * s, -0.074, e - 0.035])) ** 2).sum(1) / 0.02 ** 2)
            blush += 0.9 * np.exp(-((P - np.array([0.072 * s, 0.005, e - 0.008])) ** 2).sum(1) / 0.02 ** 2)  # ears
        blush += 0.55 * np.exp(-((P - np.array([0, -0.104, e - 0.05])) ** 2).sum(1) / 0.011 ** 2) + 0.3 * np.exp(-((P - np.array([0, -0.084, e - 0.108])) ** 2).sum(1) / 0.014 ** 2)
        jawshade = hd & (z < mz + 0.014) & (y < -0.02) & (z > 1.52) & (pt.N[:, 2] < 0.6)
        L0 = pt.base_L(k_ao=0.75) + 0.05 + pt.wear * 0.08
        ST.human_skin(pt, hd, SKIN, blush=blush, Rb=BLUSH, k_ao=0.75)
    # the hair: strands along each lock (fu across, fv root -> tip), darker partings between strands, roots in shadow and
    # sun-lightened ends, a soft sheen band where the light rakes over the crown, a few bright glints
    hr = part == PART['hair']
    if hr.any():
        fu, fv = pt.ex['fu'], pt.ex['fv']; lid = np.round(fu / 10.0); ac = fu - lid * 10; hs = (np.sin(lid * 12.9898) * 43758.5453) % 1
        s1 = np.sin(ac * math.pi * 2.6 + hs * 6.28 + fv * 2.2); s2 = np.sin(ac * math.pi * 6.5 + hs * 3.0 + fv * 4.0)
        band = np.exp(-((pt.N[:, 2] - 0.5) / 0.2) ** 2) * (fv < 0.7)
        L = pt.base_L(k_ao=0.9) + (fv - 0.45) * 0.16 - (s1 < -0.55) * 0.15 + (s2 > 0.8) * 0.06 + band * 0.2 * (s1 > -0.3) + (hs - 0.5) * 0.08 - (np.abs(ac) > 0.92) * 0.07
        pt.put(hr & (s2 > 0.9) & (band > 0.45), HAIR, L + 0.16, rough=0.45, dither=0.2)
        pt.put(hr, HAIR, L, rough=0.5, dither=0.3)
    scp = part == PART['scalp']
    if scp.any():
        pt.put(scp & (ax < 0.0018) & (z > E + 0.075) & (y < 0.035), SKIN, pt.base_L(k_ao=0.8) - 0.08, rough=0.6)  # the parting
        st_ = np.sin(y * 760 + PA.vnoise(P * 60, 2.0) * 3.0)  # combed out from the parting
        pt.put(scp, HAIR, pt.base_L(k_ao=0.9) - 0.03 - (st_ < -0.45) * 0.1 + (st_ > 0.8) * 0.05, rough=0.6, dither=0.3)
    # hands
    hand = part == PART['hand']
    kn = np.zeros(pt.n)
    for s in (1, -1): kn += 0.7 * np.exp(-((z - J['f1'].z) / 0.012) ** 2) * (x * s > 0)
    ST.human_skin(pt, hand, SKIN, blush=kn + 0.25, Rb=BLUSH, k_ao=0.8)
    # brass, lace and linen
    ST.brass(pt, part == PART['gold'])
    ST.lace(pt, part == PART['lace'], ST.LINEN)
    ST.linen(pt, part == PART['linen'], ST.LINEN)
    # cuffs: crimson facing, gilt braid round both edges
    cf = part == PART['cuff']
    if cf.any():
        dA = np.zeros(pt.n)  # height along the forearm, measured in the A-pose
        for s in (1, -1):
            Mi = np.array(arm_M(s).inverted()); Q = P @ Mi[:3, :3].T + Mi[:3, 3]; dA = np.where(x * s > 0, Q[:, 2], dA)
        braid = cf & ((np.abs(dA - 0.984) < 0.008) | (np.abs(dA - 0.89) < 0.008))
        pt.put(braid & ((pt.tx + pt.ty) % 3 == 0), ST.BRASS, 0.35, rough=0.35, metal=0.9)
        ST.brass(pt, braid, rough=0.35)
        ST.wool(pt, cf, CRIMSON, nap=0.14)
    # collar: navy with a gilt edge
    cl = part == PART['collar']
    ST.brass(pt, cl & (z > 1.505 - 0.01 * (y > 0)), rough=0.35)
    ST.wool(pt, cl, NAVY)
    # the coat skirt: navy outside, crimson lining, gilt braid down the front edges and round the hem
    sk_ = part == PART['skirt']
    if sk_.any():
        th = np.arctan2(y - 0.004, x); a = np.abs(np.arctan2(np.sin(th + np.pi / 2), np.cos(th + np.pi / 2)))
        v = (1.012 - z) / (1.012 - 0.505); o = 0.6 + 0.36 * np.clip(v, 0, 1) ** 1.2
        lining = sk_ & ((pt.FN[:, 0] * x + pt.FN[:, 1] * (y - 0.004)) < 0)
        zh = 0.505 + 0.03 * np.cos(a) - 0.012 * (1 - np.abs(np.cos(a)))
        edge = sk_ & ~lining & (((a - o) < 0.06) | (z - zh < 0.018)) & ~pt.inner
        pt.put(edge & ((pt.tx + pt.ty) % 4 == 0), ST.BRASS, 0.3, rough=0.35, metal=0.9)
        ST.brass(pt, edge, rough=0.35)
        ST.wool(pt, lining, CRIMSON, nap=0.05, fold=0.24)
        ST.wool(pt, sk_ & pt.inner, NAVY, nap=0.1)  # the pocket flaps' faces
        ST.wool(pt, sk_, NAVY, fold=0.22)
    # the body: boots, breeches, the waistcoat in the coat's opening, the coat
    b = part == PART['body']
    if b.any():
        ST.leather(pt, b & (z < 0.012), PA.ramp('#0a0605', '#160c08', '#22140c'), rough=0.8)  # soles
        top = b & (z > 0.5) & (z < 0.6) & (np.linalg.norm(P[:, :2] - np.array([[0.08, 0.0]]) * np.sign(x)[:, None], axis=1) > 0.062)
        ST.leather(pt, top, PA.ramp('#2a1a10', '#3e2818', '#543822', '#6c4a2e', '#86603c', '#a07a4e', '#b89462'), polish=0.1)
        ST.leather(pt, b & (z < 0.6), BOOT, crease_z=[0.12, 0.17], polish=0.22)
        th = np.arctan2(y, x); a = np.abs(np.arctan2(np.sin(th + np.pi / 2), np.cos(th + np.pi / 2)))
        o = np.array([OPEN(float(q)) for q in np.clip(z, 0.98, 1.5)])
        armm = np.zeros(pt.n, bool)
        for s in (1, -1):
            sh = np.array(tuple(m(J['sh'], s))); w_ = np.array(tuple(zA(m(J['wr'], s), s))); d, t = HU.dist_seg(P, sh, w_); armm |= (d < 0.075) & (t > 0.12) & (x * s > 0.1)
        torso = b & ~armm & (z >= 0.6)
        wc = torso & (((z > 0.97) & (z < 1.47) & (a < o - 0.02)) | ((z <= 0.97) & (z > 0.865) & (a < 0.85 - (0.97 - z) * 3) & (y < 0)))
        btnholes = wc & (np.abs(x) < 0.012) & (np.abs(((z - 0.94) / 0.046 + 0.5) % 1 - 0.5) < 0.09)
        pt.put(btnholes, CRIMSON, pt.base_L() - 0.3, rough=0.8)
        ST.wool(pt, wc, CRIMSON, nap=0.1, twill=0.07, fold=0.12)
        coat = torso & (z > 0.975)
        edge = coat & (a < o + 0.075) & (z < 1.46)
        holes = edge & (np.abs(((z - 1.02) / (0.36 / 7) + 0.5) % 1 - 0.5) < 0.12) & (a > o + 0.02)
        pt.put(holes, ST.BRASS, pt.base_L() + 0.1, rough=0.35, metal=0.9)  # gilt-thread buttonholes
        pt.put(edge & (a < o + 0.022), ST.BRASS, pt.base_L() + 0.05, rough=0.35, metal=0.85)
        ST.wool(pt, coat | armm, NAVY, nap=0.16)
        ST.wool(pt, b & (z >= 0.585), BREECH, nap=0.12, fold=0.14)
        ST.wool(pt, b, NAVY)

def texture(ob, size, paint, scale_parts, ao_dist=0.25):
    """unwrap with some parts scaled up (more texels: the face) or down (the lining), bake AO, paint"""
    me = ob.data; co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co0 = co.copy(); co = co.reshape(-1, 3)
    pa = np.zeros(len(me.polygons), np.int64); me.attributes['part'].data.foreach_get('value', pa)
    vpart = np.full(len(me.vertices), -1)
    for p in me.polygons:
        for vi in p.vertices: vpart[vi] = pa[p.index]
    for part, (f, c) in scale_parts.items():
        sel = vpart == part; co[sel] = np.array(tuple(c)) + (co[sel] - np.array(tuple(c))) * f
    me.vertices.foreach_set('co', co.ravel()); me.update()
    PA.unwrap(ob)
    me.vertices.foreach_set('co', co0); me.update()
    ao = PA.bake_ao(ob, size, dist=ao_dist); S = PA.surface(ob, size, ao); pt = PA.Painter(S); paint(pt)
    left = (~pt.done).sum()
    if left: pt.put(~pt.done, PA.ramp('#3a3030', '#6a5a50'), pt.base_L())
    rgb, orm, em, has_em = pt.finish(size); PA.material(ob, NAME, rgb, orm, em if has_em else None)
    print(f'  painted {pt.n} texels ({100 * pt.n / size / size:.0f}% of the atlas), head texels {(pt.part == PART["head"]).sum()}')

texture(mesh, 1024, paint_isaac, {PART['head']: (1.9, HC), PART['eye']: (1.9, HC), PART['lid']: (1.9, HC), PART['hand']: (1.3, V(0, 0, 0.83)), PART['hair']: (1.15, HC), PART['scalp']: (0.8, HC)})

# ---------------------------------------------------------------- pose the arms down and make that the rest (the Limbo I-pose)
K.activate(arm); bpy.ops.object.mode_set(mode='POSE')
for s, L in ((1, 'L'), (-1, 'R')):
    pb = arm.pose.bones['uarm' + L]; pb.matrix = arm_M(s).inverted() @ pb.matrix
    bpy.context.view_layer.update()
bpy.ops.object.mode_set(mode='OBJECT')
K.activate(mesh); bpy.ops.object.modifier_apply(modifier='arm')
K.activate(arm); bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.armature_apply(selected=False); bpy.ops.object.mode_set(mode='OBJECT')
mo = mesh.modifiers.new('arm', 'ARMATURE'); mo.object = arm
for b in arm.data.bones: print(f'   {b.name:7s} {tuple(round(v, 3) for v in b.head_local)}') if b.name.startswith(('uarm', 'hand', 'fing1')) else None

if not A['nopng']: K.export(arm, mesh, NAME)
if A['preview']: K.preview(mesh, NAME, A['out'] or '/tmp/greek', h=1.85, close=[((0, -0.05, E - 0.02), 0.6, -25), ((0, -0.05, E - 0.02), 0.6, 30), ((0, -0.1, 1.15), 1.6, 35)])
