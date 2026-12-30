# Звуки мира считаются здесь: вода из пузырьков, ветер и листва из шума, шаги из песчинок, птицы из свистов, колокола и двери из колебаний.
# python3 tools/bake/sound.py <папка> [группы: air water fire night birds steps doors metal misc]
import sys, os, subprocess, numpy as np
from scipy import signal as sg
SR = 44100; OUT = sys.argv[1]; WANT = sys.argv[2:]; os.makedirs(OUT, exist_ok=True)
R = np.random.default_rng(7)

def save(name, x, peak=.8, q=4, loud=None):
    x = np.asarray(x, np.float64); x = x - x.mean(axis=0); m = np.abs(x).max() + 1e-9
    if loud: x = x * min(loud / (np.sqrt((x ** 2).mean()) + 1e-9), .95 / m)
    else: x = x * peak / m
    ch = 1 if x.ndim == 1 else x.shape[1]; pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes(); p = os.path.join(OUT, name + '.ogg')
    subprocess.run(['oggenc', '-Q', '-r', '-B', '16', '-C', str(ch), '-R', str(SR), '-q', str(q), '-o', p, '-'], input=pcm, check=True)
def white(n): return R.standard_normal(n)
def color(n, a):
    f = np.fft.rfftfreq(n, 1 / SR); s = np.fft.rfft(white(n)); g = np.where(f > 18, np.maximum(f, 18) ** (-a / 2), 0); x = np.fft.irfft(s * g, n); return x / x.std()
def band(x, lo=None, hi=None, o=2):
    if lo and hi: s = sg.butter(o, [lo, hi], 'band', fs=SR, output='sos')
    elif lo: s = sg.butter(o, lo, 'high', fs=SR, output='sos')
    else: s = sg.butter(o, hi, 'low', fs=SR, output='sos')
    return sg.sosfilt(s, x, axis=0)
def seam(x, f=1.5):
    n = int(f * SR); w = np.linspace(0, 1, n); w = np.sqrt(w) if x.ndim == 1 else np.sqrt(w)[:, None]; v = np.sqrt(1 - np.linspace(0, 1, n)); v = v if x.ndim == 1 else v[:, None]; y = x[:-n].copy(); y[:n] = x[:n] * w + x[-n:] * v; return y
def drift(n, period, lo=0., hi=1., k=5):
    """Плавная случайная волна, которая замыкается на длине n."""
    t = np.arange(n) / n; c = max(1, round(n / SR / period)); y = sum(np.sin(2 * np.pi * (max(1, c + j) * t + R.random())) / (1 + .35 * abs(j)) for j in range(-min(k, c - 1), k + 1)); y = (y - y.min()) / (y.max() - y.min()); return lo + (hi - lo) * y
