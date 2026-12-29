#include "town.h"
#include "vis.h"
#include <godot_cpp/classes/json.hpp>
#include <godot_cpp/classes/font.hpp>

namespace five {

// ---------- преграды ----------
int Solids::add(const Solid &s) {
	int k; if (!freed.empty()) { k = freed.back(); freed.pop_back(); list[k] = s; } else { k = int(list.size()); list.push_back(s); seen.push_back(0); }
	float x0, z0, x1, z1; if (s.t == 2) { x0 = s.q.x - s.q.hx; x1 = s.q.x + s.q.hx; z0 = s.q.z - s.q.hx; z1 = s.q.z + s.q.hx; } else s.q.bounds(x0, z0, x1, z1);
	for (int j = cell(z0); j <= cell(z1); j++) for (int i = cell(x0); i <= cell(x1); i++) grid[key(i, j)].push_back(k); return k;
}
void Solids::remove(int k) {
	const Solid &s = list[k]; float x0, z0, x1, z1; if (s.t == 2) { x0 = s.q.x - s.q.hx; x1 = s.q.x + s.q.hx; z0 = s.q.z - s.q.hx; z1 = s.q.z + s.q.hx; } else s.q.bounds(x0, z0, x1, z1);
	for (int j = cell(z0); j <= cell(z1); j++) for (int i = cell(x0); i <= cell(x1); i++) { auto it = grid.find(key(i, j)); if (it == grid.end()) continue; auto &l = it->second; l.erase(std::remove(l.begin(), l.end(), k), l.end()); if (l.empty()) grid.erase(it); }
	list[k].off = true; freed.push_back(k);
}

// ---------- пещеры ----------
float Cave::floor(float X, float Z) const {
	const float u = (X - x) / cell - .5f, v = (Z - z) / cell - .5f; const int i = int(std::floor(u)), j = int(std::floor(v)); const float a = u - i, b = v - j; float s = 0, w = 0, far = 0; const int me = at(X, Z); if (me >= 0 && empty(me)) far = fl[me];
	for (int k = 0; k < 4; k++) { const int I = i + (k & 1), J = j + (k >> 1); if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const int o = J * nx + I; if (!empty(o) || std::abs(fl[o] - far) > 70) continue; const float q = (k & 1 ? a : 1 - a) * (k >> 1 ? b : 1 - b) + 1e-4f; s += fl[o] * q; w += q; } return y + (w > 0 ? s / w : far) * .01f;
}
float Cave::wall(float X, float Z, float &gx, float &gz) const {
	const auto smp = [&](float X, float Z) { const float u = (X - x) / cell - .5f, v = (Z - z) / cell - .5f; const int i = int(std::floor(u)), j = int(std::floor(v)); const float a = u - i, b = v - j; const auto g = [&](int I, int J) { if (I < 0 || J < 0 || I >= nx || J >= nz) return 1.2f; const int o = J * nx + I; return kind[o] ? dist[o] * .01f : 1.2f; }; return lerpf(lerpf(g(i, j), g(i + 1, j), a), lerpf(g(i, j + 1), g(i + 1, j + 1), a), b); };
	const float e = cell * .8f; gx = smp(X + e, Z) - smp(X - e, Z); gz = smp(X, Z + e) - smp(X, Z - e); const float l = std::hypot(gx, gz); if (l > 1e-5f) { gx /= l; gz /= l; } else gx = gz = 0; return smp(X, Z);
}
Cave::Where Cave::where(int o, float ground, float lim, float &stand) const {
	if (o < 0 || !kind[o]) return OUT; const float c = ceil(o), r = roof(o), t = cut(o) ? r : std::max(ground, r); stand = t;
	if (empty(o)) { if (c < 1e8f && t > c && t <= lim) return OVER; return lim < c + .35f ? IN : WALL; } if (c > 1e8f) return WALL; return t <= lim ? OVER : WALL;
}
static void read_caves(In &in, std::vector<Cave> &o) {
	if (!in.left(4)) return; const uint32_t n = in.u32(); for (uint32_t k = 0; k < n && in.left(24); k++) {
		Cave g; g.x = in.f32(); g.z = in.f32(); g.cell = in.f32(); g.y = in.f32(); g.nx = int(in.u32()); g.nz = int(in.u32()); const size_t N = size_t(g.nx) * g.nz; if (!in.left(N * 9)) return; g.kind.assign(in.p, in.p + N); in.p += N;
		std::vector<int16_t> *A[3] = { &g.fl, &g.ce, &g.top }; for (auto *a : A) { a->resize(N); const uint8_t *lo = in.p, *hi = in.p + N; uint16_t v = 0; for (size_t i = 0; i < N; i++) { const uint16_t z = uint16_t(lo[i] | (hi[i] << 8)); v = uint16_t(v + uint16_t(z & 1 ? ~(z >> 1) : z >> 1)); (*a)[i] = int16_t(v); } in.p += N * 2; }
		g.dist.assign((const int8_t *)in.p, (const int8_t *)in.p + N); in.p += N; g.deep.assign(in.p, in.p + N); in.p += N; o.push_back(std::move(g));
	}
}

// ---------- чтение ----------
static float num(const Dictionary &d, const char *k, float def = 0) { const Variant v = d.get(k, Variant()); return v.get_type() == Variant::FLOAT || v.get_type() == Variant::INT || v.get_type() == Variant::BOOL ? float(v) : def; }
static String word(const Dictionary &d, const char *k) { const Variant v = d.get(k, Variant()); return v.get_type() == Variant::STRING ? String(v) : String(); }
static Array arr(const Dictionary &d, const char *k) { const Variant v = d.get(k, Variant()); return v.get_type() == Variant::ARRAY ? Array(v) : Array(); }
static RectR rect(const Array &a) { return a.size() < 5 ? RectR() : RectR(a[0], a[1], a[2], a[3], a[4]); }
static Vector3 vec(const Dictionary &d) { return Vector3(num(d, "x"), num(d, "y"), num(d, "z")); }
static uint8_t whenOf(const Dictionary &d) { const String w = word(d, "when"); return w == String("day") ? 2 : w == String("hearth") ? 3 : w == String("night") ? 1 : 0; }

static Door read_door(const Dictionary &d) {
	Door o; o.x = num(d, "x"); o.y = num(d, "y"); o.z = num(d, "z"); o.yaw = num(d, "yaw"); o.w = num(d, "w", 1); o.h = num(d, "h", 2); const Array c = arr(d, "c"); o.c = c.size() > 2 ? Color(float(c[0]) / 255.f, float(c[1]) / 255.f, float(c[2]) / 255.f) : Color(0.5, 0.35, 0.22);
	o.style = int(num(d, "s")); o.sw = num(d, "sw", 1) < 0 ? -1 : 1; o.id = int(num(d, "n")); o.twin = int(num(d, "tn")); o.hidden = num(d, "hid") > 0; o.cx = num(d, "cx"); o.cz = num(d, "cz"); o.title = word(d, "t"); o.own = word(d, "own"); return o;
}
static Act read_act(const Dictionary &d) { Act a; a.type = word(d, "type"); a.label = word(d, "label"); a.title = word(d, "title"); a.p = vec(d); a.yaw = num(d, "yaw"); a.R = num(d, "R", 1.9f); a.d = d; return a; }
static Fire read_fire(const Dictionary &d) { Fire f; f.p = vec(d); f.s = num(d, "s", 0.3f); f.w = num(d, "w", 1); f.always = num(d, "always") > 0; f.off = num(d, "off") > 0; f.when = whenOf(d); return f; }
static Lamp read_lamp(const Dictionary &d, bool room) {
	Lamp l; l.p = vec(d); l.r = num(d, "r", 8); l.k = num(d, room ? "w" : "k", 1); l.when = room ? whenOf(d) : num(d, "always") > 0 ? 0 : 1; l.fire = num(d, "fire") > 0; const Array c = arr(d, "c"); l.c = c.size() > 2 ? Color(c[0], c[1], c[2]) : Color(1.9f, 1.0f, 0.42f); if (!room && l.fire && !l.when && l.r > 9.5f) l.k *= 2.4f; /* горн и костёр освещают всё вокруг и днём */ return l;
}
/** Где стоит вода: горизонтальные куски поверхности воды раскладываются по клеткам. */
static void read_pool(const Surf &s, std::unordered_map<int32_t, float> &o) {
	for (uint32_t q = 0; q + 2 < s.ni; q += 3) { const Vector3 a = s.P[s.I[q]], b = s.P[s.I[q + 1]], c = s.P[s.I[q + 2]]; if (s.M[size_t(s.I[q]) * 4 + 1] > 7 || std::max({ a.y, b.y, c.y }) - std::min({ a.y, b.y, c.y }) > .06f) continue; const float D = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z); if (std::fabs(D) < 1e-6f) continue;
		for (int j = int(std::floor(std::min({ a.z, b.z, c.z }) * 2)); j <= int(std::floor(std::max({ a.z, b.z, c.z }) * 2)); j++) for (int i = int(std::floor(std::min({ a.x, b.x, c.x }) * 2)); i <= int(std::floor(std::max({ a.x, b.x, c.x }) * 2)); i++) { const float x = (i + .5f) * .5f, z = (j + .5f) * .5f, u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / D, v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / D; if (u < 0 || v < 0 || u + v > 1) continue; auto r = o.emplace(TownData::pool_key(x, z), a.y); if (!r.second) r.first->second = std::max(r.first->second, float(a.y)); } }
}
static void read_solids(In &in, std::vector<Solid> &o) {
	const uint32_t n = in.u32(); o.resize(n); for (Solid &s : o) { s.t = in.u8(); s.fl = in.u8(); float f[7]; for (float &v : f) v = in.f32(); if (s.t == 2) { s.q = RectR(f[0], f[1], f[2], f[2], 0); s.y0 = f[5]; s.y1 = f[6]; } else { s.q = RectR(f[0], f[1], f[2], f[3], f[4]); if (s.t == 1) { s.ya = f[5]; s.yb = f[6]; s.y0 = std::min(f[5], f[6]) - 0.6f; s.y1 = std::max(f[5], f[6]); } else { s.y0 = f[5]; s.y1 = f[6]; } } s.off = s.fl & 4; }
}
static Dictionary read_json(In &in) { const uint32_t n = in.u32(); const String t = String::utf8((const char *)in.p, n); in.p += n; const Variant v = JSON::parse_string(t); return v.get_type() == Variant::DICTIONARY ? Dictionary(v) : Dictionary(); }

