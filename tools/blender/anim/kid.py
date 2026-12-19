# Kid Isaac's clips (the prologue and its tutorial fight). Same 29-bone Limbo rig as the grown Isaac (rig units are
# identical; the kid is scaled 0.834 = 1.46 m), key poses in the game's convention, feet on IK with heel / ball roll,
# the right hand on IK where it must meet the world (the apple in the grass), the mop of hair on a rigid-body spring.
#   /opt/blender/blender -b -P tools/blender/anim/kid.py -- <rig_kid.json> <out/kid.glb> [clip,clip]
# Clips: idle (4 s loop), walk, run (loops, stride-locked), stop (the braking steps out of the run; root motion in
# extras.brake), grab (touch 0.5 s), throw (release 0.44 s = story.js THROW_RELEASE), point, alarm, think, hurt, cheer,
# present, eat (the tutorial's 'reach'), recline (the painting: scrubbed by the touch, 0 = limp hand, 1 = reaching).
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from mathutils import Vector
from animkit import rot3
from clipkit import put, P, lerpP, mirror, gait, run as bake_all, add, step, plant, arm_ik, hand, ik_weight, smooth

SC = 0.83389  # rig -> metres
TAU = math.pi * 2
TAILS = {'hips': 'spine', 'head': (0, 0.16, 0.01), 'footL': (0, -0.06, 0.13), 'footR': (0, -0.06, 0.13), 'hair': (0, 0.07, -0.05), 'coat': (0, -0.3, -0.05)}
SEC = []  # the mop and the neckerchief are the runtime's cloth / head hook: their motion comes from the body in game

# ------------------------------------------------------------------ an eleven-year-old's stance: weight on the right
# leg, the left hip dropped and its knee soft, shoulders loose, hands half curled
IDLE = {
    'hips': {'loc': (-0.025, -0.03, 0.0), 'rot': (0.02, 0.08, -0.04)},
    'spine': (0.01, -0.03, 0.025), 'chest': (-0.02, -0.05, 0.03), 'neck': (0.0, 0.0, -0.01), 'head': (-0.02, -0.04, 0.04),
    'uarmL': (-0.02, 0.1, 0.12), 'farmL': (-0.28, 0, 0), 'handL': (0.05, 0.2, 0.0), 'fing1L': (0, 0, -0.45), 'fing2L': (0, 0, -0.55), 'thumbL': (0, 0, 0.15),
    'uarmR': (0.03, -0.1, -0.09), 'farmR': (-0.22, 0, 0), 'handR': (0.05, -0.2, 0.0), 'fing1R': (0, 0, 0.42), 'fing2R': (0, 0, 0.52), 'thumbR': (0, 0, -0.15),
}
FEET = {'L': dict(G=(0.085, 0.07, 0.05), yaw=0.18), 'R': dict(G=(-0.08, 0.07, -0.02), yaw=-0.12)}
FL, FR = FEET['L'], FEET['R']


def idle_feet(R, f, **over):
    for s in 'LR':
        a = dict(FEET[s])
        a.update(over.get(s, {}))
        R.foot(s, f, **a)


def idle(R):
    T = 120
    A = IDLE
    B = P(IDLE, hips={'loc': (0.02, -0.035, 0.0), 'rot': (0.02, -0.04, 0.04)}, spine=(0.01, 0.02, -0.02), chest=(-0.02, 0.04, -0.03), head=(-0.04, 0.12, -0.04))
    put(R, 0, A)
    put(R, 22, add(A, head=(0.04, 0.25, 0.02), neck=(0, 0.05, 0)))  # a glance off to the side
    put(R, 34, add(A, head=(0.03, 0.22, 0.02), neck=(0, 0.05, 0)))
    put(R, 46, lerpP(A, B, 0.5))
    put(R, 56, B)
    put(R, 70, add(B, hips={'loc': (0.0, 0.012, 0.0)}, head=(-0.08, -0.1, 0.0)))  # up on his toes for a look, then down
    put(R, 78, add(B, head=(-0.06, -0.12, 0.0)))
    put(R, 90, add(B, uarmR=(-0.12, 0, 0), farmR=(-0.35, 0, 0), fing1R=(0, 0, 0.3)))
    put(R, 104, lerpP(B, A, 0.6))
    put(R, T, A)
    for f in range(0, T + 1, 4):  # the free hand fidgets: fingers rub, the wrist turns
        w = TAU * f / 40.0
        R.key(f, rot={'fing1L': (0, 0, -0.45 - 0.15 * math.sin(w)), 'fing2L': (0, 0, -0.55 - 0.2 * math.sin(w - 0.7)), 'handL': (0.05 + 0.06 * math.sin(w * 0.5), 0.2, 0.0)})
    idle_feet(R, 0)
    for s in 'LR':
        F = FEET[s]
        for f, p in ((62, 0.0), (68, 0.28), (74, 0.3), (80, 0.0)):
            R.foot(s, f, F['G'], yaw=F['yaw'], pitch=p)
    idle_feet(R, T)
    return dict(f0=0, f1=T, loop=True, fps=15)


