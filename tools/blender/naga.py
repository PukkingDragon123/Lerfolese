# THE NAGA (Act II, the Himmapan): a river serpent of temple stairs, coiled on the ground, rearing a five-headed fan.
# Jade scales rimmed in gold, gold belly scutes, gilded kranok crests on every head and down the spine, glass-mosaic
# inlays, slit-pupilled garnet eyes. Rig: root, pelvis -> tail1..tail6 (the coil), spine1, spine2, neck1, neck2, head,
# jaw (it bites), hoodL1/L2/R1/R2 (the side heads). Build: blender -b --factory-startup --python tools/blender/naga.py
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU
from kit import V

A = K.args(); K.reset()
PART = {'body': 0, 'gold': 1, 'eye': 2, 'fang': 3, 'mosaic': 4, 'jewel': 5}

# ---------------------------------------------------------------- the body's centre line: coil, rise, neck, head
def sstep(a, b, x): x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x)
# the resting body: an S laid on the ground behind the rearing chest (no donut ring): the tail tip flicks up at the back,
# the body sweeps out to the left, back across to the right and round under the chest, thickening all the way
S_PTS = [V(0.6, 1.62, 0), V(0.82, 1.24, 0), V(0.62, 0.8, 0), V(0.08, 0.6, 0), V(-0.46, 0.36, 0), V(-0.62, -0.02, 0), V(-0.4, -0.32, 0), V(0.0, -0.42, 0)]
rise = [None, V(0.03, -0.52, 0.32), V(0.0, -0.58, 0.72), V(0.0, -0.47, 1.18), V(0.0, -0.33, 1.58), V(0.0, -0.37, 1.92), V(0.0, -0.5, 2.14), V(0.0, -0.62, 2.22)]
# radius along the body (tail tip thin, the ground body thick, the rising chest a little flattened front-to-back)
def body_r(t):
    if t < 0.06: return 0.02 + t / 0.06 * 0.045
    if t < 0.5: return 0.065 + (t - 0.06) / 0.44 * 0.105
    if t < 0.85: return 0.17 + 0.012 * math.sin((t - 0.5) * 9)
    return 0.17 - 0.075 * sstep(0.88, 1.0, t)  # the rising chest narrows into the neck
# the rise is t 0.85..1 (the ground S takes the first 40 control points): the hood spreads only behind the heads
HOOD = lambda t: 1 + 0.75 * sstep(0.915, 0.955, t) * (1 - 0.55 * sstep(0.975, 1.0, t))
coil = K.catmull(S_PTS, 40); NCP = len(coil) + len(rise) - 2  # the loft reads body_r at the spline parameter: control index / (count - 1)
FLAT = lambda t: 0.86 + 0.14 * sstep(0.5, 0.8, t)  # the resting body is a little flattened on its belly
coil = [Vector((p.x, p.y, body_r(i / NCP) * FLAT(i / NCP) + 0.012 + 0.08 * (1 - sstep(0.0, 0.06, i / NCP)))) for i, p in enumerate(coil)]
rise[0] = coil[-1]; spine = K.catmull(coil + rise[1:], 90)
body = K.loft('body', spine, lambda t: (body_r(t) * FLAT(t) * HOOD(t), body_r(t) * (1 - 0.25 * sstep(0.9, 0.95, t))), sides=12, up=(0, 0, 1))

