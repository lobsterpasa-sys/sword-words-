// Общее для людей: рассеянный свет берётся вокруг человека, а не у самой стены.
#include "common.gdshaderinc"
varying vec3 wp; varying vec4 av; varying vec4 al;
vec3 axis_point(vec3 w, vec3 n, mat4 m) { vec3 wn = normalize(mat3(m) * n + vec3(0.0, 1e-4, 0.0)); return vec3(m[3].x, w.y, m[3].z) + vec3(wn.x, wn.y * 0.3, wn.z) * 0.22; }
#define LIT { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; Amb amb_ = around(axis_point(wp, NORMAL, MODEL_MATRIX), vec3(0.0)); av = amb_.v; al = amb_.l; }
vec3 soft(vec3 n) { Amb a; a.v = av; a.l = al; return ambient(a, n); }
float over() { Amb a; a.v = av; a.l = al; return open_up(a); }
float ggx(float nh, float r) { float a = r * r, a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (3.14159 * d * d + 1e-6); }
