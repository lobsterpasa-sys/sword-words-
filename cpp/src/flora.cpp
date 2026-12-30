#include "flora.h"
#include <godot_cpp/classes/json.hpp>

namespace five {

// ---------- случай и пятна ----------
static inline uint32_t mixh(uint32_t h) { h ^= h >> 16; h *= 0x7feb352du; h ^= h >> 15; h *= 0x846ca68bu; h ^= h >> 16; return h; }
static inline float rnd(int i, int j, int k) { return float(mixh(uint32_t(i) * 73856093u ^ uint32_t(j) * 19349663u ^ uint32_t(k) * 83492791u) >> 8) / 16777216.f; }
static float noise(double x, double z, int s) { const int i = int(std::floor(x)), j = int(std::floor(z)); float u = float(x - i), v = float(z - j); u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerpf(lerpf(rnd(i, j, s), rnd(i + 1, j, s), u), lerpf(rnd(i, j + 1, s), rnd(i + 1, j + 1, s), u), v); }
static float fbm(double x, double z, int s) { return noise(x, z, s) * .55f + noise(x * 2.1 + 7, z * 2.1, s + 1) * .3f + noise(x * 4.3, z * 4.3 + 3, s + 2) * .15f; }

/** Что даёт растение. Порядок — номер в Flora::crop. */
static const char *GIFT[] = { "", "mushroom", "nettle", "herbs", "mint", "chamomile", "yarrow", "arnica", "moonwort", "berries", "wood" };
static const std::pair<const char *, int> GIVES[] = { { "bolete0", 1 }, { "girolle0", 1 }, { "nettle0", 2 }, { "dandelion0", 3 }, { "celandine0", 3 }, { "dock0", 3 }, { "mint0", 4 }, { "chamomile0", 5 }, { "yarrow0", 6 }, { "arnica0", 7 }, { "moonwort0", 8 }, { "berry0", 9 }, { "brush0", 10 }, { "brush1", 10 } };
static int64_t crop_id(double x, double z) { return ((int64_t(std::floor(x * 4)) + (1 << 20)) << 22) + int64_t(std::floor(z * 4)) + (1 << 20); }

bool Climate::load(const String &path) { const PackedByteArray raw = load_packed(path); if (raw.is_empty()) return false; In in(raw); in.u32(); n = in.u32(); st = in.f32(); a.assign(in.p, in.p + size_t(n) * n * 7); return true; }
void Climate::at(double x, double z, float o[7]) const {
	if (!n) { for (int c = 0; c < 7; c++) o[c] = c < 3 ? .5f : 0.f; return; }
	const float h = (n - 1) * .5f, u = clampf(float(x / st) + h, 0, n - 1.001f), v = clampf(float(z / st) + h, 0, n - 1.001f); const int i = int(u), j = int(v); const float fu = u - i, fv = v - j;
	for (int c = 0; c < 7; c++) { const uint8_t *p = &a[size_t(c) * n * n + size_t(j) * n + i]; o[c] = lerpf(lerpf(p[0], p[1], fu), lerpf(p[n], p[n + 1], fu), fv) / 255.f; }
}

// ---------- загрузка ----------
static Ref<ArrayMesh> read_mesh(const Array &lod, const uint8_t *base, const Ref<Material> &bark, const Ref<Material> &leaf) {
	Ref<ArrayMesh> m; m.instantiate();
	for (int k = 0; k < 2; k++) {
		if (lod[k].get_type() != Variant::DICTIONARY) continue; const Dictionary d = lod[k]; const int n = d["n"], ni = d["k"], lay = d["l"]; const uint8_t *p = base + int64_t(d["o"]); const Array lo = d["lo"], st = d["st"], ul = d["ul"], us = d["us"]; const Vector3 L(lo[0], lo[1], lo[2]), Q(st[0], st[1], st[2]); const Vector2 UL(ul[0], ul[1]), US(us[0], us[1]);
		const uint16_t *P = (const uint16_t *)p, *U = P + size_t(n) * 3; const int8_t *N = (const int8_t *)(U + size_t(n) * 2), *G = N + size_t(n) * 4; const uint8_t *C = (const uint8_t *)(G + size_t(n) * 4); const uint8_t *I = C + size_t(n) * 4;
		PackedVector3Array v, nn; PackedVector2Array uv, uv2; PackedFloat32Array t; PackedColorArray c; PackedInt32Array ix; v.resize(n); nn.resize(n); uv.resize(n); uv2.resize(n); t.resize(n * 4); c.resize(n + 1); c.resize(n); /* запас в один цвет: эмулятор телефона читает чуть дальше конца */ ix.resize(ni);
		for (int i = 0; i < n; i++) {
			v.set(i, L + Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) * Q); nn.set(i, Vector3(N[i * 4], N[i * 4 + 1], N[i * 4 + 2]).normalized()); uv.set(i, UL + Vector2(U[i * 2], U[i * 2 + 1]) * US); uv2.set(i, Vector2(float(lay), 0));
			for (int q = 0; q < 4; q++) t.set(i * 4 + q, q < 3 ? G[i * 4 + q] / 127.f : (G[i * 4 + 3] < 0 ? -1.f : 1.f)); c.set(i, Color(C[i * 4] / 255.f, C[i * 4 + 1] / 255.f, C[i * 4 + 2] / 255.f, C[i * 4 + 3] / 255.f));
		}
		for (int i = 0; i < ni; i += 3) { uint32_t q[3]; memcpy(q, I + size_t(i) * 4, 12); ix.set(i, q[0]); ix.set(i + 1, q[2]); ix.set(i + 2, q[1]); }
		Array a; a.resize(Mesh::ARRAY_MAX); a[Mesh::ARRAY_VERTEX] = v; a[Mesh::ARRAY_NORMAL] = nn; a[Mesh::ARRAY_TANGENT] = t; a[Mesh::ARRAY_TEX_UV] = uv; a[Mesh::ARRAY_TEX_UV2] = uv2; a[Mesh::ARRAY_COLOR] = c; a[Mesh::ARRAY_INDEX] = ix; m->add_surface_from_arrays(Mesh::PRIMITIVE_TRIANGLES, a); m->surface_set_material(m->get_surface_count() - 1, k ? leaf : bark);
	}
	return m;
}

