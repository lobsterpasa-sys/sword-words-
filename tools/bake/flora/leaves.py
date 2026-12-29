"""Ветки с листьями: лист каждой породы вырезается своей формой из настоящих листьев, собирается на веточку и снимается на карточку."""
import sys; from lib import *
SK = None
def skins():
    global SK
    if SK is None: SK = np.load(TMP + 'skins.npy')
    return SK
# ---------- форма листа: полуширина вдоль жилки ----------
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def prof(kind, t):
    s = np.sin(np.pi * np.clip(t, 0, 1))
    if kind == 'oak': e = (np.clip(t, 0, 1) ** .55) * (1 - t ** 4.2) ** .8 * 1.05; return e * (1 - .46 * smooth(.02, .2, t) * (.5 - .5 * np.cos(2 * np.pi * (t * 4.6 + .12))))
    if kind == 'birch': return np.minimum(t / .16, 1) ** .7 * (1 - smooth(.2, 1.02, t) * .98) * (1 + .1 * np.sign(np.sin(t * 60)))
    if kind == 'linden': return np.minimum((t + .03) / .14, 1) ** .5 * (1 - np.clip((t - .24) / .76, 0, 1) ** 1.7) * (1 + .045 * np.sign(np.sin(t * 80)))
    if kind == 'poplar': return np.minimum((t + .02) / .12, 1) ** .6 * (1 - np.clip((t - .2) / .8, 0, 1) ** 1.35) * (1 + .05 * np.sin(t * 70))
    if kind == 'beech': return s ** .72 * (1 + .03 * np.sin(t * 50))
    if kind == 'round': return s ** .55 * (1 + .06 * np.sign(np.sin(t * 66)))
    if kind == 'oval': return (np.clip(t, 0, 1) ** .6) * (1 - t ** 2.6) ** .8 * 1.25
    return s ** .8  # узкий
def leaf_mesh(kind, L, W, bend, fold, n=14, ph=0.):
    """Лист в плоскости XY: черешок в нуле, остриё к +Y, лицо к +Z."""
    if kind in ('pinnate', 'feather'):
        k, l, w, ph0 = (6, L * .36, W * .3, .2) if kind == 'pinnate' else (11, W * .5, L * .062, .1); V, N, U, I = [], [], [], []; q = 0; b = leaf_mesh('beech' if kind == 'pinnate' else 'long', l, w, bend * .5, fold, 7 if kind == 'pinnate' else 4)
        for j in range(k + (kind == 'pinnate')):
            for sd in ((-1, 1) if j < k else (0,)):
                y = L * (ph0 + (1 - ph0 - .12) * j / k); a = np.radians(62 if kind == 'pinnate' else 78) * sd; R = rot('z', a); m = np.sin(np.pi * (.22 + .7 * j / k)) if kind == 'feather' else 1.; V.append(b[0] * m @ R.T + [0, y, -bend * L * (y / L) ** 2]); N.append(b[1] @ R.T); U.append(b[2]); I.append(b[3] + q); q += len(b[0])
        t = np.linspace(0, .9, 5); v = np.concatenate([np.c_[-.0012 + 0 * t, t * L, -bend * L * t * t], np.c_[.0012 + 0 * t, t * L, -bend * L * t * t]]); V.append(v); N.append(np.tile([0, 0, 1.], (10, 1))); U.append(np.tile([.5, .5], (10, 1))); I.append(np.array([[j, j + 5, j + 1] for j in range(4)] + [[j + 5, j + 6, j + 1] for j in range(4)]) + q); return np.concatenate(V), np.concatenate(N), np.concatenate(U), np.concatenate(I)
    if kind == 'maple':
        a = np.linspace(-np.pi * .97, np.pi * .97, 49); lob = np.array([0, .82, -.82, 1.72, -1.72]); ln = np.array([1., .86, .86, .52, .52]); wd = np.array([.46, .46, .46, .5, .5]); r = .42 + np.max(ln[:, None] * .6 * np.clip(1 - np.abs(a[None] - lob[:, None]) / wd[:, None], 0, 1) ** .85, 0) * (1 + .12 * np.sign(np.sin(a * 17))); x = np.sin(a) * r * W * 1.05; y = (.28 + np.cos(a) * r) * L * .78; y = np.maximum(y, 0); v = np.r_[[[0, .28 * L * .78, 0]], np.c_[x, y, np.zeros_like(x)]]; i = np.array([[0, k + 2, k + 1] for k in range(1 - 1, 48)]); uv = np.c_[.5 + .42 * v[:, 0] / W, 1 - np.clip(v[:, 1] / L, .02, .98)]
    else:
        t = np.linspace(0, 1, n); w = np.maximum(prof(kind, t), 0) * W * .5; v = np.concatenate([np.c_[-w, t * L, 0 * t], np.c_[0 * t, t * L, 0 * t], np.c_[w, t * L, 0 * t]]); i = []
        for k in range(n - 1): i += [[k, k + n, k + 1], [k + n, k + n + 1, k + 1], [k + n, k + 2 * n, k + n + 1], [k + 2 * n, k + 2 * n + 1, k + n + 1]]
        i = np.array(i); uv = np.c_[.5 + .47 * v[:, 0] / (W * .5), 1 - np.clip(v[:, 1] / L, .01, .99)]
    y = v[:, 1] / L; v[:, 2] = np.abs(v[:, 0]) * fold - bend * L * y * y + .03 * L * np.sin(y * 9 + ph) * (np.abs(v[:, 0]) / (W * .5 + 1e-6)); e = v[i]; nn = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); N = np.zeros_like(v); 
    for k in range(3): np.add.at(N, i[:, k], nn)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; 
    if N[:, 2].mean() < 0: N = -N
    return v, N, uv, i
