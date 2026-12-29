#include "body.h"

namespace five {

static constexpr float GRAV = 21.f, JUMP = 7.1f;
void Body::gather() { act.clear(); for (auto &t : towns->list) if (t->state == 2 && std::hypot(t->x - x, t->z - z) < t->span) act.push_back(t.get()); trunk.clear(); if (flora) flora->trunks(x, z, 2.5f, trunk); }
float Body::support(double X, double Z, float lim, bool *solid) {
	const float earth = land->ground(X, Z); float best = earth; bool on = false; cave = false; caves(X, Z, [&](const Cave &c, int o, float lx, float lz) { float top; const Cave::Where w = c.where(o, earth, lim, top); if (w == Cave::OVER) { best = top; on = on || c.cut(o) || top > earth + .02f; } else if (w == Cave::IN) { const float f = c.floor(lx, lz); const bool open = c.ceil(o) > 1e8f; if (open && !c.cut(o) && std::fabs(f - earth) < .3f) return; best = f; on = cave = true; } }); if (best > lim + .6f) best = -1e9f; // под землёй опоры нет: подвал
	if (cave && best > lim) best = -1e9f;
	constexpr float r = .17f; near(X, Z, r + .02f, [&](Solid &s, float lx, float lz) { if (away(s, lx, lz) > r) return; const float t = top_at(s, lx, lz); if (t <= lim && t > best) { best = t; on = true; over = s.t == 1; } }); if (solid) *solid = on; return best;
}
float Body::ceiling(double X, double Z, float y0) { float m = 1e9f; caves(X, Z, [&](const Cave &c, int o, float, float) { if (c.empty(o) && c.ceil(o) > y0 - .05f) m = std::min(m, c.ceil(o)); }); near(X, Z, .3f, [&](Solid &s, float lx, float lz) { if (s.t == 1) return; if (s.y0 < y0 - .05f || s.y0 >= m) return; if (away(s, lx, lz) < .2f) m = s.y0; }); return m; }
float Body::level(double X, double Z, float bed) { float w = bed < -.3f ? 0.f : -1e9f; for (Town *t : act) if (t->state == 2 && t->d && !t->d->pools.empty()) { auto it = t->d->pools.find(TownData::pool_key(float(X - t->x), float(Z - t->z))); if (it != t->d->pools.end()) w = std::max(w, it->second); } return w; }

bool Body::in_rock(double X, double Z, float lim) { bool bad = false; caves(X, Z, [&](const Cave &c, int o, float lx, float lz) { float top; if (c.where(o, land->ground(X, Z), lim, top) != Cave::WALL) return; bad = true; }); return bad; }
bool Body::push() {
	const float lo = y + (ground ? BODY_STEP : .16f), hi = y + h; bool hit = false; float roof = 1e9f; // деревья на холме не мешают в пещере под ним
	for (int it = 0; it < 3; it++) {
		bool moved = false; caves(x, z, [&](const Cave &c, int o, float lx, float lz) { float top; const Cave::Where w = c.where(o, land->ground(x, z), lo, top); if (w == Cave::OVER) return; if (c.empty(o)) roof = std::min(roof, c.ceil(o)); float gx, gz; const float d = c.wall(lx, lz, gx, gz); if (d < BODY_R - .005f) { const float k = std::min(.12f, BODY_R - d); x += gx * k; z += gz * k; moved = true; } }); const auto cyl = [&](double cx, double cz, float cr) { const double dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz; const float m = cr + BODY_R; if (d2 >= m * m) return; const double d = std::max(1e-4, std::sqrt(d2)); x = cx + dx / d * m; z = cz + dz / d * m; moved = true; };
		for (Town *t : act) if (t->state == 2 && t->d) t->col.near(float(x - t->x), float(z - t->z), BODY_R + .05f, [&](Solid &c) {
			if (c.off || c.y0 >= hi - .02f) return; if (c.t == 2) { if (c.y1 > lo) cyl(t->x + c.q.x, t->z + c.q.z, c.q.hx); return; } if (c.t == 0 && c.y1 <= lo) return;
			const RectR &q = c.q; const float lx = float(x - t->x), lz = float(z - t->z), u = q.lx(lx, lz), v = q.lz(lx, lz), cu = clampf(u, -q.hx, q.hx), cv = clampf(v, -q.hz, q.hz); if (c.t == 1) { const float tp = c.ya + (c.yb - c.ya) * (cv + q.hz) / (2 * q.hz); if (tp <= lo) return; }
			const float du = u - cu, dv = v - cv, d2 = du * du + dv * dv; if (d2 >= BODY_R * BODY_R) return; float pu, pv;
			if (d2 > 1e-8f) { const float d = std::sqrt(d2), k = (BODY_R - d) / d; pu = du * k; pv = dv * k; } else { const float a = q.hx - std::fabs(u), b = q.hz - std::fabs(v); if (c.t == 1 || a < b) { pu = (u < 0 ? -1 : 1) * (a + BODY_R); pv = 0; } else { pu = 0; pv = (v < 0 ? -1 : 1) * (b + BODY_R); } }
			x += pu * q.c + pv * q.s; z += -pu * q.s + pv * q.c; moved = true;
		});
		for (const Vector4 &f : folk) if (std::fabs(f.w - y) < 1.3f) cyl(f.x, f.y, f.z);
		for (const Vector4 &t : trunk) if (t.w > lo && t.w < roof + .3f) cyl(t.x, t.y, t.z); if (!moved) break; hit = true;
	}
	return hit;
}

Body::Ev Body::step(float dt, float wx, float wz, bool jump) {
	Ev ev; gather(); clock += dt; const bool was = ground; h = crouch ? BODY_CROUCH : BODY_STAND; const float k = swim ? 3.2f : ground ? 11.f : 2.2f, a = 1 - std::exp(-k * dt); vx += (wx - vx) * a; vz += (wz - vz) * a;
	if (jump && ground && !swim && !crouch) { vy = JUMP; ground = false; ev.jumped = true; }
	const float L = std::hypot(vx, vz) * dt; const int n = std::max(1, int(std::ceil(L / .14f))); const double px = x, pz = z; bool on = false; support(x, z, y + BODY_STEP + .02f, &on);
	for (int i = 0; i < n; i++) {
		const double ox = x, oz = z; float mx = vx * dt / n, mz = vz * dt / n;
		if (!on && ground) { const float e = .6f; const double X = x + mx, Z = z + mz; const float gx = (land->ground(X + e, Z) - land->ground(X - e, Z)) / (2 * e), gz = (land->ground(X, Z + e) - land->ground(X, Z - e)) / (2 * e), g = std::hypot(gx, gz); if (g > 1.02f) { const float up = (mx * gx + mz * gz) / g; if (up > 0) { const float q = clampf((g - 1.02f) / .2f, 0, 1); mx -= gx / g * up * q; mz -= gz / g * up * q; } } }
		x += mx; z += mz; push(); if (in_rock(x, z, y + (ground ? BODY_STEP : .16f)) && !in_rock(ox, oz, y + (ground ? BODY_STEP : .16f))) { x = ox; z = oz; }
		if (ground) { const float f = support(x, z, y + BODY_STEP + .02f, &on); if (f > y) { if (ceiling(x, z, y + h * .8f) < f + h - .02f) { x = ox; z = oz; } else y = f; } else if (f > y - .5f) y = f; }
	}
	const float moved = float(std::hypot(x - px, z - pz)); if (dt > 0 && L > 1e-4f) { const float kx = float((x - px) / dt), kz = float((z - pz) / dt); vx = kx * .6f + vx * .4f; vz = kz * .6f + vz * .4f; if (moved < L * .2f) { vx *= .5f; vz *= .5f; } }
	const float floor = support(x, z, y + (ground ? BODY_STEP + .02f : .12f), &on), bed = cave ? floor > -1e8f ? floor : y : land->ground(x, z), sea = level(x, z, bed); const bool wet = sea > -1e8f && std::max(floor, on ? floor : bed) < sea - .12f && y < sea + .2f; deep = wet ? sea - y : 0; water = sea; const float sy = sea - 1.32f;
	if (swim) { if (floor > sy + .12f || !wet) { swim = false; ground = true; y = std::max(y, floor); } else { vy += ((sy + std::sin(clock * 1.6f) * .035f - y) * 14 - vy * 6) * dt; y += vy * dt; if (y < floor) y = floor; ground = false; if (jump) vy = std::max(vy, 1.4f); } }
	else if (ground) { if (wet && floor < sy - .02f && y < sy + .12f) { swim = true; ground = false; ev.splash = 1; } else if (floor < y - .5f) { ground = false; vy = 0; top = y; } else { y = floor; vy = 0; } }
	else {
		if (was || top < -1e8f) top = y; top = std::max(top, y); vy -= GRAV * dt; float ny = y + vy * dt; if (vy > 0) { const float c = ceiling(x, z, y + h * .8f); if (ny + h > c) { ny = c - h; vy = 0; } }
		if (wet && ny < sy) { swim = true; ev.splash = clampf(-vy / 6, .4f, 2.f); vy *= .25f; y = ny; top = -1e9f; } else { const float f = support(x, z, std::max(y, ny) + .02f, &on); if (vy <= 0 && ny <= f) { y = f; ground = true; ev.landed = std::max(.01f, top - f); vy = 0; top = -1e9f; } else y = ny; }
	}
	if (y < bed - 60 || y < -300) { y = bed; ground = true; vy = 0; }
	if (swim) surface = ON_WATER; else if (deep > .1f) surface = ON_SHALLOW; else if (on) surface = cave ? ON_STONE : over ? ON_WOOD : towns->inside ? ON_WOOD : ON_STONE; else { float p[4] = {}, c[8] = {}; if (paint) paint->sample(x, z, p); land->cover(x, z, c); surface = c[5] > .5f ? ON_SNOW : p[0] > .45f || p[2] > .45f ? ON_STONE : p[1] > .4f || p[3] > .3f ? ON_DIRT : c[7] > .5f || c[4] > .5f ? ON_SAND : ON_GRASS; }
	speed = moved / std::max(dt, 1e-4f); return ev;
}
bool Body::clear(double x0, float y0, double z0, double x1, float y1, double z1, const Solid *skip) {
	const double L = std::hypot(x1 - x0, z1 - z0); const int n = std::max(1, int(std::ceil(L / .25))); for (int i = 1; i < n; i++) { const double t = double(i) / n, X = x0 + (x1 - x0) * t, Z = z0 + (z1 - z0) * t; const float Y = float(y0 + (y1 - y0) * t); bool bad = false; near(X, Z, .02f, [&](Solid &c, float lx, float lz) { if (bad || &c == skip || c.t == 1 || Y < c.y0 || Y > c.y1) return; if (away(c, lx, lz) <= 0) bad = true; }); caves(X, Z, [&](const Cave &c, int o, float, float) { const float g = land->ground(X, Z), top = c.cut(o) ? c.roof(o) : std::max(g, c.roof(o)); if (c.empty(o) ? Y > c.ceil(o) + .1f && Y < top - .1f : Y < top - .1f && c.dist[o] < -12) bad = true; }); if (bad) return false; } return true;
}

} // namespace five
