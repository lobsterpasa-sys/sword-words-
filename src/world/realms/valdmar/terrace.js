import { RNG } from '../../../core/rng.js';
import { Rect, clamp, lerp } from '../../../core/math.js';
import { tint } from '../../city/kit.js';
import { roundShield } from '../../city/styles.js';
import { oct, loft } from '../craft.js';
import { ST, GOLD, IRON, BLUE, RED, knot, bear, fireBowl, pier, sign } from './stone.js';

// Подпорные стены двух террас, парадные лестницы, каменный ручей с водопадами и мосты Рудхейма.

const rub = (g, k = 1, a = 1) => g.mat('rubble', tint(ST, k), { scale: 0.62, ao: a }), ash = (g, k = 1, a = 1) => g.mat('ashlar', tint(ST, k), { ao: a }), FLAG = '#8d8c88';
const lineZ = (L, x) => { for (let i = 1; i < L.length; i++) if (x <= L[i][0]) return lerp(L[i - 1][1], L[i][1], (x - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return L[L.length - 1][1]; };
const slope = (L, x) => { for (let i = 1; i < L.length; i++) if (x <= L[i][0] + 1e-6) return (L[i][1] - L[i - 1][1]) / (L[i][0] - L[i - 1][0]); return 0; };

/** Подпорная стена вдоль линии L. T — высота верхней террасы, gaps — разрывы [x0, x1, вид], mouth — [x0, x1]: устье ручья. */
export class Terrace {
  constructor(env, L, T, X, gaps, mouth, o = {}) {
    this.env = env; this.L = L; this.T = T; this.r = new RNG('терраса' + T); this.o = o; const G = [...gaps, [...mouth, 'mouth']].sort((a, b) => a[0] - b[0]), cut = [X[0]]; for (const g of G) cut.push(g[0], g[1]); cut.push(X[1]);
    for (let i = 0; i < cut.length - 1; i++) { const g = G.find((q) => q[0] === cut[i]); if (g && g[2] !== 'mouth') continue; this.run(cut[i], cut[i + 1], !!g); }
    for (const g of gaps) if (g[2] !== 'stair') for (const e of [0, 1]) this.end(g[e], e ? 1 : -1, g[2]); this.fall(mouth);
  }
  /** Точка стены: x по линии, n — нормаль к югу, top — верх, low — земля у подножия. */
  at(x) {
    const { env, L, T } = this, z = lineZ(L, x), a = (slope(L, x - 0.01) + slope(L, x + 0.01)) / 2, l = Math.hypot(1, a), nx = -a / l, nz = 1 / l, gy = env.gy, up = gy(x - nx * 2.4, z - nz * 2.4), low = Math.min(gy(x + nx * 2.6, z + nz * 2.6), gy(x + nx * 3.4, z + nz * 3.4));
    return { x, z, nx, nz, top: clamp(up, T - 0.12, T + 0.5) + 0.06, low, ry: Math.atan2(nx, nz) };
  }
  /** Кусок стены без разрывов. */
  run(x0, x1, mouth) {
    const { env, L } = this, xs = [x0]; for (const p of [...L.map((q) => q[0]).filter((q) => q > x0 + 0.4 && q < x1 - 0.4), x1]) { const a = xs[xs.length - 1], n = Math.max(1, Math.round((p - a) / 7.4)); for (let i = 1; i <= n; i++) xs.push(lerp(a, p, i / n)); }
    const S = xs.map((x) => this.at(x)), P = (s, d, y) => [s.x + s.nx * d, y, s.z + s.nz * d]; if (mouth) { const m = this.at((x0 + x1) / 2); for (const s of S) s.top = m.top; }
    for (let i = 1; i < S.length; i++) {
      const a = S[i - 1], b = S[i], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, s = env.sinks(mx, mz), g = s.base, N = s.near, len = Math.hypot(b.x - a.x, b.z - a.z), hi = Math.min(a.top - a.low, b.top - b.low), q = (d0, y0, d1, y1, ...ao) => g.quad(P(a, d0, y0[0]), P(b, d0, y0[1]), P(b, d1, y1[0 + 1]), P(a, d1, y1[0]), ...ao), lo = (k) => [Math.min(a.low + k, a.top - 0.5), Math.min(b.low + k, b.top - 0.5)], hh = (k) => [a.top + k, b.top + k];
      if (!mouth) { ash(g, 0.82); q(2.2, [a.low - 1.2, b.low - 1.2], 2.16, lo(0.72), 0.7, 0.7, 1, 1); ash(g, 1.0); q(2.16, lo(0.72), 1.92, lo(0.94)); rub(g, 0.92); q(1.92, lo(0.94), 1.68, hh(-0.62)); }
      ash(g, 0.6); q(1.68, hh(-0.62), 1.88, hh(-0.42)); ash(g, 1.12); q(1.88, hh(-0.42), 1.88, hh(-0.1)); q(1.88, hh(-0.1), 1.5, hh(-0.02));
      rub(g, 1.0); q(1.52, hh(-0.04), 1.52, hh(0.84)); ash(g, 0.7); q(1.52, hh(0.84), 1.66, hh(0.9)); ash(g, 1.14); q(1.66, hh(0.9), 1.66, hh(1.05)); q(1.66, hh(1.05), 0.94, hh(1.05)); g.quad(P(b, 0.94, b.top + 0.88), P(a, 0.94, a.top + 0.88), P(a, 0.94, a.top + 1.05), P(b, 0.94, b.top + 1.05)); rub(g, 0.9); g.quad(P(b, 1.06, b.top - 0.02), P(a, 1.06, a.top - 0.02), P(a, 1.06, a.top + 0.88), P(b, 1.06, b.top + 0.88), 0.7, 0.7, 1, 1);
      g.mat('flag', FLAG); q(1.1, hh(0), -1.7, hh(0)); ash(g, 1.05); g.quad(P(b, -1.7, b.top - 0.7), P(a, -1.7, a.top - 0.7), P(a, -1.7, a.top), P(b, -1.7, b.top));
      const ry = Math.atan2(-(b.z - a.z), b.x - a.x), T = Math.max(a.top, b.top), lw = Math.min(a.low, b.low) - 1.2, box = (d0, d1, y0, y1, o) => { const d = (d0 + d1) / 2; env.col.box(new Rect(mx + (a.nx + b.nx) / 2 * d, mz + (a.nz + b.nz) / 2 * d, len / 2 + 0.03, (d1 - d0) / 2, ry), y0, y1, o); }; box(-1.7, 1.55, mouth ? T - 0.5 : lw, T, { floor: true }); box(1.02, 1.62, T, T + 1.05); if (!mouth) box(1.5, 2.12, lw, T - 0.6);
      // узор под карнизом, щиты и знамёна между опорами
      if (!mouth && hi > 4) { const k = N.push(); k.move(mx + (a.nx + b.nx) / 2 * 1.74, 0, mz + (a.nz + b.nz) / 2 * 1.74).rotY((a.ry + b.ry) / 2); ash(k, 1.18); k.at(0, (a.top + b.top) / 2 - 1.12, 0, 0, () => knot(k, Math.min(len - 1.7, 5.4), 0.56, 0.06)); this.bay(k, s, i, (a.low + b.low) / 2, (a.top + b.top) / 2, mx, mz); k.pop(); }
    }
    if (!mouth) for (let i = 0; i < S.length; i++) { const s = S[i], h = s.top - s.low; if (h < 1.6 || (i === 0 && x0 > -90) || (i === S.length - 1 && x1 < 90)) continue; this.rib(s, i); }
  }
  /** Опора стены: столб со скошенным плечом, на каждом втором — огонь. */
  rib(s, i) {
    const { env } = this, k = env.sinks(s.x, s.z), g = k.base, w = 0.62, h = s.top - s.low; g.push().move(s.x, 0, s.z).rotY(s.ry); const y0 = s.low - 1.1, y1 = s.top - 1.5; ash(g, 1.0); const p = (x, z, y) => [x, y, z];
    const F = [[2.86, y0], [2.72, s.low + h * 0.36], [2.5, s.low + h * 0.42], [2.36, y1], [1.72, y1 + 0.75]]; for (let j = 1; j < F.length; j++) { const [d0, a] = F[j - 1], [d1, b] = F[j]; ash(g, j === 2 || j === 4 ? 1.16 : 1.0); g.quad(p(-w, d0, a), p(w, d0, a), p(w, d1, b), p(-w, d1, b), ...(j === 1 ? [0.7, 0.7, 1, 1] : [])); ash(g, 0.94); for (const e of [-1, 1]) { const q = [p(e * w, d0, a), p(e * w, 1.5, a), p(e * w, 1.5, b), p(e * w, d1, b)]; g.poly(e > 0 ? q : q.reverse()); } } env.col.box(new Rect(s.x + s.nx * 2.2, s.z + s.nz * 2.2, w, 0.6, s.ry), y0, y1 + 0.3);
    ash(g, 1.1); g.box(-0.42, s.top + 1.05, 0.9, 0.42, s.top + 1.32, 1.7, 'y'); ash(g, 1.2); g.poly([[-0.42, s.top + 1.32, 1.7], [0.42, s.top + 1.32, 1.7], [0, s.top + 1.62, 1.3]]); g.poly([[0.42, s.top + 1.32, 1.7], [0.42, s.top + 1.32, 0.9], [0, s.top + 1.62, 1.3]]); g.poly([[0.42, s.top + 1.32, 0.9], [-0.42, s.top + 1.32, 0.9], [0, s.top + 1.62, 1.3]]); g.poly([[-0.42, s.top + 1.32, 0.9], [-0.42, s.top + 1.32, 1.7], [0, s.top + 1.62, 1.3]]);
    if (i % 2 && h > 5) { const N = k.near, y = s.low + 2.5; N.push().move(s.x, 0, s.z).rotY(s.ry); torch(N, 2.74, y); N.pop(); const x = s.x + s.nx * 3.12, z = s.z + s.nz * 3.12; env.flames.push({ x, z, y: y + 0.42, s: 0.4, w: 1 }); env.lights.push({ fire: true, x: s.x + s.nx * 3.5, z: s.z + s.nz * 3.5, y: y + 0.8, r: 8.5, k: 0.6 }); }
    g.pop();
  }
  /** Поле стены между опорами: щит в круглой нише, знамя или гладкая кладка. */
  bay(g, s, i, low, top, x, z) {
    const h = top - low, k = this.o.bay ? this.o.bay(x) : i % 3; if (k === 1 || k === 4) { const y = low + h * 0.52, R = 1.05; ash(g, 1.12); g.push().move(0, y, 0.02); g.hoop(R + 0.24, 0.24, 0.3, 14); rub(g, 0.62); g.cyl; g.pop(); g.push().move(0, y, 0.06); roundShield(g, k === 1 ? BLUE : RED, k === 1 ? '#c9b98a' : '#d3a945', R); g.pop(); }
    if (k === 2) { const y = top - 1.55; g.mat('metal', IRON, { gloss: 0.4 }); g.beam([-0.95, y, 0.2], [0.95, y, 0.2], 0.05, 0.05); for (const e of [-1, 1]) { g.beam([e * 0.8, y, -0.05], [e * 0.8, y, 0.2], 0.05, 0.05); g.mat('metal', GOLD, { gloss: 0.6 }); g.octa(e * 0.99, y, 0.2, 0.075); g.mat('metal', IRON, { gloss: 0.4 }); } const c = s.cloth; c.push(); c.m = g.m.slice(); c.move(0, y - 0.02, 0.21); drape(c, 1.5, 3.1, BLUE, '#c9b98a'); c.pop(); }
  }
  /** Торец стены у подъёма: каменный столб во всю толщину и чаша с огнём. */
  end(x, dir, kind) {
    const { env } = this, s = this.at(x), k = env.sinks(x, s.z), g = k.base, w = 0.75, y0 = Math.min(s.low, env.gy(x - s.nx * 1, s.z - s.nz * 1)) - 1.4, y1 = s.top + 1.35, cx = -dir * 0 + w * dir; g.push().move(s.x, 0, s.z).rotY(s.ry).move(cx, 0, 0);
    rub(g, 0.96); g.box(-w, y0, -1.95, w, y1, 2.3, 'yY'); ash(g, 1.14); for (const e of [-1, 1]) for (const [zz, f] of [[2.3, 1], [-1.95, -1]]) for (let y = s.low + 0.2, i = 0; y < y1 - 0.5; y += 0.5, i++) { const a = i % 2 ? 0.5 : 0.3, b = i % 2 ? 0.3 : 0.5; g.box(e > 0 ? w - a : -w - 0.04, y, f > 0 ? zz - b : zz - 0.04, e > 0 ? w + 0.04 : -w + a, y + 0.46, f > 0 ? zz + 0.04 : zz + b, 'yY' + (e > 0 ? 'x' : 'X') + (f > 0 ? 'z' : 'Z')); }
    ash(g, 1.2); loft(g, [oct(y1, w + 0.05, 2.18, 0.02, 0, 0.17), oct(y1 + 0.12, w + 0.18, 2.3, 0.02, 0, 0.17), oct(y1 + 0.34, w + 0.18, 2.3, 0.02, 0, 0.17), oct(y1 + 0.42, w + 0.08, 2.2, 0.02, 0, 0.17)], 'tb'); g.pop(); const X = s.x + Math.cos(s.ry) * cx, Z = s.z - Math.sin(s.ry) * cx; env.col.box(new Rect(X + s.nx * 0.17, Z + s.nz * 0.17, w + 0.04, 2.16, s.ry), y0, y1 + 0.4); fireBowl(env, X + s.nx * 1.5, y1 + 0.42, Z + s.nz * 1.5, { r: 0.42, h: 0.62, solid: false });
  }
  /** Устье ручья: порог, стена под ним, каменная чаша внизу и сама вода. */
  fall([x0, x1]) {
    const { env } = this, x = (x0 + x1) / 2, s = this.at(x), w = (x1 - x0) / 2, k = env.sinks(x, s.z), g = k.base, N = k.near, W = env.water, bed = s.top - 1.65, low = s.low; this.mouthAt = s; const low1 = Math.max(env.gy(s.x + s.nx * 6 + 5.5, s.z + s.nz * 6), env.gy(s.x + s.nx * 6 - 5.5, s.z + s.nz * 6)); s.low = low1;
    for (const G of [g, N, W]) G.push().move(s.x, 0, s.z).rotY(s.ry); rub(g, 0.86); g.quad([-w - 0.1, low1 - 2.2, 2.05], [w + 0.1, low1 - 2.2, 2.05], [w + 0.1, bed - 0.25, 1.95], [-w - 0.1, bed - 0.25, 1.95], 0.6, 0.6, 1, 1); ash(g, 1.05); g.box(-w - 0.1, bed - 0.32, -2.6, w + 0.1, bed, 2.34, 'y'); // порог выступает из стены
    ash(g, 0.8); for (const e of [-1, 1]) { const q = [[e * w, bed, -2.4], [e * w, bed, 1.9], [e * w, s.top - 0.4, 1.9], [e * w, s.top - 0.4, -2.4]]; g.poly(e < 0 ? q : q.reverse()); } ash(g, 0.62); g.quad([w, s.top - 0.42, 1.88], [-w, s.top - 0.42, 1.88], [-w, s.top - 0.42, -1.7], [w, s.top - 0.42, -1.7].slice()); // свод устья
    ash(g, 1.16); for (const e of [-1, 1]) { g.box(e > 0 ? w - 0.02 : -w - 0.7, low1 - 1.6, 1.6, e > 0 ? w + 0.7 : -w + 0.02, s.top - 0.42, 2.55, 'yz', 0.7); } g.push().move(0, s.top - 0.2, 1.9); sign(g.scale(0.5), 0); g.pop();
    // чаша под водопадом
    const bx = 3.7, z0 = 2.0, z1 = 7.2, rim = low1 + 0.62, t = 0.55, lv = low1 + 0.34, fl = low1 - 0.55; rub(g, 0.9); g.box(-bx, low1 - 2, z1 - t, -1.35, rim - 0.16, z1, 'yY', 0.7); g.box(1.35, low1 - 2, z1 - t, bx, rim - 0.16, z1, 'yY', 0.7); for (const e of [-1, 1]) g.box(e > 0 ? bx - t : -bx, low1 - 2, z0, e > 0 ? bx : -bx + t, rim - 0.16, z1 - t, 'yYz', 0.7); g.box(-1.35, low1 - 2, z1 - t, 1.35, lv - 0.16, z1, 'yxX', 0.7); g.mat('flag', '#6f7a78', { ao: 0.7 }); g.quad([-bx + 0.3, fl, z1 - 0.3], [bx - 0.3, fl, z1 - 0.3], [bx - 0.3, fl, z0], [-bx + 0.3, fl, z0]);
    ash(g, 1.18); for (const [a, b] of [[-bx - 0.08, -1.35], [1.35, bx + 0.08]]) g.box(a, rim - 0.16, z1 - t - 0.08, b, rim, z1 + 0.08); for (const e of [-1, 1]) g.box(e > 0 ? bx - t - 0.08 : -bx - 0.08, rim - 0.16, z0, e > 0 ? bx + 0.08 : -bx + t + 0.08, rim, z1 - t - 0.08, 'zZ');
    for (const e of [-1, 1]) { g.push().move(e * 2.5, 0, z1 + 0.25); rub(g, 0.94); g.boxc(0, low1 - 1.4, 0, 0.9, 2.5, 0.9, 'yY'); ash(g, 1.18); g.boxc(0, low1 + 1.1, 0, 1.08, 0.18, 1.08); g.pop(); const X = s.x + Math.cos(s.ry) * e * 2.5 + s.nx * (z1 + 0.25), Z = s.z - Math.sin(s.ry) * e * 2.5 + s.nz * (z1 + 0.25); env.col.box(new Rect(X, Z, 0.46, 0.46, s.ry), low1 - 1.4, low1 + 1.28); fireBowl(env, X, low1 + 1.28, Z, { r: 0.36, h: 0.55, solid: false }); }
    const R = (a, b, c, d, y0, y1, o) => { const u = (a + c) / 2, v = (b + d) / 2, C = Math.cos(s.ry), Sn = Math.sin(s.ry); env.col.box(new Rect(s.x + C * u + Sn * v, s.z - Sn * u + C * v, (c - a) / 2, (d - b) / 2, s.ry), y0, y1, o); }; R(-bx, z1 - t, -1.35, z1, low1 - 2, rim); R(1.35, z1 - t, bx, z1, low1 - 2, rim); R(-bx, z0, -bx + t, z1, low1 - 2, rim); R(bx - t, z0, bx, z1, low1 - 2, rim); R(-1.35, z1 - t, 1.35, z1, low1 - 2, lv - 0.16); R(-bx, z0, bx, z1, low1 - 2, fl, { floor: true }); R(-w - 0.1, -2.6, w + 0.1, 2.34, low1 - 2, bed, { floor: true }); this.box = { lv, z1, w: 1.35 };
    // вода: гладь над порогом, падающие полотна, чаша, перелив
    W.mat('plain', '#3f7280', { ao: 0.78, gloss: 0.3, em: 8 }); const yl = bed + 0.42; strip(W, [[0, s.top - 0.62, -4.4], [0, s.top - 0.66, -2.2], [0, yl + 0.1, 0.8], [0, yl, 2.2]], w - 0.03); const jet = (wd, out, n, rnd, ao, xx = 0) => { W.mat('plain', '#d9ecf2', { em: 9, ao, rnd }); const pt = (t) => [2.2 + out * Math.sqrt(t), lerp(yl, lv, t)]; for (let i = 0; i < n; i++) { const [d0, y0] = pt(i / n), [d1, y1] = pt((i + 1) / n), a = wd * (1 - 0.1 * i / n), b = wd * (1 - 0.1 * (i + 1) / n); W.quad([xx - b, y1, d1], [xx + b, y1, d1], [xx + a, y0, d0], [xx - a, y0, d0]); } };
    jet(w - 0.05, 0.95, 7, 0, 0.95); jet(w * 0.8, 1.3, 6, 90, 0.7); jet(w * 0.42, 1.6, 6, 170, 0.6, -0.5); W.mat('plain', '#3f7f8c', { ao: 0.8, gloss: 0.45 }); W.quad([-bx + 0.3, lv, z1 - 0.3], [bx - 0.3, lv, z1 - 0.3], [bx - 0.3, lv, z0], [-bx + 0.3, lv, z0]); W.mat('plain', '#eef6f8', { em: 9, ao: 0.55, rnd: 40 }); W.quad([-w - 0.5, lv + 0.02, 4.9], [w + 0.5, lv + 0.02, 4.9], [w + 0.4, lv + 0.02, 2.4], [-w - 0.4, lv + 0.02, 2.4]); W.mat('plain', '#d9ecf2', { em: 9, ao: 0.9, rnd: 20 }); W.quad([-1.3, low1 - 0.62, z1 + 0.62], [1.3, low1 - 0.62, z1 + 0.62], [1.3, lv, z1 - 0.1], [-1.3, lv, z1 - 0.1]);
    for (const G of [g, N, W]) G.pop(); const X = s.x + s.nx * 3.4, Z = s.z + s.nz * 3.4; env.city.sounds.push({ kind: 'river', x: X, y: lv + 1, z: Z, r: 46, k: 1.2 }); for (const e of [-1, 1]) env.smoke.push({ x: X + e * 1.1, z: Z, y: lv + 0.1, size: 0.75, always: true, mist: true });
  }
}
/** Полоса бегущей воды по точкам [x, y, z] (местные оси), hw — половина ширины. */
export function strip(W, P, hw, v0 = 0) {
  let v = v0, last = null; for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l, h = Array.isArray(hw) ? hw[i] : hw; if (i) v += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); const L = W.vert(P[i][0] + nx * h, P[i][1], P[i][2] + nz * h, 0, 1, 0, -h, v), M = W.vert(P[i][0], P[i][1], P[i][2], 0, 1, 0, 0, v), R = W.vert(P[i][0] - nx * h, P[i][1], P[i][2] - nz * h, 0, 1, 0, h, v); if (last) { W.tri3(last[0], last[1], M); W.tri3(last[0], M, L); W.tri3(last[1], last[2], R); W.tri3(last[1], R, M); } last = [L, M, R]; } return v;
}
/** Железный держатель факела на стене: z — вынос, y — низ корзины. */
export function torch(g, z, y) { g.mat('metal', IRON, { gloss: 0.4 }); g.beam([0, y - 0.35, z - 0.06], [0, y + 0.06, z + 0.38], 0.05, 0.05); g.box(-0.09, y - 0.5, z - 0.02, 0.09, y - 0.12, z + 0.03, 'z'); g.push().move(0, y, z + 0.38); g.cyl(0, 0, 0, 0.09, 0.19, 0.26, 7, { bottom: true, top: false }); g.rim(0, 0.26, 0, 0.19, 0.03, 0.06, 7); g.mat('plain', '#e0641e', { em: 3 }); for (let i = 0; i < 3; i++) g.octa(Math.sin(i * 2.1) * 0.07, 0.27, Math.cos(i * 2.1) * 0.07, 0.07); g.pop(); }
/** Знамя с молотом, висит от (0,0) вниз. */
export function drape(c, w, h, c1, c2) {
  const n = 5, m = 3, V = []; const v = (x, y, f, col) => { c.mat('fabric', col); c.em = f; c.gl = 60; return c.vert(x, y, 0, 0, 0, 1, x, y); }; for (let j = 0; j <= n; j++) { const t = j / n, L = []; for (let i = 0; i <= m; i++) { const u = i / m - 0.5, y = -h * t - (j === n ? (0.5 - Math.abs(u)) * w * 0.55 : 0); L.push(v(u * w, y, 210 * t, c1)); } V.push(L); } for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { c.tri3(V[j][i], V[j + 1][i], V[j + 1][i + 1]); c.tri3(V[j][i], V[j + 1][i + 1], V[j][i + 1]); }
  const P = (pts, col = c2) => { const q = pts.map(([x, y]) => { c.mat('fabric', col); c.em = 210 * clamp(-y / h, 0, 1); c.gl = 60; return c.vert(x, y, 0.012, 0, 0, 1, x, y); }); for (let i = 2; i < q.length; i++) c.tri3(q[0], q[i - 1], q[i]); }; const e = w / 2 - 0.12; P([[-e, -h], [-e + 0.07, -h - 0.02], [-e + 0.07, -0.1], [-e, -0.1]]); P([[e - 0.07, -h - 0.02], [e, -h], [e, -0.1], [e - 0.07, -0.1]]); const y = -h * 0.42, s = w * 0.3; P([[-s, y], [s, y], [s, y + s * 0.8], [-s, y + s * 0.8]]); P([[-s * 0.16, y - s * 1.6], [s * 0.16, y - s * 1.6], [s * 0.16, y], [-s * 0.16, y]]);
}

