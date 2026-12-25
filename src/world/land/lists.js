import { RNG } from '../../core/rng.js';
import { Rect, TAU, lerp } from '../../core/math.js';
import { Kit, tint } from '../city/kit.js';
import * as P from '../city/props.js';
import * as F from '../city/furniture.js';
import { throne } from '../city/castle.js';

// Ристалище: поле с барьером, трибуны под полосатыми навесами, шатры рыцарей, манекены и мишени.

const RED = '#9c2f2c', GOLD = '#d3a945', CREAM = '#efe4cd', WOOD = '#8a6844', DARK = '#5b4230';
export const HERALD = [['#9c2f2c', '#d3a945'], ['#2f5a86', '#efe4cd'], ['#3f6e46', '#e2b64a'], ['#6a3b6e', '#efe4cd'], ['#c2683a', '#33353a'], ['#33353a', '#efe4cd']];

export function lists(env, p) {
  const { plan, col } = env, s = plan.site, cx = p.x - s.x, cz = p.z - s.z, y = env.gy(cx, cz), r = new RNG('ристалище' + plan.geo.seedStr), R = new Rect(cx, cz, 44, 34, 0);
  const at = (x, z, hx = 4, hz = 4, ry = 0) => { const rect = new Rect(cx + x, cz + z, hx, hz, ry), out = env.sinks(rect.x, rect.z); return new Kit({ rect, y: env.gy(rect.x, rect.z), out, col, acts: env.acts, lights: env.lights, rng: r }); };
  plan.geo.patches.push({ x: p.x, z: p.z, hx: 36, hz: 11.5, r: 0, soft: 3, kind: 'sand' }, { x: p.x - 45, z: p.z, hx: 9, hz: 4, r: 0, soft: 3, kind: 'dirt' });
  // барьер посередине: щиты цветов домов
  for (let k = 0; k < 6; k++) { const x = -22.5 + k * 9, K = at(x, 0, 4.5, 0.2), g = K.out.base, N = K.out.near; for (let i = 0; i < 6; i++) { const u0 = -4.5 + i * 1.5; g.mat('planks', i % 2 ? CREAM : HERALD[k][0]); g.box(u0, 0.12, -0.05, u0 + 1.5, 1.3, 0.05, 'xXyY'); } g.mat('beam', DARK); for (const u of [-4.5, 0, 4.5]) g.boxc(u, -0.3, 0, 0.16, 1.75, 0.16, 'y'); g.box(-4.5, 1.3, -0.09, 4.5, 1.4, 0.09, 'xX'); N.push().move(-2.2, 0.72, 0.06); F.shieldDeco(N, HERALD[k][0], HERALD[k][1], 1.1); N.pop(); N.push().move(2.2, 0.72, -0.06).rotY(Math.PI); F.shieldDeco(N, HERALD[k][0], HERALD[k][1], 1.1); N.pop(); K.solid(-4.5, -0.09, 4.5, 0.09, -0.5, 1.4); K.done(); }
  // ограда поля
  const seg = (x0, z0, x1, z1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 9)); for (let i = 0; i < n; i++) { const a = [lerp(x0, x1, i / n), lerp(z0, z1, i / n)], b = [lerp(x0, x1, (i + 1) / n), lerp(z0, z1, (i + 1) / n)], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, K = at(mx, mz), N = K.out.near, ex = Math.abs(b[0] - a[0]) / 2 + 0.05, ez = Math.abs(b[1] - a[1]) / 2 + 0.05; P.fence(N, [a[0] - mx, a[1] - mz], [b[0] - mx, b[1] - mz], 0, 0, r, 1); K.solid(-ex, -ez, ex, ez, -0.4, 0.98); K.done(); } };
  seg(-34, 13.2, 34, 13.2); seg(-34, -13.2, 34, -13.2); seg(37, -9, 37, 9); seg(34, -13.2, 37, -9); seg(37, 9, 34, 13.2); seg(-37, -9, -37, -3); seg(-37, 3, -37, 9); seg(-34, -13.2, -37, -9); seg(-37, 9, -34, 13.2);
  // трибуны
  for (const [x, royal] of [[-19.5, false], [0, true], [19.5, false]]) stand(at(x, -19.4, 8.8, 4.6), r, royal, env);
  // флаги вдоль поля
  let fi = 0; for (const [x, z] of [[-37, -3.2], [-37, 3.2], [-34, 13.6], [-17, 13.6], [0, 13.6], [17, 13.6], [34, 13.6], [37, 0], [34, -13.6], [-34, -13.6]]) { const K = at(x, z, 0.3, 0.3), g = K.out.base, c = HERALD[fi++ % 6], H = 5.6; g.mat('beam', '#e6dcc6'); g.cyl(0, -0.3, 0, 0.07, 0.045, H + 0.3, 6, { smooth: true }); g.mat('metal', GOLD, { gloss: 0.7 }); g.octa(0, H + 0.06, 0, 0.1); K.out.cloth.push().move(0, H - 1.05, 0).rotY(0.5); P.flag(K.out.cloth, 1.7, 0.95, c[0], c[1], 130); K.out.cloth.pop(); K.solidC(0, 0, 0.1, -0.3, H); K.done(); }
  // шатры рыцарей
  [[-30, 25, 2.9], [-17, 27.5, 2.6], [-4, 26, 3.1], [10, 28, 2.6], [24, 25.5, 2.9]].forEach(([x, z, q], i) => pavilion(at(x, z, q, q, Math.PI + r.range(-0.2, 0.2)), r, q, HERALD[i], i, env));
  // манекены и мишени
  for (const [x, z] of [[-41, -9], [-41, 9.5]]) quintain(at(x, z, 1, 1, Math.PI / 2), env); for (let i = 0; i < 3; i++) { const K = at(41.5, -6 + i * 6, 0.8, 0.8, -Math.PI / 2), N = K.out.near; butt(N, r); K.solidC(0, 0, 0.62, 0, 1.9); K.done(); }
  { const K = at(-42, 0, 1, 1, Math.PI / 2), N = K.out.near; N.push().move(4.6, 0, 1.4).rotY(-0.5); P.cart(N, r, 'barrels'); N.pop(); K.solidR(4.6, 1.4, 0.85, 1.25, -0.5, 0, 1.05); K.done(); }
  { const K = at(17, 20.4, 1.2, 0.6, Math.PI), N = K.out.near; F.weaponRack(N, r, WOOD, 2.2); N.mat('beam', DARK); for (const u of [-1.05, 1.05]) N.boxc(u, 0, -0.05, 0.1, 1.5, 0.1, 'y'); K.solid(-1.1, -0.2, 1.1, 0.35, 0, 1.7); K.done(); }
  { const K = at(3.2, 20, 1, 1, 0), N = K.out.near; P.trough(N, 2.2); K.solid(-1.1, -0.35, 1.1, 0.35, 0, 0.55); N.push().move(1.9, 0, 0.2); P.bucket(N); N.pop(); K.done(); }
  env.city.pets.push({ kind: 'horse', x: cx - 11, z: cz + 23, y, yaw: 1.2, coat: 5, still: true, saddle: true }, { kind: 'horse', x: cx + 3.6, z: cz + 21.8, y, yaw: 0.2, coat: 2, still: true, saddle: true }); void R; void TAU;
}

