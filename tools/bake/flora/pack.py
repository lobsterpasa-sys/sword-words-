"""Растения → файлы игры: сетки (flora.bin) и слои картинок (…_a.rgba, …_b.rgba для florapack.gd).
python3 pack.py mesh | tex | imp <часть> <частей> | join"""
import sys, pickle
from lib import *; import species as sp
sys.path.insert(0, os.environ.get('PYLIB', '/tmp/claude-0/s/323454360537/scratchpad/ph/pylib'))
DECID = {'oak', 'birch', 'linden', 'maple', 'beech', 'poplar', 'willow', 'apple', 'ash', 'hazel'}; NAMES = [m[0] for m in sp.M]; IMP = [m[0] for m in sp.M if sp.S[m[1]].get('im', 1)]
def decid(o): l = o['lod'][0][1]; return l is not None and sp.LEAF[int(l['l'][0])] in DECID and o['sp'] != 'dead'
def load(n): return pickle.load(open(f'{TMP}models/{n}.pkl', 'rb'))
def dims(o): return max(o['R'] * 1.16 + .25, .4), o['H'] * 1.045 + .15   # полуширина и высота снимка
def mesh():
    import zstandard; blob = bytearray(); J = {'leaf': sp.LEAF, 'bark': sp.BARK, 'models': []}
    def put(m):
        if m is None: return None
        while len(blob) % 4: blob.append(0)
        v = m['v'].astype(np.float32); lo = v.min(0); st = np.maximum((v.max(0) - lo) / 65535, 1e-6); o = len(blob); uv = m['uv'].astype(np.float32); ul = uv.min(0); us = np.maximum((uv.max(0) - ul) / 65535, 1e-7); blob.extend(np.round((v - lo) / st).astype('<u2').tobytes()); blob.extend(np.round((uv - ul) / us).astype('<u2').tobytes()); blob.extend(np.c_[np.round(m['n'] * 127), 0 * v[:, :1]].astype(np.int8).tobytes()); t = m['t']; blob.extend(np.c_[np.round(unit(t[:, :3]) * 127), np.sign(t[:, 3:]) * 127].astype(np.int8).tobytes()); blob.extend(np.round(m['c'] * 255).astype(np.uint8).tobytes()); blob.extend(m['i'].astype('<u4').tobytes()); return dict(o=o, n=len(v), k=int(m['i'].size), l=int(m['l'][0]), lo=[float(x) for x in lo], st=[float(x) for x in st], ul=[float(x) for x in ul], us=[float(x) for x in us])
    unit = lambda q: q / (np.linalg.norm(q, axis=1, keepdims=True) + 1e-9)
    for i, n in enumerate(NAMES):
        o = load(n); w, h = dims(o); J['models'].append(dict(name=n, sp=o['sp'], H=round(o['H'], 2), R=round(o['R'], 2), tr=round(o['tr'], 3), decid=int(decid(o)), im=IMP.index(n) if n in IMP else -1, vis=sp.S[o['sp']].get('vis', 16), w=round(w, 3), h=round(h, 3), lod=[[put(a), put(b)] for a, b in o['lod']]))
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); raw = np.uint32([0x31524c46, len(j)]).tobytes() + j + bytes(blob); z = zstandard.ZstdCompressor(level=19).compress(raw); open(TMP + 'flora.bin', 'wb').write(b'PKZ1' + np.uint32([len(raw)]).tobytes() + z); print('сетки', len(NAMES), f'{len(raw) / 1e6:.1f} → {len(z) / 1e6:.2f} МБ')
def imp(K, N):
    """Дальние деревья: восемь сторон с листвой и восемь без листвы."""
    import look
    for i, n in enumerate(IMP):
        if i % N != K or (len(sys.argv) > 4 and not any(n.startswith(a) for a in sys.argv[4:])): continue
        o, M, D = look.scene(n); w, h = dims(o); D = [d for d, _ in D]; dec = decid(o); rows = []
        for bare in (0, 1):
            E = [d.copy() for d in D]
            if bare and dec: uv = E[-1]['uv'].reshape(-1, 3, 2); c = np.floor(uv.mean(1, keepdims=True) * 2) / 2; E[-1]['uv'] = (uv - c + .5).reshape(-1, 6)
            a = np.arange(8) * np.pi / 4 + (np.pi / 8 if bare and not dec else 0); s = shoot(f'imp{K}', M, np.concatenate(E), [(f'v{k}', (0, h / 2 - .1, 0), (np.cos(t), 0, -np.sin(t)), (0, 1, 0), w, h / 2, 1e6, 128, 256, 5) for k, t in enumerate(a)]); rows.append([s[f'v{k}'] for k in range(8)])
        im = grid(rows, 256, 128); np.save(f'{TMP}imp_{n}.npy', im); print(n, end=' ', flush=True)
def tex():
    from concurrent.futures import ThreadPoolExecutor as TP
    with TP(4) as ex:
        L = list(ex.map(lambda n: mips(np.load(f'{TMP}leaf_{n}.npy'), {'spruce': (1, 2), 'palm': (1, 2), 'herb': (8, 8), 'flowers': (4, 4), 'wild': (4, 4), 'field': (4, 4), 'grass': (4, 2)}.get(n, (2, 2))), sp.LEAF)); save_layers('leaf', L); B = [*np.load(TMP + 'bark.npy'), *np.load(TMP + 'bark2.npy')]; save_layers('bark', [mips(b, keep=False) for b in B])
    print('листва', len(L), 'кора', len(B))
def join(): L = [mips(np.load(f'{TMP}imp_{n}.npy'), (2, 8)) for n in IMP]; save_layers('imp', L); print('дальние', len(L))
if __name__ == '__main__': tool(); a = sys.argv[1]; {'mesh': mesh, 'tex': tex, 'join': join}[a]() if a != 'imp' else imp(int(sys.argv[2]), int(sys.argv[3]))
