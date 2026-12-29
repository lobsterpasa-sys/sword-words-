"""Сетки: поверхность по полю, сглаживание, нормали, растр по развёртке, упрощение."""
import sys, os
import numpy as np
from scipy import sparse
sys.path.insert(0, os.environ.get('PYLIB', '/tmp/claude-0/s/323454360537/scratchpad/ph/pylib'))
import ctypes
import meshoptimizer as mo
import meshoptimizer.simplifier as _s
_u, _f, _b, _z = ctypes.POINTER(ctypes.c_uint), ctypes.POINTER(ctypes.c_float), ctypes.POINTER(ctypes.c_ubyte), ctypes.c_size_t
_s.lib.meshopt_simplifyWithAttributes.argtypes = [_u, _u, _z, _f, _z, _z, _f, _z, _f, _z, _b, _z, ctypes.c_float, ctypes.c_uint, _f]; _s.lib.meshopt_simplifyWithAttributes.restype = _z


def surface(field, lo, h):
    """Поверхность нулевого уровня по решётке значений: вершины и четырёхугольники (снаружи поле больше нуля)."""
    F = field; s = F < 0; nx, ny, nz = F.shape; c = np.zeros((nx - 1, ny - 1, nz - 1), np.int8); C = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    for i, j, k in C: c += s[i:nx - 1 + i, j:ny - 1 + j, k:nz - 1 + k]
    act = (c > 0) & (c < 8); idx = -np.ones(act.shape, np.int64); I = np.argwhere(act); idx[act] = np.arange(len(I)); P = np.zeros((len(I), 3)); n = np.zeros(len(I)); i, j, k = I.T
    for a in range(8):
        for b in range(a + 1, 8):
            A, B = C[a], C[b]
            if sum(x != y for x, y in zip(A, B)) != 1: continue
            u = F[i + A[0], j + A[1], k + A[2]]; v = F[i + B[0], j + B[1], k + B[2]]; m = (u < 0) != (v < 0); t = np.where(m, u / np.where(m, u - v, 1), 0)[:, None]
            P += np.where(m[:, None], np.array(A) + (np.array(B) - np.array(A)) * t, 0); n += m
    P = (P / n[:, None] + I) * h + lo; Q = []
    for ax in range(3):
        e = [0, 0, 0]; e[ax] = 1; A = s[:nx - e[0], :ny - e[1], :nz - e[2]]; B = s[e[0]:, e[1]:, e[2]:]; X = np.argwhere(A != B); b1, b2 = [d for d in range(3) if d != ax]
        X = X[(X[:, b1] > 0) & (X[:, b2] > 0) & (X[:, b1] < F.shape[b1] - 1) & (X[:, b2] < F.shape[b2] - 1)]
        def at(d1, d2): Y = X.copy(); Y[:, b1] -= d1; Y[:, b2] -= d2; return idx[Y[:, 0], Y[:, 1], Y[:, 2]]
        q = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], 1); fl = s[X[:, 0], X[:, 1], X[:, 2]]; fl = ~fl if ax == 1 else fl; q[~fl] = q[~fl][:, ::-1]; Q.append(q)
    return P, np.concatenate(Q)


def tris(Q): return np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])


def fan(F, FT=None):
    """Грани тела (четырёхугольники) в треугольники."""
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); return T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]


def normals(P, T):
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
    for i in range(3): np.add.at(N, T[:, i], n)
    l = np.linalg.norm(N, axis=1); return N / np.maximum(l, 1e-20)[:, None]


def edges(T):
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e.sort(1); return np.unique(e, axis=0)


def border(T, n):
    """Вершины на краю сетки."""
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e.sort(1); u, c = np.unique(e, axis=0, return_counts=True); b = np.zeros(n, bool); b[u[c == 1].ravel()] = True; return b, u[c == 1]


def smoother(T, n, fixed=None):
    """Матрица усреднения по соседям."""
    e = edges(T); A = sparse.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); d = np.asarray(A.sum(1)).ravel(); M = sparse.diags(1 / np.maximum(d, 1)) @ A
    if fixed is not None: k = sparse.diags((~fixed).astype(float)); M = k @ M + sparse.diags(fixed.astype(float))
    return M.tocsr()


def compact(P, T, *more):
    u = np.unique(T); m = -np.ones(len(P), np.int64); m[u] = np.arange(len(u)); return (P[u], m[T]) + tuple(a[u] for a in more) + (u,)


def pieces(T, n):
    """Связные куски: номер куска у каждой вершины."""
    e = edges(T); return sparse.csgraph.connected_components(sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)[1]


def raster(UV, T, A, size, fill=True):
    """Нарисовать величины вершин A на развёртке. Возвращает картинку и маску."""
    H, W = size; out = np.zeros((H, W, A.shape[1]), np.float32); hit = np.zeros((H, W), bool); X = UV[:, 0] * W - 0.5; Y = UV[:, 1] * H - 0.5
    for t in T:
        x, y = X[t], Y[t]; x0, x1 = max(0, int(np.floor(x.min()))), min(W - 1, int(np.ceil(x.max()))); y0, y1 = max(0, int(np.floor(y.min()))), min(H - 1, int(np.ceil(y.max())))
        if x1 < x0 or y1 < y0: continue
        d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if abs(d) < 1e-12: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); a = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / d; b = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / d; c = 1 - a - b; m = (a >= -1e-4) & (b >= -1e-4) & (c >= -1e-4)
        if m.any(): out[gy[m], gx[m]] = a[m][:, None] * A[t[0]] + b[m][:, None] * A[t[1]] + c[m][:, None] * A[t[2]]; hit[gy[m], gx[m]] = True
    if fill: out = spread(out, hit)
    return out, hit


def spread(img, hit):
    """Закрасить пустоту ближайшим цветом, чтобы на мелких уровнях не было каймы."""
    from scipy import ndimage
    i = ndimage.distance_transform_edt(~hit, return_distances=False, return_indices=True); return img[i[0], i[1]]


def simplify(P, T, count, attr=None, w=None, lock=None, err=1.0, border_lock=False):
    """Меньше треугольников на тех же вершинах."""
    P = np.ascontiguousarray(P, np.float32); I = np.ascontiguousarray(T.ravel(), np.uint32); D = np.empty_like(I); opt = mo.SIMPLIFY_LOCK_BORDER if border_lock else 0
    if attr is None: n = mo.simplify(D, I, P, target_index_count=int(count) * 3, target_error=err, options=opt)
    else: n = mo.simplify_with_attributes(D, I, P, np.ascontiguousarray(attr, np.float32), np.ascontiguousarray(w, np.float32), vertex_lock=None if lock is None else np.ascontiguousarray(lock, np.uint8), target_index_count=int(count) * 3, target_error=err, options=opt)
    return D[:n].reshape(-1, 3).astype(np.int64)
