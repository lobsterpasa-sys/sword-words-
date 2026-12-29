shader_type spatial;
render_mode cull_disabled;
#include "person.gdshaderinc"
// Дальние люди: одна раскрашенная сетка.
void vertex() { LIT sink(VERTEX, floor(CUSTOM1.x * 255.0 + 0.5) * 0.25, MODEL_MATRIX, CAMERA_POSITION_WORLD); }
void fragment() { if (!sound(NORMAL)) NORMAL = VIEW; ALBEDO = lin(COLOR.rgb); ROUGHNESS = 0.85; SPECULAR = 0.2; vec3 n = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz); IRRADIANCE = vec4(soft(n), 1.0); }
