#pragma once
#include "town.h"
#include <godot_cpp/classes/image_texture3d.hpp>

// Свет, посчитанный заранее: сколько неба видно из каждой точки места и как туда достают фонари. Под навесами и в узких улочках темнее, на площади светло.

namespace five {

struct Vis {
	float x0 = 0, y0 = 0, z0 = 0, cell = 1; int nx = 0, ny = 0, nz = 0; std::vector<uint8_t> sky, lamp; // в осях места
	Ref<ImageTexture3D> tsky, tlamp; bool keep = false; std::vector<uint8_t> open; // open — сколько неба видно, для глаз: в пещере они привыкают к темноте
	float sky_at(float x, float y, float z) const;
	void upload();
};
/** Крона: рассеивает свет, но не закрывает его совсем. */
struct Crown { float x, y, z, rx, ry; };
void build_vis(const std::vector<Surf> &surfs, const std::vector<Crown> &crowns, const TownData &d, const std::function<float(float, float)> &ground, float cell, int threads, Vis &o);
PackedByteArray pack_vis(const Vis &v);
bool read_vis(const PackedByteArray &raw, Vis &v);

} // namespace five
