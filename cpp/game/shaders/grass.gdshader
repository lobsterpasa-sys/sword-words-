shader_type spatial;
render_mode cull_disabled, diffuse_lambert, specular_schlick_ggx, skip_vertex_transform, alpha_to_coverage, shadows_disabled;
#include "plant.gdshaderinc"
// Трава, цветы и хлеба: пять вееров кругом, цвет — от земли под ними.
uniform sampler2DArray tex_a : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2DArray tex_b : hint_default_white, filter_linear_mipmap, repeat_disable;
uniform vec4 rect[34]; uniform float lay[34]; uniform float reach = 110.0; uniform float near = 9.0; uniform float thick = 1.0; /* редкие кустики — пошире */
varying flat float layer; varying flat float kind; varying vec3 up; varying vec3 side; varying vec4 tint; varying flat float rnd; varying vec3 am;
void vertex() {
	vec3 root = MODEL_MATRIX[3].xyz; int id = int(INSTANCE_CUSTOM.x + 0.5); float d = distance(root.xz, g_eye.xz), q = INSTANCE_CUSTOM.y, f = min(1.0, pow(near / max(d, 0.001), 1.25)) * smoothstep(reach, reach * 0.78, d), k = smoothstep(0.0, 0.10 * f + 0.0004, f - q), grow = min(2.6, pow(max(f, 0.01), -0.34)); float crop = id >= 28 && id < 32 ? 1.0 : 0.0; int fan = int(UV2.x + 0.5); if (id < 8 && (fan == 1 || fan == 3)) id = id ^ 1; if (id >= 32 && fan > 2) id = id ^ 1; float turn = UV2.y;
	float h = INSTANCE_CUSTOM.w; vec3 X = MODEL_MATRIX[0].xyz, Z = MODEL_MATRIX[2].xyz; up = normalize(cross(Z, X)); float gw = mix(min(grow * thick, 2.6), min(grow, 1.9), crop); vec3 v = VERTEX; vec3 w = root + (X * v.x + Z * v.z) * gw + MODEL_MATRIX[1].xyz * v.y * k * mix(1.0, min(grow, 1.35), 0.7);
	float t = g_time, s = g_wind.z; vec2 dir = g_wind.xy, p = root.xz + g_origin; float gust = 0.5 + 0.5 * sin(t * 1.1 - dot(p, dir) * 0.32 + 1.6 * sin(dot(p, vec2(-dir.y, dir.x)) * 0.11 + t * 0.2)), b = v.y * v.y * h * s; w.xz += dir * b * (0.10 + 0.34 * gust * gust) + vec2(sin(t * 3.1 + p.x * 2.7 + q * 9.0), cos(t * 2.7 + p.y * 2.9)) * b * 0.05; w.y -= b * gust * 0.10;
	vec2 e = w.xz - g_eye.xz; float l = length(e); if (l < 0.85 && abs(root.y - g_eye.y + 1.55) < 0.9) { float z = (0.85 - l) * v.y; w.xz += e / max(l, 0.05) * z * 0.7; w.y -= z * h * 0.55; } // раздвигается под ногами
	if (k <= 0.0) w = root; vec4 r = rect[id]; UV = r.xy + UV * r.zw; UV2.y = v.y; layer = lay[id]; kind = float(id); tint = COLOR; if (id < 8) tint.rgb *= mix(0.74, 1.0, smoothstep(0.12, 0.48, h)); rnd = INSTANCE_CUSTOM.z; side = normalize(X * cos(turn) + Z * sin(turn));
	am = ambient(around(root, up), up) * (1.0 - 0.5 * COLOR.a); VERTEX = (VIEW_MATRIX * vec4(w, 1.0)).xyz; NORMAL = normalize((VIEW_MATRIX * vec4(up, 0.0)).xyz);
}
void fragment() {
	vec4 a = texture(tex_a, vec3(UV, layer)), b = texture(tex_b, vec3(UV, layer)); float y = UV2.y; float al = a.a; if (kind < 23.5) al *= smoothstep(-0.02, 0.24, y + (vnoise(UV * 90.0 + rnd * 37.0) - 0.5) * 0.26); ALPHA = al; ALPHA_SCISSOR_THRESHOLD = 0.34; ALPHA_ANTIALIASING_EDGE = 0.2; ALPHA_TEXTURE_COORDINATE = UV * vec2(1024.0);
	float lf = b.w; bool gr = kind < 7.5; vec3 c = a.rgb; if (gr) { c = mix(c, vec3(dot(c, vec3(0.33))), 0.2) * vec3(4.0, 4.35, 3.1) * tint.rgb * mix(0.85, 1.2, y); } else if (kind < 23.5) c = mix(c, c * (0.35 + tint.rgb * 5.0), lf * 0.7); else if (kind > 31.5) c *= vec3(0.50, 0.66, 0.42);
	vec3 s = side * (FRONT_FACING ? 1.0 : -1.0); vec3 n = normalize(up * 1.15 + s * 0.35 + (s * 0.0 + cross(up, side)) * (b.x * 2.0 - 1.0) * 0.25); float ao = mix(gr || kind < 23.5 ? 0.42 : 0.22, 1.0, smoothstep(0.0, 0.62, y)) * mix(1.0, b.z, 0.5);
	float sn = g_snow * smoothstep(0.35, 0.95, y); c = mix(c, vec3(0.82, 0.86, 0.92), sn * 0.8); ALBEDO = c * mix(0.42, 1.0, smoothstep(0.0, 0.55, y)); NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz); AO = ao; AO_LIGHT_AFFECT = 0.35; ROUGHNESS = 0.8; SPECULAR = 0.08; IRRADIANCE = vec4(am, 1.0); BACKLIGHT = c * vec3(1.0, 1.08, 0.5) * mix(0.05, 0.32, y) * (lf * 0.7 + 0.3);
}
