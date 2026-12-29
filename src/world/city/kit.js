import { Geom, EM, mixc, rgb, tint } from '../../engine/geom.js';
import { Rect } from '../../core/math.js';

// Строительный набор: стена с проёмами, окна, крыши, лестницы, полы. Одно описание здания
// даёт сразу всё: фасад, внутреннюю отделку, столкновения и свет из окон.

/** Приёмники геометрии квартала. */
export class Sinks {
  constructor(o = {}) {
    this.base = o.base ?? new Geom(8192);   // видно всегда
    this.far = o.far ?? new Geom(512);      // заглушки окон и дверей издали
    this.near = o.near ?? new Geom(8192);   // мелкие детали рядом
    this.fine = o.fine ?? this.near.fine ?? new Geom(8192);   // самое мелкое: боковины рам и балок, утварь — только вблизи, без тени
    this.near.fine = this.fine; this.base.near = this.near; this.base.far = this.far;
    this.glass = o.glass ?? new Geom(1024);
    this.cloth = o.cloth ?? new Geom(256);
    this.flat = o.flat ?? new Geom(256);     // без тени: витражи, вывески вровень со стеной
  }
}

/** Собиратель столкновений: повёрнутые призмы и цилиндры в местных координатах города. */
export class Solids {
  constructor() { this.list = []; }
  /** Призма: rect — основание, y0..y1 — высота. */
  box(rect, y0, y1, o) { const c = { t: 0, rect, y0, y1, ...o }; this.list.push(c); return c; }
  /** Наклонная плоскость: высота от ya (z = −hz) до yb (z = +hz) в осях rect. */
  ramp(rect, ya, yb, o) { const c = { t: 1, rect, y0: Math.min(ya, yb) - 0.6, y1: Math.max(ya, yb), ya, yb, ...o }; this.list.push(c); return c; }
  cyl(x, z, r, y0, y1, o) { const c = { t: 2, x, z, r, y0, y1, ...o }; this.list.push(c); return c; }
}

