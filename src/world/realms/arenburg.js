import { CityPlan } from '../city/plan.js';
import { buildLandmarks } from '../city/landmarks.js';
import { buildYards, buildStreetProps } from '../city/yards.js';
import { buildLand } from '../land/land.js';
import { smooth } from '../../core/math.js';
import { coachStop } from './coach.js';
import { MALE, FEMALE, FAMILY } from '../names.js';
import { PLACES } from '../../game/places.js';
import { RUMOR } from '../../life/lines.js';
import { guildRooms } from '../city/guilds/index.js';

// Аренбург, столица Эстерхолда: город рыцарей на холме у реки.

export const ARENBURG = {
  i: 0, id: 'esterhold', city: 'Аренбург', of: 'Аренбурга', at: 'в Аренбурге', land: 'Эстерхолд', landOf: 'Эстерхолда', color: '#c04a3a', arm: 2,
  Plan: CityPlan, tip: 'Ворота столицы закрывают в десять вечера. Стража откроет, если попросить.', about: 'Город рыцарей на холме у реки: замок, собор с мечом в камне и рыцарское ристалище.', coachman: ['Йорг', 'Вагенер'], ground: [[0.395, 0.282, 0.16], [0.27, 0.255, 0.235], [0.4, 0.375, 0.335], [0.42, 0.385, 0.33], [0.52, 0.48, 0.415]], paved: ['cathedral', 'hall'], rooms: guildRooms,
  /** Главные здания, округа, дворы и лавки. */
  *build(env) {
    for (const p of buildLandmarks(env)) yield [0.5 + 0.18 * p, 'Возводим стены, замок и собор'];
    for (const p of buildLand(env)) yield [0.68 + 0.07 * p, 'Обживаем округу'];
    coachStop(env, -7.4, 193, -0.28, { side: -1 }); yield* buildYards(env); yield [0.82, 'Расставляем лавки']; buildStreetProps(env);
  },
  /** Утоптанная земля внутри стен. */
  soil(city, { put, mx, n2 }) {
    const { plan } = city; put(-195, -195, 195, 175, (x, z, k) => { const d = plan.wallDist(x, z); if (d < -4) return; const hd = z < -60 ? plan.hillDist(x, z) : 99; if (hd < -1) return; const c = Math.hypot(x, z + 10); mx(k, 1, (0.36 + 0.16 * n2.n(x * 0.06, z * 0.06) - 0.17 * smooth(-60, -120, z) - 0.05 * smooth(60, 130, c)) * smooth(-4, 1, d) * smooth(-1, 5, hd)); if (d < 4.5 && d > -3.5) mx(k, 1, 0.75 - 0.1 * Math.abs(d - 0.5)); });
  },
  /** Узор площади и двор замка. */
  paint(city, { put, mx, occ }) {
    const { plan } = city, S = plan.square; put(-29, -24, 29, 24, (x, z, k) => { const d = S.dist(x, z); mx(k, 0, 0.75 - d * 0.6); const e = Math.min(S.hx - Math.abs(x), S.hz - Math.abs(z)), cr = Math.hypot(x, z); if ((e > 0 && e < 1.5) || (cr < 7.2 && cr > 0) || Math.abs(cr - 12) < 0.55) mx(k, 2, 1); });
    const c = plan.castle; put(c.x - 36, c.z - 30, c.x + 36, c.z + 24, (x, z, k) => { const ix = 29 - Math.abs(x - c.x), iz = Math.min(-102 - z, z + 145); if (Math.min(ix, iz) > 0) { mx(k, 2, 0.9); occ[k] = 1; } });
  },
  // ---------- жители ----------
  names: { male: MALE, female: FEMALE, family: FAMILY },
  /** Те, кого в городе знают по имени. */
  cast({ M, extra, lone, people }) {
    if (M.tavern) extra(M.tavern, { name: 'Лотта', family: 'Обер', female: true, age: 24, role: 'подавальщица', job: 'maid', trade: 'innkeeper' });
    if (M.cathedral) { extra(M.cathedral, { name: 'Отец Ансельм', family: '', age: 66, role: 'настоятель собора', job: 'priest', trade: 'priest' }); extra(M.cathedral, { name: 'Сестра Беата', family: '', female: true, age: 41, role: 'смотрительница собора', job: 'sister', trade: 'priest' }); }
    if (M.throne && M.royal) { extra(M.royal, { name: 'Теодор', family: 'Эстерхольдский', age: 54, role: 'король', job: 'king', trade: 'king', rich: 1 }); extra(M.royal, { name: 'Хедвига', family: 'Эстерхольдская', female: true, age: 49, role: 'королева', job: 'queen', trade: 'queen', rich: 1 }); extra(M.royal, { name: 'Адриан', family: 'Эстерхольдский', age: 22, role: 'принц', job: 'prince', trade: 'prince', rich: 1 }); extra(M.royal, { name: 'Элеонора', family: 'Эстерхольдская', female: true, age: 17, role: 'принцесса', job: 'princess', trade: 'princess', rich: 1 }); extra(M.throne, { name: 'Сигизмунд', family: 'Рот', age: 60, role: 'камергер', job: 'court', trade: 'court', rich: 0.95 }); extra(M.throne, { name: 'Клотильда', family: 'Адлер', female: true, age: 33, role: 'придворная дама', job: 'court', trade: 'court', rich: 0.95 }); }
    if (M.library) extra(M.library, { name: 'Филиберт', family: 'Клее', age: 70, role: 'королевский библиотекарь', job: 'librarian', trade: 'librarian', rich: 0.7 });
    const st = people.plan.marks.stable;
    if (st) { const R = st.rect, x = R.wx(0, R.hz + 0.9), z = R.wz(0, R.hz + 0.9); lone({ name: 'Фолькер', family: 'Бирке', age: 35, role: 'конюх', job: 'groom', trade: 'groom', post: { k: 'slot', kind: 'post', x, z, y: undefined, yaw: R.r + 0.5, act: 'sweep', n: people.nav.spot(x, z, undefined, 0.4, 14), book: [] } }); }
    const mill = people.places('mill')[0]; if (mill && M.mill) lone({ name: 'Руперт', family: 'Грау', age: 52, role: 'мельник', job: 'miller', trade: 'miller' });
    // те, кто живёт далеко от города и всегда на месте
    for (const [id, q] of [['camp', { name: 'Торвин', family: 'Серый Лист', age: 38, role: 'охотник из Тирнвальда', trade: 'hunter' }], ['light', { name: 'Вендель', family: 'Мореход', age: 71, role: 'смотритель маяка', trade: 'keeper' }]]) { const acts = people.city.acts.filter((a) => a.type === 'sit'), g = people.city.geo.places.find((p) => p.id === id); if (!g) continue; const X = g.x - people.city.ox, Z = g.z - people.city.oz, a = acts.filter((c) => Math.hypot(c.x - X, c.z - Z) < 14).sort((c, d) => Math.hypot(c.x - X, c.z - Z) - Math.hypot(d.x - X, d.z - Z))[0]; const p = lone({ ...q, job: 'fixed' }); if (a) p.fix = { x: a.x, y: a.y - 0.47, z: a.z, yaw: a.yaw, act: 'sit' }; else { const x = X + 4.6, z = Z + 3.4; p.fix = { x, z, y: people.nav.floor(x, z), yaw: 0.8, act: 'stand' }; } }
  },
  // ---------- виды, места, слухи ----------
  spawn(city) { const G = city.gates.find((g) => g.id === 'S'), x = G?.rect.x ?? 0; return { x: x + 3.4, z: (G?.rect.z ?? 154) + 37, yaw: Math.atan2(3.4, 40) }; },
  /** Титульные виды: камера медленно летит над городом. */
  shots(city, v) {
    const P = city.plan, c = P.castle, m = P.marks, gy = (x, z) => P.gy(x, z), br = city.bridge?.rect, mill = city.geo.places.find((p) => p.id === 'mill'), ox = city.ox, oz = city.oz, Y = gy(0, 0);
    const L = [v(46, Y + 25, 236, 14, Y + 17, 210, -4, Y + 13, 60, 0, Y + 16, 20), v(21, Y + 6.5, 23, 27, Y + 9.5, 5, m.cathedral.rect.x * 0.5, Y + 8, m.cathedral.rect.z * 0.6), v(c.x + 62, c.y + 13, c.z + 74, c.x + 26, c.y + 20, c.z + 82, c.x, c.y + 8, c.z)];
    if (br) L.push(v(br.x - 34, 9.5, br.z + 52, br.x - 8, 7.5, br.z + 58, br.x + 24, 7, br.z - 6, br.x + 60, 14, br.z - 30)); if (mill) { const x = mill.x - ox, z = mill.z - oz, y = city.geo.ground(mill.x, mill.z); L.push(v(x + 52, y + 9, z + 36, x + 40, y + 13, z + 47, x + 4, y + 9, z - 20, x + 8, y + 12, z - 60)); }
    return L;
  },
  places: PLACES, rumor: RUMOR,
};
