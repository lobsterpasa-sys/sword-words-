import { Rect, Path, lerp, TAU } from '../../../core/math.js';
import { RealmPlan } from '../../city/base.js';
import { STYLE } from './style.js';
import { under, over } from './chart.js';
import { RAD, pol, inn, out, arcs, ringC, LAKE, WALL, BZ, TOWER, GONG, DUCT } from './const.js';

// План Шафрабада. Круглая стена, в середине озеро. По сторонам света — ворота с крытым базаром, храм,
// Дом Мудрости и дворец; между ними четыре квартала с кольцевыми улицами и кривыми переулками.

const D = {
  id: 'шафрабад', name: 'Шафрабад', fem: 0.3, ...STYLE,
  male: ['Фарид', 'Рашид', 'Джамаль', 'Назим', 'Омир', 'Захир', 'Кадир', 'Тамим', 'Салах', 'Юнис', 'Мирза', 'Хаким', 'Башир', 'Идрис', 'Наср', 'Азиз', 'Самир', 'Халид', 'Рустам', 'Бахрам', 'Дарьюш', 'Фархад', 'Искандер', 'Сохраб', 'Навид', 'Касим', 'Мансур', 'Латиф', 'Арслан', 'Гафур'],
  femaleN: ['Зейнаб', 'Самира', 'Надия', 'Фарида', 'Амина', 'Джамиля', 'Ширин', 'Гульнар', 'Зара', 'Марьям', 'Саида', 'Дилара', 'Нур', 'Рания', 'Паризад', 'Фируза', 'Азиза', 'Халима', 'Роксана', 'Зухра', 'Мелике', 'Сурия', 'Тахмина', 'Инас', 'Лола', 'Хадия'],
  family: ['Зафари', 'Наджари', 'Аттари', 'Саффари', 'Наккаши', 'Кахведжи', 'Дабири', 'Меймари', 'Баглани', 'Рахми', 'Сабери', 'Тахири', 'Шамси', 'Бадави', 'Хазари', 'Гуляби', 'Ферузи', 'Лаали', 'Самани', 'Дарваши', 'Мусафири', 'Сарафи', 'Джафари', 'Садеги', 'Эмини', 'Ахтари', 'Нури', 'Кумри', 'Барзани', 'Шекери', 'Ванили', 'Зардуши', 'Тамри', 'Саманди'],
  lanes: ['Переулок Сладких Фиников', 'Тенистый проход', 'Переулок Трёх Кувшинов', 'Кошачий угол', 'Переулок Синей Двери', 'Кунжутный переулок', 'Переулок Сказочника', 'Проход Верблюжьей Шеи', 'Мятный переулок', 'Переулок Косой Тени', 'Переулок Семи Порогов', 'Тупик Попугая', 'Переулок Медной Луны', 'Переулок Спящего Осла', 'Розовая вода', 'Переулок Ткацких Песен', 'Проход Шёпота', 'Переулок Двух Соседок', 'Инжирный переулок', 'Переулок Лампадника', 'Глиняный переулок', 'Переулок Долгой Лавки'],
  size(r, z) { return z === 'core' ? [r.range(7.2, 9), r.range(8.2, 9.2)] : z === 'edge' ? [r.range(5.8, 7.6), r.range(6.6, 8)] : [r.range(6.4, 8.4), r.range(7.4, 8.6)]; },
  trades: { spicer: 4, rugmaker: 7, astronomer: 3, perfumer: 3, cameleer: 7, dyer: 6, coppersmith: 6, glassblower: 3, merchant: 5, jeweler: 2.4, potter: 5, weaver: 5, baker: 3, tailor: 2.4, butcher: 1.4, herbalist: 1.4, healer: 2, guard: 4, laborer: 4, washer: 2.4, widow: 2, teacher: 1.6, chandler: 1.4, gardener: 4, mason: 2.4, cobbler: 2, scribe: 1.6, carver: 2, basketer: 2, banker: 1.2 },
};
export const NAMES = D;
const PI = Math.PI;

