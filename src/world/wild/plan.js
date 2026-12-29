import { RNG } from '../../core/rng.js';
import { clamp, lerp, smooth, spline, TAU } from '../../core/math.js';
import { route } from '../realms/lands.js';
import { VILLAGES, INNS, HERMITS, PLACE, FARMERS } from './names.js';

// Где что стоит между столицами. Всё решает seed: деревни и постоялые дворы у больших дорог,
// в стороне — хутора, хижины, пещеры, руины, стоянки. Здесь только места; строят их соседние файлы.

/** Вид места: радиус, допустимый уклон, расстояние до соседей. */
export const KINDS = {
  village: { r: 74, slope: 0.13, gap: 420, plane: 0.05 }, hamlet: { r: 44, slope: 0.16, gap: 300, plane: 0.06 }, farm: { r: 34, slope: 0.16, gap: 220, plane: 0.06 }, inn: { r: 30, slope: 0.15, gap: 260, plane: 0.05 }, post: { r: 22, slope: 0.2, gap: 200, plane: 0.05 },
  hermit: { r: 15, slope: 0.3, gap: 180, plane: 0.08 }, cave: { r: 24, slope: 0.7, gap: 200, plane: 9 }, ruin: { r: 24, slope: 0.26, gap: 200, plane: 0.09 }, camp: { r: 15, slope: 0.22, gap: 150, plane: 0.07 }, tower: { r: 11, slope: 0.32, gap: 240, plane: 0.04 }, stones: { r: 19, slope: 0.2, gap: 200, plane: 0.06 },
  mine: { r: 24, slope: 0.6, gap: 260, plane: 0.08 }, fish: { r: 20, slope: 0.4, gap: 200, plane: 9 }, wreck: { r: 20, slope: 0.4, gap: 400, plane: 9 }, spring: { r: 16, slope: 0.25, gap: 260, plane: 0.05 }, shrine: { r: 8, slope: 0.25, gap: 120, plane: 0.05 }, mile: { r: 4, slope: 0.3, gap: 90, plane: 0.08 }, cart: { r: 7, slope: 0.2, gap: 120, plane: 0.08 }, wellstop: { r: 9, slope: 0.2, gap: 140, plane: 0.05 }, bees: { r: 15, slope: 0.2, gap: 200, plane: 0.07 }, mill: { r: 18, slope: 0.2, gap: 300, plane: 0.05 }, giant: { r: 15, slope: 0.25, gap: 300, plane: 0.08 }, grave: { r: 6, slope: 0.3, gap: 160, plane: 0.08 },
};
/** Сколько чего искать в каждой стране в стороне от дорог. */
const QUOTA = { village: 3, hamlet: 4, farm: 6, hermit: 6, cave: 6, ruin: 6, camp: 6, tower: 4, stones: 4, mine: 2, fish: 4, wreck: 1, spring: 2, shrine: 3, bees: 2, mill: 2, giant: 1, grave: 4 };
const ORDER = ['village', 'mine', 'cave', 'fish', 'wreck', 'mill', 'hamlet', 'farm', 'spring', 'tower', 'ruin', 'stones', 'hermit', 'giant', 'camp', 'bees', 'shrine', 'grave'];
/** Что встречается у самой дороги и насколько часто. */
const ROADSIDE = [['shrine', 3], ['mile', 4], ['cart', 2], ['camp', 3], ['wellstop', 3], ['farm', 3], ['hamlet', 1.6], ['ruin', 2], ['tower', 1.6], ['grave', 1.4], ['mill', 1.2], ['stones', 1], ['bees', 1], ['hermit', 1], ['cave', 1.6]];

/** Старые места за стенами Аренбурга, которые в большом мире живут отдельно от города. */
export const FAR = { ruin: 'ruin', stones: 'stones', chapel: 'chapel', camp: 'camp', light: 'light' };
const CELL = 256;
class Grid {
  constructor() { this.m = new Map(); this.list = []; }
  add(p) { this.list.push(p); const R = p.r * 2.1 + 8; for (let j = Math.floor((p.z - R) / CELL); j <= Math.floor((p.z + R) / CELL); j++) for (let i = Math.floor((p.x - R) / CELL); i <= Math.floor((p.x + R) / CELL); i++) { const k = i * 4096 + j; let l = this.m.get(k); if (!l) this.m.set(k, l = []); l.push(p); } }
  at(x, z) { return this.m.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)); }
}

