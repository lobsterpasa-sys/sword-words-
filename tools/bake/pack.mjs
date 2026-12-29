// Упаковка геометрии для версии на C++: вершины хранятся целыми числами, соседние похожи — архив получается маленьким.
import { zstdCompressSync, constants } from 'node:zlib';

/** Растущий двоичный буфер. */
export class Out {
  constructor(n = 1 << 20) { this.b = Buffer.alloc(n); this.n = 0; }
  need(k) { if (this.n + k > this.b.length) { const q = Buffer.alloc(Math.max(this.b.length * 2, this.n + k)); this.b.copy(q, 0, 0, this.n); this.b = q; } }
  u8(v) { this.need(1); this.b.writeUInt8(v & 255, this.n); this.n += 1; return this; }
  u16(v) { this.need(2); this.b.writeUInt16LE(v & 65535, this.n); this.n += 2; return this; }
  i16(v) { this.need(2); this.b.writeInt16LE(v, this.n); this.n += 2; return this; }
  u32(v) { this.need(4); this.b.writeUInt32LE(v >>> 0, this.n); this.n += 4; return this; }
  f32(...a) { this.need(4 * a.length); for (const v of a) { this.b.writeFloatLE(v ?? 0, this.n); this.n += 4; } return this; }
  f64(v) { this.need(8); this.b.writeDoubleLE(v, this.n); this.n += 8; return this; }
  str(s) { const q = Buffer.from(String(s ?? ''), 'utf8'); this.u16(q.length); this.need(q.length); q.copy(this.b, this.n); this.n += q.length; return this; }
  raw(a) { const q = Buffer.from(a.buffer, a.byteOffset, a.byteLength); this.need(q.length); q.copy(this.b, this.n); this.n += q.length; return this; }
  done() { return this.b.subarray(0, this.n); }
}
export const zst = (buf, level = 12) => { const c = zstdCompressSync(buf, { params: { [constants.ZSTD_c_compressionLevel]: level } }); const h = Buffer.alloc(8); h.write('PKZ1', 0); h.writeUInt32LE(buf.length, 4); return Buffer.concat([h, c]); };

export const plane = (n, k, get) => { const a = new Uint8Array(n * 2 * k); for (let c = 0; c < k; c++) { let p = 0; for (let i = 0; i < n; i++) { const v = get(i, c), d = (v - p) & 65535, z = d & 32768 ? ((~d & 65535) << 1) | 1 : d << 1; p = v; a[c * 2 * n + i] = z & 255; a[(c * 2 + 1) * n + i] = z >> 8; } } return a; };
const bytes = (A, n, k) => { const a = new Uint8Array(n * k); for (let c = 0; c < k; c++) { let p = 0; for (let i = 0; i < n; i++) { const v = A[i * k + c] & 255; a[c * n + i] = (v - p) & 255; p = v; } } return a; };

/**
 * Поверхность: g — Geom. Положение — шаг 1/500 м от угла ящика, текстура — 1/1024 плитки, целые плитки отброшены (рисунок всё равно повторяется).
 */
export function surface(out, g, kind, a = 0, b = 0, fine = 0.002) {
  const n = g.n, ni = g.ni, P = g.P, T = g.T, I = g.I; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity; for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (x < x0) x0 = x; if (y < y0) y0 = y; if (z < z0) z0 = z; if (x > x1) x1 = x; if (y > y1) y1 = y; if (z > z1) z1 = z; }
  const step = Math.max(fine, Math.max(x1 - x0, y1 - y0, z1 - z0) / 65530);
  // связные куски сетки: у каждого своя целая прибавка к текстуре
  const F = new Int32Array(n).map((_, i) => i), top = (i) => { while (F[i] !== i) i = F[i] = F[F[i]]; return i; }; for (let i = 0; i < ni; i += 3) { const p = top(I[i]), q = top(I[i + 1]), r = top(I[i + 2]); if (p !== q) F[q] = p; const s = top(p); if (s !== r) F[r] = s; }
  const U = new Float64Array(n).fill(Infinity), V = new Float64Array(n).fill(Infinity); for (let i = 0; i < n; i++) { const r = top(i); if (T[i * 2] < U[r]) U[r] = T[i * 2]; if (T[i * 2 + 1] < V[r]) V[r] = T[i * 2 + 1]; }
  out.u8(kind).u8(0).i16(a).i16(b).u16(0).u32(n).u32(ni).f32(x0, y0, z0, step, x1, y1, z1);
  const org = [x0, y0, z0]; out.raw(plane(n, 3, (i, c) => Math.min(65535, Math.round((P[i * 3 + c] - org[c]) / step)))); out.raw(bytes(g.N, n, 4)); out.raw(bytes(g.C, n, 4)); out.raw(bytes(g.M, n, 4));
  let big = 0; out.raw(plane(n, 2, (i, c) => { const r = top(i), v = T[i * 2 + c] - Math.floor(c ? V[r] : U[r]); if (v > 63.9) big++; return Math.min(65535, Math.round(v * 1024)); }));
  const J = new Uint8Array(ni * 4); let prev = 0; for (let i = 0; i < ni; i++) { const d = I[i] - prev; prev = I[i]; const z = d < 0 ? (-d * 2 - 1) >>> 0 : (d * 2) >>> 0; J[i] = z & 255; J[ni + i] = (z >>> 8) & 255; J[ni * 2 + i] = (z >>> 16) & 255; J[ni * 3 + i] = z >>> 24; } out.raw(J); return big;
}