def shape(n, fn, hop=1024):
    """Шум, у которого громкость каждой частоты меняется со временем: fn(время, частота)."""
    N = 4096; f = np.fft.rfftfreq(N, 1 / SR)[None, :]; m = n // hop + 5; t = (np.arange(m) * hop / SR)[:, None]; w = np.hanning(N + 1)[:-1]; S = np.fft.rfft(R.standard_normal((m, N)) * w, axis=1) * fn(t, f); y = np.zeros(m * hop + N); fr = np.fft.irfft(S, N, axis=1) * w
    for i in range(m): y[i * hop:i * hop + N] += fr[i]
    return y[N // 2:N // 2 + n]
def grain(buf, at, x):
    i = int(at); e = min(len(buf), i + len(x))
    if 0 <= i < e: buf[i:e] += x[:e - i]
def bubbles(n, rate, r0, r1, amp=1.5, rise=.08, loop=True):
    """Вода по пузырькам: каждый звенит на своей высоте и чуть повышается."""
    m = n / SR; k = int(rate * m); b = np.zeros(n + SR); at = R.random(k) * n; r = r0 * (r1 / r0) ** (R.random(k) ** 1.6)
    for a, q in zip(at, r):
        f = 3. / q; d = .13 / q + .0072 * q ** -1.5; L = int(min(.25, 6 / d) * SR); t = np.arange(L) / SR; sig = R.random() * rise * d; g = grain(b, a, (q / r1) ** amp * (.25 + R.random()) * np.sin(2 * np.pi * f * (1 + sig * t) * t) * np.exp(-d * t) * np.minimum(1, t * 4000)); del g
    y = b[:n]; y[:SR] += b[n:] if loop else 0; return y / (y.std() + 1e-9)
def wide(mono, side=.35, ms=(11, 17)):
    a = np.roll(mono, int(ms[0] * SR / 1000)); b = np.roll(mono, int(ms[1] * SR / 1000)); return np.stack([mono + side * a, mono + side * b], 1)
def modes(dur, fs, ds, vs, a=.0008):
    t = np.arange(int(dur * SR)) / SR; y = sum(v * np.sin(2 * np.pi * f * t + R.random() * 6) * np.exp(-t / d) for f, d, v in zip(fs, ds, vs)); return y * np.minimum(1, t / a)
def burst(dur, lo, hi, a=.002, d=.05, k=1.):
    n = int(dur * SR); t = np.arange(n) / SR; return band(white(n + 400), lo, hi)[400:] * np.minimum(1, t / a) * np.exp(-t / d) * k
def add(*xs):
    n = max(int(o * SR) + len(x) for o, x in xs); y = np.zeros(n)
    for o, x in xs: grain(y, o * SR, x)
    return y
def air(x, rt=.7, wet=.16, lo=300, hi=5200):
    """Отзвук леса или улицы."""
    n = int(rt * 1.6 * SR); t = np.arange(n) / SR; ir = band(white(n), lo, hi) * np.exp(-t * 6.9 / rt) * np.minimum(1, t / .012); ir /= np.sqrt((ir ** 2).sum()); w = sg.fftconvolve(x, ir) * wet; y = np.concatenate([x, np.zeros(n - 1)]) + w; return y

# ---------- ветер, листва, дождь ----------
def g_air():
    n = SR * 26; g = drift(n, 5.5); T = lambda t: np.interp((t * SR).ravel() % n, np.arange(0, n, 512), g[::512])[:, None]
    low = shape(n, lambda t, f: (.25 + .75 * T(t)) ** 1.6 / (1 + (np.maximum(f, 30) / (170 + 330 * T(t))) ** 1.9)); w0 = 300 + 260 * drift(n, 8); W = lambda t: np.interp((t * SR).ravel() % n, np.arange(0, n, 512), w0[::512])[:, None]
    sing = shape(n, lambda t, f: T(t) ** 3 * np.exp(-((f - W(t)) / (38 + W(t) * .10)) ** 2)); save('wind', seam(wide(low / low.std() + .5 * sing / sing.std(), .5, (23, 37))), loud=.14)
    n = SR * 22; g2 = drift(n, 4); T2 = lambda t: np.interp((t * SR).ravel() % n, np.arange(0, n, 512), g2[::512])[:, None]; l = shape(n, lambda t, f: T2(t) ** 2.2 * np.exp(-((np.log2(np.maximum(f, 50) / 3600)) / 1.15) ** 2)); fl = 1 + .5 * band(white(n), 6, 26, 1) / band(white(n), 6, 26, 1).std(); save('leaves', seam(wide(l * np.clip(fl, .1, 3), .6, (19, 31))), loud=.10)
    n = SR * 12; h = shape(n, lambda t, f: np.clip((f / 1400) ** .55, 0, 1.6) * (f > 250) / (1 + (f / 9500) ** 3)); d = np.zeros(n + 4000)
    for _ in range(9000): L = int(SR * (.002 + .005 * R.random())); t = np.arange(L * 3) / SR; grain(d, R.random() * n, (R.random() ** 3) * np.sin(2 * np.pi * (1300 + 5200 * R.random() ** 1.4) * t) * np.exp(-t * SR / L * 1.6))
    y = h / h.std() + .8 * d[:n] / d.std(); save('rain', seam(wide(y, .6, (13, 29))), loud=.12); r = band(y, None, 850) + .7 * bubbles(n, 60, .006, .014); save('rain_in', seam(wide(r, .5, (13, 29))), loud=.10)
# ---------- вода ----------
def g_water():
    n = SR * 14; bed = lambda lo, hi, k: (lambda x: x / x.std() * k)(shape(n, lambda t, f: (f > lo * .5) / (1 + (lo / np.maximum(f, 20)) ** 2) / (1 + (f / hi) ** 2.4)))
    a = bubbles(n, 420, .0011, .0085) * drift(n, 3.5, .6, 1); b = bubbles(n, 420, .0011, .0085) * drift(n, 4.2, .6, 1); m = bed(350, 1500, .30); save('river', seam(np.stack([a + m, b + np.roll(m, 900)], 1)), loud=.13)
    a = bubbles(n, 900, .0007, .0042); b = bubbles(n, 900, .0007, .0042); m = bed(900, 5200, .55); save('fountain', seam(np.stack([a + m, b + np.roll(m, 700)], 1)), loud=.11)
    a = bubbles(n, 900, .002, .017) * .5; m = bed(90, 1900, 1.); save('falls', seam(wide(a + m, .6, (17, 41))), loud=.16)
    n = SR * 44; E = np.zeros((n // 512 + 8, 2)); t = 0.; waves = []
    while t < n / SR - 3: waves.append((t, .55 + .45 * R.random())); t += 5.2 + 3.6 * R.random()
    def sea(t, f):
        o = np.zeros((len(t), f.shape[1]))
        for t0, k in waves:
            for sh in (0, -n / SR):
                q = t - (t0 + sh); up = np.where(q < 0, np.exp(q / 1.1), 0); wash = np.where(q >= 0, np.exp(-q / 2.5), 0); hit = np.where(q >= 0, np.exp(-q / .7), np.exp(q / .25)); o += k * (.55 * up / (1 + (f / 260) ** 2) + 1.1 * hit / (1 + (f / 900) ** 1.5) + .42 * wash * np.exp(-((np.log2(np.maximum(f, 40) / (3300 - 260 * np.clip(q, 0, 8)))) / 1.3) ** 2))
        return o + .05 / (1 + (f / 200) ** 2)
    s = shape(n, sea); s2 = shape(n, sea); save('sea', seam(np.stack([s + .4 * s2, s2 + .4 * s], 1)), loud=.13)
    n = SR * 18; b = np.zeros(n + SR * 2); at = .2
    while at < n / SR: k = .4 + .6 * R.random(); grain(b, at * SR, k * bubbles(int(.5 * SR), 46, .006, .021, loop=False) * np.hanning(int(.5 * SR))); grain(b, (at + .1) * SR, k * .25 * burst(.5, 500, 2600, .1, .16)); at += .7 + 1.5 * R.random()
    save('lap', seam(wide(b[:n], .5, (13, 27))), loud=.07); 
    for i in range(3): y = add((0, burst(.9, 300, 3200, .008, .14, 1.)), (.02, bubbles(int(.8 * SR), 260, .003, .016, loop=False) * np.exp(-np.arange(int(.8 * SR)) / SR / .2) * .45), (0, modes(.4, [90, 140], [.05, .04], [1.2, .7]))); save(f'splash{i}', y, .7)
# ---------- пещеры: капель, ветер в щелях, прибой под сводом, крики чаек ----------
def g_cave():
    u = lambda a, b: a + (b - a) * R.random()
    def ring(x, n, rt, wet, lo, hi): y = air(x, rt, wet, lo, hi); z = y[:n].copy(); k = min(n, len(y) - n); z[:k] += y[n:n + k]; return z
    n = SR * 19; d = np.zeros(n + SR); t = .3
    spots = [(u(780, 1100), u(.5, 1.)) for _ in range(5)]
    while t < n / SR - .2:
        f, v = spots[R.integers(0, 5)]; f *= u(.97, 1.03); grain(d, t * SR, v * u(.6, 1) * add((0, pipe([(0, .055, [f, f * 1.55], 1.)], .06)), (.004, .35 * burst(.04, 2200, 7000, .0004, .006)), (.075, .45 * pipe([(0, .05, [f * 1.25, f * 1.8], 1.)], .05)))); t += u(.25, 1.7) if R.random() > .2 else u(.08, .2)
    a, b = ring(d[:n], n, 2.7, .75, 350, 5200), ring(d[:n], n, 2.9, .75, 350, 5200); hum = shape(n, lambda t, f: 1 / (1 + (f / 160) ** 2)); save('drip', seam(np.stack([a, b], 1) + .010 * wide(hum / hum.std(), .5, (31, 47))), .5)
    n = SR * 24; g = drift(n, 4.5); T = lambda t: np.interp((t * SR).ravel() % n, np.arange(0, n, 512), g[::512])[:, None]; w0 = 150 + 120 * drift(n, 7); W = lambda t: np.interp((t * SR).ravel() % n, np.arange(0, n, 512), w0[::512])[:, None]
    m = shape(n, lambda t, f: T(t) ** 2 * (np.exp(-((f - W(t)) / 16) ** 2) + .45 * np.exp(-((f - 2.02 * W(t)) / 24) ** 2) + .18 * np.exp(-((f - 3.1 * W(t)) / 40) ** 2)) + .05 * T(t) / (1 + (f / 240) ** 2)); a, b = ring(m / m.std(), n, 2.4, .5, 80, 1500), ring(m / m.std(), n, 2.6, .5, 80, 1500); save('moan', seam(np.stack([a, b], 1)), loud=.12)
    n = SR * 26; E = []; t = 0.
    while t < n / SR - 2: E.append((t, u(.6, 1))); t += u(3.6, 6.2)
    def surf(t, f):
        o = np.zeros((len(t), f.shape[1]))
        for t0, k in E:
            for sh in (0, -n / SR): q = t - (t0 + sh); o += k * (np.where(q < 0, np.exp(q / .5), 0) * .5 / (1 + (f / 220) ** 2) + np.where(q >= 0, np.exp(-q / 1.4), 0) / (1 + (f / 420) ** 2) + .25 * np.where(q >= 0, np.exp(-q / 2.6), 0) * np.exp(-((np.log2(np.maximum(f, 40) / 1700)) / 1.) ** 2))
        return o
    x = shape(n, surf); a, b = ring(x / x.std(), n, 2.2, .5, 80, 2600), ring(x / x.std(), n, 2.4, .5, 80, 2600); save('surf', seam(np.stack([a, b], 1)), loud=.13)
    def cry(): f = u(980, 1280); return add(*[(i * u(.30, .42), pipe([(0, u(.22, .34), [f * .86, f * 1.18, f * 1.1, f * .8], 1., .02, 9)], .55, .10)) for i in range(R.integers(2, 6))])
    n = SR * 21; d = np.zeros(n + SR * 5); t = .4
    while t < n / SR - 1: grain(d, t * SR, u(.3, 1) * cry()); t += u(.7, 3.2)
    d[:SR * 5] += d[n:n + SR * 5]; a, b = ring(d[:n], n, 1.5, .5, 300, 6000), ring(d[:n], n, 1.7, .5, 300, 6000); save('gull', seam(np.stack([a, b], 1)), .5)
# ---------- огонь, кузня, мельница, пчёлы ----------
def g_fire():
    n = SR * 14
    def crack(rate, big, seedv=0):
        y = np.zeros(n + SR)
        for _ in range(int(rate * n / SR)):
            k = min(2.5, np.exp(R.normal(-1.3, .9))); d = .0012 + .004 * R.random(); lo = 700 + 2600 * R.random(); grain(y, R.random() * n, k * burst(.05, lo, lo * 2.4, .0002, d)); 
            if R.random() < big: grain(y, R.random() * n, k * modes(.12, [130 + 120 * R.random()], [.02], [.8]))
        return y[:n]
    low = band(color(n, 1.8), 40, 420) * np.clip(1 + .8 * band(white(n), 3, 14, 1) / band(white(n), 3, 14, 1).std(), .1, 3); low /= low.std(); hiss = band(white(n), 2500, 9000); hiss /= hiss.std(); a = crack(11, .05); b = crack(11, .05)
    press = lambda x: np.tanh(x / (5 * x.std())); save('fire', seam(np.stack([.32 * low + .05 * hiss + 3.2 * press(a), .32 * low + .05 * hiss + 3.2 * press(b)], 1)), loud=.06)
    blow = drift(n, 3.4) ** 2; f = shape(n, lambda t, f: 1 / (1 + (f / 330) ** 1.6)); save('forge', seam(wide(f / f.std() * (.35 + .9 * blow) + .5 * crack(6, .1) / a.std() * .3, .4)), loud=.10)
    y = np.zeros(n + SR); per = SR * 14 // 12
    for i in range(12): grain(y, i * per + R.random() * 700, modes(.5, [62, 97, 141], [.10, .07, .05], [1, .6, .35])); grain(y, i * per + per * .5, .35 * creak(.45, 70, 105, .5))
    rumble = band(color(n, 1.4), 50, 260); y = y[:n] + rumble / rumble.std() * .10; save('mill', seam(wide(y, .4), .4), loud=.08)
    y = np.zeros(n); t = np.arange(n) / SR
    for _ in range(26): f0 = 190 + 60 * R.random(); fm = f0 * (1 + .05 * drift(n, 1.2, -1, 1)); ph = 2 * np.pi * np.cumsum(fm) / SR; y += (np.sin(ph) + .6 * np.sin(2 * ph) + .4 * np.sin(3 * ph) + .2 * np.sin(5 * ph)) * drift(n, 2.2) ** 3
    save('bees', seam(wide(band(y, 160, 2600), .5)), loud=.05)
def creak(dur, f0, f1, k=1., rough=.25):
    """Скрип: дерево цепляется и срывается, рывки проходят через отзвук доски."""
    n = int(dur * SR); y = np.zeros(n); t = 0.
    while t < dur: q = t / dur; grain(y, t * SR, np.array([1., -.6, .2]) * (.6 + .6 * R.random())); f = f0 + (f1 - f0) * (q + .25 * np.sin(q * 9)); t += (1 + rough * R.normal()) / max(25, f) if R.random() > .02 else .03
    o = np.zeros(n)
    for f, b, v in ((430, 60, 1.), (870, 90, .8), (1480, 140, .55), (2350, 220, .35)): r = np.exp(-np.pi * b / SR); o += v * (1 - r) * sg.lfilter([1], [1, -2 * r * np.cos(2 * np.pi * f / SR), r * r], y)
    e = np.sin(np.pi * np.clip(np.arange(n) / n, 0, 1)) ** .6; return o / (np.abs(o).max() + 1e-9) * e * k
# ---------- ночь: сверчки, цикады, лягушки ----------
def g_night():
    n = SR * 12; Y = np.zeros((n + SR, 2))
    for i in range(11):
        f = 4300 + 900 * R.random(); per = .36 + .24 * R.random(); k = .12 + .88 * R.random() ** 2.2; pan = R.random(); t0 = R.random() * per; m = R.integers(3, 5)
        while t0 < n / SR:
            if R.random() > .06:
                for j in range(m): L = int(.017 * SR); t = np.arange(L) / SR; g = k * np.sin(2 * np.pi * f * t * (1 - .6 * t)) * np.hanning(L) * (.7 + .3 * j / m); o = int((t0 + j * .031) * SR); Y[o:o + L, 0] += g * (1 - pan) ** .5; Y[o:o + L, 1] += g * pan ** .5
            t0 += per * (1 + .03 * R.normal())
    save('crickets', seam(Y[:n], .8), loud=.030)
    t = np.arange(n) / SR; y = np.zeros((n, 2))
    for i in range(6): f = 5200 + 2400 * R.random(); c = band(white(n), f * .86, f * 1.14); am = (.5 + .5 * np.sin(2 * np.pi * (120 + 70 * R.random()) * t)) ** 2 * drift(n, 3.2 + 2 * R.random()) ** 1.4; p = R.random(); y[:, 0] += c * am * (1 - p) ** .5; y[:, 1] += c * am * p ** .5
    save('cicadas', seam(y), loud=.035)
    y = np.zeros((n + SR * 2, 2))
    for i in range(7):
        t0 = R.random() * 3; f = 900 + 900 * R.random(); k = .2 + .8 * R.random() ** 2; p = R.random()
        while t0 < n / SR:
            m = R.integers(4, 10)
            for j in range(m): g = k * burst(.05, f * .8, f * 1.25, .004, .012) + k * .6 * modes(.05, [f, f * 2.02], [.010, .006], [1, .4]); o = int((t0 + j * .068) * SR); e = min(len(y), o + len(g)); y[o:e, 0] += g[:e - o] * (1 - p) ** .5; y[o:e, 1] += g[:e - o] * p ** .5
            t0 += 1.2 + 2.6 * R.random()
    save('frogs', seam(y[:n]), loud=.035)
# ---------- птицы ----------
def pipe(notes, h2=.12, breath=.0):
    """Свист: список (начало, длина, высоты по ходу, громкость, дрожь)."""
    end = max(q[0] + q[1] for q in notes) + .05; y = np.zeros(int(end * SR))
    for t0, d, fs, v, *w in notes:
        n = int(d * SR); t = np.linspace(0, 1, n); f = np.interp(t, np.linspace(0, 1, len(fs)), fs); f = f * (1 + (w[0] if w else 0) * np.sin(2 * np.pi * (w[1] if len(w) > 1 else 28) * t * d)); ph = 2 * np.pi * np.cumsum(f) / SR; e = np.minimum(1, np.minimum(t * d / .008, (1 - t) * d / .014)); e = np.clip(e, 0, 1) ** 1.2 * (.75 + .25 * np.sin(np.pi * t)); x = np.sin(ph) + h2 * np.sin(2 * ph) + h2 * .3 * np.sin(3 * ph)
        if breath: x = x + breath * band(white(n), 500, 2600)
        grain(y, t0 * SR, v * e * x)
    return y
def g_birds():
    r = R.random; u = lambda a, b: a + (b - a) * R.random(); S = {}
    def tit(): n = R.integers(4, 7); a, b = u(5600, 6500), u(3900, 4600); return pipe([q for i in range(n) for q in ((i * .27, .085, [a * 1.02, a], .8), (i * .27 + .105, .125, [b, b * .97], 1.))])
    def finch():
        N = []; t = 0; f = u(5200, 5900); n = R.integers(9, 13)
        for i in range(n): q = i / n; d = .085 - .035 * q; fi = f * (1 - .38 * q); N.append((t, d, [fi * 1.18, fi * .92, fi * 1.02], .5 + .5 * q)); t += d + .035 - .015 * q
        N += [(t + .02, .10, [2700, 3900, 2600], 1.), (t + .14, .16, [2500, 5200, 4300], 1.)]; return pipe(N)
    def blackbird():
        N = []; t = 0
        for _ in range(R.integers(4, 7)): d = u(.14, .36); a = u(1750, 2700); N.append((t, d, [a, a * u(.86, 1.2), a * u(.9, 1.1)], u(.7, 1.), .012 if r() < .4 else 0, 22)); t += d + u(.03, .10)
        for _ in range(R.integers(3, 8)): a = u(3800, 6200); N.append((t, .05, [a, a * u(.8, 1.25)], .22)); t += .062
        return pipe(N, .10)
    def cuckoo(): return pipe([q for i in range(R.integers(4, 7)) for q in ((i * 1.25, .20, [690, 676], 1.), (i * 1.25 + .36, .34, [562, 552], .85))], .06, .04)
    def sparrow():
        N = []; t = 0
        for _ in range(R.integers(5, 11)): a = u(3300, 4600); N.append((t, u(.05, .09), [a * .85, a * 1.2, a * .8], u(.5, 1.))); t += u(.13, .42)
        return pipe(N, .3)
    def lark():
        N = []; t = 0
        while t < 4.6:
            a = u(3300, 6300); k = R.integers(3, 12); d = u(.028, .075); s = u(.8, 1.28); g = u(.35, 1.)
            for _ in range(k): N.append((t, d, [a, a * s], g)); t += d * 1.35
            t += u(.0, .06)
        return pipe(N, .08)
    def dove(): return pipe([(0, .22, [440, 470], .6, .01, 20), (.32, .52, [500, 520, 470], 1., .012, 24), (.95, .34, [480, 460], .8, .01, 22), (1.55, .16, [450, 455], .7), (1.80, .26, [455, 440], .7)], .10, .10)
    def nightingale():
        N = []; t = 0; a = u(2200, 2700)
        for i in range(R.integers(4, 7)): N.append((t, .30, [a * 1.04, a], .25 + .13 * i)); t += .40
        b = u(1700, 2100)
        for i in range(R.integers(7, 12)): N.append((t, .055, [b * 1.4, b], .9)); t += .092
        c = u(4200, 5600); N += [(t + .05, .12, [c, c * .7], .7), (t + .2, .08, [c * .8, c * 1.2], .7)]; return pipe(N, .08)
    def drum(): return add(*[(i * (.062 - .0011 * i), modes(.09, [820, 1430, 2260], [.012, .008, .005], [1, .7, .4]) * (1 - i * .045)) for i in range(16)])
    def owl(): return pipe([(0, .62, [790, 835, 800], .9), (2.1, .10, [800, 790], .4), (2.36, 1.35, [790, 838, 800, 770], 1., .012, 13)], .10, .05)
    def gull():
        N = []; t = 0
        for _ in range(R.integers(2, 6)): a = u(980, 1280); N.append((t, u(.24, .42), [a * .8, a * 1.35, a * 1.2, a * .82], u(.6, 1.))); t += u(.42, .7)
        x = pipe(N, .75); return x + .35 * np.sign(x) * np.abs(x) ** 1.5
    def hoopoe(): return pipe([q for k in range(3) for q in [(k * 1.35 + i * .20, .11, [560, 585, 560], 1.) for i in range(3)]], .05, .06)
    def bulbul():
        N = []; t = 0
        for _ in range(R.integers(4, 8)): a = u(1900, 3300); N.append((t, u(.08, .16), [a, a * u(.75, 1.3), a * u(.8, 1.2)], u(.6, 1.))); t += u(.12, .2)
        return pipe(N, .14)
    def rooster():
        P = [(0, .20, [420, 640]), (.27, .16, [640, 700]), (.48, .30, [700, 860, 840]), (.82, 1.15, [820, 900, 760, 480])]; y = np.zeros(int(2.2 * SR))
        for t0, d, fs in P: n = int(d * SR); t = np.linspace(0, 1, n); f = np.interp(t, np.linspace(0, 1, len(fs)), fs) * (1 + .012 * np.sin(2 * np.pi * 27 * t * d)); ph = 2 * np.pi * np.cumsum(f) / SR; x = sum(np.sin(k * ph) / k ** .55 * np.exp(-((k * f - 1900) / 2300) ** 2) for k in range(1, 9)); grain(y, t0 * SR, x * np.minimum(1, np.minimum(t * d / .02, (1 - t) * d / .06)))
        return y
    def raven(): y = np.zeros(int(1.6 * SR)); [grain(y, i * .52 * SR, (lambda n, t: sum(np.sign(np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, .3, 1], [330, 430, 300]) * (1 + .03 * R.normal(size=n))) / SR * 1)) * 0 + np.sin(2 * np.pi * k * np.cumsum(np.interp(t, [0, .3, 1], [330, 430, 300]) * (1 + .02 * sg.lfilter([.02], [1, -.98], R.normal(size=n)) * 6)) / SR) / k ** .3 * np.exp(-((k * 380 - 1500) / 900) ** 2) for k in range(1, 9)) * np.sin(np.pi * t) ** .5)(int(.34 * SR), np.linspace(0, 1, int(.34 * SR)))) for i in range(3)]; return y
    for name, fn, m in (('tit', tit, 3), ('finch', finch, 3), ('blackbird', blackbird, 4), ('cuckoo', cuckoo, 1), ('sparrow', sparrow, 4), ('lark', lark, 2), ('dove', dove, 1), ('nightingale', nightingale, 4), ('drum', drum, 2), ('owl', owl, 1), ('gull', gull, 4), ('hoopoe', hoopoe, 1), ('bulbul', bulbul, 3), ('rooster', rooster, 1), ('raven', raven, 1)):
        for i in range(m): save(f'bird_{name}{i}', air(fn(), .9, .22, 400, 7000), .6, 3)
