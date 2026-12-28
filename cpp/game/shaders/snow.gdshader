shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never, shadows_disabled;
#include "common.gdshaderinc"
// Снегопад вокруг игрока.
uniform float power = 1.0; varying float k; varying vec3 am;
void vertex() {
	vec3 B = vec3(24.0, 13.0, 24.0), v = vec3(g_wind.x * g_wind.z * 2.4, -1.25, g_wind.y * g_wind.z * 2.4); vec3 c = INSTANCE_CUSTOM.xyz; float t = g_time; vec3 s = c * B + v * (0.8 + 0.5 * INSTANCE_CUSTOM.w) * t + vec3(sin(t * 0.9 + c.x * 40.0), 0.0, cos(t * 0.8 + c.z * 40.0)) * 0.35 - g_eye - vec3(g_origin.x, 0.0, g_origin.y); vec3 q = fract(s / B) * B - B * 0.5 + vec3(0.0, 1.5, 0.0), w = g_eye + q;
	Amb a = around(w, vec3(0.0)); k = step(INSTANCE_CUSTOM.w, power * 1.2) * smoothstep(0.55, 0.9, a.v.y) * smoothstep(0.5, 1.6, length(q)); am = ambient(a, vec3(0.0, 0.7, 0.0)); float z = mix(0.022, 0.05, INSTANCE_CUSTOM.w); vec3 f = normalize(g_eye - w), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r); VERTEX = (inverse(MODEL_MATRIX) * vec4(k > 0.0 ? w + (r * VERTEX.x + u * VERTEX.y) * z : g_eye - vec3(0.0, 50.0, 0.0), 1.0)).xyz;
}
void fragment() { float d = length(UV - 0.5) * 2.0; ALBEDO = am * 1.5; ALPHA = k * smoothstep(1.0, 0.35, d) * 0.9; }
