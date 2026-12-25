import * as THREE from 'three';
import { U, QUAL, refreshMaterials } from './materials.js';
import { clamp } from '../core/math.js';

// Рендерер: каскадные тени, HDR-кадр, затенение щелей (SSAO), свечение, лучи солнца, цветокоррекция.

export const PRESETS = {
  min: { ratio: 0.9, out: 1.5, samples: 0, sh: 1024, shR: 22, casc: 1, taps: 1, nmap: 0, lights: 2, bloom: 0, ao: 0, rays: 0, view: 1000, terrK: 1.0, grass: 0.25, grassR: 17, tree: 180, treeNear: 10, detail: 25, fine: 7, shNear: 8, props: 27, shadowEvery: 4, tex: 128, people: 12 },
  low: { ratio: 1.2, out: 2.0, samples: 0, sh: 1024, shR: 26, casc: 2, taps: 2, nmap: 0, lights: 3, bloom: 0, ao: 0, rays: 0, view: 1500, terrK: 1.25, grass: 0.5, grassR: 24, tree: 260, treeNear: 16, detail: 40, fine: 11, shNear: 12, props: 40, shadowEvery: 3, tex: 128, people: 18 },
  medium: { ratio: 1.5, out: 2.2, samples: 4, sh: 1536, shR: 32, casc: 2, taps: 3, nmap: 1, lights: 4, bloom: 1, ao: 0, rays: 0, view: 3000, terrK: 1.75, grass: 1.0, grassR: 34, tree: 460, treeNear: 28, detail: 62, fine: 20, shNear: 20, props: 60, shadowEvery: 2, tex: 256, people: 32 },
  high: { ratio: 1.8, out: 2.6, samples: 4, sh: 2048, shR: 38, casc: 2, taps: 5, nmap: 1, lights: 6, bloom: 1, ao: 1, rays: 1, view: 5500, terrK: 2.1, grass: 2.0, grassR: 48, tree: 800, treeNear: 44, detail: 105, fine: 40, shNear: 30, props: 95, shadowEvery: 1, tex: 256, people: 48 },
  ultra: { ratio: 2.4, out: 3.0, samples: 4, sh: 4096, shR: 52, casc: 2, taps: 8, nmap: 1, lights: 10, bloom: 1, ao: 1, rays: 1, view: 8500, terrK: 2.6, grass: 2.8, grassR: 66, tree: 1300, treeNear: 80, detail: 190, fine: 80, shNear: 44, props: 160, shadowEvery: 1, tex: 512, people: 64 },
};

