"""Швея: уложенную ткань раскладывает на выкройку, упрощает до игровых сеток, складки запекает в рельеф и тень."""
import os, subprocess, sys
import numpy as np
from scipy import sparse
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(__file__))
import mh, net

HERE = os.path.dirname(os.path.abspath(__file__)); TAU = 2 * np.pi


def unwrap(P0, T, charts, size=512, pad=5):
    """Выкройка. charts — список (номер у каждого треугольника, u, v в метрах для каждой вершины, период u или 0).
    Возвращает вершины с повторами на швах: индекс исходной, UV, треугольники и масштаб (метров на всю картинку)."""
    label, maps = charts; out = []
    for c, (u, v, per) in enumerate(maps):
        F = T[label == c]
        if not len(F): continue
        U = u[F].copy(); V = v[F]
        if per: # разворачиваем там, где треугольник перешёл через шов
            m = U.mean(1, keepdims=True); base = U[:, :1]; U = base + (U - base + per / 2) % per - per / 2; k = np.floor((U.mean(1) - u.min()) / per); U -= k[:, None] * per; void = m
        key = np.stack([F.ravel(), np.round(U.ravel() * 2e4).astype(np.int64)], 1); q, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); out.append((q[:, 0], np.stack([U.ravel()[first], V.ravel()[first]], 1), inv.reshape(-1, 3)))
    # укладка полосами: сначала крупные
    box = [(o[1].min(0), o[1].max(0)) for o in out]; order = sorted(range(len(out)), key=lambda i: -(box[i][1] - box[i][0])[1]); area = sum(np.prod(b[1] - b[0]) for b in box); W = max(np.sqrt(area) * 1.02, max((b[1] - b[0])[0] for b in box) * 1.02)
    while True:
        g = pad / size * W; x = y = g; row = 0; at = {}; ok = True
        for i in order:
            w, h = box[i][1] - box[i][0]
            if x + w + g > W: x = g; y += row + g; row = 0
            if x + w + g > W or y + h + g > W: ok = False; break
            at[i] = (x, y); x += w + g; row = max(row, h)
        if ok: break
        W *= 1.03
    idx = []; uv = []; tri = []; n = 0
    for i, (a, b, c) in enumerate(out): idx.append(a); uv.append((b - box[i][0] + at[i]) / W); tri.append(c + n); n += len(a)
    uv = np.concatenate(uv); uv[:, 1] = 1 - uv[:, 1]; return np.concatenate(idx), uv, np.concatenate(tri), W


def tangents(P, N, UV, T):
    """Касательные вдоль u, той же формулой, что и в игре."""
    e1 = P[T[:, 1]] - P[T[:, 0]]; e2 = P[T[:, 2]] - P[T[:, 0]]; d1 = UV[T[:, 1]] - UV[T[:, 0]]; d2 = UV[T[:, 2]] - UV[T[:, 0]]; r = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; s = np.where(r < 0, -1.0, 1.0)[:, None]; t = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) * s; b = (e2 * d1[:, :1] - e1 * d2[:, :1]) * s; A = np.zeros_like(P); B = np.zeros_like(P)
    for i in range(3): np.add.at(A, T[:, i], t); np.add.at(B, T[:, i], b)
    A -= N * (A * N).sum(1)[:, None]; A /= np.maximum(np.linalg.norm(A, axis=1), 1e-12)[:, None]; w = np.where((np.cross(N, A) * B).sum(1) < 0, -1.0, 1.0); return A, w


def weld(P, T):
    """Одинаковые места — одна вершина (для нормалей через швы)."""
    k = np.round(P * 2e5).astype(np.int64); _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); return first, inv.ravel()


def smooth_normals(P, T):
    f, inv = weld(P, T); n = net.normals(P[f], inv[T]); return n[inv]


