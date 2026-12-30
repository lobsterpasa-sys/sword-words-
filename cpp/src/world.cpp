#include "world.h"
#include "vis.h"
#include <godot_cpp/classes/font_file.hpp>
#include <godot_cpp/classes/font_variation.hpp>
#include <godot_cpp/classes/json.hpp>
#include <godot_cpp/classes/camera_attributes_practical.hpp>

namespace five {

Ref<Shader> World::shader(const char *name) { return ResourceLoader::get_singleton()->load(S("res://shaders/") + S(name) + S(".gdshader")); }

Ref<Shader> World::close_shader(const char *name) { Ref<Shader> q; q.instantiate(); q->set_code(shader(name)->get_code().replace("shader_type spatial;", "shader_type spatial;\n#define HAND").replace("#include \"", "#include \"res://shaders/")); return q; }

void World::near_looks() { const Ref<Shader> s = close_shader("solid"); hand_out = solid->duplicate(); hand_out->set_shader(s); hand_in = inner->duplicate(); hand_in->set_shader(s); hand_skin = folk.skin->duplicate(); hand_skin->set_shader(close_shader("skin")); hand_wear = folk.cloth->duplicate(); hand_wear->set_shader(close_shader("wear")); looks.hand = hand_out; looks.hand_in = hand_in; }

void World::setup(const String &d) { thin_layers(thin);
	data = d; jobs.start(std::max(1, int(std::thread::hardware_concurrency()) - 1));
	for (auto *m : { &solid, &white, &inner, &door }) { m->instantiate(); (*m)->set_shader(shader("solid")); } white->set_shader_parameter("frost", 1.f); inner->set_shader_parameter("room", 1.f); door->set_shader_parameter("door", 1.f); glass.instantiate(); glass->set_shader(shader("glass")); cloth.instantiate(); cloth->set_shader(shader("cloth")); pool.instantiate(); pool->set_shader(shader("pool"));
	static const float INFO[24][4] = { { 1.0f, 1.0f, 0.0f, 0.35f }, { 1.6f, 1.0f, 0.0f, 1.0f }, { 0.65f, 1.0f, 0.0f, 1.0f }, { 0.9f, 1.0f, 0.0f, 1.0f }, { 1.0f, 1.0f, 0.0f, 1.0f }, { 0.9f, 1.0f, 0.0f, 1.0f }, { 0.6538f, 1.0f, 0.0f, 1.0f }, { 1.0667f, 1.0f, 0.0f, 1.0f }, { 1.3636f, 1.0f, 0.0f, 1.0f }, { 0.95f, 1.0f, 0.0f, 1.0f }, { 1.6425f, 1.0f, 0.0f, 1.0f }, { 1.5f, 1.0f, 0.0f, 1.0f }, { 1.4f, 1.0f, 0.0f, 1.0f }, { 0.5455f, 1.0f, 0.85f, 1.0f }, { 0.55f, 1.0f, 0.0f, 1.0f }, { 1.2f, 1.0f, 0.0f, 1.0f }, { 1.2f, 1.0f, 0.0f, 1.0f }, { 0.6f, 1.0f, 0.0f, 0.75f }, { 1.0714f, 1.0f, 0.0f, 1.0f }, { 0.5f, 1.0f, 0.0f, 1.0f }, { 1.7f, 1.0f, 0.0f, 1.0f }, { 0.5f, 1.0f, 0.0f, 1.0f }, { 1.7981f, 1.0f, 0.0f, 1.0f }, { 1.4074f, 1.0f, 0.0f, 1.0f } }; // во сколько раз чаще повторять скан, шероховатость, металл, сила рисунка
	PackedVector4Array inf; for (const auto &q : INFO) inf.push_back(Vector4(q[0], q[1], q[2], q[3])); for (auto *m : { &solid, &white, &inner, &door }) (*m)->set_shader_parameter("info", inf);
	find_crisp(data); say(has_crisp() ? "чёткие материалы: есть" : "чёткие материалы: второй архив не найден");
	land.load(data, jobs); land.setup(this, shader("land"), shader("land_cut"), shader("water"), &jobs); { const bool want = crisp; crisp = !want; materials(want); }
	dyed = inner->duplicate(); dyed->set_shader_parameter("door", 1.f); looks.dyed = dyed; looks.solid = solid; looks.white = white; looks.inner = inner; looks.door = door; looks.glass = glass; looks.cloth = cloth; looks.pool = pool;
	{ const PackedByteArray raw = load_packed(data + S("/parts.bin")); if (!raw.is_empty()) { In in(raw); in.u32(); const uint32_t n = in.u32(); for (uint32_t i = 0; i < n && i < 3; i++) { Surf s; read_surf(in, s); looks.leaf[i].instantiate(); add_surface(looks.leaf[i], s, door); } } }
	{ Ref<FontFile> f[2]; TypedArray<Font> more; for (int i = 0; i < 2; i++) { f[i].instantiate(); f[i]->set_data(FileAccess::get_file_as_bytes(S(i ? "res://fonts/alegreya-latin-400-normal.woff2" : "res://fonts/alegreya-cyrillic-400-normal.woff2"))); f[i]->set_generate_mipmaps(true); } more.push_back(f[1]); f[0]->set_fallbacks(more); looks.font = f[0]; }
	towns.snow_at = [this](double x, double z) { float o[8]; land.cover(x, z, o); return o[5]; }; towns.open(data, this, &jobs, looks); { const Dictionary w = JSON::parse_string(FileAccess::get_file_as_string(data + S("/world.json"))); paint.load(w); }
	for (const auto &t : towns.list) for (const RectR &c : t->cuts) land.cuts.push_back({ c.x, c.z, c.hx, c.hz, c.r }); clim.load(data + S("/climate.bin")); flora.open(data, this, &jobs, &land, &paint, &clim, towns, [this](const char *n) { return shader(n); });
	{ Ref<ShaderMaterial> m; m.instantiate(); m->set_shader(shader("grass")); if (flora.leaf.is_valid()) { m->set_shader_parameter("tex_a", flora.leaf->get_shader_parameter("tex_a")); m->set_shader_parameter("tex_b", flora.leaf->get_shader_parameter("tex_b")); } grass.setup(this, &jobs, &land, &paint, &clim, m); }
	towns.on_town = [this](Town &t, bool on) { flora.town(t, on); grass.town(t, on); if (on) { paint.add(t.id, t.x, t.z, t.d); } else paint.remove(t.id); };
	paint.on_level = [this](int k, const Ref<Image> &im, const Ref<Image> &crop, double x0, double z0, float size) { static const char *T[3] = { "paint0", "paint1", "paint2" }, *R[3] = { "prect0", "prect1", "prect2" }; land.set_param(T[k], ImageTexture::create_from_image(im)); land.set_param(R[k], Vector3(float(x0), float(z0), 1.f / size)); if (k) land.set_param(k == 1 ? "crop1" : "crop2", ImageTexture::create_from_image(crop)); };

	env.instantiate(); env->set_tonemapper(Environment::TONE_MAPPER_AGX);
	env->set_sdfgi_enabled(gi); env->set_sdfgi_use_occlusion(true); env->set_sdfgi_read_sky_light(true); env->set_sdfgi_cascades(5); env->set_sdfgi_min_cell_size(0.25f); env->set_sdfgi_bounce_feedback(0.45f); env->set_sdfgi_energy(1.35f);
	env->set_ssao_enabled(true); env->set_ssao_radius(1.0f); env->set_ssao_intensity(1.0f); env->set_ssao_power(1.1f); env->set_glow_enabled(true); env->set_glow_intensity(0.35f); env->set_glow_bloom(0.02f); env->set_adjustment_enabled(true); env->set_adjustment_contrast(1.03f); env->set_adjustment_saturation(1.10f);
	env->set_fog_enabled(true); env->set_fog_sky_affect(0.f);
	auto *we = memnew(WorldEnvironment); we->set_environment(env); add_child(we);
	props.open(data + S("/props.bin"), &looks); beasts.open(data + S("/beasts.bin")); folk.open(data, [this](const char *n) { return shader(n); }); if (folk.ready()) near_looks(); heaven.setup(this, &jobs, shader("sky"), env, low); heaven.clock.start("Аренбург"); heaven.frozen = true; glow.setup(this, [this](const char *n) { return shader(n); });
}

void World::shady(bool on) { if (on != grass_dark) { grass_dark = on; grass.look(shader(on ? "grass_shade" : "grass")); } }
void World::materials(bool on) {
	if (on == crisp) return; crisp = on; if (looks.dyed.is_valid() && !has_crisp()) return; // без второго архива набор один
	const bool q = on && has_crisp(); const Variant sa = load_layers("res://tex/solid_a.pkt", q), sb = load_layers("res://tex/solid_b.pkt", q), ga = load_layers("res://tex/ground_a.pkt", q), gb = load_layers("res://tex/ground_b.pkt", q);
	for (auto *m : { &solid, &white, &inner, &door, &dyed, &cloth, &hand_out, &hand_in }) if (m->is_valid()) { (*m)->set_shader_parameter("tex_a", sa); (*m)->set_shader_parameter("tex_b", sb); } land.set_param("tex_a", ga); land.set_param("tex_b", gb);
}

void World::rebase(double x, double z) { ox = std::round(x / 1024) * 1024; oz = std::round(z / 1024) * 1024; RenderingServer::get_singleton()->global_shader_parameter_set("g_origin", Vector2(float(ox), float(oz))); }

/** Свет ближайшего места: пока далеко — общий, рядом — посчитанный заранее. */
void World::light(double x, double z, float dt) {
	Town *best = nullptr; double bd = 160; for (auto &t : towns.list) if (t->state == 2 && t->d && t->d->vis) { const double d = std::hypot(t->x - x, t->z - z) - t->r - (t->id == lit ? 25 : 0); if (d < bd) { bd = d; best = t.get(); } }
	RenderingServer *rs = RenderingServer::get_singleton(); const int want = best ? best->id : -1; if (want != lit) { lit_k = dt > 0 ? std::max(0.f, lit_k - dt * 2.5f) : 0; if (lit_k <= 0 && best) { lit = want; const Vis &v = *best->d->vis; rs->global_shader_parameter_set("g_vis", v.tsky); rs->global_shader_parameter_set("g_lamp", v.tlamp); rs->global_shader_parameter_set("g_vsize", Vector4(1.f / (v.nx * v.cell), 1.f / (v.ny * v.cell), 1.f / (v.nz * v.cell), v.cell)); if (dt <= 0) lit_k = 1; } else if (lit_k <= 0) lit = -1; } else if (best) lit_k = std::min(1.f, lit_k + (dt > 0 ? dt * 1.2f : 1.f));
	Vector4 b(0, 0, 0, 0); Town *t = lit >= 0 ? towns.by(lit) : nullptr; if (t) if (t->d && t->d->vis) { const Vis &v = *t->d->vis; b = Vector4(float(t->x - ox) + v.x0, v.y0, float(t->z - oz) + v.z0, lit_k); } rs->global_shader_parameter_set("g_vbox", b);
	const bool deep = t && t->d && !t->d->caves.empty(); const Vector3 c = deep ? t->d->lampc : Vector3(1, .5f, .185f); const float k = deep ? 1.f : heaven.night; rs->global_shader_parameter_set("g_lampc", Vector4(c.x * 1.7f * heaven.pre, c.y * 1.7f * heaven.pre, c.z * 1.7f * heaven.pre, k));
}
/** Под сводом ли глаза и сколько неба оттуда видно. */
void World::cave(double x, float y, double z, float dt) {
	covered = false; float d = 0, open = 1, hut = 0; if (const Town *t = towns.here) if (t->d && t->d->caves.empty() && t->id < 10000 && t->d->vis && std::hypot(x - t->x, z - t->z) < t->r + 8) hut = 1 - smooth(.12f, .36f, t->d->vis->sky_at(float(x - t->x), y, float(z - t->z))); if (const Town *t = towns.here) if (t->d) for (const Cave &c : t->d->caves) { const float lx = float(x - t->x), lz = float(z - t->z); const int o = c.at(lx, lz); if (o < 0 || !c.empty(o) || y > c.ceil(o)) continue; if (c.ce[o] != Cave::SKY) covered = true; if (covered || c.deep[o] > 12) { d = smooth(1.f, 7.f, c.deep[o] * .25f); if (t->d->vis) open = t->d->vis->sky_at(lx, y, lz); } }
	const float k = dt > 0 ? dt : 1.f, q = dt > 0 ? 2.5f : 1e9f; under = damp(under, d, q, k); dark = damp(dark, d * (1 - smooth(.03f, .42f, open)), q, k); heaven.dark = dark; shade = damp(shade, hut, q, k);
}

void World::update(const Vector3 &eye, double dt) {
	RenderingServer::get_singleton()->global_shader_parameter_set("g_eye", eye); jobs.pump(3.0); const double x = eye.x + ox, z = eye.z + oz; { float W[7], n = 0; clim.at(x, z, W); for (int k = 0; k < 5; k++) n += share[k] = smooth(.06f, .94f, W[k + 2]); for (float &q : share) q = n > 1e-4f ? q / n : .2f; realm = int(std::max_element(share, share + 5) - share); } { // дороги и мостовые — местного цвета
		static const Vector3 G[5][5] = { { { .34f, .255f, .165f }, { .215f, .195f, .17f }, { .33f, .30f, .255f }, { .30f, .285f, .25f }, { .40f, .375f, .32f } }, { { .3f, .245f, .175f }, { .19f, .195f, .205f }, { .3f, .305f, .31f }, { .27f, .27f, .268f }, { .37f, .366f, .355f } }, { { .235f, .175f, .105f }, { .2f, .135f, .078f }, { .36f, .26f, .155f }, { .215f, .235f, .165f }, { .33f, .345f, .27f } }, { { .44f, .31f, .185f }, { .29f, .165f, .10f }, { .36f, .225f, .145f }, { .50f, .385f, .25f }, { .44f, .325f, .205f } }, { { .36f, .30f, .215f }, { .255f, .225f, .185f }, { .37f, .33f, .27f }, { .44f, .38f, .28f }, { .37f, .33f, .265f } } };
		static float was[5] = { -1, 0, 0, 0, 0 }; float ch = 0; for (int k = 0; k < 5; k++) ch += std::fabs(share[k] - was[k]); if (ch > .02f) { PackedVector3Array g; for (int c = 0; c < 5; c++) { Vector3 v; for (int k = 0; k < 5; k++) v += G[k][c] * share[k]; g.push_back(v); } land.set_param("ground_col", g); std::copy(share, share + 5, was); }
	}
	cave(x, eye.y, z, float(dt)); heaven.update(dt, share, eye, eye.y); towns.update(x, eye.y - 1.6, z, ox, oz, float(dt)); light(x, z, float(dt)); paint.update(x, z, jobs); land.update(x, z, ox, oz); flora.set_night(heaven.clock.min >= 1210 || heaven.clock.min < 285); flora.update(x, eye.y, z, ox, oz, cam); grass.update(x, z, ox, oz); heaven.inside = damp(heaven.inside, towns.inside ? 1.f : shade, dt > 0 ? 2.5f : 1e9f, dt > 0 ? float(dt) : 1.f); if (cam) glow.update(float(dt), *this, cam);
}

} // namespace five
