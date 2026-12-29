#pragma once
#include "town.h"
#include <atomic>

// Что лежит на земле: дороги, дворы, мостовые, пашня. Три карты вокруг игрока — 25 см, 1 м и 4 м на точку; рисуются в чужих потоках по мере движения.

namespace five {

struct Field { float x, z; RectR r; String type; uint8_t kind = 0; int seed = 1; };

class Paint {
public:
	static constexpr int N = 1024, L = 3;
	struct Road { std::vector<Vector2> p; float w; bool way; std::vector<float> s; };
	std::vector<Road> roads; std::vector<Field> fields;
	std::function<void(int level, const Ref<Image> &im, const Ref<Image> &crop, double x0, double z0, float size)> on_level;
	void load(const Dictionary &world);
	void add(int id, double ox, double oz, const std::shared_ptr<TownData> &d);
	void remove(int id);
	void update(double ex, double ez, Jobs &jobs);
	bool ready() const { for (const Level &l : lev) if (l.busy || l.dirty) return false; return true; }
	/** R — булыжник, G — утоптано, B — плиты, A — пашня; 0…1. Рядом с игроком — по самой подробной карте. */
	void sample(double x, double z, float o[4]) const { snap().sample(x, z, o); }
	/** Снимок карт для чужих потоков. */
	struct Snap { struct S { double x0, z0; std::shared_ptr<const std::vector<uint8_t>> a; } l[L]; void sample(double x, double z, float o[4]) const; };
	Snap snap() const { Snap s; for (int k = 0; k < L; k++) s.l[k] = { lev[k].x0, lev[k].z0, lev[k].a }; return s; }
	/** Расстояние до края ближайшей дороги (отрицательное — на дороге). */
	float road_edge(double x, double z, float far = 60) const;
	const Field *field_at(double x, double z) const;
	/** Поля, задевающие прямоугольник. */
	std::vector<const Field *> fields_in(double x0, double z0, double x1, double z1) const;
private:
	struct Level { bool busy = false, dirty = true; double cx = 1e18, cz = 1e18, x0 = 0, z0 = 0; std::shared_ptr<const std::vector<uint8_t>> a; } lev[L];
	struct Area { int id; double ox, oz; std::shared_ptr<TownData> d; };
	std::vector<Area> areas; std::unordered_map<int64_t, std::vector<std::pair<int, int>>> segs; std::unordered_map<int64_t, std::vector<int>> fgrid;
	static int64_t key(int i, int j) { return (int64_t(i) << 32) ^ uint32_t(j); }
	void draw(int k, double x0, double z0, const std::vector<Area> &areas, std::vector<uint8_t> &a) const;
	/** Цвет посевов: чем засеяно поле, видно издалека. */
	void sow(int k, double x0, double z0, std::vector<uint8_t> &a) const;
};

} // namespace five
