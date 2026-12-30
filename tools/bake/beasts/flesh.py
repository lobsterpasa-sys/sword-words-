"""Звери: тело лепится из гладко слитых капель, стержней и ушей (поле расстояний). Из поля вынимается сетка, а кости, направление шерсти и отметины берутся от ближних частей."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'folk'))
import net
from skimage import measure

F = np.float32


def unit(v): v = np.asarray(v, float); return v / max(1e-9, np.linalg.norm(v))
def rot(ax, ay, az):
    """Поворот: вокруг x, потом y, потом z (рад)."""
    cx, sx, cy, sy, cz, sz = np.cos(ax), np.sin(ax), np.cos(ay), np.sin(ay), np.cos(az), np.sin(az)
    return np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])


class Part:
    """Одна часть тела. bone — чья, k — насколько мягко сливается, fur — длина шерсти (м), comb — куда зачёсана, tone — отметины: r полосы, g белое, b голая кожа."""
    def __init__(s, kind, bone, k, fur, comb, tone, cut, **q): s.kind, s.bone, s.k, s.fur, s.comb, s.tone, s.cut, s.q = kind, bone, k, fur, comb, tone, cut, q

    def dist(s, P):
        q = s.q
        if s.kind == 'ball':
            v = P - np.asarray(q['c'], F); v = v @ np.asarray(q['R'], F) if q.get('R') is not None else v; r = np.asarray(q['r'], F); a = np.sqrt(((v / r) ** 2).sum(1)); b = np.sqrt(((v / (r * r)) ** 2).sum(1)); return np.where(b < 1e-6, -r.min(), a * (a - 1) / np.maximum(b, 1e-6))
        if s.kind == 'rod':
            a, b, ra, rb, fl = np.asarray(q['a'], F).copy(), np.asarray(q['b'], F).copy(), q['ra'], q['rb'], q['flat']; c = a[0]; P = P.copy(); P[:, 0] = c + (P[:, 0] - c) / fl; b[0] = c + (b[0] - c) / fl; ba = b - a; l2 = float(ba @ ba); rr = ra - rb; a2 = l2 - rr * rr
            if a2 <= 0: a2 = 1e-9
            il = 1 / l2; pa = P - a; y = pa @ ba; z = y - l2; w = pa * l2 - y[:, None] * ba; x2 = (w * w).sum(1); y2 = y * y * l2; z2 = z * z * l2; k = np.sign(rr) * rr * rr * x2; o = (np.sqrt(x2 * a2 * il) + y * rr) * il - ra; m = np.sign(z) * a2 * z2 > k; o = np.where(m, np.sqrt(x2 + z2) * il - rb, o); o = np.where(~m & (np.sign(y) * a2 * y2 < k), np.sqrt(x2 + y2) * il - ra, o); return o * min(1.0, fl)
        if s.kind == 'ear':  # лист: основание c, оси u (ширина), v (высота), w (вперёд); выгнут
            v = P - np.asarray(q['c'], F); R = np.asarray(q['R'], F); u, h, d = v @ R[:, 0], v @ R[:, 1], v @ R[:, 2]; t = np.clip(h / q['h'], 0, 1); wid = q['w'] * np.power(np.maximum(1 - t, 0), q.get('p', .7)) * (1 + q.get('fat', 0) * np.sin(np.pi * t)); du = np.maximum(np.abs(u) - wid, 0); dh = np.maximum(h - q['h'], 0) + np.maximum(-h, 0); bend = q.get('cup', .5) * u * u / max(q['w'], 1e-6) + q.get('back', 0) * t * t * q['h']; dw = np.abs(d - bend) - q['t'] * (1 - .5 * t); return np.sqrt(du * du + dh * dh + np.maximum(dw, 0) ** 2) + np.minimum(np.maximum(np.maximum(np.abs(u) - wid, h - q['h']), np.maximum(dw, -h)), 0) * .8
        raise ValueError(s.kind)


class Flesh:
    def __init__(s, bones): s.bones = bones; s.parts = []; s.names = list(bones)
    def _add(s, kind, bone, k, fur, comb, tone, cut, **q): assert bone in s.names, bone; s.parts.append(Part(kind, bone, k, fur, comb, tone, cut, **q)); return s.parts[-1]
    def ball(s, bone, c, r, k=.02, turn=None, fur=None, comb=None, tone=(0, 0, 0), cut=False): return s._add('ball', bone, k, fur, comb, tone, cut, c=c, r=(r, r, r) if np.isscalar(r) else r, R=None if turn is None else rot(*turn))
    def rod(s, bone, a, b, ra, rb, k=.02, flat=1.0, fur=None, comb=None, tone=(0, 0, 0), cut=False): return s._add('rod', bone, k, fur, comb if comb is not None else unit(np.subtract(b, a)), tone, cut, a=a, b=b, ra=ra, rb=rb, flat=flat)
    def ear(s, bone, c, w, h, t, turn=(0, 0, 0), k=.004, fur=None, comb=None, tone=(0, 0, 0), **q): return s._add('ear', bone, k, fur, comb, tone, False, c=c, w=w, h=h, t=t, R=rot(*turn), **q)

    def grow(s, o, m, *bones):
        """Увеличить готовые части этих костей в m раз от точки o."""
        f = lambda v: tuple(np.add(o, np.multiply(np.subtract(v, o), m)))
        for p in s.parts:
            if p.bone not in bones: continue
            q = p.q; p.k *= m
            for n in ('a', 'b', 'c'):
                if n in q: q[n] = f(q[n])
            for n in ('ra', 'rb', 'w', 'h', 't'):
                if n in q: q[n] *= m
            if 'r' in q: q['r'] = tuple(np.multiply(q['r'], m))
        return f

    def field(s, P):
        P = np.asarray(P, F); d = None
        for p in s.parts:
            e = p.dist(P)
            if d is None: d = e; continue
            if p.cut: h = np.maximum(p.k - np.abs(d + e), 0) / p.k; d = np.maximum(d, -e) + h * h * p.k * .25
            else: h = np.maximum(p.k - np.abs(d - e), 0) / p.k; d = np.minimum(d, e) - h * h * p.k * .25
        return d

    def normal(s, P, e=8e-4):
        P = np.asarray(P, F); n = np.stack([s.field(P + np.eye(3, dtype=F)[i] * e) - s.field(P - np.eye(3, dtype=F)[i] * e) for i in range(3)], 1); return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

    def mesh(s, lo, hi, h):
        """Половина x ≥ 0: зверь симметричен. Мелкая сетка считается только у поверхности."""
        B = 6; n = [int(np.ceil((hi[0]) / h / B)) * B, int(np.ceil((hi[1] - lo[1]) / h / B)) * B, int(np.ceil((hi[2] - lo[2]) / h / B)) * B]; o = np.array([0, lo[1], lo[2]], F); C = [k // B for k in n]; g = np.stack(np.meshgrid(*[(np.arange(c) + .5) * B * h for c in C], indexing='ij'), -1).reshape(-1, 3).astype(F) + o; dc = s.field(g); V = np.repeat(np.repeat(np.repeat(np.sign(dc).reshape(C), B, 0), B, 1), B, 2).astype(F); V = np.pad(V, ((0, 1), (0, 1), (0, 1)), mode='edge') * h * 4
        near = np.where(np.abs(dc) < B * h * 1.35 + .004)[0]; q = np.stack(np.meshgrid(*[np.arange(B + 1)] * 3, indexing='ij'), -1).reshape(-1, 3)
        for a in range(0, len(near), 4000):
            c = np.stack(np.unravel_index(near[a:a + 4000], C), 1) * B; I = (c[:, None, :] + q[None]).reshape(-1, 3); V[I[:, 0], I[:, 1], I[:, 2]] = s.field(I * F(h) + o)
        P, T, _, _ = measure.marching_cubes(V, 0.0, spacing=(h, h, h), gradient_direction='ascent'); P = P.astype(F) + o; P[np.abs(P[:, 0]) < h * 1e-3, 0] = 0; N = s.normal(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = T if (f * N[T].mean(1)).sum() > 0 else T[:, ::-1]
        # только самый большой кусок: пузыри внутри не нужны
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        m = coo_matrix((np.ones(len(T) * 2), (np.r_[T[:, 0], T[:, 1]], np.r_[T[:, 1], T[:, 2]])), shape=(len(P), len(P))); _, L = connected_components(m, False); big = np.bincount(L).argmax(); T = T[L[T[:, 0]] == big]; u, i = np.unique(T, return_inverse=True); return P[u], i.reshape(-1, 3)

    def dress(s, P, soft, base_fur, base_comb=(0, -.15, -1)):
        """Свойства точек: кости (4 сильнейших), шерсть, направление, отметины."""
        D = np.stack([p.dist(np.asarray(P, F)) for p in s.parts if not p.cut], 1); W = np.exp(-(D - D.min(1, keepdims=True)) / soft); W /= W.sum(1, keepdims=True); parts = [p for p in s.parts if not p.cut]; B = np.zeros((len(P), len(s.names)), F)
        for i, p in enumerate(parts): B[:, s.names.index(p.bone)] += W[:, i]
        fur = W @ np.array([base_fur if p.fur is None else p.fur for p in parts]); comb = W @ np.array([unit(base_comb if p.comb is None else p.comb) for p in parts]); tone = W @ np.array([p.tone for p in parts], float)
        for i, p in enumerate(parts): # внутри уха — голая розовая кожа
            if p.kind == 'ear': R = np.asarray(p.q['R']); v = np.asarray(P, float) - p.q['c']; u, h, d = v @ R[:, 0], v @ R[:, 1], v @ R[:, 2]; t = np.clip(h / p.q['h'], 0, 1); k = W[:, i] * (d > p.q.get('cup', .5) * u * u / p.q['w'] + p.q.get('back', 0) * t * t * p.q['h']) * np.clip(h / p.q['h'] * 8, 0, 1); tone[:, 2] = np.maximum(tone[:, 2], k * .9)
        return B, fur, comb, tone


def lod(P, T, N, count, err=.05, w=.12):
    """Меньше треугольников, форма и нормали бережно."""
    if count >= len(T): return T
    R = float((P.max(0) - P.min(0)).max()); return net.simplify(P / R, T, count, attr=N.astype(F), w=[w, w, w], err=err)


def whole(P, T, *A, flip=()):
    """Зеркалом достроить вторую половину. A — свойства точек; flip — номера тех, где x меняет знак."""
    mid = P[:, 0] == 0; n = len(P); other = np.where(mid, np.arange(n), -1); k = np.where(~mid)[0]; other[k] = n + np.arange(len(k)); M = P[k] * [-1, 1, 1]; o = [np.concatenate([P, M]).astype(F), np.concatenate([T, other[T][:, ::-1]])]
    for i, a in enumerate(A): b = a[k].copy(); b[:, 0] *= -1 if i in flip else 1; o.append(np.concatenate([a, b]))
    return o


def tidy(T, *A):
    """Выбросить лишние точки и переставить треугольники, чтобы видеокарта шла быстрее."""
    u, i = np.unique(T, return_inverse=True); T = i.reshape(-1, 3); return [T] + [a[u] for a in A]
