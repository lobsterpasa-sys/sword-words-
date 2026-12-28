# Сложить все звуки в один файл: python3 tools/bake/soundpack.py <папка с ogg> <куда, sound.bin>
import sys, os, struct
D, OUT = sys.argv[1:3]; F = sorted(f for f in os.listdir(D) if f.endswith('.ogg')); head = b'PKS1' + struct.pack('<I', len(F)); at = len(head) + sum(1 + len(f) - 4 + 8 for f in F); body = b''
for f in F: b = open(os.path.join(D, f), 'rb').read(); n = f[:-4].encode(); head += bytes([len(n)]) + n + struct.pack('<II', at + len(body), len(b)); body += b
open(OUT, 'wb').write(head + body); print(len(F), 'звуков,', round((len(head) + len(body)) / 1e6, 1), 'МБ')
