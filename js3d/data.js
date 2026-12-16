// ====== Данные: шум, предметы, рецепты, постройки, животные ======
'use strict';

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash2(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, oct) {
  let sum = 0, amp = 1, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) { sum += vnoise(x * f, y * f, s + i * 17) * amp; norm += amp; amp *= 0.5; f *= 2.03; }
  return sum / norm;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- Предметы ----------
// type: res — ресурс, food — еда, tool — инструмент, weapon — оружие, ammo, misc
const ITEMS = {
  stick: { name: 'Палка', icon: '🥢', type: 'res', price: 1 },
  stone: { name: 'Камень', icon: '🪨', type: 'res', price: 1 },
  fiber: { name: 'Волокно', icon: '🌾', type: 'res', price: 1 },
  wood: { name: 'Бревно', icon: '🪵', type: 'res', price: 2 },
  herb: { name: 'Целебная трава', icon: '🌿', type: 'res', price: 2 },
  hide: { name: 'Шкура', icon: '🟫', type: 'res', price: 5 },
  iron_ore: { name: 'Железная руда', icon: '🟤', type: 'res', price: 3 },
  coal: { name: 'Уголь', icon: '⚫', type: 'res', price: 2 },
  iron: { name: 'Слиток железа', icon: '🔩', type: 'res', price: 10 },
  coin: { name: 'Монеты', icon: '🪙', type: 'misc', price: 1 },
  berries: { name: 'Ягоды', icon: '🫐', type: 'food', food: 10, water: 4, price: 1 },
  apple: { name: 'Яблоко', icon: '🍎', type: 'food', food: 14, water: 6, price: 2 },
  mushroom: { name: 'Гриб', icon: '🍄', type: 'food', food: 8, price: 1 },
  raw_meat: { name: 'Сырое мясо', icon: '🥩', type: 'food', food: 10, raw: true, price: 2 },
  cooked_meat: { name: 'Жареное мясо', icon: '🍖', type: 'food', food: 38, hp: 6, price: 6 },
  fish: { name: 'Сырая рыба', icon: '🐟', type: 'food', food: 8, raw: true, price: 2 },
  cooked_fish: { name: 'Жареная рыба', icon: '🍤', type: 'food', food: 30, hp: 4, price: 5 },
  stew: { name: 'Похлёбка', icon: '🍲', type: 'food', food: 60, water: 25, hp: 20, price: 15 },
  bread: { name: 'Хлеб', icon: '🍞', type: 'food', food: 30, price: 5 },
  bandage: { name: 'Повязка', icon: '🩹', type: 'food', hp: 35, price: 6 },
  flask: { name: 'Пустая фляга', icon: '🫙', type: 'misc', price: 8 },
  flask_water: { name: 'Фляга с водой', icon: '💧', type: 'food', water: 45, returns: 'flask', price: 9 },
  stone_axe: { name: 'Каменный топор', icon: '🪓', type: 'tool', tool: 'axe', power: 1, dmg: 7 },
  stone_pickaxe: { name: 'Каменная кирка', icon: '⛏️', type: 'tool', tool: 'pick', power: 1, dmg: 6 },
  stone_spear: { name: 'Копьё', icon: '🔱', type: 'weapon', dmg: 12 },
  iron_axe: { name: 'Железный топор', icon: '🪓', type: 'tool', tool: 'axe', power: 2, dmg: 12, price: 45 },
  iron_pickaxe: { name: 'Железная кирка', icon: '⛏️', type: 'tool', tool: 'pick', power: 2, dmg: 10, price: 45 },
  iron_sword: { name: 'Железный меч', icon: '⚔️', type: 'weapon', dmg: 24, price: 70 },
  bow: { name: 'Лук', icon: '🏹', type: 'weapon', ranged: true, dmg: 16, price: 30 },
  arrow: { name: 'Стрела', icon: '➶', type: 'ammo', price: 1 },
  torch: { name: 'Факел', icon: '🔥', type: 'tool', tool: 'torch', dmg: 4, price: 3 },
  fishing_rod: { name: 'Удочка', icon: '🎣', type: 'tool', tool: 'rod', dmg: 2, price: 12 },
  glider: { name: 'Планер', icon: '🪁', type: 'misc', price: 50 },
  coconut: { name: 'Кокос', icon: '🥥', type: 'food', food: 12, water: 16, price: 3 },
  dates: { name: 'Финики', icon: '🌴', type: 'food', food: 16, price: 3 },
  rice_ball: { name: 'Рисовый колобок', icon: '🍙', type: 'food', food: 34, hp: 5, price: 6 },
  dumplings: { name: 'Пельмени', icon: '🥟', type: 'food', food: 45, hp: 10, price: 10 },
  fish_soup: { name: 'Северная уха', icon: '🥣', type: 'food', food: 40, water: 20, hp: 10, price: 9 },
  honey_cake: { name: 'Медовый пирог', icon: '🥧', type: 'food', food: 40, hp: 12, price: 9 },
};