/** Расставить всё по континенту. Вызывается один раз, когда готовы столицы и большие дороги. */
export function planWild(geo, rng) {
  const G = new Grid(), all = G.list, used = {}; geo.wild = all; geo.wildGrid = null;
  const next = (list, key) => { const u = used[key] = used[key] || 0; used[key]++; return list[u % list.length] + (u >= list.length ? ' ' + ['II', 'III', 'IV', 'V'][Math.min(3, Math.floor(u / list.length) - 1)] : ''); };
  const order = {}; for (const k in PLACE) order[k] = PLACE[k].map((l, i) => new RNG(k + i + geo.seedStr).shuffle(l.slice())); const vill = VILLAGES.map((l, i) => new RNG('деревни' + i + geo.seedStr).shuffle(l.slice()));
  const name = (kind, realm, r) => { if (kind === 'village' || kind === 'hamlet') return next(vill[realm], 'v' + realm); if (kind === 'inn') return '«' + next(INNS[realm], 'i' + realm) + '»'; if (kind === 'post') return 'Пограничная застава'; if (kind === 'mile') return 'Верстовой камень'; if (kind === 'cart') return 'Брошенная телега'; if (kind === 'wellstop') return 'Колодец у дороги'; if (kind === 'hermit') return null; if (kind === 'farm') { const w = PLACE.farm[realm][0]; return `${w} ${next(FARMERS[realm], 'f' + realm)}`; } void r; const L = order[kind]?.[realm]; if (!L) return ''; const u = used[kind + realm] || 0; used[kind + realm] = u + 1; return L[u % L.length]; };
  /** Куда смотрит склон. */
  const down = (x, z, g = 30) => Math.atan2(geo.shaped(x - g, z) - geo.shaped(x + g, z), geo.shaped(x, z - g) - geo.shaped(x, z + g));
  const farCity = (x, z, d) => geo.sites.every((s, i) => Math.hypot(x - s.x, z - s.z) > d + (i ? 0 : 60)) && geo.places.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + d * 0.18);
  /** К пещере и руднику должен вести склон, по которому можно взойти. */
  const climb = (x, z) => { const y = down(x, z), u = Math.sin(y), v = Math.cos(y); for (const d of [4, 10, 17, 25, 34]) for (const e of [-9, 0, 9]) if (geo.slopeN(x + u * d + v * e, z + v * d - u * e) > 0.8) return false; return true; };
  const clear = (x, z, r, gap) => all.every((p) => { const d = Math.hypot(p.x - x, p.z - z); return d > p.r + r + Math.min(gap, KINDS[p.kind].gap) * 0.62; });
  /** Крутизна вокруг: у больших дорог — с учётом вырезанной долины. */
  const flat = (x, z, r, real) => { const f = real ? (a, b) => Math.hypot(geo.shaped(a + 11, b) - geo.shaped(a - 11, b), geo.shaped(a, b + 11) - geo.shaped(a, b - 11)) / 22 : (a, b) => geo.slopeN(a, b); let m = f(x, z); if (m > 0.8) return m; for (let k = 0; k < 6; k++) m = Math.max(m, 0.8 * f(x + Math.cos(k * 1.05) * r * 0.7, z + Math.sin(k * 1.05) * r * 0.7)); return m; };
  const add = (kind, x, z, o = {}) => {
    const K = KINDS[kind], realm = geo.weights(x, z), n = all.length, seed = new RNG(`${kind}:${Math.round(x)}:${Math.round(z)}:${geo.seedStr}`).s, p = { n, kind, x, z, r: K.r, realm, seed, yaw: 0, ...o };
    if (kind === 'hermit') { const L = HERMITS[realm], u = used['h' + realm] = (used['h' + realm] ?? -1) + 1, h = L[u % L.length]; p.who = { name: h[0], female: !!h[1] }; p.name = h[2]; p.v = u; } else { p.name = name(kind, realm, p); p.v = used['n' + kind + realm] = (used['n' + kind + realm] ?? -1) + 1; }
    G.add(p); return p;
  };
  // ---------- у больших дорог ----------
  for (const w of geo.ways) {
    const r = rng.fork('дорога' + w.way), P = w.pts, L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = L[L.length - 1];
    const at = (s) => { let i = 1; while (i < L.length - 1 && L[i] < s) i++; const t = clamp((s - L[i - 1]) / (L[i] - L[i - 1] || 1), 0, 1), a = P[i - 1], b = P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), dx: (b[0] - a[0]) / d, dz: (b[1] - a[1]) / d }; };
    const near = (s, kind, tries, span) => { for (let t = 0; t < tries; t++) { const u = s + (t ? r.range(-span, span) : 0); if (u < 560 || u > len - 520) continue; if (put(kind, u)) return true; } return false; };
    const put = (kind, s) => {
      const q = at(s), K = KINDS[kind]; if (!farCity(q.x, q.z, 430)) return null;
      if (kind === 'village') { let bend = 0; for (const e of [-55, 55]) { const a = at(s + e); bend = Math.max(bend, Math.acos(clamp(a.dx * q.dx + a.dz * q.dz, -1, 1))); } if (bend > 0.75 || flat(q.x, q.z, K.r, true) > K.slope || geo.riverFar(q.x, q.z) < 150 || geo.shaped(q.x, q.z) < 3 || !clear(q.x, q.z, K.r, K.gap)) return null; return add('village', q.x, q.z, { way: w.way, s, yaw: Math.atan2(q.dx, q.dz), on: true }); }
      for (const side of r.chance(0.5) ? [1, -1] : [-1, 1]) { const off = w.w + (kind === 'mile' ? 1.6 : kind === 'shrine' || kind === 'cart' ? 4.6 : kind === 'post' ? 0 : K.r * 0.82 + 3) + (kind === 'cave' ? r.range(26, 110) : ['hermit', 'stones', 'ruin', 'tower', 'mill'].includes(kind) ? r.range(8, 50) : 0), x = q.x - q.dz * side * off, z = q.z + q.dx * side * off; if (kind === 'cave' ? !(geo.slopeN(x, z) > 0.24 && geo.slopeN(x, z) < 0.75 && climb(x, z)) : flat(x, z, K.r, true) > K.slope || geo.riverFar(x, z) < 90 || geo.shaped(x, z) < 2.6 || !clear(x, z, K.r, K.gap * 0.5)) continue; return add(kind, x, z, { way: w.way, s, side, yaw: kind === 'cave' ? down(x, z) : Math.atan2(q.dz * side, -q.dx * side), on: kind === 'post' }); }
      return null;
    };
    // граница: там, где земля переходит другой стране
    let prev = geo.weights(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) { const k = geo.weights(P[i][0], P[i][1]); if (k !== prev && L[i] > 900 && L[i] < len - 900) { near(L[i], 'post', 14, 160); break; } prev = k; }
    for (const k of [0.24, 0.5, 0.77]) near(len * k, 'village', 26, len * 0.09);
    for (const k of [0.37, 0.64]) near(len * k, 'inn', 20, len * 0.06);
    const last = []; for (let s = 640; s < len - 560; s += r.range(230, 330)) { const L2 = ROADSIDE.filter(([k]) => !last.slice(-3).includes(k)), k = r.weighted(L2); if (near(s, k, 6, 60)) { last.push(k); continue; } for (const q of ['shrine', 'cave', 'tower', 'camp', 'grave', 'cart', 'mile']) if (!last.slice(-2).includes(q) && near(s, q, 4, 70)) { last.push(q); break; } }
  }
  // ---------- в стороне от дорог ----------
  const R = rng.fork('глушь'), coast = (x, z) => { const l = geo.land(x, z); return l > 0.004 && l < 0.03; };
  const good = {
    fish: (x, z) => (coast(x, z) && geo.slopeN(x, z) < 0.3) || (geo.riverFar(x, z) > 18 && geo.riverFar(x, z) < 34 && geo.riverEdge(x, z) > 8 && geo.riverEdge(x, z) < 26), wreck: coast,
    cave: (x, z, o) => { const s = geo.slopeN(x, z); return s > 0.26 && s < 0.72 && climb(x, z) && geo.shaped(x, z) > 9 && geo.shaped(x, z) < 210 && o.forest < 1.1; }, mine: (x, z) => { const s = geo.slopeN(x, z); return s > 0.16 && s < 0.5 && climb(x, z) && geo.shaped(x, z) > 8 && geo.shaped(x, z) < 170; },
    hermit: (x, z, o) => o.forest > 0.35 || geo.shaped(x, z) > 50 || o.realm === 3, camp: (x, z, o) => o.forest > 0.2 || o.realm === 3, bees: (x, z, o) => o.forest < 0.6, mill: (x, z, o) => o.forest < 0.45, giant: (x, z, o) => o.forest < 0.7, tower: (x, z) => geo.shaped(x, z) > 26, spring: (x, z) => geo.shaped(x, z) > 5,
  };
  const count = {}, want = (k, i) => QUOTA[k] - (count[k + i] || 0); for (const p of all) if (['farm', 'camp', 'ruin', 'tower', 'hermit', 'mill', 'stones', 'bees', 'grave', 'shrine', 'hamlet', 'cave'].includes(p.kind)) count[p.kind + p.realm] = (count[p.kind + p.realm] || 0) + 0.5;
  for (const kind of ORDER) {
    const K = KINDS[kind]; let need = 0; for (let i = 0; i < 5; i++) need += Math.max(0, want(kind, i)); for (let t = 0; t < 5200 && need > 0; t++) {
      const x = R.range(-8200, 8200), z = R.range(-8200, 8200), l = geo.land(x, z); if (l < 0.004) continue; const i = geo.weights(x, z); if (want(kind, i) <= 0) continue; const o = { forest: geo.forest(x, z), realm: i };
      if (good[kind] ? !good[kind](x, z, o) : l < 0.03) continue; if (!['fish', 'wreck'].includes(kind) && (l < 0.02 || geo.riverFar(x, z) < 70 + K.r)) continue; if (!farCity(x, z, 520) || !clear(x, z, K.r, K.gap)) continue; if (!['cave', 'mine', 'fish', 'wreck'].includes(kind) && flat(x, z, K.r) > K.slope) continue;
      if (geo.shaped(x, z) < (kind === 'fish' || kind === 'wreck' ? 0.4 : 2.6) || geo.shaped(x, z) > 330) continue; const e = geo.roadEdge(x, z); if (e < K.r + 30) continue;
      add(kind, x, z, { yaw: kind === 'cave' || kind === 'mine' || kind === 'fish' || kind === 'wreck' || kind === 'hermit' ? down(x, z) : R.next() * TAU }); count[kind + i] = (count[kind + i] || 0) + 1; need--;
    }
  }
  // ---------- рыбацкие стоянки и корабли — к самой воде: место встаёт в BACK шагах от кромки, лицом к ней ----------
  for (const p of all) {
    if ((p.kind !== 'fish' && p.kind !== 'wreck') || p.name.startsWith('Корабль в песках')) continue; const river = geo.riverFar(p.x, p.z) < 60, g = river ? 4 : 14, back = 13; let x = p.x, z = p.z, y = p.yaw, ok = false;
    for (let i = 0; i < 420 && !ok; i++) { if (geo.shaped(x, z) < 0.05) { ok = true; break; } if (i % 6 === 0) y = down(x, z, g); x += Math.sin(y); z += Math.cos(y); } if (!ok) continue; let n = down(x, z, g); for (let k = 0; k < 3; k++) { const b = (e) => { let d = -30; while (d < 40 && geo.shaped(x + Math.cos(n) * e + Math.sin(n) * d, z - Math.sin(n) * e + Math.cos(n) * d) > 0.05) d += 0.5; return d; }; n += Math.atan2(b(-9) - b(9), 18); }
    const X = x - Math.sin(n) * back, Z = z - Math.cos(n) * back; if (all.some((q) => q !== p && Math.hypot(q.x - X, q.z - Z) < q.r + p.r + 12) || !farCity(X, Z, 420) || geo.roadEdge(X, Z) < p.r + 6) continue; p.x = X; p.z = Z; p.yaw = n; p.shore = back;
  }
  // ---------- земля под каждым местом: ровная или с лёгким уклоном ----------
  for (const p of all) {
    const K = KINDS[p.kind]; if (K.plane > 1) { p.y = geo.shaped(p.x, p.z); continue; } let n = 0, sy = 0, sx = 0, sz = 0, xx = 0, zz = 0; const w = p.way ? geo.ways.find((q) => q.way === p.way) : null; const H = (x, z) => geo.shaped(x, z);
    for (let k = 0; k < 25; k++) { const a = k * 2.4, d = Math.sqrt(k / 24) * p.r * 0.9, u = Math.cos(a) * d, v = Math.sin(a) * d, y = H(p.x + u, p.z + v); n++; sy += y; sx += u * y; sz += v * y; xx += u * u; zz += v * v; } let y = sy / n, gx = sx / xx, gz = sz / zz; const g = Math.hypot(gx, gz), m = g > K.plane ? K.plane / g : 1; gx *= m; gz *= m;
    if (w && (p.on || p.side)) { let bd = 1e9, by = y; for (let i = 0; i < w.pts.length; i += 2) { const d = Math.hypot(w.pts[i][0] - p.x, w.pts[i][1] - p.z); if (d < bd) { bd = d; by = w.y[i]; } } const k = p.on ? 1 : clamp(1.2 - (bd - 6) / 60, 0, 1); y = lerp(y, by + 0.05, k); }
    p.y = Math.max(2.4, y); p.gx = gx; p.gz = gz;
  }
  // ---------- дальние места Аренбурга: стоят, где стояли, но теперь это свои места, а не хвост столицы ----------
  for (const p of geo.places) if (FAR[p.id]) all.push({ ...p, n: all.length + 1, kind: FAR[p.id], old: p.id, realm: 0, yaw: 0, y: p.y });
  const G2 = new Grid(); for (const p of all) G2.add(p); geo.wildGrid = G2; geo.cX.fill(0x7fffffff); if (geo.kX) geo.kX.fill(0x7fffffff);
  tracks(geo, rng.fork('просёлки')); geo.cX.fill(0x7fffffff); return all;
}

