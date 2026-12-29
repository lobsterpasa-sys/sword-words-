// Сборка: node tools/build.mjs [папка]. Делает готовую игру (один сжатый файл кода, установка на экран, работа без интернета)
// и вариант «вся игра в одном файле» — его можно открыть без сервера.
import { createHash } from 'node:crypto'; import { cpSync, mkdirSync, rmSync, statSync, writeFileSync, readdirSync } from 'node:fs'; import path from 'node:path'; import { ROOT, base, cut, kb, read, script, single, style as sheet } from './pack.mjs';
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'docs')), [code, styleIn, styleOut] = await Promise.all([script(), sheet('inline'), sheet('file')]), style = styleOut.replaceAll('./assets/', 'assets/'), page = read('index.html');
rmSync(OUT, { recursive: true, force: true }); mkdirSync(path.join(OUT, 'assets'), { recursive: true });
cpSync(path.join(ROOT, 'assets/fonts'), path.join(OUT, 'assets/fonts'), { recursive: true }); cpSync(path.join(ROOT, 'assets/icons'), path.join(OUT, 'assets/icons'), { recursive: true });
const version = createHash('sha256').update(code).update(style).update(page).update(read('manifest.webmanifest')).update(read('tools/sw.template.js')).digest('hex').slice(0, 12);
let html = cut(base(), '<link rel="stylesheet" href="src/ui/style.css">', `<link rel="stylesheet" href="style.css?v=${version}">\n<script>window.PK_BUILD = '${version}';</script>`); html = cut(html, '<script type="module" src="src/main.js"></script>', `<script type="module" src="game.js?v=${version}"></script>`);
writeFileSync(path.join(OUT, 'index.html'), html); writeFileSync(path.join(OUT, 'game.js'), code); writeFileSync(path.join(OUT, 'style.css'), style); writeFileSync(path.join(OUT, 'manifest.webmanifest'), read('manifest.webmanifest')); writeFileSync(path.join(OUT, '.nojekyll'), '');
writeFileSync(path.join(OUT, 'LICENSES.txt'), 'Three.js\n\n' + read('vendor/LICENSE') + '\n\nШрифты Forum, Alegreya, Alegreya Sans\n\n' + read('assets/fonts/LICENSE.txt') + '\n\nУвеличение картинки — по мотивам AMD FidelityFX Super Resolution 1.0\n\n' + read('vendor/LICENSE-fsr.txt'));
const files = ['./', 'game.js', 'style.css', 'manifest.webmanifest', ...readdirSync(path.join(OUT, 'assets/fonts')).filter((f) => f.endsWith('.woff2')).map((f) => 'assets/fonts/' + f), ...readdirSync(path.join(OUT, 'assets/icons')).filter((f) => f !== 'maskable.svg').map((f) => 'assets/icons/' + f)];
writeFileSync(path.join(OUT, 'sw.js'), read('tools/sw.template.js').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)));
// один файл
const one = single(code, styleIn, 'window.PK_SINGLE = true;');
mkdirSync(path.join(OUT, 'one'), { recursive: true }); writeFileSync(path.join(OUT, 'one', 'pyat-koron.html'), one);
console.log(`Версия ${version}\nкод ${kb(code)}, стили ${kb(style)}, один файл ${kb(one)}\n${files.length} файлов для работы без интернета`); for (const f of files.slice(1)) statSync(path.join(OUT, f));
