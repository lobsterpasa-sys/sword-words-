import * as THREE from 'three';
import { U, worldMaterial } from '../engine/materials.js';
import { icosphere } from '../engine/geom.js';
import { RNG } from '../core/rng.js';

// Дым из труб, дождь и снег, светлячки: всё движется в вершинных шейдерах, по одному вызову отрисовки на вид.

const HASH = 'float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }\n';

/** Дым: у каждой трубы несколько клубов, которые поднимаются, растут и тают. */
export class Smoke {
  constructor(scene, city) {
    this.city = city; this.src = city.smoke; const PUFF = 7, cap = this.cap = 26, ico = icosphere(1), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ico.v, 3)); g.setIndex(ico.f);
    this.aE = new THREE.InstancedBufferAttribute(new Float32Array(cap * PUFF * 4), 4); this.aP = new THREE.InstancedBufferAttribute(new Float32Array(cap * PUFF * 4), 4); g.setAttribute('aE', this.aE); g.setAttribute('aP', this.aP); g.instanceCount = 0; this.PUFF = PUFF;
    this.k = { value: 1 }; const m = this.mesh = new THREE.Mesh(g, worldMaterial({ name: 'smoke', transparent: true, depthWrite: false, uniforms: { uK: this.k }, vert: HASH + /* glsl */`
in vec4 aE; in vec4 aP; out vec3 vWP; out vec3 vN; out float vA; out float vD;
void main(){
  float T = 7.5, l = fract(uTime / T + aP.x), id = floor(uTime / T + aP.x) + aP.y * 17.0, r1 = h11(id), r2 = h11(id + 3.7);
  vec2 w = uWind.xy * uWind.z; float s = (0.16 + l * 0.95) * (0.75 + 0.5 * r1) * aP.w; vec3 c = aE.xyz + vec3(w.x, 0.0, w.y) * (l * l * 6.5 + l * 0.8) + vec3((r1 - 0.5) * 0.9 * l, l * (5.2 + 1.5 * r2), (r2 - 0.5) * 0.9 * l);
  if (aP.z < -0.5) c = aE.xyz + vec3(w.x, 0.0, w.y) * l * 1.1 + vec3((r1 - 0.5) * 2.6 * l * aP.w, sin(l * 2.6) * (0.5 + 0.6 * r2) * aP.w, (r2 - 0.5) * 2.6 * l * aP.w);
  float a = 0.35 + r1 * 6.0; vec3 p = position * (1.0 + 0.22 * sin(position.yzx * 5.0 + id)); p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz; vN = normalize(p); vWP = c + p * s; vA = smoothstep(0.0, 0.1, l) * (1.0 - smoothstep(0.35, 1.0, l)) * aE.w; vD = aP.z;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (vWP - uCam), 1.0);
}`, frag: /* glsl */`
in vec3 vWP; in vec3 vN; in float vA; in float vD; uniform float uK;
void main(){ if (vA < 0.01) discard; vec3 N = normalize(vN), V = normalize(uCam - vWP); float e = max(dot(N, V), 0.0);
  vec3 c = (vD < -0.5 ? vec3(0.92, 0.97, 1.0) : mix(vec3(0.62, 0.62, 0.64), vec3(0.2, 0.19, 0.19), vD)) * (uSunCol * (0.32 + 0.3 * max(dot(N, uSunDir), 0.0)) + mix(uAmbSide, uAmbTop, N.y * 0.5 + 0.5) * 0.85);
  outColor = vec4(fogged(c, vWP), vA * smoothstep(0.0, 0.75, e) * 0.42 * uK); }` })); m.frustumCulled = false; m.renderOrder = 25; m.matrixAutoUpdate = false; scene.add(m); this.t = 0; this.seed = this.src.map((s) => { const r = new RNG('дым' + Math.round(s.x) + ':' + Math.round(s.z)); return r.next(); });
  }
  /** Топят утром и вечером, зимой — весь день; кузница и костры дымят по-своему. */
  level(s, i, min, cold) { if (s.dark) return min > 7 * 60 && min < 19 * 60 ? 1 : 0; if (s.rate > 1.2 || s.always) return 1; const q = this.seed[i], h = min / 60; if (cold > 0.5) return q < 0.85 ? 1 : 0; return (h > 5.4 + q * 1.4 && h < 9 + q) || (h > 11.5 && h < 13.5 && q < 0.4) || (h > 16.8 + q && h < 22.4) ? (q < 0.8 ? 1 : 0) : 0; }
  update(cam, dt, min, cold) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.7; const c = this.city, x = cam.position.x - c.ox, z = cam.position.z - c.oz, L = []; this.src.forEach((s, i) => { const d = Math.hypot(s.x - x, s.z - z); if (d < 210 && this.level(s, i, min, cold) > 0) L.push([d, s, i]); }); L.sort((a, b) => b[0] - a[0]); if (L.length > this.cap) L.splice(0, L.length - this.cap);
    let n = 0; for (const [d, s, i] of L) { const m = d < 90 ? this.PUFF : 5; for (let k = 0; k < m; k++) { this.aE.setXYZW(n, s.x + c.ox, s.y, s.z + c.oz, (s.mist ? 0.5 : s.dark ? 1.5 : s.size ? 0.6 : 1) * Math.min(1, (210 - d) / 50)); this.aP.setXYZW(n, k / m + this.seed[i], i * 7 + k, s.mist ? -1 : s.dark ? 1 : 0, s.size || (s.rate || 1) * 0.55 + 0.45); n++; } } this.mesh.geometry.instanceCount = n; this.aE.needsUpdate = this.aP.needsUpdate = true; this.mesh.visible = n > 0;
  }
}

