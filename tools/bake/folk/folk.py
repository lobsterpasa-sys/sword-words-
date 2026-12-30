"""Собрать людей в один файл игры: тело, лица, одежда, причёски, движения. python3 folk.py <папка данных>"""
import json, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import mh, net, person, fit, sew, look, skin as skins, hats

OUT = mh.OUT; WEAR = OUT + '/wear'
# порядок костей: тело, потом пальцы, потом лицо (дальним людям последние не нужны)
BODY = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head'] + [n + s for s in ('.L', '.R') for n in ('clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist')] + [n + s for s in ('.L', '.R') for n in ('upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot', 'toe2-1')]
# вещь → (основа для привязки, юбка с какой силой, запас закрытия, число треугольников, размер картинки)
KIND = dict(tunic=('tights skirt', 1), shirt=('tights skirt', 1), rolled=('tights skirt', 1), rolled0=('tights skirt', 1), linen=('tights skirt', 1), shift=('tights skirt', 1), longtunic=('tights skirt', 1), robe=('tights skirt', 1), gambeson=('tights skirt', 1), mail=('tights skirt', 1), vest=('tights skirt', 1), jerkin=('tights skirt', 1), mantle=('tights', 0), tabard=('tights skirt', 1), kaftan=('tights skirt', 1), cote=('tights skirt', 1), surcoat=('tights skirt', 1), kirtle=('tights skirt', 1), gown=('tights skirt', 1), blouse=('tights skirt', 1), skirt=('tights skirt', 1), bodice=('tights', 0), dress3=('tights skirt', 1), cloak=('tights skirt', 1), apron=('tights skirt', 1), bib=('tights skirt', 1), wapron=('tights skirt', 1), trousers=('tights', 0), salvar=('tights', 0), hose=('tights', 0), shoes=('skin', 0), boots=('skin tights', 0), ankle=('skin tights', 0))
KIND.update({n: ('skin tights', 0) for n in hats.SOFT}); KIND.update({n: ('skin', 0) for n in hats.RIGID})
COUNT = dict(straw=760, felt=700, furhat=700, turban=900, kettle=640, nasal=700, crown=620, circlet=300, roundcap=420, coif=720, kerchief=1000, wimple=1300, hood=1500, coifmail=1400, shoes=900, ankle=1000, boots=1300, hose=900, trousers=2200, salvar=2600, bodice=1100, vest=1500, jerkin=1700, apron=800, bib=1500, wapron=1000, mantle=1700, skirt=2600, robe=4600, gown=4800, kirtle=4400, dress3=4600, kaftan=4600, cloak=2800)


BELT = dict(tunic=1.04, longtunic=1.02, robe=1.03, gambeson=1.03, mail=1.03, jerkin=1.04, tabard=1.03, kaftan=1.04, cote=.98, surcoat=1.02, gown=.96, dress3=.98) # высота пояса над полом у манекена
RING = 40


def ring(P, T, y):
    """Обхват вещи на высоте y: для каждого угла — точка на треугольнике (три вершины и доли)."""
    c = P[np.abs(P[:, 1] - y) < .03]; c = c[np.abs(c[:, 0]) < .24][:, 2]; cz = (c.min() + c.max()) / 2; E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); a, b = P[E[:, 0]], P[E[:, 1]]; m = (a[:, 1] - y) * (b[:, 1] - y) < 0; E = E[m]; a = a[m]; b = b[m]; t = (y - a[:, 1]) / (b[:, 1] - a[:, 1]); q = a + (b - a) * t[:, None]; r = np.hypot(q[:, 0], q[:, 2] - cz); m = r < .30; E, t, q, r = E[m], t[m], q[m], r[m]; an = np.arctan2(q[:, 0], q[:, 2] - cz); I = []; W = []
    for k in range(RING):
        d = np.abs((an - k / RING * 2 * np.pi + np.pi) % (2 * np.pi) - np.pi); j = np.nonzero(d < .13)[0]; j = j if len(j) else np.argsort(d)[:3]; i = j[np.argmax(r[j] - d[j] * .05)]; I.append(E[i]); W.append([1 - t[i], t[i]])
    return np.array(I), np.array(W)


class Box:
    """Один большой кусок байтов и описание, что где лежит."""

    def __init__(s): s.b = bytearray(); s.J = {}

    def add(s, a, t):
        a = np.ascontiguousarray(a, t); s.b += b'\0' * (-len(s.b) % 4); o = len(s.b); s.b += a.tobytes(); return [o, int(a.size)]


