import { RNG, hash01, hashStr } from '../core/rng.js';
import { TAU, clamp, sat, smooth, lerp, angDiff, damp } from '../core/math.js';
import { Rig } from '../engine/skin.js';
import { U } from '../engine/materials.js';
import * as H from './human.js';
import { Nav, Route } from './nav.js';
import * as LINES from './lines.js';
import { TRADES as TR, like } from '../world/names.js';

// Жители города. У каждого есть дом, ремесло, внешность и план на день. Где человек сейчас —
// вычисляется из времени суток, поэтому далёкие жители ничего не стоят, а время можно проматывать.
// Рядом с игроком люди оживают: идут, сидят, работают, беседуют, здороваются.

const { mask, Pose, B } = H;
const D1 = 1440, hx = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const SKIN = ['#e8b48f', '#d9a07a', '#f0c4a0', '#c68a62', '#e3ab86', '#dba888'], HAIR = ['#3a2618', '#5a3a22', '#241810', '#8a5a30', '#c9a45a', '#4a3020', '#a8542c', '#6b4a2c'], GREY = ['#9a948a', '#c4beb2', '#7d776e'], EYES = ['#4a6a8a', '#5a4a3a', '#4f7a4a', '#3a2e26', '#6a7a8a', '#6b5a3a'];
const POOR = ['#7a6a52', '#6b6a58', '#8a7458', '#5f5a4c', '#7d5f48', '#6a7258', '#74685e'], MID = ['#4f7a5a', '#3f6a8a', '#8a4a34', '#a8793c', '#6b5a86', '#4a6a6a', '#9a5a3a', '#5a7a3c', '#7a4a5a'], RICH = ['#7a2433', '#2f4f8a', '#4a2f6a', '#1f5a4a', '#8a5a1c', '#263a5a', '#6a1f4a'], TRIM = ['#6a4a34', '#5a3a2a', '#4a4a3a', '#5a2f2a', '#3f4a5a', '#7a5a34', '#8a7458', '#4a3a4a'], SHAWL = ['#8a4a34', '#6a4a34', '#5a3a4a', '#4a5a3a', '#9a7038', '#3f4a5a', '#a8886a', '#6a2f3a'], LINEN = ['#d6ccb6', '#cfc3a8', '#c9bda4', '#b9ab90', '#d0c6b4'], LEG = ['#6a5a46', '#5a5148', '#4a4038', '#7a6a50', '#55503f'], BOOT = ['#5a4030', '#4a3426', '#3a2c22', '#6a4a34'];

const WALK = 1, AT = 0;
/** Действия, при которых человек сидит. */
const SITS = new Set(['sit', 'drink', 'throne', 'write']), LOW = 0.06; // LOW — толщина подушки на полу
/** Сколько минут пробыть на месте самое меньшее; какие места делят между собой разные люди. */
const STAY = { guest: 75, pray: 40, chat: 34, bench: 34, fountain: 30, stroll: 26, play: 70, stall: 22, well: 18 };
/** Чей трон: по подписи. */
const seatOf = (l) => (/принцессы/.test(l) ? 'princess' : /принца/.test(l) ? 'prince' : /королевы/.test(l) ? 'queen' : 'king');
const SHARED = new Set(['chat', 'bench', 'stroll', 'stall', 'fountain', 'well', 'garden', 'yard', 'field', 'fish', 'wash', 'lesson', 'play', 'spar', 'watch']);

export class People {
  constructor(world) {
    this.w = world; const { scene, city, geo } = world; this.city = city; this.plan = city.plan; const R = this.realm = city.realm; this.says = { ...LINES, ...R.lines, TRADE: { ...LINES.TRADE, ...R.lines?.TRADE } }; this.nav = new Nav(city); this.rng = new RNG('люди' + geo.seedStr);
    this.rig = new Rig(scene, { name: 'human', geoms: [0, 1, 2].map((l) => H.buildHuman(l, R.crest).build(H.kitOf)), bones: H.NB, cap: 72, face: H.B.H });
    this.list = []; this.near = []; this.shown = []; this.max = 48; this.R = 75; this.day = null; this.cursor = 0; this.lampN = 0; this.lampL = [0, 1, 2].map(() => ({ x: 0, y: -999, z: 0, r: 7.5, c: [1.6, 0.9, 0.4], when: 'night', w: 2 })); this.sayT = 0; this.out = { x: 0, y: 0, z: 0, w: 0, yaw: 0 }; this.quiet = 0;
    this.makeSlots(); this.makeRoster(); for (const p of this.list) this.dress(p);
  }

  // ---------- места ----------
  makeSlots() {
    const { nav, city, plan } = this, r = this.rng.fork('места'), S = this.S = { bench: [], stall: [], vendor: [], well: [], fountain: [], chat: [], fish: [], garden: [], lesson: [], gate: [], stroll: [], wash: [], yard: [], field: [], watch: [], spar: [], play: [], front: [] }, gy = (x, z) => nav.floor(x, z);
    // стоять можно на земле и на полу, но не на лавке, ящике или бочке
    const low = (x, z) => { const y = gy(x, z); if (y < plan.gy(x, z) + 0.12) return true; let ok = false; city.near(x, z, 0.05, (c) => { if (!c.off && (c.floor || c.t === 1) && Math.abs(c.y1 - y) < 0.3) ok = true; }); return ok; };
    const add = (kind, x, z, y, yaw, act, o = {}) => { const q = { k: 'slot', kind, x, z, y, yaw, act, book: [], n: -1, ...o }, ax = q.ax ?? x, az = q.az ?? z; q.n = nav.spot(ax, az, y, o.cut ?? 0.5, o.R ?? 12); if (!nav.forced.includes(q.n) && (y !== undefined || low(x, z))) S[kind].push(q); /* в закрытый двор без прохода никто не ходит */ return q; };
    const lists = this.places('lists')[0] || (plan.spar && { ...plan.spar, ids: nav.yard || nav.square });
    for (const a of city.acts) { if (a.type !== 'sit' || a.throne || a.wet) continue; const out = plan.wallDist(a.x, a.z) < 0; if (out && !(city.dock && city.dock.rect.contains(a.x, a.z, 1))) continue; add('bench', a.x, a.z, a.y - (a.low ? LOW : 0.47), a.yaw, 'sit', { low: a.low, ax: a.x + Math.sin(a.yaw) * 0.62, az: a.z + Math.cos(a.yaw) * 0.62, act0: a, cut: 0.35, show: !!city.stage && Math.hypot(a.x - city.stage.x, a.z - city.stage.z) < city.stage.R }); }
    for (const v of city.vendors) { const sx = Math.cos(v.yaw), sz = -Math.sin(v.yaw); let bk = null; for (const [f, e] of [[-0.95, 0], [-0.8, 0.7], [-0.8, -0.7], [-0.3, 1.1], [-0.3, -1.1]]) { const X = v.x + Math.sin(v.yaw) * f + sx * e, Z = v.z + Math.cos(v.yaw) * f + sz * e; if (nav.open(X, gy(X, Z), Z, 0.3) && nav.clear(v.x, v.y, v.z, X, v.y, Z, 0.2)) { bk = [X, Z]; break; } } add('vendor', v.x, v.z, v.y, v.yaw, 'vend', { kind2: v.kind, cut: bk ? 0.3 : 1.6, ...(bk ? { ax: bk[0], az: bk[1] } : {}) }); for (const e of [-0.62, 0.62]) add('stall', v.front[0] + sx * e + Math.sin(v.yaw) * 0.25, v.front[1] + sz * e + Math.cos(v.yaw) * 0.25, undefined, v.yaw + Math.PI + e * 0.35, 'shop', { v }); }
    for (const [x, z, w] of city.wells) for (const a of w === undefined ? [0.6, 2.7] : [w - 0.62, w + 0.62]) add('well', x + Math.sin(a) * 1.5, z + Math.cos(a) * 1.5, undefined, a + Math.PI, 'draw', { far: plan.wallDist(x, z) < 0 });
    const F = plan.ring0 || { x: 0, z: 0, r: 4.5, n: 7 }; for (let i = 0; i < F.n; i++) { const a = i / F.n * TAU + 0.3, x = F.x + Math.sin(a) * F.r, z = F.z + Math.cos(a) * F.r; if (nav.open(x, gy(x, z), z, 0.3)) add('fountain', x, z, undefined, i % 3 ? a + Math.PI : a, 'stand'); }
    // пары собеседников у обочин и на площади
    const pair = (x, z, yaw) => { const s = Math.sin(yaw), c = Math.cos(yaw), a = [x - s * 0.52, z - c * 0.52], b = [x + s * 0.52, z + c * 0.52]; if (![a, b].every(([u, v]) => nav.open(u, gy(u, v), v, 0.3) && low(u, v)) || S.chat.some((q) => Math.hypot(q.x - x, q.z - z) < 5)) return; const A = add('chat', a[0], a[1], undefined, yaw, 'talk'), C = add('chat', b[0], b[1], undefined, yaw + Math.PI, 'talk'); A.mate = C; C.mate = A; };
    for (const s of r.shuffle([...plan.streets])) { if (s.hw < 2) continue; const n = Math.round(s.p.len / 26); for (let i = 0; i < n; i++) { const q = s.p.at((i + r.range(0.2, 0.8)) * s.p.len / n), e = r.sign(), o = s.hw - 0.5; if (plan.wallDist(q.x, q.z) < 6) continue; pair(q.x - q.dz * e * o, q.z + q.dx * e * o, Math.atan2(q.dx, q.dz) + r.range(-0.3, 0.3)); } }
    for (let i = 0; i < 26 && S.chat.length < 60; i++) { const n = r.pick(nav.square); pair(nav.X[n], nav.Z[n], r.range(0, TAU)); }
    // причал: удочки и стирка
    if (city.dock && nav.dock) { const R = city.dock.rect; for (const u of [-5.9, -2.2, 2.3]) add('fish', R.wx(u, -R.hz + 0.42), R.wz(u, -R.hz + 0.42), city.dock.y, R.r + Math.PI, 'fish'); for (const u of [5.5]) add('wash', R.wx(u, -R.hz + 1.22), R.wz(u, -R.hz + 1.22), city.dock.y, R.r + Math.PI, 'wash'); }
    for (const [x, z, y, yaw] of city.anglers || []) add('fish', x, z, y, yaw, 'fish'); for (const [x, z, y, yaw] of city.washers || []) add('wash', x, z, y, yaw, 'wash'); for (const [x, z, y, yaw] of city.gardens || []) add('garden', x, z, y, yaw, 'hoe');
    for (const [ids, k] of [[nav.park, 5], [nav.grave, 3]]) if (ids) for (let i = 0; i < k; i++) { const n = r.pick(ids); add('garden', nav.X[n], nav.Z[n], undefined, r.range(0, TAU), 'hoe'); }
    for (const ids of [nav.park, nav.square, nav.yard, ...(nav.walks || [])]) if (ids) for (let i = 0; i < 8; i++) { const n = r.pick(ids); add('stroll', nav.X[n], nav.Z[n], undefined, r.range(0, TAU), 'stand'); }
    for (let i = 0; i < 5; i++) { const n = r.pick(nav.yard || nav.square); add('yard', nav.X[n], nav.Z[n], undefined, r.range(0, TAU), 'stand'); }
    for (const f of this.places('farm')) for (let i = 0; i < 4; i++) { const n = r.pick(f.ids.filter((q) => nav.comp[q] === nav.main)); add('field', nav.X[n], nav.Z[n], undefined, r.range(0, TAU), 'hoe', { farm: f }); }
    // урок под открытым небом: учитель и полукруг детей
    for (let i = 0; i < 40; i++) { const n = r.pick(nav.park && i < 20 ? nav.park : nav.square), x = nav.X[n], z = nav.Z[n], a = r.range(0, TAU), K = []; for (let k = 0; k < 6; k++) { const t = a + (k - 2.5) * 0.36, X = x + Math.sin(t) * (2.1 + (k % 2) * 0.55), Z = z + Math.cos(t) * (2.1 + (k % 2) * 0.55); if (nav.open(X, gy(X, Z), Z, 0.28) && low(X, Z)) K.push([X, Z, t + Math.PI]); } if (K.length < 6) continue; add('lesson', x, z, undefined, a, 'preach', { teacher: true }); for (const [X, Z, t] of K) add('lesson', X, Z, undefined, t, 'listen'); break; }
    // посты у ворот: по двое снаружи и изнутри проезда
    for (const G of city.gates) { const R = G.rect; for (const f of [1, -1]) { let got = 0; for (const e of [1, -1]) for (const [u, v] of [[G.w + 1.15, R.hz + 0.75], [G.w + 0.5, R.hz + 0.9], [G.w - 0.45, R.hz + 1.1], [G.w + 1.9, R.hz + 1.3]]) { const x = R.wx(e * u, f * v), z = R.wz(e * u, f * v), y = gy(x, z); if (!nav.open(x, y, z, 0.32)) continue; add('gate', x, z, y, R.r + (f > 0 ? 0 : Math.PI) + e * 0.12, 'guard', { gate: G, side: f }); got++; break; } void got; } }
    for (const q of city.posts || []) { const y = gy(q.x, q.z); if (nav.open(q.x, y, q.z, 0.3)) add('gate', q.x, q.z, y, q.yaw, 'guard', { gate: null, side: q.side }); } // город без стен: посты у арки, маяка и дворца
    if (lists) { for (const s of city.spinners) if (!s.wind && !s.speed && !s.move && Math.hypot(s.x - lists.x, s.z - lists.z) < 60) for (const a of [0.4]) add('spar', s.x + Math.sin(a) * 1.35, s.z + Math.cos(a) * 1.35, undefined, a + Math.PI, 'spar', { sp: s, R: 24 }); for (let i = 0; i < 4; i++) { const n = r.pick(lists.ids.filter((q) => nav.comp[q] === nav.main)); if (n) add('watch', nav.X[n], nav.Z[n], undefined, Math.atan2(lists.x - nav.X[n], lists.z - nav.Z[n]), 'stand', { R: 20 }); } }
    for (const A of city.archers || []) add('spar', A.x, A.z, A.y, A.yaw, 'aim', { ar: A, R: 24 });
    // детские игры: замкнутые петли по открытым точкам
    for (const ids of [nav.square, nav.square, nav.park, nav.square, nav.grave]) { if (!ids) continue; for (let t = 0; t < 12; t++) { const c = r.pick(ids), near = ids.filter((q) => { const d = Math.hypot(nav.X[q] - nav.X[c], nav.Z[q] - nav.Z[c]); return d > 2.4 && d < 6.5; }); if (near.length < 6) continue; const L = near.map((q) => [Math.atan2(nav.X[q] - nav.X[c], nav.Z[q] - nav.Z[c]), q]).sort((a, b) => a[0] - b[0]), P = []; const n = Math.min(7, L.length); for (let i = 0; i < n; i++) P.push(L[Math.floor(i * L.length / n)][1]); P.push(P[0]); let ok = true; for (let i = 1; i < P.length; i++) if (!nav.clearN(P[i - 1], P[i], 0.34)) ok = false; if (!ok) continue; S.play.push({ k: 'play', n: P[0], x: nav.X[c], z: nav.Z[c], R: new Route(P.map((q) => [nav.X[q], nav.Y[q], nav.Z[q], 0]), nav), book: [], many: 4 }); break; } }
    // дозорные маршруты
    const st = (s, k) => { const L = nav.st.get(s); return L[clamp(Math.round(k * (L.length - 1)), 0, L.length - 1)]; }, tour = (P) => { const pts = []; for (let i = 1; i < P.length; i++) { const R = nav.route(P[i - 1], P[i]); if (!R) return null; for (let j = i > 1 ? 1 : 0; j < R.n; j++) pts.push([R.x[j], R.y[j], R.z[j], R.w[j]]); } return { k: 'route', n: P[0], x: nav.X[P[0]], z: nav.Z[P[0]], R: new Route(pts, nav), book: [], many: 1 }; };
    this.patrols = (plan.patrols ? plan.patrols(st, nav) : [[st(plan.main, 0.05), st(plan.main, 0.95), st(plan.mainN, 0.9), st(plan.loopE, 0.9), st(plan.loopE, 0.1)], [st(plan.west, 0.05), st(plan.west, 0.95), st(plan.east, 0.95), st(plan.east, 0.05)], [st(plan.ring, 0.02), st(plan.ring, 0.33), st(plan.ring, 0.5)], [st(plan.ring, 0.98), st(plan.ring, 0.66), st(plan.ring, 0.5)], [st(plan.loopW, 0.05), st(plan.loopW, 0.95), st(plan.mainN, 0.1), nav.square[Math.floor(nav.square.length * 0.3)], st(plan.main, 0.8)], [st(plan.castleRoad, 0), st(plan.castleRoad, 1), nav.yard[2], nav.yard[nav.yard.length - 3]]]).filter((P) => P.every((n) => n !== undefined)).map(tour).filter(Boolean);
    // внутри общественных зданий
    this.rooms = {}; for (const [o, d] of nav.doorNode) this.rooms[o.id] = { k: 'in', o, D: d, n: d.n, x: d.x, z: d.z, book: [], many: 40 };
    for (const id of ['royal', 'library']) if (!this.rooms[id] && this.rooms.throne) { const o = city.interiors.find((i) => i.id === id); if (o) this.rooms[id] = { ...this.rooms.throne, o, book: [] }; }
  }
  places(id) { return this.nav.places[id] || []; }

