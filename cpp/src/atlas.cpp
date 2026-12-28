#include "atlas.h"
#include <godot_cpp/classes/input_event_mouse_button.hpp>
#include <godot_cpp/classes/input_event_mouse_motion.hpp>

namespace five {

static float gam(float v) { return v <= 0 ? 0.f : std::pow(v, 1 / 2.2f); }
void Atlas::prepare(Jobs &jobs) {
	auto im = std::make_shared<Ref<Image>>(); jobs.add([this, im] {
		constexpr int N = 1536; PackedByteArray b; b.resize(N * N * 3); uint8_t *q = b.ptrw(); const float st = HALF * 2 / N; std::vector<float> H(size_t(N) * N); for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) H[size_t(j) * N + i] = land->ground((i + .5) * st - HALF, (j + .5) * st - HALF);
		std::vector<float> D(H.size()), T(H.size()); for (size_t k = 0; k < H.size(); k++) D[k] = satf(-H[k] / 34.f); // глубина размыта: край карты моря не виден ступеньками
		for (int pass = 0; pass < 3; pass++) for (int ax = 0; ax < 2; ax++) { constexpr int W = 26; for (int j = 0; j < N; j++) { double s = 0; const auto at = [&](int i) -> float & { return ax ? D[size_t(i) * N + j] : D[size_t(j) * N + i]; }; for (int i = -W; i <= W; i++) s += at(std::max(0, i)); for (int i = 0; i < N; i++) { T[size_t(j) * N + i] = float(s / (2 * W + 1)); s += at(std::min(N - 1, i + W + 1)) - at(std::max(0, i - W)); } } for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) (ax ? D[size_t(i) * N + j] : D[size_t(j) * N + i]) = T[size_t(j) * N + i]; }
		for (int j = 0; j < N; j++) for (int i = 0; i < N; i++, q += 3) {
			const float h = H[size_t(j) * N + i], gx = (H[size_t(j) * N + std::min(N - 1, i + 1)] - H[size_t(j) * N + std::max(0, i - 1)]) / (2 * st), gz = (H[size_t(std::min(N - 1, j + 1)) * N + i] - H[size_t(std::max(0, j - 1)) * N + i]) / (2 * st); float r, g, bl;
			if (h < -.2f) { const float k = satf(.55f * std::pow(satf(-h / 34.f), .45f) + .75f * D[size_t(j) * N + i]); r = lerpf(.42f, .13f, k); g = lerpf(.60f, .27f, k); bl = lerpf(.62f, .38f, k); } else {
				float c[8] = {}; land->cover((i + .5) * st - HALF, (j + .5) * st - HALF, c); r = gam(c[0]) * 1.12f; g = gam(c[1]) * 1.12f; bl = gam(c[2]) * 1.12f; const float f = c[6]; r = lerpf(r, .22f, f * .72f); g = lerpf(g, .33f, f * .72f); bl = lerpf(bl, .17f, f * .72f); const float rk = satf(c[3]); r = lerpf(r, .52f, rk * .7f); g = lerpf(g, .49f, rk * .7f); bl = lerpf(bl, .45f, rk * .7f); const float sn = satf(c[5]); r = lerpf(r, .92f, sn); g = lerpf(g, .94f, sn); bl = lerpf(bl, .97f, sn);
				const Vector3 n = Vector3(-gx * 1.7f, 1, -gz * 1.7f).normalized(); const float s = n.dot(Vector3(-.5f, .7f, -.5f).normalized()), k = clampf(.42f + .78f * s, .35f, 1.25f); r *= k; g *= k; bl *= k; if (h < .8f) { r = lerpf(r, .80f, .35f); g = lerpf(g, .74f, .35f); bl = lerpf(bl, .55f, .35f); } } // тёплая бумага
			r = r * .93f + .05f; g = g * .92f + .045f; bl = bl * .86f + .035f; q[0] = uint8_t(satf(r) * 255); q[1] = uint8_t(satf(g) * 255); q[2] = uint8_t(satf(bl) * 255);
		}
		*im = Image::create_from_data(N, N, false, Image::FORMAT_RGB8, b); (*im)->generate_mipmaps();
	}, [this, im] { tex = ImageTexture::create_from_image(*im); queue_redraw(); }, 500.f);
	set_clip_contents(true); set_mouse_filter(MOUSE_FILTER_STOP); set_texture_filter(TEXTURE_FILTER_LINEAR_WITH_MIPMAPS);
}
struct Kind { const char *n; int tier; Color c; };
static Kind kind_of(const Town &t) { static const std::unordered_map<std::string, Kind> K = { { "city", { "Столица", 0, Color(1, .84f, .42f) } }, { "village", { "Деревня", 1, Color(.98f, .93f, .80f) } }, { "inn", { "Трактир", 2, Color(1, .74f, .42f) } }, { "post", { "Застава", 2, Color(.92f, .60f, .52f) } }, { "hamlet", { "Деревушка", 2, Color(.93f, .88f, .74f) } }, { "farm", { "Хутор", 3, Color(.86f, .86f, .62f) } }, { "hermit", { "Дом отшельника", 3, Color(.72f, .86f, .70f) } }, { "cave", { "Пещера", 2, Color(.66f, .66f, .72f) } }, { "ruin", { "Руины", 2, Color(.74f, .70f, .64f) } }, { "camp", { "Лагерь", 3, Color(1, .66f, .38f) } }, { "tower", { "Башня", 2, Color(.80f, .78f, .86f) } }, { "stones", { "Камни", 3, Color(.76f, .78f, .76f) } }, { "mine", { "Рудник", 2, Color(.82f, .68f, .50f) } }, { "fish", { "Рыбацкий домик", 3, Color(.62f, .82f, .90f) } }, { "wreck", { "Разбитый корабль", 3, Color(.68f, .74f, .80f) } }, { "spring", { "Источник", 3, Color(.60f, .86f, .92f) } }, { "mill", { "Мельница", 3, Color(.94f, .88f, .70f) } }, { "giant", { "Дерево-великан", 3, Color(.56f, .82f, .46f) } } }; const auto i = K.find(t.what.utf8().get_data()); static const Kind D{ "Место", 4, Color(.8f, .8f, .76f) }; return i == K.end() ? D : i->second; }
Town *Atlas::find(const Vector2 &p) const { Town *b = nullptr; float bd = 20; for (auto &t : towns->list) { if (t->file < 0) continue; const Kind k = kind_of(*t); if (k.tier > 1 && zoom < .032f * float(k.tier)) continue; const float d = (at(t->x, t->z) - p).length() - (k.tier == 0 ? 8 : 0); if (d < bd) { bd = d; b = t.get(); } } return b; }
void Atlas::scale(float k, const Vector2 &p) { const Vector2 o = p - get_size() * .5f; const double wx = cx + o.x / zoom, wz = cz + o.y / zoom; zoom = clampf(zoom * k, std::max(get_size().x, get_size().y) / (HALF * 2.4f), .9f); cx = wx - o.x / zoom; cz = wz - o.y / zoom; cx = std::max(-double(HALF), std::min(double(HALF), cx)); cz = std::max(-double(HALF), std::min(double(HALF), cz)); queue_redraw(); }
void Atlas::_gui_input(const Ref<InputEvent> &e) {
	const Ref<InputEventMouseButton> b = e; if (b.is_valid()) { if (b->get_button_index() == MOUSE_BUTTON_LEFT) { if (b->is_pressed()) { drag = true; dragged = 0; was = b->get_position(); } else { drag = false; if (dragged < 6) { pick = find(b->get_position()); if (on_pick) on_pick(pick); queue_redraw(); } } } else if (b->is_pressed() && b->get_button_index() == MOUSE_BUTTON_WHEEL_UP) scale(1.22f, b->get_position()); else if (b->is_pressed() && b->get_button_index() == MOUSE_BUTTON_WHEEL_DOWN) scale(1 / 1.22f, b->get_position()); accept_event(); return; }
	const Ref<InputEventMouseMotion> m = e; if (m.is_valid() && drag) { const Vector2 d = m->get_position() - was; was = m->get_position(); dragged += d.length(); cx -= d.x / zoom; cz -= d.y / zoom; scale(1, was); accept_event(); return; }
}
void Atlas::_draw() {
	const Vector2 sz = get_size(); draw_rect(Rect2(Vector2(), sz), Color(.171f, .293f, .362f)); if (tex.is_valid()) draw_texture_rect(tex, Rect2(at(-HALF, -HALF), Vector2(1, 1) * HALF * 2 * zoom), false); if (!towns) return;
	if (paint) { const Rect2 view(Vector2(-20, -20), sz + Vector2(40, 40)); for (const Paint::Road &r : paint->roads) { PackedVector2Array p; const float w = (r.way ? 2.6f : 1.5f) * clampf(zoom * 14, .55f, 1.6f); bool any = false; for (const Vector2 &q : r.p) { const Vector2 v = at(q.x, q.y); any = any || view.has_point(v); p.push_back(v); } if (any && p.size() > 1) draw_polyline(p, r.way ? Color(.90f, .78f, .52f, .95f) : Color(.80f, .68f, .46f, .8f), w, true); } }
	const auto label = [&](const Vector2 &p, const String &s, const Ref<Font> &f, int size, const Color &c) { const float w = f->get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x; const Vector2 q(std::round(p.x - w * .5f), std::round(p.y)); draw_string_outline(f, q, s, HORIZONTAL_ALIGNMENT_LEFT, -1, size, 6, Color(.09f, .06f, .04f, .85f)); draw_string(f, q, s, HORIZONTAL_ALIGNMENT_LEFT, -1, size, c); };
	for (int tier = 4; tier >= 0; tier--) for (auto &t : towns->list) {
		if (t->file < 0) continue; const Kind k = kind_of(*t); if (k.tier != tier || (tier > 1 && zoom < .032f * float(tier))) continue; const Vector2 p = at(t->x, t->z); if (p.x < -80 || p.y < -40 || p.x > sz.x + 80 || p.y > sz.y + 40) continue; const bool on = pick == t.get(); const float r = tier == 0 ? 8.f : tier == 1 ? 4.5f : 3.4f;
		if (tier == 0) { PackedVector2Array c; for (const Vector2 &v : { Vector2(-10, 7), Vector2(-12, -6), Vector2(-5, 0), Vector2(0, -10), Vector2(5, 0), Vector2(12, -6), Vector2(10, 7) }) c.push_back(p + v); draw_colored_polygon(c, on ? Color(1, .95f, .75f) : k.c); c.push_back(c[0]); draw_polyline(c, Color(.20f, .12f, .05f), 1.6f, true); } else { draw_circle(p, r + 1.6f, Color(.13f, .08f, .04f, .9f)); draw_circle(p, on ? r + .8f : r, on ? Color(1, .9f, .5f) : k.c); }
		if (tier == 0) label(p + Vector2(0, 28), t->name, text, 22, Color(1, .90f, .62f)); else if ((tier == 1 && zoom > .055f) || zoom > .12f || on) label(p + Vector2(0, 19), t->name.is_empty() ? S(k.n) : t->name, text, 15, Color(.97f, .92f, .82f));
	}
	{ const Vector2 p = at(px, pz), f(-std::sin(yaw), -std::cos(yaw)), s(-f.y, f.x); PackedVector2Array a; a.push_back(p + f * 13); a.push_back(p - f * 9 + s * 8); a.push_back(p - f * 4); a.push_back(p - f * 9 - s * 8); draw_colored_polygon(a, Color(.95f, .25f, .16f)); a.push_back(a[0]); draw_polyline(a, Color(1, .95f, .86f), 1.8f, true); }
	draw_rect(Rect2(Vector2(), sz), Color(.72f, .56f, .30f, .9f), false, 2);
}
/** Подпись места для карточки под картой. */
String kind_name(const Town &t) { return S(kind_of(t).n); }

} // namespace five
