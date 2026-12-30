"""Гардероб: каждая вещь — крой, пояс, что под ней надето. python3 wardrobe.py имя… — уложить вещи и сохранить."""
import os, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import mh, net, tailor
from tailor import smoothstep as ss, form, Cut, drape, settle, weights, belt, TAU

D = mh.OUT + '/wear'
lerp = lambda x, a: np.interp(x, [q[0] for q in a], [q[1] for q in a])
arm = lambda *a: (lambda u: np.interp(u, [0, .25, .5, .8, 1], a))


def smooth(P, T, n=3):
    M = net.smoother(T, len(P), net.border(T, len(P))[0])
    for _ in range(n): P = P * .5 + (M @ P) * .5
    return P


def load(name):
    """Готовая вещь: место с опущенными руками, треугольники, доли костей."""
    z = np.load(f'{D}/{name}.npz'); f = form(float(z['sex'])); P, T = z['P'], z['T']
    if 'wi' not in z.files: return P, T, weights(f, P, T)
    W = np.zeros((len(P), f.W.shape[1])); np.put_along_axis(W, z['wi'].astype(int), z['ww'].astype(float), 1); return P, T, W


def layers(f, names, h=.0035): return [(*load(n), h) for n in names]


def save(name, f, P, P0, T, maps, lab, A=None, W=None, **k):
    """P — как лежит на стоящем с опущенными руками, A — то же с разведёнными (к ней привязывается тело), P0 — крой."""
    if W is not None: o = np.argsort(-W, 1)[:, :6]; w = np.take_along_axis(W, o, 1); k.update(wi=o.astype(np.uint8), ww=(w / w.sum(1)[:, None]).astype(np.float32))
    os.makedirs(D, exist_ok=True); np.savez(f'{D}/{name}.npz', P=P, P0=P0, T=T, lab=lab, sex=f.sex, A=P if A is None else A, u=np.stack([m[0] for m in maps]), v=np.stack([m[1] for m in maps]), per=np.array([m[2] for m in maps]), **k)


def make(name, sex, belts=(), under=(), sim={}, grow=0.0, sm=3, keep=None, kind=Cut, hang=True, lace=None, **cut):
    f = form(sex); c = kind(f, **cut); P0, T = c.P, c.T
    if keep is not None: t = keep(f, P0, T); T = T[t]; P0, T, _ = net.compact(P0, T)
    pins = [belt(f, P0, *b) for b in belts]; pins = np.concatenate(pins) if pins else None; L = layers(f, under)
    if lace is not None: w, lo, hi, gape = lace; t = tailor.laces(P0, T, w, f.foot + lo, f.foot + hi, gape); print(name, 'шнуровка', len(t)); sim = dict(sim, ties=t)
    if hang: P, A, W = settle(name, f, P0, T, pins=pins, under=L, **sim)
    else: P = drape(name, f, P0, T, colliders=[(V, F, h) for V, F, _, h in L], pins=pins, **sim); A = P; W = weights(f, P, T)
    P = smooth(P, T, sm); A = smooth(A, T, sm); lab, maps = c.charts(P0, T)
    if grow: P = P + net.normals(P, T) * grow; A = A + net.normals(A, T) * grow
    save(name, f, P, P0, T, maps, lab, A=A, W=W); return P, T


W = {}
def wear(fn): W[fn.__name__] = fn; return fn