# ---------- шаги ----------
def loops(fn, secs, g0, g1, k0, k1):
    """Редкие голоса по кругу: хвост последнего переносится в начало."""
    n = SR * secs; y = np.zeros((n + SR * 7, 2)); t = g0 * R.random()
    while t < n / SR:
        x = fn(); p = R.random(); k = k0 + (k1 - k0) * R.random(); o = int(t * SR); e = min(len(y), o + len(x)); y[o:e, 0] += k * x[:e - o] * (1 - p) ** .5; y[o:e, 1] += k * x[:e - o] * p ** .5; t += g0 + (g1 - g0) * R.random()
    y[:SR * 7] += y[n:n + SR * 7]; return y[:n]
def g_farm():
    u = lambda a, b: a + (b - a) * R.random()
    def cluck():
        m = R.integers(3, 8); q = [(i * u(.17, .25), u(.05, .09), [u(400, 500), u(600, 740), u(360, 440)], u(.4, .8)) for i in range(m)]
        if R.random() < .3: q.append((m * .21 + .08, .36, [500, 880, 760, 560], 1., .035, 36))
        return air(pipe(q, .55, .10), .4, .10, 300, 5000)
    save('hens', loops(cluck, 18, .5, 1.9, .25, .9), loud=.045)
    def hoot(): f = u(.94, 1.05); return air(pipe([(0, .62, [f * 790, f * 835, f * 800], .9), (2.1, .10, [f * 800, f * 790], .4), (2.36, 1.35, [f * 790, f * 838, f * 800, f * 770], 1., .012, 13)], .10, .05), 2.2, .4, 300, 4000)
    save('owl', loops(hoot, 26, 6., 11., .4, 1.), loud=.035)
    def chirp():
        k = R.integers(0, 4); f = u(2600, 5200)
        if k == 0: return pipe([(i * .13, .07, [f, f * 1.12], .8) for i in range(R.integers(3, 8))], .05)
        if k == 1: return pipe([(i * u(.18, .26), u(.10, .18), [f * u(.7, 1.1) for _ in range(3)], 1.) for i in range(R.integers(3, 6))], .06)
        if k == 2: return pipe([(0, .5, [f, f * .8], .7, .05, 30), (.6, .2, [f * 1.2, f * .9], .8)], .04)
        return pipe([(i * .27, .09, [f * (1.25 if i % 2 else 1.)], .8) for i in range(R.integers(4, 9))], .08)
    save('birds', loops(lambda: air(chirp(), 1.4, .3, 800, 9000), 24, .35, 1.3, .12, .8), loud=.04)
