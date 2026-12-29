import { CAPITALS } from '../realms/index.js';
import { RNG } from '../../core/rng.js';
import { Rect, Path, TAU, clamp } from '../../core/math.js';
import { Geom } from '../../engine/geom.js';
import { Sinks, Solids } from '../city/kit.js';
import { RealmPlan } from '../city/base.js';
import { buildHouse } from '../city/house.js';
import { houseInterior } from '../city/interior.js';
import { setEmblem } from '../city/furniture.js';
import { Street } from '../realms/street.js';

// Место между столицами: маленький «город» со своими осями, домами, дверями, опорами и огнями.
// Строители столиц работают с ним так же, как со столицей.

const CH = 52;
/** Рельеф общий, а середина, случайность и утоптанные площадки — свои. */
export function localGeo(geo, p) { const G = Object.create(geo); G.site = { x: p.x, z: p.z, base: p.y }; G.seedStr = `${geo.seedStr}:${p.kind}:${p.n}`; G.patches = []; return G; }

/** План места: дороги, которые через него проходят, и всё, что нужно строителям. */
export class WildPlan extends RealmPlan {
  constructor(geo, p, D) {
    super(localGeo(geo, p), { lanes: [], trades: {}, ...D, id: p.kind + p.n, name: p.name }); this.p = p; this.R = p.r; this.r = this.rng.fork('место'); this.poly = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU; return [Math.cos(a) * (p.r + 12), Math.sin(a) * (p.r + 12)]; });
    this.digs = []; this.crops = []; this.through(geo); this.sample();
  }
  /** Точка в местных осях места: a — вправо, b — вперёд (туда, куда смотрит p.yaw). */
  at(a, b) { const c = Math.cos(this.p.yaw), s = Math.sin(this.p.yaw); return [a * c + b * s, -a * s + b * c]; }
  /** Куски дорог внутри места становятся его улицами. */
  through(geo) {
    const { p } = this, R = p.r + 20; for (const rd of geo.roads) {
      let run = []; const flush = () => { if (run.length > 1) { const P = new Path(run); if (P.len > 8) this.streets.push({ name: rd.way ? 'Большая дорога' : 'Просёлок', p: P, hw: rd.way ? rd.w : Math.max(1.5, rd.w), kind: 'dirt', road: true, way: rd.way || 0, own: rd.track === p.n }); } run = []; };
      for (const [x, z] of rd.pts) { const a = x - p.x, b = z - p.z; if (a * a + b * b < R * R) run.push([a, b]); else flush(); } flush();
    }
  }
  /** Ближайшая точка дороги: {s, t, d, x, z}. */
  nearRoad(x = 0, z = 0) { let b = null; for (const s of this.streets) { if (!s.road) continue; const q = s.p.dist(x, z); if (!b || q.d < b.d) { const u = s.p.at(q.s); b = { s, t: q.s, d: q.d, x: u.x, z: u.z, dx: u.dx, dz: u.dz }; } } return b; }
  tree(x, z, name, s = 1, o = {}) { this.trees.push({ x, z, name, s, yaw: this.r.next() * 6, v: this.r.int(0, 1), ...o }); }
  /** Свободен ли круг: не на дороге, не в доме, не в другом дереве. */
  open(x, z, R, o = {}) { if (Math.hypot(x, z) + R > this.R + (o.out ?? 4)) return false; for (const q of this.taken) if (q.dist(x, z) < R + (o.pad ?? 0.3)) return false; for (const s of this.streets) if (s.p.dist(x, z).d < s.hw + R + (o.road ?? 0.3)) return false; return !this.trees.some((t) => Math.hypot(t.x - x, t.z - z) < (o.tree ?? R + 0.8)); }
  /** Занять круг. */
  keep(x, z, R) { const q = new Rect(x, z, R, R, 0); this.taken.push(q); return q; }
  /** Случайное свободное место: в кольце a…b от середины. */
  spot(R, a, b, o = {}) { const r = o.r || this.r; for (let k = 0; k < (o.tries || 60); k++) { const t = r.next() * TAU, d = r.range(a, b), x = Math.cos(t) * d + (o.x || 0), z = Math.sin(t) * d + (o.z || 0); if (this.open(x, z, R, o) && (!o.ok || o.ok(x, z))) return [x, z]; } return null; }
}

