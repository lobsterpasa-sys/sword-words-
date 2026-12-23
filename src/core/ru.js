// Русский язык: падежи имён, числа, мелочи.

const HISS = /[гкхжчшщ]$/i, SIB = /[жчшщц]$/i, VOW = /[аеёиоуыэюя]$/i;
/** Падежи: 1 — кого, 2 — кому, 3 — кого (винительный), 4 — кем, 5 — о ком. */
function word(w, f, c) {
  const s = w.slice(0, -1), e = w.slice(-1).toLowerCase(); if (!c || w.length < 2) return w;
  if (e === 'а') return s + ['', HISS.test(s) ? 'и' : 'ы', 'е', 'у', SIB.test(s) ? 'ей' : 'ой', 'е'][c]; if (e === 'я') return s + (/и$/i.test(s) ? ['', 'и', 'и', 'ю', 'ей', 'и'] : ['', 'и', 'е', 'ю', 'ей', 'е'])[c];
  if (f) return e === 'ь' ? s + ['', 'и', 'и', 'ь', 'ью', 'и'][c] : w; if (e === 'й') return s + ['', 'я', 'ю', 'я', 'ем', 'е'][c]; if (e === 'ь') return s + ['', 'я', 'ю', 'я', 'ем', 'е'][c]; if (VOW.test(w)) return w; return w + ['', 'а', 'у', 'а', SIB.test(w) ? 'ем' : 'ом', 'е'][c];
}
const PRE = { отец: ['отца', 'отцу', 'отца', 'отцом', 'отце'], брат: ['брата', 'брату', 'брата', 'братом', 'брате'], сестра: ['сестры', 'сестре', 'сестру', 'сестрой', 'сестре'], мать: ['матери', 'матери', 'мать', 'матерью', 'матери'] };
/** Имя в падеже: «Марта» → «Марте», «Отец Ансельм» → «отцу Ансельму». */
export const nameIn = (name, female, c) => String(name).split(' ').map((w) => (PRE[w.toLowerCase()] && c ? PRE[w.toLowerCase()][c - 1] : word(w, female, c))).join(' ');
export const plural = (n, a, b, c) => { const m = Math.abs(Math.round(n)) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);