def g_steps():
    r = R.random; u = lambda a, b: a + (b - a) * r()
    def grains(n, dur, lo, hi, d0, d1, peak=.35):
        y = np.zeros(int((dur + .05) * SR))
        for _ in range(n): q = np.clip(R.beta(2, 3.2), 0, 1); f = u(lo, hi); grain(y, q * dur * SR, (r() ** 2 * .9 + .1) * burst(.02, f * .75, min(f * 1.35, 15000), .0002, u(d0, d1)))
        return y
    def thump(f=85, d=.035, k=1.): return modes(.16, [f, f * 1.7], [d, d * .6], [k, k * .4], .003)
    kinds = {
        'grass': lambda: add((0, .55 * thump(70, .03)), (0, .55 * burst(.22, 1200, 6500, .03, .045)), (.0, 1.1 * grains(26, .16, 1800, 7000, .0008, .003)), (u(.07, .11), .35 * burst(.2, 1500, 7000, .03, .04))),
        'dirt': lambda: add((0, 1. * thump(80, .032)), (0, .5 * burst(.12, 350, 2200, .003, .025)), (0, 1.0 * grains(34, .13, 900, 4600, .0008, .003)), (u(.07, .1), .5 * grains(16, .08, 1200, 5000, .0008, .0025))),
        'stone': lambda: add((0, .8 * thump(120, .018)), (0, 1.1 * burst(.05, 900, 5200, .0004, .006)), (0, .30 * modes(.09, [u(1100, 1500), u(2300, 3100)], [.010, .006], [1, .6])), (u(.075, .105), .7 * burst(.05, 1200, 6000, .0004, .005)), (u(.03, .05), .16 * burst(.12, 2200, 7000, .02, .03))),
        'wood': lambda: add((0, 1.2 * modes(.26, [u(92, 112), u(170, 205), u(300, 360), u(520, 620)], [.055, .045, .030, .018], [1, .8, .5, .25], .0015)), (0, .55 * burst(.05, 700, 3600, .0005, .007)), (u(.08, .11), .55 * modes(.16, [u(130, 160), u(260, 310)], [.030, .022], [1, .6])), *([(.02, .22 * creak(.28, 90, 150))] if r() < .25 else [])),
        'sand': lambda: add((0, .6 * thump(65, .035)), (0, 1. * burst(.24, 500, 3600, .03, .055)), (0, .7 * grains(40, .18, 1500, 6000, .0006, .002))),
        'snow': lambda: (lambda n: add((0, .5 * thump(75, .03)), (0, 1.3 * band(white(n), 500, 3400) * (.35 + .65 * (np.sin(np.cumsum(np.interp(np.arange(n), [0, n], [150, 95])) * 2 * np.pi / SR) > .2)) * np.sin(np.pi * np.arange(n) / n) ** .7), (.02, .8 * grains(40, .16, 2200, 8000, .0005, .0018))))(int(.2 * SR)),
        'shallow': lambda: add((0, .8 * burst(.4, 400, 3600, .012, .07)), (.01, .5 * bubbles(int(.4 * SR), 240, .0025, .013, loop=False) * np.exp(-np.arange(int(.4 * SR)) / SR / .11)), (0, .5 * thump(80, .03))),
        'swim': lambda: add((0, .7 * burst(.9, 250, 1700, .16, .20)), (.12, .45 * bubbles(int(.8 * SR), 150, .004, .018, loop=False) * np.hanning(int(.8 * SR))))}
    for k, fn in kinds.items():
        for i in range(7): save(f'step_{k}{i}', fn(), .6, 4)
    for i in range(3): save(f'land{i}', add((0, 1.3 * thump(62, .05)), (0, .5 * burst(.2, 250, 2400, .002, .04)), (.02, .6 * grains(30, .14, 900, 4200, .0008, .003))), .75)
    for i in range(3): save(f'jump{i}', add((0, .8 * burst(.25, 500, 3200, .03, .05)), (0, .4 * thump(80, .03))), .45)
