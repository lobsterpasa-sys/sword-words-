import { U, QUAL } from '../engine/materials.js';
import { sat } from '../core/math.js';

// Ближайшие к игроку источники света передаются шейдерам каждый кадр.
// Дальний свет города запечён в карту, поэтому хватает нескольких «живых» огней.

export class Lights {
  constructor(city) { this.city = city; this.street = []; this.pick = []; this.t = 0; this.lantern = 0; this.extra = []; this.indoor = 0;
    for (const l of city.plan.lamps) { const s = l.square ? 0 : 0.46; this.street.push({ x: l.x + Math.sin(l.yaw) * s, y: l.y + (l.square ? 2.9 : 2.75), z: l.z + Math.cos(l.yaw) * s, r: 11, c: [1.9, 1.08, 0.46], when: 'night', w: 2 }); }
    for (const l of city.lights) if (l.fire) this.street.push({ x: l.x, y: l.y, z: l.z, r: l.r || 9, c: l.c || [2.2, 1.0, 0.34], when: l.always ? 'always' : 'night', w: 2, flick: 1 }); }
  /** Насколько горит источник сейчас. */
  level(when) { if (when && when.k !== undefined) return when.k; /* лампада, которую зажигает сам герой */ const lamp = U.uLampOn.value, win = U.uWinOn.value, fr = U.uWinFrac.value; return when === 'always' ? 1 : when === 'day' ? U.uDay.value : when === 'night' ? lamp : when === 'hall' ? Math.max(0.5, win * (fr > 0.12 ? 1 : 0)) : when === 'hearth' ? Math.max(0.42, sat(win * 1.2) * (0.5 + 0.5 * sat(fr * 2))) : win * (fr > 0.12 ? 1 : 0); }
  update(cam, dt, time) {
    // общий тёплый свет комнаты: чем больше огней на площадь, тем светлее
    { const R = this.city.rooms, cur = R && R.cur, L = cur && R.live.get(cur), g = U.uRoom.value; let e = 0; if (L) { for (const l of L.lamps) e += this.level(l.when) * (l.c[0] + l.c[1] + l.c[2]) * l.r; const q = cur.rect; e = Math.min(1, e / Math.max(30, q.hx * q.hz * 4) * 0.62 * (cur.lum || 1) / Math.max(1, (cur.y1 - cur.y0) / 7)); } const k = 1 - Math.exp(-dt * 5); U.uCave.value += ((cur ? (cur.dark ? 0.16 : cur.day || 1) : 1) - U.uCave.value) * (1 - Math.exp(-dt * 2.5)); /* под землёй дневного света нет, под высоким куполом его больше */ this.room = (this.room || 0) + (e - (this.room || 0)) * k; g.set(0.098 * this.room, 0.066 * this.room, 0.038 * this.room); }
    const c = this.city, x = cam.position.x - c.ox, y = cam.position.y, z = cam.position.z - c.oz, N = QUAL.LIGHTS; this.t -= dt;
    if (this.t <= 0 || c.lampsDirty) { // выбор ближайших
      this.t = 0.12; c.lampsDirty = false; const best = [], push = (l, bias) => { const lv = this.level(l.when); if (lv < 0.02) return; const d = Math.hypot(l.x - x, (l.y - y) * 1.6, l.z - z) - l.r * 0.5 + bias; if (d > 42) return; best.push([d, l]); };
      for (const L of c.rooms ? c.rooms.live.values() : []) if (L.mesh.visible) for (const l of L.lamps) push(l, c.rooms.cur === L.o ? -12 : 4);
      if (U.uLampOn.value > 0.02 || true) for (const l of this.street) push(l, 0); for (const l of this.extra) push(l, -6);
      best.sort((a, b) => a[0] - b[0]); this.pick = best.slice(0, N - 1).map((b) => b[1]);
    }
    const P = U.uPL.value, C = U.uPC.value; let i = 0;
    if (this.lantern > 0.01) { const f = this.lantern * (0.95 + 0.05 * Math.sin(time * 11)), s = Math.sin(cam.rotation.y), k = Math.cos(cam.rotation.y); P[0].set(cam.position.x - s * 0.5 + k * 0.32, cam.position.y - 0.25, cam.position.z - k * 0.5 - s * 0.32, 19); const b = f * (this.city.rooms?.cur ? 1.15 : 2.5); C[0].set(1.7 * b, 1.12 * b, 0.56 * b, -1); i = 1; }
    for (const l of this.pick) { if (i >= N) break; const f = this.level(l.when) * (0.92 + 0.08 * Math.sin(time * 9 + l.x * 5) * Math.sin(time * 6.1 + l.z * 3)); P[i].set(l.x + c.ox, l.y, l.z + c.oz, l.r); C[i].set(l.c[0] * f, l.c[1] * f, l.c[2] * f, l.w ?? 0); i++; }
    for (; i < P.length; i++) { P[i].set(0, -999, 0, 1); C[i].set(0, 0, 0, 0); }
  }
  /** Огоньки свечей и очагов: гаснут, когда хозяева спят. */
  flames(out) { out.length = 0; const R = this.city.rooms, cur = R.live.get(R.cur), add = (L) => { for (const f of L.flames) if (this.level(f.when) > 0.1) { f.off = false; out.push(f); } }; if (cur) add(cur); for (const L of R.live.values()) if (L !== cur && L.mesh.visible) add(L); return out; }
}
