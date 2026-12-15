# THE HOUND OF ARTEMIS (Act I regular): a dire wolf of the moon-goddess's pack, about 0.85 m at the withers. Lean and
# rangy (deep keeled chest, the waist tucked up under the loin, long legs), a heavy shaggy ruff over the neck and
# shoulders that makes the forequarters massive, a long narrow muzzle with black lips drawn back off long fangs, tall
# cupped ears, pale moon-lit eyes and a silver crescent glowing on the brow. Silver-grey coat with a charcoal saddle,
# cream throat, belly and legs, a bushy tail. Rig: the beasts kit's quadruped names (pelvis, spine1-3, neck1-2, head,
# jaw, ear_L/R, tail1-4, farm/fore/fpaw, thigh/shin/hock) so the acting layer stalks, pounces and bites with it.
#   blender -b --factory-startup --python tools/blender/wolf.py [-- --preview --shots=<dir>]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU, face as F
from kit import V

A = K.args(); K.reset(); NAME = 'wolf'; K.OUT = os.path.join(K.REPO, 'assets', 'models', 'greek')
PART = {'body': 0, 'eye': 1, 'fang': 2, 'ear': 3, 'moon': 4, 'tuft': 5, 'claw': 6, 'ruff': 7, 'tailf': 8}
J = dict(pelvis=V(0, 0.42, 0.79), spine1=V(0, 0.18, 0.8), spine2=V(0, -0.08, 0.83), spine3=V(0, -0.3, 0.87), neck1=V(0, -0.42, 0.93), neck2=V(0, -0.52, 1.03),
         head=V(0, -0.6, 1.1), farm=V(0.11, -0.34, 0.72), fore=V(0.115, -0.31, 0.43), fpaw=V(0.11, -0.35, 0.1), ftoe=V(0.11, -0.43, 0.025),
         thigh=V(0.11, 0.42, 0.72), shin=V(0.125, 0.28, 0.45), hock=V(0.125, 0.48, 0.2), htoe=V(0.12, 0.4, 0.025))
m = lambda p, s: Vector((p.x * s, p.y, p.z))
H = J['head']
TAIL = K.catmull([V(0, 0.5, 0.79), V(0, 0.6, 0.73), V(0, 0.67, 0.6), V(0, 0.71, 0.45), V(0, 0.73, 0.3)], 5)

# ---------------------------------------------------------------- the body
BK = [(0.0, 0.14, 0.15), (0.3, 0.105, 0.1), (0.68, 0.16, 0.22), (1.0, 0.18, 0.25)]  # (t, half-width, half-depth): croup, tuck, ribs, chest
def barrel(t):
    for (t0, w0, h0), (t1, w1, h1) in zip(BK, BK[1:]):
        if t <= t1: k = (t - t0) / (t1 - t0); k = k * k * (3 - 2 * k); w, h = w0 + (w1 - w0) * k, h0 + (h1 - h0) * k; break
    return (w, h, 0, -0.07 * t ** 2 + 0.02 * math.sin(t * math.pi))
parts = [K.loft('barrel', [J['pelvis'] + V(0, 0.08, 0), J['spine1'], J['spine2'], J['spine3'], J['spine3'] + V(0, -0.1, 0.0)], barrel, sides=12, n=14, up=(1, 0, 0)),
         K.ellipsoid('ribs', (0, -0.22, 0.68), (0.15, 0.22, 0.21)), K.ellipsoid('brisket', (0, -0.4, 0.66), (0.11, 0.1, 0.15)),
         K.ellipsoid('loin', (0, 0.17, 0.82), (0.1, 0.15, 0.075)), K.ellipsoid('croup', (0, 0.4, 0.77), (0.13, 0.12, 0.11)),
         K.ellipsoid('ruffvol', (0, -0.42, 0.94), (0.17, 0.16, 0.19)), K.ellipsoid('withers', (0, -0.3, 0.9), (0.12, 0.14, 0.09)),
         K.loft('neck', [J['spine3'], J['neck1'], J['neck2'], H + V(0, 0.04, -0.02)], lambda t: (0.13 - 0.04 * t, 0.15 - 0.05 * t), sides=10, n=8, up=(1, 0, 0))]
