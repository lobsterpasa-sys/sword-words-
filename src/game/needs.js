import { clamp } from '../core/math.js';

// Здоровье, сытость, жажда и силы героя — от 0 до 100. Время считается в игровых минутах.

const DAY = 1440, USE = { food: 100 / (DAY * 1.6), water: 100 / (DAY * 1.15), rest: 100 / (DAY * 1.3) };
export const NEEDS = [['hp', 'heart', 'Здоровье'], ['food', 'leg', 'Сытость'], ['water', 'drop', 'Вода'], ['rest', 'moon', 'Силы']];
const WARN = { food: ['Пора поесть', 'Вы очень голодны: силы уходят'], water: ['Хочется пить', 'Вас мучит жажда: силы уходят'], rest: ['Клонит в сон. Снимите комнату в трактире или подождите до утра', 'Вы засыпаете на ходу. Нужен сон: трактир или хотя бы привал'], hp: ['Вам нездоровится', 'Вы еле стоите на ногах'] };

export class Needs {
  constructor(g) { this.g = g; this.reset(); }
  reset() { this.hp = 100; this.food = 82; this.water = 82; this.rest = 92; this.tipsy = 0; this.told = {}; }
  data() { const r = (v) => Math.round(v * 10) / 10; return { hp: r(this.hp), food: r(this.food), water: r(this.water), rest: r(this.rest), tipsy: r(this.tipsy) }; }
  load(d) { this.reset(); if (d) for (const k of ['hp', 'food', 'water', 'rest', 'tipsy']) if (Number.isFinite(+d[k])) this[k] = clamp(+d[k], k === 'hp' ? 1 : 0, 100); }
  /** m — сколько игровых минут прошло; how: walk, run, swim, sit, sleep. */
  pass(m, how) {
    const k = { walk: 1, run: 2.1, swim: 2.3, sit: 0.7, sleep: 0.5 }[how] || 1, f = 0.45 + 0.55 * k; this.food = clamp(this.food - USE.food * f * m, 0, 100); this.water = clamp(this.water - USE.water * (how === 'sleep' ? 0.45 : 0.4 + 0.6 * k) * m, 0, 100); this.rest = clamp(this.rest + (how === 'sleep' ? 100 / 470 : how === 'sit' ? USE.rest * 0.25 : -USE.rest * k) * m, 0, 100); this.tipsy = Math.max(0, this.tipsy - m / 45);
    let d = 0; if (this.food <= 0) d -= 0.09; if (this.water <= 0) d -= 0.16; if (this.rest <= 0) d -= 0.04; if (!d && this.food > 25 && this.water > 25) d = how === 'sleep' ? 0.14 : 0.055; this.hp = clamp(this.hp + d * m, 0, 100);
  }
  /** Слабый герой идёт медленнее и не может бежать. */
  pace() { let k = 1; for (const q of ['food', 'water', 'rest']) if (this[q] < 8) k *= 0.88; if (this.hp < 20) k *= 0.85; return Math.max(0.6, k); }
  get weak() { return this.rest <= 0.5 || this.hp < 8; }
  /** Предупредить один раз, пока не станет лучше. */
  speak() { for (const k in WARN) { const v = this[k], l = v < 9 ? 2 : v < 26 ? 1 : 0, was = this.told[k] || 0; if (l > was) this.g.ui.toast(WARN[k][l - 1], l > 1 ? 'bad' : '', 4.5); if (l > was || v > 34 || l === 1) this.told[k] = v > 34 ? 0 : Math.max(l, was); } }
  /** Съесть или выпить. */
  take(I) { const add = (k, v) => { if (v) this[k] = clamp(this[k] + v, 0, 100); }; add('food', I.f); add('water', I.w); add('hp', I.hp); add('rest', I.e); if (I.tipsy) this.tipsy = Math.min(8, this.tipsy + I.tipsy); }
  hurt(n) { this.hp = clamp(this.hp - n, 0, 100); return this.hp <= 0; }
}
