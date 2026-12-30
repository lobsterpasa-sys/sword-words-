import { GUILDS, RANKS, guild } from '../game/guilds.js';
import { GUILDFOLK } from '../game/guildfolk.js';
import { CROWN, KINDS } from '../game/guildtasks.js';
import { ITEMS, coins, label, plural } from '../game/items.js';
import { make } from '../game/bag.js';
import { QUIZ, RIDDLES } from '../talk/answers11.js';
import { SCENES } from '../talk/answers10.js';
import { fill } from '../talk/say.js';
import { far, side } from '../talk/lore.js';
import { nameIn, low, cap } from '../core/ru.js';
import { RNG, hash01, hashStr } from '../core/rng.js';
import { like } from '../world/names.js';

// Гильдии авантюристов: вступление, карточка, доска, задания, очки, экзамен, рейтинг и личный соперник.
// Что стоит в зале и как это выглядит, знает тело игры (cpp/src/spots.cpp, guildview.cpp); что можно и что из этого выйдет — решается здесь.
// Все места заданий записаны в координатах столицы; телу они уходят в мировых: к мельнице и в деревню город не дотягивается.

const HOME = 10000, D1 = 1440, MONTH = 7, F = 0, E = 1, { hypot, floor, round, max, min, abs } = Math;
/** Очки до экзамена на следующий ранг; сколько дел держать в руках; сколько дней на дело. */
const NEED = [60, 250], HANDS = [2, 3], TERM = [2, 3];
const CLERK = { nail: 'yost', glove: 'kornelia', owl: 'lorenz' }, HEAD = { nail: 'greta', glove: 'albrecht', owl: 'matilda' }, RIVALS = { nail: ['felix', 'iva'], glove: ['tilda', 'iva'], owl: ['felix', 'tilda'] }, IX = { nail: 0, glove: 1, owl: 2 };
const FISHES = ['trout', 'perch', 'carp'], ROYAL = new Set(['king', 'queen', 'prince', 'princess']), NTH = ['Вопрос первый', 'Второй', 'Третий', 'Четвёртый', 'Последний'];
/** Сколько очков приносит авантюрист за удачный день. */
const PULL = { F: 7, E: 10, D: 13, C: 16, B: 18, A: 20, S: 22 };
const norm = (s) => String(s).toLowerCase().replace(/ё/g, 'е'), r1 = (v) => Math.round(v * 10) / 10;
const SAY = { join: / (?:вступ\S*|запиш\S*|записа\S*|примите|прими|принять|(?:стать|быть) авантюрист\S*|хочу к вам|можно к вам|в (?:вашу|твою) гильдию)(?= )/, turn: / (?:сдать|сдаю|сдам|готово|сделано|выполнен\S*|закончил\S*|справил\S*|отчет\S*)(?= )/, exam: / экзамен\S*(?= )/, card: / (?:карточк\S*|мо(?:й|его) ранг\S*|какой (?:у меня )?ранг|сколько (?:у меня )?очков|мои очки)(?= )/, leave: / (?:(?:уйти|выйти|покинуть|покидаю|ухожу) (?:из )?гильди\S*|хочу уйти|вычеркни\S*)(?= )/, tasks: / (?:задани\S*|работ[ауые]\S*|поручени\S*|доск\S*|заказ\S*)(?= )/, place: / (?:рейтинг\S*|как\S* мест\S*|кто (?:сейчас )?перв\S*|лучш\S* гильди\S*|на каком месте)(?= )/, left: / (?:что осталось|сколько осталось|что дальше|осталось|напомни\S*)(?= )/, yes: / (?:да|ага|угу|давай\S*|конечно|начн\S*|начина\S*|готов\S*|хочу|берусь|согласен|согласна|согласны|поехали|решил\S*|уверен\S*|точно|хорошо|ладно|идет)(?= )/, no: / (?:нет|не|неа|потом|позже|передумал\S*|стоп|хватит)(?= )/, hand: / (?:вот|держи\S*|принес\S*|отда\S*|возьми\S*|достав\S*|от гильдии|гильди\S*|вам)(?= )/, poll: / (?:опрос\S*|вопрос\S*|ратуш\S*|спросить)(?= )/ };

const WHERE = / (?:где|куда|пройти|дойти|попасть|найти|ищу|дорог[ауи])(?= )/;

// ---------- подручное для сборки заданий: люди, улицы, места ----------
class Bench {
  constructor(o, gid, r) { const n = o.g.places_.get(HOME); this.o = o; this.r = r; this.gid = gid; this.n = n; this.F = n.F; this.D = n.w.todo; this.hall = n.F.rooms[gid]; this.used = new Set(); this.folk = n.F.list.filter((p) => !p.own && p.age > 7 && p.home.k === 'in' && p.house && !p.fix && !ROYAL.has(p.job) && p.job !== 'guard'); }
  /** Кто-нибудь: по приметам f, живёт не ближе far к залу, не вместе с not, не дальше well от колодца; walk — кто поднимется в дорогу. */
  one(f, far_ = 0, not = null, well = 0, walk = false) { const L = this.folk.filter((p) => !this.used.has(p.i) && p !== not && (!not || p.home !== not.home) && (!f || f(p)) && (!far_ || this.dist(p) > far_) && (!well || this.wells(p)[0]?.d < well) && (!walk || (!p.night && p.age > 9))), p = L.length ? this.r.pick(L) : null; if (p) this.used.add(p.i); return p; }
  any(J) { const L = this.F.list.filter((p) => J.includes(p.job)); return L.length ? this.r.pick(L) : null; }
  give(p, o) { return { k: 'give', i: p.i, t: `Отнести: ${this.name(p)}, ${this.street(p)}`, ...o }; }
  door(p) { const b = p.home.o.by; return b ? [b[0], b[2], b[3], b[1]] : null; }
  name(p) { return [p.name, p.family].filter(Boolean).join(' '); }
  street(p) { const h = p.house; if (!h) return low(p.home.o?.title || 'замок'); return [low(h.title || 'дом'), h.street].filter(Boolean).join(', '); }
  dist(p) { return hypot(p.home.x - this.hall.x, p.home.z - this.hall.z); }
  wells(p) { return (this.n.w.wells || []).filter((q) => hypot(q[0], q[1]) < 152).map((q) => ({ q, d: hypot(q[0] - p.home.x, q[1] - p.home.z) })).sort((a, b) => a.d - b.d); }
  well(p) { return this.wells(p)[0]?.q || null; }
  sold(id) { return !!this.o.g.talk?.lore.seller(id); }
  say(p, t) { return fill(t, p.female, {}, false, false); }
  /** Точки цепочкой: следующая — ближайшая из тех, что не теснятся к прежним. */
  chain(L, n, gap) { const A = L.map((q) => (q.length > 3 ? [q[0], q[2], q[3], q[1]] : [q[0], q[2], 0, q[1]])), o = [this.r.pick(A)]; while (o.length < n) { const p = o[o.length - 1]; let b = null, bd = 1e9; for (const q of A) { const d = hypot(q[0] - p[0], q[1] - p[1]) * (0.8 + this.r.next() * 0.5); if (d < bd && o.every((k) => hypot(q[0] - k[0], q[1] - k[1]) >= gap)) { bd = d; b = q; } } if (!b) break; o.push(b); } return o; }
  names(L) { const P = this.n.city.plan, S = []; for (const [x, z] of L) { const n = hypot(x, z) < 24 ? 'Рыночная площадь' : P.streetAt(x, z, 7)?.name; if (n && !S.includes(n)) S.push(n); } return S.slice(0, 4).join(', '); }
  lamps(n, gap = 32) { const L = this.chain(this.D.lamps.filter((q) => hypot(q[0], q[2]) < 150), n, gap); L.st = this.names(L); return L; }
  nooks(n) { return this.chain(this.D.nooks, n, 24); }
  along(n) { const K = Object.keys(this.D.walks).filter((k) => this.D.walks[k].length > 6), k = this.r.pick(K), L = this.r.shuffle([...this.D.walks[k]]).slice(0, n).map((q) => [q[0], q[2], this.r.range(0, 6.28), q[1]]); L.st = k; return L; }
  yard(n) { const Q = this.D.grounds.filter((q) => q[1].length >= n); if (!Q.length) return null; const [t, L] = this.r.pick(Q); return { n: t, L: this.r.shuffle([...L]).slice(0, n).map((q) => [q[0], q[2], this.r.range(0, 6.28), q[1]]) }; }
  farm(n) { const Q = this.D.fields.filter((q) => q[2].length >= n); if (!Q.length) return null; const [i, type, L] = this.r.pick(Q), f = this.n.w.farms[i], pl = this.n.places.find((q) => q.key === (f.x > 0 ? 'farmE' : 'farmW')), p = this.F.list.filter((q) => q.trade === 'farmer' && q.age > 17).sort((a, b) => hypot(a.home.x - f.x, a.home.z - f.z) - hypot(b.home.x - f.x, b.home.z - f.z))[0]; return { n: pl?.name || 'Ферма', type, p, L: this.r.shuffle([...L]).slice(0, n).map((q) => [q[0], q[2], this.r.range(0, 6.28), q[1]]) }; }
  village() { const w = this.n.w, Q = this.D.near.map(([id, kind, name, X, Z]) => ({ id, kind, name, x: X, z: Z, d: hypot(X - w.ox, Z - w.oz) })).filter((q) => q.d < 1850 && ['village', 'hamlet', 'farm', 'inn'].includes(q.kind)); if (!Q.length) return null; const v = this.r.pick(Q); return { ...v, way: `${side(v.x - w.ox, v.z - w.oz)} от города, ${far(v.d)}` }; }
  sight(...K) { return this.D.sights.filter((q) => K.includes(q[0])).map(([k, name, x, y, z]) => ({ k, name, x, y, z })); }
  outside() { return this.r.pick(this.sight('farmE', 'farmW', 'lists', 'mill', 'dock')); }
  marks(n) { return this.r.shuffle(this.sight('ruin', 'chapel', 'stones', 'camp', 'lists', 'mill')).slice(0, n); }
  nobles(n) { return this.r.shuffle(this.F.list.filter((p) => !p.own && !p.child && p.home.k === 'in' && (['court', 'knight', 'mayor'].includes(p.job) || (p.rich > 0.82 && p.first !== false && p.house)))).slice(0, n); }
}

