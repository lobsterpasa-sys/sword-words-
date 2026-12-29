#include "grass.h"

namespace five {

static inline uint32_t mixh(uint32_t h) { h ^= h >> 16; h *= 0x7feb352du; h ^= h >> 15; h *= 0x846ca68bu; h ^= h >> 16; return h; }
static inline float rnd(int i, int j, int k) { return float(mixh(uint32_t(i) * 73856093u ^ uint32_t(j) * 19349663u ^ uint32_t(k) * 83492791u) >> 8) / 16777216.f; }
// тот же шум, что в шейдере земли, — чтобы сухие пятна совпадали
static float hash12(float x, float y) { auto fr = [](float v) { return v - std::floor(v); }; float a = fr(x * .1031f), b = fr(y * .1031f), c = fr(x * .1031f); const float d = a * (b + 33.33f) + b * (c + 33.33f) + c * (a + 33.33f); a += d; b += d; c += d; return fr((a + b) * c); }
static float vnoise(float x, float y) { const float i = std::floor(x), j = std::floor(y); float u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerpf(lerpf(hash12(i, j), hash12(i + 1, j), u), lerpf(hash12(i, j + 1), hash12(i + 1, j + 1), u), v); }
static float fbm(float x, float y) { return vnoise(x, y) * .5f + vnoise(x * 2.03f + 17.1f, y * 2.03f + 17.1f) * .27f + vnoise(x * 4.1f + 5.3f, y * 4.1f + 5.3f) * .15f + vnoise(x * 8.3f + 9.7f, y * 8.3f + 9.7f) * .08f; }

// ---------- плитки: слой, прямоугольник; номера те же, что в шейдере ----------
enum { G_SHORT = 0, G_WISP = 2, G_SEED = 4, G_DRY = 6, F0 = 8, REED = 24, FERN = 26, DOCK = 27, WHEAT = 28, RYE = 29, OATS = 30, FLAX = 31, NETTLE = 32, TILES = 34 };
enum { POPPY = F0, CORN, DAISY, BUTTER, CLOVER, BELL, MALLOW, YARROW, TANSY, LUPIN, LAVENDER, HEATHER, FOXGLOVE, DAISY2, BUTTER2, POPPY2 };

void Grass::setup(Node3D *p, Jobs *j, const Land *l, const Paint *pa, const Climate *c, const Ref<ShaderMaterial> &m) {
	parent = p; jobs = j; land = l; paint = pa; clim = c; mat = m; PackedVector4Array r; PackedFloat32Array lay; const auto add = [&](float x, float y, float w, float h, int L) { const float e = .0016f; r.push_back(Vector4(x + e, y + e, w - 2 * e, h - e)); lay.push_back(float(L)); };
	for (int k = 0; k < 8; k++) add((k & 1) * .5f, (k >> 1) * .25f, .5f, .25f, 23); for (int k = 0; k < 16; k++) add((k & 3) * .25f, (k >> 2) * .25f, .25f, .25f, 20); add(0, 0, .25f, .5f, 21); add(.25f, 0, .25f, .5f, 21); add(.5f, 0, .5f, .25f, 21); add(.5f, .25f, .5f, .25f, 21); add(0, .5f, .5f, .5f, 21); add(.5f, .5f, .5f, .5f, 21); add(0, 0, .5f, .5f, 22); add(.5f, 0, .5f, .5f, 22); add(0, .5f, .25f, .25f, 22); add(.25f, .5f, .25f, .25f, 22);
	mat->set_shader_parameter("rect", r); mat->set_shader_parameter("lay", lay); mat->set_shader_parameter("reach", reach); mat->set_shader_parameter("near", near);
	// кустик: пять вееров стоят кругом и отклоняются наружу — сверху это густая кочка, а не звёздочка из трёх полосок
	constexpr int FANS = 5; PackedVector3Array v; PackedVector2Array uv, u2; PackedInt32Array ix; for (int k = 0; k < FANS; k++) {
		static const float LEAN[FANS] = { .24f, .13f, .20f, .10f, .17f }, WIDE[FANS] = { .32f, .37f, .29f, .35f, .33f }, TALL[FANS] = { .90f, 1.f, .82f, .96f, .88f }, TURN[FANS] = { .0f, .22f, -.18f, .12f, -.10f }; const float a = k * TAU_F / FANS + TURN[k], nx = std::cos(a), nz = std::sin(a); const int b = int(v.size());
		for (int y = 0; y < 3; y++) for (int e = -1; e <= 1; e += 2) { const float t = y * .5f, o = .055f + LEAN[k] * t * (.45f + .55f * t), w = WIDE[k] * (.86f + .14f * t); v.push_back(Vector3(nx * o - nz * w * e, t * TALL[k], nz * o + nx * w * e)); uv.push_back(Vector2((k & 1 ? -e : e) * .5f + .5f, 1 - t)); u2.push_back(Vector2(float(k), a)); }
		for (int y = 0; y < 2; y++) { const int q = b + y * 2; for (int d : { 0, 1, 2, 1, 3, 2 }) ix.push_back(q + d); } // лицо — наружу
	}
	star.instantiate(); Array A; A.resize(Mesh::ARRAY_MAX); A[Mesh::ARRAY_VERTEX] = v; A[Mesh::ARRAY_TEX_UV] = uv; A[Mesh::ARRAY_TEX_UV2] = u2; A[Mesh::ARRAY_INDEX] = ix; star->add_surface_from_arrays(Mesh::PRIMITIVE_TRIANGLES, A); star->surface_set_material(0, mat);
}

// ---------- что застроено ----------
void Grass::town(const Town &t, bool on) {
	if (!on) { masks.erase(t.id); return; } const auto d = t.d; if (!d) return; const int id = t.id; const double tx = t.x, tz = t.z; const float R = t.r + 12; auto m = std::make_shared<Mask>(); m->n = int(R * 4) + 2; m->x0 = tx - m->n * .25; m->z0 = tz - m->n * .25; pending++;
	jobs->add([this, d, m, tx, tz] {
		m->a.assign(size_t(m->n) * m->n, 0); const float o = m->n * .25f; const auto put = [&](const RectR &q, float pad, float y0, float y1, bool round) {
			const float gy = land->ground(tx + q.x, tz + q.z); if (y0 > gy + 1.3f || y1 < gy - .3f) return; float a, b, c, e; q.bounds(a, b, c, e); const int i0 = std::max(0, int((a - pad + o) * 2)), i1 = std::min(m->n - 1, int((c + pad + o) * 2)), j0 = std::max(0, int((b - pad + o) * 2)), j1 = std::min(m->n - 1, int((e + pad + o) * 2));
			for (int j = j0; j <= j1; j++) for (int i = i0; i <= i1; i++) { const float x = (i + .5f) * .5f - o, z = (j + .5f) * .5f - o; if (round ? std::hypot(x - q.x, z - q.z) < q.hx + pad : q.contains(x, z, pad)) { const float g = land->ground(tx + x, tz + z); if (y0 < g + .55f && y1 > g + .04f) m->a[size_t(j) * m->n + i] = 1; } }
		};
		for (const Solid &s : d->solids) put(s.q, .12f, s.t == 1 ? std::min(s.ya, s.yb) - 1.f : s.y0, s.t == 1 ? std::max(s.ya, s.yb) : s.y1, s.t == 2); for (const Room &r : d->rooms) put(r.rect, .1f, r.y0 - 1.f, r.y1, false);
		for (const Cave &c : d->caves) for (int j = 0; j < m->n; j++) for (int i = 0; i < m->n; i++) { const float x = (i + .5f) * .5f - o, z = (j + .5f) * .5f - o; bool bad = false; for (int k = 0; k < 4 && !bad; k++) { const float X = x + (k & 1 ? .2f : -.2f), Z = z + (k & 2 ? .2f : -.2f); const int q = c.at(X, Z); if (q < 0 || !c.kind[q]) continue; bad = c.cut(q) || (!c.empty(q) && (c.ce[q] == Cave::SKY || c.roof(q) > land->ground(tx + X, tz + Z) - .3f)); } if (bad) m->a[size_t(j) * m->n + i] = 1; }
	}, [this, m, id, tx, tz, R] { pending--; masks[id] = m; for (auto &e : cells) { Cell &c = *e.second; if (std::fabs(c.x0 + C * .5 - tx) < R + C && std::fabs(c.z0 + C * .5 - tz) < R + C) c.stale = true; } }, -400.f);
}
std::vector<std::shared_ptr<const Grass::Mask>> Grass::masks_at(double x0, double z0, double x1, double z1) const { std::vector<std::shared_ptr<const Mask>> o; for (const auto &e : masks) { const Mask &m = *e.second; const double s = m.n * .5; if (x1 > m.x0 && x0 < m.x0 + s && z1 > m.z0 && z0 < m.z0 + s) o.push_back(e.second); } return o; }

// ---------- клетка ----------
void Grass::grow(double x0, double z0, bool lite, const Paint::Snap &map, const std::vector<std::shared_ptr<const Mask>> &no, Made &o) const {
	struct One { float q, m[12], c[4], s[4]; }; std::vector<One> L; const int I = int(std::floor(x0 / C)), J = int(std::floor(z0 / C)); const float top = lite ? .22f : 1.f; const auto built = [&](double x, double z) { for (const auto &m : no) if (m->at(x, z)) return true; return false; };
	const auto put = [&](double x, double z, float y, float w, float h, int tile, float q, float r, float yaw, const float col[3], float a) {
		const float gx = (land->height(x + .4, z) - land->height(x - .4, z)) / .8f, gz = (land->height(x, z + .4) - land->height(x, z - .4)) / .8f, cx = std::cos(yaw), sz = std::sin(yaw); One e; e.q = q; const float X[3] = { cx * w, (gx * cx + gz * sz) * w, sz * w }, Z[3] = { -sz * w, (-gx * sz + gz * cx) * w, cx * w }; const float lean = .10f * (r - .5f) * h; const float P[3] = { float(x - x0), y - (tile < 24 ? .10f * h : .015f), float(z - z0) };
		const float M[12] = { X[0], lean, Z[0], P[0], X[1], h, Z[1], P[1], X[2], lean * .6f, Z[2], P[2] }; memcpy(e.m, M, 48); e.c[0] = col[0]; e.c[1] = col[1]; e.c[2] = col[2]; e.c[3] = a; e.s[0] = float(tile); e.s[1] = q; e.s[2] = r; e.s[3] = h; L.push_back(e); o.lo = std::min(o.lo, y); o.hi = std::max(o.hi, y + h * 1.25f);
	};
	// хлеба рядами
	const auto F = paint->fields_in(x0, z0, x0 + C, z0 + C); float cv[8], W[7], m[4];
	for (const Field *f : F) {
		const std::string t = f->type.utf8().get_data(); int tile = -1; float row = .46f, st = .5f, w = .62f, h = 1.f; if (t == "wheat") tile = WHEAT; else if (t == "rye") { tile = RYE; h = 1.12f; } else if (t == "oats") tile = OATS; else if (t == "flax") { tile = FLAX; h = .72f; } else if (t == "lavender") { tile = LAVENDER; row = 1.15f; st = .42f; w = .66f; h = .62f; } else if (t == "herbs") { tile = DOCK; row = .8f; st = .5f; w = .6f; h = .4f; } else continue;
		const RectR &r = f->r; float a = 1e9f, b = -1e9f, c = 1e9f, d = -1e9f; for (int k = 0; k < 4; k++) { const float x = float(x0) + (k & 1) * C, z = float(z0) + (k >> 1) * C, u = r.lx(x, z), v = r.lz(x, z); a = std::min(a, u); b = std::max(b, u); c = std::min(c, v); d = std::max(d, v); }
		const int i0 = int(std::ceil((std::max(a, -r.hx + .3f)) / row)), i1 = int(std::floor(std::min(b, r.hx - .3f) / row)), j0 = int(std::ceil(std::max(c, -r.hz + .3f) / st)), j1 = int(std::floor(std::min(d, r.hz - .3f) / st));
		for (int i = i0; i <= i1; i++) for (int j = j0; j <= j1; j++) { const float q = rnd(i, j, f->seed), e = rnd(i, j, f->seed + 1); if (q > top) continue; const float u = i * row + (e - .5f) * row * .3f, v = (j + q) * st; const double x = r.wx(u, v), z = r.wz(u, v); if (x < x0 || z < z0 || x >= x0 + C || z >= z0 + C) continue; if (built(x, z)) continue; map.sample(x, z, m); if (std::max(m[1], m[2]) > .5f) continue; const float y = land->height(x, z); land->cover(x, z, cv); int k = tile; float H = h * (.88f + .2f * e) * (.9f + .2f * vnoise(float(x) * .12f, float(z) * .12f)), ww = w; if (t == "herbs") { const int s = ((i % 4) + 4) % 4; k = s == 0 ? DOCK : s == 1 ? NETTLE : s == 2 ? LAVENDER : MALLOW; H = s == 1 ? .6f : .42f; ww = s == 0 ? .8f : .5f; } put(x, z, y, ww, H, k, q, e, q * 40, cv, .0f); }
	}
	const int n = int(C * C * dens); const float s0 = rnd(I, J, 1), s1 = rnd(I, J, 2); const bool wildfl = true;
	for (int k = 0; k < n; k++) {
		const float q = (k + .5f) / n; if (q > top) break; float u = s0 + k * .7548776662f, v = s1 + k * .5698402910f; u -= std::floor(u); v -= std::floor(v); const float r1 = rnd(I * 131 + k, J, 3), r2 = rnd(I, J * 137 + k, 4), r3 = rnd(I + k, J - k, 5); u = satf(u + (r1 - .5f) * .03f); v = satf(v + (r2 - .5f) * .03f);
		const double x = x0 + u * C, z = z0 + v * C; map.sample(x, z, m); const float hard = std::max({ m[0], m[2], m[1] * .92f }); if (hard > .46f || (m[3] > .4f)) continue; const float side = satf(1 - hard * 2.1f); // у дороги трава ниже
		const float y = land->height(x, z); if (y < .16f) continue; if (built(x, z)) continue; const float fx = float(x), fz = float(z); land->cover(x, z, cv); const float dirt = cv[4], snow = cv[5], forest = cv[6], des = cv[7], rock = cv[3]; if (snow > .5f) continue; const float n2 = fbm(fx * .31f + 3.7f, fz * .31f + 3.7f), n1 = fbm(fx * .07f, fz * .07f), wood = smooth(.25f, .75f, forest + (n2 - .5f) * .7f), sand = std::max(des, smooth(.4f, .8f, dirt));
		const float sl = std::hypot(land->height(x + 1, z) - y, land->height(x, z + 1) - y); float g = (1 - sand * .97f) * (1 - wood * .62f) * (1 - smooth(.55f, .95f, sl)) * (1 - snow) * (1 - rock * .6f); if (r1 > g * 1.02f) continue; clim->at(x, z, W); const float *w = W + 2; const float dry = smooth(.52f, .72f, n1) * .8f, tall = smooth(.35f, .68f, fbm(fx * .035f + 11, fz * .035f - 6)) * side * (1 - wood * .6f);
		float col[3] = { cv[0] * 1.05f, cv[1] * 1.05f, cv[2] * 1.05f }; if (dry > 0) { col[0] *= lerpf(1, 1.24f, dry); col[1] *= lerpf(1, 1.10f, dry); col[2] *= lerpf(1, .84f, dry); } const float var = .80f + .34f * r2; { const float L = col[0] * .3f + col[1] * .6f + col[2] * .1f, k = (1 - dry * .7f); col[0] = lerpf(col[0], L * .72f, .55f * k) * var; col[1] = lerpf(col[1], L * 1.22f, .55f * k) * var; col[2] = lerpf(col[2], L * .34f, .55f * k) * var; }
		int tile = r3 < .5f ? G_SHORT : G_WISP; if (tall > .45f && r2 < .55f) tile = G_SEED; if (dry > .35f && r3 > 1 - dry * .55f) tile = G_DRY; float h = lerpf(.36f, .82f, tall) * lerpf(.55f, 1.f, side) * (.75f + .5f * r1), ww = clampf(h * 1.75f, .30f, 1.f) * (.86f + .3f * r2); tile += int(r1 * 1024) & 1;
		if (wood > .5f) { if (r3 > .93f && fbm(fx * .11f + 31, fz * .11f) > .56f) { tile = NETTLE + (k & 1); h = .5f + .3f * r1; ww = .62f; } else h *= .9f; }
		else if (wildfl && sand < .2f && side > .35f) { // цветы пятнами: у каждого вида свои поляны
			static const int SETS[5][6] = { { POPPY, CORN, DAISY, BUTTER, CLOVER, BELL }, { HEATHER, LUPIN, YARROW, DAISY2, BELL, HEATHER }, { FOXGLOVE, BELL, DAISY, LUPIN, BUTTER2, CLOVER }, { TANSY, POPPY2, YARROW, TANSY, POPPY2, MALLOW }, { LAVENDER, POPPY, TANSY, MALLOW, DAISY2, POPPY2 } }; int R = 0; for (int a = 1; a < 5; a++) if (w[a] > w[R]) R = a; const int s = int(rnd(I, J, 60 + k % 6) * 5.99f) * 0 + k % 6; const float fl = fbm(fx * .045f + s * 19.7f, fz * .045f - s * 7.3f); if (r3 < .55f * smooth(.60f, .74f, fl) + .012f) { put(x + .1f * std::cos(r1 * 50), z + .1f * std::sin(r1 * 50), y, ww * .92f, h * .66f, G_SHORT + (k & 1), q, r3, r2 * 51, col, wood); tile = SETS[R][s]; h = (.36f + .16f * r1) * lerpf(.75f, 1.12f, tall); ww = .5f; } // цветок растёт из травы, а не из голой земли
			else if (r3 > .992f) { tile = DOCK; h = .34f; ww = .8f; }
		}
		put(x, z, y, ww, h, tile, q, r2, r1 * 44, col, wood);
	}
	// камыш у пресной воды
	for (int k = 0; k < 46; k++) { const float q = rnd(I, J * 7 + k, 21); if (q > top) continue; const double x = x0 + rnd(I + k * 5, J, 22) * C, z = z0 + rnd(I, J + k * 9, 23) * C; const float y = land->height(x, z); if (y > .22f || y < -.55f) continue; clim->at(x, z, W); if (fbm(float(x) * .05f, float(z) * .05f) < .5f) continue; land->cover(x, z, cv); if (cv[4] > .65f || built(x, z)) continue; map.sample(x, z, m); if (std::max({ m[0], m[1], m[2] }) > .3f) continue; put(x, z, y, .95f, 1.5f + .7f * q, REED + (k & 1), q, q, q * 60, cv, 0); }
	std::sort(L.begin(), L.end(), [](const One &a, const One &b) { return a.q < b.q; }); o.n = int(L.size()); o.b.resize(L.size() * 20); float *p = o.b.data(); for (const One &e : L) { memcpy(p, e.m, 48); memcpy(p + 12, e.c, 16); memcpy(p + 16, e.s, 16); p += 20; }
}

void Grass::set_view(float r, float k) { r = std::max(24.f, r); const float d = 9.f * k; if (std::fabs(r - reach) < .1f && std::fabs(d - dens) < .01f) return; if (parent) jobs->flush(); reach = r; dens = d; if (mat.is_valid()) { mat->set_shader_parameter("reach", reach); mat->set_shader_parameter("thick", clampf(std::pow(std::max(k, .05f), -.3f), 1.f, 1.5f)); } for (auto &e : cells) e.second->stale = true; want = true; }
void Grass::update(double ex, double ez, double ox, double oz) {
	if (!parent) return; const bool jump = ox != lox || oz != loz; lox = ox; loz = oz; const int n = int(reach / C) + 1, ci = int(std::floor(ex / C)), cj = int(std::floor(ez / C)); want = false; const auto dist = [&](const Cell &c) { return float(std::hypot(std::max(0., std::fabs(c.x0 + C * .5 - ex) - C * .5), std::max(0., std::fabs(c.z0 + C * .5 - ez) - C * .5))); };
	if (jump) for (auto &e : cells) if (e.second->node) e.second->node->set_position(Vector3(float(e.second->x0 - ox), 0, float(e.second->z0 - oz)));
	if (paint->ready()) for (int j = cj - n; j <= cj + n; j++) for (int i = ci - n; i <= ci + n; i++) {
		auto it = cells.find(key(i, j)); std::shared_ptr<Cell> c; if (it != cells.end()) c = it->second; else { c = std::make_shared<Cell>(); c->x0 = double(i) * C; c->z0 = double(j) * C; c->stale = true; c->lite = true; if (dist(*c) > reach) continue; cells[key(i, j)] = c; } const float d = dist(*c); const bool full = d < 34; if (!c->stale && !(full && c->lite)) continue; if (c->job) continue; if (pending > 24) { want = true; continue; }
		c->stale = false; c->lite = !full; c->job = ++serial; pending++; auto m = std::make_shared<Made>(); const auto snap = std::make_shared<Paint::Snap>(paint->snap()); const auto no = masks_at(c->x0, c->z0, c->x0 + C, c->z0 + C); const bool lite = c->lite; jobs->add([this, c, m, snap, no, lite] { grow(c->x0, c->z0, lite, *snap, no, *m); }, [this, c, m] {
			pending--; c->job = 0; c->live = true; c->shown = -1; if (c->node) { c->node->queue_free(); c->node = nullptr; } c->n = m->n; if (!m->n) return; auto f = cells.find(key(int(std::floor(c->x0 / C + .5)), int(std::floor(c->z0 / C + .5)))); if (f == cells.end() || f->second != c) return;
			Ref<MultiMesh> mm; mm.instantiate(); mm->set_transform_format(MultiMesh::TRANSFORM_3D); mm->set_use_colors(true); mm->set_use_custom_data(true); mm->set_mesh(star); mm->set_instance_count(m->n); PackedFloat32Array b; b.resize(int64_t(m->b.size())); memcpy(b.ptrw(), m->b.data(), m->b.size() * 4); mm->set_buffer(b); mm->set_visible_instance_count(0);
			c->node = memnew(MultiMeshInstance3D); c->node->set_multimesh(mm); c->node->set_cast_shadows_setting(GeometryInstance3D::SHADOW_CASTING_SETTING_OFF); c->node->set_custom_aabb(AABB(Vector3(-1.5f, m->lo - .5f, -1.5f), Vector3(C + 3, m->hi - m->lo + 1.f, C + 3))); parent->add_child(c->node); c->node->set_position(Vector3(float(c->x0 - lox), 0, float(c->z0 - loz)));
		}, d + 5);
	} else want = true;
	for (auto it = cells.begin(); it != cells.end();) { Cell &c = *it->second; const float d = dist(c); if (d > reach + C * 1.5f) { if (c.node) c.node->queue_free(); c.node = nullptr; it = cells.erase(it); continue; } if (c.node) { const float f = part(d) * (c.lite ? 1.f / .22f : 1.f); const int s = std::min(c.n, int(std::ceil(c.n * std::min(1.f, f * 1.03f) + 1))); if (c.shown < 0 || std::abs(s - c.shown) > std::max(3, c.n / 40) || s < c.shown) { c.shown = s; Ref<MultiMesh> mm = c.node->get_multimesh(); mm->set_visible_instance_count(s); } } ++it; }
}

} // namespace five
