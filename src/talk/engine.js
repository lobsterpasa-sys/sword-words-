import { RNG, hash01, hashStr } from '../core/rng.js';
import { nameIn, plural, cap, low } from '../core/ru.js';
import { parse, pat, stem } from './text.js';
import { WEAK, read } from './intents.js';
import { weight, fill, out } from './say.js';
import { mood, traits } from './persona.js';
import { Lore, LANDS } from './lore.js';
import { DEED } from './mind.js';
import { library } from './lib.js';
import { H, G, reply as answerTo, openShop } from './handlers.js';
import './lively.js';
import { like } from '../world/names.js';
import { coins } from '../game/items.js';
import { given } from '../game/money.js';
import { guild } from '../game/guilds.js';

// Разговор. Житель слышит любую фразу: понимает намерения, помнит, о ком и о чём шла речь, отвечает по характеру,
// настроению и отношению к герою, а если просьба выполнима — возвращает, что сделать.
//   begin(p)        — житель первым замечает героя: { text, acts, … }
//   reply(p, text)  — ответ на фразу
//   quick(p)        — подсказки: что можно сказать сейчас

/** Чего не купишь, а найдёшь: в поле, в лесу, в воде. */
const WILD = new Set('mint chamomile yarrow nettle moonwort arnica wood trout perch carp hare snare'.split(' '));
const SEEK = / (?:где|куда|как|откуда|поймать|ловить|ловится|найти|искать|ищу|собрать|собирать|нарвать|взять|достать|добыть|растет|растут|водится|купить|нужн\S*)(?= )/;
const SMALL = new Set('hello thanks bye laugh smile angry birthday sorry'.split(' '));
/** Шутки, сказки и песни не обращены к герою: на «вы» их не переводим. */
const PLAIN = new Set('joke story song poem'.split(' '));
/** Готовые ответы на вопрос жителя. */
const QUICK = {
  name: (t) => [`Меня зовут ${t.g.name || 'Странник'}`, 'Не скажу'], from: () => ['Я издалека', 'Я здешний'], job: (t) => [t.she ? 'Я странница' : 'Я странник', 'Ищу работу'], like: () => ['Люблю дорогу', 'Люблю вкусно поесть'], family: (t) => ['Есть семья', t.she ? 'Я одна' : 'Я один'], dream: () => ['Хочу увидеть весь мир', 'Хочу разбогатеть'], city: () => ['Город чудесный', 'Не очень'], day: () => ['День удачный', 'Тяжёлый день'], age: () => ['Мне двадцать', 'Угадай'],
  small: () => ['Расскажи ещё', 'Понятно'], good: () => ['Пустяки', 'Рад помочь'], deed: (t) => ['Прости, больше не буду', t.she ? 'Это была не я' : 'Это был не я'], guest: (t) => ['Прости, я сейчас уйду', t.she ? 'Я заблудилась' : 'Я заблудился'], rent: () => ['Беру', 'Нет, спасибо'], trade: () => ['Да, показывай', 'Нет, спасибо'], quest: () => ['Да, помогу', 'Сколько заплатишь?', 'Не сейчас'], giveback: () => ['Вот, возвращаю', 'Ничего не знаю'], bribe: () => ['Держи', 'Нет, это дорого'],
  dice: () => ['Бросаем!', 'Хватит'], rps: () => ['Камень', 'Ножницы', 'Бумага', 'Хватит'], riddle: () => ['Подскажи', 'Сдаюсь'], guess: () => ['10', '5', '15', 'Сдаюсь'], play: () => ['Кости', 'Загадки', 'Камень, ножницы, бумага', 'Угадай число'], parts: () => ['Дальше', 'Хватит'], learn: () => ['Это такое место', 'Забудь'], where: () => ['Трактир', 'Библиотека', 'Рынок'],
};
/** О чём спрашивают, когда речь о другом человеке. */
const ASP = Object.entries({
  home: '(живет/жила/жил/живут/обитает) _;(его/ее) дом*;дом*', where: '(где/куда/найти/ищу/искать/видел*/проводи*/отведи*) _;как (пройти/дойти/добраться/найти) _', age: 'сколько ~ (лет/годов);возраст*;стар(ый/ая) ли', family: '(женат*/замужем/муж*/жен(а/ат/у/ой/е)/семь*/дет(и/ей)/сын*/доч*/родител*/холост*/одинок*/невест*/жених*)', friend: '(друж*/друг/друзья/друзей/подруг*)',
  dream: '(мечта*/хочет)', fear: '(бои(тся/ться)/страх*)', like: '(любит/нравится/подар*/увлек*/хобби/порадовать)', job: '(кем/где) ~ (работает/служит/трудится);чем ~ (занимается/зарабатывает/торгует);професси*;ремесл*', mind: '(характер*/хороший человек/плохой человек/доверять/верить);как(ой/ая) (он/она) _;что за человек;что (ты)? (думаешь/скажешь) _',
}).map(([k, s]) => [k, pat(s)]);
const KIN = Object.entries({ wife: 'жен(а/ы/у/е/ой);супруг(а/у/е/и)', husband: 'муж(а/у/ем)?;супруг', son: 'сын(а/у/ом/ок)?;сын*', daughter: 'доч(ь/ка/ки/ку/ери/ерью/ке)', mother: 'мам(а/ы/у/е/ой/ка);мат(ь/ери/ерью)', father: 'пап(а/ы/у/е/ой/ка);от(ец/ца/цу/цом);батя;бати', brother: 'брат(а/у/ом)?', sister: 'сестр(а/ы/у/е/ой/енка)', friend: 'друг(а/у/ом)?;подруг(а/и/у/е/ой);приятел*', foe: 'враг(а/у/ом)?;недруг*' }).map(([k, s]) => [k, pat(s)]);
const YOUR = pat('(твой/твоя/твою/твоей/твоего/твоему/твоим/твое/ваш/ваша/вашу/вашей/вашего/у тебя/у вас/свой/свою/своего/своей)'), HIM = / (?:он|она|его|ее|ему|ей|нем|ней|него|нее|ним|нею)(?= )/;
/** Свой правитель зовётся по-своему: конунг на севере, шах в пустыне. */
const CROWN = { 1: { король: 'конунг', короля: 'конунга', королю: 'конунгу', королем: 'конунгом', короле: 'конунге' }, 3: { король: 'шах', короля: 'шаха', королю: 'шаху', королем: 'шахом', короле: 'шахе', королева: 'шахиня', королевы: 'шахини', королеве: 'шахине', королеву: 'шахиню', королевой: 'шахиней' } };
const crownWords = (t, i) => { const M = CROWN[i]; return M ? t.replace(/(?<![а-яё])корол(?:ь|я|ю|[её]м|е|ева|евы|еве|еву|евой)(?![а-яё])/gi, (w) => { const q = M[w.toLowerCase().replace(/ё/g, 'е')]; return q ? (w[0] === 'К' ? q[0].toUpperCase() + q.slice(1) : q) : w; }) : t; };
export class Talk {
  constructor(g) { this.g = g; this.C = new Map(); this.recent = []; this.r = new RNG((Date.now() ^ hashStr(g.geo.seedStr)) >>> 0); this.L = null; }
  /** Библиотека и знания о городе собираются при первом обращении. */
  get lore() { return this.O || (this.O = new Lore(this.g)); }
  get lib() { if (!this.L) { this.L = library(); const w = this.lore.words(), s = this.lore.spelled(); for (const v of [this.L.V, this.L.K]) v.add(w).add(s.full.join(' ')).stems(s.pre); } return this.L; }
  /** Прогреть заранее, пока идёт загрузка: иначе первая фраза на телефоне ждёт сборки всех образцов. */
  warm() { const T = parse('как дела и что нового', this.lib.V); read(T); this.topic(T); void this.lore.L; }
  get list() { return this.g.people.list; }
  /** Как к герою обращаться, не сказано: тогда все на «вы», без угадывания. */
  get plain() { return this.g.she === undefined; }
  get she() { return !!this.g.she; }
  /** Нить разговора с человеком. */
  ctx(p) {
    void this.lib; let c = this.C.get(p.i); if (!c) this.C.set(p.i, c = { p, n: 0, at: -1e9, q: null, who: null, topic: null, last: '', id: '', parts: null, said: [], asked: {}, log: [], rage: 0, rep: 0, prev: '', first: true, again: false, day: -1 }); c.M = this.g.minds.man(p); c.R = this.g.minds.of(p); c.vy = this.plain || (c.M.vy && c.R.r < 50); return c;
  }
  state(c) { const g = this.g, p = c.p, h = g.clock.min / 60, M = c.M, R = c.R; return { rel: R.r, angry: R.r <= -25 || c.rage > 0, mood: mood(p, g.clock), night: h < 6 || h >= 21.5, female: p.female, first: c.first, again: c.again, kid: M.kid, old: M.old, rich: p.rich ?? 0.4, realm: g.realm.i, inside: !!p.room, st: M.st, jobs: p.own ? [p.trade, p.job, p.g, p.guild] : [p.trade, like(p.trade), p.job], me: p.g, gild: g.guild?.my ? (g.guild.my.g === p.guild ? 1 : 2) : 0, left: !!p.guild && !!g.guild?.left(p.guild), ...(g.country ? { wild: g.country.k, guard: g.country.guard, inn: g.country.inn } : {}) }; }

