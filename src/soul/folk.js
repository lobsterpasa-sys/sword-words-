import { RNG, hash01, hashStr } from '../core/rng.js';
import { TRADES as TR, like } from '../world/names.js';
import { RURAL, SHARED2, STAY2, rural } from './rural.js';
import { GUILDFOLK } from '../game/guildfolk.js';
import { guildDay } from './guildday.js';

// Жители одного места: кто они и что решили делать сегодня. Где человек сейчас и как он идёт, знает тело игры (cpp/src/life.cpp);
// сюда приходят готовые положения, отсюда уходят намерения.

const D1 = 1440;
/** Сколько минут пробыть на месте самое меньшее; какие места делят между собой разные люди. */
const STAY = { gyard: 40, desk: 60, buy: 60, cook: 60, head: 50, guest: 75, pray: 40, chat: 34, bench: 34, fountain: 30, stroll: 26, play: 70, stall: 22, well: 18 };
const SHARED = new Set(['gyard', 'chat', 'bench', 'stroll', 'stall', 'fountain', 'well', 'garden', 'yard', 'field', 'fish', 'wash', 'lesson', 'play', 'spar', 'watch']);
/** Номера, которые понимает тело: куда идти и с чем. */
const KIND = { slot: 0, in: 1, route: 2, play: 3, haul: 4 }, DUE = 1, BASKET = 2;
const MINE = new Set(SHARED2);
const THEATRE = new Set(['shop', 'spouse', 'child', 'teen', 'clerk', 'teacher', 'vendor', 'gardener', 'widow', 'washer', 'haul', 'fisher', 'post', 'court']);
const TITLES = { guard: ['Стражник', 'Стражница'], vendor: ['Торговец', 'Торговка'], child: ['Мальчик', 'Девочка'], teen: ['Юноша', 'Девушка'], spouse: ['Горожанин', 'Горожанка'], haul: ['Грузчик', 'Грузчица'], farmer: ['Крестьянин', 'Крестьянка'], knight: ['Рыцарь', 'Дама рыцарского рода'], adv: ['Авантюрист', 'Авантюристка'], gmaster: ['Глава гильдии', 'Глава гильдии'], gdesk: ['Регистратор гильдии', 'Регистратор гильдии'], gbuyer: ['Скупщик гильдии', 'Скупщица гильдии'], gcook: ['Повар гильдии', 'Повариха гильдии'] };
const up = (t) => t[0].toUpperCase() + t.slice(1);

