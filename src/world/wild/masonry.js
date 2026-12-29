import { tint, lerp, smooth, TAU, Rect, spin, turn, ring, F } from './spot.js';

// Каменщик: рваные стены, глыбы, колонны, винтовые ступени, башни с этажами. Всё рисуется в осях q (Street.put) или K (дом).

const { sin, cos, PI, abs, max, min, hypot, atan2, round, sqrt, ceil, floor, sign } = Math;
export const mat = ([layer, color, o]) => (g, k = 1, ao = 1) => g.mat(layer, tint(color, k), { ao, ...o });
/** Грань, повёрнутая лицом к (nx, ny, nz): порядок точек подбирается сам. */
export function face(g, P, nx, ny, nz) { let x = 0, y = 0, z = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); } g.poly(x * nx + y * ny + z * nz < 0 ? P.slice().reverse() : P); }

/**
 * Обломанная стена по точкам [x, z]; наружная сторона справа по ходу. prof(s, L) — высота верха на расстоянии s от начала.
 * holes: [{ s, w, v, h, arch }]; closed — кольцо; ivy — сколько плюща.
 */
export function crag(q, pts, o = {}) {
  const N = pts.length, E = o.closed ? N : N - 1, t = o.t ?? 0.6, st = o.step ?? 0.52, C = o.course ?? 0.27, y0 = o.y0 ?? -1.0, g = o.g || q.base, r = q.r, m = mat(o.mat), top = mat(o.top || [o.mat[0], tint(o.mat[1], 1.1), o.mat[2]]), inn = mat(o.inn || o.mat), dir = [], len = []; let L = 0;
  for (let i = 0; i < E; i++) { const a = pts[i], b = pts[(i + 1) % N], l = hypot(b[0] - a[0], b[1] - a[1]); dir.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l]); len.push(l); L += l; }
  const I = pts.map((p, i) => { const a = dir[(i - 1 + E) % E], b = dir[i % E], use = o.closed ? [a, b] : i === 0 ? [b, b] : i === N - 1 ? [a, a] : [a, b], n = use.map(([x, z]) => [-z, x]), mx = n[0][0] + n[1][0], mz = n[0][1] + n[1][1], d = hypot(mx, mz) || 1, k = t / max(0.35, (mx / d) * n[0][0] + (mz / d) * n[0][1]); return [p[0] - mx / d * k, p[1] - mz / d * k]; });
  let s0 = 0; const cols = [];
  for (let e = 0; e < E; e++) {
    const a = pts[e], b = pts[(e + 1) % N], ia = I[e], ib = I[(e + 1) % N], l = len[e], U = new Set([0, l]), H = (o.holes || []).filter((h) => h.s > s0 - 0.01 && h.s < s0 + l + 0.01); const n = max(1, round(l / st)); for (let i = 1; i < n; i++) U.add(l * i / n); for (const h of H) { const k = h.arch ? 4 : 1; for (let i = 0; i <= k; i++) U.add(min(l, max(0, h.s - s0 + (i / k - 0.5) * h.w))); }
    const V = [...U].sort((p, w) => p - w).filter((v, i, A) => !i || v - A[i - 1] > 0.05), P = (u, y, k) => [lerp(a[0], b[0], u / l) * (1 - k) + lerp(ia[0], ib[0], u / l) * k, y, lerp(a[1], b[1], u / l) * (1 - k) + lerp(ia[1], ib[1], u / l) * k], nx = -dir[e][1], nz = dir[e][0];
    for (let i = 1; i < V.length; i++) { const u0 = V[i - 1], u1 = V[i], um = (u0 + u1) / 2, h = H.find((x) => abs(um + s0 - x.s) < x.w / 2), T = max(0.12, round(o.prof(s0 + um, L) / C) * C); cols.push({ e, u0, u1, T, h, P, nx, nz, s: s0 + um, d: dir[e] }); }
    s0 += l;
  }
  const side = (c, u, ya, yb, k) => { if (yb - ya < 0.02) return; top(g, 0.92); const [dx, dz] = c.d; face(g, [c.P(u, ya, 0), c.P(u, ya, 1), c.P(u, yb, 1), c.P(u, yb, 0)], dx * k, 0, dz * k); };
  cols.forEach((c, i) => {
    const { u0, u1, T, h, P, nx, nz } = c, ar = (u) => (h.arch ? h.v + h.h - h.w / 2 * (1 - sqrt(max(0, 1 - ((u + c.s - (u0 + u1) / 2 - h.s) / (h.w / 2)) ** 2))) : h.v + h.h), W = (a0, a1, b0, b1) => { m(g, 1, 1); face(g, [P(u0, a0, 0), P(u1, a1, 0), P(u1, b1, 0), P(u0, b0, 0)], nx, 0, nz); inn(g, 0.95, 0.94); face(g, [P(u0, a0, 1), P(u1, a1, 1), P(u1, b1, 1), P(u0, b0, 1)], -nx, 0, -nz); }, cap = (y) => { top(g); face(g, [P(u0, y, 0), P(u1, y, 0), P(u1, y, 1), P(u0, y, 1)], 0, 1, 0); };
    const l = cols[i - 1] ?? (o.closed ? cols[cols.length - 1] : null), R = cols[i + 1] ?? (o.closed ? cols[0] : null), low = (z) => (z ? (z.h && !z.solid ? z.h.v : z.T) : y0);
    if (!h) { W(y0, y0, T, T); cap(T); side(c, u0, max(y0, min(T, l ? l.T : y0)), T, -1); side(c, u1, max(y0, min(T, R ? R.T : y0)), T, 1); void low; }
    else { if (h.v > y0 + 0.05) { W(y0, y0, h.v, h.v); cap(h.v); } const z0 = ar(u0), z1 = ar(u1), full = T > max(z0, z1) + 0.12; if (full) { W(z0, z1, T, T); cap(T); top(g, 0.8, 0.75); face(g, [P(u0, z0, 0), P(u1, z1, 0), P(u1, z1, 1), P(u0, z0, 1)], 0, -1, 0); side(c, u0, max(z0, min(T, l ? l.T : y0)), T, -1); side(c, u1, max(z1, min(T, R ? R.T : y0)), T, 1); } if (!l || l.h !== h) side(c, u0, h.v, min(l ? l.T : 0, z0), 1); if (!R || R.h !== h) side(c, u1, h.v, min(R ? R.T : 0, z1), -1); c.full = full; c.z = max(z0, z1); }
  });
  // опоры: соседние столбики одной высоты сливаются
  for (let i = 0; i < cols.length;) { const c = cols[i]; let j = i + 1; while (j < cols.length && cols[j].e === c.e && cols[j].h === c.h && abs(cols[j].T - c.T) < C * 1.2) j++; const z = cols[j - 1], a = c.P(c.u0, 0, 0), b = c.P(c.u0, 0, 1), d = z.P(z.u1, 0, 0), f = z.P(z.u1, 0, 1), cx = (a[0] + b[0] + d[0] + f[0]) / 4, cz = (a[2] + b[2] + d[2] + f[2]) / 4, ry = atan2(-c.d[1], c.d[0]), hx = (z.u1 - c.u0) / 2; let T = 0; for (let k = i; k < j; k++) T = max(T, cols[k].T); if (!c.h) q.box(cx, cz, hx, t / 2, T, { r: ry, y0, floor: true }); else { if (c.h.v > 0.02) q.box(cx, cz, hx, t / 2, c.h.v, { r: ry, y0, floor: true }); if (c.full) q.box(cx, cz, hx, t / 2, T, { r: ry, y0: c.z, floor: true }); } i = j; }
  if (o.ivy) ivy(q, cols.filter((c) => !c.h && c.T > 1.1), o.ivy, o.leaf);
  return { cols, L, inner: I };
}
/** Плющ: гроздья листьев свисают с верха столбиков стены. */
function ivy(q, cols, k, col = '#4f6f33') { const g = q.near, r = q.r; for (const c of cols) { if (!r.chance(k)) continue; const drop = r.range(0.5, 1) * (c.T + 0.2), n = round(5 + drop * 7), e = r.chance(0.75) ? 0 : 1, sx = e ? -c.nx : c.nx, sz = e ? -c.nz : c.nz, ry = atan2(sx, sz); for (let i = 0; i < n; i++) { const t = i / n, u = lerp(c.u0, c.u1, 0.5) + r.range(-0.42, 0.42) * (1.2 - t * 0.7), [x, , z] = c.P(u, 0, e), y = c.T + 0.12 - t * drop, s = r.range(0.13, 0.24) * (1.15 - t * 0.35), d = r.range(0.03, 0.13); g.mat('leaf', tint(col, r.range(0.8, 1.3))); g.push().move(x + sx * d, y, z + sz * d).rotY(ry + r.range(-0.5, 0.5)).rotX(r.range(-0.55, 0.1)).rotZ(r.range(-0.9, 0.9)); g.quad2([-s, -s, 0], [s, -s, 0], [s, s, 0], [-s, s, 0]); g.pop(); } } }
export { ivy };

