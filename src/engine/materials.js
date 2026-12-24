import * as THREE from 'three';

// Единая система освещения и материалов. Все материалы мира делят один набор uniform-ов U,
// поэтому смена времени суток меняет всё сразу одним присваиванием.

export const MAX_LIGHTS = 10;
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
const v4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) });
const f1 = (x = 0) => ({ value: x });

export const U = {
  uTime: f1(), uSunDir: v3(0, 1, 0), uSunCol: v3(2, 2, 2),
  uAmbTop: v3(.5, .6, .8), uAmbSide: v3(.4, .45, .5), uAmbBot: v3(.3, .28, .25), uAmbGlow: v3(),
  uFogCol: v3(.7, .8, .9), uFogSun: v3(1, .9, .7), uFog: v4(.0006, .006, 4000, 6),
  uNight: f1(), uLampOn: f1(), uWinOn: f1(), uWinFrac: f1(1), uDay: f1(1),
  uTex: { value: null }, uNoise: { value: null },
  uCityMap: { value: null }, uCityLight: { value: null }, uCityH: { value: null }, uCityRect: v4(1e7, 1e7, 0.001, 0),
  uSh0: { value: null }, uSh1: { value: null },
  uShM0: { value: new THREE.Matrix4() }, uShM1: { value: new THREE.Matrix4() },
  uShI: v4(1 / 2048, 1 / 1024, 0.05, 0.2), uShOn: f1(0),
  uPL: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4(0, -999, 0, 1)) },
  uPC: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uWind: v4(1, 0.3, 0.5, 0),
  uLeafA: v3(1, 1, 1), uLeafB: v3(1, 1, 1), uAutumn: f1(0), uSnow: f1(0), uWet: f1(0),
  uCam: v3(), uRoom: v3(), uCave: { value: 1 },
  uRock: { value: [new THREE.Vector3(0.225, 0.205, 0.18), new THREE.Vector3(0.34, 0.315, 0.275)] }, // камень скал у столицы: тёмный и светлый
  uGround: { value: Array.from({ length: 5 }, () => new THREE.Vector3()) }, // цвета улиц столицы: земля, булыжник (2), плиты (2)
};

/** Флаги, зависящие от качества графики (попадают в #define). */
export const QUAL = { NMAP: 1, SHTAPS: 5, LIGHTS: 6, CASCADES: 2 };

const registry = [];
/** Мир пересоздаётся: старые материалы больше не нужны. */
export function clearMaterials() { for (const m of registry) m.dispose(); registry.length = 0; }
/** Пересобрать шейдеры после смены качества. */
export function refreshMaterials() {
  for (const m of registry) {
    m.defines.LIGHTS = QUAL.LIGHTS; m.defines.SHTAPS = QUAL.SHTAPS; m.defines.CASCADES = QUAL.CASCADES;
    if (QUAL.NMAP) m.defines.NMAP = 1; else delete m.defines.NMAP;
    m.needsUpdate = true;
  }
}

export const GLSL_COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform float uTime, uNight, uLampOn, uWinOn, uWinFrac, uDay, uSnow, uWet, uShOn, uCave;
uniform vec3 uSunDir, uSunCol, uAmbTop, uAmbSide, uAmbBot, uAmbGlow, uFogCol, uFogSun, uCam, uRoom;
uniform vec4 uFog, uCityRect, uShI, uWind;
uniform sampler2DArray uTex;
uniform sampler2D uNoise, uCityMap, uCityLight, uCityH;
uniform sampler2DShadow uSh0, uSh1;
uniform mat4 uShM0, uShM1;
#ifdef DEPTH
  #define uEye cameraPosition // тень рисуется глазами солнца, а не героя
#else
  #define uEye uCam