def walk(R):
    """a brisk, bouncy boy's walk (~1.45 m/s): arms swinging freely from the shoulder, a little head bob"""
    T, S, D = 26, 1.5, 0.58
    C = {'hips': {'loc': (0, -0.08, 0), 'rot': (0.04, -0.12, 0.0)}, 'spine': (0.03, 0.03, 0), 'chest': (0.04, 0.13, 0.0), 'neck': (-0.02, 0, 0), 'head': (-0.03, -0.03, 0),
         'uarmL': (0.42, 0, 0.08), 'farmL': (-0.2, 0, 0), 'handL': (-0.1, 0, 0), 'uarmR': (-0.5, 0, -0.08), 'farmR': (-0.45, 0, 0), 'handR': (0.12, 0, 0),
         'fing1L': (0, 0, -0.45), 'fing2L': (0, 0, -0.55), 'fing1R': (0, 0, 0.45), 'fing2R': (0, 0, 0.55)}
    Dn = P(C, hips={'loc': (0.014, -0.095, 0), 'rot': (0.06, -0.08, 0.05)}, chest=(0.06, 0.1, -0.03), head=(0.0, -0.01, 0.01),
           uarmL=(0.46, 0, 0.08), farmL=(-0.25, 0, 0), uarmR=(-0.55, 0, -0.08), farmR=(-0.6, 0, 0), handR=(0.2, 0, 0))
    Ps = P(C, hips={'loc': (0.026, -0.06, 0), 'rot': (0.03, 0.0, 0.045)}, chest=(0.04, 0.0, -0.03), head=(-0.04, 0.0, 0.0),
           uarmL=(0.05, 0, 0.07), farmL=(-0.32, 0, 0), uarmR=(-0.05, 0, -0.07), farmR=(-0.38, 0, 0), handR=(0.0, 0, 0), handL=(0.0, 0, 0))
    Up = P(C, hips={'loc': (0.02, -0.045, 0), 'rot': (0.02, 0.06, 0.02)}, chest=(0.03, -0.07, -0.01), head=(-0.05, 0.01, 0.0),
           uarmL=(-0.25, 0, 0.07), farmL=(-0.45, 0, 0), uarmR=(0.25, 0, -0.07), farmR=(-0.25, 0, 0), handL=(0.1, 0, 0), handR=(-0.08, 0, 0))
    gait(R, T, S, D, zc=-0.06, lift=lambda u: 0.11 * math.sin(math.pi * u ** 0.8) ** 1.3,
         pitch=(-0.34, 0.12, 0.36, 0.66, 0.05), keys=[(0, C), (3.5, Dn), (7.5, Ps), (10.5, Up)], xw=0.072, toe=0.08)
    return dict(f0=0, f1=T, loop=True, stride=S)


RUN_C = {'hips': {'loc': (0, -0.075, 0.0), 'rot': (0.2, -0.16, 0.0)}, 'spine': (0.07, 0.05, 0), 'chest': (0.06, 0.22, 0.0), 'neck': (-0.1, 0, 0), 'head': (-0.14, -0.07, 0),
         'uarmL': (0.62, 0, 0.18), 'farmL': (-1.2, 0, 0), 'handL': (0.1, 0, 0), 'uarmR': (-0.85, 0, -0.16), 'farmR': (-1.75, 0, 0), 'handR': (0.15, 0, 0),
         'fing1L': (0, 0, -0.9), 'fing2L': (0, 0, -1.0), 'fing1R': (0, 0, 0.9), 'fing2R': (0, 0, 1.0)}


def run(R):
    """an excited boy's sprint (~3.3 m/s): a strong forward lean, elbows flaring as the arms pump, long flight"""
    T, S, D = 16, 2.16, 0.33
    C = RUN_C
    Mid = P(C, hips={'loc': (0.016, -0.11, 0.0), 'rot': (0.23, -0.05, 0.06)}, chest=(0.1, 0.08, -0.04), head=(-0.15, -0.02, 0.01),
            uarmL=(0.3, 0, 0.18), farmL=(-1.45, 0, 0), uarmR=(-0.45, 0, -0.16), farmR=(-1.6, 0, 0))
    To = P(C, hips={'loc': (0.01, -0.06, 0.0), 'rot': (0.21, 0.05, 0.03)}, chest=(0.07, -0.08, -0.02), head=(-0.12, 0.03, 0.0),
           uarmL=(-0.25, 0, 0.16), farmL=(-1.55, 0, 0), uarmR=(0.3, 0, -0.18), farmR=(-1.3, 0, 0))
    Fl = P(C, hips={'loc': (0.006, -0.025, 0.0), 'rot': (0.19, 0.13, 0.02)}, chest=(0.05, -0.16, -0.01), head=(-0.1, 0.05, 0.0),
           uarmL=(-0.55, 0, 0.16), farmL=(-1.6, 0, 0), uarmR=(0.58, 0, -0.18), farmR=(-1.15, 0, 0))
    gait(R, T, S, D, zc=-0.05, lift=lambda u: 0.3 * math.sin(math.pi * u ** 0.85) ** 0.9 + 0.07 * math.sin(math.pi * min(1, u * 2.2)),
         pitch=(-0.14, 0.08, 0.16, 0.8, 0.6), keys=[(0, C), (2.5, Mid), (5, To), (6.5, Fl)], xw=0.055, toe=0.04)
    return dict(f0=0, f1=T, loop=True, stride=S)


BRAKE_D, BRAKE_F = 1.2, 18  # rig units, frames: the root decelerates from the run speed (2 D / T = 4.0 rig/s = 3.3 m/s)


def brake_s(f):
    u = min(1.0, max(0.0, f / BRAKE_F))
    return BRAKE_D * (1 - (1 - u) ** 2)


