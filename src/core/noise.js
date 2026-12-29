import { RNG } from './rng.js';

// 12 направлений градиента (равномерно по кругу)
const GX = new Float32Array(16), GZ = new Float32Array(16);
for (let i = 0; i < 16; i++) {
  GX[i] = Math.cos((i / 16) * Math.PI * 2) * 1.42;
  GZ[i] = Math.sin((i / 16) * Math.PI * 2) * 1.42;
}

/** Двумерный градиентный шум, значения примерно в [-1, 1]. */
export class Noise2 {
  constructor(seed) {
    const r = seed instanceof RNG ? seed : new RNG(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r.next() * (i + 1));
      const t = p[i]; p[i] = p[j]; p[j] = t;
    }
    this.p = new Uint8Array(512);
    for (let i = 0; i < 512; i++) this.p[i] = p[i & 255];
  }
  n(x, z) {
    const p = this.p;
    const xf = Math.floor(x), zf = Math.floor(z);
    const fx = x - xf, fz = z - zf;
    const X = xf & 255, Z = zf & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const a = p[X] + Z, b = p[X + 1] + Z;
    const g00 = p[a] & 15, g10 = p[b] & 15, g01 = p[a + 1] & 15, g11 = p[b + 1] & 15;
    const n00 = GX[g00] * fx + GZ[g00] * fz;
    const n10 = GX[g10] * (fx - 1) + GZ[g10] * fz;
    const n01 = GX[g01] * fx + GZ[g01] * (fz - 1);
    const n11 = GX[g11] * (fx - 1) + GZ[g11] * (fz - 1);
    const nx0 = n00 + u * (n10 - n00);
    const nx1 = n01 + u * (n11 - n01);
    return nx0 + v * (nx1 - nx0);
  }
  /** сумма октав, нормирована примерно к [-1, 1] */
  fbm(x, z, oct = 4, lac = 2.03, gain = 0.5) {
    let a = 1, s = 0, t = 0;
    for (let i = 0; i < oct; i++) {
      s += a * this.n(x, z);
      t += a; a *= gain;
      x = x * lac + 17.13; z = z * lac - 9.71;
    }
    return s / t * 1.25;
  }
  /** хребтовый шум [0, 1] — острые гребни гор */
  ridge(x, z, oct = 4, lac = 2.07, gain = 0.5) {
    let a = 1, s = 0, t = 0, w = 1;
    for (let i = 0; i < oct; i++) {
      let v = 1 - Math.abs(this.n(x, z)) * 1.35;
      if (v < 0) v = 0;
      v *= v;
      s += a * v * w;
      w = v * 1.4; if (w > 1) w = 1;
      t += a; a *= gain;
      x = x * lac + 31.7; z = z * lac + 11.9;
    }
    return s / t;
  }
}
