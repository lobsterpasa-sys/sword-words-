import * as THREE from 'three';
import { U, solidMaterial, glassMaterial, clothMaterial, clothDepth, flameMaterial, poolMaterial } from '../../engine/materials.js';
import { Geom } from '../../engine/geom.js';
import { sat, Rect } from '../../core/math.js';
import { CAPITALS } from '../realms/index.js';
import { Sinks, Solids } from './kit.js';
import { buildHouse } from './house.js';
import { Doors } from './doors.js';
import { houseInterior } from './interior.js';
import { setEmblem } from './furniture.js';
import { Interiors } from './interiors.js';

// Столица: собирает план, модели, столкновения, двери, свет; следит за детализацией кварталов.

const CH = 52, MAP = 1024, HALF = 256, LM = 512, HM = 256;

export class City {
  constructor(scene, geo) {
    this.scene = scene; this.geo = geo; const R = this.realm = CAPITALS[geo.cur || 0]; this.plan = new R.Plan(geo); setEmblem(R.i || 0); R.ground.forEach((c, i) => U.uGround.value[i].set(...c)); (R.rock || [[0.225, 0.205, 0.18], [0.34, 0.315, 0.275]]).forEach((c, i) => U.uRock.value[i].set(...c)); this.ox = geo.site.x; this.oz = geo.site.z;
    this.group = new THREE.Group(); this.group.position.set(this.ox, 0, this.oz); this.group.updateMatrixWorld(true); this.group.matrixAutoUpdate = false; scene.add(this.group);
    this.gates = []; this.interiors = []; this.chunks = new Map(); this.col = new Solids(); this.lights = []; this.acts = []; this.smoke = []; this.flames = []; this.detail = 110;
    this.m = { solid: solidMaterial(false), inner: solidMaterial(true), glass: glassMaterial(), cloth: clothMaterial(), clothD: clothDepth(), flame: flameMaterial(), pool: poolMaterial() }; Object.assign(this.m.inner, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); /* комната всегда побеждает изнанку улицы: потолок и крыша в одной плоскости не мерцают */
    this.water = new Geom(1024); this.clocks = []; this.clockMin = -1; this.pets = []; this.vendors = []; this.sounds = []; this.reserved = []; this.ponds = []; this.wells = []; this.bare = []; this.spinners = []; this.roofs = []; this.jobs = []; this.time = 0;
    this.doors = new Doors(this.group, this);
    this.env = { col: this.col, lights: this.lights, acts: this.acts, smoke: this.smoke, flames: this.flames, doors: { push: (d) => this.doors.add(d) }, gy: (x, z) => this.plan.gy(x, z), interiors: this.interiors, water: this.water, sinks: (x, z) => this.sinks(x, z), plan: this.plan, city: this };
  }
  sinks(x, z) {
    const i = Math.floor(x / CH + 0.5), j = Math.floor(z / CH + 0.5), k = i + ':' + j;
    let c = this.chunks.get(k); if (!c) this.chunks.set(k, c = { i, j, x: i * CH, z: j * CH, s: new Sinks() });
    return c.s;
  }
  /** Построение по шагам: yield доля готовности и подпись. */
  *generate() {
    const { plan, env } = this;
    yield [0.02, 'Мостим улицы'];
    yield* this.paintGround();
    let n = 0; const H = plan.houses;
    for (const h of H) { buildHouse(h, plan, this.sinks(h.rect.x, h.rect.z), h.gy ? { ...env, gy: h.gy } : env); this.addHouse(h); if (++n % 6 === 0) yield [0.1 + 0.4 * n / H.length, 'Ставим дома']; }
    yield* this.realm.build(env); plan.weed?.();
    yield [0.86, 'Зажигаем фонари'];
    this.bakeLight(); yield [0.9, 'Наводим красоту'];
    for (const c of this.chunks.values()) { this.mesh(c); yield [0.93, 'Наводим красоту']; }
    if (this.water.ni) { const m = new THREE.Mesh(this.water.build(), this.m.pool); m.renderOrder = 12; m.matrixAutoUpdate = false; this.group.add(m); m.updateMatrixWorld(true); this.poolMesh = m; }
    this.buildClock(); this.buildFlames(); this.hash(); this.actGrid = new Map(); for (const a of this.acts) this.addAct(a); this.rooms = new Interiors(this);
    yield [1, 'Готово'];
  }

