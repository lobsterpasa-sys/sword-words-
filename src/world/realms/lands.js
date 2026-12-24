import { TAU, clamp, lerp, sat, smooth, segDist2, spline, Path } from '../../core/math.js';

// Земля под четырьмя столицами: где стоит город, как срезаны террасы, где вода и подъёмы.
// Координаты внутри функций — местные: (0,0) — середина города, x — восток, z — юг.

/** Подъёмы и лестницы: точки [x, z, высота над base], w — половина ширины, sh — ширина откоса. */
const grade = (pts, w, o = {}) => ({ raw: pts, w, sh: o.sh ?? 4.4, ...o });
/** Сгладить линию подъёма, сохранив высоты. */
function bake(G, step = 2.5) {
  const flat = G.straight ? line(G.raw, step) : spline(G.raw.map((p) => [p[0], p[1]]), step), P = new Path(G.raw.map((p) => [p[0], p[1]]));
  let k = 0; G.pts = flat.map((q) => { // высота — по ближайшей точке исходной ломаной, не возвращаясь назад
    let best = Infinity, y = 0; const o = { t: 0, x: 0, z: 0 };
    for (let i = Math.max(1, k); i < Math.min(P.p.length, k + 3); i++) { const a = G.raw[i - 1], b = G.raw[i], d = segDist2(q[0], q[1], a[0], a[1], b[0], b[1], o); if (d < best - 1e-9) { best = d; y = lerp(a[2], b[2], o.t); k = Math.max(k, i); } }
    return [q[0], q[1], y];
  });
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const p of G.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  G.box = [x0 - G.w - G.sh, z0 - G.w - G.sh, x1 + G.w + G.sh, z1 + G.w + G.sh]; return G;
}
function line(pts, step) { const out = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) out.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); } out.push(pts[pts.length - 1].slice(0, 2)); return out; }
const SO = { t: 0, x: 0, z: 0 };
/** Врезать подъёмы в землю: h — высота без них (над уровнем моря). */
function carve(S, x, z, h) {
  for (const G of S.grades) {
    const b = G.box; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
    let bd = Infinity, y = 0; for (let i = 1; i < G.pts.length; i++) { const p = G.pts[i - 1], q = G.pts[i], d = segDist2(x, z, p[0], p[1], q[0], q[1], SO); if (d < bd) { bd = d; y = lerp(p[2], q[2], SO.t); } }
    const d = Math.sqrt(bd); if (d < G.w + G.sh) h = lerp(S.base + y, h, smooth(G.w, G.w + G.sh, d));
  }
  return h;
}
/** Высота ступеней или мостовой на подъёме (для лестниц): null — не на подъёме. */
export function gradeAt(S, x, z, pad = 0) {
  let best = null, bd = Infinity; for (const G of S.grades) { const b = G.box; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue; for (let i = 1; i < G.pts.length; i++) { const p = G.pts[i - 1], q = G.pts[i], d = segDist2(x, z, p[0], p[1], q[0], q[1], SO); if (d < bd && d < (G.w + pad) ** 2) { bd = d; best = { G, y: S.base + lerp(p[2], q[2], SO.t) }; } } }
  return best;
}
/** По какую сторону ломаной, идущей с запада на восток, лежит точка: + к югу, − к северу (м). */
export function side(L, x, z) {
  let bd = Infinity, s = 1; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], d = segDist2(x, z, a[0], a[1], b[0], b[1], SO); if (d < bd) { bd = d; s = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) > 0 ? 1 : -1; } } return Math.sqrt(bd) * s;
}
/** Ручей: русло с берегами. e — расстояние до кромки. */
function streamEdge(st, x, z) {
  const b = st.box; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) return 1e6;
  let best = 1e6; const P = st.pts; for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i]; if (Math.min(p[0], q[0]) - x > 70 || x - Math.max(p[0], q[0]) > 70 || Math.min(p[1], q[1]) - z > 70 || z - Math.max(p[1], q[1]) > 70) continue; const d = Math.sqrt(segDist2(x, z, p[0], p[1], q[0], q[1], SO)) - lerp(st.w[i - 1], st.w[i], SO.t); if (d < best) best = d; }
  for (const k of st.lakes) best = Math.min(best, Math.hypot(x - k[0], z - k[1]) - k[2]); return best;
}

