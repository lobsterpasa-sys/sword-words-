import * as THREE from 'three';
import { Geom, EM } from '../engine/geom.js';
import { solidMaterial } from '../engine/materials.js';
import { TAU, clamp, damp, lerp, smooth } from '../core/math.js';
import { ITEMS } from './items.js';
import { modelOf, turn, tube, ball } from './models.js';

// Руки героя: правая держит вещь с пояса, левая — зажжённый фонарь. Рисуются поверх мира, но освещены им.

const SKIN = '#e0ac82', SHADE = '#cf9670', NAIL = '#f2cdb0', LINEN = '#e6dcc2', SLEEVE = '#6d5136';
/** Как держать: [радиус обхвата, высота обхвата, наклон вперёд]. Остальное лежит на ладони. */
const GRIP = { flask: [0.0625, 0.062], milk: [0.064, 0.075], juice: [0.064, 0.075], ale: [0.0575, 0.065], mead: [0.0425, 0.075], wine: [0.0425, 0.075], potion: [0.0475, 0.05], tonic: [0.0475, 0.05], mug: [0.0465, 0.06], goblet: [0.016, 0.034], stick: [0.013, 0.07], candle: [0.036, 0.04], bell: [0.01, 0.1], quill: [0.006, 0.05, 0.5], shield: [0.009, 0.35] };
/** Сдвиг всей руки и разворот вещей, которым это нужно. */
const OFF = { bell: [-0.02, 0.075, 0], shield: [0.03, -0.075, -0.05], bow: [0.02, -0.02, 0], rope: [0, -0.03, 0] }, YAW = { horse: 2.4, dryfish: 2.4, ham: -0.6, carrot: -0.6, book: 0.25, ale: 2.6, mug: 2.6, milk: 2.6, juice: 2.6 };
for (const id in ITEMS) if (ITEMS[id].long && !GRIP[id]) GRIP[id] = [id === 'arrows' ? 0.018 : id === 'mirror' || id === 'spoon' || id === 'pipe' ? 0.0095 : 0.0125, ITEMS[id].long, { sword: 0.62, axe: 0.5, pick: 0.55, mace: 0.55, saw: 0.5, hammer: 0.45, bow: 0.05, rod: 0.55, arrows: 0.4, mirror: 0.05, spoon: 0.3 }[id] ?? 0.35];
const NEAR = new Set(['bread', 'pie', 'cheese', 'ham', 'cabbage', 'hat', 'boots', 'cloth', 'leather', 'rope', 'book', 'sausage']);