export class Guild {
  constructor(g) { this.g = g; this.reset(); }
  reset() {
    /* my — карточка: { g гильдия, r ранг, pts очки, day с какого дня, done дел } */ this.my = null; this.rep = { nail: 0, glove: 0, owl: 0 }; this.past = []; this.test = null; this.T = []; this.B = {}; this.last = []; this.n = 0; this.o = null;
    this.day = -1; this.mon = 0; this.sc = { nail: 0, glove: 0, owl: 0 }; this.place = ['glove', 'nail', 'owl']; this.was = { glove: 268, nail: 241, owl: 226 }; this.hist = []; this.adv = {}; this.rival = null; this.fail = {}; this.log = []; this.lure = null; this.newbie = 0;
    this.ask = null; this.load_ = null; this.water = 0; this.scene = null; this.sceneT = 4; this.used_ = []; this.sent = {}; this.slow = 0; this.visit = null; this.open_ = '';
  }

  // ---------- кто и где ----------
  /** Столица гильдий сейчас вокруг героя. */
  get here() { return this.g.at === HOME; }
  /** Гильдейский день начинается в пять утра. */
  get today() { return floor((this.g.clock.abs - 300) / D1); }
  get seed() { return this.g.geo.seedStr; }
  person(id) { const L = this.g.places_.get(HOME)?.F.list; return L ? L.find((p) => p.g === id) || null : null; }
  clerk(g) { return this.person(CLERK[g]); }
  left(g) { return this.past.some((q) => q.g === g); }
  is(g) { return this.my?.g === g; }
  /** Ранг человека гильдии: соперник растёт вместе с героем. */
  rankOf(p) { return this.rival?.k === p.g ? RANKS[this.rival.r] : p.own?.rank || p.rank; }
  name(g) { return `Гильдия «${guild(g).name}»`; }
  short(g) { return `«${guild(g).name}»`; }
  /** Стоит ли регистратор за стойкой; иначе — когда вернётся. */
  atDesk(g) { const p = this.clerk(g), m = this.g.clock.min; if (!p) return false; return this.here && p.room?.id === g && p.mode === 0 && p.act !== 'sleep' && ((m > 455 && m < 745) || (m > 788 && m < 1200)); }
  back(g) { const m = this.g.clock.min; void g; return m < 462 ? 'к восьми утра' : m < 792 ? 'к часу дня' : 'завтра к восьми утра'; }
  note(t) { this.log.unshift([this.g.clock.day, t]); if (this.log.length > 24) this.log.pop(); this.g.dirtySince += 3; }
  /** Раз в день: чужие успехи, свежие записки, соперник. */
  days() {
    const D = this.today; if (this.day < 0 || this.day > D) { this.day = D; this.mon = floor(D / MONTH); return; } while (this.day < D) {
      this.day++; const m = floor(this.day / MONTH); if (m !== this.mon) this.month(m); for (const id in GUILDFOLK) { const q = GUILDFOLK[id]; if (q.job !== 'adv') continue; const k = hash01(hashStr(id), this.day, 71); if (k < 0.22) continue; const v = this.rival?.k === id ? this.chase() : round((PULL[q.rank] || 8) * (0.55 + k * 0.95)); this.sc[q.guild] += v; const a = (this.adv[id] ||= [0, 0]); a[0] += v; a[1]++; } }
  }
  /** Соперник: сколько очков набрал за день. Отстал — старается, ушёл вперёд — расслабился. */
  chase() { const R = this.rival, gap = (this.my?.pts ?? 0) + (this.my?.r === E ? NEED[0] : 0) - R.p, v = round(max(3, min(26, 9 + hash01(hashStr(R.k), this.day, 72) * 8 + gap * 0.22))); R.p += v; if (R.r === F && R.p >= NEED[0] && (this.my?.r === E || hash01(this.day, 73) < 0.5)) { R.r = E; const p = this.person(R.k); if (p) { this.note(`${[p.name, p.family].join(' ')} — теперь ранг E`); R.news = 1; } } return v; }
  /** Месяц кончился: места, награды, заказы короны. */
  month(m) {
    const S = Object.entries(this.sc).sort((a, b) => b[1] - a[1]).map((q) => q[0]), old = this.place; this.was = { ...this.sc }; this.place = S; this.hist.unshift([this.mon, S, this.sc]); this.hist.length = min(this.hist.length, 8); this.mon = m; this.sc = { nail: 0, glove: 0, owl: 0 }; for (const id in this.adv) this.adv[id] = [0, 0];
    const my = this.my, k = my ? S.indexOf(my.g) : -1; this.news = { S, up: my ? old.indexOf(my.g) - k : 0, t: 0 }; this.note(`Итоги месяца: ${S.map((g, i) => `${i + 1}. ${this.short(g)}`).join(', ')}`);
    if (my && this.mine_) { const a = [60, 25, 10][k]; this.g.bag.gain(a); this.bonus = a; } this.mine_ = 0;
  }

  // ---------- доска ----------
  /** Записки на сегодня: разные и не те, что вчера. */
  board(g) {
    const D = this.today, b = this.B[g]; if (b && b.day === D) return b; const n = this.g.places_.get(HOME); if (!n?.w.todo) return b || { day: D, L: [], k: [] };
    const r = new RNG(`доска${g}${D}${this.seed}`), c = new Bench(this, g, r), no = new Set([...(b?.k || []), ...(this.is(g) ? this.last : [])]), L = [], K = [], add = (P, rank, crown) => { for (let i = 0; i < 24; i++) { const W = Object.entries(P).filter(([k, q]) => q.r === rank && !K.includes(k) && (!no.has(k) || i > 14)); if (!W.length) return; const k = r.weighted(W.map(([k, q]) => [k, q.w])), t = P[k].make(c); if (!t) continue; K.push(k); L.push({ id: `${D}${g[0]}${L.length}`, k, g, r: rank, day: D, ...t, t: t.t[IX[g]], pay: round(t.pay * (this.place[0] === g ? 1.2 : 1)), ...(crown ? { crown: 1 } : {}) }); return; } };
    for (let i = 0; i < 4; i++) add(KINDS, F); for (let i = 0; i < 3; i++) add(KINDS, E); if (this.place[0] === g && D % 2 === 0) add(CROWN, E, true);
    /* кто опередит героя: свои забирают записки в течение дня, но две лёгкие и одна потруднее всегда дождутся */ const A = n.F.list.filter((p) => p.guild === g && p.job === 'adv' && p.g !== this.rival?.k); let f = 0, e = 0; for (const q of L) { if (q.crown || (q.r === F ? ++f <= 2 : ++e <= 1) || !r.chance(0.72) || !A.length) continue; const p = r.pick(A); q.by = p.g; q.at = D * D1 + 300 + r.int(190, 660); }
    /* заказы ратуши висят во всех трёх залах: их может снять и соперник */ if (this.rival && this.is(g)) { const X = L.filter((q) => !q.by && ['notices', 'oil', 'litter', 'night', 'poll', 'map'].includes(q.k)); if (X.length && r.chance(0.6)) { const q = r.pick(X); q.by = this.rival.k; q.at = D * D1 + 300 + r.int(300, 760); q.x = 1; } }
    return this.B[g] = { day: D, L, k: K };
  }
  state(q) { return this.T.some((t) => t.id === q.id) ? 'mine' : q.done ? 'done' : q.by && this.g.clock.abs >= q.at ? 'gone' : 'free'; }
  /** Можно ли взять; если нет — почему. */
  why(q) { const m = this.my; if (!m || m.g !== q.g) return 'Задания дают только своим'; if (q.r > m.r + 1) return 'Ранг ещё мал'; const s = this.state(q); if (s === 'gone') return 'Уже взято'; if (s !== 'free') return ''; if (this.T.length >= HANDS[m.r]) return `В руках уже ${this.T.length} ${plural(this.T.length, 'дело', 'дела', 'дел')}`; return ''; }
  take(id) {
    const g = this.g, q = this.my && this.board(this.my.g).L.find((x) => x.id === id); if (!q) return ''; const no = this.why(q); if (no) { g.ui.toast(no, 'bad'); return no; } const t = JSON.parse(JSON.stringify(q)); delete t.by; delete t.at; t.took = g.clock.day; t.till = g.clock.abs + TERM[t.r] * D1; if (t.item) { const { n = 1, back, ...o } = t.item, s = make(o.id, n, { ...(o.t ? { t: o.t } : {}), ...(o.b ? { b: o.b } : {}) }); if (!g.bag.room(s)) { g.ui.toast('В рюкзаке нет места для вещей к заданию', 'bad'); return 'нет места'; } g.give(s); void back; }
    this.T.push(t); this.track = t.id; this.last = [t.k, ...this.last.filter((k) => k !== t.k)].slice(0, 2); g.audio.ui('page'); g.ui.toast(`Задание взято: ${t.t}`, 'good', 5); this.note(`Взято: ${t.t}`); this.sync(true); g.save(); return '';
  }
  /** Для проверок (tools/probe.js): взять дело нужного вида. */
  force(k) { const g = this.my.g, b = this.board(g), P = KINDS[k] || CROWN[k]; for (let i = 0; i < 40; i++) { const t = P.make(new Bench(this, g, new RNG(`проба${k}${i}${this.today}`))); if (!t) continue; const q = { id: `x${this.today}${b.L.length}`, k, g, r: P.r ?? E, day: this.today, ...t, t: t.t[IX[g]] }; b.L.push(q); this.take(q.id); return this.T.find((x) => x.id === q.id) || null; } return null; }
  /** Отказаться от дела: выданное вернуть, репутация немного упадёт. */
  quit(id, late) { const g = this.g, i = this.T.findIndex((t) => t.id === id); if (i < 0) return; const t = this.T[i]; this.T.splice(i, 1); this.giveBack(t); this.drop_(t); this.rep[t.g] = (this.rep[t.g] || 0) - 2; if (this.my) this.my.pts = max(0, this.my.pts - (late ? 4 : 2)); this.note(`${late ? 'Срок вышел' : 'Отказ'}: ${t.t}`); if (late) g.ui.toast(`Срок вышел: ${t.t}`, 'bad', 6); const q = this.B[t.g]?.L.find((x) => x.id === id); if (q) q.done = 1; this.sync(true); g.save(); }
  giveBack(t) { const b = this.g.bag; if (!t.item) return; const n = t.item.n || 1; if (t.item.id === 'letter' || t.item.id === 'parcel') { for (let i = 0; i < b.slots.length; i++) { const s = b.slots[i]; if (s?.id === t.item.id && s.t === t.item.t) { b.slots[i] = null; b.touch(); } } } else if (t.item.back) b.drop(t.item.id, n); }
  /** Герой нёс что-то для этого дела — положить. */
  drop_(t) { if (this.load_?.of === t.id) this.carry(null); for (const s of t.S) if (s.k === 'lead' && s.on) { const p = this.here && this.g.people.list[s.i]; if (p?.ask) this.g.deeds.free(p); } }

