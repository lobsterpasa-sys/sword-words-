"""Мелочь под ногами и камни: папоротник, щавель, капуста, агава, грибы, виноград, тыквы, пни, валуны, кроны великанов."""
import sys; from grow import *; import leaves as lf, species as spc
PX = 128.
def tl(x, y, w, h): e = .75; return ((x * PX + e) / 1024, (y * PX + e) / 1024, ((x + w) * PX - e) / 1024, ((y + h) * PX - e) / 1024)
HB = dict(fern0=tl(0, 0, 1, 4), fern1=tl(1, 0, 1, 4), fern2=tl(2, 0, 1, 4), fern3=tl(3, 0, 1, 4), dock0=tl(4, 0, 1, 2), dock1=tl(5, 0, 1, 2), dock2=tl(6, 0, 1, 2), dock3=tl(7, 0, 1, 2), dand0=tl(4, 2, 1, 2), dand1=tl(5, 2, 1, 2), dand2=tl(6, 2, 1, 2), dand3=tl(7, 2, 1, 2), pad=tl(0, 4, 2, 2), cabbage=tl(2, 4, 2, 2), agave=tl(4, 4, 1, 4), grape=tl(5, 4, 1, 2), dfl0=tl(6, 4, 1, 1), dfl1=tl(7, 4, 1, 1), cfl0=tl(6, 5, 1, 1), cfl1=tl(7, 5, 1, 1), lily=tl(0, 6, 2, 2), big=tl(2, 6, 2, 2), puff=tl(5, 6, 1, 1), pink=tl(5, 7, 1, 1), sun=tl(6, 6, 2, 2))
# ---------- лист карточек «herb» ----------
def cut(name, alpha, box, turn, w, h, leaf=1, open_=7):
    """Вырезать лист из атласа скана: самое крупное пятно в рамке (в долях 400), повернуть остриём вверх."""
    d = f'{SRC}{name}/'; rgb = np.asarray(Image.open(glob.glob(d + 'textures/*diff_2k.jpg')[0]).convert('RGB')); S = rgb.shape[0]; al = np.asarray(Image.open(d + alpha).convert('L').resize((S, S))) if alpha else (rgb.max(2) > 40).astype(np.uint8) * 255; nr = np.asarray(Image.open(glob.glob(d + 'textures/*nor_gl_2k.jpg')[0]).convert('RGB').resize((S, S))); k = S / 400; x0, y0, x1, y1 = [int(np.clip(v * k, 0, S)) for v in box]; a = al[y0:y1, x0:x1] > 120
    o = ndi.binary_erosion(a, iterations=open_); lab, n = ndi.label(o); o = lab == 1 + np.argmax(ndi.sum(o, lab, range(1, n + 1))); o = ndi.binary_dilation(o, iterations=open_ + 2) & a; ys, xs = np.where(o); Y0, Y1, X0, X1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; c = rgb[y0:y1, x0:x1][Y0:Y1, X0:X1]; m = o[Y0:Y1, X0:X1]; q = nr[y0:y1, x0:x1][Y0:Y1, X0:X1].astype(np.float32) / 127.5 - 1; nx, ny = q[..., 0], q[..., 1]
    for _ in range(turn % 4): nx, ny = -ny, nx
    c, m, nx, ny = [np.rot90(v, turn) for v in (c, m, nx, ny)]; im = np.dstack([c, m * 255, np.clip(nx * 127.5 + 127.5, 0, 255), np.clip(ny * 127.5 + 127.5, 0, 255), 0 * m + 255, 0 * m + 255 * leaf]).astype(np.uint8); im = bleed(im); im = np.dstack([np.asarray(Image.fromarray(im[..., i].copy()).resize((w - 4, h - 4), Image.LANCZOS)) for i in range(8)]); out = np.zeros((h, w, 8), np.uint8); out[2:-2, 2:-2] = im; return bleed(out)
