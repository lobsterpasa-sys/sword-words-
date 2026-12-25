import { Rect, TAU, lerp } from '../../core/math.js';
import { RNG } from '../../core/rng.js';
import { Kit, boxOn, tint } from './kit.js';
import { sconce, banner, flag } from './props.js';

// Крепостные стены: зубцы, ходовая площадка, башни с шатрами, ворота с решёткой, лестницы.

export const STONE = '#a8a092', STONE2 = '#968f83';
const RED = '#9c2f2c', GOLD = '#d3a945';

/** Кусок стены между точками a и b (наружу — по нормали прямоугольника). opt: Y — уровень хода, T — толщина. */
export function wallRun(env, a, b, opt) {
  const { Y, T = 2.8, gy, stone = STONE, rail = true, slits = true, crenels = true, e = [0, 0] } = opt; // e — на сколько парапет короче стены у круглых башен; у ворот меньше нуля: стена заходит в башню
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 17));
  const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  for (let i = 0; i < n; i++) {
    const s0 = L * i / n, s1 = L * (i + 1) / n, m = (s0 + s1) / 2, len = s1 - s0, cx = a[0] + ux * m, cz = a[1] + uz * m;
    const rect = new Rect(cx, cz, len / 2, T / 2, Math.atan2(-uz, ux)), out = env.sinks(cx, cz), K = new Kit({ rect, y: Y, out, col: env.col, rng: new RNG(cx * 7 + cz) }), g = out.base, h = T / 2, x0 = -len / 2, x1 = len / 2, p0 = x0 + (i ? 0 : e[0]), p1 = x1 - (i < n - 1 ? 0 : e[1]);
    const lo = Math.min(gy(rect.wx(x0, h), rect.wz(x0, h)), gy(rect.wx(x1, h), rect.wz(x1, h)), gy(cx, cz), gy(rect.wx(0, -h), rect.wz(0, -h))) - Y - 1.0, gm = gy(rect.wx(0, h + 0.5), rect.wz(0, h + 0.5)) - Y;
    // наружная грань со скосом внизу
    const o0 = Math.min(x0, p0), o1 = Math.max(x1, p1); g.mat('rubble', stone, { scale: 0.8 }); g.quad([o0, gm + 1.7, h], [o1, gm + 1.7, h], [o1, 1.0, h], [o0, 1.0, h]); g.mat('rubble', tint(stone, 0.92), { scale: 0.8 }); g.quad([o0, lo, h + 0.75], [o1, lo, h + 0.75], [o1, gm + 1.7, h], [o0, gm + 1.7, h]);
    g.mat('rubble', tint(stone, 1.03), { scale: 0.8 }); g.quad([x1, lo, -h], [x0, lo, -h], [x0, 0, -h], [x1, 0, -h]);
    g.mat('ashlar', tint(stone, 1.08)); boxOn(g, (u, v, d) => [u, v, h + d], o0, -0.22, o1, 0.0, 0, 0.1); boxOn(g, (u, v, d) => [u, v, h + d], o0, gm + 1.62, o1, gm + 1.8, 0, 0.06);
    // ходовая площадка
    g.mat('flag', '#a59d8f'); g.quad([x0, 0, h - 0.5], [x1, 0, h - 0.5], [x1, 0, -h - 0.12], [x0, 0, -h - 0.12]); g.mat('ashlar', tint(stone, 1.05)); g.quad([x1, -0.2, -h - 0.12], [x0, -0.2, -h - 0.12], [x0, 0, -h - 0.12], [x1, 0, -h - 0.12]); g.quad([x0, -0.2, -h], [x0, -0.2, -h - 0.12], [x1, -0.2, -h - 0.12], [x1, -0.2, -h]);
    // парапет
    g.mat('rubble', stone, { scale: 0.8 }); g.quad([p1, 0, h - 0.5], [p0, 0, h - 0.5], [p0, 1.0, h - 0.5], [p1, 1.0, h - 0.5], 0.7, 0.7, 1, 1); g.mat('ashlar', tint(stone, 1.06)); g.quad([p0, 1.0, h], [p1, 1.0, h], [p1, 1.0, h - 0.5], [p0, 1.0, h - 0.5]); if (!i) g.quad([p0, 0, h - 0.5], [p0, 0, h], [p0, 1.0, h], [p0, 1.0, h - 0.5]); if (i === n - 1) g.quad([p1, 0, h], [p1, 0, h - 0.5], [p1, 1.0, h - 0.5], [p1, 1.0, h]);
    if (crenels) { const c = Math.max(1, Math.round((p1 - p0) / 1.75)), st = (p1 - p0) / c; for (let k = 0; k < c; k++) { const x = p0 + st * (k + 0.5); g.mat('ashlar', tint(stone, 1.0)); g.box(x - 0.48, 1.0, h - 0.5, x + 0.48, 1.78, h, 'yY'); g.mat('ashlar', tint(stone, 1.12)); g.box(x - 0.52, 1.78, h - 0.55, x + 0.52, 1.88, h + 0.05, ''); } }
    if (slits) { const N = out.near, c = Math.round(len / 5.5); for (let k = 0; k < c; k++) { const x = x0 + len * (k + 0.5) / c; N.mat('plain', '#17140f', { ao: 0.4 }); N.quad([x - 0.07, -3.1, h + 0.012], [x + 0.07, -3.1, h + 0.012], [x + 0.07, -2.0, h + 0.012], [x - 0.07, -2.0, h + 0.012]); N.mat('ashlar', tint(stone, 1.14)); for (const s of [-1, 1]) boxOn(N, (u, v, d) => [x + u, v, h + d], s > 0 ? 0.07 : -0.24, -3.2, s > 0 ? 0.24 : -0.07, -1.9, 0, 0.035); boxOn(N, (u, v, d) => [x + u, v, h + d], -0.24, -1.9, 0.24, -1.68, 0, 0.035); } }
    K.solid(x0, -h - 0.12, x1, h, lo, 0, { floor: true }); K.solid(p0, h - 0.5, p1, h, 0, 1.35);
    if (rail) railing(out, K, [Math.max(x0, p0), -h - 0.02], [Math.min(x1, p1), -h - 0.02], opt.gaps ? opt.gaps.map(([p, q]) => [p - s0 + x0, q - s0 + x0]) : null);
    K.done();
  }
}
/** Деревянные перила вдоль X; gaps — разрывы (для лестниц). */
export function railing(out, K, a, b, gaps, y = 0) {
  const g = out.near, dir = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 0 : 1, s0 = Math.min(a[dir], b[dir]), s1 = Math.max(a[dir], b[dir]); let parts = [[s0, s1]];
  if (gaps) for (const [p, q] of gaps) parts = parts.flatMap(([u, v]) => (q <= u || p >= v ? [[u, v]] : [[u, p], [q, v]].filter(([m, n]) => n - m > 0.15)));
  const P = (s, yy) => (dir ? [a[0], y + yy, s] : [s, y + yy, a[1]]);
  for (const [u, v] of parts) { const n = Math.max(1, Math.round((v - u) / 1.9)); g.mat('beam', '#6d5138'); for (let i = 0; i <= n; i++) { const p = P(lerp(u + 0.05, v - 0.05, i / n), 0); g.boxc(p[0], y, p[2], 0.1, 1.02, 0.1, 'y'); } g.beam(P(u, 0.98), P(v, 0.98), 0.08, 0.08); g.beam(P(u, 0.52), P(v, 0.52), 0.05, 0.07); if (dir) K.solid(a[0] - 0.05, u, a[0] + 0.05, v, y, y + 1.05); else K.solid(u, a[1] - 0.05, v, a[1] + 0.05, y, y + 1.05); }
}