def tube(P, R, sides, mat, uv0=.5):
    """Трубка по точкам."""
    P = np.asarray(P, float); R = np.broadcast_to(R, len(P)); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-12; ref = np.array([0, 0, 1.]) if abs(d[0, 2]) < .9 else np.array([1., 0, 0]); u = np.cross(d, ref); u /= np.linalg.norm(u, axis=1, keepdims=True) + 1e-12; w = np.cross(d, u); a = np.arange(sides + 1) / sides * 2 * np.pi; n = (np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * w[:, None]); v = P[:, None] + n * np.asarray(R)[:, None, None]; m = len(P); k = sides + 1; ii = []
    for j in range(m - 1):
        for q in range(sides): b = j * k + q; ii += [[b, b + k, b + 1], [b + 1, b + k, b + k + 1]]
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; uv = np.dstack([np.tile(a / (2 * np.pi), (m, 1)), np.tile(l[:, None], (1, k))]); return soup(v.reshape(-1, 3), n.reshape(-1, 3), uv.reshape(-1, 2), np.array(ii), mat)

# ---------- породы ----------
# лист: форма, длина, ширина; цвет в линейном; шкурки; шаг по веточке; угол; черешок; веточка: сколько боковых, размер карточки
S = {
    'oak': dict(k='oak', L=.125, W=.082, col=(.062, .118, .022), sk=(1, 0, 4, 9), gap=.030, an=58, pet=.006, side=7, size=.95, stem=(.16, .125, .09)),
    'birch': dict(k='birch', L=.066, W=.056, col=(.105, .175, .032), sk=(9, 11, 6, 3), gap=.027, an=52, pet=.02, side=9, size=.8, droop=.35, stem=(.10, .06, .045)),
    'linden': dict(k='linden', L=.105, W=.1, col=(.075, .14, .026), sk=(9, 11, 6, 10), gap=.036, an=55, pet=.035, side=7, size=.95, stem=(.13, .1, .075)),
    'maple': dict(k='maple', L=.125, W=.125, col=(.08, .15, .025), sk=(9, 6, 3, 11), gap=.05, an=55, pet=.045, side=7, size=1.0, stem=(.14, .11, .085)),
    'beech': dict(k='beech', L=.09, W=.058, col=(.07, .13, .022), sk=(1, 6, 9, 11), gap=.03, an=50, pet=.01, side=8, size=.9, stem=(.15, .13, .11)),
    'poplar': dict(k='poplar', L=.075, W=.07, col=(.075, .125, .034), sk=(10, 9, 11, 1), gap=.028, an=48, pet=.035, side=8, size=.85, stem=(.17, .15, .11)),
    'willow': dict(k='long', L=.115, W=.021, col=(.105, .155, .05), sk=(12, 13, 10, 11), gap=.017, an=30, pet=.004, side=6, size=1.1, droop=.9, stem=(.2, .17, .06)),
    'apple': dict(k='oval', L=.08, W=.05, col=(.075, .13, .032), sk=(9, 10, 11, 1), gap=.024, an=55, pet=.02, side=8, size=.7, stem=(.14, .1, .075), fruit=('apple', .034, (.42, .055, .03), 5)),
    'olive': dict(k='long', L=.066, W=.0135, col=(.135, .16, .092), sk=(12, 13, 10, 11), gap=.0125, an=42, pet=.003, side=10, size=.62, stem=(.22, .19, .15), fruit=('olive', .010, (.045, .03, .05), 14)),
    'lemon': dict(k='beech', L=.1, W=.052, col=(.045, .115, .016), sk=(0, 1, 4, 6), gap=.026, an=55, pet=.012, side=8, size=.65, stem=(.1, .13, .05), fruit=('lemon', .036, (.78, .56, .04), 4)),
    'oleander': dict(k='long', L=.15, W=.026, col=(.055, .115, .03), sk=(1, 11, 0, 4), gap=.018, an=38, pet=.004, side=8, size=.75, stem=(.12, .13, .06), bloom=((.72, .19, .30), .05, 12)),
    'ash': dict(k='pinnate', L=.2, W=.16, col=(.08, .15, .03), sk=(9, 11, 10, 6), gap=.045, an=52, pet=.01, side=6, size=.95, stem=(.16, .14, .1), fruit=('rowan', .0065, (.62, .07, .02), 90)),
    'laurel': dict(k='beech', L=.075, W=.03, col=(.04, .085, .022), sk=(1, 0, 4, 1), gap=.019, an=48, pet=.006, side=9, size=.75, stem=(.13, .11, .08)),
    'acacia': dict(k='feather', L=.115, W=.06, col=(.10, .145, .045), sk=(9, 10, 11, 9), gap=.024, an=55, pet=.004, side=9, size=.8, stem=(.2, .16, .11)),
    'hazel': dict(k='round', L=.095, W=.078, col=(.075, .145, .028), sk=(9, 11, 10, 6), gap=.034, an=58, pet=.012, side=8, size=.85, stem=(.13, .095, .06)),
}
def twig(r, sp, H, bare=False):
    """Веточка вверх по Y: стебли [(точки, радиусы)] и листья [(место, направление, нормаль, размер)]."""
    stems, lv = [], []; dr = sp.get('droop', 0)
    def shoot_(p, d, L, rad, dep):
        n = max(4, int(L / .045)); P = [np.array(p, float)]; d = np.array(d, float); q = r.uniform(-.5, .5)
        for i in range(n): d = d + np.array([r.normal(0, .07) + q * .03, -.012 * dr, r.normal(0, .05)]); d /= np.linalg.norm(d); P.append(P[-1] + d * L / n)
        P = np.array(P); stems.append((P, np.linspace(rad, rad * .35, n + 1))); return P
    def at(P, s): i = min(int(s * (len(P) - 1)), len(P) - 2); f = s * (len(P) - 1) - i; return P[i] * (1 - f) + P[i + 1] * f, (P[i + 1] - P[i]) / (np.linalg.norm(P[i + 1] - P[i]) + 1e-9)
    def leaves(P, s0, L):
        n = int(L * (1 - s0) / sp['gap']); sd = r.choice([-1, 1])
        for i in range(n + 1):
            s = s0 + (1 - s0) * (i + r.uniform(0, .5)) / (n + .5); s = min(s, 1); p, d = at(P, s); sd = -sd; a = np.radians(sp['an'] * r.uniform(.7, 1.25)) * sd * (1 - .75 * (s > .97)); v = rot('z', a) @ d; v[2] += r.normal(0, .28); v[1] -= .3 * dr; v /= np.linalg.norm(v); N = np.array([r.normal(0, .42), r.normal(.12, .4), 1.]); N -= v * N.dot(v); lv.append((p, v, N / np.linalg.norm(N), r.uniform(.72, 1.12) * (1 - .3 * (s > .9))))
    main = shoot_((0, 0, 0), (r.uniform(-.1, .1), 1, .06), H * .93, H * .0088, 0); k = sp['side'] + (4 if bare else 3); sd = r.choice([-1, 1]); leaves(main, .14, H * .93)
    for i in range(k):
        s = .035 + .84 * (i + r.uniform(0, .6)) / k; p, d = at(main, s); sd = -sd; L = H * (.5 - .34 * s) * r.uniform(.8, 1.2) * (1.0 if not dr else 1.15); a = np.radians(r.uniform(34, 58)) * sd; v = rot('z', a) @ d; v[2] += r.uniform(-.35, .35); P = shoot_(p, v, L, H * .005, 1); leaves(P, .12, L)
        for j in range(3):
            s2 = r.uniform(.25, .75); p2, d2 = at(P, s2); b = np.radians(r.uniform(30, 55)) * (1 if j % 2 else -1); v2 = rot('z', b) @ d2; v2[2] += r.uniform(-.3, .3); L2 = L * r.uniform(.3, .5); P2 = shoot_(p2, v2, L2, H * .003, 2); leaves(P2, .1, L2)
    return stems, lv
