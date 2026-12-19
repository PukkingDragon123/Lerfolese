# Isaac's clips (Lerfolese animation pipeline). Key poses in the game's joint convention (three.js local Euler XYZ, rig
# units, +z = the way he faces), feet on IK with heel / ball roll, hair and coat on rigid-body springs, baked + exported.
#   /opt/blender/blender -b -P tools/blender/anim/isaac.py -- <rig.json> <out.glb> [clip,clip] [--blend out.blend]
# Clips: idle (4 s loop), walk (loop, stride-locked), run (loop), throw (release 0.6 s), hit, cast.
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
import bpy
from mathutils import Vector
from animkit import Rig, write_glb, FPS

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
RIG, OUT = argv[0], argv[1]
ONLY = argv[2].split(',') if len(argv) > 2 and not argv[2].startswith('--') else None
BLEND = argv[argv.index('--blend') + 1] if '--blend' in argv else None
TAILS = {'hips': 'spine', 'head': (0, 0.16, 0.01), 'footL': (0, -0.06, 0.13), 'footR': (0, -0.06, 0.13), 'hair': (0, -0.2, -0.07), 'coat': (0, -0.46, -0.05)}
SEC = [('hair', 34.0, 0.9, 0.12), ('coat', 22.0, 1.2, 0.3)]  # bone, spring stiffness, damping, bob mass
TAU = math.pi * 2
REST_Y = 0.94


def mirror(P):
    sw = lambda n: n[:-1] + {'L': 'R', 'R': 'L'}[n[-1]] if n[-1] in 'LR' and n not in ('hips',) else n
    out = {}
    for n, v in P.items():
        if n == 'hips':
            out[n] = {'loc': (-v['loc'][0], v['loc'][1], v['loc'][2]), 'rot': (v['rot'][0], -v['rot'][1], -v['rot'][2])}
        else:
            out[sw(n)] = (v[0], -v[1], -v[2])
    return out


def put(R, f, P):
    rot, loc = {}, {}
    for n, v in P.items():
        if n == 'hips':
            loc['hips'] = (v['loc'][0], v['loc'][1], v['loc'][2])
            rot['hips'] = v['rot']
        else:
            rot[n] = v
    R.key(f, rot=rot, loc=loc)


def lerpP(a, b, k):
    o = {}
    for n in a:
        if n == 'hips':
            o[n] = {q: tuple(a[n][q][i] + (b[n][q][i] - a[n][q][i]) * k for i in range(3)) for q in ('loc', 'rot')}
        else:
            o[n] = tuple(a[n][i] + (b[n][i] - a[n][i]) * k for i in range(3))
    return o


def P(base, **kw):
    o = dict(base)
    for k, v in kw.items():
        o[k] = v
    return o


# ------------------------------------------------------------------ the battle stance (start / end of every act)
READY = {
    'hips': {'loc': (-0.02, -0.035, 0.0), 'rot': (0.03, -0.12, -0.04)},
    'spine': (0.02, 0.05, 0.03), 'chest': (0.03, 0.1, 0.03), 'neck': (-0.03, 0.0, -0.02), 'head': (-0.04, -0.03, -0.03),
    'uarmL': (-0.6, 0.28, 0.34), 'farmL': (-1.0, 0, 0), 'handL': (0.4, 0.42, 0.1), 'fing1L': (0, 0, -0.2), 'fing2L': (0, 0, -0.25), 'thumbL': (0, 0, 0.1),
    'uarmR': (0.08, -0.06, -0.2), 'farmR': (-0.45, 0, 0), 'handR': (0.2, 0.25, -0.3), 'fing1R': (0, 0, 0.5), 'fing2R': (0, 0, 0.6), 'thumbR': (0, 0, -0.15),
}
FEET = {'L': dict(G=(0.10, 0.07, 0.11), yaw=0.15), 'R': dict(G=(-0.10, 0.07, -0.10), yaw=-0.4)}


def ready_feet(R, f, **over):
    for s in 'LR':
        a = dict(FEET[s])
        a.update(over.get(s, {}))
        R.foot(s, f, **a)


