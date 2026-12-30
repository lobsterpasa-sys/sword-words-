import { Folk } from './folk.js';
import { Chat } from './chat.js';
import { Deeds } from './deeds.js';
import { Window } from './window.js';
import { Guild } from './guild.js';
import { Forage } from './forage.js';
import { Journal } from './journal.js';
import { HOME, hoard } from './wilds.js';
import { CRY, WATCH, country, plainCry, rustic, says } from './country.js';
import { LANDS } from '../talk/lore.js';
import { Minds, cleanMinds } from '../talk/mind.js';
import { Talk } from '../talk/engine.js';
import { Law, worksIn } from '../game/law.js';
import { Trade, cleanShops } from '../game/trade.js';
import { Tasks, cleanTasks } from '../game/tasks.js';
import { Needs } from '../game/needs.js';
import { Bag, BELT, cleanStack } from '../game/bag.js';
import { ITEMS, coins, label } from '../game/items.js';
import { CELLS, loot } from '../game/loot.js';
import { SDAYS, SEASONS, YEAR, hhmm, partOfDay } from '../game/time.js';
import { openShop } from '../talk/handlers.js';
import { angDiff, clamp, Rect } from '../core/math.js';
import { RNG, hash01, hashStr } from '../core/rng.js';

// Мир глазами ума. Старые правила игры (разговоры, закон, торговля, память) знают один предмет «g» — это он.
// Где кто стоит и что видно, приходит от тела игры числами (see); что из этого вышло, уходит списком поручений (out):
// сказать, показать надпись, открыть дверь, отдать вещь. Рисует и двигает людей только C++.

export const HEAD = 32, STEP = 8, D1 = 1440;
export const ACTS = ['stand', 'sit', 'shop', 'vend', 'draw', 'talk', 'fish', 'hoe', 'preach', 'listen', 'guard', 'wash', 'spar', 'aim', 'forge', 'sweep', 'craft', 'act', 'write', 'read', 'sleep', 'drink', 'throne', 'pray', 'mine', 'play', 'patrol', 'haul', 'basket', 'walk', 'chop', 'fork', 'hang', 'pick', 'eat', 'sing'];
const WEEK = 7, AGES = 14, r2 = (v) => Math.round(v * 100) / 100;

// ---------- то, чем человек живёт прямо сейчас: каждое изменение уходит телу ----------
const PERSON = {}, touched = new Set();
for (const [k, z] of [['talkT', 0], ['waveT', 0], ['joy', 0], ['clap', 0], ['bow', 0], ['up', 0], ['emo', null]]) Object.defineProperty(PERSON, k, { get() { return this['$' + k] ?? z; }, set(v) { this['$' + k] = v; (this.$new ||= new Set()).add(k); touched.add(this); } });

/** Время: ход его ведёт C++, здесь — только нынешний миг и календарь. */
class Clock {
  constructor(g) { this.g = g; this.day = 0; this.min = 480; this.len = 30; this.skip = 0; this.w = { cover: 0, rain: 0, snow: 0, fog: 0, sand: 0, cold: 0 }; }
  get abs() { return this.day * D1 + this.min; }
  set(day, min) { while (min >= D1) { min -= D1; day++; } this.day = day; this.min = min; this.g.last = this.abs; this.g.out.push(['time', day, r2(min)]); }
  add(m) { this.set(this.day, this.min + m); }
  get season() { return Math.floor((((this.day % YEAR) + YEAR) % YEAR) / SDAYS); }
  get year() { return ((((this.abs / D1) % YEAR) + YEAR) % YEAR) / YEAR; }
  get date() { const d = ((this.day % YEAR) + YEAR) % YEAR; return `${d % SDAYS + 1}-й день ${SEASONS[Math.floor(d / SDAYS)]}`; }
  get sky() { const w = this.w; return w.sand > 0.4 ? 'песчаный ветер' : w.snow > 0.25 ? 'снегопад' : w.rain > 0.6 ? 'ливень' : w.rain > 0.15 ? 'дождь' : w.fog > 0.3 ? 'туман' : w.cover > 0.72 ? 'пасмурно' : w.cover > 0.42 ? 'облачно' : 'ясно'; }
}
/** Герой: где стоит и что делает. */
class Hero {
  constructor(g) { this.g = g; this.x = this.y = this.z = this.yaw = this.pitch = 0; this.eye = 1.62; this.seat = null; this.crouch = false; this.up = 0; this.body = { speed: 0, swim: false, ground: true, clear: (ax, ay, az, bx, by, bz) => this.clear(ax, az, bx, bz) }; }
  /** Видно ли человека: лучи пускает тело, здесь только ответ. */
  clear(ax, az, bx, bz) { const a = Math.hypot(ax - this.x, az - this.z), b = Math.hypot(bx - this.x, bz - this.z), x = a < b ? bx : ax, z = a < b ? bz : az; for (const q of this.g.people?.shown || []) if (Math.abs(q.x - x) + Math.abs(q.z - z) < 0.03) return q.see; return true; }
}
/** Стража выводит за дверь: где это, знает тело. */
class Court extends Law {
  /** У каждого места свои дома, номера у них могут совпасть. */
  key(o) { const g = this.g, h = o.house ? 'h' + o.house.i : o.id; return g.country ? `p${g.at}:${h}` : super.key(o); }
  /** Комната снята именно здесь? */
  bed(o) { const g = this.g; return o?.id === 'tavern' ? (g.rent && g.rent.i === g.key(g.at) && g.rent.till > this.T ? '' : 'rent') : super.bed(o); }
  crime(o, t) { super.crime(o, this.g.country ? rustic(t) : t); }
  caught(o, theft) {
    const g = this.g, took = g.bag.strip(), loss = this.loss[this.key(o)], fine = theft || took || o.street ? Math.min(g.bag.coins, (o.street ? 12 : 5) + Math.ceil((loss?.v || 0) * 0.6)) : 0; if (fine) g.bag.pay(fine); delete this.loss[this.key(o)];
    const tail = (took ? '. Краденое отобрали' : '') + (fine ? `. Штраф: ${coins(fine)}` : ''); this.crime(o, o.street ? 'Задержан за угрозы' : theft ? 'Пойман на краже' : 'Пойман в чужом доме'); g.minds.event(null, 'caught', { victim: -1 }); this.grudge[this.key(o)] = this.T + D1 * 3; const B = this.count % 3 === 0 && g.city.interiors.find((i) => i.id === 'barracks');
    const W = g.country && !g.country.guard; g.win.close(true); g.ui.chat.close(); g.ui.fade(() => { const at = B || o; if (at.i >= 0 && (B || !o.street)) g.out.push(['out', at.i]); if (B) { const k = g.clock; k.set(k.min > 5.8 * 60 ? k.day + 1 : k.day, 6 * 60 + 5); g.out.push(['jump']); } }, () => { g.ui.toast((o.yard && !W ? 'Дозорные окружили вас и выставили вон. Случай записан' : W ? (o.house ? 'Вас схватили и вытолкали за порог. Здесь это запомнят' : 'Вас окружили и велели убираться. Здесь это запомнят') : B ? 'Ночь под замком. На рассвете сержант отпустил вас' : o.street ? 'Стража остановила вас. Случай записан в журнал' : 'Стража вывела вас на улицу. Случай записан в журнал') + tail, 'bad', tail ? 7 : 0); g.audio.ui('alarm'); g.save(); });
  }
}