def leg(s, L):
    return [K.ellipsoid('shoulder', m(J['farm'], s) + V(0.01 * s, 0.02, 0.04), (0.075, 0.13, 0.15)), K.ellipsoid('scapula', (0.08 * s, -0.27, 0.86), (0.05, 0.12, 0.07)),
            HU.limb('farm', m(J['farm'], s), m(J['fore'], s), 0.085, 0.055, 0.02, 0.3, back=0.5, sides=9),
            HU.limb('fore', m(J['fore'], s), m(J['fpaw'], s), 0.054, 0.032, 0.012, 0.15, sides=8), K.ellipsoid('wrist', m(J['fpaw'], s) + V(0, 0.008, 0.025), (0.034, 0.036, 0.034)),
            K.loft('fpaw', [m(J['fpaw'], s) + V(0, 0.01, 0.0), m(J['ftoe'], s) + V(0, -0.01, 0.0)], lambda t: (0.04 - 0.008 * t, 0.05 - 0.006 * t), sides=8, n=5, up=(0, 0, 1)),
            K.ellipsoid('haunch', m(J['thigh'], s) + V(0.0, -0.01, -0.06), (0.1, 0.16, 0.18)), HU.limb('thigh', m(J['thigh'], s), m(J['shin'], s), 0.1, 0.065, 0.02, 0.3, sides=9),
            HU.limb('shin', m(J['shin'], s), m(J['hock'], s), 0.06, 0.036, 0.015, 0.25, back=0.7, sides=8),
            HU.limb('hock', m(J['hock'], s), m(J['htoe'], s) + V(0, 0.04, 0.02), 0.032, 0.03, 0.0, 0.3, sides=8),
            K.loft('hpaw', [m(J['htoe'], s) + V(0, 0.04, 0.0), m(J['htoe'], s) + V(0, -0.06, 0.0)], lambda t: (0.038 - 0.007 * t, 0.048 - 0.006 * t), sides=8, n=5, up=(0, 0, 1))]
parts += HU.mirror(leg)
# the head: a long wedge, the skull broad behind the eyes, a pronounced stop, the muzzle narrowing to the nose leather
parts += [K.ellipsoid('skull', H + V(0, 0.0, 0.015), (0.075, 0.095, 0.068)), K.ellipsoid('forehead', H + V(0, -0.07, 0.03), (0.055, 0.05, 0.04)),
          K.loft('muzzle', [H + V(0, -0.08, -0.004), H + V(0, -0.17, -0.02), H + V(0, -0.255, -0.035)], lambda t: (0.042 - 0.014 * t, 0.046 - 0.02 * t, 0.0, -0.006 * t), sides=10, n=6, up=(0, 0, 1)),
          K.ellipsoid('nose', H + V(0, -0.262, -0.03), (0.02, 0.016, 0.017)),
          K.loft('jaw', [H + V(0, -0.02, -0.055), H + V(0, -0.13, -0.07), H + V(0, -0.235, -0.074)], lambda t: (0.02 - 0.008 * t, 0.042 - 0.02 * t), sides=8, n=6, up=(0, 0, 1))]
parts += HU.mirror(lambda s, L: [K.ellipsoid('brow', H + V(0.032 * s, -0.08, 0.04), (0.026, 0.024, 0.017)), K.ellipsoid('cheek', H + V(0.058 * s, -0.045, -0.02), (0.035, 0.05, 0.035)),
                                 K.ellipsoid('jowl', H + V(0.05 * s, -0.0, -0.05), (0.03, 0.045, 0.035))])
parts.append(K.loft('tail', TAIL, lambda t: (0.045 + 0.03 * math.sin(min(1.0, t * 1.3) * math.pi * 0.8), 0.045 + 0.03 * math.sin(min(1.0, t * 1.3) * math.pi * 0.8)), sides=9, n=12, up=(1, 0, 0)))
body = K.flesh(parts, NAME, voxel=0.0065, smooth=3, smooth_k=0.5, tris=8500)
def furrow(Pp, N):  # the mouth's line: a groove along each side of the muzzle where the black lips meet
    x, y, z = Pp[:, 0], Pp[:, 1], Pp[:, 2]; r = H.y - y
    zm = H.z - 0.058 - 0.02 * np.clip((r - 0.05) / 0.2, 0, 1)
    return -0.004 * np.exp(-((z - zm) / 0.005) ** 2) * (r > 0.02) * (r < 0.26) * (np.abs(x) > 0.012)
F.displace(body, furrow)

