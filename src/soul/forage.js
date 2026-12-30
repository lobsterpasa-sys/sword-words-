import { ITEMS, label } from '../game/items.js';
import { make } from '../game/bag.js';
import { hash01 } from '../core/rng.js';
import { low } from '../core/ru.js';

// Дары леса и воды: что сорвано, что клюёт, где стоят силки. Растения и воду видит тело игры (cpp/src/flora.cpp, spots.cpp):
// оно говорит, до чего дотянулся герой; что из этого вышло и когда вырастет снова — решается здесь.

const D1 = 1440, BACK = 2 * D1, CAP = 700, SNARES = 8;
/** Сколько штук даёт одно растение. */
const GIFT = { mushroom: [1, 2], herbs: [1, 1], nettle: [1, 1], mint: [1, 1], chamomile: [1, 1], yarrow: [1, 1], arnica: [1, 1], moonwort: [1, 1], berries: [2, 4], wood: [1, 1] };
const OFF = ['Сорвалась! Круги на воде и ничего больше', 'Наживку съели, спасибо не сказали', 'Ушла. Была, наверное, вот такая', 'Крючок пустой. Рыба сегодня учёная'], EARLY = ['Рано: поплавок ещё не нырнул', 'Терпение: рыба только примеривается'];

export class Forage {
  constructor(g) { this.g = g; this.reset(); }
  reset() { this.picked = {}; this.L = []; this.n = 0; this.bite = null; this.told = 0; this.g.out?.push(['plucked', []]); }

  // ---------- растения ----------
  /** Герой сорвал растение. 1 — сорвано, 0 — осталось на месте. */
  take([what, id]) {
    const g = this.g, q = GIFT[what]; if (!q || this.picked[id]) return 0; const n = q[0] + Math.floor(hash01(id % 99991, ++this.n, 7) * (q[1] - q[0] + 1)), s = make(what, n); if (!g.bag.room(s)) { g.ui.toast('Рюкзак полон', 'bad'); return 0; }
    g.bag.add(s); this.picked[id] = Math.floor(g.clock.abs); const K = Object.keys(this.picked); if (K.length > CAP) { const old = K.sort((a, b) => this.picked[a] - this.picked[b]).slice(0, 60); for (const k of old) delete this.picked[k]; g.out.push(['regrow', old.map(Number)]); }
    g.audio.ui('item', 0.8); g.ui.toast(`${label(s)}. Всего: ${g.bag.count(what, true)}`, '', 2.4); if (what === 'nettle' && !g.bag.count('gloves') && g.needs.hp > 12) { g.needs.hp -= 1; if (!this.sting) { this.sting = 1; g.ui.toast('Жжётся! В перчатках крапиву рвать приятнее', 'bad', 4); } } g.stats.forage = (g.stats.forage || 0) + 1; g.dirtySince += 1.2; g.guild.sync(true); return 1;
  }

  // ---------- рыбалка ----------
  /** Заброс: сколько ждать, сколько секунд поплавок под водой, кто на крючке. */
  fish([k, X, Z, d]) {
    const g = this.g; if (k === 'cast') {
      if (g.bag.hand?.id !== 'rod') return null; const h = g.clock.min / 60, dusk = (h >= 4 && h < 7.5) || (h >= 18 && h < 21.5), r = () => Math.random(), W = { trout: dusk ? 3 : 0.7, perch: d < 6 ? 2.4 : 0.8, carp: d >= 6 ? 1.9 : 0.45 }, sum = W.trout + W.perch + W.carp; let x = r() * sum, id = 'trout'; for (const q of ['trout', 'perch', 'carp']) { if ((x -= W[q]) <= 0) { id = q; break; } } if (r() < 0.05) id = 'boots';
      this.bite = { id, t: g.time }; void X; void Z; g.hints.did('fish'); return { w: (4.5 + r() * 9) * (g.env?.rain > 0.25 ? 0.7 : 1) * (dusk ? 0.8 : 1), s: id === 'trout' ? 0.95 : id === 'perch' ? 1.15 : 1.35, k: id };
    }
    const b = this.bite; this.bite = null; if (!b) return null; if (k === 'hook') { const s = make(b.id === 'boots' ? 'rope' : b.id, 1), n = g.stats.fish = (g.stats.fish || 0) + (b.id === 'boots' ? 0 : 1); g.give(s); g.audio.ui('good', 0.6); g.ui.toast(b.id === 'boots' ? 'На крючке… верёвка. Тоже добыча' : `Поймано: ${low(ITEMS[b.id].n)}${n === 1 ? '. Первая рыба!' : ''}`, 'good', 4); g.dirtySince += 2; g.guild.sync(true); } else if (k === 'early') g.ui.toast(EARLY[Math.floor(g.time) % 2]); else if (k === 'lost') g.ui.toast(OFF[Math.floor(g.time) % 4], 'bad', 3.4); return null;
  }

