#include "world.h"
#include <godot_cpp/classes/json.hpp>
#include <godot_cpp/classes/sky.hpp>
#include <godot_cpp/classes/physical_sky_material.hpp>
#include <godot_cpp/classes/camera_attributes_practical.hpp>

namespace five {

Ref<Shader> World::shader(const char *name) { return ResourceLoader::get_singleton()->load(S("res://shaders/") + S(name) + S(".gdshader")); }

void World::setup(const String &d) {
	data = d; jobs.start(std::max(1, int(std::thread::hardware_concurrency()) - 1));
	solid.instantiate(); solid->set_shader(shader("solid")); glass.instantiate(); glass->set_shader(shader("glass")); cloth.instantiate(); cloth->set_shader(shader("cloth")); pool.instantiate(); pool->set_shader(shader("pool"));
	static const float INFO[24][4] = { { 1.0f, 1.0f, 0.0f, 0.35f }, { 1.6f, 1.0f, 0.0f, 1.0f }, { 0.65f, 1.0f, 0.0f, 1.0f }, { 0.9f, 1.0f, 0.0f, 1.0f }, { 1.0f, 1.0f, 0.0f, 1.0f }, { 0.9f, 1.0f, 0.0f, 1.0f }, { 0.6538f, 1.0f, 0.0f, 1.0f }, { 1.0667f, 1.0f, 0.0f, 1.0f }, { 1.3636f, 1.0f, 0.0f, 1.0f }, { 0.95f, 1.0f, 0.0f, 1.0f }, { 1.6425f, 1.0f, 0.0f, 1.0f }, { 1.5f, 1.0f, 0.0f, 1.0f }, { 1.4f, 1.0f, 0.0f, 1.0f }, { 0.5455f, 1.0f, 0.85f, 1.0f }, { 0.55f, 1.0f, 0.0f, 1.0f }, { 1.2f, 1.0f, 0.0f, 1.0f }, { 1.2f, 1.0f, 0.0f, 1.0f }, { 0.6f, 1.0f, 0.0f, 0.75f }, { 1.0714f, 1.0f, 0.0f, 1.0f }, { 0.5f, 1.0f, 0.0f, 1.0f }, { 1.7f, 1.0f, 0.0f, 1.0f }, { 0.5f, 1.0f, 0.0f, 1.0f }, { 1.7981f, 1.0f, 0.0f, 1.0f }, { 1.4074f, 1.0f, 0.0f, 1.0f } }; // во сколько раз чаще повторять скан, шероховатость, металл, сила рисунка
	PackedVector4Array inf; for (const auto &q : INFO) inf.push_back(Vector4(q[0], q[1], q[2], q[3])); solid->set_shader_parameter("info", inf);
	const Variant sa = load_layers("res://tex/solid_a.tex"), sb = load_layers("res://tex/solid_b.tex"), ga = load_layers("res://tex/ground_a.tex"), gb = load_layers("res://tex/ground_b.tex");
	solid->set_shader_parameter("tex_a", sa); solid->set_shader_parameter("tex_b", sb); cloth->set_shader_parameter("tex_a", sa); cloth->set_shader_parameter("tex_b", sb);
	land.load(data, jobs); land.setup(this, shader("land"), shader("water"), &jobs); land.set_param("tex_a", ga); land.set_param("tex_b", gb);

	env.instantiate(); Ref<Sky> sky; sky.instantiate(); Ref<ShaderMaterial> sm; sm.instantiate(); sm->set_shader(shader("sky")); sky->set_material(sm); sky->set_radiance_size(Sky::RADIANCE_SIZE_256); sky->set_process_mode(Sky::PROCESS_MODE_REALTIME);
	env->set_background(Environment::BG_SKY); env->set_sky(sky); env->set_ambient_source(Environment::AMBIENT_SOURCE_SKY); env->set_tonemapper(Environment::TONE_MAPPER_AGX);
	env->set_sdfgi_enabled(true); env->set_sdfgi_use_occlusion(true); env->set_sdfgi_read_sky_light(true); env->set_sdfgi_cascades(5); env->set_sdfgi_min_cell_size(0.25f); env->set_sdfgi_bounce_feedback(0.45f); env->set_sdfgi_energy(1.35f);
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

bool World::load_city(int realm) {
	const String base = data + String("/city") + String::num_int64(realm); Dictionary info = JSON::parse_string(FileAccess::get_file_as_string(base + S(".json"))); if (info.is_empty()) return false;
	cx = info["ox"]; cz = info["oz"]; const PackedByteArray raw = load_packed(base + S(".bin")); if (raw.is_empty()) return false;
	city = memnew(Node3D); add_child(city); city->set_position(Vector3(float(cx - ox), 0, float(cz - oz)));
	In in(raw); in.u32(); const uint32_t n = in.u32(); Ref<ShaderMaterial> by[8] = { solid, solid, solid, solid, solid, glass, cloth, pool };
	for (uint32_t i = 0; i < n; i++) {
		Surf s; read_surf(in, s); if (s.kind == 2) continue; Ref<ArrayMesh> m; m.instantiate(); add_surface(m, s, by[s.kind]);
		auto *mi = memnew(MeshInstance3D); mi->set_mesh(m); mi->set_gi_mode(s.kind <= 3 ? GeometryInstance3D::GI_MODE_STATIC : GeometryInstance3D::GI_MODE_DISABLED);
		if (s.kind == 1 || s.kind == 4 || s.kind == 5 || s.kind == 7) mi->set_cast_shadows_setting(GeometryInstance3D::SHADOW_CASTING_SETTING_OFF);
		if (s.kind == 3) mi->set_visibility_range_end(190.f); if (s.kind == 4) mi->set_visibility_range_end(80.f); city->add_child(mi); parts.push_back({ mi, s.kind });
	}
	const PackedByteArray map = load_packed(base + S(".map")); const int N = int(std::lround(std::sqrt(map.size() / 4.0))); Ref<Image> im = Image::create_from_data(N, N, false, Image::FORMAT_RGBA8, map); im->generate_mipmaps();
	land.set_param("city_map", ImageTexture::create_from_image(im)); land.set_param("city_rect", Vector3(float(cx - 256 - ox), float(cz - 256 - oz), 1.f / 512.f));
	Array g = info["ground"]; PackedVector3Array gc; for (int i = 0; i < g.size(); i++) { Array c = g[i]; gc.push_back(Vector3(c[0], c[1], c[2])); } land.set_param("ground_col", gc);
	return true;
}

void World::update(const Vector3 &eye, double) {
	RenderingServer::get_singleton()->global_shader_parameter_set("g_eye", eye); jobs.pump(3.0); land.update(eye.x + ox, eye.z + oz, ox, oz);
}

} // namespace five
