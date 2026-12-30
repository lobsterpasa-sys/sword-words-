import { hash01, hashStr } from '../core/rng.js';
import { clamp } from '../core/math.js';
import { ITEMS, KINDS, coins } from './items.js';
import { BELT, cleanStack, make, put } from './bag.js';
import { TEXTS } from '../world/texts.js';
import { SELL } from '../talk/lore.js';
import { like, openTo } from '../world/names.js';

// Торговля. У каждого продавца свой товар на день, свой кошель и свои цены: по стране, спросу, нраву и отношению к герою.
// Что в одной стране дёшево, в другой ценится — на этом живут купцы.

const ROWS = 16;
/** Чем страна богата (дёшево) и чего ей не хватает (дорого). Порядок стран: Эстерхолд, Вальдмар, Тирнвальд, Сахрим, Лорентия. */
const LOCAL = [
  ['bread flour bun pie apple wool cheese ham egg milk shoe', 'spice salt dates wine mirror fur'], ['ore ingot coal nails hammer axe pick sword dagger mace shield knife shoe', 'grapes wine dates spice berries apple pear flour cloth beads'], ['honey herbs mushroom berries fur bow arrows wax mead potion tonic nuts leather', 'salt ingot nails sword knife spice wine mirror goblet'], ['spice dates soap ink cloth comb ruby sapphire emerald quill book', 'fur leather honey apple berries ham bow shield ore wool'], ['dryfish salt rope wine grapes mirror beads goblet necklace brooch rod juice', 'flour wool fur coal ore herbs mead honey cheese'],
].map((q) => q.map((s) => new Set(s.split(' '))));
/** Что скупщик гильдии ценит выше другого: у каждой гильдии свои вкусы. */
const TASTE = Object.fromEntries(Object.entries({ kramer: 'ore ingot coal nails hammer axe pick saw shears knife sword dagger mace shield bow arrows whet rope leather boots shoe wood', emma: 'ring goldring beads necklace brooch goblet stick ruby sapphire emerald cloth shawl hat gloves mirror comb book quill wine spice doll', barto: 'herbs mint chamomile yarrow nettle moonwort arnica mushroom berries nuts honey potion tonic book ink pipe bell dice fur hare seeds wax' }).map(([k, s]) => [k, s.split(' ')]));
/** Кто берёт любой товар. */
const ANY = new Set(['merchant', 'spicer', 'captain', 'banker']);

const STALLS = { veg: 'Овощи и яйца', fruit: 'Фрукты и ягоды', cloth: 'Ткани', pottery: 'Посуда', fish: 'Рыба', tools: 'Инструменты', spice: 'Пряности', cheese: 'Сыр и молоко', carver: 'Резьба по дереву', herbalist: 'Травы и настои', bowyer: 'Луки и стрелы', furrier: 'Меха', basketer: 'Плетёнки и дары леса', beekeeper: 'Мёд и воск', baker: 'Хлеб', wildherb: 'Лесные травы', sweet: 'Сладости', rug: 'Ковры и ткани', shoe: 'Обувь и кожа', lamp: 'Лампы', scroll: 'Свитки и книги', perfume: 'Ароматы' };

