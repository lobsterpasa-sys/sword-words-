"""Головные уборы: мягкие — по голове (чепец, платок, капюшон, кольчужный капюшон), жёсткие — вращением (шляпы, шлемы, тюрбан, корона)."""
import os, sys
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(__file__))
import mh, net, tailor, wardrobe
from tailor import smoothstep as ss, form, TAU
from wardrobe import save

RIGID = ('straw', 'felt', 'furhat', 'turban', 'kettle', 'nasal', 'crown', 'circlet', 'roundcap')
SOFT = ('coif', 'kerchief', 'wimple', 'hood', 'coifmail')
BAND = {'straw': .040, 'felt': .040, 'furhat': .030, 'turban': .030, 'kettle': .035, 'nasal': .035, 'crown': 9, 'circlet': 9, 'roundcap': .055} # выше этой линии (от середины головы) голова закрыта


def middle(f):
    """Середина головы: ось уборов."""
    y = f.V[f.b.body][:, 1]; top = y.max(); m = f.b.body & (f.V[:, 1] > top - .12); q = f.V[m]; return np.array([0, top - .118, .5 * (q[:, 2].min() + q[:, 2].max()) - .004])


def ears(V, C):
    """Уши: под мягким убором их не видно."""
    return (np.abs(V[:, 0]) > .066) & (np.abs(V[:, 1] - C[1] + .035) < .055) & (V[:, 2] < C[2] + .045) & (V[:, 2] > C[2] - .07)


def dice(P, T, n=1):
    """Измельчить сетку: каждая грань — на четыре."""
    for _ in range(n):
        e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); u, i = np.unique(e, axis=0, return_inverse=True); i = i.ravel() + len(P); m = len(T); a, b, c = i[:m], i[m:2 * m], i[2 * m:]; P = np.concatenate([P, P[u].mean(1)]); T = np.concatenate([np.stack([T[:, 0], a, c], 1), np.stack([a, T[:, 1], b], 1), np.stack([c, b, T[:, 2]], 1), np.stack([a, b, c], 1)])
    return P, T


def trim(P, T, g, reach=.014):
    """Отрезать всё, где g > 0, и прижать край ровно к линии."""
    T = T[g(P)[T].mean(1) < 0]; c = net.pieces(T, len(P)); T = T[c[T[:, 0]] == np.argmax(np.bincount(c[T[:, 0]]))]; P, T, _ = net.compact(P, T); b, _ = net.border(T, len(P)); h = 1e-4
    for _ in range(4): v = g(P[b]); d = np.stack([(g(P[b] + np.eye(3)[i] * h) - v) / h for i in range(3)], 1); k = np.linalg.norm(d, axis=1, keepdims=True) + 1e-6; s = np.clip(v[:, None] / k, -reach / 3, reach / 3); P[b] -= d / k * s
    return P, T