#endif
uniform vec4 uPL[${MAX_LIGHTS}];
uniform vec4 uPC[${MAX_LIGHTS}];
uniform vec3 uGround[5], uRock[2];
vec3 toLin(vec3 c){ return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

/** Свет, тени и туман для фрагментных шейдеров. */
export const GLSL_LIGHT = /* glsl */`
/** Нормаль грани по производным; вырожденные случаи не дают NaN. */
/** Нормаль грани; P — относительно камеры, иначе далеко от начала мира не хватает точности. */
vec3 faceN(vec3 P, vec3 alt){ vec3 c = cross(dFdx(P), dFdy(P)); float l = dot(c, c); return l > 1e-20 ? c * inversesqrt(l) : alt; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 shPx = vec3(0.0), shPy = vec3(0.0); // насколько точка сдвигается за один пиксель экрана вправо и вверх
/** Пробы расходятся по площади пикселя: тонкая тень (столб, забор) вдали не рвётся на чёрточки. */
float tapSh(sampler2DShadow m, vec3 c, mat3 M, float tx, float a){
  #if SHTAPS <= 1
    return texture(m, c);
  #else
    vec3 dx = M * shPx, dy = M * shPy; float lim = 14.0 * tx;
    dx *= min(1.0, lim / max(length(dx.xy), 1e-7)); dy *= min(1.0, lim / max(length(dy.xy), 1e-7));
    #if SHTAPS == 2
      vec3 o = dy * 0.3 + dx * 0.12; return (texture(m, c + o) + texture(m, c - o)) * 0.5;
    #else
      float s = 0.0, n = a * 0.159155;
      for (int i = 0; i < SHTAPS; i++) {
        float q = (float(i) + 0.5) / float(SHTAPS), r = sqrt(q) * 1.75 * tx, th = float(i) * 2.399963 + a;
        s += texture(m, c + vec3(vec2(cos(th), sin(th)) * r, 0.0) + dy * (fract(q + n) - 0.5) * 0.95 + dx * (fract(q * 2.618 + n * 1.7) - 0.5) * 0.95);
      }
      return s / float(SHTAPS);
    #endif
  #endif
}
vec3 shN = vec3(0.0); // настоящая нормаль грани, если освещение считается по сглаженной или рельефной
/** Отступ от поверхности тем больше, чем сильнее солнце скользит вдоль грани: иначе грань затеняет сама себя полосками. */
float shOff(vec3 N){ float c = clamp(dot(N, uSunDir), 0.0, 1.0); return 0.65 + (SHTAPS > 2 ? 2.35 : 1.3) * sqrt(1.0 - c * c); }
float shadowAt(vec3 P, vec3 N){
  if (uShOn < 0.5) return 1.0;
  if (dot(shN, shN) > 0.5) N = shN;
  float so = shOff(N);
  float a = ign(gl_FragCoord.xy) * 6.2831853;
  vec3 c = (uShM0 * vec4(P + N * (uShI.z * so + 0.01), 1.0)).xyz;
  vec2 e = abs(c.xy - 0.5) * 2.0; float m = max(e.x, e.y);
  float far = 1.0;
  #if CASCADES > 1
    if (m > 0.86) {
      vec3 f = (uShM1 * vec4(P + N * (uShI.w * so + 0.02), 1.0)).xyz;
      vec2 g = abs(f.xy - 0.5) * 2.0; float k = max(g.x, g.y);
      if (k < 1.0 && f.z < 1.0) far = mix(tapSh(uSh1, f, mat3(uShM1), uShI.y, a), 1.0, smoothstep(0.88, 1.0, k));
    }
  #endif
  if (m > 1.0 || c.z > 1.0) return far;
  return mix(tapSh(uSh0, c, mat3(uShM0), uShI.x, a), far, smoothstep(0.86, 1.0, m));
}
/** Туман и воздушная перспектива: у земли гуще, к солнцу теплее. */
vec3 fogged(vec3 c, vec3 P){
  vec3 d = P - uCam; float L = max(length(d), 0.001); vec3 r = d / L;
  float ky = uFog.y * d.y;
  float t = uFog.x * exp(-uFog.y * max(uCam.y, 0.0)) * L * (abs(ky) > 0.001 ? (1.0 - exp(-ky)) / ky : 1.0);
  float f = 1.0 - exp(-t);
  f = max(f, smoothstep(uFog.z * 0.7, uFog.z, L));
  vec3 fc = mix(uFogCol, uFogSun, pow(max(dot(r, uSunDir), 0.0), uFog.w));
  return mix(c, fc, f);
}
/** Ночной свет города, запечённый в карту: фонари (R), окна (G), огни (B). */
vec3 cityLight(vec3 P, vec3 N, out float gy){
  vec2 uv = (P.xz - uCityRect.xy) * uCityRect.z; gy = -1000.0;
  if (min(uv.x, uv.y) < 0.002 || max(uv.x, uv.y) > 0.998) return vec3(0.0);
  gy = texture(uCityH, uv).r;
  if (uLampOn < 0.003 && uWinOn < 0.003) return vec3(0.0);
  vec3 l = texture(uCityLight, uv + N.xz * 0.75 * uCityRect.z).rgb; l *= l;
  float fl = 0.93 + 0.07 * sin(uTime * 9.0 + P.x * 0.7) * sin(uTime * 7.3 + P.z * 0.6);
  float h = max(P.y - gy, 0.0);
  float fall = exp(-max(h - 2.6, 0.0) * 0.55);
  return (vec3(1.0, 0.60, 0.26) * l.r * 2.5 * uLampOn * fl + vec3(1.0, 0.68, 0.34) * l.g * 1.35 * uWinOn + vec3(1.0, 0.45, 0.15) * l.b * 2.8 * uLampOn * fl) * fall;
}
struct Surf { vec3 alb; vec3 N; float ao; float gloss; float inside; float trans; vec3 emit; };
vec3 shade(Surf s, vec3 P){
  shPx = dFdx(P); shPy = dFdy(P);
  vec3 V = normalize(uCam - P);
  float ndl = dot(s.N, uSunDir);
  float sh = 0.0;
  vec3 dir = vec3(0.0);
  float dif = max(ndl, 0.0);
  if (s.trans > 0.0) dif = max(mix(ndl, ndl * 0.5 + 0.5, 0.55), 0.0);
  if (dif > 0.0 || s.trans > 0.0) {
    sh = shadowAt(P, s.N); if (s.inside > 0.5) sh *= smoothstep(0.2, 0.9, uCave); /* в пещеру солнце не просачивается */
    dir = uSunCol * dif * sh;
    if (s.trans > 0.0) dir += uSunCol * vec3(1.0, 1.05, 0.55) * s.trans * sh * pow(max(dot(-V, uSunDir), 0.0), 4.0);
  }
  float gy; vec3 city = cityLight(P, s.N, gy);
  float ao = s.ao;
  float up = s.N.y;
  vec3 amb = up > 0.0 ? mix(uAmbSide, uAmbTop, up) : mix(uAmbSide, uAmbBot, -up);
  amb += uAmbGlow * max(dot(s.N, normalize(vec3(uSunDir.x, 0.12, uSunDir.z))), 0.0);
  if (s.inside > 0.5) {
    // внутри дома рассеянный свет слабый и чуть тёплый; солнце проходит только сквозь проёмы
    vec3 a = uAmbSide * 0.5 + uAmbTop * 0.22 + uAmbBot * 0.4; a = mix(vec3(dot(a, vec3(0.3, 0.5, 0.2))), a, 0.35);
    amb = a * vec3(0.47, 0.43, 0.375) * (0.94 + 0.1 * up) * uCave + vec3(0.018, 0.014, 0.011) + uRoom * (0.9 + 0.28 * up);
    city = vec3(0.0);
  } else if (gy > -999.0) {
    ao *= mix(0.62, 1.0, smoothstep(-0.05, 1.5, P.y - gy + max(up, 0.0) * 1.6));
  }
  vec3 L = dir + amb * ao;
  vec3 spec = vec3(0.0);
  if (s.gloss > 0.01) {
    vec3 H = normalize(V + uSunDir);
    spec += uSunCol * sh * pow(max(dot(s.N, H), 0.0), mix(12.0, 90.0, s.gloss)) * s.gloss * 0.5 * step(0.0, ndl);
    spec += amb * s.gloss * 0.6 * pow(1.0 - max(dot(s.N, V), 0.0), 4.0);
  }
  vec3 near = city * (0.45 + 0.55 * ao);
  for (int i = 0; i < LIGHTS; i++) {
    vec4 q = uPL[i]; vec3 d = q.xyz - P; float d2 = dot(d, d);
    if (d2 < q.w * q.w) {
      vec4 c = uPC[i];
      if (c.w > 0.5 && (c.w > 1.5) == (s.inside > 0.5)) continue; // 1 — только внутри, 2 — только снаружи
      float a = 1.0 - d2 / (q.w * q.w); a *= a; a /= 1.0 + d2 * (c.w < -0.5 ? 0.05 : 0.16); // -1 — ручной фонарь: светит дальше
      vec3 l = d * inversesqrt(d2 + 1e-4);
      float nl = max(dot(s.N, l) * 0.82 + 0.18, 0.0);
      near += c.rgb * a * nl * (0.4 + 0.6 * ao);
      if (s.gloss > 0.01) spec += c.rgb * a * s.gloss * 0.5 * pow(max(dot(s.N, normalize(l + V)), 0.0), 24.0);
    }
  }
  // вплотную к огню глаз привыкает: яркость растёт всё медленнее, стена и одежда не выгорают добела
  float m = max(near.r, max(near.g, near.b)); if (m > 0.8) near *= (0.8 + (m - 0.8) / (1.0 + (m - 0.8) * 1.05)) / m;
  L += near;
  return s.alb * L + spec + s.emit;
}
/** Возмущение нормали рельефом из массива текстур (без касательных в вершинах). P — точка относительно камеры: вблизи мировым координатам не хватает точности. */
vec3 bump(vec3 N, vec3 P, vec2 uv, vec2 n, float k){
  vec3 p1 = dFdx(P), p2 = dFdy(P); vec2 u1 = dFdx(uv), u2 = dFdy(uv);
  vec3 a = cross(p2, N), b = cross(N, p1);
  vec3 T = a * u1.x + b * u2.x, B = a * u1.y + b * u2.y;
  float q = max(dot(T, T), dot(B, B));
  if (q < 1e-26) return N;
  q = inversesqrt(q);
  return normalize(N + (T * n.x + B * n.y) * q * k);
}
`;

const U_KEYS = Object.keys(U);
function allU(extra) {
  const o = {};
  for (const k of U_KEYS) o[k] = U[k];
  return Object.assign(o, extra);
}

/** Собирает материал мира. Фрагментный код должен записать цвет в `outColor`. */
export function worldMaterial({ name, vert, frag, uniforms = {}, defines = {}, ...params }) {
  const m = new THREE.ShaderMaterial({
    name, glslVersion: THREE.GLSL3,
    uniforms: allU(uniforms),
    defines: { LIGHTS: QUAL.LIGHTS, SHTAPS: QUAL.SHTAPS, CASCADES: QUAL.CASCADES, ...(QUAL.NMAP ? { NMAP: 1 } : {}), ...defines },
    vertexShader: GLSL_COMMON + vert,
    fragmentShader: GLSL_COMMON + 'layout(location = 0) out vec4 outColor;\n' + GLSL_LIGHT + frag,
    ...params,
  });
  registry.push(m);
  return m;
}
/** Материал глубины для теней (когда вершины двигаются в шейдере). */
export function depthMaterial({ vert, frag = 'void main(){ outColor = vec4(1.0); }', uniforms = {}, defines = {}, ...params }) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: allU(uniforms), defines: { DEPTH: 1, ...defines },
    vertexShader: GLSL_COMMON + vert, fragmentShader: GLSL_COMMON + 'layout(location = 0) out vec4 outColor;\n' + frag, ...params,
  });
}