/** Круглая башня: глухой барабан, открытая площадка с зубцами, шатёр на столбах. gaps — углы проходов на стену. */
export function roundTower(env, x, z, o) {
  const { R = 4.4, T = 2.8, Y, gy, gaps = [], roof = true, stone = STONE, color = '#8c4636', rise = 0, face = 0 } = o, out = env.sinks(x, z), g = out.base, N = out.near, n = 16, top = Y + rise;
  g.push().move(x, 0, z); N.push().move(x, 0, z); out.cloth.push().move(x, 0, z); let lo = gy(x, z); for (let k = 0; k < 8; k++) lo = Math.min(lo, gy(x + Math.cos(k * 0.785) * (R + 1), z + Math.sin(k * 0.785) * (R + 1))); lo -= 1.2; const gm = gy(x, z);
  g.mat('rubble', tint(stone, 0.93), { scale: 0.8 }); g.cyl(0, lo, 0, R + 0.95, R, gm + 2 - lo, n, { smooth: true, top: false }); g.mat('rubble', stone, { scale: 0.8 }); g.cyl(0, gm + 2, 0, R, R, top - gm - 2.3, n, { smooth: true, top: false });
  g.mat('ashlar', tint(stone, 1.08)); g.cyl(0, top - 0.3, 0, R, R + 0.28, 0.3, n, { smooth: true, top: false }); 
  g.mat('flag', '#a59d8f'); const fl = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; fl.push([Math.sin(a) * (R + 0.2), top + 0.008, Math.cos(a) * (R + 0.2)]); } g.poly(fl);
  env.col.cyl(x, z, R + 0.1, lo, top, { floor: true });
  // венец: парапет дугами, между ними — проёмы на ход стены
  const P = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r], r0 = R - 0.22, r1 = R + 0.28, seg = TAU / n, arcs = [], posts = [];
  const chord = (a, r) => { const i = Math.floor(a / seg + 1e-6); return r * Math.cos(seg / 2) / Math.cos(a - (i + 0.5) * seg); }, Q = (a, r, y) => P(a, chord(a, r), y); // точки ложатся на грани барабана
  if (gaps.length === 2) { const [q0, q1] = gaps.map((q) => Math.atan2(Math.sin(q - face), Math.cos(q - face))).sort((a, b) => a - b), wo = Math.asin((T / 2 - 0.45) / R), wi = Math.asin((T / 2 + 0.1) / R); arcs.push([face + q0 + wo, face + q1 - wo], [face + q1 + wi, face + q0 + TAU - wi]); } else arcs.push([0, TAU]);
  for (const [A, B] of arcs) {
    const cut = [A]; for (let i = Math.floor(A / seg) + 1; i * seg < B - 0.02; i++) if (i * seg > A + 0.02) cut.push(i * seg); cut.push(B);
    for (let k = 1; k < cut.length; k++) {
      const a = cut[k - 1], b = cut[k], m = (Math.floor((a + b) / 2 / seg) + 0.5) * seg, p = Q(a, r1, top), q = Q(b, r1, top), s = g.n, len = (b - a) * R, u = Q(a, R + 0.03, top + 1), v = Q(b, R + 0.03, top + 1), c = [(u[0] + v[0]) / 2, (u[2] + v[2]) / 2];
      g.mat('rubble', stone, { scale: 0.8 }); for (const [w, t, y, e] of [[p, a, top, 0], [q, b, top, 0], [q, b, top + 1, 1], [p, a, top + 1, 1]]) g.vert(w[0], y, w[2], Math.sin(t), 0, Math.cos(t), t * r1, e); g.tri3(s, s + 1, s + 2); g.tri3(s, s + 2, s + 3);
      g.mat('rubble', tint(stone, 0.95), { scale: 0.8 }); g.quad(Q(b, r0, top), Q(a, r0, top), Q(a, r0, top + 1), Q(b, r0, top + 1), 0.7, 0.7, 1, 1); g.mat('ashlar', tint(stone, 1.06)); g.quad(Q(a, r1, top + 1), Q(b, r1, top + 1), Q(b, r0, top + 1), Q(a, r0, top + 1));
      env.col.box(new Rect(x + c[0], z + c[1], len / 2 + 0.05, 0.27, m), top, top + 1.35);
      if (len > 1.05) { g.push().move(c[0], top + 1, c[1]).rotY(m); g.mat('ashlar', stone); g.box(-0.48, 0, -0.25, 0.48, 0.78, 0.25, 'yY'); g.mat('ashlar', tint(stone, 1.12)); g.box(-0.52, 0.78, -0.3, 0.52, 0.88, 0.3); g.pop(); }
    }
    if (arcs.length > 1) { g.mat('ashlar', tint(stone, 1.03)); g.quad(Q(A, r0, top), Q(A, r1, top), Q(A, r1, top + 1), Q(A, r0, top + 1)); g.quad(Q(B, r1, top), Q(B, r0, top), Q(B, r0, top + 1), Q(B, r1, top + 1)); }
    const e = arcs.length > 1 ? 0.12 / R : 0, m = Math.max(2, Math.round((B - A) / (TAU / 8))); for (let k = 0; k < (e ? m + 1 : m); k++) posts.push(A + e + (B - A - e * 2) * k / m);
  }
  for (let k = 0; k < 3; k++) { const a = face + (k - 1) * 0.9; N.push().rotY(a); N.mat('plain', '#17140f', { ao: 0.4 }); const y = lerp(gm + 3, top - 2.6, k / 2.5); N.quad([-0.08, y, R + 0.03], [0.08, y, R + 0.03], [0.08, y + 1.2, R + 0.03], [-0.08, y + 1.2, R + 0.03]); N.mat('ashlar', tint(stone, 1.14)); N.box(-0.26, y - 0.05, R - 0.12, -0.08, y + 1.4, R + 0.06, 'z'); N.box(0.08, y - 0.05, R - 0.12, 0.26, y + 1.4, R + 0.06, 'z'); N.pop(); }
  if (roof) {
    g.mat('beam', '#5f4632'); for (const a of posts) { const c = chord(a, R + 0.03); g.push().rotY(a); g.boxc(0, top + 1, c, 0.2, 2.0, 0.2, 'yY'); g.pop(); env.col.box(new Rect(x + Math.sin(a) * c, z + Math.cos(a) * c, 0.1, 0.1, a), top + 1, top + 3); }
    const y = top + 2.95, H = 4.9, RR = R + 1.0; g.mat('beam', '#5f4632'); for (let i = 0; i < posts.length; i++) g.beam(Q(posts[i], R + 0.03, y), Q(posts[(i + 1) % posts.length], R + 0.03, y), 0.2, 0.2);
    g.mat('tile', color); g.cyl(0, y - 0.35, 0, RR, RR * 0.5, H * 0.46, n, { smooth: true, top: false }); g.cyl(0, y - 0.35 + H * 0.46, 0, RR * 0.5, 0.0, H * 0.62, n, { smooth: true, top: false }); g.mat('planks', '#8a6a4a', { ao: 0.95 }); const u = []; for (let i = n - 1; i >= 0; i--) u.push(P(i / n * TAU, RR, y - 0.35)); g.poly(u);
    const pt = y - 0.35 + H * 1.08; g.mat('metal', '#3a3b40'); g.cyl(0, pt - 0.3, 0, 0.05, 0.03, 2.2, 5, { top: false }); g.mat('metal', GOLD, { gloss: 0.7 }); g.octa(0, pt + 1.95, 0, 0.11); out.cloth.push().move(0, pt + 0.95, 0).rotY(0.6); flag(out.cloth, 1.7, 0.85, RED, GOLD); out.cloth.pop();
  }
  g.pop(); N.pop(); out.cloth.pop();
}