def stop(R):
    """the skid to a halt from the run: the left heel plants and brakes, the body sits back, the right foot reaches out
    ahead and digs in, the left comes up beside it; arms fly forward for balance, the torso rocks over and settles.
    Authored in the moving root frame (the root covers BRAKE_D on s(t) = D(1-(1-t/T)^2), played back by the runtime):
    each planted foot sits at a fixed WORLD spot, so in the root frame it slides back by exactly s(f)."""
    T = 40
    put(R, 0, RUN_C)
    Br = P(IDLE, hips={'loc': (0.0, -0.12, -0.03), 'rot': (-0.06, -0.08, 0.02)}, spine=(-0.12, 0.0, 0), chest=(-0.16, 0.06, 0.0), neck=(0.05, 0, 0), head=(0.12, 0.0, 0.0),
           uarmL=(-0.9, 0.0, 0.35), farmL=(-0.7, 0, 0), handL=(-0.2, 0, 0), uarmR=(-1.0, 0.0, -0.35), farmR=(-0.6, 0, 0), handR=(-0.2, 0, 0),
           fing1L=(0, 0, -0.2), fing2L=(0, 0, -0.2), fing1R=(0, 0, 0.2), fing2R=(0, 0, 0.2))
    put(R, 4, Br)
    put(R, 9, P(Br, hips={'loc': (0.0, -0.15, -0.045), 'rot': (-0.04, 0.0, 0.0)}, spine=(-0.08, 0, 0), chest=(-0.1, 0.0, 0.0), uarmL=(-1.2, 0.0, 0.3), uarmR=(-1.25, 0.0, -0.3), farmL=(-0.5, 0, 0), farmR=(-0.5, 0, 0)))
    Ov = P(IDLE, hips={'loc': (-0.01, -0.065, 0.05), 'rot': (0.12, 0.0, 0.0)}, spine=(0.12, 0, 0), chest=(0.16, 0.0, 0.0), neck=(-0.05, 0, 0), head=(-0.12, 0.0, 0.0),
           uarmL=(-0.75, 0.0, 0.25), farmL=(-0.5, 0, 0), uarmR=(-0.8, 0.0, -0.25), farmR=(-0.5, 0, 0))
    put(R, 17, Ov)
    put(R, 22, P(IDLE, hips={'loc': (-0.02, -0.045, 0.02), 'rot': (0.05, 0.04, -0.02)}, chest=(0.04, 0.0, 0.0), uarmL=(-0.2, 0.0, 0.18), uarmR=(-0.25, 0.0, -0.15), farmL=(-0.35, 0, 0), farmR=(-0.35, 0, 0), head=(-0.04, 0, 0)))
    put(R, 28, add(IDLE, hips={'loc': (0.0, -0.01, -0.01)}, chest=(-0.03, 0, 0), uarmL=(0.08, 0, 0), uarmR=(0.08, 0, 0)))
    put(R, T, IDLE)

    def fw(s_, f, zw, x, yaw=0.0, pitch=0.0, lift=0.0):  # a foot key at a WORLD z (root frame = world - s(f))
        R.foot(s_, f, (x, 0.07, zw - brake_s(f)), yaw=yaw, pitch=pitch, lift=lift)
    zL1 = 0.30  # the left heel lands where the run put it
    for f, p in ((0, -0.14), (1, -0.25), (3, -0.12), (5, 0.0)):
        fw('L', f, zL1, 0.065, yaw=0.04, pitch=p)
    fw('L', 8, zL1, 0.065, yaw=0.04, pitch=0.3)
    fw('L', 10, zL1 + 0.4, 0.075, yaw=0.12, pitch=0.2, lift=0.1)
    fw('L', 12, BRAKE_D, 0.085, yaw=0.18, pitch=-0.15, lift=0.03)
    for f in (13.5, 40):
        fw('L', f, BRAKE_D + 0.05, 0.085, yaw=0.18)
    # the right foot: in swing behind at the start, reaches out ahead and digs in heel-first (the main brake)
    fw('R', 0, -0.28, -0.055, yaw=-0.04, pitch=0.6, lift=0.22)
    fw('R', 3, 0.35, -0.06, yaw=-0.06, pitch=0.2, lift=0.2)
    fw('R', 6, 0.95, -0.075, yaw=-0.08, pitch=-0.4, lift=0.05)
    for f, p in ((7, -0.35), (9, -0.12), (12, 0.0), (24, 0.0)):
        fw('R', f, BRAKE_D - 0.1, -0.08, yaw=-0.1, pitch=p)
    fw('R', 26.5, BRAKE_D - 0.06, -0.08, yaw=-0.11, pitch=0.15, lift=0.025)
    for f in (29, 40):
        fw('R', f, BRAKE_D - 0.02, -0.08, yaw=-0.12)
    return dict(f0=0, f1=T, loop=False, brake={'dist': BRAKE_D, 't': BRAKE_F / 30.0}, pre=8)