// ---------- камень, дерево, штукатурка: вся неподвижная архитектура ----------
const SOLID_VERT = /* glsl */`
in vec4 aCol; in vec4 aMat; in vec2 aUv; in vec4 aN;
out vec3 vWP; out vec3 vRP; out vec3 vN; out vec4 vCol; out vec2 vUv; flat out vec4 vMat; flat out float vDry;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0), mv = modelViewMatrix * vec4(position, 1.0); // вид считается от камеры: в тысячах метров от начала карты иначе не хватает точности глубины
  float b = aN.w * 127.0; vDry = step(110.0, b); if (b > 0.5 && b < 110.0) { float d = uSnow * (b - 1.0) * 0.01; wp.y -= d; mv.xyz -= viewMatrix[1].xyz * d; } // летняя зелень зимой прячется под снег
  vWP = wp.xyz; vRP = mv.xyz * mat3(viewMatrix); vN = mat3(modelMatrix) * aN.xyz; vCol = aCol; vMat = aMat; vUv = aUv;
  gl_Position = projectionMatrix * mv;
  #ifdef HAND
    gl_Position.z = (gl_Position.z / gl_Position.w * 0.05 - 0.95) * gl_Position.w; // рука и вещь в ней не уходят в стены
  #endif
}`;
const SOLID_FRAG = /* glsl */`
in vec3 vWP; in vec3 vRP; in vec3 vN; in vec4 vCol; in vec2 vUv; flat in vec4 vMat; flat in float vDry;
void main(){
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 Ng = N; shN = faceN(vRP, Ng); if (dot(shN, Ng) < 0.0) shN = -shN; float layer = floor(vMat.x + 0.5), em = floor(vMat.y + 0.5);
  vec4 t = texture(uTex, vec3(vUv, layer));
  vec3 alb = toLin(vCol.rgb) * (t.b * 2.0);
  Surf s; s.gloss = vMat.z / 255.0; s.trans = 0.0; s.emit = vec3(0.0); s.inside = INSIDE;
  s.ao = vCol.a * mix(0.72, 1.0, t.a);
  #ifdef NMAP
    vec2 n = t.rg * 2.0 - 1.0;
    N = bump(N, vRP, vUv, n, 1.0);
    float gz = dot(Ng, uSunDir); if (gz < 0.0) N = normalize(N - uSunDir * max(dot(N, uSunDir), 0.0)); // грань отвёрнута от солнца — рельеф её не освещает
    else N = normalize(mix(Ng, N, 0.4 + 0.6 * smoothstep(0.02, 0.36, gz))); // при скользящем свете рельеф мягче, иначе видны строки текстуры
  #endif
  if (em > 0.5) {
    float r = vMat.w / 255.0;
    if (em < 1.5) { // окно: гаснет, когда хозяева ложатся спать
      float on = step(r, uWinFrac) * uWinOn;
      s.emit = vec3(1.0, 0.55, 0.2) * on * (1.1 + 0.5 * r) * (0.75 + 0.25 * t.b * 2.0);
    } else if (em < 2.5) { // стекло фонаря
      s.emit = vec3(1.0, 0.62, 0.26) * 3.4 * uLampOn + alb * 0.25;
    } else if (em < 3.5) { // угли и огонь
      float f = 0.8 + 0.2 * sin(uTime * 6.0 + vWP.x * 9.0) * sin(uTime * 4.3 + vWP.z * 8.0);
      s.emit = alb * 5.0 * f;
    } else if (em < 4.5) { // витраж: днём светится внутрь, ночью наружу
      s.emit = alb * (s.inside > 0.5 ? 2.2 * uDay + 0.03 : 0.12 * uDay + 1.3 * uLampOn);
    } else if (em < 5.5) { // свеча
      s.emit = alb * 4.0;
    } else if (em > 6.5) { // светляки: ночью горят, днём дремлют
      s.emit = alb * (0.4 + 3.6 * uLampOn) * (0.86 + 0.14 * sin(uTime * 1.9 + vWP.x * 7.0 + vWP.z * 5.0));
    } else { // дневной свет за окном (вид изнутри)
      s.emit = mix(uFogCol, uAmbTop, 0.4) * 1.1;
    }
  }
  s.alb = alb; s.N = N;
  #ifndef INDOOR
    // снег на крышах и сырость
    float bare = step(vDry, 0.5), sn = bare * uSnow * smoothstep(0.03, 0.25, Ng.y) * smoothstep(0.35, 0.7, mix(Ng.y, N.y, 0.45) + (texture(uNoise, vWP.xz * 0.05).g - 0.5) * 0.6);
    s.alb = mix(s.alb, vec3(0.7, 0.745, 0.83), sn);
    float wet = bare * uWet; s.alb *= 1.0 - 0.28 * wet; s.gloss = max(s.gloss, 0.35 * wet * max(N.y, 0.0));
  #endif
  outColor = vec4(fogged(shade(s, vWP), vWP), 1.0);
}`;
export function solidMaterial(inside, hand) {
  return worldMaterial({
    name: (inside ? 'interior' : 'solid') + (hand ? 'Hand' : ''), vert: SOLID_VERT, frag: SOLID_FRAG,
    defines: { ...(inside ? { INSIDE: '1.0', INDOOR: 1 } : { INSIDE: '0.0' }), ...(hand ? { HAND: 1 } : {}) }, shadowSide: THREE.DoubleSide,
  });
}