  // ---------- шаги ----------
  count(id) { const b = this.g.bag; return id === 'fish*' ? FISHES.reduce((a, k) => a + b.count(k, true), 0) : b.count(id, true); }
  has(s) { return this.count(s.id) >= s.n && (!s.id2 || this.count(s.id2) >= s.n2); }
  spend(s) { const b = this.g.bag; let n = s.n || 1; if (s.t0) { const i = b.slots.findIndex((q) => q?.id === s.id && q.t === s.t0); if (i >= 0) { b.takeAt(i, 1); return; } } if (s.id === 'fish*') { for (const k of FISHES) { const m = min(n, b.count(k, true)); if (m) b.drop(k, m, true); n -= m; } } else b.drop(s.id, n, true); if (s.id2) b.drop(s.id2, s.n2, true); }
  /** Нынешний шаг дела; null — всё сделано. Раздобытое считается, пока оно в рюкзаке. */
  step(t) { let a = 0; t.S.forEach((s, i) => { if (s.ok) a = i + 1; }); for (let i = a; i < t.S.length; i++) { const s = t.S[i]; if (s.k === 'have' && this.has(s)) continue; return s; } return null; }
  ready(t) { return !this.step(t); }
  /** Шаг выполнен. */
  ok(t, s) { s.ok = 1; const g = this.g, n = this.step(t); g.audio.ui(n ? 'item' : 'good', 0.8); if (!n) g.ui.toast(`Готово: ${t.t}${/[!?.…]$/.test(t.t) ? '' : '.'} Доложите в гильдии`, 'good', 6); g.dirtySince += 5; this.sync(true); }
  /** Строка для экрана: что делать сейчас. */
  line(t) {
    const s = this.step(t); if (!s) return `Доложить в гильдии: ${this.short(t.g)}`; switch (s.k) {
      case 'have': return s.id2 ? `${s.t}: ${low(ITEMS[s.id].n)} ${min(s.n, this.count(s.id))}/${s.n}, ${low(ITEMS[s.id2].n)} ${min(s.n2, this.count(s.id2))}/${s.n2}` : `${s.t} ${min(s.n, this.count(s.id))}/${s.n}`;
      case 'spots': return s.L.length > 1 ? `${s.t} ${(s.done || []).length}/${s.L.length}${s.when === 'night' && !this.dark() ? ' (с 22 до 4 часов)' : ''}` : s.t; case 'water': return this.load_?.of === t.id ? `Ведро полно: отнести к двери, не бежать (${s.q || 0}/${s.n})` : `${s.t} ${s.q || 0}/${s.n}: набрать ведро у колодца`; case 'poll': return `${s.t} ${(s.done || []).length}/${s.n}`; case 'round': return `${s.t} ${(s.done || []).length}/${s.L.length}`; case 'lead': return s.on ? `Проводить до места: ${s.to}` : s.t; case 'cat': return this.load_?.k === 'cat' ? `${s.n} на руках: отнести домой` : s.t; default: return s.t; }
  }
  dark() { const m = this.g.clock.min; return m >= 1320 || m < 240; }
  /** Что задание просит от этого человека: [дело, шаг, что сказать]. */
  want(p) {
    const L = []; if (!p) return L; for (const t of this.T) { const s = this.step(t); if (!s) continue; const adult = !p.child && p.age > 15; if (s.k === 'far') { if (this.g.at === s.at && adult && this.count(s.id)) L.push([t, s, s.chip]); continue; } if (!this.here) continue; if (s.k === 'give' && s.i === p.i && (s.cat ? this.load_?.k === 'cat' : this.has(s))) L.push([t, s, s.chip]); else if (s.k === 'lead' && s.i === p.i && !s.on) L.push([t, s, s.chip]); else if (s.k === 'round' && s.L.includes(p.i) && !(s.done || []).includes(p.i)) L.push([t, s, s.chip]); else if (s.k === 'poll' && adult && !p.own && !(s.done || []).includes(p.i)) L.push([t, s, `Ратуша спрашивает: ${low(s.q)}`]); }
    return L;
  }
  /** Сделать шаг в разговоре; ответ жителя. */
  hand(t, c, T, s) {
    const g = this.g, p = c.p, say = (x) => t.put(c, x, {}); switch (s.k) {
      case 'give': if (s.cat) this.carry(null); else this.spend(s); g.minds.add(p, 8); this.ok(T, s); t.act('body', { k: 'joy' }); return say(t.r.pick(s.thx)); case 'far': this.spend({ id: s.id, n: 1, t0: T.item?.t }); g.minds.add(p, 10); this.ok(T, s); t.act('body', { k: 'joy' }); return say(t.r.pick(s.thx));
      case 'round': (s.done ||= []).push(p.i); this.spend({ id: s.id, n: 1, t0: T.item?.t }); g.minds.add(p, 5); if (s.done.length >= s.L.length) this.ok(T, s); else { g.audio.ui('page'); this.sync(true); } return say(t.r.pick(s.thx));
      case 'poll': { (s.done ||= []).push(p.i); const left = s.A.filter((x) => !(s.said ||= []).includes(x)), x = t.r.pick(left.length ? left : s.A); s.said.push(x); if (s.done.length >= s.n) this.ok(T, s); else { g.audio.ui('page'); this.sync(true); } return say(x); }
      case 'lead': s.on = 1; g.deeds.set(p, 'follow', { until: g.clock.abs + 420, paid: 1 }); this.sync(true); return say(t.r.pick(s.go)); default: return ''; }
  }

