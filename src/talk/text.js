// Понимание написанного: приводит любую фразу к простому виду — без регистра, опечаток, сленга и чужой раскладки.
import { GOLD, SILVER } from '../game/money.js';

const LAT = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`", RUS = 'йцукенгшщзхъфывапролджэячсмитьбюё', LAY = new Map([...LAT].map((c, i) => [c, RUS[i]]));
const TR = [['shch', 'щ'], ['sch', 'щ'], ['zh', 'ж'], ['kh', 'х'], ['ch', 'ч'], ['sh', 'ш'], ['ts', 'ц'], ['ya', 'я'], ['ja', 'я'], ['yu', 'ю'], ['ju', 'ю'], ['yo', 'е'], ['jo', 'е'], ['ye', 'е'], ['je', 'е'], ['iy', 'ий'], ['yy', 'ый'], ['a', 'а'], ['b', 'б'], ['v', 'в'], ['w', 'в'], ['g', 'г'], ['d', 'д'], ['e', 'е'], ['z', 'з'], ['i', 'и'], ['j', 'й'], ['k', 'к'], ['l', 'л'], ['m', 'м'], ['n', 'н'], ['o', 'о'], ['p', 'п'], ['r', 'р'], ['s', 'с'], ['t', 'т'], ['u', 'у'], ['f', 'ф'], ['h', 'х'], ['c', 'ц'], ['q', 'к'], ['x', 'кс'], ["'", 'ь']];
/** «ghbdtn» → «привет»: русское слово, набранное в английской раскладке. */
const relay = (s) => [...s].map((c) => LAY.get(c) || c).join('');
/** «privet» → «привет». */
const cyr = (s) => { let o = ''; for (let i = 0; i < s.length;) { if (s[i] === 'y') { const nx = s[i + 1], two = nx && TR.find((t) => t[0] === 'y' + nx); if (two) { o += two[1]; i += 2; continue; } o += /[аеиоуыэюя]$/.test(o) ? 'й' : 'ы'; i++; continue; } const t = TR.find((q) => s.startsWith(q[0], i)); if (t) { o += t[1]; i += t[0].length; } else o += s[i++]; } return o; };

/** Значки и улыбки словами, которые понимает разбор. */
const EMO = [[/[\u{1F602}\u{1F923}]/gu, ' хаха '], [/[\u{1F600}-\u{1F606}\u{1F609}-\u{1F60B}\u{1F642}\u{1F643}\u{1F60E}\u{1F607}\u263A]|(?:^|\s)[:;=]-?[)D]+|\){2,}/gu, ' смайл '], [/[\u{1F60D}\u{1F970}\u{1F618}\u{1F617}\u{1F619}\u{1F61A}\u{1F48B}\u{1F495}-\u{1F49E}\u2764\u{1F496}]\uFE0F?/gu, ' сердечко '], [/[\u{1F620}\u{1F621}\u{1F92C}\u{1F47F}\u{1F624}]/gu, ' злюсь '], [/[\u{1F622}\u{1F62D}\u{1F61E}\u{1F614}\u{1F641}\u{1F625}\u2639]\uFE0F?|(?:^|\s)[:;=]-?\(+|\({2,}/gu, ' грущу '], [/[\u{1F44B}]/gu, ' привет '], [/[\u{1F44D}\u{1F44C}\u{1F91D}]/gu, ' хорошо '], [/[\u{1F44E}]/gu, ' плохо '], [/[\u{1F64F}]/gu, ' пожалуйста '], [/[\u{1F914}]/gu, ' хм ']];
const SIGN = { '+': ' плюс ', '*': ' умножить на ', x: ' умножить на ', 'х': ' умножить на ', '×': ' умножить на ', '/': ' разделить на ', '÷': ' разделить на ' };
/** Самые обычные английские фразы. */
const ENG = [['how are you|how r u|how are u|whats? up|sup', 'как дела'], ['what ?i?s your name|your name', 'как тебя зовут'], ['who are you|who r u', 'кто ты'], ['what are you doing|what r u doing', 'что ты делаешь'], ['where are you from', 'откуда ты'], ['how old are you', 'сколько тебе лет'], ['good (?:morning|day|evening)|hello|hey|hi', 'привет'], ['good ?bye|bye|see you', 'пока'], ['thank you|thanks|thx|ty', 'спасибо'], ['i love you|love you', 'я тебя люблю'], ['sorry', 'прости'], ['please|pls|plz', 'пожалуйста'], ['yes|yeah|yep|yea', 'да'], ['no|nope', 'нет'], ['ok|okay|okey', 'хорошо'], ['help me|help', 'помоги'], ['follow me|come with me', 'пойдем со мной'], ['where is', 'где'], ['good|nice|cool|wow', 'круто'], ['lol|lmao|haha+', 'хаха'], ['gg|wp|gg wp', 'хорошо сказано'], ['noob|nub|idiot|stupid', 'дурак'], ['game over', 'конец'], ['quest', 'квест'], ['my name is|i am|i m|im', 'меня зовут'], ['give me', 'дай мне'], ['money', 'денег'], ['king', 'король'], ['sword', 'меч'], ['what', 'что'], ['why', 'почему']].map(([k, v]) => [new RegExp(`(^|[^a-z])(?:${k})(?![a-z])`, 'g'), v]);
/** Сленг, сокращения и просторечие. */
const SLANG = new Map(Object.entries({
  'что': 'че чо чё шо што чето чот чта', 'что-то': '', 'сейчас': 'щас ща щяс счас сичас шас', 'привет': 'прив приветик приветики приветос приветствую здаров здарова здорова здорово дарова даров драсте драсьте здрасте здрасьте здрасти ку хай хей хелло хеллоу хало салам салют салам алейкум здравия хаюшки приветули прифки', 'спасибо': 'спс спасиб спасибки пасиб пасибо пасибки сяп сенкс сенк сэнкс благодарствую', 'пожалуйста': 'пж плз пжл пжлст пожалуста пжалста пжалуйста пожайлуста пожалста пожалусто', 'нормально': 'норм нормас нормал', 'хорошо': 'ок окей океюшки оке кк окай хор хорош', 'пойдем': 'го гоу погнали погнал айда пошли пошлите пойдемте идем идемте', 'кстати': 'кст', 'может': 'мб мож', 'тебя': 'тя', 'сколько': 'скок скока скоко скольк', 'вообще': 'ваще ваще воще вобще ваапще', 'когда': 'када кагда', 'хочешь': 'хош хочеш', 'друг': 'бро братан братиш братишка братик брат братка братуха чувак кореш корефан дружище дружок дружбан', 'ладно': 'лан ладн лады', 'хаха': 'лол кек ахах ахаха хах хахах хахаха хахахах ахахах ахахаха хех хехе хехех хихи хихихи хи-хи ржу ору рофл ржака ржунимагу ахаха ахахахаха хахахаха', 'деньги': 'бабки бабло лавэ лаве деньжата деньжат', 'денег': 'бабла бабок', 'есть': 'жрать хавать кушать', 'еда': 'хавчик жратва', 'еды': 'хавчика жратвы', 'сегодня': 'седня сеня сегодн сёдня', 'тебе': 'тебь', 'человек': 'чел челик', 'почему': 'почиму пачиму пачему почемк', 'как': 'каг', 'дела': 'делишки деля дила', 'делаешь': 'делаеш делаишь делаиш', 'где': 'гдэ гдеэ', 'меня': 'мя', 'понятно': 'понял поняла ясно ясненько понятненько панятна пон ясн', 'короче': 'кароч кароче корочь', 'круто': 'крут круть клево клёво супер зачет зачёт топ кул вау ого офигенно офигеть обалдеть отпад', 'дурак': 'дурень лох лошара дебил идиот придурок тупица кретин болван балбес лузер дно чмо урод уродина мудак мразь тварь скотина сволочь гад гнида подонок отстой', 'дура': 'дурочка идиотка стерва дебилка уродка', 'работа': 'работка', 'наверное': 'наверн наверно', 'нет': 'неа не-а нетушки нее неее ноу нит', 'да': 'ага угу дыа ес йес дап дааа ага-ага', 'пока': 'покеда покедова покасики чао бай бб пока-пока', 'никого': 'никаво', 'его': 'ево', 'кого': 'каво', 'незнаю': '', 'не знаю': 'хз незнаю незн фиг', 'вы': '', 'если': 'есле', 'что ли': 'штоли чтоли чтоль', 'покажи': 'покаж', 'спокойной ночи': 'споки спокушки', 'секунду': 'сек', 'минуту': 'мин минутку', 'девушка': 'девушк телка телочка', 'парень': 'пацан', 'черт': 'блин блять бля капец пипец пиздец', 'умри': 'сдохни здохни', 'уйди': 'отвали отвянь отстань проваливай вали катись сгинь', 'замолчи': 'заткнись умолкни завали заткнитесь', 'квест': 'квестик квесты квестов квеста миссия миссию', 'имя': 'ник никнейм', 'таверна': 'таверну', 'очень': 'оч', 'обещаю': 'отвечаю клянусь', 'правда': 'правд серьезно серьёзно реально рили', 'прости': 'сори сорри сорян пардон звиняй извини извините простите извеняюсь извиняюсь извиняй', 'точно': 'точняк', 'много': 'дофига дохрена', 'еще': 'исчо ищо ишо', 'хотя бы': 'хотяб', 'отлично': 'збс найс зашибись заебись ништяк ништячок балдеж кайф кайфово огонек изи бомбезно', 'очень круто': 'имба имбово шик пушка бомба чотко четко гуд топово топчик крутяк круть-круть', 'хорошая игра': 'гг', 'молодец': 'красава красавчег молоток малаца', 'не за что': 'нзч незачто', 'короче говоря': 'крч', 'ничего себе': 'жесть жестко фига нифига офигеть нихуясе ниче-себе', 'друг мой': 'бротишка броу', 'фотографию': 'фотка фотки фоточку', 'сюда': 'сюды', 'ничего': 'ничо ниче ничё нечего', 'какой': 'какои', 'зовут': 'завут',
}).flatMap(([k, v]) => (v ? v.split(' ').map((w) => [w.replace(/ё/g, 'е'), k]) : [])));
/** Крепкие слова: сами их не повторяем, но понимаем, что герой ругается. */
const FOUL = /^(?:(?:на|по|о|за|до|ни|от|вы|ебо|дол)?ху[йеиюя][а-я]*|(?:на|по|за|вы|до|от|съ|у|разъ|въ|объ|недо|долбо)?[еи]б(?:а|у|е|и|л|н|о|т|с|ись|ать|анн|уч)[а-я]*|пизд[а-я]*|[а-я]{0,4}пизд[а-я]*|бля[а-я]{0,4}|сук[аиуо][а-я]{0,3}|муд[аио][а-я]*|пид[оа]?р[а-я]*|гандон[а-я]*|шлюх[а-я]*|залуп[а-я]*|дроч[а-я]*|жоп[а-я]*|говн[а-я]*|срать|сран[а-я]*|херн?[а-я]*|нахер|похер)$/;

/** Основа слова: отрезает окончания. Грубо, зато быстро и одинаково для всех слов. */
const END = 'иями ями ами иях ях ах ого его ому ему ыми ими ейте йте ешь ишь ете ите ают яют уют ует ает яет еют еет или ыли ала яла ила ыла ело али яли ать ять ить еть уть ыть ла ло ли ую юю ая яя ою ею ое ее ые ие ой ей ый ий ом ем им ым их ых ов ев ам ям ию ью ия ья ье ии ет ит ут ют ат ят ал ял ил ел ен ан ы и а я о е у ю ь й л м'.split(' ').sort((a, b) => b.length - a.length);
export function stem(w) { if (w.length < 4) return w; let s = w.replace(/(?:ся|сь)$/, ''); for (const e of END) if (s.length - e.length >= 3 && s.endsWith(e)) { s = s.slice(0, -e.length); break; } return s.replace(/нн$/, 'н'); }

/** Расстояние с перестановками: сколько опечаток отделяет слова. Больше lim не считает. */
export function dist(a, b, lim = 2) {
  const n = a.length, m = b.length; if (Math.abs(n - m) > lim) return lim + 1; let p2 = null, p = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) { const c = [i]; let best = i; for (let j = 1; j <= m; j++) { const k = a[i - 1] === b[j - 1] ? 0 : 1; let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + k); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1); c.push(v); if (v < best) best = v; } if (best > lim) return lim + 1; p2 = p; p = c; } return p[m];
}

/** Слова, которые игра знает. Наполняется из всех её текстов, поэтому растёт вместе с миром. */
export class Vocab {
  constructor() { this.W = new Map(); this.S = new Set(); this.by = new Map(); this.memo = new Map(); this.pre = new Set(); }
  /** Начала слов из образцов: «подвинь*» узнаёт «подвиньтесь». */
  stems(L) { for (const w of L) this.pre.add(w); return this; }
  add(text, k = 1) { for (const w of String(text).toLowerCase().replace(/ё/g, 'е').split(/[^а-я]+/)) { if (w.length < 2) continue; const c = this.W.get(w); this.W.set(w, (c || 0) + k); if (c) continue; this.S.add(stem(w)); if (w.length > 3) { let L = this.by.get(w.length); if (!L) this.by.set(w.length, L = []); L.push(w); } } this.memo.clear(); return this; }
  known(w) { if (this.W.has(w) || (w.length > 3 && this.S.has(stem(w)))) return true; for (let n = Math.min(w.length, 14); n > 3; n--) if (this.pre.has(w.slice(0, n))) return true; return false; }
  /** Самое похожее известное слово или то же самое, если похожих нет. */
  fix(w) {
    if (w.length < 4 || this.known(w)) return w; const m = this.memo.get(w); if (m) return m; const lim = w.length > 8 ? 2 : 1; let best = w, bs = 1e9;
    for (let l = w.length - lim; l <= w.length + lim; l++) for (const q of this.by.get(l) || []) { if (q[0] !== w[0] && q[1] !== w[1] && q[0] !== w[1]) continue; const d = dist(w, q, lim); if (d > lim) continue; const s = d * 10 - Math.min(6, Math.log2(this.W.get(q) + 1)) + (q[0] === w[0] ? 0 : 4) + (stem(q) === stem(w) ? -2 : 0); if (s < bs) { bs = s; best = q; } } this.memo.set(w, best); return best;
  }
}

/**
 * Разобранная фраза: s — слова через пробел, предложения отделены чертой: « | привет | как дела | »;
 * w — слова, q — это вопрос, ex — восклицание, loud — крик, foul — брань, raw — как написал игрок.
 */
export function parse(raw, V) {
  raw = String(raw || '').slice(0, 400); let t = raw.toLowerCase().replace(/ё/g, 'е'); for (const [r, w] of EMO) t = t.replace(r, w + '. ');
  if (/[a-z]{2}/.test(t)) { const e = t.replace(/['’]/g, ' '); let k = e; for (const [r, w] of ENG) k = k.replace(r, '$1' + w); if (k !== e) t = k; }
  const lat = (t.match(/[a-z]/g) || []).length, rus = (t.match(/[а-я]/g) || []).length;
  if (lat > 2 && lat > rus * 2) { const a = relay(t), b = cyr(t), k = (s) => { const L = s.split(/[^а-я]+/).filter((w) => w.length > 1); return L.length ? L.filter((w) => SLANG.has(w) || V.known(w) || V.fix(w) !== w).length / L.length : 0; }, ka = k(a), kb = k(b); if (Math.max(ka, kb) >= 0.34) t = ka >= kb ? a : b; }
  const sum = /=|сколько|посчита|реши|^[\d\s+\-*/x×÷:().,?!]+$/.test(t); t = t.replace(/(\d)\s*([+*/xх×÷])\s*(?=\d)/g, (m, a, o) => a + SIGN[o]); if (sum) t = t.replace(/(\d)\s*[-–—−]\s*(?=\d)/g, '$1 минус ').replace(/(\d)\s*:\s*(?=\d)/g, '$1 разделить на '); t = t.replace(/=/g, ' ');
  const marks = t.replace(/([?!.;…\n]+)/g, ' $1 ').replace(/(\d) *[.,] *(\d)/g, '$1$2'), out = [], w = []; const caps = new Set([...raw.matchAll(/(?<=[а-яёa-z,] )[А-ЯЁ][а-яё]{2,}/g)].map((m) => m[0].toLowerCase().replace(/ё/g, 'е'))); let foul = 0, q = /\?/.test(t), ex = (raw.match(/!/g) || []).length;
  for (let x of marks.split(/\s+/)) {
    if (!x) continue; if (/^[?!.;…]+$/.test(x)) { if (out.length && !out[out.length - 1].endsWith('|')) out.push(/\?/.test(x) ? '?|' : '|'); continue; }
    const cut = /[,:—–-]$/.test(x) && x.length > 1; x = x.replace(/^[^а-яa-z0-9]+|[^а-яa-z0-9]+$/g, ''); if (!x) continue;
    for (let y of x.split(/[^а-яa-z0-9-]+/)) {
      if (!y || /^(?:когда|где|как|куда)-(?:нибудь|либо|то)$/.test(y)) continue; if (FOUL.test(y)) foul++; y = y.replace(/([а-я])\1{2,}/g, '$1'); let z = SLANG.get(y); if (z === undefined && /-/.test(y) && !/\d/.test(y)) { const k = y.replace(/-(то|нибудь|либо|ка|таки)$/, (m, e) => (e === 'ка' ? '' : m)); z = SLANG.get(k) ?? (V.known(k) ? k : k.replace(/-/g, ' ')); } if (z === undefined) { z = y; if (/^[а-я]{4,}$/.test(y) && !FOUL.test(y) && !caps.has(y)) { z = V.fix(y); const s = SLANG.get(z); if (s) z = s; } }
      for (const k of z.split(' ')) { out.push(k); w.push(k); }
    }
    if (cut) out.push(',');
  }
  let end = '|'; while (out.length && out[out.length - 1].endsWith('|')) end = out.pop(); const s = ' | ' + out.filter((x) => x !== ',').join(' ') + ` ${end} `, up = raw.replace(/[^А-ЯA-ZЁа-яa-zё]/g, '');
  return { raw, s: s.replace(/ (?:\| ){2,}/g, ' | '), w, q, ex, foul, loud: up.length > 5 && up === up.toUpperCase(), n: w.length };
}

/**
 * Маленький язык образцов. Слова через пробел; «*» в конце — любое окончание, отдельно — любое слово; «~» — до трёх любых слов;
 * «_» — весь хвост до конца; «^» и «$» — края предложения, «$?» — конец вопроса; «#» — число; (а/б в) — на выбор; рын(ок/ка) — окончания; «?» после слова или скобки — необязательно;
 * «*» после отдельной скобки — сколько угодно раз. Образцы разделяет «;».
 */
const ANYW = ' (?!\\??\\|)[^ ]+(?= )', cut = (s, seps) => { const L = []; let d = 0, c = ''; for (const x of s) { if (x === '(') d++; else if (x === ')') d--; if (!d && seps.includes(x)) { L.push(c); c = ''; } else c += x; } L.push(c); return L.map((q) => q.trim()).filter(Boolean); };
const tail = (s) => s.replace(/[.+[\]{}\\^$]/g, '\\$&').replace(/\*/g, '[а-яa-z0-9-]*');
/** Одно слово образца: куски текста и скобки с окончаниями. */
const chunk = (w) => { let r = '', i = 0; while (i < w.length) { if (w[i] !== '(') { let j = w.indexOf('(', i); if (j < 0) j = w.length; r += tail(w.slice(i, j)); i = j; continue; } let d = 0, j = i; do { if (w[j] === '(') d++; if (w[j] === ')') d--; j++; } while (d && j < w.length); const inner = cutKeep(w.slice(i + 1, j - 1)).map(chunk).join('|'); r += `(?:${inner})`; if (w[j] === '?') { r += '?'; j++; } i = j; } return r; };
const cutKeep = (s) => { const L = []; let d = 0, c = ''; for (const x of s) { if (x === '(') d++; else if (x === ')') d--; if (!d && (x === '/' || x === '|')) { L.push(c.trim()); c = ''; } else c += x; } L.push(c.trim()); return L; };
const seq = (s) => cut(s.replace(/ё/g, 'е'), ' ').map((w) => {
  if (w === '~') return '(?: (?!\\??\\|)[^ ]+){0,3}?'; if (w === '_') return '(?: (?!\\??\\|)[^ ]+){0,8}'; if (w === '^') return ' \\??\\|'; if (w === '$') return '(?= \\??\\|)'; if (w === '$?') return '(?= \\?\\|)'; if (w === '*') return ANYW; if (w === '#') return ' \\d+(?= )';
  const m = /^\((.*)\)([?*])?$/.exec(w); if (m) { let d = 0, whole = true; for (const x of m[1]) { if (x === '(') d++; if (x === ')') d--; if (d < 0) { whole = false; break; } } if (whole) return `(?:${cutKeep(m[1]).filter(Boolean).map(seq).join('|')})${m[2] === '?' ? '?' : m[2] === '*' ? '{0,4}' : ''}`; }
  if (w.length > 1 && w.endsWith('?') && !w.endsWith(')?')) return `(?: ${chunk(w.slice(0, -1))}(?= ))?`; return ` ${chunk(w)}(?= )`;
}).join('');
export function pat(src) { return new RegExp(cut(src.split('\n').join(';'), ';').map(seq).join('|')); }

/** Число цифрами или словами: «пять», «десяток», «полсотни». */
const NUM = { ноль: 0, один: 1, одну: 1, одна: 1, одно: 1, два: 2, две: 2, пара: 2, пару: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10, десяток: 10, десятку: 10, одиннадцать: 11, двенадцать: 12, дюжина: 12, дюжину: 12, тринадцать: 13, четырнадцать: 14, пятнадцать: 15, шестнадцать: 16, семнадцать: 17, восемнадцать: 18, девятнадцать: 19, двадцать: 20, тридцать: 30, сорок: 40, полсотни: 50, пятьдесят: 50, шестьдесят: 60, семьдесят: 70, восемьдесят: 80, девяносто: 90, сто: 100, сотню: 100, сотня: 100, двести: 200, триста: 300, пятьсот: 500, тысячу: 1000, тысяча: 1000 };
export function number(w) { let v = null; for (const x of w) { if (/^\d{1,7}$/.test(x)) return +x; if (x in NUM && Object.hasOwn(NUM, x)) v = (v || 0) + NUM[x]; else if (v !== null) break; } return v; }
/** Сумма из слов: «2 золотых и 5 серебряных» → 250 бронзовых, «золотой» → 100, «10 монет» → 10. Нет денег — просто число или null. */
export function amount(w) { let sum = 0, v = null, any = false; for (const x of w) { const m = /^(золот|серебр|бронз|медн|медяк|медяш|грош|монет)/.exec(x)?.[1]; if (m) { if (m === 'монет' && v === null) continue; sum += (v ?? 1) * (m === 'золот' ? GOLD : m === 'серебр' ? SILVER : 1); v = null; any = true; continue; } if (/^\d{1,7}$/.test(x)) v = +x; else if (x in NUM && Object.hasOwn(NUM, x)) v = (v || 0) + NUM[x]; } return any ? sum + (v || 0) : number(w); }
export { NUM };
/** Все написания слов образца: рын(ок/ка) → рынок, рынка; «подвинь*» → начало слова. */
export function spell(src) {
  const full = new Set(), pre = new Set(), join = (A, B) => A.flatMap((a) => B.map((b) => a + b));
  const word = (w) => { let R = ['']; for (let i = 0; i < w.length;) { if (w[i] !== '(') { let j = w.indexOf('(', i); if (j < 0) j = w.length; R = R.map((a) => a + w.slice(i, j)); i = j; continue; } let d = 0, j = i; do { if (w[j] === '(') d++; if (w[j] === ')') d--; j++; } while (d && j < w.length); let V = cutKeep(w.slice(i + 1, j - 1)).flatMap(word); if (w[j] === '?') { V = V.concat(''); j++; } R = join(R, V); i = j; } return R; };
  const walk = (s) => { for (const w of cut(s.replace(/ё/g, 'е'), ' ')) { const m = /^\((.*)\)[?*]?$/.exec(w); if (m) { let d = 0, ok = true; for (const x of m[1]) { if (x === '(') d++; if (x === ')') d--; if (d < 0) { ok = false; break; } } if (ok) { cutKeep(m[1]).forEach(walk); continue; } } for (const q of word(w.replace(/\?$/, ''))) { const t = q.replace(/[^а-я*]/g, ''); if (t.endsWith('*')) { if (t.length > 4) pre.add(t.slice(0, -1)); } else if (t.length > 1) full.add(t); } } }; for (const q of cut(src.split('\n').join(';'), ';')) walk(q); return { full: [...full], pre: [...pre] };
}
