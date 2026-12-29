import { Rect, TAU, lerp, clamp, smooth } from '../../core/math.js';
import { tint } from '../city/kit.js';
import * as P from '../city/props.js';
import * as F from '../city/furniture.js';
import { WildPlan } from './place.js';
import { hut, round, chimney, turn, ring, spin, levelOf } from './hut.js';
import * as T from './things.js';
import { PAL } from './look.js';

// Небольшое место в глуши: один дом, стоянка, развалины. Всё ставится в осях места: a — вправо, b — вперёд, куда оно смотрит.

const { sin, cos, PI, abs, max, min, hypot, atan2, round: rnd } = Math;
/** План места: рецепт выбирается по имени и сам готовит землю, если ему нужно. */
export class SpotPlan extends WildPlan {
  constructor(geo, p, recipe, D) { super(geo, p, D || {}); this.T = recipe; if (recipe?.plan) recipe.plan(this, geo, p, this.r.fork('земля')); }
  /** Яма под воду: a, b — середина, y — уровень воды от уровня места, d — глубина. */
  dig(a, b, rx, rz, gap = 0.12, d = 0.9) { const [x, z] = this.at(a, b), y0 = this.level(a, b, max(rx, rz)) - gap; const f = { x, z, rx, rz, y: y0, y0, d }; this.digs.push({ x, z, rx, rz, y: y0 - d, y0 }); return f; }
  /** Самая низкая точка края. */
  level(a, b, R) { let y = 1e9; for (let i = 0; i < 12; i++) { const t = i / 12 * TAU, [x, z] = this.at(a + sin(t) * R, b + cos(t) * R); y = min(y, this.gy(x, z)); } return y; }
}

