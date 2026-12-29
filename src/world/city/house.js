import { RNG } from '../../core/rng.js';
import { lerp, clamp } from '../../core/math.js';
import { Kit, boxOn, mixc, tint, EM } from './kit.js';
import { TRADES, like } from '../names.js';
import { signBoard, barrel, crate, pot, woodpile, bench, sack } from './props.js';
import { hipRoof, flatRoof, logEnds, crossBoards, turfTufts } from './styles.js';

// Жилой дом: единая раскладка (стены, проёмы, лестница, очаг, комнаты), по которой строятся
// и фасад, и внутренность.

export const T = 0.24;               // толщина стен
export const STAIR_W = 0.96;

/** Раскладка дома в его осях: фасад смотрит на +Z. */
export function houseLayout(h, plan) {
  if (h.layout) return h.layout;
  const r = new RNG(h.seed), hx = h.w / 2, hz = h.d / 2, S = h.stairSide, L = { hx, hz, S, floors: [], windows: [] };
  let y = 0;
  for (let k = 0; k < h.floors; k++) { const zf = hz + (k === 0 ? 0 : k === 1 ? h.jetty : h.jetty * 1.65); L.floors.push({ k, y0: y, y1: y + h.fh[k], zf, zb: -hz }); y += h.fh[k]; }
  L.top = y;
  // лестница: вдоль боковой стены, снизу у входа — вверх вглубь
  const sx1 = S * (hx - T), sx0 = S * (hx - T - STAIR_W);
  L.stair = h.floors > 1 ? { x0: Math.min(sx0, sx1), x1: Math.max(sx0, sx1), runs: [] } : null;
  for (let k = 0; k + 1 < h.floors; k++) {
    const run = h.fh[k] * 1.12, zA = hz - T - 1.25, zB = zA - run;
    // проём начинается так, чтобы голова не упёрлась в потолок: чем ниже этаж, тем он длиннее
    L.stair.runs.push({ k, zA, zB, yA: L.floors[k].y0, yB: L.floors[k].y1, hole: [L.stair.x0, zB, L.stair.x1, zA - clamp(run - 2.72, 0.06, run * 0.25)] });
  }
  // очаг и труба у противоположной стены
  const chx = -S * (hx - T);
  L.hearth = { x: chx, z: clamp(h.chimZ, -hz + 1.4, hz - 2.2), w: h.fireW || 1.5, d: h.fireD || 0.62, face: S };
  // соседи: глухая сторона без окон
  const blocked = (lx, lz) => { const x = h.rect.wx(lx, lz), z = h.rect.wz(lx, lz); for (const o of plan.houses) if (o !== h && Math.abs((o.y ?? 0) - (h.y ?? 0)) < 6 && Math.abs(o.rect.x - x) < 14 && Math.abs(o.rect.z - z) < 14 && o.rect.contains(x, z, 0.1)) return true; return false; };
  L.sideFree = { '-1': !blocked(-hx - 1.1, 0) && !blocked(-hx - 1.1, hz * 0.7) && !blocked(-hx - 1.1, -hz * 0.7), 1: !blocked(hx + 1.1, 0) && !blocked(hx + 1.1, hz * 0.7) && !blocked(hx + 1.1, -hz * 0.7) };
  L.backFree = !blocked(0, -hz - 1.2);
  // двери
  const shop = TRADES[h.trade]?.shop && h.zone === 'core';
  const dx = clamp(h.doorX, -hx + 1.15, hx - 1.15);
  L.door = { x: dx, w: h.doorW || 1.02, h: h.doorH || 2.08, wall: 'f' };
  L.back = h.backDoor && L.backFree ? { x: -S * hx * 0.3, w: 0.92, h: 2.0, wall: 'b' } : null;
  // стены по этажам: проёмы в координатах u (слева направо, если смотреть снаружи)
  L.walls = [];
  for (const f of L.floors) {
    const k = f.k, W2 = h.winW || (h.rich > 0.6 ? 0.98 : 0.84), H2 = h.winH ? h.winH[k] : k === 0 ? 1.12 : 1.16, v = f.y0 + (k === 0 ? 0.98 : 0.86);
    const arch = h.arches ? h.arches(k) : h.low === 'stone' && k === 0 && h.seed % 3 === 0;
    const put = (holes, L0, n, avoid, w = W2, hh = H2, vv = v) => { // n окон равномерно, минуя занятые отрезки
      for (let i = 0; i < n; i++) { const c = (i + 0.5) / n * L0, u = c - w / 2; if (u < 0.32 || u + w > L0 - 0.32) continue; if (avoid.some(([a, b]) => u + w > a && u < b)) continue; holes.push({ u, v: vv, w, h: hh, kind: 'win', arch: arch || undefined }); }
    };
    // фасад
    const fr = [], len = h.w;
    if (k === 0) {
      const u = dx + hx - L.door.w / 2; fr.push({ u, v: 0, w: L.door.w, h: L.door.h, kind: 'door' });
      if (shop) { // витрина с откидным прилавком
        const left = u - 0.55, right = len - (u + L.door.w) - 0.55, big = Math.max(left, right), w = Math.min(2.1, big - 0.35);
        if (w > 1.1) { const uu = right > left ? u + L.door.w + 0.55 + (big - 0.3 - w) / 2 : 0.3 + (big - 0.3 - w) / 2; fr.push({ u: uu, v: 0.92, w, h: 1.25, kind: 'win', shop: true }); }
        const oth = Math.min(left, right); if (oth > 1.4) fr.push({ u: right > left ? (oth - W2) / 2 + 0.15 : u + L.door.w + 0.4 + (oth - W2) / 2, v, w: W2, h: H2, kind: 'win' });
      } else put(fr, len, Math.max(2, Math.round((len - 0.6) / 1.75)), [[u - 0.32, u + L.door.w + 0.32]]);
    } else put(fr, len, Math.max(2, Math.round((len - 0.5) / (h.zone === 'core' ? 1.45 : 1.85))), []);
    if (k === 1 && h.balcony && fr.length) { const c = dx + hx, q = fr.reduce((m, o) => (Math.abs(o.u + o.w / 2 - c) < Math.abs(m.u + m.w / 2 - c) ? o : m)); const m = q.u + q.w / 2; q.w = 1.0; q.u = m - 0.5; q.v = f.y0 + 0.06; q.h = 2.0; q.arch = undefined; q.tall = true; } // выход на балкон
    // бока: лестница и очаг закрывают часть стены
    const sideHoles = (side) => {
      const out = [], D = f.zf - f.zb; if (!L.sideFree[side]) return out;
      // правая стена идёт от фасада вглубь, левая — из глубины к фасаду
      const toU = (z) => (side > 0 ? f.zf - z : z - f.zb), av = [];
      if (side === S && L.stair) for (const s of L.stair.runs) { const a = toU(s.zA + 0.2), b = toU(s.zB - 0.2); av.push([Math.min(a, b), Math.max(a, b)]); }
      if (side === -S) { const a = toU(L.hearth.z - 0.95), b = toU(L.hearth.z + 0.95); av.push([Math.min(a, b), Math.max(a, b)]); }
      put(out, D, Math.max(2, Math.round(D / 2.6)), av); return out;
    };
    const bk = [];
    if (L.backFree) { let av = []; if (k === 0 && L.back) { const u = hx - L.back.x - L.back.w / 2; bk.push({ u, v: 0, w: L.back.w, h: L.back.h, kind: 'door' }); av = [[u - 0.3, u + L.back.w + 0.3]]; } put(bk, h.w, Math.max(2, Math.round(h.w / 2.6)), av); }
    L.walls.push({ f: { a: [-hx, f.zf], b: [hx, f.zf], holes: fr }, r: { a: [hx, f.zf], b: [hx, f.zb], holes: sideHoles(1) }, b: { a: [hx, f.zb], b: [-hx, f.zb], holes: bk }, l: { a: [-hx, f.zb], b: [-hx, f.zf], holes: sideHoles(-1) } });
  }
  h.holes?.(L); // здание само решает, где у него окна
  L.shop = shop && L.walls[0].f.holes.some((q) => q.shop);
  // комнаты: перегородка, если дом глубокий
  L.rooms = []; L.parts = [];
  for (const f of L.floors) {
    const zi1 = f.zf - T, zi0 = f.zb + T, deep = zi1 - zi0, k = f.k, two = deep > 6.9 && (k > 0 || r.chance(0.75));
    const x0 = -hx + T, x1 = hx - T;
    if (two) {
      const zs = L.stair ? L.stair.runs[Math.min(k, L.stair.runs.length - 1)] : null;
      const zp = clamp(k === 0 ? zi0 + deep * r.range(0.34, 0.42) : zi0 + deep * r.range(0.44, 0.54), zi0 + 2.3, zi1 - 2.9);
      // проход рядом с лестницей; если лестницы нет — ближе к середине
      const inner = L.stair ? S * (hx - T - STAIR_W - 0.62) : S * (hx * 0.35);
      L.parts.push({ k, z: zp, x0, x1, doorX: inner, w: 0.92, h: 2.02, stairGap: L.stair && zs ? true : false });
      L.rooms.push({ k, x0, x1, z0: zp + 0.06, z1: zi1, front: true }, { k, x0, x1, z0: zi0, z1: zp - 0.06, front: false });
    } else L.rooms.push({ k, x0, x1, z0: zi0, z1: zi1, front: true, back: true });
  }
  h.layout = L; return L;
}

