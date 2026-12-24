import * as THREE from 'three';
import { Geom } from './geom.js';
import { worldMaterial, depthMaterial } from './materials.js';

// Живые существа: одна сетка со всеми деталями и много экземпляров. Кости, цвета и набор видимых
// деталей каждого существа лежат в строке текстуры, поэтому вся толпа рисуется одним вызовом.

export const SLOTS = 9;

/** Строитель сетки с костями: у вершины две кости, вес второй, номер детали; цвет берётся из палитры. */
export class SkinGeom extends Geom {
  constructor(cap = 2048) { super(cap); this.S = new Uint8Array(cap * 4); this.b0 = 0; this.b1 = 0; this.bw = 0; this.part = 0; this.wfn = null; this.mute = false; }
  bone(a, b = a, w = 0) { this.b0 = a; this.b1 = b; this.bw = w; this.wfn = null; return this; }
  skin(fn) { this.wfn = fn; return this; }
  /** Цвет из палитры: slot 1..8, k — оттенок. */
  pal(layer, slot, k = 1, o) { const v = 255 * k; return this.mat(layer, [v, v, v], { scale: layer === 'fabric' ? 3.2 : 1, ...o, rnd: slot }); }
  grow() { super.grow(); const b = new Uint8Array(this.cap * 4); b.set(this.S); this.S = b; }
  tri3(a, b, c) { if (!this.mute) super.tri3(a, b, c); }
  vert(x, y, z, nx, ny, nz, u, v, a) {
    if (this.mute) return this.n; const i = super.vert(x, y, z, nx, ny, nz, u, v, a), q = i * 4; let A = this.b0, B = this.b1, w = this.bw; if (this.wfn) [A, B, w] = this.wfn(this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2]);
    this.S[q] = A; this.S[q + 1] = B; this.S[q + 2] = Math.max(0, Math.min(255, w * 255)); this.S[q + 3] = this.part; return i;
  }
  /** Тело из колец: {y, rx, rz, cx, cz, p — «квадратность», f — доля складок}. Кольца идут снизу вверх. */
  loft(R, n, o = {}) {
    const E = (v, p) => Math.sign(v) * Math.abs(v) ** (2 / (p || 2)), ph = o.ph || 0, f0 = o.from ?? 0, f1 = o.to ?? n, P = R.map((r) => { const row = []; for (let j = -1; j <= n + 1; j++) { const t = j / n * Math.PI * 2 + ph, k = 1 + (o.fold || 0) * (r.f ?? 0) * Math.cos(j * Math.PI); row.push([(r.cx || 0) + E(Math.sin(t), r.p) * r.rx * k, r.y, (r.cz || 0) + E(Math.cos(t), r.p) * r.rz * k]); } return row; }), m = R.length, id = [];
    for (let i = 0; i < m; i++) { const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1); id.push([]); let u = 0; for (let j = f0; j <= f1; j++) { const q = P[i][j + 1], l = P[i][j], r = P[i][j + 2], d = P[a][j + 1], t = P[b][j + 1]; const ux = r[0] - l[0], uz = r[2] - l[2], vx = t[0] - d[0], vy = t[1] - d[1], vz = t[2] - d[2]; if (j > f0) u += Math.hypot(q[0] - l[0], q[2] - l[2]); let nx = -uz * vy, ny = uz * vx - ux * vz, nz = ux * vy; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L; if (o.in) { nx = -nx; ny = -ny; nz = -nz; } const ao = R[i].ao; id[i].push(this.vert(q[0], q[1], q[2], nx, ny, nz, u, q[1], ao ?? this.a)); } }
    for (let i = 1; i < m; i++) for (let j = 0; j < f1 - f0; j++) { const a = id[i - 1][j], b = id[i - 1][j + 1], c = id[i][j + 1], d = id[i][j]; if (o.in) { this.tri3(a, c, b); this.tri3(a, d, c); } else { this.tri3(a, b, c); this.tri3(a, c, d); } }
    const cap = (row, up) => { const q = row.slice(1, n + 1); this.poly(up ? q : q.reverse()); }; if (o.top) cap(P[m - 1], true); if (o.bottom) cap(P[0], false); return this;
  }
  /** Поверхность по рядам точек [x, y, z] снизу вверх; столбцы идут от груди через левый бок за спину. open — не замыкать, in — вид изнутри. */
  sheet(P, o = {}) {
    const m = P.length, n = P[0].length, c = !o.open, N = c ? n : n - 1, id = [], S = o.in ? -1 : 1, A = (i, j) => P[i < 0 ? 0 : i >= m ? m - 1 : i][c ? (j + n) % n : j < 0 ? 0 : j >= n ? n - 1 : j];
    for (let i = 0; i < m; i++) {
      const row = []; let u = 0;
      for (let j = 0; j <= N; j++) {
        const q = A(i, j), l = A(i, j - 1), r = A(i, j + 1), d = A(i - 1, j), t = A(i + 1, j), ux = r[0] - l[0], uy = r[1] - l[1], uz = r[2] - l[2], vx = t[0] - d[0], vy = t[1] - d[1], vz = t[2] - d[2]; if (j) u += Math.hypot(q[0] - l[0], q[1] - l[1], q[2] - l[2]);
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = S / (Math.hypot(nx, ny, nz) || 1), k = o.col?.(i, j); if (k) { this.r = k[0]; this.g = k[1]; this.b = k[2]; if (k[3]) this.rn = k[3]; } row.push(this.vert(q[0], q[1], q[2], nx * L, ny * L, nz * L, u, q[1], o.ao ? o.ao(i, j) : this.a));
      }
      id.push(row);
    }
    for (let i = 1; i < m; i++) for (let j = 0; j < N; j++) { const a = id[i - 1][j], b = id[i - 1][j + 1], e = id[i][j + 1], d = id[i][j]; if (o.in) { this.tri3(a, e, b); this.tri3(a, d, e); } else { this.tri3(a, b, e); this.tri3(a, e, d); } }
    const lid = (i) => { const k = o.cap !== undefined && o.col?.(i, o.cap); if (k) { this.r = k[0]; this.g = k[1]; this.b = k[2]; if (k[3]) this.rn = k[3]; } }; // цвет торца — как у столбца cap
    if (o.top) { lid(m - 1); this.poly(P[m - 1]); } if (o.bottom) { lid(0); this.poly(P[0].slice().reverse()); } return this;
  }
  /** Трубка вдоль ломаной: prof(t, i) → [полуширина, вылет наружу, вылет внутрь], out — куда смотрит наружная сторона (вектор или функция точки). */
  tube(pts, prof, k, out, o = {}) {
    const n = pts.length, R = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], T = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); let O = typeof out === 'function' ? out(p, i) : out; const d = O[0] * T[0] + O[1] * T[1] + O[2] * T[2]; O = unit([O[0] - T[0] * d, O[1] - T[1] * d, O[2] - T[2] * d]); const S = [O[1] * T[2] - O[2] * T[1], O[2] * T[0] - O[0] * T[2], O[0] * T[1] - O[1] * T[0]], [w, h, h2 = h] = prof(i / (n - 1), i), row = []; for (let j = 0; j < k; j++) { const t = (j / k) * Math.PI * 2 + (o.ph || 0), C = Math.cos(t) * w, q = Math.sin(t), D = q * (q > 0 ? h : h2); row.push([p[0] + S[0] * C + O[0] * D, p[1] + S[1] * C + O[1] * D, p[2] + S[2] * C + O[2] * D]); } return row; });
    return this.sheet(R, o);
  }
  /** kit(деталь) → номер набора: детали одного набора рисуются одним вызовом, остальные видеокарта не трогает. */
  build(kit) {
    let sets = null; if (kit) { const n = this.ni / 3, I = this.I, G = []; for (let t = 0; t < n; t++) { const p = this.S[I[t * 3] * 4 + 3], k = kit(p); const e = (G[k] ||= { t: [], m: [0, 0, 0] }); e.t.push(I[t * 3], I[t * 3 + 1], I[t * 3 + 2]); e.m[Math.floor(p / 24)] |= 1 << (p % 24); } let o = 0; sets = []; for (const e of G) if (e) { sets.push({ start: o, count: e.t.length, m: e.m }); for (const v of e.t) I[o++] = v; } }
    const g = super.build(); g.setAttribute('aSkin', new THREE.BufferAttribute(this.S.slice(0, this.n * 4), 4, false)); if (sets) g.userData.sets = sets; return g;
  }
}

