// Детерминированная случайность: один и тот же seed всегда даёт один и тот же мир.

/** Хэш строки в 32-битное число (FNV-1a). */
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Хэш до трёх целых чисел в [0, 2^32). */
export function hashInt(a, b = 0, c = 0) {
  let h = (a | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h ^= Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f);
  h ^= Math.imul((c | 0) + 0x165667b1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Хэш в [0,1). */
export const hash01 = (a, b = 0, c = 0) => hashInt(a, b, c) / 4294967296;

/** Генератор случайных чисел с удобными методами. */
export class RNG {
  constructor(seed) {
    this.s = (typeof seed === 'string' ? hashStr(seed) : seed) >>> 0;
  }
  /** следующее число в [0,1) — mulberry32 */
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  /** целое в [a, b] включительно */
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  /** выбор с весами: [[значение, вес], ...] */
  weighted(pairs) {
    let sum = 0;
    for (const p of pairs) sum += p[1];
    let r = this.next() * sum;
    for (const p of pairs) { r -= p[1]; if (r <= 0) return p[0]; }
    return pairs[pairs.length - 1][0];
  }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  /** независимый поток для подзадачи */
  fork(tag) {
    return new RNG(hashInt(this.s, typeof tag === 'string' ? hashStr(tag) : tag));
  }
}
