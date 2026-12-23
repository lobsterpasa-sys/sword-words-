import { RNG } from '../../../core/rng.js';
import { Rect, clamp, lerp, TAU } from '../../../core/math.js';
import { Kit, tint, mixc } from '../../city/kit.js';
import { oct, rnd, loft, limb, chain } from '../craft.js';
import { LOR } from '../lands.js';
import { QUAY } from './const.js';

// Камень Порто-Мираля: набережная, подпорные стены с арками, лестницы, балюстрады, статуи.

export const ST = '#cdbd9b', PALE = '#e2d6bb', DARK = '#a5957a', WHITE = '#e8dfcd', PINK = '#d2a394', GREEN = '#5d7f70', IRON = '#3a3d42', GOLD = '#d3a945', BLUE = '#2f6f8f', AQUA = '#2f8f8a', RED = '#b5473a', WOOD = '#7d6248', OLD = '#8f8474';
export const RAD = Math.PI / 180, { at, arc } = LOR;
/** Поворот лицом к морю и лицом в гору для угла в градусах. */
export const sea = (deg) => Math.atan2(-Math.cos(deg * RAD), -Math.sin(deg * RAD)), hill = (deg) => Math.atan2(Math.cos(deg * RAD), Math.sin(deg * RAD));
export const ash = (g, k = 1, a = 1, c = ST) => g.mat('ashlar', tint(c, k), { ao: a }), rub = (g, k = 1, a = 1) => g.mat('rubble', tint(ST, k), { ao: a, scale: 0.7 }), mar = (g, k = 1, a = 1, c = WHITE) => g.mat('marble', tint(c, k), { ao: a, gloss: 0.12 }), flag = (g, k = 1) => g.mat('flag', tint('#c9bb9d', k)), iron = (g) => g.mat('metal', IRON, { gloss: 0.35 }), gold = (g) => g.mat('metal', GOLD, { gloss: 0.65 }), wood = (g, c = WOOD, o) => g.mat('planks', c, o), beam = (g, c = '#6a523a') => g.mat('beam', c);

/** Место в местных осях: +Z — «лицом», все приёмники сдвинуты разом; q.box, q.act и прочее — в тех же осях. */
export function spot(env, x, y, z, ry, fn) {
  const s = env.sinks(x, z), c = Math.cos(ry), n = Math.sin(ry), G = [...new Set([s.base, s.near, s.far, s.fine, s.cloth, s.flat, s.glass, env.water])], pt = (a, b) => [x + a * c + b * n, z - a * n + b * c]; for (const g of G) g.push().home().move(x, y, z).rotY(ry);
  const put = (L) => (a, v, b, o = {}) => { const [X, Z] = pt(a, b), r = { x: X, y: y + v, z: Z, ...o }; L.push(r); return r; };
  const q = { base: s.base, near: s.near, far: s.far, fine: s.fine, cloth: s.cloth, flat: s.flat, glass: s.glass, W: env.water, x, y, z, ry, at: pt, env, all: [s.base, s.near, s.far, s.fine],
    ground: (a, b) => env.gy(...pt(a, b)) - y,
    box: (a0, b0, a1, b1, y0, y1, o) => { const [X, Z] = pt((a0 + a1) / 2, (b0 + b1) / 2); return env.col.box(new Rect(X, Z, Math.abs(a1 - a0) / 2, Math.abs(b1 - b0) / 2, ry), y + y0, y + y1, o); },
    ramp: (a0, b0, a1, b1, ya, yb, o) => { const [X, Z] = pt((a0 + a1) / 2, (b0 + b1) / 2); return env.col.ramp(new Rect(X, Z, Math.abs(a1 - a0) / 2, Math.abs(b1 - b0) / 2, ry), y + ya, y + yb, o); }, // высота от ya при меньшем b до yb при большем
    cyl: (a, b, R, y0, y1, o) => { const [X, Z] = pt(a, b); return env.col.cyl(X, Z, R, y + y0, y + y1, o); },
    act: (a, v, b, o) => { const [X, Z] = pt(a, b), r = { x: X, y: y + v, z: Z, ...o, yaw: ry + (o.ry || 0) }; env.acts.push(r); return r; }, sit: (a, v, b, r0 = 0, label = 'Сесть на скамью') => q.act(a, v, b, { type: 'sit', label, ry: r0 }),
    light: (a, v, b, o = {}) => put(env.lights)(a, v, b, { r: 9, k: 0.7, ...o }), flame: put(env.flames), smoke: put(env.smoke), sound: (kind, v, o = {}) => env.city.sounds.push({ kind, x, y: y + v, z, r: 24, k: 0.6, ...o }) };
  fn(q); for (const g of G) g.pop(); return q;
}
export const lamp3 = (q, a, v, b, r = 9, k = 0.75) => q.light(a, v, b, { r, k, c: [1.7, 1.05, 0.5] });

