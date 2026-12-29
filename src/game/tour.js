import { smooth, lerp } from '../core/math.js';

// Титульные виды: камера медленно летит над живым городом. Координаты местные.

export class Tour {
  constructor(game) {
    this.g = game; this.t = 0; this.i = 0; this.len = 17;
    const v = (x0, y0, z0, x1, y1, z1, tx, ty, tz, ux = tx, uy = ty, uz = tz) => ({ a: [x0, y0, z0], b: [x1, y1, z1], p: [tx, ty, tz], q: [ux, uy, uz] }), R = game.realm; this.shots = R.shots(game.city, v);
  }
  start() { this.t = 0; this.at = performance.now(); this.g.gfx.fade = 1; this.apply(0); }
  apply(dt) {
    const g = this.g, S = this.shots[this.i % this.shots.length], k = this.t / this.len, e = lerp(k, smooth(0, 1, k), 0.5), c = g.cam, L = (a, b) => a.map((q, i) => lerp(q, b[i], e)), a = L(S.a, S.b), p = L(S.p, S.q), dx = p[0] - a[0], dy = p[1] - a[1], dz = p[2] - a[2], tall = innerHeight > innerWidth; c.position.set(a[0] + g.city.ox, Math.max(a[1], g.city.plan.gy(a[0], a[2]) + 2), a[2] + g.city.oz);
    c.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)) + (tall ? 0.04 : 0), Math.atan2(-dx, -dz) + (tall ? 0 : 0.2), 0, 'YXZ'); c.fov = tall ? 62 : 50; c.updateProjectionMatrix(); c.updateMatrixWorld(); g.gfx.fade = Math.max(1 - Math.max(this.t, (performance.now() - this.at) / 1000) / 1.1, /* проявляется по настоящим секундам, даже если телефон рисует медленно */ (this.t - this.len + 0.9) / 0.9, 0); void dt;
  }
  update(dt) { this.t += dt; if (this.t > this.len) { this.t = 0; this.at = performance.now(); this.i++; this.g.people.jump = true; this.g.flora.dirty = true; } this.apply(dt); }
}
