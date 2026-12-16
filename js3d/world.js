// ====== 3D-мир: континент, страны, рельеф, вода, небо, ресурсы ======
'use strict';

const WORLD = {
  SIZE: 2000, SEG: 512, seed: 1,
  heights: null, moist: null, realm: null, realm2: null, rborder: null, road: null, pave: null, town: null, colors: null,
  objects: [], grid: new Map(), CELL: 8,
  meshes: {}, far: {}, scene: null,
  spawn: { x: 0, z: 0 }, settlements: [], roads: [], ruins: [], realmCenters: [], waypoints: [],
};
const REALM_IDX = {}; REALMS.forEach((r, i) => REALM_IDX[r.id] = i);

// ---------- Страны ----------
function setRealmCenters(seed) {
  const rng = mulberry32(seed + 5), half = WORLD.SIZE / 2;
  WORLD.realmCenters = REALMS.map(r => { const a = r.ang + (rng() - 0.5) * 0.35, d = half * (0.44 + rng() * 0.06); return { x: Math.cos(a) * d, z: Math.sin(a) * d }; });
}
function realmInfo(x, z) {
  const S = WORLD.seed;
  const wx = x + (fbm(x / 300 + 3, z / 300 + 3, S + 51, 3) - 0.5) * 320, wz = z + (fbm(x / 300 + 11, z / 300 + 11, S + 52, 3) - 0.5) * 320;
  let d1 = 1e9, d2 = 1e9, i1 = 0, i2 = 0;
  WORLD.realmCenters.forEach((c, i) => {
    const d = Math.hypot(wx - c.x, wz - c.z);
    if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = i; } else if (d < d2) { d2 = d; i2 = i; }
  });
  return [i1, i2, d2 - d1];
}
function heightRealm(x, z, ri, S) {
  const e = fbm(x / 230 + 50, z / 230 + 50, S, 5);
  const hills = (e - 0.42) * 38;
  const mm = smooth(0.55, 0.78, fbm(x / 380 + 9, z / 380 + 9, S + 3, 3));
  const rr = 1 - Math.abs(2 * fbm(x / 110, z / 110, S + 7, 4) - 1);
  const id = REALMS[ri].id;
  let h;
  if (id === 'velmar') h = 4 + hills * 0.75 + mm * (rr * rr * 48 + 4);
  else if (id === 'hild') h = 5 + hills * 1.0 + mm * (rr * rr * 80 + 12) + smooth(0.45, 0.7, e) * 10;
  else if (id === 'lunx') {
    h = 4 + hills * 0.8 + mm * (rr * rr * 40 + 4);
    const k = fbm(x / 26, z / 26, S + 77, 2), zone = smooth(0.42, 0.58, fbm(x / 240 + 5, z / 240 + 5, S + 79, 2));
    h += smooth(0.62, 0.7, k) * (22 + 30 * fbm(x / 60, z / 60, S + 78, 2)) * zone;
  } else {
    const dn = Math.abs(Math.sin((x * 0.6 + z * 0.8) / 20 + fbm(x / 110, z / 110, S + 81, 3) * 7));
    h = 5 + hills * 0.35 + dn * dn * 3.5;
    const ms = fbm(x / 170 + 2, z / 170 + 2, S + 83, 3);
    h += smooth(0.6, 0.63, ms) * 16 + smooth(0.7, 0.72, ms) * 9;
    h -= smooth(0.68, 0.8, fbm(x / 80 + 4, z / 80 + 4, S + 85, 2)) * 12;
  }
  return h;
}
function rawHeight(x, z, S, info) {
  const half = WORLD.SIZE / 2;
  const [i1, i2, b] = info;
  let h = heightRealm(x, z, i1, S);
  if (b < 80) h = lerp(heightRealm(x, z, i2, S), h, 0.5 + 0.5 * smooth(0, 80, b));
  const rid = 1 - smooth(0, 60, b);
  if (rid > 0) {
    const pass = smooth(0.38, 0.55, fbm(x / 170, z / 170, S + 91, 2));
    const rr = 1 - Math.abs(2 * fbm(x / 70, z / 70, S + 93, 3) - 1);
    h += rid * pass * (14 + rr * 30);
  }
  const dc = Math.hypot(x, z) / half, dsq = Math.max(Math.abs(x), Math.abs(z)) / half;
  const dd = Math.max(dc * 0.92, dsq * 0.97) + (fbm(x / 90, z / 90, S + 21, 3) - 0.5) * 0.16;
  h -= Math.pow(Math.max(0, dd - 0.72), 2) * 420;
  return h;
}

function genTerrain(seed) {
  const W = WORLD, N = W.SEG + 1, step = W.SIZE / W.SEG, half = W.SIZE / 2;
  W.seed = seed; W.step = step;
  setRealmCenters(seed);
  W.heights = new Float32Array(N * N); W.moist = new Float32Array(N * N);
  W.realm = new Uint8Array(N * N); W.realm2 = new Uint8Array(N * N); W.rborder = new Float32Array(N * N);
  W.road = new Float32Array(N * N); W.pave = new Float32Array(N * N); W.town = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -half + i * step, z = -half + j * step, k = j * N + i;
    const info = realmInfo(x, z);
    W.realm[k] = info[0]; W.realm2[k] = info[1]; W.rborder[k] = info[2];
    W.heights[k] = rawHeight(x, z, seed, info);
    W.moist[k] = fbm(x / 140 + 70, z / 140 + 70, seed + 11, 4);
  }
}