# ---------- двери, сундуки, мелочи ----------
def g_doors():
    u = lambda a, b: a + (b - a) * R.random(); latch = lambda k=1.: add((0, k * burst(.03, 1500, 6500, .0003, .003)), (0, k * .4 * modes(.12, [u(1900, 2500), u(3300, 4200)], [.018, .010], [1, .5])), (.045, k * .8 * burst(.04, 600, 3200, .0004, .006)))
    boom = lambda k=1.: add((0, k * modes(.45, [u(58, 72), u(105, 130), u(190, 230), u(310, 380)], [.075, .055, .035, .02], [1, .8, .5, .25], .001)), (0, k * .5 * burst(.08, 200, 1800, .0008, .014)))
    for i in range(4): f = u(55, 85); save(f'door{i}', add((0, .7 * latch()), (.10, u(.5, .9) * creak(u(.5, .75), f, f * u(1.3, 2.), 1.)), (.12, .10 * burst(.6, 150, 900, .2, .2))), .55)
    for i in range(3): save(f'shut{i}', air(add((0, .25 * creak(.22, 110, 70)), (.18, 1.1 * boom()), (.23, .5 * latch())), .5, .12), .75)
    for i in range(3): save(f'chest{i}', add((0, .6 * latch()), (.08, .7 * creak(.42, 80, 160)), (.52, .5 * boom(.6))), .55)
    for i in range(3): save(f'chestx{i}', add((0, .3 * creak(.15, 140, 90)), (.13, .9 * boom(.8)), (.17, .35 * latch())), .6)
    for i in range(3): save(f'creak{i}', air(add((0, .9 * creak(u(.55, .8), u(60, 80), u(110, 170))), (u(.6, .75), .5 * creak(.3, 130, 80))), .4, .12), .5)
    for i in range(3): save(f'knock{i}', add(*[(j * u(.19, .24), modes(.2, [u(150, 170), u(290, 330), u(520, 600)], [.035, .024, .014], [1, .7, .4], .0008)) for j in range(3)]), .7)
    for i in range(4): save(f'page{i}', add((0, .5 * burst(.3, 1800, 7500, .06, .06)), (.16, .45 * burst(.12, 2600, 9000, .01, .02))), .35)
    for i in range(3): save(f'cloth{i}', burst(.4, 500, 3400, .06, .08), .35)
    save('torch', add((0, .8 * burst(.12, 1500, 6000, .002, .02)), (.05, 1.2 * burst(1., 120, 1100, .10, .22)), (.05, .2 * burst(.6, 2000, 7000, .05, .12))), .55); save('torchx', burst(.45, 200, 1500, .01, .10), .5); save('click', add((0, modes(.05, [900, 1500], [.007, .004], [1, .5])), (0, .3 * burst(.02, 2000, 6000, .0003, .002))), .25)
    for i in range(3): n = int(2.4 * SR); save(f'gate{i}', air(add(*[(j * .16 + u(0, .03), .6 * burst(.05, 1500, 5000, .0004, .008) + .3 * modes(.05 + .0, [u(700, 1100)], [.012], [1])[:int(.05 * SR)]) for j in range(14)], (0, .8 * band(color(n, 1.5), 45, 300) / 3 * np.hanning(n))), .8, .15), .7)