const DREAMS = ['Снилась дорога, которой нет ни на одной карте', 'Снился запах хлеба и чей-то смех на кухне', 'Во сне колокол звал вас по имени', 'Снилось море, хотя вы его ещё не видели', 'Всю ночь вы от кого-то убегали. Кажется, от гуся', 'Снился старый меч в камне. Он молчал', 'Вы спали крепко, без снов', 'Снилась кошка. Она знала что-то важное, но не сказала', 'Снились горы, и кто-то пел внизу, в долине', 'Во сне вы умели летать, но низко'];

export class World {
  constructor() {
    this.out = []; this.places_ = new Map(); this.at = -1; this.people = null; this.city = { interiors: [], gates: [], wells: [], plan: null, rooms: { cur: null, live: new Map(), at: () => null } }; this.realm = { i: 0 }; this.places = []; this.geo = { cur: 0, seedStr: 'Аренбург' }; this.state = 'play'; this.busy = false; this.set = { feed: 'near', hints: true }; this.last = 0; this.time = 0; this.fades = new Map(); this.fn = 0; this.wins = 0;
    this.clock = new Clock(this); this.player = new Hero(this); this.bag = new Bag(); this.needs = new Needs(this); this.interact = { cur: null }; this.hand = { stop() {} };
    this.audio = { ui: (n, k = 1) => this.out.push(['snd', n, r2(k)]), at: (n, x, y, z, k = 1, o = {}) => this.out.push(['snd3', n, r2(x), r2(y), r2(z), r2(k), o.f || 0]), speak() {} };
    this.ui = { toast: (t, k = '', s = 0) => this.out.push(['toast', this.country ? rustic(t) : t, k, s || 0]), banner: (t, s = '', n = 4) => this.out.push(['banner', t, s, n]), voice: (d, t, p) => this.out.push(['voice', d.id, t, p ? (p.met ? p.name : this.people.title(p)) : 'Голос за дверью']), fade: (f, then) => this.fade(f, then), open: (n, a) => { if (n === 'bag') this.win.open(a); }, get screen() { return this.g.win.on || this.g.menu; }, g: this };
    this.doors = { open: (d, who, o = {}) => this.out.push(['door', d.id, 1, o.t || 0]), close: (d) => this.out.push(['door', d.id, 0, 0]) }; this.hints = { done: {}, did: (k) => { this.hints.done[k] = 1; } };
    this.law = new Court(this); this.deeds = new Deeds(this); this.win = new Window(this); this.ui.chat = new Chat(this); this.journal = new Journal(this); this.guild = new Guild(this); this.forage = new Forage(this); this.fresh();
  }
  /** Чистая жизнь: всё, что копится у героя. */
  fresh() { this.bag.start(); this.needs.reset(); this.ui.chat.reset(); this.deeds.L.length = 0; this.rent = null; this.she = undefined; this.name = ''; this.lands = {}; this.mets = {}; this.found = {}; this.books = {}; this.wild = {}; this.leads = {}; this.way = null; this.stats = { dist: 0, time: 0, doors: 0, pets: 0, cat: false, lamps: [] }; this.dirtySince = 0; this.wasFree = null; this.hour = undefined; this.lastArea = undefined; this.hints.done = {}; this.law.load(null); this.ver = -1; this.nv = ''; this.dv = ''; this.last = -1; this.guild.reset(); this.guild.carry(null); this.forage.reset(); }
  get waypoint() { return this.way; }
  set waypoint(w) { this.way = w ? { x: w.x, z: w.z, name: w.name, at: this.at } : null; this.out.push(w ? ['mark', r2(w.x), r2(w.z), w.name] : ['mark']); }
  get trade() { return this.now?.trade; } get tasks() { return this.now?.tasks; } get minds() { return this.now?.minds; } get talk() { return this.now?.talk; } get boxes() { return this.now?.boxes; } get drops() { return this.now?.drops; }
  /** Чем здешнее место отличается от столицы; в столице — ничего. */
  get country() { return this.now?.country || null; }
  save() { this.dirtySince = 0; this.out.push(['save']); }