/** Упавшие глыбы: кубы вразвал, наполовину в земле. */
export function fallen(q, x, z, R, n, m, o = {}) { const g = q.near, r = q.r, M = mat(m); for (let i = 0; i < n; i++) { const a = r.next() * TAU, d = sqrt(r.next()) * R, X = x + sin(a) * d, Z = z + cos(a) * d, s = r.range(o.s0 ?? 0.14, o.s1 ?? 0.42), y = o.y ?? q.ground(X, Z), ry = r.next() * 6; g.push().move(X, y + s * 0.18, Z).rotY(ry).rotX(r.range(-0.4, 0.4)).rotZ(r.range(-0.3, 0.3)); M(g, r.range(0.86, 1.1)); g.box(-s, -s * 0.55, -s * 0.72, s, s * 0.55, s * 0.72); g.pop(); if (s > 0.27) q.box(X, Z, s * 0.82, s * 0.6, y + s * 0.68, { r: ry, y0: y - 0.4, floor: true }); } }
/** Куча щебня у стены. */
export function scree(q, x, z, R, h, m, n = 26) { const g = q.near, r = q.r, y = q.ground(x, z); g.mat(m[0] === 'planks' ? 'rubble' : m[0], tint(m[1], 0.9), { scale: 0.6 }); g.push().move(x, y - 0.12, z); g.blob(0, 0, 0, R, h, R * 0.86, 2, 0.16, r, { flat: true }); g.pop(); fallen(q, x, z, R * 1.1, n >> 1, m, { s0: 0.1, s1: 0.24 }); q.cyl(x, z, R * 0.62, y + h * 0.62, { y0: y - 0.4 }); void ceil; }

