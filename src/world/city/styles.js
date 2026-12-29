import { Geom } from '../../engine/geom.js';
import { lerp } from '../../core/math.js';
import { boxOn, mixc, tint } from './kit.js';

// Облик домов других королевств: брёвна Вальдмара, плоские крыши Сахрима, черепичные шатры
// Лорентии, дранка и мох Тирнвальда. Раскладка комнат у всех домов общая.

/** Вальмовая крыша: четыре ската. Возвращает высоту конька. */
export function hipRoof(K, x0, x1, z0, z1, yE, pitch, o) {
  const g = K.out.base, n = K.out.near, ov = o.over ?? 0.45, W = (x1 - x0) / 2 + ov, D = (z1 - z0) / 2 + ov, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, up = o.thick ?? 0.16, e = yE - ov * pitch, m = Math.min(W, D), yR = e + m * pitch + up, along = W >= D, q = Math.abs(W - D);
  const P = (x, y, z) => [cx + x, y, cz + z], A = P(-W, e + up, -D), B = P(W, e + up, -D), C = P(W, e + up, D), E = P(-W, e + up, D), R0 = along ? P(-q, yR, 0) : P(0, yR, -q), R1 = along ? P(q, yR, 0) : P(0, yR, q);
  g.mat(o.layer, o.color); if (along) { g.poly([E, C, R1, R0], [0.86, 0.86, 1, 1]); g.poly([B, A, R0, R1], [0.86, 0.86, 1, 1]); g.poly([C, B, R1], [0.86, 0.86, 1]); g.poly([A, E, R0], [0.86, 0.86, 1]); } else { g.poly([C, B, R0, R1], [0.86, 0.86, 1, 1]); g.poly([A, E, R1, R0], [0.86, 0.86, 1, 1]); g.poly([E, C, R1], [0.86, 0.86, 1]); g.poly([B, A, R0], [0.86, 0.86, 1]); }
  g.mat(o.edge || 'beam', o.verge || '#5b4230', { ao: 0.8 }); g.box(cx - W, e, cz - D, cx + W, e + up, cz + D, 'yY'); g.mat('planks', o.soffit || '#6a5238', { ao: 0.55 }); const w = (x1 - x0) / 2, d = (z1 - z0) / 2, u = yE - 0.01; for (const [a, b, c, f] of [[P(-W, e, D), P(-w, u, d), P(w, u, d), P(W, e, D)], [P(W, e, -D), P(w, u, -d), P(-w, u, -d), P(-W, e, -D)], [P(W, e, D), P(w, u, d), P(w, u, -d), P(W, e, -D)], [P(-W, e, -D), P(-w, u, -d), P(-w, u, d), P(-W, e, D)]]) g.poly([a, b, c, f]);
  if (o.cap !== false) { g.mat(o.capLayer || o.layer, tint(o.color, 0.82)); const cap = (a, b, s) => g.beam([a[0], a[1] - 0.02, a[2]], [b[0], b[1] - 0.02, b[2]], s, s * 0.6, [0, 1, 0], true); if (q > 0.05) cap(R0, R1, 0.26); for (const [a, b] of along ? [[A, R0], [E, R0], [B, R1], [C, R1]] : [[A, R0], [B, R0], [E, R1], [C, R1]]) cap(a, b, 0.2); }
  if (o.brackets) { n.mat('beam', o.verge || '#5b4230'); const k = Math.max(3, Math.round((x1 - x0) / 0.9)); for (let i = 0; i <= k; i++) for (const s of [-1, 1]) { const x = lerp(x0 + 0.1, x1 - 0.1, i / k), z = s > 0 ? z1 : z0; n.box(x - 0.06, yE - 0.22, Math.min(z, z + s * (ov - 0.08)), x + 0.06, yE - ov * pitch * 0.55, Math.max(z, z + s * (ov - 0.08)), s > 0 ? 'z' : 'Z'); } }
  return yR;
}