export class Place {
  constructor(plan) {
    const R = CAPITALS[plan.p.realm]; this.plan = plan; this.geo = plan.geo; this.p = plan.p; this.ox = plan.p.x; this.oz = plan.p.z; this.realm = { ...R, paved: [] }; setEmblem(R.i || 0);
    this.gates = []; this.interiors = []; this.chunks = new Map(); this.col = new Solids(); this.lights = []; this.acts = []; this.smoke = []; this.flames = []; this.water = new Geom(1024); this.clocks = []; this.pets = []; this.vendors = []; this.sounds = []; this.reserved = []; this.ponds = []; this.wells = []; this.bare = []; this.spinners = []; this.roofs = []; this.jobs = []; this.boxes = []; this.beds = []; this.labels = []; this.grids = [];
    this.doors = { list: [], add: (d) => { d.open = 0; d.a = 0; d.id = this.doors.list.length + 1; const c = d.color; d.rgb = typeof c === 'string' ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : c; this.doors.list.push(d); return d; } };
    if (globalThis.FOLK_WANTED) this.acts.folk = []; /* рабочие места жителей: tools/bake/folkwild.mjs */ this.env = { col: this.col, lights: this.lights, acts: this.acts, smoke: this.smoke, flames: this.flames, doors: { push: (d) => this.doors.add(d) }, gy: (x, z) => plan.gy(x, z), interiors: this.interiors, water: this.water, sinks: (x, z) => this.sinks(x, z), plan, city: this, place: this };
  }
  sinks(x, z) { const i = Math.floor(x / CH + 0.5), j = Math.floor(z / CH + 0.5), k = i + ':' + j; let c = this.chunks.get(k); if (!c) { this.chunks.set(k, c = { i, j, x: i * CH, z: j * CH, s: new Sinks({ base: new Geom(2048), near: new Geom(2048), fine: new Geom(1024) }) }); const m = c.s.room = new Geom(1024); m.boxes = this.boxes; m.beds = this.beds; } return c.s; } // room — то, что видно только изнутри построек
  houses() { const { plan, env } = this; for (const h of plan.houses) { h.people = h.people || []; h.title = h.title || 'Дом'; buildHouse(h, plan, this.sinks(h.rect.x, h.rect.z), h.gy ? { ...env, gy: h.gy } : env); this.addHouse(h); } }
  addHouse(h) { const R = h.rect, j = h.layout.floors[h.layout.floors.length - 1].zf - h.layout.hz, rect = j ? new Rect(R.wx(0, j / 2), R.wz(0, j / 2), R.hx, R.hz + j / 2, R.r) : R; this.interiors.push({ id: h.id || 'h' + h.i, house: h, title: h.title, rect, y0: h.y, y1: h.y + h.layout.top, day: h.dayK, lum: h.lumK, build: (ctx) => houseInterior(h, this.plan, ctx) }); }
  addSpinner(x, y, z, yaw, build, o = {}) { const g = new Geom(1024), cloth = new Geom(256); build(g, cloth); const s = { g, cloth, x, y, z, yaw, axis: o.axis || 'y', wind: o.wind || 0, speed: o.speed || 0, arm: o.arm || 0, far: !!o.far }; this.spinners.push(s); return s; }
  addGate(o) { this.gates.push(o); return o; }
  /** Набор для расстановки вещей: создаётся после домов, чтобы не загораживать двери. */
  street(id = 'двор') { return new Street(this.env, id); }
}
export const rngOf = (geo, p, key) => new RNG(`${key}:${p.n}:${geo.seedStr}`);
export { Rect, clamp };
