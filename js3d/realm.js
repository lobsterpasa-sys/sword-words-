// ====== Страны: столицы, деревни, дороги, мосты, обелиски ======
'use strict';

const SB = { parts: [], glow: [], win: [] };
const SET = { anim: [], crystals: [], statics: [] };
const NPC_NAMES = {
  velmar: ['Элайна', 'Бертольд', 'Ханна', 'Фридрих', 'Лиза', 'Отто', 'Грета', 'Вильгельм', 'Анника', 'Тобиас', 'Марта', 'Ганс'],
  hild: ['Сигрид', 'Бьорн', 'Астрид', 'Рагнар', 'Ингрид', 'Торвальд', 'Хельга', 'Эйрик', 'Фрейя', 'Ульф', 'Сольвейг', 'Кнуд'],
  lunx: ['Мэй Лин', 'Сяо Хэ', 'Лань Юэ', 'Чэнь Фэн', 'Юнь Си', 'Бао Шань', 'Хуа Мин', 'Лин Сюэ', 'Цзы Тэн', 'Шу Ян', 'Ю Лань', 'Тао Жэнь'],
  zar: ['Амира', 'Карим', 'Лейла', 'Рашид', 'Самира', 'Халид', 'Ясмин', 'Фарид', 'Надия', 'Омар', 'Зейнаб', 'Тарик'],
};
const REALM_COL = { velmar: [0.25, 0.5, 0.88], hild: [0.78, 0.2, 0.2], lunx: [0.9, 0.68, 0.15], zar: [0.12, 0.62, 0.58] };

// ---------- Планирование ----------
function flatSpot(cx, cz, dmin, dmax, rad, ri, rng, square) {
  const W = WORLD;
  let best = null, bs = 1e9;
  for (let k = 0; k < 600; k++) {
    const a = rng() * Math.PI * 2, d = dmin + rng() * (dmax - dmin);
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (Math.abs(x) > W.SIZE / 2 - 150 || Math.abs(z) > W.SIZE / 2 - 150) continue;
    const kk = vIdx(x, z);
    if (W.realm[kk] !== ri || W.rborder[kk] < rad + 30) continue;
    if (W.settlements.some(s => Math.hypot(s.x - x, s.z - z) < s.r + rad + 70)) continue;
    let mn = 1e9, mx = -1e9, sum = 0, n = 0;
    for (let dz = -rad; dz <= rad; dz += rad / 4) for (let dx = -rad; dx <= rad; dx += rad / 4) {
      if (!square && dx * dx + dz * dz > rad * rad) continue;
      const h = terrainH(x + dx, z + dz); mn = Math.min(mn, h); mx = Math.max(mx, h); sum += h; n++;
    }
    const avg = sum / n;
    const score = (mx - mn) + (mn < 1.2 ? 60 : 0) + Math.abs(avg - 7) * 0.15 + d * 0.004;
    if (score < bs) { bs = score; best = { x, z, y: Math.max(2.5, Math.round(avg * 4) / 4) }; }
  }
  return best || { x: cx, z: cz, y: 5 };
}
function forVerts(x, z, r, fn) {
  const W = WORLD, N = W.SEG + 1, half = W.SIZE / 2;
  const i0 = Math.max(0, Math.floor((x - r + half) / W.step)), i1 = Math.min(W.SEG, Math.ceil((x + r + half) / W.step));
  const j0 = Math.max(0, Math.floor((z - r + half) / W.step)), j1 = Math.min(W.SEG, Math.ceil((z + r + half) / W.step));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * N + i, -half + i * W.step - x, -half + j * W.step - z);
}
function planRealms() {
  const W = WORLD, rng = mulberry32(W.seed + 777);
  W.settlements = [];
  REALMS.forEach((R, ri) => {
    const c = W.realmCenters[ri];
    const s = flatSpot(c.x, c.z, 0, 230, 55, ri, rng, true);
    W.settlements.push({ kind: 'capital', realm: ri, name: R.capital, x: Math.round(s.x), z: Math.round(s.z), y: s.y, r: 64, half: 46 });
  });
  REALMS.forEach((R, ri) => {
    const cap = W.settlements[ri];
    R.villages.forEach(name => {
      const s = flatSpot(cap.x, cap.z, 170, 360, 26, ri, rng, false);
      W.settlements.push({ kind: 'village', realm: ri, name, x: Math.round(s.x), z: Math.round(s.z), y: s.y, r: 30 });
    });
  });
  // выравнивание
  for (const s of W.settlements) {
    if (s.kind === 'capital') forVerts(s.x, s.z, 90, (k, dx, dz) => {
      const d = Math.max(Math.abs(dx), Math.abs(dz));
      const t = 1 - smooth(52, 88, d);
      W.heights[k] = lerp(W.heights[k], s.y, t);
      if (d < 50) W.town[k] = 1;
      const pv = Math.max(1 - smooth(3, 4.5, Math.abs(dx)) * (dz < -18 ? 1 : 1), 1 - smooth(3, 4.5, Math.abs(dz)), 1 - smooth(13, 15, Math.hypot(dx, dz)));
      if (d < 46) W.pave[k] = Math.max(W.pave[k], pv * (dz < -40 ? 0 : 1));
    });
    else forVerts(s.x, s.z, 55, (k, dx, dz) => {
      const d = Math.hypot(dx, dz);
      W.heights[k] = lerp(W.heights[k], s.y, 1 - smooth(26, 52, d));
      if (d < 26) W.town[k] = 1;
      W.road[k] = Math.max(W.road[k], 1 - smooth(7, 9.5, d));
    });
  }
  buildRoads();
  // точка появления — у первой деревни Вельмара
  const v = W.settlements.find(s => s.kind === 'village' && REALMS[s.realm].id === 'velmar');
  const cap = W.settlements[0];
  const a = Math.atan2(v.z - cap.z, v.x - cap.x) + 0.5;
  let sp = null;
  for (let k = 0; k < 40 && !sp; k++) {
    const aa = a + k * 0.4, x = v.x + Math.cos(aa) * 36, z = v.z + Math.sin(aa) * 36;
    if (terrainH(x, z) > 1.5 && slopeAt(x, z) < 0.4 && roadAt(x, z) < 0.3) sp = { x, z };
  }
  W.spawn = sp || { x: v.x + 30, z: v.z };
  W.startVillage = v;
}

