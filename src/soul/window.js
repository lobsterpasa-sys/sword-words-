import { ITEMS, KINDS, coins, label } from '../game/items.js';
import { shine } from '../game/money.js';
import { BELT, put, shift, twin } from '../game/bag.js';

// Окно с вещами: рюкзак, открытый сундук или лавка. Здесь правила — что можно положить, купить, украсть; ячейки рисует тело.
// Ячейка: [ряд, номер]; ряд 0 — вещи героя, 1 — сундук или прилавок.

const USE = { eat: 'Съесть', drink: 'Выпить', read: 'Прочитать' };
/** Чем вещь полезна — одной строкой. */
export function about(s) {
  const I = ITEMS[s.id], L = [KINDS[I.k]]; if (s.id === 'flask') L.push(s.f ? `воды на ${s.f} ${s.f > 1 && s.f < 5 ? 'раза' : 'раз'}` : 'пустая: наполните у колодца'); for (const [k, t] of [['f', 'сытость'], ['w', 'вода'], ['hp', 'здоровье'], ['e', 'силы']]) if (I[k] && s.id !== 'flask') L.push(`${t} ${I[k] > 0 ? '+' : '−'}${Math.abs(I[k])}`); if (s.id === 'coins') L.push('10 бронзовых = 1 серебряная, 10 серебряных = 1 золотая'); else if (I.p) L.push(`цена около ${coins(I.p, 'g')}`); if (s.w) L.push('краденое, берёт только скупщик'); return L.join(' · ');
}
const cell = (s) => (s ? [s.id, s.n, s.id === 'coins' ? shine(s.n) : s.c || 0, s.w ? 1 : 0, s.id === 'flask' ? s.f / ITEMS.flask.fill : -1] : 0);

export class Window {
  constructor(g) { this.g = g; this.on = false; this.cur = null; this.box = this.shop = null; this.do = {}; }
  row(r) { return r ? (this.box || this.shop)?.L || [] : this.g.bag.slots; }
  at(c) { return c ? this.row(c[0])[c[1]] || null : null; }
  open(arg = {}) { const g = this.g; if (g.busy) return; if (this.on) this.close(true); this.box = arg.box || null; this.shop = arg.shop || null; this.cur = null; this.moved = false; this.on = true; if (this.shop?.first >= 0) this.cur = [1, this.shop.first]; g.audio.ui('click', 0.7); this.refresh(); }
  close() { if (!this.on) return; const o = this.box || this.shop, m = this.moved; this.on = false; this.box = this.shop = null; this.cur = null; this.g.out.push(['win', null]); o?.onClose?.(m); if (m) this.g.dirtySince += 2; }
  /** Нажали кнопку под вещью. */
  press(id) { this.do[id]?.(); }

  /** Сразу в рюкзак или сразу в сундук. */
  home(c, k) { const B = this.g.bag, box = this.box, s = this.at(c); if (!s || !box) return; const out = c[0] === 1, q = { ...(out ? box.take(s) : box.enter(s)), n: Math.min(k || s.n, s.n) }, all = q.n, left = out ? B.add(q) : put(box.L, q), n = all - left; if (left) this.g.ui.toast(out ? 'Рюкзак полон' : 'Здесь больше нет места'); if (n) { const w = { ...s }; s.n -= n; if (s.n <= 0) { this.row(c[0])[c[1]] = null; this.cur = null; } this.pass(w, n, out); } }
  /** Вещь перешла из рук в руки: сундук сам решает, что это значит. */
  pass(q, k, out) { const box = this.box; (out ? box.took : box.gave)?.(q, k); this.moved = true; this.g.bag.touch(); this.g.audio.ui(q.id === 'coins' ? 'coin' : 'item'); box.changed?.(); if (box.stop?.()) { this.close(); return; } this.refresh(); }
  move(a, b, n) {
    const B = this.g.bag, box = this.box, A = this.row(a[0]), Z = this.row(b[0]), s = this.at(a), t = this.at(b); if (!s || (a[0] === b[0] && a[1] === b[1])) return; if (a[0] === b[0]) { if (this.shop && a[0]) return; if (!shift(A, a[1], Z, b[1], n)) return; this.moved = true; B.touch(); box?.changed?.(); this.g.audio.ui('item'); this.cur = this.at(b) ? b : null; this.refresh(); return; } if (this.shop) { this.deal(a); return; } if (!box) return;
    const out = a[0] === 1, k = Math.min(n || s.n, s.n), q = { ...(out ? box.take(s) : box.enter(s)), n: k }; if (out && s.id === 'coins') { this.home(a); return; } if (!t) Z[b[1]] = q; else if (twin(t, q)) { q.n = Math.min(k, ITEMS[q.id].st - t.n); if (!q.n) return; t.n += q.n; } else { if (k < s.n || t.id === 'coins') return; Z[b[1]] = q; A[a[1]] = out ? box.enter(t) : box.take(t); (out ? box.gave : box.took)?.(t, t.n); this.cur = b; this.pass(s, k, out); return; } this.cur = b; const w = { ...s }; s.n -= q.n; if (s.n <= 0) A[a[1]] = null; this.pass(w, q.n, out);
  }
  deal(c, n = 1) { const s = this.at(c); if (!s) return; if (c[0]) this.shop.doBuy(s, n, c[1]); else this.shop.doSell(s, n, c[1]); if (!this.at(c)) this.cur = null; this.moved = true; this.refresh(); }
  use(c) { const g = this.g, s = this.at(c), u = s && ITEMS[s.id].use; if (u === 'read') g.read([{ t: s.t || ITEMS[s.id].n, b: s.b || 'Страницы пусты.' }]); else if (u === 'eat' && g.needs.food > 98 && !ITEMS[s.id].hp) g.ui.toast('Вы сыты'); else if (u && g.consume(c[1])) { this.cur = this.at(c) ? c : null; this.refresh(); } }
  all() { const B = this.g.bag, box = this.box; let left = false; for (let i = 0; i < box.L.length; i++) { const q = box.L[i]; if (!q) continue; const m = box.take(q), n = B.add(m); if (n < q.n) box.took?.(q, q.n - n); if (n) { q.n = n; left = true; } else box.L[i] = null; this.moved = true; if (box.stop?.()) break; } this.g.audio.ui('cloth'); B.touch(); box.changed?.(); if (left) this.g.ui.toast('Рюкзак полон'); if (box.stop?.()) this.close(); else this.refresh(); }

