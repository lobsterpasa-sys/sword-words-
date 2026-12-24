import { M } from '../engine/skin.js';
import { TAU, clamp, sat, smooth, lerp } from '../core/math.js';
import { B, NB, CH, headY } from './figure.js';
export { B, NB, PART, mask, kitOf, buildHuman } from './figure.js';

// Скелет горожанина, позы и походка. Сама сетка — в figure.js.

// ---------- скелет ----------
const HIP = 0.92, KNEE = 0.5, ANK = 0.095, L1 = HIP - KNEE, L2 = KNEE - ANK;
const PIV = [[0, 0.95, 0], [0, 1.03, 0], [0, 1.468, -0.008], [0.178, 1.36, 0], [0.225, 1.115, 0], [-0.178, 1.36, 0], [-0.225, 1.115, 0], [0.09, HIP, 0], [0.094, KNEE, 0], [-0.09, HIP, 0], [-0.094, KNEE, 0], [0, headY(CH + 0.1435), 0.1], [0, headY(CH + 0.062), 0.1], null, null, [0, HIP, 0], [0, KNEE, 0], [0.096, ANK, -0.005], [-0.096, ANK, -0.005]];
const PAR = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9, 2, 2, -1, -1, 0, 15, 8, 10];
const LEG = Array.from({ length: NB }, (_, b) => [B.TL, B.SL, B.TR, B.SR, B.NL, B.NR].includes(b));
const mats = Array.from({ length: NB }, () => M.id()), HL = [0.247, 0.825, 0.03], HR2 = [-0.247, 0.825, 0.03];
const PT = (m, p) => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2] + m[9], m[1] * p[0] + m[4] * p[1] + m[7] * p[2] + m[10], m[2] * p[0] + m[5] * p[1] + m[8] * p[2] + m[11]];

