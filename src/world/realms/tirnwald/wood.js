import { TAU, lerp } from '../../../core/math.js';
import { mixc, tint } from '../../city/kit.js';

// Набор лесного мастера: материалы, живые стволы и корни, листья из дерева, светляковые фонари, мох.

export const PI = Math.PI, GLOW = [1.45, 1.42, 0.55], WARM = [1.75, 1.1, 0.48], OAKC = '#7a6148', PALE = '#d8c39a', GOLD = '#c99a3c', COPPER = '#a8673c', LEAFC = ['#5f7f38', '#7a9240', '#93a349', '#4d6d33'], MOSSC = ['#5f7038', '#6d7c3e', '#53652f'];
export const wood = (g, c = '#6b5138', k = 1, a = 1) => g.mat('beam', tint(c, k), { ao: a }), plank = (g, c = '#8a6c4a', k = 1, a = 1, o) => g.mat('planks', tint(c, k), { ao: a, ...o }), barkM = (g, c = '#6f5d49', k = 1, a = 1) => g.mat('bark', tint(c, k), { ao: a }), moss = (g, k = 1, a = 1) => g.mat('grass', tint('#66783c', k), { ao: a }), shingle = (g, c = '#66703f', k = 1, a = 1) => g.mat('shingle', tint(c, k), { ao: a }), copper = (g, k = 1) => g.mat('metal', tint(COPPER, k), { gloss: 0.5 }), gold = (g, k = 1) => g.mat('metal', tint(GOLD, k), { gloss: 0.62 }), iron = (g, k = 1) => g.mat('metal', tint('#3b3a36', k), { gloss: 0.3 }), flat = (g, c, o) => g.mat('plain', c, o), stone = (g, k = 1, a = 1, c = '#87867a') => g.mat('rubble', tint(c, k), { ao: a });

/** Многоугольник, повёрнутый лицом к направлению dir: обход подбирается сам. */
export function face(g, pts, dir, aos) { let x = 0, y = 0, z = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; x += (p[1] - q[1]) * (p[2] + q[2]); y += (p[2] - q[2]) * (p[0] + q[0]); z += (p[0] - q[0]) * (p[1] + q[1]); } if (x * dir[0] + y * dir[1] + z * dir[2] < 0) return g.poly(pts.slice().reverse(), aos ? aos.slice().reverse() : undefined); return g.poly(pts, aos); }