/** Осадки: облако капель вокруг камеры, которое бесконечно повторяется. */
export class Rain {
  constructor(scene) {
    const N = this.N = 1500, g = new THREE.InstancedBufferGeometry(), r = new RNG('капли'); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) a[i] = r.next(); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); this.u = { uKind: { value: 0 }, uA: { value: 0 }, uOff: { value: new THREE.Vector3() }, uRoof: { value: 1e6 } };
    const m = this.mesh = new THREE.Mesh(g, worldMaterial({ name: 'rain', transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vert: /* glsl */`
in vec4 aR; uniform float uKind, uA; uniform vec3 uOff; out vec2 vU; out float vA; out vec3 vWP;
void main(){
  vec3 B = vec3(26.0, 15.0, 26.0); vec3 v = uKind > 0.5 ? vec3(0.0, -1.35 - aR.w * 0.5, 0.0) : vec3(0.0, -11.5 - aR.w * 2.5, 0.0); vec3 p = aR.xyz * B + vec3(0.0, v.y * uTime, 0.0) + uOff;
  if (uKind > 0.5) p.xz += vec2(sin(uTime * (0.6 + aR.w) + aR.x * 40.0), cos(uTime * (0.5 + aR.y) + aR.z * 40.0)) * 0.55;
  p = mod(p - uCam, B) - B * 0.5; vec3 c = uCam + p; vec3 d = normalize(vec3(uWind.x, 0.0, uWind.y) * uWind.z * (uKind > 0.5 ? 1.6 : 2.2) + v); vec3 V = normalize(uCam - c); vec3 s;
  if (uKind > 0.5) { vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), V)), up = cross(V, rt); float z = 0.028 + 0.022 * aR.w; vWP = c + rt * position.x * z + up * (position.y - 0.5) * z; } else { s = normalize(cross(d, V)); float L = length(p); vWP = c + s * position.x * (0.007 + L * 0.0011) - d * position.y * 0.55; }
  vU = position.xy; vA = uA * smoothstep(13.0, 8.0, length(p.xz)) * step(aR.w * 0.999, uA + 0.15) * smoothstep(0.5, 1.4, length(p)); gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (vWP - uCam), 1.0);
}`, frag: /* glsl */`
in vec2 vU; in float vA; in vec3 vWP; uniform float uKind;
void main(){ float a = uKind > 0.5 ? 1.0 - smoothstep(0.25, 0.5, length(vec2(vU.x, vU.y - 0.5))) : (1.0 - abs(vU.x) * 2.0) * smoothstep(0.0, 0.3, vU.y) * 0.42; vec3 c = uKind > 0.5 ? uAmbTop * 1.1 + uSunCol * 0.4 : mix(uFogCol, uAmbTop, 0.4) * 1.25 + uSunCol * 0.1; if (a * vA < 0.004) discard; outColor = vec4(c, a * vA); }` })); m.frustumCulled = false; m.renderOrder = 40; m.matrixAutoUpdate = false; scene.add(m); this.k = 0;
  }
  /** cover — есть ли крыша над головой. */
  update(w, dt, covered, dens = 1) { const want = covered ? 0 : Math.max(w.rain, w.snow); this.k += (want - this.k) * Math.min(1, dt * (covered ? 6 : 2)); const u = this.u; u.uKind.value = w.snow > w.rain ? 1 : 0; u.uA.value = Math.min(1, this.k) * (u.uKind.value ? 0.95 : 0.8); const o = u.uOff.value, W = U.uWind.value, s = u.uKind.value ? 1.6 : 2.2; o.x = (o.x + W.x * W.z * s * dt) % 26; o.z = (o.z + W.y * W.z * s * dt) % 26; this.mesh.geometry.instanceCount = Math.round(this.N * dens); this.mesh.visible = this.k > 0.02; }
}

