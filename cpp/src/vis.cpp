#include "vis.h"
#include <atomic>

namespace five {

static constexpr float VX = 0.5f; // клетка преград
void build_vis(const std::vector<Surf> &surfs, const std::vector<Crown> &crowns, const TownData &d, const std::function<float(float, float)> &ground, float cell, int threads, Vis &o) {
	float ax = 1e9f, az = 1e9f, bx = -1e9f, bz = -1e9f, top = -1e9f; const auto good = [](const Surf &s) { return s.kind == 0 || s.kind == 1 || s.kind == 3; };
	for (const Surf &s : surfs) if (good(s) && s.ni) { ax = std::min(ax, float(s.lo.x)); az = std::min(az, float(s.lo.z)); bx = std::max(bx, float(s.hi.x)); bz = std::max(bz, float(s.hi.z)); top = std::max(top, float(s.hi.y)); } if (ax > bx) return;
	const float lim = d.kind == String("city") ? 262.f : 130.f; ax = std::max(ax - 7, -lim); az = std::max(az - 7, -lim); bx = std::min(bx + 7, lim); bz = std::min(bz + 7, lim); o.cell = cell; o.nx = int(std::ceil((bx - ax) / cell)); o.nz = int(std::ceil((bz - az) / cell));
	const int wx = int(std::ceil((bx - ax) / VX)) + 2, wz = int(std::ceil((bz - az) / VX)) + 2; std::vector<float> gr(size_t(wx) * wz); float low = 1e9f; for (int k = 0; k < wz; k++) for (int i = 0; i < wx; i++) { const float g = ground(ax + (i + .5f) * VX, az + (k + .5f) * VX); gr[size_t(k) * wx + i] = g; low = std::min(low, g); }
	const float by = low - .6f; const int wy = int(std::ceil((top - by) / VX)) + 2; std::vector<uint16_t> A(size_t(wx) * wz * wy, 0); // площадь поверхности в клетке, доли 1/4096 м²
	const auto at = [&](int i, int j, int k) -> size_t { return (size_t(j) * wz + k) * wx + i; };
	for (const Surf &s : surfs) { if (!good(s)) continue; for (uint32_t q = 0; q + 2 < s.ni; q += 3) {
		const Vector3 a = s.P[s.I[q]], u = s.P[s.I[q + 1]] - a, v = s.P[s.I[q + 2]] - a; const float S2 = u.cross(v).length() * .5f; if (S2 < 1e-5f) continue; const float L = std::max({ u.length(), v.length(), (u - v).length() }); const int n = std::max(1, std::min(400, int(std::ceil(L / .22f)))); const float w = S2 / float(n * n);
		for (int i = 0; i < n; i++) for (int j = 0; j < 2 * i + 1; j++) { const float fi = float(i), r = float(j / 2), t = j & 1 ? 2.f / 3 : 1.f / 3; const float b1 = (fi - r + (j & 1 ? -t + 1.f / 3 : 0) + 1.f / 3) / n, b2 = (r + t) / n; const Vector3 p = a + u * std::max(0.f, b1) + v * std::min(1.f, b2); const int x = int((p.x - ax) / VX), y = int((p.y - by) / VX), z = int((p.z - az) / VX); if (x < 0 || z < 0 || y < 0 || x >= wx || z >= wz || y >= wy) continue; uint16_t &c = A[at(x, y, z)]; c = uint16_t(std::min(65535.f, c + w * 4096.f)); }
	} }
	std::vector<uint8_t> V(A.size()); for (size_t i = 0; i < A.size(); i++) V[i] = uint8_t(std::min(255.f, float(A[i]) / 4096.f / (VX * VX) * 255.f)); A.clear(); A.shrink_to_fit();
	for (const Crown &c : crowns) { const int i0 = std::max(0, int((c.x - c.rx - ax) / VX)), i1 = std::min(wx - 1, int((c.x + c.rx - ax) / VX)), k0 = std::max(0, int((c.z - c.rx - az) / VX)), k1 = std::min(wz - 1, int((c.z + c.rx - az) / VX)), j0 = std::max(0, int((c.y - c.ry - by) / VX)), j1 = std::min(wy - 1, int((c.y + c.ry - by) / VX)); for (int j = j0; j <= j1; j++) for (int k = k0; k <= k1; k++) for (int i = i0; i <= i1; i++) { const float x = (ax + (i + .5f) * VX - c.x) / c.rx, y = (by + (j + .5f) * VX - c.y) / c.ry, z = (az + (k + .5f) * VX - c.z) / c.rx; if (x * x + y * y + z * z < 1) { uint8_t &q = V[at(i, j, k)]; q = uint8_t(std::max(int(q), 30)); } } }
	std::vector<float> hi(size_t(wx) * wz); for (int k = 0; k < wz; k++) for (int i = 0; i < wx; i++) { const float g = gr[size_t(k) * wx + i]; int j = wy - 1; while (j >= 0 && V[at(i, j, k)] < 12) j--; hi[size_t(k) * wx + i] = std::max(g, by + (j + 1) * VX); for (int y = 0; y < wy && by + (y + .6f) * VX < g; y++) V[at(i, y, k)] = 255; }
	// насколько высоко вокруг: выше этого небо открыто целиком
	const int BL = 16; const int hx = wx / BL + 1, hz = wz / BL + 1; std::vector<float> hb(size_t(hx) * hz, -1e9f); for (int k = 0; k < wz; k++) for (int i = 0; i < wx; i++) { float &q = hb[size_t(k / BL) * hx + i / BL]; q = std::max(q, hi[size_t(k) * wx + i]); }
	o.x0 = ax; o.z0 = az; o.y0 = low - .3f; o.ny = std::max(2, int(std::ceil((top + .5f - o.y0) / cell))); const size_t N = size_t(o.nx) * o.ny * o.nz; o.sky.assign(N * 4, 128); o.lamp.assign(N * 4, 0); std::vector<uint8_t> ok(N, 1);
	const float RAY = d.kind == String("city") ? 60.f : 42.f; constexpr int DN = 72; Vector3 dir[DN]; for (int i = 0; i < DN; i++) { const float y = (i + .5f) / DN, r = std::sqrt(1 - y * y), a = i * 2.39996323f; dir[i] = Vector3(std::cos(a) * r, y, std::sin(a) * r); }
	struct Src { Vector3 p; float r, k; }; std::vector<Src> L; for (const Lamp &l : d.lamps) if (l.when != 2) L.push_back({ l.p, std::max(6.f, l.r), l.k }); for (const Lamp &l : d.windows) if (l.r < .62f) L.push_back({ l.p, 5.5f, .16f * l.k });
	std::atomic<int> next{ 0 }; std::vector<std::thread> T; const auto work = [&] {
		for (;;) { const int k = next++; if (k >= o.nz) return; for (int j = 0; j < o.ny; j++) for (int i = 0; i < o.nx; i++) {
			const size_t id = (size_t(j) * o.nz + k) * o.nx + i; const Vector3 p(ax + (i + .5f) * cell, o.y0 + (j + .5f) * cell, az + (k + .5f) * cell); const int gx = std::min(wx - 1, int((p.x - ax) / VX)), gz = std::min(wz - 1, int((p.z - az) / VX)), gy = std::max(0, std::min(wy - 1, int((p.y - by) / VX))); uint8_t *q = &o.sky[id * 4];
			if (p.y < gr[size_t(gz) * wx + gx] - .1f || V[at(gx, gy, gz)] > 235) { ok[id] = 0; continue; }
			float around = -1e9f; const int R = int(RAY / VX / BL * .6f) + 1; for (int b = std::max(0, gz / BL - R); b <= std::min(hz - 1, gz / BL + R); b++) for (int a = std::max(0, gx / BL - R); a <= std::min(hx - 1, gx / BL + R); a++) around = std::max(around, hb[size_t(b) * hx + a]);
			float c0 = 1; Vector3 v(0, .5f, 0); if (p.y < around) { c0 = 0; v = Vector3(); for (const Vector3 &w : dir) { float t = .4f, tr = 1; for (; t < RAY; t += VX) { const float y = p.y + w.y * t; const int c = int((y - by) / VX); if (c >= wy) break; const int a = int((p.x + w.x * t - ax) / VX), b = int((p.z + w.z * t - az) / VX); if (a < 0 || b < 0 || a >= wx || b >= wz) break; const uint8_t s = V[at(a, std::max(0, c), b)]; if (s) { tr *= 1 - s / 255.f; if (tr < .04f) { tr = 0; break; } } } if (tr > 0) { c0 += tr; v += w * tr; } } c0 /= DN; v /= DN; if (c0 < .012f) ok[id] = 0; }
			q[0] = uint8_t(satf(v.x + .5f) * 255 + .5f); q[1] = uint8_t(satf(v.y + .5f) * 255 + .5f); q[2] = uint8_t(satf(v.z + .5f) * 255 + .5f); q[3] = uint8_t(satf(c0) * 255 + .5f);
			float E = 0; Vector3 D; for (const Src &s : L) { const Vector3 e = s.p - p; const float d2 = e.length_squared(); if (d2 > s.r * s.r) continue; const float dl = std::sqrt(d2); const Vector3 w = e / std::max(dl, .01f); float tr = 1; for (float t = .4f; t < dl - .55f; t += VX) { const int a = int((p.x + w.x * t - ax) / VX), c = int((p.y + w.y * t - by) / VX), b = int((p.z + w.z * t - az) / VX); if (a < 0 || b < 0 || c < 0 || a >= wx || b >= wz || c >= wy) break; tr *= 1 - V[at(a, c, b)] / 255.f; if (tr < .04f) { tr = 0; break; } } if (tr <= 0) continue; const float f = 1 - d2 / (s.r * s.r), I = s.k * tr * f * f / (d2 * .55f + .8f); E += I; D += w * I; }
			if (E > 0) { D /= E; uint8_t *m = &o.lamp[id * 4]; m[0] = uint8_t(satf(D.x * .5f + .5f) * 255 + .5f); m[1] = uint8_t(satf(D.y * .5f + .5f) * 255 + .5f); m[2] = uint8_t(satf(D.z * .5f + .5f) * 255 + .5f); m[3] = uint8_t(satf(std::sqrt(E / 1.6f)) * 255 + .5f); } else { uint8_t *m = &o.lamp[id * 4]; m[0] = m[2] = 128; m[1] = 200; }
		} }
	}; for (int t = 0; t < std::max(1, threads); t++) T.emplace_back(work); for (auto &t : T) t.join();
	// точки внутри стен берут свет у соседей, чтобы стена снаружи не темнела пятнами
	for (int pass = 0; pass < 3; pass++) { std::vector<uint8_t> ok2 = ok; for (int j = 0; j < o.ny; j++) for (int k = 0; k < o.nz; k++) for (int i = 0; i < o.nx; i++) { const size_t id = (size_t(j) * o.nz + k) * o.nx + i; if (ok[id]) continue; int s[8] = {}, n = 0; for (int e = 0; e < 6; e++) { const int a = i + (e == 0) - (e == 1), b = k + (e == 2) - (e == 3), c = j + (e == 4) - (e == 5); if (a < 0 || b < 0 || c < 0 || a >= o.nx || b >= o.nz || c >= o.ny) continue; const size_t m = (size_t(c) * o.nz + b) * o.nx + a; if (!ok[m]) continue; const int w = e < 4 ? 2 : 1; for (int z = 0; z < 4; z++) { s[z] += o.sky[m * 4 + z] * w; s[4 + z] += o.lamp[m * 4 + z] * w; } n += w; } if (!n) continue; for (int z = 0; z < 4; z++) { o.sky[id * 4 + z] = uint8_t(s[z] / n); o.lamp[id * 4 + z] = uint8_t(s[4 + z] / n); } ok2[id] = 1; } ok.swap(ok2); }
	for (size_t i = 0; i < N; i++) if (!ok[i]) { uint8_t *q = &o.sky[i * 4]; q[0] = q[1] = q[2] = 128; q[3] = 0; }
}

static void delta(const std::vector<uint8_t> &a, uint8_t *o) { const size_t n = a.size() / 4; for (int c = 0; c < 4; c++) { uint8_t p = 0; for (size_t i = 0; i < n; i++) { const uint8_t v = a[i * 4 + c]; o[size_t(c) * n + i] = uint8_t(v - p); p = v; } } }
static void undelta(const uint8_t *q, size_t n, std::vector<uint8_t> &a) { a.resize(n * 4); for (int c = 0; c < 4; c++) { uint8_t p = 0; for (size_t i = 0; i < n; i++) { p = uint8_t(p + q[size_t(c) * n + i]); a[i * 4 + c] = p; } } }
PackedByteArray pack_vis(const Vis &v) {
	const size_t n = v.sky.size(); PackedByteArray b; b.resize(int64_t(32 + n * 2)); uint8_t *p = b.ptrw(); const float f[4] = { v.x0, v.y0, v.z0, v.cell }; const int32_t s[4] = { v.nx, v.ny, v.nz, 0 }; memcpy(p, f, 16); memcpy(p + 16, s, 16); delta(v.sky, p + 32); delta(v.lamp, p + 32 + n); return b;
}
bool read_vis(const PackedByteArray &raw, Vis &v) {
	if (raw.size() < 32) return false; const uint8_t *p = raw.ptr(); float f[4]; int32_t s[4]; memcpy(f, p, 16); memcpy(s, p + 16, 16); v.x0 = f[0]; v.y0 = f[1]; v.z0 = f[2]; v.cell = f[3]; v.nx = s[0]; v.ny = s[1]; v.nz = s[2]; const size_t n = size_t(v.nx) * v.ny * v.nz; if (size_t(raw.size()) < 32 + n * 8) return false; undelta(p + 32, n, v.sky); undelta(p + 32 + n * 4, n, v.lamp); v.upload(); return true;
}
void Vis::upload() {
	for (int t = 0; t < 2; t++) { const std::vector<uint8_t> &a = t ? lamp : sky; TypedArray<Image> l; const size_t s = size_t(nx) * nz * 4; for (int j = 0; j < ny; j++) { PackedByteArray b; b.resize(int64_t(s)); memcpy(b.ptrw(), &a[size_t(j) * s], s); l.push_back(Image::create_from_data(nx, nz, false, Image::FORMAT_RGBA8, b)); } Ref<ImageTexture3D> x; x.instantiate(); x->create(Image::FORMAT_RGBA8, nx, nz, ny, false, l); (t ? tlamp : tsky) = x; } sky.clear(); sky.shrink_to_fit(); lamp.clear(); lamp.shrink_to_fit();
}

} // namespace five
