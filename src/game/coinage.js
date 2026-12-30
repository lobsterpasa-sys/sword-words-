import { TAU } from '../core/math.js';

// Чеканка: бронзовая с колосом, серебряная с башней, золотая с короной. Край неровный, как у битой молотом монеты.

/** Цвет металла: бронза, серебро, золото. */
export const METAL = ['#b0683a', '#ccd2d9', '#efb63a'];
const DARK = ['#6b3b1f', '#7d8590', '#a4701a'], PALE = ['#d18d5c', '#eef2f5', '#ffd873'];
/** Плоский выпуклый кусочек рисунка: P — точки [x, z] по кругу. */
function chip(g, P, y0, y1) { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } if (s > 0) P = P.slice().reverse(); g.poly(P.map(([x, z]) => [x, y1, z])); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); } }
const EMBLEM = [
  (g, R, y, h) => { chip(g, [[-0.05 * R, 0.66 * R], [0.05 * R, 0.66 * R], [0.04 * R, -0.4 * R], [-0.04 * R, -0.4 * R]], y, y + h * 0.6); const grain = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a), P = []; for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, u = Math.cos(t) * 0.1 * R, v = Math.sin(t) * 0.2 * R; P.push([x * R + u * c - v * s, z * R + u * s + v * c]); } chip(g, P, y, y + h); }; grain(0, -0.52, 0); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) grain(s * 0.17, -0.34 + i * 0.215, s * 0.5); },
  (g, R, y, h) => { const b = (x0, z0, x1, z1, k = 1) => chip(g, [[x0 * R, z0 * R], [x1 * R, z0 * R], [x1 * R, z1 * R], [x0 * R, z1 * R]], y, y + h * k); b(-0.33, -0.22, 0.33, 0.5); b(-0.45, 0.5, 0.45, 0.62, 1.2); b(-0.43, -0.34, 0.43, -0.2, 1.25); for (const x of [-0.43, -0.12, 0.19]) b(x, -0.56, x + 0.24, -0.33, 1.25); g.color(DARK[1]); b(-0.11, 0.12, 0.11, 0.5, 1.35); b(-0.045, -0.12, 0.045, 0.02, 1.35); },
  (g, R, y, h) => { chip(g, [[-0.5, 0.42], [0.5, 0.42], [0.47, 0.2], [-0.47, 0.2]].map(([a, b]) => [a * R, b * R]), y, y + h * 1.2); for (const [a, m, b, t] of [[-0.47, -0.56, -0.13, -0.3], [-0.2, 0, 0.2, -0.52], [0.13, 0.56, 0.47, -0.3]]) chip(g, [[a * R, 0.21 * R], [b * R, 0.21 * R], [m * R, t * R]], y, y + h); for (const [x, z] of [[-0.56, -0.36], [0, -0.58], [0.56, -0.36]]) chip(g, Array.from({ length: 8 }, (_, i) => [x * R + Math.sin(i / 8 * TAU) * 0.09 * R, z * R + Math.cos(i / 8 * TAU) * 0.09 * R]), y, y + h * 1.3); g.color(DARK[2]); chip(g, Array.from({ length: 8 }, (_, i) => [Math.sin(i / 8 * TAU) * 0.075 * R, 0.31 * R + Math.cos(i / 8 * TAU) * 0.075 * R]), y, y + h * 1.5); },
];
/** Одна монета лёжа: k — металл, R — радиус, face — нужен ли рисунок. */
export function coin(g, k, r, R = 0.025, face = true) {
  const n = 28, H = R * 0.17, ph = r.range(0, 6), W = Array.from({ length: n + 1 }, (_, i) => { const t = (i % n) / n * TAU; return 1 + 0.018 * Math.sin(t * 3 + ph) + 0.014 * Math.sin(t * 5 + ph * 2) - (Math.sin(t * 2 + ph) > 0.93 ? 0.025 : 0); }), P = [[0, 0, 0, -1], [0.93, 0, 0.3, -1], [1, 0.3, 1, -0.2], [1, 0.72, 1, 0.25], [0.95, 0.98, 0.25, 1], [0.86, 0.98, -0.3, 1], [0.82, 0.8, -0.2, 1], [0, 0.8, 0, 1]], s = g.n;
  g.mat('metal', METAL[k], { gloss: 0.9, scale: 2 }); for (const [q, y, nr, ny] of P) for (let i = 0; i <= n; i++) { const t = i / n * TAU, a = Math.sin(t), c = Math.cos(t), l = Math.hypot(nr, ny); g.vert(a * q * R * W[i], y * H, c * q * R * W[i], a * nr / l, ny / l, c * nr / l, i / n, q); }
  for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < n; i++) { const a = s + j * (n + 1) + i, b = a + 1, c = b + n + 1, d = a + n + 1; g.tri3(a, b, c); g.tri3(a, c, d); }
  if (!face) return; g.color(PALE[k]); EMBLEM[k](g, R * 0.98, H * 0.8, H * 0.26); g.color(DARK[k]); for (let i = 0; i < 30; i++) { const t = i / 30 * TAU, x = Math.sin(t) * R * 0.75, z = Math.cos(t) * R * 0.75, e = R * 0.028; chip(g, [[x - e, z], [x, z - e], [x + e, z], [x, z + e]], H * 0.8, H * 0.95); }
}
/** Кучка в ячейке и в кошеле: k — чем блестит. К золоту добавлено серебро, к серебру — бронза. */
export function pile(g, r, k = 0) {
  const at = (x, y, z, a, b, m, q) => { g.push().move(x + r.range(-0.0015, 0.0015), y, z + r.range(-0.0015, 0.0015)).rotX(a).rotZ(b); g.push().rotY(q); coin(g, m, r); g.pop().pop(); }, h = 0.0044, low = Math.max(0, k - 1);
  for (let i = 0; i < 6; i++) at(-0.031, i * h, -0.012, 0, 0, k, i === 5 ? 0.5 : i); for (let i = 0; i < 4; i++) at(0.022, i * h, -0.026, 0, 0, low, i === 3 ? 0.3 : i); at(0.047, 0.0005, 0.012, 0.03, 0.04, k === 2 ? 0 : low, 0.7); at(-0.006, 0.0005, 0.037, 0.02, -0.03, k, 0.6); g.push().move(0.017, 0.0225, 0.0135).rotY(0.42).rotX(1.02); coin(g, k, r, 0.027); g.pop();
}
