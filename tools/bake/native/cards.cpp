// «Фотоаппарат» для растений: снимает модель без перспективы на прозрачную карточку — цвет, прозрачность, нормали, затенение, доля листа.
// g++ -O3 -march=native -fopenmp cards.cpp -o cards ; ./cards <модель.raw> <виды.txt> <папка>
// модель: u32 'CRD1', u32 картинок, {u32 w,h; rgba8; rgba8 нормали (xy) , шероховатость, просвет}, u32 треугольников, {f32 p[9], n[9], uv[6], u32 mat, f32 t[4]×3}
// вид (строка): имя cx cy cz  rx ry rz  ux uy uz  полуширина полувысота глубина  w h ss [вырез: ax ay az bx by bz r — оставить только то, что ближе r к отрезку]
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>
struct V { float x, y, z; V operator+(V o) const { return { x + o.x, y + o.y, z + o.z }; } V operator-(V o) const { return { x - o.x, y - o.y, z - o.z }; } V operator*(float k) const { return { x * k, y * k, z * k }; } float dot(V o) const { return x * o.x + y * o.y + z * o.z; } V cross(V o) const { return { y * o.z - z * o.y, z * o.x - x * o.z, x * o.y - y * o.x }; } float len() const { return std::sqrt(dot(*this)); } V norm() const { float l = len(); return l > 1e-9f ? *this * (1 / l) : V{ 0, 1, 0 }; } };
struct Tex { uint32_t w, h; std::vector<uint8_t> a, b; }; struct Tri { float p[9], n[9], uv[6]; uint32_t m; float t[12]; };
static float lin(uint8_t c) { static float L[256]; static bool ok = false; if (!ok) { for (int i = 0; i < 256; i++) { float x = i / 255.f; L[i] = x <= 0.04045f ? x / 12.92f : std::pow((x + 0.055f) / 1.055f, 2.4f); } ok = true; } return L[c]; }
static uint8_t enc(float x) { x = std::min(1.f, std::max(0.f, x)); x = x <= 0.0031308f ? x * 12.92f : 1.055f * std::pow(x, 1 / 2.4f) - 0.055f; return uint8_t(x * 255.f + 0.5f); }
struct Px { float z = -1e30f; float r = 0, g = 0, b = 0; V n{ 0, 0, 1 }; float ro = 1, tr = 0; };
int main(int c, char **v) {
	if (c < 4) return 1; std::ifstream f(v[1], std::ios::binary); uint32_t q[2]; f.read((char *)q, 8); if (q[0] != 0x31445243) { puts("не та модель"); return 1; } std::vector<Tex> T(q[1]); for (Tex &t : T) { f.read((char *)&t.w, 8); t.a.resize(t.w * t.h * 4); t.b.resize(t.w * t.h * 4); f.read((char *)t.a.data(), t.a.size()); f.read((char *)t.b.data(), t.b.size()); } uint32_t n; f.read((char *)&n, 4); std::vector<Tri> A(n); f.read((char *)A.data(), size_t(n) * sizeof(Tri)); lin(0);
	std::ifstream vs(v[2]); std::string line; std::vector<std::string> L; while (std::getline(vs, line)) if (line.size() > 5) L.push_back(line);
#pragma omp parallel for schedule(dynamic, 1)
	for (int k = 0; k < int(L.size()); k++) {
		std::istringstream s(L[k]); std::string name; V C, R, U; float hw, hh, dep; int w, h, ss; s >> name >> C.x >> C.y >> C.z >> R.x >> R.y >> R.z >> U.x >> U.y >> U.z >> hw >> hh >> dep >> w >> h >> ss; V a{}, b{}; float rr = 0; bool cut = bool(s >> a.x >> a.y >> a.z >> b.x >> b.y >> b.z >> rr); R = R.norm(); U = U.norm(); const V F = R.cross(U).norm(); const int W = w * ss, H = h * ss; std::vector<Px> Z(size_t(W) * H);
		for (const Tri &t : A) {
			V P[3]; float X[3], Y[3], D[3]; for (int i = 0; i < 3; i++) P[i] = { t.p[i * 3], t.p[i * 3 + 1], t.p[i * 3 + 2] }; if (cut) { V m = (P[0] + P[1] + P[2]) * (1 / 3.f), d = b - a; float u = std::min(1.f, std::max(0.f, (m - a).dot(d) / (d.dot(d) + 1e-9f))); if ((a + d * u - m).len() > rr) continue; }
			for (int i = 0; i < 3; i++) { V o = P[i] - C; X[i] = (o.dot(R) / hw * 0.5f + 0.5f) * W; Y[i] = (0.5f - o.dot(U) / hh * 0.5f) * H; D[i] = o.dot(F); } if (D[0] > dep || D[0] < -dep) continue; float x0 = std::min({ X[0], X[1], X[2] }), x1 = std::max({ X[0], X[1], X[2] }), y0 = std::min({ Y[0], Y[1], Y[2] }), y1 = std::max({ Y[0], Y[1], Y[2] }); if (x1 < 0 || y1 < 0 || x0 >= W || y0 >= H) continue; const float ar = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (std::fabs(ar) < 1e-7f) continue; const Tex &I = T[t.m];
			for (int y = std::max(0, int(y0)); y <= std::min(H - 1, int(y1)); y++) for (int x = std::max(0, int(x0)); x <= std::min(W - 1, int(x1)); x++) {
				const float px = x + 0.5f, py = y + 0.5f, e0 = ((X[1] - px) * (Y[2] - py) - (X[2] - px) * (Y[1] - py)) / ar, e1 = ((X[2] - px) * (Y[0] - py) - (X[0] - px) * (Y[2] - py)) / ar, e2 = 1 - e0 - e1; if (e0 < 0 || e1 < 0 || e2 < 0) continue; const float z = D[0] * e0 + D[1] * e1 + D[2] * e2; Px &o = Z[size_t(y) * W + x]; if (z <= o.z) continue;
				float u = t.uv[0] * e0 + t.uv[2] * e1 + t.uv[4] * e2, vv = t.uv[1] * e0 + t.uv[3] * e1 + t.uv[5] * e2; u -= std::floor(u); vv -= std::floor(vv); const int iu = std::min(int(I.w) - 1, int(u * I.w)), iv = std::min(int(I.h) - 1, int(vv * I.h)); const uint8_t *tx = &I.a[(size_t(iv) * I.w + iu) * 4], *nx = &I.b[(size_t(iv) * I.w + iu) * 4]; if (tx[3] < 110) continue;
				V N = (V{ t.n[0], t.n[1], t.n[2] } * e0 + V{ t.n[3], t.n[4], t.n[5] } * e1 + V{ t.n[6], t.n[7], t.n[8] } * e2).norm(), Tg = (V{ t.t[0], t.t[1], t.t[2] } * e0 + V{ t.t[4], t.t[5], t.t[6] } * e1 + V{ t.t[8], t.t[9], t.t[10] } * e2); Tg = (Tg - N * N.dot(Tg)).norm(); const V B = N.cross(Tg) * t.t[3]; const float bx = nx[0] / 127.5f - 1, by = nx[1] / 127.5f - 1; N = (Tg * bx + B * by + N * std::sqrt(std::max(0.05f, 1 - bx * bx - by * by))).norm(); V M{ N.dot(R), N.dot(U), N.dot(F) }; if (M.z < 0) M = M * -1.f; o.z = z; o.r = lin(tx[0]); o.g = lin(tx[1]); o.b = lin(tx[2]); o.n = M; o.ro = nx[2] / 255.f; o.tr = nx[3] / 255.f;
			}
		}
		// мягкое затенение: насколько точка глубже соседей
		std::vector<float> dz(size_t(w) * h, -1e30f); for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { float m = 0; int q = 0; for (int j = 0; j < ss; j++) for (int i = 0; i < ss; i++) { const Px &p = Z[size_t(y * ss + j) * W + x * ss + i]; if (p.z > -1e29f) { m += p.z; q++; } } if (q) dz[size_t(y) * w + x] = m / q; }
		std::vector<uint8_t> O(size_t(w) * h * 8); const float mpp = 2 * hw / w; for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
			float r = 0, g = 0, bb = 0, ro = 0, tr = 0; V N{ 0, 0, 0 }; int q = 0; for (int j = 0; j < ss; j++) for (int i = 0; i < ss; i++) { const Px &p = Z[size_t(y * ss + j) * W + x * ss + i]; if (p.z < -1e29f) continue; r += p.r; g += p.g; bb += p.b; N = N + p.n; ro += p.ro; tr += p.tr; q++; }
			uint8_t *o = &O[(size_t(y) * w + x) * 8]; if (!q) continue; float occ = 0; int m = 0; const float z0 = dz[size_t(y) * w + x]; for (int k2 = 0; k2 < 28; k2++) { const float an = k2 * 2.39996f, d = (1 + k2) * 0.9f * std::max(1.f, 0.05f * hw / mpp / 14.f); const int X2 = x + int(std::cos(an) * d), Y2 = y + int(std::sin(an) * d); if (X2 < 0 || Y2 < 0 || X2 >= w || Y2 >= h) continue; m++; const float z1 = dz[size_t(Y2) * w + X2]; if (z1 < -1e29f) continue; const float dd = z1 - z0, run = d * mpp; if (dd > 0) occ += dd / std::sqrt(dd * dd + run * run) * std::exp(-dd * 2.f / hw); }
			const float ao = std::max(0.25f, 1.f - 1.35f * occ / std::max(1, m)), iq = 1.f / q; N = N.norm(); o[0] = enc(r * iq); o[1] = enc(g * iq); o[2] = enc(bb * iq); o[3] = uint8_t(255.f * q / (ss * ss) + 0.5f); o[4] = uint8_t((N.x * 0.5f + 0.5f) * 255 + 0.5f); o[5] = uint8_t((N.y * 0.5f + 0.5f) * 255 + 0.5f); o[6] = uint8_t(ao * 255 + 0.5f); o[7] = uint8_t(tr * iq * 255 + 0.5f);
		}
		std::ofstream of(std::string(v[3]) + "/" + name + ".raw", std::ios::binary); uint32_t hd[2] = { uint32_t(w), uint32_t(h) }; of.write((char *)hd, 8); of.write((char *)O.data(), O.size());
	}
	printf("снято %zu\n", L.size()); return 0;
}
