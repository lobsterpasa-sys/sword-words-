import * as THREE from 'three';
import { hashInt } from '../core/rng.js';

// Рисованные бесшовные текстуры материалов. Всё создаётся кодом при запуске,
// ничего не скачивается. Каналы: RG — нормаль, B — яркость (0.5 = без изменений), A — глубина щелей.

/** Номер слоя для каждого материала и размер одной плитки в метрах. */
export const LAYER = {
  plain: 0, plaster: 1, planks: 2, beam: 3, ashlar: 4, rubble: 5, tile: 6, slate: 7, thatch: 8,
  cobble: 9, dirt: 10, grass: 11, fabric: 12, metal: 13, brick: 14, bark: 15, flag: 16, leaf: 17,
  logs: 18, shingle: 19, adobe: 20, mosaic: 21, marble: 22, rock: 23,
};
export const LAYER_SIZE = [3, 3.2, 1.3, 0.9, 2.0, 1.8, 1.7, 1.6, 1.5, 1.9, 3.4, 3.0, 0.7, 1.2, 1.1, 1.2, 2.4, 1.2, 1.5, 1.5, 3.4, 1.0, 3.6, 3.8];
export const LAYERS = 24;

const h01 = (a, b, c) => hashInt(a, b, c) / 4294967296;
const mod = (a, n) => ((a % n) + n) % n;
const sm = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

