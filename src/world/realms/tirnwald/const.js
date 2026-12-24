import { TIR } from '../lands.js';
import { TAU } from '../../../core/math.js';

// Листенхольм в числах: деревья-великаны, помосты («гнёзда»), висячие мосты, королевский дуб.
// Углы — в градусах по часовой стрелке от севера.

export const RAD = Math.PI / 180, PI = Math.PI;
export const pol = (r, a) => [Math.sin(a * RAD) * r, -Math.cos(a * RAD) * r];
/** Поворот вещи, стоящей на луче a: лицом наружу и лицом к середине. */
export const out = (a) => PI - a * RAD, inn = (a) => -a * RAD;
export const HILL = TIR.hill, HY = HILL[4], RW = 146; // холм: высота верха; радиус живой ограды

/** Помост: радиус настила и просвета у ствола, где идёт лестница. */
export const RD = 7.4, RH = 4.5, LOW = 9, TALL = 11;
const NEST = [['Гнездо Соек', TALL, 4], ['Двуногий Вяз', LOW, 3], ['Гнездо Дроздов', TALL, 3], ['Гнездо Сов', TALL, 3], ['Гнездо Кукушек', LOW, 4], ['Гнездо Зябликов', TALL, 3], ['Гнездо Дятлов', LOW, 4], ['Гнездо Иволг', LOW, 4], ['Гнездо Ястребов', LOW, 4], ['Гнездо Цапель', LOW, 4], ['Гнездо Зимородков', LOW, 3], ['Гнездо Синиц', LOW, 4], ['Гнездо Снегирей', LOW, 4], ['Гнездо Воронов', LOW, 4]];
export const NESTS = TIR.giants.map(([x, z, s], i) => ({ i, x, z, s, name: NEST[i][0], h: NEST[i][1], want: NEST[i][2], legs: i === 1, ports: [], homes: [], stair: null }));

/** Королевский дуб: ствол, двор корней, кольцо-балкон, дозор и гнездо на макушке. */
export const OAK = { x: 0, z: 0, R: 10.6, hall: 8.7, door: 270, ring: 9.6, r1: 12.4, royal: 160, look: 27, top: 59 };

/** Висячие мосты: пары великанов, −1 — балкон дуба. */
export const LINKS = [[-1, 0], [-1, 3], [-1, 5], [-1, 2], [0, 1], [1, 2], [0, 6], [6, 13], [13, 4], [4, 3], [3, 8], [2, 7], [5, 9], [5, 10], [9, 10], [5, 11], [11, 12], [2, 12]];
const angle = (dx, dz) => ((Math.atan2(dx, -dz) / RAD) % 360 + 360) % 360, gap = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
export { angle, gap };
export const node = (i) => (i < 0 ? { x: 0, z: 0, h: HY + OAK.ring, R: OAK.r1 } : { x: NESTS[i].x, z: NESTS[i].z, h: NESTS[i].h, R: RD });
/** Мост: концы на кромках настилов, прогиб, точка на доле пути t (высота над base). */
export const BRIDGES = LINKS.map(([a, b]) => {
  const A = node(a), B = node(b), dx = B.x - A.x, dz = B.z - A.z, D = Math.hypot(dx, dz), ux = dx / D, uz = dz / D, L = D - A.R - B.R, sag = a === 2 && b === 12 ? -5 : L * 0.022; /* над мельницей мост выгнут аркой */
  const o = { a, b, ux, uz, L, sag, x0: A.x + ux * A.R, z0: A.z + uz * A.R, x1: B.x - ux * B.R, z1: B.z - uz * B.R, h0: A.h, h1: B.h, hw: 0.86 }; o.y = (t) => o.h0 + (o.h1 - o.h0) * t - 4 * sag * t * (1 - t); o.at = (t) => [o.x0 + (o.x1 - o.x0) * t, o.z0 + (o.z1 - o.z0) * t];
  if (a >= 0) NESTS[a].ports.push(angle(dx, dz)); if (b >= 0) NESTS[b].ports.push(angle(-dx, -dz)); return o;
});
/** Ход лестницы вокруг ствола: угол и радиус середины ступеней на высоте v над землёй. */
export const trunkR = (v, s = 1) => s * (v < 0 ? 4.4 - v * 0.6 : v < 1.6 ? 4.4 - 1.35 * Math.sin(Math.min(1, v / 1.6) * PI / 2) : v < 9 ? 3.05 - 0.6 * (v - 1.6) / 7.4 : v < 20 ? 2.45 - 0.35 * (v - 9) / 11 : 2.1 - 1.3 * Math.min(1, (v - 20) / 14));
export const SLOPE = 0.37, SW = 0.74; // уклон и полуширина ступеней
export const stairR = (v, s) => trunkR(Math.max(0, v), s) + 0.42 + SW + (v < 1.2 ? (1.2 - v) * 0.55 : 0);

