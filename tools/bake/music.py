# Музыка пяти стран: мотивы складываются в тихие пьесы, струны и свирели считаются здесь же.
# python3 tools/bake/music.py <папка> [номера пьес]
import sys, os, subprocess, numpy as np
from scipy import signal as sg
SR = 44100; OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True); hz = lambda m: 440 * 2 ** ((m - 69) / 12)
MODES = dict(ion=(0, 2, 4, 5, 7, 9, 11), mixo=(0, 2, 4, 5, 7, 9, 10), dorian=(0, 2, 3, 5, 7, 9, 10), aeol=(0, 2, 3, 5, 7, 8, 10), hijaz=(0, 1, 4, 5, 7, 8, 10), nahawand=(0, 2, 3, 5, 7, 8, 11), lyd=(0, 2, 4, 6, 7, 9, 11))
def body(x, P):
    y = x.copy()
    for f, q, k in P: b, a = sg.iirpeak(f, q, SR); y += k * sg.lfilter(b, a, x)
    return y
class Band:
    def __init__(s, seed): s.R = np.random.default_rng(seed); s.memo = {}
    def pluck(s, m, dur, bright=.5, pos=.18, slide=0., decay=.996):
        k = (round(m * 8), round(dur, 1), bright, pos, slide, decay)
        if k not in s.memo:
            f = hz(m); n = int(dur * SR); P = SR / f; soft = (1 - bright) * .5; N = int(P - 1); fr = P - 1 - N; w = np.convolve([1 - fr, fr], [soft / 2, 1 - soft, soft / 2]) * decay ** (1 + (60 - m) / 40); a = np.zeros(N + 3); a[0] = 1; a[N:N + len(w)] -= 0; a = np.concatenate([a, np.zeros(2)]); a[N:N + len(w)] = -w if N > 0 else 0
            e = s.R.uniform(-1, 1, int(P) + 2); e = sg.lfilter([.25 + .5 * bright], [1, -(.75 - .5 * bright)], e); e = np.concatenate([e, np.zeros(max(0, n - len(e)))])[:n]; d = max(1, int(P * pos)); e[d:] -= .8 * e[:-d].copy() if d < n else 0; y = sg.lfilter([1], a, e); y *= np.minimum(1, (n - np.arange(n)) / (SR * .05)); s.memo[k] = y / (np.abs(y[:SR // 2]).max() + 1e-9)
        return s.memo[k]
    def lute(s, m, d, v): return v * body(s.pluck(m, max(1.6, d + 1.3), .42, .17, 0, .9965), ((115, 3, .5), (240, 4, .35), (480, 5, .2)))
    def harp(s, m, d, v): return v * body(s.pluck(m, 3.4, .30, .36, 0, .9982), ((180, 2, .4), (350, 3, .3)))
    def oud(s, m, d, v): return v * body(s.pluck(m, max(1.3, d + .9), .34, .12, 0, .9945), ((95, 3, .9), (190, 4, .6), (310, 5, .3)))
    def mandola(s, m, d, v): a = s.pluck(m, max(1., d + .8), .60, .13, 0, .9945); b = s.pluck(m + .06, max(1., d + .8), .60, .13, 0, .9945); return v * .7 * body(a + b, ((210, 3, .4), (430, 4, .3)))
    def pipe(s, m, d, v, breath=.05, vib=.006, h=(1, .22, .10, .03)):
        n = int((d + .12) * SR); t = np.arange(n) / SR; f = hz(m) * (1 + vib * np.sin(2 * np.pi * 5.1 * t + s.R.random() * 6) * np.clip((t - .18) / .3, 0, 1)) * (1 - .012 * np.exp(-t / .03)); ph = 2 * np.pi * np.cumsum(f) / SR; e = np.minimum(1, t / .045) * np.minimum(1, (n / SR - t) / .10) * (.86 + .14 * np.sin(np.pi * np.clip(t / d, 0, 1))); x = sum(k * np.sin((i + 1) * ph) for i, k in enumerate(h)); b, a = sg.iirpeak(min(9000, hz(m) * 2), 1.4, SR); return v * e * (x + breath * 3 * sg.lfilter(b, a, s.R.standard_normal(n)))
    def bow(s, m, d, v):
        n = int((d + .5) * SR); t = np.arange(n) / SR; f = hz(m) * (1 + .004 * np.sin(2 * np.pi * 4.6 * t + s.R.random() * 6)); ph = np.cumsum(f) / SR; x = sum(np.sin(2 * np.pi * k * ph) / k * np.exp(-k * hz(m) / 1500) for k in range(1, 14)); return v * x * np.minimum(1, t / .22) * np.minimum(1, (n / SR - t) / .45)
    def drum(s, v, f=78, d=.16): t = np.arange(int(.7 * SR)) / SR; return v * (np.sin(2 * np.pi * f * t * (1 + .25 * np.exp(-t / .03))) * np.exp(-t / d) + .5 * np.sin(2 * np.pi * f * 1.6 * t) * np.exp(-t / d * 1.8) + .12 * s.R.standard_normal(len(t)) * np.exp(-t / .012))
    def tek(s, v): t = np.arange(int(.2 * SR)) / SR; return v * (np.sin(2 * np.pi * 390 * t) * np.exp(-t / .025) + .35 * sg.lfilter([1, -1], [1], s.R.standard_normal(len(t))) * np.exp(-t / .018))
def hall(x, rt, wet, R):
    n = int(rt * 1.3 * SR); t = np.arange(n) / SR; y = np.zeros((len(x) + n, 2)); y[:len(x)] += x
    for c in range(2): ir = R.standard_normal(n) * np.exp(-6.9 * t / rt) * np.minimum(1, t / .006); so = sg.butter(1, [160, 3400], 'band', fs=SR, output='sos'); ir = sg.sosfilt(so, ir); ir = np.concatenate([np.zeros(int(.017 * SR) + c * 130), ir])[:n]; ir /= np.sqrt((ir ** 2).sum()); w = sg.fftconvolve(x.mean(1) * .6 + x[:, c] * .4, ir)[:len(y)]; y[:len(w), c] += wet * w
    return y
LANDS = [dict(modes=('ion', 'mixo', 'dorian'), root=(55, 57, 53), beat=(.30, .35), lead='pipe', comp='lute', three=.6, rt=1.7, drum=0), dict(modes=('aeol', 'dorian'), root=(48, 50, 45), beat=(.40, .47), lead='bow', comp='harp', three=.3, rt=2.6, drum=1), dict(modes=('dorian', 'lyd', 'mixo'), root=(52, 55, 50), beat=(.36, .42), lead='pipe', comp='harp', three=.75, rt=2.4, drum=0),
    dict(modes=('hijaz', 'nahawand', 'hijaz'), root=(50, 52, 49), beat=(.27, .32), lead='oud', comp='oud', three=0., rt=1.5, drum=2), dict(modes=('ion', 'mixo', 'ion'), root=(55, 57, 60), beat=(.22, .26), lead='mandola', comp='lute', three=1., rt=1.4, drum=3)]
def piece(name, seed, L, night=False):
    B = Band(seed); R = B.R; pick = lambda a: a[int(R.integers(len(a)))]; mode = MODES[pick(('aeol', 'dorian')) if night else pick(L['modes'])]; root = pick(L['root']) - (2 if night else 0); beat = R.uniform(*L['beat']) * (1.35 if night else 1); three = R.random() < L['three']; bar = 6 if three else 8; T = []; note = lambda d: root + 12 * (d // 7) + mode[d % 7]
    RY = [[2, 1, 2, 1], [3, 2, 1], [1, 1, 1, 3], [2, 1, 3]] if three else [[2, 2, 2, 2], [3, 1, 2, 2], [1, 1, 2, 4], [2, 1, 1, 4], [3, 1, 3, 1]]; prog = pick([(0, 3, 4, 0), (0, 5, 3, 4), (0, 6, 3, 0), (0, 2, 3, 4), (0, 4, 5, 3)]) if mode is not MODES['hijaz'] else pick([(0, 1, 0, 6), (0, 3, 1, 0), (0, 0, 1, 0)])
    def motif(): r = pick(RY); c = [0]; [c.append(c[-1] + int(R.choice([1, -1, 2, -2, 0], p=[.34, .34, .1, .14, .08]))) for _ in r[1:]]; return r, c
    def part(hi):
        o = []; m1, m2 = motif(), motif(); up = 11 if hi else 7; last = up
        for b in range(8):
            ch = prog[b % 4]; cad = b % 4 == 3; r, c = (pick(([3, 3], [2, 1, 3])) if three else pick(([2, 2, 4], [4, 4])), [2, 1, 0][-3:]) if cad else (m1 if b % 2 == 0 else m2); base = min((ch + 7 * o2 + q for o2 in (0, 1, 2) for q in (0, 2, 4)), key=lambda d: abs(d - last) + .35 * abs(d - up)); t = 0
            for k, l in enumerate(r):
                d = base + c[min(k, len(c) - 1)] if not cad else (base + 1 if k == 0 else base); 
                if cad and k == len(r) - 1: d = (7 if not hi or b == 7 else 11) if b == 7 else base
                d = max(3, min(17, d)); o.append((b * bar + t, d, l)); last = d; t += l
        return o
    A, C = part(False), part(True); form = [A, A, C, A] if night else pick([[A, A, C, C, A], [A, C, A, C, A], [A, A, C, A]]); t0 = 2 * bar; lead, comp = L['lead'], L['comp']; lead = 'harp' if night and lead in ('pipe', 'bow') else lead; swing = lambda: R.normal() * .009
    def put(t, x, pan): T.append((max(0., t * beat + swing()), x, pan))
    for b in (0, 1): [put(b * bar + q, getattr(B, comp)(note(d), 1, v), .4) for q, d, v in ((0, -7, .36), (2, 2 - 7 + 7, .16), (3 if three else 4, 4, .2), (5 if three else 6, 2, .14))]
    for n, F in enumerate(form):
        for t, d, l in F:
            v = .34 + (.07 if t % bar == 0 else 0); m = note(d) + (12 if lead in ('pipe',) else 0)
            if lead == 'pipe': put(t0 + t, B.pipe(m, l * beat * .94, v * .34, breath=.05), .62)
            elif lead == 'bow': put(t0 + t, B.bow(m, l * beat * .98, v * .42), .62)
            else:
                put(t0 + t, getattr(B, lead)(m, l * beat, v), .60)
                if lead == 'mandola' and l >= 3: [put(t0 + t + q * .5, B.mandola(m, .2, v * .45), .60) for q in range(1, int(l * 2))]
                if lead == 'oud' and R.random() < .22 and l > 1: put(t0 + t + .5, B.oud(note(d + 1), .2, v * .55), .60); put(t0 + t + .75, B.oud(m, .2, v * .5), .60)
        for b in range(8):
            c = 0 if b == 7 else prog[b % 4]; q0 = t0 + b * bar; pat = ((0, c - 7, .34), (1, c + 2, .11), (2, c + 4, .13), (3, c, .2), (4, c + 2, .11), (5, c + 4, .12)) if three else ((0, c - 7, .34), (2, c + 2, .13), (3, c + 4, .11), (4, c - 3, .22), (6, c + 2, .13), (7, c + 4, .10)); thin = night or (n % 2 and R.random() < .3)
            for q, d, v in pat:
                if thin and q in (1, 3, 7) and R.random() < .6: continue
                put(q0 + q, getattr(B, comp)(note(d), 1.4, v * .85), .38)
            if L['lead'] == 'bow' and not night: put(q0, B.bow(note(c - 7) - 12, bar * beat, .07), .5)
            if night: continue
            if L['drum'] == 1 and b % 2 == 0: put(q0, B.drum(.24, 58, .28), .5)
            if L['drum'] == 2: [put(q0 + q, B.drum(v, 84, .15) if k else B.tek(v), .5) for q, k, v in ((0, 1, .24), (1, 0, .08), (3, 0, .11), (4, 1, .18), (6, 0, .11), (7, 0, .06))]
            if L['drum'] == 3 and n: [put(q0 + q, B.tek(v), .45) for q, v in ((0, .07), (2, .035), (3, .05), (5, .035))]
        t0 += 8 * bar
    for k, d in enumerate((-7, 0, 2, 4, 7)): put(t0 + k * .35, getattr(B, comp)(note(d), 3, .26), .45)
    n = int((t0 * beat + 4.5) * SR); y = np.zeros((n, 2))
    for t, x, p in T: i = int(t * SR); e = min(n, i + len(x)); y[i:e, 0] += x[:e - i] * np.cos(p * np.pi / 2); y[i:e, 1] += x[:e - i] * np.sin(p * np.pi / 2)
    y = hall(y, L['rt'] * (1.25 if night else 1), .34, R); y = y[:n + SR]; y[-SR:] *= np.linspace(1, 0, SR)[:, None]; y *= min(.085 / np.sqrt((y ** 2).mean()), .9 / np.abs(y).max()); pcm = (y * 32767).astype('<i2').tobytes(); subprocess.run(['oggenc', '-Q', '-r', '-B', '16', '-C', '2', '-R', str(SR), '-q', '2', '-o', os.path.join(OUT, name + '.ogg'), '-'], input=pcm, check=True); print(name, f'{len(y) / SR:.0f} с', 'три' if three else 'четыре', f'{60 / beat:.0f}')
PL = [(f'song_{k}{i}', 100 + k * 17 + i * 5, LANDS[k], False) for k in range(5) for i in range(2)] + [('song_night0', 311, LANDS[0], True), ('song_night1', 322, LANDS[2], True), ('song_night2', 333, LANDS[1], True), ('song_title', 407, LANDS[2], False)]
for k in ([int(a) for a in sys.argv[2:]] or range(len(PL))): piece(*PL[k])
