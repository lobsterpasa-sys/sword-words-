import { lerp, TAU } from '../../../core/math.js';
import { boxOn, facing, mixc, tint } from '../../city/kit.js';
import { timberFrame, quoins } from '../../city/house.js';
import { barrel, woodpile, pot, crate, sack } from '../../city/props.js';
import { antlers } from '../../city/styles.js';
import { trunkR, stairAt } from './const.js';
import { PI, wood, plank, moss, shingle, gold, copper, flat, barkM, stone, face, bough, lantern, leafPts, rimLeaf, carvedLeaf, tuft, shrooms, logBench, GLOW, GOLD, PALE, LEAFC } from './wood.js';

// Наряд домов Листенхольма: резные наличники-листья, крылечки из корней, светляковые фонари у дверей,
// поленницы, грибы, пучки трав. У домиков на помостах — деревянное днище и подкосы к стволу.

const clear = (holes, u0, v0, u1, v1, m = 0.06) => !holes.some((q) => u0 < q.u + q.w + m && u1 > q.u - m && v0 < q.v + q.h + m && v1 > q.v - m);
/** Стрельчатая дуга окна или двери: точки (u, v) справа налево. */
const ogive = (w, h, n = 5) => { const R = []; for (let i = 0; i <= n; i++) { const t = i / n; R.push([w / 2 * Math.cos(t * PI / 2) ** 0.85, h * Math.sin(t * PI / 2)]); } return [...R, ...R.slice(0, -1).reverse().map(([a, b]) => [-a, b])]; };