bool Flora::open(const String &dir, Node3D *par, Jobs *j, const Land *l, const Paint *p, const Climate *cl, const Towns &towns, const std::function<Ref<Shader>(const char *)> &shader) {
	parent = par; jobs = j; land = l; paint = p; clim = cl; const PackedByteArray raw = load_packed(dir + S("/flora.bin")); if (raw.is_empty()) { want = false; return false; }
	for (auto *m : { &leaf, &bark, &impm }) m->instantiate(); leaf->set_shader(shader("leaf")); bark->set_shader(shader("bark")); impm->set_shader(shader("far"));
	leaf->set_shader_parameter("tex_a", load_layers(S("res://tex/leaf_a.pkt"))); leaf->set_shader_parameter("tex_b", load_layers(S("res://tex/leaf_b.pkt"))); bark->set_shader_parameter("tex_a", load_layers(S("res://tex/bark_a.pkt"))); bark->set_shader_parameter("tex_b", load_layers(S("res://tex/bark_b.pkt"))); impm->set_shader_parameter("tex_a", load_layers(S("res://tex/imp_a.pkt"))); impm->set_shader_parameter("tex_b", load_layers(S("res://tex/imp_b.pkt")));
	In in(raw); in.u32(); const uint32_t jl = in.u32(); const Dictionary d = JSON::parse_string(String::utf8((const char *)in.p, jl)); const uint8_t *base = in.p + jl; const Array M = d["models"]; PackedVector4Array inf;
	for (int i = 0; i < M.size(); i++) {
		const Dictionary q = M[i]; Model m; m.name = String(q["name"]).utf8().get_data(); m.H = q["H"]; m.R = q["R"]; m.tr = q["tr"]; m.w = q["w"]; m.h = q["h"]; m.decid = int(q["decid"]) != 0; m.imp = q["im"]; m.vis = q["vis"]; const Array lod = q["lod"]; for (int k = 0; k < 3; k++) { m.mesh[k] = read_mesh(lod[k], base, bark, leaf); const Array sf = lod[k]; for (int e = 0; e < sf.size(); e++) if (sf[e].get_type() == Variant::DICTIONARY) m.tri[k] += int(Dictionary(sf[e])["k"]) / 3; } if (m.imp >= 0) { while (inf.size() <= m.imp) inf.push_back(Vector4()); inf.set(m.imp, Vector4(m.w, m.h, float(m.imp), m.decid ? 1.f : 0.f)); } ids[m.name] = i; models.push_back(m);
	}
	crop.assign(models.size(), 0); for (const auto &g : GIVES) if (const int m = find(g.first); m >= 0) crop[size_t(m)] = uint8_t(g.second); moon = find("moonwort0");
	while (inf.size() < 96) inf.push_back(Vector4()); impm->set_shader_parameter("info", inf); lots.resize(models.size() * 3); shade.resize(models.size() * 3 * SN * SN);
	{ quad.instantiate(); PackedVector3Array v; PackedVector2Array uv; PackedInt32Array ix; for (int k = 0; k < 4; k++) { const float a = float(k & 1), b = float(k >> 1); v.push_back(Vector3(a - .5f, b, 0)); uv.push_back(Vector2(a, 1 - b)); } for (int k : { 0, 2, 1, 1, 2, 3 }) ix.push_back(k); Array a; a.resize(Mesh::ARRAY_MAX); a[Mesh::ARRAY_VERTEX] = v; a[Mesh::ARRAY_TEX_UV] = uv; a[Mesh::ARRAY_INDEX] = ix; quad->add_surface_from_arrays(Mesh::PRIMITIVE_TRIANGLES, a); quad->surface_set_material(0, impm); }
	for (const auto &t : towns.list) { if (t->clear.empty()) bare.push_back({ float(t->x), float(t->z), t->id >= 10000 ? std::max(t->r, 225.f) : t->r }); else for (const Vector3 &c : t->clear) bare.push_back({ c.x, c.z, c.y }); } say("растений: моделей ", int(models.size())); return true;
}

// ---------- где что растёт ----------
struct Pick { const char *n[4]; int k; float lo, hi; };
void Flora::clean(double x, double z, float r, std::vector<Bare> &o) const { for (const Bare &b : bare) { const double dx = b.x - x, dz = b.z - z, q = b.r + r + 12; if (dx * dx + dz * dz < q * q) o.push_back(b); } }

