#include "game.h"

// Что делают руки: колокола, наковальни, рога, колодцы, часы по тени, вид с высоты. И что слышат уши.

namespace five {

static bool is(const Act &a, const char *t) { return a.type == String(t); }
bool Game::can(const Act &a) const {
	for (const char *t : { "sit", "climb", "bell", "strike", "horn", "song", "dial", "view", "well", "bathe", "coach", "do", "box", "bed", "guild" }) if (is(a, t)) return true;
	if (is(a, "spin")) return a.d.has("spin"); return is(a, "read") && (a.d.has("text") || a.d.has("pages"));
}
void Game::perform(Town &t, const Act &a) {
	const double X = t.x + a.p.x, Z = t.z + a.p.z; const float y = a.p.y; World &w = *world; const auto pick = [&](std::initializer_list<const char *> l) { static int n = 0; return S(*(l.begin() + (n++ % int(l.size())))); };
	if (is(a, "sit")) { me.sit(X, y, Z, a.yaw); snd.play("cloth", .5f); return; }
	if (is(a, "climb")) { const Variant v = a.d.get("to", Variant()); if (v.get_type() == Variant::DICTIONARY) { const Dictionary q = v; me.climb(t.x + double(q.get("x", 0)), float(q.get("y", 0)), t.z + double(q.get("z", 0))); snd.play("cloth", .6f); } return; }
	if (is(a, "guild")) { Array q; q.push_back(a.d.get("id", "")); q.push_back(a.d.get("guild", "")); soul.call("gact", q); return; }
	if (is(a, "coach")) { ui->show_screen(Ui::MAP); pointer(); return; } if (is(a, "box")) { soul.open_box(t, a); return; } if (is(a, "bed")) { if (soul.life()) soul.call("lie"); else rest("sleep"); return; }
	if (is(a, "read")) { Array p; if (a.d.has("pages")) p = a.d["pages"]; else { const Variant q = a.d["text"]; if (q.get_type() == Variant::DICTIONARY) p.push_back(q); else { Dictionary o; o["t"] = a.title; o["b"] = String(q); p.push_back(o); } } if (people.mind.alive()) soul.call("read", p); else { ui->read(p); snd.play("page", .7f); pointer(); } return; }
	if (busy_act > 0) return;
	if (is(a, "bell") || is(a, "horn")) soul.call("noise", is(a, "horn") || t.realm == 2 ? "horn" : t.realm == 3 ? "gong" : "bell"); if (is(a, "bell")) { const int r = t.realm; busy_act = 5; if (a.d.has("say")) { snd.toll(r == 3 ? "gong" : "bell_mid", X, y + 2, Z, 2, r == 3 ? 4.2f : 2.4f); ui->toast(a.d["say"]); return; } if (r == 2) { snd.toll("bighorn", X, y + 2, Z, 1, 5); ui->toast(S("Голос Большого Рога катится над лесом")); } else if (r == 3) { snd.toll("gong", X, y + 1, Z, 2, 4.2f); ui->toast(S("Гул гонга плывёт над крышами")); } else { snd.toll(r == 4 ? "bell_mid" : "bell_big", X, y + 1, Z, 2, 2.7f); ui->toast(S("Звон разносится над крышами")); } return; }
	if (is(a, "horn")) { busy_act = 5.2f; snd.at("horn", X, y, Z, 1, 14, 700); ui->toast(t.realm == 1 ? S("Эхо катится по горам и возвращается") : S("Рог гудит над лесом, и лес отвечает")); return; }
	if (is(a, "strike")) { busy_act = .26f; const Variant v = a.d.get("tone", 0); static const float TONE[7] = { 1, 1.125f, 1.25f, 1.333f, 1.5f, 1.667f, 1.875f }; const float k = float(v); snd.at("anvil", X, y, Z, .95f, 4, 80, t.id == 10001 && k >= 0 && k < 7 ? TONE[int(k)] : k > .2f ? k : 1.f); return; }
	if (is(a, "song")) { const Array n = a.d.get("notes", Array()); const float gap = float(a.d.get("gap", 220)) / 1000.f; for (int i = 0; i < n.size(); i++) if (float(n[i]) > 0) snd.note(float(n[i]), X, y, Z, .16f + i * gap); busy_act = n.size() * gap + .5f; const String s = a.d.get("toast", ""); if (!s.is_empty()) ui->toast(s); return; }
	if (is(a, "spin")) { busy_act = .3f; const int k = int(a.d["spin"]); if (k >= 0 && k < int(t.d->spins.size())) t.d->spins[size_t(k)].v += 6 + 2 * float(me.walked - std::floor(me.walked)); snd.at("hit", X, y, Z, .9f, 3, 40); return; }
	if (is(a, "do")) { busy_act = .6f; const String n = a.d.get("snd", "click"); snd.at(n.utf8().get_data(), X, y, Z, .8f, 3, 30); const Variant v = a.d.get("say", ""); String s; if (v.get_type() == Variant::ARRAY) { const Array l = v; if (l.size()) s = l[int(UtilityFunctions::randi() % uint32_t(l.size()))]; } else s = v; if (!s.is_empty()) ui->toast(s); return; } // мелкое дело со своими словами
	if (is(a, "well")) { busy_act = 2.6f; snd.play("cloth", .3f); snd.at("well", X, y, Z, 1, 4, 30); ui->toast(pick({ "Плюх! До воды далеко", "Плюх! По воде пошли круги", "Плюх! Эхо долго гуляет внизу" })); return; }
	if (is(a, "bathe")) { busy_act = 1; soul.call("bathe", bool(a.d.get("small", false))); return; }
	if (is(a, "dial")) { const Clock &c = w.heaven.clock; if (w.heaven.sun_dir.y < .05f) { ui->toast(S("Солнца нет, значит, и тени нет. Ночью время спрашивают у гонга")); return; } if (c.w.cover > .8f || c.w.sand > .6f || c.w.fog > .6f) { ui->toast(S("Небо затянуто, тень расплылась. Часы подождут, и вы подождите")); return; } const int m = int(std::round(c.min / 10) * 10), q = m % 60; snd.play("click", .5f); ui->toast(S("Край тени ") + S(q == 0 ? "точно на синей полосе" : q == 20 || q == 40 ? "на тонкой черте" : "между чертами") + S(". Сейчас около ") + itos(m / 60) + S(":") + (q < 10 ? S("0") : S("")) + itos(q)); return; }
	if (is(a, "view")) { busy_act = 2; look_around(); return; }
}
/** Осмотреться с высоты: чем выше, тем дальше видно. */
void Game::look_around() {
	const float up = std::max(0.f, me.body.y - world->land.ground(me.body.x + 60, me.body.z)), R = 900 + up * 90; std::vector<Tags::Tag> l;
	for (const auto &q : world->towns.list) { const double d = std::hypot(q->x - me.body.x, q->z - me.body.z); if (d < q->r * .8 || d > (q->id >= 10000 ? R * 3 : R)) continue; Tags::Tag g; g.x = q->x; g.z = q->z; g.y = std::max(0.f, world->land.height(q->x, q->z)) + (q->id >= 10000 ? 40.f : 12.f); g.name = q->name.is_empty() ? kind_name(*q) : q->name; g.sub = (q->name.is_empty() ? S("") : kind_name(*q) + S(" · ")) + (d > 950 ? String::num(d / 1000, 1).replace(".", ",") + S(" км") : itos(int(d / 10) * 10) + S(" м")); g.c = q->id >= 10000 ? Color(.98f, .86f, .55f) : Color(.97f, .93f, .84f); l.push_back(g); }
	std::sort(l.begin(), l.end(), [&](const auto &a, const auto &b) { return std::hypot(a.x - me.body.x, a.z - me.body.z) < std::hypot(b.x - me.body.x, b.z - me.body.z); }); if (l.size() > 40) l.resize(40); snd.play("find", .5f); ui->toast(l.empty() ? S("Вокруг только лес и небо") : S("Осмотритесь: места подписаны")); ui->tags->show_all(std::move(l), 18);
}
/** Уши героя: где он, какая погода, какой час. */
void Game::hear(float dt) {
	Sound::Ear e; const Heaven &h = world->heaven; const Clock &c = h.clock; const bool menu = phase == TITLE; const Vector3 p = cam->get_position(); e.x = p.x + world->ox; e.z = p.z + world->oz; e.y = p.y; e.yaw = me.yaw; e.realm = world->realm; e.night = h.night; e.hour = float(c.min / 60); e.year = c.year(); e.rain = c.w.rain; e.snow = c.w.snow; e.white = c.w.ground; e.wind = c.w.wind; e.cold = c.w.cold; e.menu = menu; e.still = ui->screen == Ui::PAUSE;
	if (const Room *r = world->towns.inside) { e.inside = 1; e.big = satf((r->rect.hx * r->rect.hz * (r->y1 - r->y0) - 160) / 2400); } else if (world->under > .01f) { e.inside = world->under; e.big = .75f; } snd.update(dt, e, world->towns, world->land, world->ox, world->oz); busy_act = std::max(0.f, busy_act - dt);
	const int now = int(c.min / 60); if (now == hour_was) return; const bool first = hour_was < 0; hour_was = now; if (first || menu || (now != 6 && now != 12 && now != 18 && now != 21)) return; // часы бьют четыре раза в сутки
	for (const auto &q : world->towns.list) { if (q->id < 10000 || q->state != 2 || !q->d || q->id == 10001) continue; for (const Act &a : q->d->acts) if (a.type == String("bell")) { snd.toll(q->id == 10003 ? "gong" : q->id == 10004 ? "bell_mid" : "bell_big", q->x + a.p.x, a.p.y, q->z + a.p.z, 3, q->id == 10003 ? 4.2f : 2.7f); break; } if (q->id == 10002) snd.toll("bighorn", q->x, q->y + 30, q->z, 2, 5.4f); }
}

} // namespace five
