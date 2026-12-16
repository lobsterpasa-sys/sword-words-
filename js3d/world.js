// ====== 3D-мир: рельеф, вода, небо, ресурсы ======
'use strict';

const WORLD = {
  SIZE: 800, SEG: 256, seed: 1,
  heights: null, colors: null, moist: null,
  objects: [], grid: new Map(), CELL: 8,
  meshes: {}, scene: null,
  spawn: { x: 0, z: 0 }, village: null, ruins: [],
};

function rawHeight(x, z, seed) {
  const half = WORLD.SIZE / 2;
  const dc = Math.hypot(x, z) / half;
  const dsq = Math.max(Math.abs(x), Math.abs(z)) / half;
  const dd = Math.max(dc * 0.9, dsq * 0.95) + (fbm(x / 60, z / 60, seed + 21, 2) - 0.5) * 0.12;
  const e = fbm(x / 170 + 50, z / 170 + 50, seed, 5);
  let h = (e - 0.4) * 36;
  const mm = smooth(0.54, 0.74, fbm(x / 300 + 9, z / 300 + 9, seed + 3, 3));
  const r = 1 - Math.abs(2 * fbm(x / 85, z / 85, seed + 7, 4) - 1);
  h += mm * (r * r * 58 + 6);
  const cflat = smooth(45, 110, Math.hypot(x, z));
  h = lerp(clamp(h * 0.35 + 4, 2.5, 7), h, cflat);
  h -= Math.pow(Math.max(0, dd - 0.7), 2) * 320;
  return h;
}

function genTerrain(seed) {
  const W = WORLD, N = W.SEG + 1, step = W.SIZE / W.SEG, half = W.SIZE / 2;
  W.seed = seed; W.step = step;
  W.heights = new Float32Array(N * N);
  W.moist = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -half + i * step, z = -half + j * step;
    W.heights[j * N + i] = rawHeight(x, z, seed);
    W.moist[j * N + i] = fbm(x / 140 + 70, z / 140 + 70, seed + 11, 4);
  }
}

// Высота рельефа (точно по треугольникам сетки)
function terrainH(x, z) {
  const W = WORLD, N = W.SEG + 1, half = W.SIZE / 2;
  let gx = (x + half) / W.step, gz = (z + half) / W.step;
  if (gx < 0 || gz < 0 || gx >= W.SEG || gz >= W.SEG) return -30;
  const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
  const h00 = W.heights[j * N + i], h10 = W.heights[j * N + i + 1], h01 = W.heights[(j + 1) * N + i], h11 = W.heights[(j + 1) * N + i + 1];
  if (fx + fz <= 1) return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
  return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
}
function moistAt(x, z) {
  const W = WORLD, N = W.SEG + 1, half = W.SIZE / 2;
  const i = clamp(Math.round((x + half) / W.step), 0, W.SEG), j = clamp(Math.round((z + half) / W.step), 0, W.SEG);
  return W.moist[j * N + i];
}
function slopeAt(x, z) {
  const d = 1.5;
  return Math.hypot(terrainH(x + d, z) - terrainH(x - d, z), terrainH(x, z + d) - terrainH(x, z - d)) / (2 * d);
}
function biomeAt(x, z) {
  const h = terrainH(x, z);
  if (h < 0.2) return 'water';
  if (h < 1.3) return 'beach';
  if (h > 44) return 'snow';
  const s = slopeAt(x, z);
  if (h > 26 || s > 0.85) return 'rock';
  const m = moistAt(x, z);
  if (m > 0.55) return 'forest';
  return 'meadow';
}

