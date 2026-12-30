#pragma once
#include "pack.h"
#include "town.h"

// Мелкие вещи: всё, что держат в руках, кладут на землю и носят в рюкзаке.

namespace five {

/** Имя картинки и модели: у книг — по цвету, у кучки монет — по металлу (бронза, серебро, золото). */
inline std::string look_of(const std::string &id, int c) { return id == "book" && c % 5 ? id + std::to_string(c % 5) : id == "coins" && c % 3 ? id + std::to_string(c % 3) : id; }

struct Prop { std::string name; Ref<ArrayMesh> mesh; AABB box; };

class Props {
public:
	std::vector<Prop> all; const Looks *looks = nullptr;
	bool open(const String &path, const Looks *l); int find(const std::string &name) const { const auto it = ids.find(name); return it == ids.end() ? -1 : it->second; }
	/** Модель вещи из рюкзака. */
	int item(const std::string &id, int c = 0) const { return find("i." + look_of(id, c)); }
private:
	std::unordered_map<std::string, int> ids;
};

/** Длинные вещи кладут плашмя. */
bool long_item(const std::string &id);

/** Одна вещь в сцене. */
class Held {
public:
	enum Where { OUT, ROOM, DYED, DYED_OUT, HAND, HAND_ROOM }; // на улице, в комнате; крашеная в комнате и на улице (цвет — tint)
	int id = -1; Held() {} ~Held() { drop(); } Held(const Held &) = delete; Held &operator=(const Held &) = delete;
	void show(const Props &p, RID scenario, int id, const Transform3D &x, Where w, bool shade = true, const Color &tint = Color(1, 1, 1)); void hide(); void drop();
private:
	RID inst; int look = -1, shadow = -1; bool on = false; Color dye;
};

} // namespace five
