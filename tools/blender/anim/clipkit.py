# Lerfolese animation pipeline: the shared clip-authoring layer over animkit (pose dicts, mirroring, the locomotion
# gait builder, arm IK targets, root-motion helpers and the bake / export driver every <rig>.py clip script runs).
# Poses are dicts in the GAME's joint convention: {bone: three.js local Euler XYZ}, plus 'hips': {'loc': delta from the
# rest head (rig units), 'rot': Euler}. A clip function takes a fresh Rig and returns {f0, f1, loop, ...extras}.
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
import bpy
from mathutils import Vector, Matrix
from animkit import Rig, write_glb, FPS, rot3, v3, to_bl

TAU = math.pi * 2


def side_swap(n):
    return n[:-1] + {'L': 'R', 'R': 'L'}[n[-1]] if n[-1] in 'LR' and n not in ('hips',) else n


def mirror(P):
    """the pose mirrored left <-> right (the rig's rest frames are all identity, so a mirrored Euler is (x, -y, -z))"""
    out = {}
    for n, v in P.items():
        if n == 'hips':
            o = {}
            if 'loc' in v:
                o['loc'] = (-v['loc'][0], v['loc'][1], v['loc'][2])
            if 'rot' in v:
                o['rot'] = (v['rot'][0], -v['rot'][1], -v['rot'][2])
            out[n] = o
        else:
            out[side_swap(n)] = (v[0], -v[1], -v[2])
    return out


def put(R, f, P):
    rot, loc = {}, {}
    for n, v in P.items():
        if n == 'hips':
            if 'loc' in v:
                loc['hips'] = tuple(v['loc'])
            if 'rot' in v:
                rot['hips'] = v['rot']
        else:
            rot[n] = v
    R.key(f, rot=rot, loc=loc)


def lerpP(a, b, k):
    o = {}
    for n in a:
        if n not in b:
            o[n] = a[n]
        elif n == 'hips':
            o[n] = {q: tuple(a[n][q][i] + (b[n][q][i] - a[n][q][i]) * k for i in range(3)) for q in a[n] if q in b[n]}
        else:
            o[n] = tuple(a[n][i] + (b[n][i] - a[n][i]) * k for i in range(3))
    for n in b:
        if n not in a:
            o[n] = b[n]
    return o


def P(base, **kw):
    o = dict(base)
    for k, v in kw.items():
        o[k] = v
    return o


def add(base, **kw):
    """base + offsets (Euler components add; hips loc / rot add)"""
    o = dict(base)
    for k, v in kw.items():
        if k == 'hips':
            h = dict(o.get('hips', {}))
            for q in ('loc', 'rot'):
                if q in v:
                    h[q] = tuple(h.get(q, (0, 0, 0))[i] + v[q][i] for i in range(3))
            o['hips'] = h
        else:
            b = o.get(k, (0, 0, 0))
            o[k] = tuple(b[i] + v[i] for i in range(3))
    return o


