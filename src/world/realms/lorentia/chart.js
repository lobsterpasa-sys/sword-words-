import { LOR } from '../lands.js';
import { MOLE, PIERS } from './const.js';

// Порто-Мираль на бумажной карте: гавань с молами, террасы, лестницы, театр и виноградники.

const INK = '#4a3018', INK2 = '#7a5c38', SEA = '#4c6c70', RAD = Math.PI / 180, TAU = Math.PI * 2, at = LOR.at;
const dot = (m, c, x, z, r, f, lw = 1.2) => { c.beginPath(); c.arc(m.X(x), m.Y(z), r, 0, TAU); c.fillStyle = f; c.fill(); c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); };
const line = (m, c, P, col, w) => { m.path(P); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
const quad = (m, c, x, z, r, hx, hz, f, lw = 1.2) => { const a = Math.cos(r), b = Math.sin(r); m.path([[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, v]) => [x + u * a + v * b, z - u * b + v * a])); c.closePath(); c.fillStyle = f; c.fill(); c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); };
/** Штрихи вниз по стене: от дуги к морю. */
function hatch(m, c, L, n, step, w) { c.beginPath(); let rest = 0; for (let i = 1; i < L.length; i++) { const [ax, az] = L[i - 1], [bx, bz] = L[i], l = Math.hypot(bx - ax, bz - az); for (let t = rest; t < l; t += step) { const x = ax + (bx - ax) * t / l, z = az + (bz - az) * t / l, dx = LOR.H[0] - x, dz = -z, q = Math.hypot(dx, dz), k = n * (0.75 + 0.25 * Math.sin(x * 1.9 + z)); c.moveTo(m.X(x), m.Y(z)); c.lineTo(m.X(x + dx / q * k), m.Y(z + dz / q * k)); rest = t + step - l; } } c.lineWidth = w; c.stroke(); }

export function under(m, c, s) {
  const P = m.g.city.plan;
  // уступы террас: светлая кромка и штрихи под ней
  LOR.M.forEach((d, k) => { const L = LOR.arc(d + 1.2, LOR.ends[k], LOR.walls[k][1], 3); line(m, c, L, '#b79e74', Math.max(2, 2 * s)); c.strokeStyle = INK2; hatch(m, c, L, 4.2, 2.5, Math.max(0.7, 0.4 * s)); });
  // лозы, оливы и лимоны за городом
  for (const V of P.vineyards) { const r = V.rect; m.rect(r); c.fillStyle = { vine: '#c9cc8e', olive: '#c2c8a0', lemon: '#cfd08a' }[V.kind] || '#c9cc8e'; c.fill(); c.strokeStyle = '#6f7a42'; c.lineWidth = Math.max(0.8, 0.5 * s); c.beginPath(); for (let v = -r.hz + 2; v < r.hz; v += 3.4) { c.moveTo(m.X(r.wx(-r.hx + 1.4, v)), m.Y(r.wz(-r.hx + 1.4, v))); c.lineTo(m.X(r.wx(r.hx - 1.4, v)), m.Y(r.wz(r.hx - 1.4, v))); } c.stroke(); m.rect(r); c.strokeStyle = INK2; c.lineWidth = 1; c.stroke(); }
}

