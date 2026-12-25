// Стенд: горожане и звери на ровной земле, без города.
import * as THREE from 'three';
import { Gfx } from '../src/engine/gfx.js';
import { Sky } from '../src/engine/sky.js';
import { U, solidMaterial } from '../src/engine/materials.js';
import { makeDetailArray, makeNoiseTex } from '../src/engine/textures.js';
import { Geom } from '../src/engine/geom.js';
import { Rig } from '../src/engine/skin.js';
import * as H from '../src/life/human.js';
const gfx = new Gfx(document.getElementById('c')); gfx.setQuality('high'); U.uTex.value = await makeDetailArray(gfx.p.tex, 4); U.uNoise.value = makeNoiseTex();
const scene = new THREE.Scene(); scene.add(gfx.rig); const cam = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 3000), sky = new Sky(scene, gfx);
const g = new Geom(64); g.mat('flag', '#b0a693'); g.quad([-40, 0, 40], [40, 0, 40], [40, 0, -40], [-40, 0, -40]); const fl = new THREE.Mesh(g.build(), solidMaterial(false)); fl.castShadow = false; scene.add(fl);
const mk = [H.buildHuman(0), H.buildHuman(1), H.buildHuman(2)]; console.log('human tris', mk.map((m) => m.tris + '/' + m.n).join(' '));
const rig = new Rig(scene, { name: 'human', geoms: mk.map((m) => m.build(H.kitOf)), bones: H.NB, cap: 32, face: H.B.H });
window.D = { H, rig, scene, THREE, U, cam, gfx, sky, async animals() { const A = await import('../src/life/animals.js'); return A; },
  shot(list, eye, at, hour = 10) { rig.begin(); for (const p of list) { const pose = new H.Pose(), m = H.mask(p.parts), o = rig.add(p.lod || 0, m[0], m[1], 0, p.pal.map((c) => (typeof c === 'string' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c)), m[2], p.jaw || 1); pose.reset(); (new Function('H', 'p', 't', p.pose))(H, pose, p.t || 0.4); pose.settle(1); if (p.blink) pose.blink = p.blink; pose.hk = p.hk || 1; pose.fat = p.fat || 1; pose.eye = p.eye || 1; pose.write(rig, o, p.x, p.y || 0, p.z, p.yaw || 0, p.s || 1); } rig.end();
    cam.position.set(...eye); cam.lookAt(...at); cam.updateMatrixWorld(); sky.update(hour * 60, 7, 0.2, { cover: 0.2, rain: 0, fog: 0 }, 0.016); U.uTime.value = 3; for (let i = 0; i < 3; i++) { gfx.frame = 2; gfx.render(scene, cam, U.uSunDir.value, 0.016); } return gfx.sceneInfo; } };
document.title = 'ready';