const wallMat = (h, kind, k) => (g) => {
  if (kind === 'log') g.mat('logs', k ? tint(h.logs, 1.04) : h.logs); else if (kind === 'adobe') g.mat('adobe', k ? tint(h.plaster, 1.03) : h.plaster); else if (kind === 'shake') g.mat('shingle', h.logs); else if (kind === 'marble') g.mat('marble', h.plaster); else if (kind === 'stone') g.mat('rubble', h.stone); else if (kind === 'plank') g.mat('planks', h.plank || mixc(h.beam, '#a08060', 0.42), { rot: 1 }); else if (kind === 'ashlar') g.mat('ashlar', k ? tint(h.stone, 1.03) : h.stone); else if (kind === 'brick') g.mat('brick', '#a8604a'); else g.mat('plaster', k ? tint(h.plaster, 1.02) : h.plaster);
};

/** Наружный облик дома. */
export function buildHouse(h, plan, out, env) {
  const L = houseLayout(h, plan), r = new RNG(h.seed ^ 0x51ab), { hx, hz } = L;
  const K = new Kit({ rect: h.rect, y: h.y, out, col: env.col, rng: r, lights: env.lights, acts: env.acts });
  const { base, near, far, cloth } = out, kinds = L.floors.map((f) => (f.k === 0 ? h.low : h.high)), beamC = h.beam;
  const depth = h.y - h.lo + 0.7;
  // цоколь
  base.mat('rubble', tint(h.stone, 0.9)); base.ao(0.9);
  const ph = kinds[0] === 'stone' ? 0.02 : 0.38, o = 0.055;
  if (h.foot) h.foot(K, h, L, env); else if (kinds[0] === 'stone') base.box(-hx - o, -depth, -hz - o, hx + o, 0.02, hz + o, 'yY'); else {
    const X = hx + o, Z = hz + o, side = (s, D) => { // передняя и задняя полосы с разрывом под дверь
      const z0 = s > 0 ? hz - 0.1 : -Z, z1 = s > 0 ? Z : 0.1 - hz, k = s > 0 ? 'z' : 'Z'; if (!D) { base.box(-X, 0.02, z0, X, ph, z1, 'yxX' + k); return; }
      const w = D.w / 2 + 0.1; base.box(-X, 0.02, z0, D.x - w, ph, z1, 'yx' + k); base.box(D.x + w, 0.02, z0, X, ph, z1, 'yX' + k);
    };
    base.box(-hx - o, -depth, -hz - o, hx + o, 0.02, hz + o, 'yY');
    base.box(-X, 0.02, -Z, X, ph, Z, 'yYzZ'); side(1, L.door); side(-1, L.back);
    base.quad([hx + o, ph, hz + o], [hx + o, ph, -hz - o], [hx, ph, -hz], [hx, ph, hz]); base.quad([-hx - o, ph, -hz - o], [-hx - o, ph, hz + o], [-hx, ph, hz], [-hx, ph, -hz]);
  }
  const frame = tint(beamC, 1.25), shut = h.shutters ? h.accent : null, blooms = h.boxes ? [r.pick(['#d8443a', '#e2723c', '#d95f8c']), '#f3e9dc', r.pick(['#e8b23a', '#a66bc0', '#d8443a'])] : null;
  for (const f of L.floors) {
    const k = f.k, W = L.walls[k], kind = kinds[k], mat = wallMat(h, kind === 'timber' ? 'plaster' : kind, k);
    for (const s of ['f', 'r', 'b', 'l']) {
      const w = W[s], rev = h.reveal ? (g) => g.mat(h.reveal[0], h.reveal[1]) : kind === 'stone' ? (g) => g.mat('ashlar', tint(h.stone, 1.12)) : (g) => g.mat('beam', frame);
      const R = K.wall(w.a, w.b, f.y0, f.y1, { t: T, out: mat, holes: w.holes, reveal: rev });
      for (const q of w.holes) {
        if (q.kind !== 'win') continue;
        const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), room = q.u > q.w / 2 + 0.1 && q.u + q.w * 1.5 + 0.1 < len && !w.holes.some((p) => p !== q && p.u < q.u + q.w * 1.5 + 0.08 && p.u + p.w > q.u - q.w / 2 - 0.08);
        K.window(R, q, { frame, lattice: h.lattice, shutters: shut && room && !q.shop && !q.arch ? shut : null, box: blooms && s === 'f' && k > 0 && !q.shop ? blooms : null, sill: !!q.shop || !h.trim?.ownSill, sillMat: h.reveal ? (g) => g.mat(h.reveal[0], h.reveal[1]) : kind === 'stone' ? undefined : (g) => g.mat('beam', frame) }); if (h.trim) h.trim.window?.(K, h, R, q, k, s);
        if (kind === 'stone' && !h.trim?.ownSill) { near.mat('ashlar', tint(h.stone, 1.14)); if (!q.arch) boxOn(near, R.P, q.u - 0.14, q.v + q.h, q.u + q.w + 0.14, q.v + q.h + 0.2, 0, 0.05); }
        if (q.shop) { shopFront(near, cloth, R, q, h, r); const c = R.P(q.u + q.w / 2, 0, 0.25); K.solidR(c[0], c[2], q.w / 2 + 0.06, 0.25, R.ry, q.v - 0.5, q.v + 0.14); }
      }
      if (h.trim) h.trim.wall?.(K, h, L, f, R, w.holes, s, r); else if (kind === 'timber') timberFrame(base, near, R, w.holes, f, beamC, r, s, h);
      else if (kind === 'stone') quoins(base, R, f, h, s);
      else if (kind === 'plaster' && k === 0) { base.mat('beam', beamC); }
    }
    if (kind === 'log') logEnds(near, L, h, f, h.logs);
    // выступ этажа: балки и консоли
    if (k > 0 && f.zf > L.floors[k - 1].zf + 0.02) {
      const z0 = L.floors[k - 1].zf, z1 = f.zf; base.mat('planks', tint(beamC, 1.1), { ao: 0.5 }); base.quad([-hx, f.y0, z0], [hx, f.y0, z0], [hx, f.y0, z1], [-hx, f.y0, z1]);
      base.mat('beam', beamC); boxOn(base, (u, v, d) => [u - hx, v, z1 + d], 0, f.y0 - 0.1, h.w, f.y0 + 0.12, -0.02, 0.07);
      const n = Math.max(3, Math.round(h.w / 0.95)); near.mat('beam', tint(beamC, 0.92));
      for (let i = 0; i <= n; i++) { const x = lerp(-hx + 0.12, hx - 0.12, i / n); near.box(x - 0.065, f.y0 - 0.2, z0 - 0.02, x + 0.065, f.y0 - 0.04, z1 + 0.03, 'z'); }
      for (const x of [-hx + 0.12, hx - 0.12]) near.beam([x, f.y0 - 0.75, z0 + 0.02], [x, f.y0 - 0.14, z1 - 0.02], 0.13, 0.13, [1, 0, 0]);
    }
  }
  // крыша
  const zf = L.floors[L.floors.length - 1].zf, ax = h.gableFront ? 'z' : 'x', topKind = kinds[kinds.length - 1]; if (h.roofKind) { otherRoof(K, h, L, zf, r, frame, env); K.done(); return; }
  const roof = { axis: ax, layer: h.roof, color: h.roofCol, ...(h.roof === 'grass' ? { thick: 0.27 } : {}), verge: tint(beamC, 1.1), over: h.eave ?? (h.roof === 'thatch' ? 0.5 : 0.42), end: h.verge ?? (h.roof === 'thatch' ? 0.4 : 0.32) };
  const yR = K.gable(-hx, hx, -hz, zf, L.top, h.pitch, roof);
  const gm = wallMat(h, topKind === 'timber' ? 'plaster' : topKind === 'stone' ? (h.seed & 1 ? 'plank' : 'stone') : topKind, 1);
  K.pediment(ax, 1, -hx, hx, -hz, zf, L.top, h.pitch, gm); K.pediment(ax, -1, -hx, hx, -hz, zf, L.top, h.pitch, gm);
  gableTrim(base, near, far, out.glass, K, h, L, ax, zf, topKind, r, frame); if (h.cross) crossBoards(K, ax, -hx, hx, -hz, zf, L.top, h.pitch, roof.end, h.crossCol || beamC, h.cross > 1); if (h.roof === 'grass') turfTufts(K, ax, -hx, hx, -hz, zf, L.top, h.pitch, r);
  h.ridge = h.y + yR;
  if (h.dormers) for (let i = 0; i < h.dormers; i++) dormer(K, h, h.dormers === 1 ? 0.06 * h.w : (i - (h.dormers - 1) / 2) * h.w * (h.dormers === 2 ? 0.46 : 0.28), zf, L.top, frame, r);
  // труба
  const cx = -L.S * (hx - T - 0.12), cz = L.hearth.z, half = ax === 'x' ? (zf + hz) / 2 : hx, mid = ax === 'x' ? (zf - hz) / 2 : 0, off = Math.abs((ax === 'x' ? cz : cx) - mid);
  const yc = L.top + (half - off) * h.pitch, top = Math.max(yc + 1.0, L.top + half * h.pitch + 0.55);
  base.mat(h.low === 'stone' ? 'rubble' : 'brick', h.low === 'stone' ? tint(h.stone, 0.95) : '#a5634c'); const yb = Math.max(yc - 0.7, L.top + 0.02); /* низ трубы не выглядывает из потолка */ base.boxc(cx, yb, cz, 0.66, top - yb, 0.8, 'y');
  base.mat('ashlar', '#a39a8b'); base.boxc(cx, top, cz, 0.8, 0.13, 0.94); near.mat('metal', '#2a2623', { ao: 0.4 }); near.boxc(cx, top + 0.13, cz, 0.42, 0.012, 0.52, 'y');
  if (env.smoke) env.smoke.push({ x: h.rect.wx(cx, cz), y: h.y + top + 0.2, z: h.rect.wz(cx, cz), h, rate: r.range(0.5, 1) });
  entry(K, h, L, kinds, frame, r, env);
  K.done();
}

