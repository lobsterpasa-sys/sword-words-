shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx, cull_back;
#include "common.gdshaderinc"
// Стены, крыши, мебель — всё из камня, дерева, глины и железа. Рисунок и рельеф — настоящие сканы, оттенок — от строителя мира.
uniform sampler2DArray tex_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2DArray tex_b : hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec4 info[24]; // во сколько раз чаще повторять, шероховатость, металл, сила рисунка
uniform float room = 0.0;  // 1 — внутри дома: небо сюда не светит
uniform vec3 room_light = vec3(0.30, 0.27, 0.23);
uniform float door = 0.0;  // 1 — створка двери: краска у каждой своя
instance uniform vec4 tint : source_color = vec4(1.0);
varying flat vec4 mt;
varying vec3 wp;
void vertex() { mt = floor(CUSTOM0 * 255.0 + 0.5); wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; if (room > 0.5) { VERTEX += normalize(g_eye - wp) * 0.004; if (IN_SHADOW_PASS && mt.y > 5.5 && mt.y < 6.5) VERTEX = vec3(0.0, -500.0, 0.0); } }
void fragment() {
	int l = int(mt.x + 0.5); vec4 f = info[l]; vec2 uv = vec2(UV.x, -UV.y) * f.x; float em = mt.y, gloss = mt.z / 255.0;
	vec4 a = texture(tex_a, vec3(uv, float(l))), b = texture(tex_b, vec3(uv, float(l)));
	vec3 base = lin(COLOR.rgb); if (door > 0.5 && mt.w > 0.5) base *= tint.rgb; vec3 t = mix(vec3(1.0), a.rgb * 2.0, f.w);
	base = mix(vec3(dot(base, vec3(0.2126, 0.7152, 0.0722))), base, 0.84); // краски прошлых веков не бывают кричащими
	if (l == 8) { float w = fbm(vec2(UV.x * 3.1 + wp.y * 0.4, UV.y * 0.55)); t = pow(t, vec3(1.7)) * mix(0.72, 1.16, w); base = mix(vec3(dot(base, vec3(0.3, 0.6, 0.1))), base, 0.62) * mix(vec3(0.50, 0.48, 0.46), vec3(0.72, 0.66, 0.58), smoothstep(0.35, 0.7, w)); } // старая солома сереет и темнеет полосами
	if (l == 6 || l == 7 || l == 19) { vec2 q = floor(vec2(UV.x, UV.y) * f.x * vec2(8.0, 6.0)); t *= 0.86 + 0.28 * hash12(q); }
	// крупные пятна: стена не бывает одного тона
	float big = fbm((wp.xz + g_origin + wp.y * vec2(0.7, 0.3)) * 0.23);
	vec3 alb = base * t * (0.80 + 0.38 * big);
	float ro = clamp(b.z * f.y - gloss * 0.55, 0.08, 1.0), met = f.z;
	vec3 Ng = NORMAL; vec2 nq = b.xy * 2.0 - 1.0; NORMAL = normalize(TANGENT * nq.x + BINORMAL * nq.y + NORMAL * sqrt(max(0.08, 1.0 - dot(nq, nq))));
	float ao = COLOR.a * mix(0.55, 1.0, b.w); AO = ao; AO_LIGHT_AFFECT = 0.25;
	EMISSION = vec3(0.0);
	if (em > 2.5 && em < 3.5) { EMISSION = vec3(1.0, 0.22, 0.03) * mix(5.0, 1.4, g_night) * a.a; }
	else if (em > 4.5 && em < 5.5) { EMISSION = base * mix(4.0, 1.2, g_night); }
	else if (em > 1.5 && em < 2.5) { EMISSION = vec3(1.0, 0.55, 0.2) * 1.6 * g_night; }
	else if (em > 5.5 && em < 6.5) { EMISSION = (g_sky0 * 1.5 + g_sky1 * 0.4) * 1.3; }
	ALBEDO = clamp(alb, 0.0, 0.92); ROUGHNESS = ro; METALLIC = met; SPECULAR = 0.42;
	if (room < 0.5) {
		vec3 n0 = normalize((INV_VIEW_MATRIX * vec4(Ng, 0.0)).xyz); Amb am = around(wp, n0); float up = open_up(am);
		if (g_wet > 0.01) { float w = g_wet * smoothstep(0.25, 0.7, up) * smoothstep(-0.35, 0.4, n0.y); ALBEDO *= mix(1.0, 0.64, w); ROUGHNESS = mix(ROUGHNESS, max(0.14, ROUGHNESS * 0.5), w * smoothstep(0.0, 0.8, n0.y + 0.2)); }
		if (g_snow > 0.01) { float s = smoothstep(0.40, 0.60, g_snow * smoothstep(0.30, 0.72, up) * smoothstep(0.34, 0.60, n0.y) + (big - 0.5) * 0.45 + (a.a - 0.5) * 0.12); ALBEDO = mix(ALBEDO, vec3(0.80, 0.84, 0.90), s); ROUGHNESS = mix(ROUGHNESS, 0.88, s); METALLIC *= 1.0 - s; NORMAL = normalize(mix(NORMAL, Ng, s * 0.75)); }
		IRRADIANCE = vec4(ambient(am, normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz)), 1.0); SPECULAR *= mix(0.12, 1.0, am.v.w); }
	if (room > 0.5) { vec3 nw = (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz; vec3 rl = room_light * (0.86 + 0.22 * nw.y); IRRADIANCE = vec4(rl, 1.0); RADIANCE = vec4(room_light * 0.7, 1.0); }
}