# ------------------------------------------------------------------ clips
def idle(R):
    T = 120
    A = READY
    B = P(READY, hips={'loc': (0.005, -0.04, 0.005), 'rot': (0.02, -0.16, 0.025)}, spine=(0.02, 0.07, -0.015), chest=(0.04, 0.1, -0.02), head=(-0.02, 0.06, 0.02))
    A2 = P(READY, hips={'loc': (-0.026, -0.032, -0.004), 'rot': (0.035, -0.1, -0.05)}, chest=(0.02, 0.08, 0.04))
    for f, p in ((0, A), (28, A2), (52, lerpP(A2, B, 0.6)), (64, B), (92, lerpP(B, A, 0.3)), (106, lerpP(B, A, 0.8)), (T, A)):
        put(R, f, p)
    for f, h in ((0, (-0.04, -0.03, -0.03)), (34, (-0.06, 0.2, -0.01)), (46, (-0.05, 0.22, 0.0)), (70, (0.03, -0.08, 0.03)), (96, (-0.02, -0.04, -0.03)), (T, (-0.04, -0.03, -0.03))):
        R.key(f, rot={'head': h})
    for f in range(0, T + 1, 6):  # the left hand conducts the orbiting apples: a slow figure of eight, the fingers trailing
        w = TAU * f / 60.0
        R.key(f, rot={'uarmL': (-0.6 + 0.09 * math.sin(w), 0.28 + 0.1 * math.sin(2 * w) * 0.5, 0.34 + 0.05 * math.cos(w)), 'farmL': (-1.0 + 0.14 * math.cos(w - 0.6), 0, 0),
                      'handL': (0.4 + 0.18 * math.sin(w - 1.1), 0.42 + 0.08 * math.sin(2 * w - 1.2), 0.1), 'fing1L': (0, 0, -0.2 - 0.12 * math.sin(w - 1.6)), 'fing2L': (0, 0, -0.25 - 0.16 * math.sin(w - 1.9))})
    for f in (0, T):
        ready_feet(R, f)
    return dict(f0=0, f1=T, loop=True)


def gait(R, T, S, D, zc, hipY, bob, lift, pitch, keys, xw=0.07, toe=0.06):
    """locomotion: dense foot keys (stance slides back at exactly S per cycle, heel strike -> flat -> ball roll; swing on
    a velocity-matched Hermite with toe clearance), body key poses for the first half cycle, mirrored for the second"""
    hs, hf, roll_on, toe_off, sw_mid = pitch
    for s, ph in (('L', 0.0), ('R', 0.5)):
        x = xw if s == 'L' else -xw
        yaw = toe if s == 'L' else -toe
        for f in range(0, T + 1):
            p = (f / T + 1 - ph) % 1.0
            if p < D:
                z = zc + S * (D / 2 - p)
                pit = hs * (1 - p / hf) if p < hf else (toe_off * ((p - roll_on) / (D - roll_on)) ** 1.6 if p > roll_on else 0.0)
                l = 0.0
            else:
                u = (p - D) / (1 - D)
                z0, z1, m = zc - S * D / 2, zc + S * D / 2, -S * (1 - D)
                h00, h10, h01, h11 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u, -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
                z = h00 * z0 + h10 * m + h01 * z1 + h11 * m
                l = lift(u)
                pit = toe_off + (sw_mid - toe_off) * min(1, u / 0.5) if u < 0.5 else sw_mid + (hs - sw_mid) * ((u - 0.5) / 0.5) ** 1.4
            R.foot(s, f, (x, 0.07, z), yaw=yaw, pitch=pit, lift=l)
    half = T // 2
    for f, pose in keys:
        put(R, f, pose)
        put(R, f + half, mirror(pose))
    put(R, T, keys[0][1])
    R.cycles()


