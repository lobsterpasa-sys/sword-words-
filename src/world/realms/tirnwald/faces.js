import { TAU } from '../../../core/math.js';
import { antlers } from '../../city/styles.js';
import { PI, wood, plank, flat, gold, copper, shingle, face, bough, carvedLeaf, lantern, leafPts, tint, GOLD } from './wood.js';
import { bow } from './market.js';

// Лица больших домов на переднем фронтоне: трактир-филин, Зал Рогов, щит Зелёной Стражи, медный лист кузни.

const on = (g, P, u, v, d, fn) => { const o = P(u, v, d), e = P(u + 1, v, d); g.push().move(...o).rotY(Math.atan2(-(e[2] - o[2]), e[0] - o[0])); fn(g); g.pop(); };
const disc = (g, R, z, n = 20, x = 0, y = 0) => g.poly(Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [x + Math.cos(a) * R, y + Math.sin(a) * R, z]; }));

export const FACES = {
  /** Филин: глаза-окна светятся ночью, между ними клюв, над ними «брови» из резных перьев. */
  owl(N, P, H, half, h, K) {
    const B = K.out.base; for (const e of [-1, 1]) on(N, P, e * 1.62, 2.45, 0.05, () => { for (const g of [B]) { g.push(); g.m = N.m.slice(); } for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, p = leafPts(0.42, 0.72, 4).map(([x, y]) => { const v = y + 0.86; return [Math.sin(a) * v + Math.cos(a) * x, Math.cos(a) * v - Math.sin(a) * x, 0.03 + (i % 2) * 0.03]; }); wood(B, ['#b98f5c', '#d0b07a'][i % 2]); B.poly(p); } wood(B, '#5c452e'); disc(B, 1.0, 0.08); flat(B, '#e8a83c', { em: 2, gloss: 0.5 }); disc(B, 0.86, 0.1); flat(B, '#f6d070', { em: 2 }); disc(B, 0.6, 0.11); flat(B, '#17110c', { gloss: 0.7 }); disc(B, 0.36, 0.125, 16, -e * 0.1, 0); flat(B, '#f4efe2'); disc(B, 0.09, 0.13, 8, -e * 0.1 - 0.13, 0.15); wood(B, '#4d3926'); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, b = (i + 1) / 20 * TAU; B.beam([Math.cos(a) * 0.93, Math.sin(a) * 0.93, 0.13], [Math.cos(b) * 0.93, Math.sin(b) * 0.93, 0.13], 0.15, 0.12); } B.pop(); for (const s of [0, 1]) { wood(N, '#4d3926'); N.beam(s ? [-0.86, 0, 0.13] : [0, -0.86, 0.13], s ? [0.86, 0, 0.13] : [0, 0.86, 0.13], 0.05, 0.05); } });
    // клюв и брови
    on(B, P, 0, 1.0, 0, (g) => { const T = [0, 1.45, 0.1], L = [-0.42, 0.95, 0.08], R = [0.42, 0.95, 0.08], F = [0, 0.86, 0.72], D = [0, 0, 0.5]; wood(g, '#d0962f'); for (const q of [[T, L, F], [R, T, F], [L, D, F], [D, R, F]]) { const n = [q[0][0] + q[1][0], (q[0][1] + q[1][1]) / 2 - 0.8, 1]; face(g, q, n); } }); on(B, P, 0, 3.05, 0.06, (g) => { for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const a = e * (0.62 + i * 0.13), l = 2.6 - i * 0.34, p = leafPts(0.5, l, 5).map(([x, y]) => [Math.sin(a) * y + Math.cos(a) * x + e * 0.12, Math.cos(a) * y - Math.sin(a) * x + i * 0.05 - 0.1, 0.32 - i * 0.05]); wood(g, ['#8a6847', '#a8855a', '#7a5638'][i % 3]); g.poly(p); } });
    // «ушки» над крышей
    const z = K.hzRoof; for (const e of [-1, 1]) { shingle(B, tint(h.roofCol, 0.82)); const y0 = K.yERoof + H * 0.5; bough(B, [[e * 2.0, y0 - 0.5, z, 0.72], [e * 2.35, y0 + 0.9, z, 0.56], [e * 2.85, y0 + 2.2, z - 0.05, 0.3], [e * 3.3, y0 + 3.3, z - 0.1, 0.03]], 6); }
  },
  /** Зал Рогов: огромные рога с фонарями над высоким окном. */
  horns(N, P, H, half, h, K) { on(N, P, 0, 3.5, 0.12, () => { antlers(N, 3.9); for (const [x, y] of [[-2.2, 0.95], [2.2, 0.95], [-1.15, 0.2], [1.15, 0.2]]) { N.push().move(x, y, 0.55); lantern(N, 1.1); N.pop(); } }); on(N, P, 0, 0.5, 0.04, () => { for (const e of [-1, 0, 1]) { N.push().move(e * 1.25, e ? 0 : 0.15, 0); carvedLeaf(N, 0.95, e ? 1.75 : 2.3, e ? '#b98f4c' : GOLD); N.pop(); } }); void K; },
  /** Щит стражи: золотой дуб на зелёном, под ним скрещённые луки. */
  shield(N, P, H, half, h, K) { on(N, P, 0, 2.6, 0.1, () => { for (const e of [-1, 1]) { N.push().move(e * 0.25, 0, 0.06).rotZ(e * 0.75); bow(N, 3.3, '#7a4a2c'); N.pop(); } const S = [[-1, 1.05], [-1, -0.15], [-0.62, -0.95], [0, -1.45], [0.62, -0.95], [1, -0.15], [1, 1.05]], G = K.out.base; G.push(); G.m = N.m.slice(); plank(G, '#2f5230'); G.poly(S.map(([a, b]) => [a, b, 0.24])); gold(G); for (let i = 0; i < 7; i++) { const a = S[i], b = S[(i + 1) % 7]; G.beam([a[0], a[1], 0.2], [b[0], b[1], 0.2], 0.13, 0.14); } G.pop(); gold(N); N.beam([0, -0.75, 0.27], [0, 0.35, 0.27], 0.16, 0.05); for (const [x, y, s] of [[0, 0.62, 0.42], [-0.42, 0.32, 0.32], [0.42, 0.32, 0.32]]) disc(N, s, 0.29, 12, x, y); }); },
  /** Медный лист кузни. */
  copper(N, P, H, half, h, K) { on(N, P, 0, 0.55, 0.05, () => { const p = leafPts(2.0, 3.2, 6), G = K.out.base; G.push(); G.m = N.m.slice(); copper(G, 1.1); for (const e of [-1, 1]) G.poly((e > 0 ? [...p.filter((q) => q[0] >= -1e-6)] : [...p.filter((q) => q[0] <= 1e-6)]).map(([x, y]) => [x, y, 0.06 + Math.abs(x) * 0.16])); G.pop(); copper(N, 0.75); N.beam([0, -0.3, 0.1], [0, 3.1, 0.1], 0.09, 0.07); for (const e of [-1, 1]) for (let i = 1; i < 6; i++) { const y = 3.2 * i * 0.15; N.beam([0, y, 0.12], [e * 0.86 * Math.sin(PI * (i * 0.15 + 0.12)), y + 0.42, 0.24], 0.05, 0.05); } wood(N, '#6a4a30'); N.beam([-1.1, 0.35, 0.34], [0.85, 2.5, 0.34], 0.13, 0.13); N.mat('metal', '#5d646c', { gloss: 0.55 }); N.push().move(0.85, 2.5, 0.34).rotZ(-0.74); N.box(-0.55, -0.2, -0.2, 0.4, 0.22, 0.2); N.pop(); }); },
};
