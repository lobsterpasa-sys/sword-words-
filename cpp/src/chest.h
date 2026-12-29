#pragma once
#include "world.h"

// Открытый сундук: крышка поворачивается на петлях, видно нутро и вещи. Пока он закрыт, крышка — часть общей модели комнаты.

namespace five {

class Coffer {
public:
	World *w = nullptr; bool on = false; ~Coffer() { drop(); }
	void open(Town *t, int room, int n, const Array &items); void close() { to = 0; } void update(float dt); void drop();
private:
	struct Inside { Held h; int model = -1; Transform3D at; }; Town *t = nullptr; std::shared_ptr<TownData> keep; int room = -1, chest = -1; float k = 0, to = 0; double ox = 1e18, oz = 1e18; Node3D *home = nullptr; MeshInstance3D *body = nullptr; std::vector<MeshInstance3D *> lids; std::vector<std::unique_ptr<Inside>> things; std::vector<Chest> *here() const; Chest *box() const; void show(bool lid); void pose();
};

} // namespace five
