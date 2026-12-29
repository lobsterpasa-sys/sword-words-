// Общее для всех поверхностей: цвет, шум, погода.
#ifdef HAND
#define NEAR_BY Z_CLIP_SCALE = 0.85;
#else
#define NEAR_BY
#endif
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

// ---------- рассеянный свет: сколько неба видно отсюда и достают ли фонари ----------
global uniform sampler3D g_vis : filter_linear, repeat_disable;
global uniform sampler3D g_lamp : filter_linear, repeat_disable;
global uniform vec4 g_vbox;  // угол сетки в сцене; сила
global uniform vec4 g_vsize; // 1/размер; клетка
global uniform vec3 g_sky0; global uniform vec3 g_sky1; global uniform vec3 g_sky2; // свет неба: в среднем, к зениту, к солнцу
global uniform vec4 g_sunh;  // куда солнце (x, z), его высота, сила
global uniform vec3 g_bounce; // отсвет земли и стен
global uniform vec4 g_lampc; // цвет здешних огней и насколько они сейчас светят (в пещерах — и днём)
struct Amb { vec4 v; vec4 l; };
Amb around(vec3 wp, vec3 ng) {
	Amb o; o.v = vec4(0.5, 1.0, 0.5, 1.0); o.l = vec4(0.5, 0.8, 0.5, 0.0);
	if (g_vbox.w > 0.001) {
		vec3 q = (wp + ng * g_vsize.w * 0.72 - g_vbox.xyz) * g_vsize.xyz; vec2 e = min(q.xz, 1.0 - q.xz); float k = g_vbox.w * smoothstep(0.0, 0.03, min(e.x, e.y)) * smoothstep(1.02, 0.94, q.y);
		if (k > 0.0) { vec3 c = vec3(q.x, q.z, clamp(q.y, 0.0, 1.0)); vec4 s = textureLod(g_vis, c, 0.0); float w = s.a * s.a; o.v = mix(o.v, vec4(0.5 + (s.rgb * 2.0 - 1.0) * w, w), k); float lit = mix(1.0, g_lampc.w, smoothstep(0.10, 0.34, w)); if (lit > 0.01) { o.l = textureLod(g_lamp, c, 0.0); o.l.a *= k * sqrt(lit); } } /* в тёмной избе огонь горит и днём, на улице — только ночью */
	}
	return o;
}
vec3 ambient(Amb a, vec3 n) {
	vec3 b = a.v.xyz - 0.5; float ex = clamp(a.v.w * 0.5 + dot(b, n), 0.0, 1.0); vec3 d = normalize(n * 0.6 + b * 1.4 + vec3(0.0, 1e-3, 0.0));
	vec3 sky = max(g_sky0 + g_sky1 * max(d.y, 0.0) + g_sky2 * dot(d.xz, g_sunh.xy), vec3(0.0)); sky = mix(sky, vec3(dot(sky, vec3(0.26, 0.60, 0.14))) * vec3(1.10, 1.0, 0.86), 0.88 * smoothstep(0.62, 0.14, a.v.w)); /* под крышу синева неба не доходит: свет уже отразился от стен и земли */
	vec3 c = sky * ex + g_bounce * (1.0 - ex) * a.v.w * (1.0 - 0.35 * dot(n.xz, g_sunh.xy) * step(0.0, g_sunh.z));
	if (a.l.a > 0.002) { vec3 w = a.l.xyz * 2.0 - 1.0; c += g_lampc.rgb * a.l.a * a.l.a * 1.6 * max(0.0, 0.22 + 0.9 * dot(w, n)); }
	return c;
}
// сколько неба над головой: сюда падают дождь и снег
float open_up(Amb a) { return clamp(a.v.w * 0.5 + a.v.y - 0.5, 0.0, 1.0); }