def ball(o, R, mat, sy=1.0, n=9):
    a = np.linspace(0, np.pi, n); b = np.linspace(0, 2 * np.pi, n * 2 - 1); N = np.dstack([np.outer(np.sin(a), np.cos(b)), np.outer(np.cos(a), np.ones_like(b)), np.outer(np.sin(a), np.sin(b))]).reshape(-1, 3); m = len(b); i = []
    for y in range(n - 1):
        for x in range(m - 1): q = y * m + x; i += [[q, q + 1, q + m], [q + 1, q + m + 1, q + m]]
    return soup(N * [R, R * sy, R] + np.asarray(o), N, np.tile([.5, .5], (len(N), 1)), np.array(i), mat)
def flat(col, r, w=64, leaf=0, var=.12):
    n = ndi.gaussian_filter(r.normal(0, 1, (w, w)), 2, mode='wrap'); n /= n.std(); c = np.clip(np.array(col)[None, None] * (1 + var * n[..., None]), 0, 1); return np.dstack([(enc(c) * 255).astype(np.uint8), np.full((w, w), 255, np.uint8)]), np.dstack([np.full((w, w, 2), 128, np.uint8), np.full((w, w), 200, np.uint8), np.full((w, w), int(leaf * 255), np.uint8)])
def leaf_mats(sp, r):
    out = []; bump = []
    for q, s in enumerate(sp['sk']):
        im = LIN[skins()[s]]; lum = im.mean(2); tgt = np.array(sp['col']) * r.uniform(.86, 1.16); hue = im / (im.mean((0, 1)) + 1e-6); det = np.clip(lum / ndi.gaussian_filter(lum, 60, mode='nearest'), .55, 1.9)[..., None]; c = tgt * (.35 * np.clip(hue, .4, 2.2) + .65) * det ** .9; c = c * (1 + .14 * r.normal() * np.array([1.2, .2, .3])); h = ndi.gaussian_filter(lum / lum.mean(), 1.5); gy, gx = np.gradient(h); N = np.clip(np.dstack([-gx, gy]) * 6, -.75, .75); H, W = h.shape; out.append((np.dstack([(enc(np.clip(c, 0, 1)) * 255).astype(np.uint8), np.full((H, W), 255, np.uint8)]), np.dstack([(N * 127.5 + 127.5).astype(np.uint8), np.full((H, W), 140, np.uint8), np.full((H, W), 255, np.uint8)])))
    return out
