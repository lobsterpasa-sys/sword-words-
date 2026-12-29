#!/usr/bin/env python3
"""Собрать папку игры для Windows в архив.
python3 tools/winpack.py <папка сборки> <папка данных мира> <архив.zip> [частей]
Частей больше одной — несколько самостоятельных архивов: все распаковываются в одно место."""
import os, sys, zipfile
B, D, OUT = sys.argv[1:4]; N = int(sys.argv[4]) if len(sys.argv) > 4 else 1; ROOT = 'PyatKoron/'
READ = """ПЯТЬ КОРОН 2.1 — новый движок, заполненный мир

КАК ЗАПУСТИТЬ
1. Распакуй архив целиком в любую папку. Прямо из архива игра не запустится.
2. Открой папку PyatKoron и запусти PyatKoron.exe.
3. Если Windows покажет синее окно «Система Windows защитила ваш компьютер»,
   нажми «Подробнее», потом «Выполнить в любом случае»: у игры нет платной подписи.

УПРАВЛЕНИЕ
W A S D или стрелки — идти, мышь — смотреть
Shift — бежать, пробел — прыгать, C — присесть
E или левая кнопка мыши — открыть дверь, сесть, прочитать, позвонить в колокол
Правая кнопка мыши — присмотреться
F — факел, M — карта (с неё можно перенестись в любое место)
Esc — меню и настройки, F3 — кадры в секунду

ЕСЛИ ИГРА ИДЁТ МЕДЛЕННО
Меню → Настройки → Качество картинки → «Среднее» или «Низкое».

ЕСЛИ ИГРА НЕ ЗАПУСКАЕТСЯ
Обнови драйвер видеокарты. Не помогло — запусти Slabyj-PK.bat: картинка проще,
зато работает на старых видеокартах.

Сохранение лежит в папке %APPDATA%\\PyatKoron.
"""
BAT = '@echo off\r\ncd /d "%~dp0"\r\nstart "" PyatKoron.exe --rendering-method gl_compatibility --rendering-driver opengl3\r\n'
data = ['places0', 'places1', 'places2', 'places3', 'capital0', 'capital1', 'capital2', 'capital3', 'capital4', 'land0', 'land1', 'land2', 'land3', 'cover0', 'cover1', 'cover2', 'cover3', 'climate', 'parts', 'flora', 'vis', 'sound']
files = [(f'{B}/PyatKoron.exe', 'PyatKoron.exe', 9), (f'{B}/five.windows.x86_64.dll', 'five.windows.x86_64.dll', 9), (f'{B}/PyatKoron.pck', 'PyatKoron.pck', 0)] + [(f'{D}/{n}.bin', f'data/{n}.bin', 0) for n in data] + [(f'{D}/world.json', 'data/world.json', 9)]
for p, _, _ in files:
    if not os.path.isfile(p): sys.exit('нет файла ' + p)
text = [('CHITAJ-MENYA.txt', ('\ufeff' + READ.replace('\n', '\r\n')).encode('utf-8')), ('Slabyj-PK.bat', BAT.encode('ascii'))]
def add(z, path, name, lev): z.write(path, ROOT + name, zipfile.ZIP_DEFLATED if lev else zipfile.ZIP_STORED, lev or None)
if N < 2:
    with zipfile.ZipFile(OUT, 'w', allowZip64=True) as z:
        for n, b in text: z.writestr(ROOT + n, b, zipfile.ZIP_DEFLATED)
        for f in files: add(z, *f)
    print(OUT, round(os.path.getsize(OUT) / 1e6, 1), 'МБ')
else: # самые большие файлы раскладываются по самым пустым частям
    size = lambda f: os.path.getsize(f[0]) * (.35 if f[1].endswith('.exe') else 1); part = [[0, []] for _ in range(N)]
    for f in sorted(files, key=lambda f: -size(f)): p = min(part, key=lambda q: q[0]); p[0] += size(f); p[1].append(f)
    for i, (_, l) in enumerate(part):
        o = OUT.replace('.zip', f'-chast{i + 1}iz{N}.zip')
        with zipfile.ZipFile(o, 'w', allowZip64=True) as z:
            for n, b in text: z.writestr(ROOT + n, b, zipfile.ZIP_DEFLATED)
            for f in l: add(z, *f)
        print(o, round(os.path.getsize(o) / 1e6, 1), 'МБ')
