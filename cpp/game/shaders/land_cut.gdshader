shader_type spatial;
#if CURRENT_RENDERER == RENDERER_MOBILE
render_mode diffuse_lambert, specular_schlick_ggx, cull_back; // телефон: с «burley» первые кадры остаются без солнца
#else
render_mode diffuse_burley, specular_schlick_ggx, cull_back;
#endif
#define HOLES
#include "land.gdshaderinc"
