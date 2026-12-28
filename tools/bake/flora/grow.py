"""Рост деревьев: ствол и ветви по точкам притяжения, кроны из карточек с ветками, три подробности и затенение внутри кроны."""
import sys; from lib import *; from scipy.spatial import cKDTree
def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
# ---------- скелет ----------
def colonize(r, trunk, pts, D, di, dk, trop=(0, .12, 0), jit=.12, it=140, cap=9000):
    """trunk — точки ствола; pts — куда тянется крона → (места, родители)."""
    P = [np.array(p, float) for p in trunk]; par = [i - 1 for i in range(len(P))]; pts = np.array(pts); trop = np.array(trop); deg = {}
    for _ in range(it):
        A = np.array(P); t = cKDTree(A); d, i = t.query(pts, distance_upper_bound=di); ok = np.isfinite(d)
        if not ok.any(): di *= 1.35; 
        if not ok.any() and di > 40: break
        if not ok.any(): continue
        s = np.zeros_like(A); np.add.at(s, i[ok], unit(pts[ok] - A[i[ok]])); w = np.where(np.abs(s).sum(1) > 0)[0]; new = 0
        for k in w:
            if deg.get(k, 0) >= 3: continue
            v = unit(s[k]) + trop + r.normal(0, jit, 3); q = A[k] + unit(v) * D
            if t.query(q)[0] < D * .45: deg[k] = deg.get(k, 0) + 1; continue
            P.append(q); par.append(int(k)); deg[k] = deg.get(k, 0) + 1; new += 1
        B = np.array(P[len(A):]) if new else A[:1]; e, _ = cKDTree(B).query(pts); pts = pts[e > dk] if new else pts[d > dk]
        if len(pts) == 0 or len(P) > cap or not new: break
    return np.array(P), np.array(par)
def radii(par, tip, gam, base, nt):
    """Трубочная модель: сечение родителя — сумма сечений детей; у корня — base."""
    n = len(par); a = np.zeros(n); ch = np.bincount(par[par >= 0], minlength=n); a[ch == 0] = tip ** gam
    for i in range(n - 1, 0, -1): a[par[i]] += a[i]
    R = a ** (1 / gam); k = np.log(base / tip) / np.log(R[0] / tip); return tip * (R / tip) ** k
def paths(P, par, R):
    """Цепочки: от развилки до кончика, толстый ребёнок продолжает родителя."""
    n = len(par); kids = [[] for _ in range(n)]
    for i in range(1, n): kids[par[i]].append(i)
    out = []; st = [(0, None)]
    while st:
        i, p0 = st.pop(); L = [i]
        while kids[L[-1]]:
            k = sorted(kids[L[-1]], key=lambda q: -R[q]); st += [(q, L[-1]) for q in k[1:]]; L.append(k[0])
        out.append((p0, L))
    return out
def relax(P, par, k=.35, it=2, fix=0):
    P = P.copy(); n = len(P); ch = np.bincount(par[par >= 0], minlength=n)
    for _ in range(it):
        s = np.zeros_like(P); c = np.zeros(n); m = np.arange(1, n); np.add.at(s, par[m], P[m]); np.add.at(c, par[m], 1); s[m] += P[par[m]]; c[m] += 1; q = P + (s / np.maximum(c, 1)[:, None] - P) * k; q[ch == 0] = P[ch == 0]; q[:max(1, fix)] = P[:max(1, fix)]; P = q
    return P
# ---------- сетка ----------
class Mesh:
    def __init__(s): s.v, s.n, s.t, s.uv, s.c, s.i, s.k, s.l = [], [], [], [], [], [], 0, []
    def add(s, v, n, t, uv, c, i, layer): m = len(v); s.v.append(np.asarray(v, float)); s.n.append(np.asarray(n, float)); s.t.append(np.asarray(t, float)); s.uv.append(np.asarray(uv, float)); s.c.append(np.clip(np.asarray(c, float), 0, 1)); s.i.append(np.asarray(i, np.int64).reshape(-1, 3) + s.k); s.l.append(np.full(m, layer)); s.k += m
    def done(s):
        if not s.k: return None
        return dict(v=np.concatenate(s.v), n=unit(np.concatenate(s.n)), t=np.concatenate(s.t), uv=np.concatenate(s.uv), c=np.concatenate(s.c), i=np.concatenate(s.i), l=np.concatenate(s.l))