// ---------- Дороги (A* по сетке 8 м) ----------
function buildRoads() {
  const W = WORLD, CS = 8, G = Math.floor(W.SIZE / CS), half = W.SIZE / 2;
  const cost = new Float32Array(G * G);
  const hAt = (i, j) => terrainH(-half + (i + 0.5) * CS, -half + (j + 0.5) * CS);
  const hs = new Float32Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) hs[j * G + i] = hAt(i, j);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const h = hs[j * G + i];
    let sl = 0;
    if (i > 0) sl = Math.max(sl, Math.abs(h - hs[j * G + i - 1])); if (i < G - 1) sl = Math.max(sl, Math.abs(h - hs[j * G + i + 1]));
    if (j > 0) sl = Math.max(sl, Math.abs(h - hs[(j - 1) * G + i])); if (j < G - 1) sl = Math.max(sl, Math.abs(h - hs[(j + 1) * G + i]));
    const s = sl / CS;
    let c = 1 + (s * 7) ** 2 + (h < 0.3 ? 30 : 0) + (h < -4 ? 200 : 0);
    const x = -half + (i + 0.5) * CS, z = -half + (j + 0.5) * CS;
    for (const st of W.settlements) if (st.kind === 'capital' && Math.max(Math.abs(x - st.x), Math.abs(z - st.z)) < 50) c += 500;
    cost[j * G + i] = c;
  }
  const toCell = (x, z) => [clamp(Math.floor((x + half) / CS), 0, G - 1), clamp(Math.floor((z + half) / CS), 0, G - 1)];
  const astar = (ax, az, bx, bz) => {
    const [si, sj] = toCell(ax, az), [ti, tj] = toCell(bx, bz);
    const gS = new Float32Array(G * G).fill(1e30), from = new Int32Array(G * G).fill(-1), closed = new Uint8Array(G * G);
    const heap = []; // [f, idx]
    const push = (f, i) => { heap.push([f, i]); let n = heap.length - 1; while (n > 0) { const p = (n - 1) >> 1; if (heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let n = 0; for (;;) { const l = n * 2 + 1, r = l + 1; let m = n; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top; };
    const s0 = sj * G + si, t0 = tj * G + ti;
    gS[s0] = 0; push(0, s0);
    let it = 0;
    while (heap.length && it++ < 300000) {
      const [, cur] = pop();
      if (cur === t0) break;
      if (closed[cur]) continue; closed[cur] = 1;
      const ci = cur % G, cj = (cur / G) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= G || nj >= G) continue;
        const nk = nj * G + ni;
        if (closed[nk]) continue;
        const g = gS[cur] + (cost[cur] + cost[nk]) * 0.5 * (di && dj ? 1.414 : 1);
        if (g < gS[nk]) { gS[nk] = g; from[nk] = cur; push(g + Math.hypot(ni - ti, nj - tj) * 1.05, nk); }
      }
    }
    const pts = [];
    let c = t0;
    while (c >= 0) { pts.push({ x: -half + (c % G + 0.5) * CS, z: -half + (((c / G) | 0) + 0.5) * CS }); if (c === s0) break; c = from[c]; }
    pts.reverse();
    if (pts.length < 2 || from[t0] < 0 && t0 !== s0) return [{ x: ax, z: az }, { x: bx, z: bz }];
    pts[0] = { x: ax, z: az }; pts[pts.length - 1] = { x: bx, z: bz };
    return pts;
  };
  const gateOf = (s, tx, tz) => {
    if (s.kind !== 'capital') return { out: { x: s.x, z: s.z }, inner: null };
    const dx = tx - s.x, dz = tz - s.z;
    let gx = 0, gz = 0;
    if (Math.abs(dx) > Math.abs(dz) || dz < 0) { gx = Math.sign(dx) || 1; } else gz = 1;
    return { out: { x: s.x + gx * 54, z: s.z + gz * 54 }, inner: { x: s.x + gx * 44, z: s.z + gz * 44 } };
  };
  const links = [];
  const caps = W.settlements.filter(s => s.kind === 'capital');
  W.settlements.filter(s => s.kind === 'village').forEach(v => links.push([caps[v.realm], v]));
  for (let i = 0; i < 4; i++) links.push([caps[i], caps[(i + 1) % 4]]);
  W.roads = []; W.bridges = [];
  for (const [a, b] of links) {
    const ga = gateOf(a, b.x, b.z), gb = gateOf(b, a.x, a.z);
    let pts = astar(ga.out.x, ga.out.z, gb.out.x, gb.out.z);
    if (ga.inner) pts.unshift(ga.inner);
    if (gb.inner) pts.push(gb.inner);
    for (let it = 0; it < 3; it++) {
      const q = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[i], p1 = pts[i + 1]; q.push({ x: p0.x * 0.75 + p1.x * 0.25, z: p0.z * 0.75 + p1.z * 0.25 }, { x: p0.x * 0.25 + p1.x * 0.75, z: p0.z * 0.25 + p1.z * 0.75 }); }
      q.push(pts[pts.length - 1]); pts = q;
    }
    // ресемплинг каждые 2 м
    const rs = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p0 = rs[rs.length - 1], p1 = pts[i], d = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      if (d < 2) continue;
      const n = Math.floor(d / 2);
      for (let k = 1; k <= n; k++) rs.push({ x: p0.x + (p1.x - p0.x) * k / n, z: p0.z + (p1.z - p0.z) * k / n });
    }
    const orig = rs.map(p => terrainH(p.x, p.z));
    let prof = orig.map(h => Math.max(h, 0.6));
    for (let pass = 0; pass < 3; pass++) prof = prof.map((h, i) => { let s = 0, n = 0; for (let k = -5; k <= 5; k++) { const v = prof[clamp(i + k, 0, prof.length - 1)]; s += v; n++; } return s / n; });
    rs.forEach((p, i) => {
      if (orig[i] < 0.15) { // мост
        const pn = rs[Math.min(i + 1, rs.length - 1)], pp = rs[Math.max(i - 1, 0)];
        W.bridges.push({ x: p.x, z: p.z, a: Math.atan2(pn.x - pp.x, pn.z - pp.z), y: Math.max(prof[i], 0.9) });
        return;
      }
      if (townAt(p.x, p.z) && W.settlements.some(s => s.kind === 'capital' && Math.max(Math.abs(p.x - s.x), Math.abs(p.z - s.z)) < 47)) return;
      const target = Math.max(prof[i], 0.7);
      forVerts(p.x, p.z, 6.5, (k, dx, dz) => {
        const d = Math.hypot(dx, dz);
        const t = 1 - smooth(2.6, 6.5, d);
        if (t > 0 && !W.town[k]) W.heights[k] = lerp(W.heights[k], target, t * 0.85);
        W.road[k] = Math.max(W.road[k], 1 - smooth(1.9, 3.9, d));
      });
    });
    W.roads.push(rs.filter((p, i) => i % 3 === 0));
  }
}

// ---------- Сборка статичной геометрии ----------
function sbGroup(x, y, z, ry) {
  const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
  const B = {
    M,
    add(geo, col, o = {}) { const g = part(geo, col, o); g.applyMatrix4(M); SB.parts.push(g); return B; },
    glow(geo, col, o = {}) { const g = part(geo, col, o); g.applyMatrix4(M); SB.glow.push(g); return B; },
    win(w, h, o = {}) { const g = part(new THREE.BoxGeometry(w, h, 0.06), [1, 1, 1], o); g.applyMatrix4(M); SB.win.push(g); return B; },
    box(w, h, d, col, x, y, z, o = {}) { return B.add(new THREE.BoxGeometry(w, h, d), col, Object.assign({ x, y, z }, o)); },
    cyl(rt, rb, h, seg, col, x, y, z, o = {}) { return B.add(new THREE.CylinderGeometry(rt, rb, h, seg), col, Object.assign({ x, y, z }, o)); },
  };
  return B;
}
function sbFlush(scene) {
  const out = [];
  if (SB.parts.length) { const m = new THREE.Mesh(mergeParts(SB.parts), GFX.bld || (GFX.bld = buildingMaterial())); m.castShadow = m.receiveShadow = true; scene.add(m); out.push(m); }
  if (SB.glow.length) { const m = new THREE.Mesh(mergeParts(SB.glow), GFX.glowMat || (GFX.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true }))); scene.add(m); out.push(m); }
  if (SB.win.length) { const m = new THREE.Mesh(mergeParts(SB.win), GFX.winMat || (GFX.winMat = windowMaterial())); scene.add(m); out.push(m); }
  SB.parts = []; SB.glow = []; SB.win = [];
  return out;
}
// статичный коллайдер, зарегистрированный во всех клетках сетки построек
function addStatic(x, z, y, cols, extra = {}) {
  const p = Object.assign({ id: BUILD.seq++, type: 'static', village: true, x, y, z, cols: [], ramps: [] }, extra);
  for (const c of cols) { c.p = p; p.cols.push(c); }
  let x0 = x, x1 = x, z0 = z, z1 = z;
  for (const c of p.cols) { x0 = Math.min(x0, c.x0); x1 = Math.max(x1, c.x1); z0 = Math.min(z0, c.z0); z1 = Math.max(z1, c.z1); }
  const GC = BUILD.GC;
  for (let cz = Math.floor(z0 / GC); cz <= Math.floor(z1 / GC); cz++) for (let cx = Math.floor(x0 / GC); cx <= Math.floor(x1 / GC); cx++) {
    const k = cx + ',' + cz;
    if (!BUILD.grid.has(k)) BUILD.grid.set(k, []);
    BUILD.grid.get(k).push(p);
  }
  SET.statics.push(p);
  return p;
}
function aabb(x, z, hw, hd, y0, y1, ry) {
  const sw = Math.abs(Math.sin(ry)) > 0.5;
  const a = sw ? hd : hw, b = sw ? hw : hd;
  return { x0: x - a, x1: x + a, z0: z - b, z1: z + b, y0, y1 };
}

