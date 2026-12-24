import { RNG } from '../../../core/rng.js';
import { Rect, TAU, lerp } from '../../../core/math.js';
import { spot } from '../lorentia/stone.js';
import { NESTS, RD, RAD, PI, SW, SLOPE, pol, trunkR, stairR, stairAt, gap } from './const.js';
import { wood, plank, barkM, moss, flat, copper, face, skin, bough, lantern, tuft, shrooms, logBench, carvedLeaf, tint, GLOW, GOLD } from './wood.js';
import { tub } from './trim.js';

// Деревья-великаны: ствол с корнями, винтовая лестница, круглый помост с просветом у ствола, перила из жердей.

const BARK = ['#75624c', '#6c5a47', '#7a664e'];
/** Внешний край просвета в настиле: чуть шире лестницы. */
export const holeR = (n) => (n.legs ? 0 : stairR(n.Y - n.y0 - 2.55, n.s) + SW + 0.14);
/** Невидимая стенка вдоль перил. */
export const fence = (q, a, b, h = 1.08, lo = 0.3) => { const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz); q.env.col.box(new Rect(q.x + (a[0] + b[0]) / 2, q.z + (a[2] + b[2]) / 2, L / 2 + 0.03, 0.06, Math.atan2(-dz, dx)), q.y + Math.min(a[1], b[1]) - lo, q.y + Math.max(a[1], b[1]) + h); };

/** Перила из жердей по точкам pts [x, y, z]; o.solid — нужна ли опора, o.posts — рисовать ли крайние столбики. */
export function railing(q, pts, r, o = {}) {
  const g = q.near, F = q.far, c = o.c || '#7d674c', H = o.H || 1.0, n = pts.length; for (let i = 0; i < n; i++) {
    const [x, y, z] = pts[i]; if (!o.cut || i < n - 1) { wood(g, c, 0.94 + (i % 3) * 0.05); g.cyl(x, y - (o.drop || 0.28), z, 0.05, 0.042, H + 0.1 + (o.drop || 0.28), 5, { top: false }); wood(g, c, 1.2); g.cone(x, y + H + 0.1, z, 0.06, 0.09, 5); } if (!i) continue;
    const [a, b, d] = pts[i - 1], L = Math.hypot(x - a, z - d), w = r.range(-0.03, 0.03); wood(g, c, 1.1); g.beam([a, b + H, d], [x, y + H, z], 0.075, 0.07); wood(g, c, 0.96); g.beam([a, b + 0.16, d], [x, y + 0.16, z], 0.05, 0.05); const m = Math.max(1, Math.round(L / 0.95)), P = (t, v) => [lerp(a, x, t), lerp(b, y, t) + v, lerp(d, z, t)]; const N = q.fine || g; wood(N, c, 1.02); for (let j = 0; j < m; j++) { N.beam(P(j / m, 0.18 + w), P((j + 1) / m, H - 0.04), 0.028, 0.028); N.beam(P((j + 1) / m, 0.18), P(j / m, H - 0.04 + w), 0.024, 0.024); }
    wood(F, c, 1.05); F.quad2([a, b + H - 0.04, d], [x, y + H - 0.04, z], [x, y + H + 0.04, z], [a, b + H + 0.04, d]); F.quad2([a, b + 0.42, d], [x, y + 0.42, z], [x, y + 0.5, z], [a, b + 0.5, d]); F.quad2([x - 0.04, y, z], [x + 0.04, y, z], [x + 0.04, y + H, z], [x - 0.04, y + H, z]); if (o.solid !== false) fence(q, pts[i - 1], pts[i], H + 0.08);
  }
}
/** Точки по дуге от a до b (градусы) радиуса R на высоте y. */
export const arc = (R, a, b, y, step = 1.05) => { const n = Math.max(1, Math.round(Math.abs(b - a) * RAD * R / step)), P = []; for (let i = 0; i <= n; i++) { const [x, z] = pol(R, lerp(a, b, i / n)); P.push([x, y, z]); } return P; };