# ---------------------------------------------------------------- hard parts: eyes, fangs, ears, the moon, claws, fur tufts
hard = []
def bound(ob, bone): K.rigid(ob, bone); hard.append(ob); return ob
for s, L in ((1, '_L'), (-1, '_R')):
    bound(K.ellipsoid('eye', H + V(0.041 * s, -0.098, 0.022), (0.0135, 0.011, 0.01), rot=(0, 0, -0.5 * s), seg=10, rings=7, part=PART['eye']), 'head')
    for k, (dx, dy, dl) in enumerate(((0.024, -0.228, 0.032), (0.02, -0.215, 0.026))):  # the canines, upper and lower
        a = H + V(dx * s, dy, -0.05 if k == 0 else -0.074); d = V(0, -0.003, -1 if k == 0 else 1)
        bound(K.loft('fang', K.catmull([a, a + d * dl * 0.6 + V(0, -0.002, 0), a + d * dl + V(0, 0.003, 0)], 4), lambda t: (0.0055 * (1 - t) + 0.0008, 0.0045 * (1 - t) + 0.0008), sides=5, part=PART['fang']), 'head' if k == 0 else 'jaw')
    for k in range(3):  # carnassials and premolars, a jagged row along the lip
        a = H + V(0.028 * s, -0.19 + 0.04 * k, -0.056)
        bound(K.loft('tooth', [a, a + V(0, 0.0, -0.01)], lambda t: (0.004 * (1 - t) + 0.0008, 0.0035), sides=4, n=2, part=PART['fang']), 'head')
    # tall cupped ears, set high and a little out, the opening forward
    bound(K.plate('ear', [(0.0, 0.0), (0.03, 0.004), (0.036, 0.03), (0.024, 0.07), (0.004, 0.105), (-0.012, 0.07), (-0.026, 0.03), (-0.03, 0.004)], 0.006, inset=0.3, relief=0.8, part=PART['ear'],
                  place=K.placer(H + V(0.047 * s, 0.005, 0.052), V(1, 0.25 * s, 0.1 * s).normalized() if s > 0 else V(1, -0.25, -0.1).normalized(), V(0.25 * s, 0.12, 1), bend=0.0, bow=-3.0)), 'ear' + L)
    # claws: four on each paw
    for paw, bone in ((m(J['ftoe'], s), 'fpaw' + L), (m(J['htoe'], s) + V(0, -0.05, 0.0), 'hock' + L)):
        for k in range(4):
            c = paw + V((k - 1.5) * 0.016, -0.012 - 0.008 * (1.5 - abs(k - 1.5)), -0.002)
            bound(K.loft('claw', K.catmull([c, c + V(0, -0.014, -0.004), c + V(0, -0.02, -0.018)], 4), lambda t: (0.0045 * (1 - t) + 0.0008, 0.0042 * (1 - t) + 0.0008), sides=4, part=PART['claw']), bone)
# the crescent moon on the brow: Artemis' mark, inlaid in the fur and glowing
moon = [(math.cos(a) * 0.024, math.sin(a) * 0.024) for a in np.linspace(-2.2, 2.2, 12)]
moon += [(math.cos(a) * 0.019 + 0.009, math.sin(a) * 0.017) for a in np.linspace(1.9, -1.9, 10)]
bound(K.plate('moon', [(a * 0.8, b * 0.8) for a, b in moon], 0.0025, inset=0.2, relief=0.5, part=PART['moon'], place=K.placer(H + V(0.0, -0.1, 0.058), V(0, -0.75, -0.66), V(1, 0, 0), bend=0.0, bow=-5)), 'head')
# fur: the shaggy ruff over the neck, shoulders and throat, britches on the haunches, the brush of the tail, cheek tufts
def tuft(p, d, L_, w, bone, lid, part=PART['tuft'], droop=0.35, up=(0, 0, 1)):
    d = Vector(d).normalized(); q1 = p + d * L_ * 0.5 + V(0, 0, -L_ * droop * 0.3) + Vector(up) * L_ * 0.08; q2 = p + d * L_ + V(0, 0, -L_ * droop)
    return bound(F.strand_tube('tuft', [p - d * 0.01, q1, q2], w, w * 1.1, w * 0.22, w * 0.18, tuple(up), lid, n=6, sides=4, tip=0.6, part=part, root=0.9), bone)
