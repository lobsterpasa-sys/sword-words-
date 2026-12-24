import { Route } from '../life/nav.js';
import { Rect, clamp } from '../core/math.js';
import { hash01 } from '../core/rng.js';
import { ITEMS, coins, label } from './items.js';
import { make } from './bag.js';

// Дела из разговора: житель идёт за героем, провожает до места, ждёт, отходит в сторону, убегает, зовёт стражу.
// p.ask — что человек делает по просьбе; пока оно есть, распорядок дня ждёт. Потом человек сам возвращается к делам.
//   k: follow — рядом с героем, lead — ведёт к месту, come — подойти, stay — стоять, aside — посторониться, flee — убежать, guard — стража бежит к герою, back — обратно к своим делам
//   x, y, z, yaw — куда сейчас ступить, go — идёт ли, sp — скорость, R и s — дорога и сколько по ней пройдено

const O = { x: 0, y: 0, z: 0, w: 0 }, SEE = 0.95, CREW = 3;

export class Deeds {
  constructor(g) { this.g = g; this.L = []; this.hot = null; }
  get people() { return this.g.people; }
  get nav() { return this.g.people.nav; }
  /** Кто идёт с героем. */
  get crew() { return this.L.filter((p) => p.ask?.k === 'follow' || p.ask?.k === 'stay'); }

  // ---------- исполнить обещанное ----------
  /** acts — что решил разговор; p — с кем он. Возвращает строчки для ленты: что случилось. */
  run(acts, p) {
    const g = this.g, N = []; for (const a of acts) switch (a.t) {
      case 'mark': g.waypoint = { x: a.x, z: a.z, name: a.name }; if (a.key && !g.found[a.key] && g.places.some((q) => q.id === a.key)) g.found[a.key] = 1; g.audio.ui('page', 0.6); N.push(`Отмечено на карте: ${a.name}`); break;
      case 'wake': p.up = g.clock.abs + 14; break;
      case 'item': { const s = make(a.id, a.n || 1); g.give(s); g.audio.ui('item'); N.push(`Получено: ${label(s)}`); break; }
      case 'coins': g.bag.gain(a.n); g.audio.ui('coin'); N.push(`Получено: ${coins(a.n)}`); break;
      case 'got': g.audio.ui('item', 0.7); if (ITEMS[a.id]?.use === 'eat') p.emo = { k: 'nod', t: 0, T: 1.6 }; break;
      case 'sound': g.audio.ui(a.k, 0.8); break; case 'toast': N.push(a.text); break;
      case 'body': if (a.k === 'wave') p.waveT = 1.4; else p.emo = { k: a.k, t: 0, T: { nod: 1.5, joy: 2.4, sing: 7, dance: 8, jump: 1.6, turn: 1.8 }[a.k] || 2 }; break;
      case 'follow': if (this.crew.length >= CREW) { N.push('За вами уже идут трое: больше не собрать'); break; } this.set(p, 'follow', { until: g.clock.abs + (a.paid ? 960 : 540), paid: a.paid ? 1 : 0 }); N.push(`${p.name} идёт с вами`); break;
      case 'lead': this.set(p, 'lead', { gx0: a.x, gz0: a.z, name: a.name, slow: 0 }); break;
      case 'come': this.set(p, 'come'); break; case 'aside': this.aside(p); break; case 'flee': this.set(p, 'flee', { T: 9 }); break;
      case 'stay': if (p.ask && ['follow', 'lead'].includes(p.ask.k)) this.set(p, 'stay', { until: p.ask.until || g.clock.abs + 240, paid: p.ask.paid || 0 }); else this.set(p, 'stay', { until: g.clock.abs + 25, brief: 1 }); break;
      case 'go': if (p.ask) this.free(p); else p.talkT = 0; break;
      case 'permit': g.law.permit(a.o, a.min); if (a.bed) g.law.beds[g.law.key(a.o)] = g.clock.abs + a.min; N.push(a.bed ? 'Вас пустили переночевать' : 'Вас ждут в гости'); break;
      case 'rent': { const day = g.clock.min < 720 ? g.clock.day : g.clock.day + 1; g.rent = { i: g.realm.i, till: day * 1440 + 720 }; N.push('Комната ваша до полудня: ложитесь на любую свободную кровать'); break; }
      case 'gate': { const P = g.player, G = g.city.gates.slice().sort((u, v) => Math.hypot(u.x - P.x, u.z - P.z) - Math.hypot(v.x - P.x, v.z - P.z))[0]; if (G) G.hold = 22; break; }
      case 'alarm': this.alarm(p); break; default: } return N;
  }

