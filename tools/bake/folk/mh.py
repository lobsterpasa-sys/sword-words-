"""Свободная модель тела (MakeHuman, CC0): сетка, морфы, скелет. Общие загрузчики для печки людей.

Логика сложения морфов написана заново по именам файлов: у каждого морфа в имени названы пол, возраст,
мышцы, вес, рост — вес морфа равен произведению долей этих признаков.
"""
import json, os, sys, glob
import numpy as np

MH = os.environ.get('MH', '/home/user/makehumancommunity/makehuman/makehuman/data')
OUT = os.environ.get('FOLK', '/tmp/claude-0/s/323454360537/scratchpad/gd/folk')
K = 0.1  # в модели единица — дециметр


class Base:
    """Сетка тела: V вершины (м), T развёртка, F грани (вершины), FT грани (развёртка), G имя группы каждой грани."""

    def __init__(s, path=None):
        V, T, F, FT, G = [], [], [], [], []; g = ''
        for l in open(path or MH + '/3dobjs/base.obj'):
            if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
            elif l.startswith('vt '): T.append([float(x) for x in l.split()[1:3]])
            elif l.startswith('g '): g = l.split()[1]
            elif l.startswith('f '):
                p = [q.split('/') for q in l.split()[1:]]; F.append([int(q[0]) - 1 for q in p]); FT.append([int(q[1]) - 1 for q in p]); G.append(g)
        s.V = np.array(V, np.float64) * K; s.T = np.array(T, np.float64); s.G = np.array(G); s.F = np.array(F); s.FT = np.array(FT)
        s.n = len(s.V); s.body = np.zeros(s.n, bool); s.body[np.unique(s.F[s.G == 'body'])] = True

    def group(s, name): return np.unique(s.F[s.G == name])


def target(path, n):
    """Один морф: смещения всех вершин, м."""
    d = np.zeros((n, 3)); a = []
    for l in open(path):
        if l[0] != '#' and l.strip(): a.append(l.split())
    if a:
        a = np.array(a, np.float64); d[a[:, 0].astype(int)] = a[:, 1:4] * K
    return d


_mir = None
def mirror():
    """Зеркальная пара каждой вершины модели (модель симметрична точно)."""
    global _mir
    if _mir is None:
        from scipy.spatial import cKDTree
        V = Base().V; d, _mir = cKDTree(V).query(V * [-1, 1, 1]); assert d.max() < 1e-6 and (_mir[_mir] == np.arange(len(V))).all()
    return _mir


def even(d): return .5 * (d + d[..., mirror(), :] * [-1, 1, 1]) # обе стороны одинаковы


def cached(name, fn):
    os.makedirs(OUT, exist_ok=True); p = f'{OUT}/{name}.npz'
    if os.path.exists(p): return dict(np.load(p, allow_pickle=True))
    d = fn(); np.savez(p, **d); return d


SEX = ('female', 'male'); AGE = ('child', 'young', 'old'); MUS = ('minmuscle', 'averagemuscle', 'maxmuscle'); WEI = ('minweight', 'averageweight', 'maxweight')
RACE = ('caucasian', 'african', 'asian')


def macro_names():
    """Все общие морфы: (имя файла, список признаков)."""
    L = []
    for s in SEX:
        for a in AGE:
            for r in RACE: L.append((f'macrodetails/{r}-{s}-{a}', (s, a, r)))
            for m in MUS:
                for w in WEI:
                    L.append((f'macrodetails/universal-{s}-{a}-{m}-{w}', (s, a, m, w)))
                    for h in ('minheight', 'maxheight'): L.append((f'macrodetails/height/{s}-{a}-{m}-{w}-{h}', (s, a, m, w, h)))
                    for p in ('idealproportions', 'uncommonproportions'): L.append((f'macrodetails/proportions/{s}-{a}-{m}-{w}-{p}', (s, a, m, w, p)))
    return L


