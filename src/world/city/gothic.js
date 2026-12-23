import { Kit, boxOn, tint, EM } from './kit.js';
import { Rect, TAU, lerp } from '../../core/math.js';

// Детали большой архитектуры: стрельчатые окна с витражами, роза, контрфорсы, винтовые подъёмы, своды.

const GLASS = ['#b8342e', '#2d5fa8', '#d9a532', '#3f8a55', '#7a3f8f', '#d8662e', '#3a8fb0', '#efe2b8'];
/** Полуширина проёма на высоте v. */
export function halfAt(h, v) {
  const r = h.w / 2; if (!h.arch) return r; const k = h.arch === 'point' ? 1.35 : 1, vs = h.v + h.h - r * k; if (v <= vs) return r; const y = Math.min(0.9999, (v - vs) / (r * k));
  return h.arch === 'point' ? r * Math.sqrt(Math.max(0, 1 - y ** (2 / 0.86))) : r * Math.sqrt(1 - y * y);
}
/** Витраж из цветных стёкол в проёме h; P — плоскость стены, d — глубина, inner — обращён внутрь. */
export function stained(g, P, h, d, inner, rng, pal = GLASS) {
  const c = h.u + h.w / 2, rows = Math.max(4, Math.round(h.h / 0.46)), cols = Math.max(2, Math.round(h.w / 0.36)), main = rng.pick(pal), sec = rng.pick(pal.filter((x) => x !== main)), gold = '#e2b64a', pale = '#f0e6c4', L = 0.022;
  const quad = (a, b, e, f) => { const q = [P(...a, d), P(...b, d), P(...e, d), P(...f, d)]; g.poly(inner ? q.reverse() : q); };
  for (let i = 0; i < rows; i++) {
    const v0 = h.v + h.h * i / rows, v1 = h.v + h.h * (i + 1) / rows, w0 = halfAt(h, v0), w1 = halfAt(h, v1 - (i === rows - 1 ? 0.02 : 0)); if (w0 < 0.05) continue;
    for (let j = 0; j < cols; j++) {
      const a = j / cols * 2 - 1, b = (j + 1) / cols * 2 - 1, m = Math.abs((a + b) / 2), edge = j === 0 || j === cols - 1, dia = (i + Math.round(m * cols / 2)) % 4; let col = edge ? (i % 2 ? main : sec) : dia === 0 ? gold : dia === 2 ? pale : i % 3 ? tint(main, 1.12) : sec;
      if (rng.chance(0.08)) col = rng.pick(pal); g.mat('plain', col, { em: EM.stained, gloss: 0.3 });
      const p = [[c + a * w0 + L, v0 + L], [c + b * w0 - L, v0 + L], [c + b * w1 - L, v1 - L], [c + a * w1 + L, v1 - L]]; if (p[1][0] - p[0][0] < 0.02) continue; if (p[2][0] - p[3][0] < 0.01) { p[2][0] = p[3][0] = c + (a + b) / 2 * w1; }
      quad(...p);
    }
  }
}
/** Стрельчатое окно: витраж, свинец, каменный переплёт. Работает и в наружном, и во внутреннем проходе. */
export function gothicWindow(K, W, h, rng, o = {}) {
  const st = o.stone || '#c4baa8', t = o.t ?? 0.7, P = W.P, D = -t * 0.45, seed = rng.fork(Math.round(h.u * 100 + h.v * 7)), pts = [], N = 16, r = h.w / 2, k = h.arch === 'point' ? 1.35 : 1, vs = h.v + h.h - r * k;
  pts.push([h.u, h.v], [h.u + h.w, h.v]); for (let i = 0; i <= N; i++) { const v = lerp(vs, h.v + h.h, i / N); pts.push([h.u + r + halfAt(h, v), v]); } for (let i = N - 1; i >= 0; i--) { const v = lerp(vs, h.v + h.h, i / N); pts.push([h.u + r - halfAt(h, v), v]); }
  const c = h.u + r, bars = (g, inner) => { // средник, две малые арки и кольцо
    const f = inner ? (u, v, d) => P(2 * c - u, v, D - 0.03 - d) : (u, v, d) => P(u, v, D + 0.03 + d); g.mat('ashlar', st); const b = (a0, b0, a1, b1, w = 0.09) => { const du = a1 - a0, dv = b1 - b0, l = Math.hypot(du, dv) || 1, nu = -dv / l * w / 2, nv = du / l * w / 2; g.poly([f(a0 - nu, b0 - nv, 0.09), f(a1 - nu, b1 - nv, 0.09), f(a1 + nu, b1 + nv, 0.09), f(a0 + nu, b0 + nv, 0.09)]); g.poly([f(a0 + nu, b0 + nv, 0.09), f(a1 + nu, b1 + nv, 0.09), f(a1 + nu, b1 + nv, 0), f(a0 + nu, b0 + nv, 0)]); g.poly([f(a1 - nu, b1 - nv, 0.09), f(a0 - nu, b0 - nv, 0.09), f(a0 - nu, b0 - nv, 0), f(a1 - nu, b1 - nv, 0)]); };
    b(c, h.v, c, vs + r * 0.12, 0.1); for (const s of [-1, 1]) { let p = null; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI, q = [c + s * r * 0.5 + Math.cos(a) * r * 0.46, vs + Math.sin(a) * r * 0.55]; if (p) b(p[0], p[1], q[0], q[1], 0.07); p = q; } }
    let p = null; const R = r * 0.3, cy = vs + r * (k * 0.62); for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU, q = [c + Math.cos(a) * R, cy + Math.sin(a) * R]; if (p) b(p[0], p[1], q[0], q[1], 0.06); p = q; } for (let v = h.v + 1.1; v < vs - 0.4; v += 1.1) b(h.u, v, h.u + h.w, v, 0.035);
  };
  if (K.out) {
    const g = K.out.flat; g.mat('plain', '#1b1a1c'); g.poly(pts.map(([u, v]) => P(u, v, D - 0.012))); stained(g, P, h, D, false, seed, o.pal); bars(K.out.near, false);
    // наличник: камни по контуру и карниз
    const n = K.out.base; n.mat('ashlar', tint(st, 1.08)); boxOn(n, P, h.u - 0.2, h.v - 0.22, h.u + h.w + 0.2, h.v, -0.05, 0.16); for (const s of [-1, 1]) boxOn(n, P, s < 0 ? h.u - 0.2 : h.u + h.w, h.v, s < 0 ? h.u : h.u + h.w + 0.2, vs, -0.04, 0.07);
    let a = null; for (let i = 0; i <= 12; i++) { const t2 = i / 12 * 2 - 1, v = lerp(vs, h.v + h.h, 1 - Math.abs(t2)), w = halfAt(h, v), u = c + (t2 < 0 ? -w : w), l = Math.hypot(u - c, (v - vs) / k + 0.001) || 1, q = [u, v, (u - c) / l, (v - vs) / l * k + 0.15]; if (a) { const e = 0.2, A = [a[0] + a[2] * e, a[1] + a[3] * e], B = [q[0] + q[2] * e, q[1] + q[3] * e]; n.poly([P(a[0], a[1], 0.07), P(q[0], q[1], 0.07), P(B[0], B[1], 0.07), P(A[0], A[1], 0.07)]); n.poly([P(A[0], A[1], 0.07), P(B[0], B[1], 0.07), P(B[0], B[1], 0), P(A[0], A[1], 0)]); } a = q; }
    const q = P(c, h.v + 1, 1.2); K.light(q[0], q[1], q[2], { win: true, nx: W.nx, nz: W.nz, k: 1.2 });
  }
  if (K.inn) { const g = K.inn; g.mat('plain', '#0e0d0f'); g.poly(pts.map(([u, v]) => P(u, v, D + 0.012)).reverse()); stained(g, P, h, D, true, seed, o.pal); bars(g, true); }
}
/** Круглое окно-роза на плоскости стены. */
export function rose(g, P, cu, cv, R, d, inner, rng, st = '#c4baa8', near = null) {
  const n = 12, pal = ['#b8342e', '#2d5fa8', '#d9a532', '#3f8a55'], pt = (r, a) => P(cu + Math.cos(a) * r, cv + Math.sin(a) * r, d), poly = (q) => g.poly(inner ? q.reverse() : q);
  g.mat('plain', '#1b1a1c'); { const q = []; for (let i = 0; i < 24; i++) q.push(P(cu + Math.cos(i / 24 * TAU) * R, cv + Math.sin(i / 24 * TAU) * R, d + (inner ? 0.012 : -0.012))); poly(q); }
  for (let k = 0; k < n; k++) for (const [r0, r1, m] of [[0.2, 0.48, 0], [0.5, 0.76, 1], [0.78, 0.96, 2]]) { const e = 0.05 / (r0 + 0.2), a = k / n * TAU + e * 0.5, b = (k + 1) / n * TAU - e * 0.5, c = (a + b) / 2; g.mat('plain', m === 1 ? (k % 2 ? pal[2] : pal[0]) : m === 0 ? (k % 2 ? pal[1] : '#efe2b8') : pal[(k + m) % 4], { em: EM.stained, gloss: 0.3 }); poly([pt(r1 * R, a), pt(r1 * R * 1.02, c), pt(r1 * R, b), pt(r0 * R, b), pt(r0 * R, a)]); }
  g.mat('plain', '#e2b64a', { em: EM.stained }); { const q = []; for (let i = 0; i < 12; i++) q.push(pt(0.17 * R, i / 12 * TAU)); poly(q); }
  const G = near || g; G.mat('ashlar', tint(st, 1.08)); const s = inner ? -1 : 1, F = (r, a, e) => P(cu + Math.cos(a) * r, cv + Math.sin(a) * r, d + s * e), ring = (r0, r1, e) => { for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, b = (i + 1) / 24 * TAU, A = [F(r0, a, e), F(r0, b, e), F(r1, b, e), F(r1, a, e)]; G.poly(inner ? A : A.reverse()); const B = [F(r1, a, e), F(r1, b, e), F(r1, b, 0), F(r1, a, 0)]; G.poly(inner ? B : B.reverse()); const C = [F(r0, b, e), F(r0, a, e), F(r0, a, 0), F(r0, b, 0)]; G.poly(inner ? C : C.reverse()); } };
  ring(R * 0.97, R * 1.18, 0.2); ring(R * 0.17, R * 0.21, 0.08); ring(R * 0.755, R * 0.79, 0.07); void rng;
  for (let k = 0; k < n; k++) { const a = k / n * TAU, w = 0.045, x = Math.cos(a), y = Math.sin(a), q = [[0.2, -w], [0.97, -w], [0.97, w], [0.2, w]].map(([r, o]) => P(cu + x * r * R - y * o, cv + y * r * R + x * o, d + s * 0.08)); G.poly(inner ? q.reverse() : q); }
}
/** Контрфорс у стены: P — плоскость, u — центр. */
export function buttress(g, P, u, w, yBase, y1, d0, st) {
  const steps = [[yBase, y1 * 0.45, d0], [y1 * 0.45, y1 * 0.8, d0 * 0.68], [y1 * 0.8, y1, d0 * 0.4]];
  for (const [a, b, d] of steps) { g.mat('ashlar', st); boxOn(g, P, u - w / 2, a, u + w / 2, b, -0.05, d); g.mat('ashlar', tint(st, 1.14)); const e = 0.05, up = 0.42; g.poly([P(u - w / 2 - e, b, d + e), P(u + w / 2 + e, b, d + e), P(u + w / 2 + e, b + up, d * 0.35), P(u - w / 2 - e, b + up, d * 0.35)]); g.poly([P(u + w / 2 + e, b, d + e), P(u + w / 2 + e, b, 0), P(u + w / 2 + e, b + up, 0), P(u + w / 2 + e, b + up, d * 0.35)]); g.poly([P(u - w / 2 - e, b, 0), P(u - w / 2 - e, b, d + e), P(u - w / 2 - e, b + up, d * 0.35), P(u - w / 2 - e, b + up, 0)]); g.ao(0.7); g.poly([P(u - w / 2 - e, b, 0), P(u + w / 2 + e, b, 0), P(u + w / 2 + e, b, d + e), P(u - w / 2 - e, b, d + e)]); g.ao(1); }
}
/** Остроконечная башенка-пинакль. */
export function pinnacle(g, x, y, z, w, h, st) { g.mat('ashlar', st); g.boxc(x, y, z, w, h * 0.42, w, 'y'); g.mat('ashlar', tint(st, 1.12)); g.boxc(x, y + h * 0.42, z, w * 1.3, 0.12, w * 1.3); g.push().move(x, y + h * 0.42 + 0.12, z).rotY(Math.PI / 4); g.cone(0, 0, 0, w * 0.78, h * 0.58, 4); g.pop(); g.mat('metal', '#d3a945', { gloss: 0.6 }); g.octa(x, y + h * 1.04, z, 0.07); }
/** Круглая угловая башенка с конусом. */
export function turret(g, x, y0, z, R, h, st, roof, n = 10) { g.mat('ashlar', st); g.cyl(x, y0, z, R, R, h, n, { smooth: true, top: false }); g.mat('ashlar', tint(st, 1.12)); g.cyl(x, y0 + h - 0.35, z, R, R + 0.2, 0.35, n, { smooth: true, top: false }); g.mat('slate', roof); g.cyl(x, y0 + h - 0.12, z, R + 0.42, 0, R * 3.1, n, { smooth: true, top: false }); g.mat('planks', '#8a6a4a'); const u = []; for (let i = n - 1; i >= 0; i--) u.push([x + Math.sin(i / n * TAU) * (R + 0.4), y0 + h - 0.12, z + Math.cos(i / n * TAU) * (R + 0.4)]); g.poly(u); g.mat('metal', '#d3a945', { gloss: 0.6 }); g.octa(x, y0 + h + R * 3.05, z, 0.1); }

