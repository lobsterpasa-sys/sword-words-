"""Движения живых людей (CMU Motion Capture) на наш скелет: повороты костей от исходной стойки, путь таза, длина шага."""
import os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import mh

REPO = os.environ.get('CMU', '/home/user/una-dinosauria/cmu-mocap'); DIR = os.path.dirname(mh.OUT) + '/mocap'; UNIT = 0.0254 / 0.45


# ——— повороты: матрицы и кватернионы (x, y, z, w) ———
def rot(ax, a): c, s = np.cos(a), np.sin(a); o, z = np.ones_like(a), np.zeros_like(a); M = {'x': [o, z, z, z, c, -s, z, s, c], 'y': [c, z, s, z, o, z, -s, z, c], 'z': [c, -s, z, s, c, z, z, z, o]}[ax]; return np.stack(M, -1).reshape(np.shape(a) + (3, 3))


def quat(R):
    """Матрицы → кватернионы."""
    R = np.asarray(R); m = R.reshape(-1, 3, 3); K = np.zeros((len(m), 4, 4)); a = m; K[:, 0, 0] = a[:, 0, 0] - a[:, 1, 1] - a[:, 2, 2]; K[:, 1, 1] = a[:, 1, 1] - a[:, 0, 0] - a[:, 2, 2]; K[:, 2, 2] = a[:, 2, 2] - a[:, 0, 0] - a[:, 1, 1]; K[:, 3, 3] = a[:, 0, 0] + a[:, 1, 1] + a[:, 2, 2]
    for i, j, v in ((0, 1, a[:, 0, 1] + a[:, 1, 0]), (0, 2, a[:, 0, 2] + a[:, 2, 0]), (1, 2, a[:, 1, 2] + a[:, 2, 1]), (0, 3, a[:, 2, 1] - a[:, 1, 2]), (1, 3, a[:, 0, 2] - a[:, 2, 0]), (2, 3, a[:, 1, 0] - a[:, 0, 1])): K[:, i, j] = K[:, j, i] = v
    w, v = np.linalg.eigh(K / 3); q = v[:, :, -1]; q *= np.where(q[:, 3:] < 0, -1, 1); return q.reshape(R.shape[:-2] + (4,))


def mat(q): q = q / np.linalg.norm(q, axis=-1, keepdims=True); x, y, z, w = np.moveaxis(q, -1, 0); return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(q.shape[:-1] + (3, 3))


def nlerp(a, b, t): d = (a * b).sum(-1, keepdims=True); q = a * (1 - t) + b * np.where(d < 0, -1, 1) * t; return q / np.linalg.norm(q, axis=-1, keepdims=True)


def half(A, B, t=.5): return mat(nlerp(quat(A), quat(B), t))


def frame(d, s):
    """Тройка осей: вдоль d, поперёк в плоскости с s."""
    d = d / np.linalg.norm(d); s = s - d * (s @ d); s = s / np.linalg.norm(s); return np.stack([d, s, np.cross(d, s)], 1)


def align(d, s, D, S): return frame(np.array(D, float), np.array(S, float)) @ frame(np.array(d, float), np.array(s, float)).T


def twist(R, d, k):
    """Доля k вращения R вокруг оси d (остальное отбрасывается)."""
    q = quat(R); t = (q[..., :3] * d).sum(-1); n = np.sqrt(t * t + q[..., 3] ** 2) + 1e-12; a = 2 * np.arctan2(t / n, q[..., 3] / n); a = (a + np.pi) % (2 * np.pi) - np.pi; a = a * k; h = np.concatenate([np.sin(a / 2)[..., None] * d, np.cos(a / 2)[..., None]], -1); return mat(h)


