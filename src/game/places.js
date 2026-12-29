// Известные места: открываются, когда герой туда доходит или видит их с высоты.

export const PLACES = {
  square: ['Рыночная площадь', 'Сердце Аренбурга. Здесь торгуют с рассвета до вечера, а у фонтана узнают новости раньше, чем они случились.'],
  tavern: ['Трактир «Три оленя»', 'Большой зал, длинные столы и очаг, у которого греются все: от грузчиков до рыцарей.'],
  hall: ['Ратуша', 'Башенные часы, писари и бургомистр. На столе лежит свод законов Эстерхолда.'],
  cathedral: ['Собор Святого Меча', 'Вокруг клинка, вбитого в камень, построили храм. Меч ждёт уже триста лет.'],
  belfry: ['Соборная колокольня', 'Много ступеней, один большой колокол и лучший вид на крыши.'],
  smithy: ['Кузница Освальда', 'Единственная кузница столицы. Звон молота слышно на три улицы.'],
  barracks: ['Казарма стражи', 'Отсюда выходят ночные дозоры. Сюда же приводят тех, кто забыл закон.'],
  stable: ['Конюшня', 'Сено, сёдла и лошади с характером.'],
  castle: ['Замок Аренбург', 'Дом королей Эстерхолда на бывшем Ведьмином холме.'],
  throne: ['Тронный зал', 'Днём король и королева принимают здесь всех, кто решился подняться.'],
  keep: ['Дозорная башня', 'Самая высокая точка столицы. В ясный день видно море.'],
  library: ['Королевская библиотека', 'Книги о пяти коронах, звёздах и травах. Читать можно, выносить нельзя.'],
  park: ['Городской сад', 'Пруд, яблони и тихие скамьи.'],
  graveyard: ['Кладбище', 'Город помнит своих по именам.'],
  gateS: ['Южные ворота', 'Главный въезд. Закрываются в десять вечера, открываются в пять утра.'],
  gateW: ['Западные ворота', 'Дорога к мосту и на заречную ферму.'],
  gateE: ['Восточные ворота', 'Дорога к хутору и древним руинам.'],
  wall: ['Городская стена', 'По ней можно обойти почти весь город.'],
  bridge: ['Каменный мост', 'Три пролёта над рекой. Держит гружёную телегу и свадебный поезд.'],
  dock: ['Причал', 'Лодки, сети и терпеливые рыбаки.'],
  lists: ['Ристалище', 'Поле рыцарских турниров. Манекены безропотно ждут ударов.'],
  mill: ['Ветряная мельница', 'Крылья скрипят, жернова крутятся, мельник ворчит.'],
  farmE: ['Хутор у дубов', 'Овцы, пшеница и вид на город с пригорка.'],
  farmW: ['Заречная ферма', 'Капуста, куры и мягкая земля у реки.'],
  ruin: ['Древние руины', 'Остатки крепости, о которой молчат даже хроники.'],
  stones: ['Каменный круг', 'Пять народов поклялись здесь друг другу.'],
  chapel: ['Лесная часовня', 'Маленькая, тихая, забытая почти всеми.'],
  camp: ['Лагерь охотников', 'Костёр, палатка и охотник из Тирнвальда.'],
  light: ['Старый маяк', 'Край земли. Дальше только море.'],
  nail: ['Гильдия «Медный Гвоздь»', 'Самая старая и самая шумная из трёх. В зале горячий суп, посередине столб, в котором у каждого свой гвоздь.'],
  glove: ['Гильдия «Белая Перчатка»', 'Тихие голоса, белые скатерти и поединки по утрам. Здесь судят не по силе, а по слову.'],
  owl: ['Гильдия «Сова и Фонарь»', 'Картографы, следопыты и звездочёты. Огонь в верхнем окне не гаснет никогда.'],
};
/** Список мест вокруг действующей столицы. key — имя места внутри страны, id — единственный на весь мир (в сохранении). */
export function makePlaces(city) {
  const R = city.realm, P = city.plan, g = city.geo, T = R.places || PLACES, L = [], add = (key, x, z, r, o = {}) => { const t = T[key]; if (t) L.push({ id: R.i ? `r${R.i}.${key}` : key, key, name: t[0], text: t[1], x, z, r, y: o.y ?? P.gy(x, z), top: o.top ?? 6, zone: o.zone || 'city', ...o }); }, room = (key, id, top = 9, o = {}) => { const q = city.interiors.find((i) => i.id === id); if (q) add(key, q.rect.x, q.rect.z, 0, { room: id, top, y: q.y0, ...o }); };
  if (R.marks) R.marks(city, add, room); else {
  add('square', 0, 0, 19, { top: 5 }); for (const k of ['tavern', 'hall', 'cathedral', 'smithy', 'barracks', 'stable']) { const m = P.marks[k]; if (m) add(k, m.rect.x, m.rect.z, Math.hypot(m.rect.hx, m.rect.hz) + 3, { top: { cathedral: 34, hall: 22, tavern: 14 }[k] || 9, rect: m.rect }); }
  const c = P.castle; add('castle', c.x, c.z + 6, 27, { top: 24 }); for (const [id, top] of [['belfry', 20], ['throne', 14], ['keep', 26], ['library', 8]]) { const o = city.interiors.find((i) => i.id === id); if (o) add(id, o.rect.x, o.rect.z, 0, { room: id, top, y: o.y0 }); }
  for (const k of ['nail', 'glove', 'owl']) { const m = P.marks[k]; if (m) add(k, m.rect.x, m.rect.z, Math.hypot(m.rect.hx, m.rect.hz) + 4, { top: k === 'owl' ? 20 : 12, rect: m.rect, y: m.y }); }
  if (P.park) add('park', P.park.x, P.park.z, Math.min(P.park.hx, P.park.hz) + 1, { top: 4, rect: P.park }); if (P.graveyard) add('graveyard', P.graveyard.x, P.graveyard.z, Math.min(P.graveyard.hx, P.graveyard.hz) + 1, { top: 4, rect: P.graveyard });
  for (const G of city.gates) { const id = { S: 'gateS', W: 'gateW', E: 'gateE' }[G.id]; if (id) add(id, G.rect.x, G.rect.z, 11, { top: 13 }); } add('wall', 0, 0, 0, { wall: true, hide: true });
  if (city.bridge) add('bridge', city.bridge.rect.x, city.bridge.rect.z, 15, { top: 5, y: 7 }); if (city.dock) add('dock', city.dock.rect.x, city.dock.rect.z, 9, { top: 3, y: city.dock.y });
  }
  let f = 0; for (const p of [...g.around].sort((a, b) => b.x - a.x)) { const id = R.i ? p.id : p.id === 'farm' ? (f++ ? 'farmW' : 'farmE') : p.id; const x = p.x - city.ox, z = p.z - city.oz; add(id, x, z, Math.min(p.r, 30), { zone: 'land', y: g.ground(p.x, p.z), top: p.top || { light: 26, mill: 16, ruin: 9 }[id] || 6 }); }
  return L;
}
