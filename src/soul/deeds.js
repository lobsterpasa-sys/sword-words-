import { ITEMS, coins, label } from '../game/items.js';
import { make } from '../game/bag.js';

// Дела из разговора: житель идёт за героем, провожает до места, ждёт, отходит в сторону, убегает, зовёт стражу.
// Здесь только решения; дорогу ищет и ногами переступает тело (cpp/src/errand.cpp). Оно же сообщает, что вышло: дошёл, потерял героя, вернулся к делам.
// p.ask — что человек делает по просьбе; пока оно есть, распорядок дня ждёт.

const CREW = 3;

export class Deeds {
  constructor(g) { this.g = g; this.L = []; }
  /** Кто идёт с героем. */
  get crew() { return this.L.filter((p) => p.ask?.k === 'follow' || p.ask?.k === 'stay'); }

  /** acts — что решил разговор; p — с кем он. Возвращает строчки для ленты: что случилось. */
  run(acts, p) {
    const g = this.g, N = []; for (const a of acts) switch (a.t) {
      case 'mark': g.waypoint = { x: a.x, z: a.z, name: a.name }; if (a.key && !g.found[a.key] && g.places.some((q) => q.id === a.key)) g.found[a.key] = 1; g.audio.ui('page', 0.6); N.push(`Отмечено на карте: ${a.name}`); break;
      case 'wake': p.up = g.clock.abs + 14; break;
      case 'item': { const s = make(a.id, a.n || 1); g.give(s); g.audio.ui('item'); N.push(`Получено: ${label(s)}`); break; }
      case 'coins': g.bag.gain(a.n); g.audio.ui('coin'); N.push(`Получено: ${coins(a.n)}`); break;
      case 'got': g.audio.ui('item', 0.7); if (ITEMS[a.id]?.use === 'eat') p.emo = { k: 'nod', T: 1.6 }; break;
      case 'sound': g.audio.ui(a.k, 0.8); break; case 'toast': N.push(a.text); break;
      case 'body': if (a.k === 'wave') p.waveT = 1.4; else p.emo = { k: a.k, T: { nod: 1.5, joy: 2.4, sing: 7, dance: 8, jump: 1.6, turn: 1.8 }[a.k] || 2 }; break;
      case 'follow': if (this.crew.length >= CREW) { N.push('За вами уже идут трое: больше не собрать'); break; } this.set(p, 'follow', { until: g.clock.abs + (a.paid ? 960 : 540), paid: a.paid ? 1 : 0 }); N.push(`${p.name} идёт с вами`); break;
      case 'lead': this.set(p, 'lead', { x: a.x, z: a.z, name: a.name }); break;
      case 'come': this.set(p, 'come'); break; case 'aside': this.set(p, 'aside', { T: 9 }); break; case 'flee': this.set(p, 'flee', { T: 9 }); break;
      case 'stay': if (p.ask && ['follow', 'lead'].includes(p.ask.k)) this.set(p, 'stay', { until: p.ask.until || g.clock.abs + 240, paid: p.ask.paid || 0 }); else this.set(p, 'stay', { until: g.clock.abs + 25, brief: 1 }); break;
      case 'go': if (p.ask) this.free(p); else p.talkT = 0; break;
      case 'permit': g.law.permit(a.o, a.min); if (a.bed) g.law.beds[g.law.key(a.o)] = g.clock.abs + a.min; N.push(a.bed ? 'Вас пустили переночевать' : 'Вас ждут в гости'); break;
      case 'rent': { const day = g.clock.min < 720 ? g.clock.day : g.clock.day + 1; g.rent = { i: g.key(g.at), till: day * 1440 + 720 }; N.push('Комната ваша до полудня: ложитесь на любую свободную кровать'); break; }
      case 'gate': { const P = g.player, G = g.city.gates.map((q, i) => ({ i, d: Math.hypot(q.x - P.x, q.z - P.z) })).sort((u, v) => u.d - v.d)[0]; if (G) g.out.push(['gate', G.i, 22]); break; }
      case 'alarm': this.alarm(p); break; default: } return N;
  }

