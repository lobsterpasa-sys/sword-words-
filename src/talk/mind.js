import { hash01, hashStr } from '../core/rng.js';
import { clamp } from '../core/math.js';
import { persona } from './persona.js';
import { nameIn } from '../core/ru.js';
import { ITEMS } from '../game/items.js';

// Память жителей: что человек думает о герое, что герой ему рассказал и какие слухи до него дошли.
// Поступок видят свидетели; остальные узнают о нём позже — кто ближе к событию, тот раньше.

const DAY = 1440, EVENTS = 60, FACTS = ['n', 'from', 'job', 'age', 'like', 'dream', 'fam', 'city'];
/** Поступки героя. t — как о них говорят (имя пострадавшего: $vA — кого, $vD — кому, $vG — чей), me — обида или радость его самого, all — мнение остальных, fly — как быстро летит слух, fear — испуг. */
export const DEED = {
  theft: { t: 'обокрал[|а|и] $vA', me: -34, all: -12, fly: 1, bad: 1 }, caught: { t: 'попал[ся|ась] страже на воровстве', me: 0, all: -9, fly: 1.2, bad: 1 }, trespass: { t: 'залез[|ла|ли] в чужой дом', me: -14, all: -6, fly: 0.8, bad: 1 }, peek: { t: 'рыл[ся|ась] в чужих сундуках', me: -8, all: -4, fly: 0.6, bad: 1 },
  insult: { t: 'обругал[|а|и] $vA', me: -11, all: -3, fly: 0.45, bad: 1 }, threat: { t: 'угрожал[|а|и] $vD', me: -18, all: -8, fly: 0.9, bad: 1, fear: 25 }, menace: { t: 'размахивал[|а|и] железом посреди улицы', me: -14, all: -6, fly: 0.9, bad: 1, fear: 22 }, wake: { t: 'разбудил[|а|и] $vA среди ночи', me: -4, all: -1, fly: 0.3, bad: 1 },
  gift: { t: 'порадовал[|а|и] $vA подарком', me: 0, all: 3, fly: 0.5 }, help: { t: 'помог[|ла|ли] $vD', me: 0, all: 6, fly: 0.8 }, back: { t: 'вернул[|а|и] $vD украденное', me: 16, all: 4, fly: 0.6 }, cat: { t: 'наш[ёл|ла|ли] ту самую кошку с белым ушком', me: 0, all: 7, fly: 1.1 }, song: { t: 'разбудил[|а|и] Песнь семи молотов', me: 0, all: 7, fly: 1.3 },
  robbed: { t: '', me: 0, all: 0, fly: 1.1, quiet: 1 },
};
/** Отношение словом. */
export const bondWord = (r, she) => (r <= -60 ? 'враг' : r <= -25 ? 'недруг' : r < 10 ? (she ? 'знакомая' : 'знакомый') : r < 35 ? (she ? 'приятельница' : 'приятель') : r < 65 ? (she ? 'подруга' : 'друг') : she ? 'близкая подруга' : 'близкий друг');