  // ---------- кто чем занят ----------
  set(p, k, o = {}) { const was = p.ask; p.ask = { k, x: p.x, y: p.y, z: p.z, yaw: p.yaw, go: false, sp: p.v || 1.3, R: null, s: 0, tp: 0, stuck: 0, t: 0, ...(was ? { x: was.x, y: was.y, z: was.z } : {}), ...o }; p.path = null; p.seatY = undefined; if (!this.L.includes(p)) this.L.push(p); return p.ask; }
  /** Отпустить: сам дойдёт туда, где должен быть по распорядку. */
  free(p, line) { if (line) this.say(p, line); this.set(p, 'back'); }
  drop(p, hide) { p.ask = null; p.path = null; p.lag = 0; if (hide) p.vis = false; const i = this.L.indexOf(p); if (i >= 0) this.L.splice(i, 1); }
  /** Реплика из списка по характеру — сама, без вопроса героя. */
  say(p, id, v) { const t = this.g.talk, s = t.pick(t.ctx(p), id, v || {}, { noq: true }); if (s) this.people.say(p, s, 3 + s.length * 0.04); return s; }
  aside(p) { const P = this.g.player, dx = p.x - P.x, dz = p.z - P.z, L = Math.hypot(dx, dz) || 1; for (const [u, v] of [[-dz, dx], [dz, -dx], [dx, dz]]) { const x = p.x + u / L * 1.5, z = p.z + v / L * 1.5, y = this.nav.b.support(x, z, p.y + 0.5); if (this.walk(p.x, p.y, p.z, x, y, z)) { this.set(p, 'aside', { G: { x, y, z }, T: 9 }); return; } } }
  /** Стража: до двух ближайших бегут к герою. Успеет скрыться — отделается записью. */
  alarm(p) {
    const g = this.g, P = g.player, L = this.chase(p);
    g.law.street(P.x, P.z, L.length ? 20 : 26, p); if (L[0] && L[0] !== p) this.people.say(L[0], 'Стоять! Именем короны!', 3);
  }

  /** Ближайшие стражники бросают пост и бегут к герою. */
  chase(p) { const L = this.people.list.filter((q) => ['guard', 'sergeant'].includes(q.job) && q !== p && q.vis && q.d < 75 && !q.room && q.act !== 'sleep' && !q.ask).sort((a, b) => a.d - b.d).slice(0, 2); if (['guard', 'sergeant'].includes(p?.job) && p.ask?.k !== 'guard') L.unshift(p); for (const q of L) this.set(q, 'guard', { T: 26 }); return L; }

