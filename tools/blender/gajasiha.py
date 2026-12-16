# THE GAJASIHA (Act II elite): the elephant-lion, a white lion's body carrying an elephant's head (about 2.4 m at the
# crown). The twin-domed skull under a gilt frontlet, fanning ear flaps, a long ringed trunk curled at the tip, two
# ivory tusks banded in gold, a mane of gilt kranok flames round the neck, a red-and-gold caparison on the back with a
# fringe of pendants, flame tufts at the elbows and the tail's tip. Pale wrinkled hide. Rig: the singha's quadruped names
# + trunk1-3, ear_L/R, jaw (the lower lip under the trunk).
#   blender -b --factory-startup --python tools/blender/gajasiha.py [-- --preview --noexport]
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
import kit as K, paint as PA, styles as ST, human as HU, himma as HM
from kit import V

A = K.args(); K.reset(); NAME = 'gajasiha'
PART = {'body': 0, 'gold': 1, 'eye': 2, 'fang': 3, 'jewel': 4, 'ear': 5, 'tusk': 6}
G, JW = PART['gold'], PART['jewel']
S0 = 1.15
J = {k: v * S0 for k, v in dict(pelvis=V(0, 0.6, 1.0), spine1=V(0, 0.25, 1.02), spine2=V(0, -0.12, 1.06), spine3=V(0, -0.46, 1.1), neck1=V(0, -0.62, 1.22), neck2=V(0, -0.72, 1.42),
                                  head=V(0, -0.8, 1.6), farm=V(0.2, -0.5, 0.92), fore=V(0.22, -0.58, 0.5), fpaw=V(0.22, -0.6, 0.13), ftoe=V(0.22, -0.76, 0.04),
                                  thigh=V(0.2, 0.58, 0.94), shin=V(0.23, 0.4, 0.52), hock=V(0.23, 0.68, 0.22), htoe=V(0.23, 0.56, 0.04)).items()}
m = HM.mx; H = J['head']; KH = 1.3
TAIL = K.catmull([V(0, 0.78, 1.02) * S0, V(0, 1.02, 0.9) * S0, V(0, 1.2, 0.95) * S0, V(0, 1.3, 1.2) * S0, V(0, 1.24, 1.42) * S0], 5)
TRUNK = [H + V(0, -0.2, -0.1) * KH, H + V(0, -0.3, -0.33) * KH, H + V(0, -0.32, -0.62) * KH, H + V(0, -0.26, -0.88) * KH, H + V(0, -0.32, -1.04) * KH, H + V(0, -0.42, -1.0) * KH]

# ---------------------------------------------------------------- flesh: the lion body (the singha's anatomy, heavier) and the elephant head
BK = [(0.0, 0.24, 0.24), (0.3, 0.2, 0.19), (0.65, 0.3, 0.32), (1.0, 0.33, 0.37)]
def barrel(t):
    for (t0, w0, h0), (t1, w1, h1) in zip(BK, BK[1:]):
        if t <= t1: k = (t - t0) / (t1 - t0); k = k * k * (3 - 2 * k); w, h = w0 + (w1 - w0) * k, h0 + (h1 - h0) * k; break
    return (w * S0, h * S0, 0, (-0.06 * t ** 2 + 0.03 * math.sin(t * math.pi)) * S0)
fl = [K.loft('barrel', [J['pelvis'] + V(0, 0.14, 0), J['spine1'], J['spine2'], J['spine3'], J['spine3'] + V(0, -0.16, 0.02)], barrel, sides=12, n=14, up=(1, 0, 0)),
      K.ellipsoid('ribs', V(0, -0.36, 0.95) * S0, (0.32 * S0, 0.44 * S0, 0.35 * S0)), K.ellipsoid('brisket', V(0, -0.64, 0.9) * S0, (0.24 * S0, 0.17 * S0, 0.25 * S0)),
      K.ellipsoid('loin', V(0, 0.24, 1.07) * S0, (0.21 * S0, 0.25 * S0, 0.18 * S0)), K.ellipsoid('croup', V(0, 0.58, 1.05) * S0, (0.23 * S0, 0.19 * S0, 0.2 * S0)),
      K.loft('neck', [J['spine3'], J['neck1'], J['neck2'], H + V(0, 0.12, -0.04)], lambda t: (0.27 - 0.03 * t, 0.29 - 0.03 * t), sides=10, n=8, up=(1, 0, 0)),
      K.loft('tail', TAIL, lambda t: (0.065 - 0.035 * t, 0.065 - 0.035 * t), sides=7, n=14, up=(1, 0, 0))]
