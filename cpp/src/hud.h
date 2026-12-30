#pragma once
#include "icons.h"
#include "ui.h"
#include <deque>
#include <godot_cpp/classes/h_flow_container.hpp>
#include <godot_cpp/classes/input_event.hpp>

// Поверх игры: пояс, полоски сил, компас, реплики над головами и окно разговора.

namespace five {

/** Что лежит в ячейке: вещь, сколько, цвет обложки, краденая ли, сколько воды во фляге. */
struct Cell { std::string id; int n = 0, c = 0; bool hot = false; float fill = -1; void read(const Variant &v); };

/** Кисть: ячейки и полоски выглядят одинаково на поясе, в рюкзаке и в лавке. */
class Brush {
public:
	enum Look { PLAIN = 0, SEL = 1, CUR = 2, HOT = 4, FAINT = 8, EMPTY = 16 }; const Icons *icons = nullptr; Ref<Font> head, text, bold;
	void setup(const Ui *u, const Icons *i);
	void cell(CanvasItem *to, const Rect2 &r, const Cell &c, int look = 0, const String &key = String(), const String &price = String()) const;
	/** Строка: at −1 — от точки вправо, 0 — посередине, 1 — влево. edge — толщина обводки. */
	void write(CanvasItem *to, const Ref<Font> &f, const Vector2 &p, const String &s, int size, const Color &c, int at = -1, int edge = 0) const;
	/** Монета из металла k: 0 — бронза с колосом, 1 — серебро с башней, 2 — золото с короной. c — середина, r — радиус. */
	void coin(CanvasItem *to, const Vector2 &c, float r, int k, float a = 1) const;
	/** Сумма монетами: «1 золотая 2 серебряные 5 бронзовых». n — в бронзовых: десять бронзовых — серебряная, десять серебряных — золотая. Возвращает ширину; to = nullptr — только измерить. */
	float money(CanvasItem *to, const Vector2 &p, int n, int size, const Color &c, int at = -1, int edge = 0) const;
	/** Здоровье, сытость, вода, силы. */
	void needs(CanvasItem *to, const Rect2 &r, const float v[4], double t) const;
private:
	Ref<StyleBoxFlat> box, sel, cur, hot, tag; Ref<Texture2D> mint[3];
};

/** Пояс внизу экрана: восемь вещей под рукой, полоски сил, кошелёк. */
class Belt : public Control {
	GDCLASS(Belt, Control)
protected:
	static void _bind_methods() {}
public:
	const Brush *b = nullptr; Cell cells[8]; int sel = -1, coins = 0; float need[4] = { 100, 100, 100, 100 }; String held; float held_t = 0; double t = 0; std::function<void(int)> pick; std::function<void()> bag; bool loose = false; // loose — мышь на экране
	void _draw() override; bool _has_point(const Vector2 &p) const override; void _gui_input(const Ref<InputEvent> &e) override; void update(float dt);
	static constexpr float C = 62, G = 6; float k = 1; Vector2 shift; Rect2 at(int i) const; /* 8 — рюкзак */ float width() const { return (C * 10 + G * 9 + 144) * k; } float height() const { return (C + 14 + 26) * k; }
};

/** Строка задания слева. */
struct Quest { String title, line, id, note; bool ready = false; float left = 0; };

/** Реплики над головами, компас, метки, задания и круг дела. */
class Over : public Control {
	GDCLASS(Over, Control)
protected:
	static void _bind_methods() {}
public:
	struct Bubble { Vector3 p; String text; float a = 1, d = 0; }; Ref<StyleBoxFlat> bg; std::vector<Bubble> says; const Brush *b = nullptr; Camera3D *cam = nullptr; float yaw = 0; bool compass = true; struct { bool on = false; double x = 0, z = 0; String name; } mark; double x = 0, z = 0; std::vector<Quest> quests; std::vector<Pointer> goals; float work = -1; Vector2 corner = Vector2(26, 118); bool rows = true; // corner — где начинаются задания; rows — показывать ли их
	void _draw() override;
};

/** Лента слов, которую можно листать пальцем. */
class Scroll : public RichTextLabel {
	GDCLASS(Scroll, RichTextLabel)
protected:
	static void _bind_methods() {}
public:
	void _gui_input(const Ref<InputEvent> &e) override;
};
/** Поле ввода: Enter — сказать, стрелки — прошлые фразы, Esc — закончить. */
class Speech : public LineEdit {
	GDCLASS(Speech, LineEdit)
protected:
	static void _bind_methods() {}
public:
	std::function<void(const String &)> send; std::function<void()> esc; std::vector<String> old; int oi = -1; void _gui_input(const Ref<InputEvent> &e) override;
};

/** Разговор: лента слов, кто собеседник, подсказки и строка «пишите что угодно». */
class ChatBox : public Control {
	GDCLASS(ChatBox, Control)
protected:
	static void _bind_methods() {}
public:
	float edge() const { return on && panel ? float(panel->get_position().x + panel->get_size().x) : 0; } /* правый край окна: до него пояс не доходит */
	std::function<void(const char *fn, const Variant &arg)> call; std::function<void()> focus; bool on = false, soft = false; /* soft — телефон: клавиатура только по просьбе */ int who = -1; Speech *in = nullptr; Ref<Font> bold, text;
	void build(Ui *u); void cmd(const Array &a); void update(float dt);
	bool typing() const { return on && in->has_focus(); } bool typed() const { return typing() && !in->get_text().strip_edges().is_empty(); }
	/** Начать писать; отвлечься и смотреть по сторонам. */
	void take(bool force = false); void look(); int lines() const { return int(L.size()); } String last(int k = 0) const { return k < int(L.size()) ? L[L.size() - 1 - k].text : String(); } std::vector<String> chips_now;
private:
	struct Line { String who, text; int k = 0; bool by = false; float t = 0; }; std::deque<Line> L; Ui *ui = nullptr; Control *panel = nullptr, *chips = nullptr; BoxContainer *feed = nullptr; Label *name = nullptr, *sub = nullptr, *dots = nullptr; RichTextLabel *log = nullptr, *old[3] = {}; float sway = 0, dot_t = 0, W = 450, H = 400; int sway_to = 0, shown = 0; Color tone; bool wait = false; String fmt(const Line &l) const; void line(const Array &a); void set_chips(const Array &a); void people(const Array &a); Array last_chips;
};

} // namespace five
