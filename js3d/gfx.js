// ====== Графика: тун-шейдинг, контуры, вода, небо, ветер, пост-обработка ======
'use strict';

const GFX = { grad: null, vc: null, vcFlat: null, time: { value: 0 }, post: null, outlineMats: {}, player: { value: new THREE.Vector3() } };

function initGfx() {
  if (GFX.grad) return;
  // 4 тона: тень, полутень, свет, блик — как в аниме
  const data = new Uint8Array([120, 120, 120, 255, 168, 168, 168, 255, 236, 236, 236, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  GFX.grad = t;
  GFX.vc = toonMat({ vertexColors: true });
  GFX.vcFlat = toonMat({ vertexColors: true, flatShading: true });
}
// Основной материал мира: мягкое (реалистичное) освещение по Ламберту
function toonMat(o = {}) {
  const f = o.flatShading; delete o.flatShading; delete o.gradientMap;
  const m = new THREE.MeshLambertMaterial(o);
  if (f) m.flatShading = true;
  return m;
}

// Ветер для травы и крон: смещение вершин выше hMin
function addWind(mat, amp, hMin, extra) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = GFX.time;
    sh.uniforms.uPlayer = GFX.player;
    sh.vertexShader = 'uniform float uTime;\nuniform vec3 uPlayer;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float wk = max(position.y - ${hMin.toFixed(2)}, 0.0) * ${amp.toFixed(4)};
      float gust = 0.7 + 0.3 * sin(uTime * 0.6 + ip.x * 0.02);
      transformed.x += sin(uTime * 1.9 + ip.x * 0.17 + ip.z * 0.11) * wk * gust;
      transformed.z += cos(uTime * 1.5 + ip.x * 0.09 - ip.z * 0.15) * wk * 0.7 * gust;
      ${extra === 'grass' ? `
      vec2 away = ip.xz - uPlayer.xz; float pd = length(away);
      if (pd < 1.3 && pd > 0.001) transformed.xz += normalize(away) * (1.3 - pd) * 0.5 * max(position.y, 0.0) * 2.0;` : ''}
    `);
    if (extra === 'far') {
      sh.uniforms.uNearR = GFX.nearR || { value: 200 };
      sh.vertexShader = 'uniform float uNearR;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        if (distance(ip.xz, uPlayer.xz) < uNearR) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);`);
    }
  };
  mat.customProgramCacheKey = () => 'wind' + amp + '_' + hMin + '_' + (extra || '');
  return mat;
}

