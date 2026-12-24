import * as THREE from 'three';
import { U, worldMaterial } from './materials.js';
import { clamp, lerp, sat, smooth, TAU } from '../core/math.js';
import { RNG } from '../core/rng.js';

// Небо, солнце, луна, звёзды, облака и цвет всего света в мире по времени суток.

const C = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
// Ключи палитры по высоте солнца над горизонтом, градусы
const KEYS = [
  //  el   зенит           горизонт        зарево у солнца  свет светила      рассеянный: верх, бок, низ                                    туман  экспоз.
  [-24, C('#0a1330', .55), C('#1b2950', .55), C('#20305a', .55), C('#a3baf4', .30), C('#31457c', .46), C('#26345c', .42), C('#171c30', .42), 1.0, 1.62],
  [-11, C('#0f1c47', .62), C('#283868', .62), C('#444779', .68), C('#a3baf4', .26), C('#3a4e8a', .50), C('#2d3b69', .46), C('#1b2036', .46), 1.05, 1.52],
  [-5, C('#223c80', .85), C('#6c6fa2', .85), C('#f08a66', 1.0), C('#ffb58a', .0), C('#5268a8', .62), C('#5a5f8e', .54), C('#35344c', .5), 1.2, 1.32],
  [-0.5, C('#3a62ab', 1), C('#d9a49a', 1), C('#ff9152', 1.5), C('#ff8b4c', .55), C('#7285bd', .62), C('#92829c', .54), C('#5b4c4e', .5), 1.3, 1.16],
  [5, C('#3f75c2', 1), C('#efcba6', 1), C('#ffb066', 1.45), C('#ffa75f', 1.55), C('#7f9bd3', .6), C('#a9a0a6', .52), C('#75614f', .5), 1.2, 1.06],
  [14, C('#357cd0', 1), C('#cfe0ea', 1), C('#ffe0ac', 1.25), C('#ffd39c', 1.95), C('#86abe2', .58), C('#a6b2bd', .5), C('#85745a', .52), 1.0, 1.0],
  [32, C('#2b72d4', 1), C('#b3d8f2', 1), C('#e6f0f0', 1.05), C('#ffecce', 1.95), C('#8bb6ee', .58), C('#a9bccb', .5), C('#8d7f62', .54), .9, .97],
  [62, C('#2468cd', 1), C('#a6d1f2', 1), C('#cfe6f4', 1.02), C('#fff5e2', 1.95), C('#90bbf0', .6), C('#adbfcf', .52), C('#93866a', .56), .85, .95],
];

