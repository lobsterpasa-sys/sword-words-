import { RNG } from '../../core/rng.js';
import { TAU, lerp, sat } from '../../core/math.js';
import { mixc } from '../../engine/geom.js';
import { tint } from '../city/kit.js';
import * as P from '../city/props.js';
import { kitAt, patch, pen } from './places.js';

// Подступы к городу: обоз торговца и загон у южных ворот, коновязь, штандарты вдоль дороги, кусты, цветы и плющ под стеной.
const DARK = '#5a4230', GOLD = '#d3a945', RED = '#a8322c';

export function gateside(env) {
  const r = new RNG('подступы' + env.plan.geo.seedStr), T = env.plan.trees, tree = (name, x, z, s = 1, v = 0) => T.push({ x, z, name, s, yaw: r.range(0, TAU), v });
  trader(env, r); hitching(env, r, 11.8, 160.2); for (const [x, z] of [[-2.2, 164], [7.4, 165], [-0.4, 174], [9.6, 175.5]]) standard(env, r, x, z);
  // загон с овцами слева от дороги, рядом стог и телега
  pen(env, r, -18, 171, 9.6, 6.4, 'sheep', 6); env.city.pets.push({ kind: 'dog', x: -5.6, z: 172, y: env.gy(-5.6, 172), yaw: 0.6, coat: 0, roam: 4 });
  { const K = kitAt(env, -11, 182, 1, 1, 0.9, r); P.cart(K.out.near, r, 'hay'); K.solid(-0.85, -1.25, 0.85, 1.25, -0.4, 1.05); K.done(); } for (const [x, z, s] of [[-15.4, 181.6, 1.15], [-18.6, 183.2, 0.9]]) { const K = kitAt(env, x, z, 1, 1, 0, r); P.hay(K.out.base, r, s * 1.2); K.solidC(0, 0, 1.0 * s, -0.5, 1.4 * s); K.done(); }
  // изгородь вдоль дороги за поворотом
  for (const L of [[[-3.4, 200], [-6.4, 209], [-9.6, 219], [-12.6, 229]], [[8.6, 206.4], [6.6, 214], [3.2, 224], [0.4, 232]]]) for (let i = 1; i < L.length; i++) { const [x0, z0] = L[i - 1], [x1, z1] = L[i], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, K = kitAt(env, mx, mz, 4, 4, 0, r); P.fence(K.out.near, [x0 - mx, z0 - mz], [x1 - mx, z1 - mz], env.gy(x0, z0) - K.y, env.gy(x1, z1) - K.y, r, 1); K.solidR(0, 0, Math.hypot(x1 - x0, z1 - z0) / 2 + 0.05, 0.07, Math.atan2(z0 - z1, x1 - x0), -0.8, 1.0); K.done(); }
  // деревья: дуб у дороги, липы за обозом, берёзы у загона
  for (const [n, x, z, s, v] of [['oak', -4.6, 180.4, 1.05, 0], ['linden', 23.5, 164.5, 1.35, 0], ['birch', 27, 171, 1.1, 1], ['oak', 25.5, 181, 1.15, 1], ['birch', -30.5, 166, 1.05, 0], ['birch', -32.4, 169.6, 0.9, 1], ['oak', -31, 180, 1.2, 0], ['apple', -24, 184.6, 1.0, 0], ['oak', 38, 172, 1.25, 0], ['poplar', 46, 166, 1.0, 0], ['oak', -46, 170, 1.3, 1], ['poplar', -55, 162, 1.05, 0], ['linden', 13.6, 192.6, 1.1, 0], ['bush', 21, 186, 1.0, 0], ['bush', -8.4, 185.4, 0.9, 1], ['rock', 9.8, 187.4, 0.55, 0], ['oak', 163, 24, 1.15, 0], ['linden', 166, -3.4, 1.2, 0], ['birch', 172, -8, 1.0, 1], ['oak', 175, 26, 1.0, 1], ['oak', -164, -8, 1.1, 0], ['birch', -166, 21, 1.05, 0], ['willow', -174, 20, 1.0, 0]]) tree(n, x, z, s, v);
  for (const [cx, cz, n, R] of [[-3.8, 184.6, 9, 1.9], [10.6, 181.6, 7, 1.5], [-2.8, 168.4, 7, 1.4], [15.2, 184.6, 8, 1.8], [-5.2, 163.2, 8, 1.7], [18.4, 163.6, 8, 1.8]]) flowers(T, r, cx, cz, n, R);
  verge(env, r); ivy(env, r);
}