// ---------------------------------------------------------------- Вальдмар: Рудхейм
// Горная чаша: три террасы поднимаются к чертогу у отвесной скалы.
export const VALD = {
  T: [0, 7.5, 15], W: 112,
  L1: [[-900, 38], [-140, 38], [-96, 45], [-60, 54], [-16, 60], [16, 60], [60, 55], [96, 49], [140, 44], [900, 44]],
  L2: [[-900, -47], [-140, -47], [-90, -47], [-50, -45], [-14, -40], [14, -40], [50, -45], [90, -49], [140, -51], [900, -51]],
  stream: [[-66, -134], [-65, -112], [-61, -78], [-59, -46], [-58, -30], [-57, 4], [-57, 38], [-57, 56], [-57, 74], [-59, 104], [-60, 134], [-61, 158], [-66, 184], [-84, 214]],
  pond: [-92, 226, 17], falls: [[-59, -46], [-57, 56]], pool: [-66, -137, 9],
  mounds: [[-80, -112, 6.2, 2.9], [-86, -96, 5.2, 2.3], [-75, -98, 4.4, 1.9], [-90.5, -82, 4.8, 2.1]], // курганы: x, z, радиус, высота
  width: (z) => lerp(lerp(118, 98, smooth(20, 165, z)), 84, smooth(-40, -140, z)) + Math.max(0, z - 172) * 0.55,
  gates: [-30, 62], // порталы святилища и рудника: у них скала стоит ровно
  cliff: (geo, S, x) => -147 - 5 * geo.nMisc.n((x + S.x) * 0.03, 3.3) * smooth(7, 19, Math.min(...VALD.gates.map((g) => Math.abs(x - g)))) - 0.0011 * x * x * 0.4,
};
const valdmar = {
  /** Где не растут дикие деревья и не лежат валуны: город, отвес скалы, берега ручья и пруда. */
  bare: (s, u, v, r) => (v > -166 && v < 178 && Math.abs(u) < VALD.width(v) + 1 + r) || Math.hypot(u - VALD.pond[0], v - VALD.pond[1]) < VALD.pond[2] + 3 + r || (v >= 178 && v < 216 && Math.abs(u + 61 + (v - 158) * 0.4) < 6 + r),
  /** Постоянный снег: в чаше города его приносит только время года. */
  snow: (s, u, v) => { const e = Math.max(Math.abs(u) - VALD.width(v), v - 176); return v < -140 ? 1 : 0.0 + smooth(-4, 26, e); },
  site(geo, rng) {
    const [ax, az] = geo.anchors[1]; let best = null;
    for (let i = 0; i < 700; i++) {
      const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * 1900, x = Math.round((ax + Math.cos(a) * d) / 64) * 64, z = Math.round((az + Math.sin(a) * d) / 64) * 64;
      if (!inside(geo, 1, x, z, 700) || geo.land(x, z) < 0.22) continue; const H = (lx, lz) => geo.natural(x + lx, z + lz);
      const c = (H(0, 0) + H(80, 60) + H(-80, 60) + H(0, 130)) / 4, S = [H(0, 300), H(20, 420), H(30, 540), H(20, 680), H(0, 820), H(-90, 620), H(120, 620)], n = (H(0, -340) + H(150, -400) + H(-150, -400) + H(0, -480)) / 4; let steep = 0; for (let k = 1; k < 5; k++) steep = Math.max(steep, Math.abs(S[k] - S[k - 1]) / 130); // к югу — спокойная долина для дороги
      const s = (S[0] + S[1] + S[2] + S[5] + S[6]) / 5, score = Math.max(0, 80 - (n - c)) * 1.1 + Math.abs(s - c + 4) * 1.5 + steep * 260 + Math.max(0, c - 110) * 0.8 + d * 0.01; if (!best || score < best.score) best = { x, z, score, c };
    }
    if (!best) best = { x: ax, z: az, c: 60 }; return { x: best.x, z: best.z, base: Math.round(clamp(best.c, 24, 150)) + 0.2, R0: 236, R1: 640 };
  },
  prepare(S) {
    const [, a, b] = VALD.T; S.stream = null; // ручей здесь каменный жёлоб, а не русло в земле
    S.grades = [
      grade([[0, 86, 0.9], [0, 82, 0.9], [0, 59, a], [0, 55, a]], 4.4, { straight: true, sh: 1.6, steps: 'stone', name: 'Нижняя лестница' }),
      grade([[0, -14, a], [0, -18, a], [0, -41, b], [0, -45, b]], 4.4, { straight: true, sh: 1.6, steps: 'stone', name: 'Верхняя лестница' }),
      grade([[26, 98, 0.5], [46, 95, 0.9], [66, 86, 2.4], [80, 71, 4.3], [84, 54, 6.0], [77, 40, 7.4], [60, 31, a], [40, 27, a]], 3.0, { name: 'Возчий подъём' }),
      grade([[-66, 13, a], [-78, 10, 7.7], [-90, -1, 9.2], [-95, -17, 11.2], [-92, -35, 13.2], [-82, -51, 14.8], [-68, -61, b], [-50, -66, b]], 3.0, { name: 'Рудный подъём' }),
    ].map((g) => bake(g));
    S.holes = [[-32, -150, -28, -146, b], [60, -150, 64, -148, b]]; // вход в святилище и рудник
    S.exit = [[0, 166], [3, 200], [8, 262], [14, 350], [18, 470]]; S.shut = (x, z) => z < 440 || Math.abs(x) > z * 0.9; // подход только с юга, по долине
  },
  ground(geo, S, x, z) {
    const n = geo.nMisc.n((x + S.x) * 0.021, (z + S.z) * 0.021), T = VALD.T, d1 = side(VALD.L1, x, z), d2 = side(VALD.L2, x, z);
    let h = S.base + 0.3 * n + 0.9 * smooth(150, 80, z) - 0.03 * Math.max(0, z - 170);
    const rough = 5 * geo.nMisc.n((x + S.x) * 0.045 + 9, (z + S.z) * 0.045), e = Math.abs(x) - VALD.width(z) + rough * smooth(170, 120, z) + 7 * geo.nMisc.n((x + S.x) * 0.012, (z + S.z) * 0.02 + 5) * smooth(165, 230, z), k = 1.4 + Math.max(0, e - 6) * 0.9; // в склонах террасы расплываются
    h = lerp(h, S.base + T[1] + 0.22 * n, smooth(k, -k, d1)); h = lerp(h, S.base + T[2] + 0.22 * n, smooth(k, -k, d2));
    h = carve(S, x, z, h);
    // жёлоб ручья: вода ниже мостовой, края закрывает каменная кладка
    let bd = Infinity; const P = VALD.stream; for (let i = 1; i < P.length; i++) { const d = segDist2(x, z, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], SO); if (d < bd) bd = d; }
    if (x < -66 && z < -70) for (const [mx, mz, R, H] of VALD.mounds) { const d = Math.hypot(x - mx, z - mz) / R; if (d < 1) h += H * (1 - d * d) ** 0.75; }
    h -= 1.5 * (1 - smooth(1.3, 2.7, Math.sqrt(bd))); const q = VALD.pool, w = VALD.pond; h -= 1.9 * (1 - smooth(q[2] - 2.4, q[2] + 0.4, Math.hypot(x - q[0], z - q[1]))) + 2.2 * (1 - smooth(w[2] - 5, w[2] + 1, Math.hypot(x - w[0], z - w[1])));
    // склоны чаши и отвесная скала на севере
    const open = smooth(150, 210, z); // к югу долина раскрывается
    if (e > 0) h += (Math.min(e, 14) * 1.35 + Math.max(0, e - 14) * 0.62) * lerp(1, 0.34, open);
    const c = VALD.cliff(geo, S, x) - z; if (c > 0) h = Math.max(h, S.base + T[2] + 44 * smooth(0, 7.5, c) + 9 * smooth(8, 40, c + rough) + Math.max(0, c - 14) * 0.34 + rough * smooth(6, 16, c));
    return h;
  },
};

