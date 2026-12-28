#include "sound.h"
#include <godot_cpp/classes/audio_server.hpp>
#include <godot_cpp/classes/file_access.hpp>

namespace five {

static float db(float v) { return v < 1e-4f ? -80.f : 20.f * std::log10(v); }
static StringName bus(const char *s) { return StringName(s); }

bool Sound::setup(Node3D *root_, const String &data) {
	root = root_; file = data + S("/sound.bin"); Ref<FileAccess> f = FileAccess::open(file, FileAccess::READ); if (f.is_null() || f->get_32() != 0x31534b50) { oops("нет звуков: ", file); return false; }
	const int n = int(f->get_32()); for (int i = 0; i < n; i++) { const int l = f->get_8(); const PackedByteArray b = f->get_buffer(l); std::string s((const char *)b.ptr(), size_t(l)); Clip c; c.off = f->get_32(); c.size = f->get_32(); bank[s] = c; size_t e = s.size(); while (e > 0 && isdigit(s[e - 1])) e--; sets[s.substr(0, e)].push_back(s); }
	AudioServer *as = AudioServer::get_singleton(); const auto add = [&](const char *name) { const int i = as->get_bus_count(); as->add_bus(i); as->set_bus_name(i, name); as->set_bus_send(i, "Master"); return i; }; const int m = add("Music"), a = add("Amb"), x = add("Fx"); (void)m;
	echo.instantiate(); echo->set_room_size(.75f); echo->set_damping(.45f); echo->set_spread(.9f); echo->set_hpf(.12f); echo->set_dry(1); echo->set_wet(0); as->add_bus_effect(x, echo); muff.instantiate(); muff->set_cutoff(18000); muff->set_resonance(.4f); as->add_bus_effect(a, muff);
	for (int i = 0; i < 10; i++) { AudioStreamPlayer *p = memnew(AudioStreamPlayer); p->set_bus(bus("Fx")); root->add_child(p); flat.push_back(p); } for (int i = 0; i < 14; i++) { AudioStreamPlayer3D *p = memnew(AudioStreamPlayer3D); p->set_bus(bus("Fx")); p->set_max_db(0); p->set_panning_strength(.9f); p->set_attenuation_filter_cutoff_hz(3800); p->set_attenuation_filter_db(-14); root->add_child(p); spots.push_back({ p, 0, 0, 0 }); }
	song = memnew(AudioStreamPlayer); song->set_bus(bus("Music")); root->add_child(song); say("звуков ", int(bank.size())); return true;
}
void Sound::volumes(float all, float music, float amb, float fx) { AudioServer *as = AudioServer::get_singleton(); if (as->get_bus_index("Fx") < 0) return; as->set_bus_volume_db(0, db(all * all * 1.6f)); as->set_bus_mute(0, all < .005f); as->set_bus_volume_db(as->get_bus_index("Music"), db(music)); as->set_bus_volume_db(as->get_bus_index("Amb"), db(amb)); as->set_bus_volume_db(as->get_bus_index("Fx"), db(fx)); }
Ref<AudioStream> Sound::clip(const std::string &name, bool loop) {
	auto it = bank.find(name); if (it == bank.end()) return Ref<AudioStream>(); Clip &c = it->second; if (c.s.is_null()) { Ref<FileAccess> f = FileAccess::open(file, FileAccess::READ); if (f.is_null()) return Ref<AudioStream>(); f->seek(c.off); c.s = AudioStreamOggVorbis::load_from_buffer(f->get_buffer(c.size)); } if (c.s.is_valid() && loop) c.s->set_loop(true); return c.s;
}
/** Имя набора → один из звуков, но не тот же, что в прошлый раз. */
std::string Sound::pick(const char *name) { auto it = sets.find(name); if (it == sets.end()) return name; const int n = int(it->second.size()); int i = int(rnd(0, float(n))) % n, &l = last[name]; if (n > 1 && i == l - 1) i = (i + 1) % n; l = i + 1; return it->second[size_t(i)]; }
Sound::Bed &Sound::bed(const char *name) { for (Bed &b : beds) if (b.name == name) return b; Bed b; b.name = name; b.p = memnew(AudioStreamPlayer); b.p->set_bus(bus("Amb")); root->add_child(b.p); beds.push_back(b); return beds.back(); }

void Sound::play(const char *name, float k, float pitch) { if (bank.empty()) return; const Ref<AudioStream> s = clip(pick(name)); if (s.is_null()) return; AudioStreamPlayer *p = flat[flat_i++ % flat.size()]; p->set_stream(s); p->set_volume_db(db(k)); p->set_pitch_scale(pitch * rnd(.96f, 1.04f)); p->play(); }
void Sound::at(const char *name, double x, float y, double z, float k, float ref, float far, float pitch) {
	if (bank.empty()) return; const Ref<AudioStream> s = clip(pick(name)); if (s.is_null()) return; Spot *b = nullptr; for (Spot &q : spots) if (!q.p->is_playing()) { b = &q; break; } if (!b) { b = &spots[size_t(rnd(0, float(spots.size()))) % spots.size()]; }
	b->x = x; b->y = y; b->z = z; b->p->set_stream(s); b->p->set_unit_size(ref); b->p->set_max_distance(far); b->p->set_volume_db(db(k)); b->p->set_pitch_scale(far > 500 || std::string(name) == "chime" ? pitch : pitch * rnd(.96f, 1.04f)); b->p->set_meta("go", true);
}
void Sound::step(int surface, float k, float white) {
	static const char *N[8] = { "step_grass", "step_dirt", "step_stone", "step_wood", "step_sand", "step_snow", "step_shallow", "step_swim" }; const char *n = N[std::max(0, std::min(7, surface))]; if (white > .4f && surface <= 2) n = "step_snow"; play(n, .10f + .34f * k, k > .9f ? 1.04f : 1.f);
}
void Sound::toll(const char *name, double x, float y, double z, int n, float gap) { for (int i = 0; i < n; i++) later.push_back({ name, x, z, y, i * gap, 1, 55, 950, 1 }); }

/** Ближайшая вода, огонь, мельница; дома и лес вокруг. */
void Sound::sources(const Ear &e, Towns &towns, const Land &land) {
	struct C { std::string kind; double x, z; float y, v; }; std::vector<C> all; town_k = farm_k = 0;
	for (auto &q : towns.list) {
		Town &t = *q; const double dx = e.x - t.x, dz = e.z - t.z, d = std::hypot(dx, dz); if (t.kind != 0 || t.id >= 10000 || d < t.r + 60) { const float near = satf(1.f - float((d - t.r) / 90)); if (t.id >= 10000) town_k = std::max(town_k, satf(1.f - float((d - 230) / 90))); else if (!t.name.is_empty()) { town_k = std::max(town_k, near * .8f); farm_k = std::max(farm_k, near); } }
		if (t.state != 2 || !t.d || d > t.r + 140) continue; const float ey = e.y; const auto add = [&](const String &k, const Vector3 &p, float R, float K, bool room) { const float D = std::sqrt(float((dx - p.x) * (dx - p.x) + (dz - p.z) * (dz - p.z)) + (ey - p.y) * (ey - p.y) * .7f); if (D >= R) return; const float v = std::pow(1 - D / R, 2.f) * K * (room || e.inside < .5f ? 1.f : .3f); if (v > .004f) all.push_back({ std::string(k.utf8().get_data()), t.x + p.x, t.z + p.z, p.y, v }); };
		for (const SoundAt &s : t.d->sounds) add(s.kind, s.p, s.r > 0 ? s.r : 24, s.k > 0 ? s.k : .6f, false); for (const Room &r : t.d->rooms) if (r.shown) for (const Fire &f : r.flames) if (f.s > .16f && !f.off && (f.when != 2)) add(S("fire"), f.p, 9 + f.s * 14, std::min(1.f, f.s * 2.2f), true);
	}
	if (water_d < 60 && sea_k < .5f) { const float v = std::pow(satf(1 - water_d / 46.f), 2.f) * .8f * (1 - e.inside * .7f); if (v > .004f) all.push_back({ "river", water_x, water_z, 0, v }); }
	for (Near &n : nears) { n.want = 0; n.alive = false; } std::sort(all.begin(), all.end(), [](const C &a, const C &b) { return a.v > b.v; }); std::unordered_map<std::string, int> cnt; int total = 0;
	for (const C &c : all) {
		if (cnt[c.kind] >= 2 || total >= 7) continue; Near *b = nullptr; for (Near &n : nears) if (n.kind == c.kind && !n.alive && n.v > .004f && std::hypot(n.x - c.x, n.z - c.z) < (c.kind == "river" ? 30 : .5)) { b = &n; break; } bool close = false; for (const Near &n : nears) if (n.alive && n.kind == c.kind && std::hypot(n.x - c.x, n.z - c.z) < 3) close = true; if (close) continue;
		if (!b) for (Near &n : nears) if (n.kind == c.kind && !n.alive && n.v <= .004f) { b = &n; break; } if (!b) { const Ref<AudioStream> s = clip(c.kind, true); if (s.is_null() || nears.size() > 24) continue; Near n; n.kind = c.kind; n.p = memnew(AudioStreamPlayer3D); n.p->set_bus(bus("Fx")); n.p->set_attenuation_model(AudioStreamPlayer3D::ATTENUATION_DISABLED); n.p->set_panning_strength(.8f); n.p->set_stream(s); root->add_child(n.p); nears.push_back(n); b = &nears.back(); }
		b->x = c.x; b->y = c.y; b->z = c.z; b->want = c.v; b->alive = true; cnt[c.kind]++; total++;
	}
	(void)land;
}
void Sound::birds(float dt, const Ear &e, const Land &land) {
	bird_t -= dt; if (bird_t > 0) return; const bool wet = e.rain > .25f || e.snow > .3f, cold = e.cold > .75f; const bool day = e.night < .4f; const float busy = day ? (e.hour < 9 ? 1.7f : e.hour > 17.5f ? 1.25f : 1.f) : .35f; bird_t = rnd(1.4f, 6.5f) / (busy * (.6f + .7f * std::max(leaf_k, town_k * .6f))); if (e.inside > .5f) { bird_t *= 2; if (rnd() < .6f) return; } if (wet && rnd() < .85f) return; if (cold && rnd() < .6f) return;
	const float spring = satf(1 - std::fabs(e.year - (e.year > .5f ? 1.f : 0.f)) * 4); std::vector<std::pair<const char *, float>> L; const auto add = [&](const char *n, float w) { if (w > .001f) L.push_back({ n, w }); }; const float f = leaf_k, t = town_k, o = std::max(0.f, 1 - f - t);
	if (day) { // у каждой страны свои голоса
		switch (e.realm) {
			case 1: add("bird_tit", f * 1.2f); add("bird_drum", f * .6f); add("bird_raven", .35f + o * .5f); add("bird_finch", f * .7f); add("bird_sparrow", t * 1.2f); break;
			case 2: add("bird_blackbird", f * 1.3f); add("bird_finch", f); add("bird_cuckoo", f * .5f * (.3f + spring)); add("bird_drum", f * .8f); add("bird_tit", f); add("bird_sparrow", t * .6f); add("bird_raven", .1f); break;
			case 3: add("bird_bulbul", f * 1.6f + t * .7f); add("bird_hoopoe", f * .7f + .1f); add("bird_dove", t * 1.2f + f * .4f); add("bird_sparrow", t * 1.2f); add("bird_raven", o * .12f); break;
			case 4: add("bird_sparrow", t * 1.5f); add("bird_blackbird", f * .8f); add("bird_dove", t * .7f); add("bird_finch", f * .8f); add("bird_lark", o * .6f); break;
			default: add("bird_tit", f); add("bird_finch", f * 1.1f); add("bird_blackbird", f * .9f * (e.hour < 9 || e.hour > 17 ? 2.f : .7f)); add("bird_cuckoo", f * .35f * (.3f + spring)); add("bird_drum", f * .45f); add("bird_lark", o * 1.1f); add("bird_sparrow", t * 1.6f); add("bird_dove", t * .7f); add("bird_raven", .10f);
		}
		if (sea_k > .1f) add("bird_gull", sea_k * 3.5f); if (e.hour < 8.2f && e.hour > 4.2f) add("bird_rooster", (farm_k + t * .6f) * (e.hour < 7 ? .9f : .35f));
	} else { if (!cold) add("bird_nightingale", e.realm == 3 ? 0 : f * 1.2f * (.25f + spring)); add("bird_owl", f * .8f + farm_k * .3f); if (e.hour < 6 && e.hour > 3.8f) add("bird_rooster", farm_k + t * .6f); }
	float sum = 0; for (auto &q : L) sum += q.second; if (sum < .05f) return; float r = rnd(0, sum); const char *n = L.back().first; for (auto &q : L) { if (r < q.second) { n = q.first; break; } r -= q.second; }
	const std::string s = n; const bool far = s == "bird_cuckoo" || s == "bird_owl" || s == "bird_rooster" || s == "bird_raven" || s == "bird_drum"; const float a = rnd(0, 6.2832f), d = far ? rnd(35, 80) : rnd(9, 34), h = s == "bird_lark" ? rnd(25, 45) : s == "bird_gull" ? rnd(12, 30) : s == "bird_rooster" ? 1 : rnd(4, 10); const double x = e.x + std::sin(a) * d, z = e.z + std::cos(a) * d; bird_n++;
	at(n, x, std::max(0.f, land.height(x, z)) + h, z, (far ? .55f : .34f) * rnd(.6f, 1.f) * (e.inside > .5f ? .35f : 1.f), far ? 26.f : 9.f, far ? 170.f : 90.f, rnd(.95f, 1.05f));
}
void Sound::music(float dt, const Ear &e) {
	if (e.menu != song_menu) { song_menu = e.menu; song_wait = e.menu ? .6f : 14.f; if (song->is_playing()) song_v = std::min(song_v, .999f); } const bool wrong = song->is_playing() && song->has_meta("menu") && bool(song->get_meta("menu")) != e.menu;
	if (wrong) { song_v -= dt * .5f; if (song_v <= 0) { song->stop(); song_v = 0; } else song->set_volume_db(db(song_v)); return; } if (song->is_playing()) { song_v = std::min(1.f, song_v + dt * .8f); song->set_volume_db(db(song_v)); return; }
	song_wait -= dt; if (song_wait > 0) return; std::string n = "song_title"; if (!e.menu) { if (e.night > .55f) n = "song_night" + std::to_string(song_n % 3); else n = "song_" + std::to_string(std::max(0, std::min(4, e.realm))) + std::to_string(song_n % 2); } song_n++; const Ref<AudioStream> s = clip(n); if (s.is_null()) { song_wait = 60; return; }
	song->set_stream(s); song->set_meta("menu", e.menu); song_v = .2f; song->set_volume_db(db(song_v)); song->play(); song_wait = e.menu ? 6.f : rnd(45, 120);
}
void Sound::update(float dt, const Ear &e, Towns &towns, const Land &land, double ox, double oz) {
	if (bank.empty()) return; music(dt, e); const float w = e.wind, high = satf((e.y - 60) / 160), out = 1 - e.inside;
	water_t -= dt; if (water_t <= 0) { // где вода и сколько её
		water_t = .5f; float best = 1e9f; int wet = 0, tot = 0; for (int k = 0; k < 16; k++) { const float a = k * .3926991f; bool hit = false; for (const float r : { 4.f, 9.f, 16.f, 26.f, 38.f, 54.f, 80.f, 130.f, 210.f, 320.f }) { const double x = e.x + std::sin(a) * r, z = e.z + std::cos(a) * r; const bool q = land.height(x, z) < -.05f; if (r > 60) { tot++; wet += q; } if (q && !hit) { hit = true; if (r < best) { best = r; water_x = x; water_z = z; } } } }
		water_d = land.height(e.x, e.z) < 0 ? 0.f : best; const float open = float(wet) / std::max(1, tot); sea_k = satf((open - .16f) * 4.5f) * satf(1.25f - water_d / 260.f); float c[8]; land.cover(e.x, e.z, c); leaf_k += (satf(std::max(c[6], e.forest)) - leaf_k) * .35f;
	}
	near_t -= dt; if (near_t <= 0) { near_t = .22f; sources(e, towns, land); }
	const bool cold = e.cold > .55f, wetair = e.rain > .3f; bed("wind").want = (.10f + .55f * w * w + .30f * high) * (.30f + .70f * out); bed("leaves").want = leaf_k * (.12f + .75f * w) * out * (cold && e.realm != 2 ? .5f : 1.f); bed("rain").want = e.rain * .85f * (out + e.inside * .10f); bed("rain_in").want = e.rain * .9f * e.inside; bed("sea").want = sea_k * (.85f + .3f * w) * (.25f + .75f * out);
	bed("crickets").want = satf((e.night - .35f) * 2.5f) * (cold || wetair ? 0.f : 1.f) * (e.realm == 1 ? .35f : .8f) * (.25f + .75f * out) * (1 - satf(town_k - farm_k) * .6f); bed("cicadas").want = (e.realm == 3 || e.realm == 4) && !cold && !wetair ? satf(leaf_k * 1.3f) * satf(1 - e.night * 3) * .8f * out : 0.f; bed("frogs").want = e.night > .4f && !cold && water_d < 70 && sea_k < .3f && e.realm != 3 ? satf(1 - water_d / 70) * .55f * out : 0.f; bed("lap").want = satf(1 - water_d / 26) * (sea_k > .3f ? .25f : .5f) * out;
	const float K = e.menu ? .7f : 1.f; for (Bed &b : beds) { b.v = damp(b.v, b.want * K, 1.6f, dt); const bool on = b.v > .003f; if (on && !b.p->is_playing()) { b.p->set_stream(clip(b.name, true)); b.p->play(rnd(0, 8)); } else if (!on && b.p->is_playing()) b.p->stop(); if (on) b.p->set_volume_db(db(b.v)); }
	for (Near &n : nears) { n.v = damp(n.v, n.want, 3.2f, dt); if (n.want == 0 && n.v < .004f) { n.v = 0; if (n.p->is_playing()) n.p->stop(); continue; } n.p->set_position(Vector3(float(n.x - ox), n.y, float(n.z - oz))); n.p->set_volume_db(db(n.v)); if (!n.p->is_playing()) n.p->play(rnd(0, 6)); }
	for (size_t i = 0; i < later.size();) { Later &l = later[i]; l.t -= dt; if (l.t > 0) { i++; continue; } const Later q = l; later.erase(later.begin() + long(i)); at(q.name.c_str(), q.x, q.y, q.z, q.k * (e.inside > .5f ? .45f : 1.f), q.ref, q.far, q.pitch); }
	for (Spot &s : spots) { const bool go = s.p->has_meta("go"); if (!go && !s.p->is_playing()) continue; s.p->set_position(Vector3(float(s.x - ox), s.y, float(s.z - oz))); if (go) { s.p->remove_meta("go"); s.p->play(); } }
	if (!e.still) birds(dt, e, land); wet = damp(wet, e.inside * (.05f + .34f * e.big), 2.5f, dt); echo->set_wet(wet); echo->set_room_size(.35f + .55f * e.big); cut = damp(cut, e.inside > .5f ? 1500.f + 1800.f * e.big : 18000.f, 4, dt); muff->set_cutoff(std::min(18000.f, cut));
}
String Sound::now() const {
	String s = S("вода ") + String::num(std::min(water_d, 999.f), 0) + S(" м, море ") + String::num(sea_k, 2) + S(", лес ") + String::num(leaf_k, 2) + S(", селение ") + String::num(town_k, 2) + S("; фон:"); for (const Bed &b : beds) if (b.v > .02f) s += S(" ") + S(b.name.c_str()) + S(" ") + String::num(b.v, 2); s += S("; рядом:"); for (const Near &n : nears) if (n.v > .01f) s += S(" ") + S(n.kind.c_str()) + S(" ") + String::num(n.v, 2); s += S("; птиц ") + itos(bird_n); if (song && song->is_playing()) s += S("; музыка"); return s;
}

} // namespace five