/** Каменная лестница вдоль внутренней стороны стены. */
export function wallStair(env, x, z, r, Y, width = 1.35, stone = STONE) { // начало внизу; направление подъёма — местная +X
  const y0 = env.gy(x, z), H = Y - y0, len = H * 1.32, n = Math.round(H / 0.22), c = Math.cos(r), s = -Math.sin(r), out = env.sinks(x, z), g = out.base, rect = new Rect(x + c * len / 2, z + s * len / 2, len / 2, width / 2, r), K = new Kit({ rect, y: y0, out, col: env.col });
  for (let i = 0; i < n; i++) { const a = -len / 2 + len * i / n, b = -len / 2 + len * (i + 1) / n, h = H * (i + 1) / n; g.mat('ashlar', tint(stone, 1.04)); g.quad([a, h - H / n, -width / 2], [a, h - H / n, width / 2], [a, h, width / 2], [a, h, -width / 2]); g.mat('flag', '#a8a091'); g.quad([a, h, width / 2], [b, h, width / 2], [b, h, -width / 2], [a, h, -width / 2]); g.mat('rubble', tint(stone, 0.96), { scale: 0.8 }); for (const k of [-1, 1]) { const q = [[a, -0.8, k * width / 2], [b, -0.8, k * width / 2], [b, h, k * width / 2], [a, h, k * width / 2]]; g.poly(k > 0 ? q : q.reverse()); } }
  g.quad([len / 2, -0.8, width / 2], [len / 2, -0.8, -width / 2], [len / 2, H, -width / 2], [len / 2, H, width / 2]);
  // пандус в столкновениях идёт вдоль Z своего прямоугольника
  const rr = r + Math.PI / 2, R2 = new Rect(rect.x, rect.z, width / 2, len / 2, rr); env.col.ramp(R2, y0, Y); K.done(); return { len, end: [x + c * len, z + s * len] };
}

