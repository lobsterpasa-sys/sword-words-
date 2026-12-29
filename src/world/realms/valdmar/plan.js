import { Rect } from '../../../core/math.js';
import { RealmPlan } from '../../city/base.js';
import { VALD } from '../lands.js';
import { STYLE } from './style.js';
import { under, over } from './chart.js';

// План Рудхейма. Город стоит на трёх террасах в горной чаше: внизу ворота и торг, посередине
// кузнецы вокруг Горновой площади, наверху Чертог Молота, рудник и святилище в скале.

const D = {
  id: 'рудхейм', name: 'Рудхейм', fem: 0.24, ...STYLE,
  male: ['Хакон', 'Торстейн', 'Бьорн', 'Сигурд', 'Рагнар', 'Эйвинд', 'Кетиль', 'Гуннар', 'Асмунд', 'Ивар', 'Орм', 'Скули', 'Хальдор', 'Снорри', 'Торгрим', 'Арни', 'Освиф', 'Колбейн', 'Вестейн', 'Стейнар', 'Фроди', 'Грим', 'Эгиль', 'Хёгни', 'Барди', 'Торфинн', 'Олаф', 'Бранд', 'Сверрир', 'Магни'],
  femaleN: ['Астрид', 'Гудрун', 'Сигрид', 'Хельга', 'Тордис', 'Рагнхильд', 'Ингеборг', 'Торунн', 'Аслауг', 'Свава', 'Гро', 'Ауд', 'Брюнхильд', 'Сольвей', 'Унн', 'Гейрхильд', 'Йорунн', 'Хильдр', 'Раннвейг', 'Эльса', 'Дагни', 'Тора', 'Вигдис', 'Фрейдис'],
  family: [['Чёрный Горн', 'Чёрный Горн'], ['Медвежья Лапа', 'Медвежья Лапа'], ['Железнобокий', 'Железнобокая'], ['Седой', 'Седая'], ['Каменный Лоб', 'Каменный Лоб'], ['Рыжий', 'Рыжая'], ['Тихий', 'Тихая'], ['Волчий След', 'Волчий След'], ['Белобородый', 'Белокурая'], ['Крепкая Кирка', 'Крепкая Кирка'], ['Морозный', 'Морозная'], ['Долгий', 'Долгая'], ['Сосновый Лист', 'Сосновый Лист'], ['Хмурый', 'Хмурая'], ['Семь Молотов', 'Семь Молотов'], ['Оленья Тропа', 'Оленья Тропа'], ['Звонкий', 'Звонкая'], ['Ледяной', 'Ледяная'], ['Весельчак', 'Хохотунья'], ['Острый Глаз', 'Острый Глаз'], ['Рудный', 'Рудная'], ['Копчёный Лосось', 'Копчёный Лосось'], ['Широкий', 'Широкая'], ['Громкий', 'Громкая'], ['Совиный', 'Совиная'], ['Снежный', 'Снежная'], ['Кривой Топор', 'Кривой Топор'], ['Мудрый', 'Мудрая'], ['Угольщик', 'Угольщица'], ['Ясный', 'Ясная']],
  lanes: ['Медвежий проход', 'Рунная', 'Угольный ряд', 'Кирочная', 'Оленья', 'Волчий угол', 'Каменотёсов', 'Щитовая', 'Сосновая', 'Ледяной проход', 'Горновая', 'Тихий уступ', 'Старая штольня', 'Копчёная'],
  size(r, z) { return z === 'core' ? [r.range(6.8, 8.6), r.range(8, 10.2)] : z === 'edge' ? [r.range(5.8, 7.2), r.range(6.4, 8.2)] : [r.range(6.2, 8), r.range(7, 9.2)]; },
  trades: { bladesmith: 4, armorer: 3, miner: 9, carver: 3, furrier: 4, trapper: 3, brewer: 2, carpenter: 3, mason: 4, weaver: 2, cobbler: 2, baker: 2, butcher: 1.5, herbalist: 1, jeweler: 1.5, guard: 5, laborer: 5, widow: 1.5, merchant: 2, skald: 0.8, carter: 2, washer: 1.5, chandler: 1, cooper: 1.4 },
};

