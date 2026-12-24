import { CHAT } from '../game/keys.js';
import { el, btn, icon } from './dom.js';
import { clamp } from '../core/math.js';

// Где что лежит на экране: джойстик, кнопки, пояс, надписи. Раскладок три: телефон лёжа (L), телефон стоя (P), компьютер (D).
// Место считается от ближайшего края или от середины экрана, поэтому раскладка переживает поворот и окно другого размера.

/** n — имя, k — в каких раскладках есть, c — держится за свою середину (иначе за край), t — его касаются пальцем, h — можно спрятать. */
export const PARTS = {
  stick: { n: 'Джойстик', k: 'LP', c: 1, t: 1 }, jump: { n: 'Прыжок', k: 'LP', c: 1, t: 1, h: 1 }, crouch: { n: 'Присесть', k: 'LP', c: 1, t: 1, h: 1 }, use: { n: 'Рука: главное действие', k: 'LP', c: 1, t: 1, h: 1 }, lamp: { n: 'Фонарь', k: 'LP', c: 1, t: 1, h: 1 }, chat: { n: 'Разговор', k: 'LP', c: 1, t: 1, h: 1 },
  belt: { n: 'Пояс на 8 ячеек', k: 'LPD', t: 1 }, prompt: { n: 'Надпись действия', k: 'LPD', t: 1 }, feed: { n: 'Лента разговоров', k: 'LPD', h: 1 }, plate: { n: 'Часы', k: 'LPD', t: 1, h: 1 }, comp: { n: 'Компас', k: 'LPD', h: 1 }, top: { n: 'Карта, журнал, меню', k: 'LPD', t: 1 }, keys: { n: 'Памятка клавиш', k: 'D', h: 1 },
};
if (!CHAT) { delete PARTS.chat; delete PARTS.feed; }
export const KINDS = { L: 'телефон лёжа', P: 'телефон стоя', D: 'компьютер' };

/** Раскладка «как сделали мы»: ax, ay — к какому краю привязано (0, ½, 1), x, y — отступ от него. */
function base(K, W, H, S) {
  const o = {}, w = W - S.l - S.r, R = clamp(Math.min(W, H) * 0.15, 46, 78), put = (id, ax, ay, x, y) => { o[id] = { ax, ay, x, y }; };
  put('plate', 0, 0, 12, 10); put('comp', 0.5, 0, 0, K === 'P' ? 58 : 8); put('top', 1, 0, -12, 10); if (K === 'D') { o.cell = clamp(Math.round(H * 0.056), 42, 58); put('belt', 0.5, 1, 0, -12); put('prompt', 0.5, 1, 0, -Math.max(H * 0.17, o.cell + 74)); put('feed', 0, 1, 18, -16); put('keys', 1, 1, -16, -12); return o; }
  let up = 0; if (K === 'L') { // пояс ложится между джойстиком и кнопками
    const a = R * 2.45 + 14, b = 170; o.cell = clamp(Math.floor((w - a - b) / 9) - 3, 30, 50); const L = (o.cell + 3) * 9, c = L > w - a - b ? (a + w - b) / 2 : clamp(w / 2, a + L / 2, w - b - L / 2); put('belt', 0.5, 1, Math.round(c - w / 2), -7); put('prompt', 0.5, 1, 0, -(o.cell + 46)); put('chat', 0, 0, 35, 86); put('feed', 0, 0, 66, 64);
  } else { o.cell = clamp(Math.floor((w - 10) / 9) - 3, 28, 56); up = o.cell + 42; put('belt', 0.5, 1, 0, -7); put('prompt', 0.5, 1, 0, -(up + 172)); put('chat', 0, 0, 35, 138); put('feed', 0, 0, 66, 116); }
  put('stick', 0, 1, R * 1.45 + 6, -(R * 1.45 + 10 + up)); put('jump', 1, 1, -54, -54 - up); put('crouch', 1, 1, -133, -41 - up); put('use', 1, 1, -127, -118 - up); put('lamp', 1, 1, -41, -131 - up); return o;
}