  // ---------- кто живёт в городе ----------
  makeRoster() {
    const r = this.rng.fork('роспись'), add = (q) => { const p = { i: this.list.length, job: 'home', trade: '', k: r.next() * 60, v: r.range(1.12, 1.45), side: r.range(0.45, 1), stops: null, si: 0, lag: 0, prev: null, mode: AT, x: 0, y: 0, z: 0, yaw: 0, vis: false, d: 1e9, ...q }; if (p.child) p.v *= 1.12; p.key = hashStr(p.name + p.family + p.i); this.list.push(p); return p; };
    const place = (h) => this.rooms[h.id || 'h' + h.i], free = [], M0 = this.rooms;
    for (const h of this.plan.houses) { const home = place(h); if (!home) continue; home.house = h; home.folk = []; h.people.forEach((q, i) => { const p = add({ ...q, house: h, home, trade: i ? '' : h.trade, rich: h.rich, first: i === 0 }); home.folk.push(p); if (h.special && i === 0) p.job = h.trade; else if (h.outside) p.job = q.child ? 'child' : 'farmer'; else if (i === 0) p.job = { guard: 'guard', laborer: 'haul', mason: 'haul', carter: 'haul', fisher: 'fisher', gardener: 'gardener', knight: 'knight', scribe: 'clerk', teacher: 'teacher', washer: 'washer', widow: 'widow', miner: 'miner' }[h.trade === 'miner' && M0.mine ? 'miner' : like(h.trade)] || 'shop'; else p.job = q.age < 13 ? 'child' : q.child ? 'teen' : 'spouse'; if (p.job === 'spouse' || p.job === 'teen') free.push(p); }); }
    const NM = this.realm.names, nm = (f) => r.pick(f ? NM.female : NM.male), sur = (f) => { const q = r.pick(NM.family); return Array.isArray(q) ? q[f ? 1 : 0] : q; }, extra = (home, q) => { const p = add({ name: q.name || nm(q.female), family: q.family ?? sur(q.female), female: false, age: r.int(22, 48), rich: 0.4, ...q, home, house: home.house || null }); (home.folk ||= []).push(p); return p; }, M = this.rooms;
    // стража живёт в казарме
    if (M.barracks) for (let i = 0; i < 20; i++) { const f = r.chance(0.25); extra(M.barracks, { female: f, role: f ? 'стражница' : 'стражник', job: 'guard', trade: 'guard' }); }
    const near = M.tavern || M.hall, lone = (o) => { const p = extra(near, o); near.folk.pop(); return p; }; this.realm.cast({ M, extra, lone, people: this }); const CO = this.city.coach; if (CO) { const [name, family] = this.realm.coachman, p = lone({ name, family, age: 44, role: 'кучер почтовой кареты', job: 'fixed', trade: 'coachman' }); p.fix = { x: CO.x, z: CO.z, y: this.nav.floor(CO.x, CO.z), yaw: CO.yaw, act: 'stand' }; }
    // торговцы на площади: из семей ремесленников, пекарей, рыбаков
    r.shuffle(free); const want = { veg: ['gardener', 'laborer', 'farmer'], fruit: ['gardener', 'widow', 'laborer'], cloth: ['weaver', 'tailor'], pottery: ['potter'], fish: ['fisher'], tools: ['cooper', 'carpenter', 'mason'], spice: ['herbalist', 'merchant'], cheese: ['carter', 'butcher', 'baker'], ...this.realm.want };
    for (const s of this.S.vendor) { const L = free.filter((p) => p.job === 'spouse' || p.age > 14), W = want[s.kind2] || [], p = L.find((q) => W.includes(q.house.trade)) || L.find((q) => W.includes(like(q.house.trade))) || L[0]; if (!p) continue; free.splice(free.indexOf(p), 1); p.job = 'vendor'; p.stall = s; p.role = p.female ? 'торговка' : 'торговец'; p.trade = p.house.trade; }
    // мастерские под открытым небом: кто живёт ближе, тот и работает
    if (this.city.smithSpot && !this.list.some((p) => p.job === 'smith')) { const p = this.list.find((q) => q.first && q.house && q.house === this.plan.smithHouse); if (p) p.job = 'smith'; }
    for (const J of this.city.jobs) { const p = this.list.filter((q) => J.trades.includes(q.trade) && ['shop', 'haul', 'miner'].includes(q.job)).sort((a, b) => Math.hypot(a.home.x - J.x, a.home.z - J.z) - Math.hypot(b.home.x - J.x, b.home.z - J.z))[0]; if (!p) continue; p.job = 'post'; p.post = { k: 'slot', kind: 'post', x: J.x, z: J.z, y: J.y, yaw: J.yaw, act: J.act, n: this.nav.spot(J.x, J.z, J.y, 1.2, 14), book: [] }; }
    // смены стражи: день и ночь
    const G = this.list.filter((p) => p.job === 'guard'), posts = [...this.S.gate.filter((s) => s.side > 0), ...this.patrols, ...this.S.gate.filter((s) => s.side < 0)], T = M.throne ? [{ ...M.throne, role: 'guard' }, { ...M.throne, role: 'guard' }] : []; posts.splice(6, 0, ...T); let gi = 0; for (const night of [0, 1]) for (const q of posts) { const p = G[gi++]; if (!p) break; p.post = q; p.night = !!night; } for (; gi < G.length; gi++) G[gi].night = gi % 2 === 0;
  }

