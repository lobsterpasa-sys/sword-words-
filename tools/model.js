import * as THREE from 'three';
import { Gfx } from '../src/engine/gfx.js';
import { Sky } from '../src/engine/sky.js';
import { U, solidMaterial, glassMaterial, clothMaterial, clothDepth, poolMaterial, flameMaterial } from '../src/engine/materials.js';
import { makeDetailArray, makeNoiseTex } from '../src/engine/textures.js';
import { Geom } from '../src/engine/geom.js';
import { Sinks, Solids } from '../src/world/city/kit.js';
import { City } from '../src/world/city/city.js';

// Подставка для осмотра отдельных моделей без города (только для разработки).
// M.show(код, глаз, цель, час, {fov, day}) — код получает env и imp(путь).

const q = new URLSearchParams(location.search), gfx = new Gfx(document.getElementById('c')); gfx.setQuality(q.get('q') || 'high'); U.uTex.value = await makeDetailArray(gfx.p.tex, 4); U.uNoise.value = makeNoiseTex();
const scene = new THREE.Scene(); scene.add(gfx.rig); const cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 9000), sky = new Sky(scene, gfx), zero = new THREE.DataTexture(new Uint8Array(4), 1, 1); zero.needsUpdate = true; U.uCityMap.value = zero; U.uCityLight.value = zero; const h0 = new THREE.DataTexture(new Uint16Array(1), 1, 1, THREE.RedFormat, THREE.HalfFloatType); h0.needsUpdate = true; U.uCityH.value = h0;
const mats = { solid: solidMaterial(false), glass: glassMaterial(), cloth: clothMaterial(), pool: poolMaterial(), flame: flameMaterial() }, clothD = clothDepth(); let group = null, fl = null;
window.M = { U, THREE, gfx, scene, cam,
  async show(code, eye, at, hour = 10, o = {}) {
    if (group) scene.remove(group); if (fl) scene.remove(fl.flameMesh); group = new THREE.Group(); scene.add(group); const S = new Sinks(), W = new Geom(256);
    const city = { gates: [], interiors: [], clocks: [], pets: [], vendors: [], sounds: [], reserved: [], ponds: [], wells: [], bare: [], spinners: [], roofs: [], doors: { list: [] }, ox: 0, oz: 0, flames: [], scene, m: mats, addGate() {}, addSpinner(x, y, z, yaw, build) { const g = new Geom(1024); build(g); const m = new THREE.Mesh(g.build(), mats.solid); m.castShadow = true; m.position.set(x, y, z); m.rotation.y = yaw; group.add(m); return { mesh: m }; } };
    const env = { col: new Solids(), lights: [], acts: [], smoke: [], flames: city.flames, doors: { push: (d) => city.doors.list.push(d) }, gy: o.gy || (() => 0), interiors: city.interiors, water: W, sinks: () => S, plan: { trees: [], lamps: [], taken: [], reserved: [], geo: { seedStr: 'Аренбург' } }, city };
    if (o.ground !== false) { const g = S.base; g.mat('flag', '#8f8a80'); g.quad([-60, 0, 60], [60, 0, 60], [60, 0, -60], [-60, 0, -60]); } if (o.man) { const g = S.base; g.mat('plain', '#b0503a'); g.boxc(o.man[0], 0, o.man[1], 0.45, 1.75, 0.28); }
    await new Function('env', 'imp', 'S', 'return (async () => {' + code + '})()')(env, (p) => import('../src/' + p), S);
    for (const [k, m, sh] of [['base', mats.solid, 1], ['flat', mats.solid, 0], ['near', mats.solid, 1], ['fine', mats.solid, 0], ['glass', mats.glass, 0], ['cloth', mats.cloth, 1]]) if (S[k].ni) { const q = new THREE.Mesh(S[k].build(), m); q.castShadow = !!sh; if (k === 'cloth') q.customDepthMaterial = clothD; if (k === 'glass') q.renderOrder = 20; group.add(q); } if (W.ni) { const q = new THREE.Mesh(W.build(), mats.pool); q.renderOrder = 12; group.add(q); }
    for (const d of city.doors.list) { const g = new Geom(64); g.mat('planks', d.color || '#6b4a32', { rot: 1 }); g.box(0, 0, -0.06, d.w, d.h, 0.06); const q = new THREE.Mesh(g.build(), mats.solid); q.position.set(d.x, d.y, d.z); q.rotation.y = d.yaw; group.add(q); }
    fl = { scene, m: mats, flames: city.flames, ox: 0, oz: 0 }; City.prototype.buildFlames.call(fl); City.prototype.fillFlames.call(fl, []);
    cam.position.set(...eye); const dx = at[0] - eye[0], dy = at[1] - eye[1], dz = at[2] - eye[2]; cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0, 'YXZ'); cam.fov = o.fov || 50; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); scene.updateMatrixWorld(true);
    sky.update(hour * 60, 7, o.year ?? 0.2, { cover: 0.25, rain: 0, fog: 0, snow: 0 }, 0.016); U.uTime.value = 10; gfx.resize(); for (let i = 0; i < 3; i++) { gfx.frame = 2; gfx.render(scene, cam, U.uSunDir.value, 0.016); }
    return { base: S.base.tris, near: S.near.tris, fine: S.fine.tris, cloth: S.cloth.tris, col: env.col.list.length, acts: env.acts.length };
  } };
document.title = 'ready';