def read(name):
    """Запись 02_01 → имена суставов, родители, смещения, общие повороты (кадры, суставы), путь таза; 120 кадров в секунду."""
    os.makedirs(DIR, exist_ok=True); f = f'{DIR}/{name}.bvh'
    if not os.path.exists(f):
        s = name.split('_')[0]; t = subprocess.run(['git', '-C', REPO, 'show', f'HEAD:data/{int(s):03d}/{name}.bvh'], capture_output=True, check=True).stdout; open(f, 'wb').write(t)
    L = open(f).read().split('\n'); N = []; P = []; O = []; stack = []; last = -1; i = 0
    for i, l in enumerate(L):
        q = l.split()
        if not q: continue
        if q[0] in ('ROOT', 'JOINT'): N.append(q[1]); P.append(stack[-1] if stack else -1); O.append([0, 0, 0]); last = len(N) - 1
        elif q[0] == 'End': N.append(N[last] + '_end'); P.append(last); O.append([0, 0, 0]); last = len(N) - 1
        elif q[0] == '{': stack.append(last)
        elif q[0] == '}': stack.pop()
        elif q[0] == 'OFFSET': O[last] = [float(v) for v in q[1:4]]
        elif q[0] == 'MOTION': break
    A = np.array([[float(v) for v in l.split()] for l in L[i + 3:] if l.strip()]); J = [k for k, n in enumerate(N) if not n.endswith('_end')]; pos = A[:, :3] * UNIT; e = np.radians(A[:, 3:]).reshape(len(A), -1, 3); G = np.zeros((len(A), len(N), 3, 3))
    for c, k in enumerate(J): r = rot('z', e[:, c, 0]) @ rot('y', e[:, c, 1]) @ rot('x', e[:, c, 2]); G[:, k] = r if P[k] < 0 else G[:, P[k]] @ r
    for k, n in enumerate(N):
        if n.endswith('_end'): G[:, k] = G[:, P[k]]
    return N, P, np.array(O) * UNIT, G, pos


class Man:
    """Наш скелет в исходной стойке и перевод с чужого."""

    def __init__(s, sex=.5):
        b = mh.Base(); M, L = mh.macros(); s.sk = mh.Skel(); V = b.V + mh.body(M, L, sex=sex); s.head, s.tail = s.sk.points(V); s.I = {n: i for i, n in enumerate(s.sk.names)}; s.parent = np.array(s.sk.parent); s.floor = V[b.body][:, 1].min(); s.V = V; H = lambda n: s.head[s.I[n]]; s.H = H; s.A = {}
        for k, g in (('L', 1.), ('R', -1.)):
            X = np.array([g, 0, 0]); up, fo = H('lowerarm01.' + k) - H('upperarm01.' + k), H('wrist.' + k) - H('lowerarm01.' + k); n = np.cross(up, fo) * g; hd = H('finger3-1.' + k) - H('wrist.' + k); th = H('finger2-1.' + k) - H('finger5-1.' + k); s.A['up' + k] = align(up, n, X, [0, -1, 0]); s.A['fo' + k] = align(fo, n, X, [0, -1, 0]); s.A['ha' + k] = align(hd, th, X, [0, 0, 1])

    def carry(s, name):
        """Перенести запись: повороты каждой кости от стойки (кадры, кости, 3, 3) и место таза."""
        N, P, O, G, pos = read(name); J = {n: i for i, n in enumerate(N)}; g = lambda n: G[:, J[n]]; T = len(G); B = len(s.sk.names); R = np.tile(np.eye(3), (T, B, 1, 1)); H = s.H; has = np.zeros(B, bool)
        def put(n, r): R[:, s.I[n]] = r; has[s.I[n]] = True
        h = g('Hips'); lb, sp, s1 = g('LowerBack'), g('Spine'), g('Spine1'); put('root', h); put('spine05', half(h, lb)); put('spine04', lb); put('spine03', half(lb, sp)); put('spine02', sp); put('spine01', s1); n0, n1, hd = g('Neck'), g('Neck1'), g('Head'); put('neck01', n0); put('neck02', half(n0, n1)); put('neck03', n1); put('head', hd)
        for k, side, sg in (('L', 'Left', 1.), ('R', 'Right', -1.)):
            sh, a, f, w = g(side + 'Shoulder'), g(side + 'Arm'), g(side + 'ForeArm'), g(side + 'FingerBase'); X = np.array([sg, 0, 0]); put('clavicle.' + k, sh); put('shoulder01.' + k, half(sh, sh)); up = a @ s.A['up' + k]; tw = np.swapaxes(sh, 1, 2) @ a; put('upperarm02.' + k, up); put('upperarm01.' + k, a @ twist(tw, X, -.55) @ s.A['up' + k]); fo = f @ s.A['fo' + k]; put('lowerarm01.' + k, fo); wr = w @ s.A['ha' + k]; rel = np.swapaxes(f, 1, 2) @ w; put('lowerarm02.' + k, f @ twist(rel, X, .6) @ s.A['fo' + k]); put('wrist.' + k, wr)
            th, sn, ft, to = g(side + 'UpLeg'), g(side + 'Leg'), g(side + 'Foot'), g(side + 'ToeBase'); dT = O[J[side + 'Leg']]; dS = O[J[side + 'Foot']]; Z = np.array([0, 0, 1.]); At = align(H('lowerleg01.' + k) - H('upperleg01.' + k), Z, dT, Z); As = align(H('foot.' + k) - H('lowerleg01.' + k), Z, dS, Z); put('upperleg01.' + k, th @ At); put('upperleg02.' + k, th @ At); put('lowerleg01.' + k, sn @ As); put('lowerleg02.' + k, sn @ As)
            d = O[J[side + 'ToeBase']]; m = H('toe2-1.' + k) - H('foot.' + k); ya = np.arctan2(d[0], d[2]) - np.arctan2(m[0], m[2]); Af = rot('y', np.array(ya)); put('foot.' + k, ft @ Af)
            for n in s.sk.names:
                if n.startswith('toe') and n.endswith('.' + k): put(n, to @ Af)
        for i, n in enumerate(s.sk.names): # остальное держится за родителя
            if not has[i] and s.parent[i] >= 0: R[:, i] = R[:, s.parent[i]]
        ls = np.linalg.norm(O[J['LeftLeg']]) + np.linalg.norm(O[J['LeftFoot']]); lm = np.linalg.norm(H('lowerleg01.L') - H('upperleg01.L')) + np.linalg.norm(H('foot.L') - H('lowerleg01.L')); k = lm / ls; mid = pos + np.einsum('tij,j->ti', h, .5 * (O[J['LeftUpLeg']] + O[J['RightUpLeg']])); hm = .5 * (H('upperleg01.L') + H('upperleg01.R')); root = mid * k - np.einsum('tij,j->ti', h, hm - H('root')); s.k = k; return R, root

    def pose(s, R, root):
        """Места суставов по поворотам."""
        T = len(R); p = np.zeros((T, len(s.parent), 3))
        for i, q in enumerate(s.parent): p[:, i] = root if q < 0 else p[:, q] + np.einsum('tij,j->ti', R[:, q], s.head[i] - s.head[q])
        return p

    def ground(s, R, root):
        """Поставить на пол: самые низкие точки ступни касаются земли."""
        p = s.pose(R, root); low = []
        for k in 'LR':
            for n in ('foot.' + k, 'toe2-1.' + k): i = s.I[n]; low.append(p[:, i, 1] - (s.head[i][1] - s.floor))
        r = root.copy(); r[:, 1] -= np.percentile(np.min(low, 0), 6); return r

    def skin(s, V, W, R, p):
        """Кожа по костям для одного кадра (проверка)."""
        A = R; t = p - np.einsum('bij,bj->bi', A, s.head); return np.einsum('vb,bij,vj->vi', W, A, V, optimize=True) + W @ t