// ---------- Дома разных стран ----------
const PAL = {
  velmar: { wall: [0.97, 0.94, 0.86], beam: [0.44, 0.27, 0.16], roofs: [[0.84, 0.36, 0.22], [0.3, 0.44, 0.66], [0.72, 0.3, 0.2]], stone: [0.66, 0.64, 0.6], door: [0.5, 0.3, 0.16] },
  hild: { wall: [0.46, 0.32, 0.21], beam: [0.34, 0.22, 0.14], roofs: [[0.93, 0.95, 0.98]], stone: [0.52, 0.54, 0.58], door: [0.3, 0.2, 0.12] },
  lunx: { wall: [0.96, 0.91, 0.79], beam: [0.76, 0.16, 0.12], roofs: [[0.2, 0.36, 0.38], [0.26, 0.26, 0.32], [0.18, 0.3, 0.26]], stone: [0.7, 0.66, 0.6], door: [0.72, 0.14, 0.1] },
  zar: { wall: [0.9, 0.78, 0.58], beam: [0.55, 0.38, 0.22], roofs: [[0.88, 0.74, 0.54]], stone: [0.85, 0.72, 0.52], door: [0.42, 0.26, 0.14] },
};
function gable(B, w, d, top, rise, run, col) {
  const ye = rise * (run - d / 2) / run;
  const sh = new THREE.Shape();
  sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(d / 2, ye); sh.lineTo(0, rise); sh.lineTo(-d / 2, ye); sh.lineTo(-d / 2, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.15, bevelEnabled: false });
  B.add(g, col, { x: w / 2 - 0.15, y: top, ry: Math.PI / 2 });
  B.add(g, col, { x: -w / 2, y: top, ry: Math.PI / 2 });
}
function gableRoof(B, w, d, top, rise, over, col) {
  const run = d / 2 + over, L = Math.hypot(run, rise) + 0.1, a = Math.atan2(rise, run);
  for (const s of [1, -1]) B.box(w + over * 1.6, 0.2, L, col, 0, top + rise / 2, s * run / 2, { rx: s * a });
  B.box(w + over * 1.7, 0.22, 0.3, col.map(v => v * 0.8), 0, top + rise + 0.05, 0);
  return run;
}
const CHIMNEYS = []; // дымоходы: [x, y, z, матрица группы] -> мировые точки для дыма
function houseVelmar(B, w, d, fl, rng, big) {
  const P = PAL.velmar, H = fl * 2.9, top = 0.5 + H;
  const roofC = P.roofs[Math.floor(rng() * P.roofs.length)];
  B.box(w + 0.3, 1.8, d + 0.3, P.stone, 0, -0.4, 0);
  B.box(w, H, d, P.wall, 0, 0.5 + H / 2, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(0.24, H, 0.24, P.beam, sx * w / 2, 0.5 + H / 2, sz * d / 2);
  for (let f = 0; f <= fl; f++) {
    const y = 0.5 + f * 2.9 - (f === fl ? 0.1 : 0);
    B.box(w + 0.1, 0.18, 0.08, P.beam, 0, y, d / 2 + 0.03); B.box(w + 0.1, 0.18, 0.08, P.beam, 0, y, -d / 2 - 0.03);
    B.box(0.08, 0.18, d + 0.1, P.beam, w / 2 + 0.03, y, 0); B.box(0.08, 0.18, d + 0.1, P.beam, -w / 2 - 0.03, y, 0);
  }
  const nx = Math.max(2, Math.round(w / 1.7)), di = Math.floor(nx / 2);
  const bw = w / nx;
  for (let i = 1; i < nx; i++) { const x = -w / 2 + i * bw; for (const s of [1, -1]) B.box(0.14, H, 0.06, P.beam, x, 0.5 + H / 2, s * (d / 2 + 0.04)); }
  // фахверк: подкосы у стоек под окнами (фасады) и косые кресты на торцах
  const bl = Math.hypot(0.4, 0.95), ba = Math.asin(0.4 / bl);
  for (let f = 0; f < fl; f++) for (let i = 0; i < nx; i++) for (const s of [1, -1]) {
    if (f === 0 && s === 1 && i === di) continue;
    const y0 = 0.5 + f * 2.9 + 0.1;
    for (const dir of [1, -1]) {
      const px = -w / 2 + (dir > 0 ? i : i + 1) * bw;
      B.box(0.1, bl, 0.05, P.beam, px + dir * 0.2, y0 + 0.475, s * (d / 2 + 0.04), { rz: dir * ba });
    }
  }
  const nz = Math.max(2, Math.round(d / 1.8)), bd = d / nz, xl = Math.hypot(bd - 0.2, 2.6), xa = Math.atan2(bd - 0.2, 2.6);
  for (const sx of [1, -1]) {
    for (let k = 1; k < nz; k++) B.box(0.06, H, 0.14, P.beam, sx * (w / 2 + 0.04), 0.5 + H / 2, -d / 2 + k * bd);
    for (let f = 0; f < fl; f++) for (let k = 0; k < nz; k++) for (const r of [xa, -xa])
      B.box(0.05, xl, 0.1, P.beam, sx * (w / 2 + 0.035), 0.5 + f * 2.9 + 1.45, -d / 2 + (k + 0.5) * bd, { rx: r });
  }
  const shut = [[0.26, 0.42, 0.28], [0.22, 0.32, 0.48], [0.52, 0.2, 0.16], [0.36, 0.26, 0.17]][Math.floor(rng() * 4)];
  for (let f = 0; f < fl; f++) for (let i = 0; i < nx; i++) for (const s of [1, -1]) {
    if (f === 0 && s === 1 && i === di) continue;
    const x = -w / 2 + (i + 0.5) * bw, y = 0.5 + f * 2.9 + 1.6, zf = s * (d / 2 + 0.05);
    B.win(0.72, 0.9, { x, y, z: zf });
    // рама с переплётом
    B.box(0.06, 0.9, 0.05, [0.92, 0.9, 0.84], x, y, s * (d / 2 + 0.08));
    B.box(0.72, 0.05, 0.05, [0.92, 0.9, 0.84], x, y + 0.08, s * (d / 2 + 0.08));
    B.box(0.9, 0.12, 0.08, P.beam, x, y + 0.5, s * (d / 2 + 0.07));
    // распахнутые ставни
    for (const sd of [-1, 1]) {
      B.box(0.36, 0.9, 0.04, shut, x + sd * 0.56, y, s * (d / 2 + 0.11), { ry: sd * s * 0.25 });
      B.box(0.3, 0.05, 0.02, shut.map(v => v * 0.75), x + sd * 0.56, y + 0.25, s * (d / 2 + 0.14), { ry: sd * s * 0.25 });
      B.box(0.3, 0.05, 0.02, shut.map(v => v * 0.75), x + sd * 0.56, y - 0.25, s * (d / 2 + 0.14), { ry: sd * s * 0.25 });
    }
    if (f === 0 || rng() < 0.5) { B.box(0.86, 0.16, 0.24, [0.5, 0.32, 0.18], x, y - 0.56, s * (d / 2 + 0.14)); for (let q = 0; q < 4; q++) B.add(Ico(0.07, 0), q % 2 ? [0.95, 0.3, 0.35] : [1, 0.85, 0.3], { x: x - 0.3 + q * 0.2, y: y - 0.42, z: s * (d / 2 + 0.16) }); }
    else B.box(0.86, 0.07, 0.16, P.stone, x, y - 0.49, s * (d / 2 + 0.1));
  }
  const dx = -w / 2 + (di + 0.5) * bw;
  B.box(1.15, 2.15, 0.12, P.door, dx, 0.5 + 1.07, d / 2 + 0.06);
  // доски двери, рама, ручка, ступень
  for (let q = -1; q <= 1; q++) B.box(0.03, 2.1, 0.02, P.door.map(v => v * 0.7), dx + q * 0.29, 0.5 + 1.07, d / 2 + 0.125);
  B.box(1.42, 0.16, 0.16, P.beam, dx, 0.5 + 2.2, d / 2 + 0.08);
  for (const q of [-1, 1]) B.box(0.14, 2.2, 0.16, P.beam, dx + q * 0.64, 0.5 + 1.1, d / 2 + 0.08);
  B.add(Ico(0.045, 1), [0.25, 0.24, 0.22], { x: dx + 0.4, y: 1.55, z: d / 2 + 0.15 });
  B.box(1.7, 0.2, 0.62, P.stone, dx, 0.4, d / 2 + 0.33);
  B.box(1.5, 0.12, 0.7, roofC, dx, 2.8, d / 2 + 0.35, { rx: -0.3 });
  const rise = d * 0.45 + 0.4;
  const run = gableRoof(B, w, d, top, rise, 0.55, roofC);
  gable(B, w, d, top, rise, run, P.wall);
  // фронтоны: стойка по центру и ригель
  for (const sx of [1, -1]) {
    B.box(0.06, 0.12, d * 0.62, P.beam, sx * (w / 2 + 0.04), top + rise * 0.36, 0);
    for (const sz of [1, -1]) B.box(0.06, rise * 0.4, 0.12, P.beam, sx * (w / 2 + 0.04), top + rise * 0.18, sz * d * 0.31);
    B.win(0.45, 0.55, { x: sx * (w / 2 + 0.03), y: top + rise * 0.62, z: 0, ry: Math.PI / 2 });
    B.box(0.06, 0.1, 0.6, P.beam, sx * (w / 2 + 0.05), top + rise * 0.62 - 0.32, 0);
  }
  B.box(0.6, 1.8, 0.6, P.stone, w / 2 - 0.9, top + rise * 0.65, -d / 4);
  B.box(0.75, 0.12, 0.75, P.stone.map(v => v * 0.85), w / 2 - 0.9, top + rise * 0.65 + 0.95, -d / 4);
  CHIMNEYS.push([w / 2 - 0.9, top + rise * 0.65 + 1.05, -d / 4, B.M]);
  if (big) for (const s of [-1, 1]) {
    const tx = s * (w / 2 + 1.2);
    B.cyl(2.0, 2.2, top + 8, 10, P.wall, tx, (top + 8) / 2 - 0.5, d / 2 - 1);
    for (let k = 0; k < 3; k++) B.win(0.6, 1.1, { x: tx, y: 4 + k * 3.5, z: d / 2 + 1.05 });
    B.add(new THREE.ConeGeometry(2.6, 6, 10), [0.3, 0.44, 0.68], { x: tx, y: top + 7.5 + 3, z: d / 2 - 1 });
    B.add(Ico(0.25, 0), [1, 0.85, 0.3], { x: tx, y: top + 13.7, z: d / 2 - 1 });
  }
  return { hw: w / 2 + 0.3 + (big ? 3.4 : 0), hd: d / 2 + 0.3, top: top + rise };
}
function houseHild(B, w, d, fl, rng, big) {
  const P = PAL.hild, H = fl * 2.7, top = 0.5 + H, PI = Math.PI;
  B.box(w + 0.4, 1.8, d + 0.4, P.stone, 0, -0.4, 0);
  B.box(w - 0.1, H, d - 0.1, P.wall, 0, 0.5 + H / 2, 0);
  // настоящий сруб: брёвна переплетаются на углах и выступают торцами
  const R = 0.21, lc = () => { const v = 0.4 + rng() * 0.12; return [v * 1.2, v * 0.86, v * 0.58]; };
  let row = 0;
  for (let y = 0.5 + R; y < top - 0.05; y += R * 1.75, row++) {
    const o = row % 2 ? R * 0.87 : 0;
    for (const s of [1, -1]) {
      B.cyl(R, R, w + 0.9, 7, lc(), 0, y + o, s * d / 2, { rz: PI / 2 });
      B.cyl(R, R, d + 0.9, 7, lc(), s * w / 2, y + (o ? 0 : R * 0.87), 0, { rx: PI / 2 });
    }
  }
  // дверь: доски, косяк, кованые петли, ступень
  B.box(1.3, 2.2, 0.14, P.door, 0, 1.6, d / 2 + R + 0.02);
  for (let i = -2; i <= 2; i++) B.box(0.025, 2.1, 0.03, [0.2, 0.13, 0.08], i * 0.26 + 0.13, 1.6, d / 2 + R + 0.1);
  for (const yy of [1.0, 2.2]) B.box(0.9, 0.07, 0.03, [0.18, 0.18, 0.2], -0.15, yy, d / 2 + R + 0.12);
  for (const q of [-1, 1]) B.box(0.18, 2.5, 0.22, P.beam, q * 0.75, 1.75, d / 2 + R + 0.06);
  B.box(1.9, 0.3, 0.26, P.beam, 0, 3.0, d / 2 + R + 0.08);
  B.box(1.8, 0.22, 0.7, P.stone, 0, 0.42, d / 2 + R + 0.4);
  // окна с наличниками и расписными ставнями — на фасаде и боках
  const sc = rng() < 0.5 ? [0.7, 0.18, 0.16] : [0.2, 0.34, 0.66];
  const winAt = (x, y, z, ry) => {
    const c = Math.cos(ry), sn = Math.sin(ry), at = (u, v, dz, o = {}) => Object.assign({ x: x + u * c + dz * sn, y: y + v, z: z - u * sn + dz * c, ry }, o);
    B.win(0.6, 0.7, at(0, 0, 0.02));
    B.add(new THREE.BoxGeometry(0.06, 0.7, 0.05), [0.9, 0.88, 0.8], at(0, 0, 0.07));
    B.add(new THREE.BoxGeometry(0.85, 0.12, 0.12), P.beam, at(0, 0.45, 0.06));
    B.add(new THREE.BoxGeometry(0.85, 0.1, 0.18), P.beam, at(0, -0.42, 0.08));
    for (const q of [-1, 1]) {
      B.add(new THREE.BoxGeometry(0.32, 0.74, 0.05), sc, at(q * 0.5, 0, 0.06));
      B.add(new THREE.BoxGeometry(0.1, 0.1, 0.06), [0.95, 0.9, 0.7], at(q * 0.5, 0, 0.1));
    }
  };
  for (const s of [-1, 1]) {
    winAt(s * w * 0.3, 2.0, d / 2 + R, 0);
    if (d > 5) winAt(s * (w / 2 + R), 2.0, 0, s * PI / 2);
    if (fl > 1) winAt(s * w * 0.3, 4.6, d / 2 + R, 0);
    // щит-оберег у входа
    B.add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 14), s > 0 ? [0.75, 0.2, 0.2] : [0.2, 0.36, 0.72], { x: s * (w * 0.3 + 1.05), y: 2.0, z: d / 2 + R + 0.1, rx: PI / 2 });
    B.add(Ico(0.1, 1), [0.75, 0.75, 0.78], { x: s * (w * 0.3 + 1.05), y: 2.0, z: d / 2 + R + 0.16 });
  }
  // поленница у стены
  if (rng() < 0.7) for (let i = 0; i < 9; i++) B.cyl(0.14, 0.14, 0.9, 6, lc().map(v => v * 1.1), -w / 2 - 0.6, 0.62 + Math.floor(i / 3) * 0.26, -d / 4 + (i % 3) * 0.3 - 0.3 + (Math.floor(i / 3) % 2) * 0.13, { rz: PI / 2 });
  const rise = d * 0.62 + 0.6, roofC = P.roofs[0];
  const run = gableRoof(B, w, d, top, rise, 0.8, roofC);
  for (const s of [1, -1]) B.box(w + 1.3, 0.2, 0.3, [0.3, 0.36, 0.3], 0, top - 0.2, s * (run - 0.1));
  // снежные шапки свисают с карниза
  for (const s of [1, -1]) for (let x = -w / 2; x <= w / 2; x += 0.9) B.add(new THREE.ConeGeometry(0.05, 0.35 + rng() * 0.3, 4), [0.85, 0.92, 1], { x: x + rng() * 0.3, y: top - 0.45, z: s * (run - 0.05), rx: PI });
  gable(B, w, d, top, rise, run, P.wall);
  for (const s of [1, -1]) for (const r of [0.65, -0.65]) B.box(0.16, 1.8, 0.16, P.beam, s * (w / 2 + 0.75), top + rise + 0.2, 0, { rx: r });
  // каменная труба + дым
  const cz = -d / 4, ch = top + rise * (1 - (d / 4) / run);
  B.box(0.75, ch - top + 1.3, 0.75, P.stone, w / 4, (top + ch + 1.3) / 2 - 0.1, cz);
  B.box(0.95, 0.16, 0.95, P.stone.map(v => v * 0.85), w / 4, ch + 1.25, cz);
  CHIMNEYS.push([w / 4, ch + 1.4, cz, B.M]);
  if (big) for (const s of [-1, 1]) for (const z of [d / 2 + 2, -d / 2 - 2]) {
    B.cyl(0.35, 0.45, 1.3, 8, P.stone, s * w * 0.35, 0.15, z);
    B.glow(new THREE.ConeGeometry(0.35, 0.8, 6), [1.8, 0.8, 0.25], { x: s * w * 0.35, y: 1.2, z });
  }
  return { hw: w / 2 + 0.5, hd: d / 2 + 0.5 + (big ? 2.5 : 0), top: top + rise };
}
function lunxRoof(B, w, d, y, rise, col) {
  const k = 1 / Math.SQRT2;
  B.add(new THREE.ConeGeometry(1, 1, 4, 1), col, { y: y + rise / 2, ry: Math.PI / 4, sx: (w + 2.2) * k, sz: (d + 2.2) * k, sy: rise });
  B.box(w + 2.6, 0.14, d + 2.6, col.map(v => v * 0.8), 0, y + 0.02, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.add(new THREE.ConeGeometry(0.16, 0.7, 5), [0.92, 0.72, 0.25], { x: sx * (w / 2 + 1.3), y: y + 0.3, z: sz * (d / 2 + 1.3), rx: sz * 0.7, rz: -sx * 0.7 });
  B.add(Ico(0.22, 0), [0.95, 0.75, 0.25], { y: y + rise + 0.1 });
}
function houseLunx(B, w, d, fl, rng, big) {
  const P = PAL.lunx, roofC = P.roofs[Math.floor(rng() * P.roofs.length)];
  B.box(w + 1.4, 1.8, d + 1.4, P.stone, 0, -0.4, 0);
  B.box(2.2, 0.25, 0.6, P.stone, 0, 0.15, d / 2 + 0.95);
  let y = 0.5, cw = w, cd = d;
  for (let f = 0; f < fl; f++) {
    const H = 2.8;
    B.box(cw, H, cd, P.wall, 0, y + H / 2, 0);
    const np = Math.max(2, Math.round(cw / 2.2));
    for (let i = 0; i <= np; i++) for (const s of [1, -1]) B.cyl(0.16, 0.16, H, 8, P.beam, -cw / 2 + i * cw / np, y + H / 2, s * (cd / 2 + 0.12));
    for (const s of [1, -1]) for (const z of [-cd / 4, cd / 4]) B.cyl(0.16, 0.16, H, 8, P.beam, s * (cw / 2 + 0.12), y + H / 2, z);
    for (let i = 0; i < np; i++) for (const s of [1, -1]) {
      const x = -cw / 2 + (i + 0.5) * cw / np;
      if (f === 0 && s === 1 && i === Math.floor(np / 2)) {
        B.box(1.4, 2.2, 0.1, P.door, x, y + 1.1, cd / 2 + 0.06);
        for (const q of [-0.2, 0.2]) B.add(Ico(0.05, 0), [1, 0.8, 0.3], { x: x + q, y: y + 1.1, z: cd / 2 + 0.13 });
        continue;
      }
      B.box(1.05, 1.05, 0.06, [0.6, 0.14, 0.1], x, y + 1.6, s * (cd / 2 + 0.04));
      B.win(0.85, 0.85, { x, y: y + 1.6, z: s * (cd / 2 + 0.06) });
      B.box(0.06, 0.85, 0.04, [0.6, 0.14, 0.1], x, y + 1.6, s * (cd / 2 + 0.09));
      B.box(0.85, 0.06, 0.04, [0.6, 0.14, 0.1], x, y + 1.6, s * (cd / 2 + 0.09));
    }
    B.box(cw + 0.5, 0.25, cd + 0.5, P.beam, 0, y + H + 0.1, 0);
    y += H + 0.2;
    if (f < fl - 1) {
      const k = 1 / Math.SQRT2;
      B.add(new THREE.CylinderGeometry(0.62, 1, 1, 4, 1), roofC, { y: y + 0.4, ry: Math.PI / 4, sx: (cw + 2.4) * k, sz: (cd + 2.4) * k, sy: 0.9 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.add(new THREE.ConeGeometry(0.14, 0.6, 5), [0.92, 0.72, 0.25], { x: sx * (cw / 2 + 1.2), y: y + 0.1, z: sz * (cd / 2 + 1.2), rx: sz * 0.7, rz: -sx * 0.7 });
      y += 0.8; cw -= 1.6; cd -= 1.6;
    }
  }
  const rise = cd * 0.34 + 1.2;
  lunxRoof(B, cw, cd, y, rise, roofC);
  for (const s of [-1, 1]) {
    B.add(new THREE.CylinderGeometry(0.01, 0.01, 0.4, 3), [0.2, 0.2, 0.2], { x: s * (w / 2 + 0.6), y: 3.3, z: d / 2 + 0.9 });
    B.glow(new THREE.SphereGeometry(0.24, 8, 6), [1.7, 0.38, 0.22], { x: s * (w / 2 + 0.6), y: 2.95, z: d / 2 + 0.9, sy: 1.25 });
    B.box(0.2, 0.06, 0.2, [0.9, 0.7, 0.25], s * (w / 2 + 0.6), 3.25, d / 2 + 0.9);
  }
  return { hw: w / 2 + 0.7, hd: d / 2 + 0.7, top: y + rise };
}
function houseZar(B, w, d, fl, rng, big) {
  const P = PAL.zar, H = 3.2;
  B.box(w, H + 1, d, P.wall, 0, (H + 1) / 2 - 0.5, 0);
  const par = (cw, cd, y) => { for (const s of [1, -1]) { B.box(cw + 0.2, 0.5, 0.2, P.wall, 0, y + 0.25, s * cd / 2); B.box(0.2, 0.5, cd, P.wall, s * cw / 2, y + 0.25, 0); } };
  B.box(w + 0.3, 0.2, d + 0.3, P.stone, 0, H + 0.5, 0);
  par(w, d, H + 0.5);
  B.box(1.3, 2.2, 0.12, P.door, 0, 1.1, d / 2 + 0.06);
  B.add(new THREE.CylinderGeometry(0.65, 0.65, 0.13, 12, 1, false, Math.PI / 2, Math.PI), P.door, { y: 2.2, z: d / 2 + 0.06, rx: Math.PI / 2 });
  const cl = [[0.85, 0.2, 0.25], [0.15, 0.55, 0.6], [0.95, 0.7, 0.2], [0.5, 0.25, 0.6]][Math.floor(rng() * 4)];
  B.box(2.2, 0.06, 1.1, cl, 0, 2.75, d / 2 + 0.5, { rx: 0.3 });
  const PI = Math.PI, dk = [0.36, 0.24, 0.14];
  // арочные окна с деревянными решётками
  const archWin = (x, y, z, s) => {
    B.win(0.5, 0.75, { x, y, z: z + s * 0.05 });
    B.add(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 10, 1, false, PI / 2, PI), [0.12, 0.1, 0.1], { x, y: y + 0.375, z: z + s * 0.05, rx: PI / 2 });
    for (const q of [-0.12, 0, 0.12]) B.box(0.03, 0.75, 0.03, dk, x + q, y, z + s * 0.09);
    for (const q of [-0.2, 0.05, 0.25]) B.box(0.5, 0.03, 0.03, dk, x, y + q, z + s * 0.09);
    B.box(0.66, 0.08, 0.16, P.stone, x, y - 0.42, z + s * 0.06);
    B.add(new THREE.TorusGeometry(0.3, 0.05, 4, 10, PI), P.stone, { x, y: y + 0.375, z: z + s * 0.04 });
  };
  for (const s of [-1, 1]) { archWin(s * w * 0.3, 2.0, d / 2, 1); archWin(s * w * 0.3, 2.0, -d / 2, -1); }
  // торцы балок (вига) под парапетом
  for (let x = -w / 2 + 0.6; x < w / 2 - 0.3; x += 1.1) for (const s of [1, -1]) B.cyl(0.09, 0.09, 0.5, 6, dk, x, H + 0.15, s * (d / 2 + 0.2), { rx: PI / 2 });
  // рамка двери, ступени, кувшины, ковёр на парапете
  B.box(1.6, 0.16, 0.2, P.stone.map(v => v * 0.9), 0, 0.02, d / 2 + 0.1);
  B.box(2.0, 0.16, 0.6, P.stone, 0, -0.15, d / 2 + 0.4);
  for (const q of [-1, 1]) B.box(0.16, 2.2, 0.18, P.stone.map(v => v * 0.92), q * 0.73, 1.1, d / 2 + 0.08);
  B.add(new THREE.TorusGeometry(0.72, 0.08, 4, 12, PI), P.stone.map(v => v * 0.92), { y: 2.2, z: d / 2 + 0.08 });
  const jar = (x, z, k) => { B.add(new THREE.SphereGeometry(0.28 * k, 10, 7), [0.72, 0.42, 0.26], { x, y: -0.1 + 0.26 * k, z, sy: 1.2 }); B.cyl(0.11 * k, 0.14 * k, 0.16 * k, 8, [0.66, 0.38, 0.24], x, -0.1 + 0.6 * k, z); };
  if (rng() < 0.8) { jar(1.15, d / 2 + 0.45, 1); jar(1.55, d / 2 + 0.35, 0.75); }
  if (rng() < 0.5) {
    const rc = [[0.7, 0.16, 0.18], [0.2, 0.3, 0.6], [0.75, 0.5, 0.15]][Math.floor(rng() * 3)];
    const rx = (rng() - 0.5) * w * 0.4;
    B.box(1.3, 1.5, 0.04, rc, rx, H + 0.1, d / 2 + 0.14);
    for (let i = 0; i < 4; i++) B.box(1.3, 0.07, 0.05, i % 2 ? [0.95, 0.85, 0.5] : rc.map(v => v * 0.6), rx, H - 0.45 + i * 0.35, d / 2 + 0.16);
    B.box(1.3, 0.04, 0.4, rc, rx, H + 0.86, d / 2 + 0.0);
  }
  let top = H + 1;
  if (fl > 1) {
    const cw = w * 0.6, cd = d * 0.6;
    B.box(cw, 2.6, cd, P.wall, -w * 0.15, H + 0.6 + 1.3, -d * 0.15);
    B.win(0.5, 0.7, { x: -w * 0.15, y: H + 1.9, z: -d * 0.15 + cd / 2 + 0.04 });
    par(cw, cd, H + 3.2); B.box(cw + 0.2, 0.2, cd + 0.2, P.stone, -w * 0.15, H + 3.2, -d * 0.15);
    top = H + 3.7;
  }
  if (big || rng() < 0.3) {
    const r = big ? 5.5 : Math.min(w, d) * 0.28, gold = big || rng() < 0.4;
    B.cyl(r * 0.95, r * 0.95, big ? 2.2 : 0.5, 16, P.wall, big ? 0 : w * 0.2, H + 0.6 + (big ? 1.1 : 0.25), big ? 0 : d * 0.2);
    B.add(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), gold ? [0.96, 0.76, 0.3] : [0.2, 0.62, 0.66], { x: big ? 0 : w * 0.2, y: H + 0.6 + (big ? 2.2 : 0.5), z: big ? 0 : d * 0.2 });
    B.add(new THREE.ConeGeometry(0.12, big ? 1.6 : 0.8, 6), [0.96, 0.78, 0.3], { x: big ? 0 : w * 0.2, y: H + 0.6 + (big ? 2.2 : 0.5) + r + (big ? 0.6 : 0.3), z: big ? 0 : d * 0.2 });
    if (big) top = H + 3 + r;
  }
  if (big) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (w / 2 + 1.5), z = sz * (d / 2 + 1.5);
    B.cyl(0.9, 1.1, 16, 10, P.wall, x, 7.5, z);
    B.cyl(1.3, 1.3, 0.4, 10, P.stone, x, 12, z);
    B.add(new THREE.SphereGeometry(1.0, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), [0.96, 0.76, 0.3], { x, y: 15.5, z });
    B.add(new THREE.ConeGeometry(0.08, 1.2, 5), [0.96, 0.78, 0.3], { x, y: 17, z });
  }
  return { hw: w / 2 + 0.2 + (big ? 2.6 : 0), hd: d / 2 + 0.2 + (big ? 2.6 : 0), top };
}
const HOUSE_FN = { velmar: houseVelmar, hild: houseHild, lunx: houseLunx, zar: houseZar };
function placeHouse(s, id, x, z, ry, w, d, fl, rng, big) {
  const B = sbGroup(x, s.y, z, ry);
  const r = HOUSE_FN[id](B, w, d, fl, rng, big);
  addStatic(x, z, s.y, [aabb(x, z, r.hw, r.hd, s.y - 2, s.y + r.top, ry)]);
}

