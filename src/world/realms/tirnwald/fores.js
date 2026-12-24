import { RNG } from '../../../core/rng.js';
import { TAU } from '../../../core/math.js';
import { spot } from '../lorentia/stone.js';
import { banner, trough, hay, bucket, barrel, sack, laundry } from '../../city/props.js';
import { washtub, basket } from '../../city/furniture.js';
import { PI } from './const.js';
import { wood, plank, barkM, flat, gold, iron, copper, bough, lantern, logBench, shingle, face, tint, GLOW } from './wood.js';
import { owlPost } from './ward.js';
import { wattle } from './crafts.js';
import { bow } from './market.js';

// Дворики у главной улицы: перед Домом Зелёной Стражи и перед Оленником.

const put = (q, a, b, ry, fn, y) => { const g = q.near; g.push().move(a, y ?? q.ground(a, b), b).rotY(ry); fn(g); g.pop(); };
/** Высокий шест с зелёным стягом: золотой лист на полотне. */
function standard(q, a, b, h, c1, c2) { const y = q.ground(a, b), N = q.near, C = q.cloth; barkM(N, '#75604a'); N.push().move(a, y, b); N.cyl(0, -0.4, 0, 0.09, 0.055, h + 0.4, 7, { smooth: true }); wood(N, '#5c452e'); N.beam([-0.62, h - 0.25, 0.06], [0.62, h - 0.25, 0.06], 0.06, 0.06); gold(N); N.push().move(0, h, 0); N.octa(0, 0.14, 0, 0.09, 0.17); N.pop(); N.pop(); C.push().move(a, y + h - 0.28, b + 0.07); banner(C, 1.05, 2.1, c1, c2, 60); C.pop(); q.cyl(a, b, 0.12, y - 0.4, y + h); }
/** Стойка с копьями и луками под листом-навесом. */
function rack(g, r) { wood(g, '#5c452e'); for (const e of [-1, 1]) { g.beam([e * 1.25, 0, 0], [e * 1.25, 2.15, 0], 0.12, 0.12); g.beam([e * 1.25, 1.75, 0], [e * 1.25, 2.1, 0.55], 0.07, 0.07); } for (const y of [0.42, 1.25]) g.box(-1.25, y, -0.06, 1.25, y + 0.09, 0.08); shingle(g, '#66703f'); face(g, [[-1.5, 2.36, -0.25], [1.5, 2.36, -0.25], [1.5, 2.02, 0.85], [-1.5, 2.02, 0.85]], [0, 1, 0.3]); plank(g, '#6a543c', 1, 0.6); face(g, [[-1.5, 2.3, -0.25], [1.5, 2.3, -0.25], [1.5, 1.96, 0.85], [-1.5, 1.96, 0.85]], [0, -1, 0]); for (let i = 0; i < 6; i++) { const x = -1.05 + i * 0.2; wood(g, ['#8a6c4a', '#7a5c3e'][i % 2]); g.beam([x, 0.05, 0.28 - (i % 2) * 0.04], [x + r.range(-0.03, 0.03), 2.0 - (i % 3) * 0.05, 0.12], 0.035, 0.035); g.mat('metal', '#a9b2b4', { gloss: 0.7 }); g.push().move(x, 1.98 - (i % 3) * 0.05, 0.12); g.octa(0, 0.12, 0, 0.045, 0.15); g.pop(); } for (let i = 0; i < 3; i++) { g.push().move(0.35 + i * 0.32, 1.28, 0.16).rotX(-0.1); bow(g, 1.45, ['#8a5a32', '#6b4a2f', '#a5743f'][i]); g.pop(); } }
function shield(g, c) { flat(g, c, { gloss: 0.25 }); g.push().rotX(PI / 2); g.cyl(0, 0, 0, 0.36, 0.3, 0.07, 14, { smooth: true }); copper(g); g.cyl(0, 0.06, 0, 0.09, 0.03, 0.07, 9, { smooth: true }); g.rim(0, 0.02, 0, 0.35, 0.05, 0.05, 16); g.pop(); }

