import { ListenholmPlan, NAMES } from './plan.js';
import { buildListenholm } from './build.js';
import { soil, paint } from './ground.js';
import { tint } from '../../city/kit.js';

// Листенхольм, столица Тирнвальда: город в кронах деревьев-великанов вокруг Королевского дуба.

export const LISTENHOLM = {
  i: 2, id: 'tirnwald', city: 'Листенхольм', of: 'Листенхольма', to: 'Листенхольм', at: 'в Листенхольме', land: 'Тирнвальд', landOf: 'Тирнвальда', color: '#5f8f45', arm: 4, Plan: ListenholmPlan,
  ground: [[0.235, 0.175, 0.105], [0.2, 0.135, 0.078], [0.36, 0.26, 0.155], [0.215, 0.235, 0.165], [0.33, 0.345, 0.27]], paved: ['throne'], rock: [[0.155, 0.17, 0.125], [0.29, 0.3, 0.235]],
  *build(env) { yield* buildListenholm(env); },
  soil, paint, coachman: ['Гвилим', 'Дальний Рог'], cast() {}, dress() { return {}; }, lines: {}, cloth: {}, rumor: {}, places: {}, want: {}, titles: {},
  crest: { field: '#2f5a35', parts: [] },
  inside: {
    arms: ['#3f6b3a', '#d8c07a'], plaster: ['#d3c39c', '#c9b98e', '#d8c8a6', '#bdb488', '#cbb28a'], ceil: ['planks', '#7d6146'], beam: '#5a432e',
    wall: (h, k, c) => { const w = k ? h.high : h.low; return w === 'log' ? ['logs', tint(h.logs, 1.2)] : w === 'shake' || w === 'plank' ? ['planks', '#a07c54', { rot: 1 }] : ['plaster', c]; }, floor: (h, k) => ['planks', k ? '#9a764e' : '#8d6c48'],
    rugs: [['#4f6b3a', '#d8c890'], ['#7a4a2a', '#e0cda0'], ['#3f5a4a', '#d9c49c'], ['#8a6a3a', '#e6d8b4'], ['#5a3a5c', '#d8c8a0']],
  },
  marks(city, add) { const P = city.plan; add('square', P.square.x, P.square.z, 15, { top: 6 }); },
  spawn() { return { x: -166, z: 5, yaw: -Math.PI / 2 }; }, shots(city, v) { return [v(-160, 12, 6, -130, 14, 6, 0, 24, 0, 0, 26, 0)]; },
  names: { male: NAMES.male, female: NAMES.femaleN || NAMES.female, family: NAMES.family },
};
