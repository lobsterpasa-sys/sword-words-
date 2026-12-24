import { clamp } from '../core/math.js';
import { TRADES } from '../world/names.js';
import { label } from './items.js';
import { openShop } from '../talk/handlers.js';

// Что можно сделать прямо сейчас: ищет лучшую цель перед глазами и выполняет действие.

const PET = { dog: ['Пёс', 'Погладить'], cat: ['Кошка', 'Погладить'], horse: ['Лошадь', 'Погладить'], camel: ['Верблюд', 'Погладить'], deer: ['Олень', 'Погладить'], cow: ['Корова', 'Погладить'], sheep: ['Овца', 'Погладить'], pig: ['Свинья', 'Почесать за ухом'] };

export class Interact {
  constructor(game) { this.g = game; this.t = 0; this.cur = null; this.fx = 0; this.fy = 0; this.fz = 1; }
  /** Оценка цели: угол от взгляда и расстояние. Меньше — лучше. */
  score(x, y, z, R, cone, bias = 0) { const p = this.p, dx = x - p.x, dy = y - p.ey, dz = z - p.z, d = Math.hypot(dx, dy, dz); if (d > R) return null; const c = d > 0.05 ? (dx * this.fx + dy * this.fy + dz * this.fz) / d : 1, a = Math.acos(clamp(c, -1, 1)); const lim = cone + Math.max(0, 1.1 - d) * 0.6; if (a > lim) return null; return a * 1.7 + d * 0.32 + bias; }
  sees(x, y, z, skip) { const p = this.p; return this.g.player.body.clear(p.x, p.ey, p.z, x, y, z, skip); }

  /** dir — направление луча; без него ищем там, куда смотрит камера. */
  find(dir) {
    const g = this.g, P = g.player, c = g.city, cam = g.cam; this.p = { x: P.x, z: P.z, ey: P.y + P.eye }; if (dir) [this.fx, this.fy, this.fz] = dir; else { const cp = Math.cos(cam.rotation.x); this.fx = -Math.sin(cam.rotation.y) * cp; this.fy = Math.sin(cam.rotation.x); this.fz = -Math.cos(cam.rotation.y) * cp; }
    if (P.seat) return { kind: 'seat', key: 'seat', title: '', main: 'Встать', run: () => P.stand() };
    let best = null, bs = 1e9; const put = (s, o) => { if (s !== null && s < bs) { bs = s; best = o; } }; const { x, z } = P;
    for (const d of c.doors.list) {
      if (d.hidden || Math.abs(d.cx - x) > 3.4 || Math.abs(d.cz - z) > 3.4 || Math.abs(d.y - P.y) > 1.6) continue; let X = d.cx, Z = d.cz; if (d.open && !d.twin) { X = (d.x + Math.cos(d.yaw + d.a) * d.w * 0.7 + d.cx) / 2; Z = (d.z - Math.sin(d.yaw + d.a) * d.w * 0.7 + d.cz) / 2; }
      const s = this.score(X, d.y + Math.min(1.25, d.h * 0.6), Z, d.twin ? 3.3 : 2.5, d.twin ? 0.75 : 0.62, d.open ? 0.45 : 0); if (s !== null && s < bs && (d.open || this.sees(X + (x - X) * 0.2, d.y + 1.3, Z + (z - Z) * 0.2, d.col))) put(s, { kind: 'door', o: d, key: 'd' + d.id });
    }
    c.actsNear(x, z, (a) => { if (Math.abs(a.y - P.y) > 2.6) return; const sit = a.type === 'sit', s = this.score(a.x, a.y + (sit ? 0.05 : 0.1), a.z, a.type === 'view' ? 3.2 : a.R || 2.3, sit ? 0.6 : 0.62, sit ? 0.28 : 0.05); if (s === null || s >= bs) return; if (sit && this.taken(a)) return; if (!this.sees(a.x + (x - a.x) * 0.25, Math.max(a.y + 0.5, P.y + 0.7), a.z + (z - a.z) * 0.25)) return; put(s, { kind: 'act', o: a, key: 'a' + a.x + a.z + a.type }); });
    for (const q of g.people.shown) { if (q.d > 3) continue; const y = q.y + (q.act === 'sleep' ? 0.6 : 1.25 * q.s), s = this.score(q.x, y, q.z, 2.9, 0.42, -0.12); if (s !== null && s < bs && this.sees(q.x, y, q.z)) put(s, { kind: 'man', o: q, key: 'p' + q.i }); }
    if (g.animals) for (const a of g.animals.list) { if (!PET[a.kind] || Math.abs(a.x - x) > 2.4 || Math.abs(a.z - z) > 2.4) continue; const tall = a.kind === 'horse' ? 1.35 : a.kind === 'camel' ? 1.55 - 0.7 * (a.lie || 0) : a.kind === 'cow' ? 1.05 : a.kind === 'deer' ? 1.1 - 0.4 * (a.lie || 0) : 0, s = this.score(a.x, a.y + (tall || 0.35), a.z, tall ? 2.6 : 2.1, 0.55, 0); if (s !== null && s < bs && this.sees(a.x, a.y + 0.6, a.z)) put(s, { kind: 'pet', o: a, key: 'z' + a.id }); }
    for (const o of g.drops.list) { if (Math.abs(o.x - x) > 2.6 || Math.abs(o.z - z) > 2.6) continue; const s = this.score(o.x, o.y + 0.06, o.z, 2.7, 0.3, -0.05); if (s !== null && s < bs && this.sees(o.x + (x - o.x) * 0.1, o.y + 0.16, o.z + (z - o.z) * 0.1)) put(s, { kind: 'drop', o, key: 'l' + o.id + o.s.n }); }
    const room = c.rooms.cur, L = room && c.rooms.live.get(room); if (L) for (const b of L.beds) { const X = b.x + Math.sin(b.yaw) * 0.95, Z = b.z + Math.cos(b.yaw) * 0.95; if (Math.abs(b.y - P.y) > 1.4) continue; const s = this.score(X, b.y + 0.45, Z, 2.7, 0.6, 0.25); if (s !== null && s < bs && !this.slept(b) && this.sees(X + (x - X) * 0.4, b.y + 0.95, Z + (z - Z) * 0.4)) put(s, { kind: 'bed', o: b, key: 'b' + b.x + b.z }); }
    for (const G of c.gates) { if (G.a > 0.6 || G.hold > 0 || Math.abs(G.y - P.y) > 3 || Math.hypot(G.x - x, G.z - z) > 10) continue; const s = this.score(G.x, G.y + 1.6, G.z, 9, 0.85, 1.2); put(s, { kind: 'gate', o: G, key: 'g' + G.id }); }
    return best && this.describe(best);
  }
  taken(a) { for (const q of this.g.people.shown) if (q.d < 4 && Math.hypot(q.x - a.x, q.z - a.z) < 0.45 && Math.abs(q.y - a.y) < 1) return true; return false; }

