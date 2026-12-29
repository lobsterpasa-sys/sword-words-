// Тропинки деревни, хутора, лагеря: где там можно пройти и короткая сеть дорожек между делами жителей.
// Место заливается клетками по 26–30 см (высоты, лестницы и настилы учтены), от каждого дела ищется дорога к уже протоптанному,
// потом клетки сжимаются в узлы и отрезки — тот же вид сети, что у столиц (tools/bake/people.mjs).
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1], HC = 1.5, { floor, hypot, max, min, abs, ceil, round } = Math;

class Heap { constructor() { this.k = []; this.v = []; } get n() { return this.k.length; } push(k, v) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; } pop() { const K = this.k, V = this.v, r = V[0]; this.top = K[0]; const k = K.pop(), v = V.pop(), n = K.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return r; } }

export class Trails {
  /** ground(x, z) — земля; col — преграды места; wet(x, z, y) — вода; dear(x, z) — нежелательно (грядки, загоны); ways — [{p: Path, hw}]; shut — прямоугольники закрытых домов. */
  constructor({ R, ground, col, wet = () => false, dear = () => 0, ways = [], shut = [], caves = [], s = R > 50 ? 0.3 : 0.26 }) {
    Object.assign(this, { R, ground, wet, dear, ways, shut, caves, s }); this.n = ceil(2 * R / s); this.head = new Int32Array(this.n * this.n).fill(-1); this.next = []; this.I = []; this.J = []; this.Y = []; this.D = []; this.C = []; this.nb = null; this.no = new Uint8Array(this.n * this.n); this.hash = new Map(); this.links = new Map(); this.marks = new Map(); this.hop = new Map(); // hop — лестницы: клетка → клетка на другом ярусе
    for (const c of col) this.addSolid(c);
  }
  addSolid(c) { if (c.off) return; let x0, x1, z0, z1; if (c.t === 2) { x0 = c.x - c.r; x1 = c.x + c.r; z0 = c.z - c.r; z1 = c.z + c.r; } else { const C = c.rect.corners(0); x0 = min(...C.map((q) => q[0])); x1 = max(...C.map((q) => q[0])); z0 = min(...C.map((q) => q[1])); z1 = max(...C.map((q) => q[1])); } const e = 0.6; for (let i = floor((x0 - e) / HC); i <= floor((x1 + e) / HC); i++) for (let j = floor((z0 - e) / HC); j <= floor((z1 + e) / HC); j++) { const k = i * 8192 + j; let l = this.hash.get(k); if (!l) this.hash.set(k, l = []); l.push(c); } }
  near(x, z) { return this.hash.get(floor(x / HC) * 8192 + floor(z / HC)) || []; }
  static dist(c, x, z) { return c.t === 2 ? hypot(c.x - x, c.z - z) - c.r : c.rect.dist(x, z); }
  static top(c, x, z) { if (c.t !== 1) return c.y1; const R = c.rect, v = min(R.hz, max(-R.hz, R.lz(x, z))); return c.ya + (c.yb - c.ya) * (v + R.hz) / (2 * R.hz); }
  /** Карта пещеры в этой точке: { f: пол, c: свод, d: до породы, rock, cut } или null — здесь пещеры нет. */
  den(x, z) { for (const g of this.caves) { const i = floor((x - g.x) / g.cell), j = floor((z - g.z) / g.cell); if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) continue; const o = j * g.nx + i, k = g.kind[o]; if (!(k & 3)) continue; return { f: g.y + g.fl[o], c: g.ce[o] > 90 ? 1e9 : g.y + g.ce[o], d: g.dist[o], top: g.roof[o] < -90 ? 1e9 : g.y + g.roof[o], rock: (k & 3) === 2, cut: !!(k & 4) }; } return null; }
  /** Опора под ногами не выше lim. */
  floor(x, z, lim) { let b = this.ground(x, z); const g = this.caves.length ? this.den(x, z) : null; if (b > lim + 0.6 || (g && g.cut && lim < g.top)) b = -1e9; if (g && !g.rock && g.f <= lim && g.f > b && lim < g.c) b = g.f; for (const c of this.near(x, z)) { const t = Trails.top(c, x, z); if (t <= lim && t > b && Trails.dist(c, x, z) <= 0.17) b = t; } return b; }
  open(x, y, z, r = 0.18) { if (this.caves.length) { const g = this.den(x, z); if (g && y < g.top - 0.5 && (g.rock ? y > g.f - 3 : y < g.c && (g.d < min(r, 0.42) + 0.1 || g.c - g.f < 1.75))) return false; } for (const c of this.near(x, z)) { if (c.t === 1 || c.y1 < y + 0.43 || c.y0 > y + 1.62) continue; if (Trails.dist(c, x, z) < r) return false; } return true; }
  x(i) { return -this.R + (i + 0.5) * this.s; } cell(v) { return floor((v + this.R) / this.s); }
  get count() { return this.I.length; }
  at(k) { return [this.x(this.I[k]), this.Y[k], this.x(this.J[k])]; }

  // ---------- заливка ----------
  add(i, j, y, x, z, g) { const k = this.I.length, q = j * this.n + i; this.I.push(i); this.J.push(j); this.Y.push(y); this.D.push(y > g + 0.12 || y < g - 0.3 ? 1 : 0); this.next.push(this.head[q]); this.head[q] = k; let c = 1; for (const w of this.ways) { const d = w.p.dist(x, z).d; if (d < w.hw + 0.2) { c = 0.62; break; } if (d < w.hw + 1.4) c = 0.8; } c += this.dear(x, z); if (!this.open(x, y, z, 0.5)) c += 0.55; if (!this.open(x, y, z, 0.28)) c += 1.2; this.C.push(c); return k; }
  have(i, j, y, e = 0.34) { for (let k = this.head[j * this.n + i]; k >= 0; k = this.next[k]) if (abs(this.Y[k] - y) < e) return k; return -1; }
  /** Можно ли встать на клетку, придя с высоты y. */
  test(i, j, y) {
    const n = this.n; if (i < 1 || j < 1 || i >= n - 1 || j >= n - 1) return -1; const h = this.have(i, j, y); if (h >= 0) return h; const x = this.x(i), z = this.x(j); if (hypot(x, z) > this.R - 0.5) return -1; const f = this.floor(x, z, y + 0.42); if (f < y - 0.62) return -1; const h2 = this.have(i, j, f, 0.05); if (h2 >= 0) return h2;
    if (this.wet(x, z, f)) return -1; for (const r of this.shut) if (r.dist(x, z) < 0.12 && f < r.top) return -1; if (!this.open(x, f, z)) return -1; const g = this.ground(x, z), u = this.caves.length ? this.den(x, z) : null; if (!(u && !u.rock && f < u.c && (u.cut || f < g - 0.5)) && f <= g + 0.05 && hypot(this.ground(x + 0.4, z) - this.ground(x - 0.4, z), this.ground(x, z + 0.4) - this.ground(x, z - 0.4)) / 0.8 > 0.95) return -1; return this.add(i, j, f, x, z, g);
  }
  /** ladders — [[x, y, z], [x, y, z]]: низ и верх приставных лестниц; points — дела: остаётся тот кусок, где их больше. */
  flood(seeds, ladders = [], points = []) {
    const Q = [], go = (P) => { for (const [x, z, y] of P) { const k = this.find(x, z, y ?? this.ground(x, z), 4, true); if (k >= 0) Q.push(k); } spread(); }, seen = new Set(), spread = () => { for (const k of Q) seen.add(k); while (Q.length) { const k = Q.pop(), i = this.I[k], j = this.J[k], y = this.Y[k]; for (let e = 0; e < 4; e++) { const m = this.test(i + DX[e], j + DZ[e], y); if (m >= 0 && !seen.has(m)) { seen.add(m); Q.push(m); } } } }; go(seeds); go(ladders.flatMap(([a, b]) => [[a[0], a[2], a[1]], [b[0], b[2], b[1]]]));
    const N = this.count, nb = this.nb = new Int32Array(N * 8).fill(-1); for (let k = 0; k < N; k++) for (let e = 0; e < 8; e++) { if (e > 3 && (nb[k * 8 + (DX[e] > 0 ? 0 : 1)] < 0 || nb[k * 8 + (DZ[e] > 0 ? 2 : 3)] < 0)) continue; let b = -1, bd = 0.43; for (let m = this.head[(this.J[k] + DZ[e]) * this.n + this.I[k] + DX[e]]; m >= 0; m = this.next[m]) { const d = abs(this.Y[m] - this.Y[k]); if (d < bd) { bd = d; b = m; } } nb[k * 8 + e] = b; }
    for (const [a, b] of ladders) { const A = this.find(a[0], a[2], a[1], 4), B = this.find(b[0], b[2], b[1], 4); if (A < 0 || B < 0 || A === B) continue; for (const [p, q] of [[A, B], [B, A]]) { let l = this.hop.get(p); if (!l) this.hop.set(p, l = []); if (!l.includes(q)) l.push(q); } }
    // только один связный кусок — тот, где больше всего дел: остальное — островки за заборами
    const part = new Int32Array(N).fill(-1), size = []; for (let a = 0; a < N; a++) { if (part[a] >= 0) continue; const q = [a], c = size.length; part[a] = c; let n = 0; while (q.length) { const k = q.pop(); n++; for (let e = 0; e < 8; e++) { const m = nb[k * 8 + e]; if (m >= 0 && part[m] < 0) { part[m] = c; q.push(m); } } for (const m of this.hop.get(k) || []) if (part[m] < 0) { part[m] = c; q.push(m); } } size.push(n); }
    const votes = size.map((n) => n / 1e5); for (const [x, y, z] of points) { const k = this.find(x, z, y, 3); if (k >= 0) votes[part[k]]++; } const best = votes.indexOf(max(...votes)); const ok = this.ok = new Uint8Array(N); for (let k = 0; k < N; k++) ok[k] = part[k] === best ? 1 : 0; this.G = new Float64Array(N); this.F = new Int32Array(N); this.S = new Uint32Array(N); this.st = 0; return this;
  }
  /** Ближайшая клетка к точке: не дальше r клеток и не выше dy. */
  find(x, z, y, r = 5, make = false, dy = 0.9) {
    const i = this.cell(x), j = this.cell(z); let b = -1, bd = 1e9; for (let q = 0; q <= r; q++) { for (let a = -q; a <= q; a++) for (let c = -q; c <= q; c++) { if (max(abs(a), abs(c)) !== q) continue; const u = i + a, v = j + c; if (u < 0 || v < 0 || u >= this.n || v >= this.n) continue; if (make && b < 0) { const m = this.test(u, v, y); if (m >= 0) return m; continue; } for (let k = this.head[v * this.n + u]; k >= 0; k = this.next[k]) { if (this.ok && !this.ok[k]) continue; const h = abs(this.Y[k] - y); if (h > dy) continue; const d = hypot(this.x(u) - x, this.x(v) - z) + h; if (d < bd) { bd = d; b = k; } } } if (b >= 0 && q * this.s > bd) break; } return b;
  }

  /** Видно ли точку на уровне груди: стены и шкафы закрывают, стол и кровать — нет. */
  see(x0, z0, x1, z1, y) { const L = hypot(x1 - x0, z1 - z0), n = ceil(L / 0.09); for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (this.caves.length) { const g = this.den(x, z); if (g && g.rock && y < g.top - 0.5) return false; } for (const c of this.near(x, z)) if (c.t !== 1 && c.y0 < y + 1 && c.y1 > y + 1.05 && Trails.dist(c, x, z) < 0.03) return false; } return true; }
  /** Ближайшая к точке клетка, с которой видно цель [X, Z]: чтобы не подходить к кровати через стену. */
  by(x, z, y, R, X = x, Z = z) { const i = this.cell(x), j = this.cell(z), m = ceil(R / this.s), Q = []; for (let a = -m; a <= m; a++) for (let c = -m; c <= m; c++) { const u = i + a, v = j + c; if (u < 0 || v < 0 || u >= this.n || v >= this.n) continue; for (let k = this.head[v * this.n + u]; k >= 0; k = this.next[k]) { const h = abs(this.Y[k] - y), d = hypot(this.x(u) - x, this.x(v) - z); if (this.ok[k] && h < 0.9 && d <= R) Q.push([d + h + (this.C[k] > 1.7 ? 0.25 : 0), k]); } } Q.sort((a, b) => a[0] - b[0]); for (const [, k] of Q) if (this.see(this.x(this.I[k]), this.x(this.J[k]), X, Z, this.Y[k])) return k; return -1; }

  // ---------- дорога по клеткам ----------
  /** Дейкстра от клетки a; stop(k) — дошли; возвращает конец или −1. Стоимость в this.G, предки в this.F. */
  search(a, stop, lim = 1e9, cheap = null) {
    const { G, F, S, C, nb, s } = this, st = ++this.st, H = new Heap(); G[a] = 0; F[a] = -1; S[a] = st; H.push(0, a); while (H.n) { const k = H.pop(), g = H.top; if (g > G[k] + 1e-9) continue; if (stop(k, g)) return k; if (g > lim) return -1; for (let e = 0; e < 8; e++) { const m = nb[k * 8 + e]; if (m < 0) continue; const c = (C[k] + C[m]) * 0.5 * (e > 3 ? 1.4142 : 1) * s * (cheap && cheap.has(m) ? 0.5 : 1) + abs(this.Y[m] - this.Y[k]) * 0.6, q = g + c; if (S[m] !== st || q < G[m] - 1e-9) { S[m] = st; G[m] = q; F[m] = k; H.push(q, m); } } for (const m of this.hop.get(k) || []) { const q = g + 3 + abs(this.Y[m] - this.Y[k]) * 2; if (S[m] !== st || q < G[m] - 1e-9) { S[m] = st; G[m] = q; F[m] = k; H.push(q, m); } } } return -1;
  }
  trace(k) { const o = []; for (; k >= 0; k = this.F[k]) o.push(k); return o; }
  link(P) { const L = this.links; for (let i = 0; i < P.length; i++) { let l = L.get(P[i]); if (!l) L.set(P[i], l = new Set()); if (i) l.add(P[i - 1]); if (i + 1 < P.length) l.add(P[i + 1]); } }
  /** Протоптать: от точек дел к уже имеющимся тропам. K — клетки дел, первая — начало. */
  tread(K) {
    const L = this.links; if (!K.length) return; if (!L.size) this.link([K[0]]); const c0 = this.at(K[0]), D = K.map((k) => [hypot(this.x(this.I[k]) - c0[0], this.x(this.J[k]) - c0[2]), k]).sort((a, b) => a[0] - b[0]); for (const [, k] of D) { this.marks.set(k, 1); if (L.has(k)) continue; const e = this.search(k, (m) => m !== k && L.has(m)); if (e >= 0) this.link(this.trace(e)); }
  }
  /** Длина дороги по протоптанному от клетки a до всех остальных. */
  along(a) { const G = new Map([[a, 0]]), H = new Heap(), { s } = this; H.push(0, a); while (H.n) { const k = H.pop(), g = H.top; if (g > G.get(k) + 1e-9) continue; for (const m of this.links.get(k) || []) { const q = g + hypot(this.I[m] - this.I[k], this.J[m] - this.J[k]) * s, o = G.get(m); if (o === undefined || q < o - 1e-9) { G.set(m, q); H.push(q, m); } } } return G; }
  /** Срезать лишние крюки: где по тропам вдвое дальше, чем напрямик, протаптывается ещё одна. */
  shorten(K, k0 = 1.45, far = 60) {
    let n = 0; const U = [...new Set(K)]; for (const a of U) { let A = this.along(a); const w = new Map(); this.search(a, () => false, far); const st = this.st; for (const b of U) if (b !== a && this.S[b] === st) w.set(b, [this.G[b], null]); const T = [...w].sort((p, q) => p[1][0] - q[1][0]); const P = T.map(([b]) => [b, this.trace(b)]); for (const [b, p] of P) { const have = A.get(b) ?? 1e9; let L = 0; for (let i = 1; i < p.length; i++) L += hypot(this.I[p[i]] - this.I[p[i - 1]], this.J[p[i]] - this.J[p[i - 1]]) * this.s; if (have > L * k0 + 3) { this.link(p); A = this.along(a); n++; } } } return n;
  }

  // ---------- узлы и отрезки ----------
  step(k, i, j) { const a = i - this.I[k], b = j - this.J[k]; if (!a && !b) return k; for (let e = 0; e < 8; e++) if (DX[e] === a && DZ[e] === b) return this.nb[k * 8 + e]; return -1; }
  /** Стоимость прямой между клетками; −1 — не пройти. */
  line(a, b) { const x0 = this.I[a] + 0.5, z0 = this.J[a] + 0.5, x1 = this.I[b] + 0.5, z1 = this.J[b] + 0.5, L = hypot(x1 - x0, z1 - z0), n = max(1, ceil(L * 3)); let k = a, c = 0; const px = -(z1 - z0) / (L || 1) * 0.4, pz = (x1 - x0) / (L || 1) * 0.4; for (let e = 1; e <= n; e++) { const t = e / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; k = this.step(k, floor(x), floor(z)); if (k < 0) return -1; c += this.C[k]; if (e < n) for (const w of [-1, 1]) if (this.step(k, floor(x + px * w), floor(z + pz * w)) < 0) return -1; } return k === b ? c / n * L * this.s : -1; }
  graph() {
    const L = this.links, id = new Map(), out = { X: [], Y: [], Z: [], W: [], leaf: [], E: [] }, node = (k) => { let q = id.get(k); if (q === undefined) { q = out.X.length; id.set(k, q); out.X.push(this.x(this.I[k])); out.Y.push(this.Y[k]); out.Z.push(this.x(this.J[k])); out.W.push(this.D[k] ? 0.3 : 0); out.leaf.push(0); } return q; }, hard = (k) => L.get(k).size !== 2 || this.marks.has(k) || this.hop.has(k), done = new Set(), E = new Map();
    const edge = (a, b, d) => { if (a === b) return; const k = min(a, b) * 65536 + max(a, b), o = E.get(k); if (o === undefined || d < o) E.set(k, d); };
    for (const [k, l] of L) { if (!hard(k)) continue; for (const m of l) { const key = k * 1e7 + m; if (done.has(key)) continue; const P = [k, m]; let a = k, b = m; while (!hard(b)) { const nx = [...L.get(b)].find((q) => q !== a); if (nx === undefined) break; a = b; b = nx; P.push(b); if (b === k) break; } done.add(key); done.add(b * 1e7 + a); if (P.length === 2 && this.hop.get(k)?.includes(m)) { const a = node(k), c = node(m); out.W[a] = out.W[c] = 0.3; edge(a, c, 3 + abs(out.Y[a] - out.Y[c])); } else this.chain(P, node, edge, out); } }
    for (const [k, d] of E) out.E.push([floor(k / 65536), k % 65536, d]); const deg = new Uint16Array(out.X.length); for (const [a, b] of out.E) { deg[a]++; deg[b]++; } for (const [k, q] of id) if (this.marks.has(k) && deg[q] < 2) out.leaf[q] = 1; this.id = id; return out;
  }
  /** Цепочка клеток между развилками: спрямляем, где прямая не хуже. */
  chain(P, node, edge, out) {
    const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + (this.C[P[i]] + this.C[P[i - 1]]) * 0.5 * hypot(this.I[P[i]] - this.I[P[i - 1]], this.J[P[i]] - this.J[P[i - 1]]) * this.s); const K = [0]; let i = 0; while (i + 1 < P.length) { let j = i + 1; const lim = min(P.length - 1, i + 90); for (let k = lim; k > i + 1; k = k - i > 12 ? k - 3 : k - 1) { if (this.D[P[k]] !== this.D[P[i]]) continue; const c = this.line(P[i], P[k]); if (c >= 0 && c <= (S[k] - S[i]) * 1.04 + 0.05) { j = k; break; } } K.push(j); i = j; }
    let a = node(P[0]); for (let q = 1; q < K.length; q++) { const b = node(P[K[q]]); if (q + 1 < K.length) { const c = this.line(P[K[q - 1]], P[K[q + 1]]); if (c >= 0) out.W[b] = 0.3; } edge(a, b, hypot(out.X[a] - out.X[b], out.Z[a] - out.Z[b])); a = b; } // прямая есть, но дороже (грядка, загон): угол срезать нельзя
  }
}
export { Heap, round };
