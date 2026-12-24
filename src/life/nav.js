import { Body } from '../game/body.js';
import { Rect, clamp, angDiff } from '../core/math.js';

// Сеть путей города: осевые линии улиц, площади-сетки, подходы к дверям и местам.
// Поиск — A*, маршруты запоминаются. Внутри построенных комнат путь ищется по клеткам пола.

const CELL = 6;
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
/** Двоичная куча пар [вес, узел]. */
const hpush = (H, f, n) => { let i = H.length; H.push([f, n]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; const t = H[p]; H[p] = H[i]; H[i] = t; i = p; } };
const hpop = (H) => { const t = H[0], e = H.pop(); if (H.length) { H[0] = e; let i = 0; for (;;) { let l = i * 2 + 1; if (l >= H.length) break; if (l + 1 < H.length && H[l + 1][0] < H[l][0]) l++; if (H[i][0] <= H[l][0]) break; const q = H[l]; H[l] = H[i]; H[i] = q; i = l; } } return t; };

/** Готовый маршрут: точки, ширина полосы и длина дуги. */
export class Route {
  constructor(P, nav) {
    const n = P.length; this.n = n; this.nav = nav; this.lo = this.hi = null; this.a = this.b = 0; this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n); this.w = new Float32Array(n); this.l = new Float32Array(n); let L = 0;
    for (let i = 0; i < n; i++) { const p = P[i]; this.x[i] = p[0]; this.y[i] = p[1]; this.z[i] = p[2]; this.w[i] = p[3] || 0; if (i) L += Math.hypot(p[0] - P[i - 1][0], p[2] - P[i - 1][2]); this.l[i] = L; } this.len = L; this.i = 1;
  }
  /** Точка на расстоянии s: пишет в out x, y, z, w. */
  at(s, out) {
    s = clamp(s, 0, this.len); const l = this.l; let i = this.i; if (i >= this.n) i = this.n - 1; if (i < 1) { out.x = this.x[0]; out.y = this.y[0]; out.z = this.z[0]; out.w = this.w[0]; return out; }
    while (i > 1 && l[i - 1] > s) i--; while (i < this.n - 1 && l[i] < s) i++; this.i = i; const t = (s - l[i - 1]) / (l[i] - l[i - 1] || 1), a = i - 1;
    out.x = this.x[a] + (this.x[i] - this.x[a]) * t; out.y = this.y[a] + (this.y[i] - this.y[a]) * t; out.z = this.z[a] + (this.z[i] - this.z[a]) * t; out.w = this.w[a] + (this.w[i] - this.w[a]) * t; return out;
  }
  /** Отступ от линии вправо по ходу маршрута: желаемый, но внутри свободного коридора и нулевой у концов. */
  off(q, side) {
    const w = this.w0 ? 0 : this.at(q, O).w, e = Math.min(1, Math.min(q, this.len - q) / 2.6); let o = side * Math.max(0, w - 0.55) * e;
    if (this.lo) { const t = clamp(q / this.ds, 0, this.lo.length - 1.001), i = t | 0, f = t - i, a = this.lo[i] + (this.lo[i + 1] - this.lo[i]) * f, b = this.hi[i] + (this.hi[i + 1] - this.hi[i]) * f; this.a = a; this.b = b; o = o < a ? a : o > b ? b : o; }
    return o * clamp(Math.min(q, this.len - q) / 0.7, 0, 1);
  }
  /** Точка с отступом вправо от направления движения (встречные расходятся) и курс. dir −1 — идти обратно. l и r — сколько места по бокам. */
  walk(s, side, dir, out) {
    if (this.nav && !this.lo) this.nav.corridor(this); side *= dir;
    const q = clamp(dir < 0 ? this.len - s : s, 0, this.len), a = this.at(q - 1.1, A), ax = a.x, az = a.z, b = this.at(q + 1.1, A2); let dx = b.x - ax, dz = b.z - az; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const k = (this.off(q + 0.45, side) - this.off(q - 0.45, side)) / 0.9, o = this.off(q, side); this.at(q, out); out.x -= dz * o; out.z += dx * o; out.yaw = Math.atan2((dx - dz * k) * dir, (dz + dx * k) * dir);
    if (this.lo) { const l = Math.max(0, o - this.a), r = Math.max(0, this.b - o); out.l = dir < 0 ? r : l; out.r = dir < 0 ? l : r; } else out.l = out.r = 9; return out;
  }
}
const A = { x: 0, y: 0, z: 0, w: 0 }, A2 = { x: 0, y: 0, z: 0, w: 0 }, O = { x: 0, y: 0, z: 0, w: 0 };

