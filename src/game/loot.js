import { ITEMS } from './items.js';
import { make } from './bag.js';
import { TEXTS } from '../world/texts.js';
import { like } from '../world/names.js';
import { nameIn } from '../core/ru.js';

// Что лежит в сундуках, шкафах, буфетах, ящиках и бочках: по ремеслу хозяина, достатку и стране.
// Запись «bread1-3» — от одного до трёх караваев.

export const CELLS = { chest: 16, wardrobe: 12, cupboard: 12, crate: 8, barrel: 4, sack: 4 };
const GOODS = {
  baker: 'flour2-5 bun2-6 bread1-3 salt1-2 honey0-1 ginger0-4', weaver: 'wool3-8 cloth1-4 thread1-4 shears', potter: 'bowl1-3 mug1-3 pot1-2', carpenter: 'saw nails6-16 hammer axe', cobbler: 'leather2-5 boots thread1-3 nails4-10', tailor: 'cloth2-5 thread2-5 shears shawl hat gloves', herbalist: 'herbs3-7 potion0-2 tonic0-2 mushroom1-4 honey bowl', butcher: 'sausage1-3 ham0-1 salt1-3 knife', scribe: 'quill1-4 ink1-3 letter book', chandler: 'candle4-10 wax2-6 soap1-4 honey1-2', cooper: 'nails6-16 axe saw ale0-2', fletcher: 'arrows2-4 bow0-1 knife thread', guard: 'dagger0-1 bread1-2 ale0-2 dice gloves',
  merchant: 'coins20-70 spice1-4 cloth2-4 ink goblet0-1 salt1-3', jeweler: 'ring1-2 beads1-3 brooch0-2 necklace0-1 goldring0-1 ruby0-1 sapphire0-1 emerald0-1', mason: 'hammer pick gloves rope', laborer: 'bread rope gloves carrot1-4', washer: 'soap2-5 cloth1-3 thread', fisher: 'dryfish2-6 rod salt1-2 rope', carter: 'rope1-2 shoe2-4 leather1-2 apple2-5', widow: 'shawl thread1-2 candle1-3 letter', knight: 'sword0-1 shield0-1 coins15-50 wine1-2 gloves goblet', teacher: 'book quill1-3 ink1-2 apple1-3', gardener: 'seeds3-8 carrot2-5 turnip1-4 shears', innkeeper: 'mug2-5 wine1-3 ale2-4 ham cheese1-2 coins10-40', mayor: 'coins30-80 letter wine1-2 ink quill goblet', sergeant: 'coins8-30 dagger letter ale1-2 dice', smith: 'ingot2-5 nails8-20 shoe2-5 hammer coal3-8 whet', farmer: 'seeds3-8 carrot2-6 cabbage1-3 onion2-5 egg3-8 cheese',
};
const OWN = 'shawl hat gloves boots cloth1-2 candle1-3 comb mirror soap thread coins2-14 coins1-6 dice pipe letter beads bell', KID = 'doll horse bell ginger1-3 nuts1-3', RICH = 'coins15-55 ring beads brooch necklace goldring goblet stick fur wine book mirror', KITCHEN = 'bread1-2 cheese bun1-3 egg2-6 carrot1-4 onion1-4 cabbage apple1-5 pear1-3 honey milk juice salt spice bowl1-3 mug1-3 spoon1-3 pot sausage pie', CLOTHES = 'shawl1-2 hat gloves boots cloth1-3 fur soap comb coins3-16 brooch candle1-2';
const CRATE = 'apple3-8 carrot3-8 turnip2-6 cabbage1-3 nails4-14 rope candle2-6 cloth1-3 wool1-4 pot leather1-3', BARREL = 'dryfish3-7 apple4-10 flour2-5 salt2-4 onion3-8 nuts3-8', SACK = 'flour2-5 turnip3-8 onion3-8 wool2-6 seeds4-10 coal3-8 nuts4-10';
const LAND = ['ale cheese apple2-5 ginger1-3 sausage', 'fur mead1-2 dryfish1-3 ham ingot1-2', 'mushroom1-3 berries2-5 herbs2-4 honey nuts2-5', 'dates2-6 spice1-2 beads grapes1-3 cloth', 'wine1-2 grapes1-3 dryfish1-3 juice salt1-2'];
const PLACE = { barracks: 'dagger bread1-2 ale1-2 dice gloves coins2-12 letter boots sausage whet', tavern: 'coins2-16 letter bread cloth1-2 dice boots comb wine book', hall: 'ink1-2 quill1-3 letter book coins5-25 candle1-3', royal: 'goldring necklace ruby sapphire emerald goblet fur1-2 coins40-120 wine1-2 mirror brooch', throne: 'goblet1-2 wine1-2 coins20-60 fur book', cathedral: 'candle3-8 goblet book wax1-4 herbs1-3', library: 'book quill1-3 ink1-2 candle1-3 letter', smithy: 'ingot2-6 coal3-8 nails6-18 hammer shoe2-5 whet', stable: 'shoe2-6 rope1-2 leather1-3 carrot2-6 apple2-6 comb' };
const rows = new Map(), parse = (s) => { let L = rows.get(s); if (!L) rows.set(s, (L = s.split(' ').map((q) => { const m = /^([a-z]+?)(?:(\d+)(?:-(\d+))?)?$/.exec(q); return [m[1], +(m[2] ?? 1), +(m[3] ?? m[2] ?? 1)]; }))); return L; };