function trunk(q, n, r) {
  const g = q.base, s = n.s, H = n.Y - n.y0, c = BARK[n.i % 3], ph = r.next() * 6, m = 18; moss(g, 0.95); const M = [g.r, g.g, g.b]; barkM(g, c); const B = [g.r, g.g, g.b], col = (V) => (i, j) => { const a = j / m * TAU, k = Math.max(0, 1 - Math.max(0, V[i]) / 3.4) * (0.45 + 0.4 * Math.cos(a) + 0.2 * Math.sin(a * 3 + ph)); const t = Math.max(0, Math.min(0.85, k)); return [0, 1, 2].map((e) => lerp(B[e], M[e], t)); };
  const ring = (V, C, R) => V.map((v, i) => Array.from({ length: m }, (_, j) => { const a = j / m * TAU, e = Math.exp(-Math.max(0, v) / 1.1), k = R(v) * (1 + (n.legs ? 0.1 : 0.16) * e * Math.cos(5 * a + ph) + 0.045 * Math.cos(3 * a + ph * 2 + v * 0.16) + 0.03 * Math.sin(7 * a + ph)), [cx, cz] = C(v, i); return [cx + Math.sin(a) * k, v, cz + Math.cos(a) * k]; }));
  const lean = [r.range(-1, 1), r.range(-1, 1)], up = (v) => { const e = Math.max(0, v - H - 1.5) * 0.045; return [lean[0] * e, lean[1] * e]; };
  if (n.legs) { // арка: два ствола срослись над дорогой
    const V = [-1.4, 0, 0.6, 1.5, 3, 4.6, 6.2], U = [0.098, 0.995]; for (const e of [-1, 1]) skin(g, ring(V, (v) => { const d = e * (4.15 - 2.75 * Math.pow(Math.max(0, v) / 6.6, 1.7)); return [U[0] * d, U[1] * d]; }, (v) => (v < 0 ? 1.95 : 1.36 + 0.52 * Math.exp(-v / 0.9) + 0.14 * v / 6)), { col: col(V) });
    const T = [5.2, 6.2, 7.4, 9, 12, 16, 20.5, 25, 30]; skin(g, ring(T, (v) => up(v), (v) => (v < 6 ? 1.7 : v < 7 ? 2.7 : trunkR(v, s) * 1.06)), { col: () => B }); face(g, ring([5.2], () => [0, 0], () => 1.7)[0], [0, -1, 0]);
    for (const e of [-1, 1]) for (const [v0, v1, d, R] of [[-1, 2.2, 4.0, 1.62], [2.2, 4.2, 3.2, 1.45], [4.2, 6, 2.3, 1.5]]) q.cyl(U[0] * d * e, U[1] * d * e, R * s, v0, v1); q.cyl(0, 0, 2.6 * s, 6, H + 1);
  } else { const V = [-1.6, 0, 0.45, 1, 1.7, 2.8, 4.6, 7, 10, 13.5, 17, 21, 25.5, 30]; skin(g, ring(V, up, (v) => trunkR(v, s)), { col: col(V) }); q.cyl(0, 0, 4.1 * s, -1.5, 0.5); q.cyl(0, 0, 3.4 * s, 0.5, 1.3); q.cyl(0, 0, 2.95 * s, 1.3, 5); q.cyl(0, 0, 2.6 * s, 5, H + 3); }
  // корни расходятся там, где не мешают лестнице
  if (!n.legs) for (const o of [66, 118, 170, 222, 274, 326]) { const a = n.stair.a0 + n.stair.dir * (o + r.range(-7, 7)), P = (R, v) => { const [x, z] = pol(R * s, a + (R - 4) * r.range(-2, 2)); return [x, q.ground(x, z) + v, z]; }, L = r.range(6.6, 8.2); barkM(g, c, 0.96); bough(g, [[...pol(2.7 * s, a).flatMap((v, i) => (i ? [1.5, v] : [v])), 0.62], [...P(4.0, 0.62), 0.52], [...P(5.3, 0.24), 0.38], [...P(L, -0.16), 0.18]], 6, { tip: false }); const [x, z] = pol(4.9 * s, a), y = q.ground(x, z); q.env.col.box(new Rect(q.x + x, q.z + z, 0.42, 0.9 * s, PI - a * RAD), q.y + y - 0.6, q.y + y + 0.52, { floor: true }); if (r.chance(0.55)) { const [u, w] = pol(4.7 * s, a + 9); q.near.push().move(u, q.ground(u, w), w); shrooms(q.near, r.int(3, 6), r, 0.34); q.near.pop(); } for (let k = 0; k < 2; k++) { const p = P(r.range(3.9, 5.4), 0.6); tuft(q.near, p[0], p[1], p[2], 0.13, r); } }
  // сучья уходят в крону
  for (let i = 0; i < 7; i++) { const a = i / 7 * 360 + r.range(-14, 14) + n.i * 31, v = 14.6 + (i % 3) * 2.4 + r.range(-0.5, 0.5), P = (R, h, w) => { const [x, z] = pol(R * s, a + (R - 2) * 2.4); return [x, v + h, z, w * s]; }; barkM(g, c, 0.94); bough(g, [P(1.2, -0.7, 0.64), P(3.4, 1.7, 0.5), P(6.2, 3.7, 0.34), P(9.2, 6.6, 0.15)], 6, { tip: false }); if (i % 2) { barkM(g, c, 0.9); bough(g, [P(5.4, 3.2, 0.24), P(7.6, 3.6, 0.17), P(10.4, 4.6, 0.08)], 4, { tip: false }); } }
}