def gain(im, k): im = im.copy(); im[..., :3] = (enc(np.clip(LIN[im[..., :3]] * np.array(k), 0, 1)) * 255).astype(np.uint8); return im
def herb():
    r = np.random.default_rng(5); im = np.zeros((1024, 1024, 8), np.uint8)
    def put(n, t): x, y = int(HB[n][0] * 1024), int(HB[n][1] * 1024); im[y:y + t.shape[0], x:x + t.shape[1]] = t
    for i, b in enumerate([(32, 40, 98, 382), (124, 8, 186, 308), (286, 38, 338, 358), (212, 8, 266, 202)]): put(f'fern{i}', gain(cut('fern_02', 'alpha_main.png', b, 0, 128, 512, open_=2), (1.25, 1.35, 1.1)))
    for i, (b, t) in enumerate([((58, 193, 268, 314), -1), ((135, 303, 366, 399), -1), ((96, 0, 276, 118), -1), ((6, 46, 102, 236), 2)]): put(f'dock{i}', gain(cut('weed_plant_02', 'alpha_main.png', b, t, 128, 256, open_=14), (1.5, 1.55, 1.3)))
    for i, (b, t) in enumerate([((8, 86, 70, 372), 0), ((84, 70, 162, 316), 2), ((122, 312, 380, 396), -1), ((198, 258, 390, 338), 1)]): put(f'dand{i}', gain(cut('dandelion_01', 'alpha_main.png', b, t, 128, 256, open_=5), (1.25, 1.3, 1.2)))
    put('dfl0', cut('dandelion_01', 'alpha_main.png', (230, 5, 316, 99), 0, 128, 128, 0)); put('dfl1', cut('dandelion_01', 'alpha_main.png', (323, 5, 399, 99), 0, 128, 128, 0)); put('cfl0', cut('celandine_01', 'alpha_main.png', (26, 326, 78, 386), 0, 128, 128, 0, 4)); put('cfl1', cut('celandine_01', 'alpha_main.png', (111, 292, 164, 350), 0, 128, 128, 0, 4)); put('pink', cut('periwinkle_plant', None, (112, 95, 215, 198), 0, 128, 128, 0, 4))
    G = [lf.flat(np.array((.10, .19, .045)) * k, r, leaf=1, var=.12) for k in (.8, 1., 1.25)]
    def snap(M, D, hw, hh, w, h, c=(0, 0, 0)): return bleed(shoot('herb', M, np.concatenate(D), [('c', c, (1, 0, 0), (0, 1, 0), hw, hh, 9, w, h, 5)])['c'])
    def pet(kind, L, W, a, tilt, m, bend=0., fold=.12, z=0., n=8): v, nn, uv, ix = lf.leaf_mesh(kind, L, W, bend, fold, n); B = rot('z', a) @ rot('x', tilt); return soup(v @ B.T + [0, 0, z], nn @ B.T, uv, ix, m)
    # кувшинка: лист и цветок
    a = np.linspace(.12, 2 * np.pi - .12, 40); v = np.r_[[[0, 0, 0]], np.c_[np.sin(a), -np.cos(a), .03 * np.sin(a * 9)]] * .47; i = np.array([[0, k + 1, k + 2] for k in range(39)]); put('pad', snap([lf.flat((.085, .16, .05), r, leaf=1, var=.2)], [soup(v, np.tile([0, 0, 1.], (41, 1)), v[:, :2] + .5, i, 0)] + [lf.tube([[0, 0, .004], [np.sin(b) * .46, -np.cos(b) * .46, .004]], .0032, 4, 0) for b in np.linspace(.4, 5.9, 13)], .5, .5, 256, 256))
    put('lily', snap([lf.flat((.82, .80, .80), r, var=.05), lf.flat((.78, .55, .60), r, var=.06), lf.flat((.80, .52, .05), r)], [pet('oval', L, L * .42, j / n * 6.283 + ph, 1.0 - .22 * q, 1 if q == 0 else 0, -.25, .3, .02 * q) for q, (n, L, ph) in enumerate([(11, .46, 0), (9, .38, .3), (7, .27, .6)]) for j in range(n)] + [lf.ball(np.array([np.cos(b) * .045, np.sin(b) * .045, .16]), .02, 2, 1, 5) for b in np.linspace(0, 6.28, 12)], .26, .26, 256, 256))
    # капуста, широкий лист, агава
    put('cabbage', snap([lf.flat((.17, .27, .16), r, leaf=1, var=.10), lf.flat((.42, .50, .34), r, leaf=1)], [pet('round', .94, .92, 0, 0, 0, 0, .05, 0, 26)] + [lf.tube([[0, .02, .02], [0, .45, .02], [0, .86, .015]], [.03, .016, .004], 5, 1)] + [lf.tube([[0, y, .018], [s * .16, y + .13, .016], [s * .32 * (1.1 - y), y + .2, .012]], [.011, .007, .003], 4, 1) for y in (.16, .3, .44, .58) for s in (-1, 1)], .5, .5, 256, 256, (0, .47, 0)))
    put('big', snap([lf.flat((.10, .19, .045), r, leaf=1, var=.16), lf.flat((.2, .28, .1), r, leaf=1)], [pet('linden', .94, .98, 0, 0, 0, 0, .04, 0, 24)] + [lf.tube([[0, .02, .02], [0, .86, .015]], [.014, .003], 4, 1)] + [lf.tube([[0, y, .018], [s * .3 * (1.15 - y), y + .2, .012]], [.007, .002], 4, 1) for y in (.08, .2, .34, .5) for s in (-1, 1)], .5, .5, 256, 256, (0, .47, 0)))
    put('agave', snap([lf.flat((.17, .25, .17), r, leaf=1, var=.12), lf.flat((.42, .40, .2), r, leaf=1)], [soup(*(lambda v: (v[0], v[1], v[2], v[3]))(lf.leaf_mesh('long', .98, .21, 0, .1, 22)), 0)] + [soup(*(lambda v: (v[0] - [0, 0, .002], v[1], v[2], v[3]))(lf.leaf_mesh('long', 1.0, .232, 0, .1, 22)), 1)], .125, .5, 128, 512, (0, .5, 0)))
    put('grape', snap([lf.flat((.052, .024, .075), r, var=.3), lf.flat((.10, .05, .12), r, var=.3), lf.flat((.12, .17, .05), r)], [lf.ball(np.array([r.uniform(-1, 1) * .20 * np.sqrt(max(.02, y)), -.42 + y * .8, r.uniform(-.1, .1)]), .058, int(r.integers(2)), 1.1, 7) for y in np.linspace(.03, .95, 60)] + [lf.tube([[0, .3, 0], [.02, .49, 0]], .012, 5, 2)], .25, .5, 128, 256))
    put('puff', snap([lf.flat((.80, .78, .72), r, var=.06), lf.flat((.16, .10, .05), r)], [lf.ball(np.array([np.cos(b) * .2, np.sin(b) * .2 + .05, .05]), .22, 0, 1, 9) for b in np.linspace(0, 6.28, 6)] + [pet('oval', .34, .16, b, .9, 1) for b in (2.2, 3.1, 4.1)], .5, .5, 128, 128))
    put('sun', snap([lf.flat((.80, .47, .015), r, var=.12), lf.flat((.62, .33, .01), r, var=.12), lf.flat((.055, .032, .016), r, var=.3), lf.flat((.12, .08, .02), r, var=.3)], [pet('long', .46, .13, j / 21 * 6.283 + ph, .05, q, 0, .15, .01 * q, 8) for q, ph in ((1, 0), (0, .15)) for j in range(21)] + [lf.ball(np.array([np.cos(j * 2.4), np.sin(j * 2.4), 0]) * .235 * np.sqrt(j / 260) + [0, 0, .02], .0135, 3 if j > 170 else 2, 1, 4) for j in range(260)], .5, .5, 256, 256))
    return im