// ---------- обстановка: имя → [полуширина, глубина, высота опоры, рисунок, по центру] ----------
const FIT = {
  bed: [0.5, 2.05, 0.56, (g, r, c, o) => F.bed(g, r, c, 0, o.cl)], bigbed: [0.8, 2.05, 0.56, (g, r, c, o) => F.bed(g, r, c, 1, o.cl)], pallet: [0.42, 1.86, 0.18, (g, r) => F.pallet(g, r)],
  chest: [0.47, 0.54, 0.6, (g, r, c, o) => F.chest(g, r, c, o.w || 0.92)], wardrobe: [0.58, 0.54, 1.95, (g, r, c) => F.wardrobe(g, c)], cupboard: [0.56, 0.48, 1.35, (g, r, c) => F.cupboard(g, r, c)], bookcase: [0.55, 0.33, 2, (g, r, c, o) => F.bookcase(g, r, c, o.w || 1.1, o.h || 2, o.what || 'books')],
  shelf: [0.6, 0.25, 0, (g, r, c, o) => F.shelf(g, r, c, o.w || 1.2, o.what || 'jars', o.y || 1.25, o.n || 2)], herbs: [0.7, 0.2, 0, (g, r, c, o) => F.herbs(g, r, o.w || 1.4)], hams: [0.7, 0.3, 0, (g, r, c, o) => F.hams(g, r, o.w || 1.4)], pegs: [0.5, 0.1, 0, (g, r, c, o) => F.pegs(g, r, o.w || 1)],
  table: [0.65, 0.72, 0.77, (g, r, c, o) => { F.table(g, o.w || 1.3, o.d || 0.72, c); if (o.meal !== false) F.meal(g, r, (o.w || 1.3) - 0.2, (o.d || 0.72) - 0.05); }, 1], round: [0.45, 0.9, 0.77, (g, r, c) => { F.roundTable(g, 0.45, c); F.meal(g, r, 0.5, 0.6); }, 1], desk: [0.68, 0.68, 0.77, (g, r, c) => F.desk(g, r, c), 1],
  bench: [0.8, 0.32, 0.47, (g, r, c, o) => F.longBench(g, o.w || 1.6, c), 1], stool: [0.17, 0.34, 0.45, (g, r, c) => F.stool(g, c), 1], chair: [0.22, 0.44, 0.47, (g, r, c, o) => F.chair(g, c, o.seat), 1],
  loom: [0.75, 0.8, 1.7, (g, r, c) => F.loom(g, r, c)], wheel: [0.45, 0.6, 0.9, (g, r, c) => F.spinningWheel(g, c)], workbench: [0.8, 0.7, 0.9, (g, r, c, o) => F.workbench(g, r, c, o.what || 'wood')], potter: [0.45, 1.0, 0.75, (g, r, c) => F.pottersWheel(g, c)], oven: [0.85, 1.25, 1.6, (g, r) => F.oven(g, r)],
  armor: [0.3, 0.6, 1.7, (g, r) => F.armorStand(g, r)], arms: [0.7, 0.2, 1.4, (g, r, c, o) => F.weaponRack(g, r, c, o.w || 1.3)], kegs: [0.9, 0.85, 1.6, (g, r, c, o) => F.kegs(g, r, o.w || 1.7)], washstand: [0.36, 0.46, 0.9, (g, r, c) => F.washstand(g, c), 1], washtub: [0.36, 0.72, 0.45, (g, r, c, o) => F.washtub(g, r, o.busy), 1],
  barrel: [0.32, 0.64, 0.88, (g, r, c, o) => P.barrel(g, r, undefined, o.open), 1], crate: [0.31, 0.62, 0.6, (g, r, c, o) => P.crate(g, r, o.s || 0.6), 1], sack: [0.26, 0.5, 0.5, (g, r, c, o) => P.sack(g, r, o.c), 1], basket: [0.22, 0.44, 0.28, (g, r, c, o) => F.basket(g, r, o.what), 1], pot: [0.24, 0.48, 0.4, (g, r) => P.pot(g, r, false), 1], jar: [0.26, 0.52, 0.7, (g, r, c, o) => T.jar(g, r, o.s || 1), 1], bucket: [0.16, 0.32, 0.28, (g) => P.bucket(g), 1],
  broom: [0.1, 0.2, 0, (g) => F.broom(g)], rug: [0.8, 1.2, 0, (g, r, c, o) => F.rug(g, o.w || 1.6, o.d || 1.1, o.c1 || '#8c3f3a', o.c2 || '#d8c08a'), 1], srug: [0.8, 1.2, 0, (g, r, c, o) => T.rug(g, o.w || 1.7, o.d || 1.2, o.i || 0), 1], picture: [0.3, 0.05, 0, (g, r) => F.picture(g, r)], tapestry: [0.5, 0.05, 0, (g, r, c, o) => F.tapestry(g, o.w || 0.9, o.h || 1.3, o.c1 || '#8c3f3a', o.c2 || '#d8c08a', r)],
  cushion: [0.24, 0.48, 0, (g, r, c, o) => T.cushion(g, o.c || '#a5402e'), 1], lowtable: [0.42, 0.84, 0.34, (g, r) => { T.lowTable(g, 0.42, 0.34); T.teaTray(g, r, 0.34); }, 1], woodpile: [0.6, 0.34, 0.9, (g, r, c, o) => P.woodpile(g, o.w || 1.2, r)], mirror: [0.2, 0.05, 0, (g) => F.mirror(g)], candle: [0.06, 0.1, 0, (g) => F.candle(g), 1],
};
/** У какой вещи что делают: роль и дело. */
const JOB = { loom: ['work', 'craft'], wheel: ['work', 'craft'], workbench: ['work', 'craft:saw'], potter: ['work', 'craft:cloth'], oven: ['cook', 'craft:ladle'], desk: ['write', 'craft:quill'], bookcase: ['read', 'read'], washtub: ['wash', 'wash'], woodpile: ['chop', 'chop'], kegs: ['store', 'stand'], arms: ['arms', 'stand'], armor: ['arms', 'stand'], cupboard: ['store', 'stand'], herbs: ['herbs', 'craft:knife'] };
/** Поставить вещь в постройку: a, b — точка (спинка у стены), q — куда смотрит. */
export function fit(K, name, a, b, q = 0, o = {}) {
  const I = FIT[name], c = o.wood || K.furn || '#8a6340', hw = o.w ? o.w / 2 : I[0], d = o.d || I[1], v = o.v || 0; K.put(a, b, q, (g) => I[3](g, K.r, c, o), v); if (I[2] && o.solid !== false) { const e = I[4] ? 0 : d / 2; K.K.solidR(a + sin(q) * e, b + cos(q) * e, hw, d / 2, q, v, v + I[2]); }
  if (name === 'stool' || name === 'chair') K.K.act(a, 0.48, b, { type: 'sit', label: o.label || 'Сесть', ry: q }); if (name === 'bench') for (const e of hw > 0.7 ? [-0.4, 0.4] : [0]) K.K.act(a + cos(q) * e, 0.49, b - sin(q) * e, { type: 'sit', label: o.label || 'Сесть на лавку', ry: q });
  if (name === 'cushion') K.K.act(a, 0.2, b, { type: 'sit', label: o.label || 'Сесть на подушку', ry: q }); if (name === 'pallet') K.K.job?.(a, v, b, 'beds', 'sleep', q, { low: true, h: 0.18 }); { const J = JOB[name], e = (I[4] ? d / 2 : d) + 0.4; if (J) K.K.job?.(a + sin(q) * e, v, b + cos(q) * e, J[0], J[1], q + PI); } if (name === 'candle') { K.flame(a, v + 0.17, b, 0.05, { always: true }); if (o.light !== false) K.lamp(a, v + 0.4, b, { r: 5, k: 0.42, always: true }); } return K;
}
/** Записка, книга, надпись. */
export const read = (K, a, v, b, label, t, text, k = {}) => K.K.act(a, v, b, { type: 'read', label, text: { t, b: text }, ...k });
/** Очаг с трубой у стены: q — куда смотрит. */
export function hearth(K, a, b, q, o = {}) {
  const w = o.w || 1.5, d = o.d || 0.6, H = o.H || K.H, c = cos(q), s = sin(q), P0 = (u, v) => [a + c * u + s * v, b - s * u + c * v]; K.put(a, b, q, (g) => { F.hearth(g, w, d, H, o.stone || '#978d80', K.r); g.mat('plaster', '#cdbfa2'); g.box(-0.36, H - 0.02, 0.01, 0.36, H + (o.rise ?? 0.5), 0.33); });
  K.K.job?.(...((e) => [e[0], 0, e[1]])(P0(0.1, d + 0.5)), 'cook', 'craft:ladle', q + PI); K.K.solidR(...P0(0, d / 2), w / 2, d / 2, q, 0, 1.32); const f = P0(0, d * 0.5), L = P0(0, d + 0.25); K.flame(f[0], 0.18, f[1], 0.34, { w: 1.1, always: true }); K.lamp(L[0], 0.6, L[1], { r: 8, k: 1.0, c: [2.4, 1.1, 0.4], always: true }); if (o.chimney !== false) { const m = P0(0, 0.2); chimney(K, m[0], m[1], { stone: o.stone, up: o.up }); }
}
/** Огонь посреди пола, дым уходит в отверстие крыши. */
export function pit(K, a = 0, b = 0, o = {}) { const s = o.s || 0.8; K.put(a, b, 0, (g) => { for (let i = 0; i < 10; i++) { const t = i / 10 * TAU; g.mat('rock', tint('#7f7a72', K.r.range(0.85, 1.1)), { scale: 0.8 }); g.push().move(sin(t) * 0.55 * s, 0.05, cos(t) * 0.55 * s).rotY(t * 3); g.blob(0, 0, 0, 0.17 * s, 0.12, 0.13 * s, 1, 0.14, K.r); g.pop(); } g.mat('dirt', '#2a2522'); g.cyl(0, 0, 0, 0.48 * s, 0.4 * s, 0.05, 10); for (let i = 0; i < 4; i++) { const t = i / 4 * TAU; g.mat('bark', '#4a3a2e'); g.beam([cos(t) * 0.36 * s, 0.06, sin(t) * 0.36 * s], [cos(t + 2.7) * 0.08, 0.32 * s, sin(t + 2.7) * 0.08], 0.08 * s, 0.08 * s); } }); K.K.solidC(a, b, 0.52 * s, 0, 0.35); K.flame(a, 0.12, b, 0.55 * s, { w: 0.95, always: true }); K.lamp(a, 0.8, b, { r: 9, k: 1.0, c: [2.3, 1.05, 0.38], always: true }); if (o.smoke !== false) K.smoke(a, K.top + 0.1, b, { rate: 0.8 }); }
/** Лампа под потолком: фонарь на цепи. */
export function hang(K, a, b, L = 0.35, o = {}) { K.put(a, b, 0, (g) => { if (o.south) { g.push().move(0, -L - 0.34, 0); T.southLantern(g, 1, o.k || 0); g.pop(); g.mat('metal', '#33353a'); g.boxc(0, -L, 0, 0.014, L, 0.014, 'yY'); } else F.hangLantern(g, L); }, o.v ?? K.H - 0.1); K.lamp(a, (o.v ?? K.H - 0.1) - L - 0.66, b, { r: 7, k: 0.75, always: o.always ?? true, c: o.c || [1.9, 1.0, 0.42] }); }

