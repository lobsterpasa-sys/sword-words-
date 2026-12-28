shader_type spatial;
render_mode cull_disabled, blend_mix, depth_draw_never, shadows_disabled, unshaded;
#include "common.gdshaderinc"
// Дым из трубы: клубы всплывают, растут и тают, ветер сносит их в сторону.
varying flat vec4 cd; varying float life; varying vec3 am;
void vertex() {
	cd = INSTANCE_CUSTOM; float T = mix(9.0, 6.0, clamp(cd.y, 0.0, 1.0)); life = fract(cd.x + g_time / T + cd.w); float id = floor(cd.x + g_time / T + cd.w) + cd.x * 57.0; vec2 h = hash22(vec2(id, cd.w * 91.0)) - 0.5; vec3 root = MODEL_MATRIX[3].xyz; float s = mix(0.35, 2.7, pow(life, 0.75)); vec3 c = root + vec3(0.0, life * T * 0.62 * mix(1.0, 0.6, g_wind.z), 0.0) + vec3(g_wind.x, 0.0, g_wind.y) * pow(life, 1.35) * T * g_wind.z * 1.7 + vec3(h.x, 0.0, h.y) * life * 1.6;
	vec3 f = normalize(g_eye - c), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r); float a = (cd.w + id) * 6.0 + life * 1.2; vec2 q = mat2(vec2(cos(a), sin(a)), vec2(-sin(a), cos(a))) * VERTEX.xy * s; VERTEX = (inverse(MODEL_MATRIX) * vec4(c + r * q.x + u * q.y, 1.0)).xyz; Amb o; o.v = vec4(0.5, 1.0, 0.5, 1.0); o.l = vec4(0.0); am = ambient(o, vec3(0.0, 0.6, 0.0)); am += g_bounce * 1.4;
}
void fragment() { vec2 p = UV * 2.0 - 1.0; float d = length(p), n = fbm(UV * 2.6 + cd.x * 17.0 + vec2(0.0, g_time * 0.05)); float a = smoothstep(1.0, 0.15, d + (n - 0.5) * 0.9) * smoothstep(0.0, 0.08, life) * pow(1.0 - life, 1.4) * 0.42 * clamp(cd.y, 0.3, 1.2); ALBEDO = am * mix(0.62, 0.30, cd.z) * (0.8 + 0.4 * n); ALPHA = a; }
