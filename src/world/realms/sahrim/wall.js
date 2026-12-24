import { RNG } from '../../../core/rng.js';
import { Rect, lerp, TAU } from '../../../core/math.js';
import { Kit } from '../../city/kit.js';
import { bench } from '../../city/props.js';
import { lathe, disc } from '../lorentia/piazza.js';
import { spot } from '../lorentia/stone.js';
import { ado, bri, pla, til, slab, wood, beam, flat, fab, gold, iron, arch, lift, around, soffit, rimOf, ablaq, band, iwan, merlon, crownOf, ribbed, DOME, finial, hang, star8, hangRug, no, SAND, PALE, LAP, TURQ, SAFF, WHITE, CLAY, AZUR } from './clay.js';
import { RAD, WALL, pol, out } from './const.js';

// Круглая стена Шафрабада: глиняные башни с беседками, ступенчатые зубцы, синий пояс и Лазурные ворота.

const { R, T, n: NT } = WALL, h2 = T / 2, RT = 3.9;
/** Отрезок стены между углами a0 и a1 (градусы). gaps — разрывы внутреннего парапета, доли длины в метрах от начала. */
function segment(env, a0, a1, e0, e1, gaps, Y) {
  const A = pol(R, a0), B = pol(R, a1), L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, n = Math.max(1, Math.ceil(L / 15)), gy = env.gy;
  for (let i = 0; i < n; i++) {
    const s0 = i ? L * i / n : 0, s1 = L * (i + 1) / n, m = (s0 + s1) / 2, cx = A[0] + ux * m, cz = A[1] + uz * m, len = s1 - s0;
    spot(env, cx, Y, cz, Math.atan2(-uz, ux) + Math.PI, (q) => { // +Z наружу, +X — против хода часов
      const g = q.base, N = q.near, x0 = -len / 2, x1 = len / 2, lo = Math.min(gy(...q.at(x0, h2)), gy(...q.at(x1, h2)), gy(...q.at(0, -h2)), gy(...q.at(x0, -h2)), gy(...q.at(x1, -h2))) - Y - 1.2, gm = gy(...q.at(0, h2 + 0.5)) - Y, r = new RNG('стена' + Math.round(cx * 7 + cz)), p1 = x1 - (i ? 0 : e0), p0 = x0 + (i < n - 1 ? 0 : e1);
      ado(g, 0.9, 0.92); g.quad([x0, lo, h2 + 1.1], [x1, lo, h2 + 1.1], [x1, gm + 2.6, h2 + 0.22], [x0, gm + 2.6, h2 + 0.22], 0.8, 0.8, 1, 1); ado(g, 1); g.quad([x0, gm + 2.6, h2 + 0.22], [x1, gm + 2.6, h2 + 0.22], [x1, 1.05, h2], [x0, 1.05, h2]); ado(g, 1.02, 0.95); g.quad([x1, lo, -h2 - 0.3], [x0, lo, -h2 - 0.3], [x0, 0, -h2], [x1, 0, -h2], 0.8, 0.8, 1, 1);
      slab(g, 0.96); g.quad([x0, 0, h2 - 0.5], [x1, 0, h2 - 0.5], [x1, 0, -h2], [x0, 0, -h2]); ado(g, 0.98); g.quad([p1, 0, h2 - 0.5], [p0, 0, h2 - 0.5], [p0, 1.05, h2 - 0.5], [p1, 1.05, h2 - 0.5], 0.7, 0.7, 1, 1); ado(g, 1.06); g.quad([p0, 1.05, h2], [p1, 1.05, h2], [p1, 1.05, h2 - 0.5], [p0, 1.05, h2 - 0.5]);
      crownOf(g, (u, v, d) => [p0 + u, v, h2 + d], p1 - p0, 1.05, { step: 1.62, k: 0.36, h: 0.86, d0: -0.5, d1: 0, mat: (G, k) => ado(G, k % 3 ? 1.02 : 0.97) });
      band(g, x0, -0.72, x1, -0.12, h2 + 0.115, [LAP, '#dcc79a', TURQ, WHITE]); bri(N, 0.86); for (const y of [-0.8, -0.06]) N.box(x0, y, h2, x1, y + 0.07, h2 + 0.17, 'zxX');
      // балки-леса торчат из глины рядами, пятна старой кладки
      wood(N, '#6b4a30'); for (let j = 0; j < 2; j++) for (let k = 0; k < 3; k++) { const x = x0 + (k + 0.5) * len / 3, y = -2.1 - j * 1.5; if (y > gm + 1) N.box(x - 0.06, y, h2, x + 0.06, y + 0.12, h2 + 0.5, 'z'); } for (let k = 0; k < 2; k++) { const x = r.range(x0 + 1, x1 - 1), y = r.range(gm + 2.9, -1.4), w = r.range(0.5, 1.1), h = r.range(0.3, 0.6), P = []; if (y > -1) continue; for (let j = 0; j < 9; j++) { const a = j / 9 * TAU, e = r.range(0.7, 1); const yy = y + Math.sin(a) * h * e, t = (1.05 - yy) / (1.05 - gm - 2.6); P.push([x + Math.cos(a) * w * e, yy, h2 + 0.22 * t + 0.012]); } bri(N, 0.86, 0.92, CLAY); N.poly(P); }
      q.box(x0, -h2 - 0.15, x1, h2 + 0.2, lo, 0, { floor: true }); q.box(p0, h2 - 0.5, p1, h2, 0, 1.6);
      // низкий парапет со стороны города
      let parts = [[x0, x1]]; for (const [a, b] of gaps || []) { const u = x1 - (b - s0), v = x1 - (a - s0); parts = parts.flatMap(([p, k]) => (v <= p || u >= k ? [[p, k]] : [[p, u], [v, k]].filter(([c, d]) => d - c > 0.2))); }
      for (const [a, b] of parts) { ado(g, 1.05); g.box(a, 0, -h2, b, 0.92, -h2 + 0.3, 'y' + (a === x0 ? 'x' : '') + (b === x1 ? 'X' : '')); q.box(a, -h2, b, -h2 + 0.3, 0, 0.95); }
    });
  }
}
/** Башня: оплывший ствол, площадка вровень с ходом, через одну — беседка с куполом. */
function tower(env, a, k, Y) {
  const [x, z] = pol(R, a), gy = env.gy, pav = k % 2 === 0; spot(env, x, Y, z, out(a), (q) => {
    const g = q.base, N = q.near, n = 16; let lo = 9; for (let i = 0; i < 8; i++) lo = Math.min(lo, gy(x + Math.cos(i * 0.785) * (RT + 1.3), z + Math.sin(i * 0.785) * (RT + 1.3)) - Y); lo -= 1; ado(g, 0.94, 0.92); lathe(g, [[RT + 1.3, lo], [RT + 0.35, lo + 4.2]], n); ado(g, 1); lathe(g, [[RT + 0.35, lo + 4.2], [RT, -1.0], [RT + 0.26, -0.62]], n); til(g, LAP); lathe(g, [[RT + 0.27, -0.62], [RT + 0.27, -0.14]], n); ado(g, 1.05); lathe(g, [[RT + 0.27, -0.14], [RT + 0.4, -0.06], [RT + 0.4, 0.02]], n); slab(g, 0.98); disc(g, RT + 0.1, 0.012, n);
    N.push(); for (let i = 0; i < n * 2; i++) { const t = (i + 0.5) / (n * 2) * TAU, c = Math.cos(TAU / n / 2) / Math.cos(TAU / n / 4); N.push().rotY(t); til(N, i % 2 ? TURQ : SAFF); star8(N, 0, -0.38, 0.19, (RT + 0.27) * c + 0.015); N.pop(); } N.pop();
    env.col.cyl(x, z, RT + 0.15, Y + lo, Y, { floor: true });
    // наружная дуга: парапет и зубцы, внутренняя: низкий бортик
    const arcOf = (b0, b1, H, th, m) => { const P = (t, r, y) => [Math.sin(t) * r, y, Math.cos(t) * r]; for (let i = 0; i < m; i++) { const s = lerp(b0, b1, i / m), t = lerp(b0, b1, (i + 1) / m), r1 = RT + 0.36, r0 = r1 - th; ado(g, 1.02); g.quad(P(s, r1, 0), P(t, r1, 0), P(t, r1, H), P(s, r1, H)); ado(g, 0.96); g.quad(P(t, r0, 0), P(s, r0, 0), P(s, r0, H), P(t, r0, H), 0.7, 0.7, 1, 1); ado(g, 1.07); g.quad(P(s, r1, H), P(t, r1, H), P(t, r0, H), P(s, r0, H)); if (!i) g.quad(P(s, r0, 0), P(s, r1, 0), P(s, r1, H), P(s, r0, H)); if (i === m - 1) g.quad(P(t, r1, 0), P(t, r0, 0), P(t, r0, H), P(t, r1, H)); const e = (s + t) / 2, w = (t - s) * RT / 2, C = q.at(Math.sin(e) * (r1 - th / 2), Math.cos(e) * (r1 - th / 2)); env.col.box(new Rect(C[0], C[1], w + 0.05, th / 2, q.ry + e), Y, Y + H + (H > 1 ? 0.55 : 0)); if (H > 1) { g.push().rotY(e).move(0, 0, r1 * Math.cos((t - s) / 2)); ado(g, 1.03); merlon(g, (u, v, d) => [u, v, d], 0, H, 0.56, 0.86, -th, 0); g.pop(); } } }, w = Math.asin((h2 - 0.02) / RT); arcOf(-Math.PI / 2 + w, Math.PI / 2 - w, 1.05, 0.5, 6); arcOf(Math.PI / 2 + w, Math.PI * 1.5 - w, 0.92, 0.3, 5);
    if (pav) { // беседка дозора
      const m = 6, rr = 2.35; for (let i = 0; i < m; i++) { const t = (i + 0.5) / m * TAU, X = Math.sin(t) * rr, Z = Math.cos(t) * rr; pla(g, 1.02); g.cyl(X, 0, Z, 0.19, 0.14, 2.5, 6, { smooth: true, top: false }); q.cyl(X, Z, 0.17, 0, 2.6); g.push().rotY(i / m * TAU).move(0, 2.5, rr * Math.cos(Math.PI / m)); const S = 2 * rr * Math.sin(Math.PI / m) / 2; pla(g, 1.0); g.box(-S - 0.1, 0.0, -0.16, S + 0.1, 0.42, 0.16, 'xX'); til(g, TURQ); g.quad([-S, 0.12, 0.17], [S, 0.12, 0.17], [S, 0.3, 0.17], [-S, 0.3, 0.17]); g.pop(); } pla(g, 0.9, 0.7); { const P = []; for (let i = m - 1; i >= 0; i--) { const t = (i + 0.5) / m * TAU; P.push([Math.sin(t) * (rr + 0.3), 2.52, Math.cos(t) * (rr + 0.3)]); } g.poly(P); } pla(g, 1.03); lathe(g, [[rr + 0.42, 2.92], [rr + 0.42, 3.04], [1.95, 3.1]], 12); ribbed(g, 1.95, DOME.melon, 12, { seg: 2, amp: 0.06, y: 3.08, mat: (G, j) => til(G, j === 1 ? LAP : TURQ) }); finial(g, 0, 3.08 + 1.95 * 1.27, 0, 0.62, false); hang(N, 0, 2.5, 0, 0.3, 0.9, k); q.light(0, 1.9, 0, { r: 8, k: 0.5, fire: true });
    } else { iron(N); N.cyl(0, 0, 0, 0.3, 0.12, 0.9, 7, { smooth: true }); lathe(N, [[0.12, 0.9], [0.52, 1.2], [0.56, 1.34], [0.44, 1.3]], 10); flat(N, '#2a1a12'); disc(N, 0.45, 1.24, 10); q.cyl(0, 0, 0.4, 0, 1.3); q.flame(0, 1.34, 0, { s: 0.75 }); q.light(0, 2.0, 0, { fire: true, r: 13, k: 0.8 }); }
    // тёмные бойницы
    for (const [t, y] of [[-0.6, -3.2], [0, -4.6], [0.6, -3.2]]) { N.push().rotY(t); const e = RT + 0.05 + (-y - 1) * 0.055; flat(N, '#20150e', { ao: 0.5 }); N.quad([-0.09, y, e + 0.06], [0.09, y, e + 0.06], [0.09, y + 1.1, e + 0.0], [-0.09, y + 1.1, e + 0.0]); ado(N, 1.1); for (const s of [-1, 1]) N.box(s > 0 ? 0.09 : -0.26, y - 0.1, e - 0.4, s > 0 ? 0.26 : -0.09, y + 1.25, e + 0.12, 'z'); N.pop(); }
  });
}
/** Глиняная лестница вдоль внутренней стороны стены: от угла a, dir — в какую сторону подниматься. */
function climb(env, a, dir, Y) {
  const w = 1.5, rr = R * Math.cos(Math.PI / NT) - h2 - w / 2 + 0.06, [x0, z0] = [0, 0], c = pol(rr, a), H = Y - env.gy(...c), len = H * 1.18, t = (a + dir * len / 2 / rr / RAD), mid = [c[0] + Math.cos(a * RAD) * dir * len / 2, c[1] + Math.sin(a * RAD) * dir * len / 2]; void x0; void z0; void t;
  spot(env, mid[0], Y - H, mid[1], -a * RAD + (dir > 0 ? 0 : Math.PI), (q) => { // +X — вверх по лестнице
    const g = q.base, n = Math.round(H / 0.215), s = dir > 0 ? -1 : 1; for (let i = 0; i < n; i++) { const p = -len / 2 + len * i / n, e = -len / 2 + len * (i + 1) / n, y = H * (i + 1) / n; ado(g, 0.92); g.quad([p, y - H / n, -w / 2], [p, y - H / n, w / 2], [p, y, w / 2], [p, y, -w / 2]); slab(g, 1); g.quad([p, y, w / 2], [e, y, w / 2], [e, y, -w / 2], [p, y, -w / 2]); ado(g, 0.98); for (const k of [-1, 1]) { const o = [[p, -0.9, k * w / 2], [e, -0.9, k * w / 2], [e, y, k * w / 2], [p, y, k * w / 2]]; g.poly(k > 0 ? o : o.reverse()); } } ado(g, 0.95); g.quad([len / 2, -0.9, w / 2], [len / 2, -0.9, -w / 2], [len / 2, H, -w / 2], [len / 2, H, w / 2]); void s; const R2 = new Rect(q.x, q.z, w / 2, len / 2, q.ry + Math.PI / 2); env.col.ramp(R2, Y - H, Y);
  });
}

