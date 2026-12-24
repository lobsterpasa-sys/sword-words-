import { hash01, hashStr } from '../core/rng.js';
import { clamp } from '../core/math.js';
import { ITEMS, KINDS, coins, plural } from './items.js';
import { make, put } from './bag.js';
import { TEXTS } from '../world/texts.js';
import { SELL } from '../talk/lore.js';
import { like } from '../world/names.js';
import { low } from '../core/ru.js';

// Торговля. У каждого продавца свой товар на день, свой кошель и свои цены: по стране, спросу, нраву и отношению к герою.
// Что в одной стране дёшево, в другой ценится — на этом живут купцы.

const ROWS = 20;
/** Чем страна богата (дёшево) и чего ей не хватает (дорого). Порядок стран: Эстерхолд, Вальдмар, Тирнвальд, Сахрим, Лорентия. */
const LOCAL = [
  ['bread flour bun pie apple wool cheese ham egg milk shoe', 'spice salt dates wine glassware mirror fur'], ['ore ingot coal nails hammer axe pick sword dagger mace shield knife shoe', 'grapes wine dates spice berries apple pear flour cloth beads'], ['honey herbs mushroom berries fur bow arrows wax mead potion tonic nuts leather', 'salt ingot nails sword knife spice wine mirror goblet'], ['spice dates soap ink cloth comb ruby sapphire emerald quill book', 'fur leather honey apple berries ham bow shield ore wool'], ['dryfish salt rope wine grapes mirror beads goblet necklace brooch rod juice', 'flour wool fur coal ore herbs mead honey cheese'],
].map((q) => q.map((s) => new Set(s.split(' '))));
/** Кто берёт любой товар. */
const ANY = new Set(['merchant', 'spicer', 'captain', 'banker']);