# ——— мужское ———
def notch(d, w=.0045): return lambda P, a: slit(P, a, w, y1=d) # разрез у ворота
@wear
def tunic(): return make('tunic', 1, under=['trousers'], belts=[(1.04,)], hem=.60, neck=-.013, ease=lambda y, a: .026 + .012 * ss(1.3, 1.05, y), flare=lambda y, a: .13 * ss(1.0, .55, y), arm_ease=arm(.022, .018, .014, .010, .009), warp=notch(.105), lace=(.0045, 1.30, 1.6, .016))
@wear
def shirt(): return make('shirt', 1, under=['trousers'], hem=.80, neck=-.012, ease=lambda y, a: .032 + .016 * ss(1.3, 1.0, y), flare=lambda y, a: .025 * ss(1.0, .75, y), arm_ease=arm(.030, .030, .028, .024, .010), warp=notch(.15, .005), lace=(.005, 1.25, 1.6, .034))
@wear
def rolled(): return make('rolled', 1, under=['trousers'], hem=.80, sleeve=.56, neck=-.010, ease=lambda y, a: .032 + .016 * ss(1.3, 1.0, y), flare=lambda y, a: .025 * ss(1.0, .75, y), arm_ease=arm(.030, .030, .015, .0095, .0095), warp=notch(.15, .005), lace=(.005, 1.25, 1.6, .034))
@wear
def linen(): return make('linen', 1, under=['trousers'], hem=.86, neck=-.025, ease=lambda y, a: .010 + .004 * ss(1.3, 1.0, y), arm_ease=arm(.012, .010, .008, .006, .0055), warp=notch(.10), lace=(.0045, 1.30, 1.6, .014), sim=dict(steps=220))
@wear
def longtunic(): return make('longtunic', 1, under=['trousers'], belts=[(1.02,)], hem=.33, neck=-.013, ease=lambda y, a: .028 + .012 * ss(1.3, 1.05, y), flare=lambda y, a: .18 * ss(1.0, .35, y), arm_ease=arm(.022, .018, .015, .011, .009), warp=notch(.105), lace=(.0045, 1.30, 1.6, .016))
@wear
def robe(): return make('robe', 1, under=['trousers'], belts=[(1.03, .008, .014, 6e-7)], hem=.115, neck=-.012, ease=lambda y, a: .034 + .015 * ss(1.3, 1.05, y), flare=lambda y, a: .19 * ss(1.05, .1, y), arm_ease=arm(.026, .028, .034, .048, .060), sim=dict(steps=320))
@wear
def gambeson(): return make('gambeson', 1, under=['trousers'], belts=[(1.03, .012, .012, 3e-7)], hem=.66, neck=-.016, ease=lambda y, a: .020 + .004 * ss(1.3, 1.05, y), flare=lambda y, a: .05 * ss(1.0, .66, y), arm_ease=arm(.020, .017, .015, .012, .010), grow=.004, sim=dict(bend=2e-8, stretch=5e-9, steps=220))
@wear
def mail(): return make('mail', 1, under=['trousers'], belts=[(1.03, .010, .014, 5e-7)], hem=.70, sleeve=.44, neck=-.014, ease=lambda y, a: .028, flare=lambda y, a: .035 * ss(1.0, .7, y), arm_ease=arm(.026, .026, .026, .026, .026), sim=dict(bend=2e-6, stretch=8e-9, g=14))
@wear
def vest(): return make('vest', 1, under=['shirt'], hem=.84, sleeve=0, neck=.002, neck_front=.034, ease=lambda y, a: .034 + .010 * ss(1.2, 1.0, y), flare=lambda y, a: .05 * ss(1.0, .84, y), warp=lambda P, a: np.maximum(armhole(P, 1, .004, -.038), slit(P, a, .030, 3)), lace=(.030, .92, 1.6, .03), sim=dict(bend=4e-8, steps=200))
@wear
def jerkin(): return make('jerkin', 1, under=['tunic'], belts=[(1.04, .020, .014, 6e-8)], hem=.80, sleeve=0, neck=-.004, neck_front=.016, ease=lambda y, a: .030 + .006 * ss(1.2, 1.0, y), flare=lambda y, a: .07 * ss(1.03, .80, y), warp=lambda P, a: np.maximum(armhole(P, 1, .0, -.038), slit(P, a, .006)), lace=(.006, 1.02, 1.6, .008), sim=dict(bend=2.5e-8, steps=200))
@wear
def tabard(): return make('tabard', 1, belts=[(1.03, .040, .014, 6e-7)], under=['mail'], hem=.56, sleeve=0, neck=-.010, ease=lambda y, a: .056, flare=lambda y, a: .12 * ss(1.0, .5, y), warp=lambda P, a: np.maximum(armhole(P, 1, .0, -.022), side(P, a, 1.24, .035)), sim=dict(bend=5e-7, steps=280, fric=.25))
@wear
def kaftan(): return make('kaftan', 1, under=['trousers'], belts=[(1.04, .012, .03, 4e-7)], hem=.20, neck=-.010, neck_front=.02, ease=lambda y, a: .036 + .012 * ss(1.3, 1.05, y), flare=lambda y, a: .17 * ss(1.05, .3, y), arm_ease=arm(.028, .030, .034, .042, .05), warp=lambda P, a: slit(P, a, .007, y0=1.0, w0=.08), lace=(.007, .99, 1.6, .0), sim=dict(steps=320))
@wear
def cote(): return make('cote', 1, under=['trousers'], belts=[(.98, .012, .012, 4e-7)], hem=.70, neck=-.012, ease=lambda y, a: .014 + .010 * ss(1.35, 1.2, y) - .004 * ss(1.15, 1.05, y), flare=lambda y, a: .11 * ss(1.03, .7, y), arm_ease=arm(.018, .015, .012, .008, .007), sim=dict(bend=1.2e-7, steps=240))
@wear
def surcoat(): return make('surcoat', 1, belts=[(1.02, .012, .014, 5e-7)], hem=.42, sleeve=0, neck=-.010, ease=lambda y, a: .036, flare=lambda y, a: .16 * ss(1.0, .42, y), warp=lambda P, a: armhole(P, 1, .0, -.022), under=['mail'])