  // ---------- одежда ----------
  /** Внешность: рост, лицо, причёска, наряд по ремеслу и достатку. */
  dress(p) {
    const Q = { SKIN, HAIR, GREY, EYES, POOR, MID, RICH, TRIM, SHAWL, LINEN, LEG, BOOT, ...this.realm.cloth }, r = new RNG(p.key), f = p.female, kid = p.age < 14, old = p.age > 57, rich = p.rich ?? 0.4, noble = rich > 0.72, pool = noble ? Q.RICH : rich > 0.35 ? Q.MID : Q.POOR, t = like(p.trade), j = p.job, L = new Set(['core']), on = (...q) => { for (const k of q) L.add(k); }, has = (...q) => q.includes(j) || q.includes(t);
    const C = { sk: r.pick(Q.SKIN), ha: old ? r.pick(Q.GREY) : r.pick(Q.HAIR), a: r.pick(pool), b: r.pick(Q.LINEN), c: noble ? '#d9b24a' : r.pick(f ? Q.SHAWL : Q.TRIM), le: r.pick(Q.BOOT), ey: r.pick(Q.EYES), d: r.pick(Q.LEG) };
    p.s = kid ? lerp(0.56, 0.86, sat((p.age - 4) / 10)) : (f ? r.range(0.91, 0.99) : r.range(0.96, 1.05)); p.hk = kid ? lerp(1.26, 1.07, sat((p.age - 4) / 10)) : 1; p.fat = kid ? 1.03 : r.range(0.94, 1.1) + (has('innkeeper', 'mayor', 'baker') ? 0.12 : 0); p.eye = kid ? lerp(1.3, 1.1, sat((p.age - 4) / 10)) : f ? 1.06 : 1; p.jaw = kid ? r.range(0.93, 1) : f ? r.range(0.86, 0.96) : r.range(0.98, 1.13);
    let hat = null, hair = null; const bare = has('smith', 'haul', 'fisher', 'farmer', 'miller', 'groom', 'baker', 'butcher', 'potter'), robe = !f && (has('clerk', 'teacher', 'mayor', 'priest', 'king', 'librarian', 'court') || (t === 'merchant' && !kid && r.chance(0.6)));
    if (has('guard', 'sergeant', 'knight')) { // доспех
      on('legs', 'armor', 'gloves', 'sword'); C.d = '#5a5f66'; C.c = '#d9b24a'; C.a = j === 'knight' ? r.pick(Q.RICH) : j === 'sergeant' ? '#7d2f2a' : '#2f4f8a'; if (j === 'sergeant' || (j === 'knight' && r.chance(0.5))) on('cloak'); if (j !== 'knight') hat = 'helm'; if (f) on('fem');
    } else if (f && !(j === 'gardener' && r.chance(0.4))) { // платье
      on('dress', 'feet', 'blouse', 'sleeve'); if (!kid) on('fem'); if (noble) { if (r.chance(0.65)) on('sleeveW'); if (r.chance(0.7)) on('beads'); } if (has('maid', 'innkeeper', 'baker', 'vendor') || r.chance(noble ? 0.06 : 0.42)) { on('apronW'); C.c = r.pick(Q.LINEN); } else if (!kid && r.chance(noble ? 0.12 : old ? 0.7 : 0.3)) on('shawl');
      if (!noble && !kid && !has('princess', 'queen', 'court')) { const q = r.next(); if (has('sister') || q < 0.3) hat = 'scarf'; else if (q < 0.42) hat = 'coif'; }
    } else if (robe) { // мантия
      on('tunicTop', 'robe', 'feet', 'sleeve'); C.c = '#d9b24a'; if (noble || has('teacher', 'librarian', 'mayor')) on('sleeveW'); if (noble || has('mayor', 'court')) on('chain'); if (!has('king', 'priest') && r.chance(0.6)) hat = 'cap';
    } else { // рубаха, котта, штаны
      on('tunicTop', 'tunic', 'legs', bare ? 'bare' : 'sleeve', 'belt'); if (has('smith', 'butcher', 'baker', 'potter') && !kid) { on('apron'); C.c = has('baker') ? '#cfc3a8' : has('butcher') ? '#8a5a48' : '#5a4030'; } else if (!kid && r.chance(0.36)) on('vest'); if (has('smith', 'haul', 'gardener', 'mason')) on('gloves'); if (!kid && !L.has('apron') && (has('hunter', 'haul', 'carter', 'merchant', 'herbalist') || r.chance(0.16))) on('satchel'); if (noble && !kid && r.chance(0.35)) on('cloak');
      if (!kid) hat = has('farmer', 'gardener', 'fisher', 'miller', 'groom') ? (r.chance(0.62) ? 'straw' : null) : has('mason', 'carpenter', 'weaver', 'cooper', 'baker') ? (r.chance(0.45) ? 'coif' : null) : has('smith') ? null : r.chance(0.26) ? 'cap' : r.chance(0.08) ? 'hood' : null; else if (r.chance(0.15)) hat = 'straw';
    }
    // причёска и борода
    if (f) hair = r.pick(kid ? ['hairL', 'braid', 'braid'] : old ? ['hairB', 'hairB', 'braid'] : ['hairL', 'hairB', 'braid', 'hairL']); else { const q = r.next(); hair = p.age > 46 && q < 0.3 ? 'hairT' : q < 0.62 ? 'hairS' : q < 0.8 ? 'hairM' : q < 0.95 ? 'hairC' : 'hairL'; if (!kid && p.age > 18 && hat !== 'helm') { const b = r.next(); if (b < (old ? 0.3 : 0.05)) on('beardL', 'stache'); else if (b < (old ? 0.8 : 0.42)) { on('beard'); if (r.chance(0.7)) on('stache'); } else if (b < 0.6) on('stache'); } else if (hat === 'helm' && r.chance(0.45)) on('stache'); }
    // те, кого в городе знают в лицо
    if (j === 'king') { C.a = '#7a1f2a'; C.c = '#d9b24a'; C.ha = '#b8b0a2'; hat = 'crown'; hair = 'hairL'; on('cloak', 'chain', 'beard', 'stache', 'fur'); L.delete('sleeveW'); }
    if (j === 'queen') { C.a = '#2f4a7a'; C.c = '#d9b24a'; C.ha = '#c9a45a'; hat = 'crown'; hair = 'hairB'; on('cloak', 'beads', 'sleeveW'); for (const q of ['shawl', 'apronW']) L.delete(q); }
    if (j === 'prince') { C.a = '#2a4f8a'; C.c = '#c9a24a'; on('cloak', 'sword', 'gloves'); for (const q of ['vest', 'satchel', 'beard', 'beardL']) L.delete(q); hat = null; hair = 'hairS'; }
    if (j === 'princess') { C.a = '#a85a7a'; C.c = '#e0cf9a'; hat = null; hair = 'hairL'; on('beads', 'sleeveW'); for (const q of ['shawl', 'apronW']) L.delete(q); }
    if (j === 'court' && f) { hat = 'hennin'; hair = 'hairB'; on('beads', 'sleeveW'); for (const q of ['shawl', 'apronW']) L.delete(q); } if (j === 'priest') { C.a = '#d0c6b0'; C.c = '#c9a24a'; hair = 'hairT'; } if (j === 'sister') { C.a = '#4a5568'; C.b = '#d6ccb6'; C.c = '#3a4454'; hat = 'scarf'; L.delete('apronW'); }
    if (t === 'smith') { on('beard', 'stache'); L.delete('beardL'); if (hair === 'hairL') hair = 'hairS'; } if (t === 'hunter') { C.a = '#5a6a3c'; C.c = '#3f4a30'; on('cloak', 'gloves', 'satchel', 'beard'); L.delete('vest'); hat = 'hood'; } if (t === 'keeper') { hat = 'hood'; C.a = '#4a5a68'; C.c = '#3a4a5a'; on('beardL', 'stache'); L.delete('beard'); }
    if (this.realm.dress) { const D = { r, f, kid, old, rich, noble, C, L, on, off: (...q) => { for (const k of q) L.delete(k); }, has, hat, hair, j, t }; this.realm.dress(p, D); hat = D.hat; hair = D.hair; } // наряд страны
    if (f || kid) for (const k of ['beard', 'beardL', 'stache']) L.delete(k);
    if (!L.has('gloves')) on('hand'); on(f || kid ? 'browF' : 'brow'); p.wig = hair; if (hat) on(hat); if (!hat || ['crown', 'hennin', 'wreath'].includes(hat)) on(hair); else if (['straw', 'cap', 'furHat', 'sailcap'].includes(hat)) on('hairU');
    p.pal = [null, C.sk, C.ha, C.a, C.b, C.c, C.le, C.ey, C.d].map((c) => c && hx(c)); p.parts = [...L]; p.hat = hat; p.skirt = L.has('dress') || L.has('robe'); if (p.skirt) p.v *= 0.9; p.masks = new Map(); p.pose = new Pose();
  }
  /** Набор деталей для действия: инструмент, подол сидящего, плащ в холод, постель. */
  parts(p, act, sit, cold, lamp) {
    const key = act + (sit ? 1 : 0) + (cold ? 2 : 0) + (lamp ? 4 : 0); let m = p.masks.get(key); if (m) return m; let L = new Set(p.parts); const off = (...q) => { for (const k of q) L.delete(k); };
    if (sit) { if (L.delete('tunic')) L.add('lap'); off('sword', 'satchel'); if (L.delete('cloak')) L.add('cape'); }
    if (cold && L.delete('bare')) L.add('sleeve'); // зимой рукава длинные, а вместо соломенной шляпы капюшон
    if (cold && !L.has('cloak') && !L.has('armor')) { L.add('cloak'); off('shawl'); if (!p.hat || p.hat === 'straw') { off('straw', 'hairU', 'hairS', 'hairM', 'hairC', 'hairT', 'hairL', 'hairB', 'braid'); L.add('hood'); } }
    if (act === 'pray' && !p.female && p.hat && !L.has('armor')) { L.delete(p.hat); L.delete('hairU'); L.add(p.wig); } // в храме шапку снимают
    if (act === 'sleep') { L = new Set(['core', 'hand', p.female ? 'blouse' : 'tunicTop', 'sleeve', p.wig, 'quilt', ...['beard', 'beardL', 'stache', 'brow', 'browF'].filter((k) => L.has(k))]); if (p.wig === 'hairL') { L.delete('hairL'); L.add('hairB'); } }
    if (L.has('sleeveW') && L.delete('sleeve')) L.add('sleeveU');
    if (act === 'aim' || act === 'aimD') { L.add('quiver'); off('spear', 'sword'); } const T = { aim: 'bow', aimD: 'bowD', sweep: 'broom', hoe: 'hoe', fish: 'rod', forge: 'hammer', guard: 'spear', spar: 'blade', mine: 'pick', drink: 'mug', haul: 'basket', basket: 'basket' }[act]; if (T) L.add(T); if (T === 'blade') off('sword'); if (lamp && act !== 'sleep') L.add('lamp'); m = mask([...L]); p.masks.set(key, m); return m;
  }