/** Лестница вокруг ствола. L — точки [угол°, радиус середины, высота], шаг по высоте st; inn(R, v) — внутренний край ступеней, W — полуширина. */
export function helix(q, L, dir, inn, r, o = {}) {
  const g = q.near, F = q.far, W = o.W || SW, st = o.st || 0.2, C = o.c || '#8c7050', N = L.length, T = o.trunk, at = (a, R, v) => { const [x, z] = pol(R, a); return [x, v, z]; };
  for (let i = 0; i < N - 1; i++) {
    const [a, R, v] = L[i], [b] = L[i + 1], e = b + dir * 6 / R, r0 = inn(R, v), r1 = R + W, v1 = v + st; plank(g, C, 0.92 + (i * 7 % 5) * 0.045, 1); face(g, [at(a, r0, v1), at(a, r1, v1), at(e, r1, v1), at(e, r0, v1)], [0, 1, 0]); wood(g, C, 0.8); const t = pol(1, a + 90 * dir); face(g, [at(a, r0, v1 - 0.09), at(a, r1, v1 - 0.09), at(a, r1, v1), at(a, r0, v1)], [-t[0], 0, -t[1]]); const u = pol(1, a); face(g, [at(a, r1, v1 - 0.09), at(e, r1, v1 - 0.09), at(e, r1, v1), at(a, r1, v1)], [u[0], 0, u[1]]); wood(g, C, 0.55, 0.6); face(g, [at(a, r0, v1 - 0.09), at(a, r1, v1 - 0.09), at(e, r1, v1 - 0.09), at(e, r0, v1 - 0.09)], [0, -1, 0]);
    if (T && i % (o.brace || 4) === 1 && v > 0.9) { barkM(g, '#6d5a45'); const k = T(Math.max(0, v - 1.1)); bough(g, [[...at(a, k * 0.94, v - 1.15), 0.09], [...at(a, (k + r1) / 2 + 0.1, v - 0.62), 0.07], [...at(a, r1 - 0.14, v + 0.08), 0.055]], 4, { tip: false }); }
  }
  for (let i = 0; i < N - 1; i += 4) { const j = Math.min(N - 1, i + 4), [a, R, v] = L[i], [b, S, w] = L[j], k = 0.12; plank(F, C, 0.9); const A = at(a, inn(R, v), v + k), B = at(a, R + W, v + k), D = at(b, S + W, w + k), E = at(b, inn(S, w), w + k); face(F, [A, B, D, E], [0, 1, 0]); wood(F, C, 0.6, 0.6); const dn = (p, h) => [p[0], p[1] - h, p[2]]; face(F, [dn(A, 0.14), dn(B, 0.14), dn(D, 0.14), dn(E, 0.14)], [0, -1, 0]); const u = pol(1, (a + b) / 2); wood(F, C, 0.8); face(F, [dn(B, 0.18), dn(D, 0.18), D, B], [u[0], 0, u[1]]); }
  // тетива снаружи (а у широкой лестницы и внутри) и перила
  const G = o.big ? q.base : g; for (const e of o.big ? [1, -1] : [1]) { barkM(G, '#7a654c'); for (let i = 0; i < N - 1; i += 2) { const j = Math.min(N - 1, i + 2), R = (p) => (e > 0 ? p[1] + W : inn(p[1], p[2]) + 0.05); G.beam(at(L[i][0], R(L[i]), L[i][2]), at(L[j][0], R(L[j]), L[j][2]), o.big ? 0.16 : 0.1, o.big ? 0.24 : 0.14); } }
  for (const e of o.both ? [1, -1] : [1]) { const R0 = [], h1 = L.findIndex((p) => p[2] > 0.5), R = (p) => (e > 0 ? p[1] + W - 0.02 : inn(p[1], p[2]) + 0.07); for (let i = Math.max(0, o.from ?? h1); i < N - 1; i += 2) { const p = L[i]; R0.push(at(p[0], R(p), p[2] + st)); } const p = L[N - 1]; R0.push(at(p[0], R(p), p[2])); railing(q, R0, r, { drop: 0.34 }); }
  // опоры под ногами: наклонные плитки по три ступени
  for (let i = 0; i < N - 1; i += 3) { const j = Math.min(N - 1, i + 3), [a, R, v] = L[i], [b, S, w] = L[j], c = (a + b) / 2, rr = (R + S) / 2, r0 = inn(rr, (v + w) / 2) - (o.both ? 0 : 0.25), r1 = rr + W, rm = (r0 + r1) / 2, [x, z] = pol(rm, c), hl = Math.abs(b - a) * RAD * r1 / 2 + 0.03; q.env.col.ramp(new Rect(q.x + x, q.z + z, (r1 - r0) / 2, hl, Math.atan2(dir * Math.cos(c * RAD), dir * Math.sin(c * RAD))), q.y + v + 0.14, q.y + w + 0.14, { th: 0.42 }); }
}
/** Продлить лестницу вниз, пока ступени не уйдут в землю. */
export function toGround(q, P, dir, slope = SLOPE, st = 0.2) { const L = P.map((p) => [...p]); for (let k = 1; k < 9; k++) { const [a, R, v] = L[0], u = v - st, b = a - dir * st / slope / R / RAD, [x, z] = pol(R, b); L.unshift([b, R + 0.05, u]); if (u < q.ground(x, z) - 0.12) break; } return L; }

