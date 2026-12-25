import { Geom, icosphere, mixc, tint } from '../engine/geom.js';
import { RNG } from '../core/rng.js';
import { TAU, lerp } from '../core/math.js';

// Низкополигональные растения и камни. Каждая функция строит модель нужной детализации:
// lod 0 — вблизи, 1 — средняя, 2 — силуэт для дальнего леса.
// aMat: x — слой текстуры, y — вид (0 дерево/камень, 1 листва, 2 цветы и плоды), z — податливость ветру, w — случайность.

const WOOD = 0, LEAF = 1, BLOOM = 2;

function leaf(g, color, sway, rnd = 0) { g.mat('leaf', color, { rnd }); g.em = LEAF; g.gl = sway; }
function wood(g, color, sway = 0) { g.mat('bark', color); g.em = WOOD; g.gl = sway; }
function bloom(g, color, sway) { g.mat('plain', color, { rnd: 128 }); g.em = BLOOM; g.gl = sway; }

/** Изогнутый ствол из нескольких сечений. pts: [x,y,z,r] */
function trunk(g, pts, n, color, sway0 = 0, sway1 = 40) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], s = g.n, H = pts[pts.length - 1][1];
    for (let k = 0; k <= n; k++) {
      const t = (k / n) * TAU, S = Math.sin(t), C = Math.cos(t);
      wood(g, color, lerp(sway0, sway1, a[1] / H));
      g.vert(a[0] + S * a[3], a[1], a[2] + C * a[3], S, 0.1, C, (k / n) * a[3] * 6.28, a[1], lerp(0.72, 1, Math.min(1, a[1] / 1.2)));
      wood(g, color, lerp(sway0, sway1, b[1] / H));
      g.vert(b[0] + S * b[3], b[1], b[2] + C * b[3], S, 0.1, C, (k / n) * a[3] * 6.28, b[1], Math.min(1, 0.72 + b[1] * 0.23));
    }
    for (let k = 0; k < n; k++) { const q = s + k * 2; g.tri3(q, q + 2, q + 3); g.tri3(q, q + 3, q + 1); }
  }
}
/** Ветка от a к b, сужается от r0 к r1. */
function limb(g, a, b, r0, r1, n, color, s0, s1) {
  const D = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...D), [x, y, z] = D.map((v) => v / L), h = Math.hypot(x, z) || 1, u = [z / h, 0, -x / h], v = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]], s = g.n;
  for (const e of [0, 1]) for (let k = 0; k <= n; k++) {
    const t = k / n * TAU, c = Math.cos(t), q = Math.sin(t), P = e ? b : a, r = e ? r1 : r0, N = [0, 1, 2].map((i) => u[i] * c + v[i] * q);
    wood(g, color, e ? s1 : s0); g.vert(P[0] + N[0] * r, P[1] + N[1] * r, P[2] + N[2] * r, N[0], N[1], N[2], k / n * r0 * 6.28, e * L, 0.92);
  }
  for (let k = 0; k < n; k++) { const q = s + k, w = q + n + 1; g.tri3(q, q + 1, w + 1); g.tri3(q, w + 1, w); }
}
/** Крона из клубов: [x,y,z,r,(ry)] с градиентом снизу вверх. */
function crown(g, balls, det, low, high, rng, sway = 90, jit = 0.09) {
  let y0 = Infinity, y1 = -Infinity;
  for (const b of balls) { y0 = Math.min(y0, b[1] - b[3]); y1 = Math.max(y1, b[1] + b[3]); }
  for (const b of balls) {
    const r = b[3], ry = b[4] || r * 0.86, k = (b[1] - y0) / (y1 - y0);
    leaf(g, mixc(low, high, k * 0.9), sway, rng.int(0, 255));
    g.blob(b[0], b[1], b[2], r, ry, r, det, jit, rng, { aoFn: (Y) => 0.5 + 0.5 * Math.min(1, Math.max(0, (Y * 0.5 + 0.5) * 0.6 + k * 0.62)) });
  }
}

/** Листва великанов: клубы L [x, y, z, rx, ry, k0, k1, подробность], смятые волнами. В складках между клубами темно, нормали тянутся от середины кроны yc. */
function foliage(g, L, lo, hi, r, yc, cut = 0) {
  L.forEach(([x, y, z, rx, ry, k0, k1, det], c) => {
    const I = icosphere(Math.max(0, det - cut)), n = I.v.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), q0 = new RNG(c * 131 + 7), W = [2.0, 3.6, 6.2].map((f, i) => [q0.range(-1, 1) * f, q0.range(-1, 1) * f, q0.range(-1, 1) * f, q0.next() * 6, [0.13, 0.1, 0.075][i]]);
    for (let i = 0; i < n; i++) { const X = I.v[i * 3], Y = I.v[i * 3 + 1], Z = I.v[i * 3 + 2]; let k = 1; for (const w of W) k += w[4] * Math.sin(w[0] * X + w[1] * Y + w[2] * Z + w[3]); P[i * 3] = x + X * rx * k; P[i * 3 + 1] = y + Y * ry * k * (Y < 0 ? 0.72 : 1); P[i * 3 + 2] = z + Z * rx * k; }
    for (let i = 0; i < I.f.length; i += 3) { const a = I.f[i] * 3, b = I.f[i + 1] * 3, e = I.f[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[e] - P[a], vy = P[e + 1] - P[a + 1], vz = P[e + 2] - P[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [a, b, e]) { N[q] += nx; N[q + 1] += ny; N[q + 2] += nz; } }
    const s = g.n, rnd = Math.floor(q0.next() * 255), tone = q0.range(-0.16, 0.16); for (let i = 0; i < n; i++) {
      const q = i * 3, px = P[q], py = P[q + 1], pz = P[q + 2], t = Math.min(1, Math.max(0, I.v[q + 1] * 0.5 + 0.5)); let ao = 0.5 + 0.5 * Math.min(1, t * 0.7 + lerp(k0, k1, 0.5) * 0.45); L.forEach((o, e) => { if (e === c) return; const d = Math.hypot((px - o[0]) / o[3], (py - o[1]) / o[4], (pz - o[2]) / o[3]) - 1, f = 1 - (d + 0.06) / 0.34; if (f > 0) ao *= 1 - 0.55 * Math.min(1, f); });
      let l = Math.hypot(N[q], N[q + 1], N[q + 2]) || 1, nx = N[q] / l, ny = N[q + 1] / l, nz = N[q + 2] / l; l = Math.hypot(px, (py - yc) * 1.2, pz) || 1; nx += px / l * 0.55; ny += (py - yc) * 1.2 / l * 0.55; nz += pz / l * 0.55; leaf(g, mixc(lo, hi, Math.min(1, Math.max(0, lerp(k0, k1, t) + tone))), 68, rnd); g.vert(px, py, pz, nx, ny, nz, px + pz * 0.5, py + pz * 0.6, Math.max(0.2, ao));
    }
    for (let i = 0; i < I.f.length; i += 3) g.tri3(s + I.f[i], s + I.f[i + 1], s + I.f[i + 2]);
  }); void r;
}
/** Венок клубов: n штук по кругу R на высоте y. */
const wreath = (L, r, n, R, y, rx, ry, dy, k0, k1, ph, det = 2, w = 0.2) => { for (let i = 0; i < n; i++) { const a = (i + ph) / n * TAU + r.range(-w, w), d = R * r.range(0.88, 1.1), q = r.range(0.84, 1.18); L.push([Math.sin(a) * d, y + r.range(-dy, dy), Math.cos(a) * d, rx * q, ry * q, k0, k1, det]); } };

