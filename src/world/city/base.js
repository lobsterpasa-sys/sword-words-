import { RNG } from '../../core/rng.js';
import { Rect, Path, spline, polyDist, inPoly, lerp, clamp, TAU } from '../../core/math.js';
import { TRADES } from '../names.js';

// Общая основа планов столиц: улицы, проверки участков, дома вдоль улиц, дворы, фонари, хозяева.
// Координаты местные: (0,0) — середина города, x — восток, z — юг.

export class PlanBase {
  /** Высота земли в местных координатах (та же, что у рельефа). */
  gy(x, z) { return this.geo.ground(x + this.site.x, z + this.site.z); }
  wallDist(x, z) { return inPoly(x, z, this.poly) ? polyDist(x, z, this.poly) : -polyDist(x, z, this.poly); }
  hillDist() { return 99; }
  get ways() { return this.castleRoad ? [...this.streets, this.castleRoad] : this.streets; }
  sample() { this.samples = []; for (const s of this.ways) for (let t = 0; t <= s.p.len; t += 1.5) { const q = s.p.at(t); this.samples.push(q.x, q.z, s.hw); } }
  streetAt(x, z, pad = 0) {
    let best = null, bd = Infinity;
    for (const s of this.ways) { const d = s.p.dist(x, z).d - s.hw; if (d < bd) { bd = d; best = s; } }
    return bd <= pad ? best : null;
  }
  clearOfStreets(rect, pad) {
    const S = this.samples, R = Math.hypot(rect.hx, rect.hz) + 6;
    for (let i = 0; i < S.length; i += 3) {
      const dx = S[i] - rect.x, dz = S[i + 1] - rect.z;
      if (dx * dx + dz * dz > R * R) continue;
      if (rect.dist(S[i], S[i + 1]) < S[i + 2] + pad) return false;
    }
    return true;
  }
  fits(rect, pad, street, wall = 6.8) {
    for (const o of this.taken) if (rect.hits(o, pad)) return false;
    if (!this.clearOfStreets(rect, street)) return false;
    for (const [x, z] of rect.corners(0.4)) { if (this.wallDist(x, z) < wall) return false; if (this.hillDist(x, z) < 0.5) return false; }
    if (this.wallDist(rect.x, rect.z) < wall) return false;
    return true;
  }
  /** Стоит ли точка прямо перед дверью дома: там не ставят ни фонарей, ни бочек. */
  byDoor(x, z, R = 1.2) { return this.houses.some((h) => { const q = h.rect; if (Math.abs(q.x - x) + Math.abs(q.z - z) > q.hx + q.hz + 4) return false; const at = (u, v) => Math.hypot(q.wx(u, v) - x, q.wz(u, v) - z) < R; return at(clamp(h.doorX || 0, -q.hx + 1.15, q.hx - 1.15), q.hz + 0.5) || (h.backDoor && at(-(h.stairSide || 1) * q.hx * 0.3, -q.hz - 0.5)); }); }
}