const FS_VERT = /* glsl */`
out vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function pass(frag, uniforms, defines = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: FS_VERT, fragmentShader: 'precision highp float; in vec2 vUv; layout(location=0) out vec4 o;\n' + frag,
  });
}

export class Gfx {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; // в sRGB переводим сами, в финальном проходе
    r.toneMapping = THREE.NoToneMapping;
    r.autoClear = false;
    r.info.autoReset = false;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.canvas = canvas;
    const gl = r.getContext();
    this.half = !!(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));
    this.maxAniso = r.capabilities.getMaxAnisotropy();
    this.maxSamples = r.capabilities.maxSamples || 4;
    this.gpu = '';
    try { const e = gl.getExtension('WEBGL_debug_renderer_info'); if (e) this.gpu = gl.getParameter(e.UNMASKED_RENDERER_WEBGL) || ''; } catch { /* недоступно */ }
    this.scale = 1; this.presetName = 'high'; this.p = { ...PRESETS.high };
    this.exposure = 1; this.sat = 1.06; this.underwater = 0; this.fade = 0; this.vig = 1; this.warm = 0;
    this.frame = 0;
    // источники теней: ближний и дальний каскады
    this.rig = new THREE.Group();
    this.sun = [0, 1].map((i) => {
      const l = new THREE.DirectionalLight(0xffffff, 1);
      l.castShadow = true; l.shadow.autoUpdate = false; l.shadow.needsUpdate = true;
      l.shadow.bias = 0; l.shadow.normalBias = 0;
      l.name = 'sun' + i;
      this.rig.add(l, l.target);
      return l;
    });
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)));
    this.quad.frustumCulled = false;
    this.qScene = new THREE.Scene(); this.qScene.add(this.quad); this.qScene.matrixAutoUpdate = false;
    this.qCam = new THREE.Camera();
    this.buildPasses();
  }

  buildPasses() {
    const t = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() });
    this.mDown = pass(`uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 k(vec3 c){ return c / (1.0 + max(c.r, max(c.g, c.b)) * first * 0.35); }
      void main(){
        vec3 s = k(texture(t, vUv + px * vec2(-1.0, -1.0)).rgb) + k(texture(t, vUv + px * vec2(1.0, -1.0)).rgb)
               + k(texture(t, vUv + px * vec2(-1.0, 1.0)).rgb) + k(texture(t, vUv + px * vec2(1.0, 1.0)).rgb);
        s *= 0.25;
        if (first > 0.5) { float l = max(s.r, max(s.g, s.b)); s *= smoothstep(0.55, 1.5, l); s = clamp(s, vec3(0.0), vec3(12.0)); }
        o = vec4(s, 1.0);
      }`, { t: t(), px: v2(), first: { value: 0 } });
    this.mUp = pass(`uniform sampler2D t, b; uniform vec2 px; uniform float k;
      void main(){
        vec3 s = texture(t, vUv).rgb * 4.0;
        s += (texture(t, vUv + vec2(px.x, 0.0)).rgb + texture(t, vUv - vec2(px.x, 0.0)).rgb + texture(t, vUv + vec2(0.0, px.y)).rgb + texture(t, vUv - vec2(0.0, px.y)).rgb) * 2.0;
        s += texture(t, vUv + px).rgb + texture(t, vUv - px).rgb + texture(t, vUv + vec2(px.x, -px.y)).rgb + texture(t, vUv + vec2(-px.x, px.y)).rgb;
        o = vec4(texture(b, vUv).rgb + s / 16.0 * k, 1.0);
      }`, { t: t(), b: t(), px: v2(), k: { value: 1 } });
    this.mAO = pass(`precision highp sampler2D; uniform sampler2D d; uniform mat4 ip; uniform vec2 res; uniform float near, far, pk, seed;
      vec3 vq(vec2 u, float z){ vec4 q = ip * vec4(vec3(u, z) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
      vec3 vp(vec2 u){ float z = texture(d, u).r; vec4 q = ip * vec4(vec3(u, z) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
      float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main(){
        float z = texture(d, vUv).r; if (z >= 0.99999 || z < 0.0505) { o = vec4(1.0); return; } // небо и рука героя без затенения
        vec3 P = vp(vUv); if (-P.z > 160.0) { o = vec4(1.0, 0.0, 0.0, 1.0); return; }
        vec2 e = 1.0 / res;
        vec3 a = vp(vUv + vec2(e.x, 0.0)) - P, b = P - vp(vUv - vec2(e.x, 0.0)), c = vp(vUv + vec2(0.0, e.y)) - P, f = P - vp(vUv - vec2(0.0, e.y));
        vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(f.z) ? c : f));
        float R = 0.85 + 0.012 * -P.z, an = ign(gl_FragCoord.xy) * 6.2831853, s = 0.0;
        float pr = min(R * pk / -P.z, 0.16);
        for (int i = 0; i < 10; i++) {
          float t = (float(i) + 0.5) / 10.0, th = an + float(i) * 2.399963;
          vec2 u = vUv + vec2(cos(th), sin(th) * res.x / res.y) * pr * t;
          float zz = texture(d, u).r; if (zz < 0.0505) continue; vec3 v = vq(u, zz) - P; float vv = dot(v, v), vn = dot(v, N) - 0.012 * -P.z * 0.35 - 0.015;
          float g = max(1.0 - vv / (R * R), 0.0);
          s += g * g * max(vn / (sqrt(vv) + 0.02), 0.0);
        }
        o = vec4(clamp(1.0 - s * 0.36, 0.0, 1.0), clamp(-P.z / 160.0, 0.0, 1.0), 0.0, 1.0);
      }`, { d: t(), ip: { value: new THREE.Matrix4() }, res: v2(), near: { value: 0.1 }, far: { value: 1000 }, pk: { value: 1 }, seed: { value: 0 } });
    this.mBlur = pass(`uniform sampler2D t; uniform vec2 px;
      void main(){
        vec2 c = texture(t, vUv).rg; float s = c.r, w = 1.0;
        for (int i = 1; i <= 3; i++) for (int k = -1; k <= 1; k += 2) {
          vec2 q = texture(t, vUv + px * float(i * k)).rg; float g = exp(-abs(q.g - c.g) * 260.0) * (1.0 - float(i) * 0.22);
          s += q.r * g; w += g;
        }
        o = vec4(s / w, c.g, 0.0, 1.0);
      }`, { t: t(), px: v2() });
    this.mRays = pass(`uniform sampler2D t; uniform vec2 sun; uniform float k, len;
      void main(){
        vec2 d = (sun - vUv) * len / 12.0; vec2 u = vUv; vec3 s = vec3(0.0); float w = 1.0;
        u += d * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        for (int i = 0; i < 12; i++) { s += texture(t, clamp(u, 0.001, 0.999)).rgb * w; u += d; w *= 0.93; }
        o = vec4(s / 12.0 * k, 1.0);
      }`, { t: t(), sun: v2(), k: { value: 1 }, len: { value: 0.7 } });
    this.mMask = pass(`uniform sampler2D t, d; uniform vec2 sun; uniform float asp;
      void main(){
        float z = texture(d, vUv).r; vec2 q = (vUv - sun) * vec2(asp, 1.0);
        float g = exp(-dot(q, q) * 9.0);
        vec3 c = min(texture(t, vUv).rgb, vec3(4.0));
        o = vec4(z >= 0.99999 ? c * g : vec3(0.0), 1.0);
      }`, { t: t(), d: t(), sun: v2(), asp: { value: 1 } });
    this.mOut = pass(`uniform sampler2D t, b, a, y; uniform vec2 px; uniform float exposure, sat, vig, fade, water, time, warm, bloomK; uniform vec3 shT, hiT;
      float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
      vec3 curve(vec3 x){ // мягкая плёночная кривая с линейной серединой
        const float P = 1.0, A = 1.0, m = 0.24, l = 0.42, c = 1.22;
        float l0 = ((P - m) * l) / A, S0 = m + l0, S1 = m + A * l0, C2 = (A * P) / (P - S1), CP = -C2 / P;
        vec3 w0 = 1.0 - smoothstep(0.0, m, x), w2 = step(m + l0, x), w1 = 1.0 - w0 - w2;
        vec3 T = m * pow(x / m, vec3(c)), S = P - (P - S1) * exp(CP * (x - S0)), L = m + A * (x - m);
        return T * w0 + L * w1 + S * w2;
      }
      vec3 fetch(vec2 u){ return texture(t, u).rgb; }
      void main(){
        vec2 u = vUv;
        if (water > 0.01) u += vec2(sin(u.y * 22.0 + time * 2.0), cos(u.x * 18.0 + time * 1.7)) * 0.0035 * water;
        vec3 c = fetch(u);
        #ifdef FXAA
          vec3 nw = fetch(u + px * vec2(-1.0, -1.0)), ne = fetch(u + px * vec2(1.0, -1.0)), sw = fetch(u + px * vec2(-1.0, 1.0)), se = fetch(u + px);
          float ln = lum(nw), le = lum(ne), ls = lum(sw), lw = lum(se), lm = lum(c);
          float mn = min(lm, min(min(ln, le), min(ls, lw))), mx = max(lm, max(max(ln, le), max(ls, lw)));
          if (mx - mn > max(0.03, mx * 0.12)) {
            vec2 dr = vec2(-((ln + le) - (ls + lw)), (ln + ls) - (le + lw));
            float rd = max((ln + le + ls + lw) * 0.03125, 0.0078125), rm = 1.0 / (min(abs(dr.x), abs(dr.y)) + rd);
            dr = clamp(dr * rm, -6.0, 6.0) * px;
            vec3 q = 0.5 * (fetch(u + dr * -0.1667) + fetch(u + dr * 0.1667));
            vec3 q2 = q * 0.5 + 0.25 * (fetch(u + dr * -0.5) + fetch(u + dr * 0.5));
            float l2 = lum(q2); c = (l2 < mn || l2 > mx) ? q : q2;
          }
        #endif
        #ifdef AO
          float ao = texture(a, u).r; c *= mix(1.0, ao, 0.85);
        #endif
        #ifdef BLOOM
          c += texture(b, u).rgb * bloomK;
        #endif
        #ifdef RAYS
          c += texture(y, u).rgb;
        #endif
        if (water > 0.01) c = mix(c, c * vec3(0.35, 0.75, 0.85) + vec3(0.0, 0.03, 0.045), water);
        c = curve(clamp(c * exposure, 0.0, 60.0));
        float L = lum(c);
        c = mix(vec3(L), c, sat);
        c = mix(c * mix(vec3(1.0), shT, 1.0 - smoothstep(0.0, 0.5, L)), c * hiT, smoothstep(0.35, 1.0, L));
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.52 * vig;
        c = clamp(c, 0.0, 1.0);
        c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
        o = vec4(c * (1.0 - fade), 1.0);
      }`, { t: t(), b: t(), a: t(), y: t(), px: v2(), exposure: { value: 1 }, sat: { value: 1 }, vig: { value: 1 }, fade: { value: 0 }, water: { value: 0 }, time: { value: 0 }, warm: { value: 0 }, bloomK: { value: 0.5 },
      shT: { value: new THREE.Vector3(0.96, 0.98, 1.06) }, hiT: { value: new THREE.Vector3(1.02, 1.0, 0.97) } });
  }

  /** Увеличение картинки до точек экрана: направление края в каждой точке подсказывает, вдоль чего сглаживать, поэтому края остаются чёткими. Затем лёгкая резкость. По мотивам AMD FSR 1 (лицензия MIT). */
  makeUpscale() {
    const t = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() });
    this.mEdge = pass(`uniform sampler2D t; uniform vec2 res, k;
      float lum(vec3 c){ return c.g + 0.5 * (c.r + c.b); }
      vec3 T(ivec2 p){ return texelFetch(t, clamp(p, ivec2(0), ivec2(res) - 1), 0).rgb; }
      void side(inout vec2 dir, inout float len, float w, float a, float b, float c, float d, float e){
        float x = d - b, y = e - a, lx = clamp(abs(x) / max(max(abs(d - c), abs(c - b)), 1e-5), 0.0, 1.0), ly = clamp(abs(y) / max(max(abs(e - c), abs(c - a)), 1e-5), 0.0, 1.0);
        dir += vec2(x, y) * w; len += (lx * lx + ly * ly) * w;
      }
      void tap(inout vec3 s, inout float sw, vec2 o, vec2 dir, vec2 len, float lob, float clp, vec3 c){
        vec2 v = vec2(dot(o, dir), dot(o, vec2(-dir.y, dir.x))) * len; float d = min(dot(v, v), clp), b = 0.4 * d - 1.0, a = lob * d - 1.0;
        b *= b; a *= a; float w = (1.5625 * b - 0.5625) * a; s += c * w; sw += w;
      }
      void main(){
        vec2 p = gl_FragCoord.xy * k - 0.5, f = floor(p); p -= f; ivec2 i = ivec2(f);
        vec3 B = T(i + ivec2(0, -1)), C = T(i + ivec2(1, -1)), E = T(i + ivec2(-1, 0)), F = T(i), G = T(i + ivec2(1, 0)), H = T(i + ivec2(2, 0)), I = T(i + ivec2(-1, 1)), J = T(i + ivec2(0, 1)), K = T(i + ivec2(1, 1)), L = T(i + ivec2(2, 1)), N = T(i + ivec2(0, 2)), O = T(i + ivec2(1, 2));
        float b = lum(B), c = lum(C), e = lum(E), ff = lum(F), g = lum(G), h = lum(H), ii = lum(I), j = lum(J), kk = lum(K), l = lum(L), n = lum(N), oo = lum(O);
        vec2 dir = vec2(0.0); float len = 0.0;
        side(dir, len, (1.0 - p.x) * (1.0 - p.y), b, e, ff, g, j); side(dir, len, p.x * (1.0 - p.y), c, ff, g, h, kk); side(dir, len, (1.0 - p.x) * p.y, ff, ii, j, kk, n); side(dir, len, p.x * p.y, g, j, kk, l, oo);
        float q = dot(dir, dir); dir = q < 3e-5 ? vec2(1.0, 0.0) : dir * inversesqrt(q); len *= 0.5; len *= len;
        float st = 1.0 / max(abs(dir.x), abs(dir.y)), lob = 0.5 - 0.29 * len, clp = 1.0 / lob; vec2 ln = vec2(1.0 + (st - 1.0) * len, 1.0 - 0.5 * len);
        vec3 s = vec3(0.0); float w = 0.0;
        tap(s, w, vec2(0, -1) - p, dir, ln, lob, clp, B); tap(s, w, vec2(1, -1) - p, dir, ln, lob, clp, C); tap(s, w, vec2(-1, 0) - p, dir, ln, lob, clp, E); tap(s, w, -p, dir, ln, lob, clp, F);
        tap(s, w, vec2(1, 0) - p, dir, ln, lob, clp, G); tap(s, w, vec2(2, 0) - p, dir, ln, lob, clp, H); tap(s, w, vec2(-1, 1) - p, dir, ln, lob, clp, I); tap(s, w, vec2(0, 1) - p, dir, ln, lob, clp, J);
        tap(s, w, vec2(1, 1) - p, dir, ln, lob, clp, K); tap(s, w, vec2(2, 1) - p, dir, ln, lob, clp, L); tap(s, w, vec2(0, 2) - p, dir, ln, lob, clp, N); tap(s, w, vec2(1, 2) - p, dir, ln, lob, clp, O);
        o = vec4(clamp(s / w, min(min(F, G), min(J, K)), max(max(F, G), max(J, K))), 1.0);
      }`, { t: t(), res: v2(), k: v2() });
    this.mSharp = pass(`uniform sampler2D t; uniform vec2 res; uniform float amt;
      vec3 T(ivec2 p){ return texelFetch(t, clamp(p, ivec2(0), ivec2(res) - 1), 0).rgb; }
      void main(){
        ivec2 i = ivec2(gl_FragCoord.xy); vec3 e = T(i), b = T(i + ivec2(0, -1)), d = T(i + ivec2(-1, 0)), f = T(i + ivec2(1, 0)), h = T(i + ivec2(0, 1));
        vec3 mn = min(min(b, d), min(f, h)), mx = max(max(b, d), max(f, h)), lo = min(mn, e) / (4.0 * mx + 1e-4), hi = (1.0 - max(mx, e)) / (4.0 * mn - 4.0 - 1e-4), q = max(-lo, hi);
        float w = max(-0.1875, min(max(q.r, max(q.g, q.b)), 0.0)) * amt;
        o = vec4(clamp((w * (b + d + f + h) + e) / (4.0 * w + 1.0), 0.0, 1.0), 1.0);
      }`, { t: t(), res: v2(), amt: { value: 0.75 } });
  }

  /** Применить пресет качества (с возможными ручными поправками). */
  setQuality(name, over = {}) {
    const p = this.p = { ...PRESETS[name], ...over };
    this.presetName = name;
    p.samples = Math.min(p.samples, this.maxSamples);
    if (!this.half) { p.bloom = 0; p.rays = 0; }
    Object.assign(QUAL, { NMAP: p.nmap, SHTAPS: p.taps, LIGHTS: p.lights, CASCADES: p.casc });
    refreshMaterials();
    const [a, b] = this.sun;
    this.disposeShadow(a); this.disposeShadow(b);
    a.shadow.mapSize.set(p.sh, p.sh);
    const s2 = Math.max(1024, p.sh / 2);
    b.shadow.mapSize.set(s2, s2);
    b.castShadow = p.casc > 1;
    this.setCam(a, p.shR); this.setCam(b, p.shR * 4.2);
    U.uShI.value.set(1 / p.sh, 1 / s2, p.shR * 2 / p.sh, p.shR * 8.4 / s2); // доля и размер в метрах одной точки карты теней
    this.shOn = p.shadows !== false;
    U.uShOn.value = 0;
    this.resize(true);
  }
  disposeShadow(l) { if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } l.shadow.needsUpdate = true; }
  setCam(l, r) {
    const c = l.shadow.camera;
    c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 1; c.far = 520; c.updateProjectionMatrix();
    l.userData.r = r;
  }

  resize(force = false) {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    const dpr = window.devicePixelRatio || 1, pr = Math.min(dpr, this.p.ratio) * this.scale, po = Math.max(pr, Math.min(dpr, this.p.out));
    if (!force && w === this.w && h === this.h && pr === this.pr && po === this.po) return false;
    if (w !== this.w || h !== this.h || po !== this.po) { this.r.setPixelRatio(po); this.r.setSize(w, h, false); }
    this.w = w; this.h = h; this.pr = pr; this.po = po;
    const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr)), OW = this.canvas.width, OH = this.canvas.height;
    this.W = W; this.H = H; this.up = OW > W * 1.06; // мир нарисован мельче экрана — увеличиваем сами, а не силами браузера
    this.freeTargets();
    const p = this.p, type = this.half ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const needDepth = p.ao || p.rays;
    const rt = this.rt = new THREE.WebGLRenderTarget(W, H, { type, samples: p.samples, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    if (needDepth) { rt.depthTexture = new THREE.DepthTexture(W, H); rt.depthTexture.type = THREE.UnsignedIntType; }
    const mk = (a, b, ty = type, fmt = THREE.RGBAFormat) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: ty, format: fmt, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.bl = []; this.bu = [];
    if (p.bloom) {
      let a = W >> 1, b = H >> 1;
      for (let i = 0; i < 6 && Math.min(a, b) > 4; i++) { this.bl.push(mk(a, b)); a >>= 1; b >>= 1; }
      for (let i = 0; i < this.bl.length - 1; i++) this.bu.push(mk(this.bl[i].width, this.bl[i].height));
    }
    if (p.ao) { this.ao1 = mk(W >> 1, H >> 1, THREE.UnsignedByteType); this.ao2 = mk(W >> 1, H >> 1, THREE.UnsignedByteType); }
    if (p.rays) { this.ry1 = mk(W >> 2, H >> 2); this.ry2 = mk(W >> 2, H >> 2); }
    if (this.up) { if (!this.mEdge) this.makeUpscale(); this.ldr = mk(W, H, THREE.UnsignedByteType); this.big = mk(OW, OH, THREE.UnsignedByteType); const e = this.mEdge.uniforms; e.res.value.set(W, H); e.k.value.set(W / OW, H / OH); this.mSharp.uniforms.res.value.set(OW, OH); }
    const d = this.mOut.defines;
    for (const k of ['FXAA', 'AO', 'BLOOM', 'RAYS']) delete d[k];
    if (!p.samples) d.FXAA = 1; if (p.ao) d.AO = 1; if (p.bloom) d.BLOOM = 1; if (p.rays) d.RAYS = 1;
    this.mOut.needsUpdate = true;
    return true;
  }
  freeTargets() {
    if (this.rt) { this.rt.depthTexture?.dispose(); this.rt.dispose(); }
    for (const l of [...(this.bl || []), ...(this.bu || []), this.ao1, this.ao2, this.ry1, this.ry2, this.ldr, this.big]) l?.dispose();
    this.ao1 = this.ao2 = this.ry1 = this.ry2 = this.ldr = this.big = null;
  }

  /** Положение каскадов теней вокруг камеры; координаты привязаны к сетке текселей, чтобы тени не дрожали. */
  /**
   * Карты теней. Солнце для них движется маленькими шагами: пока шаг тот же, края теней стоят намертво, а не дрожат.
   * Ближняя карта — перед героем: обновляется раз в несколько кадров и сразу при быстром повороте.
   * Дальняя — вокруг героя: только когда он отошёл или солнце сдвинулось, поэтому она почти ничего не стоит.
   */
  updateSun(dir, cam) {
    const V = () => new THREE.Vector3(), k = this._k || (this._k = { f: V(), X: V(), Y: V(), C: V(), D: V() }), { f, X, Y, C, D } = k, every = this.p.shadowEvery, weak = every > 2;
    cam.getWorldDirection(f); f.y *= 0.3; f.normalize();
    if (D.dot(dir) < 0.9999978) D.copy(dir); // шаг солнца — около 0,12°
    this.sun.forEach((l, i) => {
      if (!l.castShadow) return;
      const u = l.userData, r = u.r, n = this.frame, first = !u.d, tx = (r * 2) / l.shadow.mapSize.x;
      C.copy(cam.position).addScaledVector(f, r * (i ? 0.25 : 0.62));
      if (first) { u.f = V(); u.c = V(); u.d = V(); } else if (l.shadow.map && C.distanceToSquared(u.c) < r * r) {
        const turn = f.dot(u.f);
        if (i === 0 ? n % every !== 0 && turn > 0.985 : n - u.at < every * 6 || (C.distanceToSquared(u.c) < (r * 0.12) ** 2 && u.d.dot(D) > (weak ? 0.99985 : 0.99997) && n - u.at < 300)) return;
      }
      u.at = n; u.f.copy(f); u.c.copy(C); u.d.copy(D);
      X.set(D.z, 0, -D.x); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Y.crossVectors(D, X).normalize();
      const a = C.dot(X), b = C.dot(Y), c = C.dot(D);
      C.set(0, 0, 0).addScaledVector(X, Math.round(a / tx) * tx).addScaledVector(Y, Math.round(b / tx) * tx).addScaledVector(D, Math.round(c));
      l.target.position.copy(C); l.position.copy(C).addScaledVector(D, 260);
      l.shadow.camera.up.copy(Y);
      l.updateMatrixWorld(); l.target.updateMatrixWorld();
      l.shadow.needsUpdate = true;
    });
  }

  blit(mat, target) {
    this.quad.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.qScene, this.qCam);
  }

  render(scene, cam, sunDir, dt) {
    const r = this.r, p = this.p;
    this.frame++;
    r.info.reset();
    r.shadowMap.enabled = this.shOn;
    if (this.shOn) this.updateSun(sunDir, cam);
    U.uCam.value.copy(cam.position);
    r.setRenderTarget(this.rt);
    r.clear(true, true, false);
    r.render(scene, cam);
    const [s0, s1] = this.sun;
    if (this.shOn && s0.shadow.map && U.uShOn.value === 0) {
      U.uSh0.value = s0.shadow.map.depthTexture; U.uShM0.value = s0.shadow.matrix;
      if (s1.shadow.map) { U.uSh1.value = s1.shadow.map.depthTexture; U.uShM1.value = s1.shadow.matrix; }
      U.uShOn.value = 1;
    }
    this.sceneInfo = { calls: r.info.render.calls, tris: r.info.render.triangles };
    const o = this.mOut.uniforms;
    if (p.ao) {
      const u = this.mAO.uniforms;
      u.d.value = this.rt.depthTexture; u.ip.value.copy(cam.projectionMatrixInverse); u.res.value.set(this.ao1.width, this.ao1.height);
      u.pk.value = cam.projectionMatrix.elements[0] * 0.5;
      this.blit(this.mAO, this.ao1);
      const b = this.mBlur.uniforms;
      b.t.value = this.ao1.texture; b.px.value.set(1 / this.ao1.width, 0); this.blit(this.mBlur, this.ao2);
      b.t.value = this.ao2.texture; b.px.value.set(0, 1 / this.ao1.height); this.blit(this.mBlur, this.ao1);
      o.a.value = this.ao1.texture;
    }
    if (p.rays) {
      const v = this._v || (this._v = new THREE.Vector3());
      v.copy(cam.position).addScaledVector(sunDir, 1000).project(cam);
      const vis = v.z < 1 && Math.abs(v.x) < 1.6 && Math.abs(v.y) < 1.6 ? clamp(1.6 - Math.max(Math.abs(v.x), Math.abs(v.y)), 0, 1) : 0;
      const k = vis * this.raysK;
      if (k > 0.01) {
        const m = this.mMask.uniforms, q = this.mRays.uniforms;
        m.t.value = this.rt.texture; m.d.value = this.rt.depthTexture; m.sun.value.set(v.x * .5 + .5, v.y * .5 + .5); m.asp.value = this.W / this.H;
        this.blit(this.mMask, this.ry1);
        q.sun.value.copy(m.sun.value); q.t.value = this.ry1.texture; q.k.value = 1; q.len.value = 0.55; this.blit(this.mRays, this.ry2);
        q.t.value = this.ry2.texture; q.k.value = k; q.len.value = 0.28; this.blit(this.mRays, this.ry1);
      } else { r.setRenderTarget(this.ry1); r.clear(true, false, false); }
      o.y.value = this.ry1.texture;
    }
    if (p.bloom && this.bl.length > 1) {
      const d = this.mDown.uniforms, u = this.mUp.uniforms, n = this.bl.length;
      let src = this.rt;
      for (let i = 0; i < n; i++) {
        d.t.value = src.texture; d.px.value.set(0.5 / src.width, 0.5 / src.height).multiplyScalar(i ? 2 : 1); d.first.value = i ? 0 : 1;
        this.blit(this.mDown, this.bl[i]); src = this.bl[i];
      }
      let top = this.bl[n - 1];
      for (let i = n - 2; i >= 0; i--) {
        u.t.value = top.texture; u.b.value = this.bl[i].texture; u.px.value.set(1 / top.width, 1 / top.height); u.k.value = 0.9;
        this.blit(this.mUp, this.bu[i]); top = this.bu[i];
      }
      o.b.value = top.texture;
    }
    o.t.value = this.rt.texture; o.px.value.set(1 / this.W, 1 / this.H);
    o.exposure.value = this.exposure; o.sat.value = this.sat; o.vig.value = this.vig; o.fade.value = this.fade; o.water.value = this.underwater; o.time.value = U.uTime.value;
    if (this.up) { this.blit(this.mOut, this.ldr); this.mEdge.uniforms.t.value = this.ldr.texture; this.blit(this.mEdge, this.big); this.mSharp.uniforms.t.value = this.big.texture; this.blit(this.mSharp, null); } else this.blit(this.mOut, null);
    void dt;
  }
  raysK = 0;
}
