import * as THREE from 'three';
import { U, worldMaterial, depthMaterial } from '../engine/materials.js';
import { hash01 } from '../core/rng.js';
import { clamp, lerp, sat, smooth, TAU } from '../core/math.js';
import { SPECIES, DISTANT, buildSpecies, buildTuft, buildWheat } from './plants.js';
import { groundColor } from './terrain.js';

// Леса, кусты, камни, трава. Всё расставляется по seed кусками 64 м (деревья) и 16 м (трава),
// рисуется группами одинаковых моделей: один вызов отрисовки на вид и детализацию.

const TC = 64, GC = 16, ST = 8;                  // шаг данных на экземпляр: x y z s | yaw tint phase autumn
const NAMES = Object.keys(SPECIES);
const SID = Object.fromEntries(NAMES.map((n, i) => [n, i]));
// мелочь видно только рядом
const SMALL = { fern: .35, mushroom: .16, reeds: .6, lily: .5, cabbage: .5, flower0: .3, flower1: .3, flower2: .3, flower3: .3, lupin: .35, stump: .4, log: .55, bush: .8, rock: .9, cactus: 1, agave: .5, vine: .62, oleander: .85 };
const BIG = new Set(['giant', 'kingoak']); // великаны Тирнвальда: видны всегда, детализация — по своим расстояниям
const DECID = new Set(['oak', 'birch', 'poplar', 'linden', 'apple', 'willow', 'bush', 'vine']), SUMMER = new Set(['flower0', 'flower1', 'flower2', 'flower3', 'lupin', 'cabbage', 'mushroom', 'lily']);

const PLANT_V = /* glsl */`
in vec4 aCol; in vec4 aMat; in vec2 aUv; in vec3 aN; in vec4 iPos; in vec4 iInf;
uniform float uLeafMin;
out vec3 vWP; out vec3 vRP; out vec3 vLP; out vec3 vN; out vec4 vCol; out vec2 vUv; flat out vec4 vMat; flat out vec4 vInf;
void main(){
  float ca = cos(iInf.x), sa = sin(iInf.x); // цветы (iInf.w < 0) зимой прячутся под снег
  vec3 p = position * iPos.w * (iInf.w < -0.5 ? max(0.0, 1.0 - uSnow * 1.05) : 1.0); vLP = p; p.xz = vec2(p.x * ca + p.z * sa, p.z * ca - p.x * sa);
  vec3 n = vec3(aN.x * ca + aN.z * sa, aN.y, aN.z * ca - aN.x * sa);
  vec3 wp = iPos.xyz + p;
  float k = aMat.z / 255.0, ph = iInf.z * 6.2831 + uTime * (0.9 + uWind.z);
  vec2 w = normalize(uWind.xy + 1e-3);
  float bend = k * p.y * 0.017 * uWind.z;
  wp.xz += w * bend * (1.0 + 0.8 * sin(ph + wp.x * 0.05));
  float fl = k * (0.025 + 0.05 * uWind.z) * iPos.w;
  wp.x += fl * sin(uTime * 2.3 + wp.x * 1.7 + wp.y * 1.3 + iInf.z * 9.0);
  wp.z += fl * cos(uTime * 2.0 + wp.z * 1.9 + wp.y * 1.1 + iInf.z * 7.0);
  vWP = wp; vRP = wp - uCam; vN = n; vCol = aCol; vUv = aUv; vMat = aMat; vInf = iInf;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (wp - uEye), 1.0);
}`;
const PLANT_F = /* glsl */`
in vec3 vWP; in vec3 vRP; in vec3 vLP; in vec3 vN; in vec4 vCol; in vec2 vUv; flat in vec4 vMat; flat in vec4 vInf;
uniform vec3 uLeafA, uLeafB; uniform float uAutumn, uSpring;
void main(){
  float kind = vMat.y;
  vec3 S = normalize(vN);
  vec3 V = normalize(uCam - vWP); float dist = length(uCam - vWP);
  vec3 F = faceN(vRP, S);
  if (dot(F, S) < 0.0) F = -F;
  bool isLeaf = kind > 0.5 && kind < 1.5;
  vec2 uv = vUv, gx = dFdx(vUv), gy = dFdy(vUv);
  vec3 dx = dFdx(vLP), dy = dFdy(vLP);
  if (isLeaf && vMat.z < 201.0) { // листва кладётся по главной оси грани, без растяжений; фильтр — по тем же осям
    vec3 a = abs(cross(dx, dy));
    if (a.y > max(a.x, a.z)) { uv = vLP.xz; gx = dx.xz; gy = dy.xz; } else if (a.x > a.z) { uv = vLP.zy; gx = dx.zy; gy = dy.zy; } else { uv = vLP.xy; gx = dx.xy; gy = dy.xy; }
    uv *= 0.72; gx *= 0.72; gy *= 0.72;
  }
  vec4 t = textureGrad(uTex, vec3(uv, vMat.x), gx, gy);
  bool big = isLeaf && abs(vMat.z - 68.0) < 0.5; vec4 t2 = t; float farK = 0.0; // великаны: второй, крупный узор листвы виден издалека
  if (big) { t2 = textureGrad(uTex, vec3(uv * 0.21, vMat.x), gx * 0.21, gy * 0.21); farK = smoothstep(22.0, 80.0, dist); if (dist < 480.0) { float e = abs(dot(S, V)); if (e < 0.5 && mix(t.a, t2.a, farK) < 0.62 - e * 1.15) discard; } }
  #ifdef NMAP
    // рваный край кроны из листьев вместо гладкого силуэта
    if (isLeaf && !big && dist < 90.0 && vMat.z > 65.0) { float e = abs(dot(S, V)); if (e < 0.42 && t.a < mix(0.1, 0.66, smoothstep(3.0, 13.0, dist)) - e * 1.1) discard; /* вблизи край ровнее: без висящих в воздухе лоскутков */ }
  #endif
  vec3 N = normalize(mix(S, F, isLeaf ? 0.3 : kind < 0.5 ? 0.5 : 0.7));
  vec3 alb = toLin(vCol.rgb);
  float near = 1.0 - smoothstep(25.0, 120.0, dist);
  alb *= mix(1.0, t.b * 2.0, (isLeaf ? 0.95 : 0.9) * near);
  Surf s; s.ao = vCol.a; s.gloss = 0.0; s.inside = 0.0; s.emit = vec3(0.0); s.trans = 0.0;
  if (isLeaf) {
    float r = vMat.w / 255.0;
    alb *= mix(uLeafA, uLeafB, fract(vInf.y + r * 0.25)) * (0.86 + 0.28 * vInf.y);
    if (vInf.w > 0.5) {
      vec3 au = mix(vec3(0.62, 0.17, 0.03), vec3(0.78, 0.46, 0.06), fract(vInf.y * 3.7 + r * 0.3));
      alb = mix(alb, au * (0.35 + 0.65 * vCol.a) * (0.55 + t.b * 0.9), uAutumn * smoothstep(0.0, 0.5, uAutumn * 1.4 - vInf.y * 0.6));
      alb = mix(alb, vec3(0.6, 0.65, 0.74) * (0.5 + t.b * 0.9) * (0.45 + 0.55 * vCol.a) * (0.92 + 0.16 * vInf.y), uSnow * (0.84 + 0.12 * vInf.y)); // зимой кроны в инее
      if (vInf.w > 1.5) alb = mix(alb, vec3(0.86, 0.66, 0.7) * (0.5 + t.b), uSpring * smoothstep(0.35, 0.6, t.a + r * 0.3));
    }
    if (big) alb *= mix(0.62, 1.42, smoothstep(0.12, 0.8, t2.b)) * mix(1.0, 0.8 + 0.35 * t2.a, farK);
    s.trans = 0.42; s.ao = mix(1.0, vCol.a, 0.85) * mix(1.0, 0.72 + 0.28 * t.a, near);
  }
  float sn = uSnow * smoothstep(0.1, 0.6, N.y + (t.a - 0.5) * 0.4) * (kind > 1.5 ? 0.0 : 1.0);
  alb = mix(alb, vec3(0.8, 0.85, 0.93), sn * 0.92);
  s.alb = alb * (1.0 - 0.2 * uWet); s.N = N;
  outColor = vec4(fogged(shade(s, vWP), vWP), 1.0);
}`;