def grab(R):
    """picking an apple out of the grass ~0.4 m ahead: a step in, a crouching bend, the right hand closes on it (0.5 s),
    then he straightens up with it, holding it before his chest to look at it"""
    arm_ik(R, 'R', influence=0.0)
    put(R, 0, IDLE)
    Bd = P(IDLE, hips={'loc': (0.0, -0.2, 0.06), 'rot': (0.32, 0.02, 0.0)}, spine=(0.22, 0.0, 0), chest=(0.22, 0.0, 0.0), neck=(0.05, 0, 0), head=(0.12, 0.05, 0.0),
           uarmL=(-0.3, 0.0, 0.35), farmL=(-0.5, 0, 0), handL=(0.1, 0, 0), uarmR=(-0.8, 0.0, -0.1), farmR=(-0.3, 0, 0), handR=(0.2, 0, 0),
           fing1R=(0, 0, 0.1), fing2R=(0, 0, 0.1), thumbR=(0, 0, 0.3))
    put(R, 6, lerpP(IDLE, Bd, 0.5))
    Lo = P(Bd, hips={'loc': (-0.01, -0.44, 0.14), 'rot': (0.55, 0.05, 0.0)}, spine=(0.36, 0.0, 0), chest=(0.3, 0.0, 0.0), neck=(-0.1, 0, 0), head=(0.05, 0.1, 0.0),
           uarmL=(-0.35, 0.0, 0.4), farmL=(-0.7, 0, 0), handL=(0.2, 0, 0))
    put(R, 12, Lo)
    put(R, 16, add(Lo, hips={'loc': (0, -0.01, 0.005)}))
    G = P(Lo, fing1R=(0, 0, 1.15), fing2R=(0, 0, 1.25), thumbR=(0, 0, -0.7))
    put(R, 18, G)
    Mi = P(IDLE, hips={'loc': (-0.01, -0.18, 0.08), 'rot': (0.25, 0.02, 0.0)}, spine=(0.15, 0, 0), chest=(0.12, 0.0, 0.0), neck=(0.05, 0, 0), head=(0.2, 0.1, 0.0),
           uarmR=(-0.4, 0.3, -0.2), farmR=(-1.6, 0, 0), handR=(0.2, 0, 0), fing1R=(0, 0, 1.15), fing2R=(0, 0, 1.25), thumbR=(0, 0, -0.7))
    put(R, 23, Mi)
    Ad = P(IDLE, hips={'loc': (-0.01, -0.035, 0.03), 'rot': (0.03, 0.05, -0.02)}, spine=(0.03, 0.0, 0.0), chest=(0.05, 0.0, 0.0), neck=(0.1, 0, 0), head=(0.25, 0.1, 0.0),
           uarmR=(-0.028, 0.44, -0.241), farmR=(-1.984, 0, 0), handR=(0.25, 0, 0.1), fing1R=(0, 0, 1.15), fing2R=(0, 0, 1.25), thumbR=(0, 0, -0.7))
    put(R, 28, Ad)
    put(R, 33, add(Ad, head=(-0.04, -0.04, 0.0), hips={'loc': (0, 0.004, 0)}))
    # the hand: FK until it nears the ground, then the IK target holds it on the apple
    ik_weight(R, 'R', 0, 0.0)
    ik_weight(R, 'R', 6, 0.0)
    ik_weight(R, 'R', 11, 1.0)
    ik_weight(R, 'R', 19, 1.0)
    ik_weight(R, 'R', 24, 0.0)
    for f, at, rt in ((6, (-0.1, 0.45, 0.4), (-0.6, 0.0, 0.0)), (11, (-0.095, 0.22, 0.47), (-0.35, 0.0, 0.0)), (15, (-0.09, 0.175, 0.46), (-0.3, 0.0, 0.05)),
                      (19, (-0.09, 0.19, 0.46), (-0.3, 0.0, 0.05)), (24, (-0.1, 0.6, 0.35), (-0.8, 0.0, 0.0))):
        hand(R, 'R', f, at, rt)
    idle_feet(R, 0)
    St = (0.1, 0.07, 0.3)
    step(R, 'L', 2, 9, FL['G'], St, FL['yaw'], 0.12, lift=0.05)
    plant(R, 'L', (21,), St, 0.12)
    step(R, 'L', 21, 29, St, FL['G'], 0.12, FL['yaw'], lift=0.04)
    R.foot('L', 33, **FL)
    g = R.fg['R']
    ballR = Vector(FR['G']) + rot3((0, FR['yaw'], 0)) @ (g['ball'] - g['ankle'])
    for f, p in ((0, 0.0), (6, 0.0), (11, 0.55), (19, 0.55), (25, 0.1), (28, 0.0), (33, 0.0)):
        R.foot('R', f, None, yaw=FR['yaw'], pitch=p, ball=ballR)
    return dict(f0=0, f1=33, loop=False, events={'touch': 0.5})


HOLD = P(IDLE, uarmR=(0.0, -0.05, -0.08), farmR=(-0.45, 0, 0), handR=(0.1, -0.2, 0.0), fing1R=(0, 0, 1.15), fing2R=(0, 0, 1.25), thumbR=(0, 0, -0.7))


