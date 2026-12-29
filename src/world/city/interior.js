import { RNG } from '../../core/rng.js';
import { clamp, lerp, TAU } from '../../core/math.js';
import { Kit, tint, mixc } from './kit.js';
import { houseLayout, T } from './house.js';
import { bench, bucket } from './props.js';
import * as F0 from './furniture.js';
import { TEXTS } from '../texts.js';
import { like } from '../names.js';

let F = F0; // мебель страны, где сейчас герой: в Сахриме вместо стульев подушки, вместо бочек кувшины
const barrel = (...a) => F.barrel(...a), sack = (...a) => F.sack(...a), crate = (...a) => F.crate(...a);

// Внутренность домов: полы, балки, лестницы, перегородки и обстановка по ремеслу хозяина.
// Строится, когда игрок подходит, и убирается, когда уходит далеко.

/** Комната с расстановкой мебели вдоль стен без наложений. Координаты — оси дома. */
export class Room {
  constructor(K, ctx, r, o) { Object.assign(this, o); this.K = K; this.ctx = ctx; this.r = r; this.busy = o.busy || []; this.win = o.win || { f: [], b: [], l: [], r: [] }; this.y = o.y || 0; }
  hit(q, pad = 0) { for (const b of this.busy) if (q[0] < b[2] + pad && q[2] > b[0] - pad && q[1] < b[3] + pad && q[3] > b[1] - pad) return true; return false; }
  /** Проходы комнаты: gates — точки входа, solids — то, что уже стоит на полу. */
  walkable(gates, solids) {
    const c = 0.2, nx = Math.max(1, Math.floor((this.x1 - this.x0) / c)), nz = Math.max(1, Math.floor((this.z1 - this.z0) / c)); this.nav = { c, nx, nz, ox: (this.x1 - this.x0 - nx * c) / 2 + this.x0, oz: (this.z1 - this.z0 - nz * c) / 2 + this.z0, free: new Uint8Array(nx * nz).fill(1), seen: new Uint8Array(nx * nz), Q: new Int32Array(nx * nz), lost: 0 };
    this.block(this.nav.free, [this.x0 - 1, this.z0 - 1, this.x0, this.z1 + 1]); this.block(this.nav.free, [this.x1, this.z0 - 1, this.x1 + 1, this.z1 + 1]); this.block(this.nav.free, [this.x0 - 1, this.z0 - 1, this.x1 + 1, this.z0]); this.block(this.nav.free, [this.x0 - 1, this.z1, this.x1 + 1, this.z1 + 1]); for (const b of solids) this.block(this.nav.free, b);
    this.gates = gates.filter((g) => g[0] > this.x0 - 0.1 && g[0] < this.x1 + 0.1 && g[1] > this.z0 - 0.1 && g[1] < this.z1 + 0.1); if (!this.gates.length) { this.nav = null; return; } this.nav.lost = this.flood(this.nav.free).lost;
  }
  block(F0, b) { const { c, nx, nz, ox, oz } = this.nav, R = 0.3, i0 = Math.max(0, Math.floor((b[0] - R - ox) / c)), i1 = Math.min(nx - 1, Math.ceil((b[2] + R - ox) / c)), j0 = Math.max(0, Math.floor((b[1] - R - oz) / c)), j1 = Math.min(nz - 1, Math.ceil((b[3] + R - oz) / c)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = ox + (i + 0.5) * c, z = oz + (j + 0.5) * c, dx = Math.max(b[0] - x, 0, x - b[2]), dz = Math.max(b[1] - z, 0, z - b[3]); if (dx * dx + dz * dz < R * R) F0[j * nx + i] = 0; } }
  /** Обход от первого входа: сколько свободных клеток недоступно и все ли входы связаны. */
  flood(F0) {
    const { c, nx, nz, ox, oz, seen, Q } = this.nav, at = (g) => { let b = -1, bd = 0.55; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (F0[j * nx + i]) { const d = Math.hypot(ox + (i + 0.5) * c - g[0], oz + (j + 0.5) * c - g[1]); if (d < bd) { bd = d; b = j * nx + i; } } return b; };
    const G = this.gates.map(at); seen.fill(0); if (G.some((k) => k < 0)) return { lost: 1e9, ok: false }; let n = 0, t = 0, got = 0; Q[t++] = G[0]; seen[G[0]] = 1; while (n < t) { const k = Q[n++], i = k % nx, j = (k / nx) | 0; got++; if (i > 0 && F0[k - 1] && !seen[k - 1]) { seen[k - 1] = 1; Q[t++] = k - 1; } if (i < nx - 1 && F0[k + 1] && !seen[k + 1]) { seen[k + 1] = 1; Q[t++] = k + 1; } if (j > 0 && F0[k - nx] && !seen[k - nx]) { seen[k - nx] = 1; Q[t++] = k - nx; } if (j < nz - 1 && F0[k + nx] && !seen[k + nx]) { seen[k + nx] = 1; Q[t++] = k + nx; } }
    let all = 0; for (let k = 0; k < F0.length; k++) all += F0[k]; return { lost: all - got, ok: G.every((k) => seen[k]) };
  }
  /** Перегородит ли предмет проход. Если нет — запоминаем его как стоящий. */
  cuts(q) { if (!this.nav) return false; const t = this.nav.free.slice(); this.block(t, q); const f = this.flood(t); if (!f.ok || f.lost > this.nav.lost + 5) return true; this.nav.free = t; this.nav.lost = f.lost; return false; }
  /** Предмет у стены. w — ширина, d — глубина, h — высота; draw(g) рисует у стены z = 0. */
  wall(w, d, h, draw, o = {}) {
    const { r, x0, x1, z0, z1 } = this, sides = o.sides ? o.sides.split('') : r.shuffle(['b', 'l', 'r', 'f']);
    let tries = 0; for (const s of sides) {
      const al = s === 'b' || s === 'f', a0 = al ? x0 : z0, a1 = al ? x1 : z1, L = a1 - a0 - w; if (L < 0) continue; if (this.closed && this.closed.includes(s)) continue;
      const n = Math.max(1, Math.floor(L / 0.14)), st = o.corner ? (r.chance(0.5) ? 0 : n) : o.mid ? n >> 1 : r.int(0, n);
      for (let i = 0; i <= n; i++) {
        const k = o.mid ? st + (i % 2 ? 1 : -1) * ((i + 1) >> 1) : (st + i) % (n + 1); if (k < 0 || k > n) continue; const c = a0 + w / 2 + L * k / n;
        const q = s === 'b' ? [c - w / 2, z0, c + w / 2, z0 + d] : s === 'f' ? [c - w / 2, z1 - d, c + w / 2, z1] : s === 'l' ? [x0, c - w / 2, x0 + d, c + w / 2] : [x1 - d, c - w / 2, x1, c + w / 2];
        if (this.hit(q, 0.03)) continue; if ((o.lift || 0) + h > 0.95 && this.win[s].some(([u, v]) => c + w / 2 > u && c - w / 2 < v)) continue;
        const front = o.front ?? 0.55; if (front) { const f = s === 'b' ? [q[0], q[3], q[2], q[3] + front] : s === 'f' ? [q[0], q[1] - front, q[2], q[1]] : s === 'l' ? [q[2], q[1], q[2] + front, q[3]] : [q[0] - front, q[1], q[0], q[3]]; if (this.busy.some((b) => b.hard && f[0] < b[2] && f[2] > b[0] && f[1] < b[3] && f[3] > b[1])) continue; }
        if (o.solid !== false && !o.lift && !o.low && this.cuts(q)) { if (++tries > 14) return null; continue; }
        q.hard = true; this.busy.push(q); const X = al ? c : s === 'l' ? x0 : x1, Z = al ? (s === 'b' ? z0 : z1) : c, ry = s === 'b' ? 0 : s === 'f' ? Math.PI : s === 'l' ? Math.PI / 2 : -Math.PI / 2;
        this.K.inn.push().move(X, this.y + (o.lift || 0), Z).rotY(ry); draw(this.K.inn); this.K.inn.pop();
        if (o.solid !== false && !o.lift) this.K.solid(q[0], q[1], q[2], q[3], this.y, this.y + h);
        const P = { x: X, z: Z, ry, s, q, at: (lx, ly, lz) => [X + lx * Math.cos(ry) + lz * Math.sin(ry), this.y + ly, Z - lx * Math.sin(ry) + lz * Math.cos(ry)] }; if (o.act) this.act(P, o.act); return P;
      }
    }
    return null;
  }
  act(P, a) { const { x, y, z, ...b } = a, p = P.at(x || 0, y ?? 0.9, z ?? 0.4); return this.K.act(p[0], p[1], p[2], { ...b, ry: P.ry + (a.turn || 0) }); } // свои x, y, z — от стены, наружу их не выносим
  /** Предмет посреди комнаты: ищет самое свободное место. */
  center(w, d, h, draw, o = {}) {
    const { x0, x1, z0, z1 } = this, pad = o.pad ?? 0.5, C = []; let best = null;
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const x = lerp(x0 + w / 2 + pad, x1 - w / 2 - pad, i / 12), z = lerp(z0 + d / 2 + pad, z1 - d / 2 - pad, j / 12); if (x - w / 2 < x0 + 0.1 || x + w / 2 > x1 - 0.1 || z - d / 2 < z0 + 0.1 || z + d / 2 > z1 - 0.1) continue; const q = [x - w / 2, z - d / 2, x + w / 2, z + d / 2]; if (this.hit(q, pad * 0.8)) continue; const s = Math.hypot((x - (x0 + x1) / 2), (z - (z0 + z1) / 2)); C.push({ s, x, z, q }); }
    C.sort((a, b) => a.s - b.s); const [cw, cd] = o.core || (h > 0 ? [w - (o.in || 0) * 2, d - (o.in || 0) * 2] : [0, 0]); for (let i = 0, t = 0; i < C.length && t < 12 && !best; i += t < 6 ? 1 : 5) { const e = C[i]; t++; if (!cw || !this.cuts([e.x - cw / 2, e.z - cd / 2, e.x + cw / 2, e.z + cd / 2])) best = e; }
    if (!best) return null; best.q.hard = true; this.busy.push(best.q); this.K.inn.push().move(best.x, this.y, best.z); draw(this.K.inn); this.K.inn.pop(); if (h > 0) this.K.solid(best.q[0] + (o.in || 0), best.q[1] + (o.in || 0), best.q[2] - (o.in || 0), best.q[3] - (o.in || 0), this.y, this.y + h);
    return { x: best.x, z: best.z, ry: 0, q: best.q, at: (lx, ly, lz) => [best.x + lx, this.y + ly, best.z + lz] };
  }
  candle(P, x, y, z, k = 1) { const p = P.at(x, y, z), g = this.K.inn; g.push().move(p[0], p[1], p[2]); F.candle(g); g.pop(); this.ctx.lamp(this.K, p[0], p[1] + 0.2, p[2], { r: 4.6, c: [1.5 * k, 0.78 * k, 0.3 * k], when: 'eve', flame: 0.075 }); }
  seat(x, z, ry, y = 0.47) { this.K.act(x, this.y + y, z, { type: 'sit', label: 'Сесть', ry }); }
  /** Подушка на полу: сидят, поджав ноги. */
  pillow(x, z, ry, seat) { const g = this.K.inn; g.push().move(x, this.y + 0.03, z).rotY(ry); F.chair(g, null, seat); g.pop(); this.K.act(x, this.y + 0.2, z, { type: 'sit', low: true, label: 'Сесть на подушку', ry }); }
  /** Низкий столик на ковре, вокруг подушки. */
  feast(c, o = {}) {
    const { r } = this, long = Math.min(o.w ?? 1.35, 1.7), wd = 0.66, W = long + 0.3, D = wd + 1.5, col = r.pick(rugs), mat = (g, w, d) => { if (!this.matted) F.rug(g, w, d, ...col); }; let P = this.center(W, D, 0, (g) => { mat(g, W, D); F.board(g, long, wd, c); F.meal(g, r, long, wd, 0.32); }, { pad: Math.min(o.pad ?? 0.2, 0.3), core: [long, wd] });
    if (P) { this.K.solid(P.x - long / 2, P.z - wd / 2, P.x + long / 2, P.z + wd / 2, this.y, this.y + 0.34); const n = Math.max(2, Math.round(long / 0.68)); for (const s of [-1, 1]) for (let i = 0; i < n; i++) this.pillow(P.x - long / 2 + (i + 0.5) * long / n, P.z + s * (wd / 2 + 0.38), s > 0 ? Math.PI : 0); this.candle(P, r.range(-0.12, 0.12), 0.32, 0.05); return P; }
    P = this.center(1.5, 1.5, 0, (g) => { mat(g, 1.5, 1.5); g.push().move(0, 0.03, 0); F.board(g, 0.62, 0.62, c, 0.3); g.move(0, 0.3, 0); F.tray(g, r); g.pop(); }, { pad: 0.12, core: [0.62, 0.62] }); if (!P) return null; this.K.solid(P.x - 0.31, P.z - 0.31, P.x + 0.31, P.z + 0.31, this.y, this.y + 0.34); for (const [a, b, ry] of [[-0.52, 0, Math.PI / 2], [0.52, 0, -Math.PI / 2]]) this.pillow(P.x + a, P.z + b, ry); return P;
  }
  /** Стол со стульями и трапезой. */
  dining(c, o = {}) {
    if (F.low) return this.feast(c, o);
    const { r } = this, long = o.w ?? r.pick([1.2, 1.5, 1.7]), wd = o.d ?? 0.78, bn = o.bench, W = long + 0.1, D = wd + 1.15;
    const P = this.center(W, D, 0, (g) => { F.table(g, long, wd, c); F.meal(g, r, long, wd); if (bn) for (const s of [-1, 1]) { g.push().move(0, 0, s * (wd / 2 + 0.28)); F.longBench(g, long, c); g.pop(); } }, { pad: o.pad ?? 0.42, core: [long, wd] });
    if (!P) { const q = this.center(0.95, 0.95, 0, (g) => { F.roundTable(g, 0.42, c); F.meal(g, r, 0.5, 0.6); }, { pad: 0.3, core: [0.8, 0.8] }); if (q) this.K.solidC(q.x, q.z, 0.4, this.y, this.y + 0.76); return q; }
    this.K.solid(P.x - long / 2, P.z - wd / 2, P.x + long / 2, P.z + wd / 2, this.y, this.y + 0.76);
    const n = Math.round(long / 0.62); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const x = P.x - long / 2 + (i + 0.5) * long / n, z = P.z + s * (wd / 2 + 0.28), ry = s > 0 ? Math.PI : 0; if (!bn) { const g = this.K.inn; g.push().move(x, this.y, z + s * r.range(0, 0.1)).rotY(ry + r.range(-0.16, 0.16)); F.chair(g, c, o.seat); g.pop(); } this.seat(x, z, ry); }
    this.candle(P, r.range(-0.12, 0.12), 0.76, 0.05); return P;
  }
  /** Круглый столик с двумя стульями: посидеть вечером. */
  nook(c, seat) {
    if (F.low) { const P = this.center(1.75, 1.0, 0, (g) => { F.board(g, 0.6, 0.6, c, 0.3); g.push().move(0, 0.3, 0); F.tray(g, this.r); g.pop(); }, { pad: 0.2, core: [0.6, 0.6] }); if (!P) return null; this.K.solid(P.x - 0.3, P.z - 0.3, P.x + 0.3, P.z + 0.3, this.y, this.y + 0.32); for (const s of [-1, 1]) this.pillow(P.x + s * 0.6, P.z, -s * Math.PI / 2, seat); return P; }
    const { r, K } = this, along = r.chance(0.5), w = along ? 1.95 : 0.86, d = along ? 0.86 : 1.95, P = this.center(w, d, 0, (g) => { F.roundTable(g, 0.36, c); F.mug(g, r, 0.16, 0.76, 0.06); F.mug(g, r, -0.15, 0.76, -0.1); }, { pad: 0.4, core: along ? [1.5, 0.66] : [0.66, 1.5] }); if (!P) return null;
    K.solidC(P.x, P.z, 0.32, this.y, this.y + 0.76); for (const s of [-1, 1]) { const x = P.x + (along ? s * 0.68 : 0), z = P.z + (along ? 0 : s * 0.68), ry = along ? -s * Math.PI / 2 : s > 0 ? Math.PI : 0, g = K.inn; g.push().move(x, this.y, z).rotY(ry + r.range(-0.14, 0.14)); F.chair(g, c, seat); g.pop(); this.seat(x, z, ry); } this.candle(P, 0.02, 0.76, 0.02); return P;
  }
  /** Мелочи вдоль стен: чем больше комната, тем их больше. */
  clutter(n, kinds) {
    const { r } = this, L = r.shuffle(kinds.slice()), one = (w, d, h, draw, o) => this.wall(w, d, h, (g) => { g.push().move(0, 0, d / 2); draw(g); g.pop(); }, { front: 0, ...o });
    for (let i = 0; i < n; i++) { const k = L[i % L.length]; if (k === 'linen' || k === 'yarn' || k === 'apples') one(0.52, 0.52, 0.4, (g) => F.basket(g, r, k)); else if (k === 'sack') one(0.6, 0.55, 0.5, (g) => sack(g, r)); else if (k === 'crate') one(0.66, 0.66, 0.62, (g) => crate(g, r)); else if (k === 'barrel') one(0.62, 0.62, 0.85, (g) => barrel(g, r), { corner: true }); else if (k === 'broom') this.wall(0.34, 0.3, 1.5, (g) => F.broom(g), { front: 0, solid: false, corner: true }); else if (k === 'chest') this.wall(0.95, 0.56, 0.6, (g) => F.chest(g, r, r.pick(F.WOODS))); else if (k === 'stool') one(0.42, 0.42, 0.45, (g) => F.stool(g, r.pick(F.WOODS))); }
  }
  /** Место для жителя (в осях города): list — work или stand. */
  mark(list, x, z, ry, o) { const R = this.K.rect; this.ctx[list]?.push({ x: R.wx(x, z), y: this.K.y + this.y, z: R.wz(x, z), yaw: R.r + ry, ...o }); }
  /** Рабочее место у предмета P на расстоянии d от стены; sit — за столом, лицом в комнату. */
  workAt(P, d, sit) { if (!P) return P; const p = P.at(0, 0, d); this.mark('work', p[0], p[2], P.ry + (sit ? 0 : Math.PI), sit && F.low ? { sit: true, low: true, y: this.K.y + this.y + 0.13 } : { sit: !!sit }); return P; }
  /** Свободные точки пола, где можно постоять. */
  stands(n) {
    const C = [], cx = (this.x0 + this.x1) / 2, cz = (this.z0 + this.z1) / 2, got = [], q = new RNG(Math.round(cx * 97 + cz * 31 + this.y * 13)); for (let x = this.x0 + 0.5; x <= this.x1 - 0.5; x += 0.42) for (let z = this.z0 + 0.5; z <= this.z1 - 0.5; z += 0.42) if (!this.hit([x - 0.27, z - 0.27, x + 0.27, z + 0.27], 0.05)) C.push([x, z]); q.shuffle(C);
    for (const [x, z] of C) { if (got.length >= n) break; if (got.some((g) => Math.hypot(g[0] - x, g[1] - z) < 1.3)) continue; got.push([x, z]); let b = null, bd = 1.6; for (const f of this.busy) { if (!f.hard) continue; const X = clamp(x, f[0], f[2]), Z = clamp(z, f[1], f[3]), d = Math.hypot(X - x, Z - z); if (d < bd && d > 0.05) { bd = d; b = [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2]; } } const [tx, tz] = b && q.chance(0.6) ? b : [cx + 0.01, cz]; this.mark('stand', x, z, Math.atan2(tx - x, tz - z)); }
  }
  hang(w, h, draw, y, o = {}) { return this.wall(w, 0.1, 2, draw, { lift: y, front: 0, solid: false, ...o }); }
}