const VERT = /* glsl */`
out vec3 vD;
void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = vec4(p.xy, p.w * 0.999999, p.w); }`;
const FRAG = /* glsl */`
in vec3 vD;
uniform vec3 uZen, uHor, uGlow, uSunD, uMoonD, uSunTint; uniform float uStars, uPhase, uCover, uSpin, uMoonK, uCirrus;
float starLayer(vec3 d, float n, float th){
  vec3 p = d * n, i = floor(p), f = fract(p) - 0.5;
  float h = hash12(i.xy + i.z * 17.13);
  if (h < th) return 0.0;
  vec3 o = (vec3(hash12(i.yz + 3.1), hash12(i.zx + 5.7), hash12(i.xy + 9.2)) - 0.5) * 0.5;
  float r = length(f - o), b = (h - th) / (1.0 - th);
  return smoothstep(0.13, 0.0, r) * (0.35 + 1.6 * b * b) * (0.8 + 0.2 * sin(uTime * (2.0 + 5.0 * h) + h * 90.0));
}
void main(){
  vec3 d = normalize(vD);
  float y = max(d.y, 0.0), sd = dot(d, uSunD);
  float k = pow(1.0 - y, 3.2);
  vec3 c = mix(uZen, uHor, k);
  float az = max(dot(normalize(d.xz + 1e-5), normalize(uSunD.xz + 1e-5)), 0.0);
  c = mix(c, uGlow, pow(1.0 - y, 7.0) * pow(max(sd, 0.0) * 0.55 + az * 0.45, 2.6) * 0.92 * (1.0 - uCover * 0.8));
  c += uGlow * (pow(max(sd, 0.0), 24.0) * 0.16 + pow(max(sd, 0.0), 220.0) * 0.5) * (1.0 - uCover) * step(-0.25, uSunD.y);
  // звёзды и млечный путь
  if (uStars > 0.01 && d.y > -0.05) {
    float a = uSpin; vec3 q = vec3(d.x, d.y * 0.68 - d.z * 0.733, d.y * 0.733 + d.z * 0.68);
    q = vec3(q.x * cos(a) - q.z * sin(a), q.y, q.x * sin(a) + q.z * cos(a));
    float s = starLayer(q, 46.0, 0.965) * 1.9 + starLayer(q, 92.0, 0.955) * 0.95 + starLayer(q, 170.0, 0.95) * 0.4;
    float band = exp(-pow(dot(q, normalize(vec3(0.5, 0.62, -0.6))) * 3.6, 2.0));
    vec2 mu = vec2(atan(q.z, q.x) * 0.9, q.y * 2.0);
    float mw = band * (0.25 + 0.9 * texture(uNoise, mu * 0.35).b) * (0.6 + 0.7 * texture(uNoise, mu * 1.3).r);
    s += starLayer(q, 230.0, 0.9) * band * 0.55;
    c += (vec3(0.86, 0.92, 1.0) * s + vec3(0.36, 0.38, 0.6) * mw * 0.13) * uStars * smoothstep(0.0, 0.22, d.y);
  }
  // луна с фазой и морями
  float md = dot(d, uMoonD);
  if (uMoonK > 0.01) {
    float R = 0.026;
    vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonD)), up = cross(uMoonD, rt);
    vec2 p = vec2(dot(d, rt), dot(d, up)) / R; float r2 = dot(p, p);
    if (md > 0.9 && r2 < 1.0) {
      vec3 n = vec3(p, sqrt(1.0 - r2));
      vec3 l = vec3(sin(uPhase), 0.0, -cos(uPhase));
      float lit = smoothstep(-0.12, 0.22, dot(n, l));
      float sea = texture(uNoise, p * 0.16 + 0.31).b * 0.55 + texture(uNoise, p * 0.5).r * 0.3;
      vec3 mc = mix(vec3(1.0, 0.97, 0.88), vec3(0.55, 0.58, 0.66), smoothstep(0.36, 0.58, sea)) * lit;
      float edge = smoothstep(1.0, 0.92, r2);
      c = mix(c, c * 0.35 + mc * 1.9, edge * uMoonK);
    }
    float vis = 0.5 - 0.5 * cos(uPhase);
    c += vec3(0.5, 0.6, 0.9) * (pow(max(md, 0.0), 900.0) * 0.32 + pow(max(md, 0.0), 60.0) * 0.07) * uMoonK * vis;
  }
  // солнечный диск
  c += uSunTint * smoothstep(0.99955, 0.99975, sd) * 14.0 * (1.0 - uCover) * smoothstep(-0.03, 0.01, d.y);
  // перистые облака
  if (d.y > 0.01) {
    vec2 u = d.xz / (d.y + 0.16);
    float n = texture(uNoise, u * vec2(0.055, 0.12) + uTime * 0.0004).b * 0.65 + texture(uNoise, u * vec2(0.16, 0.42) - uTime * 0.0006).r * 0.35;
    float a = smoothstep(0.52 - uCover * 0.4, 0.86 - uCover * 0.25, n) * smoothstep(0.02, 0.3, d.y) * uCirrus;
    vec3 cc = mix(uHor, uGlow, pow(max(sd, 0.0), 3.0) * 0.7) * 1.06 + uSunTint * 0.05;
    c = mix(c, cc, a);
  }
  // ниже горизонта — цвет тумана
  if (d.y < 0.0) {
    vec3 fc = mix(uFogCol, uFogSun, pow(max(dot(d, uSunDir), 0.0), uFog.w));
    c = mix(c, fc, smoothstep(0.0, -0.06, d.y));
  }
  outColor = vec4(c, 1.0);
}`;

