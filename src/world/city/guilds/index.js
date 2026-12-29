import { Rect, Path, spline } from '../../../core/math.js';
import { guild } from '../../../game/guilds.js';
import { NAIL, nailRooms } from './nail.js';
import { GLOVE, gloveRooms } from './glove.js';
import { OWL, owlRooms } from './owl.js';

// Дома трёх гильдий Аренбурга. Они встают в план последними и ничего не сдвигают: ни домов, ни жителей.

export const HALLS = [NAIL, GLOVE, OWL];
export const guildRooms = { nail: nailRooms, glove: gloveRooms, owl: owlRooms };

/** Ставит дома гильдий: место, тропа к двери, расчищенный двор. */
export function placeGuilds(plan, rng) {
  const bare = [], ways = [], lamps = [];
  HALLS.forEach((B, k) => {
    const G = guild(B.id), R = new Rect(B.x, B.z, B.w / 2, B.d / 2, B.r), ys = [...R.corners(), [R.x, R.z]].map(([a, b]) => plan.gy(a, b)), hi = Math.max(...ys), lo = Math.min(...ys), r = rng.fork(B.id), M = { id: B.id, name: G.full, rect: R, y: hi + 0.14, guild: true };
    const h = { i: 3000 + k, id: B.id, rect: R, w: B.w, d: B.d, special: true, guild: true, street: '', y: hi + B.rise, lo, seed: r.s, zone: 'core', dormers: 0, doorX: 0, ivy: false, backDoor: false, people: [], owner: '', title: G.full, name: G.full, public: true, outside: !!B.outside, ...B.h }; h.floors = h.fh.length;
    plan.marks[B.id] = M; M.house = h; plan.houses.push(h); plan.taken.push(R); bare.push(new Rect(R.x, R.z, R.hx + 2.2, R.hz + 2.2, R.r));
    h.groomed = []; for (const [u, v, a, b, kind, val = 0.8, soft = 1.8] of B.yards) { const q = new Rect(R.wx(u, v), R.wz(u, v), a, b, R.r); plan.taken.push(q); bare.push(q); h.groomed.push(q); if (kind) (plan.groomed ||= []).push({ rect: q, kind, v: val, soft }); } // двор: без травы и деревьев, земля утоптана или вымощена
    for (const w of B.ways) { const s = { name: G.full, p: new Path(spline(w.p.map(([u, v]) => (w.world ? [u, v] : [R.wx(u, v), R.wz(u, v)])), 2)), hw: w.hw, kind: w.kind }; plan.streets.push(s); ways.push(s); }
    for (const [u, v] of B.lamps || []) lamps.push({ x: R.wx(u, v), z: R.wz(u, v), y: plan.gy(R.wx(u, v), R.wz(u, v)), yaw: R.r, square: true });
  });
  plan.weed = () => { const free = (q) => !bare.some((b) => b.contains(q.x, q.z, 0.6)) && !ways.some((w) => w.p.p.some(([x, z]) => Math.hypot(x - q.x, z - q.z) < w.hw + 0.9)); plan.trees = plan.trees.filter(free); plan.lamps = plan.lamps.filter((q) => lamps.includes(q) || free(q)); }; plan.lamps.push(...lamps); plan.weed(); // ещё раз — после того, как округа посадит свои деревья
}