PackedByteArray Towns::fetch(int id, int sub) const {
	auto it = index.find((uint64_t(uint32_t(id)) << 32) | uint32_t(sub)); if (it == index.end()) return PackedByteArray(); Ref<FileAccess> f = FileAccess::open(files[it->second.file], FileAccess::READ); if (f.is_null()) return PackedByteArray(); f->seek(it->second.off); const PackedByteArray raw = f->get_buffer(it->second.size);
	if (raw.size() < 8 || memcmp(raw.ptr(), "PKZ1", 4) != 0) return PackedByteArray(); uint32_t n; memcpy(&n, raw.ptr() + 4, 4); return raw.slice(8).decompress(n, FileAccess::COMPRESSION_ZSTD);
}

static void read_paint(const Array &a, std::vector<Stroke> &o) {
	for (int i = 0; i < a.size(); i++) {
		const Dictionary d = a[i]; Stroke s; const String k = word(d, "k"); s.ch = k == String("cobble") ? 0 : k == String("flag") ? 2 : 1; s.v = num(d, "v", 0.9f); s.soft = num(d, "s", 1.5f);
		if (word(d, "t") == String("s")) { s.kind = 0; s.w = num(d, "w", 2); const Array p = arr(d, "p"); s.x0 = s.z0 = 1e9f; s.x1 = s.z1 = -1e9f; for (int q = 0; q + 1 < p.size(); q += 2) { const Vector2 v(p[q], p[q + 1]); s.p.push_back(v); s.x0 = std::min(s.x0, float(v.x)); s.x1 = std::max(s.x1, float(v.x)); s.z0 = std::min(s.z0, float(v.y)); s.z1 = std::max(s.z1, float(v.y)); } const float e = s.w + 2; s.x0 -= e; s.z0 -= e; s.x1 += e; s.z1 += e; }
		else { s.kind = 1; s.r = rect(arr(d, "r")); s.r.bounds(s.x0, s.z0, s.x1, s.z1); s.x0 -= s.soft; s.z0 -= s.soft; s.x1 += s.soft; s.z1 += s.soft; } o.push_back(std::move(s));
	}
}

