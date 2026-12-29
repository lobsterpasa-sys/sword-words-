#pragma once
#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <functional>
#include <map>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <unordered_map>
#include <vector>

#include <godot_cpp/classes/array_mesh.hpp>
#include <godot_cpp/classes/camera3d.hpp>
#include <godot_cpp/classes/environment.hpp>
#include <godot_cpp/classes/file_access.hpp>
#include <godot_cpp/classes/image.hpp>
#include <godot_cpp/classes/image_texture.hpp>
#include <godot_cpp/classes/mesh_instance3d.hpp>
#include <godot_cpp/classes/node3d.hpp>
#include <godot_cpp/classes/rendering_server.hpp>
#include <godot_cpp/classes/resource_loader.hpp>
#include <godot_cpp/classes/shader.hpp>
#include <godot_cpp/classes/shader_material.hpp>
#include <godot_cpp/classes/texture2d_array.hpp>
#include <godot_cpp/variant/utility_functions.hpp>

namespace five {
using namespace godot;
inline float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
inline float satf(float x) { return clampf(x, 0.f, 1.f); }
inline float lerpf(float a, float b, float t) { return a + (b - a) * t; }
inline float smooth(float a, float b, float x) { const float t = satf((x - a) / (b - a)); return t * t * (3.f - 2.f * t); }
inline float damp(float a, float b, float k, float dt) { return b + (a - b) * std::exp(-k * dt); }
constexpr float PI_F = 3.14159265358979f, TAU_F = 6.28318530717959f;
/** Строка движка из обычного текста (кириллица — в UTF-8). */
inline String S(const char *s) { return String::utf8(s); }
inline String txt(const char *s) { return S(s); }
template <class T> const T &txt(const T &v) { return v; }
template <class... A> void say(const A &...a) { UtilityFunctions::print(txt(a)...); }
template <class... A> void oops(const A &...a) { UtilityFunctions::push_error(txt(a)...); }
constexpr uint32_t LEAF_SHADE = 2; // слой теней от листвы: его видит только солнце, а фонари нет
} // namespace five