export const SPECIES = {
  oak: { variants: 2, trunk: 0.38, h: 8.5, build(g, lod, v) {
    const r = new RNG(100 + v), bark = '#7a6350';
    const n = [8, 5, 4][lod];
    trunk(g, lod === 2 ? [[0, -0.4, 0, 0.42], [0.1, 3.6, 0, 0.26]] : [[0, -0.5, 0, 0.62], [0.02, 0.35, 0.02, 0.4], [0.12, 1.7, 0.05, 0.31], [0.05, 3.2, 0.1, 0.27], [0.1, 4.6, 0, 0.16]], n, bark);
    const B = [[0.1, 5.5, 0, 2.25, 1.75]], K = 6;
    for (let i = 0; i < K; i++) {
      const a = (i / K) * TAU + r.range(-0.3, 0.3), d = r.range(1.5, 2.1), y = 4.5 + r.range(-0.35, 0.9), R = r.range(1.25, 1.7);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (lod === 0) limb(g, [0.1, 2.5 + r.range(-0.4, 0.5), 0.05], [x * 0.75, y - 0.3, z * 0.75], 0.15, 0.06, 6, bark, 20, 40);
      if (lod < 2 || i % 2 === 0) B.push([x, y, z, lod === 2 ? R * 1.25 : R]);
    }
    if (lod < 2) B.push([0.5, 6.9, 0.3, 1.25], [-0.7, 6.7, -0.3, 1.1]);
    crown(g, B, [2, 1, 0][lod], '#4a6a2a', '#86a846', r);
  } },
  birch: { variants: 2, trunk: 0.17, h: 9.5, build(g, lod, v) {
    const r = new RNG(200 + v), lean = r.range(-0.4, 0.4);
    trunk(g, lod === 2 ? [[0, -0.3, 0, 0.2], [lean * 0.5, 5, 0, 0.1]] : [[0, -0.4, 0, 0.25], [0.03, 0.4, 0, 0.17], [lean * 0.3, 2.6, 0.05, 0.14], [lean * 0.7, 5, 0.1, 0.1], [lean, 7.6, 0, 0.05]], [7, 5, 3][lod], '#e4e0d4', 0, 90);
    if (lod === 0) { // тёмные чёрточки на бересте
      for (let i = 0; i < 9; i++) { const y = r.range(0.4, 4.4), a = r.range(0, TAU), x = lean * 0.3 * (y / 2.6), R = 0.17; wood(g, '#3c3833', 20); g.push().move(x, y, 0.03).rotY(a); g.box(-0.05, 0, R - 0.03, 0.05, 0.025, R + 0.004, 'z'); g.pop(); }
    }
    const B = [];
    for (let i = 0; i < (lod === 2 ? 2 : 6); i++) {
      const t = lod === 2 ? 0.25 + i * 0.5 : i / 5, y = lerp(3.4, 8.3, t), R = (lod === 2 ? 1.5 : 1.15) * (1 - Math.abs(t - 0.38) * 0.75) * r.range(0.95, 1.15), a = i * 2.4 + v;
      B.push([lean * (y / 7.6) + Math.cos(a) * 0.5 * (1 - t), y, Math.sin(a) * 0.5 * (1 - t), R, R * (lod === 2 ? 1.5 : 1.15)]);
    }
    crown(g, B, [2, 1, 0][lod], '#6b8a35', '#b3c65a', r, 150, 0.11);
  } },
  poplar: { variants: 1, trunk: 0.24, h: 12, build(g, lod) {
    const r = new RNG(300);
    trunk(g, [[0, -0.4, 0, 0.34], [0, 0.5, 0, 0.24], [0, 3.6, 0, 0.17]], [7, 5, 3][lod], '#8a7b66');
    const B = [], n = lod === 2 ? 2 : 6;
    for (let i = 0; i < n; i++) { const t = n === 2 ? 0.2 + i * 0.5 : i / (n - 1), R = 1.25 * Math.sin((0.2 + t * 0.72) * Math.PI) ** 0.7; B.push([Math.cos(i * 2.4) * 0.22, 2.7 + t * 8, Math.sin(i * 2.4) * 0.22, R, R * (n === 2 ? 2.7 : 1.5)]); }
    crown(g, B, [2, 1, 0][lod], '#4b6b30', '#7d9c45', r, 120, 0.1);
  } },
  linden: { variants: 1, trunk: 0.26, h: 6.5, build(g, lod) { // городское дерево с аккуратной кроной
    const r = new RNG(350);
    trunk(g, [[0, -0.3, 0, 0.34], [0, 0.4, 0, 0.23], [0.04, 2.6, 0, 0.17]], [8, 5, 4][lod], '#6d5a49');
    const B = [[0, 4.1, 0, 1.75, 1.6]];
    if (lod < 2) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; B.push([Math.cos(a) * 1.05, 3.6 + (i % 2) * 0.9, Math.sin(a) * 1.05, r.range(0.85, 1.05)]); }
    if (lod < 2) B.push([0.1, 5.4, 0, 1.0]);
    crown(g, B, [2, 1, 0][lod], '#507030', '#8fb04a', r, 80, 0.08);
  } },
  spruce: { variants: 2, trunk: 0.24, h: 12, build(g, lod, v) {
    const r = new RNG(400 + v), H = 11.5 + v * 1.8, n = [11, 7, 5][lod], tiers = [7, 5, 3][lod];
    trunk(g, [[0, -0.4, 0, 0.32], [0, 0.4, 0, 0.23], [0, H * 0.35, 0, 0.17]], [6, 5, 3][lod], '#63503f');
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, y0 = lerp(2.2, H * 0.86, t), h = (H - 2.2) / tiers * (lod === 2 ? 1.5 : 1.85), R = lerp(2.35, 0.55, t ** 0.85) * r.range(0.94, 1.06), ph = r.range(0, 6);
      const cTop = mixc('#3b5c3b', '#6b8c52', t), cLow = tint(cTop, 0.62), tip = [0, y0 + h, 0], s = g.n;
      // ярус: зубчатый конус с опущенными лапами
      leaf(g, cTop, 62, r.int(0, 255));
      g.vert(tip[0], tip[1], tip[2], 0, 1, 0, 0, h, 1);
      for (let k = 0; k < n * 2; k++) {
        const a = (k / (n * 2)) * TAU + ph, out = k % 2 === 0, q = out ? R * r.range(0.9, 1.1) : R * 0.68;
        leaf(g, out ? cTop : cLow, 62, r.int(0, 255));
        g.vert(Math.sin(a) * q, y0 - (out ? 0.3 : 0.02) * (1 - t * 0.5), Math.cos(a) * q, Math.sin(a) * 0.8, 0.62, Math.cos(a) * 0.8, a * R, 0, out ? 0.95 : 0.7);
      }
      for (let k = 0; k < n * 2; k++) g.tri3(s, s + 1 + k, s + 1 + ((k + 1) % (n * 2)));
      if (lod < 2) { // тёмный низ яруса
        const c = g.n; leaf(g, tint(cLow, 0.92), 60, 0); g.vert(0, y0 + h * 0.22, 0, 0, -0.6, 0, 0, 0, 0.6);
        for (let k = 0; k < n * 2; k++) { const p = (s + 1 + k) * 3; const a = (k / (n * 2)) * TAU + ph; g.vert(g.P[p], g.P[p + 1], g.P[p + 2], Math.sin(a) * 0.75, -0.12, Math.cos(a) * 0.75, 0, 0, 0.85); }
        for (let k = 0; k < n * 2; k++) g.tri3(c, c + 1 + ((k + 1) % (n * 2)), c + 1 + k);
      }
    }
  } },
  pine: { variants: 2, trunk: 0.26, h: 13, build(g, lod, v) {
    const r = new RNG(500 + v), l = r.range(-0.6, 0.6);
    trunk(g, lod === 2 ? [[0, -0.4, 0, 0.36], [l, 11.6, 0, 0.19]] : [[0, -0.5, 0, 0.42], [0, 0.4, 0, 0.29], [l * 0.35, 4.5, 0, 0.23], [l * 0.8, 8, 0.1, 0.17], [l, 10.8, 0, 0.09]], [7, 5, 4][lod], '#a0694a', 0, 70);
    const B = [], n = lod === 2 ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + v, t = i / Math.max(1, n - 1), y = lerp(8, 11.6, t), d = (1 - t) * 1.5 + 0.1, R = lerp(1.9, 1.3, t) * r.range(0.9, 1.12) * (lod === 2 ? 1.25 : 1);
      if (lod === 0 && i < 5) limb(g, [l * 0.8, y - 1.1, 0.1], [l + Math.cos(a) * d, y - 0.2, Math.sin(a) * d], 0.08, 0.04, 5, '#96664a', 50, 70);
      B.push([l + Math.cos(a) * d, y, Math.sin(a) * d, R, R * 0.52]);
    }
    crown(g, B, [2, 1, 0][lod], '#3f5c37', '#6d8a4c', r, 90, 0.12);
  } },
  apple: { variants: 2, trunk: 0.15, h: 4, build(g, lod, v) {
    const r = new RNG(600 + v);
    trunk(g, lod === 2 ? [[0, -0.3, 0, 0.2], [0, 1.8, 0, 0.12]] : [[0, -0.3, 0, 0.26], [0.05, 0.3, 0, 0.17], [0.14, 1.2, 0.04, 0.14], [0.05, 2.1, 0.1, 0.09]], [7, 5, 3][lod], '#6f5a4a');
    const B = [[0.05, 2.75, 0, 1.25, 1.0]];
    if (lod < 2) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + v; B.push([Math.cos(a) * 0.95, 2.35 + r.range(-0.15, 0.5), Math.sin(a) * 0.95, r.range(0.65, 0.85)]); }
    crown(g, B, [2, 1, 0][lod], '#4d6d2c', '#88aa46', r, 70, 0.09);
    if (lod === 0) for (let i = 0; i < 22; i++) { // плоды висят на поверхности кроны
      const b = B[1 + (i % 5)], a = r.range(0, TAU), e = r.range(-0.9, 0.35), c = Math.cos(e);
      bloom(g, i % 3 ? '#c8372b' : '#dd9a32', 70); g.blob(b[0] + Math.cos(a) * c * b[3], b[1] + Math.sin(e) * b[3] * 0.86 - 0.04, b[2] + Math.sin(a) * c * b[3], 0.062, 0.062, 0.062, 0, 0, r);
    }
  } },
  willow: { variants: 1, trunk: 0.34, h: 7.5, build(g, lod) {
    const r = new RNG(700);
    trunk(g, [[0, -0.5, 0, 0.6], [0.05, 0.5, 0, 0.4], [0.2, 2.2, 0, 0.32], [0.1, 3.6, 0.1, 0.2]], [8, 6, 4][lod], '#7d6b52');
    crown(g, lod === 2 ? [[0, 4.6, 0, 2.7, 2.2]] : [[0, 5, 0, 2.1, 1.5], [1.2, 4.6, 0.4, 1.4], [-1.1, 4.7, 0.6, 1.4], [0, 4.5, -1.3, 1.4]], [2, 1, 0][lod], '#6b8639', '#a8bb5c', r, 80);
    // плакучие ветви: выходят из кроны, переваливаются через край и свисают
    const n = [44, 18, 0][lod], B = [[0, 5, 0, 2.1, 1.5], [1.2, 4.6, 0.4, 1.4, 1.4], [-1.1, 4.7, 0.6, 1.4, 1.4], [0, 4.5, -1.3, 1.4, 1.4]];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r.range(-0.06, 0.06), ca = Math.cos(a), sa = Math.sin(a), w = (lod ? 0.4 : 0.19) * r.range(0.8, 1.2), h = r.range(4.25, 4.75); let q = 3.4;
      while (q > 1 && !B.some(([X, Y, Z, R, H]) => ((ca * q - X) ** 2 + (sa * q - Z) ** 2) / R ** 2 + ((h - Y) / H) ** 2 < 1)) q -= 0.05; // край кроны в эту сторону
      const y0 = r.range(0.75, 2.3), c = mixc('#6d8a3a', '#a3b85a', r.next()), o = r.range(0.1, 0.35), L = [[q - 0.6, h + 0.45, 0.7, 0.7, 1, 40], [q + 0.03, h, 1, 0.5, 1, 70], [q + o * 0.8, lerp(h, y0, 0.5), 0.85, 0.2, 0.92, 170], [q + o, y0, 0, 0, 0.84, 255]], s = g.n;
      L.forEach(([d, y, k, ny, t, sw], e) => { leaf(g, tint(c, t), sw, 60); for (const m of k ? [-1, 1] : [0]) g.vert(ca * d - sa * w * k * m, y, sa * d + ca * w * k * m, ca, ny, sa, m > 0 ? 0.5 : m < 0 ? 0 : 0.25, 3 - e, 0.9); });
      for (const [x, y, z] of [[0, 1, 3], [0, 3, 2], [2, 3, 5], [2, 5, 4], [4, 5, 6]]) { g.tri3(s + x, s + y, s + z); g.tri3(s + x, s + z, s + y); }
    }
  } },
  dead: { variants: 1, trunk: 0.25, h: 6, build(g, lod) {
    const r = new RNG(800);
    trunk(g, [[0, -0.4, 0, 0.4], [0.05, 0.5, 0, 0.27], [0.3, 2.4, 0.1, 0.2], [0.1, 4.2, 0.3, 0.11], [0.4, 5.8, 0.2, 0.03]], [7, 5, 3][lod], '#8d8375');
    if (lod < 2) for (let i = 0; i < 7; i++) { const y = r.range(1.8, 4.8), a = i * 2.4, L = r.range(0.8, 1.9); const p = [0.2 + Math.cos(a) * L, y + L * 0.6, 0.15 + Math.sin(a) * L], w = '#857a6b'; limb(g, [0.2, y, 0.15], p, 0.07, 0.035, 5, w, 30, 60); limb(g, p, [p[0] + Math.cos(a + 0.8) * 0.5, p[1] + 0.5, p[2] + Math.sin(a + 0.8) * 0.5], 0.035, 0.008, 4, w, 60, 90); }
  } },
  palm: { variants: 1, trunk: 0.2, h: 7, build(g, lod) {
    const r = new RNG(900);
    trunk(g, [[0, -0.4, 0, 0.3], [0.1, 1, 0, 0.2], [0.45, 3.4, 0, 0.16], [1.1, 6.2, 0, 0.13]], [7, 5, 3][lod], '#a5835c', 0, 60);
    const n = [11, 8, 5][lod];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r.range(-0.15, 0.15), c = Math.cos(a), q = Math.sin(a), w = 0.42; let px = 1.1, py = 6.2, pz = 0;
      for (let k = 0; k < 4; k++) {
        const t = (k + 1) / 4, x = 1.1 + c * 2.7 * t, y = 6.2 + 0.9 * Math.sin(t * 2.5) - t * t * 2.0, z = q * 2.7 * t, W0 = w * Math.sin(0.5 + k / 4 * 2.6), W1 = w * Math.sin(0.5 + t * 2.6) * (k === 3 ? 0.1 : 1);
        leaf(g, mixc('#6e8c36', '#93a84c', r.next()), 60 + 190 * t, 40);
        g.poly([[px - q * W0, py - 0.1, pz + c * W0], [px, py, pz], [x, y, z], [x - q * W1, y - 0.1, z + c * W1]].reverse()); g.poly([[px, py, pz], [px + q * W0, py - 0.1, pz - c * W0], [x + q * W1, y - 0.1, z - c * W1], [x, y, z]].reverse());
        g.poly([[px - q * W0, py - 0.1, pz + c * W0], [px, py, pz], [x, y, z], [x - q * W1, y - 0.1, z + c * W1]]); g.poly([[px, py, pz], [px + q * W0, py - 0.1, pz - c * W0], [x + q * W1, y - 0.1, z - c * W1], [x, y, z]]);
        px = x; py = y; pz = z;
      }
    }
  } },
  cactus: { variants: 1, trunk: 0.3, h: 3.4, build(g, lod) {
    const n = [9, 6, 4][lod]; const c = (x, y, z, r0, h) => { leaf(g, '#6d8c4e', 0, 0); g.cyl(x, y, z, r0, r0 * 0.92, h, n, { smooth: true, top: false }); g.blob(x, y + h, z, r0 * 0.93, r0 * 0.8, r0 * 0.93, 1, 0, new RNG(1)); };
    c(0, -0.2, 0, 0.27, 3); if (lod < 2) { g.beam([0, 1.2, 0], [0.75, 1.3, 0], 0.3, 0.3); c(0.75, 1.3, 0, 0.17, 0.9); g.beam([0, 1.7, 0], [-0.65, 1.8, 0.1], 0.28, 0.28); c(-0.65, 1.8, 0.1, 0.15, 0.7); }
  } },
  bush: { variants: 2, trunk: 0, h: 1.3, build(g, lod, v) {
    const r = new RNG(1000 + v), B = [];
    for (let i = 0; i < (lod ? 2 : 5); i++) { const a = i * 2.4 + v, d = i ? 0.45 : 0; B.push([Math.cos(a) * d, 0.42 + (i ? r.range(-0.1, 0.12) : 0.18), Math.sin(a) * d, r.range(0.42, 0.62)]); }
    crown(g, B, [1, 1, 0][lod], '#3f5c28', '#7c9c42', r, 70, 0.13);
    if (lod === 0 && v) for (let i = 0; i < 18; i++) { const b = B[i % 5], a = r.range(0, TAU), e = r.range(-0.1, 1.1), c = Math.cos(e); bloom(g, '#c93a55', 70); g.blob(b[0] + Math.cos(a) * c * b[3], b[1] + Math.sin(e) * b[3] * 0.86, b[2] + Math.sin(a) * c * b[3], 0.035, 0.035, 0.035, 0, 0, r); }
  } },
  rock: { variants: 3, trunk: 0, h: 1.2, build(g, lod, v) {
    const r = new RNG(1100 + v * 7), S = [[0.9, 0.65, 0.75], [0.5, 0.36, 0.6], [1.5, 1.25, 1.2]][v];
    g.mat('rock', ['#a39c90', '#aaa396', '#98928a'][v], { scale: 0.8 }); g.em = WOOD; g.gl = 0;
    g.blob(0, S[1] * 0.35, 0, S[0], S[1], S[2], lod === 2 ? 0 : 1, 0.17, r, { flat: true, aoFn: (Y) => 0.62 + 0.38 * Math.min(1, Y * 0.7 + 0.6) });
    if (lod === 0) g.blob(S[0] * 0.8, S[1] * 0.12, S[2] * 0.5, S[0] * 0.42, S[1] * 0.4, S[2] * 0.4, 1, 0.18, r, { flat: true });
  } },
  stump: { variants: 1, trunk: 0.3, h: 0.5, build(g, lod) {
    wood(g, '#6d5745'); g.cyl(0, -0.2, 0, 0.42, 0.3, 0.62, lod ? 6 : 10, { smooth: true, top: false });
    g.mat('planks', '#c9a878'); g.em = 0; g.gl = 0; const t = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; t.push([Math.sin(a) * 0.3, 0.42, Math.cos(a) * 0.3]); } g.poly(t);
  } },
  log: { variants: 1, trunk: 0, h: 0.4, build(g, lod) {
    wood(g, '#6b5543'); g.push().move(0, 0.24, 0).rotZ(Math.PI / 2); g.cyl(0, -1.6, 0, 0.27, 0.23, 3.2, lod ? 6 : 9, { smooth: true, bottom: false, top: false }); g.pop();
    g.mat('planks', '#bf9d70'); g.em = 0; for (const s of [-1, 1]) { const R = s < 0 ? 0.23 : 0.27, t = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU * s; t.push([1.6 * s, 0.24 + Math.cos(a) * R, -Math.sin(a) * R]); } g.poly(t); }
    if (!lod) { leaf(g, '#5f7a34', 0, 0); g.blob(0.4, 0.46, 0.05, 0.5, 0.06, 0.16, 1, 0.1, new RNG(3)); }
  } },
  fern: { variants: 1, trunk: 0, h: 0.6, build(g, lod) {
    const r = new RNG(1300), n = lod ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r.range(-0.15, 0.15), L = r.range(0.5, 0.75), w = 0.13, c = Math.cos(a), s = Math.sin(a);
      const A = [0, 0.04, 0], M = [c * L * 0.55, 0.42, s * L * 0.55], T = [c * L, 0.22, s * L];
      leaf(g, mixc('#54762c', '#86a544', r.next()), 60, 90);
      const L1 = [M[0] - s * w, M[1] - 0.05, M[2] + c * w], R1 = [M[0] + s * w, M[1] - 0.05, M[2] - c * w];
      for (const p of [[A, M, L1], [A, R1, M], [L1, M, T], [M, R1, T]]) { g.poly(p); g.poly([p[2], p[1], p[0]]); }
    }
  } },
  mushroom: { variants: 1, trunk: 0, h: 0.3, build(g, lod) {
    const m = (x, z, s, c) => { g.mat('plain', '#e9dfc8'); g.em = BLOOM; g.gl = 0; g.cyl(x, 0, z, 0.035 * s, 0.025 * s, 0.13 * s, 5, { smooth: true, top: false }); g.mat('plain', c); g.em = BLOOM; g.cyl(x, 0.12 * s, z, 0.1 * s, 0.055 * s, 0.045 * s, lod ? 5 : 8, { smooth: true, top: false, bottom: true }); g.cyl(x, 0.165 * s, z, 0.055 * s, 0, 0.022 * s, lod ? 5 : 8, { smooth: true, top: false }); };
    m(0, 0, 1.1, '#b5402c'); m(0.16, 0.08, 0.7, '#b5402c'); m(-0.1, 0.13, 0.85, '#a5613a');
  } },
  reeds: { variants: 1, trunk: 0, h: 1.8, build(g, lod) {
    const r = new RNG(1400), n = lod ? 7 : 13;
    for (let i = 0; i < n; i++) {
      const a = r.range(0, TAU), d = r.range(0, 0.42), x = Math.cos(a) * d, z = Math.sin(a) * d, h = r.range(1.1, 1.9), lx = r.range(-0.3, 0.3), lz = r.range(-0.3, 0.3), t = r.range(0, TAU), wx = Math.cos(t) * 0.022, wz = Math.sin(t) * 0.022, s = g.n;
      const c = mixc('#6f8a3c', '#a6a557', r.next());
      leaf(g, tint(c, 0.75), 0, 100); g.vert(x - wx, -0.4, z - wz, 0, 1, 0.3, 0, 0, 0.6); g.vert(x + wx, -0.4, z + wz, 0, 1, 0.3, 0.1, 0, 0.6);
      leaf(g, c, 235, 100); g.vert(x + lx, h, z + lz, 0, 1, 0.3, 0, 1.5, 1); g.tri3(s, s + 1, s + 2); g.tri3(s, s + 2, s + 1);
      if (i % 3 === 0 && !lod) { g.mat('plain', '#6b4526'); g.em = BLOOM; g.gl = 200; g.cyl(x + lx * 0.8, h * 0.8, z + lz * 0.8, 0.032, 0.03, 0.24, 5, { smooth: true }); }
    }
  } },
  lily: { variants: 1, trunk: 0, h: 0.1, build(g, lod) {
    const r = new RNG(1500);
    for (let i = 0; i < 5; i++) { const x = r.range(-0.8, 0.8), z = r.range(-0.8, 0.8), R = r.range(0.17, 0.3), t = [], a0 = r.range(0, 6); leaf(g, mixc('#4f7a35', '#7f9d45', r.next()), 0, 40); t.push([x, 0.045, z]); for (let k = 0; k <= 8; k++) { const a = a0 + k / 8 * 5.7; t.push([x + Math.sin(a) * R, 0.045, z + Math.cos(a) * R]); } g.poly(t); }
    if (!lod) for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; bloom(g, k % 2 ? '#fbeef2' : '#f3cbd8', 0); g.poly([[0, 0.05, 0], [Math.sin(a) * 0.12 + Math.cos(a) * 0.05, 0.13, Math.cos(a) * 0.12 - Math.sin(a) * 0.05], [Math.sin(a) * 0.17, 0.2, Math.cos(a) * 0.17], [Math.sin(a) * 0.12 - Math.cos(a) * 0.05, 0.13, Math.cos(a) * 0.12 + Math.sin(a) * 0.05]]); }
  } },
  cabbage: { variants: 1, trunk: 0, h: 0.4, build(g, lod) {
    const r = new RNG(1600); leaf(g, '#8fb070', 0, 20); g.blob(0, 0.17, 0, 0.16, 0.14, 0.16, 1, 0.05, r);
    for (let i = 0; i < (lod ? 4 : 7); i++) { const a = i / 7 * TAU, c = Math.cos(a), s = Math.sin(a); leaf(g, i % 2 ? '#6f9a58' : '#7da563', 30, 20); const p = [[c * 0.08, 0.06, s * 0.08], [c * 0.24 - s * 0.14, 0.13, s * 0.24 + c * 0.14], [c * 0.33, 0.2, s * 0.33], [c * 0.24 + s * 0.14, 0.13, s * 0.24 - c * 0.14]]; g.poly(p); g.poly(p.slice().reverse()); }
  } },
};
// цветы: пять видов — ромашка, мак, василёк, лютик, люпин
[['#f7f3e6', '#e8b53a', 0.05], ['#d8402e', '#3a2320', 0.055], ['#5b74d6', '#3d4ea8', 0.045], ['#f2c83c', '#e0a624', 0.04]].forEach(([c, m, R], i) => {
  SPECIES['flower' + i] = { variants: 1, trunk: 0, h: 0.4, build(g, lod) {
    const r = new RNG(1700 + i);
    for (let k = 0; k < (lod ? 3 : 5); k++) {
      const a = r.range(0, TAU), d = r.range(0, 0.22), x = Math.cos(a) * d, z = Math.sin(a) * d, h = r.range(0.2, 0.42), lx = r.range(-0.05, 0.05);
      leaf(g, '#5f8a36', 130, 90); g.poly([[x - 0.008, 0, z], [x + 0.008, 0, z], [x + lx, h, z]]); g.poly([[x + lx, h, z], [x + 0.008, 0, z], [x - 0.008, 0, z]]);
      const n = lod ? 4 : 6, t = [];
      for (let q = 0; q < n; q++) { const b = q / n * TAU; t.push([x + lx + Math.sin(b) * R, h + 0.012, z + Math.cos(b) * R]); }
      bloom(g, c, 130); g.poly(t); g.poly(t.slice().reverse());
      if (!lod) { bloom(g, m, 130); g.poly(t.map((p) => [x + lx + (p[0] - x - lx) * 0.4, h + 0.022, z + (p[2] - z) * 0.4])); }
    }
  } };
});
SPECIES.lupin = { variants: 1, trunk: 0, h: 0.7, build(g, lod) {
  const r = new RNG(1800);
  for (let k = 0; k < (lod ? 2 : 4); k++) { const a = r.range(0, TAU), d = r.range(0, 0.25), x = Math.cos(a) * d, z = Math.sin(a) * d, h = r.range(0.45, 0.75); leaf(g, '#5b8436', 120, 80); g.cyl(x, 0, z, 0.012, 0.01, h * 0.5, 3, { top: false }); bloom(g, k % 2 ? '#7a63c4' : '#a878c8', 150); g.cyl(x, h * 0.42, z, 0.05, 0.004, h * 0.6, lod ? 4 : 6, { top: false }); }
} };

