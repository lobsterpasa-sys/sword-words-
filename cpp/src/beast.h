#pragma once
#include "pack.h"

// Звери: тело с костями, походка от шага до галопа, позы, взгляд, хвост и уши. Модели лепит tools/bake/beasts.

namespace five {

/** Порода: сетки, суставы, повадки. */
struct Breed {
	std::string name; std::vector<std::string> bones; std::vector<int> parent; std::vector<Vector3> J; Vector3 end; float size = 1, tall = .3f; Dictionary act; struct Lod { size_t v = 0, i = 0; int nv = 0, ni = 0, bv = 0, bi = 0; } lod[3]; RID mesh[3], fur; int tris[3] = { 0, 0, 0 }; AABB box; int bone(const char *n) const { for (size_t k = 0; k < bones.size(); k++) if (bones[k] == n) return int(k); return -1; }
	struct Leg { int b[5]; int n = 0; } leg[4]; /* перед левый, правый, зад левый, правый: лопатка, плечо, предплечье, пясть, стопа | бедро, голень, плюсна, стопа */ int tail[6], hip, loin, chest, neck1, neck2, head, jaw, ear[2]; bool bird = false;
	/** Поза: числа из повадок. */
	struct Pose { float y = 1, z = 0, pitch = 0, loin = 0, chest = 0, neck1 = 0, neck2 = 0, head = 0, fz = 0, fx = 0, fy = 0, fa = 0, hz = 0, hx = 0, hy = 0, ha = 0, t0 = 0, t1 = 0, side = 0, roll = 0; }; std::map<std::string, Pose> pose; float num(const char *k, float d) const { const Variant v = act.get(k, Variant()); return v.get_type() == Variant::NIL ? d : float(v); }
};

/** Масть. */
struct Coat { Color a = Color(.5f, .4f, .3f), b = Color(.2f, .15f, .1f), c = Color(.9f, .87f, .8f), eye = Color(.55f, .5f, .12f); float patch = 0, stripe = 0, white = 0, odd = 0; };

/** Масти пород: кошки 0 рыжая, 1 чёрная, 2 серая в полоску, 3 белая с серым ухом. */
Coat coat_of(const std::string &breed, int n);

class Beasts {
public:
	std::vector<std::unique_ptr<Breed>> all; Ref<ShaderMaterial> skin, wool; int shells = 12; // слоёв шерсти вблизи; 0 — без них
	bool open(const String &path); Breed *find(const std::string &n) const { for (auto &b : all) if (b->name == n) return b.get(); return nullptr; } RID mesh(Breed &b, int lod); RID fur(Breed &b); void clear(); ~Beasts() { clear(); }
private:
	PackedByteArray raw; size_t base = 0; int made = -1;
};

class Beast {
public:
	Beast() {} ~Beast() { drop(); } Beast(const Beast &) = delete; Beast &operator=(const Beast &) = delete;
	void set(Beasts *lib, Breed *b, RID scenario, const Coat &c, float scale = 1); void drop(); bool ready() const { return kind != nullptr; } Breed *kind = nullptr; float scale = 1;
	Vector3 pos; float yaw = 0, speed = 0, turn = 0; // место в сцене, куда смотрит, скорость шага, как круто поворачивает
	void act(const char *pose, float quick = 4); std::string doing = "stand"; Vector3 gaze; float gaze_k = 0; float wag = .3f, purr = 0; bool shade = true; Transform3D tilt; /* добавочный поворот всего тела: на руках, на склоне */ bool held = false;
	void update(float dt, const Vector3 &eye, bool shown); void room(bool in); Vector3 head() const { return pos + Basis(Vector3(0, 1, 0), yaw).xform(at.empty() ? Vector3(0, .3f, 0) : at[size_t(kind->head)] * scale); } int drawn() const { return shown; } float phase = 0; void study(float dt) { if (kind) pose_now(dt); }
private:
	Beasts *lib = nullptr; RID sc, inst, coat, sk; int shown = -1; Coat look; bool in_ = false, lit = false; std::vector<Basis> rot; std::vector<Vector3> at; Breed::Pose p; float clock = 0, v = 0, look_a = 0, look_b = 0, look_k = 0, tw = 0, ear_[2] = { 0, 0 }, ear_t = 1, lag[6] = {}, was_yaw = 0, bend = 0; void params(RID r); void pose_now(float dt); void send(); void limb(const Vector3 &S, const Vector3 &C, int a, int b, int c, float fwd, const Basis &body);
};

} // namespace five