# ---------------------------------------------------------------- heads: the main one and four smaller in the fan
def head(c, fwd, s, side=0.0, name='h'):
    """a naga head at c facing fwd (unit, roughly -Y), scale s: cranium + upper jaw curling into a snout scroll, brows,
    lower jaw (a gap = the mouth); returns flesh parts, hard parts, eye centres and a crest anchor"""
    f = Vector(fwd).normalized(); up = V(0, 0, 1); x = f.cross(up).normalized() * -1; u = x.cross(f).normalized() * -1
    if u.z < 0: u = -u
    P = lambda a, b, cc: c + f * (a * s) + x * (b * s) + u * (cc * s)
    parts = []
    parts.append(K.loft(name + 'skull', [P(-0.08, 0, 0.0), P(0.06, 0, 0.02), P(0.2, 0, 0.01), P(0.34, 0, -0.01), P(0.42, 0, 0.0)],
                        lambda t: ((0.105 - 0.05 * t) * s, (0.09 - 0.045 * t) * s, 0, 0.01 * s * math.sin(t * 3)), sides=10, up=tuple(x), n=9))
    parts.append(K.loft(name + 'snout', [P(0.38, 0, 0.0), P(0.46, 0, 0.04), P(0.47, 0, 0.1), P(0.43, 0, 0.13)], lambda t: ((0.04 - 0.028 * t) * s, (0.035 - 0.024 * t) * s), sides=8, up=tuple(x), n=7))
    for b in (1, -1):
        parts.append(K.ellipsoid(name + 'brow', P(0.1, 0.065 * b, 0.075), (0.07 * s, 0.04 * s, 0.035 * s), rot=(0, 0.25, math.atan2(f.y, f.x)), seg=8, rings=6))
        parts.append(K.ellipsoid(name + 'cheek', P(0.04, 0.085 * b, -0.03), (0.07 * s, 0.045 * s, 0.05 * s), rot=(0, 0, math.atan2(f.y, f.x)), seg=8, rings=6))
    jaw = K.loft(name + 'jaw', [P(-0.02, 0, -0.07), P(0.12, 0, -0.085), P(0.26, 0, -0.08), P(0.36, 0, -0.066)], lambda t: ((0.085 - 0.04 * t) * s, (0.035 - 0.012 * t) * s), sides=8, up=tuple(x), n=7)
    eyes = [P(0.15, 0.07 * b, 0.05) for b in (1, -1)]
    return parts, jaw, eyes, (P, f, x, u)

MS = 1.3; main_parts, main_jaw, main_eyes, mainF = head(V(0, -0.56, 2.24), (0, -1, -0.16), MS, name='m')
side = []  # (branch, neck path, head centre, forward, scale, bone)
for b in (1, -1):
    L = 'L' if b > 0 else 'R'
    # the hood: four heads fanned round the crowned one, their short necks rising out of a broadened hood
    side.append((V(0.1 * b, -0.4, 1.96), [V(0.1 * b, -0.4, 1.96), V(0.22 * b, -0.45, 2.1)], V(0.32 * b, -0.55, 2.18), (0.22 * b, -1, -0.12), 0.84, 'hood' + L + '1'))
    side.append((V(0.14 * b, -0.38, 1.84), [V(0.14 * b, -0.38, 1.84), V(0.38 * b, -0.42, 1.92)], V(0.54 * b, -0.47, 1.98), (0.42 * b, -1, -0.1), 0.72, 'hood' + L + '2'))
flesh_parts = [body] + main_parts + [main_jaw]; side_heads = []
for br, path, hc, fw, s, bone in side:
    flesh_parts.append(K.loft('neck' + bone, path + [hc], lambda t, s=s: ((0.105 - 0.03 * t) * s, (0.085 - 0.02 * t) * s), sides=9, n=8))
    ps, jw, ey, F = head(hc, fw, s, name=bone)
    flesh_parts += ps + [jw]; side_heads.append((bone, ey, F, s))
body = K.flesh(flesh_parts, 'naga', voxel=0.0092, smooth=3, smooth_k=0.5, tris=12500)

