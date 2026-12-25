import { clamp, lerp, smooth, sat, TAU } from '../core/math.js';
import { hash01, hashStr } from '../core/rng.js';
import { U } from '../engine/materials.js';
import { mixClimate } from '../world/realms/climate.js';

// Время суток, календарь, времена года и погода. Погода считается из seed и времени, поэтому её не нужно сохранять.

export const SEASONS = ['лета', 'осени', 'зимы', 'весны'], SEASON_NAMES = ['Лето', 'Осень', 'Зима', 'Весна'], SDAYS = 7, YEAR = SDAYS * 4;
/** Часть суток словами. */
export const partOfDay = (m) => { const h = m / 60; return h < 4 ? 'Ночь' : h < 6 ? 'Рассвет' : h < 11 ? 'Утро' : h < 17 ? 'День' : h < 20 ? 'Вечер' : h < 22 ? 'Сумерки' : 'Ночь'; };
export const hhmm = (m) => { m = Math.floor(((m % 1440) + 1440) % 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

const K = new Float32Array(5);

export class Clock {
  /** realm — в каком королевстве начинается игра. */
  constructor(seed, realm = 0) { this.zone = { cold: [0, 0], ground: [0, 0] }; K.fill(0); K[realm] = 1; mixClimate(K, this.zone); this.seed = hashStr('погода' + seed); this.day = 0; this.min = 8 * 60; this.len = 30; this.w = { cover: 0.2, rain: 0, fog: 0, snow: 0 }; this.skip = 0; this.force = null; }
  /** Климат места, где стоит герой: у границы королевств он меняется постепенно. */
  where(geo, x, z) { geo.shares(x, z, K); mixClimate(K, this.zone); }
  /** Минуты от начала игры. */
  get abs() { return this.day * 1440 + this.min; }
  set(day, min) { this.day = day; this.min = min; }
  add(m) { this.min += m; while (this.min >= 1440) { this.min -= 1440; this.day++; } while (this.min < 0) { this.min += 1440; this.day--; } }
  /** dt — настоящие секунды; len — длина суток в настоящих минутах. */
  tick(dt) { const k = 1440 / (this.len * 60); let m = dt * k; if (this.skip > 0) { const q = Math.min(this.skip, dt * Math.max(60, this.skipRate)); this.skip -= q; m += q; } this.add(m); return m; }
  /** Прокрутить время до часа h (следующего). */
  waitUntil(h) { let d = h * 60 - this.min; if (d <= 5) d += 1440; this.skip = d; this.skipRate = d / 3.6; return d; }
  get season() { return Math.floor((((this.day % YEAR) + YEAR) % YEAR) / SDAYS); }
  /** Доля года 0..1, 0 — начало лета. */
  get year() { return ((((this.abs / 1440) % YEAR) + YEAR) % YEAR) / YEAR; }
  get date() { const d = ((this.day % YEAR) + YEAR) % YEAR; return `${d % SDAYS + 1}-й день ${SEASONS[Math.floor(d / SDAYS)]}`; }
  /** Склонение солнца: летом дни длинные, зимой короткие. */
  get dec() { return 0.36 * Math.cos((this.year - 0.125) * TAU); }

  noise(t, k) { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(hash01(this.seed + k, i), hash01(this.seed + k, i + 1), u); }
  /** Погода и сезонные краски; плавно меняются со временем. */
  weather() {
    const Z = this.zone, t = this.abs, y = this.year, s = this.season, wet = [0.86, 0.68, 0.74, 0.74][s] - Z.often;
    let c = this.noise(t / 520, 1) * 0.72 + this.noise(t / 170, 2) * 0.28; if (this.day === 0) c = Math.min(c, 0.42); c = sat((c - 0.12) * 1.18);
    const cold0 = smooth(0.485, 0.53, y) * (1 - smooth(0.74, 0.78, y)), cold = lerp(Z.cold[0], Z.cold[1], cold0), icy = lerp(cold0, 1, Z.snowy) * (1 - Z.dry), drop = smooth(wet, wet + 0.12, c) * Z.rain, h = this.min / 60, foggy = this.noise(Math.floor(t / 1440) * 3.7, 5) > (s === 1 ? Z.fog - 0.2 : Z.fog) && this.day > 0 ? smooth(3.5, 5.5, h) * (1 - smooth(7.5, 10, h)) : 0;
    const w = this.w; w.cover = this.force?.cover ?? (c * 0.96 + drop * 0.04) * Z.cover; w.rain = this.force?.rain ?? drop * (1 - icy); w.snow = this.force?.snow ?? drop * icy; w.sand = this.force?.sand ?? Z.sand * smooth(0.62, 0.8, this.noise(t / 700, 9)); w.fog = this.force?.fog ?? foggy * Z.mist + w.snow * 0.12 + w.sand * 0.55; w.wind = Z.wind + w.sand * 0.6 + 0.5 * this.noise(t / 260, 3) + 0.35 * drop; w.cold = cold;
    // земля намокает быстро, сохнет медленно: смотрим назад на пару часов
    let wetK = w.rain; if (this.force?.rain === undefined) for (let i = 1; i <= 4; i++) { const q = this.dropAt(t - i * 30); wetK = Math.max(wetK, q * Z.rain * (1 - i * 0.2) * (1 - icy)); } U.uWet.value = wetK;
    U.uSnow.value = this.force?.ground ?? lerp(Z.ground[0], Z.ground[1], smooth(0.5, 0.56, y) * (1 - smooth(0.735, 0.79, y)));
    U.uAutumn.value = Z.autumn * smooth(0.24, 0.4, y) * (1 - smooth(0.735, 0.77, y)); const a = t / 900, wx = Math.cos(this.noise(a, 7) * TAU), wz = Math.sin(this.noise(a, 7) * TAU); U.uWind.value.set(wx, wz, w.wind, 0); return w;
  }
  dropAt(t) { const y = ((((t / 1440) % YEAR) + YEAR) % YEAR) / YEAR, s = Math.floor(y * 4), wet = [0.86, 0.68, 0.74, 0.74][s] - this.zone.often; let c = this.noise(t / 520, 1) * 0.72 + this.noise(t / 170, 2) * 0.28; if (t < 1440) c = Math.min(c, 0.42); return smooth(wet, wet + 0.12, sat((c - 0.12) * 1.18)); }
  /** Погода словами. */
  get sky() { const w = this.w; return w.sand > 0.4 ? 'песчаный ветер' : w.snow > 0.25 ? 'снегопад' : w.rain > 0.6 ? 'ливень' : w.rain > 0.15 ? 'дождь' : w.fog > 0.3 ? 'туман' : w.cover > 0.72 ? 'пасмурно' : w.cover > 0.42 ? 'облачно' : 'ясно'; }
}
void clamp;
