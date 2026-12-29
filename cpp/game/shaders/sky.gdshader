shader_type sky;
#if CURRENT_RENDERER != RENDERER_COMPATIBILITY
render_mode use_quarter_res_pass;
#endif
// Небо: воздух из готовой картинки, солнце, луна, звёзды и объёмные облака.
global uniform float g_expo;
uniform sampler2D air : filter_linear, repeat_disable;
uniform sampler3D vapor : filter_linear, repeat_enable;
uniform vec3 sun = vec3(0.0, 1.0, 0.0); uniform vec3 moon = vec3(0.0, -1.0, 0.0); uniform vec3 sun_col = vec3(20.0); uniform vec3 up_col = vec3(0.2, 0.35, 0.7);
uniform vec4 weather = vec4(0.3, 0.0, 0.0, 0.0); // облачность, хмурость, осадки, ночь
uniform vec2 drift; uniform float moon_k = 0.0; uniform int steps = 26; // шагов по облаку
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec3 breath(vec3 d) { vec2 h = normalize(d.xz + vec2(1e-5, 0.0)), s = normalize(sun.xz + vec2(1e-5, 0.0)); float az = acos(clamp(dot(h, s), -1.0, 1.0)) / PI, el = asin(clamp(d.y, -1.0, 1.0)) / (PI * 0.5), v = 0.5 + 0.5 * sign(el) * sqrt(abs(el)); return texture(air, vec2(az, 1.0 - v)).rgb; }
const float H0 = 1100.0, H1 = 2700.0, RP = 900000.0;
float shell(float dy, float h) { float b = RP * dy; return -b + sqrt(b * b + h * (2.0 * RP + h)); }
float dens(vec3 p, float h, bool fine) {
	vec2 q = p.xz + drift; float w = texture(vapor, vec3(q / 26000.0, 0.31)).r, w2 = texture(vapor, vec3(q / 61000.0, 0.77)).r; float cov = clamp(weather.x * 1.18 - 0.10 + (w - 0.55) * 0.75 + (w2 - 0.55) * 0.45, 0.0, 1.0); if (cov <= 0.02) return 0.0;
	float top = mix(0.45, 1.0, smoothstep(0.2, 0.9, w)), prof = smoothstep(0.0, 0.10, h) * smoothstep(top, top * 0.35, h); prof = mix(prof, smoothstep(0.0, 0.08, h) * smoothstep(0.8, 0.5, h), weather.y);
	float n = texture(vapor, vec3(q.x, p.y * 1.25, q.y) / 6400.0).r; float d = clamp((n - (1.0 - cov * prof)) / max(cov, 0.05), 0.0, 1.0); if (d <= 0.0) return 0.0;
	if (fine) { float e = texture(vapor, vec3(q.x, p.y * 1.3 - TIME * 4.0, q.y) / 1500.0).g; d = clamp(d - e * 0.42 * (1.0 - d), 0.0, 1.0); } return d * mix(0.55, 1.0, h);
}
vec4 clouds(vec3 d, int N, float jit) {
	if (d.y < 0.012) return vec4(0.0); float a = shell(d.y, H0), b = shell(d.y, H1), ds = (b - a) / float(N), T = 1.0; vec3 L = vec3(0.0); float mu = dot(d, sun), hg = mix(0.0796 * (1.0 - 0.09) / pow(1.09 + 0.6 * mu, 1.5), 0.0796 * (1.0 - 0.49) / pow(1.49 - 1.4 * mu, 1.5), 0.55); vec3 sc = sun_col * mix(1.0, 0.45, weather.z), moonc = vec3(0.10, 0.13, 0.2) * moon_k; vec3 am = up_col * mix(1.15, 0.75, weather.y) + vec3(0.0022, 0.003, 0.0055) * weather.w; float dist = 0.0, wsum = 0.0; am = mix(am, vec3(dot(am, vec3(0.25, 0.6, 0.15))) * vec3(0.97, 1.0, 1.05), clamp(weather.x * 0.35 + weather.y * 0.6, 0.0, 0.92));
	for (int i = 0; i < N; i++) {
		float t = a + (float(i) + jit) * ds; vec3 p = d * t; float hh = p.y + dot(p.xz, p.xz) / (2.0 * RP), h = (hh - H0) / (H1 - H0); p.y = hh; float k = dens(p, h, true); if (k < 0.004) continue; float sig = k * 0.0105; float tau = 0.0; vec3 lp = p; vec3 ld = sun.y > -0.08 ? normalize(vec3(sun.x, max(sun.y, 0.06), sun.z)) : moon; for (int j = 1; j <= 4; j++) { float s = 70.0 * float(j * j); vec3 q = p + ld * s; tau += dens(q, (q.y - H0) / (H1 - H0), false) * 70.0 * float(2 * j - 1) * 0.0105; }
		float beer = exp(-tau) * 0.72 + exp(-tau * 0.22) * 0.28, pow_ = 1.0 - 0.75 * exp(-sig * 420.0 - tau * 0.6); vec3 S = sc * (hg * 2.4 + 0.045) * beer * pow_ + am * mix(0.42, 1.0, h) * 0.95 + moonc * beer; float st = exp(-sig * ds); L += T * (1.0 - st) * S; dist += T * (1.0 - st) * t; wsum += T * (1.0 - st); T *= st; if (T < 0.02) break;
	}
	float al = 1.0 - T; if (al < 0.001) return vec4(0.0); dist /= max(wsum, 1e-4); float far = 1.0 - exp(-dist / 52000.0); L = mix(L, breath(vec3(d.x, max(d.y, 0.02), d.z)) * al, far); float edge = smoothstep(0.012, 0.06, d.y); return vec4(L, al) * edge;
}
void sky() {
	vec3 d = EYEDIR;
#if CURRENT_RENDERER != RENDERER_COMPATIBILITY
#if CURRENT_RENDERER == RENDERER_MOBILE
	// у телефона в маленьком кадре на прозрачность два бита: пишем яркость облака, его густоту и теплоту цвета
	if (AT_QUARTER_RES_PASS) { vec4 c = clouds(d, steps, fract(52.9829189 * fract(dot(FRAGCOORD.xy, vec2(0.06711056, 0.00583715))))); vec3 p = c.rgb * g_expo; float l = p.r + p.b; COLOR = 2.0 * vec3(sqrt(clamp(l * 0.25, 0.0, 1.0)), c.a, l > 1e-4 ? p.r / l : 0.5); ALPHA = 1.0; }
#else
	if (AT_QUARTER_RES_PASS) { vec4 c = clouds(d, steps, fract(52.9829189 * fract(dot(FRAGCOORD.xy, vec2(0.06711056, 0.00583715))))); COLOR = c.rgb; ALPHA = c.a; }
#endif
	else
#endif
{
		vec3 c = breath(d) + mix(vec3(0.0050, 0.0068, 0.0110), vec3(0.0022, 0.0034, 0.0070), smoothstep(0.0, 0.5, d.y)) * weather.w * (1.0 - 0.6 * weather.y); c = mix(c, vec3(dot(c, vec3(0.25, 0.6, 0.15))) * vec3(0.97, 1.0, 1.05), 0.75 * weather.y); vec4 k;
		if (AT_CUBEMAP_PASS) k = clouds(d, 7, 0.5);
		else {
			
#if CURRENT_RENDERER == RENDERER_MOBILE
			vec3 q = QUARTER_RES_COLOR.rgb * 0.5; float l = q.r * q.r * 4.0; k = vec4(l * q.b, l * (0.5 - 0.15 * max(q.b - 0.5, 0.0)), l * (1.0 - q.b), q.g); k.rgb /= g_expo;
#elif CURRENT_RENDERER != RENDERER_COMPATIBILITY
			k = QUARTER_RES_COLOR;
#else
			k = clouds(d, 4, 0.5);
#endif
			 if (d.y > -0.02) { float x = acos(clamp(dot(d, sun), -1.0, 1.0)), disk = smoothstep(0.0056, 0.0048, x) * (0.55 + 0.45 * sqrt(max(0.0, 1.0 - x * x / 3.1e-5))); c += sun_col * disk * 26.0 + sun_col * 0.05 * exp(-x * 38.0);
				if (weather.w > 0.01) { vec3 g = d * 210.0, q = floor(g); float r = hash(q); vec2 o = vec2(hash(q + 7.1), hash(q + 3.7)) * 0.5 + 0.25; vec3 u = normalize(cross(d, vec3(0.31, 0.9, 0.2))), v = cross(u, d); vec3 cc = (q + 0.5) / 210.0; float l = length(d - normalize(cc + (u * (o.x - 0.5) + v * (o.y - 0.5)) / 420.0)) * 1000.0; float br = step(0.992, r) * (0.25 + 1.6 * pow(hash(q + 11.3), 7.0)); c += mix(vec3(1.0, 0.82, 0.62), vec3(0.7, 0.82, 1.0), hash(q + 5.0)) * br * smoothstep(1.5, 0.25, l) * (0.75 + 0.25 * sin(TIME * (2.0 + 4.0 * o.x) + r * 90.0)) * weather.w * smoothstep(0.0, 0.25, d.y) * 0.05;
					float band = texture(vapor, vec3(d.xz * 0.8, d.y * 0.5 + 0.3)).r; vec3 mw = normalize(vec3(0.5, 0.35, 0.8)); float m = exp(-pow(dot(d, mw) * 4.2, 2.0)); c += vec3(0.0016, 0.0018, 0.0026) * m * smoothstep(0.35, 0.9, band) * weather.w * smoothstep(0.0, 0.3, d.y); }
				float y = acos(clamp(dot(d, moon), -1.0, 1.0)); if (y < 0.03 && moon.y > -0.05) { float dk = smoothstep(0.0125, 0.0117, y); vec3 u = normalize(cross(moon, vec3(0.0, 1.0, 0.1))), v = cross(u, moon); vec2 p = vec2(dot(d, u), dot(d, v)) / 0.012; vec3 n = vec3(p, sqrt(max(0.0, 1.0 - dot(p, p)))); float mar = texture(vapor, vec3(p * 0.22 + 0.4, 0.5)).r; float lit = clamp(dot(normalize(vec3(dot(sun, u), dot(sun, v), -dot(sun, moon))), n) * 1.6 + 0.06, 0.02, 1.0); c = mix(c, vec3(0.62, 0.64, 0.66) * mix(0.55, 1.1, smoothstep(0.25, 0.75, mar)) * lit * mix(0.30, 0.9, 1.0 - weather.w) + c * 0.3, dk); c += vec3(0.02, 0.025, 0.035) * exp(-y * 90.0) * weather.w; } }
		}
		COLOR = (c * (1.0 - k.a) + k.rgb) * g_expo;
	}
}