/** Плоская глиняная крыша с парапетом; по ней можно ходить. */
export function flatRoof(K, h, x0, x1, z0, z1, y, o = {}) {
  const g = K.out.base, n = K.out.near, f = n.fine || n, ph = o.ph ?? 0.72, t = 0.26, e = 0.03, C = o.color || h.plaster, M = (q, k = 1) => q.mat(o.layer || 'adobe', tint(C, k));
  M(g, 0.93); g.quad([x0 + t, y + 0.03, z1 - t], [x1 - t, y + 0.03, z1 - t], [x1 - t, y + 0.03, z0 + t], [x0 + t, y + 0.03, z0 + t], 0.8, 0.8, 0.8, 0.8);
  M(g); for (const [a, b, c, d, s] of [[x0 - e, z1 - t, x1 + e, z1 + e, 'y'], [x0 - e, z0 - e, x1 + e, z0 + t, 'y'], [x0 - e, z0 + t, x0 + t, z1 - t, 'yzZ'], [x1 - t, z0 + t, x1 + e, z1 - t, 'yzZ']]) { g.box(a, y - 0.02, b, c, y + ph, d, s); K.solid(a, b, c, d, y - 0.05, y + ph); }
  if (o.horns !== false) for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const sx = x < (x0 + x1) / 2 ? 1 : -1, sz = z < (z0 + z1) / 2 ? 1 : -1, X = x + sx * t * 0.42, Z = z + sz * t * 0.42; g.lod((G) => { G.like(g); G.boxc(X, y + ph, Z, 0.4, 0.16, 0.4, 'y'); G.boxc(X, y + ph + 0.16, Z, 0.24, 0.17, 0.24, 'y'); }, (G) => { G.like(g); G.cone(X, y + ph, Z, 0.27, 0.42, 4); }); }
  if (o.steps) { const k = Math.max(3, Math.round((x1 - x0) / 0.8)); for (let i = 1; i < k; i++) { const x = lerp(x0, x1, i / k); for (const z of [z1 - t / 2 + e / 2, z0 + t / 2 - e / 2]) { n.mat(o.layer || 'adobe', C); n.boxc(x, y + ph, z, 0.38, 0.14, t + e, 'y'); n.boxc(x, y + ph + 0.14, z, 0.18, 0.13, t + e, 'y'); } } }
  K.solid(x0, z0, x1, z1, y - 0.22, y + 0.03, { floor: true });
  if (o.beams !== false) { n.mat('beam', '#7a5a3a'); const k = Math.max(3, Math.round((x1 - x0) / 0.85)); for (let i = 0; i < k; i++) { const x = lerp(x0, x1, (i + 0.5) / k); for (const s of [1, -1]) { const z = s > 0 ? z1 : z0, e = z + s * 0.26, d = z + s * 0.025, a = x - 0.055 * s, b = x + 0.055 * s; n.quad([a, y - 0.33, d], [b, y - 0.33, d], [b, y - 0.21, d], [a, y - 0.21, d]); f.mat('beam', '#7a5a3a'); f.box(x - 0.055, y - 0.32, Math.min(z, e), x + 0.055, y - 0.21, Math.max(z, e), s > 0 ? 'z' : 'Z'); } } }
  for (const s of [1, -1]) { const x = lerp(x0, x1, s > 0 ? 0.12 : 0.88), z = s > 0 ? z1 : z0; f.mat('beam', '#5f4630'); f.box(x - 0.07, y - 0.02, Math.min(z, z + s * 0.42), x + 0.07, y + 0.06, Math.max(z, z + s * 0.42), ''); }
  return y + ph;
}

