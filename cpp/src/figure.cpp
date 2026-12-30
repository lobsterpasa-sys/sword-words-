#include "figure.h"
#include <cstdlib>

namespace five {

int Figure::quota = 1000;

namespace {
RenderingServer *RSrv() { static RenderingServer *r = RenderingServer::get_singleton(); return r; }
inline Quaternion mixq(const Quaternion &a, const Quaternion &b, float t) { const float s = a.dot(b) < 0 ? -1.f : 1.f; Quaternion o(a.x * (1 - t) + b.x * s * t, a.y * (1 - t) + b.y * s * t, a.z * (1 - t) + b.z * s * t, a.w * (1 - t) + b.w * s * t); return o.normalized(); }
inline Quaternion turn(const Vector3 &v) { const float a = v.length(); if (a < 1e-6f) return Quaternion(); return Quaternion(v / a, a); }
inline Quaternion arc(const Vector3 &a, const Vector3 &b) { return Quaternion(a.normalized(), b.normalized()); }
} // namespace

void Figure::dress(const Folk *f_, Jobs *j, RID scenario, const Look &k, float order) {
	drop(); f = f_; world_ = scenario; look = k; alive = std::make_shared<bool>(true); std::weak_ptr<bool> w_ = alive; auto got = std::make_shared<std::shared_ptr<Built>>(); const Look kk = k; const Folk *ff = f_;
	j->add([got, ff, kk] { *got = ff->build(kk); }, [this, got, w_] { if (w_.expired()) return; adopt(f, world_, look, *got); }, order);
}
void Figure::adopt(const Folk *f_, RID scenario, const Look &k, const std::shared_ptr<Built> &b_) {
	f = f_; world_ = scenario; look = k; b = b_; if (!alive) alive = std::make_shared<bool>(true); const int n = f->total(); q.assign(f->nbody, Quaternion()); face.assign(f->nb, Quaternion()); rot.assign(n, Basis()); at.assign(n, Vector3());
	for (int s = 0; s < 2; s++) { const char *e = s ? ".R" : ".L"; const auto B = [&](const char *a) { return f->bone((std::string(a) + e).c_str()); }; lf[s] = B("foot"); lt[s] = B("toe2-1"); kn[s] = B("lowerleg01"); hp[s] = B("upperleg01"); const int wr = B("wrist"); fingers[s].clear(); axis[s].clear(); const Vector3 pin = b->joint[B("finger5-1")] - b->joint[B("finger2-1")];
		for (int d = 1; d <= 5; d++) for (int i = 1; i <= 3; i++) { char nm[24]; snprintf(nm, sizeof nm, "finger%d-%d", d, i); const int c = B(nm); fingers[s].push_back(c); const Vector3 a = b->joint[B((std::string("finger") + char('0' + d) + "-1").c_str())], z = b->joint[B((std::string("finger") + char('0' + d) + "-3").c_str())], dir = (z - a).normalized(), palm = (b->joint[B("finger3-1")] - b->joint[wr]).cross(pin).normalized() * (s ? -1.f : 1.f); Vector3 ax = d == 1 ? (dir.cross((b->joint[B("finger5-1")] - a).normalized())).normalized() : palm.cross(dir).normalized(); axis[s].push_back(ax); }
		{ const auto &J = b->joint; const Vector3 k = (J[B("finger2-1")] + J[B("finger3-1")] + J[B("finger4-1")] + J[B("finger5-1")]) * .25f, up = (J[B("finger2-1")] - J[B("finger5-1")]).normalized(); Vector3 fw = k - J[wr]; fw = (fw - up * up.dot(fw)).normalized(); const Vector3 in = -(J[B("finger3-1")] - J[wr]).cross(pin).normalized() * (s ? -1.f : 1.f); gr[s] = Transform3D(Basis(up.cross(fw), up, fw), k + in * .030f * b->height / 1.75f - fw * .012f - J[wr]); } }
	fresh = true; shown = -1; hr[0] = hr[1] = Quaternion(); if (cur < 0) play("stand1", 0);
}
void Figure::instance(int kind) {
	RenderingServer *rs = RSrv(); if (shown == kind) return; if (!inst.is_valid()) { inst = rs->instance_create(); rs->instance_set_scenario(inst, world_); rs->instance_set_custom_aabb(inst, b->box); }
	RID &m = kind ? mfar : mnear; RID &sk = kind ? skfar : sknear;
	if (!m.is_valid()) { m = rs->mesh_create(); if (kind) { rs->mesh_add_surface(m, b->far[0]); rs->mesh_surface_set_material(m, 0, f->crowd->get_rid()); } else for (size_t i = 0; i < b->near.size(); i++) { rs->mesh_add_surface(m, b->near[i]); const Ref<ShaderMaterial> &mt = b->mat[i] == 0 ? f->skin : b->mat[i] == 1 ? f->cloth : f->strand; rs->mesh_surface_set_material(m, int(i), mt->get_rid()); } }
	if (!sk.is_valid()) { sk = rs->skeleton_create(); rs->skeleton_allocate_data(sk, kind ? f->few() : f->total()); }
	rs->instance_set_base(inst, m); rs->instance_attach_skeleton(inst, sk); rs->instance_geometry_set_cast_shadows_setting(inst, shade ? RenderingServer::SHADOW_CASTING_SETTING_ON : RenderingServer::SHADOW_CASTING_SETTING_OFF); rs->instance_set_layer_mask(inst, layer);
	if (!kind) { const auto c = [](uint32_t v) { return Vector3(((v >> 16) & 255) / 255.f, ((v >> 8) & 255) / 255.f, (v & 255) / 255.f); }; const Vector3 h = c(look.hairc) * (1 - look.grey * .6f) + Vector3(.5f, .5f, .5f) * look.grey * .6f; const int age = look.age < 32 ? 0 : look.age < 58 ? 1 : 2; rs->instance_geometry_set_shader_parameter(inst, "look0", Vector4(float(look.skin), float(age * 2 + (look.sex < .5f ? 1 : 0)), float(look.brow), look.stubble)); rs->instance_geometry_set_shader_parameter(inst, "look1", Vector4(h.x * .8f, h.y * .8f, h.z * .8f, look.freckle)); }
	rs->instance_geometry_set_shader_parameter(inst, "indoor", in_room ? 1.f : 0.f); shown = kind;
}
void Figure::indoor(bool v) { if (v == in_room) return; in_room = v; if (inst.is_valid() && shown >= 0) RSrv()->instance_geometry_set_shader_parameter(inst, "indoor", v ? 1.f : 0.f); }
void Figure::park() { RenderingServer *rs = RSrv(); if (inst.is_valid()) rs->free_rid(inst); for (RID *r : { &mnear, &mfar, &sknear, &skfar }) if (r->is_valid()) { rs->free_rid(*r); *r = RID(); } inst = RID(); shown = -1; }
void Figure::drop() { park(); alive.reset(); b.reset(); }

void Figure::play(const char *name, float fd, float rt, float at_) {
	if (!f) return; const int c = f->find_clip(name); if (c < 0) return; if (c == cur) { rate = rt; return; } old = cur; to = t; cur = c; w = fd > 0 && old >= 0 ? 0.f : 1.f; fade = std::max(fd, .01f); rate = rt; t = at_ >= 0 ? at_ * f->clip[c].sec : float(UtilityFunctions::randf()) * (f->clip[c].loop ? f->clip[c].sec : 0.f);
}
void Figure::gait(float speed, const char *st) { vel = speed; if (st && f) style = f->find_clip(st); }

void Figure::sample(const Folk::Clip &c, float time, std::vector<Quaternion> &o, Vector3 &r) const {
	float x = c.loop ? std::fmod(time / c.sec, 1.f) : std::min(time / c.sec, .9999f); if (x < 0) x += 1; x *= c.loop ? c.n : c.n - 1; const int i = std::min(int(x), c.n - 1), k = c.loop ? (i + 1) % c.n : std::min(i + 1, c.n - 1); const float u = x - i; const int nb = f->nbody; o.resize(nb);
	for (int e = 0; e < nb; e++) { const int16_t *a = c.q + (size_t(e) * c.n + i) * 4, *d = c.q + (size_t(e) * c.n + k) * 4; float v[4]; for (int s = 0; s < 4; s++) v[s] = (a[s] * (1 - u) + d[s] * u) / 32767.f; o[e] = Quaternion(v[0], v[1], v[2], v[3]).normalized(); }
	const float *a = c.r + i * 3, *d = c.r + k * 3; r = Vector3(a[0] + (d[0] - a[0]) * u, a[1] + (d[1] - a[1]) * u, a[2] + (d[2] - a[2]) * u);
}

void Figure::pose(float dt) {
	const std::vector<Vector3> &J = b->joint; const float leg = J[0].y / f->hiph; Vector3 r; const Folk::Clip &c = f->clip[cur]; t += dt * rate; clock += dt; sample(c, t, q, r);
	if (w < 1 && old >= 0) { to += dt * rate; w = std::min(1.f, w + dt / fade); std::vector<Quaternion> p; Vector3 rr; sample(f->clip[old], to, p, rr); const float k = smooth(0, 1, w); for (size_t i = 0; i < q.size(); i++) q[i] = mixq(p[i], q[i], k); r = rr.lerp(r, k); }
	// походка поверх: доля растёт со скоростью, шаги совпадают по фазе
	vel_k = damp(vel_k, vel > .08f ? 1.f : 0.f, 7.f, dt);
	if (vel_k > .003f) {
		static const char *names[] = { "slow", "walk1", "walk3", "jog" }; int a = -1, bb = -1; float u = 0; const float v = std::max(vel, .35f) / leg; const int st = style >= 0 && v < 1.9f ? style : -1;
		if (st >= 0) { a = bb = st; } else { int id[4]; for (int i = 0; i < 4; i++) id[i] = f->find_clip(names[i]); int i = 0; while (i < 2 && v > f->clip[id[i + 1]].speed) i++; a = id[i]; bb = id[i + 1]; const float s0 = f->clip[a].speed, s1 = f->clip[bb].speed; u = satf((v - s0) / (s1 - s0)); }
		const Folk::Clip &A = f->clip[a], &B = f->clip[bb]; const float ta = A.sec / std::max(A.cyc, 1), tb = B.sec / std::max(B.cyc, 1), sp = lerpf(A.speed, B.speed, u), cycle = lerpf(ta, tb, u); phase += dt * clampf(v / sp, .45f, 1.6f) / cycle; std::vector<Quaternion> p; Vector3 ra; sample(A, phase * ta, p, ra); if (bb != a && u > .01f) { std::vector<Quaternion> p2; Vector3 rb; sample(B, phase * tb, p2, rb); for (size_t i = 0; i < p.size(); i++) p[i] = mixq(p[i], p2[i], u); ra = ra.lerp(rb, u); }
		const float k = smooth(0, 1, vel_k); for (size_t i = 0; i < q.size(); i++) q[i] = mixq(q[i], p[i], k); r = r.lerp(ra, k);
	}
	// руки чуть в стороны: под ними одежда; дыхание
	const float wide = .045f + .05f * clampf(look.weight - .4f, 0, .6f), br = std::sin(clock * (1.5f + vel * .5f)) * .012f; for (int s = 0; s < 2; s++) { const int u = s ? 17 + 2 : 10 + 2; q[u] = Quaternion(Vector3(0, 0, 1), s ? -wide : wide) * q[u]; } q[3] = q[3] * Quaternion(Vector3(1, 0, 0), -br); q[4] = q[4] * Quaternion(Vector3(1, 0, 0), -br * .7f); lean_k = fresh ? lean : damp(lean_k, lean, 12.f, dt); if (std::fabs(lean_k) > .002f) for (int i = 1; i <= 5; i++) q[i] = q[i] * Quaternion(Vector3(1, 0, 0), lean_k * .2f);
	{ // плечи живые: у висящей руки ключица опущена, у поднятой — поднимается вслед за ней (опускание то же, что DROP у портного)
		std::vector<Basis> g(f->nbody); for (int i = 0; i < f->nbody; i++) { const int p = f->parent[i]; g[i] = p < 0 ? Basis(q[i]) : g[p] * Basis(q[i]); }
		for (int s = 0; s < 2; s++) { const int c = s ? 17 : 10, u = c + 2; const Vector3 d = g[f->parent[c]].transposed().xform(g[u].xform(J[u + 2] - J[u])).normalized(); const float e = std::acos(clampf(-float(d.y), -1, 1)), a = -.16f * (1 - smooth(.25f, .80f, e)) + .42f * smooth(.85f, 2.6f, e); q[c] = Quaternion(Vector3(0, 0, 1), s ? -a : a) * q[c]; const Basis sh = g[f->parent[c]] * Basis(q[c]) * Basis(q[c + 1]); q[u] = (sh.transposed() * g[u]).get_quaternion().normalized(); }
	}
	if (flat) { // лёжа: ноги и спина прямые, руки вдоль тела
		const Vector3 X(1, 0, 0); q[0] = Quaternion(Vector3(0, 1, 0), PI_F) * Quaternion(X, -PI_F * .5f); for (int i = 1; i < f->nbody; i++) q[i] = Quaternion(); q[3] = Quaternion(X, -br * 2); q[4] = Quaternion(X, -br * 2); for (int i = 6; i <= 8; i++) q[i] = Quaternion(X, .10f); q[8] = q[8] * Quaternion(Vector3(0, 1, 0), roll);
		for (int s = 0; s < 2; s++) { q[lf[s]] = Quaternion(X, .38f); const int u = s ? 19 : 12; const float e = s ? -1.f : 1.f; const Quaternion U(arc(J[u + 2] - J[u], Vector3(.13f * e, -1, -.02f))), F(arc(J[u + 4] - J[u + 2], Vector3(.10f * e, -1, .10f))); q[u] = U; q[u + 2] = U.inverse() * F; } r = Vector3(0, .5f, 0); }
	// ---------- места суставов
	const float hip0 = b->joint[0].y; Vector3 root(r.x * leg, r.y * leg, r.z * leg); (void)hip0; if (seat > 0) seat_h = seat; seat_k = fresh ? (seat > 0 ? 1.f : 0.f) : clampf(seat_k + (seat > 0 ? dt : -dt) / .5f, 0, 1); const float sk = smooth(0, 1, seat_k); if (sk > 0) root = root.lerp(Vector3(0, seat_h + .075f * b->height / 1.75f + .02f, -.02f), sk);
	const auto run = [&](const Vector3 &o) { for (int i = 0; i < f->nbody; i++) { const int p = f->parent[i]; if (p < 0) { rot[i] = Basis(q[i]); at[i] = o; } else { rot[i] = rot[p] * Basis(q[i]); at[i] = at[p] + rot[p].xform(J[i] - J[p]); } } }; run(root);
	// нижняя подошва стоит на земле
	if (flat) drop_y = 0; else if (sk < 1) { float low = 1e9f; for (int s = 0; s < 2; s++) { low = std::min(low, float(at[lf[s]].y - J[lf[s]].y)); low = std::min(low, float(at[lt[s]].y - J[lt[s]].y)); } if (vel > 3.f) low = std::min(low, .02f); drop_y = fresh ? low : damp(drop_y, low, 14.f, dt); root.y -= drop_y * (1 - sk); run(root); }
	// ---------- взгляд: голова поворачивается к цели, шея и грудь помогают; остаток доделывают глаза
	look_k = damp(look_k, gaze_k, 5.f, dt); { const Basis &H = rot[9]; const Vector3 fw = H.get_column(2), ch = rot[5].get_column(2); const float y0 = std::atan2(float(fw.x), float(fw.z)), p0 = std::asin(clampf(float(fw.y), -1, 1)), yc = std::atan2(float(ch.x), float(ch.z)); Vector2 want(y0, p0); if (gaze_k > .01f) { const Vector3 h = pos + Basis(Vector3(0, 1, 0), yaw).xform(at[9] + rot[9].xform(Vector3(0, .06f, .06f))); const Vector3 d = gaze - h; const float ya = std::atan2(float(d.x), float(d.z)) - yaw, wr = std::remainder(ya - yc, TAU_F); if (std::abs(wr) < 2.3f) want = Vector2(yc + clampf(wr, -1.25f, 1.25f), clampf(std::atan2(float(d.y), std::hypot(float(d.x), float(d.z))), -.75f, .65f)); } if (fresh) look_a = want; look_a = look_a.lerp(want, 1 - std::exp(-6.f * dt));
		const float yw = lerpf(y0, y0 + std::remainder(float(look_a.x) - y0, TAU_F) * .82f, look_k), pw = lerpf(p0, p0 + (float(look_a.y) - p0) * .85f, look_k); eyes = Vector2(std::remainder(float(look_a.x) - yw, TAU_F), look_a.y - pw) * look_k;
		if (look_k > .01f) { const Vector3 up = H.get_column(1), to(std::sin(yw) * std::cos(pw), std::sin(pw), std::cos(yw) * std::cos(pw)); const Vector3 rt0 = Vector3(0, 1, 0).cross(to).normalized(), up0 = to.cross(rt0), side = up.cross(fw); const float roll = clampf(std::atan2(float(up.dot(rt0)), float(up.dot(up0))), -.6f, .6f) * (1 - .75f * look_k); (void)side; const Basis G = Basis(rt0, up0, to) * Basis(Vector3(0, 0, 1), -roll); const Quaternion D = (G * H.transposed()).get_quaternion(); const float part[5] = { .10f, .26f, .46f, .70f, 1.f }; for (int i = 5; i <= 9; i++) { const Basis g = Basis(mixq(Quaternion(), D, part[i - 5])) * rot[i]; const Basis pg = i == 5 ? rot[4] : wasr[i - 6]; wasr[i - 5] = g; q[i] = (pg.transposed() * g).get_quaternion(); } run(root); } }
}

/** Руки тянутся к своим точкам: плечо и предплечье складываются в локте, кость сама не скручивается. */
void Figure::arms(float dt) {
	const float h = b->height / 1.75f; for (int s = 0; s < 2; s++) {
		Reach &R = reach[s]; R.now = fresh ? R.k : damp(R.now, R.k, 9.f, dt); if (R.now < .004f) continue; const int u = s ? 19 : 12, e = u + 2, w_ = u + 4; const Vector3 A = at[u], W0 = at[w_], E0 = at[e]; const float l1 = float(E0.distance_to(A)), l2 = float(W0.distance_to(E0)); Vector3 W = W0.lerp(R.to * h, smooth(0, 1, R.now)); Vector3 d = W - A; float L = float(d.length()); const float M = (l1 + l2) * .995f; if (L > M) { d *= M / L; L = M; W = A + d; } if (L < .05f) continue; const Vector3 n = d / L; const float a = clampf((l1 * l1 - l2 * l2 + L * L) / (2 * L), -l1, l1), r = std::sqrt(std::max(0.f, l1 * l1 - a * a));
		Vector3 pole = Vector3(s ? -R.out : R.out, -.8f, -.35f); pole = pole.lerp((E0 - (A + n * n.dot(E0 - A))).normalized(), 1 - smooth(0, 1, R.now)); pole -= n * n.dot(pole); if (pole.length_squared() < 1e-5f) continue; const Vector3 E = A + n * a + pole.normalized() * r; const Basis D1(arc(E0 - A, E - A)); for (int i = u; i < e; i++) { at[i] = A + D1.xform(at[i] - A); rot[i] = D1 * rot[i]; }
		const Vector3 W1 = E + D1.xform(W0 - E0); const Basis D2 = Basis(arc(W1 - E, W - E)) * D1; for (int i = e; i <= w_; i++) { at[i] = E + D2.xform(at[i] - E0); rot[i] = D2 * rot[i]; } if (R.turn) { rot[w_] = Basis(mixq(rot[w_].get_quaternion(), R.way.get_quaternion(), smooth(0, 1, R.now))); const Vector3 ax = (b->joint[w_] - b->joint[w_ - 1]).normalized(); const Quaternion rel = (rot[w_ - 1].transposed() * rot[w_]).get_quaternion(); float tw = 2 * std::atan2(float(Vector3(rel.x, rel.y, rel.z).dot(ax)), float(rel.w)); tw = std::remainder(tw, TAU_F); rot[w_ - 1] = rot[w_ - 1] * Basis(ax, tw * .6f); }
	}
}

void Figure::hands() {
	for (int s = 0; s < 2; s++) { const float k = fist[s]; for (size_t i = 0; i < fingers[s].size(); i++) { const int bn = fingers[s][i], p = f->parent[bn], d = int(i) / 3, j = int(i) % 3; const float a = d == 0 ? (j == 0 ? .15f + .35f * k : .10f + .75f * k) : (j == 0 ? .10f + 1.25f * k : j == 1 ? .16f + 1.35f * k : .12f + .95f * k) * (1.f + .05f * (d - 2)); rot[bn] = rot[p] * Basis(axis[s][i], a); at[bn] = at[p] + rot[p].xform(b->joint[bn] - b->joint[p]); } }
}

void Figure::speak(const String &text, float sec) {
	say.clear(); for (int i = 0; i < text.length(); i++) { const char32_t c = String::chr(text[i]).to_lower()[0]; const auto in = [&](const char *s) { return S(s).find(String::chr(c)) >= 0; }; uint8_t v = 255; if (in("ая")) v = 1; else if (in("оё")) v = 2; else if (in("ую")) v = 3; else if (in("иейыэ")) v = 4; else if (in("мбп")) v = 5; else if (in("вф")) v = 6; else if (in(".,!?…:;—")) v = 0; else if (c > 64) v = 7; if (v != 255) say.push_back(v); else if (c == ' ' && !say.empty()) say.push_back(8); } say_t = 0; say_n = sec;
}

void Figure::features(float dt) {
	if (int(f->unit.size()) == 0) { for (int i = f->nbody; i < f->nb; i++) if (i >= f->nfing) { const int p = f->parent[i]; rot[i] = rot[p]; at[i] = at[p] + rot[p].xform(b->joint[i] - b->joint[p]); } return; }
	// моргание
	blink -= dt; if (blink < 0) { lid += dt / .07f; if (lid > 2.f) { lid = 0; blink = 1.6f + float(UtilityFunctions::randf()) * 4.2f; } } const float bl = std::max(blink < 0 ? 1 - std::abs(lid - 1) : 0.f, sleepy);
	// рот: открытие, округление, растяжение, смыкание — по буквам
	float goal[4] = { 0, 0, 0, 0 }; if (say_t < say_n && !say.empty()) { say_t += dt; const int i = std::min(int(say_t / say_n * say.size()), int(say.size()) - 1); switch (say[i]) { case 1: goal[0] = .62f; break; case 2: goal[0] = .42f; goal[1] = .55f; break; case 3: goal[0] = .16f; goal[1] = .95f; break; case 4: goal[0] = .26f; goal[2] = .55f; break; case 5: goal[3] = .6f; break; case 6: goal[0] = .06f; goal[3] = .25f; break; case 7: goal[0] = .20f; goal[2] = .12f; break; default: break; } } for (int i = 0; i < 4; i++) mouth[i] = damp(mouth[i], goal[i], 19.f, dt);
	static int U[28]; static const Folk *known = nullptr; if (known != f) { known = f; for (int i = 0; i < 28; i++) U[i] = i < int(f->unit.size()) ? i : -1; }
	float wt[28] = {}; enum { BDL, BDR, OUL, OUR, IUL, IUR, NW, LOL, LOR, LCL, LCR, LLL, LLR, CUL, CUR, NAS, LU, LD, UU, US, JD, KISS, PUL, PUR, PSL, PSR, PDL, PDR }; const float sad = satf(-mood), sm = std::max(satf(mood), .16f * (1 - satf(anger + fear + sad))); /* в покое лицо приветливое */ wt[LCL] = wt[LCR] = bl * .95f + .06f + sm * .12f; wt[LLL] = wt[LLR] = bl * .35f + sm * .35f; wt[JD] = mouth[0] * .75f + fear * .35f; wt[KISS] = mouth[1] * .8f; wt[PSL] = wt[PSR] = mouth[2] * .6f; wt[LU] = mouth[3] * .5f; wt[PUL] = sm * .75f; wt[PUR] = sm * .68f; wt[CUL] = wt[CUR] = sm * .55f; wt[NAS] = sm * .25f + anger * .2f; wt[BDL] = wt[BDR] = anger * .95f; wt[NW] = anger * .4f; wt[IUL] = wt[IUR] = sad * .8f + fear * .7f; wt[OUL] = wt[OUR] = fear * .8f; wt[PDL] = wt[PDR] = sad * .7f + anger * .35f; wt[LOL] = wt[LOR] = fear * .7f; { const float e = std::sin(clock * .7f) * std::sin(clock * .31f + 1.f); wt[OUL] += .12f * satf(e); wt[OUR] += .10f * satf(e); }
	std::vector<Vector3> add(f->nb, Vector3()); for (int i = 0; i < 28; i++) if (U[i] >= 0 && wt[i] > .004f) { const Folk::Unit &u = f->unit[U[i]]; for (size_t k = 0; k < u.bone.size(); k++) add[u.bone[k]] += Vector3(u.rot[k * 3], u.rot[k * 3 + 1], u.rot[k * 3 + 2]) * wt[i]; }
	static int EL = -1, ER = -1; if (EL < 0) { EL = f->bone("eye.L"); ER = f->bone("eye.R"); } const float ey = clampf(eyes.x, -.5f, .5f) + .03f * std::sin(clock * 1.1f) * std::sin(clock * .47f), ep = clampf(-eyes.y, -.35f, .35f); const float near_ = .032f * look_k / std::max(.45f, float(gaze.distance_to(pos + Vector3(0, b->height * .92f, 0)))); /* глаза сходятся на собеседнике */ if (EL >= 0) add[EL] += Vector3(ep, ey - near_, 0); if (ER >= 0) add[ER] += Vector3(ep, ey + near_, 0);
	for (int i = f->nfing; i < f->nb; i++) { const int p = f->parent[i]; rot[i] = add[i].length_squared() > 1e-10f ? rot[p] * Basis(turn(add[i])) : rot[p]; at[i] = at[p] + rot[p].xform(b->joint[i] - b->joint[p]); }
}

void Figure::sway(float dt) {
	// ---------- подол: восемь клиньев обходят колени, отстают и колышутся
	const std::vector<Vector3> &J = b->joint; const int nb = f->nb; const Basis P = rot[0]; const Basis Pi = P.transposed(); const Vector3 hc = (at[hp[0]] + at[hp[1]]) * .5f, rc = (J[hp[0]] + J[hp[1]]) * .5f; const float l1 = std::max(float(J[hp[0]].y - J[kn[0]].y), .1f), l2 = std::max(float(J[kn[0]].y - J[lf[0]].y), .1f); Vector3 k[2], a[2]; for (int s = 0; s < 2; s++) { k[s] = Pi.xform(at[kn[s]] - hc); a[s] = Pi.xform(at[lf[s]] - at[kn[s]]); }
	const Vector3 dv = fresh || dt <= 0 ? Vector3() : (pos - was) / std::max(dt, .001f); const Vector3 lv = Pi.xform(Basis(Vector3(0, 1, 0), -yaw).xform(dv)); was = pos; const float up0 = -k[0].y / l1, up1 = -k[1].y / l1, sit = smooth(.75f, .35f, (up0 + up1) * .5f);
	for (int s = 0; s < SECT; s++) {
		const float an = TAU_F * s / SECT; const Vector2 d(std::sin(an), std::cos(an)); float h = -1e9f, h2 = -1e9f; for (int e = 0; e < 2; e++) { h = std::max(h, (float(k[e].x) * d.x + float(k[e].z) * d.y) / l1); h2 = std::max(h2, (float(a[e].x) * d.x + float(a[e].z) * d.y) / l2 + .0f); }
		const Vector2 mean((k[0].x + k[1].x) * .5f / l1, (k[0].z + k[1].z) * .5f / l1), mean2((a[0].x + a[1].x) * .5f / l2, (a[0].z + a[1].z) * .5f / l2); const float need = std::max(.07f, h - .10f); Vector2 g = d * need, g2 = d * std::max(.05f, h2 + .03f); if (sit > 0) { const float bk = satf(.75f - d.dot(mean.length() > .1f ? mean.normalized() : Vector2(0, 1)) * .8f); g = g.lerp(mean * .97f + d * .04f, sit * bk); g2 = g2.lerp(mean2 + d * .10f, sit); } g -= Vector2(lv.x, lv.z) * .018f; g2 -= Vector2(lv.x, lv.z) * .035f;
		for (int e = 0; e < 2; e++) { Swing &o = sw[s + e * SECT]; Vector2 T = e ? g2 : g; if (fresh) { o.p = T; o.v = Vector2(); } else { const float kk = e ? 90.f : 170.f, cc = e ? 9.f : 15.f; int n = std::max(1, int(dt / .012f)); const float hh = std::min(dt, .1f) / n; for (int i = 0; i < n; i++) { o.v += ((T - o.p) * kk - o.v * cc) * hh; o.p += o.v * hh; } if (!e && sit < .5f) { const float in = o.p.dot(d); if (in < need - .02f) o.p += d * (need - .02f - in); } } const float m = o.p.length(); if (m > .985f) o.p *= .985f / m; }
		const auto dir = [](const Vector2 &v) { return Vector3(v.x, -std::sqrt(std::max(0.f, 1 - float(v.length_squared()))), v.y); }; const Vector3 rest0 = (b->skirt[SECT + s] - b->skirt[s]).normalized(), rest1 = Vector3(d.x * .05f, -1, d.y * .05f).normalized(); const Basis R0 = P * Basis(arc(rest0, dir(sw[s].p))), R1 = P * Basis(arc(rest1, dir(sw[SECT + s].p)));
		const int i0 = nb + s, i1 = nb + SECT + s; rot[i0] = R0; at[i0] = at[0] + P.xform(b->skirt[s] - J[0]); rot[i1] = R1; at[i1] = at[i0] + R0.xform(b->skirt[SECT + s] - b->skirt[s]); (void)rc;
	}
	// ---------- длинные волосы лежат на плечах и отстают от головы
	const Quaternion H = rot[9].get_quaternion(), C = rot[5].get_quaternion(); const Quaternion g0 = mixq(H, C, .55f), g1 = mixq(H, C, .92f); hr[0] = fresh ? g0 : mixq(hr[0], g0, 1 - std::exp(-11.f * dt)); hr[1] = fresh ? g1 : mixq(hr[1], g1, 1 - std::exp(-6.f * dt)); const int a0 = nb + SECT * 2; rot[a0] = Basis(hr[0]); at[a0] = at[9] + rot[9].xform(b->hair[0] - J[9]); rot[a0 + 1] = Basis(hr[1]); at[a0 + 1] = at[a0] + rot[a0].xform(b->hair[1] - b->hair[0]); fresh = false;
}

void Figure::send(bool far) {
	RenderingServer *rs = RSrv(); const int nb = f->nb; const auto put = [&](RID sk, int slot, int i, const Vector3 &rest) { rs->skeleton_bone_set_transform(sk, slot, Transform3D(rot[i], at[i] - rot[i].xform(rest))); };
	const auto rest = [&](int i) { return i < nb ? b->joint[i] : i < nb + SECT * 2 ? b->skirt[i - nb] : b->hair[i - nb - SECT * 2]; }; const int extra = SECT * 2 + 2; if (far) { for (int i = 0; i < f->nbody; i++) put(skfar, i, i, rest(i)); for (int i = 0; i < extra; i++) put(skfar, f->nbody + i, nb + i, rest(nb + i)); } else for (int i = 0; i < nb + extra; i++) put(sknear, i, i, rest(i));
}

void Figure::update(float dt, const Vector3 &eye, bool vis) {
	if (!b || cur < 0) return; const float d = float(eye.distance_to(pos + Vector3(0, 1, 0))); if (!vis || d > hide_d) { if (inst.is_valid()) RSrv()->instance_set_visible(inst, false); lit = false; clock += dt; t += dt * rate; fresh = true; return; }
	int kind = shown == 0 ? (d > far_d + 3 ? 1 : 0) : (d > far_d ? 1 : 0); if (!(kind ? mfar : mnear).is_valid()) { if (quota <= 0) { if (shown < 0) return; kind = shown; } else quota -= kind ? 1 : 3; } /* новых тел — понемногу за кадр */ instance(kind); RSrv()->instance_set_visible(inst, true); lit = true; pose(dt); arms(dt); if (!kind) { hands(); features(dt); } sway(dt); if (std::getenv("FOLK")) for (size_t i = 0; i < at.size(); i++) if (!at[i].is_finite() || !rot[i].is_finite()) { five::say("НЕ ЧИСЛО: кость ", int(i), " движение ", S(f->clip[cur].name.c_str()), " скорость ", vel, " руки ", reach[0].now, " ", reach[1].now, " сиденье ", seat_k, " место ", pos); break; } send(kind == 1); RSrv()->instance_set_transform(inst, body());
}
Transform3D Figure::hand(int s) const { if (!b) return body(); const int w_ = f->bone(s ? "wrist.R" : "wrist.L"), m = f->bone(s ? "finger3-1.R" : "finger3-1.L"); const Vector3 g = at[w_] + rot[w_].xform((b->joint[m] - b->joint[w_]) * .8f); return body() * Transform3D(rot[w_], g); }

void Figure::hold(int s, const Vector3 &p, const Vector3 &up, const Vector3 &way, float k, float out) { const Vector3 Y = up.normalized(), Z = (way - Y * Y.dot(way)).normalized(); Reach &R = reach[s]; R.way = Basis(Y.cross(Z), Y, Z) * gr[s].basis.transposed(); R.turn = true; R.to = p - R.way.xform(gr[s].origin) * (1.75f / height()); R.k = k; R.out = out; }
Transform3D Figure::grip(int s) const { if (!b) return body(); const int w_ = s ? 23 : 16; return body() * Transform3D(rot[w_] * gr[s].basis, at[w_] + rot[w_].xform(gr[s].origin)); }
/** Для мастера: где кисти в каждом движении — по этому подбираются орудия. */
void Figure::study() {
	const Vector3 p0 = pos; const float y0 = yaw; pos = Vector3(); yaw = 0; for (const auto &c : f->clip) { Vector3 m[2], ax[2]; float dd = 0, d0 = 9, d1 = 0; play(c.name.c_str(), 0, 1, 0); for (int i = 0; i < 24; i++) { fresh = true; t = c.sec * i / 24; pose(0); for (int s = 0; s < 2; s++) { const Transform3D g = grip(s); m[s] += g.origin / 24; ax[s] += g.basis.get_column(1) / 24; } const float d = float(grip(0).origin.distance_to(grip(1).origin)); dd += d / 24; d0 = std::min(d0, d); d1 = std::max(d1, d); }
		const auto v = [](const Vector3 &a) { return String::num(a.x, 2) + S(" ") + String::num(a.y, 2) + S(" ") + String::num(a.z, 2); }; five::say("  ", S(c.name.c_str()), " | лев ", v(m[0]), " ось ", v(ax[0]), " | прав ", v(m[1]), " ось ", v(ax[1]), " | между ", String::num(dd, 2), " (", String::num(d0, 2), "…", String::num(d1, 2), ") голова ", v(at[9])); }
	pos = p0; yaw = y0; fresh = true;
}

} // namespace five
