#pragma once
#include "jobs.h"
#include "land.h"
#include "pack.h"
#include <atomic>
#include <godot_cpp/classes/label3d.hpp>
#include <godot_cpp/variant/dictionary.hpp>

// Город, деревня, пещера: всё, что построил строитель мира. Подгружается кусками в чужих потоках, главный поток только показывает готовое.

namespace five {

/** Повёрнутый прямоугольник: +Z = (sin r, cos r), +X = (cos r, −sin r). */
struct RectR {
	float x = 0, z = 0, hx = 0, hz = 0, r = 0, c = 1, s = 0;
	RectR() {}
	RectR(float X, float Z, float HX, float HZ, float R) : x(X), z(Z), hx(HX), hz(HZ), r(R), c(std::cos(R)), s(std::sin(R)) {}
	float lx(float X, float Z) const { return (X - x) * c - (Z - z) * s; }
	float lz(float X, float Z) const { return (X - x) * s + (Z - z) * c; }
	float wx(float u, float v) const { return x + u * c + v * s; }
	float wz(float u, float v) const { return z - u * s + v * c; }
	float dist(float X, float Z) const { const float a = std::max(0.f, std::fabs(lx(X, Z)) - hx), b = std::max(0.f, std::fabs(lz(X, Z)) - hz); return std::sqrt(a * a + b * b); }
	bool contains(float X, float Z, float pad = 0) const { return std::fabs(lx(X, Z)) < hx + pad && std::fabs(lz(X, Z)) < hz + pad; }
	void bounds(float &x0, float &z0, float &x1, float &z1) const { const float a = std::fabs(hx * c) + std::fabs(hz * s), b = std::fabs(hx * s) + std::fabs(hz * c); x0 = x - a; x1 = x + a; z0 = z - b; z1 = z + b; }
};

/** Опора или преграда: t 0 — ящик, 1 — наклонная плита (ya…yb), 2 — столб радиуса q.hx. */
struct Solid { uint8_t t = 0, fl = 0; bool off = false; RectR q; float y0 = 0, y1 = 0, ya = 0, yb = 0; int owner = -1; };

/** Преграды в сетке 4 м. */
class Solids {
public:
	std::vector<Solid> list;
	int add(const Solid &s);
	void remove(int i);
	template <class F> void near(float x, float z, float r, F fn) {
		mark++; const int i0 = cell(x - r), i1 = cell(x + r), j0 = cell(z - r), j1 = cell(z + r);
		for (int j = j0; j <= j1; j++) for (int i = i0; i <= i1; i++) { auto it = grid.find(key(i, j)); if (it == grid.end()) continue; for (int k : it->second) if (seen[k] != mark) { seen[k] = mark; fn(list[k]); } }
	}
private:
	static int cell(float v) { return int(std::floor(v / 4.f)); }
	static int64_t key(int i, int j) { return (int64_t(i) << 32) ^ uint32_t(j); }
	std::unordered_map<int64_t, std::vector<int>> grid; std::vector<uint32_t> seen; std::vector<int> freed; uint32_t mark = 1;
};

struct Door { float x, y, z, yaw, w, h; Color c; int style = 0, sw = 1, id = 0, twin = 0; bool inner = false, hidden = false, locked = false; float cx, cz, a = 0, open = 0; String title, own; MeshInstance3D *m = nullptr; int solid = -1, room = -1; };
struct Act { String type, label, title; Vector3 p; float yaw = 0, R = 1.9f; Dictionary d; int room = -1; };
struct Lamp { Vector3 p; float r = 8, k = 1; Color c; uint8_t when = 0; bool fire = false; }; // when: 0 — всегда, 1 — ночью, 2 — днём (свет из окна), 3 — очаг
struct Fire { Vector3 p; float s = 0.3f, w = 1; bool always = false, off = false; uint8_t when = 0; };
struct Mark { Vector3 p; float yaw, h; String text; };
struct PlantAt { Vector3 p; String name; float s, yaw; int v; };
struct SoundAt { String kind; Vector3 p; float r, k; };
struct SmokeAt { Vector3 p; float rate, dark; };

/** Что нарисовать на земле: улица, прямоугольник или круг. */
struct Stroke { uint8_t kind = 0, ch = 1; float w = 2, soft = 1, v = 1; RectR r; std::vector<Vector2> p; float x0, z0, x1, z1; };

struct Part { Ref<ArrayMesh> mesh; int kind = 0, a = 0, b = 0; };
/** Комната или дом изнутри. */
/** Нутро сундука, шкафа, бочки: одно на все одинаковые. inner — изнанка крышек, spots — места для вещей. */
struct ChestKind { std::string kind; std::vector<Vector3> spots; Surf body; std::vector<Surf> inner; };
/** Сундук в комнате: где в её модели треугольники крышки и вокруг чего она поворачивается. */
struct Chest { int n = 0, in = -1; Transform3D at; uint32_t cut = 0; std::vector<int32_t> I; struct Lid { Vector3 h; bool side = false; float ang = 0; Surf s; }; std::vector<Lid> lids; bool inn = false; Ref<ArrayMesh> base; uint32_t base_n = 0; /* под открытым небом: кусок места, в котором он стоит */ };
struct Room { std::vector<Chest> chests; Ref<ArrayMesh> base; uint32_t base_n = 0; int id = 0; String key, title; RectR rect; float y0 = 0, y1 = 0, day = 1, lum = 1, far = 0; int state = 0, zn = 0, zm = 0; std::vector<uint8_t> zone; bool has(float X, float Z) const { if (zone.empty()) return true; const int i = int((rect.lx(X, Z) / rect.hx + 1) * .5f * zn), j = int((rect.lz(X, Z) / rect.hz + 1) * .5f * zm); return i >= 0 && j >= 0 && i < zn && j < zm && zone[size_t(j) * zn + i]; } bool shown = false; Node3D *node = nullptr; std::vector<int> solids; std::vector<Lamp> lamps; std::vector<Fire> flames; std::vector<Act> acts; std::vector<Door> doors; };
struct RoomData { std::vector<Chest> chests; uint32_t base_n = 0; std::vector<Part> parts; std::vector<Solid> solids; std::vector<Lamp> lamps; std::vector<Fire> flames; std::vector<Act> acts; std::vector<Door> doors; };
struct Spin { Vector3 p; float yaw = 0, a = 0, v = 0, wind = 0, speed = 0, arm = 0; int axis = 0; Node3D *n = nullptr; };

/** Решётка ворот: днём поднята, ночью опущена. hold — сколько секунд её ещё держит стража. */
struct Gate { String id; Vector3 p; float r = 0, w = 2.6f, h = 4.9f, a = 1, hold = 0; bool moving = false; int solid = -1; Node3D *n = nullptr; };

/** Карта пещеры: пол, потолок и стены по клеткам. Высоты — сантиметры от y. */
struct Cave {
	static constexpr int SKY = 32767, NONE = -32768;
	float x = 0, z = 0, cell = .25f, y = 0; int nx = 0, nz = 0; std::vector<uint8_t> kind, deep; std::vector<int16_t> fl, ce, top; std::vector<int8_t> dist; // kind: 1 — пусто, 2 — порода, +4 — земля прорезана
	int at(float X, float Z) const { const int i = int(std::floor((X - x) / cell)), j = int(std::floor((Z - z) / cell)); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; }
	/** Пол, сглаженный между клетками. */
	float floor(float X, float Z) const;
	/** Расстояние до стены; (gx, gz) — куда от неё отступать. */
	float wall(float X, float Z, float &gx, float &gz) const;
	bool empty(int o) const { return (kind[o] & 3) == 1; }
	bool cut(int o) const { return kind[o] & 4; }
	float ceil(int o) const { return ce[o] == SKY ? 1e9f : y + ce[o] * .01f; }
	float roof(int o) const { return top[o] == NONE ? -1e9f : y + top[o] * .01f; }
	enum Where { OUT, IN, WALL, OVER }; // мимо, внутри, в породе, сверху
	/** Где тело: ground — высота земли, lim — выше этого не шагнуть, stand — верх, на котором можно стоять. */
	Where where(int o, float ground, float lim, float &stand) const;
};

struct Vis;
struct TownData { std::vector<ChestKind> chests; std::vector<Chest> yard;
	std::vector<Cave> caves; Vector3 lampc{ 1, .5f, .185f }; // чем светят здешние фонари
	std::shared_ptr<Vis> vis;
	String name, kind; int realm = 0; double ox = 0, oz = 0; float y = 0, yaw = 0; PackedVector3Array ground;
	std::vector<Part> parts; std::vector<Solid> solids; std::vector<Door> doors; std::vector<Act> acts; std::vector<Lamp> lamps; std::vector<Fire> flames; std::vector<Room> rooms; std::vector<Mark> labels; std::vector<PlantAt> trees; std::vector<Stroke> paint; std::vector<SoundAt> sounds; std::vector<SmokeAt> smoke; std::vector<Spin> spins; std::vector<Gate> gates; std::vector<Lamp> windows;
	PackedByteArray map; // карта улиц столицы, 1024² по полметра
	std::unordered_map<int32_t, float> pools; // уровень воды в прудах, рвах и фонтанах, клетка полметра
	static int32_t pool_key(float x, float z) { return (int32_t(std::floor(x * 2)) << 16) ^ (int32_t(std::floor(z * 2)) & 0xffff); }
};

struct Town {
	int id = 0, kind = 0, realm = 0; String name, what; double x = 0, z = 0; float y = 0, r = 0, span = 0; std::vector<RectR> cuts; std::vector<Vector3> clear; /* где земля прорезана и где не расти деревьям, в мире */ // span — докуда тянется всё, что можно тронуть: у столиц это и хутора за стеной
	int state = 0; // 0 — далеко, 1 — грузится, 2 — стоит
	size_t step = 0; Node3D *node = nullptr; std::shared_ptr<TownData> d; Solids col;
	int file = -1;
};

struct Looks { Ref<ShaderMaterial> solid, white, inner, door, dyed, glass, cloth, pool, hand, hand_in; Ref<ArrayMesh> leaf[3]; Ref<Font> font; };

class Towns {
public:
	std::vector<std::unique_ptr<Town>> list; // всё, что есть на континенте
	std::function<float(double, double)> snow_at; bool cold = false; // лежит ли там снег круглый год: тогда он и на крышах
	std::function<void(Town &, bool)> on_town;	// место встало (true) или убрано
	std::function<void(Town &, Room &, bool)> on_room;
	std::function<void(Town &, Gate &)> on_gate; // решётка тронулась
	bool gates_open = true; float room_far = 42; // дальше этого убранство комнат выгружается (проверки держат всё)
	float reach = 1500.f, detail = 125.f, fine = 62.f;
	bool open(const String &dir, Node3D *parent, Jobs *jobs, const Looks &looks);
	void ranges(float detail, float fine, float reach); // докуда видно подробности: меняется и у того, что уже стоит
	/** ex, ez — где игрок в мире; ey — высота ног. */
	void update(double ex, double ey, double ez, double ox, double oz, float dt);
	bool ready() const { return busy == 0 && !more; }
	Town *at(double x, double z);
	Town *by(int id);
	/** Комната, в которой стоит игрок. */
	Room *inside = nullptr; Town *here = nullptr;
	void swing(Town &t, Door &d, bool open);
	/** Прочесть место; raw — ещё и сырые поверхности (для расчёта света). */
	void read_town(int id, TownData &d, std::vector<Surf> *raw = nullptr) const;

private:
	struct Piece { int file; uint32_t off, size; };
	std::unordered_map<uint64_t, Piece> index; std::vector<String> files; Node3D *parent = nullptr; Jobs *jobs = nullptr; Looks looks; int busy = 0; bool more = false; double ox = 1e18, oz = 1e18; float tick = 0;
	PackedByteArray fetch(int id, int sub) const;
	void read_room(int id, int sub, RoomData &d) const;
	void build_step(Town &t); void drop(Town &t); void rooms(Town &t, float x, float y, float z); void open_room(Town &t, int i); void close_room(Town &t, int i);
	void spread(MeshInstance3D *m, int kind) const; MeshInstance3D *piece(const Part &p, Node3D *to); void hang(Door &d, Node3D *to, Town &t, int room);
	std::vector<std::pair<Town *, std::pair<int, int>>> moving; // двери в движении: город, (комната или −1, номер)
	Door *door(Town &t, int room, int i) { return room < 0 ? &t.d->doors[i] : &t.d->rooms[room].doors[i]; }
	friend class World;
};

} // namespace five
