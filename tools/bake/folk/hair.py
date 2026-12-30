"""Причёски, бороды, ресницы: карточки с прядями на голове. Картинки — только яркость прядей и прозрачность, цвет даёт игра."""
import glob, hashlib, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(__file__))
import mh, net, clo, fit, sew

DL = os.environ.get('MHPACKS', os.path.dirname(mh.OUT) + '/dl'); S = DL + '/legacy-mh_system_CC0/x/'; H = DL + '/legacy-community_hair_pack1_CC0/x/'; VK = DL + '/legacy-RP_Viking_set_CC0/x/'
# имя → (треугольников вблизи, кому: м — мужчинам, ж — женщинам, д — детям; вид)
STYLES = dict(short01=(2600, 'мд', 0), short02=(2400, 'мд', 0), short04=(1050, 'м', 0), short_messy=(1092, 'мжд', 0), hair_05=(3000, 'м', 0), hair1=(836, 'мж', 0), long01=(2800, 'мжд', 0), ponytail01=(3200, 'жд', 0), straight_bangs=(1128, 'мд', 0), bob_blunt=(2000, 'ж', 0), bob_curled_under_bangs=(2600, 'жд', 0), bob_inverted=(2000, 'ж', 0), bob02=(2248, 'мж', 0), Messy_Bun=(3000, 'ж', 0), braid01=(3200, 'жд', 0), unkempt_mhbraidfr=(4000, 'ж', 0), rev_fr_braidbun1=(4000, 'ж', 0), afro01=(2192, 'мж', 0), scalpviking=(2600, 'м', 0), beardviking=(3000, 'м', 1), moustacheviking=(1000, 'м', 1), eyelashes01=(368, 'мжд', 2))
SIZE = 512


def files(): return {os.path.basename(p)[:-6]: p for p in glob.glob(S + '**/*.mhclo', recursive=True) + glob.glob(H + '*/*.mhclo') + glob.glob(VK + '**/*.mhclo', recursive=True)}


def strands(path, size=SIZE, lash=False):
    """Картинка прядей: яркость без общих перепадов, прозрачность; направление прядей в картинке (угол)."""
    im = Image.open(path).convert('RGBA'); a = np.asarray(im.resize((size * 2, size * 2), Image.LANCZOS)).astype(np.float32) / 255; al = a[..., 3]; l = a[..., :3] @ np.array([.35, .5, .15], np.float32); s = size / 10
    if lash: return np.stack([np.full_like(al, .5), al], -1), None
    w = al + 1e-3; m = gaussian_filter(l * w, s) / gaussian_filter(w, s); d = gaussian_filter(np.abs(l - m) * w, s) / gaussian_filter(w, s); n = np.clip(.5 + (l - m) / (d + .012) * .115, 0, 1); q = gaussian_filter(n * w, .8) / gaussian_filter(w, .8); gx = np.gradient(q, axis=1) * al; gy = np.gradient(q, axis=0) * al; J = [gaussian_filter(v, size / 40) for v in (gx * gx, gy * gy, gx * gy)]; ang = .5 * np.arctan2(2 * J[2], J[0] - J[1]) + np.pi / 2
    return np.stack([n, al], -1), ang


def small(t, size=SIZE):
    """Уменьшить вдвое, сохраняя яркость у прозрачных краёв."""
    n, a = t[..., 0], t[..., 1]; f = lambda x: x.reshape(size, 2, size, 2).mean((1, 3)); A = f(a); L = f(n * a) / np.maximum(A, 1e-4)
    for r in (2, 5, 12, 30): k = gaussian_filter(A, r); v = gaussian_filter(L * A, r) / np.maximum(k, 1e-6); m = A < .02; L = np.where(m & (k > 1e-3), v, L)
    return np.clip(np.stack([L, A], -1), 0, 1)


