"""Породы: размеры, суставы и лепка каждого зверя. Зверь смотрит в +Z, левый бок — +X; описана левая половина."""
import numpy as np
from flesh import Flesh, unit

# порядок костей один для всех четвероногих
BONES = ['hip', 'loin', 'chest', 'neck1', 'neck2', 'head', 'jaw', 'earL', 'earR'] + [n + e for e in 'LR' for n in ('blade', 'arm', 'fore', 'cannon', 'hoof')] + [n + e for e in 'LR' for n in ('thigh', 'shin', 'hock', 'pad')] + ['tail%d' % i for i in range(6)]
PARENT = {'hip': None, 'loin': 'hip', 'chest': 'loin', 'neck1': 'chest', 'neck2': 'neck1', 'head': 'neck2', 'jaw': 'head', 'earL': 'head', 'earR': 'head', **{n + e: p + (e if p != 'chest' else '') for e in 'LR' for n, p in (('blade', 'chest'), ('arm', 'blade'), ('fore', 'arm'), ('cannon', 'fore'), ('hoof', 'cannon'))}, **{n + e: p + (e if p != 'hip' else '') for e in 'LR' for n, p in (('thigh', 'hip'), ('shin', 'thigh'), ('hock', 'shin'), ('pad', 'hock'))}, 'tail0': 'hip', **{'tail%d' % i: 'tail%d' % (i - 1) for i in range(1, 6)}}


def L(v, e): return (v[0] if e == 'L' else -v[0], v[1], v[2])
def joints(j):
    """Суставы всех костей: левые заданы, правые — зеркало."""
    o = {}
    for b in BONES:
        k = b[:-1] if b[-1] in 'LR' and b not in j else b; v = j[k]; o[b] = L(v, 'R') if b[-1] == 'R' and b not in j else tuple(v)
    return o
def mid(a, b, t): return tuple(np.add(np.multiply(a, 1 - t), np.multiply(b, t)))
def off(a, *d): return tuple(np.add(a, d))


def sums(B, at, *names): return sum(B[:, i] for n, i in at.items() if any(n.startswith(q) for q in names))
def tabby(P, N, B, at):
    """Полосы кошки: поперёк спины, кольцами на лапах и хвосте, от глаз по щекам, буквой «М» на лбу."""
    x, y, z = P.T; leg = sums(B, at, 'arm', 'fore', 'cannon', 'hoof', 'shin', 'hock', 'pad') + sums(B, at, 'thigh') * .55 + sums(B, at, 'blade') * .3; tail = sums(B, at, 'tail'); head = sums(B, at, 'head', 'jaw', 'ear'); trunk = np.clip(1 - leg - tail - head, 0, 1); up = np.clip((N[:, 1] - .15) / .45, 0, 1); hp = up * np.abs(x) / .0098 + (1 - up) * (y / .0150 + z / .05)
    ph = trunk * z / .031 + leg * y / .025 + tail * z / .042 + head * hp; st = trunk * np.clip((N[:, 1] + .75) / .5, 0, 1) + leg * .8 + tail + head * np.clip((.2135 - z) / .012, 0, 1) * .85; return ph, st