def smooth(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def gait(R, T, S, D, zc, lift, pitch, keys, xw=0.07, toe=0.06):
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


def turn_gait(R, T, A, D, keys, xw=0.08, zc=0.0, lift=0.05, toe=0.08):
    """turning in place (a right turn of A radians per cycle, root yaw advancing at a constant rate): each planted foot
    is world-locked, so in the turning root frame it swings round the pivot by -yaw; in the swing it is lifted and set
    down again ahead of the turn. Mirror at runtime for a left turn."""
    for s, ph in (('L', 0.0), ('R', 0.5)):
        x0 = xw if s == 'L' else -xw
        for f in range(0, T + 1):
            p = (f / T + 1 - ph) % 1.0
            if p < D:  # planted: its world yaw is fixed, the root turns past it
                a = A * (D / 2 - p)
                l = 0.0
            else:
                u = (p - D) / (1 - D)
                a = A * (-D / 2 + (smooth(u)) * D)  # swings from behind the turn to ahead of it
                l = lift * math.sin(math.pi * u) ** 1.2
            # a right turn = the root's yaw decreases (three yaw +y turns toward +x = his left): planted feet rotate +a
            c, sn = math.cos(-a), math.sin(-a)
            px, pz = x0 * c + zc * sn, -x0 * sn + zc * c
            R.foot(s, f, (px, 0.07, pz), yaw=-a + (toe if s == 'L' else -toe), lift=l)
    half = T // 2
    for f, pose in keys:
        put(R, f, pose)
        put(R, f + half, pose)
    put(R, T, keys[0][1])
    R.cycles()


def arm_ik(R, s, influence=None):
    """add an IK target for arm s (CTRL_hand<s>, root level, rig space) with an elbow pole behind and out; returns the
    IK constraint (key .influence to blend it in and out). R.hand(s, f, at, rot=None) keys the target."""
    ob = R.ob
    bpy.ops.object.mode_set(mode='EDIT')
    eb = ob.data.edit_bones
    h, fa = eb['hand' + s], eb['farm' + s]
    c = eb.new('CTRL_hand' + s)
    c.head, c.tail, c.roll = h.head.copy(), h.tail.copy(), h.roll
    c.use_deform = False
    p = eb.new('POLE_arm' + s)
    sg = 1 if s == 'L' else -1
    p.head = fa.head + v3((0.3 * sg, 0.05, -0.6))
    p.tail = p.head + Vector((0, 0, 0.08))
    p.use_deform = False
    bpy.ops.object.mode_set(mode='POSE')
    for n in ('CTRL_hand' + s, 'POLE_arm' + s):
        pb = ob.pose.bones[n]
        pb.rotation_mode = 'QUATERNION'
        R.R[n] = ob.data.bones[n].matrix_local.to_3x3()
        R.Rinv[n] = R.R[n].inverted()
    ik = ob.pose.bones['farm' + s].constraints.new('IK')
    ik.target, ik.subtarget, ik.pole_target, ik.pole_subtarget, ik.chain_count = ob, 'CTRL_hand' + s, ob, 'POLE_arm' + s, 2
    cr = ob.pose.bones['hand' + s].constraints.new('COPY_ROTATION')
    cr.target, cr.subtarget = ob, 'CTRL_hand' + s
    best, ba = 1e9, 0
    pc = ob.pose.bones['CTRL_hand' + s]
    for a in (0, math.pi / 2, -math.pi / 2, math.pi):  # the elbow must bend back (-z) when the hand comes forward
        ik.pole_angle = a
        R.set_loc(pc, (0, 0.25, 0.2))
        bpy.context.view_layer.update()
        el = R.C3T_of(ob.pose.bones['farm' + s].head)
        score = el.z  # behind is negative
        if score < best:
            best, ba = score, a
    ik.pole_angle = ba
    pc.location = (0, 0, 0)
    R.armik = getattr(R, 'armik', {})
    R.armik[s] = (ik, cr)
    if influence is not None:
        ik.influence = cr.influence = influence
    return ik


def ik_weight(R, s, f, w, rot_w=None):
    ik, cr = R.armik[s]
    ik.influence = w
    ik.keyframe_insert('influence', frame=f)
    cr.influence = w if rot_w is None else rot_w
    cr.keyframe_insert('influence', frame=f)


def hand(R, s, f, at, rot=(0, 0, 0)):
    """key arm s's IK target: the wrist at `at` (rig space, three coords), the hand turned by `rot` (rig-space Euler)"""
    rest = Vector(R.by['hand' + s]['head'])
    R.key(f, rot={'CTRL_hand' + s: rot}, loc={'CTRL_hand' + s: Vector(at) - rest})


def run(CLIPS, TAILS, SEC, argv=None):
    """the driver: for every clip build a fresh rig, author, add the secondary springs, bake (IK + physics flattened),
    sample and export one glb with every clip as a glTF animation.
      blender -b -P <rig>.py -- <rig.json> <out.glb> [clip,clip] [--blend out.blend]"""
    argv = argv if argv is not None else (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    RIG, OUT = argv[0], argv[1]
    ONLY = argv[2].split(',') if len(argv) > 2 and not argv[2].startswith('--') else None
    BLEND = argv[argv.index('--blend') + 1] if '--blend' in argv else None
    out = []
    R = None
    for name, fn in CLIPS.items():
        if ONLY and name not in ONLY:
            continue
        R = Rig(RIG, TAILS, ik=not getattr(fn, 'noik', False))
        info = fn(R)
        f0, f1 = info['f0'], info['f1']
        loop = info['loop']
        L = f1 - f0
        pre = 2 * L if loop else info.get('pre', 12)  # loops: two cycles of pre-roll so the springs reach their steady swing
        for b, k, d, m in info.get('sec', SEC):
            R.dynamics(b, k=k, damp=d, mass=m)
        a, b = f0 - pre + 100, f1 + 100  # shift into positive frames
        act = R.ob.animation_data.action
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.co.x += 100
                kp.handle_left.x += 100
                kp.handle_right.x += 100
        R.bake(a, b)
        err = R.ik_error(f0 + 100, f1 + 100)
        rot, pos = R.sample(f0 + 100, f1 + 100)
        fps = info.get('fps', FPS)  # slow clips export at 15 fps (every other baked frame; the runtime lerps between)
        if fps != FPS:
            k = FPS // fps
            assert L % k == 0, '%s: length %d not a multiple of %d' % (name, L, k)
            rot = {b: v[::k] for b, v in rot.items()}
            pos = {b: v[::k] for b, v in pos.items()}
        ex = {'loop': loop, 'fps': fps}
        for k in ('stride', 'events', 'turn', 'brake', 'hold'):
            if k in info:
                ex[k] = info[k]
        out.append({'name': name, 'rot': rot, 'pos': pos, 'extras': ex, 'fps': fps})
        print('CLIP %s frames %d ik-gap %.4f' % (name, L + 1, err))
        if BLEND and name == (ONLY or list(CLIPS))[-1]:
            bpy.ops.wm.save_as_mainfile(filepath=BLEND)
    n = write_glb(OUT, R, out, meta={'rig': R.J['id'], 'hipsY': R.by['hips']['head'][1], 'rigScale': R.J['rigScale']})
    print('WROTE', OUT, n, 'bytes')


def step(R, s, f0, f1, A, B, yawA=0.0, yawB=0.0, lift=0.08, hs=-0.2, to=0.3):
    """one step of foot s: planted at A through f0, heel peels (ball pivot), swings clear (lift) and strikes heel-first
    at B on f1, flat a frame later. A / B: flat-foot ankle positions (rig space)."""
    A, B = Vector(A), Vector(B)
    R.foot(s, f0, A, yaw=yawA)
    R.foot(s, f0 + (f1 - f0) * 0.25, A.lerp(B, 0.12), yaw=yawA + (yawB - yawA) * 0.1, pitch=to, lift=lift * 0.45)
    R.foot(s, f0 + (f1 - f0) * 0.55, A.lerp(B, 0.6), yaw=yawA + (yawB - yawA) * 0.6, pitch=0.05, lift=lift)
    R.foot(s, f0 + (f1 - f0) * 0.82, A.lerp(B, 0.93), yaw=yawB, pitch=hs, lift=lift * 0.3)
    R.foot(s, f1, B, yaw=yawB, pitch=hs * 0.5)
    R.foot(s, f1 + 1.5, B, yaw=yawB)


def plant(R, s, frames, G, yaw=0.0, pitch=0.0):
    for f in frames:
        R.foot(s, f, G, yaw=yaw, pitch=pitch)
