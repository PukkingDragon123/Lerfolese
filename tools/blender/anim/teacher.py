# The old teacher's clips (the prologue garden, the tutorial, the end). Same 29-bone Limbo rig as Isaac (scaled 0.96 =
# 1.68 m): stooped, soft-kneed, the RIGHT hand locked on the cane grip by IK (the runtime cane aims at that hand from its
# planted tip, so the hand must not wander), every gesture made with the LEFT hand; seated clips with the hips on the
# bench (seat 0.47 m) and the feet planted. His robe, sleeves and beard are the runtime's verlet cloth, so no springs.
#   /opt/blender/blender -b -P tools/blender/anim/teacher.py -- <rig_teacher.json> <out/teacher.glb> [clip,clip]
# Clips: idle (4 s loop), nod, think (strokes his beard), present, explain, point, alarm, shrug, sitread (4 s loop,
# reading the book in his lap), sit (loop), lookup (seated: the book drops, his head comes up), scream (seated: he
# half rises, the free arm flung out at the boy).
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from clipkit import put, P, lerpP, mirror, run as bake_all, add, step, plant, arm_ik, hand, ik_weight, smooth

TAU = math.pi * 2
TAILS = {'hips': 'spine', 'head': (0, 0.16, 0.01), 'footL': (0, -0.06, 0.13), 'footR': (0, -0.06, 0.13), 'hair': (0, 0.07, -0.05), 'coat': (0, -0.3, -0.05)}
SEC = []

# the stooped stance (the procedural one, now with real bent knees on planted feet); the right hand on the cane grip
ST = {'hips': {'loc': (0.0, -0.03, -0.01), 'rot': (0.0, 0.0, 0.0)}, 'spine': (0.2, 0, 0), 'chest': (0.24, 0, 0), 'neck': (-0.12, 0, 0), 'head': (-0.18, 0, 0),
      'uarmL': (-0.13, 0.0, 0.16), 'farmL': (-0.55, 0, 0), 'handL': (0.1, 0.15, 0.0), 'fing1L': (0, 0, -0.5), 'fing2L': (0, 0, -0.6), 'thumbL': (0, 0, 0.2),
      'uarmR': (-0.45, 0, -0.2), 'farmR': (-0.75, 0, 0), 'handR': (0.15, 0, 0), 'fing1R': (0, 0, 1.2), 'fing2R': (0, 0, 1.3), 'thumbR': (0, 0, -0.8)}
CANE_AT, CANE_ROT = (-0.257, 0.902, 0.277), (-0.6007, 0.1124, -0.1658)  # the stance's right wrist (fk.py on the teacher rig)
FEET = {'L': dict(G=(0.095, 0.07, 0.03), yaw=0.28), 'R': dict(G=(-0.1, 0.07, -0.02), yaw=-0.22)}
FL, FR = FEET['L'], FEET['R']
# seated on the bench: hips on the seat (0.47 m -> rig delta -0.398), feet planted ahead, knees over them
SEAT = {'hips': {'loc': (0.0, -0.398, -0.02), 'rot': (0.05, 0.0, 0.0)}, 'spine': (0.1, 0, 0), 'chest': (0.12, 0, 0), 'neck': (-0.06, 0, 0), 'head': (-0.09, 0, 0)}
SFEET = {'L': dict(G=(0.11, 0.07, 0.36), yaw=0.2), 'R': dict(G=(-0.11, 0.07, 0.33), yaw=-0.18)}
READ = P(ST, hips=SEAT['hips'], spine=(0.16, 0, 0), chest=(0.18, 0, 0), neck=(0.06, 0, 0), head=(0.24, 0.0, 0.0),
         uarmL=(-0.63, 0.0, 0.34), farmL=(-2.1, 0, 0), handL=(0.25, 0.0, -0.5), uarmR=(-0.55, 0.0, -0.28), farmR=(-1.8, 0, 0), handR=(0.25, 0.0, 0.5),
         fing1L=(0, 0, -0.3), fing2L=(0, 0, -0.35), fing1R=(0, 0, 0.4), fing2R=(0, 0, 0.45))
