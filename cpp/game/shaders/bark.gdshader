shader_type spatial;
#if CURRENT_RENDERER == RENDERER_MOBILE
render_mode cull_back, diffuse_lambert, specular_schlick_ggx, skip_vertex_transform; // телефон: с «burley» первые кадры остаются без солнца
#else
render_mode cull_back, diffuse_burley, specular_schlick_ggx, skip_vertex_transform;
#endif
#include "plant.gdshaderinc"
// Стволы и ветви: сканы коры, мох у корней, рыжий верх у сосен.
uniform sampler2DArray tex_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2DArray tex_b : hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
instance uniform vec4 band = vec4(-2.0, -1.0, 1e8, 1e9);
varying flat vec2 vis; varying flat float lay; varying vec3 wp; varying vec3 wn; varying vec3 am; varying vec2 opn;
const vec3 TINT[15] = { vec3(0.92, 0.90, 0.86), vec3(1.0), vec3(1.05, 1.0, 0.95), vec3(0.95), vec3(0.95, 0.96, 0.94), vec3(0.9), vec3(0.42, 0.40, 0.38), vec3(0.78, 0.74, 0.68), vec3(1.0), vec3(0.92, 0.95, 1.0), vec3(1.0), vec3(1.0), vec3(1.0), vec3(1.0), vec3(1.0) };
void vertex() { vec3 root = MODEL_MATRIX[3].xyz; vis = seen(distance(root, g_eye) / max(INSTANCE_CUSTOM.z, 0.05), band); lay = UV2.x; vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; w = blow(w, root, 16.0 * INSTANCE_CUSTOM.z, COLOR.b, COLOR.g, 0.0); if (vis.x <= 0.0 || vis.y <= 0.0) w = root; wp = w; wn = normalize(mat3(MODEL_MATRIX) * NORMAL); Amb av = around(w, wn); am = ambient(av, wn); opn = vec2(av.v.w, open_up(av)); VERTEX = (VIEW_MATRIX * vec4(w, 1.0)).xyz; mat3 vm = mat3(VIEW_MATRIX) * mat3(MODEL_MATRIX); NORMAL = normalize(vm * NORMAL); TANGENT = normalize(vm * TANGENT); BINORMAL = normalize(vm * BINORMAL); }
void fragment() {
	if (lost(vis, FRAGCOORD.xy)) discard; int l = int(lay + 0.5); vec2 uv = l < 8 ? vec2(UV.x, -UV.y) : UV; vec4 a = texture(tex_a, vec3(uv, float(l))), b = texture(tex_b, vec3(uv, float(l))); vec3 c = a.rgb * TINT[l]; float k = COLOR.a * 2.0 - 1.0, n = vnoise((wp.xz + g_origin) * 2.3 + wp.y * 1.7);
	if (k > 0.0) { float g = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(c, g * vec3(2.5, 1.32, 0.62) + vec3(0.02, 0.005, 0.0), k * 0.85); }
	if (k < 0.0) { float m = clamp(-k * 1.5 + (n - 0.5) * 0.9 + (a.a - 0.5) * 0.5 - 0.25, 0.0, 1.0); m = smoothstep(0.15, 0.7, m); c = mix(c, vec3(0.060, 0.085, 0.018) * (0.6 + 0.9 * a.a), m); b.z = mix(b.z, 0.95, m); }
	float sn = g_snow * smoothstep(0.35, 0.8, normalize(wn).y) * smoothstep(0.25, 0.6, opn.y); c = mix(c, vec3(0.82, 0.86, 0.92), sn);
	ALBEDO = c; NORMAL_MAP = vec3(b.xy, 1.0); NORMAL_MAP_DEPTH = 1.1; ROUGHNESS = clamp(b.z, 0.4, 1.0); SPECULAR = 0.3 * mix(0.1, 1.0, opn.x); AO = COLOR.r * mix(0.5, 1.0, b.w); AO_LIGHT_AFFECT = 0.25; IRRADIANCE = vec4(am, 1.0);
}
