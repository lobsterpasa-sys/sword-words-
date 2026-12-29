import * as THREE from 'three';
import { worldMaterial, depthMaterial } from '../../engine/materials.js';
import { Geom } from '../../engine/geom.js';
import { angDiff, damp, TAU } from '../../core/math.js';

// Все двери города — одна группа экземпляров: дверь поворачивается вокруг петли и стоит один вызов отрисовки на вид.

const V = /* glsl */`
in vec4 aCol; in vec4 aMat; in vec2 aUv; in vec3 aN; in vec4 iPos; in vec4 iCol; in vec2 iSz;
uniform float uIn;
out vec3 vWP; out vec3 vRP; out vec3 vN; out vec4 vCol; out vec2 vUv; flat out vec4 vMat;
void main(){
  float a = iPos.w, ca = cos(a), sa = sin(a); vec3 p = position * vec3(iSz.x, iSz.y, 1.0);
  p.xz = vec2(p.x * ca + p.z * sa, p.z * ca - p.x * sa); vN = vec3(aN.x * ca + aN.z * sa, aN.y, aN.z * ca - aN.x * sa);
  vWP = (modelMatrix * vec4(p + iPos.xyz, 1.0)).xyz; vRP = vWP - uCam; vCol = aCol; if (aMat.w > 0.5) vCol.rgb *= iCol.rgb; vUv = aUv * vec2(1.0); vMat = aMat;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (vWP - uEye), 1.0);
}`;
const F = /* glsl */`
in vec3 vWP; in vec3 vRP; in vec3 vN; in vec4 vCol; in vec2 vUv; flat in vec4 vMat; uniform float uIn;
void main(){
  vec3 N = normalize(vN); vec4 t = texture(uTex, vec3(vUv, vMat.x));
  #ifdef NMAP
    N = bump(N, vRP, vUv, t.rg * 2.0 - 1.0, 1.0);
  #endif
  Surf s; s.alb = toLin(vCol.rgb) * t.b * 2.0; s.N = N; s.ao = vCol.a * mix(0.72, 1.0, t.a); s.gloss = vMat.z / 255.0; s.inside = uIn; s.trans = 0.0; s.emit = vec3(0.0);
  outColor = vec4(fogged(shade(s, vWP), vWP), 1.0);
}`;
/** Полотно двери 1×1 м: петля на x=0, лицевая сторона +Z. style 0 — доски, 1 — филёнка, 2 — ворота. */
export function leaf(style) {
  const g = new Geom(256), W = 1, H = 1, T = 0.035; const paint = (k = 1) => { g.mat('planks', [255 * k, 255 * k, 255 * k], { rot: 1, rnd: 1, scale: 1 }); };
  paint(); g.box(0, 0.004, -T, W, H, T);
  if (style === 0) { paint(0.72); for (const s of [1, -1]) for (const y of [0.13, 0.5, 0.86]) { const z0 = s > 0 ? T : -T - 0.022, z1 = s > 0 ? T + 0.022 : -T; g.box(0.03, y - 0.045, z0, 0.97, y + 0.045, z1, s > 0 ? 'z' : 'Z'); } } else if (style === 1) { paint(0.78); for (const s of [1, -1]) { const z0 = s > 0 ? T : -T - 0.02, z1 = s > 0 ? T + 0.02 : -T, sk = s > 0 ? 'z' : 'Z'; for (const q of [[0.03, 0.03, 0.15, 0.97], [0.85, 0.03, 0.97, 0.97], [0.15, 0.03, 0.85, 0.12], [0.15, 0.43, 0.85, 0.5], [0.15, 0.9, 0.85, 0.97], [0.46, 0.12, 0.54, 0.9]]) g.box(q[0], q[1], z0, q[2], q[3], z1, sk); } } else { paint(0.7); for (const s of [1, -1]) { const z = s * (T + 0.02); g.beam([0.05, 0.08, z], [0.95, 0.92, z], 0.04, 0.09, [0, 1, 0]); for (const y of [0.08, 0.5, 0.92]) g.box(0.02, y - 0.04, Math.min(s * T, z + s * 0.02), 0.98, y + 0.04, Math.max(s * T, z + s * 0.02)); } }
  g.mat('metal', '#3a3b40', { gloss: 0.45 }); for (const s of [1, -1]) { for (const y of [0.14, 0.86]) { const z0 = s > 0 ? T : -T - 0.03, z1 = s > 0 ? T + 0.03 : -T; g.box(0, y - 0.016, z0, 0.42, y + 0.016, z1, s > 0 ? 'z' : 'Z'); } g.push().move(0.88, 0.47, s * (T + 0.03)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = (i + 1) / 8 * TAU; g.beam([Math.cos(a) * 0.045, Math.sin(a) * 0.022, 0], [Math.cos(b) * 0.045, Math.sin(b) * 0.022, 0], 0.012, 0.007, [0, 0, 1], false); } g.box(-0.02, 0.018, -0.03, 0.02, 0.03, 0.01); g.pop(); }
  return g;
}

