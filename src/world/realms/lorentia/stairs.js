import { RNG } from '../../../core/rng.js';
import { Rect, lerp } from '../../../core/math.js';
import { tint } from '../../city/kit.js';
import { LOR } from '../lands.js';
import { spot, sea, at, RAD, ST, PALE, WHITE, DARK, ash, rub, flag, iron, wood, beam, mar, balustrade, post, urn, planter, lion, dolphin, creeper, wallLamp, wallFountain, mosaicPanel, thing, bollard } from './stone.js';
import { MOLE, PIER, PIERS } from './const.js';

// Лестницы, парадный всход к бельведеру, кладка вокруг дворца, пирсы и молы Порто-Мираля.

const HW = 2.4, FW = 4.3; // половина марша и внешний край боковой стены
/** Узор изразцов на подступенках: дельфинья — волны синего, львиная — солнечная. */
const TILES = { '-13.5': ['#2f6f8f', '#e6dfcd', '#4f9aa8', '#e6dfcd', '#2a5878'], '13.5': ['#c98a2e', '#e8dcc0', '#b5552f', '#e8dcc0', '#d9a94a'], '-36': ['#5d7f70', '#e2d8c0'], 36: ['#8f4f6c', '#e6d9c6'], '-57': null, 57: null };

export function stairs(env) {
  const r = new RNG('лестницы' + env.plan.geo.seedStr); for (const G of env.plan.site.grades) if (G.steps) flight(env, r, G);
}
function flight(env, r, G) {
  const { a, k } = G, m = LOR.M[k], y0 = LOR.Y[k], y1 = LOR.Y[k + 1], Z = 12.4, main = Math.abs(a) < 20, tiles = TILES[a], [x, z] = at(m, a), rise = y1 - y0, n = Math.round(rise / 0.162), run = Z * 2 / n, dy = rise / n, up = 0.1;
  spot(env, x, 0, z, sea(a), (q) => {
    const g = q.base, N = q.near, line = (zz) => y0 + (Z - zz) / (2 * Z) * rise;
    for (let i = 0; i < n; i++) {
      const s = i % 13 === 12, z0 = Z - i * run, z1 = z0 - run, y = y0 + dy * (i + 1) + up, yb = y - dy - (i ? 0 : 0.4); flag(g, i % 2 ? 1.05 : 1.1); g.quad([-HW, y, z0], [HW, y, z0], [HW, y, z1], [-HW, y, z1]); // проступь
      if (tiles && (main || i % 3 === 0)) { g.mat('mosaic', tiles[main ? (i + (i / 13 | 0)) % tiles.length : (i / 3 | 0) % tiles.length]); g.quad([-HW + 0.35, yb, z0], [HW - 0.35, yb, z0], [HW - 0.35, y - 0.03, z0], [-HW + 0.35, y - 0.03, z0]); ash(g, 1.02); for (const [p, w] of [[-HW, -HW + 0.35], [HW - 0.35, HW]]) g.quad([p, yb, z0], [w, yb, z0], [w, y, z0], [p, y, z0]); } else { ash(g, s ? 1 : 0.88); g.quad([-HW, yb, z0], [HW, yb, z0], [HW, y, z0], [-HW, y, z0]); }
    }
    ash(g, 1); g.quad([HW, y1 - 0.4, -Z], [-HW, y1 - 0.4, -Z], [-HW, y1 + up, -Z], [HW, y1 + up, -Z]); q.ramp(-HW, -Z, HW, Z, y1 + up - 0.02, y0 + up); q.box(-HW, -Z, HW, Z, y0 - 1.5, y0 - 0.5);
    for (const e of [-1, 1]) flank(q, r, e, k, { y0, y1, Z, line, main, a });
  });
}
/** Боковая стена марша: внизу уступы с горшками, вверху подпорная стена с балюстрадой. */
function flank(q, r, e, k, { y0, y1, Z, line, main, a }) {
  const g = q.base, N = q.near, X = (u) => (e > 0 ? [HW + u[0], HW + u[1]] : [-HW - u[1], -HW - u[0]]), [xa, xb] = X([0, FW - HW]), xm = (xa + xb) / 2, zp = 3.15, low = (zz) => Math.min(q.ground(e * (FW + 0.5), zz), q.ground(e * (FW + 0.1), zz), line(zz)) - 0.9, inner = e > 0 ? 'x' : 'X';
  const T = 4; for (let i = 0; i < T; i++) { // уступы
    const z0 = lerp(Z + 0.2, zp + 0.9, i / T), z1 = lerp(Z + 0.2, zp + 0.9, (i + 1) / T), y = line(z1) + 0.62, lo = Math.min(low(z0), low(z1)); rub(g, 1); g.box(xa, lo, z1, xb, y - 0.12, z0, 'yYz'); ash(g, 1.1); g.box(xa - 0.04, y - 0.12, z1 - 0.02, xb + 0.04, y, z0 + 0.05, 'z'); q.box(xa, z1, xb, z0, lo, y, { floor: true });
    const zm = (z0 + z1) / 2; if (i % 2 === 0) { g.push().move(xm + e * 0.2, y, zm); planter(g, N, r, r.int(0, 2), 1.1); g.pop(); q.cyl(xm + e * 0.2, zm, 0.36, y, y + 0.6); } else if (r.chance(0.6)) q.sit(xm - e * 0.45, y, zm, -e * Math.PI / 2, 'Сесть на парапет');
  }
  // пилон у подпорной стены
  const yp = y1 + 0.16, z0 = zp + 0.9, z1 = zp - 1.0, lo = low(z0) - 0.3; ash(g, 1); g.box(xa - 0.06, lo, z1, xb + 0.2 * (e > 0 ? 1 : 0) - (e > 0 ? 0 : 0), yp + 0.9, z0, 'yY'); if (e < 0) g.box(xa - 0.2, lo, z1, xa, yp + 0.9, z0, 'yYX'); ash(g, 1.12); g.box(xa - 0.16, yp + 0.9, z1 - 0.1, xb + 0.16, yp + 1.12, z0 + 0.1); g.box(xa - 0.12, yp - 0.5, z1 + 0.02, xb + 0.12, yp - 0.3, z0 + 0.06); q.box(xa - 0.1, z1, xb + 0.1, z0, lo, yp + 1.12);
  g.push().move(xm, yp + 1.12, (z0 + z1) / 2); if (main) { ash(g, 1.05, 1, PALE); g.boxc(0, 0, 0, 1.0, 0.22, 1.3, 'y'); g.push().move(0, 0.22, 0); g.scale(1.12); (a < 0 ? dolphin : lion)(g, WHITE); g.pop(); } else { g.scale(1.7); urn(g, N, r); } g.pop();
  mosaicPanel(g, N, r, xm, yp - 1.25, z0 + 0.01, 0.5, 0.42, main ? (a < 0 ? 0 : 2) : 1); wallLamp(q, xm - e * 0.62, yp - 2.35, z0 + 0.32); iron(N); N.beam([xm - e * 0.62, yp - 1.9, z0], [xm - e * 0.62, yp - 1.9, z0 + 0.34], 0.04, 0.04);
  // верхняя половина: стена с балюстрадой
  const zt = -Z - 0.3, l2 = Math.min(line(z1), y0 + 2) - 1.5; rub(g, 1); { const x = e > 0 ? HW : -HW, s = 6; for (let i = 0; i < s; i++) { const c = lerp(z1, zt, i / s), d = lerp(z1, zt, (i + 1) / s), A = [x, line(c) - 0.4, c], B = [x, line(Math.max(d, -Z)) - 0.4, d], C = [x, yp - 0.12, d], D = [x, yp - 0.12, c]; g.poly(e > 0 ? [B, A, D, C].reverse().reverse() : [A, B, C, D]); } }
  ash(g, 1.1); g.box(xa - 0.04, yp - 0.12, zt, xb + 0.3, yp + 0.012, z1, 'yZ'); if (e < 0) g.box(xa - 0.3, yp - 0.12, zt, xa, yp + 0.012, z1, 'yZX'); q.box(xa, zt, xb, z1, l2, yp, { floor: true }); void inner;
  { const c = Math.cos(q.ry), n = Math.sin(q.ry); void c; void n; const L = z1 - zt; for (const G of q.all) G.push().move(e * (HW + 0.15), 0, (z1 + zt) / 2).rotY(Math.PI / 2); balustrade({ ...q, box: () => 0 }, -L / 2, L / 2 - 0.4, yp, 0, {}); for (const G of q.all) G.pop(); q.box(e > 0 ? HW : -HW - 0.32, zt, e > 0 ? HW + 0.32 : -HW, z1, yp - 0.05, yp + 0.98); }
  post(q, e * (HW + 0.16), yp, zt + 0.2, 'urn', { r });
}