def comb(size=SIZE * 2):
    """Гладко лежащие пряди для причёсок, у которых картинки прядей нет."""
    r = np.random.default_rng(9); g = lambda y, x: (lambda q: q / q.std())(gaussian_filter(r.standard_normal((size, size)), (y, x), mode='wrap')); n = np.clip(.5 + .115 * g(70, 1.3) + .10 * g(120, 5.) + .075 * g(36, .7) + .06 * g(150, 16.), 0, 1); return np.stack([n, np.ones_like(n)], -1).astype(np.float32)


def whorl(P, T, zc):
    """Развёртка от макушки: v — вдоль пряди, u — вокруг (четыре повтора); шов на затылке раздвоен."""
    top = P[:, 1].max(); c = np.array([0, top - .115, zc]); ax = np.array([0, .100, -.055]); ax /= np.linalg.norm(ax); e1 = np.array([1., 0, 0]); e2 = np.cross(ax, e1); d = P - c; d /= np.linalg.norm(d, axis=1, keepdims=True); th = np.arccos(np.clip(d @ ax, -1, 1)); u = np.arctan2(d @ e1, d @ e2) / np.pi * 2; q = np.stack([u, th * .55], 1)[T]; w = (q[..., 0].max(1) - q[..., 0].min(1)) > 2; q[..., 0] = np.where(w[:, None] & (q[..., 0] < 0), q[..., 0] + 4, q[..., 0]); X = np.concatenate([P[T].reshape(-1, 3), q.reshape(-1, 2)], 1); _, a, b = np.unique(np.round(X * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True); return X[a, :3], X[a, 3:], b.ravel().reshape(-1, 3)


def grip(P, C, V, k=6):
    """Держатели: k ближайших точек тела с плавными долями (седьмая — с нулевой)."""
    d, i = cKDTree(V[C]).query(P, k=k + 1); r = d[:, -1:]; w = np.clip(1 - d[:, :-1] / r, 1e-4, 1) ** 2 / (d[:, :-1] + .006) ** 2; return C[i[:, :-1]], w / w.sum(1, keepdims=True)


def sample(V, ok, n, seed=1):
    """n точек поровну по поверхности (самые дальние друг от друга)."""
    I = np.nonzero(ok)[0]; P = V[I]; o = [int(np.random.default_rng(seed).integers(len(I)))]; d = np.linalg.norm(P - P[o[0]], axis=1)
    for _ in range(n - 1): j = int(d.argmax()); o.append(j); d = np.minimum(d, np.linalg.norm(P - P[j], axis=1))
    return I[o]


def dense_on(P, T, uv, al, V, N, near=.012, wide=.013, full=26):
    """Насколько густо волосы лежат на каждой вершине кожи (0…1): по точкам, набросанным на непрозрачные места карточек."""
    rnd = np.random.default_rng(5); e = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); ar = np.linalg.norm(e, axis=1); n = 60000; t = rnd.choice(len(T), n, p=ar / ar.sum()); a, b = rnd.random(n), rnd.random(n); f = a + b > 1; a[f], b[f] = 1 - a[f], 1 - b[f]; w = np.stack([1 - a - b, a, b], 1)[:, :, None]; Q = (P[T[t]] * w).sum(1); u = (uv[T[t]] * w).sum(1) % 1; h = al.shape[0]; Q = Q[al[np.minimum((u[:, 1] * h).astype(int), h - 1), np.minimum((u[:, 0] * h).astype(int), h - 1)] > .4]
    dens = len(Q) / max(ar.sum() / 2, 1e-6); c = np.array([len(q) for q in cKDTree(Q).query_ball_point(V + N * near, wide)]) / (dens * np.pi * wide ** 2); return np.clip(c * 1.6, 0, 1)


