#pragma once
#include "body.h"
#include "pack.h"

// Дороги жителей: сеть улиц и площадей, поиск пути, свободный коридор вдоль маршрута, ходьба по комнатам и лестницам.

namespace five {

/** Готовый маршрут: точки, ширина полосы, длина дуги; lo и hi — насколько можно отойти от линии влево и вправо. */
struct Route {
	struct At { float x = 0, y = 0, z = 0, w = 0; }; struct Step { float x = 0, y = 0, z = 0, yaw = 0, left = 9, right = 9; int climb = 0; };
	std::vector<At> p; std::vector<float> l, lo, hi; float len = 0, ds = 0;
	void add(float x, float y, float z, float w = 0);
	At at(float s) const;
	/** Лестница: отрезок почти отвесный. 1 — вверх по ходу, −1 — вниз, 0 — обычная дорога. */
	static bool steep(float d, float dy) { return std::fabs(dy) > 1.1f && d < std::fabs(dy) * .9f; } static float span(float d, float dy) { return steep(d, dy) ? d + std::fabs(dy) * 1.7f : d; }
	int climb(float s, size_t *seg = nullptr) const;
	float dir(float s) const { const At a = at(s - 1.1f), b = at(s + 1.1f); return std::atan2(b.x - a.x, b.z - a.z); }
	/** Точка на расстоянии s, сдвинутая вправо по ходу (встречные расходятся), и курс. way −1 — идти обратно. */
	Step walk(float s, float side, int way = 1) const;
private:
	float off(float q, float side, float *a = nullptr, float *b = nullptr) const;
};

class Nav {
public:
	std::vector<float> X, Y, Z, W; std::vector<uint8_t> leaf; std::vector<int> from, to, comp; std::vector<float> cost; int main = 0; // comp — номер связного куска сети, main — самый большой
	bool read(In &in);
	/** Узлы кратчайшей дороги и её длина (−1 — прохода нет). Можно звать из любого потока. */
	float path(int a, int b, std::vector<int> &out) const;
	float length(int a, int b) const { std::vector<int> o; return path(a, b, o); }
};

/** Преграды одного места: где стоять можно, где нет. Местные координаты. */
class Paths {
public:
	Town *t = nullptr; Body *body = nullptr;
	/** Свободна ли точка для человека, стоящего на высоте y. Двери и решётки не мешают. */
	bool open(float x, float y, float z, float r = .3f) const;
	bool clear(const Route::At &a, const Route::At &b, float r = .3f, float cut0 = 0, float cut1 = 0) const;
	float support(float x, float z, float lim) const { return body->support(t->x + x, t->z + z, lim); }
	/** Маршрут между узлами: углы на площадях срезаны, коридор посчитан. */
	std::shared_ptr<Route> route(const Nav &n, int a, int b, const Route::At *start, const Route::At *end) const;
	void corridor(Route &r) const;
private:
	std::shared_ptr<std::vector<Solid>> wood(const Route &R) const;
	static void slab(const std::vector<const Solid *> &C, float x, float y, float z, float dx, float dz, float pad, float need, std::vector<Vector2> &B);
};

/** Пол дома по клеткам, вместе с лестницами: строится в чужом потоке из копии преград. */
class Floors {
public:
	struct Cell { int16_t i, j; float y; int nb[8]; };
	std::vector<Cell> c; float s = .28f; RectR R;
	void build(const RectR &rect, std::vector<Solid> solids, const std::vector<Vector3> &seeds, float low, float high);
	/** Дорога по полу; nullptr — прохода нет. */
	std::shared_ptr<Route> path(const Vector3 &a, const Vector3 &b) const;
	bool ready = false;
private:
	int nx = 0, nz = 0; std::unordered_map<int, std::vector<int>> at; int find(float x, float z, float y, int R) const; int step(int k, int i, int j) const; bool sight(int a, int b) const;
	float wx(const Cell &q) const { return R.wx(-R.hx + (q.i + .5f) * s, -R.hz + (q.j + .5f) * s); } float wz(const Cell &q) const { return R.wz(-R.hx + (q.i + .5f) * s, -R.hz + (q.j + .5f) * s); }
};

} // namespace five
