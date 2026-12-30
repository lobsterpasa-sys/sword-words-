#pragma once
#include "figure.h"
#include "looks.h"
#include "mind.h"
#include "nav.h"
#include "world.h"

// Жизнь места: где каждый житель сейчас, как он туда идёт, во что садится, что делает руками. Что и зачем делать — решает ум (src/soul).

namespace five {

enum GoalKind : uint8_t { TO_SPOT, TO_ROOM, TO_ROUND, TO_PLAY, TO_HAUL, TO_POINT, TO_NONE = 255 };
struct Goal { uint8_t k = TO_NONE, role = 0; int16_t i = -1, j = -1; bool operator==(const Goal &o) const { return k == o.k && i == o.i && (k != TO_HAUL || j == o.j); } bool operator!=(const Goal &o) const { return !(*this == o); } };
struct Stop { double t = 0; Goal to; bool due = false, basket = false; float len = -1; bool tried = false; std::shared_ptr<Route> rt; };

/** Вещь при человеке. how: 0 — в осях тела, 1 — в кулаке, 2 — висит из кулака, 3 — мах двумя руками, 4 — на плече, 5 — между руками. */
/** Что висит на поясе и за спиной («+hipsword» в облике): держится за тело, а не за руки. */
struct Worn { Held h[3]; int id[3] = { -2, -2, -2 }; void show(const Props &p, RID scenario, const Figure &f, const std::string &guise, bool vis, const Transform3D &B, float k, Held::Where in, bool shade); };
struct Gear { int id = -1, side = 1, how = 0; Transform3D x; Color dye{ 1, 1, 1, 0 }; };

struct Man {
	// ---------- кто это
	int i = 0; String name, full, title; std::string job, look; uint32_t key = 1; bool female = false, child = false, night = false, first = false, met = false, fixed = false, flow = false; int age = 30, rich = 1, home = -1, cot = -1; /* cot — место-постель, если дома нет */ float v = 1.3f, side = .7f, k = 0, wake = 340, bed = 1290, size = 1; double up = -1e9; Vector3 fp; float fyaw = 0; std::string fact;
	// ---------- план
	std::vector<Stop> stops; int si = 0; float lag = 0; Goal prev; Vector3 here; int here_n = -1; // here — откуда свернул с пути
	// ---------- где должен быть
	bool ok = false, walk = false, low = false, sits = false; int climb = 0; const char *with = ""; float bunk = .475f; /* sits — сидит, чем бы ни были заняты руки; with — чем работает; bunk — высота постели */ float tx = 0, ty = 0, tz = 0, tyaw = 0, sp = 0, left = 9, right = 9, end = 99, beg = 99, d = 1e9f, since = 0; const char *act = ""; int in = -1; Goal goal, was; bool on_way = false; struct Spot *spot = nullptr; std::string spot_k; int spot_ph = -1, spot_in = -1;
	// ---------- где он на самом деле
	bool vis = false; float x = 0, y = 0, z = 0, yaw = 0, speed = 0, dodge = 0, pass = 0, stuck = 0; std::shared_ptr<Route> path; float ps = 0; Vector2 pg; int room = -1; bool see = false;
	// ---------- разговор и чувства
	float talk = 0, mood = 0, anger = 0, fear = 0, clap = 0, bow = 0, joy = 0, wave = 0; String line; float line_t = 0, line_n = 1; std::string emo; float emo_t = 0;
	/** Просьба героя: стоять рядом, идти следом, вести. */
	struct Ask { bool on = false, go = false; Vector3 p; float yaw = 0, sp = 1.4f; std::vector<int> doors; } ask; // doors — наружные двери на его дороге
	Gear gear[2]; Held held[2], quilt; Worn worn; std::string tool, guise, props /* что висит на поясе */; bool gown = false; std::unique_ptr<Figure> f, dressing; float idle = 0, gone = 0, skip = 0; int seen = 0; uint8_t pose = 255, pick = 0; float pose_t = 0, flip = 0;
	Vector3 at() const { return Vector3(x, y, z); }
};
struct Spot { Vector3 p; float yaw = 0, u = 0; std::string act; bool low = false; int by = -1; Color dye{ .45f, .33f, .28f }; };
struct Slot { Vector3 p; float yaw = 0, u = 0; int kind = 0, n = -1, mate = -1, by = -1; std::string act, tool; const char *a = "", *w = ""; uint8_t fl = 0; }; // fl: 1 — низко, 32 — постель, 64 — постель, расстеленная на земле
struct Home { int room = -1, n = -1; String id; Vector3 at; float yaw = 0; std::vector<int> doors; std::map<std::string, std::vector<Spot>> spots; std::shared_ptr<Floors> floor; int asked = 0; };
struct Tour { bool play = false; int n = -1; std::shared_ptr<Route> r; };

/** Жители одного места. */
class Life : public std::enable_shared_from_this<Life> { // помощники держат место, пока считают: иначе оно исчезнет у них из-под рук
public:
	Town *t = nullptr; std::shared_ptr<TownData> keep; Nav nav; Paths paths; std::vector<std::string> kinds; std::vector<Slot> slots; std::vector<Home> rooms; std::vector<Tour> tours; std::vector<std::unique_ptr<Man>> men; std::vector<Man *> shown; std::vector<int> door_i; // дверь по номеру
	int day = INT32_MIN; bool ready = false, planned = false, first = true, jump = false; double T = 0; float len = 30, cold = 0; int cursor = 0;
	Vector3 eye, fwd; float cone = .3f; const Room *inside = nullptr; Jobs *jobs = nullptr;
	/** Прочесть места и сеть (в чужом потоке). */
	static std::shared_ptr<Life> read(const PackedByteArray &net, const PackedByteArray &body);
	void people(const Array &list); void plan(int day, const Array &list); void settle(int day);
	/** Кто где: расчёт на этот миг. R — дальше этого людей не видно. */
	void think(float R, bool skip); void move(float dt, float R, const Vector3 &me, float me_y, bool skip);
	/** Где человек живёт: комната или постель под открытым небом. */
	Goal base(const Man &p) const { Goal g; if (p.home >= 0) { g.k = TO_ROOM; g.i = int16_t(p.home); } else if (p.cot >= 0 && p.cot < int(slots.size())) { g.k = TO_SPOT; g.i = int16_t(p.cot); } return g; }
	std::vector<std::pair<int, std::unique_ptr<Held>>> rolls; // постели на земле: место и сама вещь
	Vector3 place(const Goal &g, const Man &p) const; int node(const Goal &g, const Man &p) const; std::shared_ptr<Route> compose(const Goal &a, const Goal &b, const Man &p) const;
	bool asleep(const Man &p, double T, bool plan = false) const; Home *home_of(const Room &r); void doors(float dt); std::function<void(Door &, bool)> on_door; int budget = 4; bool frozen = false;
	int next_day = INT32_MIN, asked = INT32_MIN; // какой день уже посчитан и какой заказан
private:
	bool locate(Man &p); bool indoor(Man &p, const Goal &g); void follow(Man &p, float dt, const Vector3 &me, bool skip); void warp(Man &p); void floor_of(Home &h); std::vector<std::vector<Stop>> next; std::vector<Vector2> next_wb; std::map<Door *, float> held; std::vector<int> shell; public:
	Room *room_at(float x, float y, float z) const;
	/** Где человек должен быть сейчас по распорядку: место, идёт ли он; false — неизвестно (тогда to — дверь дома, если дом есть). */
	bool due(Man &p, Vector3 &to, bool &moving, bool &door);
};

const char *role_name(uint8_t r); uint8_t role_id(const String &s);

} // namespace five
