# LERFOLESE - Blender model kit (Act II, the Himmapan). Shared by every creature script in tools/blender/.
# Everything is procedural bpy: no hand-placed vertices, so a model rebuilds byte-for-byte from its script.
#   GEOMETRY  lofts (generalised tubes with elliptic / keeled sections), lathes, ellipsoids and carved flat ornaments
#             (kranok flames, feathers, plates) with inset relief; organic bodies are a voxel-remeshed UNION of anatomy
#             lofts, lightly smoothed, then collapse-decimated to a low-poly faceted surface (one watertight skin).
#   RIG       an armature from joint rows; the remeshed body gets heat-diffusion (automatic) weights, every hard
#             ornament is rigid to one bone. Bone names follow the game's acting layer roles (src/gfx/acting.js).
#   TEXTURE   smart-UV atlas; Cycles bakes ambient occlusion; then every texel is rasterised back to its 3D point,
#             normal, convexity and part id, and painted in numpy by hand-written pixel-art material styles
#             (paint.py): ramps with hue-shifted shadows, Bayer-dithered steps, structure (scales, leaf sheets,
#             tesserae, weave, vanes), wear on the edges and grime in the hollows. Base colour + ORM + emission.
#   EXPORT    one .glb per creature (+Y up, facing +Z, textures embedded), and a Cycles turntable preview.
# Blender convention here: Z up, the creature faces -Y, its LEFT side is +X (glTF: faces +Z, left +X).
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector, Matrix, Euler, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(REPO, 'assets', 'models', 'thai')
TAU = math.pi * 2


def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return {'preview': '--preview' in a, 'nopng': '--noexport' in a, 'out': next((x.split('=', 1)[1] for x in a if x.startswith('--shots=')), None)}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.unit_settings.system = 'METRIC'
    return sc


def V(x=0.0, y=0.0, z=0.0):
    return Vector((x, y, z))


def link(ob):
    bpy.context.scene.collection.objects.link(ob); return ob


def activate(ob):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)


def set_part(ob, part):
    me = ob.data; a = me.attributes.get('part') or me.attributes.new('part', 'INT', 'FACE')
    a.data.foreach_set('value', [int(part)] * len(me.polygons)); return ob


def from_bm(name, bm, part=0, bone=None):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.update()
    ob = link(bpy.data.objects.new(name, me)); set_part(ob, part)
    if bone: rigid(ob, bone)
    return ob


def mesh_obj(name, verts, faces, part=0, bone=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); me.update()
    ob = link(bpy.data.objects.new(name, me)); set_part(ob, part)
    if bone: rigid(ob, bone)
    return ob


def rigid(ob, bone):
    """every vertex of this hard part follows one bone"""
    vg = ob.vertex_groups.get(bone) or ob.vertex_groups.new(name=bone)
    vg.add(list(range(len(ob.data.vertices))), 1.0, 'REPLACE'); ob['bone'] = bone; return ob


# ------------------------------------------------------------------ curves and frames
def catmull(pts, n):
    """n points along a centripetal-ish Catmull-Rom spline through pts (ends clamped)"""
    P = [Vector(p) for p in pts]
    if len(P) == 2: return [P[0].lerp(P[1], i / (n - 1)) for i in range(n)]
    seg = len(P) - 1; out = []
    for i in range(n):
        u = i / (n - 1) * seg; k = min(seg - 1, int(u)); t = u - k
        p0 = P[max(0, k - 1)]; p1 = P[k]; p2 = P[k + 1]; p3 = P[min(seg, k + 2)]
        t2, t3 = t * t, t * t * t
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    return out


def rmf(path, up=(0, 0, 1)):
    """rotation-minimising frames along a polyline: [(T, N, B)]; N starts as `up` projected off the tangent"""
    T = []
    for i in range(len(path)):
        a = path[max(0, i - 1)]; b = path[min(len(path) - 1, i + 1)]; t = (b - a); T.append(t.normalized() if t.length > 1e-9 else Vector((0, 0, 1)))
    u = Vector(up); n = (u - T[0] * T[0].dot(u))
    if n.length < 1e-6: n = T[0].orthogonal()
    n.normalize(); out = []
    for i, t in enumerate(T):
        if i: n = n - t * t.dot(n); n = n.normalized() if n.length > 1e-9 else t.orthogonal().normalized()
        out.append((t, n, t.cross(n).normalized()))
    return out


