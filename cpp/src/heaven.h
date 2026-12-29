#pragma once
#include "flora.h"
#include <godot_cpp/classes/directional_light3d.hpp>
#include <godot_cpp/classes/image_texture3d.hpp>

// Небо: время, календарь, погода, солнце и луна, цвет воздуха, облака.

namespace five {

/** Время суток, календарь и погода. Всё считается из зерна и времени, поэтому сохранять погоду не нужно. */
struct Clock {
	int day = 0; double min = 8 * 60; float len = 30; uint32_t seed = 0; // len — сутки в настоящих минутах
	struct Zone { float rain = 1, often = 0, cold[2] = { 0, 1 }, ground[2] = { 0, 1 }, snowy = 0, dry = 0, autumn = 1, cover = 1, fog = .7f, mist = .8f, wind = .22f, sand = 0; } zone;
	struct Weather { float cover = .2f, rain = 0, snow = 0, sand = 0, fog = 0, wind = .3f, cold = 0, wet = 0, ground = 0, autumn = 0; float wx = .8f, wz = .6f; } w;
	void start(const std::string &s);
	/** Климат места по долям стран (порядок: Эстерхолд, Вальдмар, Тирнвальд, Сахрим, Лорентия). */
	void where(const float share[5]);
	double total() const { return day * 1440. + min; }
	void add(double m) { min += m; while (min >= 1440) { min -= 1440; day++; } while (min < 0) { min += 1440; day--; } }
	void tick(double dt) { add(dt * 1440. / (len * 60.)); }
	int season() const { return (((day % 28) + 28) % 28) / 7; }
	float year() const { double y = std::fmod(total() / 1440., 28.); if (y < 0) y += 28; return float(y / 28.); }
	float dec() const { return .36f * std::cos((year() - .125f) * 6.2831853f); }
	const Weather &weather();
	String sky() const, date() const, part() const, hhmm() const;
private:
	float noise(double t, int k) const, drop_at(double t) const;
};

/** Небо и свет: рассеяние считается заранее в небольшую картинку, шейдер только читает её. */
class Heaven {
public:
	Clock clock; bool frozen = false; float gloom = 0; // gloom — насколько пасмурно (0…1)
	Vector3 sun_dir{ 0, 1, 0 }, moon_dir{ 0, -1, 0 }; Color sun_col, zenith, horizon; float night = 0, day_k = 1, exposure = 1, pre = 1; bool narrow = false; /* телефонный рендер: выдержка до записи кадра */
	void setup(Node3D *parent, Jobs *jobs, const Ref<Shader> &sky, const Ref<Environment> &env, bool low);
	void update(double dt, const float share[5], const Vector3 &eye, float height);
	void steps(int n) { mat->set_shader_parameter("steps", n); } /* подробность облаков */
	void set_time(int day, float hour) { clock.day = day; clock.min = hour * 60.; force = true; }
	DirectionalLight3D *sun = nullptr, *moon = nullptr; Ref<ShaderMaterial> mat; Ref<Environment> env;
	float inside = 0; // 1 — игрок в помещении: глаз привыкает к темноте
	float dark = 0;	// 1 — в глубине пещеры
	Vector3 a_up{ .1f, .2f, .4f }, a_to{ .2f, .25f, .3f }, a_away{ .1f, .15f, .25f }; // свет неба сверху, со стороны солнца и напротив
	struct Force { float cover = -1, rain = -1, fog = -1, snow = -1; } fix; // для снимков
private:
	static constexpr int W = 96, H = 64; Jobs *jobs = nullptr; bool busy = false, force = true; Vector3 made{ 0, 0, 0 }; float haze_made = -1; Ref<ImageTexture> lut; float adapt = 1; bool first = true;
	struct Air { Vector3 s; float haze; std::vector<float> px; Color sun, zen, hor; Vector3 up, to, away; };
	static void scatter(Air &a); static Vector3 through(float y, float haze); static Vector3 light_from(const Vector3 &d, const Vector3 &s, float haze, Vector3 &ext, int n, int m);
	void apply(const Air &a); Ref<ImageTexture3D> clouds();
};

} // namespace five