// ---------------------------------------------------------------- Лорентия: Порто-Мираль
// Полукруглая гавань, от неё амфитеатром поднимаются улицы. Полярные координаты: d — метры от кромки
// причала вглубь берега, угол — от оси города (0 — восток, плюс — к югу).
const RAD = Math.PI / 180;
export const LOR = {
  H: [-118, 0], R: 92, Y: [2.6, 10, 17.6, 25.6], M: [56.5, 99, 139], street: [6, 78, 119, 159],
  walls: [[-61, 63], [-52, 50], [-41, 41]], // где стоят подпорные стены террас (градусы), дальше — пологие склоны
  ends: [-60.2, -49.4, -36.4], // северный край кладки: дальше стену прорезает возчий спуск
  pal: [45.6, 0, 16.1, 21.8, 3.9], // дворец, врезанный в склон: середина, полуразмеры по x и z, высота земли
  top: [158, 0, 21, 15, 25.7], // ровное место под собором
  stairs: [[13.5, 3], [36, 2], [57, 1]], // улицы-лестницы: угол и сколько террас проходит
  theatre: { d: 131, deg: 24.5, r0: 5.6, r1: 19 }, // открытый театр, вырезанный в верхнем склоне
  polar: (x, z) => [Math.hypot(x + 118, z) - 92, Math.atan2(z, x + 118)],
  at: (d, deg) => { const a = deg * RAD; return [-118 + (92 + d) * Math.cos(a), (92 + d) * Math.sin(a)]; },
  /** Дуга на удалении d между углами. */
  arc(d, a0, a1, step = 3) { const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) * RAD * (92 + d) / step)); return Array.from({ length: n + 1 }, (_, i) => LOR.at(d, lerp(a0, a1, i / n))); },
  /** Полуширина склона между террасами: у стены он крутой, за её концом расплывается. */
  half(k, deg) { const [a, b] = LOR.walls[k]; return 1.5 + 7 * smooth(0, 9, Math.max(a - deg, deg - b)); },
  /** Подъём рядов театра: высота земли под сиденьями; undefined — вне театра. */
  bowl(x, z, y0, y1) { const T = LOR.theatre, a = T.deg * RAD, [cx, cz] = LOR.at(T.d, T.deg), u = (x - cx) * Math.cos(a) + (z - cz) * Math.sin(a), r = Math.hypot(x - cx, z - cz); if (r > T.r1 + 1.6 || u < -0.6) return undefined; return r < T.r0 ? y0 : y0 + (y1 - y0) * (r - T.r0) / (T.r1 - T.r0); },
};
const lorentia = {
  bare: (s, u, v, r) => { const [d, a] = LOR.polar(u, v); return (d < 190 + r && Math.abs(a) < 1.42) || (Math.abs(v) < 44 + r && u > 0 && u < 192 + r) || s.seaEdge(u, v) < 3 + r; },
  site(geo, rng) {
    const [ax, az] = geo.anchors[4]; let best = null;
    for (let i = 0; i < 420; i++) {
      const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * 2300, x = Math.round((ax + Math.cos(a) * d) / 64) * 64, z = Math.round((az + Math.sin(a) * d) / 64) * 64;
      if (!inside(geo, 4, x, z, 520) || geo.land(x, z) < 0.03) continue; let sea = null;
      for (let k = -4; k <= 4 && !sea; k++) for (let q = 300; q < 4200; q += 100) { const t = Math.PI + k * 0.11, X = x + Math.cos(t) * q, Z = z + Math.sin(t) * q; if (geo.land(X, Z) < -0.045) { if (!sea || q < sea.q) sea = { q, x: X, z: Z }; break; } }
      if (!sea) continue; const H = (lx, lz) => geo.natural(x + lx, z + lz), e = (H(250, 0) + H(200, 160) + H(200, -160)) / 3, score = sea.q * 0.05 + d * 0.02 + Math.abs(e - 34) * 0.6 + Math.max(0, H(420, 0) - 90) * 0.4 + Math.abs(H(0, 330) - H(0, -330)) * 0.15; if (!best || score < best.score) best = { x, z, score, sea };
    }
    if (!best) { const x = ax - 900, z = az; best = { x, z, sea: { x: x - 2600, z } }; }
    // залив: от гавани до открытого моря, расширяется к устью
    const hx = best.x + LOR.H[0], hz = best.z, sx = best.sea.x, sz = best.sea.z, L = Math.hypot(sx - hx, sz - hz);
    geo.gulf = { ax: hx - 40, az: hz, bx: sx + (sx - hx) / L * 500, bz: sz + (sz - hz) / L * 500, r0: 96, r1: Math.min(900, 240 + L * 0.3) };
    return { x: best.x, z: best.z, base: 2.6, R0: 232, R1: 620, sea: true };
  },
  prepare(S) {
    const Y = LOR.Y.map((y) => y - S.base), at = LOR.at, P = (d, deg, y) => [...at(d, deg), y], G = S.grades = [];
    // улицы-лестницы от набережной вверх
    for (const s of [1, -1]) for (const [a, top] of LOR.stairs) for (let k = 0; k < top; k++) { const m = LOR.M[k]; G.push(grade([P(m - 15, a * s, Y[k]), P(m - 12, a * s, Y[k]), P(m + 12, a * s, Y[k + 1]), P(m + 15, a * s, Y[k + 1])], 2.4, { straight: true, sh: 1.2, steps: 'stone', a: a * s, k })); }
    // езжая дорога: от ворот вниз тремя длинными спусками по северному краю города
    const ramp = (k, a0, a1) => { const s0 = LOR.street[k + 1], s1 = k ? LOR.street[k] : 30, n = 8, pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push(P(lerp(s0, s1, smooth(0.02, 0.98, t)), lerp(a0, a1, t), lerp(Y[k + 1], Y[k], sat((t - 0.06) / 0.88)))); } G.push(grade(pts, 2.6, { ramp: k, sh: 3.4 })); };
    ramp(2, -31, -46); ramp(1, -45, -58); ramp(0, -57, -68); S.exit = [[160, 33], [186, 36], [250, 42]];
    for (const g of G) bake(g); S.seaEdge = (x, z) => { const g = this.geo.gulf, X = x + S.x, Z = z + S.z, l = Math.hypot(g.bx - g.ax, g.bz - g.az), t = clamp(((X - g.ax) * (g.bx - g.ax) + (Z - g.az) * (g.bz - g.az)) / (l * l), 0, 1); return Math.min(LOR.polar(x, z)[0], Math.hypot(X - lerp(g.ax, g.bx, t), Z - lerp(g.az, g.bz, t)) - lerp(g.r0, g.r1, t)); };
  },
  ground(geo, S, x, z) {
    const [d, a] = LOR.polar(x, z), n = geo.nMisc.n((x + S.x) * 0.021, (z + S.z) * 0.021), e = S.seaEdge(x, z), dg = a / RAD, deg = Math.abs(dg), Y = LOR.Y;
    const town = 1 - smooth(70, 82, deg); // у города берег отвесный (его закрывает кладка набережной), дальше — пляж
    if (e < 0) return lerp(Math.max(-7, e * 0.16), lerp(Y[0], Math.max(-7.5, -3.6 + e * 0.05), smooth(0, -2.4, e)), town);
    let h = Y[0]; for (let k = 0; k < 3; k++) { const w = LOR.half(k, dg); if (d < LOR.M[k] - w - 2) break; h = lerp(h, Y[k + 1], smooth(-w, w, d - LOR.M[k] + 0.35 * (w - 1.5) * n)); } h += Math.max(0, d - 178) * 0.09 + 0.14 * n * smooth(4, 18, d) * smooth(0, 6, Math.max(Math.abs(x - 5) - 25, Math.abs(z) - 25)); // набережная и площадь ровные
    const pad = (p, a0, a1) => { const q = Math.hypot(Math.max(0, Math.abs(x - p[0]) - p[2]), Math.max(0, Math.abs(z - p[1]) - p[3])); if (q < a1) h = lerp(p[4], h, smooth(a0, a1, q)); }; pad(LOR.pal, 0.3, 2.2); pad(LOR.top, 0.5, 14); // дворец врезан в склон, собор стоит на ровном
    if (d > 128 && d < 152 && dg > 17 && dg < 32) { const b = LOR.bowl(x, z, Y[2], Y[3]); if (b !== undefined) h = Math.min(h, b - 0.3); }
    h = carve(S, x, z, h);
    // за городом — пологий берег
    const wild = Math.min(e * 0.13, 5 + e * 0.05) + 1.4 * n * smooth(6, 40, e); return lerp(wild, h, town);
  },
};

