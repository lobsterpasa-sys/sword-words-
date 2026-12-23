import { angDiff, clamp, sat, TAU } from '../core/math.js';

// Компас с отметками мест и солнечные часы на табличке времени.

const NAMES = [['С', 0], ['СВ', 1], ['В', 2], ['ЮВ', 3], ['Ю', 4], ['ЮЗ', 5], ['З', 6], ['СЗ', 7]];

export class Compass {
  constructor() { this.c = document.createElement('canvas'); this.x = this.c.getContext('2d'); this.t = 0; this.k = null; }
  /** Азимут в радианах: 0 — север, по часовой стрелке. */
  static az(yaw) { return ((-yaw % TAU) + TAU) % TAU; }
  draw(g, dt) {
    this.t -= dt; const p = g.player, az = Compass.az(p.yaw), wp = g.waypoint, key = Math.round(az * 400) + ':' + Math.round(p.x) + ':' + Math.round(p.z) + ':' + (wp ? wp.x + wp.z : ''); if (this.t <= 0) { this.t = 0.7; const w = this.c.clientWidth || 300; this.d = Math.min(devicePixelRatio || 1, 2); if (this.w !== w || this.c.width !== Math.round(w * this.d)) { this.w = w; this.c.width = Math.round(w * this.d); this.c.height = Math.round(34 * this.d); this.k = null; } } if (key === this.k) return; this.k = key;
    const c = this.x, W = this.w, H = 34, FOV = 2.3; c.setTransform(this.d, 0, 0, this.d, 0, 0); c.clearRect(0, 0, W, H); const X = (a) => W / 2 + angDiff(a, az) / FOV * W, A = (x) => sat((W / 2 - Math.abs(x - W / 2)) / (W * 0.16));
    c.strokeStyle = '#1a100799'; c.fillStyle = '#fff1cf'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < 24; i++) { const x = X(i * TAU / 24); if (x < 0 || x > W) continue; if (i % 3 === 0) continue; c.globalAlpha = A(x) * 0.75; c.fillStyle = '#f1dfb6'; c.shadowColor = '#000'; c.shadowBlur = 3; c.fillRect(x - 0.75, 19, 1.5, 6); }
    for (const [n, i] of NAMES) { const x = X(i * TAU / 8); if (x < -10 || x > W + 10) continue; const m = i % 2 === 0; c.globalAlpha = A(x); c.font = `${m ? 21 : 13}px Forum, serif`; c.fillStyle = i === 0 ? '#ff9d7c' : m ? '#fff1cf' : '#e2cd9f'; c.shadowColor = '#000'; c.shadowBlur = 4; c.fillText(n, x, m ? 19 : 21); }
    // открытые места поблизости — ромбы, отметка на карте — флажок
    for (const q of g.places) { if (!g.found[q.id] || q.hide) continue; const dx = q.x - p.x, dz = q.z - p.z, D = Math.hypot(dx, dz); if (D < q.r * 0.7 || D > (q.zone === 'city' ? 170 : 900)) continue; const x = X(((Math.atan2(dx, -dz)) + TAU) % TAU); if (x < 4 || x > W - 4) continue; c.globalAlpha = A(x) * (0.45 + 0.5 * sat(1 - D / 200)); c.fillStyle = '#e8c46d'; c.beginPath(); c.moveTo(x, 1); c.lineTo(x + 4, 5); c.lineTo(x, 9); c.lineTo(x - 4, 5); c.fill(); }
    if (wp) { const dx = wp.x - p.x, dz = wp.z - p.z, D = Math.hypot(dx, dz), x = clamp(X((Math.atan2(dx, -dz) + TAU) % TAU), 14, W - 14); c.globalAlpha = 1; c.shadowBlur = 3; c.fillStyle = '#ff7a55'; c.beginPath(); c.moveTo(x, 11); c.lineTo(x - 5, 2); c.lineTo(x + 5, 2); c.fill(); c.font = '700 11px "Alegreya Sans", sans-serif'; c.fillStyle = '#ffd9c9'; c.fillText(D > 950 ? (D / 1000).toFixed(1) + ' км' : Math.round(D) + ' м', x, 29); }
    c.shadowBlur = 0; c.globalAlpha = 0.9; c.fillStyle = '#ffe9b5'; c.beginPath(); c.moveTo(W / 2 - 4, 33.5); c.lineTo(W / 2 + 4, 33.5); c.lineTo(W / 2, 28.5); c.fill(); c.globalAlpha = 1;
  }
}

export class SunDial {
  constructor() { this.c = document.createElement('canvas'); this.c.width = this.c.height = 114; this.x = this.c.getContext('2d'); }
  /** Кружок неба: солнце идёт по дуге днём, луна — ночью. */
  draw(min, dec) {
    const c = this.x, R = 57; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 114, 114); c.save(); c.beginPath(); c.arc(R, R, 52, 0, TAU); c.clip(); const half = 6 + 2 * Math.sin(dec / 0.36 * 1.2), h = min / 60, up = sat((half + 0.6 - Math.abs(h - 12)) / 1.2), G = c.createLinearGradient(0, 0, 0, 114), mix = (a, b) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * up)).join(',')})`; G.addColorStop(0, mix([14, 20, 44], [86, 142, 196])); G.addColorStop(0.66, mix([38, 42, 74], [205, 221, 220])); G.addColorStop(1, mix([60, 52, 74], [244, 222, 170])); c.fillStyle = G; c.fillRect(0, 0, 114, 114);
    const day = Math.abs(h - 12) < half + 0.35, t = day ? (h - (12 - half)) / (2 * half) : ((h - (12 + half) + 24) % 24) / (24 - 2 * half), a = Math.PI * (1 - clamp(t, 0, 1)), x = R + Math.cos(a) * 34, y = 76 - Math.sin(a) * 50; c.shadowColor = day ? '#ffe7a0' : '#cfdcff'; c.shadowBlur = 16; c.fillStyle = day ? '#ffe59a' : '#eef2ff'; c.beginPath(); c.arc(x, y, day ? 13 : 11, 0, TAU); c.fill(); c.shadowBlur = 0; if (!day) { c.fillStyle = '#27305a'; c.beginPath(); c.arc(x + 5, y - 3, 9, 0, TAU); c.fill(); }
    c.fillStyle = '#2a1c10'; c.beginPath(); c.moveTo(0, 84); for (const [u, v] of [[14, 84], [14, 74], [22, 74], [22, 80], [36, 80], [36, 62], [41, 55], [46, 62], [46, 78], [62, 78], [66, 70], [70, 78], [84, 78], [84, 66], [92, 66], [92, 82], [114, 82]]) c.lineTo(u, v); c.lineTo(114, 114); c.lineTo(0, 114); c.fill(); c.restore(); c.strokeStyle = '#d9b25a'; c.lineWidth = 5; c.beginPath(); c.arc(R, R, 52, 0, TAU); c.stroke();
  }
}
