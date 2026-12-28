import { MALE, FEMALE, FAMILY, LANES } from '../names.js';
import { CityPlan } from '../city/plan.js';
import { NAMES as VALD } from '../realms/valdmar/plan.js';
import { NAMES as TIRN } from '../realms/tirnwald/plan.js';
import { NAMES as SAHR } from '../realms/sahrim/plan.js';
import { NAMES as LORE } from '../realms/lorentia/plan.js';
import { STYLE as VS } from '../realms/valdmar/style.js';
import { STYLE as TS } from '../realms/tirnwald/style.js';
import { STYLE as SS } from '../realms/sahrim/style.js';
import { STYLE as LS } from '../realms/lorentia/style.js';
import { Rect } from '../../core/math.js';

// Деревенский облик пяти стран: дома пониже и попроще столичных, ремёсла сельские.

const far = (h, fn) => { const R = h.rect; h.rect = new Rect(900, 900, R.hx, R.hz, R.r); fn(); h.rect = R; }; // облик столицы зависит от её мостов и улиц — деревне они не нужны
const small = (a, b, c, d) => (r, z) => (z === 'core' ? [r.range(a + 0.8, b + 0.6), r.range(c + 0.5, d + 0.5)] : [r.range(a, b), r.range(c, d)]);

export const RURAL = [
  { male: MALE, femaleN: FEMALE, family: FAMILY, fem: 0.2, lanes: LANES, size: small(6.6, 9.4, 6.4, 7.8),
    style(h, r) { CityPlan.prototype.styleHouse.call({}, h, r); h.floors = r.chance(h.zone === 'core' ? 0.6 : 0.3) ? 2 : 1; h.fh = [r.range(2.65, 2.9), r.range(2.4, 2.6)].slice(0, h.floors); if (h.floors === 1) { h.high = h.low; h.jetty = 0; h.dormers = 0; } if (r.chance(0.72)) { h.roof = 'thatch'; h.roofCol = r.pick(['#a58a58', '#96804f', '#8d774c', '#b09462']); h.pitch = r.range(0.98, 1.1); h.dormers = 0; } h.gableFront = r.chance(0.22); h.rich = Math.min(h.rich, 0.55); h.bench = r.chance(0.6); },
    trades: { farmer: 13, laborer: 3, carpenter: 1, weaver: 1.6, potter: 1, cooper: 0.8, baker: 0.8, butcher: 0.7, herbalist: 0.7, carter: 1.6, widow: 1.4, fisher: 0.6, beekeeper: 1, forester: 1, brewer: 0.7, mason: 0.6, healer: 0.5, basketer: 1 } },
  { ...VALD, ...VS, size: small(6.0, 7.6, 7.6, 9.6),
    style(h, r, p) { VS.style(h, r, p); h.floors = r.chance(h.zone === 'core' ? 0.4 : 0.14) ? 2 : 1; h.fh = [r.range(2.65, 2.85), r.range(2.35, 2.5)].slice(0, h.floors); if (h.floors === 1) { h.low = h.high = r.chance(0.8) ? 'log' : 'stone'; h.jetty = 0; } h.roof = r.weighted([['grass', 6], ['shingle', 4]]); h.roofCol = h.roof === 'grass' ? r.pick(['#69744a', '#757850', '#5f6b45']) : r.pick(['#7a6651', '#6f5e4d', '#85725b']); h.rich = Math.min(h.rich, 0.6); },
    trades: { farmer: 6, trapper: 6, miner: 3, fisher: 3, furrier: 2, carver: 2, carpenter: 2, brewer: 1.2, weaver: 1.6, widow: 1.4, laborer: 2, forester: 2, carter: 1, skald: 0.5, healer: 0.6, cooper: 0.6 } },
  { ...TIRN, ...TS, femaleN: TIRN.female, fem: 0.36, lanes: LANES, size: small(5.6, 7.0, 6.0, 7.0),
    style(h, r, p) { far(h, () => TS.style(h, r, p)); if (h.zone !== 'core' || r.chance(0.6)) { h.floors = 1; h.fh = [r.range(2.5, 2.75)]; h.high = h.low; h.jetty = 0; } h.rich = Math.min(h.rich, 0.6); },
    trades: { trapper: 5, forester: 5, wildherb: 5, beekeeper: 5, basketer: 3, carver: 3, farmer: 3, bowyer: 1.4, fletcher: 1.4, weaver: 2, carpenter: 2, brewer: 1.2, healer: 1, widow: 1.2, gardener: 2, bard: 0.6 } },
  { ...SAHR, ...SS, size: small(6.2, 8.2, 6.4, 7.8),
    style(h, r) { SS.style(h, r, { polar: () => [60, r.range(0, 360)] }); h.floors = r.chance(h.zone === 'core' ? 0.4 : 0.12) ? 2 : 1; h.fh = [r.range(2.8, 3.05), r.range(2.5, 2.7)].slice(0, h.floors); h.oriel = false; h.wind = r.chance(0.3); h.rich = Math.min(h.rich, 0.55); },
    trades: { farmer: 6, gardener: 5, cameleer: 5, potter: 3, weaver: 3, rugmaker: 3, laborer: 3, basketer: 2, dyer: 1, spicer: 1, widow: 1.4, healer: 0.7, baker: 1, carver: 1 } },
  { ...LORE, ...LS, size: small(6.2, 8.4, 6.8, 8.0),
    style(h, r) { LS.style(h, r, { pol: () => [r.range(24, 58), r.chance(0.5) ? 0.6 : 0] }); h.floors = r.chance(h.zone === 'core' ? 0.75 : 0.42) ? 2 : 1; h.fh = [r.range(2.8, 3.05), r.range(2.5, 2.7)].slice(0, h.floors); if (h.floors === 1) h.high = h.low; h.balcony = h.floors > 1 && r.chance(0.35); h.vine = r.chance(0.55); h.roofKind = 'hip'; h.rich = Math.min(h.rich, 0.55); },
    trades: { farmer: 6, vintner: 6, gardener: 4, fisher: 3, potter: 2, cooper: 1.6, baker: 1, weaver: 2, painter: 0.6, laborer: 3, mason: 1.6, widow: 1.6, herbalist: 1, basketer: 1.6, netmaker: 1, beekeeper: 1 } },
];