/** Просёлки: от деревень, хуторов и мельниц — к ближайшей дороге. */
function tracks(geo, rng) {
  const from = geo.roads.length, need = geo.wild.filter((p) => ['village', 'hamlet', 'farm', 'mill', 'mine'].includes(p.kind) && !p.on && !p.side), block = (x, z) => geo.riverFar(x, z) < 60 || geo.sites.some((s) => Math.hypot(x - s.x, z - s.z) < 300) || geo.wild.some((p) => p.r < 60 && Math.hypot(p.x - x, p.z - z) < (p.kind === 'mine' ? 58 : p.r * 0.7) && (p.kind === 'mine' ? (x - p.x) * Math.sin(p.yaw) + (z - p.z) * Math.cos(p.yaw) < 14 : !need.includes(p)));
  const fwd = (p, d) => [p.x + Math.sin(p.yaw) * d, p.z + Math.cos(p.yaw) * d]; // к шахтам и карьерам дорога подходит снизу, лицом к входу
  /* дорога пришла со спины горы: обходит выработку сбоку и выходит к входу */
  const toFront = (p, L) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), at = (a, b) => [p.x + a * c + b * s, p.z - a * s + b * c], loc = (q) => { const x = q[0] - p.x, z = q[1] - p.z; return [x * c - z * s, x * s + z * c]; }; const out = L.slice(0, -1).filter((q) => { const [a, b] = loc(q); return Math.hypot(a, b) > 66 || (b > 20 && Math.hypot(a, b) > 36); }); if (!out.length) out.push(L[0]); const [a, b] = loc(out[out.length - 1]), m = a < 0 ? -1 : 1; if (b < -20) out.push(at(m * 56, -34)); if (b < 14) out.push(at(m * 57, 4)); if (b < 40 || Math.abs(a) > b) out.push(at(m * 34, 34)); return [...out, at(m * 5, 32), at(0, 16), at(0, 4)]; };
  const net = []; for (const w of geo.ways) for (let i = 0; i < w.pts.length; i += 6) if (!geo.sites.some((s) => Math.hypot(w.pts[i][0] - s.x, w.pts[i][1] - s.z) < 330)) net.push([w.pts[i][0], w.pts[i][1]]); void rng; // у самых стен столицы просёлок не начинается
  // ближние к сети — первыми: дальние подцепятся к их просёлкам
  const dist = (p) => { let b = null, bd = Infinity; for (const q of net) { const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d < bd) { bd = d; b = q; } } return [bd, b]; };
  const left = need.slice(); while (left.length) {
    let k = 0, bd = Infinity, to = null; left.forEach((p, i) => { const [d, b] = dist(p); if (d < bd) { bd = d; to = b; k = i; } }); const p = left.splice(k, 1)[0]; if (!to || bd > 3400) continue; const B = p.kind === 'mine' ? fwd(p, 30) : [p.x, p.z], pts = route(geo, to, B, block) || route(geo, to, B, (x, z) => geo.riverFar(x, z) < 40 || geo.sites.some((s) => Math.hypot(x - s.x, z - s.z) < 300)); if (!pts || pts.length < 2) continue;
    const bend = pts.map((q, i) => { if (i < 1 || i > pts.length - 2) return q; const a = 11 * geo.nMisc.n(q[0] * 0.006 + 3, q[1] * 0.006); return [q[0] + a, q[1] - a]; }), line = spline(p.kind === 'mine' ? toFront(p, bend) : bend, 6); geo.roads.push({ pts: line, w: p.kind === 'village' ? 2.1 : 1.6, track: p.n }); p.track = geo.roads.length - 1; for (let i = 0; i < line.length; i += 8) net.push([line[i][0], line[i][1]]);
  }
  geo.buildRoadGrid(from);
}

