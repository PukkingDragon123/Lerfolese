# LERFOLESE - a turnaround sheet for shipped .glb models: imports each, renders N Cycles views (flat shading, nearest
# texels, daylight sun + cool fill) and tiles them into one PNG with the system python3 (Pillow).
#   blender -b --factory-startup --python tools/blender/sheet.py -- <file.glb> [more.glb] --out=<sheet.png> [--views=4] [--res=420] [--node=<name>]
import bpy, sys, os, math, subprocess
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
files = [x for x in a if x.endswith('.glb')]; opt = {x.split('=', 1)[0][2:]: x.split('=', 1)[1] for x in a if x.startswith('--') and '=' in x}
out = opt.get('out', '/tmp/sheet.png'); NV = int(opt.get('views', 4)); RES = int(opt.get('res', 420)); node = opt.get('node')
tiles = []
for fi, f in enumerate(files):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=f)
    obs = [o for o in sc.objects if o.type == 'MESH']
    if node: obs = [o for o in obs if o.name.startswith(node)]; [bpy.data.objects.remove(o) for o in list(sc.objects) if o.type == 'MESH' and o not in obs]
    for o in obs:
        o.select_set(True); bpy.context.view_layer.objects.active = o
        for p in o.data.polygons: p.use_smooth = False
    for m in bpy.data.materials:
        if m.use_nodes:
            for nd in m.node_tree.nodes:
                if nd.type == 'TEX_IMAGE': nd.interpolation = 'Closest'
    bpy.context.view_layer.update()
    lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
    dg = bpy.context.evaluated_depsgraph_get()
    for o in obs:
        oe = o.evaluated_get(dg); me = oe.to_mesh()
        for v in me.vertices:
            w = oe.matrix_world @ v.co; lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
        oe.to_mesh_clear()
    ctr = (lo + hi) / 2; size = max(hi - lo); h = hi.z - lo.z
    if 'focus' in opt: ctr = Vector(tuple(map(float, opt['focus'].split(',')))); size = float(opt.get('fsize', 0.6)); h = size  # a close-up (a face)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 20; sc.cycles.use_denoising = False; sc.cycles.device = 'CPU'
    sc.render.resolution_x = RES; sc.render.resolution_y = RES
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.62, 0.72, 0.86, 1); bg.inputs[1].default_value = 0.6
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.6; sun.angle = 0.05; so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(48), 0, math.radians(-38))
    fl = bpy.data.lights.new('fill', 'SUN'); fl.energy = 0.8; fl.color = (0.75, 0.85, 1.0); fo = bpy.data.objects.new('fill', fl); sc.collection.objects.link(fo); fo.rotation_euler = (math.radians(70), 0, math.radians(150))
    gm = bpy.data.meshes.new('g'); R = size * 6; gm.from_pydata([(-R, -R, lo.z), (R, -R, lo.z), (R, R, lo.z), (-R, R, lo.z)], [], [(0, 1, 2, 3)]); go = bpy.data.objects.new('g', gm); sc.collection.objects.link(go)
    gmat = bpy.data.materials.new('gm'); gmat.use_nodes = True; gmat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.4, 0.42, 0.34, 1); gm.materials.append(gmat)
    cam = bpy.data.cameras.new('c'); cam.lens = 50; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    for i in range(NV):
        az = math.radians(-35 + i * 360 / NV); d = size * float(opt.get('dist', 1.9))
        co.location = ctr + Vector((d * math.sin(az), -d * math.cos(az), h * float(opt.get('up', 0.18)))); co.rotation_euler = (ctr - co.location).normalized().to_track_quat('-Z', 'Y').to_euler()
        p = f'/tmp/_sheet_{fi}_{i}.png'; sc.render.filepath = p; bpy.ops.render.render(write_still=True); tiles.append(p)
code = f"""
from PIL import Image
t = {tiles!r}; n = {NV}; R = {RES}; rows = len(t) // n
im = Image.new('RGB', (n * R, rows * R))
for k, p in enumerate(t): im.paste(Image.open(p).convert('RGB'), ((k % n) * R, (k // n) * R))
im.save({out!r}); print('sheet', {out!r}, im.size)
"""
subprocess.run(['python3', '-c', code], check=False)
