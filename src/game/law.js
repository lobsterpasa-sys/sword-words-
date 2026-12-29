import { openTo } from '../world/names.js';
import { guild } from './guilds.js';
import { KNOCK, THIEF, THIEF_SEEN } from '../life/lines.js';
import { hash01, hashStr } from '../core/rng.js';
import { hhmm } from './time.js';
import { ITEMS, coins } from './items.js';
import { ward } from './deeds.js';

// Закон пяти королевств: чужой дом — чужой. Стук, приглашение, свидетели, стража.

/** Лавка или мастерская в этом доме. */
export const worksIn = (h) => (h.special ? '' : openTo(h.trade));

export class Law {
  constructor(game) { this.g = game; this.permits = {}; this.log = []; this.count = 0; this.grudge = {}; this.tres = null; this.wait = null; this.seen = 0; this.loss = {}; this.beds = {}; this.lt = 0; }
  get T() { return this.g.clock.abs; }
  h() { return this.g.clock.min / 60; }
  /** Открыто ли здание для всех прямо сейчас. */
  free(o) {
    const q = o.house, t = this.h(); if (!q) return o.id !== 'royal'; if (q.open) return t >= q.open[0] && t < q.open[1]; if (q.id === 'royal') return false; if (q.id === 'library') return t >= 7 && t < 20; if (q.id === 'tavern' || q.guild || guild(q.id)) return true; if (q.id === 'hall') return t >= 7 && t < 19; if (q.id === 'smithy') return t >= 6.5 && t < 20; if (q.id === 'barracks') return t >= 6 && t < 22;
    return !!worksIn(q) && !q.outside && t >= 8 && t < 19;
  }
  /** Ключ дома; у каждой страны свои. */
  key(o) { const i = this.g.geo.cur; return (i ? `r${i}` : '') + (o.house ? 'h' + o.house.i : o.id); }
  allowed(o) { return this.free(o) || (this.permits[this.key(o)] || 0) > this.T; }
  permit(o, min) { this.permits[this.key(o)] = this.T + min; for (const k in this.permits) if (this.permits[k] < this.T) delete this.permits[k]; if (this.tres && this.tres.o === o && !this.tres.theft) this.tres = null; }
  of(d) { return this.g.city.interiors.find((o) => o.house === d.house); }