def walk(R):
    T, S, D = 32, 1.12, 0.6
    C = {'hips': {'loc': (0, -0.035, 0), 'rot': (0.02, -0.11, 0.0)}, 'spine': (0.02, 0.02, 0), 'chest': (0.05, 0.12, 0.0), 'neck': (-0.02, 0, 0), 'head': (-0.04, -0.02, 0),
         'uarmL': (0.32, 0, 0.07), 'farmL': (-0.16, 0, 0), 'handL': (-0.1, 0, 0), 'uarmR': (-0.38, 0, -0.07), 'farmR': (-0.42, 0, 0), 'handR': (0.12, 0, 0),
         'fing1L': (0, 0, -0.45), 'fing2L': (0, 0, -0.55), 'fing1R': (0, 0, 0.45), 'fing2R': (0, 0, 0.55)}
    Dn = P(C, hips={'loc': (0.012, -0.055, 0), 'rot': (0.04, -0.08, 0.045)}, chest=(0.07, 0.1, -0.03), head=(-0.02, -0.01, 0.01),
           uarmL=(0.36, 0, 0.07), farmL=(-0.2, 0, 0), uarmR=(-0.42, 0, -0.07), farmR=(-0.55, 0, 0), handR=(0.2, 0, 0))
    Ps = P(C, hips={'loc': (0.024, -0.035, 0), 'rot': (0.02, 0.0, 0.04)}, chest=(0.05, 0.0, -0.03), head=(-0.04, 0.0, 0.0),
           uarmL=(0.05, 0, 0.06), farmL=(-0.3, 0, 0), uarmR=(-0.05, 0, -0.06), farmR=(-0.35, 0, 0), handR=(0.0, 0, 0), handL=(0.0, 0, 0))
    Up = P(C, hips={'loc': (0.018, -0.025, 0), 'rot': (0.01, 0.06, 0.02)}, chest=(0.04, -0.06, -0.01), head=(-0.05, 0.01, 0.0),
           uarmL=(-0.18, 0, 0.06), farmL=(-0.4, 0, 0), uarmR=(0.18, 0, -0.06), farmR=(-0.22, 0, 0), handL=(0.1, 0, 0), handR=(-0.08, 0, 0))
    gait(R, T, S, D, zc=-0.07, hipY=0, bob=0, lift=lambda u: 0.1 * math.sin(math.pi * u ** 0.8) ** 1.3,
         pitch=(-0.32, 0.12, 0.36, 0.62, 0.05), keys=[(0, C), (4, Dn), (9, Ps), (12, Up)])
    return dict(f0=0, f1=T, loop=True, stride=S)


def run(R):
    T, S, D = 20, 1.9, 0.36
    C = {'hips': {'loc': (0, -0.07, 0.0), 'rot': (0.16, -0.14, 0.0)}, 'spine': (0.06, 0.04, 0), 'chest': (0.06, 0.2, 0.0), 'neck': (-0.08, 0, 0), 'head': (-0.1, -0.06, 0),
         'uarmL': (0.55, 0, 0.12), 'farmL': (-1.25, 0, 0), 'handL': (0.1, 0, 0), 'uarmR': (-0.75, 0, -0.1), 'farmR': (-1.7, 0, 0), 'handR': (0.15, 0, 0),
         'fing1L': (0, 0, -0.9), 'fing2L': (0, 0, -1.0), 'fing1R': (0, 0, 0.9), 'fing2R': (0, 0, 1.0)}
    Mid = P(C, hips={'loc': (0.014, -0.095, 0.0), 'rot': (0.19, -0.04, 0.05)}, chest=(0.1, 0.08, -0.04), head=(-0.12, -0.02, 0.01),
            uarmL=(0.25, 0, 0.12), farmL=(-1.45, 0, 0), uarmR=(-0.35, 0, -0.1), farmR=(-1.6, 0, 0))
    Fl = P(C, hips={'loc': (0.008, -0.035, 0.0), 'rot': (0.15, 0.1, 0.02)}, chest=(0.05, -0.12, -0.01), head=(-0.08, 0.04, 0.0),
           uarmL=(-0.45, 0, 0.1), farmL=(-1.6, 0, 0), uarmR=(0.5, 0, -0.12), farmR=(-1.2, 0, 0))
    gait(R, T, S, D, zc=-0.06, hipY=0, bob=0, lift=lambda u: 0.27 * math.sin(math.pi * u ** 0.85) ** 0.9 + 0.06 * math.sin(math.pi * min(1, u * 2.2)),
         pitch=(-0.12, 0.08, 0.18, 0.75, 0.55), keys=[(0, C), (3, Mid), (7, Fl)], xw=0.055, toe=0.03)
    return dict(f0=0, f1=T, loop=True, stride=S)