// ---------- Детали поселений ----------
function windmill(scene, x, y, z, ry) {
  const B = sbGroup(x, y, z, ry), P = PAL.velmar;
  B.cyl(1.7, 2.5, 9, 10, P.wall, 0, 4.5, 0);
  B.box(1.1, 2.0, 0.14, P.door, 0, 1.0, 2.35, { rx: -0.08 });
  B.win(0.5, 0.7, { y: 5, z: 2.0 });
  B.add(new THREE.ConeGeometry(2.3, 2.6, 10), [0.84, 0.36, 0.22], { y: 10.3 });
  addStatic(x, z, y, [{ x0: x - 2.4, x1: x + 2.4, z0: z - 2.4, z1: z + 2.4, y0: y - 2, y1: y + 9 }]);
  const blades = new THREE.Group();
  const bp = [part(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 8), [0.4, 0.26, 0.16], { rx: Math.PI / 2 })];
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2;
    bp.push(part(new THREE.BoxGeometry(0.16, 5.2, 0.1), [0.45, 0.3, 0.18], { x: Math.sin(a) * 2.7, y: Math.cos(a) * 2.7, rz: -a }));
    bp.push(part(new THREE.BoxGeometry(1.1, 4.2, 0.04), [0.96, 0.93, 0.85], { x: Math.sin(a) * 3.0 + Math.cos(a) * 0.6, y: Math.cos(a) * 3.0 - Math.sin(a) * 0.6, z: 0.05, rz: -a }));
  }
  const bm = new THREE.Mesh(mergeParts(bp), GFX.vc); bm.castShadow = true;
  blades.add(bm);
  blades.position.set(x + Math.sin(ry) * 2.6, y + 8.6, z + Math.cos(ry) * 2.6);
  blades.rotation.y = ry;
  scene.add(blades);
  SET.anim.push({ obj: bm, kind: 'spin', sp: 0.6 + Math.random() * 0.3 });
}
function lampPost(x, y, z, id) {
  const B = sbGroup(x, y, z, 0);
  const dark = [0.2, 0.18, 0.18];
  if (id === 'lunx') {
    B.cyl(0.08, 0.1, 2.6, 6, [0.6, 0.14, 0.1], 0, 1.3, 0);
    B.box(0.9, 0.1, 0.1, [0.6, 0.14, 0.1], 0.35, 2.6, 0);
    B.glow(new THREE.SphereGeometry(0.25, 8, 6), [1.8, 0.42, 0.24], { x: 0.7, y: 2.2, sy: 1.3 });
  } else if (id === 'zar') {
    B.cyl(0.12, 0.16, 2.4, 6, PAL.zar.stone, 0, 1.2, 0);
    B.glow(new THREE.OctahedronGeometry(0.28, 0), [1.8, 1.1, 0.5], { y: 2.7 });
  } else {
    B.cyl(0.07, 0.1, 3.0, 6, dark, 0, 1.5, 0);
    B.box(0.42, 0.06, 0.42, dark, 0, 3.32, 0);
    B.glow(new THREE.BoxGeometry(0.3, 0.36, 0.3), [1.8, 1.3, 0.6], { y: 3.1 });
  }
  addStatic(x, z, y, [{ x0: x - 0.15, x1: x + 0.15, z0: z - 0.15, z1: z + 0.15, y0: y, y1: y + 3 }], { light: { color: id === 'lunx' ? 0xff6040 : 0xffc070, intensity: 1.5, y: 2.8 } });
}
function stall(x, y, z, ry, col) {
  const B = sbGroup(x, y, z, ry);
  B.box(2.8, 1.0, 0.9, [0.55, 0.36, 0.2], 0, 0.5, 0.6);
  for (const sx of [-1.35, 1.35]) for (const sz of [-0.1, 1.1]) B.cyl(0.06, 0.06, 2.6, 5, [0.45, 0.3, 0.18], sx, 1.3, sz);
  for (let k = 0; k < 6; k++) B.box(0.5, 0.08, 1.6, k % 2 ? [0.97, 0.95, 0.9] : col, -1.25 + k * 0.5, 2.6, 0.5, { rx: -0.2 });
  for (let k = 0; k < 5; k++) B.add(Ico(0.13, 0), [[0.9, 0.2, 0.2], [1, 0.7, 0.2], [0.4, 0.7, 0.3], [0.7, 0.4, 0.2], [0.9, 0.9, 0.6]][k], { x: -0.9 + k * 0.45, y: 1.1, z: 0.7 });
  addStatic(x, z, y, [aabb(x + Math.sin(ry) * 0.6, z + Math.cos(ry) * 0.6, 1.4, 0.5, y, y + 1.0, ry)]);
}
function waypoint(scene, s, x, z) {
  const y = terrainH(x, z) - 0.05;
  const B = sbGroup(x, y, z, 0), st = [0.7, 0.72, 0.76];
  B.cyl(1.3, 1.5, 0.5, 8, st, 0, 0.25, 0);
  B.cyl(0.9, 1.1, 0.5, 8, [0.8, 0.82, 0.86], 0, 0.75, 0);
  B.cyl(0.35, 0.5, 2.0, 6, st, 0, 2.0, 0);
  B.box(1.4, 0.12, 0.12, [0.85, 0.75, 0.4], 0, 3.0, 0);
  const id = WORLD.waypoints.length;
  const mat = new THREE.MeshBasicMaterial({ color: 0x8090a0 });
  const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), mat);
  cr.scale.set(1, 1.6, 1); cr.position.set(x, y + 4.0, z);
  scene.add(cr);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.05, 6, 24), mat);
  ring.position.set(x, y + 4.0, z); ring.rotation.x = Math.PI / 2;
  scene.add(ring);
  const wp = { id, x, z, y, name: s.name, realm: s.realm, crystal: cr, ring, mat };
  WORLD.waypoints.push(wp);
  SET.crystals.push(wp);
  addStatic(x, z, y, [{ x0: x - 1.2, x1: x + 1.2, z0: z - 1.2, z1: z + 1.2, y0: y - 1, y1: y + 0.5 }, { x0: x - 0.4, x1: x + 0.4, z0: z - 0.4, z1: z + 0.4, y0: y, y1: y + 3 }], { type: 'waypoint', wp, light: { color: 0x60d0ff, intensity: 0.9, y: 4 } });
  return wp;
}
function fountain(x, y, z, id) {
  const B = sbGroup(x, y, z, 0), st = PAL[id].stone;
  B.cyl(4.6, 4.8, 0.8, 20, st, 0, 0.1, 0);
  B.cyl(4.2, 4.2, 0.1, 20, [0.35, 0.72, 0.85], 0, 0.42, 0);
  B.cyl(0.8, 1.0, 1.6, 10, st, 0, 1.0, 0);
  B.cyl(1.6, 1.4, 0.3, 14, st, 0, 1.9, 0);
  B.cyl(0.5, 0.7, 1.0, 10, st, 0, 2.5, 0);
  // статуя героя
  const sc = [0.86, 0.86, 0.82];
  B.cyl(0.35, 0.55, 1.6, 10, sc, 0, 3.8, 0);
  B.add(new THREE.SphereGeometry(0.28, 10, 8), sc, { y: 4.85 });
  B.box(0.12, 1.5, 0.12, sc, 0.45, 5.0, 0, { rz: -0.3 });
  B.box(0.06, 1.2, 0.18, [0.9, 0.85, 0.6], 0.68, 6.1, 0, { rz: -0.3 });
  addStatic(x, z, y, [{ x0: x - 4.6, x1: x + 4.6, z0: z - 4.6, z1: z + 4.6, y0: y - 1, y1: y + 0.5 }, { x0: x - 1, x1: x + 1, z0: z - 1, z1: z + 1, y0: y, y1: y + 6 }]);
}
function cityWalls(s, id) {
  const H = 46, y = s.y, P = PAL[id];
  const st = id === 'zar' ? [0.84, 0.7, 0.5] : id === 'hild' ? [0.5, 0.52, 0.56] : id === 'lunx' ? [0.62, 0.56, 0.5] : [0.68, 0.66, 0.62];
  const B = sbGroup(s.x, y, s.z, 0), cols = [];
  const gates = { e: true, w: true, s: true, n: false };
  const seg = (x0, x1, z0, z1) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, lw = x1 - x0, ld = z1 - z0;
    B.box(lw, 12, ld, st, cx, 0, cz);
    const along = lw > ld, len = along ? lw : ld;
    for (let t = 0.8; t < len - 0.4; t += 1.7) B.box(along ? 0.85 : lw + 0.1, 0.9, along ? ld + 0.1 : 0.85, st, along ? x0 + t : cx, 6.45, along ? cz : z0 + t);
    cols.push({ x0: s.x + x0, x1: s.x + x1, z0: s.z + z0, z1: s.z + z1, y0: y - 2, y1: y + 7 });
  };
  const T = 1.2, gw = 4.5;
  for (const [side, z] of [['n', -H], ['s', H]]) {
    if (gates[side]) { seg(-H, -gw, z - T, z + T); seg(gw, H, z - T, z + T); }
    else seg(-H, H, z - T, z + T);
  }
  for (const [side, x] of [['w', -H], ['e', H]]) {
    if (gates[side]) { seg(x - T, x + T, -H, -gw); seg(x - T, x + T, gw, H); }
    else seg(x - T, x + T, -H, H);
  }
  const bc = REALM_COL[id];
  const tower = (x, z, r, h) => {
    B.cyl(r, r * 1.1, h + 5, 12, st, x, h / 2 - 4, z);
    if (id === 'velmar' || id === 'hild') B.add(new THREE.ConeGeometry(r * 1.25, r * 1.6, 12), id === 'velmar' ? [0.3, 0.44, 0.68] : [0.36, 0.26, 0.18], { x, y: h - 1.5 + r * 0.8, z });
    else if (id === 'lunx') { lunxRoof(sbGroup(s.x + x, y + h - 1.5, s.z + z, 0), r * 1.1, r * 1.1, 0, r * 0.9, [0.2, 0.36, 0.38]); }
    else for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; B.box(0.7, 0.9, 0.7, st, x + Math.cos(a) * r, h - 1.05, z + Math.sin(a) * r, { ry: -a }); }
    for (let k = 0; k < 2; k++) B.win(0.4, 0.8, { x, y: 3 + k * 3, z: z + r * 1.04 });
    cols.push({ x0: s.x + x - r, x1: s.x + x + r, z0: s.z + z - r, z1: s.z + z + r, y0: y - 2, y1: y + h });
  };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) tower(sx * H, sz * H, 3.4, 12);
  const gate = (gx, gz) => {
    const along = gx === 0; // ворота в стене вдоль X
    for (const s2 of [-1, 1]) {
      const tx = along ? s2 * (gw + 1.6) : gx, tz = along ? gz : s2 * (gw + 1.6);
      B.box(3.2, 14, 3.2, st, tx, 1.5, tz);
      cols.push({ x0: s.x + tx - 1.6, x1: s.x + tx + 1.6, z0: s.z + tz - 1.6, z1: s.z + tz + 1.6, y0: y - 2, y1: y + 8.5 });
      B.box(along ? 1.2 : 0.06, 3.2, along ? 0.06 : 1.2, bc, along ? tx : gx + Math.sign(gx) * 1.65, 5.2, along ? gz + Math.sign(gz) * 1.65 : tz);
    }
    B.box(along ? gw * 2 : 2.6, 2.2, along ? 2.6 : gw * 2, st, gx, 6.9, gz);
    cols.push({ x0: s.x + gx - (along ? gw : 1.3), x1: s.x + gx + (along ? gw : 1.3), z0: s.z + gz - (along ? 1.3 : gw), z1: s.z + gz + (along ? 1.3 : gw), y0: y + 5.7, y1: y + 8 });
    for (const s2 of [-1, 1]) {
      const lx = along ? s2 * (gw + 1.6) : gx + Math.sign(gx) * 2.2, lz = along ? gz + Math.sign(gz) * 2.2 : s2 * (gw + 1.6);
      lampPost(s.x + lx, y, s.z + lz, id);
    }
  };
  if (gates.s) gate(0, H); if (gates.e) gate(H, 0); if (gates.w) gate(-H, 0);
  addStatic(s.x, s.z, y, cols);
}

