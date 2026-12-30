#pragma once
#include "jobs.h"
#include "pack.h"

// Люди: из одного тела и нескольких форм складывается любой житель — рост, возраст, лицо, одежда в несколько слоёв, волосы.

namespace five {

constexpr int SECT = 8; // клинья юбки

/** Как выглядит человек. */
struct Look {
	struct Item { int id = 0; uint32_t main = 0x808080, trim = 0x404040; uint8_t fabric = 0, pattern = 0, trimw = 0, dirt = 30; };
	float sex = 1, age = 30, muscle = .5f, weight = .5f, height = .5f, prop = .5f, race[3] = { 1, 0, 0 };
	std::vector<std::pair<int, float>> face; std::vector<Item> wear; // одежда — изнутри наружу
	int hair = -1, beard = -1, skin = 0, brow = 0; uint32_t hairc = 0x4a3420, eye = 0x5a7a8a, tint = 0xffffff, beltc = 0; float stubble = 0, freckle = 0, grey = 0;
	std::string props; // что висит на поясе и за спиной: «+hipsword +sidebag »
};

/** Готовые сетки человека: ближняя (кожа, одежда, волосы) и дальняя (одна раскрашенная). */
struct Built {
	std::vector<Dictionary> near, far; std::vector<int> mat; // 0 кожа, 1 ткань, 2 волосы
	std::vector<Vector3> joint; Vector3 skirt[SECT * 2], hair[2]; float height = 1.7f, hip = .9f, ring = .16f, ring2 = .2f; AABB box; int tris[4] = { 0, 0, 0, 0 };
};

class Folk {
public:
	struct Wear { std::string name; int n = 0, layer = 0; float sex = 1, h = 1.75f, metres = 1, margin = .03f, hat = 0; const uint16_t *at; const uint8_t *w; const int16_t *off; const uint16_t *uv, *weld; const uint8_t *bone, *bw, *cover, *ao, *edge; const uint16_t *lod[4]; int ni[4]; const uint16_t *belt = nullptr; };
	struct Hair { std::string name, who; int n = 0, kind = 0, layer = 0; float h = 1.75f; const uint16_t *at; const uint8_t *w; const int16_t *off, *uv; const int8_t *nor, *tan; const uint8_t *ao, *bone, *bw; const uint16_t *lod[4]; int ni[4]; const uint16_t *rootat = nullptr; const uint8_t *root = nullptr; int nroot = 0; };
	struct Trait { std::string name; const uint16_t *ia = nullptr, *ib = nullptr; const int16_t *da = nullptr, *db = nullptr; int na = 0, nb = 0; float ka = 0, kb = 0; };
	struct Clip { std::string name; int n = 0, cyc = 0; bool loop = true; float speed = 0, sec = 1; const int16_t *q; const float *r; };
	struct Unit { std::string name; std::vector<int> bone; const float *rot; }; // движение мышц лица: вектор поворота у нескольких костей
	std::vector<Clip> clip; std::vector<Unit> unit; float hiph = .95f;
	int find_clip(const char *name) const { for (size_t i = 0; i < clip.size(); i++) if (clip[i].name == name) return int(i); return -1; }
	int find_unit(const char *name) const { for (size_t i = 0; i < unit.size(); i++) if (unit[i].name == name) return int(i); return -1; }
	std::vector<Wear> wear; std::vector<Hair> hair; std::vector<Trait> trait; std::vector<std::string> bones; std::vector<int> parent, far1, far2;
	int n = 0, nskin = 0, K = 0, nb = 0, nbody = 0, nfing = 0, skins = 0; // вершин основы, вершин кожи, форм, костей
	bool open(const String &dir, const std::function<Ref<Shader>(const char *)> &shader);
	bool ready() const { return n > 0; }
	int find(const char *name) const { for (size_t i = 0; i < wear.size(); i++) if (wear[i].name == name) return int(i); return -1; }
	int find_hair(const char *name) const { for (size_t i = 0; i < hair.size(); i++) if (hair[i].name == name) return int(i); return -1; }
	int bone(const char *name) const { for (size_t i = 0; i < bones.size(); i++) if (bones[i] == name) return int(i); return -1; }
	int total() const { return nb + SECT * 2 + 2; } int few() const { return nbody + SECT * 2 + 2; }
	std::shared_ptr<Built> build(const Look &k) const;
	/** Подобрать рост в метрах. */
	void stretch(Look &k, float metres) const; // можно из любого потока
	Ref<ShaderMaterial> skin, cloth, strand, crowd;

private:
	PackedByteArray raw; const uint8_t *base = nullptr; const float *mean = nullptr, *bscale = nullptr, *coef = nullptr, *jmean = nullptr, *jbasis = nullptr, *hang = nullptr; const int16_t *basis = nullptr; const uint8_t *bi = nullptr, *bw = nullptr, *tone = nullptr; const uint16_t *sat = nullptr, *suv = nullptr, *slod[4], *cage = nullptr, *over = nullptr, *overs = nullptr; const uint8_t *overw = nullptr; int sni[4], ncage = 0, nover = 0; int sole = 0, crown = 0, M = 0;
	struct Eye { int n = 0, nt = 0; const uint16_t *at, *tri; const int8_t *d; } eye[2]; std::vector<std::vector<int>> tags;
	void shape(const Look &k, std::vector<Vector3> &V, std::vector<Vector3> &J) const;
};

} // namespace five