/** Трибуна из четырёх ступеней; средняя — с ложей королевской семьи. Лицом к полю (+Z). */
function stand(K, r, royal, env) {
  const { out } = K, g = out.base, N = out.near, w = K.rect.hx, n = 4, sh = 0.42, sd = 1.15, z0 = 4.0, c = royal ? [RED, GOLD] : r.pick(HERALD.slice(1)), back = z0 - n * sd - 0.9, H = 4.7;
  env.city.bare.push(new Rect(K.rect.x, K.rect.z, w, 4.6, 0)); env.city.roofs.push({ rect: new Rect(K.rect.x + 0, K.rect.z - 0.7, w, 3.6, 0), y: K.y + H - 0.6 });
  for (let i = 0; i < n; i++) { const a = z0 - i * sd, y = (i + 1) * sh; g.mat('planks', '#a07c54'); g.quad([-w, y, a], [w, y, a], [w, y, a - sd], [-w, y, a - sd]); g.mat('planks', tint(WOOD, 0.8), { rot: 1 }); g.quad([-w, y - sh, a], [w, y - sh, a], [w, y, a], [-w, y, a], 0.7, 0.7, 1, 1); K.solid(-w, back, w, a, y - sh - (i ? 0 : 0.4), y, { floor: true });
    if (i && !(royal && i > 1)) { g.mat('planks', '#b58f62'); g.box(-w + 0.2, y + 0.38, a - sd + 0.06, w - 0.2, y + 0.45, a - sd + 0.42); N.mat('beam', DARK); for (let u = -w + 0.5; u < w; u += 1.9) N.box(u - 0.04, y, a - sd + 0.1, u + 0.04, y + 0.38, a - sd + 0.36, 'yY'); K.solid(-w + 0.2, a - sd + 0.06, w - 0.2, a - sd + 0.42, y, y + 0.45); for (const u of [-w * 0.6, 0, w * 0.6]) if (!royal || Math.abs(u) > 1) K.act(u, y + 0.46, a - sd + 0.3, { type: 'sit', label: 'Сесть на трибуну' }); } }
  const top = n * sh; g.mat('planks', '#a07c54'); g.quad([-w, top, z0 - n * sd], [w, top, z0 - n * sd], [w, top, back], [-w, top, back]); g.mat('planks', '#8a6d4e', { rot: 1 }); g.box(-w - 0.08, -0.3, back - 0.08, w + 0.08, top + 1.0, back, 'y'); for (const e of [-1, 1]) for (let i = 0; i < n; i++) { const a = z0 - i * sd, y = (i + 1) * sh; g.box(e * w - 0.04, -0.3, (i === n - 1 ? back : a - sd), e * w + 0.04, y, a, 'y'); }
  K.solid(-w, back - 0.1, w, back, 0, top + 1.0); for (const e of [-1, 1]) { N.mat('beam', DARK); const f = z0 - sd - 0.1, q = z0 - (n - 1) * sd - 0.1; N.beam([e * w, 2 * sh + 0.95, f], [e * w, top + 0.95, q], 0.07, 0.08); N.beam([e * w, top + 0.95, q], [e * w, top + 0.95, back], 0.07, 0.08); for (const i of [2, 3]) N.boxc(e * w, (i + 1) * sh, z0 - i * sd - 0.1, 0.07, 0.95, 0.07, 'y'); K.solid(e * w - 0.05, back, e * w + 0.05, z0 - 1.4, 0, top + 1); }
  // столбы и навес
  g.mat('beam', '#e6dcc6'); const m = royal ? 4 : 4, xs = Array.from({ length: m }, (_, i) => -w + 0.12 + i * (2 * w - 0.24) / (m - 1)); for (const x of xs) for (const [z, h] of [[z0 - sd - 0.1, H - 0.25], [back + 0.1, H + 0.75]]) { g.boxc(x, 0, z, 0.15, h, 0.15, 'y'); K.solidC(x, z, 0.09, 0, h); } g.beam([-w, H - 0.25, z0 - sd - 0.1], [w, H - 0.25, z0 - sd - 0.1], 0.12, 0.14); g.beam([-w, H + 0.75, back + 0.1], [w, H + 0.75, back + 0.1], 0.12, 0.14);
  const C = out.cloth, k = 14, zf = z0 - sd + 0.75, zb = back - 0.35, yf = H - 0.42, yb = H + 0.92, v = (x, y, z, f, cc) => { C.mat('fabric', cc); C.em = f; C.gl = 30; return C.vert(x, y, z, 0, 0.95, 0.2, x, z); };
  for (let i = 0; i < k; i++) { const u0 = -w - 0.35 + (2 * w + 0.7) * i / k, u1 = u0 + (2 * w + 0.7) / k, cc = i % 2 ? CREAM : c[0], a = v(u0, yb, zb, 0, cc), b = v(u1, yb, zb, 0, cc), e = v(u1, (yf + yb) / 2 - 0.1, (zf + zb) / 2, 60, cc), f = v(u0, (yf + yb) / 2 - 0.1, (zf + zb) / 2, 60, cc), p = v(u1, yf, zf, 20, cc), q = v(u0, yf, zf, 20, cc), d = v((u0 + u1) / 2, yf - 0.55, zf + 0.02, 150, cc); C.tri3(a, f, e); C.tri3(a, e, b); C.tri3(f, q, p); C.tri3(f, p, e); C.tri3(q, d, p); }
  for (const e of [-1, 1]) { C.push().move(e * w * 0.66, top + 0.95, back + 0.02); P.banner(C, 1.0, 1.0, c[0], c[1], 14); C.pop(); }
  if (royal) { const y = top; for (const e of [-1, 1]) { g.push().move(e * 1.05, y, back + 0.75); g.push().scale(1); throne(g, 0.95); g.pop(); g.pop(); K.solid(e * 1.05 - 0.5, back + 0.4, e * 1.05 + 0.5, back + 1.1, y, y + 0.45); K.act(e * 1.05, y + 0.46, back + 0.95, { type: 'sit', label: 'Сесть на место короля', throne: true }); } g.mat('fabric', RED); g.box(-2.6, y, back + 0.1, 2.6, y + 0.02, z0 - (n - 1) * sd - 0.05, 'y'); C.push().move(0, H + 0.5, back + 0.2); P.banner(C, 2.4, 1.8, RED, GOLD, 16); C.pop(); for (const e of [-1, 1]) { C.push().move(e * (w - 0.12), H - 0.2, z0 - sd - 0.02).rotY(0.4); P.flag(C, 1.4, 0.8, RED, GOLD, 120); C.pop(); } }
  void env; K.done();
}