def limb(M, P, R, sides, layer, scale, phase=.5, flex=(0, 0), flare=0., lobes=5, r=None, tint=None, start=None, vv=0.):
    """Ствол или ветка. scale — сколько метров в одном повторе коры (ширина, высота)."""
    P = np.asarray(P, float); R = np.asarray(R, float); m = len(P); d = unit(np.gradient(P, axis=0)); ref = np.array([1., 0, 0]) if abs(d[0, 0]) < .8 else np.array([0, 0, 1.]); u = unit(np.cross(ref, d[0])); U = [u]
    for j in range(1, m): u = unit(U[-1] - d[j] * (U[-1] @ d[j])); U.append(u)
    U = np.array(U); W = np.cross(d, U); k = sides + 1; a = np.arange(k) / sides * 2 * np.pi; rad = np.repeat(R[:, None], k, 1); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    if flare: h = np.maximum(P[:, 1] - P[0, 1] - .45, -.45); f = flare * np.exp(-np.maximum(h, 0) / (R[0] * 1.6)) ; ph = r.uniform(0, 6.28); lob = .5 + .5 * np.cos(a * lobes + ph + np.sin(a * 2 + ph)); rad = rad * (1 + f[:, None] * (.35 + .95 * lob ** 1.5)) * (1 + .05 * np.sin(a * 3 + 1.7)[None] * np.cos(l * 1.3)[:, None]); rad[:, -1] = rad[:, 0]
    n = np.cos(a)[None, :, None] * U[:, None] + np.sin(a)[None, :, None] * W[:, None]; v = P[:, None] + n * rad[..., None]; rep = max(1, round(2 * np.pi * R[0] * 1.05 / scale[0])); uv = np.dstack([np.tile(a / (2 * np.pi) * rep, (m, 1)), np.tile(((l + vv) / scale[1])[:, None], (1, k))]); t = -np.sin(a)[None, :, None] * U[:, None] + np.cos(a)[None, :, None] * W[:, None]; fx = np.linspace(flex[0], flex[1], m) if np.isscalar(flex[0]) else flex; tn = np.full(m, .5) if tint is None else tint; c = np.dstack([np.ones((m, k)), np.full((m, k), phase), np.tile(np.asarray(fx)[:, None], (1, k)), np.tile(np.asarray(tn)[:, None], (1, k))]); I = []; b = np.arange(m - 1)[:, None] * k + np.arange(sides)[None]; b = b.reshape(-1); I = np.stack([b, b + 1, b + k, b + 1, b + k + 1, b + k], 1); M.add(v.reshape(-1, 3), n.reshape(-1, 3), np.c_[t.reshape(-1, 3), np.ones(m * k)], uv.reshape(-1, 2), c.reshape(-1, 4), I, layer)
def card(M, o, d, N, w, h, tile, layer, phase, flex, rnd, seg=2, bend=.18, ctr=None, puff=.6, vee=0., taper=1.):
    """Карточка: основание в o, растёт по d, лицо N. tile — (u0,v0,u1,v1), v0 — верх (остриё)."""
    d = unit(np.asarray(d, float)); N = np.asarray(N, float); N = unit(N - d * (N @ d)); x = np.cross(d, N); s = np.linspace(0, 1, seg + 1); half = (-1, 0, 1) if vee else (-1, 1); V, NN, T, UV, C = [], [], [], [], []
    for q in s:
        c = o + d * h * (q - .5 * bend * bend * q ** 3) - N * h * bend * q * q; dd = unit(d - N * 2 * bend * q); nn = unit(np.cross(x, dd)); 
        for e in half: p = c + x * e * w * .5 * (1 + (taper - 1) * q) - nn * abs(e) * vee * w * .5; V.append(p); m = nn + x * e * (vee * 1.2 + .0); NN.append(m); T.append(np.r_[x, 1.]); UV.append([tile[0] + (tile[2] - tile[0]) * (e * .5 + .5), tile[3] + (tile[1] - tile[3]) * q]); C.append([1, phase, flex * (.75 + .25 * q), rnd])
    V = np.array(V); NN = unit(np.array(NN))
    if ctr is not None: out = unit((V - ctr[0]) / ctr[1]); up = np.array([0, .3, 0]); g = np.sign((NN * out).sum(1, keepdims=True)); g[g == 0] = 1; NN = unit(NN * g * (1 - puff) + out * puff + up)
    k = len(half); I = []
    for j in range(seg):
        for e in range(k - 1): b = j * k + e; I += [[b, b + 1, b + k], [b + 1, b + k + 1, b + k]]
    M.add(V, NN, np.array(T), np.array(UV), np.array(C), I, layer)