/** План одной из новых столиц: наборы действий, из которых собирается любой город. */
export class RealmPlan extends PlanBase {
  /** D — описание столицы (имена, облик домов, ремёсла). */
  constructor(geo, D) {
    super(); this.geo = geo; this.site = geo.site; this.D = D; this.rng = new RNG(D.id + ':' + geo.seedStr);
    this.streets = []; this.houses = []; this.yards = []; this.trees = []; this.lamps = []; this.taken = []; this.marks = {}; this.reserved = []; this.wall = []; this.poly = []; this.free = []; this.plazas = []; this.decks = []; this.names = this.rng.fork('улицы').shuffle(D.lanes.slice());
  }
  /** Улица по точкам; kind: cobble, dirt, flag. */
  street(name, pts, hw, kind = 'cobble', o = {}) { const s = { name: name || this.names.pop() || 'Переулок', p: new Path(o.straight ? pts : spline(pts, 3)), hw, kind, ...o }; this.streets.push(s); return s; }
  /** Высота настила моста в этой точке; undefined — моста нет. */
  deckAt(x, z) { for (const d of this.decks) if (d.rect.contains(x, z)) return d.y(x, z); }
  hold(x, z, hx, hz, r = 0) { const q = new Rect(x, z, hx, hz, r); q.soft = true; this.taken.push(q); return q; }
  /** Высоты участка: самая высокая и самая низкая точка под зданием. */
  level(rect) { const ys = [...rect.corners(), [rect.x, rect.z]].map(([a, b]) => this.gy(a, b)); return { hi: Math.max(...ys), lo: Math.min(...ys) }; }
  /** Главное здание: занимает участок и получает имя. */
  mark(id, name, x, z, hx, hz, r = 0, pad = 0) { const rect = new Rect(x, z, hx, hz, r), y = this.level(rect).hi + 0.14, o = { id, name, rect, y }; this.marks[id] = o; this.taken.push(pad ? new Rect(x, z, hx + pad, hz + pad, r) : rect); return o; }
  /** Поставить дом, если место свободно и ровное, а к двери можно подняться. */
  put(x, z, w, d, r, zone, name, o = {}) {
    const rect = new Rect(x, z, w / 2, d / 2, r); if (!this.fits(rect, o.pad ?? 0.4, o.road ?? 0.35, o.wall ?? 4)) return null; const { hi, lo } = this.level(rect); if (hi - lo > (o.drop ?? 1.7)) return null;
    const f = Math.min(...[-1.5, 0, 1.5].map((q) => this.gy(rect.wx(q, d / 2 + 1.2), rect.wz(q, d / 2 + 1.2)))); if (hi + 0.2 - f > (o.step ?? 1.0)) return null;
    const h = { i: this.houses.length, rect, w, d, zone, street: name, y: hi + this.rng.range(0.1, 0.22), lo }; this.houses.push(h); this.taken.push(rect); return h;
  }
  /** Ряд домов вдоль линии: side — с какой стороны, size — функция размеров. */
  row(path, side, hw, zone, name, o = {}) {
    const g = o.rng || this.rng, L = path.len; let s = o.from ?? 0; const end = (o.to ?? L) - 4.5;
    while (s < end) {
      const [w, d] = (o.size || this.D.size)(g, zone), q = path.at(s + w / 2), nx = -q.dz * side, nz = q.dx * side, set = hw + g.range(...(o.gap || [0.55, 1.3]));
      if (this.put(q.x + nx * (set + d / 2), q.z + nz * (set + d / 2), w, d, Math.atan2(-nx, -nz), typeof zone === 'function' ? zone(q.x, q.z) : zone, name, o)) s += w + (g.chance(o.air ?? 0.24) ? g.range(...(o.airGap || [1.8, 4])) : g.range(...(o.near || [0.5, 1.4]))); else s += o.inc ?? 1.0;
    }
  }
  /** Общественный дом из того же набора, что и жилые. */
  special(id, o) {
    const M = this.marks[id], R = o.rect || M.rect, { hi, lo } = this.level(R), h = { i: 1000 + this.houses.length, id, rect: R, w: R.hx * 2, d: R.hz * 2, zone: 'core', special: true, street: '', y: hi + 0.16, lo, seed: this.rng.fork(id).s, rich: 0.8, fh: [], stairSide: 1, doorX: 0, chimZ: 0, dormers: 0, ivy: false, boxes: false, shutters: true, bench: true, backDoor: false, jetty: 0, gableFront: false, people: [], title: M.name, name: M.name, public: true };
    this.D.style(h, this.rng.fork('облик' + id), this); Object.assign(h, { special: true, zone: 'core', rich: 0.8, public: true, title: M.name, dormers: 0, backDoor: false }, o); h.floors = h.fh.length; const own = o.keeper; h.people = own ? [own] : []; h.owner = own ? `${own.name} ${own.family}`.trim() : ''; this.houses.push(h); M.house = h; return h;
  }
  /** Дворы позади домов. */
  makeYards(rng, kinds = [['garden', 4], ['orchard', 2.4], ['work', 2], ['flowers', 1.5]], deps = [8, 6, 4.5]) {
    for (const h of this.houses) {
      if (h.special || h.perch || h.burrow) continue; const r = rng.fork(h.i + 500), R = h.rect; for (const dep of deps) { const w = h.w - 0.4, yard = new Rect(R.wx(0, -R.hz - 0.35 - dep / 2), R.wz(0, -R.hz - 0.35 - dep / 2), w / 2, dep / 2, R.r); if (!this.fits(yard, 0.1, 0.8, 3)) continue; const l = this.level(yard); if (l.hi - l.lo > 1.1) continue; this.yards.push({ rect: yard, h, kind: r.weighted(kinds), seed: r.s }); this.taken.push(yard); h.yard = this.yards.length - 1; break; }
      if (h.yard === undefined) h.backDoor = false;
    }
  }
  /** Деревья на пустырях внутри города. */
  makeTrees(rng, n, R, kinds, o = {}) {
    for (let k = 0; k < n; k++) {
      const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * R, x = Math.cos(a) * d + (o.x || 0), z = Math.sin(a) * d + (o.z || 0); if (this.wallDist(x, z) < (o.wall ?? 4) || (o.ok && !o.ok(x, z))) continue;
      const rc = new Rect(x, z, 1.3, 1.3, 0); if (!this.clearOfStreets(rc, 0.4)) continue; let ok = true; for (const q of this.taken) if (rc.hits(q, 0.6)) { ok = false; break; } if (!ok || this.trees.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (o.air ?? 22))) continue;
      this.trees.push({ x, z, name: rng.weighted(kinds), s: rng.range(0.8, 1.15), yaw: rng.next() * 6, v: rng.int(0, 1) });
    }
  }
  /** Фонари вдоль улиц. */
  makeLamps(rng, list, o = {}) {
    const L = this.lamps, ok = (x, z) => { for (const q of this.taken) if (!this.free.includes(q) && q.dist(x, z) < 0.35) return false; return !L.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 80) && !this.ways.some((s) => s.p.dist(x, z).d < s.hw - 0.3); };
    for (const s of list) { let side = rng.sign(); const step = o.step || (s.hw > 3 ? 15 : 20); for (let t = step * 0.5; t < s.p.len - 2; t += step) { const q = s.p.at(t); for (const k of [side, -side]) { const x = q.x - q.dz * k * (s.hw + 0.12), z = q.z + q.dx * k * (s.hw + 0.12); if (this.wallDist(x, z) > 3 && ok(x, z) && !this.byDoor(x, z)) { this.lamp(x, z, Math.atan2(q.dz * k, -q.dx * k)); break; } } side = -side; } }
  }
  lamp(x, z, yaw = 0, o = {}) { this.lamps.push({ x, z, y: this.gy(x, z), yaw, ...o }); }
  /** Хозяева домов: ремесло, семья, имена этой страны. */
  makePeople(rng) {
    const { D } = this, fam = rng.shuffle(D.family.slice()), once = new Map(); let fi = 0;
    for (const h of this.houses) {
      if (h.special || h.people?.length) continue; const r = rng.fork(h.i), z = h.zone, list = Object.entries(D.trades).map(([k, w]) => [k, w, TRADES[k]]).filter(([, w, t]) => w > 0 && (z === 'core' ? !t.poor : z === 'edge' ? !t.rich : true) && !(t.rich && h.rich < 0.45)).map(([k, w, t]) => [k, w * (z === 'core' && (t.shop || t.rich) ? 3 : 1) * (z === 'edge' && t.poor ? 2 : 1) / (1 + (once.get(k) || 0) * 0.7)]);
      h.trade = h.trade || r.weighted(list); once.set(h.trade, (once.get(h.trade) || 0) + 1); const t = TRADES[h.trade], fem = t.female || r.chance(D.fem ?? 0.18), fm = fam[fi++ % fam.length], sur = (f) => (Array.isArray(fm) ? fm[f ? 1 : 0] : fm), owner = { name: r.pick(fem ? D.femaleN : D.male), family: sur(fem), female: fem, role: (fem && t.fem) || t.name, age: r.int(26, 64) };
      h.people = [owner]; if (h.trade !== 'widow' && r.chance(0.72)) h.people.push({ name: r.pick(fem ? D.male : D.femaleN), family: sur(!fem), female: !fem, role: fem ? 'муж' : 'жена', age: clamp(owner.age + r.int(-6, 4), 20, 66) });
      const kids = h.people.length > 1 ? r.weighted([[0, 3], [1, 4], [2, 3], [3, 1]]) : r.chance(0.3) ? 1 : 0; for (let k = 0; k < kids; k++) { const g = r.chance(0.5); h.people.push({ name: r.pick(g ? D.femaleN : D.male), family: sur(g), female: g, role: g ? 'дочь' : 'сын', age: r.int(5, 17), child: true }); }
      h.title = 'Дом ' + t.gen; h.owner = `${owner.name} ${owner.family}`.trim();
    }
  }
  /** Подпись места для игрока. */
  placeName(x, z) {
    for (const q of this.plazas) if (q.rect.contains(x, z, 1)) return q.name; for (const k in this.marks) if (this.marks[k].rect.contains(x, z, 0.5)) return this.marks[k].name;
    const s = this.streetAt(x, z, 4); if (s) return s.name; return this.wallDist(x, z) > 0 ? this.D.name : null;
  }
}
void lerp;
