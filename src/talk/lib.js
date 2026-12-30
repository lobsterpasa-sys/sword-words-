import { Vocab, pat, spell, stem } from './text.js';
import { WORDS } from './intents.js';
import { book } from './say.js';
import { ANSWERS } from './answers.js';
import { MORE } from './answers2.js';
import { SELF } from './answers3.js';
import { WORLD } from './answers4.js';
import { EXTRA } from './answers5.js';
import { KIDS } from './answers6.js';
import { LIVELY } from './answers7.js';
import { WIDE, WHYS, TAIL } from './answers8.js';
import { COUNTRY } from './answers9.js';
import { GUILDTALK } from './answers10.js';
import { GUILDWORK } from './answers11.js';
import { TALES, RIDDLES, RIDDLE_WORDS, RUMORS } from './tales.js';
import { TOPICS1 } from './topics.js';
import { TOPICS2 } from './topics2.js';
import { COMMON } from './words.js';
import { LOCALS, LOCAL_TOPICS } from './lands.js';

// Библиотека речи: книги реплик, темы, загадки и словарь. Собирается один раз, при первом разговоре.

let LIB = null;
const WHY = book(WHYS.map((q, i) => `# why_${i}\n${q.L.join('\n')}`).join('\n'));
/** Темы: «## имя | образцы», дальше реплики. */
const topics = (src) => { const out = []; let t = null; for (const l of src.split('\n')) { const s = l.trim(); if (!s) continue; if (s.startsWith('## ')) { const i = s.indexOf('|'), id = (i < 0 ? s.slice(3) : s.slice(3, i)).trim(); /* без образцов — добавка к уже описанной теме */ if (i < 0) t = out.find((q) => q.id === id) || { body: [] }; else out.push(t = { id, src: s.slice(i + 1).trim(), body: [] }); } else t.body.push(s); } return out.map((q) => { const k = '~' + q.id, L = book(`# ${k}\n${q.body.join('\n')}`).get(k); return { id: q.id, src: q.src, L, sides: L.some((r) => r.c.includes('L')) && L.some((r) => r.c.includes('H')), why: L.some((r) => r.c.includes('Y')) }; }); };

export function library() {
  if (LIB) return LIB; const B = new Map(), V = new Vocab(), K = new Vocab(), clean = (t) => t.replace(/\$[a-zA-Z]+/g, ' ').replace(/[{}[\]|<>-]/g, ' ');
  for (const [M, pre] of [[ANSWERS, ''], [MORE, ''], [SELF, ''], [WORLD, ''], [EXTRA, ''], [KIDS, ''], [LIVELY, ''], [WIDE, ''], [TAIL, ''], [COUNTRY, ''], [GUILDTALK, ''], [GUILDWORK, ''], [WHY, ''], [TALES, ''], [LOCALS, ''], [RIDDLE_WORDS, 'riddle_']]) for (const [k, L] of M) { if (k[0] === '~') continue; const id = pre + k, o = B.get(id) || []; for (const q of L) o.push({ ...q, id: `${id}/${o.length}` }); B.set(id, o); }
  const T = topics(TOPICS1 + '\n' + TOPICS2 + '\n' + LOCAL_TOPICS); for (const t of T) { t.L.push(...(COUNTRY.get('~' + t.id) || []).map((q, i) => ({ ...q, id: `~${t.id}/w${i}` }))); const w = spell(t.src); V.add(w.full.join(' '), 3).stems(w.pre); K.add(w.full.join(' ')).stems(w.pre); t.re = pat(t.src); }
  V.add(WORDS.full.join(' '), 3).stems(WORDS.pre); K.add(WORDS.full.join(' ')).stems(WORDS.pre); for (const L of [...B.values(), ...T.map((t) => t.L)]) { for (const q of L) { q.v = [...new Set([...q.t.matchAll(/\$([a-zA-Z]+)/g)].map((m) => m[1][0].toLowerCase() + m[1].slice(1)))]; q.q = /\?/.test(q.t); const s = clean(q.t); V.add(s); K.add(s); } }
  for (const r of RIDDLES) { V.add(r.q + ' ' + r.a); r.pat = pat(r.re); } V.add(COMMON, 2); const nom = new Map(); for (const w of COMMON.split(/[^а-яё]+/)) if (w.length > 3 && !/(?:[ыи]й|[ыи]е|[аои]я|яя|ой|ть|ться|тся|шь|но|шо|ко|ла|ло|ли|ют|ет|ит|ат|ят|ого|его|ому|ему)$/.test(w) && !nom.has(stem(w))) nom.set(stem(w), w);
  return LIB = { B, T, V, K, nom, riddles: RIDDLES, rumors: RUMORS };
}