/** Колонна: R, H, broken — сломана, base/cap — нужны ли подушка и капитель. Возвращает верх. */
export function column(q, x, z, o = {}) {
  const g = q.base, r = q.r, R = o.R ?? 0.34, H = o.H ?? 4.2, y = o.y ?? q.ground(x, z), m = mat(o.mat || ['marble', '#e4dac6']), n = o.n ?? 14, B = o.base !== false; g.push().move(x, y, z);
  if (B) { m(g, 0.98); g.boxc(0, -0.5, 0, R * 2.9, 0.68, R * 2.9); spin(g, [[R * 1.36, 0.18], [R * 1.42, 0.26], [R * 1.3, 0.34], [R * 1.1, 0.38], [R * 1.18, 0.46], [R * 1.02, 0.52]], n); } const b = B ? 0.5 : -0.5, e = (t) => R * (1 - 0.14 * t * t); m(g);
  if (o.broken) { spin(g, [0, 0.3, 0.6, 0.9].map((t) => [e(t), lerp(b, H, t)]), n); const T = Array.from({ length: n }, (_, i) => H + r.range(-0.28, 0.24)), P = (i, y1) => { const a = (i % n) / n * TAU; return [sin(a) * e(0.9), y1, cos(a) * e(0.9)]; }, y9 = lerp(b, H, 0.9), c = [0, H - 0.1, 0]; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU; m(g); face(g, [P(i, y9), P(i + 1, y9), P(i + 1, max(y9, T[(i + 1) % n])), P(i, max(y9, T[i]))], sin(a), 0, cos(a)); m(g, 1.08); face(g, [P(i, max(y9, T[i])), P(i + 1, max(y9, T[(i + 1) % n])), c], 0, 1, 0); } }
  else { const h = o.cap === false ? H : H - R * 1.5; spin(g, [0, 0.33, 0.66, 1].map((t) => [e(t), lerp(b, h, t)]), n); if (o.cap !== false) { m(g, 1.04); if (o.cap === 'leaf') { spin(g, [[R * 0.9, h], [R * 1.0, h + R * 0.12], [R * 0.86, h + R * 0.22], [R * 1.0, h + R * 0.7], [R * 1.34, h + R * 1.22]], n); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.push().rotY(a).move(0, h + R * 0.25, R * 0.92); g.poly([[-R * 0.3, 0, 0], [R * 0.3, 0, 0], [R * 0.22, R * 0.6, R * 0.1], [0, R * 0.86, R * 0.36], [-R * 0.22, R * 0.6, R * 0.1]]); g.poly([[-R * 0.3, 0, 0], [R * 0.3, 0, 0], [R * 0.22, R * 0.6, R * 0.1], [0, R * 0.86, R * 0.36], [-R * 0.22, R * 0.6, R * 0.1]].reverse()); g.pop(); } } else spin(g, [[R * 0.9, h], [R * 1.02, h + R * 0.2], [R * 0.92, h + R * 0.3], [R * 1.36, h + R * 1.0], [R * 1.4, h + R * 1.2]], n); g.boxc(0, H - R * 0.32, 0, R * 2.9, R * 0.32, R * 2.9); } else g.cyl(0, h - 0.01, 0, e(1), e(1), 0.01, n); }
  g.pop(); q.cyl(x, z, R * 1.05, y + H, { y0: y - 0.4 }); if (B) q.box(x, z, R * 1.45, R * 1.45, y + 0.2, { y0: y - 0.4, floor: true }); return y + H;
}
/** Барабан упавшей колонны: лежит на боку. */
export function drum(q, x, z, ry, R, L, m) { const g = q.near, y = q.ground(x, z), M = mat(m || ['marble', '#e0d6c2']); g.push().move(x, y + R * 0.72, z).rotY(ry).rotZ(PI / 2 + q.r.range(-0.06, 0.06)); M(g, q.r.range(0.92, 1.04)); g.cyl(0, -L / 2, 0, R, R * 0.97, L, 14, { smooth: true, bottom: true }); g.pop(); q.box(x, z, L / 2, R * 0.86, y + R * 1.6, { r: ry, y0: y - 0.3, floor: true }); }

