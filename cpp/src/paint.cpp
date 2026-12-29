#include "paint.h"

namespace five {

static constexpr float CELL = 128.f;
static float h2(int x, int y) { uint32_t n = uint32_t(x) * 374761393u + uint32_t(y) * 668265263u; n = (n ^ (n >> 13)) * 1274126177u; return float((n ^ (n >> 16)) & 0xffff) / 65535.f; }
static float vn(float x, float y) { const int i = int(std::floor(x)), j = int(std::floor(y)); float u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerpf(lerpf(h2(i, j), h2(i + 1, j), u), lerpf(h2(i, j + 1), h2(i + 1, j + 1), u), v); }

void Paint::load(const Dictionary &w) {
	const Array rs = w.get("roads", Array()), fs = w.get("fields", Array());
	for (int i = 0; i < rs.size(); i++) { const Dictionary q = rs[i]; Road r; r.w = float(q["w"]); r.way = float(q["way"]) > 0; const Array p = q["p"]; for (int k = 0; k + 1 < p.size(); k += 2) r.p.push_back(Vector2(p[k], p[k + 1])); const int n = int(roads.size()); for (size_t k = 1; k < r.p.size(); k++) { const Vector2 a = r.p[k - 1], b = r.p[k]; const float e = r.w + 3; for (int j = int(std::floor((std::min(a.y, b.y) - e) / CELL)); j <= int(std::floor((std::max(a.y, b.y) + e) / CELL)); j++) for (int c = int(std::floor((std::min(a.x, b.x) - e) / CELL)); c <= int(std::floor((std::max(a.x, b.x) + e) / CELL)); c++) segs[key(c, j)].push_back({ n, int(k) }); } roads.push_back(std::move(r)); }
	for (int i = 0; i < fs.size(); i++) { const Array q = fs[i]; Field f; f.r = RectR(q[0], q[1], q[2], q[3], q[4]); f.x = f.r.x; f.z = f.r.z; f.type = q[5]; f.seed = int(q[6]); const int n = int(fields.size()); float x0, z0, x1, z1; f.r.bounds(x0, z0, x1, z1); for (int j = int(std::floor(z0 / CELL)); j <= int(std::floor(z1 / CELL)); j++) for (int c = int(std::floor(x0 / CELL)); c <= int(std::floor(x1 / CELL)); c++) fgrid[key(c, j)].push_back(n); fields.push_back(f); }
}
const Field *Paint::field_at(double x, double z) const { auto it = fgrid.find(key(int(std::floor(x / CELL)), int(std::floor(z / CELL)))); if (it != fgrid.end()) for (int k : it->second) if (fields[k].r.contains(float(x), float(z))) return &fields[k]; return nullptr; }
float Paint::road_edge(double x, double z, float far) const {
	float best = far; const int i0 = int(std::floor((x - far) / CELL)), i1 = int(std::floor((x + far) / CELL)), j0 = int(std::floor((z - far) / CELL)), j1 = int(std::floor((z + far) / CELL)); const Vector2 p{ float(x), float(z) };
	for (int j = j0; j <= j1; j++) for (int i = i0; i <= i1; i++) { auto it = segs.find(key(i, j)); if (it == segs.end()) continue; for (const auto &s : it->second) { const Road &r = roads[s.first]; const Vector2 a = r.p[s.second - 1], d = r.p[s.second] - a; const float t = satf((p - a).dot(d) / (d.length_squared() + 1e-6f)); best = std::min(best, float((a + d * t - p).length()) - r.w); } } return best;
}
void Paint::add(int id, double ox, double oz, const std::shared_ptr<TownData> &d) { areas.push_back({ id, ox, oz, d }); for (int k = 0; k < L; k++) { const double half = N * 0.125 * (1 << (2 * k)) + 250; if (std::fabs(ox - lev[k].cx) < half && std::fabs(oz - lev[k].cz) < half) lev[k].dirty = true; } }
void Paint::remove(int id) { areas.erase(std::remove_if(areas.begin(), areas.end(), [id](const Area &a) { return a.id == id; }), areas.end()); }

void Paint::draw(int k, double x0, double z0, const std::vector<Area> &list, std::vector<uint8_t> &A) const {
	const float px = 0.25f * float(1 << (2 * k)), size = px * N; A.assign(size_t(N) * N * 4, 0);
	const auto put = [&](float ax, float az, float bx, float bz, auto fn) { const int i0 = std::max(0, int(std::floor(ax / px))), i1 = std::min(N - 1, int(std::floor(bx / px))), j0 = std::max(0, int(std::floor(az / px))), j1 = std::min(N - 1, int(std::floor(bz / px))); for (int j = j0; j <= j1; j++) for (int i = i0; i <= i1; i++) fn((i + 0.5f) * px, (j + 0.5f) * px, &A[(size_t(j) * N + i) * 4]); };
	const auto top = [](uint8_t &q, float v) { const int b = int(satf(v) * 255.f + 0.5f); if (b > q) q = uint8_t(b); }; const float aa = px * 0.5f;
	for (const Area &T : list) { // места: карта столицы и всё, что нарисовано прямоугольниками и улицами
		const float dx = float(T.ox - x0), dz = float(T.oz - z0); if (dx < -330 || dz < -330 || dx > size + 330 || dz > size + 330) continue;
		if (T.d->map.size() == 1024 * 1024 * 4) { const uint8_t *m = T.d->map.ptr(); put(dx - 256, dz - 256, dx + 256, dz + 256, [&](float x, float z, uint8_t *q) { const float u = (x - dx + 256) * 2 - 0.5f, v = (z - dz + 256) * 2 - 0.5f; const int i = std::max(0, std::min(1022, int(u))), j = std::max(0, std::min(1022, int(v))); const float a = satf(u - i), b = satf(v - j); const uint8_t *p = m + (size_t(j) * 1024 + i) * 4, *r = p + 4096; for (int c = 0; c < 3; c++) { const float e = lerpf(lerpf(p[c], p[c + 4], a), lerpf(r[c], r[c + 4], a), b); q[c] = std::max(q[c], uint8_t(e)); } }); continue; }
		for (const Stroke &s : T.d->paint) {
			if (s.kind == 0) { for (size_t i = 1; i < s.p.size(); i++) { const Vector2 a = s.p[i - 1] + Vector2(dx, dz), b = s.p[i] + Vector2(dx, dz), d = b - a; const float e = s.w + 2, l2 = d.length_squared() + 1e-6f; put(std::min(a.x, b.x) - e, std::min(a.y, b.y) - e, std::max(a.x, b.x) + e, std::max(a.y, b.y) + e, [&](float x, float z, uint8_t *q) { const Vector2 p(x, z); const float t = satf((p - a).dot(d) / l2), wx = x + float(x0), wz = z + float(z0), c = float((a + d * t - p).length()), n = vn(wx * 0.35f, wz * 0.35f), n2 = vn(wx * 1.3f + 7, wz * 1.3f), g = c - s.w * 0.86f + (n - 0.5f) * 1.1f + (n2 - 0.5f) * 0.6f; if (s.ch == 1) { float v = 0.88f - std::max(0.f, g + 0.5f) * 0.55f; if (k == 0 && s.w > 1.3f) { const float ax = std::fabs(c - 0.05f), mid = std::exp(-ax * ax / 0.12f) * smooth(0.40f, 0.62f, n), out = smooth(s.w * 0.42f, s.w * 0.8f, c) * smooth(0.42f, 0.7f, n2) * 0.30f; v -= mid * 0.42f + out; } top(q[1], v); } else { top(q[s.ch], 0.5f - g * 0.75f); if (g > -0.4f) top(q[1], 0.8f - std::max(0.f, g) * 0.55f); } }); } }
			else put(dx + s.x0 - 1, dz + s.z0 - 1, dx + s.x1 + 1, dz + s.z1 + 1, [&](float x, float z, uint8_t *q) { float d = s.r.dist(x - dx, z - dz); if (s.soft > 1.1f) { const float wx = x + float(x0), wz = z + float(z0); d += s.soft * (vn(wx * .42f, wz * .42f) * .75f + vn(wx * 1.4f + 5, wz * 1.4f) * .4f - .12f); } if (d < s.soft + aa) top(q[s.ch], s.v * (1.f - d / (s.soft + aa) * 0.9f)); });
		}
	}
	const int i0 = int(std::floor((x0 - 8) / CELL)), i1 = int(std::floor((x0 + size + 8) / CELL)), j0 = int(std::floor((z0 - 8) / CELL)), j1 = int(std::floor((z0 + size + 8) / CELL)); std::vector<uint8_t> done; std::unordered_map<int64_t, bool> did, fd;
	for (int j = j0; j <= j1; j++) for (int i = i0; i <= i1; i++) {
		auto it = segs.find(key(i, j)); if (it != segs.end()) for (const auto &s : it->second) { // дороги: утоптанные колеи, посреди просёлка — трава
			if (!did.emplace(key(s.first, s.second), true).second) continue; const Road &r = roads[s.first]; const Vector2 o{ float(x0), float(z0) }, a = r.p[s.second - 1] - o, b = r.p[s.second] - o, d = b - a; const float w = r.w - 0.3f, e = w + 2 + px, l2 = d.length_squared() + 1e-6f;
			put(std::min(a.x, b.x) - e, std::min(a.y, b.y) - e, std::max(a.x, b.x) + e, std::max(a.y, b.y) + e, [&](float x, float z, uint8_t *q) { const Vector2 p(x, z); const float t = satf((p - a).dot(d) / l2), c = float((a + d * t - p).length()), n = vn((x + o.x) * 0.55f, (z + o.y) * 0.55f), g = c - w + (n - 0.5f) * 0.9f; float v = 0.88f - std::max(0.f, g + 0.45f) * (k ? 0.3f : 0.5f); if (!r.way && k == 0) v -= 0.55f * std::exp(-c * c / 0.09f) * smooth(0.3f, 0.6f, n); if (r.way && k == 0) v -= 0.22f * std::exp(-c * c / 0.2f) * smooth(0.35f, 0.7f, n); if (k == 2) v *= satf(w * 2 / px); top(q[1], v); });
		}
		auto f = fgrid.find(key(i, j)); if (f != fgrid.end()) for (int n : f->second) { if (!fd.emplace(n, true).second) continue; const Field &F = fields[n]; float ax, az, bx, bz; F.r.bounds(ax, az, bx, bz); RectR R = F.r; R.x -= float(x0); R.z -= float(z0); put(ax - float(x0) - 1, az - float(z0) - 1, bx - float(x0) + 1, bz - float(z0) + 1, [&](float x, float z, uint8_t *q) { const float d = R.dist(x, z), v = d > 0 ? 0.55f - d : 0.72f + (k ? 0.1f : 0.22f * std::sin(R.lx(x, z) / 0.8f * TAU_F)); if (v > 0) top(q[3], v); }); }
	}
}

void Paint::sow(int k, double x0, double z0, std::vector<uint8_t> &A) const {
	static const std::map<std::string, Vector3> C = { { "wheat", Vector3(.60f, .44f, .19f) }, { "rye", Vector3(.52f, .43f, .24f) }, { "oats", Vector3(.56f, .50f, .28f) }, { "flax", Vector3(.26f, .36f, .42f) }, { "cabbage", Vector3(.25f, .33f, .17f) }, { "herbs", Vector3(.24f, .32f, .14f) }, { "pumpkin", Vector3(.25f, .31f, .13f) }, { "melon", Vector3(.25f, .31f, .13f) }, { "cotton", Vector3(.46f, .47f, .37f) }, { "vines", Vector3(.24f, .32f, .12f) }, { "lavender", Vector3(.40f, .32f, .52f) }, { "sunflower", Vector3(.52f, .43f, .12f) } };
	constexpr int M = N / 2; const float px = 0.5f * float(1 << (2 * k)), size = px * M; A.assign(size_t(M) * M * 4, 0); for (size_t i = 0; i < A.size(); i += 4) { A[i] = 96; A[i + 1] = 92; A[i + 2] = 50; }
	for (const Field *f : fields_in(x0, z0, x0 + size, z0 + size)) { auto it = C.find(f->type.utf8().get_data()); if (it == C.end()) continue; float ax, az, bx, bz; f->r.bounds(ax, az, bx, bz); RectR R = f->r; R.x -= float(x0); R.z -= float(z0); R.hx -= .9f; R.hz -= .9f; const float row = f->type == String("cabbage") || f->type == String("pumpkin") || f->type == String("melon") || f->type == String("vines") || f->type == String("lavender") ? .55f : 1.f; const float var = .92f + .16f * h2(f->seed, 5);
		for (int j = std::max(0, int((az - z0) / px)); j <= std::min(M - 1, int((bz - z0) / px)); j++) for (int i = std::max(0, int((ax - x0) / px)); i <= std::min(M - 1, int((bx - x0) / px)); i++) { const float x = (i + .5f) * px, z = (j + .5f) * px, d = R.dist(x, z), v = satf(1 - d / (px * .7f + .4f)); if (v <= 0) continue; const float n = var * (.86f + .28f * vn((x + float(x0)) * .11f, (z + float(z0)) * .11f)); uint8_t *q = &A[(size_t(j) * M + i) * 4]; q[0] = uint8_t(satf(it->second.x * n) * 255); q[1] = uint8_t(satf(it->second.y * n) * 255); q[2] = uint8_t(satf(it->second.z * n) * 255); q[3] = uint8_t(v * row * 255); } }
}

void Paint::update(double ex, double ez, Jobs &jobs) {
	for (int k = 0; k < L; k++) {
		Level &l = lev[k]; const float px = 0.25f * float(1 << (2 * k)), size = px * N; if (l.busy) continue; if (!l.dirty && std::max(std::fabs(ex - l.cx), std::fabs(ez - l.cz)) < size * 0.12f) continue;
		l.busy = true; l.dirty = false; const double snap = px * 16, x0 = std::floor(ex / snap) * snap - size / 2, z0 = std::floor(ez / snap) * snap - size / 2; l.cx = ex; l.cz = ez; auto a = std::make_shared<std::vector<uint8_t>>(); auto im = std::make_shared<Ref<Image>>(), im2 = std::make_shared<Ref<Image>>(); const auto near = areas;
		jobs.add([this, k, x0, z0, near, a, im, im2] { draw(k, x0, z0, near, *a); PackedByteArray b; b.resize(a->size()); memcpy(b.ptrw(), a->data(), a->size()); *im = Image::create_from_data(N, N, false, Image::FORMAT_RGBA8, b); (*im)->generate_mipmaps(); if (k) { std::vector<uint8_t> c; sow(k, x0, z0, c); PackedByteArray e; e.resize(c.size()); memcpy(e.ptrw(), c.data(), c.size()); *im2 = Image::create_from_data(N / 2, N / 2, false, Image::FORMAT_RGBA8, e); (*im2)->generate_mipmaps(); } }, [this, k, x0, z0, a, im, im2, size] { Level &l = lev[k]; l.busy = false; l.x0 = x0; l.z0 = z0; l.a = a; if (on_level) on_level(k, *im, *im2, x0, z0, size); }, -500.f + k);
	}
}
void Paint::Snap::sample(double x, double z, float o[4]) const {
	o[0] = o[1] = o[2] = o[3] = 0; for (int k = 0; k < L; k++) { if (!l[k].a) continue; const double px = 0.25 * double(1 << (2 * k)); const int i = int(std::floor((x - l[k].x0) / px)), j = int(std::floor((z - l[k].z0) / px)); if (i < 0 || j < 0 || i >= N || j >= N) continue; const uint8_t *q = l[k].a->data() + (size_t(j) * N + i) * 4; for (int c = 0; c < 4; c++) o[c] = q[c] / 255.f; return; }
}
std::vector<const Field *> Paint::fields_in(double x0, double z0, double x1, double z1) const {
	std::vector<const Field *> o; for (int j = int(std::floor(z0 / CELL)); j <= int(std::floor(z1 / CELL)); j++) for (int i = int(std::floor(x0 / CELL)); i <= int(std::floor(x1 / CELL)); i++) { auto it = fgrid.find(key(i, j)); if (it == fgrid.end()) continue; for (int k : it->second) { const Field *f = &fields[k]; float a, b, c, d; f->r.bounds(a, b, c, d); if (c < x0 || a > x1 || d < z0 || b > z1 || std::find(o.begin(), o.end(), f) != o.end()) continue; o.push_back(f); } } return o;
}

} // namespace five