const LIT = { eve: 1 };
void LIT;

export function* houseInterior(h, plan, ctx) {
  const L = houseLayout(h, plan), r = new RNG(h.seed ^ 0x77e1), { hx, hz, S } = L, rich = h.rich;
  const K = new Kit({ rect: h.rect, y: h.y, inn: ctx.inn, col: ctx.col, acts: ctx.acts, rng: r }), g = ctx.inn, wood = r.pick(F.WOODS), poor = rich < 0.3 && !h.special, IN = ctx.env?.city?.realm?.inside, skin = (q) => (q ? (gg) => gg.mat(q[0], q[1], q[2]) : null); // IN — отделка, принятая в этой стране
  F = IN?.kit || F0; rugs = IN?.rugs || RUGS; arms = IN?.arms || ARMS; const RM = ctx.env?.city?.realm?.rooms, fb = tint(h.beam, 1.25), wallC = IN?.plaster ? r.pick(IN.plaster) : h.special ? '#e6d8bb' : poor ? '#cdbfa2' : r.pick(['#e8dcc2', '#dfd0b2', '#e3d6c4', '#d9cdb8']);
  const inW = (k) => skin(h.skin?.wall?.(k)) || skin(IN?.wall?.(h, k, wallC)) || ((gg) => (poor && k === 0 && h.low !== 'stone' ? gg.mat('planks', tint(h.beam, 1.75), { rot: 1 }) : gg.mat('plaster', k ? tint(wallC, 1.02) : wallC)));
  const floorM = (k) => skin(h.skin?.floor?.(k)) || skin(IN?.floor?.(h, k)) || ((gg) => (k === 0 ? (h.id === 'tavern' ? gg.mat('planks', '#a37c54') : h.id === 'hall' || h.id === 'barracks' || rich > 0.55 || h.low === 'stone' ? gg.mat('flag', h.id === 'hall' ? '#c9beaa' : '#a59a88') : poor && h.floors === 1 ? gg.mat('dirt', '#94795a') : gg.mat('planks', '#a07a52')) : gg.mat('planks', '#a8835a')));
  const posts = [], ceilM = skin(h.skin?.ceil) || skin(IN?.ceil) || ((gg) => gg.mat('planks', '#8f7052'));
  const open = (k) => h.loft && k === L.floors.length - 1; // верхний зал открыт до самой крыши
  for (const f of L.floors) {
    const k = f.k, W = L.walls[k], x0 = -hx + T, x1 = hx - T, z0 = f.zb + T, z1 = f.zf - T, H = f.y1 - f.y0;
    for (const s of ['f', 'r', 'b', 'l']) { yield; const w = W[s], R = K.wall(w.a, w.b, f.y0, open(k) ? f.y1 : f.y1 - 0.2, { t: T, inn: inW(k), jamb: (g) => g.mat('beam', fb), holes: w.holes, trim0: T, trim1: T }); for (const q of w.holes) { if (q.kind === 'win') K.window(R, q, { inFrame: fb, t: T }); else { g.mat('beam', fb); const B = (u, v, d) => R.P(2 * q.u + q.w - u, v, -T - d); for (const b of [[q.u - 0.11, f.y0, q.u + 0.004, q.v + q.h + 0.11], [q.u + q.w - 0.004, f.y0, q.u + q.w + 0.11, q.v + q.h + 0.11], [q.u + 0.004, q.v + q.h - 0.004, q.u + q.w - 0.004, q.v + q.h + 0.11]]) boxQ(g, B, b); } } }
    // дневной свет: по источнику на каждую стену с окнами
    for (const s of ['f', 'r', 'b', 'l']) { const w = W[s], ws = w.holes.filter((q) => q.kind === 'win'); if (!ws.length) continue; const D = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), ux = (w.b[0] - w.a[0]) / D, uz = (w.b[1] - w.a[1]) / D, n = D > 11 ? 2 : 1; for (let i = 0; i < n; i++) { const p = ws.filter((q) => n === 1 || (q.u + q.w / 2 < D / 2) === (i === 0)); if (!p.length) continue; const u = p.reduce((a, q) => a + q.u + q.w / 2, 0) / p.length, A = p.reduce((a, q) => a + q.w * q.h, 0), I = Math.min(1.9, 0.42 + A * 0.24) * (s === 'f' ? 1.15 : 1) * (h.big ? 1.25 : 1) * (h.sunK?.[k] ?? 1); ctx.lamp(K, w.a[0] + ux * u + uz * 1.0, f.y0 + 1.75, w.a[1] + uz * u - ux * 1.0, { r: h.big ? 9.5 : 7.5, c: [I * 0.98, I, I * 1.02], when: 'day' }); } }
    // пол и потолок
    const run = L.stair?.runs[k - 1], hole = run ? run.hole : null; K.floor(x0, z0, x1, z1, f.y0, 0.2, floorM(k), hole, ceilM);
    if (open(k)) h.loft(K, h, L, g, r); else if (k === L.floors.length - 1) { ceilM(g); g.ao(0.8); g.quad([x0, f.y1 - 0.2, z0], [x1, f.y1 - 0.2, z0], [x1, f.y1 - 0.2, z1], [x0, f.y1 - 0.2, z1]); K.solid(x0, z0, x1, z1, f.y1 - 0.2, f.y1); }
    // балки потолка
    const up = L.stair?.runs[k], n = Math.max(3, Math.round((z1 - z0) / 1.05)), yb = f.y1 - 0.2; g.mat('beam', IN?.beam || tint(h.beam, 1.15));
    if (!open(k) && !h.coffer) for (let i = 0; i < n; i++) { const z = z0 + (i + 0.5) / n * (z1 - z0); let a = x0, b = x1, sk = 'xXY'; if (up && z > up.hole[1] - 0.1 && z < up.hole[3] + 0.1) { if (S > 0) { b = L.stair.x0; sk = 'xY'; } else { a = L.stair.x1; sk = 'XY'; } } g.box(a, yb - 0.15, z - 0.07, b, yb, z + 0.07, sk); } // у лестничного проёма виден торец балки
    if ((!h.big || k) && !open(k) && !h.coffer) g.box(-0.1, yb - 0.27, z0, 0.1, yb - 0.15, z1, 'zZY'); // прогон
    if (h.big && k === 0 && h.posts !== false) for (const px of [-hx * 0.44, hx * 0.44]) { g.mat('beam', tint(h.beam, 1.25)); g.box(px - 0.12, yb - 0.33, z0, px + 0.12, yb - 0.15, z1, 'zZY'); for (const z of [lerp(z0, z1, 0.3), lerp(z0, z1, 0.72)]) { if (F.pillar) { F.pillar(g, px, z, f.y0, H - 0.3, h.palace, r); g.mat('beam', tint(h.beam, 1.25)); K.solid(px - 0.17, z - 0.17, px + 0.17, z + 0.17, f.y0, f.y1); posts.push([px - 0.32, z - 0.32, px + 0.32, z + 0.32]); continue; } if (h.palace) { g.mat('marble', '#c98f80'); g.cyl(px, f.y0 + 0.24, z, 0.17, 0.145, H - 0.98, 12, { smooth: true }); g.mat('marble', '#efe8dc'); g.boxc(px, f.y0, z, 0.5, 0.12, 0.5, 'y'); g.cyl(px, f.y0 + 0.12, z, 0.23, 0.18, 0.13, 12); g.cyl(px, H + f.y0 - 0.76, z, 0.15, 0.27, 0.17, 12); g.boxc(px, H + f.y0 - 0.6, z, 0.58, 0.1, 0.58); g.mat('beam', tint(h.beam, 1.25)); } else g.boxc(px, f.y0, z, 0.26, H - 0.5, 0.26, 'yY', 0.75); if (!h.palace) for (const s of [-1, 1]) { g.beam([px, H - 1.1, z], [px + s * 0.8, H - 0.36, z], 0.12, 0.12); g.beam([px, H - 1.1, z], [px, H - 0.4, z + s * 0.8], 0.12, 0.12); } K.solid(px - 0.14, z - 0.14, px + 0.14, z + 0.14, f.y0, f.y1); posts.push([px - 0.3, z - 0.3, px + 0.3, z + 0.3]); } }
    // плинтус
    g.mat('beam', tint(h.beam, 1.1)); if (!poor) { g.box(x0, f.y0, z0, x1, f.y0 + 0.084, z0 + 0.02, 'xXyz'); g.box(x0, f.y0, z0, x0 + 0.02, f.y0 + 0.084, z1, 'xzZy'); g.box(x1 - 0.02, f.y0, z0, x1, f.y0 + 0.084, z1, 'XzZy'); }
  }
  yield;
  // лестницы и перила
  if (L.stair) for (const s of L.stair.runs) {
    const { x0, x1 } = L.stair; K.stairs(x0, x1, s.zA, s.zB, s.yA, s.yB, { rail: -S, color: tint(wood, 1.05) });
    const ix = S > 0 ? x0 : x1, y = s.yB, ze = s.hole[3], last = s.k + 2 === h.floors; g.mat('beam', tint(h.beam, 1.2));
    for (let z = s.zB; z <= ze + 0.01; z += (ze - s.zB) / 3) g.boxc(ix, y, z, 0.08, 0.98, 0.08); g.beam([ix, y + 0.95, s.zB], [ix, y + 0.95, ze], 0.07, 0.07); g.beam([ix, y + 0.5, s.zB], [ix, y + 0.5, ze], 0.05, 0.05); K.solid(ix - 0.05, s.zB, ix + 0.05, ze, y, y + 1.05);
    if (last) { g.beam([x0, y + 0.95, ze], [x1, y + 0.95, ze], 0.07, 0.07); g.beam([x0, y + 0.5, ze], [x1, y + 0.5, ze], 0.05, 0.05); g.boxc(S > 0 ? x1 - 0.05 : x0 + 0.05, y, ze, 0.08, 0.98, 0.08); K.solid(x0, ze - 0.05, x1, ze + 0.05, y, y + 1.05); }
  }
  // перегородки
  const parts = h.big ? [] : L.parts;
  for (const p of parts) {
    const f = L.floors[p.k], run = L.stair && (L.stair.runs[p.k] || L.stair.runs[p.k - 1]); let a = p.x0, b = p.x1;
    if (run && p.z > run.zB - 0.95 && p.z < run.zA + 0.35) { if (S > 0) b = L.stair.x0 - 0.02; else a = L.stair.x1 + 0.02; }
    const dw = p.w, dx = clamp(p.doorX, a + dw / 2 + 0.2, b - dw / 2 - 0.2); p.dx = dx; p.a = a; p.b = b;
    K.wall([a, p.z + 0.06], [b, p.z + 0.06], f.y0, f.y1 - 0.2, { t: 0.12, inn: inW(p.k), both: true, holes: [{ u: dx - dw / 2 - a, v: f.y0, w: dw, h: p.h, kind: 'open' }] });
    g.mat('beam', fb); for (const s of [-1, 1]) for (const q of [[dx - dw / 2 - 0.1, f.y0, dx - dw / 2, f.y0 + p.h + 0.1], [dx + dw / 2, f.y0, dx + dw / 2 + 0.1, f.y0 + p.h + 0.1], [dx - dw / 2, f.y0 + p.h, dx + dw / 2, f.y0 + p.h + 0.1]]) g.box(q[0], q[1], p.z + (s > 0 ? 0.06 : -0.085), q[2], q[3], p.z + (s > 0 ? 0.085 : -0.06), s > 0 ? 'z' : 'Z');
    if (Math.abs(a - p.x0) > 0.1 || Math.abs(b - p.x1) > 0.1) { g.mat('beam', fb); g.boxc(S > 0 ? b : a, f.y0, p.z, 0.13, f.y1 - f.y0 - 0.2, 0.15, 'Y'); }
  }
  yield;
  // очаг и дымоход на всех этажах
  const q = L.hearth, stone = h.stone;
  for (const f of L.floors) {
    const H = f.y1 - f.y0 - (open(f.k) ? -T * h.pitch - 0.1 : 0.2), fire = f.k === 0 || (rich > 0.6 && !h.oneFire); g.push().move(q.x, f.y0, q.z).rotY(S * Math.PI / 2);
    if (fire) F.hearth(g, q.w, q.d, H, stone, r); else { g.mat('plaster', tint(wallC, 0.96)); g.box(-0.42, 0, 0, 0.42, H, 0.36, 'yYz', 0.8); }
    g.pop(); const d = fire ? q.d : 0.36, w = fire ? q.w / 2 : 0.42; K.solid(q.x, q.z - w, q.x + S * d, q.z + w, f.y0, f.y1); if (fire) ctx.lamp(K, q.x + S * q.d * 0.6, f.y0 + 0.42, q.z, { r: 8, c: [2.9, 1.25, 0.42], when: 'hearth', flame: 0.42, fw: 1.2, off: S * 0.35 });
  }
  // комнаты
  const mk = (rm) => {
    const f = L.floors[rm.k], W = L.walls[rm.k], win = { f: [], b: [], l: [], r: [] }, busy = rm.k === 0 ? posts.slice() : [], hard = (b) => { b.hard = false; busy.push(b); };
    for (const s of ['f', 'r', 'b', 'l']) for (const o of W[s].holes) { const w = W[s], a = s === 'f' ? w.a[0] + o.u : s === 'b' ? w.a[0] - o.u - o.w : s === 'r' ? w.a[1] - o.u - o.w : w.a[1] + o.u, b = a + o.w; if (o.kind === 'win') win[s].push([a - 0.12, b + 0.12]); else if (s === 'f') hard([a - 0.3, f.zf - T - 1.25, b + 0.3, f.zf]); else if (s === 'b') hard([a - 0.3, f.zb, b + 0.3, f.zb + T + 1.2]); }
    const lo = L.stair?.runs[rm.k], hi = L.stair?.runs[rm.k - 1]; if (lo) hard([L.stair.x0 - 0.1, lo.zB - 0.1, L.stair.x1 + 0.1, lo.zA + 1.0]); if (hi) hard([L.stair.x0 - 0.15, hi.zB - 1.0, L.stair.x1 + 0.15, hi.hole[3] + 0.1]);
    for (const p of parts) if (p.k === rm.k) hard([p.dx - 0.62, p.z - 1.0, p.dx + 0.62, p.z + 1.0]);
    const fire = rm.k === 0 || (rich > 0.6 && !h.oneFire); hard([Math.min(q.x, q.x + S * (fire ? 1.65 : 0.4)), q.z - (fire ? 1.0 : 0.48), Math.max(q.x, q.x + S * (fire ? 1.65 : 0.4)), q.z + (fire ? 1.0 : 0.48)]);
    // стена с перегородкой глухая со стороны лестницы
    const R = new Room(K, ctx, r, { x0: rm.x0, x1: rm.x1, z0: rm.z0, z1: rm.z1, y: f.y0, H: f.y1 - f.y0 - 0.2, win, busy, k: rm.k }); if (!rm.front || rm.back) void 0; if (rm.front && !rm.back) { win.b = []; for (const p of parts) if (p.k === rm.k && (p.a > p.x0 + 0.1 || p.b < p.x1 - 0.1)) hard([S > 0 ? p.b : p.x0, rm.z0 - 0.1, S > 0 ? p.x1 : p.a, rm.z0 + 0.6]); } else if (!rm.front) { win.f = []; for (const p of parts) if (p.k === rm.k && (p.a > p.x0 + 0.1 || p.b < p.x1 - 0.1)) hard([S > 0 ? p.b : p.x0, rm.z1 - 0.6, S > 0 ? p.x1 : p.a, rm.z1 + 0.1]); }
    if (!h.special) { // входы комнаты и то, что стоит на полу изначально
      const G = [], B = [], mx = L.stair && (L.stair.x0 + L.stair.x1) / 2; if (rm.k === 0) { G.push([L.door.x, f.zf - T - 0.5]); if (L.back) G.push([L.back.x, f.zb + T + 0.5]); } for (const p of parts) if (p.k === rm.k) { G.push([p.dx, p.z - 0.5], [p.dx, p.z + 0.5]);}
      if (lo) { G.push([mx, lo.zA + 0.5]); B.push([L.stair.x0, lo.zB, L.stair.x1, lo.zA]); } if (hi) { G.push([mx, hi.zB - 0.5]); B.push([L.stair.x0 - 0.04, hi.zB, L.stair.x1 + 0.04, hi.hole[3] + 0.05]); } const hw = fire ? q.w / 2 : 0.42; B.push([Math.min(q.x, q.x + S * (fire ? q.d : 0.36)), q.z - hw, Math.max(q.x, q.x + S * (fire ? q.d : 0.36)), q.z + hw]); R.walkable(G.filter((g) => g[1] > rm.z0 && g[1] < rm.z1), B);
    }
    return R;
  };
  if (!RM?.[h.id] && h.id === 'tavern') yield* tavern(h, L, K, ctx, r, mk, wood); else if (!RM?.[h.id] && h.id === 'hall') yield* townHall(h, L, K, ctx, r, mk, wood); else if (!RM?.[h.id] && h.id === 'barracks') yield* barracks(h, L, K, ctx, r, mk, wood);
  else if (RM?.[h.id]) yield* RM[h.id]({ h, L, K, ctx, r, mk, wood, *upper() { const Rs = []; for (const rm of L.rooms) if (rm.k) { yield; const R = mk(rm); R.master = furnish(h, R, rm, r, wood, rich, L); Rs.push(R); } if (Rs.length) { yield; berths(h, Rs, r, wood, rich); for (const R of Rs) { yield; lived(h, R, R, r, wood, rich); R.stands(2); } } } });
  else {
    const Rs = []; for (const rm of L.rooms) { yield; const R = mk(rm); R.master = furnish(h, R, rm, r, wood, rich, L); Rs.push(R); } yield; berths(h, Rs, r, wood, rich);
    for (let i = 0; i < Rs.length; i++) { yield; if (L.rooms[i].k) { lived(h, Rs[i], L.rooms[i], r, wood, rich); yield; } Rs[i].stands(L.rooms[i].k ? 2 : 3); }
  }
  K.done();
}
function boxQ(g, B, b) { const [u0, v0, u1, v1] = b, a = B(u0, v0, 0.03), c = B(u1, v0, 0.03), d = B(u1, v1, 0.03), e = B(u0, v1, 0.03); g.poly([a, c, d, e]); g.poly([c, B(u1, v0, 0), B(u1, v1, 0), d]); g.poly([B(u0, v0, 0), a, e, B(u0, v1, 0)]); g.poly([e, d, B(u1, v1, 0), B(u0, v1, 0)]); }

