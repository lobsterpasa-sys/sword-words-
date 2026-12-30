#pragma once
#include "chores.h"
#include "bagview.h"
#include "chest.h"
#include "errand.h"
#include "guildview.h"
#include "hands.h"
#include "sound.h"

// Мост между умом и телом. Несколько раз в секунду рассказывает уму (src/soul, сценарии), кто где стоит и что видно герою, и исполняет его поручения: слова, двери, вещи, надписи, время.

namespace five {

class Soul {
public:
	World *w = nullptr; People *people = nullptr; Player *me = nullptr; Sound *snd = nullptr; Ui *ui = nullptr; const Prefs *prefs = nullptr; Camera3D *cam = nullptr; Belt *belt = nullptr; Over *over = nullptr; ChatBox *chat = nullptr; BagView *bag = nullptr; GuildView *guild = nullptr; Errands errands; Icons icons; Brush brush; Chores chores;
	std::function<void()> on_save, on_mouse; std::function<void(int room)> on_out; std::function<void()> on_spawn; // on_out — вывести героя за дверь этой комнаты, −1 — просто на улицу
	void setup(World *w, People *p, Player *m, Sound *s, Ui *u, const Prefs *pf, Camera3D *c, const String &data); void update(float dt, bool live); void draw(float dt); void clear();
	/** Позвать ум: ответ — в then, поручения исполняются сами. */
	void call(const char *fn, const Variant &arg = Variant(), std::function<void(const Variant &)> then = nullptr); void apply(const Array &o);
	/** Жители места, в котором герой. */
	Life *life() const { return cur; } Man *man(int i) const { return cur && i >= 0 && i < int(cur->men.size()) ? cur->men[size_t(i)].get() : nullptr; } int place = -1;
	// ---------- что ум сказал про дома и комнату
	struct State { int st = 0; String title; }; std::map<String, State> houses; const State *house(const Door &d) const { const auto it = houses.find(d.own); return it == houses.end() ? nullptr : &it->second; } struct { int i = -1, box = -1, seen = 0; bool knock = false; String bed; } room;
	// ---------- герой
	float pace = 1, tipsy = 0; bool weak = false; double skip = 0; int skip_was = 0; float skip_v = 0; bool busy() const { return !fades.empty() || skip > 0; } bool open() const { return (bag && bag->on) || (guild && guild->on); } bool typing() const { return chat && chat->typing(); }
	int aim = -1; struct { int i = -1; String title; bool sell = false, ok = false; double t = -9; } who; void look_at(int i); // на кого смотрит герой: как его зовут и торгует ли
	// ---------- вещи на земле и в руке
	struct Thing { int id = 0, model = -1, c = 0; Vector3 p; float r = 0; bool in = false, lay = false; String label; std::string item; Held h; }; std::vector<std::unique_ptr<Thing>> things; void put(int slot, bool one); struct { String kind; float t = 0, sec = 1; int slot = -1; String item; bool did = true; } deed; std::string in_hand; float hand_k = 0, torch_k = 0; Held hand, brand; Hands arms; bool dressed = false; struct { float t = 9, sec = .6f; bool knock = false; } touch; void reach(bool knock = false) { touch.t = 0; touch.sec = knock ? .9f : .62f; touch.knock = knock; } /* пустая рука тянется к двери или стучит */ void hand_sound(const String &k, const String &item);
	// ---------- сундук
	struct { double x = 0, z = 0; float t = 0; bool on = false, shown = false; std::string kind; } box; void open_box(Town &t, const Act &a); Coffer coffer;
	void door(Town &t, int id, bool on, float sec); bool on = false; void away() { errands.clear(); on = false; chores.away(); if (guild) guild->close(); if (bag && bag->on) call("shut"); if (chat && chat->on) call("bye"); skip = 0; follow(); } /* on — герой в мире; away — уезжает */ double played = 0; bool hidden = false, soft = false; /* soft — телефон */ String say_last; std::vector<String> log; // log — для проверок: последние надписи
	struct Voice { Vector3 p; String text; float t = 0; }; std::vector<Voice> voices; void mark(double x, double z, const String &name, bool own); void unmark(bool own); bool mark_own = false; float need[4] = { 100, 100, 100, 100 };
private:
	Life *cur = nullptr; bool flying = false; float wait = 0, since = 0; std::vector<float> now(); struct Fade { int id; int step = 0; float t = 0; }; std::deque<Fade> fades; struct Shut { int place, id; float t; }; std::vector<Shut> shuts; double ox = 1e18, oz = 1e18; float bob = 0, lx = 0, ly = 0, yaw = 0, pitch = 0; bool lit = false; void follow(); void bubbles(float dt); void sound(const String &n, float k, float hz = 0, const Vector3 *at = nullptr); void people_cmd(int i, const Dictionary &d);
};

} // namespace five