// ---------- юг: Лорентия ----------
SPECIES.cypress = { variants: 2, trunk: 0.2, h: 12, build(g, lod, v) { // узкая тёмная свеча
  const r = new RNG(1900 + v), H = 10.6 + v * 2.2, n = [7, 4, 2][lod], B = []; trunk(g, [[0, -0.4, 0, 0.28], [0, 0.5, 0, 0.19], [0, 1.8, 0, 0.15]], [7, 5, 3][lod], '#6e5a48');
  for (let i = 0; i < n; i++) { const t = n === 2 ? 0.26 + i * 0.44 : i / (n - 1), R = (0.98 + v * 0.1) * (t < 0.3 ? lerp(0.72, 1, t / 0.3) : lerp(1, 0.2, ((t - 0.3) / 0.7) ** 1.25)); B.push([Math.cos(i * 2.4) * 0.1, 1.55 + t * (H - 2.1), Math.sin(i * 2.4) * 0.1, R * (n === 2 ? 1.08 : 1), n === 2 ? H * 0.29 : Math.max(R * 1.5, H / n * 0.92)]); }
  crown(g, B, [2, 1, 0][lod], '#223c27', '#4d6c3d', r, 66, 0.07);
} };
SPECIES.umbra = { variants: 2, trunk: 0.3, h: 11, build(g, lod, v) { // пиния: крона зонтом
  const r = new RNG(1920 + v), l = v ? -0.9 : 0.7, H = 8.4 + v * 0.8, bark = '#8f6a50', B = [], n = [7, 5, 3][lod]; trunk(g, lod === 2 ? [[0, -0.4, 0, 0.42], [l, H, 0, 0.22]] : [[0, -0.5, 0, 0.52], [0, 0.4, 0, 0.34], [l * 0.3, H * 0.4, 0.05, 0.27], [l * 0.8, H * 0.74, 0.1, 0.22], [l, H * 0.98, 0.1, 0.12]], [8, 6, 4][lod], bark, 0, 34);
  for (let i = 0; i < n; i++) { const a = i / n * TAU + v, d = lod === 2 ? 1.5 : i % 2 ? 2.05 : 1.75, x = l + Math.cos(a) * d, z = Math.sin(a) * d, y = H + (i % 2) * 0.35 + r.range(-0.12, 0.12), R = (lod === 2 ? 2.1 : 1.42) * r.range(0.92, 1.1); if (!lod) limb(g, [l * 0.78, H * 0.72, 0.1], [l + Math.cos(a) * d * 0.72, y - 0.45, Math.sin(a) * d * 0.72], 0.12, 0.05, 5, bark, 24, 46); B.push([x, y, z, R, R * 0.5]); }
  B.push([l, H + 0.62, 0, 1.9, 0.92]); crown(g, B, [2, 1, 0][lod], '#3c5a2c', '#86a04c', r, 74, 0.1);
} };
SPECIES.olive = { variants: 2, trunk: 0.3, h: 5, build(g, lod, v) { // кряжистый ствол, серебристая листва
  const r = new RNG(1940 + v), bark = '#8a7d6c'; trunk(g, lod === 2 ? [[0, -0.3, 0, 0.36], [0.1, 1.7, 0, 0.2]] : [[0, -0.4, 0, 0.56], [0.06, 0.3, 0.04, 0.36], [-0.12, 0.95, 0.1, 0.3], [0.1, 1.55, 0, 0.26]], [8, 6, 4][lod], bark);
  const B = [[0.05, 3.35, 0, 1.35, 1.05]], K = [6, 4, 2][lod]; for (let i = 0; i < K; i++) { const a = i / K * TAU + v * 1.3 + r.range(-0.2, 0.2), d = r.range(0.95, 1.35), y = r.range(2.6, 3.7), R = r.range(0.78, 1.05) * (lod === 2 ? 1.3 : 1), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!lod && i < 4) limb(g, [0.08, 1.35, 0], [x * 0.8, y - 0.3, z * 0.8], 0.17, 0.06, 6, bark, 10, 40); B.push([x, y, z, R]); }
  crown(g, B, [2, 1, 0][lod], '#64754f', '#b0bd95', r, 110, 0.13);
} };
SPECIES.lemon = { variants: 2, trunk: 0.1, h: 3.4, build(g, lod, v) { // лимон и апельсин
  const r = new RNG(1960 + v); trunk(g, lod === 2 ? [[0, -0.2, 0, 0.12], [0, 1.4, 0, 0.08]] : [[0, -0.2, 0, 0.16], [0.03, 0.25, 0, 0.1], [0.05, 1.5, 0, 0.075]], [6, 5, 3][lod], '#75624e'); const B = [[0.03, 2.15, 0, 0.92, 0.86]]; if (lod < 2) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + v; B.push([Math.cos(a) * 0.52, 1.95 + (i % 2) * 0.4, Math.sin(a) * 0.52, r.range(0.5, 0.62)]); }
  crown(g, B, [2, 1, 0][lod], '#355c26', '#7ba544', r, 60, 0.08); if (lod < 2) for (let i = 0; i < (lod ? 5 : 22); i++) { const b = B[1 + i % 5], a = r.range(0, TAU), e = r.range(-0.9, 0.5), c = Math.cos(e), q = lod ? 0.085 : 0.066; bloom(g, v ? '#ee8f22' : '#f3cf2c', 60); g.blob(b[0] + Math.cos(a) * c * b[3], b[1] + Math.sin(e) * b[3] * 0.86, b[2] + Math.sin(a) * c * b[3], q, q * (v ? 1 : 1.25), q, 0, 0, r); }
} };
SPECIES.oleander = { variants: 2, trunk: 0, h: 2, build(g, lod, v) { const r = new RNG(1980 + v), B = []; for (let i = 0; i < (lod ? 3 : 6); i++) { const a = i * 2.4 + v, d = i ? r.range(0.3, 0.55) : 0; B.push([Math.cos(a) * d, 0.75 + r.range(-0.2, 0.55), Math.sin(a) * d, r.range(0.42, 0.6)]); } crown(g, B, [1, 1, 0][lod], '#446234', '#84a24e', r, 100, 0.13); if (lod < 2) for (let i = 0; i < (lod ? 12 : 34); i++) { const b = B[i % B.length], a = r.range(0, TAU), e = r.range(0, 1.3), c = Math.cos(e), q = lod ? 0.1 : 0.062; bloom(g, v ? (i % 3 ? '#f7eef0' : '#f3cfd8') : i % 3 ? '#e4688f' : '#f29ab5', 100); g.blob(b[0] + Math.cos(a) * c * b[3], b[1] + Math.sin(e) * b[3] * 0.86, b[2] + Math.sin(a) * c * b[3], q, q * 0.7, q, 0, 0, r); } } };
SPECIES.agave = { variants: 1, trunk: 0, h: 0.9, build(g, lod) { const r = new RNG(1990), n = lod ? 7 : 15; for (let i = 0; i < n; i++) { const a = i * 2.4, k = i / n, L = lerp(0.95, 0.5, k), up = lerp(0.3, 0.85, k), c = Math.cos(a), s = Math.sin(a), w = 0.1, M = [c * L * 0.5, up * 0.62, s * L * 0.5], T = [c * L, up, s * L], A = [c * 0.05, 0.02, s * 0.05], l = [M[0] - s * w, M[1] + 0.03, M[2] + c * w], q = [M[0] + s * w, M[1] + 0.03, M[2] - c * w]; leaf(g, mixc('#6f9080', '#9db69a', r.next()), 0, 60); for (const p of [[A, M, l], [A, q, M], [l, M, T], [M, q, T]]) { g.poly(p); g.poly([p[2], p[1], p[0]]); } } } };
SPECIES.vine = { variants: 2, trunk: 0, h: 1.6, build(g, lod, v) { // куст винограда на кольях, ряд идёт вдоль X
  const r = new RNG(2000 + v); wood(g, '#7d6a55'); g.box(-0.03, -0.2, -0.03, 0.03, 1.62, 0.03, 'y'); if (!lod) { limb(g, [0.04, 0, 0.04], [0.1, 0.75, 0], 0.045, 0.03, 5, '#5f4a3a', 0, 20); limb(g, [0.1, 0.72, 0], [-0.5, 1.15, 0], 0.03, 0.015, 4, '#5f4a3a', 20, 40); wood(g, '#7d6a55'); g.box(-0.72, 1.18, -0.012, 0.72, 1.2, 0.012); }
  const B = []; for (let i = 0; i < (lod === 2 ? 2 : 5); i++) B.push([lod === 2 ? (i - 0.5) * 0.7 : (i - 2) * 0.32, 1.08 + r.range(-0.16, 0.22), r.range(-0.08, 0.08), r.range(0.26, 0.36) * (lod === 2 ? 1.25 : 1), 0.34]); crown(g, B, [1, 0, 0][lod], '#54742c', '#9ab44c', r, 90, 0.18); if (lod < 2) for (let i = 0; i < (lod ? 5 : 11); i++) { const x = r.range(-0.62, 0.62), y = r.range(0.66, 0.98), z = r.sign() * r.range(0.12, 0.24); bloom(g, v ? '#c2cf62' : i % 3 ? '#4b2c56' : '#63406e', 80); g.blob(x, y, z, 0.055, 0.1, 0.055, 0, 0, r); }
} };

