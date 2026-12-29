#pragma once
#include "hud.h"
#include <godot_cpp/classes/h_box_container.hpp>

// Окно с вещами: рюкзак, открытый сундук, лавка. Правила — у ума (src/soul/window.js), здесь только ячейки, которые можно тянуть и нажимать.

namespace five {

class BagView : public Control {
	GDCLASS(BagView, Control)
protected:
	static void _bind_methods() {}
public:
	std::function<void(const char *fn, const Variant &arg)> call; std::function<void(int slot, bool one)> drop; std::function<void()> focus; bool on = false; String kind; float need[4] = { 100, 100, 100, 100 };
	void build(Ui *u, const Brush *b); void show_vm(const Variant &vm); void update(float dt, float left); // left — сколько места слева занято разговором
	void _draw() override; void _gui_input(const Ref<InputEvent> &e) override; Rect2 spot(int row, int i) const { for (const Spot &s : spots) if (s.row == row && s.i == i) return s.r; return Rect2(); } /** Цифра над вещью: положить её в эту ячейку пояса. */
	void digit(int n) { if (hover < 0 || hover >= int(spots.size()) || !call) return; const Spot &s = spots[size_t(hover)]; if (cell(s).id.empty() || (s.row == 0 && s.i == n)) return; Array a; a.push_back(s.row); a.push_back(s.i); a.push_back(0); a.push_back(n); call("drag", a); }
	const std::vector<Cell> &row(int r) const { return r ? L : B; } int cells(int row) const { int n = 0; for (const Cell &c : row ? L : B) n += !c.id.empty(); return n; }
private:
	struct Spot { Rect2 r; int row, i; }; std::vector<Spot> spots; Ref<StyleBoxFlat> wood, line; std::vector<Cell> L, B; std::vector<int> P, S_; String title, cap, who, nm, ab; bool bad = false; int coins = 0, sel = -1, cr = -1, ci = -1, hover = -1; Rect2 box, info, x; Ui *ui = nullptr; const Brush *b = nullptr; HBoxContainer *acts = nullptr; float shift = 0; double t = 0;
	struct { int from = -1; bool go = false, quick = false; Vector2 p, now; } drag; int at(const Vector2 &p) const; void layout(); const Cell &cell(const Spot &s) const { return s.row ? L[size_t(s.i)] : B[size_t(s.i)]; }
	static constexpr float C = 66, G = 6;
};

} // namespace five
