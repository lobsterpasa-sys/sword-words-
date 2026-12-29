shader_type spatial;
render_mode cull_disabled;
#include "common.gdshaderinc"
// Знамёна и навесы: колышутся на ветру, на просвет теплеют.
uniform sampler2DArray tex_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2DArray tex_b : hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
varying vec3 wp;
void vertex() { vec4 m = CUSTOM0; float k = m.y * m.y, ph = m.w * 6.283; vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; float t = g_time * (1.6 + g_wind.z * 2.0); VERTEX += (NORMAL * sin(t * 2.1 + ph + w.y * 1.7 + w.x * 1.1) + vec3(g_wind.x, 0.0, g_wind.y) * (0.6 + 0.4 * sin(t + ph))) * k * m.z * 0.6; wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() { vec2 uv = UV * 3.0; vec4 a = texture(tex_a, vec3(uv, 12.0)), b = texture(tex_b, vec3(uv, 12.0)); float lum = dot(a.rgb, vec3(0.33)) * 2.0; ALBEDO = lin(COLOR.rgb) * lum; NORMAL_MAP = vec3(b.xy, 1.0); ROUGHNESS = 0.95; AO = COLOR.a; BACKLIGHT = lin(COLOR.rgb) * 0.35; if (!FRONT_FACING) NORMAL = -NORMAL; vec3 n = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz); IRRADIANCE = vec4(ambient(around(wp, n), n), 1.0); }
