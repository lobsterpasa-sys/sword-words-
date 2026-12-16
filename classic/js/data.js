// ====== Игровые данные: тайлы, предметы, рецепты, монстры, королевства ======
'use strict';

const TILE = 32;
const WORLD_W = 360, WORLD_H = 360;

const T = { DEEP: 0, WATER: 1, SAND: 2, GRASS: 3, FOREST: 4, SWAMP: 5, MOUNTAIN: 6, SNOW: 7, ROAD: 8, TOWN: 9, BRIDGE: 10, WALL: 11, PLAZA: 12 };
const TILE_NAMES = ['Глубокие воды', 'Озеро', 'Пески', 'Равнины', 'Лес', 'Болота', 'Горы', 'Снежные земли', 'Дорога', 'Поселение', 'Мост', 'Стена', 'Площадь'];
const TILE_COLORS = {
  0: [28, 62, 120], 1: [44, 96, 170], 2: [214, 196, 132], 3: [96, 160, 72], 4: [58, 120, 52],
  5: [74, 96, 66], 6: [118, 112, 104], 7: [228, 234, 240], 8: [160, 132, 92], 9: [150, 128, 96],
  10: [126, 90, 54], 11: [110, 108, 112], 12: [170, 162, 150],
};
// Скорость передвижения по тайлу
const TILE_SPEED = { 2: 0.9, 3: 1, 4: 0.85, 5: 0.65, 6: 0.6, 7: 0.75, 8: 1.2, 9: 1.1, 10: 1.2, 12: 1.15 };
function isWalkableTile(t) { return t !== T.DEEP && t !== T.WATER && t !== T.WALL; }

// Ресурсы на тайлах
const R = { NONE: 0, TREE: 1, PINE: 2, ROCK: 3, IRON: 4, GOLD: 5, CRYSTAL: 6, HERB: 7, MOONFLOWER: 8, CHEST: 9, CACTUS: 10, BUSH: 11 };
const RES_INFO = {
  1: { name: 'Дерево', verb: 'Рубить', prof: 'wood', lvl: 1, item: 'wood', time: 1.6, xp: 6, extra: [['apple', 0.15]] },
  2: { name: 'Ель', verb: 'Рубить', prof: 'wood', lvl: 3, item: 'wood', time: 1.8, xp: 8, extra: [['resin', 0.3]] },
  3: { name: 'Камень', verb: 'Добыть', prof: 'mine', lvl: 1, item: 'stone', time: 1.8, xp: 6, extra: [['coal', 0.3]] },
  4: { name: 'Железная жила', verb: 'Добыть', prof: 'mine', lvl: 3, item: 'iron_ore', time: 2.2, xp: 12, extra: [['stone', 0.4]] },
  5: { name: 'Золотая жила', verb: 'Добыть', prof: 'mine', lvl: 8, item: 'gold_ore', time: 2.8, xp: 22, extra: [] },
  6: { name: 'Кристалл', verb: 'Добыть', prof: 'mine', lvl: 14, item: 'crystal', time: 3.4, xp: 40, extra: [] },
  7: { name: 'Целебная трава', verb: 'Собрать', prof: 'herb', lvl: 1, item: 'herb', time: 1.0, xp: 5, extra: [] },
  8: { name: 'Лунный цветок', verb: 'Собрать', prof: 'herb', lvl: 5, item: 'moonflower', time: 1.3, xp: 12, extra: [] },
  9: { name: 'Сундук', verb: 'Открыть', prof: null, lvl: 0, item: null, time: 0.6, xp: 0, extra: [] },
  10: { name: 'Кактус', verb: 'Собрать', prof: 'herb', lvl: 3, item: 'cactus_fruit', time: 1.2, xp: 8, extra: [] },
  11: { name: 'Ягодный куст', verb: 'Собрать', prof: 'herb', lvl: 1, item: 'berries', time: 0.9, xp: 4, extra: [['herb', 0.2]] },
};
const RES_RESPAWN = 90; // секунд

