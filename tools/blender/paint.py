# LERFOLESE - pixel-art texture painting for the Blender models (tools/blender/kit.py builds the meshes).
# unwrap(ob)            smart-UV atlas (consistent texel density)
# bake_ao(ob, size)     Cycles ambient-occlusion bake -> float array
# surface(ob, size)     every texel rasterised back to its bind-pose point, normal, convexity, part id and UV island
# Painter               numpy material styles that return colour, roughness, metalness and emission per texel. Each
#                       style works out a LIGHTNESS from structure (scale rims, leaf sheets, tesserae, weave, vanes),
#                       wear (convex edges) and grime (occlusion), then picks a colour from a hand-set RAMP with a
#                       4x4 Bayer dither, so the result is stepped, clustered pixel art rather than smooth gradients.
# material(ob, ...)     images -> a Principled BSDF the glTF exporter writes as baseColor + metallicRoughness + emissive
import bpy, bmesh, math
import numpy as np
from mathutils import Vector

BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16.0


def hexc(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32) / 255.0


def ramp(*hexes):
    return np.stack([hexc(h) for h in hexes])


# ------------------------------------------------------------------ atlas
def unwrap(ob, margin=0.003, angle=66):
    from kit import activate
    activate(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    try: bpy.ops.uv.pack_islands(margin=margin, rotate=True, shape_method='CONCAVE', margin_method='FRACTION')
    except TypeError: bpy.ops.uv.pack_islands(margin=margin, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')


def bake_ao(ob, size=512, samples=24, dist=0.35):
    """Cycles AO into a float image (white = open, dark = occluded)"""
    from kit import activate
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.device = 'CPU'
    if not sc.world: sc.world = bpy.data.worlds.new('bakeworld')
    sc.world.light_settings.distance = dist
    img = bpy.data.images.new('ao_bake', size, size, float_buffer=True)
    mat = bpy.data.materials.new('bake'); mat.use_nodes = True; nd = mat.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = img; mat.node_tree.nodes.active = nd
    ob.data.materials.clear(); ob.data.materials.append(mat)
    activate(ob); sc.render.bake.margin = 3; sc.render.bake.use_clear = True
    bpy.ops.object.bake(type='AO')
    a = np.array(img.pixels[:], dtype=np.float32).reshape(size, size, 4)[:, :, 0]
    ob.data.materials.clear(); bpy.data.images.remove(img); bpy.data.materials.remove(mat)
    return a  # row 0 = v 0 (bottom)


def surface(ob, size=512, ao=None, extra=None):
    """rasterise every UV triangle: per texel the bind-pose position, smooth normal, face normal, convexity, part, mask.
    extra: {name: per-vertex float array} interpolated too (e.g. a body coordinate)."""
    me = ob.data; me.calc_loop_triangles()
    nv = len(me.vertices); co = np.zeros(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    vn = np.zeros(nv * 3, np.float32); me.vertices.foreach_get('normal', vn); vn = vn.reshape(-1, 3)
    # convexity per vertex: how far the neighbours fall below the vertex's tangent plane (+ convex edge, - crease)
    ev = np.zeros(len(me.edges) * 2, np.int64); me.edges.foreach_get('vertices', ev); ev = ev.reshape(-1, 2)
    acc = np.zeros(nv, np.float32); cnt = np.zeros(nv, np.float32)
    for a, b in ((0, 1), (1, 0)):
        d = co[ev[:, b]] - co[ev[:, a]]; l = np.linalg.norm(d, axis=1) + 1e-6; s = -(d * vn[ev[:, a]]).sum(1) / l
        np.add.at(acc, ev[:, a], s); np.add.at(cnt, ev[:, a], 1)
    cvx = acc / np.maximum(1, cnt)
    nt = len(me.loop_triangles); tl = np.zeros(nt * 3, np.int64); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
    tv = np.zeros(nt * 3, np.int64); me.loop_triangles.foreach_get('vertices', tv); tv = tv.reshape(-1, 3)
    tp = np.zeros(nt, np.int64); me.loop_triangles.foreach_get('polygon_index', tp)
    uvl = me.uv_layers.active.data; uv = np.zeros(len(uvl) * 2, np.float32); uvl.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    pa = me.attributes.get('part'); part_p = np.zeros(len(me.polygons), np.int64)
    if pa: pa.data.foreach_get('value', part_p)
    ia = me.attributes.get('inner'); inner_p = np.zeros(len(me.polygons), np.int64)
    if ia and ia.domain == 'FACE': ia.data.foreach_get('value', inner_p)
    for nm in ('fu', 'fv'):  # plate-local coordinates (point attributes) ride along as extras
        at = me.attributes.get(nm)
        if at and at.domain == 'POINT':
            arr = np.zeros(nv, np.float32); at.data.foreach_get('value', arr); extra = dict(extra or {}); extra[nm] = arr
    fnrm = np.zeros(len(me.polygons) * 3, np.float32); me.polygons.foreach_get('normal', fnrm); fnrm = fnrm.reshape(-1, 3)
    S = size; P = np.zeros((S, S, 3), np.float32); N = np.zeros((S, S, 3), np.float32); FN = np.zeros((S, S, 3), np.float32)
    C = np.zeros((S, S), np.float32); PT = np.full((S, S), -1, np.int64); IN = np.zeros((S, S), np.int64); M = np.zeros((S, S), bool); TRI = np.full((S, S), -1, np.int64)
    EX = {k: np.zeros((S, S), np.float32) for k in (extra or {})}
    for t in range(nt):
        u = uv[tl[t]] * S - 0.5  # texel centres at integer coords
        x0 = int(max(0, math.floor(u[:, 0].min() - 0.5))); x1 = int(min(S - 1, math.ceil(u[:, 0].max() + 0.5)))
        y0 = int(max(0, math.floor(u[:, 1].min() - 0.5))); y1 = int(min(S - 1, math.ceil(u[:, 1].max() + 0.5)))
        if x1 < x0 or y1 < y0: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        a, b, c = u[0], u[1], u[2]; den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-12: continue
        w0 = ((b[1] - c[1]) * (xs - c[0]) + (c[0] - b[0]) * (ys - c[1])) / den; w1 = ((c[1] - a[1]) * (xs - c[0]) + (a[0] - c[0]) * (ys - c[1])) / den; w2 = 1 - w0 - w1
        e = -0.02; inside = (w0 >= e) & (w1 >= e) & (w2 >= e)
        if not inside.any(): continue
        yy, xx = ys[inside], xs[inside]; W = np.stack([w0[inside], w1[inside], w2[inside]], 1).clip(0, 1); W /= W.sum(1, keepdims=True)
        vi = tv[t]; P[yy, xx] = W @ co[vi]; nn = W @ vn[vi]; N[yy, xx] = nn / (np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9)
        C[yy, xx] = W @ cvx[vi]; PT[yy, xx] = part_p[tp[t]]; IN[yy, xx] = inner_p[tp[t]]; FN[yy, xx] = fnrm[tp[t]]; M[yy, xx] = True; TRI[yy, xx] = t
        for k, arr in (extra or {}).items(): EX[k][yy, xx] = W @ arr[vi]
    return {'P': P, 'N': N, 'FN': FN, 'C': C, 'part': PT, 'inner': IN, 'mask': M, 'ao': ao if ao is not None else np.ones((S, S), np.float32), 'size': S, 'ex': EX, 'tri': TRI}


def dilate(img, mask, n=6):
    """grow painted texels into the gutters (no seams under mip-mapping)"""
    img = img.copy(); m = mask.copy()
    for _ in range(n):
        acc = np.zeros_like(img); cnt = np.zeros(m.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            sm = np.roll(np.roll(m, dy, 0), dx, 1); si = np.roll(np.roll(img, dy, 0), dx, 1)
            acc[sm] += si[sm]; cnt[sm] += 1
        grow = (~m) & (cnt > 0); img[grow] = acc[grow] / cnt[grow][..., None] if img.ndim == 3 else acc[grow] / cnt[grow]; m = m | grow
    return img


# ------------------------------------------------------------------ noise (vectorised)
def _h3(ix, iy, iz, s=0.0):
    h = np.sin(ix * 127.1 + iy * 311.7 + iz * 74.7 + s * 19.19) * 43758.5453; return h - np.floor(h)


def vnoise(p, s=0.0):
    """value noise on (N, 3) points, 0..1"""
    i = np.floor(p); f = p - i; f = f * f * (3 - 2 * f); ix, iy, iz = i[:, 0], i[:, 1], i[:, 2]
    def h(a, b, c): return _h3(ix + a, iy + b, iz + c, s)
    x00 = h(0, 0, 0) * (1 - f[:, 0]) + h(1, 0, 0) * f[:, 0]; x10 = h(0, 1, 0) * (1 - f[:, 0]) + h(1, 1, 0) * f[:, 0]
    x01 = h(0, 0, 1) * (1 - f[:, 0]) + h(1, 0, 1) * f[:, 0]; x11 = h(0, 1, 1) * (1 - f[:, 0]) + h(1, 1, 1) * f[:, 0]
    y0 = x00 * (1 - f[:, 1]) + x10 * f[:, 1]; y1 = x01 * (1 - f[:, 1]) + x11 * f[:, 1]; return y0 * (1 - f[:, 2]) + y1 * f[:, 2]


def fbm(p, o=3, s=0.0):
    a, t, w = 0.0, 0.0, 1.0
    for k in range(o): a = a + vnoise(p * (2 ** k), s + k) * w; t += w; w *= 0.5
    return a / t


def cells2(u, v, jitter=0.8, s=0.0):
    """2D cellular: F1, F2, cell hash, cell centre (cu, cv)"""
    iu, iv = np.floor(u), np.floor(v); best = np.full(u.shape, 9.0); sec = np.full(u.shape, 9.0); hid = np.zeros(u.shape); cu = np.zeros(u.shape); cv = np.zeros(u.shape)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            gu, gv = iu + a, iv + b; ju = gu + 0.5 + (_h3(gu, gv, 1, s) - 0.5) * jitter; jv = gv + 0.5 + (_h3(gu, gv, 2, s) - 0.5) * jitter
            d = np.hypot(u - ju, v - jv); nb = d < best
            sec = np.where(nb, best, np.minimum(sec, d)); hid = np.where(nb, _h3(gu, gv, 3, s), hid); cu = np.where(nb, ju, cu); cv = np.where(nb, jv, cv); best = np.where(nb, d, best)
    return best, sec, hid, cu, cv


def triplanar(P, N, scale=1.0):
    """2D coords for patterns: the plane facing the normal's dominant axis (no blending: crisp pixels)"""
    ax = np.abs(N).argmax(1); u = np.where(ax == 0, P[:, 1], P[:, 0]); v = np.where(ax == 2, P[:, 1], P[:, 2])
    return u * scale, v * scale, ax


# ------------------------------------------------------------------ the painter
class Painter:
    """paint(ctx) where ctx = surface(...) ; zones: assign(name, boolean mask over texels); then styles write rgb/orm/em"""
    def __init__(self, S):
        self.S = S; m = S['mask']; self.idx = np.nonzero(m); n = len(self.idx[0]); self.n = n
        g = lambda a: a[self.idx]
        self.P = g(S['P']).astype(np.float64); self.N = g(S['N']).astype(np.float64); self.FN = g(S['FN']).astype(np.float64); self.C = g(S['C']).astype(np.float64)
        self.ao = g(S['ao']).astype(np.float64); self.part = g(S['part']); self.inner = g(S['inner']) > 0; self.ex = {k: g(v).astype(np.float64) for k, v in S['ex'].items()}
        self.ty, self.tx = self.idx; self.bay = BAYER[self.ty % 4, self.tx % 4]
        self.rgb = np.zeros((n, 3)); self.rough = np.full(n, 0.85); self.metal = np.zeros(n); self.em = np.zeros((n, 3)); self.done = np.zeros(n, bool)
        self.light = 0.5 + 0.10 * self.N[:, 2] - 0.03 * self.N[:, 1]  # a soft painted top-light, as on the beasts (the game lights it for real)
        self.wear = np.clip(self.C * 6.0, 0, 1)  # convex edges
        self.grime = np.clip((0.82 - self.ao) * 2.2, 0, 1)  # occluded hollows

    def put(self, sel, R, L, rough=0.85, metal=0.0, em=None, dither=0.7):
        """write ramp R at lightness L (0..1) with Bayer dither into the selected texels"""
        sel = sel & ~self.done
        if not sel.any(): return sel
        n = len(R); x = np.clip(L[sel] if np.ndim(L) else np.full(sel.sum(), L), 0, 1) * (n - 1) + (self.bay[sel] - 0.5) * dither
        k = np.clip(np.round(x), 0, n - 1).astype(int); self.rgb[sel] = R[k]
        self.rough[sel] = rough[sel] if np.ndim(rough) else rough; self.metal[sel] = metal[sel] if np.ndim(metal) else metal
        if em is not None: self.em[sel] = em[sel] if np.ndim(em) == 2 and len(em) == self.n else em
        self.done |= sel; return sel

    def base_L(self, sel=None, k_ao=0.55, k_light=1.0):
        return 0.5 + (self.light - 0.5) * k_light - (1 - self.ao) * k_ao

    def finish(self, size):
        S = size; rgb = np.zeros((S, S, 3), np.float32); orm = np.zeros((S, S, 3), np.float32); em = np.zeros((S, S, 3), np.float32)
        rgb[self.idx] = self.rgb; orm[self.idx] = np.stack([np.ones(self.n), self.rough, self.metal], 1); em[self.idx] = self.em
        m = self.S['mask']; return dilate(rgb, m), dilate(orm, m), dilate(em, m), bool(self.em.max() > 0.01)


def image(name, arr, srgb=True):
    S = arr.shape[0]; img = bpy.data.images.new(name, S, S, alpha=False)
    if not srgb: img.colorspace_settings.name = 'Non-Color'
    rgba = np.concatenate([arr, np.ones((S, S, 1), np.float32)], 2).astype(np.float32); img.pixels.foreach_set(rgba.ravel()); img.pack(); img.file_format = 'PNG'
    return img


def material(ob, name, rgb, orm, em=None):
    """one Principled BSDF: base colour, metallic-roughness (G rough, B metal) and an optional emission map. At 1024 the
    colour map keeps every texel; occlusion-roughness-metal and emission (broad zones) are stored at half size."""
    if rgb.shape[0] >= 1024:
        orm = orm[::2, ::2].copy()
        if em is not None: em = em[::2, ::2].copy()
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = image(name + '_col', rgb); t.interpolation = 'Closest'; nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    o = nt.nodes.new('ShaderNodeTexImage'); o.image = image(name + '_orm', orm, False); o.interpolation = 'Closest'
    sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(o.outputs['Color'], sp.inputs['Color'])
    nt.links.new(sp.outputs['Green'], bsdf.inputs['Roughness']); nt.links.new(sp.outputs['Blue'], bsdf.inputs['Metallic'])
    if em is not None:
        e = nt.nodes.new('ShaderNodeTexImage'); e.image = image(name + '_em', em); e.interpolation = 'Closest'; nt.links.new(e.outputs['Color'], bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = 1.0
    ob.data.materials.clear(); ob.data.materials.append(m); return m


def texture(ob, name, size, paint, extra=None, ao_dist=0.35):
    """unwrap, bake AO, rasterise, paint(Painter) and build the material; returns the Painter"""
    unwrap(ob); ao = bake_ao(ob, size, samples=16 if size > 512 else 24, dist=ao_dist); S = surface(ob, size, ao, extra); pt = Painter(S); paint(pt)
    left = (~pt.done).sum()
    if left: pt.put(~pt.done, ramp('#3a3030', '#6a5a50', '#9a8a78'), pt.base_L())
    rgb, orm, em, has_em = pt.finish(size); material(ob, name, rgb, orm, em if has_em else None)
    print(f'  painted {pt.n} texels ({100 * pt.n / size / size:.0f}% of the atlas)'); return pt
