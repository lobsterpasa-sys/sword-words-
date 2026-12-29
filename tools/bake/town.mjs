// Город или деревня → файлы для версии на C++. Снаружи — один кусок, каждая комната — свой: подгружаются по отдельности.
import { Out, surface, zst, plane } from './pack.mjs';
const S = '../../src/'; const { inside } = await import(S + 'world/city/furniture.js'), { Geom } = await import(S + 'engine/geom.js'), { Solids } = await import(S + 'world/city/kit.js');
export const KIND = { base: 0, flat: 1, far: 2, near: 3, fine: 4, glass: 5, cloth: 6, pool: 7, room: 8, spin: 9, spinCloth: 10, gate: 11 };
const rd = (v, k = 1000) => Math.round(v * k) / k, rect = (R) => [rd(R.x), rd(R.z), rd(R.hx), rd(R.hz), rd(R.r, 1e5)];
/** Простые данные без функций и ссылок на дома: числа укорочены. */
const DROP = new Set(['house', 'cell', 'solid', 'mesh', 'plan', 'env', 'q', 'o', 'pen', 'rect', 'test', 'K', 'cells']); const seen = new Set();
export const plain = (v, depth = 0) => { if (typeof v === 'number') return Number.isFinite(v) ? rd(v) : null; if (typeof v === 'function') return undefined; if (v === null || typeof v !== 'object') return v; if (depth > 5) return undefined; if (Array.isArray(v)) return v.map((q) => plain(q, depth + 1)); if (v.hx !== undefined && v.wx) return rect(v); const o = {}; for (const k in v) { if (DROP.has(k)) continue; if (typeof v[k] === 'function') { seen.add(k); continue; } const q = plain(v[k], depth + 1); if (q !== undefined) o[k] = q; } return o; };
export const functionsSeen = seen;
function solids(out, list) { out.u32(list.length); for (const c of list) { const fl = (c.floor ? 1 : 0) | (c.gate ? 2 : 0) | (c.off ? 4 : 0); out.u8(c.t).u8(fl); if (c.t === 2) out.f32(c.x, c.z, c.r, 0, 0, c.y0, c.y1); else { const R = c.rect; out.f32(R.x, R.z, R.hx, R.hz, R.r, c.t ? c.ya : c.y0, c.t ? c.yb : c.y1); } } }
/** Карты пещер: по ним ходят, по ним же считается свет. Высоты — сантиметры от уровня входа; 32767 — над головой небо, −32768 — верха нет. */
function grids(out, list) {
  out.u32(list.length); for (const g of list) { const n = g.nx * g.nz, cm = (v) => Math.max(-32768, Math.min(32767, Math.round(v * 100))); out.f32(g.x, g.z, g.cell, g.y).u32(g.nx).u32(g.nz); out.raw(g.kind); out.raw(plane(n, 3, (i, c) => (c === 0 ? cm(g.fl[i]) : c === 1 ? (g.ce[i] > 90 ? 32767 : cm(g.ce[i])) : g.roof[i] < -90 ? -32768 : cm(g.roof[i])) & 65535)); out.raw(Uint8Array.from(g.dist, (v) => Math.round(v * 100) & 255)); out.raw(g.deep); }
}
const door = (d) => ({ x: rd(d.x), y: rd(d.y), z: rd(d.z), yaw: rd(d.yaw, 1e4), w: rd(d.w), h: rd(d.h), c: d.rgb, s: d.style || 0, sw: d.sw || 1, t: d.title || '', twin: d.twin ? 1 : 0, hid: d.hidden ? 1 : 0, cx: rd(d.cx ?? d.x), cz: rd(d.cz ?? d.z), n: d.id, tn: d.twin?.id || 0, own: d.house ? d.house.id || 'h' + d.house.i : d.own || '', key: d.key || '' });
/** Комната не прямоугольная (зал в дупле, круглый храм): какие клетки прямоугольника — внутри. */
const zone = (o) => { if (!o.test) return undefined; const R = o.rect, n = Math.max(2, Math.min(72, Math.ceil(R.hx * 2 / 0.25))), m = Math.max(2, Math.min(72, Math.ceil(R.hz * 2 / 0.25))); let s = '', v = 0, k = 0, all = true; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n * 2 - 1) * R.hx, b = ((j + 0.5) / m * 2 - 1) * R.hz, x = R.wx(a, b), z = R.wz(a, b), q = o.test(x, o.y0 + 1.2, z) || o.test(x, (o.y0 + o.y1) / 2, z); all &&= !!q; v = v * 2 + (q ? 1 : 0); if (++k === 4) { s += v.toString(16); v = k = 0; } } if (k) s += (v << (4 - k)).toString(16); return all ? undefined : { n, m, b: s }; };
/** Действия без лишнего груза: вместо самого вертящегося предмета — его номер. */
const actsOf = (T, list) => plain(list.map((a) => (a.spinner ? { ...a, spinner: undefined, spin: T.spinners.indexOf(a.spinner) } : a)));
/** Решётка ворот: начало координат — верх проёма, чтобы поднималась вверх. */
function portcullis(o) { const g = new Geom(1024), n = Math.round(o.w * 2 / 0.42); g.mat('metal', '#45464b', { gloss: 0.4 }); for (let i = 0; i <= n; i++) { const x = -o.w + 0.06 + (o.w * 2 - 0.12) * i / n; g.box(x - 0.035, -o.h + 0.22, -0.035, x + 0.035, 0, 0.035, 'yY'); g.poly([[x - 0.05, -o.h + 0.24, 0.04], [x, -o.h, 0], [x + 0.05, -o.h + 0.24, 0.04]]); g.poly([[x + 0.05, -o.h + 0.24, -0.04], [x, -o.h, 0], [x - 0.05, -o.h + 0.24, -0.04]]); } for (let y = -o.h + 0.5; y < -0.2; y += 0.55) g.box(-o.w, y - 0.03, -0.05, o.w, y + 0.03, 0.05, 'xX'); return g; }
const json = (out, o) => { const b = Buffer.from(JSON.stringify(o), 'utf8'); out.u32(b.length).raw(b); };
const AT = { chest: [0, 0.5, 0.6], wardrobe: [0, 1.1, 0.62], cupboard: [0, 0.62, 0.56], crate: [0, 0.6, 0.36], barrel: [0, 0.92, 0.14], sack: [0, 0.55, 0.2] };
const box = (b, n) => { const m = b.m, [x, y, z] = AT[b.kind] || AT.chest; return { k: b.kind, n, t: b.title?.[1], x: rd(m[0] * x + m[3] * y + m[6] * z + m[9]), y: rd(m[1] * x + m[4] * y + m[7] * z + m[10]), z: rd(m[2] * x + m[5] * y + m[8] * z + m[11]) }; };

