"""Кожа: развёртка плотнее (лицо крупно, под одеждой мелко), мелкий рельеф, брови и щетина отдельными слоями."""
import glob, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
sys.path.insert(0, os.path.dirname(__file__))
import mh, net, clo, fit, hair

SIZE = 1024
# куски прежней развёртки (u0, v0, u1, v1) → место в новой (x0, y0, x1, y1) в точках 1024
ISL = [((.6385, .1795, .9965, .8535), (0, 0, 544, 1024)), ((.3590, .8010, .5560, .9900), (552, 0, 784, 224)), ((.5680, .8020, .7650, .9910), (788, 0, 1020, 224)), ((.0070, .0240, .7540, .8640), (552, 232, 1020, 758)), ((.7560, .8620, .9260, .9900), (552, 766, 684, 866)), ((.0210, .8290, .1930, .9920), (552, 874, 704, 1020)), ((.1960, .8290, .3680, .9920), (712, 874, 864, 1020)), ((.0100, .3650, .0790, .4550), (692, 766, 752, 846)), ((.0840, .3650, .1530, .4550), (760, 766, 820, 846))]
FACE = (.775, .27, .995, .73) # окно лица в прежней развёртке — для бровей и щетины
SKINS = ['young_caucasian_male', 'young_caucasian_female', 'middleage_caucasian_male', 'middleage_caucasian_female', 'old_caucasian_male', 'old_caucasian_female', 'young_african_male', 'young_african_female', 'middleage_african_male', 'old_african_male', 'young_asian_male', 'young_asian_female', 'middleage_asian_male', 'middleage_asian_female', 'young_caucasian_male2', 'young_caucasian_female2']


def islands():
    """Какой кусок развёртки у какого треугольника; карта номеров кусков по новой развёртке."""
    b = mh.Base(); FT = b.FT[b.G == 'body']; T = np.concatenate([FT[:, [0, 1, 2]], FT[:, [0, 2, 3]]]); return b, T


def remap(uv):
    """Прежние координаты (v вниз) → новые 0…1; кусок определяется по попаданию, спорные места — по порядку."""
    o = np.zeros_like(uv); done = np.zeros(len(uv), bool); order = [7, 8, 1, 2, 5, 6, 4, 0, 3]
    for i in order:
        (a, b, c, d), (x, y, z, w) = ISL[i]; m = ~done & (uv[:, 0] >= a) & (uv[:, 0] <= c) & (uv[:, 1] >= b) & (uv[:, 1] <= d); o[m] = np.stack([(x + (uv[m, 0] - a) / (c - a) * (z - x)) / SIZE, (y + (uv[m, 1] - b) / (d - b) * (w - y)) / SIZE], 1); done |= m
    return o


def remap_tri(uv, T):
    """То же, но по кускам целиком (у туловища рамка задевает чужие углы)."""
    lab = net.pieces(T, len(uv)); lab = lab[1] if isinstance(lab, tuple) else lab; lab = lab if len(lab) == len(uv) else None; o = np.zeros_like(uv); tl = lab[T[:, 0]]
    for l in np.unique(tl):
        v = np.unique(T[tl == l]); q = uv[v]; lo, hi = q.min(0), q.max(0); best = None
        for (a, b, c, d), (x, y, z, w) in ISL:
            if lo[0] >= a - 1e-3 and hi[0] <= c + 1e-3 and lo[1] >= b - 1e-3 and hi[1] <= d + 1e-3:
                s = (c - a) * (d - b)
                if best is None or s < best[0]: best = (s, a, b, c, d, x, y, z, w)
        assert best, (lo, hi); _, a, b, c, d, x, y, z, w = best; o[v] = np.stack([(x + (q[:, 0] - a) / (c - a) * (z - x)) / SIZE, (y + (q[:, 1] - b) / (d - b) * (w - y)) / SIZE], 1)
    return o