def ao(P, N, solids, rays=96, size=1024, bias=0.004, two=True):
    """Затенённость вершин: сколько неба видно из складки. Считает программа shade."""
    exe = mh.OUT + '/shade'; src = HERE + '/shade.cpp'; D = mh.OUT + '/sim'; os.makedirs(D, exist_ok=True)
    if not os.path.exists(exe) or os.path.getmtime(exe) < os.path.getmtime(src): subprocess.run(['g++', '-O3', '-march=native', '-fopenmp', src, '-o', exe], check=True)
    f = f'{D}/ao{os.getpid()}'; V = []; F = []; n = 0
    for p, t in solids: V.append(p); F.append(t + n); n += len(p)
    V = np.concatenate(V); F = np.concatenate(F)
    with open(f, 'wb') as o:
        np.array([len(P), len(V), len(F), rays, size, int(two)], np.int32).tofile(o); np.array([bias], np.float32).tofile(o)
        for a in (P, N, V): np.ascontiguousarray(a, np.float32).tofile(o)
        np.ascontiguousarray(F, np.int32).tofile(o)
    subprocess.run([exe, f, f + '.out'], check=True); r = np.fromfile(f + '.out', np.float32); os.remove(f); os.remove(f + '.out'); return r


def rims(H, F, far=1.05):
    """Ворот, манжеты и проймы — небольшие кромки: их вершины остаются на месте, чтобы край был ровным, а не гранёным."""
    f, inv = weld(H, F); T = inv[F]; b, e = net.border(T, len(f)); g = sparse.csgraph.connected_components(sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(f), len(f))), directed=False)[1]; l = np.bincount(g[e[:, 0]], np.linalg.norm(H[f][e[:, 0]] - H[f][e[:, 1]], axis=1), g.max() + 1); return (b & (l[g] < far))[inv].astype(np.uint8)


def garment(P, P0, T, charts, count, size=512, under=(), lods=(0.33, 0.1), sharp=1.0):
    """Готовая вещь: простая сетка + картинка (рельеф XY, тень). P — уложенная ткань, P0 — крой."""
    idx, uv, F, W = unwrap(P0, T, charts, size); H = P[idx]; N = smooth_normals(H, F); shade = ao(P, net.normals(P, T), [(P, T), *under]); f, inv = weld(H, F)
    A = np.concatenate([N * 0.25, uv * 1.0], 1); L0 = net.simplify(H, F, count, A, np.ones(5) * 0.35, rims(H, F), err=0.05); L = [L0]
    for k in lods: L.append(net.simplify(H, L[-1], count * k, A, np.ones(5) * 0.2, err=0.4))
    use = np.unique(np.concatenate([l.ravel() for l in L])); m = -np.ones(len(H), np.int64); m[use] = np.arange(len(use)); L = [m[l] for l in L]; Q = H[use]; qn = smooth_normals(Q, L[0]); hi = shade[idx]
    # рельеф: нормаль подробной ткани в осях простой
    S = size * 2; nh, hit = net.raster(uv, F, np.concatenate([N, hi[:, None]], 1), (S, S)); qt, qw = tangents(Q, qn, uv[use], L[0]); lo, hit2 = net.raster(uv[use], L[0], np.concatenate([qn, qt, qw[:, None]], 1), (S, S)); n = lo[..., :3]; n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9); t = lo[..., 3:6]; t = t - n * (t * n).sum(-1, keepdims=True); t /= np.maximum(np.linalg.norm(t, axis=-1, keepdims=True), 1e-9); b = np.cross(n, t) * np.sign(lo[..., 6:7]); g = nh[..., :3]; g = g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)
    q = np.stack([(g * t).sum(-1), (g * b).sum(-1), (g * n).sum(-1)], -1); q[..., 2] = np.maximum(q[..., 2], 0.25); q[..., :2] *= sharp; q /= np.linalg.norm(q, axis=-1, keepdims=True); tex = np.concatenate([q[..., :2], nh[..., 3:4]], -1); tex = tex.reshape(size, 2, size, 2, 3).mean((1, 3))
    return dict(P=Q, N=qn, uv=uv[use], L=L, src=idx[use], tex=tex, metres=W, high=(H, F, N, uv), ao=hi[use])


def picture(tex):
    """Картинка рельефа для просмотра и упаковки: нормаль XY, тень, ткань есть."""
    a = np.zeros(tex.shape[:2] + (4,), np.uint8); a[..., :2] = np.clip(tex[..., :2] * 127.5 + 127.5, 0, 255) + 0.5; a[..., 2] = np.clip(tex[..., 2], 0, 1) * 255; a[..., 3] = 255; return a
