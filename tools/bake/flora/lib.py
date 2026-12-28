"""Общее для растений: треугольники, картинки, съёмка на карточки, упаковка слоёв."""
import glob, json, os, subprocess, numpy as np
from PIL import Image
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS = None
SRC = os.environ.get('FLORA_SRC', '/tmp/claude-0/s/323454360537/scratchpad/ph/gl') + '/'; TMP = os.environ.get('FLORA_TMP', '/tmp/claude-0/s/323454360537/scratchpad/gd/flora') + '/'; HERE = os.path.dirname(os.path.abspath(__file__)); CARDS = TMP + 'cards'
TRI = np.dtype([('p', '<f4', 9), ('n', '<f4', 9), ('uv', '<f4', 6), ('m', '<u4'), ('t', '<f4', 12)])
def tool():
    s = HERE + '/../native/cards.cpp'; os.makedirs(TMP, exist_ok=True)
    if not os.path.exists(CARDS) or os.path.getmtime(CARDS) < os.path.getmtime(s): subprocess.check_call(['g++', '-O3', '-march=native', '-fopenmp', s, '-o', CARDS])

# ---------- модели glTF ----------
T = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
class Gltf:
    def __init__(s, name): s.name = name; s.d = SRC + name; s.j = json.load(open(f'{s.d}/{name}.gltf')); s.b = [np.fromfile(os.path.join(s.d, b['uri']), np.uint8) for b in s.j['buffers']]
    def acc(s, i):
        a = s.j['accessors'][i]; v = s.j['bufferViews'][a['bufferView']]; t = T[a['componentType']]; c = C[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); n = a['count']; sz = np.dtype(t).itemsize * c; st = v.get('byteStride', 0) or sz; b = s.b[v['buffer']]
        r = np.lib.stride_tricks.as_strided(b[o:], (n, sz), (st, 1)).copy().view(t).reshape(n, c) if st != sz else b[o:o + n * sz].copy().view(t).reshape(n, c); return r.astype(np.float32) / np.iinfo(t).max if a.get('normalized') else r
    def nodes(s):
        out = []
        def mat(n):
            m = np.eye(4)
            if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
            if 'scale' in n: m = np.diag(list(n['scale']) + [1.])
            if 'rotation' in n: x, y, z, w = n['rotation']; r = np.eye(4); r[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]; m = r @ m
            if 'translation' in n: t = np.eye(4); t[:3, 3] = n['translation']; m = t @ m
            return m
        def walk(i, p):
            n = s.j['nodes'][i]; m = p @ mat(n)
            if 'mesh' in n: out.append((n.get('name', ''), n['mesh'], m))
            for c in n.get('children', []): walk(c, m)
        for r in s.j['scenes'][s.j.get('scene', 0)]['nodes']: walk(r, np.eye(4))
        return out
    def mats(s, leaf=lambda name: 1.0):
        """[(цвет+прозрачность, нормаль xy + шероховатость + доля листа)]"""
        out = []
        for m in s.j['materials']:
            p = m.get('pbrMetallicRoughness', {}); im = lambda t: Image.open(os.path.join(s.d, s.j['images'][s.j['textures'][t['index']]['source']]['uri'])); a = im(p['baseColorTexture']).convert('RGB'); n = im(m['normalTexture']).convert('RGB').resize(a.size) if 'normalTexture' in m else Image.new('RGB', a.size, (128, 128, 255)); r = im(p['metallicRoughnessTexture']).convert('RGB').resize(a.size) if 'metallicRoughnessTexture' in p else Image.new('RGB', a.size, (255, 200, 0)); al = glob.glob(s.d + '/alpha_*.png'); pick = None
            for q in al:
                k = os.path.basename(q)[6:-4]
                if k == 'main' and len(al) == 1 and (m.get('alphaMode', 'OPAQUE') != 'OPAQUE' or len(s.j['materials']) == 1): pick = q
                if k != 'main' and (k in m['name'] or k.rstrip('s') in m['name']): pick = q
            A = np.asarray(a); N = np.asarray(n); R = np.asarray(r); al = np.asarray(Image.open(pick).convert('L').resize(a.size)) if pick else np.full(A.shape[:2], 255, np.uint8); out.append((np.dstack([A, al]), np.dstack([N[..., 0], N[..., 1], R[..., 1], np.full(A.shape[:2], int(255 * leaf(m['name'])), np.uint8)])))
        return out
    def tris(s, only=None, center=True, mat0=0):
        L = []
        for nm, me, m in s.nodes():
            if only and not only(nm): continue
            for p in s.j['meshes'][me]['primitives']:
                a = p['attributes']; i = s.acc(p['indices']).reshape(-1).astype(np.int64); v = s.acc(a['POSITION']); n = s.acc(a['NORMAL']); u = s.acc(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else np.zeros((len(v), 2)); t = s.acc(a['TANGENT']) if 'TANGENT' in a else np.tile([1., 0, 0, 1], (len(v), 1)); M = m.copy()
                if center: M[:3, 3] = 0
                L.append((nm, soup(v @ M[:3, :3].T + M[:3, 3], n @ np.linalg.inv(M[:3, :3]), u, i, mat0 + p.get('material', 0), np.c_[t[:, :3] @ M[:3, :3].T, t[:, 3]])))
        return L
def soup(v, n, uv, i, mat, t=None):
    i = np.asarray(i).reshape(-1); k = len(i) // 3; D = np.zeros(k, TRI); D['p'] = np.asarray(v, np.float32)[i].reshape(k, 9); D['n'] = np.asarray(n, np.float32)[i].reshape(k, 9); D['uv'] = np.asarray(uv, np.float32)[i].reshape(k, 6); D['m'] = mat if np.isscalar(mat) else np.asarray(mat)[i[::3]]
    if t is None: t = np.tile(np.float32([1, 0, 0, 1]), (len(v), 1))
    D['t'] = np.asarray(t, np.float32)[i].reshape(k, 12); return D
def moved(D, R=None, o=(0, 0, 0), s=1.0):
    """Повернуть, увеличить, сдвинуть (R — 3×3)."""
    E = D.copy(); R = np.eye(3) if R is None else R; k = len(D); E['p'] = ((D['p'].reshape(-1, 3) @ R.T) * s + np.asarray(o)).reshape(k, 9); E['n'] = (D['n'].reshape(-1, 3) @ R.T).reshape(k, 9); t = D['t'].reshape(-1, 4); E['t'] = np.c_[t[:, :3] @ R.T, t[:, 3]].reshape(k, 12); return E
def rot(ax, a):
    c, s = np.cos(a), np.sin(a); return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax])