def cloth(name, sex, face, low, off=.007, loose=0, fold=None, grow=0):
    """Мягкий убор: кожа головы, шеи и плеч, отодвинутая и разглаженная; face — вырез (ширина, верх, низ, градусы), low — нижний край."""
    f = form(sex); C = middle(f); V = f.dummy_at(1); m = (V[:, 1] > C[1] - .56) & (np.abs(V[:, 0]) < .36); P, T, _ = net.compact(V, f.T[m[f.T].all(1)]); P, T = dice(P, T, 2); M = net.smoother(T, len(P)); e = ears(P, C); k = e.astype(float)
    for _ in range(14): k = np.maximum(np.asarray(M @ k).ravel(), e)
    k = np.clip(k * 1.6, 0, 1)[:, None]
    for _ in range(260): P = P * (1 - k * .9) + (M @ P) * k * .9
    B = f.body_at(1); ok = f.b.body & ~ears(f.V, C); tr = cKDTree(B[ok]); bn = net.normals(B, f.T)[ok]; bv = B[ok]
    for _ in range(12): P = P * .5 + (M @ P) * .5
    P = P + net.normals(P, T) * (off + grow)
    for i in range(int(loose)): # ткань натягивается между макушкой и плечами
        P = P * .4 + (M @ P) * .6
        if i % 4 == 3 or i == loose - 1: d, q = tr.query(P, k=4); h = ((P[:, None] - bv[q]) * bn[q]).sum(2).mean(1); P = P + bn[q].mean(1) * np.clip(off - h, 0, .01)[:, None]
    if fold is not None: a = np.arctan2(P[:, 0], P[:, 2] - C[2]); P = P + net.normals(P, T) * fold(a, P[:, 1] - C[1], P - C)[:, None]
    w, up, dn = (np.radians(v) for v in face)
    def g(q):
        d = q - C; r = np.linalg.norm(d, axis=1) + 1e-9; ex = np.arctan2(d[:, 0], d[:, 2]) / w; el = np.arcsin(np.clip(d[:, 1] / r, -1, 1)); ey = np.where(el > 0, el / up, el / dn); k = (1 - np.hypot(ex, ey)) * .10; return np.maximum(np.where(d[:, 2] > -.02, k, -1), low(np.arctan2(d[:, 0], d[:, 2]), d) - d[:, 1])
    P, T = trim(P, T, g); P = P.copy(); M = net.smoother(T, len(P), net.border(T, len(P))[0])
    for _ in range(3): P = P * .5 + (M @ P) * .5
    W = tailor.weights(f, P, T, t=1); a = np.arctan2(P[:, 0], P[:, 2] - C[2]); save(name, f, P, P, T, [(a * .10, P[:, 1] - .55 * np.hypot(P[:, 0], P[:, 2] - C[2]), TAU * .10)], np.zeros(len(T), int), A=f.move(P, W, 1, 0), W=W); return P, T


def turned(name, sex, prof, wob=None, n=180, step=.005, more=None, zo=0.):
    """Убор вращением: prof — точки (полуширина, высота от середины головы, во сколько раз длиннее вперёд-назад)."""
    f = form(sex); C = middle(f); q = np.array(prof, float); L = np.r_[0, np.cumsum(np.hypot(np.diff(q[:, 0]), np.diff(q[:, 1])))]
    from scipy.interpolate import PchipInterpolator
    m = max(int(L[-1] / step), 4); t = np.linspace(0, L[-1], m); S = PchipInterpolator(L, q)(t); a = np.linspace(-np.pi, np.pi, n, endpoint=False); r = S[:, 0][:, None] * np.ones(n); y = S[:, 1][:, None] * np.ones(n); z = S[:, 2][:, None]; tt = t[:, None] / L[-1] * np.ones(n); aa = np.tile(a, (m, 1))
    if wob is not None: dr, dy = wob(aa, tt); r = r + dr; y = y + dy
    P = np.stack([r * np.sin(aa), y, r * z * np.cos(aa) + zo], -1).reshape(-1, 3) + C; i = np.arange(m * n).reshape(m, n); j = np.roll(i, -1, 1); T = np.concatenate([np.stack([i[:-1], i[1:], j[:-1]], -1).reshape(-1, 3), np.stack([j[:-1], i[1:], j[1:]], -1).reshape(-1, 3)]); e = P[T]; ok = np.linalg.norm(np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), axis=1) > 1e-10; T = T[ok]
    N = net.normals(P, T); T = T if (N * (P - C)).sum(1).mean() > 0 else T[:, ::-1]; rr = float(S[:, 0].max()) * .8; maps = [((aa * rr).ravel(), (tt * L[-1]).ravel(), TAU * rr)]; lab = np.zeros(len(T), int)
    if more is not None:
        P2, T2, u2, v2 = more(f, C); k = len(P); P = np.concatenate([P, P2]); T = np.concatenate([T, T2 + k]); maps = [(np.r_[maps[0][0], u2], np.r_[maps[0][1], v2], TAU * rr), (np.r_[maps[0][0], u2], np.r_[maps[0][1], v2], 1e3)]; lab = np.r_[lab, np.ones(len(T2), int)]
    P, T, u = net.compact(P, T); maps = [(x[u], y_[u], p) for x, y_, p in maps]; save(name, f, P, P, T, maps, lab); return P, T