export const NAMES = D;

export class RudheimPlan extends RealmPlan {
  constructor(geo) {
    super(geo, D); const r = this.rng, S = this.site; this.T = VALD.T;
    this.poly = [[-12, 163], [-60, 157], [-97, 147], [-103, 120], [-110, 80], [-115, 40], [-116, 0], [-112, -40], [-98, -90], [-84, -131], [-70, -144], [0, -146], [70, -146], [84, -131], [98, -90], [112, -40], [116, 0], [115, 40], [110, 80], [103, 120], [97, 147], [60, 157], [12, 163]];
    this.square = new Rect(0, 105, 22, 16, 0); this.forge = new Rect(0, 8, 15.5, 14, 0); this.court = new Rect(0, -72, 20, 15, 0); this.courtY = S.base + 15.6; this.streetsPlan(r.fork('улицы'));
    this.plazas = [{ rect: this.square, name: 'Торг', step: 3 }, { rect: this.forge, name: 'Горновая площадь', step: 3 }, { rect: this.court, name: 'Двор Чертога' }];
    this.perch = { x: 0, z: 104, n: 14 }; this.spar = { x: 12.4, z: -79.6, R: 9 }; this.ring0 = { x: 0, z: 105, r: 4.5, n: 7 };
    this.marksPlan(); this.sample(); this.housesPlan(r.fork('дома')); this.specials();
    for (const h of this.houses) if (!h.special) D.style(h, r.fork('дом' + h.i), this);
    this.brokk(); this.makePeople(r.fork('люди')); this.makeYards(r.fork('дворы'), [['work', 5], ['hens', 1.6], ['wood', 3], ['garden', 1.2]], [6, 4.5]);
    this.makeLamps(r.fork('фонари'), this.streets.filter((s) => s.kind !== 'dirt')); this.plazaLamps();
    this.makeTrees(r.fork('деревья'), 90, 112, [['pine', 4], ['spruce', 5], ['birch', 1]], { z: 10, air: 40, ok: (x, z) => this.flat(x, z, 1.6) });
    for (const [x, z, R, n, air] of [[-82, -98, 25, 130, 15], [-106, 20, 30, 120, 17], [-84, 37, 14, 40, 17], [-108, -16, 12, 40, 16], [-45, 72, 17, 50, 18], [50, 72, 22, 60, 20], [92, -84, 16, 50, 17], [38, -38, 14, 24, 22], [92, 22, 18, 40, 20], [18, -136, 22, 50, 20], [96, 72, 12, 24, 20]]) this.makeTrees(r.fork('роща' + x), n, R, [['pine', 4], ['spruce', 6], ['birch', 1.4]], { x, z, air, wall: 2, ok: (a, b) => this.flat(a, b, 1.6) });
  }
  drawUnder(m, c, s) { under(m, c, s); }
  drawOver(m, c, s, house) { over(m, c, s, house); }
  /** Кузнец Брокк с семьёй живёт в ближнем к кузне доме. */
  brokk() { const m = this.marks.smithy.rect, h = this.houses.filter((q) => !q.special && q.floors > 1).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; if (!h) return; h.trade = 'smith'; h.rich = 0.7; h.title = 'Дом кузнеца'; h.owner = 'Брокк Семь Горнов'; h.people = [{ name: 'Брокк', family: 'Семь Горнов', female: false, age: 49, role: 'кузнец' }, { name: 'Асгерд', family: 'Семь Горнов', female: true, age: 45, role: 'жена кузнеца' }, { name: 'Кнут', family: 'Семь Горнов', female: false, age: 17, role: 'сын кузнеца', child: true }, { name: 'Фрида', family: 'Семь Горнов', female: true, age: 9, role: 'дочь кузнеца', child: true }]; this.smithHouse = h; }
  /** Ровно ли вокруг: у подпорных стен и на склоне ничего не ставим. */
  flat(x, z, d = 2) { const a = this.gy(x, z); for (const [u, v] of [[d, 0], [-d, 0], [0, d], [0, -d]]) if (Math.abs(this.gy(x + u, z + v) - a) > 0.5) return false; return true; }