/** Гладкая кожа по сечениям R[i][j] = [x, y, z]: стволы, корни, ветви. o.col(i, j) — цвет, o.ao(i, j), o.v — длина по сечениям, o.open — незамкнутое кольцо. */
export function skin(g, R, o = {}) {
  const m = R.length, n = R[0].length, ix = (j) => (o.open ? Math.max(0, Math.min(n - 1, j)) : (j + n) % n), s = g.n, r0 = g.r, g0 = g.g, b0 = g.b; let v = 0; const W = [0]; for (let j = 1; j <= n; j++) { const a = R[0][ix(j - 1)], b = R[0][ix(j)], c = R[m >> 1][ix(j - 1)], d = R[m >> 1][ix(j)]; W.push(W[j - 1] + (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + Math.hypot(d[0] - c[0], d[1] - c[1], d[2] - c[2])) / 2); }
  const cols = o.open ? n : n + 1; for (let i = 0; i < m; i++) { if (i) { const a = R[i - 1][0], b = R[i][0]; v += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); } for (let j = 0; j < cols; j++) {
    const p = R[i][ix(j)], a = R[i][ix(j - 1)], b = R[i][ix(j + 1)], c = R[Math.max(0, i - 1)][ix(j)], d = R[Math.min(m - 1, i + 1)][ix(j)], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - c[0], wy = d[1] - c[1], wz = d[2] - c[2]; if (o.col) { const q = o.col(i, ix(j)); g.r = q[0]; g.g = q[1]; g.b = q[2]; }
    const e = o.in ? -1 : 1; g.vert(p[0], p[1], p[2], (uy * wz - uz * wy) * e, (uz * wx - ux * wz) * e, (ux * wy - uy * wx) * e, W[j] * (o.k || 1), v * (o.k || 1), o.ao ? o.ao(i, ix(j)) : g.a);
  } }
  for (let i = 1; i < m; i++) for (let j = 1; j < cols; j++) { if (o.skip?.(i - 1, j - 1)) continue; const a = s + (i - 1) * cols + j - 1, b = a + 1, c = b + cols, d = a + cols; if (o.in) { g.tri3(a, c, b); g.tri3(a, d, c); } else { g.tri3(a, b, c); g.tri3(a, c, d); } } g.r = r0; g.g = g0; g.b = b0; return g;
}
/** Круглая ветвь или корень по точкам [x, y, z, r]; k — сплющивание по вертикали. */
export function bough(g, P, n = 6, o = {}) {
  const R = [], m = P.length; let sx = 0, sy = 0, sz = 0; for (let i = 0; i < m; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(m - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
    if (!i) { const u = Math.abs(dy) > 0.9 ? [1, 0, 0] : [0, 1, 0]; sx = u[1] * dz - u[2] * dy; sy = u[2] * dx - u[0] * dz; sz = u[0] * dy - u[1] * dx; } const t = sx * dx + sy * dy + sz * dz; sx -= dx * t; sy -= dy * t; sz -= dz * t; const l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l; const ux = dy * sz - dz * sy, uy = dz * sx - dx * sz, uz = dx * sy - dy * sx, r = P[i][3], row = [];
    for (let j = 0; j < n; j++) { const q = j / n * TAU, c = Math.cos(q) * r, e = Math.sin(q) * r * (o.k || 1); row.push([P[i][0] + sx * c + ux * e, P[i][1] + sy * c + uy * e, P[i][2] + sz * c + uz * e]); } R.push(row);
  }
  skin(g, R, o); if (o.tip !== false) { const e = R[m - 1], q = P[m - 1], p = P[m - 2]; face(g, e, [q[0] - p[0], q[1] - p[1], q[2] - p[2]]); } return g;
}
/** Контур листа: стрельчатый овал от (0, 0) вверх, ширина w, высота h. */
export const leafPts = (w, h, n = 4) => { const R = [], f = (t) => Math.sin(PI * Math.pow(t, 0.82)) * w / 2; for (let i = 0; i <= n; i++) R.push([f(i / n) * (i === 0 || i === n ? 0 : 1), i / n * h]); return [...R, ...R.slice(1, -1).reverse().map(([x, y]) => [-x, y])]; };
/** Кольцо-рамка вокруг контура: P(u, v, d) — стена, w — ширина рамки. */
export function rimLeaf(g, pts, P, w, d, cy) { const n = pts.length, O = pts.map(([x, y]) => { const u = x, v = y - cy, l = Math.hypot(u, v) || 1; return [x + u / l * w, y + v / l * w]; }); for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.quad(P(...pts[i], d), P(...O[i], d), P(...O[j], d), P(...pts[j], d)); g.quad(P(...O[i], d), P(...O[i], 0), P(...O[j], 0), P(...O[j], d)); } }
/** Резной лист с жилкой: лежит в плоскости XY от (0,0) вверх. */
export function carvedLeaf(g, w, h, c = GOLD, z = 0.02) { wood(g, c); const p = leafPts(w, h, 5); g.poly(p.map(([x, y]) => [x, y, z])); wood(g, tint(c, 0.62)); g.quad([-0.012 * h * 2, 0, z + 0.004], [0.012 * h * 2, 0, z + 0.004], [0.004, h * 0.94, z + 0.004], [-0.004, h * 0.94, z + 0.004]); for (const e of [-1, 1]) for (let i = 1; i < 4; i++) { const y = h * i * 0.2, a = Math.sin(PI * Math.pow(i * 0.2 + 0.14, 0.82)) * w * 0.42; const q = [[0, y, z + 0.004], [e * a, y + h * 0.13, z + 0.004], [e * a, y + h * 0.13 + 0.012 * h, z + 0.004], [0, y + 0.03 * h, z + 0.004]]; g.poly(e > 0 ? q : q.reverse()); } }

