#include "props.h"
#include <set>

namespace five {

bool Props::open(const String &path, const Looks *l) {
	looks = l; const PackedByteArray raw = load_packed(path); if (raw.is_empty()) return false; In in(raw); if (in.u32() != 0x31504b50) return false; const uint32_t n = in.u32(); all.reserve(n);
	for (uint32_t i = 0; i < n; i++) { Prop p; p.name = in.str().utf8().get_data(); Surf s; read_surf(in, s); p.mesh.instantiate(); add_surface(p.mesh, s, Ref<Material>()); p.box = p.mesh->get_aabb(); ids[p.name] = int(all.size()); all.push_back(p); } return true;
}
void Held::show(const Props &p, RID sc, int i, const Transform3D &x, Where w, bool shade, const Color &tint) {
	if (i < 0 || i >= int(p.all.size())) { hide(); return; } RenderingServer *rs = RenderingServer::get_singleton(); if (!inst.is_valid()) { inst = rs->instance_create(); rs->instance_set_scenario(inst, sc); id = -1; look = -1; shadow = -1; on = true; }
	if (id != i) { id = i; rs->instance_set_base(inst, p.all[i].mesh->get_rid()); look = -1; } if (look != int(w)) { look = w; const Ref<ShaderMaterial> &m = w == OUT ? p.looks->solid : w == ROOM ? p.looks->inner : w == DYED ? p.looks->dyed : w == HAND ? p.looks->hand : w == HAND_ROOM ? p.looks->hand_in : p.looks->door; rs->instance_geometry_set_material_override(inst, m->get_rid()); dye = Color(-1, 0, 0); } if ((w == DYED || w == DYED_OUT) && dye != tint) { dye = tint; rs->instance_geometry_set_shader_parameter(inst, "tint", tint); }
	if (shadow != int(shade)) { shadow = shade; rs->instance_geometry_set_cast_shadows_setting(inst, shade ? RenderingServer::SHADOW_CASTING_SETTING_ON : RenderingServer::SHADOW_CASTING_SETTING_OFF); } if (!on) { on = true; rs->instance_set_visible(inst, true); } rs->instance_set_transform(inst, x);
}
void Held::hide() { if (on && inst.is_valid()) RenderingServer::get_singleton()->instance_set_visible(inst, false); on = false; }
void Held::drop() { if (inst.is_valid()) RenderingServer::get_singleton()->free_rid(inst); inst = RID(); id = -1; on = false; }

bool long_item(const std::string &id) { static const std::set<std::string> L = { "sword", "axe", "pick", "mace", "saw", "hammer", "bow", "rod", "arrows", "mirror", "spoon", "pipe", "knife", "stick", "quill", "candle", "dagger", "shears" }; return L.count(id) > 0; }

} // namespace five