/** Пятно цветов одного-двух видов. */
function flowers(T, r, cx, cz, n, R) { const k = [r.pick(['flower0', 'flower1', 'flower2', 'flower3']), r.pick(['flower0', 'flower2', 'lupin'])]; for (let i = 0; i < n; i++) { const a = r.range(0, TAU), d = Math.sqrt(r.next()) * R; T.push({ x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d, name: k[i % 3 ? 0 : 1], s: r.range(0.8, 1.35), yaw: a * 3, v: 0 }); } }

/** Наружный край стены: точка, единичный вектор вдоль и нормаль наружу. */
function* walls(env) { const L = env.plan.wall, n = L.length; for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n], len = Math.hypot(b.x - a.x, b.z - a.z); if (len < 16) continue; const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, s = env.plan.wallDist(mx - uz * 3, mz + ux * 3) < 0 ? 1 : -1; yield { a, len, ux, uz, nx: -uz * s, nz: ux * s }; } }

/** Полоса зелени под стеной: кусты, цветы, папоротник, камни. */
function verge(env, r) {
  const { geo, site, trees } = env.plan;
  for (const w of walls(env)) for (let t = 7; t < w.len - 7; t += r.range(3.2, 6.4)) {
    const d = r.range(2.3, 5.4), x = w.a.x + w.ux * t + w.nx * d, z = w.a.z + w.uz * t + w.nz * d, X = x + site.x, Z = z + site.z; if (geo.roadEdge(X, Z) < 2.4 || geo.riverEdge(X, Z) < 4 || env.gy(x, z) < 1 || env.gy(x, z) - env.gy(x + w.nx * 2, z + w.nz * 2) > 1.4) continue;
    const q = r.next(); if (q < 0.42) { trees.push({ x, z, name: 'bush', s: r.range(0.65, 1.2), yaw: r.range(0, TAU), v: r.int(0, 1) }); if (r.chance(0.5)) flowers(trees, r, x + w.ux * 1.9 + w.nx, z + w.uz * 1.9 + w.nz, 5, 1.1); } else if (q < 0.76) flowers(trees, r, x, z, r.int(5, 10), r.range(1, 1.9)); else if (q < 0.88) for (let i = 0; i < 3; i++) trees.push({ x: x + r.range(-1, 1), z: z + r.range(-1, 1), name: 'fern', s: r.range(0.8, 1.3), yaw: r.range(0, TAU), v: 0 }); else trees.push({ x, z, name: 'rock', s: r.range(0.35, 0.8), yaw: r.range(0, TAU), v: r.int(0, 2) });
  }
}

/** Плющ на стене: полог из листьев внахлёст с рваным верхним краем, внизу видны стволики. Гуще всего у ворот. */
function ivy(env, r) {
  const { geo, site } = env.plan, off = (y) => 0.05 + Math.max(0, (1.7 - y) / 2.7) * 0.75;
  for (const w of walls(env)) for (let t = 9; t < w.len - 9; t += r.range(9, 26)) {
    const x = w.a.x + w.ux * t, z = w.a.z + w.uz * t; if (r.chance(Math.min(...env.city.gates.map((G) => Math.hypot(G.x - x, G.z - z))) < 60 ? 0.12 : 0.45) || geo.riverEdge(x + site.x, z + site.z) < 3) continue;
    const K = kitAt(env, x + w.nx * 1.4, z + w.nz * 1.4, 2.4, 0.4, Math.atan2(w.nx, w.nz), r), g = K.out.base, H = r.range(2.6, 5.6), W = r.range(1.5, 3), lean = r.range(-0.22, 0.22), ph = r.range(0, 9), n = Math.round(W / 0.12), high = (q) => H * Math.sqrt(1 - q * q * 0.9) * (0.5 + 0.28 * Math.sin(q * 5 + ph) + 0.22 * Math.sin(q * 11 + ph * 2.3));
    g.mat('bark', '#5b4938'); for (let i = 0; i < 4; i++) { const q = r.range(-0.6, 0.6), y = Math.min(high(q) * 0.55, 1.5); if (y > 0.5) g.beam([q * W, -0.2, off(-0.2)], [q * W + lean * y, y, off(y)], 0.06, 0.05); }
    for (let c = 0; c <= n; c++) {
      const q = c / n * 2 - 1, top = high(q);
      for (let y = -0.05 + (c % 2) * 0.13; y < top; y += 0.26) {
        const k = sat(y / H), e = 1 - y / Math.max(top, 0.4), sz = lerp(0.2, 0.33, sat(e * 2.2)) * r.range(0.85, 1.2), u = q * W + lean * y + r.range(-0.06, 0.06), v = y + r.range(-0.05, 0.05), a = r.range(-0.6, 0.6), ca = Math.cos(a) * sz, sa = Math.sin(a) * sz, d = r.range(0, 0.05);
        const P = (m, l, o) => [u + m * ca - l * sa, v + m * sa + l * ca, off(v + l * sz) + d + o], tip = P(0, -0.68, 0.11), R = P(0.52, 0.12, 0.035), T = P(0, 0.5, 0.05), L = P(-0.52, 0.12, 0.035);
        g.mat('leaf', mixc('#39592b', '#7f9f45', sat(r.next() * 0.55 + k * 0.3 + (e < 0.15 ? 0.25 : 0)))); g.poly([tip, R, T]); g.poly([tip, T, L]);
      }
    }
    K.done();
  }
}

