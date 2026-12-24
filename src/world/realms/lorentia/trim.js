import { lerp } from '../../../core/math.js';
import { boxOn, mixc, tint } from '../../city/kit.js';
import { balcony } from '../../city/styles.js';
import { bench } from '../../city/props.js';
import { planter, urn, thing } from './stone.js';

// Наряд домов Порто-Мираля: каменные углы и пояса, наличники, порталы, балконы, лозы на стенах,
// облупленная штукатурка, навесы на плоских крышах, башенки и деревянные помосты над черепицей.

const BLOOM = [['#b83a78', '#d0508c', '#9a2f6a'], ['#d8443a', '#e2723c'], ['#f1e8d6', '#e9d9b4'], ['#8a6bc0', '#a98ad6']];
const col = (g, h, k = 1) => g.mat(h.reveal[0], tint(h.reveal[1], k));
const Q = (g, P, u0, v0, u1, v1, d) => g.quad(P(u0, v0, d), P(u1, v0, d), P(u1, v1, d), P(u0, v1, d));
/** Кольцо арки из клиньев: центр (cu, cv), радиусы ri/ro (ro по высоте может быть меньше). */
function ring(g, fine, P, h, cu, cv, ri, w, d, n, ky = 1) {
  for (let j = 0; j < n; j++) { const a = Math.PI * j / n, b = Math.PI * (j + 1) / n, key = j === (n >> 1), ro = ri + w + (key ? 0.06 : 0), e = key ? d + 0.03 : d, p = [[ri, a], [ro, a], [ro, b], [ri, b]].map(([q, t]) => [cu + Math.cos(t) * q, cv + Math.sin(t) * q * ky]); col(g, h, key ? 1.08 : j % 2 ? 0.95 : 1.02); g.poly(p.map(([u, v]) => P(u, v, e))); col(fine, h, 0.86); fine.quad(P(p[1][0], p[1][1], e), P(p[1][0], p[1][1], 0), P(p[2][0], p[2][1], 0), P(p[2][0], p[2][1], e)); if (key) { fine.quad(P(p[0][0], p[0][1], e), P(p[0][0], p[0][1], 0), P(p[1][0], p[1][1], 0), P(p[1][0], p[1][1], e)); fine.quad(P(p[2][0], p[2][1], e), P(p[2][0], p[2][1], 0), P(p[3][0], p[3][1], 0), P(p[3][0], p[3][1], e)); } }
}
/** Сандрик над окном: полочка, у богатых — треугольный или лучковый фронтон. */
function hood(base, fine, P, h, u0, u1, v, kind) {
  col(base, h, 1.03); boxOn(base, P, u0 - 0.2, v, u1 + 0.2, v + 0.09, -0.01, 0.13, 'z'); col(fine, h, 0.95); for (const u of [u0 - 0.13, u1 + 0.03]) boxOn(fine, P, u, v - 0.17, u + 0.1, v, 0, 0.09, 'z');
  if (!kind) return; const a = u0 - 0.2, b = u1 + 0.2, m = (u0 + u1) / 2, H = 0.24, top = kind === 1 ? [[b, 0], [m, H], [a, 0]] : [0, 1, 2, 3, 4, 5, 6].map((i) => { const t = i / 6; return [lerp(b, a, t), Math.sin(Math.PI * t) * H]; }), pts = top.map(([u, y]) => [u, v + 0.09 + y]);
  col(base, h, 0.97); base.poly(pts.map(([u, y]) => P(u, y, 0.05))); col(fine, h, 1.06); for (let i = 1; i < pts.length; i++) { const [p, q] = [pts[i - 1], pts[i]]; fine.quad(P(p[0], p[1], 0.13), P(p[0], p[1], 0), P(q[0], q[1], 0), P(q[0], q[1], 0.13)); const k = 0.06; fine.poly([P(p[0], p[1] - k, 0.13), P(p[0], p[1], 0.13), P(q[0], q[1], 0.13), P(q[0], q[1] - k, 0.13)]); }
}
const inHole = (holes, u0, v0, u1, v1, m = 0.1) => holes.some((q) => u0 < q.u + q.w + m && u1 > q.u - m && v0 < q.v + q.h + m && v1 > q.v - m);