// Детализация рельефа: мировой шум + лёгкие «мазки»
function terrainMaterial() {
  const m = toonMat({ vertexColors: true });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vWp;
      float th(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float tn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(th(i), th(i + vec2(1.0, 0.0)), f.x), mix(th(i + vec2(0.0, 1.0)), th(i + vec2(1.0, 1.0)), f.x), f.y); }
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float n1 = tn(vWp.xz * 0.08), n2 = tn(vWp.xz * 0.45 + 7.0), n3 = tn(vec2(vWp.x * 1.6, vWp.z * 0.5) + 3.0);
        diffuseColor.rgb *= 0.9 + n1 * 0.12 + n2 * 0.06 + n3 * 0.04;`);
  };
  m.customProgramCacheKey = () => 'terrain';
  return m;
}

// ---------- Контуры (inverted hull) ----------
function smoothNormalsAttr(geo) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, n = pos.count;
  const map = new Map(), out = new Float32Array(n * 3);
  const key = i => Math.round(pos.getX(i) * 500) + '_' + Math.round(pos.getY(i) * 500) + '_' + Math.round(pos.getZ(i) * 500);
  for (let i = 0; i < n; i++) {
    const k = key(i); let s = map.get(k);
    if (!s) { s = [0, 0, 0]; map.set(k, s); }
    s[0] += nor.getX(i); s[1] += nor.getY(i); s[2] += nor.getZ(i);
  }
  for (let i = 0; i < n; i++) {
    const s = map.get(key(i)), l = Math.hypot(s[0], s[1], s[2]) || 1;
    out[i * 3] = s[0] / l; out[i * 3 + 1] = s[1] / l; out[i * 3 + 2] = s[2] / l;
  }
  return out;
}
function outlineMat(th, color = 0x1a1210) {
  const key = th + '_' + color;
  if (GFX.outlineMats[key]) return GFX.outlineMats[key];
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { th: { value: th }, col: { value: new THREE.Color(color) } }]),
    vertexShader: `attribute vec3 onormal; uniform float th;
      #include <fog_pars_vertex>
      void main(){ vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float k = clamp(-mvPosition.z / 6.0, 0.6, 2.2);
        mvPosition = modelViewMatrix * vec4(position + onormal * th * k, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 col;
      #include <fog_pars_fragment>
      void main(){ gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }`,
  });
  GFX.outlineMats[key] = m;
  return m;
}
function makeOutline(geo, th = 0.012, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.attributes.position);
  g.setAttribute('onormal', new THREE.BufferAttribute(smoothNormalsAttr(geo), 3));
  if (geo.index) g.setIndex(geo.index);
  const m = new THREE.Mesh(g, outlineMat(th, color));
  m.userData.outline = true;
  return m;
}

// Слить меши-детали в один на каждом узле модели (вершинные цвета) + контур
function mergeMeshParts(parts) {
  let n = 0;
  for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array, o * 3);
    nor.set(p.attributes.normal.array, o * 3);
    col.set(p.attributes.color.array, o * 3);
    o += p.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function compactModel(root, opts = {}) {
  const nodes = [];
  root.traverse(o => { if (o.children.some(c => c.isMesh && !c.userData.keep && !c.userData.outline)) nodes.push(o); });
  for (const nd of nodes) {
    const meshes = nd.children.filter(c => c.isMesh && !c.userData.keep && !c.userData.outline);
    const parts = [];
    for (const m of meshes) {
      m.updateMatrix();
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(m.matrix);
      const c = m.material.color || new THREE.Color(1, 1, 1), cnt = g.attributes.position.count, arr = new Float32Array(cnt * 3);
      const vc = g.attributes.color;
      for (let i = 0; i < cnt; i++) {
        const r = vc ? vc.getX(i) : 1, gg = vc ? vc.getY(i) : 1, b = vc ? vc.getZ(i) : 1;
        arr[i * 3] = c.r * r; arr[i * 3 + 1] = c.g * gg; arr[i * 3 + 2] = c.b * b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      parts.push(g);
      nd.remove(m);
    }
    const geo = mergeMeshParts(parts);
    const mesh = new THREE.Mesh(geo, GFX.vc);
    mesh.castShadow = opts.shadow !== false;
    nd.add(mesh);
    if (opts.outline !== false && GAME.quality === 'high') nd.add(makeOutline(geo, opts.th || 0.012));
  }
  return root;
}

// ---------- Небо с облаками ----------
function makeSkyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(0x3a7bd5) }, horizon: { value: new THREE.Color(0xbfe3ff) }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
      sunCol: { value: new THREE.Color(0xfff2c0) }, moonDir: { value: new THREE.Vector3(0, -1, 0) }, time: GFX.time,
      cloudCol: { value: new THREE.Color(1, 1, 1) }, cloudShade: { value: new THREE.Color(0.72, 0.78, 0.92) }, dayK: { value: 1 }, setK: { value: 0 },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 moonDir; uniform float time;
      uniform vec3 cloudCol; uniform vec3 cloudShade; uniform float dayK; uniform float setK; varying vec3 vP;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float nn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fb(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * nn(p); p = p * 2.03 + 1.7; a *= 0.5; } return v; }
      void main(){
        vec3 d = normalize(vP);
        float h = max(d.y, 0.0);
        vec3 c = mix(horizon, top, pow(h, 0.5));
        if (d.y < 0.0) c = horizon * 0.92;
        vec3 sd = normalize(sunDir);
        float s = max(dot(d, sd), 0.0);
        c += sunCol * (smoothstep(0.9993, 0.9996, s) * 2.5 + pow(s, 14.0) * 0.35 * (dayK + setK) + pow(s, 3.0) * 0.25 * setK);
        float m = max(dot(d, normalize(moonDir)), 0.0);
        c += vec3(0.9, 0.93, 1.0) * smoothstep(0.9994, 0.9997, m) * 1.4 + vec3(0.3, 0.35, 0.55) * pow(m, 30.0) * 0.25 * (1.0 - dayK);
        if (d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.12) * 1.1 + vec2(time * 0.006, time * 0.003);
          float n = fb(uv * 1.2);
          float cov = smoothstep(0.5, 0.62, n);
          float sh = fb(uv * 1.2 - sd.xz * 0.12);
          vec3 cl = mix(cloudCol, cloudShade, smoothstep(0.52, 0.72, sh));
          cl += sunCol * pow(s, 5.0) * 0.5 * (dayK + setK);
          float edge = smoothstep(0.5, 0.56, n) - smoothstep(0.56, 0.66, n);
          cl += cloudCol * edge * 0.18 * dayK;
          cov *= smoothstep(0.0, 0.18, d.y);
          c = mix(c, cl, cov * 0.95);
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

// ---------- Вода ----------
function makeWaterMaterial(depthTex, worldSize) {
  return new THREE.ShaderMaterial({
    transparent: true, fog: true, depthWrite: false,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      depthTex: { value: null }, time: { value: 0 }, worldSize: { value: worldSize },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, 1, 1) }, skyCol: { value: new THREE.Color(0.7, 0.85, 1) }, skyTop: { value: new THREE.Color(0.3, 0.5, 0.85) },
      shallowCol: { value: new THREE.Color(0.28, 0.82, 0.78) }, deepCol: { value: new THREE.Color(0.06, 0.32, 0.58) }, lightK: { value: 1 },
    }]),
    vertexShader: `uniform float time; varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0);
        w.y += sin(w.x * 0.08 + time * 1.1) * 0.06 + cos(w.z * 0.07 + time * 0.9) * 0.06;
        vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D depthTex; uniform float time; uniform float worldSize; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 skyCol; uniform vec3 skyTop;
      uniform vec3 shallowCol; uniform vec3 deepCol; uniform float lightK; varying vec3 vW;
      #include <fog_pars_fragment>
      float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      // градиент шумовой ряби (производные value-noise)
      vec3 wn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
        float a = wh(i), b = wh(i + vec2(1.0, 0.0)), c = wh(i + vec2(0.0, 1.0)), d = wh(i + vec2(1.0, 1.0));
        return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y,
          du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)); }
      void main(){
        vec2 uv = vW.xz / worldSize + 0.5;
        float dep = (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) ? 12.0 : texture2D(depthTex, uv).r * 12.0;
        vec2 p = vW.xz; float t = time;
        float dist = length(cameraPosition - vW);
        float fadeD = 1.0 - smoothstep(30.0, 220.0, dist);
        // крупные волны + бегущая мелкая рябь в двух направлениях
        vec2 g = vec2(cos(p.x * 0.35 + t * 1.3) * 0.35 * 0.05 + cos((p.x + p.y) * 0.9 + t * 2.1) * 0.9 * 0.03,
                      -sin(p.y * 0.31 + t * 1.1) * 0.31 * 0.05 + cos((p.x + p.y) * 0.9 + t * 2.1) * 0.9 * 0.03);
        vec3 r1 = wn(p * 0.55 + vec2(t * 0.35, t * 0.12)), r2 = wn(p * 1.3 - vec2(t * 0.2, t * 0.42)), r3 = wn(p * 3.1 + vec2(t * 0.6, -t * 0.3));
        g += (r1.yz * 0.55 * 0.18 + r2.yz * 1.3 * 0.07 + r3.yz * 3.1 * 0.018 * fadeD) * mix(0.35, 1.0, fadeD);
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 V = normalize(cameraPosition - vW);
        float cosV = max(dot(n, V), 0.0);
        float fres = 0.02 + 0.98 * pow(1.0 - cosV, 5.0);
        // отражение неба: градиент от горизонта к зениту
        vec3 Rv = reflect(-V, n);
        vec3 sky = mix(skyCol, skyTop, smoothstep(0.0, 0.6, Rv.y));
        // цвет толщи воды: поглощение по глубине
        vec3 body = mix(shallowCol, deepCol, smoothstep(0.0, 6.0, dep)) * (0.85 + 0.15 * r1.x);
        vec3 col = mix(body, sky, clamp(fres * 1.15 + 0.08, 0.0, 1.0));
        vec3 L = normalize(sunDir);
        vec3 H = normalize(L + V);
        float nh = max(dot(n, H), 0.0);
        col += sunCol * (pow(nh, 420.0) * 3.0 + pow(nh, 60.0) * 0.25) * step(0.0, L.y);
        col *= lightK;
        // пена у берега, разорванная шумом
        float fn = (r2.x - 0.5) * 0.35 + sin(p.x * 0.9 + t * 1.4) * sin(p.y * 0.8 - t * 1.1) * 0.1;
        float foam = (1.0 - smoothstep(0.08, 0.4 + fn, dep)) * smoothstep(0.25, 0.6, r3.x * 0.6 + r1.x * 0.5 + 0.1);
        float ring = smoothstep(0.45, 0.5, fract(dep * 1.3 - t * 0.22)) * (1.0 - smoothstep(0.2, 1.1, dep)) * smoothstep(0.4, 0.7, r2.x);
        col = mix(col, vec3(lightK * 0.92 + 0.05), clamp(max(foam * 0.8, ring * 0.35), 0.0, 1.0));
        float a = mix(0.35, 0.93, smoothstep(0.0, 3.5, dep));
        a = max(a, fres * 0.9);
        a = max(a, foam * 0.85);
        gl_FragColor = vec4(col, a);
        #include <fog_fragment>
      }`,
  });
}

// ---------- Пост-обработка: свечение, цветокоррекция, виньетка ----------
class PostFX {
  constructor(renderer, mobile) {
    const gl2 = renderer.capabilities.isWebGL2;
    const type = gl2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type, samples: gl2 ? (mobile ? 2 : 4) : 0 });
    this.a = new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false });
    this.b = new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    this.mBright = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 1.2 } }, vertexShader: vs, depthTest: false,
      fragmentShader: `uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 vUv;
        vec3 b(vec2 o){ vec3 c = texture2D(t, vUv + o).rgb; float l = max(c.r, max(c.g, c.b)); return c * smoothstep(th, th + 0.3, l); }
        void main(){ vec3 c = b(px * vec2(-1.0, -1.0)) + b(px * vec2(1.0, -1.0)) + b(px * vec2(-1.0, 1.0)) + b(px * vec2(1.0, 1.0)); gl_FragColor = vec4(c * 0.25, 1.0); }` });
    this.mBlur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, dir: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false,
      fragmentShader: `uniform sampler2D t; uniform vec2 dir; varying vec2 vUv;
        void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227;
          c += (texture2D(t, vUv + dir * 1.385).rgb + texture2D(t, vUv - dir * 1.385).rgb) * 0.316;
          c += (texture2D(t, vUv + dir * 3.23).rgb + texture2D(t, vUv - dir * 3.23).rgb) * 0.07;
          gl_FragColor = vec4(c, 1.0); }` });
    this.mComp = new THREE.ShaderMaterial({ uniforms: { tS: { value: null }, tB: { value: null }, bloom: { value: 0.35 }, sat: { value: 1.12 }, warm: { value: 0.0 }, expo: { value: 0.72 } }, vertexShader: vs, depthTest: false,
      fragmentShader: `uniform sampler2D tS; uniform sampler2D tB; uniform float bloom; uniform float sat; uniform float warm; uniform float expo; varying vec2 vUv;
        vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void main(){ vec3 c = texture2D(tS, vUv).rgb; vec3 b = texture2D(tB, vUv).rgb;
          c += b * bloom;
          c = aces(c * expo);
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          c = mix(vec3(l), c, sat);
          c += vec3(0.02, 0.008, -0.012) * warm;
          vec2 d = vUv - 0.5; c *= 1.0 - dot(d, d) * 0.35;
          gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }` });
  }
  setSize(w, h) {
    this.rt.setSize(w, h);
    const bw = Math.max(1, Math.floor(w / 4)), bh = Math.max(1, Math.floor(h / 4));
    this.a.setSize(bw, bh); this.b.setSize(bw, bh);
    this.mBright.uniforms.px.value.set(1 / w, 1 / h);
    this.bw = bw; this.bh = bh;
  }
  pass(R, mat, target) { this.quad.material = mat; R.setRenderTarget(target); R.render(this.scene, this.cam); }
  render(R, scene, camera) {
    R.setRenderTarget(this.rt); R.render(scene, camera);
    this.mBright.uniforms.t.value = this.rt.texture; this.pass(R, this.mBright, this.a);
    for (let i = 0; i < 2; i++) {
      const s = 1 + i * 1.5;
      this.mBlur.uniforms.t.value = this.a.texture; this.mBlur.uniforms.dir.value.set(s / this.bw, 0); this.pass(R, this.mBlur, this.b);
      this.mBlur.uniforms.t.value = this.b.texture; this.mBlur.uniforms.dir.value.set(0, s / this.bh); this.pass(R, this.mBlur, this.a);
    }
    this.mComp.uniforms.tS.value = this.rt.texture; this.mComp.uniforms.tB.value = this.a.texture;
    this.pass(R, this.mComp, null);
  }
}

// ---------- Дым из печных труб (мягкие частицы) ----------
const SMOKE = { N: 160, pts: null, life: null, vel: null, t: 0, next: 0 };
function initSmoke(scene) {
  const N = SMOKE.N, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  g.setAttribute('aLife', new THREE.BufferAttribute(new Float32Array(N).fill(1), 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uScale: { value: 400 }, uCol: { value: new THREE.Color(0.8, 0.8, 0.82) } },
    vertexShader: `attribute float aLife; uniform float uScale; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (0.7 + aLife * 2.6) * uScale / max(-mv.z, 0.5);
        vA = (1.0 - aLife) * smoothstep(0.0, 0.12, aLife) * 0.38 * (1.0 - smoothstep(60.0, 110.0, -mv.z));
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c);
        float a = (1.0 - smoothstep(0.15, 0.5, d)) * vA;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uCol * (0.9 + 0.2 * (0.5 - c.y)), a); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false; pts.renderOrder = 6;
  scene.add(pts);
  SMOKE.pts = pts; SMOKE.vel = new Float32Array(N * 3); SMOKE.i = 0;
}
function updateSmoke(dt, px, pz, day) {
  if (!SMOKE.pts) return;
  const P = SMOKE.pts.geometry.attributes.position, L = SMOKE.pts.geometry.attributes.aLife, V = SMOKE.vel;
  const R = GAME.renderer, h = R.getDrawingBufferSize(new THREE.Vector2()).y;
  SMOKE.pts.material.uniforms.uScale.value = h * 0.5 * GAME.camera.projectionMatrix.elements[5];
  SMOKE.pts.material.uniforms.uCol.value.setRGB(0.25 + 0.6 * day, 0.25 + 0.6 * day, 0.28 + 0.6 * day);
  // ближайшие трубы (раз в секунду), каждая дымит ~2 клуба в секунду
  SMOKE.t -= dt;
  if (SMOKE.t <= 0) {
    SMOKE.t = 1;
    SMOKE.near = (SET.chimneys || []).map(c => [c, (c.x - px) ** 2 + (c.z - pz) ** 2]).filter(e => e[1] < 110 * 110)
      .sort((a, b) => a[1] - b[1]).slice(0, 8).map(e => e[0]);
  }
  const near = SMOKE.near || [];
  if (near.length) {
    SMOKE.next += Math.min(dt, 0.5);
    const step = 0.5 / near.length;
    while (SMOKE.next >= step) {
      SMOKE.next -= step;
      const best = near[SMOKE.rr = ((SMOKE.rr || 0) + 1) % near.length];
      const i = SMOKE.i; SMOKE.i = (i + 1) % SMOKE.N;
      P.setXYZ(i, best.x + (Math.random() - 0.5) * 0.2, best.y, best.z + (Math.random() - 0.5) * 0.2);
      L.setX(i, Math.random() * 0.04);
      V[i * 3] = 0.25 + Math.random() * 0.2; V[i * 3 + 1] = 0.7 + Math.random() * 0.3; V[i * 3 + 2] = 0.1 + (Math.random() - 0.5) * 0.2;
    }
  }
  for (let i = 0; i < SMOKE.N; i++) {
    const l = L.getX(i);
    if (l >= 1) continue;
    L.setX(i, Math.min(1, l + dt / 7));
    P.setXYZ(i, P.getX(i) + V[i * 3] * dt, P.getY(i) + V[i * 3 + 1] * dt * (1 - l * 0.6), P.getZ(i) + V[i * 3 + 2] * dt);
  }
  P.needsUpdate = true; L.needsUpdate = true;
}