/** Парадная лестница: z0 — низ, z1 — верх, y0, y1 — высоты. Широкие ступени, уступчатые щёки, медведи и чаши. */
export function grandStair(env, z0, z1, y0, y1, o = {}) {
  const n = Math.round((y1 - y0) / 0.2), dz = (z1 - z0) / n, dy = (y1 - y0) / n, w = 4.42, out = 6.35; for (let i = 0; i < n; i++) {
    const a = z0 + dz * i, b = a + dz, y = y0 + dy * (i + 1) + 0.02, g = env.sinks(0, (a + b) / 2).base; g.mat('flag', i % 2 ? '#8f8e8a' : '#96948f'); g.quad([-w, y, a], [w, y, a], [w, y, b], [-w, y, b]); ash(g, 1.16, 0.96); g.quad([-w, y - 0.07, a + 0.045], [w, y - 0.07, a + 0.045], [w, y, a + 0.045], [-w, y, a + 0.045]); g.quad([-w, y, a + 0.045], [w, y, a + 0.045], [w, y, a], [-w, y, a]); ash(g, 0.8); g.quad([-w, y - dy - 0.01, a], [w, y - dy - 0.01, a], [w, y - 0.07, a], [-w, y - 0.07, a], 0.72, 0.72, 1, 1);
    if (i % 2 === 0) { const N = env.sinks(0, a).near; ash(N, 1.3); N.box(-0.5, y - 0.001, b, 0.5, y + 0.012, a + 0.02, 'yz'); }
  } env.col.ramp(new Rect(0, (z0 + z1) / 2, w + 0.1, Math.abs(z1 - z0) / 2, 0), y1 + 0.06, y0 + 0.06);
  const K = o.steps || 4, m = Math.abs(z1 - z0) / K; for (const e of [-1, 1]) {
    for (let k = 0; k < K; k++) {
      const a = z0 - m * k, b = a - m, yt = lerp(y0, y1, (k + 1) / K) + 0.78, x0 = e > 0 ? w - 0.02 : -out, x1 = e > 0 ? out : -w + 0.02, zc = (a + b) / 2, X = (x0 + x1) / 2, g = env.sinks(X, zc).base, N = env.sinks(X, zc).near, lo = Math.min(env.gy(e * (out + 1), a), env.gy(e * (out + 1), b), y0) - 1.2, f = k ? 0 : 0.35; rub(g, 0.94); g.box(x0, lo, b, x1, yt - 0.3, a + f, 'yYz' + (e > 0 ? 'x' : 'X'), 0.75); rub(g, 0.9); { const xi = e * (w - 0.02), q = [[xi, y0 - 0.6 + (y1 - y0) * k / K, a + f], [xi, y0 - 0.6 + (y1 - y0) * k / K, b], [xi, yt - 0.3, b], [xi, yt - 0.3, a + f]]; g.poly(e < 0 ? q : q.reverse()); }
      ash(g, 1.14); g.box(x0 - 0.12, yt - 0.3, b, x1 + 0.12, yt, a + f + 0.12, 'z'); ash(g, 0.98); g.box(e > 0 ? out - 0.02 : -out - 0.1, lo, b, e > 0 ? out + 0.1 : -out + 0.02, Math.max(lo + 0.3, env.gy(e * (out + 1), zc) + 0.7), a + f + 0.1, 'yz');
      // резная лента на торце и по внешней стороне
      N.push().move(X, yt - 0.86, a + f + 0.01); ash(N, 1.2); knot(N, 1.5, 0.62, 0.07); N.pop(); env.col.box(new Rect(X, zc + f / 2, (x1 - x0) / 2, m / 2 + f / 2, 0), lo, yt); if (k % 2 === 1 || k === K - 1) fireBowl(env, X, yt, a + f - 0.62, { r: 0.46, h: 0.7, solid: false }); else if (k) { g.push().move(X, yt, a + f - 0.7); ash(g, 1.1); g.boxc(0, 0, 0, 1.1, 0.2, 1.1, 'y'); ash(g, 1.02); loft(g, [oct(0.2, 0.42, 0.42, 0.02), oct(1.15, 0.28, 0.28, 0.02), oct(1.5, 0.02, 0.02, 0.02)], ''); N.push().move(X, yt + 0.45, a + f - 0.7 + 0.38).scale(0.2); sign(N, 0); N.pop(); g.pop(); env.col.box(new Rect(X, a + f - 0.7, 0.4, 0.4, 0), yt, yt + 1.5); }
    }
    const X = e * (w + out) / 2, Z = z0 + 1.75, g = env.sinks(X, Z).base, gy = env.gy(X, Z), top = pierBase(env, X, Z, gy, 1.05); g.push().move(X, top, Z - 0.08).rotY(-e * 0.12).scale(1.28); bear(g, '#959ba2'); g.pop(); env.col.cyl(X, Z, 0.95, top, top + 2.8);
  }
}
function pierBase(env, x, z, y, h) { const g = env.sinks(x, z).base, t = pier(g, x, z, y - 0.8, y + h, 2.1); env.col.box(new Rect(x, z, 1.18, 1.18, 0), y - 0.8, t); return t; }