/** Венцы сруба: брёвна выходят за углы. */
export function logEnds(near, L, h, f, col) {
  const { hx, hz } = L, z1 = f.zf, z0 = f.zb, R = 0.15, ex = 0.24; near.mat('bark', tint(col, 0.8)); const end = tint(col, 1.45);
  for (let y = f.y0 + R, i = 0; y < f.y1 - 0.05; y += 0.3, i++) for (const sx of [-1, 1]) for (const [z, sz] of [[z1, 1], [z0, -1]]) {
    const a = (i & 1) === 0; if (a) { const X0 = sx * (hx - 0.02), X1 = sx * (hx + ex); near.mat('beam', col); near.beam([X0, y, z - sz * R], [X1, y, z - sz * R], 0.27, 0.27, [0, 1, 0], false); near.mat('beam', end); near.poly(sx > 0 ? [[X1, y - 0.135, z - sz * R + 0.135], [X1, y - 0.135, z - sz * R - 0.135], [X1, y + 0.135, z - sz * R - 0.135], [X1, y + 0.135, z - sz * R + 0.135]] : [[X1, y - 0.135, z - sz * R - 0.135], [X1, y - 0.135, z - sz * R + 0.135], [X1, y + 0.135, z - sz * R + 0.135], [X1, y + 0.135, z - sz * R - 0.135]]); }
    else { const Z0 = z - sz * 0.02, Z1 = z + sz * ex, x = sx * (hx - R); near.mat('beam', col); near.beam([x, y, Z0], [x, y, Z1], 0.27, 0.27, [0, 1, 0], false); near.mat('beam', end); near.poly(sz > 0 ? [[x - 0.135, y - 0.135, Z1], [x + 0.135, y - 0.135, Z1], [x + 0.135, y + 0.135, Z1], [x - 0.135, y + 0.135, Z1]] : [[x + 0.135, y - 0.135, Z1], [x - 0.135, y - 0.135, Z1], [x - 0.135, y + 0.135, Z1], [x + 0.135, y + 0.135, Z1]]); }
  }
}
const HEAD = [[0, -0.1], [0.12, -0.13], [0.3, -0.02], [0.44, 0.02], [0.52, 0.1], [0.44, 0.19], [0.3, 0.17], [0.22, 0.3], [0.1, 0.24], [0, 0.1]]; // профиль конька-дракона
/** Резные причелины, скрещённые над коньком. */
export function crossBoards(K, ax, x0, x1, z0, z1, yE, pitch, end, col, head) {
  const g = K.out.base, n = K.out.near, c = ax === 'x' ? (z0 + z1) / 2 : (x0 + x1) / 2, half = ax === 'x' ? (z1 - z0) / 2 : (x1 - x0) / 2, yR = yE + half * pitch + 0.2, nn = Math.hypot(1, pitch);
  for (const e of [-1, 1]) { const l = (ax === 'x' ? (e > 0 ? x1 : x0) : e > 0 ? z1 : z0) + e * (end + 0.03), P = (s, y, d = 0) => (ax === 'x' ? [l + e * d, y, c + s] : [c + s, y, l + e * d]);
    for (const k of [-1, 1]) { const d = k * 0.035, a = P(-k * 0.5, yR - 0.5 * pitch, d), b = P(k * 0.75 / nn * 1.0, yR + 0.75 / nn * pitch, d); g.mat('beam', col); g.beam(a, b, 0.07, 0.24, [0, 1, 0]);
      if (head) { n.mat('beam', tint(col, 1.25)); n.push(); const q = P(k * 0.7 / nn, yR + 0.7 / nn * pitch, d); n.move(q[0], q[1], q[2]); if (ax === 'x') n.rotY(Math.PI / 2 * (k > 0 ? -1 : 1)); else if (k < 0) n.rotY(Math.PI); n.rotZ(0.55); n.extrude(HEAD.map(([u, v]) => [u * 1.1 - 0.05, v * 1.1]), -0.05, 0.05); n.pop(); } } }
}
/** Дерновая крыша: пучки травы и цветы по скатам. */
export function turfTufts(K, ax, x0, x1, z0, z1, yE, pitch, r) {
  const n = K.out.near, half = ax === 'x' ? (z1 - z0) / 2 : (x1 - x0) / 2, c = ax === 'x' ? (z0 + z1) / 2 : (x0 + x1) / 2, a0 = ax === 'x' ? x0 : z0, a1 = ax === 'x' ? x1 : z1;
  for (let i = 0; i < 26; i++) { const k = r.sign(), s = r.range(0, half + 0.3), l = r.range(a0 - 0.2, a1 + 0.2), y = yE + (half - s) * pitch + 0.27 * Math.hypot(1, pitch), p = ax === 'x' ? [l, y, c + k * s] : [c + k * s, y, l], w = r.range(0.12, 0.24), t = r.next() * 3; n.mat('grass', mixc('#6d8240', '#8d9650', r.next())); for (const q of [t, t + 1.6]) { const u = Math.cos(q) * w, v = Math.sin(q) * w; n.quad2([p[0] - u, p[1] - 0.05, p[2] - v], [p[0] + u, p[1] - 0.05, p[2] + v], [p[0] + u * 0.7, p[1] + w * 1.3, p[2] + v * 0.7], [p[0] - u * 0.7, p[1] + w * 1.3, p[2] - v * 0.7]); } }
}
/** Щит на стене: круглый, с умбоном и росписью. */
export function roundShield(g, c1, c2, R = 0.36) { g.mat('planks', c1); g.push().rotX(Math.PI / 2); g.cyl(0, 0, 0, R, R, 0.045, 14, { bottom: false }); g.pop(); g.mat('planks', c2); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.39, b = a + 0.78, q = R * 0.95; g.poly([[0, 0, 0.052], [Math.cos(a) * q, Math.sin(a) * q, 0.052], [Math.cos((a + b) / 2) * q, Math.sin((a + b) / 2) * q, 0.052], [Math.cos(b) * q, Math.sin(b) * q, 0.052]]); } g.mat('metal', '#6a6d74', { gloss: 0.5 }); g.push().move(0, 0, 0.035); g.hoop(R, 0.05, 0.035, 14); g.pop(); g.blob(0, 0, 0.05, 0.085, 0.085, 0.07, 1, 0, null0); }
const null0 = { range: () => 0 };
/** Оленьи рога на доске. */
export function antlers(g, s = 1) { g.mat('planks', '#5f452e'); g.extrude([[-0.1, -0.18], [0.1, -0.18], [0.13, 0.12], [-0.13, 0.12]], 0, 0.035); g.mat('plain', '#d6c7a4'); for (const k of [-1, 1]) { const P = [[0.04, 0.06], [0.16, 0.2], [0.24, 0.42], [0.2, 0.66]].map(([a, b]) => [k * a * s, b * s, 0.06 + b * 0.14]); for (let i = 1; i < 4; i++) g.beam(P[i - 1], P[i], 0.035 - i * 0.006, 0.035 - i * 0.006); g.beam(P[1], [k * 0.34 * s, 0.3 * s, 0.2], 0.022, 0.022); g.beam(P[2], [k * 0.42 * s, 0.56 * s, 0.18], 0.02, 0.02); } }

