import { el, btn, icon } from './dom.js';
import { pic } from './icons.js';
import { ITEMS, KINDS, coins, label } from '../game/items.js';
import { BELT, SIZE, shift, put, twin } from '../game/bag.js';
import { NEEDS } from '../game/needs.js';

// Пояс внизу экрана, рюкзак, сундуки и лавка. Вещи тянут пальцем или мышью, а можно нажать на вещь и потом на пустую ячейку.

/** Нарисовать содержимое ячейки, только если оно изменилось. */
function paint(e, s, o = {}) {
  const k = s ? `${s.id}|${s.n}|${s.c || 0}|${s.w ? 1 : 0}|${s.f ?? ''}|${o.price ?? ''}` : ''; if (e.sig !== k) { e.sig = k; e.querySelectorAll('.pic, .n, .w, .fl, .pr').forEach((q) => q.remove()); if (s) { e.append(pic(s.id, s.c)); if (s.n > 1) e.append(el('b.n', String(s.n))); if (s.w) e.append(el('u.w')); if (s.id === 'flask') e.append(el('s.fl', el('i', { style: `width:${s.f / ITEMS.flask.fill * 100}%` }))); if (o.price !== undefined) e.append(el('em.pr', String(o.price))); } e.classList.toggle('pz', !!s && o.price !== undefined); e.setAttribute('aria-label', s ? label(s) : 'Пустая ячейка'); }
}
/** Перетаскивание между ячейками. h: tap(c), drop(c, to), out(c, x, y), twice(c). c = { L, i, e }. */
function drag(ui, h) {
  let d = null, ghost = null, hot = null, last = null; const cells = new Map(), under = (x, y) => { const e = document.elementFromPoint(x, y)?.closest?.('.cell'); return (e && cells.get(e)) || null; }, end = () => { ghost?.remove(); ghost = null; hot?.e.classList.remove('to'); hot = null; if (d) d.c.e.classList.remove('from'); d = null; };
  return { cells, bind(c) {
    const e = c.e; cells.set(e, c); e.addEventListener('pointerdown', (ev) => { if (ev.button > 0) return; ev.stopPropagation(); if (ev.pointerType === 'touch') { ev.preventDefault(); ui.g.input.setTouch(true); } d = { c, x: ev.clientX, y: ev.clientY, id: ev.pointerId, go: false, touch: ev.pointerType === 'touch' }; try { e.setPointerCapture(ev.pointerId); } catch { /* палец уже поднят */ } });
    e.addEventListener('pointermove', (ev) => { if (!d || ev.pointerId !== d.id) return; const s = c.L[c.i]; if (!d.go) { if (!s || Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 9) return; d.go = true; ghost = el('div.ghost', pic(s.id, s.c), s.n > 1 ? el('b.n', String(s.n)) : null); const w = Math.min(e.offsetWidth, e.offsetHeight * 1.1) * 1.15; ghost.style.width = ghost.style.height = w + 'px'; ui.root.append(ghost); e.classList.add('from'); } ghost.style.transform = `translate(${ev.clientX}px,${ev.clientY - (d.touch ? 26 : 0)}px) translate(-50%,-50%)`; const t = under(ev.clientX, ev.clientY); if (t !== hot) { hot?.e.classList.remove('to'); hot = t && t !== c ? t : null; hot?.e.classList.add('to'); } });
    const up = (ev) => { if (!d || ev.pointerId !== d.id) return; const go = d.go, t = under(ev.clientX, ev.clientY); end(); if (ev.type === 'pointercancel') return; if (go) { if (t && t !== c) h.drop(c, t); else if (!t) h.out?.(c, ev.clientX, ev.clientY); return; } const n = performance.now(); if (h.twice && last && last.c === c && n - last.t < 330) { last = null; h.twice(c); return; } last = { c, t: n }; h.tap(c, ev); }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('contextmenu', (ev) => ev.preventDefault()); e.addEventListener('keydown', (ev) => { if (ev.code === 'Enter' || ev.code === 'Space') { ev.preventDefault(); h.tap(c, ev); } });
  }, end };
}