rough = lambda a, k, s: sum(np.sin(a * f + p + s) * w for f, p, w in ((k, .3, 1), (2 * k + 1, 1.7, .5), (3 * k + 2, 4.1, .3)))
W = wardrobe.W


def reg(fn): W[fn.__name__] = fn; return fn


@reg
def coif(): return cloth('coif', .5, (58, 42, 62), lambda a, d: np.where(np.abs(a) < 1.2, -.118, -.085 - .02 * ss(1.2, 2.2, np.abs(a))), off=.0065, loose=10)
@reg
def coifmail(): return cloth('coifmail', 1, (50, 36, 66), lambda a, d: -.265 - .03 * np.cos(a), off=.010, loose=60)
@reg
def kerchief(): return cloth('kerchief', 0, (62, 50, 80), lambda a, d: -.150 - .085 * ss(1.3, 2.6, np.abs(a)), off=.012, loose=50, fold=lambda a, y, d: .0035 * np.sin(a * 13 + y * 30) * ss(-.02, -.10, y))
@reg
def wimple(): return cloth('wimple', 0, (52, 40, 60), lambda a, d: -.235 - .10 * ss(1.0, 2.6, np.abs(a)), off=.011, loose=80, fold=lambda a, y, d: .0045 * np.sin(a * 11 + y * 22) * ss(-.04, -.16, y))
@reg
def hood(): return cloth('hood', 1, (54, 42, 74), lambda a, d: -.300 - .035 * np.cos(a), off=.016, loose=110, fold=lambda a, y, d: .005 * np.sin(a * 9 + y * 18) * ss(-.05, -.18, y) + .020 * ss(.02, .10, y) * ss(.0, -.08, d[:, 2]))
@reg
def straw(): return turned('straw', .5, [(.004, .150, 1), (.045, .149, 1.10), (.074, .135, 1.18), (.086, .095, 1.20), (.092, .050, 1.20), (.104, .043, 1.18), (.150, .036, 1.10), (.205, .022, 1.05), (.222, .014, 1.04)], wob=lambda a, t: (.004 * rough(a, 2, 0) * ss(.5, 1, t), .010 * rough(a, 2, 1) * ss(.55, 1, t)))
@reg
def felt(): return turned('felt', .5, [(.004, .158, 1), (.040, .156, 1.10), (.070, .140, 1.18), (.086, .100, 1.20), (.092, .055, 1.20), (.098, .042, 1.20), (.118, .042, 1.18), (.130, .056, 1.17), (.133, .080, 1.16)], wob=lambda a, t: (.003 * rough(a, 3, 2) * ss(.3, .8, t), .006 * rough(a, 2, 1) * ss(.6, 1, t) - .012 * np.cos(a) * ss(.7, 1, t)))
@reg
def roundcap(): return turned('roundcap', .5, [(.004, .146, 1), (.040, .143, 1.10), (.066, .128, 1.18), (.080, .100, 1.21), (.0865, .066, 1.22), (.0885, .055, 1.22)])
@reg
def furhat(): return turned('furhat', 1, [(.004, .172, 1), (.045, .168, 1.08), (.080, .150, 1.12), (.098, .118, 1.14), (.106, .102, 1.14), (.124, .092, 1.12), (.130, .068, 1.12), (.122, .042, 1.12), (.102, .032, 1.16)], wob=lambda a, t: (.003 * rough(a, 7, 0), .003 * rough(a, 5, 1)))
@reg
def turban():
    def wob(a, t): k = 5.5 * t * TAU / 2 + 1.1 * np.sin(a + .6); return .011 * np.abs(np.sin(k)) ** .7 * ss(.02, .2, t) * ss(1.0, .92, t), .006 * np.sin(a - .4) * ss(.3, .9, t)
    return turned('turban', 1, [(.004, .162, 1), (.040, .162, 1.06), (.075, .152, 1.10), (.104, .128, 1.12), (.118, .095, 1.13), (.118, .062, 1.14), (.104, .036, 1.16), (.090, .030, 1.18)], wob=wob)