def pull(img, size=SIZE):
    """Картинка прежней развёртки → новая."""
    h, w = img.shape[:2]; out = np.zeros((size, size, img.shape[2]), np.float32); hit = np.zeros((size, size), bool); k = size / SIZE
    for (a, b, c, d), (x, y, z, q) in ISL:
        X = int(z * k) - int(x * k); Y = int(q * k) - int(y * k); u = (a + (np.arange(X) + .5) / X * (c - a)) * w - .5; v = (b + (np.arange(Y) + .5) / Y * (d - b)) * h - .5; f = max((c - a) * w / X, 1); g = np.meshgrid(v, u, indexing='ij')
        for e in range(img.shape[2]):
            s = gaussian_filter(img[..., e], (f - 1) * .5) if f > 1.2 else img[..., e]; out[int(y * k):int(y * k) + Y, int(x * k):int(x * k) + X, e] = map_coordinates(s, g, order=1, mode='nearest')
        hit[int(y * k):int(y * k) + Y, int(x * k):int(x * k) + X] = True
    return out, hit


def load(name):
    p = [q for q in glob.glob(f'{hair.S}skins/{name}/*.png') if 'thumb' not in q]; q = [x for x in p if 'diffuse' in x.lower()] or p; return np.asarray(Image.open(q[0]).convert('RGB').resize((2048, 2048), Image.LANCZOS)).astype(np.float32) / 255


def clean(img, mask):
    """Под одеждой — ровная кожа: мелочи на туловище стираются, остаётся только плавный тон."""
    m = mask.astype(np.float32); s = 26; w = gaussian_filter(m, s) + 1e-4; o = img.copy()
    for c in range(3): f = gaussian_filter(img[..., c] * m, s) / w; o[..., c] = np.where(mask, f + (img[..., c] - gaussian_filter(img[..., c], 5)) * .35, img[..., c])
    k = gaussian_filter(m, 9)[..., None]; return img * (1 - k) + o * k


def torso():
    """Место туловища от бёдер до ключиц в прежней развёртке — его стираем."""
    b, T = islands(); F = b.F[b.G == 'body']; Tv = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); V = b.V + mh.body(*mh.macros(), sex=.5); c = V[Tv].mean(1); uv = np.stack([b.T[:, 0], 1 - b.T[:, 1]], 1); m = (c[:, 1] > -.22) & (c[:, 1] < .47) & (np.abs(c[:, 0]) < .19); img, hit = net.raster(uv, T[m], np.ones((len(uv), 1)), (1024, 1024)); a = np.asarray(Image.fromarray((hit * 255).astype(np.uint8)).resize((2048, 2048))) > 127; return gaussian_filter(a.astype(np.float32), 6) > .3


def relief(img):
    """Поры и морщины из мелких перепадов яркости: наклон (x, y), впадины."""
    l = img @ np.array([.4, .45, .15], np.float32); d = l - gaussian_filter(l, 7); s = gaussian_filter(np.abs(d), 40) + .012; h = np.clip(gaussian_filter(d, .7) / s * .02, -.05, .05); gx, gy = np.gradient(h, axis=1), np.gradient(h, axis=0); k = 7.; return np.stack([.5 - gx * k, .5 - gy * k, np.clip(.75 + d / s * .12, 0, 1)], -1)


def brows():
    """Брови из набора карточек → картинка прозрачности в окне лица."""
    A = hair.files(); b, T = islands(); F = b.F[b.G == 'body']; Tv = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); out = []; n = 512; uv = np.stack([b.T[:, 0], 1 - b.T[:, 1]], 1); a, c, d, e = FACE; q = np.stack([(uv[:, 0] - a) / (d - a), (uv[:, 1] - c) / (e - c)], 1)
    for sex, name in ((1., 'eyebrow001'), (1., 'eyebrow004'), (1., 'eyebrow009'), (1., 'eyebrow011'), (0., 'eyebrow002'), (0., 'eyebrow006'), (0., 'eyebrow008'), (0., 'eyebrow012')):
        V = b.V + mh.body(*mh.macros(), sex=sex); g = clo.Clo(A[name]); B = g.fit(V); m = ((V[Tv] > B.min(0) - .02) & (V[Tv] < B.max(0) + .02)).any(1).all(1); P, hit = net.raster(q, T[m], corner(V, Tv[m], T[m], len(q)), (n, n), fill=False); im = np.asarray(Image.open(g.tex['diffuseTexture']).convert('RGBA')).astype(np.float32) / 255; bt, bw, dist = fit.closest(P[hit], B, g.T); t = (g.uv[g.T[bt]] * bw[:, :, None]).sum(1); al = im[..., 3] * 1.; al = gaussian_filter(al, im.shape[0] / n * .35); v = map_coordinates(al, [(1 - t[:, 1]) * im.shape[0] - .5, t[:, 0] * im.shape[1] - .5], order=1, mode='nearest'); r = np.zeros((n, n), np.float32); w = P[hit] - (B[g.T[bt]] * bw[:, :, None]).sum(1); nb = net.normals(B, g.T)[g.T[bt[:]][:, 0]]; side = np.linalg.norm(w - nb * (w * nb).sum(1, keepdims=True), axis=1); r[hit] = v * (dist < .014) * np.clip(1.6 - side / .0012, 0, 1); out.append(gaussian_filter(r, .6))
    return out


