# LERFOLESE - a realistic low-poly human head for the Blender humanoids (Isaac, the satyr, the kobalos...).
# The head is one SIGNED-DISTANCE sculpt: skull, forehead, brow ridge, cheekbones, the nose (bridge, tip, alae), lips,
# jaw line, chin, ears and neck are smooth-unioned (polynomial smooth-min, so every form flows into the next like clay,
# never a cluster of blobs), the eye sockets, temples and the hollows under the cheekbones are smooth-subtracted. The
# surface is found by marching rays out from the middle of the head (a star-shaped mesh with clean rows), then fine
# DISPLACEMENTS (philtrum, nasolabial folds, the crease under the lower lip), a BOOLEAN mouth slit (it opens on the jaw
# bone) and a collapse-decimate to a clean faceted face. Eyeballs and upper-lid shells are separate parts, so the game
# rolls the eyes (eyeL/eyeR bones) and blinks (the 'lids' bone). Landmarks come back as a dict for the painter.
# Kit convention: Z up, facing -Y, left = +X.
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import kit as K
from kit import V


# ------------------------------------------------------------------ signed distance primitives (numpy, P: (n, 3))
def ell(c, r, rot=None):
    c = np.array(tuple(c), float); r = np.array(r, float)
    def f(P):
        q = P - c
        if rot is not None: q = q @ rot
        k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1)
        return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)
    return f


def cap(a, b, r0, r1=None, sx=1.0):
    """a tapered capsule a->b, radius r0 -> r1; sx squashes it across (x)"""
    a = np.array(tuple(a), float); b = np.array(tuple(b), float); r1 = r0 if r1 is None else r1; ab = b - a; L2 = ab @ ab
    def f(P):
        q = P.copy(); q[:, 0] = a[0] + (q[:, 0] - a[0]) / sx
        t = np.clip(((q - a) @ ab) / L2, 0, 1); d = np.linalg.norm(q - (a + t[:, None] * ab), axis=1)
        return (d - (r0 + (r1 - r0) * t)) * min(1.0, sx)
    return f


def chain(pts, r0, r1, sx=1.0):
    fs = [cap(pts[i], pts[i + 1], r0 + (r1 - r0) * i / (len(pts) - 1), r0 + (r1 - r0) * (i + 1) / (len(pts) - 1), sx) for i in range(len(pts) - 1)]
    return lambda P: np.min([f(P) for f in fs], axis=0)


def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def compose(ops):
    """ops: [('u' | 's', sdf, k)] applied in order to the first ('u', sdf) -> one sdf"""
    def f(P):
        d = ops[0][1](P)
        for op, g, k in ops[1:]:
            d = smin(d, g(P), k) if op == 'u' else smax(d, -g(P), k)
        return d
    return f


