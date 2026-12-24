import { el, btn, shield, REALMS as ARMS } from './dom.js';
import { clamp, sat, smooth, lerp, TAU } from '../core/math.js';
import { hash01 } from '../core/rng.js';
import { REALMS, WORLD_R } from '../world/geo.js';
import { CAPITALS } from '../world/realms/index.js';

// Карта, нарисованная пером по пергаменту: город целиком из плана улиц и домов, материк — из той же географии, по которой построен мир.
// Все координаты — местные (0,0 — середина столицы, где сейчас герой), поэтому обе карты живут в одной системе.

const INK = '#4a3018', INK2 = '#7c5b35', SEA = [150, 172, 168], SEA2 = [120, 148, 150], PAPER = [233, 217, 180];
const TINT = [[214, 190, 140], [196, 198, 190], [170, 184, 128], [232, 204, 132], [216, 196, 128]]; // Эстерхолд, Вальдмар, Тирнвальд, Сахрим, Лорентия
const ROOF = { thatch: '#c9ad6c', slate: '#8f99a0', shingle: '#a98a62', grass: '#a5b077', flat: '#e6d2a4' };
const ARM = { esterhold: 2, valdmar: 0, tirnwald: 4, sahrim: 3, lorentia: 1 };
const ABOUT = {
  esterhold: 'Край рыцарей и турниров. Здесь начинается ваш путь.',
  valdmar: 'Северные горы, рудники и кузницы. Здесь ценят крепкую сталь и короткие речи.', tirnwald: 'Великие леса охотников и травников. Говорят, деревья здесь помнят имена.',
  sahrim: 'Пустыня пряностей и учёных. Днём печёт солнце, ночью читают звёзды.', lorentia: 'Приморские холмы, порты и купцы. Всё имеет цену, даже молчание.' };

/** Силуэты столиц: замок, чертог с молотом, дерево, купол, маяк. */
function tower(c, a, b, r, k) {
  const P = (L) => { c.beginPath(); L.forEach(([u, w], i) => (i ? c.lineTo(a + u * r, b + w * r) : c.moveTo(a + u * r, b + w * r))); c.closePath(); c.fill(); c.stroke(); };
  if (k === 1) { P([[-1, 0.6], [-1, 0.05], [0, -1.05], [1, 0.05], [1, 0.6]]); c.beginPath(); c.moveTo(a - r * 0.2, b - r * 1.3); c.lineTo(a, b - r * 1.02); c.lineTo(a + r * 0.2, b - r * 1.3); c.stroke(); c.fillStyle = '#f3e4c0'; P([[-0.2, 0.6], [-0.2, 0.1], [0.2, 0.1], [0.2, 0.6]]); } else if (k === 2) { P([[-0.17, 0.6], [-0.1, -0.1], [0.1, -0.1], [0.17, 0.6]]); for (const [u, w, q] of [[-0.5, -0.12, 0.44], [0.5, -0.12, 0.44], [0, -0.62, 0.56]]) { c.beginPath(); c.arc(a + u * r, b + w * r, q * r, 0, TAU); c.fill(); c.stroke(); } } else if (k === 3) { P([[-0.8, 0.6], [-0.8, 0], [0.8, 0], [0.8, 0.6]]); c.beginPath(); c.moveTo(a - r * 0.55, b); c.bezierCurveTo(a - r * 0.85, b - r * 0.7, a - r * 0.1, b - r * 0.8, a, b - r * 1.25); c.bezierCurveTo(a + r * 0.1, b - r * 0.8, a + r * 0.85, b - r * 0.7, a + r * 0.55, b); c.closePath(); c.fill(); c.stroke(); for (const e of [-1, 1]) P([[e * 1.05 - 0.1, 0.6], [e * 1.05 - 0.1, -0.7], [e * 1.05, -1], [e * 1.05 + 0.1, -0.7], [e * 1.05 + 0.1, 0.6]]); } else if (k === 4) { P([[-0.42, 0.6], [-0.26, -0.7], [0.26, -0.7], [0.42, 0.6]]); P([[-0.34, -0.7], [-0.34, -0.95], [0, -1.3], [0.34, -0.95], [0.34, -0.7]]); c.beginPath(); for (let i = 0; i < 3; i++) c.arc(a + (i - 1) * r * 0.62, b + r * 0.78, r * 0.31, Math.PI, 0); c.stroke(); } else P([[-1, 0.6], [-1, -0.5], [-0.72, -0.5], [-0.72, -0.2], [-0.35, -0.2], [-0.35, -1], [0, -1.35], [0.35, -1], [0.35, -0.2], [0.72, -0.2], [0.72, -0.5], [1, -0.5], [1, 0.6]]);
}

export class MapView {
  constructor(game) { this.g = game; this.on = false; this.tab = 'city'; this.views = {}; this.ptr = new Map(); this.c = el('canvas'); this.x = this.c.getContext('2d'); this.bind(); this.reset(); }
  /** Новый мир — новые заготовки. keep — мир прежний, сменилась только столица: материк уже нарисован. */
  reset(keep) { this.ras = keep && this.ras.land ? { land: this.ras.land } : {}; if (!keep) { this.gly = null; this.names = null; } this.views = {}; this.sel = null; this.wood = []; this.crag = []; this.woodJ = -36; }

