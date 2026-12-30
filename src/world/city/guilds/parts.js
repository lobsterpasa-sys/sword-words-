import { METAL } from '../../../game/coinage.js';
import { TAU } from '../../../core/math.js';
import { tint, mixc } from '../kit.js';
import * as F from '../furniture.js';
import { antlers } from '../styles.js';

// Общая обстановка гильдий: гербы, доски заданий, таблицы рангов, стойки, весы, полки с добычей.
// Всё рисуется спиной к стене (z = 0), лицом на +Z, как и остальная мебель.

export const PI = Math.PI, sn = Math.sin, cs = Math.cos;
export const IRON = '#3a4046', COPPER = '#c27b46', BRASS = '#d8ab48', SILVER = '#c9ced4', PAPER = ['#efe3c4', '#e6d6ac', '#dcc896', '#f3ead2', '#e3cfa0'];
export const flat = (g, c, o) => g.mat('plain', c, o), wood = (g, c, k = 1, o) => g.mat('planks', tint(c, k), o), beam = (g, c, k = 1) => g.mat('beam', tint(c, k)), metal = (g, c, k = 0.5) => g.mat('metal', c, { gloss: k }), cloth = (g, c, k = 1) => g.mat('fabric', tint(c, k));
export const put = (g, x, y, z, ry, fn) => { g.push().move(x, y, z); if (ry) g.rotY(ry); fn(g); g.pop(); return g; };
export const circ = (x, y, r, n = 16, ph = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + ph; return [x + cs(a) * r, y + sn(a) * r]; });
const cut = (g, pts, z0, z1) => g.extrude(pts, z0, z1, 'front');

// ---------- буквы рангов ----------
const ABC = {
  F: [[[0, 0], [0, 1], [0.55, 1]], [[0, 0.52], [0.42, 0.52]]], E: [[[0.55, 0], [0, 0], [0, 1], [0.55, 1]], [[0, 0.52], [0.42, 0.52]]], D: [[[0, 0], [0, 1], [0.3, 1], [0.5, 0.82], [0.55, 0.5], [0.5, 0.18], [0.3, 0], [0, 0]]],
  C: [[[0.55, 0.82], [0.38, 1], [0.18, 1], [0.03, 0.8], [0, 0.5], [0.03, 0.2], [0.18, 0], [0.38, 0], [0.55, 0.18]]], B: [[[0, 0], [0, 1], [0.35, 1], [0.5, 0.88], [0.5, 0.66], [0.35, 0.54], [0, 0.54]], [[0.35, 0.54], [0.55, 0.4], [0.55, 0.14], [0.38, 0], [0, 0]]],
  A: [[[0, 0], [0.28, 1], [0.56, 0]], [[0.1, 0.36], [0.46, 0.36]]], S: [[[0.53, 0.84], [0.37, 1], [0.17, 1], [0.02, 0.84], [0.05, 0.64], [0.49, 0.4], [0.54, 0.18], [0.38, 0], [0.16, 0], [0, 0.16]]],
};
/** Линия толщиной t по точкам, на глубине z. */
export function ink(g, P, t, z, s = 1, ox = 0, oy = 0) { for (let i = 1; i < P.length; i++) { const x0 = ox + P[i - 1][0] * s, y0 = oy + P[i - 1][1] * s, x1 = ox + P[i][0] * s, y1 = oy + P[i][1] * s, l = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / l, dy = (y1 - y0) / l, u = -dy * t / 2, v = dx * t / 2, e = t * 0.3; g.quad([x0 - u - dx * e, y0 - v - dy * e, z], [x1 - u + dx * e, y1 - v + dy * e, z], [x1 + u + dx * e, y1 + v + dy * e, z], [x0 + u - dx * e, y0 + v - dy * e, z]); } }
/** Буква высотой s, середина в начале координат. */
export function letter(g, ch, s, z, t = 0.17) { for (const P of ABC[ch] || []) ink(g, P, t * s, z, s, -0.28 * s, -0.5 * s); }

