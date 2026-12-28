"""Кожица листа: 14 настоящих листьев с фотографий, расправленных в прямоугольник 192×512 (верх — кончик). → skins.npy"""
from lib import *
GLOSS = [(5, 8, 60, 206), (64, 8, 137, 158), (205, 14, 264, 146), (277, 6, 328, 166), (5, 250, 74, 388), (84, 230, 144, 398), (166, 238, 228, 396)]
MATTE = [(172, 160, 214, 250), (242, 152, 278, 234), (92, 255, 132, 362), (150, 278, 192, 372), (218, 270, 256, 354)]
LONG = [(66, 125, 122, 338), (206, 125, 248, 332)]
def one(rgb, al, box):
    k = al.shape[0] / 400; x0, y0, x1, y1 = [int(v * k) for v in box]; a = al[y0:y1, x0:x1] > 127; c = rgb[y0:y1, x0:x1].astype(np.float32); lab, n = ndi.label(a); a = lab == 1 + np.argmax(ndi.sum(a, lab, range(1, n + 1))); w = a.sum(1); ys = np.where(w > w.max() * .16)[0]; ys = np.arange(ys[0], ys[-1] + 1)
    L = np.array([np.argmax(a[y]) for y in ys], float); R = np.array([a.shape[1] - 1 - np.argmax(a[y][::-1]) for y in ys], float); L = ndi.gaussian_filter1d(L, 3); R = ndi.gaussian_filter1d(R, 3); t = np.linspace(.03, .97, 512) * (len(ys) - 1); m = (L + R) / 2; h = (R - L) / 2; u = np.linspace(-.9, .9, 192)
    X = np.interp(t, np.arange(len(ys)), m)[:, None] + np.interp(t, np.arange(len(ys)), h)[:, None] * u; Y = np.repeat((ys[0] + t)[:, None], 192, 1); return np.stack([ndi.map_coordinates(c[..., q], [Y, X], order=1, mode='nearest') for q in range(3)], -1).clip(0, 255).astype(np.uint8)
def sheet(name, diff, alpha, boxes): d = f'{SRC}{name}/'; al = np.asarray(Image.open(d + alpha).convert('L')); im = np.asarray(Image.open(f'{d}textures/{diff}').convert('RGB').resize(al.shape[::-1])); return [one(im, al, b) for b in boxes]
if __name__ == '__main__':
    L = sheet('island_tree_01', 'island_tree_01_leaves_diff_2k.jpg', 'alpha_leaves.png', GLOSS) + sheet('shrub_04', 'shrub_04_diff_2k.jpg', 'alpha_main.png', MATTE) + sheet('shrub_02', 'shrub_02_diff_2k.jpg', 'alpha_main.png', LONG); a = np.stack(L); np.save(TMP + 'skins.npy', a); print(a.shape)