fl += HM.quad_leg(J, 1, k=1.18, paw=1.1, fk=1.08) + HM.quad_leg(J, -1, k=1.18, paw=1.1, fk=1.08)
efl, ehard, EYES, TR = HM.elephant_head(H, KH, TRUNK, G, PART['tusk'], PART['ear'], PART['eye'], JW)
fl += efl
body = K.flesh(fl, NAME, voxel=0.012, smooth=3, smooth_k=0.5, tris=15000)

# ---------------------------------------------------------------- hard parts: the head's regalia, the mane, the caparison fringe, claws, tufts
hard = ehard + HM.chada(H + V(0, 0.02, 0.27) * KH, 0.1 * KH, 0.42, G, JW, bone='head', tiers=3)
NECKC = [J['neck2'] + V(0, 0.08, 0.06), J['neck1'] + V(0, 0.04, 0.06)]
for ring_i, (r, n, size, span) in enumerate(((0.36, 15, 0.36, 250), (0.36, 14, 0.36, 270))):
    c = NECKC[ring_i]; back = V(0, 1, 0.1).normalized() if ring_i == 0 else (J['spine3'] - J['neck1']).normalized()
    u0 = V(0, 0, 1) - back * back.z; u0.normalize(); w0 = back.cross(u0).normalized()
    for k in range(n):
        a = (k / (n - 1) - 0.5) * math.radians(span) + (0.12 if ring_i % 2 else 0)
        out = (u0 * math.cos(a) + w0 * math.sin(a)).normalized(); base = c + out * r * 0.9
        yd = (back + out * 0.45).normalized(); xd = out.cross(yd).normalized()
        hard.append(K.plate('mane', K.kranok_outline(size, size * 0.5, size * 0.28 * (1 if math.sin(a) >= 0 else -1), 1, 8), 0.016, inset=0.3, relief=0.4, part=G, bone='neck2' if ring_i == 0 else 'neck1',
                            place=K.placer(base, xd, yd, bend=0.0, bow=-0.8)))
# the caparison's fringe: gilt pendants hanging along both lower edges of the saddle cloth
for s in (1, -1):
    hard += ST.pendants(K, lambda t, s=s: (V(0.34 * s * S0 * (1 - 0.12 * math.sin(t * math.pi)), (-0.32 + 0.72 * t) * S0, (0.86 - 0.03 * math.sin(t * math.pi)) * S0), V(0, 1, 0), V(0.25 * s, 0, -1)),
                        9, 0.11, 'spine2', G, spread=0.3)
for s, L in ((1, '_L'), (-1, '_R')):
    hard.append(K.plate('tuft', K.kranok_outline(0.2, 0.09, 0.07, 1, 7), 0.012, part=G, bone='farm' + L, place=K.placer(m(J['fore'], s) + V(0.03 * s, 0.08, 0.07), V(1 * s, 0, 0), V(0, 1, -0.3), bend=0.0)))
    for paw, bone in ((m(J['fpaw'], s) + V(0, -0.08, -0.06), 'fpaw' + L), (m(J['htoe'], s) + V(0, -0.02, 0.02), 'hock' + L)):
        hard += HM.claws(paw, bone, PART['fang'], n=4, spread=0.045, r=0.014, length=0.06)
hard.append(K.plate('tailflame', K.kranok_outline(0.34, 0.16, 0.13, 2, 9), 0.014, part=G, bone='tail4', place=K.placer(TAIL[-1] + V(0, 0.0, -0.02), V(1, 0, 0), V(0, -0.5, 1), bend=0.0)))

# ---------------------------------------------------------------- the rig
extra = [('trunk1', 'head', tuple(TR[0]), tuple(TR[7])), ('trunk2', 'trunk1', tuple(TR[7]), tuple(TR[14])), ('trunk3', 'trunk2', tuple(TR[14]), tuple(TR[-1]))]
for s, L in ((1, 'L'), (-1, 'R')): extra.append(('ear_' + L, 'head', tuple(H + V(0.17 * s, 0.02, 0.08) * KH), tuple(H + V(0.24 * s, 0.32, 0.04) * KH)))
rows = HM.quad_rows(J, H, TAIL, H + V(0, -0.3, 0.05) * KH, jaw=(H + V(0, -0.1, -0.16) * KH, H + V(0, -0.2, -0.24) * KH), extra=extra)
arm = K.armature(NAME + '_rig', rows)
mesh = K.bind(body, hard, arm)
K.paint_weights(mesh, 'jaw', lambda co: 1.0 if ((co - (H + V(0, -0.16, -0.2) * KH)).length < 0.08 * KH and co.z < H.z - 0.2 * KH) else 0.0)