function vIdx(x, z) {
  const W = WORLD, half = W.SIZE / 2;
  const i = clamp(Math.round((x + half) / W.step), 0, W.SEG), j = clamp(Math.round((z + half) / W.step), 0, W.SEG);
  return j * (W.SEG + 1) + i;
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
function moistAt(x, z) { return WORLD.moist[vIdx(x, z)]; }
function realmAt(x, z) { return WORLD.realm[vIdx(x, z)]; }
function townAt(x, z) { return WORLD.town[vIdx(x, z)]; }
function roadAt(x, z) { const k = vIdx(x, z); return Math.max(WORLD.road[k], WORLD.pave[k]); }
function slopeAt(x, z) {
  const d = 1.5;
  return Math.hypot(terrainH(x + d, z) - terrainH(x - d, z), terrainH(x, z + d) - terrainH(x, z - d)) / (2 * d);
}
function biomeAt(x, z) {
  const h = terrainH(x, z);
  if (h < 0.2) return 'water';
  if (h < 1.4) return 'beach';
  const k = vIdx(x, z);
  if (WORLD.town[k]) return 'town';
  const R = REALMS[WORLD.realm[k]];
  if (h > R.snow + 3) return 'snow';
  const s = slopeAt(x, z);
  if (s > 0.85 || (h > 30 && R.id !== 'zar')) return 'rock';
  const m = WORLD.moist[k];
  if (R.id === 'zar') return h < 4.5 && m > 0.6 ? 'oasis' : 'desert';
  if (m > 0.55) return 'forest';
  return 'meadow';
}

const _L3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function terrainColorRealm(h, s, m, ri) {
  const id = REALMS[ri].id;
  if (h < 0.2) return id === 'zar' ? [0.82, 0.7, 0.5] : [0.64, 0.62, 0.46];
  if (h < 1.4) return id === 'hild' ? [0.68, 0.68, 0.64] : [0.9, 0.82, 0.6];
  let c;
  if (id === 'velmar') c = _L3(_L3([0.58, 0.79, 0.3], [0.38, 0.67, 0.25], smooth(0.3, 0.55, m)), [0.25, 0.52, 0.2], smooth(0.55, 0.72, m));
  else if (id === 'hild') c = _L3(_L3([0.48, 0.6, 0.38], [0.33, 0.5, 0.33], smooth(0.3, 0.6, m)), [0.84, 0.88, 0.93], smooth(0.6, 0.66, m) * 0.9);
  else if (id === 'lunx') c = _L3(_L3([0.5, 0.74, 0.3], [0.32, 0.62, 0.28], smooth(0.3, 0.55, m)), [0.88, 0.64, 0.26], smooth(0.6, 0.7, m) * 0.75);
  else {
    c = _L3([0.88, 0.74, 0.5], [0.82, 0.64, 0.42], smooth(0.4, 0.6, m));
    if (h < 4.5 && m > 0.58) c = _L3(c, [0.46, 0.7, 0.3], smooth(0.58, 0.66, m) * (1 - smooth(3, 4.5, h)));
  }
  const rockC = id === 'zar' ? [0.8, 0.52, 0.35] : id === 'hild' ? [0.54, 0.57, 0.62] : id === 'lunx' ? [0.64, 0.6, 0.52] : [0.58, 0.56, 0.52];
  const rk = Math.max(smooth(0.6, 1.0, s), id === 'zar' ? 0 : smooth(26, 34, h));
  c = _L3(c, rockC, rk);
  const sl = REALMS[ri].snow, sn = smooth(sl - 4, sl + 4, h) * (1 - smooth(1.1, 1.6, s) * 0.6);
  return _L3(c, [0.86, 0.9, 0.95], sn);
}
function vertexColor(k, h, s) {
  const W = WORLD, m = W.moist[k];
  let c = terrainColorRealm(h, s, m, W.realm[k]);
  const b = W.rborder[k];
  if (b < 50 && W.realm2[k] !== W.realm[k]) c = _L3(terrainColorRealm(h, s, m, W.realm2[k]), c, 0.5 + 0.5 * smooth(0, 50, b));
  const id = REALMS[W.realm[k]].id;
  if (W.road[k] > 0) c = _L3(c, id === 'zar' ? [0.82, 0.66, 0.44] : id === 'hild' ? [0.62, 0.58, 0.52] : [0.76, 0.63, 0.44], W.road[k] * 0.92);
  if (W.pave[k] > 0) c = _L3(c, id === 'zar' ? [0.92, 0.82, 0.64] : id === 'lunx' ? [0.7, 0.66, 0.6] : [0.7, 0.69, 0.66], W.pave[k]);
  return c;
}

function buildTerrainMesh(scene) {
  const W = WORLD, N = W.SEG + 1, half = W.SIZE / 2, st = W.step;
  const H = (i, j) => W.heights[clamp(j, 0, W.SEG) * N + clamp(i, 0, W.SEG)];
  W.colors = new Float32Array(N * N * 3);
  W.normals = new Float32Array(N * N * 3);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, h = W.heights[k];
    const hx = H(i + 1, j) - H(i - 1, j), hz = H(i, j + 1) - H(i, j - 1);
    const s = Math.hypot(hx, hz) / (2 * st);
    const c = vertexColor(k, h, s), v = (hash2(i, j, 5) - 0.5) * 0.04;
    W.colors[k * 3] = c[0] + v; W.colors[k * 3 + 1] = c[1] + v; W.colors[k * 3 + 2] = c[2] + v;
    const nx = -hx / (2 * st), nz = -hz / (2 * st), nl = Math.hypot(nx, 1, nz);
    W.normals[k * 3] = nx / nl; W.normals[k * 3 + 1] = 1 / nl; W.normals[k * 3 + 2] = nz / nl;
  }
  const mat = terrainMaterial();
  const CH = 64, chunks = W.SEG / CH;
  const M = CH + 1;
  const idx = new Uint16Array(CH * CH * 6);
  let p = 0;
  for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
    const a = j * M + i, b = a + 1, c = a + M, d = c + 1;
    idx[p++] = a; idx[p++] = c; idx[p++] = b; idx[p++] = b; idx[p++] = c; idx[p++] = d;
  }
  const index = new THREE.BufferAttribute(idx, 1);
  W.terrainChunks = [];
  for (let cj = 0; cj < chunks; cj++) for (let ci = 0; ci < chunks; ci++) {
    const pos = new Float32Array(M * M * 3), col = new Float32Array(M * M * 3), nor = new Float32Array(M * M * 3);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const gi = ci * CH + i, gj = cj * CH + j, k = gj * N + gi, o = (j * M + i) * 3;
      pos[o] = -half + gi * st; pos[o + 1] = W.heights[k]; pos[o + 2] = -half + gj * st;
      col[o] = W.colors[k * 3]; col[o + 1] = W.colors[k * 3 + 1]; col[o + 2] = W.colors[k * 3 + 2];
      nor[o] = W.normals[k * 3]; nor[o + 1] = W.normals[k * 3 + 1]; nor[o + 2] = W.normals[k * 3 + 2];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(index);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    scene.add(m);
    W.terrainChunks.push(m);
  }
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
    const v = o.vary ? (hash2(i, n, 3) - 0.5) * o.vary : 0;
    c[i * 3] = color[0] + v; c[i * 3 + 1] = color[1] + v; c[i * 3 + 2] = color[2] + v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (o.up) { const nr = g.attributes.normal; for (let i = 0; i < n; i++) nr.setXYZ(i, 0, 1, 0); }
  return g;
}
function mergeParts(parts) {
  if (parts.every(p => p.attributes.normal)) return mergeMeshParts(parts);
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
const Ico = (r, d) => new THREE.IcosahedronGeometry(r, d === undefined ? ICO_DETAIL : d);

const OBJ_GEOS = {}, FAR_GEOS = {}, MID_GEOS = {};
let ICO_DETAIL = 1;
const TREE_TYPES = ['oak', 'pine', 'birch', 'maple', 'palm'];
function buildObjGeos() {
  ICO_DETAIL = 0; buildTreeGeos(MID_GEOS);
  ICO_DETAIL = 1; buildTreeGeos(OBJ_GEOS);
  buildSmallGeos();
}
function buildTreeGeos(G) {
  const brown = [0.46, 0.31, 0.2];
  G.oak = mergeParts([
    part(new THREE.CylinderGeometry(0.2, 0.34, 2.9, 7), brown, { y: 1.45 }),
    part(new THREE.CylinderGeometry(0.07, 0.1, 1.2, 5), brown, { x: 0.45, y: 2.6, rz: -0.7 }),
    part(Ico(1.75), [0.34, 0.6, 0.22], { y: 3.7, vary: 0.04 }),
    part(Ico(1.3), [0.42, 0.68, 0.26], { x: 0.95, y: 4.3, z: 0.3, vary: 0.04 }),
    part(Ico(1.25), [0.3, 0.55, 0.2], { x: -0.85, y: 4.0, z: -0.5, vary: 0.04 }),
    part(Ico(1.05), [0.46, 0.72, 0.3], { x: 0.1, y: 5.0, z: -0.2, vary: 0.04 }),
  ]);
  G.pine = mergeParts([
    part(new THREE.CylinderGeometry(0.16, 0.28, 2.4, 6), brown, { y: 1.2 }),
    part(new THREE.ConeGeometry(1.8, 2.6, 8), [0.15, 0.42, 0.3], { y: 2.8 }),
    part(new THREE.ConeGeometry(1.4, 2.3, 8), [0.17, 0.47, 0.32], { y: 4.0 }),
    part(new THREE.ConeGeometry(0.95, 2.0, 8), [0.2, 0.52, 0.34], { y: 5.2 }),
    part(new THREE.ConeGeometry(0.5, 1.3, 8), [0.24, 0.56, 0.36], { y: 6.2 }),
  ]);
  const birchTrunk = [part(new THREE.CylinderGeometry(0.12, 0.17, 4.2, 7), [0.93, 0.92, 0.88], { y: 2.1 })];
  for (let k = 0; k < 6; k++) birchTrunk.push(part(new THREE.BoxGeometry(0.1, 0.05, 0.08), [0.15, 0.14, 0.12], { x: Math.cos(k * 2.1) * 0.15, y: 0.6 + k * 0.55, z: Math.sin(k * 2.1) * 0.15, ry: k * 2.1 }));
  G.birch = mergeParts(birchTrunk.concat([
    part(Ico(1.2), [0.56, 0.74, 0.28], { y: 4.6, sy: 1.35, vary: 0.04 }),
    part(Ico(0.9), [0.64, 0.8, 0.32], { x: 0.6, y: 4.0, z: 0.2, sy: 1.3, vary: 0.04 }),
    part(Ico(0.85), [0.5, 0.7, 0.26], { x: -0.5, y: 5.3, z: -0.3, sy: 1.3, vary: 0.04 }),
  ]));
  G.maple = mergeParts([
    part(new THREE.CylinderGeometry(0.18, 0.3, 2.6, 7), [0.36, 0.24, 0.18], { y: 1.3 }),
    part(Ico(1.6), [1.0, 0.5, 0.2], { y: 3.5, sy: 0.85, vary: 0.05 }),
    part(Ico(1.25), [1.0, 0.62, 0.24], { x: 1.0, y: 3.9, z: 0.4, sy: 0.85, vary: 0.05 }),
    part(Ico(1.2), [0.95, 0.38, 0.18], { x: -0.9, y: 3.8, z: -0.4, sy: 0.85, vary: 0.05 }),
    part(Ico(1.0), [1.0, 0.7, 0.28], { y: 4.6, sy: 0.85, vary: 0.05 }),
  ]);
  const palm = [];
  for (let k = 0; k < 6; k++) palm.push(part(new THREE.CylinderGeometry(0.15 - k * 0.012, 0.19 - k * 0.012, 0.95, 7), k % 2 ? [0.62, 0.48, 0.32] : [0.55, 0.42, 0.28], { x: k * k * 0.025, y: 0.45 + k * 0.9, rz: -k * 0.05 }));
  const top = { x: 0.9, y: 5.3 };
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2;
    palm.push(part(new THREE.ConeGeometry(0.32, 2.6, 4), k % 2 ? [0.28, 0.62, 0.22] : [0.34, 0.68, 0.26], { x: top.x + Math.cos(a) * 1.15, y: top.y - 0.25, z: Math.sin(a) * 1.15, rx: Math.sin(a) * 1.9, rz: -Math.cos(a) * 1.9, sz: 0.25, sx: 1 }));
  }
  for (let k = 0; k < 3; k++) palm.push(part(Ico(0.16, 0), [0.45, 0.3, 0.15], { x: top.x + Math.cos(k * 2) * 0.2, y: top.y - 0.25, z: Math.sin(k * 2) * 0.2 }));
  G.palm = mergeParts(palm);
}
function buildSmallGeos() {
  const G = OBJ_GEOS, F = FAR_GEOS, brown = [0.46, 0.31, 0.2];
  G.stump = mergeParts([
    part(new THREE.CylinderGeometry(0.3, 0.38, 0.5, 7), brown, { y: 0.25 }),
    part(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 7), [0.82, 0.66, 0.42], { y: 0.51 }),
  ]);
  const rockG = new THREE.DodecahedronGeometry(1, 0);
  G.rock = mergeParts([part(rockG, [0.6, 0.58, 0.55], { y: 0.35, sx: 1.25, sy: 0.85 }), part(new THREE.DodecahedronGeometry(0.6, 0), [0.64, 0.62, 0.58], { x: 0.7, y: 0.2, z: 0.4 })]);
  const spots = (col) => { const a = []; for (let k = 0; k < 7; k++) { const t = k / 7 * Math.PI * 2; a.push(part(new THREE.OctahedronGeometry(0.16, 0), col, { x: Math.cos(t) * 1.05, y: 0.35 + (k % 3) * 0.22, z: Math.sin(t) * 0.75, rx: k, ry: k * 2 })); } return a; };
  G.iron_rock = mergeParts([part(rockG, [0.56, 0.5, 0.46], { y: 0.35, sx: 1.2, sy: 0.9 }), ...spots([0.92, 0.55, 0.3])]);
  G.coal_rock = mergeParts([part(rockG, [0.42, 0.41, 0.41], { y: 0.35, sx: 1.2, sy: 0.9 }), ...spots([0.1, 0.1, 0.12])]);
  G.bush = mergeParts([part(Ico(0.75), [0.26, 0.54, 0.22], { y: 0.5, sy: 0.8 }), part(Ico(0.5), [0.3, 0.6, 0.25], { x: 0.5, y: 0.4 }), part(Ico(0.45), [0.24, 0.5, 0.2], { x: -0.45, y: 0.35, z: 0.2 })]);
  const berries = [];
  for (let k = 0; k < 12; k++) { const t = k * 2.4, yy = 0.3 + (k % 4) * 0.15; berries.push(part(Ico(0.08, 0), k % 2 ? [0.9, 0.12, 0.18] : [0.3, 0.3, 0.9], { x: Math.cos(t) * 0.72, y: yy + 0.1, z: Math.sin(t) * 0.6 })); }
  G.berries = mergeParts(berries);
  const gr = [];
  for (let k = 0; k < 9; k++) gr.push(part(new THREE.ConeGeometry(0.05, 1.0, 3), [0.72, 0.76, 0.34], { x: Math.cos(k) * 0.15, y: 0.5, z: Math.sin(k) * 0.15, rx: Math.cos(k * 3) * 0.3, rz: Math.sin(k * 3) * 0.3, up: true }));
  G.grass = mergeParts(gr);
  const hb = [];
  for (let k = 0; k < 5; k++) hb.push(part(new THREE.ConeGeometry(0.06, 0.45, 3), [0.2, 0.62, 0.32], { x: Math.cos(k * 1.3) * 0.1, y: 0.22, z: Math.sin(k * 1.3) * 0.1, rx: Math.cos(k) * 0.4, rz: Math.sin(k) * 0.4 }));
  for (let k = 0; k < 3; k++) hb.push(part(Ico(0.06, 0), [1, 1, 1], { x: Math.cos(k * 2) * 0.12, y: 0.45, z: Math.sin(k * 2) * 0.12 }));
  G.herb = mergeParts(hb);
  G.mushroom = mergeParts([
    part(new THREE.CylinderGeometry(0.06, 0.08, 0.26, 6), [0.94, 0.92, 0.84], { y: 0.13 }),
    part(new THREE.SphereGeometry(0.2, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), [0.88, 0.18, 0.14], { y: 0.24 }),
  ]);
  G.stick = mergeParts([part(new THREE.CylinderGeometry(0.04, 0.05, 1.0, 5), [0.55, 0.36, 0.22], { y: 0.05, rz: Math.PI / 2 }), part(new THREE.CylinderGeometry(0.025, 0.03, 0.35, 4), [0.55, 0.36, 0.22], { x: 0.2, y: 0.1, z: 0.1, rz: Math.PI / 2, ry: 0.7 })]);
  G.pebble = mergeParts([part(new THREE.DodecahedronGeometry(0.22, 0), [0.64, 0.62, 0.58], { y: 0.1, sy: 0.7 })]);
  // дальние упрощённые деревья
  const trunk = (h, col) => part(new THREE.ConeGeometry(0.3, h, 3, 1, true), col, { y: h / 2 });
  F.oak = mergeParts([trunk(3, brown), part(new THREE.OctahedronGeometry(2.2, 0), [0.36, 0.62, 0.23], { y: 4.0, sy: 0.9 })]);
  F.pine = mergeParts([trunk(2, brown), part(new THREE.ConeGeometry(1.8, 5.6, 4, 1, true), [0.17, 0.46, 0.32], { y: 4.2 })]);
  F.birch = mergeParts([trunk(4, [0.93, 0.92, 0.88]), part(new THREE.OctahedronGeometry(1.4, 0), [0.56, 0.74, 0.28], { y: 4.6, sy: 1.4 })]);
  F.maple = mergeParts([trunk(2.6, [0.36, 0.24, 0.18]), part(new THREE.OctahedronGeometry(2.0, 0), [1.0, 0.52, 0.2], { y: 3.8, sy: 0.85 })]);
  F.palm = mergeParts([part(new THREE.ConeGeometry(0.2, 5.4, 3, 1, true), [0.58, 0.45, 0.3], { x: 0.4, y: 2.7, rz: -0.15 }), part(new THREE.ConeGeometry(2.2, 1.0, 5, 1, true), [0.3, 0.64, 0.24], { x: 0.9, y: 5.2 })]);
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
    const h = terrainH(x, z);
    if (h < 0.2) continue;
    const k = vIdx(x, z);
    if (W.road[k] > 0.15 || W.pave[k] > 0.1 || W.town[k]) continue;
    const b = biomeAt(x, z), r = hash2(ix, iz, seed + 33), s = 0.8 + hash2(ix, iz, seed + 34) * 0.5;
    const id = REALMS[W.realm[k]].id, r2 = hash2(ix, iz, 9);
    const tree = () => {
      if (id === 'hild') return r2 < 0.75 || h > 16 ? 'pine' : 'birch';
      if (id === 'lunx') return h > 22 ? 'pine' : r2 < 0.55 ? 'maple' : r2 < 0.8 ? 'oak' : 'birch';
      if (id === 'zar') return 'palm';
      return h > 18 ? 'pine' : r2 < 0.7 ? 'oak' : r2 < 0.88 ? 'birch' : 'pine';
    };
    switch (b) {
      case 'forest': {
        const dens = smooth(0.55, 0.7, W.moist[k]);
        if (r < 0.12 + dens * 0.2) add(tree(), x, z, s);
        else if (r < 0.36) { }
        else if (r < 0.39) add('bush', x, z, s * 0.9);
        else if (r < 0.415) add('mushroom', x, z, 1);
        else if (r < 0.44) add('stick', x, z, 1);
        else if (r < 0.45) add('pebble', x, z, 1);
        else if (r < 0.46) add('herb', x, z, 1);
        break;
      }
      case 'meadow':
        if (r < 0.02) add(tree(), x, z, s);
        else if (r < 0.038) add('bush', x, z, s * 0.9);
        else if (r < 0.08) add('grass', x, z, s);
        else if (r < 0.09) add('herb', x, z, 1);
        else if (r < 0.102) add('stick', x, z, 1);
        else if (r < 0.116) add('pebble', x, z, 1);
        else if (r < 0.122) add('rock', x, z, s * 0.9);
        break;
      case 'oasis':
        if (r < 0.09) add('palm', x, z, s);
        else if (r < 0.12) add('bush', x, z, s * 0.9);
        else if (r < 0.16) add('grass', x, z, s);
        else if (r < 0.17) add('herb', x, z, 1);
        break;
      case 'desert':
        if (r < 0.003) add('palm', x, z, s);
        else if (r < 0.012) add('rock', x, z, s);
        else if (r < 0.016) add('iron_rock', x, z, s);
        else if (r < 0.022) add('pebble', x, z, 1);
        else if (r < 0.026) add('stick', x, z, 1);
        break;
      case 'rock':
        if (r < 0.06) add('rock', x, z, s * 1.1);
        else if (r < 0.085) add('iron_rock', x, z, s);
        else if (r < 0.11) add('coal_rock', x, z, s);
        else if (r < 0.13 && h < 34 && id !== 'zar') add('pine', x, z, s * 0.9);
        else if (r < 0.16) add('pebble', x, z, 1);
        break;
      case 'snow':
        if (r < 0.03) add('rock', x, z, s);
        else if (r < 0.045) add('iron_rock', x, z, s);
        else if (r < 0.06 && h < 40) add('pine', x, z, s);
        break;
      case 'beach':
        if (r < 0.03) add('stick', x, z, 1);
        else if (r < 0.06) add('pebble', x, z, 1);
        else if (r < 0.07 && id !== 'hild') add('palm', x, z, s);
        break;
    }
  }
}

