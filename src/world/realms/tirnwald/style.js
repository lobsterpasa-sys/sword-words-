import { NESTS, nearBridge } from './const.js';
import { TRIM, FOOT } from './trim.js';
import { leafRoof, mound } from './roof.js';

// Облик домов Листенхольма: сруб и дранка, крыши-листья с мхом, стрельчатые окна с резными
// наличниками, медные трубы. На помостах домики легче и острее, в склоне холма — норы под травой.

const LOGS = ['#8a6847', '#7a5b3f', '#94724e', '#6f5439', '#9c7a55', '#83643f'], SHAKE = ['#8c7050', '#7b6246', '#9a7d5a', '#6f583e', '#a1835f'], PLAS = ['#d3c39c', '#c9b98e', '#d8c8a6', '#bdb488', '#cbb28a'], MOSS = ['#66703f', '#5a6838', '#737a48', '#5f6b42', '#6d6a3c', '#7b7748'], BROWN = ['#7a6040', '#6b5338', '#86694a', '#75603f'];
const DOOR = ['#3f6b3a', '#7a3f26', '#2f5a52', '#8a5a24', '#5a3a5c', '#96702a', '#3a5674', '#6d2f2a'];

export const STYLE = {
  style(h, r, plan) {
    const core = h.zone === 'core', edge = h.zone === 'edge', x = h.rect.x, z = h.rect.z; h.seed = r.s; h.rich = core ? r.range(0.58, 1) : edge ? r.range(0, 0.45) : r.range(0.25, 0.75); h.trim = TRIM;
    const under = !h.perch && (nearBridge(x, z)[0] < 7.5 || NESTS.some((n) => Math.hypot(n.x - x, n.z - z) < 16.5));
    h.floors = h.perch || h.burrow ? 1 : under ? 1 : core ? 2 : edge ? (r.chance(0.55) ? 1 : 2) : r.chance(0.7) ? 2 : 1; h.fh = []; for (let i = 0; i < h.floors; i++) h.fh.push(i ? r.range(2.35, 2.55) : r.range(2.55, 2.85));
    const w = r.next(); h.logs = r.pick(LOGS); h.stone = r.pick(['#8b8a7c', '#7f8074', '#959182']); h.plaster = r.pick(PLAS); h.beam = r.pick(['#5a432e', '#4d3a28', '#654c34']); h.jetty = 0;
    if (h.perch) { h.low = h.high = w < 0.62 ? 'shake' : 'plank'; h.logs = r.pick(SHAKE); } else if (h.burrow) { h.low = h.high = w < 0.5 ? 'log' : 'plaster'; } else { h.low = w < 0.52 ? 'log' : w < 0.76 ? 'timber' : 'stone'; h.high = h.floors > 1 ? (h.low === 'log' ? (w < 0.3 ? 'log' : 'shake') : r.chance(0.6) ? 'timber' : 'shake') : h.low; if (h.floors > 1 && h.low !== 'log' && r.chance(0.6)) h.jetty = r.range(0.24, 0.4); }
    h.roof = 'shingle'; h.roofCol = r.pick(h.perch ? (r.chance(0.6) ? MOSS : BROWN) : r.chance(0.7) ? MOSS : BROWN); h.pitch = h.perch ? r.range(1.12, 1.3) : r.range(1.08, 1.26); if (under) h.pitch *= 0.9; h.roofKind = 'own'; h.roofFn = h.burrow ? mound : leafRoof; h.turf = !h.perch && r.chance(edge ? 0.5 : 0.25); if (h.turf || h.burrow) { h.roof = 'grass'; h.roofCol = r.pick(['#6f7c44', '#66753f', '#7a8248']); }
    h.eave = 0.55; h.verge = 0.55; h.gableFront = h.perch ? r.chance(0.72) : h.w < 7.2 ? r.chance(0.78) : r.chance(0.4); h.cross = 0; h.dormers = 0; h.reveal = null;
    h.accent = r.pick(DOOR); h.lattice = true; h.shutters = !h.perch && !h.burrow && r.chance(0.55); h.boxes = h.perch ? r.chance(0.6) : r.chance(0.35); h.ivy = !h.perch && !h.burrow && r.chance(0.35); h.bench = r.chance(0.45); const A = r.int(0, 9); h.arches = (k) => (A < (h.perch ? 8 : 5) ? 'point' : k === 0 && A === 5 ? 'point' : false); h.winW = h.perch || edge ? 0.74 : 0.84;
    h.stairSide = r.sign(); h.doorX = -h.stairSide * r.range(0.02, 0.26) * (h.w - 3); if (h.perch) h.doorX = r.range(-0.5, 0.5); h.chimZ = h.perch ? -0.1 * h.d : r.range(-0.24, 0.02) * h.d; h.backDoor = !h.perch && !h.burrow && r.chance(0.5); h.antler = r.chance(0.3); h.pipe = !!h.perch || r.chance(0.3); if (h.perch || h.burrow) h.foot = h.perch ? FOOT : null;
  },
};
