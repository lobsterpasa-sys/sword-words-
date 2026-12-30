#include "player.h"

namespace five {

static constexpr float WALK = 2.35f, RUN = 5.7f, SNEAK = 1.15f, SWIM = 1.7f;
static float turn(float a, float b) { float d = std::fmod(a - b, TAU_F); if (d > PI_F) d -= TAU_F; if (d < -PI_F) d += TAU_F; return d; }
void Player::place(double x, float y, double z, float yw, float p) { body.place(x, y, z); yaw = yw; pitch = p; sy = 0; seated = false; clm = false; seatk = 0; crouch = body.crouch = false; dip = 0; has_py = false; turn_t = 0; }
void Player::sit(double x, float y, double z, float yw) { back = { body.x, body.z, body.y }; seat = { x, z, y }; from = { body.x, body.z, body.y + eye }; seated = true; seatk = 0; crouch = body.crouch = false; turn_y = yw + PI_F; turn_p = -.05f; turn_t = .7f; body.vx = body.vz = 0; }
void Player::stand() { if (!seated) return; seated = false; body.place(back.x, back.y, back.z); sy = seat.y + .72f - (back.y + eye); has_py = false; }
void Player::climb(double x, float y, double z) { c0 = { body.x, body.z, body.y }; c1 = { x, z, y }; clm = true; ct = 0; cn = 0; cT = std::max(1.1f, std::fabs(y - body.y) / 2.6f); seated = false; crouch = body.crouch = false; body.vx = body.vz = 0; turn_t = 0; }

Body::Ev Player::update(float dt, const Wish &w, Camera3D *cam, double ox, double oz) {
	Body &b = body; t += dt; const float k = w.zoom ? .45f : 1.f; yaw += w.dx * k; pitch = clampf(pitch + w.dy * k, -1.45f, 1.45f); if (yaw > PI_F) yaw -= TAU_F; if (yaw < -PI_F) yaw += TAU_F; Body::Ev ev; const float moving = std::hypot(w.mx, w.mz);
	if (turn_t > 0) { turn_t -= dt; yaw += turn(turn_y, yaw) * (1 - std::exp(-6 * dt)); pitch = damp(pitch, turn_p, 6, dt); if (std::fabs(w.dx) + std::fabs(w.dy) > .01f) turn_t = 0; }
	if (clm) {
		const bool up = c1.y > c0.y; ct += dt; const float q = std::min(1.f, ct / cT), h = up ? smooth(.84f, 1, q) : smooth(0, .16f, q), y = lerpf(c0.y, c1.y + (up ? .05f : 0), up ? std::min(1.f, q / .88f) : std::max(0.f, (q - .12f) / .88f)); b.place(c0.x + (c1.x - c0.x) * h, y, c0.z + (c1.z - c0.z) * h); py = b.y; sy = 0; const int n = int(std::fabs(y - c0.y) / .45f); if (n != cn) { cn = n; if (on_step) on_step(ON_WOOD, .45f); } if (q >= 1) clm = false;
	} else if (seated) { seatk = std::min(1.f, seatk + dt * 2.2f); if (seatk >= 1 && (moving > .35f || w.jump || w.crouch)) stand(); }
	else {
		bool jump = w.jump; if (w.crouch) { if (crouch) { if (b.room_to_stand()) crouch = false; } else if (b.ground) crouch = true; } if (crouch && b.swim) crouch = false; if (jump && crouch) { jump = false; if (b.room_to_stand()) crouch = false; } b.crouch = crouch;
		const float sp = pace * (b.swim ? SWIM * (w.run ? 1.45f : 1) : crouch ? SNEAK : w.run && w.mz > -.3f ? RUN : WALK) * (b.deep > .4f && !b.swim ? .62f : 1), s = std::sin(yaw), c = std::cos(yaw), f = w.mz, r = w.mx * .92f; ev = b.step(dt, (-s * f + c * r) * sp, (-c * f - s * r) * sp, jump);
	}
	const float v = seated || clm ? 0 : b.speed; const bool g = b.ground && !seated && !clm; bobk = damp(bobk, g ? clampf(v / 5, 0, 1) : 0, 8, dt);
	if (g && v > .4f) { stepd += v * dt; walked += v * dt; const float L = v > 3.6f ? 2.35f : crouch ? 1.1f : 1.5f; bob += v * dt / L * PI_F; if (stepd > L * .5f) { stepd -= L * .5f; if (on_step) on_step(b.surface, v > 3.6f ? 1.f : crouch ? .25f : .6f); } } else if (b.swim && v > .5f) { stepd += v * dt; if (stepd > 1.6f) { stepd = 0; if (on_step) on_step(ON_WATER, .6f); } }
	if (ev.jumped && on_jump) on_jump(); if (ev.landed > .25f) { dip = std::max(dip, clampf(ev.landed * .075f, 0, .34f)); if (on_land) on_land(ev.landed, b.surface); if (ev.landed > 3.5f) shake = 1; } if (ev.splash > 0 && on_splash) on_splash(ev.splash);
	eye = damp(eye, (crouch ? BODY_CROUCH : BODY_STAND) - .13f, 9, dt); dip = damp(dip, 0, 7, dt); shake = damp(shake, 0, 5, dt); if (has_py && g && !crouch) { const float d = b.y - py; if (std::fabs(d) < .6f && std::fabs(d) > .004f) sy = clampf(sy - d, -.55f, .55f); } py = b.y; has_py = true; sy = damp(sy, 0, 11, dt);
	const float on = bob_on ? 1.f : 0.f, B = bobk * on, bx = std::cos(bob) * .032f * B, by = -std::fabs(std::sin(bob)) * .055f * B + std::sin(t * 1.4f) * .004f * on, c = std::cos(yaw), s = std::sin(yaw); double X = b.x + c * bx, Z = b.z - s * bx; float Y = b.y + eye + sy - dip + by - kneel;
	if (seated) { const float q = seatk, e = q * q * (3 - 2 * q); X = from.x + (seat.x - from.x) * e; Z = from.z + (seat.z - from.z) * e; Y = lerpf(from.y, seat.y + .72f, e); }
	const float sh = shake * .02f, tp = clampf(tipsy * .3f, 0, 1.4f); cam->set_position(Vector3(float(X - ox), Y, float(Z - oz))); roll = damp(roll, g ? -w.mx * .006f * (v / 3) * on : 0, 6, dt); cam->set_rotation(Vector3(pitch + std::sin(t * 47) * sh + std::sin(t * 1.13f) * .022f * tp, yaw + std::cos(t * 41) * sh + std::sin(t * .71f) * .035f * tp, roll + std::sin(t * .87f) * .045f * tp));
	const float want = base_fov * (w.zoom ? .42f : 1.f) + (v > 4 && !w.zoom ? 5.f : 0.f); fov = damp(fov, want, 8, dt); if (std::fabs(cam->get_fov() - fov) > .02f) cam->set_fov(fov); return ev;
}

} // namespace five
