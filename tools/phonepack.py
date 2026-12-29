#!/usr/bin/env python3
"""Собрать приложение для Android (движок C++).
python3 tools/phonepack.py <папка работы> <данные мира> <данные телефона> <шаблон android_release.apk> <godot> <apksig.jar> <ключ.jks> <выход.apk> [--bake] [--x64]
  папка работы     — всё временное: копия проекта, заготовка «набора инструментов», сырой пакет
  данные мира      — *.bin, *.pkt, *.json, *.js (то же, что у игры для ПК)
  данные телефона  — tex/*.pkt и data/*.pkt в сжатии ASTC (tools/bake/astc.gd); одноимённые заменяют обычные
  --bake           — заранее перевести шейдеры для видеочипа (нужен экран: xvfb и Vulkan): первый запуск на телефоне быстрее
  --x64            — сборка для эмулятора на ПК (нужна libfive.android.x86_64.so), телефону не годится
Рядом с ключом лежит файл с тем же именем и концом .txt — пароль. Ни ключ, ни пароль в проект не кладутся.
Данные мира кладутся в пакет несжатыми и по границе 4 байт: игра читает их кусками прямо из приложения."""
import glob, os, re, shutil, struct, subprocess, sys, zipfile
W, DATA, PHONE, TPL, GODOT, SIG, KEY, OUT = [os.path.abspath(a) for a in sys.argv[1:9]]; BAKE = '--bake' in sys.argv; ARCH = 'x86_64' if '--x64' in sys.argv else 'arm64'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC = ROOT + '/cpp/game'; P = W + '/game'; LIMIT = 419430400
NAME, VER, PACK = 'Пять Корон 2', '2.3', 'ru.pyatkoron.two'; CODE = 230
def put(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'w', encoding='utf-8').write(text)
def run(cmd, env=None, sec=900):
    r = subprocess.run(cmd, env={**os.environ, **(env or {})}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=sec); t = r.stdout.decode('utf-8', 'replace'); put(W + '/last.log', t); return r.returncode, t
# ---------- проект: та же игра, свои настройки ----------
shutil.rmtree(P, ignore_errors=True); os.makedirs(P + '/bin'); os.makedirs(P + '/icons')
for d in ('shaders', 'fonts'): shutil.copytree(f'{SRC}/{d}', f'{P}/{d}')
for f in ('main.tscn', 'five.gdextension', 'five.gdextension.uid'): shutil.copy(f'{SRC}/{f}', f'{P}/{f}')
for f in ('five.linux.x86_64.so', f'libfive.android.{ARCH}.so'): shutil.copy(f'{SRC}/bin/{f}', f'{P}/bin/{f}')
if ARCH != 'arm64': put(P + '/five.gdextension', open(P + '/five.gdextension', encoding='utf-8').read().replace('android.arm64', 'android.' + ARCH))
for f in ('main', 'front', 'back', 'mono'): shutil.copy(f'{ROOT}/cpp/android/icons/{f}.png', f'{P}/icons/{f}.png')
s = open(SRC + '/project.godot', encoding='utf-8').read()
s = s.replace('config/name="Пять Корон"', f'config/name="{NAME}"\nconfig/icon="res://icons/main.png"').replace('config/version="2.0.0"', f'config/version="{VER}"')
s = s.replace('[display]\n', '[display]\nwindow/handheld/orientation=4\nwindow/energy_saving/keep_screen_on=true\n').replace('[rendering]\n', '[rendering]\nrenderer/rendering_method.mobile="mobile"\nrendering_device/driver.android="vulkan"\ntextures/vram_compression/import_etc2_astc=true\n')
put(P + '/project.godot', s)
if BAKE: # чтобы шейдеры попали в заготовку, на каждый нужен хоть один материал
    for f in glob.glob(P + '/shaders/*.gdshader'):
        n = os.path.basename(f)[:-9]; put(f'{P}/mats/{n}.tres', f'[gd_resource type="ShaderMaterial" load_steps=2 format=3]\n\n[ext_resource type="Shader" path="res://shaders/{n}.gdshader" id="1"]\n\n[resource]\nshader = ExtResource("1")\n')
