#pragma once
#include "hands.h"
#include "hud.h"
#include "player.h"
#include "sound.h"
#include "world.h"

// Дела руками: места заданий, дары леса, рыбалка, силки и ноша. Что можно сделать и что из этого вышло, решает ум (src/soul/guild.js, forage.js); здесь видно вещи, двигаются руки и идут секунды.

namespace five {

class Chores {
public:
	Chores() {} ~Chores() { clear(); } Chores(const Chores &) = delete; Chores &operator=(const Chores &) = delete;
	World *w = nullptr; Player *me = nullptr; Sound *snd = nullptr; Ui *ui = nullptr; Belt *belt = nullptr; Over *over = nullptr; std::function<void(const char *fn, const Variant &arg, std::function<void(const Variant &)> then)> call;
	/** Место, где есть дело. f: 1 — можно сделать, 2 — видно только вблизи, 4 — уже сделано. */
	struct Spot { String id, look, label, act; double x = 0, z = 0; float y = 0, yaw = 0, sec = 1; int f = 0, model = -1; bool snap = false, set = false; Held h; };
	/** На что смотрит герой: 8 — место дела, 9 — растение, 10 — вода для удочки, 11 — кот. */
	struct Hit { int kind = 0; String id, act, title, main; std::string what; int64_t crop = 0; double x = 0, z = 0; float y = 0, H = 0, sec = 1; };
	std::vector<std::unique_ptr<Spot>> spots; std::string load; // load — что в обеих руках: log, keg, bucket, cat
	/** Поручения ума: spots, track, goals, carry, plucked, regrow, fish, snare. */
	bool cmd(const String &k, const Array &a); bool find(const Vector3 &look, float narrow, float &best, Hit &o); void use(const Hit &h); void update(float dt, bool live); void away(); void clear();
	bool busy() const { return job.on; } bool engaged() const { return (job.on && job.act != String("look")) || !load.empty(); } float pace() const { return load.empty() ? 1.f : load == "keg" ? .78f : load == "log" ? .9f : load == "cat" ? .97f : .94f; } bool lay_down(); /* положить ношу */
	/** Руки заняты: рисует их сам. free — обычная вещь уже убрана из рук. */
	bool hands(float dt, const Transform3D &C, float W, float H, RID sc, bool in, bool free, Hands &arms, const Vector3 &sway); void drop_hands() { tool.hide(); held.hide(); lap.update(0, Vector3(), false); k = 0; pose.clear(); }
	/** Удочка в руке: как её наклонить и где кончик. */
	bool fishing() const { return rod.st > 0; } bool biting() const { return rod.st == 3; } String rod_now() const { return itos(rod.st); } void rod_pose(float &x, float &y, float &z, float &rx, float &ry) const; void rod_line(const Vector3 &tip, RID sc); void cast(); void pull(); void reel() { rod.st = 0; }
	/** Пропавший кот: сидит, пугается бегущих, идёт на угощение. */
	struct Stray { bool on = false; String id, name; int coat = -1; double x = 0, z = 0, nx = 0, nz = 0; float y = 0, ny = 0, nyaw = 0, yaw = 0, t = 0, mew = 4, dir = 0; int worn = -1, mood = 0; /* 0 сидит, 1 удирает, 2 идёт на угощение, 3 ест, 4 трётся рядом */ bool fresh = false; Beast b; } cat; Beast lap; /* кот на руках */ int lap_coat = 0; void prowl(float dt, bool live);
	struct { bool on = false; int kind = 0; String id, act; std::string what; int64_t crop = 0; double x = 0, z = 0, px = 0, pz = 0; float y = 0, H = 0, t = 0, sec = 1; } job; void start(const Hit &h); float still = -1; /* для снимков: дело замерло на этой доле */
private:
	double ox = 1e18, oz = 1e18, time = 0; float look_t = 0, k = 0; bool dirty = true; std::string pose; Held tool, held, bob; void refresh(); void beat(float a, float b); void cancel(); bool water(const Vector3 &f, double &X, float &Y, double &Z); bool wet(double X, double Z, float &Y);
	struct { int st = 0; double x = 0, z = 0, px = 0, pz = 0; float y = 0, t = 0, wait = 1e9f, sec = 1, dip = 0, nib = 0; bool got = false; } rod; /* 1 заброс, 2 ждём, 3 клюёт, 4 сматываем */ RID line, line_mesh; Ref<ShaderMaterial> line_mat; Vector3 tip; std::vector<Flora::Crop> near;
};

} // namespace five
