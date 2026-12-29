import { RNG } from '../../../core/rng.js';
import { Rect, lerp } from '../../../core/math.js';
import { BRIDGES, NESTS } from './const.js';
import { wood, plank, barkM, flat, face, bough, lantern, tuft, GLOW } from './wood.js';

// Висячие мосты между гнёздами: дощатый ход на двух канатах, поручни из верёвки с плетёной сеткой.

const ROPE = '#a48f68';
export function bridges(env) {
  const base = env.plan.baseY, city = env.city; for (const b of BRIDGES) {
    const r = new RNG(`мост ${b.a}:${b.b}`), n = Math.max(6, Math.round(b.L / 2.9)), sx = -b.uz, sz = b.ux, P = (t, u, v) => [b.x0 + (b.x1 - b.x0) * t + sx * u, base + b.y(t) + v, b.z0 + (b.z1 - b.z0) * t + sz * u], hw = b.hw, W = '#97794f', side = [sx, 0, sz], yaw = Math.atan2(b.ux, b.uz);
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, m = P((t0 + t1) / 2, 0, 0), S = env.sinks(m[0], m[2]), g = S.base, N = S.near, F = S.far, fine = S.fine || N; for (const G of new Set([g, N, F, fine])) G.push().home();
      // несущие канаты и тень снизу
      wood(g, '#6f5c40'); for (const e of [-1, 1]) g.beam(P(t0, e * (hw - 0.08), -0.1), P(t1, e * (hw - 0.08), -0.1), 0.09, 0.09); plank(g, '#54422e', 1, 0.5); face(g, [P(t0, -hw, -0.075), P(t0, hw, -0.075), P(t1, hw, -0.075), P(t1, -hw, -0.075)], [0, -1, 0]); plank(F, W, 0.92, 1, { rot: 1 }); face(F, [P(t0, -hw, -0.02), P(t0, hw, -0.02), P(t1, hw, -0.02), P(t1, -hw, -0.02)], [0, 1, 0]);
      // доски: каждая чуть своя
      const k = Math.round(b.L / n / 0.3); for (let j = 0; j < k; j++) { const a = lerp(t0, t1, (j + 0.06) / k), c = lerp(t0, t1, (j + 0.94) / k), w = r.range(-0.05, 0.05), l = -hw - 0.05 + w, q = hw + 0.05 + w; plank(N, W, r.range(0.84, 1.1), 1); face(N, [P(a, l, 0), P(a, q, 0), P(c, q, 0), P(c, l, 0)], [0, 1, 0]); wood(fine, W, 0.7); for (const [T, d] of [[a, -1], [c, 1]]) face(fine, [P(T, l, -0.055), P(T, q, -0.055), P(T, q, 0), P(T, l, 0)], [b.ux * d, 0, b.uz * d]); }
      // поручни
      const H = 1.05, dip = (t) => H + 0.0 * t; for (const e of [-1, 1]) { wood(N, ROPE); N.beam(P(t0, e * hw, dip(t0)), P(t1, e * hw, dip(t1)), 0.05, 0.05); wood(N, ROPE, 0.9); N.beam(P(t0, e * hw, 0.55), P(t1, e * hw, 0.55), 0.028, 0.028); wood(F, ROPE, 0.9); F.quad2(P(t0, e * hw, H - 0.035), P(t1, e * hw, H - 0.035), P(t1, e * hw, H + 0.035), P(t0, e * hw, H + 0.035)); for (let j = 0; j < 3; j++) { const a = lerp(t0, t1, j / 3), c = lerp(t0, t1, (j + 1) / 3); wood(N, ROPE, 0.96); N.quad2(P(a, e * hw, -0.05), P(lerp(a, c, 0.06), e * hw, -0.05), P(lerp(a, c, 0.06), e * hw, H), P(a, e * hw, H)); wood(fine, ROPE, 0.85); fine.beam(P(a, e * hw, 0.03), P(c, e * hw, H - 0.02), 0.014, 0.014); fine.beam(P(c, e * hw, 0.03), P(a, e * hw, H - 0.02), 0.014, 0.014); if (j === 1) { wood(F, ROPE, 0.85); F.quad2(P(a, e * hw, 0), P(lerp(a, c, 0.05), e * hw, 0), P(lerp(a, c, 0.05), e * hw, H), P(a, e * hw, H)); } } if (r.chance(0.2)) { const p = P(r.range(t0, t1), e * (hw - 0.1), 0); tuft(N, p[0], p[1], p[2], 0.08, r); } }
      // фонарики под поручнем через один пролёт
      if (i % 3 === 1) { const e = i % 2 ? 1 : -1, p = P(t0, e * (hw + 0.02), H); N.push().move(p[0], p[1], p[2]); lantern(N, 0.72); N.pop(); F.push().move(p[0], p[1], p[2]); flat(F, '#e6e08a', { em: 2 }); F.octa(0, -0.24, 0, 0.12, 0.15); F.pop(); if (i % 2) env.lights.push({ x: p[0], y: p[1] - 0.2, z: p[2], fire: true, r: 7, k: 0.42, c: GLOW }); }
      for (const G of new Set([g, N, F, fine])) G.pop();
      // ход и бока
      const L = b.L / n, y0 = base + b.y(t0), y1 = base + b.y(t1); env.col.ramp(new Rect(m[0], m[2], hw + 0.06, L / 2 + 0.03, yaw), y0, y1, { th: 0.24 }); for (const e of [-1, 1]) env.col.box(new Rect(m[0] + sx * e * (hw + 0.03), m[2] + sz * e * (hw + 0.03), 0.05, L / 2 + 0.03, yaw), Math.min(y0, y1), Math.max(y0, y1) + 1.12);
    }
    // живая арка: два сросшихся ствола несут мост снизу
    if (b.sag < 0) for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, S = env.sinks(...((p) => [p[0], p[2]])(P((t0 + t1) / 2, 0, 0))), g = S.base, N = S.near, R = (t) => 0.2 + 0.24 * Math.pow(Math.abs(t * 2 - 1), 1.4), Q = (t, e) => { const s = Math.sin(t * 19 + (e > 0 ? 0 : Math.PI)), p = P(t, 0.52 * s, -0.26 - R(t) - 0.12 * Math.cos(t * 19) * e - 1.5 * Math.pow(Math.abs(t * 2 - 1), 3)); return [...p, R(t)]; }; for (const G of [g, N]) G.push().home(); for (const e of [-1, 1]) { barkM(g, e > 0 ? '#7f6a52' : '#74604a'); bough(g, [Q(t0, e), Q((t0 * 2 + t1) / 3, e), Q((t0 + t1 * 2) / 3, e), Q(t1, e)], 7, { tip: false }); } if (i % 2) { const e = i % 4 === 1 ? 1 : -1, p = P(t0, e * (hw + 0.12), -0.2), L = r.range(0.7, 1.5); barkM(N, '#6f7a3e'); N.beam(p, [p[0], p[1] - L, p[2]], 0.02, 0.02, [1, 0, 0], false); for (let k = 0; k < 6; k++) tuft(N, p[0], p[1] - L * k / 5.5, p[2], 0.15, r); } for (const G of [g, N]) G.pop(); }
    // столбы у концов, перевязанные канатом
    for (const [t, d] of [[0, 1], [1, -1]]) { const p = P(t, 0, 0), S = env.sinks(p[0], p[2]), g = S.base, N = S.near; for (const G of [g, N]) G.push().home(); for (const e of [-1, 1]) { const a = P(t, e * (hw + 0.1), 0); a[0] -= b.ux * d * 0.12; a[2] -= b.uz * d * 0.12; barkM(g, '#7a654c'); g.cyl(a[0], a[1] - 0.6, a[2], 0.13, 0.105, 2.5, 7, { smooth: true }); wood(N, ROPE); for (const y of [0.98, 1.08, 1.7]) N.cyl(a[0], a[1] + y, a[2], 0.135, 0.135, 0.07, 7, { top: false }); env.col.cyl(a[0], a[2], 0.14, a[1] - 0.4, a[1] + 1.9); } barkM(g, '#7a654c'); const A = P(t, -(hw + 0.32), 1.86), B = P(t, 0, 2.02), C = P(t, hw + 0.32, 1.86); for (const q of [A, B, C]) { q[0] -= b.ux * d * 0.12; q[2] -= b.uz * d * 0.12; } bough(g, [[...A, 0.075], [...B, 0.095], [...C, 0.075]], 5); for (const G of [g, N]) G.pop(); }
    const k = Math.max(2, Math.round(b.L / 4)); (city.trails ||= []).push({ p: Array.from({ length: k + 1 }, (_, i) => { const p = P(i / k, 0, 0); return [p[0], p[2], p[1]]; }), both: true, w: 0.35 }); void side;
  }
}
void NESTS;
