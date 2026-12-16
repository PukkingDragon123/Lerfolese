"""slim.py - shrink an exported .glb without touching its look (run with the system python3, needs Pillow + numpy).

  python3 tools/blender/slim.py assets/models/thai/naga.glb [more.glb ...]

* drops NORMAL (the game shades these models flat, normals come from screen derivatives)
* stores skin weights as normalized UNSIGNED_BYTE (exact enough for 4 influences)
* re-encodes every texture as an indexed-palette PNG (pixel art: <=256 colours, no re-dither)
Buffers are repacked; everything else in the JSON is kept as exported.

  python3 tools/blender/slim.py --pack assets/models/thai

writes <dir>/pack.b64.json = { "<file>.glb": base64 } for the hosted build (core/binfetch.js falls back to it).
"""
import io, json, struct, sys
import numpy as np
from PIL import Image

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def read(path):
    b = open(path, 'rb').read(); off = 12; js = None; bin_ = b''
    while off < len(b):
        ln, ty = struct.unpack('<II', b[off:off + 8]); chunk = b[off + 8:off + 8 + ln]; off += 8 + ln
        if ty == 0x4E4F534A: js = json.loads(chunk)
        elif ty == 0x004E4942: bin_ = chunk
    return js, bin_


def view_bytes(js, bin_, i):
    bv = js['bufferViews'][i]; o = bv.get('byteOffset', 0); return bin_[o:o + bv['byteLength']]


def acc_array(js, bin_, a):
    raw = view_bytes(js, bin_, a['bufferView']); n = NC[a['type']]
    arr = np.frombuffer(raw, CT[a['componentType']], count=a['count'] * n, offset=a.get('byteOffset', 0))
    return arr.reshape(a['count'], n) if n > 1 else arr


def palette_png(raw):
    im = Image.open(io.BytesIO(raw)); im.load()
    mode = 'RGBA' if im.mode in ('RGBA', 'LA', 'P') and 'A' in im.getbands() else 'RGB'
    im = im.convert(mode)
    if mode == 'RGBA' and np.asarray(im)[..., 3].min() == 255: im = im.convert('RGB'); mode = 'RGB'
    q = im.quantize(256, method=Image.Quantize.FASTOCTREE if mode == 'RGBA' else Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = io.BytesIO(); q.save(out, 'PNG', optimize=True); r = out.getvalue()
    return r if len(r) < len(raw) else raw


def slim(path):
    js, bin_ = read(path); before = len(open(path, 'rb').read())
    blobs = []  # new bufferViews: (bytes, target)
    quant = False
    remap = {}

    def add(data, target=None):
        blobs.append((data, target)); return len(blobs) - 1

    dropped = set()
    for m in js.get('meshes', []):
        for p in m['primitives']:
            at = p['attributes']
            if 'NORMAL' in at: dropped.add(at.pop('NORMAL'))
            for k in [k for k in at if k.startswith('TEXCOORD_')]:  # UVs as normalized uint16 (KHR_mesh_quantization)
                a = js['accessors'][at[k]]
                if a['componentType'] == 5126:
                    uv = acc_array(js, bin_, a).astype(np.float64)
                    if uv.min() >= -1e-4 and uv.max() <= 1 + 1e-4:
                        a['componentType'] = 5123; a['normalized'] = True; a['_data'] = np.floor(uv.clip(0, 1) * 65535 + 0.5).astype(np.uint16).tobytes(); a.pop('byteOffset', None)
                        a.pop('min', None); a.pop('max', None); quant = True
            for k in [k for k in at if k.startswith('WEIGHTS_')]:
                a = js['accessors'][at[k]]
                if a['componentType'] == 5126:
                    w = acc_array(js, bin_, a).astype(np.float64); s = w.sum(1, keepdims=True); s[s == 0] = 1; w /= s
                    q = np.floor(w * 255 + 0.5).astype(np.int32); err = 255 - q.sum(1); q[np.arange(len(q)), w.argmax(1)] += err
                    a['componentType'] = 5121; a['normalized'] = True; a['_data'] = q.clip(0, 255).astype(np.uint8).tobytes(); a.pop('byteOffset', None)
    if quant:
        for key in ('extensionsUsed', 'extensionsRequired'):
            if 'KHR_mesh_quantization' not in js.setdefault(key, []): js[key].append('KHR_mesh_quantization')
    # rebuild accessor storage
    new_acc = []; amap = {}
    for i, a in enumerate(js['accessors']):
        if i in dropped: continue
        amap[i] = len(new_acc)
        if '_data' in a: data = a.pop('_data')
        else:
            raw = view_bytes(js, bin_, a['bufferView']); n = NC[a['type']]; sz = np.dtype(CT[a['componentType']]).itemsize
            o = a.get('byteOffset', 0); data = raw[o:o + a['count'] * n * sz]; a.pop('byteOffset', None)
        tgt = js['bufferViews'][a['bufferView']].get('target')
        a['bufferView'] = add(data, tgt); new_acc.append(a)
    js['accessors'] = new_acc

    def fix(obj, key):
        if key in obj: obj[key] = amap[obj[key]]
    for m in js.get('meshes', []):
        for p in m['primitives']:
            for k in list(p['attributes']): p['attributes'][k] = amap[p['attributes'][k]]
            fix(p, 'indices')
    for s in js.get('skins', []): fix(s, 'inverseBindMatrices')
    for an in js.get('animations', []):
        for smp in an['samplers']: fix(smp, 'input'); fix(smp, 'output')
    for im in js.get('images', []):
        if 'bufferView' in im:
            raw = view_bytes(js, bin_, im['bufferView'])
            if im.get('mimeType') == 'image/png': raw = palette_png(raw)
            im['bufferView'] = add(raw)
    # repack
    out = bytearray(); views = []
    for data, tgt in blobs:
        while len(out) % 4: out.append(0)
        v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(data)}
        if tgt: v['target'] = tgt
        views.append(v); out += data
    while len(out) % 4: out.append(0)
    js['bufferViews'] = views; js['buffers'] = [{'byteLength': len(out)}]
    jb = json.dumps(js, separators=(',', ':')).encode()
    while len(jb) % 4: jb += b' '
    total = 12 + 8 + len(jb) + 8 + len(out)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total)); f.write(struct.pack('<II', len(jb), 0x4E4F534A)); f.write(jb)
        f.write(struct.pack('<II', len(out), 0x004E4942)); f.write(out)
    print(f'  slim {path}: {before // 1024} KB -> {total // 1024} KB')


def pack(folder, second=()):
    """pack.b64.json = every .glb of the folder; the names in `second` go to pack2.b64.json instead (binfetch.js reads
    pack2 when a file is not in the first: the hosted build keeps each file under its size limit)"""
    import base64, os
    files = [f for f in sorted(os.listdir(folder)) if f.endswith('.glb')]
    for name, sel in (('pack.b64.json', [f for f in files if f[:-4] not in second]), ('pack2.b64.json', [f for f in files if f[:-4] in second])):
        if not sel: continue
        out = {f: base64.b64encode(open(os.path.join(folder, f), 'rb').read()).decode() for f in sel}
        with open(os.path.join(folder, name), 'w') as f: json.dump(out, f, separators=(',', ':'))
        print(f'  {name} {folder}: {len(out)} glb -> {os.path.getsize(os.path.join(folder, name)) // 1024} KB')


if __name__ == '__main__':
    if sys.argv[1:2] == ['--pack']: pack(sys.argv[2], tuple(x for a in sys.argv[3:] if a.startswith('--second=') for x in a.split('=', 1)[1].split(',')))
    else:
        for p in sys.argv[1:]: slim(p)
