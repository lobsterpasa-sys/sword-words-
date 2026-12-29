#pragma once
#include "jobs.h"
#include "pack.h"

// Рельеф континента: высоты и покров из файлов, плитки вокруг игрока с плавным переходом подробности.

namespace five {

class Land {
public:
	static constexpr int R = 20, SIDE = R * 2, TILE = 512; // плиток на сторону, размер плитки, м
	static constexpr int N = 32, V1 = N + 1, LEVELS = 8;	// клеток в сетке, уровни 64 м … 8192 м
	bool load(const String &dir, Jobs &jobs);
	/** Высота узла двухметровой сетки. */
	float node(int i, int j) const;
	/** Высота земли в любой точке: те же треугольники, что и на экране. */
	float ground(double x, double z) const;
	float height(double x, double z) const;
	Vector3 normal(double x, double z, float e = 1.f) const;
	/** Покров: r, g, b (линейные), камень, земля, снег, лес, пустыня. */
	void cover(double x, double z, float o[8]) const;

	void setup(Node3D *parent, const Ref<Shader> &land, const Ref<Shader> &holed, const Ref<Shader> &water, Jobs *jobs);
	void set_view(float view, float k);
	/** Подобрать плитки вокруг глаз (мировые координаты), начало координат сцены — в (ox, oz). */
	void update(double ex, double ez, double ox, double oz);
	void set_param(const char *name, const Variant &v);
	bool ready() const { return pending == 0 && want_left == 0; }
	/** Где земля прорезана: вход в пещеру, колодец света. */
	struct Cut { double x, z; float hx, hz, r; };
	std::vector<Cut> cuts;
	float view = 6000.f;

private:
	struct High { int st = 0, n = 0; std::vector<int16_t> h; };
	struct Cover { int st = 0, n = 0; std::vector<uint8_t> c; };
	std::unique_ptr<High> high[SIDE * SIDE];
	std::unique_ptr<Cover> cov[SIDE * SIDE];
	const High *tile(int i, int j) const { i += R; j += R; return i < 0 || j < 0 || i >= SIDE || j >= SIDE ? nullptr : high[j * SIDE + i].get(); }

	struct Tile { int l; double x, z; MeshInstance3D *land = nullptr, *water = nullptr; bool ready = false, wanted = false, shown = false; float lo = 0, hi = 0; };
	struct Built { PackedVector3Array v, n, wv; PackedColorArray c; PackedByteArray m; PackedVector2Array u, wu; PackedInt32Array i, wi; float lo, hi; };
	std::unordered_map<uint64_t, std::unique_ptr<Tile>> tiles;
	void build(int l, double x, double z, Built &b) const;
	Node3D *parent = nullptr;
	Jobs *jobs = nullptr;
	Ref<ShaderMaterial> mats[LEVELS], wmats[LEVELS], hmats[2]; // hmats — земля с проёмами, только у мелких плиток
	float K = 2.f;
	int pending = 0, want_left = 0;
	double ox = 0, oz = 0;
};

} // namespace five