def throw(R):
    """a boy's overhand throw at a target (release 0.44 s): weight back, the lead foot strides, the arm cocks behind
    the head, the hips open and the arm whips through, a follow-through across the body, the lead foot steps home"""
    put(R, 0, HOLD)
    Ga = P(HOLD, hips={'loc': (-0.03, -0.05, -0.04), 'rot': (0.0, -0.35, -0.05)}, spine=(0.0, -0.12, 0.02), chest=(-0.04, -0.38, 0.04), neck=(0, 0.25, 0), head=(0.05, 0.35, 0),
           uarmR=(0.6, 0.0, -0.3), farmR=(-0.5, 0, 0), handR=(0.3, 0, 0), uarmL=(-1.2, 0.0, 0.2), farmL=(-0.4, 0, 0), handL=(0.0, 0, 0), fing1L=(0, 0, -0.2), fing2L=(0, 0, -0.2))
    put(R, 4, Ga)
    Ck = P(Ga, hips={'loc': (-0.01, -0.07, 0.05), 'rot': (0.02, -0.3, -0.02)}, chest=(-0.02, -0.45, 0.05), uarmR=(-2.15, 0.0, -0.85), farmR=(-2.0, 0, 0), handR=(0.6, 0, 0),
           uarmL=(-1.35, 0.0, 0.3), farmL=(-0.5, 0, 0))
    put(R, 9, Ck)
    put(R, 11, P(Ck, hips={'loc': (0.0, -0.08, 0.1), 'rot': (0.08, 0.05, 0.0)}, spine=(0.04, 0.0, 0), chest=(0.06, -0.2, 0.0), uarmR=(-2.4, 0.0, -0.45), farmR=(-1.7, 0, 0), uarmL=(-0.8, 0.0, 0.5), farmL=(-1.2, 0, 0)))
    Rl = P(Ck, hips={'loc': (0.02, -0.085, 0.15), 'rot': (0.15, 0.4, -0.03)}, spine=(0.12, 0.15, 0), chest=(0.24, 0.35, 0.0), neck=(0, -0.25, 0), head=(0.0, -0.45, 0),
           uarmR=(-1.65, 0.0, -0.12), farmR=(-0.2, 0, 0), handR=(-0.6, 0, 0), uarmL=(-0.2, 0.0, 0.55), farmL=(-1.3, 0, 0), fing1R=(0, 0, 0.1), fing2R=(0, 0, 0.1), thumbR=(0, 0, 0.2))
    put(R, 13, Rl)
    Fo = P(Rl, hips={'loc': (0.03, -0.095, 0.17), 'rot': (0.22, 0.5, -0.05)}, spine=(0.18, 0.1, 0), chest=(0.32, 0.3, 0.05), neck=(-0.1, -0.25, 0), head=(-0.22, -0.38, 0),
           uarmR=(-0.45, 0.5, 0.6), farmR=(-0.7, 0, 0), handR=(-0.3, 0, 0), uarmL=(0.15, 0.0, 0.5), farmL=(-1.1, 0, 0))
    put(R, 17, Fo)
    put(R, 23, P(IDLE, hips={'loc': (0.01, -0.06, 0.12), 'rot': (0.08, 0.3, -0.02)}, chest=(0.1, 0.12, 0.0), head=(-0.08, -0.15, 0), uarmR=(-0.2, 0.2, 0.1), farmR=(-0.5, 0, 0), uarmL=(-0.3, 0.1, 0.3), farmL=(-0.8, 0, 0)))
    put(R, 29, P(IDLE, hips={'loc': (-0.01, -0.04, 0.02), 'rot': (0.03, 0.12, -0.03)}))
    put(R, 35, IDLE)
    idle_feet(R, 0)
    St = (0.1, 0.07, 0.32)
    step(R, 'L', 3, 10, FL['G'], St, FL['yaw'], 0.05, lift=0.1)
    plant(R, 'L', (22,), St, 0.05)
    step(R, 'L', 22, 30, St, FL['G'], 0.05, FL['yaw'], lift=0.05)
    R.foot('L', 35, **FL)
    g = R.fg['R']
    ballR = Vector(FR['G']) + rot3((0, FR['yaw'], 0)) @ (g['ball'] - g['ankle'])
    for f, y, p in ((0, FR['yaw'], 0.0), (9, -0.2, 0.0), (12, -0.05, 0.4), (16, 0.05, 0.8), (21, -0.02, 0.5), (27, -0.1, 0.05), (35, FR['yaw'], 0.0)):
        R.foot('R', f, None, yaw=y, pitch=p, ball=ballR)
    return dict(f0=0, f1=35, loop=False, events={'release': 0.44})


def point(R):
    """'Why do apples fall DOWN?': up on his toes pointing at the branches, then a jab down at the grass, a bounce"""
    put(R, 0, IDLE)
    Up = P(IDLE, hips={'loc': (0.0, 0.015, 0.01), 'rot': (-0.04, -0.1, 0.0)}, chest=(-0.12, -0.08, 0.0), neck=(-0.12, 0, 0), head=(-0.35, 0.1, 0.0),
           uarmR=(-2.75, 0.0, -0.25), farmR=(-0.12, 0, 0), handR=(-0.2, 0, 0), fing1R=(0, 0, -0.05), fing2R=(0, 0, 0.0), thumbR=(0, 0, 0.6),
           uarmL=(-0.2, 0.0, 0.25), farmL=(-0.6, 0, 0))
    put(R, 8, Up)
    put(R, 12, add(Up, uarmR=(-0.08, 0, 0), hips={'loc': (0, 0.008, 0)}))
    put(R, 22, add(Up, uarmR=(0.04, 0, 0)))
    Dn = P(IDLE, hips={'loc': (0.0, -0.09, 0.03), 'rot': (0.18, -0.05, 0.0)}, spine=(0.12, 0, 0), chest=(0.14, -0.05, 0.0), neck=(0.1, 0, 0), head=(0.3, 0.05, 0.0),
           uarmR=(-0.75, 0.0, -0.15), farmR=(-0.1, 0, 0), handR=(0.25, 0, 0), fing1R=(0, 0, -0.05), fing2R=(0, 0, 0.0), thumbR=(0, 0, 0.6),
           uarmL=(0.1, 0.0, 0.25), farmL=(-0.7, 0, 0))
    put(R, 30, Dn)
    put(R, 34, add(Dn, uarmR=(0.12, 0, 0), hips={'loc': (0, -0.015, 0)}))
    put(R, 38, add(Dn, uarmR=(-0.05, 0, 0)))
    put(R, 46, P(IDLE, head=(-0.1, 0.0, 0.05), chest=(-0.04, 0, 0), uarmR=(-0.6, 0.2, -0.3), farmR=(-1.2, 0, 0), handR=(0.2, 0, 0)))
    put(R, 60, IDLE)
    idle_feet(R, 0)
    for s in 'LR':
        F = FEET[s]
        for f, p in ((4, 0.0), (8, 0.35), (12, 0.42), (22, 0.38), (27, 0.0), (60, 0.0)):
            R.foot(s, f, F['G'], yaw=F['yaw'], pitch=p)
    return dict(f0=0, f1=60, loop=False, fps=15)


