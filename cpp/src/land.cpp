#include "land.h"

namespace five {

static int fdiv(int a, int b) { return a >= 0 ? a / b : -((-a + b - 1) / b); }

bool Land::load(const String &dir, Jobs &jobs) {
	std::mutex m; int n = 0;
	for (int k = 0; k < 4; k++) {
		jobs.add([this, dir, k, &m, &n] {
			PackedByteArray a = load_packed(dir + String("/land") + String::num_int64(k) + S(".bin")); if (a.is_empty()) return;
			In in(a); in.u32(); const int c = in.u32();
			for (int q = 0; q < c; q++) {
				const int i = in.i16(), j = in.i16(); auto t = std::make_unique<High>(); t->st = in.u16(); const int N = t->n = in.u16(), S = N * N; t->h.resize(S); const uint8_t *lo = in.p, *hi = lo + S; int16_t *H = t->h.data();
				for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { const int e = y * N + x; const uint16_t z = uint16_t(lo[e] | (hi[e] << 8)); const int d = (z >> 1) ^ -(z & 1), p = x && y ? H[e - 1] + H[e - N] - H[e - N - 1] : x ? H[e - 1] : y ? H[e - N] : 0; H[e] = int16_t(p + d); }
				in.p += size_t(S) * 2; std::lock_guard<std::mutex> l(m); high[(j + R) * SIDE + i + R] = std::move(t); n++;
			}
		}, nullptr);
		jobs.add([this, dir, k, &m] {
			PackedByteArray a = load_packed(dir + String("/cover") + String::num_int64(k) + S(".bin")); if (a.is_empty()) return;
			In in(a); in.u32(); const int c = in.u32();
			for (int q = 0; q < c; q++) {
				const int i = in.i16(), j = in.i16(); auto t = std::make_unique<Cover>(); t->st = in.u16(); const int N = t->n = in.u16(), S = N * N; t->c.resize(size_t(S) * 8);
				for (int b = 0; b < 8; b++) { uint8_t p = 0; const uint8_t *s = in.p + size_t(b) * S; for (int e = 0; e < S; e++) { p = uint8_t(p + s[e]); t->c[size_t(e) * 8 + b] = p; } }
				in.p += size_t(S) * 8; std::lock_guard<std::mutex> l(m); cov[(j + R) * SIDE + i + R] = std::move(t);
			}
		}, nullptr);
	}
	jobs.flush(); return n > 0;
}

float Land::node(int i, int j) const {
	constexpr int W = TILE / 2; const int ti = fdiv(i, W), tj = fdiv(j, W); const High *t = tile(ti, tj); if (!t) return -60.f;
	const int a = i - ti * W, b = j - tj * W, n = t->n; const int16_t *H = t->h.data();
	if (t->st == 2) return (H[b * n + a] + 8192) / 64.f;
	const int q = a >> 1, r = b >> 1; const auto h = [&](int x, int y) { return float(H[std::min(n - 1, std::max(0, y)) * n + std::min(n - 1, std::max(0, x))]); };
	const auto cub = [](float p, float a, float b, float s) { return (9.f * (a + b) - p - s) / 16.f; }; // середина между узлами — по четырём соседям, без изломов
	float v;
	if (!(a & 1) && !(b & 1)) v = h(q, r);
	else if (!(b & 1)) v = cub(h(q - 1, r), h(q, r), h(q + 1, r), h(q + 2, r));
	else if (!(a & 1)) v = cub(h(q, r - 1), h(q, r), h(q, r + 1), h(q, r + 2));
	else { float c[4]; for (int k = 0; k < 4; k++) c[k] = cub(h(q - 1, r - 1 + k), h(q, r - 1 + k), h(q + 1, r - 1 + k), h(q + 2, r - 1 + k)); v = cub(c[0], c[1], c[2], c[3]); }
	return (v + 8192.f) / 64.f;
}

float Land::ground(double x, double z) const {
	const double fx = x / 2, fz = z / 2; const int i = int(std::floor(fx)), j = int(std::floor(fz)); const float u = float(fx - i), v = float(fz - j);
	const float a = node(i, j), b = node(i + 1, j), c = node(i, j + 1), d = node(i + 1, j + 1);
	if ((i + j) & 1) return u > v ? a + u * (b - a) + v * (d - b) : a + v * (c - a) + u * (d - c);
	return u + v < 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
}
float Land::height(double x, double z) const { return ground(x, z); }
Vector3 Land::normal(double x, double z, float e) const { return Vector3(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalized(); }

void Land::cover(double x, double z, float o[8]) const {
	const int ti = int(std::floor(x / TILE)), tj = int(std::floor(z / TILE)), a = ti + R, b = tj + R; const Cover *t = a < 0 || b < 0 || a >= SIDE || b >= SIDE ? nullptr : cov[b * SIDE + a].get();
	if (!t) { const float s[8] = { 0.6f, 0.52f, 0.36f, 0, 1, 0, 0, 0 }; memcpy(o, s, sizeof s); return; }
	const float fx = float(x - double(ti) * TILE) / t->st, fz = float(z - double(tj) * TILE) / t->st; const int i = std::min(t->n - 2, int(fx)), j = std::min(t->n - 2, int(fz)); const float u = fx - i, v = fz - j;
	const uint8_t *p = &t->c[size_t(j * t->n + i) * 8], *q = p + 8, *r = p + size_t(t->n) * 8, *s = r + 8;
	for (int k = 0; k < 8; k++) o[k] = lerpf(lerpf(p[k], q[k], u), lerpf(r[k], s[k], u), v) / 255.f;
	for (int k = 0; k < 3; k++) o[k] *= o[k];
}

void Land::setup(Node3D *p, const Ref<Shader> &land, const Ref<Shader> &holed, const Ref<Shader> &water, Jobs *j) {
	parent = p; jobs = j; for (auto &m : hmats) { m.instantiate(); m->set_shader(holed); }
	for (int l = 0; l < LEVELS; l++) { mats[l].instantiate(); mats[l]->set_shader(land); wmats[l].instantiate(); wmats[l]->set_shader(water); }
	set_view(view, K);
}
void Land::set_param(const char *name, const Variant &v) { for (int l = 0; l < LEVELS; l++) { mats[l]->set_shader_parameter(name, v); wmats[l]->set_shader_parameter(name, v); } for (auto &m : hmats) m->set_shader_parameter(name, v); }
void Land::set_view(float v, float k) {
	view = v; K = k;
	for (int l = 0; l < LEVELS; l++) { const float e = float(64 << l) * 2.f * K; for (auto &m : { mats[l], wmats[l] }) m->set_shader_parameter("morph", Vector2(e * 0.66f, e * 0.96f)); if (l < 2 && hmats[l].is_valid()) hmats[l]->set_shader_parameter("morph", Vector2(e * 0.66f, e * 0.96f)); }
}

/** Плитка сетки 32×32: высоты, наклоны, покров; по краю — юбка, которая прячет стыки. */
void Land::build(int l, double x0, double z0, Built &b) const {
	const int cell = (64 << l) / N, M = N + 5; std::vector<float> H(M * M); const int ci = int(std::llround(x0 / 2)), cj = int(std::llround(z0 / 2)), st = cell / 2;
	for (int j = 0; j < M; j++) for (int i = 0; i < M; i++) H[j * M + i] = node(ci + (i - 2) * st, cj + (j - 2) * st);
	const int ring = N * 4, n = V1 * V1 + ring * 2; b.v.resize(n); b.n.resize(n); b.c.resize(n); b.m.resize(n * 4); b.u.resize(n); b.lo = 1e9f; b.hi = -1e9f;
	Vector3 *V = b.v.ptrw(), *NN = b.n.ptrw(); Color *C = b.c.ptrw(); uint8_t *Q = b.m.ptrw(); Vector2 *U = b.u.ptrw();
	for (int j = 0; j < V1; j++) for (int i = 0; i < V1; i++) {
		const int k = j * V1 + i, q = (j + 2) * M + i + 2; const float h = H[q]; b.lo = std::min(b.lo, h); b.hi = std::max(b.hi, h); float hc = h; const int oi = i & 1, oj = j & 1;
		if (oi && !oj) hc = (H[q - 1] + H[q + 1]) / 2; else if (!oi && oj) hc = (H[q - M] + H[q + M]) / 2; else if (oi && oj) { const int I = int((int64_t(std::llround(x0)) / cell + i - 1) / 2), J = int((int64_t(std::llround(z0)) / cell + j - 1) / 2); hc = (I + J) & 1 ? (H[q - M - 1] + H[q + M + 1]) / 2 : (H[q - M + 1] + H[q + M - 1]) / 2; }
		V[k] = Vector3(float(i * cell), h, float(j * cell)); U[k] = Vector2(hc, 0);
		const float sx = (H[q - 1] - H[q + 1]) * 0.75f + (H[q - 2] - H[q + 2]) * 0.125f, sz = (H[q - M] - H[q + M]) * 0.75f + (H[q - 2 * M] - H[q + 2 * M]) * 0.125f; NN[k] = Vector3(sx, 2.f * cell, sz).normalized();
		float o[8]; cover(x0 + i * cell, z0 + j * cell, o); C[k] = Color(std::sqrt(o[0]), std::sqrt(o[1]), std::sqrt(o[2]), o[7]); for (int c = 0; c < 4; c++) Q[k * 4 + c] = uint8_t(o[3 + c] * 255.f + 0.5f);
	}
	std::vector<int> R4; for (int i = 0; i < N; i++) R4.push_back(i); for (int j = 0; j < N; j++) R4.push_back(j * V1 + N); for (int i = N; i > 0; i--) R4.push_back(N * V1 + i); for (int j = N; j > 0; j--) R4.push_back(j * V1);
	const int s0 = V1 * V1; for (int o = 0; o < 2; o++) for (int k = 0; k < ring; k++) { const int p = s0 + o * ring + k, v = R4[k]; V[p] = V[v]; NN[p] = NN[v]; C[p] = C[v]; memcpy(Q + p * 4, Q + v * 4, 4); U[p] = Vector2(U[v].x, o ? 1.f : 0.002f); }
	std::vector<int32_t> I; I.reserve(N * N * 6 + ring * 6); const auto tri = [&I](int a, int b, int c) { I.push_back(a); I.push_back(c); I.push_back(b); };
	for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) { const int a = j * V1 + i, e = a + 1, c = a + V1, d = c + 1; if ((i + j) & 1) { tri(a, c, d); tri(a, d, e); } else { tri(a, c, e); tri(e, c, d); } }
	for (int k = 0; k < ring; k++) { const int m = (k + 1) % ring, a = s0 + k, e = s0 + m, c = a + ring, d = e + ring; tri(a, e, c); tri(e, d, c); }
	b.i.resize(I.size()); memcpy(b.i.ptrw(), I.data(), I.size() * 4);
	if (b.lo < 0.3f) { // вода: та же сетка на уровне моря, глубина — в вершинах
		b.wv.resize(V1 * V1); b.wu.resize(V1 * V1); Vector3 *W = b.wv.ptrw(); Vector2 *wu = b.wu.ptrw(); for (int k = 0; k < V1 * V1; k++) { W[k] = Vector3(V[k].x, 0, V[k].z); wu[k] = Vector2(V[k].y, U[k].x); }
		std::vector<int32_t> J; for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) { const int a = j * V1 + i, e = a + 1, c = a + V1, d = c + 1; if (std::min({ V[a].y, V[e].y, V[c].y, V[d].y, U[a].x, U[e].x, U[c].x, U[d].x }) > 0.35f) continue; for (int q : { a, e, c, e, d, c }) J.push_back(q); }
		b.wi.resize(J.size()); if (!J.empty()) memcpy(b.wi.ptrw(), J.data(), J.size() * 4);
	}
}