/** Пояс поверх игры: восемь ячеек, рюкзак, полоски здоровья и имя вещи в руке. */
export class Belt {
  constructor(ui) {
    const g = ui.g; this.ui = ui; this.g = g; this.nm = el('div.held'); this.bars = {}; this.row = el('div.needs', NEEDS.map(([k, ic, t]) => { const b = el('b'); this.bars[k] = { b, v: -1, e: el('span.need.' + k, { title: t, html: icon(ic, 13) }, el('i', b)) }; return this.bars[k].e; }));
    this.cells = Array.from({ length: BELT }, (_, i) => el('button.cell', { type: 'button', tabindex: '-1' }, el('small', String(i + 1)))); this.pack = el('button.cell.bagc', { type: 'button', tabindex: '-1', 'aria-label': 'Рюкзак', onpointerdown: (e) => { e.preventDefault(); e.stopPropagation(); if (e.pointerType === 'touch') g.input.setTouch(true); g.input.hits.add('bag'); } }); this.e = el('div.belt', this.nm, this.row, el('div.cells', this.cells, this.pack));
    const D = drag(ui, { tap: (c) => g.select(c.i), drop: (a, b) => { if (g.bag.move(a.i, b.i)) g.audio.ui('item', 0.6); }, out: (c, x, y) => { const r = this.cells[0].getBoundingClientRect(); if (y < r.top - r.height * 0.9) g.dropSlot(c.i); } }); this.cells.forEach((e, i) => D.bind({ get L() { return g.bag.slots; }, i, e })); this.ver = -1; this.t = 0;
  }
  /** Картинка рюкзака появляется, когда вещи уже сняты «в студии». */
  ready() { if (!this.pack.firstChild) this.pack.append(pic('sack')); }
  draw() { const B = this.g.bag; if (this.ver === B.ver && this.sel === B.sel) return; if (this.ver !== B.ver) for (let i = 0; i < BELT; i++) paint(this.cells[i], B.slots[i]); if (this.sel !== B.sel) this.cells.forEach((e, i) => e.classList.toggle('sel', i === B.sel)); this.ver = B.ver; this.sel = B.sel; }
  name(t) { this.nm.textContent = t; this.nm.classList.toggle('on', !!t); this.nt = 1.7; }
  update(dt) { this.draw(); if (this.nt > 0 && (this.nt -= dt) <= 0) this.nm.classList.remove('on'); if ((this.t -= dt) > 0) return; this.t = 0.3; needs(this.bars, this.g.needs); }
}
function needs(bars, N) { for (const k in bars) { const q = bars[k], v = Math.round(N[k]); if (v === q.v) continue; q.v = v; q.b.style.transform = `scaleX(${v / 100})`; q.e.classList.toggle('low', v < 26); } }

const WHAT = { food: 'Утоляет голод', drink: 'Утоляет жажду' };
/** Чем вещь полезна — одной строкой. */
function about(s) {
  const I = ITEMS[s.id], L = [KINDS[I.k]]; if (s.id === 'flask') L.push(s.f ? `воды на ${s.f} ${s.f === 1 ? 'раз' : s.f < 5 ? 'раза' : 'раз'}` : 'пустая: наполните у колодца'); for (const [k, t] of [['f', 'сытость'], ['w', 'вода'], ['hp', 'здоровье'], ['e', 'силы']]) if (I[k] && s.id !== 'flask') L.push(`${t} ${I[k] > 0 ? '+' : '−'}${Math.abs(I[k])}`); if (I.p) L.push(`цена около ${coins(I.p, 'g')}`); if (s.w) L.push('краденое, берёт только скупщик'); void WHAT; return L.join(' · ');
}
const USE = { eat: 'Съесть', drink: 'Выпить', read: 'Прочитать' };