/** Двери, вывеска и всё, что стоит у порога. */
function entry(K, h, L, kinds, frame, r, env) {
  const { base, near } = K.out, { hz } = L;
  // двери
  doorway(K, h, L, L.door, hz, 1, kinds[0], frame, env); if (L.back) doorway(K, h, L, L.back, -hz, -1, kinds[0], frame, env);
  // вывеска ремесла
  const tr = TRADES[h.trade];
  if (tr?.sign && (h.zone !== 'edge' || r.chance(0.6))) {
    const x = L.door.x + (L.door.x > 0 ? -1 : 1) * 0.95, y = L.floors.length > 1 && h.jetty ? 2.42 : 2.62, z = hz + (h.jetty ? 0.02 : 0);
    near.push().move(x, y, z); signBoard(near, tr.sign, h.accent); near.pop();
  }
  // уют у порога
  if (h.trim?.yard) h.trim.yard(K, h, L, r, env); else dooryard(K, h, L, r, env);
  if (h.ivy) ivy(base, L, h, r);
}

/** Плоская или шатровая крыша: дома Сахрима и Лорентии. */
function otherRoof(K, h, L, zf, r, frame, env) {
  const { hx, hz } = L, { base, near } = K.out, kinds = L.floors.map((f) => (f.k === 0 ? h.low : h.high));
  if (h.roofKind === 'own') { h.ridge = h.y + h.roofFn(K, h, L, zf, r, env); entry(K, h, L, kinds, frame, r, env); return; } if (h.roofKind === 'flat') h.ridge = h.y + flatRoof(K, h, -hx, hx, -hz, zf, L.top, { ph: h.parapet, steps: h.steps, horns: h.horns }); else h.ridge = h.y + hipRoof(K, -hx, hx, -hz, zf, L.top, h.pitch, { layer: h.roof, color: h.roofCol, over: h.eave ?? 0.5, verge: tint(h.beam, 1.1), brackets: true });
  // труба: у шатровой крыши — кирпичная, у плоской — глиняный дымник за парапетом
  const cx = -L.S * (hx - T - 0.3), cz = L.hearth.z, top = h.roofKind === 'flat' ? L.top + 1.15 : Math.max(L.top + 1.2, h.ridge - h.y - 0.1), yb = L.top + 0.02; if (h.roofKind === 'flat') { base.mat('adobe', tint(h.plaster, 0.95)); base.boxc(cx, yb, cz, 0.6, top - yb, 0.6, 'yY'); base.boxc(cx, top, cz, 0.74, 0.12, 0.74); near.mat('plain', '#2a221c'); near.boxc(cx, top + 0.12, cz, 0.36, 0.012, 0.36, 'y'); } else { base.mat('plaster', tint(h.plaster, 0.96)); base.boxc(cx, yb, cz, 0.6, top - yb, 0.72, 'yY'); base.mat('tile', h.roofCol); base.boxc(cx, top, cz, 0.8, 0.1, 0.92); near.mat('metal', '#2a2623', { ao: 0.4 }); near.boxc(cx, top + 0.1, cz, 0.36, 0.012, 0.46, 'y'); }
  K.solid(cx - 0.32, cz - 0.38, cx + 0.32, cz + 0.38, yb, top + 0.1); if (env.smoke) env.smoke.push({ x: h.rect.wx(cx, cz), y: h.y + top + 0.25, z: h.rect.wz(cx, cz), h, rate: r.range(0.4, 0.8) });
  if (h.trim?.roof) h.trim.roof(K, h, L, zf, r, env); entry(K, h, L, kinds, frame, r, env);
}