export class Minds {
  constructor(g) { this.g = g; this.load(null); }
  get T() { return this.g.clock.abs; }
  man(p) { return persona(p, this.g.people.list); }
  /** Запись о человеке: появляется при первом разговоре или событии. */
  rec(p) {
    let q = this.p[p.i]; if (q) return q; const M = this.man(p); q = this.p[p.i] = { r: Math.round((M.tr.warm - 0.45) * 18 + (hash01(p.key, 77) - 0.5) * 8), f: 0, a: 0, c: 0, d: -1, t: this.T, e: [], h: [], k: {}, u: [] }; return q;
  }
  /** Свежая запись: время притупляет обиды, новости доходят. */
  of(p) {
    const q = this.rec(p), T = this.T, days = Math.floor((T - q.t) / DAY); if (days > 0) { q.t += days * DAY; if (q.r < 0) q.r = Math.min(0, q.r + days * 1.6); else q.r = Math.max(0, q.r - days * 0.25); q.f = Math.max(0, q.f - days * 6); }
    for (const e of this.ev) { if (q.e.includes(e.id) || !this.knows(p, e)) continue; q.e.push(e.id); const D = DEED[e.k]; if (!D || D.quiet) { if (e.k === 'robbed' && e.v !== p.i) q.h.push(e.id); continue; } q.r = clamp(q.r + this.weigh(p, e, D), -100, 100); if (D.fear) q.f = clamp(q.f + D.fear * 0.3, 0, 100); if (e.v !== p.i) q.h.push(e.id); } if (q.e.length > EVENTS) q.e = q.e.filter((id) => this.ev.some((e) => e.id === id)); return q;
  }
  rel(p) { return this.of(p).r; }
  add(p, d, fear = 0) { const q = this.of(p); q.r = clamp(q.r + d, -100, 100); q.f = clamp(q.f + fear, 0, 100); return q.r; }
  /** Что чужой поступок значит для этого человека: близкие пострадавшего злятся сильнее, враги — радуются. */
  weigh(p, e, D) { const V = this.g.people.list[e.v], M = this.man(p); let k = 1; if (V) { if (V.home === p.home) k = 2; else if (M.friends.includes(V.i)) k = 1.7; else if (M.enemy === V.i) k = -0.5; } if (D.bad && ['guard', 'sergeant'].includes(p.job)) k *= 1.3; if (D.bad) k *= 1.25 - M.tr.warm * 0.5; return D.all * k; }
  /** Дошла ли новость: свидетель знает сразу, остальные — со временем. */
  knows(p, e) {
    if (e.w.includes(p.i) || e.v === p.i) return true; const h = (this.T - e.t) / 60, D = DEED[e.k]; if (h < 0.7 || !D || p.age < 6) return false; const V = this.g.people.list[e.v], M = this.man(p); let k = 0.32; if (V && V.home === p.home) k = 6; else if (V && (M.friends.includes(V.i) || M.enemy === V.i)) k = 1.8; else if (['innkeeper', 'maid', 'washer', 'vendor', 'skald', 'bard'].includes(p.job) || ['innkeeper', 'washer', 'skald'].includes(p.trade)) k = 1.3; else if (D.bad && ['guard', 'sergeant'].includes(p.job)) k = 1.5; else k *= 0.6 + M.tr.talk + M.tr.curious * 0.6; if (['king', 'queen', 'prince'].includes(p.job)) k *= 0.4;
    return hash01(p.key, e.id, 11) < 1 - Math.exp(-h / 30 * k * D.fly);
  }
  /** Записать поступок. p — пострадавший или свидетель; near — кто ещё видел. */
  event(p, k, o = {}) {
    const D = DEED[k], g = this.g; if (!D) return null; const T = this.T, victim = o.victim !== undefined ? o.victim : p ? p.i : -1, last = this.ev.find((e) => e.k === k && e.v === victim && T - e.t < 90); const seen = []; if (p) seen.push(p.i); const P = g.player; if (P && !o.secret) for (const q of g.people.shown) if (q !== p && q.act !== 'sleep' && q.age > 5 && Math.hypot(q.x - P.x, q.z - P.z) < (o.R || 7) && Math.abs(q.y - P.y) < 2.5 && seen.length < 12) seen.push(q.i);
    if (last && !o.again) { for (const i of seen) if (!last.w.includes(i)) last.w.push(i); if (p && D.me && k !== 'theft') this.add(p, D.me * 0.35, (D.fear || 0) * 0.4); return last; }
    const e = { id: ++this.n, t: Math.round(T), k, v: victim, w: seen }, V = g.people.list[victim]; if (o.what) e.x = o.what; if (V) { const q = this.of(V); q.e.push(e.id); q.r = clamp(q.r + (o.me ?? D.me), -100, 100); if (D.fear) q.f = clamp(q.f + D.fear, 0, 100); } this.ev.push(e); if (this.ev.length > EVENTS) this.ev.shift(); return e;
  }
  /** Хозяева хватились пропажи. Видели вора — винят героя, нет — жалуются всем подряд. */
  robbed(key, q) { const g = this.g, o = g.city.interiors.find((i) => g.law.key(i) === key) || (g.city.yard && g.law.key(g.city.yard) === key ? g.city.yard : null); if (!o) return false; const folk = (g.people.rooms[o.id] || g.people.rooms['h' + o.house?.i])?.folk || [], v = folk.find((p) => p.first) || folk[0]; if (!v) return; const e = this.event(null, q.by ? 'theft' : 'robbed', { victim: v.i, what: q.what, secret: true }); if (e) for (const p of folk) if (!e.w.includes(p.i)) e.w.push(p.i); }
  /** Семья или сам человек пострадали от неизвестного вора. */
  loss(p) { return this.ev.filter((e) => e.k === 'robbed' && this.T - e.t < DAY * 6 && this.g.people.list[e.v]?.home === p.home).pop() || null; }
  /** За что этот человек (или его дом) в обиде на героя. */
  wrong(p) { return this.ev.filter((e) => (e.k === 'theft' || e.k === 'trespass') && this.g.people.list[e.v]?.home === p.home && this.knows(p, e)).pop() || null; }
  victim(e) { const V = this.g.people.list[e.v]; if (!V) return {}; const n = V.name, f = V.female; return { vA: nameIn(n, f, 3), vG: nameIn(n, f, 1), vD: nameIn(n, f, 2), v: n }; }
  /** Новость о герое, которую человек ещё не обсудил с ним. */
  news(p) { const q = this.of(p); while (q.h.length) { const e = this.ev.find((c) => c.id === q.h[0]); if (e && DEED[e.k].t && this.T - e.t < DAY * 9) return e; q.h.shift(); } return null; }
  told(p, e) { const q = this.rec(p); q.h = q.h.filter((i) => i !== e.id); }
  /** Кому герой должен: [человек, сколько]. */
  debts() { const L = []; for (const i in this.p) if (this.p[i].o) { const p = this.g.people.list[i]; if (p) L.push([p, this.p[i].o]); } return L; }
  /** Последняя известная человеку история о герое. */
  fame(p) { const L = this.ev.filter((e) => DEED[e.k].t && this.knows(p, e)); return L[L.length - 1] || null; }