// ---------- кладка вокруг дворца ----------
/** Дворец врезан в склон: с трёх сторон его двор держит стена с глухими арками. */
export function palaceEarth(env) {
  const Y = LOR.Y[1] + 0.16, lo = 3.0, r = new RNG('двор' + env.plan.geo.seedStr);
  const run = (x, z, ry, L, T, o = {}) => spot(env, x, 0, z, ry, (q) => { // лицо стены +Z, длина L вдоль X, толщина T
    const g = q.base, N = q.near, n = Math.max(1, Math.round(L / 4.4)), w = L / n; rub(g, 1.02); g.quad([-L / 2, lo, 0], [L / 2, lo, 0], [L / 2, Y - 0.5, 0], [-L / 2, Y - 0.5, 0], 0.7, 0.7, 1, 1); ash(g, 0.92); g.box(-L / 2, lo, 0, L / 2, 4.75, 0.14, 'xXyz');
    for (let i = 0; i <= n; i++) { const u = -L / 2 + i * w; ash(g, 1.06); g.box(u - 0.3, lo, 0, u + 0.3, Y - 0.6, 0.24, 'yYz'); ash(g, 1.14); g.box(u - 0.38, Y - 0.86, 0, u + 0.38, Y - 0.6, 0.32, 'z'); if (i < n && !o.bare) { const c = u + w / 2, R = w / 2 - 0.62, cy = 7.1; ash(g, 1.1); for (let j = 0; j < 8; j++) { const a = Math.PI * j / 8, b = Math.PI * (j + 1) / 8, p = (t, q2) => [c + Math.cos(t) * q2, cy + Math.sin(t) * q2, 0.09]; g.poly([p(a, R), p(a, R + 0.28), p(b, R + 0.28), p(b, R)]); } for (const e of [-1, 1]) g.box(e > 0 ? c + R : c - R - 0.28, 4.75, 0, e > 0 ? c + R + 0.28 : c - R, cy, 0.09, 'yYz'); creeper(q, c - R * 0.8, c + R * 0.8, 4.6, 7.4, 0.02, r, i % 2 ? ['#b83a78', '#d0508c'] : ['#f2ead8', '#e8d9a0']); } }
    ash(g, 1.12); g.quad([-L / 2, Y - 0.5, 0], [L / 2, Y - 0.5, 0], [L / 2, Y - 0.32, 0.26], [-L / 2, Y - 0.32, 0.26]); g.quad([-L / 2, Y - 0.32, 0.26], [L / 2, Y - 0.32, 0.26], [L / 2, Y, 0.26], [-L / 2, Y, 0.26]); flag(g, 1.02); g.quad([-L / 2, Y, 0.26], [L / 2, Y, 0.26], [L / 2, Y, -T], [-L / 2, Y, -T]); ash(g, 1); g.quad([L / 2, Y - 1.4, -T], [-L / 2, Y - 1.4, -T], [-L / 2, Y, -T], [L / 2, Y, -T]);
    balustrade(q, -L / 2 + (o.c0 || 0), L / 2 - (o.c1 || 0), Y, 0.06); const k = Math.round(L / 4.4); for (let i = 1; i < k; i++) post(q, -L / 2 + i * L / k, Y, 0.06, i % 2 ? 'ball' : 'urn', { r }); q.box(-L / 2, -T, L / 2, 0.02, lo - 1, Y, { floor: true }); void N;
  });
  // северная и южная стороны, задняя
  run(44.2, -20.9, 0, 37.4, 3.4); run(44.2, 20.9, Math.PI, 37.4, 3.4); run(60.7, 0, -Math.PI / 2, 41.8, 3.5);
  for (const e of [-1, 1]) { for (const [x, z] of [[62.2, 22.6]]) spot(env, x, 0, e * z, 0, (q) => { flag(q.base, 1.02); q.base.quad([-1.6, Y, 1.8], [2.0, Y, 1.8], [2.0, Y, -1.8], [-1.6, Y, -1.8]); q.box(-1.6, -1.8, 2.0, 1.8, 3, Y, { floor: true }); }); spot(env, 60.6, 0, e * 20.96, 0, (q) => post(q, 0, Y, 0, 'urn', { r, w: 0.3 }));
    // столб у площади со львом или дельфином
    spot(env, 26.4, 0, e * 22.5, -Math.PI / 2, (q) => { const g = q.base; ash(g, 0.96); g.box(-1.75, 2, -1.3, 1.75, Y + 0.7, 1.3, 'yY'); ash(g, 1.12); g.box(-1.88, Y + 0.7, -1.42, 1.88, Y + 0.95, 1.42); g.box(-1.84, 3.4, -1.36, 1.84, 3.62, 1.38); g.box(-1.84, Y - 0.5, -1.36, 1.84, Y - 0.3, 1.38); q.box(-1.8, -1.35, 1.8, 1.35, 2, Y + 0.95); mosaicPanel(g, q.near, r, 0, 6.2, 1.31, 0.9, 1.3, e < 0 ? 0 : 2); g.push().move(0, Y + 0.95, 0); ash(g, 1.04, 1, PALE); g.boxc(0, 0, 0, 1.3, 0.3, 1.7, 'y'); g.move(0, 0.3, 0).scale(1.5); (e < 0 ? dolphin : lion)(g, WHITE); g.pop(); }); }
}