/** Штандарт на древке. */
function standard(env, r, x, z) { const K = kitAt(env, x, z, 0.3, 0.3, 0, r), g = K.out.base, C = K.out.cloth, H = 5.6; g.mat('ashlar', '#a59d8f'); g.cyl(0, -0.3, 0, 0.3, 0.22, 0.6, 8, { bottom: false }); g.mat('beam', '#e6dcc6'); g.cyl(0, 0.2, 0, 0.065, 0.045, H - 0.2, 6, { smooth: true }); g.mat('metal', GOLD, { gloss: 0.7 }); g.octa(0, H + 0.06, 0, 0.11); C.push().move(0, H - 1.15, 0).rotY(0.55); P.flag(C, 1.8, 1.05, RED, GOLD, 130); C.pop(); K.solidC(0, 0, 0.28, -0.3, H); K.done(); }

/** Коновязь с колодой и осёдланной лошадью. */
function hitching(env, r, x, z) {
  const K = kitAt(env, x, z, 2.2, 0.5, 0, r), N = K.out.near, h = (a, b) => env.gy(x + a, z + b) - K.y; N.mat('beam', DARK); for (const u of [-1.9, 0, 1.9]) N.boxc(u, h(u, 0) - 0.3, 0, 0.13, 1.42, 0.13, 'y'); N.beam([-2.1, 1.02, 0], [2.1, 1.02, 0], 0.1, 0.1); N.mat('fabric', '#cbb894'); N.beam([-0.95, 1.0, 0.06], [-0.95, 0.5, 0.1], 0.03, 0.03); N.push().move(0.95, h(0.95, 0.65), 0.62); P.trough(N, 1.5); N.pop(); K.solid(-2, -0.08, 2, 0.08, -0.5, 1.1); K.solid(0.2, 0.27, 1.7, 0.97, -0.4, 0.55);
  env.city.pets.push({ kind: 'horse', x: x - 0.95, z: z + 1.55, y: env.gy(x - 0.95, z + 1.55), yaw: Math.PI + 0.06, coat: 4, still: true, saddle: true }); K.done();
}