export class Trade {
  constructor(g) { this.g = g; this.S = {}; }
  /** Лавка на сегодня: товар, кошель, сколько уже продано героем. */
  shop(p) {
    const g = this.g, d = g.clock.day, old = this.S[p.i]; if (old && old.d === d) return old; const W = g.talk.lore.wares(p) || [], h = (id, n) => hash01(p.key, d, hashStr(id) + n), L = []; for (const id of W) { const I = ITEMS[id]; if (!I) continue; if (id === 'book') { const n = TEXTS.book.length, k = Math.floor(h(id, 1) * n); for (let i = 0; i < 3; i++) { const q = TEXTS.book[(k + i * 7) % n]; L.push(make(id, 1, { t: q.t, b: q.b, c: (k + i) % 5 })); } continue; } const cheap = I.p <= 3 ? 5 : I.p <= 9 ? 3 : I.p <= 30 ? 1.6 : 1, n = Math.max(I.p > 60 ? 0 : 1, Math.round(cheap * (0.5 + h(id, 2) * 1.3) * (I.st > 1 ? 1.4 : 0.8))); if (n) put2(L, make(id, Math.min(n, I.st > 1 ? 24 : 2))); }
    for (const s of old?.L || []) if (s?.own && L.length < ROWS - 2 && h(s.id, 9) > 0.4) L.push({ ...s, own: undefined }); // купленное у героя ещё лежит
    const purse = Math.round((ANY.has(like(p.trade)) || ANY.has(p.trade) ? 130 : p.job === 'innkeeper' ? 90 : 45) * (0.7 + h('m', 3) * 0.7) * (0.75 + (p.rich ?? 0.4) * 0.8)); while (L.length < ROWS) L.push(null); L.length = ROWS; return (this.S[p.i] = { d, L, m: purse, b: {} });
  }
  /** Во что вещь ценится здесь. */
  worth(id) { const [cheap, dear] = LOCAL[this.g.realm.i] || LOCAL[0]; return ITEMS[id].p * (cheap.has(id) ? 0.72 : dear.has(id) ? 1.45 : 1); }
  /** Насколько продавец уступчив: друзьям дешевле, недругам дороже. */
  mood(p) { const q = this.g.minds.of(p), M = this.g.minds.man(p); return clamp(1.12 - q.r * 0.0025 + (M.tr.greed - 0.5) * 0.12 - (q.disc === this.g.clock.day ? 0.13 : 0), 0.82, 1.45); }
  buy(p, s) { return Math.max(1, Math.round(this.worth(s.id) * this.mood(p))); }
  /** Сколько дадут за вещь; 0 — не берут. */
  sell(p, s) {
    const I = ITEMS[s.id], S = this.shop(p); if (!I || I.k === 'money' || s.w || s.id === 'letter' || (s.id === 'flask' && I.p > 0 && p.trade !== 'merchant')) return 0; const W = this.g.talk.lore.wares(p) || [], T = like(p.trade), own = W.includes(s.id) || SELL[T]?.split(' ').includes(s.id), kin = W.some((id) => ITEMS[id]?.k === I.k), any = ANY.has(p.trade) || ANY.has(T), food = p.job === 'innkeeper' && (I.k === 'food' || I.k === 'drink'), k = own ? 0.62 : food ? 0.56 : any ? 0.5 : kin ? 0.42 : 0; if (!k) return 0;
    const sold = S.b[s.id] || 0, v = this.worth(s.id) * k * (2 - this.mood(p)) * Math.pow(0.93, sold); return v < 0.5 ? (I.p ? (sold > 6 ? 0 : 1) : 0) : Math.max(1, Math.floor(v + 0.25));
  }
  /** Открыть лавку. id — о какой вещи спрашивали. */
  open(p, o = {}) {
    const g = this.g, S = this.shop(p), ui = g.ui, shop = {
      title: p.stall?.title || (p.job === 'innkeeper' ? 'Трактир' : p.home?.title && p.home.o?.house?.trade ? p.home.title : 'Торг'), L: S.L, who: `${g.people.fullTitle(p)}`, hint: '', get note() { return `В кошеле продавца: ${coins(S.m)}.`; }, buy: (s) => this.buy(p, s), sell: (s) => this.sell(p, s), first: o.id ? S.L.findIndex((s) => s?.id === o.id) : -1,
      tell: (s, mine) => { const I = ITEMS[s.id], v = mine ? this.sell(p, s) : this.buy(p, s); return mine ? (s.w ? 'Краденое здесь не возьмут.' : v ? `Дадут ${coins(v)}${s.n > 1 ? ' за штуку' : ''}. ${this.rate(s.id)}` : `${p.name} такое не покупает.`) : `${coins(v)}${s.n > 1 ? ' за штуку' : ''}. ${this.use(I)}${this.rate(s.id)}`; },
      doBuy: (s, n, i) => { n = Math.min(n, s.n); const v = this.buy(p, s); if (g.bag.coins < v) { shop.say('no'); return; } n = Math.min(n, Math.floor(g.bag.coins / v)); const left = g.bag.add({ ...s, n, own: undefined }), k = n - left; if (!k) { shop.hint = 'Рюкзак полон'; return; } g.bag.pay(v * k); S.m += v * k; s.n -= k; if (s.n <= 0) S.L[i] = null; this.deal(p, v * k); shop.hint = left ? 'Больше в рюкзак не влезло' : ''; g.audio.ui('coin'); },
      doSell: (s, n, i) => { let k = 0, sum = 0; n = Math.min(n, s.n); const q = { ...s, n: 1 }; while (k < n) { const v = this.sell(p, s); if (!v || S.m < v) break; S.m -= v; sum += v; S.b[s.id] = (S.b[s.id] || 0) + 1; k++; } if (!k) { shop.hint = this.sell(p, s) ? `${p.name}: «Мой кошель пуст. Приходи завтра»` : `${p.name}: «Это мне ни к чему»`; g.audio.ui('tick'); return; } g.bag.takeAt(i, k); put(S.L, { ...q, n: k, own: 1 }); g.bag.gain(sum); this.deal(p, sum); shop.hint = k < n ? `${p.name}: «На остальное монет не хватит»` : ''; g.audio.ui('coin'); },
      extra: (refresh) => { const c = g.minds.of(p); return c.disc === g.clock.day || c.no === g.clock.day ? [] : [{ t: 'Поторговаться', f: () => { const r = g.talk.reply(p, 'Уступишь в цене?'); if (c.disc !== g.clock.day) c.no = g.clock.day; shop.hint = `${p.name}: «${r.text}»`; g.audio.speak(p, r.text); refresh(); } }]; },
      say: (k) => { shop.hint = k === 'no' ? 'Не хватает монет' : ''; g.audio.ui('tick'); }, onClose: (moved) => { if (moved) { g.save('auto'); g.ui.chat.idle = 0; } },
    }; shop.hint = g.minds.of(p).disc === g.clock.day ? `${p.name} уступает вам в цене` : ''; ui.open('bag', { shop });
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
const put2 = (L, s) => { const st = ITEMS[s.id].st; for (let n = s.n; n > 0; n -= st) L.push({ ...s, n: Math.min(n, st) }); };
void plural; void low;