void Flora::grow(Chunk &c, float step, float mul) const {
	std::vector<Bare> no; clean(c.x0 + c.size * .5, c.z0 + c.size * .5, c.size * .71f, no); const int N = int(std::ceil(c.size / step)), gx = int(std::floor(c.x0 / c.size)) * N, gz = int(std::floor(c.z0 / c.size)) * N; const float q = c.size / N; const int S0 = c.far ? 700 : 0;
	auto id = [&](const char *n) { const int i = find(n); return i < 0 ? 0 : i; };
	static const char *OAK[] = { "oak1", "oak2", "oak3", "oak1" }, *BIR[] = { "birch1", "birch2", "birch1", "birch2" }, *BEE[] = { "beech0", "beech1", "beech0", "beech1" }, *LIN[] = { "linden1", "linden1", "linden0", "linden1" }, *MAP[] = { "maple1", "maple1", "maple0", "maple1" }, *ASH[] = { "ash0", "ash0", "ash0", "ash0" }, *SPR[] = { "spruce1", "spruce2", "spruce1", "spruce2" }, *PIN[] = { "pine1", "pine2", "pine0", "pine1" }, *WIL[] = { "willow0", "willow1", "willow1", "willow0" }, *POP[] = { "poplar0", "poplar0", "poplar0", "poplar0" }, *UMB[] = { "umbra0", "umbra1", "umbra1", "umbra0" }, *CYP[] = { "cypress0", "cypress1", "cypress1", "cypress0" }, *OLI[] = { "olive0", "olive1", "olive1", "olive0" }, *LAU[] = { "laurel0", "laurel0", "laurel0", "laurel0" }, *ACA[] = { "acacia0", "acacia1", "acacia1", "acacia0" }, *PAL[] = { "palm0", "palm1", "palm1", "palm0" }, *DEA[] = { "dead0", "dead1", "dead1", "dead0" }, *YNG[] = { "oak0", "birch0", "maple0", "linden0" };
	float W[7], cv[8]; c.lo = 1e9f; c.hi = -1e9f;
	for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) {
		const int I = gx + i, J = gz + j; const float h1 = rnd(I, J, S0 + 1), h2 = rnd(I, J, S0 + 2), h3 = rnd(I, J, S0 + 3), h4 = rnd(I, J, S0 + 4), h5 = rnd(I, J, S0 + 5); const float lx_ = (i + .5f + (h1 - .5f) * .92f) * q, lz_ = (j + .5f + (h2 - .5f) * .92f) * q; const double x = c.x0 + lx_, z = c.z0 + lz_;
		const float y = land->height(x, z); if (y < .75f) continue; bool bad = false; for (const Bare &b : no) if ((b.x - x) * (b.x - x) + (b.z - z) * (b.z - z) < b.r * b.r) { bad = true; break; } if (bad) continue;
		land->cover(x, z, cv); const float f = cv[6], desert = cv[7]; clim->at(x, z, W); const float *w = W + 2; const float line = lerpf(60.f, 330.f, smooth(.08f, .6f, W[0])), up = y / std::max(60.f, line); if (up > 1.02f || cv[5] > .75f) continue; const float sl = std::hypot(land->height(x + 2, z) - y, land->height(x, z + 2) - y) * .5f; if (sl > .8f) continue;
		const bool water = land->height(x + 13, z) < .1f || land->height(x - 13, z) < .1f || land->height(x, z + 13) < .1f || land->height(x, z - 13) < .1f; const float grove = fbm(x * .011, z * .011, 31), kindn = fbm(x * .0042 + 40, z * .0042, 57); const float clear = smooth(.62f, .72f, fbm(x * .017 + 9, z * .017 - 4, 77)); // поляны
		const float p = (f * .8f * (1 - clear * .85f) + .010f + (water ? .10f : 0.f)) * dens * (desert > .4f ? .35f : 1.f); int m = -1; float s = .86f + h1 * .3f; uint8_t kind = 0;
		if (h3 < p) {
			const float u = h4; const int v = int(h2 * 3.99f);
			if (desert > .45f) { m = id(water || f > .4f ? (u < .75f ? PAL[v] : ACA[v]) : u < .7f ? ACA[v] : u < .82f ? PAL[v] : DEA[v]); s *= .95f; }
			else if (water && u < .42f && W[0] > .25f && w[3] < .4f) { m = id(u < .32f ? WIL[v] : POP[v]); }
			else {
				const float con = satf(w[1] * 1.f + w[2] * .34f + w[0] * .15f + up * .85f + (grove - .5f) * 1.3f);
				if (u < con) m = id(rnd(I, J, S0 + 9) < clampf(.72f + (kindn - .5f) * 1.6f - w[4] * .6f, .05f, .95f) ? SPR[v] : PIN[v]);
				else if (w[4] > .5f) { const float t = rnd(I, J, S0 + 9) + (kindn - .5f) * .5f; m = id(f < .25f ? (t < .35f ? CYP[v] : t < .7f ? OLI[v] : UMB[v]) : t < .4f ? UMB[v] : t < .85f ? LAU[v] : CYP[v]); }
				else { const float t = rnd(I, J, S0 + 9) * .55f + smooth(.25f, .75f, kindn) * .45f + w[1] * .3f; m = id(t < .30f ? OAK[v] : t < .46f ? BEE[v] : t < .56f ? LIN[v] : t < .66f + w[2] * .1f ? MAP[v] : t < .9f ? BIR[v] : ASH[v]); }
				if (h5 < .012f) m = id(DEA[v]); else if (f > .4f && h5 > .8f && !c.far) { m = id(m >= 0 && (models[m].name.rfind("spruce", 0) == 0) ? "spruce0" : YNG[v]); s *= .75f + h1 * .3f; }
				s *= lerpf(1.f, .62f, smooth(.55f, 1.f, up));
			}
			if (m >= 0 && f < .3f) s *= .92f;
		} else if (!c.far && desert < .6f) {
			const float r = rnd(I, J, S0 + 6), k = rnd(I, J, S0 + 7); if (r < .03f + f * .30f * (1 + clear)) { m = id(w[4] > .5f ? (k < .55f ? "thicket0" : k < .85f ? "juniper0" : "oleander0") : w[1] > .5f || up > .6f ? (k < .6f ? "juniper0" : "hazel0") : k < .45f ? "hazel1" : k < .85f ? "hazel0" : "thicket0"); s = .7f + h1 * .7f; kind = 1; }
		} else if (!c.far && rnd(I, J, S0 + 6) < .008f) { m = id("thicket0"); s = .5f + h1 * .5f; kind = 1; }
		if (!c.far && m < 0 && rnd(I, J, S0 + 8) < .0035f + cv[3] * .05f + smooth(.3f, .7f, sl) * .06f) { static const char *GR[] = { "rockd", "rocke", "rockf", "rockd" }, *BR[] = { "rocka", "rockb", "rockc", "rocka" }; const int v = int(h2 * 3.99f); m = id(desert > .4f || w[4] + w[3] > .6f ? "boulder0" : w[1] + w[2] * .5f + kindn * .5f > .6f ? GR[v] : BR[v]); s = .45f + h1 * h1 * 1.5f; kind = 1; }
		if (m < 0) continue; const float R = kind ? models[m].R * s * .7f : std::max(1.2f, models[m].R * s * .3f); if (paint->road_edge(x, z, 14) < R + .5f) continue; if (paint->field_at(x, z)) continue; const Field *ff = nullptr; for (int e = 0; e < 4 && !ff; e++) ff = paint->field_at(x + (e == 0 ? R + 1 : e == 1 ? -R - 1 : 0), z + (e == 2 ? R + 1 : e == 3 ? -R - 1 : 0)); if (ff) continue;
		put(c, lx_, lz_, y - .06f - sl * models[m].tr * s * (kind ? .5f : 1.2f), s * mul, h2 * TAU_F * 7, m, h5, kind);
	}
	orchards(c);
}
void Flora::put(Chunk &c, float x, float z, float y, float s, float a, int m, float r, int kind) const { Plant o; o.x = x; o.z = z; o.y = y; o.s = s; o.cy = std::cos(a); o.sy = std::sin(a); o.m = uint16_t(m); o.rnd = uint8_t(satf(r) * 255); o.kind = uint8_t(kind); c.a.push_back(o); c.lo = std::min(c.lo, y); c.hi = std::max(c.hi, y + models[m].h * s); }
/** Сады, виноградники и грядки: ряды вдоль поля. */
void Flora::orchards(Chunk &c) const {
	struct Row { const char *t, *a, *b; float du, dv, s; bool small; }; static const Row R[] = { { "apple", "apple0", "apple1", 5.6f, 5.2f, 1.f, false }, { "olives", "olive0", "olive1", 6.2f, 5.8f, 1.f, false }, { "dates", "palm0", "palm1", 7.f, 6.6f, .95f, false }, { "vines", "vine0", "vine1", 2.3f, 1.44f, 1.f, true }, { "cabbage", "cabbage0", "cabbage0", .68f, .6f, 1.f, true }, { "pumpkin", "pumpkin0", "pumpkin0", 1.75f, 1.55f, 1.f, true }, { "melon", "melon0", "melon0", 1.7f, 1.5f, 1.f, true }, { "cotton", "cotton0", "cotton0", 1.15f, .85f, 1.f, true }, { "sunflower", "sunflower0", "sunflower0", .8f, .55f, 1.f, true } };
	for (const Field *f : paint->fields_in(c.x0, c.z0, c.x0 + c.size, c.z0 + c.size)) for (const Row &w : R) {
		if (w.small != c.small || c.far || !(f->type == String(w.t))) continue; const RectR &r = f->r; float a = 1e9f, b = -1e9f, e = 1e9f, d = -1e9f; for (int k = 0; k < 4; k++) { const float x = float(c.x0) + (k & 1) * c.size, z = float(c.z0) + (k >> 1) * c.size, u = r.lx(x, z), v = r.lz(x, z); a = std::min(a, u); b = std::max(b, u); e = std::min(e, v); d = std::max(d, v); }
		const float mu = w.small ? .5f : 2.4f; const int i0 = int(std::ceil(std::max(a, -r.hx + mu) / w.du)), i1 = int(std::floor(std::min(b, r.hx - mu) / w.du)), j0 = int(std::ceil(std::max(e, -r.hz + mu) / w.dv)), j1 = int(std::floor(std::min(d, r.hz - mu) / w.dv)); const int A = find(w.a), B = find(w.b); if (A < 0) continue; const bool vine = w.t[0] == 'v';
		for (int i = i0; i <= i1; i++) for (int j = j0; j <= j1; j++) { const float q = rnd(i, j, f->seed), t = rnd(i, j, f->seed + 1), k = vine ? 0.f : .16f; const float u = i * w.du + (q - .5f) * w.du * k, v = j * w.dv + (t - .5f) * w.dv * k; const double x = r.wx(u, v), z = r.wz(u, v); if (x < c.x0 || z < c.z0 || x >= c.x0 + c.size || z >= c.z0 + c.size) continue; if (!vine && t < .03f) continue; put(c, float(x - c.x0), float(z - c.z0), land->height(x, z) - .04f, w.s * (.88f + .24f * q), vine ? r.r - PI_F / 2 : q * 40, q < .5f ? A : B, t, w.small ? 2 : 0); }
	}
}
void Flora::under(Chunk &c) const {
	std::vector<Bare> no; clean(c.x0 + c.size * .5, c.z0 + c.size * .5, c.size * .71f, no); c.lo = 1e9f; c.hi = -1e9f; const float st = 1.6f; const int N = int(c.size / st), gx = int(std::floor(c.x0 / c.size)) * N, gz = int(std::floor(c.z0 / c.size)) * N; float cv[8], W[7]; const auto id = [&](const char *n) { return find(n); };
	for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) {
		const int I = gx + i, J = gz + j; const float h1 = rnd(I, J, 41), h2 = rnd(I, J, 42), h3 = rnd(I, J, 43), h4 = rnd(I, J, 44), g = rnd(I, J, 45); const float lx_ = (i + h1) * st, lz_ = (j + h2) * st; const double x = c.x0 + lx_, z = c.z0 + lz_; if (h3 > .34f && g > .055f) continue; const float y = land->height(x, z); if (y < .5f) continue; bool bad = false; for (const Bare &b : no) if ((b.x - x) * (b.x - x) + (b.z - z) * (b.z - z) < b.r * b.r) { bad = true; break; } if (bad) continue;
		land->cover(x, z, cv); if (cv[5] > .5f || paint->road_edge(x, z, 6) < .5f || paint->field_at(x, z)) continue; clim->at(x, z, W); const float *w = W + 2; const float wood = smooth(.28f, .7f, cv[6]) * (1 - cv[7]), patch = smooth(.42f, .62f, fbm(x * .06, z * .06, 91)), wet = satf(W[1] * 1.4f) * (1 - w[3]) * (1 - w[4] * .6f); int m = -1; float s = .8f + .5f * h2, up = 0; const float p = h3 / .34f;
		if (p > 1) m = -1; else if (p < wood * patch * .62f * wet) m = id(h4 < .6f ? "fern0" : "fern1"); else if (p < wood * .66f && p > wood * .63f) { m = id("stump0"); s = .55f + .7f * h4; up = -.02f; } else if (p < wood * .70f && p > wood * .66f) { m = id("log0"); s = .7f + .9f * h4; }
		else if (p < wood * .76f && p > wood * .70f) { m = id(h4 < .35f ? "amanita0" : h4 < .7f ? "bolete0" : "girolle0"); s = .8f + .6f * h2; } else if (p > .965f - cv[3] * .1f) { m = id(cv[7] > .4f || w[4] > .6f ? "boulder0" : h4 < .3f ? "rockd" : h4 < .6f ? "rocke" : h4 < .8f ? "rockf" : "rockb"); s = m >= 0 && models[m].name[0] == 'b' ? .12f + .2f * h2 * h2 : .22f + .5f * h2 * h2; }
		else if (cv[7] > .4f) { if (p > .955f) m = id("agave0"); } else if (wood < .5f && p > .93f && wet > .3f) { m = id(h4 < .4f ? "dock0" : h4 < .75f ? "dandelion0" : "celandine0"); } else if (wood > .2f && p > .93f) m = id("nettle0");
		if (m < 0 && g < .055f) { // дары леса и луга: каждый там, где обещано в заданиях; растут пятнами
			const float e = rnd(I, J, 46), sl = std::hypot(land->height(x + 2, z) - y, land->height(x, z + 2) - y) * .5f; const auto spot = [&](int k, float f) { return fbm(x * f, z * f, k); }; const bool shore = y < 3.4f && cv[7] < .5f && (land->height(x + 9, z) < .1f || land->height(x - 9, z) < .1f || land->height(x, z + 9) < .1f || land->height(x, z - 9) < .1f); const char *n = nullptr;
			if (shore && spot(121, .03f) > .43f) n = e < .8f ? "mint0" : nullptr;
			else if (wood > .3f) n = e < .17f ? "brush0" : e < .34f ? "brush1" : e < .66f ? (wood > .5f && spot(122, .022f) > .51f ? "moonwort0" : nullptr) : e > .76f && wood < .85f && spot(123, .03f) > .5f ? "berry0" : nullptr;
			else if (cv[7] < .35f && w[1] < .8f) { if (spot(124, .02f) > .53f) n = e < .75f ? "chamomile0" : nullptr; else if ((sl > .17f || y > 24.f) && spot(125, .018f) > .45f) n = e < .65f ? "arnica0" : nullptr; else if (spot(126, .024f) > .5f || paint->road_edge(x, z, 8) < 5.f) n = e < .6f ? "yarrow0" : nullptr; else if (wood > .06f && e > .8f) n = "berry0"; }
			if (n && sl < .6f) { m = id(n); s = .85f + .35f * h2; }
		}
		if (m >= 0) put(c, lx_, lz_, y - .03f + up, s, h4 * 44, m, h2, 2);
	}
	orchards(c);
}
void Flora::impostors(Chunk &c, PackedFloat32Array &b) const {
	int n = 0; for (const Plant &p : c.a) n += models[p.m].imp >= 0; b.resize(int64_t(n) * 16); float *q = b.ptrw();
	for (const Plant &p : c.a) { const Model &m = models[p.m]; if (m.imp < 0) continue; const float v[16] = { p.cy * p.s, 0, p.sy * p.s, p.x, 0, p.s, 0, p.y, -p.sy * p.s, 0, p.cy * p.s, p.z, p.rnd / 255.f, float(m.imp), size_k(p), c.far ? far2 : p.kind ? 60.f + m.H * p.s * 110.f : far1 }; memcpy(q, v, 64); q += 16; }
}
void Flora::cull(Chunk &c) { if (!c.small || gone.empty()) return; for (Plant &p : c.a) if (crop[p.m] && gone.count(crop_id(c.x0 + p.x, c.z0 + p.z))) p.s = -std::fabs(p.s); }
void Flora::plucked(std::unordered_set<int64_t> all) { gone = std::move(all); for (auto &e : chunks) { Chunk &c = *e.second; if (!c.small || !c.live) continue; for (Plant &p : c.a) p.s = std::fabs(p.s); cull(c); } dirty = true; }
void Flora::pluck(int64_t id, bool on) { if (on) gone.insert(id); else gone.erase(id); for (auto &e : chunks) { Chunk &c = *e.second; if (c.small && c.live) for (Plant &p : c.a) if (crop[p.m] && crop_id(c.x0 + p.x, c.z0 + p.z) == id) { p.s = on ? -std::fabs(p.s) : std::fabs(p.s); dirty = true; } } }
void Flora::crops(double x, double z, float r, std::vector<Crop> &o) const {
	for (const auto &e : chunks) { const Chunk &c = *e.second; if (!c.small || !c.live || x < c.x0 - r || z < c.z0 - r || x > c.x0 + c.size + r || z > c.z0 + c.size + r) continue; for (const Plant &p : c.a) { const int k = crop[p.m]; if (!k || p.s <= 0 || (p.m == moon && !night)) continue; const double X = c.x0 + p.x, Z = c.z0 + p.z; if ((X - x) * (X - x) + (Z - z) * (Z - z) < r * r) o.push_back({ GIFT[k], X, Z, p.y, models[p.m].H * p.s, crop_id(X, Z) }); } }
}
void Flora::show(Chunk &c, const PackedFloat32Array &b) {
	cull(c); c.live = true; dirty = true; const int n = int(b.size() / 16); if (!n) return; Ref<MultiMesh> mm; mm.instantiate(); mm->set_transform_format(MultiMesh::TRANSFORM_3D); mm->set_use_custom_data(true); mm->set_mesh(quad); mm->set_instance_count(n); mm->set_buffer(b);
	c.imp = memnew(MultiMeshInstance3D); c.imp->set_multimesh(mm); c.imp->set_cast_shadows_setting(GeometryInstance3D::SHADOW_CASTING_SETTING_OFF); c.imp->set_custom_aabb(AABB(Vector3(-8, c.lo - 2, -8), Vector3(c.size + 16, c.hi - c.lo + 4, c.size + 16))); c.imp->set_instance_shader_parameter("band", c.far ? Vector4(far1 * .92f, far1, 0, 0) : Vector4(r2 * .92f, r2 * 1.08f, 1, 0)); parent->add_child(c.imp); c.imp->set_position(Vector3(float(c.x0 - lox), 0, float(c.z0 - loz)));
}

