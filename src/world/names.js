// Имена жителей, семей, улиц и ремёсел Эстерхолда.
export const MALE = ['Альбрехт', 'Бертольд', 'Вальтер', 'Герхард', 'Дитрих', 'Конрад', 'Лотар', 'Освальд', 'Рупрехт', 'Ульрих', 'Эберхард', 'Готфрид', 'Матиас', 'Йост', 'Клаус', 'Эмерих', 'Людвиг', 'Хартман', 'Зигмунд', 'Отто', 'Бруно', 'Гюнтер', 'Томас', 'Мартин', 'Якоб', 'Арнольд', 'Вендель', 'Георг', 'Дирк', 'Иоганн', 'Каспар', 'Леопольд', 'Мориц', 'Николас', 'Петер', 'Рудольф', 'Стефан', 'Тильман', 'Франц', 'Эрих'];
export const FEMALE = ['Адельхайд', 'Берта', 'Гизела', 'Грета', 'Хильда', 'Ирмгард', 'Катарина', 'Клара', 'Линда', 'Матильда', 'Оттилия', 'Роза', 'Урсула', 'Фрида', 'Эльза', 'Эмма', 'Агнесса', 'Беатриса', 'Луиза', 'Марта', 'Анна', 'Доротея', 'Вальбурга', 'Гертруда', 'Ида', 'Кунигунда', 'Лизбет', 'Магда', 'Рената', 'Сабина', 'Теа', 'Юдит'];
export const FAMILY = ['Кестлер', 'Браун', 'Вайс', 'Фогель', 'Линднер', 'Хольц', 'Штайн', 'Бергер', 'Краузе', 'Кёлер', 'Ланг', 'Рихтер', 'Зайлер', 'Майер', 'Вебер', 'Цвайг', 'Дорн', 'Рот', 'Альтман', 'Хагель', 'Эккерт', 'Вольф', 'Адлер', 'Бауэр', 'Гросс', 'Кляйн', 'Нойман', 'Пфайфер', 'Раух', 'Зоммер', 'Винтер', 'Тиль', 'Ульм', 'Фукс', 'Хаас', 'Шефер', 'Эберт', 'Юнг', 'Клее', 'Мюльбах', 'Обер', 'Реген', 'Шторм', 'Бирке', 'Эрле', 'Гартен'];
/** Ремёсла: кто живёт в доме. gen — «дом кого», w — как часто встречается, zone — где селятся. */
export const TRADES = {
  baker: { name: 'пекарь', gen: 'пекаря', w: 3, sign: 'pretzel', shop: true },
  weaver: { name: 'ткач', gen: 'ткача', w: 3, sign: 'spindle' },
  potter: { name: 'гончар', gen: 'гончара', w: 3, sign: 'pot' },
  carpenter: { name: 'плотник', gen: 'плотника', w: 3, sign: 'saw' },
  cobbler: { name: 'сапожник', gen: 'сапожника', w: 3, sign: 'boot' },
  tailor: { name: 'портной', gen: 'портного', w: 2, sign: 'scissors', shop: true },
  herbalist: { name: 'травник', gen: 'травника', w: 2, sign: 'mortar', shop: true },
  butcher: { name: 'мясник', gen: 'мясника', w: 2, sign: 'ham', shop: true },
  scribe: { name: 'писарь', gen: 'писаря', w: 2, sign: 'book' },
  chandler: { name: 'свечник', gen: 'свечника', w: 2, sign: 'candle', shop: true },
  cooper: { name: 'бочар', gen: 'бочара', w: 2, sign: 'barrel' },
  fletcher: { name: 'лучный мастер', gen: 'лучного мастера', w: 1.5, sign: 'bow' },
  guard: { name: 'стражник', gen: 'стражника', w: 5 },
  merchant: { name: 'купец', gen: 'купца', w: 3, sign: 'scales', rich: true, shop: true },
  jeweler: { name: 'ювелир', gen: 'ювелира', w: 1, sign: 'ring', rich: true, shop: true },
  mason: { name: 'каменщик', gen: 'каменщика', w: 3 },
  laborer: { name: 'подёнщик', gen: 'подёнщика', w: 8, poor: true },
  washer: { name: 'прачка', gen: 'прачки', w: 2, poor: true, female: true },
  fisher: { name: 'рыбак', gen: 'рыбака', w: 3, poor: true },
  carter: { name: 'возчик', gen: 'возчика', w: 3 },
  widow: { name: 'вдова', gen: 'вдовы', w: 2, female: true },
  knight: { name: 'рыцарь', gen: 'рыцаря', w: 2, rich: true, sign: 'shield' },
  teacher: { name: 'учитель', gen: 'учителя', w: 1.5 },
  gardener: { name: 'садовник', gen: 'садовника', w: 2 },
  innkeeper: { name: 'трактирщик', gen: 'трактирщика', w: 0, sign: 'deer' },
  mayor: { name: 'бургомистр', gen: 'бургомистра', w: 0, sign: 'crown' },
  sergeant: { name: 'сержант стражи', gen: 'стражи', w: 0, sign: 'shield' },
  smith: { name: 'кузнец', gen: 'кузнеца', w: 0, sign: 'anvil' },
  farmer: { name: 'фермер', gen: 'фермера', w: 0 },
  // гильдии авантюристов
  guildhead: { name: 'глава гильдии', gen: 'главы гильдии', w: 0 }, registrar: { name: 'регистратор', gen: 'регистратора', w: 0 }, appraiser: { name: 'скупщик', gen: 'скупщика', w: 0 }, guildcook: { name: 'повар гильдии', gen: 'повара гильдии', w: 0 }, adventurer: { name: 'авантюрист', gen: 'авантюриста', w: 0 },
  // ремёсла других королевств; like — на какое похожи делом, обстановкой и одеждой
  bladesmith: { name: 'оружейник', gen: 'оружейника', w: 0, sign: 'anvil', shop: true, like: 'smith' }, armorer: { name: 'бронник', gen: 'бронника', w: 0, sign: 'shield', shop: true, like: 'smith' }, miner: { name: 'рудокоп', gen: 'рудокопа', w: 0, sign: 'pick', like: 'mason' }, carver: { name: 'резчик', gen: 'резчика', w: 0, sign: 'saw', like: 'carpenter' }, furrier: { name: 'скорняк', gen: 'скорняка', w: 0, sign: 'pelt', shop: true, like: 'tailor' }, trapper: { name: 'охотник', gen: 'охотника', w: 0, sign: 'bow', like: 'fletcher' }, brewer: { name: 'медовар', gen: 'медовара', w: 0, sign: 'mug', shop: true, like: 'cooper' }, skald: { name: 'скальд', gen: 'скальда', w: 0, sign: 'lute', like: 'teacher', rich: true },
  captain: { name: 'капитан', gen: 'капитана', w: 0, sign: 'anchor', rich: true, like: 'merchant' }, sailor: { name: 'матрос', gen: 'матроса', w: 0, poor: true, like: 'laborer' }, shipwright: { name: 'корабел', gen: 'корабела', w: 0, sign: 'saw', like: 'carpenter' }, glassblower: { name: 'стеклодув', gen: 'стеклодува', w: 0, sign: 'pot', shop: true, like: 'potter' }, banker: { name: 'меняла', gen: 'менялы', w: 0, sign: 'scales', rich: true, shop: true, like: 'merchant' }, vintner: { name: 'винодел', gen: 'винодела', w: 0, sign: 'mug', shop: true, like: 'cooper' }, netmaker: { name: 'сетевязчик', gen: 'сетевязчика', w: 0, sign: 'fish', like: 'weaver' }, painter: { name: 'живописец', gen: 'живописца', w: 0, sign: 'book', like: 'scribe' }, singer: { name: 'певец', gen: 'певца', w: 0, sign: 'lute', like: 'teacher' },
  spicer: { name: 'торговец пряностями', gen: 'торговца пряностями', w: 0, sign: 'mortar', shop: true, rich: true, like: 'herbalist' }, rugmaker: { name: 'ковровщик', gen: 'ковровщика', w: 0, sign: 'spindle', shop: true, like: 'weaver' }, astronomer: { name: 'звездочёт', gen: 'звездочёта', w: 0, sign: 'star', rich: true, like: 'scribe' }, perfumer: { name: 'благовонник', gen: 'благовонника', w: 0, sign: 'pot', shop: true, like: 'herbalist' }, cameleer: { name: 'караванщик', gen: 'караванщика', w: 0, like: 'carter' }, dyer: { name: 'красильщик', gen: 'красильщика', w: 0, sign: 'pot', like: 'tailor' }, coppersmith: { name: 'медник', gen: 'медника', w: 0, sign: 'anvil', shop: true, like: 'smith' }, healer: { name: 'лекарь', gen: 'лекаря', w: 0, sign: 'mortar', rich: true, like: 'herbalist' },
  bowyer: { name: 'мастер луков', gen: 'мастера луков', w: 0, sign: 'bow', shop: true, like: 'fletcher' }, beekeeper: { name: 'бортник', gen: 'бортника', w: 0, sign: 'bee', shop: true, like: 'chandler' }, forester: { name: 'лесничий', gen: 'лесничего', w: 0, sign: 'leaf', like: 'gardener' }, wildherb: { name: 'знахарь', gen: 'знахаря', w: 0, sign: 'leaf', shop: true, like: 'herbalist' }, basketer: { name: 'корзинщик', gen: 'корзинщика', w: 0, sign: 'spindle', like: 'weaver' }, bard: { name: 'сказитель', gen: 'сказителя', w: 0, sign: 'lute', like: 'teacher' },
};
/** На какое ремесло Эстерхолда похоже это. */
export const like = (t) => TRADES[t]?.like || t;
/** Мастера, к которым днём заходят прямо в мастерскую. */
const CRAFT = new Set('weaver potter carpenter cobbler scribe cooper fletcher carver netmaker painter dyer healer basketer shipwright smith'.split(' '));
/** Куда днём входят без стука: лавка, мастерская или ничего. */
export const openTo = (t) => (!t ? '' : TRADES[t]?.shop ? 'лавка' : CRAFT.has(t) || CRAFT.has(like(t)) ? 'мастерская' : '');
export const LANES = ['Кузнечный ряд', 'Ткацкая', 'Гончарная', 'Соборная', 'Липовая', 'Колодезная', 'Рыбная', 'Свечной переулок', 'Кошачий переулок', 'Медовая', 'Хлебная', 'Бочарная', 'Старая Стенная', 'Голубиная', 'Садовая', 'Каретная', 'Тихий переулок', 'Лучная'];