/** Фахверк: стойки, обвязка, подкосы. Лицевые плоскости — в общей сетке, толщина — вблизи. */
export function timberFrame(base, near0, W, holes, f, color, r, side, h) {
  const near = near0.fine || near0;
  const { P, L } = W, d = 0.045, y0 = f.y0, y1 = f.y1;
  const slab = (u0, v0, u1, v1) => {
    base.mat('beam', color, { rot: v1 - v0 > u1 - u0 ? 1 : 0, u: u0 * 3.1, v: v0 }); base.quad(P(u0, v0, d), P(u1, v0, d), P(u1, v1, d), P(u0, v1, d));
    near.mat('beam', tint(color, 0.8)); near.quad(P(u1, v0, d), P(u1, v0, 0), P(u1, v1, 0), P(u1, v1, d)); near.quad(P(u0, v0, 0), P(u0, v0, d), P(u0, v1, d), P(u0, v1, 0)); near.quad(P(u0, v1, d), P(u1, v1, d), P(u1, v1, 0), P(u0, v1, 0)); near.quad(P(u0, v0, 0), P(u1, v0, 0), P(u1, v0, d), P(u0, v0, d));
  };
  const diag = (a, b, w = 0.13) => { // подкос из точки a в точку b
    const du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv), nu = -dv / l * w / 2, nv = du / l * w / 2, D = d - 0.008;
    base.mat('beam', color); const s = base.n, q = [[a[0] - nu, a[1] - nv], [b[0] - nu, b[1] - nv], [b[0] + nu, b[1] + nv], [a[0] + nu, a[1] + nv]];
    const cr = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]), pts = cr > 0 ? q : q.slice().reverse(); base.poly(pts.map((p) => P(p[0], p[1], D))); void s;
    near.mat('beam', tint(color, 0.78)); for (let i = 0; i < 4; i++) { const m = pts[i], n = pts[(i + 1) % 4]; near.poly([P(m[0], m[1], 0), P(n[0], n[1], 0), P(n[0], n[1], D), P(m[0], m[1], D)]); }
  };
  slab(0, y0, L, y0 + 0.17); slab(0, y1 - 0.17, L, y1);
  const posts = [[0, 0.19], [L - 0.19, L]];
  const e = 0.004; /* брусья чуть заходят в проём: край стены под ними не просвечивает */ for (const q of holes) { posts.push([q.u - 0.13, q.u + e], [q.u + q.w - e, q.u + q.w + 0.13]); if (q.kind === 'win') { slab(q.u, q.v - 0.13, q.u + q.w, q.v + e); slab(q.u, q.v + q.h - e, q.u + q.w, Math.min(y1 - 0.17, q.v + q.h + 0.13)); } else if (q.v + q.h < y1 - 0.3) slab(q.u, q.v + q.h - e, q.u + q.w, q.v + q.h + 0.15); }
  posts.sort((a, b) => a[0] - b[0]);
  // объединяем и добавляем промежуточные стойки
  const pp = []; for (const p of posts) { const l = pp[pp.length - 1]; if (l && p[0] < l[1] + 0.05) l[1] = Math.max(l[1], p[1]); else pp.push(p.slice()); }
  const inHole = (a, b) => holes.some((q) => q.u < b - 0.01 && q.u + q.w > a + 0.01), vm = y0 + (y1 - y0) * 0.48, bays = [];
  for (let i = 0; i < pp.length; i++) {
    slab(pp[i][0], y0 + 0.17, pp[i][1], y1 - 0.17);
    if (i + 1 < pp.length) { const a = pp[i][1], b = pp[i + 1][0]; if (!inHole(a, b) && b - a > 0.2) { const n = Math.max(1, Math.round((b - a) / 1.25)); for (let k = 0; k < n; k++) { const x0 = a + (b - a) * k / n, x1 = a + (b - a) * (k + 1) / n; if (k) slab(x0 - 0.065, y0 + 0.17, x0 + 0.065, y1 - 0.17); bays.push([k ? x0 + 0.065 : x0, k + 1 < n ? x1 - 0.065 : x1]); } } }
  }
  const style = h.seed % 4;
  bays.forEach(([a, b], i) => {
    const w = b - a, lo = y0 + 0.17, hi = y1 - 0.17; if (w < 0.28) return;
    const edge = i === 0 || i === bays.length - 1;
    if (edge && w > 0.45) { const left = i === 0; if (bays.length === 1) { diag([a, lo], [(a + b) / 2, hi]); diag([b, lo], [(a + b) / 2, hi]); } else diag(left ? [a, lo] : [b, lo], left ? [b, hi] : [a, hi]); } else if (style === 0 && w > 0.5) { slab(a, vm - 0.06, b, vm + 0.06); } else if (style === 1 && w > 0.6) { diag([a, lo], [b, vm]); diag([b, lo], [a, vm]); slab(a, vm - 0.055, b, vm + 0.055); } else if (style === 2 && w > 0.5) { slab(a, vm - 0.06, b, vm + 0.06); diag([a, vm], [a + w * 0.42, hi]); diag([b, vm], [b - w * 0.42, hi]); } else if (w > 0.5 && r.chance(0.5)) slab(a, vm - 0.06, b, vm + 0.06);
  });
  void side;
}

