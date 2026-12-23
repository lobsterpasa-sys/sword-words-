import { TAU } from '../../core/math.js';

// Лепка сложных форм: сечения, скрученные в тело, и конусные брусья. Нужна для статуй и резьбы.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Восьмигранное сечение на высоте y: полуразмеры hx, hz, c — доля среза углов. */
export const oct = (y, hx, hz, c = 0.4, x = 0, z = 0) => { const a = hx * (1 - c), b = hz * (1 - c); return [[x + hx, y, z + b], [x + hx, y, z - b], [x + a, y, z - hz], [x - a, y, z - hz], [x - hx, y, z - b], [x - hx, y, z + b], [x - a, y, z + hz], [x + a, y, z + hz]]; };
/** Круглое сечение из n точек. */
export const rnd = (y, hx, hz, n = 12, x = 0, z = 0, ph = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + ph; return [x + Math.sin(a) * hx, y, z + Math.cos(a) * hz]; });
/** Тело по сечениям снизу вверх. ends: 't' — крышка сверху, 'b' — снизу. */
export function loft(g, R, ends = 't', aos) {
  for (let k = 1; k < R.length; k++) { const A = R[k - 1], B = R[k], n = A.length, a0 = aos ? aos[k - 1] : undefined, a1 = aos ? aos[k] : undefined; for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (aos) g.quad(A[i], A[j], B[j], B[i], a0, a0, a1, a1); else g.quad(A[i], A[j], B[j], B[i]); } }
  if (ends.includes('t')) g.poly(R[R.length - 1]); if (ends.includes('b')) g.poly(R[0].slice().reverse()); return g;
}
/** Гранёный брус переменной толщины: r0 → r1; k — сплющивание, up — куда смотрит высота сечения. */
export function limb(g, a, b, r0, r1, o = {}) {
  const n = o.n || 6, d = norm(sub(b, a)), up = o.up || (Math.abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]), s = norm(cross(up, d)), u = cross(d, s), k = o.k || 1, ph = o.ph ?? Math.PI / n;
  const ring = (p, r) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU + ph, c = Math.cos(t) * r, q = Math.sin(t) * r * k; return [p[0] + s[0] * c + u[0] * q, p[1] + s[1] * c + u[1] * q, p[2] + s[2] * c + u[2] * q]; });
  return loft(g, [ring(a, r0), ring(b, r1)], o.ends ?? 'tb');
}
/** Цепочка брусьев по точкам [x, y, z, r]. */
export function chain(g, P, o = {}) { for (let i = 1; i < P.length; i++) limb(g, P[i - 1], P[i], P[i - 1][3], P[i][3], { ends: (i === 1 ? 'b' : '') + (i === P.length - 1 ? 't' : ''), ...o }); return g; }
/** Плоская фигура, вытянутая вперёд из плоскости XY: контур против часовой. */
export const relief = (g, pts, z0, z1) => { const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; g.quad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1]); } g.poly(pts.map((p) => [p[0], p[1], z1])); return g; };
/** Зеркальная копия контура по X с правильным обходом. */
export const flip = (pts) => pts.map((p) => [-p[0], ...p.slice(1)]).reverse();

/** Плоская лента по точкам [x, y, ширина] в плоскости XY, толщиной от z0 до z1: шеи драконов, завитки, рога. */
export function ribbon(g, P, z0, z1) {
  const n = P.length, L = [], R = []; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, w = P[i][2] / 2; L.push([P[i][0] + nx * w, P[i][1] + ny * w]); R.push([P[i][0] - nx * w, P[i][1] - ny * w]); }
  for (let i = 1; i < n; i++) { const a = R[i - 1], b = R[i], c = L[i], d = L[i - 1]; g.poly([[a[0], a[1], z1], [b[0], b[1], z1], [c[0], c[1], z1], [d[0], d[1], z1]]); g.poly([[d[0], d[1], z0], [c[0], c[1], z0], [b[0], b[1], z0], [a[0], a[1], z0]]); g.poly([[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]]); g.poly([[c[0], c[1], z0], [d[0], d[1], z0], [d[0], d[1], z1], [c[0], c[1], z1]]); }
  const e = (p, q) => g.poly([[p[0], p[1], z0], [p[0], p[1], z1], [q[0], q[1], z1], [q[0], q[1], z0]]); e(L[0], R[0]); e(R[n - 1], L[n - 1]); return g;
}
