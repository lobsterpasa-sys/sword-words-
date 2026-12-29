"""Движения для игры: куски записей живых людей, сведённые в кольцо, походки с длиной шага, выражения лица."""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import mh, moves

FPS = 30
# имя: (запись, начало, конец, вид) — кадры записи, 120 в секунду; вид: loop — кольцо, once — один раз, walk/run — походка
CLIPS = {
    'stand1': ('77_02', 6, 932, 'loop'), 'stand2': ('113_21', 10, 1360, 'loop'), 'stand3': ('82_08', 6, 930, 'loop'), 'stand4': ('111_28', 1230, 1900, 'loop'), 'stand5': ('137_41', 2250, 3500, 'loop'), 'stand6': ('137_23', 2950, 3650, 'loop'),
    'talk1': ('19_08', 160, 1000, 'loop'), 'talk2': ('19_08', 1000, 2000, 'loop'), 'talk3': ('137_23', 560, 1560, 'loop'), 'talk4': ('137_41', 560, 1760, 'loop'), 'laugh': ('13_14', 1000, 2300, 'loop'), 'wave': ('113_27', 50, 300, 'once'),
    'sit1': ('14_27', 560, 1010, 'loop'), 'sit2': ('113_15', 400, 590, 'loop'), 'sit3': ('13_02', 1480, 1960, 'loop'), 'sit4': ('13_01', 560, 800, 'loop'), 'sit5': ('18_12', 420, 1130, 'loop'), 'sit6': ('14_27', 1840, 2150, 'loop'), 'ground': ('82_05', 260, 960, 'loop'), 'lie': ('113_08', 640, 1200, 'loop'),
    'sweep': ('143_28', 80, 440, 'loop'), 'mop': ('14_13', 700, 1500, 'loop'), 'saw': ('62_03', 430, 1120, 'loop'), 'hammer': ('62_07', 230, 780, 'loop'), 'chop': ('79_01', 100, 500, 'loop'), 'axe': ('80_71', 100, 1010, 'loop'), 'dig': ('79_04', 150, 850, 'loop'), 'dig2': ('80_05', 330, 1080, 'loop'), 'cook': ('79_10', 70, 640, 'loop'), 'craft': ('80_02', 150, 640, 'loop'), 'knead': ('79_09', 180, 680, 'loop'), 'fish': ('80_12', 480, 960, 'loop'), 'aim': ('79_86', 140, 580, 'loop'), 'fiddle': ('79_17', 170, 730, 'loop'), 'drum': ('79_18', 170, 660, 'loop'), 'baby': ('79_89', 90, 720, 'loop'), 'drink': ('13_09', 60, 1080, 'loop'), 'eat': ('79_42', 80, 720, 'loop'), 'spar': ('02_07', 200, 1400, 'loop'), 'clean': ('13_20', 200, 1100, 'loop'),
    'walk1': ('07_01', 20, 316, 'walk'), 'walk2': ('02_01', 5, 343, 'walk'), 'walk3': ('07_12', 5, 263, 'walk'), 'slow': ('07_04', 5, 449, 'walk'), 'slow2': ('08_04', 5, 484, 'walk'), 'heavy': ('35_10', 5, 400, 'walk'), 'happy': ('82_12', 5, 402, 'walk'), 'run1': ('09_01', 2, 140, 'run'), 'jog': ('35_22', 2, 170, 'run'),
}
FACE = ['LeftBrowDown', 'RightBrowDown', 'LeftOuterBrowUp', 'RightOuterBrowUp', 'LeftInnerBrowUp', 'RightInnerBrowUp', 'NoseWrinkler', 'LeftUpperLidOpen', 'RightUpperLidOpen', 'LeftUpperLidClosed', 'RightUpperLidClosed', 'LeftLowerLidUp', 'RightLowerLidUp', 'LeftCheekUp', 'RightCheekUp', 'NasolabialDeepener', 'lowerLipUp', 'lowerLipDown', 'UpperLipUp', 'UpperLipStretched', 'JawDrop', 'LipsKiss', 'MouthLeftPullUp', 'MouthRightPullUp', 'MouthLeftPullSide', 'MouthRightPullSide', 'MouthLeftPullDown', 'MouthRightPullDown']