  // ---------- выбор и сборка реплик ----------
  /** Как житель обращается к герою. */
  hero(c) {
    const p = c.p, R = c.R, M = c.M, r = this.r, n = R.k.n, she = this.she; if (this.plain) return n && (R.r >= 12 || r.chance(0.65)) ? n : M.old && !p.child ? 'дитя моё' : r.pick(['добрый человек', 'добрая душа', 'мой друг']); if (M.kid) return n && r.chance(0.5) ? `${she ? 'тётя' : 'дядя'} ${n}` : she ? 'тётя' : 'дядя'; if (n && (R.r >= 12 || r.chance(0.65))) return n; if (R.r >= 45) return she ? 'подруга' : 'друг'; if (c.vy) return she ? 'сударыня' : 'сударь'; if (p.job === 'guard') return she ? 'путница' : 'путник'; if (M.old) return she ? 'дочка' : 'сынок'; return r.pick(she ? ['путница', 'странница', 'красавица'] : ['путник', 'странник', 'приятель']);
  }
  /** Подстановки, которые есть всегда. */
  base(c, k) {
    const g = this.g, p = c.p, L = g.country ? { cg: g.country.names.cityG, cp: g.country.names.cityP, city: g.country.names.city } : LANDS[g.realm.i], h = g.clock.min / 60, inn = this.lore.L.find((q) => q.key === 'tavern'); switch (k) {
      case 'h': return this.hero(c); case 'hail': return h < 5 ? 'Доброй ночи' : h < 11.5 ? 'Доброе утро' : h < 17.5 ? 'Добрый день' : h < 22 ? 'Добрый вечер' : 'Доброй ночи'; case 'n': return p.name; case 'nA': return nameIn(p.name, p.female, 3); case 'nI': return nameIn(p.name, p.female, 4); case 'full': return this.full(p); case 'trade': return low(g.people.title(p)); case 'cityG': return L.cg; case 'cityP': return L.cp; case 'city': return L.city; case 'age': return p.age; case 'years': return plural(p.age, 'год', 'года', 'лет'); case 'next': return p.age + 1; case 'innAt': case 'innat': return inn?.at; case 'innto': return inn?.to; case 'hallat': return this.lore.L.find((q) => q.key === 'hall')?.at; case 'hallto': return this.lore.L.find((q) => q.key === 'hall')?.to; case 'hn': return c.R.k.n; case 'gildN': return g.guild?.my ? guild(g.guild.my.g).name : undefined; case 'myGild': return p.guild ? guild(p.guild).name : undefined; case 'rank': return p.own ? g.guild?.rankOf(p) ?? p.rank : undefined; default: return undefined;
    }
  }
  full(p) { return [p.name, p.family].filter(Boolean).join(' '); }
  /** Готовый текст: пол, «вы», подстановки. */
  put(c, t, v = {}) { t = fill(t, c.p.female, v, c.vy, this.she); return /^king_|^about_royal/.test(c.id || '') && !/^king_other/.test(c.id) ? crownWords(t, this.g.realm.i) : t; }
  /** Реплика из списка id: по характеру, настроению и без повторов. o — поправки к состоянию, noq — без вопросов. */
  pick(c, id, v = {}, o = {}) {
    const L = typeof id === 'string' ? this.lib.B.get(id) : id; if (!L) { this.miss?.('нет списка ' + id); return ''; }
    const s = { ...this.state(c), ...o }, got = {}, val = (k) => { if (k in got) return got[k]; let x = k === 'coinsN' ? v.coins : k === 'priceA' ? v.price : k in v ? v[k] : this.base(c, k); if (typeof x === 'function') x = x(); if ((k === 'coins' || k === 'priceA') && x) x = given(x); return got[k] = x === undefined || x === null || x === '' ? null : x; }; if (s.st === 'k') s.own = L.some((q) => q.st.includes('k'));
    const age = (q) => { const i = c.said.lastIndexOf(q.id), n = c.said.length - i; if (i >= 0) return n < 25 ? 0.004 : 0.05; return this.recent.includes(q.id) ? 0.3 : 1; }, fit = (q) => (o.noq && q.q ? 0 : 1) * (q.v.every((k) => val(k) !== null) ? 1 : 0); let W = L.map((q) => (fit(q) ? weight(q, s) * age(q) : 0)); const some = () => W.some((w) => w > 0);
    if (!some()) W = L.map((q) => (fit(q) && !q.job && !q.st && !/[-+!NFMOPREVTSCIXY01WUKJGQZ]/.test(q.c) ? age(q) * out(q, s) : 0)); if (!some() && o.noq) return this.pick(c, id, v, { ...o, noq: false }); if (!some()) W = L.map((q) => (q.v.every((k) => val(k) !== null) && !q.job && !!s.why === q.c.includes('Y') && !/[FMOPREVTSCIXWUKJGQZ]/.test(q.c) ? age(q) * 0.5 * out(q, s) : 0)); if (!some()) { if (!o.quiet) this.miss?.('пусто ' + (typeof id === 'string' ? id : 'тема')); return ''; }
    let x = this.r.next() * W.reduce((a, b) => a + b, 0), i = 0; for (; i < W.length - 1; i++) if ((x -= W[i]) <= 0) break; while (!W[i]) i--; const q = L[i]; c.said.push(q.id); if (c.said.length > 80) c.said.shift(); this.recent.push(q.id); if (this.recent.length > 50) this.recent.shift(); if (typeof id === 'string') c.id = id; return PLAIN.has(id) ? fill(q.t, c.p.female, got, false, this.she) : this.put(c, q.t, got);
  }
  chance(k) { return this.r.next() < k; }