  /** Чей это дом: номер хозяина или −1. */
  owner(o) { const F = (this.g.people.rooms[o?.id] || this.g.people.rooms['h' + o?.house?.i])?.folk || [], v = F.find((p) => p.first) || F[0]; return v ? v.i : -1; }
  /** Можно ли герою спать здесь: снял комнату, пустили хозяева. '' — можно, иначе причина. */
  bed(o) { const g = this.g; if (o?.id === 'tavern') return g.rent && g.rent.i === g.realm.i && g.rent.till > this.T ? '' : 'rent'; return (this.beds[this.key(o)] || 0) > this.T ? '' : 'no'; }
  /** Беда посреди улицы: угроза, грабёж. Стража уже бежит. */
  street(x, z, sec, by) { if (this.tres?.hunt) return; this.tres = { o: ward(x, z), t: 0, hunt: sec, by, street: true }; this.g.audio?.ui('alarm'); this.g.ui.toast('Зовут стражу! Уходите или спрячьтесь', 'bad'); }
  /** Стук: ответят через пару мгновений. */
  knock(d) { if (this.wait) return; const o = this.of(d); this.g.audio?.at('knock', d.cx, d.y + 1.2, d.cz, 1); this.wait = { d, o, t: 1.7 }; }
  answer({ d, o }) {
    const g = this.g, h = d.house, who = g.people.whoHome(h, this.T), up = who.filter((w) => w.awake), adult = up.filter((w) => w.p.age >= 15), t = this.h(), night = t < 6 || t >= 22, pick = (L) => L[Math.floor(hash01(h.i, Math.floor(this.T / 7), 5) * L.length)], say = (s, p) => g.ui.voice(d, s, p);
    if (!who.length) { g.ui.toast(pick(KNOCK.empty)); return; }
    if (this.free(o)) { say(pick(KNOCK.shop), adult[0]?.p); g.doors.open(d, g.player); return; }
    if ((this.grudge[this.key(o)] || 0) > this.T) { say(`Тебя я ${adult[0]?.p.female ? 'запомнила' : 'запомнил'}. Уходи, пока стражу не позвали.`, adult[0]?.p); return; }
    if (!up.length || (night && !adult.length)) { say(pick(KNOCK.sleep)); return; }
    if (!adult.length) { say(pick(KNOCK.child), up[0].p); return; }
    const yes = night ? 0.12 : t >= 20 ? 0.5 : 0.78; if (hash01(h.i, Math.floor(this.T / 180), 9) < yes) { say(pick(KNOCK.yes), adult[0].p); this.permit(o, 90); g.doors.open(d, g.player, { t: 12 }); g.ui.toast('Вас пригласили войти', 'good'); } else say(night ? pick(KNOCK.sleep) : pick(KNOCK.no), adult[0].p);
  }
  /** Кто видит героя: свидетели с прямой видимостью. */
  witness(R, inside) {
    const g = this.g, p = g.player, b = p.body, ex = p.x, ey = p.y + p.eye * 0.85, ez = p.z; for (const q of g.people.shown) {
      if (q.age < 9 || q.d > R || q.ask?.k === 'follow' || (inside ? q.room !== inside : q.room)) continue; if (q.act === 'sleep') { if (q.d < 3.2 && (b.speed || 0) > 3.6) return q; continue; }
      const a = Math.atan2(ex - q.x, ez - q.z); let d = a - q.yaw; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); const lim = p.crouch ? 0.95 : 1.35; if (d > lim && !(q.d < 1.6 && !p.crouch)) continue; if (p.crouch && q.d > R * 0.6) continue; if (b.clear(q.x, q.y + 1.5 * q.s, q.z, ex, ey, ez)) return q;
    } return null;
  }
  /** Вошли, открыв чужую дверь без приглашения: могли заметить с улицы. */
  breakIn(d) { const g = this.g, w = this.witness(11, null); g.doors.open(d, g.player); if (w && hash01(w.key, Math.floor(this.T / 5)) < 0.8) { g.people.say(w, THIEF_SEEN[w.key % THIEF_SEEN.length], 3.5); w.talkT = 3; g.minds.event(w, 'trespass', { victim: this.owner(this.of(d)) }); this.alarm(this.of(d), 24, w); } }
  /** Герой взял чужое; by — кто это видел. Незамеченную кражу хозяева обнаружат позже. */
  theft(o, s, n, by) { const k = this.key(o), q = this.loss[k] || (this.loss[k] = { v: 0, n: 0, what: s.id, at: this.T + 180 + hash01(hashStr(k), this.T) * 900 }); q.v += (ITEMS[s.id]?.p || 1) * n; q.n += n; if ((ITEMS[s.id]?.p || 0) > (ITEMS[q.what]?.p || 0)) q.what = s.id; if (by) q.by = 1; this.g.stats.stolen = (this.g.stats.stolen || 0) + n; }
  returned(o, s, n) { const k = this.key(o), q = this.loss[k]; if (!q) return; q.n -= n; q.v -= (ITEMS[s.id]?.p || 1) * n; if (q.n <= 0) delete this.loss[k]; }
  alarm(o, sec, by, theft) { if (this.tres && this.tres.o === o && this.tres.hunt && !theft) return; if (theft && by) this.g.minds.event(by, 'theft', { victim: this.owner(o) }); this.g.deeds.chase(by); this.tres = { o, t: this.tres?.o === o ? this.tres.t : 0, hunt: sec, by, theft: theft || this.tres?.theft }; this.g.audio?.ui('alarm'); this.g.ui.toast('Вас заметили! Уходите, пока не пришла стража', 'bad'); }

  update(dt) {
    const g = this.g; if ((this.lt -= dt) <= 0) { this.lt = 1.5; for (const k in this.loss) { const q = this.loss[k]; if (!q.told && q.at < this.T && g.minds?.robbed(k, q) !== false) q.told = 1; /* хозяева далеко — узнаем, когда вернёмся */ } } if (this.wait && (this.wait.t -= dt) <= 0) { const w = this.wait; this.wait = null; this.answer(w); }
    const o = g.city.rooms.cur, bad = o && !this.allowed(o) ? o : null; let T = this.tres;
    if (bad && (!T || T.o !== bad)) { // порог чужого дома
      T = this.tres = { o: bad, t: 0, hunt: 0 }; this.scan = 0.8; const late = bad.house && worksIn(bad.house); g.ui.toast(bad.id === 'royal' ? 'Это покои королевской семьи. Посторонним сюда нельзя' : late && g.wasFree === bad ? 'Здесь закрываются. Пора уходить' : 'Вы в чужом доме без спроса. Это преступление', 'bad'); }
    if (o && this.free(o)) g.wasFree = o; if (!T) { this.seen = 0; return; } T.t += dt; const inside = o === T.o;
    if (!T.hunt && inside) { this.scan -= dt; if (this.scan <= 0) { this.scan = 0.35; const w = this.witness(9, o); if (w) { g.people.say(w, THIEF[w.key % THIEF.length], 4); w.talkT = 5; g.minds.event(w, 'trespass', { victim: this.owner(o) }); this.alarm(o, 13, w); } } }
    if (!inside && !T.hunt) { this.tres = null; return; }
    const C = g.ui.chat; /* хозяин ещё слушает объяснения — стража ждёт */ if (T.hunt) { if (inside && !T.theft && C.on && C.p && C.p.home?.o === T.o && C.p.act !== 'sleep') T.hunt = Math.max(T.hunt, 3); T.hunt -= dt; const far = T.o.rect.dist(g.player.x, g.player.z); if (!inside && far > (T.street ? 34 : 16)) { this.crime(T.o, T.street ? 'Угрожал людям, скрылся от стражи' : T.theft ? 'Замечен за кражей, скрылся от стражи' : 'Замечен в чужом доме, скрылся от стражи'); g.ui.toast('Вы ушли от стражи, но случай записан', 'bad'); this.grudge[this.key(T.o)] = this.T + 1440 * 2; this.tres = null; return; } if (T.hunt <= 0) { this.tres = null; if (inside || far < (T.street ? 30 : 12)) this.caught(T.o, T.theft); else this.crime(T.o, T.street ? 'Угрожал людям' : T.theft ? 'Замечен за кражей' : 'Замечен в чужом доме'); } }
    this.seen = T.hunt > 0 ? 2 : 1;
  }
  crime(o, text) { this.count++; this.log.unshift({ day: this.g.clock.day, at: hhmm(this.g.clock.min), date: this.g.clock.date, text: `${text}: ${o.house?.title || o.title || 'дом'}` }); this.log.length = Math.min(this.log.length, 40); this.g.save?.('auto'); }
  /** Стража выводит на улицу; каждый третий раз — ночь в казарме. */
  caught(o, theft) {
    const g = this.g, c = g.city, took = g.bag.strip(), loss = this.loss[this.key(o)], fine = theft || took || o.street ? Math.min(g.bag.coins, (o.street ? 12 : 5) + Math.ceil((loss?.v || 0) * 0.6)) : 0; if (fine) g.bag.pay(fine); delete this.loss[this.key(o)]; const tail = (took ? '. Краденое отобрали' : '') + (fine ? `. Штраф: ${coins(fine)}` : ''); this.crime(o, o.street ? 'Задержан за угрозы' : theft ? 'Пойман на краже' : 'Пойман в чужом доме'); g.minds.event(null, 'caught', { victim: -1 }); this.grudge[this.key(o)] = this.T + 1440 * 3; const jail = this.count % 3 === 0;
    g.ui.fade(async () => {
      const B = c.plan.marks.barracks, at = jail && B ? c.interiors.find((i) => i.id === 'barracks') : o, D = o.street && !jail ? null : g.people.nav.doorNode.get(at) || g.people.nav.doorNode.get(c.interiors.find((i) => i.id === 'throne')), n = g.people.nav; g.player.seat = null;
      if (D) { const d = D.doors[0], x = n.X[D.n], z = n.Z[D.n]; g.warp(x, n.Y[D.n], z, d.yaw + Math.PI); for (const q of D.doors) g.doors.close(q, { instant: true, quiet: true }); }
      if (jail) { const k = g.clock, d = k.min > 5.8 * 60 ? k.day + 1 : k.day; k.set(d, 6 * 60 + 5); g.people.jump = true; }
    }, () => { g.ui.toast((jail ? 'Ночь под замком. На рассвете сержант отпустил вас' : o.street ? 'Стража остановила вас. Случай записан в журнал' : 'Стража вывела вас на улицу. Случай записан в журнал') + tail, 'bad', tail ? 7 : undefined); g.audio?.ui('alarm'); g.save?.('auto'); });
  }
  data() { return { permits: this.permits, log: this.log, count: this.count, grudge: this.grudge, loss: this.loss, beds: this.beds }; }
  load(d) { this.permits = d?.permits || {}; this.log = d?.log || []; this.count = d?.count || 0; this.grudge = d?.grudge || {}; this.loss = d?.loss || {}; this.beds = d?.beds || {}; this.tres = null; this.wait = null; }
}
void hashStr;
