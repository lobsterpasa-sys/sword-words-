import { SAH } from '../lands.js';

// Шафрабад: круглый город вокруг озера. Углы — в градусах от севера по часовой стрелке, расстояния — от середины.
export const RAD = Math.PI / 180, pol = (r, a) => [Math.sin(a * RAD) * r, -Math.cos(a * RAD) * r];
/** Поворот лицом к озеру и лицом к стене. */
export const inn = (a) => -a * RAD, out = (a) => Math.PI - a * RAD;
/** Дуга улицы: r — число или функция угла. */
export const arcs = (r, a0, a1, step = 3) => { const n = Math.max(1, Math.round(Math.abs(a1 - a0) / step)), f = typeof r === 'function' ? r : () => r; return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return pol(f(a), a); }); };
export const LAKE = SAH.lake, WATER = -0.44; // уровень озера от основания города
export const WALL = { R: SAH.R, T: 3.4, H: 7.4, n: 26, gate: 9.4 }; // толщина, ход, число башен, полуширина ворот
/** Кольцо Пяти Ветров обходит дворец чуть дальше от середины. */
export const ringC = (a) => { const d = Math.abs(((a - 270 + 540) % 360) - 180), k = Math.min(1, Math.max(0, (24 - d) / 9)); return 114 + 5.6 * k * k * (3 - 2 * k); };
export const BZ = { x: 4.3, X: 8.4, z0: -104, z1: -48, cz: -82, bay: 6 }; // Золотой ряд: полуширина прохода и здания, концы, перекрёсток
export const TOWER = { x: 30, z: 90, R: 9.4, H: 22 }; // Башня Звездочётов
export const GONG = { x: 62.6, z: -23.5, R: 3.4, H: 21 }; // Башня Гонга: H — высота площадки
export const NORIA = { x: -18.4, z: -12.6, R: 4.7 }, DUCT = [[-21.4, -13.1], [-60.6, -28.3]]; // водяное колесо и жёлоб к дворцу