/** Ручей в каменных берегах: участок между точками по длине пути. */
export function channel(env, pts, o) {
  // высоты воды считаем заранее: она только спускается
  const Q = []; let len = 0; for (let i = 0; i < pts.length; i++) { if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, [x, z] = pts[i]; const gl = env.gy(x + nx * 3.4, z + nz * 3.4), gr = env.gy(x - nx * 3.4, z - nz * 3.4); Q.push({ x, z, nx, nz, gl, gr, y: Math.min(gl, gr) - 0.52, l: len }); }
  let y = Infinity; if (o.y0 !== undefined) y = o.y0; for (const q of Q) { y = Math.min(y, q.y); q.y = y; } if (o.y1 !== undefined) { let v = o.y1; for (let i = Q.length - 1; i >= 0; i--) { if (Q[i].y > v) break; Q[i].y = v; } }
  const W = env.water; W.mat('plain', '#38707c', { ao: 0.74, gloss: 0.34, em: 8 }); strip(W, Q.map((q) => [q.x, q.y, q.z]), o.hw || 2.06, o.v || 0); const skip = (x, z) => (o.bridges || []).some((b) => b.rect.contains(x, z, 0.35));
  for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, g = env.sinks(mx, mz).base; if (o.wild && o.wild(mx, mz)) continue;
    for (const e of [1, -1]) { const P = (q, d, y) => [q.x + q.nx * d * e, y, q.z + q.nz * d * e], ga = e > 0 ? a.gl : a.gr, gb = e > 0 ? b.gl : b.gr, ta = Math.max(ga, a.y + 0.4) + 0.2, tb = Math.max(gb, b.y + 0.4) + 0.2, S = (...p) => g.poly(e > 0 ? p : p.reverse()); if (skip(mx + (a.nx + b.nx) / 2 * 2.4 * e, mz + (a.nz + b.nz) / 2 * 2.4 * e)) { rub(g, 0.72, 0.8); S(P(b, 2.0, b.y - 1.2), P(a, 2.0, a.y - 1.2), P(a, 2.0, ga), P(b, 2.0, gb)); continue; }
      rub(g, 0.78, 0.85); S(P(b, 2.0, b.y - 1.2), P(a, 2.0, a.y - 1.2), P(a, 2.0, ta - 0.16), P(b, 2.0, tb - 0.16)); ash(g, (i + (e > 0)) % 2 ? 1.06 : 1.14); S(P(b, 1.94, tb - 0.17), P(a, 1.94, ta - 0.17), P(a, 1.94, ta), P(b, 1.94, tb)); S(P(b, 1.94, tb), P(a, 1.94, ta), P(a, 2.72, ta), P(b, 2.72, tb)); S(P(b, 2.72, tb), P(a, 2.72, ta), P(a, 2.86, ga - 0.3), P(b, 2.86, gb - 0.3));
      env.col.box(new Rect(mx + (a.nx + b.nx) / 2 * 2.36 * e, mz + (a.nz + b.nz) / 2 * 2.36 * e, (b.l - a.l) / 2 + 0.05, 0.38, Math.atan2(-(b.z - a.z), b.x - a.x)), Math.min(a.y, b.y) - 1.2, Math.max(ta, tb), { floor: true }); } }
  for (let i = 4; i < Q.length; i += 9) env.city.sounds.push({ kind: 'river', x: Q[i].x, y: Q[i].y, z: Q[i].z, r: 15, k: 0.4 }); return Q;
}

