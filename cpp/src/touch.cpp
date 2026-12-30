#include "touch.h"
#include <godot_cpp/classes/h_box_container.hpp>
#include <godot_cpp/classes/image.hpp>
#include <godot_cpp/classes/image_texture.hpp>

namespace five {

/** Имя, радиус, рисунок (контур 24×24), срабатывает ли от касания, можно ли спрятать. */
static const struct { const char *id, *name, *path; float r; bool now, hide; } P[Touch::PARTS] = {
	{ "stick", "Джойстик", "", 96, true, false }, { "use", "Главное дело", "", 60, true, true }, { "alt", "Второе дело", "M7 8l-4 4 4 4M17 8l4 4-4 4M10.500 12h.01M13.500 12h.01", 42, true, true }, { "jump", "Прыжок", "M12 20V6M6 11l6-6 6 6", 50, true, true }, { "crouch", "Присесть", "M12 4v14M6 13l6 6 6-6", 40, true, true },
	{ "torch", "Факел", "M12 21.500l-1.400-7h2.800zM9.200 14.500h5.600M12 11.800c-3-.8-4-3.600-1.900-6 .3 1.300.9 1.900 1.700 2.300.8-1.700.5-3.500-.3-5.100 3.300 1 5.700 6.400.5 8.800z", 38, false, true }, { "chat", "Разговор", "M4 5h16v11h-9l-4.500 4V16H4zM8 9.200h8M8 12.200h5", 38, false, true }, { "item", "Вещь в руке", "M12 4v9M8.500 9.500L12 13l3.500-3.500M4 13v6h16v-6", 42, false, true }, { "belt", "Пояс", "", 0, false, false },
	{ "map", "Карта", "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14", 31, false, true }, { "book", "Журнал", "M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13", 31, false, true }, { "wait", "Подождать", "M7 4h10M7 20h10M8 4c0 5 8 5 8 8s-8 3-8 8M16 4c0 5-8 5-8 8s8 3 8 8", 31, false, true }, { "menu", "Меню", "M4 6h16M4 12h16M4 18h16", 31, false, false },
};
static const char *ACT[Touch::PICS] = { "M8 12V6a1.500 1.500 0 013 0v5V4.500a1.500 1.500 0 013 0V11V6a1.500 1.500 0 013 0v8c0 4-2 6-5.500 6S7 18 5 14.500C4 12.500 6 11.500 8 14", "M4 5h16v11h-9l-4.500 4V16H4zM8 9.200h8M8 12.200h5", "M6 21V4.500C8 3 16 3 18 4.500V21M4 21h16M14.800 12.500h.01", "M12 21v-8M8 21l4-8 4 8M12 13V8M7 9l5 2 5-2M12 3.500a1.800 1.800 0 100 3.600 1.800 1.800 0 000-3.600", "M12 3v9M8.500 8.500L12 12l3.500-3.500M4 13c1 5 4 7 8 7s7-2 8-7", "M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7zM12 9a3 3 0 100 6 3 3 0 000-6" };
static Ref<Texture2D> draw_icon(const char *path) {
	if (!*path) return Ref<Texture2D>(); Ref<Image> im; im.instantiate(); const String s = String("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" width=\"24\" height=\"24\" fill=\"none\" stroke=\"#ffffff\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"") + String(path) + String("\"/></svg>"); if (im->load_svg_from_string(s, 5) != OK || im->is_empty()) return Ref<Texture2D>(); im->generate_mipmaps(); return ImageTexture::create_from_image(im);
}

/** Раскладка «как сделали мы» — для больших пальцев обеих рук. */
Touch::Place Touch::base(int p) {
	switch (p) { case STICK: return { 0, 1, 168, -176 }; case USE: return { 1, 1, -128, -246 }; case ALT: return { 1, 1, -262, -222 }; case JUMP: return { 1, 1, -92, -106 }; case CROUCH: return { 1, 1, -204, -92 }; case ITEM: return { 1, 1, -230, -342 }; case TORCH: return { 1, 1, -72, -372 }; case CHAT: return { 0, 1, 70, -372 }; case BELT: return { .5f, 1, 0, 0 }; case MENU: return { 1, 0, -50, 48 }; case MAP: return { 1, 0, -126, 48 }; case BOOK: return { 1, 0, -202, 48 }; case WAIT: return { 1, 0, -278, 48 }; default: return Place(); }
}
void Touch::reset() { for (int i = 0; i < PARTS; i++) lay[i] = base(i); }
void Touch::mirror() { for (Place &q : lay) if (&q != &lay[BELT] && q.ay > 0) { /* верхний ряд остаётся: слева часы */ q.ax = 1 - q.ax; q.x = -q.x; } }
String Touch::pack() const { String s; for (int i = 0; i < PARTS; i++) { const Place &q = lay[i]; s += String(P[i].id) + " " + String::num(q.ax, 1) + " " + String::num(q.ay, 1) + " " + String::num(q.x, 0) + " " + String::num(q.y, 0) + " " + String::num(q.s, 2) + " " + itos(q.off) + ";"; } return s; }
void Touch::load(const String &s) {
	reset(); const PackedStringArray a = s.split(";", false); const auto edge = [](float v) { return v < .25f ? 0.f : v > .75f ? 1.f : .5f; }; for (int k = 0; k < a.size(); k++) { const PackedStringArray w = a[k].split(" ", false); if (w.size() < 7) continue; for (int i = 0; i < PARTS; i++) if (w[0] == String(P[i].id)) { Place &q = lay[i]; q.ax = edge(w[1].to_float()); q.ay = edge(w[2].to_float()); q.x = clampf(w[3].to_float(), -3000, 3000); q.y = clampf(w[4].to_float(), -3000, 3000); q.s = clampf(w[5].to_float(), .5f, 2); q.off = P[i].hide && w[6].to_int() > 0; } }
}

float Touch::rad(int p) const { return P[p].r * lay[p].s * size; }
/** Середина части на экране: целиком в пределах видимого, мимо выреза камеры. */
Vector2 Touch::pos(int p) const {
	const Vector2 V = get_size(); const Place &q = lay[p]; const float k = std::max(.8f, size), a = ui->safe[0], b = float(V.x) - ui->safe[1]; Vector2 c(a + (b - a) * q.ax + q.x * k, float(V.y) * q.ay + q.y * k); const float r = p == BELT ? 0 : rad(p) + 6; c.x = clampf(float(c.x), a + r, std::max(a + r, b - r)); c.y = clampf(float(c.y), r, std::max(r, float(V.y) - r)); return c;
}
bool Touch::shown(int p) const { if (editing) return true; if (lay[p].off) return false; if (talk && (p == STICK || p == CHAT || p == USE || p == ALT)) return false; if (p == ALT) return !alt.is_empty(); if (p == ITEM) return belt && belt->sel >= 0 && !belt->cells[belt->sel].id.empty(); return true; }
int Touch::hit(const Vector2 &p) const {
	int best = -1; float bd = 1e9f; for (int i = 0; i < PARTS; i++) { if (i == BELT || !shown(i)) continue; const float d = float(p.distance_to(pos(i))), r = rad(i); if (d < r + (i == STICK ? 40 : 14) && d - r < bd) { bd = d - r; best = i; } } if (best >= 0) return best; if (belt && belt->is_visible()) for (int i = 0; i < 9; i++) if (belt->at(i).grow(4).has_point(p)) return BELT; return -1;
}

void Touch::build(Ui *u, Belt *b) {
	ui = u; belt = b; reset(); set_mouse_filter(MOUSE_FILTER_IGNORE); for (int i = 0; i < PARTS; i++) icon[i] = draw_icon(P[i].path); for (int i = 0; i < PICS; i++) act_pic[i] = draw_icon(ACT[i]); plate = flat(Color(.08f, .05f, .03f, .78f), Color(.55f, .42f, .24f, .8f), 1, 12, 0, 0); pill = flat(Color(.24f, .165f, .10f, .92f), Color(.78f, .62f, .34f, .95f), 2, 22, 0, 0); pill_on = flat(Color(.46f, .31f, .15f, .95f), GOLD, 2, 22, 0, 0);
	// ---------- окошко расстановки
	bar = memnew(PanelContainer); add_child(bar); bar->add_theme_stylebox_override("panel", flat(WOOD, EDGE, 2, 12, 18, 12)); bar->set_visible(false); auto *v = memnew(VBoxContainer); v->add_theme_constant_override("separation", 8); bar->add_child(v); cap = u->label(v, "", u->text, 21, CREAM); cap->set_horizontal_alignment(HORIZONTAL_ALIGNMENT_CENTER); auto *h = memnew(HBoxContainer); h->add_theme_constant_override("separation", 8); v->add_child(h);
	const auto grow = [this](float k) { if (cur >= 0) { lay[cur].s = clampf(lay[cur].s * k, .5f, 2); place_belt(); words(); queue_redraw(); } }; u->small(h, S("Меньше"), [grow] { grow(1 / 1.1f); }); u->small(h, S("Больше"), [grow] { grow(1.1f); }); hide_ = u->small(h, S("Спрятать"), [this] { if (cur >= 0 && P[cur].hide) { lay[cur].off = !lay[cur].off; words(); queue_redraw(); } }); u->small(h, S("Для левши"), [this] { mirror(); place_belt(); queue_redraw(); }); u->small(h, S("Как было"), [this] { reset(); cur = -1; place_belt(); words(); queue_redraw(); }); u->small(h, S("Готово"), [this] { edit(false); }, true); for (int i = 0; i < h->get_child_count(); i++) if (auto *q = Object::cast_to<Control>(h->get_child(i))) q->set_focus_mode(FOCUS_NONE);
}
void Touch::words() { if (cur < 0) cap->set_text(S("Нажмите на кнопку и передвиньте её пальцем")); else cap->set_text(S(P[cur].name) + S("  ·  ") + itos(int(std::round(lay[cur].s * 100))) + S(" %") + (lay[cur].off ? S("  ·  спрятано") : String())); hide_->set_text(cur >= 0 && lay[cur].off ? S("Показать") : S("Спрятать")); hide_->set_disabled(cur < 0 || !P[cur].hide); }
void Touch::edit(bool on) { lift(); editing = on; cur = -1; bar->set_visible(on); words(); queue_redraw(); if (!on && done) done(); }
/** Поставить часть серединой в точку: сама выберет, от какого края считать. */
void Touch::put(int p, const Vector2 &c) {
	const Vector2 V = get_size(); const float k = std::max(.8f, size), a = ui->safe[0], w = float(V.x) - ui->safe[1] - a, h = float(V.y), x = float(c.x) - a, y = float(c.y); const auto third = [](float v, float L) { return v < L * .36f ? 0.f : v > L * .64f ? 1.f : .5f; }; Place &q = lay[p]; q.ax = third(x, w); q.ay = p == BELT ? (y > h * .5f ? 1.f : 0.f) : third(y, h); q.x = (x - w * q.ax) / k; q.y = (y - h * q.ay) / k; if (p == BELT) place_belt();
}
/** Пояс: место, размер. Середина пояса — его нижний край. */
void Touch::place_belt() {
	if (!belt) return; const Vector2 V = get_size(); belt->k = lay[BELT].s * size; const float w = belt->width() * .5f, h = belt->height(), a = std::max(ui->safe[0] + 8, talk && lay[BELT].ay > 0 ? wide + 12 : 0.f), b = float(V.x) - ui->safe[1] - 8; Vector2 c = pos(BELT); if (lay[BELT].ay == 0) c.y = std::max(float(c.y), h + 6); c.x = b - a > w * 2 ? clampf(float(c.x), a + w, b - w) : (a + b) / 2; c.y = clampf(float(c.y), h, float(V.y)); belt->shift = Vector2(c.x - V.x * .5f, c.y - V.y); belt->queue_redraw();
}

// ---------- пальцы ----------
void Touch::lift() { F.clear(); mx = mz = 0; run = zoom = false; look = Vector2(); pinch = 0; queue_redraw(); }
bool Touch::event(const Ref<InputEvent> &e) {
	const Ref<InputEventScreenTouch> t = e; const Ref<InputEventScreenDrag> d = e; if (t.is_null() && d.is_null()) return false; if (!is_visible_in_tree()) { if (!F.empty()) lift(); return false; }
	if (editing) { // двигаем части
		if (t.is_valid()) { const Vector2 p = t->get_position(); if (!t->is_pressed()) { const bool was = !F.empty(); F.clear(); return was; } if (bar->get_rect().has_point(p)) return false; const int i = hit(p); if (i < 0) return true; cur = i; Finger f; f.id = t->get_index(); f.part = i; F.assign(1, f); grab = p - (i == BELT ? get_size() * Vector2(.5f, 1) + belt->shift : pos(i)); words(); queue_redraw(); return true; }
		if (F.empty() || F[0].id != d->get_index()) return !F.empty(); put(F[0].part, d->get_position() - grab); queue_redraw(); return true;
	}
	if (t.is_valid()) {
		const Vector2 p = t->get_position(); const int id = t->get_index(); if (t->is_pressed()) {
			if (!live || (taken && taken(p))) return false; Finger f; f.id = id; f.from = f.at = p; for (int i = 0; i < 2; i++) if (pills[i].size.x > 0 && pills[i].grow(6).has_point(p)) { f.part = i ? ALT : USE; f.dead = true; glow[f.part] = 1; F.push_back(f); if (tap) tap(f.part, false); return true; }
			f.part = hit(p); if (f.part < 0 && shown(STICK)) { const Vector2 V = get_size(); const bool left = lay[STICK].ax < .75f; if ((left ? p.x < V.x * .4f : p.x > V.x * .6f) && p.y > V.y * .3f) f.part = STICK; } if (f.part == STICK) { for (const Finger &q : F) if (q.part == STICK) f.part = -1; }
			if (f.part == STICK) { const float r = rad(STICK) * .72f; const Vector2 V = get_size(); hub = Vector2(clampf(float(p.x), r + ui->safe[0], float(V.x) - r - ui->safe[1]), clampf(float(p.y), r, float(V.y) - r)); knob = Vector2(); } else if (f.part == BELT) { for (int i = 0; i < 9; i++) if (belt->at(i).grow(4).has_point(p)) f.cell = i; } else if (f.part >= 0) { glow[f.part] = 1; if (P[f.part].now) { f.dead = true; if (tap) tap(f.part, false); } }
			F.push_back(f); queue_redraw(); return true;
		}
		for (size_t i = 0; i < F.size(); i++) if (F[i].id == id) {
			const Finger f = F[i]; F.erase(F.begin() + i); if (f.part == STICK) { mx = mz = 0; run = false; knob = Vector2(); } else if (!live || t->is_canceled()) {} else if (f.part == BELT) { if (!f.far && f.cell >= 0 && cell) cell(f.cell); } else if (f.part >= 0) { if (!f.dead && !f.far && !f.held && tap) tap(f.part, false); } else if (!f.far && f.t < .28f && point) point(p); int n = 0; for (const Finger &q : F) n += q.part < 0; if (n < 2) { pinch = 0; } if (!n) zoom = false; queue_redraw(); return true;
		} return false;
	}
	for (Finger &f : F) if (f.id == d->get_index()) {
		const Vector2 p = d->get_position(), was = f.at; f.at = p; if (f.part == STICK) { const float R = rad(STICK) * .72f; Vector2 v = p - hub; const float l = float(v.length()), k = clampf((l / R - .14f) / .72f, 0, 1); if (l > .5f) v /= l; mx = float(v.x) * k; mz = -float(v.y) * k; run = l > R * 1.22f && mz > -.3f; knob = v * std::min(l, R); if (l > R * 2.1f) hub = p - v * R * 2.1f; /* круг тянется за пальцем */ queue_redraw(); return true; }
		if (!f.far && p.distance_to(f.from) > (f.part < 0 ? 9 : 24)) f.far = true; if (f.part == BELT) return true; int n = 0; Vector2 q[2]; if (f.part < 0) for (const Finger &g : F) if (g.part < 0 && n < 2) q[n++] = g.at; if (n == 2) { const float l = float(q[0].distance_to(q[1])); if (pinch <= 0) pinch = l; else if (l > pinch * 1.25f) zoom = true; else if (l < pinch * .85f) { zoom = false; pinch = l; } } if (f.far) look += p - was; return true;
	} return false;
}
void Touch::update(float dt) {
	if (const double q = double(get_size().x) * 10000 + get_size().y + size + ui->safe[0] * .01 + (talk ? wide * 1e8 : 0); belt && seen != q) { seen = q; place_belt(); queue_redraw(); } if (!live && !F.empty() && !editing) lift(); bool on = false; for (float &g : glow) if (g > 0) { g = std::max(0.f, g - dt * 4.5f); on = true; } for (Finger &f : F) { f.t += dt; if (f.part == ITEM && !f.far && !f.held && f.t > .55f) { f.held = true; if (tap) tap(ITEM, true); } if (f.part > STICK && f.part != BELT) { glow[f.part] = std::max(glow[f.part], .6f); on = true; } }
	if (editing) { const Vector2 V = get_size(), m = bar->get_combined_minimum_size(); bar->set_size(m); bar->set_position(Vector2((V.x - m.x) / 2, V.y * .32f)); } if (on || is_visible_in_tree()) queue_redraw();
}

// ---------- рисунок ----------
void Touch::round(int p, const Vector2 &c, float r, float a, bool on) {
	const float g = glow[p]; draw_circle(c, r, on ? Color(.42f, .29f, .12f, .66f * a) : Color(.07f + .30f * g, .045f + .20f * g, .03f + .07f * g, (.50f + .25f * g) * a), true, -1, true); draw_circle(c, r - 1, on ? Color(1, .84f, .46f, .95f * a) : Color(.95f, .86f, .64f, (.55f + .4f * g) * a), false, 2, true);
	const Ref<Texture2D> &t = p == USE ? act_pic[act.is_empty() ? HAND : pic] : icon[p]; if (t.is_valid()) { const float s = r * 1.14f; draw_texture_rect(t, Rect2(c - Vector2(s, s) / 2, Vector2(s, s)), false, Color(1, .95f, .84f, (.88f + .12f * g) * a)); }
}
/** Что можно сделать: подпись и две кнопки над поясом. */
void Touch::prompt(float a) {
	pills[0] = pills[1] = Rect2(); if ((act.is_empty() && title.is_empty()) || talk) return; const String T[2] = { act, alt }; const Ref<Texture2D> I[2] = { act_pic[pic], icon[ALT] }; float w[2] = { 0, 0 }; const int F_ = 23; for (int i = 0; i < 2; i++) if (!T[i].is_empty()) w[i] = float(ui->bold->get_string_size(T[i], HORIZONTAL_ALIGNMENT_LEFT, -1, F_).x) + 66; const float tw = title.is_empty() ? 0 : float(ui->text->get_string_size(title, HORIZONTAL_ALIGNMENT_LEFT, -1, 19).x), W = std::max(w[0] + w[1] + (w[1] > 0 ? 10 : 0), tw) + 24, H = (act.is_empty() ? 0 : 46) + 20 + (title.is_empty() ? 0 : 24), x = float(get_size().x + belt->shift.x * 0 - W) * .5f, y = (lay[BELT].ay > 0 ? float(get_size().y + belt->shift.y) - belt->height() : float(get_size().y) - 20) - H - 10;
	draw_style_box(plate, Rect2(x, y, W, H)); float X = x + (W - w[0] - w[1] - (w[1] > 0 ? 10 : 0)) * .5f, Y = y + 10; if (!title.is_empty()) { draw_string(ui->text, Vector2(x + (W - tw) * .5f, y + 25), title, HORIZONTAL_ALIGNMENT_LEFT, -1, 19, Color(DIM.r, DIM.g, DIM.b, a)); Y += 24; }
	for (int i = 0; i < 2; i++) if (w[i] > 0) { pills[i] = Rect2(X, Y, w[i], 46); draw_style_box(glow[i ? ALT : USE] > .2f ? pill_on : pill, pills[i]); if (I[i].is_valid()) draw_texture_rect(I[i], Rect2(X + 14, Y + 10, 26, 26), false, GOLD); draw_string(ui->bold, Vector2(X + 48, Y + 31), T[i], HORIZONTAL_ALIGNMENT_LEFT, -1, F_, CREAM); X += w[i] + 10; }
}
void Touch::_draw() {
	if (!ui || (!live && !editing)) { pills[0] = pills[1] = Rect2(); return; } if (editing) draw_rect(Rect2(Vector2(), get_size()), Color(.02f, .013f, .008f, .45f)); const float A = editing ? 1 : dim;
	for (int i = 0; i < PARTS; i++) {
		if (i == BELT) { if (editing) { const Rect2 a = belt->at(0), b = belt->at(8); draw_rect(Rect2(a.position - Vector2(6, 24), b.position + b.size - a.position + Vector2(12, 30)), cur == BELT ? GOLD : Color(.95f, .86f, .64f, .5f), false, 2); } continue; } if (!shown(i)) continue; const float a = A * (lay[i].off ? .35f : 1.f), r = rad(i); Vector2 c = pos(i);
		if (i == STICK) { bool on = false; for (const Finger &f : F) on = on || (f.part == STICK && !editing); const float R = r * .72f; if (on) c = hub; draw_circle(c, R, Color(.07f, .045f, .03f, (on ? .42f : .30f) * a), true, -1, true); draw_circle(c, R, run && on ? Color(1, .84f, .46f, .95f * a) : Color(.95f, .86f, .64f, (on ? .75f : .45f) * a), false, 2, true); if (on) draw_circle(c, R * 1.22f, Color(.95f, .86f, .64f, .16f * a), false, 1.5f, true); draw_circle(c + (on ? knob : Vector2()), R * .42f, Color(.95f, .86f, .64f, (on ? .62f : .34f) * a), true, -1, true); }
		else if (i == ITEM && !editing) { round(i, c, r, a * .9f, false); const Cell &q = belt->cells[belt->sel]; const float s = r * 1.36f; draw_circle(c, r * .8f, Color(.07f, .045f, .03f, .55f * a), true, -1, true); belt->b->icons->draw(this, q.id, q.c, Rect2(c - Vector2(s, s) / 2, Vector2(s, s)), Color(1, 1, 1, .95f * a)); } else round(i, c, r, a * (i == USE && act.is_empty() && !editing ? .55f : 1.f), (i == TORCH && lit) || (i == CROUCH && low) || (editing && i == cur));
	}
	if (!editing) prompt(A);
}

} // namespace five