const TW = 9.6; // башни ворот: расстояние от оси
/** Лазурные ворота: портал-айван между двумя башнями с куполами. Лицо наружу. */
function gate(env, Y) {
  const y0 = env.gy(0, -R), H = Y - y0, a = 2.6, ah = 5.9, sp = ah - a * 1.35, z1 = 3.0, z0 = -4.2, X = WALL.gate + 3.5, r = new RNG('ворота' + env.plan.geo.seedStr); spot(env, 0, y0, -R, Math.PI, (q) => {
    const g = q.base, N = q.near, A = lift(arch('point', a, 12), 0, sp), back = (x, y, z) => [-x, y, z0 - z]; // back — лицо к городу
    for (const G of q.all.concat(q.cloth)) G.push().move(0, 0, 6.0); const big = iwan(q, { w: 8.6, h: 12.1, W: 13.6, H: 14.6, dep: 2.4, t: 0.6, b: 1.15, field: LAP, tiers: 6, door: { w: a * 2, h: ah, open: true }, M: (G, k = 1, e = 1) => bri(G, k, e, '#dcbf8c') }); void big;
    crownOf(g, (u, v, d) => [-6.8 + u, v, d], 13.6, 14.6, { step: 1.24, h: 0.95, d0: -0.55, d1: 0, mat: (G, k) => (k % 2 ? til(G, TURQ) : til(G, LAP)) }); bri(g, 0.96, 1, '#dcbf8c'); g.quad([-6.8, 14.6, 0], [6.8, 14.6, 0], [6.8, 14.6, -3.0], [-6.8, 14.6, -3.0]); g.quad([6.8, H - 0.1, -3.0], [-6.8, H - 0.1, -3.0], [-6.8, 14.6, -3.0], [6.8, 14.6, -3.0]); band(g, -5.6, H + 3.4, 5.6, H + 4.5, 0.02, [LAP, '#e6d8b0', SAFF, WHITE], (x, y, z) => [-x, y, -3.0 - z]); { const D = lift(arch('point', 0.6, 6), 0, H + 1.7); for (const e of [-3.4, 0, 3.4]) { flat(g, '#241a14', { ao: 0.55 }); const P = (x, y, z) => [-x + e, y, -3.0 - z]; g.poly([[-0.6, H + 0.02], [0.6, H + 0.02], ...D].map(([x, y]) => P(x, y, 0.012))); til(N, TURQ); rimOf(N, D, H, 0.16, 0.05, P); } }
    for (const G of q.all.concat(q.cloth)) G.pop(); q.box(-6.8, 3.0, -3.7, 6.0, -1, 14.6); q.box(3.7, 3.0, 6.8, 6.0, -1, 14.6); q.box(-6.8, 3.0, 6.8, 3.9, ah, 14.6); for (const s of [-1, 1]) q.box(s > 0 ? a : -3.8, 3.0, s > 0 ? 3.8 : -a, 3.7, -1, 14.6);
    // проезд под стрельчатым сводом с подпружными арками
    pla(g, 0.98, 0.82, '#e0cda4'); soffit(g, A, -0.6, z1 + 0.02, z0, undefined); for (const z of [2.2, 0.2, -1.8]) { bri(g, 1.02, 0.95); const B = lift(arch('point', a - 0.2, 12), 0, sp); soffit(g, B, 0, z, z - 0.6); around(g, B, -a, a, 0, ah, (x, y) => [x, y, z]); around(g, B, -a, a, 0, ah, (x, y) => [-x, y, z - 0.6]); } for (const s of [-1, 1]) { til(g, TURQ); g.quad(...[[s * (a - 0.02), 0.5, z0], [s * (a - 0.02), 0.5, z1], [s * (a - 0.02), 0.92, z1], [s * (a - 0.02), 0.92, z0]].slice()[s > 0 ? 'slice' : 'reverse']()); }
    // лицо к городу: пояс изразцов, арка, часы дозора на площадке
    bri(g, 1, 1, '#dcbf8c'); around(g, A, -6.8, 6.8, -0.9, H, back); ado(g, 1); for (const s of [-1, 1]) { const p = [[-s * 6.8, -0.9, 0], [-s * X, -0.9, 0], [-s * X, H, 0], [-s * 6.8, H, 0]].map(([x, y, z]) => back(x, y, z)); g.poly(s < 0 ? p : p.reverse()); } til(g, LAP); rimOf(g, A, 0, 0.34, 0.09, back, ablaq(TURQ, WHITE)); band(g, -6.6, H - 0.95, 6.6, H - 0.2, 0.03, [LAP, '#e6d8b0', SAFF, WHITE], back); for (const s of [-1, 1]) band(g, s > 0 ? 5.7 : -6.6, 0.8, s > 0 ? 6.6 : -5.7, H - 1.0, 0.03, [TURQ, '#e6d8b0', LAP, SAFF], back); til(g, LAP); around(g, A.map(([x, y]) => [x * 1.14, y + 0.34]), -5.7, 5.7, sp + 0.34, H - 0.95, back, 0.02); 
    // площадка вровень с ходом стены
    slab(g, 0.98); g.quad([-X, H, 3.0], [X, H, 3.0], [X, H, z0], [-X, H, z0]); ado(g, 1.05); g.box(-X, H, z0, X, H + 0.92, z0 + 0.3, 'yxX'); q.box(-X, z0, X, z0 + 0.3, H, H + 0.95); for (const s of [-1, 1]) q.box(s > 0 ? a : -X, z0, s > 0 ? X : -a, 3.1, -1.2, H, { floor: true }); q.box(-a, z0, a, 3.1, ah - 0.2, H, { floor: true }); for (const s of [-1, 1]) { ado(g, 0.96); const p = [[s * X, -1.4, 3.0], [s * X, -1.4, z0], [s * X, H, z0], [s * X, H, 3.0]]; g.poly(s > 0 ? p : p.reverse()); }
    // башни
    for (const s of [-1, 1]) { const x = s * TW, z = 2.6, RR = 3.5, top = 13.2; for (const G of [g, N]) G.push().move(x, 0, z); ado(g, 0.95, 0.92); lathe(g, [[RR + 0.9, -1.4], [RR + 0.2, 3.4]], 20); ado(g, 1.02); lathe(g, [[RR + 0.2, 3.4], [RR, H - 0.4]], 20); for (const [y, h, c] of [[H - 0.4, 0.8, LAP], [top - 3.0, 0.5, TURQ], [top - 0.9, 0.7, LAP]]) { til(g, c); lathe(g, [[RR + 0.06, y], [RR + 0.06, y + h]], 20); } bri(g, 1.02, 1, '#dcbf8c'); lathe(g, [[RR, H + 0.4], [RR, top - 0.9]], 20); lathe(g, [[RR + 0.08, top - 0.2], [RR + 0.5, top + 0.12], [RR + 0.5, top + 0.3], [RR - 0.2, top + 0.32]], 20);
      for (let i = 0; i < 20; i++) { const t = (i + 0.5) / 20 * TAU; g.push().rotY(t).move(0, 0, (RR + 0.5) * Math.cos(Math.PI / 20)); ado(g, 1.04); merlon(g, (u, v, d) => [u, v, d], 0, top + 0.3, 0.4, 0.72, -0.4, 0); g.pop(); N.push().rotY(t).move(0, 0, RR * Math.cos(Math.PI / 20)); for (const [y, c, R2] of [[H, SAFF, 0.27], [top - 0.55, WHITE, 0.24], [top - 2.75, WHITE, 0.17]]) { til(N, c); star8(N, 0, y, R2, 0.08); } til(N, i % 2 ? TURQ : LAP); for (let j = 0; j < 4; j++) { const v = lerp(H + 0.9, top - 3.5, j / 3); N.poly([[0.2, v, 0.02], [0, v + 0.32, 0.02], [-0.2, v, 0.02], [0, v - 0.32, 0.02]]); } N.pop(); }
      pla(g, 1.02); lathe(g, [[2.7, top + 0.3], [2.6, top + 1.5]], 16); til(g, LAP); lathe(g, [[2.66, top + 1.5], [2.66, top + 1.9]], 16); ribbed(g, 2.6, DOME.onion, 16, { seg: 2, amp: 0.075, y: top + 1.88, mat: (G, j) => til(G, j === 2 || j === 5 ? LAP : j === 3 ? AZUR : TURQ) }); finial(g, 0, top + 1.75 + 2.6 * 1.8, 0, 0.95); for (const G of [g, N]) G.pop(); q.cyl(x, z, RR + 0.1, -1.5, top); q.cyl(x, z, 2.8, top, top + 4); }
    // створы, лавки стражи, фонари
    for (const s of [-1, 1]) { wood(N, '#7a4f30', { rot: 1 }); const x = s * (a - 0.24); N.box(Math.min(x, x + s * 0.12), 0.05, -3.9, Math.max(x, x + s * 0.12), 3.7, -2.0); gold(N); for (const y of [0.6, 1.6, 2.6]) for (let i = 0; i < 4; i++) N.octa(x - s * 0.02, y, -3.7 + i * 0.5, 0.06); const L = lift(arch('horse', 0.62, 8), 0, 1.7); void L; ado(N, 1.04); N.box(s > 0 ? a - 0.24 - 0.42 : -a + 0.24, 0, -0.35 + 0.0, s > 0 ? a - 0.24 : -a + 0.66, 0.46, 1.5, 'y'); q.box(s > 0 ? a - 0.66 : -a, -0.35, s > 0 ? a : -a + 0.66, 1.5, 0, 0.46); fab(N, s > 0 ? '#8f2f2a' : '#23456f'); N.box(s > 0 ? a - 0.64 : -a + 0.26, 0.46, -0.2, s > 0 ? a - 0.26 : -a + 0.64, 0.48, 1.35, 'y'); q.sit(s * (a - 0.44), 0.48, 0.6, -s * Math.PI / 2, 'Сесть на лавку'); }
    for (const z of [1.2, -0.9]) { hang(N, 0, ah - 0.3, z, 0.9, 1.35, z > 0 ? 0 : 1); q.light(0, 4.2, z, { r: 10, k: 0.75, c: [1.7, 1.05, 0.5] }); } q.flame(3.3, 3.0, 6.55, { s: 0.5 }); q.flame(-3.3, 3.0, 6.55, { s: 0.5 }); for (const s of [-1, 1]) { iron(N); lathe(N, [[0.05, 2.5], [0.24, 2.86], [0.27, 2.98]], 8, s * 3.3, 6.55); N.beam([s * 3.3, 2.6, 6.0], [s * 3.3, 2.75, 6.5], 0.06, 0.06); q.light(s * 3.3, 3.2, 7.2, { fire: true, r: 10, k: 0.6 }); }
    void r; void bench; void beam; void hangRug; void Kit; void no;
  });
  const rect = new Rect(0, -R, 9, 5, Math.PI); env.city.addGate({ id: 'лазурные', rect, y: y0, w: a + 0.04, h: ah, z: 2.6, arch: true, top: H });
}
/** Вся стена: ворота, башни, пролёты, лестницы наверх. */
export function* cityWall(env) {
  const Y = env.city.wallY = env.plan.site.base + WALL.H + 1.0, st = 360 / NT, g0 = Math.asin((WALL.gate + 3.5) / R) / RAD; gate(env, Y); yield [0.555, 'Ставим Лазурные ворота'];
  const inner = R * Math.cos(Math.PI / NT) - h2, STAIR = [[7.2, 1], [352.8, -1], [st * 7 + 3.4, 1], [st * 19 - 3.4, -1], [st * 12 + 3.4, 1]], gaps = {}; void inner;
  for (const [a, dir] of STAIR) { climb(env, a, dir, Y); const c = pol(R - h2 - 0.7, a), H = Y - env.gy(...c), e = a + dir * (H * 1.18) / (R - 2.4) / RAD, k = Math.floor(((e % 360) + 360) % 360 / st), s = k === 0 ? g0 : k * st, L0 = 2 * R * Math.sin((e - s) * RAD / 2); (gaps[k] ||= []).push(dir > 0 ? [L0 - 0.2, L0 + 1.4] : [L0 - 1.4, L0 + 0.2]); }
  for (let k = 0; k < NT; k++) { const a0 = k === 0 ? g0 : k * st, a1 = k === NT - 1 ? 360 - g0 : (k + 1) * st; if (k) tower(env, a0, k, Y); segment(env, a0, a1, k === 0 ? 0 : RT * 0.86, k === NT - 1 ? 0 : RT * 0.86, gaps[k], Y); if (k % 9 === 8) yield [0.56 + k * 0.0006, 'Лепим стену']; }
}
void PALE; void SAND; void AZUR;
