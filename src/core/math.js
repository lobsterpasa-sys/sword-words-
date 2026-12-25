export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
/** разница углов в (-PI, PI] */
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d <= -Math.PI) d += TAU; return d; };

/** Квадрат расстояния от точки до отрезка; в out — параметр t и ближайшая точка. */
const segOut = { t: 0, x: 0, z: 0 };
export function segDist2(px, pz, ax, az, bx, bz, out = segOut) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + dx * t, z = az + dz * t;
  out.t = t; out.x = x; out.z = z;
  return (px - x) * (px - x) + (pz - z) * (pz - z);
}

/** Пересекаются ли отрезки ab и cd. */
export function segHit(ax, az, bx, bz, cx, cz, dx, dz) {
  const o = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  const a = o(ax, az, bx, bz, cx, cz), b = o(ax, az, bx, bz, dx, dz);
  const c = o(cx, cz, dx, dz, ax, az), d = o(cx, cz, dx, dz, bx, bz);
  return a * b < 0 && c * d < 0;
}

/** Точка в многоугольнике [[x,z],...] */
export function inPoly(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** Расстояние до границы многоугольника. */
export function polyDist(x, z, poly) {
  let m = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = segDist2(x, z, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
    if (d < m) m = d;
  }
  return Math.sqrt(m);
}

/** Повёрнутый прямоугольник: центр x,z; полуразмеры hx (вдоль), hz (вглубь); угол r.
 *  Локальная ось X = (cos r, -sin r), ось Z = (sin r, cos r) — как rotation.y в three.js. */
export class Rect {
  constructor(x, z, hx, hz, r = 0) {
    this.x = x; this.z = z; this.hx = hx; this.hz = hz; this.r = r;
    this.c = Math.cos(r); this.s = Math.sin(r);
  }
  /** локальные → мировые */
  wx(lx, lz) { return this.x + lx * this.c + lz * this.s; }
  wz(lx, lz) { return this.z - lx * this.s + lz * this.c; }
  /** мировые → локальные */
  lx(x, z) { return (x - this.x) * this.c - (z - this.z) * this.s; }
  lz(x, z) { return (x - this.x) * this.s + (z - this.z) * this.c; }
  corners(pad = 0) {
    const a = this.hx + pad, b = this.hz + pad;
    return [[this.wx(-a, -b), this.wz(-a, -b)], [this.wx(a, -b), this.wz(a, -b)],
      [this.wx(a, b), this.wz(a, b)], [this.wx(-a, b), this.wz(-a, b)]];
  }
  contains(x, z, pad = 0) {
    return Math.abs(this.lx(x, z)) <= this.hx + pad && Math.abs(this.lz(x, z)) <= this.hz + pad;
  }
  /** расстояние от точки до прямоугольника (0 внутри) */
  dist(x, z) {
    const dx = Math.max(0, Math.abs(this.lx(x, z)) - this.hx);
    const dz = Math.max(0, Math.abs(this.lz(x, z)) - this.hz);
    return Math.hypot(dx, dz);
  }
  /** пересечение двух прямоугольников (теорема о разделяющей оси) */
  hits(o, pad = 0) {
    const dx = o.x - this.x, dz = o.z - this.z;
    const rr = Math.hypot(this.hx, this.hz) + Math.hypot(o.hx, o.hz) + pad;
    if (dx * dx + dz * dz > rr * rr) return false;
    const ax = [[this.c, -this.s], [this.s, this.c], [o.c, -o.s], [o.s, o.c]];
    for (const [ux, uz] of ax) {
      const ra = this.hx * Math.abs(this.c * ux - this.s * uz) + this.hz * Math.abs(this.s * ux + this.c * uz);
      const rb = o.hx * Math.abs(o.c * ux - o.s * uz) + o.hz * Math.abs(o.s * ux + o.c * uz);
      if (Math.abs(dx * ux + dz * uz) > ra + rb + pad) return false;
    }
    return true;
  }
}

/** Ломаная с длиной дуги: точка и направление на расстоянии s. */
export class Path {
  constructor(pts) {
    this.p = pts;
    this.l = [0];
    for (let i = 1; i < pts.length; i++) {
      this.l.push(this.l[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    this.len = this.l[this.l.length - 1];
  }
  at(s) {
    const { p, l } = this;
    s = clamp(s, 0, this.len);
    let i = 1;
    while (i < l.length - 1 && l[i] < s) i++;
    const seg = l[i] - l[i - 1] || 1, t = (s - l[i - 1]) / seg;
    const a = p[i - 1], b = p[i];
    return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), dx: (b[0] - a[0]) / seg, dz: (b[1] - a[1]) / seg, i: i - 1, t };
  }
  /** расстояние от точки до ломаной и параметр s */
  dist(x, z) {
    let best = Infinity, bs = 0;
    const o = { t: 0, x: 0, z: 0 };
    for (let i = 1; i < this.p.length; i++) {
      const a = this.p[i - 1], b = this.p[i];
      const d = segDist2(x, z, a[0], a[1], b[0], b[1], o);
      if (d < best) { best = d; bs = this.l[i - 1] + (this.l[i] - this.l[i - 1]) * o.t; }
    }
    return { d: Math.sqrt(best), s: bs };
  }
}

/** Сглаживание ломаной сплайном Катмулла — Рома с шагом step метров. */
export function spline(pts, step = 4) {
  const out = [];
  const P = (i) => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}
