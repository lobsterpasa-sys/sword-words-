import { RNG } from '../../core/rng.js';
import { Rect, Path, spline, lerp, smooth, TAU, clamp } from '../../core/math.js';
import { FAMILY, LANES, MALE, FEMALE, TRADES } from '../names.js';
import { PlanBase } from './base.js';
import { placeGuilds } from './guilds/index.js';

// План столицы. Координаты местные: (0,0) — центр рыночной площади, x — восток, z — юг.
// Здесь только данные: стены, улицы, участки, дома и их хозяева. Модели строятся отдельно.

export const GATES = { S: [0, 151], E: [151, 8], W: [-151, 6] };

export class CityPlan extends PlanBase {
  constructor(geo) {
    super(); this.geo = geo; this.site = geo.site;
    const rng = this.rng = new RNG('город:' + geo.seedStr);
    this.mir = rng.sign();                      // зеркальность расположения главных зданий
    this.side = geo.site.side;
    const c = geo.site.castle;
    this.castle = { x: c.x - geo.site.x, z: c.z - geo.site.z, hx: c.hx, hz: c.hz, r: c.r, y: c.y };
    this.streets = []; this.lots = []; this.houses = []; this.reserved = []; this.yards = [];
    this.trees = []; this.lamps = []; this.taken = [];
    this.makeWalls(rng.fork('walls'));
    this.makeStreets(rng.fork('streets'));
    this.makeLandmarks(rng.fork('marks'));
    this.makeHouses(rng.fork('houses'));
    this.makeYards(rng.fork('yards'));
    this.makeLamps(rng.fork('lamps'));
    this.makePeople(rng.fork('people'));
    this.makeSpecial(rng.fork('special'));
    this.makeFarms(rng.fork('farms'));
    placeGuilds(this, rng.fork('guilds')); // последними: чтобы остальной город не сдвинулся
  }

  // ---------- стены ----------
  makeWalls(rng) {
    const P = [], push = (x, z, o = {}) => P.push({ x, z, ...o });
    const G = 7.2; // половина ширины воротного проёма с башнями
    const ring = (a) => {
      const north = smooth(0.45, 0.92, -Math.sin(a));
      return lerp(150, 181, north) + rng.range(-3.5, 3.5);
    };
    const arc = (a0, a1, n) => { for (let i = 1; i <= n; i++) { const a = a0 + (a1 - a0) * i / (n + 1), r = ring(a); push(Math.cos(a) * r, Math.sin(a) * r); } };
    const q = Math.PI / 2;
    // обход: восток → юг → запад → север
    push(GATES.E[0], GATES.E[1] + G, { gate: 'E' }); arc(0.11, q - 0.05, 3);
    push(GATES.S[0] + G, GATES.S[1], { gate: 'S0' }); push(GATES.S[0] - G, GATES.S[1], { gate: 'S' }); arc(q + 0.05, Math.PI - 0.09, 3);
    push(GATES.W[0], GATES.W[1] + G, { gate: 'W0' }); push(GATES.W[0], GATES.W[1] - G, { gate: 'W' }); arc(Math.PI, TAU, 7);
    push(GATES.E[0], GATES.E[1] - G, { gate: 'E0' });
    this.wall = P;
    this.poly = P.map((p) => [p.x, p.z]);
    this.wallH = 7.4; this.walkH = 5.9; this.wallT = 2.8;
  }
  /** Расстояние до подножия замковой горы. */
  hillDist(x, z) {
    const c = this.castle, qx = Math.max(0, Math.abs(x - c.x) - c.hx), qz = Math.max(0, Math.abs(z - c.z) - c.hz);
    return Math.hypot(qx, qz) - c.r - 17;
  }