  open(tab) {
    const g = this.g, ui = g.ui; if (typeof tab === 'string') this.tab = tab; this.sel = null; const seg = (id, t) => el('button', { type: 'button', 'aria-pressed': String(this.tab === id), onclick: () => { this.tab = id; g.audio.ui('click'); this.sel = null; this.showCard(); for (const b of bar.children) b.setAttribute('aria-pressed', String(b === (id === 'city' ? bar.firstChild : bar.lastChild))); this.redraw(); } }, t), bar = el('div.seg', seg('city', g.realm.city), seg('land', 'Материк'));
    this.card = el('div.card', { hidden: true }); const n = el('div.screen.mapw', this.c, el('div.mapbar', bar, btn('', () => ui.back(), { icon: 'close', cls: 'round', tip: 'Закрыть карту' })), el('div.zoom', btn('+', () => this.zoom(1.5), { cls: 'round', tip: 'Приблизить' }), btn('−', () => this.zoom(1 / 1.5), { cls: 'round', tip: 'Отдалить' }), btn('', () => this.home(), { icon: 'eye', cls: 'round', tip: 'Где я' })), this.card);
    ui.show('map', n); this.on = true; this.size(); if (!this.views[this.tab]) this.home(); this.redraw(); const loop = () => { if (!this.on) return; if (this.work(9)) this.dirty = true; if (this.dirty) { this.dirty = false; this.draw(); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  size() { if (!this.on) return; const d = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight; this.W = w; this.H = h; this.d = d; this.c.width = Math.round(w * d); this.c.height = Math.round(h * d); this.redraw(); }
  redraw() { this.dirty = true; }
  get v() { return this.views[this.tab] || this.home(); }
  /** Вернуться к герою. */
  home() { const p = this.g.player, m = Math.min(this.W || innerWidth, this.H || innerHeight), city = this.tab === 'city', far = Math.hypot(p.x, p.z) > 480; const v = this.views[this.tab] = city ? { x: far ? 0 : p.x * 0.7, z: far ? 0 : p.z * 0.7, s: m / 400 } : { x: p.x * 0.55, z: p.z * 0.55, s: m / 20400 }; this.redraw(); return v; }
  /** Показать место: журнал открывает карту сразу на нём. */
  focus(p) { const v = this.v; v.x = p.x; v.z = p.z; v.s = Math.max(v.s, this.tab === 'city' ? 2.2 : 0.08); this.sel = { place: p, x: p.x, z: p.z }; this.showCard(); this.redraw(); }
  lim() { const m = Math.min(this.W, this.H); return this.tab === 'city' ? [m / 1100, 9] : [m / 21000, 0.42]; }
  zoom(k, sx = this.W / 2, sy = this.H / 2) { const v = this.v, [a, b] = this.lim(), s = clamp(v.s * k, a, b), x = v.x + (sx - this.W / 2) / v.s, z = v.z + (sy - this.H / 2) / v.s; v.s = s; v.x = x - (sx - this.W / 2) / s; v.z = z - (sy - this.H / 2) / s; this.clampV(); this.redraw(); }
  clampV() { const v = this.v, L = this.tab === 'city' ? 560 : WORLD_R * 1.1; v.x = clamp(v.x, -L, L); v.z = clamp(v.z, -L, L); }
  bind() {
    const c = this.c; c.addEventListener('pointerdown', (e) => { try { c.setPointerCapture(e.pointerId); } catch { /* указатель уже отпущен */ } this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.moved = this.ptr.size > 1 ? 99 : 0; });
    c.addEventListener('pointermove', (e) => { const p = this.ptr.get(e.pointerId); if (!p) return; const L = [...this.ptr.values()], v = this.v; if (L.length === 1) { const dx = e.clientX - p.x, dy = e.clientY - p.y; this.moved += Math.hypot(dx, dy); if (this.moved > 6) { v.x -= dx / v.s; v.z -= dy / v.s; this.clampV(); this.redraw(); } p.x = e.clientX; p.y = e.clientY; } else { const o = L.find((q) => q !== p), d0 = Math.hypot(p.x - o.x, p.y - o.y), mx0 = (p.x + o.x) / 2, my0 = (p.y + o.y) / 2; p.x = e.clientX; p.y = e.clientY; const d1 = Math.hypot(p.x - o.x, p.y - o.y), mx = (p.x + o.x) / 2, my = (p.y + o.y) / 2; v.x -= (mx - mx0) / v.s; v.z -= (my - my0) / v.s; if (d0 > 10) this.zoom(d1 / d0, mx, my); this.moved = 99; this.redraw(); } });
    const up = (e) => { if (!this.ptr.delete(e.pointerId)) return; if (e.type === 'pointerup' && this.moved <= 6 && !this.ptr.size) this.tap(e.clientX, e.clientY); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0016), e.clientX, e.clientY); }, { passive: false });
  }
  X(x) { return this.W / 2 + (x - this.v.x) * this.v.s; } Y(z) { return this.H / 2 + (z - this.v.z) * this.v.s; }

