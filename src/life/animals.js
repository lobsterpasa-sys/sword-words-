import { Rig, M } from '../engine/skin.js';
import { RNG } from '../core/rng.js';
import { TAU, clamp, smooth, lerp, angDiff, damp } from '../core/math.js';
import { beasts, birds, PARTS, QN, QPAR, SPEC, BPIV, PAL, EXTRA } from './beasts.js';

// Поведение домашней живности: пасутся, гуляют, спят, следят за прохожим, разлетаются от бегущего.

const mats = Array.from({ length: QN }, () => M.id()), ID = M.id();
const BIRD = { hen: 1, duck: 1, pigeon: 1 }, LIE = { cow: 1, sheep: 1, pig: 1, dog: 1, cat: 1, camel: 1, deer: 1 };
/** Порядок ног: шагом — зад и перёд одной стороны друг за другом, рысцой — крест-накрест. */
const GAIT = [[0, 0.5, 0.5, 0], [0.25, 0.75, 0, 0.5]];
export class Animals {
  constructor(world) {
    this.w = world; const { scene, city } = world; this.city = city; const own = (p) => p; this.beast = new Rig(scene, { name: 'beast', geoms: [beasts(0).build(own), beasts(1).build(own)], bones: QN, cap: 40 }); this.bird = new Rig(scene, { name: 'bird', geoms: [birds(0).build(own), birds(1).build(own)], bones: 6, cap: 72 });
    const r = this.r = new RNG('живность' + city.geo.seedStr); this.list = city.pets.map((p) => this.make(p)); this.sound = null; this.R = 60; const P = city.plan;
    // голуби на площади и у собора
    const Q = this.perch = P.perch || { x: 0, z: 0, n: 22 }; for (let i = 0; i < Q.n; i++) { const a = r.range(0, TAU), d = r.range(6.2, 11.5); this.list.push(this.make({ kind: 'pigeon', x: Q.x + Math.cos(a) * d, z: Q.z + Math.sin(a) * d * 0.85, yaw: r.range(0, 6), coat: r.weighted([[0, 6], [1, 1], [2, 3]]), flock: 1 })); }
    // дворовые псы и кошки
    for (let i = 0; i < 5; i++) { const s = r.pick(P.streets.filter((q) => q.kind !== 'dirt')), q = s.p.at(r.range(0.2, 0.8) * s.p.len); this.list.push(this.make({ kind: 'dog', x: q.x + q.dz * s.hw * 0.6, z: q.z - q.dx * s.hw * 0.6, yaw: r.range(0, 6), coat: r.int(0, 3), roam: 14 })); }
    for (let i = 0; i < 6; i++) { const y = r.pick(P.yards.filter((q) => q.kind !== 'work')); if (y) this.list.push(this.make({ kind: 'cat', x: y.rect.wx(r.range(-0.6, 0.6) * y.rect.hx, 0), z: y.rect.wz(0, r.range(-0.6, 0.6) * y.rect.hz), yaw: r.range(0, 6), coat: 1 + (i % 2), pen: y.rect })); }
    // та самая пропавшая кошка с доски объявлений: сидит за усыпальницей
    const G = P.graveyard; if (G) this.countess = this.list[this.list.push(this.make({ kind: 'cat', x: G.wx(3.35, -G.hz + 1.45), z: G.wz(3.35, -G.hz + 1.45), yaw: G.r + 0.5, coat: 0, name: 'Графиня', still: true, sits: true })) - 1];
  }
  make(p) { const r = this.r; return { id: this.ids = (this.ids || 0) + 1, kind: p.kind, x: p.x, z: p.z, y: p.y ?? this.city.plan.gy(p.x, p.z), hx: p.x, hz: p.z, yaw: p.yaw || 0, coat: p.coat || 0, pen: p.pen, pond: p.pond, still: p.still, saddle: p.saddle, load: p.load, down: p.down, cock: p.cock, lie: p.down ? 1 : 0, graze: p.graze, sits: p.sits, name: p.name, roam: p.roam || (BIRD[p.kind] ? 3.5 : 6), flock: p.flock, ph: r.next() * 6, k: r.next() * 100, t: r.next() * 4, mode: 0, v: 0, neck: 0, fly: 0, s: r.range(0.92, 1.08) * (p.scale || 1), fixY: p.y !== undefined, trek: p.trek, off: p.off || 0 }; }