def local(R, parent):
    """Поворот каждой кости относительно родителя."""
    L = R.copy()
    for i, q in enumerate(parent):
        if q >= 0: L[:, i] = np.swapaxes(R[:, q], 1, 2) @ R[:, i]
    return L


if __name__ == '__main__':
    import look, net
    from PIL import Image
    m = Man(1.); W = m.sk.weights(len(m.V)); T = net.fan(mh.Base().F[mh.Base().G == 'body']); out = sys.argv[1]; rows = []
    for a in sys.argv[2:]:
        n, *fr = a.split(':'); R, root = m.carry(n); root = m.ground(R, root); p = m.pose(R, root); F = [int(v) for v in fr] or list(np.linspace(5, len(R) - 5, 6).astype(int)); ims = []
        for f in F:
            c = root[f] * [1, 0, 1]; V = m.skin(m.V, W, R[f], p[f]) - c; ya = 0.6; look.shot(DIR + '/_p.png', [dict(p=V, t=T, c=(.62, .62, .66))], (230, 330), (4.4 * np.sin(ya), .6, 4.4 * np.cos(ya)), (0, -.05 + 0 * m.floor + .95 + m.floor * 0 - .02, 0) if 0 else (0, .88, 0), 26, floor=0.); ims.append(Image.open(DIR + '/_p.png').convert('RGB'))
        w = Image.new('RGB', (230 * len(ims), 330)); [w.paste(q, (230 * i, 0)) for i, q in enumerate(ims)]; rows.append(w); print(n, len(R), 'кадров', 'масштаб', round(m.k, 2), 'путь', np.round(root[-1] - root[0], 2))
    w = Image.new('RGB', (max(r.width for r in rows), 330 * len(rows))); [w.paste(q, (0, 330 * i)) for i, q in enumerate(rows)]; w.save(out)