// ---------- мелкая резьба ----------
/** Балясина. */
function baluster(g, x, y, z, H) { const p = [[0.055, 0], [0.055, 0.08], [0.036, 0.1], [0.07, 0.3], [0.036, 0.62], [0.055, 0.9], [0.055, 1]]; for (let i = 1; i < p.length; i++) g.cyl(x, y + p[i - 1][1] * H, z, p[i - 1][0], p[i][0], (p[i][1] - p[i - 1][1]) * H, 6, { smooth: true, top: false }); }
/** Балюстрада вдоль X от x0 до x1: опорные камни, перила, балясины вблизи и сплошной экран издали. */
export function balustrade(q, x0, x1, y, z, o = {}) {
  const g = q.base, n = q.near, L = x1 - x0, H = o.H ?? 0.98, w = 0.13, c = o.c || PALE, m = o.mar ? mar : ash; if (L < 0.2) return; m(g, 0.94, 1, c); g.box(x0, y, z - w, x1, y + 0.16, z + w, 'xXy'); m(g, 1.04, 1, c); g.box(x0, y + H - 0.15, z - w - 0.02, x1, y + H, z + w + 0.02, 'xX');
  const k = Math.max(2, Math.round(L / 0.27)); m(n, 0.98, 0.92, c); for (let i = 0; i < k; i++) baluster(n, x0 + (i + 0.5) / k * L, y + 0.16, z, H - 0.31); const F = q.far; m(F, 0.62, 0.8, c); const pp = Math.max(1, Math.round(L / 0.54)); for (let i = 0; i < pp; i++) { const a = x0 + (i + 0.27) / pp * L, b = x0 + (i + 0.73) / pp * L; F.quad([a, y + 0.16, z], [b, y + 0.16, z], [b, y + H - 0.15, z], [a, y + H - 0.15, z]); F.quad([b, y + 0.16, z - 0.01], [a, y + 0.16, z - 0.01], [a, y + H - 0.15, z - 0.01], [b, y + H - 0.15, z - 0.01]); }
  if (o.solid !== false) q.box(x0, z - w - 0.03, x1, z + w + 0.03, y - 0.05, y + H);
}
/** Столбик балюстрады; top — что наверху: ball, urn, pine, null. */
export function post(q, x, y, z, top = 'ball', o = {}) {
  const g = q.base, H = o.H ?? 1.06, w = o.w ?? 0.24, c = o.c || PALE; ash(g, 1, 1, c); g.box(x - w, y, z - w, x + w, y + H, z + w, 'y'); ash(g, 1.08, 1, c); g.box(x - w - 0.05, y + H, z - w - 0.05, x + w + 0.05, y + H + 0.1, z + w + 0.05); if (o.solid !== false) q.box(x - w, z - w, x + w, z + w, y - 0.05, y + H + 0.1); const Y = y + H + 0.1; g.push().move(x, Y, z);
  if (top === 'ball') { ash(g, 1.02, 1, c); g.cyl(0, 0, 0, 0.09, 0.07, 0.07, 8, { smooth: true }); g.blob(0, 0.24, 0, 0.19, 0.19, 0.19, 1, 0, null0); } else if (top === 'urn') urn(g, q.near, o.r); else if (top === 'pine') { ash(g, 1.02, 1, c); g.cyl(0, 0, 0, 0.13, 0.08, 0.1, 8, { smooth: true }); g.octa(0, 0.32, 0, 0.17, 0.27); }
  g.pop();
}
const null0 = { range: () => 0, next: () => 0.5, pick: (a) => a[0], chance: () => false, sign: () => 1, int: (a) => a };
/** Каменная ваза с цветами. */
export function urn(g, n, r = null0, s = 1) {
  const p = [[0.12, 0], [0.13, 0.05], [0.06, 0.09], [0.06, 0.14], [0.17, 0.24], [0.21, 0.38], [0.17, 0.44], [0.24, 0.5]]; g.push(); g.scale(s); ash(g, 1.02, 1, PALE); for (let i = 1; i < p.length; i++) g.cyl(0, p[i - 1][1], 0, p[i - 1][0], p[i][0], p[i][1] - p[i - 1][1], 10, { smooth: true, top: false }); g.mat('dirt', '#5d4a38'); g.cyl(0, 0.46, 0, 0.22, 0.22, 0.01, 10);
  const C = r.pick ? r.pick(['#d8443a', '#e4688f', '#f3e6da', '#e8b23a', '#d9566e']) : '#d8443a'; for (let i = 0; i < 7; i++) { const a = i * 2.4, d = 0.05 + (i % 4) * 0.05; g.mat('leaf', i % 2 ? '#4f7a34' : '#6b9440'); g.octa(Math.cos(a) * d, 0.58 + (i % 3) * 0.05, Math.sin(a) * d, 0.15, 0.13); } n.push(); n.m = g.m.slice(); for (let i = 0; i < 9; i++) { const a = i * 2.1, d = 0.07 + (i % 5) * 0.045; n.mat('plain', i % 4 ? C : tint(C, 1.2)); n.octa(Math.cos(a) * d, 0.67 + (i % 3) * 0.055, Math.sin(a) * d, 0.05); } n.pop(); g.pop();
}
/** Глиняный горшок с лимоном, олеандром или геранью. */
export function planter(g, n, r, kind = r.int(0, 2), s = 1) {
  g.push(); g.scale(s); const c = r.pick(['#b8653f', '#c27448', '#a9583a']); g.mat('plain', c, { gloss: 0.05 }); const p = [[0.2, 0], [0.27, 0.3], [0.31, 0.46], [0.34, 0.46], [0.34, 0.54]]; for (let i = 1; i < p.length; i++) g.cyl(0, p[i - 1][1], 0, p[i - 1][0], p[i][0], Math.max(0.002, p[i][1] - p[i - 1][1]), 12, { smooth: true, top: false }); g.mat('dirt', '#54422f'); g.cyl(0, 0.5, 0, 0.31, 0.31, 0.01, 12); n.push(); n.m = g.m.slice();
  if (kind === 0) { g.mat('bark', '#75624e'); g.cyl(0, 0.48, 0, 0.035, 0.028, 0.6, 5, { smooth: true, top: false }); g.mat('leaf', '#47702c'); g.blob(0, 1.35, 0, 0.42, 0.4, 0.42, 1, 0.12, r, { flat: true }); for (let i = 0; i < 9; i++) { const a = i * 2.4, e = -0.6 + i * 0.15; n.mat('plain', '#f0c92e'); n.blob(Math.cos(a) * Math.cos(e) * 0.42, 1.35 + Math.sin(e) * 0.4, Math.sin(a) * Math.cos(e) * 0.42, 0.045, 0.058, 0.045, 0, 0, null0); } }
  else if (kind === 1) { for (let i = 0; i < 5; i++) { const a = i * 1.26 + r.next(); g.mat('leaf', i % 2 ? '#4d7034' : '#668c42'); g.blob(Math.cos(a) * 0.15, 0.78 + (i % 3) * 0.16, Math.sin(a) * 0.15, 0.24, 0.26, 0.24, 0, 0.15, r); } const c2 = r.pick(['#e4688f', '#f3ece4', '#e88a5a']); for (let i = 0; i < 14; i++) { const a = i * 2.4, h = 0.7 + (i % 6) * 0.09; n.mat('plain', c2); n.octa(Math.cos(a) * 0.33, h, Math.sin(a) * 0.33, 0.055); } }
  else { for (let i = 0; i < 6; i++) { const a = i * 1.05; g.mat('leaf', i % 2 ? '#4f7a34' : '#6b9440'); g.octa(Math.cos(a) * 0.17, 0.62, Math.sin(a) * 0.17, 0.17, 0.13); } const c2 = r.pick(['#d8443a', '#e2723c', '#d95f8c', '#f3e6da']); for (let i = 0; i < 11; i++) { const a = i * 2.4, d = 0.08 + (i % 4) * 0.07; n.mat('plain', c2); n.octa(Math.cos(a) * d, 0.75 + (i % 3) * 0.04, Math.sin(a) * d, 0.055); } }
  n.pop(); g.pop();
}
/** Плющ и бугенвиллея по стене: плоскость XY, лицо +Z. */
export function creeper(q, x0, x1, y0, y1, z, r, bloom) { const g = q.base, n = Math.round((x1 - x0) * (y1 - y0) * 1.5); for (let i = 0; i < n; i++) { const t = r.next(), y = lerp(y0, y1, t), w = (x1 - x0) / 2 * lerp(0.6, 1, Math.sin(t * 2.6 + 0.4)), x = (x0 + x1) / 2 + r.range(-w, w); g.mat('leaf', mixc('#3f6230', '#76974a', r.next())); g.blob(x, y, z + 0.04, r.range(0.22, 0.42), r.range(0.2, 0.36), 0.1, 0, 0.2, r); if (bloom && r.chance(0.6)) { const b = q.near; b.mat('plain', r.pick(bloom)); for (let k = 0; k < 3; k++) b.octa(x + r.range(-0.25, 0.25), y + r.range(-0.2, 0.2), z + 0.15, 0.075, 0.06); } } }