  // ---------- о ком и о чём речь ----------
  /** Человек, о котором говорят: по имени, «твоя жена», «он». */
  whom(c, T, pron = true) {
    const m = this.lore.man(T, null, true); if (m) { if (m.p !== c.p) c.who = m.p.i; return m.p; } if (YOUR.test(T.s)) { const k = KIN.find(([, re]) => re.test(T.s)); const q = k && this.kinOf(c.p, k[0]); if (q) { c.who = q.i; return q; } } return pron && c.who !== null && HIM.test(T.s) ? this.list[c.who] : null;
  }
  /** «Твоя жена», «твой сын»: о какой родне жителя спросили. */
  kinWord(T) { return YOUR.test(T.s) ? KIN.find(([, re]) => re.test(T.s))?.[0] || '' : ''; }
  kinOf(p, k) {
    const M = this.g.minds.man(p), F = this.folk(p), is = (q, t) => { const w = this.lore.kin(p, q); return t.some((x) => w.endsWith(x)); }, by = (...t) => F.find((q) => is(q, t)); switch (k) { case 'wife': return by('жена', 'супруга'); case 'husband': return by('муж', 'супруг'); case 'son': return by('сын'); case 'daughter': return by('дочь'); case 'mother': return by('мама', 'мать'); case 'father': return by('папа', 'отец'); case 'brother': return by('брат'); case 'sister': return by('сестра'); case 'friend': return this.list[M.friends[0]]; case 'foe': return this.list[M.enemy]; default: return null; }
  }
  /** Семья: домочадцы, а у королей — королевский дом. */
  folk(p) { const R = ['king', 'queen', 'prince', 'princess']; return R.includes(p.job) ? this.list.filter((q) => q !== p && R.includes(q.job)) : this.lore.family(p); }
  aspect(T) { for (const [k, re] of ASP) if (re.test(T.s)) return k; return ''; }
  /** Знает ли житель этого человека. */
  knowsMan(p, q) { if (this.lore.kin(p, q)) return true; const M = this.g.minds.man(p); if (M.love === q.i || M.enemy === q.i || !q.house || q.house.special || ['king', 'queen', 'prince', 'princess', 'innkeeper', 'mayor', 'priest', 'smith', 'sergeant'].includes(q.job) || q.stall) return true; const d = Math.hypot(p.home.x - q.home.x, p.home.z - q.home.z); return d < 80 || hash01(Math.min(p.key, q.key), Math.max(p.key, q.key), 41) < (M.kid ? 0.25 : 0.6) + (M.tr.curious - 0.5) * 0.4 || this.g.minds.word(p, 'знает ' + q.i); }
  /** Слова о человеке q для подстановок. */
  vq(c, q) { const f = q.female, n = this.full(q); return { fem: f, who: n, whoG: nameIn(n, f, 1), whoD: nameIn(n, f, 2), whomI: nameIn(n, f, 4), him: f ? 'её' : 'его', dat: f ? 'ей' : 'ему', ins: f ? 'ней' : 'ним', job: low(this.g.people.title(q)), age: q.age }; }
  /** Рассказ о другом жителе. a — о чём спросили. */
  about(c, q, a = '') {
    const p = c.p, L = this.lore, M = this.g.minds.man(q), v = this.vq(c, q), P = this.g.player; if (q === p) return a === 'where' ? this.pick(c, 'where_me') : this.pick(c, 'itsyou'); if (a !== 'where' && !this.knowsMan(p, q)) return this.pick(c, 'person_unknown', v); if (a === 'where') return this.whereMan(c, q, v);
    const kin = L.kin(p, q), F = this.folk(q), royal = ['king', 'queen', 'prince', 'princess'].includes(q.job); switch (a) {
      case 'home': { const h = L.home(q); this.mark(q.home.x, q.home.z, `Дом: ${this.full(q)}`); return this.pick(c, 'about_home', { ...v, home: this.homeWords(h), way: L.way(q.home.x, q.home.z, c.vy, null, true) }); }
      case 'age': return this.pick(c, 'about_age', v); case 'family': return F.length ? this.pick(c, 'about_family', { ...v, kin: this.kinList(q, F) }) : this.pick(c, 'about_alone', v);
      case 'friend': { const f = this.list[M.friends[0]]; return f ? this.pick(c, 'about_friend', { ...v, whomI: nameIn(this.full(f), f.female, 4) }) : this.pick(c, 'about_friend_none', v); }
      case 'dream': return this.pick(c, 'about_dream', { ...v, goal: M.goal.t }); case 'fear': return this.pick(c, 'about_fear', { ...v, fear: M.fear.t }); case 'like': return this.pick(c, 'about_like', { ...v, hobby: M.hobby.t, la: this.ware(M.likes[hash01(p.key, q.key) < 0.5 ? 0 : M.likes.length - 1], 2) });
      case 'mind': if (c.M.enemy === q.i) return this.pick(c, 'about_foe', v); if (c.M.love === q.i) return this.pick(c, 'about_love', v); return this.pick(c, 'about_mind', { ...v, trait: traits(q, 2).join(', ') }) + ' ' + this.pick(c, M.tr.warm > 0.52 ? 'person_good' : M.tr.warm < 0.34 ? 'person_bad' : 'person_mid', v, { noq: true });
      default: { if (c.M.enemy === q.i) return this.pick(c, 'about_foe', v); if (c.M.love === q.i && this.chance(0.6)) return this.pick(c, 'about_love', v); if (kin && !/сосед|казарм/.test(kin)) return this.pick(c, 'about_kin', { ...v, kin }) + (q.d < 6 && q.act !== 'sleep' ? ' ' + this.pick(c, 'about_you_there', v) : ''); if (royal) return this.pick(c, 'about_royal', v); const near = Math.hypot(q.x - P.x, q.z - P.z) < 6; const tail = near ? '' : this.r.pick([`Характер: ${traits(q, 1)[0]}.`, `Любит ${M.hobby.t}.`, F.length ? '' : `Живёт од${q.female ? 'на' : 'ин'}.`, /сосед/.test(kin) ? 'Мы соседи.' : '']); return this.pick(c, 'about_who', { ...v, tail: tail || ' ' }) + (near ? ' ' + this.pick(c, 'about_you_there', v) : ''); } }
  }
  kinList(p, F) { const L = F.slice(0, 5).map((q) => { const k = this.lore.kin(p, q).replace(/^(мо[йя]) /, ''); return `${k && k !== 'родня' ? k + ' ' : ''}${q.name}`; }); return this.and(L); }
  and(L) { return L.length < 2 ? L[0] || '' : L.slice(0, -1).join(', ') + ' и ' + L[L.length - 1]; }
  homeWords(h) { return [low(h.title), h.street].filter(Boolean).join(', '); }
  ware(id, k = 0) { return this.lore.ware(id, k); }
  whereMan(c, q, v = this.vq(c, q)) {
    const L = this.lore, P = this.g.player, N = L.now(q), d = Math.hypot(q.x - P.x, q.z - P.z), near = q.d < 11 && Math.abs(q.y - P.y) < 2.5 && (!q.room || q.room === c.p.room); if (near) return this.pick(c, 'person_near', { ...v, way: d < 6 ? undefined : L.way(q.x, q.z, c.vy) }); const w = { ...v, way: L.way(N.x, N.z, c.vy), at: N.at, atc: 'сейчас ' + N.at }; if (N.sleep) { this.mark(q.home.x, q.home.z, `Дом: ${this.full(q)}`); return this.pick(c, 'person_sleep', w); } if (N.go || /дозор|улицах/.test(N.at)) return this.pick(c, 'person_road', w); this.mark(N.x, N.z, this.full(q)); return this.pick(c, 'person_at', w);
  }
  /** Отметить место на карте. */
  mark(x, z, name, key) { this.o?.acts.push({ t: 'mark', x, z, name, key }); }
  act(t, o = {}) { this.o?.acts.push({ t, ...o }); }
  /** Поступок героя словами: «обокрал Марту». */
  deed(c, e) { return low(this.put(c, DEED[e.k].t, this.g.minds.victim(e))); }