def star_mesh(name, sdf, c, nu=176, nv=120, tmax=0.34, step=0.0012, part=0):
    """the outer surface of sdf seen from c: one vertex per (azimuth, polar) ray, at the outermost zero crossing"""
    c = np.array(tuple(c), float)
    th = np.linspace(0, math.tau, nu, endpoint=False); ph = np.linspace(0.0, math.pi, nv)
    TH, PH = np.meshgrid(th, ph[1:-1]); D = np.stack([np.sin(PH) * np.sin(TH), -np.sin(PH) * np.cos(TH), np.cos(PH)], -1).reshape(-1, 3)
    D = np.concatenate([D, [[0, 0, 1.0], [0, 0, -1.0]]]); n = len(D)
    ts = np.arange(tmax, 0.0, -step); hit = np.full(n, np.nan); prev = None
    for t in ts:  # outside in: the first sample inside is the outermost surface
        v = sdf(c + D * t)
        if prev is not None:
            new = np.isnan(hit) & (v <= 0) & (prev > 0); hit[new] = t + step * (-v[new]) / np.maximum(prev[new] - v[new], 1e-9)
        prev = v
    hit = np.where(np.isnan(hit), 0.01, hit)
    verts = c + D * hit[:, None]
    bm = bmesh.new(); vs = [bm.verts.new(tuple(p)) for p in verts]; rows = nv - 2; top, bot = n - 2, n - 1
    for j in range(rows - 1):
        for i in range(nu):
            a = j * nu + i; b = j * nu + (i + 1) % nu; c2 = (j + 1) * nu + (i + 1) % nu; d = (j + 1) * nu + i
            bm.faces.new((vs[a], vs[d], vs[c2], vs[b]))
    for i in range(nu):
        bm.faces.new((vs[top], vs[i], vs[(i + 1) % nu])); bm.faces.new((vs[bot], vs[(rows - 1) * nu + (i + 1) % nu], vs[(rows - 1) * nu + i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return K.from_bm(name, bm, part)


def _gauss(P, c, r):
    d = P - np.array(tuple(c)); return np.exp(-(d * d).sum(1) / (r * r))


def _seg_gauss(P, a, b, r):
    a = np.array(tuple(a)); b = np.array(tuple(b)); ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    d = P - (a + t[:, None] * ab); return np.exp(-(d * d).sum(1) / (r * r))


def displace(ob, fn):
    """push every vertex along its normal by fn(P, N) metres (numpy, vectorised)"""
    me = ob.data; me.update(); n = len(me.vertices); co = np.zeros(n * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    nv = np.zeros(n * 3, np.float32); me.vertices.foreach_get('normal', nv); nv = nv.reshape(-1, 3)
    d = fn(co.astype(np.float64), nv.astype(np.float64)); co = co + nv * d[:, None]
    me.vertices.foreach_set('co', co.astype(np.float32).ravel()); me.update()


def boolean(ob, cutter, op='DIFFERENCE'):
    m = ob.modifiers.new('bo', 'BOOLEAN'); m.operation = op; m.object = cutter; m.solver = 'EXACT'
    K.apply_mod(ob, m); bpy.data.objects.remove(cutter, do_unlink=True); bpy.context.view_layer.update()


def decimate(ob, tris):
    n = K.tri_count(ob)
    if n > tris:
        m = ob.modifiers.new('dc', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = tris / n; m.use_collapse_triangulate = True; K.apply_mod(ob, m)


def surface_y(ob, x, z, y0=-0.5):
    """the front surface of a mesh at (x, z), searching along +Y from y0"""
    bm = bmesh.new(); bm.from_mesh(ob.data); bvh = BVHTree.FromBMesh(bm); bm.free()
    hit = bvh.ray_cast(Vector((x, y0, z)), Vector((0, 1, 0)))
    return hit[0].y if hit[0] is not None else None


# ------------------------------------------------------------------ the head
def head_sdf(e, jaw_k=1.0, nose_k=1.0, brow_k=1.0, chin_k=1.0, cheek_k=1.0, neck=(1.43, 0.056), ears=True, extra=None):
    """the head as a signed distance function; e = the eye line's height. Proportions: a lean young man's head, about
    0.235 m chin to crown, 0.15 m wide at the temples."""
    def P(x, y, z): return (x, y, e + z)
    nk0, nr = neck
    ops = [('u', ell(P(0, 0.012, 0.018), (0.0735, 0.094, 0.088)), 0),
           ('u', ell(P(0, -0.03, 0.034), (0.065, 0.06, 0.062)), 0.02),  # forehead
           ('u', ell(P(0, -0.042, -0.044), (0.059, 0.056, 0.06)), 0.024),  # the mid-face block (maxilla, cheeks)
           ('u', cap(P(-0.044, -0.079 - 0.003 * brow_k, 0.021), P(0.044, -0.079 - 0.003 * brow_k, 0.021), 0.0085 * brow_k), 0.014),  # brow ridge
           ('u', ell(P(0, -0.063, -0.077), (0.032, 0.028, 0.026)), 0.016),  # the muzzle round the teeth
           ('u', cap((0, 0.008, nk0), P(0, 0.0, -0.06), nr * 1.07), 0.03)]  # neck
    for s in (1, -1):
        ops += [('u', ell(P(0.044 * s, -0.067, -0.022), (0.018 * cheek_k, 0.0145, 0.012)), 0.016),  # cheekbones
                ('u', ell(P(0.038 * s, -0.068, -0.048), (0.021, 0.018, 0.022)), 0.02),  # the young cheek's fullness
                ('u', chain([P(0.058 * s, -0.004, -0.066), P(0.057 * s, -0.012, -0.093), P(0.04 * s, -0.05, -0.109), P(0.0, -0.074, -0.113)], 0.012 * jaw_k, 0.011 * jaw_k), 0.022),  # the jaw line
                ('u', cap(P(0.054 * s, 0.016, -0.06), (0.011 * s, -0.036, nk0 + 0.02), 0.011), 0.012)]  # sternocleidomastoid
        if ears: ops.append(('u', ell(P(0.071 * s, 0.008, -0.008), (0.0085, 0.018, 0.028), rot=_rx(0.2)), 0.006))
    ops += [('u', ell(P(0, -0.0745 - 0.004 * chin_k, -0.105), (0.021, 0.0155, 0.017 + 0.002 * chin_k)), 0.012),  # chin
            ('u', ell((0, -0.043, nk0 + 0.075), (0.0085, 0.011, 0.014)), 0.008)]  # adam's apple
    # the nose: a narrow bridge, the tip's lobe, the alae; then the lips
    ops += [('u', cap(P(0, -0.083, 0.012), P(0, -0.1045 - 0.003 * nose_k, -0.045), 0.0054, 0.0076 * nose_k, sx=0.82), 0.007),
            ('u', ell(P(0, -0.1015 - 0.003 * nose_k, -0.052), (0.0102, 0.009, 0.0092)), 0.005)]
    for s in (1, -1): ops.append(('u', ell(P(0.0118 * s, -0.0925, -0.0565), (0.0078, 0.0085, 0.0068)), 0.004))
    ops += [('u', ell(P(0, -0.0868, -0.0765), (0.0225, 0.0085, 0.0062)), 0.0045), ('u', ell(P(0, -0.085, -0.0875), (0.0195, 0.009, 0.0066)), 0.0045)]
    ops += extra or []
    # carve: the eye sockets, the temples, the hollows under the cheekbones, the nostrils
    for s in (1, -1):
        ops += [('s', ell(P(0.0325 * s, -0.087, 0.0015), (0.0225, 0.0125, 0.0115)), 0.005),
                ('s', ell(P(0.084 * s, -0.045, 0.03), (0.015, 0.018, 0.02)), 0.018),
                ('s', ell(P(0.068 * s, -0.082, -0.07), (0.016, 0.016, 0.018)), 0.02),
                ('s', ell(P(0.0085 * s, -0.096, -0.0625), (0.0032, 0.0035, 0.0022)), 0.002)]
    return compose(ops)


def _rx(a):
    c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def head(e=1.665, name='head', part=0, tris=3600, mouth=True, eyes=True, eye_r=0.0126, eye_part=None, lid_part=None, lid_bone='lids',
         eye_bones=('eyeL', 'eyeR'), sculpt=None, res=(176, 120), **kw):
    """a believable adult head whose eye line is at height e. Returns (mesh, hard, L): hard = [eyeballs, lid shells],
    L = landmarks for the rig and the painter (eye centres, the mouth line, the jaw pivot, nose tip, chin, brows)."""
    c = Vector((0, 0, e)); sdf = head_sdf(e, **kw)
    ob = star_mesh(name, sdf, (0, -0.01, e - 0.03), nu=res[0], nv=res[1], part=part)
    def P(x, y, z): return c + V(x, y, z)
    def sculpt_fn(Pp, N):
        d = np.zeros(len(Pp))
        for s in (1, -1):
            d -= 0.0013 * _seg_gauss(Pp, P(0.017 * s, -0.094, -0.058), P(0.029 * s, -0.086, -0.083), 0.004)  # nasolabial fold
            d += 0.0009 * _seg_gauss(Pp, P(0.0042 * s, -0.098, -0.063), P(0.0055 * s, -0.098, -0.072), 0.0018)  # philtrum ridges
            d -= 0.0012 * _gauss(Pp, P(0.0325 * s, -0.087, 0.0125), 0.006)  # the lid crease under the brow
        d -= 0.0022 * _seg_gauss(Pp, P(-0.013, -0.088, -0.096), P(0.013, -0.088, -0.096), 0.004)  # under the lower lip
        d -= 0.0012 * _gauss(Pp, P(0, -0.086, 0.028), 0.01)  # the glabella
        if sculpt: d += sculpt(Pp, N)
        return d
    displace(ob, sculpt_fn)
    L = {'c': c, 'mouth_z': e - 0.0818, 'jaw': P(0, -0.008, -0.05), 'nose': P(0, -0.112, -0.052), 'chin': P(0, -0.083, -0.11),
         'browL': P(0.032, -0.088, 0.02), 'browR': P(-0.032, -0.088, 0.02)}
    hard = []
    if eyes:
        for s, nm in ((1, 0), (-1, 1)):
            ex = 0.0325 * s; ec = V(ex, -0.0842 + eye_r, e + 0.001); L['eye' + 'LR'[nm]] = ec  # the cornea just behind the brow's plane
            ball = K.ellipsoid('eye', ec, (eye_r, eye_r, eye_r), seg=14, rings=10, part=eye_part if eye_part is not None else part, bone=eye_bones[nm])
            hard.append(ball)
            hard.append(lid_shell(ec, eye_r + 0.0012, s, part=lid_part if lid_part is not None else part, bone=lid_bone))
    if mouth: boolean(ob, mouth_cutter(c, L['mouth_z']))
    decimate(ob, tris)
    K.set_part(ob, part)
    return ob, hard, L


def lid_shell(ec, r, s, part=0, bone='lids', open_=0.15):
    """the upper eyelid: a spherical cap from under the brow down to an almond rim a little above the eye's middle"""
    bm = bmesh.new(); IN = bm.faces.layers.int.new('inner'); nu, nv = 13, 6; rows = []  # inner = 1 on the rim row: the lash line
    for j in range(nv):
        ring = []
        for i in range(nu):
            u = i / (nu - 1); az = (u - 0.5) * 2.3
            lo = open_ + 0.16 * math.cos(az * 1.25) - 0.05 * s * math.sin(az)  # the rim: high in the middle (almond), the outer corner lower
            el = lo + (1.15 - lo) * (j / (nv - 1)) ** 1.2
            d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
            ring.append(bm.verts.new(ec + d * r * (1 + 0.05 * (1 - j / (nv - 1)))))
        rows.append(ring)
    for j in range(nv - 1):
        for i in range(nu - 1): f = bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i])); f[IN] = 1 if j == 0 else 0
    for f in bm.faces:
        f.normal_update()
        if f.normal.dot(f.calc_center_median() - ec) < 0: f.normal_flip()
    ob = K.from_bm('lid', bm, part, bone)
    m = ob.modifiers.new('so', 'SOLIDIFY'); m.thickness = 0.0014; m.offset = 1.0; K.apply_mod(ob, m)
    return ob


def mouth_cutter(c, mz, w=0.0205, gap=0.0009, depth=0.03):
    """a thin lens-shaped slab along the lip line, curved round the dental arch: the mouth slit"""
    bm = bmesh.new(); n = 16; top, bot, topb, botb = [], [], [], []
    for i in range(n + 1):
        u = (i / n - 0.5) * 2; x = u * w; th = gap * (1 - u * u) ** 0.5 + 0.0002
        yf = c.y - 0.104 + 0.02 * u * u; zc = mz + 0.0015 * u * u
        top.append(bm.verts.new((x, yf, zc + th))); bot.append(bm.verts.new((x, yf, zc - th)))
        topb.append(bm.verts.new((x * 0.85, yf + depth, zc + th * 2 + 0.002))); botb.append(bm.verts.new((x * 0.85, yf + depth, zc - th * 2 - 0.002)))
    for i in range(n):
        bm.faces.new((top[i], top[i + 1], topb[i + 1], topb[i])); bm.faces.new((bot[i + 1], bot[i], botb[i], botb[i + 1]))
        bm.faces.new((top[i + 1], top[i], bot[i], bot[i + 1])); bm.faces.new((topb[i], topb[i + 1], botb[i + 1], botb[i]))
    bm.faces.new((top[0], topb[0], botb[0], bot[0])); bm.faces.new((top[n], bot[n], botb[n], topb[n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return K.from_bm('mouthcut', bm)


# ---------------------------------------------------------------- shared by the Greek figures: strand locks and their paint
def strand_tube(name, path, w0, w1, t0, t1, up, lid, n=13, sides=6, tip=0.3, part=0, bone=None, root=0.45):
    """a flattened tapering lock (hair, beard, fur, a tuft) along path: w across, t thick (along `up` at the root);
    point attributes fu = lid * 10 + across (-1..1), fv = root (0) -> tip (1) for paint_strands"""
    pts = K.catmull([Vector(tuple(p)) for p in path], n); Fr = K.rmf(pts, up)
    bm = bmesh.new(); FU = bm.verts.layers.float.new('fu'); FV = bm.verts.layers.float.new('fv'); rings = []
    for i, (p, (t, nn, bb)) in enumerate(zip(pts, Fr)):
        u = i / (n - 1); tp = max(0.06, min(1.0, (1 - u) / tip) ** 0.75) if u > 1 - tip else 1.0
        w = (w0 + (w1 - w0) * min(1.0, u * 1.6)) * tp; th = (t0 + (t1 - t0) * u) * tp * (root + (1 - root) * min(1.0, u * 6)); ring = []
        for k in range(sides):
            a = k / sides * math.tau; v = bm.verts.new(p + nn * (math.cos(a) * th) + bb * (math.sin(a) * w)); v[FU] = lid * 10 + math.sin(a); v[FV] = u; ring.append(v)
        rings.append(ring)
    for i in range(n - 1):
        for k in range(sides): bm.faces.new((rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]))
    for r in (rings[0], rings[-1]): bm.faces.new(r)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return K.from_bm(name, bm, part, bone)


def paint_strands(pt, sel, R, k_ao=0.9, sheen=0.2, root_dark=0.16, n1=2.6, n2=6.5, L0=0.0, dither=0.3, tip=None, tip_from=0.8):
    """strands along each strand_tube (fu across, fv along): partings, shadowed roots, lighter ends, a soft sheen band"""
    if not sel.any(): return
    fu, fv = pt.ex['fu'], pt.ex['fv']; lid = np.round(fu / 10.0); ac = fu - lid * 10; hs = (np.sin(lid * 12.9898) * 43758.5453) % 1
    s1 = np.sin(ac * math.pi * n1 + hs * 6.28 + fv * 2.2); s2 = np.sin(ac * math.pi * n2 + hs * 3.0 + fv * 4.0)
    band = np.exp(-((pt.N[:, 2] - 0.5) / 0.2) ** 2) * (fv < 0.7)
    L = pt.base_L(k_ao=k_ao) + L0 + (fv - 0.45) * root_dark - (s1 < -0.55) * 0.15 + (s2 > 0.8) * 0.06 + band * sheen * (s1 > -0.3) + (hs - 0.5) * 0.08 - (np.abs(ac) > 0.92) * 0.07
    if tip is not None: pt.put(sel & (fv > tip_from + (hs - 0.5) * 0.1), tip, L, rough=0.55, dither=dither)
    pt.put(sel & (s2 > 0.9) & (band > 0.45), R, L + 0.16, rough=0.45, dither=0.2)
    pt.put(sel, R, L, rough=0.5, dither=dither)


def scale_about(objs, c, k):
    """scale built parts about c (a head made at human size, worn by a bigger or smaller figure)"""
    M = Matrix.Translation(c) @ Matrix.Scale(k, 4) @ Matrix.Translation(-c)
    for o in objs: o.data.transform(M); o.data.update()


def texture_scaled(ob, name, size, paint, scale_parts=None, ao_dist=0.25, part_attr='part'):
    """PA.texture with some parts scaled about a centre for the unwrap only (more texels on a face, fewer on a lining)"""
    import paint as PA
    me = ob.data; co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co0 = co.copy(); co = co.reshape(-1, 3)
    if scale_parts:
        pa = np.zeros(len(me.polygons), np.int64); me.attributes[part_attr].data.foreach_get('value', pa); vpart = np.full(len(me.vertices), -1)
        for p in me.polygons:
            for vi in p.vertices: vpart[vi] = pa[p.index]
        for part, (f, c) in scale_parts.items():
            sel = vpart == part; co[sel] = np.array(tuple(c)) + (co[sel] - np.array(tuple(c))) * f
        me.vertices.foreach_set('co', co.ravel()); me.update()
    PA.unwrap(ob)
    me.vertices.foreach_set('co', co0); me.update()
    ao = PA.bake_ao(ob, size, dist=ao_dist); S = PA.surface(ob, size, ao); pt = PA.Painter(S); paint(pt)
    left = (~pt.done).sum()
    if left: pt.put(~pt.done, PA.ramp('#3a3030', '#6a5a50'), pt.base_L())
    rgb, orm, em, has_em = pt.finish(size); PA.material(ob, name, rgb, orm, em if has_em else None)
    print(f'  painted {pt.n} texels ({100 * pt.n / size / size:.0f}% of the atlas)'); return pt


def wrap_ring(body, c, normal, rx, ry, n=32, off=0.01, xdir=None):
    """points hugging body's surface round a (tilted) loop: rays from an ellipse (rx, ry) about c in the plane of
    `normal` in towards the loop's axis; each hit is pushed `off` out along the ray"""
    me = body.data; bvh = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    nrm = Vector(normal).normalized(); xd = (Vector(xdir) if xdir else nrm.orthogonal()).normalized(); xd = (xd - nrm * nrm.dot(xd)).normalized(); yd = nrm.cross(xd)
    pts = []
    for k in range(n):
        a = k / n * math.tau; d = (xd * math.cos(a) * rx + yd * math.sin(a) * ry); o = Vector(c) + d * 3.0
        hit = bvh.ray_cast(o, -d.normalized(), d.length * 3.0)
        pts.append((hit[0] + d.normalized() * off) if hit[0] is not None else Vector(c) + d)
    return pts
