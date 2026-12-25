import { clamp } from '../core/math.js';

// Физика героя: вертикальный цилиндр среди повёрнутых призм, наклонных плит и стволов.
// Работает в осях города (x, z), высота общая для мира. Без тоннелей: шаг дробится.

export const BODY = { r: 0.3, stand: 1.78, crouch: 1.12, step: 0.47 };
const GRAV = 21, JUMP = 7.1;

export class Body {
  constructor(city, flora) {
    this.city = city; this.geo = city.geo; this.flora = flora;
    this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0; this.h = BODY.stand;
    this.ground = false; this.swim = false; this.deep = 0; this.surface = 'grass'; this.floorY = 0; this.fell = 0; this.crouch = false; this.extra = []; this.onWood = false;
  }
  terrain(x, z) { return this.geo.ground(x + this.city.ox, z + this.city.oz); }
  place(x, y, z) { this.x = x; this.y = y; this.z = z; this.vx = this.vy = this.vz = 0; this.fell = 0; this.ground = true; this.city.hashReady; }

  /** Высота верхней грани препятствия c в точке, прижатой к его основанию. */
  topAt(c, x, z) { if (c.t !== 1) return c.y1; const R = c.rect, v = clamp(R.lz(x, z), -R.hz, R.hz); return c.ya + (c.yb - c.ya) * (v + R.hz) / (2 * R.hz); }

  /** Опора под ногами не выше lim; пишет this.under — что это. */
  support(x, z, lim) {
    let best = this.terrain(x, z), under = null; if (best > lim + 0.6) best = -1e9; // под землёй опоры нет (подвал под холмом)
    const r = 0.17; this.city.near(x, z, r + 0.02, (c) => {
      if (c.off) return; let d; if (c.t === 2) d = Math.hypot(c.x - x, c.z - z) - c.r; else d = c.rect.dist(x, z); if (d > r) return;
      const t = this.topAt(c, x, z); if (t <= lim && t > best) { best = t; under = c; }
    });
    this.under = under; return best;
  }
  /** Потолок над головой. */
  ceiling(x, z, y0) { let m = 1e9; this.city.near(x, z, 0.3, (c) => { if (c.off) return; const lo = c.th ? this.topAt(c, x, z) - c.th : c.y0; if (lo < y0 - 0.05) return; const d = c.t === 2 ? Math.hypot(c.x - x, c.z - z) - c.r : c.rect.dist(x, z); if (d < 0.2 && lo < m) m = lo; }); return m; }