# ---------------------------------------------------------------- hard parts: crests, beards, fangs, eyes, mosaic plates
hard = []
def crest(F, s, bone, tall=1.0):
    P, f, x, u = F; out = []
    # the crown flame: a tall gilded kranok standing on the brow, curling back
    out.append(K.plate('crown', K.kranok_outline(0.34 * s * tall, 0.15 * s, 0.12 * s, 2, 10), 0.016 * s, part=PART['gold'], bone=bone,
                       place=K.placer(P(0.08, 0, 0.09), -f, u + (-f) * 0.35, bend=0.0)))
    for k, a in enumerate((-0.05, 0.02)):
        out.append(K.plate('crest', K.kranok_outline(0.2 * s, 0.11 * s, 0.07 * s, 1, 8), 0.012 * s, part=PART['gold'], bone=bone,
                           place=K.placer(P(a - 0.02, 0, 0.08), -f, u * 0.5 + (-f), bend=0.0)))
    for b in (1, -1):  # swept ear-flames, the beard on the lower jaw
        out.append(K.plate('ear', K.kranok_outline(0.22 * s, 0.1 * s, -0.08 * s * b, 2, 8), 0.012 * s, part=PART['gold'], bone=bone,
                           place=K.placer(P(0.0, 0.09 * b, 0.02), u * 0.9 + x * b * 0.3, (-f) + x * b * 0.5, bend=0.8 / s)))
    return out

def beard(F, s, bone):
    P, f, x, u = F
    return [K.plate('beard', K.kranok_outline(0.17 * s, 0.09 * s, 0.06 * s, 1, 7), 0.01 * s, part=PART['gold'], bone=bone,
                    place=K.placer(P(0.22, 0.02 * b, -0.1), -f, -u + (-f) * 0.5, bend=0.0)) for b in (1, -1)]

def fangs(F, s, bone_up, bone_lo):
    P, f, x, u = F; out = []
    for b in (1, -1):  # a row of small hooked teeth along each jaw, the gilded rim of the eye, a whisker tendril
        for k in range(4):
            a = 0.12 + 0.045 * k
            out.append(K.loft('tooth', [P(a, 0.058 * b, -0.05), P(a + 0.006, 0.056 * b, -0.072)], lambda t: (0.006 * s * (1 - t) + 0.001, 0.006 * s * (1 - t) + 0.001), sides=4, part=PART['fang'], bone=bone_up))
        out.append(HU.ring('lid', P(0.155, 0.075 * b, 0.052), x * b * 0.9 + f * 0.5 + u * 0.2, 0.034 * s, 0.012 * s, 0.009 * s, sides=10, part=PART['gold'], bone=bone_up))
        out.append(K.plate('tendril', K.kranok_outline(0.16 * s, 0.05 * s, -0.07 * s * b, 1, 8), 0.007 * s, part=PART['gold'], bone=bone_up,
                           place=K.placer(P(0.4, 0.035 * b, 0.0), x * b, f * 0.2 + x * b * 0.7 - u * 0.5, bend=0.0, bow=0.6)))
    for b in (1, -1):
        out.append(K.loft('fang', [P(0.3, 0.05 * b, -0.04), P(0.31, 0.05 * b, -0.08), P(0.33, 0.045 * b, -0.11)], lambda t: (0.013 * s * (1 - t) + 0.001, 0.013 * s * (1 - t) + 0.001), sides=5, part=PART['fang'], bone=bone_up))
        out.append(K.loft('fang', [P(0.28, 0.052 * b, -0.075), P(0.29, 0.05 * b, -0.05)], lambda t: (0.008 * s * (1 - t) + 0.001, 0.008 * s * (1 - t) + 0.001), sides=4, part=PART['fang'], bone=bone_lo))
    return out

hard += crest(mainF, MS, 'head', 1.2) + beard(mainF, MS, 'jaw') + fangs(mainF, MS, 'head', 'jaw')
EYES = []
for e in main_eyes: hard.append(K.ellipsoid('eye', e, (0.034 * MS, 0.034 * MS, 0.03 * MS), seg=10, rings=7, part=PART['eye'], bone='head')); EYES.append((tuple(e), (e - V(0, -0.56, 2.24)).normalized() + V(0, -0.8, 0)))
for bone, ey, F, s in side_heads:
    hard += crest(F, s, bone) + fangs(F, s, bone, bone) + beard(F, s, bone)
    P = F[0]
    for e in ey: hard.append(K.ellipsoid('eye', e, (0.034 * s, 0.034 * s, 0.03 * s), seg=8, rings=6, part=PART['eye'], bone=bone)); EYES.append((tuple(e), tuple(F[1] + (e - F[0](0.15, 0, 0.05)).normalized() * 0.8)))