  // ---------- улицы ----------
  makeStreets(rng) {
    const add = (name, pts, hw, kind, step = 3) => { const p = new Path(spline(pts, step)); const s = { name, p, hw, kind }; this.streets.push(s); return s; };
    const sd = this.side, j = (k = 3) => rng.range(-k, k), names = rng.shuffle(LANES.slice());
    const nm = () => names.pop() || 'Переулок';
    this.main = add('Королевская улица', [[0, 156], [0, 146], [3 + j(2), 118], [-3 + j(2), 88], [2 + j(1), 58], [0, 36], [0, 18]], 3.7, 'cobble');
    this.mainN = add('Замковая улица', [[0, -16], [sd * 1.5, -32], [sd * 2, -44]], 3.4, 'cobble');
    this.west = add('Речная улица', [[-156, 6], [-146, 6], [-118, 10 + j()], [-84, 2 + j()], [-52, 5], [-22, 2]], 3.4, 'cobble');
    this.east = add('Восточная улица', [[156, 8], [146, 8], [118, 3 + j()], [84, 8 + j()], [52, 3], [22, 2]], 3.4, 'cobble');
    // малое кольцо вокруг площади
    const loop = (s) => { // половина: с юга на север вдоль стороны s
      const north = s === sd ? [[70 * s, -32], [47 * s, -47], [21 * s, -39.5], [3 * s, -36]] : [[68 * s, -36], [46 * s, -54], [20 * s, -52], [2 * sd, -43]];
      return [[1 * s, 74], [30 * s, 70 + j()], [58 * s, 54 + j()], [76 * s, 26], [79 * s, 3], ...north];
    };
    this.loopE = add(nm(), loop(1), 2.5, 'cobble'); this.loopW = add(nm(), loop(-1), 2.5, 'cobble');
    // дорога вдоль стены
    const rw = (a) => { const ca = Math.cos(a), sa = Math.sin(a); let r = 120; while (r < 175 && this.wallDist(ca * (r + 1), sa * (r + 1)) > 10.5) r += 1; return [ca * r, sa * r]; };
    const ring = []; for (let k = 0; k <= 26; k++) ring.push(rw(-0.62 + k / 26 * (Math.PI + 1.24)));
    this.ring = add('Стенная улица', ring, 2.0, 'dirt');
    // радиальные переулки между кольцами
    const link = (a, r0, r1, bend = 0) => {
      const m = (r0 + r1) / 2, px = Math.cos(a), pz = Math.sin(a);
      return add(nm(), [[px * r0, pz * r0], [px * m - pz * bend, pz * m + px * bend], [px * r1, pz * r1]], 1.75, rng.chance(0.55) ? 'cobble' : 'dirt');
    };
    for (const s of [1, -1]) {
      const A = (d) => { const a = d * Math.PI / 180; return s > 0 ? a : Math.PI - a; };
      link(A(28 + j()), 80, 139, j(5)); link(A(55 + j()), 77, 138, j(5)); link(A(-17 + j(2)), 78, 141, j(3));
      link(A(47 + j(2)), 36, 77, j(3));
    }
    // проход к северным садам по бокам замка
    this.gardenLanes = [1, -1].map((s) => { const e = this.ring.p.at(s > 0 ? 0 : this.ring.p.len); return add('Садовая тропа', [[e.x, e.z], [s * 95, -104], [s * 74, -134], [s * 40, -164]], 1.4, 'dirt'); });
    // площадь
    this.square = new Rect(0, 0, 26, 20, 0);
    // рядом с замком дорога-серпантин
    this.castleRoad = { p: new Path(this.site.road.map((q) => [q[0] - this.site.x, q[1] - this.site.z])), hw: 2.5, kind: 'cobble', name: 'Подъём к замку' };
    this.sample(); // точки улиц для быстрых проверок
  }

