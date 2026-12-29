import { FACES } from './faces.js';
import { lerp, TAU } from '../../../core/math.js';
import { EM, mixc, tint } from '../../city/kit.js';
import { antlers } from '../../city/styles.js';
import { PI, wood, plank, shingle, copper, flat, stone, barkM, face, leafPts, rimLeaf, carvedLeaf, tuft, cushion, bough, GOLD } from './wood.js';

// Крыши Листенхольма. Крыша-лист: скаты выгнуты, конёк на торцах задран носом. Нора: купол земли с травой.

const Q = [0, 0.2, 0.46, 0.74, 1], prof = (q) => (q <= 1 ? (1 - q) * 0.55 + (1 - q) * (1 - q) * 0.45 : -0.44 * (q - 1));
const wallMat = (h, k) => (g) => (k === 'shake' ? g.mat('shingle', h.logs) : k === 'timber' || k === 'plaster' ? g.mat('plaster', tint(h.plaster, 1.03)) : g.mat('planks', k === 'stone' ? mixc(h.beam, '#a08060', 0.5) : h.logs, { rot: 1 }));

/** Окошко-лист во фронтоне. */
export function leafWindow(K, P, v, w, h, frame, r) {
  const { near, far, glass } = K.out, p = leafPts(w, h, 5), rnd = r.int(140, 255), T = (d) => p.map(([x, y]) => P(x, v + y, d)); glass.mat('plain', '#fff', { rnd }); glass.poly(T(0.025)); flat(near, '#15110e', { ao: 0.3 }); near.poly(T(0.008)); far.mat('plain', '#2a3038', { em: EM.window, rnd, gloss: 0.35 }); far.poly(T(0.03));
  wood(near, frame); rimLeaf(near, p, (a, b, d) => P(a, v + b, d), 0.075, 0.06, h * 0.5); const F = near.fine || near; wood(F, frame, 0.9); F.quad(P(-0.016, v + 0.02, 0.045), P(0.016, v + 0.02, 0.045), P(0.012, v + h - 0.03, 0.045), P(-0.012, v + h - 0.03, 0.045)); for (const e of [-1, 1]) for (let i = 1; i < 4; i++) { const y = v + h * i * 0.21, a = e * w * 0.42 * Math.sin(PI * (i * 0.21 + 0.14)), q = [P(0, y, 0.042), P(a, y + h * 0.13, 0.042), P(a, y + h * 0.13 + 0.022, 0.042), P(0, y + 0.022, 0.042)]; F.poly(e > 0 ? q : q.reverse()); }
}