// ---------- стекло окон ----------
export function glassMaterial() {
  return worldMaterial({
    name: 'glass', transparent: true, depthWrite: true, side: THREE.DoubleSide, // изнутри тоже видно переплёт
    vert: SOLID_VERT,
    frag: /* glsl */`
in vec3 vWP; in vec3 vN; in vec4 vCol; in vec2 vUv; flat in vec4 vMat;
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(uCam - vWP); float dist = length(uCam - vWP);
  bool back = dot(N, V) < 0.0; if (back) N = -N;
  float r = vMat.w / 255.0;
  // свинцовый переплёт ромбами
  vec2 g = vUv * 5.5; vec2 q = abs(fract(vec2(g.x + g.y, g.x - g.y)) - 0.5);
  float w = fwidth(g.x) * 1.2, lead = 1.0 - smoothstep(0.035, 0.05 + w, min(q.x, q.y));
  lead *= 1.0 - smoothstep(0.35, 0.9, w * 4.0);
  vec2 cell = floor(vec2(g.x + g.y, g.x - g.y));
  float tilt = hash12(cell + floor(vWP.xz)) - 0.5;
  vec3 R = reflect(-V, normalize(N + vec3(tilt * 0.12, (hash12(cell + 7.0) - 0.5) * 0.1, tilt * 0.1)));
  vec3 sky = mix(uFogCol, uAmbTop * 1.35, smoothstep(0.0, 0.55, R.y));
  sky = mix(sky, uAmbBot * 0.7, smoothstep(0.05, -0.25, R.y));
  sky += uFogSun * pow(max(dot(R, uSunDir), 0.0), 60.0) * 1.5 * (1.0 - uNight);
  float fres = 0.1 + 0.75 * pow(1.0 - max(dot(N, V), 0.0), 3.0);
  float on = step(r, uWinFrac) * uWinOn;
  vec3 dark = vec3(0.028, 0.034, 0.044) + sky * 0.08;
  vec3 warm = vec3(1.0, 0.54, 0.19) * (1.15 + 0.55 * r) * (0.75 + 0.5 * hash12(cell + r * 99.0));
  vec3 c = mix(dark, warm, on);
  // вблизи стекло прозрачное: видно комнату
  float a = mix(0.34, 1.0, smoothstep(13.0, 24.0, dist));
  if (back) { c = sky * 0.35; a = 0.12; }
  a = mix(a, 1.0, fres * 0.7);
  c = mix(c, sky, fres * (back ? 0.4 : 1.0));
  c = mix(c, vec3(0.03, 0.03, 0.035) + uAmbSide * 0.03, lead); a = mix(a, 1.0, lead);
  outColor = vec4(fogged(c, vWP), a);
}` });
}

