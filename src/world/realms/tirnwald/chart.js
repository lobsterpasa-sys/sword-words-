import { NESTS, BRIDGES, OAK, RD } from './const.js';

// Листенхольм на бумажной карте: кроны великанов, помосты, висячие мосты, дуб на холме и ручей.

const INK = '#46361e', INK2 = '#76603c', LEAF = '#a9b47a', LEAF2 = '#93a265', WOOD = '#cba878', SEA = '#4c6c70', TAU = Math.PI * 2;
const dot = (m, c, x, z, r, f, lw = 1.2) => { c.beginPath(); c.arc(m.X(x), m.Y(z), r, 0, TAU); c.fillStyle = f; c.fill(); if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); } };
/** Крона сверху: волнистый край. */
const crown = (m, c, x, z, R, n, f, a) => { c.beginPath(); for (let i = 0; i <= n * 6; i++) { const t = i / (n * 6) * TAU, r = R * (0.94 + 0.06 * Math.abs(Math.sin(t * n / 2))), X = m.X(x + Math.sin(t) * r), Y = m.Y(z - Math.cos(t) * r); if (i) c.lineTo(X, Y); else c.moveTo(X, Y); } c.closePath(); c.globalAlpha = a; c.fillStyle = f; c.fill(); c.globalAlpha = Math.min(1, a + 0.35); c.strokeStyle = INK2; c.lineWidth = 1.1; c.stroke(); c.globalAlpha = 1; };

export function under(m, c, s) {
  const P = m.g.city.plan; c.lineJoin = 'round'; c.lineCap = 'round'; m.path(P.stream.pts); c.strokeStyle = SEA; c.lineWidth = Math.max(3, 8.6 * s); c.stroke(); m.path(P.stream.pts); c.strokeStyle = '#a5c6c0'; c.lineWidth = Math.max(2, 7 * s); c.stroke();
  for (const r of [50, 37]) { c.beginPath(); c.arc(m.X(0), m.Y(0), r * s, 0, TAU); c.fillStyle = r > 40 ? 'rgba(170,178,122,.35)' : 'rgba(150,160,100,.3)'; c.fill(); }
}
export function over(m, c, s, house) {
  const P = m.g.city.plan, M = P.marks; c.lineJoin = 'round'; for (const id of ['cathedral', 'library', 'tavern', 'hall', 'barracks', 'stable', 'smithy', 'healers', 'mill']) if (M[id]) house(M[id].rect, '#cfb487', 0, 1.8);
  for (const n of NESTS) crown(m, c, n.x, n.z, 14.2 * n.s, 9, LEAF, 0.62); crown(m, c, 0, 0, 33, 17, LEAF2, 0.6);
  for (const b of BRIDGES) { const A = [[b.x0, b.z0], [b.x1, b.z1]]; m.path(A); c.strokeStyle = INK; c.lineWidth = Math.max(2.4, 2.2 * s); c.stroke(); m.path(A); c.strokeStyle = '#e4cb98'; c.lineWidth = Math.max(1.2, 1.4 * s); c.stroke(); c.setLineDash([1.2, Math.max(2, 1.2 * s)]); m.path(A); c.strokeStyle = INK2; c.lineWidth = Math.max(1, 1.4 * s); c.stroke(); c.setLineDash([]); }
  for (const n of NESTS) { dot(m, c, n.x, n.z, RD * s, WOOD, 1.5); dot(m, c, n.x, n.z, 2.4 * n.s * s, '#8a6a45', 1.1); } for (const h of P.houses) if (h.perch && !h.perch.oak) house(h.rect, '#d3a06a', 0, 1.1);
  dot(m, c, 0, 0, OAK.r1 * s, WOOD, 1.8); house(M.royal.rect, '#d8b070', 0, 1.4); dot(m, c, 0, 0, OAK.r0 * s, '#8a6a45', 1.8); c.strokeStyle = '#5f4628'; c.lineWidth = Math.max(0.7, 0.35 * s); c.beginPath(); for (const r of [2, 4, 6]) { c.moveTo(m.X(r), m.Y(0)); c.arc(m.X(0), m.Y(0), r * s, 0, TAU); } c.stroke();
}