function terrainColor(h, s, m) {
  if (h < 0.2) return [0.62, 0.58, 0.42];
  if (h < 1.3) return [0.86, 0.79, 0.56];
  let c;
  const dry = [0.56, 0.7, 0.3], lush = [0.24, 0.48, 0.17], fr = [0.2, 0.38, 0.14];
  const t = smooth(0.35, 0.6, m);
  c = m > 0.55 ? [lerp(lush[0], fr[0], smooth(0.55, 0.7, m)), lerp(lush[1], fr[1], smooth(0.55, 0.7, m)), lerp(lush[2], fr[2], smooth(0.55, 0.7, m))] : [lerp(dry[0], lush[0], t), lerp(dry[1], lush[1], t), lerp(dry[2], lush[2], t)];
  const rk = Math.max(smooth(0.6, 1.0, s), smooth(22, 30, h));
  const rock = [0.47, 0.45, 0.42];
  c = [lerp(c[0], rock[0], rk), lerp(c[1], rock[1], rk), lerp(c[2], rock[2], rk)];
  const sn = smooth(40, 48, h) * (1 - smooth(1.1, 1.5, s) * 0.6);
  return [lerp(c[0], 0.95, sn), lerp(c[1], 0.96, sn), lerp(c[2], 0.98, sn)];
}

function buildTerrainMesh() {
  const W = WORLD, N = W.SEG + 1, half = W.SIZE / 2;
  const pos = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = -half + i * W.step, z = -half + j * W.step, h = W.heights[k];
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
    const hx = W.heights[j * N + Math.min(N - 1, i + 1)] - W.heights[j * N + Math.max(0, i - 1)];
    const hz = W.heights[Math.min(N - 1, j + 1) * N + i] - W.heights[Math.max(0, j - 1) * N + i];
    const s = Math.hypot(hx, hz) / (2 * W.step);
    const c = terrainColor(h, s, W.moist[k]);
    const v = (hash2(i, j, 5) - 0.5) * 0.06;
    col[k * 3] = c[0] + v; col[k * 3 + 1] = c[1] + v; col[k * 3 + 2] = c[2] + v;
  }
  const idx = new Uint32Array(W.SEG * W.SEG * 6);
  let p = 0;
  for (let j = 0; j < W.SEG; j++) for (let i = 0; i < W.SEG; i++) {
    const a = j * N + i, b = a + 1, c = a + N, d = c + 1;
    idx[p++] = a; idx[p++] = c; idx[p++] = b;
    idx[p++] = b; idx[p++] = c; idx[p++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  m.receiveShadow = true;
  return m;
}

// ---------- Утилиты геометрии ----------
function part(geo, color, o = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0));
  m.compose(new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0), q, new THREE.Vector3(o.sx || 1, o.sy || 1, o.sz || 1));
  g.applyMatrix4(m);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = o.vary ? (Math.random() - 0.5) * o.vary : 0;
    c[i * 3] = color[0] + v; c[i * 3 + 1] = color[1] + v; c[i * 3 + 2] = color[2] + v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}