# ---------- колокола, наковальня ----------
def g_metal():
    def bell(f, dur, k=1.):
        P = ((.5, 1., .55, 0), (1, .8, 1., .3), (1.2, .55, .8, .4), (1.5, .4, .45, .5), (2, .42, .75, .8), (2.52, .24, .3, .9), (3.02, .2, .24, 1.1), (4.1, .12, .18, 1.6), (5.4, .07, .1, 2.)); t = np.arange(int(dur * SR)) / SR; y = np.zeros(len(t))
        for m, d, v, b in P: y += v * np.exp(-t / (dur * .28 * d)) * (np.sin(2 * np.pi * f * m * t) + .6 * np.sin(2 * np.pi * (f * m + b) * t + 1))
        s = burst(.06, 1200, 6000, .0004, .012); y[:len(s)] += 1.6 * s; return y * np.minimum(1, t / .002) * k
    save('bell_big', air(bell(174, 11), 2.4, .25, 100, 3500), .75); save('bell_mid', air(bell(311, 7), 1.8, .2, 200, 4500), .65); save('bell_small', bell(1180, 2.6), .35)
    for i in range(4): f = 1500 * (1 + .05 * R.normal()); save(f'anvil{i}', add((0, modes(1.5, [f, f * 1.51, f * 2.31, f * 3.12, f * 4.4], [.32, .24, .16, .10, .06], [.8, .7, .5, .35, .2], .0004)), (0, .9 * burst(.05, 900, 6000, .0003, .006)), (0, .7 * modes(.2, [170, 260], [.03, .02], [1, .5]))), .55)
    t = np.arange(SR * 9) / SR; save('gong', sum(v * np.sin(2 * np.pi * 74 * m * t + a * 6) * np.exp(-t / (d * .5)) * np.minimum(1, t / (.01 + a)) for m, v, d, a in ((1, .6, 7, .01), (1.48, .4, 6, .04), (2.02, .36, 5, .1), (2.71, .25, 4.4, .2), (3.6, .18, 3.4, .3), (5.1, .12, 2.6, .4), (7.3, .07, 2, .5))), .75)