  addHouse(h) {
    if (h.outside) this.bare.push(h.rect); if (h.guild) this.bare.push(...h.groomed);
    const R = h.rect, j = h.layout.floors[h.layout.floors.length - 1].zf - h.layout.hz, rect = j ? new Rect(R.wx(0, j / 2), R.wz(0, j / 2), R.hx, R.hz + j / 2, R.r) : R;
    this.interiors.push({ id: h.id || 'h' + h.i, house: h, title: h.title, rect, y0: h.y, y1: h.y + (h.loft ? h.ridge - h.y - 0.1 : h.layout.top), day: h.dayK, lum: h.lumK, spots: h.guild && j ? h.spots.map(([k, u, v, ...q]) => [k, u, v - j / 2, ...q]) /* у гильдий места заданы от середины дома, а комната сдвинута свесом верхних этажей */ : h.spots, bar: h.bar, far: h.farK, build: (ctx) => houseInterior(h, this.plan, ctx) });
  }

  // ---------- карта улиц ----------
  *paintGround() {
    const { plan, geo } = this, N = MAP, px = 2 * HALF / N, A = new Uint8Array(N * N * 4), occ = this.occ = new Uint8Array(N * N);
    const idx = (x) => Math.floor((x + HALF) / px), n2 = geo.nMisc;
    const put = (x0, z0, x1, z1, fn) => { for (let j = Math.max(0, idx(z0)); j <= Math.min(N - 1, idx(z1)); j++) for (let i = Math.max(0, idx(x0)); i <= Math.min(N - 1, idx(x1)); i++) fn((i + 0.5) * px - HALF, (j + 0.5) * px - HALF, (j * N + i)); };
    const mx = (k, c, v) => { const q = k * 4 + c, b = Math.round(sat(v) * 255); if (b > A[q]) A[q] = b; };
    const T = { put, mx, occ, n2 }; this.realm.soil(this, T);
    yield [0.04, 'Мостим улицы'];
    for (const h of plan.houses) { const R = h.rect, r = Math.hypot(R.hx, R.hz) + 3; put(R.x - r, R.z - r, R.x + r, R.z + r, (x, z, k) => { const d = R.dist(x, z); if (d < 2.4) mx(k, 1, 0.78 - d * 0.2); if (d < 0.35) occ[k] = 1; }); }
    for (const y of plan.yards) { const R = y.rect, r = Math.hypot(R.hx, R.hz) + 1; put(R.x - r, R.z - r, R.x + r, R.z + r, (x, z, k) => { if (R.dist(x, z) < 0.1) mx(k, 1, y.kind === 'work' ? 0.8 : 0.34); }); }
    for (const id in plan.marks) { const R = plan.marks[id].rect, r = Math.hypot(R.hx, R.hz) + 5; put(R.x - r, R.z - r, R.x + r, R.z + r, (x, z, k) => { const d = R.dist(x, z); if (this.realm.paved.includes(id)) { if (d < 3.4) mx(k, 2, 1.1 - d * 0.18); } else if (d < 3) mx(k, 1, 0.9 - d * 0.2); if (d < 0.35) occ[k] = 1; }); }
    for (const q of plan.groomed || []) { const R = q.rect, r = Math.hypot(R.hx, R.hz) + q.soft; put(R.x - r, R.z - r, R.x + r, R.z + r, (x, z, k) => { const d = R.dist(x, z); if (d < q.soft) mx(k, q.kind === 'flag' ? 2 : 1, q.v * (1 - Math.max(0, d) / q.soft)); }); } // дворы гильдий
    if (plan.park) { const R = plan.park, r = 17; put(R.x - r, R.z - r, R.x + r, R.z + r, (x, z, k) => { const u = R.lx(x, z), v = R.lz(x, z), e = Math.hypot((u - 1.4) / 7.2, (v - 0.6) / 5.2); if (e < 1.02 || Math.hypot(u + R.hx - 3.4, v + R.hz - 3.2) < 2.6) occ[k] = 1; if (e > 1 && e < 1.28) mx(k, 1, 0.75); }); }
    if (plan.graveyard) { const R = plan.graveyard, r = 15; put(R.x - r, R.z - r, R.x + r, R.z + r, (x, z, k) => { const u = R.lx(x, z), v = R.lz(x, z); if (Math.abs(u) < 0.9 && v > -R.hz + 3.8 && v < R.hz + 3) mx(k, 1, 0.8); if (Math.abs(u) < 1.9 && Math.abs(v + R.hz - 2.3) < 1.7) occ[k] = 1; }); }
    yield [0.07, 'Мостим улицы'];
    for (const s of plan.ways) {
      const p = s.p.p, ch = { dirt: 1, flag: 2 }[s.kind] || 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], R = s.hw + 1.6; put(Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, (x, z, k) => { if (s.gap?.(x, z)) return; const dx = b[0] - a[0], dz = b[1] - a[1], t = sat(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - s.hw; mx(k, ch, 0.5 - d * 0.75); if (d > -0.4) mx(k, 1, 0.8 - Math.max(0, d) * 0.55); }); }
    }
    // просёлки за стенами
    for (const rd of geo.roads) { const q = rd.pts; for (let i = 1; i < q.length; i++) { const ax = q[i - 1][0] - this.ox, az = q[i - 1][1] - this.oz, bx = q[i][0] - this.ox, bz = q[i][1] - this.oz, hw = rd.w - 0.4, R = hw + 2; if (Math.min(ax, bx) > HALF || Math.max(ax, bx) < -HALF || Math.min(az, bz) > HALF || Math.max(az, bz) < -HALF) continue; put(Math.min(ax, bx) - R, Math.min(az, bz) - R, Math.max(ax, bx) + R, Math.max(az, bz) + R, (x, z, k) => { const dx = bx - ax, dz = bz - az, t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)), d = Math.hypot(x - ax - dx * t, z - az - dz * t) - hw; const e = HALF - Math.max(Math.abs(x), Math.abs(z)); mx(k, 1, (0.86 - Math.max(0, d + 0.5) * 0.42) * sat(e / 6)); }); } }
    this.realm.paint(this, T);
    this.ground = A; const t = this.map = new THREE.DataTexture(A, N, N, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    U.uCityMap.value = t; U.uCityRect.value.set(this.ox - HALF, this.oz - HALF, 1 / (2 * HALF), 0);
    // карта высот земли: тень у стен и спад света фонарей
    const hm = new Uint16Array(HM * HM), hp = 2 * HALF / HM; for (let j = 0; j < HM; j++) for (let i = 0; i < HM; i++) hm[j * HM + i] = THREE.DataUtils.toHalfFloat(geo.height((i + 0.5) * hp - HALF + this.ox, (j + 0.5) * hp - HALF + this.oz));
    const ht = new THREE.DataTexture(hm, HM, HM, THREE.RedFormat, THREE.HalfFloatType); ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true; U.uCityH.value = ht;
  }
  cell(x, z) { const i = Math.floor((x + HALF) / (2 * HALF) * MAP), j = Math.floor((z + HALF) / (2 * HALF) * MAP); return i < 0 || j < 0 || i >= MAP || j >= MAP ? -1 : j * MAP + i; }
  /** Насколько густо растёт трава (мировые координаты): 0 — мостовая или дом. */
  grassAt(wx, wz) {
    const k = this.cell(wx - this.ox, wz - this.oz); if (k < 0) return 1; if (this.occ[k]) return 0;
    const A = this.ground, q = k * 4; return 1 - sat(Math.max(A[q] * 1.4, A[q + 1], A[q + 2] * 1.4) / 255 * 1.9 - 0.45);
  }
  /** Покрытие под ногами для звука шагов. */
  surfaceAt(wx, wz) { const k = this.cell(wx - this.ox, wz - this.oz); if (k < 0) return null; const A = this.ground, q = k * 4; return Math.max(A[q], A[q + 2]) > 120 ? 'stone' : A[q + 1] > 110 ? 'dirt' : null; }
  blocked(wx, wz, r) { return this.reserved ? this.reserved.some((o) => o.dist(wx - this.ox, wz - this.oz) < r + 1) : false; }

  // ---------- ночной свет ----------
  bakeLight() {
    const N = LM, px = 2 * HALF / N, F = [new Float32Array(N * N), new Float32Array(N * N), new Float32Array(N * N)];
    const splat = (c, x, z, r, k) => { const i0 = Math.max(0, Math.floor((x - r + HALF) / px)), i1 = Math.min(N - 1, Math.ceil((x + r + HALF) / px)), j0 = Math.max(0, Math.floor((z - r + HALF) / px)), j1 = Math.min(N - 1, Math.ceil((z + r + HALF) / px)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot((i + 0.5) * px - HALF - x, (j + 0.5) * px - HALF - z) / r; if (d < 1) { const v = 1 - d * d; F[c][j * N + i] += k * v * v / (1 + d * d * 5); } } };
    for (const l of this.plan.lamps) splat(0, l.x + Math.sin(l.yaw) * (l.square ? 0 : 0.46), l.z + Math.cos(l.yaw) * (l.square ? 0 : 0.46), l.square ? 13 : 11, 0.62);
    for (const l of this.lights) { if (l.win) { const h = l.y - this.plan.gy(l.x, l.z); splat(1, l.x + l.nx * 1.3, l.z + l.nz * 1.3, 4.6, 0.3 * l.k * (h > 7.5 ? 0 : h > 3.4 ? 0.45 : 1)); } else if (l.fire) { const h = l.y - this.plan.gy(l.x, l.z); if (h < 7.5) splat(2, l.x, l.z, l.r || 9, l.k || 0.6); } }
    const D = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) D[i * 4 + c] = Math.round(255 * Math.sqrt(Math.min(1, F[c][i])));
    const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.uCityLight.value = t;
  }

  // ---------- сетки ----------
  mesh(c) {
    const add = (g, mat, o = {}) => { if (!g.ni) return null; const m = new THREE.Mesh(g.build(), mat); m.castShadow = o.shadow ?? true; m.matrixAutoUpdate = false; if (o.depth) m.customDepthMaterial = o.depth; if (o.order) m.renderOrder = o.order; this.group.add(m); m.updateMatrixWorld(true); return m; };
    const s = c.s; for (const q of this.roofs) if (Math.hypot(q.rect.x - c.x, q.rect.z - c.z) < CH * 1.6) for (const k of ['base', 'flat', 'far', 'near', 'fine']) s[k].shelter(q.rect, q.y, q.top); this.stats = this.stats || { base: 0, flat: 0, far: 0, near: 0, fine: 0, glass: 0, cloth: 0 }; for (const k in this.stats) this.stats[k] += s[k].tris;
    c.base = add(s.base, this.m.solid); c.flat = add(s.flat, this.m.solid, { shadow: false }); c.far = add(s.far, this.m.solid, { shadow: false }); c.near = add(s.near, this.m.solid); c.fine = add(s.fine, this.m.solid, { shadow: false }); c.glass = add(s.glass, this.m.glass, { shadow: false, order: 20 }); c.cloth = add(s.cloth, this.m.cloth, { depth: this.m.clothD });
    c.s = null;
  }
  buildFlames() {
    const n = this.flames.length; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.fCap = n + 256; g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(this.fCap * 4), 4)); g.setAttribute('aInf', new THREE.InstancedBufferAttribute(new Float32Array(this.fCap * 4), 4));
    const m = this.flameMesh = new THREE.Mesh(g, this.m.flame); m.frustumCulled = false; m.renderOrder = 30; m.matrixAutoUpdate = false; this.scene.add(m); this.flamesDirty = true;
  }
  fillFlames(extra) { const g = this.flameMesh.geometry, P = g.attributes.aPos, I = g.attributes.aInf; let i = 0; for (const f of [...this.flames, ...extra]) { if (i >= this.fCap) break; if (f.off) continue; P.setXYZW(i, f.x + this.ox, f.y, f.z + this.oz, f.s); I.setXYZW(i, (f.x * 7.1 + f.z * 3.3) % 40, f.always ? 1 : 0, f.w || 1, 0); i++; } g.instanceCount = i; P.needsUpdate = I.needsUpdate = true; }

  // ---------- вращающиеся части: крылья мельницы, манекены ----------
  /** Герой задел щит или мешок поворотного манекена: перекладина уходит в сторону. */
  bump(s, x, z) {
    const t = s.yaw + s.a, C = Math.cos(t), S = Math.sin(t);
    for (const e of [-1, 1]) {
      const px = s.x + e * s.arm * C - x, pz = s.z - e * s.arm * S - z, d = Math.hypot(px, pz); if (d > 0.56) continue;
      const k = (px * -S + pz * -C) * e >= 0 ? 1 : -1, hard = Math.abs(s.v) < 0.8; s.a += k * Math.min(0.12, (0.56 - d) / s.arm); s.v = k * Math.max(Math.abs(s.v) * 0.8, 1.7); if (hard && this.onBump) this.onBump(s);
    }
  }
  addSpinner(x, y, z, yaw, build, o = {}) { const g = new Geom(1024); build(g); const m = new THREE.Mesh(g.build(), this.m.solid); m.castShadow = true; m.position.set(x, y, z); m.rotation.order = 'YXZ'; m.rotation.y = yaw; this.group.add(m); const s = { mesh: m, x, z, yaw, a: 0, v: 0, axis: o.axis || 'y', wind: o.wind || 0, arm: o.arm || 0, y, speed: o.speed || 0, move: o.move, far: o.far }; this.spinners.push(s); return s; }

  // ---------- башенные часы ----------
  /** Стрелки всех циферблатов: одна сетка, пересобирается раз в игровую минуту. */
  buildClock() { if (!this.clocks.length) return; const m = this.clockMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.m.solid); m.matrixAutoUpdate = false; this.group.add(m); m.updateMatrixWorld(true); this.setClock(600); }
  setClock(min) {
    this.minute = min; min = Math.floor(min); if (min === this.clockMin || !this.clockMesh) return; this.clockMin = min; const g = new Geom(512);
    for (const c of this.clocks) { g.push().move(c.x, c.y, c.z).rotY(c.r); g.mat('metal', c.col || '#2b2c30', { gloss: 0.3 }); for (const [a, L, w, d] of [[(min % 720) / 720, 0.56, 0.1, 0.05], [(min % 60) / 60, 0.86, 0.065, 0.085]]) { const t = Math.PI / 2 - a * Math.PI * 2, x = Math.cos(t), y = Math.sin(t), R = c.R, p = (u, v) => [(x * u - y * v) * R, (y * u + x * v) * R, d]; g.poly([p(-0.16, -w / 2), p(L * 0.8, -w / 2), p(L, 0), p(L * 0.8, w / 2), p(-0.16, w / 2)]); } g.mat('metal', '#d3a945', { gloss: 0.6 }); g.octa(0, 0, 0.09, 0.07); g.pop(); }
    this.clockMesh.geometry.dispose(); this.clockMesh.geometry = g.build();
  }

  // ---------- решётки ворот ----------
  /** o: {id, rect, y, w (половина ширины), h, z} — решётка опускается на ночь. */
  addGate(o) {
    const g = new Geom(1024), n = Math.round(o.w * 2 / 0.42); g.mat('metal', '#45464b', { gloss: 0.4 });
    for (let i = 0; i <= n; i++) { const x = -o.w + 0.06 + (o.w * 2 - 0.12) * i / n; g.box(x - 0.035, -o.h + 0.22, -0.035, x + 0.035, 0, 0.035, 'yY'); g.poly([[x - 0.05, -o.h + 0.24, 0.04], [x, -o.h, 0], [x + 0.05, -o.h + 0.24, 0.04]]); g.poly([[x + 0.05, -o.h + 0.24, -0.04], [x, -o.h, 0], [x - 0.05, -o.h + 0.24, -0.04]]); }
    for (let y = -o.h + 0.5; y < -0.2; y += 0.55) g.box(-o.w, y - 0.03, -0.05, o.w, y + 0.03, 0.05, 'xX');
    const m = new THREE.Mesh(g.build(), this.m.solid); m.castShadow = true; m.position.set(o.rect.wx(0, o.z), o.y + o.h, o.rect.wz(0, o.z)); m.rotation.y = o.rect.r; this.group.add(m);
    const c = this.col.box(new Rect(m.position.x, m.position.z, o.w, 0.12, o.rect.r), o.y - 0.2, o.y + o.h, { gate: true });
    const G = { ...o, mesh: m, solid: c, x: m.position.x, z: m.position.z, open: 1, a: 1, hold: 0 }; this.gates.push(G); this.poseGate(G); return G;
  }
  poseGate(G) { const k = 1 - 0.9 * G.a; G.mesh.scale.y = Math.max(0.1, k); G.mesh.updateMatrix(); G.mesh.updateMatrixWorld(true); G.solid.y0 = G.y + G.h * (1 - k) - 0.1; G.solid.off = G.a > 0.55; }

  // ---------- столкновения: сетка 4 м ----------
  hash() { this.grid = new Map(); this.qid = 1; for (const c of this.col.list) this.addSolid(c); }
  addSolid(c) {
    let x0, z0, x1, z1; if (c.t === 2) { x0 = c.x - c.r; x1 = c.x + c.r; z0 = c.z - c.r; z1 = c.z + c.r; } else { const q = c.rect.corners(); x0 = Math.min(...q.map((p) => p[0])); x1 = Math.max(...q.map((p) => p[0])); z0 = Math.min(...q.map((p) => p[1])); z1 = Math.max(...q.map((p) => p[1])); }
    c.cells = []; for (let j = Math.floor(z0 / 4); j <= Math.floor(z1 / 4); j++) for (let i = Math.floor(x0 / 4); i <= Math.floor(x1 / 4); i++) { const k = (i + 512) * 1024 + j + 512; let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(c); c.cells.push(k); }
  }
  removeSolid(c) { for (const k of c.cells || []) { const l = this.grid.get(k), i = l ? l.indexOf(c) : -1; if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } } }
  /** Все препятствия рядом с точкой (мировые координаты → местные внутри). */
  near(lx, lz, r, fn) { const q = ++this.qid; for (let j = Math.floor((lz - r) / 4); j <= Math.floor((lz + r) / 4); j++) for (let i = Math.floor((lx - r) / 4); i <= Math.floor((lx + r) / 4); i++) { const l = this.grid.get((i + 512) * 1024 + j + 512); if (l) for (const c of l) if (c.q !== q) { c.q = q; fn(c); } } }

  // ---------- точки взаимодействия ----------
  addAct(a) { const k = Math.floor(a.x / 4) * 1000 + Math.floor(a.z / 4); a.cell = k; let l = this.actGrid.get(k); if (!l) this.actGrid.set(k, l = []); l.push(a); }
  removeAct(a) { const l = this.actGrid.get(a.cell), i = l ? l.indexOf(a) : -1; if (i >= 0) l.splice(i, 1); }
  actsNear(x, z, fn) { const i = Math.floor(x / 4), j = Math.floor(z / 4); for (let q = i - 1; q <= i + 1; q++) for (let w = j - 1; w <= j + 1; w++) { const l = this.actGrid.get(q * 1000 + w); if (l) for (const a of l) fn(a); } }

  setQuality(p) { this.detail = p.detail; this.fineR = p.fine; this.shNear = p.shNear; this.propsR = p.props; this.viewD = Math.max(700, p.view * 0.6); this.doors.dirty = true; }
  update(cam, dt) {
    const x = cam.position.x - this.ox, z = cam.position.z - this.oz;
    for (const c of this.chunks.values()) {
      const d = Math.hypot(Math.max(0, Math.abs(c.x - x) - CH / 2), Math.max(0, Math.abs(c.z - z) - CH / 2)), near = c.isNear ? d < this.detail + 6 : d < this.detail, vis = d < this.viewD; c.isNear = near;
      if (c.base) c.base.visible = vis; if (c.flat) c.flat.visible = vis; if (c.far) c.far.visible = vis && !near; if (c.near) { c.near.visible = near; c.near.castShadow = d < this.shNear; } if (c.fine) { c.isFine = d < this.fineR + (c.isFine ? 3 : 0); c.fine.visible = c.isFine; } if (c.glass) c.glass.visible = near; if (c.cloth) c.cloth.visible = d < 260;
    }
    this.time += dt; for (const s of this.spinners) { const d = Math.hypot(s.x - x, s.z - z); s.mesh.visible = d < (s.wind || s.far ? this.viewD : this.detail + 20); if (!s.mesh.visible) continue; if (s.move) { s.move(s, this.time, dt, d); continue; } if (s.speed) s.v = s.speed; else if (s.wind) s.v = s.wind * (0.6 + U.uWind.value.z * 0.8); else { s.v *= Math.exp(-0.55 * dt); if (s.arm && d < s.arm + 0.7) this.bump(s, x, z); } if (Math.abs(s.v) < 0.003 && s.set) continue; s.a += s.v * dt; s.set = true; if (s.axis === 'z') s.mesh.rotation.z = s.a; else s.mesh.rotation.y = s.yaw + s.a; }
    for (const G of this.gates) { if (G.hold > 0) G.hold -= dt; const want = G.open || G.hold > 0 ? 1 : 0; if (Math.abs(G.a - want) > 0.001) { G.a += Math.sign(want - G.a) * Math.min(Math.abs(want - G.a), dt * 0.32); this.poseGate(G); } }
    this.doors.uIn.value = this.rooms?.cur ? 1 : 0; this.doors.update(dt, x, z, Math.min(this.detail + 20, 130));
  }
}