/** Горбатый каменный мост. ry — направление дороги (ось Z моста), hw — половина ширины проезда. */
export function archBridge(env, x, z, ry, hw, o = {}) {
  const L = o.L || 4.1, rise = o.rise ?? 0.62, C = Math.cos(ry), Sn = Math.sin(ry), W2 = (u, v) => [x + C * u + Sn * v, z - Sn * u + C * v], g0 = Math.max(env.gy(...W2(0, -L)), env.gy(...W2(0, L))), ya = env.gy(...W2(0, -L)) + 0.04, yb = env.gy(...W2(0, L)) + 0.04, g = env.sinks(x, z).base, n = 10, Y = (v) => lerp(ya, yb, (v / L + 1) / 2) + rise * (1 - (v / L) ** 2), B = hw + 0.5, R = 2.35, sp = g0 - 0.85, top = g0 + rise - 0.32, I = (v) => (Math.abs(v) >= R ? null : sp + (top - sp) * Math.sqrt(1 - (v / R) ** 2));
  g.push().move(x, 0, z).rotY(ry); for (let i = 0; i < n; i++) { const a = -L + 2 * L * i / n, b = -L + 2 * L * (i + 1) / n; g.mat('cobble', '#8b8a86'); g.quad([-hw, Y(b), b], [hw, Y(b), b], [hw, Y(a), a], [-hw, Y(a), a]); }
  for (const e of [-1, 1]) { // щёки с аркой, парапет с покрытием
    const q = 12, F = (p) => g.poly(e > 0 ? p : p.reverse()), X = e * B, ph = 0.72; for (let i = 0; i < q; i++) { const a = -L + 2 * L * i / q, b = -L + 2 * L * (i + 1) / q, la = I(a) ?? g0 - 1.7, lb = I(b) ?? g0 - 1.7, cut = (a < -R && b > -R) || (a < R && b > R); rub(g, 0.98); if (cut) { const c = a < -R ? -R : R; F([[X, g0 - 1.7, c < 0 ? c : b], [X, g0 - 1.7, c < 0 ? a : c], [X, Y(c < 0 ? a : c) + ph, c < 0 ? a : c], [X, Y(c < 0 ? c : b) + ph, c < 0 ? c : b]]); const s0 = c < 0 ? c : a, s1 = c < 0 ? b : c; F([[X, I(s1) ?? sp, s1], [X, I(s0) ?? sp, s0], [X, Y(s0) + ph, s0], [X, Y(s1) + ph, s1]]); } else F([[X, lb, b], [X, la, a], [X, Y(a) + ph, a], [X, Y(b) + ph, b]]); rub(g, 0.9); g.poly((e > 0 ? (p) => p.reverse() : (p) => p)([[e * hw, Y(b) - 0.05, b], [e * hw, Y(a) - 0.05, a], [e * hw, Y(a) + ph, a], [e * hw, Y(b) + ph, b]])); ash(g, 1.16); const x0 = e > 0 ? hw - 0.06 : -B - 0.06, x1 = e > 0 ? B + 0.06 : -hw + 0.06; g.quad([x0, Y(b) + ph + 0.14, b], [x1, Y(b) + ph + 0.14, b], [x1, Y(a) + ph + 0.14, a], [x0, Y(a) + ph + 0.14, a]); for (const [X2, f] of [[x1, 1], [x0, -1]]) { const p = [[X2, Y(b) + ph - 0.02, b], [X2, Y(a) + ph - 0.02, a], [X2, Y(a) + ph + 0.14, a], [X2, Y(b) + ph + 0.14, b]]; g.poly(f > 0 ? p : p.reverse()); } }
    ash(g, 1.22); for (let i = 0; i < 9; i++) { const t = Math.PI * (i + 0.5) / 9, v = -Math.cos(t) * R, y = sp + Math.sin(t) * (top - sp); g.push().move(X, y, v).rotX(-Math.atan2(Math.cos(t) * (top - sp) / R, Math.sin(t))); g.box(e > 0 ? -0.04 : -0.07, 0, -0.33, e > 0 ? 0.07 : 0.04, 0.38, 0.33, e > 0 ? 'x' : 'X'); g.pop(); }
    for (const v of [-L, L]) { const t = pierLow(g, e * (hw + 0.25), v, Math.min(ya, yb) - 0.7, (v < 0 ? ya : yb) + 1.05, 0.72); const [px, pz] = W2(e * (hw + 0.25), v); env.col.box(new Rect(px, pz, 0.38, 0.38, ry), ya - 0.7, (v < 0 ? ya : yb) + 1.3); }
  }
  ash(g, 0.7, 0.8); for (let i = 0; i < 10; i++) { const t = Math.PI * i / 10, u = Math.PI * (i + 1) / 10, p = (a, X) => [X, sp + Math.sin(a) * (top - sp), -Math.cos(a) * R]; g.quad(p(t, -B), p(t, B), p(u, B), p(u, -B)); } g.pop(); // нижняя сторона арки
  const seg = 6; for (let i = 0; i < seg; i++) { const a = -L + 2 * L * i / seg, b = -L + 2 * L * (i + 1) / seg, [cx, cz] = W2(0, (a + b) / 2); env.col.ramp(new Rect(cx, cz, hw + 0.05, (b - a) / 2, ry), Y(a), Y(b), { th: 0.3 }); for (const e of [-1, 1]) { const [px, pz] = W2(e * (hw + 0.25), (a + b) / 2); env.col.box(new Rect(px, pz, 0.27, (b - a) / 2, ry), Math.min(Y(a), Y(b)) - 0.4, Math.max(Y(a), Y(b)) + 0.84); } }
  const rect = new Rect(x, z, hw + 0.5, L, ry); env.plan.decks.push({ rect, y: (px, pz) => Y(clamp(rect.lz(px, pz), -L, L)) }); return { rect };
}
function pierLow(g, x, z, y0, y1, w) { rub(g, 1.0); g.boxc(x, y0, z, w, y1 - y0, w, 'yY'); ash(g, 1.2); loft(g, [oct(y1, w / 2 + 0.03, w / 2 + 0.03, 0.02, x, z), oct(y1 + 0.08, w / 2 + 0.09, w / 2 + 0.09, 0.02, x, z), oct(y1 + 0.18, w / 2 + 0.09, w / 2 + 0.09, 0.02, x, z), oct(y1 + 0.42, 0.05, 0.05, 0.02, x, z)], 'b'); return y1; }
/** Бревенчатый мостик с перилами. */
export function logBridge(env, x, z, ry, hw, L = 3.7) {
  const C = Math.cos(ry), Sn = Math.sin(ry), W2 = (u, v) => [x + C * u + Sn * v, z - Sn * u + C * v], ya = env.gy(...W2(0, -L)) + 0.1, yb = env.gy(...W2(0, L)) + 0.1, y = Math.max(ya, yb) + 0.12, k = env.sinks(x, z), g = k.base, N = k.near, r = new RNG('мост' + Math.round(x)); g.push().move(x, 0, z).rotY(ry); N.push().move(x, 0, z).rotY(ry);
  for (const u of [-hw + 0.25, 0, hw - 0.25]) { g.mat('bark', '#6f5a45'); g.push().move(u, y - 0.32, -L).rotX(Math.PI / 2); g.cyl(0, 0, 0, 0.17, 0.17, 2 * L, 7, { smooth: true, bottom: true }); g.pop(); } const n = Math.round(L * 2 / 0.3); for (let i = 0; i < n; i++) { const v = -L + (i + 0.5) * 2 * L / n; g.mat('planks', tint('#7d6248', r.range(0.88, 1.1)), { rot: 0 }); g.box(-hw - r.range(0, 0.12), y - 0.15, v - L / n + 0.015, hw + r.range(0, 0.12), y + r.range(-0.012, 0.012), v + L / n - 0.015, 'y'); }
  g.mat('beam', '#5b4634'); for (const e of [-1, 1]) { for (const v of [-L + 0.15, -L / 3, L / 3, L - 0.15]) g.boxc(e * hw, y - 0.5, v, 0.15, 1.55, 0.15, 'y'); g.beam([e * hw, y + 0.98, -L], [e * hw, y + 0.98, L], 0.12, 0.12); N.mat('beam', '#5b4634'); N.beam([e * hw, y + 0.5, -L], [e * hw, y + 0.5, L], 0.07, 0.1); N.beam([e * hw, y + 0.05, -L / 3], [e * hw, y + 0.95, L / 3], 0.06, 0.09); const [px, pz] = W2(e * hw, 0); env.col.box(new Rect(px, pz, 0.09, L, ry), y - 0.3, y + 1.04); }
  g.pop(); N.pop(); env.col.box(new Rect(x, z, hw, L - 0.55, ry), y - 0.4, y, { floor: true }); for (const e of [-1, 1]) { const [cx, cz] = W2(0, e * (L - 0.05)), a = e > 0 ? yb : ya; env.col.ramp(new Rect(cx, cz, hw, 0.55, ry), e > 0 ? y : a - 0.06, e > 0 ? a - 0.06 : y); g.push().move(x, 0, z).rotY(ry); g.mat('planks', '#6d543d'); const v0 = e * (L - 0.6), v1 = e * (L + 0.5), p = [[-hw, y + 0.004, v0], [hw, y + 0.004, v0], [hw, a - 0.05, v1], [-hw, a - 0.05, v1]]; g.poly(e > 0 ? p.reverse() : p); g.pop(); } const rect = new Rect(x, z, hw, L, ry); env.plan.decks.push({ rect, y: () => y }); return { rect };
}