const g = (p, m, f) => (p.female ? f : m), N = (p, c = 0) => nameIn(p.name, p.female, c);
/** Письма: A пишет к B. */
const LETTERS = [
  (A, B) => `${N(B)}, приходи вечером к колодцу, есть разговор. Дома не говори: стены тонкие, а соседи любопытные. Должок верну до холодов, слово держу.\n\n${N(A)}`,
  (A, B, r) => `${N(B)}! Напоминаю о ${r.pick(['двух серебряных', 'трёх серебряных', 'пятнадцати бронзовых', 'целой золотой'])}, что за тобой. Ты ${g(B, 'обещал', 'обещала')} отдать ещё до ярмарки. Ссориться не хочу, но и дарить не ${g(A, 'собирался', 'собиралась')}.\n\n${N(A)}`,
  (A, B) => `Дорог${g(B, 'ой', 'ая')} ${N(B)}, вижу тебя почти каждый день, а сказать не решаюсь — вот, пишу. Если письмо тебе в тягость, просто сожги. Если нет — повяжи на ставень ленту. Любую.\n\n${N(A)}`,
  (A, B, r) => `${N(B)}, пишу с дороги. Повозка цела, товар цел, один я простужен. Хлеб здесь ${r.pick(['кислый', 'пресный', 'чёрствый'])}, а люди ничего. Береги дом и не пускай на порог торговца в синей шапке: он не тот, за кого себя выдаёт.\n\n${N(A)}`,
  (A, B) => `${N(B)}, спасибо тебе за тот вечер, когда ты ${g(B, 'сидел', 'сидела')} со мной и ${g(B, 'слушал', 'слушала')}. Я ${g(A, 'собирался', 'собиралась')} бросить всё и уехать. Теперь не поеду.\n\n${N(A)}`,
  (A, B, r) => `Как печь праздничный пирог — для ${N(B, 1)}.\n\nМуки три горсти, яиц ${r.pick(['два', 'три', 'четыре'])}, масла с кулак. Мясо руби, а не режь. Лук клади не жалея. И главное: не открывай печь раньше времени, сколько бы ни хотелось.\n\n${N(A)}`,
  (A, B) => `${N(B)}, больше не бери у меня инструмент без спроса. Я весь день ${g(A, 'искал', 'искала')} и ${g(A, 'ругался', 'ругалась')} на детей, а им было обидно. Заходи, посидим, но инструмент верни.\n\n${N(A)}`,
  (A, B, r) => `Памятка. Купить: соль, нитки, свечи. Починить ставень. Поговорить с ${N(A, 4)} — ${r.pick(['откладывать дальше некуда', 'только спокойно', 'и не забыть, о чём'])}. Не давать взаймы. Никому. Даже если очень просят.`,
  (A, B) => `${N(B)}, если со мной что случится: инструмент отдай ${N(A, 2)}, деньги — на крышу, а кошку пусть возьмёт тот, кого она выберет сама. Плакать не надо, петь можно.`,
  (A, B, r) => `${N(B)}, я ${g(A, 'видел', 'видела')}, что было на рынке, и никому не ${g(A, 'сказал', 'сказала')}. Но если повторится — пойду к сержанту. Ты ${g(B, 'добрый человек', 'добрая душа')}, не порть себе жизнь из-за ${r.pick(['пары монет', 'чужого кошелька', 'глупости'])}.\n\n${N(A)}`,
];
const DOODLE = ['Рисунок углём: огромный дракон ест башню. Внизу подпись: «Башня плохая, она первая начала».', 'Каракули. На одной стороне нарисована лошадь с шестью ногами, на другой — та же лошадь, но довольная.', 'Кривые буквы: «Я не брал пряник. Пряник сам».', 'Нарисованы мама, папа и кто-то большой в короне. Подпись: «Это я, когда вырасту».'];