// ---------- ткань: флаги, навесы, бельё ----------
const CLOTH_V = /* glsl */`
in vec4 aCol; in vec4 aMat; in vec2 aUv; in vec3 aN;
out vec3 vWP; out vec3 vRP; out vec4 vCol; out vec2 vUv; flat out vec4 vMat;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float k = aMat.y / 255.0; // насколько вершина свободна
  float ph = uTime * (2.2 + uWind.z * 2.4) + wp.x * 0.9 + wp.z * 1.1 + aMat.w * 0.09;
  float g = 0.5 + 0.5 * sin(uTime * 0.7 + aMat.w);
  vec2 w = normalize(uWind.xy + 0.001);
  wp.xz += w * k * (sin(ph - k * 5.0) * 0.16 + (0.1 + 0.28 * g) * uWind.z) * aMat.z / 64.0;
  wp.xz += vec2(-w.y, w.x) * k * cos(ph * 1.27 - k * 6.0) * 0.12 * aMat.z / 64.0;
  wp.y += k * sin(ph * 0.9) * 0.03;
  vWP = wp.xyz; vRP = wp.xyz - uCam; vCol = aCol; vMat = aMat; vUv = aUv;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (wp.xyz - uEye), 1.0);
}`;
export function clothMaterial() {
  return worldMaterial({
    name: 'cloth', side: THREE.DoubleSide, vert: CLOTH_V,
    frag: /* glsl */`
in vec3 vWP; in vec3 vRP; in vec4 vCol; in vec2 vUv; flat in vec4 vMat;
void main(){
  vec3 N = faceN(vRP, vec3(0.0, 1.0, 0.0));
  vec4 t = texture(uTex, vec3(vUv, 12.0));
  Surf s; s.alb = toLin(vCol.rgb) * (0.35 + t.b * 1.3); s.N = N; s.ao = vCol.a; s.gloss = 0.0; s.inside = 0.0; s.trans = 0.35; s.emit = vec3(0.0);
  outColor = vec4(fogged(shade(s, vWP), vWP), 1.0);
}` });
}
export const clothDepth = () => depthMaterial({ vert: CLOTH_V, side: THREE.DoubleSide });

