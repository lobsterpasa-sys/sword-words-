import { Rect, TAU, lerp } from '../../core/math.js';
import { Kit, tint } from '../city/kit.js';

// Простые постройки, в которые можно войти: стены с двух сторон, пол, крыша, дверь, окна. Комната — часть улицы, без отдельной сцены.

/** Высота пола: чуть выше самой высокой точки под стенами. */
export const levelOf = (env, rect, up = 0.12) => { const ys = [...rect.corners(), [rect.x, rect.z]].map(([a, b]) => env.gy(a, b)); return { hi: Math.max(...ys) + up, lo: Math.min(...ys) }; };
const M = (a) => (typeof a === 'function' ? a : (g) => g.mat(...a));

/**
 * o: x, z, ry, hx, hz — место; H — высота стен; wall, inner, floor, foot, ceil — материалы (['logs', '#…'] или функция);
 * door {at, w, h, color, title}; win [{ s: 'f|r|b|l', at, v, w, h, glass }]; roof { kind: gable|flat|shed|none, axis, layer, color, pitch, over, end }.
 */
export function hut(env, o) {
  const { x, z, ry = 0, hx, hz, H = 2.4, r } = o, t = o.t ?? 0.2, rect = new Rect(x, z, hx, hz, ry), L = levelOf(env, rect, o.up ?? 0.12), y = o.y ?? L.hi, out = env.sinks(x, z), room = out.room, K = new Kit({ rect, y, out, inn: room, col: env.col, lights: env.lights, acts: env.acts, rng: r }), g = out.base, low = Math.min(L.lo - y - 0.8, -0.6);
  const wall = M(o.wall), inner = M(o.inner || o.wall), D = o.door === null ? null : { at: 0, w: 0.98, h: 2.02, s: 'f', ...o.door }, sides = { f: [[-hx, hz], [hx, hz]], r: [[hx, hz], [hx, -hz]], b: [[hx, -hz], [-hx, -hz]], l: [[-hx, -hz], [-hx, hz]] }, U = { f: (a) => a + hx, r: (a) => hz - a, b: (a) => hx - a, l: (a) => a + hz };
  M(o.foot || ['rubble', o.stone || '#978d80'])(g); g.box(-hx - 0.09, low, -hz - 0.09, hx + 0.09, -0.02, hz + 0.09, 'y', 0.7); K.solid(-hx - 0.09, -hz - 0.09, hx + 0.09, hz + 0.09, low, 0, { floor: true });
  M(o.floor || ['planks', '#8d6c48'])(room); room.quad([-hx, 0, hz], [hx, 0, hz], [hx, 0, -hz], [-hx, 0, -hz], 0.8, 0.8, 0.8, 0.8);
  const W = {}; for (const s of 'frbl') {
    const [a, b] = sides[s], holes = []; if (D && D.s === s) holes.push({ u: U[s](D.at) - D.w / 2, v: 0, w: D.w, h: D.h, kind: D.open ? 'open' : 'door', arch: D.arch }); for (const q of o.win || []) if (q.s === s) { const w = q.w || 0.7; holes.push({ u: U[s](q.at || 0) - w / 2, v: q.v ?? 1.0, w, h: q.h || 0.75, kind: q.glass === false ? 'open' : 'win', arch: q.arch, src: q }); }
    if (o.skip?.includes(s)) continue; W[s] = K.wall(a, b, 0, H, { t, out: wall, inn: inner, holes, trim0: t, trim1: t, force: true, jamb: M(o.jamb || ['beam', '#5b4230']) }); for (const h of holes) if (h.kind === 'win') K.window(W[s], h, { frame: o.frame || '#5b4230', inFrame: o.frame || '#6d5138', t, lattice: h.w > 0.5, shutters: h.src.shutters || o.shutters, sill: o.sill, sillMat: o.sillMat ? M(o.sillMat) : undefined });
  }
  const R = o.roof || {}, kind = R.kind || 'gable', ax = R.axis || (hx > hz ? 'x' : 'z'), pt = R.pitch ?? 0.85, ceil = M(o.ceil || ['planks', '#7d6146']), beam = o.beam || '#5b4230'; let top = H;
  if (kind === 'gable') {
    K.gable(-hx, hx, -hz, hz, H, pt, { axis: ax, layer: R.layer || 'thatch', color: R.color || '#a08a58', over: R.over ?? 0.5, end: R.end ?? 0.42, sag: R.sag }); for (const s of [-1, 1]) K.pediment(ax, s, -hx, hx, -hz, hz, H, pt, R.gable ? M(R.gable) : wall);
    const w = ax === 'x' ? hz : hx, l = ax === 'x' ? hx : hz, S = ax === 'x' ? (s, v, q) => [q, v, s] : (s, v, q) => [s, v, q], e = 0.03, q = room; top = H + w * pt; // изнанка крыши и фронтонов
    ceil(q); for (const k of [-1, 1]) { const p = [S(0, top - e, -l), S(0, top - e, l), S(k * w, H - e, l), S(k * w, H - e, -l)]; q.ao(0.62); q.poly((k > 0) === (ax === 'z') ? p : p.reverse()); } for (const k of [-1, 1]) { const p = [S(-w + t, H, k * (l - t)), S(w - t, H, k * (l - t)), S(0, top - t * pt, k * (l - t))]; inner(q); q.ao(0.72); q.poly((k > 0) === (ax === 'z') ? p.reverse() : p); } q.ao(1);
    q.mat('beam', beam); const n = Math.max(1, Math.round(l * 2 / 2)); for (let i = 1; i < n; i++) { const a = lerp(-l, l, i / n); q.beam(S(-w + t, H - 0.02, a), S(w - t, H - 0.02, a), 0.15, 0.17); q.beam(S(0, H, a), S(0, top - 0.1, a), 0.11, 0.11, [1, 0, 0]); for (const k of [-1, 1]) q.beam(S(k * (w - t), H - 0.05, a), S(0, top - 0.12, a), 0.1, 0.1); } q.beam(S(0, top - 0.09, -l + t), S(0, top - 0.09, l - t), 0.13, 0.15);
    K.solid(-hx, -hz, hx, hz, H + Math.min(0.9, w * pt * 0.3), top - 0.2);
  } else if (kind === 'flat') {
    const p = R.parapet ?? 0.5, m = M(R.layer ? [R.layer, R.color] : o.wall); top = H + p; m(g); g.box(-hx, H, -hz, hx, H + 0.25, hz, 'yY'); m(g); g.quad([-hx, H + 0.25, hz], [hx, H + 0.25, hz], [hx, H + 0.25, -hz], [-hx, H + 0.25, -hz], 0.85, 0.85, 0.85, 0.85); for (const [a, b, c, d] of [[-hx, hz - 0.2, hx, hz], [-hx, -hz, hx, -hz + 0.2], [-hx, -hz + 0.2, -hx + 0.2, hz - 0.2], [hx - 0.2, -hz + 0.2, hx, hz - 0.2]]) { g.box(a, H + 0.25, b, c, H + p, d, 'y'); K.solid(a, b, c, d, H, H + p); } K.solid(-hx, -hz, hx, hz, H, H + 0.25, { floor: true });
    ceil(room); room.ao(0.6); room.quad([-hx, H - 0.02, -hz], [hx, H - 0.02, -hz], [hx, H - 0.02, hz], [-hx, H - 0.02, hz]); room.ao(1); room.mat('beam', beam); const n = Math.max(2, Math.round((ax === 'x' ? hx : hz) * 2 / 0.75)); for (let i = 1; i < n; i++) { const a = lerp(ax === 'x' ? -hx : -hz, ax === 'x' ? hx : hz, i / n); if (ax === 'x') room.beam([a, H - 0.1, -hz], [a, H - 0.1, hz], 0.12, 0.14); else room.beam([-hx, H - 0.1, a], [hx, H - 0.1, a], 0.12, 0.14); if (R.ends !== false) { out.near.mat('beam', beam); for (const k of [-1, 1]) { const f = ax === 'x' ? [[a, H - 0.12, k * hz], [a, H - 0.12, k * (hz + 0.3)]] : [[k * hx, H - 0.12, a], [k * (hx + 0.3), H - 0.12, a]]; out.near.beam(...f, 0.12, 0.13); } } }
  } else if (kind === 'shed') {
    const h1 = H + (ax === 'z' ? hz : hx) * 2 * pt, ov = R.over ?? 0.4, P = (a, s) => (ax === 'z' ? [a, H + (s + hz) * pt, s] : [s, H + (s + hx) * pt, a]), w = ax === 'z' ? hx : hz, l = ax === 'z' ? hz : hx, T = 0.12, q = [P(-w - ov, l + ov), P(w + ov, l + ov), P(w + ov, -l - ov), P(-w - ov, -l - ov)], up = (p) => [p[0], p[1] + T, p[2]]; top = h1; const face = (G, p, f) => G.poly(f ? p.slice().reverse() : p), f = ax !== 'z'; M([R.layer || 'planks', R.color || '#7a6248'])(g); face(g, q.map(up), f); ceil(g); g.ao(0.6); face(g, q, !f); g.ao(1); g.mat('beam', beam); for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; face(g, [a, b, up(b), up(a)], f); }
    wall(g); const c = ax === 'z' ? [[[-hx, H, hz], [-hx, H, -hz], [-hx, h1, hz]], [[hx, H, -hz], [hx, H, hz], [hx, h1, hz]]] : [[[-hx, H, -hz], [hx, H, -hz], [hx, h1, -hz]], [[hx, H, hz], [-hx, H, hz], [hx, h1, hz]]]; for (const a of c) { g.poly(a); g.poly(a.slice().reverse()); }
  }
  if (D && !D.open) { const [a, b] = D.s === 'f' ? [[D.at, hz], 0] : D.s === 'b' ? [[D.at, -hz], Math.PI] : D.s === 'r' ? [[hx, D.at], Math.PI / 2] : [[-hx, D.at], -Math.PI / 2], c = Math.cos(b), s = Math.sin(b), X = a[0] - c * D.w / 2 - s * 0.13, Z = a[1] + s * D.w / 2 - c * 0.13; env.doors.push({ x: rect.wx(X, Z), z: rect.wz(X, Z), y, yaw: ry + b, w: D.w, h: D.h, color: D.color || '#6d4a2e', style: 0, sw: 1, cx: rect.wx(...a), cz: rect.wz(...a), title: D.title || o.title, public: o.public ?? true, own: o.own }); }
  if (D && o.steps !== false) { const [a, b, n] = D.s === 'f' ? [D.at, hz, [0, 1]] : D.s === 'b' ? [D.at, -hz, [0, -1]] : D.s === 'r' ? [hx, D.at, [1, 0]] : [-hx, D.at, [-1, 0]], G = (k) => env.gy(rect.wx(a + n[0] * k, b + n[1] * k), rect.wz(a + n[0] * k, b + n[1] * k)) - y, m = Math.min(6, Math.max(1, Math.ceil(-G(0.8) / 0.2))); for (let i = 0; i < m; i++) { const d0 = 0.09 + i * 0.32, d1 = d0 + 0.36, v = -0.03 - (i + (m > 1 ? 1 : 0)) * 0.19 + (m > 1 ? 0.03 : 0), e = D.w / 2 + 0.22; out.near.mat('ashlar', o.stone || '#a39b8d'); const X0 = n[0] ? a + n[0] * d0 : a - e, X1 = n[0] ? a + n[0] * d1 : a + e, Z0 = n[1] ? b + n[1] * d0 : b - e, Z1 = n[1] ? b + n[1] * d1 : b + e; out.near.box(Math.min(X0, X1), v - 0.5, Math.min(Z0, Z1), Math.max(X0, X1), v, Math.max(Z0, Z1), 'y'); K.solid(Math.min(X0, X1), Math.min(Z0, Z1), Math.max(X0, X1), Math.max(Z0, Z1), v - 0.6, v, { floor: true }); } }
  if (o.bare !== false) env.city.bare.push(rect); env.city.roofs.push({ rect: new Rect(x, z, hx - t, hz - t, ry), y: y + H - 0.1, top: y + top }); env.plan.taken.push(rect);
  /** Предмет в комнате: спинкой к −Z, лицом к +Z, как у мебели. */
  const put = (a, b, q, fn, v = 0) => { room.push().move(a, v + 0.005, b); if (q) room.rotY(q); fn(room); room.pop(); };
  return { K, rect, y, H, top, hx, hz, t, g, room, near: out.near, fine: out.fine, cloth: out.cloth, base: g, r, W, env, put, xi: hx - t, zi: hz - t,
    lamp: (a, v, b, k = {}) => env.lights.push({ fire: true, x: rect.wx(a, b), y: y + v, z: rect.wz(a, b), r: 7, k: 0.7, c: [1.9, 1.0, 0.42], ...k }), flame: (a, v, b, s = 0.075, k = {}) => env.flames.push({ x: rect.wx(a, b), y: y + v, z: rect.wz(a, b), s, ...k }), smoke: (a, v, b, k = {}) => env.smoke.push({ x: rect.wx(a, b), y: y + v, z: rect.wz(a, b), ...k }), done: () => K.done() };
}

/** Круглая постройка: юрта, башенка, ротонда. Возвращает точки кольца. */
export const ring = (R, y, n, ph = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + ph; return [Math.sin(a) * R, y, Math.cos(a) * R]; });
/** Поверхность вращения снаружи (или изнутри) по профилю [[r, y], …]. */
export function turn(g, prof, n, o = {}) { const ph = o.ph || 0, c = o.c || [0, 0]; for (let k = 1; k < prof.length; k++) { const A = ring(prof[k - 1][0], prof[k - 1][1], n, ph), B = ring(prof[k][0], prof[k][1], n, ph); if (o.mat) o.mat(g, k); for (let i = 0; i < n; i++) { if (o.skip?.(i, k)) continue; const j = (i + 1) % n, q = [A[i], A[j], B[j], B[i]].map(([x, y, z]) => [x + c[0], y, z + c[1]]); if (prof[k][0] < 0.001) q.pop(); if (prof[k - 1][0] < 0.001) q.splice(1, 1); g.poly(o.inner ? q.reverse() : q); } } }
export { tint };