// ---------- великаны Тирнвальда: только крона, стволы строит город ----------
SPECIES.giant = { variants: 3, trunk: 0, h: 38, build(g, lod, v) {
  const r = new RNG(2100 + v), lo = ['#34521f', '#3c5c24', '#314e26'][v], hi = ['#86a03f', '#98a844', '#7d9848'][v], y0 = 18.6, L = [];
  if (lod === 2) { wreath(L, r, 7, 8.4, 22.4, 5.4, 4.2, 0.9, 0.02, 0.6, 0, 1); wreath(L, r, 5, 6.2, 28.4, 5.2, 4.4, 0.8, 0.25, 0.85, 0.4, 1); wreath(L, r, 2, 2.4, 33.4, 4.6, 3.9, 0.4, 0.55, 1, 0.1, 1); foliage(g, L, lo, hi, r, 25); return; }
  wreath(L, r, 9, 9.2, y0 + 3.0, 3.9, 2.9, 1.2, 0, 0.5, 0); wreath(L, r, 8, 8.0, y0 + 7.4, 4.1, 3.3, 1.2, 0.15, 0.7, 0.5); wreath(L, r, 6, 5.6, y0 + 11.8, 4.0, 3.4, 1, 0.35, 0.9, 0.2); wreath(L, r, 3, 2.6, y0 + 15.6, 3.5, 3.1, 0.6, 0.6, 1, 0.6); L.push([0, y0 + 6.4, 0, 6, 5.4, 0, 0.3, 1]);
  wreath(L, r, 13, 12.4, y0 + 3.0, 2.1, 1.6, 2.4, 0.05, 0.6, 0.3, 1); wreath(L, r, 9, 10.6, y0 + 9.4, 1.9, 1.5, 1.6, 0.25, 0.85, 0.1, 1); wreath(L, r, 5, 6.6, y0 + 14.6, 1.7, 1.4, 1, 0.5, 1, 0.4, 1); foliage(g, L, lo, hi, r, y0 + 6, lod);
} };
SPECIES.kingoak = { variants: 1, trunk: 0, h: 62, build(g, lod) {
  const r = new RNG(2200), lo = '#304d1d', hi = '#8da33c', L = [];
  if (lod === 2) { wreath(L, r, 11, 23, 34, 7.6, 5, 1.5, 0, 0.5, 0, 1); wreath(L, r, 9, 17.4, 41.4, 7.4, 5.6, 1.2, 0.2, 0.75, 0.4, 1); wreath(L, r, 6, 10, 48, 7.2, 5.6, 1, 0.45, 0.95, 0.2, 1); L.push([0, 53, 0, 6, 4.8, 0.7, 1, 1]); foliage(g, L, lo, hi, r, 38); return; }
  wreath(L, r, 16, 24.6, 33, 5.8, 3.9, 1.8, 0, 0.45, 0, 2, 0.12); wreath(L, r, 9, 13.6, 34.4, 7, 4.6, 1, 0, 0.3, 0.5); wreath(L, r, 14, 21.6, 38.8, 5.8, 4.2, 1.6, 0.15, 0.6, 0.5, 2, 0.12); wreath(L, r, 11, 16.6, 44.4, 5.8, 4.6, 1.5, 0.3, 0.8, 0.2); wreath(L, r, 8, 10.6, 49.4, 5.6, 4.5, 1.1, 0.5, 0.92, 0.5); wreath(L, r, 4, 4.4, 53.4, 5, 4, 0.8, 0.65, 1, 0.3); L.push([0, 45, 0, 12, 8, 0.1, 0.5, 1]);
  wreath(L, r, 24, 30, 33.4, 3, 2.1, 2.6, 0.05, 0.6, 0.2, 1, 0.1); wreath(L, r, 16, 25.4, 41.6, 2.7, 2.1, 2.2, 0.25, 0.8, 0.5, 1, 0.12); wreath(L, r, 10, 16.4, 49.6, 2.5, 2, 1.6, 0.5, 1, 0.1, 1); foliage(g, L, lo, hi, r, 36, lod);
} };
/** Самые дальние деревья: крона из одного-двух клубов, тот же рост и цвет. Вдали их тысячи, поэтому каждый треугольник на счету. */
export const DISTANT = {
  oak(g, v) { const r = new RNG(100 + v); trunk(g, [[0, -0.4, 0, 0.42], [0.1, 3.6, 0, 0.26]], 3, '#7a6350'); crown(g, [[1.15, 5.0, 0.5, 2.6, 2.0], [-1.1, 5.35, -0.45, 2.7, 2.1]], 0, '#4a6a2a', '#86a846', r); },
  birch(g, v) { const r = new RNG(200 + v), l = r.range(-0.4, 0.4); trunk(g, [[0, -0.3, 0, 0.2], [l * 0.5, 5, 0, 0.1]], 3, '#e4e0d4', 0, 90); crown(g, [[l * 0.7, 6.0, 0, 1.5, 3.1]], 0, '#6b8a35', '#b3c65a', r, 150, 0.11); },
  pine(g, v) { const r = new RNG(500 + v), l = r.range(-0.6, 0.6); trunk(g, [[0, -0.4, 0, 0.36], [l, 11.6, 0, 0.19]], 3, '#a0694a', 0, 70); crown(g, [[l + 0.7, 8.9, 0.3, 2.3, 1.2], [l - 0.2, 11.2, -0.1, 1.75, 0.95]], 0, '#3f5c37', '#6d8a4c', r, 90, 0.12); },
  spruce(g, v) {
    const r = new RNG(400 + v), H = 11.5 + v * 1.8; trunk(g, [[0, -0.4, 0, 0.32], [0, H * 0.35, 0, 0.17]], 3, '#63503f');
    [[2.2, 2.35, 0.62], [H * 0.47, 1.6, 0.53]].forEach(([y, R, k], i) => { const c = mixc('#3b5c3b', '#6b8c52', i * 0.45 + 0.12), s = g.n, n = 6; leaf(g, c, 62, r.int(0, 255)); g.vert(0, y + (H - y) * (i ? 1 : k), 0, 0, 1, 0, 0, 3, 1); for (let j = 0; j < n; j++) { const a = j / n * TAU + i * 0.5; leaf(g, tint(c, j % 2 ? 0.8 : 1), 62, r.int(0, 255)); g.vert(Math.sin(a) * R, y - 0.25, Math.cos(a) * R, Math.sin(a) * 0.8, 0.62, Math.cos(a) * 0.8, a * R, 0, 0.82); } for (let j = 0; j < n; j++) g.tri3(s, s + 1 + j, s + 1 + (j + 1) % n); });
  },
};
export function buildSpecies(name, lod, v) {
  const g = new Geom(lod ? 256 : 1024);
  if (lod === 3) DISTANT[name](g, v); else SPECIES[name].build(g, lod, v);
  return g;
}

