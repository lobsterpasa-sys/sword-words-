#pragma once
#include "paint.h"
#include <godot_cpp/classes/control.hpp>
#include <godot_cpp/classes/font.hpp>
#include <godot_cpp/classes/input_event.hpp>

// Карта континента: рисуется из тех же высот и лесов, по которым ходит игрок.

namespace five {

/** Место, куда ведёт задание. */
struct Pointer { double x, z; String name; };

class Atlas : public Control {
	GDCLASS(Atlas, Control)
protected:
	static void _bind_methods() {}

public:
	static constexpr float HALF = 10240;
	const Land *land = nullptr; Towns *towns = nullptr; const Paint *paint = nullptr; Ref<Font> head, text; double px = 0, pz = 0; float yaw = 0; Town *pick = nullptr; const std::vector<Pointer> *goals = nullptr; bool spot_on = false, pin = false; double spot_x = 0, spot_z = 0, pin_x = 0, pin_z = 0; /* куда нажали; метка героя */ std::function<void(Town *)> on_pick;
	void prepare(Jobs &jobs); // нарисовать землю в чужом потоке
	void look(double x, double z, float zoom_) { cx = x; cz = z; zoom = zoom_; queue_redraw(); }
	void _draw() override;
	void _gui_input(const Ref<InputEvent> &e) override;
private:
	Ref<ImageTexture> tex; double cx = 0, cz = 0; float zoom = .05f; bool drag = false; float dragged = 0; Vector2 was; struct { int id = -1; Vector2 p; } two[2]; /* пальцы на карте */
	Vector2 at(double x, double z) const { return get_size() * .5f + Vector2(float((x - cx) * zoom), float((z - cz) * zoom)); }
	Town *find(const Vector2 &p) const; void scale(float k, const Vector2 &p);
};

} // namespace five
