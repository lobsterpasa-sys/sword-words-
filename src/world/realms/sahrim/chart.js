import { LAKE, TOWER, GONG, NORIA, DUCT, BZ, WALL, pol } from './const.js';

// Шафрабад на бумажной карте: озеро, купола, крытый базар, спиральная башня и солнечные часы.

const INK = '#4a3018', INK2 = '#7a5c38', SEA = '#4c6c70', BLUE = '#5fa3a6', PALE = '#efe3c4', TAU = Math.PI * 2;
const dot = (m, c, x, z, r, f, lw = 1.2) => { c.beginPath(); c.arc(m.X(x), m.Y(z), r, 0, TAU); c.fillStyle = f; c.fill(); c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); };
const line = (m, c, P, col, w) => { m.path(P); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
const quad = (m, c, x, z, r, hx, hz, f, lw = 1.2) => { const a = Math.cos(r), b = Math.sin(r); m.path([[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, v]) => [x + u * a + v * b, z - u * b + v * a])); c.closePath(); c.fillStyle = f; c.fill(); c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); };
/** Ребристый купол сверху. */
const dome = (m, c, x, z, r, s, f = BLUE, n = 12) => { dot(m, c, x, z, r * s, f, 1.6); c.strokeStyle = INK2; c.lineWidth = Math.max(0.7, 0.32 * s); c.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * TAU; c.moveTo(m.X(x), m.Y(z)); c.lineTo(m.X(x + Math.cos(a) * r * 0.96), m.Y(z + Math.sin(a) * r * 0.96)); } c.stroke(); dot(m, c, x, z, Math.max(1.4, r * 0.16 * s), '#e2b64a', 0.9); };
const ell = (m, c, rx, rz, s) => { c.beginPath(); c.ellipse(m.X(LAKE[0]), m.Y(LAKE[1]), rx * s, rz * s, 0, 0, TAU); };

