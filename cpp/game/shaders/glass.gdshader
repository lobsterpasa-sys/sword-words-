shader_type spatial;
render_mode cull_back;
#include "common.gdshaderinc"
// Стёкла в свинцовом переплёте: днём отражают небо, ночью за частью окон горит огонь.
varying flat vec4 mt;
varying vec3 wp;
void vertex() { mt = CUSTOM0 * 255.0; wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 q = UV * 3.0, d = abs(fract(vec2(q.x + q.y, q.x - q.y) * 2.2) - 0.5); float w = fwidth(q.x + q.y) * 2.2;
	float lead = smoothstep(0.42 - w, 0.46 + w, max(d.x, d.y)); vec2 id = floor(vec2(q.x + q.y, q.x - q.y) * 2.2); vec2 r = hash22(id + mt.w) - 0.5;
	vec3 N = normalize(NORMAL + (TANGENT * r.x + BINORMAL * r.y) * 0.05 * (1.0 - lead)); NORMAL = N;
	float lit = step(mt.w / 255.0, 0.62) * g_night;
	ALBEDO = mix(vec3(0.03, 0.035, 0.035), vec3(0.055, 0.05, 0.045), lead); ROUGHNESS = mix(0.12, 0.6, lead); METALLIC = mix(0.0, 0.5, lead); SPECULAR = 0.7;
	EMISSION = vec3(1.0, 0.5, 0.17) * lit * (1.0 - lead) * (0.42 + 0.25 * hash12(id)) * g_expo;
}