# ---------- «mush»: краска для грибов, тыкв и стволиков ----------
MU = dict(red=(0, 0, .5, .25), brown=(.5, 0, 1, .25), stem=(0, .25, .5, .5), orange=(.5, .25, 1, .5), pumpkin=(0, .5, .5, .75), melon=(.5, .5, 1, .75), green=(0, .75, .5, 1), wood=(.5, .75, 1, 1))
def mush():
    r = np.random.default_rng(9); S = 1024; im = np.zeros((S, S, 8), np.float32); im[..., 3] = 128; im[..., 4:6] = 127; im[..., 6] = 140; im[..., 7] = 255; f = lambda h, w, sy, sx: (lambda n: n / (n.std() + 1e-9))(ndi.gaussian_filter(r.normal(0, 1, (h, w)), (sy, sx), mode='wrap'))
    def fill(n, col, var=(.10, 20, 20), rough=140): x0, y0, x1, y1 = [int(v * S) for v in MU[n]]; h, w = y1 - y0, x1 - x0; c = np.array(col)[None, None] * (1 + var[0] * f(h, w, var[1], var[2])[..., None]); im[y0:y1, x0:x1, :3] = enc(np.clip(c, 0, 1)) * 255; im[y0:y1, x0:x1, 6] = rough; return y0, y1, x0, x1
    y0, y1, x0, x1 = fill('red', (.52, .035, .012), (.14, 30, 12), 95); X, Y = np.meshgrid(np.arange(x1 - x0), np.arange(y1 - y0)); d = np.zeros(X.shape)
    for _ in range(46): a, b, q = r.uniform(0, x1 - x0), r.uniform(20, 236), r.uniform(6, 17); d = np.maximum(d, np.clip(1.4 - np.hypot((X - a) / 1.9, Y - b) / q + .12 * f(*X.shape, 3, 3), 0, 1))
    c = LIN[im[y0:y1, x0:x1, :3].astype(np.uint8)]; im[y0:y1, x0:x1, :3] = enc(c * (1 - d[..., None]) + np.array([.78, .74, .62]) * d[..., None]) * 255; im[y0:y1, x0:x1, 6] = 95 + 110 * d
    fill('brown', (.20, .095, .035), (.16, 30, 8), 120); fill('stem', (.60, .53, .40), (.08, 40, 4), 200); fill('orange', (.62, .30, .035), (.12, 50, 5), 170); y0, y1, x0, x1 = fill('pumpkin', (.62, .23, .018), (.09, 40, 10), 120); t = np.linspace(0, 1, x1 - x0); im[y0:y1, x0:x1, :3] *= (1 - .22 * np.abs(np.cos(t * np.pi * 10)) ** 10)[None, :, None]
    y0, y1, x0, x1 = fill('melon', (.12, .20, .045), (.12, 30, 20), 110); s = .5 + .5 * np.sin(t[None] * np.pi * 20 + .7 * f(256, 512, 14, 6)); im[y0:y1, x0:x1, :3] *= (.62 + .75 * s ** 2)[..., None]; fill('green', (.13, .20, .05), (.14, 60, 3), 170); fill('wood', (.20, .14, .085), (.22, 70, 2), 220); return np.clip(im, 0, 255).astype(np.uint8)
def scan_layer(name, crop=(0, 0, 1, 1), gain_=1.):
    d = f'{SRC}{name}/textures/'; g = lambda k: Image.open(glob.glob(d + k)[0]).convert('RGB'); o = []
    for k in ('*diff_2k.jpg', '*nor_gl_2k.jpg', '*arm_2k.jpg' if glob.glob(d + '*arm_2k.jpg') else '*rough_2k.jpg'):
        im = g(k)
        if 'rough' in k: im = Image.merge('RGB', [Image.new('L', im.size, 255), im.convert('L'), Image.new('L', im.size, 0)])
        w, h = im.size; o.append(np.asarray(im.crop((int(crop[0] * w), int(crop[1] * h), int(crop[2] * w), int(crop[3] * h))).resize((1024, 1024), Image.LANCZOS)))
    a, n, m = o; return np.dstack([(enc(np.clip(LIN[a] * gain_, 0, 1)) * 255).astype(np.uint8), np.full(a.shape[:2], 128, np.uint8), n[..., 0], n[..., 1], m[..., 1], m[..., 0]])
# ---------- сборка моделей ----------
def pack3(L, H, R, tr=0., k=1.):
    """L — [(кора, листва)] ×3 (сетки Mesh или готовые)."""
    L = [(a.done() if isinstance(a, Mesh) else a, b.done() if isinstance(b, Mesh) else b) for a, b in L]
    if L[0][1] is not None: shade([m for p in L for m in p], L[0][1], H, k)
    return dict(H=H, R=R, tr=tr, lod=L)
