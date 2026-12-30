import { bondWord } from '../talk/mind.js';
import { coins, plural } from '../game/items.js';
import { hhmm, partOfDay } from '../game/time.js';

// Журнал и окна выбора. Отсюда выходят готовые строки, тело их только показывает.
// Строка: ['h', заголовок] | ['p', текст] | ['row', название, пояснение, куда {x,z,n} или null, оттенок, метка] | ['tr', слева, справа] | ['book', название, текст]

const TABS = [['places', 'Открытия'], ['deeds', 'Дела'], ['guild', 'Гильдия'], ['books', 'Книги'], ['people', 'Знакомые'], ['law', 'Закон'], ['me', 'Герой']];
const tone = (r) => (r <= -25 ? 'bad' : r >= 35 ? 'good' : '');

export class Journal {
  constructor(g) { this.g = g; }
  open(tab) { const t = TABS.some((q) => q[0] === tab) ? tab : this.tab || 'places'; this.tab = t; return { tabs: TABS, tab: t, L: this.g.now || t === 'books' || t === 'me' || t === 'guild' ? this[t]() : [['p', 'Вы в глуши. Здесь некому вести записи: загляните в журнал, когда доберётесь до города.']] }; }
  places() { const g = this.g, seen = g.places.filter((p) => g.found[p.id] > 1).length, P = g.places.filter((p) => !p.hide || g.found[p.id]).sort((a, b) => (g.found[b.id] || 0) - (g.found[a.id] || 0)); return [['h', `Открытия: ${seen} из ${g.places.length}`], ['p', 'Места открываются, когда вы до них доходите. Новые можно высмотреть с башен или узнать от прохожих.'], ...P.map((p) => { const k = g.found[p.id] || 0; return k ? ['row', p.name, k > 1 ? p.text : 'Вы знаете, где это, но ещё не дошли.', { x: p.x, z: p.z, n: p.name }, '', ''] : ['row', 'Неизвестное место', p.zone === 'city' ? 'Где-то в городе' : 'Где-то за стенами', null, 'dim', '']; })]; }
  deeds() {
    const g = this.g, D = g.tasks.L, day = g.clock.day, crew = g.deeds.crew, debts = g.minds.debts(), rent = g.rent && g.rent.i === g.key(g.at) && g.rent.till > g.clock.abs, at = (p) => ({ x: p.home.x, z: p.home.z, n: p.name }), L = [['h', D.length ? `Поручения: ${D.length}` : 'Поручения']]; if (!D.length) L.push(['p', 'Пока ничего. Спросите любого жителя: «Есть для меня дело?» Поручения дают за монеты и доброе отношение.']);
    for (const k of D) { const left = 7 - day + k.day; L.push(['row', g.tasks.words(k).replace(/\.$/, ''), `${g.tasks.ready(k) ? (k.kind === 'letter' ? 'Письмо у вас. ' : 'Вещь у вас, можно отдавать. ') : ''}Обещано ${coins(k.pay)}. ${left > 1 ? `Ждут ещё ${left} ${plural(left, 'день', 'дня', 'дней')}` : 'Последний день'}.`, at(g.people.list[k.kind === 'letter' ? k.to : k.from]), g.tasks.ready(k) ? 'good' : '', '']); }
    if (crew.length || debts.length || rent) { L.push(['h', 'Договорённости']); for (const p of crew) L.push(['row', g.people.fullTitle(p), p.ask.k === 'stay' ? `Ждёт там, где вы ${p.female ? 'её' : 'его'} оставили.` : 'Идёт с вами.', null, '', '']); for (const [p, n] of debts) L.push(['row', `Долг: ${p.name}`, `Вы должны вернуть ${coins(n, 'a')}.`, at(p), 'bad', '']); if (rent) L.push(['row', 'Комната в трактире', `Оплачена до ${g.rent.till / 1440 > day + 1 ? 'завтрашнего' : 'сегодняшнего'} полудня.`, null, '', '']); } return L;
  }
  guild() { return this.g.guild.page(); }
  books() { const L = Object.values(this.g.books); return [['h', 'Прочитанное'], ...(L.length ? L.map((b) => ['book', b.t, b.b]) : [['p', 'Пока пусто. Книги лежат в домах и в королевской библиотеке, объявления висят у ратуши.']])]; }
  people() { const g = this.g, L = g.people.list.filter((p) => p.met).map((p) => [p, g.minds.of(p).r]).sort((a, b) => b[1] - a[1]); return [['h', L.length ? `Знакомые: ${L.length}` : 'Знакомые'], ...(L.length ? L.map(([p, r]) => ['row', [p.name, p.family].filter(Boolean).join(' '), g.people.title(p) + (p.home?.o?.title ? `. Живёт: ${p.home.o.title.toLowerCase()}` : ''), { x: p.home.x, z: p.home.z, n: p.name }, tone(r), bondWord(r, p.female)]) : [['p', 'Вы ещё ни с кем не здоровались. Подойдите к любому жителю и заговорите.']])]; }
  law() { const g = this.g; return [['h', `Закон ${g.realm.landOf}`], ['p', 'Чужой дом неприкосновенен. Постучите: вас могут пригласить или прогнать. Лавки открыты для всех с восьми утра до семи вечера, трактир — всегда, ратуша — днём.'], ['p', 'Кто войдёт без спроса и попадётся, того стража выведет на улицу. Каждый третий раз — ночь под замком в казарме.'], ['p', `Нарушений: ${g.law.count}.`], ...g.law.log.map((l) => ['tr', `${l.date}, ${l.at}`, l.text])]; }
  me() { const g = this.g, s = g.stats, H = Math.floor(s.time / 3600), M = Math.floor(s.time / 60) % 60, met = Object.entries(g.mets).reduce((a, [k, v]) => a + (g.now && k === String(g.key(g.at)) ? 0 : v.length), 0) + (g.people?.list.filter((p) => p.met).length || 0); return [['h', g.name || 'Герой'], ['tr', 'Сегодня', `${g.clock.date}, ${hhmm(g.clock.min)}`], ['tr', 'Прожито', `${g.clock.day + 1} дн. в этом мире, ${H ? H + ' ч ' : ''}${M} мин за игрой`], ['tr', 'Пройдено', (s.dist / 1000).toFixed(1).replace('.', ',') + ' км'], ['tr', 'Открыто дверей', String(s.doors)], ['tr', 'Знакомых', String(met)], ['tr', 'Прочитано', String(Object.keys(g.books).length)], ['tr', 'Съедено и выпито', String(s.meals || 0)], ['tr', 'Наторговано', coins(s.trade || 0)], ['tr', 'Выполнено поручений', String(s.tasks || 0)]]; }

