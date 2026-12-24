import { el, icon } from './dom.js';
import { bondWord } from '../talk/mind.js';
import { low } from '../core/ru.js';
import { clamp } from '../core/math.js';

// Разговор. Лента с последними словами и строкой «Написать…» видна всегда, окно разговора открывается поверх игры.
// Мир при этом не останавливается: можно идти, смотреть по сторонам и отвечать на ходу.

const KEEP = 90, IDLE = 110, AWAY = 7.5, OLD = 16;
/** Имя, с которого начали фразу: «Лотта, как дела?». */
const CALL = /^\s*(?:эй,?\s+)?([А-ЯЁа-яё]{3,})\s*[,!—-]/i;

export class Chat {
  constructor(ui) {
    const g = ui.g, quiet = (e) => e.stopPropagation(), hold = (e) => e.preventDefault(); this.ui = ui; this.g = g; this.on = false; this.typing = false; this.kb = false; this.p = null; this.L = []; this.Q = []; this.idle = 0; this.past = []; this.pi = 0; this.quick = []; this.shop = null; this.tick = 0;
    this.fl = el('div.fl', { 'aria-hidden': 'true' }); this.fw = el('span'); this.fb = el('button.fw', { type: 'button', 'aria-label': 'Написать жителям', onpointerdown: (e) => { e.stopPropagation(); if (e.pointerType === 'touch') g.input.setTouch(true); }, onclick: () => this.call(true) }, el('span.ic', { html: icon('talk', 17) }), this.fw); this.feed = el('div.feed', this.fl, this.fb);
    this.nm = el('b'); this.sb = el('span'); this.who = el('button.cn', { type: 'button', 'aria-label': 'С кем говорить', onpointerdown: hold, onclick: () => this.menu() }, el('div', this.nm, this.sb), el('i', { html: icon('chev', 17) })); this.ls = el('div.cw', { hidden: true }); this.log = el('div.cl', { role: 'log', 'aria-live': 'polite' }); this.qk = el('div.cq');
    this.inp = el('input', { type: 'text', maxlength: '240', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'sentences', spellcheck: 'false', enterkeyhint: 'send', placeholder: 'Напишите что угодно…', 'aria-label': 'Ваши слова' }); this.form = el('form.cf', { onsubmit: (e) => { e.preventDefault(); this.send(this.inp.value); } }, this.inp, el('button.btn.round.cs', { type: 'submit', 'aria-label': 'Сказать', onpointerdown: hold, html: icon('send', 20) }));
    this.box = el('div.chat', { hidden: true, onpointerdown: quiet, onwheel: quiet }, el('div.ch', this.who, el('button.cx', { type: 'button', 'aria-label': 'Закончить разговор', onpointerdown: hold, onclick: () => this.close(), html: icon('close', 20) })), this.ls, this.log, this.qk, this.form);
    const i = this.inp; i.addEventListener('focus', () => this.typed(true)); i.addEventListener('blur', () => this.typed(false)); i.addEventListener('input', () => { this.idle = 0; });
    i.addEventListener('keydown', (e) => { if (e.repeat && this.stale) { e.preventDefault(); return; } this.stale = false; if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(); } else if (e.code === 'ArrowUp' && this.past.length) { e.preventDefault(); this.pi = Math.max(0, this.pi - 1); i.value = this.past[this.pi]; } else if (e.code === 'ArrowDown' && this.pi < this.past.length) { e.preventDefault(); this.pi++; i.value = this.past[this.pi] || ''; } });
    window.visualViewport?.addEventListener('resize', () => this.fit());
  }

  // ---------- с кем ----------
  /** Кто слышит героя: рядом и не за стеной. */
  around(R = 8, asleep) { const P = this.g.player, L = []; for (const q of this.g.people.shown) if (q.d < R && q.age > 3 && (asleep || q.act !== 'sleep') && Math.abs(q.y - P.y) < 2.4 && P.body.clear(P.x, P.y + P.eye, P.z, q.x, q.y + (q.act === 'sleep' ? 0.7 : 1.3 * q.s), q.z)) L.push(q); return L.sort((a, b) => a.d - b.d); }
  /** К кому герой обращается: на кого смотрит, с кем уже говорил, кто ближе к середине взгляда. */
  aim() { const g = this.g, P = g.player, c = g.interact.cur; if (c?.kind === 'man') return c.o; if (this.p && this.p.d < AWAY && this.p.vis && this.p.act !== 'sleep') return this.p; let b = null, bs = 1e9; for (const q of this.around(6.5)) { const a = Math.abs(((Math.atan2(-(q.x - P.x), -(q.z - P.z)) - P.yaw) % 6.2832 + 9.4248) % 6.2832 - 3.1416), s = q.d + a * 2.2; if (s < bs) { bs = s; b = q; } } return b; }
  label(p) { return p.met ? [p.name, p.family].filter(Boolean).join(' ') : this.g.people.title(p); }
  /** Открыть чат с тем, кто рядом; никого нет — слова услышит ветер. */
  call(focus) { const g = this.g; if (g.state !== 'play' || this.ui.screen || g.busy || g.clock.skip > 0) return; if (this.on) { this.focus(); return; } const p = this.aim(); if (p) this.start(p, focus); else { this.turn(null); this.open(focus); } }
  /** Начать разговор: житель поворачивается, здоровается и, бывает, рассказывает новость. */
  start(p, focus) {
    const g = this.g; if (g.busy || g.clock.skip > 0 || this.ui.screen) return; if (this.on && this.p === p) { if (focus) this.focus(); return; } this.flush(); this.turn(p); this.open(focus); g.hints.did('greet'); this.meet(p);
  }
  meet(p) {
    const g = this.g, first = !p.met; p.met = true; if (first && p.act !== 'sleep') p.waveT = 0.9; if (first) { this.note(`Новое знакомство: ${g.people.fullTitle(p)}`); g.dirtySince += 5; } const tip = g.law.tres || p.act === 'sleep' ? null : g.rumor(p), r = g.talk.begin(p); if (r.text || r.acts.length) this.later({ p, r }, 0.3);
    if (tip) { p.said = (p.said || 0) + 1; this.later({ p, r: { text: tip.text, acts: [] }, fn: () => { g.found[tip.q.id] = g.found[tip.q.id] || 1; g.audio.ui('page', 0.6); this.note(`Отмечено на карте: ${tip.q.name}`); g.save('auto'); } }, 1.5); } this.chips();
  }
  /** Повернуться к другому собеседнику. null — говорить всем вокруг. */
  turn(p) { if (this.p && this.p !== p) this.let(this.p); this.p = p; this.idle = 0; this.head(); this.chips(); }
  let(p) { if (p.talkT > 0) p.talkT = Math.min(p.talkT, 0.8); }
  /** Кто ещё рядом. */
  menu() {
    const L = this.around(9), g = this.g; if (!this.ls.hidden) { this.ls.hidden = true; return; } const row = (n, s, f, on) => el('button' + (on ? '.on' : ''), { type: 'button', onpointerdown: (e) => e.preventDefault(), onclick: () => { this.ls.hidden = true; f(); } }, el('b', n), s ? el('span', s) : null);
    this.ls.replaceChildren(...L.slice(0, 7).map((q) => row(this.label(q), q.met ? low(g.people.title(q)) : 'вы ещё не знакомы', () => { if (q !== this.p) this.start(q); }, q === this.p)), row('Сказать всем', L.length ? 'ответит, кто услышит' : 'рядом никого нет', () => this.turn(null), !this.p)); this.ls.hidden = false;
  }

  // ---------- окно ----------
  open(focus) { const u = this.ui; this.on = true; this.idle = 0; this.box.hidden = false; this.ls.hidden = true; u.root.classList.add('chatting'); this.fit(); this.log.scrollTop = 1e6; if (focus || !this.g.input.touch) this.focus(); }
  focus() { const g = this.g; this.typing = true; this.stale = true; g.input.down.clear(); g.input.unlock(); this.inp.focus({ preventScroll: true }); }
  /** Пока герой печатает на телефоне, холст не сжимается вслед за клавиатурой. */
  typed(v) { const c = this.g.canvas; this.typing = v; clearTimeout(this.fz); if (v && this.g.input.touch) { if (!c.style.height) { this.fw0 = innerWidth; c.style.width = c.clientWidth + 'px'; c.style.height = c.clientHeight + 'px'; } } else this.fz = setTimeout(() => { if (!this.typing) this.thaw(); }, 380); this.fit(); }
  thaw() { const s = this.g.canvas.style; if (!s.height) return; s.width = s.height = ''; this.g.need = 3; }
  close() {
    if (!this.on) return; this.flush(); if (this.p) this.let(this.p); this.on = false; this.typing = false; this.bye = 0; this.box.hidden = true; this.inp.blur(); this.inp.value = ''; this.ui.root.classList.remove('chatting', 'typing', 'land'); this.kb = false; this.age(); if (!this.g.input.touch && this.g.state === 'play' && !this.ui.screen) this.g.input.lock();
  }
  /** Другая страна или другая игра: слова остались там. */
  reset() { this.Q.length = 0; this.p = null; this.shop = null; this.close(); this.L.length = 0; this.past.length = 0; this.pi = 0; this.log.replaceChildren(); this.fl.replaceChildren(); this.dots(null); this.foot(); }
  /** Размер и место окна: над джойстиком на телефоне, над поясом на компьютере, над клавиатурой — пока печатают. */
  fit() {
    const g = this.g, Y = this.ui.lay, H = this.ui.root.classList; if (!Y || !this.on) return; const T = g.input.touch, S = Y.S, V = window.visualViewport, W = innerWidth, vh = Math.min(innerHeight, V && V.scale < 1.05 ? V.height : 1e5), kb = T && this.typing && vh < (this.h0 || vh) - 70; if (!kb) { this.h0 = Math.max(vh, this.typing ? this.h0 || 0 : 0); this.k = W >= vh ? 'L' : 'P'; } if (this.fw0 && W !== this.fw0) { this.fw0 = 0; this.thaw(); } this.kb = kb; H.toggle('typing', kb); H.toggle('land', T && this.k === 'L' && !this.ui.screen);
    const q = this.box.style, z = clamp(Y.scale('feed'), 0.75, 1.7), st = Y.rect('stick'), stick = T && !this.ui.stick.classList.contains('no'); let l = S.l + 8, t = S.t + 6, w, h; if (kb) { t = S.t + 3 + (V?.offsetTop || 0); l = S.l + 4; w = this.k === 'L' ? Math.min(W * 0.68, 640) : W - S.l - S.r - 8; h = Math.min(vh - S.t - 6, 360); } else if (this.k === 'L' && T) { w = clamp(W * 0.5 * z, 290, 520); h = clamp((stick && st.x < l + w ? st.y - 5 : vh * 0.62) - t, 168, vh - t - 8); } else if (T) { const c = Y.rect('comp'), top = c.h && c.y < vh * 0.3 ? c.y + c.h + 4 : 62; t = Math.max(t, top); w = W - S.l - S.r - 16; h = clamp(Math.min(vh * 0.5, stick && st.y > vh * 0.4 ? st.y - 6 : 1e4) - t, 190, 380); } else { const b = Y.rect('belt'); w = clamp(W * 0.3, 330, 450) * z; h = clamp(vh * 0.46, 230, 460); l = 18; t = vh - 16 - h; if (l + w > b.x - 8 && b.y > vh / 2) t = b.y - 10 - h; if (t < 58) { h = Math.max(200, h - 58 + t); t = 58; } }
    q.left = Math.round(l) + 'px'; q.top = Math.round(t) + 'px'; q.width = Math.round(w) + 'px'; q.height = Math.round(h) + 'px'; q.setProperty('--z', z.toFixed(2)); this.ui.root.style.setProperty('--cb', Math.round(t + h) + 'px'); this.log.scrollTop = 1e6;
  }

  // ---------- слова ----------
  /** Герой говорит. */
  send(raw) {
    const g = this.g, t = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 240); this.idle = 0; if (!t) { if (!g.input.touch) this.close(); return; } if (g.busy || g.clock.skip > 0) return; this.inp.value = ''; if (this.past[this.past.length - 1] !== t) this.past.push(t); if (this.past.length > 30) this.past.shift(); this.pi = this.past.length; this.flush(); this.line('me', t); g.audio.ui('tick', 0.6);
    const near = this.around(9), c = CALL.exec(t)?.[1]?.toLowerCase().replace(/ё/g, 'е'); let p = this.p; const named = c && near.find((q) => q.met && q !== p && q.name.toLowerCase().replace(/ё/g, 'е') === c); if (named) p = named; else if (!p) { p = near.find((q) => q.d < 9 && !q.ask?.go) || null; if (!p) { this.note(['Рядом никого: слова уносит ветер.', 'Вас никто не услышал. Подойдите к людям ближе.', 'Тишина. Здесь некому ответить.'][this.past.length % 3]); return; } }
    if (p !== this.p) { this.turn(p); if (!p.met) { p.met = true; this.note(`Новое знакомство: ${g.people.fullTitle(p)}`); this.head(); } } if (p.act === 'sleep' && !(p.up > g.clock.abs)) { this.later({ p, r: g.talk.begin(p) }, 0.5); return; } this.ask(p, t);
  }
  /** Житель слушает, думает и отвечает. */
  ask(p, t) {
    const g = this.g, r = g.talk.reply(p, t), q = { p, r }; p.talkT = Math.max(p.talkT, 1.5); this.later(q, 0.5 + Math.min(1, r.text.length * 0.006) + Math.random() * 0.25); if (!g.brain?.on) return; q.hold = true; g.brain.ask(p, t, r).then((s) => { if (s) r.text = s; }, () => {}).finally(() => { q.hold = false; });
  }
  later(q, t) { q.t = t; this.Q.push(q); if (q.r.text) this.dots(q.p); }
  /** Не заставлять ждать: всё, что житель ещё не договорил, — сразу. */
  flush() { while (this.Q.length) { const q = this.Q.shift(); this.tell(q, true); } }
  tell(q, fast) {
    const g = this.g, { p, r } = q; this.dots(null); if (!g.people) return; if (r.text) { this.line('man', r.text, p); if (!fast || !this.Q.length) { this.mute = true; g.people.say(p, r.text, clamp(2.2 + r.text.length * 0.045, 2.8, 9)); this.mute = false; } } q.fn?.(); for (const s of r.acts?.length ? g.deeds.run(r.acts, p) : []) this.note(s); const T = r.acts?.find((a) => a.t === 'trade'); if (T) this.shop = { t: fast ? 0.1 : 0.9, p, tab: T.tab, id: T.id };
    if (r.dr) this.sway(r.dr); if (r.care) this.note('Если это не про игру: вы не одни. Поговорите с близким человеком или позвоните на телефон доверия, это бесплатно и анонимно.'); if (r.end && p === this.p) this.bye = 2.8; if (p === this.p) { this.head(); this.chips(); } g.dirtySince += 1;
  }
  /** Отношение изменилось: имя вспыхивает теплом или холодом. */
  sway(d) { const c = this.sb.classList; c.remove('up', 'dn'); void this.sb.offsetWidth; c.add(d > 0 ? 'up' : 'dn'); }
  note(t) { this.line('sys', t); }
  /** Чужие слова рядом: приветствия, ворчание, болтовня на площади. */
  hear(p, t) { const F = this.g.set.feed; if (this.mute || F === 'off' || this.g.state !== 'play' || p.d > (F === 'all' ? 12 : 4.5)) return; this.line('man', t, p, true); }
  line(k, t, p, by) {
    const L = this.L, o = { k, t, who: p ? this.label(p) : '', at: 0, by }, last = L[L.length - 1]; if (last && last.t === t && last.k === k && last.who === o.who) return; L.push(o); if (L.length > KEEP) { L.shift(); this.log.firstChild?.remove(); } const e = el(`div.${k}` + (by ? '.by' : ''), k === 'man' && (!last || last.who !== o.who || last.k !== 'man') ? el('b', o.who) : null, el('span', t)); this.log.append(e); if (this.dt) this.log.append(this.dt); this.log.scrollTop = 1e6;
    const f = el(`div.${k}`, k === 'sys' ? null : el('b', (k === 'me' ? 'Вы' : o.who) + ': '), t); f.o = o; this.fl.append(f); while (this.fl.children.length > 3) this.fl.firstChild.remove(); this.age();
  }
  /** «…» — собеседник думает. */
  dots(p) { this.dt?.remove(); this.dt = p ? el('div.man.dots', el('i'), el('i'), el('i')) : null; if (this.dt) { this.log.append(this.dt); this.log.scrollTop = 1e6; } }
  age() { for (const f of this.fl.children) f.classList.toggle('old', f.o.at > OLD); }

  // ---------- вид ----------
  head() { const g = this.g, p = this.p; if (!p) { this.nm.textContent = 'Всем вокруг'; this.sb.textContent = 'ответит, кто услышит'; this.sb.dataset.r = ''; return; } const r = g.minds.of(p).r; this.nm.textContent = this.label(p); this.sb.textContent = [p.met ? low(g.people.title(p)) : '', p.ask?.k === 'follow' ? 'идёт с вами' : '', bondWord(r, p.female)].filter(Boolean).join(' · '); this.sb.dataset.r = r <= -25 ? 'bad' : r >= 35 ? 'good' : ''; }
  chips() {
    const g = this.g, p = this.p, L = p ? g.talk.quick(p) : this.around(9).length ? ['Всем привет!', 'Кто-нибудь подскажет дорогу?', 'Что нового в городе?'] : [], h = p && p.act !== 'sleep' && g.bag.hand; if (h && h.id !== 'letter' && !L.some((x) => /^(Беру|Бросаем|Камень|Подскажи|10)/.test(x))) L.splice(Math.min(2, L.length), 0, `Возьми ${g.talk.ware(h.id, 2) || 'это'}, это подарок`); if (p && !L.includes('Проснись!')) L.push('Пока!');
    const k = L.join('|'); if (k === this.qs) return; this.qs = k; this.qk.replaceChildren(...L.map((t) => el('button', { type: 'button', onpointerdown: (e) => { if (this.typing) e.preventDefault(); }, onclick: () => this.send(t) }, t))); this.qk.scrollLeft = 0;
  }
  /** Подпись строки в ленте. */
  foot() { const g = this.g; this.fw.replaceChildren(...(g.input.touch ? ['Написать…'] : [el('kbd', this.ui.key('chat')), 'написать'])); this.feed.classList.toggle('off', g.set.feed === 'off'); }
  /** Образцы, пока игрок расставляет надписи по экрану. */
  sample(v) { if (v) { this.close(); this.keep = [...this.fl.children]; this.fl.replaceChildren(el('div.man', el('b', 'Лотта Обер: '), 'Доброе утро! Похлёбка ещё горячая.'), el('div.me', el('b', 'Вы: '), 'Что нового в городе?'), el('div.sys', 'Отмечено на карте: Библиотека')); } else if (this.keep) { this.fl.replaceChildren(...this.keep); this.keep = null; } this.foot(); }

  // ---------- каждый кадр ----------
  update(dt) {
    const g = this.g, p = this.p; for (const f of this.fl.children) if (f.o) f.o.at += dt; if ((this.tick -= dt) <= 0) { this.tick = 0.5; this.age(); if (this.on) { this.head(); if (!this.Q.length) this.chips(); } }
    const q = this.Q[0]; if (q && !q.hold && (q.t -= dt) <= 0) { this.Q.shift(); this.tell(q); if (this.Q.length && this.Q[0].r.text) this.dots(this.Q[0].p); }
    if (this.shop && (this.shop.t -= dt) <= 0) { const s = this.shop; this.shop = null; if (!this.ui.screen && !g.busy) g.trade.open(s.p, s); return; } if (!this.on) return; if (g.clock.skip > 0) { this.close(); return; }
    if (this.bye > 0 && (this.bye -= dt) <= 0) { if (g.input.touch || !this.inp.value) this.close(); return; } if (!p) return; const busy = p.ask && (p.ask.go || p.ask.k === 'flee' || p.ask.k === 'back'); if (!busy && this.idle < IDLE) p.talkT = Math.max(p.talkT, 0.7); if (!this.inp.value) this.idle += dt;
    if (p.d > (p.ask ? 30 : AWAY) || !p.vis) { const n = p.name; this.turn(null); if (!p.ask) this.note(`Вы отошли: ${n} вас больше не слышит.`); if (!this.typing) this.close(); } else if (this.idle > IDLE && !this.typing) this.close(); else if (this.idle > IDLE) { this.turn(null); this.note(`${p.name} возвращается к своим делам.`); }
  }
}
