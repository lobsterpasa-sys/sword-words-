// Общее для всех сборок: код игры одним куском, стили и страница «вся игра в одном файле».
import { build } from 'esbuild'; import { readFileSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), read = (f) => readFileSync(path.join(ROOT, f), 'utf8'), kb = (s) => (Buffer.byteLength(s) / 1024 | 0) + ' КБ';
export const cut = (s, a, b) => { if (!s.includes(a)) throw new Error('В index.html нет строки: ' + a); return s.replace(a, () => b); };
const MAP = '<script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script>\n';
export const base = () => cut(read('index.html'), MAP, '');
export const script = async (target = 'es2022') => { const r = await build({ entryPoints: [path.join(ROOT, 'src/main.js')], bundle: true, minify: true, format: 'esm', target, charset: 'utf8', legalComments: 'none', write: false, alias: { three: path.join(ROOT, 'vendor/three.module.js') }, logLevel: 'warning' }); return r.outputFiles[0].text; };
export const style = async (fonts, target) => { const r = await build({ entryPoints: [path.join(ROOT, 'src/ui/style.css')], bundle: true, minify: true, charset: 'utf8', write: false, outdir: ROOT, loader: { '.woff2': fonts === 'inline' ? 'dataurl' : 'file' }, assetNames: 'assets/fonts/[name]', ...(target ? { target } : {}) }); return r.outputFiles.find((f) => f.path.endsWith('.css')).text; };
/** Страница, в которой уже есть всё: код, стили, шрифты, значок. flag — что это за вариант игры. */
export const single = (code, css, flag) => {
  const icon = 'data:image/svg+xml;base64,' + Buffer.from(read('assets/icons/icon.svg')).toString('base64'); let s = base(); for (const l of ['<link rel="manifest" href="manifest.webmanifest">\n', '<link rel="apple-touch-icon" href="assets/icons/icon-180.png">\n']) s = cut(s, l, '');
  s = cut(s, 'href="assets/icons/icon.svg"', `href="${icon}"`); s = cut(s, '<link rel="stylesheet" href="src/ui/style.css">', `<style>${css}</style>\n<script>${flag}</script>`); return cut(s, '<script type="module" src="src/main.js"></script>', `<script type="module">${code.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')}</script>`);
};