def loft(name, path, prof, sides=8, up=(0, 0, 1), cap0=True, cap1=True, part=0, bone=None, shape=None, rot=0.0, n=None):
    """a generalised tube. path: points (resampled to n if given); prof(t) -> (rx, ry[, ox, oy]) in the frame
    (rx along N = `up`, ry along B); shape(theta, t) -> radial factor (keels, flats, lobes)."""
    pts = catmull(path, n) if n else [Vector(p) for p in path]
    F = rmf(pts, up); bm = bmesh.new(); rings = []; L = len(pts)
    for i, (p, (t, nn, bb)) in enumerate(zip(pts, F)):
        tt = i / (L - 1); pr = prof(tt); rx, ry = pr[0], pr[1]; ox = pr[2] if len(pr) > 2 else 0; oy = pr[3] if len(pr) > 3 else 0
        ring = []
        for k in range(sides):
            th = rot + k / sides * TAU; f = shape(th, tt) if shape else 1.0
            q = p + nn * (ox + math.cos(th) * rx * f) + bb * (oy + math.sin(th) * ry * f)
            ring.append(bm.verts.new(q))
        rings.append(ring)
    for i in range(L - 1):
        a, b = rings[i], rings[i + 1]
        for k in range(sides): bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    for cap, ring, flip in ((cap0, rings[0], True), (cap1, rings[-1], False)):
        if not cap: continue
        c = sum((v.co for v in ring), Vector()) / sides
        if max((v.co - c).length for v in ring) < 1e-5: continue
        cv = bm.verts.new(c)
        for k in range(sides):
            f = (ring[(k + 1) % sides], ring[k], cv) if flip else (ring[k], ring[(k + 1) % sides], cv)
            bm.faces.new(f)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bm(name, bm, part, bone)


def tube(name, pts, r0, r1=None, sides=6, part=0, bone=None, n=None, up=(0, 0, 1), flat=1.0, taper=1.0):
    r1 = r0 if r1 is None else r1
    return loft(name, pts, lambda t: (r0 + (r1 - r0) * t ** taper, (r0 + (r1 - r0) * t ** taper) * flat), sides=sides, part=part, bone=bone, n=n, up=up)


def ellipsoid(name, c, r, rot=(0, 0, 0), seg=10, rings=7, part=0, bone=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    M = Matrix.Translation(Vector(c)) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((r[0], r[1], r[2], 1))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts); return from_bm(name, bm, part, bone)


def lathe(name, prof, sides=10, c=(0, 0, 0), part=0, bone=None, lobe=None, rot=0.0, sx=1.0, sy=1.0, cap=True):
    """surface of revolution about Z; prof: [(r, z)], lobe(theta, i) -> radial factor (petalled tiers)"""
    bm = bmesh.new(); rings = []; c = Vector(c)
    for i, (r, z) in enumerate(prof):
        ring = []
        for k in range(sides):
            th = rot + k / sides * TAU; f = lobe(th, i) if lobe else 1.0
            ring.append(bm.verts.new(c + Vector((math.cos(th) * r * f * sx, math.sin(th) * r * f * sy, z))))
        rings.append(ring)
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        for k in range(sides): bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    if cap:
        for ring, flip in ((rings[0], True), (rings[-1], False)):
            cc = sum((v.co for v in ring), Vector()) / sides
            if max((v.co - cc).length for v in ring) < 1e-5: continue
            cv = bm.verts.new(cc)
            for k in range(sides): bm.faces.new((ring[(k + 1) % sides], ring[k], cv) if flip else (ring[k], ring[(k + 1) % sides], cv))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bm(name, bm, part, bone)


# ------------------------------------------------------------------ carved flat ornaments (kranok flames, feathers, plates)
def kranok_outline(L=1.0, W=0.32, curl=0.35, barbs=2, n=9, lean=0.0):
    """the Thai kranok: a flame-leaf with a full rounded base, a waisted body, barbed outer edge and a tip that
    curls over. 2D outline (x across, y along), counter-clockwise."""
    def cl(s):  # centreline: rises, then the tip sweeps over to +x and curls back
        return (curl * (s ** 2.2) * 0.9 + lean * s, s * L * (1 - 0.18 * s ** 3))
    def w(s):
        base = math.sin(min(1.0, s * 2.4 + 0.18) * math.pi * 0.5) ** 0.6
        return W * 0.5 * base * (1 - s) ** 0.75 * (1.0 + 0.25 * math.cos(s * math.pi * 1.2))
    left, right = [], []
    for i in range(n + 1):
        s = i / n * 0.97; x, y = cl(s); s2 = min(1, s + 0.01); x2, y2 = cl(s2); tx, ty = x2 - x, y2 - y; tl = math.hypot(tx, ty) or 1; nx, ny = -ty / tl, tx / tl
        ww = w(s); barb = 1.0
        if barbs and 0.2 < s < 0.85: ph = (s - 0.2) / 0.65 * barbs; barb = 1.0 + 0.45 * max(0.0, math.sin((ph % 1.0) * math.pi)) ** 3
        left.append((x + nx * ww * barb, y + ny * ww * barb)); right.append((x - nx * ww * 0.85, y - ny * ww * 0.85))
    tip = cl(1.0)
    return right + [tip] + left[::-1]