  // ---------- место: столица, позже — деревня ----------
  /** Построено новое место: кто здесь живёт. */
  town(w) {
    const F = new Folk(w), g = this; for (const h of F.houses) h.folk ||= []; F.inn.forEach((q, i) => { const o = q.o; o.house = q.house; o.n = i; o.rect = new Rect(...o.r); });
    for (const p of F.list) { Object.setPrototypeOf(p, PERSON); delete p.up; p.s = p.child ? 0.72 : 1; p.vis = false; p.see = true; p.mode = 0; p.stops = []; p.room = null; }
    const more = (w.more || []).map((o) => ({ ...o, house: o.house === undefined ? null : F.byI.get(o.house), rect: new Rect(...o.r) })), ins = [...F.inn.map((q) => q.o), ...more], byN = []; for (const o of ins) byN[o.i] = o;
    const S = w.plan.streets.map((s) => { const p = []; for (let i = 0; i < s.p.length; i += 2) p.push([s.p[i], s.p[i + 1]]); return { ...s, p }; }), W = w.plan.wall, marks = {}; for (const k in w.plan.marks) marks[k] = { rect: new Rect(...w.plan.marks[k]) };
    const line = (P, x, z) => { let b = 1e9; for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], ex = P[i + 1][0] - ax, ez = P[i + 1][1] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1); b = Math.min(b, Math.hypot(x - ax - ex * t, z - az - ez * t)); } return b; };
    const plan = { marks, streets: S, streetAt(x, z, pad = 0) { let b = null, bd = 1e9; for (const s of S) { const d = line(s.p, x, z) - s.w; if (d < bd) { bd = d; b = s; } } return bd <= pad ? b : null; }, wallDist(x, z) { const i = Math.round((x - W.x0) / W.step), j = Math.round((z - W.z0) / W.step); return i < 0 || j < 0 || i >= W.n || j >= W.n ? -99 : W.d[j * W.n + i]; } };
    const live = { get: (o) => (o ? { boxes: (o.b || []).map((k) => (Array.isArray(k) ? { kind: k[0], title: k[1] } : { kind: k })) } : null), has: (o) => !!o }, city = { plan, gates: w.gates, wells: w.wells || [], coach: w.coach, vendors: w.vendors, yard: F.yard ? Object.assign(F.yard, { rect: new Rect(...F.yard.r) }) : null, interiors: ins, realm: w.names, fence: undefined, group: null, stage: w.stage, rooms: { cur: null, live, byN, at: (x, y, z) => ins.find((o) => y > o.y0 - 0.3 && y < o.y1 + 0.3 && o.rect.dist(x, z) <= 0) || null } };
    const P = { list: F.list, rooms: F.rooms, S: F.S, folk: F, shown: [], cam: { x: 0, z: 0 }, budget: 0, says: F.says || says(w.kind === 'hermit' ? 'h' : ['village', 'hamlet', 'farm', 'inn', 'post'].includes(w.kind) ? 'u' : 'k'), title: (p) => F.title(p), fullTitle: (p) => F.fullTitle(p), asleep: (p, T, k) => F.asleep(p, T, k), locate: () => true, say: (p, t, s = 3.2) => g.say(p, t, s), whoHome: (h) => g.whoHome(h), nav: { doorNode: new Map(), X: [], Y: [], Z: [] } };
    const places = (w.places || []).map((q) => ({ ...q, rect: q.r2 ? new Rect(...q.r2) : undefined })), rec = { id: w.id, w, F, people: P, city, places, country: w.wild ? country(w, F) : null, realm: { ...(w.wild ? { land: LANDS[w.realm].n, landOf: LANDS[w.realm].g } : {}), ...w.names, i: w.realm, rumor: w.rumor || {}, show: w.show, tip: w.tip, about: w.about, titles: w.titles }, cur: w.realm };
    rec.minds = new Minds(this); rec.tasks = new Tasks(this); rec.trade = new Trade(this); rec.boxes = { saved: {} }; rec.drops = { list: [] }; rec.talk = null; this.places_.set(w.id, rec); return rec;
  }
  gone(id) { if (this.at === id) this.leave(); this.places_.delete(id); }
  key(id) { return id >= 10000 ? id - 10000 : 'p' + id; }
  /** Герой уходит из места: оно запоминает всё, что было. */
  leave() { if (!this.now) return; this.keep(); const left = this.deeds.part(); if (left.length) this.ui.toast(`${left.join(', ')}: ${left.length > 1 ? 'остались' : 'остаётся'} дома и ${left.length > 1 ? 'ждут' : 'ждёт'} вас`, '', 6); this.ui.chat.reset(); this.win.close(true); this.now = null; this.people = null; this.at = -1; this.law.tres = null; this.law.wait = null; }
  keep() { const n = this.now; if (!n) return; const k = this.key(n.id), met = []; for (const p of n.F.list) if (p.met) met.push(p.i); this.mets[k] = met; this.lands[k] = { drops: n.drops.list.map((o) => ({ s: o.s, x: o.x, y: o.y, z: o.z, r: o.r, i: o.i })), boxes: this.boxData(n), minds: n.minds.data(), tasks: n.tasks.data(), shops: n.trade.data(), party: this.deeds.data() }; }
  /** Герой пришёл в место: достаём из памяти, что здесь помнят. */
  enter(id) {
    if (id === this.at) return; if (this.now) this.leave(); const n = this.places_.get(id); if (!n) return; this.at = id; this.now = n; this.people = n.people; this.city = n.city; this.realm = n.realm; this.places = n.places; this.geo.cur = n.cur; const k = this.key(id), l = this.lands[k] || {}; if (!n.talk) n.talk = new Talk(this);
    for (const p of n.F.list) { p.met = false; p.said = 0; p.$talkT = 0; p.ask = null; } for (const i of this.mets[k] || []) if (n.F.list[i]) n.F.list[i].met = true; n.minds.load(l.minds); n.tasks.load(l.tasks); n.trade.load(l.shops); n.city.fence = undefined; n.trade.fence(); n.boxes.saved = l.boxes || {}; n.drops.list = []; n.drops.n = 0; for (const q of l.drops || []) this.lay(q.s, q.x, q.y, q.z, q.r, q.i, true); this.showDrops(); this.party = l.party?.length ? l.party : null; if (this.way) this.waypoint = this.way.at === id || this.way.at === undefined ? this.way : null; this.dv = ''; this.lastArea = undefined; this.warmT = 1.2;
  }

  // ---------- что видно сейчас ----------
  see(now) {
    if (!now || now.length < HEAD) return; const c = this.clock, P = this.player, w = c.w; c.day = now[1]; c.min = now[2]; c.len = now[3]; { const V = this.people?.shown; if (V) V.length = 0; } if (now[0] !== this.at) { if (now[0] >= 0) this.enter(now[0]); else if (this.now) this.leave(); }
    P.x = now[4]; P.y = now[5]; P.z = now[6]; P.yaw = now[7]; P.pitch = now[8]; P.eye = now[9]; P.seat = now[10] ? {} : null; P.crouch = !!now[11]; P.body.speed = now[12]; P.body.swim = !!now[13]; P.body.ground = !!now[14]; P.up = now[26]; w.rain = now[16]; w.snow = now[17]; w.fog = now[18]; w.sand = now[19]; w.cover = now[20]; w.cold = now[21]; c.skip = now[22]; this.menu = !!now[25]; this.ui.chat.typing = now[23] > 0; this.ui.chat.typed = now[23] > 1; this.interact.cur = null; this.stats.dist = now[24]; this.stats.time = now[28];
    const S = this.people, C = this.city; if (!S) return; C.rooms.cur = now[15] >= 0 ? C.rooms.byN[now[15]] || null : null; const F = this.now.F, L = S.list, V = S.shown; V.length = 0; S.cam.x = P.x; S.cam.z = P.z;
    for (let i = 0, o = HEAD; i < L.length && o + STEP <= now.length; i++, o += STEP) {
      const p = L[i], f = now[o + 4], G = now[o + 6], k = Math.floor(G / 10000), j = G % 10000; p.x = p.tx = now[o]; p.y = p.ty = now[o + 1]; p.z = p.tz = now[o + 2]; p.yaw = now[o + 3]; p.vis = !!(f & 1); p.see = !!(f & 2); p.mode = f & 4 ? 1 : 0; p.act = ACTS[now[o + 5]] || 'stand'; if (p.ask) p.ask.go = !!(f & 64); if (i === now[27]) this.interact.cur = p; const r = now[o + 7]; p.room = r >= 0 ? C.rooms.byN[r] || null : null; p.d = p.vis || p.room || f & 128 ? Math.hypot(p.x - P.x, p.z - P.z) : 1e9; if (f & 128 && !p.vis) p.d = Math.max(p.d, 91);
      const pl = G < 0 ? p.home : k === 0 ? F.slots[j] : k === 1 ? (p.home.k === 'in' && j === p.home.i ? p.home : F.inn[j]) : k === 4 ? { k: 'haul', x: p.x, z: p.z, book: [] } : F.routes[j]; p.stop = { pl: pl || p.home }; if (p.vis) V.push(p);
    }
    V.sort((a, b) => a.d - b.d);
  }
  /** Кто сейчас в этом доме. */
  whoHome(h) { const o = this.people.rooms[h.id || 'h' + h.i], T = this.clock.abs; return o ? this.people.list.filter((p) => p.mode === 0 && p.stop?.pl.k === 'in' && p.stop.pl.i === o.i).map((p) => ({ p, awake: !this.people.asleep(p, T) })) : []; }
  say(p, t, sec) { if (this.country && !this.country.guard) t = plainCry(t, p.key); p.line = t; this.out.push(['say', p.i, t, r2(sec)]); this.ui.chat.hear(p, t); }
  /** Дом, в который ведёт дверь. */
  door(q) { const C = this.city, h = this.now?.F.houses.find((x) => (x.id || 'h' + x.i) === q.own); return { id: q.id, house: h || null, cx: q.x, y: q.y, cz: q.z, open: !!q.open, room: h ? C.interiors.find((o) => o.house === h) : C.interiors.find((o) => o.id === q.own) }; }

  // ---------- затемнение: тело гасит экран, зовёт dark, потом light ----------
  fade(f, then) { const id = ++this.fn; this.busy = true; this.fades.set(id, { f, then }); this.out.push(['fade', id]); }
  dark(id) { const q = this.fades.get(id); if (q) q.f?.(); }
  light(id) { const q = this.fades.get(id); this.fades.delete(id); if (!this.fades.size) this.busy = false; q?.then?.(); }

  // ---------- каждую долю секунды ----------
  tick(dt) {
    const c = this.clock, N = this.needs, P = this.player, v = P.body.speed; this.time += dt; let gm = this.last < 0 ? 0 : c.abs - this.last; this.last = c.abs; if (!(gm > 0 && gm < 1500)) gm = 0; if (this.busy) return;
    N.pass(gm, c.skip > 0 ? 'sleep' : P.seat ? 'sit' : P.body.swim ? 'swim' : v > 3.6 ? 'run' : 'walk'); if (!(c.skip > 0)) N.speak(); if (N.hp <= 0) { this.faint('weak'); return; } const H = Math.floor(c.abs / 60); if (H !== this.hr) { if (this.hr !== undefined) { this.guild.hour(); this.forage.hour(); } this.hr = H; } this.guild.tick(dt); if (!this.now) return;
    if (this.warmT > 0 && (this.warmT -= dt) <= 0) this.talk.warm(); if (this.party) { const L = this.party; this.party = null; this.deeds.load(L); }
    for (const p of this.people.list) if (p.$talkT > 0) p.$talkT -= dt; const h = Math.floor(c.min / 60); if (this.hour === undefined) this.hour = h; if (h !== this.hour) { this.hour = h; if (this.tasks.tick()) this.ui.toast('Поручение не выполнено в срок: человек расстроен', 'bad'); }
    if (!(c.skip > 0)) { this.law.update(dt); this.scan(dt); this.deeds.update(dt); this.chatter(dt); this.show(dt); this.ui.chat.update(dt); this.hint(dt); } this.houses(dt); this.save_ = (this.save_ || 0) + dt; if (this.dirtySince >= 5 && this.save_ > 4 && !this.busy) { this.save_ = 0; this.save(); }
  }
  /** Чьи двери сейчас открыты всем, куда пустили, где можно лечь: телу для надписей. */
  houses(dt) {
    if ((this.ht = (this.ht || 0) - dt) > 0 && this.dv) return; this.ht = 0.5; const L = this.law, D = []; for (const o of this.city.interiors) { const h = o.house, k = h ? h.id || 'h' + h.i : o.id, shop = h ? worksIn(h) : '', t = (h ? h.title : o.title) || 'Дом'; D.push([k, L.free(o) ? 1 : L.allowed(o) ? 2 : 0, L.free(o) ? t + (shop ? ` · ${shop} открыта` : '') : L.allowed(o) ? t + ' · вас пригласили' : t + (shop ? ` · ${shop} закрыта` : h?.owner && !h.special ? ` · ${h.owner}` : '')]); }
    const cur = this.city.rooms.cur, s = JSON.stringify(D), b = cur ? L.bed(cur) : '', m = cur && (cur.house?.id === 'tavern' || cur.id === 'tavern') ? (cur.b || []).findIndex((k) => (k[0].length > 1 ? k[0] : k) === 'chest') : -1, q = [cur ? cur.i : -1, b, m, L.wait ? 1 : 0, L.seen]; if (s !== this.dv) { this.dv = s; this.out.push(['houses', this.at, D]); } const t = q.join('|'); if (t !== this.rv) { this.rv = t; this.out.push(['room', ...q]); }
  }
  /** Знакомые и новые места вокруг. */
  scan(dt) {
    if ((this.scanT = (this.scanT || 0) - dt) > 0) return; this.scanT = 0.35; const p = this.player, cur = this.city.rooms.cur; let area = null; for (const q of this.places) { if (q.quiet || q.far) continue; /* деревни и руины открывает само тело */ let on; if (q.room) on = cur?.id === q.room; else if (q.wall) on = p.body.ground && p.up > 3.6 && Math.abs(this.city.plan.wallDist(p.x, p.z)) < 5 && !cur; else { const D = Math.hypot(p.x - q.x, p.z - q.z); on = q.rect && q.key !== 'castle' ? q.rect.dist(p.x, p.z) < 2.5 : D < q.r; if (!on && q.zone === 'land' && !this.found[q.id] && D < q.r + 130) this.found[q.id] = 1; } if (!on) continue; if (!area || (q.r || 1) < (area.r || 1)) area = q; if ((this.found[q.id] || 0) < 2) { this.found[q.id] = 2; this.audio.ui('find'); this.ui.banner(q.name, 'Новое место', 4.2); this.dirtySince += 5; this.lastArea = q.id; } }
    const id = area?.id || null; if (this.lastArea === undefined) this.lastArea = id; if (id !== this.lastArea) { if (id && this.seenArea !== id) { this.seenArea = id; this.ui.banner(area.name, '', 2.4); } this.lastArea = id; }
  }
  /** Прохожие сами здороваются. */
  chatter(dt) {
    this.sayT = (this.sayT ?? 6) - dt; if (this.sayT > 0) return; const P = this.player, c = this.clock, S = this.people.says; for (const p of this.people.shown) { if (p.d > 3.2) break; if (p.act === 'sleep' || p.said > 1 || p.talkT > 0 || p.hail === c.day || !p.see) continue; if (Math.abs(angDiff(Math.atan2(P.x - p.x, P.z - p.z), p.yaw)) > 0.9) continue; p.hail = c.day; this.sayT = 14 + Math.random() * 16; if (hash01(p.key, c.day) > 0.45) continue; const L = p.child && p.age < 14 ? S.CHILD : S.HELLO[this.now.F.phase(c.min)]; this.say(p, this.talk.put({ p, vy: this.talk.plain, id: '' }, L[Math.floor(hash01(p.key, c.day, 3) * L.length)]), 3); break; }
  }
  /** Спектакль: актёры говорят по очереди, зал смеётся и хлопает. */
  show(dt) {
    const H = this.realm.show, S = this.city.stage, m = this.clock.min, P = this.player; if (!H || !S || m < H.from || m > H.to - 5) { this.showI = -1; return; } if (Math.hypot(P.x - S.x, P.z - S.z) > 34) return;
    const V = this.people.shown, A = V.filter((p) => p.job === 'actor' && p.act === 'act' && !p.mode); if (A.length < (H.solo ? 1 : 3)) return; if (!(this.showI >= 0)) { this.showI = 0; this.showT = 2; } this.showT -= dt; if (this.showT > 0) return;
    const L = H.tales ? H.tales[(this.clock.day + (this.showN || 0)) % H.tales.length] : H.lines, [who, text] = L[this.showI] || L[0], last = this.showI >= L.length - 1; this.showI = last ? 0 : this.showI + 1; if (last) this.showN = (this.showN || 0) + 1; this.showT = who < 0 ? (last ? 16 : 3) : Math.max(2.8, 1.3 + text.length * 0.07);
    if (who >= 0) { const p = A.find((q) => q.part === who) || A[who % A.length]; if (p) this.say(p, text, this.showT - 0.2); return; } const Z = V.filter((p) => p.stop?.pl.show && !p.mode); if (Z.length) this.say(Z[Math.floor(Math.random() * Z.length)], text, 2.6); for (const p of Z) if (Math.random() < 0.5) p.clap = 2.4 + Math.random(); if (last) for (const p of A) p.bow = 2.6;
  }
  /** Первые подсказки: к месту и по разу. */
  hint(dt) {
    if (!this.set.hints || (this.hintT = (this.hintT ?? 8) - dt) > 0) return; const d = this.hints.done, s = this.stats, near = this.people.shown[0]?.d < 5, c = this.clock.min; const P = !!this.set.touch; const K = [['greet', near, P ? 'Подойдите к жителю и нажмите «Поговорить»: с ним можно говорить о чём угодно' : 'Подойдите к жителю и нажмите E: с ним можно говорить о чём угодно'], ['belt', s.time > 60, P ? 'Пояс внизу: нажмите на вещь, чтобы взять её в руку. Крайняя ячейка — рюкзак' : 'Клавиши 1–8 — вещи на поясе, R — применить вещь в руке, I — рюкзак'], ['stolen', this.bag.slots.some((q) => q?.w), 'Вещи с красной точкой краденые, лавочники их не берут. Спросите в трактире, кто скупает краденое'], ['box', s.time > 170, 'Чужие сундуки тоже открываются. Но за кражей зовут стражу'], ['chat', s.time > 110, P ? 'Облачко слева открывает разговор в любой миг: пишите что угодно. Можно окликнуть человека по имени' : 'Enter — открыть разговор в любой миг и написать что угодно. Можно окликнуть человека по имени'], ['bed', s.time > 240 && (c > 1140 || this.needs.rest < 45), 'Спать можно в комнате трактира: спросите хозяина о ночлеге'], ['wait', s.time > 420, P ? 'Справа вверху журнал: поручения, знакомые, известные места. Песочные часы — подождать до нужного часа' : 'J — журнал: поручения, знакомые, известные места. T — подождать до нужного часа']];
    for (const [k, on, t] of K) if (!d[k] && on) { d[k] = 1; this.hintT = 14; this.ui.toast(t, 'hint', 7); return; } this.hintT = 2;
  }

  // ---------- дела героя ----------
  rumor(p) {
    const c = this.clock, TIPS = this.realm.rumor, know = ['innkeeper', 'guard', 'carter', 'merchant', 'knight', 'librarian', 'hunter'].includes(p.trade); if (p.act === 'sleep' || p.age < 14 || p.tipDay === c.day || hash01(p.key, c.day, 21) > (p.said ? 0.8 : know ? 0.5 : 0.22)) return null; const P = this.player, D = (q) => Math.hypot(q.x - P.x, q.z - P.z), L = this.places.filter((q) => TIPS[q.key] && !this.found[q.id] && D(q) > 45).sort((a, b) => D(a) - D(b)); if (!L.length) return null;
    const q = L[Math.floor(hash01(p.key, c.day, 22) * Math.min(5, L.length))], T = TIPS[q.key], d = D(q), dir = ['к северу', 'к северо-востоку', 'к востоку', 'к юго-востоку', 'к югу', 'к юго-западу', 'к западу', 'к северо-западу'][Math.round((Math.atan2(q.x - P.x, -(q.z - P.z)) / Math.PI * 4 + 8)) % 8], n = Math.round(d / 1067), W = ['', '', 'две', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять'], r = d < 330 ? 'совсем рядом' : d < 800 ? 'с полверсты' : n < 2 ? 'с версту' : n < 11 ? `версты ${W[n]}`.replace(/версты (пять|шесть|семь|восемь|девять|десять)/, 'вёрст $1') : 'вёрст десять с лишком'; p.tipDay = c.day;
    return { q, text: T[p.key % T.length].replace('{d}', dir).replace('{D}', dir[0].toUpperCase() + dir.slice(1)).replace('{r}', r) };
  }
  faint(why) {
    const N = this.needs, bad = why !== 'fall' || N.hp <= 0; this.win.close(true); this.ui.chat.close(); if (!bad) { this.fade(() => { this.clock.add(60); this.out.push(['jump']); }, () => this.ui.toast('Вы упали с высоты и потеряли сознание. Прошёл час', 'bad', 5)); return; } const cost = Math.min(this.bag.coins, Math.ceil(this.bag.coins * 0.15));
    this.fade(() => { this.clock.add(9 * 60); this.hour = undefined; N.hp = Math.max(N.hp, 45); N.food = Math.max(N.food, 40); N.water = Math.max(N.water, 45); N.rest = Math.max(N.rest, 60); N.tipsy = 0; if (cost) this.bag.pay(cost); this.out.push(['spawn'], ['jump']); }, () => { this.ui.banner('Вы очнулись', 'Добрые люди нашли вас и выходили', 4.5); if (cost) this.ui.toast(`За лекаря и похлёбку: ${coins(cost)}`, '', 6); this.save(); });
  }
  fell(h) { if (h <= 4.2) return; const dead = this.needs.hurt((h - 4.2) * 9); this.audio.ui('hit', 0.7); if (h > 9 || dead) this.faint('fall'); else this.ui.toast('Больно! Высоко было прыгать', 'bad'); }
  /** Проспать m минут: силы возвращаются, город живёт дальше. */
  sleep(m) {
    const N = this.needs, c = this.clock; if (this.busy) return; m = clamp(m, 10, 1440); this.ui.chat.close(); this.audio.ui('cloth'); this.fade(() => { N.pass(m, 'sleep'); N.food = Math.max(N.food, 7); N.water = Math.max(N.water, 7); c.add(m); this.hour = undefined; this.tasks?.tick(); this.out.push(['jump']); }, () => { this.ui.banner(partOfDay(c.min), `${c.date}, ${hhmm(c.min)}`, 3.6); if (m > 150) this.ui.toast(DREAMS[Math.floor(hash01(c.day, Math.floor(m), 31) * DREAMS.length)], '', 6); this.stats.slept = (this.stats.slept || 0) + 1; this.save(); });
  }
  cantWait() { return this.law.tres ? 'Вас могут заметить. Сначала уйдите из чужого дома.' : this.player.body.swim ? 'В воде не переждать. Выберитесь на берег.' : ''; }
  lie() { const why = this.now ? this.law.bed(this.city.rooms.cur) : ''; if (why === 'rent') this.ui.toast('Комната стоит 6 бронзовых. Спросите у хозяина трактира'); else if (why) this.ui.toast('Чужая кровать. Попросите хозяев пустить вас на ночь'); else if (this.cantWait()) this.ui.toast(this.cantWait()); else this.out.push(['menu', this.journal.rest('sleep')]); }
  /** Взять в руку вещь с пояса; та же ячейка ещё раз — убрать. */
  select(i) { const b = this.bag; if (i < 0 || i >= BELT) return; b.sel = b.sel === i ? -1 : i; b.touch(); this.audio.ui('item', 0.55); const s = b.hand; this.out.push(['held', s ? label(s) + (s.w ? ' (краденое)' : '') : '']); this.hints.did('belt'); }
  wheel(d) { const b = this.bag; b.sel = b.sel < 0 ? (d > 0 ? 0 : BELT - 1) : (b.sel + d + BELT) % BELT; b.touch(); this.audio.ui('tick', 0.6); this.out.push(['held', b.hand ? label(b.hand) : '']); this.hints.did('belt'); }
  /** Применить вещь в руке: сначала движение, потом (used) — то, ради чего оно. */
  use() {
    const s = this.bag.hand, I = s && ITEMS[s.id]; if (!I || !I.use || this.player.body.swim || this.busy) return; const go = (k, t) => this.out.push(['use', k, t, this.bag.sel, s.id]); this.hints.did('item'); switch (I.use) {
      case 'eat': if (this.needs.food > 98 && !I.hp) this.ui.toast('Вы сыты'); else go('eat', 1.2); break; case 'drink': if (s.id === 'flask' && !s.f) this.ui.toast('Фляга пуста. Наполните её у колодца'); else go('drink', 1.45); break; case 'read': go('read', 0.5); break; case 'swing': go('swing', 0.62); break;
      case 'play': go('play', 2.9); break; case 'ring': go('ring', 0.9); break; case 'dice': go('dice', 1.1); break; case 'comb': go('comb', 1.5); break; case 'look': go('look', 2.2); break; case 'fish': this.out.push(['fish']); break; case 'snare': this.out.push(['snare']); break; default: }
  }
  used(k, i, id) {
    const b = this.bag, s = b.slots[i], N = this.needs; if (!s || s.id !== id) return; const I = ITEMS[id]; if (k === 'eat' || k === 'drink') this.consume(i); else if (k === 'read') this.read([{ t: s.t || I.n, b: s.b || 'Страницы пусты.' }]); else if (k === 'swing') this.swing(); else if (k === 'dice') { const r = () => 1 + Math.floor(Math.random() * 6), x = r(), y = r(); this.ui.toast(x === y ? `Выпало ${x} и ${y} — пара!` : `Выпало ${x} и ${y}`, x === y ? 'good' : ''); } else if (k === 'comb') this.ui.toast('Волосы причёсаны, вид приличный'); else if (k === 'look') this.ui.toast(N.hp < 35 ? 'Из зеркала смотрит бледное, больное лицо' : N.rest < 30 ? 'Под глазами тени: пора выспаться' : N.food < 30 ? 'Щёки впали: пора поесть' : 'Вид бодрый, хоть портрет пиши');
  }
  consume(i) {
    const b = this.bag, s = b.slots[i], I = s && ITEMS[s.id]; if (!I || (I.use !== 'eat' && I.use !== 'drink')) return false; if (s.id === 'flask') { if (!s.f) { this.ui.toast('Фляга пуста. Наполните её у колодца'); return false; } s.f--; b.touch(); } else b.takeAt(i, 1); this.needs.take(I); this.audio.ui(I.use === 'eat' ? 'bite' : 'gulp', 0.7); if (I.tipsy && this.needs.tipsy > 2.2 && this.needs.tipsy - I.tipsy <= 2.2) this.ui.toast('В голове приятно шумит, а земля качается'); this.stats.meals = (this.stats.meals || 0) + 1; return true;
  }
  /** Взмах орудием: кто рядом — пугается. */
  swing() { const p = this.player, dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw); for (const q of this.people?.shown || []) { const a = q.x - p.x, b = q.z - p.z, d = Math.hypot(a, b); if (d < 2.1 && q.act !== 'sleep' && (a * dx + b * dz) / (d || 1) > 0.6) { this.menace(q); return; } } }
  menace(q) { const T = q.job === 'guard' ? ['Убери оружие, живо!', 'Ещё взмах — и пойдёшь за мной.'] : q.child ? ['Ой! Не надо!', 'Я маме скажу!'] : ['Эй! Ты что творишь?!', 'Убери это от меня!', 'Помогите! Тут безумец!', 'Спрячь, пока беды не вышло.']; this.say(q, T[Math.floor(Math.random() * T.length)], 3); const again = this.time - (this.mnT ?? -1e9) < 25; this.mnT = this.time; this.minds.event(q, 'menace', { again: false }); if (again) this.deeds.alarm(q); else if (!q.child && q.job !== 'guard' && !q.ask && this.minds.man(q).tr.brave < 0.45) this.deeds.set(q, 'flee', { T: 7 }); }
  read(pages) { for (const p of pages) if (p.t && !this.books[p.t]) { this.books[p.t] = { t: p.t, b: p.b }; this.dirtySince += 5; } this.out.push(['read', pages]); }
  drink(fill) { const N = this.needs, F = this.bag.slots.filter((s) => s?.id === 'flask'); if (fill) { for (const s of F) s.f = ITEMS.flask.fill; this.bag.touch(); this.audio.ui('splash', 0.35); this.ui.toast('Фляга наполнена', 'good'); return; } if (N.water > 98) { this.ui.toast('Пить не хочется'); return; } N.water = Math.min(100, N.water + 45); this.audio.ui('gulp', 0.8); this.ui.toast('Холодная вода освежает'); }
  bathe(small) { const N = this.needs, t = this.clock.abs, b = this.stats.bath || 0; this.audio.ui('splash', small ? 0.45 : 0.9); if (small) { N.rest = Math.min(100, N.rest + 1); return this.ui.toast('Тёплая вода пахнет лавандой'); } if (t < b + 600 && t >= b) return this.ui.toast('Вы и так чисты до скрипа. Вода подождёт'); this.stats.bath = Math.floor(t); N.rest = Math.min(100, N.rest + 16); N.hp = Math.min(100, N.hp + 8); this.ui.toast('Дорожная пыль ушла, а с ней и усталость', 'good'); }
  /** Кто-то рядом отзывается на шум: колокол, рог. */
  noise(k) { const b = this.people?.shown.find((q) => q.d < 30 && q.act !== 'sleep' && q.age > 12); if (b) this.say(b, { bell: 'Кто там балуется с колоколом?!', gong: 'Кто там балуется с гонгом?!', horn: 'Кто там трубит без спроса?!' }[k] || 'Что за шум?', 3.4); }
  askGate(id) { const T = ['Кого несёт в такой час? Ладно, проходи живее.', 'Стой! А, это ты. Поднимаю, поднимаю.', 'Ворота ночью не для прогулок. Быстро внутрь.'], b = this.people?.shown.find((q) => q.job === 'guard' && q.d < 16); this.out.push(['gate', id, 15]); if (b) this.say(b, T[Math.floor(this.time) % 3], 3.6); else this.ui.toast(`Голос со стены: «${T[Math.floor(this.time) % 3]}»`, '', 4); }

  /** Выбрали в окне: лечь или подождать столько-то минут. */
  chose(k, m) { m = clamp(+m || 60, 5, 1440); if (k === 'sleep') this.sleep(m); else if (!this.cantWait()) { this.ui.chat.close(); this.out.push(['skip', m]); } }

  // ---------- вещи на земле ----------
  lay(s, x, y, z, r = Math.random() * 6.28, i = 0, quiet) { const D = this.drops, q = cleanStack(s); if (!q || !D) return null; if (D.list.length >= 80) D.list.shift(); const o = { id: D.n = (D.n || 0) + 1, s: q, x: r2(x), y: r2(y), z: r2(z), r: r2(r), i: i ? 1 : 0 }; D.list.push(o); if (!quiet) this.showDrops(); return o; }
  showDrops() { this.out.push(['drops', (this.drops?.list || []).map((o) => [o.id, o.s.id, o.x, o.y, o.z, o.r, o.i, o.s.c || 0, label(o.s)])]); }
  pick(id) { const D = this.drops?.list, o = D?.find((q) => q.id === id); if (!o) return; const n = this.bag.add(o.s); if (n === o.s.n) { this.ui.toast('Рюкзак полон', 'bad'); return; } this.audio.ui('item'); this.ui.toast(`Взято: ${label({ ...o.s, n: o.s.n - n })}`); if (n) o.s.n = n; else D.splice(D.indexOf(o), 1); this.showDrops(); this.dirtySince += 2; }
  give(s) { const n = this.bag.add(s); if (n) { const P = this.player; this.lay({ ...s, n }, P.x, P.y, P.z); this.ui.toast('Рюкзак полон: остальное лежит у ваших ног'); } }
  /** Положить вещь из ячейки перед собой; куда именно — подсказало тело. */
  put({ i, one, x, y, z, room }) { const b = this.bag, s = b.slots[i]; if (!s || !this.drops) return; if (this.player.body.swim) { this.ui.toast('В воде вещь утонет. Сначала выберитесь на берег'); return; } this.lay(b.takeAt(i, one ? 1 : s.n), x, y, z, undefined, room); this.audio.ui('item', 0.6); this.dirtySince += 5; this.win.refresh(); }

  // ---------- сундуки ----------
  boxId(o, n) { return this.law.key(o) + ':' + n; }
  mineBox(o, n) { return (o.house?.id === 'tavern' || o.id === 'tavern') && (o.b || []).findIndex((k) => (Array.isArray(k) ? k[0] : k) === 'chest') === n; }
  boxList(o, n, kind, up) {
    const id = this.boxId(o, n), S = this.boxes.saved, day = this.clock.day, s = S[id], N = CELLS[kind] || 8, own = this.mineBox(o, n); if (s && (own || day - s.d < WEEK)) return s.s; if (s) delete S[id]; if (own) return Array(N).fill(null); if (o.yard) { const w = this.now.w, lead = kind === 'chest' && !!this.leads[w.id], L = hoard(kind, { id: w.id, kind: w.kind, name: w.names.short, land: w.realm, near: [] }, new RNG(`${this.geo.seedStr}|двор|${id}|${Math.floor((day + hashStr(id) % WEEK) / WEEK)}`), lead); if (lead) { delete this.leads[w.id]; S[id] = { d: day, s: L }; } return L; } const h = o.house, week = Math.floor((day + hashStr(id) % WEEK) / WEEK), all = this.people?.list || [];
    return loot(kind, { trade: h?.trade || '', rich: h?.rich ?? 0.5, up: h ? up : false, folk: h ? all.filter((p) => p.house === h) : [], land: this.realm.i, id: h?.id || o.id, all }, new RNG(`${this.geo.seedStr}|${id}|${week}`));
  }
  boxData(n) { const o = {}, S = n.boxes.saved; for (const id in S) if (this.clock.day - S[id].d < WEEK || S[id].s.some((q) => q)) o[id] = S[id]; return o; }
  /** Герой открыл крышку. a: { room, n, k, y } */
  box(a) {
    if (a.w) return this.boxWild(a); const o = a.room >= 0 ? this.city.rooms.byN[a.room] : this.city.yard; if (!o || this.win.on || this.busy) return null; const L = this.boxList(o, a.n, a.k, a.y - (o.y0 + 0.4) > 2.4), own = this.mineBox(o, a.n), w = own ? null : this.law.witness(8, o.yard ? null : o); this.hints.did('box'); this.chest = { o, a, L, own, by: w };
    if (w) { this.say(w, WATCH[(w.key + (this.peeks = (this.peeks | 0) + 1)) % WATCH.length], 3.5); w.talkT = Math.max(w.talkT || 0, 4); this.minds.event(w, 'peek', { o }); } return L.filter(Boolean).map((s) => [s.id, s.c || 0]);
  }
  /** Крышка откинута — показать вещи. */
  boxShow() {
    const C = this.chest; if (!C) return; if (C.wild) { this.showWild(C); return; } const { o, a, L, own, by } = C, key = this.law.key(o), NAME = { chest: 'Чужой сундук', wardrobe: 'Чужой шкаф', cupboard: 'Чужой буфет', crate: 'Чужой ящик', barrel: 'Чужая бочка', sack: 'Чужой мешок' }, guard = !this.country || this.country.guard, CRY_ = guard ? ['Вор! Держите вора!', 'Ах ты… Стража! Меня грабят!', 'Положи на место! Стража!', 'Люди добрые, посреди дня обирают!'] : CRY, alien = (s) => !own && !s.m; let hot = false; const T = (o.b || [])[a.n], title = Array.isArray(T) ? T[1] : own ? 'Сундук для постояльцев' : NAME[a.k] || 'Сундук';
    this.win.open({ box: { title, name: 'Внутри', who: o.house?.title || o.title || '', L, hint: L.some(Boolean) ? 'Нажмите на вещь или тяните её' : 'Здесь пусто', note: own ? 'Комната для гостей. Хозяин присмотрит за вашими вещами.' : by ? `${by.met ? by.name : this.people.title(by)} видит вас. Возьмёте чужое — ${guard ? 'позовёт стражу' : 'поднимет крик'}.` : 'Никто не видит. Но пропажу хозяева заметят.', bad: !!by, verb: (s) => (alien(s) ? 'Украсть' : 'Взять'),
      take: (s) => { const q = { ...s }; if (q.m) delete q.m; else if (!own && q.id !== 'coins') q.w = key; return q; }, enter: (s) => { const q = { ...s }; if (own) return q; if (q.w === key) delete q.w; else q.m = 1; return q; }, took: (s, n) => { if (!alien(s)) return; this.law.theft(o, s, n, by); if (by) hot = true; }, gave: (s, n) => { if (!own && s.w === key) this.law.returned(o, s, n); }, stop: () => hot, changed: () => { this.boxes.saved[this.boxId(o, a.n)] = { d: this.clock.day, s: L }; },
      onClose: () => { this.chest = null; this.out.push(['lid', 0]); if (hot) { this.say(by, CRY_[(by.key + L.length) % CRY_.length], 4); by.talkT = 5; this.law.alarm(o, 22, by, true); } this.dirtySince += 5; } } });
  }

  /** Сундук вдали от столиц. Записка в нём может вести к соседнему месту: там тогда лежит кое-что получше. */
  boxWild(a) {
    if (this.win.on || this.busy) return null; const W = a.w, S = this.wild, id = `${W.id}:${a.room}:${a.n}`, day = this.clock.day, s = S[id]; let L; if (s && day - s.d < AGES) L = s.s; else {
      delete S[id]; const used = new Set(Object.keys(S).map((k) => +k.split(':')[0])), lead = a.k === 'chest' && !!this.leads[W.id]; W.near = (W.near || []).filter((q) => !used.has(q.i)); L = hoard(a.k, W, new RNG(`${this.geo.seedStr}|глушь|${id}|${Math.floor((day + hashStr(id) % AGES) / AGES)}`), lead); const to = L.find((q) => q?.to); if (lead) delete this.leads[W.id]; if (to) { this.leads[to.to] = 1; delete to.to; } if (lead || to) S[id] = { d: day, s: L };
    } this.hints.did('box'); this.chest = { wild: id, W, a, L }; return L.filter(Boolean).map((s) => [s.id, s.c || 0]);
  }
  showWild({ wild: id, W, a, L }) {
    const home = HOME[W.kind] !== undefined, key = 'w' + W.id, alien = (s) => home && !s.m, NAME = { chest: ['Старый сундук', 'Чужой сундук'], wardrobe: ['Старый шкаф', 'Чужой шкаф'], cupboard: ['Буфет', 'Чужой буфет'], crate: ['Ящик', 'Чужой ящик'], barrel: ['Бочка', 'Чужая бочка'], sack: ['Мешок', 'Чужой мешок'] };
    this.win.open({ box: { title: (NAME[a.k] || NAME.chest)[home ? 1 : 0], name: 'Внутри', who: W.name || '', L, hint: L.some(Boolean) ? 'Нажмите на вещь или тяните её' : 'Здесь пусто', note: home ? 'Хозяев не видно. Но добро чужое, и честный лавочник его не купит.' : 'Хозяина давно нет. Что нашлось, то ваше.', bad: false, verb: (s) => (alien(s) ? 'Украсть' : 'Взять'),
      take: (s) => { const q = { ...s }; if (q.m) delete q.m; else if (home && q.id !== 'coins') q.w = key; return q; }, enter: (s) => { const q = { ...s }; if (q.w === key) delete q.w; else q.m = 1; return q; }, changed: () => { this.wild[id] = { d: this.clock.day, s: L }; }, onClose: () => { this.chest = null; this.out.push(['lid', 0]); this.dirtySince += 5; } } });
  }

  // ---------- сохранение: тот же вид, что в старой игре ----------
  pack() { this.keep(); return { v: 1, game: 'pyat-koron', realm: this.realm.i, seed: this.geo.seedStr, name: this.name, day: this.clock.day, min: r2(this.clock.min), found: this.found, books: Object.values(this.books), mets: this.mets, hints: this.hints.done, stats: this.stats, law: this.law.data(), bag: this.bag.data(), needs: this.needs.data(), lands: this.lands, ...(this.she === undefined ? {} : { she: !!this.she }), rent: this.rent, wp: this.way, wild: Object.fromEntries(Object.entries(this.wild).filter(([, q]) => this.clock.day - q.d < AGES || q.s.some((k) => k?.m))), leads: this.leads, guild: this.guild.data(), forage: this.forage.data() }; }
  load(d) {
    this.fresh(); if (!d || typeof d !== 'object') return; this.name = String(d.name || '').slice(0, 24); if (d.she !== undefined) this.she = !!d.she; this.rent = d.rent || null; this.found = { ...d.found }; this.books = Object.fromEntries((Array.isArray(d.books) ? d.books : []).filter((b) => b?.t).map((b) => [b.t, { t: String(b.t), b: String(b.b || '') }])); this.stats = { ...this.stats, ...d.stats }; this.mets = { ...d.mets }; if (d.bag) this.bag.load(d.bag); this.needs.load(d.needs); for (const id of Object.keys(d.wild || {}).slice(0, 900)) { const q = d.wild[id]; if (/^\d+:-?\d+:\d+$/.test(id) && Array.isArray(q?.s)) this.wild[id] = { d: Math.max(0, Math.floor(+q.d) || 0), s: q.s.slice(0, 16).map((k) => { const c = cleanStack(k); if (c && k.m) c.m = 1; return c; }) }; } for (const k of Object.keys(d.leads || {})) if (/^\d+$/.test(k)) this.leads[k] = 1; this.lands = {}; for (const k in d.lands || {}) { const l = d.lands[k] || {}; this.lands[k] = { ...l, minds: cleanMinds(l.minds), tasks: cleanTasks(l.tasks), shops: cleanShops(l.shops) }; } this.law.load(d.law); this.hints.done = { ...d.hints }; this.way = d.wp || null; if (this.now) { const id = this.at; this.now = null; this.at = -1; this.enter(id); } this.guild.load(d.guild); this.forage.load(d.forage);
  }

  /** Всё, что накопилось для тела: поручения, полоски, вещи на поясе. */
  flush() {
    for (const p of touched) { const o = {}; for (const k of p.$new) { const v = p['$' + k]; o[k] = k === 'emo' ? (v ? [v.k, v.T] : null) : typeof v === 'number' ? r2(v) : v; } p.$new.clear(); if (this.people?.list[p.i] === p) this.out.push(['p', p.i, o]); } touched.clear();
    const b = this.bag, N = this.needs; if (b.ver !== this.ver || b.sel !== this.sel) { this.ver = b.ver; this.sel = b.sel; this.out.push(['belt', b.slots.slice(0, BELT).map(cell), b.sel, b.coins]); } const nv = [N.hp, N.food, N.water, N.rest].map(Math.round).join(',') + (N.tipsy > 1 ? 't' : ''); if (nv !== this.nv) { this.nv = nv; this.out.push(['needs', ...[N.hp, N.food, N.water, N.rest].map(Math.round), r2(N.pace()), N.weak ? 1 : 0, r2(N.tipsy)]); } const o = this.out; this.out = []; return o;
  }
  /** Чем торгует и как подписать человека перед героем. */
  who(i) { const p = this.people?.list[i]; if (!p) return null; const sell = p.act !== 'sleep' && openShop(this.talk, p) === 'yes'; return { t: p.met ? this.people.fullTitle(p) : this.people.title(p), sell: sell ? 1 : 0, on: this.ui.chat.on && this.ui.chat.p === p ? 1 : 0 }; }
}
/** Ячейка для картинки: вещь, сколько, цвет, краденая ли, глотков во фляге. */
export const cell = (s) => (s ? [s.id, s.n, s.c || 0, s.w ? 1 : 0, s.id === 'flask' ? s.f / ITEMS.flask.fill : -1] : 0);