export function under(m, c, s) {
  const P = m.g.city.plan; c.fillStyle = '#cfd3a0'; ell(m, c, 31, 23, s); c.fill(); for (const q of P.groves) { m.rect(q); c.fillStyle = '#c6cd96'; c.fill(); c.strokeStyle = INK2; c.lineWidth = 1; c.stroke(); }
  ell(m, c, LAKE[2], LAKE[3], s); c.fillStyle = '#9fc4c2'; c.fill(); c.strokeStyle = SEA; c.lineWidth = Math.max(1.4, 0.7 * s); c.stroke(); c.lineWidth = Math.max(0.7, 0.35 * s); c.globalAlpha = 0.6; for (const k of [0.9, 0.78]) { ell(m, c, LAKE[2] * k, LAKE[3] * k, s); c.stroke(); } c.globalAlpha = 1;
}
export function over(m, c, s, house) {
  const g = m.g, P = g.city.plan, M = P.marks; c.lineJoin = 'round';
  // волны и лотосы
  c.strokeStyle = SEA; c.lineWidth = Math.max(0.8, 0.4 * s); c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * 2.39996, q = 0.7 * Math.sqrt((i * 0.618) % 1), x = LAKE[0] + Math.cos(a) * q * LAKE[2], z = LAKE[1] + Math.sin(a) * q * LAKE[3], w = 1.7; c.moveTo(m.X(x - w), m.Y(z)); c.quadraticCurveTo(m.X(x - w / 2), m.Y(z - 1), m.X(x), m.Y(z)); c.quadraticCurveTo(m.X(x + w / 2), m.Y(z + 1), m.X(x + w), m.Y(z)); } c.stroke();
  // дворец: ограда, двор с водой, купола
  { const x0 = -113.5, x1 = -59.5, z = 32.5; c.beginPath(); m.path([[x0, -z], [x1, -z], [x1, z], [x0, z]]); c.closePath(); c.strokeStyle = INK; c.lineWidth = Math.max(2.4, 1.7 * s); c.stroke(); c.strokeStyle = '#d8c08e'; c.lineWidth = Math.max(1.2, 0.9 * s); c.stroke(); for (const [a, b] of [[x0, -z], [x1, -z], [x1, z], [x0, z]]) dot(m, c, a, b, 2.4 * s, '#cdb68a'); quad(m, c, -73, 0, 0, 8, 2, '#9fc4c2', 1.2); quad(m, c, P.garden.x, P.garden.z, 0, P.garden.hx, P.garden.hz, '#c6cd96', 1); }
  house(M.royal.rect, '#d8c08e', 0, 1.6); house(M.throne.rect, '#d8c08e', 0, 2); dome(m, c, M.throne.rect.x, M.throne.rect.z, 8, s); for (const x of [-110, -86.6]) for (const z of [-13.4, 13.4]) dot(m, c, x, z, 1.8 * s, PALE);
  // храм, Дом Мудрости
  { const r = M.cathedral.rect; house(r, '#d8c08e', 0, 2.2); dome(m, c, r.wx(0, -1.5), r.wz(0, -1.5), 9.4, s, '#4f78a8', 16); for (const e of [-1, 1]) dome(m, c, r.wx(e * 9.6, 11), r.wz(e * 9.6, 11), 2.6, s, BLUE, 8); } { const r = M.library.rect; house(r, '#d8c08e', 0, 2); dome(m, c, r.x, r.z, 8, s, '#6fb0a0'); }
  dot(m, c, GONG.x, GONG.z, GONG.R * s, PALE, 1.6); dot(m, c, GONG.x, GONG.z, 1.1 * s, '#e2b64a', 0.9);
  // спиральная башня
  dot(m, c, TOWER.x, TOWER.z, TOWER.R * s, '#d8bd8c', 1.8); c.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU * 3.4, r = TOWER.R * (1 - i / 118), x = m.X(TOWER.x + Math.sin(a) * r), y = m.Y(TOWER.z - Math.cos(a) * r); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.strokeStyle = INK2; c.lineWidth = Math.max(1, 0.5 * s); c.stroke(); dot(m, c, TOWER.x, TOWER.z, 1.5 * s, '#e2b64a', 1);
  // солнечные часы
  { const D = P.dial; dot(m, c, D.x, D.z, 6.8 * s, PALE, 1.4); c.strokeStyle = INK2; c.lineWidth = Math.max(0.8, 0.35 * s); c.beginPath(); for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI; c.moveTo(m.X(D.x + Math.cos(a) * 4.4), m.Y(D.z + Math.sin(a) * 4.4)); c.lineTo(m.X(D.x + Math.cos(a) * 6.2), m.Y(D.z + Math.sin(a) * 6.2)); } c.stroke(); quad(m, c, D.x, D.z, 0, 0.7, 5, '#cda878', 1.2); }
  // крытый базар: череда куполов
  { const r = M.market.rect; house(r, '#d8b98a', 0, 1.8); for (let z = r.z - r.hz + 3; z < r.z + r.hz; z += 6) { const mid = Math.abs(z - BZ.cz) < 4; dome(m, c, 0, mid ? BZ.cz : z, mid ? 4.2 : 2.3, s, mid ? BLUE : '#d9a35e', 8); if (!mid && s > 0.9) for (const e of [-1, 1]) dot(m, c, e * 6, z, 1.1 * s, '#e0c48c', 0.8); } }
  // акведук и колесо
  { const [a, b] = DUCT; line(m, c, [a, b], INK, Math.max(3, 1.7 * s)); line(m, c, [a, b], '#9fc4c2', Math.max(1.4, 0.8 * s)); const { x, z, R } = NORIA; quad(m, c, x, z, 0.1, 0.6, R, '#a87b4c', 1.3); }
  house(M.stable.rect, '#d8b98a', 0, 1.6); { const r = M.stable.rect; quad(m, c, r.wx(0, 1.5), r.wz(0, 1.5), r.r, 6.2, 7, PALE, 1.1); } house(M.bath.rect, '#d8c08e', 0, 1.4); dome(m, c, M.bath.rect.x, M.bath.rect.z, 3.4, s, BLUE, 8); { const r = M.dyers.rect; quad(m, c, r.x, r.z, r.r, r.hx, r.hz, PALE, 1.4); ['#a5402e', '#24478a', '#dd9c30', '#2b9c98', '#7a2a5a', '#5f7a34'].forEach((f, i) => dot(m, c, r.wx(-5 + (i % 3) * 5, -2.4 + Math.floor(i / 3) * 4.6), r.wz(-5 + (i % 3) * 5, -2.4 + Math.floor(i / 3) * 4.6), 1.5 * s, f, 0.9)); }
  dot(m, c, P.ring0.x, P.ring0.z, Math.max(2.2, 2.6 * s), '#8fb0b0', 1.3); quad(m, c, P.paradise.x, P.paradise.z, 0, P.paradise.hx, P.paradise.hz, '#c6cd96', 1.2); line(m, c, [[P.paradise.x - P.paradise.hx, P.paradise.z], [P.paradise.x + P.paradise.hx, P.paradise.z]], '#7fb0ae', Math.max(1.2, 0.7 * s)); line(m, c, [[P.paradise.x, P.paradise.z - P.paradise.hz], [P.paradise.x, P.paradise.z + P.paradise.hz]], '#7fb0ae', Math.max(1.2, 0.7 * s));
  // пальмы россыпью
  if (s > 0.8) for (const t of P.trees) if (t.name === 'palm') { const x = m.X(t.x), y = m.Y(t.z), r = Math.max(1.6, 1.1 * s); c.strokeStyle = '#5f7a3a'; c.lineWidth = Math.max(0.8, 0.4 * s); c.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.stroke(); }
  void WALL; void pol;
}
