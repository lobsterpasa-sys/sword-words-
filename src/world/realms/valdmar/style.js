// Облик домов Вальдмара: дикий камень внизу, сруб наверху, крутые крыши с резными коньками.

export const STYLE = {
  style(h, r) {
    const core = h.zone === 'core', edge = h.zone === 'edge'; h.seed = r.s; h.rich = core ? r.range(0.6, 1) : edge ? r.range(0, 0.45) : r.range(0.25, 0.75); h.floors = core ? 2 : edge ? (r.chance(0.6) ? 1 : 2) : r.chance(0.72) ? 2 : 1; h.fh = []; for (let i = 0; i < h.floors; i++) h.fh.push(i ? r.range(2.4, 2.6) : r.range(2.7, 2.95));
    h.low = h.floors > 1 ? r.weighted([['stone', 7], ['log', 3]]) : r.weighted([['log', 6], ['stone', 2]]); h.high = h.floors > 1 ? r.weighted([['log', 7], ['plank', 2]]) : h.low; h.jetty = h.floors > 1 && h.low === 'stone' && r.chance(0.5) ? r.range(0.25, 0.4) : 0;
    h.logs = r.pick(['#8f6d4c', '#7f5f43', '#977558', '#725741', '#a37f58', '#86664e']); h.stone = r.pick(['#8c8e92', '#80838a', '#96948f', '#878a86']); h.plaster = '#cfc6b4'; h.beam = r.pick(['#54402f', '#4a382b', '#5f4836']);
    h.roof = r.weighted([['grass', core ? 2 : 4], ['shingle', 5], ['slate', core ? 3 : 1]]); h.roofCol = h.roof === 'grass' ? r.pick(['#69744a', '#757850', '#5f6b45']) : h.roof === 'slate' ? r.pick(['#5b6570', '#667079', '#505a66']) : r.pick(['#8a745c', '#7a6651', '#93806a', '#6f5e4d']);
    h.pitch = r.range(1.12, 1.28); h.eave = 0.55; h.verge = 0.5; h.gableFront = h.w < 7.8 ? r.chance(0.86) : r.chance(0.5); h.cross = core ? 2 : r.chance(0.65) ? (r.chance(0.35) ? 2 : 1) : 0; h.crossCol = r.pick(['#6b4a33', '#7a3a2a', '#5a4634']);
    h.accent = r.pick(['#8d3b2c', '#35597a', '#3f6b52', '#a87b2d', '#6d3f55', '#44606a']); h.lattice = true; h.shutters = r.chance(0.85); h.boxes = false; h.ivy = false; h.bench = r.chance(0.4); h.dormers = 0; h.stairSide = r.sign(); h.doorX = -h.stairSide * r.range(0.05, 0.3) * (h.w - 3); h.chimZ = r.range(-0.24, 0.02) * h.d; h.backDoor = r.chance(0.5);
  },
};
