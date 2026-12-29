shader_type spatial;
render_mode unshaded, cull_disabled, blend_add, depth_draw_never, shadows_disabled, fog_disabled;
#include "common.gdshaderinc"
// Огонёк свечи, факела или костра: всегда лицом к игроку, пляшет сам.
varying flat vec4 cd;
void vertex() { cd = INSTANCE_CUSTOM; vec3 root = MODEL_MATRIX[3].xyz, f = g_eye - root; f.y = 0.0; f = normalize(f + vec3(1e-4, 0.0, 0.0)); vec3 r = vec3(f.z, 0.0, -f.x); float s = cd.x, y = VERTEX.y + 0.5; vec3 w = root + r * VERTEX.x * s * mix(0.85, 1.3, clamp(cd.y - 0.5, 0.0, 1.0)) + vec3(0.0, y * s * 1.5 - 0.05 * s, 0.0) + f * 0.02; VERTEX = (inverse(MODEL_MATRIX) * vec4(w, 1.0)).xyz; }
void fragment() {
	vec2 p = vec2(UV.x * 2.0 - 1.0, 1.0 - UV.y); float t = g_time * 1.6 + cd.z * 37.0, big = smoothstep(0.18, 0.7, cd.x); float n = fbm(vec2(p.x * mix(1.2, 2.4, big) + cd.z * 9.0, p.y * mix(1.0, 1.9, big) - t * mix(0.9, 1.7, big))), sway = (vnoise(vec2(t * 1.1, cd.z * 5.0)) - 0.5) * 0.35;
	float x = p.x - sway * p.y * p.y + (n - 0.5) * p.y * mix(0.5, 1.5, big); float w = mix(0.36, 0.62, big) * pow(max(0.0, 1.0 - p.y), mix(0.75, 0.9, big)) * smoothstep(-0.02, 0.16, p.y + 0.08); float k = smoothstep(1.0, 0.0, abs(x) / max(w, 0.001)); k *= mix(1.0, smoothstep(0.02, 0.45, n + 0.55 - p.y * 0.75), big); float core = smoothstep(0.35, 1.0, k) * (1.0 - p.y * 0.8);
	vec3 c = mix(vec3(1.0, 0.20, 0.02), vec3(1.0, 0.62, 0.18), smoothstep(0.1, 0.7, k)); c = mix(c, vec3(1.0, 0.86, 0.55), core); ALBEDO = c * k * mix(5.5, 1.5, g_night) * g_expo; ALPHA = clamp(k, 0.0, 1.0);
}
