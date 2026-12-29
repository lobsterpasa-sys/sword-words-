#include "nav.h"

namespace five {

// ---------- маршрут ----------
void Route::add(float x, float y, float z, float w) { if (!p.empty()) len += span(std::hypot(x - p.back().x, z - p.back().z), y - p.back().y); p.push_back({ x, y, z, w }); l.push_back(len); }
Route::At Route::at(float s) const {
	if (p.size() < 2) return p.empty() ? At() : p[0]; s = clampf(s, 0, len); size_t i = std::upper_bound(l.begin(), l.end(), s) - l.begin(); i = std::max<size_t>(1, std::min(i, p.size() - 1)); const float d = l[i] - l[i - 1], t = d > 1e-6f ? (s - l[i - 1]) / d : 0; const At &a = p[i - 1], &b = p[i];
	return { lerpf(a.x, b.x, t), lerpf(a.y, b.y, t), lerpf(a.z, b.z, t), lerpf(a.w, b.w, t) };
}
int Route::climb(float s, size_t *seg) const { if (p.size() < 2) return 0; s = clampf(s, 0, len); size_t i = std::upper_bound(l.begin(), l.end(), s) - l.begin(); i = std::max<size_t>(1, std::min(i, p.size() - 1)); const At &a = p[i - 1], &b = p[i]; if (!steep(std::hypot(b.x - a.x, b.z - a.z), b.y - a.y)) return 0; if (seg) *seg = i; return b.y > a.y ? 1 : -1; }
float Route::off(float q, float side, float *A, float *B) const {
	const float w = at(q).w, e = std::min(1.f, std::min(q, len - q) / 2.6f); float o = side * std::max(0.f, w - .55f) * e;
	if (lo.size() > 1 && ds > 1e-5f && q == q) { const float t = clampf(q / ds, 0, float(lo.size()) - 1.001f); const int i = int(t); const float f = t - i, a = lerpf(lo[i], lo[i + 1], f), b = lerpf(hi[i], hi[i + 1], f); if (A) *A = a; if (B) *B = b; o = clampf(o, a, b); }
	return o * clampf(std::min(q, len - q) / .7f, 0, 1);
}
Route::Step Route::walk(float s, float side, int way) const {
	side *= way; const float q = clampf(way < 0 ? len - s : s, 0, len); if (size_t i = 0; const int up = climb(q, &i)) { // по лестнице — лицом к перекладинам и вверх, и вниз
		const At &l0 = up > 0 ? p[i - 1] : p[i], &l1 = up > 0 ? p[i] : p[i - 1], c = at(q); Step r; r.x = c.x; r.y = c.y; r.z = c.z; float dx = l1.x - l0.x, dz = l1.z - l0.z; if (std::hypot(dx, dz) < .06f) { const size_t k = up > 0 ? i - 1 : i; const size_t j = up > 0 ? (k ? k - 1 : k) : std::min(k + 1, p.size() - 1); dx = l0.x - p[j].x; dz = l0.z - p[j].z; } r.yaw = std::atan2(dx, dz); r.left = r.right = 0; r.climb = up * way; return r;
	}
	const At a = at(q - 1.1f), b = at(q + 1.1f); float dx = b.x - a.x, dz = b.z - a.z; const float L = std::hypot(dx, dz); if (L > 1e-5f) { dx /= L; dz /= L; } else { dx = 0; dz = 1; }
	const float k = (off(q + .45f, side) - off(q - .45f, side)) / .9f; float A = -9, B = 9; const float o = off(q, side, &A, &B); const At c = at(q); Step r; r.x = c.x - dz * o; r.y = c.y; r.z = c.z + dx * o; r.yaw = std::atan2((dx - dz * k) * way, (dz + dx * k) * way);
	if (!lo.empty()) { const float u = std::max(0.f, o - A), v = std::max(0.f, B - o); r.left = way < 0 ? v : u; r.right = way < 0 ? u : v; } return r;
}

// ---------- сеть ----------
bool Nav::read(In &in) {
	if (!in.left(8) || in.u32() != 0x3156414e) return false; const uint32_t n = in.u32(); X.resize(n); Y.resize(n); Z.resize(n); W.resize(n); leaf.resize(n); for (uint32_t i = 0; i < n; i++) { X[i] = in.f32(); Y[i] = in.f32(); Z[i] = in.f32(); W[i] = in.f32(); } for (uint32_t i = 0; i < n; i++) leaf[i] = in.u8();
	const uint32_t m = in.u32(); std::vector<std::array<int, 2>> e(m); std::vector<float> d(m); from.assign(n + 1, 0); for (uint32_t i = 0; i < m; i++) { e[i][0] = int(in.u32()); e[i][1] = int(in.u32()); d[i] = in.f32(); from[e[i][0] + 1]++; from[e[i][1] + 1]++; } for (uint32_t i = 0; i < n; i++) from[i + 1] += from[i];
	std::vector<int> k(from.begin(), from.end() - 1); to.resize(m * 2); cost.resize(m * 2); for (uint32_t i = 0; i < m; i++) for (int s = 0; s < 2; s++) { const int a = e[i][s], b = e[i][1 - s]; to[k[a]] = b; cost[k[a]++] = d[i]; }
	comp.assign(n, -1); int c = 0, best = 0; std::vector<int> q; for (uint32_t i = 0; i < n; i++) { if (comp[i] >= 0) continue; q.assign(1, int(i)); comp[i] = c; for (size_t h = 0; h < q.size(); h++) for (int j = from[q[h]]; j < from[q[h] + 1]; j++) if (comp[to[j]] < 0) { comp[to[j]] = c; q.push_back(to[j]); } if (int(q.size()) > best) { best = int(q.size()); main = c; } c++; } return true;
}
float Nav::path(int a, int b, std::vector<int> &out) const {
	out.clear(); const int n = int(X.size()); if (a < 0 || b < 0 || a >= n || b >= n) return -1; if (a == b) { out.push_back(a); return 0; }
	struct Mem { std::vector<float> g; std::vector<int> f; std::vector<uint32_t> s; uint32_t st = 0; std::vector<std::pair<float, int>> heap; }; static thread_local Mem M; if (int(M.g.size()) < n) { M.g.assign(n, 0); M.f.assign(n, -1); M.s.assign(n, 0); M.st = 0; } const uint32_t st = ++M.st; auto &H = M.heap; H.clear();
	const auto h = [&](int k) { return std::hypot(X[k] - X[b], Z[k] - Z[b]); }; const auto more = [](const std::pair<float, int> &p, const std::pair<float, int> &q) { return p.first > q.first; }; M.g[a] = 0; M.f[a] = -1; M.s[a] = st; H.push_back({ h(a), a }); bool ok = false;
	while (!H.empty()) { std::pop_heap(H.begin(), H.end(), more); const auto [f, k] = H.back(); H.pop_back(); if (k == b) { ok = true; break; } if (f > M.g[k] + h(k) + 1e-3f) continue; for (int i = from[k]; i < from[k + 1]; i++) { const int m = to[i]; if (leaf[m] && m != b) continue; const float g = M.g[k] + cost[i]; if (M.s[m] != st || g < M.g[m] - 1e-4f) { M.s[m] = st; M.g[m] = g; M.f[m] = k; H.push_back({ g + h(m), m }); std::push_heap(H.begin(), H.end(), more); } } }
	if (!ok) return -1; float L = 0; for (int k = b; k >= 0; k = M.f[k]) { if (!out.empty()) L += Route::span(std::hypot(X[k] - X[out.back()], Z[k] - Z[out.back()]), Y[k] - Y[out.back()]); out.push_back(k); } std::reverse(out.begin(), out.end()); return L;
}

// ---------- преграды ----------
bool Paths::open(float x, float y, float z, float r) const {
	if (!t->d->pools.empty()) { auto it = t->d->pools.find(TownData::pool_key(x, z)); if (it != t->d->pools.end() && it->second > y - .2f) return false; } bool ok = true;
	t->col.near(x, z, r, [&](Solid &c) { if (!ok || c.off || c.t == 1 || (c.fl & 10) || c.y1 < y + .5f || c.y0 > y + 1.6f) return; if ((c.t == 2 ? std::hypot(c.q.x - x, c.q.z - z) - c.q.hx : c.q.dist(x, z)) < r) ok = false; }); return ok;
}
bool Paths::clear(const Route::At &a, const Route::At &b, float r, float cut0, float cut1) const {
	const float L = std::hypot(b.x - a.x, b.z - a.z); const int n = std::max(1, int(std::ceil(L / .32f))); for (int i = 0; i <= n; i++) { const float k = float(i) / n; if (k * L < cut0 || (1 - k) * L < cut1) continue; if (!open(lerpf(a.x, b.x, k), lerpf(a.y, b.y, k), lerpf(a.z, b.z, k), r)) return false; } return true;
}
std::shared_ptr<Route> Paths::route(const Nav &n, int a, int b, const Route::At *start, const Route::At *end) const {
	std::vector<int> q; if (n.path(a, b, q) < 0) return nullptr; const auto node = [&](int i) { return Route::At{ n.X[i], n.Y[i], n.Z[i], n.W[i] }; };
	std::vector<int> o{ q[0] }; size_t i = 0; while (i + 1 < q.size()) { size_t j = i + 1; if (n.W[q[i]] == 0 || n.W[q[i + 1]] == 0) for (size_t k = std::min(q.size() - 1, i + 14); k > i + 1; k--) { bool ok = true; for (size_t m = i + 1; m < k; m++) if (n.W[q[m]] > 0) { ok = false; break; } for (size_t m = i; ok && m < k; m++) if (std::fabs(n.Y[q[m]] - n.Y[q[m + 1]]) > 1.1f) ok = false; /* лестницу не срезают */ if (ok && clear(node(q[i]), node(q[k]), .36f)) { j = k; break; } } o.push_back(q[j]); i = j; } // на площадях срезаем углы сетки
	auto r = std::make_shared<Route>(); if (start) r->add(start->x, start->y, start->z); for (int k : o) r->add(n.X[k], n.Y[k], n.Z[k], n.W[k]); if (end) r->add(end->x, end->y, end->z); corridor(*r); return r;
}
/** Какие отрезки поперечника закрыты предметами. */
void Paths::slab(const std::vector<const Solid *> &C, float x, float y, float z, float dx, float dz, float pad, float need, std::vector<Vector2> &B) {
	const float rx = -dz, rz = dx; for (const Solid *c : C) {
		if (c->off || c->y1 < y + .34f || c->y0 > y + 1.62f) continue; float u0, u1; const RectR &q = c->q;
		if (c->t == 2) { const float vx = q.x - x, vz = q.z - z, al = vx * dx + vz * dz, r = q.hx + pad; if (std::fabs(al) >= r) continue; const float h = std::sqrt(r * r - al * al), t = vx * rx + vz * rz; u0 = t - h; u1 = t + h; }
		else { const float px = q.lx(x, z), pz = q.lz(x, z), ex = rx * q.c - rz * q.s, ez = rx * q.s + rz * q.c, hx = q.hx + pad, hz = q.hz + pad; u0 = -1e9f; u1 = 1e9f; if (std::fabs(ex) < 1e-5f) { if (std::fabs(px) >= hx) continue; } else { const float m = (-hx - px) / ex, k = (hx - px) / ex; u0 = std::max(u0, std::min(m, k)); u1 = std::min(u1, std::max(m, k)); } if (std::fabs(ez) < 1e-5f) { if (std::fabs(pz) >= hz) continue; } else { const float m = (-hz - pz) / ez, k = (hz - pz) / ez; u0 = std::max(u0, std::min(m, k)); u1 = std::min(u1, std::max(m, k)); } }
		if (u1 > u0 && u1 > -need && u0 < need) B.push_back(Vector2(u0, u1));
	}
}
/** Стволы деревьев вдоль дороги: в сельской местности тропы идут через лес. */
std::shared_ptr<std::vector<Solid>> Paths::wood(const Route &R) const {
	auto o = std::make_shared<std::vector<Solid>>(); if (!body || !body->flora || t->id >= 10000) return o; std::vector<Vector4> a; for (float s = 0; s < R.len + 6; s += 6) { const Route::At p = R.at(s); body->flora->trunks(t->x + p.x, t->z + p.z, 6.2f, a); } o->reserve(a.size()); for (const Vector4 &v : a) { Solid c; c.t = 2; c.q.x = float(v.x - t->x); c.q.z = float(v.y - t->z); c.q.hx = c.q.hz = std::max(.08f, float(v.z)); c.y1 = float(v.w); c.y0 = c.y1 - 40; bool twin = false; for (const Solid &q : *o) if (std::fabs(q.q.x - c.q.x) < .05f && std::fabs(q.q.z - c.q.z) < .05f) { twin = true; break; } if (!twin) o->push_back(c); } return o;
}
void Paths::corridor(Route &R) const {
	if (R.len < .05f || R.p.size() < 2) return; // уже на месте: идти некуда
	const auto trees = wood(R);
	const int n = std::max(3, int(std::ceil(R.len / .55f)) + 1); const float ds = R.ds = R.len / (n - 1), pad = .31f; std::vector<std::vector<Vector2>> F(n); std::vector<float> W(n, 0.f); std::vector<const Solid *> C; std::vector<Vector2> B; float qx = 1e9f, qz = 0, qr = 0;
	for (int i = 0; i < n; i++) {
		const float s = i * ds; if (std::min(s, R.len - s) < .6f) { F[i].push_back(Vector2(-9, 9)); continue; } if (R.climb(s) || R.climb(s - .8f) || R.climb(s + .8f)) { F[i].push_back(Vector2(0, 0)); continue; } const Route::At p = R.at(s); const float w = std::max(0.f, p.w - .45f), need = w + 2.6f, d0 = R.dir(s);
		if (std::hypot(p.x - qx, p.z - qz) + need > qr) { qx = p.x; qz = p.z; qr = need + 2.4f; C.clear(); t->col.near(qx, qz, qr, [&](Solid &c) { if (c.t != 1 && !(c.fl & 10)) C.push_back(&c); }); for (const Solid &c : *trees) if (std::hypot(c.q.x - qx, c.q.z - qz) < qr + c.q.hx) C.push_back(&c); } B.clear();
		const float turn = i > 1 && i < n - 2 ? std::fabs(Math::angle_difference(R.dir(s - ds * .5f), R.dir(s + ds * .5f))) : 0; const int m = turn * (w + .4f) > .3f ? std::min(9, 1 + 2 * int(std::ceil(turn * (w + .4f) / .7f))) : 1; // на повороте отступ «заметает» дугу
		for (int e = 0; e < m; e++) { float x = p.x, z = p.z, a = d0; if (m > 1) { const float q = s + ds * ((e + .5f) / m - .5f); a = R.dir(q); const Route::At o = R.at(q); x = o.x; z = o.z; } slab(C, x, p.y, z, std::sin(a), std::cos(a), pad, need, B); }
		W[i] = w; if (B.empty()) { F[i].push_back(Vector2(-need, need)); continue; } std::sort(B.begin(), B.end(), [](const Vector2 &a, const Vector2 &b) { return a.x < b.x; }); float q = -need; for (const Vector2 &b : B) { if (b.x > q) F[i].push_back(Vector2(q, std::min(float(b.x), need))); q = std::max(q, float(b.y)); if (q >= need) break; } if (q < need) F[i].push_back(Vector2(q, need)); if (F[i].empty()) F[i].push_back(Vector2(0, 0));
		float rock = 1e9f; for (const Cave &c : t->d->caves) { const int o = c.at(p.x, p.z); if (o < 0 || !c.empty(o) || p.y > c.ceil(o)) continue; float gx, gz; rock = std::min(rock, std::max(0.f, c.wall(p.x, p.z, gx, gz) - .34f)); } if (rock < 1e8f) { for (Vector2 &g : F[i]) g = Vector2(clampf(float(g.x), -rock, rock), clampf(float(g.y), -rock, rock)); } // в пещере коридор — от стены до стены
	}
	// непрерывная цепочка просветов: ближе к линии и без прыжков с одной стороны предмета на другую
	std::vector<std::vector<float>> best(n); std::vector<std::vector<int>> from(n); for (int i = 0; i < n; i++) for (const Vector2 &g : F[i]) { const float a = g.x, b = g.y, u = a > 0 ? a : b < 0 ? -b : 0, own = u * (a > 0 ? 1 : 1.15f) + std::max(0.f, u - W[i]) * 1.5f + (b - a < .05f ? .3f : 0); float m = i ? 1e9f : 0; int w = 0; if (i) for (size_t j = 0; j < F[i - 1].size(); j++) { const Vector2 &e = F[i - 1][j]; const float gap = std::max(a, float(e.x)) - std::min(b, float(e.y)), v = best[i - 1][j] + (gap > 0 ? 6 + gap * 5 : 0); if (v < m) { m = v; w = int(j); } } best[i].push_back(m + own); from[i].push_back(w); }
	auto &lo = R.lo, &hi = R.hi; lo.resize(n); hi.resize(n); int k = int(std::min_element(best[n - 1].begin(), best[n - 1].end()) - best[n - 1].begin()); for (int i = n - 1; i >= 0; i--) { lo[i] = F[i][k].x; hi[i] = F[i][k].y; k = from[i][k]; }
	const float K = .75f * ds; for (int i = 1; i < n; i++) { hi[i] = std::min(hi[i], hi[i - 1] + K); lo[i] = std::max(lo[i], lo[i - 1] - K); } for (int i = n - 2; i >= 0; i--) { hi[i] = std::min(hi[i], hi[i + 1] + K); lo[i] = std::max(lo[i], lo[i + 1] - K); } for (int i = 0; i < n; i++) if (lo[i] > hi[i]) lo[i] = hi[i] = (lo[i] + hi[i]) / 2;
}

// ---------- пол дома ----------
static const int DX[8] = { 1, -1, 0, 0, 1, 1, -1, -1 }, DZ[8] = { 0, 0, 1, -1, 1, -1, 1, -1 };
void Floors::build(const RectR &rect, std::vector<Solid> list, const std::vector<Vector3> &seeds, float low, float high) {
	R = rect; s = R.hx * R.hz > 150 ? .36f : .28f; nx = std::max(1, int(std::ceil(R.hx * 2 / s))); nz = std::max(1, int(std::ceil(R.hz * 2 / s))); Solids col; for (const Solid &q : list) col.add(q);
	const auto open = [&](float x, float y, float z) { bool ok = true; col.near(x, z, .2f, [&](Solid &c) { if (!ok || c.t == 1 || c.y1 < y + .5f || c.y0 > y + 1.6f) return; if ((c.t == 2 ? std::hypot(c.q.x - x, c.q.z - z) - c.q.hx : c.q.dist(x, z)) < .2f) ok = false; }); return ok; };
	const auto floor = [&](float x, float z, float y) { float b = std::fabs(low - y) < .5f ? low : -1e9f; col.near(x, z, .2f, [&](Solid &c) { if ((c.t == 2 ? std::hypot(c.q.x - x, c.q.z - z) - c.q.hx : c.q.dist(x, z)) > .17f) return; const float t = c.t == 1 ? c.ya + (c.yb - c.ya) * (clampf(c.q.lz(x, z), -c.q.hz, c.q.hz) + c.q.hz) / (2 * c.q.hz) : c.y1; if (t <= y + .5f && t > b) b = t; }); return b; };
	const auto have = [&](int i, int j, float y) { auto it = at.find(j * nx + i); if (it != at.end()) for (int k : it->second) if (std::fabs(c[k].y - y) < .32f) return k; return -1; }; std::unordered_map<int, std::vector<float>> bad; const auto known = [&](int i, int j, float y) { auto it = bad.find(j * nx + i); if (it != bad.end()) for (float q : it->second) if (std::fabs(q - y) < .08f) return true; return false; };
	std::vector<int> Q; const auto add = [&](int i, int j, float y) { Cell q; q.i = int16_t(i); q.j = int16_t(j); q.y = y; for (int &b : q.nb) b = -1; const int k = int(c.size()); c.push_back(q); at[j * nx + i].push_back(k); Q.push_back(k); return k; };
	const auto test = [&](int i, int j, float y) { if (i < 0 || j < 0 || i >= nx || j >= nz) return; if (have(i, j, y) >= 0 || known(i, j, y)) return; Cell q; q.i = int16_t(i); q.j = int16_t(j); const float x = wx(q), z = wz(q), f = floor(x, z, y); if (std::fabs(f - y) >= .5f || f > high || !open(x, f, z)) { bad[j * nx + i].push_back(y); return; } if (have(i, j, f) < 0) add(i, j, f); };
	for (const Vector3 &p : seeds) { const int i = int((R.lx(p.x, p.z) + R.hx) / s), j = int((R.lz(p.x, p.z) + R.hz) / s); if (have(clampf(i, 0, nx - 1), clampf(j, 0, nz - 1), p.y) >= 0) continue; for (int r = 0; r < 6; r++) { const size_t n = c.size(); for (int a = -r; a <= r && c.size() == n; a++) for (int b = -r; b <= r && c.size() == n; b++) if (std::max(std::abs(a), std::abs(b)) == r) test(i + a, j + b, p.y); if (c.size() > n) break; } while (!Q.empty() && c.size() < 24000) { const int k = Q.back(); Q.pop_back(); const int ci = c[k].i, cj = c[k].j; const float y = c[k].y; for (int e = 0; e < 4; e++) test(ci + DX[e], cj + DZ[e], y); } Q.clear(); }
	for (size_t k = 0; k < c.size(); k++) for (int e = 0; e < 8; e++) { if (e > 3 && (c[k].nb[DX[e] > 0 ? 0 : 1] < 0 || c[k].nb[DZ[e] > 0 ? 2 : 3] < 0)) continue; const int i = c[k].i + DX[e], j = c[k].j + DZ[e]; if (i < 0 || j < 0 || i >= nx || j >= nz) continue; auto it = at.find(j * nx + i); if (it == at.end()) continue; float bd = .5f; for (int m : it->second) if (std::fabs(c[m].y - c[k].y) < bd) { bd = std::fabs(c[m].y - c[k].y); c[k].nb[e] = m; } }
	ready = true;
}
int Floors::find(float x, float z, float y, int lim) const {
	const int i = int(std::floor((R.lx(x, z) + R.hx) / s)), j = int(std::floor((R.lz(x, z) + R.hz) / s)); int b = -1; float bd = 1e9f; for (int r = 0; r <= lim; r++) { for (int a = -r; a <= r; a++) for (int e = -r; e <= r; e++) { if (std::max(std::abs(a), std::abs(e)) != r) continue; const int p = i + a, q = j + e; if (p < 0 || q < 0 || p >= nx || q >= nz) continue; auto it = at.find(q * nx + p); if (it == at.end()) continue; for (int k : it->second) { const float dy = std::fabs(c[k].y - y); if (dy > .9f) continue; const float d = std::hypot(wx(c[k]) - x, wz(c[k]) - z) + dy * 1.5f; if (d < bd) { bd = d; b = k; } } } if (b >= 0 && r > 1) break; } return b;
}
int Floors::step(int k, int i, int j) const { const int di = i - c[k].i, dj = j - c[k].j; if (!di && !dj) return k; for (int e = 0; e < 8; e++) if (DX[e] == di && DZ[e] == dj) return c[k].nb[e]; return -1; }
bool Floors::sight(int a, int b) const { const float x0 = c[a].i + .5f, z0 = c[a].j + .5f, x1 = c[b].i + .5f, z1 = c[b].j + .5f, L = std::hypot(x1 - x0, z1 - z0); const int n = int(std::ceil(L * 3)); int k = a; const float px = L > 0 ? -(z1 - z0) / L * .45f : 0, pz = L > 0 ? (x1 - x0) / L * .45f : 0; for (int e = 1; e <= n; e++) { const float t = float(e) / n, x = lerpf(x0, x1, t), z = lerpf(z0, z1, t); k = step(k, int(std::floor(x)), int(std::floor(z))); if (k < 0) return false; if (e < n) for (int w = -1; w <= 1; w += 2) if (step(k, int(std::floor(x + px * w)), int(std::floor(z + pz * w))) < 0) return false; } return k == b; }
std::shared_ptr<Route> Floors::path(const Vector3 &p, const Vector3 &g) const {
	const int a = find(p.x, p.z, p.y, 7), b = find(g.x, g.z, g.y, 7); if (a < 0 || b < 0) return nullptr; const int n = int(c.size()); static thread_local std::vector<float> D; static thread_local std::vector<int> F; D.assign(n, 1e9f); F.assign(n, -1); std::vector<std::pair<float, int>> H; const auto more = [](const std::pair<float, int> &u, const std::pair<float, int> &v) { return u.first > v.first; };
	const auto h = [&](int k) { return std::hypot(float(c[k].i - c[b].i), float(c[k].j - c[b].j)); }; D[a] = 0; H.push_back({ h(a), a }); while (!H.empty()) { std::pop_heap(H.begin(), H.end(), more); const auto [f, k] = H.back(); H.pop_back(); if (k == b) break; if (f > D[k] + h(k) + 1e-3f) continue; for (int e = 0; e < 8; e++) { const int m = c[k].nb[e]; if (m < 0) continue; int walls = 0; for (int q = 0; q < 4; q++) walls += c[m].nb[q] < 0; const float d = D[k] + (e > 3 ? 1.414f : 1.f) + walls * .35f; if (d < D[m] - 1e-4f) { D[m] = d; F[m] = k; H.push_back({ d + h(m), m }); std::push_heap(H.begin(), H.end(), more); } } } if (a != b && F[b] < 0) return nullptr;
	std::vector<int> q; for (int k = b; k >= 0; k = F[k]) { q.push_back(k); if (k == a) break; } std::reverse(q.begin(), q.end()); auto r = std::make_shared<Route>(); r->add(p.x, p.y, p.z); size_t i = 0; if (std::hypot(wx(c[a]) - p.x, wz(c[a]) - p.z) > .3f) r->add(wx(c[a]), c[a].y, wz(c[a]));
	while (i + 1 < q.size()) { size_t j = i + 1; for (size_t k = std::min(q.size() - 1, i + 30); k > i + 1; k--) if (sight(q[i], q[k])) { j = k; break; } r->add(wx(c[q[j]]), c[q[j]].y, wz(c[q[j]])); i = j; } r->add(g.x, g.y, g.z); return r;
}

} // namespace five
