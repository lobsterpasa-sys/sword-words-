#include "common.gdshaderinc"
// Земля: трава, лес, тропы, песок, снег и скалы из сканов; оттенок — от климата страны.
uniform vec2 morph;
uniform sampler2DArray tex_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2DArray tex_b : hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
// что лежит на земле: булыжник, утоптанная земля, плиты, пашня — три карты вокруг игрока
uniform sampler2D paint0 : filter_linear_mipmap, repeat_disable, hint_default_black;
uniform sampler2D paint1 : filter_linear_mipmap, repeat_disable, hint_default_black;
uniform sampler2D paint2 : filter_linear_mipmap, repeat_disable, hint_default_black;
uniform sampler2D crop1 : source_color, filter_linear_mipmap, repeat_disable, hint_default_black; uniform sampler2D crop2 : source_color, filter_linear_mipmap, repeat_disable, hint_default_black;
uniform vec3 prect0; uniform vec3 prect1; uniform vec3 prect2;
uniform vec3 soil_col = vec3(0.105, 0.066, 0.036);
uniform vec3 ground_col[5];
varying vec3 wp; varying vec3 tint; varying vec4 mx; varying float des; varying float skirt;
#ifdef HOLES
varying vec2 lp; // место на плитке: здесь земля прорезана — вход в пещеру или колодец света
instance uniform vec4 cut0 = vec4(0.0, 0.0, -1.0, -1.0); instance uniform vec4 cut1 = vec4(0.0, 0.0, -1.0, -1.0); instance uniform vec4 cut2 = vec4(0.0, 0.0, -1.0, -1.0); instance uniform vec4 cut3 = vec4(0.0, 0.0, -1.0, -1.0); instance uniform vec4 turn = vec4(0.0);
bool gone(vec4 c, float r) { vec2 d = lp - c.xy; return abs(d.x * cos(r) - d.y * sin(r)) < c.z && abs(d.x * sin(r) + d.y * cos(r)) < c.w; }
#endif
const float SZ[16] = { 2.048, 2.048, 1.28, 1.28, 2.048, 2.048, 2.048, 1.6, 8.0, 2.048, 4.0, 2.56, 2.0, 2.048, 2.048, 2.048 };
const vec3 MEAN[16] = { vec3(0.292,0.2486,0.1198), vec3(0.3199,0.236,0.1062), vec3(0.1388,0.0996,0.0376), vec3(0.1981,0.1183,0.0459), vec3(0.4735,0.264,0.129), vec3(0.299,0.2238,0.1513), vec3(0.0986,0.0514,0.0217), vec3(0.3818,0.3063,0.1623), vec3(0.2276,0.174,0.1098), vec3(0.3789,0.3784,0.3885), vec3(0.2326,0.1455,0.0839), vec3(0.2129,0.0918,0.0341), vec3(0.3816,0.2559,0.1476), vec3(0.3021,0.2753,0.2313), vec3(0.1993,0.1972,0.172), vec3(0.4255,0.3041,0.2019) };
struct Layer { vec3 c; float h; vec3 n; float r; float ao; };
void vertex() {
#ifdef HOLES
	lp = VERTEX.xz;
#endif
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; float d = distance(wp.xz, g_eye.xz), m = smoothstep(morph.x, morph.y, d); float h = mix(VERTEX.y, UV.x, m); skirt = UV.y; float cell = morph.x;
	VERTEX.y = h - (skirt > 0.5 ? cell * 0.02 + 1.0 : 0.0); wp.y = h; tint = COLOR.rgb * COLOR.rgb; des = COLOR.a; mx = CUSTOM0;
}
// один скан в двух масштабах: повтор рисунка не бросается в глаза
Layer smp(int l, vec2 p, float far) {
	Layer o; vec2 u = p / SZ[l]; vec4 a = texture(tex_a, vec3(u, float(l))), b = texture(tex_b, vec3(u, float(l))); vec2 q = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) / (SZ[l] * 3.7); vec4 c = texture(tex_a, vec3(q, float(l)));
	o.c = a.rgb * 2.0 * mix(vec3(1.0), c.rgb * 2.0, 0.55); o.h = a.a * 0.7 + c.a * 0.3; o.n = vec3(b.xy * 2.0 - 1.0, 1.0); o.r = b.z; o.ao = b.w; return o;
}
// то же вблизи, с настоящим рельефом: булыжник и плиты выпуклые
Layer smpd(int l, vec2 p, vec3 V, float up, float depth, float dist) {
	Layer o; vec2 u0 = p / SZ[l], dx = dFdx(u0), dy = dFdy(u0), u = relief(tex_a, u0, float(l), V.xz / max(up, 0.22) * depth / SZ[l], dx, dy, dist); vec4 a = textureGrad(tex_a, vec3(u, float(l)), dx, dy), b = textureGrad(tex_b, vec3(u, float(l)), dx, dy); vec2 q = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) / (SZ[l] * 3.7); vec4 c = texture(tex_a, vec3(q, float(l)));
	vec3 sw = sunward(); float sh = nook(tex_a, u, float(l), a.a, sw.xz / max(sw.y, 0.25) * depth / SZ[l], dx, dy, dist);
	o.c = a.rgb * 2.0 * mix(vec3(1.0), c.rgb * 2.0, 0.55) * sh; o.h = a.a * 0.7 + c.a * 0.3; o.n = vec3(b.xy * 2.0 - 1.0, 1.0); o.r = b.z; o.ao = b.w; return o;
}
vec4 tri(sampler2DArray t, vec3 q, vec3 w) { vec4 o = vec4(0.0); if (w.x > 0.03) o += texture(t, vec3(q.z, -q.y, 10.0)) * w.x; if (w.z > 0.03) o += texture(t, vec3(q.x, -q.y, 10.0)) * w.z; if (w.y > 0.03) o += texture(t, vec3(q.x, q.z, 10.0)) * w.y; return o / (step(0.03, w.x) * w.x + step(0.03, w.y) * w.y + step(0.03, w.z) * w.z); } // скала с трёх сторон
Layer mixl(Layer a, Layer b, float k) { // стык по высоте: камни торчат из земли, земля лежит в щелях
	float e = 0.22, ha = a.h + (1.0 - k) * 1.4, hb = b.h + k * 1.4, m = max(ha, hb) - e, x = max(ha - m, 0.0), y = max(hb - m, 0.0), t = y / (x + y + 1e-5); t = k < 0.002 ? 0.0 : k > 0.998 ? 1.0 : t;
	Layer o; o.c = mix(a.c, b.c, t); o.h = mix(a.h, b.h, t); o.n = mix(a.n, b.n, t); o.r = mix(a.r, b.r, t); o.ao = mix(a.ao, b.ao, t); return o;
}
uniform vec3 lawn = vec3(30.0, 100.0, 0.0); // откуда и докуда редеет трава, и насколько она редка вблизи
float rim(vec2 u) { vec2 e = min(u, 1.0 - u); return smoothstep(0.004, 0.05, min(e.x, e.y)); }
vec4 crop(vec2 p) { vec2 a = (p - prect2.xy) * prect2.z, b = (p - prect1.xy) * prect1.z; vec4 m = texture(crop2, a) * rim(a) * step(1e-6, prect2.z); return mix(m, texture(crop1, b), rim(b) * step(1e-6, prect1.z)); }
vec4 paint(vec2 p) {
	vec2 a = (p - prect2.xy) * prect2.z, b = (p - prect1.xy) * prect1.z, c = (p - prect0.xy) * prect0.z; vec4 m = texture(paint2, a) * rim(a) * step(1e-6, prect2.z);
	float kb = rim(b) * step(1e-6, prect1.z), kc = rim(c) * step(1e-6, prect0.z); m = mix(m, texture(paint1, b), kb); return mix(m, texture(paint0, c), kc);
}
vec2 gully(float c, float hy, float y) { return vec2(vnoise(vec2(c * 0.052, hy)) * 0.6 + vnoise(vec2(c * 0.135 + 31.0, y * 0.017)) * 0.4, vnoise(vec2(c * 0.052 + 0.35, hy)) - vnoise(vec2(c * 0.052 - 0.35, hy))); } // промоины на дальних склонах: тень и наклон
void fragment() {
#ifdef HOLES
	if (gone(cut0, turn.x) || gone(cut1, turn.y) || gone(cut2, turn.z) || gone(cut3, turn.w)) discard;
#endif
	vec3 Nw = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz); vec2 p = wp.xz + g_origin; float dist = distance(wp, g_eye), n1 = fbm(p * 0.07), n2 = fbm(p * 0.31 + 3.7);
	float dirt = mx.y, snow = mx.z, forest = mx.w;
	Layer L = smp(0, p, dist); L.c *= tint * 1.05;
	float dry = smoothstep(0.52, 0.72, n1) * 0.8; if (dry > 0.01) { Layer g = smp(1, p, dist); g.c *= tint * vec3(1.18, 1.05, 0.8); L = mixl(L, g, dry); }
	L.c *= mix(vec3(1.0), vec3(0.60, 0.73, 0.44), max(lawn.z, smoothstep(lawn.x, lawn.y, dist)) * (1.0 - snow)); // где травинок уже не видно или они редки, луг остаётся таким же тёмным и густым
	float wood = smoothstep(0.25, 0.75, forest + (n2 - 0.5) * 0.7); if (wood > 0.01) { Layer g = smp(2, p, dist); g.c *= mix(MEAN[2], tint, 0.5) * 1.45; L = mixl(L, g, wood * 0.9); }
	float sand = max(des, smoothstep(0.4, 0.8, dirt)); if (sand > 0.01) { Layer g = smp(7, p, dist); g.c *= tint; L = mixl(L, g, sand); }
	// дороги, дворы, мостовые, пашня
	vec4 m = paint(p); vec3 ve = normalize(g_eye - wp); float vu = dot(ve, Nw);
	if (m.r + m.g + m.b + m.a > 0.01) {
		float j = (n2 - 0.5) * 0.7, st = smoothstep(0.5, 0.74, Nw.y);
		float wa = smoothstep(0.28, 0.55, m.a) * st, wd = smoothstep(0.36, 0.62, m.g + j * m.g * (1.0 - m.g) * 4.0) * st, wc = smoothstep(0.40, 0.60, m.r + j * m.r * (1.0 - m.r) * 3.0) * st, wf = smoothstep(0.42, 0.58, m.b + j * m.b * (1.0 - m.b) * 1.5) * st;
		if (wa > 0.0) { Layer g = smp(6, p, dist); g.c *= soil_col * (0.75 + 0.5 * m.a); L = mixl(L, g, wa); vec4 cr = crop(p); float ck = cr.a * smoothstep(60.0, 125.0, dist) * smoothstep(0.1, 0.4, m.a) * (1.0 - snow); if (ck > 0.005) { L.c = mix(L.c, cr.rgb * (0.78 + 0.44 * n2) * mix(0.85, 1.12, L.h), ck); L.n = mix(L.n, vec3(0.0, 0.0, 1.0), ck); L.r = mix(L.r, 0.95, ck); L.ao = mix(L.ao, 1.0, ck); } }
		if (wd > 0.0) { Layer g = smp(5, p, dist), q = smp(4, p, dist); g = mixl(q, g, smoothstep(0.35, 0.7, n1)); g.c *= ground_col[0]; L = mixl(L, g, wd); }
		if (wc > 0.0) { Layer g = smpd(13, p, ve, vu, 0.055, dist); g.c *= mix(ground_col[1], ground_col[2], n1) * mix(0.55, 1.10, smoothstep(0.18, 0.62, g.h)); L = mixl(L, g, wc); }
		if (wf > 0.0) { Layer g = smpd(14, p, ve, vu, 0.030, dist); g.c *= mix(ground_col[3], ground_col[4], n1) * mix(0.62, 1.08, smoothstep(0.15, 0.55, g.h)); L = mixl(L, g, wf); }
	}
	Amb am = around(wp, Nw); float up = open_up(am), trod = max(m.r, max(m.g, max(m.b, m.a * 0.35)));
	if (g_snow > 0.01) { float fall = smoothstep(0.42, 0.62, g_snow * smoothstep(0.28, 0.70, up) - trod * (0.30 + 0.42 * n2) + (n2 - 0.5) * 0.35 + (L.h - 0.5) * 0.18); snow = max(snow, fall * smoothstep(0.52, 0.72, Nw.y)); }
	if (snow > 0.01) { snow = smoothstep(0.02, 0.84, snow); Layer g = smp(9, p, dist); g.c = clamp(g.c, 0.90, 1.08) * vec3(0.86, 0.89, 0.94); g.ao = mix(1.0, g.ao, 0.25); g.n.xy *= 0.55; L = mixl(L, g, snow); }
	vec3 nw = Nw; float rk = smoothstep(0.80, 0.70, Nw.y + (n2 - 0.5) * 0.12);
	nw = normalize(vec3(Nw.x + L.n.x * 0.9, Nw.y, Nw.z - L.n.y * 0.9));
	if (rk > 0.0) { // отвес: рисунок ложится с двух сторон
		vec3 w = pow(abs(Nw), vec3(4.0)); w /= w.x + w.y + w.z; float far = smoothstep(18.0, 130.0, dist), fold = fbm(p * 0.017 + 9.0); // рисунок гнётся вместе со складками, поэтому повтор не виден
		vec3 q = vec3(p.x, wp.y, p.y) + vec3(n1 - 0.5, (fold - 0.5) * 3.0, n2 - 0.5) * 4.6, q1 = q * 0.25, q2 = vec3(q.x * 0.8 - q.z * 0.6, q.y, q.x * 0.6 + q.z * 0.8) * 0.059, q3 = q.zyx * 0.0147; vec4 a = tri(tex_a, q1, w), c = tri(tex_a, q2, w), e = tri(tex_a, q3, w), b = mix(tri(tex_b, q1, w), tri(tex_b, q2, w), far * 0.8);
		float mid = smoothstep(140.0, 620.0, dist), bed = vnoise(vec2(wp.y * 0.42 + fold * 9.0, fold * 5.0)), vein = vnoise(vec2(wp.y * 1.7 + fold * 21.0, 3.0)); // пласты видны вблизи; вдали их сменяют крупные складки и промоины
		float big = vnoise(vec2(wp.y * 0.021 + fold * 5.0, fold * 4.0 + 7.0)), run = 0.5, sx = smoothstep(0.25, 0.75, w.x / (w.x + w.z + 1e-4)); vec2 cut = vec2(0.0); // промоины: на склонах к востоку и западу считаем вдоль z, на прочих — вдоль x
		if (mid > 0.0) { vec2 cs = p + (fold - 0.5) * 46.0, gx = vec2(0.0), gz = vec2(0.0); float hy = wp.y * 0.0075 + fold * 3.0; if (sx < 1.0) gx = gully(cs.x, hy, wp.y); if (sx > 0.0) gz = gully(cs.y, hy, wp.y); run = mix(gx.x, gz.x, sx); cut = vec2(gx.y * (1.0 - sx), gz.y * sx); }
		float relief = mix(0.72 + 0.42 * bed + 0.16 * vein, 0.60 + 0.34 * big + 0.62 * run, mid), hue = fbm(p * 0.0041 + 2.0); vec3 rc = mix(vec3(0.24, 0.215, 0.185), tint, 0.35) * 2.0 * mix(a.rgb, c.rgb, far * 0.75) * mix(vec3(1.0), c.rgb * 2.0, 0.5 - 0.3 * far) * mix(vec3(1.0), e.rgb * 2.0, 0.75) * relief * mix(vec3(1.0), mix(vec3(0.90, 0.96, 1.06), vec3(1.10, 1.00, 0.86), smoothstep(0.35, 0.65, hue)), 0.6 * mid + 0.25);
		rc = mix(rc, tint * vec3(0.62, 0.74, 0.46), mid * (1.0 - snow) * smoothstep(0.50, 0.72, Nw.y + (big - 0.5) * 0.30 + (run - 0.5) * 0.22) * 0.75); // уступы зарастают травой
		vec2 bn = b.xy * 2.0 - 1.0; vec3 rn = normalize(Nw + vec3(bn.x * w.z + bn.x * w.y, bn.y * (w.x + w.z), bn.x * w.x - bn.y * w.y) * mix(1.0, 1.5, far) + vec3(cut.x, 0.0, cut.y) * 0.9 * mid);
		L.c = mix(L.c, rc, rk); nw = normalize(mix(nw, rn, rk)); L.r = mix(L.r, b.z, rk); L.ao = mix(L.ao, b.w, rk);
	}
	float edge = smoothstep(0.55, 0.05, wp.y); L.c *= mix(1.0, 0.5, edge); L.r = mix(L.r, 0.35, edge); // мокрая кромка
	if (g_wet > 0.01) { // мокро: земля темнеет, в низинках дорог стоят лужи
		float w = g_wet * smoothstep(0.25, 0.7, up) * (1.0 - snow), pud = w * smoothstep(0.35, 0.8, trod) * smoothstep(0.60, 0.68, n2 * 0.62 + (1.0 - L.h) * 0.42) * smoothstep(0.94, 0.985, Nw.y); L.c *= mix(1.0, 0.62, w); L.r = mix(L.r, max(0.3, L.r * 0.62), w); L.c = mix(L.c, L.c * 0.45, pud); L.r = mix(L.r, 0.04, pud); nw = normalize(mix(nw, Nw, pud)); L.ao = mix(L.ao, 1.0, pud);
	}
	ALBEDO = clamp(L.c, 0.0, 0.9); ROUGHNESS = clamp(L.r, 0.04, 1.0); AO = L.ao; AO_LIGHT_AFFECT = 0.2; NORMAL = normalize((VIEW_MATRIX * vec4(nw, 0.0)).xyz); IRRADIANCE = vec4(ambient(am, nw) * (1.0 - 0.38 * smoothstep(0.3, 0.9, forest)), 1.0); SPECULAR = 0.3 * mix(0.15, 1.0, am.v.w);
}