  // ---------- вступление и экзамен ----------
  /** Начать испытание. */
  start(g, k = 'join') {
    const r = new RNG(`испытание${g}${k}${this.today}${this.fail[g] || 0}`); this.ask = null; if (g === 'nail') this.test = k === 'join' ? { k, g, n: 0 } : { k, g, n: 0, T: 150 }; else if (g === 'glove') { const L = QUIZ.map((q, i) => i).filter((i) => !!QUIZ[i].e === (k === 'exam')); this.test = { k, g, n: 0, ok: 0, L: r.shuffle(L).slice(0, 5) }; } else this.test = k === 'join' ? { k, g, f: [] } : { k, g, f: [], L: r.shuffle(Object.keys(RIDDLES)).slice(0, 3), night: this.today };
    this.sync(true); this.g.dirtySince += 5; return this.test;
  }
  leftWords() { const t = this.test; if (!t) return ''; if (t.g === 'nail') return t.k === 'exam' ? `бочонков: ${4 - t.n}` : t.n < 3 ? `поленьев: ${3 - t.n}, и гвоздь` : 'вбить гвоздь в столб'; if (t.g === 'glove') return `вопросов: ${5 - t.n}`; return t.k === 'exam' ? `мест: ${3 - t.f.length}` : `сов: ${3 - t.f.length}`; }
  /** Испытание пройдено. */
  pass() {
    const t = this.test, g = this.g; this.test = null; this.carry(null); if (!t) return; if (t.k === 'exam') { this.my.r = E; this.my.pts -= NEED[0]; g.audio.ui('good'); g.ui.banner('Ранг E', `${this.name(t.g)}. Очки сверх нормы сохранены`, 6); this.note('Экзамен сдан: ранг E'); this.up = 1; if (this.rival) this.rival.say = 'r_rank'; } else this.enroll(t.g);
    this.sync(true); g.save();
  }
  /** Записать в книгу: новая карточка. Старая гильдия это запомнит. */
  enroll(k) {
    const g = this.g, old = this.my, was = this.past.find((q) => q.g === k), r = max(old?.r || 0, was?.r || 0); if (old) { this.past = this.past.filter((q) => q.g !== old.g); this.past.push({ g: old.g, r: old.r, day: g.clock.day }); this.rep[old.g] -= 20; for (const t of [...this.T]) this.quit(t.id); this.hurt(old.g); } this.past = this.past.filter((q) => q.g !== k);
    this.my = { g: k, r, pts: old ? floor(old.pts / 2) : 0, day: g.clock.day, done: 0 }; this.newbie = g.clock.day; this.rep[k] = max(this.rep[k], 0) + 2; g.audio.ui('good'); g.ui.banner(`Ранг ${RANKS[r]}`, this.name(k), 6); this.note(`Вступление: ${this.short(k)}, ранг ${RANKS[r]}`); delete this.B[k];
    if (!this.rival || GUILDFOLK[this.rival.k].guild === k) { const L = RIVALS[k], id = L[floor(hash01(hashStr(g.name || 'герой'), hashStr(k), 74) * L.length)]; this.rival = { k: id, r, p: r ? NEED[0] + this.my.pts : 0, met: 0, day: -1 }; } this.showCard = 3.5;
  }
  /** Люди старой гильдии помнят, что герой ушёл. */
  hurt(g) { const n = this.g.places_.get(HOME); if (!n) return; for (const p of n.F.list) if (p.guild === g) n.minds.add(p, p.job === 'gmaster' ? -10 : -6); }
  resign() { const m = this.my, g = this.g; if (!m) return; for (const t of [...this.T]) this.quit(t.id); this.past = this.past.filter((q) => q.g !== m.g); this.past.push({ g: m.g, r: m.r, day: g.clock.day, pts: m.pts }); this.rep[m.g] -= 20; this.hurt(m.g); this.my = null; this.test = null; this.note(`Уход: ${this.short(m.g)}`); g.ui.toast(`Вы больше не состоите в гильдии ${this.short(m.g)}`, '', 6); this.sync(true); g.save(); }
  /** Сдать сделанное: плата, очки, доброе имя. Возвращает слова о том, что вышло. */
  submit(id) {
    const g = this.g, L = this.T.filter((t) => (id ? t.id === id : true) && this.ready(t)); if (!L.length) return null; let pay = 0, pts = 0; for (const t of L) { this.T.splice(this.T.indexOf(t), 1); this.giveBack(t); pay += t.pay; pts += t.pts; this.rep[t.g] += t.crown ? 4 : t.r + 1; const q = this.B[t.g]?.L.find((x) => x.id === t.id); if (q) q.done = 1; this.note(`Сделано: ${t.t} (+${t.pts})`); }
    const m = this.my, was = m.pts; g.bag.gain(pay); m.pts += pts; m.done += L.length; this.sc[m.g] += pts; this.mine_ = (this.mine_ || 0) + pts; g.stats.guild = (g.stats.guild || 0) + L.length; g.audio.ui('coin'); if (m.r === F && was < NEED[0] && m.pts >= NEED[0]) g.ui.toast('Очков хватает для экзамена на ранг E', 'good', 7); this.sync(true); g.save(); return { t: L.map((t) => t.t).join('», «'), pay, pts, n: L.length };
  }
  canExam() { const m = this.my; return !!m && m.r === F && m.pts >= NEED[0] && !this.test; }

  // ---------- руки: что герой несёт ----------
  carry(k, of) { this.load_ = k ? { k, of } : null; this.water = k === 'bucket' ? 1 : 0; this.g.out.push(['carry', k || '']); }

  /** Герой сам поставил ношу. */
  unload() { const H = this.load_; if (!H) return; if (H.k === 'cat') this.catLost(H.of); this.carry(null); this.g.audio.ui('item', 0.6); this.g.ui.toast({ cat: 'Кот спрыгнул с рук и был таков', bucket: 'Ведро поставлено, вода вылита', keg: 'Бочонок возвращён на телегу', log: 'Полено возвращено в поленницу' }[H.k] || 'Ноша поставлена'); this.sync(true); }

  // ---------- что видит тело игры: дела на местах, стрелки, строки заданий ----------
  /** Места, где можно действовать руками. [номер, x, y или null, z, поворот, вид, подпись, движение, секунд, знаки: 1 можно, 2 видно только вблизи, 4 уже сделано] */
  spots() {
    const o = this.o, L = [], cm = (v) => Math.round(v * 100) / 100; if (!o) return L; const add = (id, [x, z, ry, y], look, lab, a, sec, f) => L.push([id, cm(x + o[0]), y === undefined ? null : y, cm(z + o[1]), cm(ry || 0), look, lab, a, sec, f]), M = this.M?.nail, q = this.test, at = (k) => [M[k][0], M[k][2], M[k][3], M[k][1]];
    if (q?.g === 'nail' && M && this.here) { const h = this.load_?.of === 'test'; if (q.k === 'join') { if (q.n < 3) add(h ? 'test:hearth' : 'test:pile', at(h ? 'hearth' : 'pile'), '', h ? 'Подложить полено в очаг' : 'Взять полено', 'low', 0.9, 1); else add('test:post', at('post'), '', 'Вбить свой гвоздь', 'hammer', 3.2, 1); } else add(h ? 'test:kitchen' : 'test:cart', at(h ? 'kitchen' : 'cart'), '', h ? 'Отдать бочонок Отто' : 'Взять бочонок', h ? 'put' : 'low', 0.8, 1); }
    for (const t of this.T) { const now = this.step(t); t.S.forEach((s, i) => { const id = (j) => `${t.id}:${i}:${j}`, [a0, a1] = LOOK[s.p] || ['', '']; if (s.k === 'spots') { if (s.ok || s === now) s.L.forEach((q, j) => { const d = s.ok || (s.done || []).includes(j); if (d ? a1 : true) add(id(j), q, d ? a1 : a0, d ? '' : s.when === 'night' && !this.dark() ? 'Приходить с 22 до 4 часов' : s.lab, s.a, s.sec, d ? 4 : (s.when === 'night' && !this.dark() ? 0 : 1) | (s.hide ? 2 : 0)); }); }
      else if (s.k === 'put') { if (s.ok || s === now || (t.S[i - 1] === now && now.k === 'have')) { const h = this.has(s); if (s.ok) add(id(0), [s.x, s.z, s.ry, s.y], 'pile', '', '', 0, 4); else if (h) add(id(0), [s.x, s.z, s.ry, s.y], '', s.lab, s.a, s.sec, 1); } } else if (s.k === 'water') { if (s === now) { const f = this.load_?.of === t.id; add(id('tub'), s.d, `tub${s.q || 0}`, f ? 'Вылить воду в кадку' : '', 'put', 1.6, f ? 1 : 4); if (!f) add(id('well'), [s.w[0], s.w[1], s.w[2] || 0], '', 'Набрать ведро воды', 'crank', 2.8, 1); } else if (s.ok) add(id('tub'), s.d, 'tub3', '', '', 0, 4); } else if (s.k === 'cat' && s === now && this.load_?.k !== 'cat') L.cat = [t.id, s]; }); }
    return L;
  }
  /** Куда идти сейчас: [x, z, подпись] в мировых координатах. */
  goals() {
    const o = this.o, L = []; if (!o) return L; const P = this.g.player, me = this.here ? [P.x + o[0], P.z + o[1]] : [P.x, P.z], add = (x, z, n) => L.push([round((x + o[0]) / 2) * 2, round((z + o[1]) / 2) * 2, n]), man = (i, n) => { const F = this.g.places_.get(HOME)?.F, p = F?.list[i]; if (!p) return; const live = this.here && p.mode !== undefined && (p.x || p.z); add(live ? p.x : p.home.x, live ? p.z : p.home.z, n || p.name); }, near = (A) => A.sort((a, b) => hypot(a[0] + o[0] - me[0], a[1] + o[1] - me[1]) - hypot(b[0] + o[0] - me[0], b[1] + o[1] - me[1]))[0];
    if (this.test?.g === 'nail' && this.M?.nail) { const M = this.M.nail, h = this.load_?.of === 'test', k = this.test.k === 'exam' ? (h ? 'kitchen' : 'cart') : this.test.n > 2 ? 'post' : h ? 'hearth' : 'pile'; L.push([r1(M[k][0] + o[0]), r1(M[k][2] + o[1]), { pile: 'Поленница', hearth: 'Очаг', post: 'Гвоздевой столб', cart: 'Телега', kitchen: 'Кухня' }[k]]); }
    for (const t of this.T) { const s = this.step(t); if (!s) { const h = this.hall(t.g); if (h) add(h[0], h[1], guild(t.g).name); continue; } switch (s.k) {
      case 'give': man(s.i); break; case 'lead': if (s.on) add(s.x, s.z, s.to); else man(s.i); break; case 'put': add(s.x, s.z, 'Поленница у двери'); break; case 'far': L.push([s.X, s.Z, s.name]); break; case 'water': { const f = this.load_?.of === t.id; add(f ? s.d[0] : s.w[0], f ? s.d[1] : s.w[1], f ? 'Кадка у двери' : 'Колодец'); break; }
      case 'spots': { if (s.hide) { add(s.L[0][0] + (s.dx ??= round(hash01(hashStr(t.id), 1) * 16 - 8)), s.L[0][1] + (s.dz ??= round(hash01(hashStr(t.id), 2) * 16 - 8)), 'Искать где-то здесь'); break; } const A = s.L.map((q, j) => [q[0], q[1], j]).filter((q) => !(s.done || []).includes(q[2])), q = near(A); if (q) add(q[0], q[1], s.names?.[q[2]] || s.lab); break; }
      case 'round': { const F = this.g.places_.get(HOME)?.F, A = s.L.filter((i) => !(s.done || []).includes(i)).map((i) => F && [F.list[i].x || F.list[i].home.x, F.list[i].z || F.list[i].home.z, i]).filter(Boolean), q = near(A); if (q) man(q[2]); break; } case 'cat': { const q = s.L[s.at || 0]; if (this.load_?.k !== 'cat') add(q[0] + (s.dx ??= round(hash01(hashStr(t.id), 1) * 18 - 9)), q[1] + (s.dz ??= round(hash01(hashStr(t.id), 2) * 18 - 9)), `${s.n} где-то здесь`); break; } default: } }
    return L;
  }
  /** Дверь зала. */
  hall(g) { const h = this.halls?.[g]; if (h) return h; const n = this.g.places_.get(HOME); if (!n) return null; this.halls = {}; for (const q of GUILDS) { const r = n.F.rooms[q.id]; if (r) this.halls[q.id] = [r1(r.x), r1(r.z)]; } return this.halls[g]; }
  tracks() { const L = [], q = this.test; if (q) L.push([q.k === 'exam' ? 'Экзамен на ранг E' : `Испытание: ${this.short(q.g)}`, q.g === 'owl' && q.k === 'exam' ? `Ночные места: ${q.f.length}/3. ${q.L.filter((k) => !q.f.includes(k)).map((k) => RIDDLES[k])[0] || ''}` : `Осталось: ${this.leftWords()}`, 0, 'test', q.T ? round(q.T) : 0]); for (const t of this.T) { const s = this.step(t), h = t.till - this.g.clock.abs; L.push([t.t, this.line(t), s ? 0 : 1, t.id, 0, h < 600 && s ? `осталось ${max(1, floor(h / 60))} ч` : '']); } return L; }
  /** Отослать то, что изменилось. */
  sync(now) {
    const out = (k, v) => { const s = JSON.stringify(v); if (this.sent[k] === s) return; this.sent[k] = s; this.g.out.push([k, v]); }; if (now) this.slow = 0; const L = this.spots(), cat = L.cat; delete L.cat; for (const q of this.g.forage?.spots() || []) L.push(q); out('spots', L); out('track', this.tracks()); if (now || (this.slow -= 1) <= 0) { this.slow = 12; out('goals', this.goals()); }
    /* кот на месте, пока он не на руках */ const q = cat && this.o ? cat[1].L[cat[1].at || 0] : null; out('cat', q ? [cat[0], r1(q[0] + this.o[0]), q[3], r1(q[1] + this.o[1]), q[2] || 0, cat[1].c, cat[1].n] : null);
  }