/** Обоз торговца: крытый фургон, прилавок, костёр с брёвнами, пасущаяся лошадь. */
function trader(env, r) {
  const x = 17, z = 170.5; patch(env, 14, 176, 4.2, 4.6, 0, 3); wagon(env, r, x, z, 2.62);
  { const X = 11.4, Z = 171.4, ry = -Math.PI / 2 + 0.32, K = kitAt(env, X, Z, 1.4, 1.05, ry, r), q = K.rect; P.stall(K.out.near, K.out.cloth, r, 'fruit'); K.solid(-1.36, 0.24, 1.36, 1.0, -0.5, 0.95); for (const e of [-0.95, 0.95]) K.solid(e - 0.32, -0.92, e + 0.32, -0.28, -0.5, 0.75); K.done(); env.city.vendors.push({ x: q.wx(0, -0.15), z: q.wz(0, -0.15), y: K.y, yaw: ry, kind: 'fruit', front: [q.wx(0, 1.75), q.wz(0, 1.75)] }); }
  { const X = 14.4, Z = 177.6, K = kitAt(env, X, Z, 2.5, 2.5, 0, r), N = K.out.near, h = (a, b) => env.gy(X + a, Z + b) - K.y; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; N.mat('ashlar', tint('#8a8378', r.range(0.85, 1.1))); N.octa(Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5, 0.17, 0.13); } N.mat('dirt', '#2a2522'); N.cyl(0, 0, 0, 0.42, 0.36, 0.05, 10); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; N.mat('bark', i % 2 ? '#4a3a2e' : '#5d4a3a'); N.beam([Math.cos(a) * 0.34, 0.05, Math.sin(a) * 0.34], [Math.cos(a + 2.7) * 0.08, 0.32, Math.sin(a + 2.7) * 0.08], 0.09, 0.09); }
    K.solidC(0, 0, 0.5, -0.3, 0.3); env.flames.push({ x: X, z: Z, y: K.y + 0.1, s: 0.6, w: 0.75, always: true }); env.lights.push({ fire: true, always: true, x: X, z: Z, y: K.y + 0.9, r: 10, k: 0.65 }); env.smoke.push({ x: X, z: Z, y: K.y + 0.9, always: true, size: 0.42 }); env.city.sounds.push({ kind: 'fire', x: X, y: K.y + 0.4, z: Z, r: 11 });
    for (const a of [0.9, 3.4]) { const u = Math.sin(a) * 1.75, v = Math.cos(a) * 1.75, y = h(u, v); N.push().move(u, y + 0.17, v).rotY(a).rotZ(Math.PI / 2); N.mat('bark', '#6d5643'); N.cyl(0, -0.8, 0, 0.21, 0.19, 1.6, 9, { smooth: true, top: false }); N.mat('planks', '#c9a271'); N.cyl(0, 0.79, 0, 0.19, 0.19, 0.01, 9); N.push().rotX(Math.PI); N.cyl(0, 0.79, 0, 0.2, 0.2, 0.01, 9); N.pop(); N.pop(); K.solidR(u, v, 0.8, 0.2, a, y - 0.3, y + 0.37); K.act(u, y + 0.39, v, { type: 'sit', label: 'Сесть у костра', ry: a + Math.PI }); } K.done(); }
  for (const [a, b, fn, R, H] of [[19.4, 174.2, (g) => P.barrel(g, r), 0.32, 0.84], [20.1, 173.7, (g) => P.barrel(g, r), 0.32, 0.84], [18.8, 174.9, (g) => P.crate(g, r), 0.33, 0.6], [13.4, 168.6, (g) => P.sack(g, r), 0.28, 0.5], [13.9, 168.9, (g) => P.sack(g, r), 0.28, 0.5], [12.9, 168.4, (g) => P.crate(g, r, 0.5), 0.28, 0.5]]) { const K = kitAt(env, a, b, 0.4, 0.4, r.range(0, 1.4), r); fn(K.out.near); K.solidC(0, 0, R, -0.4, H); K.done(); }
  env.city.pets.push({ kind: 'horse', x: 21.6, z: 178.6, y: env.gy(21.6, 178.6), yaw: 0.7, coat: 2, still: true, graze: true });
}

