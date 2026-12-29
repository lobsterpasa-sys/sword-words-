import { Body, BODY } from './body.js';
import { clamp, damp, angDiff, lerp } from '../core/math.js';

// Герой от первого лица: шаг, бег, присед, прыжок, плавание, сидение; камера с мягким покачиванием.

const WALK = 2.35, RUN = 5.7, SNEAK = 1.15, SWIM = 1.7;

export class Player {
  constructor(city, flora) {
    this.city = city; this.body = new Body(city, flora); this.yaw = 0; this.pitch = 0; this.eye = BODY.stand - 0.13; this.bob = 0; this.bobK = 0; this.dip = 0; this.sy = 0; this.fov = 70; this.baseFov = 70; this.roll = 0; this.seat = null; this.seatK = 0; this.crouch = false; this.stepD = 0; this.bobOn = true; this.shake = 0; this.dist = 0; this.on = {}; this.lookTo = null; this.speedK = 1;
  }
  get x() { return this.body.x; } get y() { return this.body.y; } get z() { return this.body.z; }
  place(x, y, z, yaw = this.yaw, pitch = 0) { this.body.place(x, y, z); this.yaw = yaw; this.pitch = pitch; this.sy = 0; this.seat = null; this.clm = null; this.seatK = 0; this.crouch = false; this.body.crouch = false; this.dip = 0; }
  sit(a) { this.back = { x: this.x, y: this.y, z: this.z }; this.seat = { x: a.x, y: a.y, z: a.z, yaw: a.yaw ?? this.yaw }; this.from = { x: this.x, z: this.z, y: this.y + this.eye }; this.seatK = 0; this.crouch = false; this.lookTo = { yaw: this.seat.yaw + Math.PI, pitch: -0.05, t: 0.7 }; this.body.vx = this.body.vz = 0; }
  stand() { if (!this.seat) return; const b = this.back, s = this.seat; this.seat = null; const f = this.body; f.place(b.x, b.y, b.z); this.sy = s.y + 0.72 - (b.y + this.eye); }

