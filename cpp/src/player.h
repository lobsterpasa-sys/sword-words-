#pragma once
#include "body.h"

// Герой от первого лица: шаг, бег, присед, прыжок, плавание, сидение, лестницы; камера с мягким покачиванием.

namespace five {

/** Чего хочет игрок в этом кадре: клавиатура, мышь, геймпад или пальцы — всё сводится сюда. */
struct Wish { float mx = 0, mz = 0, dx = 0, dy = 0; bool run = false, jump = false, crouch = false, zoom = false; };

class Player {
public:
	Body body; float yaw = 0, pitch = 0, eye = BODY_STAND - .13f, fov = 70, base_fov = 70; bool bob_on = true, crouch = false, seated = false; double walked = 0; float pace = 1, tipsy = 0, kneel = 0; /* насколько наклонился над делом */ // pace — усталость и голод замедляют; tipsy — земля качается
	std::function<void(int surface, float k)> on_step; std::function<void(float h, int surface)> on_land; std::function<void(float k)> on_splash; std::function<void()> on_jump;
	void place(double x, float y, double z, float yaw_, float pitch_ = 0);
	void sit(double x, float y, double z, float yaw_); void stand();
	void face(float yaw_, float pitch_) { turn_y = yaw_; turn_p = pitch_; turn_t = .55f; } // мягко повернуться
	void climb(double x, float y, double z); bool climbing() const { return clm; }
	Body::Ev update(float dt, const Wish &w, Camera3D *cam, double ox, double oz);
	Vector3 look() const { const float c = std::cos(pitch); return Vector3(-std::sin(yaw) * c, std::sin(pitch), -std::cos(yaw) * c); }
	float eye_y() const { return body.y + eye; }
private:
	float bob = 0, bobk = 0, dip = 0, sy = 0, shake = 0, roll = 0, stepd = 0, py = 0, seatk = 0, t = 0, turn_t = 0, turn_y = 0, turn_p = 0; bool has_py = false, clm = false;
	struct P { double x = 0, z = 0; float y = 0; } seat, back, from, c0, c1; float ct = 0, cT = 1; int cn = 0;
};

} // namespace five