// station: null — в руках, иначе нужна постройка рядом
const RECIPES = [
  { id: 'stone_axe', need: { stick: 2, stone: 2, fiber: 2 } },
  { id: 'stone_pickaxe', need: { stick: 2, stone: 3, fiber: 2 } },
  { id: 'stone_spear', need: { stick: 3, stone: 1, fiber: 2 } },
  { id: 'torch', need: { stick: 1, fiber: 2 } },
  { id: 'fishing_rod', need: { stick: 3, fiber: 4 } },
  { id: 'bandage', need: { fiber: 3, herb: 1 } },
  { id: 'bow', need: { wood: 2, fiber: 6 }, station: 'workbench' },
  { id: 'arrow', n: 5, need: { stick: 2, stone: 1 }, station: 'workbench' },
  { id: 'flask', need: { hide: 2, fiber: 2 }, station: 'workbench' },
  { id: 'iron_axe', need: { iron: 3, wood: 2 }, station: 'workbench' },
  { id: 'iron_pickaxe', need: { iron: 3, wood: 2 }, station: 'workbench' },
  { id: 'iron_sword', need: { iron: 5, wood: 1, hide: 1 }, station: 'workbench' },
  { id: 'cooked_meat', need: { raw_meat: 1 }, station: 'campfire' },
  { id: 'cooked_fish', need: { fish: 1 }, station: 'campfire' },
  { id: 'stew', need: { raw_meat: 1, mushroom: 2, berries: 2, flask_water: 1 }, give: { flask: 1 }, station: 'campfire' },
  { id: 'iron', need: { iron_ore: 2, coal: 1 }, station: 'furnace' },
  { id: 'glider', need: { wood: 4, hide: 4, fiber: 10 }, station: 'workbench' },
];
const STATION_NAMES = { workbench: 'Верстак', campfire: 'Костёр', furnace: 'Печь' };

// ---------- Постройки ----------
// kind: cell — на клетке сетки, edge — на ребре клетки, free — свободная установка
const STRUCTS = {
  wood_foundation: { name: 'Фундамент', icon: '⬛', kind: 'cell', cost: { wood: 4 }, mat: 'wood', group: 'Строительство' },
  stone_foundation: { name: 'Каменный фундамент', icon: '⬛', kind: 'cell', cost: { stone: 8 }, mat: 'stone', group: 'Строительство' },
  wood_wall: { name: 'Стена', icon: '🧱', kind: 'edge', cost: { wood: 3 }, mat: 'wood', group: 'Строительство' },
  stone_wall: { name: 'Каменная стена', icon: '🧱', kind: 'edge', cost: { stone: 6 }, mat: 'stone', group: 'Строительство' },
  wood_doorway: { name: 'Стена с дверью', icon: '🚪', kind: 'edge', cost: { wood: 4 }, mat: 'wood', group: 'Строительство' },
  wood_window: { name: 'Стена с окном', icon: '🪟', kind: 'edge', cost: { wood: 3 }, mat: 'wood', group: 'Строительство' },
  wood_floor: { name: 'Пол / потолок', icon: '▭', kind: 'cell', cost: { wood: 2 }, mat: 'wood', group: 'Строительство' },
  wood_roof: { name: 'Крыша', icon: '🛖', kind: 'cell', cost: { wood: 3 }, mat: 'roof', group: 'Строительство', rot: true },
  wood_stairs: { name: 'Лестница', icon: '🪜', kind: 'cell', cost: { wood: 4 }, mat: 'wood', group: 'Строительство', rot: true },
  fence: { name: 'Забор', icon: '🚧', kind: 'edge', cost: { stick: 4 }, mat: 'wood', group: 'Строительство' },
  campfire: { name: 'Костёр', icon: '🔥', kind: 'free', cost: { stone: 5, stick: 4 }, group: 'Мебель и станки', light: true, r: 0.8 },
  workbench: { name: 'Верстак', icon: '🛠️', kind: 'free', cost: { wood: 6, stone: 2 }, group: 'Мебель и станки', r: 0.9 },
  furnace: { name: 'Печь', icon: '🏭', kind: 'free', cost: { stone: 15 }, group: 'Мебель и станки', light: true, r: 0.9, needs: 'workbench' },
  chest: { name: 'Сундук', icon: '📦', kind: 'free', cost: { wood: 8 }, group: 'Мебель и станки', r: 0.7, needs: 'workbench' },
  bed: { name: 'Кровать', icon: '🛏️', kind: 'free', cost: { wood: 6, fiber: 10, hide: 2 }, group: 'Мебель и станки', r: 1.0, needs: 'workbench' },
  torch_post: { name: 'Настенный факел', icon: '🕯️', kind: 'free', cost: { stick: 2, fiber: 2, coal: 1 }, group: 'Мебель и станки', light: true, r: 0.2 },
  table: { name: 'Стол', icon: '🪑', kind: 'free', cost: { wood: 4 }, group: 'Мебель и станки', r: 0.8, needs: 'workbench' },
};

