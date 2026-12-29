import { Rect, Path, TAU, lerp, smooth } from '../../../core/math.js';
import { RealmPlan } from '../../city/base.js';
import { STYLE } from './style.js';
import { GIANTS_R, NESTS, BRIDGES, OAK, HILL, HY, RW, RD, RAD, PI, pol, out, inn, nearBridge, setStairs, BURROWS } from './const.js';
import { under, over } from './chart.js';

// Листенхольм: на холме Королевский дуб, вокруг четырнадцать великанов с помостами и висячими
// мостами, внизу — корневые улицы. С севера на юго-запад город рассекает ручей в овраге.

export const NAMES = {
  male: ['Бран', 'Ронан', 'Эдан', 'Корвин', 'Финниан', 'Брин', 'Тарн', 'Осгар', 'Мерик', 'Кедвин', 'Гвилим', 'Логан', 'Дарраг', 'Каэл', 'Имон', 'Рори', 'Теган', 'Олвин', 'Эмрис', 'Лорн', 'Юэн', 'Кормак', 'Бреннан', 'Ниалл', 'Седрик', 'Ивейн', 'Родри', 'Гален', 'Мадок', 'Торвин', 'Кадог', 'Ллойд'],
  female: ['Бриана', 'Мойра', 'Ровена', 'Энид', 'Гвен', 'Сорча', 'Кейтлин', 'Дейдре', 'Олвен', 'Фиона', 'Эйлин', 'Шивон', 'Маэв', 'Тара', 'Линнет', 'Бронвен', 'Кейра', 'Нуала', 'Роанна', 'Эсме', 'Вилла', 'Айви', 'Серен', 'Мораг', 'Нест', 'Мэйр', 'Рианнон', 'Уна', 'Эйра', 'Кара'],
  family: ['Серый Лист', 'Тихий Шаг', 'Медная Кора', 'Зелёный Плащ', 'Белая Сова', 'Рыжий Лис', 'Лунный Мох', 'Быстрый Ручей', 'Ясеневая Ветвь', 'Первый Снег', 'Сорочье Перо', 'Красная Рябина', 'Старый Корень', 'Звонкий Лук', 'Росный Луг', 'Совиный Глаз', 'Хвойный Дым', 'Горький Мёд', 'Три Жёлудя', 'Кленовая Стрела', 'Ночной Дождь', 'Ольховый Мост', 'Лисий Хвост', 'Тёплый Камень', 'Дальний Рог', 'Заячья Тропа', 'Чёрный Терн', 'Птичья Песня', 'Полынный Дым', 'Барсучья Нора', 'Утренний Туман', 'Скорый Дождь', 'Дикая Яблоня', 'Липовый Цвет', 'Осенний Лист', 'Сухая Веточка'],
};
const DESC = {
  id: 'Листенхольм', name: 'Листенхольм', ...STYLE, ...NAMES, fem: 0.36, femaleN: NAMES.female,
  lanes: ['Ежиный лаз', 'Тропа Трёх Пней', 'Земляничный проход', 'Моховая', 'Дятлова тропка', 'Ореховая', 'Грибной переулок', 'Светляковая', 'Тропа Барсука', 'Рябиновая', 'Папоротниковая', 'Кривой Корень', 'Желудёвая', 'Беличий ход', 'Сосновая', 'Черничная', 'Лисий лаз', 'Тропа Старой Хвои', 'Можжевеловая', 'Берестяная'],
  size: (g, z) => (z === 'core' ? [g.range(6.6, 8.2), g.range(6.8, 7.8)] : z === 'mid' ? [g.range(6.0, 7.6), g.range(6.4, 7.4)] : [g.range(5.4, 6.8), g.range(5.8, 6.8)]),
  trades: { trapper: 7, bowyer: 3, fletcher: 2.5, beekeeper: 3, forester: 3, wildherb: 4, herbalist: 2, basketer: 3, bard: 2.4, carpenter: 4, carver: 3, furrier: 3, weaver: 3, cobbler: 2, tailor: 2, baker: 2.4, brewer: 2, potter: 1.4, chandler: 1.6, butcher: 1.4, laborer: 4, washer: 2, fisher: 2.4, merchant: 2, jeweler: 0.8, scribe: 1, teacher: 1.4, guard: 5, widow: 2, gardener: 2.4, carter: 1.6, healer: 1 },
};

