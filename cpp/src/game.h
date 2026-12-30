#pragma once
#include "figure.h"
#include "looks.h"
#include "people.h"
#include "player.h"
#include "soul.h"
#include "touch.h"
#include "world.h"
#include <godot_cpp/classes/input_event.hpp>
#include <godot_cpp/classes/world3d.hpp>

// Игра: загрузка, кадр, управление, двери и предметы, сохранение, снимки для проверки.

namespace five {

class Game : public Node3D {
	GDCLASS(Game, Node3D)
protected:
	static void _bind_methods() {}

public:
	void _ready() override;
	void _exit_tree() override { zoo.clear(); hung.clear(); cast.clear(); soul.clear(); people.clear(); } void _process(double dt) override;
	void _input(const Ref<InputEvent> &e) override; void _unhandled_input(const Ref<InputEvent> &e) override;
	void _notification(int what);

private:
	World *world = nullptr; Camera3D *cam = nullptr; Ui *ui = nullptr; Touch *pad = nullptr; bool touch = false; Sound snd; Player me; People people; Soul soul; Prefs prefs; PackedStringArray args; String data = "res://data", cap;
	// ---------- ход игры
	enum Phase { BOOT, SETUP, LOADING, TITLE, PLAY, SHOTS } phase = BOOT; int ticks = 0; struct Goal { double x = 0, z = 0; float y = -1e9f, yaw = 0, pitch = 0; int town = -1; bool title = false, exact = false; } goal; float busy_t = 0, save_t = 0, shown_k = 0, hold = 0, quiet = 0; bool set = false, queued = false; int64_t pipes = -1, pipes_at = -1, flag = -1; uint64_t tick0 = 0; int left0 = -1; float stuck = 0; /* сколько секунд загрузка стоит на месте */ static constexpr float HOLD = 25; bool settled(float dt); double title_t = 0; int place_was = -1; bool started = false;
	void go(const Goal &g, const String &what); void arrive(); bool spawn_near(Town &t, Goal &g); void start_new(const String &name = String(), int she = -1); void capture(bool on); void pointer(); /* мышь: смотреть или нажимать */ void apply(bool first); void play(float dt); void save(bool now = false); static void write(const Dictionary &d); bool restore(Goal &g); void link(); /* связать ум с игрой */ void put_out(int room); void rest(const char *k); void journal(const String &tab); void title_view(float dt);
	// ---------- что под рукой
	struct Aim { int kind = 0; Town *t = nullptr; Door *d = nullptr; const Act *a = nullptr; Gate *g = nullptr; int i = -1; String title, main, alt; Chores::Hit h; } aim; float aim_t = 0; Aim find(const Vector3 *dir = nullptr); void use(bool alt = false, const Vector3 *dir = nullptr); void press(int part, bool hold); /* кнопка на экране телефона */ void torch(); bool tapped = false; Vector2 tap_at; void swing(Town &t, Door &d); bool can(const Act &a) const; void perform(Town &t, const Act &a); void hear(float dt); void look_around(); int hour_was = -1; float busy_act = 0; double dirt = -1e9;
	// ---------- качество
	double acc = 0; int frames = 0; float fps = 60, slow = 0, res = 0, peak = 1; int calm = 0; /* res — нынешняя чёткость телефона, peak — потолок уровня */ void quality(int q); int guess() const; void measure(float dt);
	Wish wish; bool keys[8] = {}, held = false, hit_use = false, hit_alt = false, hit_jump = false, hit_crouch = false; Vector2 mouse;
	// ---------- снимки
	struct Shot { int at = 10000; String file; Vector3 pos; float yaw, pitch, fov, hour; int frames; bool own = false, torch = false; std::vector<PackedStringArray> folk; }; std::vector<Shot> shots; std::vector<std::unique_ptr<Figure>> cast; std::vector<std::unique_ptr<Beast>> zoo; std::vector<std::unique_ptr<Worn>> hung; bool alive = false, allow = false; int far_try = 0; /* снимать вместе с жителями */  void casting(const Shot &s, double X, double Z, float yaw0); void crowd(); /* впустить жителей */  size_t cur = 0; int wait = 0; void read_shots(const String &path); void aim_shot(const Shot &s); void budget(); void shoot(); void bake(const String &out, const String &only); String walk; int walk_i = 0; bool told_torch = false, asking = false; float walk_t = 0; int snap = 0; void walk_test(float dt); void doors_test(bool rooms); void flood_test(float a, float b, float R); // проверки: идти по списку приказов; войти в каждую дверь и выйти
};

} // namespace five