# ---------- рога, удары, монеты, знаки ----------
def g_misc():
    u = lambda a, b: a + (b - a) * R.random()
    def brass(parts, dur, k0=1.):
        """Рог: гармоники раскрываются вслед за силой дыхания."""
        n = int(dur * SR); t = np.arange(n) / SR; f = np.zeros(n); e = np.zeros(n)
        for t0, d, fa, fb in parts: i = int(t0 * SR); m = min(n - i, int(d * SR)); q = np.linspace(0, 1, m); f[i:i + m] = fa + (fb - fa) * np.clip(q * 6, 0, 1); e[i:i + m] = np.minimum(1, np.minimum(q * d / .16, (1 - q) * d / .5)) * (.85 + .15 * np.sin(np.pi * q))
        f[f == 0] = parts[-1][3]; f *= 1 + .004 * np.sin(2 * np.pi * 4.8 * t); ph = 2 * np.pi * np.cumsum(f) / SR; e = band(e, None, 12, 1); x = sum(np.sin(k * ph + k * .3) * np.clip(e, 0, 1) ** (1 + k * .22) / k ** .75 for k in range(1, 15)); return x * k0 + .05 * band(white(n), 200, 1600) * np.clip(e, 0, 1)
    save('horn', air(brass([(0, 1.25, 98, 98), (1.2, 3.0, 98, 146.8)], 4.6), 3.2, .5, 120, 2600), .8); save('bighorn', air(brass([(0, 2.1, 62, 65.4), (1.95, 3.6, 65.4, 98)], 6.), 3.8, .55, 60, 1700), .85)
    t = np.arange(int(2.6 * SR)) / SR; save('chime', sum(v * np.sin(2 * np.pi * 1000 * m * t) * np.exp(-t / d) for m, v, d in ((1, 1, .75), (2.005, .4, .42), (2.76, .22, .26), (4.07, .1, .14), (5.4, .06, .08))) * np.minimum(1, t / .0015) + add((0, .5 * burst(.03, 2500, 8000, .0003, .004)), (0, np.zeros(len(t))))[:len(t)], .5)
    for i in range(3): save(f'hit{i}', add((0, 1.1 * modes(.3, [u(85, 110), u(160, 200)], [.05, .035], [1, .6])), (0, .8 * burst(.12, 250, 2200, .001, .018)), (.01, .35 * burst(.2, 1500, 6500, .004, .03))), .75)
    for i in range(3): save(f'plop{i}', add((0, pipe([(0, .10, [380, 760], 1.)], .1)), (.01, .5 * burst(.25, 500, 2600, .004, .05)), (.10, .5 * pipe([(0, .07, [620, 980], 1.)], .1)), (.17, .3 * pipe([(0, .06, [820, 1150], 1.)], .1))), .45)
    save('well', air(add((0, .02 * white(10)), (1.35, pipe([(0, .12, [300, 640], 1.)], .1)), (1.36, .9 * burst(.4, 300, 2000, .004, .08)), (1.5, .5 * pipe([(0, .08, [520, 860], 1.)], .1))), 1.9, .9, 150, 2600), .55)
    save('gulp', add(*[(j * .42 + .05, add((0, pipe([(0, .10, [190, 420], 1.)], .3)), (.05, .3 * burst(.12, 300, 1500, .01, .03)))) for j in range(3)]), .45); save('bite', add(*[(j * .36, add((0, .9 * burst(.06, 1500, 6000, .0008, .012)), (.02, .6 * burst(.12, 350, 1700, .006, .03)), (.07, .4 * burst(.05, 2500, 8000, .0008, .008)))) for j in range(3)]), .45)
    for i in range(3): save(f'coin{i}', add(*[(j * .055 + u(0, .02), modes(.5, [u(3400, 4300), u(5600, 6900), u(8000, 9600)], [.09, .06, .03], [1, .7, .4], .0003)) for j in range(3)]), .35)
    pl = lambda m, v=1.: v * (lambda t: (np.sin(2 * np.pi * 440 * 2 ** ((m - 69) / 12) * t) + .4 * np.sin(2 * np.pi * 880 * 2 ** ((m - 69) / 12) * t) + .15 * np.sin(2 * np.pi * 1320 * 2 ** ((m - 69) / 12) * t)) * np.exp(-t / .55) * np.minimum(1, t / .003))(np.arange(int(2 * SR)) / SR)
    save('find', air(add(*[(j * .11, pl(m, .8)) for j, m in enumerate((67, 71, 74, 79))]), 1.6, .5), .45); save('good', air(add((0, pl(69)), (.10, pl(76))), 1.2, .4), .38); save('bad', air(add((0, pl(62)), (.13, pl(61)), (.26, pl(56))), 1.2, .3), .4)
    for i in range(3): save(f'item{i}', add((0, .8 * burst(.12, 500, 2600, .006, .03)), (.02, .3 * modes(.1, [u(420, 520)], [.02], [1]))), .3)
