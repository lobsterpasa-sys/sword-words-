import { RNG } from '../../core/rng.js';
import { Rect } from '../../core/math.js';

// Общий набор для улиц всех столиц. Следит, чтобы вещи не стояли у дверей, в домах и друг на друге,
// и сразу ставит им опоры, подписи, огни и места для продавцов.

export class Street {
  constructor(env, id) {
    const { plan, city } = env; this.env = env; this.plan = plan; this.city = city; this.r = new RNG(id + plan.geo.seedStr); this.used = [];
    this.porch = city.doors.list.filter((d) => !d.inner).map((d) => new Rect(d.cx + Math.sin(d.yaw) * 1.3, d.cz + Math.cos(d.yaw) * 1.3, 0.8, 1.35, d.yaw)); // перед дверью всегда свободно
    this.hard = plan.taken.filter((q) => !q.soft); this.soft = plan.taken.filter((q) => q.soft);
  }
  /** Поставить вещь: fn(q) рисует в местных координатах, +Z — лицом к улице. */
  put(x, z, ry, fn, o = {}) {
    const { env } = this, s = env.sinks(x, z), y = o.y ?? env.gy(x, z), c = Math.cos(ry), n = Math.sin(ry), G = [...new Set([s.near, s.cloth, s.base, s.far, s.fine].filter(Boolean))], at = (a, b) => [x + a * c + b * n, z - a * n + b * c];
    for (const g of G) g.push().home().move(x, y, z).rotY(ry); // место — всегда в осях города, даже если вещь стоит внутри другой
    const q = { g: s[o.sink || 'near'], base: s.base, near: s.near, far: s.far, fine: s.fine || s.near, cloth: s.cloth, x, z, y, ry, r: this.r, env, street: this, at,
      ground: (a, b) => env.gy(...at(a, b)) - y,
      box: (a, b, hx, hz, h, k = {}) => { const [X, Z] = at(a, b); env.col.box(new Rect(X, Z, hx, hz, ry + (k.r || 0)), y + (k.y0 ?? -0.6), y + h, k.y0 === undefined ? k : { ...k, y0: y + k.y0 }); },
      cyl: (a, b, R, h, k = {}) => { const [X, Z] = at(a, b); env.col.cyl(X, Z, R, y + (k.y0 ?? -0.6), y + h, k.y0 === undefined ? k : { ...k, y0: y + k.y0 }); },
      act: (a, v, b, k) => { const [X, Z] = at(a, b); env.acts.push({ x: X, y: y + v, z: Z, ...k, yaw: ry + (k.ry || 0) }); },
      job: (a, b, role, act, r2 = 0, k = {}) => { if (!env.acts.folk) return; const [X, Z] = at(a, b); env.acts.folk.push({ x: X, y: y + (k.v ?? 0), z: Z, free: k.v === undefined, yaw: ry + r2, role, act, ...k }); }, // рабочее место жителя
      sit: (a, v, b, k = {}) => q.act(a, v, b, { type: 'sit', label: 'Сесть на скамью', ...k }),
      light: (a, v, b, k = {}) => { const [X, Z] = at(a, b); env.lights.push({ x: X, y: y + v, z: Z, r: 9, k: 0.7, ...k }); },
      flame: (a, v, b, s2, k = {}) => { const [X, Z] = at(a, b); env.flames.push({ x: X, y: y + v, z: Z, s: s2, ...k }); },
      smoke: (a, v, b, k = {}) => { const [X, Z] = at(a, b); env.smoke.push({ x: X, y: y + v, z: Z, ...k }); },
      sound: (kind, v, k = {}) => env.city.sounds.push({ kind, x, y: y + v, z, r: 24, k: 0.6, ...k }) };
    fn(q); for (const g of G) g.pop(); return q;
  }
  /** Свободно ли место. edge — на сколько вещь может заходить на мостовую от края. */
  free(x, z, hx, hz, ry = 0, o = {}) {
    const q = new Rect(x, z, hx, hz, ry); if (this.hard.some((a) => q.hits(a, 0.12)) || this.used.some((a) => q.hits(a, o.air ?? 0.4)) || this.porch.some((a) => q.hits(a, 0.1))) return false; if (!o.soft && this.soft.some((a) => q.hits(a, 0.1))) return false;
    if (o.edge !== false) { const s = this.plan.streetAt(x, z, 3); if (s && s.p.dist(x, z).d < s.hw - (o.edge ?? 0.9)) return false; }
    const y = this.env.gy(x, z); for (const [a, b] of q.corners(0)) if (Math.abs(this.env.gy(a, b) - y) > (o.flat ?? 0.28)) return false; return !this.env.city.bare.some((b) => b.contains && b.contains(x, z, 0.2));
  }
  gy(p) { return this.env.gy(p[0], p[1]); }
  use(x, z, hx, hz, ry = 0) { this.used.push(new Rect(x, z, hx, hz, ry)); }
  /** Поставить, если свободно. */
  place(x, z, ry, hx, hz, fn, o = {}) { if (!this.free(x, z, hx, hz, ry, o)) return null; this.use(x, z, hx, hz, ry); return this.put(x, z, ry, fn, o); }
  /** Фонари плана: рисует страна, столбик для дальнего вида тоже она. */
  lamps(fn) { for (const l of this.plan.lamps) this.put(l.x, l.z, l.yaw, (q) => { fn(q, l); q.cyl(0, 0, l.square ? 0.3 : 0.17, 3); }, { y: l.y }); }
  /** Прилавок с продавцом: draw рисует навес, продавец встаёт за товар. */
  stall(x, z, ry, kind, draw, o = {}) {
    this.use(x, z, o.hx || 1.5, o.hz || 1.15, ry); return this.put(x, z, ry, (q) => { draw(q, kind); if (!o.bare) { q.box(0, 0.62, 1.36, 0.38, 0.95); for (const e of [-1, 1]) q.box(e * 0.95, -0.6, 0.32, 0.32, 0.75); } const [vx, vz] = q.at(0, -0.15), f = q.at(0, 1.75); this.city.vendors.push({ x: vx, z: vz, y: q.y, yaw: ry, kind, front: f }); }, o);
  }
  /** Текст, который можно прочесть. */
  read(q, a, v, b, label, pages, k = {}) { q.act(a, v, b, { type: 'read', label, pages, ...k }); }
  /** Мелочи вдоль улиц. kinds — { имя: [вес, полуширина, полуглубина, fn, условие(улица)] }. */
  scatter(list, kinds, o = {}) {
    const { r } = this, all = Object.values(kinds); let n = 0; for (const s of list) {
      const step = o.step || (s.hw > 3 ? 7 : 10), set = all.filter((k) => !k[4] || k[4](s)); if (!set.length) continue;
      for (let t = 3; t < s.p.len - 3; t += step * r.range(0.6, 1.3)) for (const e of r.chance(0.5) ? [1, -1] : [-1, 1]) {
        const k = r.weighted(set.map((q) => [q, q[0]])), q = s.p.at(t), off = s.hw + (o.off ?? 0.1) + k[2] * 0.4, x = q.x - q.dz * e * off, z = q.z + q.dx * e * off, ry = Math.atan2(q.dz * e, -q.dx * e); if (o.ok && !o.ok(x, z)) continue; if (this.plan.lamps.some((l) => Math.hypot(l.x - x, l.z - z) < k[1] + 0.8)) continue; if (this.place(x, z, ry, k[1], k[2], k[3], { edge: 0.75 })) { n++; break; }
      }
    } return n;
  }
}
