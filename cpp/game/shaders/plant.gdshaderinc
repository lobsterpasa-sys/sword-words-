#include "common.gdshaderinc"
// Общее для растений: ветер, плавная смена подробности, времена года.
global uniform vec4 g_season; // осень, голые ветки, цветение, —
// что видно на этом расстоянии: 1 — всё; <1 — часть точек
vec2 seen(float d, vec4 b) { return vec2(clamp((d - b.x) / max(b.y - b.x, 1e-3), 0.0, 1.0), clamp((b.w - d) / max(b.w - b.z, 1e-3), 0.0, 1.0)); }
bool lost(vec2 v, vec2 frag) { if (v.x >= 1.0 && v.y >= 1.0) return false; float n = fract(52.9829189 * fract(dot(floor(frag), vec2(0.06711056, 0.00583715)))); return n >= v.y || n < 1.0 - v.x; }
vec3 blow(vec3 w, vec3 root, float H, float flex, float ph, float leaf) {
	float t = g_time, s = g_wind.z, q = fract(sin(dot(root.xz + g_origin * 0.01, vec2(12.9898, 78.233))) * 43758.5453); vec2 dir = g_wind.xy; vec2 pp = root.xz + g_origin;
	float gust = 0.55 + 0.45 * sin(t * 0.55 - dot(pp, dir) * 0.045) + 0.25 * sin(t * 1.3 - dot(pp, dir) * 0.11 + 2.0); float h = clamp((w.y - root.y) / max(H, 0.5), 0.0, 1.2);
	vec2 o = dir * s * gust * h * h * H * 0.022 * (1.0 + 0.5 * sin(t * 1.15 + q * 6.28)); float a = ph * 6.28 + q * 9.0; o += dir * s * flex * 0.11 * sin(t * 1.9 + a) * (0.5 + gust); float up = s * flex * 0.09 * sin(t * 2.3 + a * 1.7) * (0.4 + gust);
	vec3 r = w + vec3(o.x, up - dot(o, o) * 0.25 / max(H, 1.0), o.y); r += leaf * s * (0.5 + gust) * 0.016 * vec3(sin(t * 7.3 + a * 5.0 + w.x * 3.0), sin(t * 6.1 + a * 3.0 + w.z * 3.0), cos(t * 8.2 + a * 4.0)); return r;
}