const GRASS_V = /* glsl */`
in vec4 aCol; in vec4 aMat; in vec4 iPos; in vec4 iInf;
uniform float uGR;
out vec3 vWP; out vec3 vC; out float vH;
void main(){
  float a = fract(iInf.x) * 6.2831853, ca = cos(a), sa = sin(a);
  vec2 rel = iPos.xz - uCam.xz; float d = length(rel);
  float grow = 1.0 - smoothstep(uGR * 0.72, uGR * 0.98, d);
  float tall = floor(iInf.x) * 0.1;                      // высота пучка в дециметрах
  vec3 p = position * vec3(iPos.w, tall * grow, iPos.w);
  p.xz = vec2(p.x * ca + p.z * sa, p.z * ca - p.x * sa);
  vec3 wp = iPos.xyz + p;
  float k = aMat.z / 255.0;
  vec2 w = normalize(uWind.xy + 1e-3);
  float g = texture(uNoise, wp.xz * 0.021 - w * uTime * 0.055).b - 0.42; // порывы ветра бегут по траве
  float q = k * tall * (0.10 + 0.55 * max(g, -0.2) * (0.4 + uWind.z)) ;
  wp.xz += w * q + vec2(sin(uTime * 2.6 + wp.x * 2.1), cos(uTime * 2.2 + wp.z * 2.3)) * k * 0.022 * (0.5 + uWind.z);
  // трава расступается под ногами
  float near = (1.0 - smoothstep(0.25, 0.85, d)) * k; wp.xz += normalize(rel + 1e-3) * near * 0.22; wp.y -= near * 0.12 * tall;
  vWP = wp; vH = aCol.a;
  vC = iInf.yzw * (0.86 + 0.28 * aMat.y / 255.0);
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (wp - uEye), 1.0);
}`;
const GRASS_F = /* glsl */`
in vec3 vWP; in vec3 vC; in float vH;
void main(){
  Surf s; s.alb = vC * mix(0.62, 1.32, vH); s.N = vec3(0.0, 1.0, 0.0); s.ao = mix(0.5, 1.0, vH); s.gloss = 0.0; s.inside = 0.0; s.trans = 0.3 * vH; s.emit = vec3(0.0);
  s.alb = mix(s.alb, vec3(0.8, 0.85, 0.93), uSnow * 0.75 * smoothstep(0.2, 1.0, vH));
  s.alb *= 1.0 - 0.22 * uWet;
  outColor = vec4(fogged(shade(s, vWP), vWP), 1.0);
}`;