const PROFS = {
  wood: { name: 'Лесоруб', icon: '🪓' },
  mine: { name: 'Шахтёр', icon: '⛏️' },
  herb: { name: 'Травник', icon: '🌿' },
  fish: { name: 'Рыбак', icon: '🎣' },
  smith: { name: 'Кузнец', icon: '🔨' },
  alchemy: { name: 'Алхимик', icon: '⚗️' },
  cook: { name: 'Повар', icon: '🍳' },
  trade: { name: 'Торговец', icon: '💰' },
};
function profXpNeed(lvl) { return Math.floor(20 * Math.pow(lvl, 1.55)); }
function playerXpNeed(lvl) { return Math.floor(35 * Math.pow(lvl, 1.65)); }

// ---------- Предметы ----------
const ITEMS = {
  // материалы
  wood: { name: 'Древесина', icon: '🪵', price: 3, type: 'mat' },
  resin: { name: 'Смола', icon: '🟠', price: 6, type: 'mat' },
  stone: { name: 'Камень', icon: '🪨', price: 2, type: 'mat' },
  coal: { name: 'Уголь', icon: '⚫', price: 5, type: 'mat' },
  iron_ore: { name: 'Железная руда', icon: '🔩', price: 9, type: 'mat' },
  gold_ore: { name: 'Золотая руда', icon: '🟡', price: 25, type: 'mat' },
  crystal: { name: 'Кристалл маны', icon: '💎', price: 60, type: 'mat' },
  herb: { name: 'Целебная трава', icon: '🌿', price: 4, type: 'mat' },
  moonflower: { name: 'Лунный цветок', icon: '🌸', price: 12, type: 'mat' },
  cactus_fruit: { name: 'Плод кактуса', icon: '🌵', price: 7, type: 'mat' },
  fish: { name: 'Карась', icon: '🐟', price: 6, type: 'mat' },
  salmon: { name: 'Королевский лосось', icon: '🐠', price: 18, type: 'mat' },
  golden_fish: { name: 'Золотая рыбка', icon: '🐡', price: 120, type: 'mat' },
  meat: { name: 'Сырое мясо', icon: '🥩', price: 5, type: 'mat' },
  // трофеи
  slime_gel: { name: 'Слизь', icon: '🟢', price: 4, type: 'loot' },
  wolf_pelt: { name: 'Волчья шкура', icon: '🐺', price: 10, type: 'loot' },
  goblin_ear: { name: 'Ухо гоблина', icon: '👂', price: 8, type: 'loot' },
  bandit_badge: { name: 'Знак разбойника', icon: '🎖️', price: 15, type: 'loot' },
  scorpion_tail: { name: 'Жало скорпиона', icon: '🦂', price: 14, type: 'loot' },
  bone: { name: 'Кость', icon: '🦴', price: 9, type: 'loot' },
  orc_tusk: { name: 'Клык орка', icon: '🦷', price: 20, type: 'loot' },
  ectoplasm: { name: 'Эктоплазма', icon: '👻', price: 30, type: 'loot' },
  golem_core: { name: 'Ядро голема', icon: '🔮', price: 45, type: 'loot' },
  troll_hide: { name: 'Шкура тролля', icon: '🟫', price: 40, type: 'loot' },
  dragon_scale: { name: 'Чешуя дракона', icon: '🐉', price: 400, type: 'loot' },
  // еда и зелья
  bread: { name: 'Хлеб', icon: '🍞', price: 6, type: 'use', heal: 20 },
  apple: { name: 'Яблоко', icon: '🍎', price: 3, type: 'use', heal: 10 },
  berries: { name: 'Лесные ягоды', icon: '🫐', price: 3, type: 'use', heal: 8, mana: 5 },
  cooked_fish: { name: 'Жареная рыба', icon: '🍤', price: 14, type: 'use', heal: 35 },
  grilled_salmon: { name: 'Лосось на углях', icon: '🍣', price: 35, type: 'use', heal: 80 },
  steak: { name: 'Стейк', icon: '🍖', price: 16, type: 'use', heal: 45 },
  stew: { name: 'Рагу авантюриста', icon: '🍲', price: 40, type: 'use', heal: 120, mana: 30 },
  fruit_salad: { name: 'Пустынный салат', icon: '🥗', price: 30, type: 'use', heal: 60, mana: 40 },
  hp_small: { name: 'Малое зелье здоровья', icon: '🧪', price: 25, type: 'use', heal: 60 },
  hp_big: { name: 'Большое зелье здоровья', icon: '❤️‍🩹', price: 90, type: 'use', heal: 220 },
  mp_potion: { name: 'Зелье маны', icon: '🔵', price: 35, type: 'use', mana: 60 },
  elixir: { name: 'Эликсир героя', icon: '✨', price: 400, type: 'use', heal: 9999, mana: 9999 },
  // оружие
  wooden_sword: { name: 'Деревянный меч', icon: '🗡️', price: 15, type: 'weapon', wtype: 'melee', atk: 4 },
  iron_sword: { name: 'Железный меч', icon: '⚔️', price: 120, type: 'weapon', wtype: 'melee', atk: 11 },
  knight_sword: { name: 'Рыцарский клинок', icon: '⚔️', price: 420, type: 'weapon', wtype: 'melee', atk: 20 },
  crystal_blade: { name: 'Кристальный клинок', icon: '🔷', price: 1200, type: 'weapon', wtype: 'melee', atk: 33 },
  dragon_slayer: { name: 'Драконоборец', icon: '🔥', price: 5000, type: 'weapon', wtype: 'melee', atk: 55 },
  short_bow: { name: 'Короткий лук', icon: '🏹', price: 60, type: 'weapon', wtype: 'bow', atk: 7 },
  hunter_bow: { name: 'Охотничий лук', icon: '🏹', price: 300, type: 'weapon', wtype: 'bow', atk: 15 },
  elven_bow: { name: 'Эльфийский лук', icon: '🏹', price: 1100, type: 'weapon', wtype: 'bow', atk: 28 },
  oak_staff: { name: 'Дубовый посох', icon: '🪄', price: 70, type: 'weapon', wtype: 'staff', atk: 6 },
  mage_staff: { name: 'Посох мага', icon: '🪄', price: 380, type: 'weapon', wtype: 'staff', atk: 15 },
  archmage_staff: { name: 'Посох архимага', icon: '🌟', price: 1500, type: 'weapon', wtype: 'staff', atk: 32 },
  // броня
  cloth: { name: 'Холщовая рубаха', icon: '👕', price: 10, type: 'armor', def: 1 },
  leather_armor: { name: 'Кожаная броня', icon: '🦺', price: 90, type: 'armor', def: 5 },
  iron_armor: { name: 'Железная кольчуга', icon: '🛡️', price: 300, type: 'armor', def: 10 },
  knight_armor: { name: 'Латы рыцаря', icon: '🛡️', price: 800, type: 'armor', def: 17 },
  troll_armor: { name: 'Доспех из шкуры тролля', icon: '🧥', price: 1400, type: 'armor', def: 25 },
  dragon_armor: { name: 'Драконий доспех', icon: '🐲', price: 6000, type: 'armor', def: 40 },
  // особое
  letter: { name: 'Письмо гильдии', icon: '✉️', price: 0, type: 'quest' },
};