# the dorsal crest: a row of gilded kranok fins down the back of the rising body, curling toward the tail
Fr = K.rmf(spine); NS = len(spine)
NF = 13
for k in range(NF):
    i = int(NS * (0.6 + 0.33 * k / (NF - 1))); p = spine[i]; t, n, bb = Fr[i]; back = V(0, 1, 0.15).normalized(); back = (back - t * t.dot(back)).normalized()
    r = body_r(i / (NS - 1)) * 0.92; sz = 0.11 + 0.09 * math.sin(k / (NF - 1) * math.pi)
    bone = ['spine1', 'spine1', 'spine2', 'spine2', 'spine2', 'neck1', 'neck1', 'neck2', 'neck2'][int(k / (NF - 1) * 8 + 0.5)]
    hard.append(K.plate('fin', K.kranok_outline(sz, sz * 0.55, sz * 0.3, 1, 9), 0.014, part=PART['gold'], bone=bone, place=K.placer(p + back * r * 0.8 + V(0.007, 0, 0), -t, back, bend=0.0)))
    if k < NF - 1:  # a gilt-set cabochon on the spine between two fins
        i2 = int(NS * (0.6 + 0.33 * (k + 0.5) / (NF - 1))); q = spine[i2]; r2 = body_r(i2 / (NS - 1)) * 0.9
        hard.append(K.ellipsoid('bead', q + back * r2 * 0.98, (0.022, 0.022, 0.014), rot=(0, 0, 0), seg=8, rings=4, part=PART['jewel'], bone=bone))
# fins along the top of the coil (smaller), toward the tail
for k in range(11):
    i = int(NS * (0.12 + 0.44 * k / 10)); p = spine[i]; t, n, bb = Fr[i]; r = body_r(i / (NS - 1)); sz = 0.055 + 0.05 * k / 10
    tb = 'tail' + str(6 - min(5, int(k / 11 * 6)))
    hard.append(K.plate('cfin', K.kranok_outline(sz, sz * 0.55, sz * 0.3, 1, 7), 0.01, part=PART['gold'], bone=tb, place=K.placer(p + V(0, 0, r * 0.85), -t, V(0, 0, 1), bend=0.0)))
# a gilded collar where the five necks meet: a raised band with a fringe of flame pendants set with glass
ic = int(NS * 0.86); pc = spine[ic]; tc, nc, bc = Fr[ic]; rc = body_r(ic / (NS - 1)) * 1.04
ring = [pc + (nc * math.cos(a) + bc * math.sin(a)) * rc * (1.0 if math.cos(a) > -2 else 1) for a in np.linspace(0, math.tau, 25)]
hard.append(K.loft('collar', ring, lambda t: (0.03, 0.016), sides=6, part=PART['gold'], bone='spine2', up=tuple(tc), cap0=False, cap1=False))
ring2 = [p_ - tc * 0.07 + (p_ - pc).normalized() * -0.004 for p_ in ring]
hard.append(K.loft('collar2', ring2, lambda t: (0.016, 0.01), sides=5, part=PART['gold'], bone='spine2', up=tuple(tc), cap0=False, cap1=False))
for a in np.linspace(0, math.tau, 14)[:-1]:  # cabochons round the collar
    q = pc + (nc * math.cos(a) + bc * math.sin(a)) * (rc + 0.022)
    hard.append(K.ellipsoid('cab', q, (0.02, 0.02, 0.02), seg=8, rings=4, part=PART['jewel'], bone='spine2'))
