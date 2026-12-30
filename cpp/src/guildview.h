#pragma once
#include "hud.h"
#include <godot_cpp/classes/h_box_container.hpp>
#include <godot_cpp/classes/texture2d.hpp>

// Окно гильдии: доска с записками, стойка регистратора с карточкой героя, таблица рангов. Правила — у ума (src/soul/guild.js).

namespace five {

class GuildView : public Control {
	GDCLASS(GuildView, Control)
protected:
	static void _bind_methods() {}
public:
	std::function<void(const char *fn, const Variant &arg)> call; std::function<void()> focus; bool on = false; String kind;
	void build(Ui *u, const Brush *b); void show_vm(const Variant &v); void close(); void update(float dt); void _draw() override; void _gui_input(const Ref<InputEvent> &e) override; Ref<Texture2D> crest(const String &id) const { for (int i = 0; i < 3; i++) if (id == String(IDS[i])) return arms[i]; return Ref<Texture2D>(); }
	/** Для проверок: что в окне словами и где кнопки. */
	String told() const; Tap *find_button(const String &s) const;
private:
	static constexpr const char *IDS[3] = { "nail", "glove", "owl" }; Ui *ui = nullptr; const Brush *b = nullptr; Dictionary vm; Ref<Texture2D> arms[3]; Ref<StyleBoxFlat> wood, line, paper, shade, slot; HBoxContainer *acts = nullptr; Control *side = nullptr; std::vector<Rect2> notes; std::vector<float> turn; String pick; int hover = -1; bool sure = false; Rect2 box, x; Color tone; Vector2 was; float k = 0;
	String str(const char *key) const { return String(vm.get(key, "")); } Array list(const char *key) const { const Variant v = vm.get(key, Variant()); return v.get_type() == Variant::ARRAY ? Array(v) : Array(); }
	void layout(); void buttons(); void board(); void desk(); void ranks(); void seal(const Vector2 &c, float r, const String &s, const Color &col, float a = 1); void press(const String &k, const String &id = String()); void lines(const Ref<Font> &f, const Vector2 &p, const String &s, float w, int size, int n, const Color &c, HorizontalAlignment al = HORIZONTAL_ALIGNMENT_LEFT);
};

} // namespace five