/** Угловые камни. */
export function quoins(base, W, f, h, side) {
  const { P, L } = W, e = 0.02; base.mat('ashlar', tint(h.stone, 1.13)); void side;
  let i = 0; for (let v = f.y0; v < f.y1 - 0.12; v += 0.36, i++) { const w = i % 2 ? 0.42 : 0.26, t = Math.min(v + 0.33, f.y1); for (const [a, b] of [[-e, w], [L - w, L + e]]) base.quad(P(a, v, e), P(b, v, e), P(b, t, e), P(a, t, e)); }
}

/** Отделка фронтонов: стойка, раскосы, слуховое окно. */
function gableTrim(base, near, far, glass, K, h, L, ax, zf, kind, r, frame) {
  const { hx, hz } = L, half = ax === 'z' ? hx : (zf + hz) / 2, y = L.top, H = half * h.pitch;
  for (const s of [1, -1]) {
    if (ax === 'x' && !L.sideFree[s]) continue; if (ax === 'z' && s < 0 && !L.backFree) continue;
    const c = (zf - hz) / 2, P = ax === 'z' ? (u, v, d) => [u * s, y + v, (s > 0 ? zf : -hz) + d * s] : (u, v, d) => [s * (hx + d), y + v, c - u * s];
    const bar = (a0, b0, a1, b1, d = 0.05) => { base.mat('beam', h.beam, { rot: b1 - b0 > a1 - a0 ? 1 : 0 }); base.quad(P(a0, b0, d), P(a1, b0, d), P(a1, b1, d), P(a0, b1, d)); const fn = near.fine || near; fn.mat('beam', tint(h.beam, 0.8)); fn.quad(P(a1, b0, d), P(a1, b0, 0), P(a1, b1, 0), P(a1, b1, d)); fn.quad(P(a0, b0, 0), P(a0, b0, d), P(a0, b1, d), P(a0, b1, 0)); fn.quad(P(a0, b0, 0), P(a1, b0, 0), P(a1, b0, d), P(a0, b0, d)); };
    const win = H > 2.3, ww = 0.66, wh = 0.86, wv = 0.5;
    if (win) {
      const rnd = r.int(140, 255); glass.mat('plain', '#fff', { rnd }); glass.quad(P(-ww / 2, wv, 0.02), P(ww / 2, wv, 0.02), P(ww / 2, wv + wh, 0.02), P(-ww / 2, wv + wh, 0.02));
      near.mat('plain', '#15110e', { ao: 0.3 }); near.quad(P(-ww / 2, wv, 0.006), P(ww / 2, wv, 0.006), P(ww / 2, wv + wh, 0.006), P(-ww / 2, wv + wh, 0.006));
      far.mat('plain', '#2a3038', { em: EM.window, rnd, gloss: 0.35 }); far.quad(P(-ww / 2, wv, 0.03), P(ww / 2, wv, 0.03), P(ww / 2, wv + wh, 0.03), P(-ww / 2, wv + wh, 0.03));
      near.mat('beam', frame); for (const q of [[-ww / 2 - 0.08, wv - 0.08, -ww / 2, wv + wh + 0.08], [ww / 2, wv - 0.08, ww / 2 + 0.08, wv + wh + 0.08], [-ww / 2, wv + wh, ww / 2, wv + wh + 0.08], [-ww / 2 - 0.12, wv - 0.1, ww / 2 + 0.12, wv], [-0.02, wv, 0.02, wv + wh], [-ww / 2, wv + wh * 0.55, ww / 2, wv + wh * 0.55 + 0.035]]) boxOn(near, P, q[0], q[1], q[2], q[3], 0, 0.07);
    }
    if (kind !== 'timber') continue;
    if (win) { bar(-ww / 2 - 0.2, 0, -ww / 2 - 0.08, wv + wh + 0.2); bar(ww / 2 + 0.08, 0, ww / 2 + 0.2, wv + wh + 0.2); bar(-(half - (wv + wh + 0.2) / h.pitch) + 0.1, wv + wh + 0.14, half - (wv + wh + 0.2) / h.pitch - 0.1, wv + wh + 0.28); bar(-0.065, wv + wh + 0.28, 0.065, H - 0.25); } else bar(-0.07, 0, 0.07, H - 0.2);
    const n = half > 3.4 ? 2 : 1; for (let i = 1; i <= n; i++) for (const k of [-1, 1]) { const u = k * (ww / 2 + 0.2 + (half - ww / 2 - 0.2) * i / (n + 1)), top = (half - Math.abs(u)) * h.pitch - 0.08; if (top > 0.35) bar(u - 0.055, 0, u + 0.055, top); }
    // косые подкосы у подошвы
    for (const k of [-1, 1]) { const a = k * (half * 0.92), b = k * (ww / 2 + 0.24), w = 0.06, y1 = Math.min(H * 0.42, 1.15); base.mat('beam', h.beam); const q = [[a, 0.02], [a - k * 0.14, 0.02], [b, y1 + w], [b, y1 + w + 0.13]]; const cr = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]); base.poly((cr > 0 ? q : q.reverse()).map((p) => P(p[0], p[1], 0.04))); }
  }
}

