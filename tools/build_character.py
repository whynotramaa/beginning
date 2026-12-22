"""Bake CC0 MakeHuman data (npm: ara3d-data) into a skinned GLB.
usage: python3 build_character.py <ara3d-data/assets> <out.glb> [outfit] [shoes] [hair] [skin]"""
import gzip, io, json, struct, sys
from collections import defaultdict
import numpy as np
from PIL import Image

root, out = sys.argv[1], sys.argv[2]
opt = dict(enumerate(sys.argv[3:]))
outfit, shoes = opt.get(0, 'male_casualsuit05'), opt.get(1, 'shoes03')
hair, skin = opt.get(2, 'short02'), opt.get(3, 'middleage_asian_male')


def pack(path):
    b = gzip.decompress(open(f'{root}/{path}', 'rb').read())
    n = struct.unpack('<I', b[4:8])[0]
    head = json.loads(b[8:8 + n])
    kinds = {'Uint32Array': '<u4', 'Uint16Array': '<u2', 'Uint8Array': 'u1', 'Float32Array': '<f4',
             'Int16Array': '<i2', 'Int8Array': 'i1'}
    start = 8 + n
    return head['meta'], {a['name']: np.frombuffer(b, kinds[a['type']], a['length'], start + a['offset']).copy()
                          for a in head['arrays']}


meta, base = pack('base.pack')
P = base['positions'].reshape(-1, 3).astype(float)


def target(name, w):
    _, a = pack(f'web/targets/{name}.pack')
    d = [(a[c + 'lo'].astype(np.uint16) | (a[c + 'hi'].astype(np.uint16) << 8))for c in 'xyz']
    P[np.cumsum(a['idx'].astype(int))] += np.cumsum(np.stack(d, 1), 0, dtype=np.uint16).astype(np.int16) * .001 * w


target('macrodetails_asian-male-young', .6)
target('macrodetails_caucasian-male-young', .4)
target('macrodetails_universal-male-young-maxmuscle-averageweight', .6)
target('macrodetails_universal-male-young-averagemuscle-averageweight', .4)
target('macrodetails_height_male-young-maxmuscle-averageweight-maxheight', .3)

P *= .1
floor = P[:13380, 1].min()
P[:, 1] -= floor

fingers = [f'finger{i}-{j}' for i in range(1, 6) for j in (1, 2, 3)]
sided = ['clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist',
         'upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot'] + fingers
keep = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head'] + \
       [f'{s}.{d}' for d in 'LR' for s in sided]
bones = {b['name']: b for b in meta['bones']}
order, seen = [], set()


def up(n):
    n = bones[n]['parent']
    while n and n not in keep:
        n = bones[n]['parent']
    return n


def visit(n):
    if n in seen:
        return
    if up(n):
        visit(up(n))
    seen.add(n)
    order.append(n)


for k in keep:
    visit(k)
slot = {n: i for i, n in enumerate(order)}
remap = [slot[b['name'] if b['name'] in slot else (up(b['name']) or 'root')] for b in meta['bones']]
headpos = {n: P[meta['joints'][bones[n]['head']]].mean(0) for n in order}

W = np.zeros((len(P), len(order)))
off = base['wOff']
for v in range(len(P)):
    for k in range(off[v], off[v + 1]):
        W[v, remap[base['wBone'][k]]] += base['wVal'][k]

hidden = np.zeros(len(P), bool)
prims = []


def tris(sizes, fv, fu):
    i, T = 0, []
    for s in map(int, sizes):
        a, u = fv[i:i + s], fu[i:i + s]
        for k in range(1, s - 1):
            T.append(((a[0], u[0]), (a[k], u[k]), (a[k + 1], u[k + 1])))
        i += s
    return T