/** Насколько широка крона на высоте глаз: внутрь листвы героя пускать нельзя, там темно. Ива — исключение, её ветви висят занавесом. */
const CROWN = new Map(), SOLIDC = new Set(['oak', 'birch', 'poplar', 'linden', 'spruce', 'pine', 'apple', 'bush', 'cypress', 'lemon', 'olive', 'oleander']);
function crownR(name, v, s) {
  if (!SOLIDC.has(name)) return 0;
  const id = name + v, q = Math.round(s * 20), key = id + ':' + q; let r = CROWN.get(key); if (r !== undefined) return r;
  let E = CROWN.get(id);
  if (!E) { // рёбра листвы: x, y, z обоих концов
    E = []; const g = buildSpecies(name, 0, v); for (let i = 0; i < g.ni; i += 3) { const t = [g.I[i], g.I[i + 1], g.I[i + 2]]; if (t.some((k) => g.M[k * 4 + 1] !== 1)) continue; for (let e = 0; e < 3; e++) { const a = t[e] * 3, b = t[(e + 1) % 3] * 3; if (a < b) E.push(g.P[a], g.P[a + 1], g.P[a + 2], g.P[b], g.P[b + 1], g.P[b + 2]); } }
    CROWN.set(id, E);
  }
  const k = q / 20, lo = 1.36 / k, hi = 1.94 / k; r = 0;
  for (let i = 0; i < E.length; i += 6) {
    const y0 = E[i + 1], y1 = E[i + 4]; if (Math.max(y0, y1) < lo || Math.min(y0, y1) > hi) continue; const d = y1 - y0;
    for (const y of [clamp(y0, lo, hi), clamp(y1, lo, hi)]) { const u = Math.abs(d) < 1e-6 ? 0 : (y - y0) / d; r = Math.max(r, Math.hypot(E[i] + (E[i + 3] - E[i]) * u, E[i + 2] + (E[i + 5] - E[i + 2]) * u)); }
  }
  r = r ? r * k - 0.16 : 0; CROWN.set(key, r); return r;
}

/** Набор экземпляров одной модели с растущим буфером. */
class Pool {
  constructor(geom, mat, depth, parent, shadow) {
    const g = this.g = new THREE.InstancedBufferGeometry(), b = geom.build();
    for (const k of Object.keys(b.attributes)) g.setAttribute(k, b.attributes[k]);
    g.setIndex(b.index); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    this.tris = geom.tris;
    this.alloc(256);
    const m = this.mesh = new THREE.Mesh(g, mat);
    m.frustumCulled = false; m.castShadow = shadow; m.matrixAutoUpdate = false; m.visible = false;
    this.s0 = this.s1 = 0;
    if (shadow) { // в карту теней — только ближние экземпляры (они лежат в начале буфера)
      m.onBeforeShadow = (r, o, c, sc) => { g.instanceCount = sc.right < 60 ? this.s0 : this.s1; };
      m.onAfterShadow = () => { g.instanceCount = this.n; };
    }
    if (depth) m.customDepthMaterial = depth;
    parent.add(m); this.n = 0;
  }
  alloc(cap) {
    this.cap = cap;
    const old = this.data; this.data = new Float32Array(cap * ST); if (old) this.data.set(old);
    if (this.buf) this.g.dispose();
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, ST, 1); this.buf.setUsage(THREE.DynamicDrawUsage);
    this.g.setAttribute('iPos', new THREE.InterleavedBufferAttribute(this.buf, 4, 0));
    this.g.setAttribute('iInf', new THREE.InterleavedBufferAttribute(this.buf, 4, 4));
  }
  need(k) { let c = this.cap; while (this.n + k > c) c *= 2; if (c !== this.cap) this.alloc(c); }
  block(a, from, to) { const k = to - from; if (k <= 0) return; this.need(k); this.data.set(a.subarray(from * ST, to * ST), this.n * ST); this.n += k; }
  one(a, i) { this.need(1); const o = this.n * ST, s = i * ST, d = this.data; for (let k = 0; k < ST; k++) d[o + k] = a[s + k]; this.n++; }
  begin() { this.n = this.s0 = this.s1 = 0; }
  end() {
    this.mesh.visible = this.n > 0; this.g.instanceCount = this.n;
    if (this.n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * ST); this.buf.needsUpdate = true; }
  }
}

