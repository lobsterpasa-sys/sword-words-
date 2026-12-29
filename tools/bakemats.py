#!/usr/bin/env python3
"""Чтобы движок при выгрузке заранее перевёл все шейдеры игры для видеочипа, на каждый нужен материал.
python3 tools/bakemats.py <копия проекта>   — дописывает в копию папку mats и шейдеры вещей в руках (исходный проект не трогать)"""
import glob, os, sys
def fill(P):
    def put(path, text): os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'w', encoding='utf-8').write(text)
    for n in ('solid', 'skin', 'wear'): # то же, что World::close_shader собирает на ходу для вещей в руках героя
        put(f'{P}/shaders/hand_{n}.gdshader', open(f'{P}/shaders/{n}.gdshader', encoding='utf-8').read().replace('shader_type spatial;', 'shader_type spatial;\n#define HAND').replace('#include "', '#include "res://shaders/'))
    for f in glob.glob(P + '/shaders/*.gdshader'):
        n = os.path.basename(f)[:-9]; put(f'{P}/mats/{n}.tres', f'[gd_resource type="ShaderMaterial" load_steps=2 format=3]\n\n[ext_resource type="Shader" path="res://shaders/{n}.gdshader" id="1"]\n\n[resource]\nshader = ExtResource("1")\n')
if __name__ == '__main__': fill(os.path.abspath(sys.argv[1]))
