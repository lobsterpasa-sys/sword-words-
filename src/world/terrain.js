import * as THREE from 'three';
import { U, worldMaterial } from '../engine/materials.js';
import { clamp, lerp, sat, smooth } from '../core/math.js';
import { CELL, REALMS } from './geo.js';

// Рельеф подгружается плитками вокруг игрока: рядом — треугольники по 2 м, вдали — крупнее.
// Переход между уровнями плавный (вершины «перетекают» в грубую сетку), без скачков и щелей.

const N = 32, V1 = N + 1, LEVELS = 8;             // уровни: 64 м … 8192 м
const SIZE = (l) => 64 << l;
const EDGE = 420;                                 // запас за краем видимости, м

const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const COL = {
  lush: hex('#51803a'), lush2: hex('#6f9548'), dry: hex('#a39757'), cold: hex('#718a5c'), wood: hex('#4f6331'),
  sand: hex('#dcc391'), desert: hex('#dfb876'), desert2: hex('#c99a5a'), rock: hex('#8e877c'), rockCold: hex('#868d96'), rockRed: hex('#b98457'),
  snow: hex('#d9e1ec'), mud: hex('#8a7550'), path: hex('#b29468'), arena: hex('#d2b583'), wheat: hex('#b9964a'), plow: hex('#80603f'), cabbage: hex('#7c7040'),
};
// хранение цвета в 8 битах: sRGB-подобный корень
const enc = (x) => Math.round(255 * Math.sqrt(clamp(x, 0, 1)));

/** Цвет и веса поверхности в точке: out = [r,g,b (лин.), камень, земля/песок, снег, лес] */
export function groundColor(geo, x, z, h, slope, cl, out) {
  const n1 = geo.nMisc.n(x * 0.021, z * 0.021), n2 = geo.nMisc.n(x * 0.0061 + 40, z * 0.0061);
  const { temp, moist, desert, forest } = cl;
  let r, g, b;
  const lushK = sat(moist * 1.25 - 0.12 + n2 * 0.3);
  const A = COL.dry, B = COL.lush, B2 = COL.lush2, Cc = COL.cold;
  const v = sat(0.5 + n1 * 0.8);
  const cold = smooth(0.42, 0.12, temp);
  for (let i = 0; i < 3; i++) {
    let c = lerp(A[i], lerp(B[i], B2[i], v), lushK);
    c = lerp(c, Cc[i], cold);
    c = lerp(c, COL.wood[i], forest * 0.55);
    out[i] = c;
  }
  let dirt = 0, rock = 0, snow = 0;
  if (desert > 0.02) {
    const k = smooth(0.25, 0.6, desert), q = sat(0.5 + n1 * 0.7);
    for (let i = 0; i < 3; i++) out[i] = lerp(out[i], lerp(COL.desert[i], COL.desert2[i], q * 0.6), k);
    dirt = k;
  }
  // берег: песок у моря, ил у реки
  const beach = 1 - smooth(1.1, 2.3 + n1 * 0.7, h);
  if (beach > 0) {
    const s = geo.riverEdge(x, z) < 40 ? COL.mud : COL.sand;
    for (let i = 0; i < 3; i++) out[i] = lerp(out[i], s[i], beach);
    dirt = Math.max(dirt, beach);
  }
  // скалы на крутых склонах
  const rk = smooth(0.62, 0.98, slope + n1 * 0.12) * (1 - beach * 0.5);
  if (rk > 0) {
    const s = desert > 0.4 ? COL.rockRed : temp < 0.35 ? COL.rockCold : COL.rock, q = 0.86 + 0.28 * sat(0.5 + n1);
    for (let i = 0; i < 3; i++) out[i] = lerp(out[i], s[i] * q, rk);
    rock = rk;
  }
  // снег в горах севера
  const line = lerp(20, 300, smooth(0.08, 0.6, temp)) + n1 * 34 + n2 * 40;
  let sn = smooth(line, line + 40, h) * (1 - smooth(0.75, 1.25, slope)); const S = geo.site; if (sn > 0 && S.def?.snow && Math.abs(x - S.x) < 260 && Math.abs(z - S.z) < 260) sn *= S.def.snow(S, x - S.x, z - S.z);
  if (sn > 0 && desert < 0.4) { for (let i = 0; i < 3; i++) out[i] = lerp(out[i], COL.snow[i], sn); snow = sn; }
  // просёлки и поля
  const e = geo.roadEdge(x, z);
  const inMap = 1 - smooth(226, 250, Math.max(Math.abs(x - geo.site.x), Math.abs(z - geo.site.z))); // у города дороги рисует карта улиц
  if (e < 1.6 && inMap < 1) {
    const k = (1 - smooth(-0.6, 1.3, e + n1 * 0.5)) * (1 - inMap);
    for (let i = 0; i < 3; i++) out[i] = lerp(out[i], COL.path[i], k);
    dirt = Math.max(dirt, k);
  }
  if (h > 1.2) {
    const f = geo.fieldAt(x, z);
    if (f) { const s = COL[f.type]; for (let i = 0; i < 3; i++) out[i] = s[i] * (0.92 + 0.12 * v); dirt = f.type === 'wheat' ? 0.5 : 1; }
  }
  if (geo.patches.length) {
    const k = geo.patchAt(x, z) * (0.86 + 0.14 * v); if (k > 0) { const s = geo.patchKind === 'sand' ? COL.arena : COL.path; for (let i = 0; i < 3; i++) out[i] = lerp(out[i], s[i] * (0.94 + 0.1 * v), k); dirt = Math.max(dirt, k); }
  }
  r = out[0]; g = out[1]; b = out[2]; void r; void g; void b;
  out[3] = rock; out[4] = dirt; out[5] = snow; out[6] = forest * (1 - rock) * (1 - beach) * (1 - snow * 0.6) * (1 - dirt);
}