def ring(F, lo, hi, a0, a1, step=2):
    """Лучшая пара кадров для кольца: похожие места и скорости."""
    n = len(F); v = np.gradient(F, axis=0) * 6; X = np.concatenate([F, v], -1).reshape(n, -1); best = (1e9, 0, n - 1)
    for i in range(a0, a1, step):
        j = np.arange(i + lo, min(i + hi, n), step)
        if len(j): d = ((X[j] - X[i]) ** 2).mean(1); k = d.argmin(); best = min(best, (d[k] - (j[k] - i) * 1e-9, i, int(j[k])))
    return best


def clip(M, name):
    src, a, b, kind = CLIPS[name]; R, root = M.carry(src); b = min(b, len(R) - 1); root = M.ground(R, root); R = R[a:b + 1]; root = root[a:b + 1]; par = M.parent; n = len(R); gait = kind in ('walk', 'run'); key = [M.I[k] for k in ('head', 'wrist.L', 'wrist.R', 'lowerarm01.L', 'lowerarm01.R', 'foot.L', 'foot.R', 'lowerleg01.L', 'lowerleg01.R', 'spine01')]; r0 = M.I['root']
    # повернуть лицом к +Z: у походки — по пути, у стоящего — по тазу
    if gait: d = root[-1] - root[0]; ya = np.arctan2(d[0], d[2])
    else: f = R[:, r0][:, :, 2].mean(0) if name != 'lie' else R[0, M.I['spine01']][:, 1]; ya = np.arctan2(f[0], f[2])
    Q = moves.rot('y', np.array(-ya)); R = Q @ R; root = root @ Q.T; P = M.pose(R, root)[:, key] - root[:, None] * [1, 0, 1]; speed = 0.
    if gait:
        lo, hi = (int(.85 * 120), int(1.45 * 120)) if kind == 'walk' else (int(.55 * 120), int(.95 * 120)); two = n > hi * 1.9 and kind == 'walk'; e, i, j = ring(P, lo * (2 if two else 1), hi * (2 if two else 1), 0, max(n - lo * (2 if two else 1) - 4, 1), 1); cyc = 2 if two else 1
    elif kind == 'loop': e, i, j = ring(P, int(n * .62), n, 0, int(n * .36), 3); cyc = 0
    else: e, i, j, cyc = 0, 0, n - 1, 0
    T = j - i; m = int(min(.30 * 120, T * .2)) if kind != 'once' else 0; L = moves.local(R, par); q = moves.quat(L); q = np.stack([q[i + t] for t in range(T)]); rt = root[i:j].copy()
    if gait: v = (root[j] - root[i]) / T; rt = rt - v * np.arange(T)[:, None] * [1, 0, 1]; speed = float(np.hypot(v[0], v[2]) * 120)
    if m: # конец плавно переходит в то, что было перед началом (или само начало)
        for t in range(m):
            k = (t + 1) / (m + 1); k = k * k * (3 - 2 * k); s = i - m + t
            if s < 0: continue
            off = (root[i] - root[j]) * [1, 0, 1] if not gait else 0; w = T - m + t; q[w] = moves.nlerp(q[w], moves.quat(L[s]), k); g = root[s] if not gait else root[s] - v * (s - i) * [1, 0, 1]; rt[w] = rt[w] * (1 - k) + g * k; void = off
    if not gait and i < m: # перед началом ничего нет — подтянуть конец к началу
        for t in range(m): k = (t + 1) / (m + 1); k = k * k * (3 - 2 * k); w = T - m + t; q[w] = moves.nlerp(q[w], q[0], k * .98); rt[w] = rt[w] * (1 - k) + rt[0] * k
    rt -= rt.mean(0) * [1, 0, 1]
    if gait: # начинать с шага левой ногой
        p = M.pose(moves_global(q, par), rt)[:, M.I['foot.L']]; s = int((p[:, 2] - rt[:, 2]).argmax()); q = np.roll(q, -s, 0); rt = np.roll(rt, -s, 0)
    N = max(2, int(round(T / 120 * FPS))); t = np.arange(N) * T / N; k = t.astype(int); f = (t - k)[:, None]; k1 = (k + 1) % T if kind != 'once' else np.minimum(k + 1, T - 1); qq = moves.nlerp(q[k], q[k1], f[:, None]); rr = rt[k] * (1 - f) + rt[k1] * f; return qq, rr, dict(name=name, n=N, loop=int(kind != 'once'), speed=round(speed, 3), cyc=cyc, err=round(float(np.sqrt(max(e, 0))), 3), sec=round(T / 120, 2))