export class ShafranPlan extends RealmPlan {
  constructor(geo) {
    super(geo, D); const r = this.rng;
    this.poly = arcs(WALL.R, 0, 352.5, 7.5); this.wall = [{ x: 7.4, z: -WALL.R, gate: true }, ...Array.from({ length: WALL.n - 1 }, (_, i) => { const [x, z] = pol(WALL.R, (i + 1) * 360 / WALL.n); return { x, z }; }), { x: -7.4, z: -WALL.R, gate: true }]; /* стена на карте */ this.square = new Rect(0, -38.4, 15.5, 7.8, 0); this.caravan = new Rect(0, -125, 14, 10.5, 0); this.mirror = new Rect(-73.4, 0, 9.6, 13.2, 0); this.lamps0 = new Rect(49.5, 0, 11.5, 12.6, 0); this.stars = new Rect(0, 49.2, 12.6, 11.4, 0);
    this.plazas = [{ rect: this.square, name: 'Площадь Тысячи Ламп', step: 3 }, { rect: this.caravan, name: 'Караванная площадь', step: 3 }, { rect: this.mirror, name: 'Двор Зеркальной Воды', step: 3 }, { rect: this.lamps0, name: 'Двор Лампад', step: 3 }, { rect: this.stars, name: 'Сад Звёзд', step: 3, stroll: true }];
    this.garden = new Rect(-76, 23, 8, 6.5, 0); this.paradise = new Rect(-46.5, 21.5, 8.6, 10, 0); this.perch = { x: 0, z: -38, n: 20 }; this.spar = { x: -30, z: -103.6, R: 8 }; this.ring0 = { x: 9.4, z: -39, r: 3.4, n: 8 };
    this.streetsPlan(); this.marksPlan(); this.sample(); this.housesPlan(r.fork('дома')); this.specials();
    for (const h of this.houses) if (!h.special) D.style(h, r.fork('дом' + h.i), this);
    this.smithFamily(); this.makePeople(r.fork('люди')); this.makeYards(r.fork('дворы'), [['fig', 3], ['well', 2], ['work', 2.4], ['herbs', 1.6], ['rugs', 2.4], ['goats', 1.2]], [7, 5.5, 4.2]);
    this.makeLamps(r.fork('фонари'), this.streets.filter((s) => !s.dark && s.kind !== 'dirt'), { step: 17 }); this.extraLamps(); this.plantTrees(r.fork('деревья')); this.aside();
  }
  /** Улицы и переулки огибают углы больших домов, башни и фонтан. */
  aside() {
    const M = this.marks, R = ['hall', 'tavern', 'barracks', 'smithy', 'bath', 'dyers', 'stable'].map((id) => M[id].rect), C = [[0, 49.2, 3.1], [-112.6, 31.9, 2.2], [-112.6, -31.9, 2.2], [46.3, -103.9, 1.8], [TOWER.x, TOWER.z, TOWER.R], [GONG.x, GONG.z, GONG.R]];
    for (const s of [...this.ways, ...this.ways]) {
      let k = 0; const o = Math.min(s.hw, 1.3) + 0.35, P = []; for (let t = 0, n = Math.max(1, Math.ceil(s.p.len / 1.4)); t <= n; t++) { const q = s.p.at(s.p.len * t / n); P.push([q.x, q.z]); }
      const p = P.map(([x, z]) => {
        for (const r of R) { const u = r.lx(x, z), v = r.lz(x, z), a = r.hx + o - Math.abs(u), b = r.hz + o - Math.abs(v); if (a <= 0 || b <= 0 || Math.min(a, b) > 3.2) continue; k++; const U = a < b ? Math.sign(u) * (r.hx + o) : u, V = a < b ? v : Math.sign(v) * (r.hz + o); x = r.wx(U, V); z = r.wz(U, V); }
        for (const [cx, cz, cr] of C) { const d = Math.hypot(x - cx, z - cz) || 0.01, e = cr + o; if (d < e) { k++; const l = d < 0.3 ? [1, 0] : [(x - cx) / d, (z - cz) / d]; if (cx === 0) l[0] = Math.abs(l[0]) < 0.3 ? 0.3 : l[0]; const m = Math.hypot(l[0], l[1]); x = cx + l[0] / m * e; z = cz + l[1] / m * e; } }
        return [x, z];
      }); if (k) s.p = new Path(p.filter((q, i) => !i || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 0.25));
    } this.sample();
  }
  drawUnder(m, c, s) { under(m, c, s); }
  drawOver(m, c, s, house) { over(m, c, s, house); }
  polar(x, z) { const a = Math.atan2(x, -z) / RAD; return [Math.hypot(x, z), a < 0 ? a + 360 : a]; }
  /** Доля пути до кромки озера: 1 — берег. */
  shore(x, z, pad = 0) { return Math.hypot((x - LAKE[0]) / (LAKE[2] + pad), (z - LAKE[1]) / (LAKE[3] + pad)); }