/** Раскладка из памяти: только известные части и разумные числа. */
export function cleanLay(v) {
  const o = {}; for (const K in KINDS) { const src = v?.[K]; if (!src || typeof src !== 'object') continue; for (const id in PARTS) { const q = src[id]; if (!q || typeof q !== 'object' || !PARTS[id].k.includes(K)) continue; const c = {}, n = (x, a, b) => (Number.isFinite(x) ? clamp(x, a, b) : undefined); for (const k of ['ax', 'ay']) if ([0, 0.5, 1].includes(q[k])) c[k] = q[k]; const x = n(q.x, -4000, 4000), y = n(q.y, -4000, 4000), s = n(q.s, 0.5, 2), a = n(q.o, 0.15, 1); if (x !== undefined && y !== undefined && c.ax !== undefined && c.ay !== undefined) { c.x = x; c.y = y; } else { delete c.ax; delete c.ay; } if (s !== undefined) c.s = s; if (a !== undefined) c.o = a; if (q.h === 1 && PARTS[id].h) c.h = 1; if (Object.keys(c).length) (o[K] || (o[K] = {}))[id] = c; } } return o;
}

export class Layout {
  constructor(ui) { this.ui = ui; this.g = ui.g; this.probe = el('div', { style: 'position:absolute;visibility:hidden;padding:var(--st) var(--sr) var(--sb) var(--sl)' }); ui.root.append(this.probe); this.S = { l: 0, r: 0, t: 0, b: 0 }; this.kind = 'D'; this.B = {}; this.editing = false; }
  now() { return !this.g.input.touch ? 'D' : innerWidth >= innerHeight ? 'L' : 'P'; }
  /** Настройка части: наша, поверх неё — игрока. */
  get(id) { return { s: 1, o: 1, h: 0, ...this.B[id], ...this.g.set.lay[this.kind]?.[id] }; }
  put(id, v) { const L = this.g.set.lay, K = L[this.kind] || (L[this.kind] = {}); K[id] = { ...K[id], ...v }; }
  scale(id) { return this.get(id).s * this.g.set.hud; }
  apply() {
    const ui = this.ui, W = innerWidth, H = innerHeight; if (W < 40 || H < 40) return; const c = getComputedStyle(this.probe), S = this.S, px = (k) => parseFloat(c[k]) || 0; S.l = px('paddingLeft'); S.r = px('paddingRight'); S.t = px('paddingTop'); S.b = px('paddingBottom'); this.W = W; this.H = H; this.kind = this.now(); this.B = base(this.kind, W, H, S);
    ui.part.belt.style.setProperty('--cell', this.B.cell + 'px'); for (const id in PARTS) this.place(id);
  }
  place(id) {
    const P = PARTS[id], e = this.ui.part[id], K = this.kind, W = this.W, H = this.H, S = this.S, c = this.get(id), on = P.k.includes(K) && !(c.h && P.h); if (id === 'stick') this.ui.dp.classList.toggle('no', !on); e.classList.toggle('no', !on && !(this.editing && P.k.includes(K))); if (!P.k.includes(K)) return; const k = this.scale(id), o = clamp(c.o * this.g.set.dim, 0.12, 1) * (on ? 1 : 0.35);
    let X = S.l + c.ax * (W - S.l - S.r) + c.x, Y = S.t + c.ay * (H - S.t - S.b) + c.y; const px = P.c ? 0.5 : c.ax, py = P.c ? 0.5 : c.ay, inp = this.g.input; if (id === 'stick') { const R = inp.R0 = clamp(Math.min(W, H) * 0.15, 46, 78) * k, d = inp.arrows ? 92 * k : R; X = fit(X, d * 2, 0.5, S.l, W - S.r); Y = fit(Y, d * 2, 0.5, S.t, H - S.b); inp.home = { x: X, y: Y }; const D = this.ui.dp.style; D.left = X + 'px'; D.top = Y + 'px'; D.transform = `translate(-50%,-50%) scale(${k})`; D.opacity = o; e.style.setProperty('--o', o); this.ui.idleStick(); return; }
    X = fit(X, e.offsetWidth * k, px, S.l, W - S.r); Y = fit(Y, e.offsetHeight * k, py, S.t, H - S.b); const q = e.style; q.left = X + 'px'; q.top = Y + 'px'; q.transformOrigin = `${px * 100}% ${py * 100}%`; q.transform = `translate(${-px * 100}%,${-py * 100}%) scale(${k})`; q.setProperty('--o', o); q.textAlign = px === 0 ? 'left' : px === 1 ? 'right' : 'center';
  }
  /** Прямоугольник части на экране. */
  rect(id) { if (id === 'stick') { const i = this.g.input, r = i.arrows ? 92 * this.scale(id) : i.R0; return { x: i.home.x - r, y: i.home.y - r, w: r * 2, h: r * 2 }; } const r = this.ui.part[id].getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }
  /** Поставить часть серединой в точку: сама выберет, от какого края считать. */
  drop(id, cx, cy) {
    const P = PARTS[id], S = this.S, W = this.W - S.l - S.r, H = this.H - S.t - S.b, r = this.rect(id), third = (v, L) => (v < L * 0.36 ? 0 : v > L * 0.64 ? 1 : 0.5), x = clamp(cx - S.l, r.w / 2, Math.max(r.w / 2, W - r.w / 2)), y = clamp(cy - S.t, r.h / 2, Math.max(r.h / 2, H - r.h / 2)), ax = r.w > W * 0.7 ? 0.5 : third(x, W), ay = third(y, H), px = P.c ? 0 : (ax - 0.5) * r.w, py = P.c ? 0 : (ay - 0.5) * r.h; this.put(id, { ax, ay, x: Math.round(x + px - ax * W), y: Math.round(y + py - ay * H) }); this.place(id);
  }
}
/** Вернуть часть в пределы экрана. v — точка, за которую она держится, p — где эта точка на самой части. */
const fit = (v, L, p, a, b) => { const lo = a + 3 + L * p, hi = b - 3 - L * (1 - p); return Math.round(lo > hi ? (a + b) / 2 + (p - 0.5) * L : clamp(v, lo, hi)); };