const CLOUD_V = /* glsl */`
in vec4 iPos; in vec3 iScl; in vec3 aN;
uniform vec2 uCloudOff; uniform float uCloudR, uGrow;
out vec3 vWP; out float vH; out float vFade; out vec3 vN;
void main(){
  float a = iPos.w, ca = cos(a), sa = sin(a);
  vec3 p = position * iScl * uGrow;
  p.xz = vec2(p.x * ca - p.z * sa, p.x * sa + p.z * ca);
  vec3 n = aN / iScl; vN = vec3(n.x * ca - n.z * sa, n.y, n.x * sa + n.z * ca);
  vec2 c = iPos.xz + uCloudOff;
  vec2 rel = mod(c - uCam.xz + uCloudR, uCloudR * 2.0) - uCloudR; // бесконечное поле облаков вокруг игрока
  vec3 wp = vec3(uCam.x + rel.x, iPos.y, uCam.z + rel.y) + p;
  vH = position.y; vWP = wp; vFade = 1.0 - smoothstep(uCloudR * 0.72, uCloudR * 0.97, length(rel));
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (wp - uCam), 1.0);
}`;
const CLOUD_F = /* glsl */`
in vec3 vWP; in float vH; in float vFade; in vec3 vN;
uniform vec3 uCloudLit, uCloudShd; uniform float uCover;
void main(){
  if (vFade < 0.004) discard;
  vec3 S = normalize(vN), F = faceN(vWP, S);
  if (dot(F, S) < 0.0) F = -F;
  vec3 N = normalize(mix(S, F, 0.35));
  vec3 V = normalize(uCam - vWP);
  float l = smoothstep(-0.75, 0.75, dot(N, uSunDir));
  float base = smoothstep(-0.05, 0.42, vH);
  vec3 c = mix(uCloudShd, uCloudLit, l * (0.35 + 0.65 * base) );
  c = mix(c, uCloudLit, 0.25 * max(N.y, 0.0));
  // светящаяся кромка, когда солнце за облаком
  c += uCloudLit * pow(max(dot(-V, uSunDir), 0.0), 7.0) * pow(1.0 - max(dot(S, V), 0.0), 2.6) * 0.6 * (1.0 - uCover);
  float L = length(uCam - vWP);
  vec3 fc = mix(uFogCol, uFogSun, pow(max(dot(-V, uSunDir), 0.0), uFog.w));
  c = mix(c, fc, smoothstep(700.0, 5200.0, L) * 0.86);
  outColor = vec4(c, vFade);
}`;

/** Кучевое облако: гряда сплюснутых клубов с плоским основанием и мягкими нормалями. */
function cloudGeo(rng, det) {
  const pos = [], nor = [], idx = [], balls = [];
  const n = rng.int(4, 7);
  for (let k = 0; k < n; k++) {
    const t = (k / (n - 1)) * 2 - 1, r = (1 - Math.abs(t) ** 1.6 * 0.62) * rng.range(0.4, 0.56);
    balls.push([t * 0.92, r * 0.42, rng.range(-0.2, 0.2), r]);
    // верхние клубы лепятся на нижние
    if (Math.abs(t) < 0.75) for (let q = rng.int(1, 3); q > 0; q--) {
      const a = rng.range(0, TAU), rr = r * rng.range(0.42, 0.68);
      balls.push([t * 0.92 + Math.cos(a) * r * 0.55, r * rng.range(0.7, 1.1), Math.sin(a) * r * 0.55, rr]);
    }
  }
  for (const [cx, cy, cz, r] of balls) {
    const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, seen = new Map(), base = pos.length / 3, map = [];
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), key = X.toFixed(3) + ',' + Y.toFixed(3) + ',' + Z.toFixed(3);
      if (!seen.has(key)) {
        seen.set(key, pos.length / 3 - base);
        const j = 1 + 0.07 * Math.sin(X * 9 + cx * 7) * Math.sin(Y * 8 + cz * 5) * Math.sin(Z * 9 + cy * 11) + rng.range(-0.025, 0.025);
        let y = cy + Y * r * 0.86 * j, ny = Y;
        if (y < 0) { y *= 0.12; ny = -0.8; }
        pos.push(cx + X * r * 1.12 * j, y, cz + Z * r * j); nor.push(X, ny, Z);
      }
      map.push(seen.get(key) + base);
    }
    for (let i = 0; i < map.length; i += 3) idx.push(map[i], map[i + 1], map[i + 2]);
  }
  return { pos, nor, idx };
}

