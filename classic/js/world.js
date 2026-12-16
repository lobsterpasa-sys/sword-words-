// ====== Генерация мира: шум, биомы, королевства, города, дороги ======
'use strict';

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash2(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, oct) {
  let sum = 0, amp = 1, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += vnoise(x * f, y * f, s + i * 17) * amp;
    norm += amp; amp *= 0.5; f *= 2;
  }
  return sum / norm;
}

class World {
  constructor(seed) {
    this.seed = seed;
    this.W = WORLD_W; this.H = WORLD_H;
    const n = this.W * this.H;
    this.tiles = new Uint8Array(n);
    this.res = new Uint8Array(n);
    this.solid = new Uint8Array(n);
    this.region = new Int8Array(n).fill(-1);
    this.elev = new Float32Array(n);
    this.towns = [];
    this.buildings = [];
    this.boards = [];
    this.depleted = new Map(); // idx -> время восстановления
    this.openedChests = new Set();
    this.rng = mulberry32(seed);
    this.generate();
  }
  idx(x, y) { return y * this.W + x; }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H; }
  tile(x, y) { return this.inb(x, y) ? this.tiles[y * this.W + x] : T.DEEP; }
  walkable(x, y) {
    if (!this.inb(x, y)) return false;
    const i = y * this.W + x;
    return isWalkableTile(this.tiles[i]) && !this.solid[i];
  }

  generate() {
    const { W, H, seed } = this;
    const rng = this.rng;
    // 1. Высоты, влажность, температура
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const nx = x / W - 0.5, ny = y / H - 0.5;
        const d = Math.sqrt(nx * nx + ny * ny) * 2; // 0 центр .. ~1.4 углы
        let e = fbm(x / 55, y / 55, seed, 6);
        e = e + 0.27 - Math.pow(d, 2.8) * 0.6;
        const i = y * W + x;
        this.elev[i] = e;
        const m = fbm(x / 40 + 300, y / 40 + 300, seed + 99, 5);
        const temp = y / H + (fbm(x / 70, y / 70, seed + 7, 3) - 0.5) * 0.35 - Math.max(0, e - 0.6) * 0.8;
        let t;
        if (e < 0.33) t = T.DEEP;
        else if (e < 0.385) t = T.WATER;
        else if (e < 0.405) t = (temp < 0.18 ? T.SNOW : T.SAND);
        else if (e > 0.70) t = (temp < 0.32 ? T.SNOW : T.MOUNTAIN);
        else if (temp < 0.2) t = T.SNOW;
        else if (temp > 0.68 && m < 0.58) t = T.SAND;
        else if (m > 0.62 && e < 0.52) t = T.SWAMP;
        else if (m > 0.47) t = T.FOREST;
        else t = T.GRASS;
        // небольшие озёра
        if (t !== T.DEEP && t !== T.WATER && e < 0.62 && fbm(x / 18 + 50, y / 18 + 50, seed + 5, 3) > 0.73) t = T.WATER;
        this.tiles[i] = t;
      }
    }
    // 2. Столицы
    const caps = [];
    KINGDOMS.forEach((k, ki) => {
      const p = this.findLand(Math.floor(k.pos[0] * W), Math.floor(k.pos[1] * H), 13);
      caps.push(p);
    });
    // 3. Регионы королевств (Вороной с шумом)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (this.tiles[i] === T.DEEP) continue;
      let best = -1, bd = 1e9;
      const jx = (fbm(x / 30, y / 30, seed + 333, 3) - 0.5) * 70, jy = (fbm(x / 30 + 9, y / 30, seed + 334, 3) - 0.5) * 70;
      for (let k = 0; k < caps.length; k++) {
        const dx = x + jx - caps[k].x, dy = y + jy - caps[k].y;
        const dd = dx * dx + dy * dy;
        if (dd < bd) { bd = dd; best = k; }
      }
      this.region[i] = best;
    }
    // 4. Деревни
    caps.forEach((c, ki) => this.addTown(c.x, c.y, ki, true, KINGDOMS[ki].capital));
    for (let ki = 0; ki < KINGDOMS.length; ki++) {
      let made = 0, tries = 0;
      while (made < 5 && tries < 3000) {
        tries++;
        const x = 12 + Math.floor(rng() * (W - 24)), y = 12 + Math.floor(rng() * (H - 24));
        if (this.region[this.idx(x, y)] !== ki) continue;
        if (!this.goodTownSpot(x, y, 7)) continue;
        if (this.towns.some(t => Math.hypot(t.x - x, t.y - y) < 32)) continue;
        if (Math.hypot(caps[ki].x - x, caps[ki].y - y) > 95) continue;
        this.addTown(x, y, ki, false, VILLAGE_NAMES[ki][made]);
        made++;
      }
    }
    // 5. Ресурсы
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (this.res[i] || this.solid[i]) continue;
      const t = this.tiles[i], r = hash2(x, y, seed + 1000), e = this.elev[i];
      let res = 0;
      switch (t) {
        case T.FOREST: res = r < 0.3 ? R.TREE : r < 0.33 ? R.BUSH : r < 0.345 ? R.HERB : r < 0.35 ? R.MOONFLOWER : r < 0.356 ? R.ROCK : 0; break;
        case T.GRASS: res = r < 0.035 ? R.TREE : r < 0.05 ? R.HERB : r < 0.06 ? R.ROCK : r < 0.07 ? R.BUSH : r < 0.072 ? R.IRON : 0; break;
        case T.SWAMP: res = r < 0.07 ? R.TREE : r < 0.1 ? R.HERB : r < 0.13 ? R.MOONFLOWER : 0; break;
        case T.MOUNTAIN: res = r < 0.09 ? R.ROCK : r < 0.14 ? R.IRON : r < 0.16 ? R.GOLD : (r < 0.168 && e > 0.74) ? R.CRYSTAL : 0; break;
        case T.SNOW: res = r < 0.07 ? R.PINE : r < 0.09 ? R.ROCK : r < 0.1 ? R.IRON : r < 0.104 ? R.CRYSTAL : r < 0.11 ? R.MOONFLOWER : 0; break;
        case T.SAND: res = r < 0.02 ? R.CACTUS : r < 0.03 ? R.ROCK : r < 0.034 ? R.GOLD : 0; break;
      }
      this.res[i] = res;
    }
    // 6. Логово дракона — в горах, далеко от столиц
    let best = null, bestD = -1;
    for (let k = 0; k < 4000; k++) {
      const x = 15 + Math.floor(rng() * (W - 30)), y = 15 + Math.floor(rng() * (H - 30));
      const t = this.tile(x, y);
      if (t !== T.MOUNTAIN && t !== T.SNOW) continue;
      const md = Math.min(...this.towns.map(tw => Math.hypot(tw.x - x, tw.y - y)));
      const bonus = this.elev[this.idx(x, y)] * 40;
      if (md + bonus > bestD && md > 30) { bestD = md + bonus; best = { x, y }; }
    }
    if (!best) best = this.findLand(Math.floor(W * 0.85), Math.floor(H * 0.3), 40);
    this.lair = best;
    // площадка логова
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = best.x + dx, y = best.y + dy;
      if (!this.inb(x, y) || dx * dx + dy * dy > 18) continue;
      const i = this.idx(x, y);
      this.tiles[i] = T.MOUNTAIN; this.res[i] = 0; this.solid[i] = 0;
    }
    // 7. Дороги
    const capTowns = this.towns.filter(t => t.capital);
    this.towns.forEach(t => {
      if (t.capital) return;
      const near = this.towns.filter(o => o !== t && o.kingdom === t.kingdom).sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
      this.buildRoad(t, capTowns[t.kingdom]);
      if (near && !near.capital && rng() < 0.5) this.buildRoad(t, near);
    });
    for (let i = 0; i < capTowns.length; i++) for (let j = i + 1; j < capTowns.length; j++) this.buildRoad(capTowns[i], capTowns[j]);
    // дорога к логову (до ближайшего поселения) — чтобы туда можно было добраться
    const nearL = this.towns.slice().sort((a, b) => Math.hypot(a.x - best.x, a.y - best.y) - Math.hypot(b.x - best.x, b.y - best.y))[0];
    this.buildRoad(nearL, { x: best.x, y: best.y + 3, gx: best.x, gy: best.y + 3 }, true);
    // 8. Сундуки
    let chests = 0;
    for (let k = 0; k < 20000 && chests < 45; k++) {
      const x = 5 + Math.floor(rng() * (W - 10)), y = 5 + Math.floor(rng() * (H - 10));
      const i = this.idx(x, y);
      if (!this.walkable(x, y) || this.res[i] || this.tiles[i] === T.ROAD || this.tiles[i] === T.TOWN) continue;
      if (this.towns.some(t => Math.hypot(t.x - x, t.y - y) < 25)) continue;
      this.res[i] = R.CHEST; chests++;
    }
    // 9. Элитные монстры — места для заданий
    this.eliteSpots = [];
    for (let k = 0; k < 8000 && this.eliteSpots.length < 10; k++) {
      const x = 5 + Math.floor(rng() * (W - 10)), y = 5 + Math.floor(rng() * (H - 10));
      if (!this.walkable(x, y)) continue;
      const md = Math.min(...this.towns.map(tw => Math.hypot(tw.x - x, tw.y - y)));
      if (md < 35 || md > 80) continue;
      if (this.eliteSpots.some(s => Math.hypot(s.x - x, s.y - y) < 40)) continue;
      this.eliteSpots.push({ x, y });
    }
  }

  findLand(cx, cy, rad) {
    for (let r = 0; r < 120; r++) {
      for (let a = 0; a < 40; a++) {
        const ang = a / 40 * Math.PI * 2;
        const x = Math.round(cx + Math.cos(ang) * r), y = Math.round(cy + Math.sin(ang) * r);
        if (this.goodTownSpot(x, y, rad)) return { x, y };
      }
    }
    return { x: cx, y: cy };
  }
  goodTownSpot(x, y, rad) {
    if (x - rad < 3 || y - rad < 3 || x + rad >= this.W - 3 || y + rad >= this.H - 3) return false;
    let bad = 0, total = 0;
    for (let dy = -rad; dy <= rad; dy += 2) for (let dx = -rad; dx <= rad; dx += 2) {
      const t = this.tile(x + dx, y + dy);
      total++;
      if (t === T.DEEP || t === T.WATER || t === T.MOUNTAIN || t === T.TOWN || t === T.WALL) bad++;
    }
    return bad / total < 0.08;
  }

  addTown(cx, cy, kingdom, capital, name) {
    const W = this.W;
    const rad = capital ? 12 : 7;
    const town = { x: cx, y: cy, kingdom, capital, name, rad, id: this.towns.length, npcSpots: [] };
    // очистка площадки
    for (let dy = -rad - 2; dy <= rad + 2; dy++) for (let dx = -rad - 2; dx <= rad + 2; dx++) {
      const x = cx + dx, y = cy + dy;
      if (!this.inb(x, y)) continue;
      const i = this.idx(x, y);
      const inside = capital ? (Math.abs(dx) <= rad && Math.abs(dy) <= rad) : (dx * dx + dy * dy <= rad * rad + 4);
      if (inside) {
        this.tiles[i] = T.TOWN; this.res[i] = 0; this.region[i] = kingdom;
        if (Math.abs(dx) <= 1 || Math.abs(dy) <= 1) this.tiles[i] = T.PLAZA;
        if (capital && (Math.abs(dx) === rad || Math.abs(dy) === rad) && Math.abs(dx) > 1 && Math.abs(dy) > 1) {
          this.tiles[i] = T.WALL; this.solid[i] = 1;
        }
      } else {
        this.res[i] = 0;
        const t = this.tiles[i];
        if (t === T.WATER || t === T.DEEP || t === T.MOUNTAIN) this.tiles[i] = T.GRASS;
      }
    }
    const B = (type, bx, by, w, h, hasNpc = true) => {
      const b = { type, x: cx + bx, y: cy + by, w, h, kingdom, town: town.id };
      b.door = { x: b.x + Math.floor(w / 2), y: b.y + h - 1 };
      if (hasNpc) b.npc = { x: b.door.x, y: b.door.y + 1 };
      for (let yy = b.y; yy < b.y + h; yy++) for (let xx = b.x; xx < b.x + w; xx++) {
        const i = this.idx(xx, yy);
        this.solid[i] = 1; this.tiles[i] = T.TOWN;
      }
      this.buildings.push(b);
      return b;
    };
    if (capital) {
      B('guild', -11, -11, 7, 5);
      B('shop', -11, -5, 5, 3);
      B('smith', 3, -11, 6, 4);
      B('stable', 3, -5, 6, 3);
      B('alchemy', -11, 2, 6, 4);
      B('temple', -11, 7, 5, 4);
      B('tavern', 3, 2, 7, 4);
      B('house', 4, 7, 5, 4);
      town.guards = [{ x: cx - 2, y: cy - rad + 1 }, { x: cx + 2, y: cy + rad - 1 }, { x: cx - rad + 1, y: cy - 2 }, { x: cx + rad - 1, y: cy + 2 }];
    } else {
      B('shop', -6, -6, 5, 3);
      B('tavern', 2, -6, 5, 3);
      B(this.rng() < 0.5 ? 'smith' : 'alchemy', -6, 2, 5, 3);
      B('cottage', 3, 2, 4, 3, false);
      this.boards.push({ x: cx - 2, y: cy + 1, town: town.id });
      town.guards = [];
    }
    this.towns.push(town);
  }

  // A* по сетке для дорог
  buildRoad(a, b, toPoint) {
    const W = this.W, H = this.H;
    const sx = a.x, sy = a.y, gx = b.x, gy = b.y;
    const n = W * H;
    const g = new Float32Array(n).fill(1e9);
    const came = new Int32Array(n).fill(-1);
    const closed = new Uint8Array(n);
    const heap = [];
    const push = (i, f) => { heap.push([f, i]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
    const s = sy * W + sx, goal = gy * W + gx;
    g[s] = 0; push(s, 0);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let found = false, iter = 0;
    while (heap.length && iter++ < 400000) {
      const [, cur] = pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === goal) { found = true; break; }
      const cx = cur % W, cy = (cur / W) | 0;
      for (const [dx, dy] of dirs) {
        const x = cx + dx, y = cy + dy;
        if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
        const i = y * W + x;
        if (closed[i]) continue;
        if (this.solid[i] && i !== goal) continue;
        const t = this.tiles[i];
        let cost = 1;
        if (t === T.ROAD || t === T.BRIDGE) cost = 0.35;
        else if (t === T.PLAZA || t === T.TOWN) cost = 0.6;
        else if (t === T.WATER) cost = 7;
        else if (t === T.DEEP) cost = 30;
        else if (t === T.MOUNTAIN) cost = 4;
        else if (t === T.SWAMP) cost = 2;
        else if (t === T.FOREST) cost = 1.5;
        const ng = g[cur] + cost;
        if (ng < g[i]) { g[i] = ng; came[i] = cur; push(i, ng + (Math.abs(x - gx) + Math.abs(y - gy)) * 0.4); }
      }
    }
    if (!found) return;
    let c = goal;
    while (c !== -1) {
      const t = this.tiles[c];
      if (t !== T.TOWN && t !== T.PLAZA && t !== T.WALL) {
        this.tiles[c] = (t === T.WATER || t === T.DEEP) ? T.BRIDGE : (t === T.BRIDGE ? T.BRIDGE : T.ROAD);
        this.res[c] = 0;
      }
      c = came[c];
    }
  }

  townAt(x, y) {
    for (const t of this.towns) {
      if (Math.abs(t.x - x) <= t.rad + 1 && Math.abs(t.y - y) <= t.rad + 1) return t;
    }
    return null;
  }
  nearestTownDist(x, y) {
    let d = 1e9;
    for (const t of this.towns) d = Math.min(d, Math.hypot(t.x - x, t.y - y) - t.rad);
    return Math.max(0, d);
  }
  dangerLevel(x, y) {
    const d = this.nearestTownDist(x, y);
    const t = this.tile(x, y);
    let bonus = 0;
    if (t === T.MOUNTAIN) bonus = 4; else if (t === T.SNOW) bonus = 3; else if (t === T.SWAMP) bonus = 2; else if (t === T.SAND) bonus = 1;
    const k = this.region[this.idx(x, y)];
    if (k === 1) bonus += 2; // Валкар опаснее
    const ld = Math.hypot(this.lair.x - x, this.lair.y - y);
    if (ld < 40) bonus += Math.floor((40 - ld) / 5);
    return Math.max(1, Math.min(34, 1 + Math.floor(d / 8) + bonus));
  }

  update(now) {
    // восстановление ресурсов
    if (this.depleted.size) {
      for (const [i, entry] of this.depleted) {
        if (now >= entry.t) { this.res[i] = entry.r; this.depleted.delete(i); }
      }
    }
  }
  deplete(i, now) {
    const r = this.res[i];
    if (r === R.CHEST) { this.res[i] = 0; this.openedChests.add(i); return; }
    this.depleted.set(i, { r, t: now + RES_RESPAWN * (0.7 + Math.random() * 0.6) });
    this.res[i] = 0;
  }
}