const arm = (g, P, r = 1) => { tube(g, P, 12, { caps: false }); void r; };
/** Кулак вокруг стержня радиуса R вдоль Y; предплечье уходит назад и вниз. */
function fist(R) {
  const g = new Geom(2600); g.dry = 127; g.mat('plain', SKIN); const at = (deg, k) => [Math.cos(deg * Math.PI / 180) * k, -Math.sin(deg * Math.PI / 180) * k], f = 0.0102, span = Math.min(268, 57.3 * 0.165 / (R + f));
  for (let i = 0; i < 4; i++) { const y = 0.0315 - i * 0.0208, r = f * [0.96, 1.04, 1, 0.86][i], P = []; for (let k = 0; k <= 6; k++) { const [x, z] = at(18 + (span - (i === 3 ? 16 : 0)) * k / 6, R + r * (k === 0 ? 1.5 : 1)); P.push([x, y + (k > 3 ? -0.002 : 0), z, r * (k === 6 ? 0.82 : k === 2 || k === 4 ? 1.05 : 0.98)]); } g.color(i % 2 ? SKIN : '#dca67c'); tube(g, P, 9); const q = P[6]; g.color(NAIL); const a = Math.atan2(q[0], q[2]); ball(g, q[0] + Math.sin(a) * r * 0.62, q[1], q[2] + Math.cos(a) * r * 0.62, r * 0.55, r * 0.6, r * 0.55, 1); }
  g.color(SKIN); const px = R + 0.0195; g.push().move(px, -0.001, 0.004); ball(g, 0, 0, 0, 0.0185, 0.0465, 0.037, 2); g.color('#dca67c'); for (let i = 0; i < 4; i++) ball(g, 0.0065, 0.0325 - i * 0.0208, -0.0275, 0.0128, 0.0115, 0.0115, 1); g.pop(); // тыл ладони и костяшки
  g.color(SKIN); if (R > 0.03) { const a0 = 0.62, a1 = a0 + 0.088 / (R + 0.012), q = (t, r) => { const a = lerp(a0, a1, t); return [Math.cos(a) * (R + r), Math.sin(a) * (R + r)]; }, P = [[0, 0.0175, 0.012, 0.0162], [0.34, 0.0135, 0.027, 0.0132], [0.7, 0.0115, 0.032, 0.0115], [1, 0.0095, 0.029, 0.0092]].map(([t, r, y, w]) => { const [x, z] = q(t, r); return [x, y, z, w]; }), [nx, nz] = q(0.99, 0.0165); tube(g, [[px - 0.002, -0.006, 0.026, 0.021], ...P], 10); g.color(NAIL); ball(g, nx, 0.0295, nz, 0.0062, 0.0062, 0.0046, 1); } else { tube(g, [[px - 0.002, -0.006, 0.026, 0.021], [px + 0.002, 0.012, 0.036, 0.0165], [R * 0.72 + 0.004, 0.031, R * 0.75 + 0.026, 0.0128], [-R * 0.35 - 0.006, 0.033, R * 0.9 + 0.013, 0.0112], [-R * 0.86 - 0.012, 0.024, R * 0.4 + 0.004, 0.0094]], 10); g.color(NAIL); ball(g, -R * 0.8 - 0.013, 0.0255, R * 0.55 + 0.0125, 0.0066, 0.0062, 0.0046, 1); }
  g.color(SHADE); arm(g, [[px - 0.001, -0.012, 0.022, 0.03], [px + 0.006, -0.022, 0.056, 0.0262], [px + 0.017, -0.038, 0.095, 0.0268]]); g.mat('fabric', LINEN, { scale: 3 }); arm(g, [[px + 0.0125, -0.0325, 0.083, 0.0315], [px + 0.0145, -0.036, 0.09, 0.0352], [px + 0.022, -0.046, 0.111, 0.0362], [px + 0.025, -0.05, 0.12, 0.034]]); g.mat('fabric', SLEEVE, { scale: 2 }); arm(g, [[px + 0.0195, -0.043, 0.104, 0.033], [px + 0.022, -0.047, 0.112, 0.041], [px + 0.045, -0.082, 0.18, 0.045], [px + 0.075, -0.14, 0.29, 0.053], [px + 0.11, -0.22, 0.42, 0.06]]); return g.build();
}
/** Раскрытая ладонь: вещь лежит сверху, пальцы придерживают её спереди. w — полуширина вещи. */
function palm(w) {
  const g = new Geom(2600); g.dry = 127; g.mat('plain', SKIN); const s = clamp(w / 0.045, 0.75, 1.5), up = clamp(w * 0.5, 0.018, 0.034); ball(g, 0, -0.0155, 0.004, 0.043, 0.0155, 0.047, 2); g.color('#dca67c'); ball(g, 0.024, -0.011, 0.018, 0.019, 0.0145, 0.027, 1);
  for (let i = 0; i < 4; i++) { const x = -0.0315 + i * 0.021, r = 0.0099 * [0.86, 1, 1.04, 0.96][i], L = [0.87, 1, 1.04, 0.95][i]; g.color(i % 2 ? SKIN : '#dca67c'); tube(g, [[x * 0.94, -0.0155, -0.028, r * 1.12], [x * 1.04, -0.012, -0.03 - 0.022 * L * s, r * 1.02], [x * 1.08, -0.001, -0.034 - 0.038 * L * s, r], [x * 1.05, up * 0.6, -0.032 - 0.044 * L * s, r * 0.95], [x, up, -0.027 - 0.043 * L * s, r * 0.8]], 9); }
  g.color(SKIN); tube(g, [[0.03, -0.013, 0.02, 0.0165], [0.043, -0.004, 0.002, 0.0132], [0.045 + 0.006 * s, 0.012, -0.014, 0.0115], [0.043 + 0.006 * s, 0.027, -0.023, 0.0094]], 10); g.color(NAIL); ball(g, 0.05 + 0.006 * s, 0.0265, -0.022, 0.0036, 0.0066, 0.0056, 1);
  g.color(SHADE); arm(g, [[0.002, -0.0155, 0.028, 0.028], [0.006, -0.02, 0.062, 0.0255], [0.012, -0.03, 0.1, 0.0268]]); g.mat('fabric', LINEN, { scale: 3 }); arm(g, [[0.0095, -0.026, 0.088, 0.0315], [0.011, -0.0285, 0.095, 0.0352], [0.016, -0.036, 0.116, 0.0362], [0.018, -0.039, 0.125, 0.034]]); g.mat('fabric', SLEEVE, { scale: 2 }); arm(g, [[0.014, -0.034, 0.109, 0.033], [0.0165, -0.038, 0.117, 0.041], [0.036, -0.07, 0.185, 0.045], [0.066, -0.128, 0.295, 0.053], [0.1, -0.2, 0.42, 0.06]]); return g.build();
}
/** Ручной фонарь: кольцо под рукой, стеклянный домик со свечой. */
function lantern() {
  const g = new Geom(1200); g.dry = 127; g.mat('metal', '#5a4a34', { gloss: 0.5, scale: 2 }); tube(g, Array.from({ length: 18 }, (_, i) => { const t = i / 18 * TAU; return [Math.cos(t) * 0.026, -0.027 + Math.sin(t) * 0.03, 0, 0.0038]; }), 7, { loop: true, up: [0, 0, 1] }); turn(g, [[0.05, -0.098], [0.052, -0.094], [0.03, -0.072], [0.011, -0.062], [0.009, -0.054], [0, -0.052]], 12); turn(g, [[0, -0.222], [0.048, -0.222], [0.052, -0.216], [0.044, -0.204], [0, -0.203]], 12); for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU; tube(g, [[Math.sin(a) * 0.043, -0.206, Math.cos(a) * 0.043, 0.0026], [Math.sin(a) * 0.043, -0.094, Math.cos(a) * 0.043, 0.0026]], 5); } turn(g, [[0.0445, -0.152], [0.0462, -0.15], [0.0445, -0.148]], 12);
  g.mat('plain', '#ffdf9e', { em: EM.candle }); turn(g, [[0.034, -0.203], [0.034, -0.095]], 12); g.mat('plain', '#fff1c4', { em: EM.candle }); turn(g, [[0, -0.176], [0.009, -0.166], [0.0065, -0.15], [0, -0.13]], 8); return g.build();
}

