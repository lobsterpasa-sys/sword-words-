#pragma once
#include "land.h"
#include <godot_cpp/classes/directional_light3d.hpp>
#include <godot_cpp/classes/world_environment.hpp>

// Мир: земля, столица, свет. Начало координат сцены переезжает вслед за игроком, чтобы вдали от центра карты ничего не дрожало.

namespace five {

class World : public Node3D {
	GDCLASS(World, Node3D)
protected:
	static void _bind_methods() {}

public:
	Jobs jobs;
	Land land;
	double ox = 0, oz = 0; // где в мире находится начало координат сцены
	float hour = 10.f;
	void setup(const String &data);
	bool load_city(int realm);
	void set_hour(float h);
	void update(const Vector3 &eye, double dt);
	Ref<Environment> env;
	DirectionalLight3D *sun = nullptr;
	double cx = 0, cz = 0; // столица

private:
	String data;
	struct Part { MeshInstance3D *m; int kind; };
	std::vector<Part> parts;
	Node3D *city = nullptr;
	Ref<ShaderMaterial> solid, glass, cloth, pool;
	Ref<Shader> shader(const char *name);
};

} // namespace five