  // ---------- выбор точки ----------
  tap(sx, sy) {
    const g = this.g, v = this.v, x = v.x + (sx - this.W / 2) / v.s, z = v.z + (sy - this.H / 2) / v.s; let best = null, bd = 26; for (const p of this.marks()) { const d = Math.hypot(this.X(p.x) - sx, this.Y(p.z) - sy); if (d < bd) { bd = d; best = p; } }
    if (this.tab === 'land' && !best) for (const n of this.names || []) { const d = Math.hypot(this.X(n.x - g.city.ox) - sx, this.Y(n.z - g.city.oz) - sy); if (d < 60) { this.sel = { realm: n.i, x: n.x - g.city.ox, z: n.z - g.city.oz }; this.showCard(); this.redraw(); return; } }
    this.sel = best ? { place: best, x: best.x, z: best.z } : { x, z }; this.showCard(); this.redraw(); g.audio.ui('click', 0.6);
  }
  marks() {
    const F = this.g.found, city = this.tab === 'city'; return [...this.g.places.filter((p) => !p.hide && (city ? p.zone === 'city' || (F[p.id] && Math.hypot(p.x, p.z) < 700) : p.zone === 'land' && F[p.id] && (Math.hypot(p.x, p.z) > 640 || this.v.s > 0.11))), ...(city ? [] : this.capitals())];
  }
  /** Пять столиц на карте материка. */
  capitals() { const g = this.g, G = g.geo; return CAPITALS.flatMap((C, i) => (C ? [{ id: 'cap' + i, cap: i, name: C.city, x: G.sites[i].x - g.city.ox, z: G.sites[i].z - g.city.oz, text: `Столица ${C.landOf}. ${C.about}` }] : [])); }
  showCard() {
    const s = this.sel, c = this.card, g = this.g; c.hidden = !s; if (!s) return; const D = Math.hypot(s.x - g.player.x, s.z - g.player.z), far = D > 950 ? (D / 1000).toFixed(1).replace('.', ',') + ' км отсюда' : Math.round(D) + ' м отсюда', F = s.place ? (s.place.cap !== undefined ? 2 : g.found[s.place.id]) : 0; let t, d;
    if (s.realm !== undefined) { const r = REALMS[s.realm]; t = r.name; d = `${ABOUT[r.id]} ${CAPITALS[s.realm] ? `Столица — ${CAPITALS[s.realm].city}.` : 'Столица ещё строится, пока здесь только дикая земля.'}`; } else if (s.place) { t = F ? s.place.name : 'Неизвестное место'; d = F > 1 ? s.place.text : F ? 'Вы видели это место издали.' : 'Здесь что-то есть. Подойдите ближе, чтобы узнать.'; } else { t = 'Точка на карте'; const G = g.geo, X = s.x + g.city.ox, Z = s.z + g.city.oz; d = G.land(X, Z) < 0 ? 'Открытое море.' : `Королевство ${REALMS[G.realmAt(X, Z)].name}.`; const st = this.tab === 'city' && Math.abs(s.x) < 200 && g.city.plan.streetAt(s.x, s.z, 1); if (st?.name) d = `${st.name}.`; }
    const wp = g.waypoint, same = wp && Math.hypot(wp.x - s.x, wp.z - s.z) < 0.5; c.replaceChildren(el('b', t), el('p', `${d} ${far[0].toUpperCase() + far.slice(1)}.`), btn(same ? 'Убрать отметку' : 'Отметить на компасе', () => { g.waypoint = same ? null : { x: s.x, z: s.z, name: t }; g.audio.ui('good'); this.showCard(); this.redraw(); }, { cls: 'small' + (same ? '' : ' main') }));
  }

