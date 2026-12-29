#include <godot_cpp/classes/viewport.hpp>
#include "glow.h"
#include "world.h"
#include <godot_cpp/classes/quad_mesh.hpp>

namespace five {

static Ref<QuadMesh> card(const Ref<Material> &m) { Ref<QuadMesh> q; q.instantiate(); q->set_size(Vector2(1, 1)); q->set_material(m); return q; }
void Glow::setup(Node3D *p, const std::function<Ref<Shader>(const char *)> &shader) {
	parent = p; hand = memnew(OmniLight3D); hand->set_color(Color(1, .79f, .57f)); hand->set_param(Light3D::PARAM_RANGE, 17); hand->set_param(Light3D::PARAM_ATTENUATION, 1.15f); hand->set_param(Light3D::PARAM_SPECULAR, .4f); hand->set_visible(false); hand->set_shadow_caster_mask(~LEAF_SHADE); p->add_child(hand); set_slots(slots, shadows);
	const auto mesh = [&](const char *sh, Ref<MultiMesh> &mm, MultiMeshInstance3D *&n, Ref<ShaderMaterial> &m) { m.instantiate(); m->set_shader(shader(sh)); mm.instantiate(); mm->set_transform_format(MultiMesh::TRANSFORM_3D); mm->set_use_custom_data(true); mm->set_mesh(card(m)); n = memnew(MultiMeshInstance3D); n->set_multimesh(mm); n->set_cast_shadows_setting(GeometryInstance3D::SHADOW_CASTING_SETTING_OFF); n->set_custom_aabb(AABB(Vector3(-2000, -500, -2000), Vector3(4000, 2000, 4000))); p->add_child(n); };
	Ref<ShaderMaterial> a, b; mesh("flame", fmm, fire, a); { Ref<ShaderMaterial> c; mesh("flame", bmm, brand, c); bmm->set_instance_count(1); brand->set_visible(false); } mesh("smoke", smm, smoke, b);
	Ref<MultiMesh> rm, sm; mesh("rain", rm, rain, rmat); mesh("snow", sm, snow, snmat); for (int k = 0; k < 2; k++) { Ref<MultiMesh> &m = k ? sm : rm; const int n = k ? 5200 : 4200; m->set_instance_count(n); PackedFloat32Array f; f.resize(n * 16); float *q = f.ptrw(); uint32_t s = 12345 + k; const auto rnd = [&] { s = s * 1664525u + 1013904223u; return float(s >> 8) / 16777216.f; }; for (int i = 0; i < n; i++, q += 16) { memset(q, 0, 64); q[0] = q[5] = q[10] = 1; q[12] = rnd(); q[13] = rnd(); q[14] = rnd(); q[15] = rnd(); } m->set_buffer(f); (k ? snow : rain)->set_visible(false); }
}
String Glow::tally() const { String s = S("огни:"); for (const Slot &q : pool) if (q.n->is_visible()) s += S(" ") + String::num(q.p.distance_to(hand->get_viewport()->get_camera_3d()->get_position()), 1) + S("м/r") + String::num(q.r, 1) + S("/e") + String::num(q.n->get_param(Light3D::PARAM_ENERGY), 2) + S(q.fire ? "огонь" : "окно"); return s; }
void Glow::set_slots(int n, int s) {
	slots = n; shadows = s; while (int(pool.size()) > n) { pool.back().n->queue_free(); pool.pop_back(); } while (int(pool.size()) < n) { Slot q; q.n = memnew(OmniLight3D); q.n->set_param(Light3D::PARAM_ATTENUATION, 1.25f); q.n->set_param(Light3D::PARAM_SPECULAR, .35f); q.n->set_param(Light3D::PARAM_SHADOW_BLUR, .9f); q.n->set_shadow_caster_mask(~LEAF_SHADE); q.n->set_visible(false); q.seed = float(pool.size()) * 1.7f; parent->add_child(q.n); pool.push_back(q); }
	for (int i = 0; i < int(pool.size()); i++) { pool[i].n->set_shadow(i < s); pool[i].n->set_param(Light3D::PARAM_SHADOW_BIAS, .06f); pool[i].n->set_param(Light3D::PARAM_SHADOW_NORMAL_BIAS, 1.4f); } if (hand) hand->set_shadow(s > 0);
}

/** Пламя факела в руке героя. */
void Glow::spot(const Vector3 &p, float s) { torch_seen = s > .02f; if (!torch_seen) { brand->set_visible(false); return; } torch_at = p; bmm->set_instance_transform(0, Transform3D(Basis(), p)); bmm->set_instance_custom_data(0, Color(s, 1, .37f, 0)); brand->set_visible(true); }
void Glow::flames(World &w) {
	struct F { Vector3 p; float s, w; }; std::vector<F> L; const Vector3 e = w.cam->get_position(); Town *T = w.towns.here; const float night = w.heaven.night;
	const auto add = [&](const std::vector<Fire> &a, const Vector3 &o) { for (const Fire &f : a) { if (f.off || (!f.always && night < .25f) || (f.when == 1 && night < .25f)) continue; const Vector3 p = f.p + o; if (p.distance_squared_to(e) < 90 * 90) L.push_back({ p, f.s, f.w }); } };
	if (T && T->d) { const Vector3 o(float(T->x - w.ox), 0, float(T->z - w.oz)); add(T->d->flames, o); for (Room &r : T->d->rooms) if (r.state == 2 && (&r == w.towns.inside || r.rect.dist(e.x - o.x, e.z - o.z) < 14)) add(r.flames, o); }
	if (L.size() > 200) L.resize(200); if (int(L.size()) > fmm->get_instance_count()) fmm->set_instance_count(int(L.size()) + 32); fmm->set_visible_instance_count(int(L.size())); fire->set_visible(!L.empty()); int i = 0; for (const F &f : L) { fmm->set_instance_transform(i, Transform3D(Basis(), f.p)); fmm->set_instance_custom_data(i, Color(f.s, f.w, float(i % 17) / 17.f, 0)); i++; }
}
void Glow::chimneys(World &w) {
	struct S { Vector3 p; float r, d; }; std::vector<S> L; const Vector3 e = w.cam->get_position(); for (auto &t : w.towns.list) if (t->state == 2 && t->d && std::hypot(t->x - w.ox - e.x, t->z - w.oz - e.z) < 620 + t->r) for (const SmokeAt &s : t->d->smoke) { const Vector3 p = s.p + Vector3(float(t->x - w.ox), 0, float(t->z - w.oz)); if (Vector2(p.x - e.x, p.z - e.z).length() < 620) L.push_back({ p, s.rate, s.dark }); }
	constexpr int PUFF = 9; if (L.size() > 160) { std::nth_element(L.begin(), L.begin() + 160, L.end(), [&](const S &a, const S &b) { return a.p.distance_squared_to(e) < b.p.distance_squared_to(e); }); L.resize(160); } const int n = int(L.size()) * PUFF; if (n > smm->get_instance_count()) smm->set_instance_count(n + PUFF * 16); smm->set_visible_instance_count(n); smoke->set_visible(n > 0); int i = 0; for (const S &s : L) for (int k = 0; k < PUFF; k++, i++) { smm->set_instance_transform(i, Transform3D(Basis(), s.p)); smm->set_instance_custom_data(i, Color(float(k) / PUFF, s.r, s.d, std::fmod(std::fabs(s.p.x * .37f + s.p.z * .73f), 1.f))); }
}

void Glow::update(float dt, World &w, Camera3D *cam) {
	t += dt; tick -= dt; const Heaven &H = w.heaven; const float night = H.night; const Vector3 e = cam->get_position(); Town *T = w.towns.here; Room *R = w.towns.inside; const Vector3 o = T ? Vector3(float(T->x - w.ox), 0, float(T->z - w.oz)) : Vector3(); const bool jump = w.ox != lox || w.oz != loz; lox = w.ox; loz = w.oz;
	const Vector3 up = H.a_up; const float ul = up.x * .25f + up.y * .6f + up.z * .15f, sl = std::max({ H.sun_col.r, H.sun_col.g, H.sun_col.b }) * std::max(0.f, H.sun_dir.y) * 6.f * (1 - .9f * H.gloom); // небо и солнце, что заглядывают в окна
	const auto level = [&](uint8_t when) { return when == 1 ? night : when == 2 ? 1.f : when == 3 ? std::max(.5f, night) : 1.f; };
	if (tick <= 0 || jump) {
		tick = .13f; struct C { float d; uint64_t id; Vector3 p; Color c; float r, e; bool fire; }; std::vector<C> L; const auto add = [&](const std::vector<Lamp> &a, uint64_t base, float bias) { for (size_t i = 0; i < a.size(); i++) { const Lamp &l = a[i]; const float lv = level(l.when); if (lv < .03f) continue; const Vector3 p = l.p + o; const float d = Vector3(p.x - e.x, (p.y - e.y) * 1.6f, p.z - e.z).length() - l.r * .5f + bias; if (d > 40) continue; const float m = std::max({ l.c.r, l.c.g, l.c.b, .01f }); Color c(l.c.r / m, l.c.g / m, l.c.b / m); float en = m * l.k * .42f * lv; if (l.when == 2) { const float day = ul * 1.5f + sl * .16f; const Vector3 s = up * 1.5f + Vector3(1, .93f, .8f) * (sl * .16f); const float q = std::max({ s.x, s.y, s.z, 1e-4f }); c = Color(s.x / q, s.y / q, s.z / q); en = day * std::min(1.4f, l.k) * .62f; } L.push_back({ d, base + i, p, c, l.r, en, l.when != 2 }); } };
		if (T && T->d) { if (!R) add(T->d->lamps, 1ull << 20, 0); int k = 0; for (Room &r : T->d->rooms) { k++; if (r.state != 2) continue; const float d = r.rect.dist(e.x - o.x, e.z - o.z); if (&r == R || d < 7) add(r.lamps, uint64_t(k + 1) << 24, &r == R ? -14.f : 6.f); } }
		for (const auto &q : extra) { const Lamp &l = q.second; const float d = Vector3(l.p.x - e.x, (l.p.y - e.y) * 1.6f, l.p.z - e.z).length() - l.r * .5f; if (d > 40) continue; const float m = std::max({ l.c.r, l.c.g, l.c.b, .01f }); L.push_back({ d, q.first, l.p, Color(l.c.r / m, l.c.g / m, l.c.b / m), l.r, m * l.k * .42f * std::max(.15f, night), true }); }
		std::sort(L.begin(), L.end(), [](const C &a, const C &b) { return a.d < b.d; }); if (int(L.size()) > slots) L.resize(slots); for (Slot &s : pool) s.want = 0; std::vector<char> used(L.size(), 0);
		for (Slot &s : pool) for (size_t i = 0; i < L.size(); i++) if (!used[i] && s.id == L[i].id && (s.k > 0 || s.want > 0)) { used[i] = 1; s.want = 1; s.e = L[i].e; s.c = L[i].c; s.p = L[i].p; break; }
		for (size_t i = 0; i < L.size(); i++) if (!used[i]) for (Slot &s : pool) if (s.want == 0 && s.k <= .02f) { s.id = L[i].id; s.p = L[i].p; s.c = L[i].c; s.r = L[i].r; s.e = L[i].e; s.fire = L[i].fire; s.want = 1; if (jump) s.k = 1; s.n->set_param(Light3D::PARAM_ATTENUATION, s.fire ? 1.25f : .55f); s.n->set_param(Light3D::PARAM_SPECULAR, s.fire ? .35f : 0.f); break; }
		flames(w);
	}
	for (Slot &s : pool) if (s.id >> 40 == 3) { bool on = false; for (const auto &q : extra) if (q.first == s.id) { s.p = q.second.p; on = true; break; } if (!on) s.want = 0; }
	for (Slot &s : pool) { s.k = s.want > s.k ? std::min(s.want, s.k + dt * 5.f) : std::max(s.want, s.k - dt * 5.f); const bool on = s.k > .02f && s.e > .002f; s.n->set_visible(on); if (!on) continue; const float f = s.fire ? .93f + .07f * std::sin(t * 9 + s.seed * 5) * std::sin(t * 6.1f + s.seed * 3) : 1.f; s.n->set_position(s.p); s.n->set_color(s.c.linear_to_srgb()); s.n->set_param(Light3D::PARAM_RANGE, s.r); s.n->set_param(Light3D::PARAM_ENERGY, s.e * s.k * f * H.pre); }
	torch = damp(torch, torch_on ? 1.f : 0.f, 6, dt); hand->set_visible(torch > .02f); if (torch > .02f) { const Vector3 r = cam->get_global_transform().basis.get_column(0), b = cam->get_global_transform().basis.get_column(2); hand->set_position(torch_seen ? torch_at + Vector3(0, .12f, 0) - b * .10f : e + r * .34f - b * .35f - Vector3(0, .12f, 0)); hand->set_param(Light3D::PARAM_ENERGY, torch * (.93f + .07f * std::sin(t * 11) * std::sin(t * 7.3f)) * lerpf(1.6f, .85f, night) * H.pre); }
	{ // общий свет комнаты: днём — от окон, ночью — отсветы огней
		Vector3 q; if (R) { float en = 0; for (const Lamp &l : R->lamps) if (l.when != 2) en += level(l.when) * (l.c.r + l.c.g + l.c.b) * l.k * l.r; en = std::min(1.f, en / std::max(30.f, R->rect.hx * R->rect.hz * 4) * .62f * R->lum / std::max(1.f, (R->y1 - R->y0) / 7)); q = (up * .20f + Vector3(1, .93f, .8f) * (sl * .018f)) * R->day + Vector3(.085f, .055f, .030f) * (en * 1.3f * std::max(.25f, night)); } else q = up * .16f + Vector3(.03f, .02f, .012f) * night; room_light = dt > 0 && !jump ? room_light.lerp(q, 1 - std::exp(-dt * 5)) : q; w.set_room(room_light * H.pre); { const Vector3 q2 = room_light * H.pre; RenderingServer::get_singleton()->global_shader_parameter_set("g_room", Vector4(q2.x, q2.y, q2.z, R ? 1.f : 0.f)); }
	}
	if (std::fabs(smoke_x - (e.x + w.ox)) + std::fabs(smoke_z - (e.z + w.oz)) > 40 || jump || tick == .13f) { size_t n = 0; for (auto &q : w.towns.list) if (q->state == 2) n += size_t(q->id) + 1; if (n != smoke_n || jump || std::fabs(smoke_x - (e.x + w.ox)) + std::fabs(smoke_z - (e.z + w.oz)) > 40) { smoke_n = n; smoke_x = e.x + w.ox; smoke_z = e.z + w.oz; chimneys(w); } }
	const Clock::Weather &W = H.clock.w; const auto fall = [&](MultiMeshInstance3D *n, const Ref<ShaderMaterial> &m, float k) { const bool on = k > .02f && !R && !w.covered; n->set_visible(on); if (on) { n->set_position(e); m->set_shader_parameter("power", k); } }; fall(rain, rmat, W.rain); fall(snow, snmat, W.snow);
}

} // namespace five