void Flora::place(const Town &t, Chunk &C) const {
	Chunk *c = &C; c->x0 = t.x; c->z0 = t.z; c->size = 0; c->lo = 1e9f; c->hi = -1e9f; static const std::unordered_map<std::string, std::vector<const char *>> KIN = { { "oak", { "oak0", "oak1", "oak3" } }, { "birch", { "birch0", "birch1", "birch2" } }, { "poplar", { "poplar0" } }, { "linden", { "linden0", "linden1" } }, { "spruce", { "spruce0", "spruce1", "spruce2" } }, { "pine", { "pine0", "pine1", "pine2" } }, { "apple", { "apple0", "apple1" } }, { "willow", { "willow0", "willow1" } }, { "dead", { "dead0", "dead1" } }, { "palm", { "palm0", "palm1" } }, { "cypress", { "cypress0", "cypress1" } }, { "umbra", { "umbra0", "umbra1" } }, { "olive", { "olive0", "olive1" } }, { "lemon", { "lemon0" } }, { "oleander", { "oleander0" } }, { "bush", { "hazel0", "thicket0" } }, { "fern", { "fern0", "fern1" } }, { "reeds", { "reeds0" } }, { "lily", { "lily0" } }, { "cabbage", { "cabbage0" } }, { "flower0", { "posy0" } }, { "flower1", { "posy1" } }, { "flower2", { "posy2" } }, { "flower3", { "posy3" } }, { "lupin", { "lupin0" } }, { "agave", { "agave0" } }, { "cactus", { "agave0" } }, { "vine", { "vine0", "vine1" } }, { "stump", { "stump0" } }, { "log", { "log0" } }, { "rock", { "rockd", "rocke", "rockf" } }, { "mushroom", { "amanita0", "bolete0", "girolle0" } }, { "giant", { "giant0", "giant1", "giant2" } }, { "kingoak", { "kingoak0" } } };
	static const std::unordered_map<std::string, float> OLD = { { "oak", 8.5f }, { "birch", 9.5f }, { "poplar", 12.f }, { "linden", 6.5f }, { "spruce", 12.f }, { "pine", 13.f }, { "apple", 4.f }, { "willow", 7.5f }, { "dead", 6.f }, { "palm", 7.f }, { "cypress", 12.f }, { "umbra", 11.f }, { "olive", 5.f }, { "lemon", 3.4f }, { "oleander", 2.f }, { "bush", 1.3f }, { "fern", .6f }, { "reeds", 1.8f }, { "lily", .12f }, { "cabbage", .34f }, { "flower0", .42f }, { "flower1", .4f }, { "flower2", .38f }, { "flower3", .42f }, { "lupin", .6f }, { "agave", .9f }, { "cactus", 1.2f }, { "vine", 1.6f }, { "stump", .5f }, { "log", .4f }, { "rock", .8f }, { "mushroom", .15f }, { "giant", 38.f }, { "kingoak", 62.f } };
	int k = 0; for (const PlantAt &p : t.d->trees) {
		const std::string n = p.name.utf8().get_data(); auto g = KIN.find(n); int best = -1; float bd = 1e9f; if (g == KIN.end()) best = find(n.c_str()); const float H = g == KIN.end() ? best < 0 ? 0 : models[best].H * p.s : OLD.at(n) * p.s; static const std::vector<const char *> SAND = { "boulder0" }; if (g != KIN.end()) for (const char *q : n == "rock" && t.realm >= 3 ? SAND : g->second) { const int m = find(q); if (m < 0) continue; const float d = std::fabs(std::log(H / models[m].H)) + (n == "giant" ? float(models[m].name.back() - '0' != p.v % 3) : .3f * rnd(k, t.id, m)); if (d < bd) { bd = d; best = m; } } if (best < 0) continue;
		Plant o; o.x = p.p.x; o.y = p.p.y; o.z = p.p.z; o.s = H / models[best].H; o.cy = std::cos(p.yaw); o.sy = std::sin(p.yaw); o.m = uint16_t(best); o.rnd = uint8_t(rnd(k, t.id, 3) * 255); o.kind = models[best].imp < 0 ? 2 : n == "bush" || n == "oleander" || n == "rock" ? 1 : 0; c->a.push_back(o); c->lo = std::min(c->lo, o.y); c->hi = std::max(c->hi, o.y + models[best].h * o.s); c->size = std::max({ c->size, std::fabs(o.x), std::fabs(o.z) }); k++;
	}
}
std::vector<Crown> Flora::crowns(const Town &t) const {
	std::vector<Crown> o; if (models.empty()) return o; const auto take = [&](const Chunk &c, float dx, float dz) { for (const Plant &p : c.a) { const Model &m = models[p.m]; if (p.kind != 0 || m.H * p.s < 2.6f) continue; o.push_back({ p.x + dx, p.y + m.H * p.s * .63f, p.z + dz, std::max(.6f, m.R * p.s * .82f), m.H * p.s * .35f }); } };
	Chunk c; place(t, c); take(c, 0, 0); const float r = t.id >= 10000 ? 262.f : t.r + 24; for (int j = int(std::floor((t.z - r) / T)); j <= int(std::floor((t.z + r) / T)); j++) for (int i = int(std::floor((t.x - r) / T)); i <= int(std::floor((t.x + r) / T)); i++) { Chunk g; g.x0 = double(i) * T; g.z0 = double(j) * T; g.size = T; grow(g, 5.3f, 1.f); take(g, float(g.x0 - t.x), float(g.z0 - t.z)); } return o;
}
void Flora::town(Town &t, bool on) {
	auto it = planted.find(t.id); if (it != planted.end()) { if (it->second->imp) it->second->imp->queue_free(); planted.erase(it); dirty = true; } if (!on || !t.d || models.empty()) return;
	auto c = std::make_shared<Chunk>(); place(t, *c);
	PackedFloat32Array b; impostors(*c, b); planted[t.id] = c; const float R = c->size; show(*c, b); if (c->imp) c->imp->set_custom_aabb(AABB(Vector3(-R - 8, c->lo - 2, -R - 8), Vector3(R * 2 + 16, c->hi - c->lo + 4, R * 2 + 16)));
}