// ---------- парадный всход ----------
/** Двойная лестница от площади Розы Ветров к бельведеру, под площадкой — грот с морским богом. */
export function parade(env) {
  const { x: X, z0, z1, y0, y1 } = env.plan.parade, r = new RNG('всход' + env.plan.geo.seedStr), top = LOR.Y[3] + 0.16, wx = 110.2, hw = 1.7, H = y1 - y0;
  // стена за лестницей: лицом к западу; местная +X — к югу
  spot(env, wx, 0, 0, -Math.PI / 2, (q) => {
    const g = q.base, lo = LOR.Y[2] - 0.8, W = 18.9; rub(g, 1); g.quad([-W, lo, 0], [W, lo, 0], [W, top - 0.6, 0], [-W, top - 0.6, 0], 0.7, 0.7, 1, 1); ash(g, 0.86); g.box(-W, lo, 0, W, lo + 1.5, 0.12, 'xXyz'); for (const s of [-1, 1]) for (const u of [18.4, 13.6, 8.6, 3.4]) { ash(g, 1.04); g.box(s * u - 0.34, lo, 0, s * u + 0.34, top - 0.66, 0.24, 'yYz'); }
    ash(g, 0.7); g.quad([-W, top - 0.62, 0], [W, top - 0.62, 0], [W, top - 0.42, 0.3], [-W, top - 0.42, 0.3]); ash(g, 1.12); g.quad([-W, top - 0.42, 0.3], [W, top - 0.42, 0.3], [W, top, 0.3], [-W, top, 0.3]); flag(g, 1.02); g.quad([-W, top, 0.3], [W, top, 0.3], [W, top, -4.6], [-W, top, -4.6]); ash(g, 1); g.quad([W, top - 0.6, -4.6], [-W, top - 0.6, -4.6], [-W, top, -4.6], [W, top, -4.6]); q.box(-W, -4.6, W, 0.02, lo, top, { floor: true });
    for (const s of [-1, 1]) { const a = s > 0 ? 2.75 : -W, b = s > 0 ? W : -2.75; balustrade(q, a + 0.2, b - 0.2, top, 0.09); for (const u of [18.4, 13.6, 8.6, 3.0]) post(q, s * u, top, 0.09, u < 4 || u > 18 ? 'urn' : 'ball', { r }); }
  });
  // марши: ступени, боковые стены, перила
  const n = Math.round(H / 0.17), dz = (z0 - z1) / n, dy = H / n, x0 = X - hw - 0.05, x1 = wx;
  for (const e of [-1, 1]) spot(env, X, 0, e * (z0 + z1) / 2, e > 0 ? 0 : Math.PI, (q) => { // местная +Z — вниз по маршу, прочь от середины
    const g = q.base, N = q.near, Lh = (z0 - z1) / 2, wl = e > 0 ? x0 - X : X - x1, wr = e > 0 ? x1 - X : X - x0; for (let i = 0; i < n; i++) { const zz = Lh - i * dz, y = y0 + dy * (i + 1); mar(g, i % 2 ? 0.95 : 1, 1); g.quad([wl, y, zz], [wr, y, zz], [wr, y, zz - dz], [wl, y, zz - dz]); g.mat('mosaic', ['#2f6f8f', '#e6dfcd', '#c98a2e'][i % 3]); g.quad([wl, y - dy - (i ? 0 : 0.4), zz], [wr, y - dy - (i ? 0 : 0.4), zz], [wr, y - 0.03, zz], [wl, y - 0.03, zz]); mar(N, 1.04); N.box(wl, y - 0.035, zz - 0.02, wr, y + 0.004, zz + 0.035, 'z'); }
    q.ramp(wl, -Lh, wr, Lh, y1 - 0.02, y0 + 0.03); // под маршем — стена с нишами
    const xo = e > 0 ? wl : wr, s = e > 0 ? -1 : 1, lo = LOR.Y[2] - 0.7, P = (zz, y) => [xo, y, zz], yy = (zz) => y0 + (Lh - zz) / (2 * Lh) * H; rub(g, 1.02); for (let i = 0; i < 6; i++) { const a = lerp(Lh, -Lh, i / 6), b = lerp(Lh, -Lh, (i + 1) / 6), p = [P(a, lo), P(b, lo), P(b, yy(b) - 0.1), P(a, yy(a) - 0.1)]; g.poly(s > 0 ? p : p.reverse(), s > 0 ? [0.75, 0.75, 1, 1] : [1, 1, 0.75, 0.75]); } q.box(s > 0 ? xo - 0.4 : xo, -Lh, s > 0 ? xo : xo + 0.4, Lh, lo, y0 + 1.2);
    // наклонный парапет с мраморными перилами
    mar(g, 1.02); const w = 0.17, xa = xo - w * (s < 0 ? 0 : 2) , xb = xa + 2 * w; for (let i = 0; i < 6; i++) { const a = lerp(Lh, -Lh, i / 6), b = lerp(Lh, -Lh, (i + 1) / 6); mar(g, 1.04); const t = 0.92; g.quad([xa, yy(a) + t, a], [xb, yy(a) + t, a], [xb, yy(b) + t, b], [xa, yy(b) + t, b]); for (const [xx, f] of [[xa, -1], [xb, 1]]) { const p = [[xx, yy(a) + t - 0.16, a], [xx, yy(b) + t - 0.16, b], [xx, yy(b) + t, b], [xx, yy(a) + t, a]]; g.poly(f > 0 ? p : p.reverse()); const k = [[xx, yy(a) - 0.12, a], [xx, yy(b) - 0.12, b], [xx, yy(b) + 0.1, b], [xx, yy(a) + 0.1, a]]; g.poly(f > 0 ? k : k.reverse()); } for (let j = 0; j < 7; j++) { const zz = lerp(a, b, (j + 0.5) / 7), y = yy(zz) + 0.05; mar(N, 0.98); N.cyl((xa + xb) / 2, y, zz, 0.075, 0.045, 0.25, 6, { smooth: true, top: false }); N.cyl((xa + xb) / 2, y + 0.25, zz, 0.045, 0.07, 0.5, 6, { smooth: true, top: false }); } mar(q.far, 0.66); for (const f of [0, 1]) { const xx = (xa + xb) / 2, p = [[xx, yy(a) + 0.1, a], [xx, yy(b) + 0.1, b], [xx, yy(b) + 0.76, b], [xx, yy(a) + 0.76, a]]; q.far.poly(f ? p : p.reverse()); } }
    for (let i = 0; i < 12; i++) { const a = lerp(Lh, -Lh, i / 12), b = lerp(Lh, -Lh, (i + 1) / 12); q.box(xa - 0.02, b, xb + 0.02, a, yy(a) - 0.3, yy(b) + 0.95); }
    for (const [zz, y] of [[Lh + 0.12, y0]]) { mar(g, 1); g.box(xa - 0.12, y - 0.6, zz - 0.3, xb + 0.12, y + 1.12, zz + 0.3, 'y'); mar(g, 1.08); g.box(xa - 0.2, y + 1.12, zz - 0.38, xb + 0.2, y + 1.26, zz + 0.38); q.box(xa - 0.15, zz - 0.3, xb + 0.15, zz + 0.35, y - 0.5, y + 1.3); g.push().move((xa + xb) / 2, y + 1.26, zz); g.rotY(0); (e < 0 ? dolphin : lion)(g.scale(0.8), WHITE); g.pop(); }
  });
  // площадка и грот под ней
  spot(env, X, 0, 0, -Math.PI / 2, (q) => { // +Z — к западу
    const g = q.base, zf = X - x0, zb = X - wx, w = z1, lo = LOR.Y[2] - 0.6, base = LOR.Y[2] + 0.1; mar(g, 1.02); g.quad([-w, y1, zf], [w, y1, zf], [w, y1, zb - 0.3], [-w, y1, zb - 0.3]); q.box(-w, zb - 0.4, w, zf, y1 - 0.8, y1, { floor: true });
    const aw = 3.3, ah = 4.9, cy = base + ah - aw / 2, arc = (R, t) => [Math.cos(t) * R, cy + Math.sin(t) * R]; mar(g, 0.96); for (const s of [-1, 1]) { g.quad([s > 0 ? aw / 2 : -w, lo, zf], [s > 0 ? w : -aw / 2, lo, zf], [s > 0 ? w : -aw / 2, cy, zf], [s > 0 ? aw / 2 : -w, cy, zf], 0.8, 0.8, 1, 1); q.box(s > 0 ? aw / 2 : -w, zb, s > 0 ? w : -aw / 2, zf, lo, y1 - 0.8); } for (let j = 0; j < 10; j++) { const t0 = Math.PI * j / 10, t1 = Math.PI * (j + 1) / 10, p = arc(aw / 2, t0), s = arc(aw / 2, t1), tp = y1 - 0.5, X0 = Math.abs(p[0]) > aw / 2 - 0.001 ? Math.sign(p[0]) * w : p[0], X1 = Math.abs(s[0]) > aw / 2 - 0.001 ? Math.sign(s[0]) * w : s[0]; g.poly([[s[0], s[1], zf], [p[0], p[1], zf], [X0, j ? tp : cy, zf], [X0, tp, zf], [X1, tp, zf], ...(j === 9 ? [[X1, cy, zf]] : [])]); mar(g, 0.8, 0.75); g.quad([s[0], s[1], zb], [p[0], p[1], zb], [p[0], p[1], zf], [s[0], s[1], zf], 0.5, 0.5, 1, 1); mar(g, 0.96); }
    mar(g, 1.1); g.box(-w - 0.02, y1 - 0.5, zf - 0.05, w + 0.02, y1 - 0.02, zf + 0.12, 'z'); g.mat('mosaic', '#3f8f94', { ao: 0.7 }); const bp = [[-aw / 2, base], [aw / 2, base]]; for (let j = 0; j <= 10; j++) bp.push(arc(aw / 2, Math.PI * j / 10)); g.poly(bp.map(([a, b]) => [a, b, zb + 0.06])); ash(g, 0.7, 0.7); for (const s of [-1, 1]) { const p = [[s * aw / 2, base, zf], [s * aw / 2, base, zb], [s * aw / 2, cy, zb], [s * aw / 2, cy, zf]]; g.poly(s > 0 ? p : p.reverse(), [1, 0.5, 0.5, 1]); }
    wallFountain(q, base, -zb - 0.06, aw, r, { out: zf - 0.7 }); balustrade(q, -w + 0.1, w - 0.1, y1, zf - 0.17, { mar: true, c: WHITE }); for (const s of [-1, 1]) post(q, s * w, y1, zf - 0.17, 'ball', { c: WHITE });
  });
}