/** Кусок поверхности: треугольники с номера at. */
static void cut_surf(const Surf &s, uint32_t at, uint32_t n, Surf &o) { std::unordered_map<uint32_t, uint32_t> to; o.kind = s.kind; for (uint32_t i = 0; i < n; i++) { const uint32_t v = s.I[at + i]; auto it = to.find(v); if (it == to.end()) { it = to.emplace(v, o.n++).first; o.P.push_back(s.P[v]); o.T.push_back(s.T[v]); for (int e = 0; e < 4; e++) { o.N.push_back(s.N[v * 4 + e]); o.C.push_back(s.C[v * 4 + e]); o.M.push_back(s.M[v * 4 + e]); } } o.I.push_back(it->second); } o.ni = n; }
/** Сундуки: крышку вырезаем из общей модели. */
template <class F> static void read_chests(In &in, std::vector<Chest> &o, F &&whose) {
	if (!in.left(4)) return; const uint32_t len = in.u32(); const Variant js = JSON::parse_string(String::utf8((const char *)in.p, int64_t(len))); in.p += len; if (js.get_type() != Variant::ARRAY) return; const Array B = js; const auto v = [](const Array &a, int i) { return Vector3(a[i], a[i + 1], a[i + 2]); };
	for (int e = 0; e < B.size(); e++) { const Dictionary q = B[e]; Chest c; const Surf *S0 = whose(q, c); if (!S0) continue; const Surf &I0 = *S0; c.n = int(num(q, "n")); c.in = int(num(q, "in", -1)); const Array m = arr(q, "m"), w = arr(q, "cut"), l = arr(q, "lid"); c.at = Transform3D(Basis(v(m, 0), v(m, 3), v(m, 6)), v(m, 9)); c.cut = uint32_t(int(w[0])); uint32_t at = c.cut; for (int i = 1; i < w.size(); i++) { const uint32_t z = uint32_t(int(w[i])); if (at + z > I0.ni) break; for (uint32_t t = 0; t < z; t++) c.I.push_back(int32_t(I0.I[at + (t % 3 == 0 ? t : t % 3 == 1 ? t + 1 : t - 1)])); if (i > 1 && i - 2 < l.size()) { const Dictionary o_ = l[i - 2]; Chest::Lid d_; d_.h = v(arr(o_, "h"), 0); d_.side = num(o_, "ax") > 0; d_.ang = num(o_, "ang"); cut_surf(I0, at, z, d_.s); c.lids.push_back(std::move(d_)); } at += z; } o.push_back(std::move(c)); }
}
/** Сундуки и кровати: их можно открыть, на них можно лечь. */
static void read_goods(const Dictionary &m, std::vector<Act> &o) {
	{ const Array a = arr(m, "boxes"); for (int i = 0; i < a.size(); i++) { const Dictionary q = a[i]; Act c; c.type = S("box"); c.label = S("Открыть"); c.title = word(q, "k"); c.p = vec(q); c.R = 2.1f; c.d = q; o.push_back(c); } }
	{ const Array a = arr(m, "beds"); for (int i = 0; i < a.size(); i++) { const Dictionary q = a[i]; Act c; c.type = S("bed"); c.label = S("Лечь спать"); c.yaw = num(q, "yaw"); c.p = vec(q) + Vector3(std::sin(c.yaw) * 1.f, .5f, std::cos(c.yaw) * 1.f); c.R = 2.7f; c.d = q; o.push_back(c); } }
}
void Towns::read_town(int id, TownData &d, std::vector<Surf> *bake) const {
	const PackedByteArray raw = fetch(id, 0); if (raw.is_empty()) return; In in(raw); in.u32(); const Dictionary m = read_json(in); d.name = word(m, "name"); d.kind = word(m, "kind"); d.realm = int(num(m, "realm")); d.ox = double(m["ox"]); d.oz = double(m["oz"]); d.y = num(m, "y"); d.yaw = num(m, "yaw");
	{ const Array g = arr(m, "ground"); for (int i = 0; i < g.size(); i++) { const Array c = g[i]; d.ground.push_back(Vector3(c[0], c[1], c[2])); } }
	for (const char *k : { "doors", "acts", "lights", "flames", "rooms", "labels", "trees", "sounds", "smoke", "spinners", "gates" }) {
		const Array a = arr(m, k); const std::string key = k; for (int i = 0; i < a.size(); i++) {
			if (key == "trees") { const Array t = a[i]; d.trees.push_back({ Vector3(t[0], t[1], t[2]), t[3], t[4], t[5], int(t[6]) }); continue; } const Dictionary q = a[i];
			if (key == "doors") d.doors.push_back(read_door(q)); else if (key == "acts") d.acts.push_back(read_act(q)); else if (key == "flames") d.flames.push_back(read_fire(q)); else if (key == "labels") d.labels.push_back({ vec(q), num(q, "yaw"), num(q, "h", 0.24f), word(q, "text") }); else if (key == "sounds") d.sounds.push_back({ word(q, "kind"), vec(q), num(q, "r", 24), num(q, "k", 0.6f) }); else if (key == "smoke") d.smoke.push_back({ vec(q), num(q, "rate", 1), num(q, "dark", 0.5f) });
			else if (key == "lights") { if (num(q, "win") > 0) { Lamp l; l.p = vec(q) + Vector3(num(q, "nx"), 0, num(q, "nz")) * 0.5f; l.k = num(q, "k", 1); l.r = num(q, "rnd"); d.windows.push_back(l); } else d.lamps.push_back(read_lamp(q, false)); }
			else if (key == "spinners") { Spin s; s.p = vec(q); s.yaw = num(q, "yaw"); s.axis = word(q, "axis") == String("z") ? 1 : 0; s.wind = num(q, "wind"); s.speed = num(q, "speed"); s.arm = num(q, "arm"); d.spins.push_back(s); }
			else if (key == "gates") { Gate g; g.id = word(q, "id"); g.p = Vector3(num(q, "x"), num(q, "y"), num(q, "z")); g.r = num(q, "r"); g.w = num(q, "w", 2.6f); g.h = num(q, "h", 4.9f); d.gates.push_back(g); }
			else { Room r; r.id = i; r.key = word(q, "id"); r.title = word(q, "t"); r.rect = rect(arr(q, "r")); r.y0 = num(q, "y0"); r.y1 = num(q, "y1"); r.day = num(q, "day", 1); r.lum = num(q, "lum", 1); r.far = num(q, "far"); if (q.has("zone")) { const Dictionary e = q["zone"]; r.zn = int(num(e, "n")); r.zm = int(num(e, "m")); const String b = word(e, "b"); r.zone.assign(size_t(r.zn) * r.zm, 0); for (size_t k = 0; k < r.zone.size() && int64_t(k / 4) < b.length(); k++) { const char32_t c = b[int64_t(k / 4)]; r.zone[k] = ((c <= U'9' ? c - U'0' : c - U'a' + 10) >> (3 - k % 4)) & 1; } } d.rooms.push_back(r); }
		}
	}
	read_goods(m, d.acts);
	{ const Array a = arr(m, "lamps"); for (int i = 0; i < a.size(); i++) { const Array q = a[i]; const float yaw = q[3], k = float(q[4]) > 0 ? 0.f : 0.46f; Lamp l; l.p = Vector3(float(q[0]) + std::sin(yaw) * k, float(q[1]) + 2.35f, float(q[2]) + std::cos(yaw) * k); l.r = 11; l.k = 0.9f; l.c = Color(1.9f, 1.05f, 0.45f); l.when = 1; l.fire = true; d.lamps.push_back(l); } }
	std::vector<std::pair<Surf, Ref<ArrayMesh>>> nears; read_paint(arr(m, "paint"), d.paint); const Ref<Material> none; const uint32_t n = in.u32(); for (uint32_t i = 0; i < n; i++) { Surf s; read_surf(in, s); if (s.ni == 0) continue; if (bake) { bake->push_back(std::move(s)); continue; } if (s.kind == 7) read_pool(s, d.pools); Part p; p.kind = s.kind; p.a = s.a; p.b = s.b; p.mesh.instantiate(); add_surface(p.mesh, s, s.kind == 5 ? looks.glass : s.kind == 6 || s.kind == 10 ? looks.cloth : s.kind == 7 ? looks.pool : s.kind == 8 ? looks.inner : looks.solid); d.parts.push_back(p);  if ((s.kind == 3 || s.kind == 8) && id < 10000) nears.emplace_back(std::move(s), p.mesh); }
	read_solids(in, d.solids); read_caves(in, d.caves); if (!bake && id < 10000) read_chests(in, d.yard, [&](const Dictionary &q, Chest &c) -> const Surf * { const int i = int(num(q, "i")), j = int(num(q, "j")), k = int(num(q, "s", 3)); for (auto &n_ : nears) if (n_.first.kind == k && n_.first.a == i && n_.first.b == j) { c.inn = k == 8; c.base = n_.second; c.base_n = n_.first.n; return &n_.first; } return nullptr; }); { const Array c = arr(m, "lampc"); if (c.size() > 2) d.lampc = Vector3(c[0], c[1], c[2]); } if (bake) return; { const PackedByteArray q = fetch(id, 59999); if (!q.is_empty()) { In z(q); const uint32_t k = z.u32(); for (uint32_t i = 0; i < k; i++) { const Dictionary o = read_json(z); ChestKind c; c.kind = word(o, "k").utf8().get_data(); const Array p = arr(o, "p"), f = arr(o, "f"); for (int e = 0; e < p.size(); e++) { const Array a = p[e]; c.spots.push_back(Vector3(a[0], a[1], a[2])); } read_surf(z, c.body); for (int e = 0; e < f.size(); e++) { c.inner.emplace_back(); if (int(f[e])) read_surf(z, c.inner.back()); } d.chests.push_back(std::move(c)); } } } if (d.kind == String("city")) d.map = fetch(id, 60000); { const PackedByteArray v = fetch(id, 60001); if (!v.is_empty()) { d.vis = std::make_shared<Vis>(); d.vis->keep = id < 10000; if (!read_vis(v, *d.vis)) d.vis.reset(); } }
}
void Towns::read_room(int id, int sub, RoomData &d) const {
	const PackedByteArray raw = fetch(id, sub); if (raw.is_empty()) return; In in(raw); in.u32(); const Dictionary m = read_json(in);
	{ const Array a = arr(m, "doors"); for (int i = 0; i < a.size(); i++) { Door q = read_door(a[i]); q.inner = true; d.doors.push_back(q); } } { const Array a = arr(m, "acts"); for (int i = 0; i < a.size(); i++) d.acts.push_back(read_act(a[i])); } { const Array a = arr(m, "lamps"); for (int i = 0; i < a.size(); i++) d.lamps.push_back(read_lamp(a[i], true)); } { const Array a = arr(m, "flames"); for (int i = 0; i < a.size(); i++) d.flames.push_back(read_fire(a[i])); }
	read_goods(m, d.acts);
	Surf I0; const uint32_t n = in.u32(); for (uint32_t i = 0; i < n; i++) { Surf s; read_surf(in, s); if (!s.ni) continue; Part p; p.kind = 8; p.mesh.instantiate(); add_surface(p.mesh, s, looks.inner); d.parts.push_back(p); if (!I0.n) { I0 = std::move(s); d.base_n = I0.n; } } read_solids(in, d.solids);
	read_chests(in, d.chests, [&](const Dictionary &, Chest &) -> const Surf * { return I0.n ? &I0 : nullptr; });
}