/** Крытый фургон на четырёх колёсах; оглобли смотрят вперёд, вдоль +Z. */
function wagon(env, r, x, z, ry) {
  const K = kitAt(env, x, z, 1, 2.2, ry, r), g = K.out.base, N = K.out.near, A = '#7f3b2e', C = '#d9cba9', W = 0.74, L = 1.65, n = 8, y0 = 1.28, arch = (s, w, h, dz) => Array.from({ length: n + 1 }, (_, j) => { const a = j / n * Math.PI; return [Math.cos(a) * w, y0 + Math.sin(a) ** 0.85 * h, s + dz]; });
  // короб, борта, полоса краски
  g.mat('planks', '#8f6f49'); g.box(-W, 0.74, -L, W, 0.82, L); for (const s of [-1, 1]) { const a = s * W, b = s * (W + 0.12); g.mat('planks', A); const out = [[a, 0.8, L], [a, 0.8, -L], [b, y0, -L], [b, y0, L]], q = s > 0 ? out : out.slice().reverse(); g.poly(q); g.mat('planks', '#6d5138', { ao: 0.7 }); g.poly(q.slice().reverse().map(([X, Y, Z]) => [X - s * 0.04, Y, Z])); g.mat('beam', GOLD); g.beam([b + s * 0.01, y0 - 0.02, -L], [b + s * 0.01, y0 - 0.02, L], 0.05, 0.06); g.beam([a + s * 0.012, 0.84, -L], [a + s * 0.012, 0.84, L], 0.03, 0.05); }
  for (const s of [-1, 1]) { g.mat('planks', tint(A, 0.9)); const q = [[-W, 0.8, s * L], [W, 0.8, s * L], [W + 0.12, y0, s * L], [-W - 0.12, y0, s * L]]; g.poly(s > 0 ? q : q.slice().reverse()); g.poly((s > 0 ? q.slice().reverse() : q).map(([X, Y, Z]) => [X, Y, Z - s * 0.04])); }
  // полог на дугах, слегка провисший между ними
  const rows = []; for (let i = 0; i <= 8; i++) { const t = i / 8, k = i % 2 ? 0.955 : 1; rows.push(arch(lerp(-L - 0.16, L + 0.16, t), (W + 0.15) * k, 1.12 * k, 0)); }
  for (const [inn, col] of [[0, C], [1, tint(C, 0.6)]]) { g.mat('fabric', col, inn ? { ao: 0.6 } : undefined); for (let i = 0; i < 8; i++) for (let j = 0; j < n; j++) { const q = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]].map(([X, Y, Z]) => (inn ? [X * 0.985, Y - 0.015, Z] : [X, Y, Z])); g.poly(inn ? q.reverse() : q); } }
  // торцы полога стянуты верёвкой: видно тёмное нутро
  for (const s of [-1, 1]) { const O = [...arch(s * (L + 0.16), W + 0.15, 1.12, 0), [-0.3, y0, s * (L + 0.16)], [0.3, y0, s * (L + 0.16)]], I = O.map(([X, Y, Z]) => [X * 0.44, lerp(y0 + 0.5, Y, 0.44), Z - s * 0.1]), m = O.length; g.mat('fabric', tint(C, 0.94)); for (let j = 0; j < m; j++) { const k = (j + 1) % m, q = [O[j], O[k], I[k], I[j]]; g.poly(s > 0 ? q : q.reverse()); } g.mat('fabric', '#3a2f26', { ao: 0.5 }); const d = I.map(([X, Y, Z]) => [X * 1.3, y0 + 0.5 + (Y - y0 - 0.5) * 1.3, Z - s * 0.06]); g.poly(s > 0 ? d : d.slice().reverse()); }
  // ходовая часть, оглобли, фонарь и ведро на боку
  g.mat('beam', DARK); for (const q of [-1.05, 1.05]) g.box(-0.86, 0.5, q - 0.06, 0.86, 0.62, q + 0.06); g.beam([0, 0.6, -1.4], [0, 0.6, 1.5], 0.12, 0.12); for (const s of [-1, 1]) g.beam([s * 0.44, 0.6, 1.6], [s * 0.38, 0.1, 3.5], 0.08, 0.08); g.box(-0.5, 0.86, L - 0.02, 0.5, 0.94, L + 0.42); for (const [q, R] of [[-1.05, 0.58], [1.05, 0.48]]) for (const s of [-1, 1]) g.at(s * 0.92, R + 0.03, q, Math.PI / 2, () => P.wheel(g, R, 10));
  N.mat('metal', '#33353a', { gloss: 0.3 }); N.beam([W + 0.12, y0 + 0.1, L - 0.2], [W + 0.4, y0 + 0.1, L - 0.2], 0.03, 0.03); N.box(W + 0.31, y0 - 0.2, L - 0.29, W + 0.49, y0 - 0.17, L - 0.11); N.box(W + 0.31, y0 + 0.02, L - 0.29, W + 0.49, y0 + 0.06, L - 0.11); N.mat('plain', '#e8c98a', { gloss: 0.4 }); N.box(W + 0.33, y0 - 0.17, L - 0.27, W + 0.47, y0 + 0.02, L - 0.13); N.push().move(-W - 0.26, 0.62, -0.1); P.bucket(N, false); N.pop();
  K.solid(-0.95, -L - 0.1, 0.95, L + 0.1, -0.4, 2.4); K.solidR(0, 2.6, 0.5, 0.95, 0, -0.4, 0.5); K.done();
}
