shader_type spatial;
render_mode cull_disabled;
#include "person.gdshaderinc"
// Дальние люди: одна раскрашенная сетка.
void vertex() { LIT }
void fragment() { if (!sound(NORMAL)) NORMAL = VIEW; ALBEDO = lin(COLOR.rgb); ROUGHNESS = 0.85; SPECULAR = 0.2; vec3 n = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz); IRRADIANCE = vec4(soft(n), 1.0); }
