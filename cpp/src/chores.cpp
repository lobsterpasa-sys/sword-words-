#include "chores.h"
#include <godot_cpp/classes/world3d.hpp>

namespace five {

static double num(const Variant &v, double d = 0) { return v.get_type() == Variant::NIL ? d : double(v); }
static double at(const Array &a, int i, double d = 0) { return i < a.size() ? num(a[i], d) : d; }
static String word(const Array &a, int i) { return i < a.size() && a[i].get_type() == Variant::STRING ? String(a[i]) : String(); }
static bool is(const String &a, const char *b) { return a == String(b); }

// ---------- поручения ума ----------
bool Chores::cmd(const String &c, const Array &a) {
	if (is(c, "spots")) {
		const Array l = a[1]; std::vector<std::unique_ptr<Spot>> n; for (int i = 0; i < l.size(); i++) {
			const Array q = l[i]; std::unique_ptr<Spot> s; const String id = word(q, 0), look = word(q, 5); for (auto &o : spots) if (o && o->id == id) s = std::move(o); if (!s) s = std::make_unique<Spot>(); if (s->look != look) s->model = -1;
			s->id = id; s->look = look; s->x = at(q, 1); s->snap = q[2].get_type() == Variant::NIL; if (!s->snap) { s->y = float(at(q, 2)); s->set = true; } s->z = at(q, 3); s->yaw = float(at(q, 4)); s->label = word(q, 6); s->act = word(q, 7); s->sec = std::max(.3f, float(at(q, 8, 1))); s->f = int(at(q, 9)); n.push_back(std::move(s));
		} spots = std::move(n); dirty = true; look_t = 0; return true;
	}
	if (is(c, "track")) { over->quests.clear(); const Array l = a[1]; for (int i = 0; i < l.size(); i++) { const Array q = l[i]; Quest t; t.title = word(q, 0); t.line = word(q, 1); t.ready = at(q, 2) > 0; t.id = word(q, 3); t.left = float(at(q, 4)); t.note = word(q, 5); over->quests.push_back(t); } return true; }
	if (is(c, "goals")) { over->goals.clear(); const Array l = a[1]; for (int i = 0; i < l.size(); i++) { const Array q = l[i]; over->goals.push_back({ at(q, 0), at(q, 1), word(q, 2) }); } return true; }
	if (is(c, "carry")) { load = word(a, 1).utf8().get_data(); return true; }
	if (is(c, "cat")) { const Variant v = a.size() > 1 ? a[1] : Variant(); if (v.get_type() != Variant::ARRAY) { cat.on = false; cat.b.update(0, Vector3(), false); return true; } const Array q = v; const bool same = cat.on && cat.id == word(q, 0); cat.id = word(q, 0); cat.name = word(q, 6); cat.coat = int(at(q, 5)); cat.nx = at(q, 1); cat.ny = float(at(q, 2)); cat.nz = at(q, 3); cat.nyaw = float(at(q, 4)); cat.on = true; if (!same || cat.mood != 1) { cat.mood = 0; cat.fresh = true; } return true; }
	if (is(c, "plucked")) { std::unordered_set<int64_t> s; const Array l = a[1]; for (int i = 0; i < l.size(); i++) s.insert(int64_t(at(l, i))); w->flora.plucked(std::move(s)); return true; }
	if (is(c, "regrow")) { const Array l = a[1]; for (int i = 0; i < l.size(); i++) w->flora.pluck(int64_t(at(l, i)), false); return true; }
	if (is(c, "fish")) { if (rod.st == 0) cast(); else pull(); return true; }
	if (is(c, "snare")) {
		const double X = me->body.x - std::sin(me->yaw) * 1.25, Z = me->body.z - std::cos(me->yaw) * 1.25; const float g = w->land.ground(X, Z); if (w->towns.inside || std::fabs(g - me->body.y) > 1 || g < .1f || !me->body.clear(me->body.x, me->body.y + .9f, me->body.z, X, g + .5f, Z)) { ui->toast(S("Здесь силок не поставить")); return true; }
		float cv[8]; w->land.cover(X, Z, cv); bool close = false; for (const auto &t : w->towns.list) if (std::hypot(t->x - X, t->z - Z) < t->r + 12) close = true; Array q; q.push_back(X); q.push_back(g); q.push_back(Z); q.push_back(me->yaw); q.push_back(smooth(.28f, .7f, cv[6]) * (1 - cv[7])); q.push_back(close ? 1 : 0);
		call("snare", q, [this](const Variant &v) { if (num(v) > 0) { Hit h; h.act = "low"; h.sec = 1.1f; h.x = me->body.x; h.z = me->body.z; h.y = me->body.y; start(h); } }); return true;
	} return false;
}

// ---------- что перед глазами ----------
bool Chores::wet(double X, double Z, float &Y) { const float bed = w->land.ground(X, Z), L = me->body.level(X, Z, bed); if (L < -1e8f || bed > L - .3f) return false; Y = L; return true; }
/** Куда упадёт поплавок: луч взгляда встречает воду не ближе двух и не дальше четырнадцати метров. */
bool Chores::water(const Vector3 &f, double &X, float &Y, double &Z) {
	const float ey = me->eye_y(); for (float s = 2.2f; s < 15; s += .3f) { const double x = me->body.x + f.x * s, z = me->body.z + f.z * s; const float y = ey + float(f.y) * s; float L; if (wet(x, z, L)) { if (y > L) continue; const float d = float(std::hypot(x - me->body.x, z - me->body.z)); if (d < 1.8f || !me->body.clear(me->body.x, ey, me->body.z, x, L + .3f, z)) return false; X = x; Y = L; Z = z; return true; } if (y < w->land.ground(x, z)) return false; } return false;
}
bool Chores::find(const Vector3 &f, float narrow, float &bs, Hit &o) {
	const double X = me->body.x, Z = me->body.z; const float ey = me->eye_y(), slope = float(f.y) / std::max(.05f, float(std::hypot(f.x, f.z))); bool ok = false;
	const auto tall = [&](double x, double z, float y0, float y1, float R, float cone, float bias) { const float dx = float(x - X), dz = float(z - Z), dh = std::hypot(dx, dz); if (dh > R || y0 > ey + 2.6f || y1 < me->body.y - 1.6f) return -1.f; const Vector3 d(dx, clampf(ey + slope * dh, y0, y1) - ey, dz); const float l = float(d.length()), a = std::acos(clampf(l > .05f ? float(d.dot(f)) / l : 1.f, -1, 1)); return a > cone * narrow + std::max(0.f, 1.1f - l) * .6f ? -1.f : a * 1.7f + l * .32f + bias + 1; };
	if (cat.on && load.empty() && cat.mood != 1 && !job.on && !rod.st) { const float s = tall(cat.x, cat.z, cat.y, cat.y + .34f, 5.5f, .34f, -.2f); if (s >= 0 && s < bs) { bs = s; ok = true; const bool near_ = std::hypot(cat.x - X, cat.z - Z) < 1.9; o = Hit(); o.kind = 11; o.title = cat.name; o.main = near_ ? S("Взять на руки") : cat.mood == 0 ? S("Угостить") : String(); o.sec = near_ ? 1.f : 0.f; o.x = cat.x; o.y = cat.y; o.z = cat.z; } }
	if (rod.st == 2 || rod.st == 3) { bs = -1; o = Hit(); o.kind = 10; o.main = S("Подсечь"); o.title = rod.st == 3 ? S("Клюёт!") : S("Поплавок на воде"); return true; } if (job.on || rod.st) return false;
	for (const auto &p : spots) {
		const Spot &q = *p; if (q.f & 4 || q.label.is_empty() || !q.set) continue; const bool up = is(q.act, "reach"), mid = is(q.act, "hammer"); const float s = tall(q.x, q.z, q.y + (up ? .9f : 0.f), q.y + (up ? 3.4f : mid ? 2.f : 1.5f), 2.6f, .62f, -.35f); if (s < 0 || s >= bs) continue; if (!me->body.clear(X, ey, Z, q.x + (X - q.x) * .45, q.y + 1.2f, q.z + (Z - q.z) * .45)) continue;
		bs = s; ok = true; o = Hit(); o.kind = 8; o.id = q.id; o.act = q.act; o.sec = q.sec; o.x = q.x; o.y = q.y; o.z = q.z; if (q.f & 1) o.main = q.label; else o.title = q.label;
	}
	if (load.empty() && !w->towns.inside) {
		near.clear(); w->flora.crops(X, Z, 2.7f, near); static const std::map<std::string, std::pair<const char *, const char *>> N = { { "mushroom", { "Гриб", "Срезать" } }, { "nettle", { "Крапива", "Сорвать" } }, { "herbs", { "Травы", "Собрать" } }, { "mint", { "Мята", "Сорвать" } }, { "chamomile", { "Ромашка", "Сорвать" } }, { "yarrow", { "Тысячелистник", "Сорвать" } }, { "arnica", { "Арника", "Сорвать" } }, { "moonwort", { "Лунник", "Сорвать" } }, { "berries", { "Ягодный куст", "Собрать ягоды" } }, { "wood", { "Валежник", "Собрать хворост" } } };
		for (const Flora::Crop &c : near) { const float s = tall(c.x, c.z, c.y, c.y + std::max(.3f, c.H), 2.5f, .40f, .12f); if (s < 0 || s >= bs) continue; const auto n = N.find(c.what); if (n == N.end()) continue; bs = s; ok = true; o = Hit(); o.kind = 9; o.what = c.what; o.crop = c.id; o.x = c.x; o.y = c.y; o.z = c.z; o.H = c.H; o.act = "pluck"; o.sec = n->first == "berries" ? 1.5f : n->first == "wood" ? 1.3f : .85f; o.title = S(n->second.first); o.main = S(n->second.second); }
	}
	if (load.empty() && belt->sel >= 0 && belt->cells[belt->sel].id == "rod" && !me->body.swim) { double x, z; float y; if (bs > 2.4f && water(f, x, y, z)) { bs = 2.4f; ok = true; o = Hit(); o.kind = 10; o.x = x; o.y = y; o.z = z; o.main = S("Забросить удочку"); } }
	return ok;
}
void Chores::use(const Hit &h) { if (h.kind == 11) { if (!cat.on || h.main.is_empty()) return; if (h.sec > 0) { lap_coat = cat.coat; cat.on = false; cat.b.update(0, Vector3(), false); snd->play("purr", .6f); call("cat", String("got"), nullptr); } else call("cat", String("food"), [this](const Variant &v) { if (bool(v)) { cat.mood = 2; cat.t = 0; snd->play("item", .4f); } else ui->toast(S("Угостить нечем. Коты любят молоко, рыбу и сыр")); }); return; } if (h.kind == 10) { if (rod.st) pull(); else cast(); return; } if (h.main.is_empty()) return; start(h); }

// ---------- дело ----------
void Chores::start(const Hit &h) { if (job.on) return; reel(); job.on = true; job.kind = h.kind; job.id = h.id; job.act = h.act; job.what = h.what; job.crop = h.crop; job.x = h.x; job.y = h.y; job.z = h.z; job.H = h.H; job.sec = h.sec; job.t = 0; job.px = me->body.x; job.pz = me->body.z; if (is(job.act, "low") || is(job.act, "pluck") || is(job.act, "put")) snd->play("cloth", .35f); if (is(job.act, "crank")) snd->play("creak", .5f); if (is(job.act, "write")) snd->play("page", .5f); }
void Chores::cancel() { job.on = false; job.t = 0; }
void Chores::beat(float a, float b) {
	const auto hit = [&](float period, float phase) { return std::floor((b - phase) / period) > std::floor((a - phase) / period) && b > phase; }; const auto once = [&](float q) { return a < q * job.sec && b >= q * job.sec; };
	if (is(job.act, "hammer")) { if (hit(.56f, .40f)) snd->play("hit", .7f, 1.25f); } else if (is(job.act, "sweep")) { if (hit(.55f, .2f)) snd->play("step_grass", .55f, .8f); } else if (is(job.act, "reach")) { if (once(.42f)) snd->play("gulp", .4f, 1.5f); } else if (is(job.act, "crank")) { if (hit(1.f, .7f)) snd->play("creak", .4f, 1.1f); if (once(.72f)) snd->play("plop", .7f, .8f); } else if (is(job.act, "pluck") && once(.5f)) snd->play(job.what == "wood" ? "step_wood" : "step_grass", .8f, job.what == "wood" ? .8f : 1.2f); else if (is(job.act, "put") && once(.55f)) snd->play("item", .5f);
}
bool Chores::lay_down() { if (load.empty()) return false; call("unload", Variant(), nullptr); return true; }
void Chores::away() { cancel(); reel(); me->kneel = 0; }
/** Кот живёт сам: сидит и смотрит, шарахается от бегущих, подходит к угощению. */
void Chores::prowl(float dt, bool live) {
	if (!cat.on) return; Beast &b = cat.b; Breed *k = w->beasts.find("cat"); if (!k) return; const RID sc = w->get_world_3d()->get_scenario(); if (!b.ready() || cat.coat != cat.worn) { b.set(&w->beasts, k, sc, coat_of("cat", cat.coat), cat.name == S("Барон") ? 1.14f : 1.f); cat.worn = cat.coat; }
	const double dx = me->body.x - cat.x, dz = me->body.z - cat.z; const float d = float(std::hypot(dx, dz)), v = me->body.speed; cat.t += dt; const auto floor_ = [&](double x, double z, float y) { const float g = w->land.ground(x, z), s = me->body.support(x, z, std::max(y + .55f, g + .3f)); return std::max(s, g - 2); };
	if (cat.fresh) { cat.fresh = false; cat.x = cat.nx; cat.z = cat.nz; cat.yaw = cat.nyaw; cat.y = cat.ny > -900 ? cat.ny : w->land.ground(cat.x, cat.z); cat.y = floor_(cat.x, cat.z, cat.y); cat.mood = 0; cat.t = 0; b.act("sit"); }
	const auto tail = [&] { b.pos = Vector3(float(cat.x - w->ox), cat.y, float(cat.z - w->oz)); b.yaw = cat.yaw; b.gaze = Vector3(float(me->body.x - w->ox), me->eye_y() - .3f, float(me->body.z - w->oz)); b.gaze_k = d < 14 && cat.mood != 1 && cat.mood != 3 ? 1.f : 0.f; b.wag = cat.mood == 1 ? .9f : d < 6 ? .55f : .25f; b.update(dt, Vector3(float(me->body.x - w->ox), me->eye_y(), float(me->body.z - w->oz)), d < 90); };
	const auto go = [&](float speed, float want) { const float da = float(std::remainder(want - cat.yaw, TAU_F)); cat.yaw += clampf(da, -dt * 7, dt * 7); const double nx = cat.x + std::sin(cat.yaw) * speed * dt, nz = cat.z + std::cos(cat.yaw) * speed * dt; cat.y = damp(cat.y, floor_(nx, nz, cat.y), 14, dt); cat.x = nx; cat.z = nz; b.speed = speed; b.act("stand"); };
	if (cat.mood == 0) { b.speed = 0; b.act(cat.t > 14 && std::fmod(cat.t, 40.f) > 22 ? "lie" : "sit"); if (live && ((d < 7 && v > 3.4f) || (d < 3.1f && v > 1.7f && !me->crouch))) { // напугали: бежать туда, где свободно
			float best = -9, dir = 0, way = 0; const float away = std::atan2(-float(dx), -float(dz)); for (int i = 0; i < 12; i++) { const float a = away + (i % 2 ? 1.f : -1.f) * float((i + 1) / 2) * .30f; float free = 0; for (float s = 1; s < 9; s += 1) { const double X = cat.x + std::sin(a) * s, Z = cat.z + std::cos(a) * s; const float g = floor_(X, Z, cat.y); if (std::fabs(g - cat.y) > 1.1f || !me->body.clear(cat.x, cat.y + .3f, cat.z, X, g + .3f, Z)) break; free = s; } const float q = free - std::fabs(a - away) * 1.6f; if (q > best) { best = q; dir = a; way = free; } }
			if (way < 1.5f) { if (cat.t > 2) { cat.t = 0; snd->at("meow", cat.x, cat.y + .3f, cat.z, .8f, 4, 40, .9f); } return tail(); } // загнан в угол: бежать некуда, сидит и ворчит
			cat.mood = 1; cat.t = 0; cat.dir = dir; snd->at("meow", cat.x, cat.y + .3f, cat.z, .9f, 4, 45, 1.15f); call("cat", String("flee"), nullptr); } }
	else if (cat.mood == 1) { /* на бегу смотрит вперёд: упёрся — сворачивает туда, где свободно */ const auto open_ = [&](float a) { const double X = cat.x + std::sin(a) * 1.5, Z = cat.z + std::cos(a) * 1.5; const float g = floor_(X, Z, cat.y); return std::fabs(g - cat.y) < .9f && me->body.clear(cat.x, cat.y + .3f, cat.z, X, g + .3f, Z); }; bool ok = open_(cat.dir); for (int i = 1; !ok && i < 9; i++) { const float a = cat.dir + (i % 2 ? 1.f : -1.f) * float((i + 1) / 2) * .55f; if (open_(a)) { cat.dir = a; ok = true; } } if (ok) go(std::min(6.2f, 2 + cat.t * 9), cat.dir); else { b.speed = 0; b.act("crouch"); } if (cat.t > 2.6f || d > 28) { cat.fresh = true; cat.mood = 0; } }
	else if (cat.mood == 2) { if (d > 1.25f) go(clampf(d * .55f, .55f, 1.5f), std::atan2(float(dx), float(dz))); else { cat.mood = 3; cat.t = 0; } if (v > 3.6f && d < 5) { cat.mood = 0; cat.t = 0; } } else if (cat.mood == 3) { b.speed = 0; b.act("eat"); if (cat.t > 3) { cat.mood = 4; cat.t = 0; snd->at("purr", cat.x, cat.y + .2f, cat.z, .8f, 2, 14); } } else { b.speed = 0; b.act("sit"); if (cat.t > 40) { cat.mood = 0; cat.t = 0; } }
	cat.mew -= dt; if (cat.mew < 0 && live) { cat.mew = float(UtilityFunctions::randf_range(6, 15)); if (d < 32 && cat.mood != 1) snd->at(cat.mood == 4 ? "purr" : "meow", cat.x, cat.y + .3f, cat.z, .8f, 4, 40, float(UtilityFunctions::randf_range(.94, 1.1))); }
	tail();
}
void Chores::clear() { spots.clear(); cat.b.drop(); cat.on = false; lap.drop(); tool.drop(); held.drop(); bob.drop(); RenderingServer *rs = RenderingServer::get_singleton(); if (rs) { if (line.is_valid()) rs->free_rid(line); if (line_mesh.is_valid()) rs->free_rid(line_mesh); } line = line_mesh = RID(); line_mat.unref(); }

/** Вещи на местах: поставить на землю, спрятать дальние. */
void Chores::refresh() {
	const RID sc = w->get_world_3d()->get_scenario(); const Room *in = w->towns.inside; const Town *t = w->towns.here; for (auto &p : spots) {
		Spot &q = *p; const double d = std::hypot(q.x - me->body.x, q.z - me->body.z); if (q.snap) { if (d < 90) { const float g = w->land.ground(q.x, q.z); q.y = me->body.support(q.x, q.z, g + 1.1f); if (std::fabs(q.y - g) > 3) q.y = g; q.set = true; } else q.set = false; } if (q.look.is_empty() || !q.set || d > (q.f & 2 ? 14 : 120)) { q.h.hide(); continue; }
		if (q.model < 0) q.model = w->props.find(std::string("s.") + q.look.utf8().get_data()); if (q.model < 0) continue; const bool room = in && t && in->rect.contains(float(q.x - t->x), float(q.z - t->z)) && q.y > in->y0 - .3f && q.y < in->y1; q.h.show(w->props, sc, q.model, Transform3D(Basis(Vector3(0, 1, 0), q.yaw), Vector3(float(q.x - w->ox), q.y + .004f, float(q.z - w->oz))), room ? Held::ROOM : Held::OUT);
	}
}
void Chores::update(float dt, bool live) {
	prowl(dt, live);
	time += dt; look_t -= dt; if (dirty || look_t <= 0 || ox != w->ox || oz != w->oz) { dirty = false; look_t = .3f; ox = w->ox; oz = w->oz; refresh(); } for (Quest &q : over->quests) if (q.left > 0) q.left = std::max(0.f, q.left - dt);
	float low = 0; if (job.on && still >= 0) job.t = still * job.sec; else if (job.on) {
		if (!live || std::hypot(me->body.x - job.px, me->body.z - job.pz) > .5 || me->body.swim || me->seated) cancel(); else {
			const float was = job.t; job.t += dt; beat(was, job.t); const float u = satf(job.t / job.sec); const bool down = is(job.act, "low") || is(job.act, "pluck") || is(job.act, "put"); if (down) low = clampf((me->body.y + 1.15f - (job.y + std::max(.05f, job.H * .6f))) * .62f, 0, .62f) * smooth(0, .35f, u) * (1 - smooth(.7f, 1, u));
			if (job.kind == 9 && was < job.sec * .55f && job.t >= job.sec * .55f) { Array a; a.push_back(S(job.what.c_str())); a.push_back(job.crop); const int64_t id = job.crop; call("forage", a, [this, id](const Variant &v) { if (num(v) > 0) w->flora.pluck(id, true); }); }
			if (job.t >= job.sec) { const int kind = job.kind; const String id = job.id; cancel(); if (kind == 8) call("spot", id, nullptr); }
		}
	} me->kneel = damp(me->kneel, low, 12, dt); over->work = job.on ? satf(job.t / job.sec) : -1.f;
	// ---------- удочка
	if (rod.st) {
		if (belt->sel < 0 || belt->cells[belt->sel].id != "rod" || !live || std::hypot(me->body.x - rod.px, me->body.z - rod.pz) > 1.4 || me->body.swim) { reel(); return; } const float was = rod.t; rod.t += dt; rod.dip = std::max(0.f, rod.dip - dt * 2.2f);
		if (rod.st == 1) { if (was < .82f && rod.t >= .82f) { snd->at("plop", rod.x, rod.y, rod.z, .6f, 3, 40); rod.dip = .6f; } if (rod.t >= .82f) { rod.st = 2; rod.t = 0; rod.wait = 1e9f; rod.nib = 2.5f; Array a; a.push_back("cast"); a.push_back(rod.x); a.push_back(rod.z); a.push_back(std::hypot(rod.x - me->body.x, rod.z - me->body.z)); call("fish", a, [this](const Variant &v) { if (rod.st != 2) return; if (v.get_type() != Variant::DICTIONARY) { reel(); return; } const Dictionary d = v; rod.wait = std::max(1.f, float(num(d.get("w", 6)))); rod.sec = std::max(.5f, float(num(d.get("s", 1)))); }); } }
		else if (rod.st == 2) { if (rod.t > rod.nib) { rod.nib = rod.t + UtilityFunctions::randf_range(1.2, 3.4); if (rod.nib < rod.wait - .5f) rod.dip = float(UtilityFunctions::randf_range(.15, .4)); } if (rod.t >= rod.wait) { rod.st = 3; rod.t = 0; snd->at("splash", rod.x, rod.y, rod.z, .4f, 3, 40, 1.4f); } }
		else if (rod.st == 3) { rod.dip = 1; if (rod.t > rod.sec) { Array a; a.push_back("lost"); call("fish", a, nullptr); rod.st = 4; rod.t = 0; rod.got = false; } } else if (rod.st == 4 && rod.t > .7f) reel();
	}
}

// ---------- рыбалка ----------
void Chores::cast() {
	if (rod.st || job.on || !load.empty()) return; double X = 0, Z = 0; float Y = 0; if (!water(me->look(), X, Y, Z)) { const double sx = -std::sin(me->yaw), sz = -std::cos(me->yaw); bool ok = false; for (const float d : { 6.5f, 5.f, 8.5f, 4.f, 3.f }) { const double x = me->body.x + sx * d, z = me->body.z + sz * d; float y; if (wet(x, z, y) && y < me->eye_y() && me->body.clear(me->body.x, me->eye_y(), me->body.z, x, y + .3f, z)) { X = x; Y = y; Z = z; ok = true; break; } } if (!ok) { ui->toast(S("Воды рядом нет. Удочке нужны река, озеро или море")); return; } }
	rod.st = 1; rod.t = 0; rod.x = X; rod.y = Y; rod.z = Z; rod.px = me->body.x; rod.pz = me->body.z; rod.dip = 0; rod.got = false; snd->play("cloth", .8f, 1.4f);
}
void Chores::pull() { if (rod.st != 2 && rod.st != 3) return; const bool hook = rod.st == 3; if (rod.st == 2 && rod.wait > 1e8f) { reel(); return; } rod.st = 4; rod.t = 0; rod.got = hook; snd->at("splash", rod.x, rod.y, rod.z, hook ? .8f : .35f, 3, 40, hook ? 1.f : 1.5f); Array a; a.push_back(hook ? "hook" : "early"); call("fish", a, nullptr); }
void Chores::rod_pose(float &x, float &y, float &z, float &rx, float &ry) const {
	const float t = rod.t; if (rod.st == 1) { const float a = smooth(0, .32f, t), b = smooth(.32f, .56f, t); rx += 1.0f * a * (1 - b) - .42f * b; y += .07f * a * (1 - b); z += .08f * a * (1 - b) - .05f * b; } else if (rod.st == 2 || rod.st == 3) { rx += -.42f - .06f * rod.dip; z -= .05f; y += std::sin(float(time) * 1.3f) * .003f; } else if (rod.st == 4) { const float a = smooth(0, .22f, t) * (1 - smooth(.45f, .7f, t)); rx += -.42f * (1 - smooth(0, .15f, t)) + .75f * a; y += .05f * a; } x -= .03f; ry -= .12f;
}
/** Леска от кончика удилища до поплавка: чуть провисает, поплавок качается. */
void Chores::rod_line(const Vector3 &tp, RID sc) {
	RenderingServer *rs = RenderingServer::get_singleton(); tip = tp; if (!rod.st) { bob.hide(); if (line.is_valid()) rs->instance_set_visible(line, false); return; } const Vector3 W(float(rod.x - w->ox), rod.y, float(rod.z - w->oz)); Vector3 b; float sag = .35f; if (rod.st == 1) { const float u = satf((rod.t - .40f) / .42f); b = tp.lerp(W, u) + Vector3(0, std::sin(u * PI_F) * 1.1f - (1 - u) * .45f, 0); sag = .1f; } else if (rod.st == 4) { const float u = smooth(0, .6f, rod.t); b = W.lerp(tp - Vector3(0, .6f, 0), u) + Vector3(0, std::sin(u * PI_F) * .5f, 0); sag = .05f; } else b = W + Vector3(std::sin(float(time) * .7f) * .02f, std::sin(float(time) * 2.1f) * .008f - rod.dip * (rod.st == 3 ? .10f : .035f), std::cos(float(time) * .9f) * .02f);
	bob.show(w->props, sc, w->props.find("s.bobber"), Transform3D(Basis(Vector3(1, 0, .3f).normalized(), std::sin(float(time) * 1.7f) * .10f + rod.dip * .4f).scaled(Vector3(1.5f, 1.5f, 1.5f)), b), Held::OUT, false); if (!line.is_valid()) { line_mat.instantiate(); line_mat->set_shader(ResourceLoader::get_singleton()->load("res://shaders/line.gdshader")); line_mesh = rs->mesh_create(); line = rs->instance_create(); rs->instance_set_scenario(line, sc); rs->instance_set_base(line, line_mesh); rs->instance_geometry_set_cast_shadows_setting(line, RenderingServer::SHADOW_CASTING_SETTING_OFF); }
	const Vector3 e = b + Vector3(0, .14f, 0); PackedVector3Array v; constexpr int N = 14; for (int i = 0; i <= N; i++) { const float u = float(i) / N; v.push_back(tp.lerp(e, u) - Vector3(0, sag * 4 * u * (1 - u), 0)); } Array A; A.resize(Mesh::ARRAY_MAX); A[Mesh::ARRAY_VERTEX] = v; rs->mesh_clear(line_mesh); rs->mesh_add_surface_from_arrays(line_mesh, RenderingServer::PRIMITIVE_LINE_STRIP, A); rs->mesh_surface_set_material(line_mesh, 0, line_mat->get_rid()); rs->instance_set_visible(line, true);
}

// ---------- руки ----------
/** Кисть по двум направлениям: куда смотрят пальцы и куда — тыльная сторона. */
static Basis palm(int side, const Vector3 &F, const Vector3 &B) { const Vector3 f = F.normalized(), z = (B - f * f.dot(B)).normalized(), x = side ? f : -f; return Basis(x, z.cross(x), z); }
/** Кулак вокруг оси: axis — к большому пальцу. */
static Basis fist(const Vector3 &axis, const Vector3 &back) { const Vector3 y = axis.normalized(), z = (back - y * y.dot(back)).normalized(); return Basis(y.cross(z), y, z); }

bool Chores::hands(float dt, const Transform3D &C, float W, float H, RID sc, bool in, bool free, Hands &arms, const Vector3 &sway) {
	const std::string want = !load.empty() ? load : engaged() ? std::string("@") + job.act.utf8().get_data() : std::string(); if (want != pose) { k = damp(k, 0, 15, dt); if (k < .05f) { pose = want; k = 0; tool.hide(); held.hide(); } } else if (free) k = damp(k, want.empty() ? 0.f : 1.f, 11, dt); if (pose.empty()) { arms.hide(0); arms.hide(1); return false; } if (!free || !arms.ready()) return false;
	const Held::Where at = in ? Held::HAND_ROOM : Held::HAND; const Vector3 off = sway + Vector3(0, -(1 - k) * .36f, 0); const float u = job.on ? satf(job.t / job.sec) : 0, T = job.t, r = smooth(0, .38f, u) * (1 - smooth(.66f, 1, u)); (void)W; (void)H; bool on[2] = { false, false };
	const auto show = [&](int s, const Vector3 &p, const Basis &b, float curl, float spread, const Vector3 &el, float wrap = 0) { Hands::Grip g; g.at = Transform3D(b, p + off); for (float &c : g.curl) c = curl; g.curl[0] = curl * .7f; g.spread = spread; g.elbow = p + off + el; if (wrap > 0) { g.wrap = wrap; g.wrap_z = -.002f - (wrap - .0125f) * .46f; } arms.show(s, C, g); on[s] = true; return g; };
	const auto grip = [&](Held &h, const char *name, const Hands::Grip &g, float r_, float up, float yaw) { h.show(w->props, sc, w->props.find(name), C * g.at * Transform3D(Basis(Vector3(0, 1, 0), yaw), Vector3(r_ - .018f, 0, g.wrap_z)) * Transform3D(Basis(), Vector3(0, -up, 0)), at, false); };
	const auto mix = [](const Vector3 &a, const Vector3 &b, float q) { return a.lerp(b, q); }; const Vector3 ER(.12f, -.24f, .36f), EL(-.12f, -.24f, .36f);
	if (pose != "cat" && lap.ready()) lap.drop(); if (pose == "cat") { // кот на руках: лежит на предплечьях, смотрит на героя и по сторонам
		if (!lap.ready()) if (Breed *b = w->beasts.find("cat")) { lap.shade = false; lap.set(&w->beasts, b, sc, coat_of("cat", lap_coat)); lap.act("held"); for (int i = 0; i < 40; i++) lap.study(.05f); } const float br = std::sin(float(time) * 1.6f) * .004f; const Vector3 p = Vector3(.02f, -.265f + br, -.40f), Zc = Vector3(-.90f, .26f, -.34f).normalized(), Yc = (Vector3(.18f, .96f, .12f) - Zc * Zc.dot(Vector3(.18f, .96f, .12f))).normalized(); const Basis Bc(Yc.cross(Zc), Yc, Zc);
		if (lap.ready()) { lap.room(in); lap.pos = Vector3(); lap.yaw = 0; lap.tilt = C * Transform3D(Bc, p + off - Bc.xform(Vector3(0, .205f, -.03f))); lap.wag = .15f; lap.gaze_k = 0; lap.update(dt, C.origin, true); }
		show(1, p + Vector3(.135f, -.045f, .035f), palm(1, Vector3(-.72f, .10f, -.62f), Vector3(.30f, -.90f, .10f)), .30f, .05f, Vector3(.28f, -.20f, .16f)); show(0, p + Vector3(-.100f, -.070f, -.010f), palm(0, Vector3(.80f, .10f, -.50f), Vector3(-.10f, -.96f, .10f)), .30f, .05f, Vector3(-.26f, -.18f, .18f)); held.hide();
	} else if (pose[0] != '@') { // ---------- ноша
		const float d = is(job.act, "put") || is(job.act, "low") ? (job.on ? smooth(0, .7f, u) : 0.f) : 0.f; const Vector3 go(0, -.10f * d, -.16f * d); const bool full = !load.empty();
		if (pose == "log") { const Vector3 p = Vector3(.02f, -.215f, -.50f) + go; if (full) held.show(w->props, sc, w->props.find("s.log"), C * Transform3D(Basis::from_euler(Vector3(.1f, .16f, .05f)), p + off), at, false); else held.hide(); show(1, p + Vector3(.13f, -.045f, .035f), palm(1, Vector3(-.25f, .15f, -.95f), Vector3(.1f, -1, -.15f)), .5f, .04f, ER); show(0, p + Vector3(-.14f, -.05f, .05f), palm(0, Vector3(.25f, .15f, -.95f), Vector3(-.1f, -1, -.15f)), .5f, .04f, EL); }
		else if (pose == "keg") { const Vector3 p = Vector3(0, -.33f, -.56f) + go; if (full) held.show(w->props, sc, w->props.find("s.keg"), C * Transform3D(Basis::from_euler(Vector3(.12f, .05f, .02f)), p + off), at, false); else held.hide(); show(1, p + Vector3(.205f, -.02f, .10f), palm(1, Vector3(-.35f, -.15f, -.92f), Vector3(.93f, .1f, -.3f)), .34f, .06f, Vector3(.13f, -.16f, .34f)); show(0, p + Vector3(-.205f, -.02f, .10f), palm(0, Vector3(.35f, -.15f, -.92f), Vector3(-.93f, .1f, -.3f)), .34f, .06f, Vector3(-.13f, -.16f, .34f)); }
		else { // ведро висит на дужке отвесно, куда бы ни смотрел герой
			const float tilt = job.on && is(job.act, "put") ? smooth(.3f, .6f, u) * (1 - smooth(.8f, 1, u)) : 0; const Vector3 p = Vector3(.16f - .06f * d, -.17f + .10f * d, -.50f) + go; const Hands::Grip g = show(1, p, fist(Vector3(-1, .06f, .12f), Vector3(.05f, .9f, -.42f)), .8f, 0, Vector3(.10f, -.10f, .36f), .014f); (void)g;
			if (full) { const Vector3 top = C.xform(p + off + Vector3(-.012f, -.008f, 0)); const float sw = std::sin(float(time) * 4.2f) * .05f * satf(me->body.speed / 2) + float(sway.x) * 1.2f; const Basis B = Basis(Vector3(0, 1, 0), me->yaw + .25f) * Basis(Vector3(1, 0, 0), -tilt * 1.5f) * Basis(Vector3(0, 0, 1), sw); held.show(w->props, sc, w->props.find(job.on && is(job.act, "put") && u > .62f ? "s.bucket0" : "s.bucket1"), Transform3D(B, top - B.xform(Vector3(0, .388f, 0))), at, false); } else held.hide();
			if (tilt > .01f) show(0, p + Vector3(-.13f, -.30f, -.03f), palm(0, Vector3(.7f, .2f, -.68f), Vector3(-.6f, -.7f, -.3f)), .35f, .05f, EL); }
	} else if (pose == "@hammer") { // гвоздь держит левая, бьёт правая
		const float P = .56f, ph = std::fmod(T, P) / P, a = ph < .5f ? smooth(0, .5f, ph) : 1 - smooth(.5f, .72f, ph), fi = lerpf(1.30f, .10f, a * k); const Vector3 p = mix(Vector3(.115f, -.150f, -.50f), Vector3(.185f, -.055f, -.44f), a); const Basis b = Basis::from_euler(Vector3(-fi, .16f, -.10f * a)) * Basis(Vector3(-1, 0, 0), Vector3(0, 1, 0), Vector3(0, 0, -1)); const Hands::Grip g = show(1, p, b, .8f, 0, mix(Vector3(.24f, -.34f, .10f), Vector3(.26f, -.34f, .06f), a), .0135f); grip(tool, "i.hammer", g, .0135f, .07f, -PI_F / 2);
		show(0, Vector3(-.075f, -.150f, -.60f), palm(0, Vector3(.62f, .56f, -.55f), Vector3(-.62f, .30f, .62f)), .50f, 0, Vector3(-.26f, -.30f, .12f));
	} else if (pose == "@sweep") { // метла в мировых осях: прутья ходят по земле
		const float s = std::sin(T * TAU_F / 1.1f), sy = std::sin(me->yaw), cy = std::cos(me->yaw); const Vector3 F(-sy, 0, -cy), Rr(cy, 0, -sy), feet(float(me->body.x - w->ox), me->body.y, float(me->body.z - w->oz)), a = feet + F * 1.05f + Rr * (.36f * s - .10f) + Vector3(0, .03f + .05f * std::max(0.f, std::cos(T * TAU_F / 1.1f)), 0), up = (C.xform(Vector3(.10f + .05f * s, -.20f, -.40f)) - a).normalized(), z = up.cross(Rr).normalized(); const Transform3D X(Basis(up.cross(z), up, z), a + up * .97f - Vector3(0, (1 - k) * .5f, 0)); tool.show(w->props, sc, w->props.find("t.broom"), X, at, false); const Transform3D Ci = C.affine_inverse(); const Vector3 ax = Ci.basis.xform(up).normalized(); const auto hold = [&](int side, float y) { const Vector3 q = Ci.xform(X.xform(Vector3(0, y, 0))); const Basis b = side ? fist(ax, Vector3(.55f, .1f, -.8f)) : fist(ax, Vector3(-.7f, .2f, -.7f)); Hands::Grip g; g.wrap = .0145f; g.wrap_z = -.003f; for (float &c : g.curl) c = .8f; g.at = Transform3D(b, q - b.xform(Vector3((side ? 1.f : -1.f) * (.0145f - .018f), 0, g.wrap_z))); g.elbow = q + (side ? Vector3(.20f, -.12f, .26f) : Vector3(-.20f, -.10f, .30f)); arms.show(side, C, g); on[side] = true; }; hold(1, .72f); hold(0, .34f);
	} else if (pose == "@write") { // письмо на левой ладони, перо в правой
		const Vector3 L(-.075f, -.175f, -.50f); show(0, L, palm(0, Vector3(.88f, .20f, -.42f), Vector3(-.12f, -.95f, -.28f)), .16f, .05f, Vector3(-.36f, -.22f, .08f)); held.show(w->props, sc, w->props.find("i.letter"), C * Transform3D(Basis::from_euler(Vector3(.72f, .12f, 0)).scaled(Vector3(1.35f, 1, 1.5f)), L + off + Vector3(.06f, .038f, -.01f)), at, false);
		const float x = std::fmod(T * .11f, .075f), y = std::floor(T * .11f / .075f) * .012f + std::sin(T * 21) * .002f; const Vector3 q = L + Vector3(.04f + x, .062f - y, .008f + y * .7f); const Basis b = Basis::from_euler(Vector3(.62f, .2f, -.62f)); tool.show(w->props, sc, w->props.find("i.quill"), C * Transform3D(b, q + off), at, false); show(1, q + b.xform(Vector3(.012f, .050f, .012f)) + Vector3(.040f, -.012f, .040f), palm(1, Vector3(-.78f, .16f, -.60f), Vector3(.56f, .62f, -.55f)), .60f, 0, Vector3(.32f, -.26f, .10f));
	} else if (pose == "@crank") { // ворот колодца
		const float a = T * 5.4f; const Vector3 c = Vector3(.02f, -.13f, -.52f) + Vector3(0, std::sin(a), std::cos(a)) * .10f; show(1, c + Vector3(.080f, 0, 0), fist(Vector3(-1, 0, 0), Vector3(0, .75f, -.65f)), .85f, 0, Vector3(.20f, -.34f, .16f), .016f); show(0, c + Vector3(-.080f, 0, 0), fist(Vector3(1, 0, 0), Vector3(0, .75f, -.65f)), .85f, 0, Vector3(-.20f, -.34f, .16f), .016f);
	} else if (pose == "@reach") { // подлить масла повыше
		const float q = smooth(.32f, .5f, u) * (1 - smooth(.72f, .86f, u)); const Vector3 p = mix(Vector3(.24f, -.36f, -.40f), Vector3(.10f, -.045f, -.56f), r); const Hands::Grip g = show(1, p, Basis::from_euler(Vector3(-.12f, .30f, q * 1.25f)) * Basis(Vector3(-1, 0, 0), Vector3(0, 1, 0), Vector3(0, 0, -1)), .5f, 0, Vector3(.26f, -.36f, .06f), .0625f); grip(tool, "i.flask", g, .0625f, .062f, .3f);
	} else { // взять с земли, положить, сорвать
		const bool pluck = pose == "@pluck", put = pose == "@put"; const float c = put ? lerpf(.62f, .16f, smooth(.42f, .56f, u)) : lerpf(.16f, .72f, smooth(.36f, .52f, u)), e = pluck ? .035f : .095f; const Vector3 p1 = mix(Vector3(.23f, -.46f, -.36f), Vector3(e, -.15f, -.56f), r), F1 = mix(Vector3(-.15f, -.1f, -.98f), Vector3(-.30f, -.50f, -.81f), r), B1(.30f, .85f, -.42f); const Hands::Grip g = show(1, p1, palm(1, F1, B1), c, .05f, Vector3(.12f, -.26f, .32f)); if (!pluck) show(0, Vector3(-float(p1.x), p1.y - .01f, p1.z + .015f), palm(0, Vector3(-F1.x, F1.y, F1.z), Vector3(-B1.x, B1.y, B1.z)), c, .05f, Vector3(-.12f, -.26f, .32f));
		if (pluck && u > .5f && !job.what.empty()) { const int m = w->props.item(job.what); if (m >= 0) { const AABB &B = w->props.all[size_t(m)].box; const float big = std::max(float(B.size.x), std::max(float(B.size.y), float(B.size.z))), q = std::min(1.f, .24f / std::max(.02f, big)); held.show(w->props, sc, m, C * g.at * Transform3D(Basis(Vector3(0, 0, 1), -PI_F / 2).scaled(Vector3(q, q, q)), Vector3(.05f, 0, -.030f)), at, false); } } else held.hide();
	} for (int s = 0; s < 2; s++) if (!on[s]) arms.hide(s); return true;
}

} // namespace five