lid = 0
for st, (c, r_, n_, bone, L0) in enumerate(((H + V(0, 0.05, -0.01), (0.075, 0.08), 12, 'head', 0.07), (J['neck2'] + V(0, 0.0, 0.0), (0.11, 0.12), 14, 'neck2', 0.11),
                                             (J['neck1'] + V(0, 0.02, 0.0), (0.14, 0.15), 16, 'neck1', 0.13), (J['spine3'] + V(0, 0.0, 0.02), (0.15, 0.17), 14, 'spine3', 0.12))):
    nrm = (J['neck1'] - J['neck2']).normalized() if st < 3 else V(0, 1, 0.3).normalized()
    ring = F.wrap_ring(body, c, nrm, r_[0] * 1.6, r_[1] * 1.6, n=n_, off=-0.004, xdir=(1, 0, 0))
    for k, p in enumerate(ring):
        out = (p - c); out = (out - nrm * nrm.dot(out)).normalized()
        if st == 0 and out.z > -0.2 and abs(out.x) < 0.6: continue  # keep the face and the crown clear; cheek and throat tufts only
        lid += 1; jit = math.sin(k * 7.3 + st) * 0.2
        tuft(p, out * 0.3 + nrm * 1.0 + V(0, 0, -0.1), L0 * (1 + jit) * (1.15 if out.z < 0 else 1.0), 0.026 + 0.005 * st, bone, lid, part=PART['ruff'], droop=0.25 + 0.3 * (out.z < 0), up=out)
for s, L in ((1, '_L'), (-1, '_R')):
    for k in range(6):  # britches: long fur down the backs of the thighs
        t = k / 5; p = m(J['thigh'], s).lerp(m(J['shin'], s), 0.2 + 0.6 * t) + V(0.035 * s, 0.07, 0.0); lid += 1
        tuft(p, V(0.2 * s, 1, -0.8), 0.07 + 0.02 * math.sin(k), 0.022, 'thigh' + L, lid, droop=0.4, up=(s, 0.3, 0))
    for k in range(4):  # feathering behind the forearms
        t = k / 3; p = m(J['farm'], s).lerp(m(J['fore'], s), 0.5 + 0.5 * t) + V(0.0, 0.05, 0.0); lid += 1
        tuft(p, V(0.1 * s, 1, -0.7), 0.05, 0.018, 'farm' + L, lid, droop=0.4, up=(s, 0.2, 0))
for i in range(4):  # the brush: tufts all round the tail, longer toward the tip
    for k in range(6):
        t = 0.15 + 0.85 * (i + k / 6) / 4; p = TAIL[min(len(TAIL) - 2, int(t * (len(TAIL) - 1)))]; nx = TAIL[min(len(TAIL) - 1, int(t * (len(TAIL) - 1)) + 1)]
        ax = (nx - p).normalized(); a = k / 6 * math.tau + i; side = ax.cross(V(1, 0, 0)).normalized(); o = (V(1, 0, 0) * math.cos(a) + side * math.sin(a)).normalized()
        lid += 1; tuft(p + o * 0.045, (o * 0.3 + ax * 1.0), 0.08 + 0.05 * t, 0.03, f'tail{i + 1}', lid, part=PART['tailf'], droop=0.1, up=o)

# ---------------------------------------------------------------- the rig
rows = [('root', None, (0, 0, 0), (0, 0, 0.2)), ('pelvis', 'root', tuple(J['pelvis']), tuple(J['spine1'])), ('spine1', 'pelvis', tuple(J['spine1']), tuple(J['spine2'])),
        ('spine2', 'spine1', tuple(J['spine2']), tuple(J['spine3'])), ('spine3', 'spine2', tuple(J['spine3']), tuple(J['neck1'])), ('neck1', 'spine3', tuple(J['neck1']), tuple(J['neck2'])),
        ('neck2', 'neck1', tuple(J['neck2']), tuple(H)), ('head', 'neck2', tuple(H), tuple(H + V(0, -0.26, -0.02))), ('jaw', 'head', tuple(H + V(0, -0.01, -0.055)), tuple(H + V(0, -0.23, -0.075))),
        ('ear_L', 'head', tuple(H + V(0.047, 0.005, 0.05)), tuple(H + V(0.06, 0.02, 0.15))), ('ear_R', 'head', tuple(H + V(-0.047, 0.005, 0.05)), tuple(H + V(-0.06, 0.02, 0.15)))]
