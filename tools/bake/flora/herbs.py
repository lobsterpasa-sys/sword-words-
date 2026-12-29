"""Трава, цветы, папоротник, камыш, хлеба: карточки для лугов и полей."""
import sys; from lib import *; import leaves as lf
def toon(im, lum=.21, sat=.6, con=.72):
    """Средний цвет листа — серый, чтобы трава брала оттенок земли; рисунок и лёгкий разброс оттенков остаются."""
    m = im[..., 7] > 100; c = LIN[im[..., :3]]; a = im[..., 3] > 100; q = c[m & a]; mean = q.mean(0); L = c.mean(2); h = c / (L[..., None] + 1e-4) / (mean / mean.mean()); h = 1 + (np.clip(h, .3, 1.8) - 1) * sat; l = (np.clip(L / q.mean(1).mean(), .02, 6)) ** con; l = l / l[m & a].mean() * lum; im = im.copy(); im[..., :3] = np.where(m[..., None], enc(np.clip(h * l[..., None], 0, 1)) * 255, im[..., :3]).astype(np.uint8); return im
def tufts(name, dry=False):
    g = Gltf(name); M = g.mats(lambda n: 1.)
    if dry:
        p = glob.glob(g.d + '/dry_*.jpg')
        if p: a, b = M[0]; M[0] = (np.dstack([np.asarray(Image.open(p[0]).convert('RGB').resize(a.shape[1::-1])), a[..., 3]]), b)
    L = {}
    for n, d in g.tris(): L.setdefault(n, []).append(d)
    return M, {k: np.concatenate(v) for k, v in L.items()}
def strip(M, T, r, W, H, items, px=(512, 256), tint=True):
    """items: [(образец имени, сколько, размер от, до)]"""
    D = []
    for pat, n, a, b in items:
        K = [k for k in T if any(q in k for q in pat.split('|'))]
        for i in range(n): t = T[K[r.integers(len(K))]]; s = r.uniform(a, b); D.append(moved(t, rot('y', r.uniform(0, 6.28)) , ((i + r.uniform(.1, .9)) / n * W * .84 - W * .42, 0, r.uniform(-.11, .11)), s))
    D = np.concatenate(D); im = shoot('grass', M, D, [('c', (0, H / 2, 0), (1, 0, 0), (0, 1, 0), W / 2, H / 2, 9, px[0], px[1], 4)])['c']; f = np.minimum(np.arange(px[0]) / 26., np.arange(px[0])[::-1] / 26.).clip(0, 1); im[..., 3] = (im[..., 3] * f[None]).astype(np.uint8); return im
def merge(A, B):
    """Две модели в одной съёмке."""
    (Ma, Ta), (Mb, Tb) = A, B; o = dict(Ta)
    for k, v in Tb.items(): v = v.copy(); v['m'] += len(Ma); o[k] = v
    return Ma + Mb, o
def grass():
    a = tufts('grass_medium_01'); b = tufts('grass_medium_02'); c = tufts('grass_bermuda_01'); rows = []; r = np.random.default_rng(3); ab = merge(a, b); abc = merge(ab, c); da = tufts('grass_medium_01', True); db = tufts('grass_medium_02', True); dab = merge(da, db)
    rows.append([strip(*abc, r, 1., .5, [('01_large|01_mid', 9, 1.1, 1.7), ('02_a|02_b|02_c', 9, 1., 1.5), ('seedling|medium', 10, 1.4, 2.2)]) for _ in range(2)])
    rows.append([strip(*ab, r, 1., .5, [('02_c|02_d|02_e', 10, .95, 1.35), ('01_mid|01_large', 7, 1.2, 1.9), ('02_e', 3, 1.1, 1.3)]) for _ in range(2)])
    rows.append([strip(*ab, r, 1., .5, [('01_tall', 13, 1.2, 1.7), ('02_d|02_e', 7, .8, 1.2), ('01_mid', 6, 1.1, 1.6)]) for _ in range(2)])
    rows.append([strip(*dab, r, 1., .5, [('02_d|02_e', 7, .8, 1.25), ('01_tall', 6, 1.1, 1.6), ('02_a|02_b', 5, 1., 1.5)]) for _ in range(2)])
    im = grid(rows, 256, 512); h = 256
    for y in range(4): im[y * h:(y + 1) * h] = toon(im[y * h:(y + 1) * h], .2, .55 if y < 3 else .35)
    return im