export class Flora {
  constructor(scene, geo, city) {
    this.geo = geo; this.city = city; this.scene = scene;
    this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; scene.add(this.group);
    this.chunks = new Map(); this.gchunks = new Map(); this.queue = []; this.gqueue = [];
    this.big = []; this.extra = new Map(); // деревья, посаженные городом: ключ куска → [{s,x,y,z,scale,yaw}]
    this.spring = { value: 0 };
    const uni = { uLeafMin: { value: 0 }, uSpring: this.spring };
    this.mat = worldMaterial({ name: 'plant', vert: PLANT_V, frag: PLANT_F, uniforms: uni, shadowSide: THREE.DoubleSide });
    this.dep = depthMaterial({ vert: PLANT_V, uniforms: uni, side: THREE.DoubleSide });
    this.uGR = { value: 40 };
    this.gmat = worldMaterial({ name: 'grass', vert: GRASS_V, frag: GRASS_F, uniforms: { uGR: this.uGR }, side: THREE.DoubleSide });
    this.pools = new Map();
    this.gnear = new Pool(buildTuft(false), this.gmat, null, this.group, false);
    this.gfar = new Pool(buildTuft(true), this.gmat, null, this.group, false);
    this.wnear = new Pool(buildWheat(false), this.gmat, null, this.group, false);
    this.wfar = new Pool(buildWheat(true), this.gmat, null, this.group, false);
    this.lx = 1e9; this.lz = 1e9; this.lyaw = 9; this.dirty = true; this.gdirty = true;
    this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.cc = new THREE.PerspectiveCamera(); this.sph = new THREE.Sphere();
  }
  setQuality(p) {
    this.R = p.tree; this.Rn = p.treeNear; this.GR = p.grassR; this.dens = p.grass;
    this.uGR.value = p.grassR;
    for (const c of this.gchunks.values()) c.dead = true;
    this.gchunks.clear(); this.gqueue.length = 0; this.dirty = this.gdirty = true;
  }
  pool(s, v, l) {
    const k = s * 100 + v * 10 + l;
    let p = this.pools.get(k);
    if (!p) {
      const name = NAMES[s];
      p = new Pool(buildSpecies(name, l, v), this.mat, this.dep, this.group, l < 2 && !name.startsWith('flower') && name !== 'lily');
      this.pools.set(k, p);
    }
    return p;
  }
  addTree(name, x, y, z, scale, yaw = 0, variant = 0) {
    if (BIG.has(name)) { this.big.push({ s: SID[name], v: variant, d: 0, a: new Float32Array([x, y, z, scale, yaw, hash01(x * 11 | 0, z * 11 | 0), hash01(x * 7 | 0, z * 7 | 0, 5), 1]) }); return; }
    const k = Math.floor(x / TC) + ':' + Math.floor(z / TC);
    let l = this.extra.get(k); if (!l) this.extra.set(k, l = []);
    l.push({ name, x, y, z, scale, yaw, variant });
  }
  /** Свободна ли точка от построек, дорог, воды и полей. */
  free(x, z, r) {
    const { geo } = this; for (const s of geo.sites) { const u = x - s.x, v = z - s.z; if (s === geo.home ? Math.hypot(u, v) < 196 : s.def.bare && Math.abs(u) < s.R1 && Math.abs(v) < s.R1 && s.def.bare(s, u, v, r, this.city)) return false; }
    if (this.city && this.city.blocked(x, z, r)) return false;
    if (geo.roadEdge(x, z) < r + 0.8) return false;
    if (geo.riverEdge(x, z) < 1.5 + r) return false;
    if (geo.placeAt(x, z, r + 2)) return false;
    for (const f of geo.fields) { const dx = x - f.x, dz = z - f.z; if (Math.abs(dx * f.c - dz * f.s) < f.hx + r + 1 && Math.abs(dx * f.s + dz * f.c) < f.hz + r + 1) return false; }
    return true;
  }