// ---------- гербы ----------
const SHIELD = [[0, -0.56], [0.24, -0.42], [0.41, -0.14], [0.44, 0.42], [-0.44, 0.42], [-0.41, -0.14], [-0.24, -0.42]];
/** Герб гильдии размером около метра. id: nail — медный гвоздь, glove — белая перчатка, owl — сова с фонарём. */
export function crest(g, id, s = 1) {
  g.push().scale(s);
  if (id === 'nail') {
    metal(g, COPPER, 0.6); cut(g, SHIELD, 0, 0.05); wood(g, '#4a2f1f'); cut(g, SHIELD.map(([x, y]) => [x * 0.86, y * 0.87]), 0.05, 0.062); metal(g, '#d58a50', 0.7);
    cut(g, [[0, -0.45], [0.035, -0.2], [0.052, 0.17], [-0.052, 0.17], [-0.035, -0.2]], 0.06, 0.12); cut(g, [[-0.15, 0.16], [0.15, 0.16], [0.17, 0.2], [0.09, 0.28], [0, 0.32], [-0.09, 0.28], [-0.17, 0.2]], 0.06, 0.16); metal(g, '#8f5a34', 0.4); for (const e of [-1, 1]) { cut(g, e > 0 ? [[0.13, 0.02], [0.29, 0.1], [0.27, 0.14]] : [[-0.27, 0.14], [-0.29, 0.1], [-0.13, 0.02]], 0.06, 0.08); cut(g, e > 0 ? [[0.12, -0.1], [0.3, -0.12], [0.3, -0.07]] : [[-0.3, -0.07], [-0.3, -0.12], [-0.12, -0.1]], 0.06, 0.08); }
  } else if (id === 'glove') {
    metal(g, SILVER, 0.6); cut(g, SHIELD, 0, 0.05); cloth(g, '#2f4f86'); cut(g, SHIELD.map(([x, y]) => [x * 0.87, y * 0.88]), 0.05, 0.062); const w = '#f2f0ea';
    g.mat('plaster', w); cut(g, [[-0.2, -0.4], [0.2, -0.4], [0.13, -0.17], [-0.13, -0.17]], 0.06, 0.13); g.mat('plaster', tint(w, 0.94)); cut(g, [[-0.13, -0.18], [0.13, -0.18], [0.165, 0.07], [-0.165, 0.07]], 0.06, 0.145); [-0.123, -0.041, 0.041, 0.123].forEach((x, i) => { const h = [0.27, 0.35, 0.36, 0.3][i]; g.mat('plaster', i % 2 ? w : tint(w, 0.95)); cut(g, [[x - 0.037, 0.07], [x + 0.037, 0.07], [x + 0.034, h - 0.03], [x + 0.016, h], [x - 0.016, h], [x - 0.034, h - 0.03]], 0.06, 0.135); }); g.mat('plaster', w); cut(g, [[0.12, -0.1], [0.17, -0.12], [0.29, 0.07], [0.25, 0.12], [0.15, 0.02]], 0.06, 0.12);
    metal(g, BRASS, 0.6); for (const y of [-0.365, -0.215]) g.quad([-0.18 + (y > -0.3 ? 0.035 : 0), y, 0.133], [0.18 - (y > -0.3 ? 0.035 : 0), y, 0.133], [0.175 - (y > -0.3 ? 0.035 : 0), y + 0.022, 0.133], [-0.175 + (y > -0.3 ? 0.035 : 0), y + 0.022, 0.133]);
  } else {
    metal(g, BRASS, 0.6); cut(g, circ(0, -0.02, 0.52, 22), 0, 0.05); wood(g, '#1f5553'); cut(g, circ(0, -0.02, 0.455, 22), 0.05, 0.062); cloth(g, '#8a6846'); cut(g, [[0, -0.4], [0.17, -0.33], [0.25, -0.1], [0.23, 0.12], [0.24, 0.34], [0.09, 0.27], [-0.09, 0.27], [-0.24, 0.34], [-0.23, 0.12], [-0.25, -0.1], [-0.17, -0.33]], 0.06, 0.11);
    cloth(g, '#d9c39a'); cut(g, circ(0, -0.13, 0.15, 12), 0.108, 0.118); for (const e of [-1, 1]) { cloth(g, '#6a4c32'); const W = [[0.13, 0.02], [0.17, -0.3], [0.25, -0.12], [0.235, 0.05]]; cut(g, e > 0 ? W : W.map(([x, y]) => [-x, y]).reverse(), 0.1, 0.128); cloth(g, '#efe2c2'); cut(g, circ(e * 0.1, 0.13, 0.092, 12), 0.108, 0.13); metal(g, '#e2a63a', 0.6); cut(g, circ(e * 0.1, 0.13, 0.062, 10), 0.128, 0.136); flat(g, '#14110f', { gloss: 0.7 }); cut(g, circ(e * 0.1, 0.13, 0.036, 8), 0.134, 0.142); }
    metal(g, '#d8923a', 0.5); cut(g, [[0, 0.0], [0.034, 0.085], [-0.034, 0.085]], 0.12, 0.16); metal(g, IRON, 0.4); g.beam([0, -0.16, 0.15], [0, -0.21, 0.15], 0.012, 0.012, [1, 0, 0]); g.box(-0.062, -0.23, 0.12, 0.062, -0.21, 0.2); g.box(-0.062, -0.39, 0.12, 0.062, -0.372, 0.2); flat(g, '#ffdc9a', { em: 2 }); g.box(-0.046, -0.372, 0.13, 0.046, -0.23, 0.19, 'yY'); metal(g, IRON, 0.4); for (const [x, z] of [[-0.052, 0.195], [0.052, 0.195], [-0.052, 0.125], [0.052, 0.125]]) g.boxc(x, -0.375, z, 0.012, 0.15, 0.012, 'yY');
  }
  g.pop();
}
/** Кованый кронштейн с гербом поперёк улицы: видно с обеих сторон. Стена позади (−Z). */
export function crestSign(g, id, s = 0.8, L = 1.15) {
  metal(g, '#2f3136', 0.35); g.beam([0, 0.62 * s, 0], [0, 0.62 * s, L], 0.045, 0.045); g.beam([0, 0.05 * s, 0.02], [0, 0.6 * s, L * 0.55], 0.03, 0.03, [1, 0, 0]); for (let i = 0; i < 5; i++) { const a = i * 0.55, b = a + 0.55, q = (t) => [0, 0.62 * s - 0.13 + cs(t) * 0.1, L + 0.02 + sn(t) * 0.1]; g.beam(q(a), q(b), 0.022, 0.022, [1, 0, 0]); } for (const z of [L * 0.56 - 0.22 * s, L * 0.56 + 0.22 * s]) g.beam([0, 0.62 * s, z], [0, 0.4 * s, z], 0.018, 0.018, [1, 0, 0]);
  for (const e of [1, -1]) put(g, 0, 0, L * 0.56, e * PI / 2, () => crest(g, id, s));
}