def leaf_outline(L=1.0, W=0.25, n=8, notch=0.0):
    out_l, out_r = [], []
    for i in range(n + 1):
        s = i / n; w = W * 0.5 * math.sin(math.pi * min(1.0, s * 1.05)) ** 0.8 * (1 - 0.25 * s)
        if notch and s > 0.55: w *= 1 - notch * ((i % 2) * 0.5)
        out_l.append((w, s * L)); out_r.append((-w, s * L))
    return out_r + [(0, L * 1.02)] + out_l[::-1][1:]


def plate(name, outline, thick=0.02, inset=0.25, relief=0.35, part=0, bone=None, place=None, back=True):
    """a carved flat ornament: outline polygon (2D, in metres), extruded `thick`, both faces inset and raised into a
    bevelled relief plate. place((x, y, z)) -> Vector maps it into the world (bend it over a crown, a wing, a back)."""
    bm = bmesh.new(); IN = bm.faces.layers.int.new('inner')  # layers first: adding one later invalidates BMVert refs
    FU = bm.verts.layers.float.new('fu'); FV = bm.verts.layers.float.new('fv')
    vs = [bm.verts.new((x, y, 0)) for x, y in outline]
    f = bm.faces.new(vs); f.normal_update()
    if f.normal.z < 0: f.normal_flip()
    ex = bmesh.ops.extrude_face_region(bm, geom=[f]); top = [e for e in ex['geom'] if isinstance(e, bmesh.types.BMFace)]
    bmesh.ops.translate(bm, vec=(0, 0, thick), verts=list({v for ff in top for v in ff.verts}))
    size = max(max(abs(x) for x, y in outline), max(abs(y) for x, y in outline))
    if inset > 0:
        for face, sgn in ((top[0], 1), (f, -1)):
            if sgn < 0 and not back: continue
            try: bmesh.ops.inset_region(bm, faces=[face], thickness=size * inset * 0.12, depth=thick * relief, use_even_offset=True)
            except Exception: pass
            face[IN] = 1
    mx = max(abs(x) for x, y in outline) or 1; my = max(abs(y) for x, y in outline) or 1
    for v in bm.verts: v[FU] = v.co.x / mx; v[FV] = v.co.y / my  # plate-local coords (feather vanes, motifs)
    bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if place:
        for v in bm.verts: v.co = place(v.co.copy())
    return from_bm(name, bm, part, bone)


def placer(origin, xdir, ydir, bend=0.0, twist=0.0, bow=0.0):
    """maps plate coords (x across, y along, z out of the face) into the world: a frame at origin, bent around
    its x axis by `bend` radians over its length (curls the tip toward z), twisted and bowed across."""
    o = Vector(origin); X = Vector(xdir).normalized(); Y = Vector(ydir); Y = (Y - X * X.dot(Y)).normalized(); Z = X.cross(Y)
    def f(p):
        x, y, z = p.x, p.y, p.z
        a = bend * y; r = 1.0 / bend if abs(bend) > 1e-4 else None
        if r is not None:
            yy = math.sin(a) * (r - z); zz = r - math.cos(a) * (r - z)
        else:
            yy, zz = y, z
        tw = twist * y; xx = x * math.cos(tw); zz += x * math.sin(tw) + bow * x * x
        return o + X * xx + Y * yy + Z * zz
    return f


# ------------------------------------------------------------------ joining, remeshing, decimating
def join(objs, name=None):
    objs = [o for o in objs if o]
    activate(objs[0])
    for o in objs[1:]: o.select_set(True)
    bpy.ops.object.join(); ob = bpy.context.view_layer.objects.active
    if name: ob.name = name; ob.data.name = name
    return ob


def apply_mod(ob, mod):
    activate(ob); bpy.ops.object.modifier_apply(modifier=mod.name)


