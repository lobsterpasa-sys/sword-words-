shader_type spatial;
render_mode cull_disabled;
#include "person.gdshaderinc"
// Одежда: складки, рассчитанные заранее, и настоящая ткань вблизи; кайма, вышивка, грязь у подола.
uniform sampler2DArray tex_fold : hint_default_white, filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2DArray tex_fab : hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float metres[64];
//                            размер, рельеф, ворс, металл
const vec4 FAB[12] = { vec4(0.27, 0.9, 0.10, 0.0), vec4(0.27, 1.0, 0.30, 0.0), vec4(0.42, 1.0, 0.0, 0.0), vec4(0.125, 1.0, 0.0, 0.9), vec4(0.24, 0.9, 0.10, 0.0), vec4(0.34, 1.6, 0.55, 0.0), vec4(0.28, 1.0, 0.75, 0.0), vec4(0.26, 0.8, 0.0, 0.0), vec4(0.27, 1.0, 0.05, 0.0), vec4(0.27, 1.0, 0.20, 0.0), vec4(0.28, 1.2, 0.12, 0.0), vec4(0.27, 0.8, 0.05, 0.0) };
varying flat vec4 m0; varying vec4 m1; varying float nap;
void vertex() { NEAR_BY LIT SLIM(0.006) m0 = floor(CUSTOM0 * 255.0 + 0.5); sink(VERTEX, floor(m0.z / 8.0) * 0.25, MODEL_MATRIX, CAMERA_POSITION_WORLD); m0.z = mod(m0.z, 8.0); m1 = CUSTOM1; }
void fragment() { SAFE
	int l = int(m0.x + 0.5), k = min(int(m0.y + 0.5), 11), pat = int(m0.z + 0.5); vec4 F = FAB[k]; bool strap = l > 250; vec4 f = strap ? vec4(0.5, 0.5, 1.0, 1.0) : texture(tex_fold, vec3(UV, float(l))); vec2 mt = strap ? UV * vec2(1.0, 0.045) : UV * metres[l]; vec2 u = mt / F.x; vec4 g = texture(tex_fab, vec3(u, float(k)));
	vec3 a = lin(COLOR.rgb), b = lin(m1.rgb), c = a; float e = f.a * 0.12, tw = m0.w / 255.0 * 0.12, px = fwidth(e) + 0.0006, met = F.w, ro = g.a, lum = g.b * 2.0;
	if (pat == 2) c = mix(a, b, smoothstep(-0.12, 0.12, sin(mt.x * 6.283 / 0.075))); /* полосы */ else if (pat == 3) { float s = smoothstep(-0.1, 0.1, sin(mt.x * 6.283 / 0.11)) * 0.5 + smoothstep(-0.1, 0.1, sin(mt.y * 6.283 / 0.11)) * 0.5; c = mix(a, b, s * 0.85); } /* клетка */ else if (pat == 4) c = mix(a, b, smoothstep(0.49, 0.51, m1.a)); /* двухцветная */ else if (pat == 5) { vec2 q = mt / 0.085; float s = abs(fract(q.x) - 0.5) + abs(fract(q.y) - 0.5); c = mix(a, b, smoothstep(0.52, 0.48, s)); } /* ромбы */ else if (pat == 6) { float s = smoothstep(0.46, 0.60, texture(tex_fab, vec3(u, 10.0)).b); c = mix(a, mix(a, b, 0.45) * 1.15, s); ro = mix(ro, 0.50, s); met = max(met, 0.18 * s); } /* парча */ else if (pat == 7) { met = 0.92; ro = 0.30 + 0.22 * fbm(mt * 60.0); lum = 0.92 + 0.16 * vnoise(mt * 140.0); } /* металл */
	if (k == 3 && !strap) { float w = max(length(dFdx(mt)), length(dFdy(mt))), d = smoothstep(0.0012, 0.0075, w); ro = mix(max(ro, 0.42), 0.60, d); met = mix(met, 0.62, d); lum = mix(lum * 0.8, 0.46, d); } /* кольца издалека сливаются в тёмную матовую сталь */
	if (tw > 0.001) { float t = smoothstep(px, -px, e - tw); vec2 q = mt / 0.021; float em = 0.0; if (pat == 1) { float s = abs(fract(q.x) - 0.5) + abs(fract(q.y) - 0.5); em = smoothstep(0.36, 0.30, s) * smoothstep(0.004, 0.006, e) * smoothstep(tw - 0.004, tw - 0.006, e); } vec3 tc = mix(b, a * 0.6 + vec3(0.30, 0.22, 0.08), em); c = mix(c, tc, t); lum = mix(lum, 1.0 + (lum - 1.0) * 0.5, t); float ln = smoothstep(0.0016 + px, 0.0, abs(e - tw)); c *= 1.0 - 0.45 * ln; }
	c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.90); c *= lum; float mud = COLOR.a * smoothstep(0.09, 0.0, e) * smoothstep(0.62, 0.18, wp.y - (MODEL_MATRIX[3].y)) * (0.35 + 0.9 * fbm(mt * 22.0)); c = mix(c, vec3(0.085, 0.062, 0.042) * (0.7 + 0.6 * g.b), clamp(mud * 1.3, 0.0, 0.85)); float wear_ = COLOR.a * smoothstep(0.52, 0.78, fbm(mt * 7.0 + 3.0)); c *= 1.0 - 0.28 * wear_;
	if (strap) { float bk = smoothstep(0.018, 0.016, abs(UV.x - 0.0) ) + smoothstep(0.982, 0.984, UV.x); vec2 q = vec2(UV.x > 0.5 ? UV.x - 1.0 : UV.x, UV.y - 0.5) * vec2(1.0, 0.045); float s = max(abs(q.x) / 0.022, abs(q.y) / 0.021), hole = max(abs(q.x) / 0.014, abs(q.y) / 0.013); if (s < 1.0 && (hole > 1.0 || abs(q.x + 0.002) < 0.0022)) { c = b * 1.2; met = 0.9; ro = 0.34; } else c *= 0.75 + 0.5 * smoothstep(0.0, 0.12, min(UV.y, 1.0 - UV.y)); }
	float wt = g_wet * over(); c *= 1.0 - 0.35 * wt * (1.0 - met); ro = mix(ro, 0.45, wt * 0.6);
	vec2 nn = (f.xy * 2.0 - 1.0) * 1.0 + (g.xy * 2.0 - 1.0) * F.y; NORMAL_MAP = vec3(clamp(nn * 0.5 + 0.5, 0.0, 1.0), 1.0); ALBEDO = c; ROUGHNESS = clamp(ro, 0.08, 1.0); METALLIC = met; SPECULAR = met > 0.5 ? 0.5 : k == 7 ? 0.42 : 0.24; AO = f.z * (FRONT_FACING ? 1.0 : 0.55); AO_LIGHT_AFFECT = 0.35; nap = F.z;
	vec3 n = normalize((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz); IRRADIANCE = vec4(soft(n), 1.0); if (met > 0.5) { vec3 r = IRRADIANCE.rgb * 1.1; RADIANCE = vec4(mix(vec3(dot(r, vec3(0.2126, 0.7152, 0.0722))), r, 0.35), 1.0); }
}
void light() { if (sound(NORMAL)) {
	float nl = max(dot(NORMAL, LIGHT), 0.0), nv = max(dot(NORMAL, VIEW), 1e-3); vec3 lc = near_soft(ATTENUATION, LIGHT_COLOR, LIGHT_IS_DIRECTIONAL); float rim = pow(1.0 - nv, 3.0) * nap; DIFFUSE_LIGHT += lc * (nl * (1.0 - 0.25 * nap) + rim * 0.55 * smoothstep(-0.25, 0.6, dot(NORMAL, LIGHT))) / PI * (1.0 - METALLIC);
	if (nl > 0.0) { vec3 h = normalize(VIEW + LIGHT), f0 = mix(vec3(0.16 * SPECULAR_AMOUNT * 0.12), ALBEDO, METALLIC); float nh = max(dot(NORMAL, h), 0.0), lh = max(dot(LIGHT, h), 0.0), r = ROUGHNESS, k = (r + 1.0) * (r + 1.0) / 8.0; SPECULAR_LIGHT += cap(lc * ggx(nh, r) * (f0 + (1.0 - f0) * pow(1.0 - lh, 5.0) * (1.0 - r)) * 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k)) * nl, METALLIC > 0.5 ? 9.0 : 3.0); }
} }