void Flora::set_view(float k) {
	if (std::fabs(k - vk) < .01f) return; if (parent) jobs->flush(); vk = k; r0 = 20 * k; r1 = 56 * k; r2 = 150 * k; rs = 110 * k; low = 75 * k; far1 = 700 * k; far2 = 2700 * std::max(.75f, k); if (!parent) return;
	for (auto &e : chunks) if (e.second->imp) e.second->imp->queue_free(); chunks.clear(); for (auto &e : planted) if (e.second->imp) { Chunk &c = *e.second; const AABB box = c.imp->get_custom_aabb(); c.imp->queue_free(); c.imp = nullptr; PackedFloat32Array b; impostors(c, b); show(c, b); if (c.imp) c.imp->set_custom_aabb(box); } want = dirty = true;
}
void Flora::fill(Lot &l, const Ref<ArrayMesh> &mesh, bool shadow, const Vector4 &band) {
	const int n = int(l.a.size() / 16); if (!l.node) { if (!n || mesh->get_surface_count() == 0) return; l.mm.instantiate(); l.mm->set_transform_format(MultiMesh::TRANSFORM_3D); l.mm->set_use_custom_data(true); l.mm->set_mesh(mesh); l.node = memnew(MultiMeshInstance3D); l.node->set_multimesh(l.mm); l.node->set_cast_shadows_setting(shadow ? GeometryInstance3D::SHADOW_CASTING_SETTING_SHADOWS_ONLY : GeometryInstance3D::SHADOW_CASTING_SETTING_OFF); if (shadow) l.node->set_layer_mask(LEAF_SHADE); else l.node->set_custom_aabb(AABB(Vector3(-3000, -200, -3000), Vector3(6000, 2000, 6000))); parent->add_child(l.node); } if (shadow && n) l.node->set_custom_aabb(AABB(l.lo, l.hi - l.lo)); if (l.band != band) { l.band = band; l.node->set_instance_shader_parameter("band", band); }
	if (n > l.cap || (l.cap > 64 && n < l.cap / 5)) { l.cap = 16; while (l.cap < n) l.cap *= 2; l.mm->set_instance_count(l.cap); } l.node->set_visible(n > 0); if (!n) return; PackedFloat32Array b; b.resize(int64_t(l.cap) * 16); memcpy(b.ptrw(), l.a.data(), l.a.size() * 4); if (size_t(l.cap) * 16 > l.a.size()) memset(b.ptrw() + l.a.size(), 0, (size_t(l.cap) * 16 - l.a.size()) * 4); l.mm->set_buffer(b); l.mm->set_visible_instance_count(n); l.node->set_position(Vector3());
}

