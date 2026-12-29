import { Rect, clamp, lerp, TAU } from '../../../core/math.js';
import { RealmPlan } from '../../city/base.js';
import { LOR, gradeAt } from '../lands.js';
import { STYLE } from './style.js';
import { under, over } from './chart.js';
import { MOLE, QUAY, PIER, PIERS } from './const.js';

// План Порто-Мираля. Полукруглая гавань, от неё амфитеатром поднимаются четыре террасы.
// Внизу площадь Трёх Мачт и Дворец Приливов, наверху — смотровая площадка и базилика.
// d — метры от кромки причала, угол — от оси города: минус к северу, плюс к югу.

const D = {
  id: 'порто-мираль', name: 'Порто-Мираль', fem: 0.3, ...STYLE,
  male: ['Лоренцо', 'Марко', 'Паоло', 'Джованни', 'Пьетро', 'Антонио', 'Никколо', 'Джакомо', 'Маттео', 'Сальваторе', 'Раффаэле', 'Беппе', 'Луиджи', 'Бартоломео', 'Чезаре', 'Орландо', 'Томмазо', 'Андреа', 'Винченцо', 'Фабио', 'Эмилио', 'Риккардо', 'Сильвио', 'Энцо', 'Уго', 'Дарио', 'Карло', 'Витторио', 'Ренцо', 'Стефано'],
  femaleN: ['Бьянка', 'Лучия', 'Джулия', 'Катерина', 'Франческа', 'Изабелла', 'Розалия', 'Кьяра', 'Маддалена', 'Виола', 'Паола', 'Эмилия', 'Сильвия', 'Грациелла', 'Тереза', 'Анджелика', 'Мариэтта', 'Фьора', 'Орнелла', 'Беатриче', 'Козима', 'Ливия', 'Нерина', 'Паскуалина', 'Джемма', 'Аннунциата'],
  family: ['Мартелли', 'Каруццо', 'Беллини', 'Гаспари', 'Торрини', 'Ферранте', 'Локателли', 'Скарпетта', 'Брунелло', 'Фальконе', 'Санторо', 'Маринелло', 'Витале', 'Риччи', 'Донато', 'Барбьери', 'Контарино', 'Фонтана', 'Гримальдо', 'Лупо', 'Монтефьоре', 'Орсетти', 'Пальмиери', 'Росси', 'Сфорцино', 'Тальяно', 'Валлоне', 'Дзанетти', 'Паруцци', 'Корелло', 'Бонавита', 'Скалетта', 'Маккьято', 'Пескаторе'],
  lanes: ['Парусная', 'Соляная', 'Перцовый переулок', 'Переулок Вздохов', 'Голубиный спуск', 'Виа Стретта', 'Якорный проход', 'Лимонная', 'Переулок Трёх Котов', 'Масляный ряд', 'Бочарный проход', 'Виа Луна', 'Переулок Прачек', 'Угол Ветров'],
  size(r, z) { return z === 'core' ? [r.range(6.8, 8.6), r.range(8.6, 9.6)] : z === 'edge' ? [r.range(5.8, 7.2), r.range(7, 8.2)] : [r.range(6.2, 8), r.range(7.8, 9.2)]; },
  trades: { captain: 3, sailor: 9, fisher: 9, netmaker: 4, shipwright: 5, glassblower: 3, banker: 1.6, vintner: 3, merchant: 5, painter: 2, singer: 1.6, baker: 3, tailor: 2.4, jeweler: 1.6, potter: 2, spicer: 1.6, cooper: 2.4, carpenter: 2, weaver: 2, butcher: 1.4, herbalist: 1.4, guard: 4, laborer: 4, washer: 2.4, widow: 2, teacher: 1, chandler: 1.2, gardener: 2.4, mason: 2, cobbler: 1.6 },
};
export const NAMES = D;
const { at, arc } = LOR, PI = Math.PI, RAD = PI / 180;
/** Лицом к морю; лицом в гору; вдоль дуги к югу. */
const sea = (deg) => Math.atan2(-Math.cos(deg * RAD), -Math.sin(deg * RAD)), hill = (deg) => Math.atan2(Math.cos(deg * RAD), Math.sin(deg * RAD)), along = (deg) => -deg * RAD;

