"""Примерка: вещь привязывается к выкройной основе тела (шесть вершин с долями), получает кости, юбочные кости и список закрытых мест."""
import os, sys
import numpy as np
from scipy import sparse
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(__file__))
import mh, net

SECT = 8 # юбка: восемь клиньев по кругу, у каждого верхняя и нижняя кость


def closest(P, V, T, k=14):
    """Ближайшая точка на треугольниках: номер треугольника, доли вершин, расстояние."""
    C = V[T].mean(1); d, c = cKDTree(C).query(P, k=k); best = np.full(len(P), 1e9); bt = np.zeros(len(P), int); bw = np.zeros((len(P), 3))
    for j in range(k):
        t = T[c[:, j]]; a, b, e = V[t[:, 0]], V[t[:, 1]], V[t[:, 2]]; u, v = b - a, e - a; w = P - a; uu, uv, vv = (u * u).sum(1), (u * v).sum(1), (v * v).sum(1); wu, wv = (w * u).sum(1), (w * v).sum(1); D = np.maximum(uu * vv - uv * uv, 1e-18); s = (vv * wu - uv * wv) / D; r = (uu * wv - uv * wu) / D; B = np.stack([1 - s - r, s, r], 1); out = (B < 0).any(1)
        if out.any(): # вне треугольника — ближайшая точка рёбер
            q = np.nonzero(out)[0]; bd = np.full(len(q), 1e9); bb = np.zeros((len(q), 3))
            for x, y in ((0, 1), (1, 2), (2, 0)):
                A, Z = V[t[q, x]], V[t[q, y]]; l = Z - A; h = np.clip(((P[q] - A) * l).sum(1) / np.maximum((l * l).sum(1), 1e-18), 0, 1); g = np.linalg.norm(P[q] - A - l * h[:, None], axis=1); m = g < bd; bd[m] = g[m]; z = np.zeros((len(q), 3)); z[:, x] = 1 - h; z[:, y] = h; bb[m] = z[m]
            B[q] = bb
        g = np.linalg.norm(P - (V[t] * B[:, :, None]).sum(1), axis=1); m = g < best; best[m] = g[m]; bt[m] = c[m, j]; bw[m] = B[m]
    return bt, bw, best


def prune(W, k):
    """Оставить k главных долей."""
    W = W.tocsr(); n = W.shape[0]; I = np.zeros((n, k), np.int64); X = np.zeros((n, k))
    for i in range(n):
        a, b = W.indptr[i], W.indptr[i + 1]; o = np.argsort(-W.data[a:b])[:k]; I[i, :len(o)] = W.indices[a:b][o]; X[i, :len(o)] = W.data[a:b][o]
        if len(o) < k: I[i, len(o):] = I[i, 0]
    return I, X / np.maximum(X.sum(1), 1e-9)[:, None]


def distance(P, T):
    """Расстояние по ткани до ближайшего края."""
    from scipy.sparse.csgraph import dijkstra
    b, _ = net.border(T, len(P)); e = net.edges(T); l = np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1); G = sparse.coo_matrix((np.r_[l, l], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(P), len(P))).tocsr()
    if not b.any(): return np.full(len(P), 1.0)
    d = dijkstra(G, indices=np.nonzero(b)[0], min_only=True); return np.where(np.isfinite(d), d, 1.0)