// ---------- пирсы ----------
export function piers(env) {
  const r = new RNG('пирсы' + env.plan.geo.seedStr); PIERS.forEach(([deg, L, hw], i) => {
    const [x, z] = at(-2.9, deg); spot(env, x, 0, z, sea(deg), (q) => { // +Z — в море
      const g = q.base, N = q.near, Z1 = L - 2.9, n = Math.round((Z1 + 0.4) / 0.32); for (let k = 0; k < n; k++) { const a = -0.4 + k * (Z1 + 0.4) / n; wood(g, tint('#9a8566', 0.86 + (r.next() * 0.26)), { u: r.next() * 9 }); const j = r.range(-0.07, 0.07); g.quad([-hw + j, PIER, a + (Z1 + 0.4) / n - 0.012], [hw + j, PIER, a + (Z1 + 0.4) / n - 0.012], [hw + j, PIER, a + 0.012], [-hw + j, PIER, a + 0.012]); } g.mat('plain', '#241d16', { ao: 0.5 }); g.quad([-hw, PIER - 0.04, Z1], [hw, PIER - 0.04, Z1], [hw, PIER - 0.04, -0.4], [-hw, PIER - 0.04, -0.4]);
      beam(g, '#6a5641'); for (const e of [-1, 1]) g.box(e * (hw - 0.12) - 0.12, PIER - 0.34, -0.4, e * (hw - 0.12) + 0.12, PIER - 0.02, Z1, ''); g.box(-hw, PIER - 0.3, Z1 - 0.18, hw, PIER - 0.02, Z1); const P = Math.round(Z1 / 3.4); for (let k = 0; k <= P; k++) { const zz = lerp(0.6, Z1 - 0.25, k / P); beam(g, '#66533e'); g.box(-hw - 0.05, PIER - 0.58, zz - 0.12, hw + 0.05, PIER - 0.34, zz + 0.12); for (const e of [-1, 1]) { const tall = k % 2 === 0 || k === P; beam(g, '#5d4b38'); g.cyl(e * (hw + 0.08), -7.6, zz, 0.17, 0.15, 7.6 + PIER + (tall ? 0.95 : -0.2), 7, { smooth: true }); g.mat('plain', '#4a5638'); g.cyl(e * (hw + 0.08), -1.6, zz, 0.185, 0.18, 2.0, 7, { smooth: true, top: false }); q.cyl(e * (hw + 0.08), zz, 0.17, -7.6, PIER + (tall ? 0.95 : 0)); if (tall && r.chance(0.6)) { N.mat('thatch', '#b59d6c'); for (let j = 0; j < 3; j++) { N.push().move(e * (hw + 0.08), PIER + 0.3 + j * 0.06, zz); N.hoop(0.19, 0.055, 0.055, 9); N.pop(); } } } if (k < P) { beam(N, '#66533e'); const zn = lerp(0.6, Z1 - 0.25, (k + 1) / P); for (const e of [-1, 1]) N.beam([e * (hw + 0.02), 0.5, zz], [e * (hw + 0.02), PIER - 0.4, zn], 0.09, 0.14); } }
      q.box(-hw, -0.5, hw, Z1, PIER - 0.4, PIER, { floor: true }); ash(g, 1.02); g.box(-hw, PIER - 0.6, -0.5, hw, PIER + 0.19, 0.02, 'yz'); q.box(-hw, -0.5, hw, 0.02, PIER - 0.6, PIER + 0.19, { floor: true }); // ступенька к набережной
      beam(N, '#6a5641'); for (const e of [-0.24, 0.24]) N.beam([hw + 0.12, -1.6, Z1 - 2.1 + e], [hw + 0.12, PIER + 0.7, Z1 - 2.1 + e], 0.07, 0.07); for (let k = 0; k < 13; k++) N.beam([hw + 0.12, -1.3 + k * 0.3, Z1 - 2.36], [hw + 0.12, -1.3 + k * 0.3, Z1 - 1.84], 0.045, 0.045); q.ramp(hw - 0.02, Z1 - 2.5, hw + 0.75, Z1 - 1.7, PIER - 0.1, PIER - 0.1, { ladder: true }).off = true;
      for (let k = 0; k < (i < 2 ? 5 : 3); k++) { const zz = r.range(4, Z1 - 3), e = r.sign(); if (Math.abs(zz - (Z1 - 2.1)) < 1.4 && e > 0) continue; N.push().move(e * (hw - 0.5), PIER, zz).rotY(r.range(0, 6)); thing(N, r, r.pick(['barrel', 'crate', 'coil', 'net', 'fishbox'])); N.pop(); q.cyl(e * (hw - 0.5), zz, 0.34, PIER, PIER + 0.7); }
    });
  });
}

