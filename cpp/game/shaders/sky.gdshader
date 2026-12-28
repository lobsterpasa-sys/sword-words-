shader_type sky;
// Небо: рассеяние света в воздухе, солнце, облака, звёзды.
uniform float cover = 0.42;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ns(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fb(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += ns(p) * a; p = p * 2.07 + 3.1; a *= 0.5; } return s; }
const float RE = 6360e3, RA = 6420e3; const vec3 BR = vec3(5.8e-6, 13.5e-6, 33.1e-6); const float BM = 9e-6;
vec3 air(vec3 d, vec3 s, out vec3 ext) {
	vec3 o = vec3(0.0, RE + 200.0, 0.0); float b = dot(o, d), c = dot(o, o) - RA * RA, t = -b + sqrt(max(0.0, b * b - c)); float g = b * b - dot(o, o) + RE * RE; if (d.y < 0.0 && g > 0.0) t = min(t, -b - sqrt(g));
	const int NS = 12; float ds = t / float(NS); vec3 R = vec3(0.0), M = vec3(0.0); float dr = 0.0, dm = 0.0;
	for (int i = 0; i < NS; i++) { vec3 p = o + d * (float(i) + 0.5) * ds; float h = length(p) - RE, hr = exp(-h / 8000.0) * ds, hm = exp(-h / 1200.0) * ds; dr += hr; dm += hm; float b2 = dot(p, s), t2 = -b2 + sqrt(max(0.0, b2 * b2 - dot(p, p) + RA * RA)), e = t2 / 5.0, lr = 0.0, lm = 0.0; bool dark = false; for (int j = 0; j < 5; j++) { vec3 q = p + s * (float(j) + 0.5) * e; float k = length(q) - RE; if (k < 0.0) { dark = true; break; } lr += exp(-k / 8000.0) * e; lm += exp(-k / 1200.0) * e; } if (dark) continue; vec3 a = exp(-(BR * (dr + lr) + BM * 1.1 * (dm + lm))); R += a * hr; M += a * hm; }
	float mu = dot(d, s), pr = 3.0 / (16.0 * PI) * (1.0 + mu * mu), G = 0.76, pm = 3.0 / (8.0 * PI) * ((1.0 - G * G) * (1.0 + mu * mu)) / ((2.0 + G * G) * pow(1.0 + G * G - 2.0 * G * mu, 1.5)); ext = exp(-(BR * dr + BM * 1.1 * dm)); return (R * BR * pr + M * BM * pm) * 22.0;
}
void sky() {
	vec3 s = LIGHT0_DIRECTION, d = EYEDIR; vec3 e; vec3 h = normalize(vec3(d.x, max(d.y, 0.0), d.z)); vec3 c = air(h, s, e); float day = smoothstep(-0.12, 0.15, s.y);
	c += vec3(0.0012, 0.0018, 0.0035) * (1.0 - day);
	if (d.y > 0.0 && !AT_CUBEMAP_PASS) { float a = max(0.0, 1.0 - acos(clamp(dot(d, s), -1.0, 1.0)) / 0.0075); c += e * smoothstep(0.0, 0.25, a) * 60.0; }
	if (d.y < 0.02) c = mix(c, c * vec3(0.5, 0.48, 0.42), smoothstep(0.02, -0.12, d.y));
	if (d.y > 0.0) { // облака: слой на высоте, подсвеченный солнцем
		vec2 p = d.xz / (d.y + 0.09) * 1.35 + TIME * 0.0012; float n = fb(vec3(p, 0.7)), m = fb(vec3(p * 2.7 + 5.0, 1.9)); float k = smoothstep(1.0 - cover - 0.36, 1.0 - cover + 0.05, n * 0.82 + m * 0.30) * smoothstep(0.0, 0.14, d.y);
		if (k > 0.0) { float sh = fb(vec3(p + s.xz * 0.16, 0.7)); vec3 se; vec3 sc = air(normalize(s + vec3(0.0, 0.02, 0.0)), s, se); vec3 sunc = se * 1.05; float th = clamp((n - sh) * 2.6 + 0.58, 0.12, 1.0); vec3 am = c * 0.8 + vec3(0.05) * day; float sil = pow(max(dot(d, s), 0.0), 8.0) * (1.0 - k) * 1.6; vec3 cl = sunc * (th * 0.92 + sil) + am; c = mix(c, cl, k * 0.93); }
	}
	if (day < 0.6 && d.y > 0.0) { vec3 q = floor(d * 260.0); float r = hash(q); c += vec3(0.9, 0.95, 1.0) * step(0.9985, r) * smoothstep(0.7, 0.0, length(fract(d * 260.0) - 0.5) * 1.5) * (1.0 - day) * smoothstep(0.0, 0.3, d.y) * 0.8; }
	COLOR = c;
}