// ---------- статуи ----------
/** Сидящий лев, лицом к +Z, высотой около 1.5 м. */
export function lion(g, c = PALE) {
  const m = (k = 1) => ash(g, k, 1, c); m(); chain(g, [[0, 0.42, -0.42, 0.34], [0, 0.72, -0.12, 0.33], [0, 1.02, 0.14, 0.3], [0, 1.3, 0.24, 0.2]], { n: 8, k: 0.92 }); m(0.93); g.blob(0, 1.18, 0.12, 0.36, 0.4, 0.34, 1, 0.12, new RNG(5), { flat: true }); m(1.04); g.blob(0, 1.36, 0.36, 0.2, 0.2, 0.2, 1, 0, null0); g.box(-0.1, 1.2, 0.44, 0.1, 1.33, 0.62); m(0.7); g.box(-0.05, 1.29, 0.6, 0.05, 1.335, 0.635); for (const s of [-1, 1]) { m(); limb(g, [s * 0.19, 0.95, 0.3], [s * 0.2, 0.08, 0.42], 0.12, 0.085, { n: 7 }); g.blob(s * 0.2, 0.07, 0.5, 0.11, 0.075, 0.15, 1, 0, null0); g.blob(s * 0.29, 0.36, -0.36, 0.17, 0.32, 0.32, 1, 0, null0); g.blob(s * 0.3, 0.07, 0.0, 0.1, 0.075, 0.19, 1, 0, null0); m(0.9); g.octa(s * 0.17, 1.55, 0.26, 0.07, 0.08); m(0.55); g.octa(s * 0.085, 1.39, 0.53, 0.026); } m(0.95); chain(g, [[0.12, 0.2, -0.7, 0.06], [0.42, 0.12, -0.62, 0.05], [0.52, 0.12, -0.25, 0.045], [0.45, 0.16, -0.02, 0.05]], { n: 6 }); g.octa(0.44, 0.18, 0.06, 0.09); }
/** Дельфин, стоящий на голове, хвост вверх; высота около 1.6 м. */
export function dolphin(g, c = PALE) {
  const m = (k = 1) => ash(g, k, 1, c); m(); chain(g, [[0, 0.2, 0.34, 0.1], [0, 0.28, 0.16, 0.21], [0, 0.42, -0.08, 0.255], [0, 0.72, -0.22, 0.235], [0, 1.04, -0.14, 0.17], [0, 1.3, 0.05, 0.1], [0, 1.44, 0.2, 0.05]], { n: 9 }); m(0.97); limb(g, [0, 0.16, 0.34], [0, 0.12, 0.58], 0.085, 0.035, { n: 7, k: 0.6 }); for (const s of [-1, 1]) { m(1.05); const f = [[0, 1.4, 0.16], [s * 0.36, 1.62, 0.12], [s * 0.3, 1.5, 0.34], [0, 1.44, 0.28]]; g.quad2(...f); const p = [[s * 0.2, 0.4, 0.06], [s * 0.46, 0.2, -0.02], [s * 0.42, 0.18, -0.16], [s * 0.19, 0.5, -0.16]]; g.quad2(...p); m(0.5); g.octa(s * 0.155, 0.33, 0.24, 0.03); } m(1.03); g.quad2([0, 0.62, -0.42], [0, 0.98, -0.52], [0, 0.92, -0.3], [0, 0.72, -0.42]); m(0.9); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.blob(Math.cos(a) * 0.32, 0.06, Math.sin(a) * 0.32 + 0.05, 0.17, 0.09, 0.14, 0, 0, null0); } }