  // ---------- дорога ----------
  /** Можно ли пройти по прямой: без стен, обрывов и воды. */
  walk(x0, y0, z0, x1, y1, z1) {
    const N = this.nav, L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.45)); let y = y0; for (let i = 1; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, f = N.b.support(x, z, y + 0.55); if (f < -0.75 || Math.abs(f - y) > 0.56 || !N.open(x, f, z, 0.26)) return false; y = f; } return Math.abs(y - y1) < 0.9;
  }
  /** Ближайший узел сети, из которого удобно идти к цели. */
  node(x, y, z, tx, tz) {
    const N = this.nav; for (const R of [13, 30]) { let b = -1, bd = 1e9, n = 0; for (const [d, k] of N.nearNodes(x, z, R)) { if (N.leaf.has(k) || (N.comp && N.comp[k] !== N.main) || Math.abs(N.Y[k] - y) > 1 + d * 0.4) continue; const w = d * 1.3 + Math.hypot(N.X[k] - tx, N.Z[k] - tz); if (w >= bd) continue; if (++n > 26) break; if (R > 13 || this.walk(x, y, z, N.X[k], N.Y[k], N.Z[k])) { b = k; bd = w; } } if (b >= 0) return b; } return -1;
  }
  within(o, A, B) { const L = this.g.city.rooms.live.get(o); return L && Math.abs(A.y - B.y) < 1.2 ? this.nav.inside(L, A.x, A.z, B.x, B.z, Math.min(A.y, B.y)) : null; }
  /** Дорога от человека к точке G: по прямой, по комнате или по улицам, через двери. */
  plan(p, G) {
    const N = this.nav, S = this.g.city.rooms, a0 = S.at(p.x, p.y + 0.9, p.z), a1 = S.at(G.x, G.y + 0.9, G.z), P = [[p.x, p.y, p.z, 0]], add = (q) => { for (let i = 1; i < q.n; i++) P.push([q.x[i], q.y[i], q.z[i], 0]); }, D = [];
    if (a0 === a1 && Math.hypot(G.x - p.x, G.z - p.z) < 24 && this.walk(p.x, p.y, p.z, G.x, G.y, G.z)) { P.push([G.x, G.y, G.z, 0]); return this.road(P, D); } if (a0 && a0 === a1) return this.within(a0, p, G);
    let a, b; if (a0) { const d = N.doorNode.get(a0); if (!d) return null; const q = this.within(a0, p, d); if (q) add(q); P.push([d.x, d.y, d.z, 0]); D.push(d); a = d.n; } else a = this.node(p.x, p.y, p.z, G.x, G.z); const d1 = a1 && N.doorNode.get(a1); b = d1 ? d1.n : this.node(G.x, G.y, G.z, p.x, p.z); if (a < 0 || b < 0) return null;
    const r = N.route(a, b); if (!r) return null; for (let i = 0; i < r.n; i++) P.push([r.x[i], r.y[i], r.z[i], 0]); if (d1) { P.push([d1.x, d1.y, d1.z, 0]); D.push(d1); const q = this.within(a1, d1, G); if (q) add(q); } else P.push([G.x, G.y, G.z, 0]); return this.road(P, D);
  }
  road(P, D) { const Q = P.filter((q, i) => !i || Math.hypot(q[0] - P[i - 1][0], q[2] - P[i - 1][2]) > 0.02); if (Q.length < 2) Q.push([Q[0][0] + 0.03, Q[0][1], Q[0][2], 0]); const R = new Route(Q, null); R.doors = D; return R; }
  /** Шаг к точке G. Возвращает true, когда до неё осталось не больше stop. */
  move(p, G, stop, sp, dt) {
    const a = p.ask, d = Math.hypot(G.x - p.x, G.z - p.z); if (d <= stop && Math.abs(G.y - p.y) < 1.7) { this.halt(p); a.stuck = 0; return true; } a.tp -= dt;
    if (!a.R || (a.tp <= 0 && Math.hypot(G.x - a.hx, G.z - a.hz) > Math.min(1.4, 0.4 + d * 0.12))) { if (a.tp > 0 && !a.R) { this.halt(p); a.stuck += dt; return false; } a.tp = 0.55 + hash01(p.key, a.t) * 0.3; const R = this.plan(p, G); a.hx = G.x; a.hz = G.z; if (!R) { a.R = null; a.tp = 1.2; this.halt(p); a.stuck += 0.4; return false; } a.R = R; a.s = Math.min(0.5, R.len); }
    const R = a.R, ahead = Math.hypot(a.x - p.x, a.z - p.z), x = p.x, z = p.z; if (ahead < 0.5 + sp * 0.13) a.s += sp * dt * 1.05; if (ahead > 2.2) { a.R = null; a.tp = 0; } R.at(a.s, O); a.x = O.x; a.y = O.y; a.z = O.z; a.go = true; a.sp = sp; if (Math.hypot(a.x - x, a.z - z) > 0.06) a.yaw = Math.atan2(a.x - x, a.z - z); if (a.s >= R.len) { a.R = null; a.tp = 0; }
    a.mt = (a.mt || 0) + dt; if (a.mt > 1) { const m = Math.hypot(p.x - (a.mx ?? 1e9), p.z - (a.mz ?? 1e9)); a.stuck = m < 0.25 ? a.stuck + a.mt : 0; if (a.stuck > 1.5) { a.R = null; a.tp = 0; } a.mt = 0; a.mx = p.x; a.mz = p.z; }
    for (const D of R.doors || []) if (Math.hypot(D.x - p.x, D.z - p.z) < 2.6) for (const q of D.doors) this.people.onDoor?.(q, p); return false;
  }
  halt(p) { const a = p.ask; a.go = false; a.R = null; a.x = p.x; a.y = p.y; a.z = p.z; }
  face(p, x, z) { p.ask.yaw = Math.atan2(x - p.x, z - p.z); }
  /** Видит ли герой эту точку. */
  seen(x, z, R = 30) { const P = this.g.player, dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz); return d < R && (d < 1 || (-Math.sin(P.yaw) * dx - Math.cos(P.yaw) * dz) / d > Math.cos(SEE)); }
  /** Отстал и потерялся: догнал другой дорогой — появляется за спиной, когда этого не видно. */
  hop(p, now) {
    const P = this.g.player; if (!now && this.seen(p.x, p.z)) return false; for (let i = 0; i < 9; i++) { const w = P.yaw + (i % 2 ? -1 : 1) * (0.2 + i * 0.11), r = 2.4 + (i % 3) * 0.8, x = P.x + Math.sin(w) * r, z = P.z + Math.cos(w) * r, y = this.nav.b.support(x, z, P.y + 0.6); if (this.seen(x, z) || !this.walk(P.x, P.y, P.z, x, y, z)) continue; p.x = x; p.y = y; p.z = z; p.vis = true; p.pose.fresh = true; this.halt(p); p.ask.stuck = 0; return true; } return false;
  }

  // ---------- каждый кадр ----------
  update(dt) {
    const g = this.g, P = g.player, T = g.clock.abs; if (!this.L.length || !P) return; const hero = { x: P.x, y: P.y, z: P.z }, v = P.body.speed || 0; let rank = 0;
    for (const p of [...this.L]) {
      const a = p.ask; if (!a) { this.drop(p); continue; } a.t += dt; const d = Math.hypot(P.x - p.x, P.z - p.z), far = d > 70;
      switch (a.k) {
        case 'follow': {
          if (T > a.until || (!a.paid && this.people.asleep(p, T, true))) { this.free(p, this.people.asleep(p, T, true) ? 'follow_night' : 'stop_go'); break; } const i = rank++, keep = 1.7 + i * 0.75, sp = d > 9 ? 5.9 : d > 5 ? Math.max(2.9, v * 1.05) : Math.max(1.5, Math.min(v * 1.04, 5.7)); if (a.wait) { if (d > keep + 1.1) a.wait = 0; } else if (d < keep + 0.15) a.wait = 1;
          if (P.body.swim && d < 14) { this.halt(p); this.face(p, P.x, P.z); break; } if (a.wait) { if (d < 0.85 && v > 0.4) { const u = this.yieldTo(p, P); if (u) { this.move(p, u, 0.12, 1.7, dt); break; } } this.halt(p); if (a.t > 1.2) this.face(p, P.x, P.z); } else { this.move(p, hero, keep, sp, dt); if (a.go) a.t = 0; }
          if ((a.stuck > 4 || d > 34) && (a.th = (a.th || 0) + dt) > 0.6) { a.th = 0; this.hop(p); } break;
        }
        case 'stay': { this.halt(p); if (d < 9) this.face(p, P.x, P.z); if (T > a.until || (a.brief && a.t > 35)) this.free(p, a.brief ? '' : 'stop_go'); break; }
        case 'lead': {
          const G = a.G || (a.G = { x: a.gx0, z: a.gz0, y: this.nav.floor(a.gx0, a.gz0) }), e = Math.hypot(G.x - p.x, G.z - p.z); if (!a.end) { const n = this.node(G.x, G.y, G.z, p.x, p.z); a.end = n >= 0 && !this.walk(p.x, p.y, p.z, G.x, G.y, G.z) ? { x: this.nav.X[n], y: this.nav.Y[n], z: this.nav.Z[n] } : G; }
          const m = Math.hypot(a.end.x - p.x, a.end.z - p.z); if (m < 1.6 || e < 2.5) { this.halt(p); this.face(p, P.x, P.z); if (d < 7) { this.say(p, 'lead_there', { what: a.name }); g.audio.ui('good', 0.5); this.set(p, 'stay', { until: T + 6, brief: 1, t: 28 }); } else if ((a.slow += dt) > 40) this.free(p); break; }
          if (d > (a.pause ? 5 : 8.5)) { a.pause = 1; a.slow += dt; this.halt(p); this.face(p, P.x, P.z); if (a.slow > 5 && !a.told) { a.told = 1; this.say(p, 'lead_lost'); } if (a.slow > 60 || far) this.free(p); } else { if (a.pause) { a.pause = 0; a.told = 0; a.slow = 0; } this.move(p, a.end, 1.2, 1.95, dt); if (a.stuck > 9) this.free(p); } break;
        }
        case 'come': if (a.done) { this.halt(p); this.face(p, P.x, P.z); if ((a.done += dt) > 22 && p.talkT <= 0) this.free(p); } else if (this.move(p, hero, 1.55, d > 6 ? 2.6 : 1.8, dt)) a.done = 0.01; else if (a.stuck > 6 || a.t > 40) this.free(p); break;
        case 'aside': if (!a.done && this.move(p, a.G, 0.2, 1.5, dt)) a.done = 1; if (a.done) { this.halt(p); this.face(p, P.x, P.z); } if (a.t > a.T) this.free(p); break;
        case 'flee': { if (a.t > a.T || (d > 24 && a.t > 3)) { this.free(p); break; } if (!a.G || a.stuck > 1.2) { a.stuck = 0; a.R = null; a.G = this.away(p, P); } if (!a.G || this.move(p, a.G, 1, 4.3, dt)) a.G = null; break; }
        case 'guard': { if (!g.law.tres?.hunt || a.t > a.T) { this.free(p); break; } if (this.move(p, hero, 1.5, 5.1, dt)) g.law.tres.hunt = Math.min(g.law.tres.hunt, 0.05); if (d > 90) this.free(p); break; }
        case 'back': this.back(p, a, dt); break; default: this.drop(p);
      }
    }
  }
  /** Уступить дорогу герою в узком месте. */
  yieldTo(p, P) { const dx = p.x - P.x, dz = p.z - P.z, L = Math.hypot(dx, dz) || 1, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), s = dx * -fz + dz * fx > 0 ? 1 : -1; for (const [u, v] of [[-fz * s, fx * s], [fz * s, -fx * s], [dx / L, dz / L]]) { const x = p.x + u * 1.1, z = p.z + v * 1.1, y = this.nav.b.support(x, z, p.y + 0.5); if (this.walk(p.x, p.y, p.z, x, y, z)) return { x, y, z }; } return null; }
  /** Куда бежать от героя: узел сети подальше и не в его сторону. */
  away(p, P) { const N = this.nav, dx = p.x - P.x, dz = p.z - P.z, L = Math.hypot(dx, dz) || 1; let b = null, bs = -1e9; for (const [d, k] of N.nearNodes(p.x + dx / L * 16, p.z + dz / L * 16, 16)) { if (N.leaf.has(k) || (N.comp && N.comp[k] !== N.main) || Math.abs(N.Y[k] - p.y) > 5) continue; const s = Math.hypot(N.X[k] - P.x, N.Z[k] - P.z) - d * 0.5; if (s > bs) { bs = s; b = { x: N.X[k], y: N.Y[k], z: N.Z[k] }; } } return b; }
  /** Обратно к распорядку: на место, где человек должен быть сейчас. */
  back(p, a, dt) {
    const S = this.people, N = this.nav, c = S.cam, T = this.g.clock.abs; if (p.d > S.R + 4 || !c) { this.drop(p, true); return; } p.ask = null; S.budget = Math.max(S.budget || 0, 2); const ok = S.locate(p, T, c.x, c.z), pl = p.stop?.pl, D = !ok && pl?.k === 'in' ? pl.D : null, G = ok ? { x: p.tx, y: p.ty, z: p.tz } : D ? { x: N.X[D.n], y: N.Y[D.n], z: N.Z[D.n] } : null; p.ask = a;
    if (!G) { if (!this.seen(p.x, p.z) || a.t > 25) this.drop(p, true); else this.halt(p); return; } const on = ok && p.mode === 1; if (this.move(p, G, D ? 1.3 : on ? 0.9 : 0.35, on ? p.v * 1.5 : p.v * 1.12, dt)) { if (D) for (const q of D.doors) S.onDoor?.(q, p); this.drop(p, !!D); return; } if (a.t > 14 && !this.seen(p.x, p.z) && !this.seen(G.x, G.z)) this.drop(p, true); else if (a.stuck > 8 || a.t > 150) this.drop(p, true);
  }
  /** Герой уезжает в другую страну: спутники остаются дома. */
  part() { const L = this.crew.map((p) => p.name); for (const p of this.L) { p.ask = null; p.path = null; p.lag = 0; } this.L.length = 0; return L; }
  /** Кто был в пути, когда игру сохранили. */
  data() { return this.crew.map((p) => ({ i: p.i, k: p.ask.k, u: Math.round(p.ask.until), ...(p.ask.paid ? { p: 1 } : {}), ...(p.ask.k === 'stay' ? { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, z: Math.round(p.z * 10) / 10 } : {}) })); }
  load(d) { this.L.length = 0; for (const p of this.people.list) p.ask = null; for (const q of d || []) { const p = this.people.list[q.i]; if (!p || p.fix) continue; const P = this.g.player, x = q.x ?? P.x, y = q.y ?? P.y, z = q.z ?? P.z; p.x = x; p.y = y; p.z = z; p.vis = true; this.set(p, q.k, { until: q.u, paid: q.p || 0, x, y, z }); if (q.k === 'follow' && !this.hop(p, true)) this.drop(p, true); } }
}
/** Спутники из файла: только понятное. */
export function cleanCrew(L) { return (Array.isArray(L) ? L.slice(0, CREW) : []).filter((q) => q && Number.isInteger(q.i) && q.i >= 0 && (q.k === 'follow' || q.k === 'stay')).map((q) => { const n = (v) => (Number.isFinite(+v) ? clamp(+v, -9000, 9000) : 0); return { i: q.i, k: q.k, u: clamp(+q.u || 0, 0, 1e10), ...(q.p ? { p: 1 } : {}), ...(q.k === 'stay' ? { x: n(q.x), y: n(q.y), z: n(q.z) } : {}) }; }); }
/** Участок улицы вместо дома: по нему закон считает, ушёл ли герой. */
export const ward = (x, z) => ({ id: 'street', title: 'улица', street: true, rect: new Rect(x, z, 5, 5) });