/** Крышки и дверцы сундуков — в конец списка треугольников комнаты: открывая сундук, этот кусок прячут и рисуют крышку на петлях, нутро и вещи отдельно. */
function lidsLast(g, boxes) {
  const B = boxes.filter((b) => b.lid?.length); if (!B.length) return; const I = g.I.slice(0, g.ni), off = new Uint8Array(g.ni), R = (b) => [b.hide || [0, 0], ...b.lid.map((l) => l[0])]; for (const b of B) for (const [i, j] of R(b)) off.fill(1, i, j); let n = 0; for (let i = 0; i < I.length; i++) if (!off[i]) g.I[n++] = I[i]; for (const b of B) { b.cut = [n]; for (const [i, j] of R(b)) { for (let k = i; k < j; k++) g.I[n++] = I[k]; b.cut.push(j - i); } } if (n !== g.ni) throw new Error('крышки сундуков перекрылись');
}
/** Нутро у одинаковых сундуков одно на весь город: в комнате — только номер. */
function boxParts(out, T, boxes) {
  const lib = T.chests ??= new Map(), B = boxes.map((b, n) => [b, n]).filter(([b]) => b.cut); json(out, B.map(([b, n]) => { const key = `${b.kind}|${rd(b.w)}|${b.c}`; if (!lib.has(key)) lib.set(key, { i: lib.size, b }); return { n, i: b.i, j: b.j, s: b.s, m: b.m.map((v) => rd(v, 1e5)), cut: b.cut, in: lib.get(key).i, lid: b.lid.map(([, h, ax, ang]) => ({ h: h.map((v) => rd(v)), ax: ax === 'x' ? 0 : 1, ang })) }; }));
}
/** Нутро сундуков города: стенки, полки, изнанка крышек и места для вещей. */
export function chestLib(T) {
  if (!T.chests?.size) return null; const out = new Out(1 << 16); out.u32(T.chests.size); for (const { b } of T.chests.values()) { const body = new Geom(512), inL = b.lid.map(() => new Geom(64)); for (const q of [body, ...inL]) q.dry = 127; const P = inside(body, { ...b, m: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] }, inL), F = inL.map((q) => (q.ni ? 1 : 0)); json(out, { k: b.kind, p: P.map((q) => q.map((v) => rd(v))), f: F }); surface(out, body, KIND.room); inL.forEach((q) => { if (q.ni) surface(out, q, KIND.room); }); } return out.done();
}

