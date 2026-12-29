// Ткань ложится на тело: считается один раз при печке, в игру идут готовые складки.
// g++ -O3 -march=native -fopenmp drape.cpp -o drape ; drape <вход> <выход>
// Вход: параметры, тела-препятствия (треугольники), частицы, связи, притяжения (пояс, ворот).
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
struct V3 { float x = 0, y = 0, z = 0; V3() {} V3(float a, float b, float c) : x(a), y(b), z(c) {} V3 operator+(V3 o) const { return { x + o.x, y + o.y, z + o.z }; } V3 operator-(V3 o) const { return { x - o.x, y - o.y, z - o.z }; } V3 operator*(float k) const { return { x * k, y * k, z * k }; } void operator+=(V3 o) { x += o.x; y += o.y; z += o.z; } void operator-=(V3 o) { x -= o.x; y -= o.y; z -= o.z; } };
static float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; } static V3 cross(V3 a, V3 b) { return { a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x }; } static float len(V3 a) { return std::sqrt(dot(a, a)); } static V3 unit(V3 a) { const float l = len(a); return l > 1e-12f ? a * (1 / l) : V3(0, 1, 0); }
template <class T> static std::vector<T> rd(FILE *f, size_t n) { std::vector<T> a(n); if (n && fread(a.data(), sizeof(T), n, f) != n) { fprintf(stderr, "файл короче, чем нужно\n"); exit(1); } return a; }
static int ri(FILE *f) { return rd<int32_t>(f, 1)[0]; }