  set(p, k, o = {}) { p.ask = { k, t: 0, go: false, ...o }; if (!this.L.includes(p)) this.L.push(p); this.g.out.push(['ask', p.i, k, { n: this.crew.indexOf(p), ...o }]); return p.ask; }
  /** Отпустить: сам дойдёт туда, где должен быть по распорядку. */
  free(p, line) { if (line) this.say(p, line); this.set(p, 'back'); }
  drop(p) { p.ask = null; const i = this.L.indexOf(p); if (i >= 0) this.L.splice(i, 1); }
  /** Реплика по характеру — сама, без вопроса героя. */
  say(p, id, v) { const t = this.g.talk, s = t.pick(t.ctx(p), id, v || {}, { noq: true }); if (s) this.g.say(p, s, 3 + s.length * 0.04); return s; }
  /** Стража: до двух ближайших бегут к герою. Успеет скрыться — отделается записью. */
  alarm(p) { const g = this.g, P = g.player, L = this.chase(p); g.law.street(P.x, P.z, L.length ? 20 : 26, p); if (L[0] && L[0] !== p) g.say(L[0], 'Стоять! Именем короны!', 3); }
  chase(p) { const L = this.g.people.list.filter((q) => ['guard', 'sergeant'].includes(q.job) && q !== p && q.vis && q.d < 75 && !q.room && q.act !== 'sleep' && !q.ask).sort((a, b) => a.d - b.d).slice(0, 2); if (['guard', 'sergeant'].includes(p?.job) && p.ask?.k !== 'guard') L.unshift(p); for (const q of L) this.set(q, 'guard', { T: 26 }); return L; }

  /** Чего тело не знает: который час и не пора ли домой. */
  update(dt) {
    const g = this.g, T = g.clock.abs, S = g.people; for (const p of [...this.L]) { const a = p.ask; if (!a) { this.drop(p); continue; } a.t += dt; if (a.k === 'follow') { const z = !a.paid && S.asleep(p, T, true); if (T > a.until || z) this.free(p, z ? 'follow_night' : 'stop_go'); } else if (a.k === 'stay') { if (T > a.until || (a.brief && a.t > 35)) this.free(p, a.brief ? '' : 'stop_go'); } else if (a.k === 'guard') { if (!g.law.tres?.hunt || a.t > a.T) this.free(p); } }
  }
  /** Тело сообщает, как идёт дело: there — привёл, lost — герой отстал, near — стражник рядом, free — махнул рукой, end — снова живёт по распорядку. */
  on(i, e) {
    const g = this.g, p = g.people?.list[i], a = p?.ask; if (!p) return; if (e === 'end') { this.drop(p); return; } if (!a) return; if (e === 'there' && a.k === 'lead') { this.say(p, 'lead_there', { what: a.name }); g.audio.ui('good', 0.5); this.set(p, 'stay', { until: g.clock.abs + 6, brief: 1, t: 28 }); } else if (e === 'lost') this.say(p, 'lead_lost'); else if (e === 'near' && g.law.tres?.hunt) g.law.tres.hunt = Math.min(g.law.tres.hunt, 0.05); else if (e === 'free') a.k = 'back';
  }
  /** Герой уезжает: спутники остаются дома. */
  part() { const L = this.crew.map((p) => p.name); for (const p of this.L) { p.ask = null; this.g.out.push(['ask', p.i, '']); } this.L.length = 0; return L; }
  data() { const r = (v) => Math.round(v * 10) / 10; return this.crew.map((p) => ({ i: p.i, k: p.ask.k, u: Math.round(p.ask.until), ...(p.ask.paid ? { p: 1 } : {}), ...(p.ask.k === 'stay' ? { x: r(p.x), y: r(p.y), z: r(p.z) } : {}) })); }
  load(d) { for (const q of d || []) { const p = this.g.people.list[q.i]; if (p && !p.fix && (q.k === 'follow' || q.k === 'stay')) this.set(p, q.k, { until: q.u, paid: q.p || 0, hop: 1, ...(q.k === 'stay' ? { x: q.x, y: q.y, z: q.z } : {}) }); } }
}