function mergeParts(parts) {
  let n = 0;
  for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) { pos.set(p.attributes.position.array, o * 3); col.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const OBJ_GEOS = {};
function buildObjGeos() {
  const G = OBJ_GEOS;
  const brown = [0.42, 0.28, 0.17];
  G.oak = mergeParts([
    part(new THREE.CylinderGeometry(0.22, 0.34, 2.8, 6), brown, { y: 1.4 }),
    part(new THREE.IcosahedronGeometry(1.8, 0), [0.3, 0.55, 0.2], { y: 3.6, vary: 0.06 }),
    part(new THREE.IcosahedronGeometry(1.3, 0), [0.34, 0.6, 0.22], { x: 0.8, y: 4.4, z: 0.3, vary: 0.06 }),
    part(new THREE.IcosahedronGeometry(1.1, 0), [0.28, 0.52, 0.19], { x: -0.7, y: 4.1, z: -0.5, vary: 0.06 }),
  ]);
  G.pine = mergeParts([
    part(new THREE.CylinderGeometry(0.18, 0.28, 2.2, 6), brown, { y: 1.1 }),
    part(new THREE.ConeGeometry(1.7, 2.6, 7), [0.15, 0.37, 0.2], { y: 2.9, vary: 0.04 }),
    part(new THREE.ConeGeometry(1.3, 2.2, 7), [0.17, 0.41, 0.22], { y: 4.1, vary: 0.04 }),
    part(new THREE.ConeGeometry(0.85, 1.8, 7), [0.19, 0.44, 0.24], { y: 5.2, vary: 0.04 }),
  ]);
  G.stump = mergeParts([
    part(new THREE.CylinderGeometry(0.3, 0.38, 0.5, 7), brown, { y: 0.25 }),
    part(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 7), [0.78, 0.62, 0.4], { y: 0.51 }),
  ]);
  const rockG = new THREE.DodecahedronGeometry(1, 0);
  G.rock = mergeParts([part(rockG, [0.52, 0.5, 0.47], { y: 0.35, sx: 1.25, sy: 0.85, vary: 0.05 }), part(new THREE.DodecahedronGeometry(0.6, 0), [0.56, 0.54, 0.5], { x: 0.7, y: 0.2, z: 0.4 })]);
  const spots = (col) => { const a = []; for (let k = 0; k < 7; k++) { const t = k / 7 * Math.PI * 2; a.push(part(new THREE.BoxGeometry(0.22, 0.22, 0.22), col, { x: Math.cos(t) * 1.05, y: 0.35 + (k % 3) * 0.22, z: Math.sin(t) * 0.75, rx: k, ry: k * 2 })); } return a; };
  G.iron_rock = mergeParts([part(rockG, [0.5, 0.44, 0.4], { y: 0.35, sx: 1.2, sy: 0.9 }), ...spots([0.78, 0.45, 0.25])]);
  G.coal_rock = mergeParts([part(rockG, [0.35, 0.34, 0.34], { y: 0.35, sx: 1.2, sy: 0.9 }), ...spots([0.08, 0.08, 0.09])]);
  G.bush = mergeParts([part(new THREE.IcosahedronGeometry(0.75, 0), [0.22, 0.48, 0.2], { y: 0.5, sy: 0.8, vary: 0.05 }), part(new THREE.IcosahedronGeometry(0.5, 0), [0.25, 0.52, 0.22], { x: 0.5, y: 0.4 })]);
  const berries = [];
  for (let k = 0; k < 12; k++) { const t = k * 2.4, yy = 0.3 + (k % 4) * 0.15; berries.push(part(new THREE.IcosahedronGeometry(0.08, 0), k % 2 ? [0.8, 0.1, 0.15] : [0.25, 0.25, 0.8], { x: Math.cos(t) * 0.72, y: yy + 0.1, z: Math.sin(t) * 0.6 })); }
  G.berries = mergeParts(berries);
  const gr = [];
  for (let k = 0; k < 7; k++) gr.push(part(new THREE.ConeGeometry(0.05, 1.0, 3), [0.62, 0.7, 0.3], { x: Math.cos(k) * 0.15, y: 0.5, z: Math.sin(k) * 0.15, rx: Math.cos(k * 3) * 0.3, rz: Math.sin(k * 3) * 0.3, vary: 0.08 }));
  G.grass = mergeParts(gr);
  const hb = [];
  for (let k = 0; k < 5; k++) hb.push(part(new THREE.ConeGeometry(0.06, 0.45, 3), [0.2, 0.6, 0.3], { x: Math.cos(k * 1.3) * 0.1, y: 0.22, z: Math.sin(k * 1.3) * 0.1, rx: Math.cos(k) * 0.4, rz: Math.sin(k) * 0.4 }));
  for (let k = 0; k < 3; k++) hb.push(part(new THREE.IcosahedronGeometry(0.06, 0), [1, 1, 1], { x: Math.cos(k * 2) * 0.12, y: 0.45, z: Math.sin(k * 2) * 0.12 }));
  G.herb = mergeParts(hb);
  G.mushroom = mergeParts([
    part(new THREE.CylinderGeometry(0.06, 0.08, 0.26, 6), [0.92, 0.9, 0.82], { y: 0.13 }),
    part(new THREE.SphereGeometry(0.2, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), [0.8, 0.15, 0.12], { y: 0.24 }),
  ]);
  G.stick = mergeParts([part(new THREE.CylinderGeometry(0.04, 0.05, 1.0, 5), [0.5, 0.33, 0.2], { y: 0.05, rz: Math.PI / 2 }), part(new THREE.CylinderGeometry(0.025, 0.03, 0.35, 4), [0.5, 0.33, 0.2], { x: 0.2, y: 0.1, z: 0.1, rz: Math.PI / 2, ry: 0.7 })]);
  G.pebble = mergeParts([part(new THREE.DodecahedronGeometry(0.22, 0), [0.58, 0.56, 0.53], { y: 0.1, sy: 0.7 })]);
}

