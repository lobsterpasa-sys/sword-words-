import { smooth, segDist2 } from '../../../core/math.js';
import { VALD, side } from '../lands.js';
import { RudheimPlan, NAMES } from './plan.js';
import { buildRudheim } from './build.js';
import { cast, dress, LINES, LOOK, PLACES, RUMOR, COACHMAN } from './folk.js';
import { tint } from '../../city/kit.js';

// Рудхейм, столица Вальдмара: город кузнецов на трёх террасах в горной чаше.

const O = { t: 0, x: 0, z: 0 };
/** Расстояние до середины ручья. */
export function streamDist(x, z) { let d = Infinity; const P = VALD.stream; for (let i = 1; i < P.length; i++) d = Math.min(d, segDist2(x, z, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], O)); return Math.sqrt(d); }

export const RUDHEIM = {
  i: 1, id: 'valdmar', city: 'Рудхейм', of: 'Рудхейма', to: 'Рудхейм', at: 'в Рудхейме', land: 'Вальдмар', landOf: 'Вальдмара', color: '#4f7690', arm: 0, Plan: RudheimPlan,
  ground: [[0.3, 0.245, 0.175], [0.19, 0.195, 0.205], [0.3, 0.305, 0.31], [0.33, 0.33, 0.325], [0.45, 0.445, 0.43]], paved: ['throne', 'hall'], rock: [[0.12, 0.135, 0.16], [0.285, 0.3, 0.325]],
  *build(env) { yield* buildRudheim(env); },
  /** Утоптанная земля между домами, мощёные кромки террас. */
  soil(city, { put, mx, n2 }) {
    const { plan } = city; put(-125, -150, 125, 172, (x, z, k) => {
      const d = plan.wallDist(x, z); if (d < -6) return; const c = Math.hypot(x, z - 40); mx(k, 1, (0.4 + 0.2 * n2.n(x * 0.05, z * 0.05) - 0.14 * smooth(60, 130, c)) * smooth(-6, 3, d));
      for (const L of [VALD.L1, VALD.L2]) { const e = side(L, x, z); if (e < 0 && e > -5) { mx(k, 2, 0.85 - 0.12 * n2.n(x * 0.2, z * 0.2) - Math.max(0, -e - 4.2)); } if (e > 1 && e < 5) mx(k, 1, 0.75); }
    });
  },
  /** Узоры площадей, русло ручья, ступени. */
  paint(city, { put, mx, occ }) {
    const { plan } = city, sq = plan.square, F = plan.forge, C = plan.court, plaza = (q, m) => put(q.x - q.hx - 4, q.z - q.hz - 4, q.x + q.hx + 4, q.z + q.hz + 4, (x, z, k) => { const d = q.dist(x, z), u = x - q.x, v = z - q.z, r = Math.hypot(u, v), e = Math.min(q.hx - Math.abs(u), q.hz - Math.abs(v)); mx(k, 0, 0.8 - d * 0.5); if (e > 0 && (e < 1.4 || m(u, v, r))) mx(k, 2, 1); });
    plaza(sq, (u, v, r) => r < 5.4 || Math.abs(r - 8.4) < 0.5 || Math.abs(r - 13.2) < 0.45 || (r < 13.2 && r > 8.4 && Math.abs(((Math.atan2(v, u) / Math.PI * 4) % 1 + 1) % 1 - 0.5) < 0.05 * 8 / r)); plaza(F, (u, v, r) => r < 4.6 || Math.abs(r - 7.6) < 0.5 || (Math.abs(Math.abs(u) - Math.abs(v)) < 0.6 && r > 7.6));
    put(C.x - 24, C.z - 19, C.x + 24, C.z + 19, (x, z, k) => { const d = C.dist(x, z); if (d < 1.5) { mx(k, 2, 0.96 - d * 0.5); occ[k] = d < 0.3 ? 1 : occ[k]; } });
    put(-100, -150, -40, 236, (x, z, k) => { const d = streamDist(x, z), q = VALD.pool, e = Math.hypot(x - q[0], z - q[1]) - q[2]; if (d < 3 || e < 1.2) { occ[k] = 1; mx(k, z > 172 ? 1 : 2, 0.9); } }); put(-110, 205, -72, 246, (x, z, k) => { const d = Math.hypot(x - VALD.pond[0], z - VALD.pond[1]); if (d < 18) { occ[k] = 1; } if (d < 20) mx(k, 1, 0.9); });
    for (const L of [VALD.L1, VALD.L2]) put(-125, -58, 125, 68, (x, z, k) => { const e = side(L, x, z); if (e > -1.9 && e < 2.6) occ[k] = 1; }); for (const [a, b] of [[57, 86], [-44, -14]]) put(-7, a, 7, b, (x, z, k) => { occ[k] = 1; mx(k, 2, 1); });
  },
  // ---------- жители ----------
  tip: 'На Горновой площади семь наковален. Прочти камень песни и попробуй сыграть.', about: 'Город кузнецов на трёх террасах в горной чаше: Чертог Молота, рудник и святилище в скале.', coachman: COACHMAN,
  cast, dress, lines: LINES, cloth: LOOK, rumor: RUMOR, places: PLACES, want: { tools: ['smith', 'carpenter', 'cooper'], cloth: ['tailor', 'weaver'], fish: ['fletcher', 'laborer'], cheese: ['butcher', 'baker', 'carter'], veg: ['laborer', 'widow'], spice: ['merchant', 'herbalist'], pottery: ['mason', 'cooper'] },
  titles: { guard: ['Дозорный', 'Дозорная'], teen: ['Парень', 'Девушка'] },
  /** Герб на груди дозора: золотой молот на синем. */
  crest: { field: '#2f5573', parts: [['#8a6a34', [[-0.008, -0.06], [0.008, -0.06], [0.008, 0.02], [-0.008, 0.02]]], ['#d3a945', [[-0.036, 0.015], [0.036, 0.015], [0.036, 0.05], [-0.036, 0.05]]]] },
  /** Отделка комнат: сруб изнутри, плиты на первом этаже, тёмные балки. */
  inside: {
    arms: ['#35597a', '#c9ced2'], plaster: ['#d6ccba', '#cdc2ae', '#d1c6b0', '#c8beae'], ceil: ['planks', '#7d6146'], beam: '#5d4531',
    wall: (h, k, c) => { const w = k ? h.high : h.low; return h.special ? (k || h.id === 'tavern' ? ['logs', '#9d7a56'] : ['rubble', '#aeaba4']) : w === 'log' ? ['logs', tint(h.logs, 1.18)] : w === 'plank' ? ['planks', '#9c7852', { rot: 1 }] : ['plaster', c]; },
    floor: (h, k) => (k ? ['planks', '#94724e'] : h.special || h.low === 'stone' ? ['flag', '#8e8d89'] : ['planks', '#8d6c4a']),
    rugs: [['#7a2f2a', '#d9c49c'], ['#2f5573', '#d8c8a6'], ['#5f4a36', '#cdb48a'], ['#3f5a4a', '#d9c49c'], ['#8a6a3a', '#e6d8b4']],
  },
  /** Известные места города. */
  marks(city, add, room) {
    const P = city.plan, c = (k, q, r, o) => add(k, q.x, q.z, r, o), M = P.marks; c('square', P.square, 17, { top: 6 }); c('forge', P.forge, 13, { top: 13 }); c('court', P.court, 16, { top: 8 }); for (const k of ['tavern', 'hall', 'barracks', 'smithy', 'stable', 'library']) add(k, M[k].rect.x, M[k].rect.z, Math.hypot(M[k].rect.hx, M[k].rect.hz) + 3, { top: { tavern: 13, hall: 14 }[k] || 9, rect: M[k].rect });
    room('throne', 'throne', 17); room('cathedral', 'cathedral', 12); room('mine', 'mine', 9); add('mill', -52, -35, 9, { top: 12 }); add('gateS', 0, 163, 12, { top: 17 }); add('wall', 0, 0, 0, { wall: true, hide: true }); add('barrows', -82, -94, 17, { top: 5 }); add('kilns', -106, 28, 12, { top: 6 }); add('falls', -57, -47, 9, { top: 15 }); add('pond', VALD.pond[0], VALD.pond[1], 20, { top: 3 });
  },
  spawn() { return { x: 1.5, z: 190, yaw: 0.02 }; },
  shots(city, v) { const Y = city.plan.site.base; return [v(-30, Y + 13, 214, 6, Y + 6.5, 205, 0, Y + 9, 150, 0, Y + 12, 110), v(-15, Y + 5.6, 131, -6, Y + 4.6, 126, 2, Y + 3.5, 100, 4, Y + 5, 90), v(9, Y + 11.2, 31, 5, Y + 12.2, 27, 0, Y + 13.4, 6, 0, Y + 14.6, 2), v(-30, Y + 25, -48, -17, Y + 22, -50, 2, Y + 22, -92, 2, Y + 25, -108), v(-79, Y + 15, -9, -73, Y + 13, -17, -59, Y + 12.5, -40, -57, Y + 14, -48), v(24, Y + 30, -54, 8, Y + 27, -52, -2, Y + 8, 60, 0, Y + 4, 120)]; },
  names: { male: NAMES.male, female: NAMES.femaleN, family: NAMES.family },
};