const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

const VERT = (nb, face) => /* glsl */`
#define FACE_BONE ${face * 3}
in vec4 aCol; in vec4 aMat; in vec4 aSkin; in vec2 aUv; in vec3 aN; in float aRow; uniform highp sampler2D uBones;
out vec3 vWP; out vec3 vRP; out vec3 vN; out vec4 vCol; out vec2 vUv; flat out vec4 vMat; flat out float vIn;
vec4 bn(int c, int r){ return texelFetch(uBones, ivec2(c, r), 0); }
void main(){
  int r = int(aRow + 0.5); vec4 I = bn(${nb * 3}, r); int p = int(aSkin.w + 0.5), m = p < 24 ? int(I.x) : p < 48 ? int(I.y) : int(I.w), on = (m >> (p % 24)) & 1;
  int a = int(aSkin.x + 0.5) * 3, b = int(aSkin.y + 0.5) * 3; float w = aSkin.z / 255.0; vec4 X = bn(a, r), Y = bn(a + 1, r), Z = bn(a + 2, r);
  if (w > 0.002) { X = mix(X, bn(b, r), w); Y = mix(Y, bn(b + 1, r), w); Z = mix(Z, bn(b + 2, r), w); }
  vec4 q = vec4(position, 1.0); if (a == FACE_BONE) q.x *= 1.0 + (bn(${nb * 3 + 1}, r).w - 1.0) * (1.0 - smoothstep(1.55, 1.64, q.y)); vWP = vec3(dot(X, q), dot(Y, q), dot(Z, q)); vRP = vWP - uCam; vN = vec3(dot(X.xyz, aN), dot(Y.xyz, aN), dot(Z.xyz, aN));
  int s = int(aMat.w + 0.5); vCol = aCol; if (s > 0) vCol.rgb *= bn(${nb * 3} + s, r).rgb; vUv = aUv; vMat = aMat; vIn = I.z;
  vec4 e = vec4(mat3(viewMatrix) * (vWP - uEye), 1.0); if (aMat.y > 2.5) e.xyz *= 1.0 - 0.004 / max(0.1, length(e.xyz)); // рисунок на лице чуть ближе к глазу, чтобы не рябил
  gl_Position = on == 0 ? vec4(3.0, 3.0, 3.0, 1.0) : projectionMatrix * e;
}`;
const FRAG = /* glsl */`
in vec3 vWP; in vec3 vRP; in vec3 vN; in vec4 vCol; in vec2 vUv; flat in vec4 vMat; flat in float vIn;
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec4 t = texture(uTex, vec3(vUv, vMat.x));
  if (vMat.y > 0.5 && vMat.y < 1.5) { vec3 F = normalize(cross(dFdx(vRP), dFdy(vRP))); if (dot(F, N) < 0.0) F = -F; N = normalize(mix(N, F, 0.62)); } // гранёная ткань
  #ifdef NMAP
    if (vMat.x > 0.5) N = bump(N, vRP, vUv, t.rg * 2.0 - 1.0, 0.32);
  #endif
  Surf s; s.alb = toLin(vCol.rgb) * mix(1.0, t.b * 2.0, vMat.x > 0.5 ? 0.8 : 0.0); s.N = N; s.ao = vCol.a; s.gloss = vMat.z / 255.0; s.inside = vIn; s.trans = 0.0; s.emit = vMat.y > 1.5 && vMat.y < 2.5 ? s.alb * 3.0 : vec3(0.0);
  s.alb = mix(s.alb, vec3(0.8, 0.84, 0.92), uSnow * 0.0);
  outColor = vec4(fogged(shade(s, vWP), vWP), 1.0);
}`;

