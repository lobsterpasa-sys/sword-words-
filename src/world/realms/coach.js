import { RNG } from '../../core/rng.js';
import { TAU } from '../../core/math.js';
import { tint } from '../city/kit.js';
import * as P from '../city/props.js';
import { kitAt } from '../land/places.js';

// Почтовая карета у ворот каждой столицы: пара лошадей, сундуки на крыше, столб с рожком. На ней ездят между странами.

/** Рессорная карета. Вперёд — +Z. ski — полозья вместо колёс, для страны, где снег не тает. */
function coach(g, near, glass, r, { body, trim, roof, ski }) {
  const W = 0.72, L0 = -1.2, L1 = 0.72, Y0 = 0.72, Y1 = 1.32, Y2 = 2.16;
  // ход: брус, оси, колёса или полозья
  g.mat('beam', '#4a3524'); g.box(-0.09, 0.5, -1.25, 0.09, 0.62, 1.7); for (const z of [-0.95, 1.2]) g.box(-0.78, 0.44, z - 0.06, 0.78, 0.56, z + 0.06);
  if (ski) for (const s of [-1, 1]) { g.mat('beam', '#5b4230'); for (const z of [-0.95, 1.2]) g.beam([s * 0.74, 0.5, z], [s * 0.8, 0.1, z], 0.08, 0.1); g.mat('beam', '#7a5a3c'); g.beam([s * 0.8, 0.07, -1.75], [s * 0.8, 0.07, 1.75], 0.09, 0.1); g.beam([s * 0.8, 0.07, 1.72], [s * 0.8, 0.32, 2.1], 0.09, 0.09); g.beam([s * 0.8, 0.3, 2.08], [s * 0.8, 0.62, 2.14], 0.09, 0.08); g.mat('metal', '#6d7278', { gloss: 0.5 }); g.box(s * 0.8 - 0.045, 0.0, -1.75, s * 0.8 + 0.045, 0.025, 1.75); }
  else for (const [z, R] of [[-0.95, 0.6], [1.2, 0.48]]) for (const s of [-1, 1]) { near.push().move(s * 0.86, R, z).rotY(Math.PI / 2); P.wheel(near, R, 10); near.pop(); g.mat('metal', '#3a3a3e'); g.push().move(s * 0.86, R, z).rotZ(Math.PI / 2); g.cyl(0, -0.07, 0, 0.09, 0.09, 0.14, 8, { smooth: true, bottom: true }); g.pop(); }
  // кузов: нижняя часть сужается, верх прямой
  const lo = [[-W + 0.14, L0 + 0.16], [W - 0.14, L0 + 0.16], [W - 0.14, L1 - 0.12], [-W + 0.14, L1 - 0.12]], hi = [[-W, L0], [W, L0], [W, L1], [-W, L1]], wall = (A, B, ya, yb) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad([A[j][0], ya, A[j][1]], [A[i][0], ya, A[i][1]], [B[i][0], yb, B[i][1]], [B[j][0], yb, B[j][1]]); } };
  g.mat('planks', body, { gloss: 0.25 }); wall(lo, hi, Y0, Y1); g.mat('planks', tint(body, 0.62)); g.quad([lo[0][0], Y0, lo[0][1]], [lo[1][0], Y0, lo[1][1]], [lo[2][0], Y0, lo[2][1]], [lo[3][0], Y0, lo[3][1]]); g.mat('planks', tint(body, 1.12), { gloss: 0.25 }); wall(hi, hi, Y1, Y2);
  g.mat('beam', trim, { gloss: 0.4 }); for (const y of [Y1, Y2 - 0.03]) { for (const s of [-1, 1]) { g.box(s * W - 0.03, y - 0.03, L0 - 0.03, s * W + 0.03, y + 0.03, L1 + 0.03); } g.box(-W, y - 0.03, L0 - 0.03, W, y + 0.03, L0 + 0.02); g.box(-W, y - 0.03, L1 - 0.02, W, y + 0.03, L1 + 0.03); } for (const [x, z] of hi) g.box(x - 0.035, Y1, z - 0.035, x + 0.035, Y2, z + 0.035, 'yY');
  // дверца и окна
  for (const s of [-1, 1]) { g.mat('beam', trim, { gloss: 0.4 }); for (const z of [-0.56, 0.1]) g.boxc(s * (W + 0.012), 0.92, z, 0.03, 1.2, 0.035); g.mat('metal', '#d9b24a', { gloss: 0.7 }); g.octa(s * (W + 0.05), 1.42, 0.02, 0.035); for (const [a, b] of [[-0.48, 0.02], [-1.08, -0.68], [0.2, 0.6]]) { const q = s * (W + 0.008); g.mat('plain', '#241d18', { gloss: 0.6 }); const p = [[q, Y1 + 0.2, b], [q, Y1 + 0.2, a], [q, Y2 - 0.16, a], [q, Y2 - 0.16, b]]; g.poly(s > 0 ? p : p.reverse()); g.mat('fabric', trim); const c = [[q + s * 0.006, Y2 - 0.36, b], [q + s * 0.006, Y2 - 0.36, a], [q + s * 0.006, Y2 - 0.16, a], [q + s * 0.006, Y2 - 0.16, b]]; g.poly(s > 0 ? c : c.reverse()); } g.mat('metal', '#3a3a3e'); g.box(s * 0.62 - 0.14, 0.5, -0.42, s * 0.62 + 0.2, 0.53, -0.04); }
  // крыша со скруглением, сундуки, скатки
  const n = 6, arc = Array.from({ length: n + 1 }, (_, i) => { const u = i / n * 2 - 1; return [u * (W + 0.1), Y2 + 0.02 + 0.16 * (1 - u * u)]; }); g.mat('planks', roof, { gloss: 0.2 }); for (let i = 0; i < n; i++) { const [a, ya] = arc[i], [b, yb] = arc[i + 1]; g.quad([a, ya, L1 + 0.12], [b, yb, L1 + 0.12], [b, yb, L0 - 0.12], [a, ya, L0 - 0.12]); } for (const [z, f] of [[L1 + 0.12, 1], [L0 - 0.12, -1]]) { const p = [...arc.map(([a, y]) => [a, y, z])]; g.poly(f > 0 ? p.reverse() : p); } g.mat('planks', tint(roof, 0.6)); g.quad([-W - 0.1, Y2 + 0.02, L0 - 0.12], [W + 0.1, Y2 + 0.02, L0 - 0.12], [W + 0.1, Y2 + 0.02, L1 + 0.12], [-W - 0.1, Y2 + 0.02, L1 + 0.12]);
  near.mat('beam', '#6d5138'); near.box(-0.5, Y2 + 0.14, -1.05, 0.02, Y2 + 0.5, -0.35); near.mat('metal', '#3a3a3e'); for (const x of [-0.42, -0.06]) near.box(x - 0.02, Y2 + 0.14, -1.06, x + 0.02, Y2 + 0.51, -0.34); near.mat('fabric', '#8a6d4a'); near.blob(0.34, Y2 + 0.32, -0.75, 0.22, 0.2, 0.32, 1, 0.05, r); near.mat('fabric', '#a5493a'); near.push().move(0, Y2 + 0.24, 0.1).rotZ(Math.PI / 2); near.cyl(0, -0.5, 0, 0.12, 0.12, 1.0, 8, { smooth: true, bottom: true }); near.pop(); near.mat('beam', '#c9ad72'); for (const x of [-0.3, 0.3]) near.box(x - 0.02, Y2 + 0.12, -0.03, x + 0.02, Y2 + 0.38, 0.24);
  // козлы и подножка
  g.mat('planks', tint(body, 0.8)); g.box(-0.6, 1.3, L1 + 0.02, 0.6, 1.4, L1 + 0.56); g.box(-0.58, 0.72, L1 + 0.02, 0.58, 1.3, L1 + 0.4, 'z'); g.box(-0.56, 0.74, L1 + 0.4, 0.56, 0.8, L1 + 1.02); g.poly([[-0.56, 0.78, L1 + 1.0], [0.56, 0.78, L1 + 1.0], [0.56, 1.12, L1 + 1.16], [-0.56, 1.12, L1 + 1.16]]); g.poly([[0.56, 0.78, L1 + 1.0], [-0.56, 0.78, L1 + 1.0], [-0.56, 1.12, L1 + 1.16], [0.56, 1.12, L1 + 1.16]]); g.mat('fabric', '#6d4a3a'); g.box(-0.56, 1.4, L1 + 0.06, 0.56, 1.47, L1 + 0.5);
  // фонари по углам
  for (const s of [-1, 1]) { g.mat('metal', '#33353a', { gloss: 0.4 }); g.boxc(s * (W + 0.1), 1.62, L1 + 0.05, 0.14, 0.03, 0.14); g.boxc(s * (W + 0.1), 1.86, L1 + 0.05, 0.15, 0.03, 0.15); g.cone(s * (W + 0.1), 1.89, L1 + 0.05, 0.09, 0.09, 6); glass.mat('plain', '#ffdc9a', { em: 2 }); glass.boxc(s * (W + 0.1), 1.65, L1 + 0.05, 0.1, 0.21, 0.1); }
  // дышло и вальки
  g.mat('beam', '#6d5138'); g.beam([0, 0.58, 1.6], [0, 0.86, 3.9], 0.08, 0.08); g.beam([-0.95, 0.62, 1.95], [0.95, 0.62, 1.95], 0.07, 0.07);
}
/** Столб с почтовым рожком. */
function hornPost(g, c1, c2) {
  g.mat('beam', '#5a4230'); g.boxc(0, -0.4, 0, 0.14, 3.3, 0.14, 'y'); g.beam([0, 2.62, 0], [0.95, 2.62, 0], 0.09, 0.09); g.beam([0, 2.15, 0], [0.45, 2.6, 0], 0.07, 0.07); g.mat('metal', '#3a3a3e'); for (const x of [0.34, 0.8]) g.boxc(x, 2.34, 0, 0.02, 0.24, 0.02); g.mat('planks', c1); g.boxc(0.57, 1.7, 0, 0.72, 0.66, 0.05); g.mat('beam', c2); for (const y of [1.7, 2.33]) g.boxc(0.57, y, 0, 0.78, 0.05, 0.07); for (const x of [0.2, 0.94]) g.boxc(x, 1.7, 0, 0.05, 0.66, 0.07);
  for (const s of [-1, 1]) { g.mat('metal', '#e2b64a', { gloss: 0.7 }); const n = 12, R = 0.17, z = s * 0.045, p = (a, q) => [0.56 + Math.cos(a) * q, 2.03 + Math.sin(a) * q]; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, [x0, y0] = p(a, R), [x1, y1] = p(b, R), [x2, y2] = p(b, R - 0.05), [x3, y3] = p(a, R - 0.05), q = [[x0, y0, z], [x1, y1, z], [x2, y2, z], [x3, y3, z]]; g.poly(s > 0 ? q : q.reverse()); } const h = [[0.5, 1.89, z], [0.8, 1.8, z], [0.8, 1.98, z], [0.5, 1.93, z]], m = [[0.38, 2.14, z], [0.3, 2.22, z], [0.33, 2.24, z], [0.42, 2.18, z]]; g.poly(s > 0 ? h : h.reverse()); g.poly(s > 0 ? m.reverse() : m); }
}