const VERT = /* glsl */`
in vec2 aH; in vec4 aCol; in vec4 aMix;
uniform vec2 uMorph; // начало и конец перетекания
out vec3 vWP; out vec3 vRP; out vec3 vCol; out vec4 vMix; flat out vec3 vColF; out float vSk; out vec2 vSN;
void main(){
  // край плитки чуть заходит на соседнюю, а юбка отодвинута вглубь: иначе в стыке мелькают тёмные точки
  vec2 px = position.xz; if (position.y == 0.0) px += (step(vec2(float(GRID) - 0.5), px) - step(px, vec2(0.5))) * 0.006;
  vec4 wp = modelMatrix * vec4(px.x, 0.0, px.y, 1.0);
  float d = length(wp.xz - uCam.xz);
  float cell = modelMatrix[0][0];
  float m = smoothstep(uMorph.x, uMorph.y, d);
  float top = mix(aH.x, aH.y, m); wp.y = top - position.y * (cell * 1.4 + 1.0);
  vSk = position.y; vWP = position.y > 0.0 ? vec3(wp.x, top + 0.2, wp.z) : wp.xyz; vRP = vWP - uCam;
  if (position.y > 0.0) wp.xyz += normalize(wp.xyz - uCam) * (0.25 + d * 0.004); vCol = aCol.rgb * aCol.rgb; vColF = vCol; vMix = aMix; vSN = vec2(0.0); if (position.y > 0.0) { vSN = vec2(aCol.w, aMix.w) * 2.0 - 1.0; vMix.w = 0.0; } // у юбки здесь наклон соседнего склона
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (wp.xyz - uCam), 1.0);
}`;
const FRAG = /* glsl */`
in vec3 vWP; in vec3 vRP; in vec3 vCol; in vec4 vMix; flat in vec3 vColF; in float vSk; in vec2 vSN;
uniform float uTreeR; uniform vec3 uCanopy;
void main(){
  vec3 N = faceN(vRP, vec3(0.0, 1.0, 0.0));
  if (N.y < 0.0) N = -N;
  if (vSk > 0.0) N = normalize(vec3(vSN.x, sqrt(max(0.02, 1.0 - dot(vSN, vSN))), vSN.y)); // юбка плитки освещается как склон, к которому она пришита
  vec2 p = vWP.xz; float dist = length(uCam - vWP);
  vec4 nz = texture(uNoise, p * 0.017);
  Surf s; s.gloss = 0.0; s.inside = 0.0; s.trans = 0.0; s.emit = vec3(0.0); s.ao = 1.0;
  float near = 1.0 - smoothstep(18.0, 130.0, dist);
  vec3 alb = mix(vCol, vColF, mix(0.6, 0.06, 1.0 - smoothstep(30.0, 85.0, dist)));
  // два масштаба травы под углом друг к другу прячут повтор рисунка
  vec2 pr = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8);
  vec4 gt = mix(texture(uTex, vec3(p / 3.0, 11.0)), texture(uTex, vec3(pr / 7.3, 11.0)), 0.5), dt = mix(texture(uTex, vec3(p / 3.4, 10.0)), texture(uTex, vec3(pr / 6.1, 10.0)), 0.4);
  float dirt = max(mix(vMix.y, smoothstep(0.3, 0.7, vMix.y + (texture(uNoise, p * 0.31).g - 0.5) * 0.7), near), vMix.x * 0.7);
  // крутая грань — скала: ровно по граням, как и положено низкополигональному склону
  float fr = (vSk > 0.0 ? smoothstep(0.4, 0.6, vMix.x) : smoothstep(0.80, 0.72, N.y)) * (1.0 - smoothstep(260.0, 520.0, dist)) * (1.0 - vMix.z);
  dirt = max(dirt, fr); vec4 t = mix(gt, dt, dirt);
  if (fr > 0.0) { // у каждой грани свой оттенок, рисунок лежит на отвесе, а не стекает с него, поперёк идут слои породы
    float kc = 1.0 - smoothstep(420.0, 900.0, distance(p, uCityRect.xy + 0.5 / uCityRect.z)), fh = hash12(floor(vColF.rg * 1800.0) + floor(vColF.b * 1800.0) * 7.0);
    vec2 ps = abs(N.x) > abs(N.z) ? vWP.zy : vWP.xy; vec4 rt = mix(texture(uTex, vec3(ps * 0.27, 23.0)), texture(uTex, vec3(ps.yx * vec2(0.083, 0.071) + 0.37, 23.0)), 0.5); float band = texture(uNoise, vec2(vWP.y * 0.031 + nz.r * 0.08, 0.37)).g;
    vec3 rk = mix(mix(vec3(0.225, 0.205, 0.18), uRock[0], kc), mix(vec3(0.34, 0.315, 0.275), uRock[1], kc), clamp(0.45 + 0.4 * N.x * N.z + (nz.r - 0.5) * 0.4 + (band - 0.5) * 1.1, 0.0, 1.0)) * (0.82 + 0.36 * fh);
    alb = mix(alb, rk, fr); t = mix(t, rt, fr);
  }
  t.b = mix(t.b, 0.5, vMix.z * 0.8);
  alb *= mix(1.0, t.b * 2.0, near * 0.85);
  alb *= 0.9 + 0.2 * nz.g;
  // город: булыжник, утоптанная земля, плиты, грядки — из карты улиц
  vec2 uv = (p - uCityRect.xy) * uCityRect.z;
  if (min(uv.x, uv.y) > 0.002 && max(uv.x, uv.y) < 0.998) {
    vec4 m = texture(uCityMap, uv);
    float j = (texture(uNoise, p * 0.23).g - 0.5) * 0.75 + (texture(uNoise, p * 0.9).r - 0.5) * 0.35;
    float wd = smoothstep(0.38, 0.6, m.g + j * m.g * (1.0 - m.g) * 4.0);
    float wc = smoothstep(0.42, 0.58, m.r + j * m.r * (1.0 - m.r) * 3.0);
    float wf = smoothstep(0.44, 0.56, m.b + j * m.b * (1.0 - m.b) * 1.2), st = smoothstep(0.5, 0.74, N.y); wd *= st; wc *= st; wf *= st; // на отвесе мостовой не бывает
    vec3 dc = uGround[0] * (0.8 + 0.45 * nz.r);
    alb = mix(alb, dc * dt.b * 2.0, wd); t = mix(t, dt, wd);
    if (wc > 0.0) {
      vec4 ct = texture(uTex, vec3(p / 1.9, 9.0));
      vec3 cc = mix(uGround[1], uGround[2], nz.g) * (0.82 + 0.4 * texture(uNoise, p * 0.05).r);
      alb = mix(alb, cc * ct.b * 2.0, wc); t = mix(t, ct, wc); s.ao *= mix(1.0, 0.72 + 0.28 * ct.a, wc); s.gloss = mix(0.0, 0.07, wc);
    }
    if (wf > 0.0) {
      vec4 ft = texture(uTex, vec3(p / 2.4, 16.0));
      vec3 fc = mix(uGround[3], uGround[4], nz.r);
      alb = mix(alb, fc * ft.b * 2.0, wf); t = mix(t, ft, wf); s.ao *= mix(1.0, 0.8 + 0.2 * ft.a, wf); s.gloss = mix(s.gloss, 0.08, wf);
    }
  }
  #ifdef NMAP
    vec2 n = (t.rg * 2.0 - 1.0) * near;
    N = normalize(N + mix(vec3(n.x, 0.0, n.y), abs(N.x) > abs(N.z) ? vec3(0.0, n.y, n.x) : vec3(n, 0.0), fr));
  #endif
  // за пределами прорисовки деревьев лес виден как тёмная крона
  float ff = smoothstep(uTreeR * 0.55, uTreeR, dist) * vMix.w;
  alb = mix(alb, uCanopy * (0.75 + 0.5 * nz.b), ff * 0.85);
  float sn = uSnow * smoothstep(0.25, 0.6, nz.g * 0.5 + uSnow * 0.55) * smoothstep(0.45, 0.8, N.y);
  alb = mix(alb, vec3(0.7, 0.75, 0.84), sn);
  float ws = smoothstep(0.42, 0.6, min(alb.r, alb.b)); // наст: надувы и подтаявшие полосы
  if (ws > 0.01) { float d1 = texture(uNoise, vWP.xz * 0.0052).g, d2 = texture(uNoise, vWP.xz * vec2(0.034, 0.013)).r, d3 = texture(uNoise, vWP.xz * 0.16).b; alb *= 1.0 - ws * (0.2 * smoothstep(0.38, 0.7, d1) + 0.14 * smoothstep(0.42, 0.68, d2) + 0.07 * d3); }
  alb *= 1.0 - 0.32 * uWet; s.gloss = max(s.gloss, uWet * 0.3);
  s.alb = alb; s.N = N;
  if (vWP.y < 0.35) s.alb *= mix(0.55, 1.0, smoothstep(-0.1, 0.35, vWP.y)); // мокрая кромка
  outColor = vec4(fogged(shade(s, vWP), vWP), 1.0);
}`;

