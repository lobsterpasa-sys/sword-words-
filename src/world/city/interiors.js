import * as THREE from 'three';
import { Geom } from '../../engine/geom.js';
import { Solids } from './kit.js';

// Менеджер внутренностей: строит комнаты рядом с игроком и выгружает дальние.
// Дом строится по частям, понемногу за кадр, чтобы на телефоне не было рывков при подходе.

const AT = { chest: [0, 0.5, 0.6], wardrobe: [0, 1.1, 0.62], cupboard: [0, 0.62, 0.56], crate: [0, 0.6, 0.36], barrel: [0, 0.92, 0.14], sack: [0, 0.55, 0.2] };
/** Где стоит герой, открывая сундук, шкаф или бочку: точка перед ними. */
const boxAct = (o, b, n) => { const m = b.m, [x, y, z] = AT[b.kind]; return { type: 'box', box: b, o, n, R: 2.1, label: 'Открыть', x: m[0] * x + m[3] * y + m[6] * z + m[9], y: m[1] * x + m[4] * y + m[7] * z + m[10], z: m[2] * x + m[5] * y + m[8] * z + m[11] }; };

export class Interiors {
  constructor(city) { city.doors.closed = (d) => { if (d.room === undefined) d.room = city.interiors.find((o) => (d.house ? o.house === d.house : o.rect.contains(d.cx ?? d.x, d.cz ?? d.z, 0.7))) || null; return d.room && !this.live.get(d.room)?.mesh.visible; };
    this.city = city; this.list = city.interiors; this.live = new Map(); this.max = 6; this.cur = null; this.t = 0; this.job = null; }
  dist(o, x, z) { return o.rect.dist(x, z); }
  /** Начать стройку: возвращает задание, которое можно выполнять частями. */
  open(o) {
    const c = this.city, inn = new Geom(16384), col = new Solids(), L = { o, acts: [], lamps: [], flames: [], doors: [], solids: col.list, beds: [], boxes: [], work: [], stand: [] }; inn.beds = L.beds; inn.boxes = L.boxes;
    const ctx = {
      inn, col, acts: L.acts, plan: c.plan, env: c.env, work: L.work, stand: L.stand,
      lamp: (K, x, y, z, p) => { const R = K.rect, X = x + (p.off || 0); const l = { x: R.wx(X, z), y: K.y + y, z: R.wz(X, z), r: p.r, c: p.c, when: p.when, w: p.w ?? 1 }; L.lamps.push(l); if (p.flame) L.flames.push({ x: R.wx(x, z), y: K.y + y - (p.when === 'hearth' ? 0.24 : 0.04), z: R.wz(x, z), s: p.flame, w: p.fw || 0.7, always: true, when: p.when }); return l; },
      flame: (K, x, y, z, s, when) => { const R = K.rect; L.flames.push({ x: R.wx(x, z), y: K.y + y - 0.04, z: R.wz(x, z), s, w: 0.7, always: true, when }); },
      door: (K, x, z, ry, p) => { const R = K.rect, d = c.doors.add({ x: R.wx(x, z), z: R.wz(x, z), y: K.y + p.y, yaw: R.r + ry, w: p.w, h: p.h, color: p.color, style: p.style ?? 0, sw: p.sw ?? 1, inner: true, title: p.title, cx: R.wx(x, z) + Math.cos(R.r + ry) * p.w / 2, cz: R.wz(x, z) - Math.sin(R.r + ry) * p.w / 2 }); L.doors.push(d); return d; },
    };
    const it = o.build(ctx); return { o, L, inn, it: it && it.next ? it : null };
  }
  finish({ o, L, inn }) {
    const c = this.city, m = L.mesh = new THREE.Mesh(inn.build(), c.m.inner); m.matrixAutoUpdate = false; m.castShadow = true; m.receiveShadow = false; c.group.add(m); m.updateMatrixWorld(true); L.tris = inn.tris;
    L.boxes.forEach((b, n) => L.acts.push(boxAct(o, b, n))); for (const s of L.solids) c.addSolid(s); for (const a of L.acts) c.addAct(a); this.live.set(o, L); c.doors.dirty = true; c.flamesDirty = true; c.lampsDirty = true; for (const d of L.doors) c.onDoor?.(d);
  }
  /** Достроить сразу. */
  build(o) { if (this.live.has(o)) return; let j = this.job; if (j && j.o === o) this.job = null; else j = this.open(o); if (j.it) while (!j.it.next().done); this.finish(j); }
  /** Поработать над стройкой не дольше ms миллисекунд. */
  pump(ms) { const j = this.job, t = performance.now(); if (!j) return; if (j.it) { while (!j.it.next().done) if (performance.now() - t > ms) return; j.it = null; if (performance.now() - t > ms * 0.5) return; } this.job = null; this.finish(j); }
  drop(o) { const L = this.live.get(o); if (!L) return; const c = this.city; c.group.remove(L.mesh); L.mesh.geometry.dispose(); for (const s of L.solids) c.removeSolid(s); for (const a of L.acts) c.removeAct(a); for (const d of L.doors) c.doors.remove(d); this.live.delete(o); c.doors.dirty = true; c.flamesDirty = true; c.lampsDirty = true; }
  /** Построить всё, что рядом, немедленно (загрузка сохранения, перенос). */
  force(x, z, R = 8) { for (const o of this.list) if (this.dist(o, x, z) < R) this.build(o); }
  /** Внутри какого здания точка (местные координаты города). */
  at(x, y, z) { for (const o of this.live.keys()) if (y > o.y0 - 0.3 && y < o.y1 && o.rect.contains(x, z, -0.12) && (!o.test || o.test(x, y, z))) return o; return null; }
  update(x, y, z, dt) {
    if (this.job) { if (this.dist(this.job.o, x, z) < 1.8) this.build(this.job.o); else this.pump(2); } this.cur = this.at(x, y, z); this.t -= dt; if (this.t > 0) return; this.t = 0.18;
    let best = null, bd = Infinity; for (const o of this.list) { if (this.live.has(o)) continue; const d = this.dist(o, x, z) - (o.far || 0); if (d < bd) { bd = d; best = o; } }
    if (best && !this.job && bd < 16) { if (bd < 1.8) this.build(best); else this.job = this.open(best); }
    if (this.live.size > this.max) { let far = null, fd = 0; for (const o of this.live.keys()) { if (o === this.cur) continue; const d = this.dist(o, x, z) - (o.far || 0); if (d > fd) { fd = d; far = o; } } if (far && fd > 17) this.drop(far); }
    for (const [o, L] of this.live) { const d = this.dist(o, x, z); const v = d < 30 + (o.far || 0); if (v !== L.mesh.visible) { L.mesh.visible = v; this.city.doors.dirty = true; } L.mesh.castShadow = d < 1; }
  }
}