def throw(R):
    put(R, 0, READY)
    put(R, 4, P(READY, hips={'loc': (-0.035, -0.04, -0.025), 'rot': (0.01, -0.25, -0.05)}, chest=(0.02, -0.05, 0.03), uarmR=(0.35, 0, -0.25), farmR=(-0.3, 0, 0),
                fing1R=(0, 0, 1.0), fing2R=(0, 0, 1.1)))
    G = P(READY, hips={'loc': (-0.05, -0.04, -0.06), 'rot': (-0.02, -0.45, -0.06)}, spine=(0.0, -0.1, 0.02), chest=(-0.02, -0.3, 0.04), neck=(0, 0.3, 0), head=(0.05, 0.45, 0),
          uarmR=(0.9, 0, -0.45), farmR=(-0.35, 0, 0), handR=(0.3, 0, 0), uarmL=(-1.4, 0, 0.25), farmL=(-0.6, 0, 0), handL=(0.0, 0, 0), fing1R=(0, 0, 1.0), fing2R=(0, 0, 1.1))
    put(R, 7, G)
    put(R, 10, P(G, hips={'loc': (-0.03, -0.06, 0.02), 'rot': (0.0, -0.4, -0.02)}, uarmR=(0.0, 0, -1.35), farmR=(-1.2, 0, 0), uarmL=(-1.5, 0, 0.35), farmL=(-0.5, 0, 0)))
    K = P(G, hips={'loc': (0.0, -0.075, 0.1), 'rot': (0.05, -0.3, 0.02)}, spine=(0.0, -0.1, 0.0), chest=(0.0, -0.45, 0.05), neck=(0, 0.3, 0), head=(0.0, 0.42, 0),
          uarmR=(-2.3, 0, -0.75), farmR=(-1.9, 0, 0), handR=(0.7, 0, 0), uarmL=(-1.5, 0, 0.45), farmL=(-0.4, 0, 0))
    put(R, 13, K)
    put(R, 16, P(K, hips={'loc': (0.01, -0.078, 0.12), 'rot': (0.1, 0.25, 0.0)}, spine=(0.05, 0.0, 0), chest=(0.05, -0.3, 0.0), neck=(0, 0.15, 0), head=(0, 0.1, 0),
                 uarmR=(-2.6, 0, -0.4), farmR=(-1.6, 0, 0), handR=(0.6, 0, 0), uarmL=(-0.6, 0, 0.6), farmL=(-1.4, 0, 0)))
    Rl = P(K, hips={'loc': (0.02, -0.082, 0.14), 'rot': (0.14, 0.45, -0.03)}, spine=(0.12, 0.15, 0), chest=(0.25, 0.35, 0.0), neck=(0, -0.3, 0), head=(0.0, -0.55, 0),
           uarmR=(-1.75, 0, -0.15), farmR=(-0.25, 0, 0), handR=(-0.6, 0, 0), uarmL=(-0.2, 0, 0.55), farmL=(-1.35, 0, 0), fing1R=(0, 0, 0.1), fing2R=(0, 0, 0.1))
    put(R, 18, Rl)
    put(R, 21, P(Rl, uarmR=(-1.0, 0.3, 0.3), farmR=(-0.35, 0, 0), handR=(-0.7, 0, 0)))
    F = P(Rl, hips={'loc': (0.03, -0.09, 0.17), 'rot': (0.22, 0.55, -0.05)}, spine=(0.18, 0.1, 0), chest=(0.35, 0.3, 0.05), neck=(-0.1, -0.3, 0), head=(-0.25, -0.4, 0),
          uarmR=(-0.5, 0.5, 0.55), farmR=(-0.6, 0, 0), handR=(-0.3, 0, 0), uarmL=(0.1, 0, 0.5), farmL=(-1.2, 0, 0))
    put(R, 25, F)
    S = P(READY, hips={'loc': (0.02, -0.06, 0.12), 'rot': (0.08, 0.3, -0.02)}, spine=(0.06, 0.05, 0), chest=(0.12, 0.1, 0.0), neck=(0, -0.15, 0), head=(-0.05, -0.1, 0),
          uarmR=(-0.2, 0.2, 0.15), farmR=(-0.5, 0, 0), handR=(0.0, 0, 0), uarmL=(-0.3, 0.2, 0.4), farmL=(-1.0, 0, 0))
    put(R, 31, S)
    put(R, 37, P(READY, hips={'loc': (-0.01, -0.04, 0.03), 'rot': (0.03, -0.05, -0.03)}))
    put(R, 44, READY)
    # feet: the lead (left) leg lifts in the gather, strides out and plants; the back foot turns on its ball as the hips open
    ready_feet(R, 0)
    R.foot('L', 4, FEET['L']['G'], yaw=0.15, pitch=0.2)
    R.foot('L', 7, (0.09, 0.07, 0.05), yaw=0.1, pitch=0.35, lift=0.16)
    R.foot('L', 10, (0.11, 0.07, 0.22), yaw=0.05, pitch=0.1, lift=0.1)
    R.foot('L', 12, (0.12, 0.07, 0.36), yaw=0.05, pitch=-0.2, lift=0.035)
    R.foot('L', 13, (0.12, 0.07, 0.36), yaw=0.05, pitch=-0.2)
    for f in (15, 30):
        R.foot('L', f, (0.12, 0.07, 0.36), yaw=0.05)
    R.foot('L', 34, (0.11, 0.07, 0.24), yaw=0.1, pitch=0.15, lift=0.07)
    R.foot('L', 37, FEET['L']['G'], yaw=0.15, pitch=-0.1, lift=0.03)
    R.foot('L', 38, FEET['L']['G'], yaw=0.15, pitch=-0.1)
    R.foot('L', 40, **FEET['L'])
    R.foot('L', 44, **FEET['L'])
    g = R.fg['R']
    from animkit import rot3
    ballR = Vector(FEET['R']['G']) + rot3((0, FEET['R']['yaw'], 0)) @ (g['ball'] - g['ankle'])
    for f, y, p in ((16, -0.4, 0.0), (19, -0.32, 0.3), (23, -0.12, 0.75), (28, -0.15, 0.45), (33, -0.38, 0.0), (44, -0.4, 0.0)):
        R.foot('R', f, None, yaw=y, pitch=p, ball=ballR)
    return dict(f0=0, f1=44, loop=False, events={'release': 0.6})