function watchYard(env) {
  const F = env.plan.fore[0], r = new RNG('двор стражи'), y = env.gy(F.x, F.z); spot(env, F.x, y, F.z, 0, (q) => {
    const N = q.near; for (const e of [-1, 1]) { const [X, Z] = [e * 2.7, 4.35]; for (const g of [q.base]) { g.push().move(X, q.ground(X, Z), Z).rotY(e * -0.12); owlPost(g, 1.75, 0.95); g.pop(); } q.cyl(X, Z, 0.36, -0.5, 2.6); standard(q, e * 5.9, 4.4, 5.2, '#2f5a35', '#d8b45a'); wattle(q, [e * 6.5, q.ground(e * 6.5, 3.9), 3.9], [e * 6.5, q.ground(e * 6.5, -4.6), -4.6], 0.95, r, { solid: true }); }
    put(q, -5.7, 0.6, PI / 2, (g) => rack(g, r)); q.box(-6.0, -0.8, -5.2, 2.0, -0.3, 1.8); // оружие слева
    put(q, 5.5, 1.5, -PI / 2, (g) => logBench(g, 1.9, '#8a6c4a')); { const yy = q.ground(5.5, 1.5); q.box(5.2, 0.5, 5.85, 2.5, yy - 0.2, yy + 0.44, { floor: true }); for (const u of [-0.5, 0.5]) q.sit(5.4, yy + 0.46, 1.5 + u, -PI / 2, 'Сесть у Дома Стражи'); }
    put(q, 5.7, -1.7, -PI / 2, (g) => { wood(g, '#5c452e'); for (const e of [-1, 1]) g.beam([e * 0.75, 0, 0], [e * 0.75, 1.95, 0], 0.1, 0.1); plank(g, '#a5835a'); g.box(-0.85, 0.85, -0.04, 0.85, 1.75, 0.04); shingle(g, '#66703f'); for (const e of [-1, 1]) face(g, [[-1.0, 2.2, 0], [1.0, 2.2, 0], [1.0, 1.92, e * 0.36], [-1.0, 1.92, e * 0.36]], [0, 1, e]); flat(g, '#e6dabc'); g.box(-0.62, 0.98, 0.041, -0.02, 1.64, 0.05, 'z'); g.box(0.1, 1.05, 0.041, 0.6, 1.6, 0.05, 'z'); flat(g, '#4a3a28'); for (let i = 0; i < 6; i++) g.box(-0.55, 1.54 - i * 0.09, 0.051, -0.12 - (i % 3) * 0.05, 1.555 - i * 0.09, 0.053, 'z'); for (let i = 0; i < 4; i++) g.box(0.16, 1.5 - i * 0.1, 0.051, 0.5 - (i % 2) * 0.08, 1.515 - i * 0.1, 0.053, 'z'); });
    q.box(5.5, -2.5, 5.9, -0.9, -0.3, 2.0); q.act(5.35, 1.3 + q.ground(5.7, -1.7), -1.7, { type: 'read', label: 'Прочитать Устав Зелёной Стражи', R: 2.4, title: 'Устав Зелёной Стражи', ry: -PI / 2, text: [{ t: 'Устав', b: 'Первое. Слушай.\n\nВторое. Смотри.\n\nТретье. Если после первого и второго всё ещё хочется стрелять, повтори первое.\n\nЧетвёртое. Заблудившегося накормить, вывести и не смеяться до поворота.' }, { t: 'Приписки на полях', b: '«Кто съел дежурный пирог?»\n\n«Не я. Туан».\n\n«Туан, тебя никто не спрашивал».\n\n«Вот именно!»' }] });
    for (const [a, b, c] of [[-5.9, -2.2, '#3f6b3a'], [-5.9, -3.3, '#8a6a24']]) { put(q, a, b, PI / 2, (g) => { g.push().move(0, 0.52, 0.2).rotX(-0.25); shield(g, c); g.pop(); }); } put(q, 4.9, -4.0, 0.5, (g) => { barrel(g, r, '#8a6c4a', true); wood(g, '#8a6c4a'); for (let i = 0; i < 7; i++) g.beam([sin7(i) * 0.12, 0.5, cos7(i) * 0.12], [sin7(i) * 0.2, 1.5, cos7(i) * 0.2], 0.02, 0.02); flat(g, '#d8c7a0'); for (let i = 0; i < 7; i++) g.octa(sin7(i) * 0.2, 1.46, cos7(i) * 0.2, 0.05, 0.1); }); q.cyl(4.9, -4.0, 0.34, -0.3, 0.9);
    for (const e of [-1, 1]) { const [X, Z] = [e * 6.3, 4.0], yy = q.ground(X, Z); barkM(N, '#7a654c'); bough(N, [[X, yy, Z, 0.1], [X * 1.0, yy + 1.7, Z, 0.08], [X - e * 0.45, yy + 2.35, Z + 0.1, 0.05]], 6); N.push().move(X - e * 0.5, yy + 2.3, Z + 0.1); lantern(N, 1.1); N.pop(); q.light(X - e * 0.5, yy + 1.8, Z + 0.1, { fire: true, r: 8, k: 0.4, c: GLOW }); } void iron; });
}
const sin7 = (i) => Math.sin(i / 7 * TAU), cos7 = (i) => Math.cos(i / 7 * TAU);
/** Лесная волокуша на полозьях, полная сена. */
function sledge(g, r) { wood(g, '#6b5138'); for (const e of [-1, 1]) { g.beam([e * 0.62, 0.1, -1.35], [e * 0.62, 0.1, 1.1], 0.1, 0.12); g.beam([e * 0.62, 0.1, 1.05], [e * 0.6, 0.62, 1.62], 0.09, 0.1); for (const z of [-1.0, 0, 0.85]) g.beam([e * 0.62, 0.1, z], [e * 0.62, 0.5, z], 0.08, 0.08); } g.beam([-0.6, 0.6, 1.6], [0.6, 0.6, 1.6], 0.08, 0.08); plank(g, '#9a7850'); g.box(-0.75, 0.48, -1.3, 0.75, 0.56, 1.1); wood(g, '#7a5c3e'); for (const e of [-1, 1]) for (let i = 0; i < 5; i++) g.beam([e * 0.72, 0.55, -1.2 + i * 0.55], [e * 0.82, 1.05, -1.2 + i * 0.55], 0.05, 0.05); for (const e of [-1, 1]) g.beam([e * 0.8, 1.02, -1.3], [e * 0.8, 1.02, 1.1], 0.06, 0.06); g.push().move(0, 0.56, -0.1).scale(1.0, 0.8, 1.3); hay(g, r, 0.75); g.pop(); }
function deerYard(env) {
  const F = env.plan.fore[1], r = new RNG('двор оленей'), y = env.gy(F.x, F.z), city = env.city; spot(env, F.x, y, F.z, PI, (q) => { // +Z — к улице
    const N = q.near; put(q, -5.0, 0.6, 0.35, (g) => sledge(g, r)); q.sub ? 0 : 0; q.box(-6.1, -0.8, -3.9, 2.1, -0.3, 1.5);
    wood(N, '#5c452e'); { const yy = (u, v) => q.ground(u, v); for (const u of [2.9, 4.6, 6.3]) N.beam([u, yy(u, 2.2) - 0.3, 2.2], [u, yy(u, 2.2) + 1.05, 2.2], 0.13, 0.13); barkM(N, '#7a654c'); bough(N, [[2.5, yy(2.9, 2.2) + 1.05, 2.2, 0.07], [4.6, yy(4.6, 2.2) + 1.1, 2.2, 0.075], [6.7, yy(6.3, 2.2) + 1.05, 2.2, 0.06]], 7); q.box(2.7, 2.05, 6.5, 2.35, -0.3, 1.1); }
    put(q, 4.6, 3.6, 0, (g) => trough(g, 1.7)); q.box(3.7, 3.2, 5.5, 4.0, -0.3, 0.6); { const [X, Z] = q.at(4.2, 0.55); city.pets.push({ kind: 'deer', x: X, z: Z, y: env.gy(X, Z), yaw: PI + 0.15, coat: 0, still: true, graze: false, saddle: true, name: 'Ветерок' }); }
    put(q, -5.9, -3.6, 0.2, (g) => { for (let k = 0; k < 3; k++) { g.push().move(k === 2 ? 0 : k ? 0.55 : -0.55, k === 2 ? 0.48 : 0, 0).rotY(0.08 * k - 0.05); g.mat('thatch', '#b0a858'); g.box(-0.5, 0, -0.37, 0.5, 0.48, 0.37); g.mat('fabric', '#8a6a3a'); for (const u of [-0.25, 0.25]) g.box(u - 0.02, -0.005, -0.38, u + 0.02, 0.49, 0.38); g.pop(); } }); q.box(-7.0, -4.1, -4.8, -3.1, -0.3, 0.9);
    put(q, 5.9, -3.2, -0.4, (g) => logBench(g, 1.7, '#8a6c4a')); { const yy = q.ground(5.9, -3.2); q.box(5.0, -3.5, 6.8, -2.9, yy - 0.2, yy + 0.44, { floor: true }); for (const u of [-0.42, 0.42]) q.sit(5.9 + u, yy + 0.46, -3.15 + u * 0.4, -0.4, 'Сесть у Оленника'); }
    put(q, 6.6, 4.6, 0, (g) => { bucket(g); g.push().move(0.45, 0, 0.1); sack(g, r); g.pop(); }); wattle(q, [7.3, q.ground(7.3, 5.4), 5.4], [7.3, q.ground(7.3, -5.4), -5.4], 0.95, r, { solid: true }); wattle(q, [-7.3, q.ground(-7.3, 5.4), 5.4], [-7.3, q.ground(-7.3, -5.4), -5.4], 0.95, r, { solid: true });
    for (const e of [-1, 1]) { const X = e * 2.4, Z = 5.3, yy = q.ground(X, Z); barkM(N, '#7a654c'); bough(N, [[X, yy - 0.3, Z, 0.13], [X, yy + 1.9, Z, 0.1], [X - e * 0.4, yy + 2.8, Z, 0.07], [X - e * 1.0, yy + 3.05, Z, 0.04]], 7); q.cyl(X, Z, 0.16, -0.4, 2.8); N.push().move(X - e * 0.85, yy + 2.95, Z); lantern(N, 1.2); N.pop(); q.light(X - e * 0.85, yy + 2.4, Z, { fire: true, r: 9, k: 0.42, c: GLOW }); } });
}
/** Постирочная у восточного колодца: корыта, верёвка с бельём, корзины. */
function washPlace(env) {
  const P = env.plan.wash, r = new RNG('постирочная'), y = env.gy(P.x, P.z), W = env.city.washers ||= []; spot(env, P.x, y, P.z, 0, (q) => {
    const N = q.near; for (const [a, b, k] of [[-0.9, 0.7, 0.2], [1.0, 0.9, -0.3]]) { put(q, a, b, k, (g) => washtub(g, r, true)); const yy = q.ground(a, b), [X, Z] = q.at(a, b + 0.95); q.cyl(a, b, 0.5, yy - 0.2, yy + 0.6); W.push([X, Z, env.gy(X, Z), PI]); } put(q, 0.1, 1.9, 0.7, (g) => basket(g, r, 'linen')); put(q, -2.1, 1.3, 0.2, (g) => bucket(g));
    const A = q.ground(-2.3, -1.5), B = q.ground(2.3, -1.5), lean = Math.atan2(B - A, 4.6); for (const x of [-2.3, 2.3]) q.cyl(x, -1.5, 0.12, q.ground(x, -1.5) - 0.3, q.ground(x, -1.5) + 2); for (const g of [N, q.cloth]) g.push().move(0, (A + B) / 2, -1.5).rotZ(lean); laundry(N, q.cloth, 4.6, r); for (const g of [N, q.cloth]) g.pop(); });
}
export function* fores(env) { watchYard(env); yield 1; deerYard(env); yield 2; washPlace(env); yield 3; void tint; }
