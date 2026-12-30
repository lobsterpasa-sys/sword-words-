"""Посмотреть зверя без игры: see.py <порода> <куда.png> [сбоку|морда|спереди|сверху|всё]"""
import os, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'folk'))
import flesh, kinds
from flesh import unit


def ball(c, r, n=18):
    a = np.linspace(0, np.pi, n); b = np.linspace(0, 2 * np.pi, n * 2, endpoint=False); P = np.array([[np.sin(x) * np.cos(y), np.cos(x), np.sin(x) * np.sin(y)] for x in a for y in b]); m = n * 2; T = [(i * m + k, (i + 1) * m + (k + 1) % m, (i + 1) * m + k) for i in range(n - 1) for k in range(m)] + [(i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m) for i in range(n - 1) for k in range(m)]; return np.asarray(c) + P * r, np.array(T)[:, ::-1], P


def build(k, count=None):
    t0 = time.time(); f = k['flesh']; P, T = f.mesh(k['lo'], k['hi'], k['h']); n0 = len(T); N = f.normal(P); T = flesh.lod(P, T, N, count or k['tris'][0] * 4); T, P, N = flesh.tidy(T, P, N); print(k['name'], 'треугольников половины', n0, '→', len(T), 'за %.1f с' % (time.time() - t0)); return P, T, N


def main():
    import look
    name, path = sys.argv[1], sys.argv[2]; views = sys.argv[3].split(',') if len(sys.argv) > 3 else ['сбоку', 'морда', 'спереди', 'сверху']; k = kinds.KINDS[name](); f = k['flesh']; P, T, N = build(k); B, fur, comb, tone = f.dress(P, k['soft'], .01); base = np.array([.56, .47, .37]); white = np.array([.90, .87, .82]); skin = np.array([.62, .38, .34]); C = base * (1 - .5 * np.clip(tone[:, :1], 0, 1)); C = C * (1 - tone[:, 1:2]) + white * tone[:, 1:2]; C = C * (1 - tone[:, 2:3]) + skin * tone[:, 2:3]; p, t, n, c = flesh.whole(P, T, N, C, flip=(0,)); M = [dict(p=p, t=t, n=n, c=c)]
    if k.get('eye'):
        for s in (1, -1):
            e = k['eye']; q, tt, w = ball(np.multiply(e['c'], (s, 1, 1)), e['r']); ax = np.multiply(e['axis'], (s, 1, 1)); d = w @ ax; col = np.where(d[:, None] > .965, .02, np.where(d[:, None] > .55, 1, .1)) * np.array([.62, .60, .16]); M.append(dict(p=q, t=tt, n=w, c=col, gloss=.8))
    J = k['J']; lo, hi = p.min(0), p.max(0); c0 = (lo + hi) / 2; R = np.linalg.norm(hi - lo) / 2; h = np.array(J['head']); hr = np.linalg.norm(np.array(k['hi'])[2] - h[2]) * 1.0; V = {'сбоку': (c0 + np.array([R * 4.2, R * .5, R * .4]), c0, 27), 'спереди': (c0 + np.array([R * 1.3, R * .6, R * 4]), c0, 27), 'сверху': (c0 + np.array([.1 * R, R * 4.2, R * .3]), c0, 27), 'морда': (h + np.array([hr * 2.2, hr * .6, hr * 5.0]), h + np.array([0, 0, hr * .25]), 26), 'сзади': (c0 + np.array([-R * 2.2, R * 1.1, -R * 3.4]), c0, 27)}
    from PIL import Image
    im = []
    for v in views: e, a, fov = V[v]; look.shot(path + '.%d.png' % len(im), M, size=(760, 620), eye=e, to=a, fov=fov, floor=0 if v != 'сверху' else None); im.append(Image.open(path + '.%d.png' % len(im)).copy()); os.remove(path + '.%d.png' % (len(im) - 1))
    w = 2 if len(im) > 1 else 1; o = Image.new('RGB', (760 * w, 620 * ((len(im) + w - 1) // w)))
    for i, x in enumerate(im): o.paste(x, (760 * (i % w), 620 * (i // w)))
    o.save(path)


if __name__ == '__main__': main()