/** Винтовая лестница вокруг круглой башни радиуса R: pts — [угол, высота], ступени торчат из стены. rail — столбики с верёвкой. */
export function wrap(q, o) {
  const { R, w = 1.0, pts, inside: ins } = o, g = q.base, N = q.near, m = mat(o.mat || ['ashlar', '#a39b8d']), rm = ins ? R - w / 2 : R + w / 2, rA = o.r0 ?? (ins ? R - w : R - 0.12), rB = ins ? R + 0.12 : R + w, dir = sign(pts[pts.length - 1][0] - pts[0][0]) || 1, at = (a, d, y) => [sin(a) * d, y, cos(a) * d], hold = [];
  for (let k = 1; k < pts.length; k++) {
    const [a0, y0] = pts[k - 1], [a1, y1] = pts[k], H = y1 - y0, flat = abs(H) < 0.05, L = abs(a1 - a0) * rm, n = flat ? max(1, round(L / 0.6)) : max(1, round(H / 0.2)), da = (a1 - a0) / n;
    for (let i = 0; i < n; i++) { const a = a0 + i * da, b = a + da * 1.02, v = flat ? y1 : y0 + (i + 1) * H / n, gr = q.ground(...[sin(a) * rm, cos(a) * rm]), lo = o.solid || v - gr < 1.0 ? gr - 0.6 : v - 0.24, P = [at(a, rA, v), at(a, rB, v), at(b, rB, v), at(b, rA, v)], D = (p, y) => [p[0], y, p[2]], ta = [cos(a) * dir, -sin(a) * dir]; m(g, 0.96 + (i * 5 % 4) * 0.03); face(g, P, 0, 1, 0); m(g, 0.9); face(g, [D(P[0], lo), D(P[1], lo), P[1], P[0]], -ta[0], 0, -ta[1]); face(g, [D(P[3], lo), D(P[2], lo), P[2], P[3]], ta[0], 0, ta[1]); { const e = ins ? [0, 3, -1] : [1, 2, 1]; face(g, [D(P[e[0]], lo), D(P[e[1]], lo), P[e[1]], P[e[0]]], e[2] * sin((a + b) / 2), 0, e[2] * cos((a + b) / 2)); } m(g, 0.75, 0.75); face(g, P.map((p) => D(p, lo)), 0, -1, 0); if (o.rail !== false && (i % 4 === 0)) hold.push([a + da * 0.5, v]); }
    const S = max(1, ceil(abs(a1 - a0) / 0.36)); for (let i = 0; i < S; i++) { const t = (i + 0.5) / S, a = lerp(a0, a1, t), [X, Z] = q.at(sin(a) * rm, cos(a) * rm), hz = tanLen(ins ? rm : rm + w / 2, abs(a1 - a0) / S), ya = lerp(y0, y1, i / S), yb = lerp(y0, y1, (i + 1) / S); q.env.col.ramp(new Rect(X, Z, w / 2 + 0.05, hz, q.ry + atan2(cos(a) * dir, -sin(a) * dir)), q.y + ya, q.y + yb, { th: 0.35 }); }
  }
  const last = pts[pts.length - 1]; hold.push([last[0] - dir * 0.02, last[1]]); if (o.rail !== false) { const e = ins ? R - w + 0.06 : R + w - 0.06, M = o.railMat || ['beam', '#6b5038'], W = mat(M); for (let i = 0; i < hold.length; i++) { const [a, v] = hold[i]; W(N); const p = at(a, e, v); N.boxc(p[0], v - 0.1, p[2], 0.07, 1.05, 0.07, 'y'); if (i) { const [b, u] = hold[i - 1], s = at(b, e, u); for (const h of [0.9, 0.48]) N.beam([s[0], u + h, s[2]], [p[0], v + h, p[2]], 0.05, 0.05); const cx = (p[0] + s[0]) / 2, cz = (p[2] + s[2]) / 2, l = hypot(p[0] - s[0], p[2] - s[2]) / 2; q.box(cx, cz, l, 0.05, max(u, v) + 0.95, { r: atan2(-(p[2] - s[2]), p[0] - s[0]), y0: min(u, v) - 0.1 }); } } }
}
const tanLen = (R, a) => R * Math.tan(a / 2) + 0.03;

/** Зубцы по кольцу или квадрату: P(t) → [x, z, угол], n штук. */
export function merlons(g, n, P, y, w, h, t, m) { const M = mat(m); for (let i = 0; i < n; i++) { const [x, z, a] = P((i + 0.5) / n); g.push().move(x, y, z).rotY(a); M(g, 0.98 + (i % 3) * 0.02); g.boxc(0, -0.02, 0, w, h, t, 'y'); g.pop(); } }

/**
 * Квадратная башня с этажами и лестницами внутри. K = hut(...) первого этажа уже стоит (roof none, без потолка);
 * o: S — высоты полов [y1, y2, …, верх], w — ширина лестницы, wall/inner/floor — материалы, win(k, side) → окно.
 * Возвращает { top, hole } — пол верхней площадки и проём в нём.
 */
export function shaft(K, o) {
  const h = K.xi, z = K.zi, w = o.w ?? 0.92, Y = [0, ...o.S], G = K.K, run = (H) => min(2 * z - 1.8, H / 0.82), fl = mat(o.floor || ['planks', '#8d6c48']), ce = mat(o.ceil || ['planks', '#6d543c']); let hole = null;
  for (let k = 1; k < Y.length; k++) {
    const H = Y[k] - Y[k - 1], L = run(H), sd = k % 2 ? -1 : 1, x0 = sd < 0 ? -h : h - w, x1 = x0 + w, up = k % 2 ? -1 : 1, zA = up < 0 ? z - 0.85 : -z + 0.85, zB = zA + up * L; /* внизу и вверху остаются площадки */ G.stairs(x0, x1, zA, zB, Y[k - 1], Y[k], { color: o.step || '#8a6844', rail: -sd }); hole = [x0 + 0.001, min(zA, zB), x1 - 0.001, max(zA, zB)]; const need = 2.15 / (H / L); if (up < 0) hole[3] = min(hole[3], zB + need); else hole[1] = max(hole[1], zB - need);
    if (k < Y.length - 1 || o.lid) G.floor(-h, -z, h, z, Y[k], 0.2, (g) => fl(g), hole, (g) => ce(g)); const g = K.room, xr = sd < 0 ? x1 : x0; if (k < Y.length - 1 || o.lid) { g.mat('beam', '#5b4230'); g.beam([xr, Y[k] + 0.92, hole[1]], [xr, Y[k] + 0.92, hole[3]], 0.06, 0.06); for (const e of [hole[1], (hole[1] + hole[3]) / 2, hole[3]]) g.boxc(xr, Y[k], e, 0.06, 0.95, 0.06, 'y'); const zz = up < 0 ? hole[3] : hole[1]; g.beam([x0, Y[k] + 0.92, zz], [x1, Y[k] + 0.92, zz], 0.06, 0.06); G.solid(xr - 0.04, hole[1], xr + 0.04, hole[3], Y[k], Y[k] + 0.95); G.solid(x0, zz - 0.04, x1, zz + 0.04, Y[k], Y[k] + 0.95); }
  }
  return { top: Y[Y.length - 1], hole };
}

