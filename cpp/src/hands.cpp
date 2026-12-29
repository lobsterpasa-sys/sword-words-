#include "hands.h"
#include <cstdlib>

namespace five {

static constexpr float PALM = -.018f; // где поверхность ладони в координатах хвата

void Hands::dress(const Folk *f_, Jobs *j, RID scenario, const Look &k, const Ref<Material> &skin, const Ref<Material> &cloth) {
	drop(); f = f_; sc = scenario; alive = std::make_shared<bool>(true); std::weak_ptr<bool> w = alive; auto got = std::make_shared<std::shared_ptr<Built>>(); const Folk *ff = f_; const Look kk = k;
	j->add([got, ff, kk] { *got = ff->build(kk); }, [this, got, w, kk, skin, cloth] { if (w.expired()) return; body.adopt(f, sc, kk, *got); for (int s = 0; s < 2; s++) cut(s, skin, cloth); }, 0);
}
/** Из готового тела остаются треугольники одной руки ниже плеча. */
void Hands::cut(int s, const Ref<Material> &skin, const Ref<Material> &cloth) {
	RenderingServer *rs = RenderingServer::get_singleton(); Side &q = side[s]; const std::shared_ptr<Built> &b = body.built(); const std::string e = s ? ".R" : ".L"; std::vector<uint8_t> mine(size_t(f->total()), 0); q.all.clear(); for (int i = 0; i < f->nb; i++) { const std::string &n = f->bones[size_t(i)]; if (n.size() < 3 || n.compare(n.size() - 2, 2, e) != 0) continue; const bool low = n.compare(0, 8, "lowerarm") == 0 || n.compare(0, 5, "wrist") == 0 || n.compare(0, 6, "finger") == 0, up = n.compare(0, 8, "upperarm") == 0; if (low || up) { q.all.push_back(i); mine[size_t(i)] = low ? 2 : 1; } }
	q.mesh = rs->mesh_create(); int n_ = 0; for (size_t m = 0; m < b->near.size(); m++) {
		if (b->mat[m] == 2) continue; const Dictionary d = b->near[m]; const int n = int(d["vertex_count"]); const PackedByteArray sk = d["skin_data"], ib = d["index_data"]; const uint16_t *k = (const uint16_t *)sk.ptr(); std::vector<uint8_t> ok(size_t(n), 0); for (int i = 0; i < n; i++) { float a = 0, low = 0; for (int c = 0; c < 4; c++) { const int bn = k[i * 8 + c]; const float v = k[i * 8 + 4 + c] / 65535.f; if (bn < int(mine.size()) && mine[size_t(bn)]) { a += v; if (mine[size_t(bn)] == 2) low += v; } } ok[size_t(i)] = a > .98f && low > .25f; }
		const bool wide = n > 65536; const int64_t c = int64_t(d["index_count"]); PackedByteArray o; o.resize(ib.size()); uint8_t *w = o.ptrw(); int64_t z = 0; const int B = wide ? 4 : 2; const auto id = [&](int64_t i) { return wide ? ((const uint32_t *)ib.ptr())[i] : uint32_t(((const uint16_t *)ib.ptr())[i]); }; for (int64_t i = 0; i + 2 < c; i += 3) if (ok[id(i)] && ok[id(i + 1)] && ok[id(i + 2)]) { memcpy(w + z * B, ib.ptr() + i * B, size_t(3 * B)); z += 3; } if (!z) continue; o.resize(z * B); Dictionary t = d.duplicate(); t.erase("lods"); t["index_data"] = o; t["index_count"] = z; rs->mesh_add_surface(q.mesh, t); rs->mesh_surface_set_material(q.mesh, n_++, (b->mat[m] == 0 ? skin : cloth)->get_rid());
	}
	q.bones = rs->skeleton_create(); rs->skeleton_allocate_data(q.bones, f->total()); q.inst = rs->instance_create(); rs->instance_set_scenario(q.inst, sc); rs->instance_set_base(q.inst, q.mesh); rs->instance_attach_skeleton(q.inst, q.bones); rs->instance_set_custom_aabb(q.inst, AABB(Vector3(-1.2f, -.6f, -1.2f), Vector3(2.4f, 3, 2.4f))); rs->instance_geometry_set_cast_shadows_setting(q.inst, RenderingServer::SHADOW_CASTING_SETTING_OFF); rs->instance_set_visible(q.inst, false); q.on = false;
	const Look &look = body.face_of(); rs->instance_geometry_set_shader_parameter(q.inst, "look0", Vector4(float(look.skin), float((look.age < 32 ? 0 : look.age < 58 ? 1 : 2) * 2), 0, 0)); rs->instance_geometry_set_shader_parameter(q.inst, "look1", Vector4());
}
void Hands::hide(int s) { Side &q = side[s]; if (q.on) RenderingServer::get_singleton()->instance_set_visible(q.inst, false); q.on = false; }
void Hands::drop() { RenderingServer *rs = RenderingServer::get_singleton(); for (Side &q : side) { for (RID *r : { &q.inst, &q.mesh, &q.bones }) { if (r->is_valid()) rs->free_rid(*r); *r = RID(); } q.on = false; } alive.reset(); body.drop(); }

void Hands::show(int s, const Transform3D &cam, const Grip &g) {
	Side &q = side[s]; if (!ready()) return; RenderingServer *rs = RenderingServer::get_singleton(); const Built &b = *body.built(); const std::vector<Vector3> &J = b.joint; const int w = s ? 23 : 16, lo = w - 2; const Transform3D &gr = body.gr[s]; const float k = 1.75f / b.height;
	const Vector3 foot = cam.origin - Vector3(0, 1.62f, 0); const Transform3D M(Basis(), foot); rs->instance_set_transform(q.inst, M); if (!q.on) { q.on = true; rs->instance_set_visible(q.inst, true); }
	const Basis W = cam.basis * g.at.basis * gr.basis.transposed(); const Vector3 at = cam.xform(g.at.origin) - foot - W.xform(gr.origin), el = cam.xform(g.elbow) - foot; (void)k;
	// предплечье — прямое продолжение кисти, повёрнутое к локтю: кожа на запястье не скручивается
	const Vector3 have = W.xform((J[size_t(w)] - J[size_t(lo)]).normalized()), want = (at - el).normalized(); const Basis F = Basis(Quaternion(have, want)) * W; for (int i : q.all) { const std::string &n = f->bones[size_t(i)]; if (n[0] != 'f') { const Basis &R = i == w ? W : F; rs->skeleton_bone_set_transform(q.bones, i, Transform3D(R, at - R.xform(J[size_t(w)]))); } }
	// ---------- пальцы: либо просто согнуты, либо обхватывают вещь радиуса wrap — каждая фаланга ложится на неё по касательной
	Basis rot[15]; Vector3 tip[15]; const float m = s ? 1.f : -1.f; const Basis G0 = gr.basis.transposed(); const auto flat = [&](const Vector3 &v) { const Vector3 q = G0.xform(v); return Vector2(float(q.x) * m, float(q.z)); }; const Vector2 C(PALM + g.wrap, g.wrap_z); const auto bone = [&](int i) { return size_t(body.fingers[s][size_t(i)]); };
	for (int i = 0; i < 15; i++) {
		const int d = i / 3, j = i % 3; const size_t bn = bone(i); tip[i] = j == 0 ? at + W.xform(J[bn] - J[size_t(w)]) : tip[i - 1] + rot[i - 1].xform(J[bn] - J[bone(i - 1)]); const float c = g.curl[d]; float a = d == 0 ? (j == 0 ? .15f + .35f * c : .10f + .75f * c) : j == 0 ? .10f + 1.25f * c : j == 1 ? .16f + 1.35f * c : .12f + .95f * c; Basis R = j ? rot[i - 1] : W;
		if (g.wrap > 0 && d > 0) { const Vector2 K = flat(J[bone(d * 3)] - J[size_t(w)] - gr.origin), v1 = flat(J[bone(d * 3 + 1)] - J[bone(d * 3)]), v2 = flat(J[bone(d * 3 + 2)] - J[bone(d * 3 + 1)]); const float L[3] = { float(v1.length()), float(v2.length()), .022f }, th0[3] = { std::atan2(float(v1.x), float(v1.y)), std::atan2(float(v2.x), float(v2.y)), std::atan2(float(v2.x), float(v2.y)) }; Vector2 P = K; float was = th0[0], th[3]; const float Rf = g.wrap + .0085f; for (int e = 0; e < 3; e++) { const Vector2 q = C - P; const float l = float(q.length()), u0 = std::atan2(float(q.x), float(q.y)), u = (u0 < was - PI_F / 2 ? u0 + 2 * PI_F : u0) - (l > Rf ? std::asin(Rf / l) : PI_F / 2); static const float lim[3] = { 1.5f, 1.85f, 1.35f }; th[e] = clampf(u, was, was + lim[e]); was = th[e]; P += Vector2(std::sin(th[e]), std::cos(th[e])) * L[e]; } a = (th[j] - (j ? th[j - 1] : 0)) - (th0[j] - (j ? th0[j - 1] : 0)); }
		if (j == 0 && d > 0) R = R * Basis(gr.basis.get_column(0), g.spread * (d - 2.5f) * m); rot[i] = R * Basis(body.axis[s][size_t(i)], a);
	}
	if (g.wrap > 0) { // большой палец: у тонкой рукояти лежит вдоль неё, толстую обхватывает с ближней стороны
		const Vector3 A = tip[0]; const float l1 = float(J[bone(1)].distance_to(J[bone(0)])), l2 = float(J[bone(2)].distance_to(J[bone(1)])), Rt = g.wrap + .0095f; const bool thin = g.wrap < .025f; const Basis H = W * gr.basis; const Vector3 O = at + W.xform(gr.origin); const auto on = [&](float ps, float y) { return O + H.xform(Vector3((C.x - Rt * std::cos(ps)) * m, y, C.y - Rt * std::sin(ps))); }; float ps = 1.85f; const float y0 = thin ? .046f : .020f; if (!thin) for (ps = 2.6f; ps > .3f && float(on(ps, y0).distance_to(A)) > (l1 + l2) * .93f; ps -= .05f) {}
		const Vector3 T = on(ps, y0), E = thin ? on(ps + .25f, y0 + .022f) : on(ps + .022f / Rt, y0 - .002f); Vector3 n = T - A; float L = std::max(.01f, float(n.length())); n /= L; L = std::min(L, (l1 + l2) * .995f); const float a = clampf((l1 * l1 - l2 * l2 + L * L) / (2 * L), -l1, l1), h = std::sqrt(std::max(0.f, l1 * l1 - a * a)); Vector3 pole = H.xform(Vector3(.35f * m, .35f, -1)); pole = (pole - n * n.dot(pole)).normalized(); const Vector3 M = A + n * a + pole * h, B = A + n * L; const auto lay = [&](int i, const Basis &from, const Vector3 &rest, const Vector3 &dir) { rot[i] = Basis(Quaternion(from.xform(rest).normalized(), dir.normalized())) * from; };
		lay(0, W, J[bone(1)] - J[bone(0)], M - A); tip[1] = M; lay(1, rot[0], J[bone(2)] - J[bone(1)], B - M); tip[2] = B; lay(2, rot[1], J[bone(2)] - J[bone(1)], E - B);
	}
	for (int i = 0; i < 15; i++) rs->skeleton_bone_set_transform(q.bones, int(bone(i)), Transform3D(rot[i], tip[i] - rot[i].xform(J[bone(i)])));
	if (std::getenv("HANDDBG")) { const Transform3D L = (cam * g.at).affine_inverse(); say("рука ", s, " кулак ", g.curl[1], ":"); say("  запястье ", L.xform(at + foot)); for (int i = 0; i < 15; i++) say("  палец ", i / 3 + 1, " сустав ", i % 3 + 1, " ", L.xform(tip[i] + foot)); }
}

} // namespace five