/** Стоянка почтовой кареты: (x, z) — середина кареты, ry — куда смотрят лошади. */
export function coachStop(env, x, z, ry, o = {}) {
  const r = new RNG('карета' + env.plan.geo.seedStr), R = env.city.realm, Q = { body: R.color, trim: '#e2b64a', roof: '#4a3a30', ...o }, K = kitAt(env, x, z, 1, 2.2, ry, r); coach(K.out.base, K.out.near, K.out.glass, r, Q); K.solid(-0.86, -1.5, 0.86, 1.9, -0.4, 2.4); K.solid(-0.1, 1.9, 0.1, 3.9, -0.2, 1.0);
  for (const s of [-1, 1]) K.light(s * 0.95, 1.8, 0.9, { r: 7, c: [1.5, 0.9, 0.4], fire: true }); const at = (a, b) => [K.rect.wx(a, b), K.rect.wz(a, b)];
  if (!o.noHorses) for (const s of [-1, 1]) { const [a, b] = at(s * 0.56, 3.05); env.city.pets.push({ kind: o.team || 'horse', x: a, z: b, y: env.gy(a, b), yaw: ry, coat: s > 0 ? 0 : 1, still: true }); }
  K.act(1.05, 1.5, -0.2, { type: 'coach', label: 'Поехать в другую страну', title: 'Почтовая карета', R: 3 }); K.act(-1.05, 1.5, -0.2, { type: 'coach', label: 'Поехать в другую страну', title: 'Почтовая карета', R: 3 }); K.done();
  { const side = o.side || 1, [a, b] = at(side * 2.1, -1.5), P2 = kitAt(env, a, b, 0.2, 0.2, ry + Math.PI / 2, r); hornPost(P2.out.base, R.color, '#e2b64a'); P2.solidC(0, 0, 0.12, -0.4, 2.9); P2.act(0.5, 1.9, 0, { type: 'coach', label: 'Поехать в другую страну', title: 'Почтовая карета', R: 2.6 }); P2.done(); const [u, v] = at(side * 1.9, 1.7); env.city.coach = { x: u, z: v, y: env.gy(u, v), yaw: ry + side * 0.9 }; }
}