// ---------------------------------------------------------------- Сахрим: Шафрабад
// Круглый глиняный город вокруг озера в пустыне.
export const SAH = { R: 146, lake: [2, 0, 25, 17], pal: [-86, 0, 27, 32, 2.6] };
const sahrim = {
  bare: (s, u, v, r) => Math.hypot(u, v) < SAH.R + 11 + r,
  site(geo, rng) {
    const [ax, az] = geo.anchors[3]; let best = null;
    for (let i = 0; i < 260; i++) {
      const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * 1500, x = Math.round((ax + Math.cos(a) * d) / 64) * 64, z = Math.round((az + Math.sin(a) * d) / 64) * 64;
      if (!inside(geo, 3, x, z, 700) || geo.land(x, z) < 0.2) continue; let mn = Infinity, mx = -Infinity, far = 0;
      for (let k = 0; k < 12; k++) { const h = geo.natural(x + Math.cos(k * 0.52) * 210 * ((k % 3 + 1) / 3), z + Math.sin(k * 0.52) * 210 * ((k % 3 + 1) / 3)); mn = Math.min(mn, h); mx = Math.max(mx, h); far = Math.max(far, geo.natural(x + Math.cos(k * 0.52) * 850, z + Math.sin(k * 0.52) * 850)); }
      const score = (mx - mn) * 1.4 + Math.max(0, 70 - (far - mx)) * 0.35 + d * 0.012; if (!best || score < best.score) best = { x, z, score, m: (mn + mx) / 2 };
    }
    if (!best) best = { x: ax, z: az, m: 30 }; return { x: best.x, z: best.z, base: Math.round(clamp(best.m, 14, 90)) + 0.2, R0: 215, R1: 520 };
  },
  prepare(S) {
    const p = SAH.pal; S.grades = [grade([[-40, 0, 0], [-46, 0, 0.1], [-57, 0, p[4]], [-64, 0, p[4]]], 5.4, { straight: true, sh: 1.4, steps: 'sand', name: 'Дворцовая лестница' })].map((g) => bake(g, 1.5));
    S.exit = [[0, -150], [1.6, -178], [3, -206], [2, -234], [-12, -262]];
  },
  ground(geo, S, x, z) {
    const n = geo.nMisc.n((x + S.x) * 0.019, (z + S.z) * 0.019), r = Math.hypot(x, z), L = SAH.lake, p = SAH.pal; let h = S.base + 0.35 * n + 1.2 * smooth(40, 140, r);
    const e = (Math.hypot((x - L[0]) / L[2], (z - L[1]) / L[3]) - 1) * (L[2] + L[3]) / 2; h = lerp(S.base - 1.5, h, smooth(-3.5, 1.2, e)); if (e < -4) h -= 1.35 * (1 - smooth(-8.5, -4.5, e)) * smooth(5.4, 7.6, Math.hypot(x, z)) * (x > 0 ? smooth(2.2, 4.4, Math.abs(z)) : 1); // чаша озера, в стороне от беседки и моста — глубина
    const q = Math.hypot(Math.max(0, Math.abs(x - p[0]) - p[2]), Math.max(0, Math.abs(z - p[1]) - p[3])); h = lerp(S.base + p[4], h, smooth(0.6, 3.4, q)); // дворцовая терраса
    h = carve(S, x, z, h); const w = smooth(SAH.R + 8, SAH.R + 60, r); return h + w * (1.6 * geo.nHill.n((x + S.x) * 0.012, (z + S.z) * 0.02) + 0.4); // за стеной начинаются пески
  },
};

