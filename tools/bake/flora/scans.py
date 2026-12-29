"""Ветки со сканов: ель, сосна, ясень, лавр, акация; пальмовый лист и кипарис — по форме."""
import sys; from lib import *; import leaves as lf
def basis(d, up):
    U = np.asarray(d, float); U = U / np.linalg.norm(U); F = np.asarray(up, float) - U * np.dot(up, U); F /= np.linalg.norm(F); return np.cross(U, F), U, F
def spruce():
    """Еловая лапа: ветка, боковые побеги и тысячи хвоинок."""
    T = []
    for j in range(2):
        r = np.random.default_rng(60 + j); H = 1.9; M = [lf.flat(np.array((.036, .066, .024)) * k, r, leaf=1, var=.2) for k in (.75, 1., 1.3)] + [lf.flat((.13, .085, .055), r)]; D = []; seg = []
        def shoot_(p, d, L, rad, dep):
            n = max(3, int(L / .06)); P = [np.array(p, float)]; d = np.array(d, float)
            for i in range(n): d = d + [r.normal(0, .035), 0, r.normal(0, .03)]; d /= np.linalg.norm(d); P.append(P[-1] + d * L / n)
            P = np.array(P); D.append(lf.tube(P, np.linspace(rad, rad * .3, n + 1), 5, 3)); seg.append((P, L, dep)); return P
        def at(P, s): i = min(int(s * (len(P) - 1)), len(P) - 2); f = s * (len(P) - 1) - i; d = P[i + 1] - P[i]; return P[i] + d * f, d / np.linalg.norm(d)
        m = shoot_((0, 0, 0), (0, 1, 0), H * .96, .010, 0); sd = 1; k = 34
        for i in range(k):
            s = .05 + .92 * (i + r.uniform(-.2, .2)) / k; p, d = at(m, s); sd = -sd; L = min(.47, .16 + 1.15 * (1 - s) * H * .52) * r.uniform(.72, 1.08) * min(1, .45 + s * 2.2); v = rot('z', np.radians(r.uniform(46, 62)) * sd) @ d; v[2] = r.normal(-.05, .16); P = shoot_(p, v, L, .003, 1); q = int(L / .034); e = 1
            for u in range(q): t = (u + 1.2) / (q + 1.5); p2, d2 = at(P, t); e = -e; v2 = rot('z', np.radians(r.uniform(38, 55)) * e) @ d2; v2[2] = r.normal(-.06, .3); shoot_(p2, v2, max(.035, L * .42 * (1 - t) * r.uniform(.7, 1.2) + .03), .0012, 2)
        V, N, I, K = [], [], [], []; o = 0
        for P, L, dep in seg:
            n = int(L * (900 if dep else 420)); f = r.uniform(0 if dep else .25, 1, n) * (len(P) - 1); i = np.minimum(f.astype(int), len(P) - 2); d = P[i + 1] - P[i]; d /= np.linalg.norm(d, axis=1, keepdims=True); p = P[i] + (P[i + 1] - P[i]) * (f - i)[:, None]; a = r.uniform(0, 2 * np.pi, n); x = np.cross(d, [0, 0, 1.]); x /= np.linalg.norm(x, axis=1, keepdims=True) + 1e-9; y = np.cross(x, d); q = x * np.cos(a)[:, None] + y * np.sin(a)[:, None] * .8; v = q * .72 + d * .7; v /= np.linalg.norm(v, axis=1, keepdims=True); l = r.uniform(.019, .029, n)[:, None]; w = np.cross(v, [0, 0, 1.]); w /= np.linalg.norm(w, axis=1, keepdims=True) + 1e-9; w = w * .0017; A = p - w; B = p + w; C = p + v * l; nn = np.cross(w, v); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9; nn[nn[:, 2] < 0] *= -1; V.append(np.stack([A, B, C], 1).reshape(-1, 3)); N.append(np.repeat(nn, 3, 0)); K.append(r.integers(0, 3, n))
        V = np.concatenate(V); D.append(soup(V, np.concatenate(N), np.tile([.5, .5], (len(V), 1)), np.arange(len(V)), np.repeat(np.concatenate(K), 3))); D = np.concatenate(D); T.append(shoot('spruce', M, D, [('c', (0, H / 2, 0), (1, 0, 0), (0, 1, 0), H / 4, H / 2, 9, 512, 1024, 4)])['c'])
    return grid([[T[0], T[1]]], 1024, 512)
