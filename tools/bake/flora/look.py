"""Снимки моделей для проверки: python3 look.py лист.png имя[:подробность] …"""
import sys, pickle; from lib import *; import species as sp
def scene(name, lod=0, bare=False):
    o = pickle.load(open(f'{TMP}models/{name}.pkl', 'rb')); w, l = o['lod'][lod]; B = [*np.load(TMP + 'bark.npy', mmap_mode='r'), *np.load(TMP + 'bark2.npy', mmap_mode='r')]; M, D, ix = [], [], {}
    def mat(kind, k):
        if (kind, k) not in ix:
            im = np.array(B[k]) if kind == 'b' else np.load(f'{TMP}leaf_{sp.LEAF[k]}.npy'); im = im.copy(); ix[(kind, k)] = len(M)
            if kind == 'b': im[..., 3] = 255; im[..., 7] = 0
            M.append((im[..., :4], np.dstack([im[..., 4], im[..., 5], np.full(im.shape[:2], 200, np.uint8), im[..., 7]])))
        return ix[(kind, k)]
    for m, kind in ((w, 'b'), (l, 'l')):
        if m is None: continue
        uv = m['uv'] % 1.0 if False else m['uv']; k = int(m['l'][0]); D.append((soup(m['v'], m['n'], uv, m['i'], mat(kind, k), m['t']), m['c'][m['i']][..., 0].mean(1)))
    return o, M, D
if __name__ == '__main__':
    tool(); I = []
    for a in sys.argv[2:]:
        n, _, lod = a.partition(':'); o, M, D = scene(n, int(lod or 0)); H = o['H']; w = max(H * .54, o['R'] * 1.15); im = shoot('look_' + n, M, np.concatenate([d for d, _ in D]), [('c', (0, H * .5, 0), (1, 0, 0), (0, 1, 0), w, w, 1e6, 640, 640, 3)])['c'].astype(np.float32); A = im[..., 3:4] / 255; N = im[..., 4:6] / 127.5 - 1; z = np.sqrt(np.clip(1 - (N ** 2).sum(2), 0, 1)); lit = np.clip(N[..., 0] * -.45 + N[..., 1] * .7 + z * .55, 0, 1)[..., None]; c = LIN[im[..., :3].astype(np.uint8)] * (lit * 2.3 + .9 * (im[..., 6:7] / 255)); I.append((enc(c * A + LIN[np.array([150, 175, 205])] * (1 - A)) * 255).astype(np.uint8))
    c = 3 if len(I) > 4 else len(I); k = (len(I) + c - 1) // c; S = np.zeros((k * 640, c * 640, 3), np.uint8)
    for i, m in enumerate(I): S[i // c * 640:i // c * 640 + 640, i % c * 640:i % c * 640 + 640] = m
    Image.fromarray(S).save(TMP + sys.argv[1])