/** Полуширина места, которое занимают корни великана. */
export const GIANTS_R = 6.2;
/** Норные дома в склоне холма: угол, ширина, глубина. */
export const BURROWS = TIR.burrows;
/** Ход лестницы: список точек [угол°, радиус, высота над землёй у ствола] от подножия a0 до настила высотой H. */
export function spiral(H, s, a0, dir = 1, step = 0.24) { const P = []; let a = a0, v = 0; for (;;) { P.push([a, stairR(v, s), v]); if (v >= H - 1e-6) return P; const d = Math.min(step, H - v); a += dir * d / SLOPE / stairR(v + d / 2, s) / RAD; v += d; } }

/** Расставить на каждом помосте выход лестницы и дома так, чтобы они не мешали мостам. */
for (const n of NESTS) {
  const P = n.ports, need = 33, free = (a, d) => P.every((p) => gap(a, p) >= d) && n.homes.every((h) => gap(a, h) >= 49);
  // дома — в самых широких промежутках между мостами
  for (let k = 0; k < n.want; k++) { let best = null; for (let a = 0; a < 360; a += 3) { if (!free(a, need)) continue; const m = Math.min(...P.map((p) => gap(a, p) - need), ...n.homes.map((h) => gap(a, h) - 49)); const w = n.homes.length ? -m : -Math.abs(m - 1); if (!best || w > best[0]) best = [w, a]; } if (best) n.homes.push(best[1]); }
  n.homes.sort((a, b) => a - b);
}
/** Начало лестниц (угол к ближайшей улице) и направление хода. */
const START = [127, 0, 41, 213, 90, 282, 314, 322, 290, 240, 284, 163, 200, 191];
/** Высоты ступеней над землёй, которые проходят над углом a (лестница делает больше оборота). */
export function stairAt(n, a) { if (!n.stair) return []; const P = n.stair.P, R = []; for (let i = 1; i < P.length; i++) { const u = P[i - 1][0], v = P[i][0], lo = Math.min(u, v), hi = Math.max(u, v); for (let k = -3; k <= 3; k++) { const q = a + k * 360; if (q >= lo - 6 && q <= hi + 6) { const h = P[i][2]; if (!R.some((x) => Math.abs(x - h) < 1.5)) R.push(h); } } } return R; }
/** Лестницы считаются, когда известна земля у каждого ствола. */
export function setStairs(nests) { for (const n of nests) { if (n.legs) continue; const H = n.Y - n.y0, dir = n.i % 2 ? -1 : 1, P = spiral(H, n.s, START[n.i], dir, 0.2), a1 = P[P.length - 1][0], h0 = P.find((p) => p[2] > H - 3.05)[0]; n.stair = { P, a0: START[n.i], a1, dir, h0 }; } }
export const within = (x, z, r, pad = 0) => Math.hypot(x, z) < r + pad;
/** Расстояние от точки до ближайшего моста (в плане) и его высота там. */
export function nearBridge(x, z) { let best = [1e9, 0]; for (const b of BRIDGES) { const dx = b.x1 - b.x0, dz = b.z1 - b.z0, t = Math.max(0, Math.min(1, ((x - b.x0) * dx + (z - b.z0) * dz) / (dx * dx + dz * dz))), d = Math.hypot(b.x0 + dx * t - x, b.z0 + dz * t - z); if (d < best[0]) best = [d, b.y(t)]; } return best; }
void TAU;