def cat():
    j = {'hip': (0, .222, -.148), 'loin': (0, .236, -.075), 'chest': (0, .226, .022), 'neck1': (0, .238, .100), 'neck2': (0, .264, .134), 'head': (0, .288, .160), 'jaw': (0, .279, .178), 'ear': (.0235, .323, .171), 'blade': (.020, .248, .062), 'arm': (.032, .182, .098), 'fore': (.035, .140, .052), 'cannon': (.032, .046, .066), 'hoof': (.032, .014, .076), 'thigh': (.028, .208, -.138), 'shin': (.042, .142, -.090), 'hock': (.034, .076, -.176), 'pad': (.034, .014, -.152)}
    t = [(0, .240, -.180), (0, .236, -.222), (0, .228, -.266), (0, .220, -.312), (0, .214, -.358), (0, .210, -.402)]; end = (0, .208, -.446)
    for i, v in enumerate(t): j['tail%d' % i] = v
    J = joints(j); f = Flesh(BONES); back = (0, -.10, -1); down = (0, -1, -.25)
    # туловище: грудная клетка, живот, таз
    f.ball('chest', (0, .197, .046), (.050, .061, .080), .03, fur=.013, comb=back); f.ball('chest', (0, .200, -.014), (.051, .059, .074), .035, fur=.013, comb=back); f.ball('loin', (0, .199, -.078), (.050, .055, .076), .035, fur=.014, comb=back); f.ball('hip', (0, .208, -.138), (.046, .050, .060), .03, fur=.013, comb=back)
    f.rod('loin', (0, .165, -.105), (0, .157, .02), .024, .028, .03, fur=.018, comb=(0, -.6, -1), tone=(0, 1, 0)); f.ball('chest', (0, .186, .100), (.034, .042, .032), .03, fur=.019, comb=(0, -1, .1), tone=(0, 1, 0))
    # шея и голова
    f.rod('neck1', (0, .220, .080), (0, .250, .128), .046, .042, .03, fur=.015, comb=(0, -.6, -1)); f.rod('neck2', (0, .250, .124), (0, .280, .152), .042, .037, .022, fur=.013, comb=(0, -.5, -1)); f.rod('neck2', (0, .214, .118), (0, .256, .160), .030, .024, .02, fur=.017, comb=(0, -1, -.2), tone=(0, 1, 0))
    f.ball('head', (0, .2985, .175), (.0360, .0325, .0370), .014, fur=.007, comb=(0, .1, -1)); f.ball('head', (.0200, .2860, .181), (.0190, .0180, .0210), .013, fur=.010, comb=(.45, -.35, -1)); f.rod('head', (0, .3130, .1970), (0, .2930, .2165), .0125, .0064, .010, fur=.0025, comb=(0, .7, -.7)); f.ball('head', (.0150, .3090, .1975), (.0105, .0075, .0095), .008, fur=.003, comb=(.2, .8, -.8))
    f.ball('head', (.0074, .2808, .2130), (.0094, .0076, .0090), .0055, fur=.004, comb=(.9, -.25, -.45), tone=(0, 1, 0)); f.ball('jaw', (0, .2705, .2085), (.0076, .0058, .0074), .004, fur=.004, comb=(0, -.6, -.6), tone=(0, 1, 0)); f.rod('jaw', (0, .272, .176), (0, .2705, .203), .0165, .0085, .008, fur=.007, comb=(0, -.3, -1), tone=(0, 1, 0))
    f.ball('head', (.0180, .2990, .2045), (.0118, .0104, .0100), .0035, cut=True); f.ball('head', (.0182, .3085, .1990), (.0118, .0036, .0090), .0040, fur=.001, comb=(.4, .6, -.8)); f.ball('head', (.0174, .2895, .2020), (.0108, .0030, .0080), .0040, fur=.001, comb=(.5, -.5, -.8)) # глазница и веки
    f.ball('head', (0, .2890, .2215), (.0046, .0032, .0030), .002, fur=0, tone=(0, 0, 1)); f.ball('head', (.0029, .2877, .2242), (.0011, .0009, .0016), .0012, cut=True)
    f.ear('earL', (.0232, .3160, .1700), .0185, .0410, .0017, (.12, .34, -.36), .0080, fur=.003, comb=(.15, 1, -.1), cup=.50, back=.06, p=.60, fat=.10)
    # лапы: перед
    A = [j[k] for k in ('blade', 'arm', 'fore', 'cannon', 'hoof')]; f.ball('bladeL', (.036, .206, .070), (.018, .040, .036), .022, fur=.012, comb=(0, -.7, -.7)); f.rod('armL', A[1], A[2], .0230, .0200, .020, fur=.011, comb=down); f.rod('foreL', A[2], mid(A[2], A[3], .5), .0190, .0148, .014, fur=.007, comb=down); f.rod('foreL', mid(A[2], A[3], .5), A[3], .0148, .0122, .008, fur=.005, comb=(0, -1, -.1)); f.rod('cannonL', A[3], off(A[4], 0, .003, 0), .0122, .0128, .008, fur=.004, comb=(0, -1, .3), tone=(0, .8, 0))
    for x, z, r in ((-.0118, .0885, .0070), (-.0042, .0940, .0075), (.0042, .0940, .0075), (.0118, .0885, .0070)): f.rod('hoofL', (.032 + x * .8, .0125, .078), (.032 + x, .0072, z), .0075, r, .0035, fur=.003, comb=(0, -.5, 1), tone=(0, 1, 0))
    # зад
    B = [j[k] for k in ('thigh', 'shin', 'hock', 'pad')]; f.ball('thighL', (.037, .182, -.120), (.0240, .052, .046), .022, turn=(.35, 0, 0), fur=.013, comb=(0, -.7, -.7)); f.rod('thighL', (.036, .196, -.135), B[1], .0310, .0215, .022, fur=.012, comb=(0, -1, -.3)); f.rod('shinL', B[1], mid(B[1], B[2], .55), .0215, .0145, .016, fur=.010, comb=(0, -1, -.6)); f.rod('shinL', mid(B[1], B[2], .55), B[2], .0145, .0100, .009, fur=.006, comb=(0, -1, -.6)); f.ball('hockL', off(B[2], 0, .002, -.004), (.0090, .0102, .0102), .006, fur=.004, comb=(0, -1, 0)); f.rod('hockL', B[2], off(B[3], 0, .003, 0), .0102, .0118, .007, fur=.004, comb=(0, -1, .4), tone=(0, .7, 0))
    for x, z, r in ((-.0112, -.1385, .0068), (-.0040, -.1335, .0072), (.0040, -.1335, .0072), (.0112, -.1385, .0068)): f.rod('padL', (.034 + x * .8, .0120, -.150), (.034 + x, .0070, z), .0072, r, .0035, fur=.003, comb=(0, -.5, 1), tone=(0, 1, 0))
    # хвост
    T = t + [end]; R = (.0165, .0150, .0146, .0146, .0142, .0130, .0080)
    for i in range(6): f.rod('tail%d' % i, T[i], T[i + 1], R[i], R[i + 1], .020 if i == 0 else .012, fur=.013, comb=(0, 0, -1))
    g = f.grow((0, .286, .150), 1.12, 'head', 'jaw', 'earL'); j.update({k: g(j[k]) for k in ('jaw', 'ear')}); J = joints(j)
    eye = dict(c=g((.0172, .2990, .1972)), r=.0112 * 1.12, axis=unit((.24, .02, 1)), slit=1, iris=.80)
    return dict(name='cat', flesh=f, J=J, lo=(0, -.004, -.47), hi=(.085, .40, .27), h=.00125, soft=.0060, size=.45, stripe=tabby, eye=eye, end=end, tris=(8600, 2200, 520), fine=dict(z=.145, y=.25, k=2.2), whisk=[(g((.0118, .2812, .2150)), (.95, .05 * i - .06, .12 - .10 * k), .052 - .006 * abs(i)) for i in range(-1, 3) for k in range(2)] + [(g((.0140, .3130, .1985)), (.45, .75, .25), .026), (g((.0110, .3140, .1995)), (.30, .85, .25), .024)], shells=.0)