/** Полумрак за распахнутой дверью, пока сам дом ещё не достроен: иначе сквозь проём видно улицу за домом. */
function dusk() { const g = new Geom(8); g.mat('plain', '#6d5641'); g.quad([0, 0, -0.12], [1, 0, -0.12], [1, 1, -0.12], [0, 1, -0.12], 0.8, 0.8, 0.45, 0.45); return g; }

export class Doors {
  constructor(parent, origin) {
    this.list = []; this.origin = origin; this.uIn = { value: 0 };
    const mat = worldMaterial({ name: 'door', vert: V, frag: F, uniforms: { uIn: this.uIn }, shadowSide: THREE.DoubleSide }), dep = depthMaterial({ vert: V, uniforms: { uIn: this.uIn }, side: THREE.DoubleSide });
    this.meshes = [0, 1, 2, 3].map((s) => { const b = (s < 3 ? leaf(s) : dusk()).build(), g = new THREE.InstancedBufferGeometry(); for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); g.setIndex(b.index); const n = 160; g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Uint8Array(n * 4), 4, true)); g.setAttribute('iSz', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2)); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.customDepthMaterial = dep; m.castShadow = s < 3; /* закрытая дверь не пропускает солнце */ m.frustumCulled = false; m.matrixAutoUpdate = false; parent.add(m); return m; });
    this.moving = new Set(); this.dirty = true; this.lx = 1e9;
  }
  /** d: {x,z,y,yaw,w,h,color,style,...} в осях города. */
  add(d) { d.open = 0; d.a = 0; d.id = this.next = (this.next || 0) + 1; const c = d.color; d.rgb = typeof c === 'string' ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : c; this.list.push(d); this.dirty = true; return d; }
  remove(d) { const i = this.list.indexOf(d); if (i >= 0) this.list.splice(i, 1); this.moving.delete(d); this.dirty = true; }
  set(d, open, instant) { d.open = open; if (instant) { d.a = open * 1.72 * (d.sw || 1); this.dirty = true; } else this.moving.add(d); }
  update(dt, x, z, R) {
    for (const d of this.moving) { const t = d.open * 1.72 * (d.sw || 1), n = damp(d.a, t, 7, dt); d.a = Math.abs(n - t) < 0.004 ? t : n; if (d.a === t) this.moving.delete(d); this.dirty = true; if (d.onMove) d.onMove(d); }
    if (!this.dirty && Math.hypot(x - this.lx, z - this.lz) < 5) return;
    this.lx = x; this.lz = z; this.dirty = false; const n = [0, 0, 0, 0], cap = 160;
    for (const d of this.list) { if (d.hidden || Math.abs(d.x - x) > R || Math.abs(d.z - z) > R) continue; const g = this.meshes[d.style].geometry, i = n[d.style]; if (i >= cap) continue; n[d.style]++; g.attributes.iPos.setXYZW(i, d.x, d.y, d.z, d.yaw + d.a); const c = d.rgb; g.attributes.iCol.array.set([c[0], c[1], c[2], 255], i * 4); g.attributes.iSz.setXY(i, d.w, d.h);
      if (d.a && !d.inner && this.closed?.(d) && n[3] < cap) { const q = this.meshes[3].geometry.attributes, k = n[3]++, f = d.twin && d.sw < 0; q.iPos.setXYZW(k, f ? d.x + Math.cos(d.yaw) * d.w : d.x, d.y, f ? d.z - Math.sin(d.yaw) * d.w : d.z, f ? d.yaw + Math.PI : d.yaw); /* вторая створка повёрнута к первой */ q.iCol.array.set([255, 255, 255, 255], k * 4); q.iSz.setXY(k, d.w, d.h); } }
    this.meshes.forEach((m, k) => { m.geometry.instanceCount = n[k]; m.visible = n[k] > 0; for (const a of ['iPos', 'iCol', 'iSz']) m.geometry.attributes[a].needsUpdate = true; });
  }
}
void angDiff;