def sewn(name, size=512): # P — как лежит при опущенных руках, A — при разведённых
    """Вещь в игровом виде (из запаса, если уже готова)."""
    src = f'{WEAR}/{name}.npz'; dst = f'{WEAR}/{name}.sewn.npz'
    if os.path.exists(dst) and os.path.getmtime(dst) > max(os.path.getmtime(src), os.path.getmtime(sew.__file__)): return np.load(dst)
    z = np.load(src); P, P0, T = z['P'], z['P0'], z['T']; maps = [(z['u'][i], z['v'][i], z['per'][i]) for i in range(len(z['per']))]; g = sew.garment(P, P0, T, (z['lab'], maps), COUNT.get(name, 3600), size, lods=(.32, .10, .030)); d = fit.distance(P, T); idx = g['src']; hi = g['high']; f = sew.weld(P[idx], g['L'][0])
    # расстояние до края — для каймы и вышивки
    F = hi[1]; H = hi[0]; k = np.round(H * 2e5).astype(np.int64); q = np.round(P * 2e5).astype(np.int64); from scipy.spatial import cKDTree; dd = d[cKDTree(P).query(H)[1]]; e, _ = net.raster(hi[3], F, dd[:, None], (size, size)); void = (f, k, q)
    np.savez(dst, P=g['P'], N=g['N'], uv=g['uv'], tex=np.concatenate([g['tex'], e], -1).astype(np.float32), metres=g['metres'], sex=z['sex'], src=idx, A=(z['A'] if 'A' in z.files else P)[idx], **{f'L{i}': l for i, l in enumerate(g['L'])}); return np.load(dst)


def bones(R):
    """Новый порядок костей и замена мелких на крупные для дальних уровней."""
    n = R['skel'].names; par = {a: (n[p] if p >= 0 else None) for a, p in zip(n, R['skel'].parent)}; drop = lambda a: a.startswith(('metacarpal', 'breast', 'pelvis', 'tongue')) or (a.startswith('toe') and not a.startswith('toe2-1')); fing = [a for a in n if a.startswith('finger')]; face = [a for a in n if a not in BODY and a not in fing and not drop(a)]; new = BODY + fing + face; at = {a: i for i, a in enumerate(new)}
    def up(a, ok):
        while a not in ok:
            if a.startswith('toe') and 'toe2-1' + a[-2:] in ok: return 'toe2-1' + a[-2:]
            a = par[a]
        return a
    m0 = [at[up(a, at)] for a in n]; B2 = set(BODY + fing); m1 = [at[up(a, B2)] for a in new]; m2 = [at[up(a, set(BODY))] for a in new]
    def pa(a): p = par[a]; return at[up(p, at)] if p else -1
    return new, [pa(a) for a in new], m0, m1, m2, len(BODY), len(BODY) + len(fing)


def eyeball(R, X, fitm):
    """Глаз: круглая сетка с направлением от зрачка вместо развёртки."""
    b = R['base']; at = R['at']; out = []
    for g in ('helper-l-eye', 'helper-r-eye'):
        T = net.fan(b.F[b.G == g]); u = np.unique(T); V = b.V[u]; c = V.mean(0); r = np.linalg.norm(V - c, axis=1).mean(); m = {v: i for i, v in enumerate(u)}; T = np.vectorize(m.get)(T); out.append((at[u], (V - c)[:, :2] / r, T, (V - c)[:, 2] / r))
    return out