static uint64_t key(int l, int i, int j) { return (uint64_t(l) << 48) | (uint64_t(uint32_t(i) & 0xffffff) << 24) | (uint32_t(j) & 0xffffff); }

void Land::update(double ex, double ez, double nox, double noz) {
	const bool moved = nox != ox || noz != oz; ox = nox; oz = noz;
	for (auto &t : tiles) { t.second->wanted = false; if (moved) for (auto *m : { t.second->land, t.second->water }) if (m) m->set_position(Vector3(float(t.second->x - ox), 0, float(t.second->z - oz))); }
	want_left = 0; std::vector<Tile *> show;
	// спускаемся от крупных плиток к мелким; крупная остаётся на экране, пока не готовы все четыре её части
	std::function<bool(int, int, int)> walk = [&](int l, int i, int j) -> bool {
		const double S = 64 << l, x = i * S, z = j * S, dx = std::max({ x - ex, 0.0, ex - x - S }), dz = std::max({ z - ez, 0.0, ez - z - S }), d = std::sqrt(dx * dx + dz * dz);
		if (d > view + 400) return true;
		auto &p = tiles[key(l, i, j)]; if (!p) { p = std::make_unique<Tile>(); p->l = l; p->x = x; p->z = z; }
		Tile *t = p.get(); t->wanted = true;
		if (l > 0 && d < S * K) { const size_t m = show.size(); bool ok = true; for (int a = 0; a < 4; a++) ok &= walk(l - 1, i * 2 + (a & 1), j * 2 + (a >> 1)); if (ok) return true; show.resize(m); if (t->ready) { show.push_back(t); return true; } if (t->land == nullptr) want_left++; }
		if (t->ready) { show.push_back(t); return true; }
		if (!t->shown) { // shown здесь — «уже заказана»
			t->shown = true; pending++; auto b = std::make_shared<Built>(); const uint64_t id = key(l, i, j);
			jobs->add([this, l, x, z, b] { build(l, x, z, *b); }, [this, id, b, l, x, z] {
				pending--; auto it = tiles.find(id); if (it == tiles.end()) return; Tile *t = it->second.get(); t->ready = true; t->lo = b->lo; t->hi = b->hi; if (b->hi < -5.f && b->wi.is_empty()) return;
				Array A; A.resize(Mesh::ARRAY_MAX); A[Mesh::ARRAY_VERTEX] = b->v; A[Mesh::ARRAY_NORMAL] = b->n; A[Mesh::ARRAY_COLOR] = b->c; A[Mesh::ARRAY_TEX_UV] = b->u; A[Mesh::ARRAY_CUSTOM0] = b->m; A[Mesh::ARRAY_INDEX] = b->i;
				Ref<ArrayMesh> m; m.instantiate(); m->add_surface_from_arrays(Mesh::PRIMITIVE_TRIANGLES, A, TypedArray<Array>(), Dictionary(), BitField<Mesh::ArrayFormat>(uint64_t(Mesh::ARRAY_CUSTOM_RGBA8_UNORM) << Mesh::ARRAY_FORMAT_CUSTOM0_SHIFT)); m->surface_set_material(0, mats[l]);
				const float S = float(64 << l), drop = S / N * 1.4f + 1.f; m->set_custom_aabb(AABB(Vector3(0, b->lo - drop, 0), Vector3(S, b->hi - b->lo + drop + 1.f, S)));
				t->land = memnew(MeshInstance3D); t->land->set_mesh(m); if (l < 2) { static const char *CUT[4] = { "cut0", "cut1", "cut2", "cut3" }; int n = 0; Vector4 turn; for (const Cut &c : cuts) { const float e = std::hypot(c.hx, c.hz); if (n > 3 || c.x < x - e || c.z < z - e || c.x > x + S + e || c.z > z + S + e) continue; if (!n) m->surface_set_material(0, hmats[l]); t->land->set_instance_shader_parameter(CUT[n], Vector4(float(c.x - x), float(c.z - z), c.hx, c.hz)); turn[n++] = c.r; } if (n) t->land->set_instance_shader_parameter("turn", turn); } t->land->set_position(Vector3(float(x - ox), 0, float(z - oz))); t->land->set_visible(false); if (l > 3) t->land->set_cast_shadows_setting(GeometryInstance3D::SHADOW_CASTING_SETTING_OFF); parent->add_child(t->land);
				if (!b->wi.is_empty()) { Array W; W.resize(Mesh::ARRAY_MAX); W[Mesh::ARRAY_VERTEX] = b->wv; W[Mesh::ARRAY_TEX_UV] = b->wu; W[Mesh::ARRAY_INDEX] = b->wi; Ref<ArrayMesh> w; w.instantiate(); w->add_surface_from_arrays(Mesh::PRIMITIVE_TRIANGLES, W); w->surface_set_material(0, wmats[l]); w->set_custom_aabb(AABB(Vector3(0, -1, 0), Vector3(S, 2, S))); t->water = memnew(MeshInstance3D); t->water->set_mesh(w); t->water->set_position(Vector3(float(x - ox), 0, float(z - oz))); t->water->set_visible(false); t->water->set_cast_shadows_setting(GeometryInstance3D::SHADOW_CASTING_SETTING_OFF); t->water->set_gi_mode(GeometryInstance3D::GI_MODE_DISABLED); parent->add_child(t->water); }
			}, float(d + l * 40));
		}
		want_left++; return false;
	};
	const int top = LEVELS - 1; const double S = 64 << top; const int i0 = int(std::floor((ex - view) / S)), i1 = int(std::floor((ex + view) / S)), j0 = int(std::floor((ez - view) / S)), j1 = int(std::floor((ez + view) / S));
	for (int j = j0; j <= j1; j++) for (int i = i0; i <= i1; i++) walk(top, i, j);
	std::unordered_map<Tile *, bool> on; for (Tile *t : show) on[t] = true;
	for (auto it = tiles.begin(); it != tiles.end();) {
		Tile *t = it->second.get(); const bool v = on.count(t) > 0; for (auto *m : { t->land, t->water }) if (m && m->is_visible() != v) m->set_visible(v);
		if (!t->wanted && (t->ready || !t->shown)) { for (auto *m : { t->land, t->water }) if (m) m->queue_free(); it = tiles.erase(it); } else ++it;
	}
}

} // namespace five