/** Светляковый фонарь: колпачок-жёлудь, стеклянное брюшко, внутри зеленоватый огонёк. Висит, верх в (0,0,0). */
export function lantern(g, s = 1, o = {}) {
  if (g.near) { g.lod((G) => lantern(G, s, o), (F) => { F.scale(s); flat(F, '#e6e08a', { em: o.em ?? 2 }); F.octa(0, -0.3, 0, 0.13, 0.17); shingle(F, '#5f4a30'); F.cone(0, -0.17, 0, 0.17, 0.13, 5); }); return; }
  g.push(); g.scale(s); iron(g); g.cyl(0, -0.08, 0, 0.012, 0.012, 0.08, 4, { top: false }); shingle(g, '#6a5236'); g.cyl(0, -0.2, 0, 0.17, 0.12, 0.05, 6, { bottom: true, top: false }); g.cone(0, -0.15, 0, 0.125, 0.1, 6); flat(g, o.c || '#ece58e', { em: o.em ?? 2 }); g.cyl(0, -0.34, 0, 0.115, 0.125, 0.14, 7, { smooth: true, top: false }); g.cyl(0, -0.44, 0, 0.045, 0.115, 0.1, 7, { smooth: true, bottom: true, top: false }); g.detail((D) => { copper(D); D.cyl(0, -0.475, 0, 0.02, 0.055, 0.04, 6); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, x = Math.sin(a), z = Math.cos(a); D.beam([x * 0.13, -0.19, z * 0.13], [x * 0.05, -0.45, z * 0.05], 0.012, 0.012); } }); g.pop();
}
/** Кочка мха или травы на ребре: несколько скрещённых пучков. */
export function tuft(g, x, y, z, s, r, c = '#6d8240') { g.mat('grass', mixc(c, '#76843f', r.next() * 0.6)); const t = r.next() * 3; for (let i = 0; i < 6; i++) { const a = t + i * 1.05, u = Math.cos(a), v = Math.sin(a), d = s * (0.1 + (i % 2) * 0.12), w = s * 0.2, L = s * (0.55 + (i * 7 % 5) * 0.14), h = s * (1.45 - (i * 3 % 4) * 0.17), P = [[x + u * d - v * w, y - 0.03, z + v * d + u * w], [x + u * d + v * w, y - 0.03, z + v * d - u * w], [x + u * L, y + h, z + v * L]]; g.poly(P); g.poly([P[1], P[0], P[2]]); } }
/** Подушка мха на крыше: приплюснутый бугорок. */
export function cushion(g, x, y, z, s, r) { g.mat('grass', mixc('#7f8c44', '#a3a552', r.next())); g.push().move(x, y, z).rotY(r.next() * 6); g.scale(s * r.range(1, 1.7), s * 0.42, s); g.octa(0, 0.12, 0, 1, 1); g.pop(); }
/** Светящиеся грибы на коре или пне. */
export function shrooms(g, n, r, R = 0.3) { for (let i = 0; i < n; i++) { const a = r.next() * TAU, d = Math.sqrt(r.next()) * R, h = r.range(0.07, 0.2), x = Math.cos(a) * d, z = Math.sin(a) * d; flat(g, '#e2dcc4'); g.cyl(x, 0, z, 0.018, 0.014, h, 4, { top: false }); flat(g, r.pick(['#8fd8c0', '#9fe0a8', '#c6e08a']), { em: 2 }); g.cone(x, h, z, r.range(0.05, 0.09), 0.045, 6, { bottom: true }); } }
/** Бревно-лавка: полено на двух чурбаках. */
export function logBench(g, w, c = '#8a6c4a') { barkM(g, c, 0.8); for (const e of [-1, 1]) g.cyl(e * w * 0.34, 0, 0, 0.17, 0.16, 0.3, 7, { top: false }); g.push().move(0, 0.34, 0).rotZ(PI / 2); g.cyl(0, -w / 2, 0, 0.18, 0.18, w, 8, { from: 4, to: 8, top: false }); g.pop(); plank(g, c, 1.15); g.quad([-w / 2, 0.44, 0.17], [w / 2, 0.44, 0.17], [w / 2, 0.44, -0.17], [-w / 2, 0.44, -0.17]); wood(g, c, 1.3); for (const e of [-1, 1]) { const p = [[-0.17, 0.44], [-0.16, 0.3], [-0.06, 0.18], [0.06, 0.18], [0.16, 0.3], [0.17, 0.44]].map(([z, y]) => [e * w / 2, y, z]); face(g, p, [e, 0, 0]); } wood(g, c, 0.75); for (const e of [-1, 1]) g.box(-w / 2 + 0.02, 0.28, e * 0.17 - 0.012, w / 2 - 0.02, 0.434, e * 0.17 + 0.012, 'yxX'); }
export { mixc, tint, lerp, TAU };