  // ---------- тело сообщает ----------
  /** Дело на месте сделано. */
  spot(id) {
    const g = this.g, [a, b, c] = id.split(':'); if (a === 'test') { const q = this.test; if (!q) return; if (b === 'pile') this.carry('log', 'test'); else if (b === 'cart') this.carry('keg', 'test'); else if (b === 'hearth' || b === 'kitchen') { this.carry(null); q.n++; g.audio.ui(b === 'hearth' ? 'item' : 'coin', 0.8); if (q.k === 'exam' && q.n >= 4) this.pass(); else g.ui.toast(q.k === 'exam' ? `Бочонков на кухне: ${q.n} из 4` : q.n < 3 ? `Поленьев в очаге: ${q.n} из 3` : 'Очаг разгорелся. Теперь гвоздь: столб посреди зала', 'good'); } else if (b === 'post') this.pass(); this.sync(true); return; }
    const t = this.T.find((x) => x.id === a), s = t?.S[+b]; if (!s || s.ok) return; if (s.k === 'put') { if (!this.has(s)) return; this.spend(s); g.audio.ui('item'); this.ok(t, s); } else if (s.k === 'water') { if (c === 'well') { this.carry('bucket', t.id); g.audio.ui('item'); } else if (this.load_?.of === t.id) { const k = this.water; this.carry(null); if (k > 0.4) { s.q = (s.q || 0) + 1; if (s.q >= s.n) this.ok(t, s); else g.ui.toast(`Вёдер в кадке: ${s.q} из ${s.n}`, 'good'); } } this.sync(true); }
    else if (s.k === 'spots') { const j = +c, D = (s.done ||= []); if (D.includes(j) || (s.when === 'night' && !this.dark())) return; D.push(j); if (s.got) { const q = make(s.got.id, s.got.n || 1); g.give(q); g.audio.ui('good', 0.7); g.ui.toast(`Найдено: ${label(q)}`, 'good'); } else g.audio.ui('item', 0.7); if (D.length >= s.L.length) this.ok(t, s); else { this.sync(true); if (D.length === 1) this.meetThere(t, s); } }
  }
  /** Кот: flee — удрал к следующему закутку, got — на руках. */
  cat(e) { const g = this.g, t = this.T.find((x) => this.step(x)?.k === 'cat'), s = t && this.step(t); if (!s) return; if (e === 'flee') { s.at = ((s.at || 0) + 1) % s.L.length; delete s.dx; delete s.dz; g.ui.toast(`${s.n} удирает! Подкрадывайтесь пригнувшись или угостите молоком, рыбой`, '', 5); this.sync(true); } else if (e === 'got') { this.carry('cat', t.id); s.ok = 1; g.audio.ui('good', 0.8); g.ui.toast(`${s.n} на руках. Теперь домой`, 'good', 5); this.sync(true); } else if (e === 'food') { for (const id of ['milk', ...FISHES, 'dryfish', 'cheese', 'sausage']) if (g.bag.count(id)) { g.bag.drop(id, 1); g.ui.toast(`Угощение: ${low(ITEMS[id].n)}`); return true; } } return false; }
  /** Есть ли чем приманить. */
  lureCat() { const b = this.g.bag; return ['milk', ...FISHES, 'dryfish', 'cheese', 'sausage'].some((k) => b.count(k)); }

  // ---------- каждую долю секунды ----------
  tick(dt) {
    const g = this.g, P = g.player; if (this.here && (!this.o || !this.M)) { const w = g.now.w; this.o = [w.ox, w.oz]; this.M = w.todo?.marks || {}; this.hall('nail'); } this.days(); const q = this.test, H = this.load_, v = P.body.speed;
    if (H?.k === 'bucket' && v > 3.4) { const w = this.water; this.water -= dt * 0.24 * (v / 5); if (w > 0.75 && this.water <= 0.75) g.ui.toast('Вода плещется через край: лучше шагом', '', 3); if (this.water <= 0.12) { this.carry(null); g.audio.ui('item', 0.5); g.ui.toast('Ведро пустое: всё расплескалось. Снова к колодцу', 'bad'); this.sync(true); } } if (H && P.body.swim) { if (H.k === 'cat') this.catLost(H.of); this.carry(null); this.sync(true); }
    if (q?.T) { if (!this.here) q.T = 0; else q.T -= dt; if (q.T <= 0) { this.test = null; this.carry(null); g.audio.ui('alarm', 0.5); const p = this.clerk(q.g); if (p?.vis && p.d < 20) g.say(p, this.lines(p, 'g_exam_fail'), 6); else g.ui.toast('Песок кончился. Экзамен можно пересдать', 'bad', 6); this.sync(true); } }
    if (q?.g === 'owl' && q.k === 'exam') this.stroll(q, dt); for (const t of this.T) { const s = this.step(t); if (s?.k === 'lead' && s.on && this.here) this.escort(t, s); }
    if (this.showCard > 0 && (this.showCard -= dt) <= 0 && !g.ui.screen && !g.busy) g.out.push(['gwin', this.vm('desk', this.my?.g)]); if (this.news && !(g.clock.skip > 0)) this.tell(dt); if (!(g.clock.skip > 0)) { this.scenes(dt); this.watch(dt); } if ((this.t_ = (this.t_ || 0) + dt) > 0.5) { this.t_ = 0; this.sync(); }
  }
  /** Каждый час: не вышел ли срок. */
  hour() { const T = this.g.clock.abs; for (const t of [...this.T]) if (T > t.till && !this.ready(t)) { const s = this.step(t); if (s.k === 'lead' && s.on) continue; if (this.load_?.of === t.id) this.carry(null); this.quit(t.id, true); } const q = this.test; if (q?.g === 'owl' && q.k === 'exam' && this.today > q.night && this.g.clock.min >= 300) { this.test = null; this.fail.owl = this.today; this.g.ui.toast('Рассвело. Ночной экзамен можно повторить следующей ночью', 'bad', 6); this.sync(true); } }
  catLost(id) { const t = this.T.find((x) => x.id === id), s = t?.S.find((x) => x.k === 'cat'); if (s) { s.ok = 0; s.at = ((s.at || 0) + 1) % s.L.length; } }
  /** Ночной экзамен «Совы»: прийти и постоять. */
  stroll(q, dt) { if (!this.here) return; const m = this.g.clock.min, P = this.g.player; if (!(m >= 1260 || m < 300)) return; const k = q.L.find((x) => { if (q.f.includes(x)) return false; const p = this.g.places.find((y) => y.key === x); return p && hypot(p.x - P.x, p.z - P.z) < max(9, (p.r || 10) * 0.85); }); if (!k || P.body.speed > 1) { q.s = 0; return; } if ((q.s = (q.s || 0) + dt) < 2.5) return; q.s = 0; q.f.push(k); this.g.audio.ui('good'); if (q.f.length >= 3) this.pass(); else { this.g.ui.toast(`Место отгадано: ${q.f.length} из 3`, 'good', 5); this.sync(true); } }
  /** Спутник по заданию: дошли или разошлись. */
  escort(t, s) { const g = this.g, p = g.people.list[s.i]; if (p.ask?.k !== 'follow') { s.on = 0; g.ui.toast(`${p.name}: вы разошлись. Найдите и позовите снова`, 'bad', 6); this.sync(true); return; } if (hypot(p.x - s.x, p.z - s.z) < s.r && hypot(g.player.x - s.x, g.player.z - s.z) < s.r + 4) { const c = g.talk.ctx(p), x = g.talk.put(c, g.talk.r.pick(s.thx), {}); g.say(p, x, 6); g.minds.add(p, 9); g.deeds.set(p, 'stay', { until: g.clock.abs + 22, brief: 1 }); this.ok(t, s); } }
  /** Новость об итогах месяца: коротко, где бы герой ни был. */
  tell(dt) { const N = this.news, g = this.g; if ((N.t += dt) < 2) return; this.news = null; const i = this.my ? N.S.indexOf(this.my.g) : 0; g.ui.banner('Итоги месяца', N.S.map((x, j) => `${j + 1}. ${guild(x).name}`).join('   '), 7); if (this.my) g.ui.toast(`${this.short(this.my.g)}: место ${i + 1}${N.up > 0 ? ', выше прежнего' : N.up < 0 ? ', ниже прежнего' : ''}${this.bonus ? `. Премия: ${coins(this.bonus)}` : ''}${i === 0 ? '. Впереди заказы короны' : ''}`, i ? '' : 'good', 8); this.bonus = 0; this.placeSaid = 0; }
  /** Чужие руки у доски: видно, если герой в зале. */
  watch(dt) { if ((this.w_ = (this.w_ || 0) + dt) < 1) return; this.w_ = 0; const g = this.g, id = this.here && g.city.rooms.cur?.id, b = id && this.B[id]; if (!b || b.day !== this.today) return; const T = g.clock.abs; for (const q of b.L) if (q.by && !q.seen && T >= q.at) { q.seen = 1; if (T - q.at < 4 && this.state(q) === 'gone') { const p = this.person(q.by); if (p) { g.ui.toast(`С доски снято: «${q.t}». ${q.x ? 'Опередил соперник' : 'Дело забирает'}: ${p.name} ${p.family}`, '', 5); g.audio.ui('page', 0.5); } } } }
  /** Соперник приходит туда же. */
  meetThere(t, s) { const R = this.rival, p = R && this.here ? this.person(R.k) : null; if (!p || p.ask || p.act === 'sleep' || R.here === this.today || s.when === 'night' || s.hide || p.d > 1e8 || hash01(hashStr(t.id), 75) > 0.55) return; const P = this.g.player, D = s.done || [], j = s.L.map((q, i) => i).filter((i) => !D.includes(i)).sort((a, b) => hypot(s.L[a][0] - P.x, s.L[a][1] - P.z) - hypot(s.L[b][0] - P.x, s.L[b][1] - P.z))[0]; if (j === undefined || hypot(p.x - P.x, p.z - P.z) > 260) return; R.here = this.today; R.say = 'r_here'; R.go = [t.id, j]; const q = s.L[j]; this.g.deeds.set(p, 'lead', { x: q[0] + 0.9, z: q[1] + 0.9, name: '', solo: 1 }); }