def lathe(M, o, prof, sides, layer, tile, tilt=(0, 0), rib=0., phase=.5):
    """Тело вращения: prof — [(радиус, высота)] снизу вверх."""
    P = np.array(prof, float); m = len(P); a = np.arange(sides + 1) / sides * 2 * np.pi; g = np.gradient(P, axis=0); nr = np.c_[g[:, 1], -g[:, 0]]; nr /= np.linalg.norm(nr, axis=1, keepdims=True) + 1e-9; q = 1 - rib * (.5 + .5 * np.cos(a * (sides // 2))); V = np.stack([np.cos(a)[None] * P[:, :1] * q[None], np.tile(P[:, 1:], (1, sides + 1)), np.sin(a)[None] * P[:, :1] * q[None]], -1).reshape(-1, 3); N = np.stack([np.cos(a)[None] * nr[:, :1], np.tile(nr[:, 1:], (1, sides + 1)), np.sin(a)[None] * nr[:, :1]], -1).reshape(-1, 3); T = np.tile(np.stack([-np.sin(a), 0 * a, np.cos(a), 0 * a + 1], -1)[None], (m, 1, 1)).reshape(-1, 4); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; l /= l[-1]
    uv = np.stack([np.tile((tile[0] + .01 + (tile[2] - tile[0] - .02) * a / (2 * np.pi))[None], (m, 1)), np.tile((tile[3] - .008 - (tile[3] - tile[1] - .016) * l)[:, None], (1, sides + 1))], -1).reshape(-1, 2); uv[:, 1] = -uv[:, 1] if False else uv[:, 1]; B = rot('x', tilt[0]) @ rot('z', tilt[1]); I = []; k = sides + 1
    for j in range(m - 1):
        for e in range(sides): b = j * k + e; I += [[b, b + k, b + 1], [b + 1, b + k, b + k + 1]]
    ao = np.clip(.45 + .55 * (V[:, 1] - V[:, 1].min()) / (np.ptp(V[:, 1]) * .5 + 1e-6), 0, 1); T[:, :3] = T[:, :3] @ B.T; M.add(V @ B.T + o, N @ B.T, T, uv, np.c_[ao, 0 * ao + phase, 0 * ao, 0 * ao + .5], I, layer)
LH = lambda: spc.L['herb']; BM = lambda: spc.B['mush']
def fern(sp, seed, H):
    L = []; Rc = H * 1.15
    for l in range(3):
        r = np.random.default_rng(seed); M = Mesh(); n = (13, 9, 6)[l]
        for j in range(n): q = r.uniform(0, 1, 6); a = j * 2.4 + q[0] * .5; s = j / n; e = 1.22 - .72 * s + .15 * (q[1] - .5); d = np.array([np.cos(a), 0, np.sin(a)]); v = d * np.cos(e) + [0, np.sin(e), 0]; ln = H * 1.55 * (.72 + .4 * q[2]); card(M, d * .03, v, np.array([0, 1., 0]) * np.cos(e) - d * np.sin(e), ln * (.24, .26, .34)[l], ln, HB[f'fern{int(q[3] * 4)}'], LH(), q[4], .5, q[5], (5, 3, 2)[l], .34 + .16 * q[1], None, vee=.22 if l < 2 else 0)
        L.append((None, M))
    return pack3(L, H, Rc, 0, 1.4)
def rosette(tiles, n, ln, w, e0, e1, bend, vee=.25, extra=None):
    def f(sp, seed, H):
        L = []
        for l in range(3):
            r = np.random.default_rng(seed); M = Mesh(); W = Mesh(); k = (n, max(4, n * 2 // 3), max(3, n // 2))[l]
            for j in range(k): q = r.uniform(0, 1, 6); a = j * 2.4 + q[0] * .4; s = j / k; e = e0 + (e1 - e0) * s + .2 * (q[1] - .5); d = np.array([np.cos(a), 0, np.sin(a)]); v = d * np.cos(e) + [0, np.sin(e), 0]; h = ln * H * (.75 + .4 * q[2]) * (.75 + .25 * s); card(M, d * .02 * H + [0, -.01, 0], v, np.array([0, 1., 0]) * np.cos(e) - d * np.sin(e), h * w * (1, 1.1, 1.35)[l], h, HB[tiles[int(q[3] * len(tiles))]], LH(), q[4], .4, q[5], (4, 2, 1)[l], bend(s) if callable(bend) else bend, None, vee=vee if l < 2 else 0)
            if extra: extra(M, W, r, H, l)
            L.append((W, M))
        return pack3(L, H, ln * H, 0, 1.2)
    return f
def stems(tile, n, hh, size, col='green'):
    """Стебельки с цветками."""
    def f(M, W, r, H, l):
        for j in range(n if l < 2 else max(1, n // 2)):
            q = r.uniform(0, 1, 5); a = q[0] * 6.28; o = np.array([np.cos(a), 0, np.sin(a)]) * .1 * H; t = o * 2.4 + [0, H * hh * (.75 + .3 * q[1]), 0]
            if l < 2: limb(W, [o, (o + t) / 2 + [0, .03 * H, 0], t], [.004 * (H / .3) ** .5] * 3, 3, BM(), (1, 1), q[2], (.2, .8)); u = MU[col]; W.uv[-1] = np.c_[u[0] + .05 + .3 * (W.uv[-1][:, 0] % 1), u[1] + .03 + .18 * (W.uv[-1][:, 1] % 1)]
            nn = unit(np.array([q[3] - .5, .8, q[4] - .5])); x = unit(np.cross(nn, [0, 0, 1.])); card(M, t - x * size * .5, x, nn, size, size, HB[tile], LH(), q[2], .8, q[3], 1, 0., None)
            if l == 0: card(M, t - [0, size * .5, 0], [0, 1, 0], [np.cos(a), .2, np.sin(a)], size * .9, size * .9, HB[tile], LH(), q[2], .8, q[3], 1, 0., None)
    return f
def star(layer, tile, w, h, n=3, off=.12, seg=2):
    """Куст из скрещённых карточек."""
    def f(sp, seed, H):
        L = []
        for l in range(3):
            r = np.random.default_rng(seed); M = Mesh(); k = (n + 1, n, 2)[l]
            for j in range(k): q = r.uniform(-1, 1, 6); a = j / k * np.pi + q[0] * .25; d = np.array([np.cos(a), 0, np.sin(a)]); s = 1 + .12 * q[1]; t = tile[j % len(tile)]; card(M, np.array([q[2], 0, q[3]]) * off * w + [0, -.02 * h, 0], np.array([0, 1., 0]) + d * .1 * q[4], np.cross(d, [0, 1., 0]), w * s, h * s, t, spc.L[layer], abs(q[4]), .75, abs(q[5]), (seg, 1, 1)[l], .08 * q[5], None, .5)
            L.append((None, M))
        return pack3(L, H, w * .5, 0, .6)
    return f
F4 = lambda x, y: ((x + .004) / 4, (y + .004) / 4, (x + .996) / 4, (y + .996) / 4); FI = {'poppy': (0, 0), 'corn': (1, 0), 'daisy': (2, 0), 'butter': (3, 0), 'clover': (0, 1), 'bell': (1, 1), 'mallow': (2, 1), 'yarrow': (3, 1), 'tansy': (0, 2), 'lupin': (1, 2), 'lavender': (2, 2), 'heather': (3, 2), 'foxglove': (0, 3), 'daisy2': (1, 3), 'butter2': (2, 3), 'poppy2': (3, 3)}
def posy(*names): return star('flowers', [F4(*FI[n]) for n in names], .46, .46, 3, .3)
def cabbage(sp, seed, H): return rosette(['cabbage'], 17, .95, .95, 1.45, .18, lambda s: -.42 + .62 * s, .3)(sp, seed, H)
def lily(sp, seed, H):
    L = []
    for l in range(3):
        r = np.random.default_rng(seed); M = Mesh()
        for j in range((6, 5, 4)[l]): q = r.uniform(0, 1, 5); a = j * 2.4; d = np.array([np.cos(a), 0, np.sin(a)]); s = .34 + .16 * q[0]; x = unit(np.array([q[1] - .5, 0, q[2] - .5])); card(M, d * (.12 + .4 * q[3]) + [0, .012 + .004 * j, 0] - x * s * .5, x, [0, 1, 0], s, s, HB['pad'], LH(), 0, 0, q[4], 1, 0, None)
        o = np.array([.1, .05, .05])
        for a in ((0, .9, 1.8) if l < 2 else (0,)): x = np.array([np.cos(a), .35, np.sin(a)]); card(M, o - unit(x) * .11, x, [-np.sin(a) * .4, 1, np.cos(a) * .4], .22, .22, HB['lily'], LH(), 0, 0, .5, 1, -.12, None)
        L.append((None, M))
    return pack3(L, H, .6, 0, .2)
def brush(sp, seed, H):
    """Куча хвороста: сухие ветки с сучками, брошенные крест-накрест."""
    L = []; bk = spc.B['bark_brown_02']
    for l in range(3):
        r = np.random.default_rng(seed); W = Mesh(); n = (17, 13, 7)[l]
        for j in range(n):
            q = r.uniform(0, 1, 12); a = q[0] * np.pi; d = np.array([np.cos(a), 0, np.sin(a)]); s = .34 + .34 * q[1]; o = np.array([(q[2] - .5) * .3, .02 + H * .8 * (j / n) * (.5 + .5 * q[3]), (q[4] - .5) * .3]); u = np.array([0, 1., 0]); w = np.cross(d, u); R = .007 + .011 * q[5] ** 2; T = [o + d * s * (k - .5) * 2 * .5 + w * .035 * np.sin(k * 5 + q[6] * 6) + u * (.02 * np.sin(k * 7 + q[7] * 6) + (.05 * (k - .5) * (q[8] - .5))) for k in (0, .3, .6, 1)]
            limb(W, T, [R, R * .9, R * .75, R * .4], (6, 4, 3)[l], bk, (.4, 1.), q[9], (0, .05))
            if l < 2 and q[10] > .3:
                for k in (1, 2): e = d * .5 + w * (1 if q[11] > .5 else -1) * .8 + u * .3; limb(W, [T[k], T[k] + e * (.05 + .07 * q[1])], [R * .55, R * .25], (4, 3)[l], bk, (.4, 1.), q[9], (0, .05))
        L.append((W, None))
    return pack3(L, H, .4, 0, .8)
def mushroom(sp, seed, H):
    cap, k = sp['cap'], sp.get('n', 6); L = []
    for l in range(3):
        r = np.random.default_rng(seed); W = Mesh()
        for j in range((k, k, max(2, k // 2))[l]):
            q = r.uniform(0, 1, 6); a = j * 2.4; o = np.array([np.cos(a), 0, np.sin(a)]) * .16 * np.sqrt(j / k) * (H / .16); h = H * (.45 + .55 * q[0]); R = h * sp['w'] * (.8 + .3 * q[1]); t = ((q[2] - .5) * .4, (q[3] - .5) * .4); s = (9, 6, 4)[l]; lathe(W, o - [0, .02, 0], [(R * .34, 0), (R * .24, h * .4), (R * .2, h * .92)], max(4, s - 2), BM(), MU['stem'], t); top = o + (rot('x', t[0]) @ rot('z', t[1]) @ np.array([0, h * .86, 0])); lathe(W, top, [(R * .22, -.02 * h), (R * .98, h * (.0 if sp.get('up') else -.03)), (R, h * .06), (R * .86, h * .2), (R * .5, h * .31), (0.001, h * .35)] if l < 2 else [(R * .9, 0), (R * .8, h * .18), (.001, h * .33)], s, BM(), MU[cap], t)
        L.append((W, None))
    return pack3(L, H, .22 * H / .16)
def gourd(sp, seed, H):
    """Тыквы и дыни: плети, листья, плоды."""
    base = rosette(['big'], 15, 1.55, .9, 1.05, .35, .3, .2); o = base(sp, seed, H); L = []
    for l in range(3):
        r = np.random.default_rng(seed + 1); W = Mesh()
        for j in range(2 if l < 2 else 1): a = 1.2 + j * 2.7; R = .2 + .07 * r.uniform(); y = .8 if sp['fruit'] == 'pumpkin' else .95; lathe(W, np.array([np.cos(a) * .55, -.02, np.sin(a) * .55]), [(.02, 0), (R * .75, .03 * y), (R, R * .75 * y), (R * .8, R * 1.4 * y), (R * .3, R * 1.62 * y), (.02, R * 1.52 * y)], (14, 10, 6)[l], BM(), MU[sp['fruit']], (.1, .1), .09 if sp['fruit'] == 'pumpkin' else 0)
        L.append((W, o['lod'][l][1]))
    return pack3(L, H, .8, 0, 1.)
def sunflower(sp, seed, H):
    L = []
    for l in range(3):
        r = np.random.default_rng(seed); W, M = Mesh(), Mesh(); q = r.uniform(-1, 1, 4); t = np.array([q[0] * .08, H * .93, q[1] * .08]); limb(W, [[0, -.05, 0], [q[2] * .03, H * .5, 0], t], [.02, .016, .011], (6, 4, 3)[l], BM(), (1, 1), .5, (0, .7)); u = MU['green']; W.uv[-1] = np.c_[u[0] + .02 + .45 * (W.uv[-1][:, 0] % 1), u[1] + .02 + .2 * (W.uv[-1][:, 1] % 1)]
        for j in range((9, 7, 4)[l]): p = r.uniform(0, 1, 4); a = j * 2.4; d = np.array([np.cos(a), 0, np.sin(a)]); s = .2 + .62 * j / 9; e = .55 - .5 * p[0]; v = d * np.cos(e) + [0, np.sin(e), 0]; h = .34 * (1.1 - .45 * s); card(M, np.array([t[0] * s, H * s, t[2] * s]) + d * .04, v, np.array([0, 1., 0]) * np.cos(e) - d * np.sin(e), h * .85, h, HB['big'], LH(), p[1], .6, p[2], (2, 1, 1)[l], .5, None, vee=.2 if l < 2 else 0)
        f = unit(np.array([.2, .35, 1.])); x = unit(np.cross([0, 1, 0], f)); u = np.cross(f, x); s = .34; card(M, t + f * .03 - u * s * .5, u, f, s, s, HB['sun'], LH(), .5, .8, .5, 2, .12, None); card(M, t + f * .01 - u * s * .42, u, -f, s * .8, s * .8, HB['big'], LH(), .5, .8, .5, 1, 0, None); L.append((W, M))
    return pack3(L, H, .35, 0, .5)
def near(m, p, r):
    """Точка у ближайшего листа: ягода висит на ветке, а не в воздухе."""
    c = m['v'][m['i']].mean(1); q = (m['uv'][m['i']].mean(1) * 2) % 1; c = c[(q[:, 1] > .2) & (q[:, 1] < .72)]; return c[np.argmin(((c - p) ** 2).sum(1))] * [1.05, 1, 1.05] + r.normal(0, .016, 3)
def shrub(leaf, bloom=None, nb=0, size=.12):
    def f(sp, seed, H):
        o = bush(dict(sp, leaf=spc.L[leaf], tiles=sp.get('tiles', (0, 1, 2)), R=sp.get('R', .5)), seed, H, sp.get('cards', (60, 26, 12))); L = []
        for l in range(3):
            w, lv = o['lod'][l]; M = Mesh(); r = np.random.default_rng(seed + 3); L.append((w, lv))
        if bloom: # цветы и плоды — отдельные карточки того же листа невозможны (другой слой), поэтому кладём их в «кору»
            for l in range(3):
                W = Mesh(); r = np.random.default_rng(seed + 3)
                for j in range(nb if l < 2 else nb // 2): d = unit(np.abs(r.normal(0, 1, 3)) * [r.choice([-1, 1]), 1, r.choice([-1, 1])]); p = d * np.array([o['R'], H, o['R']]) * sp.get('out', .95); P = [near(L[l][1], p, r) + [size * .55 * np.cos(g * 2.1), -size * .3 * (g % 2), size * .55 * np.sin(g * 2.1)] for g in range(3 if l < 2 else 1)] if sp.get('nowood') else [p]; [lathe(W, e, [(.001, -size * .5), (size * .4, -size * .3), (size * .5, 0), (size * .38, size * .33), (.001, size * .5)] if l < 1 and sp.get('nowood') else [(.001, -size * .5), (size * .5, 0), (.001, size * .5)], (6, 5, 4)[l], BM(), MU[bloom]) for e in P]
                w = W.done(); a = L[l][0]
                L[l] = (w if a is None or sp.get('nowood') else a, L[l][1])
        return pack3(L, H, o['R'], 0, .9)
    return f
def vine(sp, seed, H):
    """Куст винограда на кольях: ряд вдоль X, шаг 1,44 м."""
    L = []
    for l in range(3):
        r = np.random.default_rng(seed); W, M = Mesh(), Mesh(); bk = spc.B['bark_brown_02']; limb(W, [[0, -.2, 0], [0, H, 0]], [.028, .024], (5, 4, 3)[l], bk, (.5, .8), .5, (0, 0))
        if l < 2: limb(W, [[.05, -.05, .03], [.1, .25, -.02], [.06, .5, .03], [.12, .74, 0]], [.04, .034, .03, .024], (6, 4)[l], bk, (.4, .5), .5, (0, .1)); limb(W, [[.1, .72, 0], [.4, .86, .02], [.72, .84, 0]], [.02, .014, .008], (5, 3)[l], bk, (.3, .5), .5, (0, .1)); limb(W, [[.1, .72, 0], [-.3, .87, .02], [-.7, .84, 0]], [.02, .014, .008], (5, 3)[l], bk, (.3, .5), .5, (0, .1)); limb(W, [[-.72, 1.18, 0], [.72, 1.18, 0]], [.006, .006], 3, bk, (.3, .5), .5, (0, 0))
        n = (40, 17, 7)[l]; s = (.42, .58, .95)[l]
        for j in range(n): q = r.uniform(0, 1, 8); sd = 1 if j % 2 else -1; p = np.array([(j + q[0]) / n * 1.5 - .75, .72 + .72 * q[1], sd * (.05 + .16 * q[2])]); v = unit([(q[3] - .5) * 1.2, .15 - .9 * q[4], sd * .7]); card(M, p, v, unit([0, .8, sd * 1.] + (q[5:8] - .5)), s, s, T4[int(q[6] * 3)], spc.L['maple'], q[7], .5, q[5], (2, 1, 1)[l], .2, (np.array([0, 1., 0]), np.array([.9, .6, .4])), .4)
        L.append((W, M))
    if sp.get('grape', 1):
        for l in range(2):
            r = np.random.default_rng(seed + 5); W = L[l][0]
            for j in range(9): x = (j + r.uniform()) / 9 * 1.35 - .67; z = r.choice([-1, 1]) * r.uniform(.12, .2); lathe(W, np.array([x, .66 + .12 * r.uniform(), z]), [(.004, 0), (.028, .05), (.045, .11), (.03, .17), (.004, .19)], (6, 4)[l], BM(), MU['grape'])
    return pack3(L, H, .8, 0, .8)
MU['grape'] = (.02, .78, .1, .82); MU['berry'] = (.4161, .1456, .4746, .2041)
def scan(sp, seed, H):
    """Камень, пень, бревно — упрощённый скан."""
    sys.path.insert(0, os.environ.get('PYLIB', '/tmp/claude-0/s/323454360537/scratchpad/ph/pylib')); import meshoptimizer as mo, ctypes as ct; from meshoptimizer import _loader; Z, FP, UP = ct.c_size_t, ct.POINTER(ct.c_float), ct.POINTER(ct.c_uint); lib_ = _loader.lib; one = 1.; lib_.meshopt_simplifyWithAttributes.argtypes = [UP, UP, Z, FP, Z, Z, FP, Z, FP, Z, ct.POINTER(ct.c_ubyte), Z, ct.c_float, ct.c_uint, FP]; lib_.meshopt_simplifyWithAttributes.restype = Z; lib_.meshopt_simplify.argtypes = [UP, UP, Z, FP, Z, Z, Z, ct.c_float, ct.c_uint, FP]; lib_.meshopt_simplify.restype = Z
    D = np.concatenate([d for k, d in Gltf(sp['file']).tris() if sp['node'] in k]); p = D['p'].reshape(-1, 3); n = D['n'].reshape(-1, 3); u = D['uv'].reshape(-1, 2); t = D['t'].reshape(-1, 4); c = sp.get('crop', (0, 0, 1, 1)); u = (u - [c[0], c[1]]) / [c[2] - c[0], c[3] - c[1]]; lo, hi = np.percentile(p, .3, 0), np.percentile(p, 99.7, 0); s = H / ((hi[1] - lo[1]) * (1 - sp.get('sink', .2))); q = np.r_[(lo[0] + hi[0]) / 2, lo[1] + (hi[1] - lo[1]) * sp.get('sink', .2), (lo[2] + hi[2]) / 2]; p = (p - q) * s
    key = np.unique(np.round(np.c_[p * 4000, u * 8000]).astype(np.int64), axis=0, return_index=True, return_inverse=True); v = key[1]; I = key[2].reshape(-1).astype(np.uint32); P, N, U, T_ = p[v].astype(np.float32), n[v].astype(np.float32), u[v].astype(np.float32), t[v].astype(np.float32); A = np.c_[N * .5, U * 6.].astype(np.float32); L = []; R = float(np.percentile(np.hypot(P[:, 0], P[:, 2]), 98))
    for tgt in sp['tris']:
        o = np.zeros(len(I), np.uint32); k = mo.simplify_with_attributes(o, I, P, A, np.ones(5, np.float32) * .35, target_index_count=tgt * 3, target_error=one)
        if k > tgt * 3 * 1.5: k = mo.simplify(o, I, P, target_index_count=tgt * 3, target_error=one)
        if k < tgt * 1.5: k = mo.simplify(o, I, P, target_index_count=tgt * 3, target_error=.12)
        J = o[:k].reshape(-1, 3); w, J = np.unique(J, return_inverse=True); J = J.reshape(-1, 3); PP = P[w]; e = PP[J]; g = np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]); J = J[(g * N[w][J].sum(1)).sum(1) > -1e9]; ao = np.clip(.35 + .65 * (PP[:, 1] / (.35 * H) + .15), 0, 1); ms = np.full(len(w), .5 - .5 * sp.get('moss', .35)); L.append((dict(v=PP.astype(float), n=unit(N[w].astype(float)), t=T_[w].astype(float), uv=U[w].astype(float), c=np.c_[ao, 0 * ao + .5, 0 * ao, ms], i=J.astype(np.int64), l=np.full(len(w), spc.B[sp['bark']])), None))
    return dict(H=H, R=R, tr=R * .72 if sp.get('hard', 1) else 0., lod=L)
# ---------- великаны Тирнвальда: ствол до развилки строит город, здесь — ветви и крона ----------
def giant(sp, seed, H):
    r = np.random.default_rng(seed); y0 = H * sp['fork']; y1 = H * sp['clear']; Rc = sp['R'] * H; n = 9; t = np.linspace(0, 1, n); top = H * .74; ph = r.uniform(0, 6.28, 2); trunk = np.c_[.012 * H * np.sin(t * 4 + ph[0]) * t, y0 + (top - y0) * t, .012 * H * np.sin(t * 4 + ph[1]) * t]; f = sp['shape']; D = H * .024; pts = crown_pts(r, lambda s: f(s) * Rc, y1, H, 2600, .5); P, par = colonize(r, trunk, pts, D, D * 9, D * 2.3, (0, .02, 0), .16); R = radii(par, .02, 2.25, sp['r'] * H, n); P = relax(P, par, .4, 2, n // 3); W = [wood(P, par, R, dict(sp, rmin=.03, moss=0, flare=0), np.random.default_rng(seed), 0, H, l) for l in range(3)]
    nn = len(P); ch = np.bincount(par[par >= 0], minlength=nn); thin = np.where((R < .075 * (H / 38) ** .6) & (np.arange(nn) > n))[0]; q = P[thin]; dd = unit(P[thin] - P[par[thin]]); ctr = (np.array([0, y1 * .6 + H * .4, 0]), np.array([Rc, (H - y1) * .6, Rc])); N0 = sp['cards']; o = pick(q, np.where(ch[thin] == 0, 1.2, 1.), min(N0[0], len(q)), r); rr = r.uniform(0, 1, (len(o), 8)); LV = []
    for l in range(3):
        M = Mesh(); m = min(N0[l], len(o)); s = sp['card'] * (1, 1.45, 2.3)[l]
        for j in range(m):
            p = q[o[j]]; a = rr[j]; out = unit((p - ctr[0]) / ctr[1]); d = unit(dd[o[j]] * .7 + out * .7 + [0, .2, 0] + (a[:3] - .5) * .9); N = unit(out * .55 + [0, .8, 0] + (a[3:6] - .5) * 1.5); sz = s * (.8 + .42 * a[7]); b = p - d * sz * (.32, .42, .5)[l]; card(M, b, d, N, sz, sz, T4[int(a[6] * 3)], sp['leaf'], a[0], .5 * np.hypot(p[0], p[2]) / Rc, a[5], (2, 1, 1)[l], .16, ctr, .55)
            if l == 0: card(M, b, unit(d + (a[2:5] - .5) * .5), np.cross(d, N) + N * .25, sz * .95, sz, T4[int(a[1] * 3)], sp['leaf'], a[0], .5 * np.hypot(p[0], p[2]) / Rc, a[4], 2, .16, ctr, .55)
        LV.append(M.done())
    shade(W + LV, LV[0], H, .9); return dict(H=H, R=float(np.percentile(np.hypot(LV[0]['v'][:, 0], LV[0]['v'][:, 2]), 97)), tr=0., lod=list(zip(W, LV)))
BUILD = {}
if __name__ == '__main__':
    tool(); a = sys.argv[1:] or ['herb', 'layers']
    if 'herb' in a: im = herb(); np.save(TMP + 'leaf_herb.npy', im); preview(im, TMP + 'leaf_herb.png')
    if 'layers' in a: L = [mush(), scan_layer('rock_moss_set_01', (0, 0, 1, .67), 1.25), scan_layer('rock_moss_set_02', (0, 0, 1, 1), 1.1), scan_layer('boulder_01'), scan_layer('rock_07'), scan_layer('tree_stump_01', gain_=1.15), scan_layer('dead_tree_trunk', gain_=1.7)]; np.save(TMP + 'bark2.npy', np.stack(L)); Image.fromarray(np.concatenate([l[::2, ::2, :3] for l in L], 1)).save(TMP + 'bark2.png')