export const TRIM = {
  ownSill: true, // подоконник рисуется здесь, общий не нужен
  window(K, h, R, q, k, s) {
    const { near } = K.out, fine = near.fine || near, P = R.P, u0 = q.u, u1 = q.u + q.w, v0 = q.v, v1 = q.v + q.h, c = tint(h.beam, 1.7), cx = (u0 + u1) / 2; if (q.shop) { wood(near, c); boxOn(near, P, u0 - 0.14, v1, u1 + 0.14, v1 + 0.16, -0.01, 0.07, 'z'); return; }
    wood(near, c); if (q.arch) { // наличник по стрельчатой дуге, наверху листок
      const aV = v1 - q.w / 2, e = 0.12, A = ogive(q.w, q.w / 2, 4), B = ogive(q.w + e * 2, q.w / 2 + e * 1.5, 4), d = 0.05; for (let i = 0; i < A.length - 1; i++) { near.quad(P(cx + A[i][0], aV + A[i][1], d), P(cx + B[i][0], aV + B[i][1], d), P(cx + B[i + 1][0], aV + B[i + 1][1], d), P(cx + A[i + 1][0], aV + A[i + 1][1], d)); fine.like(near); fine.quad(P(cx + B[i][0], aV + B[i][1], d), P(cx + B[i][0], aV + B[i][1], 0), P(cx + B[i + 1][0], aV + B[i + 1][1], 0), P(cx + B[i + 1][0], aV + B[i + 1][1], d)); }
      for (const [a, b] of [[u0 - e, u0], [u1, u1 + e]]) facing(near, fine, P, a, v0, b, aV, 0, d);
    } else { facing(near, fine, P, u0 - 0.12, v0, u0, v1, 0, 0.036); facing(near, fine, P, u1, v0, u1 + 0.12, v1, 0, 0.036); facing(near, fine, P, u0 - 0.2, v1, u1 + 0.2, v1 + 0.14, 0, 0.07); if (s !== 'b') { wood(fine, tint(h.beam, 2)); const p = [[-0.24, 0], [0.24, 0], [0.12, 0.13], [0, 0.24], [-0.12, 0.13]]; fine.poly(p.map(([a, b]) => P(cx + a, v1 + 0.13 + b * 0.9, 0.03))); } }
    boxOn(near, P, u0 - 0.17, v0 - 0.09, u1 + 0.17, v0 + 0.006, 0, 0.1, 'z');
  },

  wall(K, h, L, f, R, holes, s, r) {
    const { base, near, far } = K.out, kind = f.k ? h.high : h.low, P = R.P, W = R.L, free = s === 'f' || (s === 'b' ? L.backFree : L.sideFree[s === 'r' ? 1 : -1]), fine = near.fine || near, { y0, y1 } = f;
    if (kind === 'timber') timberFrame(base, near, R, holes, f, h.beam, r, s, h); else if (kind === 'stone') quoins(base, R, f, h, s); else if (kind === 'shake' || kind === 'plank' || kind === 'plaster') { // угловые столбы и пояс
      wood(base, h.beam, 1.2); for (const [a, b] of [[-0.03, 0.17], [W - 0.17, W + 0.03]]) boxOn(base, P, a, y0, b, y1, -0.02, 0.05, 'zyY'); if (free) { wood(near, h.beam, 1.35); boxOn(near, P, 0.17, y1 - 0.16, W - 0.17, y1, -0.01, 0.05, 'zxX'); if (f.k || h.perch) boxOn(near, P, 0.17, y0, W - 0.17, y0 + 0.13, -0.01, 0.05, 'zxXy'); }
    }
    if (!free) return; const top = f.k === L.floors.length - 1;
    // резной пояс из листьев под крышей у зажиточных
    if (top && h.rich > 0.5 && s === 'f') { const n = Math.round((W - 0.6) / 0.34); wood(fine, h.big ? GOLD : tint(h.beam, 2.1)); for (let i = 0; i < n; i++) { const u = 0.3 + (i + 0.5) * (W - 0.6) / n; fine.poly([[0, -0.2], [0.09, -0.08], [0, 0.0], [-0.09, -0.08]].map(([a, b]) => P(u + a, y1 - 0.19 + b, 0.055))); } }
    if (f.k === 0 && !h.perch && s !== 'f') { // мох у земли, грибы, поленница, лестница
      const y = 0.42; moss(near, 0.95); for (let i = 0; i < 3; i++) { const u = r.range(0.5, W - 0.5), w = r.range(0.3, 0.9); near.poly([P(u - w, -0.2, 0.066), P(u + w, -0.2, 0.066), P(u + w * 0.6, y * r.range(0.3, 0.8), 0.062), P(u - w * 0.2, y * r.range(0.6, 1.3), 0.062), P(u - w * 0.7, y * 0.4, 0.062)]); }
    }
    if (s !== 'f' && f.k === 0 && r.chance(h.perch ? 0.4 : 0.3)) { const u = W * r.range(0.3, 0.7); if (clear(holes, u - 0.5, 1.2, u + 0.5, 2.2, 0.1)) { near.push(); const o = P(u, 1.55, 0.03), e = P(u + 1, 1.55, 0.03); near.move(...o).rotY(Math.atan2(-(e[2] - o[2]), e[0] - o[0])); if (r.chance(0.5)) antlers(near, 0.9); else { wood(near, '#6b5138'); near.box(-0.5, 0.42, 0, 0.5, 0.48, 0.06, 'z'); for (let i = 0; i < 5; i++) { const x = -0.4 + i * 0.2; near.mat('leaf', r.pick(['#7a8a4a', '#8a7a4a', '#9a8a5a', '#8f6f86'])); near.cone(x, 0.06, 0.05, 0.02, 0.0001, 5); near.quad2([x - 0.03, 0.42, 0.05], [x + 0.03, 0.42, 0.05], [x + 0.1, 0.05, 0.07], [x - 0.1, 0.05, 0.07]); } } near.pop(); } }
    void far;
  },

  door(K, h, L, D, P, s, env) {
    const { base, near, far } = K.out, fine = near.fine || near, w = D.w, cx = w / 2, c = tint(h.beam, 1.55), r = K.rng; if (s < 0) { wood(near, c); boxOn(near, P, -0.2, D.h + 0.12, w + 0.2, D.h + 0.24, -0.01, 0.06, 'z'); return; } if (h.burrow) { wood(near, c); return; }
    const top = D.h + 0.42, dp = h.perch ? 0.85 : 1.15, hw = w / 2 + 0.5, big = h.big || h.rich > 0.72; if (L.floors.length > 1 && h.jetty && !h.big) { wood(near, c); boxOn(near, P, -0.26, D.h + 0.16, w + 0.26, D.h + 0.32, -0.02, 0.12, 'z'); } else { // крылечко: козырёк-лист на гнутых сучьях
      const rise = 0.62, A = [[-1, 0], [-0.62, 0.5], [-0.24, 0.86], [0, 1], [0.24, 0.86], [0.62, 0.5], [1, 0]].map(([a, b]) => [cx + a * hw, top + b * rise]); shingle(base, h.roof === 'grass' ? '#6d6a4a' : h.roofCol, 0.98); for (let i = 0; i < A.length - 1; i++) { const [a, b] = A[i], [u, v] = A[i + 1], k = 1.12; const q = (x, y, d) => P(cx + (x - cx) * (d > 0.1 ? k : 1), y + (d > 0.1 ? 0.06 : 0), d), n = P(0, 0, 0), up = [0, 1, 0]; void n; face(base, [q(a, b, dp), q(u, v, dp), q(u, v, 0), q(a, b, 0)], up); wood(base, c, 0.75, 0.6); face(base, [q(a, b - 0.09, dp), q(u, v - 0.09, dp), q(u, v - 0.09, 0), q(a, b - 0.09, 0)], [0, -1, 0]); wood(base, c); const o = P(0, 0, 1), z = P(0, 0, 0); face(base, [q(a, b - 0.1, dp), q(u, v - 0.1, dp), q(u, v, dp), q(a, b, dp)], [o[0] - z[0], 0, o[2] - z[2]]); shingle(base, h.roof === 'grass' ? '#6d6a4a' : h.roofCol, 0.98); }
      for (const e of [-1, 1]) { const u = cx + e * (hw - 0.06), pts = [P(u + e * 0.02, 1.35, 0.03), P(u + e * 0.05, 1.75, 0.1), P(u, 2.15, 0.42), P(u - e * 0.05, top + 0.0, dp - 0.12)].map((p, i) => [...p, 0.065 - i * 0.007]); barkM(near, '#7a634a'); bough(near, pts, 5); }
      if (big) { near.push(); const o = P(cx, top + 0.1, dp + 0.02), e = P(cx + 1, top + 0.1, dp + 0.02); near.move(...o).rotY(Math.atan2(-(e[2] - o[2]), e[0] - o[0])); carvedLeaf(near, 0.3, 0.46, GOLD); near.pop(); }
    }
    // фонарь у двери
    const sd = D.x > 0 ? -1 : 1, lu = cx + sd * (w / 2 + 0.36), lp = P(lu, 2.12, 0.36); wood(near, '#54402c'); near.beam(P(lu, 2.2, 0.02), P(lu, 2.14, 0.4), 0.035, 0.05); near.push().move(lp[0], lp[1] + 0.0, lp[2]); lantern(near, 0.8); near.pop(); far.push().move(lp[0], lp[1], lp[2]); far.scale(0.8); flat(far, '#e6e08a', { em: 2 }); far.octa(0, -0.3, 0, 0.13, 0.17); far.pop(); K.light(lp[0], lp[1] - 0.3, lp[2], { fire: true, r: h.big ? 9 : 7, k: h.big ? 0.62 : 0.46, c: GLOW });
    wood(near, c); boxOn(near, P, -0.24, D.h + 0.13, w + 0.24, D.h + 0.27, -0.02, 0.09, 'z'); void fine; void env; void r;
  },

  yard(K, h, L, r, env) {
    const { base, near } = K.out, side = L.door.x > 0 ? -1 : 1, hz = L.hz, gy = (x, z) => env.gy(h.rect.wx(x, z), h.rect.wz(x, z)) - h.y, at = (x, z, fn, ry = 0) => { const y = gy(x, z); for (const g of [base, near]) { g.push().move(x, y, z); if (ry) g.rotY(ry); } fn(y); for (const g of [base, near]) g.pop(); }, cyl = (x, z, q, t) => { const y = gy(x, z); K.solidC(x, z, q, y - 0.3, y + t); }; if (h.palace) return;
    const x1 = L.door.x + side * (h.perch ? 1.7 : 1.95), room = Math.abs(x1) + 0.7 < L.hx && !L.shop; if (h.perch) { // на помосте место дорого: горшок с цветами или кадка
      if (room && r.chance(0.65)) { at(x1, hz + 0.26, () => (r.chance(0.5) ? tub(near, r, 0.24) : barrel(near, r, '#8a6c4a'))); cyl(x1, hz + 0.26, 0.3, 0.7); } return; }
    if (h.burrow) { for (const e of [-1, 1]) if (r.chance(0.7)) at(e * (L.hx + 0.2), hz + 0.95, () => tub(near, r, 0.28)), cyl(e * (L.hx + 0.2), hz + 0.95, 0.3, 0.5); return; }
    if (room && h.bench) { at(x1, hz + 0.34, () => logBench(near, 1.4, '#8f7350')); const y = gy(x1, hz + 0.34); K.solid(x1 - 0.7, hz + 0.14, x1 + 0.7, hz + 0.54, y - 0.3, y + 0.44); K.act(x1, 0.46 + y, hz + 0.34, { type: 'sit', label: 'Сесть на бревно' }); }
    else if (room && r.chance(0.7)) { const k = r.int(0, 3); at(x1, hz + 0.42, () => (k === 0 ? barrel(near, r, '#7f6344') : k === 1 ? tub(near, r, 0.34) : k === 2 ? crate(near, r, 0.56) : stump(near, r))); cyl(x1, hz + 0.42, 0.36, 0.7); }
    // поленница вдоль боковой стены
    const e = r.sign(); if (L.sideFree[e] && r.chance(0.55)) { const x = e * (L.hx + 0.34), z = r.range(-hz + 1.4, hz - 1.6), w = 1.8, l = gy(x, z); if (Math.abs(l - gy(x, z + 0.9)) < 0.25) { for (const g of [near]) { g.push().move(x, l, z).rotY(e > 0 ? PI / 2 : -PI / 2); woodpile(g, w, r); g.pop(); } K.solid(x - 0.3, z - w / 2, x + 0.3, z + w / 2, l - 0.3, l + 0.9); } }
    if (r.chance(0.5)) { const x = -side * (L.hx - 0.3), z = hz + 0.3; near.push().move(x, gy(x, z), z); shrooms(near, 5, r, 0.3); near.pop(); }
  },
};
/** Долблёная кадка с цветами или папоротником. */
export function tub(g, r, R = 0.3) { barkM(g, '#7a6148'); g.cyl(0, 0, 0, R * 0.95, R, R * 1.25, 8, { smooth: true, top: false }); g.mat('dirt', '#4d3b2a'); g.cyl(0, R * 1.05, 0, R * 0.86, R * 0.86, 0.02, 8); const c = r.pick(['#d6673a', '#d9a03a', '#b05a8a', '#e6dcc0', '#7a6fb8']), n = r.int(5, 8); for (let i = 0; i < n; i++) { const a = i * 2.4, d = R * 0.75 * Math.sqrt((i + 0.5) / n), h = r.range(0.16, 0.4), x = Math.sin(a) * d, z = Math.cos(a) * d; g.mat('leaf', r.pick(LEAFC)); g.quad2([x - 0.07, R * 1.1, z], [x + 0.07, R * 1.1, z], [x + 0.14, R * 1.1 + h * 0.8, z + 0.05], [x - 0.14, R * 1.1 + h * 0.8, z + 0.05]); flat(g, c, { rnd: 90 }); if (i % 3 !== 2) g.octa(x * 1.15, R * 1.1 + h, z * 1.15, 0.045); } }
/** Чурбак с топором. */
export function stump(g, r) { barkM(g, '#75604a'); g.cyl(0, 0, 0, 0.3, 0.26, 0.5, 9, { top: false, smooth: true }); plank(g, '#b8965f'); g.cyl(0, 0.5, 0, 0.26, 0.26, 0.004, 9); g.push().move(0.02, 0.5, 0).rotY(r.next() * 6).rotZ(0.5); wood(g, '#9a7a50'); g.box(-0.018, 0.05, -0.018, 0.018, 0.62, 0.018); g.mat('metal', '#8d9298', { gloss: 0.5 }); g.box(-0.13, -0.03, -0.018, 0.04, 0.1, 0.018); g.pop(); }