// ---------------------------------------------------------------- Тирнвальд: Листенхольм
// Лесной город: холм с королевским дубом, ручей в овраге, деревья-великаны.
export const TIR = {
  hill: [0, 0, 24, 50, 5.4],
  stream: [[196, -226], [150, -168], [112, -116], [90, -62], [80, -8], [54, 44], [6, 78], [-46, 98], [-96, 132], [-150, 186], [-206, 236]],
  // великаны: x, z, размер
  giants: [[-47, -36, 1.05], [-70, 8, 0.96], [-42, 47, 1.0], [38, -62, 1.02], [2, -84, 0.98], [52, 6, 0.92], [-96, -52, 1.0], [-104, 48, 0.94], [92, -106, 1.0], [118, -34, 1.05], [104, 40, 0.98], [58, 92, 1.0], [8, 122, 1.02], [-58, -108, 0.95]],
  // норные дома в склоне холма: угол, ширина, глубина; пол вырезан вровень с порогом
  spa: [130.4, 22, 5.2], burrows: [[288, 6.4, 6.0], [306, 6.0, 5.8], [324, 6.6, 6.2], [342, 6.0, 5.8], [2, 6.4, 6.0], [58, 6.2, 5.8], [82, 6.4, 6.0], [168, 6.0, 5.8], [196, 6.4, 6.0], [214, 6.2, 5.8], [232, 6.6, 6.2], [250, 6.0, 5.8]],
};
/** Земля Листенхольма без вырезов под норные дома. */
function forestGround(geo, S, x, z) {
  const n = geo.nMisc.n((x + S.x) * 0.017, (z + S.z) * 0.017), m = geo.nMisc.n((x + S.x) * 0.05 + 7, (z + S.z) * 0.05), r = Math.hypot(x, z), H = TIR.hill; let h = S.base + 1.1 * n + 0.3 * m + 1.4 * smooth(120, 220, r);
  h = lerp(S.base + H[4] + 0.12 * m, h, smooth(H[2], H[3], r + 2.4 * m)); h = carve(S, x, z, h);
  const e = streamEdge(S.stream, x, z); if (e < 34) h = Math.min(h, e < 0 ? Math.max(-1.7, e * 0.55) - 0.05 : e * (0.46 + e * 0.02)); const T = TIR.spa, d = Math.hypot(x - T[0], z - T[1]); if (d < T[2] + 3) h = d < T[2] + 0.2 ? lerp(S.base - 1.76, S.base - 0.3, smooth(T[2] - 1.7, T[2] + 0.2, d)) : lerp(S.base - 0.3, h, smooth(T[2] + 0.2, T[2] + 3, d)); return h;
}
const cuts = (geo, S) => TIR.burrows.map(([a, w, d]) => { const t = a * Math.PI / 180, s = Math.sin(t), c = -Math.cos(t), r = 45.6 - d / 2; return { x: s * r, z: c * r, s, c, hx: w / 2 + 1.1, hz: d / 2 + 1.1, y: forestGround(geo, S, s * 46.6, c * 46.6) - 0.04 }; });
const tirnwald = {
  bare: (s, u, v, r) => Math.hypot(u, v) < 157 + r || streamEdge(s.stream, u, v) < 1 + r,
  site(geo, rng) {
    const [ax, az] = geo.anchors[2]; let best = null;
    for (let i = 0; i < 260; i++) {
      const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * 1500, x = Math.round((ax + Math.cos(a) * d) / 64) * 64, z = Math.round((az + Math.sin(a) * d) / 64) * 64;
      if (!inside(geo, 2, x, z, 700) || geo.land(x, z) < 0.12) continue; let mn = Infinity, mx = -Infinity, s = 0; for (let k = 0; k < 12; k++) { const h = geo.natural(x + Math.cos(k * 0.52) * 260 * ((k % 3 + 1) / 3), z + Math.sin(k * 0.52) * 260 * ((k % 3 + 1) / 3)); mn = Math.min(mn, h); mx = Math.max(mx, h); s += h / 12; }
      const score = (mx - mn) * 0.8 + s * 0.7 + d * 0.01; if (!best || score < best.score) best = { x, z, score };
    }
    if (!best) best = { x: ax, z: az }; return { x: best.x, z: best.z, base: 6.4, R0: 225, R1: 760 };
  },
  prepare(S) {
    const P = spline(TIR.stream, 8), st = S.stream = { pts: P, w: P.map((_, i) => 3.4 + 0.9 * Math.sin(i * 0.35)), lakes: [[208, -262, 46], [-226, 262, 58]] }; let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } st.box = [x0 - 130, z0 - 130, x1 + 130, z1 + 130]; S.water = (x, z) => streamEdge(st, x, z);
    const H = TIR.hill[4]; S.grades = [
      grade([[-58, 6, 0.3], [-52, 5.5, 0.6], [-27, 2, H], [-20, 1, H]], 2.6, { sh: 3.4, steps: 'log', name: 'Западный всход' }), grade([[2, 58, 0.3], [2, 52, 0.6], [1, 27, H], [0, 20, H]], 2.8, { sh: 3.4, steps: 'log', name: 'Королевский всход' }), grade([[30, -48, 0.4], [27, -44, 0.7], [14, -23, H], [10, -17, H]], 2.2, { sh: 3.4, steps: 'log', name: 'Северный всход' }),
    ].map((g) => bake(g));
    S.exit = [[-152, 4], [-186, 6], [-250, 10]];
  },
  ground(geo, S, x, z) {
    let h = forestGround(geo, S, x, z); const r2 = x * x + z * z; if (r2 > 1150 && r2 < 2500) for (const c of (S.cuts ||= cuts(geo, S))) { const u = Math.abs((x - c.x) * c.c - (z - c.z) * c.s) - c.hx, v = Math.abs((x - c.x) * c.s + (z - c.z) * c.c) - c.hz; if (u > 2.4 || v > 2.4) continue; const d = Math.hypot(Math.max(0, u), Math.max(0, v)); if (d < 2.4) h = lerp(c.y, h, smooth(0.1, 2.4, d)); } return h;
  },
};