  /** Лезть по вантам, верёвке или приставной лестнице: to — где окажется герой. */
  climb(to, sec) { const b = this.body; this.clm = { x: b.x, y: b.y, z: b.z, to, t: 0, n: 0, T: sec || Math.max(1.1, Math.abs(to.y - b.y) / 2.6) }; this.seat = null; this.crouch = b.crouch = false; b.vx = b.vz = 0; this.lookTo = null; }
  /** Движение за кадр. input — уже собранный ввод. */
  update(dt, input, cam, time) {
    const b = this.body, k = input.looking ? 0.45 : 1; this.yaw += input.dx * k; this.pitch = clamp(this.pitch + input.dy * k, -1.45, 1.45);
    if (this.lookTo) { const l = this.lookTo; l.t -= dt; this.yaw += angDiff(l.yaw, this.yaw) * (1 - Math.exp(-6 * dt)); this.pitch = damp(this.pitch, l.pitch, 6, dt); if (l.t <= 0 || Math.abs(input.dx) + Math.abs(input.dy) > 0.01) this.lookTo = null; }
    const moving = Math.hypot(input.mx, input.mz); let ev = null;
    if (this.clm) {
      const c = this.clm, up = c.to.y > c.y, q = Math.min(1, (c.t += dt) / c.T), e = (a, d) => { const k = clamp((q - a) / (d - a), 0, 1); return k * k * (3 - 2 * k); }, h = up ? e(0.84, 1) : e(0, 0.16), y = lerp(c.y, c.to.y + (up ? 0.05 : 0), up ? Math.min(1, q / 0.88) : Math.max(0, (q - 0.12) / 0.88)); b.place(lerp(c.x, c.to.x, h), y, lerp(c.z, c.to.z, h)); this.py = b.y; this.sy = 0; const n = Math.floor(Math.abs(y - c.y) / 0.45); if (n !== c.n) { c.n = n; this.on.step?.('wood', 0.45); } if (q >= 1) this.clm = null;
    } else if (this.seat) {
      this.seatK = Math.min(1, this.seatK + dt * 2.2); if (this.seatK >= 1 && (moving > 0.35 || input.hit('jump') || input.hit('crouch'))) this.stand();
    } else {
      if (input.hit('crouch')) { if (this.crouch) { if (b.roomToStand()) this.crouch = false; } else if (b.ground) this.crouch = true; } if (this.crouch && b.swim) this.crouch = false; let jump = input.hit('jump'); if (jump && this.crouch) { jump = false; if (b.roomToStand()) this.crouch = false; } b.crouch = this.crouch;
      const sp = (b.swim ? SWIM * (input.run ? 1.45 : 1) : this.crouch ? SNEAK : input.run && input.mz > -0.3 ? RUN : WALK) * (b.deep > 0.4 && !b.swim ? 0.62 : 1) * this.speedK, s = Math.sin(this.yaw), c = Math.cos(this.yaw), f = input.mz, r = input.mx * 0.92;
      ev = b.step(dt, (-s * f + c * r) * sp, (-c * f - s * r) * sp, jump);
    }
    // покачивание и шаги
    const v = this.seat ? 0 : b.speed || 0, g = b.ground && !this.seat; this.bobK = damp(this.bobK, g ? clamp(v / 5, 0, 1) : 0, 8, dt);
    if (g && v > 0.4) { this.stepD += v * dt; this.dist += v * dt; const L = v > 3.6 ? 2.35 : this.crouch ? 1.1 : 1.5; this.bob += v * dt / L * Math.PI; if (this.stepD > L * 0.5 * 1.0) { this.stepD -= L * 0.5; this.on.step?.(b.surface, v > 3.6 ? 1 : this.crouch ? 0.25 : 0.6); } } else if (b.swim && v > 0.5) { this.stepD += v * dt; if (this.stepD > 1.6) { this.stepD = 0; this.on.step?.('swim', 0.6); } }
    if (ev) { if (ev.jumped) this.on.jump?.(); if (ev.landed > 0.25) { this.dip = Math.max(this.dip, clamp(ev.landed * 0.075, 0, 0.34)); this.on.land?.(ev.landed, b.surface); if (ev.landed > 3.5) this.shake = 1; } if (ev.splash) this.on.splash?.(ev.splash); }
    // камера
    const stand = (this.crouch ? BODY.crouch : BODY.stand) - 0.13; this.eye = damp(this.eye, stand, 9, dt); this.dip = damp(this.dip, 0, 7, dt); this.shake = damp(this.shake, 0, 5, dt);
    if (this.py !== undefined && g && !this.crouch) { const d = b.y - this.py; if (Math.abs(d) < 0.6 && Math.abs(d) > 0.004) this.sy = clamp(this.sy - d, -0.55, 0.55); } this.py = b.y; this.sy = damp(this.sy, 0, 11, dt);
    const on = this.bobOn ? 1 : 0, B = this.bobK * on, bx = Math.cos(this.bob) * 0.032 * B, by = -Math.abs(Math.sin(this.bob)) * 0.055 * B + Math.sin(time * 1.4) * 0.004 * on, c = Math.cos(this.yaw), s = Math.sin(this.yaw); let X = b.x + c * bx, Y = b.y + this.eye + this.sy - this.dip + by, Z = b.z - s * bx;
    if (this.seat) { const q = this.seatK, e = q * q * (3 - 2 * q), S = this.seat, f = this.from; X = lerp(f.x, S.x, e); Z = lerp(f.z, S.z, e); Y = lerp(f.y, S.y + 0.72, e); }
    const sh = this.shake * 0.02; cam.position.set(X + this.city.ox, Y, Z + this.city.oz); this.roll = damp(this.roll, g ? -input.mx * 0.006 * (v / 3) * on : 0, 6, dt);
    cam.rotation.set(this.pitch + Math.sin(time * 47) * sh, this.yaw + Math.cos(time * 41) * sh, this.roll, 'YXZ');
    const base = cam.aspect < 1 ? Math.max(this.baseFov, 2 * Math.atan(Math.tan(this.baseFov * 0.66 * Math.PI / 360) / cam.aspect) * 180 / Math.PI) : this.baseFov, want = base * (input.looking ? 0.42 : 1) + (v > 4 && !input.looking ? 5 : 0); /* на вертикальном экране — шире */ this.fov = this.fov > 1 ? damp(this.fov, want, 8, dt) : want; if (Math.abs(cam.fov - this.fov) > 0.02) { cam.fov = this.fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); return ev;
  }
}