/** Лестница в шахте башни: марши вдоль стен. rect — оси башни, h — внутренняя полуширина. Возвращает высоту верха. */
export function shaftStairs({ rect, y, h, w, rise, n, inn, col, color = '#a59d8f', layer = 'flag' }) {
  for (let i = 0; i < n; i++) {
    const K = new Kit({ rect: new Rect(rect.x, rect.z, h, h, rect.r + (i % 4) * Math.PI / 2), y: y + i * rise, inn, col });
    K.stairs(h - w, h, h - w, -h + w, 0, rise, { rail: -1, color, layer });
    if (i < n - 1) { inn.mat(layer, color); inn.box(h - w, rise - 0.16, -h, h, rise, -h + w); K.solid(h - w, -h, h, -h + w, rise - 0.3, rise, { floor: true }); inn.mat('beam', '#5b4230'); inn.beam([h - w + 0.04, rise, -h + w - 0.04], [h - w + 0.04, rise + 1, -h + w - 0.04], 0.09, 0.09, [0, 0, 1]); }
    K.done();
  }
  return y + n * rise;
}
/** Верхняя площадка над шахтой с проёмом под последний марш. */
export function shaftTop({ rect, y, h, w, n, inn, col, t = 0.25, mat }) { const K = new Kit({ rect: new Rect(rect.x, rect.z, h, h, rect.r + ((n - 1) % 4) * Math.PI / 2), y, inn, col }); K.floor(-h, -h, h, h, 0, t, mat, [h - w, -h + w, h, h - w + 0.0]); K.done(); }

