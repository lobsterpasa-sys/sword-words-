#!/usr/bin/env python3
"""Разделить набор слоёв .pkt на основу и самый подробный уровень (второй архив), без потерь.
python3 tools/bake/tops.py <файл.pkt> <основа.pkt> <верх.top> [степень сжатия]
Основа — тот же набор вдвое меньшей чёткости (все уровни, кроме первого); верх — первый уровень каждого слоя."""
import struct, sys, os
import zstandard as Z
SRC, BASE, TOP = sys.argv[1:4]; LV = int(sys.argv[4]) if len(sys.argv) > 4 else 19
b = open(SRC, 'rb').read(); assert b[:4] == b'PKT1', 'не набор слоёв'
n, w, h, fmt, size = struct.unpack('<5I', b[4:24]); raw = Z.ZstdDecompressor().decompress(b[24:], max_output_size=n * size); assert len(raw) == n * size
BLOCK = {19: 16, 22: 16, 17: 8, 21: 16, 20: 8}[fmt]; top = ((w + 3) // 4) * ((h + 3) // 4) * BLOCK
def save(p, sig, w, h, parts):
    d = b''.join(parts); c = Z.ZstdCompressor(level=LV, threads=2).compress(d); os.makedirs(os.path.dirname(os.path.abspath(p)), exist_ok=True)
    open(p, 'wb').write(sig + struct.pack('<5I', n, w, h, fmt, len(d) // n) + c); return len(d), len(c)
A = save(BASE, b'PKT1', w // 2, h // 2, [raw[i * size + top:(i + 1) * size] for i in range(n)]); B = save(TOP, b'PKT2', w, h, [raw[i * size:i * size + top] for i in range(n)])
print(f'{os.path.basename(SRC)}: слоёв {n}, {w}×{h}, основа {A[0]/1e6:.1f} → {A[1]/1e6:.1f} МБ, верх {B[0]/1e6:.1f} → {B[1]/1e6:.1f} МБ')