export class Folk {
  constructor(w) {
    this.w = w; this.id = w.id; this.show = w.show; this.stage = w.stage; this.heirs = w.heirs; this.wild = !!w.wild; this.titles = { ...TITLES, ...(w.wild ? RURAL : {}), ...w.titles }; this.says = w.says; this.len = 30; this.cold = 0;
    this.slots = w.slots.map((q, i) => ({ k: 'slot', i, kind: q.kind, x: q.x, z: q.z, n: q.n, act: q.act, book: [], low: !!(q.f & 1), show: !!(q.f & 2), far: !!(q.f & 4), teacher: !!(q.f & 8), ar: !!(q.f & 16), kind2: q.kind2, side: q.side, farm: q.farm, house: q.house, v: q.v, mate: q.mate }));
    this.routes = w.routes.map((q, i) => ({ k: q.k, i, x: q.x, z: q.z, n: q.n, book: [], many: q.k === 'play' ? 4 : 1 })); this.S = {}; for (const k of w.kinds) this.S[k] = []; for (const q of this.slots) this.S[q.kind].push(q); this.S.play = this.routes.filter((q) => q.k === 'play');
    this.houses = w.houses.map((h) => ({ ...h, folk: [] })); this.byI = new Map(this.houses.map((h) => [h.i, h])); this.rooms = {}; this.inn = w.rooms.map((r, i) => { const o = { k: 'in', i, id: r.id, o: r, x: r.x, z: r.z, y: r.y, n: r.n, book: [], many: 40, folk: [], house: r.house === undefined ? null : this.byI.get(r.house) }; this.rooms[r.house === undefined ? r.id : this.byI.get(r.house)?.id || 'h' + r.house] = o; return o; }); this.farms = w.farms; this.hauls = w.hauls;
    const place = (q) => (!q ? null : q.k === 's' ? this.slots[q.i] : q.k === 'r' ? this.routes[q.i] : { ...this.inn[q.i], role: q.role }); this.list = w.people.map((q, i) => { const home = this.inn[q.home] || this.slots[q.bed], house = q.house === undefined ? null : this.byI.get(q.house), p = { ...q, i, female: !!q.f, child: !!q.child, night: !!q.night, home, house, post: place(q.post), stall: q.stall === undefined ? null : this.slots[q.stall], x: 0, y: 0, z: 0, d: 1e9, act: '', met: false, said: 0, bed: 1290, wake: 340, cot: q.home === undefined ? q.bed : undefined }; if (q.g && GUILDFOLK[q.g]) { p.own = GUILDFOLK[q.g]; p.guild = p.own.guild; p.rank = p.own.rank; } (home.folk ||= []).push(p); if (house) { home.house = house; house.folk.push(p); } return p; });
    /* у кого вместо дома постель — один двор на всех: в нём свои сундуки и свои хозяева */ if (this.wild) { const L = this.list.filter((p) => p.cot !== undefined), o = this.yard = { id: 'yard', i: -1, yard: true, title: w.names.city, r: [0, 0, w.r, w.r, 0], y0: -1e4, y1: 1e4, b: [] }; this.rooms.yard = { k: 'yard', i: -1, id: 'yard', o, x: 0, z: 0, n: -1, book: [], many: 99, folk: L.length ? L : this.list.filter((p) => p.boss || p.first).slice(0, 12) }; for (const p of L) p.home.o = o; }
    for (const id of ['royal', 'library']) if (!this.rooms[id] && this.rooms.throne && w.rooms.some((r) => r.id === id)) this.rooms[id] = this.inn[w.rooms.findIndex((r) => r.id === id)];
  }

  // ---------- кто это ----------
  /** Кто это, если имя ещё не известно. */
  title(p) { const f = p.female, J = this.titles[p.job]; if (p.job === 'child' && p.age < 5) return 'Малыш'; if (J) return J[f ? 1 : 0]; return up(p.role && !/жена|муж|сын|дочь|мать|отец|брат|сестра|дед|бабушка|хозя/.test(p.role) ? p.role : TR[p.trade]?.name || p.role || (f ? 'Горожанка' : 'Горожанин')); }
  fullTitle(p) { const n = [p.name, p.family].filter(Boolean).join(' '), t = this.title(p); return `${n}, ${t[0].toLowerCase() + t.slice(1)}`; }
  /** Спит ли человек в это время. */
  asleep(p, T, plan) { if (!plan && p.up > T) return false; const m = ((T % D1) + D1) % D1, a = p.bed % D1, b = p.wake; return a < b ? m >= a && m < b : m >= a || m < b; }