// ---------- вода в фонтанах, прудах и колодцах ----------
export function poolMaterial() {
  return worldMaterial({
    name: 'pool', transparent: true, depthWrite: false, side: THREE.DoubleSide, vert: SOLID_VERT,
    frag: /* glsl */`
in vec3 vWP; in vec3 vN; in vec4 vCol; in vec2 vUv; flat in vec4 vMat;
void main(){
  vec3 V = normalize(uCam - vWP); float gy; vec3 city = cityLight(vWP, vec3(0.0, 1.0, 0.0), gy);
  if (vMat.y < 8.5) { // гладь; em 8 — поток, который бежит вдоль uv.y
    bool run = vMat.y > 7.5; vec2 p = vWP.xz; vec2 a = texture(uNoise, run ? vec2(vUv.x * 0.24, vUv.y * 0.1 - uTime * 0.2) : p * 0.11 + vec2(uTime * 0.021, uTime * 0.013)).rg - 0.5, b = texture(uNoise, run ? vec2(vUv.x * 0.55 + 0.4, vUv.y * 0.21 - uTime * 0.36) : p * 0.29 - vec2(uTime * 0.03, -uTime * 0.017)).rg - 0.5;
    float k = 0.12 + vMat.z / 255.0, foam = run ? smoothstep(0.13, 0.3, a.y * 0.55 + b.x * 0.75) * vMat.z / 90.0 : 0.0; vec3 N = normalize(vec3((a.x + b.x) * k, 1.0, (a.y + b.y) * k)), R = reflect(-V, N);
    vec3 sky = mix(uFogCol, uAmbTop * 1.35, smoothstep(0.0, 0.55, R.y));
    float sh = shadowAt(vWP, vec3(0.0, 1.0, 0.0)), fr = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
    vec3 c = toLin(vCol.rgb) * (uAmbTop * 0.7 + uSunCol * 0.35 * sh * max(uSunDir.y, 0.0) + city * 0.6);
    c = mix(c, sky, fr * 0.85) + uSunCol * pow(max(dot(R, uSunDir), 0.0), 180.0) * 1.6 * sh + city * 0.12; c = mix(c, vec3(0.8, 0.87, 0.9) * (uAmbTop * 0.6 + uSunCol * 0.32 * sh + city * 0.6), min(foam, 0.8));
    outColor = vec4(fogged(c, vWP), mix(vCol.a, 1.0, max(fr, min(foam, 0.8))));
  } else { // струи
    float n = texture(uNoise, vec2(vUv.x * 1.3 + vMat.w * 0.01, vUv.y * 0.55 - uTime * 1.5)).g, m = texture(uNoise, vec2(vUv.x * 3.1, vUv.y * 1.3 - uTime * 2.3)).r;
    float w = smoothstep(0.32, 0.72, n * 0.6 + m * 0.5); vec3 c = vec3(0.72, 0.84, 0.9) * (uAmbTop * 0.55 + uSunCol * 0.3 * shadowAt(vWP, vec3(0.0, 1.0, 0.0)) + city * 0.8);
    outColor = vec4(fogged(c * (0.75 + 0.6 * w), vWP), vCol.a * (0.3 + 0.6 * w));
  }
}` });
}