  /** Поведение: стоит, щиплет, гуляет; птицы разлетаются от бегущего. */
  think(a, dt, px, pz, pv, night) {
    const d = Math.hypot(a.x - px, a.z - pz), r = this.r, b = BIRD[a.kind];
    if (a.kind === 'pigeon' && !a.fly && (a.scare || d < (pv > 3.5 ? 4.2 : 1.7))) { a.scare = false; for (const o of this.list) if (o.kind === 'pigeon' && !o.fly && Math.hypot(o.x - a.x, o.z - a.z) < 5) { o.fly = 0.001 + r.next() * 0.25; const an = Math.atan2(o.x - px, o.z - pz) + r.range(-0.7, 0.7), L = r.range(11, 19); o.fx = o.x; o.fz = o.z; o.tx = o.hx * 0.3 + (o.x + Math.sin(an) * L) * 0.7; o.tz = o.hz * 0.3 + (o.z + Math.cos(an) * L) * 0.7; { const C = this.perch, u = o.tx - C.x, v = o.tz - C.z; if (Math.abs(u) > 19 || Math.abs(v) > 13 || Math.hypot(u, v) < 6) { const q = r.range(0, TAU), e = r.range(6.5, 10.5); o.tx = C.x + Math.cos(q) * e; o.tz = C.z + Math.sin(q) * e * 0.85; } } o.top = r.range(3, 6.5); } this.sound?.('wings', a.x, a.y + 1, a.z); }
    if (a.fly) return; a.t -= dt; a.rest = a.down || (LIE[a.kind] && a.mode === 0 && !a.still && (night ? a.kind !== 'cat' : a.nap));
    if (d < 1.15 && !a.still && a.kind !== 'pigeon' && pv > 0.6) { const an = Math.atan2(a.x - px, a.z - pz); if (a.mode !== 2) { if (b && r.chance(0.5)) this.sound?.(a.kind, a.x, a.y, a.z); a.mode = 2; } a.t = 0.9; this.goal(a, a.x + Math.sin(an) * 1.6, a.z + Math.cos(an) * 1.6); }
    if (a.t <= 0) { if (night && a.kind !== 'cat') { a.mode = 0; a.t = 4 + r.next() * 6; a.nod = 0; } else { const q = r.next(); if (!a.still && q < (a.kind === 'dog' ? 0.55 : b ? 0.5 : 0.34)) { a.mode = 1; a.nap = false; a.t = r.range(1.5, 4.5); let x = a.hx + r.range(-1, 1) * a.roam, z = a.hz + r.range(-1, 1) * a.roam; const P = a.pond || a.pen; if (P) { x = P.wx(r.range(-0.8, 0.8) * P.hx, r.range(-0.8, 0.8) * P.hz); z = 0; const u = r.range(-0.8, 0.8) * P.hx, v = r.range(-0.8, 0.8) * P.hz; x = P.wx(u, v); z = P.wz(u, v); } this.goal(a, x, z); } else { a.mode = 0; a.t = r.range(1.5, 5); a.nod = q > 0.62 || b ? 1 : 0; a.nap = !a.nod && r.chance(a.kind === 'dog' || a.kind === 'cat' ? 0.4 : 0.22); a.perch = !a.nap && r.chance(0.7); if (a.nap) a.t += r.range(6, 22); else if (a.perch && SPEC[a.kind]?.sit) a.t += r.range(2, 9); if (r.chance(b ? 0.05 : 0.07) && d < 22) this.sound?.(a.cock && r.chance(0.5) ? 'crow' : a.kind, a.x, a.y, a.z); } } }
  }
  /** Караван идёт цепочкой по кругу; встаёт на ночь и если кто-то стоит на пути. */
  trek(T, dt, px, pz, night) {
    const L = T.p.len, M = T.list.length ? T.list : (T.list = this.list.filter((a) => a.trek === T)); let stop = night; for (const a of M) { const u = px - a.x, w = pz - a.z, s = Math.sin(a.yaw), k = Math.cos(a.yaw), f = u * s + w * k; if (f > 0 && f < 3.1 && Math.abs(u * k - w * s) < 1.25) stop = true; } T.v = damp(T.v, stop ? 0 : 1.12, 2.2, dt); T.s = (T.s + T.v * dt) % L;
    for (const a of M) { const q = T.p.at((T.s - a.off + L) % L); a.x = q.x; a.z = q.z; a.yaw += angDiff(Math.atan2(q.dx, q.dz), a.yaw) * Math.min(1, dt * 2.5); a.y = this.city.plan.gy(a.x, a.z); a.v = T.v; a.mode = T.v > 0.1 ? 1 : 0; a.rest = false; a.ph += T.v * dt / SPEC.camel.step * TAU; }
  }
  goal(a, x, z) { if (a.pen && !a.pond) { const P = a.pen, u = clamp(P.lx(x, z), -P.hx * 0.86, P.hx * 0.86), v = clamp(P.lz(x, z), -P.hz * 0.86, P.hz * 0.86); x = P.wx(u, v); z = P.wz(u, v); } a.gx = x; a.gz = z; }
  move(a, dt) {
    if (a.fly) { a.fly += dt / 2.6; const t = Math.min(1, a.fly); if (t >= 1) { a.fly = 0; a.x = a.tx; a.z = a.tz; a.y = this.city.plan.gy(a.x, a.z); a.lift = 0; a.t = 1; a.mode = 0; return; } const e = smooth(0, 1, t); a.x = lerp(a.fx, a.tx, e); a.z = lerp(a.fz, a.tz, e); a.lift = Math.sin(Math.min(1, t * 1.15) * Math.PI) * a.top * (t < 0.87 ? 1 : 0) + 0; if (t >= 0.87) a.lift = 0; a.y = this.city.plan.gy(a.x, a.z); a.yaw += angDiff(Math.atan2(a.tx - a.fx, a.tz - a.fz), a.yaw) * Math.min(1, dt * 8); return; }
    if (a.lie > 0.25 && a.mode) { a.lie = Math.max(0, a.lie - dt * 0.9); return; } if (a.up > 0.3 && a.mode) return; const S = SPEC[a.kind] || { v: a.kind === 'duck' ? 0.35 : a.kind === 'pigeon' ? 0.45 : 0.6, step: a.kind === 'pigeon' ? 0.12 : 0.24 }; let v = 0;
    if (a.mode) { const dx = a.gx - a.x, dz = a.gz - a.z, d = Math.hypot(dx, dz); if (d < 0.12) { a.mode = 0; a.t = Math.min(a.t, 0.6); } else { const w = angDiff(Math.atan2(dx, dz), a.yaw); a.yaw += clamp(w, -dt * 4, dt * 4); v = S.v * (a.mode === 2 ? 2.1 : 1) * Math.max(0, Math.cos(w)); const X = a.x + Math.sin(a.yaw) * v * dt, Z = a.z + Math.cos(a.yaw) * v * dt; if (!a.pen && !a.pond && this.blocked(X, Z, S.r || 0.12)) { a.mode = 0; a.t = 0.5; v = 0; } else { a.x = X; a.z = Z; } this.apart(a, S.r || 0.12); if (!a.pond && !a.fixY) a.y = this.city.plan.gy(a.x, a.z); } } a.v = damp(a.v, v, 8, dt); a.ph += a.v * dt / S.step * TAU;
  }
  /** Не проходить друг сквозь друга: идущий обходит соседа. */
  apart(a, r) { for (const o of this.list) { if (o === a || o.fly) continue; const dx = a.x - o.x, dz = a.z - o.z, R = (r + (SPEC[o.kind]?.r || 0.12)) * 0.95; if (Math.abs(dx) > R || Math.abs(dz) > R) continue; const d = Math.hypot(dx, dz); if (d >= R) continue; const k = d > 0.01 ? (R - d) / d : 0; a.x += dx * k + dz * k * 0.4; a.z += dz * k - dx * k * 0.4; if (a.pen) { const P = a.pen, u = clamp(P.lx(a.x, a.z), -P.hx, P.hx), v = clamp(P.lz(a.x, a.z), -P.hz, P.hz); a.x = P.wx(u, v); a.z = P.wz(u, v); } } }
  blocked(x, z, r) { let bad = false; const y = this.city.plan.gy(x, z); this.city.near(x, z, r, (c) => { if (bad || c.off || c.y1 < y + 0.12 || c.y0 > y + 1) return; if ((c.t === 2 ? Math.hypot(c.x - x, c.z - z) - c.r : c.rect.dist(x, z)) < r) bad = true; }); return bad; }

