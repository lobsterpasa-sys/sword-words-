import { SpotPlan, open } from './spot.js';
import { level, cove } from './masonry.js';
import { R0 } from './ruins0.js';
import { R1, R2 } from './ruins1.js';
import { R3 } from './ruins2.js';
import { R4 } from './ruins3.js';

// Руины: рецепт выбирается по названию места.

export const nameOf = (p) => p.name.replace(/ (II|III|IV|V)$/, '');
const ALL = [R0, R1, R2, R3, R4], WOODS = [[['oak', 'linden', 'birch', 'ash0'], ['hazel0', 'thicket0', 'fern0', 'posy0', 'rock', 'nettle0']], [['spruce', 'pine', 'birch', 'spruce'], ['juniper0', 'fern1', 'heather0', 'rock', 'rock']], [['oak', 'birch', 'beech0', 'spruce'], ['fern0', 'fern1', 'thicket0', 'dock0', 'lupin0']], [['palm', 'acacia0', 'acacia0'], ['agave', 'rock', 'thicket0', 'rock']], [['olive', 'cypress', 'umbra0'], ['oleander', 'lavender0', 'posy2', 'rock', 'thicket0']]];
/** План места, где рецепт найден по имени и сам решает, ровнять ли землю. */
export class NamedPlan extends SpotPlan { constructor(geo, p, list) { const T = list[nameOf(p)]; if (!T) throw new Error('нет рецепта: ' + p.name); if (T.flat) level(p); if (T.cove) cove(p, T.cove); p.idx = geo.wild ? geo.wild.filter((q) => q.kind === p.kind && q.realm === p.realm && q.n < p.n && nameOf(q) === nameOf(p)).length : 0; super(geo, p, T); } }
/** Деревья и кусты вокруг, тропа к месту. */
export function around(k, T, r0 = 12, r1 = 25) { const [big, low] = WOODS[k.realm]; k.grove(T.big || big, T.n ?? (k.realm === 3 ? 4 : 11), T.r0 ?? r0, T.r1 ?? r1, { R: 1.7, gap: 3.6, s0: 0.75, s1: 1.15, a0: 0.4, a1: 5.88 }); k.grove(T.low || low, T.m ?? 20, (T.r0 ?? r0) * 0.62, T.r1 ?? r1, { R: 0.7, gap: 1.6, s0: 0.7, s1: 1.25, a0: 0.3, a1: 5.98 }); }
export class RuinPlan extends NamedPlan { constructor(geo, p) { super(geo, p, ALL[p.realm]); } }
export function* ruin(place) { const T = place.plan.T, k = open(place, 'руины'); yield; T.make(k); yield; around(k, T); yield; }