  // ---------- заготовки: рельеф считается понемногу каждый кадр ----------
  raster(tab) {
    let R = this.ras[tab]; if (R) return R; const city = tab === 'city', N = city ? 340 : 400, half = city ? 640 : WORLD_R * 1.12, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); R = this.ras[tab] = { c, x, N, half, cx: city ? this.g.city.ox : 0, cz: city ? this.g.city.oz : 0, row: 0, img: x.createImageData(N, 1), h: city ? new Float32Array(N * N) : null, prev: null, prevL: null, sum: Array.from({ length: 5 }, () => [0, 0, 0]) }; return R;
  }
  work(ms) {
    const R = this.raster(this.tab), G = this.g.geo, ox = R.cx, oz = R.cz, t0 = performance.now(), city = this.tab === 'city'; if (R.row >= R.N) { if (!this.gly && !city) { this.glyphs(); return true; } return false; }
    const N = R.N, st = R.half * 2 / N, d = R.img.data, H = new Float32Array(N + 1), cl = {}; while (R.row < N && performance.now() - t0 < ms) {
      const z = -R.half + (R.row + 0.5) * st + oz; for (let i = 0; i <= N; i++) { const x = -R.half + (i + 0.5) * st + ox; H[i] = city ? G.shaped(x, z) : G.natural(x, z); }
      for (let i = 0; i < N; i++) {
        const h = H[i], up = R.prev ? R.prev[i] : h, x = -R.half + (i + 0.5) * st + ox, o = i * 4, n = hash01(i, R.row) - 0.5; let r, g, b; const sl = (H[i + 1] - h) + (h - up), q0 = -sl / st, sh = city ? 1.6 * q0 / (1 + 2.6 * Math.abs(q0)) : clamp(q0 * 1.1, -0.55, 0.55);
        if (h < 0) { const k = city ? sat(-h / 5) : Math.max(sat(-h / 34), smooth(0.88, 0.99, Math.max(Math.abs(i / N * 2 - 1), Math.abs(R.row / N * 2 - 1)))); r = lerp(SEA[0] + 26, SEA2[0], k); g = lerp(SEA[1] + 18, SEA2[1], k); b = lerp(SEA[2] + 8, SEA2[2], k); } else {
          G.climate(x, z, cl); r = g = b = 0; let mi = 0; for (let q = 0; q < 5; q++) { const w = cl.w[q], T = TINT[q]; r += T[0] * w; g += T[1] * w; b += T[2] * w; if (w > cl.w[mi]) mi = q; } if (city) { r = lerp(r, PAPER[0], 0.62); g = lerp(g, PAPER[1], 0.62); b = lerp(b, PAPER[2], 0.62); } else { const S = R.sum[mi]; S[0] += x; S[1] += z; S[2]++; S[3] = S[3] || []; if ((i & 7) === 0 && (R.row & 7) === 0) S[3].push([x, z]); const e = cl.w[mi] < 0.62 ? 0.9 : 1; r *= e; g *= e; b *= e; }
          const m = city ? 0 : smooth(90, 420, h); r = lerp(r, 205, m); g = lerp(g, 196, m); b = lerp(b, 180, m); const k = 1 + sh * 0.42 * (city ? sat((G.riverEdge(x, z) - 4) / 40) : 1); r *= k; g *= k; b *= k; }
        d[o] = r + n * 7; d[o + 1] = g + n * 7; d[o + 2] = b + n * 6; d[o + 3] = 255;
      } if (city) R.h.set(H.subarray(0, N), R.row * N); R.prev = H.slice(); R.x.putImageData(R.img, 0, R.row); R.row++; if (city) while (this.woodJ <= 36 && (R.row >= N || (this.woodJ + 0.5) * 17 + 14 < (R.row - 0.5) * st - R.half)) this.woodRow(R, this.woodJ++);
    }
    if (R.row >= N && !city) this.names = this.spots(R.sum); return true;
  }
  /** Ряд деревьев и скал вокруг города: на кручах — штрихи, выше границы леса — ничего. */
  woodRow(R, j) {
    const g = this.g, P = g.city.plan, G = g.geo, ox = R.cx, oz = R.cz, sp = 17, st = R.half * 2 / R.N, at = (x, z) => R.h[clamp(Math.floor((z + R.half) / st), 0, R.N - 1) * R.N + clamp(Math.floor((x + R.half) / st), 0, R.N - 1)]; for (let i = -36; i <= 36; i++) {
      const x = (i + (hash01(i, j, 11) - 0.5) * 0.9) * sp, z = (j + (hash01(i, j, 12) - 0.5) * 0.9) * sp, X = x + ox, Z = z + oz; if (P.wallDist(x, z) > -14) continue; const h = at(x, z); if (h < 0.8) continue; const u = (at(x + 8, z) - at(x - 8, z)) / 16, v = (at(x, z + 8) - at(x, z - 8)) / 16, k = Math.hypot(u, v);
      if (k > 0.85) { this.crag.push([x, z, -u / k, -v / k, k]); continue; } if (G.forest(X, Z) > 0.5 && h < G.treeLine(X, Z) && G.roadEdge(X, Z) > 5 && G.riverEdge(X, Z) > 6 && !G.fieldAt(X, Z) && !G.placeAt(X, Z, 3)) this.wood.push([x, z, 5 + hash01(i, j, 13) * 3]); }
  }
  /** Где написать имя страны: внутри её земель, подальше от столиц и от чужих границ. */
  spots(sum) {
    const C = this.g.geo.sites; return sum.map((s, i) => { if (!s[2]) return null; const mx = s[0] / s[2], mz = s[1] / s[2], P = s[3] || []; let best = null, bv = -Infinity; for (const p of P) { const free = Math.min(...C.map((c) => Math.hypot((p[0] - c.x) / 1.9, p[1] - c.z - 250))); let edge = Infinity; for (const a of [0, 1.57, 3.14, 4.71]) { let r = 0; while (r < 2600 && this.g.geo.realmAt(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r) === i && this.g.geo.land(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r) > 0) r += 260; edge = Math.min(edge, a % 3 < 1 ? r / 1.8 : r); } const v = Math.min(free, 1500) + Math.min(edge, 1300) * 0.8 - Math.hypot(p[0] - mx, p[1] - mz) * 0.28; if (v > bv) { bv = v; best = p; } } return best ? { i, x: best[0], z: best[1] } : { i, x: mx, z: mz }; }).filter(Boolean);
  }
  /** Значки гор, лесов и дюн, как на старых картах. */
  glyphs() {
    const G = this.g.geo, C = G.sites, L = this.gly = [], st = 330, M = Math.ceil(WORLD_R * 1.05 / st); for (let j = -M; j <= M; j++) for (let i = -M; i <= M; i++) {
      const x = (i + (hash01(i, j, 3) - 0.5) * 0.8 + (j & 1) * 0.5) * st, z = (j + (hash01(i, j, 4) - 0.5) * 0.6) * st, X = x, Z = z, h = G.natural(X, Z); if (h < 6 || C.some((c) => Math.hypot(x - c.x, z - c.z) < 560)) continue; const r = G.realmAt(X, Z);
      if (h > 135) L.push([0, x, z, clamp(h / 330, 0.55, 1.6)]); else if (r === 3 && h < 90) { if (hash01(i, j, 5) < 0.34) L.push([2, x, z, 1]); } else if (G.forest(X, Z) > 0.55) L.push([1, x, z, 0.8 + hash01(i, j, 6) * 0.5, r === 1 ? 1 : 0]);
    } L.sort((a, b) => a[2] - b[2]);
  }

  // ---------- рисование ----------
  draw() {
    const c = this.x, d = this.d, W = this.W, H = this.H, v = this.v, s = v.s, R = this.raster(this.tab); c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = `rgb(${this.tab === 'city' ? PAPER : SEA2})`; c.fillRect(0, 0, W, H); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.lineJoin = c.lineCap = 'round';
    c.drawImage(R.c, this.X(R.cx - this.g.city.ox - R.half), this.Y(R.cz - this.g.city.oz - R.half), R.half * 2 * s, R.half * 2 * s); if (this.tab === 'city') this.drawCity(c, s); else this.drawLand(c, s); this.drawMarks(c); this.frame(c);
  }
  path(P, ox = 0, oz = 0) { const c = this.x; c.beginPath(); P.forEach((p, i) => { const x = this.X(p[0] - ox), y = this.Y(p[1] - oz); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); }
  rect(r, pad = 0) { this.path(r.corners(pad)); this.x.closePath(); }
  water(c, s) { const G = this.g.geo, r = G.river, ox = this.g.city.ox, oz = this.g.city.oz, P = r.pts, L = [], Q = []; const st = s < 0.1 ? 3 : 1; for (let i = 0; i < P.length; i += st) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = Math.max(r.w[i] ?? 6, 1.1 / s), nx = -(b[1] - a[1]) / l * w, nz = (b[0] - a[0]) / l * w; L.push([P[i][0] + nx, P[i][1] + nz]); Q.push([P[i][0] - nx, P[i][1] - nz]); } this.path([...L, ...Q.reverse()], ox, oz); c.closePath(); c.fillStyle = '#8fb0b0'; c.fill(); if (s > 0.3) { c.strokeStyle = '#4c6c70'; c.lineWidth = 1.2; c.stroke(); } }
  roads(c, s) { const G = this.g.geo, ox = this.g.city.ox, oz = this.g.city.oz, w = s > 0.3 ? 1 : 0; for (const [col, k] of w ? [[INK2, 2.2], ['#e9d3a0', 0]] : [[INK2, 0]]) { c.strokeStyle = col; for (const r of G.roads) { c.lineWidth = w ? r.w * 1.7 * s + k : 1.1; if (!w) c.setLineDash([4, 3]); this.path(r.pts, ox, oz); c.stroke(); } } c.setLineDash([]); }
  tree(c, x, y, r, col = '#8c9c5d') { c.beginPath(); c.arc(x, y - r * 0.55, r, 0, TAU); c.fillStyle = col; c.fill(); c.strokeStyle = '#4f5a30'; c.lineWidth = Math.max(0.6, r * 0.13); c.stroke(); }

  drawCity(c, s) {
    const g = this.g, P = g.city.plan, G = g.geo, ox = g.city.ox, oz = g.city.oz, W = this.W, H = this.H, inS = (x, z, r = 20) => { const a = this.X(x), b = this.Y(z), q = r * s; return a > -q && a < W + q && b > -q && b < H + q; };
    // поля с бороздами
    for (const f of G.fields) { const x = f.x - ox, z = f.z - oz; if (!inS(x, z, 60)) continue; c.save(); c.translate(this.X(x), this.Y(z)); c.rotate(-f.r); c.scale(s, s); c.fillStyle = { wheat: '#e6cb7c', cabbage: '#b7c184', plow: '#c9a878' }[f.type] || '#dcc48c'; c.fillRect(-f.hx, -f.hz, f.hx * 2, f.hz * 2); c.strokeStyle = '#8c6b3a55'; c.lineWidth = 0.7; c.beginPath(); for (let k = -f.hx + 3; k < f.hx; k += 4) { c.moveTo(k, -f.hz); c.lineTo(k, f.hz); } c.stroke(); c.strokeStyle = INK2; c.lineWidth = 1.2 / s; c.strokeRect(-f.hx, -f.hz, f.hx * 2, f.hz * 2); c.restore(); }
    this.water(c, s); this.roads(c, s);
    // лес за стенами
    // склоны штрихами вниз по скату: чем круче, тем гуще
    if (this.crag.length) { c.beginPath(); for (const [x, z, u, v, k] of this.crag) { if (!inS(x, z)) continue; for (let q = -1; q <= 1; q++) { const o = q * (k > 1.7 ? 4.2 : 6), L = 5 + 4.5 * hash01(Math.round(x), Math.round(z), q + 5), a = x - v * o, b = z + u * o; c.moveTo(this.X(a), this.Y(b)); c.lineTo(this.X(a + u * L), this.Y(b + v * L)); } } c.strokeStyle = INK2; c.globalAlpha = 0.6; c.lineWidth = Math.max(0.7, 0.55 * s); c.stroke(); c.globalAlpha = 1; }
    for (const [x, z, r] of this.wood) if (inS(x, z)) this.tree(c, this.X(x), this.Y(z), r * s);
    // город: земля, сад, кладбище, дворы
    this.path(P.poly); c.closePath(); c.fillStyle = '#eddfbd'; c.fill(); P.drawUnder?.(this, c, s); const hill = P.castle; if (hill) { c.fillStyle = '#d3c08f'; this.rect({ corners: (p) => { const L = []; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, k = 1 + 0.04 * Math.sin(i * 2.3); L.push([hill.x + Math.cos(a) * (hill.hx + hill.r + 9) * k, hill.z + Math.sin(a) * (hill.hz + hill.r + 9) * k]); } return L; } }); c.save(); this.path(P.poly); c.closePath(); c.clip(); this.rect({ corners: () => { const L = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, k = 1 + 0.03 * Math.sin(i * 2.3); L.push([hill.x + Math.cos(a) * (hill.hx + hill.r + 8) * k, hill.z + Math.sin(a) * (hill.hz + hill.r + 8) * k]); } return L; } }); c.fill(); c.strokeStyle = '#8a6b3f88'; c.lineWidth = 1; for (let i = 0; i < 46; i++) { const a = i / 46 * TAU, A = hill.hx + hill.r + 6, B = hill.hz + hill.r + 6, n = 3 + hash01(i, 7) * 5; c.beginPath(); c.moveTo(this.X(hill.x + Math.cos(a) * A), this.Y(hill.z + Math.sin(a) * B)); c.lineTo(this.X(hill.x + Math.cos(a) * (A - n)), this.Y(hill.z + Math.sin(a) * (B - n))); c.stroke(); } } else { c.save(); this.path(P.poly); c.closePath(); c.clip(); }
    for (const y of P.yards) { if (!inS(y.rect.x, y.rect.z)) continue; this.rect(y.rect); c.fillStyle = { garden: '#c3cb93', hens: '#d8c798', pig: '#c8ac80', work: '#d9c69a', orchard: '#bcc889' }[y.kind] || '#cfcf9c'; c.fill(); } for (const q of [P.park, P.graveyard]) if (q) { this.rect(q); c.fillStyle = q === P.park ? '#b4c585' : '#c5c79b'; c.fill(); c.strokeStyle = INK2; c.lineWidth = 1; c.stroke(); }
    // улицы
    const S = P.ways; for (const [k, col] of [[1, '#a58656'], [0, '#f7edd3']]) for (const r of S) { c.strokeStyle = col; c.lineWidth = r.hw * 2 * s + k * 1.8; this.path(r.p.p); c.stroke(); } for (const q of P.plazas?.map((o) => o.rect) || [P.square]) { this.rect(q); c.fillStyle = '#f7edd3'; c.fill(); } c.restore();
    for (const t of P.trees) if (inS(t.x, t.z) && s > 0.6) this.tree(c, this.X(t.x), this.Y(t.z), Math.min(2.3, 1.5 * t.s) * s);
    // дома
    const house = (r, col, ridge, lw = 1) => { this.rect(r); c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); if (s > 1.1 && ridge) { c.beginPath(); const [a, b] = ridge === 1 ? [[0, -r.hz], [0, r.hz]] : [[-r.hx, 0], [r.hx, 0]]; c.moveTo(this.X(r.wx(...a)), this.Y(r.wz(...a))); c.lineTo(this.X(r.wx(...b)), this.Y(r.wz(...b))); c.strokeStyle = '#4a301877'; c.lineWidth = 0.9; c.stroke(); } };
    for (const h of P.houses) if (inS(h.rect.x, h.rect.z)) house(h.rect, ROOF[h.roofKind === 'flat' ? 'flat' : h.roof] || '#c17d5b', h.roofKind ? 0 : h.gableFront ? 1 : 2);
    for (const h of Array.isArray(P.special) ? P.special : []) house(h.rect, '#a9543c', h.gableFront ? 1 : 2, 1.6); const M = P.marks; for (const k of ['stable', 'smithy', 'barracks', 'hall', 'tavern']) if (M[k]) house(M[k].rect, '#a9543c', 2, 1.6);
    if (M.cathedral && !P.drawOver) { const r = M.cathedral.rect; house(r, '#7f8f9b', 1, 2); c.strokeStyle = INK; c.lineWidth = Math.max(1.4, 1.1 * s); c.beginPath(); c.moveTo(this.X(r.wx(0, -r.hz * 0.6)), this.Y(r.wz(0, -r.hz * 0.6))); c.lineTo(this.X(r.wx(0, r.hz * 0.5)), this.Y(r.wz(0, r.hz * 0.5))); c.moveTo(this.X(r.wx(-r.hx * 0.6, -r.hz * 0.2)), this.Y(r.wz(-r.hx * 0.6, -r.hz * 0.2))); c.lineTo(this.X(r.wx(r.hx * 0.6, -r.hz * 0.2)), this.Y(r.wz(r.hx * 0.6, -r.hz * 0.2))); c.stroke(); }
    if (P.castle) { const k = P.castle; this.path([[k.x - k.hx, k.z - k.hz], [k.x + k.hx, k.z - k.hz], [k.x + k.hx, k.z + k.hz], [k.x - k.hx, k.z + k.hz]]); c.closePath(); c.fillStyle = '#e6d6ad'; c.fill(); c.strokeStyle = INK; c.lineWidth = Math.max(2.2, 2.4 * s); c.stroke(); for (const o of g.city.interiors) if (['throne', 'library', 'royal', 'keep'].includes(o.id)) house(o.rect, '#7f8f9b', 0, 1.6); c.fillStyle = '#b9a98c'; c.strokeStyle = INK; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.arc(this.X(k.x + a * k.hx), this.Y(k.z + b * k.hz), Math.max(4, 3.6 * s), 0, TAU); c.fill(); c.lineWidth = 1.6; c.stroke(); } }
    P.drawOver?.(this, c, s, house); if (P.castle) { const F = P.square; c.beginPath(); c.arc(this.X(F.x), this.Y(F.z), Math.max(2.5, 2.8 * s), 0, TAU); c.fillStyle = '#8fb0b0'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(); }
    // стена и башни
    const w = P.wall, n = w.length; for (const [col, k] of [[INK, Math.max(4.4, 3.6 * s)], ['#cdb68a', Math.max(2, 1.7 * s)]]) { c.strokeStyle = col; c.lineWidth = k; for (let i = 0; i < n; i++) { const a = w[i], b = w[(i + 1) % n]; if (Math.hypot(a.x - b.x, a.z - b.z) < 15.5 && a.gate && b.gate) continue; this.path([[a.x, a.z], [b.x, b.z]]); c.stroke(); } } for (const p of w) { c.beginPath(); c.arc(this.X(p.x), this.Y(p.z), Math.max(3.4, 3.4 * s), 0, TAU); c.fillStyle = '#b9a98c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); } if (g.city.bridge) house(g.city.bridge.rect, '#cdb68a', 0, 1.4);
    // названия улиц вдоль самих улиц
    if (s > 1.5) { c.fillStyle = '#5d3e1e'; c.textAlign = 'center'; c.textBaseline = 'middle'; const f = clamp(2.6 * s, 11, 17); c.font = `${f}px Forum, serif`; const busy = []; for (const r of P.streets) { if (!r.name || r.p.len < 26) continue; const t = c.measureText(r.name).width, e = t / s / 2; if (t > r.p.len * s * 0.95) continue;
      for (const m of [0.5, 0.36, 0.64, 0.24, 0.76]) { const M = r.p.len * m; if (M - e < 1 || M + e > r.p.len - 1) continue; const q = r.p.at(M), A = r.p.at(M - e), B = r.p.at(M + e), x = this.X((A.x + B.x) * 0.2 + q.x * 0.6), y = this.Y((A.z + B.z) * 0.2 + q.z * 0.6); if (!inS(q.x, q.z)) continue; let a = Math.atan2(B.z - A.z, B.x - A.x); if (a > Math.PI / 2 || a <= -Math.PI / 2) a += Math.PI;
        const dots = []; for (let k = -t / 2; k <= t / 2; k += f * 0.6) dots.push([x + Math.cos(a) * k, y + Math.sin(a) * k]); if (dots.some((d) => busy.some((o) => Math.abs(d[0] - o[0]) < f && Math.abs(d[1] - o[1]) < f))) continue; busy.push(...dots);
        c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = '#f7edd3'; c.lineWidth = 3; c.strokeText(r.name, 0, 0); c.fillText(r.name, 0, 0); c.restore(); break; } } }
  }

  drawLand(c, s) {
    const G = this.g.geo, R = this.raster('land'); if (R.row > 20) { // береговая линия штрихом по растру
      if (!R.coast && R.row >= R.N) R.coast = this.coast(); if (R.coast) { c.lineWidth = 1.5; c.strokeStyle = INK; this.seg(c, R.coast, 0); c.lineWidth = 0.8; for (const [o, a] of [[90, 0.4], [180, 0.22], [280, 0.12]]) { c.globalAlpha = a; this.seg(c, R.coast, o); } c.globalAlpha = 1; } }
    if (R.row >= R.N) { this.water(c, s); this.roads(c, s); } const k = Math.max(5, 190 * s); const ox = this.g.city.ox, oz = this.g.city.oz; for (const [t, x, z, q, e] of this.gly || []) { const a = this.X(x - ox), b = this.Y(z - oz); if (a < -30 || b < -30 || a > this.W + 30 || b > this.H + 30) continue; const r = k * q; c.lineWidth = clamp(r * 0.09, 0.7, 2); if (t === 0) { c.beginPath(); c.moveTo(a - r * 0.85, b + r * 0.4); c.lineTo(a - r * 0.1, b - r * 0.85); c.lineTo(a + r * 0.85, b + r * 0.4); c.fillStyle = '#d9cbaa'; c.fill(); c.beginPath(); c.moveTo(a - r * 0.1, b - r * 0.85); c.lineTo(a + r * 0.85, b + r * 0.4); c.lineTo(a + r * 0.1, b + r * 0.4); c.lineTo(a + r * 0.12, b - r * 0.15); c.fillStyle = '#9c8763'; c.fill(); c.strokeStyle = INK; c.beginPath(); c.moveTo(a - r * 0.85, b + r * 0.4); c.lineTo(a - r * 0.1, b - r * 0.85); c.lineTo(a + r * 0.85, b + r * 0.4); c.stroke(); if (q > 0.95) { c.beginPath(); c.moveTo(a - r * 0.1, b - r * 0.85); c.lineTo(a - r * 0.36, b - r * 0.42); c.lineTo(a - r * 0.12, b - r * 0.52); c.lineTo(a + r * 0.04, b - r * 0.36); c.lineTo(a + r * 0.24, b - r * 0.44); c.fillStyle = '#fbf6e6'; c.fill(); } } else if (t === 1) { if (e) { c.beginPath(); c.moveTo(a, b - r * 0.62); c.lineTo(a + r * 0.28, b + r * 0.15); c.lineTo(a - r * 0.28, b + r * 0.15); c.closePath(); c.fillStyle = '#7e8f69'; c.fill(); c.strokeStyle = '#43502c'; c.stroke(); } else this.tree(c, a, b, r * 0.3, '#8a9c58'); } else { c.strokeStyle = '#a5803e'; c.beginPath(); c.moveTo(a - r * 0.6, b); c.quadraticCurveTo(a - r * 0.1, b - r * 0.5, a + r * 0.6, b); c.stroke(); } }
    // столицы: у каждой свой значок и цвет
    const boxes = [], cur = this.g.realm.i, R0 = clamp(420 * s, 8, 24); for (const p of this.capitals()) { const a = this.X(p.x), b = this.Y(p.z), r = p.cap === cur ? R0 * 1.12 : R0 * 0.92, f = p.cap === cur ? 17 : 15; c.strokeStyle = INK; c.lineWidth = 1.3; c.fillStyle = CAPITALS[p.cap].color; tower(c, a, b, r, p.cap); this.label(c, p.name, a, b + r * 0.6 + 13, f, '#4a2010'); boxes.push([a, b, r * 2.6, r * 1.5], [a, b + r * 0.6 + 13, f * p.name.length * 0.62, f * 1.3]); }
    for (const n of this.names || []) {
      const r = REALMS[n.i], f = clamp(1150 * s, 15, 46), w = f * r.name.length * 0.72; let a = this.X(n.x - ox), b = this.Y(n.z - oz); /* имя страны ищет ближайшее свободное место: не поверх столиц и соседних имён */ const hit = (x, y) => boxes.some((u) => Math.abs(u[0] - x) < (u[2] + w) / 2 + 6 && Math.abs(u[1] - y + f * 0.7) < (u[3] + f * 2.6) / 2); if (hit(a, b)) { let bc = 1e9, A = a, B = b; for (let i = -7; i <= 7; i++) for (let j = -10; j <= 10; j++) { const x = a + i * f * 0.6, y = b + j * f * 0.5, q = Math.hypot(i * 0.6, j * 0.5); if (q < bc && !hit(x, y)) { bc = q; A = x; B = y; } } a = A; b = B; } boxes.push([a, b - f * 0.7, w, f * 2.6]);
      c.font = `${f}px Forum, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#5a2e14'; c.strokeStyle = '#f3e4c0cc'; c.lineWidth = f * 0.17; if ('letterSpacing' in c) c.letterSpacing = f * 0.16 + 'px'; c.strokeText(r.name, a, b); c.fillText(r.name, a, b); if ('letterSpacing' in c) c.letterSpacing = '0px'; const im = this.arms(ARM[r.id]), q = f * 0.55; if (im) { c.drawImage(im, a - f * 0.62, b - f * 1.98, f * 1.24, f * 1.24 * im.height / im.width); continue; } const col = ARMS[ARM[r.id]][1]; c.beginPath(); c.moveTo(a - q * 0.8, b - f * 1.75); c.lineTo(a + q * 0.8, b - f * 1.75); c.lineTo(a + q * 0.8, b - f * 1.15); c.quadraticCurveTo(a + q * 0.7, b - f * 0.75, a, b - f * 0.6); c.quadraticCurveTo(a - q * 0.7, b - f * 0.75, a - q * 0.8, b - f * 1.15); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = '#4a3018'; c.lineWidth = 1.4; c.stroke();
    }
    void G;
  }
  /** Щит королевства картинкой. */
  arms(i) { const A = this.armI || (this.armI = {}); let m = A[i]; if (!m) { m = A[i] = new Image(); m.onload = () => { m.ok = true; this.redraw(); }; m.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(shield(i, 96).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')); } return m.ok ? m : null; }
  /** Отрезки берега из растра высот. */
  coast() {
    const G = this.g.geo, st = 110, M = Math.ceil(WORLD_R * 1.1 / st), L = [], row = (j) => { const a = new Float32Array(2 * M + 2); for (let i = -M; i <= M + 1; i++) a[i + M] = G.land(i * st, j * st); return a; }; let A = row(-M); for (let j = -M; j <= M; j++) { const B = row(j + 1); for (let i = 0; i <= 2 * M; i++) { const a = A[i], b = A[i + 1], c = B[i + 1], d = B[i], x = (i - M) * st, z = j * st, P = []; if (a > 0 !== b > 0) P.push([x + st * a / (a - b), z]); if (b > 0 !== c > 0) P.push([x + st, z + st * b / (b - c)]); if (d > 0 !== c > 0) P.push([x + st * d / (d - c), z + st]); if (a > 0 !== d > 0) P.push([x, z + st * a / (a - d)]); for (let q = 0; q + 1 < P.length; q += 2) { const gx = (b + c - a - d), gz = (c + d - a - b), l = Math.hypot(gx, gz) || 1; L.push([P[q][0], P[q][1], P[q + 1][0], P[q + 1][1], -gx / l, -gz / l]); } } A = B; } return L;
  }
  seg(c, L, off) { const { ox, oz } = this.g.city; c.beginPath(); for (const [x0, z0, x1, z1, nx, nz] of L) { const a = this.X(x0 - ox + nx * off), b = this.Y(z0 - oz + nz * off); if (a < -40 || b < -40 || a > this.W + 40 || b > this.H + 40) continue; c.moveTo(a, b); c.lineTo(this.X(x1 - ox + nx * off), this.Y(z1 - oz + nz * off)); } c.stroke(); }
  label(c, t, x, y, f = 14, col = '#3b2210', a = 'center') { c.font = `${f}px Forum, serif`; c.textAlign = a; c.textBaseline = 'middle'; c.lineWidth = 3.4; c.strokeStyle = '#f5e8c8dd'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }

  drawMarks(c) {
    const g = this.g, F = g.found, s = this.v.s, used = [], f = 14.5, L = this.marks().sort((a, b) => (F[b.id] || 0) - (F[a.id] || 0)), inV = (p) => { const x = this.X(p.x), y = this.Y(p.z); return x > -80 && y > -30 && x < this.W + 80 && y < this.H + 30; }, hit = (x, y, w, h) => used.some((u) => Math.abs(u[0] - x) < (u[2] + w) / 2 && Math.abs(u[1] - y) < (u[3] + h) / 2), show = L.filter(inV);
    used.push([this.X(g.player.x), this.Y(g.player.z), 18, 20]); for (const p of show) used.push([this.X(p.x), this.Y(p.z), 13, 13]);
    // подписи: под значком, над ним, справа или слева — где свободно; если тесно, имя появится при приближении
    for (const p of show) { if (p.cap !== undefined) continue; const x = this.X(p.x), y = this.Y(p.z), k = F[p.id] || 0, on = this.sel?.place === p, r = on ? 9 : 7; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.fillStyle = k > 1 ? '#c04a3a' : k ? '#c99a3e' : '#8a7355'; c.fill(); c.strokeStyle = on ? '#fff3cf' : '#3b2210'; c.lineWidth = on ? 2.4 : 1.4; c.stroke(); if (!k) { this.label(c, '?', x, y - 15, 15, '#6e5436'); continue; } c.font = `${f}px Forum, serif`; const w = c.measureText(p.name).width + 6, at = [[x, y + 17], [x, y - 17], [x + w / 2 + 11, y], [x - w / 2 - 11, y]].find((q) => !hit(q[0], q[1], w, 14)) || (on ? [x, y + 17] : null); if (!at) continue; used.push([at[0], at[1], w, 14]); this.label(c, p.name, at[0], at[1], f); }
    const wp = g.waypoint; if (wp) { const x = this.X(wp.x), y = this.Y(wp.z); c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 24); c.stroke(); c.fillStyle = '#e0613f'; c.beginPath(); c.moveTo(x, y - 24); c.lineTo(x + 16, y - 18.5); c.lineTo(x, y - 13); c.closePath(); c.fill(); c.lineWidth = 1.3; c.stroke(); } if (this.sel && !this.sel.place && this.sel.realm === undefined) { const x = this.X(this.sel.x), y = this.Y(this.sel.z); c.strokeStyle = '#a33b22'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x - 6, y - 6); c.lineTo(x + 6, y + 6); c.moveTo(x + 6, y - 6); c.lineTo(x - 6, y + 6); c.stroke(); }
    { const p = g.player, x = this.X(p.x), y = this.Y(p.z), a = -p.yaw; c.save(); c.translate(x, y); c.rotate(a); c.shadowColor = '#0008'; c.shadowBlur = 6; c.fillStyle = '#2f6fb0'; c.strokeStyle = '#fff8e2'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.fill(); c.shadowBlur = 0; c.stroke(); c.restore(); }
  }
  /** Рамка, роза ветров и масштаб. */
  frame(c) {
    const W = this.W, H = this.H, s = this.v.s; const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56); g.addColorStop(0, '#6b451800'); g.addColorStop(1, '#6b451870'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.strokeStyle = '#4a3018'; c.lineWidth = 2; c.strokeRect(5, 5, W - 10, H - 10); c.lineWidth = 0.8; c.strokeRect(9, 9, W - 18, H - 18);
    if (W > 560 || H > 560) { const R = 27, x = W - 52, y = 104; c.save(); c.translate(x, y); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, r = i % 2 ? R * 0.55 : R; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a + 0.39) * R * 0.24, Math.sin(a + 0.39) * R * 0.24); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.closePath(); c.fillStyle = INK; c.fill(); c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - 0.39) * R * 0.24, Math.sin(a - 0.39) * R * 0.24); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.closePath(); c.fillStyle = '#f3e2b8'; c.fill(); c.strokeStyle = INK; c.lineWidth = 0.8; c.stroke(); } c.restore(); this.label(c, 'С', x, y - R - 9, 16, '#8c2f1a'); }
    const N = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000], m = N.find((n) => n * s > 62) || 5000, x0 = 26, w = m * s, y1 = H - 26; if (this.card && !this.card.hidden) return; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, y1 - 5); c.lineTo(x0, y1); c.lineTo(x0 + w, y1); c.lineTo(x0 + w, y1 - 5); c.stroke(); this.label(c, m >= 1000 ? m / 1000 + ' км' : m + ' м', x0 + w / 2, y1 - 10, 13);
  }
}