// ---------- Постройка поселений ----------
function buildSettlements(scene, withPieces) {
  const W = WORLD;
  W.waypoints = []; SET.anim = []; SET.crystals = []; SET.statics = []; CHIMNEYS.length = 0;
  W.npcSpecs = [];
  for (const s of W.settlements) {
    const R = REALMS[s.realm], id = R.id, rng = mulberry32(W.seed + Math.round(s.x * 7 + s.z * 13));
    const names = NPC_NAMES[id].slice();
    const pickName = () => names.splice(Math.floor(rng() * names.length), 1)[0] || 'Странник';
    const look = (extra = {}) => Object.assign({ shirt: R.look.shirts[Math.floor(rng() * R.look.shirts.length)], hair: R.look.hairs[Math.floor(rng() * R.look.hairs.length)], pants: [0x3a2a1a, 0x2a2a3a, 0x4a3a2a][Math.floor(rng() * 3)], female: rng() < 0.5, eyes: [0x3a6ab8, 0x6a4a2a, 0x3a8a5a, 0x8a5a2a][Math.floor(rng() * 4)] }, extra);
    if (s.kind === 'capital') {
      cityWalls(s, id);
      fountain(s.x, s.y, s.z, id);
      waypoint(scene, s, s.x + 9, s.z + 9);
      // дворец / храм на севере
      placeHouse(s, id, s.x, s.z - 31, 0, id === 'lunx' ? 14 : id === 'hild' ? 22 : id === 'zar' ? 18 : 16, id === 'lunx' ? 12 : id === 'zar' ? 13 : 11, id === 'lunx' ? 3 : id === 'zar' ? 1 : 3, rng, true);
      // кварталы
      const lots = [-37, -27, -17, 17, 27, 37];
      for (const lx of lots) for (const lz of lots) {
        if (lz < -10 && Math.abs(lx) < 20) continue;
        if (rng() < 0.12) { // садик с деревом
          const t = id === 'zar' ? 'palm' : id === 'lunx' ? 'maple' : id === 'hild' ? 'pine' : 'oak';
          W.objects.push({ t, x: s.x + lx, y: terrainH(s.x + lx, s.z + lz), z: s.z + lz, s: 0.9 + rng() * 0.3, ry: rng() * 6.28, hp: RES[t].hp || 1, alive: true, respawn: 0, berries: false });
          continue;
        }
        const x = s.x + lx + (rng() - 0.5) * 1.5, z = s.z + lz + (rng() - 0.5) * 1.5;
        const D = Math.abs(lx) < Math.abs(lz) ? [-Math.sign(lx), 0] : [0, -Math.sign(lz)];
        const ry = Math.atan2(D[0], D[1]);
        const w = 5.8 + rng() * 2.2, d = 4.8 + rng() * 2, fl = rng() < (id === 'zar' ? 0.35 : 0.45) ? 2 : 1;
        placeHouse(s, id, x, z, ry, w, d, fl, rng, false);
      }
      if (id === 'velmar') windmill(scene, s.x - 38, s.y, s.z + 8, Math.PI / 2);
      // рынок
      const shops = [['general', -15, 4, Math.PI / 2], ['smith', 15, 4, -Math.PI / 2], ['food', -15, -6, Math.PI / 2]];
      for (const [shop, dx, dz, ry] of shops) {
        stall(s.x + dx, s.y, s.z + dz, ry, REALM_COL[id]);
        const nm = pickName();
        W.npcSpecs.push({ name: `${nm} · ${SHOPS[shop].title}`, short: nm, shop, realm: s.realm, x: s.x + dx - Math.sin(ry) * 0.4, z: s.z + dz - Math.cos(ry) * 0.4, yaw: ry, static: true, look: look({ hat: shop === 'smith' ? null : undefined, apron: shop !== 'general' }) });
      }
      // фонари
      for (let t = -40; t <= 40; t += 13) { if (Math.abs(t) < 15) continue; lampPost(s.x + 4.4, s.y, s.z + t, id); lampPost(s.x + t, s.y, s.z - 4.4, id); }
      // стража
      for (const [gx, gz] of [[0, 52], [52, 0], [-52, 0]]) for (const sd of [-1, 1]) {
        const x = s.x + gx + (gx === 0 ? sd * 3.2 : 0), z = s.z + gz + (gz === 0 ? sd * 3.2 : 0);
        W.npcSpecs.push({ name: 'Стражник', guard: true, realm: s.realm, x, z, yaw: Math.atan2(gx, gz), static: true, look: look({ shirt: 0x5a5e66, helmet: true, female: false, cape: (REALM_COL[id][0] * 255 << 16) | (REALM_COL[id][1] * 255 << 8) | (REALM_COL[id][2] * 255) }) });
      }
      for (let k = 0; k < 9; k++) {
        const a = rng() * 6.28, d = 8 + rng() * 28;
        W.npcSpecs.push({ name: pickName(), realm: s.realm, x: s.x + Math.cos(a) * d, z: s.z + Math.sin(a) * d, home: { x: s.x, z: s.z, r: 40 }, look: look() });
      }
    } else {
      waypoint(scene, s, s.x + 3, s.z - 3.5);
      const nh = 5 + Math.floor(rng() * 2), a0 = rng() * 6.28;
      for (let k = 0; k < nh; k++) {
        const a = a0 + k / nh * Math.PI * 2 + (rng() - 0.5) * 0.3, d = 15 + rng() * 4;
        const x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
        const ry = Math.atan2(s.x - x, s.z - z);
        placeHouse(s, id, x, z, Math.round(ry / (Math.PI / 2)) * (Math.PI / 2), 5.5 + rng() * 1.5, 4.6 + rng() * 1.2, 1, rng, false);
      }
      if (id === 'velmar') { const a = a0 + Math.PI / nh; windmill(scene, s.x + Math.cos(a) * 27, terrainH(s.x + Math.cos(a) * 27, s.z + Math.sin(a) * 27), s.z + Math.sin(a) * 27, a + Math.PI / 2); }
      const sa = a0 + Math.PI / nh * 3;
      const sx = s.x + Math.cos(sa) * 7, sz = s.z + Math.sin(sa) * 7, sry = Math.atan2(s.x - sx, s.z - sz) + Math.PI;
      stall(sx, s.y, sz, sry, REALM_COL[id]);
      const nm = pickName();
      W.npcSpecs.push({ name: `${nm} · Торговец`, short: nm, shop: 'village', realm: s.realm, x: sx - Math.sin(sry) * 0.4, z: sz - Math.cos(sry) * 0.4, yaw: sry, static: true, look: look({ apron: true }) });
      for (let k = 0; k < 4; k++) W.npcSpecs.push({ name: pickName(), realm: s.realm, x: s.x + (rng() - 0.5) * 16, z: s.z + (rng() - 0.5) * 16, home: { x: s.x, z: s.z, r: 20 }, look: look() });
      for (let k = 0; k < 3; k++) { const a = a0 + (k + 0.5) / 3 * Math.PI * 2; lampPost(s.x + Math.cos(a) * 10, s.y, s.z + Math.sin(a) * 10, id); }
      if (withPieces) {
        addPiece({ type: 'well', x: s.x - 3, y: s.y - 0.1, z: s.z + 3, rot: 0, village: true }, scene);
        addPiece({ type: 'campfire', x: s.x + 4, y: s.y, z: s.z + 3.5, rot: 0, village: true }, scene);
        addPiece({ type: 'workbench', x: s.x - 5, y: s.y, z: s.z - 2, rot: 1, village: true }, scene);
        if (s === W.startVillage) addPiece({ type: 'chest', x: s.x - 2, y: s.y, z: s.z - 6, rot: 0, village: true, items: { bread: 3, flask_water: 1, stick: 3, torch: 1 } }, scene);
      }
    }
    sbFlush(scene);
  }
  // мосты
  for (const b of W.bridges || []) {
    const B = sbGroup(b.x, b.y, b.z, b.a);
    B.box(3.6, 0.3, 2.3, [0.55, 0.38, 0.22], 0, -0.15, 0);
    for (const sx of [-1.75, 1.75]) { B.box(0.12, 0.8, 2.3, [0.45, 0.3, 0.18], sx, 0.4, 0); B.cyl(0.14, 0.14, b.y + 2.5, 6, [0.4, 0.27, 0.16], sx, -(b.y + 2.5) / 2, 0); }
    addStatic(b.x, b.z, b.y, [{ x0: b.x - 1.8, x1: b.x + 1.8, z0: b.z - 1.8, z1: b.z + 1.8, y0: b.y - 0.4, y1: b.y }]);
  }
  sbFlush(scene);
  SET.chimneys = CHIMNEYS.map(c => new THREE.Vector3(c[0], c[1], c[2]).applyMatrix4(c[3]));
}
function updateRealmAnim(dt) {
  for (const a of SET.anim) if (a.kind === 'spin') a.obj.rotation.z += dt * a.sp;
  const t = GFX.time.value;
  for (const w of SET.crystals) {
    const on = GAME.discovered['wp' + w.id];
    w.crystal.rotation.y += dt * (on ? 1.2 : 0.3);
    w.crystal.position.y = w.y + 4.0 + Math.sin(t * 1.5 + w.id) * 0.15;
    w.ring.position.y = w.crystal.position.y;
    w.ring.rotation.z += dt * 0.5;
    w.mat.color.setRGB(on ? 0.5 : 0.5, on ? 1.4 : 0.55, on ? 1.8 : 0.62);
  }
}