export const TRIM = {
  window(K, h, R, q, k, s) {
    const { base, near } = K.out, fine = near.fine || near, P = R.P, u0 = q.u, u1 = q.u + q.w, v0 = q.v, v1 = q.v + q.h, f = 0.13, d = 0.024; if (q.shop) { col(base, h, 1); boxOn(base, P, u0 - 0.12, v1, u1 + 0.12, v1 + 0.2, -0.01, 0.04, 'z'); return; }
    if (q.arch) { const cv = v1 - q.w / 2; ring(base, fine, P, h, (u0 + u1) / 2, cv, q.w / 2 - 0.012, f + 0.012, d, 7); col(base, h, 0.99); Q(base, P, u0 - f, v0, u0, cv, d); Q(base, P, u1, v0, u1 + f, cv, d); col(fine, h, 1.06); for (const u of [u0 - f - 0.03, u1 - 0.01]) boxOn(fine, P, u, cv - 0.07, u + f + 0.04, cv + 0.02, 0, 0.055, 'z'); if (h.palace && s !== 'b') { base.mat('marble', '#c98d80'); for (const u of [u0 - f - 0.14, u1 + f + 0.04]) Q(base, P, u, v0, u + 0.1, cv, d); } return; }
    col(base, h, 1); Q(base, P, u0 - f, v0, u0, v1 + f, d); Q(base, P, u1, v0, u1 + f, v1 + f, d); Q(base, P, u0, v1, u1, v1 + f, d); if (s === 'f' && k === 1 && (h.rich > 0.42 || q.tall)) hood(base, fine, P, h, u0, u1, v1 + f, h.rich > 0.62 || q.tall ? 1 + ((h.seed >> 3) & 1) : 0);
  },

  wall(K, h, L, f, R, holes, s, r) {
    const free = s === 'f' || (s === 'b' ? L.backFree : L.sideFree[s === 'r' ? 1 : -1]); if (!free) return; const { base, near } = K.out, fine = near.fine || near, P = R.P, W = R.L, top = f.k === L.floors.length - 1, { y0, y1 } = f, e = 0.03, stone = (f.k === 0 ? h.low : h.high) === 'stone';
    // углы: перевязь камней
    if (h.rich > 0.3 || h.big) { const { far } = K.out; col(far, h, 0.96); Q(far, P, -e, y0, 0.33, y1 - 0.06, e); Q(far, P, W - 0.33, y0, W + e, y1 - 0.06, e); col(near, h, 0.98); let i = 0; for (let v = y0 + (f.k ? 0.1 : 0); v < y1 - 0.2; v += 0.4, i++) { const w = i % 2 ? 0.24 : 0.42, t = Math.min(v + 0.375, y1 - 0.06); Q(near, P, -e, v, w, t, e); Q(near, P, W - w, v, W + e, t, e); } } else { base.mat('plaster', tint(h.plaster, 1.1)); Q(base, P, -0.02, y0, 0.2, y1, 0.02); Q(base, P, W - 0.2, y0, W + 0.02, y1, 0.02); }
    // межэтажный пояс и карниз
    if (!top) { col(base, h, 1.04); boxOn(base, P, -0.05, y1 - 0.07, W + 0.05, y1 + 0.08, -0.01, 0.05, 'z'); } else { col(base, h, 0.97); boxOn(base, P, -0.05, y1 - 0.32, W + 0.05, y1 - 0.2, -0.01, 0.05, 'z'); col(base, h, 1.05); boxOn(base, P, -0.11, y1 - 0.2, W + 0.11, y1 - 0.02, -0.01, 0.11, 'z'); }
    // расписной фриз под карнизом
    if (top && s === 'f' && (h.rich > 0.7 || h.palace)) { const a = y1 - 0.55, b = y1 - 0.32, c = mixc(h.accent, '#e9dcc2', 0.35); base.mat(h.palace ? 'mosaic' : 'plaster', c); Q(base, P, 0.25, a, W - 0.25, b, 0.018); fine.mat('plaster', '#efe4cc'); const n = Math.round((W - 0.6) / 0.34); for (let i = 0; i < n; i++) { const u = lerp(0.42, W - 0.42, (i + 0.5) / n), m = (a + b) / 2; fine.poly([P(u - 0.1, m, 0.026), P(u, m - 0.08, 0.026), P(u + 0.1, m, 0.026), P(u, m + 0.08, 0.026)]); } }
    // облупленные места: под штукатуркой кирпич
    if (!stone && !h.big && h.rich < 0.75) for (let i = r.int(0, f.k ? 1 : 2); i > 0; i--) { const w = r.range(0.35, 0.95), t = r.range(0.25, 0.7), u = r.range(0.7, W - 0.7), v = f.k ? r.range(y0 + 0.3, y1 - 0.7) : y0 + 0.4 + t / 2 + r.range(0, 0.5); if (inHole(holes, u - w, v - t, u + w, v + t, 0.16)) continue; const n = 9, p = []; for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2, k = r.range(0.68, 1.05); p.push([u + Math.cos(a) * w * k * 0.75, v + Math.sin(a) * t * k * 0.75]); } near.mat('brick', r.pick(['#b06a50', '#a8644c', '#b97b5e'])); near.poly(p.map(([x, y]) => P(x, y, 0.016))); }
    // ниша с огоньком для моряков
    if (s === 'f' && f.k === 1 && !h.big && h.seed % 9 === 0) for (const u of [W * 0.5, W * 0.3, W * 0.7]) { if (inHole(holes, u - 0.4, y0 + 0.5, u + 0.4, y0 + 1.9, 0.02)) continue; niche(K, near, P, u, y0 + 0.75, h); break; }
  },

  door(K, h, L, D, P, s, env) {
    const { base, near } = K.out, fine = near.fine || near, w = D.w, y = D.h + 0.15, r = K.rng; if (s < 0) { col(base, h, 1); boxOn(base, P, -0.22, D.h + 0.15, w + 0.22, D.h + 0.27, -0.01, 0.14, 'z'); return; }
    if (h.rich > 0.5 || h.big) { // портал: пилястры и люнет с решёткой
      col(base, h, 1.02); for (const u of [-0.4, w + 0.18]) { boxOn(base, P, u, 0, u + 0.22, y, -0.01, 0.1, 'zy'); col(base, h, 1.1); boxOn(base, P, u - 0.04, y - 0.14, u + 0.26, y, 0, 0.14, 'z'); boxOn(base, P, u - 0.04, 0, u + 0.26, 0.24, 0, 0.14, 'zy'); col(base, h, 1.02); } boxOn(base, P, -0.46, y - 0.006, w + 0.46, y + 0.1, -0.01, 0.16, 'z');
      const cv = y + 0.1, R = w / 2 + 0.04, ky = Math.min(0.86, (L.floors[0].y1 - 0.14 - cv) / (R + 0.2)); near.mat('plain', '#1d1a18', { ao: 0.5, gloss: 0.3 }); const p = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; p.push(P(w / 2 + Math.cos(a) * R, cv + Math.sin(a) * R * ky, 0.012)); } near.poly(p); ring(base, fine, P, h, w / 2, cv, R - 0.01, 0.15, 0.05, 9, ky); fine.mat('metal', '#3a3d42', { gloss: 0.3 }); for (let i = 1; i < 6; i++) { const a = Math.PI * i / 6; fine.beam(P(w / 2, cv, 0.03), P(w / 2 + Math.cos(a) * R, cv + Math.sin(a) * R * ky, 0.03), 0.022, 0.022); } void env; return;
    }
    if (h.seed % 5 < 2) { // полосатый навес на железных прутьях
      const cloth = K.out.cloth, n = 5, a = h.accent, u0 = -0.35, u1 = w + 0.35, yy = y + 0.42; for (let i = 0; i < n; i++) { const p = lerp(u0, u1, i / n), q = lerp(u0, u1, (i + 1) / n); cloth.mat('fabric', i % 2 ? '#efe4cd' : a, { rnd: 20 }); const V = (u, v, d, k) => { cloth.em = k; cloth.gl = 40; const c = P(u, v, d); return cloth.vert(c[0], c[1], c[2], 0, 1, 0, u, v); }; const A = V(p, yy, 0.02, 0), B = V(q, yy, 0.02, 0), C = V(q, yy - 0.34, 0.85, 40), E2 = V(p, yy - 0.34, 0.85, 40), F = V(p, yy - 0.52, 0.87, 110), G = V(q, yy - 0.52, 0.87, 110); cloth.tri3(A, B, C); cloth.tri3(A, C, E2); cloth.tri3(E2, C, G); cloth.tri3(E2, G, F); cloth.tri3(A, C, B); cloth.tri3(A, E2, C); }
      fine.mat('metal', '#3a3d42'); for (const u of [u0 + 0.05, u1 - 0.05]) { fine.beam(P(u, y - 0.25, 0.02), P(u, yy - 0.36, 0.84), 0.025, 0.025); fine.beam(P(u, yy, 0.02), P(u, yy - 0.34, 0.86), 0.022, 0.022); } return;
    }
    // черепичный козырёк на каменных консолях
    const e = 0.34, d = 0.72, yy = y + 0.12; base.mat('tile', h.roofCol); base.quad(P(-e, yy, d), P(w + e, yy, d), P(w + e, yy + 0.36, 0), P(-e, yy + 0.36, 0)); base.mat('planks', '#6a5238', { ao: 0.55 }); base.quad(P(w + e, yy - 0.05, d), P(-e, yy - 0.05, d), P(-e, yy + 0.3, 0), P(w + e, yy + 0.3, 0)); near.mat('beam', '#6d5138'); for (const u of [-e, w + e]) near.quad2(P(u, yy - 0.05, d), P(u, yy, d), P(u, yy + 0.36, 0), P(u, yy + 0.3, 0)); boxOn(near, P, -e, yy - 0.06, w + e, yy + 0.005, d - 0.05, d + 0.02, ''); col(near, h, 0.95); for (const u of [-0.26, w + 0.1]) { boxOn(near, P, u, yy - 0.3, u + 0.16, yy + 0.02, 0, 0.28, 'z'); boxOn(near, P, u, yy - 0.12, u + 0.16, yy + 0.02, 0.28, 0.52, 'z'); } void r;
  },

  yard(K, h, L, r, env) {
    const { base, near } = K.out, side = L.door.x > 0 ? -1 : 1, hz = L.hz, gy = (x, z) => env.gy(h.rect.wx(x, z), h.rect.wz(x, z)) - h.y, spot = (x, z, fn, ry = 0) => { const y = gy(x, z); for (const g of [base, near]) { g.push().move(x, y, z); if (ry) g.rotY(ry); } fn(y); for (const g of [base, near]) g.pop(); }, cyl = (x, z, q, t) => { const y = gy(x, z); K.solidC(x, z, q, y - 0.3, y + t); };
    if (h.palace) return; const x1 = L.door.x + side * 1.9, free = Math.abs(x1) < L.hx - 0.4 && !L.shop;
    if (free && h.bench) { spot(x1, hz + 0.27, () => bench(near, 1.3, r)); const y = gy(x1, hz + 0.27); K.solid(x1 - 0.65, hz + 0.08, x1 + 0.65, hz + 0.46, y - 0.3, y + 0.45); if (env.acts) K.act(x1, 0.46 + gy(x1, hz + 0.3), hz + 0.27, { type: 'sit', label: 'Сесть на скамью' }); } else if (free && r.chance(0.55)) { const t = r.pick(h.trade === 'fisher' || h.trade === 'netmaker' ? ['net', 'fishbox', 'coil'] : ['amph', 'barrel', 'crate', 'amph']); spot(x1, hz + 0.36, () => thing(near, r, t)); cyl(x1, hz + 0.36, 0.3, 0.75); }
    for (const e of [-1, 1]) { const x = L.door.x + e * (h.rich > 0.5 ? 0.98 : 0.88); if (Math.abs(x) > L.hx - 0.12 || !r.chance(h.rich > 0.55 ? 0.85 : 0.42)) continue; if (e === side && free && h.bench && Math.abs(x - x1) < 1.0) continue; spot(x, hz + 0.3, () => planter(near, near.fine || near, r, r.int(0, 2), 0.72)); cyl(x, hz + 0.3, 0.22, 0.5); }
    if (h.vine) climb(K, h, L, r); if (h.trade === 'fisher' || h.trade === 'netmaker') netOnWall(K, h, L, r);
  },

  roof(K, h, L, zf, r) {
    const { base, near } = K.out, q = L.floors.length > 1 && L.walls[1].f.holes.find((p) => p.tall);
    if (q) { const c = q.u + q.w / 2 - L.hx, w = 1.12; balcony(K, c - w, c + w, L.floors[1].y0 + 0.02, L.floors[1].zf, 0.86, '#3a3d42', h.reveal[1]); const C = r.pick(BLOOM), y = L.floors[1].y0 + 0.02, z = L.floors[1].zf + 0.92; near.mat('plain', '#a9583a'); near.box(c - w + 0.1, y + 0.5, z, c + w - 0.1, y + 0.68, z + 0.2, 'z'); for (let i = 0; i < 12; i++) { const x = lerp(c - w + 0.18, c + w - 0.18, i / 11); near.mat('leaf', i % 2 ? '#4f7a34' : '#6b9440'); near.octa(x, y + 0.72, z + 0.1, 0.14, 0.12); near.octa(x + 0.05, y + 0.5 - (i % 3) * 0.09, z + 0.2, 0.09, 0.13); const f = near.fine || near; f.mat('plain', C[i % C.length]); f.octa(x, y + 0.82, z + 0.12, 0.055); f.octa(x + 0.06, y + 0.55 - (i % 3) * 0.1, z + 0.27, 0.05); } }
    if (h.palace) { merlons(K, L, zf); return; } if (h.big) return;
    if (h.roofKind === 'flat') { pergola(K, h, L, zf, r); return; }
    const t = h.seed % 23; if (t === 3 || t === 11) altana(K, h, L, zf, r); else if ((t === 7 || t === 15) && h.rich > 0.45) turret(K, h, L, zf);
  },
};