/** Обход башни на голове мола. */
const ringTip = (e) => { const [tx, tz] = MOLE.tip, [px, pz] = MOLE.s[MOLE.s.length - 2], a0 = Math.atan2(px - tx, pz - tz), out = []; for (let i = 0; i <= 7; i++) { const a = a0 - 0.02 - i * 0.55; out.push([tx + Math.sin(a) * 5.2, (tz + Math.cos(a) * 5.2) * e]); } return out; };

export class MiralPlan extends RealmPlan {
  constructor(geo) {
    super(geo, D); const r = this.rng, Y = LOR.Y; this.Y = Y;
    this.poly = [...arc(-3.2, 77, -77, 6), at(24, -80), at(66, -73), at(100, -64), at(140, -51), at(180, -42), at(189, -20), at(192, -8), at(193, 4), at(193, 12), at(190, 22), at(182, 40), at(140, 51), at(100, 63), at(66, 73), at(24, 80)];
    this.square = new Rect(3, 0, 23, 23, 0); this.rose = new Rect(94, 0, 10.4, 13.6, 0); this.view = new Rect(121.6, 0, 7.8, 21, 0); this.portico = new Rect(33.6, 0, 2.6, 19, 0);
    this.plazas = [{ rect: this.square, name: 'Площадь Трёх Мачт', step: 3 }, { rect: this.rose, name: 'Площадь Розы Ветров', step: 2.6, yard: true }, { rect: this.view, name: 'Бельведер', step: 2.6, stroll: true }];
    this.garden = new Rect(55.4, 14.8, 7, 9, 0); /* сад принцессы у дворца */ this.perch = { x: 2, z: 1, n: 22 }; this.spar = { x: 94, z: 6.6, R: 9 }; this.ring0 = { x: 2, z: 0, r: 5.2, n: 7 };
    this.streetsPlan(); this.marksPlan(); this.sample(); this.housesPlan(r.fork('дома')); this.specials();
    for (const h of this.houses) if (!h.special) D.style(h, r.fork('дом' + h.i), this);
    this.smithFamily(); this.makePeople(r.fork('люди')); this.makeYards(r.fork('дворы'), [['lemon', 4], ['vines', 2.4], ['work', 1.6], ['herbs', 2], ['wash', 1.8]], [7.5, 6, 4.5]);
    this.makeLamps(r.fork('фонари'), this.streets.filter((s) => !s.dark)); this.extraLamps(); this.plantTrees(r.fork('деревья'));
  }
  pol(x, z) { return LOR.polar(x, z); }
  drawUnder(m, c, s) { under(m, c, s); }
  drawOver(m, c, s, house) { over(m, c, s, house); }
  flat(x, z, d = 1.6) { const a = this.gy(x, z); for (const [u, v] of [[d, 0], [-d, 0], [0, d], [0, -d]]) if (Math.abs(this.gy(x + u, z + v) - a) > 0.5) return false; return true; }

