#pragma once
#include "beast.h"
#include "flora.h"
#include "folk.h"
#include "props.h"
#include "grass.h"
#include "glow.h"
#include "heaven.h"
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
	~World() { jobs.halt(); }
	Jobs jobs;
	Land land;
	Towns towns;
	Paint paint;
	Climate clim;
	Flora flora;
	Grass grass;
	Heaven heaven;
	Glow glow;
	Folk folk; Props props; Beasts beasts;
	void set_room(const Vector3 &c) { inner->set_shader_parameter("room_light", c); if (dyed.is_valid()) dyed->set_shader_parameter("room_light", c); if (hand_in.is_valid()) hand_in->set_shader_parameter("room_light", c); }
	float share[5] = { 1, 0, 0, 0, 0 }; // доли стран под ногами
	Camera3D *cam = nullptr;
	double ox = 0, oz = 0; // где в мире находится начало координат сцены
	bool low = false; // упрощённая картинка
	bool gi = false; // медленный честный свет от движка
	void setup(const String &data);
	/** Чёткие материалы стен и земли (второй архив): только на высоком качестве. */
	void shady(bool on); /* ложатся ли на траву тени домов и деревьев */ void materials(bool crisp); bool grass_dark = false, crisp = false, thin = false; /* thin — слабый телефон: материалы на ступень проще, памяти вчетверо меньше */
	/** Перенести начало координат сцены поближе к игроку. */
	void rebase(double x, double z);
	bool ready() { return land.ready() && towns.ready() && paint.ready() && flora.ready() && grass.ready(); }
	int realm = -1; // чья земля под ногами
	bool covered = false; float under = 0, dark = 0, shade = 0; // под сводом пещеры; насколько глубоко (0…1); насколько темно для глаз
	void set_hour(float h) { heaven.set_time(heaven.clock.day, h); }
	void update(const Vector3 &eye, double dt);
	Ref<Environment> env;

private:
	String data;
	Looks looks; friend class Coffer;
	std::vector<PackedVector3Array> soils;
	Ref<ShaderMaterial> solid, white, inner, dyed, door, glass, cloth, pool;
	Ref<Shader> shader(const char *name); public: Ref<Shader> close_shader(const char *name); /* то же для вещей в руках героя */ Ref<ShaderMaterial> hand_out, hand_in, hand_skin, hand_wear; void near_looks(); private:
	int lit = -1; float lit_k = 0; // чьим светом сейчас освещено
	void light(double x, double z, float dt);
	void cave(double x, float y, double z, float dt);
};

} // namespace five