/** Бесшовный шум значений с периодом p. */
function vnoise(x, y, p, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const x0 = mod(xi, p), x1 = mod(xi + 1, p), y0 = mod(yi, p), y1 = mod(yi + 1, p);
  const a = h01(x0, y0, s), b = h01(x1, y0, s), c = h01(x0, y1, s), d = h01(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** То же с разными периодами по осям: длинные волокна без шва. */
function vnoise2(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), x0 = mod(xi, px), x1 = mod(xi + 1, px), y0 = mod(yi, py), y1 = mod(yi + 1, py), a = h01(x0, y0, s), b = h01(x1, y0, s), c = h01(x0, y1, s), d = h01(x1, y1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(u, v, p, oct, s) {
  let a = 0.5, r = 0, t = 0;
  for (let i = 0; i < oct; i++) { r += a * vnoise(u * p, v * p, p, s + i * 17); t += a; a *= 0.5; p *= 2; }
  return r / t;
}
/** Ячейки Вороного с дрожанием, бесшовно. Возвращает [d1, d2-d1, id]. */
const V = [0, 0, 0];
function voronoi(u, v, nx, ny, s, jit = 0.85) {
  const x = u * nx, y = v * ny, xi = Math.floor(x), yi = Math.floor(y);
  let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = mod(xi + i, nx), cy = mod(yi + j, ny);
    const px = xi + i + 0.5 + (h01(cx, cy, s) - 0.5) * jit, py = yi + j + 0.5 + (h01(cx, cy, s + 1) - 0.5) * jit;
    const dx = px - x, dy = py - y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < d1) { d2 = d1; d1 = d; id = cx * 131 + cy; } else if (d < d2) d2 = d;
  }
  V[0] = d1; V[1] = d2 - d1; V[2] = id;
  return V;
}

// Каждая функция: (u, v) → в out[0] высота 0..1, в out[1] яркость около 1
const DRAW = [
  // plain — едва заметная живость поверхности
  (u, v, o) => { const n = fbm(u, v, 6, 3, 1); o[0] = n * 0.12; o[1] = 0.95 + n * 0.1; },
  // plaster — штукатурка: мягкие пятна, редкие трещины и потёки
  (u, v, o) => {
    const n = fbm(u, v, 4, 5, 11), n2 = fbm(u, v, 24, 2, 31);
    const c = voronoi(u + (n - 0.5) * 0.06, v + (n2 - 0.5) * 0.02, 4, 4, 41, 0.95);
    const crack = (1 - sm(0.0, 0.022, c[1])) * sm(0.52, 0.66, fbm(u, v, 3, 2, 77));
    o[0] = 0.5 + n * 0.22 + n2 * 0.1 - crack * 0.25;
    o[1] = 0.9 + n * 0.16 + (n2 - 0.5) * 0.07 - crack * 0.22;
  },
  // planks — доски вдоль V, шесть в плитке
  (u, v, o) => {
    const N = 6, x = u * N, k = Math.floor(x), f = x - k;
    const off = h01(k, 3, 5), g = fbm(u * 1.0, v * 0.12 + off, 48, 2, 60 + k), kn = fbm(u, v, 5, 2, 9 + k);
    const edge = sm(0, 0.07, f) * sm(0, 0.07, 1 - f);
    const joint = Math.abs(mod(v + off, 1) - 0.5) < 0.006 ? 0.35 : 1;
    o[0] = edge * joint * (0.72 + g * 0.22 + kn * 0.06);
    o[1] = (0.82 + 0.26 * h01(k, 7, 2)) * (0.86 + g * 0.24) * (0.5 + 0.5 * edge * joint);
  },
  // beam — тёсаный брус, волокно вдоль V
  (u, v, o) => {
    const g = vnoise(u * 26 + fbm(u, v, 3, 2, 8) * 5, v * 3, 26, 71) * 0.6 + vnoise(u * 64, v * 5, 64, 72) * 0.4;
    const c = sm(0.8, 0.95, vnoise(u * 11, v * 2, 11, 90));
    o[0] = 0.55 + g * 0.35 - c * 0.35; o[1] = 0.84 + g * 0.28 - c * 0.25;
  },
  // ashlar — тёсаный камень рядами
  (u, v, o) => {
    const R = 5, y = v * R, r = Math.floor(y), fy = y - r;
    const C = 3, sh = r % 2 ? 0.5 : 0, jr = (h01(r, 1, 6) - 0.5) * 0.2;
    const x = u * C + sh + jr, c = Math.floor(x), fx = x - c, id = mod(c, C);
    const n = fbm(u, v, 12, 3, 21), e = 0.035, ex = 0.022;
    const wob = (n - 0.5) * 0.03;
    const m = sm(0, e, fy + wob) * sm(0, e, 1 - fy + wob) * sm(0, ex, fx + wob) * sm(0, ex, 1 - fx + wob);
    const tone = h01(id, r, 12);
    o[0] = m * (0.7 + n * 0.3) + tone * 0.08 * m; o[1] = (0.8 + tone * 0.28 + (n - 0.5) * 0.18) * (0.66 + 0.34 * m);
  },
  // rubble — бутовый камень на растворе
  (u, v, o) => {
    const n = fbm(u, v, 16, 3, 33);
    const c = voronoi(u + (n - 0.5) * 0.02, v + (n - 0.5) * 0.02, 6, 9, 51, 0.8);
    const m = sm(0.03, 0.2, c[1]), t = h01(c[2], 4, 4);
    o[0] = m * (0.75 + 0.25 * n) ; o[1] = (0.74 + t * 0.4 + (n - 0.5) * 0.2) * (0.6 + 0.4 * m);
  },
  // tile — черепица «бобровый хвост»
  (u, v, o) => {
    const R = 7, C = 7; let y = v * R, r = Math.floor(y), fy = y - r;
    let best = 0, tone = 1, h = 0;
    // верхний ряд накрывает нижний полукруглым краем
    for (let k = 1; k >= 0; k--) {
      const rr = r + k, x = u * C + (mod(rr, 2) ? 0.5 : 0), c = Math.floor(x), fx = x - c - 0.5;
      const lip = 0.62 + 0.36 * Math.sqrt(Math.max(0, 1 - fx * fx * 4)); // насколько плитка спускается
      const yy = fy - k + 1; // 0..1 внутри плитки этого ряда (сверху вниз)
      const inside = k === 1 ? fy > 1 - lip * 0.42 : true;
      if (inside) {
        const id = mod(c, C), t = h01(id, mod(rr, R), 23);
        const side = sm(0, 0.06, 0.5 - Math.abs(fx));
        const lower = k === 1 ? 1 - sm(0, 0.12, (fy - (1 - lip * 0.42))) * 0.0 : 1;
        best = (0.45 + 0.35 * (k === 1 ? 1 : 1 - fy * 0.55)) * side * lower + t * 0.08;
        tone = (0.76 + t * 0.42) * (0.78 + 0.22 * side) * (k === 1 ? 1 : 0.74 + 0.26 * sm(1 - lip * 0.42, 0.25, fy));
        h = yy;
      }
      if (k === 1 && inside) break;
    }
    void h;
    const n = fbm(u, v, 20, 2, 44);
    o[0] = best; o[1] = tone * (0.92 + n * 0.16);
  },
  // slate — сланцевые плитки
  (u, v, o) => {
    const R = 8, C = 6, y = v * R, r = Math.floor(y), fy = y - r;
    const x = u * C + (r % 2 ? 0.5 : 0), c = Math.floor(x), fx = x - c, id = mod(c, C);
    const t = h01(id, r, 32), n = fbm(u, v, 24, 2, 61);
    const side = sm(0, 0.05, fx) * sm(0, 0.05, 1 - fx), low = sm(0, 0.1, fy);
    o[0] = (0.35 + 0.5 * (1 - fy)) * side * (0.4 + 0.6 * low) + t * 0.12; o[1] = (0.78 + t * 0.36 + (n - 0.5) * 0.14) * (0.62 + 0.38 * side * low);
  },
  // thatch — солома
  (u, v, o) => {
    const g = vnoise(u * 72, v * 6, 72, 81) * 0.6 + vnoise(u * 128, v * 14, 128, 82) * 0.4;
    const s = mod(v * 3 + fbm(u, v, 8, 2, 83) * 0.22, 1);
    o[0] = 0.3 + g * 0.4 + s * 0.25; o[1] = (0.7 + g * 0.42) * (0.82 + 0.24 * s);
  },
  // cobble — булыжная мостовая
  (u, v, o) => {
    const n = fbm(u, v, 24, 2, 91), c = voronoi(u, v, 9, 9, 101, 0.62);
    const m = sm(0.02, 0.24, c[1]), t = h01(c[2], 6, 8), dome = 1 - sm(0.1, 0.62, c[0]) * 0.45;
    o[0] = m * dome * 0.9; o[1] = (0.76 + t * 0.36 + (n - 0.5) * 0.12) * (0.52 + 0.48 * m);
  },
  // dirt — утоптанная земля с камешками
  (u, v, o) => {
    const n = fbm(u, v, 6, 5, 111), c = voronoi(u, v, 14, 14, 121, 1), t = h01(c[2], 5, 5);
    const peb = t > 0.72 ? 1 - sm(0.12, 0.3, c[0]) : 0;
    o[0] = n * 0.55 + peb * 0.3; o[1] = 0.84 + n * 0.26 + peb * 0.12;
  },
  // grass — короткая трава сверху
  (u, v, o) => {
    const n = fbm(u, v, 8, 3, 131), g = vnoise(u * 60 + n * 9, v * 26, 60, 132) * 0.5 + vnoise(u * 28, v * 64 + n * 9, 64, 133) * 0.5;
    o[0] = g * 0.5 + n * 0.3; o[1] = 0.8 + g * 0.24 + (n - 0.5) * 0.26;
  },
  // fabric — ткань
  (u, v, o) => {
    const a = Math.sin(u * Math.PI * 2 * 24), b = Math.sin(v * Math.PI * 2 * 24), n = fbm(u, v, 5, 3, 141);
    o[0] = 0.5 + (a * b > 0 ? a : b) * 0.12 + n * 0.3; o[1] = 0.88 + n * 0.2 + (a * b > 0 ? 0.03 : -0.03);
  },
  // metal — кованый металл
  (u, v, o) => {
    const c = voronoi(u, v, 8, 8, 151, 1), n = fbm(u, v, 14, 3, 152);
    o[0] = 0.4 + sm(0, 0.7, c[0]) * 0.3 + n * 0.1; o[1] = 0.84 + n * 0.3;
  },
  // brick — кирпич
  (u, v, o) => {
    const R = 9, C = 4, y = v * R, r = Math.floor(y), fy = y - r, x = u * C + (r % 2 ? 0.5 : 0), c = Math.floor(x), fx = x - c;
    const t = h01(mod(c, C), r, 42), n = fbm(u, v, 24, 2, 161);
    const m = sm(0, 0.1, fy) * sm(0, 0.1, 1 - fy) * sm(0, 0.045, fx) * sm(0, 0.045, 1 - fx);
    o[0] = m * (0.75 + n * 0.25); o[1] = (0.76 + t * 0.38) * (0.68 + 0.32 * m) + (n - 0.5) * 0.1 + (1 - m) * 0.12;
  },
  // bark — кора
  (u, v, o) => {
    const w = fbm(u, v, 4, 2, 171) * 0.16;
    const c = voronoi(u + w, v * 0.5 + w, 9, 3, 172, 1), g = vnoise(u * 40, v * 6, 40, 173);
    const m = sm(0, 0.35, c[1]);
    o[0] = m * 0.7 + g * 0.2; o[1] = (0.7 + 0.35 * m) * (0.88 + g * 0.24);
  },
  // flag — каменные плиты пола
  (u, v, o) => {
    const R = 4, y = v * R, r = Math.floor(y), fy = y - r;
    const x = u * 3 + h01(r, 8, 8), c = Math.floor(x), fx = x - c, t = h01(mod(c, 3), r, 52), n = fbm(u, v, 10, 4, 181);
    const wob = (n - 0.5) * 0.03, m = sm(0, 0.03, fy + wob) * sm(0, 0.03, 1 - fy + wob) * sm(0, 0.022, fx + wob) * sm(0, 0.022, 1 - fx + wob);
    o[0] = m * (0.8 + n * 0.2); o[1] = (0.82 + t * 0.26 + (n - 0.5) * 0.16) * (0.62 + 0.38 * m);
  },
  // leaf — листва
  (u, v, o) => {
    const c = voronoi(u, v, 12, 12, 191, 1), t = h01(c[2], 9, 3);
    o[0] = (1 - sm(0, 0.6, c[0])) * 0.8; o[1] = 0.74 + t * 0.34 + (1 - sm(0, 0.6, c[0])) * 0.14;
  },
  // logs — круглые брёвна вдоль U, пять рядов, между ними мох
  (u, v, o) => {
    const R = 5, y = v * R, r = Math.floor(y), f = (y - r) * 2 - 1, g = vnoise2(u * 5, v * 58 + fbm(u, v, 4, 2, 301) * 3, 5, 58, 302), k = vnoise2(u * 9 + r * 3.7, v * 5, 9, 5, 303);
    const round = Math.sqrt(Math.max(0, 1 - f * f)), t = h01(r, 6, 14), knot = sm(0.86, 0.96, k) * sm(0.35, 0.8, round);
    o[0] = round * 0.86 + g * 0.09 - knot * 0.1; o[1] = (0.8 + t * 0.26) * (0.42 + 0.58 * sm(0.12, 0.62, round)) * (0.88 + g * 0.24) - knot * 0.22;
  },
  // shingle — колотая дранка с неровным краем
  (u, v, o) => {
    const R = 6, C = 10; let y = v * R, r = Math.floor(y), fy = y - r; const at = (rr) => { const x = u * C + h01(mod(rr, R), 3, 71) * 0.9, c = Math.floor(x); return [mod(c, C), x - c]; };
    let q = at(r), low = 0.1 * h01(q[0], r, 72), up = false; if (fy < low) { q = at(r - 1); up = true; } // короткая плашка открывает нижний ряд
    const t = h01(q[0], mod(up ? r - 1 : r, R), 73), side = sm(0, 0.07, q[1]) * sm(0, 0.07, 1 - q[1]), g = vnoise2(u * 90, v * 7, 90, 7, 74), e = up ? 0.35 : sm(low, low + 0.07, fy);
    o[0] = ((up ? 0.2 : 0.42 + 0.42 * (1 - fy)) * side) * (0.45 + 0.55 * e) + g * 0.12; o[1] = (0.68 + t * 0.52) * (0.86 + g * 0.24) * (0.55 + 0.45 * side) * (0.6 + 0.4 * e);
  },
  // adobe — глина с соломой, заглаженная рукой
  (u, v, o) => {
    const n = fbm(u, v, 3, 4, 311), m = fbm(u + n * 0.08, v, 7, 3, 312), s = vnoise2(u * 46 + n * 14, v * 90, 46, 90, 313), c = voronoi(u + (n - 0.5) * 0.08, v, 5, 5, 314, 1), crack = (1 - sm(0, 0.018, c[1])) * sm(0.55, 0.68, fbm(u, v, 3, 2, 315));
    o[0] = 0.4 + m * 0.42 + (s > 0.82 ? 0.05 : 0) - crack * 0.2; o[1] = 0.86 + n * 0.2 + (m - 0.5) * 0.16 + (s > 0.86 ? 0.07 : 0) - crack * 0.2;
  },
  // mosaic — глазурованная плитка: восьмиконечные звёзды и кресты
  (u, v, o) => {
    const C = 4, x = u * C, y = v * C, i = Math.floor(x), j = Math.floor(y), a = x - i - 0.5, b = y - j - 0.5, d1 = Math.max(Math.abs(a), Math.abs(b)), d2 = (Math.abs(a) + Math.abs(b)) * 0.7071, st = Math.min(d1, d2), k = st - 0.36, line = sm(0.012, 0.035, Math.abs(k)) * sm(0.012, 0.035, Math.abs(st - 0.17)), t = h01(mod(i, C), mod(j, C), 321);
    const tone = st < 0.17 ? 1.75 : st < 0.36 ? 0.86 + t * 0.12 : 0.52 + 0.1 * h01(mod(Math.round(x), C), mod(Math.round(y), C), 322); o[0] = 0.4 + line * 0.35; o[1] = tone * (0.35 + 0.65 * line) + (1 - line) * 0.42;
  },
  // marble — полированный камень с тонкими жилами
  (u, v, o) => {
    const w = fbm(u, v, 3, 4, 331), a = Math.abs(fbm(u + w * 0.22, v + w * 0.16, 3, 4, 332) - 0.5), b = Math.abs(fbm(u - w * 0.12, v + w * 0.2, 5, 4, 333) - 0.5), vein = (1 - sm(0, 0.03, a)) * 0.75 + (1 - sm(0, 0.02, b)) * 0.4;
    o[0] = 0.5 - vein * 0.06; o[1] = 0.98 + (w - 0.5) * 0.12 - vein * 0.24;
  },
  // rock — дикий камень: сколы под разными углами, зерно и редкие трещины
  (u, v, o) => {
    const n = fbm(u, v, 3, 5, 341), w = fbm(u, v, 5, 3, 342), g = fbm(u, v, 40, 2, 343), x = u + (n - 0.5) * 0.3, y = v + (w - 0.5) * 0.3, c = voronoi(x, y, 2, 3, 344, 1), t = h01(c[2], 5, 8), a = t * 6.283, s = (Math.cos(a) * vnoise(u * 4, v * 4, 4, 345) + Math.sin(a) * vnoise(u * 4, v * 4, 4, 346)) * 0.42, e = 1 - sm(0, 0.03, c[1]), crack = e * sm(0.54, 0.68, w);
    o[0] = 0.36 + s + n * 0.36 + w * 0.16 + g * 0.08 - crack * 0.16; o[1] = 0.84 + (n - 0.5) * 0.34 + (t - 0.5) * 0.1 + g * 0.16 - crack * 0.26;
  },
];
// сила рельефа каждого слоя
const BUMP = [0.5, 1.0, 2.6, 1.3, 2.6, 3.4, 2.6, 2.2, 1.8, 3.6, 1.6, 1.6, 0.9, 1.0, 2.2, 2.6, 2.2, 1.6, 3.4, 2.6, 1.3, 1.2, 0.4, 2.4];

/** Создаёт массив текстур. onStep(доля) вызывается между слоями, чтобы не подвешивать экран загрузки. */
export async function makeDetailArray(size, aniso, onStep) {
  const S = size, data = new Uint8Array(S * S * 4 * LAYERS);
  const H = new Float32Array(S * S), A = new Float32Array(S * S), o = [0, 0];
  for (let l = 0; l < LAYERS; l++) {
    const f = DRAW[l];
    let mean = 0;
    for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
      f((x + 0.5) / S, (y + 0.5) / S, o);
      H[k] = o[0]; A[k] = o[1]; mean += o[1];
    }
    mean /= S * S;
    const b = BUMP[l] * (S / 256) * 2.2, base = l * S * S * 4;
    for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k++) {
      const xl = y * S + ((x + S - 1) % S), xr = y * S + ((x + 1) % S);
      const yu = ((y + S - 1) % S) * S + x, yd = ((y + 1) % S) * S + x;
      let nx = (H[xl] - H[xr]) * b, ny = (H[yu] - H[yd]) * b;
      const q = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      nx *= q; ny *= q;
      const p = base + k * 4;
      data[p] = 127.5 + nx * 127; data[p + 1] = 127.5 + ny * 127;
      data[p + 2] = Math.max(0, Math.min(255, (A[k] / mean) * 127.5));
      data[p + 3] = Math.max(0, Math.min(255, H[k] * 255));
    }
    if (onStep) await onStep((l + 1) / LAYERS);
  }
  const t = new THREE.DataArrayTexture(data, S, S, LAYERS);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/** Бесшовный шум 256×256: R, G, B, A — независимые поля для воды, облаков, травы, пятен. */
export function makeNoiseTex() {
  const S = 256, d = new Uint8Array(S * S * 4);
  for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k += 4) {
    const u = x / S, v = y / S;
    d[k] = fbm(u, v, 5, 5, 201) * 255;
    d[k + 1] = fbm(u, v, 9, 4, 211) * 255;
    d[k + 2] = fbm(u, v, 3, 6, 221) * 255;
    d[k + 3] = vnoise(u * 64, v * 64, 64, 231) * 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