KINDS = {'cat': cat}

P0 = dict
ACTS = {
    # strand — прядей на метр, shag — длина шерсти к написанной, sheen — блеск, spot — размер пятна (м); позы: y — высота таза к обычной, повороты в рад (плюс — носом вниз), f — перёд, h — зад, a — наклон пясти
    'cat': dict(strand=430, shag=1.0, sheen=.6, spot=.05, tail=.10, breath=2.4, ease=4.2, pose=dict(stand=P0(neck1=.16, neck2=.04, t0=.25, t1=.10), sit=P0(y=.38, z=.022, pitch=-1.02, loin=.06, chest=.44, neck1=.30, neck2=.10, fz=-.036, hz=.078, ha=-1.16, t0=.86, t1=.10, side=.36, hx=.010), lie=P0(y=.43, pitch=.05, loin=-.06, chest=-.02, neck1=.06, neck2=.04, fz=.050, fa=-1.36, fx=-.010, hz=.086, hx=.014, ha=-1.20, t0=-.36, t1=.12, side=.42), eat=P0(y=.92, pitch=.16, chest=.22, neck1=.62, neck2=.42, head=.62, hz=.02, t0=.15, t1=.06), crouch=P0(y=.62, pitch=.03, chest=.05, neck1=.12, neck2=-.10, fz=.012, hz=.055, ha=-.45, t0=-.20, t1=.05), held=P0(y=1.0, pitch=-.25, loin=.30, chest=.20, neck1=.05, neck2=.02, fz=.035, fy=.050, fa=.55, hz=.060, hy=.075, ha=-.35, t0=-.7, t1=-.10, side=.12))),
}