/** Искры от удара по металлу: короткие светящиеся росчерки, падают и гаснут. */
export class Sparks {
  constructor(scene) {
    const N = this.N = 120, g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.aP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.aV = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('aP', this.aP); g.setAttribute('aV', this.aV); g.instanceCount = 0; this.L = [];
    const m = this.mesh = new THREE.Mesh(g, worldMaterial({ name: 'spark', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vert: /* glsl */`
in vec4 aP; in vec3 aV; out vec2 vU; out float vA;
void main(){ float L = length(aV) + 1e-4; vec3 d = aV / L, V = normalize(uCam - aP.xyz), s = normalize(cross(d, V) + vec3(1e-5)); vec3 c = aP.xyz + s * position.x * (0.011 + 0.012 * aP.w) - d * position.y * min(0.34, L * 0.045); vU = position.xy; vA = aP.w; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (c - uCam), 1.0); }`, frag: 'in vec2 vU; in float vA; void main(){ float a = (1.0 - abs(vU.x) * 2.0) * (1.0 - vU.y) * smoothstep(0.0, 0.3, vA); outColor = vec4(mix(vec3(1.5, 0.3, 0.05), vec3(3.4, 2.3, 1.1), vA * vA) * a, 1.0); }' })); m.frustumCulled = false; m.renderOrder = 32; m.matrixAutoUpdate = false; m.visible = false; scene.add(m);
  }
  /** Сноп искр в мировых координатах. */
  burst(x, y, z, n = 12, k = 1) { for (let i = 0; i < n; i++) { if (this.L.length >= this.N) this.L.shift(); const a = Math.random() * 6.283, v = (1.2 + Math.random() * 2.6) * k; this.L.push([x, y, z, Math.sin(a) * v, (0.8 + Math.random() * 2.6) * k, Math.cos(a) * v, 1, 1.4 + Math.random() * 1.8, y - 1.2]); } }
  update(dt) {
    const L = this.L; if (!L.length) { this.mesh.visible = false; return; } let n = 0; for (let i = 0; i < L.length; i++) { const p = L[i]; p[6] -= dt * p[7]; if (p[6] <= 0) continue; p[4] -= 9.5 * dt; p[0] += p[3] * dt; p[1] += p[4] * dt; p[2] += p[5] * dt; if (p[1] < p[8]) { p[1] = p[8]; p[4] *= -0.35; p[3] *= 0.6; p[5] *= 0.6; } this.aP.setXYZW(n, p[0], p[1], p[2], p[6]); this.aV.setXYZ(n, p[3], p[4], p[5]); L[n++] = p; } L.length = n; this.g.instanceCount = n; this.aP.needsUpdate = this.aV.needsUpdate = true; this.mesh.visible = n > 0;
  }
}

