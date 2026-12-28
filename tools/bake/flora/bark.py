"""Кора: восемь слоёв 1024² (цвет + высота; нормаль, шероховатость, затенение). Береста рисуется."""
import json, urllib.request; from lib import *; import species as sp
def fetch(n):
    d = SRC + '../bark/'; os.makedirs(d, exist_ok=True); H = {'User-Agent': 'asset-fetch/1.0'}; o = {}
    if not all(os.path.exists(f'{d}{n}_{k}.jpg') for k in ('Diffuse', 'nor_gl', 'arm')): j = json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/' + n, headers=H), timeout=60))
    for k in ('Diffuse', 'nor_gl', 'arm', 'Displacement'):
        p = f'{d}{n}_{k}.jpg'
        if not os.path.exists(p):
            if k not in j: continue
            open(p, 'wb').write(urllib.request.urlopen(urllib.request.Request(j[k]['2k' if '2k' in j[k] else '1k']['jpg']['url'], headers=H), timeout=120).read())
        o[k] = Image.open(p)
    return o
def birch(S=1024):
    r = np.random.default_rng(4); f = lambda sx, sy: (lambda n: n / n.std())(ndi.gaussian_filter(r.normal(0, 1, (S, S)), (sy, sx), mode='wrap')); base = np.array([.70, .67, .60]) * (1 + .07 * f(60, 14)[..., None]) * (1 + .035 * f(22, 1.6)[..., None]); base[..., 2] *= 1 - .05 * np.clip(f(80, 50), -1, 1); D = np.zeros((S, S)); H = f(30, 3) * .06
    for _ in range(420):
        x, y = r.uniform(0, S, 2); a, b = r.uniform(8, 60) * r.uniform(.4, 1), r.uniform(1.2, 3.4); X = np.arange(int(x - a * 1.3), int(x + a * 1.3)); Y = np.arange(int(y - b * 3), int(y + b * 3) + 1); g = np.clip(1.25 - ((X[None] - x) / a) ** 2 - ((Y[:, None] - y - .02 * (X[None] - x)) / b) ** 2, 0, 1); ix = np.ix_(Y % S, X % S); D[ix] = np.maximum(D[ix], g * r.uniform(.5, 1))
    for _ in range(9):
        x, y = r.uniform(0, S, 2); a, b = r.uniform(50, 130), r.uniform(18, 55); X = np.arange(int(x - a * 1.4), int(x + a * 1.4)); Y = np.arange(int(y - b * 1.6), int(y + b * 1.6)); n = ndi.gaussian_filter(r.normal(0, 1, (len(Y), len(X))), 5) * 6; dx = np.abs(X[None] - x) / a; g = np.clip((1 - dx ** 1.3 - np.abs(Y[:, None] - y + dx ** 1.5 * b * .9) / b + n * .35) * 2.2, 0, 1); ix = np.ix_(Y % S, X % S); D[ix] = np.maximum(D[ix], g)
    dk = np.array([.05, .042, .035]) * (1 + .3 * f(5, 3)[..., None]); c = base * (1 - D[..., None]) + np.clip(dk, .01, 1) * D[..., None]; h = H - D * .5 + .03 * f(3, 1); gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)); gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)); n = np.dstack([-gx * 2.2, gy * 2.2]); h = (h - h.min()) / (h.max() - h.min())
    return np.dstack([(enc(np.clip(c, 0, 1)) * 255), h * 255]).astype(np.uint8), np.dstack([np.clip(n * .5 + .5, 0, 1) * 255, 165 + 60 * D, 255 - 60 * D]).astype(np.uint8)
def layer(n, S=1024):
    if n == 'birch': return birch(S)
    o = fetch(n); q = lambda k: np.asarray(o[k].convert('RGB').resize((S, S), Image.LANCZOS)); a, nn, m = q('Diffuse'), q('nor_gl'), q('arm'); h = np.asarray(o['Displacement'].convert('L').resize((S, S), Image.LANCZOS)) if 'Displacement' in o else np.full((S, S), 128, np.uint8); c = LIN[a]; g = c.mean(2); lo = np.dstack([ndi.gaussian_filter(c[..., i], 170, mode='wrap') for i in range(3)]); c = c / lo * lo.mean((0, 1)); return np.dstack([(enc(np.clip(c, 0, 1)) * 255).astype(np.uint8), h]), np.dstack([nn[..., 0], nn[..., 1], m[..., 1], m[..., 0]])
if __name__ == '__main__':
    L = [layer(n) for n in sp.BARK]; np.save(TMP + 'bark.npy', np.stack([np.dstack(l) for l in L])); Image.fromarray(np.concatenate([l[0][::2, ::2, :3] for l in L], 1)).save(TMP + 'bark.png')
