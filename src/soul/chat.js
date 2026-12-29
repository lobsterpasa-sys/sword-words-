import { bondWord } from '../talk/mind.js';
import { low } from '../core/ru.js';
import { clamp } from '../core/math.js';

// Разговор: кто слышит, кто отвечает, когда расходятся. Окно рисует тело игры, сюда приходят слова.
// Мир при этом не останавливается: можно идти, смотреть по сторонам и отвечать на ходу.

const IDLE = 110, AWAY = 7.5;
/** Имя, с которого начали фразу: «Лотта, как дела?». */
const CALL = /^\s*(?:эй,?\s+)?([А-ЯЁа-яё]{3,})\s*[,!—-]/i;

export class Chat {
  constructor(g) { this.g = g; this.on = false; this.p = null; this.Q = []; this.idle = 0; this.n = 0; this.shop = null; this.tick = 0; this.bye = 0; this.typing = false; this.typed = false; this.hs = this.qs = ''; }
  put(...a) { this.g.out.push(['chat', ...a]); }

  // ---------- с кем ----------
  /** Кто слышит героя: рядом и не за стеной. */
  around(R = 8, asleep) { const P = this.g.player, L = []; for (const q of this.g.people?.shown || []) if (q.d < R && q.age > 3 && (asleep || q.act !== 'sleep') && Math.abs(q.y - P.y) < 2.4 && q.see) L.push(q); return L; }
  /** К кому герой обращается: на кого смотрит, с кем уже говорил, кто ближе к середине взгляда. */
  aim() { const g = this.g, P = g.player, c = g.interact.cur; if (c) return c; if (this.p && this.p.d < AWAY && this.p.vis && this.p.act !== 'sleep') return this.p; let b = null, bs = 1e9; for (const q of this.around(6.5)) { const a = Math.abs(((Math.atan2(-(q.x - P.x), -(q.z - P.z)) - P.yaw) % 6.2832 + 9.4248) % 6.2832 - 3.1416), s = q.d + a * 2.2; if (s < bs) { bs = s; b = q; } } return b; }
  label(p) { return p.met ? [p.name, p.family].filter(Boolean).join(' ') : this.g.people.title(p); }
  /** Открыть чат с тем, кто рядом; никого нет — слова услышит ветер. */
  call() { const g = this.g; if (g.ui.screen || g.busy || g.clock.skip > 0) return; if (this.on) { this.put('focus'); return; } const p = this.aim(); if (p) this.start(p); else { this.turn(null); this.open(); } }
  /** Начать разговор: житель поворачивается, здоровается и, бывает, рассказывает новость. */
  start(p) { const g = this.g; if (!p || g.busy || g.clock.skip > 0 || g.ui.screen) return; if (this.on && this.p === p) { this.put('focus'); return; } this.flush(); this.turn(p); this.open(); g.hints.did('greet'); this.meet(p); }
  known(p) { p.met = true; this.note(`Новое знакомство: ${this.g.people.fullTitle(p)}`); this.g.dirtySince += 5; }
  meet(p) {
    const g = this.g; if (!p.met) { if (p.act !== 'sleep') p.waveT = 0.9; this.known(p); } const tip = g.law.tres || p.act === 'sleep' ? null : g.rumor(p), r = g.talk.begin(p); if (r.text || r.acts.length) this.later({ p, r }, 0.3);
    if (tip) { p.said = (p.said || 0) + 1; this.later({ p, r: { text: tip.text, acts: [] }, fn: () => { g.found[tip.q.id] = g.found[tip.q.id] || 1; g.audio.ui('page', 0.6); this.note(`Отмечено на карте: ${tip.q.name}`); g.save(); } }, 1.5); } this.head(); this.chips();
  }
  /** Повернуться к другому собеседнику. null — говорить всем вокруг. */
  turn(p) { if (this.p && this.p !== p) this.let(this.p); this.p = p; this.idle = 0; this.head(); this.chips(); }
  let(p) { if (p.talkT > 0) p.talkT = Math.min(p.talkT, 0.8); }
  /** Кто ещё рядом: список под именем. */
  menu() { const g = this.g; this.put('who', this.around(9).slice(0, 7).map((q) => [q.i, this.label(q), q.met ? low(g.people.title(q)) : 'вы ещё не знакомы', q === this.p ? 1 : 0])); }
  pick(i) { const p = i >= 0 ? this.g.people?.list[i] : null; if (!p) this.turn(null); else if (p !== this.p) this.start(p); }

  // ---------- окно ----------
  open() { this.on = true; this.idle = 0; this.bye = 0; this.put('on'); }
  close() { if (!this.on) return; this.flush(); if (this.p) this.let(this.p); this.on = false; this.bye = 0; this.put('off'); }
  /** Другая страна или другая жизнь: слова остались там. */
  reset() { this.Q.length = 0; this.p = null; this.shop = null; this.close(); this.put('clear'); this.hs = this.qs = ''; }