/** Слуховое окно на переднем скате (конёк вдоль улицы). */
function dormer(K, h, x, zf, yE, frame, r) {
  const { base, near, far, glass } = K.out, w = 1.24, z1 = zf - 0.18, y0 = yE + 0.1, H = 1.28, pitch = h.pitch, zb = z1 - (H + 0.4) / pitch - 0.4;
  const g = base, P = (u, v, d) => [x + u, y0 + v, z1 + d]; g.mat('plaster', h.plaster);
  const a = w / 2; g.quad(P(-a, -0.35, 0), P(-0.33, -0.35, 0), P(-0.33, H, 0), P(-a, H, 0)); g.quad(P(0.33, -0.35, 0), P(a, -0.35, 0), P(a, H, 0), P(0.33, H, 0)); g.quad(P(-0.33, -0.35, 0), P(0.33, -0.35, 0), P(0.33, 0.26, 0), P(-0.33, 0.26, 0)); g.quad(P(-0.33, 1.08, 0), P(0.33, 1.08, 0), P(0.33, H, 0), P(-0.33, H, 0)); g.poly([P(-a, H, 0), P(a, H, 0), P(0, H + a * 0.95, 0)]);
  // щёки: клин до ската крыши — ниже потолка комнаты не опускаются
  const cy = yE + (zf - z1) * pitch - 0.15, cz = zf - (y0 + H + 0.15 - yE) / pitch; g.mat('planks', tint(h.beam, 1.2)); g.poly([[x + a, cy, z1], [x + a, y0 + H, cz], [x + a, y0 + H, z1]]); g.poly([[x - a, y0 + H, cz], [x - a, cy, z1], [x - a, y0 + H, z1]]);
  g.mat('beam', h.beam); for (const [u0, v0, u1, v1] of [[-a, -0.3, -a + 0.13, H], [a - 0.13, -0.3, a, H], [-a, H - 0.12, a, H]]) g.quad(P(u0, v0, 0.03), P(u1, v0, 0.03), P(u1, v1, 0.03), P(u0, v1, 0.03));
  const rnd = r.int(60, 255); glass.mat('plain', '#fff', { rnd }); glass.quad(P(-0.33, 0.26, -0.04), P(0.33, 0.26, -0.04), P(0.33, 1.08, -0.04), P(-0.33, 1.08, -0.04)); far.mat('plain', '#2a3038', { em: EM.window, rnd, gloss: 0.35 }); far.quad(P(-0.33, 0.26, -0.02), P(0.33, 0.26, -0.02), P(0.33, 1.08, -0.02), P(-0.33, 1.08, -0.02));
  near.mat('plain', '#15110e', { ao: 0.3 }); near.quad(P(-0.33, 0.26, -0.07), P(0.33, 0.26, -0.07), P(0.33, 1.08, -0.07), P(-0.33, 1.08, -0.07));
  near.mat('beam', frame); for (const q of [[-0.4, 0.2, -0.33, 1.14], [0.33, 0.2, 0.4, 1.14], [-0.33, 1.08, 0.33, 1.14], [-0.44, 0.17, 0.44, 0.26], [-0.02, 0.26, 0.02, 1.08], [-0.33, 0.68, 0.33, 0.71]]) boxOn(near, P, q[0], q[1], q[2], q[3], 0, 0.06);
  K.gable(x - a, x + a, zb, z1, y0 + H, 0.95, { axis: 'z', layer: h.roof, color: h.roofCol, over: 0.17, end: 0.16, sag: 0, segs: 1, thick: 0.09, verge: tint(h.beam, 1.1) });
}