export function leafRoof(K, h, L, zf, r, env) {
  const { base, near } = K.out, fine = near.fine || near, { hx, hz } = L, z0 = -hz, z1 = zf, zAx = h.gableFront, yE = L.top, c = zAx ? 0 : (z0 + z1) / 2, half = zAx ? hx : (z1 - z0) / 2, a0 = zAx ? z0 : -hx, a1 = zAx ? z1 : hx, ov = h.eave ?? 0.55, end = h.verge ?? 0.55, H = half * h.pitch * (h.tall || 1.12), eq = 1 + ov / half, qs = [...Q, eq], up = 0.2, col = h.roofCol, turf = h.roof === 'grass';
  const S = zAx ? (s, y, l) => [c + s, y, l] : (s, y, l) => [l, y, c + s], N = zAx ? (s, y, l) => [s, y, l] : (s, y, l) => [l, y, s], Y = (q) => yE + H * prof(q), nose = (q) => 0.34 * (h.prow ?? 1) * Math.pow(Math.max(0, 1 - q), 1.5), ends = (q) => end * (1.45 - 0.7 * Math.min(1, q));
  const rows = [0, 1, 2, 3, 4], at = (i, q) => (i === 0 ? a0 - ends(q) : i === 1 ? a0 + 0.25 : i === 2 ? (a0 + a1) / 2 : i === 3 ? a1 - 0.25 : a1 + ends(q)), lift = (i, q) => (i === 0 || i === 4 ? nose(q) : i === 2 ? -0.07 * (1 - q) : 0);
  const top = (e, i, q) => S(e * q * half, Y(q) + up + lift(i, q), at(i, q)), bot = (e, i, q) => S(e * q * half, Y(q) + 0.05 + lift(i, q), at(i, q)), ao = (q) => 0.8 + 0.2 * (1 - Math.min(1, q));
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
    const a = qs[j], b = qs[j + 1]; if (turf) base.mat('grass', tint(col, 0.94 + ((i * 3 + j) % 3) * 0.05), { scale: 1.8 }); else shingle(base, col, 0.95 + ((i + j * 2) % 3) * 0.04); face(base, [top(e, i, a), top(e, i, b), top(e, i + 1, b), top(e, i + 1, a)], N(e * 0.6, 0.8, 0), [ao(a), ao(b), ao(b), ao(a)]);
    if (i === 0 || i === 3 || j === 4) { plank(base, h.beam, 1.1, 0.5); const u = j === 4 && i > 0 && i < 3 ? 0.985 : a; face(base, [bot(e, i, u), bot(e, i, b), bot(e, i + 1, b), bot(e, i + 1, u)], N(-e * 0.6, -0.8, 0)); }
  }
  // причелины по торцам и доска по свесу
  const trim = tint(h.beam, 1.45); for (const [i, d] of [[0, -1], [4, 1]]) for (const e of [-1, 1]) for (let j = 0; j < 5; j++) { const a = qs[j], b = qs[j + 1], A = top(e, i, a), B = top(e, i, b), C = bot(e, i, b), D = bot(e, i, a); C[1] -= 0.1; D[1] -= 0.1; wood(base, trim); face(base, [A, B, C, D], N(0, 0, d)); wood(fine, trim, 0.7); const o = zAx ? [0, 0, -d * 0.05] : [-d * 0.05, 0, 0]; face(fine, [C, D, [D[0] + o[0], D[1] + 0.02, D[2] + o[2]], [C[0] + o[0], C[1] + 0.02, C[2] + o[2]]], N(0, -1, 0)); }
  wood(base, trim, 0.9); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) face(base, [top(e, i, eq), top(e, i + 1, eq), bot(e, i + 1, eq), bot(e, i, eq)], N(e, 0, 0));
  // мауэрлат: закрывает щель между верхом стены и скатом
  wood(base, h.beam, 1.05); for (const e of [-1, 1]) for (let i = 1; i < 3; i++) { const u = e * half * 0.99, l0 = i === 1 ? a0 : at(2, 1), l1 = i === 1 ? at(2, 1) : a1, y1 = Y(0.99) + 0.12; face(base, [S(u, yE - 0.06, l0), S(u, yE - 0.06, l1), S(u, y1, l1), S(u, y1, l0)], N(e, 0, 0)); }
  // конёк: жёлоб с мхом
  if (turf) base.mat('grass', tint(col, 0.86)); else shingle(base, col, 0.8); for (let i = 0; i < 4; i++) { const p = top(1, i, 0), q = top(1, i + 1, 0); base.beam([p[0], p[1] + 0.01, p[2]], [q[0], q[1] + 0.01, q[2]], 0.26, 0.13); }
  const n = turf ? 24 : h.perch ? 9 : 15; for (let k = 0; k < n; k++) { const e = r.sign(), q = turf ? r.range(0.02, 1.05) : r.chance(0.5) ? r.range(0, 0.06) : r.range(0.7, 1.08), l = r.range(a0 - 0.2, a1 + 0.2), p = S(e * q * half, Y(q) + up - 0.02, l); if (turf) tuft(near, p[0], p[1], p[2], r.range(0.12, 0.26), r, tint(col, 1.1)); else cushion(near, p[0], p[1], p[2], r.range(0.12, 0.3), r); }
  // фронтоны
  const M = wallMat(h, h.floors > 1 ? h.high : h.low), cm = (z1 + z0) / 2; for (const s of [1, -1]) {
    const free = zAx ? (s > 0 ? true : L.backFree) : L.sideFree[s], P = zAx ? (u, v, d) => [u * s, yE + v, (s > 0 ? z1 : z0) + d * s] : (u, v, d) => [s * (hx + d), yE + v, cm - u * s], E = (q) => H * prof(q) + 0.07, B = [[0, -0.02], [half, -0.02], ...[...Q].reverse().slice(0, 4).map((q) => [q * half, E(q)]), [0, E(0) + 0.06], ...Q.slice(1).map((q) => [-q * half, E(q)]), [-half, -0.02]]; M(base); base.poly(B.map(([u, v]) => P(u, v, -0.012))); if (!free) continue;
    // обвязка: тёмный брус снизу, вдоль скатов резная доска
    wood(base, h.beam, 1.15); base.quad(P(-half, -0.1, 0.066), P(half, -0.1, 0.066), P(half, 0.1, 0.066), P(-half, 0.1, 0.066)); wood(fine, h.beam, 0.8); fine.quad(P(-half, 0.1, 0.066), P(half, 0.1, 0.066), P(half, 0.1, 0), P(-half, 0.1, 0)); const k0 = 0.96, k1 = 0.8; wood(near, h.beam, 1.25); for (const e of [-1, 1]) for (let j = 0; j < 4; j++) { const a = Q[j], b = Q[j + 1], q = [P(e * a * half * k0, E(a) - 0.1, 0.04), P(e * b * half * k0, Math.max(0.1, E(b) - 0.1), 0.04), P(e * b * half * k1, Math.max(0.1, E(b) - 0.12), 0.04), P(e * a * half * k1, E(a) - 0.4, 0.04)]; near.poly(e > 0 ? q : q.slice().reverse()); }
    const big = H > 2.3; if (h.face && s > 0) { K.hzRoof = z1; K.yERoof = yE; FACES[h.face](near, P, H, half, h, K); } else if (big && (s > 0 || !zAx || r.chance(0.6))) leafWindow(K, P, 0.42, 0.72, 1.15, tint(h.beam, 1.6), r); else { near.push(); const o = P(0, 0.4, 0.045), w = P(1, 0.4, 0.045); near.move(...o).rotY(Math.atan2(-(w[2] - o[2]), w[0] - o[0])); carvedLeaf(near, 0.6, 0.9, h.rich > 0.6 ? GOLD : '#a07c4c'); near.pop(); }
    if (big && (h.antler || h.big) && !(h.face && s > 0)) { near.push(); const o = P(0, 1.85, 0.03), w = P(1, 1.85, 0.03); near.move(...o).rotY(Math.atan2(-(w[2] - o[2]), w[0] - o[0])); antlers(near, h.big ? 1.3 : 0.9); near.pop(); }
    // под носом конька висит резной жёлудь
    { const p = bot(1, s > 0 ? 4 : 0, 0), d = s > 0 ? -0.18 : 0.18, x = zAx ? p[0] : p[0] + d, z = zAx ? p[2] + d : p[2]; wood(near, h.beam, 1.3); near.cyl(x, p[1] - 0.34, z, 0.035, 0.035, 0.36, 5, { top: false }); near.cyl(x, p[1] - 0.44, z, 0.1, 0.08, 0.1, 7, { bottom: true }); wood(near, '#a8813f'); near.cyl(x, p[1] - 0.62, z, 0.02, 0.085, 0.18, 7, { smooth: true, top: false }); }
  }
  // труба: у деревянных домиков медная, у прочих каменная
  if (!h.nochim) {
  const cx = -L.S * (hx - 0.24 - (h.pipe ? 0.36 : 0.3)), cz = L.hearth.z, q = Math.abs((zAx ? cx : cz - c) / half), yr = Y(q) + up, topY = Math.max(yr + 1.1, h.pipe ? yE + H * 0.72 + 0.9 : yE + H * 0.8 + 0.8); let ty = topY;
  if (h.pipe) { copper(base, 0.9); base.cyl(cx, yE + 0.02, cz, 0.15, 0.14, topY - yE, 8, { smooth: true }); copper(near); for (const y of [yr + 0.3, topY - 0.12]) near.cyl(cx, y, cz, 0.17, 0.17, 0.05, 8); near.cyl(cx, topY + 0.16, cz, 0.3, 0.02, 0.2, 8, { bottom: true, top: false }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; near.beam([cx + Math.sin(a) * 0.12, topY, cz + Math.cos(a) * 0.12], [cx + Math.sin(a) * 0.16, topY + 0.18, cz + Math.cos(a) * 0.16], 0.02, 0.02); } ty += 0.3; }
  else { stone(base, 1, 1, h.stone); base.boxc(cx, yE + 0.02, cz, 0.68, topY - yE, 0.78, 'yY'); base.mat('ashlar', tint(h.stone, 1.12)); base.boxc(cx, topY, cz, 0.84, 0.12, 0.94); flat(near, '#241f1b'); near.boxc(cx, topY + 0.12, cz, 0.36, 0.012, 0.46, 'y'); for (let i = 0; i < 3; i++) tuft(near, cx + r.range(-0.36, 0.36), topY + 0.12, cz + r.sign() * 0.4, 0.09, r); ty += 0.2; }
  K.solid(cx - 0.32, cz - 0.38, cx + 0.32, cz + 0.38, yE + 0.02, topY + 0.1); if (env.smoke && !h.quiet) env.smoke.push({ x: h.rect.wx(cx, cz), y: h.y + ty, z: h.rect.wz(cx, cz), h, rate: r.range(0.4, 0.8), ...(h.pipe ? { size: 0.7 } : {}) });
  }
  // опоры скатов: ломаная из трёх наклонных плит на сторону
  if (env.col && h.rect.r !== undefined) { const len = (a1 - a0) / 2 + end * 0.8, mid = (a0 + a1) / 2; for (const e of [-1, 1]) for (const [a, b] of [[0, 0.46], [0.46, 1], [1, eq]]) { const u = e * (a + b) / 2 * half, w = (b - a) / 2 * half, x = zAx ? c + u : mid, z = zAx ? mid : c + u, rr = zAx ? (e > 0 ? -PI / 2 : PI / 2) : e > 0 ? PI : 0; ramp(K, env, h, x, z, len, w, rr, Y(b) + up, Y(a) + up); } }
  h.roofYE = yE; if (h.trim?.roof) h.trim.roof(K, h, L, zf, r, env, { H, half, zAx, c, a0, a1 }); return yE + H + up + 0.34;
}
/** Наклонная опора в осях дома: rr — куда поднимается (по местной +Z), ya снизу, yb сверху. */
export function ramp(K, env, h, x, z, hx, hz, rr, ya, yb, th = 0.3) { const R = h.rect, q = new R.constructor(R.wx(x, z), R.wz(x, z), hx, hz + 0.02, R.r + rr); env.col.ramp(q, h.y + ya, h.y + yb, { th }); }

