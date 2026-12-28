// Общее для всех поверхностей: цвет, шум, погода.
global uniform vec3 g_eye;
global uniform vec2 g_origin;
global uniform float g_time;
global uniform float g_night;   // 0 — день, 1 — ночь: светятся окна и фонари
global uniform float g_wet;     // мокро после дождя
global uniform float g_snow;    // лежит снег
global uniform vec3 g_wind;     // направление (x, z) и сила

vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return vnoise(p) * 0.5 + vnoise(p * 2.03 + 17.1) * 0.27 + vnoise(p * 4.1 + 5.3) * 0.15 + vnoise(p * 8.3 + 9.7) * 0.08; }