  // ---------- темы ----------
  topic(T) { let b = null; for (const t of this.lib.T) { const m = t.re.exec(T.s); if (!m) continue; const n = m[0].replace(/^ \|/, '').trim().length; if (n && (!b || n > b.n || (n === b.n && m.index > b.i))) b = { t, n, i: m.index }; } return b?.t || null; }
  likes(c, id) { return hash01(c.p.key, hashStr('~' + id), 3) < 0.62; }
  /** Мнение о предмете разговора. */
  opine(c, t, o = {}) { c.topic = t; if (o.why && !t.why) return ''; const like = this.likes(c, t.id), used = t.L.filter((q) => c.said.includes(q.id)).length; if (!o.why && used >= t.L.length && this.chance(0.6)) return this.pick(c, 'more_none'); const s = this.pick(c, t.L, {}, { like, why: o.why, quiet: true }); return o.ask && s ? this.pick(c, like ? 'like_yes' : 'like_no') + ' ' + s : s; }

  // ---------- разговор ----------
  /** Житель замечает героя: приветствие, старая обида, новость о нём. */
  begin(p) {
    const g = this.g, c = this.ctx(p), T = g.clock.abs, day = g.clock.day, o = this.o = { text: '', acts: [], sure: true }, fresh = T - c.at > 45, L = []; if (p.act === 'sleep') { c.sleepy = 1; o.text = this.pick(c, 'wake'); this.act('wake'); c.at = T; this.g.minds.event(p, 'wake'); return this.done(c, o); }
    if (!fresh && c.log.length) { o.text = ''; return o; } c.first = !c.R.c; c.again = c.R.d === day; c.at = T; c.rage = 0; if (c.R.r <= -60) { o.text = this.pick(c, 'grudge'); o.end = c.R.r <= -85; return this.done(c, o); }
    const home = g.law.tres && g.city.rooms.cur === p.home.o && p.room; if (home && !g.law.allowed(p.home.o)) { c.q = { k: 'guest', n: c.n }; o.text = this.pick(c, 'guest'); return this.done(c, o); }
    const G = g.guild?.greet?.(this, c); if (G) { c.hi = true; if (c.R.d !== day) { c.R.d = day; g.minds.add(p, 1); } o.text = G; return this.done(c, o); }
    const news = g.minds.news(p); L.push(this.pick(c, 'hello', {}, news ? { noq: true } : {})); c.hi = true; if (c.R.d !== day) { c.R.d = day; g.minds.add(p, 1); }
    if (news) { const D = DEED[news.k], saw = news.w.includes(p.i); L.push(this.pick(c, saw && D.bad ? 'know_seen' : D.bad ? 'know_heard' : 'know_heard_good', { did: this.deed(c, news) })); g.minds.told(p, news); c.q = { k: D.bad ? 'deed' : 'good', n: c.n, e: news.id }; }
    else if (c.R.o && this.chance(0.7)) L.push(this.pick(c, 'debt_ask', { coins: coins(c.R.o) })); else if (!c.first && !c.again && this.chance(0.45)) { const k = c.R.k, i = k.from && /^\d$/.test(k.from) ? LANDS[+k.from] : null, W = []; if (k.from) W.push(['recall_from', i ? { fromk: i.n, fromG: i.g } : { fromG: k.from }]); if (k.like) W.push(['recall_like', { liked: k.like }]); if (/^\S+(?:ть|ться|ти|чь)(?: |$)/.test(k.dream || '')) W.push(['recall_dream', { dreamed: k.dream }]); if (W.length) { const [id, v] = this.r.pick(W); L.push(this.pick(c, id, v)); c.q = { k: 'small', n: c.n }; } }
    o.text = L.filter(Boolean).join(' '); return this.done(c, o);
  }
  done(c, o) { if (o.text && !/^(what|repeat|hmm)/.test(c.id)) c.last = o.text; if (o.text) c.log.push({ who: 1, t: o.text }); if (c.log.length > 60) c.log.shift(); return o; }
  /** По окончаниям глаголов видно, кто герой: «пришла», «рад». */
  gender(T) { const s = T.s; if (/ я (?:[а-я]+ )?(?:пришла|приехала|рада|готова|устала|голодна|согласна|родилась|была|хотела|забыла|потерялась|заблудилась|нашла|купила|сделала|видела|слышала|думала|девушка|женщина|девочка)(?= )/.test(s)) this.g.she = true; else if (/ я (?:[а-я]+ )?(?:пришел|приехал|рад|готов|устал|голоден|согласен|родился|был|хотел|забыл|потерялся|заблудился|нашел|купил|сделал|видел|слышал|думал|парень|мужчина|мужик|мальчик)(?= )/.test(s)) this.g.she = false; }