/** Ниша со Звездой Моря и лампадой. */
function niche(K, g, P, u, v, h) { g.mat('plaster', '#3f7f9a', { ao: 0.75 }); const p = [P(u - 0.24, v, 0.012), P(u + 0.24, v, 0.012)]; for (let i = 0; i <= 6; i++) { const a = Math.PI * i / 6; p.push(P(u + Math.cos(a) * 0.24, v + 0.52 + Math.sin(a) * 0.24, 0.012)); } g.poly(p); col(g, h, 1.05); boxOn(g, P, u - 0.36, v - 0.1, u + 0.36, v, 0, 0.2, 'z'); for (const e of [-0.34, 0.24]) boxOn(g, P, u + e, v, u + e + 0.1, v + 0.52, 0, 0.07, 'z'); ring(g, g, P, h, u, v + 0.52, 0.235, 0.12, 0.07, 7); g.mat('metal', '#d3a945', { gloss: 0.7 }); const S = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, R = i % 4 === 0 ? 0.17 : i % 2 ? 0.055 : 0.09; S.push(P(u + Math.sin(-a) * R, v + 0.5 + Math.cos(a) * R, 0.03)); } g.poly(S); g.mat('plain', '#ffcf86', { em: 2 }); const c = P(u, v + 0.08, 0.11); g.octa(c[0], c[1], c[2], 0.035, 0.07); K.light(...P(u, v + 0.2, 0.35), { r: 5, k: 0.4, c: [1.7, 1.0, 0.5] }); }
/** Лоза или бугенвиллея: ствол от земли, листва веером по стене. */
function climb(K, h, L, r) {
  const { base, near } = K.out, s = L.door.x > 0 ? -1 : 1, x0 = s * (L.hx - 0.3), z = L.hz + 0.05, H = Math.min(L.top - 0.4, L.floors[0].y1 + r.range(0.4, 1.9)), F = L.walls[0].f.holes.concat(L.walls[1]?.f.holes || []), C = r.pick(BLOOM), grape = r.chance(0.45), blocked = (x, y) => inHole(F, x + L.hx - 0.16, y - 0.16, x + L.hx + 0.16, y + 0.16, 0.05);
  base.mat('bark', '#6d5943'); let px = x0, py = -0.2; for (let i = 1; i < 7; i++) { const x = x0 + Math.sin(i * 1.7) * 0.09, y = H * i / 6; near.mat('bark', '#6d5943'); near.beam([px, py, z], [x, y, z], 0.075 - i * 0.008, 0.075 - i * 0.008); px = x; py = y; }
  const n = 44; for (let i = 0; i < n; i++) { const t = i / n, y = lerp(0.9, H + 0.25, t ** 0.7), w = lerp(0.35, Math.min(L.hx * 1.5, 4.2), Math.max(0, (y - 1.4) / H)) * r.next(), x = x0 - s * w + s * 0.2; if (blocked(x, y) || Math.abs(x) > L.hx + 0.1) continue; near.mat('leaf', mixc('#456a33', '#7f9f4c', r.next())); near.blob(x, y, z + 0.05, r.range(0.2, 0.36), r.range(0.17, 0.3), 0.11, 0, 0.2, r); if (i % 4 === 0) { const F = K.out.far; F.mat('leaf', grape ? '#62843f' : mixc('#62843f', C[0], 0.35)); F.blob(x, y, z + 0.05, 0.55, 0.46, 0.11, 0, 0.2, r); } if (!grape && r.chance(0.75)) for (let k = 0; k < 3; k++) { near.mat('plain', C[k % C.length]); near.octa(x + r.range(-0.22, 0.22), y + r.range(-0.18, 0.18), z + 0.17, 0.075, 0.06); } else if (grape && r.chance(0.3)) { near.mat('plain', '#5a3a6a', { gloss: 0.3 }); near.octa(x, y - 0.22, z + 0.16, 0.07, 0.13); } }
}
/** Рыбацкая сеть с поплавками, развешенная на стене. */
function netOnWall(K, h, L, r) { const g = K.out.near, s = L.door.x > 0 ? 1 : -1, x0 = s * (L.hx - 0.35), x1 = s * (L.hx - 2.0), z = L.hz + 0.06, y = 2.35; if (Math.abs((x0 + x1) / 2 - L.door.x) < 1.6) return; g.mat('fabric', r.pick(['#8a7a58', '#7c8a78', '#94805c'])); const P = (t, v) => [lerp(x0, x1, t), y - v - Math.sin(t * Math.PI) * (v ? 0.1 : 0.22), z]; for (let i = 0; i <= 8; i++) g.beam(P(i / 8, 0), P(Math.min(1, i / 8 + 0.12), 1.15), 0.014, 0.014); for (let i = 0; i <= 8; i++) g.beam(P(i / 8, 0), P(Math.max(0, i / 8 - 0.12), 1.15), 0.014, 0.014); for (let i = 0; i < 6; i++) { g.beam(P(i / 6, 0), P((i + 1) / 6, 0), 0.03, 0.03); g.mat('plain', '#c9743f'); const q = P((i + 0.5) / 6, 0); g.octa(q[0], q[1] - 0.03, q[2] + 0.04, 0.06); g.mat('fabric', '#8a7a58'); } }
/** Кружевные зубцы дворцовых крыльев. */
function merlons(K, L, zf) { const { base } = K.out, y = L.top - 0.02; for (const [a, b, z, e] of [[-L.hx, L.hx, zf, 1], [-L.hx, L.hx, -L.hz, -1]]) { const n = Math.round((b - a) / 0.9); for (let i = 0; i < n; i++) { const x = lerp(a, b, (i + 0.5) / n); base.mat('marble', i % 2 ? '#e8ddcb' : '#d9b3a6'); base.boxc(x, y, z + e * 0.42, 0.34, 0.62, 0.16, 'y'); base.octa(x, y + 0.86, z + e * 0.42, 0.17, 0.3); } } }
/** Виноградный навес на плоской крыше. */
function pergola(K, h, L, zf, r) {
  const { base, near } = K.out, y = L.top + 0.03, H = 2.15, x0 = -L.hx + 0.6, x1 = L.hx - 1.5, z0 = -L.hz + 0.7, z1 = zf - 0.7, s = -L.S; const a = s > 0 ? -L.hx + 0.6 : -L.hx + 1.5, b = s > 0 ? L.hx - 1.5 : L.hx - 0.6; void x0; void x1; base.mat('beam', '#8a6f50'); for (const x of [a, (a + b) / 2, b]) for (const z of [z0, z1]) { base.boxc(x, y, z, 0.12, H, 0.12, 'yY'); K.solidC(x, z, 0.08, y, y + H); } for (const z of [z0, z1]) base.box(a - 0.2, y + H, z - 0.06, b + 0.2, y + H + 0.14, z + 0.06); const n = Math.round((b - a) / 0.62); for (let i = 0; i <= n; i++) { const x = lerp(a, b, i / n); near.mat('beam', '#957a5a'); near.box(x - 0.035, y + H + 0.14, z0 - 0.25, x + 0.035, y + H + 0.22, z1 + 0.25); }
  for (let i = 0; i < 46; i++) { const x = r.range(a - 0.1, b + 0.1), z = r.range(z0 - 0.2, z1 + 0.2); near.mat('leaf', mixc('#4a7034', '#8aa850', r.next())); near.blob(x, y + H + 0.26 + r.range(-0.05, 0.08), z, r.range(0.3, 0.52), 0.12, r.range(0.3, 0.52), 0, 0.2, r); if (i % 5 === 0) { const F = K.out.far; F.mat('leaf', '#6a8c42'); F.blob(x, y + H + 0.26, z, 0.85, 0.14, 0.85, 0, 0.2, r); } if (r.chance(0.35)) { near.mat('plain', r.pick(['#5a3a6a', '#8a9a4a']), { gloss: 0.3 }); near.octa(x, y + H - 0.02, z, 0.075, 0.15); } }
  for (const [x, z] of [[a, z0], [b, z1]]) near.at(x + 0.32, y, z, 0, () => planter(near, near.fine || near, r, 2, 0.6)); near.mat('planks', '#9a7a54'); near.push().move((a + b) / 2, y, (z0 + z1) / 2); near.box(-0.6, 0.68, -0.38, 0.6, 0.74, 0.38); for (const [u, v] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) near.boxc(u, 0, v, 0.06, 0.68, 0.06, 'yY'); near.pop(); void h;
}
/** Деревянный помост над черепицей, где сушат бельё и смотрят на море. */
function altana(K, h, L, zf, r) {
  const { base, near, cloth } = K.out, rd = h.ridge - h.y, y = rd + 0.35, w = 1.5, d = 1.2, cz = (zf - L.hz) / 2, c = '#8f7252'; base.mat('beam', c); for (const x of [-w, w]) for (const z of [-d, d]) { base.boxc(x, L.top + 0.2, cz + z, 0.13, y + 1.0 - L.top - 0.2, 0.13, 'y'); } base.mat('planks', '#a5875f'); base.box(-w - 0.1, y, cz - d - 0.1, w + 0.1, y + 0.08, cz + d + 0.1); base.mat('beam', c); for (const z of [-d, d]) base.box(-w, y + 0.95, cz + z - 0.04, w, y + 1.02, cz + z + 0.04); for (const x of [-w, w]) base.box(x - 0.04, y + 0.95, cz - d, x + 0.04, y + 1.02, cz + d); for (let i = 1; i < 8; i++) for (const z of [-d, d]) { near.mat('beam', '#a08260'); near.boxc(lerp(-w, w, i / 8), y + 0.08, cz + z, 0.035, 0.9, 0.035, 'yY'); } for (let i = 1; i < 6; i++) for (const x of [-w, w]) near.boxc(x, y + 0.08, cz + lerp(-d, d, i / 6), 0.035, 0.9, 0.035, 'yY');
  line(near, cloth, [-w, y + 1.75, cz], [w, y + 1.75, cz], r); near.mat('beam', c); for (const x of [-w, w]) near.boxc(x, y + 1.0, cz, 0.07, 0.8, 0.07, 'y');
}
/** Башенка-светлица на коньке. */
function turret(K, h, L, zf) {
  const { base, near, far, glass } = K.out, y0 = L.top + 0.6, rd = h.ridge - h.y, y1 = rd + 1.9, w = 1.25, cz = (zf - L.hz) / 2, c = '#3a3f46'; base.mat('plaster', tint(h.plaster, 1.04)); base.boxc(0, y0, cz, w * 2, y1 - y0, w * 2, 'yY'); col(base, h, 1.05); base.boxc(0, y1 - 0.14, cz, w * 2 + 0.24, 0.14, w * 2 + 0.24); base.mat('tile', h.roofCol); const E2 = w + 0.36, H = 0.85, p = [[-E2, y1, cz + E2], [E2, y1, cz + E2], [E2, y1, cz - E2], [-E2, y1, cz - E2]], T = [0, y1 + H, cz]; for (let i = 0; i < 4; i++) base.poly([p[i], p[(i + 1) % 4], T]); base.mat('planks', '#6a5238', { ao: 0.5 }); base.poly([p[3], p[2], p[1], p[0]]); base.mat('metal', '#3a3d42'); base.boxc(0, y1 + H - 0.05, cz, 0.05, 0.9, 0.05, 'y'); base.mat('metal', '#d3a945', { gloss: 0.6 }); base.octa(0, y1 + H + 0.9, cz, 0.13, 0.17);
  for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2, P = (u, v, d) => [Math.sin(a) * (w + d) + Math.cos(a) * u, v, cz + Math.cos(a) * (w + d) - Math.sin(a) * u]; for (const u of [-0.55, 0.55]) { const v = rd + 0.42, pts = [[u - 0.3, v], [u + 0.3, v]]; for (let i = 0; i <= 6; i++) { const t = Math.PI * i / 6; pts.push([u + Math.cos(t) * 0.3, v + 0.75 + Math.sin(t) * 0.3]); } far.mat('plain', c, { em: 1, rnd: 90 + s * 30, gloss: 0.35 }); far.poly(pts.map(([a2, b]) => P(a2, b, 0.02))); near.mat('plain', '#1b1815', { ao: 0.5 }); near.poly(pts.map(([a2, b]) => P(a2, b, 0.012))); glass.mat('plain', '#ffffff', { rnd: 90 + s * 30 }); glass.poly(pts.map(([a2, b]) => P(a2, b, 0.02))); ring(near, near, P, h, u, v + 0.75, 0.295, 0.09, 0.03, 7); } }
}
/** Верёвка с бельём от точки до точки. */
export function line(g, cloth, a, b, r, o = {}) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), sag = o.sag ?? L * 0.035, at = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(Math.PI * t) * sag, lerp(a[2], b[2], t)], n = Math.max(3, Math.round(L / 1.2)); g.mat('fabric', '#cbb896'); for (let i = 0; i < n; i++) g.beam(at(i / n), at((i + 1) / n), 0.014, 0.014);
  const nx = -(b[2] - a[2]) / L, nz = (b[0] - a[0]) / L; for (let d = 0.35; d < L - 0.6;) { const w = r.range(0.38, 0.8), h = r.range(0.5, 1.1), A = at(d / L), B = at((d + w) / L); cloth.mat('fabric', r.pick(['#efe8d8', '#e6d8c0', '#d8694a', '#7fa6b0', '#e2b04a', '#efe8d8', '#c98a9a', '#8aa07a'])); const V = (p, y, e, u) => { cloth.em = e; cloth.gl = 60; return cloth.vert(p[0], p[1] - y, p[2], nx, 0, nz, u, y); }, q = [V(A, 0, 0, 0), V(B, 0, 0, w), V(B, h * 0.5, 90, w), V(A, h * 0.5, 90, 0), V(B, h, 210, w), V(A, h, 210, 0)]; cloth.tri3(q[0], q[2], q[1]); cloth.tri3(q[0], q[3], q[2]); cloth.tri3(q[3], q[4], q[2]); cloth.tri3(q[3], q[5], q[4]); d += w + r.range(0.08, 0.25); }
}
void urn;