// ---------- пламя ----------
export function flameMaterial() {
  return worldMaterial({
    name: 'flame', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vert: /* glsl */`
in vec4 aPos; // xyz и размер
in vec4 aInf; // сдвиг фазы, вид (0 — ночной огонь, 1 — всегда), ширина, запас
out vec2 vU; out float vP; out float vOn;
void main(){
  vec3 c = aPos.xyz; float s = aPos.w;
  vec3 toC = uCam - c; toC.y = 0.0; toC = normalize(toC + vec3(1e-4));
  vec3 rt = vec3(toC.z, 0.0, -toC.x);
  float fl = 0.9 + 0.14 * sin(uTime * 13.0 + aInf.x) + 0.08 * sin(uTime * 23.0 + aInf.x * 2.0);
  float lean = position.y * position.y * (0.1 * sin(uTime * 5.0 + aInf.x) + 0.12 * uWind.z * (1.0 - aInf.y));
  vec3 p = c + rt * (position.x * s * aInf.z + lean * s) + vec3(0.0, position.y * s * 1.7 * fl, 0.0);
  vU = position.xy; vP = aInf.x; vOn = mix(uLampOn, 1.0, aInf.y);
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (p - uEye), 1.0);
}`,
    frag: /* glsl */`
in vec2 vU; in float vP; in float vOn;
void main(){
  if (vOn < 0.02) discard;
  float y = vU.y, x = vU.x * 2.0;
  float n = texture(uNoise, vec2(vU.x * 0.35 + vP, y * 0.3 - uTime * 0.85)).g;
  float w = (1.0 - y) * sqrt(max(y, 0.0) + 0.04) * 1.9;
  float d = w - abs(x + (n - 0.5) * 0.9 * y) - 0.1;
  float a = smoothstep(0.0, 0.28, d) * smoothstep(1.0, 0.55, y + n * 0.35);
  vec3 c = mix(vec3(1.0, 0.24, 0.04), vec3(1.0, 0.85, 0.42), smoothstep(0.05, 0.6, d * (1.25 - y)));
  outColor = vec4(c * a * 3.2 * vOn, 1.0);
}` });
}