  // ---------- слова, которым научил герой ----------
  learn(p, x, y) { this.words[x] = { y, by: p.i, t: Math.round(this.T) }; const K = Object.keys(this.words); if (K.length > 60) delete this.words[K[0]]; }
  word(p, x) { const w = Object.hasOwn(this.words, x) ? this.words[x] : null; if (!w) return null; if (w.by === p.i) return { y: w.y, own: true }; const h = (this.T - w.t) / 60, B = this.g.people.list[w.by], k = B && (B.home === p.home || this.man(p).friends.includes(w.by)) ? 3 : 0.5; return hash01(p.key, hashStr(x), 5) < 1 - Math.exp(-h / 24 * k) ? { y: w.y } : null; }

  data() { const p = {}, r = (v) => Math.round(v); for (const i in this.p) { const q = this.p[i]; if (!q.c && !q.e.length && !q.o) continue; p[i] = { r: r(q.r), a: r(q.a), c: q.c, d: q.d, t: r(q.t), ...(q.f > 1 ? { f: r(q.f) } : {}), ...(q.e.length ? { e: q.e } : {}), ...(q.h.length ? { h: q.h } : {}), ...(Object.keys(q.k).length ? { k: q.k } : {}), ...(q.o ? { o: q.o } : {}), ...(q.s ? { s: 1 } : {}), ...(q.g >= 0 ? { g: q.g } : {}), ...(q.pr ? { pr: q.pr } : {}) }; } return { n: this.n, p, e: this.ev, w: this.words }; }
  load(d) { this.n = d?.n || 0; this.p = {}; this.ev = (d?.e || []).map((e) => ({ ...e, w: [...e.w] })); this.words = { ...d?.w }; for (const i in d?.p || {}) { const q = d.p[i]; this.p[i] = { f: 0, u: [], ...q, e: [...(q.e || [])], h: [...(q.h || [])], k: { ...q.k } }; } }
}

/** Проверка памяти из сохранения: берём только понятное. */
export function cleanMinds(d) {
  if (!d || typeof d !== 'object') return null; const num = (v, a, b, z = 0) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, Math.round(+v))) : z), str = (v, n) => (typeof v === 'string' ? v.replace(/[<>$[\]{}|]/g, '').slice(0, n) : ''), ids = (l) => (Array.isArray(l) ? l.slice(0, 80).filter((i) => Number.isInteger(i) && i >= 0) : []), o = { n: num(d.n, 0, 1e7), p: {}, e: [], w: {} };
  for (const i of Object.keys(d.p && typeof d.p === 'object' ? d.p : {}).slice(0, 900)) { const q = d.p[i]; if (!/^\d{1,4}$/.test(i) || !q || typeof q !== 'object') continue; const k = {}; for (const f of FACTS) { const s = str(q.k?.[f], 60); if (s) k[f] = s; } o.p[i] = { r: num(q.r, -100, 100), f: num(q.f, 0, 100), a: num(q.a, 0, 1e9), c: num(q.c, 0, 1e6), d: num(q.d, -1, 1e6, -1), t: num(q.t, 0, 1e9), e: ids(q.e), h: ids(q.h), k, ...(q.o ? { o: num(q.o, 0, 1e6) } : {}), ...(Number.isFinite(q.disc) ? { disc: num(q.disc, 0, 1e6) } : {}), ...(q.s ? { s: 1 } : {}), ...(q.g !== undefined ? { g: num(q.g, 0, 1e6) } : {}), ...(q.pr ? { pr: str(q.pr, 80) } : {}) }; }
  for (const e of Array.isArray(d.e) ? d.e.slice(-EVENTS) : []) if (e && DEED[e.k]) o.e.push({ id: num(e.id, 0, 1e7), t: num(e.t, 0, 1e9), k: e.k, v: num(e.v, -1, 5000, -1), w: ids(e.w), ...(ITEMS[e.x] ? { x: e.x } : {}) });
  for (const x of Object.keys(d.w && typeof d.w === 'object' ? d.w : {}).slice(0, 60)) { const w = d.w[x], y = str(w?.y, 80), k = str(x, 30); if (k && y && !/^__/.test(k)) o.w[k] = { y, by: num(w.by, 0, 5000), t: num(w.t, 0, 1e9) }; } return o;
}