def hit(R):
    put(R, 0, READY)
    I = P(READY, hips={'loc': (-0.03, -0.04, -0.05), 'rot': (-0.06, -0.12, -0.04)}, spine=(-0.12, 0.05, 0.03), chest=(-0.16, 0.18, 0.06), neck=(-0.1, 0, 0), head=(-0.24, 0.15, 0.1),
          uarmL=(-0.55, 0.2, 0.5), farmL=(-0.9, 0, 0), handL=(0.5, 0, 0), uarmR=(-0.4, -0.2, -0.55), farmR=(-0.9, 0, 0), handR=(0.5, 0, 0), fing1R=(0, 0, 0.1), fing2R=(0, 0, 0.1), fing1L=(0, 0, -0.1), fing2L=(0, 0, -0.1))
    put(R, 2, I)
    put(R, 5, P(I, hips={'loc': (-0.03, -0.045, -0.1), 'rot': (-0.09, -0.15, -0.05)}, spine=(-0.15, 0.06, 0.03), chest=(-0.2, 0.22, 0.06), head=(-0.16, 0.1, 0.08),
                uarmL=(-0.75, 0.2, 0.62), farmL=(-0.7, 0, 0), uarmR=(-0.6, -0.2, -0.7), farmR=(-0.7, 0, 0)))
    put(R, 9, P(I, hips={'loc': (-0.04, -0.06, -0.16), 'rot': (-0.06, -0.1, 0.0)}, spine=(-0.08, 0.03, 0.0), chest=(-0.12, 0.1, 0.02), neck=(0, 0, 0), head=(0.05, 0.05, 0.0),
                uarmL=(-0.6, 0.1, 0.6), farmL=(-0.8, 0, 0), uarmR=(-0.4, 0, -0.6), farmR=(-0.7, 0, 0)))
    put(R, 13, P(READY, hips={'loc': (-0.04, -0.075, -0.15), 'rot': (0.06, -0.1, -0.02)}, spine=(0.06, 0.02, 0), chest=(0.12, 0.05, 0.0), head=(0.15, 0.0, 0.0),
                 uarmL=(-0.3, 0.1, 0.3), farmL=(-0.7, 0, 0), uarmR=(0.05, 0, -0.25), farmR=(-0.5, 0, 0)))
    put(R, 19, P(READY, hips={'loc': (-0.03, -0.045, -0.06), 'rot': (0.02, -0.12, -0.04)}, chest=(-0.02, 0.1, 0.03), head=(-0.06, -0.02, -0.02)))
    put(R, 27, READY)
    ready_feet(R, 0)
    R.foot('L', 27, **FEET['L'])
    fr = FEET['R']
    R.foot('R', 2, **fr)
    R.foot('R', 3, fr['G'], yaw=fr['yaw'], pitch=0.25)
    R.foot('R', 6, (-0.11, 0.07, -0.19), yaw=-0.35, pitch=0.15, lift=0.08)
    R.foot('R', 8, (-0.12, 0.07, -0.28), yaw=-0.3, pitch=-0.12, lift=0.03)
    R.foot('R', 9, (-0.12, 0.07, -0.28), yaw=-0.3, pitch=-0.12)
    for f in (11, 16):
        R.foot('R', f, (-0.12, 0.07, -0.28), yaw=-0.3)
    R.foot('R', 19, (-0.11, 0.07, -0.2), yaw=-0.35, pitch=0.2, lift=0.05)
    R.foot('R', 21, fr['G'], yaw=fr['yaw'], pitch=-0.06, lift=0.025)
    R.foot('R', 22, fr['G'], yaw=fr['yaw'], pitch=-0.06)
    R.foot('R', 24, **fr)
    R.foot('R', 27, **fr)
    return dict(f0=0, f1=27, loop=False)