/** Маска морского бога с бородой-волнами, из уст бьёт вода. Плоскость XY, лицо +Z. */
export function mask(g, s = 1, c = PALE) { g.push(); g.scale(s); ash(g, 1.02, 1, c); g.blob(0, 0, 0.05, 0.34, 0.4, 0.2, 2, 0, null0); for (let i = 0; i < 13; i++) { const a = -2.5 + i * 5 / 12, x = Math.sin(a), y = Math.cos(a); ash(g, i % 2 ? 0.9 : 1.05, 1, c); chain(g, [[x * 0.3, y * 0.36, 0.08, 0.075], [x * 0.46 + Math.cos(i) * 0.03, y * 0.52, 0.1, 0.06], [x * 0.56, y * 0.62 + 0.05, 0.05, 0.02]], { n: 5 }); } for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.12; ash(g, i % 2 ? 1.05 : 0.92, 1, c); chain(g, [[x * 0.8, -0.2, 0.2, 0.065], [x * 1.1, -0.42, 0.16, 0.06], [x * 1.3 + 0.03, -0.62, 0.08, 0.025]], { n: 5 }); } ash(g, 1.1, 1, c); g.box(-0.045, -0.06, 0.2, 0.045, 0.12, 0.3); for (const e of [-1, 1]) { ash(g, 1.05, 1, c); g.beam([e * 0.05, 0.13, 0.24], [e * 0.22, 0.16, 0.19], 0.05, 0.05); ash(g, 0.45, 1, c); g.octa(e * 0.12, 0.075, 0.225, 0.035); } g.mat('plain', '#2a2622'); g.octa(0, -0.15, 0.24, 0.055); g.pop(); }
/** Раковина-гребешок над нишей: полукруг радиуса R из долек, лицо +Z. */
export function scallop(g, R, z0, z1, c = WHITE, n = 9) { for (let i = 0; i < n; i++) { const a = Math.PI * i / n, b = Math.PI * (i + 1) / n, m = (a + b) / 2, k = 1.05; mar(g, i % 2 ? 0.98 : 0.9, 1, c); g.poly([[0, 0, z0], [Math.cos(a) * R, Math.sin(a) * R, z1], [Math.cos(m) * R * k, Math.sin(m) * R * k, z1 + 0.08]]); g.poly([[0, 0, z0], [Math.cos(m) * R * k, Math.sin(m) * R * k, z1 + 0.08], [Math.cos(b) * R, Math.sin(b) * R, z1]]); } }

// ---------- набережная ----------
/** Каменная кромка гавани от пляжа до пляжа, ступени к воде, причальные кольца и тумбы. */
export function quay(env) {
  const r = new RNG('кромка' + env.plan.geo.seedStr), P = (d, a, y) => { const [x, z] = at(d, a); return [x, y, z]; }, n = 82, A0 = -78, A1 = 78, W = [[0, 5.4], [-40.8, 1.5], [33, 1.5], [-53, 1.5], [62, 1.5]]; // спуски: угол и полуширина
  for (let i = 0; i < n; i++) {
    const a = lerp(A0, A1, i / n), b = lerp(A0, A1, (i + 1) / n), m = (a + b) / 2, [mx, mz] = at(-1, m), s = env.sinks(mx, mz), g = s.base, N = s.near, F = (d0, y0, d1, y1, ...ao) => g.quad(P(d0, a, y0), P(d0, b, y0), P(d1, b, y1), P(d1, a, y1), ...ao), T = (d0, y0, d1, y1) => g.quad(P(d0, b, y0), P(d1, b, y1), P(d1, a, y1), P(d0, a, y0));
    ash(g, 0.42, 1, '#8f9a7c'); F(-3.5, -5.2, -3.3, -0.3, 0.5, 0.5, 0.9, 0.9); ash(g, 0.62, 1, '#a9a67e'); F(-3.3, -0.3, -3.24, 0.42); ash(g, 0.9); F(-3.24, 0.42, -3.05, 2.18); ash(g, 1.1); F(-3.05, 2.18, -3.2, 2.3); F(-3.2, 2.3, -3.2, QUAY); T(-3.2, QUAY, -2.35, QUAY + 0.001); ash(g, 0.98); T(-2.35, QUAY, -1.7, QUAY); flag(g, 1.0); T(-1.7, QUAY - 0.002, 0.9, QUAY - 0.002); ash(g, 0.96); T(0.9, QUAY, 1.7, 2.5);
    const L = (92 - 1) * (b - a) * RAD, [cx, cz] = at(-1.2, m); env.col.box(new Rect(cx, cz, L / 2 + 0.12, 2.0, sea(m)), -5.2, QUAY, { floor: true });
    if (W.some(([w, h]) => Math.abs(m - w) * RAD * 90 < h + 1.2)) continue; const [fx, fz] = at(-3.12, m); spot(env, fx, 0, fz, sea(m), (q) => { if (i % 2) { iron(q.near); q.near.box(-0.06, 1.42, -0.02, 0.06, 1.56, 0.08, 'z'); q.near.push().move(0, 1.32, 0.09); q.near.rotX(Math.PI / 2 - 0.2); q.near.hoop(0.15, 0.03, 0.03, 10); q.near.pop(); } if (i % 3 === 1) { beam(q.near, '#5f5140'); q.near.cyl(0.9, -2.4, 0.2, 0.13, 0.12, 4.7, 6, { smooth: true }); q.near.mat('plain', '#4f5a3a'); q.near.cyl(0.9, -1.2, 0.2, 0.145, 0.14, 1.6, 6, { smooth: true, top: false }); } });
    if (i % 3 === 0) { const [bx, bz] = at(-2.2, m); spot(env, bx, QUAY, bz, sea(m), (q) => { bollard(q.near, r); q.cyl(0, 0, 0.2, -0.1, 0.62); }); }
  }
  for (const [w, h] of W) waterStair(env, w, h);
}
export function bollard(g, r) { if (r.chance(0.5)) { ash(g, 0.95, 1, DARK); const p = [[0.24, 0], [0.19, 0.12], [0.17, 0.42], [0.25, 0.5], [0.22, 0.62]]; for (let i = 1; i < p.length; i++) g.cyl(0, p[i - 1][1], 0, p[i - 1][0], p[i][0], p[i][1] - p[i - 1][1], 10, { smooth: true, top: i === p.length - 1 }); } else { beam(g, '#5d4733'); g.cyl(0, 0, 0, 0.17, 0.15, 0.6, 9, { smooth: true }); iron(g); g.cyl(0, 0.46, 0, 0.172, 0.17, 0.06, 9, { smooth: true, top: false }); } if (r.chance(0.6)) { g.mat('thatch', '#b59d6c'); for (let k = 0; k < 3; k++) { g.push().move(0, 0.16 + k * 0.055, 0); g.hoop(0.235, 0.05, 0.05, 10); g.pop(); } } }
/** Широкие ступени от кромки в воду. */
function waterStair(env, deg, hw) {
  const [x, z] = at(-3.0, deg); spot(env, x, 0, z, sea(deg), (q) => {
    const g = q.base, n = 18, run = 0.36, rise = 0.195, L = n * run; for (let i = 0; i < n; i++) { const y = QUAY - rise * (i + 1), z0 = i * run, wet = y < 0.45; if (wet) ash(g, y < 0 ? 0.55 : 0.72, 1, '#a3a37c'); else ash(g, i % 2 ? 1.03 : 1.08); g.quad([-hw, y, z0 + run], [hw, y, z0 + run], [hw, y, z0], [-hw, y, z0]); ash(g, wet ? 0.5 : 0.86, 1, wet ? '#98986f' : ST); g.quad([-hw, y - rise, z0 + run], [hw, y - rise, z0 + run], [hw, y, z0 + run], [-hw, y, z0 + run]); }
    q.ramp(-hw, -0.2, hw, L, QUAY - 0.02, QUAY - rise * n - 0.1); q.box(-hw, 0, hw, L, -5, QUAY - rise * n - 0.1);
    for (const e of [-1, 1]) { const a = e > 0 ? hw : -hw - 0.55, b = e > 0 ? hw + 0.55 : -hw; for (let k = 0; k < 3; k++) { const z0 = k * L / 3, z1 = z0 + L / 3, y = QUAY - rise * (n / 3) * k + (k ? 0.1 : 0.02); ash(g, 0.92); g.box(a, -5, z0, b, y, z1, 'yz' + (k ? '' : '')); q.box(a, z0, b, z1, -5, y, { floor: true }); if (k === 0 && hw > 3) { g.push().move((a + b) / 2, y, z1 - 0.62); ash(g, 1.06, 1, PALE); g.boxc(0, 0, 0, 0.62, 0.7, 0.9, 'y'); g.push().move(0, 0.7, 0); dolphin(g, WHITE); g.pop(); g.pop(); q.box(a, z1 - 1.1, b, z1 - 0.15, y, y + 1.9); } } }
  });
}