put(P + '/export_presets.cfg', f'''[preset.0]
name="Android"
platform="Android"
runnable=true
advanced_options=true
dedicated_server=false
custom_features=""
export_filter="all_resources"
include_filter="fonts/*.woff2"
exclude_filter="icons/*"
export_path=""
script_export_mode=2

[preset.0.options]
custom_template/debug="{TPL}"
custom_template/release="{TPL}"
gradle_build/use_gradle_build=false
architectures/armeabi-v7a=false
architectures/arm64-v8a={str(ARCH == 'arm64').lower()}
architectures/x86=false
architectures/x86_64={str(ARCH == 'x86_64').lower()}
version/code={CODE}
version/name="{VER}"
package/unique_name="{PACK}"
package/name="{NAME}"
package/signed=false
package/app_category=2
launcher_icons/main_192x192="res://icons/main.png"
launcher_icons/adaptive_foreground_432x432="res://icons/front.png"
launcher_icons/adaptive_background_432x432="res://icons/back.png"
launcher_icons/adaptive_monochrome_432x432="res://icons/mono.png"
shader_baker/enabled={'true' if BAKE else 'false'}
screen/immersive_mode=true
''')
# ---------- выгрузке нужен вид настоящего набора инструментов; подписываем сами, поэтому хватает пустых заготовок ----------
for d in ('platform-tools', 'build-tools/36.1.0', 'platforms/android-36', 'cmdline-tools/latest'): os.makedirs(f'{W}/sdk/{d}', exist_ok=True)
for f in ('platform-tools/adb', 'build-tools/36.1.0/apksigner'): put(f'{W}/sdk/{f}', '#!/bin/sh\nexit 0\n'); os.chmod(f'{W}/sdk/{f}', 0o755)
java = os.path.dirname(os.path.dirname(os.path.realpath(shutil.which('java')))); toy = W + '/toy.jks'
if not os.path.exists(toy): subprocess.run([java + '/bin/keytool', '-genkeypair', '-keystore', toy, '-storepass', 'android', '-keypass', 'android', '-alias', 'toy', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '100', '-dname', 'CN=toy'], check=True, stderr=subprocess.DEVNULL)
put(W + '/config/godot/editor_settings-4.8.tres', f'[gd_resource type="EditorSettings" format=3]\n\n[resource]\nexport/android/java_sdk_path = "{java}"\nexport/android/android_sdk_path = "{W}/sdk"\nexport/android/debug_keystore = "{toy}"\n')
env = {'XDG_CONFIG_HOME': W + '/config', 'GODOT_ANDROID_KEYSTORE_DEBUG_PATH': toy, 'GODOT_ANDROID_KEYSTORE_DEBUG_USER': 'toy', 'GODOT_ANDROID_KEYSTORE_DEBUG_PASSWORD': 'android'}
raw = W + '/raw.apk'; os.path.exists(raw) and os.remove(raw)
for k in range(2): # самый первый ввоз иногда обрывается на выходе — второй доводит дело до конца
    c, t = run([GODOT, '--headless', '--path', P, '--import'], env, 300)
    if c == 0: break
print('ввоз:', c)
gl = ['xvfb-run', '-a', '-s', '-screen 0 640x360x24', GODOT, '--rendering-method', 'mobile', '--rendering-driver', 'vulkan', '--audio-driver', 'Dummy'] if BAKE else [GODOT, '--headless']
c, t = run(gl + ['--path', P, '--export-release', 'Android', raw], env, 3000); print('выгрузка:', c)
if not os.path.exists(raw): sys.exit('пакет не получился:\n' + '\n'.join(l for l in t.splitlines() if re.search('ERR|rror|Unable|Cannot|WARN', l))[:3000])
# ---------- мир внутрь ----------
def files():
    phone = {os.path.basename(p): p for p in glob.glob(PHONE + '/data/*.pkt')}
    for p in sorted(glob.glob(DATA + '/*.*')):
        if os.path.isfile(p): yield 'assets/data/' + os.path.basename(p), phone.get(os.path.basename(p), p)
    for p in sorted(glob.glob(PHONE + '/tex/*.pkt')): yield 'assets/tex/' + os.path.basename(p), p
def add(z, name, data, tight): # несжатое ложится по границе 4 байт: иначе Android 11 и новее не поставит приложение
    i = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED if tight else zipfile.ZIP_STORED
    if not tight: k = -(z.start_dir + 30 + len(name.encode()) + 6) % 4; i.extra = struct.pack('<HHH', 0xD935, 2 + k, 4) + b'\0' * k
    z.writestr(i, data, None, 9)
big = W + '/big.apk'
with zipfile.ZipFile(raw) as a, zipfile.ZipFile(big, 'w', allowZip64=False) as z:
    for i in a.infolist():
        n = i.filename
        if n.startswith('assets/tex/') or n.startswith('assets/data/') or n.startswith('assets/dexopt/'): continue
        add(z, n, a.read(i), i.compress_type != 0 or n.endswith('.so'))
    for n, p in files(): add(z, n, open(p, 'rb').read(), n.endswith(('.json', '.js')))
with zipfile.ZipFile(big) as z, open(big, 'rb') as f: # проверка: несжатое — по границе 4 байт
    for i in z.infolist():
        f.seek(i.header_offset + 26); a, b = struct.unpack('<HH', f.read(4))
        if i.compress_type == 0 and (i.header_offset + 30 + a + b) % 4: sys.exit('не по границе: ' + i.filename)
r = subprocess.run([java + '/bin/java', '-Dstdout.encoding=UTF-8', '--add-exports=java.base/sun.security.x509=ALL-UNNAMED', '-cp', SIG, ROOT + '/tools/android/Sign.java', big, OUT, KEY, 'game'], env={**os.environ, 'PK_PASS': open(re.sub(r'\.\w+$', '.txt', KEY), encoding='utf-8').read().strip()}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
print(r.stdout.decode('utf-8', 'replace').strip()); r.returncode and sys.exit(1); os.remove(big); n = os.path.getsize(OUT); print(OUT, round(n / 1e6, 1), 'МБ', '— НЕ ВЛЕЗАЕТ' if n > LIMIT else '')