def armhole(P, sex, r, edge=-.05):
    """Пройма: вырез вокруг плеча для вещей без рукавов."""
    f = form(sex); g = np.full(len(P), -1.0)
    for k in 'LR':
        a, b = f.j('upperarm01.' + k), f.j('lowerarm01.' + k); d = (b - a) / np.linalg.norm(b - a); q = P - a; t = q @ d; e = np.linalg.norm(q - t[:, None] * d, axis=1); s = np.sign(a[0]); g = np.maximum(g, np.where(P[:, 0] * s > 0, np.minimum(.095 + r - np.hypot(P[:, 1] - a[1] + .03, (P[:, 2] - a[2]) * 1.15), P[:, 0] * s - abs(a[0]) - edge + r * .4), -1)); void = e
    return g


def slit(P, a, w, k=1, y0=9., w0=None, y1=None):
    """Разрез спереди: полоса шириной w; ниже y0 она шире (w0); y1 — насколько ниже ямки между ключицами он кончается."""
    f = form(1.); y = P[:, 1] - f.foot; u = np.abs(P[:, 0]); W = w if w0 is None else np.where(y > y0, w, w + (w0 - w) * ss(y0, y0 - .8, y)); g = W - u
    if y1 is not None: g = np.minimum(g, (P[:, 1] - (f.j('neck01')[1] - .035 - y1)) * .5)
    return np.where(P[:, 2] > 0.0, g, -1)


def side(P, a, y0, w):
    """Разрезы по бокам от проймы (высота y0) до подола."""
    f = form(1.); y = P[:, 1] - f.foot; return np.where((np.abs(P[:, 0]) > .05) & (y < y0), w * .5 - np.abs(P[:, 2] - .01), -1)


# ——— ноги и обувь ———
@wear
def trousers(): return make('trousers', 1, belts=[(1.0, .003, .02, 1e-8)], kind=tailor.Legs, hang=False, top=1.01, ankle=.10, ease=lambda u: np.interp(u, [0, .3, .5, .75, .92, 1], [.015, .017, .017, .015, .012, .006]), sim=dict(steps=200))
@wear
def salvar(): return make('salvar', 1, belts=[(1.0, .003, .02, 1e-8)], kind=tailor.Legs, hang=False, top=1.01, ankle=.10, rise=.03, ease=lambda u: np.interp(u, [0, .3, .5, .75, .9, 1], [.035, .060, .070, .072, .045, .004]), sim=dict(steps=220))


def onbody(name, sex, pick, off, layer=0.0):
    """Облегающая вещь прямо по телу: чулки, перчатки, чепец."""
    f = form(sex); V = f.smooth_body(); N = net.normals(V, f.T); t = f.T[pick(f, V)[f.T].all(1)]; o = off(f, V) if callable(off) else off; P = V + N * np.reshape(o, (-1, 1)) if np.ndim(o) else V + N * o; P, T, u = net.compact(P, t); return f, P, T, u


