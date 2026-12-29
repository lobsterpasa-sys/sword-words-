"""Просмотр моделей: look.shot(файл, модели, камера…). Модель: dict(p, t, n, uv, c, tex, kind) — kind 0 обычная, 1 с дырами по прозрачности, 2 кожа."""
import os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import mh, net

HERE = os.path.dirname(os.path.abspath(__file__))


def shot(path, meshes, size=(900, 1200), eye=(0, 0.3, 4.2), to=(0, 0.05, 0), fov=26, sun=(0.55, 0.75, 0.65), floor=None):
    from PIL import Image
    exe = mh.OUT + '/look'; src = HERE + '/look.cpp'
    if not os.path.exists(exe) or os.path.getmtime(exe) < os.path.getmtime(src): subprocess.run(['g++', '-O3', '-march=native', '-fopenmp', src, '-o', exe], check=True)
    P = np.concatenate([m['p'] for m in meshes]); lo, hi = P.min(0), P.max(0); ce = (lo + hi) / 2; R = np.linalg.norm(hi - lo) / 2 * 1.05; meshes = list(meshes)
    if floor is not None: k = R * 3; meshes.append(dict(p=np.array([[-k, floor, -k], [k, floor, -k], [k, floor, k], [-k, floor, k]]), t=np.array([[0, 2, 1], [0, 3, 2]]), c=(0.42, 0.41, 0.4)))
    f = path + '.in'
    with open(f, 'wb') as o:
        np.array([size[0], size[1], len(meshes), 0], np.int32).tofile(o); np.array([*eye, *to, fov, *sun, R, *ce] + [0] * 10, np.float32).tofile(o)
        for m in meshes:
            p, t = m['p'], m['t']; n = m.get('n'); n = net.normals(p, t) if n is None else n; c = np.asarray(m.get('c', (0.8, 0.8, 0.8)), np.float32); c = np.broadcast_to(c, (len(p), 3)); uv = m.get('uv'); uv = np.zeros((len(p), 2)) if uv is None else uv; x = m.get('tex'); w = h = 0
            if x is not None:
                x = np.asarray(Image.open(x).convert('RGBA') if isinstance(x, str) else x, np.uint8); h, w = x.shape[:2]
            x2 = m.get('nmap'); h2, w2 = x2.shape[:2] if x2 is not None else (0, 0); np.array([len(p), len(t), w, h, m.get('kind', 0), w2, h2], np.int32).tofile(o); np.array([m.get('gloss', 0.05)], np.float32).tofile(o)
            for a in (p, n, uv, c): np.ascontiguousarray(a, np.float32).tofile(o)
            np.ascontiguousarray(t, np.int32).tofile(o)
            if x is not None: x.tofile(o)
            if x2 is not None: x2.tofile(o)
    subprocess.run([exe, f, path + '.ppm'], check=True); Image.open(path + '.ppm').save(path); os.remove(f); os.remove(path + '.ppm')
