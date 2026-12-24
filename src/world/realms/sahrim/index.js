import { ShafranPlan, NAMES } from './plan.js';
import { buildShafrabad } from './build.js';
import { soil, paint } from './ground.js';
import { cast, dress, LINES, LOOK, PLACES, RUMOR, COACHMAN } from './folk.js';
import { TALES } from './tales.js';
import { tint } from '../../city/kit.js';

// Шафрабад, столица Сахрима: круглый глиняный город вокруг озера посреди песков.

export const SHAFRABAD = {
  i: 3, id: 'sahrim', city: 'Шафрабад', of: 'Шафрабада', to: 'Шафрабад', at: 'в Шафрабаде', land: 'Сахрим', landOf: 'Сахрима', color: '#c98a2e', arm: 3, Plan: ShafranPlan,
  ground: [[0.5, 0.355, 0.21], [0.33, 0.185, 0.115], [0.4, 0.25, 0.16], [0.62, 0.48, 0.31], [0.54, 0.4, 0.25]], paved: ['throne', 'hall', 'cathedral', 'market', 'royal', 'library', 'bath'], rock: [[0.36, 0.23, 0.14], [0.56, 0.4, 0.26]],
  *build(env) { yield* buildShafrabad(env); },
  soil, paint,
  // ---------- жители ----------
  tip: 'Подними голову под сводом Золотого ряда, а потом поднимись по спирали Башни Звездочётов.', about: 'Круглый город вокруг озера: крытый базар, голубые купола и башня, на которую ведёт дорога-спираль.', coachman: COACHMAN, heirs: true, tales: TALES,
  cast, dress, lines: LINES, cloth: LOOK, rumor: RUMOR, places: PLACES, want: { spice: ['spicer', 'merchant', 'perfumer'], cloth: ['rugmaker', 'dyer', 'weaver'], pottery: ['potter', 'glassblower'], tools: ['coppersmith', 'carver'], fruit: ['gardener', 'widow'], veg: ['laborer', 'gardener'], cheese: ['cameleer', 'baker'] },
  titles: { guard: ['Страж ворот', 'Стражница ворот'], haul: ['Носильщик', 'Носильщица'], king: ['Шах Сахрима', 'Шах Сахрима'], queen: ['Шахиня Сахрима', 'Шахиня Сахрима'], prince: ['Принц Сахрима', 'Принц Сахрима'], princess: ['Принцесса Сахрима', 'Принцесса Сахрима'] },
  /** Герб на груди стражи: золотой полумесяц и звезда на синем. */
  crest: { field: '#24407a', parts: [['#e2b64a', [[-0.03, -0.034], [0.004, -0.044], [0.032, -0.022], [0.012, -0.03], [-0.008, -0.026], [-0.018, -0.004], [-0.008, 0.018], [0.012, 0.024], [-0.012, 0.03], [-0.034, 0.01]]], ['#efe6d2', [[0.012, 0.02], [0.018, 0.034], [0.032, 0.036], [0.021, 0.045], [0.025, 0.058], [0.012, 0.05], [0.0, 0.058], [0.004, 0.045], [-0.007, 0.036], [0.007, 0.034]]]] },
  inside: {
    arms: ['#24478a', '#e2b64a'], plaster: ['#e6d5b4', '#e0c89e', '#dcbf94', '#e9dcc0', '#d9b48c'], ceil: ['beam', '#8a6440'], beam: '#6b4a30',
    wall: (h, k, c) => (h.palace ? ['plaster', k ? '#ead9b6' : '#e6d2a8'] : ['plaster', c]),
    floor: (h, k) => (h.palace ? ['mosaic', k ? '#cdb488' : '#c4a878'] : k ? ['planks', '#9a7248'] : h.special ? ['flag', '#cdb28a'] : ['brick', '#c08a5c']),
    rugs: [['#8f2f2a', '#e0c890'], ['#23456f', '#dcb869'], ['#a0442c', '#efe0ba'], ['#2f6460', '#e6d6b4'], ['#6a2a44', '#d9a850']],
  },
  marks(city, add, room) { const P = city.plan, c = (k, q, r, o) => add(k, q.x, q.z, r, o); c('square', P.square, 17, { top: 9 }); void room; },
  spawn() { return { x: 3, z: -200, yaw: Math.PI - 0.05 }; },
  shots(city, v) { const Y = city.plan.site.base; return [v(-60, Y + 40, -190, -30, Y + 36, -170, 0, Y, -40, 0, Y, 0), v(8, Y + 3, -30, 14, Y + 3, -26, 0, Y + 4, 20, -10, Y + 4, 20)]; },
  names: { male: NAMES.male, female: NAMES.femaleN, family: NAMES.family },
};
void tint;