bool Towns::open(const String &dir, Node3D *p, Jobs *j, const Looks &l) {
	parent = p; jobs = j; looks = l; for (const char *base : { "places0", "places1", "places2", "places3", "capital0", "capital1", "capital2", "capital3", "capital4", "vis" }) {
		const String path = dir + S("/") + S(base) + S(".bin"); if (!FileAccess::file_exists(path)) continue; Ref<FileAccess> f = FileAccess::open(path, FileAccess::READ); if (f.is_null() || f->get_32() != 0x31414b50) { oops("испорчен файл: ", path); continue; }
		const int k = int(files.size()); files.push_back(path); const uint32_t n = f->get_32(); for (uint32_t i = 0; i < n; i++) { const uint32_t id = f->get_32(), sub = f->get_32(), off = f->get_32(), size = f->get_32(); index[(uint64_t(id) << 32) | sub] = { k, off, size }; }
	}
	const Dictionary w = JSON::parse_string(FileAccess::get_file_as_string(dir + S("/world.json"))); if (w.is_empty()) return false; const Array ps = arr(w, "places"), ss = arr(w, "sites"); static const char *CITY[5] = { "Аренбург", "Рудхейм", "Листенхольм", "Шафрабад", "Порто-Мираль" };
	for (int i = 0; i < ss.size(); i++) { const Dictionary q = ss[i]; auto t = std::make_unique<Town>(); t->id = 10000 + i; t->realm = i; t->what = S("city"); t->name = i < 5 ? S(CITY[i]) : S(""); t->x = double(q["x"]); t->z = double(q["z"]); t->y = num(q, "base"); t->r = 235; list.push_back(std::move(t)); }
	for (int i = 0; i < ps.size(); i++) { const Dictionary q = ps[i]; auto t = std::make_unique<Town>(); t->id = int(num(q, "n")); t->realm = int(num(q, "realm")); t->what = word(q, "k"); t->name = word(q, "name"); t->x = double(q["x"]); t->z = double(q["z"]); t->y = num(q, "y"); t->r = num(q, "r");
		{ const Array h = arr(q, "h"), b = arr(q, "b"); for (int k = 0; k < h.size(); k++) t->cuts.push_back(rect(h[k])); for (int k = 0; k < b.size(); k++) { const Array c = b[k]; t->clear.push_back(Vector3(c[0], c[2], c[1])); } } list.push_back(std::move(t)); }
	for (auto &t : list) { auto it = index.find(uint64_t(uint32_t(t->id)) << 32); t->file = it == index.end() ? -1 : it->second.file; } return true;
}

