"""Портной: одежда кроится по меркам тела как свободный объём, потом ложится на тело тканью (drape) и получает настоящие складки."""
import os, subprocess, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import mh, net

HERE = os.path.dirname(os.path.abspath(__file__)); TAU = 2 * np.pi


def smoothstep(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def smin(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)


# Как висят руки у стоящего и идущего человека: среднее по движениям игры (повороты костей относительно заготовки с разведёнными руками)
HANG = dict(upperarm01=(.0827, -.0998, -.3099, .9419), upperarm02=(.1035, -.1160, .0005, .9878), lowerarm01=(.0872, .1396, .1082, .9804), lowerarm02=(-.0106, .0108, -.0142, .9998), wrist=(-.0325, .1565, .0838, .9836))
AWAY = .10 # рука чуть отставлена: под ней одежда
DROP = .16 # у висящей руки ключица опущена (то же делает Figure::pose)


def rotq(q, t=1.):
    """Доля t поворота q (x, y, z, w) матрицей."""
    q = np.asarray(q, float) / np.linalg.norm(q); v = q[:3]; n = np.linalg.norm(v); a = 2 * np.arctan2(n, q[3]) * t
    if n < 1e-9: return np.eye(3)
    x, y, z = v / n; c, s = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + s * K + (1 - c) * K @ K


def hanging(name, t=1.):
    """Поворот кости относительно родителя, когда руки опущены на долю t."""
    k, e = (name[:-2], name[-2:]) if name[-2:] in ('.L', '.R') else (name, ''); g = -1 if e == '.R' else 1; l = np.eye(3)
    if k in HANG: x, y, z, w = HANG[k]; l = rotq((x, y * g, z * g, w), t)
    if k == 'upperarm01': l = rotq((0, 0, g * np.sin(AWAY / 2), np.cos(AWAY / 2)), t) @ rotq((0, 0, g * np.sin(DROP / 2), np.cos(DROP / 2)), t) @ l # ключица опустилась, рука осталась
    if k == 'clavicle': l = rotq((0, 0, -g * np.sin(DROP / 2), np.cos(DROP / 2)), t)
    return l


class Form:
    """Манекен: тело нужного пола, его суставы и мерки. Кроится с разведёнными руками, ткань ложится, когда руки опущены."""
    cache = {}

    def bones(s, t):
        """Кости при опущенных на долю t руках: x → R x + p."""
        if not hasattr(s, 'mat'): s.mat = {}
        t = round(float(t), 4)
        if t in s.mat: return s.mat[t]
        n = len(s.sk.names); R = np.tile(np.eye(3), (n, 1, 1)); at = s.head.copy()
        for i, a in enumerate(s.sk.names):
            q = s.sk.parent[i]; l = hanging(a, t)
            if q >= 0: R[i] = R[q] @ l; at[i] = at[q] + R[q] @ (s.head[i] - s.head[q])
            else: R[i] = l
        s.mat[t] = (R, at - np.einsum('nij,nj->ni', R, s.head)); return s.mat[t]

    def move(s, P, W, t0, t1):
        """Точки, привязанные к костям долями W, — из одной позы в другую."""
        def M(t): R, p = s.bones(t); return np.einsum('vb,bij->vij', W, R), W @ p
        if t0 == t1: return P.copy()
        A, a = M(t0); B, b = M(t1); X = np.linalg.solve(A, (P - a)[:, :, None])[:, :, 0]; return np.einsum('vij,vj->vi', B, X) + b

    def dummy_at(s, t): return s.move(s.smooth_body(), s.W, 0, t)

    def body_at(s, t): return s.move(s.V, s.W, 0, t)

    def __init__(s, sex=1., **k):
        s.b = b = mh.Base(); M, L = mh.macros(); s.sex = sex; s.V = b.V + mh.body(M, L, sex=sex, **k); s.sk = mh.Skel(); s.head, s.tail = s.sk.points(s.V); s.I = {n: i for i, n in enumerate(s.sk.names)}; s.W = s.sk.weights(b.n)
        s.T = net.fan(b.F[b.G == 'body']); arm = [i for n, i in s.I.items() if n.split('.')[0].split('-')[0] in ('upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist') or n.startswith(('finger', 'metacarpal'))]; s.arm = s.W[:, arm].sum(1)
        s.foot = s.V[b.body][:, 1].min(); s.gauge()

    def j(s, n): return s.head[s.I[n]]

    def gauge(s):
        """Мерки туловища: расстояние от оси до выпуклой оболочки по углам и высотам."""
        from scipy.spatial import ConvexHull
        P = s.V[s.b.body & (s.arm < 0.35)]; s.ys = np.arange(s.foot, s.j('neck01')[1] + 0.12, 0.01); A = s.angles = np.linspace(-np.pi, np.pi, 145)[:-1]; R = np.zeros((len(s.ys), len(A))); C = np.zeros(len(s.ys))
        for i, y in enumerate(s.ys):
            q = P[np.abs(P[:, 1] - y) < 0.02][:, [0, 2]]
            if len(q) < 6: R[i] = R[i - 1]; C[i] = C[i - 1]; continue
            h = q[ConvexHull(q).vertices]; c = 0.5 * (h[:, 1].min() + h[:, 1].max()); C[i] = c; h = h - [0, c]; d = np.stack([np.sin(A), np.cos(A)], 1)
            a, b = h, np.roll(h, -1, 0); e = b - a; n = np.stack([e[:, 1], -e[:, 0]], 1); n /= np.linalg.norm(n, axis=1)[:, None]; k = (n * a).sum(1); n[k < 0] *= -1; k = np.abs(k); t = k[None] / np.maximum(d @ n.T, 1e-6); R[i] = t.min(1)
        from scipy.ndimage import gaussian_filter, gaussian_filter1d
        s.R = gaussian_filter(R, (2.0, 2.0), mode=('nearest', 'wrap')); s.C = gaussian_filter1d(C, 5)
        # руки: радиус по длине от плеча до кисти
        s.armr = {}
        for side in 'LR':
            pts = [s.j('upperarm01.' + side), s.j('lowerarm01.' + side), s.j('wrist.' + side)]; s.armr[side] = pts

    def torso(s, y):
        """Радиусы туловища на высоте y (массив) по углам решётки и середина."""
        i = np.clip((y - s.ys[0]) / 0.01, 0, len(s.ys) - 1.001); a = i.astype(int); t = (i - a)[..., None]; return s.R[a] * (1 - t) + s.R[a + 1] * t, s.C[a] * (1 - t[..., 0]) + s.C[a + 1] * t[..., 0]

    def smooth_body(s, n=40):
        """Манекен для примерки: мелкие подробности тела сглажены, но нигде не тоньше самого тела."""
        if hasattr(s, 'dummy'): return s.dummy
        M = net.smoother(s.T, s.b.n); V = s.V.copy(); hand = np.zeros(s.b.n)
        for k, i in s.I.items():
            if k.startswith(('wrist', 'finger', 'metacarpal', 'toe', 'head', 'jaw', 'eye', 'oculi', 'levator', 'orbic', 'risor', 'tempor', 'special', 'tongue')): hand += s.W[:, i]
        k = (1 - np.clip(hand * 2, 0, 1))[:, None]
        for _ in range(n): V = V + (M @ V - V) * 0.5 * k; V = V + (M @ V - V) * -0.52 * k
        for _ in range(3):
            N = net.normals(V, s.T); D = np.maximum(((s.V - V) * N).sum(1), 0) * k[:, 0]; E = D.copy()
            for _ in range(5): E = np.maximum(M @ E, D * 0.6)
            V = V + N * E[:, None]
        s.dummy = V + net.normals(V, s.T) * 0.0012 * k; return s.dummy


def form(sex):
    if sex not in Form.cache: Form.cache[sex] = Form(sex)
    return Form.cache[sex]


def seg(P, a, b):
    """Точка на отрезке: доля и расстояние."""
    d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return t, np.linalg.norm(P - (a + t[..., None] * d), axis=-1)


class Cut:
    """Крой: объём вокруг тела и линии обреза."""

    def __init__(s, f, hem, ease, flare=None, sleeve=1.0, arm_ease=None, neck=0.0, neck_front=0.0, tilt=.46, h=0.0095, shoulder=0.012, warp=None):
        """hem — высота подола (м от пола); ворот — плоскость вокруг шеи: neck — насколько ниже ключиц и загривка, neck_front — глубже спереди; ease(y) — припуск туловища; flare(y) — добавка к подолу; sleeve — длина рукава (0 нет, 1 до запястья); arm_ease(t) — припуск рукава."""
        s.f = f; s.h = h; s.hem = f.foot + hem; s.neck = neck; s.tilt = tilt; s.neck_front = neck_front; s.sleeve = sleeve; s.ease = ease; s.flare = flare or (lambda y, a: 0 * y); s.arm_ease = arm_ease or (lambda t: 0.02 + 0 * t); s.shoulder = shoulder; s.warp = warp
        s.arms = [f.armr[k] for k in 'LR'] if sleeve > 0 else []; s.build()

    def dist(s, P):
        """Поле объёма; заодно — чья это часть (рукав или туловище) и где вдоль рукава."""
        f = s.f; y = P[..., 1]; r, c = f.torso(y); q = np.stack([P[..., 0], P[..., 2] - c], -1); a = np.arctan2(q[..., 0], q[..., 1]); k = (a + np.pi) / TAU * len(f.angles); i = np.floor(k).astype(int); t = k - i; i %= len(f.angles); r = np.take_along_axis(r, i[..., None], -1)[..., 0] * (1 - t) + np.take_along_axis(r, ((i + 1) % len(f.angles))[..., None], -1)[..., 0] * t
        up = y - f.foot; sy = f.j('upperarm01.L')[1]; e = s.ease(up, a) * (1 - 0.75 * smoothstep(sy - 0.10, sy + 0.05, y)) + s.flare(up, a); d = (np.linalg.norm(q, axis=-1) - r - e) * 0.92; w = np.zeros(d.shape); L = np.full(d.shape, -1.0)
        for A in s.arms:
            l0, l1 = np.linalg.norm(A[1] - A[0]), np.linalg.norm(A[2] - A[1]); t0, d0 = seg(P, A[0], A[1]); t1, d1 = seg(P, A[1], A[2]); u0 = t0 * l0 / (l0 + l1); u1 = (l0 + t1 * l1) / (l0 + l1); R = lambda u: s.arm_body(u) + s.arm_ease(u); e0 = d0 - R(u0); e1 = d1 - R(u1); e = smin(e0, e1, 0.03); u = np.where(e0 < e1, u0, u1); near = e < d; L = np.where(near, u, L); w = np.where(near, 1.0, w); d = smin(d, e, 0.035)
        return d, w, L, a

    def charts(s, P, T):
        """Выкройка: туловище одним полотном (шов сзади), рукава отдельно (шов снизу)."""
        f = s.f; d, w, L, a = s.dist(P); r, c = f.torso(P[:, 1]); sy = f.j('upperarm01.L')[1]; rad = np.hypot(P[:, 0], P[:, 2] - c); R = np.percentile(rad[w == 0], 60); v = P[:, 1] - 0.75 * smoothstep(sy - 0.09, sy + 0.01, P[:, 1]) * (rad - 0.06); lab = np.zeros(len(T), int); maps = [(a * R, v, TAU * R)]
        for k, A in enumerate(s.arms):
            l0, l1 = np.linalg.norm(A[1] - A[0]), np.linalg.norm(A[2] - A[1]); D0, D1 = (A[1] - A[0]) / l0, (A[2] - A[1]) / l1; h0 = (P - A[0]) @ D0; h1 = (P - A[1]) @ D1; k1 = smoothstep(-0.05, 0.05, 0.5 * (h0 - l0 + h1))[:, None]; D = D0 * (1 - k1) + D1 * k1; D /= np.linalg.norm(D, axis=1)[:, None]; al = np.where(k1[:, 0] < 0.5, np.minimum(h0, l0 + 0.5 * (h0 - l0 + h1)), l0 + np.maximum(h1, 0.5 * (h0 - l0 + h1))); mid = np.where(k1 < 0.5, A[0] + h0[:, None] * D0, A[1] + h1[:, None] * D1); mid = (A[0] + np.clip(h0, None, l0)[:, None] * D0) * (1 - k1) + (A[1] + np.clip(h1, 0, None)[:, None] * D1) * k1; q = P - mid; q -= (q * D).sum(1)[:, None] * D; up = np.array([0, 1.0, 0]) - D * D[:, 1:2]; up /= np.linalg.norm(up, axis=1)[:, None]; sd = np.cross(D, up); an = np.arctan2((q * sd).sum(1), (q * up).sum(1)); m = (w[T].sum(1) >= 2) & ((P[T].mean(1) @ [1, 0, 0]) * np.sign(A[0][0]) > 0); lab[m] = k + 1; maps.append((an * 0.066, -al, TAU * 0.066))
        return lab, maps

    def arm_body(s, u):
        """Толщина самой руки от плеча (0) до запястья (1)."""
        m = 1.0 if s.f.sex > .5 else 0.86; return m * np.interp(u, [0, 0.12, 0.3, 0.46, 0.55, 0.68, 0.85, 1.0], [0.062, 0.058, 0.050, 0.044, 0.046, 0.045, 0.034, 0.029])

    def build(s):
        f = s.f; h = s.h; lo = np.array([-0.62 if s.arms else -0.55, s.hem - 3 * h, -0.55]); hi = np.array([-lo[0], f.j('neck01')[1] + 0.09, 0.6]); n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]
        F = np.zeros(n, np.float32)
        for i in range(0, n[1], 24): g = np.stack(np.meshgrid(ax[0], ax[1][i:i + 24], ax[2], indexing='ij'), -1); F[:, i:i + 24] = s.dist(g)[0]
        P, Q = net.surface(F, lo, h); T = net.tris(Q); s.P, s.T = s.trim(P, T); M = net.smoother(s.T, len(s.P), net.border(s.T, len(s.P))[0])
        for _ in range(3): s.P = s.P * 0.5 + (M @ s.P) * 0.5

    legs = False

    def out(s, P):
        """Больше нуля — ткани здесь нет: ниже подола, за краем рукава, в вырезе ворота."""
        f = s.f; d, w, L, a = s.dist(P); n0 = f.j('neck01'); q = P - n0; front = np.maximum(0, np.cos(np.arctan2(q[:, 0], q[:, 2]))); hole = q[:, 1] + s.tilt * q[:, 2] + s.neck + s.neck_front * front ** 4; hole = np.where((np.hypot(q[:, 0], q[:, 2]) < .19) & (w < .5), hole, -1)
        g = np.maximum(s.hem - P[:, 1], hole)
        if s.warp is not None: g = np.maximum(g, s.warp(P, a))
        if s.arms: g = np.maximum(g, np.where(w > 0, (L - s.sleeve) * 0.5, -1))
        return g

    def trim(s, P, T):
        g = s.out(P); keep = (g[T] < 0).all(1); T = T[keep]; P, T, _ = net.compact(P, T); c = net.pieces(T, len(P)); big = np.argmax(np.bincount(c)); T = T[c[T[:, 0]] == big]; P, T, _ = net.compact(P, T); b, _ = net.border(T, len(P))
        # край — ровно по линии обреза: вершины скользят вдоль ткани
        for _ in range(6):
            e = 1e-3; N = net.normals(P, T)[b]; g0 = s.out(P[b]); G = np.stack([(s.out(P[b] + np.eye(3)[i] * e) - g0) / e for i in range(3)], 1); G -= N * (G * N).sum(1)[:, None]; l = (G * G).sum(1); st = np.where(l > 1e-2, -g0 / np.maximum(l, 1e-2), 0); m = G * st[:, None]; k = np.linalg.norm(m, axis=1); P[b] += m * (np.minimum(k, 0.008) / np.maximum(k, 1e-9))[:, None]
        return P, T


