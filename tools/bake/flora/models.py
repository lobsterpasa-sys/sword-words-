"""Вырастить модели (в несколько процессов) → models/*.npz. python3 models.py [имена]"""
import sys, time, pickle; from multiprocessing import Pool; from lib import *; import grow, small, species as sp
def one(m):
    n, s, how, seed, H = m; t = time.time(); q = sp.S[s]; f = getattr(grow, how, None) or getattr(small, how, None)
    if f is None: q = dict(q, fruit=how) if how in ('pumpkin', 'melon') else q; f = small.gourd if how in ('pumpkin', 'melon') else eval(how, vars(small))
    o = f(q, seed, H, sp.CARDS[s]) if how == 'broad' and s in sp.CARDS else f(q, seed, H); o['name'] = n; o['im'] = q.get('im', 1); o['vis'] = q.get('vis', 16); o['sp'] = s; pickle.dump(o, open(f'{TMP}models/{n}.pkl', 'wb')); return n, [(0 if w is None else len(w['i'])) for w, _ in o['lod']], [0 if l is None else len(l['i']) for _, l in o['lod']], round(o['R'], 1), round(time.time() - t, 1)
if __name__ == '__main__':
    os.makedirs(TMP + 'models', exist_ok=True); L = [m for m in sp.M if len(sys.argv) < 2 or any(m[0].startswith(a) for a in sys.argv[1:])]
    with Pool(4) as p:
        for x in p.imap_unordered(one, L): print(*x, flush=True)
