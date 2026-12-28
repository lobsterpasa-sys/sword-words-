import { tint, lerp, TAU, Rect, spin, turn, ring } from './spot.js';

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
    else { if (h.v > y0 + 0.05) { W(y0, y0, h.v, h.v); cap(h.v); } const z0 = ar(u0), z1 = ar(u1), full = T > max(z0, z1) + 0.12; if (full) { W(z0, z1, T, T); cap(T); top(g, 0.8, 0.75); face(g, [P(u0, z0, 0), P(u1, z1, 0), P(u1, z1, 1), P(u0, z0, 1)], 0, -1, 0); side(c, u0, max(z0, min(T, l ? l.T : y0)), T, -1); side(c, u1, max(z1, min(T, R ? R.T : y0)), T, 1); } if (!l || l.h !== h) side(c, u0, h.v, min(l ? l.T : 0, z0), 1); if (!R || R.h !== h) side(c, u1, h.v, min(R ? R.T : 0, z1), -1); c.full = full; c.z = min(z0, z1); }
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
  const { R, w = 1.0, pts } = o, g = q.base, N = q.near, m = mat(o.mat || ['ashlar', '#a39b8d']), rm = R + w / 2, dir = sign(pts[pts.length - 1][0] - pts[0][0]) || 1, at = (a, d, y) => [sin(a) * d, y, cos(a) * d], hold = [];
  for (let k = 1; k < pts.length; k++) {
    const [a0, y0] = pts[k - 1], [a1, y1] = pts[k], H = y1 - y0, flat = abs(H) < 0.05, L = abs(a1 - a0) * rm, n = flat ? max(1, round(L / 0.6)) : max(1, round(H / 0.2)), da = (a1 - a0) / n;
    for (let i = 0; i < n; i++) { const a = a0 + i * da, b = a + da * 1.02, v = flat ? y1 : y0 + (i + 1) * H / n, gr = q.ground(...[sin(a) * rm, cos(a) * rm]), lo = o.solid || v - gr < 1.0 ? gr - 0.6 : v - 0.24, P = [at(a, R - 0.12, v), at(a, R + w, v), at(b, R + w, v), at(b, R - 0.12, v)], D = (p, y) => [p[0], y, p[2]], ta = [cos(a) * dir, -sin(a) * dir]; m(g, 0.96 + (i * 5 % 4) * 0.03); face(g, P, 0, 1, 0); m(g, 0.9); face(g, [D(P[0], lo), D(P[1], lo), P[1], P[0]], -ta[0], 0, -ta[1]); face(g, [D(P[3], lo), D(P[2], lo), P[2], P[3]], ta[0], 0, ta[1]); face(g, [D(P[1], lo), D(P[2], lo), P[2], P[1]], sin((a + b) / 2), 0, cos((a + b) / 2)); m(g, 0.75, 0.75); face(g, P.map((p) => D(p, lo)), 0, -1, 0); if (o.rail !== false && (i % 4 === 0)) hold.push([a + da * 0.5, v]); }
    const S = max(1, ceil(abs(a1 - a0) / 0.36)); for (let i = 0; i < S; i++) { const t = (i + 0.5) / S, a = lerp(a0, a1, t), [X, Z] = q.at(sin(a) * rm, cos(a) * rm), hz = tanLen(rm + w / 2, abs(a1 - a0) / S), ya = lerp(y0, y1, i / S), yb = lerp(y0, y1, (i + 1) / S); q.env.col.ramp(new Rect(X, Z, w / 2 + 0.05, hz, q.ry + atan2(cos(a) * dir, -sin(a) * dir)), q.y + ya, q.y + yb, { th: 0.35 }); }
  }
  const last = pts[pts.length - 1]; hold.push([last[0] - dir * 0.02, last[1]]); if (o.rail !== false) { const e = R + w - 0.06, M = o.railMat || ['beam', '#6b5038'], W = mat(M); for (let i = 0; i < hold.length; i++) { const [a, v] = hold[i]; W(N); const p = at(a, e, v); N.boxc(p[0], v - 0.1, p[2], 0.07, 1.05, 0.07, 'y'); if (i) { const [b, u] = hold[i - 1], s = at(b, e, u); for (const h of [0.9, 0.48]) N.beam([s[0], u + h, s[2]], [p[0], v + h, p[2]], 0.05, 0.05); const cx = (p[0] + s[0]) / 2, cz = (p[2] + s[2]) / 2, l = hypot(p[0] - s[0], p[2] - s[2]) / 2; q.box(cx, cz, l, 0.05, max(u, v) + 0.95, { r: atan2(-(p[2] - s[2]), p[0] - s[0]), y0: min(u, v) - 0.1 }); } } }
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
export { spin, turn, ring, floor };