// ---------- подпорные стены террас ----------
const SETBACK = 3.4; // лицо стены стоит перед склоном: земля не лезет в ниши
/** Стены трёх террас: пролёты с нишами, лавками, родниками; просветы — под лестницы, дворец и театр. */
export function walls(env) {
  const r = new RNG('террасы' + env.plan.geo.seedStr), cut = [[[-9.4, 9.4]], [], [[-4.7, 4.7], [19.3, 29.7]]];
  LOR.walls.forEach(([a0, a1], k) => {
    const m = LOR.M[k], R = 92 + m - SETBACK, gap = [...cut[k]]; for (const [a, top] of LOR.stairs) if (top > k) for (const e of [-1, 1]) { const w = 4.3 / R / RAD; gap.push([a * e - w, a * e + w]); } gap.sort((p, q) => p[0] - q[0]); const b0 = Math.max(a0, LOR.ends[k]); let p = b0; for (const g of [...gap, [a1, a1]]) { if (g[0] - p > 0.5) wallRun(env, r, k, p, g[0], p === b0, g[0] === a1); p = Math.max(p, g[1]); }
  });
}
function wallRun(env, r, k, a0, a1, first, last) {
  const m = LOR.M[k], R = 92 + m - SETBACK, n = Math.max(1, Math.round((a1 - a0) * RAD * R / 6.4)), top = LOR.Y[k + 1] + 0.16;
  for (let i = 0; i < n; i++) wallBay(env, r, k, lerp(a0, a1, i / n), lerp(a0, a1, (i + 1) / n), top, i);
  for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), [x, z] = at(m - SETBACK, a), end = (i === 0 && first) || (i === n && last), lo = env.gy(...at(m - SETBACK - 1.2, a)) - 0.8; if (!end && (i === 0 || i === n)) continue; spot(env, x, 0, z, sea(a), (q) => { const g = q.base, w = end ? 0.8 : 0.42, d = end ? 0.55 : 0.3; ash(g, 0.9); g.box(-w - 0.08, lo, -0.4, w + 0.08, lo + 1.7, d + 0.1, 'yz', 0.7); ash(g, 1.02); g.box(-w, lo + 1.7, -0.4, w, top - 0.62, d, 'yYz'); ash(g, 1.1); g.box(-w - 0.08, top - 0.8, -0.4, w + 0.08, top - 0.62, d + 0.08, 'z'); q.box(-w, -0.4, w, d + 0.05, lo, top - 0.5); if (end) { ash(g, 1); g.box(-w, lo, -5.6, w, top + 1.1, -0.3, 'yZ'); ash(g, 1.1); g.box(-w - 0.08, top + 1.1, -5.68, w + 0.08, top + 1.26, d + 0.08); g.box(-w, top - 0.62, -0.32, w, top + 1.1, d, 'yYz'); q.box(-w, -5.6, w, d, lo, top + 1.26); g.push().move(0, top + 1.26, 0); urn(g, q.near, r, 1.3); g.pop(); } else post(q, 0, top, 0.09, i % 2 ? 'urn' : 'ball', { r, w: 0.23 }); }); }
}
const DOORS = ['#3e6e60', '#477687', '#87452f', '#6f5637', '#345c7a'];
/** Один пролёт стены. */
function wallBay(env, r, k, a, b, top, i) {
  const mid = (a + b) / 2, m = LOR.M[k], R = 92 + m - SETBACK, w = R * Math.tan((b - a) / 2 * RAD), [x, z] = at(m - SETBACK, mid), ry = sea(mid), lo = Math.min(env.gy(...at(m - SETBACK - 0.9, mid)), env.gy(...at(m - SETBACK - 0.6, a)), env.gy(...at(m - SETBACK - 0.6, b))), H = top - lo, s = env.sinks(x, z), rect = new Rect(x, z, w, 1, ry);
  const K = new Kit({ rect, y: 0, out: s, col: env.col, rng: r, lights: env.lights, acts: env.acts }), arch = w > 2 && H > 5, aw = Math.min(3.9, w * 1.24), ah = Math.min(H - 1.7, 4.7), kind = !arch ? 'plain' : r.weighted([['shop', k ? 1.2 : 3], ['bench', 2], ['store', k ? 1 : 2.4], ['spring', 1], ['blind', 2.2]]), holes = arch ? [{ u: w - aw / 2, v: lo - 0.02, w: aw, h: ah, kind: 'open', arch: true }] : [], dp = 0.95;
  K.wall([-w, 0], [w, 0], lo - 0.8, top - 0.6, { t: dp, out: (g) => rub(g, 1), reveal: (g) => ash(g, 1.02), holes }); K.done(); spot(env, x, 0, z, ry, (q) => {
    const g = q.base, N = q.near, face = (x0, x1) => { ash(g, 0.86); g.box(x0, lo - 0.8, 0, x1, lo + 0.62, 0.12, 'yzxX', 0.7); ash(g, 1.0); g.quad([x0, lo + 0.62, 0.12], [x1, lo + 0.62, 0.12], [x1, lo + 0.72, 0], [x0, lo + 0.72, 0]); }; if (arch) { face(-w, -aw / 2 - 0.36); face(aw / 2 + 0.36, w); } else face(-w, w);
    // карниз, плиты прогулки, балюстрада
    ash(g, 0.7); g.quad([-w, top - 0.62, 0], [w, top - 0.62, 0], [w, top - 0.42, 0.3], [-w, top - 0.42, 0.3]); ash(g, 1.12); g.quad([-w, top - 0.42, 0.3], [w, top - 0.42, 0.3], [w, top, 0.3], [-w, top, 0.3]); flag(g, 1.02); g.quad([-w, top, 0.3], [w, top, 0.3], [w + 0.15, top, -5.4], [-w - 0.15, top, -5.4]); ash(g, 1); g.quad([w + 0.15, top - 0.6, -5.4], [-w - 0.15, top - 0.6, -5.4], [-w - 0.15, top, -5.4], [w + 0.15, top, -5.4]);
    balustrade(q, -w + 0.22, w - 0.22, top, 0.09); q.box(-w - 0.13, -5.4, w + 0.13, -dp, lo - 1, top, { floor: true }); q.box(-w - 0.05, -dp, w + 0.05, 0.3, top - 0.6, top, { floor: true });
    if (!arch) { if (r.chance(0.6)) creeper(q, -w * 0.8, w * 0.8, top - H * 0.8, top + 0.2, 0.05, r, r.chance(0.5) ? ['#b83a78', '#d0508c', '#9a2f6a'] : null); return; }
    // наличник арки: камни веером и замок
    const cy = lo + ah - aw / 2, Ro = aw / 2 + 0.36; for (let j = 0; j < 9; j++) { const t0 = Math.PI * j / 9 + 0.012, t1 = Math.PI * (j + 1) / 9 - 0.012, ri = aw / 2, ro = Ro + (j === 4 ? 0.16 : 0), zf = j === 4 ? 0.2 : 0.1; ash(g, j % 2 ? 1.05 : 1.15); const p = [[Math.cos(t0) * ri, Math.sin(t0) * ri], [Math.cos(t0) * ro, Math.sin(t0) * ro], [Math.cos(t1) * ro, Math.sin(t1) * ro], [Math.cos(t1) * ri, Math.sin(t1) * ri]].map(([c, d]) => [c, cy + d]); g.poly(p.map(([c, d]) => [c, d, zf])); ash(N, 0.8); for (const [e, f] of [[1, 2], [3, 0]]) N.quad([p[e][0], p[e][1], zf], [p[e][0], p[e][1], 0], [p[f][0], p[f][1], 0], [p[f][0], p[f][1], zf]); if (j === 4) { N.quad([p[0][0], p[0][1], zf], [p[0][0], p[0][1], 0], [p[1][0], p[1][1], 0], [p[1][0], p[1][1], zf]); N.quad([p[2][0], p[2][1], zf], [p[2][0], p[2][1], 0], [p[3][0], p[3][1], 0], [p[3][0], p[3][1], zf]); } }
    for (const e of [-1, 1]) { ash(g, 1.06); g.box(e > 0 ? aw / 2 : -Ro, lo - 0.8, 0, e > 0 ? Ro : -aw / 2, cy, 0.1, 'yz' + (e > 0 ? 'x' : 'X')); ash(g, 1.14); g.box(e > 0 ? aw / 2 - 0.03 : -Ro - 0.05, cy - 0.16, -0.1, e > 0 ? Ro + 0.05 : -aw / 2 + 0.03, cy, 0.16, 'z'); }
    const back = (g2, zz, y0 = lo - 0.05) => { const p = [[-aw / 2, y0], [aw / 2, y0]]; for (let j = 0; j <= 8; j++) { const t = Math.PI * j / 8; p.push([Math.cos(t) * aw / 2, cy + Math.sin(t) * aw / 2]); } g2.poly(p.map(([c, d]) => [c, d, zz])); };
    const fl = lo + 0.3; flag(g, 0.96); g.quad([-aw / 2, fl, 0.1], [aw / 2, fl, 0.1], [aw / 2, fl, -dp], [-aw / 2, fl, -dp], 0.98, 0.98, 0.62, 0.62); ash(g, 0.95); g.quad([-aw / 2, lo - 0.8, 0.1], [aw / 2, lo - 0.8, 0.1], [aw / 2, fl, 0.1], [-aw / 2, fl, 0.1]); q.box(-aw / 2, -dp, aw / 2, 0.1, lo - 0.6, fl, { floor: true });
    if (kind === 'shop' || kind === 'store') { const c = r.pick(DOORS); wood(g, c, { rot: 1, ao: 0.8 }); back(g, -dp + 0.02); q.box(-aw / 2, -dp - 0.05, aw / 2, -dp + 0.1, lo - 0.5, lo + ah); beam(N, tint(c, 0.7)); for (const v of [0.5, 1.5, 2.45]) N.box(-aw / 2, lo + v, -dp + 0.02, aw / 2, lo + v + 0.13, -dp + 0.09, 'zxX'); beam(N, tint(c, 0.6)); N.box(-0.05, lo, -dp + 0.02, 0.05, lo + ah - 0.1, -dp + 0.11, 'zyY'); iron(N); for (const e of [-1, 1]) { N.push().move(e * 0.22, lo + 1.45, -dp + 0.12); N.rotX(Math.PI / 2); N.hoop(0.075, 0.02, 0.02, 8); N.pop(); } goods(q, r, kind, aw, lo, dp); } else {
      ash(g, 0.92, 0.72); back(g, -dp); if (kind === 'bench') { ash(g, 1.1); g.box(-aw / 2 + 0.05, fl, -dp, aw / 2 - 0.05, fl + 0.45, -dp + 0.5, 'yz'); q.box(-aw / 2, -dp, aw / 2, -dp + 0.5, lo - 0.4, fl + 0.45, { floor: true }); for (const e of [-1, 1]) q.sit(e * aw * 0.24, fl + 0.45, -dp + 0.3, 0, 'Сесть в нише'); mosaicPanel(g, N, r, 0, lo + 1.95, -dp + 0.02, aw * 0.34, 0.62); }
      else if (kind === 'spring') wallFountain(q, lo, dp, aw, r); else { creeper(q, -aw * 0.42, aw * 0.42, lo + 0.45, lo + ah * 0.9, -dp + 0.04, r, r.chance(0.6) ? ['#b83a78', '#d0508c', '#e27ba6'] : null); for (const e of [-1, 1]) { g.push().move(e * aw * 0.33, fl, -0.35); planter(g, N, r); g.pop(); q.cyl(e * aw * 0.33, -0.35, 0.3, lo, fl + 0.6); } }
    }
    if (i % 3 === 0 && kind !== 'spring') { iron(N); N.beam([w - 0.16, lo + 3.1, 0.25], [w - 0.16, lo + 3.1, 0.75], 0.04, 0.04); wallLamp(q, w - 0.16, lo + 2.66, 0.75); }
  });
}
/** Подвесной фонарь; издали — огонёк. */
export function wallLamp(q, x, y, z) { const N = q.near; iron(N); N.boxc(x, y + 0.36, z, 0.24, 0.04, 0.24); N.octa(x, y + 0.43, z, 0.06); N.boxc(x, y - 0.02, z, 0.2, 0.03, 0.2); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) N.boxc(x + a * 0.085, y, z + b * 0.085, 0.022, 0.36, 0.022, 'yY'); N.mat('plain', '#ffdc9a', { em: 2 }); N.boxc(x, y + 0.02, z, 0.13, 0.3, 0.13, 'yY'); q.far.mat('plain', '#ffdc9a', { em: 2 }); q.far.octa(x, y + 0.2, z, 0.13, 0.19); lamp3(q, x, y + 0.2, z + 0.25, 8.5, 0.7); }
/** Мозаичное панно: рыбы, волны или солнце в рамке. */
export function mosaicPanel(g, N, r, x, y, z, hw, hh, k = r.int(0, 2)) { mar(N, 1, 1, PALE); for (const [a, b, c, d] of [[-hw - 0.08, -hh - 0.08, hw + 0.08, -hh], [-hw - 0.08, hh, hw + 0.08, hh + 0.08], [-hw - 0.08, -hh, -hw, hh], [hw, -hh, hw + 0.08, hh]]) N.box(x + a, y + b, z - 0.01, x + c, y + d, z + 0.05, 'z'); g.mat('mosaic', ['#2f6f8f', '#3f8f94', '#c79a4a'][k]); g.quad([x - hw, y - hh, z], [x + hw, y - hh, z], [x + hw, y + hh, z], [x - hw, y + hh, z]); const Z = z + 0.012; if (k < 2) { for (const [e, u, v, s] of [[1, -0.35, 0.15, 1], [-1, 0.3, -0.22, 0.8]]) { N.mat('mosaic', e > 0 ? '#e2b04a' : '#d8694a'); const X = x + u * hw, Y = y + v * hh, S = Math.min(hh * 0.62, hw * 0.46) * s; N.poly([[X - e * S * 0.9, Y, Z], [X, Y - S * 0.38, Z], [X + e * S * 0.8, Y, Z], [X, Y + S * 0.38, Z]].sort(() => 0).slice()[e > 0 ? 'slice' : 'reverse']()); N.poly([[X - e * S * 0.75, Y, Z], [X - e * S * 1.35, Y + S * 0.36, Z], [X - e * S * 1.35, Y - S * 0.36, Z]][e > 0 ? 'slice' : 'reverse']()); } N.mat('mosaic', '#dfe9e4'); for (let i = 0; i < 6; i++) { const X = x - hw + (i + 0.5) / 6 * hw * 2, Y = y - hh * 0.78; N.poly([[X - hw * 0.12, Y, Z], [X + hw * 0.12, Y, Z], [X, Y + hh * 0.16, Z]]); } } else { const mm = Math.min(hw, hh); N.mat('mosaic', '#c9502f'); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; N.poly([[x + Math.cos(a - 0.16) * mm * 0.45, y + Math.sin(a - 0.16) * mm * 0.45, Z], [x + Math.cos(a) * mm * 0.85, y + Math.sin(a) * mm * 0.85, Z], [x + Math.cos(a + 0.16) * mm * 0.45, y + Math.sin(a + 0.16) * mm * 0.45, Z]]); } N.mat('mosaic', '#efd58a'); N.poly(Array.from({ length: 12 }, (_, i) => [x + Math.cos(i / 12 * TAU) * mm * 0.4, y + Math.sin(i / 12 * TAU) * mm * 0.4, Z + 0.004])); } }
/** Родник в нише: раковина, маска, чаша. */
export function wallFountain(q, lo, dp, aw, r, o = {}) {
  const g = q.base, W = q.W, b = Math.min(1.25, aw / 2 - 0.2), z1 = o.out ?? 0.75, h = 0.62; ash(g, 1.06, 1, PALE); g.box(-b, lo - 0.6, z1 - 0.18, b, lo + h, z1, 'y'); for (const e of [-1, 1]) g.box(e > 0 ? b - 0.18 : -b, lo - 0.6, -dp, e > 0 ? b : -b + 0.18, lo + h, z1 - 0.18, 'yzZ'); ash(g, 1.14, 1, PALE); g.box(-b - 0.05, lo + h, z1 - 0.23, b + 0.05, lo + h + 0.08, z1 + 0.05); for (const e of [-1, 1]) g.box(e > 0 ? b - 0.23 : -b - 0.05, lo + h, -dp, e > 0 ? b + 0.05 : -b + 0.23, lo + h + 0.08, z1 - 0.23, 'zZ'); ash(g, 0.5); g.quad([-b, lo + 0.15, z1 - 0.18], [b, lo + 0.15, z1 - 0.18], [b, lo + 0.15, -dp], [-b, lo + 0.15, -dp]);
  W.mat('plain', '#3f8a90', { ao: 0.8, gloss: 0.4 }); W.quad([-b + 0.18, lo + h - 0.12, z1 - 0.18], [b - 0.18, lo + h - 0.12, z1 - 0.18], [b - 0.18, lo + h - 0.12, -dp], [-b + 0.18, lo + h - 0.12, -dp]); g.push().move(0, lo + 1.72, -dp + 0.02); mask(g, 1.0, WHITE); g.pop(); if (aw > 2.4) { g.push().move(0, lo + 2.3, -dp + 0.02); scallop(g, Math.min(0.95, aw / 2 - 0.5), 0.02, 0.2, WHITE); g.pop(); }
  W.mat('plain', '#dceef2', { em: 9, ao: 0.9 }); const y0 = lo + 1.57, y1 = lo + h - 0.12; for (let i = 0; i < 5; i++) { const t = i / 5, u = (i + 1) / 5, d = (s) => -dp + 0.3 + 0.42 * Math.sqrt(s), y = (s) => lerp(y0, y1, s * s * 0.6 + s * 0.4); W.quad([-0.06, y(u), d(u)], [0.06, y(u), d(u)], [0.05, y(t), d(t)], [-0.05, y(t), d(t)]); }
  q.box(-b, -dp, b, z1, lo - 0.5, lo + h + 0.08); q.act(0, lo + 0.9, z1, { type: 'well', label: 'Умыться и напиться' }); q.env.city.sounds.push({ kind: 'fountain', x: q.at(0, 0)[0], y: q.y + lo + 0.8, z: q.at(0, 0)[1], r: 13, k: 0.45 });
}
/** Товар и утварь у подвальных дверей. */
function goods(q, r, kind, aw, lo, dp) { const N = q.near, L = kind === 'shop' ? ['amph', 'crate', 'barrel', 'fishbox'] : ['barrel', 'coil', 'net', 'amph']; for (const e of [-1, 1]) { if (r.chance(0.2)) continue; const x = e * (aw / 2 + 0.55), z = 0.5, t = r.pick(L); N.push().move(x, lo, z).rotY(r.range(-0.3, 0.3)); thing(N, r, t); N.pop(); q.cyl(x, z, 0.32, lo - 0.3, lo + 0.75); } void dp; }
/** Портовая мелочь: амфоры, бухта каната, ящик рыбы, сеть. */
export function thing(g, r, t) {
  if (t === 'amph') { for (const [a, b, s, l] of [[-0.2, 0, 1, 0], [0.18, 0.08, 0.88, 0.12]]) { g.push().move(a, 0, b); g.rotZ(l); g.scale(s); g.mat('plain', r.pick(['#b96f48', '#c78456', '#a86242']), { gloss: 0.06 }); const p = [[0.05, 0], [0.13, 0.12], [0.2, 0.38], [0.18, 0.58], [0.08, 0.72], [0.07, 0.84], [0.1, 0.88]]; for (let i = 1; i < p.length; i++) g.cyl(0, p[i - 1][1], 0, p[i - 1][0], p[i][0], p[i][1] - p[i - 1][1], 9, { smooth: true, top: false }); for (const e of [-1, 1]) g.beam([e * 0.07, 0.8, 0], [e * 0.18, 0.62, 0], 0.03, 0.03); g.mat('plain', '#2a211b'); g.cyl(0, 0.85, 0, 0.085, 0.085, 0.005, 9); g.pop(); } }
  else if (t === 'crate') { wood(g, '#a5835a'); g.boxc(0, 0, 0, 0.62, 0.5, 0.5, 'y'); beam(g, '#7d6145'); for (const y of [0.02, 0.4]) g.box(-0.33, y, 0.24, 0.33, y + 0.08, 0.275, 'z'); g.mat('plain', r.pick(['#e08a2a', '#efc533', '#b9422f', '#7f9d3f'])); for (let i = 0; i < 12; i++) g.octa(-0.23 + (i % 4) * 0.155, 0.52, -0.16 + ((i / 4) | 0) * 0.16, 0.085); }
  else if (t === 'fishbox') { wood(g, '#9d8a6c'); g.boxc(0, 0, 0, 0.7, 0.26, 0.46, 'y'); for (let i = 0; i < 6; i++) { g.mat('plain', i % 2 ? '#9fb0b8' : '#c3cdd0', { gloss: 0.6 }); g.push().move(-0.25 + (i % 3) * 0.24, 0.28, i < 3 ? -0.09 : 0.1).rotY(0.4 + i); g.octa(0, 0, 0, 0.13, 0.045); g.pop(); } }
  else if (t === 'coil') { for (let k = 0; k < 4; k++) { g.mat('thatch', k % 2 ? '#b89f6e' : '#a98f60'); g.push().move(0, 0.05 + k * 0.085, 0); g.hoop(0.34 - k * 0.015, 0.09, 0.09, 14); g.pop(); } }
  else if (t === 'net') { g.mat('fabric', r.pick(['#8a7a58', '#6f7f74', '#94805c'])); g.blob(0, 0.16, 0, 0.42, 0.24, 0.36, 1, 0.16, r, { flat: true }); g.mat('plain', '#c9743f'); for (let i = 0; i < 5; i++) { const a = i * 1.3; g.octa(Math.cos(a) * 0.32, 0.26, Math.sin(a) * 0.26, 0.06); } }
  else { wood(g, '#8a6a48', { rot: 1 }); const p = [[0.24, 0], [0.31, 0.38], [0.24, 0.78]]; for (let i = 1; i < 3; i++) g.cyl(0, p[i - 1][1], 0, p[i - 1][0], p[i][0], 0.39, 10, { smooth: true, top: i === 2 }); iron(g); for (const [y, R] of [[0.12, 0.275], [0.6, 0.285]]) g.cyl(0, y, 0, R, R, 0.05, 10, { smooth: true, top: false }); }
}
void oct; void rnd; void loft; void clamp;