// ---------- Размещение ресурсов ----------
function placeObjects() {
  const W = WORLD, half = W.SIZE / 2 - 10, seed = W.seed;
  const step = 3.2;
  W.objects = [];
  const add = (t, x, z, s) => {
    const y = terrainH(x, z);
    W.objects.push({ t, x, y, z, s, ry: hash2(Math.floor(x * 10), Math.floor(z * 10), 3) * 6.28, hp: RES[t].hp || 1, alive: true, respawn: 0, berries: t === 'bush' });
  };
  for (let gz = -half; gz < half; gz += step) for (let gx = -half; gx < half; gx += step) {
    const ix = Math.round(gx / step), iz = Math.round(gz / step);
    const x = gx + (hash2(ix, iz, seed + 31) - 0.5) * step * 0.9, z = gz + (hash2(ix, iz, seed + 32) - 0.5) * step * 0.9;
    const b = biomeAt(x, z), r = hash2(ix, iz, seed + 33), s = 0.8 + hash2(ix, iz, seed + 34) * 0.5;
    const h = terrainH(x, z);
    switch (b) {
      case 'forest': {
        const dens = smooth(0.55, 0.7, moistAt(x, z));
        if (r < 0.12 + dens * 0.2) add(h > 16 || hash2(ix, iz, 9) < 0.3 ? 'pine' : 'oak', x, z, s);
        else if (r < 0.36) { } // пусто
        else if (r < 0.39) add('bush', x, z, s * 0.9);
        else if (r < 0.415) add('mushroom', x, z, 1);
        else if (r < 0.44) add('stick', x, z, 1);
        else if (r < 0.45) add('pebble', x, z, 1);
        else if (r < 0.46) add('herb', x, z, 1);
        break;
      }
      case 'meadow':
        if (r < 0.022) add(h > 14 ? 'pine' : 'oak', x, z, s);
        else if (r < 0.04) add('bush', x, z, s * 0.9);
        else if (r < 0.09) add('grass', x, z, s);
        else if (r < 0.1) add('herb', x, z, 1);
        else if (r < 0.112) add('stick', x, z, 1);
        else if (r < 0.126) add('pebble', x, z, 1);
        else if (r < 0.132) add('rock', x, z, s * 0.9);
        break;
      case 'rock':
        if (r < 0.06) add('rock', x, z, s * 1.1);
        else if (r < 0.085) add('iron_rock', x, z, s);
        else if (r < 0.11) add('coal_rock', x, z, s);
        else if (r < 0.13 && h < 34) add('pine', x, z, s * 0.9);
        else if (r < 0.16) add('pebble', x, z, 1);
        break;
      case 'snow':
        if (r < 0.03) add('rock', x, z, s);
        else if (r < 0.045) add('iron_rock', x, z, s);
        break;
      case 'beach':
        if (r < 0.03) add('stick', x, z, 1);
        else if (r < 0.06) add('pebble', x, z, 1);
        break;
    }
  }
}

