#include "ui.h"
#include <godot_cpp/classes/h_box_container.hpp>
#include <godot_cpp/classes/h_flow_container.hpp>

// Страницы поверх игры: журнал, «сколько спать», имя героя в начале новой жизни.

namespace five {

static void clear(Node *n) { for (int i = n->get_child_count() - 1; i >= 0; i--) { Node *c = n->get_child(i); n->remove_child(c); c->queue_free(); } }
Tap *Ui::small(Node *to, const String &s, std::function<void()> go, bool main) { Tap *b = button(to, s, std::move(go), main); b->set_custom_minimum_size(Vector2(0, touch ? 48 : 40)); b->add_theme_font_size_override("font_size", 20); for (const char *k : { "normal", "hover", "pressed", "hover_pressed", "disabled" }) { const Ref<StyleBoxFlat> q = b->get_theme_stylebox(k)->duplicate(); q->set_content_margin(SIDE_LEFT, 14); q->set_content_margin(SIDE_RIGHT, 14); q->set_content_margin(SIDE_TOP, 5); q->set_content_margin(SIDE_BOTTOM, 5); b->add_theme_stylebox_override(k, q); } return b; }

void Ui::build_pages() {
	{ mjour = sheet(); auto *v = panel(mjour, 980, S("Журнал")); auto *t = memnew(HFlowContainer); t->add_theme_constant_override("h_separation", 8); t->add_theme_constant_override("v_separation", 8); t->set_alignment(FlowContainer::ALIGNMENT_CENTER); v->add_child(t); jtabs = t; auto *s = memnew(ScrollContainer); sjour = s; s->set_deadzone(touch ? 12 : 0); s->set_custom_minimum_size(Vector2(980, 540)); s->set_horizontal_scroll_mode(ScrollContainer::SCROLL_MODE_DISABLED); v->add_child(s); jrows = memnew(VBoxContainer); jrows->set_h_size_flags(Control::SIZE_EXPAND_FILL); jrows->add_theme_constant_override("separation", 10); s->add_child(jrows); button(v, S("Закрыть"), [this] { back(); }, true); }
	{ mmenu = sheet(); auto *v = panel(mmenu, 520, ""); mhead = label(v, "", head, 36, GOLD); mhead->set_horizontal_alignment(HORIZONTAL_ALIGNMENT_CENTER); mtext = label(v, "", text, 21, CREAM); mtext->set_autowrap_mode(TextServer::AUTOWRAP_WORD_SMART); mtext->set_horizontal_alignment(HORIZONTAL_ALIGNMENT_CENTER); opts = memnew(VBoxContainer); opts->add_theme_constant_override("separation", 10); v->add_child(opts); button(v, S("Не сейчас"), [this] { back(); }); }
	{ mlife = sheet(); auto *v = panel(mlife, 620, S("Новая жизнь")); Label *l = label(v, S("Как вас зовут? Так вас будут звать знакомые."), text, 21, CREAM); l->set_horizontal_alignment(HORIZONTAL_ALIGNMENT_CENTER); lbox = memnew(LineEdit); lbox->set_placeholder(S("Имя (можно не называть)")); lbox->set_max_length(24); lbox->set_custom_minimum_size(Vector2(0, 50)); lbox->set_horizontal_alignment(HORIZONTAL_ALIGNMENT_CENTER); v->add_child(lbox); label(v, S("Как к вам обращаться?"), text, 21, CREAM)->set_horizontal_alignment(HORIZONTAL_ALIGNMENT_CENTER); v->add_child(seg({ S("На «вы»"), S("Как к мужчине"), S("Как к женщине") }, 0, [this](int i) { she = i - 1; }));
		auto *h = memnew(HBoxContainer); h->add_theme_constant_override("separation", 14); h->set_alignment(BoxContainer::ALIGNMENT_CENTER); v->add_child(h); button(h, S("В путь"), [this] { if (on_new) on_new(lbox->get_text().strip_edges(), she); }, true)->set_custom_minimum_size(Vector2(260, 52)); button(h, S("Назад"), [this] { back(); })->set_custom_minimum_size(Vector2(180, 52)); }
}

void Ui::menu(const Dictionary &vm) {
	clear(opts); const String k = vm.get("k", ""); mhead->set_text(String(vm.get("t", ""))); const String p = vm.get("p", ""); mtext->set_text(p); mtext->set_visible(!p.is_empty()); const Array o = vm.get("o", Array()); for (int i = 0; i < o.size(); i++) { const Array q = o[i]; const int m = int(double(q[2])); const String s = String(q[1]).is_empty() ? String(q[0]) : String(q[0]) + S("  ·  ") + String(q[1]); button(opts, s, [this, k, m] { show_screen(PLAY); if (on_choice) on_choice(k, m); }, i == 0); } show_screen(MENU);
}

void Ui::journal(const Variant &v_) {
	if (v_.get_type() != Variant::DICTIONARY) return; const Dictionary v = v_; const Array T = v.get("tabs", Array()), L = v.get("L", Array()); jtab = String(v.get("tab", "")); clear(jtabs); clear(jrows);
	for (int i = 0; i < T.size(); i++) { const Array q = T[i]; const String id = q[0]; Tap *b = small(jtabs, q[1], [this, id] { if (on_tab) on_tab(id); }, id == jtab); (void)b; }
	const auto tone = [](const String &s) { return s == String("bad") ? RED : s == String("good") ? GREEN : s == String("dim") ? DIM : CREAM; };
	for (int i = 0; i < L.size(); i++) {
		const Array q = L[i]; const String k = q[0]; if (k == String("h")) { if (i) { auto *g = memnew(Control); g->set_custom_minimum_size(Vector2(0, 6)); jrows->add_child(g); } label(jrows, q[1], head, 28, GOLD); }
		else if (k == String("p")) { Label *l = label(jrows, q[1], text, 21, CREAM); l->set_autowrap_mode(TextServer::AUTOWRAP_WORD_SMART); l->set_custom_minimum_size(Vector2(std::min(940.f, float(root->get_size().x) - 170), 0)); }
		else if (k == String("tr")) { auto *h = memnew(HBoxContainer); jrows->add_child(h); label(h, q[1], text, 21, CREAM)->set_h_size_flags(Control::SIZE_EXPAND_FILL); label(h, q[2], bold, 21, GOLD); }
		else if (k == String("row")) {
			auto *p = memnew(PanelContainer); p->set_mouse_filter(Control::MOUSE_FILTER_PASS); p->add_theme_stylebox_override("panel", flat(Color(.17f, .115f, .075f, .9f), Color(.33f, .24f, .15f), 1, 8, 16, 8)); jrows->add_child(p); auto *h = memnew(HBoxContainer); h->add_theme_constant_override("separation", 14); p->add_child(h); auto *w = memnew(VBoxContainer); w->set_h_size_flags(Control::SIZE_EXPAND_FILL); w->add_theme_constant_override("separation", -2); h->add_child(w); Label *a = label(w, q[1], bold, 22, tone(q.size() > 4 ? String(q[4]) : String())); a->set_autowrap_mode(TextServer::AUTOWRAP_WORD_SMART); if (!String(q[2]).is_empty()) { Label *b = label(w, q[2], text, 19, DIM); b->set_autowrap_mode(TextServer::AUTOWRAP_WORD_SMART); }
			if (q.size() > 5 && !String(q[5]).is_empty()) { Label *t = label(h, q[5], text, 19, GOLD); t->set_v_size_flags(Control::SIZE_SHRINK_CENTER); } if (q[3].get_type() == Variant::DICTIONARY) { const Dictionary c = q[3]; Tap *b = small(h, S("Отметить"), [this, c] { if (on_mark) on_mark(c); }); b->set_v_size_flags(Control::SIZE_SHRINK_CENTER); }
		} else if (k == String("book")) { const String t = q[1], b = q[2]; Tap *o = small(jrows, t, [this, t, b] { Dictionary d; d["t"] = t; d["b"] = b; Array a; a.push_back(d); read(a); }); o->set_text_alignment(HORIZONTAL_ALIGNMENT_LEFT); }
	}
	if (!L.size()) label(jrows, S("Пока пусто."), text, 21, DIM); if (auto *s = Object::cast_to<ScrollContainer>(jrows->get_parent())) s->set_v_scroll(0); show_screen(JOURNAL);
}

} // namespace five
