import { smooth } from '../../../core/math.js';
import { LAKE, WALL, TOWER, BZ } from './const.js';

// Земля под ногами: утоптанная глина кварталов, узорные мостовые площадей, сады и берег озера.

export function soil(city, { put, mx, n2 }) {
  const { plan } = city, R = WALL.R + 12; put(-R, -R, R, R, (x, z, k) => { const r = Math.hypot(x, z); if (r > R) return; const n = n2.n(x * 0.055, z * 0.055), q = n2.n(x * 0.21 + 9, z * 0.21), e = 1 - smooth(WALL.R + 1, R, r); mx(k, 1, (0.72 + 0.2 * n + 0.08 * q) * e); }); void plan;
}
/** Сетка восьмиконечных звёзд: линии вдоль, поперёк и наискось. s — клетка, w — ширина полосы. */
const girih = (u, v, s, w) => { const m = (t) => Math.abs(((t / s) % 1 + 1) % 1 - 0.5) * s; return m(u) < w || m(v) < w || m((u + v) * 0.7071) < w * 0.8 || m((u - v) * 0.7071) < w * 0.8; };
const star = (u, v, R) => { const a = Math.max(Math.abs(u), Math.abs(v)), b = (Math.abs(u) + Math.abs(v)) * 0.7071; return Math.min(a, b) - R; }; // < 0 — внутри звезды из двух квадратов

export function paint(city, { put, mx, occ, n2 }) {
  const { plan } = city, A = city.ground, area = (q, o, fn) => put(q.x - q.hx - o - 1, q.z - q.hz - o - 1, q.x + q.hx + o + 1, q.z + q.hz + o + 1, (x, z, k) => { const d = q.dist(x, z) - o; if (d < 1) fn(x - q.x, z - q.z, k, d); }); void A;
  // узорная мостовая: плиты, по ним полосы тёмного камня
  const court = (q, o, s, R, w = 0.42) => area(q, o, (u, v, k, d) => { if (d < 0) { occ[k] = 1; mx(k, 2, 1); const e = star(u, v, R), b = d + 1.6; if (Math.abs(e) < w || (e < 0 && star(u, v, R * 0.5) < 0) || (b > -0.55 && b < 0.45) || (e > 1.2 && b < -1.2 && girih(u, v, s, w * 0.62))) mx(k, 0, 1); } else mx(k, 2, 0.8 - d); });
  court(plan.square, 1.2, 9.4, 4.4); court(plan.caravan, 1.6, 7.4, 4.8); court(plan.lamps0, 0.8, 8.2, 4.9); court(plan.stars, 0.8, 8.2, 3.6); area(plan.mirror, 0.6, (u, v, k, d) => { if (d < 0) { occ[k] = 1; mx(k, 2, 1); if (girih(u, v, 4.8, 0.3)) mx(k, 0, 0.9); } });
  // озеро, берег с травой, кромка набережной
  put(-46, -36, 50, 36, (x, z, k) => { const e = plan.shore(x, z), w = Math.hypot((x - LAKE[0]) / 32.4, (z - LAKE[1]) / 24.2), d = (w - 1) * 28; if (e < 1.03) { occ[k] = 1; mx(k, 1, 0.8); } if (Math.abs(d) < 3.0) { occ[k] = 1; mx(k, 2, 1); if (Math.abs(Math.abs(d) - 2.1) < 0.36) mx(k, 0, 1); } });
  // базар, дорожка от ворот, лестница дворца
  put(-9.4, BZ.z0 - 5, 9.4, BZ.z1 + 4, (x, z, k) => { occ[k] = 1; mx(k, 2, 1); if (Math.abs(Math.abs(x) - 2.9) < 0.3) mx(k, 0, 1); }); put(-7, -156, 7, -134, (x, z, k) => { mx(k, 2, 1); occ[k] = 1; }); put(-60, -7, -36, 7, (x, z, k) => { if (Math.abs(z) < 5.6) { occ[k] = 1; mx(k, 2, 1); } });
  // терраса дворца: мощёный двор, по краям сады
  put(-116, -35, -57, 35, (x, z, k) => { const pav = Math.abs(z) < 16 || (x > -87 && Math.abs(z) < 30); if (pav) { mx(k, 2, 0.9); if (Math.abs(z) < 16) occ[k] = 1; } });
  // финиковые сады: борозды и арыки, между ними зелень
  for (const G of plan.groves) put(G.x - 14, G.z - 14, G.x + 14, G.z + 14, (x, z, k) => { const u = G.lx(x, z), v = G.lz(x, z); if (Math.abs(u) < G.hx && Math.abs(v) < G.hz) { const a = A0(city, k); void a; if (Math.abs(((u / 4.4) % 1 + 1) % 1 - 0.5) < 0.09) occ[k] = 1; } });
  // площадка башни, солнечные часы, двор стражи
  put(TOWER.x - 14, TOWER.z - 14, TOWER.x + 14, TOWER.z + 14, (x, z, k) => { const r = Math.hypot(x - TOWER.x, z - TOWER.z); if (r < 12.4) { occ[k] = 1; mx(k, 2, 1.1 - Math.max(0, r - 10.6) * 0.6); } }); area(plan.dial, 1.2, (u, v, k, d) => { if (d < 0) { occ[k] = 1; mx(k, 2, 1); const r = Math.hypot(u, v); if (Math.abs(r - 6.6) < 0.4 || Math.abs(r - 3.2) < 0.35) mx(k, 0, 1); } });
  { const S = plan.spar; put(S.x - 9, S.z - 9, S.x + 9, S.z + 9, (x, z, k) => { const r = Math.hypot(x - S.x, z - S.z); if (r < 7) { occ[k] = 1; mx(k, 1, 1); } if (Math.abs(r - 6.6) < 0.35) mx(k, 0, 0.9); }); } { const q = plan.pen; put(q.x - 12, q.z - 12, q.x + 12, q.z + 12, (x, z, k) => { if (q.contains(x, z, 0)) { occ[k] = 1; mx(k, 1, 1); } }); }
  void n2;
}
const A0 = (city, k) => city.occ[k];
