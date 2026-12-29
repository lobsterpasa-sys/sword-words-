#pragma once
#include "figure.h"
#include "props.h"

// Руки героя от первого лица. Это настоящие предплечья и кисти из того же тела, что у жителей: кожа, рукав, пальцы. Каждая рука берётся за вещь своим хватом.

namespace five {

class Hands {
public:
	Hands() {} ~Hands() { drop(); } Hands(const Hands &) = delete; Hands &operator=(const Hands &) = delete;
	struct Grip { Transform3D at; float curl[5] = { .3f, .3f, .3f, .3f, .3f }, spread = 0; Vector3 elbow; float wrap = 0, wrap_z = 0; /* держит вещь такого радиуса; насколько её ось позади костяшек */ }; // хват в координатах камеры: +Y к большому пальцу, +Z от запястья; сжатие большого и остальных пальцев; локоть
	/** Собрать руки (в чужом потоке). */
	void dress(const Folk *f, Jobs *j, RID scenario, const Look &k, const Ref<Material> &skin, const Ref<Material> &cloth); bool ready() const { return body.ready() && side[0].mesh.is_valid(); }
	void show(int s, const Transform3D &cam, const Grip &g); void hide(int s); void drop();

private:
	Figure body; const Folk *f = nullptr; RID sc; struct Side { RID mesh, inst, bones; bool on = false; std::vector<int> all; } side[2]; std::shared_ptr<bool> alive; void cut(int s, const Ref<Material> &skin, const Ref<Material> &cloth);
};

} // namespace five
