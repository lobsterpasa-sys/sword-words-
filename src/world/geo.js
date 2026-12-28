import { Noise2 } from '../core/noise.js';
import { RNG, hashInt, hash01 } from '../core/rng.js';
import { sat, smooth, lerp, clamp, segDist2, spline, Path, TAU } from '../core/math.js';
import { planLands, shapeLand, route } from './realms/lands.js';
import { planWild, levelWild, wildAt } from './wild/plan.js';

// География континента. Всё считается из seed: высота, климат, реки, дороги, место столицы.
// Высота моря — y = 0. Север — минус Z, восток — плюс X.

export const CELL = 2;            // шаг рельефа у игрока, м
export const WORLD_R = 9000;      // радиус континента, м
export const CITY_MAP_HALF = 256; // половина стороны карты города (текстуры), м

/** Земли пяти королевств: климат и характер рельефа. */
export const REALMS = [
  { id: 'esterhold', name: 'Эстерхолд', epithet: 'край рыцарей и турниров', temp: 0.55, moist: 0.56, hills: 19, mount: 0.05, forest: 0.4 },
  { id: 'valdmar', name: 'Вальдмар', epithet: 'северные горы и рудники', temp: 0.1, moist: 0.5, hills: 24, mount: 1.0, forest: 0.55 },
  { id: 'tirnwald', name: 'Тирнвальд', epithet: 'великие леса', temp: 0.48, moist: 0.95, hills: 22, mount: 0.2, forest: 0.95 },
  { id: 'sahrim', name: 'Сахрим', epithet: 'пустыня и древние скалы', temp: 0.96, moist: 0.05, hills: 7, mount: 0.26, forest: 0.02 },
  { id: 'lorentia', name: 'Лорентия', epithet: 'приморские холмы', temp: 0.74, moist: 0.42, hills: 15, mount: 0.1, forest: 0.24 },
];

const W = new Float64Array(5);    // рабочие веса королевств (без лишних аллокаций)
const D = new Float64Array(5);

export class Geo {
  constructor(seedStr, opt = {}) {
    this.opt = opt;
    this.seedStr = String(seedStr);
    const rng = new RNG('мир:' + this.seedStr);
    this.seed = rng.s;
    this.nWarp = new Noise2(rng.fork('warp'));
    this.nLand = new Noise2(rng.fork('land'));
    this.nHill = new Noise2(rng.fork('hill'));
    this.nMount = new Noise2(rng.fork('mount'));
    this.nMisc = new Noise2(rng.fork('misc'));
    // центры королевств: Эстерхолд посередине, остальные по сторонам света
    const base = [0, -Math.PI / 2, 0, Math.PI / 2, Math.PI];
    this.anchors = REALMS.map((r, i) => {
      if (i === 0) return [rng.range(-300, 300), rng.range(-300, 300)];
      const a = base[i] + rng.range(-0.2, 0.2), d = rng.range(5000, 5600);
      return [Math.cos(a) * d, Math.sin(a) * d];
    });
    // кэш высот узлов сетки (прямое отображение)
    this.cN = 1 << 16;
    this.cX = new Int32Array(this.cN).fill(0x7fffffff);
    this.cZ = new Int32Array(this.cN).fill(0x7fffffff);
    this.cH = new Float32Array(this.cN);
    this.kX = new Int32Array(4096).fill(0x7fffffff);
    this.kZ = new Int32Array(4096).fill(0x7fffffff);
    this.kA = new Float32Array(4096 * 6);
    this.river = null; this.roads = []; this.site = null; this.fields = []; this.patches = [];
    this.plan(rng.fork('plan'));
    this.planRealms(rng.fork('lands'));
  }

  // ---------- климат ----------
  /** Веса королевств в точке (в общий массив W), возвращает индекс главного. */
  weights(x, z) {
    const n = this.nWarp;
    const wx = x + 1100 * n.n(x * 0.00042 + 7.7, z * 0.00042 - 3.1);
    const wz = z + 1100 * n.n(x * 0.00042 - 13.3, z * 0.00042 + 21.9);
    let m = Infinity, mi = 0;
    for (let i = 0; i < 5; i++) {
      const a = this.anchors[i];
      let d = Math.hypot(wx - a[0], wz - a[1]);
      if (i === 0) d -= 420;               // центральное королевство чуть крупнее
      D[i] = d;
      if (d < m) { m = d; mi = i; }
    }
    let s = 0;
    for (let i = 0; i < 5; i++) { const v = Math.exp((m - D[i]) / 230); W[i] = v; s += v; }
    for (let i = 0; i < 5; i++) W[i] /= s;
    return mi;
  }
  realmAt(x, z) { return this.weights(x, z); }
  /** Доли королевств для погоды: в глубине страны ровно 1, у границы плавная смесь. */
  shares(x, z, out) { this.weights(x, z); let s = 0; for (let i = 0; i < 5; i++) s += out[i] = smooth(0.06, 0.94, W[i]); for (let i = 0; i < 5; i++) out[i] /= s; return out; }

