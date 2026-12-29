import { Rect } from '../core/math.js';

// Двери: столкновения, открывание от входящего, створки парами, самозакрывание за спиной.

export class DoorWork {
  constructor(game) {
    this.g = game; const c = this.city = game.city, D = c.doors; this.auto = new Map(); this.npc = new Set();
    for (const d of D.list) this.add(d); c.onDoor = (d) => this.add(d);
    const rm = D.remove.bind(D); D.remove = (d) => { if (d.col) c.removeSolid(d.col); d.col = null; this.auto.delete(d); this.npc.delete(d); rm(d); };
  }
  add(d) {
    if (d.col) return; const r = new Rect(d.x + Math.cos(d.yaw) * d.w / 2, d.z - Math.sin(d.yaw) * d.w / 2, d.w / 2 + 0.02, 0.05, d.yaw);
    d.col = { t: 0, rect: r, y0: d.y - 0.1, y1: d.y + d.h, off: !!d.open, door: d, mat: 'wood' }; this.city.addSolid(d.col);
  }
  /** С какой стороны от двери точка: > 0 — снаружи (спереди). */
  side(d, x, z) { return (x - d.cx) * Math.sin(d.yaw) + (z - d.cz) * Math.cos(d.yaw); }
  open(d, who, o = {}) {
    if (d.open) { this.auto.set(d, o.t ?? this.auto.get(d) ?? 6); return; }
    const one = (q) => { let s = 1; if (q.inner && who) s = (this.side(q, who.x, who.z) > 0 ? 1 : -1) * (q.sw || 1); q.col.off = true; this.city.doors.set(q, s, o.instant); this.auto.set(q, o.t ?? 6); if (o.npc) this.npc.add(q); else this.npc.delete(q); };
    one(d); if (d.twin) one(d.twin); if (!o.quiet) this.g.audio?.at('door', d.cx, d.y + 1, d.cz, d.twin ? 1.4 : d.inner ? 0.6 : 1);
  }
  /** Стоит ли кто-нибудь в проёме. */
  blocked(d) { const h = (x, z, y, r) => Math.abs(y - d.y) < 1.8 && Math.hypot(x - d.cx, z - d.cz) < r, p = this.g.player, R = d.w / 2 + 0.35; if (h(p.x, p.z, p.y, R)) return true; for (const q of this.g.people?.shown || []) if (h(q.x, q.z, q.y, R)) return true; return false; }
  close(d, o = {}) {
    if (!d.open) return true; if (this.blocked(d) || (d.twin && this.blocked(d.twin))) return false; const one = (q) => { q.col.off = false; this.city.doors.set(q, 0, o.instant); this.auto.delete(q); this.npc.delete(q); }; one(d); if (d.twin) one(d.twin);
    if (!o.quiet) this.g.audio?.at('shut', d.cx, d.y + 1, d.cz, d.twin ? 1.3 : d.inner ? 0.5 : 0.9); return true;
  }
  toggle(d, who) { if (d.open) return this.close(d); this.open(d, who); return true; }
  update(dt) {
    const p = this.g.player; for (const [d, t] of this.auto) {
      if (!d.open) { this.auto.delete(d); continue; } const far = Math.hypot(p.x - d.cx, p.z - d.cz), npc = this.npc.has(d); if (!npc && far < 7) { this.auto.set(d, Math.max(t, 2)); continue; }
      const n = t - dt; if (n > 0) this.auto.set(d, n); else if (!this.close(d, { quiet: far > 24 })) this.auto.set(d, 0.7);
    }
  }
}
