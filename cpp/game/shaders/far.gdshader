shader_type spatial;
render_mode cull_disabled, diffuse_lambert, specular_schlick_ggx, skip_vertex_transform, alpha_to_coverage;
#include "plant.gdshaderinc"
// Дальние деревья: снимок с одной из восьми сторон, всегда лицом к игроку.
uniform sampler2DArray tex_a : source_color, filter_linear_mipmap, repeat_disable;
uniform sampler2DArray tex_b : hint_default_white, filter_linear_mipmap, repeat_disable;
uniform vec4 info[96]; // полуширина, высота, слой, теряет ли листву
instance uniform vec4 band = vec4(0.0, 0.0, 1.0, 0.0);
varying flat vec2 vis; varying flat vec4 iv; varying flat vec2 cell; varying vec3 qr; varying vec3 qf;
void vertex() {
	vec3 root = MODEL_MATRIX[3].xyz; vec4 q = info[int(INSTANCE_CUSTOM.y + 0.5)]; float s = length(MODEL_MATRIX[1].xyz), k = band.z > 0.5 ? INSTANCE_CUSTOM.z : 1.0, d = distance(root, g_eye); vis = vec2(clamp((d - band.x * k) / max((band.y - band.x) * k, 1e-3), 0.0, 1.0), clamp((INSTANCE_CUSTOM.w - d) / (INSTANCE_CUSTOM.w * 0.08), 0.0, 1.0));
	vec3 f = g_eye - root; f.y = 0.0; f = normalize(f + vec3(1e-4, 0.0, 0.0)); vec3 r = vec3(f.z, 0.0, -f.x); vec3 m = vec3(dot(f, MODEL_MATRIX[0].xyz), 0.0, dot(f, MODEL_MATRIX[2].xyz)) / s; float az = atan(m.x, m.z), id = mod(floor(az / 0.7853982 + 0.5) + 8.0, 8.0); float bare = q.w * step(0.5, g_season.y); cell = vec2(id, bare); iv = vec4(INSTANCE_CUSTOM.x, q.z, q.w, s);
	float h = q.y * s; vec3 w = root + r * VERTEX.x * 2.0 * q.x * s + vec3(0.0, VERTEX.y * h - 0.1 * s, 0.0); if (vis.x <= 0.0 || vis.y <= 0.0) w = root; qr = r; qf = f; VERTEX = (VIEW_MATRIX * vec4(w, 1.0)).xyz; NORMAL = normalize((VIEW_MATRIX * vec4(f, 0.0)).xyz);
}
void fragment() {
	if (lost(vis, FRAGCOORD.xy)) discard; vec2 t = clamp(UV, vec2(0.004), vec2(0.996)); vec2 uv = vec2((cell.x + t.x) / 8.0, (cell.y + t.y) * 0.5); vec4 a = texture(tex_a, vec3(uv, iv.y)), b = texture(tex_b, vec3(uv, iv.y)); ALPHA = a.a; ALPHA_SCISSOR_THRESHOLD = 0.4; ALPHA_ANTIALIASING_EDGE = 0.15; ALPHA_TEXTURE_COORDINATE = uv * vec2(1024.0, 512.0);
	vec2 e = b.xy * 2.0 - 1.0; vec3 out_ = normalize(qr * (UV.x - 0.5) * 1.6 + vec3(0.0, 0.9 - UV.y, 0.0) + qf * 0.7); vec3 n = normalize(qr * e.x + vec3(0.0, e.y, 0.0) + qf * sqrt(max(0.05, 1.0 - dot(e, e)))); n = normalize(mix(n, out_, 0.45)); vec3 c = a.rgb; float lf = b.w, r = iv.x, lum = dot(c, vec3(0.3, 0.6, 0.1)); c *= mix(vec3(1.0), mix(vec3(0.82, 0.92, 0.86), vec3(1.16, 1.06, 0.86), r), lf);
	float au = iv.z * smoothstep(0.0, 0.55, g_season.x * 1.5 - fract(r * 3.7) * 0.6); c = mix(c, mix(vec3(0.60, 0.40, 0.05), vec3(0.50, 0.17, 0.03), fract(r * 7.1)) * (0.45 + lum * 6.0), au * lf); float sn = g_snow * clamp(n.y * 1.3 + 0.2, 0.0, 1.0) * lf; c = mix(c, vec3(0.82, 0.86, 0.92), sn * 0.8);
	ALBEDO = c; NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz); float low = smoothstep(1.0, 0.45, UV.y); AO = b.z * mix(0.35, 1.0, low); AO_LIGHT_AFFECT = 0.6; ROUGHNESS = 0.85; SPECULAR = 0.12; { Amb q; q.v = vec4(0.5, 1.0, 0.5, 1.0); q.l = vec4(0.0); IRRADIANCE = vec4(ambient(q, n), 1.0); } BACKLIGHT = c * vec3(1.05, 1.15, 0.55) * lf * 0.35;
}