  // ---------- улицы ----------
  streetsPlan() {
    const fl = { straight: true }, s = (...a) => this.street(...a), rad = (deg, a, b) => [at(a, deg), at(b, deg)], G = this.site.grades;
    this.quay = s('Набережная', arc(6, -73, 73, 4), 3.6, 'flag', fl); this.lowN = s('Канатная', arc(30, -67, -22.5, 3), 1.7, 'cobble', fl); this.lowS = s('Рыбацкая', arc(30, 22.5, 62, 3), 1.7, 'cobble', fl);
    // парадные лестницы по бокам дворца: от воды до верхней террасы; малые — к среднему ярусу
    this.stN = s('Лестница Дельфинов', rad(-13.5, 9, 159), 2.4, 'flag', fl); this.stS = s('Лестница Львов', rad(13.5, 9, 159), 2.4, 'flag', fl);
    this.s36N = s('Кошачья лестница', rad(-36, 8, 119), 2.2, 'flag', fl); this.s36S = s('Лестница Серенад', rad(36, 8, 119), 2.2, 'flag', fl); this.s57N = s('Канатный спуск', rad(-57, 8, 78), 2.0, 'flag', fl); this.s57S = s('Спуск Сетей', rad(57, 8, 78), 2.0, 'flag', fl);
    for (const [q, a, b, hw] of [[-22.5, 8, 30, 1.5], [22.5, 8, 30, 1.5], [-47.5, 8, 30, 1.4], [47.5, 8, 30, 1.4]]) s('', rad(q, a, b), hw, 'cobble', fl); s('Двор сетевязов', [at(30, 61.4), [-61.4, 112.6], [-64.4, 118.2], [-71, 118.9]], 1.3, 'dirt');
    // террасы
    this.t2N = s('Виа Ларга', arc(78, -59, -13.5, 3), 2.0, 'cobble', fl); this.t2S = s('Виа Ларга', arc(78, 13.5, 58, 3), 2.0, 'cobble', fl); this.t2M = s('Дворцовый обход', [at(78, -13.5), [54.6, -35.6], [61.6, -28.6], [65.6, -19], [66.8, -8], [66.8, 8], [65.6, 19], [61.6, 28.6], [54.6, 35.6], at(78, 13.5)], 1.9, 'flag');
    this.t3 = s('Улица Трёх Ветров', arc(119, -46, 43, 3), 2.2, 'cobble', fl); this.t4 = s('Звёздная', arc(159, -32, 33, 3), 2.3, 'flag', fl);
    // дорога от арки и три возчьих спуска по северному краю
    this.road = s('Большая дорога', [[160, 33], [150, 32], [140, 30.8], at(159, 6.4)], 3.0, 'cobble'); this.ramps = G.filter((g) => g.ramp !== undefined).map((g) => s('Возчий спуск', g.pts.map((p) => [p[0], p[1]]), 2.3, 'cobble', { ...fl, ramp: g.ramp })); s('Возчий спуск', [at(30, -68), at(18, -68.6), at(6, -68.6)], 2.0, 'cobble');
    // парадная двойная лестница от Розы Ветров на бельведер
    const y0 = this.Y[2] + 0.1, y1 = this.Y[3] + 0.12, X = this.PX = 107.4, z0 = 16.4, z1 = 2.6; this.parade = { x: X, z0, z1, y0, y1, hw: 1.7 };
    for (const e of [-1, 1]) { s('Парадная лестница', [[99.6, e * 13.4], [102, e * 18.2], [X, e * 18.4], [X, e * 2], [X, 0]], 1.5, 'flag', { ...fl, dark: true }); this.decks.push({ rect: new Rect(X, e * (z0 + z1) / 2, 1.9, (z0 - z1) / 2), y: (x, z) => lerp(y1, y0, clamp((Math.abs(z) - z1) / (z0 - z1), 0, 1)) }); }
    s('Парадная лестница', [[X, 0], [116, 0]], 1.8, 'flag', { ...fl, dark: true }); this.decks.push({ rect: new Rect(X + 3, 0, 4.9, z1), y: () => y1 });
    // молы и пирсы
    this.moles = [1, -1].map((e) => { const P = MOLE.s.map(([x, z]) => [x, z * e]), q = s(e > 0 ? 'Южный мол' : 'Северный мол', [at(6, 72.5 * e), ...P.slice(0, -1), ...(e > 0 ? ringTip(e) : [[-154.4, -34.2]])], 2.2, 'flag', { ...fl, dark: true, mole: e }); for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, f] = P[i], l = Math.hypot(c - a, f - b); this.decks.push({ rect: new Rect((a + c) / 2, (b + f) / 2, MOLE.hw, l / 2 + 0.8, Math.atan2(c - a, f - b)), y: () => MOLE.y }); } this.decks.push({ rect: new Rect(MOLE.tip[0], MOLE.tip[1] * e, MOLE.tip[2], MOLE.tip[2]), y: () => MOLE.y }); return q; });
    this.piers = PIERS.map(([deg, L, hw], i) => { const A = at(-2.4, deg), B = at(-L, deg), q = s(['Купеческий пирс', 'Рыбный пирс', 'Канатный пирс', 'Старый пирс'][i], [at(5, deg), A, at(-L + 1.6, deg)], hw - 0.4, 'flag', { ...fl, dark: true, pier: i }); this.decks.push({ rect: new Rect(...at(-0.75, deg), 3, 2.45, sea(deg)), y: () => QUAY }); this.decks.push({ rect: new Rect((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, hw, (L - 2.4) / 2, sea(deg)), y: () => PIER }); return q; });
  }

  // ---------- главные здания ----------
  marksPlan() {
    const W = -Math.PI / 2, near = (deg, off, d) => { const [x, z] = at(d, deg), a = deg * RAD, k = Math.sign(deg); return [x - Math.sin(a) * off * k, z + Math.cos(a) * off * k]; };
    this.mark('throne', 'Дворец Приливов', 48, 0, 8.5, 11.5, W, 0.2).y = 4.2; this.mark('royal', 'Королевские покои', 43.25, -14.6, 5.5, 6.75, W, 0.2); this.mark('library', 'Палата карт', 43.25, 14.6, 5.5, 6.75, W, 0.2);
    this.mark('cathedral', 'Базилика Звезды Моря', 156.5, 0, 9.5, 17, W, 1.2); { const [x, z] = near(-13.5, 9.6, 27); this.mark('hall', 'Лоджия купцов', x, z, 8, 6.2, 13.5 * RAD, 0.3); } { const [x, z] = near(13.5, 9.1, 26); this.mark('tavern', 'Таверна «Золотой Кальмар»', x, z, 7.2, 5.6, Math.PI - 13.5 * RAD, 0.3); }
    this.mark('barracks', 'Портовая управа', ...at(15.8, -27.6), 5.4, 5, sea(-27.6), 0.3); this.mark('smithy', 'Якорная кузня', ...at(16, -52), 5.6, 5.4, sea(-52), 0.3); this.mark('stable', 'Почтовый двор', 146.5, 46.4, 6.8, 4.4, Math.PI, 0.4);
    this.mark('market', 'Рыбный рынок', ...at(15.4, 29.4), 9, 4.6, sea(29.4), 0.4); this.mark('shipyard', 'Верфь', ...at(19.4, -62.7), 6.6, 9.6, sea(-62.7), 0.3); this.belfry = new Rect(17.4, -19.6, 3, 3, 0); this.hold(17.4, -19.6, 3.4, 3.4);
    this.hold(3, 0, 24, 24); this.hold(33, 0, 6.4, 21); this.hold(49, 0, 14.5, 24); this.hold(67, 0, 5, 21); this.hold(94, 0, 12, 22); this.hold(112, 0, 8, 22); this.hold(123, 0, 10, 23); this.hold(136, 0, 5, 22); this.hold(156, 0, 22, 13); this.hold(151, 27, 16, 7); this.hold(150, 41, 9, 8);
    for (const e of [-1, 1]) { this.hold(59, e * 31, 8, 9); this.hold(107.5, e * 16, 3, 5); }
    // двор сетевязов у южного мола, терраса таверны и купеческие весы по углам площади
    this.netYard = { x: -71, z: 118.5, r: 0 }; this.hold(-71, 118.5, 10, 7, 0); this.terrace = new Rect(-16.4, 33.8, 3.9, 5, Math.PI - 13.5 * RAD); this.scales = new Rect(-16.4, -34.3, 3.9, 5, 13.5 * RAD); for (const q of [this.terrace, this.scales]) this.hold(q.x, q.z, q.hx + 0.2, q.hz + 0.2, q.r);
    this.arch = new Rect(166, 33.7, 6.7, 2.6, 1.456); this.hold(166, 33.7, 7.6, 3.6, 1.456);
    // театр и подпорные стены
    const T = LOR.theatre, [tx, tz] = at(T.d - 0.5, T.deg); this.hold(tx, tz, T.r1 + 1.8, T.r1 + 1.4, along(T.deg)); this.theatre = { x: tx, z: tz };
    LOR.walls.forEach(([a0, a1], k) => { const m = LOR.M[k], n = Math.ceil((a1 - a0 + 6) * RAD * (92 + m) / 5); for (let i = 0; i <= n; i++) { const q = lerp(a0 - 3, a1 + 3, i / n); this.hold(...at(m - 1.7, q), 2.7, 3.3, along(q)); } });
    for (const s of [1, -1]) for (const [a, top] of LOR.stairs) for (let k = 0; k < top; k++) this.hold(...at(LOR.M[k], a * s), 4.7, 13, sea(a * s)); // боковые стены лестниц
    this.vineyards = [{ rect: new Rect(219, 12.5, 24, 12, -0.094), gate: 4, kind: 'vine' }, { rect: new Rect(214.4, 61, 21, 13, PI - 0.094), gate: -3, kind: 'vine' }, { rect: new Rect(206, 92.5, 24, 12, -0.094), gate: -6, kind: 'olive' }, { rect: new Rect(214, -24, 22, 14, PI - 0.05), gate: 5, kind: 'lemon' }].map((f) => ({ ...f }));
    this.free = []; // у стен фонари ставит отдельный код
  }

  housesPlan(r) {
    const row = (s, side, zone, o = {}) => this.row(s.p, side, s.hw, zone, s.name, { rng: r, drop: 1.3, near: [0.05, 0.5], air: 0.16, ...o }), zone = (x, z) => { const [d, a] = LOR.polar(x, z), g = Math.abs(a / RAD); return d < 14 ? (g < 40 ? 'core' : 'mid') : d < 50 ? (g < 26 ? 'mid' : 'edge') : g < 30 ? 'mid' : 'edge'; };
    // набережная и ряды за ней
    row(this.quay, -1, zone, { size: (g) => [g.range(6.4, 8.4), g.range(8.8, 9.7)], gap: [0.5, 0.8], wall: 1 }); for (const s of [this.lowN, this.lowS]) { row(s, 1, zone, { size: (g) => [g.range(5.9, 7.6), g.range(7, 7.7)], gap: [0.5, 0.7] }); row(s, -1, zone, { size: (g) => [g.range(6, 7.8), g.range(7.6, 8.8)] }); }
    // террасы
    for (const s of [this.t2N, this.t2S]) { row(s, 1, zone, { air: 0.42, airGap: [3, 8] }); row(s, -1, zone, { air: 0.42, airGap: [3, 8] }); } row(this.t3, 1, zone, { air: 0.5, airGap: [4, 12] }); row(this.t3, -1, zone, { air: 0.55, airGap: [4, 12] }); row(this.t4, 1, zone, { air: 0.55, airGap: [5, 13] }); row(this.t4, -1, zone, { air: 0.6, airGap: [6, 15] });
    // дома лицом на лестницы
    for (const s of [this.stN, this.stS, this.s36N, this.s36S, this.s57N, this.s57S]) for (const e of [1, -1]) row(s, e, zone, { size: (g) => [g.range(5.8, 7), g.range(7, 8)], air: 0.1 });
    for (const s of this.ramps) for (const e of [1, -1]) row(s, e, 'edge', { size: (g) => [g.range(5.8, 7), g.range(6.8, 7.8)], air: 0.4 });
  }
  specials() {
    const sp = (id, o) => this.special(id, { shutters: true, boxes: false, vine: false, balcony: false, ...o }), W = { stone: '#d3c5a6', reveal: ['marble', '#e6dfd0'], roof: 'tile', roofKind: 'hip' };
    sp('hall', { ...W, trade: 'mayor', fh: [4.2, 3.3], low: 'marble', high: 'plaster', plaster: '#e4cfa8', roofCol: '#b06240', pitch: 0.42, eave: 0.6, arches: () => true, stairSide: 1, doorX: 0, accent: '#2f6573', big: true, loggia: true, keeper: { name: 'Амброджо', family: 'Контарино', role: 'старшина купцов', age: 61 } });
    sp('tavern', { ...W, trade: 'innkeeper', fh: [3.4, 2.8, 2.6], low: 'stone', high: 'plaster', plaster: '#d98d62', roofCol: '#a95a39', pitch: 0.44, arches: (k) => k === 0, stairSide: -1, doorX: 1.2, accent: '#3e6e60', big: true, balcony: true, boxes: true, keeper: { name: 'Дзита', family: 'Скарпетта', role: 'трактирщица', age: 49, female: true } });
    sp('barracks', { ...W, trade: 'sergeant', fh: [3.3, 2.7], low: 'stone', high: 'plaster', plaster: '#dcc6a0', roofCol: '#a35a3c', pitch: 0.42, arches: (k) => k === 0, stairSide: 1, doorX: -0.7, accent: '#2f5573', big: true, keeper: { name: 'Орландо', family: 'Фальконе', role: 'капитан порта', age: 46 } });
    const P = { ...W, y: 4.2, low: 'marble', high: 'marble', plaster: '#e2d3bf', reveal: ['marble', '#d5a99a'], roofCol: '#a65f45', pitch: 0.36, eave: 0.4, arches: () => true, backDoor: true, big: true, palace: true };
    sp('royal', { ...P, trade: 'king', rich: 0.95, fh: [5.5, 4.1], winW: 1.1, winH: [2.5, 2.1], stairSide: 1, doorX: -0.4, accent: '#7a3040' }); sp('library', { ...P, trade: 'scribe', fh: [5.5, 4.1], winW: 1.1, winH: [2.5, 2.1], stairSide: -1, doorX: 0.4, accent: '#2f5573', books: true });
  }
  /** Семья якорного кузнеца живёт рядом с кузней. */
  smithFamily() { const m = this.marks.smithy.rect, h = this.houses.filter((q) => !q.special && q.floors > 1).sort((a, b) => Math.hypot(a.rect.x - m.x, a.rect.z - m.z) - Math.hypot(b.rect.x - m.x, b.rect.z - m.z))[0]; if (!h) return; const F = 'Ферранте'; h.trade = 'smith'; h.rich = 0.6; h.title = 'Дом кузнеца'; h.owner = 'Бруна ' + F; h.people = [{ name: 'Бруна', family: F, female: true, age: 41, role: 'якорный мастер' }, { name: 'Дарио', family: F, female: false, age: 43, role: 'муж кузнеца' }, { name: 'Тео', family: F, female: false, age: 16, role: 'сын кузнеца', child: true }, { name: 'Нина', family: F, female: true, age: 8, role: 'дочь кузнеца', child: true }]; this.smithHouse = h; }

  // ---------- фонари и зелень ----------
  extraLamps() {
    for (const [x, z] of [[-7, -20.4], [-7, 20.2], [21.6, -9], [21.6, 9]]) this.lamp(x, z, 0, { square: true }); for (const [x, z] of [[86.6, -11], [86.6, 11], [115.6, -18.6], [115.6, 18.6], [127.6, -18.6], [127.6, 18.6]]) this.lamp(x, z, 0, { square: true });
    for (const m of this.moles) for (let t = 16; t < m.p.len - 10; t += 21) { const q = m.p.at(t), e = m.mole; this.lamps.push({ x: q.x + q.dz * e * 2.3, z: q.z - q.dx * e * 2.3, y: MOLE.y, yaw: Math.atan2(-q.dz * e, q.dx * e) }); }
    this.piers.forEach((m, i) => { const L = PIERS[i][1], a = PIERS[i][0]; for (const d of [-8, -L + 1.2]) { const [x, z] = at(d, a), k = PIERS[i][2] - 0.3, g = a * RAD; this.lamps.push({ x: x - Math.sin(g) * k, z: z + Math.cos(g) * k, y: PIER, yaw: Math.PI - g }); } void m; });
  }
  plantTrees(r) {
    const T = (n, d0, d1, a0, a1, kinds, air = 20, o = {}) => { for (let k = 0; k < n; k++) { const d = r.range(d0, d1), a = r.range(a0, a1), [x, z] = at(d, a); if (this.wallDist(x, z) < (o.wall ?? 3) || !this.flat(x, z)) continue; const rc = new Rect(x, z, 1.2, 1.2, 0); if (!this.clearOfStreets(rc, 0.35) || this.taken.some((q) => rc.hits(q, 0.5)) || this.trees.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < air)) continue; this.trees.push({ x, z, name: r.weighted(kinds), s: r.range(0.82, 1.12), yaw: r.next() * 6, v: r.int(0, 1) }); } };
    const low = [['lemon', 4], ['oleander', 4], ['cypress', 1], ['olive', 1]], up = [['cypress', 4], ['olive', 3], ['umbra', 1.6], ['lemon', 1.4], ['oleander', 2]];
    T(260, 34, 54, -66, 66, low, 14); T(420, 58, 97, -60, 60, up, 15); T(420, 101, 137, -50, 50, up, 16); T(420, 141, 182, -40, 40, up, 16); T(240, 100, 180, -60, -42, [['umbra', 3], ['cypress', 3], ['olive', 3], ['oleander', 2]], 20, { wall: 1 }); T(240, 100, 180, 42, 60, [['umbra', 3], ['cypress', 3], ['olive', 3], ['oleander', 2]], 20, { wall: 1 }); T(120, 30, 100, -78, -62, [['umbra', 2], ['oleander', 3], ['agave', 2]], 20, { wall: 0.5 }); T(120, 30, 100, 62, 78, [['umbra', 2], ['oleander', 3], ['agave', 2]], 20, { wall: 0.5 });
    const P = (name, x, z, s = 1, v = 0) => this.trees.push({ x, z, name, s, yaw: (x * 7 + z * 3) % 6, v }); // посаженные рукой
    for (const e of [-1, 1]) { for (const [x, z] of [[41, 27.4], [47, 27.8], [53, 27.4]]) P('cypress', x, e * z, 0.62); for (const [x, z] of [[35.5, 27], [44, 31], [50.6, 31]]) P('lemon', x, e * z, 1, e > 0 ? 0 : 1); P('umbra', 113.5, e * 25.6, 0.95, e > 0 ? 0 : 1); P('cypress', 137, e * 12.4, 0.9); P('cypress', 137, e * 16.2, 0.78); for (let i = 0; i < 5; i++) P('cypress', 142 + i * 7.4, e * 13.2, 0.8 + (i % 2) * 0.12, i % 2); }
    for (const [x, z] of [[54, 12.4], [57.4, 15.4], [53.6, 17.4]]) P('lemon', x, z, 0.92, 0); void TAU; void gradeAt; void hill;
  }
  onWall() { return false; }
  /** Обходы стражи. */
  patrols(st) { const q = this.quay, L = [this.stN, this.stS]; return [[st(q, 0.02), st(q, 0.5), st(q, 0.98)], [st(this.lowN, 0.1), st(this.lowN, 0.9), st(L[0], 0.2), st(L[0], 0.52), st(this.t2N, 0.5)], [st(this.lowS, 0.9), st(this.lowS, 0.1), st(L[1], 0.2), st(L[1], 0.52), st(this.t2S, 0.5)], [st(this.t3, 0.05), st(this.t3, 0.95)], [st(this.road, 0.1), st(this.t4, 0.1), st(this.t4, 0.9)], [st(this.moles[0], 0.1), st(this.moles[0], 0.96)]]; }
}
