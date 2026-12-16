# LERFOLESE - the LEFT battle HUD as Blender models (one hud.glb, shipped as assets/models/ui/pack.b64.json).
#   blender -b --factory-startup --python tools/blender/ui_hud.py [-- --out=/tmp/lerfolese_ui]
# Every object is the static, hand-crafted shell of an instrument; the live parts stay in JS (sand, glass, coins,
# the mercury column, Alagard lettering on the cartouche faces). Coordinates follow the JS classes exactly:
# Blender Z = three.js Y (up), Blender -Y = three.js +Z (toward the camera). One atlas per object, painted texel by
# texel in numpy (paint.py): turned walnut, patinated brass, cork, sealing wax, twine, saddle leather, wool.
# Nodes: hg_frame (src/ui3d/instruments.js Hourglass), jar_seal (CoinJar), th_board + th_wheel (heat.js ThermoGauge),
#        pk_body + pk_flap (backpack.js), tray (kit.js Pile), bz_hp + bz_gold (hud.js cartouche bezels).
import bpy, bmesh, math, os, sys, json, base64, subprocess
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector, Matrix
import kit
from kit import lathe, tube, join, set_part, from_bm, TAU, REPO
from paint import ramp, fbm, vnoise, cells2, triplanar, _h3, texture

A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUTD = next((x.split('=', 1)[1] for x in A if x.startswith('--out=')), '/tmp/lerfolese_ui')
WALNUT, BRASS, CORK, WAX, TWINE, LEATHER, STRAP, WOOL = 1, 2, 3, 4, 5, 6, 7, 8

# ------------------------------------------------------------------ geometry helpers (three.js coords in, Blender out)
def B(x, y, z): return (x, -z, y)


def lat(name, prof, sides=8, x=0.0, y=0.0, z=0.0, part=WALNUT, rot=0.0, lobe=None, cap=True, flip=False):
    """surface of revolution about three.js Y, profile [(r, y)] relative to (x, y, z)"""
    pr = [(r, -h if flip else h) for r, h in prof]
    if flip: pr = pr[::-1]
    return lathe(name, [(r, h + y) for r, h in pr], sides, c=(x, -z, 0), part=part, rot=rot, lobe=lobe, cap=cap)


def ring(name, R, r, y=0.0, x=0.0, z=0.0, sides=10, seg=5, part=BRASS):
    prof = [(R + r * math.cos(a), r * math.sin(a)) for a in [i / seg * TAU for i in range(seg)]]
    return lat(name, prof + [prof[0]], sides, x, y, z, part, cap=False)


def box(name, sx, sy, sz, c=(0, 0, 0), part=WALNUT, bev=0.02, seg=1, rot=None):
    """box sized in three.js axes (sx along X, sy along Y, sz along Z) centred at c"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * sx, v.co.y * sz, v.co.z * sy))
    if bev > 0: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bev, sx * 0.45, sy * 0.45, sz * 0.45), segments=seg, profile=0.5, affect='EDGES')
    if rot is not None:
        bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(), matrix=rot)
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(B(*c)))
    return from_bm(name, bm, part)


def turn(ob, rx=0.0, ry=0.0, rz=0.0, about=(0, 0, 0)):
    """rotate a built object's mesh about a pivot, angles about three.js X / Y / Z"""
    m = Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(-rz, 4, 'Y') @ Matrix.Rotation(ry, 4, 'Z')
    p = Vector(B(*about)); ob.data.transform(Matrix.Translation(p) @ m @ Matrix.Translation(-p)); ob.data.update(); return ob