export class Hand {
  constructor(g) {
    this.g = g; this.group = new THREE.Group(); this.left = new THREE.Group(); this.mats = [solidMaterial(false, true), solidMaterial(true, true)]; this.fists = new Map(); this.kind = ''; this.k = 0; this.act = null; this.bobX = 0; this.bobY = 0; this.lagX = 0; this.lagY = 0; this.lk = 0; this.yaw = 0; this.pitch = 0;
    const M = (geo) => { const m = new THREE.Mesh(geo || new THREE.BufferGeometry(), this.mats[0]); m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.renderOrder = -5; return m; }; this.hand = M(); this.item = M(); this.lamp = M(lantern()); this.fistL = M(fist(0.004)); this.fistL.scale.x = -1; this.group.add(this.hand, this.item); this.left.add(this.fistL, this.lamp); this.group.visible = this.left.visible = false; g.scene.add(this.group, this.left); this.meshes = [this.hand, this.item, this.lamp, this.fistL];
  }
  get busy() { return !!this.act; }
  /** Движение рукой: eat, drink, swing, ring, play, comb, look, dice, read, give. at — доля движения, когда случается дело fn. */
  do(kind, sec, fn, at = 0.8) { if (this.act) return false; this.act = { kind, sec, t: 0, fn, at }; return true; }
  stop() { this.act = null; }
  /** Подставить вещь и подходящую хватку. */
  set(s) {
    const id = s.id, G = GRIP[id], geo = modelOf(id, false, s.c || 0); this.item.geometry = geo; const o = this.item, B = geo.boundingBox; o.rotation.set(0, 0, 0); if (G) { const key = 'f' + G[0]; let f = this.fists.get(key); if (!f) this.fists.set(key, (f = fist(G[0]))); this.hand.geometry = f; o.position.set(0, -G[1], 0); if (id === 'shield') { o.rotation.y = Math.PI; o.position.set(0, -0.35, -0.05); } else if (id === 'bow') { o.rotation.y = Math.PI / 2; o.position.set(0, -G[1], 0.03); } else if (id === 'axe' || id === 'knife' || id === 'saw') o.rotation.y = Math.PI / 2; else if (id === 'pick' || id === 'hammer') o.rotation.y = Math.PI / 2; else o.rotation.y = YAW[id] || 0; this.tilt = G[2] ?? 0.12; } else { const w = clamp(Math.max(B.max.x - B.min.x, B.max.z - B.min.z) / 2, 0.02, 0.08), key = 'p' + Math.round(w * 100); let f = this.fists.get(key); if (!f) this.fists.set(key, (f = palm(w))); this.hand.geometry = f; o.position.set(0, -B.min.y - 0.001, NEAR.has(id) ? -0.02 : -0.012); o.rotation.y = YAW[id] ?? 0.35; this.tilt = null; } this.off = OFF[id] || [0, 0, 0]; this.kind = id + (s.c || 0);
  }
  /** Каждый кадр: положение рук перед камерой. */
  update(dt) {
    const g = this.g, p = g.player, cam = g.cam, play = g.state === 'play', s = play && !p.body.swim ? g.bag.hand : null, key = s ? s.id + (s.c || 0) : '', inside = !!g.city.rooms.cur, mat = this.mats[inside ? 1 : 0]; if (this.meshes[0].material !== mat) for (const m of this.meshes) m.material = mat;
    if (key && !this.kind) this.set(s); this.k = damp(this.k, key && key === this.kind ? 1 : 0, key === this.kind ? 9 : 16, dt); if (key !== this.kind && this.k < 0.05) { if (key) this.set(s); else this.kind = ''; this.act = null; } this.group.visible = !!this.kind && this.k > 0.01 && play; const lit = play && g.lantern && !p.body.swim; this.lk = damp(this.lk, lit ? 1 : 0, lit ? 8 : 12, dt); this.left.visible = play && this.lk > 0.01;
    const A = this.act; if (A) { A.t += dt / A.sec; if (A.fn && A.t >= A.at) { const f = A.fn; A.fn = null; f(); } if (A.t >= 1) this.act = null; } if (!this.group.visible && !this.left.visible) return;
    const dy = clamp((((p.yaw - this.yaw) % TAU) + TAU * 1.5) % TAU - Math.PI, -0.2, 0.2), dp = clamp(p.pitch - this.pitch, -0.2, 0.2); this.yaw = p.yaw; this.pitch = p.pitch; this.lagX = damp(this.lagX, clamp(dy * 0.35 / Math.max(dt, 0.004) * 0.05, -0.05, 0.05), 10, dt); this.lagY = damp(this.lagY, clamp(-dp * 0.35 / Math.max(dt, 0.004) * 0.05, -0.04, 0.04), 10, dt);
    const B = p.bobK * (p.bobOn ? 1 : 0.25), bx = Math.cos(p.bob) * 0.0125 * B, by = -Math.abs(Math.sin(p.bob)) * 0.013 * B + Math.sin(g.time * 1.5) * 0.0025, H = Math.tan(cam.fov * Math.PI / 360), W = H * cam.aspect, D = 0.44, tall = cam.aspect < 1, touch = g.input.touch;
    const X = Math.min(0.27, W * D * (tall ? 0.6 : 0.52)), Y = tall ? -H * D * 0.36 : -Math.min(0.215, H * D * (touch ? 0.5 : 0.66)), place = (G, k, side, hx, hy, hz) => { G.position.set((X + hx) * side + bx + this.lagX, Y + hy + by + this.lagY - (1 - k) * 0.3 - p.dip * 0.12, -D + hz); };
    let x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0; if (A) { const t = clamp(A.t, 0, 1), io = smooth(0, 0.22, t) * (1 - smooth(0.82, 1, t)), w = Math.sin(t * TAU * 3); switch (A.kind) {
      case 'eat': x = (-X + 0.015) * io; y = (-Y - 0.115 + w * 0.007) * io; z = 0.13 * io; rx = 0.5 * io; ry = 0.2 * io; break;
      case 'drink': x = (-X + 0.02) * io; y = (-Y - 0.13) * io; z = 0.12 * io; rx = 1.05 * io * smooth(0.1, 0.45, t); break;
      case 'swing': { const a = smooth(0, 0.3, t), b = smooth(0.3, 0.52, t), c = 1 - smooth(0.6, 1, t); rx = (0.55 * a - 1.75 * b) * c; rz = (-0.25 * a + 0.75 * b) * c; x = (0.05 * a - 0.24 * b) * c; y = (0.1 * a - 0.12 * b) * c; z = (0.05 * a - 0.13 * b) * c; break; }
      case 'ring': rz = Math.sin(t * TAU * 4) * 0.4 * io; y = 0.06 * io; x = -0.06 * io; break;
      case 'play': x = (-X + 0.02) * io; y = (-Y - 0.12 + Math.sin(g.time * 7) * 0.003) * io; z = 0.06 * io; rx = 0.62 * io; ry = -0.2 * io; break;
      case 'comb': x = -X * 0.55 * io + w * 0.02 * io; y = 0.3 * io; z = 0.16 * io; rx = 0.7 * io; break;
      case 'look': x = (-X + 0.05) * io; y = (-Y - 0.13) * io; z = 0.04 * io; rx = -0.1 * io; break;
      case 'dice': rx = Math.sin(t * TAU * 5) * 0.16 * io; y = 0.06 * io + Math.abs(Math.sin(t * TAU * 5)) * 0.012 * io; x = -0.08 * io; break;
      case 'give': x = -X * 0.6 * io; y = 0.05 * io; z = -0.14 * io; break; default: x = -X * 0.7 * io; y = 0.09 * io; z = 0.05 * io; rx = 0.35 * io; } }
    cam.updateMatrixWorld(); for (const G of [this.group, this.left]) { G.matrixAutoUpdate = false; } const palmed = this.tilt === null, T = palmed ? 0.16 : -(this.tilt ?? 0.3), g1 = this.group; const of = this.off || [0, 0, 0]; place(g1, this.k, 1, x + of[0], y + of[1] + (palmed ? 0.02 : 0), z + of[2]); g1.rotation.set(T + rx, (palmed ? 0.3 : 0.32) + ry, (palmed ? 0 : 0.12) + rz, 'YXZ'); g1.updateMatrix(); g1.matrix.premultiply(cam.matrixWorld); g1.matrixWorldNeedsUpdate = true;
    if (this.left.visible) { const L = this.left; place(L, this.lk, -1, 0.02, 0.085, -0.03); L.rotation.set(0.06 + by * 3, -0.35, 0); this.lamp.rotation.set(-L.rotation.x - this.lagY * 5, 0, -bx * 6 - this.lagX * 5); this.lamp.position.set(0, 0.006, 0); L.updateMatrix(); L.matrix.premultiply(cam.matrixWorld); L.matrixWorldNeedsUpdate = true; }
    void lerp;
  }
}
