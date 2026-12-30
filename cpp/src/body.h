#pragma once
#include "flora.h"
#include "land.h"

// Физика героя: вертикальный цилиндр среди повёрнутых ящиков, наклонных плит и стволов. Шаг дробится, поэтому сквозь стены пройти нельзя.

namespace five {

constexpr float BODY_R = .3f, BODY_STAND = 1.78f, BODY_CROUCH = 1.12f, BODY_STEP = .56f;
enum Ground { ON_GRASS, ON_DIRT, ON_STONE, ON_WOOD, ON_SAND, ON_SNOW, ON_SHALLOW, ON_WATER };

class Body {
public:
	Towns *towns = nullptr; const Land *land = nullptr; const Flora *flora = nullptr; const Paint *paint = nullptr;
	double x = 0, z = 0; float y = 0, vx = 0, vy = 0, vz = 0, h = BODY_STAND, deep = 0, speed = 0, water = 0; bool ground = true, swim = false, crouch = false, over = false, cave = false; int surface = ON_GRASS;
	std::vector<Vector4> folk; // люди вокруг: x, z, радиус, высота ног — сквозь них не пройти
	struct Ev { bool jumped = false; float landed = 0, splash = 0; };
	void place(double X, float Y, double Z) { x = X; y = Y; z = Z; vx = vy = vz = 0; ground = true; swim = false; top = -1e9f; gather(); }
	/** wx, wz — желаемая скорость. */
	Ev step(float dt, float wx, float wz, bool jump);
	bool room_to_stand() { return ceiling(x, z, y + BODY_CROUCH - .05f) > y + BODY_STAND; }
	/** Высота опоры не выше lim. */
	float support(double X, double Z, float lim, bool *solid = nullptr);
	/** Нет ли стены между двумя точками. */
	bool clear(double x0, float y0, double z0, double x1, float y1, double z1, const Solid *skip = nullptr);
	void gather(); // какие места рядом
	/** Высота воды над дном bed: море, река, пруд. Нет воды — меньше −1e8. */
	float level(double X, double Z, float bed);
private:
	std::vector<Town *> act; std::vector<Vector4> trunk; float top = -1e9f; float clock = 0;
	template <class F> void near(double X, double Z, float r, F fn) { for (Town *t : act) { if (t->state != 2 || !t->d) continue; /* место уже убрано, а список ещё старый */ const float lx = float(X - t->x), lz = float(Z - t->z); t->col.near(lx, lz, r, [&](Solid &s) { if (!s.off) fn(s, lx, lz); }); } }
	template <class F> void caves(double X, double Z, F fn) { for (Town *t : act) if (t->state == 2 && t->d) for (const Cave &c : t->d->caves) { const float lx = float(X - t->x), lz = float(Z - t->z); const int o = c.at(lx, lz); if (o >= 0 && c.kind[o]) fn(c, o, lx, lz); } }
	bool in_rock(double X, double Z, float lim); // упёрлись в породу
	float ceiling(double X, double Z, float y0); bool push();
	static float top_at(const Solid &s, float lx, float lz) { if (s.t != 1) return s.y1; const float v = clampf(s.q.lz(lx, lz), -s.q.hz, s.q.hz); return s.ya + (s.yb - s.ya) * (v + s.q.hz) / (2 * s.q.hz); }
	static float away(const Solid &s, float lx, float lz) { return s.t == 2 ? std::hypot(s.q.x - lx, s.q.z - lz) - s.q.hx : s.q.dist(lx, lz); }
};

} // namespace five
