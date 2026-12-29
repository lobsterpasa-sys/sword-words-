#pragma once
#include "pack.h"
#include "town.h"

// Мелкие вещи: всё, что держат в руках, кладут на землю и носят в рюкзаке.

namespace five {

struct Prop { std::string name; Ref<ArrayMesh> mesh; AABB box; };

class Props {
public:
	std::vector<Prop> all; const Looks *looks = nullptr;
	bool open(const String &path, const Looks *l); int find(const std::string &name) const { const auto it = ids.find(name); return it == ids.end() ? -1 : it->second; }
private:
	std::unordered_map<std::string, int> ids;
};

/** Одна вещь в сцене. */
class Held {
public:
	enum Where { OUT, ROOM, DYED, DYED_OUT }; // на улице, в комнате; крашеная в комнате и на улице (цвет — tint)
	int id = -1; Held() {} ~Held() { drop(); } Held(const Held &) = delete; Held &operator=(const Held &) = delete;
	void show(const Props &p, RID scenario, int id, const Transform3D &x, Where w, bool shade = true, const Color &tint = Color(1, 1, 1)); void hide(); void drop();
private:
	RID inst; int look = -1, shadow = -1; bool on = false; Color dye;
};

} // namespace five
