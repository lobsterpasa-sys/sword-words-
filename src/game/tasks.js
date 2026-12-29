import { hash01, hashStr } from '../core/rng.js';
import { low } from '../core/ru.js';
import { ITEMS, coins } from './items.js';
import { make } from './bag.js';
import { like } from '../world/names.js';

// Поручения жителей: принести нужную вещь или отнести письмо. Каждый просит о своём — по ремеслу и вкусам.

/** Что бывает нужно для дела. */
const WORK = { baker: 'honey egg salt flour', weaver: 'wool shears', potter: 'wine salt', carpenter: 'axe nails saw', cobbler: 'leather thread', tailor: 'thread cloth shears', herbalist: 'herbs mushroom honey', butcher: 'salt knife', scribe: 'ink quill', chandler: 'wax honey', cooper: 'nails hammer', fletcher: 'wool arrows', guard: 'candle whet', merchant: 'rope candle', jeweler: 'candle mirror', mason: 'rope hammer', laborer: 'boots gloves', washer: 'soap rope', fisher: 'rope bread', carter: 'rope apple', widow: 'candle', knight: 'whet apple', teacher: 'ink book', gardener: 'seeds shears', innkeeper: 'onion mushroom cheese honey', mayor: 'candle ink', sergeant: 'whet candle', smith: 'coal ore', farmer: 'seeds axe', priest: 'candle wax', librarian: 'candle ink quill', groom: 'apple carrot rope', miller: 'rope candle', coachman: 'apple gloves', hunter: 'arrows rope', keeper: 'candle', skald: 'quill ink', court: 'candle',
  sailor: 'rope wax', netmaker: 'rope thread', shipwright: 'nails saw rope', glassblower: 'coal salt', vintner: 'grapes wax', painter: 'honey egg cloth', singer: 'honey ribbon tea', captain: 'candle rope ink', spicer: 'salt flour', banker: 'ink quill candle', rugmaker: 'wool shears', astronomer: 'mirror candle ink', perfumer: 'honey herbs', cameleer: 'rope dates', dyer: 'cloth salt', coppersmith: 'coal ore hammer', healer: 'herbs honey soap', bowyer: 'wood rope wax', beekeeper: 'wax seeds', forester: 'axe rope boots', wildherb: 'mushroom herbs berries', basketer: 'knife rope', bard: 'honey rope quill', actor: 'candle cloth ribbon', ravener: 'bread cheese ink', springer: 'soap candle', grover: 'seeds candle', nursery: 'seeds shears rope', trapper: 'rope knife', furrier: 'thread shears', carver: 'knife whet', brewer: 'honey flour', miner: 'candle pick rope', armorer: 'coal leather whet',
  logger: 'axe rope whet', collier: 'bread candle boots', merc: 'whet ale bread', pilgrim: 'candle bread', salter: 'rope boots', smuggler: 'rope candle wine', shepherd: 'bread cheese knife', hermit: 'candle bread salt', watchman: 'candle ale', player: 'cloth ribbon candle', caravan: 'rope dates boots', cook: 'salt onion spice', messenger: 'boots bread', guest: 'bread candle', homely: 'thread soap candle', spouse: 'thread soap candle salt' };
const KIDS = 'apple ginger berries horse doll pipe bell', LINES = ['Приходи к выходному. Будет пирог.', 'Долг верну к ярмарке. Слово.', 'Твоя шляпа так и лежит у нас. Она скучает.', 'Не верь слухам. Верь мне. Подробности при встрече.', 'Спасибо за тот вечер. Давно никто так не смеялся.', 'Мне нужен твой совет. Дело тонкое.', 'Помнишь, о чём мы говорили у колодца? Дай мне подумать до полнолуния.', 'Кошка нашлась. Сидела в печи. Все здоровы.'];