  /** > 0 — суша, < 0 — море; величина примерно пропорциональна удалению от берега */
  land(x, z) {
    const n = this.nLand;
    const wx = x + 900 * this.nWarp.n(x * 0.00017, z * 0.00017);
    const wz = z + 900 * this.nWarp.n(x * 0.00017 + 50, z * 0.00017 + 50);
    const r2 = (wx * wx + wz * wz) / (WORLD_R * WORLD_R);
    // крупные заливы и полуострова + мелкая изрезанность берега
    const l = 0.84 - r2 * 0.92 + 0.62 * n.fbm(wx * 0.00019, wz * 0.00019, 4) * smooth(0.04, 0.5, r2) + 0.03 * n.n(x * 0.0024, z * 0.0024), g = this.gulf; if (!g) return l;
    // залив у столицы Лорентии: воронка от гавани к открытому морю
    const L2 = (g.bx - g.ax) ** 2 + (g.bz - g.az) ** 2, t = clamp(((x - g.ax) * (g.bx - g.ax) + (z - g.az) * (g.bz - g.az)) / L2, 0, 1), d = Math.hypot(x - lerp(g.ax, g.bx, t), z - lerp(g.az, g.bz, t)) - lerp(g.r0, g.r1, t) * (1 + 0.22 * n.n(x * 0.0021 + 9, z * 0.0021));
    return d > 1400 ? l : Math.min(l, d * 0.00042);
  }

