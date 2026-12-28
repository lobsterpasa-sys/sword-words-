#include "world.h"
#include <godot_cpp/classes/font_file.hpp>
#include <godot_cpp/classes/font_variation.hpp>
#include <godot_cpp/classes/json.hpp>
#include <godot_cpp/classes/sky.hpp>
#include <godot_cpp/classes/physical_sky_material.hpp>
#include <godot_cpp/classes/camera_attributes_practical.hpp>

namespace five {

Ref<Shader> World::shader(const char *name) { return ResourceLoader::get_singleton()->load(S("res://shaders/") + S(name) + S(".gdshader")); }

void World::setup(const String &d) {
	data = d; jobs.start(std::max(1, int(std::thread::hardware_concurrency()) - 1));
	for (auto *m : { &solid, &inner, &door }) { m->instantiate(); (*m)->set_shader(shader("solid")); } inner->set_shader_parameter("room", 1.f); door->set_shader_parameter("door", 1.f); glass.instantiate(); glass->set_shader(shader("glass")); cloth.instantiate(); cloth->set_shader(shader("cloth")); pool.instantiate(); pool->set_shader(shader("pool"));
	static const float INFO[24][4] = { { 1.0f, 1.0f, 0.0f, 0.35f }, { 1.6f, 1.0f, 0.0f, 1.0f }, { 0.65f, 1.0f, 0.0f, 1.0f }, { 0.9f, 1.0f, 0.0f, 1.0f }, { 1.0f, 1.0f, 0.0f, 1.0f }, { 0.9f, 1.0f, 0.0f, 1.0f }, { 0.6538f, 1.0f, 0.0f, 1.0f }, { 1.0667f, 1.0f, 0.0f, 1.0f }, { 1.3636f, 1.0f, 0.0f, 1.0f }, { 0.95f, 1.0f, 0.0f, 1.0f }, { 1.6425f, 1.0f, 0.0f, 1.0f }, { 1.5f, 1.0f, 0.0f, 1.0f }, { 1.4f, 1.0f, 0.0f, 1.0f }, { 0.5455f, 1.0f, 0.85f, 1.0f }, { 0.55f, 1.0f, 0.0f, 1.0f }, { 1.2f, 1.0f, 0.0f, 1.0f }, { 1.2f, 1.0f, 0.0f, 1.0f }, { 0.6f, 1.0f, 0.0f, 0.75f }, { 1.0714f, 1.0f, 0.0f, 1.0f }, { 0.5f, 1.0f, 0.0f, 1.0f }, { 1.7f, 1.0f, 0.0f, 1.0f }, { 0.5f, 1.0f, 0.0f, 1.0f }, { 1.7981f, 1.0f, 0.0f, 1.0f }, { 1.4074f, 1.0f, 0.0f, 1.0f } }; // во сколько раз чаще повторять скан, шероховатость, металл, сила рисунка
	PackedVector4Array inf; for (const auto &q : INFO) inf.push_back(Vector4(q[0], q[1], q[2], q[3])); for (auto *m : { &solid, &inner, &door }) (*m)->set_shader_parameter("info", inf);
	const Variant sa = load_layers("res://tex/solid_a.tex"), sb = load_layers("res://tex/solid_b.tex"), ga = load_layers("res://tex/ground_a.tex"), gb = load_layers("res://tex/ground_b.tex");
	for (auto *m : { &solid, &inner, &door }) { (*m)->set_shader_parameter("tex_a", sa); (*m)->set_shader_parameter("tex_b", sb); } cloth->set_shader_parameter("tex_a", sa); cloth->set_shader_parameter("tex_b", sb);
	land.load(data, jobs); land.setup(this, shader("land"), shader("water"), &jobs); land.set_param("tex_a", ga); land.set_param("tex_b", gb);
	looks.solid = solid; looks.inner = inner; looks.door = door; looks.glass = glass; looks.cloth = cloth; looks.pool = pool;
	{ const PackedByteArray raw = load_packed(data + S("/parts.bin")); if (!raw.is_empty()) { In in(raw); in.u32(); const uint32_t n = in.u32(); for (uint32_t i = 0; i < n && i < 3; i++) { Surf s; read_surf(in, s); looks.leaf[i].instantiate(); add_surface(looks.leaf[i], s, door); } } }
	{ Ref<FontFile> f[2]; TypedArray<Font> more; for (int i = 0; i < 2; i++) { f[i].instantiate(); f[i]->set_data(FileAccess::get_file_as_bytes(S(i ? "res://fonts/alegreya-latin-400-normal.woff2" : "res://fonts/alegreya-cyrillic-400-normal.woff2"))); f[i]->set_generate_mipmaps(true); } more.push_back(f[1]); f[0]->set_fallbacks(more); looks.font = f[0]; }
	towns.open(data, this, &jobs, looks); { const Dictionary w = JSON::parse_string(FileAccess::get_file_as_string(data + S("/world.json"))); paint.load(w); }
	clim.load(data + S("/climate.bin")); flora.open(data, this, &jobs, &land, &paint, &clim, towns, [this](const char *n) { return shader(n); });
	{ Ref<ShaderMaterial> m; m.instantiate(); m->set_shader(shader("grass")); if (flora.leaf.is_valid()) { m->set_shader_parameter("tex_a", flora.leaf->get_shader_parameter("tex_a")); m->set_shader_parameter("tex_b", flora.leaf->get_shader_parameter("tex_b")); } grass.setup(this, &jobs, &land, &paint, &clim, m); }
	towns.on_town = [this](Town &t, bool on) { flora.town(t, on); grass.town(t, on); if (on) { paint.add(t.id, t.x, t.z, t.d); if (t.id >= 10000 && !t.d->ground.is_empty()) land.set_param("ground_col", t.d->ground); } else paint.remove(t.id); };
	paint.on_level = [this](int k, const Ref<Image> &im, double x0, double z0, float size) { static const char *T[3] = { "paint0", "paint1", "paint2" }, *R[3] = { "prect0", "prect1", "prect2" }; land.set_param(T[k], ImageTexture::create_from_image(im)); land.set_param(R[k], Vector3(float(x0), float(z0), 1.f / size)); };

	env.instantiate(); Ref<Sky> sky; sky.instantiate(); Ref<ShaderMaterial> sm; sm.instantiate(); sm->set_shader(shader("sky")); sky->set_material(sm); sky->set_radiance_size(Sky::RADIANCE_SIZE_256); sky->set_process_mode(Sky::PROCESS_MODE_REALTIME);
	env->set_background(Environment::BG_SKY); env->set_sky(sky); env->set_ambient_source(Environment::AMBIENT_SOURCE_SKY); env->set_tonemapper(Environment::TONE_MAPPER_AGX);
	env->set_sdfgi_enabled(gi); env->set_sdfgi_use_occlusion(true); env->set_sdfgi_read_sky_light(true); env->set_sdfgi_cascades(5); env->set_sdfgi_min_cell_size(0.25f); env->set_sdfgi_bounce_feedback(0.45f); env->set_sdfgi_energy(1.35f);
	env->set_ssao_enabled(true); env->set_ssao_radius(1.2f); env->set_ssao_intensity(2.2f); env->set_glow_enabled(true); env->set_glow_intensity(0.35f); env->set_glow_bloom(0.02f);
	env->set_fog_enabled(true); env->set_fog_density(0.00012f); env->set_fog_aerial_perspective(0.85f); env->set_fog_sky_affect(0.f); env->set_fog_sun_scatter(0.12f);
	auto *we = memnew(WorldEnvironment); we->set_environment(env); add_child(we);
	sun = memnew(DirectionalLight3D); sun->set_shadow(true); sun->set_param(Light3D::PARAM_SHADOW_MAX_DISTANCE, 420.f); sun->set_shadow_mode(DirectionalLight3D::SHADOW_PARALLEL_4_SPLITS); sun->set_blend_splits(true); sun->set_param(Light3D::PARAM_SIZE, 0.53f); sun->set_param(Light3D::PARAM_SHADOW_SPLIT_1_OFFSET, 0.045f); sun->set_param(Light3D::PARAM_SHADOW_SPLIT_2_OFFSET, 0.13f); sun->set_param(Light3D::PARAM_SHADOW_SPLIT_3_OFFSET, 0.38f); add_child(sun);
	set_hour(hour);
}

void World::set_hour(float h) {
	hour = h; const float a = (h - 12.f) / 24.f * TAU_F, lat = 0.8f, dec = 0.32f; // широта и летнее склонение
	const Vector3 d = Vector3(-std::cos(dec) * std::sin(a), std::sin(lat) * std::sin(dec) + std::cos(lat) * std::cos(dec) * std::cos(a), std::cos(lat) * std::sin(dec) * -1.f + std::sin(lat) * std::cos(dec) * std::cos(a)).normalized();
	sun->look_at_from_position(d * 100.f, Vector3(), Vector3(0, 1, 0)); const float k = smooth(-0.05f, 0.25f, d.y);
	sun->set_color(Color(1.f, lerpf(0.55f, 0.95f, k), lerpf(0.28f, 0.87f, k))); sun->set_param(Light3D::PARAM_ENERGY, 2.5f * smooth(-0.03f, 0.12f, d.y));
}

void World::rebase(double x, double z) { ox = std::round(x / 1024) * 1024; oz = std::round(z / 1024) * 1024; RenderingServer::get_singleton()->global_shader_parameter_set("g_origin", Vector2(float(ox), float(oz))); }

void World::update(const Vector3 &eye, double dt) {
	RenderingServer::get_singleton()->global_shader_parameter_set("g_eye", eye); jobs.pump(3.0); const double x = eye.x + ox, z = eye.z + oz; towns.update(x, eye.y - 1.6, z, ox, oz, float(dt)); paint.update(x, z, jobs); land.update(x, z, ox, oz); flora.update(x, eye.y, z, ox, oz, cam); grass.update(x, z, ox, oz);
}

} // namespace five
