"""Ткани и кожа крупным планом: сканы Poly Haven (CC0) и две рисованные — кольчуга и стёганка. Слой: рельеф (x, y), рисунок, шероховатость."""
import json, os, subprocess, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
sys.path.insert(0, os.path.dirname(__file__))
import mh

DL = os.path.dirname(mh.OUT) + '/dl/fabric'; S = 512
# порядок слоёв знает шейдер wear: 0 лён, 1 сукно, 2 кожа, 3 кольчуга, 4 стёганка, 5 мех, 6 бархат, 7 атлас, 8 мешковина, 9 саржа, 10 парча, 11 тонкое полотно
SCAN = {0: 'rough_linen', 1: 'caban', 2: 'fabric_leather_02', 5: 'curly_teddy_natural', 6: 'velour_velvet', 7: 'crepe_satin', 8: 'hessian_230', 9: 'poly_wool_herringbone', 10: 'floral_jacquard', 11: 'terlenka'}


def curl(u, p):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    if not os.path.exists(p): subprocess.run(['curl', '-sfL', '-A', 'asset-fetch/1.0', '--max-time', '90', '-o', p, u], check=True)
    return p


def scan(n):
    j = json.load(open(curl('https://api.polyhaven.com/files/' + n, f'{DL}/{n}.json'))); g = lambda k: next((curl(v['1k'][e]['url'], f'{DL}/{n}_{k}.{e}') for q, v in j.items() if q.lower() == k and '1k' in v for e in ('jpg', 'png') if e in v['1k']), None); im = lambda p, m='RGB': np.asarray(Image.open(p).convert(m).resize((S, S), Image.LANCZOS), np.float32) / 255
    c = im(g('diffuse')) @ np.array([.3, .55, .15], np.float32); nr = im(g('nor_gl')); r = im(g('rough'), 'L') if g('rough') else np.full((S, S), .8, np.float32); a = im(g('ao'), 'L') if g('ao') else np.ones((S, S), np.float32); wrap = lambda x, s: gaussian_filter(x, s, mode='wrap'); l = c * (.6 + .4 * a); l = l / (wrap(l, 90) + 1e-3); l = np.clip(.5 + (l - 1) * .5 * min(1.6, .17 / (l.std() + 1e-3)), 0, 1); return np.stack([nr[..., 0], nr[..., 1], l, r], -1)


def slope(h, k): return .5 - np.clip((np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, -.5, .5), .5 + np.clip((np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k, -.5, .5)


def mail(n=16):
    """Кольчуга: кольца рядами, каждое продето в соседние."""
    q = S * 2; y, x = np.mgrid[0:q, 0:q] / q * n; h = np.zeros((q, q)); 
    for row in range(2):
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                cx = np.floor(x) + dx + .5 + .5 * row; cy = np.floor(y / 1.0) + dy + .5 * row + .25; u, v = x - cx, (y - cy); r = np.hypot(u, v * 1.05); t = 1 - ((r - .52) / .115) ** 2; tilt = (.5 - v * .9 if row == 0 else .5 + v * .9); z = np.where(t > 0, np.sqrt(np.maximum(t, 0)) * .30 + tilt * .55, 0); h = np.maximum(h, z)
    h = np.concatenate([h], 0); d = h.reshape(S, 2, S, 2).mean((1, 3)); nx, ny = slope(gaussian_filter(d, .6, mode='wrap'), 2.2); l = np.clip(.10 + d * .75, 0, 1); return np.stack([nx, ny, l, np.full((S, S), .38)], -1).astype(np.float32)


def quilt(base):
    """Стёганка: набитые валики со строчкой поверх льна."""
    y, x = np.mgrid[0:S, 0:S] / S; n = 6; u = (x * n) % 1; h = np.sqrt(np.clip(1 - (2 * u - 1) ** 2, 0, 1)); st = np.exp(-((u - np.round(u)) / .035) ** 2) * (np.sin(y * 2 * np.pi * 44) > -.35); nx, _ = slope(h, 6.); nx = np.clip(.5 + (nx - .5) * 1.0 + (base[..., 0] - .5) * .8, 0, 1); ny = np.clip(base[..., 1] * .8 + .1, 0, 1); l = np.clip(base[..., 2] * (.52 + .55 * h) + st * .10, 0, 1); return np.stack([nx, ny, l, np.clip(base[..., 3] + .05, 0, 1)], -1)


def main():
    L = [None] * 12
    for i, n in SCAN.items(): L[i] = scan(n); print(i, n, 'рисунок', L[i][..., 2].std().round(3), 'шерох', L[i][..., 3].mean().round(2), flush=True)
    L[3] = mail(); L[4] = quilt(L[0]); a = (np.clip(np.stack(L), 0, 1) * 255 + .5).astype(np.uint8); np.save(mh.OUT + '/tex/fab.npy', a); W = Image.new('RGB', (12 * 128, 256)); [(W.paste(Image.fromarray(np.dstack([l[:128, :128, 0], l[:128, :128, 1], np.full((128, 128), 220, np.uint8)])), (128 * i, 0)), W.paste(Image.fromarray(l[:128, :128, 2]).convert('RGB'), (128 * i, 128))) for i, l in enumerate(a)]; W.save(os.path.dirname(mh.OUT) + '/shots/folk/fab.png')


if __name__ == '__main__': main()