Town *Towns::by(int id) { for (auto &t : list) if (t->id == id) return t.get(); return nullptr; }
Town *Towns::at(double x, double z) { for (auto &t : list) if (t->state == 2 && std::hypot(t->x - x, t->z - z) < t->r + 40) return t.get(); return nullptr; }

// ---------- показ ----------
void Towns::spread(MeshInstance3D *m, int k) const { /* без запаса у границы: с ним у только что поставленного дома не видно ни ближних окон, ни дальних */ if (k == 3 || k == 5) m->set_visibility_range_end(detail); if (k == 2) m->set_visibility_range_begin(detail); if (k == 4) m->set_visibility_range_end(fine); if (k == 6 || k == 10) m->set_visibility_range_end(std::min(280.f, detail * 2.6f)); if (k == 8) m->set_visibility_range_end(90); }
void Towns::ranges(float d, float f, float r) {
	reach = r; if (std::fabs(d - detail) < .1f && std::fabs(f - fine) < .1f) return; detail = d; fine = f; std::function<void(Node *)> go = [&](Node *q) { for (int i = 0; i < q->get_child_count(); i++) { Node *k = q->get_child(i); go(k); if (auto *m = Object::cast_to<MeshInstance3D>(k)) { const uint32_t l = m->get_layer_mask() >> 8; if (!l) continue; int n = 0; while (!(l >> n & 1)) n++; spread(m, n); } } }; for (auto &t : list) if (t->node) { go(t->node); if (t->d) for (Door &q : t->d->doors) if (q.m) q.m->set_visibility_range_end(detail + 40); }
}
MeshInstance3D *Towns::piece(const Part &p, Node3D *to) {
	auto *m = memnew(MeshInstance3D); m->set_mesh(p.mesh); const int k = p.kind; if (cold && (k <= 4 || k == 9 || k == 11)) m->set_material_override(looks.white); m->set_gi_mode(k <= 3 || k == 8 ? GeometryInstance3D::GI_MODE_STATIC : GeometryInstance3D::GI_MODE_DISABLED); if (k == 1 || k == 2 || k == 4 || k == 5 || k == 7) m->set_cast_shadows_setting(GeometryInstance3D::SHADOW_CASTING_SETTING_OFF);
	spread(m, k); m->set_layer_mask(1u | 1u << (8 + k)); /* род куска — для подсчёта, куда уходят треугольники */ to->add_child(m); return m;
}
void Towns::hang(Door &d, Node3D *to, Town &t, int room) {
	if (d.hidden) return; d.m = memnew(MeshInstance3D); d.m->set_mesh(looks.leaf[std::min(2, std::max(0, d.style))]); d.m->set_transform(Transform3D(Basis(Vector3(0, 1, 0), d.yaw + d.a).scaled_local(Vector3(d.w, d.h, 1)), Vector3(d.x, d.y, d.z))); d.m->set_instance_shader_parameter("tint", d.c); d.m->set_visibility_range_end(detail + 40); to->add_child(d.m); Solid s; s.t = 0; s.q = RectR(d.cx, d.cz, d.w * .5f, .07f, d.yaw); s.y0 = d.y; s.y1 = d.y + d.h; s.fl = 8; /* дверь */ d.solid = t.col.add(s); if (room >= 0) t.d->rooms[room].solids.push_back(d.solid);
}
void Towns::swing(Town &t, Door &d, bool o) { d.open = o ? 1.f : 0.f; if (d.solid >= 0) t.col.list[d.solid].off = o; }