  // ---------- план дня ----------
  /** Свободное на это время место: из двух случайных — то, что ближе к дому. */
  take(list, r, t0, t1, ok, home) { const n = list.length; let best = null, bd = 1e9; if (n) for (let u = 0; u < 2; u++) { const s = r.int(0, n - 1); for (let i = 0; i < n; i++) { const q = list[(s + i) % n]; if ((ok && !ok(q)) || !this.free(q, t0, t1)) continue; const d = home ? Math.hypot(q.x - home.x, q.z - home.z) : 0; if (d < bd) { best = q; bd = d; } break; } } return best; }
  free(q, a, b) { let c = 0; for (const k of q.book) if (k[0] < b && k[1] > a) c++; return c < (q.many || 1); }
  /** Сколько минут идти: по улицам выходит длиннее, чем напрямик; exact — по настоящей дороге. */
  walkMin(p, a, b, exact) { if (a === b || (a.D && a.D === b.D)) return 0; let L = Math.hypot(a.x - b.x, a.z - b.z) * 1.5 + 6; if (exact) { const m = this.lens ||= new Map(), k = a.n * 1e6 + b.n; if (!m.has(k)) m.set(k, this.compose(a, b)?.len ?? L); L = m.get(k) + 4; } return L / (p.v * this.len / 24); }
  planDay(day) {
    for (const k in this.S) for (const q of this.S[k]) q.book = []; const { S, rooms: M, nav } = this, out = new Map(), order = [...this.list]; new RNG(hashStr('день' + day + this.city.geo.seedStr)).shuffle(order); const cold = this.cold;
    const stub = (home, act) => ({ ...home, act }), haulTo = (r, p) => { const L = [...nav.st.values()], a = p.home.n, dest = r.pick([S.stall[0]?.n, S.vendor[3]?.n, L[0][2], nav.dock?.[0], this.places('farm')[0]?.ids[10], L[2][2], L[3][2], this.plan.marks.stable && this.rooms.barracks?.n].filter((q) => q !== undefined)), R = nav.route(a, dest); return R && R.len > 8 && R.len < 420 ? { k: 'haul', n: a, x: nav.X[a], z: nav.Z[a], R, book: [] } : null; };
    for (const p of order) {
      const r = new RNG(hashStr(p.key + ':' + day)), L = [], j = (k = 18) => r.range(-k, k), home = p.home, put = (t, pl, o = {}) => { if (pl && pl.n >= 0) L.push({ t: Math.round(t), pl, ...o }); }, sl = (kind, a, b, ok) => this.take(S[kind], r, a, b, ok, home), due = (t, pl, o) => { if (!pl || !(pl.n >= 0)) return; const d = t - this.walkMin(p, home, pl, true); put(d, pl, o); if (d < 700 && !p.night) p.wake = Math.min(p.wake, d - 8); }, close = (q, d) => Math.hypot(q.x - home.x, q.z - home.z) < d, rest = (a, b) => { const q = r.next(); return (q < 0.34 ? sl('chat', a, b, (c) => this.mateOk(c, a)) : null) || (q < 0.6 ? sl('bench', a, b) : null) || (q < 0.72 && M.cathedral ? { ...M.cathedral, role: 'pray' } : null) || (q < 0.78 && M.bath && p.age > 13 ? { ...M.bath, role: 'read' } : null) || (q < 0.86 ? sl('stroll', a, b) : null) || sl('fountain', a, b) || sl('chat', a, b); };
      p.wake = 330 + r.range(0, 95) + (p.child ? 45 : 0); p.bed = 1290 + r.range(0, 80) - (p.age < 13 ? 70 : 0); const tav = (pr) => { if (!M.tavern || p.age < 16 || !r.chance(pr)) return; const a = 1130 + j(30); put(a, { ...M.tavern, role: 'guest' }); put(a + r.range(80, 150), home); };
      switch (p.job) {
        case 'fixed': break;
        case 'shop': if (r.chance(0.5)) { const a = p.wake + 25; put(a, r.chance(0.5) ? sl('well', a, a + 90, (q) => !q.far) : sl('stall', a, a + 90), { act2: 'basket' }); put(a + 55 + j(), home); } if (r.chance(0.55)) { const a = 730 + j(25); put(a, rest(a, a + 90)); put(a + 60 + j(12), home); } if (r.chance(0.55)) { const a = 1050 + j(25); put(a, rest(a, a + 110)); put(a + 75 + j(), home); } tav(0.35); break;
        case 'spouse': { const a = 440 + j(60); if (r.chance(0.7)) { put(a, r.chance(0.7) ? sl('stall', a, a + 100) : sl('well', a, a + 100, (q) => !q.far), { act2: 'basket' }); if (r.chance(0.4)) put(a + 60, rest(a + 60, a + 150)); put(a + 105 + j(), home); } if (r.chance(0.6)) { const b = 860 + j(80); put(b, rest(b, b + 120)); put(b + 80 + j(), home); } if (r.chance(0.3)) { const b = 1080 + j(30); put(b, rest(b, b + 100)); put(b + 60 + j(), home); } else tav(0.15); break; }
        case 'child': case 'teen': { if (p.age >= 6 && r.chance(0.5)) { const q = sl('lesson', 620, 780, (c) => !c.teacher && close(c, 215)); if (q) { due(626 + j(12), q); put(775 + j(5), home); } } else if (r.chance(0.8)) { const a = 500 + j(40); put(a, (p.job === 'child' ? sl('play', a, a + 170) : null) || sl('stroll', a, a + 170) || sl('fountain', a, a + 160)); put(a + 150 + j(), home); } if (r.chance(0.85)) { const a = 840 + j(40); put(a, (p.age < 14 ? sl('play', a, a + 230) : null) || rest(a, a + 200)); put(a + 190 + j(30), home); } break; }
        case 'vendor': due(392 + j(12), p.stall); put(1090 + j(20), home); tav(0.4); break;
        case 'haul': { const h = haulTo(r, p); put(405 + j(), h || rest(405, 720)); put(725 + j(12), r.chance(0.5) ? rest(725, 800) : home); put(800 + j(), haulTo(r, p) || rest(800, 1040)); put(1050 + j(), home); tav(0.55); break; }
        case 'miner': due(402 + j(12), { ...M.mine, role: 'mine' }); put(722 + j(8), r.chance(0.5) ? rest(722, 800) : home); put(800 + j(10), { ...M.mine, role: 'mine' }); put(1055 + j(), home); tav(0.65); break;
        case 'fisher': due(345 + j(15), sl('fish', 345, 650) || sl('bench', 345, 640)); put(640 + j(), home); if (r.chance(0.5)) { due(815 + j(), sl('fish', 815, 1000) || rest(815, 1000)); put(990 + j(), home); } tav(0.6); break;
        case 'gardener': due(450 + j(), sl('garden', 450, 740) || rest(450, 740)); put(735 + j(), home); due(860 + j(), sl('garden', 860, 1050) || rest(860, 1050)); put(1045 + j(), home); tav(0.3); break;
        case 'knight': due(480 + j(), sl('spar', 470, 720) || sl('watch', 470, 720) || sl('yard', 470, 720)); put(705 + j(), home); due(880 + j(), sl('yard', 860, 1060) || rest(860, 1060)); put(1050 + j(), home); tav(0.5); break;
        case 'clerk': due(500 + j(), { ...M.hall, role: 'clerk' }); put(735, sl('bench', 735, 800) || home); put(800 + j(), { ...M.hall, role: 'clerk' }); put(1020 + j(), home); tav(0.25); break;
        case 'teacher': { const q = sl('lesson', 600, 800, (c) => c.teacher); if (q) { due(608, q); put(790, home); } else { put(560 + j(), { ...M.library, role: 'read' }); put(800, home); } if (r.chance(0.6)) { const a = 900 + j(30); put(a, rest(a, a + 110)); put(a + 90, home); } break; }
        case 'washer': due(455 + j(), sl('wash', 450, 700) || sl('well', 420, 700, (q) => !q.far)); put(690 + j(), home); if (r.chance(0.6)) { const a = 880 + j(30); put(a, rest(a, a + 110)); put(a + 80, home); } break;
        case 'widow': { put(450 + j(), { ...M.cathedral, role: 'pray' }); put(540 + j(), sl('bench', 540, 700) || sl('stall', 540, 700)); put(680 + j(), home); const a = 900 + j(40); put(a, rest(a, a + 140)); put(a + 110, home); break; }
        case 'guard': { if (p.post) { const pl = p.post; if (!p.night) { due(357 + j(4), pl); put(1062 + j(4), r.chance(0.4) && M.tavern ? { ...M.tavern, role: 'guest' } : home); put(1220 + j(), home); } else { put(349 + j(3), home); due(1071 + j(4), pl); p.wake = 850; p.bed = 400; } } else if (p.night) { const a = 900 + j(60); put(a, rest(a, a + 120)); put(a + 90, home); p.wake = 780; p.bed = 380; } else { const a = 620 + j(90); put(a, sl('yard', a, a + 160) || rest(a, a + 160)); put(a + 130, home); tav(0.6); } break; }
        case 'innkeeper': p.wake = 380; p.bed = 1420; break;
        case 'maid': p.wake = 400; p.bed = 1405; break;
        case 'mayor': put(500 + j(), sl('stroll', 500, 560)); put(545, home); put(1030 + j(), rest(1030, 1120)); put(1105, home); break;
        case 'sergeant': put(560 + j(), sl('stroll', 560, 700)); put(680 + j(), home); break;
        case 'smith': { const f = this.forge ||= { k: 'slot', kind: 'forge', x: this.city.smithSpot.x, z: this.city.smithSpot.z, y: this.city.smithSpot.y, yaw: this.city.smithSpot.yaw, act: 'forge', n: nav.spot(this.city.smithSpot.x, this.city.smithSpot.z, this.city.smithSpot.y, 1.2, 14), book: [] }; due(415 + j(8), f); put(745, home); put(785, f); put(1080 + j(), home); tav(0.6); break; }
        case 'bard': { const a = 560 + j(30); put(a, sl('fountain', a, a + 160) || rest(a, a + 160)); put(a + 150, sl('stroll', a + 150, a + 260) || home); put(a + 250, home); p.wake = 480; p.bed = 1400; break; }
        case 'post': due(418 + j(10), p.post); put(735 + j(8), r.chance(0.4) ? rest(735, 800) : home); put(795 + j(8), p.post); put(1075 + j(), home); tav(0.5); break;
        case 'priest': p.wake = 290; break; case 'sister': put(620 + j(), sl('garden', 620, 720) || sl('bench', 620, 720)); put(710, home); break;
        case 'king': case 'queen': put(585, { ...M.throne, role: p.job }); put(780, sl('yard', 780, 880) || home); put(870, { ...M.throne, role: p.job }); put(1020, home); break;
        case 'prince': put(480 + j(), sl('yard', 480, 640)); put(630, sl('spar', 700, 1000) || { ...M.library, role: 'read' }); if (this.realm.heirs && M.throne) { put(870 + j(), { ...M.throne, role: 'prince' }); put(1010, home); } else put(1000, home); tav(0.25); break;
        case 'princess': put(600 + j(), sl('bench', 600, 800, (q) => (this.plan.garden ? this.plan.garden.contains(q.x, q.z, 1) : q.z < -80)) || { ...M.library, role: 'read' }); put(790, home); if (this.realm.heirs && M.throne) { put(875 + j(), { ...M.throne, role: 'princess' }); put(960 + j(), sl('stroll', 960, 1050)); put(1045, home); } else { put(880 + j(), sl('stroll', 880, 1040)); put(1030, home); } break;
        case 'court': put(740 + j(), sl('yard', 740, 840)); put(820, home); break; case 'librarian': put(735 + j(), sl('yard', 735, 800)); put(790, home); break;
        case 'groom': due(395 + j(), p.post); put(1100 + j(), M.tavern && r.chance(0.6) ? { ...M.tavern, role: 'guest' } : home); put(1230, home); break;
        case 'keeper': due(560 + j(), p.post); put(1035 + j(), home); p.wake = 460; p.bed = 1436; break; // днём на скамье у моря, с вечера у огня
        case 'actor': { const H = this.realm.show; due(575 + j(5), p.post); put(705 + j(), r.chance(0.5) ? rest(705, 790) : home); due(H.from - 18, p.post); put(H.to + 6, home); p.wake = 480; p.bed = 1425; break; }
        case 'miller': due(430 + j(), M.mill ? { ...M.mill, role: 'mill' } : home); put(1080 + j(), home); break;
        case 'farmer': due(400 + j(), sl('field', 390, 730, (q) => this.farmOf(p) === q.farm) || home); put(720 + j(), home); due(830 + j(), sl('field', 820, 1090, (q) => this.farmOf(p) === q.farm) || home); put(1080 + j(), home); break;
      }
      // вечером часть горожан идёт в театр
      const SH = this.realm.show; if (SH && this.city.stage && p.age > 5 && !p.night && ['shop', 'spouse', 'child', 'teen', 'clerk', 'teacher', 'vendor', 'gardener', 'widow', 'washer', 'haul', 'fisher', 'post', 'court'].includes(p.job) && r.chance(0.22)) { const q = sl('bench', SH.from, SH.to, (c) => c.show); if (q) { for (let i = L.length - 1; i >= 0; i--) if (L[i].t > 850) L.splice(i, 1); if (L.length) put(850, home); due(SH.from - 8 + j(8), q); put(SH.to + 2 + j(3), home); } }
      if (cold > 0.5) for (const s of L) if (!s.pl.show && ['bench', 'stroll', 'fountain', 'field'].includes(s.pl.kind) && r.chance(0.55)) s.pl = home;
      L.sort((a, b) => a.t - b.t);
      // дорога занимает время: следующее дело начинается, когда человек дошёл и побыл на месте; занятое место меняем на соседнее
      { let from = p.night ? p.post || home : home; for (let i = 0; i < L.length; i++) { const s = L[i], nx = L[i + 1], K = s.pl.kind; s.a = s.t + this.walkMin(p, from, s.pl); const need = s.a + (s.pl === home ? 8 : STAY[s.pl.role || K] || 26); if (nx && nx.t < need) nx.t = need; if (s.pl !== home && s.t > 1395) { L.splice(i--, 1); continue; }
        if (SHARED.has(K)) { const e = nx ? nx.t : s.a + 60; if (!this.free(s.pl, s.a, e)) { const o = s.pl; let b = null, bd = 90; for (const q of S[K]) { const d = Math.hypot(q.x - o.x, q.z - o.z); if (d < bd && !!q.teacher === !!o.teacher && q.farm === o.farm && !!q.far === !!o.far && this.free(q, s.a, e)) { b = q; bd = d; } } if (!b) { L.splice(i--, 1); continue; } s.pl = b; } s.pl.book.push([s.a, e]); } from = s.pl; } }
      for (const s of L) s.t = Math.round(s.t) + day * D1; out.set(p, L);
    }
    void stub; return out;
  }
  mateOk(c, a) { return !c.mate || true || a; }
  farmOf(p) { if (!p.farm) { const F = this.places('farm'); p.farm = F.slice().sort((a, b) => Math.hypot(a.x - p.home.x, a.z - p.home.z) - Math.hypot(b.x - p.home.x, b.z - p.home.z))[0]; } return p.farm; }
  /** Планы на сегодня и хвост вчерашнего: ночные стражи начинают день на посту. */
  setDay(day) {
    const go = this.day === day - 1 && this.list.some((p) => p.stops), y = go ? null : this.planDay(day - 1); this.day = day; const t = this.planDay(day);
    for (const p of this.list) {
      if (go && p.stops) { const S = p.stops, i = p.si; p.prev = i ? S[i - 1].pl : p.prev; p.stops = [...S.slice(i), ...t.get(p)]; p.si = 0; continue; }
      const a = y.get(p), last = a[a.length - 1]; p.prev = a.length > 1 ? a[a.length - 2].pl : p.home; p.stops = [last || { t: (day - 1) * D1, pl: p.home }, ...t.get(p)]; if (!last) p.prev = p.home; p.si = 0; p.lag = 0;
    }
  }