function clearObjectsAround(x, z, r) {
  for (const o of WORLD.objects) if (Math.hypot(o.x - x, o.z - z) < r) o.removed = true;
}

// Ближние объекты подгружаются вокруг игрока; дальние деревья — упрощённые
const OBJ = { R: 190, lastX: 1e9, lastZ: 1e9, dirty: true, farDirty: false, farT: 0 };
function objKeys() { return Object.keys(RES).concat(['berries', 'stump']); }
function buildObjectMeshes(scene) {
  const W = WORLD;
  W.objects = W.objects.filter(o => !o.removed);
  W.objects.forEach((o, i) => { o.id = i; });
  OBJ.R = GAME.quality === 'high' ? 200 : 130;
  GFX.nearR = { value: OBJ.R - 10 };
  const treeMat = addWind(toonMat({ vertexColors: true }), 0.014, 2.2);
  const counts = {};
  for (const o of W.objects) { counts[o.t] = (counts[o.t] || 0) + 1; if (TREE_TYPES.includes(o.t)) counts.stump = (counts.stump || 0) + 1; }
  counts.berries = counts.bush || 0;
  const capMax = GAME.quality === 'high' ? 7000 : 3500;
  W.mid = {};
  for (const key of objKeys()) {
    const big = TREE_TYPES.includes(key) || ['rock', 'iron_rock', 'coal_rock'].includes(key);
    const mk = (cap, shadow) => {
      const m = new THREE.InstancedMesh((!shadow && MID_GEOS[key]) || OBJ_GEOS[key], TREE_TYPES.includes(key) ? treeMat : GFX.vc, Math.max(1, Math.min(counts[key] || 1, cap)));
      m.count = 0; m.frustumCulled = false;
      m.castShadow = shadow && big;
      m.receiveShadow = !TREE_TYPES.includes(key);
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      scene.add(m);
      return m;
    };
    W.meshes[key] = mk(capMax, true);
    if (big) W.mid[key] = mk(capMax, false);
  }
  // сетка для поиска
  W.grid = new Map();
  for (const o of W.objects) {
    const k = Math.floor(o.x / W.CELL) + ',' + Math.floor(o.z / W.CELL);
    if (!W.grid.has(k)) W.grid.set(k, []);
    W.grid.get(k).push(o);
  }
  if (GAME.quality === 'high' && !UI3.isTouch) {
    const farMat = addWind(toonMat({ vertexColors: true }), 0.0, 99, 'far');
    for (const t of TREE_TYPES) {
      const m = new THREE.InstancedMesh(FAR_GEOS[t], farMat, Math.max(1, counts[t] || 1));
      m.frustumCulled = false; m.count = 0;
      scene.add(m); W.far[t] = m;
    }
    rebuildFar();
  }
  OBJ.dirty = true;
}
const _dm = new THREE.Object3D(), _dc = new THREE.Color();
function objTint(o, c) {
  const v = 0.86 + hash2(o.id, 1, 7) * 0.28;
  if (o.t === 'maple') { const r = hash2(o.id, 2, 7); c.setRGB(v, v * (0.75 + r * 0.35), v * (0.8 + r * 0.25)); }
  else c.setRGB(v, v, v);
  return c;
}
function rebuildFar() {
  const W = WORLD, n = {};
  for (const t of TREE_TYPES) n[t] = 0;
  for (const o of W.objects) {
    if (!o.alive || !W.far[o.t]) continue;
    const m = W.far[o.t];
    _dm.position.set(o.x, o.y - 0.05, o.z); _dm.rotation.set(0, o.ry, 0); _dm.scale.setScalar(o.s); _dm.updateMatrix();
    m.setMatrixAt(n[o.t], _dm.matrix); m.setColorAt(n[o.t], objTint(o, _dc));
    n[o.t]++;
  }
  for (const t of TREE_TYPES) { const m = W.far[t]; if (!m) continue; m.count = n[t]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  OBJ.farDirty = false;
}
function refreshNear(px, pz) {
  const W = WORLD;
  OBJ.farT -= 1 / 60;
  if (OBJ.farDirty && OBJ.farT <= 0 && W.far.oak) { OBJ.farT = 20; rebuildFar(); }
  if (!OBJ.dirty && Math.hypot(px - OBJ.lastX, pz - OBJ.lastZ) < 12) return;
  OBJ.lastX = px; OBJ.lastZ = pz; OBJ.dirty = false;
  GFX.player.value.set(px, 0, pz);
  const R = OBJ.R, n = {};
  for (const k of objKeys()) n[k] = 0;
  const nm = {};
  for (const k in W.mid) nm[k] = 0;
  const SH = GAME.quality === 'high' ? 75 : 50;
  const put = (key, o) => {
    const mid = W.mid[key] && (Math.abs(o.x - px) > SH || Math.abs(o.z - pz) > SH);
    const m = mid ? W.mid[key] : W.meshes[key], cnt = mid ? nm : n;
    if (cnt[key] >= m.instanceMatrix.count) return -1;
    _dm.position.set(o.x, o.y - 0.05, o.z); _dm.rotation.set(0, o.ry, 0); _dm.scale.setScalar(o.s); _dm.updateMatrix();
    m.setMatrixAt(cnt[key], _dm.matrix); m.setColorAt(cnt[key], objTint(o, _dc));
    return cnt[key]++;
  };
  const C = W.CELL;
  for (let cz = Math.floor((pz - R) / C); cz <= Math.floor((pz + R) / C); cz++) for (let cx = Math.floor((px - R) / C); cx <= Math.floor((px + R) / C); cx++) {
    const l = W.grid.get(cx + ',' + cz);
    if (!l) continue;
    for (const o of l) {
      const d2 = (o.x - px) ** 2 + (o.z - pz) ** 2;
      if (d2 > R * R) continue;
      if (!RES[o.t].tool && d2 > 8100) continue;
      if (o.alive) { put(o.t, o); if (o.t === 'bush' && o.berries) put('berries', o); }
      else if (TREE_TYPES.includes(o.t)) put('stump', o);
    }
  }
  const fin = (m, c) => { m.count = c; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
  for (const k of objKeys()) fin(W.meshes[k], n[k]);
  for (const k in W.mid) fin(W.mid[k], nm[k]);
}
function setInstVisible() { OBJ.dirty = true; }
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
  OBJ.dirty = true;
  if (TREE_TYPES.includes(o.t)) OBJ.farDirty = true;
}
function restoreObject(o) {
  o.alive = true; o.hp = RES[o.t].hp || 1;
  if (o.t === 'bush') o.berries = true;
  OBJ.dirty = true;
  if (TREE_TYPES.includes(o.t)) OBJ.farDirty = true;
}

// ---------- Декоративная трава и цветы вокруг игрока ----------
const DECO = { mesh: null, flowers: null, cx: 1e9, cz: 1e9, max: 9000 };
function buildDecoGrass(scene) {
  const hi = GAME.quality === 'high';
  DECO.max = hi ? 9000 : 3500; DECO.R = hi ? 46 : 30; DECO.st = hi ? 0.85 : 1.25;
  const blades = [];
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4, r = k ? 0.05 + (k % 3) * 0.04 : 0, h = 0.22 + hash2(k, 3, 9) * 0.18;
    const g = new THREE.BufferGeometry();
    const w = 0.035, bx = Math.cos(a) * r, bz = Math.sin(a) * r, lean = 0.12;
    const tx = bx + Math.cos(a) * lean, tz = bz + Math.sin(a) * lean;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    g.setAttribute('position', new THREE.Float32BufferAttribute([bx - px, 0, bz - pz, bx + px, 0, bz + pz, tx, h, tz], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute([0.62, 0.78, 0.55, 0.62, 0.78, 0.55, 1.08, 1.06, 0.88], 3));
    blades.push(g);
  }
  const geo = mergeMeshParts(blades);
  const mat = addWind(toonMat({ vertexColors: true, side: THREE.DoubleSide }), 0.35, 0, 'grass');
  const m = new THREE.InstancedMesh(geo, mat, DECO.max);
  m.count = 0; m.frustumCulled = false; m.receiveShadow = true;
  scene.add(m);
  DECO.mesh = m;
  const fl = [];
  fl.push(part(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 3), [0.3, 0.55, 0.2], { y: 0.18, up: true }));
  for (let k = 0; k < 5; k++) fl.push(part(new THREE.SphereGeometry(0.045, 5, 3), [1, 1, 1], { x: Math.cos(k * 1.256) * 0.05, y: 0.37, z: Math.sin(k * 1.256) * 0.05, sy: 0.4, up: true }));
  fl.push(part(new THREE.SphereGeometry(0.035, 5, 3), [1.0, 0.85, 0.2], { y: 0.39, sy: 0.5, up: true }));
  const fm = new THREE.InstancedMesh(mergeMeshParts(fl), addWind(toonMat({ vertexColors: true }), 0.3, 0, 'grass'), Math.floor(DECO.max / 8));
  fm.count = 0; fm.frustumCulled = false;
  scene.add(fm);
  DECO.flowers = fm;
}
const FLOWER_COLS = { velmar: [[1, 1, 1], [0.45, 0.6, 1], [1, 0.9, 0.3]], hild: [[0.8, 0.85, 1], [0.7, 0.55, 1]], lunx: [[1, 0.5, 0.6], [1, 0.95, 0.9], [1, 0.7, 0.2]], zar: [[1, 0.6, 0.2]] };
function updateDecoGrass(px, pz) {
  if (Math.hypot(px - DECO.cx, pz - DECO.cz) < 5) return;
  DECO.cx = px; DECO.cz = pz;
  const m = DECO.mesh, fm = DECO.flowers, R = DECO.R, st = DECO.st, col = new THREE.Color();
  let n = 0, nf = 0;
  const fmax = fm.instanceMatrix.count;
  for (let gz = Math.floor((pz - R) / st); gz <= Math.floor((pz + R) / st); gz++) for (let gx = Math.floor((px - R) / st); gx <= Math.floor((px + R) / st); gx++) {
    if (n >= DECO.max) break;
    const r = hash2(gx, gz, 77);
    if (r > 0.62) continue;
    const x = gx * st + hash2(gx, gz, 78) * st, z = gz * st + hash2(gx, gz, 79) * st;
    if ((x - px) ** 2 + (z - pz) ** 2 > R * R) continue;
    const b = biomeAt(x, z);
    if (b !== 'meadow' && b !== 'forest' && b !== 'oasis' && b !== 'town') continue;
    const k = vIdx(x, z);
    if (WORLD.road[k] > 0.35 || WORLD.pave[k] > 0.2) continue;
    const y = terrainH(x, z) - 0.02, sc = 0.75 + hash2(gx, gz, 80) * 0.6;
    const c = WORLD.colors;
    if (r < 0.035 && nf < fmax && b !== 'forest') {
      const id = REALMS[WORLD.realm[k]].id, fc = FLOWER_COLS[id][Math.floor(hash2(gx, gz, 81) * FLOWER_COLS[id].length)];
      _dm.position.set(x, y, z); _dm.rotation.set(0, r * 50, 0); _dm.scale.setScalar(0.8 + hash2(gx, gz, 82) * 0.6); _dm.updateMatrix();
      fm.setMatrixAt(nf, _dm.matrix); col.setRGB(fc[0], fc[1], fc[2]); fm.setColorAt(nf, col); nf++;
    }
    _dm.position.set(x, y, z); _dm.rotation.set(0, r * 20, 0); _dm.scale.set(sc, sc * (b === 'forest' ? 0.8 : 1), sc); _dm.updateMatrix();
    m.setMatrixAt(n, _dm.matrix);
    col.setRGB(c[k * 3], c[k * 3 + 1], c[k * 3 + 2]); m.setColorAt(n, col);
    n++;
  }
  m.count = n; fm.count = nf;
  m.instanceMatrix.needsUpdate = true; fm.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  if (fm.instanceColor) fm.instanceColor.needsUpdate = true;
}