function clearObjectsAround(x, z, r) {
  for (const o of WORLD.objects) if (Math.hypot(o.x - x, o.z - z) < r) o.removed = true;
}

function buildObjectMeshes(scene) {
  const W = WORLD;
  W.objects = W.objects.filter(o => !o.removed);
  const byType = {};
  W.objects.forEach((o, i) => { o.id = i; (byType[o.t] = byType[o.t] || []).push(o); });
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const mk = (key, geo, list, shadow) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    m.castShadow = shadow; m.receiveShadow = false;
    list.forEach((o, i) => {
      dummy.position.set(o.x, o.y - 0.05, o.z); dummy.rotation.set(0, o.ry, 0); dummy.scale.setScalar(o.s); dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      const v = 0.85 + hash2(i, list.length, 7) * 0.3;
      color.setRGB(v, v, v); m.setColorAt(i, color);
    });
    m.count = list.length;
    m.instanceMatrix.needsUpdate = true;
    scene.add(m);
    W.meshes[key] = m;
    return m;
  };
  for (const t of Object.keys(RES)) {
    const list = byType[t] || [];
    list.forEach((o, i) => o.inst = i);
    mk(t, OBJ_GEOS[t], list, ['oak', 'pine', 'rock', 'iron_rock', 'coal_rock'].includes(t));
  }
  mk('berries', OBJ_GEOS.berries, byType.bush || [], false);
  const trees = (byType.oak || []).concat(byType.pine || []);
  trees.forEach((o, i) => o.stump = i);
  mk('stump', OBJ_GEOS.stump, trees, false);
  for (let i = 0; i < trees.length; i++) setInstVisible('stump', i, null);
  // сетка для поиска
  W.grid = new Map();
  for (const o of W.objects) {
    const k = Math.floor(o.x / W.CELL) + ',' + Math.floor(o.z / W.CELL);
    if (!W.grid.has(k)) W.grid.set(k, []);
    W.grid.get(k).push(o);
  }
}
const _dm = new THREE.Object3D();
function setInstVisible(key, i, o) {
  const m = WORLD.meshes[key];
  if (!o) { _dm.position.set(0, -999, 0); _dm.scale.setScalar(0.0001); }
  else { _dm.position.set(o.x, o.y - 0.05, o.z); _dm.rotation.set(0, o.ry, 0); _dm.scale.setScalar(o.s); }
  _dm.updateMatrix();
  m.setMatrixAt(i, _dm.matrix);
  m.instanceMatrix.needsUpdate = true;
}
function objectsNear(x, z, r) {
  const W = WORLD, out = [];
  const c0x = Math.floor((x - r) / W.CELL), c1x = Math.floor((x + r) / W.CELL), c0z = Math.floor((z - r) / W.CELL), c1z = Math.floor((z + r) / W.CELL);
  for (let cz = c0z; cz <= c1z; cz++) for (let cx = c0x; cx <= c1x; cx++) {
    const l = W.grid.get(cx + ',' + cz);
    if (l) for (const o of l) out.push(o);
  }
  return out;
}
function removeObject(o, respawnTime) {
  o.alive = false; o.respawn = respawnTime;
  setInstVisible(o.t, o.inst, null);
  if (o.t === 'bush') setInstVisible('berries', o.inst, null);
  if (o.stump !== undefined) setInstVisible('stump', o.stump, o);
}
function restoreObject(o) {
  o.alive = true; o.hp = RES[o.t].hp || 1;
  setInstVisible(o.t, o.inst, o);
  if (o.t === 'bush') { o.berries = true; setInstVisible('berries', o.inst, o); }
  if (o.stump !== undefined) setInstVisible('stump', o.stump, null);
}

