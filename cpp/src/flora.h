#pragma once
#include "paint.h"
#include "vis.h"
#include <godot_cpp/classes/multi_mesh.hpp>
#include <godot_cpp/classes/multi_mesh_instance3d.hpp>
#include <unordered_set>

// Деревья и кусты континента: растут сами по климату и лесистости, вокруг игрока — подробные, дальше — всё проще, у горизонта — снимки с восьми сторон.

namespace five {

/** Климат на грубой сетке: тепло, влага, доли пяти стран. */
struct Climate {
	int n = 0; float st = 72; std::vector<uint8_t> a;
	bool load(const String &path);
	void at(double x, double z, float o[7]) const;
};

struct Plant { float x, y, z, s, cy, sy; uint16_t m; uint8_t rnd, kind; };

class Flora {
public:
	static constexpr int T = 128, F = 512, U = 32; // куски: деревья, дальний лес, мелочь под ногами
	struct Model { std::string name; float H, R, tr, w, h, vis; int imp; bool decid; Ref<ArrayMesh> mesh[3]; int tri[3] = { 0, 0, 0 }; };
	std::vector<Model> models;
	float r0 = 20, r1 = 56, r2 = 150, rs = 110, far1 = 700, far2 = 2700, low = 75, dens = 1.f; // дальности подробностей, теней, снимков
	bool open(const String &dir, Node3D *parent, Jobs *jobs, const Land *land, const Paint *paint, const Climate *clim, const Towns &towns, const std::function<Ref<Shader>(const char *)> &shader);
	void town(Town &t, bool on);
	void update(double ex, double ey, double ez, double ox, double oz, const Camera3D *cam);
	bool ready() const { return pending == 0 && !want; }
	void set_view(float k); // во сколько раз дальше или ближе видны подробности и лес
	/** Стволы рядом (для столкновений): x, z, радиус, высота верха. */
	void trunks(double x, double z, float r, std::vector<Vector4> &o) const;
	/** Кроны в месте и вокруг него (для расчёта света). */
	std::vector<Crown> crowns(const Town &t) const;
	int find(const std::string &name) const { auto i = ids.find(name); return i == ids.end() ? -1 : i->second; }
	/** Что можно сорвать: вещь, место, высота; номер места не меняется от прихода к приходу. */
	struct Crop { const char *what; double x, z; float y, H; int64_t id; }; void crops(double x, double z, float r, std::vector<Crop> &o) const; void pluck(int64_t id, bool on); void plucked(std::unordered_set<int64_t> all); /* сорвано или отросло */ void set_night(bool on) { if (on != night) { night = on; dirty = true; } }
	int drawn = 0; String tally() const; /* треугольники листвы и её теней */ Ref<ShaderMaterial> leaf, bark;

private:
	struct Chunk { double x0, z0; float size; int id = 0; bool far = false, small = false, live = false; std::vector<Plant> a; MultiMeshInstance3D *imp = nullptr; float lo = 0, hi = 0; };
	struct Lot { MultiMeshInstance3D *node = nullptr; Ref<MultiMesh> mm; int cap = 0; std::vector<float> a; Vector4 band; Vector3 lo, hi; };
	static constexpr int SC = 64, SN = 8; // тени деревьев разложены по клеткам: ближняя часть карты теней не рисует дальний лес
	std::unordered_map<uint64_t, std::shared_ptr<Chunk>> chunks; std::unordered_map<int, std::shared_ptr<Chunk>> planted; std::unordered_map<std::string, int> ids;
	std::vector<Lot> lots, shade; // модель × подробность; у теней ещё × клетка
	struct Bare { float x, z, r; }; std::vector<Bare> bare;
	Node3D *parent = nullptr; Jobs *jobs = nullptr; const Land *land = nullptr; const Paint *paint = nullptr; const Climate *clim = nullptr;
	Ref<ShaderMaterial> impm; Ref<ArrayMesh> quad;
	float vk = 1; int pending = 0; bool want = true; double lx = 1e18, lz = 1e18, sx = 1e18, sz = 1e18, lox = 1e18, loz = 1e18; Vector3 lf; bool dirty = true;
	std::vector<uint8_t> crop; std::unordered_set<int64_t> gone; int moon = -1; bool night = false; void cull(Chunk &c); /* сорванное не рисуется */
	void grow(Chunk &c, float step, float mul) const;
	void under(Chunk &c) const; // папоротник, грибы, пни, валежник, грядки
	void orchards(Chunk &c) const;
	void clean(double x, double z, float r, std::vector<Bare> &o) const;
	void place(const Town &t, Chunk &c) const;
	void impostors(Chunk &c, PackedFloat32Array &b) const;
	void show(Chunk &c, const PackedFloat32Array &b);
	void fill(Lot &l, const Ref<ArrayMesh> &mesh, bool shadow, const Vector4 &band);
	float size_k(const Plant &p) const { return clampf(models[p.m].H * p.s / models[p.m].vis, .13f, 1.8f); }
	void put(Chunk &c, float x, float z, float y, float s, float a, int m, float r, int kind) const;
};

} // namespace five
