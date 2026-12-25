import { MiralPlan, NAMES } from './plan.js';
import { buildMiral } from './build.js';
import { soil, paint } from './ground.js';
import { cast, dress, LINES, LOOK, PLACES, RUMOR, SHOW, COACHMAN } from './folk.js';
import { TALES } from './tales.js';
import { library, decor } from './rooms.js';
import { LOR } from '../lands.js';
import { tint } from '../../city/kit.js';

// Порто-Мираль, столица Лорентии: полукруглая гавань, дворец у воды и базилика на вершине.

export const MIRAL = {
  i: 4, id: 'lorentia', city: 'Порто-Мираль', of: 'Порто-Мираля', to: 'Порто-Мираль', at: 'в Порто-Мирале', land: 'Лорентия', landOf: 'Лорентии', color: '#2f8f8a', arm: 1, Plan: MiralPlan,
  ground: [[0.42, 0.35, 0.25], [0.36, 0.32, 0.26], [0.5, 0.45, 0.37], [0.6, 0.52, 0.38], [0.5, 0.45, 0.36]], paved: ['throne', 'hall', 'cathedral', 'market', 'royal', 'library'], rock: [[0.3, 0.26, 0.2], [0.5, 0.45, 0.36]],
  *build(env) { yield* buildMiral(env); },
  soil, paint,
  // ---------- жители ----------
  tip: 'Погладь щёку ветру Домой на Площади Розы Ветров. А после шести вечера загляни в театр.', about: 'Полукруглая гавань, дворец у воды, театр в склоне и базилика на вершине.', coachman: COACHMAN, heirs: true, show: SHOW, tales: TALES,
  rooms: { library, decor }, cast, dress, lines: LINES, cloth: LOOK, rumor: RUMOR, places: PLACES, want: { fish: ['fisher', 'sailor', 'netmaker'], fruit: ['gardener', 'vintner', 'widow'], veg: ['gardener', 'laborer'], cloth: ['weaver', 'tailor'], spice: ['spicer', 'merchant'], pottery: ['potter', 'glassblower'], tools: ['shipwright', 'cooper', 'carpenter'], cheese: ['baker', 'butcher'] },
  titles: { guard: ['Стражник гавани', 'Стражница гавани'], haul: ['Грузчик порта', 'Грузчица порта'], king: ['Король Лорентии', 'Король Лорентии'], queen: ['Королева Лорентии', 'Королева Лорентии'], prince: ['Принц Лорентии', 'Принц Лорентии'], princess: ['Принцесса Лорентии', 'Принцесса Лорентии'] },
  /** Герб на груди стражи: кораблик под золотым солнцем. */
  crest: { field: '#1f5f6a', parts: [['#c99a4e', [[-0.04, -0.028], [-0.026, -0.05], [0.028, -0.05], [0.042, -0.028]]], ['#efe6d2', [[-0.022, -0.02], [0.026, -0.02], [0.02, 0.034], [-0.014, 0.034]]], ['#e2b64a', [[-0.009, 0.044], [0.0, 0.037], [0.009, 0.044], [0.0, 0.055]]]] },
  /** Отделка комнат: светлая штукатурка, терракотовая плитка, расписные балки. */
  inside: {
    arms: ['#2f7f86', '#e2b64a'], plaster: ['#e6dac4', '#e2d2b4', '#dcc9ac', '#e8dcca', '#dccfb8'], ceil: ['planks', '#9a7a56'], beam: '#6f5238',
    wall: (h, k, c) => (h.palace ? ['marble', k ? '#e6dac8' : '#e2d3bf'] : h.special && !k ? ['plaster', tint(c, 1.03)] : ['plaster', c]),
    floor: (h, k) => (h.palace ? ['marble', k ? '#d8c7ae' : '#d2c0a8'] : k ? ['planks', '#a5835a'] : h.special ? ['flag', '#c2b196'] : ['brick', '#b5714e']),
    rugs: [['#2f6f8f', '#e6dfcd'], ['#a8463c', '#e8d9b4'], ['#3f7f6a', '#efe6d2'], ['#c98a2e', '#5a3a2a'], ['#7a4a7a', '#e6dac4']],
  },
  /** Известные места города. */
  marks(city, add, room) {
    const P = city.plan, M = P.marks, c = (k, q, r, o) => add(k, q.x, q.z, r, o), T = LOR.theatre, [tx, tz] = LOR.at(T.d + 4, T.deg);
    c('square', P.square, 19, { top: 9 }); c('rose', P.rose, 12, { top: 5 }); c('view', P.view, 15, { top: 6 }); for (const k of ['tavern', 'hall', 'barracks', 'smithy', 'stable', 'market', 'shipyard']) add(k, M[k].rect.x, M[k].rect.z, Math.hypot(M[k].rect.hx, M[k].rect.hz) + 3, { top: { tavern: 12, hall: 11, barracks: 9, shipyard: 14 }[k] || 8, rect: M[k].rect });
    c('weigh', P.scales, 8, { top: 5 }); add('theatre', tx, tz, 17, { top: 9 }); c('nets', P.netYard, 10, { top: 5 }); if (city.ship) add('ship', city.ship.rect.x, city.ship.rect.z, 13, { y: 3.1, top: 15 }); add('beacon', -159.5, 27.6, 9, { y: 2.7, top: 27 }); add('fort', -159.5, -27.6, 10, { y: 2.7, top: 11 });
    room('throne', 'throne', 15); room('library', 'library', 10); room('cathedral', 'cathedral', 22); room('belfry', 'belfry', 26); c('garden', P.garden, 7, { y: 3.9, top: 5 }); c('arch', P.arch, 11, { top: 11 }); add('vines', P.vineyards[0].rect.x, P.vineyards[0].rect.z, 25, { top: 4, zone: 'land' }); if (city.spring) add('spring', city.spring.x, city.spring.z, 9, { top: 5, zone: 'land' });
  },
  spawn() { return { x: 196, z: 36, yaw: Math.PI / 2 }; },
  shots(city, v) { return [v(-104, 17, 46, -92, 15, 38, 20, 10, 0, 40, 14, 0), v(-17, 5.4, 15, -11, 6, 11, 30, 9, 0, 34, 10.5, 0), v(-74, 8.4, -2, -67, 7.4, -5, -46, 8.4, -24, -44, 9.4, -24), v(122, 31, 13, 119, 29.6, 6, 0, 8, -8, -40, 6, -4), v(-122, 11, 60, -130, 9.6, 53, -159, 17, 27.6, -159, 18.4, 27.6), v(96, 29.5, 96, 92, 27.4, 100, 84, 19, 92, 80, 20, 88)]; },
  names: { male: NAMES.male, female: NAMES.femaleN, family: NAMES.family },
};
