#pragma once
#include "common.h"

// Чтение файлов мира, приготовленных строителем (tools/bake).

namespace five {

/** Последовательное чтение из памяти. */
struct In {
	const uint8_t *p = nullptr, *e = nullptr;
	In() {}
	In(const PackedByteArray &a) : p(a.ptr()), e(a.ptr() + a.size()) {}
	template <class T> T get() { T v; memcpy(&v, p, sizeof(T)); p += sizeof(T); return v; }
	uint8_t u8() { return *p++; }
	int16_t i16() { return get<int16_t>(); }
	uint16_t u16() { return get<uint16_t>(); }
	uint32_t u32() { return get<uint32_t>(); }
	float f32() { return get<float>(); }
	String str() { const int n = u16(); String s = String::utf8((const char *)p, n); p += n; return s; }
	bool left(size_t n) const { return size_t(e - p) >= n; }
};

/** Прочесть файл и распаковать (пусто, если файла нет или он испорчен). */
PackedByteArray load_packed(const String &path);

/** Набор слоёв, приготовленный texpack.gd. crisp — с самым подробным уровнем из второго архива, если он есть. */
Ref<Texture2DArray> load_layers(const String &path, bool crisp = true); void thin_layers(bool on); // слабому телефону — без самого подробного уровня
/** Найти второй архив (чёткие материалы) рядом с игрой: распакованный или ещё нет. */
bool find_crisp(const String &data);
bool has_crisp();

/** Поверхность в памяти: обычные числа, готовые к отправке на видеокарту. */
struct Surf {
	int kind = 0, a = 0, b = 0;
	uint32_t n = 0, ni = 0;
	Vector3 lo, hi;
	std::vector<Vector3> P;
	std::vector<int8_t> N;	// нормаль и сезонность
	std::vector<uint8_t> C, M; // цвет + затенение; слой, свечение, глянец, случайность
	std::vector<Vector2> T;
	std::vector<uint32_t> I;
};
void read_surf(In &in, Surf &s);
/** Поверхность → сетка движка. material — чем рисовать. */
void add_surface(const Ref<ArrayMesh> &mesh, const Surf &s, const Ref<Material> &material);

} // namespace five