/** Поза: углы 17 костей (вперёд, вбок, поворот) и смещение таза. */
export class Pose {
  constructor() { this.a = new Float32Array(NB * 3); this.t = new Float32Array(NB * 3); this.x = 0; this.tx = 0; this.y = 0; this.ty = 0; this.z = 0; this.tz = 0; this.sk = 1; this.tsk = 1; this.lie = 0; this.tilt = [0, 0]; this.blink = 1; this.mouth = 1; this.hk = 1; this.fat = 1; this.eye = 1; this.grip = 0; this.fresh = true; }
  /** f — вперёд, s — в сторону от тела, y — поворот. */
  set(b, f = 0, s = 0, y = 0) { const t = this.t, i = b * 3; t[i] = f; t[i + 1] = s; t[i + 2] = y; }
  reset() { this.t.fill(0); this.tx = 0; this.ty = 0; this.tz = 0; this.tsk = 1; this.lie = 0; this.tilt[0] = this.tilt[1] = 0; this.grip = 0; }
  /** Плавный переход к новой позе; step — человек шагает: ноги следуют точно, иначе ступни скользят. */
  settle(dt, k = 10, step = false) { this.lk = step ? Math.min(90, (this.lk || 10) + dt * 260) : 10; const a = this.a, t = this.t; if (this.fresh) { this.fresh = false; a.set(t); this.x = this.tx; this.y = this.ty; this.z = this.tz; this.sk = this.tsk; return; } let q = 1 - Math.exp(-k * dt); const l = 1 - Math.exp(-(step ? this.lk : k) * dt); for (let b = 0; b < NB; b++) { const e = LEG[b] ? l : q; for (let i = b * 3; i < b * 3 + 3; i++) a[i] += (t[i] - a[i]) * e; } q = l; this.x += (this.tx - this.x) * q; this.y += (this.ty - this.y) * q; this.z += (this.tz - this.z) * q; this.sk += (this.tsk - this.sk) * q; }
  /** Записать матрицы в толпу. x,y,z — точка на земле, yaw — поворот, s — рост. */
  write(rig, o, x, y, z, yaw, s) {
    const A = this.a, root = mats[0]; M.copy(root, ID); M.move(root, x, y, z); M.ry(root, yaw); if (this.lie) { M.move(root, 0, 0.2, 0); M.rx(root, -Math.PI / 2); } M.scale(root, s); M.move(root, this.x, this.y, this.z);
    for (let b = 0; b < NB; b++) { const p = PIV[b]; if (!p) continue; const m = mats[b]; if (b) M.copy(m, mats[PAR[b]]); M.move(m, p[0], p[1], p[2]); const i = b * 3, sd = A[i + 1], yw = A[i + 2], side = b === 5 || b === 6 || b === 9 || b === 10 || b === 18 ? -1 : 1; let f = A[i]; if (b > 16) { const l = b === B.NL ? B.TL : B.TR; f -= A[l * 3] + A[(l + 1) * 3]; } /* ступня держится ровно */ if (b === B.EY) M.scale(m, 1 + (this.eye - 1) * 0.3, this.blink * this.eye, 1); else if (b === B.MO) M.scale(m, 1, this.mouth, 1); else { M.ry(m, yw * side); M.rx(m, b < 3 ? f : -f); M.rz(m, sd * side); } if (b === B.H && (this.hk !== 1 || this.fat !== 1)) M.scale(m, this.hk / Math.sqrt(this.fat), this.hk, this.hk / Math.sqrt(this.fat)); if (b === B.P && this.fat !== 1) M.scale(m, this.fat, 1, this.fat); if (this.sk !== 1) { if (b === B.KU) M.scale(m, 1, 1, 1 + (this.sk - 1) * 0.6); else if (b === B.KL) M.scale(m, 1, 1, this.sk / (1 + (this.sk - 1) * 0.6)); } M.move(m, -p[0], -p[1], -p[2]); rig.set(o, b, m); }
    for (const [b, F, h, k] of [[B.PR, B.FR, HR2, 0], [B.PL, B.FL, HL, 1]]) { const w = PT(mats[F], h), m = mats[b]; M.copy(m, ID); M.move(m, w[0], w[1], w[2]); M.ry(m, yaw); M.rx(m, this.tilt[k]); M.scale(m, s); M.move(m, -h[0], -h[1], -h[2]); rig.set(o, b, m); if (k) this.handL = w; else { this.handR = w; if (this.grip) reach(rig, o, PT(m, [h[0], h[1] + this.grip, h[2]]), s); } } this.head = PT(mats[B.H], [0, CH + 0.16, 0]);
  }
}
const ID = M.id();
// ---------- рука, которая держится за древко ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, off = (n, u) => { const d = dot(n, u); return unit([n[0] - u[0] * d, n[1] - u[1] * d, n[2] - u[2] * d]); };
const UP0 = unit(sub(PIV[4], PIV[3])), FO0 = unit(sub(HL, PIV[4])), LU = Math.hypot(...sub(PIV[4], PIV[3])), LF = Math.hypot(...sub(HL, PIV[4])), HINGE = [-1, 0, 0];
/** Кость с точкой a0 и направлением u0 в покое ставится в точку A вдоль u; n — ось локтя. */
function aim(m, a0, u0, A, u, n, s) { const N0 = off(HINGE, u0), N = off(n, u), V0 = cross(u0, N0), V = cross(u, N); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m[c * 3 + r] = (u[r] * u0[c] + N[r] * N0[c] + V[r] * V0[c]) * s; for (let r = 0; r < 3; r++) m[9 + r] = A[r] - m[r] * a0[0] - m[3 + r] * a0[1] - m[6 + r] * a0[2]; }
/** Левая рука дотягивается до точки W мира. */
function reach(rig, o, W, s) { const C = mats[B.C], S = PT(C, PIV[B.AL]), d = Math.min(Math.hypot(...sub(W, S)), (LU + LF) * s - 0.004), dir = unit(sub(W, S)), l1 = LU * s, l2 = LF * s, a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), pole = off([C[0] * 0.55 - C[3] * 0.8, C[1] * 0.55 - C[4] * 0.8, C[2] * 0.55 - C[5] * 0.8], dir), E = [0, 1, 2].map((i) => S[i] + dir[i] * Math.cos(a) * l1 + pole[i] * Math.sin(a) * l1), u = unit(sub(E, S)), f = unit(sub([0, 1, 2].map((i) => S[i] + dir[i] * d), E)), n = unit(cross(u, f)); aim(mats[B.AL], PIV[B.AL], UP0, S, u, n, s); aim(mats[B.FL], PIV[B.FL], FO0, E, f, n, s); rig.set(o, B.AL, mats[B.AL]); rig.set(o, B.FL, mats[B.FL]); }