// ---------- бумаги ----------
/** Листок с заданием: верх пришпилен, низ чуть отстаёт. Середина верха — в начале координат. */
export function notice(g, r, w, h, o = {}) {
  const Z = (y) => 0.004 + 0.02 * (-y / h) ** 2; g.push().rotZ(o.a ?? r.range(-0.09, 0.09)); g.mat('plaster', o.c || r.pick(PAPER)); const m = -h * 0.55; g.quad([-w / 2, m, Z(m)], [w / 2, m, Z(m)], [w / 2, 0, Z(0)], [-w / 2, 0, Z(0)]); g.quad([-w / 2, -h, Z(-h)], [w / 2, -h, Z(-h)], [w / 2, m, Z(m)], [-w / 2, m, Z(m)]);
  const ln = (y, a, b, t, c) => { flat(g, c); g.quad([a, y - t, Z(y - t) + 0.0015], [b, y - t, Z(y - t) + 0.0015], [b, y, Z(y) + 0.0015], [a, y, Z(y) + 0.0015]); }; ln(-h * 0.13, -w * 0.3, w * 0.3, h * 0.055, '#4a2f1f'); const n = o.n ?? 4; for (let i = 0; i < n; i++) ln(-h * (0.29 + i * 0.115), -w * 0.4, w * r.range(0.12, 0.4), h * 0.026, '#6d5a48');
  if (o.rank) { flat(g, '#8f2f26'); g.push().move(w * 0.3, -h * 0.86, 0); letter(g, o.rank, h * 0.16, Z(-h * 0.86) + 0.003); g.pop(); } if (o.seal ?? r.chance(0.35)) { flat(g, r.pick(['#a02c26', '#8a2f5a', '#2f5a8a']), { gloss: 0.4 }); g.octa(-w * 0.28, -h * 0.87, Z(-h * 0.87), w * 0.09, w * 0.09); }
  if (o.pin !== false) { metal(g, o.pin || COPPER, 0.6); g.octa(0, -h * 0.035, 0.012, 0.014, 0.014); } g.pop();
}
/** Доска заданий: рама, доски, столбцы по рангам. Нижний левый угол рамы — (−w/2, 0). */
export function taskBoard(g, r, w, h, o = {}) {
  const c = o.wood || '#6d4c32', fr = o.frame || '#4a3222', n = 7, a = (w - 0.2) / n; wood(g, c, 0.9, { rot: 1 }); g.box(-w / 2, 0, 0, w / 2, h, 0.035, 'z'); beam(g, fr); for (const q of [[-w / 2 - 0.05, -0.05, w / 2 + 0.05, 0.07], [-w / 2 - 0.05, h - 0.3, w / 2 + 0.05, h - 0.24], [-w / 2 - 0.05, h - 0.02, w / 2 + 0.05, h + 0.1]]) g.box(q[0], q[1], 0, q[2], q[3], 0.09, 'z'); for (const x of [-w / 2 - 0.05, w / 2 - 0.05]) g.box(x, 0.07, 0, x + 0.1, h - 0.02, 0.085, 'zyY');
  'FEDCBAS'.split('').forEach((q, i) => { const x = -w / 2 + 0.1 + a * (i + 0.5); metal(g, o.plate || COPPER, 0.55); cut(g, circ(x, h - 0.13, 0.095, 12), 0.035, 0.055); flat(g, '#2a1a12'); g.push().move(x, h - 0.13, 0); letter(g, q, 0.11, 0.058); g.pop(); if (i) { beam(g, fr, 0.9); g.box(x - a / 2 - 0.012, 0.07, 0.035, x - a / 2 + 0.012, h - 0.3, 0.05, 'zyY'); } });
  const many = o.many || [7, 6, 5, 4, 3, 2, 1]; many.forEach((k, i) => { const x0 = -w / 2 + 0.1 + a * i + 0.03, W = a - 0.06, H = h - 0.42, pw = Math.min(0.24, W * 0.74), ph = pw * 1.3, C = []; for (let t = 0; t < k; t++) { let b = null, bd = -1; for (let q = 0; q < 14; q++) { const x = x0 + pw / 2 + r.next() * (W - pw), y = 0.1 + ph + r.next() * (H - ph); let d = 9; for (const e of C) d = Math.min(d, Math.hypot((e[0] - x) * 1.4, e[1] - y)); if (d > bd) { bd = d; b = [x, y]; } } C.push(b); g.push().move(b[0], b[1], 0.035 + (t % 3) * 0.004); notice(g, r, pw, ph, { rank: 'FEDCBAS'[i], n: 4, a: o.neat ? r.range(-0.015, 0.015) : undefined, pin: o.pin }); g.pop(); } });
}
/** Таблица рангов: семь строк с буквами и бирками тех, кто в этом ранге. */
export function rankTable(g, r, w, h, many, o = {}) {
  const c = o.wood || '#5b3f2a', fr = o.frame || '#3f2a1c', H = (h - 0.16) / 7; wood(g, c); g.box(-w / 2, 0, 0, w / 2, h, 0.04, 'z'); beam(g, fr); for (const q of [[-w / 2 - 0.06, -0.06, w / 2 + 0.06, 0.06], [-w / 2 - 0.06, h - 0.05, w / 2 + 0.06, h + 0.09]]) g.box(q[0], q[1], 0, q[2], q[3], 0.09, 'z'); for (const x of [-w / 2 - 0.06, w / 2 - 0.05]) g.box(x, 0.06, 0, x + 0.11, h - 0.05, 0.085, 'zyY');
  'SABCDEF'.split('').forEach((q, i) => { const y = h - 0.08 - H * (i + 0.5), x = -w / 2 + 0.22; metal(g, i < 2 ? BRASS : i < 4 ? SILVER : COPPER, 0.6); cut(g, [[x - 0.1, y - H * 0.38], [x + 0.1, y - H * 0.38], [x + 0.1, y + H * 0.38], [x - 0.1, y + H * 0.38]], 0.04, 0.056); flat(g, '#2a1a12'); g.push().move(x, y, 0); letter(g, q, H * 0.56, 0.059); g.pop(); beam(g, fr, 1.3); if (i) g.box(-w / 2 + 0.06, y + H / 2 - 0.008, 0.04, w / 2 - 0.06, y + H / 2 + 0.008, 0.052, 'zxX');
    const k = many[i], a = (w - 0.52) / Math.max(5, Math.max(...many)); for (let t = 0; t < k; t++) { const X = -w / 2 + 0.42 + a * (t + 0.5), tw = Math.min(0.2, a * 0.8), Y = y + r.range(-0.012, 0.012); g.push().move(X, Y, 0.045).rotZ(r.range(-0.07, 0.07)); wood(g, o.tag || r.pick(['#c9a26c', '#b98f5c', '#d3b07c'])); g.box(-tw / 2, -H * 0.27, 0, tw / 2, H * 0.27, 0.014, 'z'); flat(g, '#3a2618'); g.box(-tw * 0.36, -H * 0.02, 0.014, tw * r.range(0.1, 0.36), H * 0.05, 0.0155, 'zxXyY'); g.box(-tw * 0.36, -H * 0.15, 0.014, tw * r.range(-0.1, 0.3), H * -0.09, 0.0155, 'zxXyY'); metal(g, IRON, 0.5); g.octa(0, H * 0.2, 0.017, 0.009, 0.009); g.pop(); } });
}