// ---------- Рецепты ----------
const RECIPES = [
  // Кузнец
  { id: 'wooden_sword', prof: 'smith', lvl: 1, need: { wood: 5 }, xp: 10 },
  { id: 'short_bow', prof: 'smith', lvl: 1, need: { wood: 6, resin: 1 }, xp: 12 },
  { id: 'oak_staff', prof: 'smith', lvl: 2, need: { wood: 6, herb: 3 }, xp: 14 },
  { id: 'leather_armor', prof: 'smith', lvl: 2, need: { wolf_pelt: 4 }, xp: 18 },
  { id: 'iron_sword', prof: 'smith', lvl: 4, need: { iron_ore: 5, wood: 2, coal: 2 }, xp: 30 },
  { id: 'hunter_bow', prof: 'smith', lvl: 5, need: { wood: 10, resin: 3, wolf_pelt: 2 }, xp: 32 },
  { id: 'iron_armor', prof: 'smith', lvl: 6, need: { iron_ore: 10, coal: 4 }, xp: 40 },
  { id: 'mage_staff', prof: 'smith', lvl: 7, need: { wood: 6, crystal: 1, moonflower: 3 }, xp: 45 },
  { id: 'knight_sword', prof: 'smith', lvl: 9, need: { iron_ore: 10, gold_ore: 3, coal: 4 }, xp: 70 },
  { id: 'knight_armor', prof: 'smith', lvl: 11, need: { iron_ore: 16, gold_ore: 4, orc_tusk: 3 }, xp: 85 },
  { id: 'elven_bow', prof: 'smith', lvl: 13, need: { wood: 15, crystal: 2, ectoplasm: 2 }, xp: 110 },
  { id: 'crystal_blade', prof: 'smith', lvl: 15, need: { crystal: 5, iron_ore: 10, golem_core: 1 }, xp: 140 },
  { id: 'archmage_staff', prof: 'smith', lvl: 15, need: { crystal: 6, ectoplasm: 4, gold_ore: 4 }, xp: 140 },
  { id: 'troll_armor', prof: 'smith', lvl: 17, need: { troll_hide: 4, iron_ore: 12 }, xp: 170 },
  { id: 'dragon_slayer', prof: 'smith', lvl: 20, need: { dragon_scale: 3, crystal: 6, gold_ore: 8 }, xp: 400 },
  { id: 'dragon_armor', prof: 'smith', lvl: 20, need: { dragon_scale: 5, troll_hide: 3, gold_ore: 6 }, xp: 400 },
  // Алхимик
  { id: 'hp_small', prof: 'alchemy', lvl: 1, need: { herb: 2 }, xp: 8 },
  { id: 'mp_potion', prof: 'alchemy', lvl: 3, need: { moonflower: 2 }, xp: 14 },
  { id: 'hp_big', prof: 'alchemy', lvl: 6, need: { herb: 4, slime_gel: 2, cactus_fruit: 1 }, xp: 30 },
  { id: 'elixir', prof: 'alchemy', lvl: 12, need: { moonflower: 4, crystal: 1, ectoplasm: 2 }, xp: 90 },
  // Повар
  { id: 'cooked_fish', prof: 'cook', lvl: 1, need: { fish: 1 }, xp: 5 },
  { id: 'steak', prof: 'cook', lvl: 2, need: { meat: 1 }, xp: 7 },
  { id: 'grilled_salmon', prof: 'cook', lvl: 4, need: { salmon: 1 }, xp: 14 },
  { id: 'fruit_salad', prof: 'cook', lvl: 5, need: { cactus_fruit: 2, berries: 2, apple: 1 }, xp: 18 },
  { id: 'stew', prof: 'cook', lvl: 7, need: { meat: 2, herb: 2, fish: 1 }, xp: 26 },
];