  streetsPlan(r) {
    const s = (...a) => this.street(...a), flag = { straight: true };
    this.main = s('Воротная', [[0, 170], [0, 146], [1, 121]], 3.4);
    // нижний город
    this.lowE = s('Меховой ряд', [[22, 113], [46, 118], [70, 114], [86, 103]], 2.2); this.lowW = s('Рыбный ряд', [[-22, 107], [-40, 108], [-59, 106.5], [-79, 104], [-89, 95], [-93, 82]], 2.2);
    this.guardE = s('Дозорная', [[86, 103], [85, 121], [70, 136], [36, 144], [3, 147]], 1.9, 'dirt'); this.guardW = s('Дозорная', [[-3, 147], [-28, 145], [-47, 137], [-60, 134.5], [-73, 137], [-85, 127], [-82, 112], [-79, 104]], 1.9, 'dirt');
    s('', [[36, 116], [38, 130], [36, 144]], 1.5, 'dirt'); s('', [[-42.6, 107.8], [-43, 124], [-37, 141.4]], 1.6, 'dirt'); s('', [[66, 115.5], [68, 126], [70, 136]], 1.4, 'dirt');
    // подъёмы
    this.stair1 = s('Нижняя лестница', [[0, 90], [0, 55]], 3.6, 'flag', flag); this.stair2 = s('Верхняя лестница', [[0, -12], [0, -57]], 3.6, 'flag', flag);
    this.cart = s('Возчий подъём', [[20, 99], [26, 98], [46, 95], [66, 86], [80, 71], [84, 54], [77, 40], [60, 31], [40, 27], [29, 20], [15, 13]], 2.5);
    this.ore = s('Рудный подъём', [[-66, 13], [-78, 10], [-90, -1], [-95, -17], [-92, -35], [-82, -51], [-68, -61], [-50, -66], [-34, -71], [-19, -73]], 2.4);
    // кузнечная терраса
    this.mid = s('Звонкая', [[0, 55], [0, 22]], 3.2, 'cobble', flag); this.midE = s('Кузнечный ряд', [[15, 5], [40, 8], [66, 4], [88, -6], [97, -22]], 2.2); this.midW = s('Молотовая', [[-15, 8], [-38, 10], [-57, 11.5], [-66, 13]], 2.3);
    s('', [[42, 8], [45, -12], [39, -33]], 1.7); s('', [[-36, 10], [-36, -12], [-33, -31]], 1.7); s('', [[-36, 10], [-37, 28], [-34, 45]], 1.7); s('', [[70, 3], [72, -18], [66, -36]], 1.6, 'dirt'); s('', [[14, 44], [0.5, 42], [-14, 44]], 1.5, 'cobble');
    this.wild = [s('К молотам', [[-33.6, -30], [-38, -33], [-43.6, -34.4]], 1.6, 'dirt'), s('Угольная тропа', [[-64.5, 14], [-63.6, 24], [-67, 34], [-80, 35.5], [-94, 33], [-105, 28]], 1.3, 'dirt'), s('Тропа к курганам', [[-79, -54.5], [-85, -66], [-85.5, -84], [-80.4, -96.5], [-75, -105.6]], 1.3, 'dirt')];
    // верхний двор
    this.rail = s('Рудничная', [[19, -73], [42, -75], [58, -90], [62, -116], [62, -143]], 2.3); this.path = s('Тропа Предков', [[-44, -69], [-46, -92], [-40, -116], [-31, -134], [-30, -143]], 2.0, 'flag'); s('', [[17, -86], [24, -96], [46, -100], [60, -101]], 1.6, 'dirt');
  }
  marksPlan() {
    this.hall = this.mark('throne', 'Чертог Молота', 0, -108, 9, 18.5, 0, 0.6); this.mark('cathedral', 'Святилище Первых Кузнецов', -30, -147, 9, 3, 0); this.mark('mine', 'Старый рудник', 62, -147, 6, 3, 0);
    this.mark('tavern', 'Корчма «Медный котёл»', -31.5, 117.5, 5.6, 8.2, Math.PI / 2, 0.5); this.mark('hall', 'Палата мастеров', 26.4, -7.4, 5.4, 7.6, -Math.PI / 2, 0.5); this.mark('barracks', 'Дозорный дом', 14.6, 139.4, 5, 6.4, -Math.PI / 2, 0.5);
    this.mark('smithy', 'Кузня Брокка', -26.6, -4.6, 9.4, 6.4, Math.PI / 2, 0.4); this.mark('stable', 'Конный двор', -15.8, 137, 7.2, 4.4, Math.PI / 2, 0.4); this.mark('library', 'Дом рун', -23.6, -104, 4.8, 5.6, Math.PI / 2, 0.5); this.mark('royal', 'Королевские покои', 25, -116, 6.2, 5.6, -Math.PI / 2, 0.5);
    for (const q of [this.square, this.forge, this.court]) this.hold(q.x, q.z, q.hx + 0.6, q.hz + 0.6);
    this.hold(-30, -140.5, 17, 6.4); this.hold(62, -139, 13, 6); this.hold(-49.5, -35, 5.6, 7);
    for (const [x, z, R] of VALD.mounds) this.hold(x, z, R + 1.2, R + 1.2); this.hold(-73, -80, 7.2, 3.8); for (const [x, z, R] of [[-108, 24, 3.4], [-101.5, 33, 3.1], [-111, 34.5, 2.9], [-104, 27.5, 3]]) this.hold(x, z, R, R); this.hold(-88, 72, 9.5, 6);
    // ручей, водопады, подъёмы и кромки террас — не для домов
    for (let i = 1; i < VALD.stream.length; i++) { const [a, b] = VALD.stream[i - 1], [c, d] = VALD.stream[i], l = Math.hypot(c - a, d - b); this.hold((a + c) / 2, (b + d) / 2, 4, l / 2 + 0.5, Math.atan2(c - a, d - b)); } const p = VALD.pool; this.hold(p[0], p[1], p[2] + 3, p[2] + 3);
    for (const L of [VALD.L1, VALD.L2]) for (let i = 2; i < L.length - 1; i++) { const [a, b] = L[i - 1], [c, d] = L[i], l = Math.hypot(c - a, d - b); this.hold((a + c) / 2, (b + d) / 2, 3, l / 2 + 0.4, Math.atan2(c - a, d - b)); }
    this.free = this.taken.slice(-VALD.stream.length); // у ручья фонари стоять могут
  }
  housesPlan(r) {
    const row = (s, e, zone, o = {}) => this.row(s.p, e, s.hw, zone, s.name, { rng: r, drop: 1.5, ...o }), both = (s, zone, o) => { row(s, 1, zone, o); row(s, -1, zone, o); };
    // дома вокруг торга и Горновой площади
    const ring = (q, zone, name) => { for (const [ax, az, dx, dz] of [[-q.hx, q.hz, 1, 0], [q.hx, q.hz, 0, -1], [q.hx, -q.hz, -1, 0], [-q.hx, -q.hz, 0, 1]]) { const L = dx ? q.hx * 2 : q.hz * 2; let s = -2; while (s < L - 4) { const [w, d] = D.size(r, zone), c = s + w / 2, nx = -dz, nz = dx, set = 1.1 + r.range(0, 0.7), x = q.x + ax + dx * c - (-nx) * (set + d / 2), z = q.z + az + dz * c + nz * (set + d / 2); if (this.put(x, z, w, d, Math.atan2(-nx, -nz), zone, name, { drop: 1.2 })) s += w + r.range(0.6, 1.4); else s += 1.2; } } };
    ring(this.square, 'core', 'Торг'); ring(this.forge, 'core', 'Горновая площадь');
    both(this.main, 'mid'); both(this.mid, 'core'); both(this.lowE, 'mid'); both(this.lowW, 'mid'); both(this.midE, 'mid'); both(this.midW, 'mid'); row(this.cart, 1, 'mid'); row(this.cart, -1, 'mid'); row(this.ore, 1, 'edge'); row(this.ore, -1, 'edge'); both(this.rail, 'mid'); both(this.path, 'mid');
    for (const s of this.streets) if (![this.main, this.mid, this.lowE, this.lowW, this.midE, this.midW, this.cart, this.ore, this.rail, this.path, this.stair1, this.stair2, ...this.wild].includes(s)) both(s, 'edge');
  }
  specials() {
    const sp = (id, o) => this.special(id, o), king = { rich: 0.9 };
    sp('tavern', { trade: 'innkeeper', fh: [3.3, 2.7], low: 'stone', high: 'log', roof: 'grass', cross: 2, gableFront: true, doorX: 1.1, stairSide: -1, accent: '#8d3b2c', big: true, keeper: { name: 'Торольв', family: 'Медный Котёл', role: 'корчмарь', age: 52 } });
    sp('hall', { trade: 'mayor', fh: [3.4, 2.8], low: 'stone', high: 'log', roof: 'slate', roofCol: '#58626e', cross: 2, gableFront: true, doorX: 0, stairSide: 1, accent: '#35597a', big: true, keeper: { name: 'Гейрмунд', family: 'Твёрдая Рука', role: 'старшина мастеров', age: 59 } });
    sp('barracks', { trade: 'sergeant', fh: [3.0, 2.5], low: 'stone', high: 'plank', roof: 'shingle', roofCol: '#6a5a4a', cross: 1, gableFront: true, doorX: -0.9, stairSide: 1, accent: '#8d3b2c', big: true, keeper: { name: 'Ульфар', family: 'Одно Ухо', role: 'старшина дозора', age: 45 } });
    sp('royal', { trade: 'king', fh: [3.1, 2.8], ...king, low: 'stone', high: 'log', roof: 'slate', roofCol: '#4f5b68', cross: 2, gableFront: true, doorX: 0.6, stairSide: -1, accent: '#b0832f' });
    sp('library', { trade: 'scribe', fh: [3.2, 2.7], low: 'stone', high: 'log', roof: 'shingle', cross: 2, gableFront: true, doorX: -0.5, stairSide: 1, accent: '#35597a', books: true });
  }
  plazaLamps() { for (const [q, x, z] of [[this.square, 13, 9], [this.court, 5.8, 8.2], [this.forge, 11.8, 11]]) for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) this.lamp(q.x + a * x, q.z + b * z, 0, { square: true }); }
  /** Герой на террасной или городской стене. */
  onWall(x, y, z) { return y > this.gy(x, z) + 3.4 && z > 138 && z < 172; }
  /** Обходы стражи. */
  patrols(st, nav) { const yd = nav.yard || []; return [[st(this.main, 0.1), st(this.lowE, 0.3), st(this.guardE, 0.5), st(this.guardE, 0.9)], [st(this.main, 0.5), st(this.lowW, 0.2), st(this.guardW, 0.3), st(this.guardW, 0.05)], [st(this.mid, 0.2), st(this.midE, 0.2), st(this.midE, 0.8), st(this.cart, 0.7), st(this.cart, 0.1)], [yd[2], st(this.ore, 0.95), st(this.ore, 0.3), st(this.midW, 0.3)], [st(this.rail, 0.1), st(this.rail, 0.8), yd[yd.length - 3], st(this.path, 0.4)]]; }
}