  // ---------- главные здания ----------
  makeLandmarks(rng) {
    const m = this.mir, W = Math.PI / 2, L = this.marks = {};
    const add = (id, name, x, z, hx, hz, r, pad = 0) => {
      const rect = new Rect(x, z, hx, hz, r), y = Math.max(...rect.corners().map(([a, b]) => this.gy(a, b)), this.gy(x, z)) + 0.14;
      const o = { id, name, rect, y }; L[id] = o; this.taken.push(pad ? new Rect(x, z, hx + pad, hz + pad, r) : rect); return o;
    };
    this.taken.push(new Rect(0, 0, 27, 21, 0));                                      // площадь
    add('cathedral', 'Собор Святого Меча', m * 50, -21.5, 9.6, 19.5, -m * W, 0.8);  // фасадом к площади
    { const R = L.cathedral.rect; this.taken.push(new Rect(R.wx(8.6, 15.4), R.wz(8.6, 15.4), 3.6, 4.2, R.r)); } // место под колокольню
    add('tavern', 'Трактир «Три оленя»', m * 34.8, 17.6, 8.4, 6.8, -m * W);
    add('hall', 'Ратуша', -m * 16.5, -28.4, 9, 6.6, 0);
    add('smithy', 'Кузница Освальда', -m * 49, 16.4, 7.4, 5.8, Math.PI);
    const gx = m * (3.7 + 7.4);
    add('barracks', 'Казарма стражи', gx + (m > 0 ? 3 : 3), 126, 8, 5.6, -m * W);
    add('stable', 'Городская конюшня', -gx + (m > 0 ? 2 : 2), 124, 8.5, 5.2, m * W);
    // кладбище и парк с прудом — в северных садах по бокам от замка
    const spot = (x, z, hx, hz) => { for (let k = 0; k < 60; k++) { const rc = new Rect(x + rng.range(-8, 8) * (k / 30), z + rng.range(-10, 14) * (k / 30), hx, hz, rng.range(-0.3, 0.3)); if (this.fits(rc, 1, 1)) { this.taken.push(rc); return rc; } } return null; };
    this.graveyard = spot(m * 84, -98, 12, 8.5);
    this.park = spot(-m * 86, -100, 12.5, 10);
  }

  // ---------- дома ----------
  makeHouses(rng) {
    const H = this.houses;
    const tryPut = (x, z, w, d, r, zone, name) => {
      const rect = new Rect(x, z, w / 2, d / 2, r);
      if (!this.fits(rect, zone === 'core' ? 0.18 : 0.45, 0.35)) return null;
      const ys = [...rect.corners(), [x, z]].map(([a, b]) => this.gy(a, b)), lo = Math.min(...ys), hi = Math.max(...ys);
      if (hi - lo > 1.7) return null; const f = Math.min(...[-1.5, 0, 1.5].map((q) => this.gy(rect.wx(q, d / 2 + 1.2), rect.wz(q, d / 2 + 1.2)))); if (hi + 0.2 - f > 1.0) return null; // к двери не подняться
      const h = { i: H.length, rect, w, d, zone, street: name, y: hi + rng.range(0.1, 0.22), lo };
      H.push(h); this.taken.push(rect); return h;
    };
    // дома вдоль линии фронта: точка p, наружу к улице — нормаль n
    const row = (path, side, hw, zone, name, s0 = 0, s1 = path.len) => {
      let s = s0;
      while (s < s1 - 5) {
        const far = Math.hypot(path.at(s).x, path.at(s).z);
        const w = zone === 'core' ? rng.range(6.2, 9.2) : rng.range(6.4, 10.4), d = zone === 'core' ? rng.range(8.6, 11.5) : rng.range(6.8, 9.6);
        const q = path.at(s + w / 2), nx = -q.dz * side, nz = q.dx * side, set = hw + rng.range(0.55, zone === 'core' ? 0.8 : 1.5);
        const x = q.x + nx * (set + d / 2), z = q.z + nz * (set + d / 2), r = Math.atan2(-nx, -nz);
        const z2 = far < 60 ? 'core' : far < 104 ? 'mid' : 'edge';
        if (tryPut(x, z, w, d, r, zone === 'core' ? 'core' : z2, name)) s += w + (zone === 'core' ? rng.range(0.2, 0.6) : rng.chance(0.24) ? rng.range(2.2, 5) : rng.range(0.6, 1.7));
        else s += 1.1;
      }
    };
    // вокруг площади — нарядные дома вплотную
    const sq = [[[-26, 20], [26, 20], 1], [[-26, -20], [26, -20], -1], [[26, -20], [26, 20], -1], [[-26, -20], [-26, 20], 1]];
    for (const [a, b, sg] of sq) row(new Path([a, b]), sg, 1.15, 'core', 'Рыночная площадь');
    for (const s of [this.main, this.mainN, this.east, this.west]) for (const k of rng.shuffle([1, -1])) row(s.p, k, s.hw, 'mid', s.name);
    for (const s of [this.loopE, this.loopW]) for (const k of [1, -1]) row(s.p, k, s.hw, 'mid', s.name);
    for (const s of this.streets) if (![this.main, this.mainN, this.east, this.west, this.loopE, this.loopW, this.ring, ...this.gardenLanes].includes(s)) for (const k of [1, -1]) row(s.p, k, s.hw, 'mid', s.name);
    for (const k of [1, -1]) row(this.ring.p, k, this.ring.hw, 'edge', this.ring.name);
    // облик каждого дома
    for (const h of H) this.styleHouse(h, rng.fork(h.i));
  }

