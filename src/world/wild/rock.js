import { clamp, lerp, smooth, TAU } from '../../core/math.js';

// Камень как поле расстояний: где число меньше нуля — порода, больше — воздух. Из поля получаются поверхность,
// затенение и карта, по которой ходит игрок. Отсюда пещеры, норы, выходы скал и дупла старых деревьев.

const { sin, cos, abs, min, max, floor, hypot, sqrt, round } = Math;
const PT = new Uint8Array(512), VT = new Float32Array(512); { let s = 20240917; const nx = () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return ((s >>> 8) & 0xffffff) / 0x1000000; }; const a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = floor(nx() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) PT[i] = a[i & 255]; for (let i = 0; i < 256; i++) VT[i] = VT[i + 256] = nx() * 2 - 1; }
/** Плавный шум в объёме, −1…1. */
export function n3(x, y, z) {
  const i = floor(x), j = floor(y), k = floor(z), a = x - i, b = y - j, c = z - k, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c), A = PT[i & 255], B = PT[(i + 1) & 255], j0 = j & 255, j1 = (j + 1) & 255, k0 = k & 255, k1 = (k + 1) & 255, p = PT[A + j0], q = PT[A + j1], r = PT[B + j0], s = PT[B + j1];
  const x00 = VT[p + k0] + (VT[r + k0] - VT[p + k0]) * u, x10 = VT[q + k0] + (VT[s + k0] - VT[q + k0]) * u, x01 = VT[p + k1] + (VT[r + k1] - VT[p + k1]) * u, x11 = VT[q + k1] + (VT[s + k1] - VT[q + k1]) * u, y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v; return y0 + (y1 - y0) * w;
}
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };
/** Ящик со скруглёнными рёбрами. */
export const roundBox = (x, y, z, hx, hy, hz, r) => { const a = abs(x) - hx + r, b = abs(y) - hy + r, c = abs(z) - hz + r, m = max(a, b, c), u = max(a, 0), v = max(b, 0), w = max(c, 0); return sqrt(u * u + v * v + w * w) + min(m, 0) - r; };

/** Поверхность f = 0 на сетке с шагом h: вершины [x, y, z, …] и четырёхугольники, лицом к воздуху. */
export function net(f, [x0, y0, z0, x1, y1, z1], h) {
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), V = [], Q = [], X = nx, XY = nx * ny;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[k * XY + j * X + i] = f(x0 + i * h, y0 + j * h, z0 + k * h);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = k * XY + j * X + i; c[0] = F[o]; c[1] = F[o + 1]; c[2] = F[o + X]; c[3] = F[o + X + 1]; c[4] = F[o + XY]; c[5] = F[o + XY + 1]; c[6] = F[o + XY + X]; c[7] = F[o + XY + X + 1]; let m = 0; for (let q = 0; q < 8; q++) if (c[q] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
    let n = 0, a = 0, b = 0, d = 0; for (const [p, q] of E) { if ((c[p] < 0) === (c[q] < 0)) continue; const t = c[p] / (c[p] - c[q]); a += lerp(p & 1, q & 1, t); b += lerp((p >> 1) & 1, (q >> 1) & 1, t); d += lerp(p >> 2, q >> 2, t); n++; } id[o] = V.length / 3; V.push(x0 + (i + a / n) * h, y0 + (j + b / n) * h, z0 + (k + d / n) * h);
  }
  const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (flip) Q.push(e, d, b, a); else Q.push(a, b, d, e); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = k * XY + j * X + i, s = F[o] < 0; if (s !== F[o + 1] < 0) quad(id[o - X - XY], id[o - XY], id[o], id[o - X], !s); if (s !== F[o + X] < 0) quad(id[o - 1 - XY], id[o - 1], id[o], id[o - XY], !s); if (s !== F[o + XY] < 0) quad(id[o - X - 1], id[o - X], id[o], id[o - 1], !s);
  }
  return { V, Q };
}