/** Кольцо для круглой башни: середина первой грани смотрит вперёд. at(a) — место угла a вдоль стены, ang(s) — обратно. */
export function circle(R, n = 14) { const L = 2 * n * R * sin(PI / n); return { pts: Array.from({ length: n }, (_, i) => { const a = (i - 0.5) / n * TAU; return [sin(a) * R, cos(a) * R]; }), at: (a) => (((a / TAU + 0.5 / n) % 1) + 1) % 1 * L, ang: (s) => (s / L - 0.5 / n) * TAU, L, R, n }; }
/** Щербины: плавная рваная линия от −1 до 1. */
export const jag = (k) => (x) => 0.5 * sin(x * 1.7 + k) + 0.3 * sin(x * 3.9 + k * 2.1) + 0.2 * sin(x * 8.3 + k * 3.7);
/** Холмик вокруг угла c: 1 в середине, 0 за w. */
export const bump = (a, c, w) => { let d = abs(((a - c) % TAU + TAU) % TAU); d = min(d, TAU - d) / w; return d >= 1 ? 0 : (1 - d * d) ** 2; };
/** Упавший кусок круглой стены: лежит на земле горбом вверх. R — радиус башни, da — дуга, h — длина. */
export function chunk(q, x, z, ry, R, da, h, t, m, o = {}) {
  const g = q.base, M = mat(m), n = max(2, round(R * da / 0.62)), y = (o.y ?? q.ground(x, z)) + R * (1 - cos(da / 2)) - 0.12, r = q.r, E = Array.from({ length: n + 1 }, () => [-h / 2 + r.range(-0.3, 0.3), h / 2 + r.range(-0.35, 0.35)]), P = (i, k, d) => { const a = (i / n - 0.5) * da; return [sin(a) * (R - d), cos(a) * (R - d) - R, E[i][k]]; };
  g.push().move(x, y, z).rotY(ry).rotX(o.tilt ?? 0.06).rotZ(o.roll ?? 0.05); for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n - 0.5) * da, nx = sin(a), ny = cos(a); M(g, 1); face(g, [P(i, 0, 0), P(i + 1, 0, 0), P(i + 1, 1, 0), P(i, 1, 0)], nx, ny, 0); M(g, 0.9, 0.8); face(g, [P(i, 0, t), P(i + 1, 0, t), P(i + 1, 1, t), P(i, 1, t)], -nx, -ny, 0); M(g, 1.08); for (const k of [0, 1]) face(g, [P(i, k, 0), P(i + 1, k, 0), P(i + 1, k, t), P(i, k, t)], 0, 0, k ? 1 : -1); } for (const i of [0, n]) face(g, [P(i, 0, 0), P(i, 1, 0), P(i, 1, t), P(i, 0, t)], i ? 1 : -1, 0, 0); g.pop();
  const w = R * sin(da / 2); q.box(x, z, w * 0.62, h / 2, y - 0.04, { r: ry, floor: true }); q.box(x, z, w * 0.95, h / 2, y - R * (1 - cos(da * 0.4)) - 0.05, { r: ry, floor: true });
}
/** Обломок перекрытия в круглой башне: сектор от a0 до a1, край рваный. Снизу торчат балки. */
export function slab(q, R, a0, a1, y, m, o = {}) {
  const g = q.base, r = q.r, M = mat(m), n = max(2, round((a1 - a0) / 0.3)), t = o.t ?? 0.22, r0 = o.r0 ?? 0, W = Array.from({ length: n + 1 }, (_, i) => (o.neat ? r0 : r0 ? r0 + r.range(-0.2, 0.2) : i % n ? r.range(0, 0.25) : 0)), P = (i, d, v) => { const a = lerp(a0, a1, i / n); return [sin(a) * d, v, cos(a) * d]; };
  for (let i = 0; i < n; i++) { const am = lerp(a0, a1, (i + 0.5) / n); M(g, 0.98 + (i % 3) * 0.02); face(g, [P(i, W[i], y), P(i, R + 0.1, y), P(i + 1, R + 0.1, y), P(i + 1, W[i + 1], y)], 0, 1, 0); M(g, 0.7, 0.7); face(g, [P(i, W[i], y - t), P(i, R + 0.1, y - t), P(i + 1, R + 0.1, y - t), P(i + 1, W[i + 1], y - t)], 0, -1, 0); M(g, 0.86); face(g, [P(i, W[i], y - t), P(i + 1, W[i + 1], y - t), P(i + 1, W[i + 1], y), P(i, W[i], y)], -sin(am), 0, -cos(am)); const d0 = max(W[i], W[i + 1]) + 0.02, S = d0 < 0.3 ? 2 : max(1, ceil((R - d0) / 0.7)); for (let e = 0; e < S; e++) { const u0 = lerp(d0, R + 0.05, e / S), u1 = lerp(d0, R + 0.05, (e + 1) / S); q.box(sin(am) * (u0 + u1) / 2, cos(am) * (u0 + u1) / 2, tanLen(u1, (a1 - a0) / n), (u1 - u0) / 2 + 0.01, y, { r: am, y0: y - t, floor: true }); } }
  for (const i of [0, n]) { M(g, 0.84); const a = i ? a1 : a0, k = i ? 1 : -1; face(g, [P(i, W[i], y - t), P(i, R, y - t), P(i, R, y), P(i, W[i], y)], cos(a) * k, 0, -sin(a) * k); }
  const N = q.near; for (let i = 0; i < (o.beams ?? 3); i++) { const a = lerp(a0, a1, (i + 0.5) / (o.beams ?? 3)), l = max(0.2, (r0 || 0.6) - r.range(0.2, 0.9)); N.mat('beam', tint('#5b4635', r.range(0.85, 1.1))); N.beam(P2(a, l, y - t - 0.11), P2(a, R + 0.1, y - t - 0.11), 0.2, 0.2); }
}
const P2 = (a, d, y) => [sin(a) * d, y, cos(a) * d];
/** Полоса кладки вдоль Z: S = [[z, низ, верх], …], ширина ±w. Мост, арка, обломок свода. */
export function band(g, S, w, m, o = {}) { const M = mat(m), U = mat(o.top || m); for (let i = 1; i < S.length; i++) { const [z0, l0, h0] = S[i - 1], [z1, l1, h1] = S[i], d = sign(z1 - z0); for (const e of [-1, 1]) { M(g, 1); face(g, [[e * w, l0, z0], [e * w, l1, z1], [e * w, h1, z1], [e * w, h0, z0]], e, 0, 0); } U(g, 1.04); face(g, [[-w, h0, z0], [w, h0, z0], [w, h1, z1], [-w, h1, z1]], 0, 1, 0); M(g, 0.75, 0.7); const D = sign(S[S.length - 1][0] - S[0][0]); face(g, [[-w, l0, z0], [w, l0, z0], [w, l1, z1], [-w, l1, z1]], 0, d ? -1 : 0, d ? 0 : l1 < l0 ? -D : D); } for (const [i, k] of [[0, 1], [S.length - 1, S.length - 2]]) { const [z, l, h] = S[i], d = sign(z - S[k][0]); M(g, 0.92); face(g, [[-w, l, z], [w, l, z], [w, h, z], [-w, h, z]], 0, 0, d); } }
/** Зубцы вдоль отрезка по верху стены: a, b — точки [x, z]; с опорами. */
export function teeth(q, a, b, y, o = {}) { const L = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(L / (o.gap ?? 1.15))), ry = atan2(-(b[1] - a[1]), b[0] - a[0]), h = o.h ?? 0.8, w = o.w ?? 0.62, t = o.t ?? 0.34, M = mat(o.mat); for (let i = 0; i < n; i++) { if (o.skip?.(i, n)) continue; const u = (i + 0.5) / n, x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u), H = h * (o.old ? q.r.range(0.45, 1.05) : 1); q.base.push().move(x, y, z).rotY(ry); M(q.base, 0.96 + (i % 3) * 0.03); q.base.boxc(0, -0.03, 0, w, H + 0.03, t, 'y'); q.base.pop(); q.box(x, z, w / 2, t / 2, y + H, { r: ry, y0: y - 0.1, floor: true }); } }
/** Выровнять землю под место и вылепить своё: f(a, b, d) — добавка к высоте в осях места. */
export function sculpt(p, f) { const c = cos(p.yaw), s = sin(p.yaw); p.gx = undefined; p.shape = (dx, dz, h) => { const d = hypot(dx, dz), R = p.r * 1.9 + 6; if (d > R) return h; const e = min(1, max(0, (d - p.r * 0.82) / (R - p.r * 0.82))), k = e * e * (3 - 2 * e); return lerp(p.y, h, k) + f(dx * c - dz * s, dx * s + dz * c, d) * (1 - k); }; }
export const level = (p) => { p.gx = 0; p.gz = 0; };
/** Берег: ровная терраса на высоте y, пляж до кромки edge, дальше дно до глубины deep. Край сходит в местность. */
export function cove(p, o = {}) { const c = cos(p.yaw), s = sin(p.yaw), Y = o.y ?? 1.15, E = o.edge ?? 13, F = o.flat ?? 5, D = o.deep ?? 2.3, L = o.len ?? 11, ph = p.n * 1.7; p.gx = undefined; p.y = Y; p.shape = (dx, dz, h) => { const d = hypot(dx, dz), R = p.r * 1.9 + 6; if (d > R) return h; const a = dx * c - dz * s, b = dx * s + dz * c, w = 0.9 * sin(a * 0.16 + ph) + 0.5 * sin(a * 0.37 + ph * 2), e = E + w, f = F + w * 0.5, v = b < f ? Y + max(0, -b - 9) * 0.05 : b < e ? lerp(Y, 0, smooth(0, 1, (b - f) / (e - f)) * 0.5 + 0.5 * (b - f) / (e - f)) : -D * smooth(0, 1, (b - e) / L), q = min(1, max(0, (d - p.r * (o.keep ?? 0.8)) / (R - p.r * (o.keep ?? 0.8)))), k = q * q * (3 - 2 * q); return lerp(v, h, k); }; }
/** Сундук в точке q на высоте y. */
export function box(k, q, x, y, z, ry, c) { const g = q.near; g.push().move(x, y, z).rotY(ry); g.boxes = k.place.boxes; F.chest(g, q.r, c || k.pal.wood, 0.92); delete g.boxes; g.pop(); q.box(x + sin(ry) * 0.27, z + cos(ry) * 0.27, 0.46, 0.27, y + 0.6, { r: ry, y0: y }); }
/** Каменная женщина: складки платья, склонённая голова, руки сложены. */
export function maiden(q, x, z, ry, h, m, o = {}) {
  const g = q.base, r = q.r, M = mat(m), n = 18, y = q.ground(x, z), s = h / 5, fold = (R, f) => (i) => { const a = i / n * TAU; return R * (1 + f * cos(a * 9)); }, L = [[0.95, -0.4, 0.05], [0.9, 0.1, 0.07], [0.68, 1.2, 0.07], [0.56, 2.2, 0.05], [0.46, 2.75, 0.02], [0.56, 3.25, 0.02], [0.62, 3.6, 0], [0.4, 3.92, 0], [0.2, 4.05, 0], [0.19, 4.22, 0]], cut = o.cut ?? 99;
  g.push().move(x, y, z).rotY(ry).scale(s); M(g, 0.9); g.boxc(0, -0.6, 0, 2.3, 0.75, 2.3); const V = L.filter((l) => l[1] <= cut), P = (l, i) => { const a = i / n * TAU, R = fold(l[0], l[2])(i % n); return [sin(a) * R, l[1] + (l === V[V.length - 1] && cut < 9 ? r0(i) : 0), cos(a) * R * 0.84]; }, r0 = (i) => 0.22 * sin((i % n) * 2.1) + 0.14 * cos((i % n) * 4.7);
  for (let j = 1; j < V.length; j++) for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU; M(g, 0.94 + 0.06 * cos((i + 0.5) / n * TAU * 9), 0.92); face(g, [P(V[j - 1], i), P(V[j - 1], i + 1), P(V[j], i + 1), P(V[j], i)], sin(a), 0.05, cos(a)); }
  if (cut < 9) { const l = V[V.length - 1]; M(g, 1.1); for (let i = 0; i < n; i++) face(g, [P(l, i), P(l, i + 1), [0, l[1], 0]], 0, 1, 0); } else { M(g, 1.03); g.push().move(0, 4.42, 0.09).rotX(0.3); g.blob(0, 0, 0, 0.25, 0.32, 0.28, 2, 0.02, r); M(g, 0.93); g.blob(0, 0.05, -0.1, 0.31, 0.37, 0.29, 2, 0.03, r); g.blob(0, -0.4, -0.17, 0.26, 0.4, 0.14, 1, 0.04, r); M(g, 1.08); g.blob(0, -0.05, 0.27, 0.035, 0.07, 0.05, 1, 0, r); M(g, 0.7); for (const e of [-1, 1]) g.boxc(e * 0.1, 0.03, 0.25, 0.09, 0.02, 0.03); g.boxc(0, -0.17, 0.24, 0.1, 0.02, 0.03); g.pop(); for (const e of [-1, 1]) { M(g, 1.0); g.beam([e * 0.55, 3.55, 0], [e * 0.6, 2.75, 0.3], 0.26, 0.26, [0, 0, 1]); g.beam([e * 0.6, 2.8, 0.28], [e * 0.08, 2.95, 0.62], 0.21, 0.21, [0, 1, 0]); } M(g, 1.05); g.blob(0, 2.97, 0.64, 0.17, 0.12, 0.12, 1, 0.04, r); }
  g.pop(); q.cyl(x, z, 0.86 * s, y + min(4.7, cut) * s); if (o.moss) { const N = q.near; for (let i = 0; i < 16; i++) { const a = r.next() * TAU, v = r.pick([0.1, 0.3, 1.0, min(cut, 3.6)]) * s, R = 0.8 * s * (v > 3 ? 0.7 : 1); N.mat('leaf', tint('#5d7a3c', r.range(0.8, 1.15))); N.blob(x + sin(a) * R, y + v, z + cos(a) * R, r.range(0.12, 0.3), r.range(0.06, 0.12), r.range(0.12, 0.26), 0, 0.2, r); } }
}
/** Винтовая лестница внутри круглой башни вместе с полами. Y — высоты полов, R — внутренний радиус. Возвращает углы, где лестница выходит на пол. */
export function coil(q, o) {
  const { R, Y } = o, w = o.w ?? 0.88, rm = R - w / 2, sl = o.slope ?? 0.78, N = q.near, fl = o.floor || ['planks', '#8d6c48'], W = mat(o.rail || ['beam', '#6b5038']), out = []; let a = o.a0 ?? 0.7, y = 0;
  Y.forEach((h, i) => {
    const e = a + (h - y) / sl / rm, a9 = e - 2.3 / sl / rm; wrap(q, { R, w, inside: 1, rail: false, pts: [[a, y], [e, h]], mat: o.mat || ['ashlar', '#a39b8d'] }); if (i === Y.length - 1 && o.lid === false) { out.push(e); return; }
    slab(q, R - w + 0.02, 0, TAU, h, fl, { neat: 1, beams: 0 }); slab(q, R, e, a9 + TAU, h, fl, { neat: 1, r0: R - w, beams: o.beams ?? 5 }); const r0 = R - w + 0.04, p = (t, d, v) => [sin(t) * d, v, cos(t) * d], n = max(2, round((e - 0.32 - a9) * r0 / 0.55)); W(N); for (let k = 0; k <= n; k++) { const t = lerp(a9, e - 0.32, k / n), c = p(t, r0, h); N.boxc(c[0], h, c[2], 0.06, 0.95, 0.06, 'y'); if (k) { const s = lerp(a9, e - 0.32, (k - 1) / n), m = (s + t) / 2; for (const v of [0.92, 0.5]) N.beam(p(s, r0, h + v), p(t, r0, h + v), 0.05, 0.05); q.box(sin(m) * r0, cos(m) * r0, r0 * Math.tan((t - s) / 2) + 0.03, 0.05, h + 0.95, { r: m, y0: h }); } } W(N); for (const v of [0.92, 0.5]) N.beam(p(a9, r0, h + v), p(a9, R, h + v), 0.05, 0.05); { const m = (r0 + R) / 2; q.box(sin(a9) * m, cos(a9) * m, 0.05, (R - r0) / 2, h + 0.95, { r: a9, y0: h }); }
    out.push(e); a = e + (o.step ?? 0.3); y = h;
  }); return out;
}
/** Обломок купола: a0…a1 — дуга, y0 — пята, v1(a) — до какого подъёма уцелел (0…π/2). */
export function shell(q, R, a0, a1, y0, v1, t, m, o = {}) {
  const g = q.base, M = mat(m), I = mat(o.inn || m), T = mat(o.top || m), na = max(3, round((a1 - a0) / 0.2)), nv = o.nv ?? 7, k = o.k ?? 1, P = (i, j, d) => { const a = lerp(a0, a1, i / na), v = v1(a) * j / nv; return [sin(a) * cos(v) * (R - d), y0 + sin(v) * (R - d) * k, cos(a) * cos(v) * (R - d)]; };
  for (let i = 0; i < na; i++) { const a = lerp(a0, a1, (i + 0.5) / na); for (let j = 0; j < nv; j++) { const v = v1(a) * (j + 0.5) / nv, n = [sin(a) * cos(v), sin(v), cos(a) * cos(v)], L = (d) => [P(i, j, d), P(i + 1, j, d), P(i + 1, j + 1, d), P(i, j + 1, d)]; M(g, 1); face(g, L(0), ...n); I(g, 0.95, 0.85); face(g, L(t), -n[0], -n[1], -n[2]); } T(g, 1.06); const v = v1(a); face(g, [P(i, nv, 0), P(i + 1, nv, 0), P(i + 1, nv, t), P(i, nv, t)], -sin(a) * sin(v), cos(v), -cos(a) * sin(v)); }
  for (const i of [0, na]) for (let j = 0; j < nv; j++) { const a = i ? a1 : a0, e = i ? 1 : -1; T(g, 1); face(g, [P(i, j, 0), P(i, j + 1, 0), P(i, j + 1, t), P(i, j, t)], cos(a) * e, 0, -sin(a) * e); }
}
/** Обставить место под открытым небом теми же вещами, что и дом: fit(roomOf(q), 'bed', …). */
export const roomOf = (q, wood, H = 2.4) => { const K = { r: q.r, furn: wood, H, top: H, near: q.near, put: (a, b, ry, fn, v = 0) => { q.near.push().move(a, v, b).rotY(ry); fn(q.near); q.near.pop(); }, flame: (a, v, b, s, o) => q.flame(a, v, b, s, o), lamp: (a, v, b, o) => q.light(a, v, b, o), smoke: (a, v, b, o) => q.smoke(a, v, b, o), K: { solidR: (x, z, hx, hz, ry, y0, y1) => q.box(x, z, hx, hz, y1, { r: ry, y0 }), solidC: (x, z, R, y0, y1) => q.cyl(x, z, R, y1, { y0 }), act: (a, v, b, o) => q.act(a, v, b, o), job: (a, v, b, role, act, r2 = 0, o) => q.job?.(a, b, role, act, r2, { v, ...o }) } }; return K; };
/** Дверь, которая ещё держится в проёме стены: середина порога (x, z), смотрит ry. */
export function door(q, x, z, ry, o = {}) { const w = o.w ?? 0.98, c = cos(ry), s = sin(ry), [X, Z] = q.at(x - c * w / 2 - s * (o.in ?? 0.14), z + s * w / 2 - c * (o.in ?? 0.14)), [cx, cz] = q.at(x, z); q.env.doors.push({ x: X, z: Z, y: q.y + (o.y || 0), yaw: q.ry + ry, w, h: o.h ?? 2.05, color: o.color || '#6d4a2e', style: 0, sw: o.sw ?? 1, cx, cz, title: o.title || 'Дверь', public: true }); }
export { spin, turn, ring, floor };
