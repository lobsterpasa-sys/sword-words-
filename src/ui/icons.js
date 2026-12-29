import * as THREE from 'three';
import { GLSL_COMMON, U } from '../engine/materials.js';
import { IDS, ITEMS } from '../game/items.js';
import { modelOf } from '../game/models.js';
import { el } from './dom.js';

// Картинки вещей: все предметы один раз снимаются «в студии» на общий лист, а ячейки показывают его кусочки.

const LIST = [...IDS.flatMap((id) => (id === 'book' ? [0, 1, 2, 3, 4].map((c) => ['book', c]) : [[id, 0]])), ['coins', 0], ['sack', 0]], COLS = 10, ROWS = Math.ceil(LIST.length / COLS), AT = new Map(LIST.map(([id, c], i) => [id + (id === 'book' ? c : ''), i]));
const VERT = GLSL_COMMON + `in vec4 aCol; in vec4 aMat; in vec2 aUv; in vec4 aN; out vec3 vN; out vec4 vCol; out vec2 vUv; flat out vec4 vMat;
void main(){ vN = mat3(modelMatrix) * aN.xyz; vCol = aCol; vMat = aMat; vUv = aUv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`;
const FRAG = GLSL_COMMON + `layout(location = 0) out vec4 outColor; in vec3 vN; in vec4 vCol; in vec2 vUv; flat in vec4 vMat;
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec4 t = texture(uTex, vec3(vUv, floor(vMat.x + 0.5))); vec3 alb = toLin(vCol.rgb) * mix(1.0, t.b * 2.0, 0.85); float ao = vCol.a, gl = vMat.z / 255.0;
  vec3 A = normalize(vec3(-0.52, 0.72, 0.62)), B = normalize(vec3(0.85, 0.1, 0.35)); float k = max(dot(N, A), 0.0), rim = pow(1.0 - max(N.z, 0.0), 2.6);
  vec3 L = vec3(1.0, 0.93, 0.82) * k * 2.1 + vec3(0.55, 0.68, 0.95) * max(dot(N, B), 0.0) * 0.55 + mix(vec3(0.3, 0.24, 0.2), vec3(0.62, 0.66, 0.74), N.y * 0.5 + 0.5) * ao;
  vec3 c = alb * L * (0.55 + 0.45 * ao); vec3 H = normalize(A + vec3(0.0, 0.0, 1.0)), H2 = normalize(B + vec3(0.0, 0.0, 1.0));
  if (gl > 0.0) { vec3 s = mix(vec3(1.0), alb * 1.6, step(12.5, vMat.x) * step(vMat.x, 13.5) * 0.7); c += s * (pow(max(dot(N, H), 0.0), mix(10.0, 70.0, gl)) * gl * 1.25 + pow(max(dot(N, H2), 0.0), mix(8.0, 40.0, gl)) * gl * 0.4); }
  c += (alb * 0.9 + 0.06) * rim * vec3(1.0, 0.86, 0.62) * 0.75; c = c * (1.0 + c * 0.06) / (1.0 + c * 0.42) * 1.12; c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); outColor = vec4(c, 1.0);
}`;

export class Icons {
  constructor(renderer, root) { this.r = renderer; this.root = root; this.url = ''; }
  /** Снять все вещи. px — сторона одной картинки. */
  build(px = 128) {
    const r = this.r, w = COLS * px, h = ROWS * px, scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, COLS, 0, -ROWS, -50, 50), mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uTex: U.uTex }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide }), M = new THREE.Matrix4(), T = new THREE.Matrix4(), v = new THREE.Vector3();
    LIST.forEach(([id, col], i) => {
      const geo = modelOf(id, true, col), long = ITEMS[id]?.long, m = new THREE.Mesh(geo, mat); M.makeRotationY(long ? -0.35 : id === 'shield' ? -0.3 : -0.55); if (long) M.premultiply(T.makeRotationZ(-0.72)); else M.premultiply(T.makeRotationX(id === 'shield' ? 0.05 : 0.46)); const P = geo.attributes.position; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(M); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      const s = Math.min(0.86 / Math.max(x1 - x0, y1 - y0), 0.86 / 0.075), cx = i % COLS + 0.5, cy = -Math.floor(i / COLS) - 0.5; T.makeScale(s, s, s); M.premultiply(T); T.makeTranslation(cx - (x0 + x1) / 2 * s, cy - (y0 + y1) / 2 * s, 0); M.premultiply(T); m.matrixAutoUpdate = false; m.matrix.copy(M); m.frustumCulled = false; scene.add(m);
    });
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, depthBuffer: true }), old = r.getRenderTarget(), ca = r.getClearAlpha(), cc = r.getClearColor(new THREE.Color()), ac = r.autoClear; r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.autoClear = false; r.render(scene, cam); const buf = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, buf); r.setRenderTarget(old); r.setClearColor(cc, ca); r.autoClear = ac; rt.dispose(); mat.dispose(); scene.traverse((o) => o.geometry?.dispose());
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), I = x.createImageData(w, h), D = I.data; for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const a = ((h - 1 - y) * w + i) * 4, b = (y * w + i) * 4, al = buf[a + 3]; if (!al) continue; const k = 255 / al; D[b] = Math.min(255, buf[a] * k); D[b + 1] = Math.min(255, buf[a + 1] * k); D[b + 2] = Math.min(255, buf[a + 2] * k); D[b + 3] = al; } x.putImageData(I, 0, 0); this.canvas = c;
    this.url = c.toDataURL('image/png'); this.root.style.setProperty('--icons', `url(${this.url})`); return this;
  }
}
/** Картинка вещи для ячейки. */
export function pic(id, col = 0) { const i = AT.get(id + (id === 'book' ? col % 5 : '')) ?? 0; return el('i.pic', { style: `background-position:${(i % COLS) / (COLS - 1) * 100}% ${Math.floor(i / COLS) / (ROWS - 1) * 100}%;background-size:${COLS * 100}% ${ROWS * 100}%` }); }
