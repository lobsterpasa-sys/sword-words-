// Общие детали для всех городов: створки дверей. node --import ./tools/bake/three.mjs tools/bake/parts.mjs <папка>
import { writeFileSync } from 'node:fs'; import { Out, surface, zst } from './pack.mjs'; const { leaf } = await import('../../src/world/city/doors.js');
const out = new Out(1 << 18); out.u32(0x31424b50).u32(3); for (let i = 0; i < 3; i++) surface(out, leaf(i), 0, i, 0); writeFileSync(process.argv[2] + '/parts.bin', zst(out.done())); console.log('детали готовы');
