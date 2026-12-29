import { Geo } from '../geo.js';
import { RNG } from '../../core/rng.js';
import { Rect, TAU, clamp } from '../../core/math.js';
import { Place } from './place.js';
import { SettlePlan, settle } from './village.js';
import { CavePlan, cave } from './caves.js';
import { HermitPlan, hermit } from './hermits.js';
import { RuinPlan, ruin } from './ruins.js';
import { TowerPlan, tower } from './towers.js';
import { StonePlan, stones } from './stones.js';
import { CampPlan, camp, CartPlan, cart, BeePlan, bees } from './camps.js';
import { FishPlan, fish, WreckPlan, wreck } from './water.js';
import { SpringPlan, spring } from './springs.js';
import { ShrinePlan, shrine, MilePlan, mile, WellPlan, wellstop, GravePlan, grave } from './road.js';
import { GiantPlan, giant, MillPlan, mill } from './grand.js';
import { MinePlan, mine } from './mines.js';
import { FarPlan, far } from './far.js';

// Что чем строить. План места создаётся до запекания рельефа (пруды, поля), модели — когда нужны.
const SETTLE = new Set(['village', 'hamlet', 'farm', 'inn', 'post']);
const MAKE = { cave: [CavePlan, cave], hermit: [HermitPlan, hermit], ruin: [RuinPlan, ruin], tower: [TowerPlan, tower], stones: [StonePlan, stones], camp: [CampPlan, camp], cart: [CartPlan, cart], bees: [BeePlan, bees], fish: [FishPlan, fish], wreck: [WreckPlan, wreck], spring: [SpringPlan, spring], shrine: [ShrinePlan, shrine], mile: [MilePlan, mile], wellstop: [WellPlan, wellstop], grave: [GravePlan, grave], giant: [GiantPlan, giant], mill: [MillPlan, mill], mine: [MinePlan, mine], far: [FarPlan, far] }; // вид места: план и строитель
const maker = (p) => MAKE[p.old ? 'far' : p.kind];
export const planOf = (geo, p) => (SETTLE.has(p.kind) ? new SettlePlan(geo, p) : maker(p) ? new (maker(p)[0])(geo, p) : null);
/** План места готов: его пруды, холмы и ямы входят в рельеф. */
function ready(geo, p) { p.plan = planOf(geo, p); if (p.plan?.digs.length) p.dig = p.plan.digs.map((d) => ({ ...d, x: d.x + p.x, z: d.z + p.z })); return p.plan; }
const forget = (geo) => { geo.cX.fill(0x7fffffff); if (geo.kX) geo.kX.fill(0x7fffffff); };
/** Построить место: возвращает Place с сетками, опорами, дверями, огнями и подписями. */
export function buildPlace(geo, p) { if (!p.plan) { ready(geo, p); forget(geo); } const plan = p.plan; if (!plan) return null; const place = new Place(plan); for (const _ of (SETTLE.has(p.kind) ? settle : maker(p)[1])(place)) void _; return place; }

/** Что сеют в каждой стране. */
const CROPS = [[['wheat', 6], ['rye', 3], ['cabbage', 2], ['plow', 2], ['oats', 2], ['flax', 1.4], ['apple', 1.2]], [['rye', 5], ['oats', 4], ['cabbage', 3], ['plow', 2], ['flax', 2]], [['rye', 3], ['herbs', 4], ['pumpkin', 3], ['flax', 3], ['cabbage', 2], ['plow', 1]], [['wheat', 3], ['melon', 3], ['cotton', 4], ['dates', 4], ['herbs', 1]], [['vines', 6], ['lavender', 4], ['olives', 4], ['wheat', 2], ['sunflower', 3]]];
/** Поля вокруг деревень и хуторов: на пологих местах, не на дорогах и не друг на друге. */
function plough(geo) {
  const grid = new Map(), key = (x, z) => Math.floor(x / 128) * 4096 + Math.floor(z / 128), put = (f) => { const R = Math.hypot(f.hx, f.hz) + 2; for (let j = Math.floor((f.z - R) / 128); j <= Math.floor((f.z + R) / 128); j++) for (let i = Math.floor((f.x - R) / 128); i <= Math.floor((f.x + R) / 128); i++) { const k = i * 4096 + j; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(f); } };
  for (const f of geo.fields) put(f); geo.fieldAt = (x, z) => { const l = grid.get(key(x, z)); if (l) for (const f of l) { const dx = x - f.x, dz = z - f.z; if (Math.abs(dx * f.c - dz * f.s) < f.hx && Math.abs(dx * f.s + dz * f.c) < f.hz) return f; } return null; };
  for (const p of geo.wild) {
    const n = { village: 6, hamlet: 4, farm: 2, inn: 1 }[p.kind]; if (!n) continue; const r = new RNG(`поля:${p.n}:${geo.seedStr}`); let c = 0, a0 = r.next() * TAU; const mine = [];
    for (let t = 0; t < n * 34 && c < n; t++) {
      const hx = r.range(13, 25), hz = r.range(18, 34), near = c ? r.pick(mine) : null, a = near && r.chance(0.6) ? Math.atan2(near.x - p.x, near.z - p.z) + r.range(-0.5, 0.5) : a0 + t * 2.39996, d = p.r * 0.92 + hz + r.range(2, 46), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d, y0 = geo.shaped(x, z); if (y0 < 3 || geo.land(x, z) < 0.02) continue;
      const rr = a + r.range(-0.12, 0.12) + (r.chance(0.3) ? Math.PI / 2 : 0), R = new Rect(x, z, hx, hz, rr); let ok = true, lo = 1e9, hi = -1e9; for (let i = -2; i <= 2 && ok; i++) for (let j = -2; j <= 2 && ok; j++) { const X = R.wx(i * (hx + 2) / 2, j * (hz + 2) / 2), Z = R.wz(i * (hx + 2) / 2, j * (hz + 2) / 2), y = geo.shaped(X, Z); lo = Math.min(lo, y); hi = Math.max(hi, y); if (geo.roadEdge(X, Z) < 2.4 || geo.riverFar(X, Z) < 40 || Math.hypot(X - p.x, Z - p.z) < p.r * 0.86 || geo.fieldAt(X, Z) || geo.slopeN(X, Z) > 0.24) ok = false; } if (!ok || hi - lo > (hx + hz) * 0.17) continue;
      if (geo.wild.some((q) => q !== p && Math.hypot(q.x - x, q.z - z) < q.r + Math.max(hx, hz) + 4) || geo.sites.some((s) => Math.hypot(s.x - x, s.z - z) < 330)) continue; const type = r.weighted(CROPS[p.realm]), f = { x, z, hx, hz, r: rr, c: Math.cos(rr), s: Math.sin(rr), type, seed: r.int(1, 1e6), of: p.n }; geo.fields.push(f); put(f); mine.push(f); c++;
    }
  }
}
/** Континент, где всё на своих местах: планы поселений, пруды, поля. Для запекания мира. */
export function wildGeo(seed, o = {}) {
  const geo = new Geo(seed, { wild: true }); if (o.bare) return geo;
  for (const p of geo.wild) ready(geo, p); forget(geo); for (const p of geo.wild) if (p.plan) p.plan.geo.fieldAt = (x, z) => geo.fieldAt(x, z); plough(geo); return geo;
}
export { clamp };
