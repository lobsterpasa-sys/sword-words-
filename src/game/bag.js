import { ITEMS } from './items.js';

// Вещи героя: пояс на восемь ячеек, рюкзак и кошель. Те же правила — для сундуков и прилавков.
// Стопка: { id, n } и, если надо, t — название книги, b — её текст, c — цвет, f — глотков во фляге, w — у кого украдено.

export const BELT = 8, PACK = 24, SIZE = BELT + PACK;
export const make = (id, n = 1, o = {}) => ({ id, n, ...(id === 'flask' ? { f: ITEMS.flask.fill } : {}), ...o });
/** Можно ли сложить вместе: одинаковые, и краденое не мешается с честным. */
export const twin = (a, b) => !!a && !!b && a.id === b.id && ITEMS[a.id].st > 1 && (a.w || '') === (b.w || '') && !a.m === !b.m && !a.t && !b.t;
/** Положить в ряд ячеек L: сперва к таким же, потом в пустые. Возвращает, сколько не влезло. */
export function put(L, s, from = 0, to = L.length) {
  let n = s.n; const st = ITEMS[s.id].st; if (st > 1) for (let i = from; i < to && n > 0; i++) if (twin(L[i], s)) { const k = Math.min(n, st - L[i].n); L[i].n += k; n -= k; } for (let i = from; i < to && n > 0; i++) if (!L[i]) { const k = Math.min(n, st); L[i] = { ...s, n: k }; n -= k; } return n;
}
/** Перенести из ячейки A[i] в B[j]: сложить, поменять местами или отделить n штук. */
export function shift(A, i, B, j, n) {
  const a = A[i], b = B[j]; if (!a || (A === B && i === j)) return false; n = Math.min(n || a.n, a.n); if (!b) { B[j] = { ...a, n }; a.n -= n; if (!a.n) A[i] = null; return true; } if (twin(a, b)) { const k = Math.min(n, ITEMS[a.id].st - b.n); if (!k) return false; b.n += k; a.n -= k; if (!a.n) A[i] = null; return true; } if (n < a.n) return false; A[i] = b; B[j] = a; return true;
}
const text = (v, n) => (typeof v === 'string' && v ? v.slice(0, n) : undefined);
/** Стопка из файла: только настоящие вещи и разумные числа. */
export function cleanStack(q) {
  const I = q && Object.hasOwn(ITEMS, q.id) ? ITEMS[q.id] : null; if (!I) return null; const s = { id: I.id, n: Math.max(1, Math.min(I.st, Math.floor(+q.n) || 1)) }, t = text(q.t, 60), b = text(q.b, 1600), w = text(q.w, 24); if (t) s.t = t; if (b) s.b = b; if (w) s.w = w; if (Number.isInteger(q.c) && q.c > 0 && q.c < 9) s.c = q.c; if (Number.isInteger(q.k) && q.k > 0 && I.id === 'letter') s.k = q.k; if (I.id === 'flask') s.f = Math.max(0, Math.min(I.fill, Math.floor(+q.f) || 0)); return s;
}
export const cleanRow = (L, n) => Array.from({ length: n }, (_, i) => cleanStack(Array.isArray(L) ? L[i] : null));

export class Bag {
  constructor() { this.slots = Array(SIZE).fill(null); this.sel = -1; this.coins = 0; this.ver = 0; }
  /** Что в руке. */
  get hand() { return this.sel >= 0 ? this.slots[this.sel] : null; }
  touch() { this.ver++; }
  /** Взять вещь: сначала к таким же, потом на пояс, потом в рюкзак. Возвращает, сколько не влезло. */
  add(s) { if (s.id === 'coins') { this.gain(s.n); return 0; } const n = put(this.slots, s); this.touch(); return n; }
  room(s) { return put(this.slots.map((q) => q && { ...q }), s) === 0; }
  count(id, own = false) { let n = 0; for (const s of this.slots) if (s && s.id === id && (!own || !s.w)) n += s.n; return n; }
  /** Убрать n штук вещи id; own — только честно добытые. */
  drop(id, n = 1, own = false) { for (const pass of own ? [0] : [0, 1]) for (let i = this.slots.length - 1; i >= 0 && n > 0; i--) { const s = this.slots[i]; if (!s || s.id !== id || (pass === 0) === !!s.w) continue; const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) this.slots[i] = null; } this.touch(); return n === 0; }
  takeAt(i, n = 1) { const s = this.slots[i]; if (!s) return null; n = Math.min(n, s.n); const o = { ...s, n }; s.n -= n; if (!s.n) this.slots[i] = null; this.touch(); return o; }
  move(i, j, n) { const ok = shift(this.slots, i, this.slots, j, n); if (ok) this.touch(); return ok; }
  pay(n) { if (this.coins < n) return false; this.coins -= n; this.touch(); return true; }
  gain(n) { this.coins = Math.min(9999999, this.coins + n); this.touch(); }
  /** Отобрать краденое; where — только у этого хозяина. Возвращает, сколько забрали. */
  strip(where) { let n = 0; for (let i = 0; i < SIZE; i++) { const s = this.slots[i]; if (s?.w && (!where || s.w === where)) { n += s.n; this.slots[i] = null; } } this.touch(); return n; }
  data() { return { s: this.slots, sel: this.sel, coins: this.coins }; }
  load(d) { this.slots = cleanRow(d?.s, SIZE); this.sel = Number.isInteger(d?.sel) && d.sel >= 0 && d.sel < BELT ? d.sel : -1; this.coins = Math.max(0, Math.min(9999999, Math.floor(+d?.coins) || 0)); this.touch(); }
  /** С чем герой начинает жизнь. */
  start() { this.slots.fill(null); for (const [id, n] of [['flask', 1], ['bread', 1], ['apple', 3], ['knife', 1]]) put(this.slots, make(id, n)); this.sel = -1; this.coins = 30; this.touch(); }
}