/** Дверной проём: наличник, порог; полотно двери — отдельная подвижная деталь. */
function doorway(K, h, L, D, z, s, kind, frame, env) {
  const { base, near, far } = K.out, x0 = D.x - D.w / 2, x1 = D.x + D.w / 2;
  const P = (u, v, d) => [D.x + (u - D.w / 2) * s, v, z + d * s];
  near.mat(kind === 'stone' ? 'ashlar' : 'beam', kind === 'stone' ? tint(h.stone, 1.16) : frame);
  if (h.reveal) near.mat(h.reveal[0], h.reveal[1]); const f = kind === 'stone' ? 0.2 : 0.15; const e = 0.009; boxOn(near, P, -f, 0, e, D.h + f, -0.03, 0.075); boxOn(near, P, D.w - e, 0, D.w + f, D.h + f, -0.03, 0.075); boxOn(near, P, e, D.h - e, D.w - e, D.h + f, -0.03, 0.075); if (kind !== 'stone') boxOn(near, P, -f - 0.05, D.h + f, D.w + f + 0.05, D.h + f + 0.06, -0.02, 0.13);
  boxOn(near, P, 0, -0.03, D.w, 0.014, -T, 0.004, ''); // порог
  // козырёк на богатых и окраинных домах
  if (h.trim?.door) h.trim.door(K, h, L, D, P, s, env); else if (s > 0 && !h.jetty && h.seed % 3 !== 0) { base.mat(h.roof === 'thatch' ? 'planks' : h.roof, h.roof === 'thatch' ? '#7a5c40' : h.roofCol); const y = D.h + 0.34; base.quad(P(-0.42, y - 0.02, 0.82), P(D.w + 0.42, y - 0.02, 0.82), P(D.w + 0.42, y + 0.44, 0), P(-0.42, y + 0.44, 0)); base.mat('planks', '#5a432f', { ao: 0.55 }); base.quad(P(D.w + 0.42, y - 0.07, 0.82), P(-0.42, y - 0.07, 0.82), P(-0.42, y + 0.38, 0), P(D.w + 0.42, y + 0.38, 0)); near.mat('beam', frame); for (const u of [-0.42, D.w + 0.42]) near.quad2(P(u, y - 0.07, 0.82), P(u, y - 0.02, 0.82), P(u, y + 0.44, 0), P(u, y + 0.38, 0)); boxOn(near, P, -0.44, y - 0.09, D.w + 0.44, y + 0.0, 0.78, 0.86, ''); for (const u of [-0.3, D.w + 0.3]) near.beam(P(u, y - 0.55, 0.03), P(u, y - 0.05, 0.72), 0.08, 0.08, [1, 0, 0]); }
  // ступени: столько, сколько нужно, чтобы от земли до порога можно было дойти
  base.mat(h.sillLayer || 'ashlar', h.sill || '#a69d8e'); const lo = h.lo - h.y - 0.25, G = (o) => env.gy ? Math.min(...[-1, 0, 1].map((q) => env.gy(h.rect.wx(D.x + q, z + o * s), h.rect.wz(D.x + q, z + o * s)))) - h.y : lo; let top = 0, z0 = 0, wide = 0.18;
  for (let i = 0; i < 12; i++) { const dep = i ? 0.34 : 0.42, a = z + z0 * s, b = z + (z0 + dep) * s, l = Math.min(lo, G(z0 + dep) - 0.3); base.box(x0 - wide, l, Math.min(a, b), x1 + wide, top, Math.max(a, b), s > 0 ? 'yz' : 'yZ'); K.solid(x0 - wide, Math.min(a, b), x1 + wide, Math.max(a, b), l, top, { floor: true }); z0 += dep; if (top - G(z0 + 0.12) < 0.24) break; top -= 0.17; wide += 0.09; }
  const color = s > 0 ? h.accent : tint(h.beam, 1.3); far.mat('planks', color, { rot: 1 }); far.quad(P(0, 0, -0.08), P(D.w, 0, -0.08), P(D.w, D.h, -0.08), P(0, D.h, -0.08));
  if (env.doors) { const at = (u, o) => ({ x: h.rect.wx(u, z - 0.13 * s), z: h.rect.wz(u, z - 0.13 * s), y: h.y, yaw: h.rect.r + (s > 0 ? 0 : Math.PI), w: D.w, h: D.h, color, style: h.rich > 0.6 ? 1 : 0, house: h, back: s < 0, cx: h.rect.wx(D.x, z), cz: h.rect.wz(D.x, z), sw: 1, ...o }); if (h.twin && s > 0) { const o = { w: D.w / 2, style: h.doorStyle ?? 2 }, a = at(D.x - D.w / 2, o), b = at(D.x + D.w / 2, { ...o, yaw: h.rect.r + Math.PI, sw: -1 }); env.doors.push(a); env.doors.push(b); a.twin = b; b.twin = a; } else env.doors.push(at(D.x - (D.w / 2) * s)); }
}