const LANDS = [null, valdmar, tirnwald, sahrim, lorentia];
/** Точка глубоко внутри королевства: до границы не меньше m метров (грубо). */
function inside(geo, k, x, z, m) { if (geo.riverFar(x, z) < 820) return false; for (const [a, b] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) if (geo.realmAt(x + a, z + b) !== k) return false; return true; }

/** Выбрать места для четырёх столиц. Порядок — как у королевств. */
export function planLands(geo, rng) {
  const L = []; for (let i = 1; i < 5; i++) { const D = LANDS[i]; D.geo = geo; const S = D.site(geo, rng.fork('столица' + i)); S.realm = i; S.def = D; S.grades = []; S.places = []; S.roads = []; D.prepare(S); L.push(S); } return L;
}
/** Высота с учётом города: h — природная. */
export function shapeLand(geo, S, x, z, h) {
  const dx = x - S.x, dz = z - S.z, r = Math.hypot(dx, dz); if (r >= S.R1) return h; const own = S.def.ground(geo, S, dx, dz);
  if (S.sea) { const e = S.seaEdge(dx, dz); if (e < 0) return r < S.R0 ? own : lerp(own, Math.min(h, own + 2), smooth(S.R0, S.R1, r)); }
  h = lerp(own, S.water ? Math.max(h, 1.6) : h, smooth(S.R0, S.R1, r)); if (S.water) { const e = S.water(dx, dz); if (e < 60) h = Math.min(h, e < 0 ? Math.max(-1.7, e * 0.55) - 0.05 : e * (0.46 + e * 0.02)); } return h;
}