def corner(V, Tv, T, n):
    A = np.zeros((n, 3)); A[T.ravel()] = V[Tv.ravel()]; return A


def stubble():
    """Где растёт борода: подбородок, щёки, над губой."""
    b, T = islands(); F = b.F[b.G == 'body']; Tv = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); V = b.V + mh.body(*mh.macros(), sex=1.); s = mh.Skel(); h, _ = s.points(V); J = {n: h[i] for i, n in enumerate(s.names)}; a, c, d, e = FACE; uv = np.stack([b.T[:, 0], 1 - b.T[:, 1]], 1); q = np.stack([(uv[:, 0] - a) / (d - a), (uv[:, 1] - c) / (e - c)], 1); n = 512; ok = ((q[T] > -.2) & (q[T] < 1.2)).all((1, 2)); P, hit = net.raster(q, T[ok], corner(V, Tv[ok], T[ok], len(q)), (n, n)); top = V[b.body]; top = top[top[:, 1] > J['neck03'][1]]; nose = top[top[:, 2].argmax()]; x = np.abs(P[..., 0]); y = P[..., 1] - nose[1]; z = P[..., 2]; sm = lambda p, r, v: np.clip((v - p) / (r - p), 0, 1) ** 2 * (3 - 2 * np.clip((v - p) / (r - p), 0, 1)); line = -.018 + np.clip(x - .030, 0, 1) * .95; low = sm(.006, -.008, y - line); lip = 1 - np.exp(-((x / .025) ** 4 + ((y + .042) / .0085) ** 4)); neck = sm(-.150, -.115, y); m = low * lip * neck * (hit * 1.); rng = np.random.default_rng(3); dots = gaussian_filter(rng.random((n * 2, n * 2)), .8).reshape(n, 2, n, 2).mean((1, 3)); dots = (dots - dots.mean()) / dots.std(); spots = gaussian_filter(rng.random((n, n)), 2.2); spots = np.clip(((spots - spots.mean()) / spots.std() - 1.3) * 1.2, 0, 1); return np.clip(gaussian_filter(m, 5) * (.72 + .28 * dots), 0, 1), spots * (1 - gaussian_filter(m, 9)) * np.exp(-((y + .0) / .03) ** 2)


def main():
    D = mh.OUT + '/tex'; os.makedirs(D, exist_ok=True); tm = torso(); A = []; B = []
    from concurrent.futures import ThreadPoolExecutor
    def one(n): i = clean(load(n), tm); a, h = pull(i); r, _ = pull(relief(i), 512); a = np.stack([net.spread(a[..., c:c + 1], h)[..., 0] if False else a[..., c] for c in range(3)], -1); return (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), (np.clip(r, 0, 1) * 255 + .5).astype(np.uint8), a[60:900, 120:420].mean((0, 1))
    with ThreadPoolExecutor(3) as ex: R = list(ex.map(one, SKINS))
    np.save(D + '/skin.npy', np.stack([r[0] for r in R])); np.save(D + '/pore.npy', np.stack([r[1] for r in R[:6]])); marks(D); print('кожа', len(R), [tuple(np.round(r[2], 2)) for r in R])


def marks(D):
    br = brows(); st, sp = stubble(); L = [np.stack([br[i], br[i + 1], st, sp], -1) for i in range(0, 8, 2)]; np.save(D + '/mark.npy', (np.clip(np.stack(L), 0, 1) * 255 + .5).astype(np.uint8))


if __name__ == '__main__': marks(mh.OUT + '/tex') if sys.argv[1:] == ['marks'] else main()
