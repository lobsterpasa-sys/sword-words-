import { cityWall } from './wall.js';
import { bazaar } from './bazaar.js';
import { lake, promenade, pavilion, noria, lampSquare, boats } from './oasis.js';
import { palace } from './palace.js';
import { temple } from './temple.js';
import { town } from './town.js';

// Сборка Шафрабада.
export function* buildShafrabad(env) { yield* cityWall(env); bazaar(env); yield [0.6, 'Сводим купола Золотого ряда']; lake(env); promenade(env); pavilion(env); boats(env); yield [0.63, 'Наполняем озеро']; noria(env); lampSquare(env); yield [0.65, 'Зажигаем тысячу ламп']; yield* palace(env); for (const s of temple(env)) { void s; yield [0.73, 'Вешаем звёзды под купол храма']; } yield* town(env); }