def tri_count(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def flesh(objs, name, voxel=0.012, smooth=4, smooth_k=0.55, tris=6000, part=0):
    """the organic body: a voxel-remeshed union of anatomy parts, smoothed a little (muscle blends, no creases),
    collapse-decimated to a faceted low-poly skin"""
    ob = join(objs, name)
    m = ob.modifiers.new('rm', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.adaptivity = 0.0; m.use_smooth_shade = False; apply_mod(ob, m)
    if smooth:
        m = ob.modifiers.new('sm', 'SMOOTH'); m.factor = smooth_k; m.iterations = smooth; apply_mod(ob, m)
    n = tri_count(ob)
    if n > tris:
        m = ob.modifiers.new('dc', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = tris / n; m.use_collapse_triangulate = True; apply_mod(ob, m)
    set_part(ob, part); return ob


def mirror_x(ob):
    """a mirrored copy across x (left <-> right): its rigid bone swaps L/R"""
    me = ob.data.copy(); o2 = link(bpy.data.objects.new(ob.name + '_m', me))
    bm = bmesh.new(); bm.from_mesh(me)
    for v in bm.verts: v.co.x = -v.co.x
    bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); me.update()
    b = ob.get('bone')
    if b:
        for vg in list(o2.vertex_groups): o2.vertex_groups.remove(vg)
        rigid(o2, swap_lr(b))
    return o2


def swap_lr(n):
    for a, b in (('L', 'R'), ('_L', '_R')):
        pass
    if n.endswith('_L'): return n[:-2] + '_R'
    if n.endswith('_R'): return n[:-2] + '_L'
    if n.endswith('L') and not n.endswith('_L'): return n[:-1] + 'R'
    if n.endswith('R') and not n.endswith('_R'): return n[:-1] + 'L'
    return n


def sym(fn):
    """build a part on the left (+x) with fn(s=+1) and its mirror (s=-1); fn returns an object or a list"""
    a = fn(1); b = fn(-1)
    return (a if isinstance(a, list) else [a]) + (b if isinstance(b, list) else [b])


# ------------------------------------------------------------------ the armature
def armature(name, rows):
    """rows: [(bone, parent, head(x, y, z), tail(x, y, z))] -> armature object (rest pose = these joints)"""
    ad = bpy.data.armatures.new(name); ob = link(bpy.data.objects.new(name, ad)); activate(ob)
    bpy.ops.object.mode_set(mode='EDIT'); eb = ad.edit_bones
    for b, p, h, t in rows:
        e = eb.new(b); e.head = Vector(h); e.tail = Vector(t)
        if (e.tail - e.head).length < 1e-4: e.tail = e.head + Vector((0, 0, 0.05))
        if p: e.parent = eb[p]; e.use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT'); return ob


def bind(body, hard, arm, bones_auto=None):
    """heat weights on the watertight body (falls back to nearest-bone weights), then join the rigid ornaments"""
    activate(body); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    for b in arm.data.bones: b.use_deform = True
    if bones_auto is not None:
        for b in arm.data.bones: b.use_deform = b.name in bones_auto
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    for b in arm.data.bones: b.use_deform = True
    # vertices the heat solve missed: nearest bone segment
    names = [b.name for b in arm.data.bones]; segs = [(arm.matrix_world @ b.head_local, arm.matrix_world @ b.tail_local) for b in arm.data.bones]
    vgs = {vg.index: vg.name for vg in body.vertex_groups}; miss = []
    for v in body.data.vertices:
        if sum(g.weight for g in v.groups if g.group in vgs) < 1e-4: miss.append(v.index)
    if miss:
        allowed = [i for i, n in enumerate(names) if bones_auto is None or n in bones_auto]
        for i in miss:
            p = body.data.vertices[i].co; best = min(allowed, key=lambda k: seg_d(p, *segs[k]))
            vg = body.vertex_groups.get(names[best]) or body.vertex_groups.new(name=names[best]); vg.add([i], 1.0, 'REPLACE')
        print(f'  weights: {len(miss)} vertices fell back to the nearest bone')
    for o in hard:
        for vg in o.vertex_groups: pass
    ob = join([body] + hard, body.name)
    for m in list(ob.modifiers): ob.modifiers.remove(m)
    m = ob.modifiers.new('arm', 'ARMATURE'); m.object = arm; ob.parent = arm
    return ob


def seg_d(p, a, b):
    ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-9, ab.dot(ab)))); return (p - (a + ab * t)).length


