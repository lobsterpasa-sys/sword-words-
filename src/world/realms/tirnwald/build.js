import { nests } from './nests.js';
import { bridges } from './bridges.js';
import { oak } from './oak.js';
import { ward } from './ward.js';
import { ways } from './ways.js';
import { market } from './market.js';
import { temple } from './temple.js';
import { library } from './library.js';
import { crafts } from './crafts.js';
import { glades } from './glades.js';
import { outside } from './outside.js';
import { nestlife } from './nestlife.js';
import { fores } from './fores.js';

// Сборка Листенхольма.
export function* buildListenholm(env) { yield* staged(nests(env), 0.52, 0.55, 'Поднимаем помосты в кроны'); bridges(env); yield [0.56, 'Натягиваем висячие мосты']; yield* ward(env); yield* staged(oak(env), 0.59, 0.63, 'Будим Королевский Дуб'); yield* ways(env); market(env); yield [0.65, 'Раскладываем грибы и мёд']; yield* staged(temple(env), 0.655, 0.675, 'Сплетаем своды храма'); yield* staged(library(env), 0.68, 0.695, 'Расставляем книги в дупле'); yield* staged(crafts(env), 0.70, 0.735, 'Кормим оленей и пчёл'); yield* staged(glades(env), 0.74, 0.76, 'Греем источник и зовём певцов'); yield* staged(outside(env), 0.77, 0.8, 'Прокладываем дорогу сквозь Предка'); yield* staged(nestlife(env), 0.805, 0.82, 'Разносим письма воронам'); yield* staged(fores(env), 0.822, 0.83, 'Вешаем стяги у Дома Стражи'); }
/** Долгая стройка по частям: шаги внутри делят отрезок a…b. */
function* staged(it, a, b, label) { let k = 0; for (const s of it) { void s; k++; yield [a + (b - a) * (1 - 1 / (k + 1)), label]; } }