T4 = [(0, 0, .5, .5), (.5, 0, 1, .5), (0, .5, .5, 1), (.5, .5, 1, 1)]; T2 = [(0, 0, .5, 1), (.5, 0, 1, 1)]
# ---------- затенение внутри кроны ----------
def shade(meshes, leaf, H, k=1.0):
    """Сколько неба видно из каждой точки сквозь листву."""
    v = leaf['v']; tri = v[leaf['i']]; c = tri.mean(1); ar = .5 * np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1) * .42; lo = v.min(0) - 1; hi = v.max(0) + 1; h = max((hi - lo).max() / 40, .12); n = np.ceil((hi - lo) / h).astype(int) + 1; G = np.zeros(n); q = ((c - lo) / h).astype(int); np.add.at(G, (q[:, 0], q[:, 1], q[:, 2]), ar); G = ndi.gaussian_filter(G / h ** 3, .8); dirs = [(np.cos(a) * np.cos(e), np.sin(e), np.sin(a) * np.cos(e), np.sin(e) + .15) for e in (.25, .75, 1.35) for a in np.linspace(0, 2 * np.pi, 7)[:-1] + e]
    for m in meshes:
        if m is None: continue
        p = m['v']; s = np.zeros(len(p)); W = 0
        for x, y, z, w in dirs:
            tr = np.zeros(len(p)); o = p + np.array([x, y, z]) * h * .7
            for j in range(26):
                g = ((o - lo) / h).astype(int); ok = ((g >= 0) & (g < n)).all(1)
                if not ok.any(): break
                tr[ok] += G[g[ok, 0], g[ok, 1], g[ok, 2]] * h * (1 + j * .12); o = o + np.array([x, y, z]) * h * (1 + j * .12)
            s += w * np.exp(-tr * .5 * k); W += w
        m['c'][:, 0] = np.clip(.12 + .88 * s / W, 0, 1)
# ---------- сборка ----------
def pick(P, d, n, r):
    """n точек, равномерно разбросанных (жадно, самые далёкие от взятых)."""
    n = min(n, len(P))
    o = [int(r.integers(len(P)))]; D = np.linalg.norm(P - P[o[0]], axis=1)
    for _ in range(n - 1): i = int(np.argmax(D * d)); o.append(i); D = np.minimum(D, np.linalg.norm(P - P[i], axis=1))
    return np.array(o)
def simple(P, R, e):
    """Меньше колец там, где ветка прямая."""
    k = [0]; n = len(P)
    while k[-1] < n - 1:
        a = k[-1]; b = a + 1
        while b + 1 < n:
            q = b + 1; s = np.linspace(0, 1, q - a + 1)[1:-1, None]; f = P[a] * (1 - s) + P[q] * s
            if np.linalg.norm(P[a + 1:q] - f, axis=1).max() > e + .25 * R[a]: break
            b = q
        k.append(b)
    return P[k], R[k]
