# Isaac's clips (Lerfolese animation pipeline). Key poses in the game's joint convention (three.js local Euler XYZ, rig
# units, +z = the way he faces), feet on IK with heel / ball roll, hair and coat on rigid-body springs, baked + exported.
#   /opt/blender/blender -b -P tools/blender/anim/isaac.py -- <rig.json> <out.glb> [clip,clip] [--blend out.blend]
# Clips: idle (4 s loop), walk (loop, stride-locked), run (loop), throw (release 0.6 s), hit, cast, and the battle acts
# hurl (release 0.85), spin (flick 0.78), gravity (slam 0.72), timestop (snap 0.95), grab (snatch 0.3), eat (bite 0.6),
# think, cheer, die (held), dodge (to his left; mirrored at runtime for the right). Event times match professor.js.
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from mathutils import Vector
from animkit import rot3
from clipkit import put, P, lerpP, mirror, gait, run as bake_all, add, step, plant

TAILS = {'hips': 'spine', 'head': (0, 0.16, 0.01), 'footL': (0, -0.06, 0.13), 'footR': (0, -0.06, 0.13), 'hair': (0, -0.2, -0.07), 'coat': (0, -0.46, -0.05)}
SEC = [('hair', 34.0, 0.9, 0.12), ('coat', 22.0, 1.2, 0.3)]  # bone, spring stiffness, damping, bob mass
TAU = math.pi * 2
REST_Y = 0.94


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
    gait(R, T, S, D, zc=-0.07, lift=lambda u: 0.1 * math.sin(math.pi * u ** 0.8) ** 1.3,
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
    gait(R, T, S, D, zc=-0.06, lift=lambda u: 0.27 * math.sin(math.pi * u ** 0.85) ** 0.9 + 0.06 * math.sin(math.pi * min(1, u * 2.2)),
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




# ================================================================== the remaining battle acts
FL, FR = FEET['L'], FEET['R']


def hurl(R):
    """two-handed heave of something heavy: scoop low, lift it overhead and arch back, step in, heave (release 0.85)"""
    put(R, 0, READY)
    Sq = P(READY, hips={'loc': (0.0, -0.1, -0.02), 'rot': (0.18, -0.04, 0.0)}, spine=(0.14, 0.02, 0), chest=(0.18, 0.04, 0), neck=(-0.08, 0, 0), head=(-0.12, 0.0, 0),
           uarmL=(-0.7, 0.0, 0.18), farmL=(-0.55, 0, 0), handL=(0.3, 0, 0), uarmR=(-0.7, 0.0, -0.18), farmR=(-0.55, 0, 0), handR=(0.3, 0, 0),
           fing1L=(0, 0, -0.6), fing2L=(0, 0, -0.7), fing1R=(0, 0, 0.6), fing2R=(0, 0, 0.7))
    put(R, 5, lerpP(READY, Sq, 0.6))
    Lo = P(Sq, hips={'loc': (0.0, -0.17, -0.04), 'rot': (0.28, 0.0, 0.0)}, spine=(0.22, 0, 0), chest=(0.22, 0, 0), head=(-0.22, 0, 0),
           uarmL=(-0.95, 0.0, 0.12), farmL=(-0.45, 0, 0), uarmR=(-0.95, 0.0, -0.12), farmR=(-0.45, 0, 0), fing1L=(0, 0, -1.0), fing2L=(0, 0, -1.1), fing1R=(0, 0, 1.0), fing2R=(0, 0, 1.1))
    put(R, 9, Lo)
    Up = P(Lo, hips={'loc': (-0.01, -0.06, -0.05), 'rot': (-0.02, 0.0, 0.0)}, spine=(-0.08, 0, 0), chest=(-0.18, 0, 0), neck=(-0.05, 0, 0), head=(-0.15, 0, 0),
           uarmL=(-2.55, 0.0, 0.22), farmL=(-0.95, 0, 0), handL=(0.45, 0, 0), uarmR=(-2.55, 0.0, -0.22), farmR=(-0.95, 0, 0), handR=(0.45, 0, 0))
    put(R, 15, Up)
    Bk = P(Up, hips={'loc': (-0.02, -0.04, -0.07), 'rot': (-0.1, 0.0, 0.02)}, spine=(-0.16, 0, 0), chest=(-0.3, 0, 0), neck=(-0.02, 0, 0), head=(-0.04, 0, 0),
           uarmL=(-2.95, 0.0, 0.2), farmL=(-1.55, 0, 0), handL=(0.55, 0, 0), uarmR=(-2.95, 0.0, -0.2), farmR=(-1.55, 0, 0), handR=(0.55, 0, 0))
    put(R, 20, Bk)
    put(R, 23, P(Bk, hips={'loc': (0.0, -0.07, 0.06), 'rot': (0.02, 0.0, 0.0)}, spine=(-0.08, 0, 0), chest=(-0.18, 0, 0), uarmL=(-2.85, 0.0, 0.2), farmL=(-1.2, 0, 0), uarmR=(-2.85, 0.0, -0.2), farmR=(-1.2, 0, 0)))
    Rel = P(Bk, hips={'loc': (0.0, -0.09, 0.14), 'rot': (0.2, 0.0, 0.0)}, spine=(0.2, 0, 0), chest=(0.32, 0, 0), neck=(0.0, 0, 0), head=(-0.05, 0, 0),
            uarmL=(-1.95, 0.0, 0.18), farmL=(-0.25, 0, 0), handL=(-0.3, 0, 0), uarmR=(-1.95, 0.0, -0.18), farmR=(-0.25, 0, 0), handR=(-0.3, 0, 0),
            fing1L=(0, 0, -0.1), fing2L=(0, 0, -0.1), fing1R=(0, 0, 0.1), fing2R=(0, 0, 0.1))
    put(R, 26, Rel)
    Fo = P(Rel, hips={'loc': (0.0, -0.11, 0.17), 'rot': (0.3, 0.0, 0.0)}, spine=(0.3, 0, 0), chest=(0.32, 0, 0), head=(0.05, 0, 0),
           uarmL=(-0.75, 0.0, 0.25), farmL=(-0.3, 0, 0), handL=(-0.1, 0, 0), uarmR=(-0.75, 0.0, -0.25), farmR=(-0.3, 0, 0), handR=(-0.1, 0, 0))
    put(R, 31, Fo)
    put(R, 37, P(READY, hips={'loc': (0.0, -0.07, 0.13), 'rot': (0.12, -0.05, 0.0)}, spine=(0.1, 0.03, 0), chest=(0.12, 0.05, 0), uarmL=(-0.45, 0.15, 0.3), farmL=(-0.8, 0, 0), uarmR=(-0.1, 0, -0.25), farmR=(-0.4, 0, 0)))
    put(R, 42, P(READY, hips={'loc': (-0.015, -0.04, 0.03), 'rot': (0.04, -0.09, -0.03)}))
    put(R, 48, READY)
    ready_feet(R, 0)
    plant(R, 'L', (9, 16), FL['G'], FL['yaw'])
    step(R, 'L', 16, 23, FL['G'], (0.11, 0.07, 0.36), FL['yaw'], 0.05, lift=0.1)
    plant(R, 'L', (31,), (0.11, 0.07, 0.36), 0.05)
    step(R, 'L', 35, 42, (0.11, 0.07, 0.36), FL['G'], 0.05, FL['yaw'], lift=0.06)
    R.foot('L', 48, **FL)
    g = R.fg['R']
    ballR = Vector(FR['G']) + rot3((0, FR['yaw'], 0)) @ (g['ball'] - g['ankle'])
    for f, y, p in ((18, -0.4, 0.0), (24, -0.3, 0.35), (28, -0.22, 0.65), (33, -0.25, 0.45), (40, -0.4, 0.0), (48, -0.4, 0.0)):
        R.foot('R', f, None, yaw=y, pitch=p, ball=ballR)
    R.foot('R', 0, **FR)
    plant(R, 'R', (9,), FR['G'], FR['yaw'])
    return dict(f0=0, f1=48, loop=False, events={'release': 0.85})


def spin(R):
    """the apple twirled on a raised fingertip, a showman's sway, a coil across the body, a sidearm flick (0.78)"""
    put(R, 0, READY)
    Up = P(READY, hips={'loc': (0.0, -0.03, 0.0), 'rot': (0.02, -0.18, 0.02)}, chest=(0.0, -0.12, 0.0), neck=(-0.04, 0, 0), head=(-0.08, -0.25, 0.08),
           uarmR=(-0.55, 0.15, -0.5), farmR=(-2.05, 0, 0), handR=(-0.35, 0.3, 0), fing1R=(0, 0, 0.0), fing2R=(0, 0, 0.0), thumbR=(0, 0, -0.5),
           uarmL=(-0.3, 0.1, 0.3), farmL=(-1.1, 0, 0), handL=(0.3, 0.3, 0))
    put(R, 6, Up)
    for f, s in ((10, 1), (14, -1), (18, 1)):  # the sway: two beats over the planted feet, the fingertip keeping time
        put(R, f, add(Up, hips={'loc': (0.018 * s, -0.008, 0), 'rot': (0, 0.03 * s, 0.035 * s)}, chest=(0.0, -0.04 * s, -0.03 * s), head=(0.04, 0.06 * s, -0.06 * s), uarmR=(0.06 * s, 0, 0.0), farmR=(0.05 * s, 0, 0)))
    Co = P(READY, hips={'loc': (-0.03, -0.06, -0.04), 'rot': (0.04, 0.22, 0.0)}, spine=(0.03, 0.12, 0), chest=(0.06, 0.38, 0.0), neck=(0, -0.2, 0), head=(0.0, -0.35, 0.0),
           uarmR=(-1.3, 0.0, 0.55), farmR=(-1.9, 0, 0), handR=(0.4, 0, 0.3), fing1R=(0, 0, 0.3), fing2R=(0, 0, 0.3),
           uarmL=(-0.4, 0.0, 0.45), farmL=(-0.6, 0, 0))
    put(R, 21, Co)
    Fl = P(Co, hips={'loc': (0.02, -0.075, 0.09), 'rot': (0.1, -0.3, 0.0)}, spine=(0.06, -0.12, 0), chest=(0.1, -0.35, 0.0), neck=(0, 0.15, 0), head=(-0.05, 0.25, 0.0),
           uarmR=(-1.5, 0.0, -0.4), farmR=(-0.25, 0, 0), handR=(-0.2, 0, -0.5), fing1R=(0, 0, -0.15), fing2R=(0, 0, -0.15), uarmL=(0.1, 0.0, 0.55), farmL=(-0.7, 0, 0))
    put(R, 24, Fl)
    put(R, 28, P(Fl, hips={'loc': (0.03, -0.08, 0.11), 'rot': (0.12, -0.42, 0.0)}, chest=(0.12, -0.45, 0.0), uarmR=(-1.15, 0.0, -1.15), farmR=(-0.4, 0, 0), handR=(0.1, 0, -0.2)))
    put(R, 34, P(READY, hips={'loc': (0.01, -0.05, 0.06), 'rot': (0.06, -0.25, -0.02)}, chest=(0.06, -0.15, 0.02), uarmR=(-0.3, 0, -0.5), farmR=(-0.6, 0, 0), head=(-0.05, 0.1, 0)))
    put(R, 43, READY)
    ready_feet(R, 0)
    plant(R, 'L', (16, 43), FL['G'], FL['yaw'])
    g = R.fg['R']
    ballR = Vector(FR['G']) + rot3((0, FR['yaw'], 0)) @ (g['ball'] - g['ankle'])
    for f, y, p in ((16, -0.4, 0.0), (21, -0.48, 0.12), (24, -0.25, 0.5), (28, -0.12, 0.7), (34, -0.3, 0.3), (40, -0.4, 0.0), (43, -0.4, 0.0)):
        R.foot('R', f, None, yaw=y, pitch=p, ball=ballR)
    return dict(f0=0, f1=43, loop=False, events={'release': 0.78})


def gravity(R):
    """a hand raised to the sky (the apple climbs over the foe), up on the toes, then the palm SLAMS down (0.72) with a
    stamp of the lead foot and a deep knee bend; the body rebounds and settles"""
    put(R, 0, READY)
    put(R, 4, P(READY, hips={'loc': (-0.01, -0.07, -0.01), 'rot': (0.06, -0.1, -0.02)}, chest=(0.06, 0.05, 0), uarmR=(0.35, 0, -0.25), farmR=(-0.3, 0, 0)))
    Hi = P(READY, hips={'loc': (0.0, 0.0, 0.0), 'rot': (-0.05, -0.05, 0.03)}, spine=(-0.06, 0, 0), chest=(-0.2, 0.0, 0.05), neck=(-0.15, 0, 0), head=(-0.42, 0.0, 0.0),
           uarmR=(-3.0, 0.05, -0.18), farmR=(-0.15, 0, 0), handR=(-0.55, 0, 0), fing1R=(0, 0, -0.25), fing2R=(0, 0, -0.2), thumbR=(0, 0, 0.4),
           uarmL=(-0.35, 0.0, 0.7), farmL=(-0.45, 0, 0), handL=(0.2, 0, 0))
    put(R, 12, Hi)
    put(R, 18, P(Hi, hips={'loc': (0.0, 0.012, -0.01), 'rot': (-0.08, -0.05, 0.03)}, chest=(-0.26, 0.0, 0.05), uarmR=(-3.08, 0.05, -0.12), handR=(-0.7, 0, 0), fing1R=(0, 0, 0.9), fing2R=(0, 0, 1.0), thumbR=(0, 0, -0.6)))
    put(R, 20, P(Hi, hips={'loc': (0.0, 0.0, 0.02), 'rot': (0.0, -0.05, 0.0)}, chest=(-0.05, 0.0, 0.0), uarmR=(-2.3, 0.0, -0.15), farmR=(-0.2, 0, 0), handR=(0.2, 0, 0)))
    Sl = P(READY, hips={'loc': (0.0, -0.2, 0.06), 'rot': (0.3, -0.05, 0.0)}, spine=(0.18, 0, 0), chest=(0.32, 0.0, 0.0), neck=(0.08, 0, 0), head=(0.12, 0.0, 0.0),
           uarmR=(-0.85, 0.0, -0.18), farmR=(-0.25, 0, 0), handR=(0.95, 0, 0), fing1R=(0, 0, -0.1), fing2R=(0, 0, -0.1), thumbR=(0, 0, 0.3),
           uarmL=(0.35, 0.0, 0.95), farmL=(-0.4, 0, 0), handL=(-0.3, 0, 0))
    put(R, 22, Sl)
    put(R, 25, P(Sl, hips={'loc': (0.0, -0.23, 0.07), 'rot': (0.33, -0.05, 0.0)}, chest=(0.36, 0, 0), uarmR=(-0.75, 0.0, -0.18)))
    put(R, 29, P(Sl, hips={'loc': (0.0, -0.17, 0.05), 'rot': (0.24, -0.05, 0.0)}, chest=(0.26, 0, 0), head=(0.0, 0, 0)))
    put(R, 35, P(READY, hips={'loc': (-0.01, -0.07, 0.03), 'rot': (0.1, -0.08, -0.02)}, chest=(0.12, 0.06, 0), uarmR=(-0.25, 0, -0.25), farmR=(-0.5, 0, 0), uarmL=(-0.3, 0.1, 0.5), farmL=(-0.8, 0, 0)))
    put(R, 45, READY)
    ready_feet(R, 0)
    for s in 'LR':  # up on the balls of both feet for the raise
        F = FEET[s]
        for f, p in ((6, 0.0), (12, 0.38), (18, 0.45)):
            R.foot(s, f, F['G'], yaw=F['yaw'], pitch=p)
    R.foot('L', 20, (0.105, 0.07, 0.14), yaw=0.12, pitch=0.2, lift=0.09)
    R.foot('L', 21, (0.11, 0.07, 0.16), yaw=0.1, pitch=-0.05, lift=0.02)
    plant(R, 'L', (22, 39), (0.11, 0.07, 0.16), 0.1)
    step(R, 'L', 39, 44, (0.11, 0.07, 0.16), FL['G'], 0.1, FL['yaw'], lift=0.04)
    R.foot('L', 45, **FL)
    R.foot('R', 21, FR['G'], yaw=FR['yaw'], pitch=0.1)
    plant(R, 'R', (22, 45), FR['G'], FR['yaw'])
    return dict(f0=0, f1=45, loop=False, events={'slam': 0.72})


def timestop(R):
    """the left palm THRUST out, feet set wide; the world freezes and he holds it, braced; a click of the right
    fingers (0.95) lets time go, the arm comes down"""
    put(R, 0, READY)
    Co = P(READY, hips={'loc': (-0.02, -0.06, -0.03), 'rot': (0.04, 0.12, 0.0)}, chest=(0.02, 0.28, 0.0), head=(-0.04, -0.2, 0),
           uarmL=(-0.55, 0.0, 0.55), farmL=(-2.1, 0, 0), handL=(0.6, 0, 0), uarmR=(-0.25, 0, -0.35), farmR=(-0.9, 0, 0))
    put(R, 4, Co)
    Th = P(READY, hips={'loc': (0.03, -0.1, 0.07), 'rot': (0.08, -0.25, 0.02)}, spine=(0.04, -0.08, 0), chest=(0.08, -0.28, 0.02), neck=(0, 0.12, 0), head=(-0.02, 0.22, 0),
           uarmL=(-1.5, 0.15, 0.08), farmL=(-0.04, 0, 0), handL=(1.05, 0, 0), fing1L=(0, 0, 0.12), fing2L=(0, 0, 0.1), thumbL=(0, 0, 0.3),
           uarmR=(-0.6, 0.1, -0.45), farmR=(-1.85, 0, 0), handR=(0.15, 0, 0), fing1R=(0, 0, 0.4), fing2R=(0, 0, 0.5))
    put(R, 8, Th)
    put(R, 10, add(Th, hips={'loc': (0, -0.01, 0.015)}, uarmL=(-0.06, 0, 0), handL=(0.06, 0, 0), chest=(0.03, -0.03, 0)))
    put(R, 13, add(Th, hips={'loc': (0, 0.006, -0.01)}, chest=(-0.03, 0.0, 0), head=(-0.03, 0, 0)))
    put(R, 22, add(Th, hips={'loc': (0, -0.005, 0.005)}, uarmL=(-0.03, 0, 0), chest=(0.01, 0, 0)))
    Pin = P(Th, uarmR=(-0.85, 0.15, -0.5), farmR=(-1.95, 0, 0), handR=(-0.15, 0, 0), fing1R=(0, 0, 0.9), fing2R=(0, 0, 1.0), thumbR=(0, 0, -0.7), head=(-0.06, 0.18, 0.0))
    put(R, 26, Pin)
    Sn = P(Pin, handR=(0.35, 0, 0), fing1R=(0, 0, -0.15), fing2R=(0, 0, -0.1), thumbR=(0, 0, 0.3), uarmR=(-0.8, 0.15, -0.55), head=(0.06, 0.18, 0.0), chest=(0.12, -0.28, 0.02))
    put(R, 29, Sn)
    put(R, 33, P(Sn, uarmL=(-1.2, 0.15, 0.12), farmL=(-0.2, 0, 0), handL=(0.6, 0, 0), chest=(0.06, -0.2, 0.02)))
    put(R, 41, P(READY, hips={'loc': (0.015, -0.06, 0.05), 'rot': (0.05, -0.18, -0.01)}, chest=(0.04, -0.06, 0.02), uarmL=(-0.6, 0.2, 0.35), farmL=(-0.9, 0, 0), uarmR=(-0.1, 0, -0.3), farmR=(-0.7, 0, 0)))
    put(R, 54, READY)
    ready_feet(R, 0)
    W = (0.2, 0.07, 0.25)
    step(R, 'L', 2, 7, FL['G'], W, FL['yaw'], 0.3, lift=0.07)
    plant(R, 'L', (37,), W, 0.3)
    step(R, 'L', 37, 45, W, FL['G'], 0.3, FL['yaw'], lift=0.05)
    R.foot('L', 54, **FL)
    Wr = (-0.17, 0.07, -0.16)
    R.foot('R', 3, **FR)
    step(R, 'R', 3, 8, FR['G'], Wr, FR['yaw'], -0.55, lift=0.035)
    plant(R, 'R', (40,), Wr, -0.55)
    step(R, 'R', 40, 47, Wr, FR['G'], -0.55, FR['yaw'], lift=0.03)
    R.foot('R', 54, **FR)
    return dict(f0=0, f1=54, loop=False, events={'snap': 0.95})


def grab(R):
    """a snatch out of the air: a coil, the right hand shoots out and closes on it (0.3), pulls it back to the chest"""
    put(R, 0, READY)
    put(R, 3, P(READY, hips={'loc': (-0.02, -0.06, -0.03), 'rot': (0.04, -0.2, -0.03)}, chest=(0.05, -0.18, 0.02), head=(0.02, 0.12, 0), uarmR=(0.2, 0, -0.3), farmR=(-0.8, 0, 0), handR=(0.3, 0, 0)))
    Sn = P(READY, hips={'loc': (0.0, -0.08, 0.11), 'rot': (0.14, 0.18, 0.0)}, spine=(0.08, 0.06, 0), chest=(0.18, 0.22, 0.0), neck=(0.0, -0.1, 0), head=(0.0, -0.14, 0),
           uarmR=(-1.75, 0.1, -0.12), farmR=(-0.08, 0, 0), handR=(0.15, 0, 0), fing1R=(0, 0, -0.1), fing2R=(0, 0, -0.1), thumbR=(0, 0, 0.3),
           uarmL=(0.25, 0.0, 0.45), farmL=(-0.7, 0, 0))
    put(R, 8, Sn)
    put(R, 10, P(Sn, fing1R=(0, 0, 1.3), fing2R=(0, 0, 1.4), thumbR=(0, 0, -0.7), uarmR=(-1.7, 0.1, -0.12)))
    Pu = P(READY, hips={'loc': (-0.01, -0.06, 0.04), 'rot': (0.04, -0.1, 0.0)}, chest=(0.02, -0.1, 0.0), head=(0.12, -0.1, 0.05),
           uarmR=(-0.55, 0.3, -0.35), farmR=(-2.05, 0, 0), handR=(0.35, 0, 0), fing1R=(0, 0, 1.3), fing2R=(0, 0, 1.4), thumbR=(0, 0, -0.7))
    put(R, 15, Pu)
    put(R, 20, P(Pu, head=(0.18, -0.2, 0.05), hips={'loc': (-0.015, -0.045, 0.02), 'rot': (0.04, -0.12, -0.02)}))
    put(R, 27, READY)
    ready_feet(R, 0)
    Fw = (0.11, 0.07, 0.27)
    step(R, 'L', 1, 7, FL['G'], Fw, FL['yaw'], 0.1, lift=0.06)
    plant(R, 'L', (15,), Fw, 0.1)
    step(R, 'L', 15, 22, Fw, FL['G'], 0.1, FL['yaw'], lift=0.04)
    R.foot('L', 27, **FL)
    g = R.fg['R']
    ballR = Vector(FR['G']) + rot3((0, FR['yaw'], 0)) @ (g['ball'] - g['ankle'])
    for f, y, p in ((0, -0.4, 0.0), (5, -0.4, 0.0), (9, -0.3, 0.35), (14, -0.35, 0.2), (19, -0.4, 0.0), (27, -0.4, 0.0)):
        R.foot('R', f, None, yaw=y, pitch=p, ball=ballR)
    return dict(f0=0, f1=27, loop=False, events={'snatch': 0.3})


def eat(R):
    """the apple brought up to the mouth, a bite (0.6) that tears off, chewing with relish, the arm comes down"""
    put(R, 0, READY)
    Up = P(READY, hips={'loc': (-0.01, -0.04, 0.0), 'rot': (0.04, -0.1, -0.03)}, spine=(0.04, 0.02, 0.02), chest=(0.06, 0.05, 0.02), neck=(0.02, 0, 0), head=(0.02, 0.05, 0.0),
           uarmR=(-1.57, 0.634, -0.065), farmR=(-1.853, 0, 0), handR=(0.2, 0, 0), fing1R=(0, 0, 0.9), fing2R=(0, 0, 1.0), thumbR=(0, 0, -0.5),
           uarmL=(-0.45, 0.2, 0.3), farmL=(-1.0, 0, 0))
    put(R, 10, Up)
    Bi = P(Up, neck=(0.06, 0, 0), head=(0.14, 0.05, 0.0), uarmR=(-1.467, 0.682, 0.071), farmR=(-2.063, 0, 0), chest=(0.08, 0.05, 0.02))
    put(R, 17, Bi)
    put(R, 19, P(Bi, head=(0.17, 0.06, 0.0)))
    Ch = P(Up, head=(0.0, 0.1, -0.04), neck=(0.0, 0, 0), uarmR=(-1.2, 0.5, -0.1), farmR=(-2.0, 0, 0), hips={'loc': (-0.015, -0.045, -0.01), 'rot': (0.02, -0.12, -0.04)})
    put(R, 23, Ch)
    for f, s in ((29, 1), (34, -1), (39, 1), (44, -1)):  # chewing: the head bobs with the jaw, a pleased little sway
        put(R, f, add(Ch, head=(0.035 * s, 0.03 * s, 0.0), chest=(-0.01 * s, 0, 0), hips={'loc': (0.004 * s, 0, 0)}))
    put(R, 50, P(Ch, head=(-0.08, 0.05, -0.02), chest=(-0.04, 0.05, 0.02), uarmR=(-0.9, 0.3, -0.15), farmR=(-1.6, 0, 0)))
    put(R, 56, P(READY, uarmR=(-0.3, 0.1, -0.25), farmR=(-0.9, 0, 0), fing1R=(0, 0, 0.8), fing2R=(0, 0, 0.9)))
    put(R, 63, READY)
    ready_feet(R, 0)
    ready_feet(R, 63)
    return dict(f0=0, f1=63, loop=False, events={'bite': 0.6})


def think(R):
    """a hand to the chin, the other arm folded under its elbow; the fingers tap, the head tilts and turns, a slow weight
    shift; then the hands drop"""
    put(R, 0, READY)
    Th = P(READY, hips={'loc': (0.0, -0.035, 0.0), 'rot': (0.02, -0.1, 0.03)}, spine=(0.03, 0.03, 0.0), chest=(0.05, 0.06, 0.0), neck=(0.02, 0.0, 0.03), head=(0.08, -0.12, 0.1),
           uarmR=(-1.314, 0.594, 0.473), farmR=(-2.228, 0, 0), handR=(0.25, 0, 0.1), fing1R=(0, 0, 0.7), fing2R=(0, 0, 0.9), thumbR=(0, 0, -0.2),
           uarmL=(-0.267, -1.183, 0.169), farmL=(-1.759, 0, 0), handL=(0.1, 0, 0), fing1L=(0, 0, -0.4), fing2L=(0, 0, -0.5))
    put(R, 11, Th)
    for f, s in ((19, 1), (25, -1), (31, 1), (37, -1)):  # the index taps the chin
        put(R, f, add(Th, fing1R=(0, 0, -0.35 if s > 0 else 0.0), head=(0.0, 0.03 * s, 0.0)))
    put(R, 46, add(Th, head=(-0.08, 0.28, -0.04), neck=(0, 0.06, 0), hips={'loc': (0.012, 0, 0), 'rot': (0, 0.04, -0.03)}, chest=(0, 0.04, 0.02)))
    put(R, 56, add(Th, head=(-0.1, 0.3, -0.04), neck=(0, 0.06, 0)))
    put(R, 62, P(READY, uarmR=(-0.4, 0.2, -0.1), farmR=(-1.2, 0, 0), uarmL=(-0.5, 0.0, 0.3), farmL=(-1.0, 0, 0), head=(-0.08, 0.1, 0.0)))
    put(R, 69, READY)
    ready_feet(R, 0)
    ready_feet(R, 69)
    return dict(f0=0, f1=69, loop=False)


def cheer(R):
    """victory: a dip, a spring up off the ground with the right fist punched at the sky, a light landing, a flourish"""
    put(R, 0, READY)
    Dp = P(READY, hips={'loc': (0.0, -0.13, 0.0), 'rot': (0.2, -0.05, 0.0)}, spine=(0.12, 0, 0), chest=(0.15, 0.05, 0), head=(0.1, 0, 0),
           uarmR=(0.4, 0, -0.2), farmR=(-1.4, 0, 0), handR=(0.3, 0, 0), fing1R=(0, 0, 1.4), fing2R=(0, 0, 1.5), thumbR=(0, 0, -0.8),
           uarmL=(0.3, 0, 0.3), farmL=(-0.9, 0, 0))
    put(R, 6, Dp)
    Ai = P(READY, hips={'loc': (0.0, 0.07, 0.03), 'rot': (-0.06, 0.0, 0.0)}, spine=(-0.06, 0, 0), chest=(-0.16, 0.0, 0.0), neck=(-0.1, 0, 0), head=(-0.3, 0.0, 0.05),
           uarmR=(-2.95, 0.0, -0.25), farmR=(-0.3, 0, 0), handR=(0.1, 0, 0), fing1R=(0, 0, 1.4), fing2R=(0, 0, 1.5), thumbR=(0, 0, -0.8),
           uarmL=(-0.2, 0, 0.95), farmL=(-0.5, 0, 0), handL=(0.0, 0, 0))
    put(R, 11, Ai)
    put(R, 14, P(Ai, hips={'loc': (0.0, 0.06, 0.035), 'rot': (-0.04, 0.0, 0.0)}, uarmR=(-3.05, 0.0, -0.2)))
    La = P(Ai, hips={'loc': (0.0, -0.11, 0.04), 'rot': (0.14, 0.0, 0.0)}, spine=(0.06, 0, 0), chest=(0.06, 0, 0), head=(-0.1, 0, 0), uarmR=(-2.7, 0.0, -0.3), farmR=(-0.6, 0, 0))
    put(R, 18, La)
    put(R, 22, P(La, hips={'loc': (0.0, -0.06, 0.035), 'rot': (0.06, -0.04, 0.0)}, uarmR=(-2.85, 0.0, -0.3), farmR=(-0.5, 0, 0), head=(-0.2, 0.1, 0.05)))
    put(R, 30, P(READY, hips={'loc': (-0.01, -0.04, 0.03), 'rot': (0.03, -0.1, -0.03)}, uarmR=(-1.2, 0.3, -0.6), farmR=(-1.6, 0, 0), handR=(0.3, 0, 0), head=(-0.12, 0.05, 0.0), chest=(-0.04, 0.12, 0.02)))
    put(R, 38, P(READY, uarmR=(-0.4, 0.1, -0.35), farmR=(-0.9, 0, 0), fing1R=(0, 0, 0.6), fing2R=(0, 0, 0.7), thumbR=(0, 0, -0.2)))
    put(R, 48, READY)
    for s in 'LR':  # dip, spring off the balls, airborne, land toe-heel, absorb
        F = FEET[s]
        R.foot(s, 0, **F)
        R.foot(s, 6, F['G'], yaw=F['yaw'])
        R.foot(s, 9, F['G'], yaw=F['yaw'], pitch=0.55)
        R.foot(s, 12, F['G'], yaw=F['yaw'], pitch=0.35, lift=0.07)
        R.foot(s, 15, F['G'], yaw=F['yaw'], pitch=0.3, lift=0.025)
        R.foot(s, 16, F['G'], yaw=F['yaw'], pitch=0.25)
        R.foot(s, 18, F['G'], yaw=F['yaw'])
        R.foot(s, 48, **F)
    return dict(f0=0, f1=48, loop=False)


def die(R):
    """struck down: the blow throws the head and arms back, a stagger step, the knees give, he topples onto his back,
    a bounce, and lies still (the last frame holds)"""
    put(R, 0, READY)
    Ht = P(READY, hips={'loc': (-0.01, -0.04, -0.05), 'rot': (-0.08, -0.15, -0.04)}, spine=(-0.15, 0.05, 0.03), chest=(-0.25, 0.15, 0.05), neck=(-0.12, 0, 0), head=(-0.4, 0.12, 0.1),
           uarmL=(-0.7, 0.2, 0.65), farmL=(-0.8, 0, 0), handL=(0.4, 0, 0), uarmR=(-0.5, -0.2, -0.8), farmR=(-0.7, 0, 0), handR=(0.4, 0, 0),
           fing1L=(0, 0, -0.1), fing2L=(0, 0, -0.1), fing1R=(0, 0, 0.1), fing2R=(0, 0, 0.1))
    put(R, 3, Ht)
    put(R, 8, P(Ht, hips={'loc': (-0.01, -0.09, -0.15), 'rot': (-0.04, -0.1, -0.02)}, spine=(-0.05, 0.03, 0.0), chest=(-0.08, 0.1, 0.03), head=(-0.05, 0.1, 0.05),
                uarmL=(-0.4, 0.1, 0.45), farmL=(-0.6, 0, 0), uarmR=(-0.3, 0.0, -0.5), farmR=(-0.5, 0, 0)))
    Kn = P(READY, hips={'loc': (0.0, -0.27, -0.2), 'rot': (0.08, -0.05, 0.05)}, spine=(0.1, 0.0, 0.05), chest=(0.12, 0.05, 0.05), neck=(0.15, 0, 0), head=(0.3, 0.1, 0.1),
           uarmL=(0.05, 0.0, 0.25), farmL=(-0.3, 0, 0), handL=(0.1, 0, 0), uarmR=(0.1, 0.0, -0.25), farmR=(-0.3, 0, 0), handR=(0.1, 0, 0),
           fing1L=(0, 0, -0.35), fing2L=(0, 0, -0.4), fing1R=(0, 0, 0.35), fing2R=(0, 0, 0.4))
    put(R, 14, Kn)
    Fa = P(Kn, hips={'loc': (0.0, -0.56, -0.38), 'rot': (-0.75, 0.0, 0.08)}, spine=(-0.05, 0.0, 0.03), chest=(-0.1, 0.0, 0.0), neck=(0.05, 0, 0), head=(0.25, 0.05, 0.0),
           uarmL=(-0.9, 0.0, 0.9), farmL=(-0.4, 0, 0), uarmR=(-0.8, 0.0, -0.85), farmR=(-0.4, 0, 0))
    put(R, 20, Fa)
    Gr = P(Fa, hips={'loc': (0.0, -0.81, -0.58), 'rot': (-1.48, 0.0, 0.06)}, spine=(-0.06, 0.0, 0.0), chest=(-0.06, 0.0, 0.0), neck=(-0.1, 0, 0), head=(-0.15, 0.0, 0.0),
           uarmL=(-0.35, 0.0, 1.25), farmL=(-0.25, 0, 0), handL=(0.0, 0, 0), uarmR=(-0.3, 0.0, -1.1), farmR=(-0.45, 0, 0), handR=(0.0, 0, 0))
    put(R, 26, Gr)
    put(R, 29, P(Gr, hips={'loc': (0.0, -0.77, -0.6), 'rot': (-1.4, 0.0, 0.06)}, head=(0.1, 0.1, 0.0), uarmL=(-0.5, 0.0, 1.15), uarmR=(-0.45, 0.0, -1.0), farmL=(-0.5, 0, 0), farmR=(-0.6, 0, 0)))
    End = P(Gr, hips={'loc': (0.0, -0.815, -0.6), 'rot': (-1.5, 0.05, 0.08)}, head=(-0.12, 0.55, 0.12), neck=(-0.05, 0.1, 0), uarmL=(-0.3, 0.0, 1.3), farmL=(-0.35, 0, 0), uarmR=(-0.2, 0.0, -1.05), farmR=(-0.7, 0, 0),
            fing1L=(0, 0, -0.5), fing2L=(0, 0, -0.6), fing1R=(0, 0, 0.6), fing2R=(0, 0, 0.7))
    put(R, 34, End)
    put(R, 41, add(End, fing1R=(0, 0, 0.35), handR=(0.15, 0, 0)))
    put(R, 50, End)
    ready_feet(R, 0)
    plant(R, 'L', (5, 14), FL['G'], FL['yaw'])
    step(R, 'R', 2, 8, FR['G'], (-0.11, 0.07, -0.33), FR['yaw'], -0.3, lift=0.07)
    plant(R, 'R', (14,), (-0.11, 0.07, -0.33), -0.3)
    # the legs fold, then slide out as he lands on his back; the feet end resting on their heels, toes up and turned out
    R.foot('L', 20, (0.12, 0.07, 0.05), yaw=0.3, pitch=-0.4)
    R.foot('R', 20, (-0.12, 0.07, -0.25), yaw=-0.4, pitch=-0.35)
    R.foot('L', 26, (0.14, 0.07, 0.12), yaw=0.55, pitch=-1.1)
    R.foot('R', 26, (-0.13, 0.07, 0.02), yaw=-0.6, pitch=-1.05)
    plant(R, 'L', (50,), (0.15, 0.07, 0.14), 0.6, -1.15)
    plant(R, 'R', (50,), (-0.14, 0.07, 0.05), -0.7, -1.1)
    return dict(f0=0, f1=50, loop=False, hold=True, pre=6)


def dodge(R):
    """a duck and side step to his LEFT (mirror for the right): push off, the lead foot steps wide, a deep crouch with the
    arms up, push back, step home. The body travels ~0.58 rig units (0.62 m) out and back."""
    put(R, 0, READY)
    Pu = P(READY, hips={'loc': (-0.04, -0.07, 0.0), 'rot': (0.05, -0.1, -0.1)}, chest=(0.05, 0.08, 0.12), head=(0.05, 0.0, 0.08), uarmL=(-0.7, 0, 0.5), farmL=(-1.4, 0, 0), uarmR=(-0.6, 0, -0.3), farmR=(-1.4, 0, 0))
    put(R, 2, Pu)
    Out = P(READY, hips={'loc': (0.5, -0.2, 0.02), 'rot': (0.15, -0.05, 0.16)}, spine=(0.1, 0.0, 0.1), chest=(0.18, 0.05, 0.15), neck=(0.0, 0, -0.1), head=(-0.05, -0.1, -0.2),
            uarmL=(-0.95, 0.0, 0.65), farmL=(-1.65, 0, 0), handL=(0.3, 0, 0), uarmR=(-1.0, 0.0, -0.35), farmR=(-1.75, 0, 0), handR=(0.3, 0, 0),
            fing1L=(0, 0, -0.6), fing2L=(0, 0, -0.7), fing1R=(0, 0, 0.6), fing2R=(0, 0, 0.7))
    put(R, 6, Out)
    put(R, 9, add(Out, hips={'loc': (0.05, -0.02, 0.0), 'rot': (0.02, 0, 0.02)}, chest=(0.02, 0, 0.03)))
    put(R, 13, add(Out, hips={'loc': (0.04, -0.01, 0.0)}))
    put(R, 18, P(Out, hips={'loc': (0.2, -0.12, 0.01), 'rot': (0.08, -0.08, -0.06)}, chest=(0.08, 0.06, -0.04), head=(0.0, -0.05, 0.05)))
    put(R, 23, P(READY, hips={'loc': (0.03, -0.06, 0.0), 'rot': (0.04, -0.12, -0.06)}, uarmL=(-0.75, 0.2, 0.4), farmL=(-1.2, 0, 0), uarmR=(-0.3, 0, -0.3), farmR=(-0.8, 0, 0)))
    put(R, 30, READY)
    Lw, Rw = (0.66, 0.07, 0.12), (0.3, 0.07, -0.08)
    R.foot('L', 0, **FL)
    step(R, 'L', 1, 6, FL['G'], Lw, FL['yaw'], 0.2, lift=0.06)
    plant(R, 'L', (16,), Lw, 0.2)
    step(R, 'L', 16, 24, Lw, FL['G'], 0.2, FL['yaw'], lift=0.05)
    R.foot('L', 30, **FL)
    R.foot('R', 0, **FR)
    step(R, 'R', 3, 8, FR['G'], Rw, FR['yaw'], -0.2, lift=0.04)
    plant(R, 'R', (17,), Rw, -0.2)
    step(R, 'R', 17, 25, Rw, FR['G'], -0.2, FR['yaw'], lift=0.04)
    R.foot('R', 30, **FR)
    return dict(f0=0, f1=30, loop=False, sec=[('hair', 70.0, 1.5, 0.12), ('coat', 30.0, 1.4, 0.3)])  # stiffer hair: the side lunge would fling the locks over


CLIPS = {'idle': idle, 'walk': walk, 'run': run, 'throw': throw, 'hit': hit, 'cast': cast,
         'hurl': hurl, 'spin': spin, 'gravity': gravity, 'timestop': timestop, 'grab': grab, 'eat': eat, 'think': think, 'cheer': cheer, 'die': die, 'dodge': dodge}
bake_all(CLIPS, TAILS, SEC)
