shader_type spatial;
render_mode cull_back;
#include "person.gdshaderinc"
// Кожа: снимок настоящей кожи, поры, брови и щетина; свет чуть проходит вглубь и краснеет на границе тени. Глаза рисуются здесь же.
uniform sampler2DArray tex_skin : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2DArray tex_pore : hint_default_white, filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2DArray tex_mark : hint_default_black, filter_linear_mipmap, repeat_disable;
uniform vec4 face_uv = vec4(0.0, 0.0, 1.0, 1.0);
instance uniform vec4 look0 = vec4(0.0); // слой кожи, слой рельефа, форма бровей, щетина
instance uniform vec4 look1 = vec4(0.1, 0.07, 0.05, 0.0); // цвет бровей, веснушки
varying vec2 ey; varying vec3 inner;
void vertex() { NEAR_BY LIT SLIM(0.007) ey = CUSTOM0.xy; sink(VERTEX, floor(CUSTOM1.x * 255.0 + 0.5) * 0.25, MODEL_MATRIX, CAMERA_POSITION_WORLD); }
void fragment() { SAFE
	vec3 n;
	if (ey.x > 0.5) { // глаз: белок, радужка, зрачок, блик
		float z = ey.y * 2.0 - 1.0; vec2 q = UV; float r = length(q), a = atan(q.y, q.x); vec3 iris = lin(COLOR.rgb); float fib = vnoise(vec2(a * 9.0, r * 7.0)) * 0.55 + vnoise(vec2(a * 23.0, r * 11.0)) * 0.45, in_i = step(0.0, z) * smoothstep(0.475, 0.445, r), pup = smoothstep(0.185, 0.160, r);
		vec3 c = vec3(0.66, 0.60, 0.56); c = mix(c, vec3(0.62, 0.36, 0.30), 0.35 * smoothstep(0.6, 1.0, r) + 0.10 * smoothstep(0.62, 0.8, vnoise(vec2(a * 6.0, r * 5.0)))); vec3 i = iris * (0.45 + 1.1 * fib) * mix(1.25, 0.75, smoothstep(0.18, 0.42, r)); i *= 1.0 - 0.75 * smoothstep(0.38, 0.465, r); c = mix(c, i, in_i); c = mix(c, vec3(0.004), pup * step(0.0, z)); 
		ALBEDO = c * mix(0.55, 1.0, smoothstep(0.62, 0.05, abs(q.y + 0.04))); ROUGHNESS = 0.06; SPECULAR = 0.55; inner = vec3(0.10, 0.06, 0.05); n = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz); IRRADIANCE = vec4(soft(n) * 0.8, 1.0); AO = 1.0;
	} else {
		vec3 c = texture(tex_skin, vec3(UV, look0.x)).rgb * lin(COLOR.rgb); vec4 p = texture(tex_pore, vec3(UV, look0.y)); vec2 f = (UV - face_uv.xy) / (face_uv.zw - face_uv.xy); float hairy = 0.0;
		if (f.x > 0.0 && f.x < 1.0 && f.y > 0.0 && f.y < 1.0) { vec4 m = textureLod(tex_mark, vec3(f, floor(look0.z * 0.5)), max(log2(max(length(dFdx(f)), length(dFdy(f))) * 512.0), 0.0)); float b = mod(look0.z, 2.0) < 0.5 ? m.r : m.g; vec3 hc = lin(look1.rgb); c = mix(c, c * (vec3(0.35) + hc * 0.9), m.b * look0.w); c *= mix(vec3(1.0), vec3(0.80, 0.62, 0.48), m.a * look1.a); hairy = min(b * 1.15, 1.0) * 0.92; c = mix(c, hc * (0.6 + 0.5 * p.z), hairy); }
		ALBEDO = c; NORMAL_MAP = vec3(p.xy, 1.0); NORMAL_MAP_DEPTH = 0.40; ROUGHNESS = mix(0.66, 0.54, p.z) + hairy * 0.2; SPECULAR = 0.36; inner = mix(vec3(0.24, 0.12, 0.085), vec3(0.05), hairy); AO = mix(0.75, 1.0, p.z); AO_LIGHT_AFFECT = 0.4; ALBEDO *= 1.0 - 0.15 * g_wet * over();
		n = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz); vec3 amb = soft(n); IRRADIANCE = vec4(mix(amb, soft(normalize(n + vec3(0.0, 0.3, 0.0))) * vec3(1.05, 0.98, 0.96), 0.4), 1.0);
	}
}
void light() { if (sound(NORMAL)) {
	float nl = dot(NORMAL, LIGHT), nv = max(dot(NORMAL, VIEW), 1e-3); vec3 w = inner, d = clamp((vec3(nl) + w) / ((1.0 + w) * (1.0 + w)), 0.0, 1.0); vec3 lc = near_soft(ATTENUATION, LIGHT_COLOR, LIGHT_IS_DIRECTIONAL); DIFFUSE_LIGHT += d * lc / PI;
	if (nl > 0.0) { vec3 h = normalize(VIEW + LIGHT); float nh = max(dot(NORMAL, h), 0.0), lh = max(dot(LIGHT, h), 0.0), F = 0.028 + 0.972 * pow(1.0 - lh, 5.0), k = (ROUGHNESS + 1.0) * (ROUGHNESS + 1.0) / 8.0, g = 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k)); SPECULAR_LIGHT += cap(lc * SPECULAR_AMOUNT * (0.86 * ggx(nh, ROUGHNESS) + 0.14 * ggx(nh, ROUGHNESS * 0.68)) * F * g * nl, 3.0); }
} }
