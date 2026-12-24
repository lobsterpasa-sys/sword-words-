import { ShafranPlan, NAMES } from './plan.js';
import { buildShafrabad } from './build.js';
import { soil, paint } from './ground.js';
import { cast, dress, LINES, LOOK, PLACES, RUMOR, SHOW, COACHMAN } from './folk.js';
import { SOUTH, tavern, hall, barracks } from './rooms.js';
import { NORIA, TOWER } from './const.js';

// Шафрабад, столица Сахрима: круглый глиняный город вокруг озера посреди песков.

export const SHAFRABAD = {
  i: 3, id: 'sahrim', city: 'Шафрабад', of: 'Шафрабада', to: 'Шафрабад', at: 'в Шафрабаде', land: 'Сахрим', landOf: 'Сахрима', color: '#c98a2e', arm: 3, Plan: ShafranPlan,
  ground: [[0.5, 0.355, 0.21], [0.33, 0.185, 0.115], [0.4, 0.25, 0.16], [0.62, 0.48, 0.31], [0.54, 0.4, 0.25]], paved: ['throne', 'hall', 'cathedral', 'market', 'royal', 'library', 'bath'], rock: [[0.36, 0.23, 0.14], [0.56, 0.4, 0.26]],
  *build(env) { yield* buildShafrabad(env); },
  soil, paint,
  // ---------- жители ----------
  tip: 'Подними голову под сводом Золотого ряда, а потом поднимись по спирали Башни Звездочётов.', about: 'Круглый город вокруг озера: крытый базар, голубые купола и башня, на которую ведёт дорога-спираль.', coachman: COACHMAN, heirs: true, show: SHOW, rooms: { tavern, hall, barracks },
  cast, dress, lines: LINES, cloth: LOOK, rumor: RUMOR, places: PLACES, want: { spice: ['spicer', 'merchant', 'perfumer'], rug: ['rugmaker', 'weaver', 'merchant'], lamp: ['glassblower', 'coppersmith', 'chandler'], cloth: ['tailor', 'dyer', 'weaver'], pottery: ['potter', 'carver'], tools: ['coppersmith', 'basketer', 'carver'], sweet: ['baker', 'cameleer', 'widow'], perfume: ['perfumer', 'herbalist', 'healer'], shoe: ['cobbler', 'tailor'], scroll: ['scribe', 'teacher', 'astronomer'], fruit: ['gardener', 'widow'], veg: ['gardener', 'laborer'], cheese: ['cameleer', 'baker'] },
  titles: { guard: ['Страж ворот', 'Стражница ворот'], haul: ['Носильщик', 'Носильщица'], king: ['Шах Сахрима', 'Шах Сахрима'], queen: ['Шахиня Сахрима', 'Шахиня Сахрима'], prince: ['Принц Сахрима', 'Принц Сахрима'], princess: ['Принцесса Сахрима', 'Принцесса Сахрима'] },
  /** Герб на груди стражи: золотой полумесяц и звезда на синем. */
  crest: { field: '#24407a', parts: [['#e2b64a', [[-0.03, -0.034], [0.004, -0.044], [0.032, -0.022], [0.012, -0.03], [-0.008, -0.026], [-0.018, -0.004], [-0.008, 0.018], [0.012, 0.024], [-0.012, 0.03], [-0.034, 0.01]]], ['#efe6d2', [[0.012, 0.02], [0.018, 0.034], [0.032, 0.036], [0.021, 0.045], [0.025, 0.058], [0.012, 0.05], [0.0, 0.058], [0.004, 0.045], [-0.007, 0.036], [0.007, 0.034]]]] },
  inside: {
    kit: SOUTH,
    arms: ['#24478a', '#e2b64a'], plaster: ['#e6d5b4', '#e0c89e', '#dcbf94', '#e9dcc0', '#d9b48c'], ceil: ['beam', '#8a6440'], beam: '#6b4a30',
    wall: (h, k, c) => (h.palace ? ['plaster', k ? '#ead9b6' : '#e6d2a8'] : ['plaster', c]),
    floor: (h, k) => (h.palace ? ['mosaic', k ? '#cdb488' : '#c4a878'] : k ? ['planks', '#9a7248'] : h.special ? ['flag', '#cdb28a'] : ['brick', '#c08a5c']),
    rugs: [['#8f2f2a', '#e0c890'], ['#23456f', '#dcb869'], ['#a0442c', '#efe0ba'], ['#2f6460', '#e6d6b4'], ['#6a2a44', '#d9a850']],
  },
  marks(city, add, room) {
    const P = city.plan, M = P.marks, Y = P.site.base, c = (k, q, r, o) => add(k, q.x, q.z, r, o), out = (k, x, z, r, top) => add(k, x, z, r, { top, zone: 'land' });
    c('square', P.square, 17, { top: 9 }); c('caravan', P.caravan, 16, { top: 8 }); c('mirror', P.mirror, 14, { top: 6 }); c('lamps0', P.lamps0, 14, { top: 7 }); c('stars', P.stars, 13, { top: 5 });
    for (const k of ['tavern', 'hall', 'barracks', 'smithy', 'stable', 'market', 'bath', 'dyers']) add(k, M[k].rect.x, M[k].rect.z, Math.hypot(M[k].rect.hx, M[k].rect.hz) + 3, { top: { market: 13, bath: 10, stable: 11, dyers: 6 }[k] || 9, rect: M[k].rect });
    room('throne', 'throne', 22); room('library', 'library', 18); room('cathedral', 'cathedral', 24); room('belfry', 'belfry', 24); c('paradise', P.paradise, 12, { top: 6 }); c('tower', TOWER, 13, { y: Y + 0.8, top: 24 }); c('dial', P.dial, 10, { top: 9 }); c('noria', NORIA, 8, { top: 10 }); c('arena', { x: P.spar.x, z: P.spar.z }, 11, { top: 5 }); c('pen', P.pen, 12, { top: 5 }); add('gate', 0, -146, 14, { top: 14 });
    out('whale', 3, -199, 20, 11); out('king', 60, -193, 16, 12); out('camp', -45, -186, 17, 7); out('well', 25, -193, 9, 6); out('aqueduct', -205, -140, 30, 12);
  },
  spawn() { return { x: 3, z: -200, yaw: Math.PI - 0.05 }; },
  shots(city, v) {
    const Y = city.plan.site.base, q = (x0, y0, z0, x1, y1, z1, tx, ty, tz, ux, uy, uz) => v(x0, Y + y0, z0, x1, Y + y1, z1, tx, Y + ty, tz, ux, Y + uy, uz);
    return [q(10, 5.4, -243, 6, 4.4, -232, 2, 6, -200, 0, 9, -146), q(-9, 1.4, 14.6, -4, 1.8, 16.6, 6, 7, -20, 8, 7.4, -22), q(-65.4, 3.4, 5.5, -70.5, 3.8, 5.1, -92, 10.4, 0.4, -94, 11.2, 0), q(1.2, 3.6, -50, -0.8, 4.2, -58, 0, 5.4, -76, 0, 6, -84), q(58, 27, 128, 50, 25, 122, 0, 4, 40, -20, 6, 0), q(66, 5, -168, 58, 4.2, -170, 60, 7, -193, 58, 7.4, -193)];
  },
  names: { male: NAMES.male, female: NAMES.femaleN, family: NAMES.family },
};