void Flora::update(double ex, double ey, double ez, double ox, double oz, const Camera3D *cam) {
	if (models.empty()) return; const bool jump = ox != lox || oz != loz; lox = ox; loz = oz;
	if (jump) { for (auto *m : { &chunks }) for (auto &e : *m) if (e.second->imp) e.second->imp->set_position(Vector3(float(e.second->x0 - ox), 0, float(e.second->z0 - oz))); for (auto &e : planted) if (e.second->imp) e.second->imp->set_position(Vector3(float(e.second->x0 - ox), 0, float(e.second->z0 - oz))); dirty = true; }
	// куски: ближние — каждое дерево, дальние — реже и крупнее
	want = false; for (int k = 0; k < 3; k++) {
		const int Z = k == 2 ? U : k ? F : T; const float R = k == 2 ? low : k ? far2 : far1; const int ci = int(std::floor(ex / Z)), cj = int(std::floor(ez / Z)), n = int(R / Z) + 1;
		for (int j = cj - n; j <= cj + n; j++) for (int i = ci - n; i <= ci + n; i++) {
			const double cx = (i + .5) * Z, cz = (j + .5) * Z, d = std::hypot(std::max(0., std::fabs(cx - ex) - Z * .5), std::max(0., std::fabs(cz - ez) - Z * .5)); if (d > R) continue; if (k == 1 && std::hypot(std::fabs(cx - ex) + Z * .5, std::fabs(cz - ez) + Z * .5) < far1 * .9) continue; const uint64_t key = (uint64_t(k) << 62) | (uint64_t(uint32_t(i + 100000)) << 31) | uint32_t(j + 100000); if (chunks.count(key)) continue; if (pending > 14) { want = true; continue; }
			auto c = std::make_shared<Chunk>(); c->x0 = double(i) * Z; c->z0 = double(j) * Z; c->size = float(Z); c->far = k == 1; c->small = k == 2; chunks[key] = c; pending++; auto b = std::make_shared<PackedFloat32Array>(); jobs->add([this, c, b, k] { if (k == 2) under(*c); else { grow(*c, k ? 12.6f : 5.3f, k ? 1.5f : 1.f); impostors(*c, *b); } }, [this, c, b, key] { pending--; auto it = chunks.find(key); if (it != chunks.end() && it->second == c) show(*c, *b); }, float(d) + 20.f + (k == 1) * 300.f);
		}
	}
	for (auto it = chunks.begin(); it != chunks.end();) { Chunk &c = *it->second; const double d = std::hypot(std::max(0., std::fabs(c.x0 + c.size * .5 - ex) - c.size * .5), std::max(0., std::fabs(c.z0 + c.size * .5 - ez) - c.size * .5)); if (d > (c.far ? far2 : c.small ? low : far1) * 1.12f + (c.small ? 12 : 40)) { if (c.imp) c.imp->queue_free(); dirty = true; it = chunks.erase(it); } else ++it; }
	// списки для подробных деревьев: заново, когда игрок прошёл шаг или повернулся
	const Vector3 fwd = cam ? -cam->get_global_transform().basis.get_column(2) : Vector3(0, 0, -1); const bool moved = std::hypot(ex - lx, ez - lz) > .8, turned = fwd.dot(lf) < .9988f; if (!dirty && !moved && !turned) return; const bool shadows = dirty || std::hypot(ex - sx, ez - sz) > 4; dirty = false; lx = ex; lz = ez; lf = fwd; if (shadows) { sx = ex; sz = ez; }
	for (Lot &l : lots) l.a.clear(); if (shadows) for (Lot &l : shade) l.a.clear(); std::vector<Plane> fr; if (cam) { const TypedArray<Plane> f = cam->get_frustum(); for (int i = 0; i < f.size(); i++) fr.push_back(f[i]); if (fr.size() == 6) fr.erase(fr.begin(), fr.begin() + 2); } drawn = 0; const float RM = r2 * 1.7f * 1.1f;
	auto pass = [&](const Chunk &c) {
		const float bx = float(c.x0 - ox), bz = float(c.z0 - oz), x = float(ex - ox), z = float(ez - oz), y = float(ey);
		for (const Plant &p : c.a) {
			if (p.s <= 0 || (p.m == moon && !night)) continue; const float px = bx + p.x, pz = bz + p.z, dx = px - x, dz = pz - z, dy = p.y - y, d2 = dx * dx + dz * dz + dy * dy; if (d2 > RM * RM) continue; const Model &m = models[p.m]; const float k = size_k(p), d = std::sqrt(d2) / k; if (d > r2 * 1.1f) continue; const float v[16] = { p.cy * p.s, 0, p.sy * p.s, px, 0, p.s, 0, p.y, -p.sy * p.s, 0, p.cy * p.s, pz, p.rnd / 255.f, m.decid ? 1.f : 0.f, k, float(p.kind) };
			if (shadows && d * k < rs) { const int ci = int(std::floor((px + ox) / SC)) & (SN - 1), cj = int(std::floor((pz + oz) / SC)) & (SN - 1); Lot &l = shade[(size_t(cj * SN + ci) * models.size() + p.m) * 3 + (d < 16 ? 1 : 2)]; const float R = m.R * p.s * 1.15f + .5f; const Vector3 lo(px - R, p.y - 1, pz - R), hi(px + R, p.y + m.h * p.s * 1.1f + .5f, pz + R); if (l.a.empty()) { l.lo = lo; l.hi = hi; } else { l.lo = l.lo.min(lo); l.hi = l.hi.max(hi); } l.a.insert(l.a.end(), v, v + 16); }
			const float hh = m.h * p.s * .5f, rr = std::max(hh, m.R * p.s) * 1.08f + d * k * .06f + 1.f; const Vector3 ce(px, p.y + hh, pz); bool out = false; for (const Plane &q : fr) if (q.normal.dot(ce) - q.d > rr) { out = true; break; } if (out) continue; const float e = 1.5f / k; drawn++;
			if (d < r0 * 1.08f + e) { auto &a = lots[p.m * 3].a; a.insert(a.end(), v, v + 16); } if (d > r0 * .92f - e && d < r1 * 1.08f + e) { auto &a = lots[p.m * 3 + 1].a; a.insert(a.end(), v, v + 16); } if (d > r1 * .92f - e) { auto &a = lots[p.m * 3 + 2].a; a.insert(a.end(), v, v + 16); }
		}
	};
	for (auto &e : chunks) { const Chunk &c = *e.second; if (c.far || !c.live || c.a.empty()) continue; const double d = std::hypot(std::max(0., std::fabs(c.x0 + c.size * .5 - ex) - c.size * .5), std::max(0., std::fabs(c.z0 + c.size * .5 - ez) - c.size * .5)); if (d < RM) pass(c); }
	for (auto &e : planted) if (std::hypot(e.second->x0 - ex, e.second->z0 - ez) < e.second->size * 1.5 + RM) pass(*e.second);
	const Vector4 B[3] = { Vector4(-2, -1, r0 * .92f, r0 * 1.08f), Vector4(r0 * .92f, r0 * 1.08f, r1 * .92f, r1 * 1.08f), Vector4(r1 * .92f, r1 * 1.08f, r2 * .92f, r2 * 1.08f) }; for (size_t i = 0; i < lots.size(); i++) if (!lots[i].a.empty() || lots[i].node) fill(lots[i], models[i / 3].mesh[i % 3], false, B[i % 3]); if (shadows) for (size_t i = 0; i < shade.size(); i++) if (!shade[i].a.empty() || shade[i].node) fill(shade[i], models[i / 3 % models.size()].mesh[i % 3], true, Vector4(-2, -1, 1e8f, 1e9f));
}