def cast(R):
    put(R, 0, READY)
    Gt = P(READY, hips={'loc': (-0.01, -0.07, -0.02), 'rot': (0.12, -0.05, -0.02)}, spine=(0.12, 0, 0), chest=(0.18, 0.05, 0), neck=(0.1, 0, 0), head=(0.2, 0, 0),
           uarmL=(-0.5, 0, 0.12), farmL=(-1.6, 0, 0), handL=(0.3, 0.3, 0), uarmR=(-0.5, 0, -0.12), farmR=(-1.6, 0, 0), handR=(0.3, -0.3, 0),
           fing1L=(0, 0, -0.7), fing2L=(0, 0, -0.8), fing1R=(0, 0, 0.7), fing2R=(0, 0, 0.8))
    put(R, 8, Gt)
    put(R, 13, P(Gt, hips={'loc': (0.0, -0.03, 0.0), 'rot': (0.0, -0.05, 0.0)}, spine=(0.0, 0, 0), chest=(-0.05, 0.0, 0), neck=(0, 0, 0), head=(-0.15, 0, 0),
                 uarmL=(-0.9, 0, 1.3), farmL=(-0.4, 0, 0), uarmR=(-0.9, 0, -1.3), farmR=(-0.4, 0, 0)))
    Pk = P(READY, hips={'loc': (0.0, 0.02, 0.0), 'rot': (-0.06, 0.0, 0.0)}, spine=(-0.08, 0, 0), chest=(-0.18, 0, 0), neck=(-0.1, 0, 0), head=(-0.4, 0, 0),
           uarmL=(-2.7, 0, 0.45), farmL=(-0.25, 0, 0), handL=(0.5, 0, 0), uarmR=(-2.7, 0, -0.45), farmR=(-0.25, 0, 0), handR=(0.5, 0, 0),
           fing1L=(0, 0, 0.1), fing2L=(0, 0, 0.1), fing1R=(0, 0, -0.1), fing2R=(0, 0, -0.1))
    put(R, 19, Pk)
    put(R, 23, P(Pk, hips={'loc': (0.0, 0.025, -0.005), 'rot': (-0.07, 0.03, 0.0)}, uarmL=(-2.85, 0, 0.4), uarmR=(-2.85, 0, -0.4), head=(-0.45, 0, 0)))
    Th = P(READY, hips={'loc': (0.0, -0.06, 0.07), 'rot': (0.1, -0.08, 0.0)}, spine=(0.08, 0, 0), chest=(0.14, 0.08, 0), neck=(0, 0, 0), head=(0.0, 0, 0),
           uarmL=(-1.45, 0.15, 0.22), farmL=(-0.08, 0, 0), handL=(1.0, 0, 0), uarmR=(-1.45, -0.15, -0.22), farmR=(-0.08, 0, 0), handR=(1.0, 0, 0),
           fing1L=(0, 0, 0.05), fing2L=(0, 0, 0.05), fing1R=(0, 0, -0.05), fing2R=(0, 0, -0.05))
    put(R, 27, Th)
    put(R, 31, P(Th, hips={'loc': (0.0, -0.07, 0.09), 'rot': (0.12, -0.08, 0.0)}, chest=(0.18, 0.08, 0), uarmL=(-1.52, 0.15, 0.2), uarmR=(-1.52, -0.15, -0.2)))
    put(R, 38, P(Th, hips={'loc': (0.0, -0.055, 0.06), 'rot': (0.08, -0.08, 0.0)}, uarmL=(-1.35, 0.15, 0.22), uarmR=(-1.35, -0.15, -0.22), handL=(0.8, 0, 0), handR=(0.8, 0, 0)))
    put(R, 45, P(READY, uarmL=(-0.6, 0.2, 0.3), farmL=(-1.0, 0, 0), uarmR=(-0.1, 0, -0.2), farmR=(-0.5, 0, 0)))
    put(R, 51, READY)
    ready_feet(R, 0)
    for s in 'LR':
        fs = FEET[s]
        for f, p in ((13, 0.0), (19, 0.33), (23, 0.36), (26, 0.0), (51, 0.0)):
            R.foot(s, f, fs['G'], yaw=fs['yaw'], pitch=p)
    return dict(f0=0, f1=51, loop=False)


