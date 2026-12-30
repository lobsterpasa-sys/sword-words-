"""Примерочная: наряды на манекене с опущенными руками. python3 rack.py <картинка> [сбоку|сзади|крупно] вещь+вещь… вещь+вещь… (изнутри наружу; вещь:цвет)"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import look, net, wardrobe
from tailor import form

TINT = [(.80, .76, .66), (.30, .40, .58), (.46, .30, .20), (.36, .46, .30), (.60, .28, .22), (.50, .48, .44)]


def dress(items, x=0., yaw=0.):
    """Модели одного наряда. От тела видно только то, что не бывает закрыто: голову, кисти и ноги ниже колен."""
    Z = [np.load(f'{wardrobe.D}/{i.split(":")[0]}.npz') for i in items]; sex = [float(z['sex']) for z in Z if float(z['sex']) != .5]; f = form(sex[0] if sex else 1.); B = f.body_at(1); y = f.V[:, 1] - f.foot; H = f.V[f.b.body][:, 1].max() - f.foot; ok = (y > H * .80) & (f.arm < .5) | (f.W[:, [i for n, i in f.I.items() if n.startswith(('wrist', 'finger', 'metacarpal'))]].sum(1) > .5) | (y < H * .27); T = f.T[ok[f.T].all(1)]; R = np.array([[np.cos(yaw), 0, np.sin(yaw)], [0, 1, 0], [-np.sin(yaw), 0, np.cos(yaw)]]); out = []
    put = lambda P: (P - [0, f.foot, 0]) @ R.T + [x, 0, 0]; out.append(dict(p=put(B), t=T, c=(.74, .56, .46)))
    for k, (i, z) in enumerate(zip(items, Z)): c = i.split(':'); c = [int(c[1][q:q + 2], 16) / 255 for q in (0, 2, 4)] if len(c) > 1 else TINT[(k + 1) % 6 if len(items) > 1 else 1]; P = z['P']; out.append(dict(p=put(P + net.normals(P, z['T']) * .0012 * k), t=z['T'], c=c))
    return out


if __name__ == '__main__':
    a = sys.argv[2:]; mode = a.pop(0) if a[0] in ('сбоку', 'сзади', 'крупно', 'голова') else ''; yaw = dict(сбоку=1.0, сзади=2.7, голова=.35).get(mode, .0); n = len(a); s = dict(голова=.50, крупно=.62).get(mode, .86); M = sum((dress(q.split('+'), (i - (n - 1) / 2) * s, yaw) for i, q in enumerate(a)), []); w = n * s
    if mode in ('крупно', 'голова'): look.shot(sys.argv[1], M, (max(400, int(w * 700)), 620 if mode == 'голова' else 760), (0, 1.55, 6.), (0, 1.52 if mode == 'голова' else 1.25, 0), 9 if mode == 'голова' else 10.2, floor=0.)
    else: look.shot(sys.argv[1], M, (int(w * 480), 960), (0, 1.25, 9.), (0, .90, 0), 12.6, floor=0.)
