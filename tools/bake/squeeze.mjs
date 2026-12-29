// Пережать готовые файлы сильнее, без потерь: node tools/bake/squeeze.mjs <файл…>
// Понимает оба вида: PKZ1 (данные мира), PKT1 (слои текстур), PKA1 (архив мест).
import { readFileSync, writeFileSync } from 'node:fs'; import { zstdDecompressSync, zstdCompressSync, constants as C } from 'node:zlib';
const params = { [C.ZSTD_c_compressionLevel]: 19, [C.ZSTD_c_enableLongDistanceMatching]: 1, [C.ZSTD_c_windowLog]: 27, [C.ZSTD_c_contentSizeFlag]: 1 };
/** Архив мест: каждый кусок сжат сам по себе. */
function pack(b) { const n = b.readUInt32LE(4), L = []; for (let i = 0; i < n; i++) { const o = 8 + i * 16, at = b.readUInt32LE(o + 8), k = b.readUInt32LE(o + 12); let q = b.subarray(at, at + k); if (q.toString('latin1', 0, 4) === 'PKZ1') { const raw = zstdDecompressSync(q.subarray(8)), z = zstdCompressSync(raw, { params }); if (z.length + 8 < q.length) { if (Buffer.compare(zstdDecompressSync(z), raw)) throw new Error('не сошлось'); q = Buffer.concat([q.subarray(0, 8), z]); } } L.push([b.readUInt32LE(o), b.readUInt32LE(o + 4), q]); } const h = Buffer.alloc(8 + n * 16); b.copy(h, 0, 0, 8); let o = h.length; L.forEach(([a, c, q], i) => { h.writeUInt32LE(a, 8 + i * 16); h.writeUInt32LE(c, 12 + i * 16); h.writeUInt32LE(o, 16 + i * 16); h.writeUInt32LE(q.length, 20 + i * 16); o += q.length; }); return Buffer.concat([h, ...L.map((e) => e[2])]); }
for (const f of process.argv.slice(2)) {
  const b = readFileSync(f), k = b.toString('latin1', 0, 4), h = k === 'PKZ1' ? 8 : k === 'PKT1' ? 24 : 0; if (k === 'PKA1') { const o = pack(b); if (o.length < b.length) writeFileSync(f, o); console.log(f.split('/').pop(), (b.length / 1e6).toFixed(2), '→', (o.length / 1e6).toFixed(2)); continue; }
  if (!h) { console.log(f.split('/').pop(), 'пропущен'); continue; }
  const raw = zstdDecompressSync(b.subarray(h)), z = zstdCompressSync(raw, { params });
  if (z.length + h < b.length) { if (Buffer.compare(zstdDecompressSync(z), raw)) throw new Error('не сошлось: ' + f); writeFileSync(f, Buffer.concat([b.subarray(0, h), z])); } console.log(f.split('/').pop(), (b.length / 1e6).toFixed(2), '→', (Math.min(b.length, z.length + h) / 1e6).toFixed(2));
}
