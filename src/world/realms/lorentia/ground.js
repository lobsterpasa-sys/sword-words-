import { smooth } from '../../../core/math.js';
import { LOR } from '../lands.js';

// Земля под ногами: мостовые, набережная, площади, утоптанные дворы, тропы у стен.
const RAD = Math.PI / 180;

export function soil(city, { put, mx, n2 }) {
  const { plan } = city; put(-124, -190, 200, 190, (x, z, k) => {
    const d = plan.wallDist(x, z); if (d < -5) return; const [m, a] = LOR.polar(x, z), e = smooth(-5, 3, d), n = n2.n(x * 0.06, z * 0.06), low = 1 - smooth(48, 56, m); mx(k, 1, ((0.52 + 0.24 * n) * low + (0.2 + 0.24 * n) * (1 - low)) * e); if (m < 13 && Math.abs(a) < 76 * RAD) mx(k, 2, 1.15 - Math.max(0, m - 9.6) * 0.5);
    LOR.walls.forEach(([a0, a1], j) => { const g = a / RAD, w = LOR.M[j] - m; if (g > a0 - 1 && g < a1 + 1 && w > 2.6 && w < 7.5) mx(k, 0, 0.95 - Math.max(0, w - 5.4) * 0.5); });
  });
}
export function paint(city, { put, mx, occ, n2 }) {
  const { plan } = city, R = (q, o, c, v = 1) => put(q.x - q.hx - o - 2, q.z - q.hz - o - 2, q.x + q.hx + o + 2, q.z + q.hz + o + 2, (x, z, k) => { const d = q.dist(x, z) - o; if (d < 0) { mx(k, c, v); occ[k] = 1; } else mx(k, c, v - d * 0.8); });
  put(-32, -34, 64, 34, (x, z, k) => { const [m] = LOR.polar(x, z), s = Math.abs(z); if (m < -4) return; if (x < 29 && s < 26.5 - Math.max(0, x - 12) * 0.08) { mx(k, 2, 1); occ[k] = 1; } else if (x < 62 && x > 26 && s < 20.9) { mx(k, 2, 1); occ[k] = 1; } });
  R(plan.rose, 2.2, 2); R(plan.view, 0.6, 2); put(126, -14, 184, 14, (x, z, k) => { const s = Math.abs(z); if (x < 141 && s < 10.5) { mx(k, 2, 1); occ[k] = 1; } else if (s < 12.6) { mx(k, 0, 0.95); if (s < 11.4) mx(k, 2, 0.5 + 0.4 * n2.n(x * 0.2, z * 0.2)); occ[k] = 1; } });
  // под лестницами и стенами травы нет
  for (const G of plan.site.grades) if (G.steps) { const [x0, z0] = LOR.at(LOR.M[G.k], G.a); put(x0 - 16, z0 - 16, x0 + 16, z0 + 16, (x, z, k) => { const [m, a] = LOR.polar(x, z), u = Math.abs(a - G.a * RAD) * (92 + m); if (Math.abs(m - LOR.M[G.k]) < 12.8 && u < 4.4) { occ[k] = 1; mx(k, 2, 1); } }); }
  put(-120, -140, 60, 140, (x, z, k) => { const [m, a] = LOR.polar(x, z); if (m < 9.8 && Math.abs(a) < (m < 1.6 ? 80 : 74) * RAD) { occ[k] = 1; if (m > 1) mx(k, 2, 1); } });
  { const P = plan.netYard; if (P) put(P.x - 13, P.z - 10, P.x + 13, P.z + 10, (x, z, k) => { const d = Math.hypot((x - P.x) / 11, (z - P.z) / 7.6) + n2.n(x * 0.22, z * 0.22) * 0.16; if (d < 1) { mx(k, 1, Math.min(1, (1 - d) * 4)); if (d < 0.86) occ[k] = 1; } }); }
  R(plan.scales, 1.5, 2); R(plan.terrace, 1.5, 2); { const A = plan.arch; put(A.x - 9, A.z - 9, A.x + 9, A.z + 9, (x, z, k) => { const d = A.dist(x, z); if (d < 1.2) { mx(k, 0, 1); occ[k] = 1; } }); }
  // театр: песок сцены и утоптанные ряды
  { const T = LOR.theatre, [cx, cz] = LOR.at(T.d, T.deg); put(cx - 24, cz - 24, cx + 24, cz + 24, (x, z, k) => { const d = Math.hypot(x - cx, z - cz); if (d < T.r1 + 2) { mx(k, 1, 1); occ[k] = 1; } }); }
  const M = plan.marks; for (const id of ['market', 'shipyard', 'smithy', 'stable']) R(M[id].rect, 1.6, id === 'market' ? 2 : 0);
}