  /** Выталкивание из стен. */
  push() {
    const R = BODY.r, y = this.y, lo = y + (this.ground ? BODY.step : 0.16), hi = y + this.h; let hit = false;
    for (let it = 0; it < 3; it++) {
      let moved = false;
      const cyl = (cx, cz, cr) => { const dx = this.x - cx, dz = this.z - cz, d2 = dx * dx + dz * dz, m = cr + R; if (d2 >= m * m) return; const d = Math.sqrt(d2) || 1e-4; this.x = cx + dx / d * m; this.z = cz + dz / d * m; moved = true; };
      this.city.near(this.x, this.z, R + 0.05, (c) => {
        if (c.off || c.y0 >= hi - 0.02) return; if (c.t === 2) { if (c.y1 > lo) cyl(c.x, c.z, c.r); return; }
        if (c.t === 0 && c.y1 <= lo) return; const q = c.rect, u = q.lx(this.x, this.z), v = q.lz(this.x, this.z), cu = clamp(u, -q.hx, q.hx), cv = clamp(v, -q.hz, q.hz);
        if (c.t === 1) { const top = c.ya + (c.yb - c.ya) * (cv + q.hz) / (2 * q.hz); if (top <= lo || (c.th && top - c.th >= hi - 0.02)) return; }
        const du = u - cu, dv = v - cv, d2 = du * du + dv * dv; if (d2 >= R * R) return; let pu, pv;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (R - d) / d; pu = du * k; pv = dv * k; } else { // центр внутри: ближайшая грань
          const a = q.hx - Math.abs(u), b = q.hz - Math.abs(v); if (c.t === 1 || a < b) { pu = (u < 0 ? -1 : 1) * (a + R); pv = 0; } else { pu = 0; pv = (v < 0 ? -1 : 1) * (b + R); } }
        this.x += pu * q.c + pv * q.s; this.z += -pu * q.s + pv * q.c; moved = true;
      });
      const X = this.x + this.city.ox, Z = this.z + this.city.oz; if (this.flora) this.flora.trunksNear(X, Z, (tx, tz, tr, top) => { if (top > lo) cyl(tx - this.city.ox, tz - this.city.oz, tr); });
      for (const e of this.extra) if (e.on !== false && Math.abs(e.y - y) < 1.7) cyl(e.x, e.z, e.r);
      if (!moved) break; hit = true;
    }
    return hit;
  }

  /** Есть ли место, чтобы выпрямиться. */
  roomToStand() { return this.ceiling(this.x, this.z, this.y + BODY.crouch - 0.05) > this.y + BODY.stand; }

  /** wx, wz — желаемая скорость; jump — оттолкнуться. Возвращает события кадра. */
  step(dt, wx, wz, jump) {
    const ev = { jumped: false, landed: 0, splash: 0 }, wasGround = this.ground, L0 = this.city?.lake, sea = L0 && L0.in(this.x, this.z) ? L0.y : 0;
    this.h = this.crouch ? BODY.crouch : BODY.stand;
    // разгон: на земле быстрый, в воздухе слабый
    const k = this.swim ? 3.2 : this.ground ? 11 : 2.2, a = 1 - Math.exp(-k * dt); this.vx += (wx - this.vx) * a; this.vz += (wz - this.vz) * a;
    if (jump && this.ground && !this.swim && !this.crouch) { this.vy = JUMP; this.ground = false; ev.jumped = true; }
    let L = Math.hypot(this.vx, this.vz) * dt, n = Math.max(1, Math.ceil(L / 0.14)); const px = this.x, pz = this.z;
    for (let i = 0; i < n; i++) {
      const ox = this.x, oz = this.z; let mx = this.vx * dt / n, mz = this.vz * dt / n;
      // крутой склон не пускает вверх
      if (!this.under && this.ground) { const e = 0.6, X = this.x + mx, Z = this.z + mz, gx = (this.terrain(X + e, Z) - this.terrain(X - e, Z)) / (2 * e), gz = (this.terrain(X, Z + e) - this.terrain(X, Z - e)) / (2 * e), g = Math.hypot(gx, gz); if (g > 1.02) { const up = (mx * gx + mz * gz) / g; if (up > 0) { const q = clamp((g - 1.02) / 0.2, 0, 1); mx -= gx / g * up * q; mz -= gz / g * up * q; } } }
      this.x += mx; this.z += mz; this.push();
      // подъём на ступеньку невозможен без опоры впереди: проверяем, что не залезли в стену
      if (this.ground) { const f = this.support(this.x, this.z, this.y + BODY.step + 0.02); if (f > this.y) { if (this.ceiling(this.x, this.z, this.y + this.h * 0.8) < f + this.h - 0.02) { this.x = ox; this.z = oz; } else this.y = f; } else if (f > this.y - 0.5) this.y = f; }
    }
    const moved = Math.hypot(this.x - px, this.z - pz); if (dt > 0 && L > 1e-4) { const kx = (this.x - px) / dt, kz = (this.z - pz) / dt; this.vx = kx * 0.6 + this.vx * 0.4; this.vz = kz * 0.6 + this.vz * 0.4; if (moved < L * 0.2) { this.vx *= 0.5; this.vz *= 0.5; } }
    // вертикаль
    const floor = this.support(this.x, this.z, this.y + (this.ground ? BODY.step + 0.02 : 0.12)), bed = this.terrain(this.x, this.z); this.floorY = floor; const water = !this.under && bed < sea - 0.3 && this.y < sea + 0.2; this.deep = water ? sea - this.y : 0;
    const swimY = sea - 1.32; if (this.swim) { if (floor > swimY + 0.12 || !water) { this.swim = false; this.ground = true; this.y = Math.max(this.y, floor); } else { this.vy += ((swimY + Math.sin(performance.now() * 0.0016) * 0.035 - this.y) * 14 - this.vy * 6) * dt; this.y += this.vy * dt; if (this.y < floor) this.y = floor; this.ground = false; if (jump) this.vy = Math.max(this.vy, 1.4); } } else if (this.ground) {
      if (water && floor < swimY - 0.02 && this.y < swimY + 0.12) { this.swim = true; this.ground = false; ev.splash = 1; } else if (floor < this.y - 0.5) { this.ground = false; this.vy = 0; this.top = this.y; } else { this.y = floor; this.vy = 0; }
    } else {
      if (wasGround || this.top === undefined) this.top = this.y; this.top = Math.max(this.top, this.y); this.vy -= GRAV * dt; let ny = this.y + this.vy * dt; if (this.vy > 0) { const c = this.ceiling(this.x, this.z, this.y + this.h * 0.8); if (ny + this.h > c) { ny = c - this.h; this.vy = 0; } }
      if (water && ny < swimY) { this.swim = true; ev.splash = clamp(-this.vy / 6, 0.4, 2); this.vy *= 0.25; this.y = ny; this.top = undefined; } else { const f = this.support(this.x, this.z, Math.max(this.y, ny) + 0.02); if (this.vy <= 0 && ny <= f) { this.y = f; this.ground = true; ev.landed = Math.max(0.01, (this.top ?? f) - f); ev.speed = -this.vy; this.vy = 0; this.top = undefined; } else this.y = ny; }
    }
    if (this.y < -60) { this.y = bed; this.ground = true; this.vy = 0; } // страховка от провала
    // под ногами
    const u = this.under; this.surface = this.swim ? 'water' : this.deep > 0.12 ? 'shallow' : u ? (u.mat || (u.deck ? 'stone' : this.inside === 'wood' ? 'wood' : u.t === 1 ? 'wood' : 'stone')) : this.city.surfaceAt(this.x + this.city.ox, this.z + this.city.oz) || this.soil(); this.speed = moved / Math.max(dt, 1e-4); return ev;
  }
  soil() { const X = this.x + this.city.ox, Z = this.z + this.city.oz, g = this.geo; if (g.roadEdge(X, Z) < 0.4 || g.patchAt(X, Z) > 0.5) return 'dirt'; const y = this.terrain(this.x, this.z); return y < 1.6 && g.riverEdge(X, Z) > 40 ? 'sand' : 'grass'; }

  /** Луч для проверки видимости: true, если между точками нет стены. */
  clear(x0, y0, z0, x1, y1, z1, skip) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.3)); for (let i = 1; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t; let bad = false; this.city.near(x, z, 0.02, (c) => { if (bad || c.off || c === skip || y < c.y0 || c.t === 1) return; if (y > c.y1) return; if ((c.t === 2 ? Math.hypot(c.x - x, c.z - z) - c.r : c.rect.dist(x, z)) <= 0) bad = true; }); if (bad) return false; } return true;
  }
}