// ---------------------------------------------------------------- большие дороги
/** Путь по карте высот от a к b: в обход круч и воды. Возвращает точки через ~90 м. */
export function route(geo, a, b, block, bad = []) {
  const st = 64, x0 = Math.min(a[0], b[0]) - 1600, z0 = Math.min(a[1], b[1]) - 1600, nx = Math.ceil((Math.abs(a[0] - b[0]) + 3200) / st), nz = Math.ceil((Math.abs(a[1] - b[1]) + 3200) / st), N = nx * nz;
  const H = new Float32Array(N).fill(NaN), X = (i) => x0 + (i + 0.5) * st, Z = (j) => z0 + (j + 0.5) * st, at = (p) => clamp(Math.floor((p[0] - x0) / st), 0, nx - 1) + nx * clamp(Math.floor((p[1] - z0) / st), 0, nz - 1), h = (k) => { let v = H[k]; if (v !== v) v = H[k] = geo.shaped(X(k % nx), Z((k / nx) | 0)); return v; };
  const g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), heap = [], A = at(a), B = at(b), est = (k) => Math.hypot(k % nx - B % nx, ((k / nx) | 0) - ((B / nx) | 0)) * st;
  const push = (k, f) => { let i = heap.length; heap.push([f, k]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
  const D = []; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if ((i || j) && (Math.abs(i) !== Math.abs(j) || Math.abs(i) === 1) && (Math.abs(i) + Math.abs(j) !== 2 || (i && j))) D.push([i, j, Math.hypot(i, j) * st]);
  g[A] = 0; push(A, est(A)); let n = 0; while (heap.length && n++ < 200000) {
    const [f, k] = pop(); if (k === B) break; if (f > g[k] + est(k) + 1) continue; const i0 = k % nx, j0 = (k / nx) | 0;
    for (const [di, dj, L] of D) { const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= nx || j >= nz) continue; const q = j * nx + i, y = h(q); if (q !== B && (y < 2.4 || block(X(i), Z(j)) || (Math.abs(di) + Math.abs(dj) > 2 && block(X(i0) + di * st / 2, Z(j0) + dj * st / 2)))) continue; const sl = Math.abs(y - h(k)) / L, c = g[k] + L * (1 + 9 * sl + 170 * Math.max(0, sl - 0.1)) + Math.max(0, y - 120) * 0.3 + (bad.length && bad.some((p) => Math.abs(p[0] - X(i)) < 150 && Math.abs(p[1] - Z(j)) < 150) ? 260 : 0); if (c < g[q]) { g[q] = c; from[q] = k; push(q, c + est(q)); } }
  }
  if (from[B] < 0 && A !== B) return null; const out = []; for (let k = B; k >= 0; k = from[k]) out.push([X(k % nx), Z((k / nx) | 0)]); out.reverse(); out[0] = a.slice(0, 2); out[out.length - 1] = b.slice(0, 2);
  // спрямляем лесенку клеток
  for (let q = 0; q < 3; q++) for (let i = 1; i < out.length - 1; i++) { const p = [(out[i - 1][0] + 2 * out[i][0] + out[i + 1][0]) / 4, (out[i - 1][1] + 2 * out[i][1] + out[i + 1][1]) / 4]; if (!block(p[0], p[1]) && geo.shaped(p[0], p[1]) > 2 && geo.slopeN(p[0], p[1]) < 0.35) out[i] = p; } return out;
}