const ARMS = ['#9c2f2c', '#d3a945']; let arms = ARMS; // цвета короны на щитах и скатертях
const RUGS = [['#8c3f3a', '#d9b45a'], ['#3f5b7a', '#e6d8b4'], ['#5f7a4a', '#d9b45a'], ['#6b4a72', '#d9c49c'], ['#a8683c', '#efe0bc']];
let rugs = RUGS; // цвета ковров той страны, где сейчас герой
const read = (kind, seed) => ({ type: 'read', label: kind === 'book' ? 'Почитать книгу' : 'Прочитать записи', text: TEXTS[kind][seed % TEXTS[kind].length] });

/** Спальных мест должно хватить всей семье: добавляем кровати, а в тесноте — соломенные тюфяки. */
function berths(h, Rs, r, wood, rich) {
  const B = Rs[0].K.inn.beds, L = Rs.slice().sort((a, b) => (b.k > 0) - (a.k > 0) || (a.master ? 1 : 0) - (b.master ? 1 : 0)); if (!B) return;
  for (let have = B.reduce((a, b) => a + b.w, 0); have < h.people.length; have++) {
    let ok = null; if (rich > 0.3) for (const R of L) if (R.k && (ok = R.wall(1.0, 2.08, 0.6, (g) => F.bed(g, r, wood, 0), { front: 0, corner: true }))) break;
    if (!ok) for (const R of L) if ((ok = R.wall(0.85, 1.9, 0.17, (g) => F.pallet(g, r), { front: 0, corner: true, low: true }))) break; if (!ok) break;
  }
}
/** Обжитые верхние комнаты: столик, прялка, игрушки, вешалки, полки, корзины. */
function lived(h, R, rm, r, wood, rich) {
  const kids = h.people.filter((p) => p.child).length, master = R.master, third = rm.k === 2, books = ['scribe', 'teacher', 'merchant', 'knight'].includes(like(h.trade)) || rich > 0.75, col = r.pick(rugs);
  const area = (R.x1 - R.x0) * (R.z1 - R.z0); if (master && area > 11) R.nook(wood, rich > 0.45 ? col[0] : null); if (master && r.chance(0.55)) R.wall(1.15, 0.8, 0.9, (g) => F.spinningWheel(g, wood), { front: 0.3 }); if (!master && kids) { const q = R.center(0.95, 0.75, 0, (g) => F.toys(g, r), { pad: 0.12 }); void q; } if (!master && !kids && area > 11 && !third) R.nook(wood, null);
  R.hang(1.0, 1.2, (g) => F.pegs(g, r, 0.95), 1.72); if (r.chance(0.7)) R.wall(1.1, 0.3, 0.3, (g) => F.shelf(g, r, wood, 1.0, books ? 'books' : r.pick(['jars', 'dishes']), 0, 1 + (rich > 0.4 ? 1 : 0)), { lift: 1.35, solid: false, front: 0 });
  R.clutter(clamp(Math.round(area / (third ? 4.5 : 7)), 1, 6), third ? ['crate', 'barrel', 'sack', 'broom', 'chest', 'apples', 'linen'] : ['linen', 'yarn', 'stool', 'broom', 'chest', 'apples']); if (rich <= 0.5) R.hang(1.0, 0.5, (g) => F.herbs(g, r, 0.9), 2.25); else if (area > 16) R.hang(0.56, 0.5, (g) => F.picture(g, r), 1.65);
}
/** Обстановка обычного дома по ремеслу хозяина. Возвращает true для хозяйской спальни. */
function furnish(h, R, rm, r, wood, rich, L) {
  const kids = h.people.filter((p) => p.child).length, pair = h.people.length - kids > 1, t = like(h.trade), single = h.floors === 1, sleep = rm.k > 0 || (single && (rm.back || !rm.front)), day = rm.k === 0 && rm.front, books = ['scribe', 'teacher', 'merchant', 'knight'].includes(t) || rich > 0.75;
  const col = r.pick(rugs), bk = () => r.int(0, 99);
  if (day && !single || day && single) work(h, R, r, wood, t, L);
  if (rm.k > 0 || (single && sleep)) {
    const master = rm.k === 1 ? rm.front : single; const third = rm.k === 2;
    if (master) { R.wall(pair ? 1.6 : 1.0, 2.1, 0.6, (g) => F.bed(g, r, wood, pair ? (rich > 0.72 ? 2 : 1) : 0), { mid: !single, corner: single, front: 0 }); R.wall(0.95, 0.56, 0.6, (g) => F.chest(g, r, wood)); if (!single && rich > 0.3) R.wall(1.2, 0.56, 1.95, (g) => F.wardrobe(g, wood)); if (rich > 0.45) R.wall(0.72, 0.48, 0.8, (g) => { g.push().move(0, 0, 0.24); F.washstand(g, wood); g.pop(); }); } else {
      for (let i = 0; i < Math.max(1, Math.min(3, kids)); i++) R.wall(1.0, 2.08, 0.6, (g) => F.bed(g, r, wood, 0), { front: 0, corner: i === 0 }); R.wall(0.95, 0.56, 0.6, (g) => F.chest(g, r, wood)); if (third) { for (let i = 0; i < 2; i++) R.wall(0.62, 0.62, 0.7, (g) => { g.push().move(0, 0, 0.31); (r.chance(0.5) ? crate : barrel)(g, r); g.pop(); }); }
    }
    if (books && master) R.wall(1.14, 0.38, 2.05, (g) => F.bookcase(g, r, wood), { act: { ...read('book', bk()), z: 0.35, y: 1.2 } });
    const n = R.wall(0.5, 0.4, 0.62, (g) => { g.mat('planks', tint(wood, 1)); g.box(-0.2, 0, 0.02, 0.2, 0.6, 0.38, 'z', 0.75); }, { front: 0.2 }); if (n) R.candle(n, 0, 0.6, 0.2);
    if (rich > 0.35 || rm.k > 0) { const x = (R.x0 + R.x1) / 2, z = (R.z0 + R.z1) / 2, w = Math.min(2.2, (R.x1 - R.x0) * 0.45); const g = R.K.inn; g.push().move(x, R.y, z); F.rug(g, w, w * 0.66, ...col); g.pop(); R.matted = true; }
    if (rich > 0.5) R.hang(0.8, 1.2, (g) => F.tapestry(g, 0.8, 1.25, ...r.pick(rugs), r), 2.15); if (r.chance(0.5)) R.hang(0.4, 0.5, (g) => F.mirror(g), 1.55); if (!single) { F.extra?.(R, { h, rm, r, rich, single }); return master; }
  }
  if (rm.k === 0) {
    if (!day || single || !rm.front) { // кухня
      if (!L.shopKitchen) R.wall(1.15, 0.48, 1.9, (g) => F.cupboard(g, r, wood)); R.wall(1.2, 0.3, 0.3, (g) => F.shelf(g, r, wood, 1.1, r.pick(['dishes', 'jars']), 0, 2), { lift: 1.3, solid: false, front: 0, sides: 'blr' }); if (r.chance(0.6)) R.hang(1.0, 0.4, (g) => (r.chance(0.5) ? F.herbs : F.hams)(g, r, 0.95), 2.2);
      R.wall(0.62, 0.62, 0.85, (g) => { g.push().move(0, 0, 0.31); barrel(g, r); g.pop(); }, { corner: true, front: 0 }); R.wall(0.6, 0.55, 0.5, (g) => { g.push().move(0, 0, 0.28); sack(g, r); g.pop(); }, { front: 0 }); R.wall(0.4, 0.4, 0.3, (g) => { g.push().move(0, 0, 0.2); bucket(g); g.pop(); }, { front: 0, solid: false });
    }
    if (rm.front || single) { R.dining(wood, { w: rich > 0.6 ? 1.7 : 1.3, seat: rich > 0.6 ? col[0] : null, bench: rich < 0.4 }); if (rich > 0.7) { const g = R.K.inn, x = (R.x0 + R.x1) / 2, z = (R.z0 + R.z1) / 2; g.push().move(x, R.y + R.H, z); for (const p of F.chandelier(g, 0.42, 0.75, 5)) R.ctx.flame(R.K, x + p[0], R.y + R.H + p[1], z + p[2], 0.07, 'eve'); g.pop(); R.ctx.lamp(R.K, x, R.y + R.H - 0.8, z, { r: 8, c: [2.2, 1.2, 0.5], when: 'eve' }); } } else { R.center(1.1, 0.7, 0.76, (g) => { F.table(g, 1.1, 0.7, wood); F.meal(g, r, 0.6, 0.6); }, { pad: 0.45 }); }
    if (rich > 0.45 && rm.front) R.hang(0.9, 1.2, (g) => F.tapestry(g, 0.9, 1.3, ...r.pick(rugs), r), 2.2); if (r.chance(0.5)) R.hang(0.56, 0.5, (g) => F.picture(g, r), 1.65); F.extra?.(R, { h, rm, r, rich, single });
  }
}
/** Рабочее место мастера. */
function work(h, R, r, c, t, L) {
  const bk = r.int(0, 99), W = (kind) => R.workAt(R.wall(1.75, 0.72, 0.9, (g) => F.workbench(g, r, c, kind), { front: 0.7 }), 1.1), sh = (what, w = 1.1) => R.wall(w + 0.1, 0.3, 0.3, (g) => F.shelf(g, r, c, w, what, 0, 2), { lift: 1.25, solid: false, front: 0 });
  switch (t) {
    case 'baker': { const P = R.wall(1.75, 1.3, 1.6, (g) => F.oven(g, r), { front: 0.9, sides: 'blr' }); if (P) R.ctx.lamp(R.K, ...P.at(0, 1.0, 1.5), { r: 5, c: [2.2, 0.9, 0.3], when: 'always' }); R.workAt(P, 1.75); W('x'); sh('bread'); for (let i = 0; i < 2; i++) R.wall(0.6, 0.55, 0.5, (g) => { g.push().move(0, 0, 0.28); sack(g, r); g.pop(); }, { front: 0 }); break; }
    case 'weaver': R.workAt(R.wall(1.6, 1.7, 1.75, (g) => F.loom(g, r, c), { front: 0 }), 2.0); R.workAt(R.wall(1.0, 0.7, 0.9, (g) => F.spinningWheel(g, c)), 1.05); sh('cloth'); break;
    case 'potter': R.workAt(R.wall(0.95, 0.95, 0.7, (g) => F.pottersWheel(g, c)), 1.25); W('potter'); sh('dishes'); sh('dishes'); break;
    case 'carpenter': case 'cooper': case 'fletcher': case 'mason': W(t); R.wall(0.7, 0.7, 0.6, (g) => { g.push().move(0, 0, 0.34); (t === 'cooper' ? barrel : crate)(g, r); g.pop(); }, { front: 0 }); if (t === 'cooper') R.wall(0.7, 0.7, 0.85, (g) => { g.push().move(0, 0, 0.34); barrel(g, r); g.pop(); }, { front: 0 }); if (t === 'fletcher') R.wall(1.35, 0.25, 2, (g) => F.weaponRack(g, r, c)); sh('boxes'); break;
    case 'cobbler': W('cobbler'); sh('boots'); R.wall(0.45, 0.45, 0.4, (g) => { g.push().move(0, 0, 0.25); F.stool(g, c); g.pop(); }, { solid: false, front: 0 }); break;
    case 'tailor': W('tailor'); sh('cloth'); sh('cloth'); R.hang(0.4, 0.5, (g) => F.mirror(g), 1.5); break;
    case 'herbalist': W('herbalist'); sh('jars', 1.3); sh('jars'); R.hang(1.2, 0.4, (g) => F.herbs(g, r, 1.15), 2.25); R.hang(1.2, 0.4, (g) => F.herbs(g, r, 1.15), 2.25); R.wall(1.0, 0.36, 2, (g) => F.bookcase(g, r, c, 0.95, 1.8, 'jars'), { act: { ...read('book', bk), z: 0.35, y: 1.2 } }); break;
    case 'butcher': R.hang(1.4, 0.5, (g) => F.hams(g, r, 1.35), 2.3); R.hang(1.1, 0.5, (g) => F.hams(g, r, 1.05), 2.3); W('x'); R.wall(0.62, 0.62, 0.85, (g) => { g.push().move(0, 0, 0.31); barrel(g, r); g.pop(); }, { front: 0 }); break;
    case 'scribe': case 'teacher': { const P = R.wall(1.45, 1.4, 0.8, (g) => { g.push().move(0, 0, 1.0).rotY(Math.PI); F.desk(g, r, c); g.pop(); g.push().move(0, 0, 0.42); F.chair(g, c); g.pop(); }, { front: 0.4, act: { ...read('note', bk), z: 1.0, y: 0.8 } }); R.workAt(P, 0.42, true); if (P) R.ctx.lamp(R.K, ...P.at(0.55, 1.05, 1.2), { r: 4.5, c: [1.5, 0.8, 0.3], when: 'eve', flame: 0.07 }); for (let i = 0; i < 2; i++) R.wall(1.14, 0.38, 2.05, (g) => F.bookcase(g, r, c), { act: { ...read('book', bk + i * 7), z: 0.35, y: 1.2 } }); break; }
    case 'chandler': W('chandler'); sh('boxes'); sh('jars'); break;
    case 'guard': R.wall(1.05, 0.25, 2, (g) => F.weaponRack(g, r, c, 1.0)); R.hang(0.6, 0.7, (g) => F.shieldDeco(g, ...arms), 1.75); break;
    case 'knight': R.wall(0.6, 0.6, 1.9, (g) => F.armorStand(g, r)); R.wall(1.4, 0.25, 2, (g) => F.weaponRack(g, r, c)); R.hang(0.7, 0.8, (g) => F.shieldDeco(g, r.pick(['#3f5b7a', '#9c2f2c', '#3f6b4a']), '#e6d8b4', 1.15), 1.9); break;
    case 'merchant': { const D = R.wall(1.45, 1.4, 0.8, (g) => { g.push().move(0, 0, 1.0).rotY(Math.PI); F.desk(g, r, c); g.pop(); g.push().move(0, 0, 0.42); F.chair(g, c, '#7a2f2c'); g.pop(); }, { front: 0.4, act: { ...read('note', bk), z: 1.0, y: 0.8 } }); R.workAt(D, 0.42, true); for (let i = 0; i < 2; i++) R.wall(0.95, 0.56, 0.6, (g) => F.chest(g, r, c)); sh('cloth'); sh('bottles'); break; }
    case 'jeweler': { const P = W('jeweler'); if (P) R.candle(P, 0.6, 0.86, 0.3); R.wall(0.95, 0.56, 0.6, (g) => F.chest(g, r, c)); sh('boxes'); break; }
    case 'smith': W('mason'); R.wall(1.35, 0.25, 2, (g) => F.weaponRack(g, r, c)); break;
    case 'washer': for (let i = 0; i < 2; i++) R.wall(0.75, 0.75, 0.5, (g) => { g.push().move(0, 0, 0.36); F.washtub(g, r, i === 0); g.pop(); }, { front: 0.3 }); sh('cloth'); break;
    case 'fisher': for (let i = 0; i < 2; i++) R.wall(0.62, 0.62, 0.85, (g) => { g.push().move(0, 0, 0.31); barrel(g, r); g.pop(); }, { front: 0 }); R.wall(1.0, 0.56, 0.6, (g) => F.chest(g, r, c)); break;
    default: R.wall(0.95, 0.56, 0.6, (g) => F.chest(g, r, c)); sh('dishes'); if (r.chance(0.5)) R.wall(1.0, 0.7, 0.9, (g) => F.spinningWheel(g, c));
  }
  void L; void mixc; void TAU; void bench;
}