  // ---------- сценки в зале ----------
  lines(p, id, v) { const t = this.g.talk; return t.pick(t.ctx(p), id, v || this.vars(p), { noq: true }); }
  scenes(dt) {
    const g = this.g, S = this.scene; if (S) { if ((S.t -= dt) > 0) return; const l = S.L[S.i++], p = l && this.person(l[0]); if (!l) { this.scene = null; this.sceneT = 14 + Math.random() * 12; return; } if (!p?.vis || p.act === 'sleep' || p.d > 16 || g.ui.chat.p === p) { this.scene = null; this.sceneT = 9; return; } const x = g.talk.put(g.talk.ctx(p), l[1], {}); g.say(p, x, 2.2 + x.length * 0.05); p.talkT = max(p.talkT, 1.6); S.t = 1.7 + x.length * 0.052; return; }
    if (!this.here || (this.sceneT -= dt) > 0) return; this.sceneT = 4; if (g.ui.chat.on || g.law.tres) return; const P = g.player, cur = g.city.rooms.cur?.id, id = SCENES[cur] ? cur : GUILDS.map((q) => q.id).find((k) => { const h = this.hall(k); return h && hypot(h[0] - P.x, h[1] - P.z) < 6; }); if (!id) return; const ok = (k) => { const p = this.person(k); return p && p.vis && p.see !== false && p.d < 13 && p.act !== 'sleep' && !p.ask && !(p.talkT > 0.8); }, L = SCENES[id].map((q, i) => [id + i, q]).filter(([k, q]) => !this.used_.includes(k) && q.every((l) => ok(l[0]))); if (!L.length) { if (this.used_.length > 6) this.used_.splice(0, 3); return; } const [k, q] = L[floor(Math.random() * L.length)]; this.used_.push(k); if (this.used_.length > 22) this.used_.shift(); this.scene = { L: q, i: 0, t: 0 };
  }

