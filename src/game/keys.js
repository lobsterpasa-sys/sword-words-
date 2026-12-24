// Клавиши под себя: у каждого действия своя клавиша или кнопка мыши. Хранятся только замены, остальное берётся отсюда.
// Клавиша — это её место на клавиатуре (code), поэтому русская раскладка не мешает.

/** Окна разговора ещё нет: пока false, кнопка, клавиша и лента чата нигде не показываются. */
export const CHAT = false;
/** Действие, как оно называется в настройках, клавиша сначала. */
export const ACTS = [
  ['fwd', 'Идти вперёд', 'KeyW'], ['back', 'Идти назад', 'KeyS'], ['left', 'Идти влево', 'KeyA'], ['right', 'Идти вправо', 'KeyD'], ['run', 'Бежать', 'ShiftLeft'], ['jump', 'Прыгнуть, всплыть', 'Space'], ['crouch', 'Присесть, красться', 'KeyC'],
  ['use', 'Главное действие', 'KeyE'], ['alt', 'Второе действие', 'KeyQ'], ['item', 'Применить вещь в руке', 'KeyR'], ['drop', 'Положить вещь на землю', 'KeyG'], ['zoom', 'Присмотреться', 'Mouse2'],
  ['bag', 'Рюкзак', 'KeyI'], ['chat', 'Разговор', 'Enter'], ['lantern', 'Фонарь', 'KeyF'], ['map', 'Карта', 'KeyM'], ['journal', 'Журнал', 'KeyJ'], ['wait', 'Подождать', 'KeyT'], ['hud', 'Скрыть надписи', 'KeyH'],
  ...Array.from({ length: 8 }, (_, i) => ['s' + (i + 1), 'Ячейка ' + (i + 1), 'Digit' + (i + 1)]),
].filter((a) => CHAT || a[0] !== 'chat');
/** Запасные клавиши: работают, пока их не заняли под другое. */
const ALSO = { ArrowUp: 'fwd', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right', ShiftRight: 'run', Mouse0: 'use', Tab: 'bag', NumpadEnter: 'chat', KeyP: 'menu' };
const ID = new Set(ACTS.map((a) => a[0]));
/** Эти клавиши нужны самому окну: выход, обновление страницы, полный экран, закрытие вкладки. */
const BUSY = /^(Escape|F\d+|Meta.*|OS.*|ContextMenu|Control.*|Alt.*|Fn.*|PrintScreen|Pause|NumLock|ScrollLock|Unidentified)?$/;
export const free = (code) => !BUSY.test(code);

/** Собрать раскладку: map — клавиша → действие, of — действие → клавиша. */
export function bind(own = {}) {
  const of = {}, map = { ...ALSO }; for (const [id, , c] of ACTS) of[id] = own[id] || c; for (const id in of) map[of[id]] = id; map.Escape = 'menu'; return { map, of };
}
/** Замены из памяти: берём только понятные; если одна клавиша досталась двум действиям, побеждает замена. */
export function cleanKeys(k) {
  const o = {}; if (!k || typeof k !== 'object') return o; const used = new Set(); for (const [id, , c] of ACTS) { const v = k[id]; if (typeof v === 'string' && v.length < 20 && /^[A-Za-z0-9]+$/.test(v) && free(v) && v !== c && !used.has(v)) { o[id] = v; used.add(v); } }
  for (const [id, , c] of ACTS) if (!o[id] && used.has(c)) { const f = ACTS.map((a) => a[2]).find((q) => !used.has(q) && !ACTS.some((a) => !o[a[0]] && a[2] === q && a[0] !== id)); if (f) { o[id] = f; used.add(f); } }
  return o;
}
/** Назначить действию клавишу. Если она была занята, прежний хозяин получает освободившуюся. Возвращает его имя или ''. */
export function assign(own, id, code) {
  const { of } = bind(own), was = of[id]; if (was === code || !ID.has(id)) return ''; const other = ACTS.find((a) => a[0] !== id && of[a[0]] === code), put = (k, c) => { if (ACTS.find((a) => a[0] === k)[2] === c) delete own[k]; else own[k] = c; };
  put(id, code); if (!other) return ''; put(other[0], was); return other[1];
}

const NAMES = { Space: 'Пробел', ShiftLeft: 'Shift', ShiftRight: 'Правый Shift', Tab: 'Tab', Enter: 'Enter', Backspace: '⌫', CapsLock: 'Caps', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: 'Ё', Minus: '−', Equal: '=', BracketLeft: 'Х', BracketRight: 'Ъ', Semicolon: 'Ж', Quote: 'Э', Comma: 'Б', Period: 'Ю', Slash: '/', Backslash: '\\', IntlBackslash: '\\', Insert: 'Ins', Delete: 'Del', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn', Escape: 'Esc', Mouse0: 'ЛКМ', Mouse1: 'Колесо', Mouse2: 'ПКМ', Mouse3: 'Мышь 4', Mouse4: 'Мышь 5', NumpadEnter: 'Num ↵', NumpadAdd: 'Num +', NumpadSubtract: 'Num −', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .' };
/** Как клавиша подписана на клавиатуре. */
export const keyName = (c) => NAMES[c] || (/^Key[A-Z]$/.test(c) ? c[3] : /^Digit\d$/.test(c) ? c[5] : /^Numpad\d$/.test(c) ? 'Num ' + c[6] : c);