/** Толпа существ одного вида: geoms — подробная и дальняя сетки. */
export class Rig {
  constructor(scene, { name, geoms, bones, cap = 64, side = THREE.FrontSide, face = -9 }) {
    this.nb = bones; this.cap = cap; this.w = bones * 3 + SLOTS; this.D = new Float32Array(this.w * cap * 4); const t = this.tex = new THREE.DataTexture(this.D, this.w, cap, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; const u = { uBones: { value: t } }, vert = VERT(bones, face);
    const mat = worldMaterial({ name, vert, frag: FRAG, uniforms: u, side, shadowSide: THREE.DoubleSide }), dep = depthMaterial({ vert, uniforms: u, side: THREE.DoubleSide });
    this.lods = geoms.map((b) => (b.userData.sets || [{ start: 0, count: Infinity, m: null }]).map((q) => { const g = new THREE.InstancedBufferGeometry(); for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); g.setIndex(b.index); g.setDrawRange(q.start, q.count); const rows = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); g.setAttribute('aRow', rows); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.customDepthMaterial = dep; m.castShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; scene.add(m); return { g, m, rows, n: 0, on: q.m }; })); this.n = 0;
  }
  /** Бросает ли тень сетка этого уровня. */
  shadow(lod, on) { for (const l of this.lods[lod] || []) l.m.castShadow = on; }
  begin() { this.n = 0; for (const L of this.lods) for (const l of L) l.n = 0; }
  /** Новая строка: lod — какая сетка, jaw — ширина подбородка; возвращает смещение в массиве или −1, если мест нет. */
  add(lod, maskLo, maskHi, inside, pal, mask3 = 0, jaw = 1) {
    if (this.n >= this.cap) return -1; const r = this.n++; for (const l of this.lods[Math.min(lod, this.lods.length - 1)]) if (!l.on || (l.on[0] & maskLo) | (l.on[1] & maskHi) | (l.on[2] & mask3)) l.rows.array[l.n++] = r; const o = r * this.w * 4, k = o + this.nb * 12, D = this.D; D[k] = maskLo; D[k + 1] = maskHi; D[k + 2] = inside; D[k + 3] = mask3; for (let i = 1; i < SLOTS; i++) { const c = pal[i] || W3, q = k + i * 4; D[q] = c[0] / 255; D[q + 1] = c[1] / 255; D[q + 2] = c[2] / 255; D[q + 3] = i === 1 ? jaw : 1; } return o;
  }
  /** Матрица кости b (3×4 построчно: X Y Z перенос). */
  set(o, b, m) { const D = this.D, k = o + b * 12; D[k] = m[0]; D[k + 1] = m[3]; D[k + 2] = m[6]; D[k + 3] = m[9]; D[k + 4] = m[1]; D[k + 5] = m[4]; D[k + 6] = m[7]; D[k + 7] = m[10]; D[k + 8] = m[2]; D[k + 9] = m[5]; D[k + 10] = m[8]; D[k + 11] = m[11]; }
  end() { this.tex.needsUpdate = this.n > 0; for (const L of this.lods) for (const l of L) { l.g.instanceCount = l.n; l.m.visible = l.n > 0; l.rows.needsUpdate = l.n > 0; } }
}
const W3 = [255, 255, 255];

// ---------- маленькая математика матриц 3×4 (ось X, Y, Z, перенос) ----------
export const M = {
  id: () => [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  copy(o, a) { for (let i = 0; i < 12; i++) o[i] = a[i]; return o; },
  move(m, x, y, z) { m[9] += m[0] * x + m[3] * y + m[6] * z; m[10] += m[1] * x + m[4] * y + m[7] * z; m[11] += m[2] * x + m[5] * y + m[8] * z; return m; },
  rx(m, a) { if (!a) return m; const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const y = m[3 + i], z = m[6 + i]; m[3 + i] = y * c + z * s; m[6 + i] = z * c - y * s; } return m; },
  ry(m, a) { if (!a) return m; const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const x = m[i], z = m[6 + i]; m[i] = x * c - z * s; m[6 + i] = x * s + z * c; } return m; },
  rz(m, a) { if (!a) return m; const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 3; i++) { const x = m[i], y = m[3 + i]; m[i] = x * c + y * s; m[3 + i] = y * c - x * s; } return m; },
  scale(m, x, y = x, z = x) { for (let i = 0; i < 3; i++) { m[i] *= x; m[3 + i] *= y; m[6 + i] *= z; } return m; },
};
