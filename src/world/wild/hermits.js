import { SpotPlan, open } from './spot.js';
import { E } from './hermits0.js';
import { V } from './hermits1.js';
import { L } from './hermits2.js';
import { S } from './hermits3.js';
import { M } from './hermits4.js';

// Дома отшельников: у каждого своя история, свой двор и своё ремесло. Одинаковых нет.

const ALL = [E, V, L, S, M];
export class HermitPlan extends SpotPlan { constructor(geo, p) { super(geo, p, ALL[p.realm][p.v % ALL[p.realm].length]); } }
export function* hermit(place) { const T = place.plan.T, k = open(place, 'отшельник'); yield; T.make(k); yield; if (T.after) T.after(k); else surround(k, T); yield; }

/** Лес, кусты и камни вокруг двора; дорожка от порога к краю места. */
const WOODS = [[['oak', 'linden', 'birch', 'hazel'], ['hazel0', 'thicket0', 'fern0', 'posy0', 'posy1']], [['spruce', 'pine', 'birch', 'spruce'], ['juniper0', 'fern1', 'heather0', 'rock']], [['oak', 'birch', 'beech0', 'hazel0'], ['fern0', 'fern1', 'thicket0', 'dock0']], [['palm', 'acacia0', 'olive'], ['agave', 'rock', 'thicket0']], [['olive', 'cypress', 'lemon'], ['oleander', 'lavender0', 'posy2', 'rock']]];
export function surround(k, T = {}) {
  const [big, low] = WOODS[k.realm]; if (T.trail !== false) k.path(T.trail || [[0, 0], [0.4, 5], [-0.3, 10], [0, 14.5]], 0.6);
  k.grove(T.big || big, T.n ?? 7, 9.5, 15.5, { R: 1.6, gap: 3.4, s0: 0.75, s1: 1.1 }); k.grove(T.low || low, T.m ?? 12, 6, 15, { R: 0.7, gap: 1.5, s0: 0.7, s1: 1.2 });
}
