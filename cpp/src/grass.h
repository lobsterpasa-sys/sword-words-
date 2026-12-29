#pragma once
#include "flora.h"

// Трава, цветы, камыш и хлеба: кусты из скрещённых карточек. Вокруг игрока густо, дальше реже и крупнее; за краем остаётся рисунок земли.

namespace five {

class Grass {
public:
	int64_t tally() const { int64_t n = 0; for (auto &e : cells) if (e.second->node && e.second->shown > 0) n += e.second->shown * 12; return n; }
	static constexpr int C = 12; // клетка, м
	float reach = 110, near = 9, dens = 9.f;
	void setup(Node3D *parent, Jobs *jobs, const Land *land, const Paint *paint, const Climate *clim, const Ref<ShaderMaterial> &mat); void look(const Ref<Shader> &s) { if (mat.is_valid()) mat->set_shader(s); }
	void town(const Town &t, bool on);
	void update(double ex, double ez, double ox, double oz);
	bool ready() const { return pending == 0 && !want; }
	void set_view(float r, float k); // до какой дали растёт и насколько густо
	/** Застроено ли место (полы, стены, лестницы) — там ничего не растёт. */
	struct Mask { double x0 = 0, z0 = 0; int n = 0; std::vector<uint8_t> a; bool at(double x, double z) const { const int i = int(std::floor((x - x0) * 2)), j = int(std::floor((z - z0) * 2)); return i >= 0 && j >= 0 && i < n && j < n && a[size_t(j) * n + i]; } };
	std::vector<std::shared_ptr<const Mask>> masks_at(double x0, double z0, double x1, double z1) const;

private:
	struct Cell { double x0, z0; bool lite = false, stale = false, live = false; int n = 0, shown = -1; MultiMeshInstance3D *node = nullptr; float lo = 0, hi = 0; int job = 0; };
	struct Made { std::vector<float> b; int n = 0; float lo = 1e9f, hi = -1e9f; };
	std::unordered_map<int64_t, std::shared_ptr<Cell>> cells; std::unordered_map<int, std::shared_ptr<const Mask>> masks; Node3D *parent = nullptr; Jobs *jobs = nullptr; const Land *land = nullptr; const Paint *paint = nullptr; const Climate *clim = nullptr; Ref<ShaderMaterial> mat; Ref<ArrayMesh> star; int pending = 0, serial = 0; bool want = true; double lox = 1e18, loz = 1e18;
	static int64_t key(int i, int j) { return (int64_t(i) << 32) ^ uint32_t(j); }
	void grow(double x0, double z0, bool lite, const Paint::Snap &map, const std::vector<std::shared_ptr<const Mask>> &no, Made &o) const;
	float part(float d) const { return std::min(1.f, std::pow(near / std::max(d, 1e-3f), 1.25f)); }
};

} // namespace five
