shader_type spatial;
render_mode cull_disabled, diffuse_lambert, specular_schlick_ggx, skip_vertex_transform, alpha_to_coverage, shadows_disabled;
#include "grass.gdshaderinc"
// Трава без чужих теней: для слабых видеокарт.