  /** Ответ на фразу героя. */
  reply(p, raw) {
    const g = this.g, c = this.ctx(p), T = parse(raw, this.lib.V), o = this.o = { text: '', acts: [], sure: true, r0: c.R.r }; c.n++; c.R.c++; c.R.a = Math.round(g.clock.abs); c.at = g.clock.abs; c.log.push({ who: 0, t: String(raw).slice(0, 400) }); this.gender(T); if (c.rage > 0) c.rage--; c.rep = T.s === c.prev && T.n ? c.rep + 1 : 0; c.prev = T.s; const pend = c.q && c.n - c.q.n <= 2 ? c.q : null; const G = T.n && p.act !== 'sleep' ? g.guild?.hear?.(this, c, T, raw) : ''; if (G) { c.q = null; o.text = G; o.dr = Math.round(c.R.r - o.r0); return this.done(c, o); } c.q = null; const L = [];
    if (!T.n) L.push(this.pick(c, 'hmm')); else if (read(T).all.some((q) => q.id === 'icare')) { L.push(this.pick(c, 'icare')); o.care = true; }
    else { const a = pend ? answerTo(this, c, pend, T) : ''; if (a) L.push(a); else if (c.rep >= 2 && !pend) { L.push(this.pick(c, 'repeat')); } else { if (T.loud && this.chance(0.5) && c.R.r < 40) L.push(this.pick(c, 'loud')); for (const S of this.sentences(T)) { if (L.length > 2) break; for (const t of this.one(c, S)) if (t && L.length < 4) L.push(t); } } }
    if (!L.length) { o.sure = false; L.push(this.lost(c, T)); } o.text = L.filter(Boolean).join(' '); if (o.text.length > 420 && L.length > 1) o.text = L.slice(0, 2).join(' '); this.lead(c, o); o.dr = Math.round(c.R.r - o.r0); return this.done(c, o);
  }
  /** Фраза не понята: переспросить, поддержать рассказ или зацепиться за слово — но не молчать. */
  lost(c, T) {
    const V = this.lib.V, ok = T.w.filter((w) => /^[а-я]{3,}$/.test(w) && V.known(w)); if (!ok.length) return this.pick(c, 'gibberish', { raw: T.raw.trim().slice(0, 24) }); if (T.q || / (?:почему|зачем|сколько|когда|какой|какая|какое|какие|чей|чья|кто|где|куда|откуда|отчего)(?= )/.test(T.s)) return this.pick(c, 'dunno'); if (T.n >= 3 && / (?:я|мы|мне|нам|у меня|мой|моя|мои|мое|мою)(?= )/.test(T.s)) { c.q = { k: 'small', n: c.n }; return this.pick(c, 'listen'); }
    for (let i = ok.length - 1; i >= 0; i--) { const x = this.lib.nom.get(stem(ok[i])); if (x && x.length > 3) return this.pick(c, 'echo', { x }); } return this.pick(c, 'nothing');
  }
  /** Предложения по отдельности: у каждого свой смысл. */
  sentences(T) { const L = []; let a = 0; const s = T.s; for (const m of s.matchAll(/ \??\|(?= |$)/g)) { const t = s.slice(a, m.index + m[0].length); a = m.index + m[0].length; const w = t.replace(/[?|]/g, ' ').trim().split(/\s+/).filter(Boolean); if (w.length) L.push({ ...T, s: ' |' + t.replace(/^ ?\|/, '') + ' ', w, n: w.length, q: /\?\|$/.test(t) }); } return L.slice(0, 5); }
  /** Одно предложение: намерения по порядку, затем предмет разговора, затем общий ответ. */
  one(c, T) {
    const R = read(T), out = [], tried = new Set(), strong = R.list.filter((q) => !WEAK.has(q.id)), real = strong.filter((q) => !SMALL.has(q.id)); const run = (q) => { tried.add(q.id); const f = H[q.id], t = f ? f(this, c, q, T) : this.lib.B.has(q.id) ? this.pick(c, q.id) : ''; if (t) { c.at0 = q.id; out.push(t); } return !!t; }; this.many = strong.length > 1; if (T.foul && !strong.some((q) => ['insult', 'threat', 'goaway', 'shutup', 'lewd'].includes(q.id))) { out.push(H.foul(this, c, T)); return out; }
    const wild = this.lore.thing(T); if (wild && WILD.has(wild.k) && SEEK.test(T.s)) { out.push(this.aboutThing(c, wild.k)); return out; }
    let hit = false; for (const q of strong) { if (out.length > 2) break; if (run(q) && !SMALL.has(q.id)) hit = true; } if (hit) { const w = out.length < 3 && R.list.find((q) => q.id === 'where' && !tried.has(q.id)); if (w && (this.lore.place(T) || this.lore.craft(T) || this.lore.thing(T) || this.whom(c, T, false))) { tried.add('where'); const t = H.where(this, c, w, T); if (t) out[strong[0].a < w.a ? 'push' : 'unshift'](t); } return out; } if (strong.length && !real.length && T.n <= (strong.some((q) => q.id === 'sorry') ? 7 : 3) + strong.reduce((a, q) => a + q.text.split(' ').length, 0) - 1) return out;
    for (const q of R.all) { if (tried.has(q.id) || WEAK.has(q.id) || SMALL.has(q.id)) continue; if (run(q)) return out; } const weak = R.list.filter((q) => WEAK.has(q.id)).concat(R.all.filter((q) => WEAK.has(q.id) && !R.list.includes(q))).sort((a, b) => b.w - a.w), t = this.free(c, T, weak, tried); if (t) out.push(t); return out;
  }
  /** Фраза без ясного намерения: о ком она, о чём, и что на это сказать. */
  free(c, T, weak, tried) {
    const ids = weak.map((q) => q.id), has = (...k) => k.some((x) => ids.includes(x)); for (const q of weak) { if (tried.has(q.id)) continue; tried.add(q.id); const f = H[q.id], t = f ? f(this, c, q, T) : ''; if (t) return t; } const man = this.whom(c, T); if (man && !(man === c.p && T.n > 2 && !T.q)) { c.topic = null; return this.about(c, man, this.aspect(T)); }
    const t = this.topic(T); if (t) { const ask = has('doyoulike') && t.L.every((q) => !/^(Да|Нет)\b/.test(q.t)), why = has('whyq', 'why'), s = this.opine(c, t, { ask, why }) || (why ? '' : this.opine(c, t)); if (s) return s; }
    const place = this.lore.place(T); if (place) return this.aboutPlace(c, place); const land = this.lore.land(T); if (land >= 0) return H.land(this, c, land); const job = this.lore.craft(T); if (job) return this.aboutCraft(c, job.k); const it = this.lore.thing(T); if (it) return this.aboutThing(c, it.k);
    const x = this.unknown(T); if (x) { const w = this.g.minds.word(c.p, x); if (w) return this.pick(c, w.own ? 'taught' : 'taught_other', { x, y: w.y }); if (/^[^аеиоуыэюя]{4,}$|([а-я]{2,3})\1{2,}/.test(x)) return this.pick(c, 'gibberish', { raw: x }); c.q = { k: 'learn', n: c.n, x }; return this.pick(c, 'unknown', { x }); }
    for (const q of weak) { const f = G[q.id], s = f ? f(this, c, q, T) : this.lib.B.has(q.id) ? this.pick(c, q.id) : ''; if (s) { this.o.sure = false; return s; } } return '';
  }
  /** Слово, которого в этом мире не знают. */
  unknown(T) { const K = this.lib.K; let b = null; for (const w of T.w) if (w.length > 3 && !/\d/.test(w) && !K.known(w) && !this.lore.names.has(w)) b = w; if (!b) return ''; return this.lib.nom.get(stem(b)) || b; }
  aboutPlace(c, q) { const v = { what: q.name, text: q.text || '', way: this.lore.way(q.x, q.z, c.vy, q) }; if (this.lore.dist(q) > 30) this.mark(q.x, q.z, q.name, q.id); return q.text && this.chance(0.8) ? this.pick(c, 'place_about', v) : this.pick(c, 'way', v); }
  aboutCraft(c, k) { const m = this.lore.master(k, c.p); if (!m) return ''; c.who = m.i; const v = this.vq(c, m); if (like(c.p.trade) === k && c.p.first !== false) return this.pick(c, 'itsyou'); this.mark(m.home.x, m.home.z, this.full(m)); return this.pick(c, 'craft_about', { ...v, trade: v.job, way: this.lore.way(m.home.x, m.home.z, c.vy) }); }
  aboutThing(c, k) { const w = this.lore.wares(c.p), what = this.ware(k), s = this.lore.seller(k); if (WILD.has(k) && !w?.includes(k)) return this.pick(c, 'wild_' + k, {}); if (w?.includes(k)) { c.q = { k: 'trade', n: c.n }; return this.pick(c, 'thing_mine', { what }); } if (!s || this.chance(0.35)) return this.pick(c, 'thing_plain', { what }); c.who = s.p.i; const v = this.vq(c, s.p); this.mark(s.x, s.z, this.full(s.p)); return this.pick(c, 'thing_about', { ...v, what, way: this.lore.way(s.x, s.z, c.vy) }); }