/** Круглый полосатый шатёр со входом спереди. */
function pavilion(K, r, R, c, i, env) {
  const { out } = K, g = out.base, N = out.near, n = 14, h = 2.05, H = h + R * 0.95, q = (a, rad, y) => [Math.sin(a) * rad, y, Math.cos(a) * rad]; plan(K, env, R); env.city.roofs.push({ rect: new Rect(K.rect.x, K.rect.z, R * 0.92, R * 0.92, K.rect.r), y: K.y + h - 0.2 });
  for (let k = 0; k < n; k++) { const a = (k - 0.5) / n * TAU, b = (k + 0.5) / n * TAU, open = k === 0 || k === 1 || k === n - 1, cc = k % 2 ? CREAM : c[0]; g.mat('fabric', cc); if (!open) { const p = [q(a, R + 0.12, 0), q(b, R + 0.12, 0), q(b, R, h), q(a, R, h)]; g.poly(p); g.dry = 127; g.ao(0.66); g.poly(p.slice().reverse()); g.dry = 0; K.solidR(Math.sin((a + b) / 2) * R, Math.cos((a + b) / 2) * R, R * Math.PI / n + 0.05, 0.08, (a + b) / 2, 0, h); }
    g.mat('fabric', cc); const u = [q(a, R + 0.32, h - 0.12), q(b, R + 0.32, h - 0.12), [0, H, 0]]; g.poly(u); g.dry = 127; g.ao(0.62); g.poly(u.slice().reverse()); g.dry = 0; g.mat('fabric', k % 2 ? c[1] : c[0]); const f = [q(a, R + 0.34, h - 0.12), q((a + b) / 2, R + 0.36, h - 0.46), q(b, R + 0.34, h - 0.12)]; g.poly(f); g.poly(f.slice().reverse()); }
  for (const e of [-1, 1]) { const a = e * 1.5 / n * TAU; g.mat('fabric', c[0]); const p = q(a, R + 0.1, 0), t = q(a, R, h), d = q(a * 1.25, R + 0.55, 0.05); g.poly([p, d, t]); g.poly([t, d, p]); }
  g.mat('beam', '#e6dcc6'); g.cyl(0, 0, 0, 0.07, 0.06, H + 0.9, 6, { smooth: true }); K.solidC(0, 0, 0.09, 0, H); g.mat('metal', GOLD, { gloss: 0.7 }); g.octa(0, H + 0.95, 0, 0.1); out.cloth.push().move(0, H + 0.2, 0).rotY(0.7); P.flag(out.cloth, 1.2, 0.62, c[0], c[1], 140); out.cloth.pop();
  g.dry = 127; g.mat('dirt', '#a8906a', { ao: 0.86 }); g.poly(Array.from({ length: n }, (_, k) => q((k + 0.5) / n * TAU, R + 0.06, 0.012))); g.dry = 0; N.push().move(0, 0.024, 0); F.rug(N, R * 1.3, R * 1.2, c[0], c[1]); N.pop(); N.push().move(-R * 0.45, 0, -R * 0.62); F.armorStand(N, r); N.pop(); K.solidC(-R * 0.45, -R * 0.62 + 0.3, 0.3, 0, 1.8); N.push().move(R * 0.5, 0, -R * 0.45).rotY(-0.5); F.table(N, 1.1, 0.6, WOOD); N.push().move(0.1, 0.76, 0); F.candle(N); N.pop(); N.pop(); K.solidR(R * 0.5, -R * 0.45, 0.55, 0.3, -0.5, 0, 0.76); N.push().move(R * 0.32, 0, R * 0.05).rotY(2.4); F.stool(N, WOOD); N.pop(); K.act(R * 0.32, 0.46, R * 0.05, { type: 'sit', label: 'Сесть', ry: 2.6 }); N.push().move(R + 0.35, 0.0, 0.9).rotY(Math.PI / 2); N.mat('beam', DARK); N.boxc(0, -0.3, -0.05, 0.07, 1.42, 0.07, 'y'); F.shieldDeco(N.push().move(0, 0.62, 0), c[0], c[1], 1.3); N.pop(); N.pop(); K.solidC(R + 0.35, 0.9, 0.16, -0.3, 1.1); void i; K.done();
}
function plan(K, env, R) { env.city.bare.push(new Rect(K.rect.x, K.rect.z, R * 0.98, R * 0.98, K.rect.r)); env.plan.geo.patches.push({ x: K.rect.x + env.plan.site.x, z: K.rect.z + env.plan.site.z, hx: R * 0.7, hz: R * 0.7, r: 0, soft: 1.2, kind: 'dirt' }); }