/** Ворота города: проезд с решёткой между двумя башнями. rect: X — вдоль стены, +Z — наружу. */
export function gatehouse(env, id, cx, cz, r, Y, o = {}) {
  const w = o.half ?? 2.6, rect = new Rect(cx, cz, 9, 5, r), out = env.sinks(cx, cz), y0 = env.gy(cx, cz), K = new Kit({ rect, y: y0, out, col: env.col, lights: env.lights, acts: env.acts, rng: new RNG(id + 'gate') }), g = out.base, N = out.near, H = Y - y0, st = o.stone || STONE, z0 = -2.6, z1 = 4.6, ah = Math.min(4.9, H - 1.35), tw = 4.7, col = o.color || '#8c4636';
  const arch = { u: 0, v: 0, w: w * 2, h: ah, kind: 'open', arch: true };
  // торцевые стены проезда с аркой
  const M = (g2) => g2.mat('rubble', st, { scale: 0.8 }), J = (g2) => g2.mat('ashlar', tint(st, 1.12));
  K.wall([-w - 0.02, z1], [w + 0.02, z1], 0, H + 1.0, { t: 0.5, out: M, holes: [{ ...arch, u: 0.02 }], reveal: J, solid: false }); K.wall([w + 0.02, z0], [-w - 0.02, z0], 0, H, { t: 0.5, out: M, holes: [{ ...arch, u: 0.02 }], reveal: J, solid: false });
  // стены и свод проезда
  for (const s of [-1, 1]) { g.mat('rubble', tint(st, 0.9), { scale: 0.8, ao: 0.8 }); if (s > 0) g.box(w - 0.02, -0.8, z0 + 0.49, w + 0.2, ah - w, z1 - 0.49, 'XyY'); else g.box(-w - 0.2, -0.8, z0 + 0.49, -w + 0.02, ah - w, z1 - 0.49, 'xyY'); }
  g.mat('ashlar', tint(st, 0.92), { ao: 0.66 }); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI, b = (i + 1) / 12 * Math.PI, R = w * 1.012, p = (t, z) => [Math.cos(t) * R, ah - w + Math.sin(t) * R, z]; /* свод чуть шире арок по краям: в одной плоскости они мерцают */ g.quad(p(a, z0), p(a, z1), p(b, z1), p(b, z0)); }
  // массив над проездом и бока
  g.mat('flag', '#a59d8f'); g.quad([-w - 0.1, H, z1 - 0.5], [w + 0.1, H, z1 - 0.5], [w + 0.1, H, z0], [-w - 0.1, H, z0]);
  for (const s of [-1, 1]) K.solid(s * w, z0, s * (w + 0.05 + (s > 0 ? 0.6 : 0.6)), z1, -1, H, { floor: true });
  K.solid(-w, z0, w, z1, ah - 0.4, H, { floor: true }); K.solid(-w, z1 - 0.5, w, z1, H, H + 1.35);
  // зубцы над воротами
  g.mat('rubble', st, { scale: 0.8 }); g.quad([w, H, z1 - 0.5], [-w, H, z1 - 0.5], [-w, H + 1, z1 - 0.5], [w, H + 1, z1 - 0.5]); g.mat('ashlar', tint(st, 1.06)); g.quad([-w, H + 1, z1], [w, H + 1, z1], [w, H + 1, z1 - 0.5], [-w, H + 1, z1 - 0.5]); for (let k = 0; k < 3; k++) { const x = (k - 1) * 1.75; g.mat('ashlar', st); g.box(x - 0.48, H + 1, z1 - 0.5, x + 0.48, H + 1.78, z1, 'yY'); g.mat('ashlar', tint(st, 1.12)); g.box(x - 0.52, H + 1.78, z1 - 0.55, x + 0.52, H + 1.88, z1 + 0.05); }
  // квадратные башни по бокам, выступают наружу
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? w + 0.015 : -w - tw - 0.015, x1 = x0 + tw, zz0 = 1.4, zz1 = 6.4, dn = -(o.deep || 1), top = H + 4.4; g.mat('rubble', tint(st, 0.93), { scale: 0.8 }); const f = 0.5; g.quad([x0 - f * (s < 0 ? 1 : 0), dn, zz1 + f], [x1 + f * (s > 0 ? 1 : 0), dn, zz1 + f], [x1, 1.6, zz1], [x0, 1.6, zz1]); if (s > 0) g.quad([x1 + f, dn, zz1 + f], [x1 + f, dn, zz0], [x1, 1.6, zz0], [x1, 1.6, zz1]); else g.quad([x0 - f, dn, zz0], [x0 - f, dn, zz1 + f], [x0, 1.6, zz1], [x0, 1.6, zz0]);
    g.mat('rubble', st, { scale: 0.8 }); g.box(x0, dn, zz0, x1, top, zz1, 'yYz'); g.quad([x1, H - 0.2, zz0], [x0, H - 0.2, zz0], [x0, top, zz0], [x1, top, zz0]); g.mat('ashlar', tint(st, 1.1)); g.box(x0 - 0.12, top - 0.35, zz0 - 0.12, x1 + 0.12, top, zz1 + 0.12, 'Y');
    for (const [qx, qz] of [[x0, zz1], [x1, zz1]]) for (let v = 0, i = 0; v < top - 0.7; v += 0.42, i++) { const e = i % 2 ? 0.5 : 0.3; g.mat('ashlar', tint(st, 1.1)); g.box(qx === x0 ? x0 - 0.025 : x1 - e, v, zz1 - 0.8 + e, qx === x0 ? x0 + e : x1 + 0.025, v + 0.38, zz1 + 0.025, qx === x0 ? 'zXyY' : 'zxyY'); }
    g.mat('rubble', tint(st, 0.98), { scale: 0.8 }); g.box(x0, -1, z0, x1, H, zz0, s > 0 ? 'yYZx' : 'yYZX'); g.mat('flag', '#a59d8f'); g.quad([x0, H, zz0], [x1, H, zz0], [x1, H, z0], [x0, H, z0]); K.solid(x0, z0, x1, zz0 + 0.1, -1, H, { floor: true });
    K.window({ P: (u, v, d) => [mxOf(x0, x1) + 0.5 - u, v, z0 - d - 0.16], nx: 0, nz: -1 }, { u: 0.12, v: 1.5, w: 0.76, h: 1.0, kind: 'win' }, { frame: '#5b4230', sill: true, inSill: false }); railing(out, K, [x0, z0 + 0.05], [x1, z0 + 0.05], null, H);
    const mx = (x0 + x1) / 2, mz = (zz0 + zz1) / 2; pyramid(g, mx, mz, tw / 2 + 0.55, (zz1 - zz0) / 2 + 0.55, top, 4.6, col); g.mat('metal', '#3a3b40'); g.cyl(mx, top + 4.3, mz, 0.045, 0.03, 1.9, 5, { top: false }); out.cloth.push().move(mx, top + 5.35, mz).rotY(-r + 0.6); flag(out.cloth, 1.5, 0.75, RED, GOLD); out.cloth.pop();
    K.solid(x0, zz0, x1, zz1, dn, top + 1);
    // окна башни, свет и знамёна
    for (const [wy, big] of [[H + 1.6, 1], [H - 2.4, 0]]) { const rnd = 20 + s * 9; out.near.mat('ashlar', tint(st, 1.16)); boxOn(N, (u, v, d) => [mx + u, v, zz1 + d], -0.5, wy - 0.15, 0.5, wy + 1.35, 0, 0.05); g.mat('plain', '#22272e', { em: big ? 1 : 0, rnd, gloss: 0.3 }); g.quad([mx - 0.3, wy, zz1 + 0.06], [mx + 0.3, wy, zz1 + 0.06], [mx + 0.3, wy + 1.15, zz1 + 0.06], [mx - 0.3, wy + 1.15, zz1 + 0.06]); if (big) { g.quad([mx + 0.3, wy, zz0 - 0.01], [mx - 0.3, wy, zz0 - 0.01], [mx - 0.3, wy + 1.15, zz0 - 0.01], [mx + 0.3, wy + 1.15, zz0 - 0.01]); } }
    out.cloth.push().move(mx, H - 0.4, zz1 + 0.18); banner(out.cloth, 1.25, 3.0, RED, GOLD, 40); out.cloth.pop(); N.mat('beam', '#5f4632'); N.beam([mx - 0.75, H - 0.38, zz1 + 0.16], [mx + 0.75, H - 0.38, zz1 + 0.16], 0.07, 0.07);
    // факелы
    for (const [fx, fz, ry] of [[s * (w - 0.02), z0 + 1.2, s > 0 ? -Math.PI / 2 : Math.PI / 2], [s * (w + 0.75), zz1 + 0.02, 0]]) { N.push().move(fx, 2.5, fz).rotY(ry); sconce(N); N.pop(); const R = rect, ox = Math.sin(ry) * 0.25, oz = Math.cos(ry) * 0.25; env.flames.push({ x: R.wx(fx + ox, fz + oz), z: R.wz(fx + ox, fz + oz), y: y0 + 2.72, s: 0.42 }); env.lights.push({ fire: true, x: R.wx(fx + ox * 4, fz + oz * 4), z: R.wz(fx + ox * 4, fz + oz * 4), y: y0 + 2.7, r: 9, k: 0.55 }); }
  }
  railing(out, K, [-w, z0 + 0.05], [w, z0 + 0.05], null, H);
  // герб над аркой
  N.mat('ashlar', tint(st, 1.18)); boxOn(N, (u, v, d) => [u, v, z1 + d], -0.62, ah + 0.12, 0.62, ah + 1.42, 0, 0.08); crest(N, 0, ah + 0.78, z1 + 0.09, 0.52);
  // решётка — подвижная деталь
  if (env.city) env.city.addGate({ id, rect, y: y0, w: w + 0.04, h: ah, z: 3.1, arch: true, top: H });
  // створы, распахнутые внутрь
  N.mat('planks', '#6d4c30', { rot: 1 }); for (const s of [-1, 1]) { const x = s * (w - 0.1); N.box(Math.min(x, x - s * 0.12), 0.05, -1.9, Math.max(x, x - s * 0.12), ah - 1.5, 0.7); N.mat('metal', '#3a3b40', { gloss: 0.4 }); for (const y of [0.5, 1.7, 2.9]) N.box(Math.min(x - s * 0.12, x - s * 0.15), y, -1.85, Math.max(x - s * 0.12, x - s * 0.15), y + 0.12, 0.65); N.mat('planks', '#6d4c30', { rot: 1 }); }
  K.done(); return { y0, H };
}
const mxOf = (a, b) => (a + b) / 2;
/** Герб Эстерхолда: золотая корона над двумя стропилами на алом щите. */
export function crest(g, x, y, z, s) {
  g.push().move(x, y, z).scale(s); g.mat('fabric', RED); g.poly([[0, -1.05, 0], [0.55, -0.62, 0], [0.8, 0, 0], [0.8, 0.95, 0], [-0.8, 0.95, 0], [-0.8, 0, 0], [-0.55, -0.62, 0]]);
  g.mat('metal', GOLD, { gloss: 0.6 }); g.box(-0.42, 0.22, 0, 0.42, 0.36, 0.05, 'z'); for (const [k, h] of [[-0.29, 0.36], [0, 0.48], [0.29, 0.36]]) { g.poly([[k - 0.145, 0.34, 0.045], [k + 0.145, 0.34, 0.045], [k, 0.34 + h, 0.045]]); g.octa(k, 0.36 + h, 0.05, 0.05); } // корона
  for (const y of [-0.02, -0.34]) for (const e of [-1, 1]) { const q = [[0, y, 0.045], [e * 0.56, y - 0.3, 0.045], [e * 0.56, y - 0.44, 0.045], [0, y - 0.16, 0.045]]; g.poly(e < 0 ? q : q.reverse()); } g.pop();
}
/** Шатровая крыша на прямоугольном основании. */
export function pyramid(g, x, z, hx, hz, y, H, color, layer = 'tile') {
  const b = 0.3, p = (sx, sz, k, yy) => [x + sx * hx * k, yy, z + sz * hz * k], q = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; g.mat(layer, color);
  for (let i = 0; i < 4; i++) { const a = q[i], c = q[(i + 1) % 4]; g.quad(p(a[0], a[1], 1, y - b), p(c[0], c[1], 1, y - b), p(c[0], c[1], 0.62, y + H * 0.26), p(a[0], a[1], 0.62, y + H * 0.26)); g.poly([p(a[0], a[1], 0.62, y + H * 0.26), p(c[0], c[1], 0.62, y + H * 0.26), [x, y + H, z]]); }
  g.mat('planks', '#8a6a4a', { ao: 0.9 }); g.quad(p(-1, -1, 1, y - b), p(1, -1, 1, y - b), p(1, 1, 1, y - b), p(-1, 1, 1, y - b));
}