class Fit:
    """R — тело из person.build; V — вершины этого тела в стойке манекена (все из R['use'])."""

    def __init__(s, R, sex): s.R = R; s.V = R['base'].V[R['use']] + mh.body(*mh.macros(), sex=sex)[R['use']]; b = R['base']; full = b.V + mh.body(*mh.macros(), sex=sex); s.floor = full[b.body][:, 1].min(); h, _ = R['skel'].points(full); s.J = {n: h[i] for i, n in enumerate(R['skel'].names)}; s.height = full[b.body][:, 1].max() - s.floor

    def stand(s):
        """Стойка примерки: руки опущены (так же считает игра). Повороты и сдвиги костей, место основы."""
        import tailor
        n, par = s.R['order'], s.R['par']; k = len(n); Q = np.zeros((k, 3, 3)); at = np.array([s.J[a] for a in n]); J = at.copy()
        for i, a in enumerate(n): l = tailor.hanging(a); Q[i] = l if par[i] < 0 else Q[par[i]] @ l; at[i] = J[i] if par[i] < 0 else at[par[i]] + Q[par[i]] @ (J[i] - J[par[i]])
        e = SECT * 2; s.Q = np.concatenate([Q, np.tile(np.eye(3), (e, 1, 1))]); s.S = np.concatenate([at - np.einsum('nij,nj->ni', Q, J), np.zeros((e, 3))]); s.D = s.down(s.V, *s.R['four']); return s

    def down(s, P, bi, bw): w = bw / 255.; return np.einsum('vk,vkij,vj->vi', w, s.Q[bi], P) + np.einsum('vk,vki->vi', w, s.S[bi])

    def arms(s):
        """Доля костей руки у вершин тела и основ."""
        n = s.R.get('order', s.R['skel'].names); k = [i for i, q in enumerate(n) if q.split('.')[0].rstrip('0123456789-') in ('shoulder', 'upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal')]; return np.asarray(s.R['W'][:, k].sum(1)).ravel()

    def bind(s, P, T, cage=('tights',), smooth=10, k=6, part=None):
        """Привязка: индексы и доли вершин основы, отступ, доли костей. part: 1 — рукав (только к руке), 2 — стан (только к телу), 0 — к ближайшему."""
        R = s.R; F = np.concatenate([R['cage'][c] for c in cage]); n = len(P); bt = np.zeros((n, 3), int); bw = np.zeros((n, 3)); part = np.zeros(n, int) if part is None else part; arm = s.arms()[F].mean(1)
        for c in np.unique(part): m = part == c; g = F if c == 0 else F[arm > .45] if c == 1 else F[arm < .55]; t, w, _ = closest(P[m], s.V, g); bt[m] = g[t]; bw[m] = w
        W = sparse.coo_matrix((bw.ravel(), (np.repeat(np.arange(n), 3), bt.ravel())), (n, len(s.V))).tocsr(); M = net.smoother(T, n)
        for _ in range(smooth): W = W * .5 + (M @ W) * .5
        I, X = prune(W, k); off = P - (s.V[I] * X[:, :, None]).sum(1); B = W @ R['W']; return I, X, off, np.asarray(B)

    def skirt(s, P, B, nb, top=None, hang=None):
        """Подол ниже бёдер отдаётся юбочным костям. nb — число обычных костей; кости юбки идут следом."""
        hip = s.J['upperleg01.L'][1] + .035; knee = s.J['lowerleg01.L'][1]; c = s.J['upperleg01.L'][2]; t = (hip - P[:, 1]) / (hip - knee); a = np.arctan2(P[:, 0], P[:, 2] - c) / (2 * np.pi) * SECT; i = np.floor(a).astype(int); f = a - i; k = np.clip((t + .12) / .42, 0, 1); k = k * k * (3 - 2 * k)
        if hang is not None: k = k * hang
        g = np.clip((t - .82) / .36, 0, 1); O = np.concatenate([B * (1 - k)[:, None], np.zeros((len(P), SECT * 2))], 1); r = np.arange(len(P)); a0 = i % SECT; a1 = (i + 1) % SECT; O[r, nb + a0] += k * (1 - f) * (1 - g); O[r, nb + a1] += k * f * (1 - g); O[r, nb + SECT + a0] += k * (1 - f) * g; O[r, nb + SECT + a1] += k * f * g; return O

    def covers(s, P, T, reach=.10, low=None):
        """Насколько глубоко под вещью каждая вершина тела и основ: метры до ближайшего края ткани, 0 — не закрыта."""
        N = s.normal(); d = distance(P, T); pn = net.normals(P, T); tr = cKDTree(P); q, i = tr.query(s.V + N * .01, k=1); v = P[i] - s.V; al = (v * N).sum(1); side = (pn[i] * N).sum(1); hip = s.J['upperleg01.L'][1] + .02; far = np.where(s.V[:, 1] < hip, reach, np.minimum(reach, .065)); ok = (q < far) & (al > -.012) & (side > -.2) & (s.V[:, 1] < P[:, 1].max() + .01)
        if low is not None: ok &= ~((s.V[:, 1] < P[:, 1].min() + low))
        # одиночные просветы среди закрытого (складки, редкая сетка) — закрыть
        F = np.concatenate([s.R['cage'][c] for c in ('skin', 'tights', 'skirt') if c in s.R['cage']]); M = net.smoother(F, len(s.V)); o = ok.astype(float); lone = np.asarray(M.sum(1)).ravel() < .5
        near = lambda x: np.asarray((M @ x)).ravel() > 1e-6
        e = ok.copy()
        for _ in range(5): e = e | near(e.astype(float))
        for _ in range(5): e = e & ~near((~e & ~lone).astype(float))
        fill = (e | (d[i] > .03)) & ~ok & (d[i] > .012) & (q < far * 1.5) & (s.V[:, 1] < P[:, 1].max() + .01); dep = np.where(ok, d[i], 0.); void = o
        for _ in range(6): m = np.asarray(M @ (dep > 0).astype(float)).ravel(); a = np.asarray(M @ dep).ravel(); g = fill & (dep <= 0) & (m > 0); dep[g] = a[g] / m[g]
        return dep

    def normal(s):
        if not hasattr(s, 'N'):
            n = np.zeros_like(s.V)
            for c in ('skin', 'tights', 'skirt'):
                if c not in s.R['cage']: continue
                F = s.R['cage'][c]; m = net.normals(s.V, F); u = np.unique(F); n[u] = m[u]
            s.N = n
        return s.N


def four(B, k=4):
    """Четыре главные кости вершины, доли в сумме 255."""
    o = np.argsort(-B, 1)[:, :k]; w = np.take_along_axis(B, o, 1); w = w / np.maximum(w.sum(1), 1e-9)[:, None]; q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); return o.astype(np.uint8), q.astype(np.uint8)
