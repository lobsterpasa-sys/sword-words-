shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx, cull_back;
#include "common.gdshaderinc"
// Стены, крыши, мебель — всё из камня, дерева, глины и железа. Рисунок и рельеф — настоящие сканы, оттенок — от строителя мира.
uniform sampler2DArray tex_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2DArray tex_b : hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec4 info[24]; // во сколько раз чаще повторять, шероховатость, металл, сила рисунка
uniform float room = 0.0;  // 1 — внутри дома: небо сюда не светит
uniform vec3 room_light = vec3(0.30, 0.27, 0.23);
uniform float frost = 0.0; // 1 — место, где снег не тает и летом
uniform float door = 0.0;  // 1 — створка двери: краска у каждой своя
instance uniform vec4 tint : source_color = vec4(1.0);
// глубина рельефа в метрах: кладка, черепица, солома, мостовая, кирпич, плиты, дранка
const float DEEP[24] = { 0.0, 0.0, 0.007, 0.0, 0.018, 0.045, 0.022, 0.012, 0.030, 0.045, 0.0, 0.0, 0.0, 0.0, 0.016, 0.0, 0.020, 0.0, 0.0, 0.018, 0.010, 0.0, 0.0, 0.045 };
varying flat vec4 mt;
varying vec3 wp;
varying vec2 dw; // для природного камня: сырость и земля поверх
void vertex() { NEAR_BY mt = floor(CUSTOM0 * 255.0 + 0.5); dw = CUSTOM0.zw;
	if ((mt.y > 6.5 && mt.y < 7.5) || (mt.y > 10.5 && mt.y < 11.5)) { float h = mt.w * 0.61, t = g_time * (0.35 + 0.003 * mt.w); VERTEX += vec3(sin(t + h) + sin(t * 0.43 + h * 3.1), 0.7 * sin(t * 0.71 + h * 2.3), cos(t * 0.83 + h * 1.7) + sin(t * 0.37 + h)) * 0.42; } /* светляки бродят */ wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; if (room > 0.5) { VERTEX += normalize(g_eye - wp) * 0.004; if (IN_SHADOW_PASS && mt.y > 5.5 && mt.y < 6.5) VERTEX = vec3(0.0, -500.0, 0.0); } }