def cluster(name, seed, H, bare=False, fruit=False, W=None, sway=1.0):
    sp = S[name]; r = np.random.default_rng(seed); st, lv = twig(r, sp, H, bare); M = leaf_mats(sp, np.random.default_rng(len(name) * 7)) + [flat(sp['stem'], r)]; nm = len(sp['sk']); D = [tube(P, np.maximum(R, .0014 if bare else .001), 5, nm) for P, R in st]
    if not bare:
        base = [leaf_mesh(sp['k'], sp['L'], sp['W'], r.uniform(.05, .45), r.uniform(.05, .4), 22 if sp['k'] == 'oak' else 16, r.uniform(0, 6)) for _ in range(6)]
        for p, d, N, s in lv:
            v, n, uv, i = base[r.integers(6)]; x = np.cross(d, N); B = np.c_[x, d, N]; pet = sp['pet'] * s; q = p + d * pet; E = soup((v * s) @ B.T + q, n @ B.T, uv, i, int(r.integers(nm)), np.tile(np.r_[x, 1.], (len(v), 1))); D.append(E)
            if pet > .008: D.append(tube([p, q], .0008, 3, nm))
        if fruit and 'fruit' in sp:
            _, R, col, k = sp['fruit']; M.append(flat(col, r)); ends = [P for P, _ in st[1:]]
            hub = [ends[r.integers(len(ends))][-1] for _ in range(6)]
            for j in range(k): P = ends[r.integers(len(ends))]; o = P[len(P) // 2] + np.array([r.uniform(-.01, .01), -R * 1.3, r.uniform(.02, .06)]) if k < 40 else hub[j % 6] + r.normal(0, .02, 3) + [0, 0, .06]; D.append(ball(o, R * r.uniform(.85, 1.1), len(M) - 1, 1.25 if name != 'apple' else .95))
        if 'bloom' in sp and fruit:
            col, R, k = sp['bloom']; M.append(flat(col, r, leaf=.0)); ends = [P[-1] for P, _ in st[1:]]
            for j in range(k):
                o = ends[r.integers(len(ends))] + r.normal(0, .035, 3) + [0, 0, .05]
                for q in range(5): a = q / 5 * 2 * np.pi + r.uniform(0, .3); v, n, uv, i = leaf_mesh('oval', R * .62, R * .5, -.2, .1, 6); d = np.array([np.cos(a), np.sin(a), .35]); d /= np.linalg.norm(d); N = np.array([-d[0] * .3, -d[1] * .3, 1.]); N -= d * N.dot(d); N /= np.linalg.norm(N); B = np.c_[np.cross(d, N), d, N]; D.append(soup(v @ B.T + o, n @ B.T, uv, i, len(M) - 1))
    return M, np.concatenate(D)
def sheet(name, px=512, ss=3):
    """Лист 2×2: три ветки с листьями и одна голая."""
    sp = S[name]; H = sp['size']; t = []
    for j in range(4):
        M, D = cluster(name, 11 + j * 17 + len(name), H, bare=j == 3, fruit=j in (1, 2)); P = D['p'].reshape(-1, 3); h = H * 1.02; k = min(1, h * .485 / np.abs(P[:, 0]).max()); D['p'][:, 0::3] *= k; k = min(1, h * .985 / P[:, 1].max()); D['p'][:, 1::3] = np.maximum(D['p'][:, 1::3] * k, 0); t.append(shoot(name, M, D, [('c', (0, h / 2, 0), (1, 0, 0), (0, 1, 0), h / 2, h / 2, 9, px, px, ss)])['c'])
    return grid([[t[0], t[1]], [t[2], t[3]]], px, px)
if __name__ == '__main__':
    tool(); N = sys.argv[1:] or list(S)
    for n in N: im = sheet(n); np.save(f'{TMP}leaf_{n}.npy', im); preview(im, f'{TMP}leaf_{n}.png'); print(n, 'покрытие', [round(float((q[..., 3] > 127).mean()), 2) for q in (im[:512, :512], im[:512, 512:], im[512:, :512], im[512:, 512:])], flush=True)