/** Расстояние до поверхности тела на решётке: внутри отрицательное. */
struct Field {
	V3 o; float h = 0.008f; int nx = 0, ny = 0, nz = 0; std::vector<float> d;
	static float tri(V3 p, V3 a, V3 b, V3 c, V3 &q, int &part) { // ближайшая точка треугольника
		const V3 ab = b - a, ac = c - a, ap = p - a; const float d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) { q = a; part = 0; return len(p - q); } const V3 bp = p - b; const float d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) { q = b; part = 1; return len(p - q); } const float vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { q = a + ab * (d1 / (d1 - d3)); part = 3; return len(p - q); }
		const V3 cp = p - c; const float d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) { q = c; part = 2; return len(p - q); } const float vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { q = a + ac * (d2 / (d2 - d6)); part = 5; return len(p - q); } const float va = d3 * d6 - d5 * d4; if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) { q = b + (c - b) * ((d4 - d3) / ((d4 - d3) + (d5 - d6))); part = 4; return len(p - q); }
		const float k = 1 / (va + vb + vc); q = a + ab * (vb * k) + ac * (vc * k); part = 6; return len(p - q);
	}
	void build(const std::vector<std::vector<V3>> &VS, const std::vector<std::vector<int32_t>> &TS, const std::vector<float> &th, float band) {
		V3 lo(1e9f, 1e9f, 1e9f), hi(-1e9f, -1e9f, -1e9f); for (auto &V : VS) for (V3 p : V) { lo = { std::min(lo.x, p.x), std::min(lo.y, p.y), std::min(lo.z, p.z) }; hi = { std::max(hi.x, p.x), std::max(hi.y, p.y), std::max(hi.z, p.z) }; } const float m = band + 3 * h; o = lo - V3(m, m, m); nx = int((hi.x - lo.x + 2 * m) / h) + 2; ny = int((hi.y - lo.y + 2 * m) / h) + 2; nz = int((hi.z - lo.z + 2 * m) / h) + 2; d.assign(size_t(nx) * ny * nz, 1e9f);
		for (size_t s = 0; s < VS.size(); s++) { const auto &V = VS[s]; const auto &T = TS[s]; std::vector<V3> vn(V.size()); std::vector<V3> fn(T.size() / 3); std::vector<std::pair<int64_t, int>> E; std::vector<float> D(d.size(), 1e9f); std::vector<int8_t> sg(d.size(), 1);
			for (size_t t = 0; t < fn.size(); t++) { const int a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2]; const V3 n = unit(cross(V[b] - V[a], V[c] - V[a])); fn[t] = n; const auto ang = [&](V3 p, V3 q, V3 r) { return std::acos(std::max(-1.f, std::min(1.f, dot(unit(q - p), unit(r - p))))); }; vn[a] += n * ang(V[a], V[b], V[c]); vn[b] += n * ang(V[b], V[c], V[a]); vn[c] += n * ang(V[c], V[a], V[b]); for (int e = 0; e < 3; e++) { int64_t p = T[t * 3 + e], q = T[t * 3 + (e + 1) % 3]; if (p > q) std::swap(p, q); E.push_back({ (p << 32) | q, int(t) }); } }
			std::sort(E.begin(), E.end()); const auto edgeN = [&](int p, int q, int t) { if (p > q) std::swap(p, q); const int64_t k = (int64_t(p) << 32) | q; auto it = std::lower_bound(E.begin(), E.end(), std::make_pair(k, -1)); V3 n; for (; it != E.end() && it->first == k; ++it) n += fn[it->second]; return dot(n, n) > 1e-9f ? n : fn[t]; };
			for (size_t t = 0; t < fn.size(); t++) { const int I[3] = { T[t * 3], T[t * 3 + 1], T[t * 3 + 2] }; const V3 a = V[I[0]], b = V[I[1]], c = V[I[2]]; const auto cl = [&](float v, int n) { return std::max(0, std::min(n - 1, int(v))); }; const int x0 = cl((std::min({ a.x, b.x, c.x }) - band - o.x) / h, nx), x1 = cl((std::max({ a.x, b.x, c.x }) + band - o.x) / h + 1, nx), y0 = cl((std::min({ a.y, b.y, c.y }) - band - o.y) / h, ny), y1 = cl((std::max({ a.y, b.y, c.y }) + band - o.y) / h + 1, ny), z0 = cl((std::min({ a.z, b.z, c.z }) - band - o.z) / h, nz), z1 = cl((std::max({ a.z, b.z, c.z }) + band - o.z) / h + 1, nz);
				for (int k = z0; k <= z1; k++) for (int j = y0; j <= y1; j++) for (int i = x0; i <= x1; i++) { const V3 p(o.x + i * h, o.y + j * h, o.z + k * h); if (std::fabs(dot(p - a, fn[t])) > band) continue; V3 q; int part; const float e = tri(p, a, b, c, q, part); const size_t at = (size_t(k) * ny + j) * nx + i; if (e > D[at] + 1e-6f) continue; const V3 n = part == 6 ? fn[t] : part < 3 ? vn[I[part]] : part == 3 ? edgeN(I[0], I[1], int(t)) : part == 4 ? edgeN(I[1], I[2], int(t)) : edgeN(I[2], I[0], int(t)); const float w = dot(p - q, n); if (e < D[at] - 1e-6f || w > 0) { D[at] = e; sg[at] = w >= 0 ? 1 : -1; } } }
			// вдали от поверхности: снаружи — плюс, запертое внутри — минус
			std::vector<uint8_t> out(d.size(), 0); std::vector<size_t> Q{ 0 }; out[0] = 1; for (size_t q = 0; q < Q.size(); q++) { const size_t c = Q[q]; const int i = int(c % nx), j = int(c / nx % ny), k = int(c / nx / ny); const auto go = [&](int a, int b, int e) { if (a < 0 || b < 0 || e < 0 || a >= nx || b >= ny || e >= nz) return; const size_t w = (size_t(e) * ny + b) * nx + a; if (out[w] || (D[w] < 1e8f && (sg[w] < 0 || D[w] < h * .75f))) return; out[w] = 1; Q.push_back(w); }; go(i + 1, j, k); go(i - 1, j, k); go(i, j + 1, k); go(i, j - 1, k); go(i, j, k + 1); go(i, j, k - 1); }
			for (size_t i = 0; i < d.size(); i++) { const float e = D[i] < 1e8f ? D[i] * sg[i] : out[i] ? band : -band; d[i] = std::min(d[i], e - th[s]); } }
	}
	float at(V3 p, V3 &n) const { const float fx = (p.x - o.x) / h, fy = (p.y - o.y) / h, fz = (p.z - o.z) / h; const int i = int(fx), j = int(fy), k = int(fz); if (fx < 1 || fy < 1 || fz < 1 || i >= nx - 2 || j >= ny - 2 || k >= nz - 2) return 1; const float u = fx - i, v = fy - j, w = fz - k; const size_t c = (size_t(k) * ny + j) * nx + i, X = 1, Y = nx, Z = size_t(nx) * ny; const float a = d[c], b = d[c + X], e = d[c + Y], f = d[c + X + Y], g = d[c + Z], q = d[c + X + Z], r = d[c + Y + Z], s = d[c + X + Y + Z];
		const float ab = a + (b - a) * u, ef = e + (f - e) * u, gq = g + (q - g) * u, rs = r + (s - r) * u, l = ab + (ef - ab) * v, m = gq + (rs - gq) * v; n = unit({ ((b - a) * (1 - v) + (f - e) * v) * (1 - w) + ((q - g) * (1 - v) + (s - r) * v) * w, (ef - ab) * (1 - w) + (rs - gq) * w, m - l }); return l + (m - l) * w; }
};
struct Link { int32_t a, b; float L, C; }; struct Pin { int32_t i; float x, y, z, C, t0, t1; };
int main(int n, char **a) {
	if (n < 3) return 1; FILE *f = fopen(a[1], "rb"); if (!f) return 1; const std::vector<float> P = rd<float>(f, 12); const int steps = int(P[0]), subs = int(P[1]); const float g = P[2], damp = P[3], fric = P[4], rad = P[5], air = P[6], ground = P[7];
	const int nb = ri(f); std::vector<std::vector<V3>> VS(nb); std::vector<std::vector<int32_t>> TS(nb); std::vector<float> th(nb); for (int i = 0; i < nb; i++) { const int v = ri(f), t = ri(f); th[i] = rd<float>(f, 1)[0]; VS[i] = rd<V3>(f, v); TS[i] = rd<int32_t>(f, size_t(t) * 3); }
	const int N = ri(f); std::vector<V3> x = rd<V3>(f, N); std::vector<float> w = rd<float>(f, N); const int nl = ri(f); std::vector<Link> L = rd<Link>(f, nl); const int np = ri(f); std::vector<Pin> pins = rd<Pin>(f, np); fclose(f);
	Field F; F.build(VS, TS, th, .05f); std::vector<V3> v(N), p(N), x0 = x; const float dt = 1.f / 60 / subs, idt2 = 1 / (dt * dt); std::vector<int> near; std::vector<int32_t> head, next(N);
	// соседи по ткани не отталкиваются: помним исходное расстояние
	const int HS = 1 << 17; head.assign(HS, -1); const float cell = rad * 1.05f; const auto key = [&](int i, int j, int k) { return int((uint32_t(i) * 73856093u ^ uint32_t(j) * 19349663u ^ uint32_t(k) * 83492791u) & (HS - 1)); }; std::vector<std::pair<int32_t, int32_t>> pair;
	const auto gather = [&] { std::fill(head.begin(), head.end(), -1); for (int i = 0; i < N; i++) { const int k = key(int(std::floor(x[i].x / cell)), int(std::floor(x[i].y / cell)), int(std::floor(x[i].z / cell))); next[i] = head[k]; head[k] = i; } pair.clear(); const float R2 = rad * rad * 1.21f, F2 = rad * rad * 4.0f; for (int i = 0; i < N; i++) { const int cx = int(std::floor(x[i].x / cell)), cy = int(std::floor(x[i].y / cell)), cz = int(std::floor(x[i].z / cell)); for (int e = -1; e <= 1; e++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) for (int j = head[key(cx + c, cy + b, cz + e)]; j >= 0; j = next[j]) { if (j <= i) continue; const V3 q = x[i] - x[j]; if (dot(q, q) > R2) continue; const V3 q0 = x0[i] - x0[j]; if (dot(q0, q0) < F2) continue; pair.push_back({ i, j }); } } };
	for (int s = 0; s < steps; s++) {
		const float T = float(s) / steps; if (rad > 0) gather();
		for (int u = 0; u < subs; u++) {
			for (int i = 0; i < N; i++) { if (w[i] <= 0) { p[i] = x[i]; continue; } v[i].y -= g * dt; v[i] = v[i] * std::max(0.f, 1 - air * dt); p[i] = x[i]; x[i] += v[i] * dt; }
			for (const Pin &q : pins) if (T >= q.t0 && T <= q.t1) { const V3 D = V3(q.x, q.y, q.z) - x[q.i]; const float k = q.C <= 0 ? 1 : 1 / (1 + q.C * idt2); x[q.i] += D * k; }
			for (const Link &q : L) { const float W = w[q.a] + w[q.b]; if (W <= 0) continue; const V3 D = x[q.a] - x[q.b]; const float l = len(D); if (l < 1e-9f) continue; const float c = l - q.L, C = c > 0 ? q.C : q.C * 6; const V3 e = D * (c / l / (W + C * idt2)); x[q.a] -= e * w[q.a]; x[q.b] += e * w[q.b]; }
			for (const auto &q : pair) { const V3 D = x[q.first] - x[q.second]; const float l = len(D); if (l >= rad || l < 1e-9f) continue; const float W = w[q.first] + w[q.second]; if (W <= 0) continue; const V3 e = D * ((rad - l) / l / W * .5f); x[q.first] += e * w[q.first]; x[q.second] -= e * w[q.second]; }
			for (int i = 0; i < N; i++) { if (w[i] <= 0) continue; V3 m; const float d = F.at(x[i], m); if (d < 0) { x[i] += m * -d; const V3 t = x[i] - p[i]; const V3 tn = m * dot(t, m), tt = t - tn; const float l = len(tt), k = l > 1e-9f ? std::min(1.f, fric * -d / l + .02f) : 0; x[i] -= tt * k; } if (x[i].y < ground) x[i].y = ground; }
			for (int i = 0; i < N; i++) { v[i] = (x[i] - p[i]) * (1 / dt); const float l = len(v[i]); if (l > 4) v[i] = v[i] * (4 / l); v[i] = v[i] * std::max(0.f, 1 - damp * dt); }
		}
		if (s % 40 == 39 || s == steps - 1) { double e = 0, st = 0; for (int i = 0; i < N; i++) e += len(v[i]); for (const Link &q : L) st += std::fabs(len(x[q.a] - x[q.b]) / q.L - 1); printf("шаг %d скорость %.4f растяжение %.3f пар %zu\n", s + 1, e / N, st / nl, pair.size()); fflush(stdout); }
	}
	f = fopen(a[2], "wb"); fwrite(x.data(), 12, N, f); fclose(f); return 0;
}