  update(cam, dt, time, P, night) {
    const c = this.city, x = cam.position.x - c.ox, z = cam.position.z - c.oz, pv = P ? Math.hypot(P.body.vx, P.body.vz) : 0; this.beast.begin(); this.bird.begin(); this.shown = [];
    for (const T of c.treks || []) this.trek(T, dt, x, z, night);
    for (const a of this.list) {
      const d = Math.hypot(a.x - x, a.z - z), far = a.trek ? 2.6 : 1; if (d > this.R * far + 25) continue; if (!a.trek) { this.think(a, dt, x, z, pv, night); this.move(a, dt); } if (d > this.R * far || (a.kind === 'pigeon' && night)) continue; if (BIRD[a.kind] && d > this.R * 0.62) continue; const lod = d > 13 ? 1 : 0; if (BIRD[a.kind]) this.poseBird(a, time, lod, dt); else this.poseBeast(a, time, lod, dt, d, x, z); this.shown.push(a);
    }
    this.beast.end(); this.bird.end();
  }
  root(a, y) { const m = mats[0]; M.copy(m, ID); M.move(m, a.x + this.city.ox, y, a.z + this.city.oz); M.ry(m, a.yaw); M.scale(m, a.s); return m; }
  inside(a) { return 0; }
  poseBeast(a, t, lod, dt, d, px, pz) {
    const S = SPEC[a.kind], T = PAL[a.kind], c = a.coat % T.length, m = 1 << PARTS[a.kind] | (EXTRA[a.kind]?.[c] || 0) | (a.saddle ? 1 << (a.kind === 'camel' ? PARTS.pack : PARTS.tack) : 0) | (a.load ? 1 << PARTS.load : 0) | (a.kind === 'dog' && a.k % 1 < 0.7 ? 1 << PARTS.collar : 0), o = this.beast.add(lod, m, 0, 0, T[c]); if (o < 0) return;
    const go = smooth(0.02, 0.3, a.v / S.v), run = a.kind === 'dog' || a.v > S.v * 1.5 ? 0 : S.gait, Q = S.sit; a.neck = damp(a.neck, a.mode === 0 && a.nod && (!a.still || a.graze) && a.lie < 0.3 ? 1 : 0, 2.2, dt); a.up = a.sits ? 1 : damp(a.up || 0, Q && a.perch && a.mode === 0 && !a.rest && a.lie < 0.2 ? 1 : 0, 3, dt); a.lie = damp(a.lie, a.rest && a.up < 0.2 ? 1 : 0, 1.8, dt); const lie = smooth(0.02, 0.98, a.lie), sit = Q ? smooth(0.02, 0.98, a.up) : 0, low = S.lie * lie + (Q ? Q.y * sit : 0);
    // голова следит за подошедшим
    const look = d < 4.5 ? clamp(angDiff(Math.atan2(px - a.x, pz - a.z), a.yaw), -0.9, 0.9) : 0; a.look = damp(a.look || 0, look * (1 - a.neck), 4, dt); this.root(a, a.y); const br = Math.sin(t * 1.6 + a.k) * 0.01, wag = a.kind === 'dog' ? Math.sin(t * (d < 5 ? 14 : 3) + a.k) * (d < 5 ? 0.55 : 0.2) : Math.sin(t * 1.3 + a.k) * 0.18 + Math.max(0, Math.sin(t * 0.6 + a.k)) * Math.sin(t * 7) * 0.2, G = GAIT[run], duty = run ? 0.62 : 0.52, soft = a.kind === 'dog' || a.kind === 'cat';
    for (let b = 0; b < QN; b++) {
      const p = S.piv[b], m = mats[b]; if (b) M.copy(m, mats[QPAR[b]]); M.move(m, p[0], p[1], p[2]);
      if (b === 0) { M.move(m, 0, Math.abs(Math.sin(a.ph * (run ? 2 : 1))) * 0.018 * go * p[1] + br * p[1] * (1 - sit * 0.7) - low, 0); if (sit) M.rx(m, -Q.p * sit); if (lie) { M.rz(m, lie * (a.k % 2 < 1 ? 0.05 : -0.05)); if (soft) M.rx(m, lie * -0.1); } }
      else if (b === 1) { M.ry(m, a.look * 0.5); M.rx(m, S.graze * a.neck + (sit ? Q.neck * sit : 0) + lie * (soft ? 0.45 : 0.2) + Math.sin(a.ph * 2) * 0.035 * go); }
      else if (b === 2) { M.ry(m, a.look * 0.5); M.rx(m, (a.kind === 'horse' || a.kind === 'cow' ? -0.12 : a.kind === 'camel' ? -0.5 : a.kind === 'deer' ? -0.95 : 0.3) * a.neck + (sit ? Q.head * sit : 0) + Math.sin(t * (a.neck > 0.5 ? 5 : 0.7) + a.k) * 0.05); }
      else if (b === 11) {
        // сидя: хвост ложится на землю и огибает лапы
        if (sit) { const e = a.k % 2 < 1 ? 1 : -1; M.rx(m, Q.p * sit); M.ry(m, -e * 1.3 * sit); M.rx(m, -0.17 * sit); M.rz(m, -e * Math.PI / 2 * sit); }
        M.ry(m, wag * (1 - lie * 0.7) * (1 - sit * 0.8)); if (a.kind === 'cat') M.rx(m, (Math.sin(t * 0.9 + a.k) * 0.2 * (1 - lie) - lie * 0.75) * (1 - sit)); else if (a.kind === 'dog') M.rx(m, lie * -1.6); }
      else {
        const foot = b > 11, i = foot ? b - 12 : (b - 3) >> 1, knee = (b - 3) & 1, front = i < 2; let ph = a.ph / TAU + G[i]; ph -= Math.floor(ph);
        const swing = ph > duty, k = swing ? (ph - duty) / (1 - duty) : ph / duty, x = swing ? smooth(0, 1, k) * 2 - 1 : 1 - 2 * k, amp = Math.min(0.55, S.step * duty * 0.5 / S.piv[3][1]);
        // стопа: на земле держится ровно, в шаге подгибается; лёжа лапы вытянуты ладонью вниз
        if (foot) M.rx(m, lerp((x * amp * 0.85 + (swing ? Math.sin(Math.PI * k) * (soft ? 0.7 : 1.05) : 0)) * go, soft ? 1.57 : 0.45, lie) + (sit && !front ? Q.foot * sit : 0));
        else {
          const walk = knee ? (swing ? Math.sin(Math.PI * Math.min(1, k * 1.15)) * (front ? 1.0 : 0.8) : 0) * go : -x * amp * go, down = soft ? S.down[(front ? 0 : 2) + knee] : S.fold ? S.fold[(front ? 0 : 2) + knee] : front ? (knee ? 2.39 : -0.82) : knee ? -0.62 : -0.95;
          M.rx(m, lerp(lerp(walk, down, lie), sit ? (front ? (knee ? 0 : Q.p) : knee ? Q.hock : Q.hip) : 0, sit));
          if (lie && !knee) M.rz(m, lie * (i % 2 ? -0.12 : 0.12));
        }
      }
      M.move(m, -p[0], -p[1], -p[2]); this.beast.set(o, b, m);
    }
    a.top = (S.piv[2][1] - S.lie * lie) * a.s;
  }
  poseBird(a, t, lod, dt) {
    const V = BPIV[a.kind], pal = PAL[a.kind][a.coat % PAL[a.kind].length], o = this.bird.add(lod, 1 << PARTS[a.kind] | (a.cock ? 1 << PARTS.cock : 0) | (a.kind === 'pigeon' ? 1 << (a.fly ? PARTS.spread : PARTS.folded) : 0), 0, 0, pal); if (o < 0) return; const g = clamp(a.v / 0.4, 0, 1.4), swim = a.pond ? 1 : 0, f = a.fly ? 1 : 0, nod = a.mode === 0 && a.nod ? smooth(0.2, 0.9, Math.sin(t * 2.1 + a.k)) : 0; const m0 = this.root(a, a.y + (a.lift || 0) + (swim ? Math.sin(t * 1.8 + a.k) * 0.008 - 0.035 : 0));
    for (let b = 0; b < 6; b++) { const p = V[b], m = mats[b]; if (b) M.copy(m, mats[0]); M.move(m, p[0], p[1], p[2]); if (b === 0) M.rx(m, nod * (a.kind === 'duck' ? 0.1 : 0.42) - f * 0.25); else if (b === 1) { M.rx(m, nod * (a.kind === 'duck' ? 0.7 : 1.15) + Math.sin(a.ph * 2) * 0.12 * g); M.ry(m, Math.sin(Math.floor(t * 0.8 + a.k) * 2.4) * 0.5 * (1 - nod) * (1 - f)); } else if (b < 4) M.rx(m, f ? 1.2 : (b === 2 ? 1 : -1) * Math.sin(a.ph) * 0.55 * g); else { const s = b === 4 ? 1 : -1; if (a.kind === 'pigeon') { if (f) M.rz(m, s * Math.sin(t * 34 + a.k) * 1.05); } else if (a.mode === 2) M.rz(m, s * Math.abs(Math.sin(t * 26)) * 0.9); } M.move(m, -p[0], -p[1], -p[2]); this.bird.set(o, b, m); }
    a.top = V[1][1] * a.s;
  }
}