def pine():
    """Сосновая ветка: верхушки саженцев, рассаженные по веточке."""
    g = Gltf('pine_sapling_small'); M = g.mats(lambda n: 1. if 'twig' in n else 0.); P = {n: np.concatenate([d for m, d in g.tris(lambda q, n=n: q.endswith(n))]) for n in ('_a', '_b', '_c')}; tips = []
    for n, d in P.items(): top = d['p'].reshape(-1, 3)[:, 1].max(); e = d[d['p'].reshape(-1, 3, 3)[:, :, 1].mean(1) > top - .34]; v = e['p'].reshape(-1, 3); b = v[v[:, 1] < v[:, 1].min() + .03]; tips.append(moved(e, None, -np.r_[np.median(b[:, 0]), v[:, 1].min(), np.median(b[:, 2])]))
    T = []; bark = lf.flat((.15, .085, .05), np.random.default_rng(1)); M = M + [bark]
    for j in range(4):
        r = np.random.default_rng(40 + j); H = .95; D = []; main = np.c_[.05 * np.sin(np.linspace(0, 2.5, 9) + j), np.linspace(0, H * .72, 9), .02 * np.sin(np.linspace(0, 4, 9))]; D.append(lf.tube(main, np.linspace(.011, .006, 9), 6, len(M) - 1)); n = 9; sd = 1
        for i in range(n + 1):
            s = .16 + .84 * i / n; p = np.array([np.interp(s * (H * .72), main[:, 1], main[:, q]) for q in range(3)]); sd = -sd; a = np.radians(r.uniform(32, 62)) * sd * (1 if i < n else 0); k = r.uniform(.8, 1.05) * (1.05 - .35 * s); d = np.array([-np.sin(a), np.cos(a), r.uniform(-.1, .5)]); d /= np.linalg.norm(d); R, U, F = basis(d, (0, 0, 1)); sh = H * .12 * (1 - s * .6) * (i < n); D.append(lf.tube([p, p + d * sh * .6, p + d * sh], .005, 5, len(M) - 1)); D.append(moved(tips[r.integers(3)], np.c_[R, U, F] @ rot('y', r.uniform(0, 6.28)), p + d * sh, k))
        D = np.concatenate(D); v = D['p'].reshape(-1, 3); k = min(1, H * .5 / np.abs(v[:, 0]).max()); D['p'][:, 0::3] *= k; D['p'][:, 1::3] *= min(1, H * 1.0 / v[:, 1].max()); T.append(shoot('pine', M, D, [('c', (0, H * .505, 0), (1, 0, 0), (0, 1, 0), H * .505, H * .505, 9, 512, 512, 3)])['c'])
    for t in T: c = LIN[t[..., :3]] * np.array((1.05, 1.75, 1.15)); m = t[..., 7:8] / 255.; t[..., :3] = enc(np.clip(LIN[t[..., :3]] * (1 - m) + c * m, 0, 1)) * 255
    return grid([[T[0], T[1]], [T[2], T[3]]], 512, 512)
