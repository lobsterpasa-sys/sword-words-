import { quay, walls } from './stone.js';
import { stairs, palaceEarth, parade, piers, moles } from './stairs.js';
import { palace } from './palace.js';
import { basilica } from './basilica.js';
import { lighthouse, fort, crane } from './harbour.js';
import { carrack, cog, boats, horizon } from './ships.js';
import { shipyard, nets } from './yard.js';
import { fishMarket, weighHouse } from './fish.js';
import { terrace, smithy, postYard } from './forge.js';
import { theatre, roseSquare, belvedere, windArch } from './stage.js';
import { town } from './town.js';
import { courtyards } from './yards.js';
import { fountain, paving, columns, masts, campanile, market } from './piazza.js';

// Сборка Порто-Мираля.
export function* buildMiral(env) {
  quay(env); walls(env); yield [0.56, 'Складываем набережную']; stairs(env); palaceEarth(env); parade(env); yield [0.6, 'Тешем ступени']; piers(env); moles(env); yield [0.64, 'Насыпаем молы'];
  paving(env); fountain(env); columns(env); masts(env); campanile(env); market(env); yield [0.68, 'Мостим площадь']; palace(env); yield [0.71, 'Возводим Дворец Приливов']; basilica(env); yield [0.74, 'Поднимаем купол базилики']; lighthouse(env); fort(env); yield [0.76, 'Зажигаем маяк']; carrack(env); cog(env, -33.5); crane(env, -33.5); boats(env); horizon(env); yield [0.78, 'Встречаем корабли']; shipyard(env); nets(env); yield [0.785, 'Закладываем корабль']; fishMarket(env); weighHouse(env); terrace(env); smithy(env); postYard(env); yield [0.79, 'Раскладываем улов']; theatre(env); roseSquare(env); belvedere(env); windArch(env); yield [0.8, 'Ставим сцену']; yield* courtyards(env); yield* town(env);
}