// ---------- молы ----------
export function moles(env) {
  const r = new RNG('молы' + env.plan.geo.seedStr), Y = MOLE.y; for (const e of [1, -1]) {
    const S = MOLE.s.map(([x, z]) => [x, z * e]); for (let i = 1; i < S.length; i++) {
      const [ax, az] = S[i - 1], [bx, bz] = S[i], L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az); spot(env, (ax + bx) / 2, 0, (az + bz) / 2, ry, (q) => { // +Z — вдоль мола к голове, море снаружи: сторона out
        const g = q.base, N = q.near, h = L / 2 + 0.35, w = MOLE.hw, out = e > 0 ? 1 : -1, sd = (x) => x * out; flag(g, 0.98); g.quad([-w, Y, h], [w, Y, h], [w, Y, -h], [-w, Y, -h]); const face = (s, c) => { const x = s * w, p = (y, z, b = 0) => [x + s * b, y, z], Q = (y0, y1, b0, b1, ...k) => { ash(g, ...k); const v = s > 0 ? [p(y0, h, b0), p(y0, -h, b0), p(y1, -h, b1), p(y1, h, b1)] : [p(y0, -h, b0), p(y0, h, b0), p(y1, h, b1), p(y1, -h, b1)]; g.poly(v); }; Q(-7.8, 0.5, 0.9, 0.12, 0.55, 0.8, '#98986f'); Q(0.5, Y - 0.3, 0.12, 0.0, 0.92); Q(Y - 0.3, Y, 0.1, 0.1, 1.12); void c; }; face(1); face(-1);
        // волнолом со стороны моря: парапет и глыбы
        const px = sd(w - 0.32), last = i === S.length - 1; let he = h; if (last) { const dx = MOLE.tip[0] - q.x, dz = MOLE.tip[1] * e - q.z, u = dx * Math.cos(ry) - dz * Math.sin(ry), v = dx * Math.sin(ry) + dz * Math.cos(ry); he = v - Math.sqrt(Math.max(0, 6.45 ** 2 - (px - u) ** 2)); } /* у башни парапет кончается: по голове мола ходят кругом */
        rub(g, 1); g.box(px - 0.3, Y, -h, px + 0.3, Y + 0.86, he, last ? 'yYz' : 'yYzZ'); ash(g, 1.12); g.box(px - 0.38, Y + 0.86, -h, px + 0.38, Y + 1.02, he, last ? 'z' : 'zZ'); q.box(px - 0.36, -h, px + 0.36, he, Y - 0.1, Y + 1.02); q.box(-w, -h, w, h, -7.8, Y, { floor: true });
        for (let k = 0; k < Math.round(L * 0.95); k++) { const s = r.range(0.7, 1.7), zz = r.range(-h, h), d = r.range(0.2, 4.2); const c = mixs(r), B = [sd(w + 0.5 + d), 0.55 - d * 0.62 + r.range(-0.4, 0.4), zz, s, s * r.range(0.65, 0.95), s * r.range(0.8, 1.2)]; N.mat('rock', c); N.blob(...B, 1, 0.2, r, { flat: true }); q.far.mat('rock', c); q.far.blob(...B, 0, 0.12, r, { flat: true }); } q.box(sd(w), -h, sd(w + 2.4), h, -7.8, 0.3); q.box(sd(w + 2.4), -h, sd(w + 4.4), h, -7.8, -0.9);
        if (i % 2) { N.push().move(sd(-w + 0.35), Y, 0); bollard(N, r); N.pop(); q.cyl(sd(-w + 0.35), 0, 0.2, Y, Y + 0.62); } if (r.chance(0.55)) { const zz = r.range(-h * 0.6, h * 0.6); N.push().move(sd(w - 1.0), Y, zz).rotY(r.range(0, 6)); thing(N, r, r.pick(['net', 'coil', 'fishbox', 'crate'])); N.pop(); q.cyl(sd(w - 1.0), zz, 0.34, Y, Y + 0.6); }
      });
    }
  }
}
const mixs = (r) => tint('#a39a86', r.range(0.72, 1.08));
void Rect; void RAD; void DARK; void ST;
