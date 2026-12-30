"""Все звери → beasts.bin: beasts.py <папка> [порода…]. Для каждого — три подробности, кости, шерсть, отметины и повадки.
Точка: место, нормаль, направление шерсти, отметины (белое, голая кожа, полосы, тень), фаза полос и длина шерсти, вид (0 шерсть, 1 левое ухо, 2 глаз, 3 ус, 4 рог и копыто), кости и веса."""
import json, os, struct, sys, time, pickle
from multiprocessing import Pool
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import flesh, kinds
from flesh import unit

DT = np.dtype([('p', '<f4', 3), ('n', 'i1', 4), ('c', 'i1', 4), ('t', 'u1', 4), ('f', '<f4', 2), ('k', 'u1', 4), ('b', 'u1', 4), ('w', 'u1', 4)])


def shade(f, P, N, size):
    """Мягкая тень от собственного тела: под брюхом, между ног, под подбородком."""
    o = np.zeros(len(P))
    for d, w in ((.03, .30), (.07, .32), (.14, .38)): h = d * size; o += w * np.clip(1 - f.field(P + N * h) / h, 0, 1)
    return np.clip(1 - o, .12, 1)


def points(k, P, N, side=1):
    f = k['flesh']; B, fur, comb, tone = f.dress(P, k['soft'], .01, k.get('comb', (0, -.15, -1))); ph, st = k['stripe'](P, N, B, {n: i for i, n in enumerate(f.names)}); V = np.zeros(len(P), DT); V['p'] = P; comb = comb - N * (comb * N).sum(1, keepdims=True); l = np.linalg.norm(comb, axis=1, keepdims=True); comb = np.where(l > 1e-3, comb / np.maximum(l, 1e-6), np.cross(N, [1, 0, 0]))
    V['n'][:, :3] = np.round(N * 127); V['c'][:, :3] = np.round(comb * 127); V['c'][:, 3] = 127; V['t'][:, 0] = np.clip(tone[:, 1], 0, 1) * 255; V['t'][:, 1] = np.clip(tone[:, 2], 0, 1) * 255; V['t'][:, 2] = np.clip(st, 0, 1) * 255; V['t'][:, 3] = shade(f, P, N, k['size']) * 255; V['f'][:, 0] = ph; V['f'][:, 1] = fur; ear = B[:, f.names.index('earL')] > .5; V['k'][:, 0] = np.where(ear, 1, 0)
    if k.get('horn'): hard = k['horn'](P, B, {n: i for i, n in enumerate(f.names)}); V['k'][hard, 0] = 4; V['f'][hard, 1] = 0
    i = np.argsort(-B, 1)[:, :4]; w = np.take_along_axis(B, i, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); V['b'] = i; V['w'] = q; return V


def both(k, P, N):
    """Свойства точек целого зверя: правая половина считается по левой."""
    names = k['flesh'].names; R = P[:, 0] < 0; Q, M = P.copy(), N.copy(); Q[R, 0] *= -1; M[R, 0] *= -1; V = points(k, Q, M); m = np.array([names.index(n[:-1] + 'R') if n[-1] == 'L' and n[:-1] + 'R' in names else i for i, n in enumerate(names)], np.uint8); V['p'][:, 0] = P[:, 0]; V['n'][R, 0] *= -1; V['c'][R, 0] *= -1; V['b'][R] = m[V['b'][R]]; V['k'][R, 0] = np.where(V['k'][R, 0] == 1, 0, V['k'][R, 0]); return V


def eyes(k, near):
    e = k['eye']; n = 10 if near else 5; m = n * 2; a = np.linspace(0, np.pi * .62, n); b = np.linspace(0, 2 * np.pi, m, endpoint=False); L = [([np.sin(x) * np.cos(y), np.sin(x) * np.sin(y), np.cos(x)]) for x in a for y in b]; Q = np.array(L); T = np.array([t for i in range(n - 1) for j in range(m) for t in ((i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m), (i * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m))]); vs, ts, at = [], [], 0
    for s in (1, -1):
        ax = unit(np.multiply(e['axis'], (s, 1, 1))); x = unit(np.cross((0, 1, 0), ax)); y = np.cross(ax, x); W = Q[:, :1] * x + Q[:, 1:2] * y + Q[:, 2:] * ax; V = np.zeros(len(W), DT); V['p'] = np.multiply(e['c'], (s, 1, 1)) + W * e['r'] * np.array(e.get('scale', (1, 1, 1))); V['n'][:, :3] = np.round(W * 127); V['c'][:, 1] = 127; V['t'] = (0, 0, 0, 255); V['f'] = Q[:, :2] / np.sin(np.arccos(e.get('iris', .75))); V['k'][:, 0] = 2; V['k'][:, 1] = e.get('slit', 0); V['b'][:, 0] = kinds.BONES.index('head'); V['w'][:, 0] = 255; vs.append(V); ts.append(T + at); at += len(V)
    return np.concatenate(vs), np.concatenate(ts)