export class Sky {
  constructor(scene, gfx) {
    this.gfx = gfx;
    this.sun = new THREE.Vector3(0, 1, 0); this.moon = new THREE.Vector3(0, 1, 0); this.light = new THREE.Vector3(0, 1, 0);
    this.w = { cover: 0.15, rain: 0, fog: 0, snow: 0 };
    const vec = () => ({ value: new THREE.Vector3() }), f = (x = 0) => ({ value: x });
    this.u = { uZen: vec(), uHor: vec(), uGlow: vec(), uSunD: { value: this.sun }, uMoonD: { value: this.moon }, uSunTint: vec(), uStars: f(), uPhase: f(), uCover: f(), uSpin: f(), uMoonK: f(), uCirrus: f(1) };
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), worldMaterial({ name: 'sky', vert: VERT, frag: FRAG, uniforms: this.u, side: THREE.BackSide, depthWrite: false }));
    dome.frustumCulled = false; dome.renderOrder = 5;
    scene.add(dome);
    this.dome = dome;
    this.cu = { uCloudOff: { value: new THREE.Vector2() }, uCloudR: f(4600), uCloudLit: vec(), uCloudShd: vec(), uCover: this.u.uCover, uGrow: f(1) };
    this.clouds = [];
    const mat = worldMaterial({ name: 'cloud', vert: CLOUD_V, frag: CLOUD_F, uniforms: this.cu, transparent: true, depthWrite: true });
    const rng = new RNG('облака');
    for (let v = 0; v < 4; v++) {
      const R = rng.fork('облако' + v), G = [1, 2].map((det) => { const { pos, nor, idx } = cloudGeo(new RNG('облако' + v), det), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g; }); void R;
      const N = 26, ip = new Float32Array(N * 4), is = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const s = rng.range(130, 420);
        ip.set([rng.range(-4600, 4600), rng.range(420, 760), rng.range(-4600, 4600), rng.range(-0.5, 0.5)], i * 4);
        is.set([s * rng.range(0.9, 1.4), s * rng.range(0.5, 0.8), s * rng.range(0.7, 1.0)], i * 3);
      }
      const A = new THREE.InstancedBufferAttribute(ip.slice(), 4).setUsage(THREE.DynamicDrawUsage), S = new THREE.InstancedBufferAttribute(is.slice(), 3).setUsage(THREE.DynamicDrawUsage); for (const g of G) { g.setAttribute('iPos', A); g.setAttribute('iScl', S); g.instanceCount = 12; }
      const m = new THREE.Mesh(G[1], mat); m.G = G; m.ip = ip; m.is = is; m.A = A; m.S = S; m.frustumCulled = false; m.renderOrder = -9; // первыми среди прозрачных: после неба и гор, но до дыма и дождя
      scene.add(m); this.clouds.push(m);
    }
    this.off = this.cu.uCloudOff.value; this.cloudN = 12;
  }

  /** Направление на светило: ha — часовой угол, dec — склонение (сезон). */
  static dir(ha, dec, out) {
    const lat = 0.8;
    return out.set(-Math.cos(dec) * Math.sin(ha), Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha),
      Math.sin(lat) * Math.cos(dec) * Math.cos(ha) - Math.cos(lat) * Math.sin(dec)).normalize();
  }

  /** minutes — время суток 0..1440, day — номер дня, dec — склонение солнца, w — погода. */
  /** Облака вокруг всей земли, а видно только те, что впереди: остальные в этом кадре не рисуем. */
  cull(cam) {
    const f = cam.getWorldDirection(this._f ||= new THREE.Vector3()), half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.hypot(1, cam.aspect)) + 0.06, G = this.cu.uGrow.value * 1.65, R = this.cu.uCloudR.value, P = cam.position, wrap = (v) => v - Math.floor(v / (2 * R)) * 2 * R - R, det = this.gfx.p.detail < 60 ? 0 : 1;
    for (const m of this.clouds) {
      let k = 0; for (let i = 0; i < this.cloudN; i++) {
        const q = i * 4, j = i * 3, x = wrap(m.ip[q] + this.off.x - P.x + R), y = m.ip[q + 1] - P.y, z = wrap(m.ip[q + 2] + this.off.y - P.z + R), h = Math.hypot(x, z); if (h > R * 0.97) continue;
        const d = Math.hypot(h, y), r = Math.max(m.is[j], m.is[j + 1], m.is[j + 2]) * G; if (d > r && Math.acos(Math.min(1, Math.max(-1, (x * f.x + y * f.y + z * f.z) / d))) > half + Math.asin(r / d)) continue;
        for (let e = 0; e < 4; e++) m.A.array[k * 4 + e] = m.ip[q + e]; for (let e = 0; e < 3; e++) m.S.array[k * 3 + e] = m.is[j + e]; k++;
      }
      m.A.needsUpdate = m.S.needsUpdate = true; m.geometry = m.G[det]; m.geometry.instanceCount = k; m.visible = k > 0;
    }
  }
  update(minutes, day, dec, w, dt) {
    const g = this.gfx, u = this.u;
    Object.assign(this.w, w);
    const { cover, rain, fog } = this.w;
    const ha = (minutes / 1440 - 0.5) * TAU;
    Sky.dir(ha, dec, this.sun);
    const phase = ((day + minutes / 1440) % 16) / 16; // лунный месяц — 16 дней
    this.phase = phase;
    // ночью луна проходит по небу; в полнолуние она напротив солнца
    Sky.dir(ha + Math.PI - (phase - 0.5) * 1.6, -dec * 0.7 + 0.12, this.moon);
    const el = Math.asin(clamp(this.sun.y, -1, 1)) * 180 / Math.PI;
    this.elev = el;
    let i = 1; while (i < KEYS.length - 1 && KEYS[i][0] < el) i++;
    const a = KEYS[i - 1], b = KEYS[i], t = sat((el - a[0]) / (b[0] - a[0]));
    const mix = (k, out) => out.set(lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t), lerp(a[k][2], b[k][2], t));
    const day01 = smooth(-6, 6, el), night = 1 - smooth(-9, -1, el);
    const morning = minutes < 720 ? 1 : 0;
    mix(1, u.uZen.value); mix(2, u.uHor.value); mix(3, u.uGlow.value); mix(4, U.uSunCol.value);
    mix(5, U.uAmbTop.value); mix(6, U.uAmbSide.value); mix(7, U.uAmbBot.value);
    // рассвет холоднее и розовее заката
    if (morning) {
      const m = smooth(-9, -1, el) * (1 - smooth(8, 20, el));
      u.uGlow.value.multiply(V.set(1, lerp(1, 0.94, m), lerp(1, 1.35, m)));
      u.uHor.value.multiply(V.set(lerp(1, 0.97, m), 1, lerp(1, 1.12, m)));
    }
    // чем светлее луна, тем светлее ночь
    const moonLit = 0.5 - 0.5 * Math.cos(phase * TAU);
    const moonUp = smooth(-0.02, 0.2, this.moon.y);
    const useMoon = el < -5;
    if (useMoon) U.uSunCol.value.multiplyScalar(lerp(0.22, 1.25, moonLit) * moonUp * smooth(-5, -10, el));
    this.light.copy(useMoon ? this.moon : this.sun);
    // тени не длиннее разумного: светило не опускаем ниже 5°
    if (this.light.y < 0.09) { this.light.y = 0.09; this.light.normalize(); }
    U.uSunDir.value.copy(this.light);
    // облачность гасит солнце и обесцвечивает небо
    const dull = smooth(0.35, 1, cover);
    const grey = V2.set(0.52, 0.56, 0.62).multiplyScalar(lerp(0.045, 0.95, day01));
    u.uZen.value.lerp(V.copy(grey).multiplyScalar(0.72), dull * 0.86);
    u.uHor.value.lerp(V.copy(grey).multiplyScalar(1.05), dull * 0.86);
    u.uGlow.value.lerp(V.copy(grey).multiplyScalar(1.12), dull * 0.8);
    U.uSunCol.value.multiplyScalar(1 - dull * 0.86);
    U.uAmbTop.value.lerp(V.copy(grey).multiplyScalar(1.05), dull * 0.65);
    U.uAmbSide.value.lerp(V.copy(grey).multiplyScalar(0.85), dull * 0.65);
    // отражённый свет: чем выше солнце, тем сильнее мостовая и стены подсвечивают тень
    if (!useMoon) { const k = day01 * (1 - dull * 0.6); U.uAmbTop.value.multiplyScalar(1 + 0.1 * k); U.uAmbSide.value.multiplyScalar(1 + 0.26 * k).addScaledVector(U.uSunCol.value, 0.035 * k * sat(this.sun.y * 2)); U.uAmbBot.value.multiplyScalar(1 + 0.35 * k).addScaledVector(U.uSunCol.value, 0.03 * k * sat(this.sun.y * 2)); }
    u.uSunTint.value.copy(U.uSunCol.value).multiplyScalar(useMoon ? 0 : 0.35);
    // туман
    U.uFogCol.value.copy(u.uHor.value); U.uFogSun.value.copy(u.uHor.value).lerp(u.uGlow.value, useMoon ? 0.1 : 0.85 * (1 - dull));
    const mist = morning * smooth(-6, 3, el) * (1 - smooth(9, 24, el));       // утренняя дымка
    const dens = lerp(a[8], b[8], t) * 0.00023 * (1 + mist * 2.6 + rain * 2.2 + fog * 26 + night * 0.5);
    U.uFog.value.set(dens, lerp(0.0045, 0.012, sat(mist + fog)), g.p.view, 5);
    U.uAmbGlow.value.copy(u.uGlow.value).multiplyScalar((useMoon ? 0.02 : 0.2) * (1 - dull));
    U.uNight.value = night; U.uDay.value = day01;
    U.uLampOn.value = 1 - smooth(-3, 4, el - dull * 2);
    // окна светятся с сумерек, к полуночи почти все гаснут, под утро зажигаются снова
    const h = minutes / 60;
    U.uWinOn.value = 1 - smooth(-4, 3, el - dull * 2);
    U.uWinFrac.value = h > 12 ? lerp(0.92, 0.1, smooth(21, 24, h)) : h < 3.5 ? lerp(0.1, 0.05, h / 3.5) : lerp(0.05, 0.72, smooth(3.8, 6.4, h));
    u.uStars.value = smooth(-5, -13, el) * (1 - sat(cover * 1.25 - 0.15)) * lerp(1, 0.72, moonLit * moonUp);
    u.uPhase.value = phase * TAU; u.uCover.value = cover; u.uSpin.value = ha + day * 0.017;
    u.uMoonK.value = smooth(4, -6, el) * smooth(-0.06, 0.05, this.moon.y) * (1 - sat(cover * 1.3 - 0.2)) + 0.25 * smooth(20, 0, el) * smooth(0, 0.1, this.moon.y) * (1 - cover) * (el > -6 ? 1 : 0);
    u.uCirrus.value = lerp(0.55, 0.95, cover);
    // облака
    const lit = this.cu.uCloudLit.value, shd = this.cu.uCloudShd.value;
    lit.copy(U.uSunCol.value).multiplyScalar(useMoon ? 0.3 : 0.46).add(V.copy(U.uAmbTop.value).multiplyScalar(useMoon ? 0.5 : 0.62));
    if (!useMoon) lit.lerp(V.copy(u.uGlow.value).multiplyScalar(0.95), smooth(9, -2, el) * 0.75);
    shd.copy(U.uAmbSide.value).multiplyScalar(0.75).add(V.copy(u.uZen.value).multiplyScalar(0.3)).multiplyScalar(1 - dull * 0.3);
    if (!useMoon) shd.lerp(V.copy(u.uHor.value).multiplyScalar(0.72), 0.45);
    this.off.x += (8 + 10 * U.uWind.value.z) * U.uWind.value.x * dt; this.off.y += (8 + 10 * U.uWind.value.z) * U.uWind.value.y * dt;
    this.cloudN = Math.max(2, Math.round(lerp(3, 26, sat(cover * 1.05)) * (this.gfx.p.detail < 30 ? 0.6 : 1)));
    this.cu.uGrow.value = lerp(0.8, 1.55, cover);
    // выдержка: ночью глаз привыкает
    g.exposure = lerp(a[9], b[9], t) * lerp(1, 1.12, dull * day01);
    g.sat = lerp(1.1, 0.98, dull) * lerp(1, 0.8, night);
    g.raysK = useMoon ? 0 : 0.5 * smooth(-2, 2, el) * (1 - smooth(14, 40, el) * 0.75) * (1 - cover * 0.8);
  }
}
const V = new THREE.Vector3(), V2 = new THREE.Vector3();
