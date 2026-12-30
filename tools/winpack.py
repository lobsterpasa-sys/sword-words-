#!/usr/bin/env python3
"""Собрать игру для Windows в два архива.
python3 tools/winpack.py <папка сборки> <папка данных мира> <начало имени, напр. out/PyatKoron-2.4>
Первый архив — вся игра. Второй — чёткие материалы: самые подробные уровни текстур (data/hd). Без него игра работает, картинка проще.
Второй можно распаковать туда же, в соседнюю папку или просто положить архив рядом: игра найдёт его сама (cpp/src/pack.cpp, find_crisp)."""
import glob, os, sys, zipfile
B, D, OUT = sys.argv[1:4]; ROOT = 'PyatKoron/'; LIMIT = 419430400
READ = """ПЯТЬ КОРОН 2.4

КАК ЗАПУСТИТЬ
1. Распакуй первый архив (1-igra) в любую папку. Прямо из архива игра не запустится.
2. Второй архив (2-chetkie-materialy) остался прежним, от версии 2.2: качать его
   заново не нужно. Пусть лежит рядом или в соседней папке, игра найдёт его сама.
   В нём материалы стен, дорог, земли и листвы вдвое чётче. Без него всё работает,
   только картинка проще.
3. Открой папку PyatKoron и запусти PyatKoron.exe.
4. Если Windows покажет синее окно «Система Windows защитила ваш компьютер»,
   нажми «Подробнее», потом «Выполнить в любом случае»: у игры нет платной подписи.

ЧТО НОВОГО
Новые жители: лица, сложение и одежда по ремеслу.
Три гильдии авантюристов в Аренбурге: «Медный Гвоздь» у южных ворот, «Белая
Перчатка» у дворцового пруда, «Сова и Фонарь» у старого кладбища. Зайди, поговори
у стойки, пройди испытание, получи карточку F и бери задания с доски.
Дневник гильдии — клавиша J, вкладка «Гильдия».
Деньги как в средневековье: бронза, серебро и золото. Десять бронзовых монет —
серебряная, десять серебряных — золотая. Кошелёк, цены и плата считаются так сами.

УПРАВЛЕНИЕ
W A S D или стрелки — идти, мышь — смотреть
Shift — бежать, пробел — прыгать, C — присесть
E или левая кнопка мыши — открыть дверь или сундук, заговорить, сесть, прочитать
Q — второе действие: например, взломать запертую дверь
Enter — написать словами, что хочешь сказать
I или Tab — рюкзак, 1–8 и колёсико — пояс
R — использовать вещь в руке, G — положить её на землю
J — дневник, M — карта (с неё можно перенестись в любое место)
T — подождать, F — факел, правая кнопка мыши — присмотреться
Esc — меню и настройки, H — спрятать подсказки, F3 — кадры в секунду

ЕСЛИ ИГРА ИДЁТ МЕДЛЕННО
Меню → Настройки → Качество картинки → «Среднее» или «Низкое».

ЕСЛИ ИГРА НЕ ЗАПУСКАЕТСЯ
Обнови драйвер видеокарты. Не помогло — запусти Slabyj-PK.bat: картинка проще,
зато работает на старых видеокартах.

Сохранение лежит в папке %APPDATA%\\PyatKoron.
"""
READ2 = """Это вторая часть игры «Пять Корон» (для версий 2.2, 2.3 и 2.4): чёткие материалы стен, дорог, земли, листвы и кожи.
Сама игра — в первом архиве. Этот положи рядом с ним или распакуй в ту же папку: игра найдёт его сама.
"""
BAT = '@echo off\r\ncd /d "%~dp0"\r\nstart "" PyatKoron.exe --rendering-method gl_compatibility --rendering-driver opengl3\r\n'
names = [f'places{i}.bin' for i in range(4)] + [f'capital{i}.bin' for i in range(5)] + [f'land{i}.bin' for i in range(4)] + [f'cover{i}.bin' for i in range(4)] + [f'people{i}.bin' for i in range(5)] + ['folkwild.bin', 'climate.bin', 'parts.bin', 'flora.bin', 'vis.bin', 'sound.bin', 'props.bin', 'beasts.bin', 'folk.bin', 'folk_skin.pkt', 'folk_pore.pkt', 'folk_mark.pkt', 'folk_fold.pkt', 'folk_fab.pkt', 'folk_hair.pkt', 'icons.webp', 'world.json', 'soul.js']
press = lambda n: 9 if n.endswith(('.json', '.js', '.exe', '.dll')) else 0
game = [(f'{B}/{n}', n) for n in ('PyatKoron.exe', 'five.windows.x86_64.dll', 'PyatKoron.pck')] + [(f'{D}/{n}', f'data/{n}') for n in names]
crisp = [(p, 'data/hd/' + os.path.basename(p)) for p in sorted(glob.glob(f'{D}/hd/*.top'))]
for p, _ in game:
    if not os.path.isfile(p): sys.exit('нет файла ' + p)
if not any(n.endswith('solid_a.top') for _, n in crisp): sys.exit('нет чётких материалов: ' + D + '/hd')
def build(path, files, text):
    with zipfile.ZipFile(path, 'w', allowZip64=True) as z:
        for n, b in text: z.writestr(ROOT + n, b, zipfile.ZIP_DEFLATED)
        for p, n in files: z.write(p, ROOT + n, zipfile.ZIP_DEFLATED if press(n) else zipfile.ZIP_STORED, press(n) or None)
    s = os.path.getsize(path); print(path, round(s / 1e6, 1), 'МБ', '— НЕ ВЛЕЗАЕТ' if s > LIMIT else '')
txt = lambda s: ('\ufeff' + s.replace('\n', '\r\n')).encode('utf-8')
build(OUT + '-1-igra.zip', game, [('CHITAJ-MENYA.txt', txt(READ)), ('Slabyj-PK.bat', BAT.encode('ascii'))])
build(OUT + '-2-chetkie-materialy.zip', crisp, [('CHITAJ-2.txt', txt(READ2))])