function stair(q, n, r) {
  if (n.legs) return; const s = n.s, L = toGround(q, n.stair.P, n.stair.dir); helix(q, L, n.stair.dir, (R, v) => Math.max(trunkR(Math.max(0, v), s) * 0.96, R - SW - 0.5), r, { trunk: (v) => trunkR(v, s) }); n.steps = L;
}

/** Круглый настил: H — высота, rt — ствол, RD — край, hole — просвет {h0, a1, dir, rh}, stop — занятые дуги [угол, полуширина°]. Возвращает свободные дуги края. */
export function plate(q, r, o) {
  const g = q.base, { H, rt, RD: R1, hole, stop } = o, at = (a, R, v = H) => { const [x, z] = pol(R, a); return [x, v, z]; }, W = o.c || '#94754f', T = 0.3, span = o.span || 15, isHole = (a) => { if (!hole) return false; const t = (((a - hole.h0) * hole.dir) % 360 + 360) % 360; return t < (hole.a1 - hole.h0) * hole.dir - 1e-6; };
  const cut = new Set(); for (let a = 0; a < 360; a += span) cut.add(a); if (hole) for (const a of [hole.h0, hole.a1]) cut.add(((a % 360) + 360) % 360); const A = [...cut].sort((a, b) => a - b); A.push(A[0] + 360); const mid = hole ? hole.rh : (rt + R1) / 2;
  for (let i = 0; i < A.length - 1; i++) {
    const a = A[i], b = A[i + 1]; if (b - a < 0.05) continue; const m = (a + b) / 2, open = isHole(m), k = 0.95 + (Math.floor(a / 45) % 3) * 0.05, u = pol(1, m), inr = open ? mid : rt; plank(g, W, k); face(g, [at(a, R1), at(b, R1), at(b, mid), at(a, mid)], [0, 1, 0]); if (!open) face(g, [at(a, mid), at(b, mid), at(b, rt), at(a, rt)], [0, 1, 0]);
    wood(g, '#6b5138', 1.05); face(g, [at(a, R1, H - T), at(b, R1, H - T), at(b, R1), at(a, R1)], [u[0], 0, u[1]]); plank(g, '#5c4833', 1, 0.5); face(g, [at(a, R1, H - T), at(b, R1, H - T), at(b, inr, H - T), at(a, inr, H - T)], [0, -1, 0]); if (open) { wood(g, '#6b5138', 0.95); face(g, [at(a, mid, H - T), at(b, mid, H - T), at(b, mid), at(a, mid)], [-u[0], 0, -u[1]]); }
  }
  if (hole) for (const a of [hole.h0, hole.a1]) { const t = pol(1, a + 90 * hole.dir * (a === hole.a1 ? -1 : 1)); wood(g, '#6b5138', 0.95); face(g, [at(a, rt, H - T), at(a, mid, H - T), at(a, mid), at(a, rt)], [t[0], 0, t[1]]); }
  // балки под настилом и кольцевой обод
  const N = q.near, nb = o.beams || 16, ro = R1 - (o.hoop ?? 1.3); wood(N, '#5f4932'); for (let i = 0; i < nb; i++) { const a = (i + 0.5) * 360 / nb; N.beam(at(a, isHole(a) ? mid + 0.05 : rt, H - T - 0.09), at(a, R1 - 0.1, H - T - 0.09), 0.16, 0.18); } barkM(g, '#6d5842'); for (let i = 0; i < nb; i++) g.beam(at(i * 360 / nb, ro, H - T - 0.26), at((i + 1) * 360 / nb, ro, H - T - 0.26), 0.24, 0.24);
  // опоры настила: внешнее кольцо и внутренние дольки вокруг просвета
  const C = q.env.col, slab = (a, da, r0, r1) => { const [x, z] = pol((r0 + r1) / 2, a); C.box(new Rect(q.x + x, q.z + z, r1 * Math.tan(da * RAD) + 0.03, (r1 - r0) / 2, PI - a * RAD), q.y + H - 0.34, q.y + H, { floor: true }); }, e = span < 15 ? 7.5 : 15; for (let a = e; a < 360; a += e * 2) slab(a, e, mid - 0.02, R1 + 0.05); const lo = o.core ?? 0.4; if (!hole) for (let a = e; a < 360; a += e * 2) slab(a, e, lo, mid); else { const L = 360 - (hole.a1 - hole.h0) * hole.dir, k = Math.ceil(L / 14), d = L / k; for (let i = 0; i < k; i++) slab(hole.a1 + hole.dir * (i + 0.5) * d, d / 2, lo, mid); }
  // перила: по краю между домами и мостами, вокруг просвета
  const E = stop.map(([a, w]) => [((a - w) % 360 + 360) % 360, w * 2]).sort((a, b) => a[0] - b[0]), gaps = []; if (!E.length) { railing(q, arc(R1 - 0.1, 0, 360, H), r, { drop: 0.3 }); gaps.push([0, 360]); } for (let i = 0; i < E.length; i++) { const a = E[i][0] + E[i][1], b = E[(i + 1) % E.length][0] + (i === E.length - 1 ? 360 : 0); if (b - a > 1.5) { railing(q, arc(R1 - 0.1, a, b, H), r, { drop: 0.3 }); gaps.push([a, b]); } }
  if (hole) { const { h0, a1, dir, rh } = hole; railing(q, arc(rh + 0.02, h0, a1 - dir, H), r, { drop: 0.3 }); const p = at(h0, rt + 0.15), b = at(h0, rh + 0.02); railing(q, [p, [(p[0] + b[0]) / 2, H, (p[2] + b[2]) / 2], b], r, { drop: 0.3, cut: true }); } return gaps;
}
function deck(q, n, r) {
  const g = q.base, H = n.Y - n.y0, at = (a, R, v = H) => { const [x, z] = pol(R, a); return [x, v, z]; }, stop = [...n.homes.map((h, i) => [h, Math.asin(((n.wide?.[i] ?? 5.8) / 2 + 0.03) / (RD - 0.08)) / RAD]), ...n.ports.map((p) => [p, Math.asin(1.02 / RD) / RAD])];
  n.gaps = plate(q, r, { H, rt: trunkR(H, n.s) * 0.95, RD, hole: n.legs ? null : { ...n.stair, rh: holeR(n) }, stop, core: n.legs ? 0 : 0.4 });
  for (let i = 0; i < 9; i++) { const a = i * 40 + 6 + n.i * 13, busy = stairAt(n, a), v = [H - 3.6, H - 3.0, H - 4.4, H - 5.4, H - 6.4].find((t) => !busy.some((e) => t + 1.2 > e - 0.6 && t - 0.3 < e + 2.2)); if (v === undefined || n.homes.some((h) => gap(a, h) < 11)) continue; barkM(g, '#7a654e'); const R = trunkR(v, n.s); bough(g, [[...at(a, R * 0.86, v), 0.24], [...at(a, (R + 6) / 2 - 0.1, (v + H - 0.6) / 2 - 0.25), 0.2], [...at(a, 6.1, H - 0.5), 0.17]], 6, { tip: false }); }
}
/** Лавки, фонари, кадки и дощечка с именем — на свободной кромке. */
function dress(q, n, r) {
  const H = n.Y - n.y0, N = q.near, gaps = n.gaps.filter(([a, b]) => b - a > 15).sort((a, b) => b[1] - b[0] - a[1] + a[0]); gaps.forEach(([a, b], i) => {
    const m = (a + b) / 2, [x, z] = pol(RD - 0.5, m), ry = -m * RAD; if (i % 3 === 0 && b - a > 17) { N.push().move(x, H, z).rotY(ry); logBench(N, 1.5, '#8f7350'); N.pop(); q.env.col.box(new Rect(q.x + x, q.z + z, 0.75, 0.2, ry), q.y + H, q.y + H + 0.44); for (const e of [-0.38, 0.38]) q.act(x + Math.cos(ry) * e, H + 0.46, z - Math.sin(ry) * e, { type: 'sit', label: 'Сесть на лавку', ry }); }
    else { N.push().move(x, H, z); tub(N, r, 0.28); N.pop(); q.cyl(x, z, 0.3, H, H + 0.6); }
  });
  // фонари на гнутых ветках над перилами
  const spots = [...n.ports.map((p) => p + 9.5), ...gaps.slice(0, 2).map(([a]) => a + 1)]; spots.forEach((a, i) => { if (n.homes.some((h) => gap(h, a) < 24)) a = n.ports[i] !== undefined ? n.ports[i] - 9.5 : a; if (n.homes.some((h) => gap(h, a) < 23.4)) return; const p = (R, v) => { const [x, z] = pol(R, a); return [x, H + v, z]; }, L = p(RD - 0.72, 2.3); barkM(N, '#7a654c'); bough(N, [[...p(RD - 0.08, -0.2), 0.075], [...p(RD - 0.02, 1.4), 0.06], [...p(RD - 0.2, 2.25), 0.045], [...p(RD - 0.72, 2.36), 0.028]], 5); N.push().move(...L); lantern(N, 1.05); N.pop(); q.far.push().move(...L); flat(q.far, '#e6e08a', { em: 2 }); q.far.octa(0, -0.3, 0, 0.15, 0.2); q.far.pop(); q.light(L[0], L[1] - 0.3, L[2], { fire: true, r: 8.5, k: 0.6, c: GLOW }); });
  // гирлянда светляков под кроной
  for (let i = 0; i < 5; i++) { const a = i * 72 + 20 + n.i * 9, [x, z] = pol(4.9 + (i % 2) * 0.9, a), y = H + r.range(3.4, 5.4); wood(N, '#8f7f5e'); N.quad2([x - 0.008, y, z], [x + 0.008, y, z], [x + 0.008, 17.4, z], [x - 0.008, 17.4, z]); N.push().move(x, y, z); lantern(N, 0.9); N.pop(); q.far.push().move(x, y, z); flat(q.far, '#e6e08a', { em: 2 }); q.far.octa(0, -0.28, 0, 0.14, 0.18); q.far.pop(); }
  // резная дощечка на стволе: имя гнезда
  const a = n.legs ? 90 : n.stair.a1 + n.stair.dir * 34, R = trunkR(H + 1.6, n.s) + 0.06, [x, z] = pol(R, a), ry = PI - a * RAD; N.push().move(x, H + 1.62, z).rotY(ry); plank(N, '#a8865a'); N.box(-0.52, -0.2, -0.05, 0.52, 0.2, 0.05, 'z'); wood(N, '#5c452e'); for (const e of [-1, 1]) N.box(-0.56, e * 0.2 - 0.025, -0.04, 0.56, e * 0.2 + 0.025, 0.07, 'z'); N.push().move(-0.34, -0.13, 0.05); carvedLeaf(N, 0.17, 0.27, GOLD); N.pop(); wood(N, '#46331f'); for (let i = 0; i < 6; i++) { const u = -0.12 + i * 0.1; N.box(u, -0.06, 0.05, u + 0.055, 0.06 - (i % 3) * 0.02, 0.056, 'z'); } N.pop(); n.board = [x, H + 1.6, z, ry];
}

