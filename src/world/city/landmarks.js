import { cityWalls } from './walls.js';
import { buildCastle } from './castle.js';
import { buildChurch } from './church.js';
import { clockTower, forge, stable } from './works.js';

/** Возводит главные сооружения; отдаёт долю готовности. */
export function* buildLandmarks(env) {
  for (const p of cityWalls(env)) yield p * 0.4;
  for (const p of buildCastle(env)) yield 0.4 + p * 0.3;
  for (const p of buildChurch(env)) yield 0.7 + p * 0.15;
  clockTower(env); yield 0.88; forge(env); yield 0.93; stable(env);
  yield 1;
}
