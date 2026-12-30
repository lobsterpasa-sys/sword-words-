// Общее для зверей: масть, свет, глаз, ус.
#include "person.gdshaderinc"
uniform sampler3D tex_fuzz : filter_linear_mipmap, repeat_enable; // r — плавный шум, g — мелкий
instance uniform vec4 coat_a; // основной цвет (уже линейный); доля пятен
instance uniform vec4 coat_b; // цвет полос и пятен; сила полос
instance uniform vec4 coat_c; // светлая шерсть; сколько её
instance uniform vec4 coat_d; // цвет глаз; особинка (сдвиг рисунка)
instance uniform vec4 coat_e; // густота прядей на метр, длина шерсти, блеск, размер пятна (м)
varying vec3 rest; varying vec4 tone; varying vec2 fuzz; varying flat vec2 kind_; varying vec3 comb; varying vec3 lay;
#define BEAST rest = CUSTOM0.xyz; kind_ = vec2(floor(CUSTOM0.w + 0.5), CUSTOM1.w > 0.0 ? 1.0 : 0.0); comb = CUSTOM1.xyz; tone = COLOR; fuzz = UV;
/** Масть в этой точке: полосы, пятна, светлая грудка. */
vec3 coat(vec3 q, float n, float m) {
	vec3 c = coat_a.rgb; float st = smoothstep(-0.05, 0.55, sin(6.2832 * (fuzz.x + (n - 0.5) * 0.75)) + (m - 0.5) * 0.8) * tone.b * coat_b.a; c = mix(c, coat_b.rgb, st);
	if (coat_a.a > 0.003 && kind_.x > 0.5 && kind_.x < 1.5) c = coat_b.rgb; else if (coat_a.a > 0.01) { float p = texture(tex_fuzz, q / (coat_e.w * 8.0) + coat_d.a).r * 0.72 + texture(tex_fuzz, q / (coat_e.w * 3.2) + coat_d.a * 1.7).r * 0.28; c = mix(c, coat_b.rgb, smoothstep(-0.018, 0.018, p - (0.68 - coat_a.a * 0.40) + (m - 0.5) * 0.02)); }
	c = mix(c, coat_c.rgb, smoothstep(0.40, 0.60, tone.r * coat_c.a + (n - 0.5) * 0.16 + (m - 0.5) * 0.10)); return c;
}
