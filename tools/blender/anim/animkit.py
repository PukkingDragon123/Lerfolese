# Lerfolese animation pipeline, step 2: Blender authoring kit (bpy, Blender 4.2).
#
#   rig JSON (tools/blender/anim/dump_rig.mjs)  ->  build()        an armature with the game's exact bones and rest
#                                                                  frames, the rest mesh skinned to it, foot IK controls
#   a clip script (isaac.py)                    ->  key()/feet     key poses in the GAME's joint convention (three.js
#                                                                  Euler XYZ, y up, +z forward), feet as IK targets
#                                                                  with heel / ball roll pivots
#                                               ->  dynamics()     Blender rigid-body springs for secondary chains
#                                                                  (hair, coat), bone tracks the simulated bob
#                                               ->  bake()         nla.bake visual keys (IK, constraints and physics
#                                                                  flattened to plain per-bone keyframes)
#                                               ->  export_glb()   per bone three.js-local quaternions (int16 normalised)
#                                                                  + hips root translation, 30 fps, one glTF animation
#                                                                  per clip, clip meta in animation.extras
#
# Coordinates: three (x, y, z) -> Blender (x, -z, y). Every rotation the scripts author is a three.js local Euler
# (the same numbers the procedural poses in src/models/professor.js use); animkit converts it to each bone's rest
# frame (basis = R^-1 C L C^T R), so any bone orientation works and the export inverts it exactly.
import bpy, json, math, struct
from mathutils import Matrix, Vector, Quaternion, Euler

FPS = 30
C3 = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))  # three -> Blender
C3T = C3.transposed()


def v3(p):
    return C3 @ Vector(p)


def rot3(e):
    """three.js Euler XYZ -> 3x3 (three axes)"""
    return Euler((e[0], e[1], e[2]), 'ZYX').to_matrix()


def to_bl(m3):
    return C3 @ m3 @ C3T


def to_three(mbl):
    return C3T @ mbl @ C3


