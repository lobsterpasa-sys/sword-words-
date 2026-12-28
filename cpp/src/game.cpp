#include "game.h"
#include <godot_cpp/classes/os.hpp>
#include <godot_cpp/classes/scene_tree.hpp>
#include <godot_cpp/classes/time.hpp>
#include <godot_cpp/classes/viewport.hpp>
#include <godot_cpp/classes/viewport_texture.hpp>

namespace five {

void Game::_ready() {
	const PackedStringArray args = OS::get_singleton()->get_cmdline_user_args(); String data = "res://data"; const uint64_t t0 = Time::get_singleton()->get_ticks_msec();
	for (int i = 0; i < args.size(); i++) {
		if (args[i].begins_with("--data=")) data = args[i].substr(7);
		if (args[i].begins_with("--shots=")) { const PackedStringArray l = FileAccess::get_file_as_string(args[i].substr(8)).split("\n", false); int at = 10000; for (int k = 0; k < l.size(); k++) { const PackedStringArray w = l[k].split(" ", false); if (w.size() == 2 && w[0] == String("@")) { at = int(w[1].to_int()); continue; } if (w.size() < 8 || w[0].begins_with("#")) continue; Shot s; s.at = at; s.file = w[0]; s.pos = Vector3(w[1].to_float(), w[2].to_float(), w[3].to_float()); s.yaw = w[4].to_float(); s.pitch = w[5].to_float(); s.fov = w[6].to_float(); s.hour = w[7].to_float(); s.frames = w.size() > 8 ? int(w[8].to_int()) : 12; shots.push_back(s); } }
	}
	world = memnew(World); for (int i = 0; i < args.size(); i++) if (args[i] == String("--gi")) world->gi = true; add_child(world); world->setup(data);
	cam = memnew(Camera3D); cam->set_near(0.08f); cam->set_far(9000.f); cam->set_fov(70.f); add_child(cam); cam->make_current(); world->cam = cam;
	say("загрузка ", int64_t(Time::get_singleton()->get_ticks_msec() - t0), " мс"); if (!shots.empty()) aim(shots[0]);
}

/** Снимок: x z — в осях места, y — высота над землёй. */
void Game::aim(const Shot &s) {
	const Town *t = world->towns.by(s.at); const double X = s.pos.x + (t ? t->x : 0), Z = s.pos.z + (t ? t->z : 0); world->rebase(X, Z); const float gy = world->land.ground(X, Z); world->set_hour(s.hour); const Vector3 p(float(X - world->ox), gy + s.pos.y, float(Z - world->oz));
	cam->set_fov(s.fov); cam->set_position(p); cam->set_rotation(Vector3(s.pitch, s.yaw, 0)); wait = s.frames; int guard = 4000; const uint64_t t1 = Time::get_singleton()->get_ticks_msec();
	do { world->update(p, 0); world->jobs.flush(); world->update(p, 0); } while (!world->ready() && --guard > 0); say("место готово: ", int64_t(Time::get_singleton()->get_ticks_msec() - t1), " мс, проходов ", 4000 - guard);
}

void Game::_process(double dt) {
	if (!world) return; const uint64_t t0 = Time::get_singleton()->get_ticks_msec(); world->update(cam->get_position(), dt); if (!shots.empty()) { static uint64_t last = t0; say("  кадр ", int64_t(t0 - last), " мс, обновление ", int64_t(Time::get_singleton()->get_ticks_msec() - t0), " мс, деревьев ", world->flora.drawn); last = t0; }
	if (cur < shots.size() && --wait <= 0) {
		Ref<Image> im = get_viewport()->get_texture()->get_image(); if (im.is_valid()) { im->save_png(shots[cur].file); say("снимок ", shots[cur].file, "  треугольников ", int64_t(RenderingServer::get_singleton()->get_rendering_info(RenderingServer::RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))); }
		if (++cur < shots.size()) aim(shots[cur]); else get_tree()->quit();
	}
}

} // namespace five