// ---------- Монстры ----------
// biomes: на каких тайлах появляются. night: только ночью (или повышенный шанс)
const MONSTERS = {
  slime: { name: 'Слизень', hp: 22, atk: 5, spd: 45, xp: 6, gold: [1, 4], minL: 1, maxL: 8, biomes: [3, 4, 5, 2], drops: [['slime_gel', 0.6]], shape: 'slime', color: '#58d46a', r: 11, aggro: 4 },
  wolf: { name: 'Волк', hp: 32, atk: 7, spd: 100, xp: 10, gold: [0, 2], minL: 1, maxL: 12, biomes: [4, 3], drops: [['wolf_pelt', 0.5], ['meat', 0.6]], shape: 'wolf', color: '#7d7468', r: 12, aggro: 7 },
  goblin: { name: 'Гоблин', hp: 36, atk: 8, spd: 75, xp: 12, gold: [3, 9], minL: 2, maxL: 12, biomes: [4, 3, 5], drops: [['goblin_ear', 0.55], ['herb', 0.2]], shape: 'humanoid', color: '#6cae3a', r: 10, aggro: 6 },
  bandit: { name: 'Разбойник', hp: 52, atk: 11, spd: 80, xp: 18, gold: [8, 20], minL: 3, maxL: 16, biomes: [3, 8, 2, 4], drops: [['bandit_badge', 0.5], ['bread', 0.2], ['hp_small', 0.08]], shape: 'humanoid', color: '#8a3a2c', r: 11, aggro: 7 },
  scorpion: { name: 'Гигантский скорпион', hp: 48, atk: 11, spd: 85, xp: 16, gold: [2, 6], minL: 3, maxL: 18, biomes: [2], drops: [['scorpion_tail', 0.55]], shape: 'scorpion', color: '#c08a3a', r: 13, aggro: 6 },
  ice_wolf: { name: 'Ледяной волк', hp: 60, atk: 13, spd: 110, xp: 22, gold: [0, 4], minL: 5, maxL: 20, biomes: [7], drops: [['wolf_pelt', 0.6], ['meat', 0.5]], shape: 'wolf', color: '#cfe4f4', r: 13, aggro: 8 },
  skeleton: { name: 'Скелет-лучник', hp: 50, atk: 12, spd: 60, xp: 22, gold: [4, 12], minL: 5, maxL: 22, biomes: [5, 6, 3, 4], drops: [['bone', 0.6]], shape: 'skeleton', color: '#e8e4d8', r: 10, aggro: 8, ranged: true, night: true },
  orc: { name: 'Орк', hp: 95, atk: 16, spd: 70, xp: 35, gold: [10, 25], minL: 7, maxL: 25, biomes: [3, 4, 6, 2], drops: [['orc_tusk', 0.5], ['meat', 0.3], ['iron_ore', 0.2]], shape: 'humanoid', color: '#4f7a34', r: 14, aggro: 7 },
  wraith: { name: 'Призрак', hp: 80, atk: 18, spd: 85, xp: 40, gold: [5, 15], minL: 10, maxL: 30, biomes: [5, 7, 6], drops: [['ectoplasm', 0.5]], shape: 'wraith', color: '#9b7be0', r: 12, aggro: 9, ranged: true, night: true },
  golem: { name: 'Каменный голем', hp: 220, atk: 22, spd: 45, xp: 60, gold: [10, 30], minL: 12, maxL: 35, biomes: [6, 7], drops: [['golem_core', 0.35], ['iron_ore', 0.5], ['crystal', 0.12]], shape: 'golem', color: '#8c8478', r: 16, aggro: 6 },
  troll: { name: 'Горный тролль', hp: 260, atk: 26, spd: 55, xp: 75, gold: [20, 45], minL: 14, maxL: 40, biomes: [6, 7, 5], drops: [['troll_hide', 0.45], ['meat', 0.5]], shape: 'troll', color: '#6f8a70', r: 18, aggro: 7 },
  dragon: { name: 'Пепельный дракон Игнварр', hp: 3500, atk: 48, spd: 80, xp: 2500, gold: [800, 1200], minL: 35, maxL: 35, biomes: [], drops: [['dragon_scale', 1], ['dragon_scale', 1], ['dragon_scale', 1], ['dragon_scale', 0.6], ['dragon_scale', 0.6], ['elixir', 1]], shape: 'dragon', color: '#b8322a', r: 38, aggro: 14, ranged: true, boss: true },
};