LAP = P(SEAT, uarmL=(-0.35, 0.0, 0.12), farmL=(-0.75, 0, 0), handL=(0.3, 0.0, 0.0), uarmR=(-0.35, 0.0, -0.12), farmR=(-0.75, 0, 0), handR=(0.3, 0.0, 0.0),
        fing1L=(0, 0, -0.5), fing2L=(0, 0, -0.6), fing1R=(0, 0, 0.5), fing2R=(0, 0, 0.6), thumbL=(0, 0, 0.2), thumbR=(0, 0, -0.2))


def stand_feet(R, f):
    for s in 'LR':
        R.foot(s, f, **FEET[s])


def seat_feet(R, f):
    for s in 'LR':
        R.foot(s, f, **SFEET[s])


def cane(R, f0, f1, nudge=None):
    """the right hand stays on the cane grip (IK) from f0 to f1; nudge: [(f, (dx, dy, dz))] presses / lifts it a touch"""
    arm_ik(R, 'R', influence=1.0)
    ik_weight(R, 'R', f0, 1.0)
    hand(R, 'R', f0, CANE_AT, CANE_ROT)
    for f, d in (nudge or []):
        hand(R, 'R', f, tuple(CANE_AT[i] + d[i] for i in range(3)), CANE_ROT)
    hand(R, 'R', f1, CANE_AT, CANE_ROT)


def idle(R):
    """an old man breathing on his cane: he sags onto it and straightens, the head drifts, the free hand twitches"""
    T = 120
    put(R, 0, ST)
    Sg = add(ST, hips={'loc': (-0.012, -0.012, 0.004), 'rot': (0.02, -0.03, -0.025)}, spine=(0.03, -0.02, 0.01), chest=(0.03, -0.03, 0.01), head=(0.04, 0.08, 0.03))
    put(R, 30, Sg)
    put(R, 52, add(Sg, head=(0.0, 0.12, 0.0), neck=(0, 0.04, 0)))
    put(R, 70, add(ST, hips={'loc': (0.006, 0.004, -0.004), 'rot': (-0.01, 0.03, 0.015)}, chest=(-0.03, 0.02, 0), head=(-0.06, -0.1, -0.02)))
    put(R, 92, add(ST, head=(-0.03, -0.14, 0.0), handL=(0.12, 0, 0), fing1L=(0, 0, -0.25)))
    put(R, T, ST)
    stand_feet(R, 0)
    stand_feet(R, T)
    cane(R, 0, T, nudge=[(30, (0.0, -0.012, 0.0)), (70, (0.0, 0.004, 0.0))])
    return dict(f0=0, f1=T, loop=True, fps=15)


def nod(R):
    """'Slowly, child.': two slow nods, the chest giving with each"""
    put(R, 0, ST)
    for f, k in ((5, 1.0), (11, -0.25), (17, 0.75), (23, -0.1)):
        put(R, f, add(ST, head=(0.3 * k, 0, 0), neck=(0.08 * k, 0, 0), chest=(0.03 * k, 0, 0)))
    put(R, 30, ST)
    stand_feet(R, 0)
    stand_feet(R, 30)
    cane(R, 0, 30)
    return dict(f0=0, f1=30, loop=False)


def think(R):
    """the free hand comes up and strokes the long beard, chin to tip, twice; the head tilts, the eyes go far away"""
    put(R, 0, ST)
    Ch = P(ST, head=(-0.1, 0.1, 0.05), uarmL=(-1.296, -0.597, -0.214), farmL=(-2.28, 0, 0), handL=(0.3, 0, 0), fing1L=(0, 0, -0.7), fing2L=(0, 0, -0.85), thumbL=(0, 0, 0.5))
    Bd = P(Ch, head=(-0.05, 0.1, 0.05), uarmL=(-0.657, -0.757, 0.03), farmL=(-2.432, 0, 0))
    B2 = P(Bd, uarmL=(0.093, -0.842, 0.521), farmL=(-2.486, 0, 0), fing1L=(0, 0, -1.0), fing2L=(0, 0, -1.1))
    put(R, 10, Ch)
    put(R, 22, Bd)
    put(R, 32, B2)
    put(R, 40, Ch)
    put(R, 52, Bd)
    put(R, 60, P(B2, head=(-0.12, 0.2, 0.08)))
    put(R, 72, ST)
    stand_feet(R, 0)
    stand_feet(R, 72)
    cane(R, 0, 72)
    return dict(f0=0, f1=72, loop=False, fps=15)