  // ---------- деревья, кусты, камни ----------
  *build(c) {
    const { geo } = this, x0 = c.i * TC, z0 = c.j * TC, S = geo.seed | 0;
    const out = new Map();
    const put = (name, v, x, y, z, s, yaw, tnt, big) => {
      const id = SID[name] * 10 + v;
      let l = out.get(id); if (!l) out.set(id, l = []);
      l.push(x, y, z, s, yaw, tnt, hash01(x * 7 | 0, z * 7 | 0, 5), DECID.has(name) ? (name === 'apple' ? 2 : 1) : SUMMER.has(name) ? -1 : 0);
      const t = SPECIES[name].trunk, k = crownR(name, v, s);
      if ((big && t > 0) || k > 0.25) c.trunks.push(x, z, Math.max(t * s, k), y + SPECIES[name].h * s * 0.45);
      else if (name === 'rock' && s > 0.55) c.trunks.push(x, z, [0.75, 0.5, 1.15][v] * s, y + [0.6, 0.4, 1.3][v] * s);
    };
    const cl = {}, step = 5.8, N = Math.floor(TC / step);
    const mid = geo.climate(x0 + 32, z0 + 32, cl), temp = mid.temp, desert = cl.w[3], w = [...cl.w];
    let cnt = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (++cnt % 24 === 0) yield;
      const gi = c.i * N + i, gj = c.j * N + j, h1 = hash01(gi, gj, S), h2 = hash01(gi, gj, S + 1), h3 = hash01(gi, gj, S + 2), h4 = hash01(gi, gj, S + 3);
      const x = x0 + (i + 0.5 + (h1 - 0.5) * 0.9) * (TC / N), z = z0 + (j + 0.5 + (h2 - 0.5) * 0.9) * (TC / N);
      const f = geo.forest(x, z);
      const y = geo.height(x, z);
      if (y < 0.7) {
        if (y > -1.3 && y < -0.25 && h3 < 0.1 && geo.riverEdge(x, z) > -4.5 && desert < 0.3) put('lily', 0, x, 0, z, 0.8 + h4 * 0.5, h1 * 6, h2);
        continue;
      }
      const e = geo.riverEdge(x, z);
      if (e < 5 && e > 0.2 && y < 1.9 && h3 < 0.55 && desert < 0.4) { put('reeds', 0, x, y - 0.1, z, 0.7 + h4 * 0.5, h1 * 6, h2); continue; }
      const sl = Math.hypot(geo.height(x + 2, z) - y, geo.height(x, z + 2) - y) / 2;
      if (!this.free(x, z, 1.4)) continue;
      const treeline = lerp(60, 330, smooth(0.08, 0.6, temp));
      if (sl > 0.75 || y > treeline) { if (h3 < 0.12) put('rock', h4 < 0.5 ? 0 : 2, x, y, z, 0.6 + h1 * 1.6, h2 * 6, h4, true); continue; }
      const p = f * 0.86 + 0.012 + (e < 26 && e > 4 ? 0.1 : 0);
      if (h3 < p) {
        // порода дерева зависит от земли, высоты и соседства с водой
        const q = h4, near = e < 30 && e > 3;
        let name = 'oak', v = 0, s = 0.8 + h1 * 0.5;
        const up = y / Math.max(60, treeline);
        if (desert > 0.4) name = near || q < 0.25 ? 'palm' : q < 0.7 ? 'cactus' : 'dead';
        else if (near && q < 0.42) name = 'willow';
        else {
          const patch = geo.nMisc.n(x * 0.011 + 90, z * 0.011);          // рощи одной породы
          const conif = sat(w[1] * 1.0 + w[2] * 0.35 + w[0] * 0.16 + up * 0.9 + patch * 0.4);
          if (q < conif) name = (q * 7) % 1 < 0.7 - w[4] * 0.6 ? 'spruce' : 'pine';
          else if (w[4] > 0.5 && q < 0.78) name = q < 0.3 ? 'umbra' : q < 0.5 ? 'cypress' : 'olive';
          else name = patch > 0.12 || q > 0.86 ? 'birch' : 'oak';
          if (f < 0.12 && name === 'spruce') name = 'oak';
          if (h2 < 0.012) name = 'dead';
        }
        v = SPECIES[name].variants > 1 ? (h2 * 97 | 0) % SPECIES[name].variants : 0;
        if (f > 0.55) s *= 0.92 + 0.25 * h2;
        put(name, v, x, y, z, s, h1 * TAU, h2, true);
      } else {
        const r = hash01(gi, gj, S + 4), k = hash01(gi, gj, S + 5);
        if (desert > 0.4) { if (r < 0.02) put('rock', k * 3 | 0, x, y, z, 0.5 + h1, h2 * 6, h4, true); } else if (r < 0.05 + f * 0.2) put('bush', k < 0.7 ? 0 : 1, x, y, z, 0.7 + h1 * 0.8, h2 * 6, h4);
        else if (r < 0.065 + f * 0.24) put('rock', k * 3 | 0, x, y, z, 0.35 + h1 * h1 * 1.1, h2 * 6, h4, true);
        else if (f > 0.35 && r < 0.62) put('fern', 0, x, y, z, 0.8 + h1 * 0.7, h2 * 6, h4);
        else if (f > 0.3 && r < 0.64) put(k < 0.5 ? 'stump' : 'log', 0, x, y, z, 0.8 + h1 * 0.4, h2 * 6, h4);
        else if (f > 0.3 && r < 0.7) put('mushroom', 0, x, y, z, 0.9 + h1 * 0.6, h2 * 6, h4);
      }
      // луговые цветы пятнами
      if (desert < 0.3 && f < 0.4 && y < 160) {
        const m = geo.nMisc.n(x * 0.017 - 30, z * 0.017 + 12);
        if (m > 0.16) for (let q = 0; q < 3; q++) {
          const a = hash01(gi, gj, S + 20 + q), b = hash01(gi, gj, S + 30 + q), kind = ['flower0', 'flower1', 'flower2', 'flower3', 'lupin'][Math.floor((geo.nMisc.n(x * 0.006 + 77, z * 0.006) * 1.6 + 1 + b * 0.7) * 2.4) % 5 | 0] || 'flower0';
          const fx = x + (a - 0.5) * 5, fz = z + (b - 0.5) * 5;
          if (geo.roadEdge(fx, fz) > 0.6 && geo.riverEdge(fx, fz) > 2) put(kind, 0, fx, geo.height(fx, fz), fz, 0.8 + a * 0.6, b * 6, a);
        }
      }
    }
    // капуста рядами
    for (const f of geo.fields) {
      if (f.type !== 'cabbage') continue;
      if (f.x + 40 < x0 || f.x - 40 > x0 + TC || f.z + 40 < z0 || f.z - 40 > z0 + TC) continue;
      let q = 0;
      for (let a = -f.hx + 1; a < f.hx - 0.5; a += 1.25) for (let b = -f.hz + 1; b < f.hz - 0.5; b += 0.85) {
        const x = f.x + a * f.c + b * f.s, z = f.z - a * f.s + b * f.c;
        if (x < x0 || x >= x0 + TC || z < z0 || z >= z0 + TC) continue;
        put('cabbage', 0, x, geo.height(x, z), z, 0.9 + hash01(x * 9 | 0, z * 9 | 0) * 0.4, x * 7, 0.5);
        if (++q % 60 === 0) yield;
      }
    }
    const ex = this.extra.get(c.i + ':' + c.j);
    if (ex) for (const t of ex) put(t.name, Math.min(t.variant, SPECIES[t.name].variants - 1), t.x, t.y, t.z, t.scale, t.yaw, hash01(t.x * 11 | 0, t.z * 11 | 0), !t.soft);
    c.lists = [...out].map(([id, l]) => ({ s: id / 10 | 0, v: id % 10, name: NAMES[id / 10 | 0], a: new Float32Array(l), n: l.length / ST }));
    c.trunks = new Float32Array(c.trunks);
    c.y = geo.height(x0 + 32, z0 + 32);
    c.ready = true; this.dirty = true;
  }

  // ---------- трава ----------
  *grass(c) {
    const { geo, city } = this, x0 = c.i * GC, z0 = c.j * GC, S = geo.seed | 0;
    const a = [], wh = [], col = new Float32Array(8), cl = {}, st = geo.site;
    const t = geo.climate(x0 + 8, z0 + 8, cl), clim = { temp: t.temp, moist: t.moist, desert: cl.w[3], forest: geo.forest(x0 + 8, z0 + 8) };
    if (clim.desert < 0.55) {
      const inCity = Math.hypot(x0 + 8 - st.x, z0 + 8 - st.z) < 215, near = city ? city.bare.filter((q) => q.dist(x0 + 8 - city.ox, z0 + 8 - city.oz) < 13) : [], bare = near.length ? near : null;
      const n = Math.round(GC * GC * 2.6 * this.dens * lerp(1, 0.6, clim.forest));
      for (let k = 0; k < n; k++) {
        if (k % 90 === 89) yield;
        const h1 = hash01(c.i * 991 + k, c.j, S), h2 = hash01(c.i, c.j * 997 + k, S + 7);
        const x = x0 + h1 * GC, z = z0 + h2 * GC, y = geo.ground(x, z);
        if (y < 0.9) continue;
        let dens = 1;
        if (inCity) { dens = city ? city.grassAt(x, z) : 1; if (dens < 0.35) continue; }
        if (bare && bare.some((q) => q.contains(x - city.ox, z - city.oz, 0.1))) continue;
        const e = geo.roadEdge(x, z); if (e < 0.5) continue;
        if (geo.fieldAt(x, z)) continue;
        const sl = geo.slope(x, z, 1); if (sl > 0.75) continue;
        groundColor(geo, x, z, y, sl, clim, col);
        if (col[4] > 0.5 || col[5] > 0.5 || col[3] > 0.4) continue;
        const m = geo.nMisc.n(x * 0.03 + 11, z * 0.03 - 5), h3 = hash01(k, c.i, c.j);
        let tall = lerp(0.2, 0.52, sat(0.5 + m * 0.9)) * lerp(0.7, 1.25, h3 * h3) * (inCity ? 0.62 * dens : 1) * lerp(1, 0.8, clim.forest);
        if (e < 1.6) tall *= 0.6;
        const g = 0.9 + 0.2 * h2;
        a.push(x, y, z, 0.8 + h3 * 0.5, Math.max(1, Math.round(tall * 10)) + h1 * 0.98, col[0] * g, col[1] * g, col[2] * g);
      }
    }
    // пшеница
    for (const f of geo.fields) {
      if (f.type !== 'wheat' || Math.hypot(f.x - x0 - 8, f.z - z0 - 8) > Math.hypot(f.hx, f.hz) + 12) continue;
      const D = Math.min(1.5, 0.6 + this.dens * 0.3), n = Math.round(GC * GC * 3.4 * D);
      for (let k = 0; k < n; k++) {
        if (k % 90 === 89) yield;
        const h1 = hash01(c.i * 577 + k, c.j, S + 3), h2 = hash01(c.i, c.j * 571 + k, S + 9), x = x0 + h1 * GC, z = z0 + h2 * GC;
        const dx = x - f.x, dz = z - f.z;
        if (Math.abs(dx * f.c - dz * f.s) > f.hx - 0.3 || Math.abs(dx * f.s + dz * f.c) > f.hz - 0.3) continue;
        const g = 0.85 + 0.3 * h2;
        wh.push(x, geo.ground(x, z), z, 1.15, 9 + h1 * 0.98, 0.5 * g, 0.3 * g, 0.075 * g);
      }
    }
    c.a = new Float32Array(a); c.n = a.length / ST; c.w = new Float32Array(wh); c.wn = wh.length / ST;
    c.ready = true; this.gdirty = true;
  }

  update(cam, budget) {
    const x = cam.position.x, z = cam.position.z;
    const f = this._f || (this._f = new THREE.Vector3()); cam.getWorldDirection(f);
    const yaw = Math.atan2(f.x, f.z);
    if (Math.hypot(x - this.lx, z - this.lz) > 4 || Math.abs(Math.atan2(Math.sin(yaw - this.lyaw), Math.cos(yaw - this.lyaw))) > 0.16 || Math.abs((this.lp || 0) - f.y) > 0.2) { this.dirty = this.gdirty = true; }
    // очередь кусков
    if (this.dirty) {
      const r = Math.ceil(this.R / TC), ci = Math.floor(x / TC), cj = Math.floor(z / TC); this.queue.length = 0;
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        const d = Math.hypot((i + 0.5) * TC - x, (j + 0.5) * TC - z); if (d > this.R + 46) continue;
        const k = i + ':' + j; let c = this.chunks.get(k);
        if (!c) this.chunks.set(k, c = { i, j, ready: false, trunks: [], lists: null, y: 0 });
        c.d = d; if (!c.ready) this.queue.push(c);
      }
      this.queue.sort((a, b) => b.d - a.d);
      const gr = Math.ceil(this.GR * 1.6 / GC), gi = Math.floor(x / GC), gj = Math.floor(z / GC); this.gqueue.length = 0;
      for (let j = gj - gr; j <= gj + gr; j++) for (let i = gi - gr; i <= gi + gr; i++) {
        const d = Math.hypot((i + 0.5) * GC - x, (j + 0.5) * GC - z); if (d > this.GR + 12) continue;
        const k = i + ':' + j; let c = this.gchunks.get(k);
        if (!c) this.gchunks.set(k, c = { i, j, ready: false });
        c.d = d; if (!c.ready) this.gqueue.push(c);
      }
      this.gqueue.sort((a, b) => b.d - a.d);
    }
    const t0 = performance.now();
    while (performance.now() - t0 < budget) {
      if (!this.job) {
        const near = this.queue.length && (!this.gqueue.length || this.queue[this.queue.length - 1].d < 90);
        const c = near ? this.queue.pop() : this.gqueue.pop() || this.queue.pop();
        if (!c) break;
        if (c.ready || c.dead) continue;
        this.job = c.trunks ? this.build(c) : this.grass(c);
      }
      if (this.job.next().done) this.job = null;
    }
    if (this.dirty || this.gdirty) this.collect(cam, x, z, yaw, f.y);
    if (this.chunks.size > 900) for (const [k, c] of this.chunks) if (Math.hypot((c.i + 0.5) * TC - x, (c.j + 0.5) * TC - z) > this.R * 1.6 + 128) this.chunks.delete(k);
    if (this.gchunks.size > 400) for (const [k, c] of this.gchunks) if (Math.hypot((c.i + 0.5) * GC - x, (c.j + 0.5) * GC - z) > this.GR * 1.8 + 32) this.gchunks.delete(k);
  }
  get pending() { return this.queue.length + this.gqueue.length + (this.job ? 1 : 0); }

  collect(cam, x, z, yaw, py) {
    this.lx = x; this.lz = z; this.lyaw = yaw; this.lp = py; this.dirty = this.gdirty = false;
    // расширенная пирамида видимости: с запасом на поворот до следующей пересборки
    const c = this.cc; c.fov = Math.min(150, cam.fov * 1.25 + 14); c.aspect = cam.aspect * 1.15; c.near = 0.1; c.far = this.big.length ? 2600 : this.R + 200; c.updateProjectionMatrix();
    c.position.copy(cam.position); c.quaternion.copy(cam.quaternion); c.updateMatrixWorld();
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    for (const p of this.pools.values()) p.begin();
    const R0 = this.Rn, R1 = this.Rn * 3.1, R2 = Math.max(110, this.Rn * 5.6), R = this.R, s = this.sph;
    this.count = 0;
    // куски по удалению: сначала те, что отбрасывают тень
    const near0 = [], near1 = [], rest = [];
    for (const k of this.chunks.values()) if (k.ready) { const d = Math.hypot((k.i + 0.5) * TC - x, (k.j + 0.5) * TC - z); (d < 92 ? near0 : d < 185 ? near1 : rest).push(k); }
    const order = [...near0, null, ...near1, undefined, ...rest];
    for (const k of order) {
      if (k === null) { for (const p of this.pools.values()) p.s0 = p.n; continue; }
      if (k === undefined) { for (const p of this.pools.values()) p.s1 = p.n; continue; }
      const cx = (k.i + 0.5) * TC, cz = (k.j + 0.5) * TC, d = Math.hypot(cx - x, cz - z);
      if (d > R + 46) continue;
      s.center.set(cx, k.y + 4, cz); s.radius = 54;
      if (d > 110 && !this.fr.intersectsSphere(s)) continue;
      const lo = d - 46, hi = d + 46;
      for (const l of k.lists) {
        const lim = SMALL[l.name];
        if (lim) {
          const rr = Math.min(R, lim * Math.max(90, this.Rn * 2.4)); if (lo > rr) continue;
          const p0 = this.pool(l.s, l.v, 0), p1 = this.pool(l.s, l.v, 1), rn = Math.min(rr, R0 * 0.55 * (lim < 0.4 ? 0.7 : 1));
          for (let i = 0; i < l.n; i++) { const dd = Math.hypot(l.a[i * ST] - x, l.a[i * ST + 2] - z); if (dd < rn) p0.one(l.a, i); else if (dd < rr) p1.one(l.a, i); }
          continue;
        }
        this.count += l.n;
        if (lo > R1) { const far = lo > R2 && DISTANT[l.name] ? 3 : 2; if (hi < R) this.pool(l.s, l.v, far).block(l.a, 0, l.n); else { const p = this.pool(l.s, l.v, far); for (let i = 0; i < l.n; i++) if (Math.hypot(l.a[i * ST] - x, l.a[i * ST + 2] - z) < R) p.one(l.a, i); } } else if (lo > R0 && hi < R1) this.pool(l.s, l.v, 1).block(l.a, 0, l.n);
        else for (let i = 0; i < l.n; i++) { const dd = Math.hypot(l.a[i * ST] - x, l.a[i * ST + 2] - z); this.pool(l.s, l.v, dd < R0 ? 0 : dd < R1 ? 1 : 2).one(l.a, i); }
      }
    }
    if (this.big.length) { // великаны: сначала ближние, они отбрасывают тень
      for (const b of this.big) b.d = Math.hypot(b.a[0] - x, b.a[2] - z); this.big.sort((a, b) => a.d - b.d); const Q0 = R0 * 2.3, Q1 = R0 * 7;
      for (const b of this.big) { const h = SPECIES[NAMES[b.s]].h * b.a[3]; if (b.d > 2400) break; s.center.set(b.a[0], b.a[1] + h * 0.62, b.a[2]); s.radius = h * 0.66; if (b.d > h && !this.fr.intersectsSphere(s)) continue; const p = this.pool(b.s, b.v, b.d < Q0 ? 0 : b.d < Q1 ? 1 : 2); p.one(b.a, 0); if (b.d < 92) p.s0 = p.n; if (b.d < 185) p.s1 = p.n; }
    }
    for (const p of this.pools.values()) p.end();
    const near = this.GR * 0.42;
    this.gnear.begin(); this.gfar.begin(); this.wnear.begin(); this.wfar.begin();
    for (const k of this.gchunks.values()) {
      if (!k.ready || (!k.n && !k.wn)) continue;
      const cx = (k.i + 0.5) * GC, cz = (k.j + 0.5) * GC, d = Math.hypot(cx - x, cz - z);
      if (d > this.GR + 12) continue;
      s.center.set(cx, k.n ? k.a[1] : k.w[1], cz); s.radius = 14;
      if (d > 14 && !this.fr.intersectsSphere(s)) continue;
      (d < near ? this.gnear : this.gfar).block(k.a, 0, k.n);
      if (k.wn) (d < near ? this.wnear : this.wfar).block(k.w, 0, k.wn);
    }
    this.gnear.end(); this.gfar.end(); this.wnear.end(); this.wfar.end();
  }
  /** Стволы и валуны рядом с точкой: вызывает fn(x, z, r, верх). */
  trunksNear(x, z, fn) {
    const ci = Math.floor(x / TC), cj = Math.floor(z / TC);
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      if (x < i * TC - 3 || x > i * TC + TC + 3 || z < j * TC - 3 || z > j * TC + TC + 3) continue;
      const c = this.chunks.get(i + ':' + j); if (!c || !c.ready) continue;
      const t = c.trunks;
      for (let k = 0; k < t.length; k += 4) if (Math.abs(t[k] - x) < 3 && Math.abs(t[k + 1] - z) < 3) fn(t[k], t[k + 1], t[k + 2], t[k + 3]);
    }
  }
  dispose() {
    this.scene.remove(this.group);
    for (const p of [...this.pools.values(), this.gnear, this.gfar, this.wnear, this.wfar]) p.g.dispose();
  }
}
void clamp; void U;