/** Экран рюкзака. box — открытый сундук: { title, L, note, verb, take, enter, took, gave, stop, changed, onClose }. shop — лавка: { title, L, buy(s), sell(s), … }. */
export function bag(ui, g, arg = {}) {
  const box = arg.box, shop = arg.shop, other = box || shop, B = g.bag; let cur = null, moved = false; const close = () => { D.end(); other?.onClose?.(moved); ui.close(); };
  const refresh = () => { for (const c of D.cells.values()) { const s = c.L[c.i]; paint(c.e, s, shop && s ? { price: c.L === B.slots ? shop.sell(s) || '—' : shop.buy(s) } : {}); c.e.classList.toggle('cur', !!cur && cur.L === c.L && cur.i === c.i && !!s); c.e.classList.toggle('sel', c.L === B.slots && c.i === B.sel); } money.textContent = String(B.coins); needs(bars, g.needs); info(); };
  const mine = (c) => c.L === B.slots, stackAt = (c) => c && c.L[c.i];
  /** Сразу в рюкзак или сразу в сундук. */
  const home = (c, k) => { const s = stackAt(c); if (!s) return; const out = !mine(c), q = { ...(out ? box.take(s) : box.enter(s)), n: Math.min(k || s.n, s.n) }, all = q.n, left = out ? B.add(q) : put(box.L, q), n = all - left; if (left) ui.toast(out ? 'Рюкзак полон' : 'Здесь больше нет места'); if (n) done(c, n, out); };
  /** Перенос в сундук и из него: сундук сам решает, что это значит. */
  const done = (c, k, out) => { const s = c.L[c.i], q = { ...s }; s.n -= k; if (s.n <= 0) { c.L[c.i] = null; cur = null; } pass(q, k, out); }, pass = (q, k, out) => { (out ? box.took : box.gave)?.(q, k); moved = true; B.touch(); g.audio.ui(q.id === 'coins' ? 'coin' : 'item'); box.changed?.(); if (box.stop?.()) { close(); return; } refresh(); };
  const move = (a, b, n) => {
    const s = stackAt(a), t = stackAt(b); if (!s) return; if (mine(a) === mine(b)) { if (!shift(a.L, a.i, b.L, b.i, n)) return; moved = true; B.touch(); box?.changed?.(); g.audio.ui('item'); cur = stackAt(b) ? b : null; refresh(); return; } if (shop) { trade(a); return; }
    const out = !mine(a), k = Math.min(n || s.n, s.n), q = { ...(out ? box.take(s) : box.enter(s)), n: k }; if (out && s.id === 'coins') { home(a); return; } if (!t) b.L[b.i] = q; else if (twin(t, q)) { q.n = Math.min(k, ITEMS[q.id].st - t.n); if (!q.n) return; t.n += q.n; } else { if (k < s.n || t.id === 'coins') return; b.L[b.i] = q; a.L[a.i] = out ? box.enter(t) : box.take(t); (out ? box.gave : box.took)?.(t, t.n); cur = b; pass(s, k, out); return; } cur = b; const w = { ...s }; s.n -= q.n; if (s.n <= 0) a.L[a.i] = null; pass(w, q.n, out);
  };
  const trade = (c, n = 1) => { const s = stackAt(c); if (!s) return; if (mine(c)) shop.doSell(s, n, c.i); else shop.doBuy(s, n, c.i); if (!stackAt(c)) cur = null; moved = true; refresh(); };
  const D = drag(ui, { tap: (c, ev) => { const s = stackAt(c); if (ev?.shiftKey && box && s) { home(c); return; } if (!s && cur && stackAt(cur)) { move(cur, c); return; } cur = s && !(cur && cur.L === c.L && cur.i === c.i) ? c : null; g.audio.ui('tick'); refresh(); }, drop: (a, b) => move(a, b), out: (c, x, y) => { if (document.elementFromPoint(x, y)?.closest('.panel') || !mine(c)) return; g.dropSlot(c.i, true); cur = null; refresh(); }, twice: (c) => { const s = stackAt(c); if (!s) return; if (box) home(c); else if (shop) trade(c); else act(c); } });
  const act = (c) => { const s = stackAt(c), u = s && ITEMS[s.id].use; if (!u) return; if (u === 'read') { D.end(); ui.read([{ t: s.t || ITEMS[s.id].n, b: s.b || 'Страницы пусты.' }], () => ui.open('bag', arg)); return; } if (g.consume(c.i)) { cur = stackAt(c) ? c : null; refresh(); } };
  const cell = (L, i, o = {}) => { const e = el('button.cell', { type: 'button' }, o.key ? el('small', String(o.key)) : null), c = { L, i, e }; D.bind(c); return e; }, grid = (L, a, b, key, cls = '') => el('div.bgrid' + cls, Array.from({ length: b - a }, (_, k) => cell(L, a + k, { key: key && k + 1 })));
  const bars = {}, money = el('b'), nm = el('b'), ab = el('span'), ac = el('div.ia'), strip = el('div.info', el('div', nm, ab), ac);
  const info = () => {
    const s = stackAt(cur), I = s && ITEMS[s.id]; nm.textContent = s ? label(s) : other ? (shop ? 'Купить и продать' : other.hint || '') : 'Вещи можно тянуть пальцем или мышью'; ab.textContent = s ? (shop ? shop.tell(s, mine(cur)) : about(s)) : other ? (shop ? 'Нажмите на товар или на свою вещь. ' : '') + (other.note || '') : B.slots.some((q) => q?.w) ? 'Красная точка — краденое: лавочники его не берут. Спросите в трактире, кто его скупает.' : 'Верхний ряд с цифрами — пояс: он всегда под рукой. Нажмите на вещь, чтобы рассмотреть её.'; const L = [], c = cur; if (s && shop) { L.push(btn(mine(c) ? 'Продать' : 'Купить', () => trade(c), { cls: 'small main', off: mine(c) && !shop.sell(s) })); if (s.n > 1 && (!mine(c) || shop.sell(s))) L.push(btn(mine(c) ? 'Продать всё' : 'Купить 5', () => trade(c, mine(c) ? s.n : 5), { cls: 'small' })); } else if (s && !mine(c)) { L.push(btn(box.verb(s), () => home(c), { cls: 'small main', icon: 'take' })); if (s.n > 1) L.push(btn('Одну', () => home(c, 1), { cls: 'small' })); } else if (s) {
      if (box) L.push(btn('Положить', () => home(c), { cls: 'small main', icon: 'put' })); if (USE[I.use] && !(s.id === 'flask' && !s.f)) L.push(btn(USE[I.use], () => act(c), { cls: 'small' + (box ? '' : ' main') })); if (!box) { if (c.i >= BELT) L.push(btn('На пояс', () => { const f = B.slots.findIndex((q, i) => i < BELT && !q); move(c, { L: B.slots, i: f < 0 ? Math.max(0, B.sel) : f }); }, { cls: 'small' })); else L.push(btn(B.sel === c.i ? 'Убрать' : 'В руку', () => { g.select(c.i, true); refresh(); }, { cls: 'small' })); } if (s.n > 1) L.push(btn('Разделить', () => { const f = B.slots.findIndex((q, i) => !q && (c.i >= BELT ? i >= BELT : true)); if (f < 0) ui.toast('Нет свободной ячейки'); else { shift(B.slots, c.i, B.slots, f, Math.floor(s.n / 2)); B.touch(); g.audio.ui('item'); refresh(); } }, { cls: 'small', icon: 'half' })); if (!box) L.push(btn('На землю', () => { g.dropSlot(c.i, true); cur = null; refresh(); }, { cls: 'small' })); }
    if (box && !s && box.L.some(Boolean)) L.push(btn(box.verb({}) === 'Взять' ? 'Взять всё' : 'Украсть всё', () => { let left = false; for (let i = 0; i < box.L.length; i++) { const q = box.L[i]; if (!q) continue; const m = box.take(q), n = B.add(m); if (n < q.n) box.took?.(q, q.n - n); if (n) { q.n = n; left = true; } else box.L[i] = null; moved = true; if (box.stop?.()) break; } g.audio.ui('cloth'); B.touch(); box.changed?.(); if (left) ui.toast('Рюкзак полон'); if (box.stop?.()) close(); else refresh(); }, { cls: 'small main', icon: 'take' })); if (shop && !s && shop.extra) L.push(...shop.extra(refresh, () => { moved = true; }).map((q) => btn(q.t, q.f, { cls: 'small' + (q.main ? ' main' : ''), icon: q.i || 'talk' }))); ac.replaceChildren(...L); strip.classList.toggle('bad', !!box?.bad && !s);
  };
  const row = el('div.needs', NEEDS.map(([k, ic, t]) => { const b = el('b'); bars[k] = { b, v: -1, e: el('span.need.' + k, { title: t, html: icon(ic, 15) }, el('i', b)) }; return bars[k].e; }));
  const body = el('div.body.inv' + (other ? '.two' : ''), other ? el('div.side', el('div.cap', shop ? 'Товар' : box.name || 'Внутри', other.who ? el('span', other.who) : null), grid(other.L, 0, other.L.length, false, '.g4')) : null, el('div.side', el('div.cap', 'На поясе', row), grid(B.slots, 0, BELT, true), el('div.cap', 'В рюкзаке', el('span.money', pic('coins'), money)), grid(B.slots, BELT, SIZE, false, '.b6')), strip);
  const n = el('div.screen', el('div.panel.wide.invp', el('header', el('h2', other?.title || 'Рюкзак'), btn('', close, { icon: 'close', cls: 'round x', tip: 'Закрыть' })), body)); ui.show('bag', n, { back: close }); if (shop?.first >= 0) for (const c of D.cells.values()) if (c.L === shop.L && c.i === shop.first) cur = c; refresh();
}
