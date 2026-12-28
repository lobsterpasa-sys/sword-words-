shader_type spatial;
render_mode cull_disabled, depth_draw_opaque, blend_mix;
#include "common.gdshaderinc"
// Река и море: мелкая рябь, глубина темнеет, у берега видно дно.
uniform vec2 morph;
uniform sampler2D depth_tex : hint_depth_texture, filter_linear_mipmap, repeat_disable;
uniform sampler2D screen_tex : hint_screen_texture, filter_linear_mipmap, repeat_disable;
varying vec3 wp; varying float dep;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; float d = distance(wp.xz, g_eye.xz); dep = -mix(UV.x, UV.y, smoothstep(morph.x, morph.y, d)); VERTEX.y = -0.02; }
void fragment() {
	vec2 p = wp.xz + g_origin; float d = distance(wp, g_eye), k = 1.0 / (1.0 + d * 0.015), t = g_time;
	vec2 n = vec2(0.0); vec2 q = p; float a = 1.0, e = 0.09; for (int i = 0; i < 4; i++) { vec2 v = vec2(float(i) * 0.7 + 0.4, 1.0 - float(i) * 0.6) * t * 0.35; float x = vnoise(q + v), y = vnoise(q + v + vec2(0.35, 0.0)), z = vnoise(q + v + vec2(0.0, 0.35)); n += vec2(x - y, x - z) * a; q = mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8)) * q * 2.1; a *= 0.62; }
	vec3 N = normalize(vec3(n.x * e * 3.0 * k, 1.0, n.y * e * 3.0 * k)); NORMAL = normalize((VIEW_MATRIX * vec4(N, 0.0)).xyz);
	vec2 suv = SCREEN_UV + N.xz * 0.035 * k; float z = texture(depth_tex, suv).r; vec4 v = INV_PROJECTION_MATRIX * vec4(suv * 2.0 - 1.0, z, 1.0); float under = max(0.0, VERTEX.z - v.z / v.w); if (under < 0.02) { suv = SCREEN_UV; z = texture(depth_tex, suv).r; v = INV_PROJECTION_MATRIX * vec4(suv * 2.0 - 1.0, z, 1.0); under = max(0.0, VERTEX.z - v.z / v.w); }
	vec3 bed = textureLod(screen_tex, suv, 0.0).rgb, tr = exp(-under * vec3(0.55, 0.24, 0.2)); float foam = smoothstep(0.35, 0.0, under) * smoothstep(0.45, 0.65, fbm(p * 2.2 + t * 0.15)) * 0.5;
	ALBEDO = mix(vec3(0.012, 0.035, 0.035), vec3(0.6, 0.65, 0.66), foam); EMISSION = bed * tr * (1.0 - foam); ROUGHNESS = 0.06; SPECULAR = 0.5; METALLIC = 0.0;
}