  // ---------- план дня ----------
  /** Свободное на это время место: из двух случайных — то, что ближе к дому. */
  take(list, r, t0, t1, ok, home) { const n = list.length; let best = null, bd = 1e9; if (n) for (let u = 0; u < 2; u++) { const s = r.int(0, n - 1); for (let i = 0; i < n; i++) { const q = list[(s + i) % n]; if ((ok && !ok(q)) || !this.free(q, t0, t1)) continue; const d = home ? Math.hypot(q.x - home.x, q.z - home.z) : 0; if (d < bd) { best = q; bd = d; } break; } } return best; }
  free(q, a, b) { let c = 0; for (const k of q.book) if (k[0] < b && k[1] > a) c++; return c < (q.many || 1); }
  /** Сколько минут идти: на глаз. Точную дорогу знает тело и само выходит пораньше, если к сроку. */
  walkMin(p, a, b) { return a === b || (a.k === 'in' && b.k === 'in' && a.i === b.i) ? 0 : (Math.hypot(a.x - b.x, a.z - b.z) * 1.5 + 6) / (p.v * this.len / 24); }
  /** Свободное место рядом, когда занять нечего: просто постоять. */
  near(home, r) { const L = [...(this.S.stroll || []), ...(this.S.chat || []), ...(this.S.seat || [])]; return L.length ? r.pick(L) : home; }
  farmOf(p) { if (p.farm === undefined) { let b = 0, bd = 1e9; this.farms.forEach((f, i) => { const d = Math.hypot(f.x - p.home.x, f.z - p.home.z); if (d < bd) { bd = d; b = i; } }); p.farm = b; } return p.farm; }
  /** Что каждый решил делать в этот день: [когда, что за место, номер, зачем, как]. */
  planDay(day) {
    for (const q of this.slots) q.book = []; for (const q of this.routes) q.book = []; const { S, rooms: M } = this, out = [], order = new RNG(hashStr('день' + day + this.w.seed)).shuffle([...this.list]), cold = this.cold;
    const haul = (r, p) => { const q = this.hauls.length ? r.pick(this.hauls) : null; if (!q) return null; const d = Math.hypot(q[1] - p.home.x, q[2] - p.home.z); return d > 8 && d < 300 ? { k: 'haul', a: p.home.n, b: q[0], n: p.home.n, x: p.home.x, z: p.home.z, book: [] } : null; }, room = (id, role) => (M[id] ? { ...M[id], role } : null);
    for (const p of order) {
      const r = new RNG(hashStr(p.key + ':' + day)), L = [], j = (k = 18) => r.range(-k, k), home = p.home, put = (t, pl, o = {}) => { if (pl && pl.n >= 0) L.push({ t: Math.round(t), pl, fl: 0, ...o }); }, sl = (kind, a, b, ok) => this.take(S[kind], r, a, b, ok, home), due = (t, pl) => { if (!pl || !(pl.n >= 0)) return; const d = t - this.walkMin(p, home, pl); put(d, pl, { fl: DUE, at: t }); if (d < 700 && !p.night) p.wake = Math.min(p.wake, d - 8); }, close = (q, d) => Math.hypot(q.x - home.x, q.z - home.z) < d;
      const rest = (a, b) => { const q = r.next(); return (q < 0.34 ? sl('chat', a, b) : null) || (q < 0.6 ? sl('bench', a, b) : null) || (q < 0.72 && M.cathedral ? room('cathedral', 'pray') : null) || (q < 0.78 && M.bath && p.age > 13 ? room('bath', 'read') : null) || (q < 0.86 ? sl('stroll', a, b) : null) || sl('fountain', a, b) || sl('chat', a, b); };
      p.wake = 330 + r.range(0, 95) + (p.child ? 45 : 0); p.bed = 1290 + r.range(0, 80) - (p.age < 13 ? 70 : 0); const tav = (pr) => { if (!M.tavern || p.age < 16 || !r.chance(pr)) return; const a = 1130 + j(30); put(a, room('tavern', 'guest')); put(a + r.range(80, 150), home); };
      if (this.wild) rural(this, p, { r, home, put, due, sl, M, haul, day }); else if (p.own) guildDay(this, p, { r, home, put, due, sl, room, rest, day, j }); else switch (p.job) {
        case 'shop': if (r.chance(0.5)) { const a = p.wake + 25; put(a, r.chance(0.5) ? sl('well', a, a + 90, (q) => !q.far) : sl('stall', a, a + 90), { fl: BASKET }); put(a + 55 + j(), home); } if (r.chance(0.55)) { const a = 730 + j(25); put(a, rest(a, a + 90)); put(a + 60 + j(12), home); } if (r.chance(0.55)) { const a = 1050 + j(25); put(a, rest(a, a + 110)); put(a + 75 + j(), home); } tav(0.35); break;
        case 'spouse': { const a = 440 + j(60); if (r.chance(0.7)) { put(a, r.chance(0.7) ? sl('stall', a, a + 100) : sl('well', a, a + 100, (q) => !q.far), { fl: BASKET }); if (r.chance(0.4)) put(a + 60, rest(a + 60, a + 150)); put(a + 105 + j(), home); } if (r.chance(0.6)) { const b = 860 + j(80); put(b, rest(b, b + 120)); put(b + 80 + j(), home); } if (r.chance(0.3)) { const b = 1080 + j(30); put(b, rest(b, b + 100)); put(b + 60 + j(), home); } else tav(0.15); break; }
        case 'child': case 'teen': { if (p.age >= 6 && r.chance(0.5)) { const q = sl('lesson', 620, 780, (c) => !c.teacher && close(c, 215)); if (q) { due(626 + j(12), q); put(775 + j(5), home); } } else if (r.chance(0.8)) { const a = 500 + j(40); put(a, (p.job === 'child' ? sl('play', a, a + 170) : null) || sl('stroll', a, a + 170) || sl('fountain', a, a + 160)); put(a + 150 + j(), home); } if (r.chance(0.85)) { const a = 840 + j(40); put(a, (p.age < 14 ? sl('play', a, a + 230) : null) || rest(a, a + 200)); put(a + 190 + j(30), home); } break; }
        case 'vendor': due(392 + j(12), p.stall); put(1090 + j(20), home); tav(0.4); break;
        case 'haul': put(405 + j(), haul(r, p) || rest(405, 720)); put(725 + j(12), r.chance(0.5) ? rest(725, 800) : home); put(800 + j(), haul(r, p) || rest(800, 1040)); put(1050 + j(), home); tav(0.55); break;
        case 'miner': due(402 + j(12), room('mine', 'mine')); put(722 + j(8), r.chance(0.5) ? rest(722, 800) : home); put(800 + j(10), room('mine', 'mine')); put(1055 + j(), home); tav(0.65); break;
        case 'fisher': due(345 + j(15), sl('fish', 345, 650) || sl('bench', 345, 640)); put(640 + j(), home); if (r.chance(0.5)) { due(815 + j(), sl('fish', 815, 1000) || rest(815, 1000)); put(990 + j(), home); } tav(0.6); break;
        case 'gardener': due(450 + j(), sl('garden', 450, 740) || rest(450, 740)); put(735 + j(), home); due(860 + j(), sl('garden', 860, 1050) || rest(860, 1050)); put(1045 + j(), home); tav(0.3); break;
        case 'knight': due(480 + j(), sl('spar', 470, 720) || sl('watch', 470, 720) || sl('yard', 470, 720)); put(705 + j(), home); due(880 + j(), sl('yard', 860, 1060) || rest(860, 1060)); put(1050 + j(), home); tav(0.5); break;
        case 'clerk': due(500 + j(), room('hall', 'clerk')); put(735, sl('bench', 735, 800) || home); put(800 + j(), room('hall', 'clerk')); put(1020 + j(), home); tav(0.25); break;
        case 'teacher': { const q = sl('lesson', 600, 800, (c) => c.teacher); if (q) { due(608, q); put(790, home); } else { put(560 + j(), room('library', 'read')); put(800, home); } if (r.chance(0.6)) { const a = 900 + j(30); put(a, rest(a, a + 110)); put(a + 90, home); } break; }
        case 'washer': due(455 + j(), sl('wash', 450, 700) || sl('well', 420, 700, (q) => !q.far)); put(690 + j(), home); if (r.chance(0.6)) { const a = 880 + j(30); put(a, rest(a, a + 110)); put(a + 80, home); } break;
        case 'widow': { put(450 + j(), room('cathedral', 'pray')); put(540 + j(), sl('bench', 540, 700) || sl('stall', 540, 700)); put(680 + j(), home); const a = 900 + j(40); put(a, rest(a, a + 140)); put(a + 110, home); break; }
        case 'guard': if (p.post) { if (!p.night) { due(357 + j(4), p.post); put(1062 + j(4), r.chance(0.4) && M.tavern ? room('tavern', 'guest') : home); put(1220 + j(), home); } else { put(349 + j(3), home); due(1071 + j(4), p.post); p.wake = 850; p.bed = 400; } } else if (p.night) { const a = 900 + j(60); put(a, rest(a, a + 120)); put(a + 90, home); p.wake = 780; p.bed = 380; } else { const a = 620 + j(90); put(a, sl('yard', a, a + 160) || rest(a, a + 160)); put(a + 130, home); tav(0.6); } break;
        case 'innkeeper': p.wake = 380; p.bed = 1420; break; case 'maid': p.wake = 400; p.bed = 1405; break;
        case 'mayor': put(500 + j(), sl('stroll', 500, 560)); put(545, home); put(1030 + j(), rest(1030, 1120)); put(1105, home); break;
        case 'sergeant': put(560 + j(), sl('stroll', 560, 700)); put(680 + j(), home); break;
        case 'smith': { const f = S.forge?.[0]; if (!f) break; due(415 + j(8), f); put(745, home); put(785, f); put(1080 + j(), home); tav(0.6); break; }
        case 'bard': { const a = 560 + j(30); put(a, sl('fountain', a, a + 160) || rest(a, a + 160)); put(a + 150, sl('stroll', a + 150, a + 260) || home); put(a + 250, home); p.wake = 480; p.bed = 1400; break; }
        case 'post': due(418 + j(10), p.post); put(735 + j(8), r.chance(0.4) ? rest(735, 800) : home); put(795 + j(8), p.post); put(1075 + j(), home); tav(0.5); break;
        case 'priest': p.wake = 290; break; case 'sister': put(620 + j(), sl('garden', 620, 720) || sl('bench', 620, 720)); put(710, home); break;
        case 'king': case 'queen': put(585, room('throne', p.job)); put(780, sl('yard', 780, 880) || home); put(870, room('throne', p.job)); put(1020, home); break;
        case 'prince': put(480 + j(), sl('yard', 480, 640)); put(630, sl('spar', 700, 1000) || room('library', 'read')); if (this.heirs && M.throne) { put(870 + j(), room('throne', 'prince')); put(1010, home); } else put(1000, home); tav(0.25); break;
        case 'princess': { const G = this.w.garden, c = G && Math.cos(G[4]), s = G && Math.sin(G[4]), ok = (q) => (G ? Math.abs((q.x - G[0]) * c - (q.z - G[1]) * s) < G[2] + 1 && Math.abs((q.x - G[0]) * s + (q.z - G[1]) * c) < G[3] + 1 : q.z < -80); put(600 + j(), sl('bench', 600, 800, ok) || room('library', 'read')); put(790, home); if (this.heirs && M.throne) { put(875 + j(), room('throne', 'princess')); put(960 + j(), sl('stroll', 960, 1050)); put(1045, home); } else { put(880 + j(), sl('stroll', 880, 1040)); put(1030, home); } break; }
        case 'court': put(740 + j(), sl('yard', 740, 840)); put(820, home); break; case 'librarian': put(735 + j(), sl('yard', 735, 800)); put(790, home); break;
        case 'groom': due(395 + j(), p.post); put(1100 + j(), M.tavern && r.chance(0.6) ? room('tavern', 'guest') : home); put(1230, home); break;
        case 'keeper': due(560 + j(), p.post); put(1035 + j(), home); p.wake = 460; p.bed = 1436; break;
        case 'actor': { const H = this.show; due(575 + j(5), p.post); put(705 + j(), r.chance(0.5) ? rest(705, 790) : home); due(H.from - 18, p.post); put(H.to + 6, home); p.wake = 480; p.bed = 1425; break; }
        case 'miller': due(430 + j(), room('mill', 'mill') || home); put(1080 + j(), home); break;
        case 'farmer': due(400 + j(), sl('field', 390, 730, (q) => this.farmOf(p) === q.farm) || home); put(720 + j(), home); due(830 + j(), sl('field', 820, 1090, (q) => this.farmOf(p) === q.farm) || home); put(1080 + j(), home); break;
      }
      const SH = this.show; if (SH && this.stage && p.age > 5 && !p.night && THEATRE.has(p.job) && r.chance(0.22)) { const q = sl('bench', SH.from, SH.to, (c) => c.show); if (q) { for (let i = L.length - 1; i >= 0; i--) if (L[i].t > 850) L.splice(i, 1); if (L.length) put(850, home); due(SH.from - 8 + j(8), q); put(SH.to + 2 + j(3), home); } } // вечером часть горожан идёт в театр
      if (cold > 0.5 && !this.wild) for (const s of L) if (!s.pl.show && ['bench', 'stroll', 'fountain', 'field'].includes(s.pl.kind) && r.chance(0.55)) s.pl = home; L.sort((a, b) => a.t - b.t); for (let i = 0; i < L.length; i++) if (L[i].at) while (L[i + 1] && L[i + 1].t < L[i].at) L.splice(i + 1, 1); /* домой уже не успеть: сразу туда, где ждут */
      // дорога занимает время: следующее дело начинается, когда человек дошёл и побыл на месте; занятое место меняем на соседнее
      { let from = p.night ? p.post || home : home; for (let i = 0; i < L.length; i++) { const s = L[i], nx = L[i + 1], K = s.pl.kind; s.a = s.t + this.walkMin(p, from, s.pl); const need = s.a + (s.pl === home ? 8 : (this.wild ? STAY2 : STAY)[s.pl.role || K] || STAY[K] || 26); if (nx && nx.t < need) { nx.t = need; nx.at = undefined; } if (s.pl !== home && s.t > 1395 && !this.wild) { L.splice(i--, 1); continue; }
        if (SHARED.has(K) || (this.wild && MINE.has(K))) { const e = nx ? nx.t : s.a + 60; if (!this.free(s.pl, s.a, e)) { const o = s.pl; let b = null, bd = 90; for (const q of S[K]) { const d = Math.hypot(q.x - o.x, q.z - o.z); if (d < bd && q.teacher === o.teacher && q.farm === o.farm && q.far === o.far && this.free(q, s.a, e)) { b = q; bd = d; } } if (!b && this.wild) b = (S.stroll || []).find((q) => this.free(q, s.a, e)); if (!b && this.wild) { s.pl = from = home; s.a = s.t; continue; } if (!b) { L.splice(i--, 1); continue; } s.pl = o.role && b.kind === o.kind ? { ...b, role: o.role } : b; } s.pl.book.push([s.a, e]); } from = s.pl; } }
      out[p.i] = [Math.round(p.wake), Math.round(p.bed), L.map((s) => { const q = s.pl, due1 = s.fl & DUE && s.at !== undefined; return [Math.round(due1 ? s.at : s.t) + day * D1, KIND[q.k], q.k === 'haul' ? q.a : q.i, q.k === 'haul' ? q.b : q.role || '', (s.fl & ~DUE) | (due1 ? DUE : 0)]; })];
    }
    return out;
  }

  // ---------- слова ----------
  phase(min) { const h = min / 60; return h < 4.5 || h >= 21.5 ? 'night' : h < 6.5 ? 'dawn' : h < 11 ? 'morning' : h < 17 ? 'day' : 'evening'; }
  hash(p, ...k) { return hash01(p.key, ...k); }
}
void like;
