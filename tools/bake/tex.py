# Материалы: сканы Poly Haven (лицензия CC0) → слои для шейдера игры.
# Запуск: python3 tools/bake/tex.py <кэш> <куда> [размер]
# Цвет хранится как отклонение от среднего (0,5 = без изменений): сам оттенок задаёт строитель мира.
import json, os, subprocess, sys, concurrent.futures as cf
import numpy as np
from PIL import Image

# слой: (имя скана, размер плитки в метрах или None, сила рельефа, доля своего цвета)
SOLID = [
    ('beige_wall_001', None, 0.6), ('painted_plaster_wall', None, 1.0), ('old_planks_02', None, 1.0), ('rough_wood', 1.0, 0.9), ('medieval_blocks_03', None, 1.0), ('old_stone_wall', None, 1.0),
    ('clay_roof_tiles_03', None, 1.0), ('grey_roof_tiles_02', None, 1.0), ('thatch_roof_angled', 1.1, 1.0), ('cobblestone_floor_08', None, 1.0), ('dirt_floor', None, 1.0), ('leafy_grass', None, 1.0),
    ('rough_linen', 0.5, 0.8), ('rust_coarse_01', None, 0.5), ('medieval_red_brick', None, 1.0), ('bark_brown_02', None, 1.0), ('stone_tiles_02', None, 1.0), ('leafy_grass', None, 0.6),
    ('beam_wall_01', 1.4, 1.0), ('roof_slates_02', None, 1.0), ('patterned_clay_plaster', None, 0.8), ('marble_mosaic_tiles', None, 0.6), ('marble_rock_01', None, 0.35), ('rock_face_03', None, 1.0),
]
GROUND = [('forrest_ground_01', None, 1), ('leafy_grass', None, 1), ('brown_mud_leaves_01', None, 1), ('leaves_forest_ground', None, 1), ('dirt_floor', None, 1), ('rocky_trail', None, 1), ('farm_soil', None, 1), ('sand_01', None, 1), ('coast_sand_01', None, 1), ('snow_02', None, 1), ('rock_face_03', None, 1), ('cliff_side', None, 1), ('gravel_floor', None, 1), ('cobblestone_floor_08', None, 1), ('stone_tiles_02', None, 1), ('withered_grass', None, 1)]
C, OUT = sys.argv[1], sys.argv[2]; S = int(sys.argv[3]) if len(sys.argv) > 3 else 1024; RES = '1k' if S <= 1024 else '2k'
os.makedirs(C, exist_ok=True); os.makedirs(OUT, exist_ok=True)

def curl(u, p=None):
    a = ['curl', '-sSf', '-m', '90', '--retry', '3', u]
    if p: a += ['-o', p + '.part']
    r = subprocess.run(a, capture_output=True)
    if r.returncode: raise RuntimeError(u + ' ' + r.stderr.decode()[:200])
    if p: os.rename(p + '.part', p)
    return r.stdout

def fetch(n):
    j = os.path.join(C, n + '.json')
    if not os.path.exists(j): curl('https://api.polyhaven.com/files/' + n, j)
    i = os.path.join(C, n + '.info.json')
    if not os.path.exists(i): curl('https://api.polyhaven.com/info/' + n, i)
    d = json.load(open(j)); o = {}
    for k, names in {'diff': ('Diffuse', 'Color', 'diff', 'col1', 'coll1'), 'nor': ('nor_gl',), 'arm': ('arm',), 'ao': ('AO',), 'rough': ('Rough',), 'disp': ('Displacement',)}.items():
        for q in names:
            if q in d and RES in d[q]:
                f = d[q][RES].get('jpg') or d[q][RES].get('png'); p = os.path.join(C, f'{n}_{k}_{RES}.' + f['url'].rsplit('.', 1)[1])
                if not os.path.exists(p): curl(f['url'], p)
                o[k] = p; break
    o['size'] = json.load(open(i)).get('dimensions', [2000])[0] / 1000
    return o

def img(p, mode='RGB'): return np.asarray(Image.open(p).convert(mode).resize((S, S), Image.LANCZOS), np.float32) / 255
lin = lambda x: np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
enc = lambda x: np.where(x <= 0.0031308, x * 12.92, 1.055 * np.clip(x, 0, None) ** (1 / 2.4) - 0.055)

def make(kind, table):
    names = list(dict.fromkeys(q[0] for q in table))
    with cf.ThreadPoolExecutor(6) as ex: F = dict(zip(names, ex.map(fetch, names)))
    info = []
    for i, (n, size, bump) in enumerate(table):
        f = F[n]; c = lin(img(f['diff'])); m = c.reshape(-1, 3).mean(0); d = np.clip(c / m * 0.5, 0, 1); h = img(f['disp'], 'L') if 'disp' in f else c.mean(2); h = (h - h.min()) / max(1e-3, h.max() - h.min())
        a = np.dstack([enc(d), h]); nr = img(f['nor']); xy = (nr[..., :2] * 2 - 1) * bump * 0.5 + 0.5
        if 'arm' in f: q = img(f['arm']); ao, ro = q[..., 0], q[..., 1]
        else: ao = img(f['ao'], 'L') if 'ao' in f else np.ones((S, S), np.float32); ro = img(f['rough'], 'L') if 'rough' in f else np.full((S, S), 0.8, np.float32)
        b = np.dstack([xy, ro, ao]); Image.fromarray((a * 255 + 0.5).astype(np.uint8), 'RGBA').save(f'{OUT}/{kind}_{i:02d}_a.png'); Image.fromarray((b * 255 + 0.5).astype(np.uint8), 'RGBA').save(f'{OUT}/{kind}_{i:02d}_b.png')
        info.append({'name': n, 'size': size or f['size'], 'mean': [round(float(v), 4) for v in m]}); print(kind, i, n, info[-1]['size'], info[-1]['mean'])
    json.dump(info, open(f'{OUT}/{kind}.json', 'w'))
for kind, t in (('solid', SOLID), ('ground', GROUND)):
    if len(sys.argv) < 5 or kind in sys.argv[4:]: make(kind, t)