# ---------- цветы ----------
def flower(r, kind):
    """Растеньице целиком: стебли, листья, цветок. → материалы, треугольники (высота около полуметра)"""
    F = {'poppy': ((.62, .035, .02), 4, .040, .42), 'corn': ((.075, .13, .62), 9, .022, .45), 'daisy': ((.80, .80, .76), 14, .022, .34), 'butter': ((.80, .55, .02), 5, .015, .36), 'clover': ((.52, .19, .38), 0, .014, .20), 'bell': ((.27, .19, .62), 5, .018, .38), 'mallow': ((.62, .24, .42), 5, .028, .40), 'yarrow': ((.76, .74, .66), 0, .022, .40), 'tansy': ((.72, .47, .02), 0, .016, .42)}
    M = [lf.flat((.07, .125, .03), r, leaf=1, var=.2), lf.flat((.10, .15, .045), r, leaf=1), lf.flat((.10, .15, .05), r, leaf=1)]; D = []
    if kind == 'lupin' or kind == 'lavender' or kind == 'heather' or kind == 'foxglove':
        col, n, H, R = {'lupin': ((.20, .12, .52), 4, .46, .020), 'lavender': ((.23, .15, .50), 15, .40, .0075), 'heather': ((.42, .13, .34), 20, .26, .006), 'foxglove': ((.55, .16, .36), 2, .49, .019)}[kind]; M.append(lf.flat(col, r, var=.25))
        for i in range(n):
            x = r.uniform(-.11, .11); P = np.c_[x + np.linspace(0, r.uniform(-.06, .06) + x * .5, 8), np.linspace(0, H * r.uniform(.72, 1), 8), r.uniform(-.05, .05) + 0 * np.arange(8)]; D.append(lf.tube(P, .0022 if n < 6 else .0011, 4, 0)); s0 = .45 if n < 6 else .55
            for q in range(26 if n < 6 else 12): s = s0 + (1 - s0) * q / (26 if n < 6 else 12); a = q * 2.4; p = np.array([np.interp(s, np.linspace(0, 1, 8), P[:, k]) for k in range(3)]); w = R * (1.25 - .8 * (s - s0) / (1 - s0)); D.append(lf.ball(p + np.array([np.cos(a), .1, np.sin(a)]) * w * .7, w * .62, 3, 1.25, 5))
        for i in range(12 if n < 6 else 26): a = r.uniform(-1.2, 1.2); L = r.uniform(.07, .15) * (1 if n < 6 else .6); v, nn, uv, ix = lf.leaf_mesh('long', L, L * (.24 if n < 6 else .1), r.uniform(0, .5), .2, 8); B = rot('z', a) @ rot('x', r.uniform(-.7, .4)); D.append(soup(v @ B.T + [r.uniform(-.09, .09), r.uniform(0, .12), r.uniform(-.04, .04)], nn @ B.T, uv, ix, int(r.integers(2))))
        return M, np.concatenate(D)
    col, n, R, H = F[kind]; M.append(lf.flat(col, r, var=.14)); M.append(lf.flat((.55, .36, .03) if kind in ('daisy', 'butter') else (.03, .03, .035) if kind == 'poppy' else (.05, .06, .3) if kind == 'corn' else (.6, .5, .1), r))
    for i in range(int(r.integers(3, 6)) + (3 if kind in ('clover', 'daisy') else 0)):
        x = r.uniform(-.12, .12); h = H * r.uniform(.62, 1.08); P = np.c_[x + np.linspace(0, 1, 9) ** 1.6 * r.uniform(-.1, .1), np.linspace(0, h, 9), r.uniform(-.05, .05) + 0 * np.arange(9)]; D.append(lf.tube(P, .0014, 4, 0)); o = P[-1]; tl = rot('x', r.uniform(.1, .9)) @ rot('z', r.uniform(-.6, .6))
        if n == 0:
            for q in range(34): a = q * 2.4; s = np.sqrt((q + .5) / 34); d = np.array([np.cos(a) * s, np.sqrt(max(0, 1 - s * s)) * (1. if kind == 'clover' else .25), np.sin(a) * s]) * R * (1 if kind == 'clover' else 1.7); D.append(lf.ball(o + d, R * (.3 if kind == 'clover' else .22), 3, 1.1, 4))
        else:
            for q in range(n): a = q / n * 2 * np.pi; v, nn, uv, ix = lf.leaf_mesh('oval' if n < 6 else 'long', R, R * (1.15 if n < 6 else .42), -.25 if kind == 'poppy' else -.05, .12, 7); B = tl @ rot('y', a) @ rot('x', 1.15 if kind == 'poppy' else 1.45 if n > 6 else 1.0); D.append(soup(v @ B.T + o, nn @ B.T, uv, ix, 3))
            D.append(lf.ball(o + tl @ np.array([0, R * .08, 0]), R * (.3 if n > 6 else .2), 4, .6, 6))
        for q in range(4): s = r.uniform(.05, .7); L = r.uniform(.045, .1); v, nn, uv, ix = lf.leaf_mesh('long' if kind not in ('clover', 'mallow') else 'round', L, L * (.25 if kind not in ('clover', 'mallow') else .8), r.uniform(0, .5), .2, 8); B = rot('z', r.uniform(.5, 1.2) * r.choice([-1, 1])) @ rot('x', r.uniform(-.8, .3)); p = [np.interp(s, np.linspace(0, 1, 9), P[:, k]) for k in range(3)]; D.append(soup(v @ B.T + p, nn @ B.T, uv, ix, int(r.integers(3))))
    for i in range(10): L = r.uniform(.05, .13); v, nn, uv, ix = lf.leaf_mesh('long' if kind != 'clover' else 'round', L, L * (.2 if kind != 'clover' else .7), r.uniform(.1, .6), .2, 8); B = rot('z', r.uniform(-1.2, 1.2)) @ rot('x', r.uniform(-.7, .3)); D.append(soup(v @ B.T + [r.uniform(-.1, .1), 0, r.uniform(-.05, .05)], nn @ B.T, uv, ix, int(r.integers(3))))
    return M, np.concatenate(D)