  /** Медленно меняющиеся поля (суша, характер рельефа) — с сетки 64 м, с кэшем. */
  coarse(i, j) {
    const k = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) & 4095;
    const o = k * 6, a = this.kA;
    if (this.kX[k] === i && this.kZ[k] === j) return o;
    const x = i * 64, z = j * 64;
    this.weights(x, z);
    let hills = 0, mount = 0, top = 0, sec = 0;
    for (let q = 0; q < 5; q++) {
      const w = W[q];
      hills += w * REALMS[q].hills; mount += w * REALMS[q].mount;
      if (w > top) { sec = top; top = w; } else if (w > sec) sec = w;
    }
    // на стыке земель поднимаются пограничные хребты с перевалами
    const border = smooth(0.12, 0.5, sec) * smooth(-0.15, 0.35, this.nMisc.n(x * 0.0007, z * 0.0007));
    mount = Math.max(mount, border * 0.5);
    a[o] = this.land(x, z); a[o + 1] = hills; a[o + 3] = W[3];
    a[o + 2] = smooth(0.02, 0.6, mount * (0.75 + 0.6 * this.nMount.n(x * 0.0006 + 9, z * 0.0006))) * (mount > 0.015 ? 1 : 0);
    this.kX[k] = i; this.kZ[k] = j;
    return o;
  }

  /** Природная высота без рек, дорог и города. */
  natural(x, z) {
    const fx = x / 64, fz = z / 64, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const A = this.kA;
    let o = this.coarse(i, j), q = (1 - u) * (1 - v);
    let land = A[o] * q, hills = A[o + 1] * q, mask = A[o + 2] * q, desert = A[o + 3] * q;
    o = this.coarse(i + 1, j); q = u * (1 - v);
    land += A[o] * q; hills += A[o + 1] * q; mask += A[o + 2] * q; desert += A[o + 3] * q;
    o = this.coarse(i, j + 1); q = (1 - u) * v;
    land += A[o] * q; hills += A[o + 1] * q; mask += A[o + 2] * q; desert += A[o + 3] * q;
    o = this.coarse(i + 1, j + 1); q = u * v;
    land += A[o] * q; hills += A[o + 1] * q; mask += A[o + 2] * q; desert += A[o + 3] * q;
    if (land < 0) return Math.max(-70, land * 150);
    const shore = smooth(0, 0.14, land);
    let h = 1.1 * smooth(0, 0.01, land) + Math.min(land, 0.75) * 46;
    const nh = this.nHill;
    const roll = nh.n(x * 0.0011 + 31, z * 0.0011 - 17);
    let hill = nh.fbm(x * 0.0023, z * 0.0023, 4) * 0.72 + roll * 0.55;
    if (desert > 0.05) {
      // дюны: вытянутые гребни
      const d = 1 - Math.abs(nh.n(x * 0.0085 + z * 0.0025, z * 0.0042 - x * 0.001)) * 2;
      hill = lerp(hill, d * 0.9 + 0.35 * hill, smooth(0.05, 0.16, desert) * desert);
    }
    h += (hill * 0.5 + 0.32) * hills * 2 * shore;
    if (mask > 0.001) {
      const wx = 130 * nh.n(x * 0.0019 + 3, z * 0.0019), wz = 130 * nh.n(x * 0.0019, z * 0.0019 + 60);
      const r = this.nMount.ridge((x + wx) * 0.00086, (z + wz) * 0.00086, 5, 2.07, 0.43);
      let mh = r * r * 540 + r * 90;
      if (desert > 0.1) { // столовые горы; к границе пустыни сходят на нет плавно, без ступеньки
        const t = 26, p = Math.floor(mh / t), f = mh / t - p;
        mh = lerp(mh, lerp(mh, (p + smooth(0.55, 1, f)) * t, 0.85 * desert) * 0.42, smooth(0.1, 0.5, desert));
      }
      h += mask * mh * smooth(0.03, 0.22, land);
    }
    return h;
  }

  // ---------- планирование: река, столица, дороги ----------
  plan(rng) {
    // Место столицы: недалеко от центра, где природный рельеф поспокойнее
    let best = null;
    for (let i = 0; i < 40; i++) {
      const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * 1100;
      const x = Math.round(Math.cos(a) * d / 64) * 64, z = Math.round(Math.sin(a) * d / 64) * 64;
      if (this.land(x, z) < 0.35) continue;
      let mn = Infinity, mx = -Infinity;
      for (let k = 0; k < 12; k++) {
        const h = this.natural(x + Math.cos(k) * 60 * (k % 5), z + Math.sin(k) * 60 * (k % 5));
        if (h < mn) mn = h; if (h > mx) mx = h;
      }
      const score = (mx - mn) + mx * 0.35 + d * 0.004;
      if (!best || score < best.score) best = { x, z, score };
    }
    if (!best) best = { x: 0, z: 0 };
    const cx = best.x, cz = best.z;
    const base = 7.2;                       // высота городской земли над водой
    this.site = {
      x: cx, z: cz, base,
      castle: { x: cx + rng.range(-8, 8), z: cz - 122, hx: 27, hz: 21, r: 9, h: 13.5, y: base + 1.6 + 13.5 },
      road: null,
    };
    const c = this.site.castle;
    // серпантин к замку: точки с высотой
    const side = rng.sign();
    this.site.side = side;
    const y0 = base + 1.1;
    const pts = [
      [cx + side * 2, cz - 44], [cx + side * 14, cz - 53], [cx + side * 32, cz - 62], [cx + side * 39, cz - 73],
      [cx + side * 28, cz - 81], [c.x + side * 12, cz - 86.5], [c.x + side * 1.5, cz - 92], [c.x, cz - 101], [c.x, cz - 112],
    ];
    const sp = spline(pts, 2.5);
    const path = new Path(sp);
    const end = path.dist(c.x, cz - 98).s;
    this.site.road = sp.map((p, i) => {
      const t = clamp((path.l[i] - 3) / (end - 3), 0, 1);
      return [p[0], p[1], lerp(y0, c.y, t ** 1.28)];
    });

    this.home = this.site; this.home.realm = 0;
    this.planRiver(rng.fork('river'));
    this.planRoads(rng.fork('roads'));
  }

  /** Столицы остальных королевств и большие дороги к ним. */
  planRealms(rng) {
    const h = this.home; h.places = this.places; h.roads = this.roads.slice(); h.fields = this.fields.slice();
    const L = planLands(this, rng); this.kX.fill(0x7fffffff); this.cX.fill(0x7fffffff); this.sites = [h, ...L]; // залив изменил берег: кэш высот больше не годится
    this.holes = L.flatMap((s) => (s.holes || []).map(([x0, z0, x1, z1, y]) => ({ x0: s.x + x0, z0: s.z + z0, x1: s.x + x1, z1: s.z + z1, y: s.base + y }))); // проходы в скалах: там рельеф вырезан
    this.planWays(rng.fork('дороги')); if (this.opt.wild) planWild(this, rng.fork('глушь'));
  }
  /** Длина большой дороги к столице i, м. */
  wayLen(i) { const P = this.sites[i].way.pts; let l = 0; for (let k = 1; k < P.length; k++) l += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); return l; }
  /** Чья это земля с учётом того, какая столица сейчас рядом: у границы страна не мечется туда-сюда. */
  nearest(x, z) { const i = this.weights(x, z); return i !== this.cur && W[this.cur] > 0.36 ? this.cur : i; }
  /** Выше этой черты деревья не растут. */
  treeLine(x, z) { const o = {}; this.climate(x, z, o); return lerp(60, 330, smooth(0.08, 0.6, o.temp)); }
  /** Известные места вокруг действующей столицы и дороги от её ворот (первая точка — у ворот). */
  get around() { return this.cur ? this.site.places : this.places; }
  get gateRoads() { return this.cur ? this.site.roads.map((r) => ({ ...r, pts: r.pts.slice().reverse() })) : this.roads.slice(0, 5); }
  /** Сделать столицу королевства i действующей: её улицы, дома и жители будут построены. */
  activate(i) { this.cur = i; this.site = this.sites[i]; this.patches.length = 0; return this.site; }

  /** Большие дороги: от столицы Эстерхолда к остальным четырём. */
  planWays(rng) {
    const h = this.home, { x: cx, z: cz } = h, w = this.homeRoads, block = (x, z) => this.riverFar(x, z) < 75 || Math.hypot(x - cx, z - cz) < 262 || this.sites.some((s, i) => { if (!i) return false; const u = x - s.x, v = z - s.z, r = Math.hypot(u, v); return r < 262 || (s.shut && r < s.R1 && s.shut(u, v)); }); this.ways = [];
    const S = [0, [w.n, w.w], [w.e, w.n, w.w], [w.s, w.e, w.w], [w.w, w.n]]; void rng;
    for (let i = 1; i < 5; i++) {
      const s = this.sites[i], out = s.exit.map((p) => [p[0] + s.x, p[1] + s.z]), bad = []; let W = null, wd = Infinity;
      for (let t = 0; t < 4; t++) { // если дорога врезается в гору слишком глубоко — ищем обход
        let pts = null; for (const a of S[i]) if ((pts = route(this, a, out[out.length - 1], block, bad))) break; if (!pts) break; // река может отрезать прямой путь: тогда — через западный мост
        const bend = pts.map((p, k) => { if (k < 2 || k > pts.length - 3) return p; const q = 16 * (1 - smooth(0.06, 0.22, this.slopeN(p[0], p[1]))) * this.nMisc.n(p[0] * 0.004 + i, p[1] * 0.004); return [p[0] + q, p[1] - q]; });
        const line = spline([...bend, ...out.slice(0, -1).reverse()], 6), h = line.map((p) => this.shaped(p[0], p[1])), y = this.graded(line, h); let mx = 0, last = -99; for (let k = 0; k < h.length; k++) { const d = Math.abs(h[k] - y[k]); mx = Math.max(mx, d); if (d > 9 && k - last > 12) { bad.push(line[k]); last = k; } }
        if (mx < wd) { wd = mx; W = { pts: line, w: 2.9, way: i }; } if (mx < 11 || i > 1 || t > 1) break;
      }
      if (!W) continue; this.ways.push(W); this.roads.push(W); s.roads.push(W); s.way = W;
    }
    this.buildValleys(); this.buildRoadGrid(this.roads.length - this.ways.length);
  }
  /** Долины вдоль больших дорог: где дорога глубже или выше земли, склоны расходятся широко и полого. */
  buildValleys() {
    const st = 40, V = []; for (const w of this.ways) {
      const P = w.pts, h = P.map((p) => this.shaped(p[0], p[1])), y = this.graded(P, h), n = P.length; let R = h.map((v, i) => 24 + Math.min(330, Math.max(0, Math.abs(v - y[i]) - 1) * 4.2)); for (let k = 0; k < 24; k++) R = R.map((v, i) => Math.max(v, (R[Math.max(0, i - 1)] + R[Math.min(n - 1, i + 1)]) / 2 - 0.8));
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } x0 -= 400; z0 -= 400; const nx = Math.ceil((x1 + 400 - x0) / st) + 1, nz = Math.ceil((z1 + 400 - z0) / st) + 1, D = new Float32Array(nx * nz).fill(1e6), Y = new Float32Array(nx * nz), Q = new Float32Array(nx * nz);
      for (let k = 0; k < n; k += 3) { const p = P[k], r = Math.ceil((R[k] + 60) / st), ci = Math.round((p[0] - x0) / st), cj = Math.round((p[1] - z0) / st); for (let j = Math.max(0, cj - r); j <= Math.min(nz - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(nx - 1, ci + r); i++) { const d = Math.hypot(x0 + i * st - p[0], z0 + j * st - p[1]), o = j * nx + i; if (d < D[o]) { D[o] = d; Y[o] = y[k]; Q[o] = R[k]; } } }
      V.push({ x0, z0, nx, nz, D, Y, Q }); w.y0 = y;
    }
    this.valleys = V; this.cX.fill(0x7fffffff);
  }
  inValley(x, z, h) {
    const st = 40; for (const v of this.valleys) {
      const fx = (x - v.x0) / st, fz = (z - v.z0) / st; if (fx < 0 || fz < 0 || fx >= v.nx - 1 || fz >= v.nz - 1) continue; const i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, k = j * v.nx + i, D = v.D; if (D[k] > 9e5 || D[k + 1] > 9e5 || D[k + v.nx] > 9e5 || D[k + v.nx + 1] > 9e5) continue;
      const L = (A) => (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + v.nx] * (1 - a) + A[k + v.nx + 1] * a) * b, d = L(D), R = L(v.Q); if (d < R) h = lerp(L(v.Y), h, smooth(4, R, d));
    }
    return h;
  }

  planRiver(rng) {
    const { x: cx, z: cz } = this.home;
    const near = [[cx - 208, cz - 330], [cx - 211, cz - 190], [cx - 207, cz - 60], [cx - 206, cz + 50], [cx - 212, cz + 180], [cx - 214, cz + 330]];
    // вниз по течению — к ближайшему берегу южной половины
    const down = [];
    let x = near[5][0], z = near[5][1], ang = Math.PI / 2;
    const ph = rng.range(0, 100);
    let goal = null;
    for (let k = 0; k <= 36; k++) {
      const a = -0.1 + (k / 36) * (Math.PI + 0.2);
      for (let d = 800; d < 13000; d += 120) {
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (this.land(px, pz) < -0.02) {
          const score = d * rng.range(0.85, 1.25);
          if (!goal || score < goal.score) goal = { x: px, z: pz, score };
          break;
        }
      }
    }
    if (!goal) goal = { x, z: z + 12000 };
    for (let i = 0; i < 420; i++) {
      const left = Math.hypot(goal.x - x, goal.z - z);
      let ta = Math.atan2(goal.z - z, goal.x - x);
      // первые полкилометра уходим от города на юг, дальше петляем к морю
      if (i < 9) ta = Math.PI / 2;
      else ta += 1.15 * this.nMisc.n(i * 0.085 + ph, 3.3) * sat(left / 900) + 0.7 * this.nMisc.n(i * 0.29 + ph, 7.1) * sat(left / 500);
      let d = ta - ang; d = Math.atan2(Math.sin(d), Math.cos(d));
      ang += clamp(d, -0.3, 0.3);
      x += Math.cos(ang) * 58; z += Math.sin(ang) * 58;
      down.push([x, z]);
      if (this.land(x, z) < -0.03 || left < 60) break;
    }
    // вверх — к озеру у северных предгорий
    const up = [];
    x = near[0][0]; z = near[0][1]; ang = -Math.PI / 2;
    const N = 44 + rng.int(0, 14);
    for (let i = 0; i < N; i++) {
      let d = -Math.PI / 2 - ang; d = Math.atan2(Math.sin(d), Math.cos(d));
      ang += d * 0.18 + (i < 4 ? 0 : 0.42) * this.nMisc.n(i * 0.27 + ph + 40, 8.8);
      x += Math.cos(ang) * 58; z += Math.sin(ang) * 58;
      if (this.land(x, z) < 0.12) break;
      up.push([x, z]);
    }
    const lake = up[up.length - 1];
    this.lake = { x: lake[0], z: lake[1], r: rng.range(130, 190) };
    const ctrl = [...up.reverse(), ...near, ...down];
    const pts = spline(ctrl, 14);
    // ширина: уже у истока, шире к устью
    const L = new Path(pts);
    const cityS = L.dist(cx - 206, cz).s;
    const pw = pts.map((p, i) => {
      const s = L.l[i] - cityS;
      return s < 0 ? lerp(9.5, 6, sat(-s / 2600)) : lerp(9.5, 24, sat(s / Math.max(800, L.len - cityS)));
    });
    this.river = { pts, w: pw, path: L };
    this.buildRiverGrid();
  }

  /** Сетка расстояний до реки: грубая для долины, списки отрезков для русла. */
  buildRiverGrid() {
    const { pts } = this.river;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const pad = 1200, st = 60;
    x0 -= pad; z0 -= pad; x1 += pad; z1 += pad;
    const nx = Math.ceil((x1 - x0) / st) + 1, nz = Math.ceil((z1 - z0) / st) + 1;
    const g = new Float32Array(nx * nz).fill(1e6);
    // расстояние до прореженных точек русла — точности для долины хватает
    const R = Math.ceil(pad / st);
    for (let k = 0; k < pts.length; k += 3) {
      const p = pts[k], ci = Math.round((p[0] - x0) / st), cj = Math.round((p[1] - z0) / st);
      for (let j = Math.max(0, cj - R); j <= Math.min(nz - 1, cj + R); j++) {
        for (let i = Math.max(0, ci - R); i <= Math.min(nx - 1, ci + R); i++) {
          const dx = x0 + i * st - p[0], dz = z0 + j * st - p[1], d = dx * dx + dz * dz;
          if (d < g[j * nx + i]) g[j * nx + i] = d;
        }
      }
    }
    for (let i = 0; i < g.length; i++) g[i] = Math.sqrt(g[i]);
    this.river.grid = { x0, z0, st, nx, nz, g };
    // точные отрезки по ячейкам 48 м
    const cell = 48, map = new Map();
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], pad2 = 70;
      const i0 = Math.floor((Math.min(a[0], b[0]) - pad2) / cell), i1 = Math.floor((Math.max(a[0], b[0]) + pad2) / cell);
      const j0 = Math.floor((Math.min(a[1], b[1]) - pad2) / cell), j1 = Math.floor((Math.max(a[1], b[1]) + pad2) / cell);
      for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) {
        const k = ii * 73856093 ^ j * 19349663;
        let l = map.get(k); if (!l) map.set(k, l = []);
        l.push(i);
      }
    }
    this.river.cell = cell; this.river.map = map;
  }

  /** Грубое расстояние до реки (для долины), до ~1200 м */
  riverFar(x, z) {
    const { x0, z0, st, nx, nz, g } = this.river.grid;
    const fx = (x - x0) / st, fz = (z - z0) / st;
    if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= nz - 1) return 1e5;
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * nx + i;
    return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + nx] * (1 - u) + g[k + nx + 1] * u) * v;
  }
  /** Точное расстояние до кромки воды: отрицательное — в русле. */
  riverEdge(x, z) {
    const r = this.river, c = r.cell;
    let best = 1e6;
    const l = r.map.get(Math.floor(x / c) * 73856093 ^ Math.floor(z / c) * 19349663);
    if (l) {
      const o = { t: 0, x: 0, z: 0 };
      for (const i of l) {
        const a = r.pts[i - 1], b = r.pts[i];
        const d = Math.sqrt(segDist2(x, z, a[0], a[1], b[0], b[1], o)) - lerp(r.w[i - 1], r.w[i], o.t);
        if (d < best) best = d;
      }
    }
    const lk = this.lake;
    const dl = Math.hypot(x - lk.x, z - lk.z);
    if (dl < lk.r + 90) {
      const wob = 26 * this.nMisc.n(x * 0.011, z * 0.011);
      best = Math.min(best, dl - lk.r + wob);
    }
    if (this.sites) for (let i = 1; i < 5; i++) { const s = this.sites[i]; if (s.water && Math.abs(x - s.x) < 420 && Math.abs(z - s.z) < 420) best = Math.min(best, s.water(x - s.x, z - s.z)); }
    return best;
  }

  /** Просёлочные дороги от ворот к интересным местам округи. */
  planRoads(rng) {
    const { x: cx, z: cz } = this.home;
    const places = this.places = [];
    const add = (id, name, x, z, r, extra = {}) => { const p = { id, name, x, z, r, ...extra }; places.push(p); return p; };
    const road = (pts, w = 2.6) => {
      // слегка извилистая линия по опорным точкам
      const out = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.round(L / 70));
        for (let k = 1; k <= n; k++) {
          const t = k / n, off = k === n ? 0 : this.nMisc.n(a[0] * 0.01 + k * 0.77, b[1] * 0.01 + i) * Math.min(22, L * 0.12);
          out.push([lerp(a[0], b[0], t) - (b[1] - a[1]) / L * off, lerp(a[1], b[1], t) + (b[0] - a[0]) / L * off]);
        }
      }
      const sp = spline(out, 6);
      this.roads.push({ pts: sp, w });
      return sp;
    };
    // окрестности столицы (координаты относительно центра)
    const sx = cx + 118, sz = cz + 214;
    add('lists', 'Ристалище', sx, sz, 58, { rot: 0 });
    const mill = add('mill', 'Ветряная мельница', cx - 62 + rng.range(-12, 12), cz + 338, 22);
    const farmE = add('farm', 'Хутор у дубов', cx + 292, cz + 96 + rng.range(-20, 20), 34);
    const farmW = add('farm', 'Заречная ферма', cx - 332, cz + 86 + rng.range(-16, 16), 34);
    // дальние места
    const far = (ang, dist) => [cx + Math.cos(ang) * dist, cz + Math.sin(ang) * dist];
    const spot = (ang, dist, ok) => {
      for (let k = 0; k < 40; k++) {
        const p = far(ang + rng.range(-0.25, 0.25) * (1 + k * 0.05), dist * rng.range(0.85, 1.15));
        if (ok(p[0], p[1])) return p;
      }
      return null;
    };
    const dry = (x, z) => this.land(x, z) > 0.08 && this.riverEdge(x, z) > 60 && this.slopeN(x, z) < 0.3;
    const ruin = spot(0.35, 780, dry);
    if (ruin) add('ruin', 'Руины дозорной башни', ruin[0], ruin[1], 26);
    const stones = spot(2.5, 820, dry);
    if (stones) add('stones', 'Каменный круг', stones[0], stones[1], 22);
    const chapel = spot(1.35, 900, dry);
    if (chapel) add('chapel', 'Заброшенная часовня', chapel[0], chapel[1], 22);
    const lodge = spot(-0.35, 1050, dry);
    if (lodge) add('camp', 'Стоянка у леса', lodge[0], lodge[1], 18);
    // выравниваем землю под каждым местом
    for (const p of places) {
      const l = [];
      for (let k = 0; k < 9; k++) l.push(this.shaped(p.x + Math.cos(k * 0.7) * p.r * 0.5 * (k > 0), p.z + Math.sin(k * 0.7) * p.r * 0.5 * (k > 0)));
      p.y0 = Math.max(2.2, l.reduce((a, b) => a + b, 0) / l.length);
    }
    for (const p of places) p.y = p.id === 'lists' ? this.home.base - 0.6 : p.y0;
    // дороги
    const S = [cx, cz + 152], E = [cx + 152, cz + 8], Wg = [cx - 152, cz + 6];
    const s1 = [cx + 6, cz + 196];
    road([S, s1, [cx - 20, cz + 262], [mill.x + 14, mill.z - 8], [mill.x + 7, mill.z + 1]], 2.8);
    road([s1, [cx + 40, cz + 212], [sx - 50, sz]], 2.6);
    road([E, [cx + 200, cz + 14], [farmE.x - 34, farmE.z - 30], [farmE.x - 6, farmE.z - 17]], 2.8);
    road([Wg, [cx - 181, cz + 6], [cx - 234, cz + 6], [cx - 272, cz + 22], [farmW.x + 24, farmW.z - 28], [farmW.x + 4, farmW.z - 17]], 2.8);
    if (chapel) road([[mill.x + 14, mill.z - 8], [mill.x + 40, mill.z + 120], [chapel[0], chapel[1] - 14]], 2.2);
    if (ruin) road([[farmE.x - 34, farmE.z - 30], [farmE.x + 70, farmE.z - 20], [ruin[0] - 16, ruin[1] - 6]], 2.1);
    if (stones) road([[farmW.x + 24, farmW.z - 28], [farmW.x - 90, farmW.z + 30], [stones[0] + 15, stones[1] - 5]], 2.0);
    if (lodge) road([[cx + 200, cz + 14], [cx + 330, cz - 120], [lodge[0] - 11, lodge[1] + 5]], 2.0);
    // откуда уходят большие дороги к другим королевствам
    this.homeRoads = { n: lodge ? [cx + 330, cz - 120] : [cx + 262, cz - 60], e: ruin ? [farmE.x + 70, farmE.z - 20] : [cx + 300, cz + 20], s: chapel ? [mill.x + 40, mill.z + 120] : [mill.x + 20, mill.z + 40], w: stones ? [farmW.x - 90, farmW.z + 30] : [farmW.x - 60, farmW.z - 40] };
    // маяк на ближайшем берегу
    let lh = null;
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * TAU;
      for (let d = 1500; d < 9500; d += 90) {
        const p = far(a, d);
        if (this.land(p[0], p[1]) < 0.012) { if (!lh || d < lh.d) lh = { d, p: far(a, d - 60), a }; break; }
      }
    }
    if (lh) { const p = add('light', 'Старый маяк', lh.p[0], lh.p[1], 20, { rot: lh.a }); p.y = Math.max(5, this.shaped(p.x, p.z)); }
    // поля вокруг ферм и мельницы: прямоугольники {x,z,hx,hz,r,type}
    const F = (x, z, hx, hz, r, type) => this.fields.push({ x, z, hx, hz, r, c: Math.cos(r), s: Math.sin(r), type });
    F(farmE.x + 10, farmE.z + 52, 30, 21, 0.06, 'wheat'); F(farmE.x + 62, farmE.z + 6, 19, 24, 0.06, 'cabbage');
    F(farmE.x - 52, farmE.z + 22, 20, 26, 0.1, 'plow'); F(farmE.x + 52, farmE.z - 62, 26, 18, -0.08, 'wheat');
    F(farmW.x - 14, farmW.z + 50, 30, 19, -0.05, 'wheat'); F(farmW.x - 56, farmW.z - 4, 18, 25, -0.05, 'plow');
    F(farmW.x + 46, farmW.z + 30, 15, 24, 0.04, 'cabbage');
    F(mill.x - 58, mill.z - 2, 26, 32, 0.12, 'wheat'); F(mill.x + 62, mill.z + 26, 24, 24, -0.1, 'wheat');
    this.buildRoadGrid();
  }

  slopeN(x, z) {
    const e = 14;
    return Math.hypot(this.natural(x + e, z) - this.natural(x - e, z), this.natural(x, z + e) - this.natural(x, z - e)) / (2 * e);
  }

  /** Высоты дороги с уклоном не круче 11,5 %; концы остаются на своей высоте. */
  graded(P, h, s = 0.115) {
    const n = P.length, L = P.map((p, i) => (i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0)), a = h.slice(), b = h.slice(), y = new Array(n); for (let i = 1; i < n; i++) { a[i] = Math.max(a[i], a[i - 1] - L[i] * s); b[i] = Math.min(b[i], b[i - 1] + L[i] * s); } for (let i = n - 2; i >= 0; i--) { a[i] = Math.max(a[i], a[i + 1] - L[i + 1] * s); b[i] = Math.min(b[i], b[i + 1] + L[i + 1] * s); }
let len = 0; const S = L.map((l) => (len += l)); for (let i = 0; i < n; i++) { const p = S[i] * s, q = (len - S[i]) * s; y[i] = clamp((a[i] + b[i]) / 2, Math.max(h[0] - p, h[n - 1] - q), Math.min(h[0] + p, h[n - 1] + q)); } return y;
  }

  buildRoadGrid(from = 0) {
    const cell = 32, map = from ? this.roadMap : (this.roadMap = new Map());
    this.roadCell = cell;
    this.roads.forEach((r, ri) => {
      if (ri < from) return;
      // высота дороги: сглаженный профиль рельефа, чтобы не было кочек
      r.y = r.y0 || r.pts.map((p) => this.shaped(p[0], p[1]));
      for (let k = 0; k < 6; k++) {
        const y = r.y.slice();
        for (let i = 1; i < y.length - 1; i++) r.y[i] = (y[i - 1] + y[i] * 2 + y[i + 1]) / 4;
      }
      // дорога, отходящая от другой, начинается на её высоте; уклон не круче 13 %
      const n = r.y.length, pin = [false, false], o = { t: 0, x: 0, z: 0 };
      for (const e of [0, 1]) { const p = r.pts[e ? n - 1 : 0]; let bd = 9; for (let j = 0; j < ri; j++) { const q = this.roads[j]; for (let i = 1; i < q.pts.length; i++) { const d = segDist2(p[0], p[1], q.pts[i - 1][0], q.pts[i - 1][1], q.pts[i][0], q.pts[i][1], o); if (d < bd) { bd = d; r.y[e ? n - 1 : 0] = lerp(q.y[i - 1], q.y[i], o.t); pin[e] = true; } } } }
      if (Math.hypot(r.pts[0][0] - this.home.x, r.pts[0][1] - this.home.z) < 200) pin[0] = true; if (r.way) pin[1] = true;
      if (r.way) { // длинная дорога: полусумма верхней и нижней огибающих даёт ровный уклон без перебора
        r.y = this.graded(r.pts, r.y);
      } else for (let k = 0; k < 160; k++) { let w = 0; for (let i = 1; i < n; i++) { const L = Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]) * 0.13, d = r.y[i] - r.y[i - 1], v = Math.abs(d) - L; if (v <= 0) continue; w = Math.max(w, v); const a = i === 1 && pin[0] ? 0 : i === n - 1 && pin[1] ? 1 : 0.5, q = Math.sign(d) * v; r.y[i - 1] += q * a; r.y[i] -= q * (1 - a); } if (w < 0.01) break; }
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i], pad = r.way ? 26 : 14;
        const i0 = Math.floor((Math.min(a[0], b[0]) - pad) / cell), i1 = Math.floor((Math.max(a[0], b[0]) + pad) / cell);
        const j0 = Math.floor((Math.min(a[1], b[1]) - pad) / cell), j1 = Math.floor((Math.max(a[1], b[1]) + pad) / cell);
        for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) {
          const k = ii * 73856093 ^ j * 19349663;
          let l = map.get(k); if (!l) map.set(k, l = []);
          l.push(ri, i);
        }
      }
    });
  }

  /** Расстояние до края ближайшей просёлочной дороги; высота полотна — в this.roadY. */
  roadEdge(x, z) {
    this.roadY = 0;
    if (!this.roadMap) return 1e6;
    const c = this.roadCell;
    const l = this.roadMap.get(Math.floor(x / c) * 73856093 ^ Math.floor(z / c) * 19349663);
    if (!l) return 1e6;
    let best = 1e6;
    const o = { t: 0, x: 0, z: 0 };
    for (let q = 0; q < l.length; q += 2) {
      const r = this.roads[l[q]], i = l[q + 1], a = r.pts[i - 1], b = r.pts[i];
      const d = Math.sqrt(segDist2(x, z, a[0], a[1], b[0], b[1], o)) - r.w;
      if (d < best) { best = d; this.roadY = lerp(r.y[i - 1], r.y[i], o.t); }
    }
    return best;
  }

  /** Земля внутри столицы: ровная, с подъёмом к замку и замковой горой. */
  cityGround(x, z) {
    const s = this.home, c = s.castle;
    const dx = x - s.x, dz = z - s.z;
    let h = s.base + 0.35 * this.nMisc.n(x * 0.021, z * 0.021) + 1.6 * smooth(10, -110, dz) - 0.9 * smooth(60, 190, dz);
    // к реке город чуть ниже
    h -= 1.3 * smooth(-105, -165, dx);
    // замковая гора: скруглённый прямоугольник
    const qx = Math.max(0, Math.abs(x - c.x) - c.hx), qz = Math.max(0, Math.abs(z - c.z) - c.hz);
    const d = Math.hypot(qx, qz) - c.r;
    if (d < 60) {
      const wob = 1.6 * this.nMisc.n(x * 0.09, z * 0.09);
      const t = 1 - smooth(0, 17, d + wob);
      h = lerp(h, c.y, t);
      // серпантин врезан в склон
      const rd = s.road;
      let bd = Infinity, by = 0;
      const o = { t: 0, x: 0, z: 0 };
      for (let i = 1; i < rd.length; i++) {
        const q = segDist2(x, z, rd[i - 1][0], rd[i - 1][1], rd[i][0], rd[i][1], o);
        if (q < bd) { bd = q; by = lerp(rd[i - 1][2], rd[i][2], o.t); }
      }
      h = lerp(by, h, smooth(2.6, 7.0, Math.sqrt(bd)));
    }
    return h;
  }

  /** Высота с долиной реки, руслом и городом, но без просёлков. */
  shaped(x, z) {
    let h = this.natural(x, z);
    const far = this.riverFar(x, z);
    if (far < 1150) {
      // широкая пойма: рельеф у реки прижат к земле
      const flat = 6.4 + (h - 24) * 0.05 + 1.2 * this.nHill.n(x * 0.006, z * 0.006);
      const k = smooth(110, 620, far);
      h = lerp(Math.min(h, flat), h, k);
    }
    const s = this.home;
    const dc = Math.hypot(x - s.x, z - s.z);
    if (dc < 760) h = lerp(dc < 360 ? lerp(this.cityGround(x, z), s.base - 0.4, smooth(215, 355, dc)) : s.base - 0.4, h, smooth(200, 760, dc)); // городской холм сходит на нет без ступеньки
    if (this.valleys) h = this.inValley(x, z, h);
    if (this.sites) for (let i = 1; i < 5; i++) { const q = this.sites[i]; if (Math.abs(x - q.x) < q.R1 && Math.abs(z - q.z) < q.R1) { h = shapeLand(this, q, x, z, h); break; } }
    const pl = this.places;
    if (pl) for (let i = 0; i < pl.length; i++) {
      const p = pl[i];
      if (p.y === undefined) continue;
      const dx = x - p.x, dz = z - p.z, d2 = dx * dx + dz * dz, R = p.r * 1.9;
      if (d2 < R * R) h = lerp(p.y, h, smooth(p.r * 0.8, R, Math.sqrt(d2)));
    }
    if (this.wildGrid) h = levelWild(this, x, z, h);
    if (far < 260 || Math.hypot(x - this.lake.x, z - this.lake.z) < this.lake.r + 90) {
      const e = this.riverEdge(x, z);
      if (e < 60) {
        const bank = e < 0 ? Math.max(-2.6, e * 0.42) : e * (0.36 + e * 0.012);
        h = Math.min(h, bank + (e > 0 ? 0.02 : 0));
      }
    }
    return h;
  }

  /** Итоговая высота рельефа. */
  height(x, z) {
    let h = this.shaped(x, z);
    const e = this.roadEdge(x, z), sh = e < 26 ? 6 + Math.min(18, Math.max(0, Math.abs(h - this.roadY) - 1.5) * 1.4) : 6; // глубокая выемка — шире откосы
    if (e < sh) {
      // у реки дорогу несёт мост: насыпь не доходит до берега и не засыпает пролёты
      const k = this.riverFar(x, z) < 60 ? smooth(7, 13, this.riverEdge(x, z)) : 1;
      if (h > 0.6 && k > 0) h = lerp(h, lerp(this.roadY - 0.04, h, smooth(0.2, sh, e)), k);
    }
    return h;
  }

  /** Высота узла сетки (кэшируется). */
  node(i, j) {
    const k = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) & (this.cN - 1);
    if (this.cX[k] === i && this.cZ[k] === j) return this.cH[k];
    const h = this.height(i * CELL, j * CELL);
    this.cX[k] = i; this.cZ[k] = j; this.cH[k] = h;
    return this.cH[k];
  }

  /** Высота поверхности ровно так, как её рисует ближний рельеф (треугольники 2 м). */
  ground(x, z) {
    for (const h of this.holes) if (z > h.z0 && z < h.z1 && x > h.x0 && x < h.x1) return h.y - 4;
    const fx = x / CELL, fz = z / CELL;
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a = this.node(i, j), b = this.node(i + 1, j), c = this.node(i, j + 1), d = this.node(i + 1, j + 1);
    if ((i + j) & 1) { // диагональ a–d
      return u > v ? a + u * (b - a) + v * (d - b) : a + v * (c - a) + u * (d - c);
    }
    return u + v < 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
  }
  slope(x, z, e = 1.5) {
    return Math.hypot(this.ground(x + e, z) - this.ground(x - e, z), this.ground(x, z + e) - this.ground(x, z - e)) / (2 * e);
  }

  // ---------- поля, леса, цвет земли ----------
  fieldAt(x, z) {
    for (const f of this.fields) {
      const dx = x - f.x, dz = z - f.z;
      if (Math.abs(dx * f.c - dz * f.s) < f.hx && Math.abs(dx * f.s + dz * f.c) < f.hz) return f;
    }
    return null;
  }
  /** Утоптанные площадки у построек за стенами: вид в patchK.kind, возвращает силу 0..1. */
  patchAt(x, z) {
    let best = 0; for (const p of this.patches) {
      const dx = x - p.x, dz = z - p.z, R = p.hx + p.hz + p.soft; if (dx > R || dx < -R || dz > R || dz < -R) continue;
      const c = Math.cos(p.r), s = Math.sin(p.r), u = Math.max(0, Math.abs(dx * c - dz * s) - p.hx), v = Math.max(0, Math.abs(dx * s + dz * c) - p.hz), k = 1 - smooth(0, p.soft, Math.hypot(u, v)); if (k > best) { best = k; this.patchKind = p.kind; }
    }
    return best;
  }
  placeAt(x, z, pad = 0) {
    for (const p of this.places) if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return p;
    return wildAt(this, x, z, pad);
  }

  /** Плотность леса 0..1 (без учёта города, дорог, воды). */
  forest(x, z) {
    this.weights(x, z);
    let f = 0;
    for (let i = 0; i < 5; i++) f += W[i] * REALMS[i].forest;
    const n = this.nMisc.fbm(x * 0.0026 + 5, z * 0.0026 - 8, 3) * 0.5 + 0.5;
    return smooth(1 - f - 0.14, 1 - f + 0.2, n);
  }
  climate(x, z, out) {
    this.weights(x, z);
    let t = 0, m = 0;
    for (let i = 0; i < 5; i++) { t += W[i] * REALMS[i].temp; m += W[i] * REALMS[i].moist; }
    out.temp = t; out.moist = m; out.w = W;
    return out;
  }
}

export { hashInt, hash01 };