// ---------- таверна ----------
function* tavern(h, L, K, ctx, r, mk, c) {
  const R = mk({ k: 0, x0: -L.hx + T, x1: L.hx - T, z0: -L.hz + T, z1: L.hz - T, front: true, back: true }), g = ctx.inn, S = L.S, y = 0;
  // стойка в глубине зала, за ней — бочки и полки
  const bw = 5.2, bx = S * (L.hx - T - 1.5 - bw / 2) * 0.55, bz = -L.hz + T + 1.75; g.push().move(bx, y, bz); F.counter(g, bw, c); g.pop(); K.solid(bx - bw / 2 - 0.05, bz - 0.34, bx + bw / 2 + 0.05, bz + 0.34, 0, 1.04); R.busy.push(Object.assign([bx - bw / 2 - 0.1, -L.hz, bx + bw / 2 + 0.1, bz + 1.15], { hard: true }));
  g.push().move(bx - 1.3, 0, -L.hz + T); F.kegs(g, r, 1.9); g.pop(); K.solid(bx - 2.3, -L.hz + T, bx - 0.3, -L.hz + T + 0.85, 0, 1.6); g.push().move(bx + 1.0, 0, -L.hz + T); F.bookcase(g, r, c, 1.7, 2.1, 'bottles'); g.pop(); K.solid(bx + 0.1, -L.hz + T, bx + 1.9, -L.hz + T + 0.36, 0, 2.1);
  for (const x of [-1.9, -0.7, 0.9, 2.0]) F.mug(g, r, bx + x, 1.04, bz + r.range(-0.1, 0.15)); g.push().move(bx + 1.5, 1.04, bz); F.stuff(g, r, 'dishes', 0.6); g.pop(); for (const x of [-2.2, 2.3]) { g.push().move(bx + x, 1.04, bz); F.candle(g); g.pop(); ctx.flame(K, bx + x, 1.24, bz, 0.075, 'eve'); }
  for (let i = 0; i < 4; i++) { const x = bx - bw / 2 + 0.7 + i * (bw - 1.4) / 3; g.push().move(x, 0, bz + 0.72); F.stool(g, c); g.pop(); R.seat(x, bz + 0.72, Math.PI); }
  { const M = (x, z, ry) => R.mark('work', x, z, ry, {}); M(bx - 0.3, bz - 0.68, 0); M(bx + 1.6, bz - 0.68, 0); }
  yield;
  // длинные столы и круглые столики
  const bk = r.int(0, 99); for (let i = 0; i < 2; i++) R.dining(c, { w: 2.6, d: 0.85, bench: true, pad: 0.5 });
  for (let i = 0; i < 5; i++) { const P = R.center(1.75, 1.75, 0, (gg) => { F.roundTable(gg, 0.5, c); F.meal(gg, r, 0.5, 0.75); }, { pad: 0.32 }); if (!P) break; K.solidC(P.x, P.z, 0.48, 0, 0.76); for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + r.next(), x = P.x + Math.cos(a) * 0.74, z = P.z + Math.sin(a) * 0.74, ry = Math.atan2(P.x - x, P.z - z); g.push().move(x, 0, z).rotY(ry); F.chair(g, c); g.pop(); R.seat(x, z, ry); } R.candle(P, 0, 0.76, 0, 0.8); }
  yield;
  // помост музыкантов, трофеи, вывески
  const D = ctx.env?.city?.realm?.rooms?.decor; for (let i = 0; i < 3; i++) R.hang(D?.trophy ? 1.4 : 0.7, 0.8, (gg) => (D?.trophy || trophy)(gg), 2.35); for (let i = 0; i < 2; i++) R.hang(1.0, 1.3, (gg) => F.tapestry(gg, 1.0, 1.4, ...r.pick(rugs), r), 2.6); R.hang(0.7, 0.8, (gg) => F.shieldDeco(gg, ...arms), 2.1); R.wall(0.62, 0.62, 0.85, (gg) => { gg.push().move(0, 0, 0.31); barrel(gg, r); gg.pop(); }, { corner: true, front: 0 }); R.wall(1.14, 0.38, 2.05, (gg) => F.bookcase(gg, r, c), { act: { ...read('book', bk), z: 0.35, y: 1.2 } });
  const cy = L.floors[0].y1 - 0.2; for (const [x, z] of [[-3.6, 1.2], [3.6, 1.2]]) { g.push().move(x, cy, z); for (const p of F.chandelier(g, 0.62, 0.72, 8)) ctx.flame(K, x + p[0], cy + p[1], z + p[2], 0.075, 'hall'); g.pop(); ctx.lamp(K, x, cy - 0.75, z, { r: 10, c: [2.9, 1.6, 0.66], when: 'hall' }); }
  D?.tavern?.(R, { K, L, ctx, r, c }); R.stands(6);
  yield;
  // верх: коридор и комнаты постояльцев
  yield* upperRooms(h, L, K, ctx, r, c, (R2, i) => { R2.wall(1.0, 2.08, 0.6, (gg) => F.bed(gg, r, c, 0), { corner: true, front: 0, sides: i % 2 ? 'lrb' : 'rlb' }); R2.wall(0.95, 0.56, 0.6, (gg) => F.chest(gg, r, c)); const n = R2.wall(0.72, 0.48, 0.8, (gg) => { gg.push().move(0, 0, 0.24); F.washstand(gg, c); gg.pop(); }); if (n) R2.candle(n, -0.22, 0.8, 0.36, 0.8); R2.hang(0.56, 0.5, (gg) => F.picture(gg, r), 1.6); R2.wall(0.5, 0.5, 0.4, (gg) => { gg.push().move(0, 0, 0.27); F.chair(gg, c); gg.pop(); }, { solid: false, front: 0 }); });
}
function trophy(g) { g.mat('planks', '#6a4a32'); g.extrude([[0, -0.3], [0.17, -0.12], [0.17, 0.14], [-0.17, 0.14], [-0.17, -0.12]], 0, 0.03); g.mat('plain', '#8a5f3c'); g.push().move(0, -0.02, 0.03).rotX(0.35); g.cyl(0, -0.05, 0.09, 0.09, 0.075, 0.2, 7, { smooth: true }); g.blob(0, 0.17, 0.17, 0.075, 0.075, 0.13, 1, 0.03, { range: () => 0 }); for (const s of [-1, 1]) g.octa(s * 0.11, 0.2, 0.1, 0.05, 0.025); g.mat('plain', '#17120e'); g.octa(0, 0.155, 0.29, 0.025); for (const s of [-1, 1]) g.octa(s * 0.06, 0.2, 0.2, 0.014); g.mat('beam', '#d9c49c'); for (const s of [-1, 1]) { const p = [[0.04, 0.22, 0.1], [0.16, 0.4, 0.06], [0.2, 0.62, 0.12], [0.14, 0.8, 0.18]].map(([x, y, z]) => [x * s, y, z]); for (let i = 1; i < 4; i++) g.beam(p[i - 1], p[i], 0.03, 0.03, [0, 0, 1], false); g.beam(p[1], [p[1][0] + s * 0.13, p[1][1] + 0.1, 0.12], 0.022, 0.022, [0, 0, 1], false); g.beam(p[2], [p[2][0] + s * 0.12, p[2][1] + 0.12, 0.16], 0.02, 0.02, [0, 0, 1], false); } g.pop(); }
/** Верхний этаж больших домов: коридор вдоль, двери по обе стороны. */
export function* upperRooms(h, L, K, ctx, r, c, fill, front = 4, back = 4) {
  const f = L.floors[1], y = f.y0, S = L.S, x0 = -L.hx + T, x1 = L.hx - T, z0 = f.zb + T, z1 = f.zf - T, run = L.stair.runs[0], za = run.zB - 1.45, zb = run.zB - 0.02, H = f.y1 - 0.2, g = ctx.inn, W = L.walls[1];
  const mat = (gg) => gg.mat('plaster', '#e2d4b6'), fb = tint(h.beam, 1.25), sx0 = S > 0 ? x0 : L.stair.x1 + 0.08, sx1 = S > 0 ? L.stair.x0 - 0.08 : x1;
  const winOf = (s) => W[s].holes.filter((o) => o.kind === 'win' || o.kind === 'door').map((o) => { const w = W[s], a = s === 'f' ? w.a[0] + o.u : s === 'b' ? w.a[0] - o.u - o.w : s === 'r' ? w.a[1] - o.u - o.w : w.a[1] + o.u; return [a - 0.12, a + o.w + 0.12]; }), wn = { f: winOf('f'), b: winOf('b'), l: winOf('l'), r: winOf('r') };
  // границы комнат подгоняем под простенки между окнами
  const cuts = (a, b, n, wins) => { const q = [a]; for (let i = 1; i < n; i++) { let u = lerp(a, b, i / n); for (const [p, s] of wins) if (u > p - 0.1 && u < s + 0.1) u = u - p < s - u ? p - 0.12 : s + 0.12; q.push(u); } q.push(b); return q; };
  const row = function* (a, b, n, zc, side) { // side −1: комнаты у задней стены
    const q = cuts(a, b, n, side < 0 ? wn.b : wn.f), holes = []; for (let i = 0; i < n; i++) holes.push({ u: (q[i] + q[i + 1]) / 2 - 0.45 - a, v: y, w: 0.9, h: 2.0, kind: 'open' }); K.wall([a, zc + 0.05], [b, zc + 0.05], y, H, { t: 0.1, inn: mat, both: true, holes });
    for (let i = 0; i < n; i++) {
      yield; const dx = (q[i] + q[i + 1]) / 2; g.mat('beam', fb); for (const e of [-1, 1]) for (const b2 of [[dx - 0.54, y, dx - 0.45, y + 2.09], [dx + 0.45, y, dx + 0.54, y + 2.09], [dx - 0.45, y + 2.0, dx + 0.45, y + 2.09]]) g.box(b2[0], b2[1], zc + (e > 0 ? 0.05 : -0.08), b2[2], b2[3], zc + (e > 0 ? 0.08 : -0.05), e > 0 ? 'z' : 'Z');
      ctx.door(K, dx + 0.45 * side, zc, side < 0 ? 0 : Math.PI, { w: 0.9, h: 2.0, y, color: tint(c, 0.95), sw: 1, title: h.id === 'tavern' ? 'Комната постояльцев' : '' });
      if (i) { K.wall([q[i] + 0.05, side < 0 ? zc - 0.05 : z1], [q[i] + 0.05, side < 0 ? z0 : zc + 0.05], y, H, { t: 0.1, inn: mat, both: true }); }
      const rz0 = side < 0 ? z0 : zc + 0.05, rz1 = side < 0 ? zc - 0.05 : z1, busy = [[dx - 0.6, side < 0 ? rz1 - 1.15 : rz0, dx + 0.6, side < 0 ? rz1 : rz0 + 1.15]]; const hq = L.hearth; busy.push([Math.min(hq.x, hq.x + S * 1.3), hq.z - 0.95, Math.max(hq.x, hq.x + S * 1.3), hq.z + 0.95]);
      const R = new Room(K, ctx, r, { x0: q[i] + (i ? 0.05 : 0), x1: q[i + 1] - (i < n - 1 ? 0.05 : 0), z0: rz0, z1: rz1, y, H: H - y, busy, win: { f: side > 0 ? wn.f : [], b: side < 0 ? wn.b : [], l: i === 0 ? wn.l : [], r: i === n - 1 ? wn.r : [] }, k: 1 }); fill(R, i, side);
    }
  };
  yield; yield* row(x0, x1, back, za, -1); yield* row(sx0, sx1, front, zb, 1); if (S > 0) K.wall([sx1, z1], [sx1, zb + 0.05], y, H, { t: 0.1, inn: mat, both: true }); else K.wall([sx0 + 0.1, z1], [sx0 + 0.1, zb + 0.05], y, H, { t: 0.1, inn: mat, both: true });
  for (const x of [lerp(x0, x1, 0.25), lerp(x0, x1, 0.7)]) { g.push().move(x + 1.3, y + 1.65, za + 0.06); F.wallLantern(g); g.pop(); ctx.lamp(K, x + 1.3, y + 1.6, za + 0.45, { r: 6, c: [1.6, 0.85, 0.35], when: 'eve' }); }
  g.push().move((x0 + x1) / 2, y, (za + zb) / 2); F.rug(g, (x1 - x0) * 0.8, 0.8, '#7a3f34', '#d9b45a'); g.pop();
}

