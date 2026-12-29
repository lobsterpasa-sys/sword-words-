#pragma once
#include "folk.h"

// Кто как выглядит: народ, ремесло, достаток и возраст → лицо, волосы, одежда.

namespace five {

struct Who { uint32_t seed = 1; int realm = 0; bool female = false; float age = 30; std::string job = "farmer"; int rich = 1; bool gown = false; /* в ночной рубахе */ std::string guise; /* облик, заданный вручную */ }; // rich: 0 беден, 1 обычный, 2 зажиточный, 3 знатный

Look make_look(const Folk &f, const Who &w);

} // namespace five