/** Полость в склоне. Оси: a — вправо, b — наружу из входа, y — от уровня входа y0. */
export class Cavern {
  constructor(plan, o) {
    this.plan = plan; this.y0 = o.y0; this.mw = o.mw; this.mh = o.mh; this.voids = []; this.crags = []; this.spikes = []; this.warp = o.warp ?? 0.8; this.rough = o.rough ?? 1; this.strata = o.strata || 0; this.seed = o.seed || 0; this.lower = 0.3; this.flat = o.flat ?? 0.07; this.used = []; this.H = null; this.nodes = []; this.links = []; this.basins = []; this.skies = [];
  }
  /** Зал или узел хода: середина, пол, полуширина, высота. */
  node(a, b, y, r, h, name) { const q = { a, b, y, r, h, name }; this.nodes.push(q); return q; }
  room(a, b, y, r, h, name) { const q = this.node(a, b, y, r, h, name); this.links.push([q, q]); return q; }
  link(p, q, r, h) { this.links.push([p, q, r, h]); return q; }
  /** Чаша в полу: для воды, ям и гнёзд. */
  basin(a, b, R, d) { this.basins.push({ a, b, R, d }); }
  /** Колодец света: от зала до самого верха холма. */
  sky(a, b, y, r, top) { this.skies.push({ a, b, r, top }); this.links.push([{ a, b, y, r, h: (top - y) * 1.55, sky: 1 }, { a, b, y, r, h: (top - y) * 1.55, sky: 1 }]); for (let i = 0; i < 7; i++) { const t = i / 7 * TAU + this.seed, k = 0.75 + 0.35 * sin(i * 2.7 + this.seed); this.crag(a + sin(t) * (r + 0.75), top + 0.05, b + cos(t) * (r + 0.75), 0.85 * k + 0.2, 0.55 * k + 0.12, 0.65 * k + 0.2, t, 0.1 * sin(i * 3)); } }
  /** Когда все залы опущены под холм, полости готовы. */
  seal() { this.voids = this.links.map(([p, q, r, h]) => [r ? { ...p, r, h: h || p.h } : p, r ? { ...q, r, h: h || q.h } : q]); return this; }
  crag(a, y, b, ha, hy, hb, ry = 0, tilt = 0, k = 0.42) { this.crags.push({ a, y, b, ha, hy, hb, c: cos(ry), s: sin(ry), tc: cos(tilt), ts: sin(tilt), k: min(ha, hy, hb) * k * 2, R: hypot(ha, hy, hb) + 1 }); }
  /** Рельеф вокруг, запомненный сеткой 0,5 м. */
  field(a0, b0, a1, b1) { const h = 0.5, nx = Math.ceil((a1 - a0) / h) + 2, nz = Math.ceil((b1 - b0) / h) + 2, G = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const [x, z] = this.plan.at(a0 + i * h, b0 + j * h); G[j * nx + i] = this.plan.gy(x, z) - this.y0; } this.H = { a0, b0, h, nx, nz, G }; }
  hill(a, b) { const q = this.H, u = clamp((a - q.a0) / q.h, 0, q.nx - 1.001), v = clamp((b - q.b0) / q.h, 0, q.nz - 1.001), i = floor(u), j = floor(v), s = u - i, t = v - j, o = j * q.nx + i, G = q.G; return lerp(lerp(G[o], G[o + 1], s), lerp(G[o + q.nx], G[o + q.nx + 1], s), t); }
  /** Пол пещеры: плавно переходит от зала к залу. */
  floor(a, b) {
    let w = 0, y = 0; for (const [p, q] of this.voids) { if (p.sky) continue; const da = q.a - p.a, db = q.b - p.b, L = da * da + db * db, t = L > 0 ? clamp(((a - p.a) * da + (b - p.b) * db) / L, 0, 1) : 0, u = p.a + da * t - a, v = p.b + db * t - b, r = lerp(p.r, q.r, t), d = max(0, sqrt(u * u + v * v) / r - 0.35), k = Math.exp(-5 * d * d) + 1e-9; w += k; y += lerp(p.y, q.y, t) * k; } y /= w;
    for (const q of this.basins) y -= q.d * (1 - smooth(0.45, 1.05, hypot(a - q.a, b - q.b) / q.R * (1 + 0.12 * n3(a * 0.8, 5, b * 0.8)))); const m = smooth(1.5, -4, b); return y + (n3(a * 0.45, 7.3 + this.seed, b * 0.45) * 0.16 + n3(a * 1.3, 3.1, b * 1.3) * this.flat) * m;
  }
  hollow(a, y, b, fine = true) {
    const m = smooth(2.5, -5, b), W = this.warp * lerp(0.25, 1, m), s = this.seed; const A = a + W * n3(a * 0.3 + s, y * 0.3, b * 0.3), Y = y + W * 0.4 * n3(a * 0.3, y * 0.3 + 31, b * 0.3 + s), B = b + W * n3(a * 0.3 + 57, y * 0.3, b * 0.3 + s); let d = 9;
    for (const [p, q] of this.voids) { const da = q.a - p.a, db = q.b - p.b, L = da * da + db * db, t = L > 0 ? clamp(((A - p.a) * da + (B - p.b) * db) / L, 0, 1) : 0, r = lerp(p.r, q.r, t), h = lerp(p.h, q.h, t), yc = lerp(p.y, q.y, t) + h * 0.36, hv = Y > yc ? h * 0.64 : h * 0.62, u = hypot(p.a + da * t - A, p.b + db * t - B), v = Y - yc, k0 = sqrt((u * u) / (r * r) + (v * v) / (hv * hv)), k1 = sqrt((u * u) / (r * r * r * r) + (v * v) / (hv * hv * hv * hv)) || 1e-6; d = smin(d, k0 * (k0 - 1) / k1, 0.9); }
    const f = this.floor(a, b); if (fine && d < 2.2 && d > -1.2) { const up = clamp((y - f - 0.1) / 0.7, 0, 1) * this.rough; let e = n3(a * 0.95, y * 0.95, b * 0.95 + s) * 0.24 + abs(n3(a * 1.9 + 9, y * 1.9, b * 1.9)) * 0.16 - 0.05 + n3(a * 3.7, y * 3.7 + 5, b * 3.7) * 0.05; if (this.strata) e += this.strata * (abs(((y * 1.7 + n3(a * 0.2, y * 0.2, b * 0.2) * 1.2) % 1 + 1) % 1 - 0.5) - 0.25); d += e * up * lerp(0.6, 1, m); }
    return smax(d, f - y, 0.3);
  }
  rockAt(a, y, b) {
    let d = 9; for (const q of this.crags) { const x = a - q.a, z = b - q.b, v = y - q.y; if (abs(x) > q.R + 1 || abs(z) > q.R + 1 || abs(v) > q.R + 1) continue; const u = x * q.c - z * q.s, w = x * q.s + z * q.c, v2 = v * q.tc - w * q.ts, w2 = v * q.ts + w * q.tc; d = smin(d, roundBox(u, v2, w2, q.ha, q.hy, q.hb, q.k), 0.55); }
    if (d < 1.6 && d > -1.5) { const s = this.seed + 11, w = n3(a * 0.5, y * 0.5 + s, b * 0.5) * 0.42 + n3(a * 1.25 + s, y * 1.25, b * 1.25) * 0.2 - abs(n3(a * 0.85, y * 0.5, b * 0.85 + s)) * 0.3 + 0.1 + n3(a * 3.1, y * 3.1, b * 3.1) * 0.05, st = abs(((y * 1.15 + a * 0.12 + n3(a * 0.3, y * 0.3, b * 0.3) * 0.9) % 1 + 1) % 1 - 0.5) - 0.25; d += w + st * 0.26; } return d;
  }
  /** Целиком: порода минус полость. Больше нуля — воздух. */
  at(a, y, b, fine = true) { const e = y - (this.hill(a, b) - this.lower), c = this.crags.length ? this.rockAt(a, y, b) : 9, s = min(e, c); if (s > 1.2) return s; return max(s, -this.hollow(a, y, b, fine)); }
  grad(a, y, b, e = 0.12) { const x = this.at(a + e, y, b) - this.at(a - e, y, b), v = this.at(a, y + e, b) - this.at(a, y - e, b), z = this.at(a, y, b + e) - this.at(a, y, b - e), l = hypot(x, v, z) || 1; return [x / l, v / l, z / l]; }

  /** Настоящий пол под точкой (или null, если там порода). */
  ground(a, b) { let y = this.floor(a, b) + 0.9; if (this.at(a, y, b) <= 0) { y += 0.6; if (this.at(a, y, b) <= 0) return null; } for (let i = 0; i < 26; i++) { if (this.at(a, y - 0.12, b) <= 0) break; y -= 0.12; } let lo = y - 0.12, hi = y; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (this.at(a, m, b) > 0) hi = m; else lo = m; } return hi; }
  ceil(a, b, y) { let v = y; for (let i = 0; i < 60; i++) { if (this.at(a, v + 0.2, b) <= 0) { let lo = v, hi = v + 0.2; for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; if (this.at(a, m, b) > 0) lo = m; else hi = m; } return lo; } v += 0.2; } return 99; }
  /** Луч по горизонтали от точки до стены: место на стене и куда она смотрит. */
  wall(a, b, y, dir, far = 16) { const da = sin(dir), db = cos(dir); let t = 0; for (; t < far; t += 0.12) if (this.at(a + da * t, y, b + db * t) <= 0) break; if (t >= far) return null; let lo = t - 0.12, hi = t; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (this.at(a + da * m, y, b + db * m) > 0) lo = m; else hi = m; } const A = a + da * lo, B = b + db * lo, n = this.grad(A, y, B, 0.3); return { a: A, b: B, y, n, t: lo, yaw: Math.atan2(n[0], n[2]) }; }
  /** Можно ли поставить вещь радиусом R: ровный пол, место над ней, не на другой вещи. */
  free(a, b, R, h = 1) { if (this.used.some((u) => hypot(u[0] - a, u[1] - b) < u[2] + R)) return false; const y = this.ground(a, b); if (y === null) return false; for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, A = a + sin(t) * R, B = b + cos(t) * R, f = this.floor(A, B); if (abs(f - y) > 0.3 || this.at(A, f + 0.35, B) <= 0 || this.at(A, f + h, B) <= 0) return false; } return true; }
  use(a, b, R) { this.used.push([a, b, R]); }
  /** Свободное место в зале; near — у стены (0…1 — доля радиуса, от которой искать). */
  spot(q, R, r, o = {}) { for (let k = 0; k < (o.tries || 90); k++) { const t = o.dir !== undefined ? o.dir + r.range(-1, 1) * (o.span ?? 0.5) : r.next() * TAU, d = q.r * r.range(o.from ?? 0, o.to ?? 1.05), a = q.a + sin(t) * d, b = q.b + cos(t) * d; if (!this.free(a, b, R, o.h ?? 1)) continue; if (o.wall) { const w = this.nearWall(a, b, this.ground(a, b) + 0.7, 2.2); if (!w || w.d > R + 0.55) continue; this.use(a, b, R); return [a, b, w.yaw, w]; } this.use(a, b, R); return [a, b, t]; } return null; }
  /** Ближайшая стена: расстояние и куда смотрит. */
  nearWall(a, b, y, far) { let best = null; for (let i = 0; i < 16; i++) { const w = this.wall(a, b, y, i / 16 * TAU, far); if (w && (!best || w.t < best.d)) best = { d: w.t, yaw: Math.atan2(a - w.a, b - w.b), w }; } return best; }

  /** Поверхность в сетки: снаружи — всегда видна, внутри — вблизи. paint(a, y, b, n, inside) → [r, g, b, блеск, земля]. */
  mesh(outer, inner, h, box, paint, o = {}) {
    const f = (a, y, b) => this.at(a, y, b), M = net(f, box, h), V = M.V, n = V.length / 3, kind = new Uint8Array(n), holes = o.holes || [], over = (a, b) => holes.some((q) => abs(a - q.a) < q.hx + 1.1 && abs(b - q.b) < q.hz + 1.1);
    for (let i = 0; i < n; i++) { const a = V[i * 3], y = V[i * 3 + 1], b = V[i * 3 + 2], e = y - (this.hill(a, b) - this.lower), c = this.crags.length ? this.rockAt(a, y, b) : 9, s = min(e, c), v = -this.hollow(a, y, b); kind[i] = v > s - 0.05 ? 1 : c < e + 0.05 ? 2 : over(a, b) ? 3 : 0; }
    const at = [new Int32Array(n).fill(-1), new Int32Array(n).fill(-1)], G = [outer, inner], cut = o.cut ?? -7; let tris = 0; const put = (g, k, i) => {
      if (at[k][i] >= 0) return at[k][i]; const a = V[i * 3], y = V[i * 3 + 1], b = V[i * 3 + 2], N = this.grad(a, y, b, h * 0.42); let ao = 1; for (const [d, w] of [[0.35, 0.55], [0.9, 0.28], [2.0, 0.12]]) ao -= w * clamp(1 - this.at(a + N[0] * d, y + N[1] * d, b + N[2] * d, false) / (d * 0.82), 0, 1); const p = paint(a, y, b, N, kind[i]); g.layer = 23; g.r = p[0]; g.g = p[1]; g.b = p[2]; g.gl = p[3] * 255; g.rn = clamp(p[4], 0, 1) * 255; g.em = 12; return at[k][i] = g.vert(a, y, b, N[0], N[1], N[2], 0, 0, clamp(0.32 + ao * 0.72, 0, 1));
    };
    for (const g of G) { g.us = 1; g.rot = 0; } for (let q = 0; q < M.Q.length; q += 4) { const A = M.Q[q], B = M.Q[q + 1], C = M.Q[q + 2], D = M.Q[q + 3]; if (!kind[A] || !kind[B] || !kind[C] || !kind[D]) { const m = [A, B, C, D].filter((i) => !kind[i]).length; if (m > 1) continue; } const b = V[A * 3 + 2], k = b < cut ? 1 : 0, g = G[k], a = put(g, k, A), c = put(g, k, B), d = put(g, k, C), e = put(g, k, D), L = (i, j) => (V[i * 3] - V[j * 3]) ** 2 + (V[i * 3 + 1] - V[j * 3 + 1]) ** 2 + (V[i * 3 + 2] - V[j * 3 + 2]) ** 2; if (L(A, C) < L(B, D)) { g.tri3(a, c, d); g.tri3(a, d, e); } else { g.tri3(a, c, e); g.tri3(c, d, e); } tris += 2; }
    return tris;
  }

  /** Карта для ходьбы в осях места: вид клетки, пол, потолок, верх породы, до стены, глубина. */
  grid(cell = 0.25, front = 2.4, holes = []) {
    const p = this.plan, vs = this.voids.flat().filter((q) => !q.sky), xs = [], zs = []; for (const q of vs) for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const [x, z] = p.at(q.a + u * (q.r + 2.4), min(q.b + v * (q.r + 2.4), front + 1)); xs.push(x); zs.push(z); } for (const u of [-1, 1]) { const [x, z] = p.at(u * (this.mw + 6), front); xs.push(x); zs.push(z); }
    const x0 = floor(min(...xs) / cell) * cell, z0 = floor(min(...zs) / cell) * cell, nx = Math.ceil((max(...xs) - x0) / cell) + 1, nz = Math.ceil((max(...zs) - z0) / cell) + 1, n = nx * nz, kind = new Uint8Array(n), fl = new Float32Array(n), ce = new Float32Array(n).fill(99), roof = new Float32Array(n).fill(-99), dist = new Float32Array(n).fill(-1), deep = new Uint8Array(n), c = cos(p.p.yaw), s = sin(p.p.yaw);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const o = j * nx + i, x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell, a = x * c - z * s, b = x * s + z * c; if (b > front) continue; const hill = this.hill(a, b), f0 = this.floor(a, b); let f = null, open = false;
      if (this.hollow(a, f0 + 1.0, b, false) < 1.4 && this.hollow(a, f0 + 0.7, b) < 0 && this.at(a, f0 + 0.7, b) > 0) { f = this.ground(a, b); if (f !== null && f < hill - 1.2) open = true; }
      if (f === null && b > -3.2) { const g = b > 0.2 ? hill : max(hill, f0); if (this.at(a, g + 0.5, b) > 0 && abs(g - hill) < 0.5) f = g; }
      if (f === null) { if (b > -3.2) { kind[o] = 2; let v = 8; while (v > hill - 0.5 && this.at(a, v, b) > 0) v -= 0.2; ce[o] = roof[o] = v; dist[o] = -0.6; } continue; }
      if (b > -0.4 && f > hill - 0.35 && f < hill + 0.35) f = max(f, hill); kind[o] = 1; fl[o] = f; let d = 9; for (const h of [0.6, 1.05, 1.5]) d = min(d, this.at(a, f + h, b)); ce[o] = this.ceil(a, b, f + 0.7); if (ce[o] - f < 1.25) d = min(d, -0.1); dist[o] = clamp(d, -1.2, 1.2); if (d <= 0) kind[o] = 2; if (open || ce[o] < 90) { let v = max(hill + 0.2, ce[o] + 6); if (v > 60) v = hill + 6; while (v > ce[o] && this.at(a, v, b) > 0) v -= 0.2; roof[o] = v > ce[o] ? v : -99; }
    }
    // порода вокруг полости: до полутора метров от свободной клетки
    const R = Math.ceil(1.2 / cell); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * nx + i; if (kind[o]) continue; let best = 9, k = -1; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const I = i + u, J = j + v; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const q = J * nx + I; if (kind[q] !== 1) continue; const d = hypot(u, v) * cell; if (d < best) { best = d; k = q; } } if (k < 0 || ce[k] > 90) continue; kind[o] = 3; fl[o] = fl[k]; ce[o] = ce[k]; dist[o] = -best; }
    for (let o = 0; o < n; o++) if (kind[o] === 3) kind[o] = 2;
    // волна от входа: докуда можно дойти и насколько это глубоко
    const D = new Float32Array(n).fill(1e9), Q = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * nx + i, x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell, a = x * c - z * s, b = x * s + z * c; if (kind[o] === 1 && b > 0.6 && abs(a) < this.mw) { D[o] = 0; Q.push(o); } } for (let h = 0; h < Q.length; h++) { const o = Q[h], i = o % nx, j = floor(o / nx); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + u, J = j + v; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const q = J * nx + I; if (D[q] < 1e8 || kind[q] !== 1 || dist[q] < 0.3 || abs(fl[q] - fl[o]) > 0.5 || ce[q] - fl[q] < 1.82) continue; D[q] = D[o] + cell; Q.push(q); } }
    const reach = (a, b) => { const [x, z] = p.at(a, b); let m = 1e9; for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const i = floor((x - x0) / cell) + u, j = floor((z - z0) / cell) + v; if (i >= 0 && j >= 0 && i < nx && j < nz) m = min(m, D[j * nx + i]); } return m; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * nx + i, x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell, a = x * c - z * s, b = x * s + z * c; if (!kind[o] || !holes.some((q) => abs(a - q.a) < q.hx && abs(b - q.b) < q.hz)) continue; if (kind[o] === 2 && roof[o] < -90) { let v = this.hill(a, b) + 6; const lo = v - 14; while (v > lo && this.at(a, v, b) > 0) v -= 0.2; roof[o] = v; if (ce[o] > 90) ce[o] = v; } kind[o] |= 4; } // 4 — земля здесь прорезана
    for (let o = 0; o < n; o++) deep[o] = D[o] < 1e8 ? clamp(round(D[o] * 4), 0, 254) : (kind[o] & 3) === 1 && ce[o] < 90 ? 254 : 0; this.map = { x: x0, z: z0, cell, nx, nz, y: this.y0, kind, fl, ce, roof, dist, deep, reach }; return this.map;
  }
}