  /** Житель сам поддерживает разговор: спрашивает имя, расспрашивает, говорит приятное. */
  lead(c, o) {
    const R = c.R, M = c.M, p = c.p; if (o.end || c.q || o.care || R.r < -10 || /\?/.test(o.text) || o.text.length > 230 || p.act === 'sleep' || c.n - (c.led ?? -9) < 3) return; const talky = 0.1 + M.tr.talk * 0.16 + M.tr.curious * 0.14; if (!o.push && !this.chance(c.n < 2 ? talky * 0.8 : talky * 1.25)) return; const L = []; if (!R.k.n && !c.asked.name) L.push('name', 'name', 'name'); for (const k of ['from', 'job', 'like', 'family', 'dream', 'city']) if (!R.k[k === 'family' ? 'fam' : k] && !c.asked[k]) L.push(k); if (!c.asked.day && this.g.clock.min > 1020) L.push('day'); if (R.c > 25 && !c.asked.long) L.push('long'); if (M.kid) L.splice(0, L.length, ...L.filter((k) => ['name', 'from', 'like', 'job'].includes(k)));
    c.led = c.n; if (R.r >= 45 && this.chance(0.3) && !c.asked.nice) { c.asked.nice = 1; o.text += ' ' + this.pick(c, 'compliment'); return; } if (!L.length) return; const k = this.r.pick(L); c.asked[k] = 1; const s = this.pick(c, k === 'name' ? 'askname' : 'ask_' + k); if (!s) return; o.text += ' ' + s; c.q = { k: k === 'long' ? 'small' : k, n: c.n };
  }
  /** Подсказки: что герой может сказать прямо сейчас одним касанием. */
  quick(p) {
    const c = this.ctx(p), g = this.g, L = [], q = c.q && c.n - c.q.n <= 2 ? c.q : null, W = this.lore.wares(p), M = c.M, r = c.R.r, she = this.she, has = (k) => c.log.some((x) => !x.who && x.t === k), add = (...s) => { for (const x of s) if (x && !L.includes(x)) L.push(x); };
    if (p.act === 'sleep' && !(p.up > g.clock.abs)) return ['Проснись!', 'Спи дальше, прости']; const G = g.guild?.chips?.(p), keep = new Set(G?.first); if (G?.only) return G.only; if (keep.size && !q) add(...keep); if (q) add(...(QUICK[q.k]?.(this, c, q) || [])); if (q && ['guest', 'rps', 'riddle', 'guess', 'rent', 'quest', 'bribe', 'giveback'].includes(q.k)) return L.slice(0, 5); add(...keep);
    if (p.ask?.k === 'follow') add('Подожди здесь', 'Можешь идти домой'); else if (p.ask?.k === 'stay') add('Идём дальше', 'Можешь идти домой'); const T = g.tasks?.of(p), B = g.tasks?.to(p); if (B) add('Держи письмо'); else if (T?.kind === 'item' && g.tasks.ready(T)) add(`Вот, я ${she ? 'принесла' : 'принёс'}, что ты просил${p.female ? 'а' : ''}`); if (c.R.o && g.bag.coins >= c.R.o) add('Возвращаю долг'); if (c.id.startsWith('hello') || c.n < 2) add('Как дела?'); if (r <= -12) add(she ? 'Прости меня, я была неправа' : 'Прости меня, я был неправ');
    if (p.job === 'innkeeper') add('Хочу снять комнату'); if (!M.kid && g.bag.slots.some((s) => s?.w)) { const f = g.trade?.fence(); if (f === p) add('Возьмёшь краденое?'); else if (f && (p.job === 'innkeeper' || r >= 20)) add('Кому сбыть краденое?'); } if (W && openShop(this, p) === 'yes') add('Покажи товар', c.R.disc === g.clock.day ? '' : 'Сделаешь скидку?'); if (!T && r > -10 && !p.own) add('Есть для меня дело?'); if (M.kid) add('Во что ты играешь?', 'Давай играть!', 'Загадай загадку'); else add('Что нового в городе?', 'Расскажи о себе'); if (c.who !== null && this.list[c.who] && this.list[c.who] !== p) add(`А что за человек ${this.list[c.who].name}?`);
    if (!M.kid && r >= 18 && !p.ask) add('Пойдём со мной'); if (r >= 16 && !M.kid) add('О чём ты мечтаешь?'); add(...this.idea(c)); return L.filter((x) => keep.has(x) || !has(x) || /^(Покажи товар|Подожди|Идём|Можешь|Есть для)/.test(x)).slice(0, 6);
  }
  /** Ещё несколько идей, каждый раз другие. */
  idea(c) { const p = c.p, L = ['Расскажи анекдот', 'Спой что-нибудь', 'Расскажи про город', 'Что посмотреть в городе?', 'Где можно поесть?', 'Как зовут правителя?', 'Расскажи историю', 'Сыграем в кости?', 'Что думаешь о погоде?', 'Чего ты боишься?', 'Кто твой лучший друг?', 'Дай совет', 'Кто я, по-твоему?']; if (['guard', 'sergeant'].includes(p.job)) L.push('Всё ли спокойно?', 'Какие у вас законы?'); if (p.trade && !c.M.kid) L.push('Расскажи о своём ремесле', 'Трудная у тебя работа?'); return [0, 1, 2].map((i) => L[Math.floor(hash01(p.key, c.n, i, 5) * L.length)]); }
  /** Кто-то рядом слышит разговор героя с другим. */
  crowd(p, raw) { const c = this.ctx(p); this.o = { text: '', acts: [] }; const s = this.pick(c, 'crowd'); return s; }
}
void LANDS;