// ---------- расстановка ----------
/** Экран, где части двигают пальцем или мышью. */
export function layout(ui, g) {
  const Y = ui.lay, back = () => { Y.editing = false; ui.sample(false); removeEventListener('resize', re); Y.apply(); g.saveSettings(); ui.open('settings', 'ctl'); }; Y.editing = true; ui.sample(true); let cur = null, H = {};
  const name = el('b'), size = el('input', { type: 'range', min: '0.5', max: '2', step: '0.05', 'aria-label': 'Размер' }), sizeO = el('output'), dim = el('input', { type: 'range', min: '0.15', max: '1', step: '0.05', 'aria-label': 'Непрозрачность' }), dimO = el('output'), eye = btn('Спрятать', () => { Y.put(cur, { h: Y.get(cur).h ? 0 : 1 }); Y.place(cur); draw(); }, { cls: 'small' }), grip = el('div.lt', el('i', { html: icon('grip', 18) }), name, el('small')), box = el('div.lbox', grip, el('div.lset', el('label', 'Размер'), el('div.rng', size, sizeO), el('label', 'Яркость'), el('div.rng', dim, dimO)), el('div.line', eye, btn('Для левши', () => { mirror(Y); draw(); g.audio.ui('click'); }, { cls: 'small' }), btn('Как было', () => { delete g.set.lay[Y.kind]; Y.apply(); draw(); g.audio.ui('click'); }, { cls: 'small' }), btn('Готово', back, { cls: 'small main' })));
  let mv = null; for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) grip.addEventListener(t, (e) => { if (t === 'pointerdown') { const r = box.getBoundingClientRect(); mv = { x: e.clientX - r.left, y: e.clientY - r.top, id: e.pointerId }; try { grip.setPointerCapture(e.pointerId); } catch { /* палец уже поднят */ } } else if (mv && e.pointerId === mv.id) { if (t !== 'pointermove') { mv = null; return; } moved = true; const w = box.offsetWidth, h = box.offsetHeight; box.style.cssText = `transform:none;bottom:auto;left:${clamp(e.clientX - mv.x, 0, Math.max(0, innerWidth - w))}px;top:${clamp(e.clientY - mv.y, 0, Math.max(0, innerHeight - h))}px`; } });
  let moved = false; const hs = el('div'), n = el('div.screen.ledit', hs, box), pc = (v) => Math.round(v * 100) + '%';
  const draw = () => { // рамки вокруг частей: золотая — выбрана, красная — две кнопки мешают друг другу
    const L = Object.keys(PARTS).filter((id) => PARTS[id].k.includes(Y.kind)); if (cur && !L.includes(cur)) cur = null; for (const id in H) if (!L.includes(id)) { H[id].remove(); delete H[id]; }
    const R = Object.fromEntries(L.map((id) => [id, Y.rect(id)])); for (const id of L) { const r = R[id], e = H[id] || (H[id] = handle(id)), m = 5, c = Y.get(id), hit = PARTS[id].t && !c.h && L.some((q) => q !== id && PARTS[q].t && !Y.get(q).h && cross(r, R[q])); e.style.cssText = `left:${r.x - m}px;top:${r.y - m}px;width:${r.w + m * 2}px;height:${r.h + m * 2}px`; e.className = 'hnd' + (id === cur ? ' on' : '') + (hit ? ' bad' : '') + (c.h ? ' hid' : ''); if (PARTS[id].c) e.classList.add('r'); }
    const c = cur && Y.get(cur); name.textContent = cur ? PARTS[cur].n : 'Двигайте всё, что хотите'; name.nextSibling.textContent = cur ? (c.h ? 'Спрятано' : 'Тяните пальцем') : `Раскладка: ${KINDS[Y.kind]}`; for (const e of [size, dim, eye]) e.disabled = !cur; eye.disabled = !cur || !PARTS[cur].h; eye.lastChild.textContent = c?.h ? 'Показать' : 'Спрятать'; size.value = c ? c.s : 1; dim.value = c ? c.o : 1; sizeO.textContent = pc(+size.value); dimO.textContent = pc(+dim.value);
    const r = cur && R[cur]; if (!moved) box.classList.toggle('low', !!r && r.y + r.h / 2 < Y.H * 0.42); // окошко уступает место тому, что двигают
  };
  const handle = (id) => { const e = el('div.hnd', el('span', PARTS[id].n)); let d = null; e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); cur = id; const r = Y.rect(id); d = { x: ev.clientX - r.x - r.w / 2, y: ev.clientY - r.y - r.h / 2, id: ev.pointerId, X: ev.clientX, Y: ev.clientY, go: false }; try { e.setPointerCapture(ev.pointerId); } catch { /* палец уже поднят */ } draw(); }); e.addEventListener('pointermove', (ev) => { if (!d || ev.pointerId !== d.id) return; if (!d.go && Math.hypot(ev.clientX - d.X, ev.clientY - d.Y) < 5) return; d.go = true; let x = ev.clientX - d.x, y = ev.clientY - d.y; if (Math.abs(x - Y.W / 2) < 9) x = Y.W / 2; Y.drop(id, x, y); draw(); }); const up = (ev) => { if (d && ev.pointerId === d.id) { if (d.go) g.saveSettings(); d = null; draw(); } }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); hs.append(e); return e; };
  size.addEventListener('input', () => { if (!cur) return; const r = Y.rect(cur); Y.put(cur, { s: +size.value }); Y.place(cur); Y.drop(cur, r.x + r.w / 2, r.y + r.h / 2); draw(); }); dim.addEventListener('input', () => { if (!cur) return; Y.put(cur, { o: +dim.value }); Y.place(cur); draw(); }); const re = () => requestAnimationFrame(() => { if (Y.editing) { moved = false; box.style.cssText = ''; Y.apply(); draw(); } }); addEventListener('resize', re);
  ui.show('layout', n, { back }); Y.apply(); draw();
}
const cross = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 6 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 6;
/** Поменять стороны: джойстик под правую руку, кнопки под левую. */
function mirror(Y) { for (const id of ['stick', 'jump', 'crouch', 'use', 'lamp', 'chat', 'feed']) { if (!PARTS[id]?.k.includes(Y.kind)) continue; const c = Y.get(id); Y.put(id, { ax: 1 - c.ax, ay: c.ay, x: -c.x, y: c.y }); } const b = Y.get('belt'); Y.put('belt', { ax: 1 - b.ax, ay: b.ay, x: -b.x, y: b.y }); Y.apply(); }