@reg
def kettle(): return turned('kettle', 1, [(.003, .160, 1), (.030, .157, 1.08), (.060, .143, 1.14), (.083, .112, 1.18), (.094, .068, 1.19), (.0965, .048, 1.19), (.106, .043, 1.18), (.140, .022, 1.13), (.170, .001, 1.10), (.171, -.003, 1.10)], wob=lambda a, t: (0 * a, .006 * np.maximum(0, 1 - np.abs(np.sin(a)) * 9) * ss(.62, .2, t)))
@reg
def nasal():
    def bar(f, C):
        y = np.linspace(.050, -.052, 22); x = np.linspace(-1, 1, 7); X, Y = np.meshgrid(x, y); w = .0125 + .003 * ss(-.02, -.052, Y); q = f.V[f.b.body & (np.abs(f.V[:, 0]) < .02)]; zf = np.array([q[(np.abs(q[:, 1] - C[1] - v) < .012)][:, 2].max() for v in y]); zf = np.maximum.accumulate(np.maximum(zf, C[2] + .108)) + .012; P = np.stack([X * w, Y + C[1], np.interp(-Y, -y, zf) - .004 * X ** 2], -1).reshape(-1, 3); i = np.arange(X.size).reshape(X.shape); T = np.concatenate([np.stack([i[:-1, :-1], i[1:, :-1], i[:-1, 1:]], -1).reshape(-1, 3), np.stack([i[:-1, 1:], i[1:, :-1], i[1:, 1:]], -1).reshape(-1, 3)]); return P, T, (X * w).ravel(), Y.ravel()
    return turned('nasal', 1, [(.002, .188, 1), (.018, .180, 1.1), (.050, .150, 1.15), (.078, .108, 1.18), (.091, .062, 1.19), (.0935, .050, 1.19), (.0965, .049, 1.19), (.0965, .030, 1.19), (.094, .029, 1.19)], more=bar)
@reg
def crown():
    tri = lambda a: np.abs((a * 8 / TAU) % 1 - .5) * 2
    return turned('crown', .5, [(.0865, .062, 1.21), (.0885, .062, 1.21), (.0885, .067, 1.21), (.0875, .070, 1.21), (.0885, .100, 1.21), (.0905, .135, 1.21)], wob=lambda a, t: (0 * a, -(.043 * (1 - tri(a) ** 1.6)) * ss(.45, 1, t)), step=.003, n=240)
@reg
def circlet(): return turned('circlet', .5, [(.0855, .058, 1.21), (.0872, .058, 1.21), (.0880, .064, 1.21), (.0880, .070, 1.21), (.0872, .076, 1.21), (.0855, .076, 1.21)], step=.0025, wob=lambda a, t: (0 * a, .010 * np.exp(-(a / .16) ** 2) * ss(.3, .9, t)))


def scalp(F):
    """Держатели жёстких уборов — редкие точки черепа."""
    import hair
    y = F.V[:, 1]; top = y.max(); sk = np.zeros(len(F.V), bool); sk[np.unique(F.R['src'])] = True; m = sk & (F.R['head'] > .9) & (y > top - .15) & ((F.V[:, 2] < F.J['head'][2] + .06) | (y > top - .06)); return hair.sample(F.V, m, 46)


if __name__ == '__main__':
    import time
    for n in sys.argv[1:] or RIGID + SOFT: t = time.time(); P, T = W[n](); print(n, len(P), len(T), round(time.time() - t, 1), 'с', flush=True)