export class ListenholmPlan extends RealmPlan {
  constructor(geo) {
    super(geo, DESC); const r = this.rng, S = geo.site; this.stream = S.stream; this.water = S.water; this.baseY = S.base;
    for (const n of NESTS) { n.y0 = this.gy(n.x, n.z); n.Y = S.base + n.h; } setStairs(NESTS); this.nests = NESTS; this.bridges = BRIDGES; this.hy = S.base + HY;
    this.ring(); this.streetsPlan(); this.sample();
    for (const n of NESTS) this.hold(n.x, n.z, GIANTS_R * n.s, GIANTS_R * n.s); this.hold(0, 0, 23, 23); this.marksPlan(); this.burrows(r.fork('норы'));
    this.housesPlan(r.fork('дома')); this.perches(); this.makeYards(r.fork('дворы'), [['garden', 4], ['herbs', 3], ['work', 2.4], ['orchard', 1.4], ['flowers', 1.4]], [7, 5.4, 4]);
    for (const h of this.houses) { DESC.style(h, r.fork(h.i + 9000), this); h.floors = h.fh.length; } this.specials(); this.houses.forEach((h, i) => { h.i = i; }); this.smithFamily();
    this.square = this.free[0].rect; this.plazas = [{ rect: new Rect(-101, 6, 12.5, 11, 0), name: 'Поляна Торга', step: 2.8, stroll: true }, { rect: new Rect(this.show.x, this.show.z, 5, 5, 0), name: 'Поющая Поляна', step: 2.8 }, { rect: this.spar, name: 'Лучное поле', step: 3, yard: true }];
    this.makeLamps(r.fork('фонари'), [this.way, ...this.ringRoad, ...this.big], { step: 17 }); this.plantTrees(r.fork('деревья')); this.makePeople(r.fork('жители')); this.lampR = r.fork('свет'); this.wallInn = { x: -900, z: -900 }; this.flies = 460; this.glow = this.glows();
  }
  /** Подпись места: на помостах, лестницах вокруг стволов и подвесных мостах — своя. */
  placeName(x, z, y) {
    if (y > this.site.base + 4) { const [d, h] = nearBridge(x, z); for (const n of NESTS) { const r = Math.hypot(x - n.x, z - n.z); if (r < 13.2 ? y > n.Y - 1 : false) return n.name; if (r < 5.8 && y > n.y0 + 2.4) return n.name; } if (d < 1.5 && Math.abs(y - h - this.site.base) < 1.8) return 'Подвесной мост'; if (Math.hypot(x, z) < 19 && y > this.hy + 4) return 'Королевский Дуб'; }
    return super.placeName(x, z);
  }
  drawUnder(m, c, s) { under(m, c, s); }
  drawOver(m, c, s, house) { over(m, c, s, house); }
  /** Дома стоят на ровном: не на склоне холма и не в овраге. */
  hillDist(x, z) { return Math.min(Math.hypot(x, z) - 50.2, this.water(x, z) - 11.6); }
  polar(x, z) { const a = Math.atan2(x, -z) / RAD; return [Math.hypot(x, z), a < 0 ? a + 360 : a]; }