  styleHouse(h, r) {
    const core = h.zone === 'core', edge = h.zone === 'edge';
    h.seed = r.s;
    h.rich = core ? r.range(0.65, 1) : edge ? r.range(0, 0.45) : r.range(0.25, 0.75);
    h.floors = core ? (r.chance(0.62) ? 3 : 2) : edge ? (r.chance(0.55) ? 1 : 2) : r.weighted([[1, 0.14], [2, 0.7], [3, 0.16]]);
    if (h.w * h.d < 52 && h.floors === 3) h.floors = 2;
    h.fh = []; for (let i = 0; i < h.floors; i++) h.fh.push(i === 0 ? r.range(2.75, 3.05) : r.range(2.5, 2.7));
    // материал низа и верха: фахверк, камень, доски
    h.low = r.weighted([['stone', core ? 4 : 3], ['plaster', 3], ['timber', core ? 1 : 3], ['plank', edge ? 2 : 0]]);
    h.high = h.floors > 1 ? r.weighted([['timber', 7], ['plaster', 1.6], ['plank', edge ? 2 : 0.4]]) : h.low;
    if (h.floors === 1 && h.low === 'stone' && r.chance(0.5)) h.low = 'timber';
    h.jetty = h.floors > 1 && h.high === 'timber' && r.chance(core ? 0.85 : 0.6) ? r.range(0.32, 0.5) : 0;
    h.plaster = r.pick(core ? ['#f0e2c2', '#ecd3a4', '#e6c08a', '#dfe3d4', '#eab9a0', '#f2ead8', '#c9d3cf', '#e8caa8'] : ['#eadfc6', '#e2d0ad', '#d9c49c', '#efe6d2', '#d8c7ae', '#e0b894', '#cfd0be']);
    h.beam = r.pick(['#4a3424', '#5b4230', '#3d2c20', '#6a4a30', '#52392a']);
    h.stone = r.pick(['#a79f92', '#9c968c', '#b3a893', '#a49a86']);
    h.roof = edge && r.chance(0.42) ? 'thatch' : r.chance(core ? 0.3 : 0.16) ? 'slate' : 'tile';
    h.roofCol = h.roof === 'thatch' ? r.pick(['#c4a562', '#b0935a', '#a48b5c']) : h.roof === 'slate' ? r.pick(['#5f6b78', '#6b7280', '#586673']) : r.pick(['#a5543d', '#9a4a36', '#ad6448', '#8c4636', '#a45d48', '#7f4335', '#b07052', '#94523f']);
    h.pitch = h.roof === 'thatch' ? r.range(0.92, 1.02) : r.range(0.86, 1.05);
    // конёк вдоль улицы или торцом к ней
    h.gableFront = core ? r.chance(0.72) : h.w < 7.6 ? r.chance(0.6) : r.chance(0.25);
    h.accent = r.pick(['#6f3b30', '#3f5b46', '#38506b', '#7a5a2c', '#5a3f5e', '#8a4a34', '#4c6a5a']);
    h.stairSide = r.sign();                                   // лестница у стены X = stairSide·hx
    h.doorX = -h.stairSide * r.range(0.05, 0.3) * (h.w - 3); // дверь не упирается в лестницу
    h.chimZ = r.range(-0.24, 0.02) * h.d;
    h.dormers = h.floors > 1 && h.roof !== 'thatch' && !h.gableFront && r.chance(0.55) ? (h.w > 8.4 ? 2 : 1) : 0;
    h.ivy = r.chance(edge ? 0.12 : 0.2); h.boxes = r.chance(core ? 0.6 : 0.35);
    h.shutters = r.chance(0.72); h.bench = r.chance(0.35);
    h.backDoor = !core && r.chance(0.6);
  }