  // ---------- где человек сейчас ----------
  compose(a, b) { if (a === b || (a.k === 'in' && b.k === 'in' && a.D === b.D)) return null; const R = this.nav.route(a.n, b.n); if (!R) return null; const P = []; if (a.k === 'in') P.push([a.D.x, a.D.y, a.D.z, 0]); else if (a.k === 'slot') P.push([a.x, a.y ?? this.nav.Y[a.n], a.z, 0]); for (let i = 0; i < R.n; i++) P.push([R.x[i], R.y[i], R.z[i], R.w[i]]); if (b.k === 'in') P.push([b.D.x, b.D.y, b.D.z, 0]); else if (b.k === 'slot') P.push([b.x, b.y ?? this.nav.Y[b.n], b.z, 0]); return new Route(P, this.nav); }
  locate(p, T, px, pz) {
    p.low = false;
    if (p.fix) { const f = p.fix; p.tx = f.x; p.ty = f.y; p.tz = f.z; p.tyaw = f.yaw; p.act = f.act; p.low = !!f.low; p.mode = AT; p.in = null; return true; }
    const S = p.stops, vm = p.v * this.len / 24, i0 = p.si; let i = i0;
    while (i + 1 < S.length && S[i + 1].t <= T) { const c = S[i], e = c.rt ? c.t + p.lag + c.rt.len / vm + 5 : 0; if (e > S[i + 1].t) { for (let k = i + 1, q = e; k < S.length && S[k].t < q; k++, q += 12) S[k].t = q; if (e > T) break; } i++; p.lag = 0; p.talkT = 0; } // сперва дойти, потом следующее дело
    while (i > 0 && S[i].t > T) i--; p.si = i; const s = S[i], from = i ? S[i - 1].pl : p.prev, pl = s.pl, o = this.out; // ноша брошена на полдороге, игра прервана: новая дорога начинается там, где человек сейчас
    if (i === i0 + 1 && p.vis && from !== pl && (from.k === 'haul' || from.k === 'play' || from.k === 'route') && Math.hypot(p.tx - from.x, p.tz - from.z) > 0.8) { const n = this.nav.spot(p.tx, p.tz, p.ty, 0.3, 8), a = { k: 'slot', x: p.tx, y: p.ty, z: p.tz, n }; if (n >= 0) { const R = this.compose(a, pl); if (R) { s.rt = R; s.t = T; for (let k = i + 1, q = T + R.len / vm + 8; k < S.length && S[k].t < q; k++, q += 12) S[k].t = q; } } }
    let d = Math.max(0, T - s.t - p.lag) * vm; p.stop = s; p.in = null; p.route = null;
    if (from !== pl) {
      if (s.rt === undefined) { const L = Math.hypot(from.x - pl.x, from.z - pl.z), a = Math.hypot(from.x - px, from.z - pz), b = Math.hypot(pl.x - px, pl.z - pz); if (Math.min(a, b) > this.R + 40 + L * 0.75 && d < L * 2.2) return false; if (this.budget <= 0) return false; this.budget--; s.rt = this.compose(from, pl); }
      if (s.rt) { if (d < s.rt.len) { s.rt.walk(d, p.side, 1, o); p.fl = o.l; p.fr = o.r; p.tx = o.x; p.ty = o.y; p.tz = o.z; p.tyaw = o.yaw; p.mode = WALK; p.act = s.act2 || (pl.k === 'haul' ? 'haul' : ''); p.sp = p.v; p.end = s.rt.len - d; p.beg = d; p.route = s.rt; p.pl = pl; p.from = from; return true; } d -= s.rt.len; }
    }
    p.pl = pl; p.mode = AT; p.sp = 0;
    if (pl.k === 'slot') { p.tx = pl.x; p.ty = pl.y ?? this.nav.Y[pl.n]; p.tz = pl.z; p.tyaw = pl.yaw; p.low = !!pl.low; p.act = pl.act === 'hoe' && this.cold > 0.5 ? 'sweep' : pl.act; return true; } // зимой садовники расчищают снег
    if (pl.k === 'route') { const L = pl.R.len, q = d % (2 * L), b = q > L; pl.R.walk(b ? 2 * L - q : q, p.side, 1, o); if (b) { pl.R.walk(q - L, p.side, -1, o); } p.fl = o.l; p.fr = o.r; p.tx = o.x; p.ty = o.y; p.tz = o.z; p.tyaw = o.yaw; p.mode = WALK; p.act = 'patrol'; p.sp = p.v; return true; }
    if (pl.k === 'haul') { const L = pl.R.len, P = 45, q = d % (2 * L + 2 * P); let go = 1, s1; if (q < L) s1 = q; else if (q < L + P) { s1 = L - 0.01; go = 0; } else if (q < 2 * L + P) { s1 = q - L - P; go = -1; } else { s1 = 0.01; go = 0; } pl.R.walk(s1, p.side, go || 1, o); p.fl = o.l; p.fr = o.r; p.tx = o.x; p.ty = o.y; p.tz = o.z; p.tyaw = o.yaw; p.mode = go ? WALK : AT; p.act = go === 1 ? 'haul' : go ? '' : 'stand'; p.sp = p.v; return true; }
    if (pl.k === 'play') { const L = pl.R.len, sp = 2.1, P = 9, q = (d * sp + p.k * 3) % (L + P); pl.R.walk(Math.min(q, L - 0.01), 0, 1, o); p.fl = o.l; p.fr = o.r; p.tx = o.x; p.ty = o.y; p.tz = o.z; p.tyaw = o.yaw; p.mode = q < L ? WALK : AT; p.act = q < L ? 'run' : 'cheer'; p.sp = p.v * sp; return true; }
    if (pl.k === 'in') { p.in = pl; p.since = d / vm; return this.indoor(p, pl, T); } return false;
  }
  /** Спит ли человек в это время. */
  asleep(p, T) { const m = ((T % D1) + D1) % D1, a = p.bed % D1, b = p.wake; return a < b ? m >= a && m < b : m >= a || m < b; }
  /** Место в комнате: кровать, стол, рабочее место. Только если комната построена. */
  indoor(p, pl, T) {
    const L = this.city.rooms.live.get(pl.o); if (!L || !L.mesh.visible) return false; const here = this.city.rooms.cur === pl.o, D = pl.D; if (!here) { const c = this.cam; if (pl.o.rect.dist(c.x, c.z) > 9) return false; } void D;
    if (!L.spots) this.makeSpots(L, pl.o); const Q = L.spots, sleep = pl === p.home || pl.o === p.home.o ? this.asleep(p, T) : false, m = ((T % D1) + D1) % D1, role = pl.role; let want;
    if (sleep && !['cathedral', 'throne', 'library'].includes(pl.o.id)) want = ['beds']; else if (role && Q[role]) want = [role, 'seats', 'stand']; else if (role === 'guest') want = ['drink', 'seats', 'stand']; else if (role === 'pray' || role === 'read') want = ['seats', 'stand']; else if (role === 'clerk') want = ['work', 'seats', 'stand']; else if (p.job === 'maid') want = ['stand', 'work']; else if (p.job === 'priest') want = Q.altar ? ['altar'] : ['stand']; else if (p.job === 'innkeeper' || p.job === 'mayor' || p.job === 'sergeant' || p.job === 'librarian') want = ['work', 'seats', 'stand']; else if (p.first && m > 440 && m < 1060) want = ['work', 'stand', 'seats']; else if (hash01(p.key, Math.floor(T / 97)) < (m > 1080 || m < 440 ? 0.75 : 0.45)) want = ['seats', 'stand']; else want = ['stand', 'seats'];
    const ph = want[0] + (want[0] === 'stand' || want[0] === 'seats' ? Math.floor(T / (p.job === 'maid' ? 9 : 97) + p.k) : ''); if (p.spotL !== L || p.spotPh !== ph || !p.spot) { if (p.spot && p.spot.by === p) p.spot.by = null; p.spot = null; for (const k of want) { const A = Q[k]; if (!A || !A.length) continue; const s0 = k === 'work' && p.first ? 0 : Math.floor(hash01(p.key, hashStr(ph)) * A.length); for (let i = 0; i < A.length; i++) { const q = A[(s0 + i) % A.length]; if (q.by && q.by !== p && q.by.spot === q && q.by.in?.o === pl.o) continue; if (q.act0 && this.w.player?.seat && Math.hypot(this.w.player.seat.x - q.x, this.w.player.seat.z - q.z) < 0.5) continue; q.by = p; p.spot = q; p.spotK = k; break; } if (p.spot) break; } p.spotL = L; p.spotPh = ph; }
    const q = p.spot; if (!q) return false; p.tx = q.x; p.ty = q.y; p.tz = q.z; p.tyaw = q.yaw; p.low = !!q.low; p.act = q.act || { beds: 'sleep', seats: 'sit', drink: 'drink', work: q.sit ? 'write' : p.job === 'innkeeper' ? 'vend' : 'craft', stand: 'stand' }[p.spotK]; if (p.act === 'sleep') { const u = 0.33 + p.s * 0.61; p.tx += Math.sin(q.yaw) * u; p.tz += Math.cos(q.yaw) * u; p.ty += 0.4; } return true; // спящий: голова на подушке, от неё и считаем
  }
  makeSpots(L, o) {
    const R = o.rect, S = L.spots = { beds: [], seats: [], work: [], stand: [], drink: [] }, sit = L.acts.filter((a) => a.type === 'sit'); for (const b of L.beds) for (const u of b.w > 1 ? [-0.38, 0.38] : [0]) S.beds.push({ x: b.x + Math.cos(b.yaw) * u, y: b.y, z: b.z - Math.sin(b.yaw) * u, yaw: b.yaw });
    for (const a of sit) { if (a.throne) continue; S.seats.push({ x: a.x, y: a.y - (a.low ? LOW : 0.47), z: a.z, yaw: a.yaw, act0: a, low: a.low }); } for (const w of L.work) S.work.push({ ...w }); for (const w of L.stand) S.stand.push({ ...w }); S.drink = o.id === 'tavern' ? S.seats : [];
    const at = (k, u, v, ry, act) => { const x = R.wx(u, v), z = R.wz(u, v), y = this.nav.b.support(x, z, o.y0 + 1.4); (S[k] ||= []).push({ x, y, z, yaw: R.r + ry, act }); };
    if (o.spots) { for (const a of sit) if (a.throne) (S[seatOf(a.label)] ||= []).push({ x: a.x, y: a.y - 0.5, z: a.z, yaw: a.yaw, act: 'throne', act0: a }); for (const q of o.spots) at(...q); if (o.pray) for (const q of S.seats) q.act = 'pray'; } // места, заданные самим зданием
    if (o.id === 'cathedral' && !o.spots) { at('altar', -1.9, -11.6, 0, 'preach'); at('altar', 2.2, -11.2, -0.3, 'pray'); for (const q of S.seats) q.act = 'pray'; for (const [u, v] of [[-3.4, 8], [3.4, 4], [-3.4, -4], [3.4, -7]]) at('stand', u, v, u > 0 ? -1.2 : 1.2, 'stand'); }
    if (o.id === 'throne' && !o.spots) { const T = sit.filter((a) => a.throne); for (const a of T) (S[seatOf(a.label)] ||= []).push({ x: a.x, y: a.y - 0.5, z: a.z, yaw: a.yaw, act: 'throne', act0: a }); for (const e of [-1, 1]) at('guard', e * 3.6, -R.hz + 3.6, 0, 'guard'); for (const [u, v] of [[-4.6, -3], [4.4, -1], [-4.4, 3.4], [4.7, 5]]) at('stand', u, v, u > 0 ? -1.4 : 1.4, 'stand'); }
    if (o.id === 'library') { S.work = S.seats.slice(0, 1).map((q) => ({ ...q, act: 'write' })); S.read = S.seats.slice(1).map((q) => ({ ...q, act: 'sit' })); } if (o.id === 'mill') { at('mill', 0.4, 1.3, 1.2, 'craft'); at('mill', -1.2, 0.8, 2.4, 'craft'); }
  }
  /** Кто из жильцов дома сейчас внутри: [{p, awake}]. */
  whoHome(h, T) { const o = this.rooms[h.id || 'h' + h.i], L = []; if (!o) return L; const px = this.cam?.x ?? 0, pz = this.cam?.z ?? 0; for (const p of o.folk || []) { this.budget = 8; this.locate(p, T, px, pz); if (p.mode === AT && p.stop?.pl.k === 'in' && p.stop.pl.o === o.o) L.push({ p, awake: !this.asleep(p, T) }); } return L; }