// ---------- ратуша ----------
function* townHall(h, L, K, ctx, r, mk, c) {
  const R = mk({ k: 0, x0: -L.hx + T, x1: L.hx - T, z0: -L.hz + T, z1: L.hz - T, front: true, back: true }), g = ctx.inn, zb = -L.hz + T;
  // судейский помост напротив входа
  g.mat('planks', '#8a6340'); g.box(-3.4, 0, zb, 3.4, 0.3, zb + 2.6, 'yz'); K.solid(-3.4, zb, 3.4, zb + 2.6, 0, 0.3, { floor: true }); g.push().move(0, 0.3, zb + 1.55); F.table(g, 3.4, 0.9, '#74512f', 0.82); g.mat('fabric', arms[0]); g.box(-1.75, 0.35, 0.46, 1.75, 0.84, 0.47); g.box(-1.75, 0.82, -0.2, 1.75, 0.835, 0.47); g.pop(); K.solid(-1.7, zb + 1.1, 1.7, zb + 2.0, 0, 1.12);
  for (const x of [-1.15, 0, 1.15]) { g.push().move(x, 0.3, zb + 0.72); F.chair(g, '#74512f', arms[0]); g.pop(); K.act(x, 0.77, zb + 0.72, { type: 'sit', label: 'Сесть', ry: 0 }); ctx.work?.push({ x: h.rect.wx(x, zb + 0.72), y: h.y + 0.3, z: h.rect.wz(x, zb + 0.72), yaw: h.rect.r, sit: true }); } for (const x of [-1.4, 1.4]) { g.push().move(x, 1.12, zb + 1.55); F.candle(g); g.pop(); ctx.flame(K, x, 1.32, zb + 1.55, 0.075, 'eve'); } K.act(0, 1.15, zb + 1.95, { ...read('law', 0), label: 'Прочитать законы' });
  R.busy.push(Object.assign([-3.5, zb, 3.5, zb + 3.2], { hard: true })); g.push().move(0, 2.95, zb); F.tapestry(g, 1.7, 2.0, ...arms, { int: () => 1 }); g.pop(); for (const s of [-1, 1]) { g.push().move(s * 1.9, 2.3, zb); F.shieldDeco(g, ...arms, 1.3); g.pop(); }
  yield;
  // скамьи для горожан
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const x = s * 2.6, z = 0.3 + i * 1.25; if (R.hit([x - 1.25, z - 0.2, x + 1.25, z + 0.2])) continue; g.push().move(x, 0, z); F.longBench(g, 2.5, c); g.pop(); K.solid(x - 1.25, z - 0.15, x + 1.25, z + 0.15, 0, 0.44); R.busy.push(Object.assign([x - 1.3, z - 0.3, x + 1.3, z + 0.3], { hard: true })); for (const u of [-0.8, 0, 0.8]) R.seat(x + u, z, Math.PI); }
  g.push().move(0, 0, 0.8); F.rug(g, 1.9, 6.2, '#7a2f2c', '#d3a945'); g.pop(); for (let i = 0; i < 4; i++) R.wall(1.25, 0.38, 2.15, (gg) => F.bookcase(gg, r, c, 1.2, 2.1), { act: { ...read(i % 2 ? 'book' : 'note', i * 3 + 1), z: 0.35, y: 1.2 }, sides: 'lrb' }); R.wall(0.6, 0.6, 1.9, (gg) => F.armorStand(gg, r)); R.wall(0.6, 0.6, 1.9, (gg) => F.armorStand(gg, r));
  const cy = L.floors[0].y1 - 0.2; for (const x of [-4.4, 4.4]) { g.push().move(x, cy, 0.6); for (const p of F.chandelier(g, 0.6, 0.8, 8)) ctx.flame(K, x + p[0], cy + p[1], 0.6 + p[2], 0.075, 'eve'); g.pop(); ctx.lamp(K, x, cy - 0.8, 0.6, { r: 10, c: [2.7, 1.5, 0.64], when: 'eve' }); }
  ctx.env?.city?.realm?.rooms?.decor?.hall?.(R, { K, L, ctx, r, c }); R.stands(4);
  yield* upperRooms(h, L, K, ctx, r, c, (R2, i, side) => { R2.wall(1.45, 1.4, 0.8, (gg) => { gg.push().move(0, 0, 1.0).rotY(Math.PI); F.desk(gg, r, c); gg.pop(); gg.push().move(0, 0, 0.42); F.chair(gg, c, '#38506b'); gg.pop(); }, { front: 0.4, act: { ...read('note', i * 2 + (side > 0 ? 5 : 0)), z: 1.0, y: 0.8 } }); R2.wall(1.14, 0.38, 2.05, (gg) => F.bookcase(gg, r, c), { act: { ...read('book', i * 5 + side), z: 0.35, y: 1.2 } }); R2.wall(0.95, 0.56, 0.6, (gg) => F.chest(gg, r, c)); R2.hang(0.8, 1.2, (gg) => F.tapestry(gg, 0.8, 1.2, ...r.pick(rugs), r), 2.0); }, 3, 3);
}
// ---------- казарма ----------
function* barracks(h, L, K, ctx, r, mk, c) {
  const R = mk({ k: 0, x0: -L.hx + T, x1: L.hx - T, z0: -L.hz + T, z1: L.hz - T, front: true, back: true }), g = ctx.inn;
  for (let i = 0; i < 3; i++) R.wall(1.65, 0.25, 2, (gg) => F.weaponRack(gg, r, c, 1.6)); for (let i = 0; i < 4; i++) R.wall(0.6, 0.6, 1.9, (gg) => F.armorStand(gg, r)); for (let i = 0; i < 3; i++) R.hang(0.65, 0.8, (gg) => F.shieldDeco(gg, ...arms, 1.1), 1.9);
  R.workAt(R.wall(1.45, 1.4, 0.8, (gg) => { gg.push().move(0, 0, 1.0).rotY(Math.PI); F.desk(gg, r, c); gg.pop(); gg.push().move(0, 0, 0.42); F.chair(gg, c); gg.pop(); }, { front: 0.4, act: { ...read('guard', 0), z: 1.0, y: 0.8, label: 'Прочитать журнал стражи' } }), 0.42, true); for (let i = 0; i < 2; i++) R.dining(c, { w: 2.4, d: 0.8, bench: true, pad: 0.5 }); for (let i = 0; i < 3; i++) R.wall(0.62, 0.62, 0.85, (gg) => { gg.push().move(0, 0, 0.31); (i ? barrel : crate)(gg, r); gg.pop(); }, { front: 0 });
  const cy = L.floors[0].y1 - 0.2; for (const x of [-3.6, 3.6]) { g.push().move(x, cy, 0.4); for (const p of F.chandelier(g, 0.55, 0.62, 6)) ctx.flame(K, x + p[0], cy + p[1], 0.4 + p[2], 0.075, 'eve'); g.pop(); ctx.lamp(K, x, cy - 0.65, 0.4, { r: 9, c: [2.4, 1.3, 0.55], when: 'eve' }); }
  ctx.env?.city?.realm?.rooms?.decor?.barracks?.(R, { K, L, ctx, r, c }); R.stands(5);
  yield;
  // спальня стражи: ряды коек
  const R2 = mk({ k: 1, x0: -L.hx + T, x1: L.hx - T, z0: -L.hz + T, z1: L.floors[1].zf - T, front: true, back: true }); for (let i = 0; i < 10; i++) { R2.wall(1.0, 2.08, 0.6, (gg) => F.bed(gg, r, c, 0, i % 2 ? '#7d2f2a' : '#6b5a48'), { front: 0.3, sides: i % 2 ? 'bf' : 'fb' }); } for (let i = 0; i < 6; i++) R2.wall(0.95, 0.56, 0.6, (gg) => F.chest(gg, r, c), { front: 0.2 }); const y1 = L.floors[1].y0; for (const x of [-4, 3]) { const zz = -L.hz + T; g.push().move(x, y1 + 1.6, zz); F.wallLantern(g); g.pop(); ctx.lamp(K, x, y1 + 1.55, zz + 0.45, { r: 7, c: [1.6, 0.85, 0.35], when: 'eve' }); }
}