/** Наличник, карниз и угловой камень белёных домов. */
export function band(base, P, L, y, h, d, col, layer = 'ashlar') { base.mat(layer, col); boxOn(base, P, -d, y, L + d, y + h, -0.02, d); }
/** Балкон с точёными перилами. */
export function balcony(K, x0, x1, y, z, d, col, stone) {
  const { base, near } = K.out; base.mat('ashlar', stone); base.box(x0, y - 0.16, z - 0.05, x1, y, z + d, 'z'); near.mat('ashlar', tint(stone, 0.92)); for (const x of [x0 + 0.2, (x0 + x1) / 2, x1 - 0.2]) { near.box(x - 0.08, y - 0.42, z, x + 0.08, y - 0.16, z + d * 0.45, 'zY'); near.box(x - 0.08, y - 0.28, z + d * 0.45, x + 0.08, y - 0.16, z + d * 0.8, 'zY'); }
  near.mat('metal', col, { gloss: 0.3 }); const n = Math.round((x1 - x0) / 0.14), H = 0.92, zz = z + d - 0.05; for (let i = 0; i <= n; i++) near.boxc(lerp(x0 + 0.05, x1 - 0.05, i / n), y, zz, 0.022, H, 0.022, 'yY'); for (const x of [x0 + 0.05, x1 - 0.05]) for (let q = 1; q < 6; q++) near.boxc(x, y, z + (d - 0.05) * q / 6, 0.022, H, 0.022, 'yY');
  base.mat('metal', col, { gloss: 0.3 }); base.box(x0, y + H, zz - 0.04, x1, y + H + 0.05, zz + 0.04); for (const x of [x0 + 0.05, x1 - 0.05]) base.box(x - 0.04, y + H, z, x + 0.04, y + H + 0.05, zz, 'z'); K.solid(x0, z, x1, z + d, y - 0.16, y, { floor: true }); K.solid(x0, zz - 0.05, x1, zz + 0.05, y, y + H); for (const x of [x0 + 0.05, x1 - 0.05]) K.solid(x - 0.05, z, x + 0.05, zz, y, y + H);
}
void Geom;