def tri(v, names):
    """Доли трёх ступеней (мало, средне, много) для числа 0…1."""
    return {names[0]: max(0., 1 - v * 2), names[1]: 1 - abs(v * 2 - 1), names[2]: max(0., v * 2 - 1)}


def factors(sex=1., age=25., muscle=.5, weight=.5, height=.5, prop=.5, race=(1, 0, 0)):
    """Доли признаков. sex 1 — мужчина; возраст в годах: ребёнок 11, взрослый 25, старик 78."""
    f = {'male': sex, 'female': 1 - sex}
    if age <= 25: t = min(1.25, max(0., (25 - age) / 14)); f.update(child=t, young=1 - t, old=0.)
    else: t = min(1., (age - 25) / 53); f.update(child=0., young=1 - t, old=t)
    f.update(tri(muscle, MUS)); f.update(tri(weight, WEI)); f.update(minheight=max(0., 1 - height * 2), maxheight=max(0., height * 2 - 1), uncommonproportions=max(0., 1 - prop * 2), idealproportions=max(0., prop * 2 - 1))
    s = sum(race); f.update({r: v / s for r, v in zip(RACE, race)}); return f


_M = None
def macros():
    """Таблица общих морфов: M (число, вершины, 3), имена, признаки."""
    b = Base(); L = [(n, t) for n, t in macro_names() if os.path.exists(f'{MH}/targets/{n}.target')]
    d = cached('macros', lambda: {'M': np.stack([target(f'{MH}/targets/{n}.target', b.n) for n, _ in L]).astype(np.float32)})
    global _M
    if _M is None: _M = even(d['M']).astype(np.float32) # у нескольких морфов стороны разошлись на сантиметр
    return _M, L


def body(M, L, **k):
    """Смещения тела для заданных признаков."""
    f = factors(**k); w = np.array([np.prod([f[t] for t in tags]) for _, tags in L], np.float32); on = np.nonzero(w)[0]
    return np.tensordot(w[on], M[on], 1)


class Skel:
    """Скелет модели: у каждой кости начало и конец — средние точки нескольких вершин, поэтому он сам подстраивается под тело."""

    def __init__(s, path=None):
        r = json.load(open(path or MH + '/rigs/default.mhskel')); s.joint = r['joints']; s.bones = r['bones']; s.names = []
        def add(n):
            if n in s.names: return
            q = s.bones[n]['parent']
            if q: add(q)
            s.names.append(n)
        for n in s.bones: add(n)
        s.parent = [s.names.index(s.bones[n]['parent']) if s.bones[n]['parent'] else -1 for n in s.names]

    def points(s, V):
        at = lambda k: V[s.joint[k]].mean(0)
        return np.array([at(s.bones[n]['head']) for n in s.names]), np.array([at(s.bones[n]['tail']) for n in s.names])

    def weights(s, n, path=None):
        """Веса вершин: плотная таблица (вершины, кости)."""
        w = json.load(open(path or MH + '/rigs/default_weights.mhw'))['weights']; W = np.zeros((n, len(s.names)), np.float32)
        for b, L in w.items():
            a = np.array(L); W[a[:, 0].astype(int), s.names.index(b)] = a[:, 1]
        t = W.sum(1); W[t > 0] /= t[t > 0][:, None]; return W


if __name__ == '__main__':
    b = Base(); print('вершин', b.n, 'граней', len(b.F), 'граней тела', (b.G == 'body').sum()); M, L = macros(); print('общих морфов', M.shape, round(M.nbytes / 1e6), 'МБ')
    for nm, k in (('мужчина', dict(sex=1)), ('женщина', dict(sex=0)), ('ребёнок 7', dict(sex=1, age=7)), ('старик', dict(sex=1, age=70)), ('высокий', dict(height=.9))):
        V = b.V + body(M, L, **k); q = V[b.body]; print(nm, 'рост', round(q[:, 1].max() - q[:, 1].min(), 3), 'низ', round(q[:, 1].min(), 3))