CLIPS = {'idle': idle, 'walk': walk, 'run': run, 'throw': throw, 'hit': hit, 'cast': cast}
out = []
for name, fn in CLIPS.items():
    if ONLY and name not in ONLY:
        continue
    R = Rig(RIG, TAILS)
    info = fn(R)
    f0, f1 = info['f0'], info['f1']
    loop = info['loop']
    L = f1 - f0
    pre = 2 * L if loop else 12  # loops: two cycles of pre-roll so the springs reach their steady swing
    for b, k, d, m in SEC:
        R.dynamics(b, k=k, damp=d, mass=m)
    a, b = f0 - pre + 100, f1 + 100  # shift into positive frames
    act = R.ob.animation_data.action
    for fc in act.fcurves:  # move the authored keys so frame f0 sits at a+pre
        for kp in fc.keyframe_points:
            kp.co.x += 100
            kp.handle_left.x += 100
            kp.handle_right.x += 100
    R.bake(a, b)
    err = R.ik_error(f0 + 100, f1 + 100)
    rot, pos = R.sample(f0 + 100, f1 + 100)
    ex = {'loop': loop, 'fps': FPS}
    for k in ('stride', 'events'):
        if k in info:
            ex[k] = info[k]
    out.append({'name': name, 'rot': rot, 'pos': pos, 'extras': ex})
    print('CLIP %s frames %d ik-gap %.4f' % (name, L + 1, err))
    if BLEND and name == (ONLY or list(CLIPS))[-1]:
        bpy.ops.wm.save_as_mainfile(filepath=BLEND)
n = write_glb(OUT, R, out, meta={'rig': R.J['id'], 'hipsY': R.by['hips']['head'][1], 'rigScale': R.J['rigScale']})
print('WROTE', OUT, n, 'bytes')