def cypress():
    """Чешуйчатые веточки кипариса: перистые кисти из коротких побегов."""
    T = []
    for j in range(4):
        r = np.random.default_rng(70 + j); H = .62; M = [lf.flat((.032, .066, .022), r, leaf=1, var=.2), lf.flat((.05, .092, .03), r, leaf=1, var=.2), lf.flat((.15, .1, .065), r)]; D = []
        def spray(p, d, L, dep):
            n = max(3, int(L / .03)); P = [np.array(p, float)]; d = np.array(d, float)
            for i in range(n): d = d + r.normal(0, .06, 3); d /= np.linalg.norm(d); P.append(P[-1] + d * L / n)
            P = np.array(P); D.append(lf.tube(P, np.linspace(.0042 - dep * .0006, .0022, n + 1), 4, 2 if dep == 0 else int(r.integers(2))))
            if dep < 3:
                k = int(L / (.021 if dep else .034)); sd = 1
                for i in range(k): s = (i + 1.) / (k + .5); q = P[min(int(s * n), n - 1)] * (1 - (s * n) % 1) + P[min(int(s * n) + 1, n)] * ((s * n) % 1); sd = -sd; v = rot('z', np.radians(r.uniform(26, 46)) * sd) @ (P[min(int(s * n) + 1, n)] - P[min(int(s * n), n - 1)] + 1e-9); v = v / np.linalg.norm(v); v[2] += r.normal(0, .3); spray(q, v / np.linalg.norm(v), L * (.55 - .32 * s) * r.uniform(.75, 1.2), dep + 1)
        spray((0, 0, 0), (0, 1, .05), H * .95, 0); D = np.concatenate(D); P = D['p'].reshape(-1, 3); D['p'][:, 0::3] *= min(1.25, H * .49 / np.abs(P[:, 0]).max()); D['p'][:, 1::3] *= min(1, H * .99 / P[:, 1].max()); T.append(shoot('cypress', M, D, [('c', (0, H / 2, 0), (1, 0, 0), (0, 1, 0), H / 2, H / 2, 9, 512, 512, 3)])['c'])
    return grid([[T[0], T[1]], [T[2], T[3]]], 512, 512)
def palm():
    """Перо финиковой пальмы: черешок и узкие листочки; второе — подсохшее."""
    T = []
    for j in range(2):
        r = np.random.default_rng(90 + j); H = 3.2; col = (.105, .15, .06) if j == 0 else (.36, .26, .13); M = [lf.flat(np.array(col) * k, r, leaf=1, var=.16) for k in (.8, 1., 1.2)] + [lf.flat((.2, .19, .08) if j == 0 else (.3, .22, .12), r)]; D = []; y = np.linspace(0, H, 24); D.append(lf.tube(np.c_[0 * y, y, 0 * y], np.linspace(.03, .004, 24), 6, 3)); n = 78
        for i in range(n):
            s = .13 + .87 * i / n; L = .52 * np.sin(np.pi * min(1, .16 + .8 * s)) ** .7 * r.uniform(.85, 1.1)
            for sd in (-1, 1):
                a = np.radians(r.uniform(38, 52) * (1 - .45 * s)) * sd; v, nn, uv, q = lf.leaf_mesh('long', L, .03, r.uniform(-.05, .3), .5, 7); d = np.array([-np.sin(a), np.cos(a), r.normal(0, .12)]); d /= np.linalg.norm(d); N = np.array([r.normal(0, .35), 0, 1.]); N -= d * N.dot(d); N /= np.linalg.norm(N); B = np.c_[np.cross(d, N), d, N]; D.append(soup(v @ B.T + [0, s * H, .01], nn @ B.T, uv, q, int(r.integers(3))))
        D = np.concatenate(D); T.append(shoot('palm', M, D, [('c', (0, H * .53, 0), (1, 0, 0), (0, 1, 0), .54, H * .53, 9, 512, 1024, 3)])['c'])
    return grid([[T[0], T[1]]], 1024, 512)
ALL = {'spruce': spruce, 'pine': pine, 'cypress': cypress, 'palm': palm}
if __name__ == '__main__':
    tool()
    for n in sys.argv[1:] or ALL: im = ALL[n](); np.save(f'{TMP}leaf_{n}.npy', im); preview(im, f'{TMP}leaf_{n}.png'); h, w = im.shape[0] // 2, im.shape[1] // 2; print(n, im.shape, 'покрытие', [round(float((q[..., 3] > 127).mean()), 2) for q in (im[:h, :w], im[:h, w:], im[h:, :w], im[h:, w:])], flush=True)