/** Лавка: откидной прилавок, навес и товар. */
function shopFront(near, cloth, W, q, h, r) {
  const { P } = W, a = h.accent; near.mat('planks', '#8a6a48'); boxOn(near, P, q.u - 0.08, q.v - 0.08, q.u + q.w + 0.08, q.v - 0.01, -0.04, 0.52, ''); near.mat('beam', '#5b4230'); for (const u of [q.u + 0.05, q.u + q.w - 0.05]) near.beam(P(u, q.v - 0.55, 0.02), P(u, q.v - 0.09, 0.44), 0.06, 0.06, [1, 0, 0]);
  const y = q.v + q.h + 0.36, n = Math.max(4, Math.round((q.w + 0.5) / 0.3)), w = (q.w + 0.5) / n; // полосатый навес
  for (let i = 0; i < n; i++) { const u0 = q.u - 0.25 + w * i, u1 = u0 + w, c = i % 2 ? '#efe4cd' : a; cloth.mat('fabric', c, { em: 0, gloss: 0, rnd: 20 }); const k = (free) => { cloth.em = free; cloth.gl = 40; }; const s = cloth.n; k(0); const A = P(u0, y, 0.02), B = P(u1, y, 0.02), C = P(u1, y - 0.42, 0.95), D = P(u0, y - 0.42, 0.95), E = P(u1, y - 0.62, 0.96), F = P(u0, y - 0.62, 0.96); cloth.vert(...A, 0, 1, 0, u0, 0); cloth.vert(...B, 0, 1, 0, u1, 0); k(30); cloth.vert(...C, 0, 1, 0, u1, 1); cloth.vert(...D, 0, 1, 0, u0, 1); k(120); cloth.vert(...E, 0, 1, 0, u1, 1.2); cloth.vert(...F, 0, 1, 0, u0, 1.2); cloth.tri3(s, s + 3, s + 2); cloth.tri3(s, s + 2, s + 1); cloth.tri3(s + 3, s + 5, s + 4); cloth.tri3(s + 3, s + 4, s + 2); }
  near.mat('beam', '#5b4230'); for (const u of [q.u - 0.22, q.u + q.w + 0.22]) near.beam(P(u, y - 0.85, 0.03), P(u, y - 0.43, 0.93), 0.045, 0.045, [1, 0, 0]);
  goods(near, P, q, like(h.trade), r);
}
/** Товар на прилавке. */
function goods(g, P, q, trade, r) {
  const at = (u, d, fn) => { const p = P(u, q.v - 0.01, d); g.push().move(p[0], p[1], p[2]); fn(); g.pop(); }, n = Math.floor(q.w / 0.26);
  for (let i = 0; i < n; i++) {
    const u = q.u + 0.13 + i * (q.w - 0.26) / Math.max(1, n - 1), d = 0.28 + r.range(-0.06, 0.08);
    at(u, d, () => {
      if (trade === 'baker') { g.mat('plaster', r.pick(['#c98f4a', '#b87a38', '#d8a55c'])); g.blob(0, 0.05, 0, 0.11, 0.065, 0.08, 1, 0.06, r); } else if (trade === 'butcher') { g.mat('plain', r.pick(['#a8483c', '#8f3b34', '#c9756a'])); g.blob(0, 0.05, 0, 0.11, 0.05, 0.075, 1, 0.08, r); } else if (trade === 'herbalist') { g.mat('plain', r.pick(['#5a7d46', '#8a5a7a', '#3f6e78']), { gloss: 0.4 }); g.cyl(0, 0, 0, 0.045, 0.04, 0.12, 6, { smooth: true }); g.mat('plain', '#c9a878'); g.cyl(0, 0.12, 0, 0.02, 0.02, 0.04, 5); } else if (trade === 'tailor') { g.mat('fabric', r.pick(['#9c3b3b', '#3b5a8a', '#c9a13b', '#5a7d46', '#e8dcc4'])); g.beam([-0.09, 0.05, -0.02], [0.09, 0.05, 0.02], 0.09, 0.09); } else if (trade === 'chandler') { g.mat('plain', '#efe3c4'); for (let k = 0; k < 3; k++) g.cyl(-0.05 + k * 0.05, 0, 0, 0.016, 0.014, r.range(0.12, 0.22), 6, { smooth: true }); } else if (trade === 'jeweler') { g.mat('fabric', '#4a2c4e'); g.boxc(0, 0, 0, 0.16, 0.03, 0.14); g.mat('metal', '#d9b44a', { gloss: 0.9 }); g.cyl(0, 0.03, 0, 0.035, 0.035, 0.02, 8); } else { g.mat('planks', r.pick(['#a8845a', '#8f6d48'])); g.boxc(0, 0, 0, 0.15, r.range(0.08, 0.16), 0.13); }
    });
  }
}

function dooryard(K, h, L, r, env) {
  const { near } = K.out, side = L.door.x > 0 ? -1 : 1, hz = L.hz, g = near;
  const gy = (x, z) => env.gy(h.rect.wx(x, z), h.rect.wz(x, z)) - h.y;
  const spot = (x, z, fn) => { g.push().move(x, gy(x, z), z); fn(); g.pop(); }, cyl = (x, z, q, h1) => { const y = gy(x, z); K.solidC(x, z, q, y - 0.3, y + h1); }; // улица под уклоном: опора — от земли, как и сам предмет
  const x1 = L.door.x + side * 1.9, free = Math.abs(x1) < L.hx - 0.4 && !L.shop;
  if (free && h.bench) { spot(x1, hz + 0.27, () => bench(g, 1.3, r)); { const y = gy(x1, hz + 0.27); K.solid(x1 - 0.65, hz + 0.08, x1 + 0.65, hz + 0.46, y - 0.3, y + 0.45); } if (env.acts) K.act(x1, 0.46 + gy(x1, hz + 0.3), hz + 0.27, { type: 'sit', label: 'Сесть на скамью' }); } else if (free && r.chance(0.5)) { spot(x1, hz + 0.34, () => barrel(g, r)); cyl(x1, hz + 0.34, 0.3, 0.85); }
  const x2 = L.door.x - side * 0.92; if (Math.abs(x2) < L.hx - 0.15 && r.chance(0.55)) { spot(x2, hz + 0.24, () => pot(g, r, true)); cyl(x2, hz + 0.24, 0.18, 0.5); }
  const x3 = -side * (L.hx - 0.45); if (Math.abs(x3 - L.door.x) > 1.3 && !L.shop && r.chance(0.45)) { const t = r.int(0, 2); spot(x3, hz + 0.36, () => (t === 0 ? crate(g, r) : t === 1 ? sack(g, r) : barrel(g, r))); cyl(x3, hz + 0.36, 0.32, 0.7); }
  if (L.sideFree[-L.S] && h.zone !== 'core' && r.chance(0.5)) { const x = -L.S * (L.hx + 0.28); g.push().move(x, gy(x, -L.hz * 0.45), -L.hz * 0.45).rotY(Math.PI / 2); woodpile(g, 1.7, r); g.pop(); { const y = gy(x, -L.hz * 0.45); K.solid(x - 0.25, -L.hz * 0.45 - 0.85, x + 0.25, -L.hz * 0.45 + 0.85, y - 0.4, y + 0.95); } }
}

function ivy(g, L, h, r) {
  const s = r.sign(), x0 = s * (L.hx - 0.5), z = L.hz + 0.05, top = Math.min(L.top, 2.6 + r.range(0, 2.2));
  for (let i = 0; i < 26; i++) { const t = r.next(), y = t * top, w = lerp(1.1, 0.25, t); const x = x0 - s * r.range(0, w); if (Math.abs(x - L.door.x) < 0.85 && y < 2.4) continue; const zz = z + (y > L.floors[0].y1 ? h.jetty : 0); g.mat('leaf', mixc('#3f5f2a', '#6d8f3a', r.next())); g.blob(x, y, zz, r.range(0.2, 0.36), r.range(0.2, 0.34), 0.09, 0, 0.18, r); }
}
void EM;