// ---------- Ресурсы мира ----------
const RES = {
  oak: { name: 'Дуб', hp: 6, tool: 'axe', r: 0.45 },
  pine: { name: 'Ель', hp: 6, tool: 'axe', r: 0.4 },
  birch: { name: 'Берёза', hp: 5, tool: 'axe', r: 0.35 },
  maple: { name: 'Клён', hp: 6, tool: 'axe', r: 0.42 },
  palm: { name: 'Пальма', hp: 5, tool: 'axe', r: 0.35 },
  rock: { name: 'Скала', hp: 7, tool: 'pick', r: 1.1 },
  iron_rock: { name: 'Железная руда', hp: 8, tool: 'pick', r: 1.0 },
  coal_rock: { name: 'Угольная жила', hp: 7, tool: 'pick', r: 1.0 },
  bush: { name: 'Ягодный куст', pick: true },
  grass: { name: 'Высокая трава', pick: true },
  herb: { name: 'Целебная трава', pick: true },
  mushroom: { name: 'Гриб', pick: true },
  stick: { name: 'Палка', pick: true },
  pebble: { name: 'Камень', pick: true },
};

// ---------- Животные ----------
const ANIMALS = {
  rabbit: { name: 'Заяц', hp: 8, speed: 6.5, behavior: 'flee', drops: { raw_meat: [1, 1], hide: [0, 1] }, r: 0.3 },
  deer: { name: 'Олень', hp: 30, speed: 8, behavior: 'flee', drops: { raw_meat: [2, 3], hide: [1, 2] }, r: 0.6 },
  boar: { name: 'Кабан', hp: 45, speed: 6, behavior: 'defend', dmg: 9, drops: { raw_meat: [2, 3], hide: [1, 1] }, r: 0.6 },
  wolf: { name: 'Волк', hp: 40, speed: 7.2, behavior: 'hunt', dmg: 11, drops: { raw_meat: [1, 1], hide: [1, 2] }, r: 0.5 },
  bear: { name: 'Медведь', hp: 150, speed: 6.4, behavior: 'hunt', dmg: 24, drops: { raw_meat: [4, 5], hide: [3, 4] }, r: 0.9 },
};

const MERCHANT_SELL = ['bread', 'cooked_meat', 'flask', 'bandage', 'torch', 'arrow', 'bow', 'iron', 'iron_axe', 'iron_pickaxe', 'iron_sword'];
const MERCHANT_BUY = ['hide', 'raw_meat', 'cooked_meat', 'fish', 'cooked_fish', 'wood', 'stone', 'iron_ore', 'coal', 'iron', 'berries', 'mushroom', 'apple', 'herb', 'coconut', 'dates'];
// Виды торговцев
const SHOPS = {
  general: { title: 'Лавка', sell: ['bread', 'flask', 'flask_water', 'bandage', 'torch', 'fishing_rod', 'arrow', 'glider'] },
  village: { title: 'Торговец', sell: ['bread', 'cooked_meat', 'flask', 'bandage', 'torch', 'arrow', 'bow'] },
  smith: { title: 'Кузница', sell: ['iron', 'iron_axe', 'iron_pickaxe', 'iron_sword', 'bow', 'arrow'] },
  food: { title: 'Кухня', sell: ['bread', 'cooked_meat', 'cooked_fish', 'stew', 'flask_water'] },
};