def emit(name, pos, w, uv, T, mat):
    nrm = np.zeros_like(pos)
    f = np.array([[c[0] for c in t] for t in T])
    fn = np.cross(pos[f[:, 1]] - pos[f[:, 0]], pos[f[:, 2]] - pos[f[:, 0]])
    for k in range(3):
        np.add.at(nrm, f[:, k], fn)
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12
    ids, idx = {}, []
    for t in T:
        for c in t:
            idx.append(ids.setdefault((int(c[0]), int(c[1])), len(ids)))
    vi, ui = np.array([k[0] for k in ids]), np.array([k[1] for k in ids])
    top = np.argsort(-w[vi], 1)[:, :4]
    tw = np.take_along_axis(w[vi], top, 1)
    tw /= tw.sum(1, keepdims=True)
    t = uv[ui].copy()
    t[:, 1] = 1 - t[:, 1]
    prims.append((name, pos[vi], nrm[vi], t, top, tw, np.array(idx), mat))
    print(name, len(idx) // 3, 'tris')
    return nrm


def proxy(path, name, mat):
    m, a = pack(path)
    r, wt = a['refs'].reshape(-1, 3).astype(int), a['weights'].reshape(-1, 3)
    sc = np.ones(3)
    if m.get('scale'):
        for k, s in enumerate(m['scale']):
            if s:
                sc[k] = abs(P[int(s[0]), k] - P[int(s[1]), k]) / s[2]
    pos = (P[r] * wt[..., None]).sum(1) + a['offsets'].reshape(-1, 3) * sc
    w = (W[r] * wt[..., None]).sum(1).clip(0)
    T = tris(a['faceSizes'], a['faceVerts'], a['faceUVs'])
    n = emit(name, pos, w, a['uvs'].reshape(-1, 2), T, mat)
    return pos, w, a, T, n


cat = json.load(open(f'{root}/catalog.json'))
find = lambda g, i: next(x for x in cat[g] if x['id'] == i)
o, s, h, sk = find('outfits', outfit), find('shoes', shoes), find('hair', hair), find('skins', skin)
e = find('eyebrows', 'eyebrow001')
_, _, a, _, _ = proxy(o['file'], 'cloth', o['material'])
hidden[a.get('deleteVerts', np.array([], int)).astype(int)] = True
_, _, sa, _, _ = proxy(s['file'], 'boots', s['material'])
hidden[sa.get('deleteVerts', np.array([], int)).astype(int)] = True
proxy(h['file'], 'hair', h['material'])
proxy(e['file'], 'brows', e['material'])
proxy('proxies/eyes_low-poly.pack', 'eyes', find('eyes', 'brown')['material'])

fv, fu = base['faceVerts'].reshape(-1, 4), base['faceUVs'].reshape(-1, 4)
BT = []
for q, u in zip(fv, fu):
    if (q < 13380).all() and not hidden[q].all():
        BT += [((q[0], u[0]), (q[1], u[1]), (q[2], u[2])), ((q[0], u[0]), (q[2], u[2]), (q[3], u[3]))]
emit('skin', P, W, base['uvs'].reshape(-1, 2), BT, sk['material'])

buf, views, acc, imgs, texs, mats = b'', [], [], [], [], []


def view(b, tgt=None):
    global buf
    buf += b'\0' * (-len(buf) % 4)
    v = dict(buffer=0, byteOffset=len(buf), byteLength=len(b))
    if tgt:
        v['target'] = tgt
    buf += b
    views.append(v)
    return len(views) - 1


def accessor(x, t, ct, dt, tgt=None, mm=False, norm=False):
    x = np.ascontiguousarray(x, dt)
    d = dict(bufferView=view(x.tobytes(), tgt), componentType=ct, count=len(x), type=t)
    if mm:
        d.update(min=x.min(0).tolist(), max=x.max(0).tolist())
    if norm:
        d['normalized'] = True
    acc.append(d)
    return len(acc) - 1


def tex(f, size):
    im = Image.open(f'{root}/textures/{f}')
    im.thumbnail((size, size), Image.LANCZOS)
    b, png = io.BytesIO(), f.endswith('png') and not f.startswith('eyes')
    im.save(b, 'PNG' if png else 'JPEG', **({} if png else dict(quality=86))) if png else im.convert('RGB').save(b, 'JPEG', quality=86)
    imgs.append(dict(bufferView=view(b.getvalue()), mimeType='image/png' if png else 'image/jpeg'))
    texs.append(dict(source=len(imgs) - 1))
    return dict(index=len(texs) - 1)


gp = []
for name, p, nn, t, j, ww, idx, m in prims:
    c = [int(m['color'][i:i + 2], 16) / 255 for i in (1, 3, 5)]
    g = dict(name=name, doubleSided=name in ('hair', 'brows', 'cloth'), pbrMetallicRoughness=dict(
        baseColorFactor=[x ** 2.2 for x in c] + [1], metallicFactor=0, roughnessFactor=m.get('roughness', .8)))
    if m.get('diffuse'):
        g['pbrMetallicRoughness']['baseColorTexture'] = tex(m['diffuse'], 256 if name in ('eyes', 'brows') else 1024)
    if m.get('normal'):
        g['normalTexture'] = tex(m['normal'], 1024)
    if m.get('alpha') == 'mask':
        g.update(alphaMode='MASK', alphaCutoff=.4)
    mats.append(g)
    ib = accessor(idx, 'SCALAR', 5125, '<u4', 34963)
    gp.append(dict(attributes=dict(POSITION=accessor(p, 'VEC3', 5126, '<f4', 34962, True), NORMAL=accessor(nn, 'VEC3', 5126, '<f4', 34962),
              TEXCOORD_0=accessor(t, 'VEC2', 5126, '<f4', 34962), JOINTS_0=accessor(j, 'VEC4', 5121, 'u1', 34962),
              WEIGHTS_0=accessor(ww, 'VEC4', 5126, '<f4', 34962)), indices=ib, material=len(mats) - 1))

nodes = []
for name in order:
    par = up(name)
    nodes.append(dict(name=name.replace('.', '_'), translation=(headpos[name] - (headpos[par] if par else 0)).tolist()))
for i, name in enumerate(order):
    if up(name):
        nodes[slot[up(name)]].setdefault('children', []).append(i)
inv = np.tile(np.eye(4), (len(order), 1, 1))
for i, name in enumerate(order):
    inv[i, 3, :3] = -headpos[name]
ibm = accessor(inv.reshape(-1, 16), 'MAT4', 5126, '<f4')
nodes.append(dict(name='body', mesh=0, skin=0))
g = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=[0, len(nodes) - 1])], nodes=nodes,
         meshes=[dict(primitives=gp)], skins=[dict(joints=list(range(len(order))), inverseBindMatrices=ibm, skeleton=0)],
         materials=mats, textures=texs, images=imgs, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(buf))])
js = json.dumps(g, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
buf += b'\0' * (-len(buf) % 4)
open(out, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(buf)) + struct.pack('<I4s', len(js), b'JSON') + js +
                      struct.pack('<I4s', len(buf), b'BIN\0') + buf)
print('height', P[:13380, 1].max(), 'bones', len(order), 'bytes', len(js) + len(buf))
print({k: headpos[k].round(3).tolist() for k in order if 'finger' not in k and not k.endswith('.R')})
