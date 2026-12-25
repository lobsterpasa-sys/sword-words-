import { VALD } from '../lands.js';
import { WALL } from './gate.js';

// Рудхейм на бумажной карте: скала, уступы террас, ручей, лестницы и стена.

const INK = '#4a3018', INK2 = '#7a5c38', cut = (L, w) => { const o = []; for (let i = 1; i < L.length; i++) { const [a, b] = [L[i - 1], L[i]]; const at = (x) => [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])]; if (b[0] < -w || a[0] > w) continue; if (!o.length) o.push(a[0] < -w ? at(-w) : a); o.push(b[0] > w ? at(w) : b); } return o; };
/** Штрихи обрыва: от линии вниз по склону. */
function hatch(m, c, L, d, step, k) { c.beginPath(); let rest = 0; for (let i = 1; i < L.length; i++) { const [ax, az] = L[i - 1], [bx, bz] = L[i], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l; for (let t = rest; t < l; t += step) { const x = ax + (bx - ax) * t / l, z = az + (bz - az) * t / l, q = d * (0.7 + 0.3 * Math.sin(x * 1.7)); c.moveTo(m.X(x), m.Y(z)); c.lineTo(m.X(x + nx * q), m.Y(z + nz * q)); rest = t + step - l; } } c.lineWidth = k; c.stroke(); }
export function under(m, c, s) {
  const g = m.g, S = g.city.plan.site, C = []; for (let x = -116; x <= 116; x += 4) C.push([x, VALD.cliff(g.geo, S, x)]);
  m.path([...C, [124, -196], [-124, -196]]); c.closePath(); c.fillStyle = '#c3b69c'; c.fill(); c.strokeStyle = INK2; c.globalAlpha = 0.55; hatch(m, c, C.map(([x, z]) => [x, z - 13]), 10, 3.1, 0.9); hatch(m, c, C.map(([x, z]) => [x, z - 26]), 8, 4.3, 0.8); c.globalAlpha = 1; m.path(C); c.strokeStyle = INK; c.lineWidth = Math.max(2, 1.5 * s); c.stroke();
  for (const [i, L0] of [VALD.L1, VALD.L2].entries()) { const L = cut(L0, i ? 104 : 108); m.path(L); c.strokeStyle = '#a08a68'; c.lineWidth = Math.max(2, 2 * s); c.stroke(); c.strokeStyle = INK2; hatch(m, c, L, 3.4, 2.4, Math.max(0.7, 0.4 * s)); }
  for (const [x, z, r] of VALD.mounds) { c.beginPath(); c.arc(m.X(x), m.Y(z), r * s, 0, 7); c.fillStyle = '#c3cb93'; c.fill(); c.strokeStyle = INK2; c.lineWidth = 1; c.stroke(); }
  // вода: ручей, чаша под водопадом, пруд
  c.lineJoin = c.lineCap = 'round'; for (const [col, k] of [['#4c6c70', 2.2], ['#8fb0b0', 0]]) { c.strokeStyle = c.fillStyle = col; m.path([[-66, -150], ...VALD.stream]); c.lineWidth = 3.6 * s + k; c.stroke(); for (const [x, z, r] of [VALD.pool, VALD.pond]) { c.beginPath(); c.arc(m.X(x), m.Y(z), r * 0.86 * s + k / 2, 0, 7); c.fill(); } } c.lineJoin = c.lineCap = 'butt';
}
export function over(m, c, s, house) {
  const P = m.g.city.plan, M = P.marks;
  // большие лестницы: ступени поперёк
  for (const [z0, z1, w] of [[56, 86, 6], [-43, -13, 6]]) { m.path([[-w, z0], [w, z0], [w, z1], [-w, z1]]); c.closePath(); c.fillStyle = '#e6d6ad'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(); if (s > 0.8) { c.beginPath(); for (let z = z0 + 2; z < z1; z += 2) { c.moveTo(m.X(-w), m.Y(z)); c.lineTo(m.X(w), m.Y(z)); } c.lineWidth = 0.8; c.stroke(); } }
  // стена с башенками и воротами
  for (const L of [WALL.slice(0, 4), WALL.slice(4)]) for (const [col, k] of [[INK, Math.max(4.4, 3.6 * s)], ['#cdb68a', Math.max(2, 1.7 * s)]]) { m.path(L); c.strokeStyle = col; c.lineWidth = k; c.stroke(); }
  for (const [x, z] of WALL) { if (Math.abs(x) < 10) continue; c.beginPath(); c.arc(m.X(x), m.Y(z), Math.max(3, 2.6 * s), 0, 7); c.fillStyle = '#b9a98c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); }
  const R = (x, z, hx, hz) => ({ hx, hz, wx: (u) => x + u, wz: (u, v) => z + v, corners: () => [[x - hx, z - hz], [x + hx, z - hz], [x + hx, z + hz], [x - hx, z + hz]] }); house(R(0, 163, 8.4, 4.4), '#a9543c', 2, 1.8); house(M.throne.rect, '#7f8f9b', 1, 2.2); house(M.mine.rect, '#6b5a48', 0, 1.6); house(M.cathedral.rect, '#7f8f9b', 0, 1.8);
  for (const [x, z, r, f] of [[P.square.x, P.square.z, 3, '#d9763a'], [P.forge.x, P.forge.z, 4, '#8fb0b0']]) { c.beginPath(); c.arc(m.X(x), m.Y(z), Math.max(2.4, r * 0.8 * s), 0, 7); c.fillStyle = f; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(); }
}