  // ---------- слова ----------
  /** Герой говорит. */
  send(raw) {
    const g = this.g, t = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 240); this.idle = 0; if (!t || g.busy || g.clock.skip > 0) return; if (!this.on) { this.turn(this.aim()); this.open(); } this.n++; this.flush(); this.line('me', t); g.audio.ui('tick', 0.6);
    const near = this.around(9), c = CALL.exec(t)?.[1]?.toLowerCase().replace(/ё/g, 'е'); let p = this.p; const named = c && near.find((q) => q.met && q !== p && q.name.toLowerCase().replace(/ё/g, 'е') === c); if (named) p = named; else if (!p) { p = near.find((q) => !q.ask?.go) || null; if (!p) { this.note(['Рядом никого: слова уносит ветер.', 'Вас никто не услышал. Подойдите к людям ближе.', 'Тишина. Здесь некому ответить.'][this.n % 3]); return; } }
    if (p !== this.p) { this.turn(p); if (!p.met) { this.known(p); this.head(); } } if (p.act === 'sleep' && !(p.up > g.clock.abs)) { this.later({ p, r: g.talk.begin(p) }, 0.5); return; } this.ask(p, t);
  }
  /** Житель слушает, думает и отвечает. */
  ask(p, t) { const r = this.g.talk.reply(p, t); p.talkT = Math.max(p.talkT, 1.5); this.later({ p, r }, 0.5 + Math.min(1, r.text.length * 0.006) + Math.random() * 0.25); }
  later(q, t) { q.t = t; this.Q.push(q); if (q.r.text) this.put('dots', 1); }
  /** Не заставлять ждать: всё, что житель ещё не договорил, — сразу. */
  flush() { while (this.Q.length) { const q = this.Q.shift(); this.tell(q, true); } }
  tell(q, fast) {
    const g = this.g, { p, r } = q; this.put('dots', 0); if (!g.people) return; if (r.text) { this.line('man', r.text, p); if (!fast || !this.Q.length) { this.mute = true; g.say(p, r.text, clamp(2.2 + r.text.length * 0.045, 2.8, 9)); this.mute = false; } } q.fn?.(); for (const s of r.acts?.length ? g.deeds.run(r.acts, p) : []) this.note(s); const T = r.acts?.find((a) => a.t === 'trade'); if (T) this.shop = { t: fast ? 0.1 : 0.9, p, tab: T.tab, id: T.id };
    if (r.dr) this.put('sway', r.dr > 0 ? 1 : -1); if (r.care) this.note('Если это не про игру: вы не одни. Поговорите с близким человеком или позвоните на телефон доверия, это бесплатно и анонимно.'); if (r.end && p === this.p) this.bye = 2.8; if (p === this.p) { this.head(); this.chips(); } g.dirtySince += 1;
  }
  note(t) { this.line('sys', t); }
  /** Чужие слова рядом: приветствия, ворчание, болтовня на площади. */
  hear(p, t) { const F = this.g.set.feed; if (this.mute || F === 'off' || p.d > (F === 'all' ? 12 : 4.5)) return; this.line('man', t, p, true); }
  line(k, t, p, by) { this.put('line', k, p ? this.label(p) : '', t, by ? 1 : 0); }

  // ---------- вид ----------
  head() { const g = this.g, p = this.p; let h; if (!p) h = ['Всем вокруг', 'ответит, кто услышит', '']; else { const r = g.minds.of(p).r; h = [this.label(p), [p.met ? low(g.people.title(p)) : '', p.ask?.k === 'follow' ? 'идёт с вами' : '', bondWord(r, p.female)].filter(Boolean).join(' · '), r <= -25 ? 'bad' : r >= 35 ? 'good' : '']; } const s = h.join('|'); if (s !== this.hs) { this.hs = s; this.put('head', ...h, p ? p.i : -1); } }
  chips() {
    const g = this.g, p = this.p; if (!g.talk) return; const L = p ? g.talk.quick(p) : this.around(9).length ? ['Всем привет!', 'Кто-нибудь подскажет дорогу?', 'Что нового в городе?'] : [], h = p && p.act !== 'sleep' && g.bag.hand; if (h && h.id !== 'letter' && !L.some((x) => /^(Беру|Бросаем|Камень|Подскажи|10)/.test(x))) L.splice(Math.min(2, L.length), 0, `Возьми ${g.talk.ware(h.id, 2) || 'это'}, это подарок`); if (p && !L.includes('Проснись!')) L.push('Пока!'); const k = L.join('|'); if (k === this.qs) return; this.qs = k; this.put('chips', L);
  }

  // ---------- каждую долю секунды ----------
  update(dt) {
    const g = this.g, p = this.p; if ((this.tick -= dt) <= 0) { this.tick = 0.5; if (this.on) { this.head(); if (!this.Q.length) this.chips(); } } const q = this.Q[0]; if (q && (q.t -= dt) <= 0) { this.Q.shift(); this.tell(q); if (this.Q.length && this.Q[0].r.text) this.put('dots', 1); }
    if (this.shop && (this.shop.t -= dt) <= 0) { const s = this.shop; this.shop = null; if (!g.ui.screen && !g.busy) g.trade.open(s.p, s); return; } if (!this.on) return; if (g.clock.skip > 0) { this.close(); return; }
    if (this.bye > 0 && (this.bye -= dt) <= 0) { if (!this.typed) this.close(); return; } if (!p) return; const busy = p.ask && (p.ask.go || p.ask.k === 'flee' || p.ask.k === 'back'); if (!busy && this.idle < IDLE && p.talkT < 0.7) p.talkT = 1.4; if (!this.typed) this.idle += dt;
    if (p.d > (p.ask ? 30 : AWAY) || !p.vis) { const n = p.name; this.turn(null); if (!p.ask) this.note(`Вы отошли: ${n} вас больше не слышит.`); if (!this.typed) this.close(); } else if (this.idle > IDLE && !this.typed) this.close(); else if (this.idle > IDLE) { this.turn(null); this.note(`${p.name} возвращается к своим делам.`); }
  }
}