void fragment() {
	vec4 a, b; vec3 t, base; float ro, met, em = mt.y, gloss = mt.z / 255.0, big = fbm((wp.xz + g_origin + wp.y * vec2(0.7, 0.3)) * 0.23), lampk = max(g_night, g_lampc.w); vec3 Ng = NORMAL; int l = int(mt.x + 0.5); vec4 f = info[l];
	if (em > 11.5 && em < 12.5) { // природный камень: рисунок ложится с трёх сторон, в крупном и мелком масштабе; на полу — земля
		vec3 N = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz), w = pow(abs(N), vec3(4.0)); w /= w.x + w.y + w.z; vec3 p = vec3(wp.x + g_origin.x, wp.y, wp.z + g_origin.y), q = p / 2.7, u = p / 9.3 + 0.37; float L = float(l), dirt = smoothstep(0.02, 0.98, dw.y);
		vec4 ax = texture(tex_a, vec3(q.z, -q.y, L)), az = texture(tex_a, vec3(q.x, -q.y, L)), ay = texture(tex_a, vec3(q.xz, L)), bx = texture(tex_b, vec3(q.z, -q.y, L)), bz = texture(tex_b, vec3(q.x, -q.y, L)), by = texture(tex_b, vec3(q.xz, L));
		a = ax * w.x + az * w.z + ay * w.y; b = bx * w.x + bz * w.z + by * w.y; vec3 far = texture(tex_a, vec3(u.z, -u.y, L)).rgb * w.x + texture(tex_a, vec3(u.x, -u.y, L)).rgb * w.z + texture(tex_a, vec3(u.xz, L)).rgb * w.y; base = lin(COLOR.rgb); base = mix(vec3(dot(base, vec3(0.2126, 0.7152, 0.0722))), base, 0.88); t = a.rgb * 2.0 * mix(vec3(1.0), far * 2.0, 0.6); ro = b.z; met = 0.0;
		vec3 dn = vec3(0.0, 0.0, 1.0) * (bx.x * 2.0 - 1.0) * w.x + vec3(1.0, 0.0, 0.0) * (bz.x * 2.0 - 1.0) * w.z + vec3(0.0, 1.0, 0.0) * ((bx.y * w.x + bz.y * w.z) * 2.0 - w.x - w.z) + vec3(by.x * 2.0 - 1.0, 0.0, 1.0 - by.y * 2.0) * w.y;
		if (dirt > 0.01) { vec2 g = p.xz / 2.07; vec4 c = texture(tex_a, vec3(g, 10.0)), d = texture(tex_b, vec3(g, 10.0)); float k = smoothstep(0.30, 0.70, dirt * 1.35 - 0.18 + (c.a - a.a) * 0.55); t = mix(t, c.rgb * 2.0, k); a.a = mix(a.a, c.a, k); ro = mix(ro, d.z, k); b.w = mix(b.w, d.w, k); dn = mix(dn, vec3(d.x * 2.0 - 1.0, 0.0, 1.0 - d.y * 2.0), k); gloss *= 1.0 - k * 0.5; }
		NORMAL = normalize((VIEW_MATRIX * vec4(normalize(N + dn * 1.15), 0.0)).xyz); gloss = dw.x * 1.35; base *= 1.0 - 0.30 * smoothstep(0.05, 0.6, dw.x); em = 0.0;
	} else {
	vec2 uv = vec2(UV.x, -UV.y) * f.x, dx = dFdx(uv), dy = dFdy(uv), so = vec2(0.0); float deep = DEEP[l], shd = 1.0; if (g_relief > 0.01 && deep > 0.0 && gloss < 0.3 && mt.y < 0.5) { vec3 ex = dFdx(VERTEX), ey = dFdy(VERTEX); float per = sqrt((dot(dx, dx) + dot(dy, dy)) / max(dot(ex, ex) + dot(ey, ey), 1e-10)), vz = dot(VIEW, NORMAL); uv = relief(tex_a, uv, float(l), vec2(dot(VIEW, TANGENT), -dot(VIEW, BINORMAL)) / max(vz, 0.22) * deep * per, dx, dy, length(VERTEX)); if (room < 0.5) { vec3 sv = (VIEW_MATRIX * vec4(sunward(), 0.0)).xyz; float sz = dot(sv, NORMAL); if (sz > 0.05) { so = vec2(dot(sv, TANGENT), -dot(sv, BINORMAL)) / max(sz, 0.25) * deep * per; shd = -1.0; } } } a = textureGrad(tex_a, vec3(uv, float(l)), dx, dy); b = textureGrad(tex_b, vec3(uv, float(l)), dx, dy); if (shd < 0.0) shd = nook(tex_a, uv, float(l), a.a, so, dx, dy, length(VERTEX));
	base = lin(COLOR.rgb); if (door > 0.5 && mt.w > 0.5) base *= tint.rgb; t = mix(vec3(1.0), a.rgb * 2.0, f.w) * shd;
	base = mix(vec3(dot(base, vec3(0.2126, 0.7152, 0.0722))), base, 0.84); // краски прошлых веков не бывают кричащими
	if (l == 8) { float w = fbm(vec2(UV.x * 3.1 + wp.y * 0.4, UV.y * 0.55)); t = pow(t, vec3(1.7)) * mix(0.72, 1.16, w); base = mix(vec3(dot(base, vec3(0.3, 0.6, 0.1))), base, 0.62) * mix(vec3(0.50, 0.48, 0.46), vec3(0.72, 0.66, 0.58), smoothstep(0.35, 0.7, w)); } // старая солома сереет и темнеет полосами
	if (l == 6 || l == 7 || l == 19) { vec2 q = floor(vec2(UV.x, UV.y) * f.x * vec2(8.0, 6.0)); t *= 0.86 + 0.28 * hash12(q); }
	ro = b.z * f.y; met = f.z; vec2 nq = b.xy * 2.0 - 1.0; if (met > 0.5) { float s = smoothstep(0.3, 0.8, gloss); t = mix(t, vec3(mix(dot(t, vec3(0.3, 0.6, 0.1)), 1.0, 0.55)), s); nq *= 1.0 - 0.6 * s; } /* начищенный металл гладкий, без пятен */ NORMAL = normalize(TANGENT * nq.x + BINORMAL * nq.y + NORMAL * sqrt(max(0.08, 1.0 - dot(nq, nq))));
	}
	// крупные пятна: стена не бывает одного тона
	vec3 alb = base * t * (0.80 + 0.38 * big); if (met > 0.5) { float g = dot(alb, vec3(0.2126, 0.7152, 0.0722)); alb = mix(alb, vec3(g * 1.02, g, g * 0.97), 0.85 * smoothstep(0.0, 0.12, (alb.b - alb.r) / max(g, 0.001))); } /* сталь серая, а не голубая */ ro = clamp(ro - gloss * 0.55, 0.08, 1.0);
	float ao = COLOR.a * mix(0.55, 1.0, b.w); AO = ao; AO_LIGHT_AFFECT = 0.25;
	EMISSION = vec3(0.0);
	if (em > 2.5 && em < 3.5) { EMISSION = vec3(1.0, 0.22, 0.03) * mix(5.0, 1.4, lampk) * a.a * g_expo; }
	else if (em > 4.5 && em < 5.5) { EMISSION = base * mix(4.0, 1.2, lampk) * g_expo; }
	else if (em > 1.5 && em < 2.5) { EMISSION = vec3(1.0, 0.55, 0.2) * 1.6 * lampk * g_expo; }
	else if (em > 9.5 && em < 10.5) { EMISSION = base * base * mix(2.2, 0.75, lampk) * g_expo; } // грибы и кристаллы
	else if ((em > 6.5 && em < 7.5) || (em > 10.5 && em < 11.5)) { float k = em > 9.0 ? 1.0 : g_night, p = sin(g_time * (0.9 + mt.w * 0.005) + mt.w); EMISSION = base * 3.2 * k * smoothstep(-0.2, 0.9, p) * g_expo; if (k * p < -0.15) discard; }
	else if (em > 12.5 && em < 13.5) { float p = pow(max(0.0, sin(g_time * 2.3 + mt.w + g_origin.x)), 6.0); if (p < 0.04) discard; EMISSION = base * 9.0 * p * mix(1.0, 0.35, lampk) * g_expo; } // блеснуло в траве
	else if (em > 5.5 && em < 6.5) { EMISSION = (g_sky0 * 1.5 + g_sky1 * 0.4) * 1.3; }
	ALBEDO = clamp(alb, 0.0, 0.92); ROUGHNESS = ro; METALLIC = met; SPECULAR = 0.42;
	if (room < 0.5) {
		vec3 n0 = normalize((INV_VIEW_MATRIX * vec4(Ng, 0.0)).xyz); Amb am = around(wp, n0); float up = open_up(am);
		if (g_wet > 0.01) { float w = g_wet * smoothstep(0.25, 0.7, up) * smoothstep(-0.35, 0.4, n0.y); ALBEDO *= mix(1.0, 0.64, w); ROUGHNESS = mix(ROUGHNESS, max(0.14, ROUGHNESS * 0.5), w * smoothstep(0.0, 0.8, n0.y + 0.2)); }
		float gs = max(g_snow, frost); if (gs > 0.01) { float s = smoothstep(0.40, 0.60, gs * smoothstep(0.30, 0.72, up) * smoothstep(0.34, 0.60, n0.y) + (big - 0.5) * 0.45 + (a.a - 0.5) * 0.12); ALBEDO = mix(ALBEDO, vec3(0.80, 0.84, 0.90), s); ROUGHNESS = mix(ROUGHNESS, 0.88, s); METALLIC *= 1.0 - s; NORMAL = normalize(mix(NORMAL, Ng, s * 0.75)); }
		IRRADIANCE = vec4(ambient(am, normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz)), 1.0); if (met > 0.5) { vec3 r = IRRADIANCE.rgb * 1.15; RADIANCE = vec4(mix(vec3(dot(r, vec3(0.2126, 0.7152, 0.0722))), r, 0.4), 1.0); } SPECULAR *= mix(0.12, 1.0, am.v.w); }
	if (room > 0.5) { vec3 nw = (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz; vec3 rl = room_light * (0.86 + 0.22 * nw.y); IRRADIANCE = vec4(rl, 1.0); RADIANCE = vec4(room_light * 0.7, 1.0); }
}
