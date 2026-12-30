shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled;
#include "common.gdshaderinc"
// Леска: тонкая светлая нить при любом свете.
varying vec3 am;
void vertex() { am = ambient(around((MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz, vec3(0.0)), vec3(0.0, 0.7, 0.0)); }
void fragment() { ALBEDO = am * 1.5 + vec3(0.01) * g_expo; }