/** Одна комната или этажи дома целиком: то же, что делает Interiors.open в старой игре. */
export function room(T, o, idx) {
  const inn = new Geom(16384), col = new Solids(), L = { acts: [], lamps: [], flames: [], doors: [], beds: [], boxes: [], work: [], stand: [] }; inn.beds = L.beds; inn.boxes = L.boxes; const before = T.doors.list.length;
  const ctx = { inn, col, acts: L.acts, plan: T.plan, env: T.env, work: L.work, stand: L.stand,
    lamp: (K, x, y, z, p) => { const R = K.rect, X = x + (p.off || 0), l = { x: R.wx(X, z), y: K.y + y, z: R.wz(X, z), r: p.r, c: p.c, when: p.when, w: p.w ?? 1 }; L.lamps.push(l); if (p.flame) L.flames.push({ x: R.wx(x, z), y: K.y + y - (p.when === 'hearth' ? 0.24 : 0.04), z: R.wz(x, z), s: p.flame, w: p.fw || 0.7, always: true, when: p.when }); return l; },
    flame: (K, x, y, z, s, when) => { const R = K.rect; L.flames.push({ x: R.wx(x, z), y: K.y + y - 0.04, z: R.wz(x, z), s, w: 0.7, always: true, when }); },
    door: (K, x, z, ry, p) => { const R = K.rect, d = T.doors.add({ x: R.wx(x, z), z: R.wz(x, z), y: K.y + p.y, yaw: R.r + ry, w: p.w, h: p.h, color: p.color, style: p.style ?? 0, sw: p.sw ?? 1, inner: true, title: p.title, cx: R.wx(x, z) + Math.cos(R.r + ry) * p.w / 2, cz: R.wz(x, z) - Math.sin(R.r + ry) * p.w / 2 }); L.doors.push(d); return d; } };
  const it = o.build(ctx); if (it && it.next) while (!it.next().done); T.doors.list.length = before; for (let i = 0; i < L.doors.length; i++) L.doors[i].id = 100000 + idx * 100 + i;
  lidsLast(inn, L.boxes); const out = new Out(1 << 20); out.u32(0x31524b50); json(out, { doors: L.doors.map(door), acts: actsOf(T, L.acts), lamps: plain(L.lamps), flames: plain(L.flames), beds: plain(L.beds), boxes: L.boxes.map(box), work: plain(L.work), stand: plain(L.stand) }); out.u32(inn.ni ? 1 : 0); if (inn.ni) surface(out, inn, KIND.room, 0, 0); solids(out, col.list); boxParts(out, T, L.boxes); return { raw: out.done(), tris: inn.ni / 3 };
}
/** Всё место снаружи. extra — что добавить в описание. */
export function shell(T, extra = {}) {
  const out = new Out(1 << 24), P = T.plan, gy = (x, z) => T.env.gy(x, z); let n = 0, tris = 0; out.u32(0x31544b50);
  const paint = []; for (const s of P.streets) if (!s.way || extra.kind === 'city') paint.push({ t: 's', k: s.kind || 'dirt', w: rd(s.hw), p: s.p.p.flatMap((q) => [rd(q[0], 100), rd(q[1], 100)]) }); for (const h of P.houses) paint.push({ t: 'r', k: 'dirt', r: rect(h.rect), s: 2.4, v: 0.78 }); for (const y of P.yards) paint.push({ t: 'r', k: 'dirt', r: rect(y.rect), s: 0.4, v: y.kind === 'work' ? 0.8 : 0.34 }); for (const id in P.marks) paint.push({ t: 'r', k: T.realm.paved.includes(id) ? 'flag' : 'dirt', r: rect(P.marks[id].rect), s: 3, v: 0.9 }); for (const q of P.groomed || []) paint.push({ t: 'r', k: q.kind, r: rect(q.rect), s: q.soft, v: q.v }); for (const q of P.geo.patches || []) paint.push({ t: 'r', k: q.kind === 'flag' ? 'flag' : q.kind === 'cobble' ? 'cobble' : 'dirt', r: rect({ x: q.x - T.ox, z: q.z - T.oz, hx: q.hx, hz: q.hz, r: q.r || 0 }), s: q.soft || 1.5, v: q.kind === 'flag' ? 1 : 0.85 });
  const meta = { ...extra, lampc: T.lampc, ox: T.ox, oz: T.oz, y: rd(P.geo.site.base), ground: T.realm.ground, rock: T.realm.rock, doors: T.doors.list.map(door), acts: actsOf(T, T.acts), lights: plain(T.lights), flames: plain(T.flames), smoke: plain(T.smoke), sounds: plain(T.sounds), labels: plain(T.labels || []), ponds: plain(T.ponds), wells: plain(T.wells), pets: T.pets.map((p) => ({ ...plain(p), pen: p.pen ? rect(p.pen) : undefined })), vendors: plain(T.vendors), beds: plain(T.beds || []), boxes: (T.boxes || []).map(box), roofs: T.roofs.map((q) => ({ r: rect(q.rect), y: rd(q.y), top: rd(q.top) })),
    trees: P.trees.map((t) => [rd(t.x, 100), rd(t.y ?? gy(t.x, t.z), 100), rd(t.z, 100), t.name, rd(t.s || 1), rd(t.yaw || 0), t.v || 0]), lamps: P.lamps.map((l) => [rd(l.x), rd(l.y ?? gy(l.x, l.z)), rd(l.z), rd(l.yaw), l.square ? 1 : 0]), paint, rooms: T.interiors.map((o) => ({ id: o.id, t: o.title || '', r: rect(o.rect), y0: rd(o.y0), y1: rd(o.y1), day: rd(o.day ?? 1), lum: rd(o.lum ?? 1), far: o.far || 0, zone: zone(o) })), gates: T.gates.map((g) => ({ id: g.id, x: rd(g.x ?? g.rect.wx(0, g.z)), z: rd(g.z0 ?? (g.mesh ? g.z : g.rect.wz(0, g.z))), r: rd(g.rect.r, 1e5), y: rd(g.y), w: rd(g.w), h: rd(g.h) })), spinners: T.spinners.map((s) => ({ x: rd(s.x), y: rd(s.y), z: rd(s.z), yaw: rd(s.yaw), axis: s.axis, wind: s.wind, speed: s.speed, arm: s.arm })), clocks: plain(T.clocks) };
  json(out, meta); const at = out.n; out.u32(0);
  for (const c of T.chunks.values()) { const s = c.s; for (const q of T.roofs) if (Math.hypot(q.rect.x - c.x, q.rect.z - c.z) < 52 * 1.6) for (const k of ['base', 'flat', 'far', 'near', 'fine']) s[k].shelter(q.rect, q.y, q.top); for (const k of ['base', 'flat', 'far', 'near', 'fine', 'glass', 'cloth', 'room']) { const g = s[k]; if (!g || !g.ni) continue; if ((k === 'near' || k === 'room') && T.boxes?.length) { const B = T.boxes.filter((b) => b.g === g); lidsLast(g, B); for (const b of B) { b.i = c.i; b.j = c.j; b.s = KIND[k]; } } surface(out, g, KIND[k], c.i, c.j); n++; tris += g.ni / 3; } }
  if (T.water.ni) { surface(out, T.water, KIND.pool); n++; } T.spinners.forEach((s, i) => { for (const [k, g] of [['spin', s.g], ['spinCloth', s.cloth]]) if (g && g.ni) { surface(out, g, KIND[k], i, 0); n++; tris += g.ni / 3; } });
  T.gates.forEach((o, i) => { const g = portcullis(o); surface(out, g, KIND.gate, i, 0); n++; tris += g.ni / 3; });
  out.b.writeUInt32LE(n, at); solids(out, T.col.list.filter((c) => !c.gate)); grids(out, T.grids || []); if (T.boxes?.some((b) => b.cut)) boxParts(out, T, T.boxes); return { raw: out.done(), tris, n };
}
/** Архив: оглавление и куски, каждый сжат сам по себе. */
export class Pack {
  constructor() { this.list = []; }
  add(id, sub, raw, level = 12) { this.list.push({ id, sub, z: zst(raw, level), n: raw.length }); }
  done() { const h = new Out(1 << 16); h.u32(0x31414b50).u32(this.list.length); let o = 8 + this.list.length * 16; for (const e of this.list) { h.u32(e.id).u32(e.sub).u32(o).u32(e.z.length); o += e.z.length; } return Buffer.concat([h.done(), ...this.list.map((e) => e.z)]); }
}