// ---------- Декоративная трава вокруг игрока ----------
const DECO = { mesh: null, cx: 1e9, cz: 1e9, max: 2600 };
function buildDecoGrass(scene) {
  const blade = [];
  const offs = [[0, 0, 0.38], [0.09, 0.05, 0.3], [-0.08, 0.06, 0.33], [0.03, -0.09, 0.27], [-0.05, -0.06, 0.24]];
  for (const [ox, oz, h] of offs) {
    const g = new THREE.ConeGeometry(0.035, h, 3);
    blade.push(part(g, [0.36, 0.55, 0.22], { x: ox, y: h / 2, z: oz }));
  }
  const geo = mergeParts(blade);
  const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), DECO.max);
  m.count = 0; m.frustumCulled = false;
  scene.add(m);
  DECO.mesh = m;
}
function updateDecoGrass(px, pz) {
  if (Math.hypot(px - DECO.cx, pz - DECO.cz) < 6) return;
  DECO.cx = px; DECO.cz = pz;
  const m = DECO.mesh, R = 32, st = 1.3, col = new THREE.Color();
  let n = 0;
  for (let gz = Math.floor((pz - R) / st); gz <= Math.floor((pz + R) / st); gz++) for (let gx = Math.floor((px - R) / st); gx <= Math.floor((px + R) / st); gx++) {
    if (n >= DECO.max) break;
    const r = hash2(gx, gz, 77);
    if (r > 0.5) continue;
    const x = gx * st + hash2(gx, gz, 78) * st, z = gz * st + hash2(gx, gz, 79) * st;
    if ((x - px) ** 2 + (z - pz) ** 2 > R * R) continue;
    const b = biomeAt(x, z);
    if (b !== 'meadow' && b !== 'forest') continue;
    _dm.position.set(x, terrainH(x, z) - 0.02, z); _dm.rotation.set(0, r * 20, 0); _dm.scale.setScalar(0.8 + hash2(gx, gz, 80) * 0.8); _dm.updateMatrix();
    m.setMatrixAt(n, _dm.matrix);
    const m2 = moistAt(x, z);
    col.setRGB(1.05 - m2 * 0.5, 0.95 - m2 * 0.2, 0.8 - m2 * 0.3); m.setColorAt(n, col);
    n++;
  }
  m.count = n;
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
}

