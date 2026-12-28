#pragma once
#include "land.h"
#include "town.h"
#include <godot_cpp/classes/audio_effect_low_pass_filter.hpp>
#include <godot_cpp/classes/audio_effect_reverb.hpp>
#include <godot_cpp/classes/audio_stream_ogg_vorbis.hpp>
#include <godot_cpp/classes/audio_stream_player.hpp>
#include <godot_cpp/classes/audio_stream_player3d.hpp>

// Звук: шаги, двери, ветер, вода, огонь, птицы пяти стран, колокола и музыка. Сами звуки приготовлены tools/bake/sound.py и music.py.

namespace five {

class Sound {
public:
	/** Что сейчас вокруг ушей героя. */
	struct Ear { double x = 0, z = 0; float y = 0, yaw = 0, inside = 0, big = 0; int realm = 0; float night = 0, hour = 12, year = 0, rain = 0, snow = 0, white = 0, wind = 0, cold = 0, forest = 0; bool menu = false, still = false; };
	bool setup(Node3D *root, const String &data);
	void volumes(float all, float music, float amb, float fx);
	/** Звук без места: меню, страницы, собственные шаги. */
	void play(const char *name, float k = 1, float pitch = 1);
	/** Звук в точке мира. ref — расстояние, на котором он звучит в полную силу. */
	void at(const char *name, double x, float y, double z, float k = 1, float ref = 2.4f, float far = 46, float pitch = 1);
	/** Звонкая нота заданной высоты (Гц) через t секунд: дудочки, бубенцы, шкатулки. */
	void note(float hz, double x, float y, double z, float t) { later.push_back({ "chime", x, z, y, t, .6f, 4, 70, hz / 1000.f }); }
	void step(int surface, float k, float white);
	/** Колокол, гонг или рог: n ударов. */
	void toll(const char *name, double x, float y, double z, int n, float gap);
	void update(float dt, const Ear &e, Towns &towns, const Land &land, double ox, double oz);
	int count() const { return int(bank.size()); }
	String now() const; // что слышно — для проверки

private:
	struct Clip { uint32_t off = 0, size = 0; Ref<AudioStreamOggVorbis> s; }; std::unordered_map<std::string, Clip> bank; std::unordered_map<std::string, std::vector<std::string>> sets; std::unordered_map<std::string, int> last; String file; Node3D *root = nullptr;
	Ref<AudioStream> clip(const std::string &name, bool loop = false); std::string pick(const char *name);
	struct Bed { std::string name; AudioStreamPlayer *p = nullptr; float v = 0, want = 0; }; std::vector<Bed> beds; Bed &bed(const char *name);
	struct Spot { AudioStreamPlayer3D *p = nullptr; double x = 0, z = 0; float y = 0; }; std::vector<Spot> spots; std::vector<AudioStreamPlayer *> flat; size_t flat_i = 0;
	struct Near { std::string kind; AudioStreamPlayer3D *p = nullptr; double x = 0, z = 0; float y = 0, v = 0, want = 0; bool alive = false; }; std::vector<Near> nears; float near_t = 0;
	struct Later { std::string name; double x, z; float y, t, k, ref, far, pitch; }; std::vector<Later> later;
	Ref<AudioEffectReverb> echo; Ref<AudioEffectLowPassFilter> muff; float wet = 0, cut = 18000;
	AudioStreamPlayer *song = nullptr; float song_wait = 9, song_v = 0; bool song_menu = false; int song_n = 0; void music(float dt, const Ear &e);
	float bird_t = 3, water_t = 0, water_d = 1e9f, sea_k = 0, town_k = 0, farm_k = 0, leaf_k = 0; double water_x = 0, water_z = 0; int bird_n = 0; void birds(float dt, const Ear &e, const Land &land); void sources(const Ear &e, Towns &towns, const Land &land);
	float rnd(float a = 0, float b = 1) { seed = seed * 1664525u + 1013904223u; return a + (b - a) * float((seed >> 8) & 0xffffff) / 16777216.f; } uint32_t seed = 20261;
};

} // namespace five