def present(R):
    """'Come. Let me show you something.': the free hand opens palm up and sweeps out low, the head inclines"""
    put(R, 0, ST)
    Op = P(ST, hips={'loc': (0.01, -0.035, 0.0), 'rot': (0.0, 0.06, 0.02)}, chest=(0.26, 0.08, 0.0), head=(-0.08, 0.05, 0.05),
           uarmL=(-1.0, -0.15, 0.35), farmL=(-0.55, 0, 0), handL=(0.05, 1.3, 0.0), fing1L=(0, 0, -0.15), fing2L=(0, 0, -0.2), thumbL=(0, 0, 0.5))
    put(R, 12, Op)
    put(R, 30, add(Op, uarmL=(0.05, 0.1, 0.25), head=(0.12, 0, 0)))
    put(R, 50, add(Op, uarmL=(0.08, 0.1, 0.3), head=(0.05, -0.05, 0)))
    put(R, 64, P(ST, uarmL=(-0.4, 0, 0.2), farmL=(-0.8, 0, 0)))
    put(R, 78, ST)
    stand_feet(R, 0)
    stand_feet(R, 78)
    cane(R, 0, 78)
    return dict(f0=0, f1=78, loop=False, fps=15)


def explain(R):
    """talking: the free hand turns small circles before his chest, a finger lifts on the point, the head bobs"""
    put(R, 0, ST)
    Ex = P(ST, uarmL=(-0.75, -0.2, 0.3), farmL=(-1.2, 0, 0), handL=(-0.1, 0.8, 0.0), fing1L=(0, 0, -0.3), fing2L=(0, 0, -0.45), chest=(0.22, 0.05, 0))
    put(R, 10, Ex)
    for f, s in ((18, 1), (26, -1), (34, 1), (42, -1)):
        put(R, f, add(Ex, uarmL=(-0.12 * s, 0.08 * s, 0.05), farmL=(0.15 * s, 0, 0), handL=(0.2 * s, 0, 0), head=(0.06 * s, 0.05 * s, 0), chest=(0, 0.04 * s, 0)))
    put(R, 50, add(Ex, uarmL=(-0.25, 0, 0), farmL=(-0.2, 0, 0), handL=(-0.3, 0, 0), fing1L=(0, 0, 0.3), head=(-0.08, 0, 0)))  # the finger lifts
    put(R, 58, add(Ex, uarmL=(-0.2, 0, 0), handL=(-0.25, 0, 0), fing1L=(0, 0, 0.3)))
    put(R, 72, ST)
    stand_feet(R, 0)
    stand_feet(R, 72)
    cane(R, 0, 72)
    return dict(f0=0, f1=72, loop=False, fps=15)


def point(R):
    """a long bony finger aimed out ahead, the body leaning after it on the cane, held, then lowered"""
    put(R, 0, ST)
    Pt = P(ST, hips={'loc': (0.0, -0.04, 0.02), 'rot': (0.05, 0.1, 0.0)}, chest=(0.2, 0.12, 0), head=(-0.25, 0.05, 0),
           uarmL=(-1.45, 0.0, 0.2), farmL=(-0.12, 0, 0), handL=(-0.1, 0, 0), fing1L=(0, 0, 0.05), fing2L=(0, 0, -1.2), thumbL=(0, 0, 0.6))
    put(R, 12, Pt)
    put(R, 16, add(Pt, uarmL=(-0.06, 0, 0), handL=(-0.08, 0, 0)))
    put(R, 40, add(Pt, uarmL=(0.03, 0, 0)))
    put(R, 52, P(ST, uarmL=(-0.4, 0, 0.2), farmL=(-0.7, 0, 0)))
    put(R, 60, ST)
    stand_feet(R, 0)
    stand_feet(R, 60)
    cane(R, 0, 60, nudge=[(12, (0.0, -0.01, 0.0))])
    return dict(f0=0, f1=60, loop=False, fps=15)