/** Водопад с отвесной скалы и озерцо под ним. */
export function cliffFall(env, x, zTop, zBot, w, yb) {
  const W = env.water, gy = env.gy, H = []; for (let z = zTop; z <= zBot; z += 0.5) { let h = -1e9; for (const d of [-w * 0.8, 0, w * 0.8]) h = Math.max(h, gy(x + d, z)); H.push([z + 0.35, h + 0.12]); } H.push([zBot + 0.4, yb]); // вода обгоняет уступы: берём верхнюю огибающую
  const U = [H[0]]; for (let i = 1; i < H.length; i++) { while (U.length > 1) { const a = U[U.length - 2], b = U[U.length - 1], c = H[i]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) >= 0) U.pop(); else break; } U.push(H[i]); }
  const pts = []; for (let i = 1; i < U.length; i++) { const a = U[i - 1], b = U[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 4)); for (let k = 0; k < n; k++) { const t = k / n; pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); } } pts.push(U[U.length - 1]); const top = pts[0][1];
  for (const [dx, hw, off, ao, rnd] of [[0, w, 0, 0.9, 0], [-0.7, w * 0.62, 0.3, 0.75, 60], [0.9, w * 0.5, 0.5, 0.7, 130], [0.1, w * 0.3, 0.8, 0.6, 200]]) { W.mat('plain', '#dcedf3', { em: 9, ao, rnd, scale: 0.55 }); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], ka = (top - a[1]) / (top - yb), kb = (top - b[1]) / (top - yb), wa = hw * (0.72 + 0.5 * ka), wb = hw * (0.72 + 0.5 * kb), oa = off * Math.min(1, ka * 6), ob = off * Math.min(1, kb * 6); W.quad([x + dx * ka - wb, b[1], b[0] + ob], [x + dx * kb + wb, b[1], b[0] + ob], [x + dx * ka + wa, a[1], a[0] + oa], [x + dx * ka - wa, a[1], a[0] + oa]); } }
  env.city.sounds.push({ kind: 'river', x, y: yb + 3, z: zBot, r: 75, k: 1.7 }); for (let i = 0; i < 3; i++) env.smoke.push({ x: x + (i - 1) * 2.2, z: zBot + 1.2 + (i % 2), y: yb + 0.2, size: 1.9, always: true, mist: true }); return pts;
}

