#include "chest.h"
#include <godot_cpp/classes/world3d.hpp>

namespace five {

/** Где стоят сундуки: в комнате или, если room < 0, под открытым небом. */
std::vector<Chest> *Coffer::here() const { if (!t || t->d != keep || t->state != 2) return nullptr; if (room < 0) return t->node == home ? &keep->yard : nullptr; if (room >= int(keep->rooms.size())) return nullptr; Room &r = keep->rooms[size_t(room)]; return r.state == 2 && r.node == home ? &r.chests : nullptr; }
Chest *Coffer::box() const { std::vector<Chest> *q = here(); return q && chest >= 0 && chest < int(q->size()) ? &(*q)[size_t(chest)] : nullptr; }
/** Кусок с крышкой в общей модели: убрать (все углы в одной точке) или вернуть на место. */
void Coffer::show(bool lid) {
	Chest *c = box(); if (!c || c->I.empty()) return; const Ref<ArrayMesh> base = room < 0 ? c->base : keep->rooms[size_t(room)].base; if (base.is_null()) return; const bool wide = (room < 0 ? c->base_n : keep->rooms[size_t(room)].base_n) > 65536; PackedByteArray b; b.resize(int64_t(c->I.size()) * (wide ? 4 : 2)); uint8_t *p = b.ptrw(); for (size_t i = 0; i < c->I.size(); i++) { const uint32_t v = uint32_t(lid ? c->I[i] : c->I[0]); if (wide) memcpy(p + i * 4, &v, 4); else { const uint16_t q = uint16_t(v); memcpy(p + i * 2, &q, 2); } } RenderingServer::get_singleton()->mesh_surface_update_index_region(base->get_rid(), 0, int32_t(c->cut * (wide ? 4 : 2)), b);
}
void Coffer::open(Town *t_, int room_, int n, const Array &items) {
	drop(); t = t_; keep = t->d; room = room_; if (room >= int(keep->rooms.size())) { t = nullptr; return; } home = room < 0 ? t->node : keep->rooms[size_t(room)].node; chest = -1; if (const std::vector<Chest> *q = here()) for (size_t i = 0; i < q->size(); i++) if ((*q)[i].n == n) chest = int(i); Chest *c = box(); if (!c) { t = nullptr; return; } on = true; k = 0; to = 1; ox = 1e18;
	const auto mesh = [&](const Surf &s) { MeshInstance3D *m = memnew(MeshInstance3D); if (s.ni) { Ref<ArrayMesh> q; q.instantiate(); add_surface(q, s, room < 0 && !c->inn ? w->looks.solid : w->looks.inner); m->set_mesh(q); } m->set_cast_shadows_setting(GeometryInstance3D::SHADOW_CASTING_SETTING_OFF); home->add_child(m); return m; }; const ChestKind *q0 = c->in >= 0 && c->in < int(keep->chests.size()) ? &keep->chests[size_t(c->in)] : nullptr; if (q0) { body = mesh(q0->body); body->set_transform(c->at); } for (const Chest::Lid &l : c->lids) { lids.push_back(mesh(l.s)); const size_t k_ = lids.size() - 1; if (q0 && k_ < q0->inner.size() && q0->inner[k_].ni) { MeshInstance3D *m = mesh(q0->inner[k_]); home->remove_child(m); lids[k_]->add_child(m); m->set_transform(c->at); } } show(false); if (!q0) { pose(); return; }
	const std::vector<Vector3> &S_ = q0->spots; const float lim = q0->kind == "wardrobe" ? .42f : q0->kind == "chest" ? .3f : .26f; size_t e = 0; for (int i = 0; i < items.size() && e < S_.size(); i++) {
		if (items[i].get_type() != Variant::ARRAY) continue; const Array q = items[i]; if (q.is_empty() || q[0].get_type() != Variant::STRING) continue; const std::string id = String(q[0]).utf8().get_data(); auto z = std::make_unique<Inside>(); z->model = w->props.item(id, q.size() > 1 ? int(double(q[1])) : 0); if (z->model < 0) continue;
		const AABB &B = w->props.all[size_t(z->model)].box; const float s = std::min(1.f, lim / std::max(.01f, float(std::max({ B.size.x, B.size.y, B.size.z })))); const bool l = long_item(id); const Vector3 p = S_[e++]; const float a = float(std::fmod(std::sin(float(e) * 12.9898f + n * 78.233f) * 43758.5453, 1.) + 1.) * .6f - .6f + (l ? PI_F / 2 : 0); Transform3D x(Basis(Vector3(0, 1, 0), a), Vector3(p.x, p.y + (l ? .02f : -float(B.position.y) * s), p.z)); if (l) x = x * Transform3D(Basis(Vector3(1, 0, 0), PI_F / 2 - .06f), Vector3(0, .012f, -.16f)); z->at = c->at * x * Transform3D(Basis().scaled(Vector3(s, s, s)), Vector3()); things.push_back(std::move(z));
	}
	pose();
}
void Coffer::pose() { const Chest *c = box(); if (!c) return; const float e = smooth(0, 1, k); const Transform3D I = c->at.affine_inverse(); for (size_t i = 0; i < lids.size() && i < c->lids.size(); i++) { const Chest::Lid &l = c->lids[i]; lids[i]->set_transform(c->at * Transform3D(Basis(l.side ? Vector3(0, 1, 0) : Vector3(1, 0, 0), l.ang * e), l.h) * Transform3D(Basis(), -l.h) * I); } }
void Coffer::update(float dt) {
	if (!on) return; if (!here()) { drop(); return; } if (k != to) { k = clampf(k + (to > k ? dt / .48f : -dt / .34f), 0, 1); pose(); if (k <= 0 && to <= 0) { drop(); return; } }
	if (ox != w->ox || oz != w->oz) { ox = w->ox; oz = w->oz; const RID sc = w->get_world_3d()->get_scenario(); const Transform3D M(Basis(), Vector3(float(t->x - ox), 0, float(t->z - oz))); for (auto &z : things) z->h.show(w->props, sc, z->model, M * z->at, room < 0 && !(box() && box()->inn) ? Held::OUT : Held::ROOM, false); }
}
void Coffer::drop() { if (here() && on) { show(true); if (body) body->queue_free(); for (MeshInstance3D *m : lids) m->queue_free(); } body = nullptr; lids.clear(); things.clear(); on = false; k = to = 0; t = nullptr; keep.reset(); room = chest = -1; home = nullptr; }

} // namespace five
