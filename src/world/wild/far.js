import { WildPlan } from './place.js';
import { ruin, stones, chapel, camp, light } from '../land/places.js';

// Дальние места Аренбурга: руины дозорной башни, каменный круг, часовня, стоянка охотника и старый маяк.
// Строители — те же, что в городе, но каждое место загружается само по себе.

const BUILD = { ruin, stones, chapel, camp, light };
export class FarPlan extends WildPlan { constructor(geo, p) { super(geo, p, {}); this.T = {}; } }
export function* far(place) { const { env, p } = place; yield; BUILD[p.old](env, p); yield; }
