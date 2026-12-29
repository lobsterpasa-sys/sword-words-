import { ListenholmPlan, NAMES } from './plan.js';
import { buildListenholm } from './build.js';
import { soil, paint } from './ground.js';
import { tint } from '../../city/kit.js';
import { COACHMAN, SHOW, LOOK, LINES, PLACES, RUMOR, cast, dress } from './folk.js';
import { NESTS, OAK, pol } from './const.js';
import { roadZ } from './outside.js';
import { FOREST, tavern, hall, barracks, healers, royal } from './rooms.js';

// Листенхольм, столица Тирнвальда: город в кронах деревьев-великанов вокруг Королевского дуба.

export const LISTENHOLM = {
  i: 2, id: 'tirnwald', city: 'Листенхольм', of: 'Листенхольма', to: 'Листенхольм', at: 'в Листенхольме', land: 'Тирнвальд', landOf: 'Тирнвальда', color: '#5f8f45', arm: 4, Plan: ListenholmPlan,
  ground: [[0.235, 0.175, 0.105], [0.2, 0.135, 0.078], [0.36, 0.26, 0.155], [0.215, 0.235, 0.165], [0.33, 0.345, 0.27]], paved: ['throne'], rock: [[0.155, 0.17, 0.125], [0.29, 0.3, 0.235]],
  *build(env) { yield* buildListenholm(env); },
  soil, paint,
  // ---------- жители ----------
  tip: 'Поднимись по лестнице к любому гнезду и иди дальше по мостам: верхний город можно обойти, не спускаясь на землю.', about: 'Город в кронах: дома на помостах, висячие мосты, светляки вместо фонарей и дуб, внутри которого стоит живой трон.', coachman: COACHMAN, heirs: true, show: SHOW, rooms: { tavern, hall, barracks, healers, royal },
  cast, dress, lines: LINES, cloth: LOOK, rumor: RUMOR, places: PLACES, want: { beekeeper: ['beekeeper', 'brewer'], wildherb: ['wildherb', 'forester'], furrier: ['furrier', 'trapper'], carver: ['carver', 'carpenter'], basketer: ['basketer', 'weaver'], bowyer: ['bowyer', 'fletcher'], herbalist: ['herbalist', 'healer', 'gardener'], baker: ['baker', 'widow'] },
  titles: { guard: ['Страж леса', 'Стражница леса'], haul: ['Носильщик', 'Носильщица'], knight: ['Следопыт', 'Следопытка'], king: ['Король Тирнвальда', 'Король Тирнвальда'], queen: ['Королева Тирнвальда', 'Королева Тирнвальда'], prince: ['Принц Тирнвальда', 'Принц Тирнвальда'], princess: ['Принцесса Тирнвальда', 'Принцесса Тирнвальда'] },
  /** Герб на груди стражи: золотой дубовый лист на зелёном. */
  crest: { field: '#2f5a35', parts: [1, -1].map((e) => ['#d8b45a', (e > 0 ? (L) => L : (L) => [L[0], ...L.slice(1).reverse()])([[0, 0], [0, -0.052], [0.008, -0.03], [0.024, -0.032], [0.018, -0.014], [0.036, -0.004], [0.021, 0.009], [0.03, 0.026], [0.012, 0.03], [0, 0.056]].map(([x, y]) => [x * e, y]))]).concat([['#7a5a24', [[-0.0022, -0.05], [0.0022, -0.05], [0.0014, 0.046], [-0.0014, 0.046]]]]) },
  inside: {
    kit: FOREST,
    arms: ['#3f6b3a', '#d8c07a'], plaster: ['#d3c39c', '#c9b98e', '#d8c8a6', '#bdb488', '#cbb28a'], ceil: ['planks', '#7d6146'], beam: '#5a432e',
    wall: (h, k, c) => { const w = k ? h.high : h.low; return w === 'log' ? ['logs', tint(h.logs, 1.2)] : w === 'shake' || w === 'plank' ? ['planks', '#a07c54', { rot: 1 }] : ['plaster', c]; }, floor: (h, k) => ['planks', k ? '#9a764e' : '#8d6c48'],
    rugs: [['#4f6b3a', '#d8c890'], ['#7a4a2a', '#e0cda0'], ['#3f5a4a', '#d9c49c'], ['#8a6a3a', '#e6d8b4'], ['#5a3a5c', '#d8c8a0']],
  },
  marks(city, add, room) {
    const P = city.plan, M = P.marks, Y = P.site.base, c = (k, q, r, o) => add(k, q.x, q.z, r, o), out = (k, x, z, r, top) => add(k, x, z, r, { top, zone: 'land' }), nest = (k, i, r, dx = 0, dz = 0) => { const n = NESTS[i]; add(k, n.x + dx, n.z + dz, r, { y: n.Y + 0.4, top: 6 }); };
    c('square', P.square, 15, { top: 7 }); c('glade', P.show, 17, { top: 7 }); for (const k of ['tavern', 'hall', 'barracks', 'stable', 'smithy', 'healers', 'mill']) add(k, M[k].rect.x, M[k].rect.z, Math.hypot(M[k].rect.hx, M[k].rect.hz) + 3, { top: 10, rect: M[k].rect });
    room('throne', 'throne', 22); room('library', 'library', 18); room('cathedral', 'cathedral', 22); room('belfry', 'belfry', 16); c('spa', P.spa, 11, { top: 6 }); c('memory', P.memory, 13, { top: 6 }); c('arena', P.spar, 10, { top: 5 }); c('bees', P.bees, 8, { top: 5 }); c('beds', P.beds, 9, { top: 5 }); add('look', 0, 0, 10, { y: P.hy + OAK.look, top: 6 });
    nest('raven', 13, 9); nest('tea', 5, 8); { const L = city.liftSpot || { x: NESTS[10].x, z: NESTS[10].z }; add('lift', L.x, L.z, 6, { top: 13 }); } add('gate', -146, 4, 13, { top: 12 }); out('fallen', -209, roadZ(-209), 18, 12); out('ring', -192, -31, 11, 7); out('camp', -176, -21, 9, 6); out('nursery', -170, 32, 11, 5); void Y; void pol;
  },
  spawn() { return { x: -231, z: roadZ(-231), yaw: -1.52 }; },
  shots(city, v) {
    const Y = city.plan.site.base, q = (x0, y0, z0, x1, y1, z1, tx, ty, tz, ux, uy, uz) => v(x0, Y + y0, z0, x1, Y + y1, z1, tx, Y + ty, tz, ux, Y + uy, uz);
    return [q(-229, 3.8, 8.4, -209, 2.4, 7.2, -150, 10, 5, -146, 8, 4.5), q(-141, 2.6, 4, -126, 3.2, 5, -96, 6.6, 6, -60, 11, 4), q(15, 7.2, 17.5, 18, 7.4, 15.5, 29, 2.4, 35, 28, 2.2, 32), q(-30, 17.6, 72, -37, 18.6, 65, 0, 19, 0, 3, 20, 0), q(14, 2.2, 92, 11.6, 2.9, 94, -22, 3.6, 80, -22, 5, 78), q(-104, 59.6, 96, -88, 53, 86, -10, 24, 0, -4, 22, 0), q(22, 2.2, -79, 17, 2.5, -83, 31, 8.6, -113, 31, 9.6, -113)];
  },
  names: { male: NAMES.male, female: NAMES.femaleN || NAMES.female, family: NAMES.family },
};