export function over(m, c, s, house) {
  const g = m.g, P = g.city.plan, M = P.marks, pal = '#efe3c4', stone = '#e2d3ac'; c.lineJoin = 'round';
  // вода у города: короткие волны
  c.strokeStyle = SEA; c.globalAlpha = 0.55; c.lineWidth = Math.max(0.8, 0.45 * s); c.beginPath(); for (let i = 0; i < 46; i++) { const a = i * 2.39996, q = 12 + 74 * Math.sqrt((i * 0.618) % 1), x = LOR.H[0] + Math.cos(a) * q, z = Math.sin(a) * q, w = 2.6; c.moveTo(m.X(x - w), m.Y(z)); c.quadraticCurveTo(m.X(x - w / 2), m.Y(z - 1.5), m.X(x), m.Y(z)); c.quadraticCurveTo(m.X(x + w / 2), m.Y(z + 1.5), m.X(x + w), m.Y(z)); } c.stroke(); c.globalAlpha = 1;
  // лестницы: ступени поперёк улицы
  if (s > 0.9) { c.strokeStyle = INK2; c.lineWidth = Math.max(0.7, 0.34 * s); c.beginPath(); for (const e of [1, -1]) for (const [a, top] of LOR.stairs) for (let k = 0; k < top; k++) for (let d = LOR.M[k] - 11; d < LOR.M[k] + 12; d += 1.9) { const [x, z] = at(d, a * e), t = (a * e + 90) * RAD, w = 2.2; c.moveTo(m.X(x - Math.cos(t) * w), m.Y(z - Math.sin(t) * w)); c.lineTo(m.X(x + Math.cos(t) * w), m.Y(z + Math.sin(t) * w)); } c.stroke(); }
  // набережная, пирсы и молы
  const Q = LOR.arc(-3.2, -77, 77, 4); line(m, c, Q, INK, Math.max(2, 1.1 * s)); if (s > 1.4) for (let a = -72; a <= 72; a += 6) { const [x, z] = at(-2.2, a); dot(m, c, x, z, Math.max(1, 0.35 * s), INK2, 0.5); }
  for (const [a, L, hw] of PIERS) { const p = [at(-3, a), at(-3.2 - L, a)]; line(m, c, p, INK, (hw * 2 + 0.7) * s + 1.4); line(m, c, p, stone, hw * 2 * s); }
  for (const e of [1, -1]) { const L = [...MOLE.s.map(([x, z]) => [x, z * e]), [MOLE.tip[0], MOLE.tip[1] * e]]; line(m, c, L, INK, MOLE.hw * 2 * s + 2.4); line(m, c, L, stone, MOLE.hw * 2 * s); }
  // маяк со звездой и форт с зубцами
  { const [x, z, r] = MOLE.tip; dot(m, c, x, z, r * s, stone, 1.8); dot(m, c, x, z, 3.4 * s, '#f6efdc', 1.4); c.strokeStyle = '#c58a2a'; c.lineWidth = Math.max(1.2, 0.5 * s); c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = i % 2 ? 5.2 : 7.6; c.moveTo(m.X(x + Math.cos(a) * 3.9), m.Y(z + Math.sin(a) * 3.9)); c.lineTo(m.X(x + Math.cos(a) * b), m.Y(z + Math.sin(a) * b)); } c.stroke(); dot(m, c, x, z, Math.max(1.8, 1.2 * s), '#e2b64a', 1); quad(m, c, x, -z, 0, 5.6, 5.6, '#cdb68a', 2); quad(m, c, x, -z, 0, 3.6, 3.6, pal, 1.2); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) quad(m, c, x + u * 5.2, -z + v * 5.2, 0, 1.3, 1.3, '#b9a98c', 1); // цепь через вход
    c.setLineDash([3, 3]); line(m, c, [[x, z - 7], [x, -z + 6]], INK2, 1); c.setLineDash([]); }
  // корабли
  const ship = (x, z, r, L, B, f, sails) => { const a = Math.cos(r), b = Math.sin(r), W = (u, v) => [x + u * a + v * b, z - u * b + v * a]; m.path([W(0, L), W(B * 0.7, L * 0.55), W(B, 0), W(B * 0.8, -L * 0.9), W(-B * 0.8, -L * 0.9), W(-B, 0), W(-B * 0.7, L * 0.55)]); c.closePath(); c.fillStyle = f; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(); for (const v of sails) line(m, c, [W(-B * 1.5, v), W(0, v + 0.7), W(B * 1.5, v)], '#f6efdc', Math.max(1.6, 0.8 * s)); };
  const S = g.city.ship; if (S) { const r = S.rect; ship(r.x, r.z, r.r, Math.max(r.hx, r.hz), Math.min(r.hx, r.hz), '#a87b4c', [-4.5, 0.5, 5]); } for (const [d, a, t] of [[-14, 40, 0.4], [-20, 29, 1.9], [-12, 17, 2.6], [-26, 50, 0.9], [-24, -8, 2.2]]) { const [x, z] = at(d, a); ship(x, z, t, 2.6, 0.9, '#c9a06a', []); }
  // дворец у воды, крылья, базилика, башня часов
  house(M.royal.rect, '#c98a5e', 2, 1.6); house(M.library.rect, '#c98a5e', 2, 1.6); house(M.throne.rect, '#c1714a', 1, 2.2); { const r = P.portico; quad(m, c, r.x, r.z, 0, r.hx, r.hz, pal, 1.2); for (let z = -r.hz + 1.6; z < r.hz; z += 3) dot(m, c, r.x - r.hx + 0.5, z, Math.max(1, 0.45 * s), '#fbf6e6', 0.7); }
  { const r = M.cathedral.rect; house(r, '#e3d3b2', 0, 2.2); line(m, c, [[r.wx(0, -r.hz), r.wz(0, -r.hz)], [r.wx(0, r.hz), r.wz(0, r.hz)]], INK2, 1); const x = r.wx(0, -r.hz * 0.35), z = r.wz(0, -r.hz * 0.35); dot(m, c, x, z, 6.2 * s, '#b5452f', 1.8); c.strokeStyle = INK2; c.lineWidth = Math.max(0.7, 0.35 * s); c.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.moveTo(m.X(x), m.Y(z)); c.lineTo(m.X(x + Math.cos(a) * 6), m.Y(z + Math.sin(a) * 6)); } c.stroke(); dot(m, c, x, z, Math.max(1.6, 1.1 * s), '#e2b64a', 1); }
  { const b = P.belfry; quad(m, c, b.x, b.z, 0, 3.1, 3.1, '#b5643c', 1.6); c.strokeStyle = INK2; c.lineWidth = 0.9; c.beginPath(); for (const [u, v] of [[1, 1], [1, -1]]) { c.moveTo(m.X(b.x - 3 * u), m.Y(b.z - 3 * v)); c.lineTo(m.X(b.x + 3 * u), m.Y(b.z + 3 * v)); } c.stroke(); }
  // рынок, верфь, весы
  house(M.market.rect, '#8fb0a4', 2, 1.6); house(M.shipyard.rect, '#a9543c', 1, 1.6); for (const q of [P.scales, P.terrace]) house(q, '#d8c08e', 0, 1.1);
  // театр: сцена и полукруг рядов
  { const T = LOR.theatre, [x, z] = at(T.d, T.deg), a = T.deg * RAD, K = (r, w, col) => { c.beginPath(); c.arc(m.X(x), m.Y(z), r * s, a - Math.PI / 2, a + Math.PI / 2); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }; c.beginPath(); c.arc(m.X(x), m.Y(z), T.r1 * s, a - Math.PI / 2, a + Math.PI / 2); c.closePath(); c.fillStyle = pal; c.fill(); K(T.r1, 2, INK); for (let r = T.r0 + 2.6; r < T.r1 - 1; r += 2.6) K(r, Math.max(0.8, 0.4 * s), INK2); dot(m, c, x, z, T.r0 * 0.8 * s, '#f7edd3', 1); quad(m, c, x - Math.cos(a) * 7, z - Math.sin(a) * 7, -a, 2.9, 6, '#b5643c', 1.6); }
  // мачты и фонтан на площади, роза ветров, арка у дороги
  for (const z of [-6.5, 0, 6.5]) dot(m, c, 21.6, z, Math.max(1.6, 0.8 * s), '#7a2a2a', 1); dot(m, c, P.ring0.x, P.ring0.z, Math.max(2.4, 3.4 * s), '#8fb0b0', 1.4);
  { const x = 93, z = 0, R = 6; c.fillStyle = '#2f6f8f'; for (const [n, r, f] of [[4, 0.62, '#c9a06a'], [4, 1, '#2f6f8f']]) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2) + (r < 1 ? 0.125 : 0)) * TAU, q = (i % 2 ? 0.24 : r) * R; const X = m.X(x + Math.sin(a) * q), Y = m.Y(z - Math.cos(a) * q); if (i) c.lineTo(X, Y); else c.moveTo(X, Y); } c.closePath(); c.fillStyle = f; c.fill(); c.strokeStyle = INK; c.lineWidth = 0.9; c.stroke(); } }
  { const A = P.arch; for (const e of [-1, 1]) quad(m, c, A.wx(e * 4.4, 0), A.wz(e * 4.4, 0), A.r, 1.6, 1.7, '#cdb68a', 1.4); line(m, c, [[A.wx(-4, 0), A.wz(-4, 0)], [A.wx(4, 0), A.wz(4, 0)]], INK, Math.max(1.4, 0.8 * s)); }
}
