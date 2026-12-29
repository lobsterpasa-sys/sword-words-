#include "pack.h"
#include <godot_cpp/classes/class_db_singleton.hpp>
#include <godot_cpp/classes/dir_access.hpp>
#include <godot_cpp/classes/os.hpp>
#include <godot_cpp/classes/ref_counted.hpp>

namespace five {

PackedByteArray load_packed(const String &path) {
	Ref<FileAccess> f = FileAccess::open(path, FileAccess::READ);
	if (f.is_null()) { oops("нет файла: ", path); return PackedByteArray(); }
	PackedByteArray raw = f->get_buffer(f->get_length());
	if (raw.size() < 8 || memcmp(raw.ptr(), "PKZ1", 4) != 0) { oops("испорчен файл: ", path); return PackedByteArray(); }
	uint32_t n; memcpy(&n, raw.ptr() + 4, 4);
	return raw.slice(8).decompress(n, FileAccess::COMPRESSION_ZSTD);
}

// ---------- второй архив: самый подробный уровень материалов ----------
static std::string &crisp_at() { static std::string s; return s; } // папка или сам архив .zip
bool has_crisp() { return !crisp_at().empty(); }
static const char *INSIDE = "PyatKoron/data/hd/";
static Ref<RefCounted> unzip(const String &path) { Ref<RefCounted> z = Object::cast_to<RefCounted>(ClassDBSingleton::get_singleton()->instantiate("ZIPReader")); if (z.is_null() || int(z->call("open", path)) != 0) return Ref<RefCounted>(); return z; }
static PackedByteArray crisp_file(const String &name) {
	const String at = String::utf8(crisp_at().c_str()); if (at.is_empty()) return PackedByteArray(); if (!at.ends_with(".zip")) { const String p = at.path_join(name); return FileAccess::file_exists(p) ? FileAccess::get_file_as_bytes(p) : PackedByteArray(); }
	const Ref<RefCounted> z = unzip(at); if (z.is_null()) return PackedByteArray(); const String p = S(INSIDE) + name; const PackedByteArray b = bool(z->call("file_exists", p)) ? PackedByteArray(z->call("read_file", p)) : PackedByteArray(); z->call("close"); return b;
}
bool find_crisp(const String &data) {
	crisp_at().clear(); if (OS::get_singleton()->has_feature("mobile")) return false; /* у телефона всё лежит в самом приложении */ const auto good = [](const String &d) { if (!FileAccess::file_exists(d.path_join("solid_a.top"))) return false; crisp_at() = d.utf8().get_data(); return true; }; if (good(data.path_join("hd"))) return true;
	String P = OS::get_singleton()->get_executable_path().get_base_dir(); if (good(P.path_join("data/hd"))) return true;
	for (int up = 0; up < 4 && !P.is_empty(); up++) { // «Извлечь всё» кладёт каждый архив в свою папку: смотрим соседей
		const PackedStringArray D = DirAccess::get_directories_at(P), F = DirAccess::get_files_at(P); for (int i = 0; i < D.size(); i++) if (D[i].to_lower().begins_with("pyatkoron")) for (const char *in : { "data/hd", "PyatKoron/data/hd", "hd" }) if (good(P.path_join(D[i]).path_join(in))) return true;
		for (int i = 0; i < F.size(); i++) if (F[i].to_lower().begins_with("pyatkoron") && F[i].to_lower().ends_with(".zip")) { const String p = P.path_join(F[i]); const Ref<RefCounted> z = unzip(p); if (z.is_null()) continue; const bool ok = z->call("file_exists", S(INSIDE) + S("solid_a.top")); z->call("close"); if (ok) { crisp_at() = p.utf8().get_data(); return true; } }
		const String q = P.get_base_dir(); if (q == P) break; P = q;
	}
	return false;
}

struct Pile { int n = 0, w = 0, h = 0, fmt = 0, size = 0; PackedByteArray raw; };
static bool read_pile(const PackedByteArray &b, const char *sig, Pile &o) {
	if (b.size() < 24 || memcmp(b.ptr(), sig, 4) != 0) return false; uint32_t q[5]; memcpy(q, b.ptr() + 4, 20); o.n = int(q[0]); o.w = int(q[1]); o.h = int(q[2]); o.fmt = int(q[3]); o.size = int(q[4]); o.raw = b.slice(24).decompress(int64_t(o.size) * o.n, FileAccess::COMPRESSION_ZSTD); return o.raw.size() == int64_t(o.size) * o.n;
}
static bool thin_ = false; void thin_layers(bool on) { thin_ = on; }
Ref<Texture2DArray> load_layers(const String &path, bool crisp) {
	if (!FileAccess::file_exists(path)) { oops("нет файла: ", path); return Ref<Texture2DArray>(); } Pile a, t; if (!read_pile(FileAccess::get_file_as_bytes(path), "PKT1", a)) { oops("испорчен файл: ", path); return Ref<Texture2DArray>(); }
	const bool top = crisp && has_crisp() && read_pile(crisp_file(path.get_file().get_basename() + S(".top")), "PKT2", t) && t.n == a.n && t.w == a.w * 2 && t.h == a.h * 2 && t.fmt == a.fmt; int w = top ? t.w : a.w, h = top ? t.h : a.h; const int64_t cut = thin_ && !top && w >= 512 && (a.fmt == 19 || a.fmt == 21 || a.fmt == 22 || a.fmt == 35) ? int64_t((w + 3) / 4) * ((h + 3) / 4) * 16 : 0; if (cut) { w /= 2; h /= 2; }
	TypedArray<Image> list; for (int i = 0; i < a.n; i++) { PackedByteArray b; if (top) { b = t.raw.slice(int64_t(t.size) * i, int64_t(t.size) * (i + 1)); b.append_array(a.raw.slice(int64_t(a.size) * i, int64_t(a.size) * (i + 1))); } else b = a.raw.slice(int64_t(a.size) * i + cut, int64_t(a.size) * (i + 1)); list.push_back(Image::create_from_data(w, h, true, Image::Format(a.fmt), b)); }
	Ref<Texture2DArray> o; o.instantiate(); o->create_from_images(list); return o;
}

/** Соседние значения хранятся разностями, младшие и старшие байты — отдельно. */
static void plane16(In &in, uint32_t n, int k, std::vector<uint16_t> &o) {
	o.resize(size_t(n) * k);
	for (int c = 0; c < k; c++) {
		const uint8_t *lo = in.p + size_t(c) * 2 * n, *hi = lo + n; uint16_t v = 0;
		for (uint32_t i = 0; i < n; i++) { const uint16_t z = uint16_t(lo[i] | (hi[i] << 8)); v = uint16_t(v + ((z >> 1) ^ -(z & 1))); o[size_t(i) * k + c] = v; }
	}
	in.p += size_t(n) * 2 * k;
}
template <class T> static void bytes(In &in, uint32_t n, int k, std::vector<T> &o) {
	o.resize(size_t(n) * k);
	for (int c = 0; c < k; c++) { const uint8_t *q = in.p + size_t(c) * n; uint8_t v = 0; for (uint32_t i = 0; i < n; i++) { v = uint8_t(v + q[i]); o[size_t(i) * k + c] = T(v); } }
	in.p += size_t(n) * k;
}

void read_surf(In &in, Surf &s) {
	s.kind = in.u8(); in.u8(); s.a = in.i16(); s.b = in.i16(); in.u16(); s.n = in.u32(); s.ni = in.u32();
	const float x = in.f32(), y = in.f32(), z = in.f32(), step = in.f32(), X = in.f32(), Y = in.f32(), Z = in.f32();
	s.lo = Vector3(x, y, z); s.hi = Vector3(X, Y, Z);
	std::vector<uint16_t> q; plane16(in, s.n, 3, q); s.P.resize(s.n);
	for (uint32_t i = 0; i < s.n; i++) s.P[i] = Vector3(x + q[i * 3] * step, y + q[i * 3 + 1] * step, z + q[i * 3 + 2] * step);
	bytes(in, s.n, 4, s.N); bytes(in, s.n, 4, s.C); bytes(in, s.n, 4, s.M);
	plane16(in, s.n, 2, q); s.T.resize(s.n); for (uint32_t i = 0; i < s.n; i++) s.T[i] = Vector2(q[i * 2] / 1024.f, q[i * 2 + 1] / 1024.f);
	s.I.resize(s.ni); const uint8_t *b = in.p; int32_t v = 0;
	for (uint32_t i = 0; i < s.ni; i++) { const uint32_t w = b[i] | (b[s.ni + i] << 8) | (b[size_t(s.ni) * 2 + i] << 16) | (uint32_t(b[size_t(s.ni) * 3 + i]) << 24); v += int32_t(w >> 1) ^ -int32_t(w & 1); s.I[i] = uint32_t(v); }
	in.p += size_t(s.ni) * 4;
}

void add_surface(const Ref<ArrayMesh> &mesh, const Surf &s, const Ref<Material> &material) {
	const uint32_t n = s.n; PackedVector3Array V, N; PackedVector2Array U; PackedColorArray C; PackedFloat32Array T; PackedByteArray M; PackedInt32Array I;
	V.resize(n); N.resize(n); U.resize(n); C.resize(n + 1); C.resize(n); T.resize(n * 4); M.resize(n * 4); I.resize(s.ni);
	Vector3 *v = V.ptrw(), *nn = N.ptrw(); Vector2 *u = U.ptrw(); Color *c = C.ptrw(); float *t = T.ptrw(); uint8_t *m = M.ptrw(); int32_t *idx = I.ptrw();
	memcpy((void *)v, s.P.data(), sizeof(Vector3) * n); memcpy((void *)u, s.T.data(), sizeof(Vector2) * n); memcpy(m, s.M.data(), n * 4);
	std::vector<Vector3> tu(n), tv(n);
	for (uint32_t i = 0; i < s.ni; i += 3) {
		const uint32_t a = s.I[i], b = s.I[i + 1], d = s.I[i + 2]; idx[i] = a; idx[i + 1] = d; idx[i + 2] = b; // лицевая сторона у движка — по часовой стрелке
		const Vector3 e1 = v[b] - v[a], e2 = v[d] - v[a]; const Vector2 f1 = u[b] - u[a], f2 = u[d] - u[a]; const float det = f1.x * f2.y - f2.x * f1.y;
		if (std::fabs(det) < 1e-12f) continue;
		const float r = 1.f / det; const Vector3 x = (e1 * f2.y - e2 * f1.y) * r, y = (e2 * f1.x - e1 * f2.x) * r;
		for (const uint32_t k : { a, b, d }) { tu[k] += x; tv[k] += y; }
	}
	for (uint32_t i = 0; i < n; i++) {
		Vector3 q(s.N[i * 4] / 127.f, s.N[i * 4 + 1] / 127.f, s.N[i * 4 + 2] / 127.f); const float l = q.length(); q = l > 0.01f ? q / l : Vector3(0, 1, 0); nn[i] = q;
		c[i] = Color(s.C[i * 4] / 255.f, s.C[i * 4 + 1] / 255.f, s.C[i * 4 + 2] / 255.f, s.C[i * 4 + 3] / 255.f);
		Vector3 x = tu[i] - q * q.dot(tu[i]); float xl = x.length(); if (xl < 1e-6f) { x = std::fabs(q.y) < 0.9f ? Vector3(0, 1, 0).cross(q) : Vector3(1, 0, 0) - q * q.x; xl = x.length(); } x /= xl;
		t[i * 4] = x.x; t[i * 4 + 1] = x.y; t[i * 4 + 2] = x.z; t[i * 4 + 3] = q.cross(x).dot(tv[i]) < 0.f ? -1.f : 1.f;
	}
	Array A; A.resize(Mesh::ARRAY_MAX); A[Mesh::ARRAY_VERTEX] = V; A[Mesh::ARRAY_NORMAL] = N; A[Mesh::ARRAY_TANGENT] = T; A[Mesh::ARRAY_COLOR] = C; A[Mesh::ARRAY_TEX_UV] = U; A[Mesh::ARRAY_CUSTOM0] = M; A[Mesh::ARRAY_INDEX] = I;
	const uint64_t flags = uint64_t(Mesh::ARRAY_FLAG_COMPRESS_ATTRIBUTES) | (uint64_t(Mesh::ARRAY_CUSTOM_RGBA8_UNORM) << Mesh::ARRAY_FORMAT_CUSTOM0_SHIFT);
	mesh->add_surface_from_arrays(Mesh::PRIMITIVE_TRIANGLES, A, TypedArray<Array>(), Dictionary(), BitField<Mesh::ArrayFormat>(flags));
	mesh->surface_set_material(mesh->get_surface_count() - 1, material);
}

} // namespace five