// ---------- Вода, небо ----------
function buildWater(scene) {
  const W = WORLD, N = W.SEG + 1;
  const data = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N; k++) { const d = clamp(-W.heights[k], 0, 12) / 12 * 255; data[k * 4] = d; data[k * 4 + 3] = 255; }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const mat = makeWaterMaterial(tex, W.SIZE);
  mat.uniforms.depthTex.value = tex;
  const g = new THREE.PlaneGeometry(W.SIZE * 2.4, W.SIZE * 2.4, 120, 120);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 2; m.frustumCulled = false;
  scene.add(m);
  W.water = m;
}
function buildSky(scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), makeSkyMaterial());
  sky.renderOrder = -1; sky.frustumCulled = false;
  scene.add(sky);
  WORLD.sky = sky;
  const sp = [];
  for (let i = 0; i < 2200; i++) {
    const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    if (u < 0.05) continue;
    sp.push(Math.cos(t) * r * 1300, u * 1300, Math.sin(t) * r * 1300);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  stars.frustumCulled = false;
  scene.add(stars);
  WORLD.stars = stars;
}

// Карта мира
function buildMapImage() {
  const W = WORLD, N = W.SEG + 1;
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, h = W.heights[k];
    let col;
    if (h < 0) { const d = clamp(-h / 15, 0, 1); col = [0.3 - d * 0.12, 0.62 - d * 0.22, 0.78 - d * 0.18]; }
    else {
      const hx = W.heights[j * N + Math.min(N - 1, i + 1)] - W.heights[j * N + Math.max(0, i - 1)];
      const hz = W.heights[Math.min(N - 1, j + 1) * N + i] - W.heights[Math.max(0, j - 1) * N + i];
      const shade = clamp(1 + (hx - hz) * 0.06, 0.7, 1.25);
      col = [W.colors[k * 3] * shade, W.colors[k * 3 + 1] * shade, W.colors[k * 3 + 2] * shade];
      if (W.rborder[k] < 2.5 && h > 0.5) col = col.map(v => v * 0.55);
    }
    img.data[k * 4] = clamp(col[0], 0, 1) * 255; img.data[k * 4 + 1] = clamp(col[1], 0, 1) * 255; img.data[k * 4 + 2] = clamp(col[2], 0, 1) * 255; img.data[k * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  W.mapImg = c;
}

// Руины по всему континенту
function findRuins() {
  const W = WORLD, rng = mulberry32(W.seed + 99);
  const flatness = (x, z, r) => {
    let mn = 1e9, mx = -1e9;
    for (let dz = -r; dz <= r; dz += r / 3) for (let dx = -r; dx <= r; dx += r / 3) { const h = terrainH(x + dx, z + dz); mn = Math.min(mn, h); mx = Math.max(mx, h); }
    return { range: mx - mn, min: mn, max: mx };
  };
  W.ruins = [];
  for (let k = 0; k < 20000 && W.ruins.length < 12; k++) {
    const x = (rng() - 0.5) * W.SIZE * 0.85, z = (rng() - 0.5) * W.SIZE * 0.85;
    if (W.settlements.some(s => Math.hypot(s.x - x, s.z - z) < s.r + 60)) continue;
    if (W.ruins.some(r => Math.hypot(r.x - x, r.z - z) < 160)) continue;
    if (roadAt(x, z) > 0.1) continue;
    const h = terrainH(x, z);
    if (h < 3 || h > 34) continue;
    const f = flatness(x, z, 7);
    if (f.range > 3.5) continue;
    W.ruins.push({ x, z, y: f.max });
  }
}