export class Kit {
  /** rect — оси здания, y — уровень пола; out — наружные приёмники, inn — внутренняя сетка, col — столкновения. */
  constructor({ rect, y, out = null, inn = null, col = null, rng, lights = null, acts = null }) {
    this.rect = rect; this.y = y; this.out = out; this.inn = inn; this.col = col; this.rng = rng; this.lights = lights; this.acts = acts;
    for (const g of this.sinks()) { g.push().home(); g.move(rect.x, y, rect.z); g.rotY(rect.r); } // rect — всегда в осях города, даже если набор вложен в другой
  }
  sinks() { const o = this.out; return [...(o ? [o.base, o.far, o.near, o.fine, o.glass, o.cloth, o.flat] : []), ...(this.inn ? [this.inn] : [])]; }
  done() { for (const g of this.sinks()) g.pop(); }
  /** Прямоугольник в осях здания → в осях города. */
  sub(x, z, hx, hz, r = 0) { const R = this.rect; return new Rect(R.wx(x, z), R.wz(x, z), hx, hz, R.r + r); }
  solid(x0, z0, x1, z1, y0, y1, o) { if (this.col) this.col.box(this.sub((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2), this.y + y0, this.y + y1, o); }
  solidR(x, z, hx, hz, r, y0, y1, o) { if (this.col) this.col.box(this.sub(x, z, hx, hz, r), this.y + y0, this.y + y1, o); }
  solidC(x, z, r, y0, y1, o) { if (this.col) this.col.cyl(this.rect.wx(x, z), this.rect.wz(x, z), r, this.y + y0, this.y + y1, o); }
  light(x, y, z, o) {
    if (!this.lights) return; const R = this.rect, l = { x: R.wx(x, z), y: this.y + y, z: R.wz(x, z), ...o };
    if (o.nx !== undefined) { l.nx = o.nx * R.c + o.nz * R.s; l.nz = -o.nx * R.s + o.nz * R.c; }
    this.lights.push(l);
  }
  /** Рабочее место жителя: роль и дело. Слушает только тот, кто расселяет людей (tools/bake/folkwild.mjs). */
  job(x, y, z, role, act, ry = 0, o) { this.acts?.folk?.push({ x: this.rect.wx(x, z), y: this.y + y, z: this.rect.wz(x, z), yaw: this.rect.r + ry, role, act, ...o }); }
  act(x, y, z, o) { if (this.acts) { const a = { x: this.rect.wx(x, z), y: this.y + y, z: this.rect.wz(x, z), yaw: this.rect.r + (o.ry || 0), ...o }; this.acts.push(a); return a; } return null; }

  /**
   * Стена от a до b (внешняя сторона справа по ходу: нормаль = (−dz, dx)).
   * holes: { u, v, w, h, kind: 'win'|'door'|'arch'|'open', arch } — u,v: левый нижний угол в метрах.
   * out/inn — функции выбора материала g => g.mat(...); t — толщина.
   */
  wall(a, b, y0, y1, o) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.02) return;
    const ux = dx / L, uz = dz / L, nx = -uz, nz = ux, t = o.t ?? 0.24, holes = (o.holes || []).filter((h) => h.w > 0);
    const P = (u, v, d) => [a[0] + ux * u + nx * d, v, a[1] + uz * u + nz * d];
    const rects = splitWall(L, y0, y1, holes);
    if (this.out && o.out) {
      const g = o.sink ? this.out[o.sink] : this.out.base; o.out(g);
      for (const [u0, v0, u1, v1] of rects) g.quad(P(u0, v0, 0), P(u1, v0, 0), P(u1, v1, 0), P(u0, v1, 0));
      for (const h of holes) if (h.arch) archFill(g, P, h, 0, false);
      // откосы проёмов
      for (const h of holes) { if (h.inner) continue; const n = h.kind === 'win' ? this.out.near : this.out.base; (o.reveal || o.out)(n); n.ao(t > 0.45 ? 0.5 : 0.78); reveals(n, P, h, h.arch ? -t : -t - 0.012, y0); } // чуть глубже стены: на стыке с комнатой нет просвета
    }
    if (this.inn && o.inn) {
      const g = this.inn; o.inn(g);
      const ext0 = o.trim0 ?? 0, ext1 = o.trim1 ?? 0;
      for (const [u0, v0, u1, v1] of rects) {
        let A = Math.max(u0, ext0), B = Math.min(u1, L - ext1); if (B - A < 0.005) continue; const e = 0.012, top = v1 > y1 - 1e-4, low = v0 < y0 + 1e-4; if (A < ext0 + 1e-4) A -= e; if (B > L - ext1 - 1e-4) B += e; // стены чуть заходят за пол, потолок и друг за друга: без волосяных щелей
        const lo = (v) => (v - y0 < 0.05 ? 0.66 : y1 - v < 0.05 ? 0.78 : 1);
        // вертикальная развёртка в три полосы — мягкая тень у пола и потолка
        const cuts = [v0, ...[y0 + 0.45, y1 - 0.4].filter((v) => v > v0 + 0.05 && v < v1 - 0.05), v1];
        for (let i = 1; i < cuts.length; i++) { const a = cuts[i - 1] - (i === 1 && low ? e : 0), b = cuts[i] + (i === cuts.length - 1 && top ? e : 0); g.quad(P(B, a, -t), P(A, a, -t), P(A, b, -t), P(B, b, -t), lo(cuts[i - 1]), lo(cuts[i - 1]), lo(cuts[i]), lo(cuts[i])); }
      }
      for (const h of holes) if (h.arch) archFill(g, P, h, -t, true);
      for (const h of holes) if (h.inner) { o.inn(g); g.ao(0.86); reveals(g, P, h, -t, y0); g.ao(1); } // проём между двумя залами освещён изнутри
      // край проёма между комнатой и полотном двери или стеклом освещён комнатой, а не улицей
      if (!o.both) for (const h of holes) {
        const dr = h.kind === 'door', k = t - (dr ? (h.leaf ?? 0.13) + 0.036 : o.glass ?? 0.15), e = 0.003; if (h.inner || (!dr && h.kind !== 'win') || k < 0.01) continue;
        (dr && o.jamb || o.inn)(g); g.ao(0.8); const S = (u, v, d) => P(u, v, d ? -t - 0.016 : k - t), f = dr ? 0 : e, r = h.w / 2, q = r / (r - e), c = h.u + r, am = h.arch === 'point' ? 1.35 : 1, vs = h.v + h.h - r * am, v1 = h.v + h.h - e - (r - e) * am;
        // у арки нет наличника: край со стороны комнаты точно совпадает с вырезом стены
        const A = (u, v, d) => (d ? P(c + (u - c) * q, v > v1 - 1e-6 ? vs + (v - v1) * q : h.v, -t) : P(u, v, k - t)); reveals(g, h.arch ? A : S, { ...h, u: h.u + e, w: h.w - 2 * e, v: h.v + f, h: h.h - e - f }, 1, y0);
        if (dr) { const a = h.u + e, b = h.u + h.w - e, q = h.v + 0.017; g.quad(S(b, q, 1), S(a, q, 1), S(a, q, 0), S(b, q, 0)); g.quad(S(b, h.v - 0.01, 1), S(a, h.v - 0.01, 1), S(a, q, 1), S(b, q, 1)); } g.ao(1);
      }
      if (o.both) { // перегородка: вторая сторона
        for (const [u0, v0, u1, v1] of rects) g.quad(P(u0, v0, 0), P(u1, v0, 0), P(u1, v1, 0), P(u0, v1, 0), v0 - y0 < 0.05 ? 0.7 : 1, v0 - y0 < 0.05 ? 0.7 : 1, 0.85, 0.85);
        g.ao(0.8); for (const h of holes) reveals(g, P, h, -t, y0);
      }
    }
    if (this.col && o.solid !== false && (!this.inn || o.both || o.force)) {
      const seg = (u0, u1, v0, v1) => { if (u1 - u0 < 0.02 || v1 - v0 < 0.02) return; const m = (u0 + u1) / 2, q = P(m, 0, -t / 2); this.col.box(this.sub(q[0], q[2], (u1 - u0) / 2, t / 2, Math.atan2(-uz, ux)), this.y + v0, this.y + v1, o.tag ? { tag: o.tag } : undefined); };
      for (const [a, c, b, d] of splitWall(L, y0, y1, holes.filter((h) => h.kind === 'door' || h.kind === 'open'))) seg(a, b, c, d); // двери могут стоять одна над другой
    }
    return { P, L, ux, uz, nx, nz, ry: Math.atan2(-uz, ux) };
  }

  /** Окно в проёме стены: рама, стекло, подоконник, ставни, цветы, свет на улицу. */
  window(W, h, o = {}) {
    const { P } = W, u0 = h.u, u1 = h.u + h.w, v0 = h.v, v1 = h.v + h.h, rnd = this.rng.int(0, 255), frame = o.frame || '#5b4230', aV = h.arch ? v1 - h.w / 2 : v1;
    if (this.out) {
      const { near, glass, far, base } = this.out;
      // стекло
      const pts = h.arch ? archPts(h).map(([u, v]) => P(u, v, -0.11)) : [P(u0, v0, -0.11), P(u1, v0, -0.11), P(u1, v1, -0.11), P(u0, v1, -0.11)];
      glass.mat('plain', '#ffffff', { rnd }); glass.poly(pts);
      far.mat('plain', '#2a3038', { em: EM.window, rnd, gloss: 0.35 }); far.poly(h.arch ? archPts(h).map(([u, v]) => P(u, v, -0.06)) : [P(u0, v0, -0.06), P(u1, v0, -0.06), P(u1, v1, -0.06), P(u0, v1, -0.06)]);
      // рама и переплёт
      near.mat('beam', frame); const f = 0.065, fine = near.fine || near, bar = (a0, b0, a1, b1, d0 = -0.15, d1 = -0.05) => { near.poly([P(a0, b0, d1), P(a1, b0, d1), P(a1, b1, d1), P(a0, b1, d1)]); sidesOn(fine, P, a0, b0, a1, b1, d0, d1); }; fine.mat('beam', frame);
      bar(u0, v0, u0 + f, aV); bar(u1 - f, v0, u1, aV); bar(u0 + f, v0, u1 - f, v0 + f); if (!h.arch) bar(u0 + f, v1 - f, u1 - f, v1); else archRing(near, P, h, f, -0.15, -0.05, fine);
      const um = (u0 + u1) / 2; if (o.lattice) { const c = 5, e = Math.max(4, Math.round(h.h / 0.2)); for (let i = 1; i < c; i++) { const u = lerp0(u0, u1, i / c); bar(u - 0.013, v0 + f, u + 0.013, h.arch ? v1 - 0.06 - Math.abs(u - um) * 0.9 : v1 - f, -0.12, -0.06); } for (let i = 1; i < e; i++) { const v = lerp0(v0, aV, i / e); bar(u0 + f, v - 0.013, u1 - f, v + 0.013, -0.115, -0.065); } } else if (h.w > 0.62) bar(um - 0.022, v0 + f, um + 0.022, h.arch ? v1 - 0.05 : v1 - f, -0.15, -0.07);
      if (h.h > 0.95 && !o.lattice) { const vm = v0 + (aV - v0) * 0.6; bar(u0 + f, vm - 0.022, u1 - f, vm + 0.022, -0.15, -0.07); }
      if (o.sill !== false) { (o.sillMat || ((g) => g.mat('ashlar', '#b9b0a0')))(near); near.poly([P(u0 - 0.07, v0, 0.09), P(u1 + 0.07, v0, 0.09), P(u1 + 0.07, v0, 0), P(u0 - 0.07, v0, 0)]); facing(near, fine, P, u0 - 0.07, v0 - 0.07, u1 + 0.07, v0, 0, 0.09, 'Y'); fine.mat('beam', frame); }
      if (o.shutters) {
        const s = o.shutters, w = h.w / 2 + 0.01;
        for (const k of [0, 1]) {
          const x0 = k ? u1 + 0.02 : u0 - w - 0.02, x1 = x0 + w;
          base.mat('planks', s, { rot: 1, u: rnd * 0.01 }); base.quad(P(x0, v0 - 0.02, 0.05), P(x1, v0 - 0.02, 0.05), P(x1, v1 + 0.02, 0.05), P(x0, v1 + 0.02, 0.05)); fine.mat('planks', tint(s, 0.85), { rot: 1 }); sidesOn(fine, P, x0, v0 - 0.02, x1, v1 + 0.02, 0.0, 0.05);
          fine.mat('beam', tint(s, 0.72)); boxOn(fine, P, x0 + 0.03, v0 + h.h * 0.14, x1 - 0.03, v0 + h.h * 0.14 + 0.07, 0.05, 0.068, 'z'); boxOn(fine, P, x0 + 0.03, v0 + h.h * 0.78, x1 - 0.03, v0 + h.h * 0.78 + 0.07, 0.05, 0.068, 'z');
        }
      }
      if (o.box) { // ящик с цветами
        const r = this.rng; near.mat('planks', '#6d4c30'); boxOn(near, P, u0 - 0.02, v0 - 0.19, u1 + 0.02, v0 - 0.02, 0.1, 0.3);
        near.mat('leaf', '#4f7a30'); const n = Math.max(3, Math.round(h.w / 0.2));
        for (let i = 0; i < n; i++) { const q = P(u0 + (i + 0.5) / n * h.w, v0 + r.range(-0.02, 0.07), 0.2 + r.range(-0.04, 0.05)); near.mat('leaf', i % 2 ? '#4f7a30' : '#628c3a'); near.octa(q[0], q[1], q[2], 0.14, 0.11); near.mat('plain', r.pick(o.box)); near.dry = 21; const c = P(u0 + (i + 0.5) / n * h.w + r.range(-0.05, 0.05), v0 + r.range(0.03, 0.13), 0.26); near.octa(c[0], c[1], c[2], 0.058); near.dry = 0; fine.mat('plain', r.pick(o.box)); fine.dry = 23; fine.octa(c[0] + r.range(-0.09, 0.09), c[1] + r.range(-0.07, 0.03), c[2] + 0.02, 0.045); fine.dry = 0; }
      }
      const q = P((u0 + u1) / 2, (v0 + v1) / 2, 0.4); this.light(q[0], q[1], q[2], { win: true, nx: W.nx, nz: W.nz, k: Math.min(1.3, h.w * h.h), rnd });
    }
    if (this.inn && o.inSill !== false) {
      const g = this.inn, t = o.t ?? 0.24, c = o.inFrame || '#7a5a3c', D = -0.15, f = 0.065, um = (u0 + u1) / 2, q = (a, b, e, d) => g.quad(P(e, b, D), P(a, b, D), P(a, d, D), P(e, d, D));
      g.mat('beam', c); q(u0, v0, u0 + f, aV); q(u1 - f, v0, u1, aV); q(u0 + f, v0, u1 - f, v0 + f); if (!h.arch) q(u0 + f, v1 - f, u1 - f, v1); if (h.w > 0.62) q(um - 0.022, v0 + f, um + 0.022, h.arch ? v1 - 0.05 : v1 - f); if (h.arch) archRing(g, (u, v, d) => P(u1 + u0 - u, v, -d), h, f, 0, -D, null); if (h.h > 0.95) { const vm = v0 + (aV - v0) * 0.6; q(u0 + f, vm - 0.022, u1 - f, vm + 0.022); }
      g.mat('planks', c); boxOn(g, (u, v, d) => P(u1 + u0 - u, v, -t - d), u0 - 0.05, v0 - 0.05, u1 + 0.05, v0 + 0.008, -0.02, 0.09);
      // наличник
      if (o.casing !== false) { g.mat('beam', tint(c, 0.9)); const R = (u, v, d) => P(u1 + u0 - u, v, -t - d); const e = 0.008; boxOn(g, R, u0 - 0.09, v0, u0 + e, v1 + 0.09, 0, 0.03); boxOn(g, R, u1 - e, v0, u1 + 0.09, v1 + 0.09, 0, 0.03); boxOn(g, R, u0 + e, v1 - e, u1 - e, v1 + 0.09, 0, 0.03); }
    }
  }

  /** Двускатная крыша над прямоугольником [x0..x1]×[z0..z1]; axis 'x' — конёк вдоль X. */
  gable(x0, x1, z0, z1, yE, pitch, o) {
    if (!this.out) return this.ridgeY(x0, x1, z0, z1, yE, pitch, o.axis);
    const g = this.out.base, n = this.out.near, ov = o.over ?? 0.42, end = o.end ?? 0.34, ax = o.axis === 'x';
    const S = ax ? (s, y, l) => [l, y, s] : (s, y, l) => [s, y, l];            // s — поперёк, l — вдоль конька
    const c = ax ? (z0 + z1) / 2 : (x0 + x1) / 2, half = ax ? (z1 - z0) / 2 : (x1 - x0) / 2, l0 = (ax ? x0 : z0) - end, l1 = (ax ? x1 : z1) + end;
    const yR = yE + half * pitch, T = o.thick ?? (o.layer === 'thatch' ? 0.34 : 0.13), segs = o.segs ?? Math.max(2, Math.round((l1 - l0) / 2.6)), sagK = o.sag ?? 0.1;
    const sag = (t) => -sagK * Math.sin(Math.PI * t) * (o.layer === 'thatch' ? 1.4 : 1);
    const nv = Math.hypot(1, pitch), up = T * nv;                                // вертикальная толщина
    for (const k of [-1, 1]) {
      const eS = c + k * (half + ov), eY = yE - ov * pitch;
      for (let i = 0; i < segs; i++) {
        const a = i / segs, b = (i + 1) / segs, A = l0 + (l1 - l0) * a, B = l0 + (l1 - l0) * b, sa = sag(a), sb = sag(b);
        const flip = (k > 0) !== ax;
        const q = (p1, p2, p3, p4, ...ao) => (flip ? g.quad(p1, p2, p3, p4, ...ao) : g.quad(p2, p1, p4, p3, ao[1], ao[0], ao[3], ao[2]));
        // верх
        g.mat(o.layer, o.color, { rnd: 0 });
        q(S(eS, eY + up + sb * 0.4, B), S(eS, eY + up + sa * 0.4, A), S(c, yR + up + sa, A), S(c, yR + up + sb, B), 0.86, 0.86, 1, 1);
        // свес: торец и подшивка
        g.mat(o.layer === 'thatch' ? 'thatch' : 'beam', o.layer === 'thatch' ? tint(o.color, 0.72) : '#4a3828', { ao: 0.75 });
        q(S(eS, eY + sb * 0.4, B), S(eS, eY + sa * 0.4, A), S(eS, eY + up + sa * 0.4, A), S(eS, eY + up + sb * 0.4, B));
        g.mat('planks', '#5b4632', { ao: 0.5 });
        q(S(c, yR + sb, B), S(c, yR + sa, A), S(eS, eY + sa * 0.4, A), S(eS, eY + sb * 0.4, B));
      }
      // причелины по торцам
      for (const e of [0, 1]) {
        const l = e ? l1 : l0; g.mat(o.layer === 'thatch' ? 'thatch' : 'beam', o.layer === 'thatch' ? tint(o.color, 0.8) : o.verge || '#5b4230');
        const p = [S(eS, eY - 0.03, l), S(c, yR - 0.03, l), S(c, yR + up + 0.02, l), S(eS, eY + up + 0.02, l)];
        const f = ((e === 1) === (k > 0)) !== ax; g.poly(f ? p.slice().reverse() : p);
        if (o.layer !== 'thatch') { n.mat('beam', o.verge || '#5b4230'); const d = e ? 0.05 : -0.05; n.beam(S(eS, eY + up * 0.4, l + d), S(c, yR + up * 0.4, l + d), 0.07, up + 0.1, [0, 1, 0]); }
      }
    }
    // конёк
    g.mat(o.layer === 'thatch' ? 'thatch' : 'tile', o.layer === 'thatch' ? tint(o.color, 0.86) : tint(o.color, 0.82));
    for (let i = 0; i < segs; i++) { const a = i / segs, b = (i + 1) / segs, A = l0 + (l1 - l0) * a, B = l0 + (l1 - l0) * b; g.beam(S(c, yR + up + sag(a) - 0.02, A), S(c, yR + up + sag(b) - 0.02, B), o.layer === 'thatch' ? 0.5 : 0.26, o.layer === 'thatch' ? 0.2 : 0.13, [0, 1, 0], i === 0 || i === segs - 1); }
    return yR + up;
  }
  ridgeY(x0, x1, z0, z1, yE, pitch, axis) { return yE + (axis === 'x' ? (z1 - z0) : (x1 - x0)) / 2 * pitch; }

  /** Треугольный фронтон (часть стены под скатами). */
  pediment(axis, side, x0, x1, z0, z1, yE, pitch, matFn, holes) {
    if (!this.out) return;
    const g = this.out.base; matFn(g);
    const ax = axis === 'x', c = ax ? (z0 + z1) / 2 : (x0 + x1) / 2, half = ax ? (z1 - z0) / 2 : (x1 - x0) / 2, yR = yE + half * pitch;
    let p;
    if (!ax) { const z = side > 0 ? z1 : z0; p = side > 0 ? [[x0, yE, z], [x1, yE, z], [c, yR, z]] : [[x1, yE, z], [x0, yE, z], [c, yR, z]]; } else { const x = side > 0 ? x1 : x0; p = side > 0 ? [[x, yE, z1], [x, yE, z0], [x, yR, c]] : [[x, yE, z0], [x, yE, z1], [x, yR, c]]; }
    g.poly(p); void holes;
  }

  /** Пол с прямоугольным вырезом под лестницу; y — верх пола, t — толщина. */
  floor(x0, z0, x1, z1, y, t, matFn, hole, ceilFn) {
    const parts = hole ? [[x0, z0, x1, hole[1]], [x0, hole[3], x1, z1], [x0, hole[1], hole[0], hole[3]], [hole[2], hole[1], x1, hole[3]]] : [[x0, z0, x1, z1]];
    for (const [a, b, c, d] of parts) {
      if (c - a < 0.02 || d - b < 0.02) continue;
      if (this.inn) {
        const g = this.inn; matFn(g); g.quad([a, y, d], [c, y, d], [c, y, b], [a, y, b]);
        (ceilFn || matFn)(g); g.ao(0.72); g.quad([a, y - t, b], [c, y - t, b], [c, y - t, d], [a, y - t, d]);
      }
      this.solid(a, b, c, d, y - t, y, { floor: true });
    }
    if (hole && this.inn) { matFn(this.inn); this.inn.ao(0.8); const [a, b, c, d] = hole, g = this.inn; g.quad([a, y - t, b], [c, y - t, b], [c, y, b], [a, y, b]); g.quad([c, y - t, d], [a, y - t, d], [a, y, d], [c, y, d]); g.quad([a, y - t, d], [a, y - t, b], [a, y, b], [a, y, d]); g.quad([c, y - t, b], [c, y - t, d], [c, y, d], [c, y, b]); }
  }

  /** Лестница вдоль Z: ширина x0..x1, снизу (zA, yA) вверх (zB, yB). */
  stairs(x0, x1, zA, zB, yA, yB, o = {}) {
    const n = Math.round((yB - yA) / 0.2), dz = (zB - zA) / n, dy = (yB - yA) / n, g = this.inn;
    if (g) {
      const wd = o.color || '#8a6844';
      for (let i = 0; i < n; i++) {
        const z0 = zA + dz * i, z1 = z0 + dz, y = yA + dy * (i + 1);
        g.mat(o.layer || 'planks', wd); g.box(x0, y - 0.05, Math.min(z0, z1) - 0.02, x1, y, Math.max(z0, z1) + 0.02);
        g.mat(o.layer || 'planks', tint(wd, 0.62)); const zz = dz > 0 ? z0 + 0.02 : z0 - 0.02;
        g.quad2([x0, y - dy, zz], [x1, y - dy, zz], [x1, y - 0.05, zz], [x0, y - 0.05, zz]); // подступенок виден и снизу
      }
      g.mat('beam', tint(wd, 0.75));
      for (const x of [x0 + 0.025, x1 - 0.025]) g.beam([x, yA + 0.02, zA], [x, yB - 0.08, zB], 0.06, 0.24, [0, 1, 0]);
      if (o.rail) { const x = o.rail > 0 ? x1 - 0.03 : x0 + 0.03, d = Math.sign(dz) * 0.1; g.beam([x, yA + 0.98, zA + d], [x, yB + 0.95, zB - d], 0.06, 0.06); for (const t of [0.04, 0.5, 0.96]) { const z = zA + (zB - zA) * t, y = yA + (yB - yA) * t; g.beam([x, y, z], [x, y + 0.95, z], 0.06, 0.06, [0, 0, 1]); } }
    }
    if (this.col) {
      const R = this.sub((x0 + x1) / 2, (zA + zB) / 2, (x1 - x0) / 2, Math.abs(zB - zA) / 2);
      this.col.ramp(R, this.y + (zB > zA ? yA : yB), this.y + (zB > zA ? yB : yA), { th: 0.34 }); // th — толщина: под маршем можно пройти
    }
  }
}