/** Место ставится не за один кадр: по нескольку кусков. */
void Towns::build_step(Town &t) {
	TownData &d = *t.d; cold = snow_at && snow_at(t.x, t.z) > .45f; for (int n = 0; n < 4 && t.step < d.parts.size(); n++, t.step++) { const Part &p = d.parts[t.step]; if (p.kind == 9 || p.kind == 10) { if (p.a < int(d.spins.size())) { Spin &s = d.spins[p.a]; if (!s.n) { s.n = memnew(Node3D); s.n->set_position(s.p); s.n->set_rotation(Vector3(0, s.yaw, 0)); t.node->add_child(s.n); } MeshInstance3D *m = piece(p, s.n); m->set_gi_mode(GeometryInstance3D::GI_MODE_DISABLED); } } else if (p.kind == 11) { if (p.a < int(d.gates.size())) { Gate &g = d.gates[p.a]; g.n = memnew(Node3D); g.n->set_position(g.p + Vector3(0, g.h, 0)); g.n->set_rotation(Vector3(0, g.r, 0)); t.node->add_child(g.n); piece(p, g.n); g.a = gates_open ? 1.f : 0.f; g.n->set_scale(Vector3(1, std::max(.1f, 1 - .9f * g.a), 1)); Solid s; s.q = RectR(g.p.x, g.p.z, g.w, .12f, g.r); s.y0 = g.p.y - .2f; s.y1 = g.p.y + g.h; s.off = gates_open; s.fl = 2; g.solid = t.col.add(s); } } else piece(p, t.node); } if (t.step < d.parts.size()) return;
	for (Door &q : d.doors) hang(q, t.node, t, -1); for (const Solid &s : d.solids) t.col.add(s);
	for (const Mark &m : d.labels) { auto *l = memnew(Label3D); l->set_text(m.text); if (looks.font.is_valid()) l->set_font(looks.font); l->set_font_size(64); l->set_outline_size(0); l->set_pixel_size(m.h / 64.f); l->set_position(m.p); l->set_rotation(Vector3(0, m.yaw, 0)); l->set_modulate(Color(0.07, 0.05, 0.035)); l->set_draw_flag(Label3D::FLAG_SHADED, true); l->set_draw_flag(Label3D::FLAG_DOUBLE_SIDED, false); l->set_alpha_cut_mode(Label3D::ALPHA_CUT_DISCARD); l->set_texture_filter(BaseMaterial3D::TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC); l->set_visibility_range_end(60); t.node->add_child(l); }
	t.span = t.r + 30; const auto wide = [&](float x, float z) { const float q = std::hypot(x, z); if (q < 460) t.span = std::max(t.span, q + 26); }; for (const Door &q : d.doors) wide(q.cx, q.cz); for (const Room &r : d.rooms) wide(r.rect.x, r.rect.z);
	d.parts.clear(); d.parts.shrink_to_fit(); t.state = 2; if (on_town) on_town(t, true);
}
void Towns::drop(Town &t) { if (on_town && t.state == 2) on_town(t, false); if (here == &t) { here = nullptr; inside = nullptr; } moving.erase(std::remove_if(moving.begin(), moving.end(), [&](const auto &m) { return m.first == &t; }), moving.end()); if (t.node) t.node->queue_free(); t.node = nullptr; t.d.reset(); t.col = Solids(); t.state = 0; t.step = 0; }