// ---------- Страны ----------
const REALMS = [
  { id: 'velmar', name: 'Королевство Вельмар', sub: 'Край ветров, лугов и мельниц', capital: 'Вельград', villages: ['Ольховка', 'Тихий Брод'], ang: Math.PI, dish: 'honey_cake', snow: 50,
    look: { shirts: [0x3a6ab8, 0x4a8a4a, 0xc0a060, 0x8a4a3a, 0x6a5a9a], hairs: [0xe0c070, 0x8a5a30, 0x4a2a14, 0xc06a30] } },
  { id: 'hild', name: 'Ярлство Хильдхейм', sub: 'Суровый север снегов и фьордов', capital: 'Хильдборг', villages: ['Снежный Дол', 'Ледяная Гавань'], ang: -Math.PI / 2, dish: 'fish_soup', snow: 20,
    look: { shirts: [0x5a6a7a, 0x7a4a3a, 0x3a4a5a, 0xa0a8b0, 0x4a3a2a], hairs: [0xf0e0b0, 0xd8d8d8, 0xb06a30, 0x8a6a40] } },
  { id: 'lunx', name: 'Царство Лунсянь', sub: 'Земля каменных пиков и красных фонарей', capital: 'Цзиньлун', villages: ['Бамбуковая Роща', 'Яшмовый Ручей'], ang: 0, dish: 'dumplings', snow: 52,
    look: { shirts: [0xb02a2a, 0x2a6a5a, 0xd8b050, 0x3a3a5a, 0xe0d8c0], hairs: [0x1a1a22, 0x2a1a14, 0x3a3a4a, 0x6a2a2a] } },
  { id: 'zar', name: 'Султанат Зарияд', sub: 'Пески, оазисы и древние тайны', capital: 'Аль-Зария', villages: ['Оазис Мирадж', 'Караван-Сарай'], ang: Math.PI / 2, dish: 'dates', snow: 99,
    look: { shirts: [0xe8e0d0, 0x2a8a8a, 0xc08a3a, 0x8a2a5a, 0xd8c8a0], hairs: [0x1a1410, 0x2a1a10, 0x4a3020, 0xe8e8e8] } },
];
const NPC_LINES_REALM = {
  velmar: ['Ветер сегодня добрый — мельницы так и поют!', 'В Вельграде лучшие медовые пироги на всём континенте.', 'На севере, за горами, лежит Хильдхейм. Там вечная зима.', 'Говорят, с планером можно слететь с любой скалы, как птица.'],
  hild: ['Не стой долго на ветру, путник, — отморозишь нос.', 'Ярл Хильдборга не жалует чужаков, но честным рады всегда.', 'В горах водятся медведи. Держи меч наготове.', 'Наша уха согреет лучше любого костра.'],
  lunx: ['Каменные пики Лунсяня стоят здесь с начала времён.', 'Красные фонари зажигают, чтобы духи предков нашли дорогу домой.', 'Пельмени в Цзиньлуне лепят по рецепту прабабушек.', 'Торговля — сердце нашего царства. Монета любит счёт.'],
  zar: ['Пески хранят много тайн. И много костей.', 'Без воды в пустыню не ходи — запомни это, странник.', 'Финики из оазиса Мирадж — слаще мёда.', 'Говорят, под дюнами спят руины древних царей.'],
};

const NPC_LINES = [
  'Добрый день, путник! Далеко ли путь держишь?',
  'Ночью из лесов выходят волки. Держись у огня.',
  'В горах есть железная руда и уголь. Из них в печи выплавляют железо.',
  'Купец у колодца берёт шкуры и мясо за хорошие монеты.',
  'Говорят, в старых руинах на холмах остались сундуки с добром.',
  'Сначала смастери топор: палки, камни и волокно найдёшь под ногами.',
  'Медведей лучше обходить стороной, если у тебя нет меча.',
  'Своя крыша над головой — лучшее, что может быть у странника.',
  'Из шкур на верстаке делают флягу. С ней воду можно носить с собой.',
];
