// Общее для людей: рассеянный свет берётся вокруг человека, а не у самой стены.
#include "common.gdshaderinc"
varying vec3 wp; varying vec4 av; varying vec4 al;
vec3 axis_point(vec3 w, vec3 n, mat4 m) { vec3 wn = normalize(mat3(m) * n + vec3(0.0, 1e-4, 0.0)); return vec3(m[3].x, w.y, m[3].z) + vec3(wn.x, wn.y * 0.3, wn.z) * 0.22; }
// в карте теней человек чуть тоньше, чем на самом деле: иначе лицо и складки пятнают сами себя
#if CURRENT_RENDERER != RENDERER_COMPATIBILITY
#define SLIM(m) if (IN_SHADOW_PASS) VERTEX -= NORMAL * (m);
#else
#define SLIM(m)
#endif
#define LIT { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; Amb amb_ = around(axis_point(wp, NORMAL, MODEL_MATRIX), vec3(0.0)); av = amb_.v; al = amb_.l; }
// нижние слои одежды чуть отодвигаются вдоль луча зрения: на экране место то же, а верхний слой всегда поверх
void sink(inout vec3 v, float layers, mat4 m, vec3 eye) { if (layers > 0.01) { vec3 d = v - (eye - m[3].xyz) * mat3(m); float l = length(d) + 1e-4; v += d / l * layers * (0.0055 + 0.0012 * l); } }
// вырожденная нормаль или касательная дала бы белое пятно на полкартины
bool sound(vec3 v) { float d = dot(v, v); return d > 0.5 && d < 2.0; }
vec3 aside(vec3 n) { return normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))); }
#define SAFE if (!sound(NORMAL)) NORMAL = VIEW; if (!sound(TANGENT)) TANGENT = aside(NORMAL); if (!sound(BINORMAL)) BINORMAL = cross(NORMAL, TANGENT);
vec3 cap(vec3 v, float m) { float k = max(v.r, max(v.g, v.b)); return k < m ? max(v, vec3(0.0)) : k < 1e6 ? v * (m / k) : vec3(0.0); } // и не число, и бесконечность — ноль
global uniform vec4 g_room; // общий свет комнаты, где сейчас герой
instance uniform float indoor = 0.0; // человек в этой же комнате: свет на лице такой же, как на стенах, и сильнее со стороны окна
vec3 soft(vec3 n) {
	Amb a; a.v = av; a.l = al; vec3 s = ambient(a, n); if (indoor < 0.01) return s;
	vec3 d = av.xyz - 0.5; float w = dot(n, d) / max(length(d), 0.03); vec3 r = g_room.rgb * (0.92 + 0.20 * n.y + 0.30 * w); return mix(s, max(s, r), indoor);
}
float over() { Amb a; a.v = av; a.l = al; return open_up(a); }
float ggx(float nh, float r) { float a = r * r, a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (3.14159 * d * d + 1e-6); }
// у самой свечи лицо не должно выгорать добела: яркость ближнего огня сжимается
vec3 near_soft(float a, vec3 c, bool sun) { vec3 l = c * a; if (sun) return l; float m = max(l.r, max(l.g, l.b)) / PI; return l / (1.0 + 0.62 * m); }