const WVERT = /* glsl */`
in vec2 aH;
uniform vec2 uMorph;
out vec3 vWP; out float vDep;
void main(){
  vec4 wp = modelMatrix * vec4(position.x, 0.0, position.z, 1.0);
  float d = length(wp.xz - uCam.xz);
  float h = mix(aH.x, aH.y, smoothstep(uMorph.x, uMorph.y, d));
  vDep = -h;
  float a = smoothstep(0.2, 3.0, vDep) * (1.0 - smoothstep(60.0, 260.0, d)) * (0.5 + uWind.z);
  wp.y = -0.02 + a * (sin(wp.x * 0.32 + uTime * 1.1) * 0.035 + sin(wp.z * 0.41 - uTime * 1.3 + wp.x * 0.13) * 0.035) - position.y * 2.0;
  vWP = wp.xyz;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (wp.xyz - uCam), 1.0);
}`;
const WFRAG = /* glsl */`
in vec3 vWP; in float vDep;
uniform vec3 uZen2;
void main(){
  vec3 d = uCam - vWP; float dist = length(d); vec3 V = d / dist;
  vec2 p = vWP.xz; float t = uTime;
  float lod = 1.0 / (1.0 + dist * 0.012);
  vec2 n = (texture(uNoise, p * 0.045 + vec2(t * 0.012, t * 0.02)).rg - 0.5)
         + (texture(uNoise, p * 0.11 + vec2(-t * 0.03, t * 0.016)).gr - 0.5) * 0.7
         + (texture(uNoise, p * 0.37 + vec2(t * 0.05, -t * 0.043)).rg - 0.5) * 0.35;
  vec3 N = normalize(vec3(n.x * 0.55 * lod, 1.0, n.y * 0.55 * lod));
  bool under = V.y < 0.0;
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 sky = mix(uFogCol, uZen2, pow(clamp(R.y, 0.0, 1.0), 0.55));
  sky = mix(sky, uFogSun, pow(max(dot(R, uSunDir), 0.0), 5.0) * 0.8);
  float sh = shadowAt(vWP, vec3(0.0, 1.0, 0.0));
  float dep = max(vDep, 0.0);
  vec3 amb = uAmbTop * 0.75 + uSunCol * max(uSunDir.y, 0.0) * 0.42 * mix(0.45, 1.0, sh);
  vec3 body = mix(vec3(0.085, 0.25, 0.235), vec3(0.012, 0.062, 0.1), 1.0 - exp(-dep * 0.32)) * amb;
  body += vec3(0.05, 0.16, 0.11) * uSunCol * pow(max(dot(-V, uSunDir), 0.0), 4.0) * 0.12;
  vec3 c = mix(body, sky, fres);
  // солнечная (лунная) дорожка
  vec3 H = normalize(V + uSunDir);
  float sp = pow(max(dot(normalize(vec3(N.x * 1.5, 1.0, N.z * 1.5)), H), 0.0), 340.0);
  c += uSunCol * sp * 5.0 * sh;
  // пена у берега
  float fn = texture(uNoise, p * 0.16 + vec2(t * 0.02, 0.0)).g + (texture(uNoise, p * 0.55 - vec2(0.0, t * 0.03)).r - 0.5) * 0.6;
  float edge = 1.0 - smoothstep(0.02, 0.36 + 0.16 * sin(t * 0.8 + p.x * 0.05 + p.y * 0.07), dep);
  float foam = smoothstep(0.62, 0.82, fn * 0.72 + edge * 0.62) * edge;
  c = mix(c, vec3(0.8, 0.86, 0.88) * (amb * 1.1 + uAmbSide * 0.4), foam * 0.75);
  float gy; vec3 cl = cityLight(vWP, vec3(0.0, 1.0, 0.0), gy);
  c += cl * 0.10 * (0.6 + 0.8 * fn);
  float a = clamp(0.32 + dep * 0.42, 0.0, 0.97); a = max(max(a, fres), foam * 0.85);
  a *= smoothstep(-0.02, 0.06, dep + 0.02);
  if (under) { c = mix(vec3(0.05, 0.2, 0.22) * amb, sky, 0.35); a = 0.85; }
  outColor = vec4(fogged(c, vWP), a);
}`;