/** Днище домика на помосте: рама, доски, подкосы к стволу в обход лестницы. */
export function FOOT(K, h, L, env) {
  const { base, near } = K.out, { hx, hz } = L, o = 0.08, y0 = -0.42, n = h.perch; plank(base, '#7b6044', 0.95); base.box(-hx - o, y0, -hz - o, hx + o, 0.02, hz + o, 'yY'); plank(base, '#5a4632', 1, 0.45); base.quad([-hx - o, y0, -hz - o], [hx + o, y0, -hz - o], [hx + o, y0, hz + o], [-hx - o, y0, hz + o]);
  wood(near, h.beam, 1.1); for (let i = 0; i < 6; i++) { const x = lerp(-hx + 0.2, hx - 0.2, i / 5); near.box(x - 0.08, y0 - 0.16, -hz - 0.16, x + 0.08, y0, hz, 'Y'); } if (n.oak) { for (const e of [-1, 1]) { const p = [e * (hx - 0.6), y0 - 0.1, -hz + 0.7], m = [e * (hx - 1.1), y0 - 2.9, hz - 2.0], q = [e * (hx - 1.9), y0 - 5.6, hz + 0.9]; barkM(base, '#6b563f'); bough(base, [[...q, 0.6], [...m, 0.42], [...p, 0.3]], 7); } return; }
  // подкосы: снизу упираются в ствол там, где не мешают идущим по лестнице
  const H = n.Y - n.y0, zc = 6.95 + hz, half = Math.asin(0.13); for (const e of [-1, 1]) {
    const a = h.ang - e * 16, busy = stairAt(n, a), pick = [5.4, 4.8, 6.0, 4.2, 6.6, 3.6, 7.2].map((d) => H - d).find((v) => v > 1.2 && !busy.some((s) => v + 1.3 > s - 0.7 && v - 0.6 < s + 2.25)) ?? H - 5.2, R = trunkR(pick, n.s) * 0.93, ex = e * R * Math.sin(16 * PI / 180), ez = zc - R * Math.cos(16 * PI / 180), p = [e * (hx - 0.55), y0 - 0.1, -hz + 0.6], q = [ex, pick - H - 0.1, ez]; barkM(base, '#7d674e'); bough(base, [[...q, 0.22], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.22, (p[2] + q[2]) / 2, 0.19], [...p, 0.15]], 6, { tip: false });
    wood(near, h.beam); near.beam([p[0], y0 - 0.12, p[2] + 2.2], [lerp(p[0], q[0], 0.3), lerp(p[1], q[1], 0.3), lerp(p[2], q[2], 0.3)], 0.12, 0.12);
  } void half; void env;
}
void mixc; void TAU; void gold; void copper; void stone; void leafPts; void rimLeaf; void tuft; void PALE; void pot; void sack;
