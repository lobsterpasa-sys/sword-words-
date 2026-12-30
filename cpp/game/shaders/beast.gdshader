shader_type spatial;
#include "beast.gdshaderinc"
// Зверь: короткая шерсть с прядями, голый нос и подушечки, живой глаз.
void vertex() { LIT BEAST lay = (MODELVIEW_MATRIX * vec4(TANGENT, 0.0)).xyz; }
void fragment() {
	if (!sound(NORMAL)) NORMAL = VIEW; vec3 n = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz); float ao = tone.a; vec3 q = rest, along = comb * dot(q, comb); float d = coat_e.x;
	if (kind_.x > 1.5 && kind_.x < 2.5) { // глаз: радужка, зрачок, влажный блеск
		float r = length(fuzz), lite = clamp(dot(g_sky0, vec3(0.333)) * 6.0, 0.0, 1.0) * (1.0 - indoor * 0.6), open = mix(0.86, 0.24, lite); vec2 e = fuzz / (kind_.y > 0.5 ? vec2(open * 0.62, mix(0.86, 0.80, lite)) : vec2(mix(0.62, 0.42, lite))); float pu = smoothstep(1.06, 0.92, length(e)); vec3 c = coat_d.rgb * (0.55 + 0.75 * smoothstep(0.95, 0.35, r)) * (0.82 + 0.36 * texture(tex_fuzz, vec3(atan(fuzz.y, fuzz.x) * 1.4, r * 0.5, 0.3)).g); c = mix(c, vec3(0.03, 0.022, 0.018), smoothstep(0.88, 1.04, r)); c = mix(c, vec3(0.006), pu);
		ALBEDO = c; ROUGHNESS = 0.06; SPECULAR = 0.5; vec3 v = normalize((INV_VIEW_MATRIX * vec4(VIEW, 0.0)).xyz), rf = reflect(-v, n); IRRADIANCE = vec4(soft(n), 1.0); EMISSION = soft(rf) * 0.05 + (kind_.y > 0.5 ? coat_d.rgb * pow(max(dot(n, v), 0.0), 14.0) * pu * g_night * 0.0 : vec3(0.0));
	} else if (kind_.x > 2.5 && kind_.x < 3.5) { ALBEDO = vec3(0.72, 0.70, 0.66); ROUGHNESS = 0.4; IRRADIANCE = vec4(soft(vec3(0.0, 0.8, 0.0)), 1.0); }
	else if (kind_.x > 3.5) { float m = texture(tex_fuzz, q * vec3(30.0, 6.0, 30.0)).g; ALBEDO = mix(vec3(0.045, 0.036, 0.028), vec3(0.30, 0.25, 0.18), coat_c.a * 0.25) * (0.7 + 0.6 * m); ROUGHNESS = 0.42; SPECULAR = 0.4; AO = ao; IRRADIANCE = vec4(soft(n) * ao, 1.0); }
	else {
		float a = texture(tex_fuzz, q * (0.0075 * d)).r, b = texture(tex_fuzz, (q - along * 0.86) * (0.055 * d)).g, e = texture(tex_fuzz, (q - along * 0.90) * (0.021 * d)).r; vec3 c = coat(q, a, b); c *= 0.50 + 0.62 * b + 0.34 * e; vec3 bare = mix(c * 0.7 + vec3(0.10, 0.045, 0.035), vec3(0.30, 0.115, 0.095), 0.65) * (0.8 + 0.4 * a); c = mix(c, bare, tone.g * step(0.0, coat_e.z)); if (coat_e.z < 0.0) c = mix(c, vec3(0.03, 0.025, 0.022), tone.g);
		vec3 T = normalize(lay); NORMAL = normalize(NORMAL + (cross(T, NORMAL) * (b - 0.5) * 0.9 + T * (e - 0.5) * 0.5) * (1.0 - tone.g) * smoothstep(9.0, 2.0, length(VERTEX))); n = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz);
		ALBEDO = c * mix(0.62, 1.0, ao); ROUGHNESS = mix(0.82, 0.42, tone.g); SPECULAR = mix(0.18, 0.4, tone.g); RIM = 0.18 * (1.0 - tone.g); RIM_TINT = 0.7; AO = ao; IRRADIANCE = vec4(soft(n) * mix(0.55, 1.0, ao), 1.0);
	}
}