export class Trade {
  constructor(g) { this.g = g; this.S = {}; }
  /** Лавка на сегодня: товар, кошель, сколько уже продано героем. */
  shop(p) {
    const g = this.g, d = g.clock.day, old = this.S[p.i]; if (old && old.d === d) return old; const W = g.talk.lore.wares(p) || [], h = (id, n) => hash01(p.key, d, hashStr(id) + n), L = []; for (const id of W) { const I = ITEMS[id]; if (!I) continue; if (id === 'book') { const n = TEXTS.book.length, k = Math.floor(h(id, 1) * n); for (let i = 0; i < 3; i++) { const q = TEXTS.book[(k + i * 7) % n]; L.push(make(id, 1, { t: q.t, b: q.b, c: (k + i) % 5 })); } continue; } const cheap = I.p <= 3 ? 5 : I.p <= 9 ? 3 : I.p <= 30 ? 1.6 : 1, n = Math.max(I.p > 60 ? 0 : 1, Math.round(cheap * (0.5 + h(id, 2) * 1.3) * (I.st > 1 ? 1.4 : 0.8))); if (n && L.length < ROWS - 1) L.push(make(id, Math.min(n, I.st))); }
    for (const s of old?.L || []) if (s?.own && L.length < ROWS - 2 && h(s.id, 9) > 0.4) L.push({ ...s, own: undefined }); // купленное у героя ещё лежит
    const purse = Math.round((ANY.has(like(p.trade)) || ANY.has(p.trade) || p.job === 'gbuyer' ? 130 : p.job === 'innkeeper' ? 90 : 45) * (0.7 + h('m', 3) * 0.7) * (0.75 + (p.rich ?? 0.4) * 0.8) * (this.fence() === p ? 1.9 : 1)); while (L.length < ROWS) L.push(null); L.length = ROWS; return (this.S[p.i] = { d, L, m: purse, b: {} });
  }
  /** Во что вещь ценится здесь. */
  worth(id) { const [cheap, dear] = LOCAL[this.g.realm.i] || LOCAL[0]; return ITEMS[id].p * (cheap.has(id) ? 0.72 : dear.has(id) ? 1.45 : 1); }
  /** Насколько продавец уступчив: друзьям дешевле, недругам дороже. */
  mood(p) { const q = this.g.minds.of(p), M = this.g.minds.man(p); return clamp(1.12 - q.r * 0.0025 + (M.tr.greed - 0.5) * 0.12 - (q.disc === this.g.clock.day ? 0.13 : 0), 0.82, 1.45); }
  buy(p, s) { return Math.max(1, Math.round(this.worth(s.id) * this.mood(p))); }
  /** Скупщик краденого: самый прижимистый и наименее честный купец столицы. Один на город, всегда один и тот же. */
  fence() {
    const g = this.g, c = g.city, L = g.people?.list; if (!c || !L?.length) return null; if (c.fence !== undefined) return c.fence; const t = c.plan.marks?.tavern, tv = t?.rect || t; let b = null, bs = -1e9;
    for (const p of L) { if (like(p.trade) !== 'merchant' || p.first === false || p.child || p.age < 25 || p.job !== 'shop' || /[ ,«]/.test(p.role || '') || p.fix || p.stall || !p.house || p.house.special) continue; const T = g.minds.man(p).tr, s = T.greed - T.honest * 1.4 - (tv ? Math.hypot(p.home.x - tv.x, p.home.z - tv.z) / 260 : 0); if (s > bs) { bs = s; b = p; } }
    if (b) b.house.open = [8, 21]; return (c.fence = b);
  }
  /** На улице при страже скупщик краденого не возьмёт. */
  watched(p) { return !p.room && this.g.people.shown.some((q) => (q.job === 'guard' || q.job === 'sergeant') && Math.hypot(q.x - p.x, q.z - p.z) < 9 && Math.abs(q.y - p.y) < 3); }
  /** Что сегодня в особой цене у скупщика гильдии. */
  hot(p) { const L = TASTE[p.g], d = this.g.clock.day; return L ? [0, 1, 2].map((i) => L[Math.floor(hash01(p.key, d, 81 + i) * L.length)]) : []; }
  /** Берёт ли продавец такую вещь и за какую долю цены. 0 — не берёт. */
  takes(p, s) {
    const I = ITEMS[s.id]; if (!I || I.k === 'money') return 0; if (p.job === 'gbuyer') return s.w || s.id === 'letter' || s.id === 'parcel' ? 0 : ((TASTE[p.g].includes(s.id) ? 0.72 : 0.5) + (this.g.guild?.is?.(p.guild) ? 0.08 : 0)) * (this.hot(p).includes(s.id) ? 1.35 : 1); if (s.w) return this.fence() === p ? 0.35 : 0; if (s.id === 'letter' || (s.id === 'flask' && I.p > 0 && p.trade !== 'merchant')) return 0; const W = this.g.talk.lore.wares(p) || [], T = like(p.trade), own = W.includes(s.id) || SELL[T]?.split(' ').includes(s.id), kin = W.some((id) => ITEMS[id]?.k === I.k), any = ANY.has(p.trade) || ANY.has(T), food = p.job === 'innkeeper' && (I.k === 'food' || I.k === 'drink'), k = own ? 0.62 : food ? 0.56 : any ? 0.5 : kin ? 0.42 : 0; return k;
  }
  /** Цена за одну вещь, если таких сегодня уже продано sold штук. */
  cost(p, s, sold) { const I = ITEMS[s.id], k = this.takes(p, s); if (!k) return 0; const v = (I.p ? this.worth(s.id) : 6) * k * (2 - this.mood(p)) * Math.pow(s.w ? 0.96 : 0.93, sold); return v < 0.5 ? (s.w ? 1 : I.p ? (sold > 6 ? 0 : 1) : 0) : Math.max(1, Math.floor(v + 0.25)); }
  /** Сколько дадут за вещь; 0 — не берут. */
  sell(p, s) { return this.takes(p, s) ? this.cost(p, s, this.shop(p).b[s.id] || 0) : 0; }
  /** Сбыть разом всё краденое из рюкзака; вещи на поясе остаются. go — продать, иначе только посчитать. */
  bulk(p, go) {
    const B = this.g.bag, S = this.shop(p), b = { ...S.b }; let m = S.m, sum = 0, n = 0, left = 0;
    for (let i = BELT; i < B.slots.length; i++) { const s = B.slots[i]; if (!s?.w) continue; const N = s.n; let k = 0; while (k < N) { const v = this.cost(p, s, b[s.id] || 0); if (!v || v > m) break; m -= v; sum += v; b[s.id] = (b[s.id] || 0) + 1; k++; } n += k; left += N - k; if (go && k) B.takeAt(i, k); }
    if (go && n) { S.m = m; S.b = b; B.gain(sum); this.deal(p, sum); } return { n, sum, left };
  }
  /** Ближайший, кто купит вещь; без id — тот, кто берёт всё. */
  buyer(id, me) {
    const g = this.g, P = g.player, L = g.talk.lore; let b = null, bd = 1e9; for (const p of g.people.list) { if (p === me || p.child || p.first === false && !p.stall || !L.wares(p)) continue; if (id ? !this.takes(p, { id, n: 1 }) : !(ANY.has(p.trade) || ANY.has(like(p.trade)))) continue; if (!p.stall && !p.fix && p.job !== 'innkeeper' && !openTo(p.trade)) continue; const at = p.stall || p.fix || p.home; if (!at) continue; const d = Math.hypot(at.x - P.x, at.z - P.z); if (d < bd) { bd = d; b = { p, x: at.x, z: at.z }; } } return b;
  }
  /** Открыть лавку. id — о какой вещи спрашивали. */
  open(p, o = {}) {
    const g = this.g, this_ = this; if (g.minds.of(p).r <= -40) { g.ui.chat.start(p); g.ui.chat.note(`${p.name} не хочет с вами торговать.`); return; } p.met = true; const S = this.shop(p), ui = g.ui, no = (t) => { ui.toast(t, '', 2.6 + t.length * 0.03); g.audio.ui('tick'); }, fence = () => this.fence() === p, shop = {
      title: p.stall ? STALLS[p.stall.kind2] || 'Лавка' : (p.job === 'gbuyer' ? 'Скупка добычи' : p.job === 'gcook' ? 'Кухня гильдии' : p.job === 'innkeeper' ? 'Трактир' : p.home?.title && p.home.o?.house?.trade ? p.home.title : 'Торг'), L: S.L, who: `${g.people.fullTitle(p)}`, get note() { const hot = g.bag.slots.some((s) => s?.w), top = p.job === 'gbuyer' ? [...new Set(this_.hot(p))].map((id) => ITEMS[id].n.toLowerCase()).join(', ') : ''; return `В кошеле продавца: ${coins(S.m)}.${top ? ` Сегодня в особой цене: ${top}.` : ''}${g.minds.of(p).disc === g.clock.day ? ' Вам сегодня уступают в цене.' : ''}${!hot ? '' : fence() ? ' Краденое (с красной точкой) здесь берут за треть цены.' : ' Краденое (с красной точкой) здесь не возьмут.'}`; }, buy: (s) => this.buy(p, s), sell: (s) => this.sell(p, s), first: o.id ? S.L.findIndex((s) => s?.id === o.id) : -1,
      tell: (s, mine) => { const I = ITEMS[s.id], v = mine ? this.sell(p, s) : this.buy(p, s); return mine ? (s.w && !v ? 'Краденое здесь не возьмут. Спросите в трактире, кто его скупает.' : s.w ? `Дадут ${coins(v, 'a')}${s.n > 1 ? ' за штуку' : ''}. За краденое платят меньше.` : v ? `Дадут ${coins(v, 'a')}${s.n > 1 ? ' за штуку' : ''}. ${this.rate(s.id)}` : `${p.name} такое не покупает.`) : `${coins(v)}${s.n > 1 ? ' за штуку' : ''}. ${this.use(I)}${this.rate(s.id)}`; },
      doBuy: (s, n, i) => { n = Math.min(n, s.n); const v = this.buy(p, s); if (g.bag.coins < v) { no('Не хватает монет'); return; } n = Math.min(n, Math.floor(g.bag.coins / v)); const left = g.bag.add({ ...s, n, own: undefined }), k = n - left; if (!k) { no('Рюкзак полон'); return; } g.bag.pay(v * k); S.m += v * k; s.n -= k; if (s.n <= 0) S.L[i] = null; this.deal(p, v * k); if (left) no('Больше в рюкзак не влезло'); g.audio.ui('coin'); },
      doSell: (s, n, i) => { if (s.w && fence() && this.watched(p)) { no(`${p.name}: «Не при страже! Отойдём или зайдите ко мне домой»`); return; } let k = 0, sum = 0; n = Math.min(n, s.n); const q = { ...s, n: 1 }; while (k < n) { const v = this.sell(p, s); if (!v || S.m < v) break; S.m -= v; sum += v; S.b[s.id] = (S.b[s.id] || 0) + 1; k++; } if (!k) { no(this.sell(p, s) ? `${p.name}: «Мой кошель пуст. Приходите завтра»` : `${p.name}: «Это мне ни к чему»`); return; } g.bag.takeAt(i, k); if (!s.w) put(S.L, { ...q, n: k, own: 1 }); g.bag.gain(sum); this.deal(p, sum); if (k < n) no(`${p.name}: «На остальное монет не хватит»`); g.audio.ui('coin'); },
      extra: (refresh, done) => { const c = g.minds.of(p), D = fence() ? this.bulk(p) : null, X = D?.n ? [{ t: `Сбыть всё из рюкзака: ${coins(D.sum)}`, i: 'coin', main: true, f: () => { if (this.watched(p)) { no(`${p.name}: «Не при страже! Отойдём или зайдите ко мне домой»`); return; } const r = this.bulk(p, true); done?.(); ui.toast(`${p.name}: «${r.left ? `Беру на ${coins(r.sum, 'a')}. На остальное не хватит, приходите завтра` : `Беру всё разом, ${coins(r.sum)}. Откуда вещи, не спрашиваю`}»`, 'good', 5); g.audio.ui('coin'); refresh(); } }] : []; return c.disc === g.clock.day || c.no === g.clock.day ? X : [...X, { t: 'Поторговаться', f: () => { const r = g.talk.reply(p, 'Уступишь в цене?'); if (c.disc !== g.clock.day) c.no = g.clock.day; ui.toast(`${p.name}: «${r.text}»`, c.disc === g.clock.day ? 'good' : '', 3.5 + r.text.length * 0.04); g.audio.speak(p, r.text); refresh(); } }]; },
      onClose: (moved) => { if (moved) { g.save('auto'); g.ui.chat.idle = 0; } },
    }; ui.open('bag', { shop });
  }
  use(I) { const L = []; for (const [k, t] of [['f', 'сытость'], ['w', 'вода'], ['hp', 'здоровье'], ['e', 'силы']]) if (I[k] && I.id !== 'flask') L.push(`${t} ${I[k] > 0 ? '+' : '−'}${Math.abs(I[k])}`); return L.length ? cap(L.join(', ')) + '. ' : KINDS[I.k] + '. '; }
  /** Дёшево это здесь или дорого. */
  rate(id) { const [cheap, dear] = LOCAL[this.g.realm.i] || LOCAL[0], G = this.g.realm.landOf; return cheap.has(id) ? `Для ${G} дёшево: в других странах дадут больше.` : dear.has(id) ? `Для ${G} редкость, цена высокая.` : ''; }
  /** Честная сделка чуть сближает, но не больше раза в день. */
  deal(p, v) { const g = this.g, q = g.minds.of(p); g.stats.trade = (g.stats.trade || 0) + v; g.dirtySince += 2; if (q.deal !== g.clock.day) { q.deal = g.clock.day; g.minds.add(p, v > 20 ? 2 : 1); } }
  data() { const o = {}, d = this.g.clock.day; for (const i in this.S) { const s = this.S[i]; if (d - s.d < 2) o[i] = { d: s.d, m: s.m, b: s.b, L: s.L.filter(Boolean) }; } return o; }
  load(d) { this.S = {}; for (const i in d || {}) { const s = d[i], L = s.L.map((q) => ({ ...q })); while (L.length < ROWS) L.push(null); L.length = ROWS; this.S[i] = { d: s.d, m: s.m, b: { ...s.b }, L }; } }
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** Лавки из файла: только настоящие вещи и разумные числа. */
export function cleanShops(d) {
  const o = {}, num = (v, b) => (Number.isFinite(+v) ? clamp(Math.round(+v), 0, b) : 0); if (d && typeof d === 'object') for (const i of Object.keys(d).slice(0, 60)) { const s = d[i]; if (!/^\d{1,4}$/.test(i) || !Array.isArray(s?.L)) continue; const b = {}; for (const k of Object.keys(s.b && typeof s.b === 'object' ? s.b : {}).slice(0, 60)) if (ITEMS[k]) b[k] = num(s.b[k], 999); o[i] = { d: num(s.d, 1e6), m: num(s.m, 1e6), b, L: s.L.slice(0, ROWS).map((q) => { const c = cleanStack(q); if (c && q.own) c.own = 1; return c; }).filter(Boolean) }; } return o;
}