/** Большой дом с общим залом: размеры и облик под комнаты столичного трактира этой страны. */
export const TAVERN = [
  { hx: 8.4, hz: 6.8, trade: 'innkeeper', fh: [3.3, 2.7], low: 'stone', high: 'timber', jetty: 0.45, stone: '#a39a8a', plaster: '#ecd9b4', beam: '#4a3424', roof: 'tile', pitch: 0.98, doorX: -1.6, stairSide: 1, dormers: 3, accent: '#7a4a2c', big: true },
  { hx: 5.6, hz: 8.2, trade: 'innkeeper', fh: [3.3, 2.7], low: 'stone', high: 'log', roof: 'grass', cross: 2, gableFront: true, doorX: 1.1, stairSide: -1, accent: '#8d3b2c', big: true },
  { hx: 7.2, hz: 6.2, dayK: 1.35, trade: 'innkeeper', low: 'log', high: 'shake', roofKind: 'own', fh: [3.2, 2.7], logs: '#86664a', stairSide: -1, doorX: 0.3, accent: '#8a5a24', big: true, gableFront: true, face: 'owl', ivy: false },
  { hx: 7.2, hz: 5.4, trade: 'innkeeper', fh: [3.3, 2.8], plaster: '#d8a878', stairSide: -1, doorX: 0.8, accent: '#24478a', big: true },
  { hx: 7.2, hz: 5.6, trade: 'innkeeper', fh: [3.4, 2.8], low: 'stone', high: 'plaster', plaster: '#d98d62', roofCol: '#a95a39', pitch: 0.44, stairSide: -1, doorX: 0.4, big: true },
];

/** Краски и вещи страны для сараев, оград, навесов. */
export const PAL = [
  { wood: '#8a6844', dark: '#5b4230', stone: '#a39b8d', roof: ['thatch', '#a08a58'], barn: '#8a4636', cloth: ['#a8463c', '#e8d9b4'], fence: 0, wall: ['timber', '#e6d6b2'], trees: ['oak', 'linden', 'birch', 'apple'], big: 'linden', glow: '#ffcf8a' },
  { wood: '#8a6a4a', dark: '#4a382b', stone: '#86898e', roof: ['shingle', '#7a6651'], barn: '#6f5a48', cloth: ['#35597a', '#d8c8a6'], fence: 1, wall: ['logs', '#86664e'], trees: ['spruce', 'pine', 'birch'], big: 'pine', glow: '#ffb468' },
  { wood: '#86694a', dark: '#4d3a28', stone: '#7f8074', roof: ['shingle', '#66704a'], barn: '#6d5a44', cloth: ['#4f6b3a', '#d8c890'], fence: 1, wall: ['logs', '#7a5c40'], trees: ['oak', 'birch', 'bush', 'linden'], big: 'oak', glow: '#d8f08a' },
  { wood: '#7a5636', dark: '#5c4029', stone: '#cfb184', roof: ['adobe', '#d2b083'], barn: '#c9a470', cloth: ['#24478a', '#e2b64a'], fence: 1, wall: ['adobe', '#d4b085'], trees: ['palm', 'palm', 'olive'], big: 'palm', glow: '#ffd68a' },
  { wood: '#8f6d48', dark: '#5f4631', stone: '#c9b794', roof: ['tile', '#ad6b46'], barn: '#c4b08a', cloth: ['#2f7f86', '#efe6d2'], fence: 1, wall: ['plaster', '#e6d2ae'], trees: ['olive', 'cypress', 'lemon'], big: 'olive', glow: '#ffd59a' },
];
