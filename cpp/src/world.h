#pragma once
#include "flora.h"
#include "grass.h"
#include "land.h"
#include "paint.h"
#include "town.h"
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
	Towns towns;
	Paint paint;
	Climate clim;
	Flora flora;
	Grass grass;
	Camera3D *cam = nullptr;
	double ox = 0, oz = 0; // где в мире находится начало координат сцены
	float hour = 10.f;
	bool gi = false; // медленный честный свет от движка
	void setup(const String &data);
	/** Перенести начало координат сцены поближе к игроку. */
	void rebase(double x, double z);
	bool ready() { return land.ready() && towns.ready() && paint.ready() && flora.ready() && grass.ready(); }
	int realm = -1; // чья земля под ногами
	void set_hour(float h);
	void update(const Vector3 &eye, double dt);
	Ref<Environment> env;
	DirectionalLight3D *sun = nullptr;

private:
	String data;
	Looks looks;
	std::vector<PackedVector3Array> soils;
	Ref<ShaderMaterial> solid, inner, door, glass, cloth, pool;
	Ref<Shader> shader(const char *name);
};

} // namespace five