prev = 'pelvis'
for i in range(4): rows.append((f'tail{i + 1}', prev, tuple(TAIL[i]), tuple(TAIL[i + 1]))); prev = f'tail{i + 1}'
for s, L in ((1, '_L'), (-1, '_R')):
    rows += [('farm' + L, 'spine3', tuple(m(J['farm'], s)), tuple(m(J['fore'], s))), ('fore' + L, 'farm' + L, tuple(m(J['fore'], s)), tuple(m(J['fpaw'], s))), ('fpaw' + L, 'fore' + L, tuple(m(J['fpaw'], s)), tuple(m(J['ftoe'], s))),
             ('thigh' + L, 'pelvis', tuple(m(J['thigh'], s)), tuple(m(J['shin'], s))), ('shin' + L, 'thigh' + L, tuple(m(J['shin'], s)), tuple(m(J['hock'], s))), ('hock' + L, 'shin' + L, tuple(m(J['hock'], s)), tuple(m(J['htoe'], s)))]
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, hard, arm, bones_auto=[r[0] for r in rows if r[0] not in ('root', 'jaw', 'ear_L', 'ear_R')])
UF = [H + V(0.024 * s, -0.228, -0.066) for s in (1, -1)]
def jawW(co):
    if min((co - u).length for u in UF) < 0.022: return 0.0
    r = H.y - co.y; zm = H.z - 0.058 - 0.02 * min(1.0, max(0.0, (r - 0.05) / 0.2))
    if abs(co.x) > 0.07 or co.z > zm + 0.002 or co.z < H.z - 0.11: return 0.0
    return min(1.0, max(0.0, (r - 0.0) / 0.05))
K.paint_weights(mesh, 'jaw', jawW)
K.limit_weights(mesh)

# ---------------------------------------------------------------- the paint
SILVER = PA.ramp('#14161c', '#262a32', '#3a3f48', '#50565f', '#686e76', '#80868c', '#9ca0a4', '#b8bab8', '#d2d2ca')
SADDLE = PA.ramp('#0a0b0e', '#15171c', '#22252b', '#30343a', '#40444a', '#52565a', '#666a6c')
CREAM = PA.ramp('#3a362e', '#5e5848', '#82796a', '#a49a86', '#c2b8a2', '#d8d0bc', '#e8e2d2')
LEATHER = PA.ramp('#060606', '#0e0d0e', '#1a1819', '#2a2628', '#3c3638')
GUM = PA.ramp('#1a0608', '#3a0e12', '#5a1a1e', '#7a2a2c')
IRIS = PA.ramp('#141a1e', '#2e3c42', '#4e6a70', '#78a0a2', '#a8d0cc', '#e0f4ec')
MOON = PA.ramp('#4a5a6e', '#7a8ea4', '#a8bccc', '#d0dee6', '#eef6f8')