export class Tasks {
  constructor(g) { this.g = g; this.load(null); }
  get list() { return this.g.people.list; }
  /** Незаконченное дело от этого человека. */
  of(p) { return this.L.find((k) => k.from === p.i) || null; }
  /** Письмо, которое ждёт этот человек. */
  to(p) { const k = this.L.find((q) => q.kind === 'letter' && q.to === p.i); return k && this.ready(k) ? k : null; }
  /** Просьба на сегодня или ничего. */
  offer(p) {
    const g = this.g, d = g.clock.day, L = this.list; if (this.of(p) || this.off[p.i] === d || p.act === 'sleep' || p.age < 6 || this.L.length >= 12) return null; const M = g.minds.man(p), r = g.minds.of(p).r, h = (n) => hash01(p.key, d, n), kid = M.kid; if (r < -10 || h(1) > 0.5 + r / 150 + (p.job === 'innkeeper' ? 0.4 : 0)) return null;
    if (h(2) < 0.4) { const F = [...M.friends, M.love].filter((i) => i >= 0 && L[i] && L[i].home !== p.home && !L[i].fix), q = F.length && L[F[Math.floor(h(3) * F.length)]]; if (q) { const D = Math.hypot(p.home.x - q.home.x, p.home.z - q.home.z); if (D > 40) return { kind: 'letter', from: p.i, to: q.i, pay: kid ? 2 : Math.round(3 + D / 45 + (p.rich ?? 0.4) * 4), day: d }; } }
    const W = (kid ? KIDS : WORK[p.trade] || WORK[like(p.trade)] || WORK[p.job] || M.likes.join(' ')).split(' ').filter((id) => ITEMS[id] && (g.country || g.talk.lore.seller(id))); if (!W.length) return null; const item = W[Math.floor(h(4) * W.length)], P = ITEMS[item].p, /* в глуши за вещью идти далеко — и платят больше */ far = g.country && !g.talk.lore.seller(item); return { kind: 'item', from: p.i, item, pay: Math.max(3, Math.round(P * (1.45 + (p.rich ?? 0.4) * 0.5) * (far ? 1.7 : 1) + (far ? 6 : 2))), day: d };
  }
  /** Взяться. Возвращает подсказку для героя. */
  take(k) {
    const g = this.g, p = this.list[k.from]; k.id = ++this.n; this.L.push(k); this.off[k.from] = k.day; if (k.kind === 'letter') { const q = this.list[k.to]; g.give(make('letter', 1, { t: `Письмо: ${this.full(q)}`, b: `${LINES[hashStr(k.from + ':' + k.to) % LINES.length]}\n\n— ${p.name}`, k: k.id })); g.waypoint = { x: q.home.x, z: q.home.z, name: this.full(q) }; } g.dirtySince = (g.dirtySince || 0) + 5; return this.words(k);
  }
  refuse(k) { this.off[k.from] = this.g.clock.day; }
  full(p) { return [p.name, p.family].filter(Boolean).join(' '); }
  /** Название вещи: падеж 3 — винительный. */
  what(k, c) { const I = ITEMS[k.item]; return low((c === 3 ? I.acc : I.n) || I.n); }
  /** Дело одной строкой. */
  words(k) { const p = this.list[k.from]; if (k.kind === 'letter') { const q = this.list[k.to]; return `Отнести письмо: ${this.full(q)}, ${low(this.g.people.title(q))}.`; } return `Принести ${this.what(k, 3)}: просит ${this.full(p)}.`; }
  ready(k) { const b = this.g.bag; return k.kind === 'letter' ? b.slots.some((s) => s?.id === 'letter' && s.k === k.id) : b.count(k.item, true) > 0; }
  /** Подаренная вещь — это та, о которой просили? */
  wants(p, s) { const k = s.id === 'letter' ? this.L.find((q) => q.to === p.i && q.id === s.k) : this.L.find((q) => q.from === p.i && q.item === s.id && !s.w); return k || null; }
  finish(k, p) {
    const g = this.g, b = g.bag; if (k.kind === 'letter') { const i = b.slots.findIndex((s) => s?.id === 'letter' && s.k === k.id); if (i >= 0) b.takeAt(i, 1); g.minds.event(this.list[k.from], 'help', { me: 10 }); } else { b.drop(k.item, 1, true); g.minds.event(p, 'help', { me: 0 }); } this.L = this.L.filter((q) => q !== k); b.gain(k.pay); g.stats.tasks = (g.stats.tasks || 0) + 1; g.dirtySince = (g.dirtySince || 0) + 5; return { letter: k.kind === 'letter', what: k.item ? ITEMS[k.item].n : '', pay: k.pay };
  }
  /** Неделя прошла — дело само отменяется. */
  tick() { const d = this.g.clock.day, far = this.g.country ? 12 : 7, L = this.L.filter((k) => d - k.day > far); for (const k of L) { this.L.splice(this.L.indexOf(k), 1); const i = this.g.bag.slots.findIndex((s) => s?.id === 'letter' && s.k === k.id); if (i >= 0) this.g.bag.takeAt(i, 1); this.g.minds.add(this.list[k.from], -4); } return L.length; }
  data() { return { n: this.n, L: this.L, off: this.off }; }
  load(d) { this.n = d?.n || 0; this.L = (d?.L || []).map((k) => ({ ...k })); this.off = { ...d?.off }; }
}
export function cleanTasks(d) {
  if (!d || typeof d !== 'object') return null; const num = (v, a, b) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, Math.round(+v))) : a), o = { n: num(d.n, 0, 1e7), L: [], off: {} }; for (const k of Array.isArray(d.L) ? d.L.slice(0, 20) : []) if (k && (k.kind === 'letter' || (k.kind === 'item' && ITEMS[k.item]))) o.L.push({ kind: k.kind, id: num(k.id, 0, 1e7), from: num(k.from, 0, 5000), pay: num(k.pay, 0, 9999), day: num(k.day, 0, 1e6), ...(k.kind === 'letter' ? { to: num(k.to, 0, 5000) } : { item: k.item }) }); for (const i of Object.keys(d.off && typeof d.off === 'object' ? d.off : {}).slice(0, 400)) if (/^\d{1,4}$/.test(i)) o.off[i] = num(d.off[i], 0, 1e6); return o;
}
