#pragma once
#include "hud.h"
#include <godot_cpp/classes/input_event_screen_drag.hpp>
#include <godot_cpp/classes/input_event_screen_touch.hpp>
#include <godot_cpp/classes/texture2d.hpp>

// Управление пальцами: слева джойстик, справа взгляд, вокруг кнопки. Всё можно передвинуть, увеличить или спрятать.

namespace five {

class Touch : public Control {
	GDCLASS(Touch, Control)
protected:
	static void _bind_methods() {}
public:
	enum Part { STICK, USE, ALT, JUMP, CROUCH, TORCH, CHAT, ITEM, BELT, MAP, BOOK, WAIT, MENU, PARTS };
	enum Pic { HAND, TALK, DOOR, STAND, GRAB, EYE, PICS }; // что нарисовать на главной кнопке
	/** Место части: от какого края считать (0, ½, 1), отступ от него, размер, спрятана ли. */
	struct Place { float ax = 0, ay = 0, x = 0, y = 0, s = 1; bool off = false; };
	/** Что делают пальцы в этом кадре: ход, взгляд (точки экрана), бег, приблизить ли. */
	float mx = 0, mz = 0; bool run = false, zoom = false; Vector2 look;
	std::function<void(int part, bool hold)> tap; std::function<void(int i)> cell; std::function<void(const Vector2 &p)> point; std::function<bool(const Vector2 &p)> taken; std::function<void()> done; // cell — ячейка пояса (8 — рюкзак); point — нажали прямо на то, что видно; taken — здесь окно, палец не наш; done — расстановка закончена
	String title, act, alt; int pic = HAND; bool lit = false, low = false, live = true, talk = false, editing = false; // подпись, главное и второе дело; горит ли факел; присел ли; открыт ли разговор
	void build(Ui *u, Belt *b); bool event(const Ref<InputEvent> &e); void lift(); void update(float dt); void _draw() override;
	/** Расстановка: двигать части пальцем. */
	void edit(bool on); String pack() const; Rect2 plank(int i) const { return pills[i]; } /* где сейчас кнопка с подписью: 0 — главное дело, 1 — второе */ void load(const String &s); void reset(); void mirror(); float size = 1, dim = .85f, wide = 0; // общий размер и яркость; где кончается окно разговора
private:
	Ui *ui = nullptr; Belt *belt = nullptr; Ref<Texture2D> icon[PARTS], act_pic[PICS]; Ref<StyleBoxFlat> plate, pill, pill_on; Place lay[PARTS]; struct Finger { int id = -1, part = -1; Vector2 from, at; float t = 0; bool far = false, held = false, dead = false; int cell = -1; }; std::vector<Finger> F; Vector2 hub, knob; int cur = -1; Vector2 grab; PanelContainer *bar = nullptr; Label *cap = nullptr; Tap *hide_ = nullptr; float glow[PARTS] = {}, pinch = 0; Rect2 pills[2]; double seen = -1;
	static Place base(int p); Vector2 pos(int p) const; float rad(int p) const; bool shown(int p) const; int hit(const Vector2 &p) const; void round(int p, const Vector2 &c, float r, float a, bool on); void prompt(float a); void place_belt(); void words(); void put(int p, const Vector2 &c);
};

} // namespace five
