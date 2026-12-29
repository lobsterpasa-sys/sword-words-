import { TRIM } from './trim.js';

// Облик домов Шафрабада: глина и побелка, плоские крыши с зубцами, решётчатые окна,
// резные балконы-шкатулки, синие изразцы у дверей, башенки-ветроловы.

const EARTH = ['#d2ad7a', '#c99f6c', '#dab98a', '#cda476', '#d8b27e', '#c4976a'], WARM = ['#cf8f66', '#d99c74', '#c67f5c', '#dba27e'], WHITEW = ['#e9dcc0', '#e6d6b4', '#efe4cc'], DOOR = ['#1f6f74', '#24578a', '#2f7f86', '#7a3f26', '#3f6a4a', '#8a5a2c', '#2b4a7a'], TILES = ['#2b8f96', '#2f6fa0', '#24478a', '#3f9a8a', '#c98a34'];

export const STYLE = {
  style(h, r, plan) {
    const core = h.zone === 'core', edge = h.zone === 'edge', [, a] = plan.polar(h.rect.x, h.rect.z); h.seed = r.s; h.rich = core ? r.range(0.58, 1) : edge ? r.range(0, 0.42) : r.range(0.25, 0.75);
    h.floors = core ? (r.chance(0.4) ? 3 : 2) : edge ? (r.chance(0.42) ? 1 : 2) : r.chance(0.14) ? 3 : r.chance(0.2) ? 1 : 2; h.fh = []; for (let i = 0; i < h.floors; i++) h.fh.push(i ? r.range(2.6, 2.8) : r.range(2.85, 3.15));
    h.low = 'adobe'; h.high = 'adobe'; h.jetty = 0; h.stone = '#cfb184'; const w = r.next(); h.plaster = r.pick(w < (core ? 0.34 : edge ? 0.12 : 0.22) ? WHITEW : w < (a > 95 && a < 200 ? 0.6 : 0.42) ? WARM : EARTH); h.beam = r.pick(['#6b4a30', '#7a5636', '#5c4029']);
    h.tile = r.pick(TILES); h.reveal = ['adobe', h.plaster]; h.accent = r.pick(DOOR); h.lattice = true; h.shutters = false; h.boxes = false; const A = r.int(0, 9); h.arches = (k) => (k === 0 ? (A < 5 ? 'point' : false) : A < 7 ? 'point' : false);
    h.roof = 'adobe'; h.roofCol = h.plaster; h.roofKind = 'flat'; h.parapet = r.range(0.66, 0.95); h.steps = h.rich > 0.5 && r.chance(0.6); h.horns = r.chance(0.45); h.pitch = 0.4; h.eave = 0; h.verge = 0; h.gableFront = false; h.cross = 0; h.dormers = 0; h.winW = edge ? 0.62 : 0.74;
    h.sill = '#c9ab7c'; h.ivy = false; h.vine = false; h.bench = r.chance(0.5); h.stairSide = r.sign(); h.doorX = -h.stairSide * r.range(0.05, 0.3) * (h.w - 3); h.chimZ = r.range(-0.24, 0.02) * h.d; h.backDoor = r.chance(0.6); h.balcony = false; h.oriel = h.floors > 1 && r.chance(core ? 0.7 : edge ? 0.12 : 0.4); h.wind = !edge && r.chance(core ? 0.34 : 0.22); h.dye = r.chance(0.5); h.trim = TRIM;
  },
};