def whiskers(k):
    vs, ts, at = [], [], 0
    for c, d, ln in k.get('whisk', []):
        for s in (1, -1):
            q = np.multiply(c, (s, 1, 1)); u = unit(np.multiply(d, (s, 1, 1))); w = unit(np.cross(u, (0, 0, 1))) * k.get('whisk_w', .00045); V = np.zeros(8, DT)
            for i in range(4): t = i / 3; p = q + u * ln * t + np.array([0, -1, 0]) * ln * .28 * t * t; a = (1 - t) * .9 + .1; V['p'][i * 2] = p + w * a; V['p'][i * 2 + 1] = p - w * a; V['f'][i * 2:i * 2 + 2, 0] = t
            V['n'][:, 1] = 127; V['c'][:, 2] = 127; V['t'] = (255, 0, 0, 255); V['k'][:, 0] = 3; V['b'][:, 0] = kinds.BONES.index('head'); V['w'][:, 0] = 255; T = np.array([t for i in range(3) for t in ((i * 2, i * 2 + 1, i * 2 + 2), (i * 2 + 1, i * 2 + 3, i * 2 + 2))]); vs.append(V); ts.append(np.concatenate([T, T[:, ::-1]]) + at); at += 8
    return (np.concatenate(vs), np.concatenate(ts)) if vs else (np.zeros(0, DT), np.zeros((0, 3), int))


def one(name):
    t0 = time.time(); k = kinds.KINDS[name](); f = k['flesh']; P, T = f.mesh(k['lo'], k['hi'], k['h']); N = f.normal(P); P, T, N = flesh.whole(P, T, N, flip=(0,)); L = []
    for l, n in enumerate(k['tris']):
        t = flesh.lod(P, T, N, n, w=k.get('keep', .12)); t, p, nn = flesh.tidy(t, P, N); V = both(k, p, nn); parts = [(V, t)]
        if k.get('eye') and l < 2: parts.append(eyes(k, l == 0))
        body = (V, t)
        if l == 0: parts.append(whiskers(k))
        at = 0; vs, ts = [], []
        for v, q in parts: vs.append(v); ts.append(q + at); at += len(v)
        L.append((np.concatenate(vs), np.concatenate(ts), len(body[0]), len(body[1])))
    print('%-8s %s треугольников, %.1f с' % (name, ' / '.join(str(len(t)) for _, t, _, _ in L), time.time() - t0), flush=True); return name, [(v.tobytes(), t.astype('<u2').tobytes(), len(v), len(t), bv, bt) for v, t, bv, bt in L], dict(bones=f.names, parent=[f.names.index(kinds.PARENT[b]) if kinds.PARENT[b] else -1 for b in f.names], J=[[round(float(x), 5) for x in k['J'][b]] for b in f.names], end=list(k['end']), size=k['size'])


def main():
    import zstandard
    out = sys.argv[1]; want = sys.argv[2:] or list(kinds.KINDS); keep = out + '/beasts.pkl'; have = pickle.load(open(keep, 'rb')) if os.path.exists(keep) else {}
    with Pool(min(3, len(want))) as p:
        for name, L, info in p.imap_unordered(one, want): have[name] = (L, info)
    pickle.dump(have, open(keep, 'wb')); blob = b''; J = {}
    for name in kinds.KINDS:
        if name not in have: continue
        L, info = have[name]; info = dict(info); info['act'] = kinds.ACTS.get(name, {}); info['lod'] = []
        for v, t, nv, nt, bv, bt in L: info['lod'].append([len(blob), nv, len(blob) + len(v), nt, bv, bt]); blob += v + t; blob += b'\0' * (-len(blob) % 4)
        J[name] = info
    js = json.dumps(J, ensure_ascii=False, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); raw = struct.pack('<I', len(js)) + js + blob; z = zstandard.ZstdCompressor(level=19).compress(raw); open(out + '/beasts.bin', 'wb').write(b'PKZ1' + struct.pack('<I', len(raw)) + z); print('beasts.bin %.2f МБ, пород %d' % ((len(z) + 8) / 1e6, len(J)))


if __name__ == '__main__': main()