for k in range(-3, 4):
    a = k * 0.36; dirv = (V(0, -1, 0) * math.cos(a) + V(1, 0, 0) * math.sin(a)); dirv = (dirv - tc * tc.dot(dirv)).normalized()
    sz = 0.15 - 0.02 * abs(k)
    hard.append(K.plate('pend', K.leaf_outline(sz, sz * 0.36, 7), 0.012, inset=0.3, relief=0.5, part=PART['gold'], bone='spine2',
                        place=K.placer(pc + dirv * rc * 1.02 - tc * 0.0, dirv.cross(tc).normalized(), -tc, bend=0.0, bow=-1.0)))
# the tail tip ends in a flame
tt0, tn0, tb0 = Fr[1]
hard.append(K.plate('tipfin', K.kranok_outline(0.16, 0.07, 0.07, 1, 8), 0.01, part=PART['gold'], bone='tail6', place=K.placer(spine[1] + V(0, 0, 0.01), -tt0, V(0, 0, 1), bend=0.0)))

# ---------------------------------------------------------------- the rig
coil_pts = K.catmull(coil, 7)[::-1]  # front of the coil first: tail1 next to the rise
rows = [('root', None, (0, 0, 0), (0, 0, 0.12)), ('pelvis', 'root', tuple(rise[0]), tuple(rise[1])),
        ('spine1', 'pelvis', tuple(rise[1]), tuple(rise[2] * 0.5 + rise[3] * 0.5)), ('spine2', 'spine1', tuple(rise[2] * 0.5 + rise[3] * 0.5), tuple(rise[4])),
        ('neck1', 'spine2', tuple(rise[4]), tuple(rise[5])), ('neck2', 'neck1', tuple(rise[5]), tuple(V(0, -0.5, 2.16))),
        ('head', 'neck2', (0, -0.5, 2.22), (0, -1.05, 2.16)), ('jaw', 'head', (0, -0.55, 2.13), (0, -1.0, 2.07))]
prev = 'pelvis'
for i in range(6): rows.append((f'tail{i + 1}', prev, tuple(coil_pts[i]), tuple(coil_pts[i + 1]))); prev = f'tail{i + 1}'
for br, path, hc, fw, s, bone in side: rows.append((bone, 'neck2', tuple(br), tuple(hc)))
arm = K.armature('naga_rig', rows)
mesh = K.bind(body, hard, arm)

# ---------------------------------------------------------------- body coordinates for the scales: s along, arc around
lines = [(np.array([tuple(p) for p in spine]), 0.0)]
for br, path, hc, fw, s, bone in side: lines.append((np.array([tuple(p) for p in K.catmull(path + [hc, hc + Vector(fw).normalized() * 0.3 * s], 20)]), 1.0))
lines.append((np.array([tuple(p) for p in K.catmull([V(0, -0.5, 2.2), V(0, -0.8, 2.16), V(0, -1.15, 2.16)], 12)]), 0.0))

def body_coords(Pts):
    best = np.full(len(Pts), 1e9); S = np.zeros(len(Pts)); ARC = np.zeros(len(Pts)); BEL = np.zeros(len(Pts), bool); off = 0.0
    for L, _ in lines:
        seg = np.diff(L, axis=0); sl = np.linalg.norm(seg, axis=1); cum = np.concatenate([[0], np.cumsum(sl)])
        for j in range(len(seg)):
            a = L[j]; ab = seg[j]; tt = np.clip(((Pts - a) @ ab) / max(1e-9, ab @ ab), 0, 1); q = a + tt[:, None] * ab; d = np.linalg.norm(Pts - q, axis=1); nb = d < best
            if not nb.any(): continue
            best[nb] = d[nb]; S[nb] = off + cum[j] + tt[nb] * sl[j]
            tdir = ab / sl[j]; rel = Pts[nb] - q[nb]; bel = np.array([0, 0, -1.0]) if q[nb][:, 2].mean() < 0.3 else np.array([0, -1.0, -0.2])
            bel = bel - tdir * (bel @ tdir); bel /= np.linalg.norm(bel) + 1e-9; side_ = np.cross(tdir, bel)
            ang = np.arctan2(rel @ side_, rel @ bel); ARC[nb] = ang * np.maximum(0.05, d[nb]); BEL[nb] = np.abs(ang) < 0.62
        off += cum[-1] + 3.0
    return S, ARC, BEL