def moves_global(q, par):
    L = moves.mat(q); G = L.copy()
    for i, p in enumerate(par):
        if p >= 0: G[:, i] = G[:, p] @ L[:, i]
    return G


def faces():
    """Черты выражений: повороты костей лица (вектор: ось × угол) для каждого движения мышц."""
    D = mh.MH + '/poseunits/face-poseunits'; order = json.load(open(D + '.json'))['framemapping']; L = open(D + '.bvh').read().split('\n'); N = []; C = []; O = []
    for i, l in enumerate(L):
        q = l.split()
        if q and q[0] in ('ROOT', 'JOINT'): N.append(q[1])
        elif q and q[0] == 'CHANNELS': C.append(q[2:])
        elif q and q[0] == 'MOTION': break
    A = np.array([[float(v) for v in l.split()] for l in L[i + 3:] if l.strip()]); K = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]]); out = {n: {} for n in order}; c = 0
    for n, ch in zip(N, C):
        R = np.tile(np.eye(3), (len(A), 1, 1))
        for h in ch:
            if h.endswith('rotation'): R = R @ moves.rot(h[0].lower(), np.radians(A[:, c]))
            c += 1
        R = K @ R @ K.T; q = moves.quat(R)
        for f, u in enumerate(order):
            a = 2 * np.arccos(np.clip(q[f, 3], -1, 1))
            if a > .004: out[u][n] = q[f, :3] / max(np.sin(a / 2), 1e-9) * a
    return out


def put(R, X, J):
    M = moves.Man(.5); new = J['bones']; nb = J['nbody']; idx = [M.I[n] for n in new[:nb]]; par = J['parent']; J['hiph'] = round(float(M.H('root')[1] - M.floor), 4); out = []
    for n in CLIPS:
        q, r, d = clip(M, n); G = moves_global(q, M.parent)[:, idx]; Lq = np.zeros((len(q), nb, 4))
        for i in range(nb): Lq[:, i] = moves.quat(G[:, i] if par[i] < 0 else np.swapaxes(G[:, par[i]], 1, 2) @ G[:, i])
        for t in range(1, len(Lq)): s = np.sign((Lq[t] * Lq[t - 1]).sum(-1, keepdims=True)); Lq[t] *= np.where(s < 0, -1, 1)
        A = M.pose(moves_global(q, M.parent), r); low = min(A[:, M.I[b]][:, 1].min() - M.H(b)[1] for b in ('foot.L', 'foot.R', 'toe2-1.L', 'toe2-1.R')) if n not in ('lie', 'ground') and not n.startswith('sit') else 0.; r = r - [0, low, 0]; d['q'] = X.add(np.round(np.swapaxes(Lq, 0, 1) * 32767), 'i2'); d['r'] = X.add(r - [0, M.floor, 0] * 1, 'f4'); out.append(d); print(n, d['sec'], 'с', 'скорость', d['speed'], 'шов', d['err'], 'пол', round(float(low), 3), flush=True)
    J['clips'] = out; F = faces(); J['units'] = [dict(name=u, bone=[new.index(b) for b in F[u] if b in new], rot=X.add([v for b, v in F[u].items() if b in new], 'f4')) for u in FACE]; print('лицо', [len(u['bone']) for u in J['units']])


if __name__ == '__main__':
    import person, folk
    R = person.build(False); X = folk.Box(); new, par, m0, m1, m2, nb, nf = folk.bones(R); X.J.update(bones=new, parent=par, nbody=nb); put(R, X, X.J); print(len(X.b) / 1e6)
