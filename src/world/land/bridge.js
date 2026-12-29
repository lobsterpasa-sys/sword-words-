import { RNG } from '../../core/rng.js';
import { Rect, Path, lerp } from '../../core/math.js';
import { Kit, tint } from '../city/kit.js';
import * as P from '../city/props.js';
import { basket, washtub } from '../city/furniture.js';

// Каменный мост у западных ворот и причал с лодками.

const ST = '#a9a193';

export function bridge(env) {
  const { plan, col } = env, geo = plan.geo, s = geo.site, path = new Path(geo.roads[3].pts.map((p) => [p[0] - s.x, p[1] - s.z]));
  let a = -1, b = -1; for (let t = 0; t < Math.min(path.len, 170); t += 0.5) { const q = path.at(t); if (geo.riverEdge(q.x + s.x, q.z + s.z) < 0) { if (a < 0) a = t; b = t; } }
  if (a < 0) return null;
  const A = path.at(a - 17), B = path.at(b + 17), dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz), r = Math.atan2(-dz, dx), h = L / 2, W = 2.95, w = 2.55, R = new Rect((A.x + B.x) / 2, (A.z + B.z) / 2, h, W, r);
  const Y0 = env.gy(A.x, A.z) + 0.03, Y1 = env.gy(B.x, B.z) + 0.03, um = (a + b) / 2 - (a - 17) - h, y = (u) => { const t = (u + h) / L; return lerp(Y0, Y1, t) + 1.15 * Math.sin(Math.PI * t) ** 1.3; };
  const spans = [{ c: um - 11.4, r: 4.3, e: 2.9 }, { c: um, r: 5.2, e: 3.75 }, { c: um + 11.4, r: 4.3, e: 2.9 }], yS = 0.95, lo = -4;
  const us = new Set([-h, h]); for (let u = -h; u < h; u += 1.6) if (!spans.some((q) => Math.abs(u - q.c) < q.r + 0.3)) us.add(u);
  for (const q of spans) for (let i = 0; i <= 14; i++) us.add(q.c - Math.cos(i / 14 * Math.PI) * q.r); const U = [...us].sort((p, q) => p - q);
  const arch = (u) => { for (const q of spans) { const d = Math.abs(u - q.c) / q.r; if (d < 1 - 1e-6) return yS + q.e * Math.sqrt(1 - d * d); } return null; };
  const out = env.sinks(R.x, R.z), K = new Kit({ rect: R, y: 0, out, col, acts: env.acts, lights: env.lights, rng: new RNG('мост') }), g = out.base, N = out.near;
  for (let i = 1; i < U.length; i++) {
    const u0 = U[i - 1], u1 = U[i], m = (u0 + u1) / 2, sp = spans.find((q) => Math.abs(m - q.c) < q.r), l0 = sp ? arch(u0) ?? yS : lo, l1 = sp ? arch(u1) ?? yS : lo, y0 = y(u0), y1 = y(u1);
    g.mat('rubble', ST, { scale: 0.8 }); g.quad([u0, l0, W], [u1, l1, W], [u1, y1, W], [u0, y0, W]); g.quad([u1, l1, -W], [u0, l0, -W], [u0, y0, -W], [u1, y1, -W]);
    if (sp) { g.mat('ashlar', tint(ST, 0.86), { ao: 0.7 }); g.quad([u0, l0, -W - 0.06], [u1, l1, -W - 0.06], [u1, l1, W + 0.06], [u0, l0, W + 0.06]); g.mat('ashlar', tint(ST, 1.16)); const k = (sp.r + 0.55) / sp.r, o = (u, v) => [sp.c + (u - sp.c) * k, yS + (v - yS) * (sp.e + 0.55) / sp.e]; const p = o(u0, l0), q = o(u1, l1); g.quad([u0, l0, W + 0.06], [u1, l1, W + 0.06], [q[0], q[1], W + 0.06], [p[0], p[1], W + 0.06]); g.quad([u1, l1, -W - 0.06], [u0, l0, -W - 0.06], [p[0], p[1], -W - 0.06], [q[0], q[1], -W - 0.06]); for (const e of [-1, 1]) { const v = [[p[0], p[1], e * (W + 0.06)], [q[0], q[1], e * (W + 0.06)], [q[0], q[1], e * W], [p[0], p[1], e * W]]; g.poly(e > 0 ? v : v.reverse()); } }
    g.mat('cobble', '#8d867a'); g.quad([u0, y0, w], [u1, y1, w], [u1, y1, -w], [u0, y0, -w]);
    for (const e of [-1, 1]) { const zi = e * w, zo = e * W, p = (u, v, z) => [u, v, z], f = (q) => g.poly(e > 0 ? q : q.reverse()); g.mat('rubble', tint(ST, 0.97), { scale: 0.8 }); f([p(u1, y1, zi), p(u0, y0, zi), p(u0, y0 + 0.86, zi), p(u1, y1 + 0.86, zi)]); f([p(u0, y0, zo), p(u1, y1, zo), p(u1, y1 + 0.86, zo), p(u0, y0 + 0.86, zo)]); g.mat('ashlar', tint(ST, 1.14)); const a0 = e * (w - 0.07), b0 = e * (W + 0.07); f([p(u0, y0 + 0.98, b0), p(u1, y1 + 0.98, b0), p(u1, y1 + 0.98, a0), p(u0, y0 + 0.98, a0)]); f([p(u0, y0 + 0.84, b0), p(u1, y1 + 0.84, b0), p(u1, y1 + 0.98, b0), p(u0, y0 + 0.98, b0)]); f([p(u1, y1 + 0.84, a0), p(u0, y0 + 0.84, a0), p(u0, y0 + 0.98, a0), p(u1, y1 + 0.98, a0)]); f([p(u0, y0 + 0.84, zo), p(u1, y1 + 0.84, zo), p(u1, y1 + 0.84, b0), p(u0, y0 + 0.84, b0)]); }
  }
  // быки и ледорезы
  for (const q of spans) for (const e of [-1, 1]) { const x = q.c + e * q.r; g.mat('ashlar', tint(ST, 0.8), { ao: 0.75 }); if (e > 0) g.quad([x, lo, -W], [x, lo, W], [x, yS, W], [x, yS, -W]); else g.quad([x, lo, W], [x, lo, -W], [x, yS, -W], [x, yS, W]); } // боковины под сводами смотрят в пролёт
  for (const x of [um - 6.15, um + 6.15]) for (const e of [-1, 1]) { const t = 0.95, z0 = e * W, z1 = e * (W + 1.5), yt = 2.5, f = (q) => g.poly(e > 0 ? q : q.reverse()); g.mat('ashlar', tint(ST, 0.96)); f([[x - t, lo, z0], [x, lo, z1], [x, yt, z1], [x - t, yt, z0]]); f([[x, lo, z1], [x + t, lo, z0], [x + t, yt, z0], [x, yt, z1]]); g.mat('ashlar', tint(ST, 1.14)); f([[x - t, yt, z0], [x, yt, z1], [x, yt + 1.3, z0]]); f([[x, yt, z1], [x + t, yt, z0], [x, yt + 1.3, z0]]); }
  for (const u of [-h, h]) for (const e of [-1, 1]) { const Y = y(u); g.mat('ashlar', tint(ST, 1.06)); g.boxc(u, Y - 1.5, e * (w + 0.2), 0.7, 2.75, 0.7, 'y'); g.mat('ashlar', tint(ST, 1.16)); g.boxc(u, Y + 1.25, e * (w + 0.2), 0.86, 0.14, 0.86); g.push().move(u, Y + 1.39, e * (w + 0.2)).rotY(Math.PI / 4); g.cone(0, 0, 0, 0.5, 0.42, 4); g.pop(); K.solid(u - 0.35, e * (w + 0.2) - 0.35, u + 0.35, e * (w + 0.2) + 0.35, Y - 1.5, Y + 1.4); }
  // столкновения: настил — цепочка наклонных плит
  const n = Math.ceil(L / 3); for (let i = 0; i < n; i++) { const u0 = -h + L * i / n, u1 = -h + L * (i + 1) / n, c = (u0 + u1) / 2, y0 = y(u0), y1 = y(u1); col.ramp(new Rect(R.wx(c, 0), R.wz(c, 0), W, (u1 - u0) / 2 + 0.02, r + Math.PI / 2), y0, y1, { deck: true }); for (const e of [-1, 1]) K.solid(u0, e * w, u1, e * W, Math.min(y0, y1) - 1.2, Math.max(y0, y1) + 0.96); }
  for (const x of [um - 6.2, um + 6.2]) K.solid(x - 0.95, -W, x + 0.95, W, lo, 2.2);
  K.done();
  // фонари на мосту и скамьи-ниши
  for (const [u, e] of [[-h + 3, 1], [um, -1], [h - 3, 1], [um, 1]]) { const z = e * (w - 0.12); plan.lamps.push({ x: R.wx(u, z), z: R.wz(u, z), y: y(u), yaw: r + (e > 0 ? Math.PI : 0) }); }
  env.city.sounds.push({ kind: 'river', x: R.wx(um, 0), y: 1, z: R.wz(um, 0), r: 46 }); void N;
  return { rect: R, y, um };
}

