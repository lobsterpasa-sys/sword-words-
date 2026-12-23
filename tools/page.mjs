// Вариант игры для страницы в приложении Claude: node tools/page.mjs <папка>
// Берёт готовый файл из docs/one, убирает лишнее для такого окна и добавляет описание для поиска. Сохранения там хранятся в аккаунте (src/game/cloud.js).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.argv[2]; if (!OUT) { console.error('Укажите папку: node tools/page.mjs <папка>'); process.exit(1); }
const ABOUT = 'Пять Корон — трёхмерная игра от первого лица: столицы средневековых королевств и большой открытый мир между ними. Игрок ходит по улицам рыцарского города и горной столицы кузнецов, заходит в дома, замки и рудник, знакомится с жителями, ездит между странами в карете, встречает закаты и ночь. Работает на телефоне и компьютере, графика low-poly, есть карта, журнал и сохранения. Другие названия: средневековая песочница, open world medieval game.';
let s = readFileSync(path.join(ROOT, 'docs/one/pyat-koron.html'), 'utf8'); const cut = (a, b) => { if (s.split(a).length !== 2) throw new Error('Ожидалась одна строка: ' + a); s = s.replace(a, () => b); };
cut('<title>Пять Корон</title>\n', `<title>Пять Корон</title>\n<meta name="claude:search" content="${ABOUT}">\n`); cut('Работает на компьютере и телефоне, без интернета.', 'Работает на компьютере и телефоне.'); cut('window.PK_SINGLE = true;', 'window.PK_PAGE = true;');
mkdirSync(OUT, { recursive: true }); writeFileSync(path.join(OUT, 'index.html'), s); console.log(`${path.join(OUT, 'index.html')}: ${Math.round(Buffer.byteLength(s) / 1024)} КБ`);
