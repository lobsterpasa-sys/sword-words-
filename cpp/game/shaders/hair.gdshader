shader_type spatial;
render_mode cull_disabled, alpha_to_coverage;
#include "person.gdshaderinc"
// Волосы: пряди с прозрачными краями, два блика вдоль пряди, просвет против солнца.
uniform sampler2DArray tex_hair : hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
varying flat vec3 h0; varying vec3 sd; varying float st;
void vertex() { LIT SLIM(0.004) h0 = floor(CUSTOM0.xyz * 255.0 + 0.5); sd = (MODELVIEW_MATRIX * vec4(TANGENT, 0.0)).xyz; }
void fragment() { SAFE
	vec2 t = texture(tex_hair, vec3(UV, h0.x)).rg; bool lash = h0.y > 1.5; ALPHA = lash ? t.g * 0.8 : t.g; ALPHA_SCISSOR_THRESHOLD = lash ? 0.34 : 0.42; ALPHA_ANTIALIASING_EDGE = 0.22; ALPHA_TEXTURE_COORDINATE = UV * vec2(512.0);
	float s = t.r, n1 = vnoise(UV * vec2(90.0, 9.0) + h0.x * 3.7); vec3 c = lin(COLOR.rgb); c = mix(c, vec3(0.45, 0.415, 0.36), clamp(h0.z / 255.0 * (0.55 + 0.9 * n1), 0.0, 1.0)); c *= 0.42 + 1.15 * s; c *= mix(vec3(1.0), vec3(1.14, 1.02, 0.90), n1 * 0.6); float ao = mix(0.32, 1.0, COLOR.a); st = s;
	ALBEDO = lash ? lin(COLOR.rgb) : c; ROUGHNESS = 0.55; SPECULAR = 0.13; AO = ao; AO_LIGHT_AFFECT = 0.55; vec3 n = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz); if (!FRONT_FACING) { NORMAL = -NORMAL; n = -n; } IRRADIANCE = vec4(soft(normalize(n + vec3(0.0, 0.25, 0.0))), 1.0);
}
void light() { if (sound(NORMAL)) {
	vec3 T = normalize(sd + NORMAL * (st - 0.5) * 0.7), h = normalize(LIGHT + VIEW); float nl = dot(NORMAL, LIGHT), tl = dot(T, LIGHT), wrap = clamp((nl + 0.35) / 1.35, 0.0, 1.0), th1 = dot(normalize(T + NORMAL * 0.10), h), th2 = dot(normalize(T - NORMAL * 0.16), h), s1 = pow(max(sqrt(max(1.0 - th1 * th1, 0.0)), 0.0), 90.0), s2 = pow(max(sqrt(max(1.0 - th2 * th2, 0.0)), 0.0), 22.0), bk = pow(clamp(dot(-VIEW, LIGHT), 0.0, 1.0), 4.0) * 0.35; vec3 lc = near_soft(ATTENUATION, LIGHT_COLOR, LIGHT_IS_DIRECTIONAL);
	DIFFUSE_LIGHT += lc * (wrap * wrap * mix(1.0, sqrt(max(1.0 - tl * tl, 0.0)), 0.5) + bk) / PI; SPECULAR_LIGHT += lc * wrap * (s1 * 0.022 + ALBEDO * s2 * 0.26) * (0.4 + st) * SPECULAR_AMOUNT;
} }