  // ---------- улицы ----------
  streetsPlan() {
    const fl = { straight: true }, dk = { straight: true, dark: true }, s = (...a) => this.street(...a), E = (rx, rz, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n) * RAD; return [LAKE[0] + Math.sin(a) * rx, LAKE[1] - Math.cos(a) * rz]; });
    this.way = s('Караванный путь', [[0, -141], [0, -104]], 3.2, 'flag', dk); this.bazaar = s('Золотой ряд', [[0, -104], [0, -48]], 2.4, 'flag', dk); s('Золотой ряд', [[0, -48], [0, -26]], 2.6, 'flag', dk); s('Медная арка', [[-8.4, BZ.cz], [0, BZ.cz], [8.4, BZ.cz]], 1.6, 'flag', dk);
    this.lotus = s('Набережная Лотосов', E(32.4, 24.2, 0, 360, 72), 2.4, 'flag', { ...fl, loop: true });
    // дорожки к дворцу, храму и Дому Мудрости
    this.stair = s('Дворцовая лестница', [[-30.4, 0], [-40, 0], [-59.5, 0], [-64, 0]], 3.4, 'flag', dk); s('Двор Лампад', [[34.4, 0], [64, 0]], 2.6, 'flag', dk); s('Сад Звёзд', [[2, 24.2], [0, 32], [0, 63]], 2.6, 'flag', dk);
    // кольца кварталов: A — ближнее, B — среднее, C — дальнее
    this.A = [s('Шафрановая улица', [[15, -47.5], ...arcs(60, 24, 70)], 1.7, 'cobble', fl), s('Гранатовая улица', arcs(60, 108, 161), 1.7, 'cobble', fl), s('Фиалковая улица', arcs(60, 199, 229), 1.7, 'cobble', fl), s('Перечная улица', [...arcs(60, 311, 336), [-15, -47.5]], 1.7, 'cobble', fl)];
    this.B = [s('Улица Медников', [[8.4, BZ.cz], ...arcs(82, 11, 76)], 1.8, 'cobble', fl), s('Улица Горшечников', arcs(82, 104, 167), 1.8, 'cobble', fl), s('Улица Звездочётов', arcs(82, 193, 240), 1.8, 'cobble', fl), s('Улица Ковров', [...arcs(82, 300, 349), [-8.4, BZ.cz]], 1.8, 'cobble', fl)];
    this.C = [s('Кольцо Пяти Ветров', [[0, -109], [16, -100.6], [31, -100.8], [47, -101.4], ...arcs(114, 30, 180)], 2.0, 'cobble', fl), s('Кольцо Пяти Ветров', [...arcs(ringC, 180, 340), [-16, -108.6], [0, -109]], 2.0, 'cobble', fl)];
    this.foot = s('Под Стеной', arcs(138, 25, 341, 4), 1.4, 'dirt', { ...fl, foot: true });
    // проходы вдоль храма, Дома Мудрости и дворца
    for (const e of [-1, 1]) { s('Храмовый проход', [[40, e * 16.4], [61, e * 18.2], [113, e * 18.2]], 1.5, 'cobble', fl); s('Проход Переписчиков', [[e * 16, 40], [e * 18.4, 60], [e * 18.4, 112.5]], 1.5, 'cobble', fl); s('Садовый проход', [[-37, e * 37.6], [-60, e * 38.8], [-108.5, e * 38.8]], 1.5, 'cobble', fl); }
    s('Лотосовый спуск', [[20.6, 40.6], [17, 32], [14.6, 23.8]], 1.3, 'cobble'); s('Лотосовый спуск', [[-20.6, 42], [-15, 33], [-11.5, 22.6]], 1.3, 'cobble');
    // кривые переулки между кольцами
    const lane = (r0, a0, r1, a1, hw = 1.2, k = 1.7) => { const P = []; for (let i = 0; i <= 3; i++) { const t = i / 3; P.push(pol(lerp(r0, r1, t), lerp(a0, a1, t) + (i === 1 ? k : i === 2 ? -k : 0))); } return s('', P, hw, 'dirt', { lane: true }); };
    this.lanes = [[29.5, 52, 60, 48, 1.4, 2], [60, 40, 82, 43], [60, 62, 82, 60], [82, 30, 114, 34], [82, 50, 114, 53], [82, 68, 114, 66], [114, 44, 138, 42], [114, 76, 138, 78], [33, 128, 60, 130, 1.4, 2], [60, 118, 82, 115], [60, 140, 82, 144], [82, 110, 114, 108], [82, 142, 114, 139], [82, 155, 114, 153, 1.2, 1.5], [114, 98, 138, 97], [114, 124, 138, 127], [114, 162, 138, 160], [29, 226, 60, 222, 1.4, 2], [60, 210, 82, 212], [82, 203, 114, 205], [82, 222, 114, 220], [82, 236, 114, 238], [114, 212, 138, 214], [114, 233, 138, 231], [30, 312, 60, 316, 1.4, -2], [60, 326, 82, 323], [82, 306, 114, 304], [82, 318, 114, 320], [82, 334, 114, 332], [114, 312, 138, 310], [114, 327, 138, 325]].map((q) => lane(...q));
    s('Казарменный проход', [[-14, -128], [-19, -129.6], [-45, -127.6], pol(138, 341)], 1.3, 'dirt'); s('Верблюжий проход', [[47, -101.4], [51, -112], pol(138, 25)], 1.4, 'dirt');
  }

  // ---------- главные здания ----------
  marksPlan() {
    const E = PI / 2, W = -PI / 2, M = (id, name, r, a, hx, hz, ry, pad = 0.4) => this.mark(id, name, ...pol(r, a), hx, hz, ry, pad);
    this.mark('throne', 'Дворец Лазурного Купола', -98.4, 0, 12.4, 12, E, 0.2); this.mark('royal', 'Покои шаха', -75.5, -22.8, 8.6, 6, 0, 0.2); this.mark('library', 'Дом Мудрости', 0, 80, 15, 15.6, PI, 0.4); this.mark('cathedral', 'Храм Тысячи Лампад', 82, 0, 14.4, 17.4, W, 0.4);
    this.mark('hall', 'Дом Весов', -28.6, -38.4, 6.6, 6, E, 0.3); this.mark('tavern', 'Чайхана «Синий Кувшин»', 29, -37, 7.2, 5.4, 0, 0.3); this.mark('barracks', 'Дом Стражи', -27.4, -119, 7, 6.4, E, 0.3); this.mark('stable', 'Караван-сарай', 31.6, -116.6, 12, 14, W, 0.3); this.mark('market', 'Золотой ряд', 0, (BZ.z0 + BZ.z1) / 2, BZ.X + 0.2, (BZ.z1 - BZ.z0) / 2, 0, 0.3);
    M('smithy', 'Кузня Узорной Стали', 70.6, 51, 6.2, 5.6, out(51)); M('bath', 'Баня Синих Звёзд', 71, 221, 7, 7, inn(221)); M('dyers', 'Красильный двор', 98.4, 125, 10.4, 9, inn(125), 0.6);
    const H = (...a) => this.hold(...a); H(0, -146, 12, 8); H(0, -124, 15.4, 13.5); H(0, -108, 10.5, 5); H(0, -38, 16.4, 9.4); H(29, -23, 9.6, 8.6); H(-86, 0, 30.6, 35.8); H(-50, 0, 11, 7.4); H(this.paradise.x, this.paradise.z, 9.6, 11); H(49, 0, 15, 15); H(GONG.x, GONG.z, 4, 4); H(0, 48, 15, 14.6); H(TOWER.x, TOWER.z, 10.4, 10.4); this.dial = new Rect(-31, 80, 7.4, 7.6, 0); H(-31, 80, 8, 8.2); H(this.spar.x, this.spar.z, 7.6, 6.4);
    { const [a, b] = DUCT, dx = b[0] - a[0], dz = b[1] - a[1]; H((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(dx, dz) / 2 + 2, 1.9, Math.atan2(-dz, dx)); H(-20.6, -13.2, 5, 5); }
    // загон верблюжьего торга, финиковые сады у стены
    { const [x, z] = pol(126, 334); this.pen = new Rect(x, z, 9, 6, inn(334)); H(x, z, 9.6, 6.8, inn(334)); } this.groves = [[126, 113, 11.5, 7.4], [126.4, 146, 11, 7.2], [126, 192, 11.5, 7.2], [127, 247, 9.5, 6.6], [126.5, 60, 9.5, 7]].map(([q, a, hx, hz]) => { const [x, z] = pol(q, a); H(x, z, hx, hz, inn(a)); return new Rect(x, z, hx, hz, inn(a)); });
  }
  housesPlan(r) {
    const zone = (x, z) => { const [d, a] = this.polar(x, z); return d < 56 ? 'core' : d < 72 ? (a < 90 || a > 290 ? 'core' : 'mid') : d < 96 ? 'mid' : 'edge'; }, row = (s, side, o = {}) => this.row(s.p, side, s.hw, zone, s.name, { rng: r, drop: 1.0, gap: [0.12, 0.6], near: [0.07, 0.3], air: 0.13, airGap: [1.6, 3.4], wall: 7, pad: 0.05, inc: 0.3, ...o });
    row(this.lotus, -1, { size: (g) => [g.range(7.4, 9), g.range(8.2, 9)], air: 0.4, airGap: [2, 5] });
    for (const s of this.A) { row(s, -1); row(s, 1, { size: (g) => [g.range(6.6, 8.2), g.range(7, 7.9)] }); } for (const s of this.B) { row(s, 1, { size: (g) => [g.range(6.4, 8.2), g.range(7, 7.8)] }); row(s, -1); } for (const s of this.C) { row(s, 1, { air: 0.3, airGap: [2, 6] }); row(s, -1, { air: 0.34, airGap: [2, 7], wall: 9 }); }
    for (const s of this.streets) if (s.name === 'Храмовый проход' || s.name === 'Проход Переписчиков' || s.name === 'Садовый проход') for (const e of [1, -1]) row(s, e, { air: 0.4, airGap: [2, 6] });
    for (const s of this.lanes) for (const e of [1, -1]) row(s, e, { size: (g) => [g.range(5.6, 7), g.range(6, 7.2)], gap: [0.05, 0.3], air: 0.3 });
    // второй проход: узкие домики в оставшихся просветах, чтобы кварталы стояли плотно
    const slim = { size: (g) => [g.range(5.2, 6.1), g.range(5.8, 6.6)], gap: [0.05, 0.5], near: [0.07, 0.2], air: 0.06, airGap: [1.6, 3] }; for (const L of [this.A, this.B, this.lanes, this.C]) for (const s of L) for (const e of [1, -1]) row(s, e, slim); for (const s of this.streets) if (/Храмовый|Переписчиков|Садовый/.test(s.name)) for (const e of [1, -1]) row(s, e, slim);
  }
  specials() {
    const sp = (id, o) => this.special(id, { shutters: false, boxes: false, vine: false, balcony: false, lattice: true, dye: false, ...o }), W = { low: 'adobe', high: 'adobe', plaster: '#dcc090', stone: '#cfb184', reveal: ['mosaic', '#2b8f96'], roofKind: 'flat', parapet: 0.9, steps: true, horns: true, arches: () => 'point' };
    sp('hall', { ...W, trade: 'mayor', fh: [3.7, 3.0], plaster: '#e2c998', stairSide: 1, doorX: 0, accent: '#1f6f74', big: true, keeper: { name: 'Нуриман', family: 'Сарафи', role: 'хранитель Весов', age: 57 } });
    sp('tavern', { ...W, trade: 'innkeeper', fh: [3.3, 2.8], plaster: '#d8a878', stairSide: -1, doorX: 0.8, accent: '#24478a', big: true, keeper: { name: 'Гюзель', family: 'Кахведжи', role: 'хозяйка чайханы', age: 46, female: true } });
    sp('barracks', { ...W, trade: 'sergeant', fh: [3.2, 2.7], plaster: '#cfa873', stairSide: 1, doorX: -0.7, accent: '#7a3a24', big: true, keeper: { name: 'Харун', family: 'Барзани', role: 'начальник стражи', age: 44 } });
    sp('royal', { ...W, trade: 'king', rich: 0.95, fh: [3.9, 3.2], y: this.gy(-75.5, -17) + 0.16, plaster: '#eadcb8', winW: 1.05, winH: [2.1, 1.9], stairSide: 1, doorX: -0.4, accent: '#24478a', big: true, palace: true });
  }
  /** Семья мастера узорной стали живёт рядом с кузней. */
  smithFamily() { const m = this.marks.smithy.rect, h = this.houses.filter((q) => !q.special && q.floors > 1).sort((a, b) => Math.hypot(a.rect.x - m.x, a.rect.z - m.z) - Math.hypot(b.rect.x - m.x, b.rect.z - m.z))[0]; if (!h) return; const F = 'Булати'; h.trade = 'smith'; h.rich = 0.6; h.title = 'Дом кузнеца'; h.owner = 'Сохраб ' + F; h.people = [{ name: 'Сохраб', family: F, female: false, age: 48, role: 'мастер узорной стали' }, { name: 'Фатьма', family: F, female: true, age: 42, role: 'жена кузнеца' }, { name: 'Зия', family: F, female: true, age: 19, role: 'подмастерье' }, { name: 'Керим', family: F, female: false, age: 9, role: 'сын кузнеца', child: true }]; this.smithHouse = h; }

  // ---------- фонари и зелень ----------
  extraLamps() {
    const L = (x, z) => this.lamp(x, z, 0, { square: true }); for (const e of [-1, 1]) { L(e * 13.4, -33.2); L(e * 13.4, -44.4); L(e * 11.6, -132); L(e * 11.6, -116.6); L(-38.4, e * 7.6); L(39.4, e * 7.6); L(59, e * 11); L(e * 8.6, 38.4); L(e * 11.4, 59.4); L(-64, e * 10.6); L(-83.6, e * 10.6); }
  }
  plantTrees(r) {
    const P = (name, x, z, s = 1, v = 0) => this.trees.push({ x, z, name, s, yaw: (x * 7 + z * 3) % 6, v }), free = (x, z, q = 1.1, road = 0.35) => { const c = new Rect(x, z, q, q, 0); return this.clearOfStreets(c, road) && !this.taken.some((e) => c.hits(e, 0.3)); }, apart = (x, z, d) => !this.trees.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < d * d);
    // пальмы вокруг озера: между водой и набережной и снаружи её
    for (let i = 0; i < 64; i++) { const a = (i + r.range(-0.3, 0.3)) / 64 * TAU, k = i % 2 ? 2.6 : r.range(1.9, 3.4), x = LAKE[0] + Math.sin(a) * (LAKE[2] + k), z = LAKE[1] - Math.cos(a) * (LAKE[3] + k); if (Math.abs(x) < 4.4 && z < 0) continue; if (x < -20 && Math.abs(z) < 4) continue; if (x > 24 && Math.abs(z) < 3.4) continue; if (Math.abs(x) < 4 && z > 0) continue; if (Math.hypot(x + 20.6, z + 13.2) < 6.4 || r.chance(0.3)) continue; P('palm', x, z, r.range(0.86, 1.3)); }
    for (let i = 0; i < 300; i++) { const a = r.next() * TAU, x = LAKE[0] + Math.sin(a) * r.range(36, 46), z = LAKE[1] - Math.cos(a) * r.range(27.6, 36); if (free(x, z) && apart(x, z, 4.6)) P(r.chance(0.8) ? 'palm' : 'oleander', x, z, r.range(0.85, 1.25), r.int(0, 1)); }
    // дворы и пустыри кварталов
    for (let i = 0; i < 1500; i++) { const [x, z] = pol(r.range(48, 140), r.next() * 360); if (this.wallDist(x, z) > 4.6 && free(x, z) && apart(x, z, 5)) P(r.weighted([['palm', 6], ['olive', 1.4], ['oleander', 1.2], ['lemon', 0.8], ['umbra', 0.5]]), x, z, r.range(0.75, 1.15), r.int(0, 1)); }
    for (const R of this.groves) { const n = Math.floor(R.hx * 2 / 4.4), m = Math.floor(R.hz * 2 / 4.6); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = lerp(-R.hx, R.hx, (i + 0.5) / n) + r.range(-0.4, 0.4), v = lerp(-R.hz, R.hz, (j + 0.5) / m) + r.range(-0.4, 0.4); P('palm', R.wx(u, v), R.wz(u, v), r.range(0.8, 1.15)); } }
    // посаженные рядами: перед храмом, у лестницы дворца, в Саду Звёзд
    for (const e of [-1, 1]) { for (const x of [41.5, 47.5, 53.5]) P('palm', x, e * 9.4, 1.0 + (x % 2) * 0.05); for (const x of [-36.6, -44, -51.4]) P('palm', x, e * 8.2, 1.08); for (const z of [42, 49, 56]) P('cypress', e * 9.4, z, 0.8); }
  }
  onWall() { return false; }
  /** Обходы стражи. */
  patrols(st) { const [A0, A1, A2, A3] = this.A, [B0, B1, B2, B3] = this.B, L = this.lotus; return [[st(L, 0.02), st(L, 0.25), st(L, 0.5), st(L, 0.75), st(L, 0.98)], [st(this.way, 0.3), st(B0, 0.05), st(B0, 0.95), st(A0, 0.95), st(A0, 0.05)], [st(A1, 0.05), st(A1, 0.95), st(B1, 0.95), st(B1, 0.05)], [st(A2, 0.95), st(B2, 0.9), st(B2, 0.05), st(A2, 0.05)], [st(A3, 0.05), st(B3, 0.05), st(B3, 0.95), st(A3, 0.95)], [st(this.C[0], 0.1), st(this.C[0], 0.5), st(this.C[0], 0.9)], [st(this.C[1], 0.1), st(this.C[1], 0.5), st(this.C[1], 0.9)]]; }
}