def rect_sweep(name, w, h, prof, part=WALNUT, c=(0, 0, 0)):
    """a moulded rectangular frame: profile [(d outward from the w x h opening, z toward the camera)], closed loop"""
    bm = bmesh.new(); loops = []
    for d, z in prof:
        hx, hy = w / 2 + d, h / 2 + d
        loops.append([bm.verts.new(Vector(B(c[0] + sx * hx, c[1] + sy * hy, c[2] + z))) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    n = len(loops)
    for i in range(n):
        a, b = loops[i], loops[(i + 1) % n]
        for k in range(4): bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bm(name, bm, part)


def boss(name, x, y, z, r=0.1, part=BRASS, sides=8, face=1):
    """a small turned rosette/rivet facing the camera"""
    ob = lat(name, [(0.0005, 0), (r, 0), (r * 0.92, r * 0.25), (r * 0.62, r * 0.42), (r * 0.5, r * 0.6), (r * 0.2, r * 0.72), (0.0005, r * 0.74)], sides, part=part, rot=math.pi / sides)
    turn(ob, rx=math.pi / 2 * face); ob.data.transform(Matrix.Translation(Vector(B(x, y, z)))); return ob


def extrude_outline(name, pts, z0, z1, part=WALNUT):
    """a flat outline [(x, y)] (three.js XY) extruded from z0 (back) to z1 (front)"""
    bm = bmesh.new(); back = [bm.verts.new(Vector(B(x, y, z0))) for x, y in pts]; front = [bm.verts.new(Vector(B(x, y, z1))) for x, y in pts]
    bm.faces.new(back[::-1]); bm.faces.new(front); n = len(pts)
    for i in range(n): bm.faces.new((back[i], back[(i + 1) % n], front[(i + 1) % n], front[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return from_bm(name, bm, part)


def bevel_mod(ob, w=0.02, seg=1, ang=40):
    m = ob.modifiers.new('bv', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(ang); kit.apply_mod(ob, m); return ob


def tri_all(ob):
    m = ob.modifiers.new('tr', 'TRIANGULATE'); kit.apply_mod(ob, m); return ob


# ------------------------------------------------------------------ pixel-art material styles
R_WAL = ramp('#140805', '#221008', '#34190c', '#4a2412', '#623218', '#7c4220', '#98572c', '#b47040', '#cc8c56')
R_BRASS = ramp('#24140a', '#3e260c', '#644012', '#8c601c', '#b2842a', '#d0a43c', '#e8c464', '#f6e2a0', '#fff4d4')
R_VERD = ramp('#163028', '#22463a', '#346450', '#4e8668', '#78ac8a')
R_CORK = ramp('#3a2212', '#5a381e', '#7c522c', '#9c6c3c', '#ba8a52', '#d4a86c', '#e8c48a')
R_WAX = ramp('#1a0204', '#32060a', '#520c10', '#741616', '#982018', '#ba3424', '#d85238', '#f08a68')
R_TWINE = ramp('#2e2010', '#4a361c', '#6a5230', '#8a6e44', '#a88a5a', '#c6a874', '#dcc290')
R_LEATH = ramp('#1a0c08', '#2a140c', '#3e2012', '#56301a', '#6e4224', '#88562e', '#a26e3c', '#ba8850')
R_STRAP = ramp('#120806', '#1e0e08', '#2e180e', '#422414', '#58321c', '#704426')
R_WOOL = ramp('#4a3a2a', '#6e5a40', '#968060', '#b8a27e', '#d4c09c', '#ece0c2')
R_WOOLR = ramp('#2a0a0a', '#4a1010', '#6e1a14', '#902a1c', '#b04028')
R_GRIME = ramp('#0e0806', '#1a100a', '#281a10')


def hsh(pt, s): return _h3(pt.tx.astype(float), pt.ty.astype(float), s)


def walnut(pt, sel, axis=2):
    """turned / planed walnut: warped grain lines along `axis`, pores, figure, varnish catching the edges, dirt in the cavities"""
    P = pt.P; o = [i for i in range(3) if i != axis]
    warp = fbm(P * np.array([2.0, 2.0, 2.0]) * np.where(np.arange(3) == axis, 0.35, 1.0), 3, 2.0)
    g = np.sin((P[:, o[0]] * 1.0 + P[:, o[1]] * 0.7) * 46.0 + warp * 9.0)
    fig = fbm(P * 5.0, 2, 4.0)
    L = pt.base_L(k_ao=0.75) + 0.14 * (g > 0.55) - 0.12 * (g < -0.75) + (fig - 0.5) * 0.22 + pt.wear * 0.34
    pores = (hsh(pt, 3.0) > 0.95) & (g > -0.2)
    pt.put(sel & (pt.grime > 0.55), R_GRIME, 0.6 - pt.grime * 0.4, rough=0.9)
    pt.put(sel & pores, R_WAL, L - 0.25, rough=0.7)
    pt.put(sel & (pt.wear > 0.55) & (hsh(pt, 5.0) > 0.55), R_WAL, L + 0.2, rough=0.35)  # varnish glints on the turned beads
    return pt.put(sel, R_WAL, L, rough=0.55)


def brass(pt, sel):
    P = pt.P; n = fbm(P * 11.0, 3, 7.0)
    L = pt.base_L(k_ao=0.8) + pt.wear * 0.45 + (vnoise(P * 34.0, 2.0) - 0.5) * 0.12 + pt.N[:, 2] * 0.1 - 0.06
    pt.put(sel & (pt.grime > 0.3) & (n > 0.5), R_VERD, 0.3 + n * 0.6 - pt.grime * 0.3, rough=0.85)
    pt.put(sel & (hsh(pt, 9.0) > 0.985) & (pt.wear > 0.2), R_BRASS, 1.0, rough=0.2, metal=0.6)
    pt.put(sel & (n < 0.3) & (pt.wear < 0.25), R_BRASS, L - 0.18, rough=0.5, metal=0.4)  # tarnish
    return pt.put(sel, R_BRASS, L, rough=0.34, metal=0.5)


def cork(pt, sel):
    u, v, ax = triplanar(pt.P, pt.N, 38.0); f1, f2, hid, _, _ = cells2(u, v, 0.9, 1.0)
    L = pt.base_L(k_ao=0.6) + (hid - 0.5) * 0.35 + pt.wear * 0.2
    pt.put(sel & (f1 < 0.16), R_CORK, L - 0.38, rough=0.95)
    return pt.put(sel, R_CORK, L, rough=0.9)


def wax(pt, sel):
    n = fbm(pt.P * 16.0, 2, 3.0)
    L = pt.base_L(k_ao=0.6) + pt.wear * 0.4 + pt.N[:, 2] * 0.12 + (n - 0.5) * 0.16
    pt.put(sel & (pt.wear > 0.45) & (hsh(pt, 4.0) > 0.6), R_WAX, 1.0, rough=0.15)  # the glossy skin of cooled wax
    return pt.put(sel, R_WAX, L, rough=0.3)


def twine(pt, sel):
    P = pt.P; th = np.arctan2(P[:, 1], P[:, 0]); s = np.sin(th * 64.0 + P[:, 2] * 140.0)
    L = pt.base_L(k_ao=0.6) + 0.18 * (s > 0.3) - 0.2 * (s < -0.6) + (hsh(pt, 6.0) - 0.5) * 0.12
    return pt.put(sel, R_TWINE, L, rough=0.95)


def leather(pt, sel, R=R_LEATH, stitch=True):
    P = pt.P; n = fbm(P * 20.0, 3, 8.0); cr = np.abs(np.sin(fbm(P * 3.0, 2, 1.0) * 30.0))
    L = pt.base_L(k_ao=0.7) + (n - 0.5) * 0.3 + pt.wear * 0.42 - (cr < 0.08) * 0.14
    pt.put(sel & (pt.grime > 0.5), R_GRIME, 0.5, rough=0.95)
    if stitch:  # saddle stitching: pale dashes one row in from every hard edge
        near = (pt.C > 0.012) & (pt.C < 0.05) & (pt.wear < 0.3)
        dash = ((pt.tx + pt.ty) // 2) % 3 == 0
        pt.put(sel & near & dash, R_WOOL, 0.75, rough=0.9)
    return pt.put(sel, R, L, rough=0.75)


def wool(pt, sel):
    P = pt.P; ax = np.abs(P[:, 0]); red = ((ax > 0.5) & (ax < 0.62)) | (ax < 0.08)
    wv = (((pt.tx // 2) + (pt.ty // 2)) % 2) * 0.12
    L = pt.base_L(k_ao=0.6) + wv + (fbm(P * 14.0, 2, 3.0) - 0.5) * 0.2
    pt.put(sel & red, R_WOOLR, L, rough=0.95)
    return pt.put(sel, R_WOOL, L, rough=0.95)


def painter(axis=2):
    def f(pt):
        p = pt.part
        walnut(pt, p == WALNUT, axis); brass(pt, p == BRASS); cork(pt, p == CORK); wax(pt, p == WAX); twine(pt, p == TWINE)
        leather(pt, p == LEATHER); leather(pt, p == STRAP, R_STRAP, stitch=False); wool(pt, p == WOOL)
    return f


DONE = []
def finish(objs, name, size=256, axis=2):
    ob = join(objs, name); tri_all(ob)
    print(f'[{name}] {kit.tri_count(ob)} tris'); texture(ob, name + '_m', size, painter(axis), ao_dist=0.25)
    ob.hide_render = True; DONE.append(ob); return ob


# ================================================================ the HOURGLASS frame (Hourglass: GH = 1.75)
def hourglass():
    GH = 1.75; P = []
    cap = [(0.0005, 0), (1.15, 0), (1.2, 0.025), (1.24, 0.06), (1.25, 0.1), (1.25, 0.15), (1.21, 0.18), (1.15, 0.19), (1.12, 0.22), (1.07, 0.26), (0.0005, 0.26)]
    P.append(lat('capT', cap, 8, y=GH, rot=math.pi / 8)); P.append(lat('capB', cap, 8, y=-GH, rot=math.pi / 8, flip=True))
    for s in (1, -1):
        P.append(ring('band', 1.25, 0.03, y=s * (GH + 0.125), sides=8))  # a brass inlay band round each cap
        rim = [(0.9, 0), (0.99, 0), (1.03, 0.025), (1.03, 0.07), (0.99, 0.09), (0.9, 0.09)]
        P.append(lat('rim', rim, 8, y=s * GH, rot=math.pi / 8, part=BRASS, flip=s > 0))
        cup = [(0.1, 0), (0.32, 0), (0.34, 0.03), (0.27, 0.09), (0.19, 0.13), (0.15, 0.16), (0.1, 0.16)]
        P.append(lat('cup', cup, 10, y=s * GH, part=BRASS, flip=s > 0))  # the brass cup that seats the glass
    fin = [(0.0005, 0), (0.21, 0), (0.25, 0.04), (0.25, 0.09), (0.17, 0.13), (0.1, 0.19), (0.14, 0.25), (0.13, 0.29), (0.07, 0.34), (0.04, 0.4), (0.0005, 0.44)]
    P.append(lat('finial', fin, 8, y=GH + 0.26, part=BRASS))
    P.append(lat('heel', fin[:6] + [(0.0005, 0.2)], 8, y=-GH - 0.26, part=BRASS, flip=True))
    pil = [(0.13, 0), (0.13, 0.07), (0.09, 0.11), (0.125, 0.16), (0.125, 0.21), (0.075, 0.28), (0.085, 0.75), (0.105, 1.02), (0.06, 1.2), (0.075, 1.45), (0.105, 1.63), (0.115, 1.75)]
    pil = pil + [(r, 3.5 - h) for r, h in pil[-2::-1]]
    for i in range(3):
        a = i / 3 * TAU + math.pi / 2; x, z = math.cos(a) * 1.02, math.sin(a) * 1.02 - 0.05
        P.append(lat('pillar', [(r, h - GH) for r, h in pil], 8, x=x, z=z, rot=0.3))
        for s in (1, -1):
            P.append(ring('collar', 0.125, 0.035, y=s * (GH - 0.24), x=x, z=z, sides=8))
            P.append(lat('foot', [(0.0005, 0), (0.12, 0), (0.15, 0.05), (0.14, 0.1), (0.08, 0.14), (0.0005, 0.14)], 8, x=x * 1.05, z=z * 1.05, y=-GH - 0.26, part=BRASS, flip=True) if s < 0 else None)
    return finish([p for p in P if p], 'hg_frame', 256)


# ================================================================ the JAR's cork, wax seal and twine (CoinJar body coords: base y = 0)
def jar():
    JH = 2.1; P = []
    P.append(lat('cork', [(0.0005, 0), (0.46, 0), (0.5, 0.18), (0.53, 0.3), (0.56, 0.4), (0.0005, 0.42)], 10, y=JH + 0.02, part=CORK))
    drips = [(0.3, 5), (1.5, 3), (2.6, 6), (3.7, 4), (4.9, 7), (5.7, 2)]  # (angle, how many rings down it runs)
    wp = [(0.0005, 0.5), (0.28, 0.52), (0.48, 0.5), (0.58, 0.44), (0.595, 0.37), (0.59, 0.3), (0.585, 0.24), (0.6, 0.18), (0.63, 0.13), (0.645, 0.07), (0.64, 0.0), (0.62, -0.08)]
    def lobe(th, i):
        if i < 5: return 1.0 + 0.03 * math.sin(th * 5 + i)
        best = 0.0
        for a, n in drips:
            d = abs((th - a + math.pi) % TAU - math.pi)
            if i - 4 <= n: best = max(best, max(0.0, 1 - d / (0.34 - 0.025 * (i - 4))))
        return 0.8 + 0.22 * min(1.0, best * 1.6)
    P.append(lat('wax', [(r, h + JH) for r, h in wp], 18, part=WAX, lobe=lobe))
    for y in (JH + 0.03, JH + 0.1): P.append(ring('twine', 0.62, 0.032, y=y, sides=14, part=TWINE))
    # the knot at the front and two ends falling to the wax medallion
    P.append(kit.ellipsoid('knot', B(0.08, JH + 0.07, 0.64), (0.07, 0.06, 0.07), seg=6, rings=4, part=TWINE))
    for dx in (-0.06, 0.12):
        P.append(tube('end', [Vector(B(0.08, JH + 0.05, 0.66)), Vector(B(0.08 + dx * 0.6, JH - 0.1, 0.7)), Vector(B(0.06 + dx, JH - 0.3, 0.74))], 0.022, 0.02, sides=5, part=TWINE))
    # the seal: a splash of wax pressed with an apple
    med = lat('seal', [(0.0005, 0.07), (0.1, 0.072), (0.13, 0.085), (0.155, 0.075), (0.19, 0.05), (0.215, 0.02), (0.22, 0.0), (0.0005, 0.0)], 12, part=WAX, lobe=lambda th, i: 1 + 0.09 * math.sin(th * 5 + 1) + 0.05 * math.sin(th * 3))
    apple = lat('stamp', [(0.0005, 0.07), (0.06, 0.075), (0.075, 0.095), (0.05, 0.115), (0.0005, 0.11)], 8, part=WAX)
    stem = box('stem', 0.016, 0.06, 0.02, (0.0, 0.0, 0.0), part=WAX, bev=0)
    stem.data.transform(Matrix.Translation(Vector(B(0.01, 0.0, 0.0))));
    sealg = join([med, apple], 'sealg'); turn(sealg, rx=math.pi / 2)
    sealg.data.transform(Matrix.Translation(Vector(B(0.08, JH - 0.38, 0.72)))); turn(sealg, rz=-0.15, about=(0.08, JH - 0.38, 0.72)); turn(sealg, rx=-0.25, about=(0.08, JH - 0.38, 0.72))
    bpy.data.objects.remove(stem); P.append(sealg)
    return finish(P, 'jar_seal', 128)


# ================================================================ the THERMOMETER board, brass and valve (heat.js: TUBE.y0 = -1.25, y1 = 1.6)
def thermo():
    Y0, Y1 = -1.25, 1.6; BW, BT, BB = 0.62, 2.15, -2.55; P = []
    def q(a, c, b, n=6): return [((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]) for t in [k / n for k in range(1, n + 1)]]
    out = [(-BW - 0.12, BB), (BW + 0.12, BB), (BW + 0.12, BB + 0.22), (BW, BB + 0.42), (BW, BT - 0.35)] + q((BW, BT - 0.35), (BW, BT), (0, BT + 0.12)) + q((0, BT + 0.12), (-BW, BT), (-BW, BT - 0.35))[:-1] + [(-BW, BT - 0.35), (-BW, BB + 0.42), (-BW - 0.12, BB + 0.22)]
    board = extrude_outline('board', out, -0.28, -0.1); bevel_mod(board, 0.035, 1, 30); P.append(board)
    # a moulded rail framing the sunken scale panel (the JS paints the scale on a plane laid in it)
    P.append(rect_sweep('rail', 1.04, 3.35, [(0.0, -0.13), (0.0, -0.08), (0.03, -0.05), (0.07, -0.045), (0.1, -0.07), (0.1, -0.12)], c=(0, 0.175, 0)))
    # carved crest scroll on the arch and a shelf moulding at the foot
    P.append(box('shelf', 1.6, 0.1, 0.3, (0, BB + 0.25, -0.12), bev=0.03))
    P.append(box('shelf2', 1.5, 0.06, 0.24, (0, BB + 0.33, -0.12), bev=0.02))
    for s in (-1, 1):
        P.append(boss('ros', s * 0.48, BB + 0.6, -0.08, 0.075))
        P.append(boss('ros', s * 0.36, BT - 0.28, -0.08, 0.06))
    P.append(ring('hang', 0.2, 0.045, sides=10, seg=4)); turn(P[-1], rx=math.pi / 2); P[-1].data.transform(Matrix.Translation(Vector(B(0, BT + 0.3, -0.18))))
    P.append(box('eye', 0.12, 0.18, 0.08, (0, BT + 0.14, -0.18), part=BRASS, bev=0.02))
    for y in (Y1 + 0.05, Y0 - 0.12):
        P.append(lat('collar', [(0.12, -0.08), (0.17, -0.08), (0.2, -0.05), (0.21, 0), (0.2, 0.05), (0.17, 0.08), (0.12, 0.08), (0.12, -0.08)], 8, y=y, part=BRASS, rot=math.pi / 8, cap=False))
        P.append(box('clip', 0.5, 0.1, 0.14, (0, y, -0.12), part=BRASS, bev=0.02))  # the strap that screws the collar to the board
    # the cage round the bulb: four meridian bars, two hoops
    yc = Y0 - 0.62
    for i in range(4):
        a = i / 4 * TAU + math.pi / 4
        pts = [Vector(B(math.cos(a) * 0.43 * math.cos(t), yc + 0.43 * math.sin(t), math.sin(a) * 0.43 * math.cos(t))) for t in np.linspace(-1.2, 1.25, 7)]
        P.append(tube('bar', pts, 0.028, 0.028, sides=4, part=BRASS))
    for t in (-1.2, 1.25):
        P.append(ring('hoop', 0.43 * math.cos(t), 0.03, y=yc + 0.43 * math.sin(t), sides=8, seg=4))
    P.append(lat('foot', [(0.0005, 0), (0.44, 0), (0.47, 0.04), (0.43, 0.08), (0.3, 0.12), (0.2, 0.17), (0.17, 0.22), (0.0005, 0.22)], 8, y=Y0 - 1.2, part=BRASS, rot=math.pi / 8))
    # the valve body and spout on top of the tube
    vy = Y1 + 0.24
    P.append(lat('valve', [(0.0005, 0), (0.12, 0), (0.15, 0.05), (0.1, 0.12), (0.09, 0.2), (0.1, 0.24), (0.14, 0.27), (0.13, 0.31), (0.0005, 0.33)], 8, y=vy, part=BRASS, rot=math.pi / 8))
    P.append(tube('spout', [Vector(B(0.06, vy + 0.13, 0)), Vector(B(0.22, vy + 0.18, 0)), Vector(B(0.33, vy + 0.12, 0)), Vector(B(0.36, vy + 0.05, 0))], 0.05, 0.035, sides=6, part=BRASS))
    P.append(lat('stem', [(0.03, 0), (0.03, 0.1), (0.0005, 0.1)], 6, y=vy + 0.3, part=BRASS))
    a = finish(P, 'th_board', 256, axis=2)
    # the hand-wheel (its own node: the JS spins it when you vent)
    W = [ring('rim', 0.2, 0.035, sides=12, seg=4), lat('hub', [(0.0005, -0.04), (0.06, -0.04), (0.07, 0), (0.06, 0.05), (0.0005, 0.06)], 8, part=BRASS)]
    for i in range(4): W.append(box('spoke', 0.36, 0.035, 0.035, (0, 0, 0), part=BRASS, bev=0.008, rot=Matrix.Rotation(i / 4 * math.pi, 3, 'Z')))
    for i in range(4):
        ang = (i + 0.5) / 4 * TAU; W.append(lat('grip', [(0.0005, 0), (0.035, 0), (0.04, 0.03), (0.0005, 0.06)], 6, x=math.cos(ang) * 0.2, z=math.sin(ang) * 0.2, y=0.03, part=BRASS))
    finish(W, 'th_wheel', 64)
    return a


# ================================================================ the BACKPACK (backpack.js model coords; the flap hinges at (0, 0.96, 0.44))
def pack():
    P = []
    P.append(box('body', 1.8, 2.0, 0.85, (0, 0, 0), part=LEATHER, bev=0.16, seg=2))
    for s in (-1, 1):
        P.append(box('sstrap', 0.16, 1.7, 0.07, (s * 0.93, -0.05, -0.18), part=STRAP, bev=0.02))
        P.append(box('ring', 0.2, 0.08, 0.1, (s * 0.93, 0.82, -0.18), part=BRASS, bev=0.02))
    P.append(box('pocket', 1.3, 0.78, 0.3, (0, -0.5, 0.48), part=LEATHER, bev=0.09, seg=2))
    P.append(box('welt', 1.36, 0.07, 0.34, (0, -0.12, 0.48), part=STRAP, bev=0.02))
    for s in (-1, 1): P.append(box('pstrap', 0.15, 0.62, 0.04, (s * 0.42, -0.44, 0.66), part=STRAP, bev=0.015))
    # the bedroll: wool, rolled, two leather ties
    rl = lat('roll', [(0.0005, -1), (0.22, -1), (0.28, -0.97), (0.3, -0.92), (0.3, 0.92), (0.28, 0.97), (0.22, 1), (0.0005, 1)], 8, part=WOOL)
    spiral = lat('lap', [(0.0005, -1.005), (0.12, -1.005), (0.2, -1.005), (0.0005, -1.005)], 8, part=WOOL)
    bpy.data.objects.remove(spiral)
    turn(rl, rz=math.pi / 2); turn(rl, rx=0.3); rl.data.transform(Matrix.Translation(Vector(B(0, 1.26, -0.08)))); P.append(rl)
    for s in (-1, 1):
        t = lat('tie', [(0.31, -0.055), (0.325, -0.04), (0.325, 0.04), (0.31, 0.055)], 8, part=STRAP)
        turn(t, rz=math.pi / 2); turn(t, rx=0.3); t.data.transform(Matrix.Translation(Vector(B(s * 0.62, 1.26, -0.08)))); P.append(t)
    a = finish(P, 'pk_body', 256, axis=2)
    F = [box('flap', 1.86, 0.98, 0.1, (0, -0.42, 0.04), part=LEATHER, bev=0.05, seg=2)]
    for s in (-1, 1):
        F.append(box('fstrap', 0.15, 0.62, 0.04, (s * 0.42, -0.72, 0.11), part=STRAP, bev=0.015))
        for dx, dy, w, h in ((0, 0.085, 0.24, 0.035), (0, -0.085, 0.24, 0.035), (0.105, 0, 0.035, 0.2), (-0.105, 0, 0.035, 0.2)):
            F.append(box('buckle', w, h, 0.04, (s * 0.42 + dx, -0.96 + dy, 0.14), part=BRASS, bev=0.01))
        F.append(box('prong', 0.025, 0.18, 0.03, (s * 0.42, -0.96, 0.17), part=BRASS, bev=0.005))
    F.append(boss('stud', 0, -0.2, 0.09, 0.07))
    finish(F, 'pk_flap', 128, axis=2)
    return a


# ================================================================ the card TRAY under the draw / used piles (kit.js Pile: bed at (0, 0.32))
def tray():
    P = [rect_sweep('tray', 2.24, 3.08, [(0.0, -0.2), (0.0, -0.08), (0.04, -0.04), (0.1, -0.025), (0.16, -0.05), (0.2, -0.09), (0.2, -0.2)], c=(0, 0.32, 0)),
         box('floor', 2.28, 3.12, 0.04, (0, 0.32, -0.16), bev=0)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * 1.27, 0.32 + sy * 1.69
            P.append(box('cl', 0.36, 0.08, 0.06, (x - sx * 0.12, y, -0.02), part=BRASS, bev=0.015))
            P.append(box('cl', 0.08, 0.36, 0.06, (x, y - sy * 0.12, -0.02), part=BRASS, bev=0.015))
            P.append(boss('cb', x - sx * 0.04, y - sy * 0.04, 0.01, 0.05))
    return finish(P, 'tray', 256, axis=1)


# ================================================================ the cartouche BEZELS (hud.js hpT 3.5 x 1.125, goldT 1.875 x 0.8125)
def bezel(name, w, h):
    P = [rect_sweep(name, w, h, [(-0.04, -0.1), (-0.04, 0.1), (0.0, 0.14), (0.05, 0.16), (0.1, 0.15), (0.13, 0.11), (0.15, 0.06), (0.15, -0.1)])]
    for sx in (-1, 1):
        for sy in (-1, 1): P.append(boss('ros', sx * (w / 2 + 0.07), sy * (h / 2 + 0.07), 0.15, 0.085))
    if w > 3: P.append(boss('ros', 0, h / 2 + 0.08, 0.15, 0.07)); P.append(boss('ros', 0, -h / 2 - 0.08, 0.15, 0.07))
    return finish(P, name, 128, axis=0)


# ================================================================ build, export, pack
kit.reset()
hourglass(); jar(); thermo(); pack(); tray(); bezel('bz_hp', 3.5, 1.125); bezel('bz_gold', 1.875, 0.8125)
os.makedirs(OUTD, exist_ok=True); path = os.path.join(OUTD, 'hud.glb')
for o in bpy.context.view_layer.objects: o.select_set(o in DONE)
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_texcoords=True, export_normals=False,
                          export_materials='EXPORT', export_image_format='AUTO', export_animations=False, export_skins=False, export_morph=False, export_extras=False, export_cameras=False, export_lights=False)
subprocess.run(['python3', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'slim.py'), path], check=False)
dst = os.path.join(REPO, 'assets', 'models', 'ui'); os.makedirs(dst, exist_ok=True)
with open(os.path.join(dst, 'pack.b64.json'), 'w') as f: json.dump({'hud.glb': base64.b64encode(open(path, 'rb').read()).decode()}, f, separators=(',', ':'))
print('  hud.glb', os.path.getsize(path) // 1024, 'KB; pack', os.path.getsize(os.path.join(dst, 'pack.b64.json')) // 1024, 'KB')