def alarm(R):
    """the raccoon bursts out: a jump back off the right foot, arms up before his face, hunched; then a glance round at
    his teacher, the arms half lowered, still wary"""
    put(R, 0, IDLE)
    Fl = P(IDLE, hips={'loc': (0.0, -0.08, -0.12), 'rot': (-0.12, 0.05, 0.0)}, spine=(-0.1, 0, 0), chest=(-0.08, 0.0, 0.0), neck=(0.15, 0, 0), head=(-0.05, -0.05, 0.0),
           uarmL=(-1.0, 0.0, 0.25), farmL=(-1.85, 0, 0), handL=(0.3, 0, 0), uarmR=(-1.0, 0.0, -0.25), farmR=(-1.85, 0, 0), handR=(0.3, 0, 0),
           fing1L=(0, 0, -0.15), fing2L=(0, 0, -0.15), fing1R=(0, 0, 0.15), fing2R=(0, 0, 0.15), thumbL=(0, 0, 0.4), thumbR=(0, 0, -0.4))
    put(R, 3, lerpP(IDLE, Fl, 0.6))
    put(R, 6, Fl)
    put(R, 9, add(Fl, hips={'loc': (0, -0.02, -0.02)}))
    Hu = P(Fl, hips={'loc': (0.0, -0.08, -0.14), 'rot': (0.06, 0.05, 0.0)}, spine=(0.08, 0, 0), chest=(0.1, 0.0, 0.0), neck=(0.12, 0, 0), head=(0.0, 0.0, 0.0),
           uarmL=(-0.85, 0.0, 0.3), farmL=(-1.75, 0, 0), uarmR=(-0.9, 0.0, -0.3), farmR=(-1.75, 0, 0))
    put(R, 18, Hu)
    put(R, 36, add(Hu, head=(-0.05, 0.6, 0.0), neck=(0, 0.2, 0), chest=(0, 0.15, 0)))
    put(R, 46, add(Hu, head=(-0.05, 0.62, 0.0), neck=(0, 0.2, 0), chest=(0, 0.15, 0)))
    put(R, 58, P(IDLE, hips={'loc': (0.0, -0.06, -0.12), 'rot': (0.03, 0.05, 0.0)}, uarmL=(-0.55, 0.0, 0.25), farmL=(-1.4, 0, 0), uarmR=(-0.6, 0.0, -0.25), farmR=(-1.4, 0, 0), head=(0.05, 0.0, 0.0), neck=(0.06, 0, 0)))
    put(R, 72, P(IDLE, hips={'loc': (-0.02, -0.04, -0.1), 'rot': (0.02, 0.06, -0.03)}))
    idle_feet(R, 0)
    Bk = (-0.09, 0.07, -0.22)
    step(R, 'R', 1, 5, FR['G'], Bk, FR['yaw'], -0.2, lift=0.06)
    plant(R, 'R', (72,), Bk, -0.2)
    Lb = (0.08, 0.07, -0.08)
    step(R, 'L', 3, 7, FL['G'], Lb, FL['yaw'], 0.1, lift=0.04)
    plant(R, 'L', (72,), Lb, 0.1)
    return dict(f0=0, f1=72, loop=False)  # 30 fps: the jump back is quick


def think(R):
    """bored and puzzling: scratches the back of his head, looks about, then clasps his hands behind his back and rocks
    on his heels"""
    put(R, 0, IDLE)
    Sc = P(IDLE, head=(0.05, 0.1, 0.08), neck=(0.02, 0.03, 0.03), chest=(-0.02, -0.06, 0.04),
           uarmR=(-2.031, 0.576, -0.681), farmR=(-2.146, 0, 0), handR=(0.3, 0, 0), fing1R=(0, 0, 0.5), fing2R=(0, 0, 0.6))
    put(R, 10, Sc)
    for f, s in ((14, 1), (18, -1), (22, 1), (26, -1)):
        put(R, f, add(Sc, handR=(0.15 * s, 0, 0), fing1R=(0, 0, 0.2 * s)))
    put(R, 34, add(Sc, head=(-0.12, -0.3, 0.0)))
    Bh = P(IDLE, hips={'loc': (0.0, -0.03, 0.0), 'rot': (-0.02, 0.0, 0.0)}, chest=(-0.06, 0.0, 0.0), head=(-0.1, 0.2, 0.0),
           uarmL=(0.35, -0.3, 0.12), farmL=(-1.0, 0, 0), handL=(0.0, 0.4, 0.0), uarmR=(0.35, 0.3, -0.12), farmR=(-1.0, 0, 0), handR=(0.0, -0.4, 0.0))
    put(R, 44, Bh)
    put(R, 52, add(Bh, hips={'loc': (0, 0.01, 0.0)}, head=(0.0, -0.35, 0.0)))
    put(R, 58, add(Bh, hips={'loc': (0, -0.005, 0.0)}, head=(0.0, -0.4, 0.0)))
    put(R, 64, add(Bh, hips={'loc': (0, 0.01, 0.0)}, head=(0.05, -0.1, 0.0)))
    put(R, 72, P(IDLE, head=(0.0, 0.05, 0.0)))
    idle_feet(R, 0)
    for s in 'LR':
        F = FEET[s]
        for f, p in ((46, 0.0), (51, 0.3), (55, 0.0), (58, -0.25), (61, 0.0), (64, 0.3), (68, 0.0), (72, 0.0)):
            R.foot(s, f, F['G'], yaw=F['yaw'], pitch=p)
    return dict(f0=0, f1=72, loop=False, fps=15)