def alarm(R):
    """startled: he jerks back and up off the cane, the free hand up before him, then hunches forward to peer"""
    put(R, 0, ST)
    Jk = P(ST, hips={'loc': (0.0, -0.01, -0.05), 'rot': (-0.08, 0.0, 0.0)}, spine=(0.05, 0, 0), chest=(0.02, 0, 0), neck=(0.05, 0, 0), head=(-0.12, 0, 0),
           uarmL=(-1.1, -0.2, 0.25), farmL=(-1.6, 0, 0), handL=(0.5, 0.5, 0.0), fing1L=(0, 0, 0.1), fing2L=(0, 0, 0.05), thumbL=(0, 0, 0.6))
    put(R, 4, Jk)
    put(R, 8, add(Jk, hips={'loc': (0.0, -0.01, 0.0)}, head=(0.05, 0, 0)))
    Pe = P(ST, hips={'loc': (0.0, -0.05, 0.03), 'rot': (0.08, 0.0, 0.0)}, spine=(0.28, 0, 0), chest=(0.3, 0, 0), neck=(-0.2, 0, 0), head=(-0.25, 0, 0),
           uarmL=(-0.8, -0.1, 0.3), farmL=(-1.5, 0, 0), handL=(0.3, 0.3, 0.0))
    put(R, 24, Pe)
    put(R, 50, add(Pe, head=(0.0, 0.15, 0.0)))
    put(R, 62, P(ST, uarmL=(-0.4, 0, 0.2), farmL=(-0.9, 0, 0)))
    put(R, 72, ST)
    stand_feet(R, 0)
    for s in 'LR':  # a shuffle on the jolt: the heels come up, the feet settle a touch apart
        F = FEET[s]
        R.foot(s, 3, F['G'], yaw=F['yaw'], pitch=0.25)
        R.foot(s, 7, F['G'], yaw=F['yaw'])
    stand_feet(R, 72)
    cane(R, 0, 72, nudge=[(4, (0.0, 0.015, -0.02)), (10, (0.0, 0.0, 0.0)), (24, (0.0, -0.015, 0.01))])
    return dict(f0=0, f1=72, loop=False, fps=15)


def shrug(R):
    """shoulders up, the free palm turned up, the head tipped: 'who can say?'"""
    put(R, 0, ST)
    Sh = P(ST, chest=(0.18, 0.0, 0.0), neck=(-0.1, 0, 0), head=(-0.12, 0.0, 0.15), uarmL=(-0.4, -0.1, 0.55), farmL=(-1.3, 0, 0), handL=(0.0, 1.2, 0.0),
           fing1L=(0, 0, -0.15), fing2L=(0, 0, -0.2), uarmR=(-0.5, 0, -0.26))
    put(R, 10, Sh)
    put(R, 22, add(Sh, head=(0, 0, -0.08)))
    put(R, 32, P(ST, uarmL=(-0.3, 0, 0.25), farmL=(-0.8, 0, 0)))
    put(R, 42, ST)
    stand_feet(R, 0)
    stand_feet(R, 42)
    cane(R, 0, 42, nudge=[(10, (0.0, 0.02, 0.0))])
    return dict(f0=0, f1=42, loop=False)


def sitread(R):
    """on the bench with the book in his lap: the eyes run down the page, the head follows line by line, a page turns"""
    T = 120
    put(R, 0, READ)
    for f, (hy, hx) in ((14, (0.08, 0.02)), (28, (-0.06, 0.05)), (40, (0.07, 0.08)), (54, (-0.05, 0.1))):
        put(R, f, add(READ, head=(hx, hy, 0)))
    Tn = add(READ, uarmL=(-0.15, 0.2, -0.25), farmL=(0.25, 0, 0), handL=(-0.2, 0, 0.6), head=(0.05, -0.06, 0))  # the left hand lifts the page over
    put(R, 66, Tn)
    put(R, 74, add(Tn, uarmL=(0.0, -0.4, 0.3), handL=(0.0, 0, -0.4)))
    put(R, 82, add(READ, head=(-0.02, 0.06, 0)))
    put(R, 100, add(READ, head=(0.06, -0.04, 0)))
    put(R, T, READ)
    seat_feet(R, 0)
    seat_feet(R, T)
    return dict(f0=0, f1=T, loop=True, fps=15)


def sit(R):
    """seated, hands resting on the knees, breathing"""
    T = 60
    put(R, 0, LAP)
    put(R, 30, add(LAP, head=(0.04, 0.1, 0), chest=(0.02, 0, 0)))
    put(R, T, LAP)
    seat_feet(R, 0)
    seat_feet(R, T)
    return dict(f0=0, f1=T, loop=True, fps=15)