GREEN = PA.ramp('#04140e', '#0a2a1c', '#124230', '#1c5e40', '#2a7c4e', '#46a060', '#7cc47a', '#c4ecaa')
BELLY = PA.ramp('#22240e', '#40481e', '#646e34', '#8e9852', '#b8bc78', '#dcdca0', '#f6f2cc')
IRIS = PA.ramp('#2a0404', '#5a0a08', '#8e1a0c', '#c43a14', '#ec7a24', '#ffc060')

def paint_naga(pt):
    s, arc, bel = body_coords(pt.P)
    eye = pt.part == PART['eye']
    for c, fw in EYES:
        near = eye
        ST.eye(pt, near & (np.linalg.norm(pt.P - np.array(c), axis=1) < 0.06), c, fw, IRIS, iris_r=0.85, slit=True, glow=0.35, sclera=PA.ramp('#3a2404', '#8a5a10', '#d49a2a', '#f4d060'))
    ST.ivory(pt, pt.part == PART['fang'])
    jw = pt.part == PART['jewel']; pick = PA.vnoise(pt.P * 7.0, 8.0)
    for c, lo, hi in (('red', 0, 0.45), ('green', 0.45, 0.75), ('blue', 0.75, 2)):
        pt.put(jw & (pick >= lo) & (pick < hi), ST.GLASS[c], 0.35 + pt.wear * 0.5 + (pt.N[:, 2] > 0.6) * 0.3, rough=0.08, metal=0.1)
    ST.glass_mosaic(pt, pt.part == PART['mosaic'], colors=('green', 'blue', 'red', 'mirror', 'green'))
    g = pt.part == PART['gold']
    # the crests: gold leaf, with a mosaic of glass set into the face of the bigger flames
    pick = PA.vnoise(pt.P * 3.0, 2.0)
    ST.glass_mosaic(pt, g & pt.inner & (pick > 0.5), colors=('green', 'green', 'mirror'), w=0.011, h=0.008)
    ST.glass_mosaic(pt, g & pt.inner & (pick <= 0.5), colors=('red', 'red', 'amber'), w=0.011, h=0.008)
    ST.gold_leaf(pt, g)
    flesh = pt.part == PART['body']
    # mouth: inside the gap between the jaws
    nh = np.zeros(pt.n, bool)
    for hc, r in [((0, -0.8, 2.18), 0.34)] + [(tuple(hc + Vector(fw).normalized() * 0.18 * s), 0.2 * s) for br, path, hc, fw, s, bone in side]: nh |= np.linalg.norm(pt.P - np.array(hc), axis=1) < r
    mo = flesh & nh & (pt.ao < 0.5) & (np.abs(pt.N[:, 2]) > 0.4)
    ST.mouth(pt, mo)
    lips = flesh & nh & (pt.ao < 0.7)
    ST.gold_leaf(pt, lips, sheet=0.02)
    ST.scales(pt, flesh, s, arc, GREEN, rim=ST.GOLD, h=0.042, w=0.05, belly=bel & flesh, belly_R=BELLY)

PA.texture(mesh, 'naga', 1024, paint_naga, ao_dist=0.25)
K.limit_weights(mesh)
if not A['nopng']: K.export(arm, mesh, 'naga')
if A['preview']: K.preview(mesh, 'naga', A['out'] or '/tmp/thai', h=2.3, close=[((0, -0.6, 2.1), 1.1, -30), ((0.2, -0.3, 1.3), 1.6, 40)])