  // ---------- палец или мышь ----------
  tap(c, quick) { const s = this.at(c); if (quick && this.box && s) { this.home(c); return; } if (!s && this.cur && this.at(this.cur)) { this.move(this.cur, c); return; } const same = this.cur && this.cur[0] === c[0] && this.cur[1] === c[1]; this.cur = s && !same ? c : null; this.g.audio.ui('tick', 0.6); this.refresh(); }
  twice(c) { if (!this.at(c)) return; if (this.box) this.home(c); else if (this.shop) this.deal(c); else if (!c[0]) this.use(c); }

  // ---------- вид ----------
  refresh() {
    if (!this.on) return; const g = this.g, B = g.bag, { box, shop } = this, o = box || shop, L = []; if (this.cur && !this.at(this.cur)) this.cur = null; const c = this.cur, s = this.at(c), I = s && ITEMS[s.id], mine = c && !c[0]; this.do = {}; const b = (t, f, main, ic, off) => { const id = 'b' + L.length; this.do[id] = f; L.push([id, t, main ? 1 : 0, ic || '', off ? 1 : 0]); };
    const nm = s ? label(s) : o ? (shop ? 'Купить и продать' : o.hint || '') : g.set.touch ? 'Вещи можно перетаскивать пальцем' : 'Вещи можно перетаскивать мышью', ab = s ? (shop ? shop.tell(s, mine) : about(s)) : o ? (shop ? 'Нажмите на товар или на свою вещь. ' : '') + (o.note || '') : B.slots.some((q) => q?.w) ? 'Красная точка — краденое: лавочники его не берут. Спросите в трактире, кто его скупает.' : 'Верхний ряд с цифрами — пояс: он всегда под рукой. Нажмите на вещь, чтобы рассмотреть её.';
    if (s && shop) { const can = !mine || shop.sell(s); b(mine ? 'Продать' : 'Купить', () => this.deal(c), 1, '', !can); if (s.n > 1 && can) b(mine ? 'Продать всё' : 'Купить 5', () => this.deal(c, mine ? s.n : 5)); } else if (s && !mine) { b(box.verb(s), () => this.home(c), 1); if (s.n > 1) b('Одну', () => this.home(c, 1)); } else if (s) {
      if (box) b('Положить', () => this.home(c), 1); if (USE[I.use] && !(s.id === 'flask' && !s.f)) b(USE[I.use], () => this.use(c), !box); if (!box) { if (c[1] >= BELT) b('На пояс', () => { const f = B.slots.findIndex((q, i) => i < BELT && !q); this.move(c, [0, f < 0 ? Math.max(0, B.sel) : f]); }); else b(B.sel === c[1] ? 'Убрать' : 'В руку', () => { g.select(c[1]); this.refresh(); }); }
      if (s.n > 1) b('Разделить', () => { const f = B.slots.findIndex((q, i) => !q && (c[1] >= BELT ? i >= BELT : true)); if (f < 0) g.ui.toast('Нет свободной ячейки'); else { shift(B.slots, c[1], B.slots, f, Math.floor(s.n / 2)); B.touch(); g.audio.ui('item'); this.refresh(); } }); if (!box) b('На землю', () => g.out.push(['drop', c[1], 0])); }
    if (box && !s && box.L.some(Boolean)) b(box.verb({}) === 'Взять' ? 'Взять всё' : 'Украсть всё', () => this.all(), 1); if (shop && !s && shop.extra) for (const q of shop.extra(() => this.refresh(), () => { this.moved = true; })) b(q.t, q.f, q.main);
    g.out.push(['win', { k: box ? 'box' : shop ? 'shop' : 'bag', t: o?.title || 'Рюкзак', cap: shop ? 'Товар' : box ? box.name || 'Внутри' : '', who: o?.who || '', L: o ? o.L.map(cell) : null, P: shop ? shop.L.map((q) => (q ? shop.buy(q) : 0)) : null, B: B.slots.map(cell), S: shop ? B.slots.map((q) => (q ? shop.sell(q) : 0)) : null, sel: B.sel, cur: c, coins: B.coins, nm, ab, bad: box?.bad && !s ? 1 : 0, act: L }]);
  }
}