def lookup(R):
    """from the book: the book sinks to his lap, the head comes up, he stares (the boy is at the golden apple)"""
    put(R, 0, READ)
    Lk = P(READ, spine=(0.04, 0, 0), chest=(0.02, 0, 0), neck=(-0.1, 0, 0), head=(-0.3, 0.15, 0.0),
           uarmL=(-0.4, 0.0, 0.2), farmL=(-1.4, 0, 0), uarmR=(-0.35, 0.0, -0.2), farmR=(-1.3, 0, 0))
    put(R, 8, lerpP(READ, Lk, 0.6))
    put(R, 14, Lk)
    put(R, 40, add(Lk, head=(-0.05, 0.05, 0.0)))
    put(R, 66, Lk)
    seat_feet(R, 0)
    seat_feet(R, 66)
    return dict(f0=0, f1=66, loop=False, fps=15)


def scream(R):
    """'ISAAC, NO!': seated, he lurches up off the bench, the free arm flung out at the boy, the head thrown forward,
    the whole frail body shaking; he sinks back as the cry runs out"""
    T = 96
    Lk = P(READ, spine=(0.04, 0, 0), chest=(0.02, 0, 0), neck=(-0.1, 0, 0), head=(-0.3, 0.15, 0.0),
           uarmL=(-0.4, 0.0, 0.2), farmL=(-1.4, 0, 0), uarmR=(-0.35, 0.0, -0.2), farmR=(-1.3, 0, 0))
    put(R, 0, Lk)
    Wd = P(Lk, hips={'loc': (0.0, -0.4, -0.04), 'rot': (-0.05, 0.0, 0.0)}, spine=(-0.08, 0, 0), chest=(-0.1, 0, 0), head=(0.1, 0.1, 0.0), uarmL=(-0.2, 0.0, 0.3), farmL=(-1.8, 0, 0))
    put(R, 5, Wd)
    Up = P(Lk, hips={'loc': (0.0, -0.27, 0.09), 'rot': (0.42, 0.12, 0.0)}, spine=(0.1, 0.05, 0), chest=(0.0, 0.08, 0.0), neck=(-0.25, 0, 0), head=(-0.3, 0.0, 0.0),
           uarmL=(-1.55, -0.1, 0.35), farmL=(-0.15, 0, 0), handL=(-0.4, 0.2, 0.0), fing1L=(0, 0, 0.2), fing2L=(0, 0, 0.15), thumbL=(0, 0, 0.7),
           uarmR=(-0.6, 0.0, -0.3), farmR=(-0.9, 0, 0), handR=(0.2, 0, 0))
    put(R, 13, Up)
    for f in range(16, 70, 3):  # the shaking: a frail body at full stretch
        s = 1 if (f // 3) % 2 else -1
        put(R, f, add(Up, chest=(0.03 * s, 0.02 * s, 0), head=(0.04 * s, 0.03 * s, 0.02 * s), uarmL=(0.04 * s, 0, 0.03 * s), farmL=(0.05 * s, 0, 0)))
    Sk = P(Up, hips={'loc': (0.0, -0.36, 0.03), 'rot': (0.2, 0.06, 0.0)}, spine=(0.2, 0, 0), chest=(0.15, 0, 0), neck=(-0.1, 0, 0), head=(-0.1, 0.0, 0.0),
           uarmL=(-1.05, 0.0, 0.3), farmL=(-0.6, 0, 0), handL=(0.0, 0.2, 0.0))
    put(R, 84, Sk)
    put(R, T, Sk)
    seat_feet(R, 0)
    for s in 'LR':  # the feet push: the heels lift as he rises off the seat, then plant
        F = SFEET[s]
        R.foot(s, 6, F['G'], yaw=F['yaw'])
        R.foot(s, 12, F['G'], yaw=F['yaw'], pitch=0.2)
        R.foot(s, 70, F['G'], yaw=F['yaw'], pitch=0.15)
        R.foot(s, 84, F['G'], yaw=F['yaw'])
    seat_feet(R, T)
    return dict(f0=0, f1=T, loop=False, pre=6)


CLIPS = {'idle': idle, 'nod': nod, 'think': think, 'present': present, 'explain': explain, 'point': point, 'alarm': alarm, 'shrug': shrug,
         'sitread': sitread, 'sit': sit, 'lookup': lookup, 'scream': scream}
bake_all(CLIPS, TAILS, SEC)
