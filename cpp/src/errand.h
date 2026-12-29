#pragma once
#include "people.h"
#include "player.h"

// Просьбы и порывы: идти за героем, вести его, ждать, посторониться, убежать, догнать. Что и почему человек решил — знает ум (src/soul/deeds.js), здесь он ищет дорогу и переступает ногами.

namespace five {

class Errands {
public:
	World *w = nullptr; People *people = nullptr; Player *me = nullptr; std::function<void(int i, const char *what)> tell; // there — привёл, lost — герой отстал, near — догнал, free — махнул рукой, end — снова живёт своим днём
	enum Kind { FOLLOW, STAY, LEAD, COME, ASIDE, FLEE, GUARD, BACK };
	/** Поручение из ума: ['ask', i, k, o]. */
	void set(Life *l, int i, const String &k, const Dictionary &o); void update(float dt); void clear(); int size() const { return int(L.size()); } int kind(const Man &p) const { for (const Job &j : L) if (j.p == &p) return j.k; return -1; }
	/** Можно ли пройти по прямой: без стен, обрывов и воды. */
	bool walk(const Life &l, const Vector3 &a, const Vector3 &b) const;
	/** Видит ли герой эту точку места. */
	bool seen(float x, float z, float R = 30) const;
private:
	struct Job {
		std::weak_ptr<Life> own; Life *l = nullptr; Man *p = nullptr; int k = STAY, n = 0; float t = 0, T = 9; Vector3 g, end; bool has = false, has_end = false; bool wait = false, done = false, pause = false, told = false; float slow = 0, stuck = 0, th = 0, seen_t = 0;
		std::shared_ptr<Route> R; std::vector<int> doors; float s = 0, tp = 0, mt = 0; Vector2 was{ 1e9f, 1e9f }, aim{ 1e9f, 1e9f };
	};
	std::vector<Job> L; Vector3 hero; float hv = 0; Vector2 hf;
	void halt(Job &j); void face(Job &j, const Vector3 &q); bool move(Job &j, const Vector3 &g, float stop, float sp, float dt); std::shared_ptr<Route> plan(Job &j, const Vector3 &g); int node(const Life &l, const Vector3 &p, const Vector3 &to) const; bool hop(Job &j, bool now = false); bool yield_to(const Job &j, Vector3 &out) const; bool away(const Job &j, Vector3 &out) const; bool step(Job &j, float dt); void drop(Job &j, bool jump);
};

} // namespace five
