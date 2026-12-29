"""Картинки людей → слои с уровнями уменьшения для сжатия (дальше — folkpack.gd). python3 layers.py [имя…]"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import mh


def down(a): h, w = a.shape[:2]; return a.reshape(h // 2, 2, w // 2, 2, -1).mean((1, 3)) if h > 1 and w > 1 else a.reshape(max(h // 2, 1), -1, w // 2 if w > 1 else 1, 2 if w > 1 else 1, a.shape[-1]).mean((1, 3))


def chain(a, kind):
    """Уровни одного слоя: цвет уменьшается в линейном свете, рельеф остаётся единичным, у волос сохраняется густота."""
    a = a.astype(np.float32) / 255; o = []; sr = kind == 'skin'; cov = (a[..., 1] > .45).mean() if kind == 'hair' else 0
    if sr: a = a ** 2.2
    while True:
        b = a.copy()
        if kind == 'hair' and len(o):
            lo, hi = .5, 4.
            for _ in range(12):
                m = (lo + hi) / 2
                if (b[..., 1] * m > .45).mean() < cov: lo = m
                else: hi = m
            b[..., 1] = np.clip(b[..., 1] * lo, 0, 1)
        if sr: b = b ** (1 / 2.2)
        o.append((np.clip(b, 0, 1) * 255 + .5).astype(np.uint8))
        if a.shape[0] == 1 and a.shape[1] == 1: return o
        a = down(a)


def main(names):
    D = mh.OUT + '/tex'
    for n in names:
        a = np.load(f'{D}/{n}.npy'); L, H, W, C = a.shape
        with open(f'{D}/{n}.rgba', 'wb') as f:
            np.array([L, W, H], '<u4').tofile(f)
            for i in range(L):
                for m in chain(a[i], n):
                    q = np.full(m.shape[:2] + (4,), 255, np.uint8); q[..., :C] = m; q.tofile(f)
        print(n, a.shape)


if __name__ == '__main__': main(sys.argv[1:] or ['skin', 'pore', 'mark', 'fold', 'fab', 'hair'])