def hurt(R):
    """knocked back: the head whips, a stumbling step back, arms flung, he catches himself and steps in again"""
    put(R, 0, IDLE)
    I = P(IDLE, hips={'loc': (-0.02, -0.05, -0.06), 'rot': (-0.08, 0.1, 0.04)}, spine=(-0.14, 0.05, 0.03), chest=(-0.2, 0.15, 0.05), neck=(-0.1, 0, 0), head=(-0.28, 0.15, 0.1),
          uarmL=(-0.6, 0.2, 0.6), farmL=(-0.8, 0, 0), handL=(0.4, 0, 0), uarmR=(-0.4, -0.2, -0.7), farmR=(-0.8, 0, 0), handR=(0.4, 0, 0))
    put(R, 2, I)
    put(R, 6, P(I, hips={'loc': (-0.03, -0.08, -0.16), 'rot': (-0.06, 0.08, 0.02)}, spine=(-0.06, 0.03, 0.0), chest=(-0.08, 0.1, 0.02), head=(0.08, 0.05, 0.0)))
    put(R, 11, P(IDLE, hips={'loc': (-0.03, -0.085, -0.17), 'rot': (0.1, 0.05, 0.0)}, spine=(0.08, 0, 0), chest=(0.12, 0.05, 0.0), head=(0.15, 0.0, 0.0), uarmL=(-0.3, 0.1, 0.3), farmL=(-0.6, 0, 0), uarmR=(-0.2, 0.0, -0.3), farmR=(-0.5, 0, 0)))
    put(R, 17, P(IDLE, hips={'loc': (-0.03, -0.05, -0.08), 'rot': (0.03, 0.08, -0.03)}))
    put(R, 24, IDLE)
    idle_feet(R, 0)
    Bk = (-0.08, 0.07, -0.3)
    step(R, 'R', 1, 5, FR['G'], Bk, FR['yaw'], -0.2, lift=0.06)
    plant(R, 'R', (13,), Bk, -0.2)
    step(R, 'R', 13, 20, Bk, FR['G'], -0.2, FR['yaw'], lift=0.04)
    R.foot('R', 24, **FR)
    plant(R, 'L', (24,), FL['G'], FL['yaw'])
    return dict(f0=0, f1=24, loop=False)


def cheer(R):
    """a boy's victory: a crouch and a leap with both fists thrown up, a landing that bounces, a happy wiggle"""
    put(R, 0, IDLE)
    Dp = P(IDLE, hips={'loc': (0.0, -0.17, 0.0), 'rot': (0.25, 0.0, 0.0)}, spine=(0.15, 0, 0), chest=(0.15, 0, 0), head=(0.12, 0, 0),
           uarmL=(0.5, 0, 0.2), farmL=(-1.3, 0, 0), uarmR=(0.5, 0, -0.2), farmR=(-1.3, 0, 0), fing1L=(0, 0, -1.4), fing2L=(0, 0, -1.5), fing1R=(0, 0, 1.4), fing2R=(0, 0, 1.5))
    put(R, 5, Dp)
    Ai = P(IDLE, hips={'loc': (0.0, 0.06, 0.0), 'rot': (-0.08, 0.0, 0.0)}, spine=(-0.08, 0, 0), chest=(-0.15, 0, 0), neck=(-0.1, 0, 0), head=(-0.3, 0, 0),
           uarmL=(-2.8, 0.0, 0.45), farmL=(-0.4, 0, 0), uarmR=(-2.8, 0.0, -0.45), farmR=(-0.4, 0, 0), fing1L=(0, 0, -1.4), fing2L=(0, 0, -1.5), fing1R=(0, 0, 1.4), fing2R=(0, 0, 1.5))
    put(R, 10, Ai)
    put(R, 13, add(Ai, hips={'loc': (0, -0.005, 0)}, uarmL=(-0.08, 0, 0.05), uarmR=(-0.08, 0, -0.05)))
    La = P(Ai, hips={'loc': (0.0, -0.15, 0.0), 'rot': (0.18, 0, 0)}, spine=(0.08, 0, 0), chest=(0.06, 0, 0), head=(-0.1, 0, 0), uarmL=(-2.4, 0.0, 0.55), uarmR=(-2.4, 0.0, -0.55), farmL=(-0.8, 0, 0), farmR=(-0.8, 0, 0))
    put(R, 17, La)
    for f, s in ((22, 1), (26, -1), (30, 1)):
        put(R, f, add(P(La, hips={'loc': (0.0, -0.05, 0.0), 'rot': (0.03, 0.0, 0.0)}, spine=(0, 0, 0), chest=(0, 0, 0), head=(-0.2, 0, 0)), hips={'rot': (0, 0.12 * s, 0.05 * s)}, chest=(0, 0.1 * s, -0.05 * s), uarmL=(0.15 * s, 0, 0), uarmR=(-0.15 * s, 0, 0)))
    put(R, 36, P(IDLE, uarmL=(-0.6, 0, 0.3), farmL=(-1.0, 0, 0), uarmR=(-0.6, 0, -0.3), farmR=(-1.0, 0, 0), head=(-0.1, 0, 0)))
    put(R, 42, IDLE)
    for s in 'LR':
        F = FEET[s]
        R.foot(s, 0, **F)
        R.foot(s, 5, F['G'], yaw=F['yaw'])
        R.foot(s, 8, F['G'], yaw=F['yaw'], pitch=0.6)
        R.foot(s, 11, F['G'], yaw=F['yaw'], pitch=0.4, lift=0.12)
        R.foot(s, 14, F['G'], yaw=F['yaw'], pitch=0.3, lift=0.04)
        R.foot(s, 15, F['G'], yaw=F['yaw'], pitch=0.25)
        R.foot(s, 17, F['G'], yaw=F['yaw'])
        R.foot(s, 42, **F)
    return dict(f0=0, f1=42, loop=False)