export class Terrain {
  constructor(scene, geo) {
    this.geo = geo; this.scene = scene;
    this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; scene.add(this.group);
    this.tiles = new Map(); this.queue = []; this.job = null;
    this.K = 2; this.view = 4000; this.tick = 0;
    this.shared();
    this.treeR = { value: 600 }; this.canopy = { value: new THREE.Vector3(0.07, 0.115, 0.035) }; this.zen = { value: new THREE.Vector3() };
    this.mats = []; this.wmats = [];
    for (let l = 0; l < LEVELS; l++) {
      const m = { value: new THREE.Vector2() };
      this.mats.push(worldMaterial({ name: 'terrain', vert: VERT, frag: FRAG, defines: { GRID: N }, uniforms: { uMorph: m, uTreeR: this.treeR, uCanopy: this.canopy } }));
      this.wmats.push(worldMaterial({ name: 'water', vert: WVERT, frag: WFRAG, uniforms: { uMorph: m, uZen2: this.zen }, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    }
  }
  setQuality(p) {
    this.K = p.terrK; this.view = p.view; this.treeR.value = p.tree;
    for (let l = 0; l < LEVELS; l++) {
      const e = SIZE(l) * 2 * this.K;
      this.mats[l].uniforms.uMorph.value.set(e * 0.66, e * 0.96);
    }
  }
  /** Общие для всех плиток буферы: координаты сетки и треугольники (диагонали в шахматном порядке). */
  shared() {
    const pos = [], idx = [];
    for (let j = 0; j < V1; j++) for (let i = 0; i < V1; i++) pos.push(i, 0, j);
    const tri = (a, b, c) => idx.push(a, b, c);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * V1 + i, b = a + 1, c = a + V1, d = c + 1;
      if ((i + j) & 1) { tri(a, c, d); tri(a, d, b); } else { tri(a, c, b); tri(b, c, d); }
    }
    this.landIdx = idx.length;
    // юбка по краю плитки
    const ring = [];
    for (let i = 0; i < N; i++) ring.push(i);
    for (let j = 0; j < N; j++) ring.push(j * V1 + N);
    for (let i = N; i > 0; i--) ring.push(N * V1 + i);
    for (let j = N; j > 0; j--) ring.push(j * V1);
    this.ring = ring;
    const s0 = V1 * V1;
    for (const y of [0.004, 1]) ring.forEach((v) => pos.push(pos[v * 3], y, pos[v * 3 + 2]));
    for (let k = 0; k < ring.length; k++) {
      const n = (k + 1) % ring.length, a = s0 + k, b = s0 + n, c = a + ring.length, d = b + ring.length;
      tri(a, b, c); tri(b, d, c); tri(a, c, b); tri(b, c, d);
    }
    this.pos = new THREE.Float32BufferAttribute(pos, 3);
    this.idx = new THREE.BufferAttribute(new Uint16Array(idx), 1);
    this.vN = pos.length / 3;
  }

  /** Треугольники плитки без проходов в скалах. */
  holed(x0, z0, cell) {
    const w = N * cell, L = this.geo.holes.filter((h) => h.x0 < x0 + w && h.x1 > x0 && h.z0 < z0 + w && h.z1 > z0); if (!L.length) return this.idx;
    const I = this.idx.array, P = this.pos.array, out = []; for (let k = 0; k < I.length; k += 3) { const a = I[k], b = I[k + 1], c = I[k + 2], x = x0 + (P[a * 3] + P[b * 3] + P[c * 3]) / 3 * cell, z = z0 + (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3 * cell; if (k < this.landIdx && L.some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1)) continue; out.push(a, b, c); }
    return new THREE.BufferAttribute(new Uint16Array(out), 1);
  }

  /** Построение плитки по шагам (генератор — чтобы не ронять частоту кадров). */
  *build(t) {
    const { geo, ring } = this, cell = SIZE(t.l) / N, x0 = t.x, z0 = t.z;
    const M = N + 3, H = new Float32Array(M * M); // с каймой в одну клетку
    for (let j = 0; j < M; j++) {
      for (let i = 0; i < M; i++) {
        const x = x0 + (i - 1) * cell, z = z0 + (j - 1) * cell;
        H[j * M + i] = t.l === 0 ? geo.node(x / CELL, z / CELL) : geo.height(x, z);
      }
      if (j % 5 === 4) yield;
    }
    // климат на редкой сетке 9×9
    const cl = []; const o = {};
    for (let j = 0; j <= 8; j++) for (let i = 0; i <= 8; i++) {
      const x = x0 + i * 4 * cell, z = z0 + j * 4 * cell;
      geo.climate(x, z, o); cl.push([o.temp, o.moist, o.w[3], geo.forest(x, z)]);
    }
    yield;
    const aH = new Float32Array(this.vN * 2), aC = new Uint8Array(this.vN * 4), aM = new Uint8Array(this.vN * 4);
    const out = new Float32Array(8), c = {};
    let mn = Infinity, mx = -Infinity;
    for (let j = 0; j < V1; j++) {
      for (let i = 0; i < V1; i++) {
        const k = j * V1 + i, q = (j + 1) * M + i + 1, h = H[q];
        if (h < mn) mn = h; if (h > mx) mx = h;
        // высота на грубой сетке родителя — для плавного перехода
        let hc = h;
        const oi = i & 1, oj = j & 1;
        if (oi && !oj) hc = (H[q - 1] + H[q + 1]) / 2;
        else if (!oi && oj) hc = (H[q - M] + H[q + M]) / 2;
        else if (oi && oj) {
          // клетка родителя: чётность определяет направление диагонали
          const I = ((x0 / cell + i) - 1) / 2, J = ((z0 / cell + j) - 1) / 2;
          hc = (I + J) & 1 ? (H[q - M - 1] + H[q + M + 1]) / 2 : (H[q - M + 1] + H[q + M - 1]) / 2;
        }
        aH[k * 2] = h; aH[k * 2 + 1] = hc;
        const slope = Math.hypot(H[q + 1] - H[q - 1], H[q + M] - H[q - M]) / (2 * cell);
        const fi = i / 4, fj = j / 4, ii = Math.min(7, fi | 0), jj = Math.min(7, fj | 0), u = fi - ii, v = fj - jj;
        const a = cl[jj * 9 + ii], b = cl[jj * 9 + ii + 1], d = cl[jj * 9 + ii + 9], e = cl[jj * 9 + ii + 10];
        const L = (n) => (a[n] * (1 - u) + b[n] * u) * (1 - v) + (d[n] * (1 - u) + e[n] * u) * v;
        c.temp = L(0); c.moist = L(1); c.desert = L(2); c.forest = L(3);
        groundColor(geo, x0 + i * cell, z0 + j * cell, h, slope, c, out);
        aC[k * 4] = enc(out[0]); aC[k * 4 + 1] = enc(out[1]); aC[k * 4 + 2] = enc(out[2]); aC[k * 4 + 3] = 255;
        aM[k * 4] = out[3] * 255; aM[k * 4 + 1] = out[4] * 255; aM[k * 4 + 2] = out[5] * 255; aM[k * 4 + 3] = out[6] * 255;
      }
      if (j % 8 === 7) yield;
    }
    const s0 = V1 * V1;
    for (const o of [0, ring.length]) ring.forEach((v, k) => {
      const p = s0 + o + k;
      aH[p * 2] = aH[v * 2]; aH[p * 2 + 1] = aH[v * 2 + 1];
      for (let q = 0; q < 4; q++) { aC[p * 4 + q] = aC[v * 4 + q]; aM[p * 4 + q] = aM[v * 4 + q]; }
      const q = (Math.floor(v / V1) + 1) * M + v % V1 + 1, sx = (H[q - 1] - H[q + 1]) / (2 * cell), sz = (H[q - M] - H[q + M]) / (2 * cell), sl = Math.hypot(sx, 1, sz); aC[p * 4 + 3] = (sx / sl * 0.5 + 0.5) * 255; aM[p * 4 + 3] = (sz / sl * 0.5 + 0.5) * 255;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.pos); g.setIndex(t.l === 0 ? this.holed(x0, z0, cell) : this.idx);
    const hAttr = new THREE.BufferAttribute(aH, 2);
    g.setAttribute('aH', hAttr);
    g.setAttribute('aCol', new THREE.BufferAttribute(aC, 4, true));
    g.setAttribute('aMix', new THREE.BufferAttribute(aM, 4, true));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(N / 2, (mn + mx) / 2, N / 2), 1e9);
    const mesh = new THREE.Mesh(g, this.mats[t.l]);
    mesh.position.set(x0, 0, z0); mesh.scale.set(cell, 1, cell); mesh.updateMatrixWorld(); mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false; mesh.visible = false; mesh.receiveShadow = true;
    t.box = new THREE.Box3(new THREE.Vector3(x0, mn - cell * 1.4 - 1, z0), new THREE.Vector3(x0 + SIZE(t.l), mx + 1, z0 + SIZE(t.l)));
    t.mesh = mesh; this.group.add(mesh);
    if (mn < 0.3) {
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', this.pos); wg.setIndex(this.idx); wg.setAttribute('aH', hAttr);
      wg.setDrawRange(0, this.landIdx);
      const w = new THREE.Mesh(wg, this.wmats[t.l]);
      w.position.copy(mesh.position); w.scale.copy(mesh.scale); w.updateMatrixWorld(); w.matrixAutoUpdate = false;
      w.frustumCulled = false; w.visible = false; w.renderOrder = 10;
      t.water = w; this.group.add(w);
    }
    t.ready = true;
  }

  tile(l, x, z) {
    const k = l + ':' + x + ':' + z;
    let t = this.tiles.get(k);
    if (!t) { t = { k, l, x, z, ready: false, queued: false, used: 0, mesh: null, water: null, box: null }; this.tiles.set(k, t); }
    return t;
  }
  want(t, pri) { t.pri = pri; if (!t.ready && !t.queued) { t.queued = true; this.queue.push(t); } }

  dist(x, z, s) {
    const dx = Math.max(x - this.cx, 0, this.cx - x - s), dz = Math.max(z - this.cz, 0, this.cz - z - s);
    return Math.hypot(dx, dz);
  }
  /** Плитка за краем видимости: готовим заранее, иначе её появление на миг огрубило бы всю землю вокруг. */
  early(l, x, z, d) { const t = this.tile(l, x, z); t.used = this.tick; if (!t.ready) this.want(t, d); }
  visit(l, x, z, show) {
    const s = SIZE(l), d = this.dist(x, z, s);
    if (d > this.view) { if (d < this.view + EDGE) this.early(l, x, z, d); return true; }
    const t = this.tile(l, x, z);
    t.used = this.tick;
    if (!t.ready) { this.want(t, (LEVELS - l) * -1e5 + d); return false; }
    if (l > 0 && d < s * this.K) {
      const h = s / 2; let ok = true;
      for (let q = 0; q < 4; q++) {
        const c = this.tile(l - 1, x + (q & 1) * h, z + (q >> 1) * h);
        c.used = this.tick;
        if (c.ready) continue; const e = this.dist(c.x, c.z, h);
        if (e <= this.view) { ok = false; this.want(c, (LEVELS - l + 1) * -1e3 + d); } else if (e < this.view + EDGE) this.want(c, e);
      }
      if (ok) { for (let q = 0; q < 4; q++) this.visit(l - 1, x + (q & 1) * h, z + (q >> 1) * h, show); return true; }
    }
    if (show) show.push(t);
    return true;
  }

  /** Обновить набор видимых плиток; budget — сколько мс можно потратить на построение. */
  update(cam, budget) {
    this.tick++;
    this.cx = cam.position.x; this.cz = cam.position.z;
    const top = LEVELS - 1, s = SIZE(top), show = [];
    const r = Math.ceil(this.view / s);
    const ci = Math.floor(this.cx / s), cj = Math.floor(this.cz / s);
    this.queue.length = 0; for (const t of this.tiles.values()) t.queued = false;
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) this.visit(top, i * s, j * s, show);
    for (const t of this.tiles.values()) if (t.mesh) { t.mesh.visible = false; if (t.water) t.water.visible = false; }
    const fr = this.fr || (this.fr = new THREE.Frustum()), pm = this.pm || (this.pm = new THREE.Matrix4());
    fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    this.shown = 0; this.wanted = this.queue.length;
    for (const t of show) if (fr.intersectsBox(t.box)) { t.mesh.visible = true; if (t.water) t.water.visible = true; this.shown++; }
    this.work(budget);
    if (this.tick % 120 === 0) this.evict();
  }
  work(budget) {
    const t0 = performance.now();
    while (performance.now() - t0 < budget) {
      if (!this.job) {
        if (!this.queue.length) return;
        let b = 0; for (let i = 1; i < this.queue.length; i++) if (this.queue[i].pri < this.queue[b].pri) b = i;
        const t = this.queue.splice(b, 1)[0];
        this.job = { t, g: this.build(t) };
      }
      if (this.job.g.next().done) this.job = null;
    }
  }
  /** Сколько плиток ещё не готово (по последнему обходу). */
  get pending() { return Math.max(this.wanted || 0, this.queue.length + (this.job ? 1 : 0)); }
  evict() {
    if (this.tiles.size < 420) return;
    for (const [k, t] of this.tiles) {
      if (this.tick - t.used > 600 && (!this.job || this.job.t !== t)) { this.free(t); this.tiles.delete(k); }
    }
  }
  free(t) {
    if (t.mesh) { this.group.remove(t.mesh); t.mesh.geometry.dispose(); }
    if (t.water) { this.group.remove(t.water); t.water.geometry.dispose(); }
  }
  dispose() { for (const t of this.tiles.values()) this.free(t); this.tiles.clear(); this.scene.remove(this.group); }
}
void U; void REALMS;
