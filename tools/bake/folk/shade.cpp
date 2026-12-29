// Затенённость вершин: с каждой стороны неба рисуется карта глубины, вершина проверяется по всем картам. shade <вход> <выход>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <vector>
struct V { float x, y, z; }; static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; } static V cross(V a, V b) { return { a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x }; } static V unit(V a) { const float k = 1 / std::sqrt(std::max(1e-20f, dot(a, a))); return { a.x * k, a.y * k, a.z * k }; }
static FILE *f; template <class T> static std::vector<T> rd(size_t n) { std::vector<T> a(n); if (n && fread(a.data(), sizeof(T), n, f) != n) exit(1); return a; }
int main(int, char **a) {
	f = fopen(a[1], "rb"); auto I = rd<int32_t>(6); const float bias = rd<float>(1)[0]; auto P = rd<V>(I[0]), N = rd<V>(I[0]), M = rd<V>(I[1]); auto T = rd<int32_t>(size_t(I[2]) * 3); fclose(f); const int R = I[3], S = I[4]; V lo{ 1e9f, 1e9f, 1e9f }, hi{ -1e9f, -1e9f, -1e9f }; for (V p : M) { lo = { std::min(lo.x, p.x), std::min(lo.y, p.y), std::min(lo.z, p.z) }; hi = { std::max(hi.x, p.x), std::max(hi.y, p.y), std::max(hi.z, p.z) }; } const V c{ (lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2 }; const V e{ hi.x - c.x, hi.y - c.y, hi.z - c.z }; const float r = std::sqrt(dot(e, e)) * 1.02f; std::vector<double> A(P.size()), B(P.size());
#pragma omp parallel
	{ std::vector<float> z(size_t(S) * S); std::vector<double> A1(P.size()), B1(P.size());
#pragma omp for schedule(dynamic)
		for (int k = 0; k < R; k++) { const float y = 1 - (k + .5f) * 1.7f / R, q = std::sqrt(std::max(0.f, 1 - y * y)), an = k * 2.399963f; const V d{ std::cos(an) * q, y, std::sin(an) * q }; const float sky = .35f + .65f * std::max(0.f, y * .6f + .4f); const V u = unit(cross(d, std::fabs(y) > .9f ? V{ 1, 0, 0 } : V{ 0, 1, 0 })), w = cross(d, u); std::fill(z.begin(), z.end(), -1e9f); const auto pr = [&](V p) { const V g{ p.x - c.x, p.y - c.y, p.z - c.z }; return V{ (dot(g, u) / r * .5f + .5f) * S, (dot(g, w) / r * .5f + .5f) * S, dot(g, d) }; };
			for (size_t t = 0; t < T.size(); t += 3) { const V g[3] = { pr(M[T[t]]), pr(M[T[t + 1]]), pr(M[T[t + 2]]) }; const float D = (g[1].x - g[0].x) * (g[2].y - g[0].y) - (g[2].x - g[0].x) * (g[1].y - g[0].y); if (std::fabs(D) < 1e-9f) continue; const int X0 = std::max(0, int(std::min({ g[0].x, g[1].x, g[2].x }))), X1 = std::min(S - 1, int(std::max({ g[0].x, g[1].x, g[2].x })) + 1), Y0 = std::max(0, int(std::min({ g[0].y, g[1].y, g[2].y }))), Y1 = std::min(S - 1, int(std::max({ g[0].y, g[1].y, g[2].y })) + 1); for (int j = Y0; j <= Y1; j++) for (int i = X0; i <= X1; i++) { const float px = i + .5f, py = j + .5f, b = ((px - g[0].x) * (g[2].y - g[0].y) - (g[2].x - g[0].x) * (py - g[0].y)) / D, h = ((g[1].x - g[0].x) * (py - g[0].y) - (px - g[0].x) * (g[1].y - g[0].y)) / D; if (b < -.02f || h < -.02f || b + h > 1.02f) continue; float &o = z[size_t(j) * S + i]; o = std::max(o, g[0].z * (1 - b - h) + g[1].z * b + g[2].z * h); } }
			for (size_t i = 0; i < P.size(); i++) { const float nd = dot(N[i], d); if (nd <= .02f) continue; const V g = pr({ P[i].x + N[i].x * bias, P[i].y + N[i].y * bias, P[i].z + N[i].z * bias }); const int x = int(g.x), y2 = int(g.y); const float o = x < 0 || y2 < 0 || x >= S || y2 >= S ? -1e9f : z[size_t(y2) * S + x]; const float W = nd * sky; B1[i] += W; if (o < g.z + .0035f) A1[i] += W; } }
#pragma omp critical
		for (size_t i = 0; i < P.size(); i++) { A[i] += A1[i]; B[i] += B1[i]; } }
	std::vector<float> o(P.size()); for (size_t i = 0; i < P.size(); i++) o[i] = B[i] > 0 ? float(A[i] / B[i]) : 1; f = fopen(a[2], "wb"); fwrite(o.data(), 4, o.size(), f); fclose(f); return 0;
}