// ---------- стойки ----------
/** Раскрытая книга записей, чернильница с пером, печать, колокольчик, стопка карточек. На столешнице (y = 0). */
export function deskSet(g, r, k = 1) {
  cloth(g, '#6a2f28'); g.box(-0.26, 0, -0.17, 0.26, 0.016, 0.17, 'y'); g.mat('plaster', '#f0e6cc'); for (const e of [-1, 1]) { g.quad([Math.min(0, e * 0.24), 0.03, 0.155], [Math.max(0, e * 0.24), 0.03, 0.155], [Math.max(0, e * 0.24), 0.03, -0.155], [Math.min(0, e * 0.24), 0.03, -0.155]); g.box(Math.min(0, e * 0.24), 0.016, -0.155, Math.max(0, e * 0.24), 0.03, 0.155, 'yY'); flat(g, '#6d5a48'); for (let i = 0; i < 8; i++) { const z = -0.12 + i * 0.034, a = e * 0.03, b = e * r.range(0.12, 0.21); g.quad([Math.min(a, b), 0.0312, z + 0.006], [Math.max(a, b), 0.0312, z + 0.006], [Math.max(a, b), 0.0312, z], [Math.min(a, b), 0.0312, z]); } g.mat('plaster', '#f0e6cc'); }
  metal(g, '#2a2a34', 0.6); g.cyl(0.4, 0, -0.06, 0.045, 0.035, 0.07, 8, { smooth: true }); flat(g, '#f6f3ea'); g.beam([0.4, 0.05, -0.06], [0.5, 0.3, -0.12], 0.028, 0.006, [0, 0, 1]); metal(g, BRASS, 0.7); g.cyl(-0.42, 0, 0.08, 0.06, 0.028, 0.055, 9, { smooth: true }); g.octa(-0.42, 0.066, 0.08, 0.013); // звонок
  if (k > 0.6) { for (let i = 0; i < 3; i++) { g.mat('plaster', PAPER[i]); g.push().move(-0.66 + i * 0.012, i * 0.02, -0.02).rotY(0.08 * i - 0.1); g.box(-0.07, 0, -0.045, 0.07, 0.018, 0.045, i ? 'y' : ''); g.pop(); } wood(g, '#7a5232'); g.cyl(0.62, 0, 0.06, 0.026, 0.018, 0.09, 7, { smooth: true }); flat(g, '#a02c26', { gloss: 0.3 }); g.cyl(0.62, 0, 0.17, 0.035, 0.03, 0.012, 9); }
}
/** Весы с двумя чашами. */
export function scales(g, s = 1, tilt = 0.1) {
  g.push().scale(s); metal(g, BRASS, 0.65); g.cyl(0, 0, 0, 0.12, 0.09, 0.03, 10, { smooth: true }); g.cyl(0, 0.03, 0, 0.02, 0.014, 0.46, 7, { smooth: true }); g.octa(0, 0.51, 0, 0.03); const L = 0.26; for (const e of [-1, 1]) { const x = e * L * cs(tilt), y = 0.47 + e * L * sn(tilt); g.beam([0, 0.47, 0], [x, y, 0], 0.014, 0.022); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; g.beam([x, y, 0], [x + cs(a) * 0.085, y - 0.26, sn(a) * 0.085], 0.004, 0.004, [0, 0, 1], false); } g.cyl(x, y - 0.28, 0, 0.055, 0.1, 0.025, 10, { smooth: true, bottom: true, top: false }); g.cyl(x, y - 0.279, 0, 0.05, 0.096, 0.02, 10, { smooth: true }); } g.pop();
}
/** Кучка монет. */
export function coins(g, r, n = 7) { for (let i = 0; i < n; i++) { metal(g, METAL[[0, 1, 0, 2, 0, 1, 0, 1, 2][i % 9]], 0.7); const a = r.range(0, TAU), d = r.range(0, 0.07), k = r.int(1, 4); g.cyl(cs(a) * d, 0, sn(a) * d, 0.017, 0.017, 0.005 * k, 7, { smooth: true }); } }
/** Полки с добычей: рога, шкуры, склянки, самоцветы, шлемы, грибы. */
export function lootShelf(g, r, w, h = 2.05, c = '#6d4c32') {
  const d = 0.42, n = Math.max(3, Math.round(h / 0.52)); wood(g, c, 0.75, { rot: 1 }); g.box(-w / 2, 0, 0, w / 2, h, 0.03, 'z'); beam(g, c, 0.9); for (const x of [-w / 2, w / 2]) g.boxc(x, 0, d / 2 + 0.015, 0.06, h + 0.05, d, 'y');
  for (let k = 0; k <= n; k++) { const y = 0.1 + (h - 0.14) * k / n; wood(g, c, 1.05); g.box(-w / 2 + 0.03, y, 0.03, w / 2 - 0.03, y + 0.035, d, 'xXz'); if (k === n) break; const gap = (h - 0.14) / n - 0.05; let x = -w / 2 + 0.2; while (x < w / 2 - 0.12) { const t = r.int(0, 8), z = d * 0.52, y1 = y + 0.035; g.push().move(x, y1, z).rotY(r.range(-0.5, 0.5));
    if (t === 0) { g.mat('fabric', r.pick(['#8a6242', '#6d5138', '#a88a66', '#5a4a40'])); g.push().move(0, 0.085, 0).rotZ(PI / 2); g.cyl(0, -0.17, 0, 0.085, 0.085, 0.34, 9, { smooth: true, bottom: true }); g.pop(); beam(g, '#c9b48a'); g.boxc(0, 0, 0, 0.02, 0.175, 0.178, 'yY'); x += 0.42; } else if (t === 1) { flat(g, '#d6c7a4'); for (const e of [-1, 1]) { let p = [e * 0.02, 0.02, 0]; for (let i = 1; i < 5; i++) { const q = [e * (0.02 + i * 0.045), 0.02 + i * i * 0.013, 0.02 * i]; g.beam(p, q, 0.04 - i * 0.007, 0.04 - i * 0.007, [0, 0, 1], i === 4); p = q; } } x += 0.46; } else if (t === 2) { const q = r.pick(['#6fb0c9', '#a06fc9', '#c96f7a', '#7ac98f']); g.mat('plain', q, { gloss: 0.9 }); for (let i = 0; i < 4; i++) { g.push().move((i - 1.5) * 0.045, 0, r.range(-0.03, 0.03)).rotZ(r.range(-0.35, 0.35)); g.cyl(0, 0, 0, 0.026, 0.022, r.range(0.07, 0.15), 5); g.cone(0, 0.0, 0, 0.022, 0.2, 5); g.pop(); } x += 0.28; } else if (t === 3) { metal(g, r.pick(['#8d9399', '#a4abb2', '#7a6a4a']), 0.6); g.cyl(0, 0, 0, 0.125, 0.12, 0.12, 10, { smooth: true, top: false }); g.push().move(0, 0.12, 0); g.blob(0, 0, 0, 0.12, 0.11, 0.12, 1, 0, null, { floor: 0 }); g.pop(); flat(g, '#17181b'); g.box(-0.07, 0.05, 0.115, 0.07, 0.075, 0.13); x += 0.34; } else if (t === 4 || t === 5) { const q = r.pick(['#4f7a5a', '#8a5a3a', '#5a6a8a', '#8a4a5a']); for (let i = 0; i < 2; i++) { g.mat('plain', q, { gloss: 0.85 }); g.cyl((i - 0.5) * 0.13, 0, 0, 0.05, 0.05, 0.13, 8, { smooth: true }); g.cyl((i - 0.5) * 0.13, 0.13, 0, 0.04, 0.025, 0.03, 8, { smooth: true }); wood(g, '#c9a26c'); g.cyl((i - 0.5) * 0.13, 0.16, 0, 0.024, 0.026, 0.025, 7); } x += 0.32; } else if (t === 6) { for (let i = 0; i < 4; i++) { const X = (i - 1.5) * 0.065, H = r.range(0.06, 0.12); g.mat('plaster', '#e6dcc4'); g.cyl(X, 0, 0, 0.015, 0.012, H, 6, { smooth: true }); g.mat('fabric', r.pick(['#a8483c', '#c99a4a', '#7a5a8a'])); g.push().move(X, H, 0); g.blob(0, 0, 0, 0.04, 0.028, 0.04, 1, 0, null, { floor: 0 }); g.pop(); } x += 0.3; } else if (t === 7) { g.mat('rock', r.pick(['#7a7068', '#8a6a52', '#6a6f78'])); for (let i = 0; i < 3; i++) g.blob((i - 1) * 0.09, 0.035, r.range(-0.05, 0.05), 0.055, 0.045, 0.05, 1, 0.2, r, { floor: 0 }); x += 0.32; } else { wood(g, r.pick(['#8a6242', '#7a5232', '#9a7048'])); g.boxc(0, 0, 0, 0.26, Math.min(0.16, gap * 0.5), 0.18, 'y'); metal(g, IRON, 0.5); g.boxc(0, 0.03, 0.092, 0.05, 0.05, 0.012); x += 0.36; } g.pop(); } }
  beam(g, c, 0.8); g.box(-w / 2 - 0.05, h, 0, w / 2 + 0.05, h + 0.06, d + 0.05);
}
/** Растянутая на стене шкура. */
export function hide(g, s, c) { g.push().scale(s); g.mat('fabric', c); for (const e of [-1, 1]) { const q = [[0, 0.4], [0.1, 0.4], [0.33, 0.45], [0.4, 0.34], [0.24, 0.16], [0.22, -0.1], [0.4, -0.32], [0.27, -0.44], [0.08, -0.28], [0, -0.46]].map(([x, y]) => [x * e, y, 0.018]); for (let i = 1; i < q.length; i++) { const t = [[0, 0, 0.04], q[i], q[i - 1]]; g.poly(e > 0 ? t : t.reverse()); } } g.mat('fabric', tint(c, 0.7)); g.quad([-0.02, -0.36, 0.044], [0.02, -0.36, 0.044], [0.02, 0.34, 0.044], [-0.02, 0.34, 0.044]); g.pop(); }
/** Кресло с высокой спинкой и мягким сиденьем (высота сиденья 0.47). */
export function armchair(g, c, cl, o = {}) {
  beam(g, c, 0.85); for (const x of [-0.31, 0.31]) { g.box(x - 0.035, 0, 0.24, x + 0.035, 0.7, 0.31, 'y', 0.75); g.box(x - 0.035, 0, -0.31, x + 0.035, o.h || 1.28, -0.24, 'y', 0.75); g.box(x - 0.05, 0.7, -0.28, x + 0.05, 0.745, 0.33); } wood(g, c); g.box(-0.31, 0.2, -0.28, 0.31, 0.4, 0.27, 'yY'); g.box(-0.275, 0.4, -0.31, 0.275, (o.h || 1.28) - 0.05, -0.26); cloth(g, cl); g.box(-0.275, 0.4, -0.25, 0.275, 0.47, 0.28, 'y'); g.box(-0.25, 0.52, -0.262, 0.25, (o.h || 1.28) - 0.14, -0.22, 'z');
  if (o.fur) { g.mat('fabric', o.fur); g.blob(0, 0.47, 0.02, 0.3, 0.035, 0.31, 1, 0.12, { range: (a, b) => (a + b) / 2 }); g.blob(0, 1.02, -0.2, 0.31, 0.24, 0.05, 1, 0, null); }
}
/** Рога, щиты, скрещённые клинки: украшение на стену. */
export function crossed(g, s = 1) { for (const e of [-1, 1]) { g.push().scale(s).move(0, 0, 0.05 + (e > 0 ? 0.012 : 0)).rotZ(e * 0.72 + PI); F.sword(g, 0, -0.52, 0, 0.86); g.pop(); } }
export const horns = (g, s) => antlers(g, s);
/** Гладкая колонна с гранёным стволом: база, лёгкое сужение кверху, капитель; gold — золочёный поясок. */
export function pillar(g, x, z, y0, y1, R, c, gold) {
  const M = (k) => g.mat('plaster', tint(c, k), { gloss: 0.28 }), S = { smooth: true, top: false }, n = 16, H = y1 - y0; M(0.95); g.boxc(x, y0, z, R * 2.7, 0.14, R * 2.7, 'y', 0.75); M(1.02); g.cyl(x, y0 + 0.14, z, R * 1.2, R * 1.3, 0.05, n, S); g.cyl(x, y0 + 0.19, z, R * 1.3, R * 1.06, 0.07, n, S); M(1); g.cyl(x, y0 + 0.26, z, R, R * 0.97, H * 0.45, n, { top: false, aoLow: 0.88 }); g.cyl(x, y0 + 0.26 + H * 0.45, z, R * 0.97, R * 0.85, H * 0.55 - 0.66, n, { top: false }); if (gold) metal(g, BRASS, 0.6); else M(1.04); g.cyl(x, y1 - 0.4, z, R * 0.94, R * 0.94, 0.05, n, { smooth: true, bottom: true }); M(1.03); g.cyl(x, y1 - 0.35, z, R * 0.88, R * 1.38, 0.17, n, S); g.boxc(x, y1 - 0.18, z, R * 3, 0.18, R * 3, 'Y');
}
/** Цоколь по кругу с разрывом под дверь: body и cap — [слой, цвет, настройки], top — высота, o — вынос. */
export function plinth(K, h, L, { top, o, body, cap }) {
  const g = K.out.base, { hx, hz } = L, lo = h.lo - h.y - 0.7, D = L.door, a = D.x - D.w / 2 - 0.22, b = D.x + D.w / 2 + 0.22, seg = (x0, z0, x1, z1, skip) => { g.mat(...body); g.box(x0, lo, z0, x1, top, z1, 'yY' + skip, 0.8); g.mat(...cap); const e = 0.05; g.box(x0 - (skip.includes('x') ? 0 : e), top, z0 - (skip.includes('z') ? 0 : e), x1 + (skip.includes('X') ? 0 : e), top + 0.1, z1 + (skip.includes('Z') ? 0 : e), skip); };
  seg(-hx - o, hz - 0.05, a, hz + o, 'z'); seg(b, hz - 0.05, hx + o, hz + o, 'z'); seg(-hx - o, -hz - o, hx + o, -hz + 0.05, 'Z'); seg(hx - 0.05, -hz, hx + o, hz - 0.05, 'xzZ'); seg(-hx - o, -hz, -hx + 0.05, hz - 0.05, 'XzZ');
  g.mat(...body); g.box(a, lo, hz - 0.3, b, -0.02, hz + 0.02, 'yYxXz');
  for (const [x0, z0, x1, z1] of [[-hx - o, hz, a, hz + o], [b, hz, hx + o, hz + o], [-hx - o, -hz - o, hx + o, -hz], [hx, -hz, hx + o, hz], [-hx - o, -hz, -hx, hz]]) K.solid(x0, z0, x1, z1, lo, top + 0.1);
}
/** Висячий фонарь со светом: g — внутренняя сетка, верх в точке подвеса. */
export function lantern(K, ctx, x, y, z, L, o = {}) { const g = ctx.inn; g.push().move(x, y, z); F.hangLantern(g, L); g.pop(); if (o.r) ctx.lamp(K, x, y - L - 0.24, z, { r: o.r, c: o.c || [1.9, 1.05, 0.42], when: o.when || 'eve' }); }
export { mixc, tint };