  // ---------- живая ограда ----------
  wallR(a) { const d = Math.abs(((a - 41 + 540) % 360) - 180); return RW + 8 * smooth(17, 6, d); }
  ring() {
    this.gate = { x: -RW, z: 4, w: 5.6 }; for (let a = 0; a < 360; a += 4) { const [x, z] = pol(this.wallR(a), a); this.poly.push([x, z]); this.wall.push({ x, z, gate: Math.abs(a - 268) < 1 }); }
  }
  // ---------- улицы ----------
  streetsPlan() {
    const s = (...a) => this.street(...a), K = 'cobble', D = 'dirt';
    this.way = s('Дорога Первого Листа', [[-152, 4], [-134, 4], [-119, 4.4], [-110, 1.4], [-101, 0.6], [-92, 2.8], [-82, 7.6], [-70, 8], [-57.6, 6]], 2.8, K, { main: true });
    this.stairs = [s('Западный всход', [[-57.6, 6], [-52, 5.5], [-27, 2], [-20, 0.6]], 2.3, D, { log: true }), s('Королевский всход', [[0, 19.6], [1, 27], [2, 52], [2, 58]], 2.4, D, { log: true }), s('Северный всход', [[9.4, -17], [14, -23], [27, -44], [30, -48.4]], 1.9, D, { log: true })];
    this.court = s('Двор Корней', Array.from({ length: 37 }, (_, i) => pol(20.4, i * 10)), 1.9, 'flag', { straight: true, loop: true }); s('Двор Корней', [[-20.4, 0], [-13.4, 0]], 2.2, 'flag', { straight: true });
    const R = (L) => L.map(([a, r]) => pol(r, a)), q = (n, L, hw = 1.9, k = K) => s(n, R(L), hw, k);
    this.ringRoad = [q('Корневая улица', [[264, 57.9], [285, 54.6], [307, 50.4], [330, 53], [0, 55], [16, 55.6], [32, 56.8], [50, 54], [75, 49.6]]), q('Корневая улица', [[75, 49.6], [96.6, 43.4], [115, 46.8], [128, 50.4], [140, 51.2], [154, 51.6], [166, 54], [178, 58]]), q('Корневая улица', [[178, 58], [200, 56], [221, 52.6], [240, 54.6], [264, 57.9]])];
    // мосты по земле: через овраг на юг и на восток
    this.south = s('Горбатый мост', [[2, 58], [-0.4, 65.2], [6.4, 78], [13.2, 91], [15, 96]], 1.7, K, { bridge: 1 }); this.east = s('Выдрин мост', [pol(49.6, 75), [56, -14.6], [66, -16], [97.4, -18], [105, -17.4]], 1.7, K, { bridge: 1 });
    this.big = [
      s('Охотничья улица', [pol(53.2, 334), [-31, -62], [-41, -76], [-55, -88.6], [-74, -91], [-88, -80]], 1.8, D), s('Охотничья улица', [[-88, -80], [-102, -72], [-113.6, -60], [-116.6, -44], [-110, -26], [-104, -9], [-103, 5]], 1.8, D),
      s('Тропа Света', [pol(55.6, 16), [18, -70], [22, -84], [23.6, -94]], 2, K), s('Улица Ястребов', [pol(54, 50), [55, -50], [64, -68], [72, -86], [74, -103], [66, -118], [53, -124]], 1.7, D),
      s('Улица Лучников', [pol(54.4, 236), [-55, 37], [-65, 51], [-64, 66], [-50, 74], [-32, 71], [-14, 64], pol(57.6, 184)], 1.7, D), s('Кузнечная тропа', [[-64, 66], [-76, 71], [-92, 71], [-106, 72], [-121, 64], [-127, 50]], 1.7, D), s('Кузнечная тропа', [[-127, 50], [-120, 43.4], [-111, 40], [-104, 38], [-100.8, 32], [-100.8, 20], [-103, 8]], 1.6, D),
      s('Улица Травниц', [[15, 96], [26, 104], [42, 107], [58, 106], [74, 99], [87, 82], [92, 62], [90, 44], [95, 26], [106, 10], [108, -6], [105, -17.4]], 1.9, D), s('Цаплина тропа', [[105, -17.4], [104, -34], [109, -50], [118, -62], [116, -78]], 1.6, D), s('Тропа Памяти', [[15, 96], [0, 104], [-14, 112], [-26, 118]], 1.5, D),
      s('Родниковая тропа', [[106, 10], [116, 12], [125, 18]], 1.4, D),
    ];
    const lane = (L, hw = 1.2) => s('', L, hw, D, { lane: true });
    this.lanes = [
      lane([[-41, -76], [-34, -92], [-32, -108], [-22, -122], [-6, -126], [8, -122]]), lane([[-74, -91], [-80, -106], [-76, -118]]), lane([[-88, -80], [-76, -66], [-72, -50], [-66, -36], [-60, -22], pol(55, 280)]),
      lane([[18, -70], [10, -98], [4, -112], [8, -122]]), lane([[66, -118], [82, -121]]), lane([[-65, 51], [-80, 55], [-86, 46]]), lane([[-50, 74], [-52, 86], [-60, 98]]), lane([[42, 107], [38, 124], [30, 136]]), lane([[74, 99], [82, 110], [78, 118]]),
      lane([[87, 82], [104, 80], [116, 70]]), lane([[92, 62], [110, 58], [124, 48], [130, 36]]), lane([[104, -34], [132, -18], [134, 0], [125, 18]]),
    ];
    this.south.gap = this.east.gap = (x, z) => this.water(x, z) < 9.6; // над оврагом мостовой нет, там мост
    // тропа стражи вдоль ограды
    const arc = (r, a0, a1) => { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 4)); return Array.from({ length: n + 1 }, (_, i) => pol(r, lerp(a0, a1, i / n))); }, foot = (r, a, b) => s('Тропа Стражи', arc(r, a, b).map(([x, z]) => { const L = Math.hypot(x, z), k = 1 + 2.6 / L * Math.exp(-((Math.hypot(x - 137.4, z - 23.2) / 9) ** 2)); return [x * k, z * k]; }), 1.2, D, { straight: true, foot: true }); /* у источника тропа отступает к ограде */
    this.foot = [foot(139.4, 271.8, 392), foot(139.4, 266, 224), foot(139.4, 60, 199)];
    this.aside();
  }
  /** Дорожки обходят великанов и край оврага. */
  aside() {
    for (const s of [...this.streets, ...this.streets]) {
      if (s === this.way || s.bridge || s === this.court) continue; let k = 0; const P = []; for (let t = 0, n = Math.max(1, Math.ceil(s.p.len / 1.6)); t <= n; t++) { const q = s.p.at(s.p.len * t / n); P.push([q.x, q.z]); }
      const p = P.map(([x, z], i) => {
        for (const n of NESTS) { const d = Math.hypot(x - n.x, z - n.z) || 0.01, e = 6.6 * n.s + s.hw; if (d < e) { k++; x = n.x + (x - n.x) / d * e; z = n.z + (z - n.z) / d * e; } }
        const w = this.water(x, z), need = 10.4 + s.hw; if (w < need && i > 1 && i < P.length - 2) { const e = 0.6, gx = this.water(x + e, z) - this.water(x - e, z), gz = this.water(x, z + e) - this.water(x, z - e), l = Math.hypot(gx, gz) || 1; k++; x += gx / l * (need - w); z += gz / l * (need - w); }
        return [x, z];
      }); if (k) s.p = new Path(p.filter((q, i) => !i || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 0.3));
    }
  }

  // ---------- главные здания ----------
  marksPlan() {
    const M = (id, name, x, z, hx, hz, r, pad = 0.5) => this.mark(id, name, x, z, hx, hz, r, pad), to = (x, z, X, Z) => Math.atan2(X - x, Z - z);
    this.mark('throne', 'Королевский Дуб', 0, 0, 10, 10, -PI / 2, 0); this.marks.throne.y = this.hy + 0.16;
    { const a = OAK.royal, [x, z] = pol(14.2, a); this.marks.royal = { id: 'royal', name: 'Покои короля', rect: new Rect(x, z, 4.6, 3.2, inn(a)), y: this.hy + OAK.ring + 0.12 }; }
    M('cathedral', 'Храм Живого Света', 31, -113, 9.6, 15, to(31, -113, 23.6, -92)); M('library', 'Книжное Дупло', -20.6, -83, 8.6, 8.6, to(-20.6, -83, -37, -71)); M('tavern', 'Трактир «Сонный Филин»', -84.6, 30, 7.2, 6.2, to(-84.6, 30, -99, 8)); M('hall', 'Зал Рогов', -92.6, -20.4, 7.4, 6.2, to(-92.6, -20.4, -98, 6));
    M('barracks', 'Дом Зелёной Стражи', -126, -17, 6.6, 6, 0); M('stable', 'Оленник', -126.6, 28.4, 7.6, 7.4, PI); M('smithy', 'Кузня Медного Листа', -88, 84.6, 6.2, 5.6, PI); M('healers', 'Дом Травниц', 74, 78, 6.4, 5.4, to(74, 78, 90, 76)); M('mill', 'Мельница у Запруды', -22, 79.6, 5, 4.4, to(-22, 79.6, -23, 66));
    const H = (...a) => this.hold(...a); this.fore = [new Rect(-126, -5.8, 6.8, 5.3, 0), new Rect(-126.6, 14.8, 7.6, 6.3, 0)]; H(-126, -5.8, 6.8, 5.3); H(-126.6, 14.8, 7.6, 6.3); H(-88, 73, 3, 6.4); H(-101, 6, 14.5, 13); this.free.push({ rect: new Rect(-101, 6, 14.5, 13, 0) }); H(-RW, 4, 9, 12);
    this.show = { x: pol(38, 140)[0], z: pol(38, 140)[1], R: 17, a: 140, stage: pol(44.4, 140) }; H(...pol(37.5, 140), 9.6, 10.4, inn(140)); this.spar = new Rect(-62, -73.4, 8.6, 5.4, 0.5); H(-62, -73.4, 9.4, 6.2, 0.5); this.spa = { x: 130.4, z: 22, R: 5.2 }; H(130.4, 22, 7.6, 7.6);
    this.memory = new Rect(-33, 126, 12, 9.4, 0.35); this.garden = this.memory; this.ring0 = { x: -101, z: 6, r: 3.5, n: 7 }; H(-33, 126, 12.6, 10, 0.35); this.bees = new Rect(56, 119, 5.4, 6.4, 0); H(56, 119, 5.8, 6.8); this.beds = new Rect(62, 66, 8.4, 6.4, 0.3); H(62, 66, 8.8, 6.8, 0.3); this.pen = new Rect(-111.4, 31, 5.4, 6, 0.2); this.wash = { x: 111.4, z: 4.4 }; H(111.4, 4.4, 2.6, 3.0);
    H(-111.4, 31, 5.8, 6.4, 0.2); H(-34.6, -71.4, 3, 3); H(6.4, 78, 4, 20, -0.49); H(82, -17, 18, 3.6, 0.06); this.wellAt = [[21.6, 110.4], [116.4, 5.2]]; for (const [x, z] of this.wellAt) H(x, z, 2.2, 2.2);
  }
  /** Норные дома: вход в склон холма, крыша — трава. */
  burrows(r) {
    for (const [a, w, d] of BURROWS) { const [x, z] = pol(45.6 - d / 2, a), rect = new Rect(x, z, w / 2, d / 2, out(a)), y = this.gy(...pol(46.4, a)); this.houses.push({ i: this.houses.length, rect, w, d, zone: 'mid', street: 'Корневая улица', y: y + 0.12, lo: y, burrow: a }); this.taken.push(new Rect(x, z, w / 2 + 1.8, d / 2 + 1.4, out(a))); }
    void r;
  }
  /** Дома на помостах: спиной наружу, дверью к стволу. */
  perches() {
    for (const n of NESTS) n.homes.forEach((a, k) => { const g = this.rng.fork(`гнездо ${n.i}:${k}`), w = g.range(5.5, 6.0), d = g.range(5.0, 5.6), [u, v] = pol(6.95 + d / 2, a), core = n.h > 10; this.houses.push({ i: this.houses.length, rect: new Rect(n.x + u, n.z + v, w / 2, d / 2, inn(a)), w, d, zone: core ? 'core' : 'mid', street: n.name, y: n.Y + 0.1, lo: n.Y, gy: () => n.Y, perch: n, ang: a }); });
  }
  housesPlan(r) {
    const zone = (x, z) => { const d = Math.hypot(x, z); return d < 66 || Math.hypot(x + 100, z - 6) < 26 ? 'core' : d < 104 ? 'mid' : 'edge'; }, row = (s, side, o = {}) => this.row(s.p, side, s.hw, zone, s.name, { rng: r, drop: 1.25, step: 1.1, gap: [0.6, 2.0], near: [3.2, 6.5], air: 0.62, airGap: [9, 18], wall: 7.4, pad: 0.9, inc: 1.6, ...o });
    row(this.way, 1, { from: 14 }); row(this.way, -1, { from: 14 }); for (const s of this.ringRoad) for (const e of [1, -1]) row(s, e, { gap: [0.8, 2.2], air: 0.7, airGap: [9, 18] }); for (const s of this.big) for (const e of [1, -1]) row(s, e); for (const s of this.lanes) for (const e of [1, -1]) row(s, e, { size: (g) => [g.range(5.4, 6.8), g.range(5.8, 6.8)], air: 0.85, airGap: [11, 24] });
  }
  specials() {
    const sp = (id, o) => this.special(id, { boxes: false, ivy: false, bench: true, ...o }), wood = { low: 'log', high: 'shake', logs: '#7a5c40', roofKind: 'own' };
    sp('hall', { dayK: 1.45, ...wood, trade: 'mayor', fh: [3.5, 2.7], stairSide: 1, doorX: 0, accent: '#3f6b3a', big: true, gableFront: true, face: 'horns', keeper: { name: 'Олвин', family: 'Старый Корень', role: 'хранитель Рогов', age: 63 } });
    sp('tavern', { dayK: 1.35, ...wood, trade: 'innkeeper', fh: [3.2, 2.7], logs: '#86664a', stairSide: -1, doorX: 0.3, accent: '#8a5a24', big: true, gableFront: true, face: 'owl', keeper: { name: 'Мэйр', family: 'Горький Мёд', role: 'хозяйка трактира', age: 48, female: true } });
    sp('barracks', { dayK: 1.5, ...wood, trade: 'sergeant', fh: [3.1, 2.6], logs: '#6c523a', stairSide: 1, doorX: -0.6, accent: '#2f5a35', big: true, gableFront: true, face: 'shield', keeper: { name: 'Кадог', family: 'Тихий Шаг', role: 'начальник стражи', age: 45 } });
    sp('healers', { dayK: 1.5, ...wood, trade: 'healer', fh: [3.0, 2.5], logs: '#917255', stairSide: 1, doorX: 0.2, accent: '#6d8f4a', big: true, open: [7, 21], keeper: { name: 'Рианнон', family: 'Липовый Цвет', role: 'старшая травница', age: 58, female: true } });
    sp('mill', { ...wood, trade: 'miller', fh: [3.0, 2.5], logs: '#7f6448', stairSide: -1, doorX: 0, accent: '#7a5a34', public: true, keeper: { name: 'Имон', family: 'Быстрый Ручей', role: 'мельник', age: 52 } });
    sp('royal', { ...wood, trade: 'king', rich: 0.95, fh: [2.9, 2.6], y: this.marks.royal.y, lo: this.hy + OAK.ring, gy: () => this.hy + OAK.ring, perch: { oak: true, Y: this.hy + OAK.ring }, high: 'shake', logs: '#8a6a48', stairSide: 1, doorX: -0.4, accent: '#3f5f3a', big: true, palace: true });
  }
  smithFamily() { const m = this.marks.smithy.rect, h = this.houses.filter((q) => !q.special && !q.perch && !q.burrow && q.floors > 1).sort((a, b) => Math.hypot(a.rect.x - m.x, a.rect.z - m.z) - Math.hypot(b.rect.x - m.x, b.rect.z - m.z))[0]; if (!h) return; const F = 'Медная Кора'; h.trade = 'smith'; h.rich = 0.6; h.title = 'Дом кузнеца'; h.owner = 'Ниалл ' + F; h.people = [{ name: 'Ниалл', family: F, female: false, age: 47, role: 'кузнец' }, { name: 'Сорча', family: F, female: true, age: 43, role: 'жена кузнеца' }, { name: 'Энид', family: F, female: true, age: 18, role: 'подмастерье' }, { name: 'Рори', family: F, female: false, age: 10, role: 'сын кузнеца', child: true }]; this.smithHouse = h; }

  // ---------- деревья внутри ограды ----------
  plantTrees(r) {
    const P = (name, x, z, s = 1, v = r.int(0, 1)) => this.trees.push({ x, z, name, s, yaw: (x * 7 + z * 3) % 6, v }), T = this.taken, homes = this.houses.filter((h) => !h.perch).map((h) => h.rect);
    // живая ограда: между брёвнами растут деревья, снаружи терновник; кроны Ворот Близнецов
    for (const e of [-1, 1]) this.trees.push({ x: this.gate.x + e * 0.4, z: this.gate.z - e * 3.0, name: 'giant', s: 0.5, yaw: e * 1.3, v: e > 0 ? 1 : 2, y: this.gy(this.gate.x, this.gate.z) + 1.6 });
    for (let a = 4; a < 360; a += 9) { const [x, z] = pol(this.wallR(a) + r.range(-0.2, 0.2), a + r.range(-1, 1)); if (Math.abs(a - 268) < 9 || this.water(x, z) < 6.5) continue; P(r.weighted([['oak', 4], ['linden', 4], ['birch', 2], ['spruce', 1.5]]), x, z, r.range(1.15, 1.6)); }
    for (let a = 1; a < 360; a += 2.6) { const [x, z] = pol(this.wallR(a) + r.range(1.1, 2.4), a); if (Math.abs(a - 268) < 6 || this.water(x, z) < 5) continue; P(r.weighted([['bush', 6], ['fern', 3], ['rock', 0.6]]), x, z, r.range(0.9, 1.5)); }
    // великаны: крона рисуется всегда, ствол построен отдельно
    for (const n of NESTS) this.trees.push({ x: n.x, z: n.z, name: 'giant', s: n.s, yaw: n.i * 1.7, v: n.i % 3, y: n.y0 }); this.trees.push({ x: 0, z: 0, name: 'kingoak', s: 1, yaw: 0, v: 0, y: this.hy });
    // Роща Памяти: молодые деревья кольцом у дорожки
    { const M = this.memory; this.memoryTrees = []; for (let i = 0; i < 15; i++) { const t = (i + 0.9) / 15.8 * TAU, d = i % 2 ? 9.4 : 7.9, x = M.wx(Math.sin(t) * d * 1.16, Math.cos(t) * d * 0.94), z = M.wz(Math.sin(t) * d * 1.16, Math.cos(t) * d * 0.94); this.memoryTrees.push([x, z]); P(['linden', 'birch', 'apple', 'oak'][i % 4], x, z, 0.52 + (i * 7 % 5) * 0.07); } }
    const small = new Set(['bush', 'fern', 'rock', 'stump', 'log', 'mushroom']), ok = (x, z, q, name) => {
      if (this.wallDist(x, z) < 3.4 || Math.hypot(x, z) < 23.4) return false; const c = new Rect(x, z, q, q, 0); if (!this.clearOfStreets(c, small.has(name) ? 0.3 : 0.7) || T.some((e) => c.hits(e, 0.3)) || homes.some((e) => c.hits(e, small.has(name) ? 0.3 : 1.5))) return false; if (this.water(x, z) < 1.4) return false; if (small.has(name)) return true;
      if (nearBridge(x, z)[0] < 4.6) return false; return NESTS.every((n) => Math.hypot(n.x - x, n.z - z) > 15.4) && !(Math.hypot(x, z) < 50 && Math.hypot(x, z) > 23);
    }, apart = (x, z, d) => !this.trees.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < d * d);
    for (let i = 0; i < 1500; i++) { const a = r.next() * TAU, d = Math.sqrt(r.next()) * RW, x = Math.sin(a) * d, z = Math.cos(a) * d, name = r.weighted([['oak', 5], ['linden', 3], ['birch', 4], ['spruce', 3], ['pine', 1.6], ['poplar', 0.6]]); if (ok(x, z, 1.4, name) && apart(x, z, 6.2)) P(name, x, z, r.range(0.95, 1.4)); }
    for (let i = 0; i < 2600; i++) { const a = r.next() * TAU, d = Math.sqrt(r.next()) * RW, x = Math.sin(a) * d, z = Math.cos(a) * d, name = r.weighted([['fern', 9], ['bush', 3], ['mushroom', 3], ['rock', 1], ['stump', 0.8], ['log', 0.6]]); if (ok(x, z, 0.6, name) && apart(x, z, 1.5)) P(name, x, z, r.range(0.8, 1.3)); }
    for (let i = 0; i < 260; i++) { const a = r.next() * 360, [x, z] = pol(r.range(27, 47), a); if (ok(x, z, 0.6, 'fern') && apart(x, z, 2)) P(r.weighted([['fern', 5], ['bush', 2], ['flower2', 2], ['mushroom', 1.5]]), x, z, r.range(0.8, 1.2)); }
  }
  /** Название места: гнёзда и мосты — по высоте героя, поэтому их подписывает город (см. index.js). */
  onWall() { return false; }
  /** Светлячки: у дуба, на помостах, у ручья и на полянах. */
  glows() { const R = [new Rect(0, 0, 22, 22, 0), new Rect(this.show.x, this.show.z, 14, 14, 0), this.memory, new Rect(this.spa.x, this.spa.z, 9, 9, 0), new Rect(-101, 6, 16, 14, 0)]; for (const n of NESTS) { const q = new Rect(n.x, n.z, 7, 7, 0); q.y = n.Y + 0.6; R.push(q, new Rect(n.x, n.z, 11, 11, 0)); } for (let i = 1; i < this.stream.length; i++) { const [a, b] = [this.stream[i - 1], this.stream[i]]; if (Math.hypot(...a) < 150) R.push(new Rect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 5, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, Math.atan2(b[0] - a[0], b[1] - a[1]))); } return R; }
  /** Обходы стражи. */
  patrols(st) { const [A, B, C] = this.ringRoad, L = this.big; return [[st(this.way, 0.05), st(this.way, 0.4), st(this.way, 0.95)], [st(A, 0.05), st(A, 0.5), st(A, 0.95), st(B, 0.5), st(B, 0.95), st(C, 0.5), st(C, 0.95)], [st(L[0], 0.1), st(L[0], 0.9), st(L[1], 0.5), st(L[1], 0.95)], [st(L[7], 0.05), st(L[7], 0.3), st(L[7], 0.6), st(L[7], 0.95)], [st(L[4], 0.1), st(L[4], 0.5), st(L[5], 0.2), st(L[5], 0.9)], [st(this.foot[0], 0.05), st(this.foot[0], 0.35), st(this.foot[0], 0.7)], [st(this.foot[2], 0.1), st(this.foot[2], 0.5), st(this.foot[2], 0.9)]]; }
}
void HILL; void RD;
