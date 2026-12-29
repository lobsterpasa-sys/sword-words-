// Приложение для Android. Внутри него игра получает от телефона то, чего нет у страницы: память в файлах,
// системное окно «Сохранить файл», поворот экрана, кнопку «назад» и отступы под вырез камеры. В браузере модуль молчит.

const A = window.PyatApp || null;

export const App = {
  on: !!A,
  version: A ? String(A.version() || '') : '',
  /** Память приложения: обычные файлы на телефоне. Ведёт себя как localStorage. */
  box: A && { getItem: (k) => A.read(k) || null, setItem: (k, v) => { if (!A.write(k, v)) throw new Error('нет места'); }, removeItem: (k) => { A.erase(k); } },
  /** Приложение перезапустило страницу само: Android выгрузил её, пока игрок был в другом окне. */
  again: !!A && location.hash === '#again',
  /** Окно «Сохранить файл». Ответ приходит в done: true — записан, false — игрок передумал, null — не вышло. */
  file(name, text, done) { window.PK_saved = done; A.file(name, text); },
  /** Экран всегда лёжа или как повёрнут телефон. */
  turn(v) { A?.turn(v === 'auto' ? 'auto' : 'land'); },
  exit() { A?.exit(); },
  /** Связать кнопку «назад» и отступы с игрой. */
  bind(back) {
    if (!A) return; const R = document.documentElement, edge = () => { const v = String(A.insets() || '').split(' ').map(Number); if (v.length === 4 && v.every(Number.isFinite)) ['--sl', '--st', '--sr', '--sb'].forEach((k, i) => R.style.setProperty(k, v[i] + 'px')); };
    window.PK_back = back; window.PK_insets = () => { edge(); dispatchEvent(new Event('resize')); }; edge(); A.opened();
  },
};