/** Тело из колец с плавными нормалями: сосульки, каменные столбы. Кольца идут снизу вверх или сверху вниз. */
export function skin(g, L, ao = () => 1) {
  const K = L.length, n = L[0].length, up = L[K - 1][0][1] > L[0][0][1] ? 1 : -1, id = L.map((q, k) => q.map((p, i) => { const a = q[(i + 1) % n], b = q[(i + n - 1) % n], c = L[min(K - 1, k + 1)][i], d = L[max(0, k - 1)][i], u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]; let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].map((e) => e * up); const l = hypot(...N) || 1; N = N.map((e) => e / l); return g.vert(p[0], p[1], p[2], N[0], N[1], N[2], i / n, k / K, ao(k / (K - 1))); }));
  for (let k = 0; k < K - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = id[k][i], B = id[k][j], C = id[k + 1][j], D = id[k + 1][i]; if (up > 0) { g.tri3(A, B, C); g.tri3(A, C, D); } else { g.tri3(A, C, B); g.tri3(A, D, C); } }
}
/** Сосулька (dir = −1) — тонкая, с натёками; сталагмит (dir = 1) — тупой и приземистый. */
export function spike(g, x, y, z, r, h, dir, rng, o = {}) {
  const n = o.n || 9, K = o.k || 8, ph = rng.next() * 6, q = rng.next() * 6, bx = rng.range(-0.1, 0.1) * h, bz = rng.range(-0.1, 0.1) * h, rip = o.smooth ? 0.03 : 0.085, L = [];
  for (let k = 0; k <= K; k++) { const t = (k / K) ** (dir < 0 ? 0.9 : 1), R = r * (dir < 0 ? 0.92 * (1 - t) ** 0.78 + 0.55 * Math.exp(-t * 8) : (1 - t ** 2.6) ** 0.62 * (1 - 0.38 * t) + 0.35 * Math.exp(-t * 9)) * (1 + rip * sin(k * 2.3 + q)) + (k === K ? 0.004 : 0.012); L.push(Array.from({ length: n }, (_, i) => { const a = i / n * TAU, w = R * (1 + 0.15 * sin(a * 2 + ph + t) + (o.smooth ? 0.02 : 0.07) * sin(a * 5 + q + k * 0.6)); return [x + bx * t * t + sin(a) * w, y + dir * h * t, z + bz * t * t + cos(a) * w]; })); }
  skin(g, L, (t) => 0.62 + 0.38 * min(1, t * 2.2));
}
/** Корень, лоза, канат: труба по точкам с сужением. */
export function tube(g, pts, r0, r1, n = 6, o = {}) {
  let R = null, len = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...d) || 1, T = d.map((v) => v / l), U0 = abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], S = [T[1] * U0[2] - T[2] * U0[1], T[2] * U0[0] - T[0] * U0[2], T[0] * U0[1] - T[1] * U0[0]], sl = hypot(...S) || 1, X = S.map((v) => v / sl), Y = [T[1] * X[2] - T[2] * X[1], T[2] * X[0] - T[0] * X[2], T[0] * X[1] - T[1] * X[0]], r = lerp(r0, r1, i / (pts.length - 1)); if (i) len += hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
    const ring = []; for (let k = 0; k <= n; k++) { const t = k / n * TAU, c = cos(t), s = sin(t), nx = X[0] * c + Y[0] * s, ny = X[1] * c + Y[1] * s, nz = X[2] * c + Y[2] * s, w = r * (1 + (o.knot || 0) * sin(k * 2.1 + i * 1.3)); ring.push(g.vert(p[0] + nx * w, p[1] + ny * w, p[2] + nz * w, nx, ny, nz, k / n * TAU * r0, len)); } if (R) for (let k = 0; k < n; k++) { g.tri3(R[k], R[k + 1], ring[k + 1]); g.tri3(R[k], ring[k + 1], ring[k]); } R = ring; }
}
export { round };