/** Высота с учётом мест: под каждым — своя площадка, у края она плавно сходит в холм. */
export function levelWild(geo, x, z, h) {
  const l = geo.wildGrid.at(x, z); if (!l) return h;
  for (const p of l) { const dx = x - p.x, dz = z - p.z; if (p.shape) h = p.shape(dx, dz, h); if (p.gx === undefined) continue; const d2 = dx * dx + dz * dz, R = p.r * 1.9 + 6; if (d2 < R * R) h = lerp(p.y + p.gx * dx + p.gz * dz + 0.22 * geo.nMisc.n(x * 0.045, z * 0.045) * smooth(4, 20, p.r), h, smooth(p.r * 0.82, R, Math.sqrt(d2))); if (p.dig) for (const q of p.dig) { const u = (x - q.x) / q.rx, v = (z - q.z) / q.rz, e = u * u + v * v; if (e < 1.9) { const a = Math.atan2(u, v), k = Math.sqrt(e) / (1 + 0.12 * Math.sin(a * 3 + q.x - p.x) + 0.07 * Math.sin(a * 5 + q.z - p.z)); h = Math.min(lerp(q.y0 + 0.14, h, smooth(0.96, 1.3, k)), lerp(q.y, h, smooth(0.45, 1.12, k))); } } }
  return h;
}
/** Место рядом с точкой (или null): для подписи, леса и карты. */
export function wildAt(geo, x, z, pad = 0) { const l = geo.wildGrid?.at(x, z); if (l) for (const p of l) if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return p; return null; }