def paint_wolf(pt):
    P = pt.P; x, y, z = P[:, 0], P[:, 1], P[:, 2]; part = pt.part; N = pt.N
    eye = part == PART['eye']
    for s in (1, -1): ST.eye(pt, eye & (x * s > 0), tuple(H + V(0.041 * s, -0.098, 0.022)), (0.45 * s, -1, 0.05), IRIS, iris_r=0.8, pupil_r=0.24, glow=0.6, sclera=PA.ramp('#1a1408', '#3a2c14'))
    ST.ivory(pt, part == PART['fang'])
    pt.put(part == PART['claw'], LEATHER, pt.base_L(k_ao=0.6) + 0.15, rough=0.35, dither=0.3)
    mo = part == PART['moon']; pt.put(mo, MOON, pt.base_L(k_ao=0.2) + 0.35 + pt.inner * 0.1, rough=0.3, metal=0.3, em=np.array([0.55, 0.7, 0.85]))
    ea = part == PART['ear']
    pt.put(ea & pt.inner & (N[:, 1] < 0.2), PA.ramp('#1e1a1a', '#3a3030', '#5a4a46', '#7a6660'), pt.base_L(k_ao=0.8) + (np.sin(z * 600) > 0.6) * 0.06, rough=0.7, dither=0.4)
    ST.fur(pt, ea, SADDLE, size=0.008, stretch=2.0)
    hd = np.linalg.norm(P - np.array(tuple(H)), axis=1)
    r = H.y - y; zm = H.z - 0.058 - 0.02 * np.clip((r - 0.05) / 0.2, 0, 1)
    b = part == PART['body']
    if b.any():
        pt.put(b & (np.linalg.norm(P - np.array(tuple(H + V(0, -0.262, -0.028))), axis=1) < 0.024), LEATHER, pt.base_L(k_ao=0.5) + 0.1 + (PA.vnoise(P * 900, 2.0) - 0.5) * 0.15, rough=0.25, dither=0.3)  # the nose leather
        lips = b & (np.abs(z - zm) < 0.007) & (r > 0.03) & (r < 0.25) & (np.abs(x) > 0.01)
        pt.put(lips & (pt.ao < 0.7), GUM, pt.base_L(k_ao=0.5), rough=0.4, dither=0.3)
        pt.put(lips, LEATHER, pt.base_L(k_ao=0.6) + 0.1, rough=0.35, dither=0.3)
        for s in (1, -1):  # the dark rims round the eyes, the tear line running down toward the muzzle
            d = P - np.array(tuple(H + V(0.041 * s, -0.098, 0.022))); rr = np.linalg.norm(d, axis=1)
            pt.put(b & (rr < 0.02), LEATHER, pt.base_L(k_ao=0.5) + 0.05, rough=0.5, dither=0.3)
            pt.put(b & (np.abs(x - s * (0.04 - 0.15 * (H.y - 0.098 - y))) < 0.004) & (y < H.y - 0.1) & (y > H.y - 0.15) & (z > H.z - 0.02), SADDLE, pt.base_L(k_ao=0.6), rough=0.7)
        pt.put(b & (z < 0.05), LEATHER, pt.base_L(k_ao=0.6) + 0.15, rough=0.6, dither=0.3)  # pads
        # the coat: cream throat, chest, belly, inner legs and cheeks; a charcoal saddle from the nape over the back to the
        # tail; silver everywhere else, darker along the spine of the muzzle
        cheek = (hd < 0.2) & (z < H.z - 0.03) & (r > -0.05)
        e1 = (PA.fbm(P * 7, 2, 4.0) - 0.5) * 0.08
        under = ((N[:, 2] < -0.3 + e1) & (z > 0.45) & (z < 0.95)) | ((y < -0.36) & (N[:, 1] < -0.35 + e1) & (z > 0.45) & (z < 1.0)) | ((z < 0.32 + e1) & (np.abs(N[:, 0]) < 0.7)) | cheek
        saddle = (N[:, 2] > 0.3 + e1) & (y > -0.5 + e1) & (y < 0.58) & (z > 0.7)
        ST.fur(pt, b & saddle & (hd > 0.12), SADDLE, size=0.024, stretch=2.6)
        ST.fur(pt, b & under & ~saddle, CREAM, size=0.02, stretch=2.4)
        ST.fur(pt, b & (hd < 0.16) & (np.abs(x) < 0.03) & (N[:, 2] > 0.4) & (r > 0.06), SADDLE, size=0.012, stretch=1.6)  # the muzzle's dark bridge
        ST.fur(pt, b, SILVER, size=0.022, stretch=2.6)
    tf = part == PART['tuft']
    F.paint_strands(pt, tf & (z > 0.7) & (y > 0.2), SADDLE, sheen=0.12, root_dark=0.12, tip=SILVER, tip_from=0.7)
    F.paint_strands(pt, tf, CREAM, sheen=0.1, root_dark=0.14, tip=SILVER, tip_from=0.75)
    ru = part == PART['ruff']
    F.paint_strands(pt, ru & (z < H.z - 0.02) & (y < -0.45), CREAM, sheen=0.1, root_dark=0.16, tip=SILVER, tip_from=0.7)
    F.paint_strands(pt, ru & (N[:, 2] > 0.3) & (y > -0.5), SADDLE, sheen=0.14, root_dark=0.12, tip=SILVER, tip_from=0.65)
    F.paint_strands(pt, ru, SILVER, sheen=0.16, root_dark=0.16, tip=CREAM, tip_from=0.82)
    F.paint_strands(pt, part == PART['tailf'], SADDLE, sheen=0.14, root_dark=0.12, tip=SILVER, tip_from=0.7)

F.texture_scaled(mesh, NAME, 1024, paint_wolf, {PART['eye']: (1.6, H), PART['moon']: (2.0, H)}, ao_dist=0.18)
pa = np.zeros(len(mesh.data.polygons), np.int64); mesh.data.attributes['part'].data.foreach_get('value', pa); print('  tris by part', {k: int((pa == v).sum()) for k, v in PART.items()})
if not A['nopng']: K.export(arm, mesh, NAME)
if A['preview']: K.preview(mesh, NAME, A['out'] or '/tmp/greek', h=1.15, close=[(tuple(H + V(0, -0.1, -0.0)), 0.55, -35), ((0, 0.0, 0.6), 1.9, 40)])