// ---------- Вода, небо ----------
function buildWater(scene) {
  const g = new THREE.PlaneGeometry(3000, 3000, 1, 1);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x2f74b5, transparent: true, opacity: 0.78 }));
  m.position.y = 0;
  m.receiveShadow = true;
  scene.add(m);
  WORLD.water = m;
}
function buildSky(scene) {
  const g = new THREE.SphereGeometry(1200, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x3a7bd5) }, horizon: { value: new THREE.Color(0xbfe3ff) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(0xfff2c0) }, moonDir: { value: new THREE.Vector3(0, -1, 0) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 moonDir; varying vec3 vP;
      void main(){ float h = max(vP.y, 0.0); vec3 c = mix(horizon, top, pow(h, 0.55));
      if (vP.y < 0.0) c = horizon * 0.85;
      float s = max(dot(vP, normalize(sunDir)), 0.0);
      c += sunCol * (pow(s, 600.0) * 2.0 + pow(s, 8.0) * 0.25);
      float m = max(dot(vP, normalize(moonDir)), 0.0);
      c += vec3(0.85,0.9,1.0) * pow(m, 900.0) * 1.5;
      gl_FragColor = vec4(c, 1.0); }`,
  });
  const sky = new THREE.Mesh(g, mat);
  sky.renderOrder = -1;
  scene.add(sky);
  WORLD.sky = sky;
  // звёзды
  const sp = [];
  for (let i = 0; i < 1500; i++) {
    const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    if (u < 0.05) continue;
    sp.push(Math.cos(t) * r * 1100, u * 1100, Math.sin(t) * r * 1100);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(stars);
  WORLD.stars = stars;
  // облака
  const cparts = [];
  for (let k = 0; k < 6; k++) cparts.push(part(new THREE.IcosahedronGeometry(6 + (k % 3) * 2, 1), [1, 1, 1], { x: (k - 2.5) * 7, y: (k % 2) * 2, z: (k % 3 - 1) * 4, sy: 0.55 }));
  const cg = mergeParts(cparts);
  const clouds = new THREE.InstancedMesh(cg, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.9, flatShading: true }), 40);
  for (let i = 0; i < 40; i++) {
    _dm.position.set((Math.random() - 0.5) * 1100, 110 + Math.random() * 40, (Math.random() - 0.5) * 1100);
    _dm.rotation.set(0, Math.random() * 6, 0); _dm.scale.setScalar(0.8 + Math.random() * 1.2); _dm.updateMatrix();
    clouds.setMatrixAt(i, _dm.matrix);
  }
  clouds.frustumCulled = false;
  scene.add(clouds);
  WORLD.clouds = clouds;
}

// Карта мира для мини-карты
function buildMapImage() {
  const W = WORLD, N = W.SEG + 1;
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, h = W.heights[k];
    let col;
    if (h < 0) { const d = clamp(-h / 15, 0, 1); col = [0.25 - d * 0.1, 0.5 - d * 0.2, 0.75 - d * 0.2]; }
    else {
      const hx = W.heights[j * N + Math.min(N - 1, i + 1)] - W.heights[j * N + Math.max(0, i - 1)];
      const hz = W.heights[Math.min(N - 1, j + 1) * N + i] - W.heights[Math.max(0, j - 1) * N + i];
      col = terrainColor(h, Math.hypot(hx, hz) / (2 * W.step), W.moist[k]);
      const shade = clamp(1 + (hx - hz) * 0.08, 0.7, 1.25);
      col = col.map(v => v * shade);
    }
    img.data[k * 4] = col[0] * 255; img.data[k * 4 + 1] = col[1] * 255; img.data[k * 4 + 2] = col[2] * 255; img.data[k * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  W.mapImg = c;
}

// Поиск мест: точка появления, деревня, руины
function findSpots() {
  const W = WORLD, rng = mulberry32(W.seed + 99);
  const flatness = (x, z, r) => {
    let mn = 1e9, mx = -1e9;
    for (let dz = -r; dz <= r; dz += r / 3) for (let dx = -r; dx <= r; dx += r / 3) { const h = terrainH(x + dx, z + dz); mn = Math.min(mn, h); mx = Math.max(mx, h); }
    return { range: mx - mn, min: mn, max: mx };
  };
  let best = null;
  for (let k = 0; k < 400; k++) {
    const a = rng() * 6.28, d = rng() * 60;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const f = flatness(x, z, 6);
    if (f.min > 1.5 && f.range < 1.5) { best = { x, z }; break; }
  }
  W.spawn = best || { x: 0, z: 0 };
  // деревня
  let vbest = null, vscore = 1e9;
  for (let k = 0; k < 600; k++) {
    const a = rng() * 6.28, d = 35 + rng() * 50;
    const x = W.spawn.x + Math.cos(a) * d, z = W.spawn.z + Math.sin(a) * d;
    const f = flatness(x, z, 16);
    if (f.min < 1.5) continue;
    if (f.range < vscore) { vscore = f.range; vbest = { x, z, y: f.max }; }
  }
  W.village = vbest;
  // руины
  W.ruins = [];
  for (let k = 0; k < 6000 && W.ruins.length < 4; k++) {
    const x = (rng() - 0.5) * W.SIZE * 0.85, z = (rng() - 0.5) * W.SIZE * 0.85;
    if (Math.hypot(x - W.spawn.x, z - W.spawn.z) < 110) continue;
    if (W.ruins.some(r => Math.hypot(r.x - x, r.z - z) < 120)) continue;
    const h = terrainH(x, z);
    if (h < 6 || h > 34) continue;
    const f = flatness(x, z, 7);
    if (f.range > 3.5) continue;
    W.ruins.push({ x, z, y: f.max });
  }
}