@wear
def hose():
    f, P, T, u = onbody('hose', 1, lambda f, V: (V[:, 1] < f.foot + 1.0) & (f.arm < .3) & (V[:, 1] > f.foot + .055), .0045); P = P + net.normals(P, T) * (.0011 * np.sin(P[:, 1] * 260 + 3 * np.sin(P[:, 0] * 70 + P[:, 2] * 50)) * np.maximum(np.exp(-((P[:, 1] - f.foot - .13) / .05) ** 2), .6 * np.exp(-((P[:, 1] - f.foot - .47) / .05) ** 2)))[:, None]
    c = tailor.Legs.__new__(tailor.Legs); c.f = f; c.leg = {k: [f.j('upperleg01.' + k), f.j('lowerleg01.' + k), f.j('foot.' + k)] for k in 'LR'}; lab, maps = c.charts(P, T); save('hose', f, P, P, T, maps, lab); return P, T


def shoe(name, sex, top, ease=.006, leg=None, sim=None, toe=.012, sm=10):
    """Обувь по ноге: гладкая колодка вокруг стопы, подошва, голенище."""
    from scipy.spatial import cKDTree
    f = form(sex); h = .0055; A = [f.j('lowerleg01.L'), f.j('foot.L')]; m = f.b.body & (f.V[:, 0] > 0) & (f.arm < .2) & (f.V[:, 1] < f.foot + top + .06); V = f.V[m]; vn = net.normals(f.V, f.T)[m]; lo = V.min(0) - .04; lo[1] = f.foot - .012; hi = V.max(0) + .05; hi[1] = f.foot + top + .03; n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]; g = np.stack(np.meshgrid(*ax, indexing='ij'), -1); q = g.reshape(-1, 3); r0 = .013; d, idx = cKDTree(V).query(q, k=6); k = 260.; w = 1 / np.maximum(d, 1e-5) ** 2; sg = (((q[:, None] - V[idx]) * vn[idx]).sum(2) * w).sum(1); d = -np.log(np.exp(-k * (d - d[:, :1])).mean(1)) / k + d[:, 0]; d = np.where(sg < 0, -d, d); y = q[:, 1] - f.foot; e = ease + toe * ss(V[:, 2].max() - .09, V[:, 2].max(), q[:, 2]) * ss(.05, .0, y)
    if leg is not None: e = e + leg(y)
    F = d - e - .004; F = np.maximum(F, -y - .008); F = F.reshape(n).astype(np.float32)
    from scipy.ndimage import gaussian_filter
    F = np.where(g[..., 1] - f.foot < .0, F, gaussian_filter(F, 1.4)); P, Q = net.surface(F, lo, h); T = net.tris(Q); T = T[(P[T][:, :, 1] < f.foot + top).all(1)]; P, T, _ = net.compact(P, T); c = net.pieces(T, len(P)); T = T[c[T[:, 0]] == np.argmax(np.bincount(c))]; P, T, _ = net.compact(P, T); b, _ = net.border(T, len(P)); P[b, 1] = f.foot + top; M = net.smoother(T, len(P), b); sole = P[:, 1] < f.foot + .004
    for _ in range(sm): Z = P * .5 + (M @ P) * .5; Z[sole, 1] = P[sole, 1]; P = Z
    if sim: P = drape(name, f, P, T, w=np.where(P[:, 1] < f.foot + .085, 0, 1.0), **sim); P = smooth(P, T, 2)
    n0 = len(P); P = np.concatenate([P, P * [-1, 1, 1]]); T = np.concatenate([T, T[:, ::-1] + n0]); lab = (P[T].mean(1)[:, 0] < 0).astype(int); maps = []
    for s in (1, -1): cx, cz = s * A[1][0], A[1][2] + .02; an = np.arctan2(P[:, 0] * s - A[1][0], (P[:, 2] - cz) * .55); v = P[:, 1] + .35 * np.hypot(P[:, 0] - cx, P[:, 2] - cz) * np.where(P[:, 1] < f.foot + .03, -1, -.4); maps.append((an * .075, v, TAU * .075))
    save(name, f, P, P, T, maps, lab); return P, T


@wear
def shoes(): return shoe('shoes', 1, .085)
@wear
def boots(): return shoe('boots', 1, .36, leg=lambda y: .006 * ss(.10, .16, y) + .006 * ss(.2, .36, y), sim=dict(steps=70, bend=1.5e-8, stretch=5e-9, rad=0, g=3.5))
@wear
def ankle(): return shoe('ankle', 1, .175, leg=lambda y: .003 * ss(.09, .15, y))


