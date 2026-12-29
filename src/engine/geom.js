import * as THREE from 'three';
import { LAYER, LAYER_SIZE } from './textures.js';

// Строитель низкополигональной геометрии. Копит вершины в типизированных массивах,
// сам раскладывает текстуру в метрах, поэтому кирпич и доски везде одного масштаба.

const hexCache = new Map();
/** '#rrggbb' → [r,g,b] 0..255 */
export function rgb(h) {
  if (typeof h !== 'string') return h;
  let c = hexCache.get(h);
  if (!c) { const n = parseInt(h.slice(1), 16); c = [n >> 16, (n >> 8) & 255, n & 255]; hexCache.set(h, c); }
  return c;
}
/** Осветлить/затемнить цвет. */
export const tint = (h, k, add = 0) => { const c = rgb(h); return [c[0] * k + add, c[1] * k + add, c[2] * k + add]; };
export const mixc = (a, b, t) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };

export const EM = { none: 0, window: 1, lamp: 2, fire: 3, stained: 4, candle: 5, sky: 6 };
const INV = LAYER_SIZE.map((s) => 1 / s);
const b8 = (x) => (x < 0 ? 0 : x > 255 ? 255 : x | 0);

export class Geom {
  constructor(cap = 1024) {
    this.cap = cap; this.icap = cap * 2; this.n = 0; this.ni = 0;
    this.P = new Float32Array(cap * 3); this.N = new Int8Array(cap * 4); this.C = new Uint8Array(cap * 4);
    this.M = new Uint8Array(cap * 4); this.T = new Float32Array(cap * 2); this.I = new Uint32Array(this.icap);
    // матрица 3×4 построчно: ось X, Y, Z, перенос
    this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
    this.stack = []; this.dry = 0;
    this.layer = 0; this.r = 255; this.g = 255; this.b = 255; this.a = 1;
    this.em = 0; this.gl = 0; this.rn = 0; this.rot = 0; this.ou = 0; this.ov = 0; this.us = 1;
  }
  // ---------- состояние ----------
  /** Материал: слой текстуры, цвет, дополнительные свойства. */
  /** Летняя зелень высотой h метров: зимой уходит под снег. */
  season(h, fn) { const d = this.dry; this.dry = 1 + Math.round(Math.min(1, h) * 100); fn(this); this.dry = d; return this; }
  /** Пометить всё, что ниже y1 внутри прямоугольника, как стоящее под крышей: туда не попадают снег и дождь. */
  shelter(rect, y1, y2 = y1) { const P = this.P, N = this.N; for (let i = 0; i < this.n; i++) { const y = P[i * 3 + 1]; if (!N[i * 4 + 3] && (y < y1 || (y < y2 && N[i * 4 + 1] < 32)) && rect.contains(P[i * 3], P[i * 3 + 2])) N[i * 4 + 3] = 127; } return this; }
  mat(layer, color, o) {
    this.layer = typeof layer === 'string' ? LAYER[layer] : layer;
    const c = rgb(color); this.r = c[0]; this.g = c[1]; this.b = c[2];
    this.em = o?.em || 0; this.gl = (o?.gloss || 0) * 255; this.rn = o?.rnd || 0; this.rot = o?.rot || 0; this.us = o?.scale || 1;
    this.a = o?.ao ?? 1; this.ou = o?.u || 0; this.ov = o?.v || 0;
    return this;
  }
  color(c) { c = rgb(c); this.r = c[0]; this.g = c[1]; this.b = c[2]; return this; }
  /** Взять материал у другого слоя. */
  like(q) { this.layer = q.layer; this.r = q.r; this.g = q.g; this.b = q.b; this.em = q.em; this.gl = q.gl; this.rn = q.rn; this.rot = q.rot; this.us = q.us; this.a = q.a; this.ou = q.ou; this.ov = q.ov; return this; }
  ao(a) { this.a = a; return this; }
  push() { this.stack.push(this.m.slice()); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  /** Начало координат города: сбрасывает все сдвиги и повороты (до ближайшего pop). */
  home() { this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; return this; }
  move(x, y, z) {
    const m = this.m;
    m[9] += m[0] * x + m[3] * y + m[6] * z; m[10] += m[1] * x + m[4] * y + m[7] * z; m[11] += m[2] * x + m[5] * y + m[8] * z;
    return this;
  }
  /** Поворот вокруг вертикали — как rotation.y в three.js. */
  rotY(a) {
    const c = Math.cos(a), s = Math.sin(a), m = this.m;
    for (let i = 0; i < 3; i++) { const x = m[i], z = m[6 + i]; m[i] = x * c - z * s; m[6 + i] = x * s + z * c; }
    return this;
  }
  rotX(a) {
    const c = Math.cos(a), s = Math.sin(a), m = this.m;
    for (let i = 0; i < 3; i++) { const y = m[3 + i], z = m[6 + i]; m[3 + i] = y * c + z * s; m[6 + i] = z * c - y * s; }
    return this;
  }
  rotZ(a) {
    const c = Math.cos(a), s = Math.sin(a), m = this.m;
    for (let i = 0; i < 3; i++) { const x = m[i], y = m[3 + i]; m[i] = x * c + y * s; m[3 + i] = y * c - x * s; }
    return this;
  }
  scale(x, y = x, z = x) { const m = this.m; for (let i = 0; i < 3; i++) { m[i] *= x; m[3 + i] *= y; m[6 + i] *= z; } return this; }
  /** Мелкие детали уходят в отдельный ближний слой (если он есть) с тем же положением. */
  /** Мелочь с двумя видами: рядом рисуем подробно (слой near), издали — простую замену (слой far). Нет слоёв — подробно прямо сюда. */
  lod(fn, far) { const on = (g, q) => { g.push(); g.m = this.m.slice(); const d = g.dry; g.dry = this.dry; q(g); g.dry = d; g.pop(); }; if (!this.near) { fn(this); return this; } on(this.near, fn); if (far) on(this.far, far); return this; }
  detail(fn) { const f = this.fine; if (!f) { fn(this); return this; } f.push(); f.m = this.m.slice(); const d = f.dry; f.dry = this.dry; fn(f); f.dry = d; f.pop(); return this; }
  at(x, y, z, ry, fn) { this.push().move(x, y, z); if (ry) this.rotY(ry); fn(this); this.pop(); return this; }

  // ---------- вершины ----------
  grow() {
    this.cap *= 2;
    const g = (a, k) => { const b = new a.constructor(this.cap * k); b.set(a); return b; };
    this.P = g(this.P, 3); this.N = g(this.N, 4); this.C = g(this.C, 4); this.M = g(this.M, 4); this.T = g(this.T, 2);
  }
  /** Вершина: точка p и нормаль n (локальные), текстура в метрах, затенение. */
  vert(x, y, z, nx, ny, nz, u, v, a = this.a) {
    if (this.n >= this.cap) this.grow();
    const m = this.m, i = this.n++, q = i * 4, p = i * 3;
    this.P[p] = m[0] * x + m[3] * y + m[6] * z + m[9];
    this.P[p + 1] = m[1] * x + m[4] * y + m[7] * z + m[10];
    this.P[p + 2] = m[2] * x + m[5] * y + m[8] * z + m[11];
    let X = m[0] * nx + m[3] * ny + m[6] * nz, Y = m[1] * nx + m[4] * ny + m[7] * nz, Z = m[2] * nx + m[5] * ny + m[8] * nz;
    const l = 127 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1);
    this.N[q] = X * l; this.N[q + 1] = Y * l; this.N[q + 2] = Z * l; this.N[q + 3] = this.dry;
    this.C[q] = b8(this.r); this.C[q + 1] = b8(this.g); this.C[q + 2] = b8(this.b); this.C[q + 3] = b8(a * 255);
    this.M[q] = this.layer; this.M[q + 1] = this.em; this.M[q + 2] = this.gl; this.M[q + 3] = this.rn;
    const k = INV[this.layer] * this.us; u += this.ou; v += this.ov;
    if (this.rot) { const t = u; u = v; v = -t; }
    this.T[i * 2] = u * k; this.T[i * 2 + 1] = v * k;
    return i;
  }
  tri3(a, b, c) {
    if (this.ni + 3 > this.icap) { this.icap *= 2; const I = new Uint32Array(this.icap); I.set(this.I); this.I = I; }
    this.I[this.ni++] = a; this.I[this.ni++] = b; this.I[this.ni++] = c;
  }
  /** Плоский выпуклый многоугольник (обход против часовой, если смотреть снаружи). aos — затенение по вершинам. */
  poly(pts, aos) {
    const a = pts[0], b = pts[1];
    // нормаль по Ньюэллу — устойчиво и для вырожденных рёбер
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]);
    }
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-9) return this;
    nx /= l; ny /= l; nz /= l;
    // касательные: t горизонтальна, b вверх по поверхности
    let tx, ty, tz;
    if (Math.abs(ny) > 0.97) { tx = 1; ty = 0; tz = 0; const d = nx; tx -= nx * d; ty -= ny * d; tz -= nz * d; } else { const h = Math.hypot(nx, nz); tx = nz / h; ty = 0; tz = -nx / h; }
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    const s = this.n;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      this.vert(p[0], p[1], p[2], nx, ny, nz, p[0] * tx + p[1] * ty + p[2] * tz, p[0] * bx + p[1] * by + p[2] * bz, aos ? aos[i] : this.a);
    }
    for (let i = 2; i < pts.length; i++) this.tri3(s, s + i - 1, s + i);
    void a; void b;
    return this;
  }
  quad(a, b, c, d, a0, a1, a2, a3) { return this.poly([a, b, c, d], a0 === undefined ? undefined : [a0, a1, a2, a3]); }
  /** Четырёхугольник с двух сторон; диагональ одна и та же, иначе у изогнутого листа стороны расходятся. */
  quad2(a, b, c, d) { this.poly([a, b, c, d]); return this.poly([a, d, c, b]); }

  // ---------- тела ----------
  /** Параллелепипед по углам. skip — строка граней, которые не рисовать: x X y Y z Z (заглавная — плюс). */
  box(x0, y0, z0, x1, y1, z1, skip = '', aoLow) {
    const A = this.a, L = aoLow === undefined ? A : aoLow;
    const s = (c) => !skip.includes(c);
    if (s('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], L, L, A, A);
    if (s('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], L, L, A, A);
    if (s('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], L, L, A, A);
    if (s('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], L, L, A, A);
    if (s('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], A, A, A, A);
    if (s('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], L, L, L, L);
    return this;
  }
  /** Параллелепипед по центру основания. */
  boxc(x, y, z, w, h, d, skip, aoLow) { return this.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, skip, aoLow); }
  /** Брус между двумя точками, сечение w×h; up — куда смотрит сторона h. */
  beam(a, b, w, h = w, up = [0, 1, 0], caps = true) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const L = Math.hypot(dx, dy, dz); if (L < 1e-6) return this;
    dx /= L; dy /= L; dz /= L;
    // s = up × d
    let sx = up[1] * dz - up[2] * dy, sy = up[2] * dx - up[0] * dz, sz = up[0] * dy - up[1] * dx;
    let l = Math.hypot(sx, sy, sz);
    if (l < 1e-5) { sx = 1; sy = 0; sz = 0; l = 1; if (Math.abs(dx) > 0.9) { sx = 0; sz = 1; } }
    sx /= l; sy /= l; sz /= l;
    const ux = dy * sz - dz * sy, uy = dz * sx - dx * sz, uz = dx * sy - dy * sx;
    const hw = w / 2, hh = h / 2;
    const c = (p, i, j) => [p[0] + sx * hw * i + ux * hh * j, p[1] + sy * hw * i + uy * hh * j, p[2] + sz * hw * i + uz * hh * j];
    const rot = this.rot; this.rot = 0;
    const face = (i0, j0, i1, j1, nx, ny, nz, wd) => {
      const s = this.n, A = c(a, i0, j0), B = c(b, i0, j0), C = c(b, i1, j1), D = c(a, i1, j1);
      // волокна вдоль бруса
      const o = (a[0] * 1.7 + a[1] * 2.3 + a[2] * 1.1) % 7;
      this.vert(A[0], A[1], A[2], nx, ny, nz, o, 0); this.vert(B[0], B[1], B[2], nx, ny, nz, o + L, 0);
      this.vert(C[0], C[1], C[2], nx, ny, nz, o + L, wd); this.vert(D[0], D[1], D[2], nx, ny, nz, o, wd);
      this.tri3(s, s + 2, s + 1); this.tri3(s, s + 3, s + 2);
    };
    face(1, -1, 1, 1, sx, sy, sz, h); face(-1, 1, -1, -1, -sx, -sy, -sz, h);
    face(1, 1, -1, 1, ux, uy, uz, w); face(-1, -1, 1, -1, -ux, -uy, -uz, w);
    if (caps) {
      this.poly([c(a, -1, -1), c(a, -1, 1), c(a, 1, 1), c(a, 1, -1)]);
      this.poly([c(b, 1, -1), c(b, 1, 1), c(b, -1, 1), c(b, -1, -1)]);
    }
    this.rot = rot;
    return this;
  }
  /** Цилиндр/конус вдоль Y. smooth — плавные нормали. */
  cyl(x, y, z, r0, r1, h, n = 8, o = {}) {
    const sm = o.smooth ?? false, ph = o.phase || 0, A = this.a, L = o.aoLow ?? A;
    const sl = (r0 - r1) / h;
    const from = o.from || 0, to = o.to ?? n;
    const P = (i, r, yy) => { const t = (i / n) * Math.PI * 2 + ph; return [x + Math.sin(t) * r, yy, z + Math.cos(t) * r]; };
    for (let i = from; i < to; i++) {
      const a = P(i, r0, y), b = P(i + 1, r0, y), c = P(i + 1, r1, y + h), d = P(i, r1, y + h);
      if (sm) {
        const s = this.n, t0 = (i / n) * Math.PI * 2 + ph, t1 = ((i + 1) / n) * Math.PI * 2 + ph, w = r0 * Math.PI * 2 / n;
        this.vert(a[0], a[1], a[2], Math.sin(t0), sl, Math.cos(t0), i * w, 0, L); this.vert(b[0], b[1], b[2], Math.sin(t1), sl, Math.cos(t1), (i + 1) * w, 0, L);
        this.vert(c[0], c[1], c[2], Math.sin(t1), sl, Math.cos(t1), (i + 1) * w, h, A); this.vert(d[0], d[1], d[2], Math.sin(t0), sl, Math.cos(t0), i * w, h, A);
        this.tri3(s, s + 1, s + 2); if (r1 > 1e-4) this.tri3(s, s + 2, s + 3);
      } else if (r1 < 1e-4) this.poly([a, b, c], [L, L, A]);
      else this.poly([a, b, c, d], [L, L, A, A]);
    }
    if (o.top !== false && r1 > 1e-4) { const t = []; for (let i = 0; i < n; i++) t.push(P(i, r1, y + h)); this.poly(t); }
    if (o.bottom) { const t = []; for (let i = n - 1; i >= 0; i--) t.push(P(i, r0, y)); this.poly(t); }
    return this;
  }
  /** Обод сосуда: кольцо сверху шириной w и внутренняя стенка глубиной d. */
  rim(x, y, z, R, w, d, n = 9) {
    const q = R - w, P = (i, r, yy) => { const t = (i / n) * Math.PI * 2; return [x + Math.sin(t) * r, yy, z + Math.cos(t) * r]; };
    for (let i = 0; i < n; i++) { this.quad(P(i, R, y), P(i + 1, R, y), P(i + 1, q, y), P(i, q, y)); this.quad(P(i + 1, q, y - d), P(i, q, y - d), P(i, q, y), P(i + 1, q, y), this.a * 0.6, this.a * 0.6, this.a, this.a); }
    return this;
  }
  /** Обруч в плоскости XY: средний радиус R, толщина h, ширина w вдоль Z, без щелей на стыках. */
  hoop(R, w, h, n = 14) {
    const a = R - h / 2, b = R + h / 2, z = w / 2, P = (i, r, e) => { const t = (i / n) * Math.PI * 2; return [Math.cos(t) * r, Math.sin(t) * r, e]; };
    for (let i = 0; i < n; i++) {
      const j = i + 1; this.quad(P(i, b, z), P(i, b, -z), P(j, b, -z), P(j, b, z)); this.quad(P(j, a, z), P(j, a, -z), P(i, a, -z), P(i, a, z), 0.7, 0.7, 0.7, 0.7);
      this.quad(P(i, a, z), P(i, b, z), P(j, b, z), P(j, a, z)); this.quad(P(j, a, -z), P(j, b, -z), P(i, b, -z), P(i, a, -z));
    }
    return this;
  }
  /** Конус-шатёр с гранями. */
  cone(x, y, z, r, h, n = 8, o = {}) { return this.cyl(x, y, z, r, 0, h, n, { top: false, ...o }); }
  /** Вытягивание плоского контура [[x,y],…] (против часовой) вдоль Z от z0 до z1. */
  extrude(pts, z0, z1, caps = true) {
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      this.quad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1]);
    }
    if (caps) {
      this.poly(pts.map((p) => [p[0], p[1], z1]));
      if (caps !== 'front') this.poly(pts.map((p) => [p[0], p[1], z0]).reverse()); // 'front' — спиной к стене, задняя грань не нужна
    }
    return this;
  }
  /** Комок: икосфера с неровностями; sx,sy,sz — радиусы. */
  blob(x, y, z, sx, sy, sz, detail, jit, rng, o = {}) {
    const ico = icosphere(detail), n = ico.v.length / 3, s = this.n, V = [];
    const flat = o.flat ?? false;
    for (let i = 0; i < n; i++) {
      const X = ico.v[i * 3], Y = ico.v[i * 3 + 1], Z = ico.v[i * 3 + 2], j = 1 + (rng ? rng.range(-jit, jit) : jit ? jit * Math.sin(X * 78.23 + Y * 37.7 + Z * 12.99) : 0);
      let py = y + Y * sy * j; if (o.floor !== undefined && py < o.floor) py = o.floor + (py - o.floor) * 0.15;
      V.push(x + X * sx * j, py, z + Z * sz * j);
      if (!flat) this.vert(V[i * 3], py, V[i * 3 + 2], X / sx, Y / sy, Z / sz, X * sx * 1.5 + Z, Y * sy * 1.5 + Z * 0.7, o.aoFn ? o.aoFn(Y) : this.a);
    }
    for (let i = 0; i < ico.f.length; i += 3) {
      const a = ico.f[i], b = ico.f[i + 1], c = ico.f[i + 2];
      if (flat) {
        const p = (k) => [V[k * 3], V[k * 3 + 1], V[k * 3 + 2]];
        const ys = (ico.v[a * 3 + 1] + ico.v[b * 3 + 1] + ico.v[c * 3 + 1]) / 3, A = o.aoFn ? o.aoFn(ys) : this.a;
        this.poly([p(a), p(b), p(c)], [A, A, A]);
      } else this.tri3(s + a, s + b, s + c);
    }
    return this;
  }
  /** Маленький восьмигранник: ягоды, цветы, плоды — всего 8 треугольников. */
  octa(x, y, z, r, ry = r) {
    const s = this.n; this.vert(x, y + ry, z, 0, 1, 0, 0, 0); for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) this.vert(x + a * r, y, z + b * r, a, 0.15, b, a, b); this.vert(x, y - ry, z, 0, -1, 0, 0, 0, this.a * 0.6);
    for (let i = 0; i < 4; i++) { const a = s + 1 + i, b = s + 1 + (i + 1) % 4; this.tri3(s, b, a); this.tri3(s + 5, a, b); }
    return this;
  }
  get tris() { return this.ni / 3; }

  /** Готовая геометрия three.js. */
  build() {
    const n = this.n, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3));
    g.setAttribute('aN', new THREE.BufferAttribute(this.N.slice(0, n * 4), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.C.slice(0, n * 4), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(this.M.slice(0, n * 4), 4, false));
    g.setAttribute('aUv', new THREE.BufferAttribute(this.T.slice(0, n * 2), 2));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.I.subarray(0, this.ni)) : this.I.slice(0, this.ni), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

const icoCache = new Map();
/** Икосфера с общими вершинами. */
export function icosphere(d) {
  let r = icoCache.get(d); if (r) return r;
  const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position, seen = new Map(), v = [], f = [];
  for (let i = 0; i < p.count; i++) {
    const k = p.getX(i).toFixed(4) + ',' + p.getY(i).toFixed(4) + ',' + p.getZ(i).toFixed(4);
    if (!seen.has(k)) { seen.set(k, v.length / 3); v.push(p.getX(i), p.getY(i), p.getZ(i)); }
    f.push(seen.get(k));
  }
  r = { v, f }; icoCache.set(d, r); return r;
}
