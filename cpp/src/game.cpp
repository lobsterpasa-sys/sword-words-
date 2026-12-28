#include "game.h"
#include "vis.h"
#include <godot_cpp/classes/audio_server.hpp>
#include <godot_cpp/classes/audio_stream_wav.hpp>
#include <godot_cpp/classes/class_db_singleton.hpp>
#include <godot_cpp/classes/dir_access.hpp>
#include <godot_cpp/classes/display_server.hpp>
#include <godot_cpp/classes/engine.hpp>
#include <godot_cpp/classes/input.hpp>
#include <godot_cpp/classes/input_event_key.hpp>
#include <godot_cpp/classes/input_event_mouse_button.hpp>
#include <godot_cpp/classes/input_event_mouse_motion.hpp>
#include <godot_cpp/classes/json.hpp>
#include <godot_cpp/classes/os.hpp>
#include <godot_cpp/classes/scene_tree.hpp>
#include <godot_cpp/classes/time.hpp>
#include <godot_cpp/classes/viewport.hpp>
#include <godot_cpp/classes/viewport_texture.hpp>
#include <godot_cpp/classes/window.hpp>

namespace five {

static const char *LANDS[5] = { "Эстерхолд", "Вальдмар", "Тирнвальд", "Сахрим", "Лорентия" };
static uint64_t now() { return Time::get_singleton()->get_ticks_msec(); }

void Game::_ready() {
	args = OS::get_singleton()->get_cmdline_user_args(); String bake_to, only; for (int i = 0; i < args.size(); i++) { const String a = args[i]; if (a.begins_with("--data=")) data = a.substr(7); if (a.begins_with("--shots=")) read_shots(a.substr(8)); if (a.begins_with("--walk=")) walk = FileAccess::get_file_as_string(a.substr(7)); if (a.begins_with("--bake-vis=")) { bake_to = a.substr(11); only = i + 1 < args.size() ? args[i + 1] : String(); } }
	const uint64_t t0 = now(); if (!FileAccess::file_exists(data + S("/world.json"))) { const String d = OS::get_singleton()->get_executable_path().get_base_dir() + S("/data"); if (FileAccess::file_exists(d + S("/world.json"))) data = d; }
	if (!bake_to.is_empty() || !shots.empty()) { // без меню: съёмка и расчёт света
		world = memnew(World); for (int i = 0; i < args.size(); i++) { if (args[i] == String("--gi")) world->gi = true; if (args[i].begins_with("--quality=")) prefs.real = int(args[i].substr(10).to_int()); } add_child(world); world->setup(data); if (!bake_to.is_empty()) { bake(bake_to, only); get_tree()->quit(); return; }
		cam = memnew(Camera3D); cam->set_near(.08f); cam->set_far(9000.f); add_child(cam); cam->make_current(); world->cam = cam; quality(prefs.real); say("загрузка ", int64_t(now() - t0), " мс"); phase = SHOTS; aim_shot(shots[0]); return;
	}
	prefs.load(); world = memnew(World); ui = memnew(Ui); add_child(ui); ui->build(&prefs, &world->towns, &world->land, &world->paint); ui->show_screen(Ui::LOAD); ui->loading(S("Просыпается мир…"), .05f); ui->fade(0, .3f);
	ui->on_new = [this] { start_new(); }; ui->on_resume = [this] { if (Goal g; restore(g)) go(g, S("Возвращаемся…")); else start_new(); }; ui->on_quit = [this] { save(); get_tree()->quit(); }; ui->on_title = [this] { save(); Goal g; g.title = true; go(g, S("До встречи")); }; ui->on_prefs = [this] { apply(false); };
	ui->on_travel = [this](Town *t) { if (phase == TITLE) return; save(); Goal g; g.town = t->id; g.x = t->x; g.z = t->z; go(g, S("Дорога: ") + (t->name.is_empty() ? kind_name(*t) : t->name)); };
	get_tree()->set_auto_accept_quit(false); apply(true);
}
void Game::_notification(int what) { if (what == NOTIFICATION_WM_CLOSE_REQUEST) { save(); if (is_inside_tree()) get_tree()->quit(); } else if (what == NOTIFICATION_WM_WINDOW_FOCUS_OUT && phase == PLAY && ui && ui->screen == Ui::PLAY && walk.is_empty()) { ui->show_screen(Ui::PAUSE); capture(false); } }

// ---------- настройки и качество ----------
void Game::apply(bool first) {
	DisplayServer *d = DisplayServer::get_singleton(); static int full = -1; if (int(prefs.full) != full && walk.is_empty()) { full = prefs.full; if (!(first && !prefs.full)) d->window_set_mode(prefs.full ? DisplayServer::WINDOW_MODE_FULLSCREEN : DisplayServer::WINDOW_MODE_WINDOWED); } d->window_set_vsync_mode(prefs.vsync ? DisplayServer::VSYNC_ENABLED : DisplayServer::VSYNC_DISABLED);
	snd.volumes(prefs.volume, prefs.music, .9f, .95f); me.base_fov = prefs.fov; me.bob_on = prefs.bob; world->heaven.clock.len = prefs.day; if (!first) prefs.save(); if (cam) quality(prefs.real);
}
/** 0 — слабые компьютеры, 3 — мощные. */
void Game::quality(int q) {
	Viewport *v = get_viewport(); const float K = prefs.view; static const float SC[4] = { .67f, .85f, 1, 1 }; v->set_scaling_3d_mode(q < 2 ? Viewport::SCALING_3D_MODE_FSR : Viewport::SCALING_3D_MODE_BILINEAR); v->set_scaling_3d_scale(SC[q]); v->set_msaa_3d(q == 0 ? Viewport::MSAA_DISABLED : q == 3 ? Viewport::MSAA_4X : Viewport::MSAA_2X); v->set_screen_space_aa(q == 0 ? Viewport::SCREEN_SPACE_AA_FXAA : Viewport::SCREEN_SPACE_AA_DISABLED);
	RenderingServer *rs = RenderingServer::get_singleton(); static const int SH[4] = { 2048, 3072, 4096, 6144 }; rs->directional_shadow_atlas_set_size(SH[q], true); rs->directional_soft_shadow_filter_set_quality(q == 0 ? RenderingServer::SHADOW_QUALITY_SOFT_LOW : q == 3 ? RenderingServer::SHADOW_QUALITY_SOFT_HIGH : RenderingServer::SHADOW_QUALITY_SOFT_MEDIUM); v->set_positional_shadow_atlas_size(q == 0 ? 1024 : q == 1 ? 2048 : 4096);
	Environment *e = world->env.ptr(); e->set_ssao_enabled(q > 0); e->set_ssil_enabled(q == 3); e->set_glow_enabled(true); static const float SD[4] = { 95, 170, 300, 420 }; world->heaven.sun->set_param(Light3D::PARAM_SHADOW_MAX_DISTANCE, SD[q]); world->heaven.sun->set_shadow_mode(q < 1 ? DirectionalLight3D::SHADOW_PARALLEL_2_SPLITS : DirectionalLight3D::SHADOW_PARALLEL_4_SPLITS);
	static const int LN[4] = { 5, 8, 12, 16 }, LS[4] = { 0, 1, 2, 4 }; world->glow.set_slots(LN[q], LS[q]); static const float GR[4] = { 48, 75, 110, 140 }, GD[4] = { .35f, .65f, 1, 1.25f }, FK[4] = { .62f, .8f, 1, 1.25f }; world->grass.set_view(GR[q] * K, GD[q]); Flora &f = world->flora; f.set_view(FK[q] * K); static const float VW[4] = { 3500, 5000, 7000, 9000 }; world->land.set_view(VW[q], q < 1 ? 1.5f : q < 2 ? 1.75f : 2.f); world->towns.detail = q < 1 ? 80.f : q < 2 ? 105.f : 130.f;
}
void Game::measure(float dt) {
	acc += dt; frames++; if (acc < .5) return; fps = float(frames / acc); acc = 0; frames = 0; if (ui) { if (prefs.stats) { RenderingServer *rs = RenderingServer::get_singleton(); ui->stats(itos(int(fps + .5f)) + S(" кадров/с   ") + itos(int64_t(rs->get_rendering_info(RenderingServer::RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME) / 1000)) + S(" тыс. треуг.   ") + itos(int64_t(rs->get_rendering_info(RenderingServer::RENDERING_INFO_VIDEO_MEM_USED) / 1048576)) + S(" МБ")); } else ui->stats(String()); }
	if (prefs.quality < 0 && phase == PLAY && walk.is_empty()) { slow = fps < 33 ? slow + .5f : std::max(0.f, slow - .25f); if (slow > 5 && prefs.real > 0) { slow = 0; prefs.real--; quality(prefs.real); prefs.save(); ui->toast(S("Картинка стала проще, чтобы игра шла ровнее. Поменять можно в настройках.")); } }
}
void Game::capture(bool on) { if (walk.is_empty()) Input::get_singleton()->set_mouse_mode(on ? Input::MOUSE_MODE_CAPTURED : Input::MOUSE_MODE_VISIBLE); }

// ---------- переходы ----------
void Game::go(const Goal &g, const String &what) { goal = g; cap = what; phase = LOADING; busy_t = 0; shown_k = 0; ui->show_screen(Ui::LOAD); ui->loading(what, .05f); ui->fade(0, .15f); capture(false); if (goal.title) { const Town *t = world->towns.by(10000); goal.x = t->x + 46; goal.z = t->z + 236; } world->rebase(goal.x, goal.z); }
/** Где поставить героя: на улице, где просторно, лицом к середине. */
bool Game::spawn_near(Town &t, Goal &g) {
	static const float CAP[5][3] = { { 3.4f, 191, .085f }, { 1.5f, 190, .02f }, { -231, 1e9f, -1.52f }, { 3, -200, PI_F - .05f }, { 196, 36, PI_F / 2 } }; const Paint::Snap sn = world->paint.snap(); Body &b = me.body; float best = -1e9f; bool ok = false; const bool city = t.id >= 10000; const float *c = city ? CAP[t.id - 10000] : nullptr; const float R = city ? 14.f : std::max(9.f, t.r + 4);
	for (int k = 0; k < 420; k++) {
		const float a = k * 2.39996f, r = R * std::sqrt(k / 420.f); float lx = std::cos(a) * r, lz = std::sin(a) * r; if (city) { lx += c[0]; lz = c[1] > 1e8f ? lz * 3 : lz + c[1]; } const double x = t.x + lx, z = t.z + lz; const float y = world->land.ground(x, z); if (y < .4f) continue; b.x = x; b.z = z; b.y = y; b.gather(); bool solid = false; const float f = b.support(x, z, y + 1.2f, &solid); if (solid && f > y + .25f) continue; int open = 0; for (int q = 0; q < 8; q++) { const double X = x + std::cos(q * .7854) * 1.6, Z = z + std::sin(q * .7854) * 1.6; if (b.clear(x, y + 1.1f, z, X, y + 1.1f, Z)) open++; } if (open < 7) continue; float p[4]; sn.sample(x, z, p);
		const float s = std::max({ p[0], p[1], p[2] }) * 3 - (city ? r * .12f : std::fabs(r - R * .62f) * .05f); if (s > best) { best = s; g.x = x; g.z = z; g.y = f > -1e8f ? f : y; g.yaw = city ? c[2] : std::atan2(float(x - t.x), float(z - t.z)); g.pitch = 0; ok = true; }
	}
	return ok;
}
void Game::start_new() { world->heaven.clock.day = 0; world->heaven.clock.min = 8 * 60; world->heaven.set_time(0, 8); Goal g; const Town *t = world->towns.by(10000); g.town = t->id; g.x = t->x; g.z = t->z + 190; started = true; go(g, S("Начинается дорога…")); }
void Game::arrive() {
	if (goal.title) { phase = TITLE; ui->has_save = FileAccess::file_exists("user://save.json"); title_t = 0; world->heaven.frozen = false; ui->show_screen(Ui::TITLE); ui->fade(1, .001f); ui->update(1, false); ui->fade(0, 1.2f); capture(false); return; }
	Town *t = goal.town >= 0 ? world->towns.by(goal.town) : nullptr; if (t && !goal.exact) spawn_near(*t, goal); const float gy = goal.y > -1e8f ? goal.y : world->land.ground(goal.x, goal.z); me.place(goal.x, gy, goal.z, goal.yaw, goal.pitch); phase = PLAY; started = true; place_was = -1; world->heaven.frozen = false; ui->show_screen(Ui::PLAY); ui->fade(1, .001f); ui->update(1, false); ui->fade(0, .9f); capture(true); save_t = 0; hit_jump = hit_use = hit_crouch = false; std::fill(keys, keys + 8, false);
}
void Game::title_view(float dt) { title_t += dt; const Town *t = world->towns.by(10000); const double a = .16 * std::sin(title_t * .05), x = t->x + 46 + 26 * std::sin(title_t * .04), z = t->z + 236; const float y = world->land.ground(x, z) + 8; cam->set_position(Vector3(float(x - world->ox), y, float(z - world->oz))); cam->set_rotation(Vector3(.045f, float(std::atan2(x - t->x, z - t->z + 40) + a), 0)); cam->set_fov(58); }

void Game::save() {
	if (!started || !walk.is_empty() || phase == BOOT) return; const Body &b = me.body; Dictionary d; d["v"] = 1; d["x"] = b.x; d["y"] = b.y; d["z"] = b.z; d["yaw"] = me.yaw; d["pitch"] = me.pitch; d["day"] = world->heaven.clock.day; d["min"] = world->heaven.clock.min; d["walked"] = me.walked; Ref<FileAccess> f = FileAccess::open("user://save.new", FileAccess::WRITE); if (f.is_null()) return; f->store_string(JSON::stringify(d)); f->close(); f.unref(); Ref<DirAccess> dir = DirAccess::open("user://"); if (dir.is_valid()) { if (dir->file_exists("save.json")) dir->remove("save.json"); dir->rename("save.new", "save.json"); }
}
bool Game::restore(Goal &g) {
	if (!FileAccess::file_exists("user://save.json")) return false; const Variant v = JSON::parse_string(FileAccess::get_file_as_string("user://save.json")); if (v.get_type() != Variant::DICTIONARY) return false; const Dictionary d = v; if (!d.has("x")) return false; g.x = d["x"]; g.y = float(d["y"]); g.z = d["z"]; g.yaw = float(d.get("yaw", 0)); g.pitch = float(d.get("pitch", 0)); g.exact = true; me.walked = double(d.get("walked", 0)); world->heaven.set_time(int(d.get("day", 0)), float(double(d.get("min", 480)) / 60.)); return true;
}

// ---------- кадр ----------
void Game::_process(double dt_) {
	const float dt = float(std::min(dt_, .1)); if (phase == SHOTS) { shoot(); return; } if (!ui) return; ui->update(float(std::min(dt_, .3)), aim.kind != 0); measure(float(dt_)); ticks++;
	switch (phase) {
		case BOOT: if (ticks > 3) { phase = SETUP; ticks = 0; } break;
		case SETUP: {
			const uint64_t t0 = now(); add_child(world); world->setup(data); cam = memnew(Camera3D); cam->set_near(.08f); cam->set_far(9000.f); cam->set_fov(prefs.fov); add_child(cam); cam->make_current(); world->cam = cam; me.body.towns = &world->towns; me.body.land = &world->land; me.body.flora = &world->flora; me.body.paint = &world->paint; quality(prefs.real); ui->atlas->prepare(world->jobs); snd.setup(this, data); snd.volumes(prefs.volume, prefs.music, .9f, .95f); Tap::click = [this] { snd.play("click", .8f); }; me.on_step = [this](int s, float k) { snd.step(s, k, world->heaven.clock.w.ground); }; me.on_land = [this](float h, int s) { snd.step(s, 1, world->heaven.clock.w.ground); if (h > 1) snd.play("land", clampf(h * .14f, .15f, .6f)); }; me.on_jump = [this] { snd.play("jump", .35f); }; me.on_splash = [this](float k) { snd.play("splash", clampf(k * .6f, .25f, .8f)); };
			world->towns.on_gate = [this](Town &t, Gate &g) { snd.at("gate", t.x + g.p.x, g.p.y + 3, t.z + g.p.z, .8f, 8, 95); }; say("загрузка ", int64_t(now() - t0), " мс"); world->heaven.clock.len = prefs.day; world->heaven.set_time(0, 8.6f); Goal g; if (walk.is_empty()) { g.title = true; go(g, S("Просыпается мир…")); } else walk_test(0);
		} break;
		case LOADING: {
			const Vector3 p(float(goal.x - world->ox), world->land.ground(goal.x, goal.z) + 1.7f, float(goal.z - world->oz)); cam->set_position(p); if (goal.title) title_view(0); const uint64_t t0 = now(); do { world->update(cam->get_position(), 0); } while (now() - t0 < 24 && !world->ready()); busy_t += float(dt_); const int left = world->jobs.left(); shown_k = std::max(shown_k, satf(1.f - left / 160.f) * .9f); ui->loading(cap, std::max(.08f, shown_k)); if ((world->ready() && left == 0 && busy_t > .25f) || busy_t > 45) arrive();
		} break;
		case TITLE: world->update(cam->get_position(), dt); title_view(dt); hear(dt); break;
		case PLAY: play(dt); break; default: break;
	}
}
void Game::play(float dt) {
	if (!walk.is_empty()) walk_test(dt); const bool live = ui->screen == Ui::PLAY; Input *in = Input::get_singleton(); wish.mx = wish.mz = wish.dx = wish.dy = 0; wish.jump = wish.crouch = false;
	if (live) { wish.mx = float(keys[3]) - float(keys[1]); wish.mz = float(keys[0]) - float(keys[2]); const float l = std::hypot(wish.mx, wish.mz); if (l > 1) { wish.mx /= l; wish.mz /= l; } wish.run = keys[4]; wish.zoom = keys[5]; wish.jump = hit_jump; wish.crouch = hit_crouch; const float k = .0021f * prefs.sens; wish.dx = -float(mouse.x) * k; wish.dy = -float(mouse.y) * k * (prefs.invert ? -1 : 1); } (void)in; mouse = Vector2(); hit_jump = hit_crouch = false;
	const bool frozen = ui->screen == Ui::PAUSE || ui->screen == Ui::SETTINGS || ui->screen == Ui::MAP; world->heaven.frozen = frozen; if (!frozen) { float left = dt; while (left > 1e-5f) { const float h = std::min(left, 1.f / 40); me.update(h, wish, cam, world->ox, world->oz); wish.dx = wish.dy = 0; wish.jump = wish.crouch = false; left -= h; } }
	if (std::fabs(me.body.x - world->ox) > 900 || std::fabs(me.body.z - world->oz) > 900) { world->rebase(me.body.x, me.body.z); me.update(0, Wish(), cam, world->ox, world->oz); } { const double m = world->heaven.clock.min; world->towns.gates_open = m >= 300 && m < 1320; } world->update(cam->get_position(), frozen ? 0 : dt); hear(dt); { Tags *g = ui->tags; if (g->t > 0) { g->t -= dt; g->cam = cam; g->ox = world->ox; g->oz = world->oz; g->queue_redraw(); } }
	aim_t -= dt; if (live && aim_t <= 0) { aim_t = .07f; aim = find(); ui->prompt(aim.title, aim.main); } if (hit_use) { hit_use = false; if (live) use(); }
	{ const Clock &c = world->heaven.clock; ui->clock(c.hhmm(), c.date(), c.sky()); Town *h = nullptr; for (auto &t : world->towns.list) if (t->state == 2 && std::hypot(t->x - me.body.x, t->z - me.body.z) < t->r + 6) h = t.get(); const int id = h ? h->id : -1; if (id != place_was) { place_was = id; if (h && !h->name.is_empty()) ui->place(h->name, kind_name(*h) + S(" · ") + S(LANDS[std::max(0, std::min(4, h->realm))])); } }
	ui->atlas->px = me.body.x; ui->atlas->pz = me.body.z; ui->atlas->yaw = me.yaw; save_t += dt; if (save_t > 25) { save_t = 0; save(); }
}

// ---------- что перед глазами ----------
Game::Aim Game::find() {
	Aim best; if (me.climbing()) return best; if (me.seated) { best.kind = 3; best.main = S("Встать"); return best; } Town *t = world->towns.here; if (!t || !t->d) return best; const Vector3 f = me.look(); const float lx = float(me.body.x - t->x), lz = float(me.body.z - t->z), ey = me.eye_y(); float bs = 1e9f;
	const auto score = [&](float x, float y, float z, float R, float cone, float bias) { const Vector3 d(x - lx, y - ey, z - lz); const float l = d.length(); if (l > R) return -1.f; const float a = std::acos(clampf(l > .05f ? d.dot(f) / l : 1, -1, 1)); return a > cone + std::max(0.f, 1.1f - l) * .6f ? -1.f : a * 1.7f + l * .32f + bias + 1; };
	const auto sees = [&](float x, float y, float z, const Solid *skip = nullptr) { return me.body.clear(me.body.x, ey, me.body.z, t->x + x, y, t->z + z, skip); };
	const auto door = [&](Door &d) { if (d.hidden || std::fabs(d.cx - lx) > 3.4f || std::fabs(d.cz - lz) > 3.4f || std::fabs(d.y - me.body.y) > 1.6f) return; float X = d.cx, Z = d.cz; const bool on = d.open > .5f; if (on && !d.twin) { X = (d.x + std::cos(d.yaw + d.a) * d.w * .7f + d.cx) / 2; Z = (d.z - std::sin(d.yaw + d.a) * d.w * .7f + d.cz) / 2; } const float s = score(X, d.y + std::min(1.25f, d.h * .6f), Z, d.twin ? 3.3f : 2.5f, d.twin ? .75f : .62f, on ? .45f : 0); if (s < 0 || s >= bs) return; if (!on && !sees(X + (lx - X) * .2f, d.y + 1.3f, Z + (lz - Z) * .2f, d.solid >= 0 ? &t->col.list[d.solid] : nullptr)) return; bs = s; best = Aim(); best.kind = 1; best.t = t; best.d = &d; best.title = on ? String() : d.title; best.main = on ? S("Закрыть дверь") : S("Открыть дверь"); };
	const auto act = [&](const Act &a) { if (std::fabs(a.p.y - me.body.y) > 2.6f || !can(a)) return; const bool sit = a.type == String("sit"); const float s = score(a.p.x, a.p.y + (sit ? .05f : .1f), a.p.z, a.R > 0 ? a.R : 2.3f, sit ? .6f : .62f, sit ? .28f : .05f); if (s < 0 || s >= bs) return; if (!sees(a.p.x + (lx - a.p.x) * .25f, std::max(float(a.p.y) + .5f, me.body.y + .7f), a.p.z + (lz - a.p.z) * .25f)) return; bs = s; best = Aim(); best.kind = 2; best.t = t; best.a = &a; best.title = a.title; best.main = a.label.is_empty() ? S("Посмотреть") : a.label; };
	for (Gate &g : t->d->gates) if (g.a < .5f && std::fabs(g.p.y - me.body.y) < 3) { const RectR r(g.p.x, g.p.z, g.w, .3f, g.r); if (r.dist(lx, lz) > 2.6f) continue; const float s = score(clampf(lx, g.p.x - g.w, g.p.x + g.w), ey, clampf(lz, g.p.z - g.w, g.p.z + g.w), 5, 1.2f, .3f); if (s < 0 || s >= bs) continue; bs = s; best = Aim(); best.kind = 4; best.t = t; best.g = &g; best.title = S("Ворота закрыты до пяти утра"); best.main = S("Позвать стражу"); }
	for (Door &d : t->d->doors) door(d); for (Room &r : t->d->rooms) if (r.state == 2) { for (Door &d : r.doors) door(d); for (const Act &a : r.acts) act(a); } for (const Act &a : t->d->acts) act(a); return best;
}
void Game::use() {
	aim = find(); aim_t = 0; if (aim.kind == 3) { me.stand(); snd.play("cloth", .4f); return; } if (aim.kind == 4) { aim.g->hold = 14; ui->toast(S("«Кто там на ночь глядя? Проходите живее!» Решётка поднимается")); return; } if (aim.kind == 2) { perform(*aim.t, *aim.a); return; } if (aim.kind != 1) return;
	Door &d = *aim.d; const bool on = d.open < .5f; if (!on) { const float lx = float(me.body.x - aim.t->x), lz = float(me.body.z - aim.t->z); if (RectR(d.cx, d.cz, d.w * .5f + .12f, .34f, d.yaw).contains(lx, lz)) { ui->toast(S("Отойдите из проёма")); return; } }
	world->towns.swing(*aim.t, d, on); if (d.twin) for (Door &q : aim.t->d->doors) if (q.id == d.twin) world->towns.swing(*aim.t, q, on); snd.at(on ? "door" : "shut", aim.t->x + d.cx, d.y + 1.2f, aim.t->z + d.cz, d.w > 1.3f ? .95f : .75f, 2.6f, 42, d.w > 1.3f ? .84f : 1.f);
}

void Game::_input(const Ref<InputEvent> &e) {
	if (phase != PLAY && phase != TITLE) return; const Ref<InputEventMouseMotion> m = e; if (m.is_valid()) { if (Input::get_singleton()->get_mouse_mode() == Input::MOUSE_MODE_CAPTURED) mouse += m->get_relative(); return; }
	const Ref<InputEventMouseButton> b = e; if (b.is_valid()) { if (phase == PLAY && ui->screen == Ui::PLAY) { if (b->get_button_index() == MOUSE_BUTTON_RIGHT) keys[5] = b->is_pressed(); if (b->is_pressed() && b->get_button_index() == MOUSE_BUTTON_LEFT) { if (Input::get_singleton()->get_mouse_mode() != Input::MOUSE_MODE_CAPTURED) capture(true); else hit_use = true; } } return; }
	const Ref<InputEventKey> k = e; if (k.is_null() || k->is_echo()) return; const bool on = k->is_pressed(); const Key c = k->get_physical_keycode();
	switch (c) { case KEY_W: case KEY_UP: keys[0] = on; break; case KEY_A: case KEY_LEFT: keys[1] = on; break; case KEY_S: case KEY_DOWN: keys[2] = on; break; case KEY_D: case KEY_RIGHT: keys[3] = on; break; case KEY_SHIFT: keys[4] = on; break; default: break; } if (!on) return;
	if (c == KEY_ESCAPE) { ui->back(); capture(ui->screen == Ui::PLAY && phase == PLAY); return; } if (phase != PLAY) return; if (c == KEY_M) { if (ui->screen == Ui::MAP) ui->back(); else if (ui->screen == Ui::PLAY) ui->show_screen(Ui::MAP); capture(ui->screen == Ui::PLAY); return; } if (c == KEY_F3) { prefs.stats = !prefs.stats; return; } if (ui->screen == Ui::READ && c == KEY_E) { ui->back(); capture(true); return; } if (ui->screen != Ui::PLAY) return;
	if (c == KEY_SPACE) hit_jump = true; else if (c == KEY_C || c == KEY_CTRL) hit_crouch = true; else if (c == KEY_E) hit_use = true; else if (c == KEY_F) { world->glow.torch_on = !world->glow.torch_on; snd.play(world->glow.torch_on ? "torch" : "torchx", .6f); ui->toast(world->glow.torch_on ? S("Факел зажжён") : S("Факел погашен")); }
}

// ---------- проверки ----------
void Game::read_shots(const String &path) { const PackedStringArray l = FileAccess::get_file_as_string(path).split("\n", false); int at = 10000; for (int k = 0; k < l.size(); k++) { const PackedStringArray w = l[k].split(" ", false); if (w.size() == 2 && w[0] == String("@")) { at = int(w[1].to_int()); continue; } if (w.size() < 8 || w[0].begins_with("#")) continue; Shot s; s.at = at; s.file = w[0]; s.pos = Vector3(w[1].to_float(), w[2].to_float(), w[3].to_float()); s.yaw = w[4].to_float(); s.pitch = w[5].to_float(); s.fov = w[6].to_float(); s.hour = w[7].to_float(); s.frames = w.size() > 8 ? int(w[8].to_int()) : 12; shots.push_back(s); } }
/** Снимок: x z — в осях места, y — высота над землёй (больше 1000 — над уровнем моря, минус 2000). */
void Game::aim_shot(const Shot &s) {
	const Town *t = world->towns.by(s.at); const double X = s.pos.x + (t ? t->x : 0), Z = s.pos.z + (t ? t->z : 0); world->rebase(X, Z); const float gy = world->land.ground(X, Z); Heaven &H = world->heaven; const int day = int(s.hour / 100); H.set_time(day, std::fmod(s.hour, 100.f)); const Vector3 p(float(X - world->ox), s.pos.y > 1000 ? s.pos.y - 2000 : gy + s.pos.y, float(Z - world->oz)); for (int i = 0; i < args.size(); i++) { if (args[i].begins_with("--rain=")) H.fix.rain = args[i].substr(7).to_float(); if (args[i].begins_with("--cover=")) H.fix.cover = args[i].substr(8).to_float(); if (args[i].begins_with("--fog=")) H.fix.fog = args[i].substr(6).to_float(); if (args[i].begins_with("--snow=")) H.fix.snow = args[i].substr(7).to_float(); }
	cam->set_fov(s.fov); cam->set_position(p); cam->set_rotation(Vector3(s.pitch, s.yaw, 0)); wait = s.frames; int guard = 4000; const uint64_t t1 = now(); do { world->update(p, 0); world->jobs.flush(); world->update(p, 0); } while (!world->ready() && --guard > 0); for (int i = 0; i < 3; i++) { world->update(p, 0); world->jobs.flush(); } say("место готово: ", int64_t(now() - t1), " мс, проходов ", 4000 - guard, world->towns.inside ? S(", в помещении") : String());
}
void Game::shoot() {
	const uint64_t t0 = now(); static uint64_t last = t0; world->update(cam->get_position(), .02); say("  кадр ", int64_t(t0 - last), " мс, обновление ", int64_t(now() - t0), " мс, деревьев ", world->flora.drawn); last = t0; if (cur >= shots.size() || --wait > 0) return;
	const Ref<Image> im = get_viewport()->get_texture()->get_image(); if (im.is_valid()) { im->save_png(shots[cur].file); say("снимок ", shots[cur].file, "  треугольников ", int64_t(RenderingServer::get_singleton()->get_rendering_info(RenderingServer::RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))); } if (++cur < shots.size()) aim_shot(shots[cur]); else get_tree()->quit();
}
/** Встать перед каждой дверью, открыть, войти, выйти. Печатает двери, через которые пройти не вышло. */
void Game::doors_test(bool rooms) {
	Town *t = world->towns.here; if (!t || !t->d) { oops("проверка дверей: места рядом нет"); return; } const float H = 1.f / 40; const auto settle = [&] { for (int i = 0; i < 3; i++) { world->update(Vector3(float(me.body.x - world->ox), me.eye_y(), float(me.body.z - world->oz)), 0); world->jobs.flush(); } };
	const auto walk = [&](float sec, float yaw, bool door) { Wish w; w.mz = 1; const double x0 = me.body.x, z0 = me.body.z; me.yaw = yaw; for (float q = 0; q < sec; q += H) { me.update(H, w, cam, world->ox, world->oz); if (int(q / H) % 8 == 0) world->update(Vector3(float(me.body.x - world->ox), me.eye_y(), float(me.body.z - world->oz)), H * 8); } (void)door; return float(std::hypot(me.body.x - x0, me.body.z - z0)); };
	int n = 0, bad = 0, in = 0, far = 0; std::vector<int> ids; for (size_t i = 0; i < t->d->doors.size(); i++) if (!t->d->doors[i].hidden && std::hypot(t->d->doors[i].cx, t->d->doors[i].cz) < 460) ids.push_back(int(i));
	for (int i : ids) {
		n++; Door &d = t->d->doors[i]; const float s = std::sin(d.yaw), c = std::cos(d.yaw); const double X = t->x + d.cx, Z = t->z + d.cz; me.place(X + s * 1.35, d.y + .06f, Z + c * 1.35, d.yaw); settle(); Wish still; for (int k = 0; k < 12; k++) me.update(H, still, cam, world->ox, world->oz); const float y0 = me.body.y; const String nm = (d.title.is_empty() ? S("дверь") : d.title) + S(" (") + String::num(d.cx, 1) + S(", ") + String::num(d.cz, 1) + S(")"); String why;
		if (std::fabs(y0 - d.y) > 1.3f) why = S("перед дверью нет опоры: ") + String::num(y0 - d.y, 2) + S(" м"); aim = find(); if (why.is_empty() && (aim.kind != 1 || aim.d != &d) && !d.twin) why = S("не видна в прицеле, видно: ") + S(aim.kind == 1 ? "другая дверь" : aim.kind == 2 ? "вещь" : "ничего"); if (d.open < .5f) { world->towns.swing(*t, d, true); if (d.twin) for (Door &q : t->d->doors) if (q.id == d.twin) world->towns.swing(*t, q, true); }
		const float go = walk(1.7f, d.yaw, true); if (why.is_empty() && go < 2.f) why = S("не прошёл внутрь: ") + String::num(go, 2) + S(" м"); settle(); const Room *r = world->towns.inside; if (r) in++; else if (why.is_empty()) far++; if (rooms && r) { const float back = walk(1.6f, d.yaw + PI_F, true); if (why.is_empty() && back < 1.9f) why = S("не вышел обратно: ") + String::num(back, 2) + S(" м"); } if (d.open > .5f) { me.body.y -= 50; world->towns.swing(*t, d, false); if (d.twin) for (Door &q : t->d->doors) if (q.id == d.twin) world->towns.swing(*t, q, false); for (int k = 0; k < 10; k++) world->update(Vector3(float(X + s * 3 - world->ox), d.y, float(Z + c * 3 - world->oz)), .1); } if (!why.is_empty()) { bad++; say("  ✗ ", nm, " — ", why); }
		if (!why.is_empty() && go < 2.f) { me.place(X + s * 1.35, d.y + .06f, Z + c * 1.35, d.yaw); world->towns.swing(*t, d, true); settle(); walk(1.7f, d.yaw, true); const float lx = float(me.body.x - t->x), lz = float(me.body.z - t->z); say("      встал: вдоль ", String::num((lx - d.cx) * s + (lz - d.cz) * c, 2), ", вбок ", String::num((lx - d.cx) * c - (lz - d.cz) * s, 2), ", выше порога на ", String::num(me.body.y - d.y, 2), ", начал с ", String::num(y0 - d.y, 2)); t->col.near(lx, lz, .42f, [&](Solid &q) { if (!q.off && q.y1 > me.body.y + .47f && q.y0 < me.body.y + 1.7f) say("        мешает: вид ", q.t, " центр ", String::num(q.q.x - d.cx, 2), " ", String::num(q.q.z - d.cz, 2), " размер ", String::num(q.q.hx, 2), "×", String::num(q.q.hz, 2), " высоты ", String::num(q.y0 - me.body.y, 2), "…", String::num(q.y1 - me.body.y, 2), " хозяин ", q.owner); }); world->towns.swing(*t, d, false); }
	}
	say(t->name, ": дверей ", n, ", вошёл в комнату ", in, ", за дверью не комната ", far, ", трудных ", bad);
}
/** Приказы, по одному в строке: at <место> | pos x z yaw | look x z | walk сек | run сек | use | turn рад | wait сек | hour ч | shot файл | key имя | say. Время — игровое, шаг ровный. */
void Game::walk_test(float dt) {
	RenderingServer *rs = RenderingServer::get_singleton(); if (snap > 0) { if (--snap) return; const Ref<Image> im = get_viewport()->get_texture()->get_image(); const String to = walk.split("\n", false)[walk_i - 1].split(" ", false)[1]; if (im.is_valid()) im->save_png(to); say("снимок ", to, "  треугольников ", int64_t(rs->get_rendering_info(RenderingServer::RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))); } rs->set_render_loop_enabled(false); // между снимками не рисуем: программная картинка очень медленная
	const PackedStringArray L = walk.split("\n", false); if (walk_t > 0) { walk_t -= dt; if (walk_t > 0) return; std::fill(keys, keys + 8, false); }
	while (walk_i < L.size()) {
		const PackedStringArray w = L[walk_i].split(" ", false); walk_i++; if (w.is_empty() || w[0].begins_with("#")) continue; const String c = w[0]; const auto num = [&](int i) { return i < w.size() ? double(w[i].to_float()) : 0.; }; Town *t = world->towns.here;
		if (c == String("at")) { Goal g; g.town = int(num(1)); const Town *q = world->towns.by(g.town); g.x = q->x; g.z = q->z; go(g, S("Проверка")); return; } if (c == String("pos")) { Goal g; const Town *q = world->towns.by(goal.town); g = goal; g.exact = true; g.x = (q ? q->x : 0) + num(1); g.z = (q ? q->z : 0) + num(2); g.y = w.size() > 4 ? float(num(4)) : -1e9f; g.yaw = float(num(3)); me.place(g.x, g.y > -1e8f ? g.y : world->land.ground(g.x, g.z), g.z, g.yaw); continue; }
		if (c == String("look") && t) { const double dx = t->x + num(1) - me.body.x, dz = t->z + num(2) - me.body.z; me.yaw = float(std::atan2(-dx, -dz)); me.pitch = float(num(3)); aim_t = 0; walk_t = .1f; return; } if (c == String("turn")) { me.yaw += float(num(1)); continue; } if (c == String("walk") || c == String("run")) { keys[0] = true; keys[4] = c == String("run"); walk_t = float(num(1)); return; } if (c == String("use")) { hit_use = true; walk_t = .02f; return; } if (c == String("jump")) { hit_jump = true; walk_t = .02f; return; } if (c == String("wait")) { walk_t = float(num(1)); return; } if (c == String("hour")) { world->heaven.set_time(world->heaven.clock.day, float(num(1))); continue; } if (c == String("torch")) { world->glow.torch_on = num(1) > 0; continue; }
		if (c == String("far") && t && t->d) { std::vector<std::pair<float, String>> f; for (const Door &d : t->d->doors) f.push_back({ std::hypot(d.cx, d.cz), S("дверь ") + d.title }); for (const Room &r : t->d->rooms) f.push_back({ std::hypot(r.rect.x, r.rect.z), S("комната ") + r.title }); std::sort(f.begin(), f.end(), [](const auto &a, const auto &b) { return a.first > b.first; }); for (size_t i = 0; i < f.size() && i < 14; i++) say(t->name, "  ", String::num(f[i].first, 0), " м  ", f[i].second); continue; }
		if (c == String("doors")) { doors_test(num(1) > 0); continue; } if (c == String("door") && t && t->d) { int k = int(num(1)); for (Door &d : t->d->doors) if (!d.hidden && k-- == 0) { const float s = std::sin(d.yaw), o = std::cos(d.yaw), q = w.size() > 2 ? float(num(2)) : 1.5f; me.place(t->x + d.cx + s * q, d.y + .05f, t->z + d.cz + o * q, d.yaw); break; } walk_t = .1f; return; }
		if (c == String("hear")) { say(snd.now()); continue; } if (c == String("rec")) { AudioServer *as = AudioServer::get_singleton(); const int e = as->get_bus_effect_count(0) - 1; Ref<AudioEffect> fx = e >= 0 ? as->get_bus_effect(0, e) : Ref<AudioEffect>(); if (w.size() > 1) { if (fx.is_valid()) { fx->call("set_recording_active", false); const Ref<AudioStreamWAV> q = fx->call("get_recording"); if (q.is_valid()) q->save_to_wav(w[1]); else oops("запись пуста"); say("запись: ", w[1]); } } else { if (fx.is_null()) { fx = ClassDBSingleton::get_singleton()->instantiate("AudioEffectRecord"); as->add_bus_effect(0, fx); } fx->call("set_recording_active", true); } continue; } if (c == String("flat")) { get_viewport()->set_disable_3d(num(1) > 0); continue; } if (c == String("zoom")) { ui->atlas->look(me.body.x + num(2), me.body.z + num(3), float(num(1))); continue; } if (c == String("pick")) { ui->atlas->pick = world->towns.by(int(num(1))); if (ui->atlas->on_pick) ui->atlas->on_pick(ui->atlas->pick); continue; }
		if (c == String("screen")) { ui->show_screen(Ui::Screen(int(num(1)))); walk_t = .05f; return; } if (c == String("say")) { const Room *r = world->towns.inside; say("x ", String::num(me.body.x - (t ? t->x : 0), 2), "  z ", String::num(me.body.z - (t ? t->z : 0), 2), "  y ", String::num(me.body.y, 2), "  земля ", String::num(world->land.ground(me.body.x, me.body.z), 2), me.body.swim ? S("  плывёт") : me.body.ground ? S("  стоит") : S("  в воздухе"), "  под ногами ", me.body.surface, "  комната «", r ? r->title : String(), "»  цель «", aim.title, " / ", aim.main, "»"); continue; }
		if (c == String("shot")) { snap = w.size() > 2 ? int(w[2].to_int()) : 3; rs->set_render_loop_enabled(true); return; } if (c == String("quit")) { get_tree()->quit(); return; } oops("непонятный приказ: ", c);
	}
	get_tree()->quit();
}
/** Посчитать свет во всех местах и сложить в один файл. only — список номеров через запятую (пусто — всё). */
void Game::bake(const String &out, const String &only) {
	std::vector<int> pick; if (!only.is_empty() && !only.begins_with("--")) { const PackedStringArray l = only.split(",", false); for (int i = 0; i < l.size(); i++) pick.push_back(int(l[i].to_int())); } struct Blob { int id; uint32_t raw; PackedByteArray z; }; std::vector<Blob> B; uint64_t all = 0; const uint64_t t0 = Time::get_singleton()->get_ticks_msec();
	for (auto &q : world->towns.list) {
		Town &t = *q; if (t.file < 0 || (!pick.empty() && std::find(pick.begin(), pick.end(), t.id) == pick.end())) continue; const uint64_t t1 = Time::get_singleton()->get_ticks_msec(); std::vector<Surf> surfs; Town tmp; tmp.id = t.id; tmp.x = t.x; tmp.z = t.z; tmp.r = t.r; tmp.d = std::make_shared<TownData>(); world->towns.read_town(t.id, *tmp.d, &surfs); Vis v; const bool city = t.id >= 10000; build_vis(surfs, world->flora.crowns(tmp), *tmp.d, [&](float x, float z) { return world->land.ground(t.x + x, t.z + z); }, city ? 2.f : 1.25f, 4, v); if (!v.nx) continue; const PackedByteArray raw = pack_vis(v); Blob b; b.id = t.id; b.raw = uint32_t(raw.size()); b.z = raw.compress(FileAccess::COMPRESSION_ZSTD); all += b.z.size(); B.push_back(b); say(t.name, "  ", v.nx, "×", v.ny, "×", v.nz, "  ", int64_t(raw.size() / 1024), " → ", int64_t(b.z.size() / 1024), " КБ, ", int64_t(Time::get_singleton()->get_ticks_msec() - t1), " мс");
	}
	Ref<FileAccess> f = FileAccess::open(out, FileAccess::WRITE); if (f.is_null()) { oops("не пишется: ", out); return; } f->store_32(0x31414b50); f->store_32(uint32_t(B.size())); uint32_t off = 8 + uint32_t(B.size()) * 16; for (const Blob &b : B) { f->store_32(uint32_t(b.id)); f->store_32(60001); f->store_32(off); f->store_32(uint32_t(b.z.size()) + 8); off += uint32_t(b.z.size()) + 8; } for (const Blob &b : B) { f->store_32(0x315a4b50); f->store_32(b.raw); f->store_buffer(b.z); } say("свет: мест ", int(B.size()), ", ", int64_t(all / 1024), " КБ, ", int64_t(Time::get_singleton()->get_ticks_msec() - t0), " мс");
}

} // namespace five