  // ---------- разговор ----------
  vars(p, o = {}) { const g = p.guild, m = this.my, C = this.clerk(g), R = this.rival && this.person(this.rival.k); return { left: this.leftWords(), clerkD: C ? nameIn(C.name, C.female, 2) : 'регистратору', need: m ? max(0, NEED[m.r] - m.pts) : NEED[0], pts: m?.pts ?? 0, rankN: m ? RANKS[m.r] : 'F', riv: R?.name || '', top: this.short(this.place[0]), ...o }; }
  /** Чем человек гильдии встретит героя вместо обычного приветствия. */
  greet(t, c) {
    const p = c.p, m = this.my, day = this.g.clock.day, R = this.rival, V = () => this.vars(p); if (!p.own) return ''; if (R?.k === p.g && m) { let id = ''; if (R.say) { id = R.say; R.say = ''; R.met = 1; } else if (!R.met) { R.met = 1; R.day = day; id = 'r_first'; } else if (R.day !== day) { R.day = day; const a = m.pts + (m.r ? NEED[0] : 0); id = abs(a - R.p) < 9 ? 'r_equal' : a > R.p ? 'r_behind' : 'r_ahead'; } if (!id) return ''; const w = this.B[m.g]?.L.find((q) => q.by === p.g && this.state(q) === 'gone' && !q.told); if (w && id !== 'r_first') { w.told = 1; id = 'r_took'; } return t.pick(c, id, { ...V(), what: w?.t || '' }); }
    if (m?.g === p.guild) { if (p.job === 'gmaster' && this.up) { this.up = 0; return t.pick(c, 'g_rankup', V()); } if (p.job === 'gmaster' && !m.hi) { m.hi = 1; return t.pick(c, 'g_welcome', V()); } if (p.job === 'gdesk' && !this.placeSaid && this.hist.length) { this.placeSaid = 1; return t.pick(c, 'hello', {}, { noq: true }) + ' ' + t.pick(c, `g_place${this.place.indexOf(m.g) + 1}`, V()); } if (p.job === 'adv' && day - this.newbie < 3 && !c.asked.newbie) { c.asked.newbie = 1; return t.pick(c, 'g_newbie', V()); } if (p.job === 'adv' && !p.ask && p.room?.id === p.guild && this.party_ !== day && t.chance(0.4)) { this.party_ = day; this.ask = { k: 'party', p: p.i, n: c.n }; return t.pick(c, 'hello', {}, { noq: true }) + ' ' + t.pick(c, 'g_party', V()); } }
    else if (p.job === 'gmaster') { const old = this.past.find((q) => q.g === p.guild); if (old && !old.said) { old.said = 1; return t.pick(c, 'g_leave_hear', V()); } if (m && !old && m.done >= 3 && this.lure?.g !== p.guild) { this.lure = { g: p.guild, day }; return t.pick(c, 'g_lure', V()); } } return '';
  }
  /** Что можно сказать одним касанием. only — других подсказок не надо. */
  chips(p) {
    const q = this.test, g = p.guild; if (q?.L && q.g === 'glove' && q.on && p.g === CLERK.glove) { const k = QUIZ[q.L[q.n]].k, o = hash01(q.L[q.n], this.today) * 3; return { only: [...[0, 1, 2].map((i) => k[floor(i + o) % 3]), 'Мне надо подумать'] }; } if (this.ask?.p === p.i) return { only: this.ask.k === 'leave' ? ['Да, ухожу', 'Нет, остаюсь'] : this.ask.k === 'party' ? ['Пойдём', 'Не сейчас'] : ['Да, начнём', 'Не сейчас'] }; const L = this.want(p).map((x) => x[2]);
    if (p.job === 'gdesk') { if (q) { if (q.g === g) L.push(g === 'glove' ? 'Продолжим вопросы' : 'Что осталось?'); } else if (!this.is(g)) L.push('Хочу вступить в гильдию'); else { if (this.T.some((t) => this.ready(t))) L.push('Сдаю задание'); if (this.canExam()) L.push('Хочу сдать экзамен'); L.push('Покажи мою карточку', 'Какие есть задания?'); } } else if (p.own && this.is(g) && p.job === 'adv' && !p.ask) L.push('Пойдём вместе'); return { first: L };
  }
  /** Есть ли делу место в этой фразе. Возвращает ответ или пустую строку. */
  hear(t, c, T, raw) {
    const p = c.p, s = T.s, q = this.test, V = (o) => this.vars(p, o), say = (id, o) => t.pick(c, id, V(o)), txt = norm(raw).trim(); if (p.g === CLERK.glove && q?.g === 'glove') { if (q.on) return this.quiz(t, c, s, txt); if (/продолж|вопрос|готов|начн|начин|давай/.test(txt)) return this.question(); }
    const A = this.ask; if (A) { this.ask = null; if (A.p === p.i) { const no = SAY.no.test(s), yes = !no && SAY.yes.test(s); if (A.k === 'party') { if (yes || /пойд|идем/.test(txt)) { t.act('follow'); return t.pick(c, 'follow_yes'); } if (no) return t.pick(c, 'got_no'); } else if (A.k === 'leave') { if (/ухож|уйду/.test(txt) || yes) { const x = say('g_leave_done'); this.resign(); return x; } return say('g_leave_no'); } else if (A.k === 'join' || A.k === 'exam') { if (yes) return this.go(t, c, p.guild, A.k); if (no) return t.pick(c, 'got_no'); } } }
    const W = this.want(p); if (W.length) { const e = W.find((x) => norm(x[2]) === txt) || (W.length && T.n < 14 && (W[0][1].k === 'poll' ? SAY.poll : SAY.hand).test(s) && !T.q ? W[0] : null); if (e) return this.hand(t, c, e[0], e[1]); }
    const name = / (?:медн\S* гвозд\S*|бел\S* перчатк\S*|сов\S* и фонар\S*|гильди\S* (?:перчатк\S*|гвозд\S*|сов\S*))(?= )/.exec(s), ab = name && (/медн|гвозд/.test(name[0]) ? 'nail' : /перчат/.test(name[0]) ? 'glove' : 'owl'); if ((ab || /гильди/.test(s)) && WHERE.test(s) && this.here) { const pl = t.lore.place(T); if (pl && GUILDS.some((q) => q.id === pl.key || pl.key === 'guild')) return t.aboutPlace(c, pl); }
    if (!p.own) { if (this.g.at === HOME || this.g.realm.i === 0) { if (SAY.join.test(s) && (/гильди|авантюр/.test(s) || ab)) { this.markHall(t, ab || this.nearest()); return t.pick(c, 'guild_how'); } if (ab && !WHERE.test(s)) { this.markHall(t, ab); return t.pick(c, `about_${ab}`); } if (SAY.place.test(s) && /гильди|авантюр/.test(s)) return t.pick(c, 'guild_top', V({ top: this.short(this.place[0]) })); } return ''; }
    const g = p.guild, desk = p.job === 'gdesk'; if (this.rival?.k === p.g && /сопернич|соперник|обгон|обогн|кто из нас|кто лучше/.test(txt)) return t.pick(c, 'r_about', V()); if (ab && ab !== g) { return t.pick(c, `about_${ab}`); } if (SAY.exam.test(s)) return desk ? this.askExam(t, c) : say('g_notme'); if (desk && SAY.leave.test(s) && this.is(g)) { this.ask = { k: 'leave', p: p.i }; return say('g_leave_ask'); } if (SAY.join.test(s)) return desk ? this.askJoin(t, c) : say('g_notme');
    if (desk && q?.g === g && SAY.left.test(s)) return g === 'glove' ? this.question() : say('g_test_mid'); if (desk && this.is(g) && (SAY.turn.test(s) || /награ|плат[ауы]/.test(txt))) { const w = this.submit(); if (w) { t.act('sound', { k: 'coin' }); return say('g_turn_ok', { what: w.t, coins: coins(w.pay), pts: `${w.pts} ${plural(w.pts, 'очко', 'очка', 'очков')}` }) + (this.canExam() ? ' Кстати: на экзамен очков уже хватает.' : ''); } const o = this.T[0]; return o ? say('g_turn_wait', { left: low(this.line(o)) }) : say('g_turn_none'); }
    if (desk && SAY.card.test(s)) { if (!this.is(g)) return this.askJoin(t, c); this.showCard = 1.2; const m = this.my; return say('g_card', { pts: m.pts }) + (m.r === E ? ' ' + say('g_top') : ''); } if (SAY.place.test(s) && /гильди|рейтинг|мест|перв/.test(txt)) return say(`g_place${this.place.indexOf(g) + 1}`); if (SAY.tasks.test(s) && (T.n < 9)) return this.is(g) || !desk ? say(desk ? 'g_tasks' : 'g_board') : this.askJoin(t, c); return '';
  }
  nearest() { const P = this.g.player; return GUILDS.map((q) => q.id).sort((a, b) => { const A = this.hall(a), B = this.hall(b); return hypot(A[0] - P.x, A[1] - P.z) - hypot(B[0] - P.x, B[1] - P.z); })[0]; }
  markHall(t, g) { const h = this.hall(g); if (h && this.here) t.mark(h[0], h[1], guild(g).full, g); }
  askJoin(t, c) {
    const p = c.p, g = p.guild, V = this.vars(p), q = this.test; if (this.is(g)) return t.pick(c, 'g_card', V); if (q) return q.g === g ? (g === 'glove' ? this.question() : t.pick(c, 'g_test_mid', V)) : `Сначала закончите испытание: ${this.short(q.g)}. Два сразу не полагается.`; if (this.fail[g] === this.today && g === 'glove') return t.pick(c, 'g_exam_fail', V); this.ask = { k: 'join', p: p.i }; return t.pick(c, this.left(g) ? 'g_join_back' : this.my ? 'g_join_other' : 'g_join0', V);
  }
  askExam(t, c) { const p = c.p, g = p.guild, m = this.my, V = this.vars(p); if (!this.is(g)) return this.askJoin(t, c); if (this.test) return g === 'glove' ? this.question() : t.pick(c, 'g_test_mid', V); if (m.r === E) return t.pick(c, 'g_top', V); if (m.pts < NEED[0]) return t.pick(c, 'g_exam_no', { ...V, need: `${NEED[0] - m.pts}` }); if (this.fail[g] === this.today && g !== 'nail') return t.pick(c, 'g_exam_fail', V); this.ask = { k: 'exam', p: p.i }; return g === 'glove' ? t.pick(c, 'g_exam_go', V) : g === 'nail' ? t.pick(c, 'g_exam_go', V) : t.pick(c, 'g_exam_go', V); }
  /** Согласие получено: испытание или экзамен начались. */
  go(t, c, g, k) { this.start(g, k); const V = this.vars(c.p); if (g === 'glove') return this.question(); if (k === 'exam') { if (g === 'owl') { const L = this.test.L.map((x, i) => `${i + 1}. ${RIDDLES[x]}`).join('\n\n'); this.g.give(make('letter', 1, { t: 'Три ночные загадки', b: L + '\n\nПриди и постой. С девяти вечера до пяти утра.\n— Лоренц' })); t.act('toast', { text: 'Получено: три ночные загадки' }); return 'Вот листок. Три загадки, три места. Прочти при свете, а искать ступай в темноту.'; } return 'Песок пошёл! Телега во дворе, кухня справа. Бегом!'; } return t.pick(c, 'g_test_go', V); }
  /** Вопрос «Перчатки». */
  question() { const q = this.test; q.on = 1; return `${NTH[q.n]}. ${QUIZ[q.L[q.n]].q}`; }
  quizOf(i) { return QUIZ[i]; }
  /** Ответ своими словами: достойный, недостойный или неясный. «Не» переворачивает смысл. */
  judge(q, txt) { const s = ' ' + txt + ' ', cnt = (re) => { let a = 0, b = 0; for (const m of s.matchAll(new RegExp(re, 'g'))) if (/(?:^| )(?:не|ни) $/.test(s.slice(0, m.index).replace(/[а-я-]*$/, (w) => (w ? '' : w)))) b++; else a++; return [a, b]; }, [y, ny] = cnt(q.y), [n, nn] = cnt(q.n), k = y + nn - n - ny; return k > 0 ? 1 : k < 0 ? -1 : 0; }
  quiz(t, c, s, txt) {
    const q = this.test, z = QUIZ[q.L[q.n]]; if (/^(?:мне надо подумать|подожди\S*|потом|позже|стоп|хватит|пока)/.test(txt)) { q.on = 0; return t.pick(c, 'g_test_mid', this.vars(c.p)); } if (/повтор|еще раз|какой вопрос/.test(txt)) return this.question(); let k = this.judge(z, txt); if (!k) { if (!q.again && txt.split(' ').length < 9) { q.again = 1; return ['Скажите яснее: что вы сделаете?', 'Это рассуждение. А поступок какой?', 'Я записываю поступки, а не вздохи. Ещё раз.'][q.n % 3]; } k = txt.split(' ').length > 5 ? 1 : -1; } q.again = 0; if (k > 0) q.ok++; q.n++; const w = k > 0 ? z.ok : z.no; if (q.n < 5) return `${w} ${this.question()}`;
    const win = q.ok >= (q.k === 'exam' ? 4 : 3), was = q.k; if (!win) { this.test = null; this.fail.glove = this.today; this.sync(true); return `${w} ${t.pick(c, 'g_exam_fail', this.vars(c.p))}`; } this.pass(); return `${w} ${was === 'exam' ? 'Достойных ответов: ' + q.ok + ' из 5. Ранг E. Поздравляю. Это единственное слово, которое я сегодня говорю без пометки.' : t.pick(c, 'g_new', this.vars(c.p))}`;
  }
  /** «Гильдия» в разговоре с кем угодно. */
  talk(t, c, T) { return this.hear(t, c, T, T.raw || ''); }