# ---------------------------------------------------------------- the paint
HIDE = PA.ramp('#1a1a22', '#32323e', '#4e4e5a', '#6c6a74', '#8c8890', '#aeaaac', '#ccc8c4', '#e8e4dc')
EARIN = PA.ramp('#2a1418', '#4e2a2e', '#7a4a4a', '#a06a66', '#c49088')
CAPA = PA.ramp('#2a0606', '#4a0c0c', '#6e1414', '#922018', '#b4321e', '#d0502a')
IRIS = PA.ramp('#1a0e04', '#3a2208', '#6a3e0c', '#9a6418', '#c89a30')

LION = PA.ramp('#2a1606', '#4e2c0e', '#7a4a18', '#a46e2a', '#c8923e', '#e2b660', '#f4d68a')
MANEC = PA.ramp('#1e0e04', '#3a1e08', '#5e3410', '#86501c', '#ac6e2a', '#cc9040')

def paint_gaja(pt):
    P = pt.P; z = P[:, 2]; b = pt.part == PART['body']
    for e in EYES: ST.eye(pt, (pt.part == PART['eye']) & (np.linalg.norm(P - np.array(tuple(e)), axis=1) < 0.06), tuple(e), (0.8 * np.sign(e.x), -0.6, 0.0), IRIS, iris_r=0.75, pupil_r=0.25, glow=0.2)
    ST.ivory(pt, pt.part == PART['tusk'])
    ST.ivory(pt, pt.part == PART['fang'], R=PA.ramp('#0e0a08', '#241a12', '#4a3622', '#7a5e3c', '#a8885c'))
    ST.jewels(pt, pt.part == JW)
    g = pt.part == G
    pick = PA.vnoise(P * 4.0, 3.0)
    ST.glass_mosaic(pt, g & pt.inner & (pick > 0.5), colors=('green', 'green', 'mirror'))
    ST.glass_mosaic(pt, g & pt.inner, colors=('red', 'red', 'amber'))
    ST.gold_leaf(pt, g, sheet=0.03)
    ea = pt.part == PART['ear']
    ST.wrinkled(pt, ea & pt.inner & (np.abs(pt.N[:, 0]) > 0.3) & (P[:, 0] * pt.N[:, 0] < 0), EARIN, age=0.7)
    ST.gold_leaf(pt, ea & ~pt.inner & (pt.wear > 0.3), sheet=0.02)
    ST.wrinkled(pt, ea, HIDE, age=0.8)
    # the trunk: rings along its length; the caparison on the back; the rest a pale creased hide
    trd = HM.body_coords([np.array([tuple(p) for p in TR])], P)
    near = np.min(np.stack([np.linalg.norm(P - np.array(tuple(p)), axis=1) for p in TR[::2]]), axis=0) < 0.14 * KH
    near = np.min(np.stack([np.linalg.norm(P - np.array(tuple(p)), axis=1) for p in TR]), axis=0) < 0.1 * KH  # the trunk's own skin only
    ST.wrinkled(pt, b & near & (z < H.z - 0.12 * KH), HIDE, s=trd[0], ring=0.035, age=1.0)
    capa = b & (z > 0.85 * S0) & (P[:, 1] > -0.34 * S0) & (P[:, 1] < 0.42 * S0) & (pt.N[:, 2] > -0.2)
    edge = capa & ((z < 0.92 * S0) | (np.abs(P[:, 1] + 0.34 * S0) < 0.04) | (np.abs(P[:, 1] - 0.42 * S0) < 0.04))
    ST.gold_leaf(pt, edge, sheet=0.025)
    ST.brocade(pt, capa, CAPA, cell=0.06)
    head = (np.linalg.norm(P - np.array(tuple(H)), axis=1) < 0.36 * KH) | near
    ny = J['neck1'].y
    ST.hair(pt, b & ~head & (P[:, 1] < ny + 0.28 * S0) & (z > 0.75 * S0), MANEC, axis=(0, 0.45, -1), k=80.0, sheen=(1.6, 0.25))
    ST.fur(pt, b & ~head, LION, size=0.03)
    ST.wrinkled(pt, b, HIDE, age=0.7)

HM.finish(arm, mesh, NAME, paint_gaja, A, ao=0.28, h=2.4, close=[(tuple(H + V(0, -0.2, -0.2)), 1.4, -30), ((0, 0, 1.1), 3.0, 40)])
