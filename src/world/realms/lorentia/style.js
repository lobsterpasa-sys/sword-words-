import { TRIM } from './trim.js';

// Облик домов Порто-Мираля: цветная штукатурка, каменные углы, низкие черепичные шатры,
// ставни, балконы с цветами; на верхних террасах — плоские крыши с виноградными навесами.

const NORTH = ['#e6d2ab', '#dfc296', '#ead9bd', '#d9b088', '#e2c7a2', '#d2a07c', '#ecdfc9', '#cda078'], SOUTH = ['#e0b25e', '#d5865c', '#e2a288', '#8db0ab', '#c2c998', '#ead6a4', '#c97253', '#e4c198', '#a3bac3', '#dd9670'];
const SHUT = ['#3e6e60', '#477687', '#87452f', '#56754a', '#2f6573', '#6f5637', '#345c7a'], TILE = ['#b4603c', '#bd6e47', '#a65738', '#c27a50', '#ad6643', '#b97551'];

export const STYLE = {
  style(h, r, plan) {
    const core = h.zone === 'core', edge = h.zone === 'edge', [d, a] = plan.pol(h.rect.x, h.rect.z), south = a > 0.2, up = d > 60; h.seed = r.s; h.rich = core ? r.range(0.6, 1) : edge ? r.range(0, 0.42) : r.range(0.25, 0.72);
    h.floors = up ? (r.chance(d > 98 ? 0.3 : 0.16) ? 3 : 2) : d < 21 ? (r.chance(0.82) ? 3 : 2) : r.chance(0.45) ? 3 : 2; h.fh = []; for (let i = 0; i < h.floors; i++) h.fh.push(i ? r.range(2.6, 2.8) : r.range(2.9, 3.2));
    h.low = r.weighted([['stone', core ? 4 : 2.6], ['plaster', 4]]); h.high = 'plaster'; h.jetty = 0; h.stone = r.pick(['#c9b794', '#c0ab86', '#cdbf9f', '#b9a684']); h.plaster = r.pick(south && !up ? SOUTH : r.chance(up ? 0.35 : 0.2) ? SOUTH : NORTH); h.beam = r.pick(['#6d5138', '#5f4631', '#7a5c40']);
    h.reveal = ['ashlar', r.pick(['#ddd0b3', '#d6c8a8', '#e2d7bf'])]; h.accent = r.pick(SHUT); h.lattice = false; h.shutters = true; h.boxes = r.chance(core ? 0.6 : 0.4); const A = r.int(0, 9); h.arches = (k) => (k === 0 ? A < 5 : k === 1 ? A > 6 && h.rich > 0.45 : false);
    h.roof = 'tile'; h.roofCol = r.pick(TILE); h.roofKind = up && r.chance(0.2) ? 'flat' : 'hip'; h.parapet = r.range(0.62, 0.8); h.steps = false; h.horns = false; h.pitch = r.range(0.4, 0.5); h.eave = r.range(0.42, 0.56); h.verge = 0.3; h.gableFront = false; h.cross = 0; h.dormers = 0;
    h.sill = '#c2b08e'; h.ivy = false; h.vine = r.chance(0.3); h.bench = r.chance(0.42); h.stairSide = r.sign(); h.doorX = -h.stairSide * r.range(0.05, 0.3) * (h.w - 3); h.chimZ = r.range(-0.24, 0.02) * h.d; h.backDoor = r.chance(0.6); h.balcony = r.chance(core ? 0.75 : edge ? 0.3 : 0.5); h.trim = TRIM;
  },
};