/** Нога по месту лодыжки: dz — вперёд от бедра, dy — вниз, s — в сторону, y — разворот носка. */
export function leg(p, L, dz, dy, s = 0, y = 0) { const T = L ? B.TL : B.TR, D = clamp(Math.hypot(dz, dy), 0.25, L1 + L2 - 0.001), a = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)), f = Math.atan2(dz, dy) + a, w = Math.atan2(dz - L1 * Math.sin(f), dy - L1 * Math.cos(f)); p.set(T, f, s, y); p.set(T + 1, w - f); }
/** Сколько метров проходит человек роста 1 за полный цикл из двух шагов: опорная ступня не скользит. */
export const stride = (run, skirt) => (run ? 0.92 / 0.36 : skirt ? 0.55 / 0.6 : 0.74 / 0.6);
/** Походка: ph — фаза цикла (0 — левая пятка касается земли), a — размах 0..1. */
export function walk(p, ph, a, run, skirt) {
  const on = run ? 0.36 : 0.6, S = (run ? 0.92 : skirt ? 0.55 : 0.74) * a, up = (run ? 0.1 : skirt ? 0.035 : 0.06) * a, c = Math.cos(ph), c2 = Math.cos(ph * 2), off = skirt ? 0.42 : 0.62, ty = run ? -a * (0.075 - 0.03 * Math.cos(ph * 2 - 1.1)) : -a * (0.042 + 0.026 * c2);
  let far = 0; for (const L of [1, 0]) {
    let u = (ph / TAU + (L ? 0 : 0.5)) % 1; if (u < 0) u += 1; let z, y = 0, t;
    if (u < on) { const k = u / on; z = S * (0.5 - k); t = k < 0.18 ? 0.3 * (1 - k / 0.18) : k > 0.55 ? -off * smooth(0.55, 1.05, k) : 0; } else { const k = (u - on) / (1 - on); z = S * (smooth(0, 1, k) - 0.5); y = up * Math.sin(Math.PI * k) ** 1.2 + (run ? 0.2 * a * smooth(0, 0.26, k) * smooth(0.86, 0.3, k) : 0); t = k < 0.35 ? lerp(-off, -off * 1.2, k / 0.35) : lerp(-off * 1.2, 0.3, smooth(0.35, 0.95, k)); }
    t *= a; y += t < 0 ? 0.11 * Math.sin(-t) : 0.055 * Math.sin(t); leg(p, L, z + (run ? 0.06 : 0.01), HIP - ANK + ty - y, 0.0, 0.05); p.set(L ? B.NL : B.NR, t); far = Math.max(far, (0.1 - z) / 0.222, (0.16 + z) / 0.245);
  }
  const sw = (run ? 0.8 : 0.46) * a; p.set(B.AL, -c * sw + 0.03, 0.02); p.set(B.AR, c * sw + 0.03, 0.02); const e = run ? 1.45 : 0.28; p.set(B.FL, e + Math.max(0, -c) * 0.34 * a); p.set(B.FR, e + Math.max(0, c) * 0.34 * a);
  p.set(B.P, run ? 0.05 : 0.01, 0, -c * 0.1 * a); p.set(B.C, run ? 0.16 : 0.03, 0, c * 0.2 * a); p.set(B.H, run ? -0.12 : -0.01, 0, -c * 0.09 * a); p.set(B.KU, 0.02 + (skirt ? 0.03 * a * Math.abs(c) : 0)); p.set(B.KL, 0, Math.sin(ph) * 0.03 * a); p.ty = ty; p.tx = Math.sin(ph) * 0.014 * a; p.tsk = skirt ? Math.max(1, far) : 1 + 0.48 * a * Math.abs(c); // подол раздвигают ступни
}
/** Стойка на месте: дыхание, перенос веса и привычное положение рук (k — у каждого своё). */
export function idle(p, t, k = 0, free = true) {
  const b = Math.sin(t * 1.7 + k), w = Math.sin(t * 0.31 + k * 2), dx = w * 0.02, wide = 0.035 + 0.02 * Math.sin(k * 5), fwd = 0.05 * Math.sin(k * 3.3), ty = -0.012 - Math.abs(w) * 0.006;
  p.tx = dx; p.ty = ty; leg(p, 1, fwd, HIP - ANK + ty, (wide - dx) / 0.82, 0.16); leg(p, 0, -fwd, HIP - ANK + ty, (wide + dx) / 0.82, 0.16);
  p.set(B.P, 0, -w * 0.02, 0.05 * Math.sin(k * 4)); p.set(B.C, 0.005 + b * 0.012, w * 0.03, w * 0.05); p.set(B.H, Math.sin(t * 0.43 + k) * 0.04, -w * 0.012, Math.sin(t * 0.27 + k * 3) * 0.35);
  p.set(B.AL, 0.02 + b * 0.012, 0.05, 0.1); p.set(B.AR, 0.05 - b * 0.012, 0.05, 0.1); p.set(B.FL, 0.3); p.set(B.FR, 0.26); if (!free) return;
  const h = HABIT[Math.floor(Math.abs(t / 17 + k * 1.7)) % HABIT.length]; if (h) for (const [bone, f, s, y] of h) p.set(bone, f + b * 0.01, s, y);
}
/** Привычные положения рук: [кость, вперёд, вбок, поворот]. */
const ARMS = (f, s, y, F, S) => [[B.AL, f, s, y], [B.AR, f, s, y], [B.FL, F, S, 0], [B.FR, F, S, 0]];
const HABIT = [null, ARMS(-0.05, 0.72, 0, 0.22, -1.3), null, ARMS(-0.42, 0.06, 0, -0.05, -0.8), ARMS(0.24, 0.03, 0, 0.92, -0.72), null, [[B.AL, -0.05, 0.7, 0], [B.FL, 0.22, -1.28, 0]], ARMS(0.3, 0.04, 0, 0.86, -0.7)];
/** На ковре по-турецки: колени в стороны, голени скрещены перед собой; h — толщина подушки. */
export function lotus(p, t, k = 0, h = 0.05, S = 1) { const b = Math.sin(t * 1.5 + k), o = 0.02 * Math.sin(k * 3.7); p.ty = h / S + 0.105 - HIP; for (const L of [1, 0]) { const T = L ? B.TL : B.TR, f = L ? 1.42 : 1.5, n = L ? -2.2 : -2.28; p.set(T, f, 0, 0.92 + o); p.set(T + 1, n, 0, 1.5); p.set(L ? B.NL : B.NR, f + n - 0.35); } p.set(B.KU, 1.5); p.set(B.KL, -2.9); p.tsk = 1.5; p.set(B.C, 0.07 + b * 0.012, 0, Math.sin(t * 0.21 + k) * 0.06); p.set(B.AL, 0.5, 0.16); p.set(B.AR, 0.52, 0.16); p.set(B.FL, 0.62, -0.1); p.set(B.FR, 0.6, -0.1); p.set(B.H, 0.02 + Math.sin(t * 0.4 + k) * 0.05, 0, Math.sin(t * 0.23 + k * 2) * 0.4); }
/** Сидя: h — высота сиденья над точкой опоры. */
export function sit(p, t, k = 0, h = 0.46, S = 1) { const b = Math.sin(t * 1.6 + k); p.ty = h / S + 0.1 - 0.95; p.set(B.TL, 1.46, 0.12); p.set(B.TR, 1.5, 0.12); p.set(B.SL, -1.42); p.set(B.SR, -1.5); p.set(B.KU, 1.48); p.set(B.KL, -1.42); p.set(B.C, 0.05 + b * 0.012, 0, Math.sin(t * 0.21 + k) * 0.06); p.set(B.AL, 0.5, 0.05); p.set(B.AR, 0.52, 0.05); p.set(B.FL, 0.72); p.set(B.FR, 0.7); p.set(B.H, Math.sin(t * 0.4 + k) * 0.05, 0, Math.sin(t * 0.23 + k * 2) * 0.4); }
export const swing = (t, k) => { const u = (t * k) % 1; return u < 0.62 ? smooth(0, 0.62, u) : 1 - smooth(0.62, 0.74, u); };
/** Устойчивая стойка: левая нога впереди. */
const brace = (p, w = 0.2) => { p.ty = -0.04; leg(p, 1, w, HIP - ANK - 0.04, 0.09, 0.15); leg(p, 0, -w, HIP - ANK - 0.04, 0.09, 0.3); };
/** Удар молотом или мечом; w — 0 внизу, 1 замах. */
export function strike(p, t, w) { p.set(B.C, 0.3 - w * 0.22, 0, 0.12 - w * 0.2); p.set(B.H, 0.2 - w * 0.1); p.set(B.AR, 0.75 + w * 1.35, 0.12); p.set(B.FR, 0.55 + w * 0.95); p.set(B.AL, 0.75, 0.1); p.set(B.FL, 0.8); brace(p); }
/** Мотыга: правая рука ближе к лезвию, левая держит конец древка. */
export function hoe(p, t, w) { brace(p, 0.24); p.set(B.P, 0.06); p.set(B.C, 0.36 - w * 0.3, 0, 0.16 - w * 0.12); p.set(B.H, 0.12 + w * 0.05); p.set(B.AR, 0.78 + w * 0.62, 0.02); p.set(B.FR, 0.28 + w * 0.95); p.tilt[0] = -0.56 - w * 1.8; p.grip = 0.34; }
/** Лучник: стоит левым боком к мишени; c — секунды цикла: стрела из колчана, натяг, выстрел (3 с), покой. */
export function archer(p, t, k, c) {
  idle(p, t, k); p.set(B.TL, 0.02, 0.13); p.set(B.TR, -0.02, 0.13); p.set(B.H, 0.02, 0, c > 4.4 && Math.sin(t * 0.4 + k) > 0.6 ? 0.3 : 1.3); p.set(B.C, 0, 0, 0.12);
  if (c < 0.8) { p.set(B.AL, 0.35, 0.35); p.set(B.FL, 0.45); p.set(B.AR, 2.35, 0.25); p.set(B.FR, 2.2, -0.1); } else if (c < 1.6) { p.set(B.AL, 0.6, 0.5); p.set(B.FL, 0.55); p.set(B.AR, 0.62, 0.02); p.set(B.FR, 1.35, -0.55); } else if (c < 3) { p.set(B.AL, 0.02, 1.5); p.set(B.FL, 0.05); p.set(B.AR, 0, 1.45, -0.12); p.set(B.FR, 2.36); } else if (c < 3.7) { p.set(B.AL, 0.02, 1.46); p.set(B.FL, 0.06); p.set(B.AR, 0, 1.4, -0.3); p.set(B.FR, 1.75); } else { p.set(B.AL, 0.12, 0.24); p.set(B.FL, 0.3); p.set(B.AR, 0.05, 0.08); p.set(B.FR, 0.3); }
}
/** Метла: широкие взмахи от себя. */
export function sweep(p, t, k) { const s = Math.sin(t * 2.4 + k), c = Math.cos(t * 2.4 + k); brace(p, 0.14); p.set(B.P, 0.03, 0, s * 0.08); p.set(B.C, 0.2, 0, s * 0.26); p.set(B.H, 0.24, 0, -s * 0.1); p.set(B.AR, 0.62 + c * 0.06, -0.04); p.set(B.FR, 0.62 + c * 0.08, -0.12); p.tilt[0] = -0.42 + c * 0.08; p.grip = 0.36; }
/** Беседа: руки помогают словам. */
export function talk(p, t, k, act = 1) { const a = Math.sin(t * 2.1 + k) * 0.5 + Math.sin(t * 3.7 + k * 2) * 0.5, b = Math.sin(t * 1.6 + k * 1.7), q = sat(Math.sin(t * 0.55 + k) + 0.55) * act; p.set(B.AR, 0.12 + q * (0.35 + a * 0.22), 0.09 + q * 0.12); p.set(B.FR, 0.25 + q * (1.15 + b * 0.4), 0, q * 0.4 * a); p.set(B.AL, 0.08 + q * (0.22 - a * 0.18), 0.08); p.set(B.FL, 0.25 + q * (0.85 - b * 0.35)); p.set(B.H, 0.02 + Math.sin(t * 2.7 + k) * 0.05 * act, Math.sin(t * 1.1 + k) * 0.04, 0); }
/** Короткие движения во время разговора. t — время, u — плавность начала и конца, sit — сидит. Возвращают поворот всего тела. */
export const EMO = {
  nod: (p, t, u) => { p.set(B.H, 0.04 + Math.max(0, Math.sin(t * 9)) * 0.3 * u, 0, 0); },
  joy: (p, t, u, k, sit) => { p.set(B.AL, 0.3 * u, 0.2 + 2 * u + Math.sin(t * 9) * 0.18 * u); p.set(B.AR, 0.3 * u, 0.2 + 2 * u - Math.sin(t * 9) * 0.18 * u); p.set(B.FL, 0.35 * u); p.set(B.FR, 0.35 * u); if (!sit) p.ty = Math.abs(Math.sin(t * 7)) * 0.08 * u; },
  sing: (p, t, u, k) => { const s = Math.sin(t * 1.4 + k); p.set(B.C, -0.06 * u, s * 0.05); p.set(B.H, -0.14 * u, s * 0.1); p.set(B.AR, 0.5 * u, 0.1); p.set(B.FR, 1.95 * u, -0.55 * u); p.set(B.AL, (0.55 + s * 0.18) * u, (0.5 + s * 0.12) * u); p.set(B.FL, 0.55 * u); },
  dance: (p, t, u, k, sit) => { const a = Math.sin(t * 5.2), b = Math.cos(t * 5.2); p.set(B.AL, 0.25 * u, (1.35 + a * 0.25) * u); p.set(B.AR, 0.25 * u, (1.35 - a * 0.25) * u); p.set(B.FL, (1.1 + b * 0.2) * u); p.set(B.FR, (1.1 - b * 0.2) * u); p.set(B.C, 0, a * 0.09 * u); p.set(B.H, 0, -a * 0.08 * u); if (sit) return 0; p.set(B.TL, Math.max(0, a) * 0.75 * u, 0.05); p.set(B.SL, Math.max(0, a) * 0.95 * u); p.set(B.TR, Math.max(0, -a) * 0.75 * u, 0.05); p.set(B.SR, Math.max(0, -a) * 0.95 * u); p.ty = Math.abs(b) * 0.05 * u; return t * 1.5 * u; },
  jump: (p, t, u, k, sit) => { if (!sit) p.ty = Math.abs(Math.sin(t * 5.9)) * 0.24 * u; p.set(B.AL, 0.2, 0.55 * u); p.set(B.AR, 0.2, 0.55 * u); },
  turn: (p, t, u, k, sit) => { p.set(B.AL, 0.1, 0.6 * u); p.set(B.AR, 0.1, 0.6 * u); return sit ? 0 : smooth(0.1, 1.7, t) * Math.PI * 2; },
};
export function wave(p, t) { p.set(B.AR, 0.35, 2.25); p.set(B.FR, 0.35, Math.sin(t * 9) * 0.42); }
export function kneel(p, t, k) { p.ty = -0.44; p.set(B.NL, -2.7); p.set(B.NR, -2.7); p.set(B.TL, 0.06, 0.05); p.set(B.TR, 0.06, 0.05); p.set(B.SL, -1.5); p.set(B.SR, -1.5); p.set(B.KU, 0.05); p.set(B.KL, -1.45); p.set(B.C, 0.12 + Math.sin(t * 1.3 + k) * 0.012); p.set(B.H, 0.32); p.set(B.AL, 0.72, -0.2); p.set(B.AR, 0.72, -0.2); p.set(B.FL, 1.6, -0.5); p.set(B.FR, 1.6, -0.5); }
export function guard(p, t, k) { idle(p, t, k); p.set(B.AR, 0.32, 0.2); p.set(B.FR, 1.12, 0.05); p.set(B.AL, 0.0, 0.16); p.set(B.FL, 0.5, -0.35); p.set(B.H, 0, 0, Math.sin(t * 0.23 + k * 3) * 0.75); }
export function lie(p, t, k) { p.lie = 1; p.ty = -0.95; p.set(B.C, Math.sin(t * 0.9 + k) * 0.015); p.set(B.AL, 0.06, 0.0); p.set(B.AR, 0.06, 0.0); p.set(B.FL, 0.12, -0.05); p.set(B.FR, 0.12, -0.05); p.set(B.H, 0.06, 0, Math.sin(k * 7) * 0.6); }

