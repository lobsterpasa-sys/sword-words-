#include "errand.h"

namespace five {

static float h01(uint32_t k, uint32_t a) { uint32_t h = (k ^ a * 0x9E3779B1u) * 0x85ebca6bu; h ^= h >> 13; h *= 0xc2b2ae35u; return float((h ^ (h >> 16)) / 4294967296.); }
static float flat_d(const Vector3 &a, const Vector3 &b) { return std::hypot(float(a.x - b.x), float(a.z - b.z)); }

bool Errands::walk(const Life &l, const Vector3 &a, const Vector3 &b) const {
	const float D = flat_d(a, b); const int n = std::max(1, int(std::ceil(D / .45f))); float y = a.y; for (int i = 1; i <= n; i++) { const float t = float(i) / n, x = lerpf(a.x, b.x, t), z = lerpf(a.z, b.z, t), f = l.paths.support(x, z, y + .55f); if (f < -.75f || std::fabs(f - y) > .56f || !l.paths.open(x, f, z, .26f)) return false; y = f; } return std::fabs(y - float(b.y)) < .9f;
}
bool Errands::seen(float x, float z, float R) const { const float dx = x - hero.x, dz = z - hero.z, d = std::hypot(dx, dz); return d < R && (d < 1 || (hf.x * dx + hf.y * dz) / d > .42f); }
void Errands::halt(Job &j) { auto &a = j.p->ask; a.go = false; a.p = j.p->at(); j.R = nullptr; }
void Errands::face(Job &j, const Vector3 &q) { j.p->ask.yaw = std::atan2(float(q.x) - j.p->x, float(q.z) - j.p->z); }

/** Ближайший узел сети, из которого удобно идти к цели. */
int Errands::node(const Life &l, const Vector3 &p, const Vector3 &to) const {
	const Nav &N = l.nav; std::vector<std::pair<float, int>> C; for (const float R : { 13.f, 30.f }) { C.clear(); for (size_t k = 0; k < N.X.size(); k++) { const float d = std::hypot(N.X[k] - float(p.x), N.Z[k] - float(p.z)); if (d > R || N.leaf[k] || N.comp[k] != N.main || std::fabs(N.Y[k] - float(p.y)) > 1 + d * .4f) continue; C.push_back({ d * 1.3f + std::hypot(N.X[k] - float(to.x), N.Z[k] - float(to.z)), int(k) }); } std::sort(C.begin(), C.end()); for (size_t i = 0; i < C.size() && i < 26; i++) { const int k = C[i].second; if (R > 13 || walk(l, p, Vector3(N.X[k], N.Y[k], N.Z[k]))) return k; } } return -1;
}
/** Дорога к точке: по прямой, по комнате или по улицам, через двери. */
std::shared_ptr<Route> Errands::plan(Job &j, const Vector3 &g) {
	Life &l = *j.l; const Vector3 a = j.p->at(); j.doors.clear(); Room *r0 = l.room_at(a.x, a.y + .9f, a.z), *r1 = l.room_at(g.x, g.y + .9f, g.z); auto R = std::make_shared<Route>(); R->add(a.x, a.y, a.z); const auto add = [&](const Vector3 &q) { if (R->p.empty() || std::hypot(R->p.back().x - float(q.x), R->p.back().z - float(q.z)) > .02f) R->add(q.x, q.y, q.z); };
	const auto done = [&] { if (R->p.size() < 2) R->add(a.x + .03f, a.y, a.z); return R; }; const auto inside = [&](Home *h, const Vector3 &p, const Vector3 &q) -> std::shared_ptr<Route> { if (!h || !h->floor || !h->floor->ready) return nullptr; return h->floor->path(p, q); }; const auto pour = [&](const std::shared_ptr<Route> &q) { for (size_t i = 1; i < q->p.size(); i++) add(Vector3(q->p[i].x, q->p[i].y, q->p[i].z)); };
	if (r0 == r1 && flat_d(a, g) < 24 && walk(l, a, g)) { add(g); return done(); } Home *h0 = r0 ? l.home_of(*r0) : nullptr, *h1 = r1 ? l.home_of(*r1) : nullptr; if (r0 && r0 == r1) { const auto q = inside(h0, a, g); if (!q) return nullptr; pour(q); return done(); }
	const auto at = [&](int n) { return Vector3(l.nav.X[n], l.nav.Y[n], l.nav.Z[n]); }; int A, B; if (r0) { if (!h0 || h0->n < 0) return nullptr; if (const auto q = inside(h0, a, at(h0->n))) pour(q); add(at(h0->n)); j.doors.insert(j.doors.end(), h0->doors.begin(), h0->doors.end()); A = h0->n; } else A = node(l, a, g); B = r1 ? (h1 ? h1->n : -1) : node(l, g, a); if (A < 0 || B < 0) return nullptr;
	const auto q = l.paths.route(l.nav, A, B, nullptr, nullptr); if (!q) return nullptr; for (const auto &e : q->p) add(Vector3(e.x, e.y, e.z)); if (r1) { j.doors.insert(j.doors.end(), h1->doors.begin(), h1->doors.end()); if (const auto e = inside(h1, at(h1->n), g)) pour(e); } else add(g); return done();
}
/** Шаг к точке g. true — до неё осталось не больше stop. */
bool Errands::move(Job &j, const Vector3 &g, float stop, float sp, float dt) {
	Man &p = *j.p; auto &a = p.ask; const float d = flat_d(g, p.at()); if (d <= stop && std::fabs(float(g.y) - p.y) < 1.7f) { halt(j); j.stuck = 0; return true; } j.tp -= dt;
	if (!j.R || (j.tp <= 0 && std::hypot(float(g.x - j.aim.x), float(g.z - j.aim.y)) > std::min(1.4f, .4f + d * .12f))) { if (j.tp > 0 && !j.R) { halt(j); j.stuck += dt; return false; } j.tp = .55f + h01(p.key, uint32_t(j.t * 10)) * .3f; auto R = plan(j, g); j.aim = Vector2(g.x, g.z); if (!R) { j.tp = 1.2f; halt(j); j.stuck += .4f; return false; } j.R = R; j.s = std::min(.5f, R->len); a.doors = j.doors; }
	const auto R = j.R; const float ahead = a.go ? flat_d(a.p, p.at()) : 0; if (ahead < .5f + sp * .13f) j.s += sp * dt * 1.05f; if (ahead > 2.2f) { j.R = nullptr; j.tp = 0; } const Route::At o = R->at(j.s); a.p = Vector3(o.x, o.y, o.z); a.go = true; a.sp = sp; if (std::hypot(o.x - p.x, o.z - p.z) > .06f) a.yaw = std::atan2(o.x - p.x, o.z - p.z); if (j.s >= R->len) { j.R = nullptr; j.tp = 0; }
	j.mt += dt; if (j.mt > 1) { const float m = std::hypot(p.x - float(j.was.x), p.z - float(j.was.y)); j.stuck = m < .25f ? j.stuck + j.mt : 0; if (j.stuck > 1.5f) { j.R = nullptr; j.tp = 0; } j.mt = 0; j.was = Vector2(p.x, p.z); } return false;
}
/** Отстал и потерялся: догнал другой дорогой — появляется за спиной, когда этого не видно. */
bool Errands::hop(Job &j, bool now) {
	Man &p = *j.p; if (!now && seen(p.x, p.z)) return false; const float yaw = me->yaw; for (int i = 0; i < 9; i++) { const float w = yaw + (i % 2 ? -1.f : 1.f) * (.2f + i * .11f), r = 2.4f + (i % 3) * .8f, x = float(hero.x) + std::sin(w) * r, z = float(hero.z) + std::cos(w) * r, y = j.l->paths.support(x, z, hero.y + .6f); if (seen(x, z) || !walk(*j.l, hero, Vector3(x, y, z))) continue; p.x = x; p.y = y; p.z = z; p.yaw = yaw; p.vis = true; p.path = nullptr; if (p.f) p.f->refresh(); halt(j); j.stuck = 0; return true; } return false;
}
/** Уступить дорогу герою в узком месте. */
bool Errands::yield_to(const Job &j, Vector3 &out) const {
	const Man &p = *j.p; const float dx = p.x - hero.x, dz = p.z - hero.z, D = std::max(.01f, std::hypot(dx, dz)), fx = hf.x, fz = hf.y, s = dx * -fz + dz * fx > 0 ? 1.f : -1.f; const Vector2 V[3] = { { -fz * s, fx * s }, { fz * s, -fx * s }, { dx / D, dz / D } }; for (const Vector2 &v : V) { const float x = p.x + v.x * 1.1f, z = p.z + v.y * 1.1f, y = j.l->paths.support(x, z, p.y + .5f); if (walk(*j.l, p.at(), Vector3(x, y, z))) { out = Vector3(x, y, z); return true; } } return false;
}
/** Куда бежать от героя: узел сети подальше и не в его сторону. */
bool Errands::away(const Job &j, Vector3 &out) const {
	const Man &p = *j.p; const Nav &N = j.l->nav; const float dx = p.x - hero.x, dz = p.z - hero.z, D = std::max(.01f, std::hypot(dx, dz)), X = p.x + dx / D * 16, Z = p.z + dz / D * 16; float bs = -1e9f; int b = -1; for (size_t k = 0; k < N.X.size(); k++) { const float d = std::hypot(N.X[k] - X, N.Z[k] - Z); if (d > 16 || N.leaf[k] || N.comp[k] != N.main || std::fabs(N.Y[k] - p.y) > 5) continue; const float s = std::hypot(N.X[k] - float(hero.x), N.Z[k] - float(hero.z)) - d * .5f; if (s > bs) { bs = s; b = int(k); } } if (b < 0) return false; out = Vector3(N.X[b], N.Y[b], N.Z[b]); return true;
}

void Errands::set(Life *here, int i, const String &k, const Dictionary &o) {
	if (!here || i < 0 || i >= int(here->men.size())) return; Man *p = here->men[i].get(); std::shared_ptr<Life> own; for (auto &l : people->list) if (l.get() == here) own = l; if (k.is_empty()) { for (Job &j : L) if (j.p == p) { drop(j, false); break; } L.erase(std::remove_if(L.begin(), L.end(), [&](const Job &j) { return j.p == p; }), L.end()); return; }
	static const char *K[8] = { "follow", "stay", "lead", "come", "aside", "flee", "guard", "back" }; int kind = -1; for (int e = 0; e < 8; e++) if (k == String(K[e])) kind = e; if (kind < 0) return; Job n; n.own = own; n.l = here; n.p = p; n.k = kind; const auto num = [&](const char *q, double d) { const Variant v = o.get(q, Variant()); return v.get_type() == Variant::NIL ? d : double(v); }; n.T = float(num("T", 9)); n.t = float(num("t", 0)); n.n = std::max(0, int(num("n", 0))); const bool has = o.has("x") && o.has("z");
	{ const Body &b = me->body; hero = Vector3(float(b.x - here->t->x), b.y, float(b.z - here->t->z)); hf = Vector2(-std::sin(me->yaw), -std::cos(me->yaw)); hv = b.speed; }
	const auto floor = [&](float x, float z) { float y = here->t->y, bd = 1e9f; for (size_t e = 0; e < here->nav.X.size(); e++) { const float d = std::hypot(here->nav.X[e] - x, here->nav.Z[e] - z); if (d < bd) { bd = d; y = here->nav.Y[e]; } } const float f = here->paths.support(x, z, y + 1.3f); return f > -1e8f && std::fabs(f - y) < 3 ? f : y; };
	if (kind == LEAD && has) { const float x = float(num("x", 0)), z = float(num("z", 0)); n.g = Vector3(x, floor(x, z), z); n.has = true; } if (kind == ASIDE) { n.has = yield_to(n, n.g); if (n.has) { const Vector3 a = n.g; const Vector3 d = (a - p->at()).normalized() * 1.5f; const Vector3 q(p->x + d.x, here->paths.support(p->x + d.x, p->z + d.z, p->y + .5f), p->z + d.z); if (walk(*here, p->at(), q)) n.g = q; } else n.done = true; }
	Job *j = nullptr; for (Job &e : L) if (e.p == p) j = &e; if (j) *j = std::move(n); else { L.push_back(std::move(n)); j = &L.back(); } Man::Ask &a = p->ask; if (!a.on) { a.on = true; a.yaw = p->yaw; p->path = nullptr; } a.go = false; a.p = p->at(); a.doors.clear();
	if (num("hop", 0) > 0) { if (has && kind == STAY) { p->x = float(num("x", 0)); p->y = float(num("y", 0)); p->z = float(num("z", 0)); p->vis = true; if (p->f) p->f->refresh(); halt(*j); } else { p->x = hero.x; p->y = hero.y; p->z = hero.z; p->vis = true; if (!hop(*j, true)) { p->vis = false; j->k = BACK; } } p->d = flat_d(p->at(), hero); }
}
/** Дело кончено. jump — человека никто не видит: он сразу там, где положено быть по распорядку. */
void Errands::drop(Job &j, bool jump) { Man &p = *j.p; p.ask = Man::Ask(); p.path = nullptr; p.lag = 0; if (jump) p.vis = false; }
void Errands::clear() { for (Job &j : L) if (!j.own.expired()) drop(j, true); L.clear(); }

/** true — поручение закончено. */
bool Errands::step(Job &j, float dt) {
	Man &p = *j.p; j.t += dt; const float d = flat_d(hero, p.at()); switch (j.k) {
		case FOLLOW: {
			const float keep = 1.7f + j.n * .75f, sp = d > 9 ? 5.9f : d > 5 ? std::max(2.9f, hv * 1.05f) : std::max(1.5f, std::min(hv * 1.04f, 5.7f)); if (j.wait) { if (d > keep + 1.1f) j.wait = false; } else if (d < keep + .15f) j.wait = true;
			if (me->body.swim && d < 14) { halt(j); face(j, hero); return false; } if (j.wait) { Vector3 u; if (d < .85f && hv > .4f && yield_to(j, u)) { move(j, u, .12f, 1.7f, dt); return false; } halt(j); if (j.t > 1.2f) face(j, hero); } else { move(j, hero, keep, sp, dt); if (p.ask.go) j.t = 0; } if ((j.stuck > 4 || d > 34) && (j.th += dt) > .6f) { j.th = 0; hop(j); } return false;
		}
		case STAY: halt(j); if (d < 9) face(j, hero); return false;
		case LEAD: {
			if (!j.has) { tell(p.i, "free"); j.k = BACK; return false; } if (!j.has_end) { j.has_end = true; const int n = node(*j.l, j.g, p.at()); j.end = n >= 0 && !walk(*j.l, p.at(), j.g) ? Vector3(j.l->nav.X[n], j.l->nav.Y[n], j.l->nav.Z[n]) : j.g; } const float e = flat_d(j.g, p.at()), m = flat_d(j.end, p.at());
			if (m < 1.6f || e < 2.5f) { halt(j); face(j, hero); if (d < 7) { j.k = STAY; j.t = 0; tell(p.i, "there"); } else if ((j.slow += dt) > 40) { tell(p.i, "free"); j.k = BACK; j.t = 0; } return false; }
			if (d > (j.pause ? 5.f : 8.5f)) { j.pause = true; j.slow += dt; halt(j); face(j, hero); if (j.slow > 5 && !j.told) { j.told = true; tell(p.i, "lost"); } if (j.slow > 60 || d > 70) { tell(p.i, "free"); j.k = BACK; j.t = 0; } } else { if (j.pause) { j.pause = j.told = false; j.slow = 0; } move(j, j.end, 1.2f, 1.95f, dt); if (j.stuck > 9) { tell(p.i, "free"); j.k = BACK; j.t = 0; } } return false;
		}
		case COME: if (j.done) { halt(j); face(j, hero); if ((j.slow += dt) > 22 && p.talk <= 0) { tell(p.i, "free"); j.k = BACK; j.t = 0; } } else if (move(j, hero, 1.55f, d > 6 ? 2.6f : 1.8f, dt)) j.done = true; else if (j.stuck > 6 || j.t > 40) { tell(p.i, "free"); j.k = BACK; j.t = 0; } return false;
		case ASIDE: if (!j.done && move(j, j.g, .2f, 1.5f, dt)) j.done = true; if (j.done) { halt(j); face(j, hero); } if (j.t > j.T) { tell(p.i, "free"); j.k = BACK; j.t = 0; } return false;
		case FLEE: if (j.t > j.T || (d > 24 && j.t > 3)) { tell(p.i, "free"); j.k = BACK; j.t = 0; return false; } if (!j.has || j.stuck > 1.2f) { j.stuck = 0; j.R = nullptr; j.tp = 0; j.has = away(j, j.g); } if (!j.has || move(j, j.g, 1, 4.3f, dt)) j.has = false; return false;
		case GUARD: if (move(j, hero, 1.5f, 5.1f, dt) && (j.th -= dt) <= 0) { j.th = .5f; tell(p.i, "near"); } if (j.t > j.T || d > 90) { tell(p.i, "free"); j.k = BACK; j.t = 0; } return false;
		default: { // домой, к своим делам
			if (p.d > people->R + 4) return true; Vector3 g; bool on = false, door = false; const bool ok = j.l->due(p, g, on, door); if (!ok && !door) { if (!seen(p.x, p.z) || j.t > 25) { p.vis = false; return true; } halt(j); return false; }
			if (move(j, g, door ? 1.3f : on ? .9f : .35f, on ? p.v * 1.5f : p.v * 1.12f, dt)) { if (door) p.vis = false; return true; } if ((j.t > 14 && !seen(p.x, p.z) && !seen(g.x, g.z)) || j.stuck > 8 || j.t > 150) { p.vis = false; return true; } return false;
		}
	}
}
void Errands::update(float dt) {
	if (dt <= 0) return; L.erase(std::remove_if(L.begin(), L.end(), [](const Job &j) { return j.own.expired(); }), L.end()); if (L.empty()) return; hv = me->body.speed; hf = Vector2(-std::sin(me->yaw), -std::cos(me->yaw));
	for (size_t i = 0; i < L.size(); i++) { Job &j = L[i]; const Body &b = me->body; hero = Vector3(float(b.x - j.l->t->x), b.y, float(b.z - j.l->t->z)); if (!step(j, dt)) continue; const bool jump = !j.p->vis; Man *p = j.p; drop(j, jump); const int id = p->i; L.erase(L.begin() + i); i--; tell(id, "end"); }
}

} // namespace five