/** Норный дом: дёрн по кровле, лоб из брёвен, по бокам камень и корни. */
export function mound(K, h, L, zf, r, env) {
  const { base, near } = K.out, { hx, hz } = L, T = L.top, W = hx + 2.6, B = -hz - 3.4, F = hz + 0.5, nu = 12, nv = 8, gy = (u, v) => env.gy(h.rect.wx(u, v), h.rect.wz(u, v)) - h.y, brow = (u) => T + 0.42 + 0.62 * Math.cos(Math.min(1, Math.abs(u) / (hx + 0.5)) * PI / 2);
  const dome = (u, v) => { const a = Math.abs(u), k = a < hx + 0.35 ? 1 : Math.max(0, 1 - (a - hx - 0.35) / 2.1), b = v > -hz - 0.3 ? 1 : Math.max(0, 1 - (-hz - 0.3 - v) / 3), t = brow(u) + 0.2 * Math.sin(u * 1.3 + v) * 0.4; return lerp(-0.6, t, Math.pow(k, 0.72) * Math.pow(b, 0.6)); }, y = (u, v) => Math.max(gy(u, v) - 0.06, dome(u, v)), U = (i) => -W + 2 * W * i / nu, V = (j) => lerp(F, B, j / nv);
  // спина холма: гладкая трава
  const X = []; for (let j = 0; j <= nv; j++) { const row = []; for (let i = 0; i <= nu; i++) row.push([U(i), y(U(i), V(j)), V(j)]); X.push(row); } base.mat('grass', h.roofCol, { scale: 1.8 }); const s0 = base.n; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = X[j][i], a = X[j][Math.max(0, i - 1)], b = X[j][Math.min(nu, i + 1)], c = X[Math.max(0, j - 1)][i], d = X[Math.min(nv, j + 1)][i], ax = b[0] - a[0], ay = b[1] - a[1], dz = d[2] - c[2], dy = d[1] - c[1]; base.vert(p[0], p[1], p[2], ay * dz, -ax * dz, ax * dy * 1, p[0], p[2], 0.9); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = s0 + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1; base.tri3(a, b, c); base.tri3(a, c, d); }
  // лоб: брёвна над дверью, по бокам дикий камень до земли
  for (let i = 0; i < nu; i++) { const u0 = U(i), u1 = U(i + 1), y0 = y(u0, F), y1 = y(u1, F), in0 = Math.abs((u0 + u1) / 2) < hx; if (in0) { wood(base, h.beam, 1.1, 0.8); base.quad([u0, T - 0.02, F], [u1, T - 0.02, F], [u1, y1, F], [u0, y0, F]); wood(base, h.beam, 0.8, 0.6); base.quad([u0, T - 0.02, hz], [u1, T - 0.02, hz], [u1, T - 0.02, F], [u0, T - 0.02, F]); } else { const g0 = Math.min(gy(u0, F), y0) - 0.3, g1 = Math.min(gy(u1, F), y1) - 0.3; if (y0 - g0 < 0.32 && y1 - g1 < 0.32) continue; stone(base, 0.95, 0.9, h.stone); base.quad([u0, g0, F], [u1, g1, F], [u1, y1, F], [u0, y0, F]); } }
  for (const e of [-1, 1]) { stone(base, 0.9, 0.85, h.stone); const a = [e * hx, -0.7, F], b = [e * hx, -0.7, hz - 0.05], c = [e * hx, T, hz - 0.05], d = [e * hx, T, F]; face(base, [a, b, c, d], [-e, 0, 0]); }
  // навес из корней, трава свисает с края
  for (const e of [-1, 1]) { barkM(near, '#6f5a43'); bough(near, [[e * (hx + 0.5), -0.2, F + 0.16, 0.2], [e * (hx + 0.1), 1.3, F + 0.14, 0.17], [e * (hx - 0.3), T + 0.05, F + 0.12, 0.14], [e * hx * 0.45, T + 0.52, F + 0.1, 0.12], [0, T + 0.62, F + 0.09, 0.1]], 6); barkM(K.out.far, '#6f5a43'); bough(K.out.far, [[e * (hx + 0.4), -0.2, F + 0.12, 0.18], [e * (hx - 0.3), T + 0.05, F + 0.1, 0.14], [0, T + 0.6, F + 0.08, 0.1]], 4); }
  for (let i = 0; i < 30; i++) { const u = r.range(-W * 0.85, W * 0.85), v = i < 14 ? F - 0.05 : r.range(B * 0.8, F); tuft(near, u, y(u, v), v, r.range(0.1, 0.22), r, h.roofCol); }
  // труба торчит из травы
  const cx = -L.S * (hx - 0.6), cz = L.hearth.z, yr = y(cx, cz), ty = yr + 1.15; stone(base, 1, 1, h.stone); base.cyl(cx, yr - 0.4, cz, 0.42, 0.32, 1.45, 8, { smooth: true }); flat(near, '#241f1b'); near.cyl(cx, ty - 0.1, cz, 0.2, 0.2, 0.015, 8); if (env.smoke) env.smoke.push({ x: h.rect.wx(cx, cz), y: h.y + ty + 0.2, z: h.rect.wz(cx, cz), h, rate: r.range(0.4, 0.8) }); K.solidC(cx, cz, 0.36, yr - 0.3, ty);
  // по норе можно пройти сверху: плита над комнатой и скаты по бокам
  K.solid(-hx - 0.3, -hz - 0.4, hx + 0.3, F, T + 0.3, T + 0.62, { floor: true }); for (const e of [-1, 1]) { ramp(K, env, h, e * (hx + 1.35), -0.2, hz + 0.4, 1.1, e > 0 ? -PI / 2 : PI / 2, 0.1, T + 0.56, 0.6); K.solid(Math.min(e * hx, e * (hx + 0.3)), -hz, Math.max(e * hx, e * (hx + 0.3)), F, -0.5, T + 0.3); K.solid(Math.min(e * hx, e * (hx + 1.2)), F - 0.35, Math.max(e * hx, e * (hx + 1.2)), F, -0.5, 1.7); }
  return y(0, 0) + 0.2;
}