# ——— поверх ———
@wear
def cloak():
    f = form(1); y = lambda P: P[:, 1] - f.foot; back = lambda P, a: np.where(y(P) > 1.40, -1, np.where(y(P) > 1.24, slit(P, a, .02 + .30 * ss(1.40, 1.24, y(P))), np.cos(a) * .3 + .10)); return make('cloak', 1, under=['longtunic'], hem=.26, sleeve=0, neck=-.004, ease=lambda y, a: .060, flare=lambda y, a: .28 * ss(1.35, .2, y), warp=back, sim=dict(steps=340, bend=2.5e-7, fric=.9))
@wear
def mantle():
    """Пелерина: круг ткани вокруг шеи, лежит на плечах и руках до локтя. Кладётся сразу на опущенные руки."""
    f = form(1); V = f.body_at(1); L, m, n = .43, 54, 220; b = V[f.b.body]; y0 = f.foot + 1.475; q = b[(np.abs(b[:, 1] - y0) < .012) & (np.abs(b[:, 0]) < .12)]; zc = float((q[:, 2].min() + q[:, 2].max()) / 2); rx, rz = min(float(np.abs(q[:, 0]).max()) + .016, .106), float((q[:, 2].max() - q[:, 2].min()) / 2) + .016; print('шея', round(rx, 3), round(rz, 3), round(zc, 3))
    a = np.linspace(-np.pi, np.pi, n, endpoint=False); s = np.linspace(0, L, m); aa, S = np.meshgrid(a, s); tilt = lambda z: -.42 * z
    def cone(k, drop): r = k * S; x, z = np.sin(aa) * (rx + r), np.cos(aa) * (rz + r); y = tilt(np.cos(aa) * rz) * np.exp(-S / .12) - drop * S; return np.stack([x, y0 + .012 + y, zc + z], -1).reshape(-1, 3)
    P0 = cone(.70, .714); P = cone(.95, .20); i = np.arange(m * n).reshape(m, n); j = np.roll(i, -1, 1); T = np.concatenate([np.stack([i[:-1], i[1:], j[:-1]], -1).reshape(-1, 3), np.stack([j[:-1], i[1:], j[1:]], -1).reshape(-1, 3)]); N = net.normals(P, T); T = T if N[:, 1].mean() > 0 else T[:, ::-1]
    P = drape('mantle', f, P, T, colliders=[(v, F, h) for v, F, _, h in layers(f, ['tunic'])], steps=300, quiet=True, body=f.dummy_at(1), P0=P0, bend=2e-7, fric=.8); P = smooth(P, T, 3); W = weights(f, P, T, smooth=60, t=1); u = (aa * .20).ravel(); save('mantle', f, P, P0, T, [(u, S.ravel(), TAU * .20)], np.zeros(len(T), int), A=f.move(P, W, 1, 0), W=W); return P, T
@wear
def apron():
    f = form(1); return make('apron', 1, hang=False, belts=[(1.045, .022, .014, 3e-8)], under=['tunic'], hem=.50, sleeve=0, ease=lambda y, a: .050, flare=lambda y, a: .10 * ss(1.0, .5, y), warp=lambda P, a: np.maximum(P[:, 1] - f.foot - 1.055, (np.abs(a) - 1.15) * .12), sim=dict(bend=1.5e-7))
@wear
def bib():
    """Фартук с нагрудником: лямки через плечи до пояса сзади, завязка вокруг талии."""
    f = form(1)
    def keep(P, a):
        y = P[:, 1] - f.foot; x = np.abs(P[:, 0]); front = np.maximum(np.maximum(y - 1.31, (np.abs(a) - 1.25) * .12), np.where((y > 1.06) | (P[:, 2] < 0), x - .125 - .10 * ss(1.12, 1.05, y), -1)); front = np.where(P[:, 2] > -.02, front, np.maximum(front, .02)); s = np.interp(P[:, 2], [-.10, -.03, .04, .10], [.074, .112, .116, .100]); strap = np.maximum(np.abs(x - s) - .016, 1.04 - y); strap = np.where((P[:, 2] > 0) & (y < 1.27), .02, strap); tie = np.abs(y - 1.050) - .0135; return np.minimum(np.minimum(front, strap), tie)
    return make('bib', 1, belts=[(1.045, .024, .014, 3e-8), (1.30, .030, .02, 1e-8)], under=['tunic'], hem=.46, sleeve=0, neck=-.03, ease=lambda y, a: .050 - .020 * ss(1.30, 1.44, y), flare=lambda y, a: .10 * ss(1.0, .5, y), warp=keep, sim=dict(bend=6e-8))
