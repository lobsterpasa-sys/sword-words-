#pragma once
#include "folk.h"

// Человек в сцене: сетки, скелет, движение тела, рук, лица, подола и волос.

namespace five {

class Figure {
	friend class Hands;
public:
	Figure() {}
	~Figure() { drop(); }
	Figure(const Figure &) = delete; Figure &operator=(const Figure &) = delete;
	/** Собрать внешность (в чужом потоке); показать, когда готово. */
	void dress(const Folk *f, Jobs *j, RID scenario, const Look &k, float order = 0);
	void adopt(const Folk *f, RID scenario, const Look &k, const std::shared_ptr<Built> &b);
	void drop();
	bool ready() const { return b != nullptr; }
	// ---------- где стоит и что делает
	Vector3 pos; float yaw = 0; // место в сцене (уже без начала координат), куда смотрит
	void play(const char *name, float fade = .35f, float rate = 1.f, float at = -1.f); // движение; повторный вызов того же — ничего не меняет
	void gait(float speed, const char *style = nullptr); // идти с такой скоростью (0 — стоять, как играет play)
	Vector3 gaze; float gaze_k = 0; // куда смотреть глазами и головой
	float fist[2] = { .25f, .25f }; // сжатие кистей: левая, правая
	float seat = 0; // высота сиденья (0 — стоит)
	/** Кисть тянется к точке (место в теле: +X влево, +Z вперёд, метры человека ростом 1.75); k — насколько. */
	struct Reach { Vector3 to; float k = 0, now = 0, out = .5f; bool turn = false; Basis way; } reach[2]; void arm(int side, const Vector3 &to, float k = 1, float out = .5f) { reach[side].to = to; reach[side].k = k; reach[side].out = out; reach[side].turn = false; }
	/** Взяться рукой: p — где кулак (как у arm), up — куда смотрит большой палец, way — куда вытянута кисть. */
	void hold(int side, const Vector3 &p, const Vector3 &up, const Vector3 &way, float k = 1, float out = .5f); static int quota; /* сколько новых тел ещё можно отдать видеокарте в этом кадре: подробное — 3, дальнее — 1 */ float lean = 0; /* наклон вперёд, рад */ bool flat = false; float roll = 0; // лежит на спине, головой к своему +Z
	float mood = 0, anger = 0, fear = 0, sleepy = 0; // улыбка, гнев, испуг, сон
	void speak(const String &text, float sec); bool speaking() const { return say_t < say_n; }
	int kind() const { return lit ? shown : -1; } int weight() const { return !lit || shown < 0 || !b ? 0 : b->tris[shown ? 2 : 0]; } /* для подсчёта: какой показан и сколько в нём треугольников */
	void indoor(bool v); bool in_room = false; /* в одной комнате с героем */
	void update(float dt, const Vector3 &eye, bool shown);
	Transform3D hand(int side) const; // кисть в сцене
	Transform3D grip(int side) const; // хват: +Y к большому пальцу, +Z от запястья, начало — внутри кулака
	Vector3 joint(int i) const { return i < int(at.size()) ? at[i] : Vector3(0, 1, 0); } const Basis &turned(int i) const { static const Basis O; return i < int(rot.size()) ? rot[i] : O; } void study();
	Transform3D body() const { return Transform3D(Basis(Vector3(0, 1, 0), yaw), pos); }
	Vector3 head() const { return body().xform(at.size() > 9 ? at[9] : Vector3(0, 1.5f, 0)); }
	float height() const { return b ? b->height : 1.7f; } const std::shared_ptr<Built> &built() const { return b; } bool drawn() const { return shown >= 0 && inst.is_valid(); } bool visible() const { return drawn() && lit; } bool close() const { return shown == 0; } void refresh() { fresh = true; }
	const Look &face_of() const { return look; } float far_d = 26, hide_d = 140; bool shade = true; uint32_t layer = 1;
	void park(); // убрать с глаз и вернуть память видеокарты

private:
	const Folk *f = nullptr; RID world_; Look look; std::shared_ptr<Built> b; std::shared_ptr<bool> alive;
	RID inst, mnear, mfar, sknear, skfar; int shown = -1; // 0 — ближняя, 1 — дальняя
	int cur = -1, old = -1; float t = 0, to = 0, w = 1, fade = .35f, rate = 1; float vel = 0, vel_k = 0, phase = 0; int style = -1; std::vector<Quaternion> q; std::vector<Basis> rot; std::vector<Vector3> at; std::vector<Quaternion> face; float clock = 0, blink = 2, lid = 0; Vector2 look_a, eyes; float look_k = 0; Basis wasr[5];
	struct Swing { Vector2 p, v; } sw[SECT * 2]; Quaternion hr[2]; Vector3 was; bool fresh = true; float drop_y = 0, seat_k = 0, seat_h = .47f, lean_k = 0; bool lit = false;
	std::vector<uint8_t> say; float say_t = 1, say_n = 0, mouth[4] = { 0, 0, 0, 0 };
	void sample(const Folk::Clip &c, float time, std::vector<Quaternion> &o, Vector3 &r) const;
	void pose(float dt); void arms(float dt); void hands(); void features(float dt); void sway(float dt); void send(bool far); void instance(int kind); std::vector<int> fingers[2]; std::vector<Vector3> axis[2]; int lf[2], lt[2], kn[2], hp[2]; Transform3D gr[2];
};

} // namespace five