  // ---------- окна ----------
  /** Герой тронул доску, стойку, таблицу, столб. */
  act([id, gid]) {
    const g = this.g, m = this.my, who = (job) => g.people.list.find((p) => p.guild === gid && p.job === job), at = (p) => p && p.vis && p.act !== 'sleep' && p.room?.id === gid && p.mode === 0; if (!this.here) return null; if (id === 'board' || id === 'ranks') { this.board(gid); g.audio.ui('page', 0.7); return this.vm(id, gid); }
    if (id === 'desk') { const p = this.clerk(gid); if (this.is(gid) && !this.test) return this.vm('desk', gid); if (at(p) && p.d < 5) g.ui.chat.start(p); else g.ui.toast(`За стойкой никого. ${p.name} вернётся ${this.back(gid)}`, '', 5); return null; }
    if (id === 'buyer' || id === 'bar') { const p = who(id === 'bar' ? 'gcook' : 'gbuyer'), n = g.clock.min; if (at(p) && p.d < 6) g.trade.open(p); else g.ui.toast(id === 'bar' ? 'Повар отошёл. Загляните чуть позже' : `Скупка закрыта. ${n < 528 ? 'Откроется в девять утра' : n < 830 ? 'Откроется к двум часам дня' : 'Откроется завтра в девять утра'}`, '', 4); return null; }
    if (id === 'post') { g.ui.toast(this.is('nail') ? 'Ваш гвоздь здесь, третий ряд снизу. Ещё блестит' : 'Сотни медных гвоздей. Каждый вбит тем, кого приняли в «Медный Гвоздь»', '', 5); return null; }
    if (/^owl\d$/.test(id)) { const q = this.test, k = +id[3]; if (q?.g === 'owl' && q.k === 'join' && !q.f.includes(k)) { q.f.push(k); g.audio.ui('good', 0.8); if (q.f.length >= 3) { g.ui.toast('Все три совы найдены', 'good', 5); this.pass(); const p = this.clerk('owl'); if (p?.vis && p.d < 14) g.say(p, this.lines(p, 'g_new'), 6); } else g.ui.toast(`Совушка найдена: ${q.f.length} из 3`, 'good', 4); this.sync(true); } else g.ui.toast(['Деревянная совушка. Глаза из пуговиц', 'Совушка сидит между книгами и делает вид, что читает', 'Отсюда видны крыши. Совушка это знает'][k], '', 4); return null; } void m; return null;
  }
  vm(k, g = this.my?.g) {
    if (!g) return null; this.open_ = k; this.g_ = g; const m = this.is(g) ? this.my : null, P = (id) => { const p = this.person(id), q = GUILDFOLK[id]; return p ? `${p.name} ${p.family}` : `${q.name} ${q.family}`; }, top = { k, g, name: guild(g).name, motto: guild(g).motto, color: guild(g).color };
    if (k === 'board') { const b = this.board(g), F_ = this.g.places_.get(HOME)?.F; return { ...top, rank: m ? RANKS[m.r] : '', note: this.place[0] === g ? 'Лучшая гильдия страны: плата выше, раз в два дня — заказ короны' : '', hands: m ? `В руках: ${this.T.length} из ${HANDS[m.r]}` : 'Задания берут только свои. Вступить можно у стойки', L: b.L.map((q) => { const w = q.who >= 0 ? F_?.list[q.who] : null, s = this.state(q), x = this.why(q); return { id: q.id, t: q.t, r: RANKS[q.r], w: w ? [w.name, w.family].filter(Boolean).join(' ') : 'Ратуша', p: coins(q.pay), q: q.pts, d: q.d, s, by: s === 'gone' ? P(q.by) : '', o: !x && s === 'free' ? 1 : 0, x: s === 'free' ? x : '', c: q.crown ? 1 : 0, e: `${TERM[q.r]} ${plural(TERM[q.r], 'день', 'дня', 'дней')}` }; }) }; }
    if (k === 'ranks') { const S = Object.entries(this.sc).sort((a, b) => b[1] - a[1] || this.place.indexOf(a[0]) - this.place.indexOf(b[0])), days = MONTH - (((this.today % MONTH) + MONTH) % MONTH), R = this.rival, L = Object.entries(GUILDFOLK).filter(([, q]) => q.job === 'adv').map(([id, q]) => [P(id), R?.k === id ? RANKS[R.r] : q.rank, this.adv[id]?.[0] || 0, q.guild, R?.k === id ? 'rival' : '']); if (this.my) L.push([this.g.name || 'Вы', RANKS[this.my.r], this.mine_ || 0, this.my.g, 'me']); L.sort((a, b) => RANKS.indexOf(b[1]) - RANKS.indexOf(a[1]) || b[2] - a[2]); return { ...top, left: days, G: S.map(([id, v], i) => [id, guild(id).name, v, i + 1, this.place.indexOf(id) + 1, this.was[id] || 0]), P: L }; }
    const at = this.atDesk(g), c = this.clerk(g), need = m ? NEED[m.r] : 0; return { ...top, clerk: c ? c.name : '', at: at ? 1 : 0, back: at ? '' : `${c?.name || 'Регистратор'} вернётся ${this.back(g)}. Сделанное можно записать в книгу на стойке`, card: m ? { name: this.g.name || 'Странник', rank: RANKS[m.r], pts: m.pts, need, next: RANKS[m.r + 1], day: `${m.day + 1}-го дня`, done: m.done, rep: this.rep[g], place: this.place.indexOf(g) + 1, seal: m.r === E ? 1 : 0 } : null, T: this.T.map((t) => ({ id: t.id, t: t.t, l: this.line(t), r: RANKS[t.r], ok: this.ready(t) ? 1 : 0, p: coins(t.pay), q: t.pts, e: this.till(t), d: t.d })), exam: this.canExam() && this.fail[g] !== this.today ? 1 : 0 };
  }
  till(t) { const h = t.till - this.g.clock.abs; return h <= 0 ? 'срок вышел' : h < 1440 ? `осталось ${max(1, floor(h / 60))} ч` : `${floor(h / 1440) % 10 === 1 && floor(h / 1440) !== 11 ? 'остался' : 'осталось'} ${floor(h / 1440)} ${plural(floor(h / 1440), 'день', 'дня', 'дней')}`; }
  /** Нажата кнопка в окне. Возвращает свежий вид окна или null — закрыть. */
  press([k, id]) {
    const g = this.g, G = this.g_; if (k === 'take') this.take(id); else if (k === 'quit') this.quit(id); else if (k === 'submit') { const w = this.submit(id || undefined); if (w) { const p = this.clerk(G), x = `${coins(w.pay)}, ${w.pts} ${plural(w.pts, 'очко', 'очка', 'очков')}`; g.ui.toast(`Записано: ${x}`, 'good', 5); if (this.atDesk(G) && p?.d < 7) g.say(p, this.lines(p, 'g_turn_ok', this.vars(p, { what: w.t, coins: coins(w.pay), pts: `${w.pts} ${plural(w.pts, 'очко', 'очка', 'очков')}` })), 6); } } else if (k === 'exam') { const p = this.clerk(G); if (!this.atDesk(G) || !p?.vis) { g.ui.toast(`Экзамен принимает регистратор. ${p?.name || ''} вернётся ${this.back(G)}`, '', 5); return this.vm(this.open_, G); } g.ui.chat.start(p); g.ui.chat.send('Хочу сдать экзамен'); return null; } else if (k === 'leave') { this.resign(); return null; } else if (k === 'track') this.track = id; else if (['board', 'desk', 'ranks'].includes(k)) this.open_ = k;
    return this.vm(this.open_, G);
  }
  /** Страница журнала. */
  page() {
    const g = this.g, m = this.my, L = []; if (!m) { L.push(['h', 'Гильдии авантюристов'], ['p', 'В Аренбурге три гильдии. Выберите любую, подойдите к стойке в её зале и скажите: «Хочу вступить». После простого испытания вы получите карточку с рангом F.']); for (const q of GUILDS) { const h = this.hall(q.id); L.push(['row', q.full, `${cap(q.at)}. «${q.motto}»`, h && this.here ? { x: h[0], z: h[1], n: q.full } : null, '', this.left(q.id) ? 'вы ушли отсюда' : '']); } }
    else { const n = NEED[m.r]; L.push(['h', `${guild(m.g).full}: ранг ${RANKS[m.r]}`], ['tr', m.r === E ? 'Очки для экзамена на D' : 'Очки до экзамена на E', `${m.pts} из ${n}${m.pts > n ? ' (лишние сохраняются)' : ''}`], ['tr', 'Выполнено заданий', String(m.done)], ['tr', 'Место гильдии в стране', `${this.place.indexOf(m.g) + 1} из 3`]); if (m.r === E) L.push(['p', 'Экзамен на ранг D откроется, когда с подземелья снимут королевскую печать. Все очки до него дождутся.']); const R = this.rival && this.person(this.rival.k); if (R) L.push(['tr', 'Соперник', `${R.name} ${R.family}, ранг ${RANKS[this.rival.r]}`]); L.push(['h', this.T.length ? `Задания: ${this.T.length}` : 'Задания']); if (!this.T.length) L.push(['p', 'Свободны. Свежие записки ждут на доске в зале гильдии.']); const G = this.goals(); for (const t of this.T) L.push(['row', `${RANKS[t.r]} · ${t.t}`, `${this.line(t)}. ${t.d} Плата: ${coins(t.pay)}, очков: ${t.pts}, ${this.till(t)}.`, null, this.ready(t) ? 'good' : '', '']); void G; }
    if (this.log.length) { L.push(['h', 'Записи']); for (const [d, x] of this.log.slice(0, 14)) L.push(['tr', `${d + 1}-й день`, x]); } void g; return L;
  }

  // ---------- память ----------
  data() { const { my, rep, past, test, T, B, last, day, mon, sc, place, was, hist, adv, rival, fail, log, lure, newbie, o, track, mine_, load_, halls, placeSaid, up } = this; return { my, rep, past, test, T, B, last, day, mon, sc, place, was, hist, adv, rival, fail, log, lure, newbie, o, track, mine_, load_, halls, placeSaid, up }; }
  load(d) { this.reset(); if (d && typeof d === 'object') { const D = JSON.parse(JSON.stringify(d)); for (const k of ['my', 'rep', 'past', 'test', 'T', 'B', 'last', 'day', 'mon', 'sc', 'place', 'was', 'hist', 'adv', 'rival', 'fail', 'log', 'lure', 'newbie', 'o', 'track', 'mine_', 'halls', 'placeSaid', 'up']) if (D[k] !== undefined) this[k] = D[k]; if (this.my && !guild(this.my.g)) this.my = null; this.T = (this.T || []).filter((t) => t && Array.isArray(t.S)); if (D.load_) { const H = D.load_; if (H.k === 'cat') this.catLost(H.of); } } this.carry(null); this.sync(true); }
}
/** Как выглядит место до дела и после. */
const LOOK = { notice: ['', 'notice'], drop: ['', ''], glint: ['glint', ''], litter: ['litter', ''], weed: ['weed', ''], sheaf: ['straw', 'sheaf'], flag: ['', 'flag'], watch: ['', ''] };
void abs; void like;