class Rig:
    def __init__(self, path, tails=None, mesh=True, ik=True):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.use_ik = ik
        self.J = json.load(open(path))
        self.sc = bpy.context.scene
        self.sc.render.fps = FPS
        self.by = {b['name']: b for b in self.J['bones']}
        self.kids = {}
        for b in self.J['bones']:
            self.kids.setdefault(b['parent'], []).append(b['name'])
        self.tails = tails or {}
        self.lastq = {}
        self._build(mesh)

    # ------------------------------------------------------------------ armature
    def _tail(self, b):
        n = b['name']
        h = Vector(b['head'])
        if n in self.tails:
            t = self.tails[n]
            return h + Vector(t) if isinstance(t, (list, tuple)) else Vector(self.by[t]['head'])
        ks = self.kids.get(n, [])
        best = None
        for k in ks:
            d = Vector(self.by[k]['head']) - h
            if d.length > 0.02 and (best is None or d.length > best.length):
                best = d
        return h + (best if best is not None else Vector((0, 0.06, 0)))

    def _build(self, mesh):
        arm = bpy.data.armatures.new(self.J['id'])
        ob = bpy.data.objects.new(self.J['id'], arm)
        self.sc.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        self.ob = ob
        bpy.ops.object.mode_set(mode='EDIT')
        eb = {}
        for b in self.J['bones']:
            e = arm.edit_bones.new(b['name'])
            e.head = v3(b['head'])
            e.tail = v3(self._tail(b))
            e.roll = 0
            eb[b['name']] = e
        for b in self.J['bones']:
            if b['parent']:
                eb[b['name']].parent = eb[b['parent']]
        self.ctrl = []
        for s in ('L', 'R'):  # foot IK targets share the foot's rest frame (Copy Rotation is then exact); poles point up
            if 'foot' + s not in eb or not self.use_ik:
                continue
            c = arm.edit_bones.new('CTRL_foot' + s)
            c.head, c.tail, c.roll = eb['foot' + s].head, eb['foot' + s].tail, eb['foot' + s].roll
            p = arm.edit_bones.new('POLE_' + s)
            p.head = eb['shin' + s].head + v3((0, 0, 0.6))
            p.tail = p.head + Vector((0, 0, 0.08))
            c.use_deform = p.use_deform = False
            self.ctrl.append(s)
        bpy.ops.object.mode_set(mode='POSE')
        for pb in ob.pose.bones:
            pb.rotation_mode = 'QUATERNION'
        self.R = {b.name: b.matrix_local.to_3x3() for b in arm.bones}
        self.Rinv = {k: v.inverted() for k, v in self.R.items()}
        for s in self.ctrl:
            ik = ob.pose.bones['shin' + s].constraints.new('IK')
            ik.target, ik.subtarget, ik.pole_target, ik.pole_subtarget, ik.chain_count = ob, 'CTRL_foot' + s, ob, 'POLE_' + s, 2
            cr = ob.pose.bones['foot' + s].constraints.new('COPY_ROTATION')
            cr.target, cr.subtarget = ob, 'CTRL_foot' + s
            self.set_rot(ob.pose.bones['thigh' + s], rot3((-0.12, 0, 0)))  # pre-bend: a dead-straight rest leg is singular for the solver
            self.set_rot(ob.pose.bones['shin' + s], rot3((0.25, 0, 0)))
            ik.pole_angle = self._pole_angle(s, ik)
        if mesh and self.J.get('mesh'):
            self._mesh()
        self.fg = {s: self.foot_geo(s) for s in self.ctrl}
        self.layer = 0

    def _pole_angle(self, s, ik):
        """pick the pole angle that keeps the thigh untwisted at rest and bends the knee forward"""
        best, ba = 1e9, 0
        pc = self.ob.pose.bones['CTRL_foot' + s]
        for a in (0, math.pi / 2, -math.pi / 2, math.pi):
            ik.pole_angle = a
            pc.location = (0, 0, 0)
            bpy.context.view_layer.update()
            th = self.ob.pose.bones['thigh' + s].matrix.to_3x3() @ self.R['thigh' + s].inverted()
            err = th.to_quaternion().angle  # untwisted at rest
            self.set_loc(pc, (0, 0.2, 0))  # lift the foot: the knee must come forward (+z three)
            bpy.context.view_layer.update()
            fwd = (C3T @ self.ob.pose.bones['shin' + s].head).z - self.by['shin' + s]['head'][2]
            score = err + (0 if fwd > 0.05 else 10)
            if score < best:
                best, ba = score, a
        pc.location = (0, 0, 0)
        return ba

    def _mesh(self):
        M = self.J['mesh']
        P = M['pos']
        verts = [tuple(v3(P[i:i + 3])) for i in range(0, len(P), 3)]
        I = M['idx']
        faces = [I[i:i + 3] for i in range(0, len(I), 3)]
        me = bpy.data.meshes.new(self.J['id'] + '_mesh')
        me.from_pydata(verts, [], faces)
        mo = bpy.data.objects.new(self.J['id'] + '_body', me)
        self.sc.collection.objects.link(mo)
        groups = {n: mo.vertex_groups.new(name=n) for n in M['boneNames']}
        W = M['wts']
        for i in range(len(verts)):
            for k in (0, 2):
                w = W[i * 4 + k + 1]
                if w > 0:
                    groups[M['boneNames'][W[i * 4 + k]]].add([i], w, 'REPLACE')
        mo.parent = self.ob
        mo.modifiers.new('arm', 'ARMATURE').object = self.ob
        self.body = mo

    # ------------------------------------------------------------------ authoring in the game's convention
    @staticmethod
    def C3T_of(v):
        """a Blender-space point -> three coords"""
        return C3T @ Vector(v)

    def pb(self, n):
        return self.ob.pose.bones[n]

    def set_rot(self, pb, M3):
        q = (self.Rinv[pb.name] @ to_bl(M3) @ self.R[pb.name]).to_quaternion()
        lq = self.lastq.get(pb.name)
        if lq is not None and lq.dot(q) < 0:
            q.negate()
        self.lastq[pb.name] = q.copy()
        pb.rotation_quaternion = q

    def set_loc(self, pb, d3):
        pb.location = self.Rinv[pb.name] @ v3(d3)

    def key(self, f, rot=None, loc=None):
        """rot: {bone: three Euler or 3x3}; loc: {bone: three delta from rest head}"""
        for n, e in (rot or {}).items():
            p = self.pb(n)
            self.set_rot(p, e if isinstance(e, Matrix) else rot3(e))
            p.keyframe_insert('rotation_quaternion', frame=f)
        for n, d in (loc or {}).items():
            p = self.pb(n)
            self.set_loc(p, d)
            p.keyframe_insert('location', frame=f)

    def foot_geo(self, s):
        """ankle, heel and ball (three, rig space) from the rest mesh: verts weighted to the foot"""
        M = self.J['mesh']
        names = M['boneNames']
        fi = names.index('foot' + s)
        P, W = M['pos'], M['wts']
        pts = [Vector(P[i * 3:i * 3 + 3]) for i in range(len(P) // 3) if W[i * 4] == fi and W[i * 4 + 1] > 0.5]
        a = Vector(self.by['foot' + s]['head'])
        sole = min(p.y for p in pts)
        hz, tz = min(p.z for p in pts), max(p.z for p in pts)
        return {'ankle': a, 'heel': Vector((a.x, sole, hz + 0.012)), 'ball': Vector((a.x, sole, hz + (tz - hz) * 0.7)), 'toe': Vector((a.x, sole, tz)), 'sole': sole}

    def foot(self, s, f, G, yaw=0.0, pitch=0.0, roll=0.0, lift=0.0, pole=None, ball=None):
        """key foot s at frame f. G: where the ankle would be with the foot flat (three, rig space); pitch < 0 rocks on
        the heel (toe up), > 0 rolls onto the ball (heel up), each pivot stays planted; lift raises it clear."""
        g = self.fg[s]
        Y = rot3((0, yaw, 0))
        F = Y @ rot3((pitch, 0, roll))
        if ball is not None:  # pivot the heel round a planted ball (a foot turning on its toes does not skate)
            G = Vector(ball) - Y @ (g['ball'] - g['ankle'])
        piv = g['heel'] if pitch < 0 else g['ball']
        pw = Vector(G) + Y @ (piv - g['ankle'])
        ank = pw + F @ (g['ankle'] - piv) + Vector((0, lift, 0))
        self.key(f, rot={'CTRL_foot' + s: F}, loc={'CTRL_foot' + s: ank - g['ankle']})
        hp = pole if pole is not None else Vector((ank.x, (ank.y + 0.9) * 0.5, ank.z)) + Y @ Vector((0, 0, 0.6))  # knee aims where the toes point
        self.key(f, loc={'POLE_' + s: Vector(hp) - (Vector(self.by['shin' + s]['head']) + Vector((0, 0, 0.6)))})
        return ank

    def cycles(self):
        for fc in self.ob.animation_data.action.fcurves:
            fc.modifiers.new('CYCLES')

    # ------------------------------------------------------------------ physics: rigid-body spring bobs
    def dynamics(self, bone, k=40.0, damp=1.5, mass=0.25, track=True):
        """the bone aims (Damped Track) at a rigid body that hangs off its tail on a Generic Spring from a kinematic
        anchor carried by the parent bone: real inertia, lag, overshoot and settle, baked by the sim"""
        sc = self.sc
        if not sc.rigidbody_world:
            bpy.ops.rigidbody.world_add()
            w = sc.rigidbody_world
            w.substeps_per_frame, w.solver_iterations = 20, 30
            w.effector_weights.gravity = 0.0  # springs rest at the authored pose; inertia does the work
        bpy.ops.object.mode_set(mode='OBJECT')
        self.layer += 1
        lay = self.layer
        b = self.ob.data.bones[bone]
        tail = (self.ob.matrix_world @ b.tail_local).copy()
        par = b.parent.name

        def cube(name, size):
            me = bpy.data.meshes.new(name)
            s = size
            me.from_pydata([(x, y, z) for x in (-s, s) for y in (-s, s) for z in (-s, s)], [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
            o = bpy.data.objects.new(name, me)
            sc.collection.objects.link(o)
            return o
        anc = cube('anc_' + bone, 0.01)
        anc.parent, anc.parent_type, anc.parent_bone = self.ob, 'BONE', par
        bpy.context.view_layer.update()
        anc.matrix_world = Matrix.Translation(tail)
        bob = cube('bob_' + bone, 0.015)
        bob.location = tail
        for o, typ in ((anc, 'PASSIVE'), (bob, 'ACTIVE')):
            bpy.context.view_layer.objects.active = o
            bpy.ops.rigidbody.object_add(type=typ)
            o.rigid_body.collision_shape = 'SPHERE'
            o.rigid_body.collision_collections[lay] = True
            o.rigid_body.collision_collections[0] = False
        anc.rigid_body.kinematic = True
        bob.rigid_body.mass = mass
        bob.rigid_body.linear_damping, bob.rigid_body.angular_damping = 0.05, 0.9
        con = bpy.data.objects.new('con_' + bone, None)
        sc.collection.objects.link(con)
        con.location = tail
        bpy.context.view_layer.objects.active = con
        bpy.ops.rigidbody.constraint_add(type='GENERIC_SPRING')
        r = con.rigid_body_constraint
        r.object1, r.object2, r.spring_type, r.disable_collisions = anc, bob, 'SPRING2', True
        for ax in 'xyz':
            setattr(r, 'use_spring_' + ax, True)
            setattr(r, 'spring_stiffness_' + ax, k)
            setattr(r, 'spring_damping_' + ax, damp)
        bpy.context.view_layer.objects.active = self.ob
        bpy.ops.object.mode_set(mode='POSE')
        if track:
            t = self.pb(bone).constraints.new('DAMPED_TRACK')
            t.target, t.track_axis = bob, 'TRACK_Y'
        return bob

    # ------------------------------------------------------------------ bake + export
    def bake(self, f0, f1):
        sc = self.sc
        sc.frame_start, sc.frame_end = f0, f1
        if sc.rigidbody_world:
            sc.rigidbody_world.point_cache.frame_start, sc.rigidbody_world.point_cache.frame_end = f0, f1
        for f in range(f0, f1 + 1):  # run the sim in order
            sc.frame_set(f)
        bpy.context.view_layer.objects.active = self.ob
        bpy.ops.object.mode_set(mode='POSE')
        bpy.ops.pose.select_all(action='SELECT')
        bpy.ops.nla.bake(frame_start=f0, frame_end=f1, step=1, only_selected=False, visual_keying=True, clear_constraints=True, use_current_action=False, bake_types={'POSE'})

    def ik_error(self, f0, f1):
        """worst ankle-to-target gap over frames (a stretched leg = a sliding foot)"""
        e = 0
        for f in range(f0, f1 + 1):
            self.sc.frame_set(f)
            for s in self.ctrl:
                e = max(e, (self.pb('shin' + s).tail - self.pb('CTRL_foot' + s).head).length)
        return e

    def sample(self, f0, f1, names=None):
        """three.js local quaternions (x, y, z, w) per bone per frame, and the root bones' rig-space positions"""
        names = names or [b['name'] for b in self.J['bones']]
        W0 = {b['name']: Quaternion((b['quat'][3], b['quat'][0], b['quat'][1], b['quat'][2])) for b in self.J['bones']}
        out = {n: [] for n in names}
        pos = {n: [] for n in names if not self.by[n]['parent']}
        for f in range(f0, f1 + 1):
            self.sc.frame_set(f)
            D = {}
            for b in self.J['bones']:
                n = b['name']
                D[n] = to_three(self.pb(n).matrix.to_3x3() @ self.Rinv[n]).to_quaternion()
            for n in names:
                p = self.by[n]['parent']
                q = (W0[p].inverted() @ D[p].inverted() if p else Quaternion()) @ D[n] @ W0[n]
                q.normalize()
                if out[n] and out[n][-1].dot(q) < 0:
                    q.negate()
                out[n].append(q)
                if n in pos:
                    pos[n].append(C3T @ self.pb(n).head)
        return out, pos


def write_glb(path, rig, clips, meta=None):
    """clips: [{name, rot: {bone: [Quaternion]}, pos: {bone: [Vector]}, extras, fps?}] sampled at the clip's fps (30, or 15
    for slow clips). Rotations int16-normalised, constant tracks collapse to one key, near-rest constant tracks are
    dropped; each clip's data sits in ONE bufferView in a packed layout (src/models/limbo/rig.js parseClips reads it):
    glTF-shaped (a .glb container, nodes, accessors) but the animations carry extras.pack instead of per-bone samplers,
    so the pack stays lean (the per-track JSON was a third of the file)."""
    J = rig.J
    names = [b['name'] for b in J['bones']]
    nodes = []
    for b in J['bones']:
        q = b['localQuat']
        nodes.append({'name': b['name'], 'translation': b['local'], 'rotation': q})
    for i, b in enumerate(J['bones']):
        ch = [names.index(c) for c in rig.kids.get(b['name'], [])]
        if ch:
            nodes[i]['children'] = ch
    roots = [i for i, b in enumerate(J['bones']) if not b['parent']]
    buf = bytearray()
    views, accs = [], []
    cur = {'view': None, 'start': 0}

    def begin():
        while len(buf) % 8:
            buf.append(0)
        cur['start'] = len(buf)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': 0})
        cur['view'] = len(views) - 1

    def end():
        views[cur['view']]['byteLength'] = len(buf) - cur['start']

    def add(data, comp, count, typ, norm=False, mn=None, mx=None):
        while (len(buf) - cur['start']) % 4:
            buf.append(0)
        a = {'bufferView': cur['view'], 'componentType': comp, 'count': count, 'type': typ}
        if len(buf) - cur['start']:
            a['byteOffset'] = len(buf) - cur['start']
        buf.extend(data)
        if norm:
            a['normalized'] = True
        if mn is not None:
            a['min'], a['max'] = mn, mx
        accs.append(a)
        return len(accs) - 1
    anims = []
    for c in clips:  # PACKED: per clip one int16 block [frame][bone][xyzw] for the animated bones, one quat each for the
        fps = c.get('fps', FPS)  # held ones, float hips translation; the bone lists ride in extras.pack (no per-track JSON)
        begin()
        n = len(next(iter(c['rot'].values())))
        anim_b, const_b, av, cv = [], [], [], []
        for bn, qs in c['rot'].items():
            lq = J['bones'][names.index(bn)]['localQuat']
            rest = Quaternion((lq[3], *lq[:3]))
            const = all(abs(q.dot(qs[0])) > 0.999995 for q in qs)
            if const and abs(qs[0].dot(rest)) > 0.999995:
                continue
            (const_b if const else anim_b).append(bn)
        q16 = lambda q: [max(-32767, min(32767, round(v * 32767))) for v in (q.x, q.y, q.z, q.w)]
        for i in range(n):
            for bn in anim_b:
                av += q16(c['rot'][bn][i])
        for bn in const_b:
            cv += q16(c['rot'][bn][0])
        pk = {'n': n, 'rb': anim_b, 'cb': const_b}
        if av:
            pk['r'] = add(struct.pack('<%dh' % len(av), *av), 5122, len(av) // 4, 'VEC4', norm=True)
        if cv:
            pk['c'] = add(struct.pack('<%dh' % len(cv), *cv), 5122, len(cv) // 4, 'VEC4', norm=True)
        for bn, ps in c.get('pos', {}).items():
            vals = [v for p in ps for v in (p.x, p.y, p.z)]
            pk['p'] = add(struct.pack('<%df' % len(vals), *vals), 5126, len(ps), 'VEC3')
            pk['pb'] = bn
        end()
        ex = dict(c.get('extras', {}))
        ex['pack'] = pk
        anims.append({'name': c['name'], 'samplers': [], 'channels': [], 'extras': ex})
    while len(buf) % 4:
        buf.append(0)
    gl = {'asset': {'version': '2.0', 'generator': 'lerfolese animkit', 'extras': meta or {}}, 'scene': 0, 'scenes': [{'nodes': roots}], 'nodes': nodes,
          'animations': anims, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    js = json.dumps(gl, separators=(',', ':')).encode()
    while len(js) % 4:
        js += b' '
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    open(path, 'wb').write(out)
    return len(out)
