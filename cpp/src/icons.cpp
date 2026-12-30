#include "icons.h"
#include "world.h"
#include <godot_cpp/classes/sub_viewport.hpp>
#include <godot_cpp/classes/viewport_texture.hpp>
#include <godot_cpp/classes/world3d.hpp>
#include <set>

namespace five {

std::vector<int> Icons::list(const Props &p, const std::string &kind) { std::vector<int> l; for (int i = 0; i < int(p.all.size()); i++) if (p.all[i].name.compare(0, 2, kind) == 0) l.push_back(i); return l; }
bool Icons::open(const String &path, const Props &p) {
	const std::vector<int> l = list(p); for (int i = 0; i < int(l.size()); i++) at[p.all[l[i]].name.substr(2)] = i; const PackedByteArray b = FileAccess::get_file_as_bytes(path); if (b.is_empty()) return false; Ref<Image> im; im.instantiate(); if (im->load_webp_from_buffer(b) != OK) return false; im->generate_mipmaps(); tex = ImageTexture::create_from_image(im); return true;
}
void Icons::draw(CanvasItem *to, const std::string &id, int c, const Rect2 &r, const Color &mod) const { if (tex.is_null()) return; auto it = at.find(id == "book" && c % 5 ? "book" + std::to_string(c % 5) : id); if (it == at.end()) return; to->draw_texture_rect_region(tex, r, Rect2(float(it->second % COLS) * PX, float(it->second / COLS) * PX, PX, PX), mod); }

void Icons::shoot(World &w, Node *parent, const String &out, const std::string &kind) {
	static const std::set<std::string> LONG = { "knife", "hammer", "axe", "pick", "saw", "shears", "rod", "mirror", "spoon", "pipe", "stick", "dagger", "sword", "mace", "bow", "quill", "arrows" };
	const Props &p = w.props; const std::vector<int> l = list(p, kind); constexpr int K = 4, Q = PX * K; const int rows = (int(l.size()) + COLS - 1) / COLS; RenderingServer *rs = RenderingServer::get_singleton();
	auto *v = memnew(SubViewport); v->set_size(Vector2i(Q, Q)); v->set_use_own_world_3d(true); v->set_transparent_background(true); v->set_update_mode(SubViewport::UPDATE_ALWAYS); v->set_msaa_3d(Viewport::MSAA_4X); parent->add_child(v);
	Ref<Environment> e; e.instantiate(); e->set_background(Environment::BG_CLEAR_COLOR); e->set_ambient_source(Environment::AMBIENT_SOURCE_DISABLED); e->set_reflection_source(Environment::REFLECTION_SOURCE_DISABLED); e->set_tonemapper(Environment::TONE_MAPPER_FILMIC); e->set_tonemap_white(4.f); auto *cam = memnew(Camera3D); cam->set_environment(e); cam->set_orthogonal(1, .1f, 20); cam->set_position(Vector3(0, 0, 10)); v->add_child(cam); cam->make_current(); rs->camera_set_transform(cam->get_camera_rid(), Transform3D(Basis(), Vector3(0, 0, 10))); /* узлы двигаются только между кадрами, поэтому напрямую */
	const auto light = [&](const Vector3 &d, const Color &c, float k, bool sh) { auto *q = memnew(DirectionalLight3D); q->set_color(c); q->set_param(Light3D::PARAM_ENERGY, k); q->set_shadow(sh); v->add_child(q); rs->instance_set_transform(q->get_instance(), Transform3D(Basis::looking_at(-d.normalized(), Vector3(0, 1, .001f)), Vector3())); }; light(Vector3(-.52f, .80f, .66f), Color(1, .94f, .84f), 2.5f, false); light(Vector3(.92f, .15f, .30f), Color(.62f, .74f, 1), .95f, false); light(Vector3(-.2f, .35f, -1), Color(1, .84f, .60f), 1.5f, false);
	rs->global_shader_parameter_set("g_eye", Vector3(0, 0, 5000)); rs->global_shader_parameter_set("g_night", 1.f); w.set_room(Vector3(.62f, .58f, .54f)); const RID m = rs->instance_create(); rs->instance_set_scenario(m, v->find_world_3d()->get_scenario()); Ref<Image> all = Image::create(COLS * PX, rows * PX, false, Image::FORMAT_RGBA8);
	for (int i = 0; i < int(l.size()); i++) {
		const Prop &o = p.all[l[i]]; const std::string id = o.name.substr(2); const bool lg = LONG.count(id), sh = id == "shield"; Basis B(Vector3(0, 1, 0), lg ? -.35f : sh ? -.3f : -.55f); B = (lg ? Basis(Vector3(0, 0, 1), -.72f) : Basis(Vector3(1, 0, 0), sh ? .05f : .46f)) * B; float x0 = 1e9f, x1 = -1e9f, y0 = 1e9f, y1 = -1e9f, z0 = 1e9f, z1 = -1e9f; const PackedVector3Array P = o.mesh->surface_get_arrays(0)[Mesh::ARRAY_VERTEX];
		for (int k = 0; k < P.size(); k++) { const Vector3 q = B.xform(P[k]); x0 = std::min(x0, float(q.x)); x1 = std::max(x1, float(q.x)); y0 = std::min(y0, float(q.y)); y1 = std::max(y1, float(q.y)); z0 = std::min(z0, float(q.z)); z1 = std::max(z1, float(q.z)); } const float s = std::min(.90f / std::max(x1 - x0, y1 - y0), .90f / .075f);
		rs->instance_set_base(m, o.mesh->get_rid()); rs->instance_geometry_set_material_override(m, p.looks->inner->get_rid()); rs->instance_set_transform(m, Transform3D(B.scaled(Vector3(s, s, s)), Vector3(-(x0 + x1) / 2, -(y0 + y1) / 2, -(z0 + z1) / 2) * s)); rs->force_draw(false); rs->force_draw(false); Ref<Image> im = v->get_texture()->get_image(); im->convert(Image::FORMAT_RGBA8); const PackedByteArray d = im->get_data(); const uint8_t *u = d.ptr();
		for (int y = 0; y < PX; y++) for (int x = 0; x < PX; x++) { int c[4] = {}; for (int b = 0; b < K; b++) for (int a = 0; a < K; a++) { const uint8_t *q = u + ((y * K + b) * Q + x * K + a) * 4; for (int k = 0; k < 4; k++) c[k] += q[k]; } const float A = c[3] / float(K * K * 255), f = c[3] > 0 ? 1.f / float(c[3]) : 0; all->set_pixel(i % COLS * PX + x, i / COLS * PX + y, Color(std::min(1.f, c[0] * f), std::min(1.f, c[1] * f), std::min(1.f, c[2] * f), A)); }
	}
	rs->free_rid(m);
	// у прозрачных точек — цвет соседей, чтобы края не темнели
	for (int pass = 0; pass < 3; pass++) { Ref<Image> was = all->duplicate(); for (int y = 1; y + 1 < rows * PX; y++) for (int x = 1; x + 1 < COLS * PX; x++) { const Color c = was->get_pixel(x, y); if (c.a > 0 || c.r + c.g + c.b > 0) continue; Color s(0, 0, 0, 0); int n = 0; for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) { const Color q = was->get_pixel(x + a, y + b); if (q.r + q.g + q.b > 0) { s += q; n++; } } if (n) all->set_pixel(x, y, Color(s.r / n, s.g / n, s.b / n, 0)); } }
	all->save_png(out + S(".png")); all->save_webp(out, true, .88f); say("картинок вещей: ", int(l.size()), ", лист ", COLS * PX, "×", rows * PX);
}

} // namespace five