// ---------- Королевства ----------
const KINGDOMS = [
  { name: 'Королевство Эльдория', short: 'Эльдория', capital: 'Аврелион', color: '#3b6fd6', roof: '#3a5fae', desc: 'Зелёные равнины и леса. Спокойный старт, Гильдия авантюристов основана здесь.', pos: [0.3, 0.5] },
  { name: 'Империя Валкар', short: 'Валкар', capital: 'Крагмор', color: '#c0392b', roof: '#9e3428', desc: 'Земли у гор. Кузнецы империи — лучшие в мире, но вокруг бродят орки и тролли.', pos: [0.72, 0.48] },
  { name: 'Северный союз Фростхейм', short: 'Фростхейм', capital: 'Хельмгард', color: '#7fb6d9', roof: '#4c7a99', desc: 'Снега и ели. Суровые охотники, ледяные волки и призраки во тьме.', pos: [0.5, 0.17] },
  { name: 'Султанат Аль-Захир', short: 'Аль-Захир', capital: 'Сахрабад', color: '#e0a23a', roof: '#b9772c', desc: 'Пески и оазисы на юге. Богатые торговцы и гигантские скорпионы.', pos: [0.5, 0.82] },
];
const VILLAGE_NAMES = [
  ['Ольховка', 'Тихий Ручей', 'Медовый Луг', 'Зелёный Холм', 'Лисья Нора', 'Ясеневка'],
  ['Железный Брод', 'Угольная Падь', 'Камнеград', 'Красный Яр', 'Пепельный Дол', 'Молотово'],
  ['Снежинка', 'Волчий Приют', 'Ледяной Мыс', 'Еловый Кряж', 'Северный Огонь', 'Инеевка'],
  ['Оазис Мира', 'Золотая Дюна', 'Караван-Сарай', 'Пальмовый Колодец', 'Миражи', 'Солнечный Порт'],
];

const RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
const RANK_POINTS = [0, 25, 70, 150, 290, 500, 850];
const RANK_TITLES = ['Новичок', 'Ученик', 'Авантюрист', 'Ветеран', 'Элита', 'Мастер', 'Легенда'];
const RANK_COLORS = ['#9aa', '#7c7', '#5ad', '#a7f', '#fa5', '#f55', '#ffd700'];
const RANK_MONSTERS = [
  ['slime', 'wolf', 'goblin'],
  ['wolf', 'goblin', 'bandit', 'scorpion'],
  ['bandit', 'skeleton', 'orc', 'ice_wolf', 'scorpion'],
  ['orc', 'skeleton', 'wraith', 'ice_wolf'],
  ['troll', 'wraith', 'golem', 'orc'],
  ['troll', 'golem', 'wraith'],
  ['troll', 'golem'],
];
const RANK_GATHER = [
  ['wood', 'stone', 'herb', 'fish', 'slime_gel', 'berries'],
  ['wood', 'iron_ore', 'herb', 'wolf_pelt', 'goblin_ear', 'fish', 'meat'],
  ['iron_ore', 'coal', 'moonflower', 'bandit_badge', 'salmon', 'bone', 'cactus_fruit'],
  ['gold_ore', 'moonflower', 'orc_tusk', 'bone', 'hp_small', 'steak'],
  ['gold_ore', 'crystal', 'ectoplasm', 'hp_big', 'stew'],
  ['crystal', 'golem_core', 'troll_hide', 'elixir'],
  ['crystal', 'troll_hide', 'golem_core'],
];
const ELITE_NAMES = ['Гром Кровавый Клык', 'Шептунья Тьмы', 'Каменный Страж Ург', 'Вожак Серая Грива', 'Барон Костей', 'Король разбойников Ярс', 'Хозяин Топей', 'Ледяной Ярл Хрим'];

const RUMORS = [
  'Говорят, на востоке в горах спит древний дракон. Тот, кто его одолеет, станет легендой.',
  'Рыбаки шепчутся о золотой рыбке, что клюёт лишь у опытных удильщиков.',
  'В горах можно найти кристаллы маны — но нужен опытный шахтёр.',
  'Ночью из болот выходят призраки. Держись у костра или в городе.',
  'В Валкаре кузнецы куют лучшие клинки. Неси им руду!',
  'Если повезёт — в глуши найдёшь сундук с сокровищами.',
  'В конюшне можно купить коня или нанять карету до знакомых городов.',
  'Своё жильё можно купить в столицах. Там и сундук, и мягкая кровать.',
  'Гильдия повышает ранг тем, кто выполняет задания. Ранг S — живая легенда!',
  'Лунные цветы растут на болотах и в глухих лесах.',
  'Разбойники любят дороги. Путешествуй вооружённым.',
  'Костёр можно развести где угодно — нужно лишь немного дров.',
];
const VILLAGER_LINES = [
  'Добрый день, путник!', 'Урожай в этом году славный.', 'Опять волки утащили курицу...',
  'Ты из Гильдии? Помоги нам с монстрами!', 'Не ходи ночью в лес.', 'Слыхал про дракона? Брр...',
  'Хорошая погода для рыбалки.', 'Мой сын тоже мечтает стать авантюристом.', 'Кузнец у нас — мастер своего дела.',
  'Таверна — лучшее место, чтобы узнать слухи.', 'Береги себя, герой.', 'Эх, были времена...',
];
const NPC_NAMES = ['Борис', 'Марта', 'Ганс', 'Ильга', 'Тобиас', 'Лира', 'Олаф', 'Зейнаб', 'Рустам', 'Эльза', 'Фрея', 'Мирон', 'Агата', 'Сигурд', 'Нора', 'Карим', 'Велес', 'Ада'];