def wood(P, par, R, sp, r, nt, H, lod):
    """Стволы и ветви в сетку; lod 0..2."""
    M = Mesh(); rmin = (sp.get('rmin', .011), .034, .085)[lod]; L = paths(P, par, R); L.sort(key=lambda q: -R[q[1][0]]); mx = (260, 46, 7)[lod]; dist = np.zeros(len(P))
    for i in range(1, len(P)): dist[i] = dist[par[i]] + np.linalg.norm(P[i] - P[par[i]])
    c = 0
    for p0, l in L:
        l = np.array(l); rr = R[l]; keep = rr >= rmin
        if p0 is not None and (keep.sum() < 2 or c >= mx): continue
        if keep.sum() >= 2: l = l[:max(2, keep.sum() + (1 if lod == 0 else 0))]
        c += 1; p = P[l]; q = R[l].copy()
        if p0 is not None: f = unit((p[0] - P[p0])[None])[0]; s = min(R[p0] * .55, np.linalg.norm(p[0] - P[p0]) * .7); p = np.r_[[P[p0] + f * s], p]; q = np.r_[min(q[0] * 1.45, R[p0] * .75), q]; dd = np.r_[dist[p0], dist[l]]
        else: dd = dist[l]
        ph = .5 if p0 is None else r.uniform(0, 1); a = q[0]; sides = [(16 if a > .3 else 13 if a > .14 else 8 if a > .05 else 5 if a > .02 else 4), (8 if a > .14 else 5 if a > .06 else 3), (6 if a > .2 else 4 if a > .12 else 3)][lod]
        if p0 is None and nt > 3: 
            # ствол: корень уходит в землю, внизу кольца чаще
            y0 = p[0][1]; p = np.r_[[p[0] - [0, .45, 0]], p]; q = np.r_[q[0], q]; dd = np.r_[0, dd]
            if lod < 2: ys = [.12, .3, .6, 1.1][::(1 if lod == 0 else 2)]; t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; tt = np.unique(np.round(np.r_[t, [.45 + y * max(.6, q[0] / .35) for y in ys]], 3)); p = np.c_[[np.interp(tt, t, p[:, k]) for k in range(3)]].T; q = np.interp(tt, t, q); dd = np.interp(tt, t, dd)
        else: P2 = np.c_[p, dd]; s1, r1 = simple(P2, q, (.012, .05, .2)[lod]); p, dd, q = s1[:, :3], s1[:, 3], r1
        fx = np.clip((dd - nt * 0) / (H * .9), 0, 1) ** 1.6 * (.25 if p0 is None else 1); tn = np.full(len(p), .5)
        if p0 is None: hh = p[:, 1] - P[0][1]; tn = .5 - .5 * sp.get('moss', .5) * np.exp(-np.maximum(hh, 0) / 1.1)
        if 'orange' in sp: hh = p[:, 1] / H; tn = np.maximum(tn, .5 + .5 * np.clip((hh - sp['orange']) / .22, 0, 1))
        limb(M, p, q, sides, sp['bark'], sp.get('bscale', (.9, .9)), ph, fx, sp.get('flare', .9) if p0 is None and lod < 2 else 0, int(r.integers(4, 7)), r, tn)
    return M.done()
def crown_pts(r, f, y0, y1, n, shell=.6, off=lambda y: (0, 0)):
    """Точки в теле вращения f(t) (радиус по высоте 0..1)."""
    o = []
    while len(o) < n:
        t = r.uniform(0, 1, n * 3); R = np.array([max(0, f(x)) for x in t]); m = R.max(); k = r.uniform(0, 1, n * 3) < (R / m) ** 2; t, R = t[k], R[k]; q = np.sqrt(r.uniform(0, 1, len(t))) ** (1 - shell * .75); a = r.uniform(0, 2 * np.pi, len(t)); y = y0 + (y1 - y0) * t; o += [(np.cos(b) * c * d + off(e)[0], e, np.sin(b) * c * d + off(e)[1]) for b, c, d, e in zip(a, q, R, y)]
    return np.array(o[:n])