FL = ['poppy', 'corn', 'daisy', 'butter', 'clover', 'bell', 'mallow', 'yarrow', 'tansy', 'lupin', 'lavender', 'heather', 'foxglove', 'daisy', 'butter', 'poppy']
def flowers():
    r = np.random.default_rng(12); t = []
    for k in FL: M, D = flower(r, k); t.append(shoot('flower', M, D, [('c', (0, .25, 0), (1, 0, 0), (0, 1, 0), .25, .25, 9, 256, 256, 5)])['c'])
    return grid([t[i:i + 4] for i in range(0, 16, 4)], 256, 256)
# ---------- камыш, папоротник, крапива, хлеба ----------
def stalks(r, kind, W=1., H=1.):
    """Ряд хлебов метр шириной."""
    P_ = {'wheat': ((.42, .27, .09), (.50, .33, .12), 74, .95), 'rye': ((.36, .27, .12), (.42, .32, .15), 70, 1.0), 'oats': ((.40, .30, .13), (.52, .40, .19), 60, .92), 'flax': ((.12, .19, .07), (.16, .24, .58), 70, .7)}; c1, c2, n, h0 = P_[kind]; M = [lf.flat(np.array(c1) * k, r, leaf=1 if kind == 'flax' else .3, var=.16) for k in (.75, 1., 1.2)] + [lf.flat(c2, r, var=.2, leaf=.0)]; D = []
    for i in range(n):
        x = (i + r.uniform(0, 1)) / n * W * .92 - W * .46; h = h0 * r.uniform(.8, 1.02); b = r.uniform(-.09, .09); z = r.uniform(-.12, .12); t = np.linspace(0, 1, 7); P = np.c_[x + b * t ** 2, h * t, z + 0 * t]; m = int(r.integers(3)); D.append(lf.tube(P, .0021, 4, m)); tip = P[-1]; d = P[-1] - P[-2]; d /= np.linalg.norm(d)
        if kind in ('wheat', 'rye'):
            for q in range(9): sd = 1 if q % 2 else -1; o = tip + d * (q * .0095 - .045) + np.array([sd * .0036, 0, .002]); D.append(lf.ball(o, .0052, 3, 1.9, 5))
            for q in range(7 if kind == 'rye' else 4): e = d + np.array([r.uniform(-.35, .35), 0, r.uniform(-.2, .2)]); D.append(lf.tube([tip - d * .02, tip + e / np.linalg.norm(e) * r.uniform(.05, .085)], .0007, 3, 1))
        elif kind == 'oats':
            for q in range(11): s = .72 + .28 * q / 11; o = np.array([np.interp(s, t, P[:, k]) for k in range(3)]); e = o + np.array([r.uniform(-.055, .055) * (1.5 - s), -.012, r.uniform(-.02, .02)]); D.append(lf.tube([o, e], .0007, 3, 1)); D.append(lf.ball(e, .0046, 3, 2.1, 5))
        else:
            for q in range(2): o = tip + r.normal(0, .02, 3); D += [lf.ball(o + np.array([np.cos(a), .2, np.sin(a)]) * .006, .0065, 3, .5, 5) for a in np.arange(5) * 1.256]
        for q in range(3 if kind != 'flax' else 9): s = r.uniform(.1, .75); L = r.uniform(.12, .24) if kind != 'flax' else .03; v, nn, uv, ix = lf.leaf_mesh('long', L, .009 if kind != 'flax' else .004, r.uniform(.2, 1.0), .3, 8); B = rot('z', r.uniform(.25, .9) * r.choice([-1, 1])) @ rot('x', r.uniform(-.4, .4)); D.append(soup(v @ B.T + [np.interp(s, t, P[:, k]) for k in range(3)], nn @ B.T, uv, ix, int(r.integers(3))))
    D = np.concatenate(D); im = shoot('grain', M, D, [('c', (0, H / 2, 0), (1, 0, 0), (0, 1, 0), W / 2, H / 2, 9, 512, 512, 4)])['c']; return im