/** Причал ниже моста: помост, лестница по берегу, лодки, бочки, сети. */
export function docks(env) {
  const { plan } = env, geo = plan.geo, s = geo.site; let z = 40, x = -176; const e = (X, Z) => geo.riverEdge(X + s.x, Z + s.z); while (x > -230 && e(x, z) > 0) x -= 0.25; if (x <= -230) return;
  const y = 0.62, r = new RNG('причал'), R = new Rect(x - 1.9, z, 7.2, 3.1, Math.PI / 2), out = env.sinks(R.x, R.z), K = new Kit({ rect: R, y, out, col: env.col, acts: env.acts, lights: env.lights, rng: r }), g = out.base, N = out.near, hx = R.hx, hz = R.hz, wd = '#8a7050'; // местная +Z смотрит на берег
  g.mat('planks', wd); g.box(-hx, -0.12, -hz, hx, 0, hz); K.solid(-hx, -hz, hx, hz, -0.4, 0, { floor: true }); g.mat('beam', '#5f4a34'); for (let i = 0; i <= 5; i++) { const u = -hx + 0.2 + i * (hx * 2 - 0.4) / 5; for (const v of [-hz + 0.18, 0, hz - 0.18]) { g.cyl(u, -3.6, v, 0.13, 0.12, v < 0 ? 4.35 : 3.5, 7, { smooth: true }); } if (i % 5) K.solidC(u, -hz + 0.18, 0.14, 0, 0.8); }
  // лестница на берег
  let run0 = 9; { const X0 = -1.1, X1 = 1.1; let run = 9; const top = () => env.gy(R.wx(0, hz + run), R.wz(0, hz + run)) - y; while (run < 16 && top() < 4.6) run += 0.5; run0 = run; const T = top() + 0.05; K.inn = out.base; K.stairs(X0, X1, hz - 0.05, hz + run, 0, T, { rail: 1, color: '#8a7050' }); K.inn = null; // сдвиг места уже задан: второй Kit сдвинул бы лестницу дважды
    for (const X of [X0, X1]) K.solidR(X, hz + run / 2, 0.05, run / 2, 0, 0, T * 0.5); }
  env.city.dock = { rect: R, y, hx, hz, top: hz + run0 };
  const boats = [[-4.6, -hz - 0.95, 1.52], [0.4, -hz - 1.0, 1.62], [hx + 1.1, -0.6, 0.12]]; for (const [bx, bz, a] of boats) { N.push().move(bx, -y - 0.16, bz).rotY(a); P.boat(N, r); N.pop(); N.mat('fabric', '#b59c74'); N.beam([bx, -y + 0.45, bz + (bz < -1 ? 0.4 : 0)], [Math.max(-hx + 0.2, Math.min(hx - 0.2, bx)), 0.45, Math.max(-hz + 0.18, bz)], 0.025, 0.025); }
  for (const [u, v, k] of [[-6.4, 1.8, 0], [-5.7, 2.2, 0], [5.9, 2.1, 1], [6.3, 1.3, 1], [5.2, 2.3, 2]]) { N.push().move(u, 0, v).rotY(r.next() * 6); if (k === 0) P.barrel(N, r); else if (k === 1) P.crate(N, r); else P.sack(N, r); N.pop(); K.solidC(u, v, 0.32, 0, k ? 0.55 : 0.84); }
  // сушилка для сетей
  { const u0 = -4.4, u1 = -1.9, v = 2.2; N.mat('beam', '#7a6248'); for (const u of [u0, u1]) N.boxc(u, 0, v, 0.08, 1.9, 0.08, 'y'); N.beam([u0, 1.85, v], [u1, 1.85, v], 0.06, 0.06); N.mat('fabric', '#a89a78'); for (let i = 0; i <= 12; i++) { const t = i / 12, d = 0.5 + 0.75 * Math.sin(Math.PI * t); N.beam([lerp(u0, u1, t), 1.84, v], [lerp(u0, u1, Math.min(1, t + 0.09)), 1.84 - d, v + 0.06], 0.012, 0.012); N.beam([lerp(u0, u1, t), 1.84, v], [lerp(u0, u1, Math.max(0, t - 0.09)), 1.84 - d, v + 0.06], 0.012, 0.012); } K.solid(u0, v - 0.08, u1, v + 0.08, 0, 1.9); }
  // место прачки: корыто у края, корзина с бельём, верёвка на берегу; у рыбаков — вёдра
  N.push().move(5.5, 0, -hz + 0.58).rotY(Math.PI); washtub(N, r, true); N.pop(); K.solidC(5.5, -hz + 0.58, 0.36, 0, 0.44); N.push().move(4.75, 0, -hz + 1.15).rotY(0.4); basket(N, r, 'linen'); N.pop(); K.solidC(4.75, -hz + 1.15, 0.26, 0, 0.32); for (const u of [-5.3, -1.75, 2.85]) { N.push().move(u, 0, -hz + 0.62); P.bucket(N); N.pop(); K.solidC(u, -hz + 0.62, 0.16, 0, 0.28); }
  N.push().move(2.8, 0, 2.3).rotY(Math.PI); P.bench(N, 1.8, r); N.pop(); K.solid(1.9, 2.12, 3.7, 2.48, 0, 0.46); K.act(2.8, 0.47, 2.3, { type: 'sit', label: 'Сесть на скамью', ry: Math.PI }); K.done();
  env.city.bare.push(new Rect(R.wx(0, hz + run0 / 2), R.wz(0, hz + run0 / 2), 1.35, run0 / 2 + 0.5, R.r)); // трава не прорастает сквозь ступени
  { const u = 5.2, v = hz + run0 + 2.2, X = R.wx(u, v), Z = R.wz(u, v), q = env.sinks(X, Z), Y = Math.min(env.gy(R.wx(u - 2, v), R.wz(u - 2, v)), env.gy(R.wx(u + 2, v), R.wz(u + 2, v))) + 0.06; for (const k of [q.near, q.cloth]) k.push().move(X, Y, Z).rotY(R.r); P.laundry(q.near, q.cloth, 4, r); for (const k of [q.near, q.cloth]) k.pop(); for (const e of [-2, 2]) env.col.cyl(R.wx(u + e, v), R.wz(u + e, v), 0.07, Y - 0.4, Y + 2); }
  plan.lamps.push({ x: R.wx(hx - 0.3, -hz + 0.35), z: R.wz(hx - 0.3, -hz + 0.35), y, yaw: R.r - Math.PI / 2 });
}