def write_raw(path, M, D):
    with open(path, 'wb') as f:
        f.write(np.uint32([0x31445243, len(M)]).tobytes())
        for a, b in M: f.write(np.uint32([a.shape[1], a.shape[0]]).tobytes()); f.write(np.ascontiguousarray(a, np.uint8).tobytes()); f.write(np.ascontiguousarray(b, np.uint8).tobytes())
        f.write(np.uint32([len(D)]).tobytes()); f.write(D.tobytes())
def shoot(name, M, D, views):
    """views: [(имя, центр, вправо, вверх, полуширина, полувысота, глубина, w, h, ss[, вырез])] → {имя: картинка h×w×8}"""
    d = TMP + 'shot/' + name; os.makedirs(d, exist_ok=True); write_raw(d + '/m.raw', M, D); L = []
    for v in views: L.append(' '.join([v[0]] + [f'{float(x):.6g}' for x in (*v[1], *v[2], *v[3], v[4], v[5], v[6])] + [str(int(x)) for x in v[7:10]] + ([f'{float(x):.6g}' for x in v[10]] if len(v) > 10 else [])))
    open(d + '/v.txt', 'w').write('\n'.join(L) + '\n'); subprocess.check_call([CARDS, d + '/m.raw', d + '/v.txt', d], stdout=subprocess.DEVNULL); o = {}
    for v in views: b = np.fromfile(f'{d}/{v[0]}.raw', np.uint8); w, h = np.frombuffer(b[:8].tobytes(), np.uint32); o[v[0]] = b[8:].reshape(h, w, 8).copy(); os.remove(f'{d}/{v[0]}.raw')
    os.remove(d + '/m.raw'); return o