def reeds(r):
    M = [lf.flat(np.array((.16, .19, .07)) * k, r, leaf=1, var=.2) for k in (.7, 1., 1.25)] + [lf.flat((.12, .06, .028), r, var=.2), lf.flat((.30, .24, .14), r, leaf=.5)]; D = []
    for i in range(34): x = r.uniform(-.42, .42); L = r.uniform(.9, 1.85); v, nn, uv, ix = lf.leaf_mesh('long', L, r.uniform(.018, .03), r.uniform(.02, .3), .2, 12); B = rot('z', r.normal(0, .1)) @ rot('x', r.uniform(-.15, .15)); D.append(soup(v @ B.T + [x, 0, r.uniform(-.1, .1)], nn @ B.T, uv, ix, int(r.integers(3))))
    for i in range(6): x = r.uniform(-.36, .36); h = r.uniform(1.35, 1.8); b = r.uniform(-.06, .06); D.append(lf.tube([[x, 0, .05], [x + b * .4, h * .6, .05], [x + b, h, .05]], .0045, 5, 1)); D.append(lf.tube([[x + b * .92, h - .2, .05], [x + b * .96, h - .1, .05], [x + b, h - .03, .05]], .0125, 7, 3))
    return shoot('reeds', M, np.concatenate(D), [('c', (0, 1, 0), (1, 0, 0), (0, 1, 0), .5, 1., 9, 256, 512, 4)])['c']
