#pragma once
#include "town.h"
#include <godot_cpp/classes/multi_mesh.hpp>
#include <godot_cpp/classes/multi_mesh_instance3d.hpp>
#include <godot_cpp/classes/omni_light3d.hpp>

// Живой свет и воздух: ближайшие фонари, свечи и очаги, факел героя, пламя, дым из труб, дождь и снег.

namespace five {
class World;

class Glow {
public:
	float torch = 0; bool torch_on = false; int slots = 10, shadows = 2; // сколько огней светят по-настоящему и у скольких есть тени
	void setup(Node3D *parent, const std::function<Ref<Shader>(const char *)> &shader);
	String tally() const; void set_slots(int n, int s);
	void update(float dt, World &w, Camera3D *cam);
	std::vector<std::pair<uint64_t, Lamp>> extra; // огни, которые несут люди: номер и место в сцене
	Vector3 torch_at; bool torch_seen = false; /* где пламя факела, если он виден в руке */ void spot(const Vector3 &p, float s);
	float room_day = 0, room_y = 0; Vector3 room_light{ .3f, .27f, .23f };
private:
	struct Slot { OmniLight3D *n = nullptr; uint64_t id = 0; Vector3 p; Color c; float r = 8, e = 0, k = 0, want = 0, seed = 0; bool fire = false; }; std::vector<Slot> pool; Node3D *parent = nullptr; OmniLight3D *hand = nullptr; float tick = 0, t = 0;
	MultiMeshInstance3D *fire = nullptr, *brand = nullptr, *smoke = nullptr, *rain = nullptr, *snow = nullptr; Ref<MultiMesh> fmm, smm, bmm; Ref<ShaderMaterial> rmat, snmat; int shown_fire = 0; double smoke_x = 1e18, smoke_z = 1e18; size_t smoke_n = 0; double lox = 1e18, loz = 1e18;
	void flames(World &w); void chimneys(World &w);
};

} // namespace five