// ---------- набор места ----------
export function open(place, id = 'место') {
  const { plan, env } = place, { p } = plan, r = plan.r.fork('стройка'), S = place.street(id), pal = PAL[p.realm], c = { realm: p.realm, pal, r, env, plan, place, S }, yaw = p.yaw, W = (a, b) => plan.at(a, b); S.r = r;
  const k = { place, plan, env, p, r, S, c, pal, realm: p.realm, col: env.col, at: W, y: (a, b) => env.gy(...W(a, b)), yaw,
    put: (a, b, ry, fn, o) => S.put(...W(a, b), yaw + ry, fn, o), use: (a, b, hx, hz, ry = 0) => S.use(...W(a, b), hx, hz, yaw + ry), tread: (a, b, hx, hz, soft = 2, kind = 'dirt', ry = 0) => T.tread(env, ...W(a, b), hx, hz, yaw + ry, soft, kind),
    plant: (a, b, name, s = 1, o = {}) => { const [x, z] = W(a, b); plan.trees.push({ x, z, name, s, yaw: r.next() * 6, v: r.int(0, 1), ...o }); },
    hut: (a, b, ry, o) => { const [x, z] = W(a, b), K = hut(env, { x, z, ry: yaw + ry, r, stone: pal.stone, beam: pal.dark, frame: pal.dark, ...o }); K.furn = o.furn || pal.wood; S.use(x, z, o.hx + 0.2, o.hz + 0.2, yaw + ry); if (o.yard !== false && o.door !== null) { const [u, v] = [a + sin(ry) * (o.hz + 1.1), b + cos(ry) * (o.hz + 1.1)]; k.tread(u, v, 1.2, 1.5, 2, 'dirt', ry); S.use(...W(u, v), 0.8, 1.2, yaw + ry); } return K; },
    round: (a, b, ry, o) => { const [x, z] = W(a, b), K = round(env, { x, z, ry: yaw + ry, r, stone: pal.stone, beam: pal.dark, frame: pal.dark, ...o }); K.furn = o.furn || pal.wood; S.use(x, z, o.R + 0.2, o.R + 0.2, yaw + ry); const [u, v] = [a + sin(ry) * (o.R + 1.1), b + cos(ry) * (o.R + 1.1)]; if (o.yard !== false && o.door !== null) { k.tread(u, v, 1.2, 1.5, 2, 'dirt', ry); S.use(...W(u, v), 0.8, 1.2, yaw + ry); } return K; },
    /** Свободно ли место: a, b, радиус. */
    free: (a, b, R, pad = 0.2) => { const [x, z] = W(a, b); if (hypot(a, b) + R > p.r + 3 || plan.streets.some((s) => s.p.dist(x, z).d < s.hw + R + 0.2)) return false; return !plan.taken.some((q) => q.dist(x, z) < R + pad) && !S.used.some((q) => q.dist(x, z) < R + pad); },
    /** Найти свободное место в кольце r0…r1 (углы от a0 до a1, 0 — вперёд) и занять его. */
    find: (R, r0, r1, a0 = 0, a1 = TAU, tries = 40) => { for (let i = 0; i < tries; i++) { const t = r.range(a0, a1), d = r.range(r0, r1), a = sin(t) * d, b = cos(t) * d; if (k.free(a, b, R)) { k.use(a, b, R, R); return [a, b, t]; } } return null; },
    /** Тропа по точкам. */
    path: (pts, hw = 0.55, kind = 'dirt') => { for (let i = 1; i < pts.length; i++) { const [a0, b0] = pts[i - 1], [a1, b1] = pts[i], L = hypot(a1 - a0, b1 - b0), n = max(1, rnd(L / 1.7)); for (let j = 0; j <= n; j++) { const t = j / n; k.tread(lerp(a0, a1, t) + r.range(-0.15, 0.15), lerp(b0, b1, t), hw, 1.0, 1.1, kind, atan2(a1 - a0, b1 - b0)); } } },
    fence: (pts, o) => T.fence(S, pts.map(([a, b]) => W(a, b)), c, o), read: (a, b, v, label, t, text, ry = 0) => { const [x, z] = W(a, b); env.acts.push({ x, y: env.gy(x, z) + v, z, yaw: yaw + ry, type: 'read', label, text: { t, b: text } }); },
    animal: (kind, a, b, o = {}) => { const [x, z] = W(a, b); place.pets.push({ kind, x, z, y: env.gy(x, z), yaw: r.next() * 6, coat: r.int(0, 3), pen: new Rect(x, z, o.R || 3, o.R || 3, 0), ...o }); },
    sound: (a, b, kind, R = 24, v = 0.6) => { const [x, z] = W(a, b); place.sounds.push({ kind, x, y: env.gy(x, z) + 1, z, r: R, k: v }); },
    /** Здесь трава не растёт. */
    bare: (a, b, hx, hz, ry = 0) => { const [x, z] = W(a, b); env.city.bare.push(new Rect(x, z, hx, hz, yaw + ry)); },
    /** Сундук под открытым небом. */
    chest: (a, b, ry, o = {}) => k.put(a, b, ry, (q) => { const g = q.near; g.boxes = place.boxes; F.chest(g, r, o.c || pal.wood, 0.92); delete g.boxes; q.box(0, 0.27, 0.46, 0.27, 0.6); }),
    /** Костёр с брёвнами вокруг. */
    fire: (a, b, o = {}) => { k.use(a, b, 2.2, 2.2); k.tread(a, b, 1.7, 1.7, 2); k.put(a, b, 0, (q) => { T.fire(q, o); if (o.pot !== false) T.tripod(q, o.what); { const S0 = Array.isArray(o.seats) ? o.seats : [0.6, 2.7, 4.7].slice(0, o.seats ?? 3), g = [0, 0.8, 1.6, 2.4, 3.2, 4, 4.8, 5.6].map((t) => [min(...S0.map((s) => abs(Math.atan2(sin(t - s), cos(t - s))))), t]).sort((e, f) => f[0] - e[0])[0][1]; q.job(sin(g) * 1.15, cos(g) * 1.15, 'cook', 'craft:ladle', g + PI); } for (const t of Array.isArray(o.seats) ? o.seats : [0.6, 2.7, 4.7].slice(0, o.seats ?? 3)) T.logSeat(q, sin(t) * (o.R || 1.95), cos(t) * (o.R || 1.95), t, o.L || 1.6); }); },
    /** Грядка: w×d. */
    bed: (a, b, w, d, kind, ry = 0) => { k.use(a, b, w / 2, d / 2, ry); k.put(a, b, ry, (q) => { P.bed(q.near, w, d, r, kind); q.box(0, 0, w / 2, d / 2, 0.2, { floor: true, soil: true }); }); },
    /** Рядок растений из точки в точку. */
    rowOf: (a0, b0, a1, b1, n, names, s0 = 0.8, s1 = 1.1) => { const L = Array.isArray(names) ? names : [names]; for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; k.plant(lerp(a0, a1, t) + r.range(-0.08, 0.08), lerp(b0, b1, t) + r.range(-0.08, 0.08), L[i % L.length], r.range(s0, s1)); } },
    /** Деревья вокруг, не заслоняя вход. */
    grove: (names, n, r0, r1, o = {}) => { for (let i = 0, t = 0; i < n && t < n * 8; t++) { const q = r.range(o.a0 ?? 0.55, o.a1 ?? TAU - 0.55), d = r.range(r0, r1), a = sin(q) * d, b = cos(q) * d, [x, z] = W(a, b), R = o.R ?? 1.2; if (plan.taken.some((h) => h.dist(x, z) < R + 0.7) || S.used.some((h) => h.dist(x, z) < R) || plan.streets.some((s) => s.p.dist(x, z).d < s.hw + R + 0.4) || plan.trees.some((h) => hypot(h.x - x, h.z - z) < (o.gap ?? 2.4))) continue; k.plant(a, b, r.pick(names), r.range(o.s0 ?? 0.8, o.s1 ?? 1.15)); i++; } },
  }; return k;
}
/** Деревянная лестница: верх в (x, z) точки q на высоте y1, спускается туда, куда смотрит ry. Возвращает длину. */
export function steps(q, x, z, ry, w, y0, y1, c, o = {}) {
  const L = (y1 - y0) / (o.slope || 0.74), n = max(2, Math.ceil((y1 - y0) / 0.21)), g = q.near, s = sin(ry), k = cos(ry), X = (u, v) => [x + k * u + s * v, z - s * u + k * v]; g.push().move(x, 0, z).rotY(ry); for (let i = 0; i < n; i++) { const v = y1 - (i + 1) * (y1 - y0) / (n + 0.0), d = (i + 0.5) * L / n; T.plank(g, c, 0.92 + (i % 3) * 0.06); g.box(-w / 2, v + 0.03, d - L / n * 0.62, w / 2, v + 0.09, d + L / n * 0.62); } T.wood(g, c, 0.72); for (const e of [-1, 1]) g.beam([e * (w / 2 - 0.02), y1 - 0.16, -0.05], [e * (w / 2 - 0.02), y0 - 0.12, L], 0.07, 0.2); if (o.rail) for (const e of o.rail === 2 ? [-1, 1] : [o.rail > 0 ? 1 : -1]) { for (const t of [0, 0.5, 1]) g.boxc(e * (w / 2 + 0.03), lerp(y1, y0, t) - 0.2, L * t, 0.07, 1.15, 0.07, 'y'); g.beam([e * (w / 2 + 0.03), y1 + 0.93, 0], [e * (w / 2 + 0.03), y0 + 0.93, L], 0.06, 0.07); } g.pop();
  const [cx, cz] = X(0, L / 2), [wx, wz] = q.at(cx, cz); q.env.col.ramp(new Rect(wx, wz, w / 2, L / 2 + 0.05, q.ry + ry), q.y + y1, q.y + y0, { th: 0.3 }); if (o.rail) for (const e of o.rail === 2 ? [-1, 1] : [o.rail > 0 ? 1 : -1]) for (let i = 0; i < 3; i++) { const [a, b] = X(e * (w / 2 + 0.03), L * (i + 0.5) / 3), t = (i + 0.5) / 3; q.box(a, b, 0.05, L / 6, lerp(y1, y0, t) + 0.95, { r: ry, y0: lerp(y1, y0, t) - 0.4 }); } return L;
}
/** Настил на столбах: пол на высоте v (от точки q), перила там, где не проём. sides: какие стороны без перил. */
export function deck(q, x0, z0, x1, z1, v, c, o = {}) {
  const g = q.near, B = q.base; for (let x = x0, i = 0; x < x1 - 0.02; x += 0.24, i++) { T.plank(B, c, 0.9 + (i * 7 % 5) * 0.045); B.box(x, v - 0.06, z0, min(x1, x + 0.225), v, z1); } T.wood(B, c, 0.66); for (const z of [z0 + 0.15, (z0 + z1) / 2, z1 - 0.15]) B.box(x0, v - 0.2, z - 0.07, x1, v - 0.06, z + 0.07); if (o.posts !== false) for (const x of [x0 + 0.12, x1 - 0.12]) for (const z of [z0 + 0.12, z1 - 0.12]) { const y = q.ground(x, z) - 0.5; B.box(x - 0.09, y, z - 0.09, x + 0.09, v - 0.06, z + 0.09, 'yY'); if (v > 0.9) q.box(x, z, 0.1, 0.1, v - 0.1, { y0: y }); }
  q.box((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, v, { y0: v - 0.2, floor: true }); const rail = (a, b, x2, z2) => { const L = hypot(x2 - a, z2 - b), n = max(1, rnd(L / 1.2)); T.wood(g, c, 0.8); for (let i = 0; i <= n; i++) g.boxc(lerp(a, x2, i / n), v - 0.1, lerp(b, z2, i / n), 0.07, 1.08, 0.07, 'y'); for (const h of [0.92, 0.5]) g.beam([a, v + h, b], [x2, v + h, z2], 0.06, 0.06); q.box((a + x2) / 2, (b + z2) / 2, abs(x2 - a) / 2 + 0.05, abs(z2 - b) / 2 + 0.05, v + 0.96, { y0: v }); };
  const S = o.rails ?? 'lrfb', e = 0.05; for (const [s, a, b, u, w] of [['l', x0 + e, z0 + e, x0 + e, z1 - e], ['r', x1 - e, z0 + e, x1 - e, z1 - e], ['f', x0 + e, z1 - e, x1 - e, z1 - e], ['b', x0 + e, z0 + e, x1 - e, z0 + e]]) { if (!S.includes(s)) continue; const G = o.gap?.[s]; if (!G) rail(a, b, u, w); else if (s === 'l' || s === 'r') { if (G[0] - b > 0.2) rail(a, b, a, G[0]); if (w - G[1] > 0.2) rail(a, G[1], a, w); } else { if (G[0] - a > 0.2) rail(a, b, G[0], b); if (u - G[1] > 0.2) rail(G[1], b, u, b); } }
}
export { hut, round, chimney, turn, ring, spin, levelOf, tint, T, P, F, PAL, Rect, TAU, lerp, clamp, smooth };
