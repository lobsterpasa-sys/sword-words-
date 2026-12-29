import * as THREE from 'three';
import { solidMaterial } from '../engine/materials.js';
import { ITEMS, label } from './items.js';
import { modelOf } from './models.js';
import { cleanStack } from './bag.js';
import { TAU } from '../core/math.js';

// Вещи, лежащие на земле и на полу. Каждая страна помнит свои.

const MAX = 80, FLAT = new Set(['bow', 'arrows']);
export class Drops {
  constructor(g) { this.g = g; this.list = []; this.mats = [solidMaterial(false), solidMaterial(true)]; this.t = 0; this.n = 0; }
  add(s, x, y, z, r = Math.random() * TAU, inside = !!this.g.city.rooms.at(x, y + 0.5, z)) {
    if (this.list.length >= MAX) this.remove(this.list[0]); const I = ITEMS[s.id], geo = modelOf(s.id, false, s.c || 0), m = new THREE.Mesh(geo, this.mats[inside ? 1 : 0]), long = I.long; m.rotation.order = 'YXZ'; m.rotation.y = r; if (long || FLAT.has(s.id)) { const B = geo.boundingBox, flip = s.id === 'axe' || s.id === 'pick' || s.id === 'hammer'; m.rotation.x = flip ? 0 : Math.PI / 2; if (flip) { m.rotation.z = Math.PI / 2; m.rotation.x = Math.PI / 2; } m.position.y = (flip ? B.max.z : B.max.z) + 0.004; } else if (s.id === 'shield') { m.rotation.x = -Math.PI / 2; m.position.y = 0.055; } else m.position.y = 0.002 - geo.boundingBox.min.y; m.position.set(x + this.g.city.ox, y + m.position.y, z + this.g.city.oz); m.castShadow = true; m.receiveShadow = true; this.g.scene.add(m); const o = { s, x, y, z, r, inside, mesh: m, id: ++this.n, top: y + 0.12 }; this.list.push(o); return o;
  }
  remove(o) { const i = this.list.indexOf(o); if (i >= 0) this.list.splice(i, 1); this.g.scene.remove(o.mesh); }
  /** Далёкие мелочи не рисуем. */
  update(dt) { if ((this.t -= dt) > 0) return; this.t = 0.4; const c = this.g.cam.position, C = this.g.city; for (const o of this.list) o.mesh.visible = Math.abs(o.x + C.ox - c.x) < 45 && Math.abs(o.z + C.oz - c.z) < 45; }
  data() { const r = (v) => Math.round(v * 100) / 100; return this.list.map((o) => ({ s: o.s, x: r(o.x), y: r(o.y), z: r(o.z), r: r(o.r), i: o.inside ? 1 : 0 })); }
  load(L) { for (const o of this.list) this.g.scene.remove(o.mesh); this.list.length = 0; for (const q of Array.isArray(L) ? L : []) { const s = cleanStack(q.s); if (s) this.add(s, q.x, q.y, q.z, q.r, !!q.i); } }
}
export const cleanDrops = (L) => (Array.isArray(L) ? L.slice(0, MAX) : []).map((q) => { const s = cleanStack(q?.s), n = (v, a) => (Number.isFinite(+v) && Math.abs(+v) <= a ? +v : null), x = n(q?.x, 12000), y = n(q?.y, 2000), z = n(q?.z, 12000); return s && x !== null && y !== null && z !== null ? { s, x, y, z, r: n(q.r, 10) || 0, i: q.i ? 1 : 0 } : null; }).filter(Boolean);
void label;