  // ---------- кадр ----------
  setQuality(q) { this.max = q.people; this.R = q.people < 24 ? 46 : q.people < 40 ? 60 : q.people < 56 ? 78 : 95; this.lod = q.people < 24 ? [5, 16] : q.people < 40 ? [8, 21] : q.people < 56 ? [13, 32] : [18, 42]; this.rig.shadow(2, q.people >= 40); this.rig.shadow(1, true); }
  update(dt, cam, clock, time, player) {
    const c = this.city, day = Math.floor(clock.abs / D1), T = clock.abs, L = this.list, N = L.length, skip = clock.skip > 0; this.len = clock.len; this.cold = clock.w.cold; if (this.day !== day) { this.setDay(day); } this.cam = { x: cam.position.x - c.ox, y: cam.position.y, z: cam.position.z - c.oz }; const { x, y, z } = this.cam; this.budget = !this.first || this.jump ? 600 : skip ? 12 : 4;
    if (!this.first || skip || this.jump) { this.cursor = 0; for (const p of L) { p.ok = this.locate(p, T, x, z); p.d = p.ok ? Math.hypot(p.tx - x, p.tz - z) : 1e9; } if (this.jump || !this.first) for (const p of L) p.vis = false; this.first = true; this.jump = false; } else { const n = Math.ceil(N / 24); for (let i = 0; i < n; i++) { const p = L[this.cursor = (this.cursor + 1) % N]; if (p.d < this.R + 8) continue; p.ok = this.locate(p, T, x, z); p.d = p.ok ? Math.hypot(p.tx - x, p.tz - z) : 1e9; } }
    const near = this.near; near.length = 0; for (const p of L) if (p.d < this.R + 8) near.push(p); for (const p of near) { p.ok = this.locate(p, T, x, z); if (!p.ok) { p.d = 1e9; p.vis = false; } }
    const list = near.filter((p) => p.ok); for (const p of list) this.follow(p, dt, player, skip, T); for (const p of list) p.d = Math.hypot(p.x - x, (p.y - y) * 0.5, p.z - z); list.sort((a, b) => a.d - b.d); this.separate(list, dt);
    this.rig.begin(); this.shown.length = 0; let lamps = 0; const night = U.uLampOn.value > 0.4, cold = this.cold > 0.4, cur = c.rooms.cur; for (const p of list) { if (this.shown.length >= this.max || p.d > this.R) { p.drawn = false; continue; } const ins = c.rooms.at(p.x, p.y + 1, p.z); p.room = ins; if (ins && ins !== cur && p.d > 11) { p.drawn = false; continue; } const lamp = night && !ins && p.mode === WALK && (p.act === 'patrol' || (p.key & 3) === 0) && !p.child; this.draw(p, dt, time, player, cold && !ins, lamp, ins ? 1 : 0); this.shown.push(p); if (lamp && lamps < 3 && p.d < 30) { const l = this.lampL[lamps++], h = p.pose.handL; if (h) { l.x = h[0] - c.ox; l.y = h[1] - 0.2; l.z = h[2] - c.oz; } } }
    for (; lamps < 3; lamps++) this.lampL[lamps].y = -999; this.rig.end(); this.doors(); this.chatter(dt, clock, player); if (this.realm.show) this.play(dt, clock, player);
  }
  /** Тело следует за расчётной точкой: огибает игрока, внутри комнат ходит по полу между мебелью. */
  follow(p, dt, player, skip, T) {
    const nav = this.nav; let tx = p.tx, tz = p.tz, ty = p.ty; if (p.seatY !== undefined && p.mode === WALK) p.seatY = undefined;
    if (!p.vis || skip) { p.x = tx; p.y = ty; p.z = tz; p.yaw = p.tyaw; p.vis = true; p.path = null; p.dodge = 0; p.gait = p.mode === WALK ? 1 : 0; p.step = 1; p.run = false; p.moved = 0; p.pose.fresh = true; p.ph = p.k; return; }
    // разговор с игроком: человек останавливается и отстаёт от плана
    if (p.talkT > 0) { p.talkT -= dt; p.lag += dt / (this.len / 24); if (player) p.want = Math.atan2(player.x - p.x, player.z - p.z); p.gait = damp(p.gait, 0, 9, dt); if (!SITS.has(p.act) && p.act !== 'sleep' && p.want !== undefined) p.yaw += clamp(angDiff(p.want, p.yaw), -dt * 5, dt * 5); p.moved = 0; return; } if (p.lag > 0) p.lag = Math.max(0, p.lag - dt * 0.22 / (this.len / 24));
    const dx0 = tx - p.x, dz0 = tz - p.z, D = Math.hypot(dx0, dz0); let sp = 0;
    if (p.path) { const q = p.path; if (Math.hypot(q.gx - tx, q.gz - tz) > 0.7) p.path = null; else { q.s += p.v * 1.12 * dt; q.R.at(q.s, this.out); const ox = p.x, oz = p.z; p.x = this.out.x; p.z = this.out.z; const mx = p.x - ox, mz = p.z - oz; if (Math.hypot(mx, mz) > 1e-4) p.yaw += clamp(angDiff(Math.atan2(mx, mz), p.yaw), -dt * 7, dt * 7); sp = p.v; if (q.s >= q.R.len) p.path = null; } }
    else if (D > 1.1 && p.act !== 'run' && p.in !== undefined) { const o = this.city.rooms.at(p.x, p.y + 1, p.z), L = o && this.city.rooms.live.get(o); if (L && Math.abs(p.y - ty) < 0.9 && p.act !== 'sleep') { const R = nav.inside(L, p.x, p.z, tx, tz, Math.min(p.y, ty)); if (R && R.len < 60) p.path = { R, s: 0, gx: tx, gz: tz }; else this.warp(p); } else if (D > 5 || L) this.warp(p); else { const k = Math.min(1, dt * p.v * 1.7 / D); p.x += dx0 * k; p.z += dz0 * k; sp = p.v; } }
    else if (D > 1e-4) { // идём по улице; игрока обходим стороной
      if (player && p.mode === WALK) { const px = player.x - p.x, pz = player.z - p.z, pd = Math.hypot(px, pz), fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), ahead = px * fx + pz * fz, sideP = px * -fz + pz * fx; if (pd < 1.7 && ahead > 0 && Math.abs(player.y - p.y) < 1.2) { p.dodge = damp(p.dodge || 0, (sideP > 0 ? -1 : 1) * 0.85, 4, dt); if (pd < 0.72) p.lag += dt / (this.len / 24) * 0.8; } else p.dodge = damp(p.dodge || 0, 0, 1.6, dt); } else p.dodge = damp(p.dodge || 0, 0, 3, dt);
      const dg = p.mode === WALK ? clamp(p.dodge || 0, -(p.fl ?? 0.9), p.fr ?? 0.9) : p.dodge || 0, cx = tx - Math.cos(p.tyaw) * dg, cz = tz + Math.sin(p.tyaw) * dg, ex = cx - p.x, ez = cz - p.z, e = Math.hypot(ex, ez), lim = (p.mode === WALK ? Math.max(p.sp * 1.55, 1.2) : 1.3) * dt, k = e > lim ? lim / e : 1; p.x += ex * k; p.z += ez * k; sp = Math.min(e, lim) / Math.max(dt, 1e-4); if (p.mode === AT && D < 0.12) sp = 0; const wy = p.mode === WALK || D > 0.35 ? (e > 0.02 ? (p.mode === WALK ? p.tyaw + clamp(angDiff(Math.atan2(ex, ez), p.tyaw), -0.5, 0.5) * sat(e * 3) : Math.atan2(ex, ez)) : p.yaw) : p.tyaw; p.yaw += clamp(angDiff(wy, p.yaw), -dt * 6, dt * 6); }
    if (p.mode === AT && !p.path && Math.hypot(tx - p.x, tz - p.z) < 0.35) p.yaw += clamp(angDiff(p.tyaw, p.yaw), -dt * 5, dt * 5);
    p.moved = sp; const g = clamp(sp / (p.v || 1.3), 0, 1.1); p.gait = damp(p.gait || 0, g, 8, dt); p.run = sp > (p.run ? 1.55 : 1.9) * (0.4 + 0.6 * p.s); p.step = clamp(p.gait, 0.3, 1); p.ph = (p.ph || 0) + sp * dt * TAU / (p.s * H.stride(p.run, p.skirt) * p.step);
    // высота: ступени, мостики, настил
    if (p.d < 26 && (p.mode === WALK || p.path) && p.act !== 'sleep') { const f = nav.b.support(p.x, p.z, Math.max(p.y, p.route ? ty - 0.2 : p.y) + 0.55); p.y = f < -1e8 || Math.abs(f - p.y) > 2.5 ? ty : Math.abs(f - p.y) > 0.6 ? damp(p.y, f, 10, dt) : damp(p.y, f, 14, dt); } else p.y = damp(p.y, ty, 9, dt); void T;
  }
  /** Незаметный перенос: только если игрок не смотрит на это место. */
  warp(p) { const c = this.cam, cam = this.w.cam, look = (x, z) => { const a = Math.atan2(x - c.x, z - c.z), b = cam.rotation.y + Math.PI; return Math.abs(angDiff(a, b)) < 0.95 && Math.hypot(x - c.x, z - c.z) < 22; }; if (look(p.x, p.z) || look(p.tx, p.tz)) { p.wait = (p.wait || 0) + 1; if (p.wait < 420) return; } p.wait = 0; p.x = p.tx; p.y = p.ty; p.z = p.tz; p.yaw = p.tyaw; p.path = null; }
  separate(L, dt) { const n = Math.min(L.length, 40); for (let i = 0; i < n; i++) { const a = L[i]; if (a.mode !== WALK || a.path) continue; for (let j = 0; j < n; j++) { const b = L[j]; if (i === j || Math.abs(a.y - b.y) > 1) continue; const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d < 0.62 && d > 1e-3) { const k = (0.62 - d) * Math.min(1, dt * 6); a.x += dx / d * k; a.z += dz / d * k; } } } }
  /** Двери открываются перед теми, кто входит и выходит. */
  doors() { if (!this.onDoor) return; for (const p of this.shown) { if (p.d > 40 || p.mode !== WALK) continue; const D = p.end < 2.1 && p.pl?.k === 'in' ? p.pl.D : p.beg < 2.4 && p.from?.k === 'in' ? p.from.D : null; if (D) for (const d of D.doors) this.onDoor(d, p); } }

  // ---------- поза ----------
  draw(p, dt, t, player, cold, lamp, ins) {
    const q = p.pose, k = p.k, act = p.joy > 0 && p.act !== 'sleep' && !SITS.has(p.act) ? 'cheer' : p.act, moving = p.gait > 0.12 && (p.moved > 0.15 || p.mode === WALK), sit = (SITS.has(act) || (p.low && act === 'act')) && !moving, lod = p.d < this.lod[0] ? 0 : p.d < this.lod[1] ? 1 : 2, ar = act === 'aim' ? p.pl?.ar : null, m = this.parts(p, act === 'patrol' ? 'guard' : ar && ar.t > 2 && ar.t < 3 && !moving ? 'aimD' : act, sit, cold, lamp), o = this.rig.add(lod, m[0], m[1], ins, p.pal, m[2], p.jaw); if (o < 0) return; q.reset(); q.hk = p.hk; q.fat = p.fat; q.eye = p.eye; let yaw = p.yaw, talk = 0;
    if (moving) { H.walk(q, p.ph, p.step, p.run, p.skirt); if (act === 'haul' || act === 'basket') { q.set(B.AL, 0.1, 0.06); q.set(B.FL, 1.25, -0.15); } if (act === 'patrol' || p.parts.includes('armor') && act === 'guard') { q.set(B.AR, 0.35, 0.12); q.set(B.FR, 1.15, 0); q.tilt[0] = 0.12; } if (lamp) { q.set(B.AL, 0.5, 0.18); q.set(B.FL, 0.85, 0); } if (sit && 0) void 0; } else switch (act) {
      case 'sit': case 'write': case 'drink': case 'throne': { (p.low ? H.lotus : H.sit)(q, t, k, p.low ? LOW : 0.47, p.s); if (act === 'drink') { const s = smooth(0.62, 0.9, Math.sin(t * 0.55 + k)); q.set(B.AR, 0.55 + s * 0.75, 0.05); q.set(B.FR, 1.25 + s * 1.05, -0.12); if (s > 0.5) q.set(B.H, -0.14); q.tilt[0] = -s * 0.9; } else if (act === 'write') { q.set(B.C, 0.2); q.set(B.H, 0.32, 0, Math.sin(t * 0.3 + k) * 0.12); q.set(B.AR, 0.78, -0.02); q.set(B.FR, 1.1 + Math.sin(t * 5 + k) * 0.05, Math.sin(t * 2.3 + k) * 0.08); q.set(B.AL, 0.7, 0.02); q.set(B.FL, 1.15, -0.2); } else if (act === 'throne') { q.set(B.C, -0.05); q.set(B.AL, 0.42, 0.24); q.set(B.AR, 0.42, 0.24); q.set(B.FL, 1.05); q.set(B.FR, 1.05); } break; }
      case 'sleep': H.lie(q, t, k); break; case 'guard': H.guard(q, t, k); break; case 'pray': if (p.pl?.role === 'pray' || p.spotK === 'seats') (p.low ? H.lotus : H.sit)(q, t, k, p.low ? LOW : 0.47, p.s); else H.kneel(q, t, k); if (p.spotK === 'seats') { q.set(B.H, 0.3); q.set(B.FL, 1.5, -0.45); q.set(B.FR, 1.5, -0.45); q.set(B.AL, 0.62, -0.1); q.set(B.AR, 0.62, -0.1); } break;
      case 'forge': { const u = H.swing(t + k, 0.72); H.strike(q, t, u); break; } case 'hoe': H.hoe(q, t, H.swing(t + k, 0.42)); break;
      case 'act': { if (p.low) H.lotus(q, t, k, LOW, p.s); else H.idle(q, t, k); if (p.voice > 0) { const s = Math.sin(t * 1.7 + k), c = Math.cos(t * 1.1 + k); H.talk(q, t, k, 1); q.set(B.AL, 0.5 + s * 0.35, 0.85 + c * 0.35); q.set(B.AR, 0.75 - s * 0.35, 0.5 - c * 0.3); q.set(B.FL, 0.45 + c * 0.2); q.set(B.FR, 0.6 + s * 0.3); q.set(B.C, -0.05); talk = 1; } else q.set(B.H, 0.04, 0, Math.sin(t * 0.4 + k) * 0.45); break; }
      case 'mine': { const u = H.swing(t + k, 0.46); H.strike(q, t, u); break; } case 'spar': { const u = H.swing(t + k, 0.5); H.strike(q, t, u); break; } case 'sweep': H.sweep(q, t, k); break; case 'aim': yaw -= Math.PI / 2; H.archer(q, t, k, ar ? ar.t : 6); if (ar) ar.on = 2; break;
      case 'fish': H.idle(q, t, k); q.set(B.AR, 0.55, 0.02); q.set(B.FR, 0.75, -0.1); q.tilt[0] = Math.sin(t * 0.7 + k) * 0.04; break; case 'wash': { H.kneel(q, t, k); const s = Math.sin(t * 4 + k); q.set(B.C, 0.44 + s * 0.05); q.set(B.AL, 0.62 + s * 0.2, -0.1); q.set(B.AR, 0.62 - s * 0.2, -0.1); q.set(B.FL, 0.5 - s * 0.15); q.set(B.FR, 0.5 + s * 0.15); break; }
      case 'draw': { H.idle(q, t, k); const s = Math.sin(t * 2 + k); q.set(B.C, 0.28 + s * 0.06); q.set(B.AL, 0.95 + s * 0.35, -0.05); q.set(B.AR, 0.95 - s * 0.35, -0.05); q.set(B.FL, 0.7 - s * 0.2); q.set(B.FR, 0.7 + s * 0.2); q.set(B.H, 0.3); break; }
      case 'craft': { H.idle(q, t, k); const s = Math.sin(t * 3.1 + k), s2 = Math.sin(t * 1.3 + k); q.set(B.C, 0.16 + s2 * 0.02); q.set(B.H, 0.36, 0, s2 * 0.12); q.set(B.AR, 0.5 + s * 0.12, 0.03); q.set(B.FR, 1.15 - s * 0.2, -0.1); q.set(B.AL, 0.48, 0.05); q.set(B.FL, 1.2 + s2 * 0.08, -0.25); break; }
      case 'talk': { const mate = p.pl?.mate, w = mate && this.list.find((c) => c.pl === mate && c.vis && c.mode === AT && c !== p); if (w) { const me = Math.floor(t / 5.5 + (mate.x + p.pl.x)) & 1, on = p.pl.x + p.pl.z > mate.x + mate.z ? me : 1 - me; H.idle(q, t, k); if (on) { H.talk(q, t, k); talk = 1; } else q.set(B.H, Math.max(0, Math.sin(t * 1.9 + k)) * 0.12, 0, 0); } else H.idle(q, t, k); break; }
      case 'vend': H.idle(q, t, k); if (Math.sin(t * 0.21 + k) > 0.1) { H.talk(q, t, k, 0.8); talk = Math.sin(t * 0.21 + k) > 0.35 ? 1 : 0; } break; case 'preach': H.idle(q, t, k); H.talk(q, t * 0.8, k, 1); talk = Math.sin(t * 0.3 + k) > -0.4 ? 1 : 0; break; case 'shop': H.idle(q, t, k); if (Math.sin(t * 0.33 + k) > 0.45) { H.talk(q, t, k, 0.7); talk = 1; } else q.set(B.H, 0.28, 0, Math.sin(t * 0.5 + k) * 0.3); break;
      case 'cheer': H.idle(q, t, k); q.set(B.AL, 0.3, 2.3 + Math.sin(t * 9 + k) * 0.2); q.set(B.AR, 0.3, 2.3 - Math.sin(t * 9 + k) * 0.2); q.ty = Math.abs(Math.sin(t * 7 + k)) * 0.09; break; default: H.idle(q, t, k); }
    if (p.clap > 0) { p.clap -= dt; if (!moving && act !== 'sleep') { const s = Math.abs(Math.sin(t * 12 + k * 7)); q.set(B.AL, 0.64, -0.06 + s * 0.1); q.set(B.AR, 0.64, -0.06 + s * 0.1); q.set(B.FL, 1.42, -0.46 + s * 0.26); q.set(B.FR, 1.42, -0.46 + s * 0.26); } } if (p.bow > 0) { p.bow -= dt; const s = Math.sin(sat(p.bow / 2.6) * Math.PI); q.set(B.C, s * 0.85); q.set(B.H, s * 0.35); q.set(B.AR, 0.3 + s * 0.6, 0.1); q.set(B.FR, 0.3 + s * 1.1, -0.4 * s); q.set(B.AL, -0.2 * s, 0.15 + s * 0.5); }
    if (p.joy > 0) p.joy -= dt; if (p.talkT > 0 && !sit && act !== 'sleep') { if (!moving) H.idle(q, t, k); if (p.waveT > 0) { p.waveT -= dt; H.wave(q, t); } else H.talk(q, t, k, 0.8); talk = p.voice > 0 ? 1 : 0; } if (p.voice > 0) { p.voice -= dt; talk = 1; }
    // взгляд на подошедшего
    if (player && act !== 'sleep' && p.d < (p.talkT > 0 ? 6 : 3.6)) { const a = angDiff(Math.atan2(player.x - p.x, player.z - p.z), yaw); if (Math.abs(a) < 1.75) { const e = (player.y + player.eye) - (p.y + (sit ? 1.18 : 1.6) * p.s), v = Math.atan2(e, Math.max(0.5, p.d)); q.set(B.H, clamp(-v, -0.5, 0.45), 0, clamp(a, -1.15, 1.15)); } }
    q.settle(dt, moving ? 16 : 8, moving); q.blink = Math.sin(t * 0.9 + k * 3) > 0.992 || (t * 0.31 + k) % 1 < 0.035 ? 0.1 : act === 'sleep' ? 0.06 : 1; q.mouth = talk ? 1 + Math.abs(Math.sin(t * 11 + k)) * 2.6 : 1; const fy = sit ? p.y : p.y; q.write(this.rig, o, p.x + this.city.ox, fy, p.z + this.city.oz, yaw, p.s); p.drawn = true; p.top = q.head;
    if (act === 'spar' && !moving && p.pl?.sp) { const u = H.swing(t + k, 0.5); if (u < 0.25 && p.sw > 0.5) { p.pl.sp.v = 7 + Math.sin(k + t) * 3; this.sound?.('hit', p.x, p.y + 1, p.z); } p.sw = u; } if (act === 'forge') { const u = H.swing(t + k, 0.72); if (u < 0.25 && p.sw > 0.5) this.sound?.('anvil', p.x, p.y + 1, p.z, p); p.sw = u; } if (act === 'mine') { const u = H.swing(t + k, 0.46); if (u < 0.25 && p.sw > 0.5) this.sound?.('pick', p.x, p.y + 1, p.z); p.sw = u; } if (act === 'hoe') { const u = H.swing(t + k, 0.42); if (u < 0.25 && p.sw > 0.5) this.sound?.('hoe', p.x, p.y, p.z); p.sw = u; } if (act === 'sweep') { const u = Math.sin(t * 2.4 + k); if (u > 0 && p.sw <= 0) this.sound?.('sweep', p.x, p.y, p.z); p.sw = u; }
  }

  /** Спектакль: актёры говорят по очереди, зал смеётся и хлопает. */
  play(dt, clock, player) {
    const H = this.realm.show, S = this.city.stage, m = clock.min; if (!S || clock.skip > 0 || m < H.from || m > H.to - 5) { this.showI = -1; return; } if (!player || Math.hypot(player.x - S.x, player.z - S.z) > 34) return;
    const A = this.shown.filter((p) => p.job === 'actor' && p.act === 'act' && p.mode === AT); if (A.length < (H.solo ? 1 : 3)) return; if (this.showI < 0) { this.showI = 0; this.showT = 2; } this.showT -= dt; if (this.showT > 0) return;
    const L = H.tales ? H.tales[(clock.day + (this.showN || 0)) % H.tales.length] : H.lines, [who, text] = L[this.showI] || L[0], last = this.showI >= L.length - 1; this.showI = last ? 0 : this.showI + 1; if (last) this.showN = (this.showN || 0) + 1; /* сказки идут по кругу */ this.showT = who < 0 ? (last ? 16 : 3) : Math.max(2.8, 1.3 + text.length * 0.07);
    if (who >= 0) { const p = A.find((q) => q.part === who); if (p) this.say(p, text, this.showT - 0.2); return; }
    const Z = this.shown.filter((p) => p.pl?.show && p.mode === AT); if (Z.length) this.say(Z[Math.floor(this.rng.next() * Z.length)], text, 2.6); this.sound?.('claps', S.x, S.spots[0][2] + 1, S.z); for (const p of Z) if (this.rng.next() < 0.5) p.clap = 2.4 + this.rng.next(); if (last) for (const p of A) p.bow = 2.6;
  }

  /** Новая жизнь героя: знакомыми остаются только жители из списка. */
  forget(met = []) { for (const p of this.list) { p.met = false; p.said = 0; p.talkT = 0; } for (const i of met) if (this.list[i]) this.list[i].met = true; this.jump = true; }
  /** Кто это, если имя ещё не известно. */
  title(p) {
    const f = p.female, J = { guard: ['Стражник', 'Стражница'], vendor: ['Торговец', 'Торговка'], child: ['Мальчик', 'Девочка'], teen: ['Юноша', 'Девушка'], spouse: ['Горожанин', 'Горожанка'], haul: ['Грузчик', 'Грузчица'], farmer: ['Крестьянин', 'Крестьянка'], knight: ['Рыцарь', 'Дама рыцарского рода'], ...this.realm.titles }[p.job]; if (p.job === 'child' && p.age < 5) return 'Малыш'; if (J) return J[f ? 1 : 0];
    const t = p.role && !/жена|муж|сын|дочь|мать|отец|брат|сестра|дед|бабушка|хозя/.test(p.role) ? p.role : (TR[p.trade]?.name || p.role || (f ? 'Горожанка' : 'Горожанин')); return t[0].toUpperCase() + t.slice(1);
  }
  fullTitle(p) { const n = [p.name, p.family].filter(Boolean).join(' '), t = this.title(p); return `${n}, ${t[0].toLowerCase() + t.slice(1)}`; }

  /** Соседи радуются: бросают дело и машут руками. */
  cheer(x, z, R, say) { let best = null; for (const p of this.shown) { const d = Math.hypot(p.x - x, p.z - z); if (d > R || p.act === 'sleep' || p.room) continue; p.joy = 5.5 + (p.k % 2); if (!best || d < best.d0) { best = p; best.d0 = d; } } if (best && say) this.say(best, say[Math.floor(best.k) % say.length], 4.5); }

  // ---------- слова ----------
  say(p, text, sec = 3.2) { p.voice = Math.min(sec, 0.5 + text.length * 0.045); p.line = text; this.onSay?.(p, text, sec); }
  phase(min) { const h = min / 60; return h < 4.5 || h >= 21.5 ? 'night' : h < 6.5 ? 'dawn' : h < 11 ? 'morning' : h < 17 ? 'day' : 'evening'; }
  /** Что скажет человек на приветствие. */
  line(p, clock) { const r = new RNG(hashStr(p.key + ':' + clock.day + ':' + (p.said = (p.said || 0) + 1))), w = clock.w, out = !p.room; if (p.act === 'sleep') return r.pick(this.says.SLEEPY); if (p.child && p.age < 14) return r.pick(this.says.CHILD); const pool = [], S = this.says, tr = p.trade || p.house?.trade, T = S.TRADE[tr] || S.TRADE[like(tr)]; if (p.said % 2 === 1 && r.chance(0.55)) pool.push(...S.HELLO[this.phase(clock.min)]); if (T) pool.push(...T); if (!['king', 'queen', 'prince', 'princess', 'keeper', 'hunter'].includes(p.trade) && r.chance(0.4)) pool.push(...S.CITY); if (out && w.rain > 0.3) pool.push(...S.WEATHER.rain); if (out && w.snow > 0.2) pool.push(...S.WEATHER.snow); if (out && w.fog > 0.3) pool.push(...S.WEATHER.fog); if (out && w.sand > 0.45 && S.WEATHER.sand) pool.push(...S.WEATHER.sand); if (!pool.length) pool.push(...S.HELLO[this.phase(clock.min)]); let s = r.pick(pool); if (s === p.last) s = r.pick(pool); p.last = s; return s; }
  greet(p, clock, tip) { p.talkT = p.act === 'sleep' ? 0 : tip ? 5 : 3.4; if (p.act !== 'sleep' && !p.met) p.waveT = 0.9; p.met = true; const s = tip || this.line(p, clock); if (tip) p.said = (p.said || 0) + 1; this.say(p, s, tip ? 5.5 : 3.8); return s; }
  bump(p) { if (p.bumpT > performance.now() || p.act === 'sleep') return; p.bumpT = performance.now() + 9000; const r = new RNG(Math.floor(performance.now())); this.say(p, r.pick(this.says.BUMP), 2); }
  /** Сами здороваются с проходящим мимо. */
  chatter(dt, clock, player) { this.sayT -= dt; if (this.sayT > 0 || !player || this.quiet) return; for (const p of this.shown) { if (p.d > 3.2 || p.act === 'sleep' || p.said > 1 || p.talkT > 0 || p.hail === clock.day) continue; const a = angDiff(Math.atan2(player.x - p.x, player.z - p.z), p.yaw); if (Math.abs(a) > 0.9) continue; p.hail = clock.day; this.sayT = 14 + this.rng.next() * 16; if (hash01(p.key, clock.day) > 0.45) continue; const L = p.child && p.age < 14 ? this.says.CHILD : this.says.HELLO[this.phase(clock.min)]; this.say(p, L[Math.floor(hash01(p.key, clock.day, 3) * L.length)], 3); break; } }
  /** Препятствия для тела игрока. */
  circles(out) { for (const p of this.shown) { if (p.d > 3.5 || p.act === 'sleep') continue; out.push({ x: p.x, y: p.y, z: p.z, r: p.child ? 0.16 : 0.22, p }); } return out; }
}
void sat;