void Towns::open_room(Town &t, int i) {
	Room &r = t.d->rooms[i]; r.state = 1; busy++; auto o = std::make_shared<RoomData>(); const int id = t.id; auto keep = t.d; jobs->add([this, id, i, o] { read_room(id, i + 1, *o); }, [this, id, i, o, keep] {
		busy--; Town *t = by(id); if (!t || t->d != keep || t->state != 2) return; Room &r = t->d->rooms[i]; if (r.state != 1) return; r.state = 2; r.node = memnew(Node3D); t->node->add_child(r.node); for (const Part &p : o->parts) piece(p, r.node); r.chests = std::move(o->chests); r.base_n = o->base_n; if (!o->parts.empty()) r.base = o->parts[0].mesh; r.lamps = std::move(o->lamps); r.flames = std::move(o->flames); r.acts = std::move(o->acts); r.doors = std::move(o->doors); for (Door &d : r.doors) hang(d, r.node, *t, i); for (Act &a : r.acts) a.room = i; for (Solid &s : o->solids) { s.owner = i; r.solids.push_back(t->col.add(s)); } if (on_room) on_room(*t, r, true);
	}, -1000.f);
}
void Towns::close_room(Town &t, int i) { Room &r = t.d->rooms[i]; if (r.state != 2) return; if (on_room) on_room(t, r, false); if (inside == &r) inside = nullptr; moving.erase(std::remove_if(moving.begin(), moving.end(), [&](const auto &m) { return m.first == &t && m.second.first == i; }), moving.end()); for (int k : r.solids) t.col.remove(k); r.solids.clear(); r.node->queue_free(); r.node = nullptr; r.chests.clear(); r.base.unref(); r.lamps.clear(); r.flames.clear(); r.acts.clear(); r.doors.clear(); r.state = 0; }
void Towns::rooms(Town &t, float x, float y, float z) {
	auto &R = t.d->rooms; Room *in = nullptr; for (size_t i = 0; i < R.size(); i++) { Room &r = R[i]; const float d = r.rect.dist(x, z) - r.far; if (r.state == 0 && d < 17) open_room(t, int(i)); else if (r.state == 2 && d > room_far) close_room(t, int(i)); if (r.state == 2 && y > r.y0 - 0.3f && y < r.y1 && r.rect.contains(x, z, -0.12f) && r.has(x, z)) { if (!in || r.rect.hx * r.rect.hz < in->rect.hx * in->rect.hz) in = &r; } } inside = in;
}