class Legs(Cut):
    """Крой штанов: две штанины и пояс. ease(u) — припуск вдоль ноги (0 бедро … 1 щиколотка)."""
    legs = True

    def __init__(s, f, top, ankle, ease, waist=0.02, h=0.0095, rise=0.0):
        s.f = f; s.h = h; s.top = f.foot + top; s.end = f.foot + ankle; s.ease = ease; s.waist = waist; s.rise = rise; s.arms = []; s.leg = {k: [f.j('upperleg01.' + k), f.j('lowerleg01.' + k), f.j('foot.' + k)] for k in 'LR'}
        # толщина ноги по мерке самого тела
        s.rad = {}
        for k, A in s.leg.items():
            V = f.V[f.b.body & (f.arm < .2) & (f.V[:, 1] < A[0][1] + .02) & (f.V[:, 1] > A[2][1] + .02) & (np.sign(f.V[:, 0]) == np.sign(A[0][0]))]; t0, d0 = seg(V, A[0], A[1]); t1, d1 = seg(V, A[1], A[2]); l0 = np.linalg.norm(A[1] - A[0]); l1 = np.linalg.norm(A[2] - A[1]); u = np.where(d0 < d1, t0 * l0, l0 + t1 * l1) / (l0 + l1); d = np.minimum(d0, d1); g = np.linspace(0, 1, 26); r = np.array([np.percentile(d[np.abs(u - q) < .035], 85) if (np.abs(u - q) < .035).sum() > 6 else np.nan for q in g]); ok = ~np.isnan(r); r = np.interp(g, g[ok], r[ok]); r = np.convolve(np.pad(r, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid'); s.rad[k] = (g, r)
        s.build()

    def parts(s, P):
        out = []
        for k, A in s.leg.items(): l0, l1 = np.linalg.norm(A[1] - A[0]), np.linalg.norm(A[2] - A[1]); t0, d0 = seg(P, A[0], A[1]); t1, d1 = seg(P, A[1], A[2]); u = np.where(d0 < d1, t0 * l0, l0 + t1 * l1) / (l0 + l1); d = np.minimum(d0, d1); out.append((d - np.interp(u, *s.rad[k]) - s.ease(u), u))
        return out

    def dist(s, P):
        f = s.f; y = P[..., 1]; r, c = f.torso(y); q = np.stack([P[..., 0], P[..., 2] - c], -1); a = np.arctan2(q[..., 0], q[..., 1]); k = (a + np.pi) / TAU * len(f.angles); i = np.floor(k).astype(int); t = k - i; i %= len(f.angles); r = np.take_along_axis(r, i[..., None], -1)[..., 0] * (1 - t) + np.take_along_axis(r, ((i + 1) % len(f.angles))[..., None], -1)[..., 0] * t
        hip = f.j('upperleg01.L')[1]; low = hip - .045 - s.rise; tor = np.linalg.norm(q, axis=-1) - r - s.waist - .012 * smoothstep(s.top, hip, y); tor = np.maximum(tor, low - y); (dl, ul), (dr, ur) = s.parts(P); e = np.minimum(dl, dr); w = np.where(dl < dr, 1, 2); L = np.where(dl < dr, ul, ur); return smin(tor, e, .035), np.where(tor < e, 0, w), L, a

    def build(s):
        h = s.h; lo = np.array([-.42, s.end - 4 * h, -.32]); hi = np.array([.42, s.top + 4 * h, .36]); n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]; F = s.dist(np.stack(np.meshgrid(*ax, indexing='ij'), -1))[0].astype(np.float32); P, Q = net.surface(F, lo, h); s.P, s.T = s.trim(P, net.tris(Q)); M = net.smoother(s.T, len(s.P), net.border(s.T, len(s.P))[0])
        for _ in range(3): s.P = s.P * 0.5 + (M @ s.P) * 0.5

    def out(s, P): return np.maximum(P[:, 1] - s.top, s.end - P[:, 1])

    def charts(s, P, T):
        """Каждая штанина со своей половиной пояса: шов внутри ноги."""
        lab = (P[T].mean(1)[:, 0] < 0).astype(int); maps = []
        for k, A in s.leg.items(): c = np.stack([np.interp(P[:, 1], [q[1] for q in A[::-1]], [q[i] for q in A[::-1]]) for i in (0, 2)], 1); g = np.sign(A[0][0]); an = np.arctan2((P[:, 2] - c[:, 1]), (P[:, 0] - c[:, 0]) * g); maps.append((an * .095, P[:, 1], TAU * .095))
        return lab, maps


def weights(f, P, T, smooth=16, t=0):
    """Доли костей у ткани: от ближайшего места тела (рукав — только от руки, стан — от остального), разглажены вдоль ткани."""
    from scipy.spatial import cKDTree
    b = np.nonzero(f.b.body)[0]; tr = cKDTree((f.V if t == 0 else f.body_at(t))[b]); _, i = tr.query(P, k=6); W = f.W[b[i]].mean(1); M = net.smoother(T, len(P))
    for _ in range(smooth): W = W * .5 + (M @ W) * .5
    return W / np.maximum(W.sum(1), 1e-9)[:, None]


def settle(name, f, P0, T, pins=None, under=(), stages=7, steps=300, quiet=True, thick=.004, **k):
    """Ткань на теле: сначала с разведёнными руками, потом руки опускаются, и складки ложатся как у стоящего. under — нижние вещи (место с опущенными руками, треугольники, доли костей, толщина)."""
    t0 = time.time(); a = max(30, int(steps * .25)); m = max(8, int(steps * .30 / stages)); z = steps - a - m * stages; P = drape(name, f, P0, T, colliders=[(f.move(V, W, 1, 0), F, h) for V, F, W, h in under], pins=pins, steps=a, quiet=True, thick=thick, **k); A = P.copy(); W = weights(f, P, T); was = 0.
    pose = lambda t: None if pins is None else np.concatenate([pins[:, :1], f.move(pins[:, 1:4].astype(float), W[pins[:, 0].astype(int)], 0, t), pins[:, 4:]], 1).astype(np.float32)
    for i in range(1, stages + 1): t = i / stages; P = f.move(P, W, was, t); was = t; P = drape(name, f, P, T, colliders=[(f.move(V, G, 1, t), F, h) for V, F, G, h in under], pins=pose(t), steps=m if i < stages else z, quiet=quiet or i < stages, body=f.dummy_at(t), P0=P0, thick=thick, **k)
    print(name, 'вершин', len(P), round(time.time() - t0, 1), 'с', flush=True); return P, A, W


def drape(name, f, P, T, colliders=(), pins=None, steps=220, subs=14, ease=1.0, bend=4e-7, stretch=2e-8, rad=0.0062, fric=0.5, thick=0.004, damp=1.2, air=0.6, g=9.8, w=None, rest=None, body=None, quiet=False, P0=None, ties=None):
    """Уложить ткань. rest — множители длины связей."""
    D = mh.OUT + '/sim'; os.makedirs(D, exist_ok=True); exe = mh.OUT + '/drape'
    P0 = P if P0 is None else P0; e = net.edges(T); l = np.linalg.norm(P0[e[:, 0]] - P0[e[:, 1]], axis=1) * ease * (1 if rest is None else rest(P0[e].mean(1)))
    # изгиб: вершины напротив общего ребра
    k = np.concatenate([T[:, [0, 1, 2]], T[:, [1, 2, 0]], T[:, [2, 0, 1]]]); s = np.sort(k[:, :2], 1); o = np.lexsort((s[:, 1], s[:, 0])); s = s[o]; q = k[o][:, 2]; m = (s[1:] == s[:-1]).all(1); B = np.stack([q[:-1][m], q[1:][m]], 1); lb = np.linalg.norm(P0[B[:, 0]] - P0[B[:, 1]], axis=1) * ease * (1 if rest is None else rest(P0[B].mean(1)))
    L = np.zeros(len(e) + len(B), dtype=[('a', 'i4'), ('b', 'i4'), ('l', 'f4'), ('c', 'f4')]); L['a'] = np.r_[e[:, 0], B[:, 0]]; L['b'] = np.r_[e[:, 1], B[:, 1]]; L['l'] = np.r_[l, lb]; L['c'] = np.r_[np.full(len(e), stretch), np.full(len(B), bend)]; rng = np.random.default_rng(3); rng.shuffle(L)
    if ties is not None and len(ties): X = np.zeros(len(ties), L.dtype); X['a'] = ties[:, 0]; X['b'] = ties[:, 1]; X['l'] = ties[:, 2]; X['c'] = 1e-8; L = np.concatenate([L, X]) # шнуровка и пуговицы
    C = [(f.smooth_body() if body is None else body, f.T, thick)] + list(colliders); pins = np.zeros((0, 7), np.float32) if pins is None else pins
    with open(f'{D}/{name}.in', 'wb') as o:
        np.array([steps, subs, g, damp, fric, rad, air, f.foot + 0.004, 0, 0, 0, 0], np.float32).tofile(o); np.array([len(C)], np.int32).tofile(o)
        for V, F, t in C: V, F, _ = net.compact(V, F); np.array([len(V), len(F)], np.int32).tofile(o); np.array([t], np.float32).tofile(o); V.astype(np.float32).tofile(o); F.astype(np.int32).tofile(o)
        np.array([len(P)], np.int32).tofile(o); P.astype(np.float32).tofile(o); (np.ones(len(P), np.float32) if w is None else w.astype(np.float32)).tofile(o); np.array([len(L)], np.int32).tofile(o); L.tofile(o); np.array([len(pins)], np.int32).tofile(o)
        q = np.zeros(len(pins), dtype=[('i', 'i4'), ('v', 'f4', 6)]); q['i'] = pins[:, 0]; q['v'] = pins[:, 1:]; q.tofile(o)
    t = time.time(); r = subprocess.run([exe, f'{D}/{name}.in', f'{D}/{name}.out'], capture_output=True, text=True); print(name, 'вершин', len(P), 'связей', len(L), r.stdout.strip().split('\n')[-1], r.stderr[:200], round(time.time() - t, 1), 'с') if not quiet else None
    return np.fromfile(f'{D}/{name}.out', np.float32).reshape(-1, 3).astype(np.float64)


def laces(P, T, w, low, high, open=0.):
    """Шнуровка разреза спереди: края напротив друг друга связаны; кверху расходятся на open. low, high — высоты (м, в осях модели)."""
    b, _ = net.border(T, len(P)); i = np.nonzero(b & (np.abs(np.abs(P[:, 0]) - w) < .0035) & (P[:, 2] > 0) & (P[:, 1] > low) & (P[:, 1] < high))[0]; r = i[P[i, 0] > 0]; l = i[P[i, 0] < 0]
    if not len(r) or not len(l): return np.zeros((0, 3))
    d = np.abs(P[r, 1][:, None] - P[l, 1][None]); k = d.argmin(1); ok = d.min(1) < .007; t = (P[r, 1] - P[r, 1].min()) / max(np.ptp(P[r, 1]), 1e-6); return np.stack([r, l[k], 2 * w + open * t], 1)[ok]


def belt(f, P, y, tight=0.004, band=0.016, C=2e-7, t0=0.0, t1=1.0):
    """Пояс: ткань у талии притянута к телу."""
    i = np.nonzero(np.abs(P[:, 1] - f.foot - y) < band)[0]; r, c = f.torso(P[i, 1]); m = np.hypot(P[i, 0], P[i, 2] - c) < r.max(1) + 0.09; i = i[m]; r = r[m]; c = c[m]; q = np.stack([P[i, 0], P[i, 2] - c], 1); a = np.arctan2(q[:, 0], q[:, 1]); k = ((a + np.pi) / TAU * len(f.angles)).astype(int) % len(f.angles); R = r[np.arange(len(i)), k] + tight; l = np.linalg.norm(q, axis=1); X = q / l[:, None] * np.minimum(R, l)[:, None]
    return np.stack([i, X[:, 0], P[i, 1], X[:, 1] + c, np.full(len(i), C), np.full(len(i), t0), np.full(len(i), t1)], 1).astype(np.float32)


if __name__ == '__main__':
    f = form(1.); print('рост', round(f.V[f.b.body][:, 1].max() - f.foot, 3), 'талия', f.torso(np.array([f.foot + 1.02]))[0].mean().round(3), 'плечо', f.j('upperarm01.L').round(3) - [0, f.foot, 0])
    t = time.time(); c = Cut(f, 0.62, lambda y, a: 0.045 + 0 * y, lambda y, a: 0.16 * smoothstep(1.0, 0.6, y), arm_ease=lambda u: 0.03 - 0.012 * u); print('крой', len(c.P), len(c.T), round(time.time() - t, 1), 'с'); X = drape('tunic', f, c.P, c.T, pins=belt(f, c.P, 1.04)); np.savez(mh.OUT + '/tunic_test.npz', P=X, T=c.T, P0=c.P)