# ---------- слои ----------
LIN = np.where(np.arange(256) / 255. <= .04045, np.arange(256) / 255. / 12.92, ((np.arange(256) / 255. + .055) / 1.055) ** 2.4)
def enc(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
def bleed(im):
    """Цвет и нормали расползаются под прозрачное — без тёмной каймы."""
    m = im[..., 3] < 90
    if m.all(): return im
    i = ndi.distance_transform_edt(m, return_distances=False, return_indices=True); o = im[i[0], i[1]].copy(); o[..., 3] = im[..., 3]; return o
def mips(im, tiles=(1, 1), cut=.5, keep=True):
    """Уровни с сохранением доли непрозрачного в каждой ячейке. im — h×w×8 → [(a, b)]"""
    h, w = im.shape[:2]; F = np.dstack([LIN[im[..., :3]], im[..., 3:].astype(np.float64) / 255]); out = []; ty, tx = tiles; al = F[..., 3].copy(); cov = [[(al[y * h // ty:(y + 1) * h // ty, x * w // tx:(x + 1) * w // tx] > cut).mean() for x in range(tx)] for y in range(ty)]
    while True:
        h, w = F.shape[:2]; A = F[..., 3].copy()
        if keep and h >= ty * 2 and w >= tx * 2 and out:
            for y in range(ty):
                for x in range(tx):
                    s = np.s_[y * h // ty:(y + 1) * h // ty, x * w // tx:(x + 1) * w // tx]; q = A[s]; c = cov[y][x]
                    if c > .002: t = np.quantile(q, 1 - min(.999, c)); A[s] = np.clip(q * (cut / max(t, 1e-3)), 0, 1) if t < cut else q
        a = np.dstack([enc(F[..., :3]), A]); b = F[..., 4:]; out.append((np.round(a * 255).astype(np.uint8), np.round(b * 255).astype(np.uint8)))
        if h == 1 and w == 1: break
        H, W = max(1, h // 2), max(1, w // 2); G = F[:H * 2 if h > 1 else 1, :W * 2 if w > 1 else 1]; k = G[..., 3:4] + 1e-3; P = np.dstack([G[..., :3] * k, G[..., 3:4], G[..., 4:] * k, k]); P = P.reshape(H, G.shape[0] // H, W, G.shape[1] // W, 9).mean((1, 3)); F = np.dstack([P[..., :3] / P[..., 8:9], P[..., 3:4], P[..., 4:8] / P[..., 8:9]])
    return out
def save_layers(name, L):
    """L — список наборов уровней; пишет сырые RGBA-файлы для сжатия в Godot."""
    for ch in (0, 1):
        with open(f'{TMP}{name}_{"ab"[ch]}.rgba', 'wb') as f:
            f.write(np.uint32([len(L), L[0][0][0].shape[1], L[0][0][0].shape[0]]).tobytes())
            for m in L:
                for lv in m: f.write(lv[ch].tobytes())
def grid(tiles, h, w):
    """tiles — строки ячеек → один слой."""
    return np.concatenate([np.concatenate([bleed(np.asarray(t)) for t in r], 1) for r in tiles], 0)
def preview(im, path, bg=(150, 165, 180)): a = im[..., 3:4] / 255.; Image.fromarray((im[..., :3] * a * (.4 + .6 * im[..., 6:7] / 255.) + np.float32(bg) * (1 - a)).astype(np.uint8)).save(path)