def put(R, X, J):
    A = files(); F = fit.Fit(R, .5); V = F.V; full = R['base'].V + mh.body(*mh.macros(), sex=.5); B = R['W'].shape[1]; skin = np.zeros(len(V), bool); skin[np.unique(R['src'])] = True; y = V[:, 1]; hd = R['head'] > .5
    dense = np.nonzero(skin)[0]; ctl = np.concatenate([sample(V, skin & hd, 420), sample(V, skin & ~hd & (y > .1) & (R['hand'] < .1) & (np.abs(V[:, 0]) < .3), 120)]); T0 = R['cage']['skin']; body = (V, T0); layers = []; seen = {}; J['hair'] = []; SN = F.normal(); hs = np.nonzero(skin & (y > F.J['neck01'][1] - .02))[0]; zone = None; sm = net.smoother(T0, len(V)); jh = F.J['neck03'][1]; sh = F.J['clavicle.L'][1]
    for n, (count, who, kind) in STYLES.items():
        c = clo.Clo(A[n]); P = c.fit(full); _, a, b = np.unique(np.round(np.concatenate([P * 1e5, c.uv * 1e5], 1)).astype(np.int64), axis=0, return_index=True, return_inverse=True); P = P[a]; c.uv = c.uv[a]; T = b.ravel()[c.T]; t = c.tex['diffuseTexture']; key = {'bob_curled_under_bangs': 'bob', 'bob_inverted': 'bob', 'bob_blunt': 'bob', 'unkempt_mhbraidfr': 'braid', 'rev_fr_braidbun1': 'braid', 'braid01': 'braid'}.get(n, n)
        flat = n == 'hair_05'
        if flat: P, q, T = whorl(P, T, F.J['head'][2]); c.uv = np.stack([q[:, 0], 1 - q[:, 1]], 1)
        if key not in seen: tx, ang = (comb(), None) if flat else strands(t, lash=kind == 2); seen[key] = (len(layers), ang); layers.append(small(tx))
        lay, ang = seen[key]; uv = np.stack([c.uv[:, 0], 1 - c.uv[:, 1]], 1)
        # кожа под волосами: у корней темнее, как настоящая голова
        root = np.zeros(len(V))
        if kind < 2:
            root[hs] = dense_on(P, T, uv, layers[lay][..., 1], V[hs], SN[hs])
            for _ in range(7): root = root * .5 + (sm @ root) * .5
            if zone is None: zone = np.clip(root * 1.5, 0, 1) # первая причёска — самая короткая: по ней и граница волос
            if kind == 0: root = root * zone
        # нормали: карточка плюс «наружу от головы» — свет ложится мягко
        N = sew.smooth_normals(P, T); q = V[dense]; nd, ni = cKDTree(q).query(P, k=12); out = P - q[ni].mean(1); out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9; ctr = np.array([0, full[R['base'].body][:, 1].max() - .13, F.J['head'][2]]); rad = P - ctr; rad[:, 1] *= .55; rad /= np.linalg.norm(rad, axis=1, keepdims=True) + 1e-9; k = np.clip((.10 - np.abs(P[:, 1] - ctr[1])) / .06, 0, 1)[:, None]; g = rad * k + out * (1 - k); s = np.sign((N * g).sum(1, keepdims=True)); N = N * s * .24 + g; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        # направление прядей
        e1, e2 = P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]; d1, d2 = uv[T[:, 1]] - uv[T[:, 0]], uv[T[:, 2]] - uv[T[:, 0]]; det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(np.abs(det) < 1e-12, 1e-12, det); du = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det[:, None]; dv = (e2 * d1[:, :1] - e1 * d2[:, :1]) / det[:, None]
        if ang is None: a = np.full(len(T), np.pi / 2)
        else: m = uv[T].mean(1) % 1; z = np.exp(2j * ang); h = ang.shape[0]; a = .5 * np.angle(map_coordinates(z.real, [m[:, 1] * h, m[:, 0] * h], order=1, mode='wrap') + 1j * map_coordinates(z.imag, [m[:, 1] * h, m[:, 0] * h], order=1, mode='wrap'))
        g = du * np.cos(a)[:, None] + dv * np.sin(a)[:, None]; g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9; g *= np.where((g * [0, -1, -.3]).sum(1, keepdims=True) < 0, -1, 1); D = np.zeros_like(P)
        for i in range(3): np.add.at(D, T[:, i], g)
        D /= np.linalg.norm(D, axis=1, keepdims=True) + 1e-9; near = cKDTree(P).query(P, k=min(24, len(P)))[1]; D = D * .5 + D[near].mean(1); D /= np.linalg.norm(D, axis=1, keepdims=True) + 1e-9
        shade = sew.ao(P, N, [body, (P, T)], rays=48, size=512) if kind < 2 else np.ones(len(P)); shade = shade * .35 + shade[near].mean(1) * .65 if kind < 2 else shade; C = dense if kind else ctl; I, w = grip(P, C, V); off = P - (V[I] * w[:, :, None]).sum(1); W = (R['W'][I] * w[:, :, None]).sum(1); W2 = np.concatenate([W, np.zeros((len(P), fit.SECT * 2 + 2))], 1); hb = B + fit.SECT * 2
        if kind == 0: # волосы держатся за голову, длинные пряди — за две качающиеся кости
            W2[:] = 0; W2[:, 9] = 1; a = np.clip((jh + .045 - P[:, 1]) / .10, 0, 1); a = a * a * (3 - 2 * a); b = np.clip((sh - .02 - P[:, 1]) / .16, 0, 1); W2[:, 9] = 1 - a; W2[:, hb] = a * (1 - b); W2[:, hb + 1] = a * b
        bi, bw = fit.four(W2); q8 = np.round(w * 255).astype(int); q8[:, 0] += 255 - q8.sum(1); al = layers[lay][..., 1]; L = []; cur = T; at = np.concatenate([N * .4, uv * 3], 1)
        for f in (1, .42, .16, .06):
            want = int(count * f)
            if len(cur) > want: cur = net.simplify(P, cur, want, at, np.ones(5) * (.5 if f > .3 else .2), None, err=.5)
            L.append(cur)
        u = np.unique(np.concatenate([l.ravel() for l in L])); m = -np.ones(len(P), int); m[u] = np.arange(len(u)); L = [m[l] for l in L]
        J['hair'].append(dict(name=n, who=who, kind=kind, layer=lay, n=len(u), h=round(float(F.height), 4), at=X.add(I[u], 'u2'), w=X.add(q8[u], 'u1'), off=X.add(np.round(off[u] * 8192), 'i2'), uv=X.add(np.round(uv[u] * 4096), 'i2'), nor=X.add(np.round(N[u] * 127), 'i1'), tan=X.add(np.round(D[u] * 127), 'i1'), ao=X.add(np.clip(shade[u], 0, 1) * 255, 'u1'), rootat=X.add(np.nonzero(root > .04)[0], 'u2'), root=X.add(root[root > .04] * 255, 'u1'), bone=X.add(bi[u], 'u1'), bw=X.add(bw[u], 'u1'), lods=[X.add(l, 'u2') for l in L])); print(n, len(u), [len(l) for l in L], 'слой', lay, 'корни', int((root > .3).sum()), 'свет', np.round(np.percentile(shade, [10, 50, 90]), 2), flush=True)
    os.makedirs(mh.OUT + '/tex', exist_ok=True); np.save(mh.OUT + '/tex/hair.npy', np.round(np.stack(layers) * 255).astype(np.uint8)); print('картинок прядей', len(layers))


if __name__ == '__main__':
    import person, folk
    R = person.build(); X = folk.Box(); new, par, m0, m1, m2, nb, nf = folk.bones(R); W = np.zeros((len(R['use']), len(new))); np.add.at(W.T, np.array(m0), R['W'].T); R['W'] = W; R['order'] = new; put(R, X, X.J); print(len(X.b))
