#pragma once
#include "atlas.h"
#include <godot_cpp/classes/v_box_container.hpp>
#include <godot_cpp/classes/button.hpp>
#include <godot_cpp/classes/camera3d.hpp>
#include <godot_cpp/classes/canvas_layer.hpp>
#include <godot_cpp/classes/color_rect.hpp>
#include <godot_cpp/classes/h_slider.hpp>
#include <godot_cpp/classes/label.hpp>
#include <godot_cpp/classes/line_edit.hpp>
#include <godot_cpp/classes/style_box_flat.hpp>
#include <godot_cpp/classes/panel_container.hpp>
#include <godot_cpp/classes/progress_bar.hpp>
#include <godot_cpp/classes/rich_text_label.hpp>
#include <godot_cpp/classes/scroll_container.hpp>
#include <godot_cpp/classes/theme.hpp>

// Всё, что поверх картинки: подсказки, часы, меню, настройки, карта, чтение надписей.

namespace five {

class Tap : public Button {
	GDCLASS(Tap, Button)
protected:
	static void _bind_methods() {}
public:
	static std::function<void()> click; std::function<void()> go; void _pressed() override { if (click) click(); if (go) go(); }
};
class Dial : public HSlider {
	GDCLASS(Dial, HSlider)
protected:
	static void _bind_methods() {}
public:
	std::function<void(double)> go; void _value_changed(double v) override { if (go) go(v); }
};

/** Настройки игрока; лежат отдельно от сохранения. */
struct Prefs { bool fresh = true; /* настроек ещё не было: телефон сам выберет уровень */ int quality = -1; float fov = 72, sens = 1, view = 1, volume = .8f, music = .5f, day = 30; bool full = true, vsync = true, bob = true, invert = false, stats = false, hints = true; float pad = 1, dim = .85f, scale = 1; String lay; /* телефон: размер и яркость кнопок, крупность надписей, расстановка */ int real = 2, feed = 0; // real — качество, которое сейчас стоит; feed — чьи слова попадают в ленту: рядом, все, никакие
	void load(); void save() const; };

/** Подписи мест поверх картинки: осмотреться с высоты. */
class Tags : public Control {
	GDCLASS(Tags, Control)
protected:
	static void _bind_methods() {}
public:
	struct Tag { double x, z; float y; String name, sub; Color c; }; std::vector<Tag> list; float t = 0, T = 1; Ref<Font> font, small; Camera3D *cam = nullptr; double ox = 0, oz = 0;
	void show_all(std::vector<Tag> l, float sec) { list = std::move(l); t = T = sec; } void _draw() override;
};

class Ui : public CanvasLayer {
	GDCLASS(Ui, CanvasLayer)
protected:
	static void _bind_methods() {}

public:
	enum Screen { PLAY, LOAD, TITLE, PAUSE, SETTINGS, MAP, READ, JOURNAL, MENU, LIFE };
	bool touch = false; float safe[2] = { 0, 0 }, kb_test = 0; int dpi = 0; /* телефон; отступы от выреза камеры; для проверки: высота клавиатуры и плотность экрана */ float keyboard() const; std::function<void()> on_layout; Screen screen = LOAD; Prefs *prefs = nullptr; Atlas *atlas = nullptr; Tags *tags = nullptr; Ref<Font> head, text, bold, book;
	std::function<void()> on_resume, on_quit, on_title, on_prefs, on_journal; std::function<void(Town *)> on_travel; bool has_save = false;
	std::function<void(const String &name, int she)> on_new; std::function<void(const String &tab)> on_tab; std::function<void(const Variant &)> on_mark; std::function<void(double x, double z, const String &name)> on_pin; std::function<void(const String &k, int minutes)> on_choice; Control *hud = nullptr, *root = nullptr; Ref<Theme> theme;
	void build(Prefs *p, Towns *towns, const Land *land, const Paint *paint);
	void show_screen(Screen s); void back(); // назад по нажатию Esc
	void loading(const String &what, float k); void prompt(const String &title, const String &act, const String &alt = String()); void toast(const String &s, const String &kind = String(), float sec = 0); void place(const String &name, const String &kind, float sec = 5); void clock(const String &a, const String &b, const String &c); void stats(const String &s); void read(const Array &pages);
	void fade(float to, float sec) { fade_to = to; fade_v = 1.f / std::max(.01f, sec); } float faded() const { return fade_k; }
	void update(float dt, bool aim);
	/** Журнал: { tabs, tab, L } от ума. */
	void journal(const Variant &v); void menu(const Dictionary &vm); // лечь спать или подождать
	Label *label(Node *to, const String &s, const Ref<Font> &f, int size, const Color &c); Tap *button(Node *to, const String &s, std::function<void()> go, bool main = false); VBoxContainer *panel(Control *to, float w, const String &title); Control *sheet(); Tap *small(Node *to, const String &s, std::function<void()> go, bool main = false); // small — кнопка пониже
private:
	Control *mjour = nullptr, *mmenu = nullptr, *mlife = nullptr; VBoxContainer *jrows = nullptr, *opts = nullptr; Control *jtabs = nullptr; Label *mhead = nullptr, *mtext = nullptr; LineEdit *lbox = nullptr; int she = -1; String jtab; void build_pages(); struct Note { PanelContainer *q = nullptr; Label *l = nullptr; float t = 0; } notes[3];
	Label *time = nullptr, *date = nullptr, *title = nullptr, *sub = nullptr, *what = nullptr, *dbg = nullptr, *lname = nullptr, *mnote = nullptr; RichTextLabel *key = nullptr; ProgressBar *bar = nullptr; ColorRect *veil = nullptr; Control *dot = nullptr, *box = nullptr, *mload = nullptr, *mtitle = nullptr, *mpause = nullptr, *mset = nullptr, *mmap = nullptr, *mread = nullptr; Label *mname = nullptr, *mkind = nullptr; Tap *mgo = nullptr, *mcont = nullptr; VBoxContainer *rows = nullptr; RichTextLabel *page = nullptr; Label *ptitle = nullptr; Tap *pnext = nullptr; Array pages; int pi = 0; Screen from = TITLE; float fade_k = 1, fade_to = 1, fade_v = 2, place_t = 0, place_T = 5, scale_was = 0; String last_prompt; ScrollContainer *sset = nullptr, *sjour = nullptr, *sread = nullptr; Control *ptime = nullptr; Vector2 size_was; void fit();
	void row(const String &name, Control *c); void fill_settings(); Control *seg(const std::vector<String> &names, int cur, std::function<void(int)> go); Control *slide(double a, double b, double st, double v, std::function<String(double)> show, std::function<void(double)> go); void turn_page(int d);
};
String kind_name(const Town &t);
/** Краски и рамки окон. */
extern const Color GOLD, CREAM, DIM, WOOD, EDGE, RED, GREEN; Ref<StyleBoxFlat> flat(const Color &bg, const Color &edge, float w, float r, float px, float py); void full(Control *c);

} // namespace five