def broad(sp, seed, H, cards=(900, 430, 150)):
    """Лиственное дерево (и сосна): sp — описание породы."""
    r = np.random.default_rng(seed); y0 = H * sp['clear']; k = H / sp['H0']; cards = tuple(int(c * 1.35 * min(1.4, max(.6, k))) for c in cards); Rc = sp['R'] * H * r.uniform(.94, 1.08); lean = np.array([r.normal(0, 1), r.normal(0, 1)]) * sp.get('lean', .03) * H; D = max(.16, H * sp.get('step', .028)); top = H * sp.get('lead', .5); n = int(top / D) + 2; w = sp.get('wave', .012) * H; ph = r.uniform(0, 6.28, 4); t = np.linspace(0, 1, n); tx = lean[0] * t ** 1.6 + w * (np.sin(t * 5 + ph[0]) - np.sin(ph[0])) + w * .5 * (np.sin(t * 11 + ph[1]) - np.sin(ph[1])); tz = lean[1] * t ** 1.6 + w * (np.sin(t * 4.4 + ph[2]) - np.sin(ph[2])) + w * .5 * (np.sin(t * 10 + ph[3]) - np.sin(ph[3])); trunk = np.c_[tx, t * top, tz]; f = sp['shape']; ax = lambda y: (np.interp(y, trunk[:, 1], tx), np.interp(y, trunk[:, 1], tz)); pts = crown_pts(r, lambda s: f(s) * Rc, y0, H, sp.get('pts', 1500), sp.get('shell', .6), ax); P, par = colonize(r, trunk, pts, D, D * sp.get('di', 9), D * sp.get('dk', 2.6), sp.get('trop', (0, .1, 0)), sp.get('jit', .14)); R = radii(par, sp.get('tip', .007), sp.get('gam', 2.25), sp['r'] * H, n)
    P = relax(P, par, .4, 2, n // 3); dr = sp.get('sag', 0)
    if dr: out = np.linalg.norm(P[:, [0, 2]] - np.c_[ax(P[:, 1])], axis=1) / Rc; P[:, 1] -= dr * H * np.clip(out, 0, 1.4) ** 2.2
    W = [wood(P, par, R, sp, np.random.default_rng(seed), n, H, l) for l in range(3)]
    # места для веток с листвой
    nn = len(P); ch = np.bincount(par[par >= 0], minlength=nn); thin = np.where((R < sp.get('leafr', .022) * max(1, k)) & (np.arange(nn) > n * .5))[0]; q = P[thin]; dr_ = unit(P[thin] - P[par[thin]]); tip = ch[thin] == 0; cs = sp['card'] * sp.get('ck', 1.) * max(.85, min(1.35, k ** .5)); need = int(cards[0] * 1.25)
    if len(q) < need: e = r.integers(0, len(q), need - len(q)); dv = r.normal(0, 1, (len(e), 3)) * [1, .7, 1] * cs * .6; ov = unit(q[e] - q.mean(0)); dv -= ov * np.maximum((dv * ov).sum(1, keepdims=True), 0) * 1.1; q = np.r_[q, q[e] + dv]; dr_ = np.r_[dr_, unit(dr_[e] + r.normal(0, .5, (len(e), 3)))]; tip = np.r_[tip, tip[e]]   # крупному дереву веток не хватает: добавим рядом
    ctr = (np.array([np.median(q[:, 0]), (q[:, 1].min() * .55 + q[:, 1].max() * .45), np.median(q[:, 2])]), np.array([Rc, (q[:, 1].max() - q[:, 1].min()) * .55, Rc])); wgt = np.where(tip, 1.25, 1.) ; o = pick(q, wgt, min(cards[0], len(q)), r); LV = []; tiles = sp.get('tiles', (0, 1, 2)); rr = r.uniform(0, 1, (len(o), 8))
    for l in range(3):
        M = Mesh(); m = min(cards[l], len(o)); g = (len(o) / m) ** .5 if l else 1; s = cs * (.92, min(g * .94, 1.3), min(g * .88, 2.2))[l]
        for j in range(m):
            i = o[j]; p = q[i]; out = unit((p - ctr[0]) / ctr[1]); a = rr[j]; d = unit(dr_[i] * .9 + out * sp.get('out', .65) + np.array([0, sp.get('up', .25), 0]) + (a[:3] - .5) * .9); N = unit(out * .55 + np.array([0, .8, 0]) + (a[3:6] - .5) * 1.5); T = T4[tiles[int(a[6] * len(tiles)) % len(tiles)]]; sz = s * (.8 + .42 * a[7]); fl = min(1, .35 + .65 * np.linalg.norm(p - ax(p[1] )[0]) / (H * .5) if False else .35 + .65 * np.hypot(p[0] - ax(p[1])[0], p[2] - ax(p[1])[1]) / Rc); base = p - d * sz * (.3, .42, .5)[l]
            card(M, base, d, N, sz, sz, T, sp['leaf'], a[0], min(1, fl), a[5], (2, 1, 1)[l], sp.get('bend', .16) + .12 * a[1], ctr, sp.get('puff', .8), vee=(.3, .34, .3)[l])
            if l == 0 and j % 2: card(M, base, unit(d + (a[2:5] - .5) * .5), np.cross(d, N) * (1 if a[2] > .5 else -1) + N * .25, sz * .95, sz, T4[tiles[int(a[1] * len(tiles)) % len(tiles)]], sp['leaf'], a[0], min(1, fl), a[4], 1, sp.get('bend', .16), ctr, sp.get('puff', .8))
        if 'hang' in sp: hang(M, P, R, q, o, sp, r, l, H, ctr, Rc)
        LV.append(M.done())
    shade(W + LV, LV[0], H, sp.get('dark', 1.)); return dict(H=H, R=float(np.percentile(np.hypot(LV[0]['v'][:, 0], LV[0]['v'][:, 2]), 97)), tr=float(sp['r'] * H), lod=list(zip(W, LV)))
def hang(M, P, R, q, o, sp, r, l, H, ctr, Rc):
    """Плакучие пряди."""
    n = (210, 90, 34)[l]; rr = np.random.default_rng(77); w = sp['card'] * (.62, .95, 1.6)[l]; hh = sp['card'] * .95
    for j in range(min(n, len(o))):
        p = q[o[j]]; a = rr.uniform(0, 1, 6); out = unit((p - ctr[0]) * [1, 0, 1]); k = int(np.clip((p[1] - H * .12) / hh * (.35 + .6 * a[0]), 1, 5)); d = unit(out * .22 + [0, -1, 0]); N = unit(out + (a[1:4] - .5) * [1.6, .2, 1.6]); b = p.copy()
        for u in range(k): card(M, b, unit(d + [0, -.25 * u, 0]), N, w, hh * 1.12, T4[int(a[4] * 3 + u) % 3], sp['leaf'], a[5], .7 + .06 * u, a[3], 1, .04, ctr, .5); b = b + d * hh
def spruce(sp, seed, H, low=.05, dens=1.):
    """Ель: мутовки с лапами."""
    r = np.random.default_rng(seed); n = 16; w = .004 * H; ph = r.uniform(0, 6, 2); t = np.linspace(0, 1, n); P = np.c_[w * np.sin(t * 5 + ph[0]) * t, t * H * .985, w * np.sin(t * 4 + ph[1]) * t]; R = sp['r'] * H * (1 - t) ** .85 + .012; par = np.arange(n) - 1; W = [wood(P, par, R, sp, np.random.default_rng(seed), n, H, l) for l in range(3)]; ax = lambda y: np.array([np.interp(y, P[:, 1], P[:, 0]), y, np.interp(y, P[:, 1], P[:, 2])]); Rc = sp['R'] * H; B = []; y = H * low; a0 = r.uniform(0, 6)
    while y < H * .975:
        s = (y / H - low) / (1 - low); L = Rc * ((1 - s) ** .8 * .95 + .045) * min(1, .55 + s * 5 + (0 if low > .1 else .3)); k = max(5, int(round((8.5 - 2.5 * s) * dens))); a0 += 1.1
        for j in range(k): B.append((y + r.uniform(-.12, .12), a0 + j / k * 2 * np.pi + r.normal(0, .16), L * r.uniform(.78, 1.12), s, r.uniform(0, 1, 6)))
        y += max(.2, (.46 - .2 * s) * (H / 16) ** .45)
    LV = []; ctr = (np.array([0, H * .4, 0]), np.array([Rc, H * .62, Rc])); extra = Mesh()
    for l in range(3):
        M = Mesh(); st = (1, 1, 3)[l]
        for j, (y, a, L, s, q) in enumerate(B):
            if j % st: continue
            if l == 1 and s < .8 and j % 5 == 0: continue
            d = np.array([np.cos(a), 0, np.sin(a)]); pitch = -.32 + .85 * s ** 1.2 + (q[0] - .5) * .16; v = unit(d + [0, pitch, 0]); o = ax(y) - v * L * .1; wd = L * .52 * (1, 1.12, 2.1)[l] * (1.0 if L > 1 else 1.12); T = T2[int(q[1] * 2)]; tv = T if L > 1.35 else (T[0], 0, T[2], max(.45, L / 1.5)); N = np.array([0, 1., 0]) + d * .1 + (q[2:5] - .5) * .25; fl = min(1, .3 + .7 * s) * .8; droop = .10 + .10 * (1 - s)
            if l == 0:
                if L > 1.7: # длинная лапа: главная часть и две боковые
                    m = L * .36; card(M, o + v * m, v, N, wd * .95, L - m, T, sp['leaf'], q[2], fl, q[5], 3, droop, ctr, .35, vee=.34)
                    for sd in (-1, 1): e = unit(v + np.cross(v, [0, 1, 0]) * sd * .85); card(M, o + v * L * .22, e, N + np.cross(v, [0, 1, 0]) * sd * .3, wd * .62, L * .58, T2[int(q[3] * 2)], sp['leaf'], q[2], fl, q[4], 2, droop + .05, ctr, .35, vee=.2)
                else: card(M, o, v, N, wd, L, tv, sp['leaf'], q[2], fl, q[5], 3, droop, ctr, .35, vee=.34)
                sw = np.cross(v, [0, 1, 0]) * (1 if q[4] > .5 else -1)
                if L > .7: card(M, o + v * L * .1 - [0, L * .03, 0], unit(v + [0, -.1, 0]), sw + d * .15, wd * .62, L * .88, tv, sp['leaf'], q[2], fl, q[3], 2, .0, ctr, .4)
                if L > 1.: card(M, o + v * L * .34, unit(v + [0, -.95, 0]), -sw + d * .5, wd * .5, L * .5, tv, sp['leaf'], q[2], fl, q[3], 1, .05, ctr, .4)
            else:
                card(M, o, v, N, wd, L, tv, sp['leaf'], q[2], fl, q[5], (2, 1)[l - 1], droop, ctr, .45, vee=.3 if l == 1 else .22)
                if l == 1 and j % 2 or l == 2: card(M, o, unit(v + [0, -.1, 0]), np.cross(v, [0, 1, 0]), wd * .8, L, tv, sp['leaf'], q[2], fl, q[3], 1, .0, ctr, .45)
        for a in (0, 1.57): card(M, ax(H * .93), np.array([0, 1., 0]), np.array([np.cos(a), 0, np.sin(a)]), H * .035 + .2, H * .07 + .25, (T2[0][0], 0, T2[0][2], .4), sp['leaf'], .5, 1, .5, 1, 0, ctr, .5)
        LV.append(M.done())
    if H > 5:
        for j, (y, a, L, s, q) in enumerate(B):
            if L < .9 or j % 2: continue
            d = np.array([np.cos(a), 0, np.sin(a)]); v = unit(d + [0, -.32 + .85 * s ** 1.2 + (q[0] - .5) * .16, 0]); o = ax(y); limb(extra, [o, o + v * L * .3, o + v * L * .62 - [0, L * .03, 0]], [.012 + .009 * L, .008 + .006 * L, .004], 4, sp['bark'], sp.get('bscale', (.9, .9)), q[2], (.2, .6))
        E = extra.done(); w0 = W[0]; k = len(w0['v']); W[0] = {q: np.concatenate([w0[q], E[q] + k if q == 'i' else E[q]]) for q in w0}
    shade(W + LV, LV[0], H, .8); return dict(H=H, R=Rc * .95, tr=float(sp['r'] * H), lod=list(zip(W, LV)))
def cypress(sp, seed, H):
    r = np.random.default_rng(seed); n = 9; t = np.linspace(0, 1, n); P = np.c_[.004 * H * np.sin(t * 6 + seed), t * H * .55, 0 * t]; R = sp['r'] * H * (1 - t) + .015; W = [wood(P, np.arange(n) - 1, R, sp, np.random.default_rng(seed), n, H, l) for l in range(3)]; Rc = sp['R'] * H; prof = lambda s: np.sin(np.pi * np.clip(.1 + .9 * s, 0, 1) ** .62) ** .75 * (1 - .15 * s); LV = []; ctr = (np.array([0, H * .45, 0]), np.array([Rc, H * .75, Rc])); y0 = sp['clear'] * H
    for l in range(3):
        M = Mesh(); c = sp['card'] * (1, 1.6, 2.9)[l] * (H / 12) ** .4; N_ = int((720, 230, 64)[l] * (H / 12) ** .8); g = 2.39996; rr = np.random.default_rng(5)
        for j in range(N_):
            s = (j + .5) / N_; s = 1 - (1 - s) ** 1.0; y = y0 + (H - y0) * s; a = j * g; q = rr.uniform(0, 1, 6); d = np.array([np.cos(a), 0, np.sin(a)]); rad = Rc * prof(s) * (.35 + .6 * q[0] ** .6) - c * .1; v = unit(d * (.24 + .22 * q[1]) + [0, 1, 0]); card(M, d * max(0, rad) + [0, y - c * .45, 0], v, d + (q[2:5] - .5) * .9, c * .8, c * 1.1, T4[int(q[5] * 4) % 4], sp['leaf'], q[1], .3 + .7 * s, q[2], (2, 1, 1)[l], .02, ctr, .6)
        LV.append(M.done())
    shade(W + LV, LV[0], H, .55); return dict(H=H, R=Rc, tr=float(sp['r'] * H), lod=list(zip(W, LV)))
def palm(sp, seed, H):
    r = np.random.default_rng(seed); n = 14; t = np.linspace(0, 1, n); lean = r.uniform(.02, .16) * H; a = r.uniform(0, 6); T = H - 1.6; P = np.c_[np.cos(a) * lean * t ** 1.8, t * T, np.sin(a) * lean * t ** 1.8]; R = np.full(n, sp['r'] * 8) * (1.18 - .25 * t + .12 * np.sin(t * 22) * 0) ; W = [wood(P, np.arange(n) - 1, R, sp, np.random.default_rng(seed), n, H, l) for l in range(3)]; top = P[-1]; LV = []; ctr = (top + [0, -.6, 0], np.array([3., 3., 3.])); F = 46
    for l in range(3):
        M = Mesh(); rr = np.random.default_rng(seed + 1); f = (F, 26, 13)[l]
        for j in range(f):
            s = (j + .5) / f; q = rr.uniform(0, 1, 5); an = j * 2.39996; d = np.array([np.cos(an), 0, np.sin(an)]); el = 1.25 - 1.95 * s + (q[0] - .5) * .2; v = unit(d * np.cos(el) + [0, np.sin(el), 0]); L = (2.9 + .5 * q[1]) * (1 - .25 * (s < .12)); card(M, top + d * .12, v, np.array([0, 1., 0]) * np.cos(el) - d * np.sin(el) + (q[2:5] - .5) * .2, .98 * (1, 1.2, 1.9)[l], L, T2[0], sp['leaf'], q[2], .75, q[3], (6, 4, 2)[l], .30 + .14 * q[4], ctr, .3, vee=.38 if l < 2 else .3)
        for j in range((15, 9, 5)[l]): q = rr.uniform(0, 1, 5); an = j * 2.4 + .7; d = np.array([np.cos(an), 0, np.sin(an)]); card(M, top - [0, .25, 0] + d * R[-1] * .8, unit(d * (.25 + .3 * q[0]) + [0, -1, 0]), d, .85, 2.1 + .5 * q[1], T2[1], sp['leaf'], q[2], .3, .5, (3, 2, 1)[l], -.05, ctr, .2, vee=.25)
        LV.append(M.done())
    shade(W + LV, LV[0], H, .7); return dict(H=H, R=3.0, tr=float(R[0]), lod=list(zip(W, LV)))
def bush(sp, seed, H, cards=(130, 70, 30)):
    r = np.random.default_rng(seed); Rc = sp['R'] * H; W0 = Mesh(); LV = []; ctr = (np.array([0, H * .22, 0]), np.array([Rc, H * .85, Rc])); q = []; f = sp.get('fill', .5)
    while len(q) < 900:
        d = r.normal(0, 1, 3); d[1] = abs(d[1]); d = unit(d); k = r.uniform(f, 1) ** .6 * (1 + .16 * np.sin(np.arctan2(d[2], d[0]) * 3 + seed) + .1 * np.sin(np.arctan2(d[2], d[0]) * 5 + seed * 2)); q.append(d * [Rc, H * .92, Rc] * k * .86)
    q = np.array(q); o = pick(q, 1., cards[0], r); rr = r.uniform(0, 1, (len(o), 8)); tiles = sp.get('tiles', (0, 1, 2)); cs = sp['card'] * sp.get('ck', .8)
    for j in range(7): a = j * 2.4 + r.uniform(0, 1); e = np.array([np.cos(a) * Rc * .62, H * r.uniform(.6, .85), np.sin(a) * Rc * .62]); m = e * [.42, .6, .42]; limb(W0, [[np.cos(a) * .04, -.12, np.sin(a) * .04], m, e], [.017 * H ** .5 + .004, .012 * H ** .5, .004], 4, sp['bark'], (.5, .5), r.uniform(), (0, .7))
    for l in range(3):
        M = Mesh(); m = min(cards[l], len(o)); s = cs * (.92, 1.18, 1.65)[l]
        for j in range(m): p = q[o[j]]; a = rr[j]; out = unit(p - [0, H * .15, 0]); d = unit(out + [0, .45, 0] + (a[:3] - .5) * .9); N = unit(out * .7 + [0, .6, 0] + (a[3:6] - .5) * 1.5); sz = s * (.8 + .4 * a[7]); b = p - d * sz * .55; b[1] = max(b[1], -.05); card(M, b, d, N, sz, sz, T4[tiles[int(a[6] * len(tiles)) % len(tiles)]], sp['leaf'], a[0], .3 + .7 * min(1, p[1] / H), a[5], (2, 1, 1)[l], .14, ctr, .75, vee=.28)
        LV.append(M.done())
    W0 = W0.done(); shade([W0] + LV, LV[0], H, .8); return dict(H=H, R=Rc, tr=0., lod=[(W0, LV[0]), (None, LV[1]), (None, LV[2])])