/** Манекен для копейного боя: поворотная перекладина со щитом и мешком. */
function quintain(K, env) {
  const { out } = K, g = out.base; g.mat('beam', DARK); g.boxc(0, -0.3, 0, 0.2, 2.35, 0.2, 'y'); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beam([Math.sin(a) * 0.7, 0, Math.cos(a) * 0.7], [0, 0.8, 0], 0.1, 0.1); } K.solidC(0, 0, 0.16, 0, 2.2);
  const m = env.city.addSpinner(K.rect.x, K.y + 2.08, K.rect.z, K.rect.r, (h) => { h.mat('beam', WOOD); h.beam([-1.25, 0, 0], [1.25, 0, 0], 0.12, 0.14); h.push().move(-1.15, -0.55, 0.05); F.shieldDeco(h, RED, GOLD, 1.7); h.pop(); h.push().move(-1.15, -0.55, -0.05).rotY(Math.PI); F.shieldDeco(h, RED, GOLD, 1.7); h.pop(); h.mat('fabric', '#b59c74'); h.beam([1.15, 0, 0], [1.15, -0.55, 0], 0.03, 0.03); h.blob(1.15, -0.82, 0, 0.2, 0.28, 0.2, 1, 0.05, new RNG('мешок')); }, { arm: 1.15 });
  K.act(0, 1.3, 0, { type: 'spin', label: 'Толкнуть манекен', spinner: m }); K.done();
}
/** Соломенная мишень. */
function butt(g, r) { g.mat('beam', DARK); for (const s of [-1, 1]) g.beam([s * 0.62, 0, 0.12], [s * 0.3, 1.9, -0.1], 0.08, 0.08); g.beam([0, 0, -0.8], [0, 1.6, -0.1], 0.08, 0.08); g.push().move(0, 1.12, 0).rotX(Math.PI / 2 - 0.12); g.mat('thatch', '#cfae5c'); g.cyl(0, -0.12, 0, 0.6, 0.6, 0.2, 14, { smooth: true, bottom: true }); [['#efe4cd', 0.5], ['#2f5a86', 0.38], ['#9c2f2c', 0.25], ['#d3a945', 0.11]].forEach(([c, R], i) => { g.mat('fabric', c); g.cyl(0, 0.08 + i * 0.004, 0, R, R, 0.004, 14); }); g.mat('beam', '#8a6844'); for (const [a, b] of [[0.2, 0.1], [-0.12, -0.2], [0.03, 0.05]]) { g.beam([a, 0.08, b], [a + 0.05, 0.6, b - 0.06], 0.012, 0.012); } g.pop(); void r; }