/** Пучок травы: far — упрощённый. */
export function buildTuft(far) {
  const g = new Geom(64), r = new RNG(77), n = far ? 4 : 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r.range(-0.4, 0.4), d = r.range(0.04, 0.2), x = Math.cos(a) * d, z = Math.sin(a) * d, h = r.range(0.7, 1.05), w = far ? 0.05 : 0.028, b = r.range(0, TAU);
    const wx = Math.cos(b) * w, wz = Math.sin(b) * w, lx = Math.cos(a) * r.range(0.1, 0.3), lz = Math.sin(a) * r.range(0.1, 0.3), s = g.n;
    g.r = 255; g.g = 255; g.b = 255; g.layer = 0; g.em = r.int(0, 255); g.rn = 0;
    if (far) { g.gl = 0; g.vert(x - wx, -0.06, z - wz, 0, 1, 0, 0, 0, 0); g.vert(x + wx, -0.06, z + wz, 0, 1, 0, 0, 0, 0); g.gl = 255; g.vert(x + lx, h, z + lz, 0, 1, 0, 0, 0, 1); g.tri3(s, s + 1, s + 2); } else {
      g.gl = 0; g.vert(x - wx, -0.06, z - wz, 0, 1, 0, 0, 0, 0); g.vert(x + wx, -0.06, z + wz, 0, 1, 0, 0, 0, 0);
      g.gl = 90; g.vert(x + wx * 0.75 + lx * 0.3, h * 0.55, z + wz * 0.75 + lz * 0.3, 0, 1, 0, 0, 0, 0.5); g.vert(x - wx * 0.75 + lx * 0.3, h * 0.55, z - wz * 0.75 + lz * 0.3, 0, 1, 0, 0, 0, 0.5);
      g.gl = 255; g.vert(x + lx, h, z + lz, 0, 1, 0, 0, 0, 1);
      g.tri3(s, s + 1, s + 2); g.tri3(s, s + 2, s + 3); g.tri3(s + 3, s + 2, s + 4);
    }
  }
  return g;
}
/** Стебли пшеницы с колосом. */
export function buildWheat(far) {
  const g = new Geom(64), r = new RNG(78), n = far ? 4 : 7;
  for (let i = 0; i < n; i++) {
    const x = r.range(-0.24, 0.24), z = r.range(-0.24, 0.24), h = r.range(0.85, 1.1), w = far ? 0.03 : 0.012, b = r.range(0, TAU), wx = Math.cos(b) * w, wz = Math.sin(b) * w, l = r.range(-0.12, 0.12), s = g.n;
    g.r = g.g = g.b = 255; g.layer = 0; g.em = r.int(0, 255); g.rn = 0;
    g.gl = 0; g.vert(x - wx, -0.05, z - wz, 0, 1, 0, 0, 0, 0); g.vert(x + wx, -0.05, z + wz, 0, 1, 0, 0, 0, 0);
    g.gl = 200; g.vert(x + wx + l, h * 0.8, z + wz, 0, 1, 0, 0, 0, 0.7); g.vert(x - wx + l, h * 0.8, z - wz, 0, 1, 0, 0, 0, 0.7);
    g.tri3(s, s + 1, s + 2); g.tri3(s, s + 2, s + 3);
    const q = g.n; if (far) { g.gl = 220; g.vert(x + l - wx * 1.6, h * 0.78, z - wz * 1.6, 0, 1, 0, 0, 0, 0.8); g.vert(x + l + wx * 1.6, h * 0.78, z + wz * 1.6, 0, 1, 0, 0, 0, 0.8); g.gl = 255; g.vert(x + l * 1.6, h * 1.04, z, 0, 1, 0, 0, 0, 1); g.tri3(q, q + 1, q + 2); continue; }
    // колос: узкий снизу, шире в середине, клонится в сторону; над ним ости
    const t = r.range(0, TAU), dx = Math.cos(t), dz = Math.sin(t), C = [[0, 0.76], [0.018, 0.86], [0.055, 0.95], [0.1, 1.01]].map(([o, y]) => [x + l + dx * o, h * y, z + dz * o]), W = [0.7, 1.75, 1.5, 0.35]; g.gl = 235;
    C.forEach(([X, Y, Z], e) => { for (const u of [-1, 1]) g.vert(X + u * wx * W[e], Y, Z + u * wz * W[e], 0, 1, 0, 0, 0, 0.72 + e * 0.09); }); for (let e = 0; e < 3; e++) { const a = q + e * 2; g.tri3(a, a + 1, a + 3); g.tri3(a, a + 3, a + 2); }
    for (const [e, u] of [[1, -1], [2, 1], [3, -0.4], [3, 0.5]]) { const [X, Y, Z] = C[e], v = g.n; g.gl = 255; g.vert(X - 0.0022, Y, Z, 0, 1, 0, 0, 0, 0.8); g.vert(X + 0.0022, Y, Z, 0, 1, 0, 0, 0, 0.8); g.vert(X + dx * 0.075 + u * wx * 3.4, Y + 0.13, Z + dz * 0.075 + u * wz * 3.4, 0, 1, 0, 0, 0, 1); g.tri3(v, v + 1, v + 2); }
  }
  return g;
}