def main(D):
    from PIL import Image
    R = person.build(); X = Box(); J = X.J; new, par, m0, m1, m2, nb, nf = bones(R); R['order'] = new; B = len(new); J.update(bones=new, parent=par, nbody=nb, nfing=nf, far1=m1, far2=m2, K=person.K); use = R['use']; W = np.zeros((len(use), B)); np.add.at(W.T, np.array(m0), R['W'].T); R['W'] = W
    J['mean'] = X.add(R['mean'], 'f4'); sc = np.abs(R['basis']).max((1, 2)) / 32000; J['bscale'] = X.add(sc, 'f4'); J['basis'] = X.add(np.round(R['basis'] / sc[:, None, None]), 'i2'); J['coef'] = X.add(R['coef'], 'f4'); J['n'] = len(use)
    names = sorted({t for _, q in R['tags'] for t in q}); J['factors'] = names; J['tags'] = [[names.index(t) for t in q] for _, q in R['tags']]
    # суставы — средние точки своих вершин, поэтому тоже складываются из форм
    sk = R['skel']; ji = {v: i for i, v in enumerate(R['joints'])}; mean = []; basis = []
    for a in new: q = [ji[v] for v in sk.joint[sk.bones[a]['head']]]; mean.append(R['jmean'][q].mean(0)); basis.append(R['jbasis'][:, q].mean(1))
    J['jmean'] = X.add(np.array(mean), 'f4'); J['jbasis'] = X.add(np.stack(basis, 1), 'f4'); bi, bw = fit.four(W); J['bone'] = X.add(bi, 'u1'); J['weight'] = X.add(bw, 'u1'); R['four'] = (bi, bw); R['par'] = par; import tailor; from scipy.spatial.transform import Rotation; J['hang'] = X.add(np.array([Rotation.from_matrix(tailor.hanging(a)).as_quat() for a in new]), 'f4') # стойка примерки
    # черты лица
    S = person.sliders(); L = []
    for n, q in S.items():
        o = {'n': n}
        for s, key in ((-1, 'a'), (1, 'b')):
            if not q[s]: continue
            d = mh.even(sum(mh.target(f, R['base'].n) for f in q[s]))[use]; i = np.nonzero(np.abs(d).max(1) > 2e-5)[0]
            if not len(i): continue
            k = np.abs(d[i]).max() / 32000; o[key] = X.add(i, 'u2') + X.add(np.round(d[i] / k), 'i2')[:1] + [float(k)]
        L.append(o)
    J['face'] = L
    # кожа
    src = R['src']; R['uv'] = skins.remap_tri(np.stack([R['uv'][:, 0], 1 - R['uv'][:, 1]], 1), R['lods'][0]); at = np.load(OUT + '/tex/skin.npy'); q = np.clip((R['uv'] * at.shape[1]).astype(int), 2, at.shape[1] - 3); tone = sum(at[:, q[:, 1] + i, q[:, 0] + j].astype(np.float32) for i in (-2, 0, 2) for j in (-2, 0, 2)) / 9; J['tone'] = X.add(np.round(tone), 'u1'); J['skins'] = skins.SKINS; J['faceuv'] = [float(v) for v in skins.remap(np.array([[skins.FACE[0], skins.FACE[1]], [skins.FACE[2] - 1e-6, skins.FACE[3]]])).ravel()]; J['skin'] = dict(n=len(src), at=X.add(src, 'u2'), uv=X.add(np.clip(R['uv'], 0, 1) * 65535, 'u2'), lods=[X.add(l, 'u2') for l in R['lods']]); J['eyes'] = [dict(at=X.add(a, 'u2'), d=X.add(np.concatenate([d, z[:, None]], 1) * 127, 'i1'), tri=X.add(t, 'u2'), n=len(a)) for a, d, t, z in eyeball(R, X, None)]
    b = R['base']; feet = b.V[b.body][:, 1].argmin(); J['sole'] = int(np.argmin(np.where(R['foot'] > .5, R['mean'][:, 1], 9))); top = R['mean'][:, 1].argmax(); J['crown'] = int(top); void = feet
    # одежда
    F = fit.Fit(R, .5); ca = np.unique(R['cage']['tights']); ft, fw, _ = fit.closest(F.V[ca], F.V, R['cage']['skin']); J['over'] = [X.add(ca, 'u2'), X.add(R['cage']['skin'][ft], 'u2'), X.add(np.round(fw * 255), 'u1')] # где у основы ближайшая кожа
    J['cage'] = X.add(np.concatenate([R['cage'][c] for c in ('skin', 'tights', 'skirt')]), 'u2')
    layers = []; J['wear'] = []; fits = {}
    for n in sorted(KIND):
        if not os.path.exists(f'{WEAR}/{n}.npz'): print('нет', n); continue
        z = sewn(n); sex = float(z['sex']); F = fits[sex] if sex in fits else fits.setdefault(sex, fit.Fit(R, sex).stand()); P, A, T = z['P'], z['A'], z['L0']; cage, sk1 = KIND[n]; first, inv = sew.weld(P, T); part = pieces(n, z['src']); I, w, off, Bw = seat(F, A[first]) if n in hats.RIGID else F.bind(A[first], inv[T], cage.split(), smooth=24 if n in hats.SOFT else 10, part=part[first]); I, w, off, Bw = I[inv], w[inv], off[inv], Bw[inv]; Bw = F.skirt(A, Bw, B, hang=(part != 1).astype(float)) if sk1 else Bw; bi, bw = fit.four(Bw); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); off = P - (F.D[I] * (q / 255.)[:, :, None]).sum(1) # отступы — в стойке примерки
        src = np.load(f'{WEAR}/{n}.npz'); sx = z['tex'].shape[0]; ti = np.clip((z['uv'] % 1 * sx).astype(int), 0, sx - 1); tv = z['tex'][ti[:, 1], ti[:, 0]]; more = dict(ao=X.add(np.clip(tv[:, 2], 0, 1) * 255, 'u1'), edge=X.add(np.clip(tv[:, 3] / .12, 0, 1) * 255, 'u1'))
        if n in BELT: bi2, bw2 = ring(P, T[(part[T] != 1).all(1)], BELT[n] + F.floor); more['belt'] = X.add(np.concatenate([bi2, np.round(bw2 * 1000).astype(int)], 1), 'u2')
        cv = F.covers(src['A'] if 'A' in src.files else src['P'], src['T'], reach=.22 if sk1 else .06, low=.10 if sk1 else None) if n not in hats.RIGID else under(F, n); cv = ears_in(F, cv) if n in hats.SOFT else cv; layers.append(sew.picture(z['tex'])); e = np.clip(z['tex'][..., 3] / .12, 0, 1); layers[-1][..., 3] = e * 255
        J['wear'].append(dict(name=n, sex=sex, n=len(P), h=round(float(F.height), 4), at=X.add(I, 'u2'), w=X.add(q, 'u1'), off=X.add(np.round(off * 8192), 'i2'), uv=X.add(np.clip(z['uv'], 0, 1) * 65535, 'u2'), bone=X.add(bi, 'u1'), bw=X.add(bw, 'u1'), weld=X.add(first[inv], 'u2'), lods=[X.add(z[f'L{i}'], 'u2') for i in range(4)], cover=X.add(np.where(cv > 0, np.clip(np.round(cv / .12 * 255), 1, 255), 0), 'u1'), hat=1 if n in hats.SOFT else .6 if n in hats.RIGID and hats.BAND[n] < 1 else 0, margin=.020 if n not in ('shoes', 'boots', 'ankle', 'hose', 'trousers', 'salvar') else .014, metres=round(float(z['metres']), 4), layer=len(layers) - 1, **more)); print(n, len(P), [len(z[f'L{i}']) for i in range(4)], 'закрыто', int((cv > .034).sum()), flush=True)
    os.makedirs(OUT + '/tex', exist_ok=True); np.save(OUT + '/tex/fold.npy', np.stack(layers)); extra(R, X, J)
    j = json.dumps(J, ensure_ascii=False, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); raw = np.array([0x314b4c46, len(j)], '<u4').tobytes() + j + bytes(X.b); open(D + '/folk.raw', 'wb').write(raw); subprocess.run(['node', '-e', "const z=require('zlib'),f=require('fs'),b=f.readFileSync(process.argv[1]),c=z.zstdCompressSync(b,{params:{[z.constants.ZSTD_c_compressionLevel]:19}}),h=Buffer.alloc(8);h.write('PKZ1',0);h.writeUInt32LE(b.length,4);f.writeFileSync(process.argv[2],Buffer.concat([h,c]));console.log('folk.bin',(b.length/1e6).toFixed(1),'→',(c.length/1e6).toFixed(1),'МБ')", D + '/folk.raw', D + '/folk.bin'], check=True); os.remove(D + '/folk.raw')