/** Стрельчатый свод вдоль Z между x0..x1: гладкие распалубки и рёбра. */
export function vault(g, x0, x1, z0, z1, y, rise, bays, st) {
  const n = 7, c = (x0 + x1) / 2, r = (x1 - x0) / 2, pt = (t) => { const a = t * 2 - 1, s = Math.abs(a); return [c + a * r, y + rise * (1 - s ** 1.75) ** 0.8]; };
  for (let b = 0; b < bays; b++) { const za = lerp(z0, z1, b / bays), zb = lerp(z0, z1, (b + 1) / bays), zm = (za + zb) / 2;
    for (let i = 0; i < n; i++) { const p = pt(i / n), q = pt((i + 1) / n); g.mat('plaster', tint(st, 1.12), { ao: 0.9 }); g.quad([p[0], p[1], za], [q[0], q[1], za], [q[0], q[1], zb], [p[0], p[1], zb]); g.mat('ashlar', st); g.beam([p[0], p[1] - 0.06, za], [q[0], q[1] - 0.06, za], 0.36, 0.24, [0, 1, 0], false); // поперечная арка
      // диагональные рёбра
      const zi = (k) => lerp(za, zb, k / n), zj = (k) => lerp(zb, za, k / n); g.beam([p[0], p[1] - 0.03, zi(i)], [q[0], q[1] - 0.03, zi(i + 1)], 0.17, 0.15, [0, 1, 0], false); g.beam([p[0], p[1] - 0.03, zj(i)], [q[0], q[1] - 0.03, zj(i + 1)], 0.17, 0.15, [0, 1, 0], false); }
    g.mat('metal', '#d3a945', { gloss: 0.6 }); g.octa(c, y + rise - 0.2, zm, 0.2, 0.14); }
}
/** Колонна с базой и капителью. */
export function column(g, x, z, y0, y1, R, st, n = 10) { g.mat('ashlar', tint(st, 1.06)); g.boxc(x, y0, z, R * 2.7, 0.22, R * 2.7, 'y', 0.7); g.cyl(x, y0 + 0.22, z, R * 1.28, R * 1.02, 0.2, n, { smooth: true, top: false }); g.mat('ashlar', st); g.cyl(x, y0 + 0.42, z, R, R * 0.94, y1 - y0 - 1.05, n, { smooth: true, top: false, aoLow: 0.86 }); g.mat('ashlar', tint(st, 1.1)); g.cyl(x, y1 - 0.63, z, R * 0.94, R * 1.45, 0.42, n, { smooth: true, top: false }); g.boxc(x, y1 - 0.21, z, R * 3, 0.21, R * 3, 'Y'); }
