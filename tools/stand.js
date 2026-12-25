import * as THREE from 'three';
import { Gfx } from '../src/engine/gfx.js';
import { Sky } from '../src/engine/sky.js';
import { U } from '../src/engine/materials.js';
import { makeDetailArray, makeNoiseTex } from '../src/engine/textures.js';
import { Geo } from '../src/world/geo.js';
import { Terrain } from '../src/world/terrain.js';
import { Flora } from '../src/world/flora.js';
import { City } from '../src/world/city/city.js';
import { Lights } from '../src/game/lights.js';
import { People } from '../src/life/people.js';
import { Animals } from '../src/life/animals.js';
import { Clock } from '../src/game/time.js';

const q = new URLSearchParams(location.search);
const gfx = new Gfx(document.getElementById('c'));
gfx.setQuality(q.get('q') || 'high');
U.uTex.value = await makeDetailArray(gfx.p.tex, 4);
U.uNoise.value = makeNoiseTex();
const scene = new THREE.Scene(); scene.add(gfx.rig);
const cam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 9000);
const geo = new Geo(q.get('seed') || 'Аренбург');
const sky = new Sky(scene, gfx);
const terr = new Terrain(scene, geo); terr.setQuality(gfx.p);
const tc = performance.now(); const city = new City(scene, geo); for (const s of city.generate()) void s; city.setQuality(gfx.p); console.log('city ms', performance.now() - tc | 0, JSON.stringify(city.stats), 'solids', city.col.list.length, 'chunks', city.chunks.size);
const flora = new Flora(scene, geo, city); flora.setQuality(gfx.p); for (const t of city.plan.trees) flora.addTree(t.name, t.x + city.ox, geo.ground(t.x + city.ox, t.z + city.oz) - 0.05, t.z + city.oz, t.s, t.yaw, t.v);
const lights = new Lights(city), fl = [];
const clock = new Clock(geo.seedStr || 'x'); const world = { scene, city, geo, cam, clock };
let folk = null, zoo = null; if (q.get('life')) { const t = performance.now(); folk = new People(world); folk.setQuality(gfx.p); zoo = new Animals(world); console.log('people ms', performance.now() - t | 0, folk.list.length, 'slots', JSON.stringify(Object.fromEntries(Object.entries(folk.S).map(([k, v]) => [k, v.length])))); }
window.G = { folk, zoo, clock, lights, city, flora, gfx, scene, cam, geo, sky, terr, U, THREE,
  shot(x, y, z, yaw, pitch, hour, w = {}) {
    cam.position.set(x, y, z); cam.rotation.set(pitch, yaw, 0, 'YXZ'); cam.updateMatrixWorld();
    for (let i = 0; i < 400; i++) { terr.update(cam, 200); if (!terr.pending) break; }
    for (let i = 0; i < 600; i++) { flora.update(cam, 200); if (!flora.pending) break; } flora.dirty = true; flora.update(cam, 1);
    sky.update(hour * 60, 7, 0.2, { cover: 0.3, rain: 0, fog: 0, ...w }, 0.016); const lx = x - city.ox, lz = z - city.oz; city.rooms.force(lx, lz, 10); city.rooms.update(lx, y, lz, 1); city.update(cam, 0.016); lights.t = 0; lights.update(cam, 0.016, 10); city.fillFlames(lights.flames(fl)); if (city.rooms.cur) gfx.exposure *= 1.5;
    terr.zen.value.copy(sky.u.uZen.value); if (folk) { clock.set(w.day ?? 0, hour * 60); folk.cold = 0; folk.jump = true; for (let i = 0; i < 4; i++) folk.update(0.03, cam, clock, 10 + i * 0.03, null); if (w.sim) for (let i = 0; i < w.sim * 30; i++) { clock.tick(1 / 30); folk.update(1 / 30, cam, clock, 10 + i / 30, null); } zoo.update(cam, 0.03, 10, null, hour < 5 || hour > 21); }
    U.uTime.value = 10;
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); gfx.resize();
    gfx.frame = 2; gfx.render(scene, cam, U.uSunDir.value, 0.016); gfx.frame = 2; gfx.render(scene, cam, U.uSunDir.value, 0.016);
    return { ...gfx.sceneInfo, tiles: terr.shown, trees: flora.count, grass: flora.gnear.n + '/' + flora.gfar.n, total: terr.tiles.size };
  } };
document.title = 'ready';