  // ---------- дворы ----------
  makeYards(rng) {
    for (const h of this.houses) {
      const r = rng.fork(h.i + 500), R = h.rect;
      for (const dep of [9, 7, 5]) {
        const w = h.w - 0.4, yard = new Rect(R.wx(0, -R.hz - 0.35 - dep / 2), R.wz(0, -R.hz - 0.35 - dep / 2), w / 2, dep / 2, R.r);
        if (!this.fits(yard, 0.1, 0.8)) continue;
        const kind = r.weighted([['garden', 4], ['orchard', 2.4], ['work', 2], ['flowers', 1.5]]);
        this.yards.push({ rect: yard, h, kind, seed: r.s }); this.taken.push(yard); h.yard = this.yards.length - 1;
        break;
      }
      if (h.yard === undefined) h.backDoor = false;
    }
    // зелень на пустырях
    const t = rng.fork('trees');
    for (let k = 0; k < 900; k++) {
      const a = t.next() * TAU, d = Math.sqrt(t.next()) * 176, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (this.wallDist(x, z) < 6 || this.hillDist(x, z) < -6) continue;
      const rc = new Rect(x, z, 1.5, 1.5, 0);
      if (!this.clearOfStreets(rc, 0.4)) continue;
      let ok = true; for (const o of this.taken) if (rc.hits(o, 0.6)) { ok = false; break; }
      if (!ok || this.trees.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 22)) continue;
      const north = z < -80;
      this.trees.push({ x, z, name: t.weighted([['linden', 4], ['apple', north ? 7 : 2], ['birch', 1.2], ['oak', north ? 1 : 0.4], ['bush', 3]]), s: t.range(0.8, 1.15), yaw: t.next() * 6, v: t.int(0, 1) });
    }
  }

  // ---------- фонари ----------
  makeLamps(rng) {
    const L = this.lamps, ok = (x, z) => { for (const o of this.taken) if (o !== this.taken[0] && o.dist(x, z) < 0.35) return false; return !L.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 90); };
    for (const s of [this.main, this.mainN, this.east, this.west, this.loopE, this.loopW]) {
      let side = rng.sign(); const step = s.hw > 3 ? 15 : 21;
      for (let t = step * 0.5; t < s.p.len - 2; t += step) {
        const q = s.p.at(t);
        for (const k of [side, -side]) {
          const x = q.x - q.dz * k * (s.hw + 0.12), z = q.z + q.dx * k * (s.hw + 0.12);
          if (this.wallDist(x, z) > 4 && ok(x, z) && !this.byDoor(x, z)) { L.push({ x, z, y: this.gy(x, z), yaw: Math.atan2(q.dz * k, -q.dx * k) }); break; }
        }
        side = -side;
      }
    }
    for (const [x, z] of [[-22, -16], [22, -16], [-22, 16], [22, 16], [0, 11], [0, -11]]) L.push({ x, z, y: this.gy(x, z), yaw: 0, square: true });
  }

  // ---------- хозяева ----------
  makePeople(rng) {
    const fam = rng.shuffle(FAMILY.slice()); let fi = 0;
    const once = new Map();
    for (const h of this.houses) {
      const r = rng.fork(h.i);
      const list = Object.entries(TRADES).filter(([, t]) => (h.zone === 'core' ? !t.poor : h.zone === 'edge' ? !t.rich : true) && !(t.rich && h.rich < 0.45))
        .map(([k, t]) => [k, t.w * (h.zone === 'core' && (t.shop || t.rich) ? 3 : 1) * (h.zone === 'edge' && t.poor ? 2 : 1) / (1 + (once.get(k) || 0) * 0.7)]);
      h.trade = r.weighted(list); once.set(h.trade, (once.get(h.trade) || 0) + 1);
      const t = TRADES[h.trade], fem = t.female || r.chance(0.18);
      const family = fam[fi++ % fam.length];
      const owner = { name: r.pick(fem ? FEMALE : MALE), family, female: fem, role: t.name, age: r.int(26, 64) };
      h.people = [owner];
      if (h.trade !== 'widow' && r.chance(0.72)) h.people.push({ name: r.pick(fem ? MALE : FEMALE), family, female: !fem, role: fem ? 'муж' : 'жена', age: clamp(owner.age + r.int(-6, 4), 20, 66) });
      const kids = h.people.length > 1 ? r.weighted([[0, 3], [1, 4], [2, 3], [3, 1]]) : r.chance(0.3) ? 1 : 0;
      for (let k = 0; k < kids; k++) { const g = r.chance(0.5); h.people.push({ name: r.pick(g ? FEMALE : MALE), family, female: g, role: g ? 'дочь' : 'сын', age: r.int(5, 17), child: true }); }
      h.title = 'Дом ' + t.gen; h.owner = `${owner.name} ${family}`;
    }
  }

  /** Общественные здания, которые строятся тем же набором, что и дома. */
  makeSpecial(rng) {
    const add = (id, o) => {
      const M = this.marks[id], R = o.rect || M.rect, ys = [...R.corners(), [R.x, R.z]].map(([a, b]) => this.gy(a, b));
      const h = { i: 1000 + this.houses.length, id, rect: R, w: R.hx * 2, d: R.hz * 2, zone: 'core', special: true, street: '', y: Math.max(...ys) + 0.16, lo: Math.min(...ys), seed: rng.fork(id).s, rich: 0.8, fh: [], stone: '#a79f92', plaster: '#ecd9b4', beam: '#4a3424', roof: 'tile', roofCol: '#94523f', pitch: 0.98, gableFront: false, accent: '#6f3b30', stairSide: 1, doorX: 0, chimZ: 0, dormers: 0, ivy: false, boxes: true, shutters: true, bench: true, backDoor: false, jetty: 0.45, low: 'stone', high: 'timber', people: [], title: M.name, name: M.name, public: true, ...o };
      h.floors = h.fh.length; const own = o.keeper; h.people = own ? [own] : []; h.owner = own ? `${own.name} ${own.family}` : ''; this.houses.push(h); M.house = h; return h;
    };
    add('tavern', { trade: 'innkeeper', fh: [3.3, 2.7], doorX: -1.6, stairSide: this.mir > 0 ? 1 : -1, dormers: 3, roofCol: '#9a4a36', plaster: '#f0dcb0', accent: '#7a4a2c', ivy: true, big: true, keeper: { name: 'Бруно', family: 'Обер', role: 'трактирщик', age: 51 } });
    add('hall', { trade: 'mayor', fh: [3.5, 3.0], doorX: 0, stairSide: 1, dormers: 0, roof: 'slate', roofCol: '#5f6b78', plaster: '#f0e4c8', accent: '#38506b', jetty: 0.4, clock: true, big: true, keeper: { name: 'Рупрехт', family: 'Адлер', role: 'бургомистр', age: 58 } });
    add('barracks', { trade: 'sergeant', fh: [3.0, 2.6], doorX: -1.2, stairSide: 1, low: 'stone', high: 'plank', jetty: 0, boxes: false, roof: 'slate', roofCol: '#6b7280', accent: '#7d2f2a', big: true, keeper: { name: 'Хартман', family: 'Штайн', role: 'сержант стражи', age: 44 } });
    const sm = this.marks.smithy.rect; // жилая половина кузницы, вторая — открытый горн
    add('smithy', { rect: new Rect(sm.wx(-3.9, 0), sm.wz(-3.9, 0), 3.4, 5.4, sm.r), trade: 'smith', fh: [2.9, 2.6], doorX: 0.6, stairSide: -1, low: 'stone', high: 'timber', gableFront: true, dormers: 0, boxes: false, accent: '#4a4a52', title: 'Кузница Освальда', keeper: { name: 'Освальд', family: 'Штайн', role: 'кузнец', age: 47 } });
  }

  /** Фермерские дома за стенами. */
  makeFarms(rng) {
    let k = 0; const fam = [['Дирк', 'Бауэр', 'Марта'], ['Конрад', 'Шефер', 'Ида']];
    for (const p of this.geo.places) {
      if (p.id !== 'farm') continue; const x = p.x - this.site.x, z = p.z - this.site.z, r = rng.fork('ф' + k), m = k ? -1 : 1, rect = new Rect(x - m * 1.5, z + 8.6, 5.3, 4.2, Math.PI + m * 0.06), ys = [...rect.corners(), [rect.x, rect.z]].map(([a, b]) => this.gy(a, b));
      const h = { i: 2000 + k, id: 'farm' + k, rect, w: 10.6, d: 8.4, zone: 'edge', street: p.name, y: Math.max(...ys) + 0.2, lo: Math.min(...ys), outside: true }; this.styleHouse(h, r);
      Object.assign(h, { trade: 'farmer', floors: 2, fh: [2.9, 2.5], rich: 0.45, roof: 'thatch', roofCol: k ? '#a89158' : '#b89a5c', pitch: 0.98, gableFront: false, jetty: 0, low: 'stone', high: 'timber', dormers: 0, backDoor: true, boxes: true, ivy: true, bench: true, title: k ? 'Дом на Заречной ферме' : 'Дом на Хуторе у дубов' });
      const [m1, f, w] = fam[k]; h.people = [{ name: m1, family: f, female: false, role: 'фермер', age: 41 + k * 7 }, { name: w, family: f, female: true, role: 'жена', age: 38 + k * 5 }, { name: k ? 'Йост' : 'Лизбет', family: f, female: !k, role: k ? 'сын' : 'дочь', age: 12, child: true }]; h.owner = m1 + ' ' + f; this.houses.push(h); k++;
    }
  }

  /** Подпись места для игрока. */
  placeName(x, z) {
    if (this.square.contains(x, z, 1)) return 'Рыночная площадь';
    const c = this.castle; if (Math.abs(x - c.x) < 34 && z < -100 && z > -150) return 'Замок Аренбург';
    for (const k in this.marks) if (this.marks[k].rect.contains(x, z, 0.5)) return this.marks[k].name;
    if (this.graveyard?.contains(x, z, 1)) return 'Старое кладбище';
    if (this.park?.contains(x, z, 1)) return 'Дворцовый пруд';
    const s = this.streetAt(x, z, 4); if (s) return s.name;
    return this.wallDist(x, z) > 0 ? 'Аренбург' : null;
  }
}