/** Вся городская стена. */
export function* cityWalls(env) {
  const { plan } = env, P = plan.wall, n = P.length, Y = env.city.wallY = plan.site.base + 6.5, gy = env.gy, rng = new RNG('башни' + plan.geo.seedStr);
  const cen = (i) => P[(i + n) % n];
  // насколько продлить парапет от точки p до боковой грани воротной башни: q — вторая точка ворот, w — другой конец стены
  const into = (p, q, w) => { const ax = p.x - q.x, az = p.z - q.z, A = Math.hypot(ax, az), bx = w.x - p.x, bz = w.z - p.z, B = Math.hypot(bx, bz); return (1.4 * Math.abs(ax * bz - az * bx) / (A * B) + 0.15) / Math.max(0.5, (ax * bx + az * bz) / (A * B)); };
  const stairs = []; // лестницы: у ворот и посередине дуг
  for (let i = 0; i < n; i++) {
    const a = P[i], b = cen(i + 1), isGate = a.gate && b.gate && a.gate[0] === b.gate[0];
    if (isGate) { // ворота: X вдоль стены, +Z наружу
      const gx = (a.x + b.x) / 2, gz = (a.z + b.z) / 2, r = Math.atan2(a.z - b.z, b.x - a.x) + Math.PI; gatehouse(env, a.gate[0], gx, gz, r, Y); continue;
    }
    // наружная сторона справа от хода b→a
    const L = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L; const pa = a.gate ? 0 : 3.9, pb = b.gate ? 0 : 3.9;
    // лестница: у каждых ворот и на каждой второй стене
    const st = (a.gate || (i % 3 === 1 && !b.gate)); const gaps = [];
    if (st) { const s = a.gate ? 3 : L * 0.4, nx = uz, nz = -ux; void nx; void nz; stairs.push([a, ux, uz, s]); const H = Y - gy(a.x + ux * s, a.z + uz * s), len = H * 1.32; gaps.push([L - pb - (s + len + 1.3), L - pb - (s + len - 0.1)]); }
    wallRun(env, [b.x - ux * pb, b.z - uz * pb], [a.x + ux * pa, a.z + uz * pa], { Y, gy, gaps, e: [b.gate ? -into(b, cen(i + 2), a) : 0.4, a.gate ? -into(a, cen(i - 1), b) : 0.4] });
    if (i % 3 === 0) yield i / n * 0.5;
  }
  for (const [a, ux, uz, s] of stairs) { // внутренняя сторона — слева по ходу a→b
    const inx = -uz, inz = ux, off = 1.4 + 0.12 + 0.68, x = a.x + ux * s + inx * off, z = a.z + uz * s + inz * off; wallStair(env, x, z, Math.atan2(-uz, ux), Y);
    // мостик с верхней ступени на ход стены
    const H = Y - gy(x, z), len = H * 1.32, ex = x + ux * (len + 0.6), ez = z + uz * (len + 0.6), rc = new Rect(ex, ez, 0.72, 0.72, Math.atan2(-uz, ux)), out = env.sinks(ex, ez); out.base.push().move(ex, Y, ez).rotY(rc.r); out.base.mat('flag', '#a59d8f'); out.base.box(-0.72, -0.25, -0.72, 0.72, 0, 0.72); out.base.mat('rubble', STONE2, { scale: 0.8 }); out.base.box(-0.6, -H - 0.6, -0.6, 0.6, -0.25, 0.6, 'yY'); out.base.pop(); env.col.box(rc, Y - H - 0.6, Y, { floor: true });
  }
  for (let i = 0; i < n; i++) {
    const p = P[i]; if (p.gate) continue; const a = cen(i - 1), b = cen(i + 1);
    roundTower(env, p.x, p.z, { Y, gy, gaps: [Math.atan2(a.x - p.x, a.z - p.z), Math.atan2(b.x - p.x, b.z - p.z)], face: Math.atan2(p.x, p.z), color: rng.pick(['#8c4636', '#94523f', '#7f4335']), roof: true }); if (i % 4 === 0) yield 0.5 + i / n * 0.5;
  }
}