def seat(F, P):
    """Жёсткий убор сидит на черепе: шесть редких держателей, одна кость — голова."""
    import hair
    I, w = hair.grip(P, hats.scalp(F), F.V); B = np.zeros((len(P), F.R['W'].shape[1])); B[:, F.R['order'].index('head')] = 1; return I, w, P - (F.V[I] * w[:, :, None]).sum(1), B


def under(F, n):
    """Под жёстким убором закрыто всё выше его линии."""
    top = F.V[np.unique(F.R['src'])][:, 1].max(); y = F.V[:, 1] - (top - .118); return np.where((F.R['head'] > .5) & (y > hats.BAND[n] + .010), np.clip((y - hats.BAND[n] - .010) * 1.6 + .012, 0, .12), 0.)


def ears_in(F, cv):
    top = F.V[np.unique(F.R['src'])][:, 1].max(); C = np.array([0, top - .118, F.J['head'][2]]); return np.where(hats.ears(F.V, C) & (F.R['head'] > .5), .12, cv)


def pieces(name, src):
    """Рукав (1) или стан (2) у каждой вершины; 0 — вещь из одного куска."""
    z = np.load(f'{WEAR}/{name}.npz')
    if 'lab' not in z.files or len(np.unique(z['lab'])) != 3 or len(z['lab']) != len(z['T']): return np.zeros(len(src), int)
    L = np.zeros(len(z['P']), int)
    for l in (1, 2, 0): L[z['T'][z['lab'] == l].ravel()] = 1 if l else 2
    return L[src]


def extra(R, X, J):
    """Причёски и движения добавляют свои части, если они уже готовы."""
    for m in ('hair', 'acts'):
        if os.path.exists(f'{os.path.dirname(os.path.abspath(__file__))}/{m}.py'): __import__(m).put(R, X, J)


if __name__ == '__main__': main(sys.argv[1])
