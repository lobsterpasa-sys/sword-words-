#include "looks.h"

namespace five {

namespace {
struct Dice { uint32_t s; uint32_t next() { s += 0x6D2B79F5u; uint32_t t = s; t = (t ^ (t >> 15)) * (t | 1u); t ^= t + (t ^ (t >> 7)) * (t | 61u); return t ^ (t >> 14); } float f() { return float(next() / 4294967296.0); } float r(float a, float b) { return a + (b - a) * f(); } bool chance(float p) { return f() < p; } template <size_t N> uint32_t pick(const uint32_t (&a)[N]) { return a[size_t(f() * N) % N]; } float bell() { return (f() + f() + f()) / 1.5f - 1.f; } };
uint32_t shade(uint32_t c, float k) { const auto g = [&](int s) { return uint32_t(clampf(float((c >> s) & 255) * k, 0, 255)) << s; }; return g(16) | g(8) | g(0); }
uint32_t blend(uint32_t a, uint32_t b, float t) { const auto g = [&](int s) { return uint32_t(lerpf(float((a >> s) & 255), float((b >> s) & 255), t)) << s; }; return g(16) | g(8) | g(0); }
// краски, которые умели делать: марена, вайда, резеда, орех, ольха, шафран
const uint32_t DYE[5][10] = {
	{ 0x8c3b2a, 0x3f5878, 0xa8843a, 0x5c6b3a, 0x6e4a30, 0x7a6a50, 0x54606a, 0x9a5a34, 0x4a5a48, 0x8a7a5c },
	{ 0x34506e, 0x5a6068, 0x7a3a28, 0x3c4a3a, 0x6a5038, 0x8a8474, 0x2f3f54, 0x74563c, 0x545048, 0x84583a },
	{ 0x46603a, 0x5e7044, 0x6e5334, 0x3e4e36, 0x8a7446, 0x566048, 0x7c5a3a, 0x3a5450, 0x70683c, 0x5a4632 },
	{ 0xc8b48c, 0xd8cdb4, 0x2f6a78, 0xb8762c, 0x7a3040, 0x3c4a7c, 0xa89468, 0xc49a4a, 0x4a7a6a, 0x9c5638 },
	{ 0x9a2f34, 0x2c6670, 0xc09038, 0x3c4878, 0x6a3458, 0x4e7250, 0xb06a3c, 0x7c2c3c, 0xa89a78, 0x355a5e },
};
const uint32_t LINEN[6] = { 0xd8ccb0, 0xc8b898, 0xe0d8c4, 0xb8a888, 0xcfc4a8, 0xd6cdb8 }, EARTH[8] = { 0x5c4632, 0x4a3c2e, 0x6a5a44, 0x54504a, 0x3e342a, 0x6e5a3c, 0x484440, 0x5a4a3a }, HIDE[5] = { 0x4a3222, 0x5c3e28, 0x3a2a1e, 0x6a4a30, 0x2e2420 };
const uint32_t CREST[5][2] = { { 0x7e2a26, 0xc09a40 }, { 0x2c4258, 0xa8adb0 }, { 0x2f4f34, 0xb09a50 }, { 0x1f5a66, 0xd0aa50 }, { 0x3a2c62, 0xc8a444 } }; // цвета стран
// Черты лица: середина у мужчин, середина у женщин, разброс. Лица разные, но ладные: сильные и кривящие черты почти не трогаются.
struct Feature { const char *n; float m, f, s; };
const Feature FACE[] = {
	{ "nose-base", 0, 0, .14f }, { "nose-compression", 0, 0, .06f }, { "nose-curve", 0, -.14f, .28f }, { "nose-flaring", -.04f, -.10f, .14f }, { "nose-greek", 0, 0, .20f }, { "nose-hump", .06f, -.06f, .20f }, { "nose-nostrils-angle", .04f, .06f, .14f }, { "nose-nostrils-width", 0, -.12f, .16f }, { "nose-point", .02f, .12f, .18f }, { "nose-point-width", 0, -.10f, .26f }, { "nose-scale-depth", 0, -.14f, .20f }, { "nose-scale-horiz", 0, -.22f, .24f }, { "nose-scale-vert", 0, -.12f, .20f }, { "nose-septumangle", 0, 0, .10f }, { "nose-trans", 0, 0, .10f }, { "nose-volume", 0, -.18f, .20f }, { "nose-width1", 0, -.08f, .26f }, { "nose-width2", 0, -.08f, .26f }, { "nose-width3", 0, -.08f, .24f },
	{ "mouth-angles", .20f, .26f, .12f }, { "mouth-cupidsbow", 0, .14f, .22f }, { "mouth-cupidsbow-width", 0, 0, .18f }, { "mouth-dimples", 0, 0, .14f }, { "mouth-laugh-lines", 0, -.10f, .14f }, { "mouth-lowerlip-ext", 0, 0, .05f }, { "mouth-lowerlip-height", 0, 0, .10f }, { "mouth-lowerlip-middle", 0, 0, .07f }, { "mouth-lowerlip-volume", 0, .22f, .20f }, { "mouth-lowerlip-width", 0, 0, .13f }, { "mouth-philtrum-volume", 0, 0, .14f }, { "mouth-scale-depth", 0, 0, .07f }, { "mouth-scale-horiz", .06f, -.04f, .18f }, { "mouth-scale-vert", 0, .08f, .12f }, { "mouth-upperlip-ext", 0, 0, .05f }, { "mouth-upperlip-height", 0, 0, .08f }, { "mouth-upperlip-middle", 0, 0, .06f }, { "mouth-upperlip-volume", 0, .22f, .20f }, { "mouth-upperlip-width", 0, 0, .10f },
	{ "eye-bag", -.15f, -.30f, .10f }, { "eye-bag-height", 0, 0, .08f }, { "eye-corner1", 0, .04f, .18f }, { "eye-corner2", 0, .06f, .18f }, { "eye-epicanthus", 0, 0, .06f }, { "eye-eyefold-angle", 0, 0, .16f }, { "eye-eyefold", 0, 0, .16f }, { "eye-height1", 0, .08f, .12f }, { "eye-height2", 0, .10f, .12f }, { "eye-height3", 0, .08f, .12f }, { "eye-push1", 0, 0, .08f }, { "eye-push2", 0, 0, .08f }, { "eye-scale", 0, .22f, .14f },
	{ "chin-bones", .10f, -.16f, .18f }, { "chin-height", .02f, -.08f, .12f }, { "chin-jaw-drop", .08f, -.08f, .14f }, { "chin-prognathism", 0, 0, .05f }, { "chin-prominent", .05f, 0, .09f }, { "chin-triangle", 0, .10f, .16f }, { "chin-width", .14f, -.14f, .16f }, { "cheek-bones", .08f, .10f, .18f }, { "cheek-inner", 0, .04f, .14f }, { "cheek-trans", 0, 0, .08f }, { "cheek-volume", 0, .06f, .16f },
	{ "ear-flap", 0, 0, .10f }, { "ear-lobe", 0, 0, .20f }, { "ear-rot", 0, 0, .14f }, { "ear-scale", -.06f, -.14f, .12f }, { "ear-scale-depth", 0, 0, .10f }, { "ear-scale-vert", 0, 0, .12f }, { "ear-wing", -.22f, -.26f, .14f }, { "forehead-nubian", 0, 0, .03f }, { "forehead-scale-vert", 0, 0, .05f }, { "forehead-temple", 0, 0, .14f },
	{ "head-angle", 0, 0, .02f }, { "head-back-scale-depth", 0, 0, .07f }, { "head-fat", 0, 0, .06f }, { "head-scale-depth", 0, 0, .05f }, { "head-scale-horiz", 0, -.02f, .07f }, { "head-scale-vert", 0, 0, .05f }, { "neck-back-scale-depth", 0, 0, .10f }, { "neck-double", -.10f, -.10f, .06f }, { "neck-scale-depth", 0, -.05f, .10f }, { "neck-scale-horiz", .06f, -.08f, .10f }, { "neck-scale-vert", .02f, .05f, .05f }, { "eyebrows-angle", 0, .10f, .18f }, { "eyebrows-trans", 0, .06f, .12f },
};
const char *const SHAPE[2][5] = { { "head-square", "head-rectangular", "head-oval", "head-triangular", "head-diamond" }, { "head-oval", "head-invertedtriangular", "head-round", "head-diamond", "head-oval" } }; // овал лица: один на человека
// Облик, заданный вручную: «tall=1.81 muscle=.8 hair=braid01 hc=8a4422 beard=none boots:4a3222:2 tunic:46603a:1:b09a50:1:.02:60 +sword».
// Со знаком «=» — тело и волосы, с двоеточием — одежда изнутри наружу (вещь:цвет:ткань:кайма:узор:ширина каймы:грязь), с «+» — что висит на поясе и за спиной (это читает People).
void disguise(const Folk &f, const Who &w, Look &k) {
	std::vector<Look::Item> wear; size_t a = 0; const std::string &s = w.guise; const auto hex = [](const std::string &v) { return uint32_t(std::strtoul(v.c_str(), nullptr, 16)); };
	while (a < s.size()) {
		size_t e = s.find(' ', a); if (e == std::string::npos) e = s.size(); const std::string t = s.substr(a, e - a); a = e + 1; if (t.empty() || t[0] == '+') continue; const size_t q = t.find('=');
		if (q != std::string::npos) {
			const std::string n = t.substr(0, q), v = t.substr(q + 1); const float x = std::strtof(v.c_str(), nullptr);
			if (n == "sex") k.sex = x; else if (n == "muscle") k.muscle = x; else if (n == "weight") k.weight = x; else if (n == "prop") k.prop = x; else if (n == "skin") k.skin = int(x); else if (n == "tint") k.tint = hex(v); else if (n == "hair") k.hair = f.find_hair(v.c_str()); else if (n == "beard") k.beard = v == "none" ? -1 : f.find_hair(v.c_str()); else if (n == "hc") k.hairc = hex(v); else if (n == "eye") k.eye = hex(v); else if (n == "stub") k.stubble = x; else if (n == "grey") k.grey = x; else if (n == "freckle") k.freckle = x; else if (n == "brow") k.brow = int(x); else if (n == "belt") k.beltc = hex(v); else if (n == "tall") f.stretch(k, x);
			else if (n == "race") { k.race[0] = x == 0 ? 1.f : x == 1 ? .12f : x == 2 ? .12f : .62f; k.race[1] = x == 1 ? .88f : x == 3 ? .22f : 0.f; k.race[2] = x == 2 ? .88f : x == 3 ? .16f : 0.f; }
			else for (size_t i = 0; i < f.trait.size(); i++) if (f.trait[i].name == n) { bool had = false; for (auto &c : k.face) if (c.first == int(i)) { c.second = x; had = true; } if (!had) k.face.push_back({ int(i), x }); }
			continue;
		}
		std::vector<std::string> p; size_t b = 0; for (;;) { const size_t c = t.find(':', b); p.push_back(t.substr(b, c == std::string::npos ? c : c - b)); if (c == std::string::npos) break; b = c + 1; }
		const int id = f.find(p[0].c_str()); if (id < 0) continue; Look::Item it; it.id = id; it.main = p.size() > 1 ? hex(p[1]) : 0x808080; it.fabric = uint8_t(p.size() > 2 ? std::atoi(p[2].c_str()) : 1); it.trim = p.size() > 3 ? hex(p[3]) : it.main; it.pattern = uint8_t(p.size() > 4 ? std::atoi(p[4].c_str()) : 0); it.trimw = uint8_t(clampf((p.size() > 5 ? std::strtof(p[5].c_str(), nullptr) : 0.f) / .12f * 255, 0, 255)); it.dirt = uint8_t(p.size() > 6 ? std::atoi(p[6].c_str()) : 40); wear.push_back(it);
	}
	if (!w.gown && !wear.empty()) k.wear = wear;
}
} // namespace

static Look common_look(const Folk &f, const Who &w);
Look make_look(const Folk &f, const Who &w) { if (w.guise.empty()) return common_look(f, w); Who q = w; const size_t s = w.guise.find("seed="); /* близнецы: одно лицо на двоих */ if (s != std::string::npos) q.seed = uint32_t(std::strtoul(w.guise.c_str() + s + 5, nullptr, 10)); Look k = common_look(f, q); disguise(f, w, k); return k; }
static Look common_look(const Folk &f, const Who &w) {
	Look k; Dice d{ w.seed * 2654435761u + 7 }; const int R = clampf(w.realm, 0, 4); const bool fem = w.female, child = w.age < 16; const auto has = [&](std::initializer_list<const char *> l) { for (const char *s : l) if (w.job == s) return true; return false; };
	// ---------- сложение
	k.sex = fem ? d.r(0, .12f) : d.r(.86f, 1); k.age = w.age; const bool strong = has({ "smith", "miner", "guard", "sergeant", "knight", "haul", "fisher" }); k.muscle = clampf((strong ? .74f : .52f) + d.bell() * .16f - (w.age > 60 ? .16f : 0), .12f, .95f); k.weight = clampf(.47f + d.bell() * .24f + (w.rich > 1 && !strong ? .07f : 0) + (has({ "innkeeper", "mayor" }) ? .18f : 0) + (w.rich == 0 ? -.10f : 0), .12f, .92f); k.height = clampf(.5f + d.bell() * .20f, .3f, .7f); k.prop = d.r(.5f, .95f);
	// ---------- происхождение и кожа
	float cau = 1, asi = 0, afr = 0; int race = 0; const float o = d.f(); if (R == 3) { cau = .72f; asi = .14f; afr = .14f; if (o < .16f) race = 2; else if (o < .24f) race = 1; } else if (R == 4) { if (o < .07f) race = 2; else if (o < .10f) race = 1; } else if (o < .015f) race = 2; else if (o < .03f) race = 1; if (race == 1) { cau = .12f; asi = .88f; } if (race == 2) { cau = .12f; afr = .88f; } k.race[0] = cau; k.race[1] = asi; k.race[2] = afr;
	const int band = w.age < 32 ? 0 : w.age < 57 ? 1 : 2; if (race == 0) { k.skin = band * 2 + (fem ? 1 : 0); if (band == 0 && d.chance(.45f)) k.skin = fem ? 15 : 14; } else if (race == 2) k.skin = fem ? 7 : band == 0 ? 6 : band == 1 ? 8 : 9; else k.skin = (band == 0 ? 10 : 12) + (fem ? 1 : 0);
	{ float tan = R == 3 ? d.r(.45f, .9f) : R == 4 ? d.r(.15f, .5f) : R == 1 ? d.r(0, .12f) : d.r(0, .28f); if (has({ "farmer", "fisher", "shepherd", "miner" })) tan += .15f; if (w.rich > 2) tan *= .5f; if (race) tan *= .3f; k.tint = blend(0xfff8f2, R == 3 ? 0xc9a27e : 0xe0bd9c, clampf(tan, 0, 1)); }
	// ---------- лицо: каждая черта чуть своя
	{
		const float kid = child ? .45f : 1.f, old = smooth(48, 76, w.age); const auto set = [&](const char *n, float a) { if (std::abs(a) < .012f) return; for (size_t i = 0; i < f.trait.size(); i++) if (f.trait[i].name == n) { for (auto &q : k.face) if (q.first == int(i)) { q.second = clampf(q.second + a, -.9f, .9f); return; } k.face.push_back({ int(i), clampf(a, -.9f, .9f) }); return; } };
		for (const Feature &q : FACE) set(q.n, ((fem ? q.f : q.m) + d.bell() * q.s * 1.5f) * kid); set(SHAPE[fem][int(d.f() * 4.99f)], d.r(.12f, fem ? .42f : .50f) * kid); if (race == 1) set("eye-epicanthus", .55f);
		if (!fem && d.chance(.18f)) set("chin-cleft", d.r(.15f, .5f)); set("head-fat", (k.weight - .47f) * .5f); set("neck-double", std::max(0.f, k.weight - .55f) * .8f); if (strong) { set("chin-width", .10f); set("neck-scale-horiz", .12f); } if (old > 0) { set("mouth-upperlip-volume", -.25f * old); set("mouth-lowerlip-volume", -.20f * old); set("mouth-laugh-lines", .20f * old); set("ear-scale", .20f * old); set("eye-bag", .15f * old); }
	}
	{ static const uint32_t e[] = { 0x5f86a0, 0x6d8f9c, 0x7a8f6a, 0x8a7a4a, 0x6a4a2a, 0x4a3018, 0x3a2412 }; const float p = d.f(); k.eye = R == 3 || race ? e[4 + int(d.f() * 2.99f)] : R == 1 ? e[int(p * 3.4f)] : R == 4 ? e[2 + int(p * 4.99f)] : e[int(p * 5.99f)]; }
	k.freckle = race == 0 && R != 3 && d.chance(fem || child ? .35f : .2f) ? d.r(.25f, .9f) : 0; k.brow = fem ? 4 + int(d.f() * 3.99f) : int(d.f() * 3.99f);
	// ---------- волосы
	{ static const uint32_t blond[] = { 0xb8935a, 0xa07c48, 0xc8a870, 0x8a683c }, brown[] = { 0x5a3e26, 0x45301e, 0x6a4a2c, 0x382618 }, dark[] = { 0x1e1814, 0x241a14, 0x16120f, 0x2c2018 }, red[] = { 0x8a4422, 0x9a5228, 0x74381c }; const float p = d.f(); k.hairc = R == 3 || race ? d.pick(dark) : R == 1 ? (p < .55f ? d.pick(blond) : p < .72f ? d.pick(red) : d.pick(brown)) : R == 4 ? (p < .55f ? d.pick(dark) : p < .92f ? d.pick(brown) : d.pick(red)) : (p < .25f ? d.pick(blond) : p < .80f ? d.pick(brown) : p < .90f ? d.pick(red) : d.pick(dark)); k.grey = clampf((w.age - d.r(38, 54)) / 24.f, 0, 1); }
	{ static const char *m[] = { "short01", "short02", "short04", "short_messy", "hair_05", "long01", "bob02", "hair1", "short02" }, *n[] = { "long01", "scalpviking", "hair1", "bob02", "short_messy" }, *g[] = { "long01", "ponytail01", "braid01", "bob_curled_under_bangs", "Messy_Bun", "unkempt_mhbraidfr", "rev_fr_braidbun1", "bob_blunt" }, *gm[] = { "ponytail01", "braid01", "long01", "short_messy" }, *bm[] = { "short_messy", "short02", "straight_bangs", "short01" }; const char *h = child ? (fem ? gm[int(d.f() * 3.99f)] : bm[int(d.f() * 3.99f)]) : fem ? g[int(d.f() * 7.99f)] : race == 2 ? "afro01" : R == 1 && d.chance(.6f) ? n[int(d.f() * 4.99f)] : m[int(d.f() * 8.99f)]; if (fem && race == 2) h = d.chance(.5f) ? "afro01" : "braid01"; k.hair = f.find_hair(h); }
	if (!fem && !child) { const float p = d.f(), full = R == 1 ? .55f : R == 3 ? .5f : .25f; if (w.age > 20) { if (p < full) { k.beard = f.find_hair("beardviking"); k.stubble = .9f; } else if (p < full + .12f) { k.beard = f.find_hair("moustacheviking"); k.stubble = .3f; } else k.stubble = d.chance(.6f) ? d.r(.25f, .95f) : .08f; } }
	if (w.age > 19) f.stretch(k, clampf((fem ? 1.61f : 1.73f) + d.bell() * .11f + (R == 1 ? .03f : R == 3 ? -.01f : 0) + (strong ? .02f : 0) - (w.age > 62 ? .04f : 0), fem ? 1.47f : 1.58f, fem ? 1.78f : 1.93f));
	// ---------- одежда
	const auto put = [&](const char *n, uint32_t c, int fab, uint32_t trim = 0, int pat = 0, float tw = 0, int dirt = -1) { const int id = f.find(n); if (id < 0) return; Look::Item it; it.id = id; it.main = c; it.trim = trim; it.fabric = uint8_t(fab); it.pattern = uint8_t(pat); it.trimw = uint8_t(clampf(tw / .12f * 255, 0, 255)); it.dirt = uint8_t(dirt >= 0 ? dirt : w.rich == 0 ? 190 : w.rich == 1 ? 110 : w.rich == 2 ? 50 : 12); k.wear.push_back(it); };
	const uint32_t dye = shade(DYE[R][int(d.f() * 9.99f)], d.r(.85f, 1.12f)), dye2 = shade(DYE[R][int(d.f() * 9.99f)], d.r(.7f, 1.f)), lin = d.pick(LINEN), earth = d.pick(EARTH), hide = d.pick(HIDE), c0 = CREST[R][0], c1 = CREST[R][1]; const int wool = d.chance(.4f) ? 9 : 1, poor = w.rich == 0 ? 8 : 0; const bool noble = w.rich >= 3; k.beltc = hide;
	if (w.gown) { put(fem ? "dress3" : "longtunic", lin, 11, lin, 0, 0, 0); if (!fem) put("trousers", shade(lin, .92f), 11, 0, 0, 0, 0); k.beltc = lin; if (k.hair >= 0 && fem) k.hair = f.find_hair(child ? "braid01" : "long01"); return k; }
	if (fem) {
		if (noble) { put("shoes", hide, 2); put("blouse", 0xe4dccb, 11); put(d.chance(.6f) ? "gown" : "dress3", dye, d.chance(.5f) ? 10 : 6, c1, d.chance(.5f) ? 6 : 1, d.r(.03f, .05f)); k.beltc = c1; }
		else if (R == 3) { put("shoes", hide, 2); put("blouse", lin, 11); put("dress3", dye, d.chance(.4f) ? 7 : 0, dye2, d.chance(.6f) ? 1 : 2, d.r(.02f, .04f)); k.beltc = dye2; }
		else if (R == 4 || d.chance(.45f)) { put("shoes", hide, 2); put("blouse", lin, poor ? 8 : 11); put("skirt", dye, wool, dye2, d.chance(.3f) ? 2 : 0, d.chance(.5f) ? .025f : 0); if (!child && w.rich > 0) put("bodice", d.chance(.5f) ? hide : dye2, d.chance(.5f) ? 2 : wool, lin, 0, .006f); }
		else { put("shoes", hide, 2); put("blouse", lin, 0); put(d.chance(.5f) ? "kirtle" : "dress3", dye, wool, dye2, d.chance(.35f) ? 1 : 0, d.chance(.6f) ? d.r(.015f, .035f) : 0); }
		if (has({ "innkeeper", "maid", "cook", "washer", "shop", "spouse", "miller" }) && d.chance(.7f)) put("wapron", d.pick(LINEN), 0);
	} else {
		const bool warm = R == 1 || R == 2; const uint32_t leg = R == 4 && w.rich > 0 ? dye2 : earth; if (R == 3 && !has({ "guard", "sergeant" })) put("salvar", d.pick(LINEN), 0); else if ((R == 4 || noble) && w.rich > 0 && !child) put("hose", leg, wool); else put("trousers", leg, poor ? 8 : wool);
		put(has({ "guard", "sergeant", "knight", "fisher", "miner", "keeper" }) || warm ? "boots" : d.chance(.5f) ? "ankle" : "shoes", hide, 2);
		if (has({ "guard", "sergeant", "knight" })) { put("gambeson", R == 3 ? 0xc0ae88 : 0x9a8c70, 4, 0x5a4a34, 0, .012f); if (!has({ "guard" }) || d.chance(.75f)) put("mail", 0x9a9c9e, 3, 0, 0, 0, 20); put(d.chance(.5f) ? "tabard" : "surcoat", c0, 9, c1, d.chance(.5f) ? 4 : 0, .02f, 40); }
		else if (has({ "king", "prince" }) || noble) { put(d.chance(.5f) ? "longtunic" : "robe", dye, d.chance(.5f) ? 10 : 6, c1, d.chance(.5f) ? 6 : 1, d.r(.035f, .055f)); if (has({ "king" }) || d.chance(.4f)) put("cloak", c0, 6, 0xd8d0c0, 0, .05f); }
		else if (has({ "priest", "librarian", "teacher" })) { put("robe", has({ "priest" }) ? 0x4a3c34 : dye2, 1, lin, 0, .012f); }
		else if (R == 3) { put("shirt", lin, 0); put(d.chance(.55f) ? "kaftan" : "robe", d.chance(.5f) ? d.pick(LINEN) : dye, d.chance(.3f) ? 7 : 0, dye2, d.chance(.4f) ? 1 : d.chance(.3f) ? 2 : 0, d.r(.015f, .035f)); k.beltc = dye2; }
		else if (has({ "smith", "miner" })) { put("shirt", lin, poor ? 8 : 0); put("bib", d.pick(HIDE), 2, 0x2a1e16, 0, .006f, 160); }
		else if (R == 4 && w.rich > 0) { put("shirt", lin, 11); if (d.chance(.5f)) put("cote", dye, d.chance(.4f) ? 6 : wool, dye2, d.chance(.3f) ? 2 : 0, d.chance(.6f) ? .018f : 0); else put("vest", dye, d.chance(.5f) ? 2 : 6, hide, 0, .01f); }
		else { const float p = d.f(); if (p < .22f) { put("shirt", lin, poor); if (d.chance(.6f)) put("vest", d.chance(.5f) ? hide : dye2, d.chance(.5f) ? 2 : wool, 0x2a2018, 0, .008f); } else put(p < .62f ? "tunic" : p < .82f ? "longtunic" : "cote", dye, poor ? 8 : wool, dye2, d.chance(.4f) && w.rich > 0 ? 1 : 0, d.chance(.65f) ? d.r(.012f, .035f) : 0); if (has({ "cook", "innkeeper", "miller", "shop" }) && d.chance(.8f)) put("apron", lin, 0); }
		if (warm && !child && !has({ "smith" }) && d.chance(.28f)) put("cloak", d.chance(.5f) ? earth : dye2, 1, R == 1 ? 0x6a5a48 : dye, 0, R == 1 ? .05f : .015f);
	}
	// ---------- голова
	{
		const float p = d.f(); const uint32_t steel = 0xaeb2b6, gold = 0xd8ac4a; if (has({ "king", "queen" })) put("crown", gold, 7, gold, 7, 0, 0); else if (has({ "prince", "princess" })) put("circlet", gold, 7, gold, 7, 0, 0);
		else if (has({ "guard", "sergeant", "knight" })) { const bool coif = d.chance(.7f); if (R == 3) put(coif ? "turban" : "nasal", coif ? c0 : steel, coif ? 0 : 7, 0, coif ? 0 : 7, 0, 10); else { if (coif) put("coifmail", 0x9a9c9e, 3, 0, 0, 0, 10); if (!has({ "knight" }) || d.chance(.3f)) put(R == 1 || (R == 2 && d.chance(.5f)) || d.chance(.3f) ? "nasal" : "kettle", steel, 7, steel, 7, 0, 10); } }
		else if (fem && !child) { if (w.rich < 3 && p < (R == 3 ? .7f : w.age > 45 ? .8f : w.age > 26 ? .5f : .2f)) put(d.chance(w.age > 45 || R == 3 ? .55f : .25f) ? "wimple" : "kerchief", d.chance(.6f) ? lin : dye2, 0, dye, d.chance(.25f) ? 1 : 0, d.chance(.4f) ? .014f : 0); else if (w.rich >= 3 && p < .5f) put("circlet", gold, 7, gold, 7, 0, 0); }
		else if (!fem && R == 3) { if (p < (child ? .25f : .68f)) put("turban", d.chance(.5f) ? d.pick(LINEN) : dye2, 0, 0, 0, 0, 30); else if (p < .82f) put("roundcap", dye, 1, dye2, d.chance(.5f) ? 1 : 0, .018f); }
		else if (!fem) {
			if (has({ "farmer", "gardener", "fisher", "vendor" }) && p < .5f) put("straw", 0xb8975a, 8, 0x5a4028, 0, 0, 60); else if (has({ "smith", "miner", "miller", "cook", "innkeeper", "washer" }) && p < .6f) put(d.chance(.5f) ? "coif" : "roundcap", has({ "smith", "miner" }) ? hide : lin, has({ "smith", "miner" }) ? 2 : 0, 0, 0, 0, 60);
			else if (has({ "priest", "librarian", "teacher" }) && p < .8f) put("roundcap", 0x2c2824, 1, 0, 0, 0, 10); else if (R == 1 && p < .30f) put("furhat", d.pick(EARTH), 5, 0, 0, 0, 30); else if ((R == 1 && p < .5f) || (R == 2 && p < .42f) || (R == 0 && p < .16f)) put("hood", d.chance(.5f) ? earth : dye2, wool, dye, 0, d.chance(.5f) ? .02f : 0);
			else if (p < (R == 4 ? .55f : .38f)) put(d.chance(.55f) ? "felt" : "roundcap", d.chance(.5f) ? dye2 : earth, 1, dye, 0, d.chance(.4f) ? .012f : 0, 40); else if (p < .50f && R != 4) put("coif", lin, 0, 0, 0, 0, 60);
		}
		if (!k.wear.empty()) { const std::string &h = f.wear[k.wear.back().id].name; if ((h == "hood" || h == "coifmail" || h == "wimple") && !fem) k.hair = d.chance(.5f) ? f.find_hair("short02") : f.find_hair("short04"); if (fem && (h == "wimple" || h == "kerchief")) k.hair = f.find_hair("Messy_Bun"); if (h == "coifmail" && k.beard >= 0 && d.chance(.5f)) k.beard = -1; }
	}
	return k;
}

} // namespace five
