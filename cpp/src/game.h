#pragma once
#include "world.h"

// Игра: загрузка, кадр, снимки для проверки.

namespace five {

class Game : public Node3D {
	GDCLASS(Game, Node3D)
protected:
	static void _bind_methods() {}

public:
	void _ready() override;
	void _process(double dt) override;

private:
	World *world = nullptr;
	Camera3D *cam = nullptr;
	struct Shot { int at = 10000; String file; Vector3 pos; float yaw, pitch, fov, hour; int frames; };
	std::vector<Shot> shots;
	size_t cur = 0;
	int wait = 0;
	void aim(const Shot &s);
};

} // namespace five