export class Nav {
  constructor(city) { this.city = city; this.P = city.plan; this.b = new Body(city, null); this.X = []; this.Y = []; this.Z = []; this.W = []; this.E = []; this.cells = new Map(); this.cache = new Map(); this.doorNode = new Map(); this.build(); this.seal(); }
  node(x, z, y, w = 0) { const i = this.X.length; this.X.push(x); this.Y.push(y ?? this.floor(x, z)); this.Z.push(z); this.W.push(w); this.E.push([]); const k = Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); let l = this.cells.get(k); if (!l) this.cells.set(k, l = []); l.push(i); return i; }
  floor(x, z, lim) { const k = this.P.decks?.length ? this.P.deckAt(x, z) : undefined, g = k ?? this.P.gy(x, z); if (k !== undefined) lim = Math.max(lim ?? g, g + 0.3); return this.b.support(x, z, lim === undefined ? g + 0.6 : Math.max(lim, g + 0.05)); }
  nearNodes(x, z, r) { const o = []; for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const l = this.cells.get(i * 4096 + j); if (l) for (const n of l) { const d = Math.hypot(this.X[n] - x, this.Z[n] - z); if (d <= r) o.push([d, n]); } } return o.sort((a, b) => a[0] - b[0]); }
  /** Свободна ли точка для человека, стоящего на высоте y. */
  open(x, y, z, r = 0.3) { for (const P of this.city.ponds) if (P(x, z)) return false; let ok = true; this.city.near(x, z, r, (c) => { if (!ok || c.off || c.t === 1 || c.y1 < y + 0.5 || c.y0 > y + 1.6) return; if ((c.t === 2 ? Math.hypot(c.x - x, c.z - z) - c.r : c.rect.dist(x, z)) < r) ok = false; }); return ok; }
  clear(x0, y0, z0, x1, y1, z1, r = 0.3, cut0 = 0, cut1 = 0) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.32)); for (let i = 0; i <= n; i++) { const t = i / n; if (t * L < cut0 || (1 - t) * L < cut1) continue; if (!this.open(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t, r)) return false; } return true; }
  link(a, b, k = 1) { if (a === b || a < 0 || b < 0) return; if (this.E[a].some((e) => e[0] === b)) return; const d = Math.hypot(this.X[a] - this.X[b], this.Z[a] - this.Z[b]) * k + Math.abs(this.Y[a] - this.Y[b]) * 0.5; this.E[a].push([b, d]); this.E[b].push([a, d]); }
  clearN(a, b, r) { return this.clear(this.X[a], this.Y[a], this.Z[a], this.X[b], this.Y[b], this.Z[b], r); }
  /** Линия улицы или дороги. */
  line(path, hw, step = 3.6) { const ids = []; let y; const n = Math.max(1, Math.round(path.len / step)); for (let i = 0; i <= n; i++) { const q = path.at(path.len * i / n); y = this.floor(q.x, q.z, this.P.gy(q.x, q.z) + 0.3); const id = this.node(q.x, q.z, y, hw); if (i) this.link(ids[i - 1], id); ids.push(id); } return ids; }
  /** Открытая площадка: сетка точек, соединённых с соседями. */
  area(rect, step, pad = 0.6, y0) {
    const nx = Math.max(1, Math.floor((rect.hx - pad) * 2 / step)), nz = Math.max(1, Math.floor((rect.hz - pad) * 2 / step)), id = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = -rect.hx + pad + (rect.hx - pad) * 2 * i / nx, v = -rect.hz + pad + (rect.hz - pad) * 2 * j / nz, x = rect.wx(u, v), z = rect.wz(u, v), y = this.floor(x, z, y0 === undefined ? undefined : y0 + 0.6); const ok = this.open(x, y, z, 0.42) && (y0 === undefined || Math.abs(y - y0) < 0.8); const k = ok ? this.node(x, z, y, 0) : -1; id.push(k); if (k < 0) continue; const w = nx + 1, q = j * w + i; for (const [c, e] of [[i > 0, q - 1], [j > 0, q - w], [i > 0 && j > 0, q - w - 1], [i < nx && j > 0, q - w + 1]]) if (c && id[e] >= 0 && Math.abs(this.Y[id[e]] - y) < 0.8 && this.clearN(k, id[e], 0.34)) this.link(k, id[e], 1.04); }
    const all = id.filter((k) => k >= 0); return all;
  }
  /** Соединить точки с уже существующими рядом (другие улицы, площадки). */
  join(ids, r, max = 2, own) { const S = own || new Set(ids); for (const a of ids) { let n = 0; for (const [d, b] of this.nearNodes(this.X[a], this.Z[a], r)) { if (S.has(b) || d < 0.01) continue; if (Math.abs(this.Y[a] - this.Y[b]) > 1.2 + d * 0.3) continue; if (this.clearN(a, b, 0.3)) { this.link(a, b, 1.02); if (++n >= max) break; } } } }
  /** Точка-место: стоит вплотную к предмету, поэтому последние cut метров не проверяются. */
  spot(x, z, y, cut = 0.7, R = 14) {
    const k = this.node(x, z, y, 0); let n = 0; const L = this.nearNodes(x, z, R).filter(([, b]) => b !== k && !this.leaf.has(b) && (!this.comp || this.comp[b] === this.main)); if (this.comp) this.comp.push(this.main);
    for (const [d, b] of L) { if (Math.abs(this.Y[b] - this.Y[k]) > 1 + d * 0.35) continue; if (this.clear(x, this.Y[k], z, this.X[b], this.Y[b], this.Z[b], 0.26, cut)) { this.link(k, b); if (++n >= 3) break; } } this.leaf.add(k); if (!n && this.comp && !this.dig(k)) this.force(k); return k;
  }
  /** Прямая связь сквозь препятствия: крайний случай, когда прохода нет. */
  force(k) { let q = null; for (const [d, b] of this.nearNodes(this.X[k], this.Z[k], 60)) { if (b === k || this.leaf.has(b) || this.comp[b] !== this.main) continue; const w = d + Math.abs(this.Y[b] - this.Y[k]) * 6; if (!q || w < q[0]) q = [w, b]; } if (q) { this.link(k, q[1], 1.5); this.forced.push(k); } }
  /** Тропинка между препятствиями по мелкой сетке: от узла k до ближайшего места главной сети. */
  dig(k, R = 27) { return this.trail(k, R, 0.6, 0.3) || this.trail(k, Math.min(R, 22), 0.35, 0.25); }
  trail(k, R, S, rad) {
    // сквозь дома не ходим: двери считаются закрытыми
    const DD = this.city.doors.list.filter((d) => !d.inner && Math.hypot(d.cx - this.X[k], d.cz - this.Z[k]) < R + 2).map((d) => [d.cx, d.cz, Math.sin(d.yaw), Math.cos(d.yaw), (d.w || 1) / 2 + 0.2]), shut = (x, z) => { for (const [a, b, s, c, h] of DD) { const u = x - a, v = z - b; if (Math.abs(u * s + v * c) < 0.44 && Math.abs(u * c - v * s) < h) return true; } return false; }, free = (a, b, r, cut) => { if (!this.clear(...a, ...b, r, cut)) return false; const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(L / 0.35), slope = Math.abs(b[1] - a[1]) > 0.8; for (let i = 0; i <= n; i++) { const t = i / n, X = a[0] + (b[0] - a[0]) * t, Y = a[1] + (b[1] - a[1]) * t, Z = a[2] + (b[2] - a[2]) * t; if (shut(X, Z) || (slope && Math.abs(this.floor(X, Z, Y + 0.45) - Y) > 0.5)) return false; /* спуск — только по ступеням, а не напрямик по воздуху */ } return true; };
    const N = Math.ceil(R / S), W = N * 2 + 1, x0 = this.X[k], z0 = this.Z[k], T = []; for (const [, b] of this.nearNodes(x0, z0, R + 6)) if (b !== k && !this.leaf.has(b) && this.comp[b] === this.main) { T.push(b); if (T.length > 23) break; } if (!T.length) return false;
    const G = new Float32Array(W * W).fill(1e9), F = new Int32Array(W * W).fill(-1), H = new Float32Array(W * W), D = new Uint8Array(W * W), heap = [], h = (x, z) => { let m = 1e9; for (const b of T) { const d = Math.hypot(this.X[b] - x, this.Z[b] - z); if (d < m) m = d; } return m; }, s = N * W + N; G[s] = 0; H[s] = this.Y[k]; hpush(heap, h(x0, z0), s); let end = -1, to = -1, n = 0;
    while (heap.length && n++ < 6500) {
      const c = hpop(heap)[1]; if (D[c]) continue; D[c] = 1; const ci = c % W, cj = (c / W) | 0, x = x0 + (ci - N) * S, z = z0 + (cj - N) * S, y = H[c];
      for (const b of T) { const d = Math.hypot(this.X[b] - x, this.Z[b] - z); if (d < Math.max(1.3, this.W[b] * 0.9) && Math.abs(this.Y[b] - y) < 0.9 && (c !== s) && free([x, y, z], [this.X[b], this.Y[b], this.Z[b]], rad, 0)) { end = c; to = b; break; } } if (end >= 0) break;
      for (const [p, q, l] of DIRS) { const i = ci + p, j = cj + q; if (i < 0 || j < 0 || i >= W || j >= W) continue; const m = j * W + i; if (D[m]) continue; const g = G[c] + l * S; if (g >= G[m] - 1e-4) continue; const X = x + p * S, Z = z + q * S, Y = this.floor(X, Z, y + 0.5); if (Math.abs(Y - y) > 0.55 || (Math.hypot(X - x0, Z - z0) > 0.7 && (shut(X, Z) || !this.open(X, Y, Z, rad) || !this.open(X - p * S / 2, (Y + y) / 2, Z - q * S / 2, rad - 0.05)))) continue; G[m] = g; F[m] = c; H[m] = Y; hpush(heap, g + h(X, Z), m); }
    }
    if (end < 0) return false; const P = []; for (let c = end; c >= 0; c = F[c]) P.push([x0 + (c % W - N) * S, H[c], z0 + (((c / W) | 0) - N) * S]); P.reverse(); let i = 0, last = k;
    while (i < P.length - 1) { let j = i + 1; for (let q = Math.min(P.length - 1, i + 24); q > i + 1; q--) if (free(P[i], P[q], rad, i ? 0 : 0.6)) { j = q; break; } const m = this.node(P[j][0], P[j][2], P[j][1], 0); this.comp[m] = this.main; this.link(last, m); last = m; i = j; } this.link(last, to); this.dug++; return true;
  }

  build() {
    const { P, city } = this, g = city.geo; this.leaf = new Set();
    this.st = new Map(); const lines = []; for (const s of P.ways) { const ids = this.line(s.p, s === P.castleRoad ? 2.1 : s.hw, s.hw > 3 ? 3.2 : 3.6); this.st.set(s, ids); lines.push(ids); }
    for (const ids of lines) this.join(ids, 5.2, 2);
    // дороги за стенами
    this.roads = g.gateRoads.map((r) => { const p = r.pts.map((q) => [q[0] - city.ox, q[1] - city.oz]); let L = 0; const cut = [p[0]]; for (let i = 1; i < p.length && L < 620; i++) { L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); cut.push(p[i]); } const o = { p: cut, len: 0, l: [0], at: null }; const ids = []; let y, acc = 0, last = null; for (let i = 0; i < cut.length; i++) { const a = cut[i], b = cut[i + 1]; const n = b ? Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)) : 1; for (let k = 0; k < (b ? n : 1); k++) { const x = b ? a[0] + (b[0] - a[0]) * k / n : a[0], z = b ? a[1] + (b[1] - a[1]) * k / n : a[1]; y = this.floor(x, z, y === undefined ? undefined : y + 0.7); const id = this.node(x, z, y, Math.max(1, r.w - 0.7)); if (last !== null) this.link(last, id); last = id; ids.push(id); } } void o; void acc; return ids; });
    for (const ids of this.roads) this.join(ids.slice(0, 4), 9, 2, new Set(ids)); for (const ids of this.roads) this.join(ids.slice(4), 4, 1, new Set(ids));
    // причал: спуск по лестнице и настил
    if (city.dock) { const D = city.dock, R = D.rect, at = (u, v, y) => this.node(R.wx(u, v), R.wz(u, v), y ?? this.floor(R.wx(u, v), R.wz(u, v)), 0), t = at(0, D.top + 0.7), m = at(0, D.hz - 0.7, D.y); this.link(t, m); this.dock = [m]; for (const u of [-3.2, 0, 3.6]) { const k = at(u, -0.6, D.y); this.link(this.dock[this.dock.length - 1] === m ? m : this.dock[1], k); this.dock.push(k); } const near = this.nearNodes(this.X[t], this.Z[t], 60) .filter(([, b]) => (g.cur ? !this.dock.includes(b) && b !== t : this.roads[3].includes(b))); const go = near.find(([, b]) => this.clearN(t, b, 0.3)) || near[0]; if (go) { let last = t; const n = Math.max(1, Math.round(go[0] / 7)); for (let i = 1; i < n; i++) { const x = this.X[t] + (this.X[go[1]] - this.X[t]) * i / n, z = this.Z[t] + (this.Z[go[1]] - this.Z[t]) * i / n, k = this.node(x, z, undefined, 0); this.link(last, k); last = k; } this.link(last, go[1]); } }
    // тропы с заданной высотой: спиральный ход башни
    this.trails = (city.trails || []).map((T) => { const ids = []; for (const [x, z, y] of T.p) { const k = this.node(x, z, y, T.w || 0); if (ids.length) this.link(ids[ids.length - 1], k); ids.push(k); } if (T.loop) this.link(ids[ids.length - 1], ids[0]); ids.T = T; return ids; });
    // площадь, замковый двор, парк, кладбище
    this.square = this.area(P.square, 2.35, 0.8); this.join(this.square, 4.4, 1);
    for (const q of P.plazas || []) if (q.rect !== P.square && q.rect !== P.court) { const ids = this.area(q.rect, q.step || 2.6, 0.8); this.join(ids, 4.6, 1); if (q.yard) this.yard = ids; else if (q.stroll) (this.walks ||= []).push(ids); }
    const c = P.castle; if (P.court) { this.yard = this.area(P.court, 2.6, 0.8, P.courtY); this.join(this.yard, 5, 1); }
    if (c) { const y0 = this.floor(c.x, c.z + 17, c.y + 1); this.yard = this.area(new Rect(c.x, -111, 21, 8.6, 0), 2.7, 0.8, y0); this.join(this.yard, 5, 1); } if (c) for (const a of this.st.get(P.castleRoad).slice(-3)) for (const [d, b] of this.nearNodes(this.X[a], this.Z[a], 13)) if (this.yard.includes(b) && d < 13 && this.clearN(a, b, 0.3)) { this.link(a, b); break; }
    if (P.park) { this.park = this.area(P.park, 2.4, 0.7); this.join(this.park, 7, 1); } if (P.graveyard) { this.grave = this.area(P.graveyard, 2.4, 0.7); this.join(this.grave, 7, 1); }
    for (const ids of this.trails) { const S = new Set(ids), { loop, both } = ids.T; if (loop) continue; this.join(ids.slice(0, 1), both ? 5 : 12, 2, S); if (both) this.join(ids.slice(-1), 5, 2, S); }
    // двери домов и общественных зданий: точка перед порогом и точка внутри
    for (const d of city.doors.list) { if (d.inner) continue; const sx = Math.sin(d.yaw), cz = Math.cos(d.yaw), x = d.cx + sx * 1.05, z = d.cz + cz * 1.05, y = this.floor(x, z, d.y + 0.25); const o = d.house ? city.interiors.find((i) => i.house === d.house) : city.interiors.filter((i) => !i.house).sort((a, b) => a.rect.dist(d.cx, d.cz) - b.rect.dist(d.cx, d.cz))[0]; if (!o || (d.house && d.back)) continue; const old = this.doorNode.get(o); if (old) { if (d.twin) { const N = old.n; this.X[N] = (this.X[N] + x) / 2; this.Z[N] = (this.Z[N] + z) / 2; old.x = (old.x + d.cx - sx * 0.95) / 2; old.z = (old.z + d.cz - cz * 0.95) / 2; old.doors.push(d); } continue; } this.doorNode.set(o, { n: this.spot(x, z, y, 0.5, 18), x: d.cx - sx * 0.95, z: d.cz - cz * 0.95, y: d.y + 0.02, yaw: d.yaw, doors: [d], o }); }
    for (const o of city.interiors) if (o.mouth && !this.doorNode.has(o)) { const m = o.mouth, yaw = m.yaw ?? o.rect.r, y = this.floor(m.x, m.z); this.doorNode.set(o, { n: this.spot(m.x, m.z, y, 0.6, 20), x: m.x - Math.sin(yaw) * 2.6, z: m.z - Math.cos(yaw) * 2.6, y: o.y0 + 0.02, yaw, doors: [], o }); } // вход без двери: рудник, пещера
    // внешние места: площадки у ферм и ристалища
    this.places = {}; for (const p of g.around) { const x = p.x - city.ox, z = p.z - city.oz; if (Math.hypot(x, z) > 700) continue; const a = this.area(new Rect(x, z, Math.min(26, p.r * 0.7), Math.min(26, p.r * 0.7), 0), 4.4, 0.5); (this.places[p.id] ||= []).push({ p, x, z, ids: a }); this.join(a, 9, 1); }
  }
  /** Массивы для поиска и проверка связности. */
  seal() {
    const N = this.X.length, leaf = this.leaf; this.G = []; this.F = []; this.S = []; this.stamp = 0; this.comp = new Array(N).fill(-1); let c = 0; const size = [];
    for (let i = 0; i < N; i++) { if (this.comp[i] >= 0 || leaf.has(i)) continue; const q = [i]; this.comp[i] = c; let n = 0; while (q.length) { const a = q.pop(); n++; for (const [b] of this.E[a]) if (this.comp[b] < 0 && !leaf.has(b)) { this.comp[b] = c; q.push(b); } } size.push(n); c++; }
    const main = this.main = size.indexOf(Math.max(...size)), near = (i, R) => { let best = null; for (const [d, b] of this.nearNodes(this.X[i], this.Z[i], R)) if (this.comp[b] === main && !leaf.has(b)) { const w = d + (this.clearN(i, b, 0.24) ? 0 : 40) + Math.max(0, Math.abs(this.Y[b] - this.Y[i]) - 0.8) * 25; if (!best || w < best[0]) best = [w, i, b]; if (w < 40) break; } return best; };
    // большие отрезанные участки (кладбище за оградой) соединяем настоящим проходом; мелкие островки внутри загонов не используем
    this.forced = []; this.dug = 0; for (let k = 0; k < c; k++) { if (k === main || size[k] < 6) continue; let best = null; for (let i = 0; i < N; i++) if (this.comp[i] === k) { const w = near(i, 26); if (w && (!best || w[0] < best[0])) best = w; } if (!best) continue; if (best[0] < 40) this.link(best[1], best[2], 1.1); else if (!this.dig(best[1], 32)) continue; for (let i = 0; i < N; i++) if (this.comp[i] === k) this.comp[i] = main; }
    const iso = this.iso = new Set(); for (let i = 0; i < N; i++) if (this.comp[i] !== main && !leaf.has(i)) iso.add(i);
    const keep = (L) => { const o = L.filter((n) => !iso.has(n)); return o.length > 3 ? o : L; }; for (const k of ['square', 'yard', 'park', 'grave']) if (this[k]) this[k] = keep(this[k]); if (this.walks) this.walks = this.walks.map(keep); for (const k in this.places) for (const q of this.places[k]) q.ids = keep(q.ids);
    for (const i of leaf) { const ok = this.E[i].some(([b]) => this.comp[b] === main && !leaf.has(b)); this.comp[i] = main; if (!ok && !this.dig(i)) this.force(i); }
  }
  dirAt(R, s) { const a = R.at(s - 1.1, A), x = a.x, z = a.z, b = R.at(s + 1.1, A2); return Math.atan2(b.x - x, b.z - z); }
  /** Какие отрезки поперечника закрыты предметами: добавляет их в B. */
  slab(C, x, y, z, dx, dz, pad, need, B) {
    const rx = -dz, rz = dx; for (const c of C) {
      if (c.off || c.y1 < y + 0.34 || c.y0 > y + 1.62) continue; let u0, u1;
      if (c.t === 2) { const vx = c.x - x, vz = c.z - z, al = vx * dx + vz * dz, r = c.r + pad; if (Math.abs(al) >= r) continue; const h = Math.sqrt(r * r - al * al), t = vx * rx + vz * rz; u0 = t - h; u1 = t + h; }
      else { const q = c.rect, px = q.lx(x, z), pz = q.lz(x, z), ex = rx * q.c - rz * q.s, ez = rx * q.s + rz * q.c, hx = q.hx + pad, hz = q.hz + pad; u0 = -1e9; u1 = 1e9; if (Math.abs(ex) < 1e-5) { if (Math.abs(px) >= hx) continue; } else { const m = (-hx - px) / ex, k = (hx - px) / ex; u0 = Math.max(u0, Math.min(m, k)); u1 = Math.min(u1, Math.max(m, k)); } if (Math.abs(ez) < 1e-5) { if (Math.abs(pz) >= hz) continue; } else { const m = (-hz - pz) / ez, k = (hz - pz) / ez; u0 = Math.max(u0, Math.min(m, k)); u1 = Math.min(u1, Math.max(m, k)); } }
      if (u1 > u0 && u1 > -need && u0 < need) B.push([u0, u1]);
    }
  }
  /** Свободный коридор вдоль маршрута: lo и hi — насколько можно отойти от линии влево и вправо, не задев предметов. */
  corridor(R) {
    const n = Math.max(3, Math.ceil(R.len / 0.55) + 1), ds = R.ds = R.len / (n - 1), lo = new Float32Array(n), hi = new Float32Array(n), C = this.cand ||= [], F = [], W = new Float32Array(n), pad = 0.31; let qx = 1e9, qz = 0, qr = 0; R.stuck = 0;
    for (let i = 0; i < n; i++) {
      const s = i * ds, a = R.at(s - 1.1, A), ax = a.x, az = a.z, b = R.at(s + 1.1, A2); let dx = b.x - ax, dz = b.z - az; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; const p = R.at(s, O), x = p.x, z = p.z, y = p.y, w = Math.max(0, p.w - 0.45), end = Math.min(s, R.len - s) < 0.6;
      if (end) { F.push([[-9, 9]]); continue; }
      const need = w + 2.6; if (Math.hypot(x - qx, z - qz) + need > qr) { qx = x; qz = z; qr = need + 2.4; C.length = 0; this.city.near(x, z, qr, (c) => { if (c.t !== 1 && !c.door && !c.gate) C.push(c); }); }
      const B = []; // на поворотах отступ «заметает» дугу, поэтому проверяем несколько положений поперечника
      const turn = i > 1 && i < n - 2 ? Math.abs(angDiff(this.dirAt(R, s + ds * 0.5), this.dirAt(R, s - ds * 0.5))) : 0, m = turn * (w + 0.4) > 0.3 ? Math.min(9, 1 + 2 * Math.ceil(turn * (w + 0.4) / 0.7)) : 1;
      for (let e = 0; e < m; e++) { let X = x, Z = z, ux = dx, uz = dz; if (m > 1) { const t = s + ds * ((e + 0.5) / m - 0.5), a = this.dirAt(R, t); ux = Math.sin(a); uz = Math.cos(a); R.at(t, O); X = O.x; Z = O.z; } this.slab(C, X, y, Z, ux, uz, pad, need, B); }
      const M = w + 2.6; W[i] = w; if (!B.length) { F.push([[-M, M]]); continue; } B.sort((q, e) => q[0] - e[0]);
      const G = []; let t = -M; for (const [u0, u1] of B) { if (u0 > t) G.push([t, Math.min(u0, M)]); if (u1 > t) t = u1; if (t >= M) break; } if (t < M) G.push([t, M]);
      if (!G.length) { G.push([0, 0]); R.stuck++; } F.push(G);
    }
    // выбираем непрерывную цепочку просветов: ближе к линии и без прыжков с одной стороны предмета на другую
    const best = [], from = []; for (let i = 0; i < n; i++) { const G = F[i], c = [], f = []; for (let k = 0; k < G.length; k++) { const [a, b] = G[k], u = a > 0 ? a : b < 0 ? -b : 0, own = u * (a > 0 ? 1 : 1.15) + Math.max(0, u - W[i]) * 1.5 + (b - a < 0.05 ? 0.3 : 0); let m = i ? 1e9 : 0, w = 0; if (i) for (let j = 0; j < F[i - 1].length; j++) { const e = F[i - 1][j], gap = Math.max(a, e[0]) - Math.min(b, e[1]), v = best[i - 1][j] + (gap > 0 ? 6 + gap * 5 : 0); if (v < m) { m = v; w = j; } } c.push(m + own); f.push(w); } best.push(c); from.push(f); }
    let k = best[n - 1].indexOf(Math.min(...best[n - 1])); for (let i = n - 1; i >= 0; i--) { lo[i] = F[i][k][0]; hi[i] = F[i][k][1]; k = from[i][k]; }
    const K = 0.75 * ds; for (let i = 1; i < n; i++) { hi[i] = Math.min(hi[i], hi[i - 1] + K); lo[i] = Math.max(lo[i], lo[i - 1] - K); } for (let i = n - 2; i >= 0; i--) { hi[i] = Math.min(hi[i], hi[i + 1] + K); lo[i] = Math.max(lo[i], lo[i + 1] - K); } for (let i = 0; i < n; i++) if (lo[i] > hi[i]) lo[i] = hi[i] = (lo[i] + hi[i]) / 2;
    R.lo = lo; R.hi = hi; return R;
  }
  /** Кратчайший маршрут между узлами. Возвращает Route или null. */
  route(a, b) {
    if (!(a >= 0 && b >= 0)) return null; const key = a * 65536 + b, hit = this.cache.get(key); if (hit !== undefined) return hit; if (this.G.length < this.X.length) { const n = this.X.length + 64; this.G = new Float32Array(n); this.F = new Int32Array(n); this.S = new Uint32Array(n); this.stamp = 0; } if (this.cache.size > 1400) this.cache.clear();
    const { X, Z, E, G, F, S } = this, st = ++this.stamp, heap = [], hx = X[b], hz = Z[b];
    G[a] = 0; F[a] = -1; S[a] = st; hpush(heap, 0, a); let ok = a === b; while (heap.length) { const [f, n] = hpop(heap); if (n === b) { ok = true; break; } if (f > G[n] + Math.hypot(X[n] - hx, Z[n] - hz) + 1e-3) continue; for (const [m, d] of E[n]) { if (this.leaf.has(m) && m !== b) continue; const g = G[n] + d; if (S[m] !== st || g < G[m] - 1e-4) { S[m] = st; G[m] = g; F[m] = n; hpush(heap, g + Math.hypot(X[m] - hx, Z[m] - hz), m); } } }
    let R = null; if (ok) { const ids = []; for (let n = b; n >= 0; n = F[n]) ids.push(n); ids.reverse(); R = new Route(this.smooth(ids).map((n) => [X[n], this.Y[n], Z[n], this.W[n]]), this); } this.cache.set(key, R); return R;
  }
  /** На открытых площадках срезаем углы сетки. */
  smooth(ids) { const o = [ids[0]]; let i = 0; while (i < ids.length - 1) { let j = i + 1; if (this.W[ids[i]] === 0 || this.W[ids[i + 1]] === 0) for (let k = Math.min(ids.length - 1, i + 14); k > i + 1; k--) { let free = true; for (let q = i + 1; q < k; q++) if (this.W[ids[q]] > 0) { free = false; break; } if (free && this.clearN(ids[i], ids[k], 0.36)) { j = k; break; } } o.push(ids[j]); i = j; } return o; }

  // ---------- комнаты ----------
  /** Карта проходимости построенной комнаты на высоте y. */
  room(L, y) {
    const key = Math.round(y * 4); L.occ ||= new Map(); let M = L.occ.get(key); if (M) return M; const R = L.o.rect, s = 0.28, nx = Math.ceil(R.hx * 2 / s), nz = Math.ceil(R.hz * 2 / s), D = new Uint8Array(nx * nz); M = { R, s, nx, nz, D, y };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const u = -R.hx + (i + 0.5) * s, v = -R.hz + (j + 0.5) * s, x = R.wx(u, v), z = R.wz(u, v); const f = this.b.support(x, z, y + 0.5); D[j * nx + i] = Math.abs(f - y) < 0.5 && this.open(x, y, z, 0.2) ? 1 : 0; } L.occ.set(key, M); return M;
  }
  /** Путь по полу комнаты; null, если этажи разные или прохода нет. */
  inside(L, x0, z0, x1, z1, y) {
    const M = this.room(L, y), { R, s, nx, nz, D } = M, ci = (x, z) => [clamp(Math.floor((R.lx(x, z) + R.hx) / s), 0, nx - 1), clamp(Math.floor((R.lz(x, z) + R.hz) / s), 0, nz - 1)], free = ([i, j]) => { for (let r = 0; r < 7; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const p = i + a, q = j + b; if (p >= 0 && q >= 0 && p < nx && q < nz && D[q * nx + p]) return q * nx + p; } return -1; }, a = free(ci(x0, z0)), b = free(ci(x1, z1)); if (a < 0 || b < 0) return null;
    const from = new Int32Array(nx * nz).fill(-1), Q = [a]; from[a] = a; let h = 0; while (h < Q.length) { const n = Q[h++]; if (n === b) break; const i = n % nx, j = (n / nx) | 0; for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const I = i + p, J = j + q; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const m = J * nx + I; if (from[m] >= 0 || !D[m]) continue; if (p && q && (!D[j * nx + I] || !D[J * nx + i])) continue; from[m] = n; Q.push(m); } } if (from[b] < 0) return null;
    const c = []; for (let n = b; ; n = from[n]) { const u = -R.hx + (n % nx + 0.5) * s, v = -R.hz + (((n / nx) | 0) + 0.5) * s; c.push([R.wx(u, v), y, R.wz(u, v)]); if (n === a) break; } c.push([x0, y, z0]); c.reverse(); c.push([x1, y, z1]);
    const o = [c[0]]; let i = 0; while (i < c.length - 1) { let j = i + 1; for (let k = Math.min(c.length - 1, i + 26); k > i + 1; k--) if (this.clear(c[i][0], y, c[i][2], c[k][0], y, c[k][2], 0.2, i ? 0 : 0.4, k === c.length - 1 ? 0.5 : 0)) { j = k; break; } o.push(c[j]); i = j; } return new Route(o);
  }
}