def fern_card():
    M, T = tufts('fern_02'); return shoot('fern', M, moved(T[[k for k in T if k.endswith('_b')][0]], None, (0, .03, 0)), [('c', (0, .25, 0), (1, 0, 0), (0, 1, 0), .5, .25, 9, 512, 256, 4)])['c']
def nettle():
    M, T = tufts('nettle_plant'); K = sorted(T, key=lambda k: -T[k]['p'].reshape(-1, 3)[:, 1].max()); r = np.random.default_rng(2); D = np.concatenate([moved(T[K[int(r.integers(4))]], rot('y', r.uniform(0, 6)), (r.uniform(-.17, .17), 0, r.uniform(-.08, .08)), .95) for _ in range(4)]); y = D['p'].reshape(-1, 3)[:, 1].max(); im = shoot('nettle', M, D, [('c', (0, y / 2, 0), (1, 0, 0), (0, 1, 0), y / 2, y / 2, 9, 256, 256, 4)])['c']; c = LIN[im[..., :3]]; im[..., :3] = (enc(np.clip(c * 1.9, 0, 1)) * 255).astype(np.uint8); return im, y
def burdock(r):
    M = [lf.flat(np.array((.085, .15, .04)) * k, r, leaf=1, var=.12) for k in (.8, 1., 1.2)]; D = []
    for i in range(9): a = -1.25 + 2.5 * i / 8 + r.uniform(-.1, .1); L = r.uniform(.2, .32); v, nn, uv, ix = lf.leaf_mesh('linden', L, L * .8, r.uniform(.3, .8), .15, 14); B = rot('z', a) @ rot('x', r.uniform(-.75, -.1)); st = np.array([np.sin(-a) * .1, .05 + np.cos(a) * .1, r.uniform(-.05, .05)]); D.append(lf.tube([[0, 0, 0], st], .005, 5, 1)); D.append(soup(v @ B.T + st, nn @ B.T, uv, ix, int(r.integers(3))))
    return shoot('burdock', M, np.concatenate(D), [('c', (0, .22, 0), (1, 0, 0), (0, 1, 0), .44, .22, 9, 512, 256, 4)])['c']
def wild():
    """Лист: камыш ×2, папоротник, лопух, крапива ×2 | пшеница, рожь / овёс, лён."""
    r = np.random.default_rng(21); a = np.concatenate([bleed(reeds(r)), bleed(reeds(r))], 1); n, _ = nettle(); b = np.concatenate([bleed(fern_card()), bleed(burdock(r))], 0); return np.concatenate([np.concatenate([a, b], 1), np.concatenate([np.concatenate([bleed(n), bleed(n[:, ::-1].copy())], 1), np.zeros((256, 512, 8), np.uint8)], 0) if False else np.concatenate([bleed(stalks(r, 'wheat')), bleed(stalks(r, 'rye'))], 1)], 0)
def field():
    r = np.random.default_rng(22); n, _ = nettle(); e = np.zeros((256, 512, 8), np.uint8); q = np.concatenate([np.concatenate([bleed(n), bleed(n[:, ::-1].copy())], 1), e], 0); return np.concatenate([np.concatenate([bleed(stalks(r, 'oats')), bleed(stalks(r, 'flax'))], 1), np.concatenate([q, np.zeros((512, 512, 8), np.uint8)], 1)], 0)
ALL = {'grass': grass, 'flowers': flowers, 'wild': wild, 'field': field}
if __name__ == '__main__':
    tool()
    for n in sys.argv[1:] or ALL: im = ALL[n](); np.save(f'{TMP}leaf_{n}.npy', im); preview(im, f'{TMP}leaf_{n}.png'); print(n, im.shape, round(float((im[..., 3] > 127).mean()), 2), flush=True)