// ---------- вспомогательное ----------
const lerp0 = (a, b, t) => a + (b - a) * t;
/** Прямоугольники стены без проёмов: [u0,v0,u1,v1]. */
export function splitWall(L, y0, y1, holes) {
  const us = [0, L]; for (const h of holes) us.push(Math.max(0, h.u), Math.min(L, h.u + h.w));
  us.sort((a, b) => a - b); const R = [];
  for (let i = 1; i < us.length; i++) {
    const a = us[i - 1], b = us[i]; if (b - a < 1e-3) continue;
    const m = (a + b) / 2, cut = holes.filter((h) => h.u < m && h.u + h.w > m).sort((p, q) => p.v - q.v);
    let v = y0; for (const h of cut) { if (h.v > v + 1e-3) R.push([a, v, b, h.v]); v = Math.max(v, h.v + h.h); }
    if (y1 > v + 1e-3) R.push([a, v, b, y1]);
  }
  // склеиваем соседние полосы одинаковой высоты
  for (let i = R.length - 1; i > 0; i--) for (let j = 0; j < i; j++) if (Math.abs(R[j][2] - R[i][0]) < 1e-4 && R[j][1] === R[i][1] && R[j][3] === R[i][3]) { R[j][2] = R[i][2]; R.splice(i, 1); break; }
  return R;
}
const ARC = 8;
/** Контур арочного проёма (против часовой, если смотреть снаружи). */
export function archPts(h) {
  const r = h.w / 2, c = h.u + r, vs = h.v + h.h - (h.arch === 'point' ? r * 1.35 : r), p = [[h.u, h.v], [h.u + h.w, h.v]];
  for (let i = 0; i <= ARC; i++) p.push(arcAt(h, c, r, vs, i / ARC));
  return p;
}
function arcAt(h, c, r, vs, t) {
  if (h.arch === 'point') { // стрельчатая
    const s = t < 0.5 ? 1 - t * 2 : t * 2 - 1, k = Math.sin(Math.acos(Math.min(1, s)) ) , y = k ** 0.86 * r * 1.35; return [c + (t < 0.5 ? 1 : -1) * r * s, vs + y];
  }
  const a = t * Math.PI; return [c + Math.cos(a) * r, vs + Math.sin(a) * r];
}
function archFill(g, P, h, d, inner) {
  const r = h.w / 2, c = h.u + r, vs = h.v + h.h - (h.arch === 'point' ? r * 1.35 : r), top = h.v + h.h, A = (t) => { const p = arcAt(h, c, r, vs, t); return P(p[0], p[1], d); };
  g.lod((G) => { G.like(g); for (let i = 0; i < ARC; i++) {
    const p = arcAt(h, c, r, vs, i / ARC), q = arcAt(h, c, r, vs, (i + 1) / ARC);
    const a = [P(q[0], q[1], d), P(p[0], p[1], d), P(p[0], top, d), P(q[0], top, d)];
    G.poly(inner ? a.reverse() : a);
  } }, (G) => { G.like(g); /* издали: по два треугольника в углах арки */ for (const [k, x] of [[0, h.u + h.w], [1, h.u]]) { const a = [P(x, top, d), A(0.5), A(k ? 0.76 : 0.24), A(k)]; G.poly((k === 1) !== !!inner ? a : a.reverse()); } });
}
function reveals(g, P, h, d, y0) {
  const u0 = h.u, u1 = h.u + h.w, v0 = h.v, v1 = h.v + h.h, r = h.w / 2, vs = h.arch ? v1 - (h.arch === 'point' ? r * 1.35 : r) : v1;
  g.quad(P(u0, v0, d), P(u0, vs, d), P(u0, vs, 0), P(u0, v0, 0)); g.quad(P(u1, vs, d), P(u1, v0, d), P(u1, v0, 0), P(u1, vs, 0));
  if (v0 > y0 + 0.02) g.quad(P(u1, v0, d), P(u0, v0, d), P(u0, v0, 0), P(u1, v0, 0));
  if (!h.arch) g.quad(P(u0, v1, d), P(u1, v1, d), P(u1, v1, 0), P(u0, v1, 0));
  else for (let i = 0; i < ARC; i++) { const c = u0 + r, p = arcAt(h, c, r, vs, i / ARC), q = arcAt(h, c, r, vs, (i + 1) / ARC); g.quad(P(q[0], q[1], d), P(p[0], p[1], d), P(p[0], p[1], 0), P(q[0], q[1], 0)); }
}
/** Брусок на плоскости стены: u0..u1, v0..v1, от глубины d0 до d1. skip 'z' — без задней грани. */
export function boxOn(g, P, u0, v0, u1, v1, d0, d1, skip = 'z') {
  const a = P(u0, v0, d1), b = P(u1, v0, d1), c = P(u1, v1, d1), d = P(u0, v1, d1), e = P(u0, v0, d0), f = P(u1, v0, d0), h = P(u1, v1, d0), i = P(u0, v1, d0);
  g.poly([a, b, c, d]); g.poly([b, f, h, c]); g.poly([e, a, d, i]); if (!skip.includes('Y')) g.poly([d, c, h, i]); if (!skip.includes('y')) g.poly([e, f, b, a]);
  if (!skip.includes('z')) g.poly([f, e, i, h]);
}
/** Планка на стене: лицо видно издали, боковины — только вблизи. */
export function facing(near, fine, P, u0, v0, u1, v1, d0, d1, skip) { near.poly([P(u0, v0, d1), P(u1, v0, d1), P(u1, v1, d1), P(u0, v1, d1)]); if (fine !== near) fine.like(near); sidesOn(fine, P, u0, v0, u1, v1, d0, d1, skip); }
/** Только боковины бруска: лицевая грань рисуется отдельно и видна издали. */
export function sidesOn(g, P, u0, v0, u1, v1, d0, d1, skip = '') {
  const a = P(u0, v0, d1), b = P(u1, v0, d1), c = P(u1, v1, d1), d = P(u0, v1, d1), e = P(u0, v0, d0), f = P(u1, v0, d0), h = P(u1, v1, d0), i = P(u0, v1, d0); g.poly([b, f, h, c]); g.poly([e, a, d, i]); if (!skip.includes('Y')) g.poly([d, c, h, i]); g.poly([e, f, b, a]);
}
function archRing(g, P, h, w, d0, d1, fine = g) {
  const r = h.w / 2, c = h.u + r, vs = h.v + h.h - (h.arch === 'point' ? r * 1.35 : r), k = (r - w) / r;
  const s = (p) => [c + (p[0] - c) * k, vs + (p[1] - vs) * k];
  for (let i = 0; i < ARC; i++) { const p = arcAt(h, c, r, vs, i / ARC), q = arcAt(h, c, r, vs, (i + 1) / ARC), a = s(p), b = s(q); g.poly([P(q[0], q[1], d1), P(b[0], b[1], d1), P(a[0], a[1], d1), P(p[0], p[1], d1)]); if (fine) fine.poly([P(b[0], b[1], d1), P(b[0], b[1], d0), P(a[0], a[1], d0), P(a[0], a[1], d1)]); }
}
export { EM, mixc, rgb, tint };