void Towns::update(double ex, double ey, double ez, double nox, double noz, float dt) {
	const bool moved = nox != ox || noz != oz; ox = nox; oz = noz; more = false; Town *best = nullptr; double bd = 1e18;
	for (auto &q : list) {
		Town &t = *q; if (t.file < 0) continue; const double d = std::hypot(t.x - ex, t.z - ez) - t.r; if (t.node && moved) t.node->set_position(Vector3(float(t.x - ox), 0, float(t.z - oz)));
		if (t.state == 0 && d < reach) { t.state = 1; busy++; auto o = std::make_shared<TownData>(); const int id = t.id; jobs->add([this, id, o] { read_town(id, *o); }, [this, id, o] { busy--; Town *t = by(id); if (!t || t->state != 1) return; t->d = o; t->node = memnew(Node3D); t->node->set_position(Vector3(float(t->x - ox), 0, float(t->z - oz))); parent->add_child(t->node); t->step = 0; }, float(d)); }
		else if (t.state == 1 && t.node) { more = true; if (d < bd) { bd = d; best = &t; } } else if (t.state == 2 && d > reach * 1.25f) drop(t);
	}
	if (best) build_step(*best); here = nullptr; inside = nullptr; double hd = 1e18; for (auto &q : list) if (q->state == 2) { const double d = std::hypot(q->x - ex, q->z - ez); if (d < q->span + 14 && d - q->span < hd) { hd = d - q->span; here = q.get(); } } if (here) rooms(*here, float(ex - here->x), float(ey), float(ez - here->z));
	// решётки ворот: не опускаются на голову
	for (auto &q : list) { if (q->state != 2 || q->d->gates.empty()) continue; Town &t = *q; for (Gate &g : t.d->gates) { if (!g.n) continue; g.hold = std::max(0.f, g.hold - dt); const RectR r(g.p.x, g.p.z, g.w, .5f, g.r); if (!gates_open && g.a > .2f && g.hold < .5f && r.dist(float(ex - t.x), float(ez - t.z)) < .9f && std::fabs(ey - g.p.y) < 4) g.hold = .8f; const float want = gates_open || g.hold > 0 ? 1.f : 0.f; const bool go = std::fabs(g.a - want) > .001f; if (go && !g.moving && on_gate) on_gate(t, g); g.moving = go; if (!go) continue; g.a += (want > g.a ? 1.f : -1.f) * std::min(std::fabs(want - g.a), dt * .32f); g.n->set_scale(Vector3(1, std::max(.1f, 1 - .9f * g.a), 1)); if (g.solid >= 0) t.col.list[g.solid].off = g.a > .55f; } }
	// двери и крылья мельниц
	for (auto &q : list) { if (q->state != 2) continue; Town &t = *q; for (Spin &s : t.d->spins) if (s.n) { s.v = s.speed ? s.speed : s.wind ? s.wind * 0.9f : s.v * std::exp(-0.55f * dt); if (std::fabs(s.v) < 0.003f) continue; s.a = std::fmod(s.a + s.v * dt, TAU_F); if (s.axis == 1) s.n->set_basis(Basis(Vector3(0, 1, 0), s.yaw) * Basis(Vector3(0, 0, 1), s.a)); else s.n->set_rotation(Vector3(0, s.yaw + s.a, 0)); } }
	if (here && here->d) { const auto turn = [&](Door &d) { const float t = d.open * 1.72f * d.sw; if (!d.m || std::fabs(d.a - t) < 1e-4f) return; d.a = damp(d.a, t, 7.f, dt); if (std::fabs(d.a - t) < 0.004f) d.a = t; d.m->set_transform(Transform3D(Basis(Vector3(0, 1, 0), d.yaw + d.a).scaled_local(Vector3(d.w, d.h, 1)), Vector3(d.x, d.y, d.z))); }; for (Door &d : here->d->doors) turn(d); for (Room &r : here->d->rooms) if (r.state == 2) for (Door &d : r.doors) turn(d); }
}

} // namespace five
