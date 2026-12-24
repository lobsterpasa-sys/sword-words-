import { cityWall } from './wall.js';
import { bazaar } from './bazaar.js';
import { lake, promenade, pavilion, noria, lampSquare, boats } from './oasis.js';
import { palace } from './palace.js';
import { temple } from './temple.js';
import { wisdom } from './wisdom.js';
import { spiral, sundial } from './tower.js';
import { khan, caravanSquare } from './khan.js';
import { smithy } from './forge.js';
import { bath } from './bath.js';
import { town } from './town.js';

// Сборка Шафрабада.
export function* buildShafrabad(env) { yield* cityWall(env); bazaar(env); yield [0.6, 'Сводим купола Золотого ряда']; lake(env); promenade(env); pavilion(env); boats(env); yield [0.63, 'Наполняем озеро']; noria(env); lampSquare(env); yield [0.65, 'Зажигаем тысячу ламп']; yield* palace(env); for (const s of temple(env)) { void s; yield [0.73, 'Вешаем звёзды под купол храма']; } for (const s of wisdom(env)) { void s; yield [0.75, 'Расставляем книги']; } spiral(env); sundial(env); yield [0.76, 'Сверяем солнечные часы']; khan(env); caravanSquare(env); yield [0.77, 'Поим верблюдов']; smithy(env); yield [0.775, 'Раздуваем печь узорной стали']; bath(env); yield [0.78, 'Греем воду в бане']; yield* town(env); }