  /** Занята ли кровать. */
  slept(b) { for (const q of this.g.people.shown) if (q.d < 6 && q.act === 'sleep' && Math.abs(q.y - b.y) < 1.4 && Math.hypot(q.x - b.x, q.z - b.z) < (b.w > 1 ? 1.5 : 2.1)) { const u = (q.x - b.x) * Math.sin(b.yaw) + (q.z - b.z) * Math.cos(b.yaw), v = (q.x - b.x) * Math.cos(b.yaw) - (q.z - b.z) * Math.sin(b.yaw); if (u > -0.3 && u < 2.1 && Math.abs(v) < (b.w > 1 ? 1 : 0.6)) return true; } return false; }
  /** Подписи и действия для выбранной цели. */
  describe(t) {
    const g = this.g, P = g.player, o = t.o; if (t.kind === 'door') {
      const D = g.doors, out = D.side(o, P.x, P.z) > 0; if (o.open) return { ...t, title: '', main: 'Закрыть дверь', run: () => { if (!D.close(o)) g.ui.toast('Кто-то стоит в проёме'); } };
      const go = () => { D.open(o, P); g.stats.doors++; }; if (o.inner || !out || !o.house) return { ...t, title: o.title || '', main: 'Открыть дверь', run: go };
      const I = g.law.of(o), h = o.house, free = I && g.law.free(I), shop = h.trade && TRADES[h.trade]?.shop && !h.special, title = h.title || 'Дом'; if (free) return { ...t, title: title + (shop ? ' · лавка открыта' : ''), main: 'Войти', run: go }; if (I && g.law.allowed(I)) return { ...t, title: title + ' · вас пригласили', main: 'Войти', run: go };
      return { ...t, title: title + (shop ? ' · лавка закрыта' : h.owner && !h.special ? ` · ${h.owner}` : ''), main: 'Постучать', alt: 'Войти без спроса', bad: true, wait: !!g.law.wait, run: () => g.law.knock(o), run2: () => g.law.breakIn(o) };
    }
    if (t.kind === 'man') { const C = g.ui.chat, sell = o.act !== 'sleep' && openShop(g.talk, o) === 'yes'; if (C.on && C.p === o && !sell) return null; return { ...t, key: t.key + (sell ? 's' : '') + (C.p === o && C.on), title: o.met ? g.people.fullTitle(o) : g.people.title(o), ...(C.on && C.p === o ? { main: 'Посмотреть товар', run: () => g.trade.open(o) } : { main: o.act === 'sleep' ? 'Разбудить' : 'Поговорить', run: () => g.greet(o), ...(sell ? { alt: 'Посмотреть товар', run2: () => g.trade.open(o) } : {}) }) }; }
    if (t.kind === 'bed') { const why = g.law.bed(g.city.rooms.cur); return { ...t, key: t.key + why, title: why === 'no' ? 'Чужая кровать' : why ? 'Кровать для постояльцев' : 'Ваша кровать на эту ночь', main: why ? 'Лечь' : 'Лечь спать', wait: false, run: () => g.lie(o) }; }
    if (t.kind === 'drop') return { ...t, title: label(o.s), main: 'Взять', run: () => g.pick(o) };
    if (t.kind === 'pet') { const n = PET[o.kind]; return { ...t, title: o.name || n[0], main: n[1], run: () => g.pet(o) }; }
    if (t.kind === 'gate') return { ...t, title: 'Ворота закрыты до пяти утра', main: 'Попросить стражу открыть', run: () => g.askGate(o) };
    const run = { sit: () => { P.sit(o); g.audio?.ui('cloth'); }, read: () => g.read(o), view: () => g.view(o), bell: () => g.ring(o), strike: () => g.strike(o), horn: () => g.horn(o), spin: () => g.spin(o), song: () => g.song(o), lamp: () => g.kindle(o), dial: () => g.dial(), bathe: () => g.bathe(o), climb: () => g.climb(o), well: () => g.drinkAt(), box: () => g.boxes.open(o), coach: () => { if (!g.cantWait()) g.ui.open('coach'); else g.ui.toast(g.cantWait()); } }[o.type]; if (!run) return null; if (o.type === 'box') { if (g.boxes.cur) return null; return { ...t, title: g.boxes.name(o), main: o.box.kind === 'sack' ? 'Заглянуть' : 'Открыть', run }; } if (o.type === 'well') { const F = g.bag.slots.some((s) => s?.id === 'flask' && s.f < 5); return { ...t, key: t.key + F, title: o.title || 'Колодец', main: 'Напиться', run, alt: F ? 'Наполнить флягу' : 'Бросить камешек', run2: () => (F ? g.drinkAt(true) : g.pebble(o)) }; } return { ...t, title: o.title || '', main: o.label, run };
  }
  /** Нажатие на надпись: use — главное действие, alt — второе. */
  press(k) { const c = this.cur; if (!c || c.wait || this.g.ui.screen || this.g.busy) return; if (k === 'alt') c.run2?.(); else c.run(); this.t = 0; }
  /** Касание экрана: действует на то, куда попал палец. */
  tap(x, y) { const m = this.g.cam, e = m.matrixWorld.elements, p = m.projectionMatrix.elements, a = (x / innerWidth * 2 - 1) / p[0], b = (1 - y / innerHeight * 2) / p[5], d = [0, 1, 2].map((i) => e[i] * a + e[4 + i] * b - e[8 + i]), l = Math.hypot(...d), t = this.find(d.map((v) => v / l)); if (!t || t.kind === 'seat' || t.wait || this.g.busy) return; this.cur = t; t.run(); this.t = 0.12; }
  update(dt) {
    const g = this.g; this.t -= dt; if (this.t <= 0) { this.t = 0.07; this.cur = g.player.clm ? null : this.find() || g.offer(); } const c = this.cur, i = g.input; g.ui.prompt(c); if (i.hit('pad')) { if (c?.run2) this.press('alt'); else g.useHand(); } if (!c) { for (const k of ['use', 'alt', 'hand']) i.hits.delete(k); return; }
    if (i.hit('use') || i.hit('hand')) this.press('use'); else if (i.hit('alt') && c.run2) this.press('alt');
  }
}
