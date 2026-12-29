shader_type spatial;
render_mode cull_disabled, diffuse_lambert, specular_schlick_ggx, skip_vertex_transform, alpha_to_coverage;
#include "plant.gdshaderinc"
// Листва и хвоя: карточки с ветками, снятыми с моделей; свет проходит сквозь лист.
uniform sampler2DArray tex_a : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2DArray tex_b : hint_default_white, filter_linear_mipmap, repeat_disable;
instance uniform vec4 band = vec4(-2.0, -1.0, 1e8, 1e9);
varying vec3 wn; varying vec3 wt; varying flat vec4 iv; varying flat vec2 vis; varying flat float card; varying vec3 wp; varying vec3 am; varying float opn;
const vec3 FALL[24] = { vec3(0.30,0.14,0.035), vec3(0.62,0.42,0.04), vec3(0.60,0.42,0.05), vec3(0.62,0.13,0.025), vec3(0.42,0.17,0.035), vec3(0.62,0.44,0.05), vec3(0.42,0.36,0.07), vec3(0.45,0.26,0.05), vec3(0.2), vec3(0.2), vec3(0.2), vec3(0.50,0.33,0.05), vec3(0.55,0.20,0.03), vec3(0.2), vec3(0.2), vec3(0.2), vec3(0.2), vec3(0.2), vec3(0.2), vec3(0.38,0.24,0.06), vec3(0.2), vec3(0.2), vec3(0.2), vec3(0.2) };
void vertex() {
	vec3 root = MODEL_MATRIX[3].xyz; float d = distance(root, g_eye) / max(INSTANCE_CUSTOM.z, 0.05); vis = seen(d, band); float s = length(MODEL_MATRIX[1].xyz), H = 16.0 * INSTANCE_CUSTOM.z; iv = vec4(INSTANCE_CUSTOM.xy, UV2.x, s); card = COLOR.a;
	vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; w = blow(w, root, H, COLOR.b, COLOR.g, 1.0); if (vis.x <= 0.0 || vis.y <= 0.0) w = root; wp = w; wn = normalize(mat3(MODEL_MATRIX) * NORMAL); wt = normalize(mat3(MODEL_MATRIX) * TANGENT.xyz); Amb av = around(w, wn); am = ambient(av, normalize(wn + vec3(0.0, 0.35, 0.0))); opn = av.v.w; VERTEX = (VIEW_MATRIX * vec4(w, 1.0)).xyz; NORMAL = normalize((VIEW_MATRIX * vec4(wn, 0.0)).xyz);
}
void fragment() {
	if (lost(vis, FRAGCOORD.xy)) discard; int l = int(iv.z + 0.5); vec2 uv = UV; float bare = iv.y * g_season.y; if (bare > card * 0.9 + 0.05 && l < 19) { vec2 q = UV * 2.0; uv = (q - floor(q)) * 0.5 + 0.5; }
	float tree = step(float(l), 17.5), bi = -0.7 * tree; vec4 a = texture(tex_a, vec3(uv, float(l)), bi), b = texture(tex_b, vec3(uv, float(l)), bi); vec3 fn = normalize(cross(dFdx(wp), dFdy(wp)) + vec3(1e-7)); float edge = mix(1.0, smoothstep(0.05, 0.24, abs(dot(fn, normalize(wp - g_eye)))), tree); // карточка ребром к глазу — не видна
	ALPHA = a.a * edge; ALPHA_SCISSOR_THRESHOLD = 0.36; ALPHA_ANTIALIASING_EDGE = 0.18; ALPHA_TEXTURE_COORDINATE = uv * vec2(1024.0);
	vec3 N = normalize(wn), T = normalize(wt - N * dot(wt, N)), B = cross(N, T); vec3 n = normalize(N * 0.75 + T * (b.x * 2.0 - 1.0) * 0.8 + B * (b.y * 2.0 - 1.0) * 0.8);
	float lf = b.w, r = iv.x; vec3 c = a.rgb; float lum = dot(c, vec3(0.3, 0.6, 0.1)); c *= mix(vec3(1.0), mix(vec3(0.82, 0.92, 0.86), vec3(1.16, 1.06, 0.86), r), lf); c *= 0.8 + 0.4 * card;
	float au = iv.y * smoothstep(0.0, 0.55, g_season.x * 1.5 - fract(r * 3.7 + card * 0.35) * 0.5); vec3 f = FALL[l] * mix(vec3(1.0), vec3(1.15, 0.72, 0.6), fract(r * 7.1)) * (0.45 + lum * 6.0); c = mix(c, f, au * lf);
	if (l == 7) c = mix(c, vec3(0.86, 0.66, 0.68) * (0.55 + lum * 3.0), g_season.z * step(0.35, fract(card * 5.3 + lum * 9.0)) * lf);
	float sn = g_snow * smoothstep(0.15, 0.6, opn) * smoothstep(0.1, 0.7, N.y + 0.25) * (0.35 + 0.65 * b.z) * mix(1.0, 0.75, iv.y); c = mix(c, vec3(0.82, 0.86, 0.92), sn * 0.85);
	ALBEDO = c; NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz); float ao = mix(0.3, 1.0, COLOR.r) * mix(1.0, b.z, 0.7); AO = ao; AO_LIGHT_AFFECT = 0.3; ROUGHNESS = mix(0.9, 0.66, lf); SPECULAR = 0.13 * mix(0.1, 1.0, opn); IRRADIANCE = vec4(am * (0.8 + 0.25 * dot(n, N)) + g_bounce * opn * vec3(0.9, 1.0, 0.6) * 0.5 * (0.35 + 0.65 * COLOR.r), 1.0); BACKLIGHT = c * vec3(1.05, 1.15, 0.55) * lf * 0.8 * (1.0 - sn) * (0.4 + 0.6 * COLOR.r);
}