/** Собрать содержимое. c — { trade, rich, up, folk, land, id, all }, r — генератор случайных чисел. */
export function loot(kind, c, r) {
  const n = CELLS[kind], L = [], left = () => n - L.length, letter = () => { const kids = c.folk.filter((p) => p.age < 12), B = c.folk.filter((p) => p.age >= 15); if (kids.length && r.chance(0.35)) return { id: 'letter', n: 1, t: 'Детский листок', b: r.pick(DOODLE) }; const b = B.length ? r.pick(B) : r.pick(c.all), A = c.all.filter((p) => p !== b && p.age >= 16 && p.house !== b.house), a = r.pick(A), i = r.int(0, LETTERS.length - 1); return { id: 'letter', n: 1, t: i === 5 ? 'Старый рецепт' : i === 7 ? 'Памятка' : `Письмо к ${N(b, 2)}`, b: LETTERS[i](a, b, r) }; };
  const push = (id, k) => { if (id === 'letter') { if (left() > 0) L.push(letter()); return; } if (id === 'book') { const q = r.pick(TEXTS.book); if (left() > 0) L.push({ id, n: 1, t: q.t, b: q.b, c: r.int(0, 4) }); return; } const st = ITEMS[id]?.st || 1; for (; k > 0 && left() > 0; k -= st) L.push(make(id, Math.min(k, st))); };
  const some = (s, k) => { for (const [id, a, b] of r.shuffle(parse(s).slice()).slice(0, k)) push(id, r.int(a, b)); }, t = like(c.trade), rich = c.rich ?? 0.4, extra = LAND[c.land] || LAND[0], shop = GOODS[t], place = PLACE[c.id];
  switch (kind) {
    case 'chest': if (place) { some(place, r.int(2, 4)); if (r.chance(0.4)) some(OWN, 1); } else { if (shop && (!c.up || r.chance(0.3))) some(shop, r.int(2, 4)); if (c.up || !shop) some(OWN, r.int(2, 4)); if (rich > 0.55) some(RICH, r.int(1, 2)); if (c.folk.some((p) => p.age < 13) && r.chance(0.6)) some(KID, r.int(1, 2)); } if (r.chance(0.35)) some(extra, 1); break;
    case 'wardrobe': some(CLOTHES, r.int(3, 5)); if (rich > 0.6 || c.id === 'royal') some(c.id === 'royal' ? PLACE.royal : RICH, r.int(1, 3)); break;
    case 'cupboard': some(KITCHEN, r.int(4, 7)); if (r.chance(0.7)) some(extra, r.int(1, 2)); break;
    case 'crate': some(shop && r.chance(0.55) ? shop : place && r.chance(0.6) ? place : CRATE, r.int(1, 3)); break;
    case 'barrel': some(r.chance(0.3) ? extra : BARREL, r.int(1, 2)); break; default: some(SACK, 1);
  }
  if (!L.length && kind !== 'chest') some(kind === 'sack' ? SACK : CRATE, 1); while (L.length < n) L.push(null); return L;
}