def vowel(dur, f0, F, B=(80, 110, 170), tilt=1.15, wob=5.2, shake=.012, top=5200):
    n = int(dur * SR); q = np.linspace(0, 1, n); t = np.arange(n) / SR; k = lambda L: np.interp(q, np.linspace(0, 1, len(L)), L); f = k(f0) * (1 + shake * np.sin(2 * np.pi * wob * t) + .006 * drift(n, .12, -1, 1)); ph = 2 * np.pi * np.cumsum(f) / SR; FF = [k(L) for L in F]; o = np.zeros(n)
    for h in range(1, int(top / min(f0)) + 1): fh = f * h; o += np.sin(h * ph + h * h * .7) / h ** tilt * sum(v / (1 + ((fh - G) / b) ** 2) for G, b, v in zip(FF, B, (1, .7, .3))) * (fh < top)
    return o / (np.abs(o).max() + 1e-9) * np.minimum(1, np.minimum(q * dur / .07, (1 - q) * dur / .22))
def g_voice():
    """Голос без слов: гармоники, которым рот меняет силу. Отклик грота и бормотание старого дерева."""
    y = vowel(1.0, [185, 235, 250, 205], [[700, 720, 420, 320], [1150, 1100, 860, 760], [2500, 2450, 2300, 2250]])
    save('echo', air(add(*[(d, g * band(y, 160, lo, 1)) for d, g, lo in ((.12, .9, 2600), (.78, .55, 1700), (1.45, .33, 1150), (2.15, .19, 800), (2.9, .10, 600))]), 2.6, .7, 150, 2400), .6)
    y = vowel(2.9, [46, 58, 52, 64, 50, 42], [[300, 430, 330, 480, 360, 260], [680, 900, 700, 960, 760, 600], [2100, 2200, 2100, 2250, 2150, 2050]], (70, 100, 160), 1.0, 3.1, .02, 2400); n = len(y); y *= .55 + .45 * drift(n, .34)
    save('treevoice', air(add((0, .9 * y), (.15, .28 * creak(2.3, 34, 62, 1., .4)), (0, .18 * band(color(n, 1.6), 40, 220) / 1.)), 1.6, .35, 60, 1800), .75)
def g_beasts():
    """Голоса зверей. Кошка: рот открывается и закрывается — «м-я-у»; мурлыканье — четверть сотни толчков в секунду на вдохе и выдохе."""
    def meow(dur, f0, mouth, breath=.05):
        n = int(dur * SR); q = np.linspace(0, 1, n); m = np.interp(q, np.linspace(0, 1, len(mouth)), mouth); x = np.linspace(0, 1, 9); M = np.interp(x, np.linspace(0, 1, len(mouth)), mouth); F1 = list(430 + 760 * M); F2 = list(1050 + 1250 * np.interp(x, [0, .12, .35, .7, 1], [.55, .95, .75, .25, 0])); F3 = list(3000 + 500 * M)
        y = vowel(dur, f0, [F1, F2, F3], (130, 190, 330), .62, 6.5, .010, 11000); e = np.convolve(np.pad(m, 600, 'edge'), np.ones(1201) / 1201, 'valid')[:n]; y *= .12 + .88 * e ** 1.3; y += breath * band(white(n), 1500, 7000) * e * np.minimum(1, (1 - q) * 5); return air(y, .45, .16, 300, 5000)
    save('meow0', meow(.78, [430, 560, 690, 660, 560, 440], [0, .55, 1, .9, .45, .05]), .6); save('meow1', meow(.56, [520, 700, 780, 700, 560], [.05, .8, 1, .55, .08]), .55); save('meow2', meow(1.05, [390, 470, 600, 640, 590, 500, 400], [0, .35, .85, 1, .8, .4, .02]), .6)
    n = int(3.6 * SR); y = np.zeros(n); t = 0.; k = 0
    while t < 3.5:
        c = (t % 1.32) / 1.32; out = c < .56; w = np.sin(np.pi * (c / .56 if out else (c - .60) / .40)) if out or c > .60 else 0; f = 26.5 if out else 23.5
        if w > 0: grain(y, t * SR, w ** .6 * (1 if out else .62) * (.85 + .3 * R.random()) * add((0, modes(.05, [R.uniform(68, 82), R.uniform(150, 190), R.uniform(330, 400)], [.016, .010, .006], [1, .55, .22], .001)), (0, .16 * burst(.03, 250, 1400, .001, .006))))
        t += 1 / f * (1 + .05 * R.standard_normal()); k += 1
    save('purr', y * np.minimum(1, np.minimum(np.arange(n), np.arange(n)[::-1]) / (.25 * SR)), .5)
G = {k[2:]: v for k, v in list(globals().items()) if k.startswith('g_')}
for k in (WANT or G): R = np.random.default_rng(sum(map(ord, k)) + 7); G[k]()
print('звуки готовы:', ' '.join(WANT or G), len(os.listdir(OUT)))