def present(R):
    """holding a hand out, palm up, as if offering what he made; a proud little nod; the hand comes back"""
    put(R, 0, IDLE)
    Pr = P(IDLE, hips={'loc': (0.0, -0.035, 0.03), 'rot': (0.04, 0.0, 0.0)}, chest=(0.06, 0.05, 0.0), head=(0.05, 0.0, 0.0),
           uarmR=(-1.15, 0.0, -0.15), farmR=(-0.45, 0, 0), handR=(0.1, -1.4, 0.0), fing1R=(0, 0, 0.15), fing2R=(0, 0, 0.15), thumbR=(0, 0, 0.3))
    put(R, 10, Pr)
    put(R, 30, add(Pr, head=(0.12, 0, 0)))
    put(R, 40, add(Pr, head=(-0.05, 0.1, 0)))
    put(R, 60, add(Pr, uarmR=(0.05, 0, 0)))
    put(R, 70, P(IDLE, uarmR=(-0.3, 0, -0.1), farmR=(-0.6, 0, 0)))
    put(R, 78, IDLE)
    idle_feet(R, 0)
    idle_feet(R, 78)
    return dict(f0=0, f1=78, loop=False, fps=15)


def eat(R):
    """a big bite of the apple: up to the mouth, the bite (0.55 s), chewing with bulging cheeks, a contented sigh"""
    put(R, 0, HOLD)
    Up = P(IDLE, hips={'loc': (-0.01, -0.03, 0.0), 'rot': (0.03, 0.05, -0.02)}, spine=(0.03, 0.0, 0.0), chest=(0.06, 0.0, 0.0), neck=(0.04, 0, 0), head=(0.06, 0.0, 0.0),
           uarmR=(-1.25, 0.55, 0.0), farmR=(-2.0, 0, 0), handR=(0.2, 0, 0), fing1R=(0, 0, 1.15), fing2R=(0, 0, 1.25), thumbR=(0, 0, -0.7), uarmL=(-0.2, 0.1, 0.2), farmL=(-0.6, 0, 0))
    put(R, 10, Up)
    Bi = P(Up, neck=(0.06, 0, 0), head=(0.14, 0.0, 0.0), uarmR=(-1.346, 0.578, 0.038), farmR=(-2.107, 0, 0))
    put(R, 16, Bi)
    put(R, 18, P(Bi, head=(0.18, 0.02, 0.0)))
    Ch = P(Up, head=(-0.04, 0.05, -0.05), uarmR=(-0.9, 0.4, -0.1), farmR=(-1.9, 0, 0))
    put(R, 22, Ch)
    for f, s in ((27, 1), (32, -1), (37, 1), (42, -1)):
        put(R, f, add(Ch, head=(0.05 * s, 0.03 * s, 0.0)))
    put(R, 48, P(HOLD, chest=(-0.06, 0, 0), head=(-0.12, 0.0, 0.0)))
    put(R, 54, HOLD)
    idle_feet(R, 0)
    idle_feet(R, 54)
    return dict(f0=0, f1=54, loop=False, events={'bite': 0.55})


def recline(R):
    """the painting (Creation of Adam): lying back on the slope on one elbow, one knee raised; frame 0 = the limp,
    hopeful hand, the end = the arm lifting, the wrist rising and the fingers opening toward the god (scrubbed by the
    touch, not played). No foot IK: the legs are posed."""
    A = {'hips': {'loc': (0, 0, 0), 'rot': (0, 0, 0)}, 'thighL': (-1.05, 0, 0), 'shinL': (0.15, 0, 0), 'footL': (-0.2, 0, 0), 'thighR': (-1.6, 0, -0.15), 'shinR': (1.45, 0, 0), 'footR': (0.1, 0, 0),
         'uarmL': (0.75, 0, 0.35), 'farmL': (-1.2, 0, 0), 'handL': (0.3, 0, 0), 'fing1L': (0, 0, -0.5), 'fing2L': (0, 0, -0.6),
         'uarmR': (-1.45, 0, -0.2), 'farmR': (-0.18, 0, 0), 'handR': (0.62, 0, 0.12), 'fing1R': (0, 0, 0.55), 'fing2R': (0, 0, 0.7), 'thumbR': (0, 0, -0.1),
         'chest': (-0.12, 0.1, 0), 'head': (0.1, 0.25, 0.12), 'spine': (0.05, 0.12, 0), 'neck': (0, 0, 0)}
    put(R, 0, A)
    put(R, 12, add(A, uarmR=(-0.03, 0, 0), handR=(-0.12, 0, 0), fing1R=(0, 0, -0.1), head=(-0.03, 0.02, 0), chest=(-0.01, 0, 0)))
    B = P(A, uarmR=(-1.56, 0.0, -0.17), farmR=(-0.04, 0, 0), handR=(0.12, 0, 0.05), fing1R=(0, 0, 0.08), fing2R=(0, 0, 0.12), thumbR=(0, 0, 0.2),
          chest=(-0.16, 0.13, 0), head=(0.0, 0.3, 0.08), neck=(-0.05, 0.03, 0), uarmL=(0.72, 0, 0.36), thighR=(-1.55, 0, -0.15))
    put(R, 30, B)
    return dict(f0=0, f1=30, loop=False, fps=15, sec=[], pre=2)


recline.noik = True

CLIPS = {'idle': idle, 'walk': walk, 'run': run, 'stop': stop, 'grab': grab, 'throw': throw, 'point': point, 'alarm': alarm, 'think': think,
         'hurt': hurt, 'cheer': cheer, 'present': present, 'eat': eat, 'recline': recline}
bake_all(CLIPS, TAILS, SEC)
