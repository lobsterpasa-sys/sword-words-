// Значки из SVG для страницы и для приложения Android: node tools/icons.mjs (нужен Playwright с Chromium).
import { createRequire } from 'node:module'; import { mkdirSync, readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(root, 'assets', 'icons'), res = path.join(root, 'android', 'res');
const b = await chromium.launch(), p = await b.newPage(), svg = (f) => readFileSync(path.join(dir, f), 'utf8');
const draw = async (s, out, size) => { mkdirSync(path.dirname(out), { recursive: true }); await p.setViewportSize({ width: size, height: size }); await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${s}`); await p.screenshot({ path: out, omitBackground: true }); console.log(path.relative(root, out)); };
for (const [src, out, size] of [['icon.svg', 'icon-192.png', 192], ['icon.svg', 'icon-512.png', 512], ['maskable.svg', 'icon-180.png', 180], ['maskable.svg', 'maskable-512.png', 512]]) await draw(svg(src), path.join(dir, out), size);
// Android: обычный значок для старых версий, слои «фон» и «корона» для новых (система сама вырезает круг или квадрат), корона для заставки
const m = svg('maskable.svg'), at = m.indexOf('<g transform="translate(256 262) scale('), back = m.slice(0, at) + '</svg>', defs = m.slice(0, m.indexOf('</defs>') + 7), crown = (k) => defs + m.slice(at).replace(/scale\([\d.]+\)/, `scale(${k})`);
for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) await draw(svg('icon.svg'), path.join(res, 'mipmap-' + d, 'icon.png'), 48 * k);
await draw(back, path.join(res, 'mipmap-xxxhdpi', 'icon_back.png'), 432); await draw(crown(0.7), path.join(res, 'mipmap-xxxhdpi', 'icon_front.png'), 432); await draw(crown(1.2), path.join(res, 'mipmap-xxxhdpi', 'crown.png'), 512);
await b.close();
