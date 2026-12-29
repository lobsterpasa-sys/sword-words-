shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never, shadows_disabled;
#include "common.gdshaderinc"
// Дождь вокруг игрока: капли идут бесконечной коробкой, под крышей их нет.
uniform float power = 1.0; varying float k; varying vec3 am;
void vertex() {
	vec3 B = vec3(26.0, 16.0, 26.0), v = vec3(g_wind.x * g_wind.z * 3.2, -13.5, g_wind.y * g_wind.z * 3.2); vec3 s = INSTANCE_CUSTOM.xyz * B + v * (0.85 + 0.3 * INSTANCE_CUSTOM.w) * g_time - g_eye - vec3(g_origin.x, 0.0, g_origin.y); vec3 q = fract(s / B) * B - B * 0.5 + vec3(0.0, 2.0, 0.0); vec3 w = g_eye + q; vec3 dir = normalize(v), side = normalize(cross(dir, g_eye - w)); float L = mix(0.45, 0.8, INSTANCE_CUSTOM.w); vec3 p = w + dir * VERTEX.y * L + side * VERTEX.x * 0.011;
	Amb a = around(w, vec3(0.0)); k = step(INSTANCE_CUSTOM.w, power * 1.1) * smoothstep(0.55, 0.9, a.v.y) * smoothstep(0.6, 2.2, length(q)); am = ambient(a, vec3(0.0, 0.7, 0.0)); VERTEX = (inverse(MODEL_MATRIX) * vec4(k > 0.0 ? p : g_eye - vec3(0.0, 50.0, 0.0), 1.0)).xyz;
}
void fragment() { ALBEDO = am * 1.7 + vec3(0.01) * g_expo; ALPHA = k * 0.24 * smoothstep(0.5, 0.0, abs(UV.x - 0.5)) * smoothstep(0.0, 0.3, UV.y) * smoothstep(1.0, 0.7, UV.y); }