@wear
def wapron():
    f = form(0); return make('wapron', 0, hang=False, belts=[(.995, .020, .014, 3e-8)], under=['kirtle'], hem=.22, sleeve=0, ease=lambda y, a: .030, flare=lambda y, a: .30 * ss(1.0, .1, y), warp=lambda P, a: np.maximum(P[:, 1] - f.foot - 1.005, (np.abs(a) - .95) * .12), sim=dict(bend=1.2e-7))


# ——— женское ———
def notch0(d, w=.0045):
    f = form(0); return lambda P, a: np.where(P[:, 2] > 0, np.minimum(w - np.abs(P[:, 0]), (P[:, 1] - (f.j('neck01')[1] - .035 - d)) * .5), -1)
@wear
def kirtle(): return make('kirtle', 0, hem=.165, neck=-.008, neck_front=.014, ease=lambda y, a: .010 + .004 * ss(1.2, 1.05, y), flare=lambda y, a: .28 * ss(1.0, .05, y), arm_ease=arm(.012, .010, .009, .007, .006), sim=dict(steps=320))
@wear
def gown(): return make('gown', 0, belts=[(.96, .008, .014, 3e-7)], hem=.145, neck=.000, neck_front=.022, ease=lambda y, a: .018 + .006 * ss(1.2, 1.05, y), flare=lambda y, a: .32 * ss(1.02, .05, y), arm_ease=arm(.014, .013, .018, .050, .078), sim=dict(steps=340))
@wear
def blouse(): return make('blouse', 0, belts=[(1.0, .003, .02)], hem=.80, neck=-.010, neck_front=.006, ease=lambda y, a: .032, flare=lambda y, a: 0 * y, arm_ease=arm(.030, .032, .034, .030, .008), warp=notch0(.06, .005), lace=(.005, 1.18, 1.5, .020))
@wear
def rolled0(): return make('rolled0', 0, belts=[(1.0, .003, .02)], hem=.80, sleeve=.56, neck=-.008, neck_front=.008, ease=lambda y, a: .032, flare=lambda y, a: 0 * y, arm_ease=arm(.030, .032, .015, .0090, .0090), warp=notch0(.06, .005), lace=(.005, 1.18, 1.5, .020))
@wear
def shift(): return make('shift', 0, hem=.86, neck=-.021, neck_front=.004, ease=lambda y, a: .0055, arm_ease=arm(.007, .006, .005, .0045, .0045), sim=dict(steps=200))
@wear
def skirt():
    f = form(0); return make('skirt', 0, hang=False, belts=[(.995, .006, .016, 5e-8)], hem=.165, sleeve=0, ease=lambda y, a: .012, flare=lambda y, a: .27 * ss(1.0, .05, y), warp=lambda P, a: P[:, 1] - f.foot - 1.005, sim=dict(steps=240))
@wear
def bodice():
    f = form(0); return make('bodice', 0, belts=[(y, .0105, .02, 1e-8) for y in np.arange(.94, 1.20, .035)], under=['blouse'], hem=.915, sleeve=0, neck=.004, neck_front=.095, ease=lambda y, a: .018, warp=lambda P, a: np.maximum(armhole(P, 0, -.012, -.030), slit(P, a, .010)), lace=(.010, .92, 1.5, .0), sim=dict(bend=2e-8, stretch=5e-9, steps=180, g=2))
@wear
def dress3(): return make('dress3', 0, belts=[(.98, .010, .03, 6e-7)], hem=.145, neck=-.010, neck_front=.010, ease=lambda y, a: .030, flare=lambda y, a: .20 * ss(1.02, .1, y), arm_ease=arm(.026, .028, .032, .042, .050), warp=notch0(.09), lace=(.0045, 1.15, 1.5, .014), sim=dict(steps=320))


if __name__ == '__main__':
    for n in sys.argv[1:] or W: t = time.time(); P, T = W[n](); print(n, len(P), round(time.time() - t, 1), 'с', flush=True)
