import { bridge, docks } from './bridge.js';
import { lists } from './lists.js';
import { mill, farm, ruin, stones, chapel, camp, light } from './places.js';
import { gateside } from './gates.js';

/** Всё, что стоит за городскими стенами. Отдаёт долю готовности. */
export function* buildLand(env) {
  const B = { lists, mill, ruin, stones, chapel, camp, light }, P = env.plan.geo.wild ? env.plan.geo.places.filter((p) => !(p.id in { ruin, stones, chapel, camp, light })) : env.plan.geo.places; let k = 0, n = 0; // в большом мире дальние места строятся отдельно от столицы
  env.city.bridge = bridge(env); docks(env); gateside(env); yield 0.15;
  for (const p of P) { if (p.id === 'farm') farm(env, p, k++); else B[p.id]?.(env, p); yield 0.15 + 0.85 * ++n / P.length; }
}
