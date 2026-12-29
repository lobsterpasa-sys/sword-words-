#include "hud.h"
#include <godot_cpp/classes/h_box_container.hpp>
#include <godot_cpp/classes/input.hpp>
#include <godot_cpp/classes/input_event_key.hpp>
#include <godot_cpp/classes/input_event_mouse_button.hpp>
#include <godot_cpp/classes/input_event_mouse_motion.hpp>
#include <godot_cpp/classes/v_scroll_bar.hpp>
#include <godot_cpp/classes/viewport.hpp>

namespace five {

void Cell::read(const Variant &v) { *this = Cell(); if (v.get_type() != Variant::ARRAY) return; const Array a = v; if (a.size() < 5) return; id = String(a[0]).utf8().get_data(); n = int(double(a[1])); c = int(double(a[2])); hot = double(a[3]) > 0; fill = float(double(a[4])); }

// ---------- кисть ----------
void Brush::setup(const Ui *u, const Icons *i) {
	icons = i; head = u->head; text = u->text; bold = u->bold; box = flat(Color(.105f, .070f, .046f, .80f), Color(.44f, .33f, .20f, .9f), 1, 7, 0, 0); sel = flat(Color(.27f, .185f, .10f, .90f), Color(.97f, .82f, .45f), 2, 7, 0, 0); cur = flat(Color(.25f, .175f, .105f, .95f), Color(.95f, .86f, .64f), 2, 7, 0, 0); hot = flat(Color(.21f, .15f, .095f, .9f), Color(.72f, .56f, .32f), 1, 7, 0, 0); tag = flat(Color(.05f, .032f, .02f, .86f), Color(.40f, .30f, .17f, .9f), 1, 5, 0, 0);
}
void Brush::write(CanvasItem *to, const Ref<Font> &f, const Vector2 &p, const String &s, int size, const Color &c, int at, int edge) const {
	const float w = at < 0 ? 0 : float(f->get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x); const Vector2 q(p.x - (at < 0 ? 0 : at ? w : w * .5f), p.y); if (edge) to->draw_string_outline(f, q, s, HORIZONTAL_ALIGNMENT_LEFT, -1, size, edge, Color(.04f, .025f, .015f, .8f * c.a)); to->draw_string(f, q, s, HORIZONTAL_ALIGNMENT_LEFT, -1, size, c);
}
void Brush::cell(CanvasItem *to, const Rect2 &r, const Cell &c, int look, const String &key, const String &price) const {
	const float s = float(r.size.x), a = look & FAINT ? .35f : 1.f; to->draw_style_box(look & CUR ? cur : look & SEL ? sel : look & HOT ? hot : box, r); if (!key.is_empty()) write(to, bold, r.position + Vector2(6, 17), key, 14, Color(DIM.r, DIM.g, DIM.b, .85f)); if (c.id.empty()) return;
	const float p = s * (price.is_empty() ? .09f : .06f), d = s - p * 2 - (price.is_empty() ? 0 : s * .12f); icons->draw(to, c.id, c.c, Rect2(r.position + Vector2((s - d) / 2, p), Vector2(d, d)), Color(1, 1, 1, a));
	if (c.fill >= 0) { const Rect2 q(r.position + Vector2(s * .16f, s - 9), Vector2(s * .68f, 4)); to->draw_rect(q, Color(.03f, .03f, .05f, .8f)); if (c.fill > 0) to->draw_rect(Rect2(q.position, Vector2(q.size.x * std::min(1.f, c.fill), 4)), Color(.42f, .70f, .95f)); }
	if (c.n > 1) write(to, bold, r.position + Vector2(s - 5, price.is_empty() ? s - 6 : 18), itos(c.n), 18, Color(1, .97f, .88f, a), 1, 6);
	if (c.hot) { to->draw_circle(r.position + Vector2(s - 10, price.is_empty() ? 10 : 28), 4.6f, Color(.06f, .02f, .015f, .9f)); to->draw_circle(r.position + Vector2(s - 10, price.is_empty() ? 10 : 28), 3.4f, Color(.94f, .27f, .19f)); }
	if (!price.is_empty()) { const float w = float(bold->get_string_size(price, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x) + 21; const Rect2 q(r.position + Vector2((s - w) / 2, s - 21), Vector2(w, 18)); to->draw_style_box(tag, q); icons->draw(to, "coins", 0, Rect2(q.position + Vector2(2, 1), Vector2(16, 16))); write(to, bold, q.position + Vector2(18, 14), price, 16, GOLD); }
}
/** Значок полоски: сердце, каравай, капля, месяц. */
static void glyph(CanvasItem *to, int k, const Vector2 &c, float r, const Color &col) {
	PackedVector2Array P; if (k == 0) { for (int i = 0; i < 28; i++) { const float t = i / 28.f * TAU_F, x = std::pow(std::sin(t), 3.f), y = -(13 * std::cos(t) - 5 * std::cos(2 * t) - 2 * std::cos(3 * t) - std::cos(4 * t)) / 16; P.push_back(c + Vector2(x, y) * r); } } else if (k == 1) { for (int i = 0; i < 20; i++) { const float t = i / 20.f * TAU_F; P.push_back(c + Vector2(std::cos(t) * r * 1.12f, (std::sin(t) > 0 ? std::sin(t) * .55f : std::sin(t) * .85f) * r + r * .12f)); } } else if (k == 2) { P.push_back(c + Vector2(0, -r * 1.15f)); for (int i = 0; i <= 16; i++) { const float t = -.55f + i / 16.f * (PI_F + 1.1f); P.push_back(c + Vector2(std::cos(t) * r * .78f, std::sin(t) * r * .78f + r * .25f)); } } else { for (int i = 0; i <= 16; i++) { const float t = .9f + i / 16.f * 4.5f; P.push_back(c + Vector2(std::cos(t), std::sin(t)) * r); } for (int i = 16; i >= 0; i--) { const float t = 1.35f + i / 16.f * 3.6f; P.push_back(c + Vector2(r * .42f, 0) + Vector2(std::cos(t), std::sin(t)) * r * .80f); } }
	to->draw_colored_polygon(P, col);
	if (k == 1) for (int i = -1; i < 2; i++) to->draw_line(c + Vector2(i * r * .42f - r * .12f, -r * .42f), c + Vector2(i * r * .42f + r * .12f, -r * .02f), Color(.30f, .17f, .07f, .8f * col.a), 1.3f, true);
}
void Brush::needs(CanvasItem *to, const Rect2 &r, const float v[4], double t) const {
	static const Color C[4] = { Color(.86f, .29f, .23f), Color(.90f, .64f, .28f), Color(.38f, .66f, .93f), Color(.72f, .64f, .95f) }; const float g = 12, w = (float(r.size.x) - g * 3) / 4;
	for (int i = 0; i < 4; i++) { const float x = float(r.position.x) + i * (w + g), y = float(r.position.y), k = satf(v[i] / 100), low = v[i] < 26 ? .55f + .45f * float(std::sin(t * 5)) : 1; const Color c = C[i]; glyph(to, i, Vector2(x + 8, y + float(r.size.y) / 2), 6.5f, Color(c.r, c.g, c.b, .75f + .25f * low)); const Rect2 q(x + 20, y, w - 20, r.size.y); to->draw_rect(q.grow(1), Color(.03f, .02f, .012f, .72f)); if (k > 0) { to->draw_rect(Rect2(q.position, Vector2(q.size.x * k, q.size.y)), Color(c.r * (.6f + .4f * low), c.g * (.6f + .4f * low), c.b * (.6f + .4f * low), .95f)); to->draw_rect(Rect2(q.position, Vector2(q.size.x * k, q.size.y * .4f)), Color(1, 1, 1, .16f)); } }
}

// ---------- пояс ----------
Rect2 Belt::at(int i) const { const float c = C * k, g = G * k, W = c * 8 + g * 7, x = (float(get_size().x) - W) / 2 + float(shift.x) + i * (c + g) + (i == 8 ? 8 * k : 0); return Rect2(x, float(get_size().y) + float(shift.y) - 14 * k - c, c, c); }
bool Belt::_has_point(const Vector2 &p) const { if (!loose) return false; for (int i = 0; i < 9; i++) if (at(i).has_point(p)) return true; return false; }
void Belt::_gui_input(const Ref<InputEvent> &e) { const Ref<InputEventMouseButton> m = e; if (m.is_null() || !m->is_pressed()) return; if (m->get_button_index() != MOUSE_BUTTON_LEFT) return; for (int i = 0; i < 9; i++) if (at(i).has_point(m->get_position())) { accept_event(); if (i == 8) { if (bag) bag(); } else if (pick) pick(i); return; } }
void Belt::update(float dt) { t += dt; const bool low = need[0] < 26 || need[1] < 26 || need[2] < 26 || need[3] < 26; if (held_t > 0) { held_t -= dt; queue_redraw(); } else if (low) queue_redraw(); }
void Belt::_draw() {
	if (!b || !b->icons) return; const Rect2 f = at(0), l = at(7); const float C = Belt::C * k; b->needs(this, Rect2(f.position.x, f.position.y - 17, l.position.x + C - f.position.x, 7), need, t); for (int i = 0; i < 8; i++) b->cell(this, at(i), cells[i], i == sel ? Brush::SEL : 0, itos(i + 1)); Cell s; s.id = "sack"; b->cell(this, at(8), s); b->write(this, b->bold, at(8).position + Vector2(C + 10, 26), itos(coins), 22, GOLD, -1, 7); b->icons->draw(this, "coins", 0, Rect2(at(8).position + Vector2(C + 8, 32), Vector2(24, 24)));
	b->write(this, b->bold, at(8).position + Vector2(5, 17), "I", 14, Color(DIM.r, DIM.g, DIM.b, .85f)); if (held_t > 0 && !held.is_empty()) b->write(this, b->text, Vector2((f.position.x + l.position.x + C) / 2, f.position.y - 28), held, 21, Color(CREAM.r, CREAM.g, CREAM.b, satf(held_t * 3)), 0, 8);
}

// ---------- компас, метка, реплики ----------
void Over::_draw() {
	if (!b || !cam) return; const Vector2 sz = get_size(); const float cx = float(sz.x) / 2;
	if (compass) {
		constexpr float W = 210, Y = 34, SPAN = 1.05f; const float face = -yaw; static const char *N[8] = { "С", "СВ", "В", "ЮВ", "Ю", "ЮЗ", "З", "СЗ" }; const auto fade = [&](float u) { return satf((1 - std::fabs(u)) * 3.2f); };
		for (int i = -18; i <= 18; i++) { const float u = float(i) / 18; draw_line(Vector2(cx + u * W, Y + 9), Vector2(cx + (i + 1) / 18.f * W, Y + 9), Color(.95f, .86f, .64f, .42f * fade(u)), 1.2f); }
		for (int i = 0; i < 24; i++) { const float d = float(std::remainder(i * TAU_F / 24 - face, TAU_F)) / SPAN; if (std::fabs(d) > 1) continue; const float x = cx + d * W, a = fade(d); if (i % 3 == 0) b->write(this, i % 6 == 0 ? b->bold : b->text, Vector2(x, Y), S(N[i / 3]), i % 6 == 0 ? 21 : 15, i == 0 ? Color(1, .80f, .55f, a) : Color(CREAM.r, CREAM.g, CREAM.b, a * .95f), 0, 6); draw_line(Vector2(x, Y + 5), Vector2(x, Y + (i % 3 ? 9 : 11)), Color(.95f, .86f, .64f, .6f * a), 1.2f, true); }
		if (mark.on) { const float dx = float(mark.x - x), dz = float(mark.z - z), d = std::hypot(dx, dz), u = float(std::remainder(std::atan2(dx, -dz) - face, TAU_F)) / SPAN, q = clampf(u, -.97f, .97f), X = cx + q * W; PackedVector2Array P; if (std::fabs(u) > .97f) { const float s = u > 0 ? 1.f : -1.f; P.push_back(Vector2(X + s * 9, Y + 9)); P.push_back(Vector2(X - s * 4, Y + 2)); P.push_back(Vector2(X - s * 4, Y + 16)); } else { P.push_back(Vector2(X, Y + 1)); P.push_back(Vector2(X + 7, Y + 9)); P.push_back(Vector2(X, Y + 17)); P.push_back(Vector2(X - 7, Y + 9)); } draw_colored_polygon(P, Color(1, .72f, .30f)); b->write(this, b->text, Vector2(cx, Y + 36), mark.name + S("  ·  ") + (d > 950 ? String::num(d / 1000, 1).replace(".", ",") + S(" км") : itos(int(d)) + S(" м")), 17, Color(1, .88f, .62f), 0, 7); }
	}
	std::vector<Rect2> used; const Vector2 k = sz / Vector2(cam->get_viewport()->get_visible_rect().size); if (bg.is_null()) bg = flat(Color(.95f, .90f, .78f, .95f), Color(.55f, .42f, .24f, .9f), 1, 11, 0, 0);
	for (const Bubble &q : says) { // от ближних к дальним: ближние важнее
		if (cam->is_position_behind(q.p)) continue; const Vector2 s = cam->unproject_position(q.p) * k; if (s.x < -60 || s.x > sz.x + 60 || s.y < 10 || s.y > sz.y) continue; const int F = q.d < 4 ? 20 : q.d < 8 ? 18 : 16; const float one = float(b->text->get_string_size(q.text, HORIZONTAL_ALIGNMENT_LEFT, -1, F).x), w = std::min(one + 1, 290.f); const Vector2 t = b->text->get_multiline_string_size(q.text, HORIZONTAL_ALIGNMENT_CENTER, w, F); Rect2 r(s.x - w / 2 - 13, s.y - t.y - 26, w + 26, t.y + 14);
		r.position.x = clampf(float(r.position.x), 8, float(sz.x - r.size.x) - 8); for (int e = 0; e < 5; e++) { bool ok = true; for (const Rect2 &u : used) if (u.intersects(r)) { r.position.y = u.position.y - r.size.y - 5; ok = false; break; } if (ok) break; } if (r.position.y < 4) continue; used.push_back(r); const float a = q.a; bg->set_bg_color(Color(.95f, .90f, .78f, .95f * a)); bg->set_border_color(Color(.55f, .42f, .24f, .9f * a));
		{ PackedVector2Array P; const float x = clampf(float(s.x), float(r.position.x) + 16, float(r.position.x + r.size.x) - 16), y = float(r.position.y + r.size.y) - 1.5f; P.push_back(Vector2(x - 7, y)); P.push_back(Vector2(x + 7, y)); P.push_back(Vector2(x + clampf(float(s.x) - x, -6, 6), y + 10)); draw_colored_polygon(P, Color(.95f, .90f, .78f, .95f * a)); }
		draw_style_box(bg, r); draw_multiline_string(b->text, Vector2(r.position.x + 13, r.position.y + 7 + b->text->get_ascent(F)), q.text, HORIZONTAL_ALIGNMENT_CENTER, w, F, -1, Color(.16f, .095f, .045f, a));
	}
}

// ---------- разговор ----------
void Scroll::_gui_input(const Ref<InputEvent> &e) { const Ref<InputEventMouseMotion> m = e; if (m.is_valid() && m->get_button_mask().has_flag(MOUSE_BUTTON_MASK_LEFT)) if (VScrollBar *b = get_v_scroll_bar()) b->set_value(b->get_value() - m->get_relative().y); }
void Speech::_gui_input(const Ref<InputEvent> &e) {
	const Ref<InputEventKey> k = e; if (k.is_null() || !k->is_pressed()) return; const Key c = k->get_keycode(); if (c == KEY_ENTER || c == KEY_KP_ENTER) { accept_event(); if (k->is_echo()) return; const String t = get_text().strip_edges(); if (t.is_empty()) { if (esc) esc(); return; } if (old.empty() || old.back() != t) old.push_back(t); if (old.size() > 30) old.erase(old.begin()); oi = -1; clear(); if (send) send(t); return; }
	if (c == KEY_ESCAPE) { accept_event(); if (esc) esc(); return; } if ((c == KEY_UP || c == KEY_DOWN) && !old.empty()) { accept_event(); const int n = int(old.size()); oi = c == KEY_UP ? (oi < 0 ? n - 1 : std::max(0, oi - 1)) : oi < 0 ? -1 : oi + 1 >= n ? -1 : oi + 1; set_text(oi < 0 ? String() : old[size_t(oi)]); set_caret_column(int(get_text().length())); }
}
static void wipe(Node *n) { for (int i = n->get_child_count() - 1; i >= 0; i--) { Node *c = n->get_child(i); n->remove_child(c); c->queue_free(); } }
void ChatBox::build(Ui *u) {
	ui = u; text = u->text; bold = u->bold; set_mouse_filter(MOUSE_FILTER_IGNORE); tone = GOLD; auto *p = memnew(PanelContainer); add_child(p); full(p); p->add_theme_stylebox_override("panel", flat(Color(.085f, .055f, .036f, .90f), Color(.50f, .38f, .22f, .95f), 1, 12, 16, 12)); panel = p; auto *v = memnew(VBoxContainer); v->add_theme_constant_override("separation", 8); p->add_child(v);
	auto *h = memnew(HBoxContainer); h->add_theme_constant_override("separation", 8); v->add_child(h); auto *w = memnew(VBoxContainer); w->add_theme_constant_override("separation", -3); w->set_h_size_flags(SIZE_EXPAND_FILL); h->add_child(w); name = u->label(w, "", u->head, 27, GOLD); name->set_clip_text(true); name->set_text_overrun_behavior(TextServer::OVERRUN_TRIM_ELLIPSIS); sub = u->label(w, "", u->text, 17, DIM); sub->set_clip_text(true); sub->set_text_overrun_behavior(TextServer::OVERRUN_TRIM_ELLIPSIS); u->small(h, S("Кто рядом"), [this] { if (call) call("near", Variant()); })->set_v_size_flags(SIZE_SHRINK_CENTER); u->small(h, S("×"), [this] { if (call) call("bye", Variant()); })->set_v_size_flags(SIZE_SHRINK_CENTER);
	const auto rich = [&](Node *to, int size) { auto *r = memnew(Scroll); r->set_use_bbcode(true); r->add_theme_font_override("normal_font", text); r->add_theme_font_override("bold_font", bold); r->add_theme_font_size_override("normal_font_size", size); r->add_theme_font_size_override("bold_font_size", size); r->add_theme_color_override("default_color", CREAM); r->set_autowrap_mode(TextServer::AUTOWRAP_WORD_SMART); to->add_child(r); return r; };
	log = rich(v, 20); log->set_v_size_flags(SIZE_EXPAND_FILL); log->set_scroll_follow(true); log->add_theme_constant_override("line_separation", 2); dots = u->label(v, "", text, 17, DIM); dots->set_custom_minimum_size(Vector2(0, 20)); auto *f = memnew(HFlowContainer); f->add_theme_constant_override("h_separation", 6); f->add_theme_constant_override("v_separation", 6); v->add_child(f); chips = f;
	auto *g = memnew(HBoxContainer); g->add_theme_constant_override("separation", 8); v->add_child(g); in = memnew(Speech); in->set_placeholder(S("Напишите что угодно…")); in->set_max_length(240); in->set_h_size_flags(SIZE_EXPAND_FILL); in->set_keep_editing_on_text_submit(true); in->set_caret_blink_enabled(true); g->add_child(in); in->send = [this](const String &t) { if (call) call("say", t); }; in->esc = [this] { if (call) call("bye", Variant()); }; u->small(g, S("Сказать"), [this] { const String t = in->get_text().strip_edges(); if (t.is_empty()) return; in->clear(); if (call) call("say", t); take(); }, true)->set_focus_mode(FOCUS_NONE);
	auto *q = memnew(VBoxContainer); add_child(q); q->set_anchors_and_offsets_preset(PRESET_FULL_RECT); q->set_alignment(BoxContainer::ALIGNMENT_END); q->add_theme_constant_override("separation", 5); q->set_mouse_filter(MOUSE_FILTER_IGNORE); feed = q; for (auto &r : old) { r = rich(q, 19); r->set_fit_content(true); r->set_mouse_filter(MOUSE_FILTER_IGNORE); r->add_theme_constant_override("outline_size", 7); r->add_theme_color_override("font_outline_color", Color(.04f, .025f, .015f, .8f)); r->set_visible(false); } panel->set_visible(false);
}
String ChatBox::fmt(const Line &l) const { const String t = l.text.replace("[", "[lb]"), w = l.who.replace("[", "[lb]"); if (l.k == 0) return S("[b][color=#f3dca0]Вы:[/color][/b] ") + t; if (l.k == 2) return S("[color=#b59f7c]") + t + S("[/color]"); return S(l.by ? "[b][color=#b98f62]" : "[b][color=#eab070]") + w + S(":[/color][/b] ") + (l.by ? S("[color=#cfc0a2]") + t + S("[/color]") : t); }
void ChatBox::line(const Array &a) { Line l; const String k = a[1]; l.k = k == String("me") ? 0 : k == String("sys") ? 2 : 1; l.who = a[2]; l.text = a[3]; l.by = a.size() > 4 && double(a[4]) > 0; if (!L.empty()) log->append_text("\n"); L.push_back(l); log->append_text(fmt(l)); if (L.size() > 90) { L.pop_front(); log->remove_paragraph(0); } shown = 0; }
void ChatBox::set_chips(const Array &a) { last_chips = a; wipe(chips); chips_now.clear(); for (int i = 0; i < a.size() && i < 8; i++) { const String t = a[i]; chips_now.push_back(t); Tap *b = ui->small(chips, t, [this, t] { if (call) call("say", t); take(); }); b->add_theme_font_size_override("font_size", soft ? 19 : 17); b->set_custom_minimum_size(Vector2(0, soft ? 44 : 32)); b->set_focus_mode(FOCUS_NONE); b->set_clip_text(false); } }
/** С кем ещё можно поговорить. */
void ChatBox::people(const Array &a) { wipe(chips); const auto one = [&](const String &t, int i, bool on) { Tap *b = ui->small(chips, t, [this, i] { set_chips(last_chips); if (call) call("whom", i); take(); }, on); b->add_theme_font_size_override("font_size", soft ? 19 : 17); b->set_custom_minimum_size(Vector2(0, soft ? 44 : 32)); b->set_focus_mode(FOCUS_NONE); }; for (int i = 0; i < a.size(); i++) { const Array q = a[i]; one(q[1], int(double(q[0])), double(q[3]) > 0); } one(S("Сказать всем"), -1, false); }
void ChatBox::take(bool force) { if (!on || (soft && !force)) return; in->grab_focus(); in->edit(); if (focus) focus(); }
void ChatBox::look() { in->unedit(); in->release_focus(); if (focus) focus(); }
void ChatBox::cmd(const Array &a) {
	const String k = a[0]; if (k == String("on")) { on = true; panel->set_visible(true); feed->set_visible(false); take(); } else if (k == String("off")) { on = false; wait = false; panel->set_visible(false); feed->set_visible(true); in->unedit(); in->release_focus(); in->clear(); for (Line &l : L) l.t = std::max(l.t, 6.f); if (focus) focus(); } else if (k == String("focus")) take(); else if (k == String("clear")) { L.clear(); log->clear(); set_chips(Array()); for (auto *r : old) r->set_visible(false); }
	else if (k == String("head")) { name->set_text(a[1]); sub->set_text(a[2]); const String t = a[3]; tone = t == String("bad") ? RED : t == String("good") ? GREEN : GOLD; name->add_theme_color_override("font_color", tone); who = int(double(a[4])); } else if (k == String("sway")) { sway = 1.1f; sway_to = double(a[1]) > 0 ? 1 : -1; } else if (k == String("line")) line(a); else if (k == String("dots")) { wait = double(a[1]) > 0; dot_t = 0; } else if (k == String("chips")) set_chips(a[1]); else if (k == String("who")) people(a[1]);
}
void ChatBox::update(float dt) {
	const Vector2 V = ui->root->get_size(); if (soft) { // телефон: разговор слева во всю высоту, над клавиатурой; чужие слова — под часами
		const float kb = on ? ui->keyboard() : 0, w = on ? clampf(float(V.x) * .37f, 400, 600) : clampf(float(V.x) * .30f, 320, 460), y0 = on ? (kb > 0 ? 8.f : std::max(8.f, float(V.y) - 470)) : 100.f, h = on ? std::max(150.f, float(V.y) - kb - 10 - y0) : 170.f, x0 = 14 + ui->safe[0]; const Vector2 p(x0, y0), s(w, h); if (get_position() != p || get_size() != s) { set_anchors_preset(PRESET_TOP_LEFT); set_position(p); set_size(s); } chips->set_visible(h > 330); feed->set_alignment(BoxContainer::ALIGNMENT_BEGIN);
	}
	const float w = clampf(float(V.x) * .3f, 330, 450), h = clampf(float(V.y) * .48f, 250, 480); if (!soft && (w != W || h != H || get_size().x != w)) { W = w; H = h; set_anchors_preset(PRESET_BOTTOM_LEFT); set_offset(SIDE_LEFT, 18); set_offset(SIDE_RIGHT, 18 + w); set_offset(SIDE_TOP, -16 - h); set_offset(SIDE_BOTTOM, -16); }
	if (sway > 0) { sway -= dt; const float k = smooth(0, 1, sway); name->add_theme_color_override("font_color", tone.lerp(sway_to > 0 ? Color(.72f, 1, .56f) : Color(1, .42f, .32f), k)); }
	if (on) { dot_t += dt; dots->set_text(wait ? S("Думает") + String(".").repeat(1 + int(dot_t * 2.6f) % 3) : in->has_focus() ? String() : soft ? S("Нажмите на строку внизу, чтобы написать") : S("Enter — писать дальше, Esc — закончить")); panel->set_modulate(Color(1, 1, 1, in->has_focus() ? 1.f : .82f)); for (Line &l : L) l.t += dt; return; }
	const int n = int(L.size()); for (int i = 0; i < 3; i++) { const int j = n - 3 + i; RichTextLabel *r = old[i]; if (j < 0) { r->set_visible(false); continue; } Line &l = L[size_t(j)]; l.t += dt; const float a = satf((16 - l.t) / 1.5f); if (a <= 0) { r->set_visible(false); continue; } if (shown == 0) { r->clear(); r->append_text(fmt(l)); } r->set_visible(true); r->set_modulate(Color(1, 1, 1, a)); } shown = 1;
}

} // namespace five