def paint_weights(ob, bone, fn):
    """override: vertices where fn(co) > 0 get that weight on `bone` (the jaw below the lip line, a tail fan...)"""
    vg = ob.vertex_groups.get(bone) or ob.vertex_groups.new(name=bone); idx = {g.index: g for g in ob.vertex_groups}
    for v in ob.data.vertices:
        w = fn(v.co)
        if w <= 0: continue
        for g in v.groups:
            if g.group != vg.index: g.weight *= (1 - w)
        vg.add([v.index], w, 'REPLACE')


def limit_weights(ob, n=4):
    activate(ob); bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=n); bpy.ops.object.vertex_group_normalize_all(lock_active=False)


# ------------------------------------------------------------------ export and preview
def export(arm, mesh, name):
    os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, name + '.glb')
    for o in bpy.context.view_layer.objects: o.select_set(False)
    arm.select_set(True); mesh.select_set(True); bpy.context.view_layer.objects.active = arm
    activate(mesh); bpy.ops.object.shade_smooth(); arm.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_skins=True, export_animations=False, export_yup=True,
                              export_apply=False, export_texcoords=True, export_normals=True, export_materials='EXPORT', export_image_format='AUTO',
                              export_def_bones=False, export_morph=False, export_extras=False, export_cameras=False, export_lights=False)
    kb = os.path.getsize(path) / 1024; print(f'  exported {path} ({kb:.0f} KB, {tri_count(mesh)} tris, {len(arm.data.bones)} bones)')
    import subprocess  # Blender's python has no Pillow: slim.py runs on the system python3
    try: subprocess.run(['python3', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'slim.py'), path], check=False)
    except Exception as e: print('  slim skipped:', e)
    return path


def preview(mesh, name, out_dir, n=4, h=2.0, res=520, pose=None, close=None):
    """a Cycles turntable: n views around the model (front three-quarter first), flat shaded, nearest texels"""
    sc = bpy.context.scene; os.makedirs(out_dir, exist_ok=True)
    activate(mesh); bpy.ops.object.shade_flat()
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.cycles.device = 'CPU'
    sc.render.resolution_x = res; sc.render.resolution_y = res; sc.render.film_transparent = False
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.62, 0.7, 0.82, 1); bg.inputs[1].default_value = 0.55
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.4; sun.angle = 0.06; so = link(bpy.data.objects.new('sun', sun)); so.rotation_euler = (math.radians(50), 0, math.radians(-35))
    fill = bpy.data.lights.new('fill', 'SUN'); fill.energy = 0.9; fill.color = (0.75, 0.85, 1.0); fo = link(bpy.data.objects.new('fill', fill)); fo.rotation_euler = (math.radians(70), 0, math.radians(150))
    gm = bpy.data.meshes.new('ground'); gm.from_pydata([(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [], [(0, 1, 2, 3)]); g = link(bpy.data.objects.new('ground', gm))
    gmat = bpy.data.materials.new('gmat'); gmat.use_nodes = True; gmat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.42, 0.4, 0.33, 1); g.data.materials.append(gmat)
    cam = bpy.data.cameras.new('cam'); cam.lens = 50; co = link(bpy.data.objects.new('cam', cam)); sc.camera = co
    for img in bpy.data.images: pass
    for m in bpy.data.materials:
        if m.use_nodes:
            for nd in m.node_tree.nodes:
                if nd.type == 'TEX_IMAGE': nd.interpolation = 'Closest'
    outs = []
    for i in range(n):
        a = math.radians(-35 + i * 360 / n); d = h * 2.6
        co.location = (math.sin(a) * -d * 0.0 + d * math.sin(a), -d * math.cos(a), h * 0.62); look = Vector((0, 0, h * 0.5))
        dirv = (look - co.location).normalized(); co.rotation_euler = dirv.to_track_quat('-Z', 'Y').to_euler()
        p = os.path.join(out_dir, f'{name}_turn{i}.png'); sc.render.filepath = p; bpy.ops.render.render(write_still=True); outs.append(p)
    for j, (c, d, az) in enumerate(close or []):  # close-ups: (look-at point, distance, azimuth deg)
        a = math.radians(az); look = Vector(c); co.location = look + Vector((d * math.sin(a), -d * math.cos(a), d * 0.35))
        co.rotation_euler = (look - co.location).normalized().to_track_quat('-Z', 'Y').to_euler()
        p = os.path.join(out_dir, f'{name}_close{j}.png'); sc.render.filepath = p; bpy.ops.render.render(write_still=True); outs.append(p)
    print('  preview:', ', '.join(outs)); return outs