/** Светлячки летними ночами: в садах, парке и у реки. */
export class Fireflies {
  constructor(scene, city) {
    const N = city.plan.flies || 160, g = new THREE.InstancedBufferGeometry(), r = new RNG('светлячки'); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(N * 4), b = new Float32Array(N), P = city.plan, spots = [P.park, P.graveyard, ...P.yards.filter((y) => y.kind !== 'work').map((y) => y.rect)].filter(Boolean); let n = 0;
    if (P.glow) spots.push(...P.glow); for (let i = 0; i < N && spots.length; i++) { const q = i % 4 === 0 && P.park ? P.park : r.pick(spots), x = q.wx(r.range(-q.hx, q.hx), 0), z = q.wz(0, r.range(-q.hz, q.hz)); a.set([x + city.ox, (q.y ?? P.gy(x, z)) + r.range(0.4, 2.0), z + city.oz, r.next() * 100], i * 4); b[i] = r.next(); n++; }
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(b, 1)); g.instanceCount = n; this.k = { value: 0 }; this.long = !!P.flies; // в лесной стране светлячки живут с весны до осени
    const m = this.mesh = new THREE.Mesh(g, worldMaterial({ name: 'firefly', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: this.k }, vert: /* glsl */`
in vec4 aP; in float aS; uniform float uK; out vec2 vU; out float vA;
void main(){ float t = uTime * (0.35 + aS * 0.3) + aP.w; vec3 c = aP.xyz + vec3(sin(t) + sin(t * 2.3 + aS) * 0.5, sin(t * 1.7) * 0.4, cos(t * 1.2) + sin(t * 0.7) * 0.6); vec3 V = uCam - c; float L = length(V); V /= L; vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), V)), u = cross(V, r); vU = position.xy; vA = uK * smoothstep(0.1, 0.6, sin(uTime * (0.8 + aS) + aP.w * 3.0)) * smoothstep(60.0, 30.0, L); gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (c + (r * position.x + u * position.y) * 0.075 - uCam), 1.0); }`, frag: `in vec2 vU; in float vA; void main(){ float d = length(vU); float a = smoothstep(1.0, 0.0, d); outColor = vec4(vec3(0.75, 1.0, 0.28) * (a * a * 0.7 + smoothstep(0.3, 0.1, d) * 2.2) * vA, 1.0); }` })); m.frustumCulled = false; m.renderOrder = 31; m.matrixAutoUpdate = false; scene.add(m);
  }
  update(clock) { const s = clock.year, k = U.uNight.value * (this.long ? s < 0.5 || s > 0.75 : s < 0.27 || s > 0.9) * (1 - clock.w.rain); this.k.value = k; this.mesh.visible = k > 0.02; }
}

/** Луч маяка: два полотна света медленно обходят море, ночью и в тумане ярче. */
export class Beacon {
  constructor(scene, city) {
    const b = city.beacon; this.k = { value: 0 }; if (!b) return; const n = 10, P = [], I = []; for (let i = 0; i <= n; i++) for (const s of [-1, 1]) P.push(s, i / n, 0); for (let i = 0; i < n; i++) { const a = i * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } const m0 = P.length / 3; P.push(-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1); I.push(m0, m0 + 1, m0 + 2, m0, m0 + 2, m0 + 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const u = { uK: this.k, uAt: { value: new THREE.Vector3(b.x + city.ox, b.y, b.z + city.oz) }, uA: { value: 0 } }; this.u = u; const m = this.mesh = new THREE.Mesh(g, worldMaterial({ name: 'beacon', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: u, vert: /* glsl */`
uniform vec3 uAt; uniform float uA; out vec2 vU; out float vF; out float vKind;
void main(){
  vec3 d = normalize(vec3(sin(uA), -0.035, cos(uA))), C = uAt - uCam, p; vKind = position.z; vec3 toC = normalize(-C); float face = max(dot(d, toC), 0.0);
  if (position.z < 0.5) { float l = position.y; vec3 c = C + d * (1.2 + l * l * 230.0), V = normalize(-c), s = normalize(cross(d, V) + vec3(0.0, 1e-4, 0.0)); p = c + s * position.x * (0.35 + l * l * 11.0); vU = vec2(position.x, l); vF = 1.0 + pow(face, 24.0) * 2.0; }
  else { vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), toC)), up = cross(toC, r); float D = length(C), f = pow(face, 180.0), z = (1.6 + D * 0.012) * (1.0 + f * 5.0); p = C + toC * 1.2 + (r * position.x + up * position.y) * z; vU = position.xy; vF = 0.5 + f * 2.6; }
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.0);
}`, frag: /* glsl */`
in vec2 vU; in float vF; in float vKind; uniform float uK;
void main(){ float a; if (vKind < 0.5) { float e = 1.0 - abs(vU.x); a = e * e * (3.0 - 2.0 * e) * pow(1.0 - vU.y, 1.6) * 0.34 * smoothstep(0.0, 0.05, vU.y); } else { float r = length(vU); a = pow(max(1.0 - r, 0.0), 2.6) * 0.8; } outColor = vec4(vec3(1.0, 0.8, 0.5) * vF, a * uK); }` })); m.frustumCulled = false; m.renderOrder = 30; m.matrixAutoUpdate = false; m.visible = false; scene.add(m);
  }
  update(time, w) { if (!this.mesh) return; const n = U.uNight.value; this.k.value = Math.min(1, n * 1.1) * (1 + 0.8 * (w.fog || 0)); this.u.uA.value = time * 0.32; this.mesh.visible = this.k.value > 0.02; }
}
