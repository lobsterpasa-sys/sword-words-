import { smooth } from '../../../core/math.js';
import { NESTS, RW, pol } from './const.js';

// Земля Листенхольма: хвоя и мох, улицы из спилов брёвен, мшистые плиты двора, русло ручья.

export function soil(city, { put, mx, n2 }) {
  const { plan } = city, R = RW + 12; put(-R, -R, R, R, (x, z, k) => { const r = Math.hypot(x, z); if (r > R) return; const n = n2.n(x * 0.045, z * 0.045), q = n2.n(x * 0.19 + 9, z * 0.19); mx(k, 1, (0.2 + 0.2 * n + 0.09 * q) * (1 - smooth(RW - 2, R, r))); });
  for (const n of NESTS) put(n.x - 12, n.z - 12, n.x + 12, n.z + 12, (x, z, k) => { const d = Math.hypot(x - n.x, z - n.z); if (d < 11) mx(k, 1, 0.74 * (1 - smooth(5.5, 11, d)) + 0.05); }); void plan;
}
export function paint(city, { put, mx, occ, n2 }) {
  const { plan } = city; // ручей: галька у воды, влажная земля по склонам
  const S = plan.stream; for (let i = 1; i < S.length; i++) { const a = S[i - 1], b = S[i]; put(Math.min(a[0], b[0]) - 14, Math.min(a[1], b[1]) - 14, Math.max(a[0], b[0]) + 14, Math.max(a[1], b[1]) + 14, (x, z, k) => { const w = plan.water(x, z); if (w < 0.7) { occ[k] = 1; mx(k, 1, 0.95); } else if (w < 3.2) mx(k, 1, 0.85 - (w - 0.7) * 0.2 + 0.2 * n2.n(x * 0.3, z * 0.3)); }); }
  // поляна торга: спилы, кольцом плиты и круг у колодца
  const area = (q, o, fn) => put(q.x - q.hx - o - 1, q.z - q.hz - o - 1, q.x + q.hx + o + 1, q.z + q.hz + o + 1, (x, z, k) => { const d = q.dist(x, z) - o; if (d < 1.4) fn(x - q.x, z - q.z, k, d); }); area(plan.plazas[0].rect, 0.4, (u, v, k, d) => { const e = Math.hypot(u / 13, v / 11.4); if (e > 1.12) return; mx(k, 0, Math.min(1, (1.12 - e) * 8)); if (e < 1) occ[k] = 1; const r = Math.hypot(u, v); if (r < 2.7 || Math.abs(e - 0.86) < 0.045) mx(k, 2, 1); void d; });
  // двор корней: мшистые плиты вокруг дуба
  put(-24, -24, 24, 24, (x, z, k) => { const r = Math.hypot(x, z); if (r < 22.6) { mx(k, 2, 0.95 - Math.max(0, r - 20.5) * 0.4 - 0.28 * Math.max(0, n2.n(x * 0.22, z * 0.22))); if (r < 21) occ[k] = 1; } });
  // сцена поляны, стрельбище, дворик источника, загон
  { const s = plan.show, [x0, z0] = s.stage; put(x0 - 9, z0 - 9, x0 + 9, z0 + 9, (x, z, k) => { const r = Math.hypot(x - x0, z - z0); if (r < 7) { occ[k] = 1; mx(k, 1, 0.9 * (1 - smooth(5.8, 7, r))); } }); } for (const [q, v] of [[plan.spar, 0.95], [plan.pen, 0.85], [plan.beds, 0.7]]) { const R = Math.hypot(q.hx, q.hz) + 1; put(q.x - R, q.z - R, q.x + R, q.z + R, (x, z, k) => { if (q.contains(x, z, 0)) { mx(k, 1, v); if (q !== plan.beds) occ[k] = 1; } }); }
  for (const q of plan.fore) put(q.x - q.hx - 1, q.z - q.hz - 1, q.x + q.hx + 1, q.z + q.hz + 1, (x, z, k) => { const d = q.dist(x, z) + 0.5 * n2.n(x * 0.5, z * 0.5); if (d < 0.8) { mx(k, 1, 0.92 * (1 - Math.max(0, d))); if (d < 0) occ[k] = 1; if (Math.abs(x - q.x) < 1.5) mx(k, 2, 0.9); } });
  { const s = plan.spa; put(s.x - 9, s.z - 9, s.x + 9, s.z + 9, (x, z, k) => { const r = Math.hypot(x - s.x, z - s.z); if (r < s.R + 0.6) occ[k] = 1; if (r < s.R + 2.2) mx(k, 2, 1 - Math.max(0, r - s.R - 1.2)); }); } { const m = plan.memory; put(m.x - 16, m.z - 16, m.x + 16, m.z + 16, (x, z, k) => { const u = m.lx(x, z), v = m.lz(x, z), r = Math.hypot(u / 1.2, v); if (Math.abs(r - 5.6) < 0.7 || (Math.abs(u) < 0.8 && v > 5 && v < 11)) mx(k, 1, 0.85); }); }
}