  /** Окно выбора: сон или ожидание. [подпись, пояснение, минуты] */
  rest(k) {
    const g = this.g, m = g.clock.min, till = (h) => (((h * 60 - m) % 1440) + 1440) % 1440 || 1440, say = (n) => { const h = Math.floor(n / 60), q = Math.round(n % 60); return `${h ? h + ' ч ' : ''}${q && h < 10 ? q + ' мин ' : ''}→ ${hhmm((m + n) % 1440)}`; }, now = `Сейчас ${hhmm(m)}, ${partOfDay(m).toLowerCase()}. `; if (k === 'sleep') { const full = Math.max(60, Math.ceil((100 - g.needs.rest) / 100 * 470 / 15) * 15); return { k, t: 'Лечь спать', p: now + 'Сон возвращает силы и здоровье, но к утру хочется есть и пить.', o: [['До утра', till(7)], ['До вечера', till(18)], ['Вздремнуть', 120], ['Пока не высплюсь', full]].map(([t, n]) => [t, say(n), n]) }; }
    const no = g.cantWait(); return { k, t: 'Подождать и отдохнуть', p: no || now + 'Вы отдохнёте и наберётесь сил, а город будет жить своей жизнью.', o: no ? [] : [['До рассвета', till(6)], ['До полудня', till(12)], ['До вечера', till(18)], ['До ночи', till(22.2)]].map(([t, n]) => [t, say(n), n]) };
  }
}