export function* nests(env) {
  const city = env.city, T = city.trails ||= []; for (const n of NESTS) {
    n.wide = n.homes.map((a) => env.plan.houses.find((h) => h.perch === n && h.ang === a)?.w); const r = new RNG(`великан ${n.i}` + env.plan.geo.seedStr); spot(env, n.x, n.y0, n.z, 0, (q) => { trunk(q, n, r); stair(q, n, r); deck(q, n, r); dress(q, n, r); }); const w = (R, a, y) => { const [x, z] = pol(R, a); return [n.x + x, n.z + z, y ?? env.gy(n.x + x, n.z + z)]; }, rr = 5.82;
    T.push(n.loop = { p: Array.from({ length: 24 }, (_, i) => w(rr, i * 15, n.Y)), loop: true, w: 0.7 }); if (!n.legs) { const L = n.steps, { dir, a1 } = n.stair, p = [w(L[0][1] + 0.1, L[0][0] - dir * 16), w(L[0][1], L[0][0] - dir * 6)]; for (let i = 2; i < L.length; i += 7) p.push(w(L[i][1] - 0.05, L[i][0], n.y0 + L[i][2] + 0.14)); p.push(w(stairR(n.Y - n.y0, n.s), a1 + dir * 4, n.Y), w(4.5, a1 + dir * 18, n.Y)); T.push({ p, both: true, w: 0 }); }
    if (n.i % 4 === 3) yield n.i;
  }
}
void TAU; void copper; void tint;
