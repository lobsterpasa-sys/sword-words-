shader_type spatial;
render_mode cull_disabled, depth_draw_opaque;
#include "common.gdshaderinc"
// Вода в фонтанах, рвах и корытах; падающие струи.
varying flat vec4 mt; varying vec3 wp;
void vertex() { mt = floor(CUSTOM0 * 255.0 + 0.5); wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	float em = mt.y; vec2 p = em > 7.5 ? UV * vec2(3.0, 1.2) + vec2(0.0, g_time * (em > 8.5 ? 2.4 : 0.8)) : wp.xz * 1.4;
	float a = fbm(p * 2.0 + g_time * 0.22), b = fbm(p * 2.0 + 7.3 - g_time * 0.17); vec3 n = normalize(NORMAL + (TANGENT * (a - 0.5) + BINORMAL * (b - 0.5)) * (em > 8.5 ? 0.9 : 0.16)); NORMAL = n;
	float foam = em > 8.5 ? smoothstep(0.35, 0.75, a) : 0.0; ALBEDO = mix(vec3(0.02, 0.05, 0.05), vec3(0.75, 0.82, 0.86), foam); ROUGHNESS = mix(0.05, 0.5, foam); SPECULAR = 0.5; ALPHA = mix(0.78, 0.6, foam * 0.5);
	if (em > 4.5 && em < 5.5) { vec2 q = wp.xz * 1.7; float ca = pow(1.0 - abs(fbm(q + g_time * 0.13) - fbm(q * 1.3 + 4.0 - g_time * 0.11)) * 2.2, 3.0), d = COLOR.a * COLOR.a; EMISSION = pow(lin(COLOR.rgb), vec3(1.25)) * (0.10 + 0.62 * d) * (0.72 + 0.55 * clamp(ca, 0.0, 1.0)) * g_expo; ALPHA = 0.9; } // лазурная вода светится из глубины
	Amb am = around(wp, vec3(0.0, 1.0, 0.0)); float shut = 1.0 - smoothstep(0.02, 0.55, am.v.w); // под сводом в воде не небо, а тёмные стены
	vec3 dim = ambient(am, vec3(0.0, 1.0, 0.0)); if (shut > 0.0) { RADIANCE = vec4(dim * 0.35, shut); IRRADIANCE = vec4(dim, shut); }
}