String Flora::tally() const { int64_t c[3] = { 0, 0, 0 }, n[3] = { 0, 0, 0 }, h = 0; for (size_t i = 0; i < lots.size(); i++) { const int64_t q = int64_t(lots[i].a.size() / 16); n[i % 3] += q; c[i % 3] += q * models[i / 3].tri[i % 3]; } for (size_t i = 0; i < shade.size(); i++) h += int64_t(shade[i].a.size() / 16) * models[i / 3 % models.size()].tri[i % 3]; String s = S("растения: "); for (int k = 0; k < 3; k++) s += itos(n[k]) + S(" шт. ") + itos(c[k] / 1000) + S("т; "); return s + S("в тени ") + itos(h / 1000) + S("т"); }
void Flora::trunks(double x, double z, float r, std::vector<Vector4> &o) const {
	auto look = [&](const Chunk &c) { for (const Plant &p : c.a) { const Model &m = models[p.m]; if (m.tr <= 0) continue; const float R = m.tr * p.s, dx = float(c.x0 + p.x - x), dz = float(c.z0 + p.z - z); if (dx * dx + dz * dz < (r + R) * (r + R)) o.push_back(Vector4(float(c.x0 + p.x), float(c.z0 + p.z), R, p.y + m.H * p.s * .5f)); } };
	for (auto &e : chunks) { const Chunk &c = *e.second; if (!c.far && c.live && x > c.x0 - r - 1 && z > c.z0 - r - 1 && x < c.x0 + c.size + r + 1 && z < c.z0 + c.size + r + 1) look(c); } for (auto &e : planted) if (std::hypot(e.second->x0 - x, e.second->z0 - z) < e.second->size * 1.5 + r) look(*e.second);
}

} // namespace five
