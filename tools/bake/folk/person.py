"""Тело для игры: простая сетка с уровнями, формы (рост, возраст, полнота, порода), лица, кости, веса.
Все вершины живут в одной таблице: кожа, выкройная основа (по ней одежда следует за телом), юбочная основа."""
import json, os, sys
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(__file__))
import mh, net

K = 32
PAIR = [('decr', 'incr'), ('down', 'up'), ('in', 'out'), ('backward', 'forward'), ('concave', 'convex'), ('uncompress', 'compress')]
SKIP = ('mouth-trans', 'nose-trans-in', 'nose-trans-out', 'head-trans', 'neck-trans', 'ear-shape', 'head-age', 'eye-trans', 'ear-trans', 'eye-bag-in', 'eye-bag-out')


def parts():
    """Кожа по частям тела: голова, кисти, стопы, остальное; и какая вершина к какой части относится."""
    b = mh.Base(); s = mh.Skel(); W = s.weights(b.n); grp = lambda *p: W[:, [i for i, n in enumerate(s.names) if n.startswith(p)]].sum(1); head = grp('head', 'jaw', 'eye', 'oculi', 'levator', 'orbic', 'risor', 'tempor', 'special', 'tongue', 'oris', 'neck02', 'neck03'); hand = grp('wrist', 'finger', 'metacarpal'); foot = grp('foot', 'toe'); return b, s, W, head, hand, foot


def split(F, FT, P, UV):
    """Вершины с повторами на швах развёртки."""
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); U = np.concatenate([FT[:, [0, 1, 2]], FT[:, [0, 2, 3]]]); k = np.stack([T.ravel(), U.ravel()], 1); u, inv = np.unique(k, axis=0, return_inverse=True); return u[:, 0], UV[u[:, 1]], inv.reshape(-1, 3)


def reduce(P, N, uv, T, lab, want):
    """Упростить по частям: у головы и кистей треугольников больше. want — число на часть. Возвращает уровни."""
    tl = lab[T]; part = np.where((tl == tl[:, :1]).all(1), tl[:, 0], 0); lock = np.zeros(len(P), np.uint8)
    for a in np.unique(part): # стыки частей неподвижны
        A = np.zeros(len(P), bool); A[T[part == a]] = True; B = np.zeros(len(P), bool); B[T[part != a]] = True; lock[A & B] = 1
    k = np.round(P * 1e5).astype(np.int64); _, inv = np.unique(k, axis=0, return_inverse=True); inv = inv.ravel(); m = np.zeros(inv.max() + 1, np.uint8); np.maximum.at(m, inv, lock); lock = m[inv]; out = []
    A = np.concatenate([N * .5, uv * 2], 1); cur = {a: T[part == a] for a in np.unique(part)}
    for lev, w in enumerate(want):
        if lev < 1:
            for a in cur: cur[a] = net.simplify(P, cur[a], w[a], A, np.ones(5) * .4, lock, err=.03)
            out.append(np.concatenate(list(cur.values()))); continue
        out.append(net.simplify(P, out[-1], sum(w.values()), A, np.ones(5) * (.35 if lev < 2 else .12), None, err=.5)) # дальше — целиком, без стыков
    return out


def sliders():
    """Черты лица: пары «меньше — больше», левая и правая сторона вместе."""
    D = mh.MH + '/targets'; S = {}
    for d in ('nose', 'mouth', 'eyes', 'chin', 'cheek', 'ears', 'forehead', 'head', 'neck', 'eyebrows'):
        for f in sorted(os.listdir(f'{D}/{d}')):
            if not f.endswith('.target'): continue
            n = f[:-7]; side = n[:2] in ('l-', 'r-'); q = n[2:] if side else n
            if any(k in q for k in SKIP): continue
            base, end = q.rsplit('-', 1); key, sg = q, 1
            for a, c in PAIR:
                if end in (a, c): key = base; sg = -1 if end == a else 1
            S.setdefault(key, {-1: [], 1: []})[sg].append(f'{D}/{d}/{f}')
    return S


def shapes(M, L, use):
    """Главные формы тела: 288 сочетаний признаков ужаты до K."""
    A = M[:, use].reshape(len(M), -1).astype(np.float64); U, s, Vt = np.linalg.svd(A, full_matrices=False); return (U[:, :K] * s[:K]).astype(np.float32), Vt[:K].reshape(K, len(use), 3).astype(np.float32)


def build(log=True):
    b, sk, W, head, hand, foot = parts(); M, L = mh.macros(); F = b.F[b.G == 'body']; FT = b.FT[b.G == 'body']; V = b.V + mh.body(M, L, sex=.5); T0 = net.fan(F); N = net.normals(V, T0); src, uv, T = split(F, FT, V, b.T)
    # внутренность рта и мешки глаз: оставляем, но грубо
    lab = np.where(head > .5, 1, np.where(hand > .5, 2, np.where(foot > .5, 3, 0)))[src]
    face = np.zeros(b.n); fc = (V[:, 2] > .02) & (head > .5); lab = np.where((lab == 1) & fc[src], 4, lab); LV = reduce(V[src], N[src], uv, T, lab, [{0: 2600, 1: 1500, 2: 2600, 3: 700, 4: 4400}, {0: 1000, 1: 420, 2: 460, 3: 160, 4: 1100}, {0: 340, 1: 110, 2: 70, 3: 36, 4: 230}, {0: 110, 1: 34, 2: 20, 3: 12, 4: 46}])
    u = np.unique(np.concatenate([l.ravel() for l in LV])); m = -np.ones(len(src), np.int64); m[u] = np.arange(len(u)); LV = [m[l] for l in LV]; src = src[u]; uv = uv[u]
    tights = b.group('helper-tights'); skirt = b.group('helper-skirt'); eyes = np.concatenate([b.group('helper-l-eye'), b.group('helper-r-eye')]); hair = b.group('helper-hair'); joints = np.unique(np.concatenate([np.array(v) for v in sk.joint.values()]))
    use = np.unique(np.concatenate([src, tights, skirt, eyes, hair])); at = -np.ones(b.n, np.int64); at[use] = np.arange(len(use)); C, B = shapes(M, L, np.concatenate([use, joints])); err = np.einsum('ik,kvc->ivc', C, B) - M[:, np.concatenate([use, joints])]
    # выкройная основа: треугольники, к которым привязывается одежда
    quad = lambda n: net.fan(b.F[b.G == n]); cage = {'tights': at[quad('helper-tights')], 'skirt': at[quad('helper-skirt')], 'skin': at[T0[(at[T0] >= 0).all(1)]]}
    R = dict(base=b, skel=sk, use=use, at=at, mean=b.V[use], coef=C, basis=B[:, :len(use)], src=at[src], uv=uv, lods=LV, W=W[use], cage=cage, tags=L, joints=joints, jmean=b.V[joints], jbasis=B[:, len(use):], head=head[use], hand=hand[use], foot=foot[use])
    if log: print('вершин', len(use), 'кожа', len(src), 'треугольников', [len(l) for l in LV], 'ошибка форм мм', np.round(np.percentile(np.linalg.norm(err, axis=2), [50, 95, 99.9]) * 1000, 2))
    return R


if __name__ == '__main__':
    R = build(); S = sliders(); print('черт лица', len(S), ' '.join(S)[:900]); np.savez(mh.OUT + '/person_test.npz', src=R['use'][R['src']], uv=R['uv'], **{f'L{i}': l for i, l in enumerate(R['lods'])})