  // ---------- силки ----------
  /** Поставить силок: X, y, Z — мировые координаты, лес 0…1, рядом ли жильё. */
  set([X, y, Z, yaw, wood, near]) {
    const g = this.g, s = g.bag.hand; if (s?.id !== 'snare') return 0; const no = near ? 'Здесь ходят люди. Силок ставят подальше от домов' : wood < 0.32 ? 'Зайцы держатся леса: ищите место под деревьями' : this.L.length >= SNARES ? 'Больше восьми силков не упомнить' : this.L.some((q) => Math.hypot(q.x - X, q.z - Z) < 7) ? 'Слишком близко к другому силку' : ''; if (no) { g.ui.toast(no); return 0; }
    g.bag.takeAt(g.bag.sel, 1); this.n++; const k = hash01(this.n, Math.floor(X * 3), Math.floor(Z * 3)); this.L.push({ n: this.n, x: X, y, z: Z, r: yaw, t: Math.floor(g.clock.abs), w: Math.floor(180 + 190 * hash01(this.n, 5)), ok: k < 0.62 + wood * 0.3 ? 1 : 0 }); g.audio.ui('item'); g.ui.toast('Силок насторожен. Загляните сюда через несколько часов', 'good', 4.5); g.hints.did('snare'); g.dirtySince += 5; g.guild.sync(true); return 1;
  }
  caught(q) { return !!q.ok && this.g.clock.abs >= q.t + q.w; }
  spots() { return this.L.map((q) => { const c = this.caught(q); return [`snare:${q.n}`, q.x, q.y, q.z, q.r, c ? 'caught' : 'snare', c ? 'Снять добычу' : 'Забрать силок', 'low', 1, 1]; }); }
  spot(id) {
    const g = this.g, i = this.L.findIndex((q) => q.n === +id); if (i < 0) return; const q = this.L[i], c = this.caught(q), S = make('snare', 1); if (!g.bag.room(S) || (c && !g.bag.room(make('hare', 1)))) { g.ui.toast('Рюкзак полон', 'bad'); return; } this.L.splice(i, 1); g.bag.add(S); if (c) { g.give(make('hare', 1)); g.audio.ui('good', 0.7); g.ui.toast('Заячья шкурка. Силок снова в рюкзаке', 'good', 4); } else { g.audio.ui('item'); g.ui.toast(q.ok ? 'Силок снова в рюкзаке' : g.clock.abs > q.t + q.w ? 'Петля сбита, а заяц ушёл. Место выбрали не лучшее' : 'Силок снова в рюкзаке'); } g.dirtySince += 3; g.guild.sync(true);
  }

  /** Каждый час: что отросло и не пора ли проверить силки. */
  hour() {
    const T = this.g.clock.abs, B = []; for (const k in this.picked) if (T - this.picked[k] > BACK || T < this.picked[k]) { B.push(+k); delete this.picked[k]; } if (B.length) this.g.out.push(['regrow', B]); const L = this.L.filter((q) => T > q.t + q.w); if (L.length && L.length > this.told) this.g.ui.toast(L.length > 1 ? 'Пора проверить силки' : 'Пора проверить силок', '', 5); this.told = L.length; /* брошенный силок через неделю пропадает */ this.L = this.L.filter((q) => T - q.t < 7 * D1 && T >= q.t - 5);
  }
  data() { return { p: this.picked, L: this.L, n: this.n }; }
  load(d) { this.reset(); if (d && typeof d === 'object') { for (const k of Object.keys(d.p || {}).slice(0, CAP)) if (/^\d{1,14}$/.test(k) && Number.isFinite(+d.p[k])) this.picked[k] = +d.p[k]; this.L = (Array.isArray(d.L) ? d.L : []).filter((q) => q && ['n', 'x', 'y', 'z', 'r', 't', 'w'].every((k) => Number.isFinite(q[k]))).slice(0, SNARES); this.n = Number.isFinite(+d.n) ? +d.n : 0; } this.g.out.push(['plucked', Object.keys(this.picked).map(Number)]); }
}
