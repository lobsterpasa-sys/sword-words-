"""Вещи и причёски в формате mhclo: вершины привязаны к телу (три вершины, доли, отступ)."""
import os
import numpy as np


class Clo:
    def __init__(s, path):
        s.dir = os.path.dirname(path); s.name = os.path.basename(path)[:-6]; s.scale = {}; I = []; W = []; O = []; mode = None; s.delete = []; s.obj = s.mat = None
        for l in open(path, errors='replace'):
            q = l.split()
            if not q or q[0].startswith('#'): continue
            if q[0] == 'verts': mode = 'v'; continue
            if q[0] in ('x_scale', 'y_scale', 'z_scale'): s.scale['xyz'.index(q[0][0])] = (int(q[1]), int(q[2]), float(q[3])); continue
            if q[0] == 'obj_file': s.obj = q[1]; mode = None; continue
            if q[0] == 'material': s.mat = q[1]; continue
            if q[0] == 'delete_verts': mode = 'd'; continue
            if q[0].replace('.', '').replace('-', '').isalpha() or '_' in q[0]: mode = None; continue
            if mode == 'v':
                if len(q) == 1: I.append([int(q[0])] * 3); W.append([1, 0, 0]); O.append([0, 0, 0])
                elif len(q) >= 9: I.append([int(v) for v in q[:3]]); W.append([float(v) for v in q[3:6]]); O.append([float(v) for v in q[6:9]])
                elif len(q) == 6: I.append([int(v) for v in q[:3]]); W.append([float(v) for v in q[3:6]]); O.append([0, 0, 0])
        s.I = np.array(I, np.int64).reshape(-1, 3); s.W = np.array(W); s.O = np.array(O); P = []; UV = []; F = []; FT = []
        for l in open(os.path.join(s.dir, s.obj), errors='replace'):
            q = l.split()
            if not q: continue
            if q[0] == 'v': P.append([float(v) for v in q[1:4]])
            elif q[0] == 'vt': UV.append([float(v) for v in q[1:3]])
            elif q[0] == 'f': a = [v.split('/') for v in q[1:]]; F += [[int(a[0][0]) - 1, int(a[i][0]) - 1, int(a[i + 1][0]) - 1] for i in range(1, len(a) - 1)]; FT += [[int(a[k][1]) - 1 if len(a[k]) > 1 and a[k][1] else 0 for k in (0, i, i + 1)] for i in range(1, len(a) - 1)]
        s.raw = np.array(P); F = np.array(F); FT = np.array(FT); UV = np.array(UV) if UV else np.zeros((1, 2)); k = np.stack([F.ravel(), FT.ravel()], 1); u, inv = np.unique(k, axis=0, return_inverse=True); s.src = u[:, 0]; s.uv = UV[u[:, 1]]; s.T = inv.reshape(-1, 3); s.tex = {}
        m = os.path.join(s.dir, s.mat) if s.mat else None
        if m and os.path.exists(m):
            for l in open(m, errors='replace'):
                q = l.split()
                if len(q) > 1 and q[0].endswith('Texture'): s.tex[q[0]] = os.path.normpath(os.path.join(s.dir, ' '.join(q[1:])))

    def fit(s, V, unit=0.1):
        """Вершины на теле V (метры). Отступы растягиваются вместе с головой или туловищем."""
        k = np.ones(3)
        for a, (i, j, d) in s.scale.items(): k[a] = abs(V[i][a] - V[j][a]) / d
        P = (V[s.I] * s.W[:, :, None]).sum(1) + s.O * k; return P[s.src]
