shader_type spatial;
render_mode cull_disabled, alpha_to_coverage;
#include "beast.gdshaderinc"
// Шерсть вблизи: несколько слоёв над телом, в каждом — срезы прядей, пригнутых по росту шерсти.
varying float h; varying float len;
void vertex() {
	LIT BEAST h = UV2.x; len = UV.y * coat_e.y; float tilt = mix(1.05, 0.55, clamp(coat_e.w * 0.0 + UV2.y, 0.0, 1.0)); vec3 dir = NORMAL * cos(tilt * (0.45 + 0.55 * h)) + TANGENT * sin(tilt * (0.45 + 0.55 * h)); VERTEX += dir * len * h - vec3(0.0, 1.0, 0.0) * len * h * h * 0.16; lay = (MODELVIEW_MATRIX * vec4(TANGENT, 0.0)).xyz;
}
void fragment() {
	if (kind_.x > 1.5 || len < 0.0008) discard; if (!sound(NORMAL)) NORMAL = VIEW; vec3 p = rest * coat_e.x, c0 = floor(p), f = fract(p) - 0.5; vec3 r = fract(sin(vec3(dot(c0, vec3(127.1, 311.7, 74.7)), dot(c0, vec3(269.5, 183.3, 246.1)), dot(c0, vec3(113.5, 271.9, 124.6)))) * 43758.5453); f += (r - 0.5) * 0.55; float tall = 0.45 + 0.55 * fract(r.x * 7.31 + r.y * 3.17), k = 1.0 - h / tall, w = 0.62 * sqrt(max(k, 0.0)) - length(f);
	float px = max(length(fwidth(p)), 1e-4), soft_ = clamp(w / px + 0.5, 0.0, 1.0); soft_ = mix(soft_, clamp(k * 1.15, 0.0, 1.0) * 0.62, smoothstep(0.9, 2.2, px)); if (k <= 0.0 && h > 0.01) discard; ALPHA = soft_; ALPHA_SCISSOR_THRESHOLD = 0.32; ALPHA_ANTIALIASING_EDGE = 0.25; ALPHA_TEXTURE_COORDINATE = rest.xz * coat_e.x * 8.0;
	float a = texture(tex_fuzz, rest * (0.0075 * coat_e.x)).r; vec3 c = coat(rest, a, r.z); c *= (0.66 + 0.56 * h) * (0.84 + 0.34 * r.y); vec3 n = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz); float ao = tone.a * mix(0.70, 1.0, h);
	ALBEDO = c; ROUGHNESS = 0.7; SPECULAR = 0.2; AO = ao; IRRADIANCE = vec4(soft(n) * mix(0.5, 1.05, ao), 1.0);
}
void light() { if (sound(NORMAL)) {
	vec3 T = normalize(lay), H = normalize(LIGHT + VIEW); float nl = dot(NORMAL, LIGHT), wrap = clamp((nl + 0.30) / 1.30, 0.0, 1.0), th = dot(T, H), s = pow(max(sqrt(max(1.0 - th * th, 0.0)), 0.0), 26.0), bk = pow(clamp(dot(-VIEW, LIGHT), 0.0, 1.0), 5.0) * 0.30 * h; vec3 lc = near_soft(ATTENUATION, LIGHT_COLOR, LIGHT_IS_DIRECTIONAL);
	DIFFUSE_LIGHT += lc * (wrap * wrap + bk) / PI; SPECULAR_LIGHT += lc * wrap * s * h * abs(coat_e.z) * (ALBEDO * 0.5 + 0.02) * SPECULAR_AMOUNT;
} }
