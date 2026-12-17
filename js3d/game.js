// ====== Главный модуль 3D-игры ======
'use strict';

const SAVE_KEY3 = 'sword_words_3d_v2';
const PLAYER_R = 0.35, PLAYER_H = 1.75;

const GAME = {
  started: false, paused: true, now: 0,
  time: 0.3, dayLen: 720, day: 1,
  inv: {}, hotbar: [null, null, null, null, null, null, null, null], sel: 0,
  cam: { yaw: 0.6, pitch: 0.32, dist: 6 },
  mode: 'play', buildType: null, buildRot: 0, ghost: null, ghostKey: '', placement: null,
  animals: [], npcs: [], arrows: [], particles: [], fishing: null,
  input: { f: 0, r: 0, jump: false, sprint: false, use: false, useHeld: false },
  quality: 'high', spawnT: 0, respawnT: 0, lightT: 0, saveT: 0, msgT: {},
  discovered: {}, goal: 0, look: { shirt: 0x3a6ab8, pants: 0x4a3a2a, hair: 0x4a2a14 },
};

function hasItems(need) { for (const k in need) if ((GAME.inv[k] || 0) < need[k]) return false; return true; }
function removeItems(need) { for (const k in need) { GAME.inv[k] -= need[k]; if (GAME.inv[k] <= 0) delete GAME.inv[k]; } }
function count(id) { return GAME.inv[id] || 0; }
function addItem(id, n = 1, silent) {
  if (n <= 0) return;
  GAME.inv[id] = (GAME.inv[id] || 0) + n;
  const it = ITEMS[id];
  if (['tool', 'weapon', 'food'].includes(it.type) && !GAME.hotbar.includes(id)) {
    const e = GAME.hotbar.indexOf(null);
    if (e >= 0) GAME.hotbar[e] = id;
  }
  if (!silent) UI3.pickup(`+${n} ${it.icon} ${it.name}`);
}
function heldId() { const id = GAME.hotbar[GAME.sel]; return id && count(id) ? id : null; }
function nearStation(type, r = 4.5) {
  const p = GAME.player;
  return piecesNear(p.x, p.z, r + 1).some(q => q.type === type && Math.hypot(q.x - p.x, q.z - p.z) < r && Math.abs(q.y - p.y) < 3);
}
function note(key, msg, color, cd = 3) {
  if (GAME.msgT[key] && GAME.now - GAME.msgT[key] < cd) return;
  GAME.msgT[key] = GAME.now;
  UI3.log(msg, color);
}

// ---------- Инициализация ----------
function initRenderer() {
  const canvas = document.getElementById('c3d');
  const mobile = UI3.isTouch, hi = GAME.quality === 'high';
  const R = new THREE.WebGLRenderer({ canvas, antialias: !hi && !mobile, powerPreference: 'high-performance' });
  THREE.ColorManagement.enabled = false;
  R.outputColorSpace = THREE.LinearSRGBColorSpace;
  R.useLegacyLights = true;
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, hi ? (mobile ? 1.5 : 1.75) : 1));
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  if (!hi) { R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.45; }
  GAME.renderer = R;
  initGfx();
  if (hi) GFX.post = new PostFX(R, mobile);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xbfe3ff, 80, hi ? 760 : 420);
  GAME.scene = scene; WORLD.scene = scene;
  GAME.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1700);
  GAME.hemi = new THREE.HemisphereLight(0xcfe8ff, 0x7a8a5a, 0.75);
  scene.add(GAME.hemi);
  GAME.amb = new THREE.AmbientLight(0xffffff, 0.12); scene.add(GAME.amb);
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.0);
  sun.castShadow = true;
  const ss = hi ? (mobile ? 2048 : 4096) : 1024;
  sun.shadow.mapSize.set(ss, ss);
  const sc = sun.shadow.camera, ext = hi ? 70 : 45; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 400;
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
  scene.add(sun); scene.add(sun.target);
  GAME.sun = sun;
  GAME.plights = [];
  for (let i = 0; i < 5; i++) { const l = new THREE.PointLight(0xff9030, 0, 18, 1.5); scene.add(l); GAME.plights.push(l); }
  resize3();
}
function resize3() {
  if (!GAME.renderer) return;
  GAME.renderer.setSize(innerWidth, innerHeight, false);
  if (GFX.post) { const pr = GAME.renderer.getPixelRatio(); GFX.post.setSize(Math.floor(innerWidth * pr), Math.floor(innerHeight * pr)); }
  GAME.camera.aspect = innerWidth / innerHeight;
  GAME.camera.updateProjectionMatrix();
}

function buildWorld(seed, save) {
  const scene = GAME.scene;
  genTerrain(seed);
  planRealms();
  buildTerrainMesh(scene);
  buildObjGeos();
  placeObjects();
  findRuins();
  for (const r of WORLD.ruins) clearObjectsAround(r.x, r.z, 9);
  initBuildMats();
  buildSettlements(scene, !save);
  if (save) for (const d of save.pieces) addPiece(d, scene);
  else buildRuins(scene);
  buildObjectMeshes(scene);
  buildWater(scene);
  buildSky(scene);
  buildDecoGrass(scene);
  buildMapImage();
  GAME.npcs = WORLD.npcSpecs.map(sp => Object.assign({ y: terrainH(sp.x, sp.z), yaw: sp.yaw || 0, wait: Math.random() * 3, target: null, model: null, merchant: !!sp.shop }, sp));
}
function npcModel(n, vrm) {
  const m = (vrm && makeNpcVrm(n.look)) || makeHumanoid(n.look);
  if (n.guard) setHeld(m, 'stone_spear');
  if (n.shop) { const lab = makeLabel(n.name, '#ffe9a8'); lab.position.y = 2.15; lab.scale.set(2.6, 0.65, 1); m.root.add(lab); }
  GAME.scene.add(m.root);
  return m;
}

function makePlayer(pos) {
  let m = GAME.model && GAME.model.isVrm ? GAME.model : null;
  if (m) { if (m.cape) m.cape.traverse(o => { if (o.material) o.material.color.setHex((GAME.look && GAME.look.cape) || 0x1c1c22); }); }
  else m = makeVrmHero(GAME.look || {}) || makeHumanoid(Object.assign({ player: true, eyes: 0x2a7ab8, trim: 0xe8c860 }, GAME.look));
  m.held = m.held || null;
  GAME.scene.add(m.root);
  GAME.model = m;
  GAME.player = { x: pos.x, y: pos.y, z: pos.z, vy: 0, yaw: 0, onGround: true, hp: 100, maxHp: 100, food: 90, water: 90, stamina: 100, swing: 0, hitDone: true, attackCd: 0, inWater: false, spawn: { x: pos.x, y: pos.y, z: pos.z }, lastHurt: -99, speed: 0 };
}

function startNew(look) {
  GAME.look = look;
  const seed = Math.floor(Math.random() * 1e9);
  initRenderer();
  BUILD.pieces = []; BUILD.grid = new Map();
  buildWorld(seed, null);
  const s = WORLD.spawn;
  makePlayer({ x: s.x, y: terrainH(s.x, s.z), z: s.z });
  const v = WORLD.startVillage;
  GAME.cam.yaw = Math.atan2(s.x - v.x, s.z - v.z);
  GAME.inv = { coin: 5 }; GAME.time = 0.3; GAME.day = 1;
  GAME.started = true; GAME.paused = false;
  UI3.log('Вы очнулись в незнакомых землях. Нужно выжить!', '#ffe9a8');
  UI3.log('Подберите палки 🥢, камни 🪨 и траву 🌾 (E), затем смастерите топор (Tab).', '#ffe9a8');
  UI3.log(`Рядом деревня ${v.name}, а за ней — столица ${WORLD.settlements[0].name}.`, '#ffe9a8');
  saveGame3(true);
}

function saveGame3(silent) {
  if (!GAME.started) return;
  try {
    const p = GAME.player;
    const removed = [];
    for (const o of WORLD.objects) if (!o.alive || (o.t === 'bush' && !o.berries)) removed.push([o.id, Math.max(0, Math.round(o.respawn - GAME.now)), o.alive ? 1 : 0]);
    const pieces = BUILD.pieces.map(q => ({ type: q.type, x: q.x, y: q.y, z: q.z, rot: q.axis === 'z' ? 0 : q.rot, axis: q.axis, i: q.i, k: q.k, depth: q.depth, village: q.village, items: q.items, open: q.open }));
    const data = { v: 1, seed: WORLD.seed, time: GAME.time, day: GAME.day, look: GAME.look, inv: GAME.inv, hotbar: GAME.hotbar, sel: GAME.sel, discovered: GAME.discovered, goal: GAME.goal,
      player: { x: p.x, y: p.y, z: p.z, hp: p.hp, food: p.food, water: p.water, stamina: p.stamina, spawn: p.spawn }, removed, pieces };
    localStorage.setItem(SAVE_KEY3, JSON.stringify(data));
    if (!silent) UI3.log('💾 Игра сохранена', '#aaf');
  } catch (e) { console.warn(e); if (!silent) UI3.log('Не удалось сохранить', '#f88'); }
}
function hasSave3() { try { return !!localStorage.getItem(SAVE_KEY3); } catch (e) { return false; } }
function loadGame3() {
  const data = JSON.parse(localStorage.getItem(SAVE_KEY3));
  GAME.look = data.look || GAME.look;
  initRenderer();
  BUILD.pieces = []; BUILD.grid = new Map();
  buildWorld(data.seed, data);
  makePlayer(data.player);
  Object.assign(GAME.player, data.player);
  GAME.inv = data.inv; GAME.hotbar = data.hotbar; GAME.sel = data.sel || 0;
  GAME.time = data.time; GAME.day = data.day; GAME.discovered = data.discovered || {}; GAME.goal = data.goal || 0;
  for (const [id, t, alive] of data.removed) {
    const o = WORLD.objects[id]; if (!o) continue;
    if (!alive) removeObject(o, t);
    else if (o.t === 'bush') { o.berries = false; o.respawn = t; }
  }
  OBJ.dirty = true; if (WORLD.far.oak) rebuildFar();
  GAME.started = true; GAME.paused = false;
  UI3.log('С возвращением!', '#ffe9a8');
}

// ---------- Главный цикл ----------
function update3(dt) {
  if (!GAME.started || GAME.paused) return;
  GAME.now += dt;
  const prevNight = isNight();
  GAME.time += dt / GAME.dayLen;
  if (GAME.time >= 1) { GAME.time -= 1; GAME.day++; }
  if (!prevNight && isNight()) UI3.log('🌙 Наступает ночь. Волки выходят на охоту...', '#aac');
  if (prevNight && !isNight()) UI3.log(`☀️ Рассвет. День ${GAME.day}.`, '#ffe9a8');
  updatePlayer3(dt);
  updateAnimals(dt);
  updateNPCs(dt);
  updateArrows(dt);
  updateParticles(dt);
  updateFishing(dt);
  updateSurvival(dt);
  updateRespawns(dt);
  GAME.spawnT -= dt;
  if (GAME.spawnT <= 0) { GAME.spawnT = 1.5; spawnAnimals(); }
  GAME.saveT += dt;
  if (GAME.saveT > 45) { GAME.saveT = 0; saveGame3(true); }
  checkGoals();
  checkDiscover();
}
function isNight() { return GAME.time < 0.22 || GAME.time > 0.78; }

function updatePlayer3(dt) {
  const p = GAME.player, inp = GAME.input;
  p.attackCd -= dt;
  // направление движения относительно камеры
  const yaw = GAME.cam.yaw;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  let mx = fx * inp.f + (-fz) * inp.r, mz = fz * inp.f + fx * inp.r; // right = (-fz, fx)
  let ml = Math.hypot(mx, mz);
  if (ml > 1) { mx /= ml; mz /= ml; ml = 1; }
  let speed = 5.2;
  const sprinting = inp.sprint && ml > 0.2 && p.stamina > 1 && !p.inWater && GAME.mode === 'play';
  if (sprinting) { speed = 8.6; p.stamina -= 14 * dt; }
  if (p.inWater) speed = 2.8;
  if (p.swing > 0 && p.onGround) speed *= 0.5;
  p.sprinting = sprinting;
  p.x += mx * speed * dt; p.z += mz * speed * dt;
  p.speed = ml * (sprinting ? 1 : 0.65);
  if (ml > 0.1 && p.swing <= 0) {
    const ty = Math.atan2(mx, mz);
    p.yaw += angDiff(ty, p.yaw) * Math.min(1, dt * 12);
  }
  // коллизии: объекты (деревья/камни)
  for (const o of objectsNear(p.x, p.z, 3)) {
    if (!o.alive) continue;
    const def = RES[o.t];
    if (!def.r) continue;
    const r = def.r * o.s + PLAYER_R, dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz);
    if (d < r && d > 0.001 && p.y < o.y + 2.5 * o.s) { p.x = o.x + dx / d * r; p.z = o.z + dz / d * r; }
  }
  // NPC
  for (const n of GAME.npcs) { const dx = p.x - n.x, dz = p.z - n.z, d = Math.hypot(dx, dz); if (d < 0.6 && d > 0.001) { p.x = n.x + dx / d * 0.6; p.z = n.z + dz / d * 0.6; } }
  const ceil = collideBuildings(p, PLAYER_R, PLAYER_H);
  const lim = WORLD.SIZE / 2 - 20;
  p.x = clamp(p.x, -lim, lim); p.z = clamp(p.z, -lim, lim);
  // вертикаль
  if (inp.jump && p.onGround && p.stamina > 8 && !p.inWater) { p.vy = 7.6; p.onGround = false; p.stamina -= 8; p.jumpT = 0.25; }
  else if (inp.jump && !p.onGround && !p.inWater && (p.jumpT || 0) <= 0) {
    if (p.gliding) p.gliding = false;
    else if (count('glider') && p.stamina > 5) { p.gliding = true; p.fallStart = p.y; }
    else if (!count('glider')) note('noglider', '🪁 Нужен планер — купите в столице или смастерите на верстаке', '#fc8', 6);
  }
  p.jumpT = (p.jumpT || 0) - dt;
  inp.jump = false;
  if (p.gliding) {
    if (ml < 0.1) { p.x += Math.sin(p.yaw) * 6 * dt; p.z += Math.cos(p.yaw) * 6 * dt; }
    else { p.x += mx * 3.5 * dt; p.z += mz * 3.5 * dt; }
    p.vy = Math.max(p.vy - 22 * dt, -2.4); p.vy += (-2.4 - p.vy) * Math.min(1, dt * 3);
    p.stamina -= 4 * dt;
    if (p.stamina <= 0) { p.gliding = false; note('glidetired', 'Нет сил держать планер!', '#f99', 3); }
  } else p.vy -= 22 * dt;
  if (p.vy > -1) p.fallStart = Math.max(p.y, p.fallStart === undefined ? p.y : p.fallStart);
  if (ceil && p.vy > 0) p.vy = 0;
  p.y += p.vy * dt;
  let g = groundAt(p.x, p.z, p.y);
  p.inWater = false;
  const waterLevel = -1.15;
  if (terrainH(p.x, p.z) < waterLevel && p.y <= waterLevel + 0.05 && g < waterLevel) {
    // плавание
    p.y = Math.max(p.y, waterLevel); if (p.vy < 0) p.vy = 0; p.onGround = true; p.inWater = true;
  } else if (p.y <= g) {
    if (!p.onGround && p.vy < -17 && !p.gliding) { const dmg = Math.round((-p.vy - 17) * 4); if (dmg > 0) { hurtPlayer(dmg, 'падение с высоты'); UI3.float(`-${dmg}`, p.x, p.y + 2, p.z, '#f66'); } }
    p.y = g; p.vy = 0; p.onGround = true;
  }
  else p.onGround = p.y - g < 0.05;
  if (p.onGround || p.inWater) { p.gliding = false; p.fallStart = p.y; }
  // удар
  if (p.swing > 0) {
    p.swing -= dt / 0.45;
    if (!p.hitDone && p.swing < 0.5) { p.hitDone = true; doMeleeHit(); }
  }
  if (inp.useHeld && p.attackCd <= 0 && GAME.mode === 'play' && !GAME.fishing) useHeld(true);
  // модель
  const m = GAME.model;
  m.root.position.set(p.x, p.y, p.z);
  m.root.rotation.y = p.yaw;
  setHeld(m, heldId());
  const hid = heldId();
  if (m.glider) m.glider.visible = !!p.gliding;
  animateHumanoid(m, dt, p.gliding ? 0 : p.speed, Math.max(0, p.swing), !p.onGround, { aim: hid === 'bow' && inp.useHeld, hold: hid === 'torch' || !!GAME.fishing, glide: p.gliding });
  if (m.held && m.held.userData.flame) m.held.userData.flame.scale.setScalar(0.85 + Math.random() * 0.3);
  if (p.onGround && p.speed > 0.1 && !p.inWater && Math.random() < dt * 8 * p.speed) spawnParticle(p.x, p.y + 0.05, p.z, 0xb8a888, 0.6, 0.08);
  if (p.inWater && p.speed > 0.1 && Math.random() < dt * 10) spawnParticle(p.x, -1.1 + 1.15, p.z, 0xdff0ff, 0.6, 0.1);
}
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

// ---------- Использование предмета (ЛКМ) ----------
function useHeld(auto) {
  const p = GAME.player;
  if (GAME.mode === 'build') { placeBuild(); return; }
  if (GAME.mode === 'demolish') { demolish(); return; }
  const id = heldId();
  const it = id ? ITEMS[id] : null;
  if (it && it.type === 'food') { if (!auto || !GAME.input.useHeld || p.attackCd <= 0) eat(id); p.attackCd = 0.6; return; }
  if (id === 'bow') { shootArrow(); return; }
  if (id === 'fishing_rod') { if (!auto) fishAction(); return; }
  if (p.swing > 0 || p.attackCd > 0) return;
  if (p.stamina < 3) { note('stam', 'Нет сил... отдохните', '#fa8', 2); return; }
  p.swing = 1; p.hitDone = false; p.attackCd = 0.5; p.stamina -= 4;
  // повернуться к цели или по камере
  const t = autoTarget(5);
  p.yaw = t ? Math.atan2(t.x - p.x, t.z - p.z) : Math.atan2(-Math.sin(GAME.cam.yaw), -Math.cos(GAME.cam.yaw));
  SFX.play('swing');
}
function autoTarget(range) {
  const p = GAME.player, fx = -Math.sin(GAME.cam.yaw), fz = -Math.cos(GAME.cam.yaw);
  let best = null, bd = range;
  for (const a of GAME.animals) {
    const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz);
    if (d < bd && (dx * fx + dz * fz) / (d || 1) > 0.3) { bd = d; best = a; }
  }
  return best;
}
function doMeleeHit() {
  const p = GAME.player, id = heldId(), it = id ? ITEMS[id] : null;
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  const dmg = it && it.dmg ? it.dmg : 3;
  // животные
  let hit = false;
  for (const a of [...GAME.animals]) {
    const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz);
    if (d < 2.3 + a.def.r && (dx * fx + dz * fz) / (d || 1) > 0.35 && Math.abs(a.y - p.y) < 2) {
      hurtAnimal(a, Math.round(dmg * (0.85 + Math.random() * 0.3)), fx, fz);
      hit = true;
    }
  }
  if (hit) return;
  // ресурсы
  let best = null, bd = 9;
  for (const o of objectsNear(p.x, p.z, 4)) {
    if (!o.alive || !RES[o.t].tool) continue;
    const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) - RES[o.t].r * o.s;
    if (d < 1.9 && (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1) > 0.2 && d < bd) { bd = d; best = o; }
  }
  if (best) hitResource(best, it);
}
function hitResource(o, it) {
  const def = RES[o.t];
  const isTree = def.tool === 'axe';
  const col = isTree ? 0x9a6a3e : (o.t === 'iron_rock' ? 0xc08050 : o.t === 'coal_rock' ? 0x222222 : 0x9a9894);
  for (let k = 0; k < 6; k++) spawnParticle(o.x, o.y + (isTree ? 1.2 : 0.6), o.z, col, 1, 0.12);
  if (!it || it.tool !== def.tool) {
    SFX.play(isTree ? 'chop' : 'mine');
    if (isTree && Math.random() < 0.35) { addItem('stick', 1); }
    else if (!isTree && Math.random() < 0.2) { addItem('stone', 1); }
    note('needtool', isTree ? '🪓 Чтобы рубить деревья, нужен топор' : '⛏️ Чтобы добывать камень и руду, нужна кирка', '#fc8', 4);
    return;
  }
  SFX.play(isTree ? 'chop' : 'mine');
  o.hp -= it.power;
  UI3.float(`${o.hp > 0 ? '•'.repeat(Math.max(0, Math.ceil(o.hp))) : ''}`, o.x, o.y + 2, o.z, '#fff');
  if (o.hp > 0) return;
  const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  if (isTree) {
    addItem('wood', r(3, 5)); addItem('stick', r(1, 2));
    if (o.t === 'oak' && Math.random() < 0.4) addItem('apple', r(1, 2));
    if (o.t === 'palm') { if (Math.random() < 0.6) addItem('coconut', r(1, 2)); if (Math.random() < 0.4) addItem('dates', 1); }
    if (o.t === 'birch' && Math.random() < 0.4) addItem('fiber', 2);
    if (o.t === 'pine' && Math.random() < 0.3) addItem('fiber', 2);
    SFX.play('fall');
    removeObject(o, GAME.now + 420 + Math.random() * 120);
  } else {
    if (o.t === 'rock') addItem('stone', r(4, 6));
    if (o.t === 'iron_rock') { addItem('iron_ore', r(2, 3)); addItem('stone', r(1, 2)); }
    if (o.t === 'coal_rock') { addItem('coal', r(3, 4)); addItem('stone', 1); }
    SFX.play('break');
    removeObject(o, GAME.now + 480 + Math.random() * 120);
  }
  for (let k = 0; k < 14; k++) spawnParticle(o.x, o.y + 1, o.z, col, 2, 0.16);
}

function eat(id) {
  const p = GAME.player, it = ITEMS[id];
  if (it.food && p.food > 98 && !it.hp && !it.water) { note('full', 'Вы сыты', '#ccc', 2); return; }
  removeItems({ [id]: 1 });
  if (it.food) p.food = Math.min(100, p.food + it.food);
  if (it.water) p.water = Math.min(100, p.water + it.water);
  if (it.hp) p.hp = Math.min(p.maxHp, p.hp + it.hp);
  if (it.returns) addItem(it.returns, 1, true);
  SFX.play(it.water && !it.food ? 'drink' : 'eat');
  if (it.raw && Math.random() < 0.4) { p.hp -= 8; p.water = Math.max(0, p.water - 8); UI3.log('🤢 Сырое не пошло впрок... Лучше жарить на костре.', '#fa8'); UI3.hurt(); }
  else UI3.log(`${it.icon} ${it.name}: ${[it.food ? '+' + it.food + ' 🍗' : '', it.water ? '+' + it.water + ' 💧' : '', it.hp ? '+' + it.hp + ' ❤' : ''].filter(Boolean).join(' ')}`, '#cfe');
}

function drink() {
  const p = GAME.player;
  if (heldId() === 'flask') { removeItems({ flask: 1 }); addItem('flask_water', 1); SFX.play('drink'); return; }
  p.water = Math.min(100, p.water + 22);
  SFX.play('drink');
  UI3.pickup('💧 Вы попили воды');
  for (let k = 0; k < 5; k++) spawnParticle(p.x + Math.sin(p.yaw), 0, p.z + Math.cos(p.yaw), 0xcfe8ff, 1, 0.08);
}

// ---------- Взаимодействие (E) ----------
function findInteract() {
  const p = GAME.player, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  let best = null, bd = 1e9;
  const cons = (d, dx, dz, obj) => {
    const dl = Math.hypot(dx, dz) || 1;
    const facing = (dx * fx + dz * fz) / dl;
    const score = d - facing * 0.6;
    if (score < bd) { bd = score; best = obj; }
  };
  for (const o of objectsNear(p.x, p.z, 3)) {
    if (!o.alive) continue;
    const def = RES[o.t];
    if (!def.pick) continue;
    if (o.t === 'bush' && !o.berries) continue;
    const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
    if (d < 2.2 && Math.abs(o.y - p.y) < 2) cons(d, dx, dz, { kind: 'pick', o, label: `Подобрать: ${def.name}` });
  }
  for (const q of piecesNear(p.x, p.z, 4)) {
    let label = null;
    if (q.type === 'wood_doorway') label = q.open ? 'Закрыть дверь' : 'Открыть дверь';
    else if (q.type === 'chest') label = 'Открыть сундук';
    else if (q.type === 'bed') label = isNight() ? 'Спать до утра' : 'Отдохнуть (точка возрождения)';
    else if (q.type === 'campfire') label = 'Костёр: готовить';
    else if (q.type === 'workbench') label = 'Верстак: мастерить';
    else if (q.type === 'furnace') label = 'Печь: плавить';
    else if (q.type === 'well') label = 'Колодец: попить';
    else if (q.type === 'waypoint') label = GAME.discovered['wp' + q.wp.id] ? 'Обелиск странствий: перенестись' : 'Активировать обелиск странствий';
    if (!label) continue;
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) - (q.type === 'well' ? 1 : q.type === 'waypoint' ? 1.3 : 0.4);
    if (d < 1.9 && Math.abs(q.y - p.y) < 2) cons(d, dx, dz, { kind: 'piece', q, label });
  }
  for (const n of GAME.npcs) {
    const dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz);
    if (d < 2.5) cons(d - 0.5, dx, dz, { kind: 'npc', n, label: n.merchant ? 'Торговать: ' + n.name : 'Говорить: ' + n.name });
    if (d < 2.5 && n.merchant && d < 3.2) cons(d - 0.8, dx, dz, { kind: 'npc', n, label: 'Торговать: ' + n.name });
  }
  if (!best) {
    for (const t of [0, 1.2, 2]) {
      const x = p.x + fx * t, z = p.z + fz * t;
      if (terrainH(x, z) < -0.15) { best = { kind: 'water', label: heldId() === 'flask' ? 'Набрать воды во флягу' : 'Попить воды' }; break; }
    }
  }
  GAME.interact = best;
  return best;
}
function doInteract() {
  if (!GAME.started || GAME.paused) return;
  const it = GAME.interact;
  if (!it) return;
  const p = GAME.player;
  if (it.kind === 'pick') {
    const o = it.o, r = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    SFX.play('pick');
    if (o.t === 'bush') { addItem('berries', r(2, 4)); if (Math.random() < 0.5) addItem('fiber', 1); o.berries = false; o.respawn = GAME.now + 240; setInstVisible('berries', o.inst, null); return; }
    if (o.t === 'stick') addItem('stick', r(1, 2));
    else if (o.t === 'pebble') addItem('stone', r(1, 2));
    else if (o.t === 'grass') addItem('fiber', r(2, 3));
    else if (o.t === 'herb') { addItem('herb', 1); addItem('fiber', 1); }
    else if (o.t === 'mushroom') addItem('mushroom', 1);
    removeObject(o, GAME.now + 200 + Math.random() * 160);
    GAME.model.arms[1].rotation.x = -1;
  } else if (it.kind === 'piece') {
    const q = it.q;
    if (q.type === 'wood_doorway') { toggleDoor(q); q.doorPivot.rotation.y = q.open ? -Math.PI / 2 * 0.95 : 0; SFX.play('door'); }
    else if (q.type === 'chest') UI3.openChest(q);
    else if (q.type === 'bed') sleepBed(q);
    else if (q.type === 'campfire') UI3.openCraft('campfire');
    else if (q.type === 'workbench') UI3.openCraft('workbench');
    else if (q.type === 'furnace') UI3.openCraft('furnace');
    else if (q.type === 'well') drink();
    else if (q.type === 'waypoint') {
      const k = 'wp' + q.wp.id;
      if (!GAME.discovered[k]) {
        GAME.discovered[k] = 1;
        p.hp = p.maxHp; p.stamina = 100;
        p.spawn = { x: q.wp.x + 2.5, y: q.wp.y, z: q.wp.z + 2.5 };
        SFX.play('goal');
        UI3.banner('Обелиск пробуждён', 'Теперь сюда можно перенестись с карты');
        UI3.log('✨ Обелиск активирован: здоровье восстановлено, здесь точка возрождения.', '#8ef');
        saveGame3(true);
      } else UI3.openMap();
    }
  } else if (it.kind === 'npc') {
    const n = it.n;
    n.yaw = Math.atan2(p.x - n.x, p.z - n.z);
    if (n.merchant) UI3.openMerchant(n);
    else {
      const R = REALMS[n.realm], lines = NPC_LINES_REALM[R.id].concat(NPC_LINES), line = n.guard ? `Добро пожаловать в ${WORLD.settlements[n.realm].name}, путник. Без глупостей.` : lines[Math.floor(Math.random() * lines.length)];
      UI3.log(`<b>${n.name}:</b> «${line}»`, '#eee'); n.wait = 4; n.target = null;
    }
  } else if (it.kind === 'water') drink();
}
function sleepBed(q) {
  const p = GAME.player;
  p.spawn = { x: q.x + 1.2, y: q.y, z: q.z };
  if (isNight()) {
    UI3.fade(() => {
      if (GAME.time > 0.5) GAME.day++;
      GAME.time = 0.26;
      p.hp = Math.min(p.maxHp, p.hp + 40); p.stamina = 100;
      p.food = Math.max(5, p.food - 15); p.water = Math.max(5, p.water - 15);
      UI3.log('🛏️ Вы выспались. Доброе утро!', '#ffe9a8');
      saveGame3(true);
    });
  } else { UI3.log('🛏️ Здесь теперь ваша точка возрождения. Спать можно ночью.', '#ffe9a8'); saveGame3(true); }
}

// ---------- Крафт ----------
function canCraft(r) { return hasItems(r.need) && (!r.station || nearStation(r.station)); }
function craft(r) {
  if (!canCraft(r)) return false;
  removeItems(r.need);
  addItem(r.id, r.n || 1, true);
  if (r.give) for (const k in r.give) addItem(k, r.give[k], true);
  UI3.log(`🔨 Создано: ${ITEMS[r.id].icon} ${ITEMS[r.id].name}${r.n ? ' ×' + r.n : ''}`, '#cfe');
  SFX.play(r.station === 'furnace' || r.station === 'workbench' ? 'anvil' : 'craft');
  return true;
}

// ---------- Строительство ----------
function startBuild(type) {
  GAME.mode = type === 'demolish' ? 'demolish' : 'build';
  GAME.buildType = type === 'demolish' ? null : type;
  setGhost(null);
}
function exitBuild() { GAME.mode = 'play'; GAME.buildType = null; setGhost(null); }
function setGhost(type) {
  if (GAME.ghost) { GAME.scene.remove(GAME.ghost); GAME.ghost = null; }
  GAME.ghostKey = type || '';
  if (!type) return;
  const p = { type, depth: 1, rot: 0 };
  const g = makePieceMesh(p);
  g.traverse(o => { if (o.isMesh) { o.material = BUILD.ghostOk; o.castShadow = false; o.receiveShadow = false; } });
  GAME.scene.add(g);
  GAME.ghost = g;
}
function aimRay() {
  const cam = GAME.camera;
  const d = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  return { o: { x: cam.position.x, y: cam.position.y, z: cam.position.z }, d: { x: d.x, y: d.y, z: d.z } };
}
function updateBuildGhost() {
  if (GAME.mode === 'play') return;
  const { o, d } = aimRay();
  const maxT = GAME.cam.dist + 8;
  const hit = rayWorld(o, d, maxT);
  if (GAME.mode === 'demolish') {
    GAME.demoTarget = hit && hit.piece && !hit.piece.village ? hit.piece : null;
    if (hit && hit.piece && hit.piece.village) note('vill', 'Постройки деревни разбирать нельзя', '#fa8', 3);
    return;
  }
  const type = GAME.buildType;
  if (GAME.ghostKey !== type) setGhost(type);
  const pl = computePlacement(type, hit, GAME.buildRot, GAME.cam.yaw);
  const def = STRUCTS[type];
  let ok = pl.ok, reason = pl.reason;
  if (ok && !hasItems(def.cost)) { ok = false; reason = 'Не хватает материалов'; }
  if (ok && def.needs && !nearStation(def.needs, 8)) { ok = false; reason = `Нужен ${STATION_NAMES[def.needs].toLowerCase()} рядом`; }
  if (ok && pl.d && townAt(pl.d.x, pl.d.z)) { ok = false; reason = 'В поселениях строить нельзя'; }
  GAME.placement = ok ? pl.d : null;
  GAME.placeReason = ok ? '' : reason;
  const g = GAME.ghost;
  if (!pl.d) { g.visible = false; return; }
  g.visible = true;
  const dd = pl.d;
  g.position.set(dd.x, dd.y, dd.z);
  g.rotation.y = dd.axis === 'z' ? Math.PI / 2 : (dd.rot || 0) * Math.PI / 2;
  g.scale.set(1, type.endsWith('foundation') ? (dd.depth || 1) : 1, 1);
  const mat = ok ? BUILD.ghostOk : BUILD.ghostBad;
  g.traverse(o2 => { if (o2.isMesh) o2.material = mat; });
}
function placeBuild() {
  const d = GAME.placement;
  if (!d) { note('place', '⛔ ' + (GAME.placeReason || 'Нельзя поставить здесь'), '#f99', 1); return; }
  const def = STRUCTS[d.type];
  removeItems(def.cost);
  addPiece(Object.assign({}, d), GAME.scene);
  SFX.play('build');
  GAME.player.attackCd = 0.25;
  if (!hasItems(def.cost)) { UI3.log(`Материалы на «${def.name}» закончились`, '#fc8'); }
}
function demolish() {
  const q = GAME.demoTarget;
  if (!q) return;
  const def = STRUCTS[q.type];
  if (def) for (const k in def.cost) { const n = Math.floor(def.cost[k] / 2); if (n) addItem(k, n, true); }
  if (q.items) for (const k in q.items) addItem(k, q.items[k], true);
  removePiece(q, GAME.scene);
  GAME.demoTarget = null;
  SFX.play('break');
  UI3.log(`Разобрано: ${def ? def.name : q.type} (возвращена половина материалов)`, '#ccc');
  GAME.player.attackCd = 0.3;
}

// ---------- Лук ----------
function shootArrow() {
  const p = GAME.player;
  if (p.attackCd > 0) return;
  if (!count('arrow')) { note('arrows', 'Нет стрел. Сделайте их на верстаке.', '#fa8', 2); return; }
  removeItems({ arrow: 1 });
  p.attackCd = 0.7;
  const { o, d } = aimRay();
  const hit = rayWorld(o, d, 80);
  const tgt = hit ? hit.point : { x: o.x + d.x * 80, y: o.y + d.y * 80, z: o.z + d.z * 80 };
  const sx = p.x, sy = p.y + 1.45, sz = p.z;
  const dx = tgt.x - sx, dy = tgt.y - sy, dz = tgt.z - sz, l = Math.hypot(dx, dy, dz) || 1;
  const sp = 42;
  p.yaw = Math.atan2(dx, dz);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.7), lam(0x6a4a2a));
  mesh.position.set(sx, sy, sz);
  GAME.scene.add(mesh);
  GAME.arrows.push({ mesh, x: sx, y: sy, z: sz, vx: dx / l * sp, vy: dy / l * sp + l * 0.004, vz: dz / l * sp, life: 3, stuck: false });
  SFX.play('bow');
}
function updateArrows(dt) {
  for (const a of GAME.arrows) {
    a.life -= dt;
    if (a.stuck) continue;
    const ox = a.x, oy = a.y, oz = a.z;
    a.vy -= 9 * dt;
    a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
    a.mesh.position.set(a.x, a.y, a.z);
    a.mesh.lookAt(a.x + a.vx, a.y + a.vy, a.z + a.vz);
    for (const an of GAME.animals) {
      if (Math.hypot(an.x - a.x, an.z - a.z) < an.def.r + 0.4 && a.y > an.y - 0.2 && a.y < an.y + an.def.r * 2.4 + 0.4) {
        hurtAnimal(an, Math.round(ITEMS.bow.dmg * (0.9 + Math.random() * 0.3)), a.vx / 42, a.vz / 42);
        a.life = 0; break;
      }
    }
    if (a.y < terrainH(a.x, a.z) || rayPieces({ x: ox, y: oy, z: oz }, { x: a.x - ox, y: a.y - oy, z: a.z - oz }, 1)) { a.stuck = true; a.life = 8; }
  }
  for (const a of GAME.arrows) if (a.life <= 0) GAME.scene.remove(a.mesh);
  GAME.arrows = GAME.arrows.filter(a => a.life > 0);
}

// ---------- Рыбалка ----------
function fishAction() {
  const p = GAME.player;
  const f = GAME.fishing;
  if (f) {
    if (f.phase === 'bite') {
      addItem('fish', Math.random() < 0.15 ? 2 : 1);
      SFX.play('splash');
      for (let k = 0; k < 10; k++) spawnParticle(f.x, 0.05, f.z, 0xdff0ff, 2, 0.1);
    } else UI3.log('Рыба ещё не клюнула...', '#aaa');
    endFishing();
    return;
  }
  const fx = -Math.sin(GAME.cam.yaw), fz = -Math.cos(GAME.cam.yaw);
  for (let t = 3; t <= 10; t += 0.5) {
    const x = p.x + fx * t, z = p.z + fz * t;
    if (terrainH(x, z) < -0.8) {
      const bob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), lam(0xe03030));
      bob.position.set(x, 0.05, z); GAME.scene.add(bob);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xeeeeee }));
      GAME.scene.add(line);
      GAME.fishing = { x, z, bob, line, phase: 'wait', t: 3 + Math.random() * 7, sx: p.x, sz: p.z };
      p.yaw = Math.atan2(fx, fz);
      SFX.play('cast');
      UI3.log('🎣 Удочка заброшена. Нажмите ещё раз, когда клюнет!', '#adf');
      return;
    }
  }
  note('nowater', 'Встаньте лицом к воде (озеро или море)', '#fa8', 2);
}
function updateFishing(dt) {
  const f = GAME.fishing;
  if (!f) return;
  const p = GAME.player;
  if (Math.hypot(p.x - f.sx, p.z - f.sz) > 3 || heldId() !== 'fishing_rod') { endFishing(); return; }
  f.t -= dt;
  if (f.phase === 'wait' && f.t <= 0) { f.phase = 'bite'; f.t = 1.3; SFX.play('bite'); UI3.float('❗', f.x, 0.8, f.z, '#ff5'); }
  else if (f.phase === 'bite' && f.t <= 0) { UI3.log('Рыба сорвалась...', '#aaa'); endFishing(); return; }
  f.bob.position.y = f.phase === 'bite' ? -0.05 + Math.sin(GAME.now * 30) * 0.06 : 0.05 + Math.sin(GAME.now * 3) * 0.03;
  const hand = new THREE.Vector3(); GAME.model.hand.getWorldPosition(hand);
  const tip = hand.clone().add(new THREE.Vector3(Math.sin(p.yaw) * 1.6, 1.2, Math.cos(p.yaw) * 1.6));
  f.line.geometry.setFromPoints([tip, f.bob.position]);
}
function endFishing() {
  const f = GAME.fishing;
  if (!f) return;
  GAME.scene.remove(f.bob); GAME.scene.remove(f.line);
  GAME.fishing = null;
}

// ---------- Животные ----------
function spawnAnimals() {
  const p = GAME.player;
  // удалить далёких
  for (const a of GAME.animals) if (Math.hypot(a.x - p.x, a.z - p.z) > 90) { GAME.scene.remove(a.model.root); a.dead = true; }
  GAME.animals = GAME.animals.filter(a => !a.dead);
  const night = isNight();
  const cap = night ? 16 : 13;
  if (GAME.animals.length >= cap) return;
  for (let tries = 0; tries < 5; tries++) {
    const ang = Math.random() * Math.PI * 2, d = 38 + Math.random() * 30;
    const x = p.x + Math.cos(ang) * d, z = p.z + Math.sin(ang) * d;
    const b = biomeAt(x, z);
    if (b === 'water') continue;
    if (WORLD.settlements.some(s => Math.hypot(x - s.x, z - s.z) < s.r + 25)) continue;
    const pool = {
      meadow: night ? [['rabbit', 3], ['deer', 3], ['boar', 2], ['wolf', 4]] : [['rabbit', 4], ['deer', 4], ['boar', 2], ['wolf', 0.6]],
      forest: night ? [['deer', 2], ['boar', 2], ['wolf', 5], ['bear', 1]] : [['deer', 4], ['boar', 3], ['rabbit', 2], ['wolf', 1.2], ['bear', 0.5]],
      rock: [['wolf', 2], ['bear', 1], ['deer', 1]], snow: [['wolf', 3], ['bear', 1]], beach: [['rabbit', 3], ['boar', 1]],
      oasis: [['rabbit', 3], ['deer', 2], ['boar', 1]], desert: night ? [['wolf', 2]] : [['boar', 0.6], ['rabbit', 0.6], ['wolf', 0.3]],
    }[b];
    if (!pool) continue;
    let tot = pool.reduce((s, q) => s + q[1], 0), r = Math.random() * tot, type = pool[0][0];
    for (const [t, w] of pool) { r -= w; if (r <= 0) { type = t; break; } }
    const pack = type === 'wolf' ? 1 + Math.floor(Math.random() * (night ? 3 : 2)) : type === 'deer' || type === 'rabbit' ? 1 + Math.floor(Math.random() * 2) : 1;
    for (let k = 0; k < pack; k++) spawnAnimal(type, x + (Math.random() - 0.5) * 4, z + (Math.random() - 0.5) * 4);
    return;
  }
}
function spawnAnimal(type, x, z) {
  const def = ANIMALS[type];
  const model = makeAnimal(type);
  const y = terrainH(x, z);
  model.root.position.set(x, y, z);
  GAME.scene.add(model.root);
  GAME.animals.push({ type, def, model, x, y, z, hp: def.hp, yaw: Math.random() * 6.28, state: 'wander', t: 0, target: null, atkCd: 1, fleeT: 0, angryT: 0, speed: 0, home: { x, z } });
}
function hurtAnimal(a, dmg, kx, kz) {
  a.hp -= dmg;
  UI3.float(`-${dmg}`, a.x, a.y + a.def.r * 2 + 0.6, a.z, '#ff6');
  for (let k = 0; k < 6; k++) spawnParticle(a.x, a.y + a.def.r, a.z, 0xb02020, 1.5, 0.1);
  a.x += kx * 0.5; a.z += kz * 0.5;
  a.flash = 0.15;
  SFX.play('hit');
  UI3.showTarget(a);
  if (a.def.behavior === 'flee') { a.state = 'flee'; a.fleeT = 5; }
  else { a.state = 'chase'; a.angryT = 20; }
  if (a.hp <= 0) killAnimal(a);
}
function killAnimal(a) {
  GAME.scene.remove(a.model.root);
  GAME.animals.splice(GAME.animals.indexOf(a), 1);
  for (const k in a.def.drops) { const [lo, hi] = a.def.drops[k]; addItem(k, lo + Math.floor(Math.random() * (hi - lo + 1))); }
  for (let k = 0; k < 14; k++) spawnParticle(a.x, a.y + 0.5, a.z, 0x9a2020, 2, 0.12);
  UI3.log(`🏹 Добыча: ${a.def.name}`, '#cfe');
  SFX.play('kill');
}
function updateAnimals(dt) {
  const p = GAME.player;
  const night = isNight();
  for (const a of GAME.animals) {
    const def = a.def;
    a.atkCd -= dt; a.fleeT -= dt; a.angryT -= dt; a.t -= dt;
    if (a.flash > 0) a.flash -= dt;
    const dx = p.x - a.x, dz = p.z - a.z, dist = Math.max(1e-4, Math.hypot(dx, dz));
    let mvx = 0, mvz = 0, sp = 0;
    const playerSafe = p.hp <= 0;
    if (def.behavior === 'flee') {
      if (dist < (p.sprinting ? 14 : 8) && a.state !== 'flee') { a.state = 'flee'; a.fleeT = 4; }
      if (a.state === 'flee') {
        if (a.fleeT <= 0 && dist > 15) a.state = 'wander';
        else { mvx = -dx / dist; mvz = -dz / dist; sp = def.speed; }
      }
    } else if (def.behavior === 'hunt') {
      const aggro = (type => type === 'bear' ? 9 : night ? 18 : 11)(a.type);
      if (a.state !== 'chase' && dist < aggro && !playerSafe) a.state = 'chase';
      if (a.state === 'chase' && (dist > 40 || playerSafe) && a.angryT <= 0) a.state = 'wander';
    } else if (def.behavior === 'defend') {
      if (a.state === 'chase' && (a.angryT <= 0 || dist > 35)) a.state = 'wander';
    }
    if (a.state === 'chase') {
      const reach = def.r + 1.0;
      if (dist > reach) { mvx = dx / dist; mvz = dz / dist; sp = def.speed * (a.type === 'wolf' && !night ? 0.9 : 1); }
      else if (a.atkCd <= 0) {
        a.atkCd = 1.3;
        a.lunge = 0.3;
        if (Math.abs(p.y - a.y) < 1.8) hurtPlayer(def.dmg, def.name);
      }
      a.yaw = Math.atan2(dx, dz);
    } else if (a.state === 'wander') {
      if (a.t <= 0) {
        a.t = 3 + Math.random() * 5;
        a.target = Math.random() < 0.6 ? { x: a.x + (Math.random() - 0.5) * 16, z: a.z + (Math.random() - 0.5) * 16 } : null;
      }
      if (a.target) {
        const tx = a.target.x - a.x, tz = a.target.z - a.z, tl = Math.hypot(tx, tz);
        if (tl < 0.5) a.target = null; else { mvx = tx / tl; mvz = tz / tl; sp = def.speed * 0.3; }
      }
    }
    if (sp > 0) {
      const nx = a.x + mvx * sp * dt, nz = a.z + mvz * sp * dt;
      if (terrainH(nx, nz) > -0.6) { a.x = nx; a.z = nz; } else { a.target = null; if (a.state === 'flee') { a.x -= mvz * sp * dt; a.z += mvx * sp * dt; } }
      if (a.state !== 'chase') a.yaw += angDiff(Math.atan2(mvx, mvz), a.yaw) * Math.min(1, dt * 8);
    }
    // постройки и деревья
    collideBuildings(a, def.r, 1.2);
    for (const o of objectsNear(a.x, a.z, 2)) {
      if (!o.alive || !RES[o.t].r) continue;
      const r = RES[o.t].r * o.s + def.r * 0.8, ox = a.x - o.x, oz = a.z - o.z, d = Math.hypot(ox, oz);
      if (d < r && d > 0.001) { a.x = o.x + ox / d * r; a.z = o.z + oz / d * r; }
    }
    a.y = groundAt(a.x, a.z, a.y + 0.3);
    a.speed = sp / Math.max(1, def.speed);
    const m = a.model;
    m.root.position.set(a.x, a.y, a.z);
    m.root.rotation.y = a.yaw;
    if (a.lunge > 0) { a.lunge -= dt; m.body.position.z = Math.sin(a.lunge * 10) * 0.3; } else m.body.position.z = 0;
    animateAnimal(m, dt, a.speed, a.type);
  }
}
function hurtPlayer(dmg, src) {
  const p = GAME.player;
  if (p.hp <= 0) return;
  p.hp -= dmg; p.lastHurt = GAME.now;
  UI3.hurt();
  SFX.play('hurt');
  if (GAME.fishing) endFishing();
  if (p.hp <= 0) {
    p.hp = 0;
    UI3.showDeath(src, () => {
      p.x = p.spawn.x; p.z = p.spawn.z; p.y = groundAt(p.x, p.z, p.spawn.y + 1); p.vy = 0;
      p.hp = 60; p.food = Math.max(p.food, 40); p.water = Math.max(p.water, 40); p.stamina = 100;
      for (const a of GAME.animals) { GAME.scene.remove(a.model.root); }
      GAME.animals = [];
    });
  }
}

// ---------- Жители ----------
function dropNpcModel(n) {
  if (!n.model) return;
  GAME.scene.remove(n.model.root);
  n.model.root.traverse(o => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); });
  n.model = null;
}
function updateNPCs(dt) {
  const P = GAME.player;
  // самые близкие жители получают красивые модели (их число ограничено ради скорости)
  GAME.npcVrmT = (GAME.npcVrmT || 0) - dt;
  if (GAME.npcVrmT <= 0) {
    GAME.npcVrmT = 0.5;
    const lim = GAME.quality === 'high' ? (UI3.isTouch ? 8 : 14) : 5;
    const near = GAME.npcs.filter(n => Math.hypot(n.x - P.x, n.z - P.z) < (n.vrm ? 60 : 50)).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
    for (const n of GAME.npcs) n.wantVrm = false;
    near.slice(0, lim).forEach(n => n.wantVrm = true);
  }
  for (const n of GAME.npcs) {
    const dist = Math.hypot(n.x - P.x, n.z - P.z);
    if (dist > 100) { dropNpcModel(n); continue; }
    if (n.model && !!n.vrm !== !!n.wantVrm && (!n.wantVrm || NPCV.bases.m || NPCV.bases.f)) dropNpcModel(n);
    if (!n.model) { n.model = npcModel(n, n.wantVrm); n.vrm = !!n.model.isVrm; n.lod = undefined; }
    const lodNear = dist < (n.vrm ? 22 : 35);
    if (n.lod !== lodNear) { n.lod = lodNear; n.model.root.traverse(o => { if (o.userData.outline) o.visible = lodNear; else if (o.isMesh) o.castShadow = lodNear; }); }
    let sp = 0;
    if (!n.static && n.home) {
      if (n.wait > 0) n.wait -= dt;
      else {
        if (!n.target) { const a = Math.random() * 6.28, d = Math.random() * n.home.r; n.target = { x: n.home.x + Math.cos(a) * d, z: n.home.z + Math.sin(a) * d }; }
        const dx = n.target.x - n.x, dz = n.target.z - n.z, l = Math.hypot(dx, dz);
        if (l < 0.5) { n.target = null; n.wait = 2 + Math.random() * 6; }
        else {
          const ox = n.x, oz = n.z;
          n.x += dx / l * 1.5 * dt; n.z += dz / l * 1.5 * dt; sp = 0.33;
          collideBuildings(n, 0.35, 1.7);
          if (Math.hypot(n.x - ox, n.z - oz) < 0.5 * 1.5 * dt) { n.target = null; n.wait = 1; }
          n.yaw += angDiff(Math.atan2(dx, dz), n.yaw) * Math.min(1, dt * 6);
        }
      }
    }
    if (dist < 4 && sp === 0) n.yaw += angDiff(Math.atan2(P.x - n.x, P.z - n.z), n.yaw) * Math.min(1, dt * 3);
    n.y = groundAt(n.x, n.z, (n.y || 0) + 0.3);
    n.model.root.position.set(n.x, n.y, n.z);
    n.model.root.rotation.y = n.yaw;
    if (dist < 70) animateHumanoid(n.model, dt, sp, 0, false, n.model.isVrm && dist < 4 && sp === 0 ? { look: 0 } : {});
  }
}

// ---------- Выживание ----------
function updateSurvival(dt) {
  const p = GAME.player;
  if (p.hp <= 0) return;
  const mult = p.sprinting ? 1.6 : 1;
  p.food = Math.max(0, p.food - dt * 0.12 * mult);
  p.water = Math.max(0, p.water - dt * 0.17 * mult);
  if (!p.sprinting) p.stamina = Math.min(100, p.stamina + dt * (p.food > 10 ? 16 : 6));
  if (p.food <= 0) { p.hp -= dt * 1.0; note('starve', '🍗 Вы голодаете! Найдите еду.', '#f88', 8); }
  if (p.water <= 0) { p.hp -= dt * 1.3; note('thirst', '💧 Вас мучает жажда! Попейте воды.', '#f88', 8); }
  if (p.food < 20 && p.food > 0) note('hungry', '🍗 Вы проголодались', '#fc8', 40);
  if (p.water < 20 && p.water > 0) note('thirsty', '💧 Хочется пить', '#fc8', 40);
  const nearFire = piecesNear(p.x, p.z, 5).some(q => q.type === 'campfire' && Math.hypot(q.x - p.x, q.z - p.z) < 4);
  if (p.food > 40 && p.water > 40 && GAME.now - p.lastHurt > 5) p.hp = Math.min(p.maxHp, p.hp + dt * (nearFire ? 2 : 0.5));
  if (p.hp <= 0) hurtPlayer(0, 'голод и жажда');
}

function updateRespawns(dt) {
  GAME.respawnT -= dt;
  if (GAME.respawnT > 0) return;
  GAME.respawnT = 3;
  const p = GAME.player;
  for (const o of WORLD.objects) {
    if (!o.alive && o.respawn <= GAME.now && Math.hypot(o.x - p.x, o.z - p.z) > 12) restoreObject(o);
    else if (o.alive && o.t === 'bush' && !o.berries && o.respawn <= GAME.now) { o.berries = true; setInstVisible('berries', o.inst, o); }
  }
}

// ---------- Частицы ----------
const PART_GEO = new THREE.BoxGeometry(1, 1, 1);
function spawnParticle(x, y, z, color, sp, size) {
  if (GAME.particles.length > 120) return;
  const m = new THREE.Mesh(PART_GEO, lam(color));
  m.scale.setScalar(size || 0.1);
  m.position.set(x, y, z);
  GAME.scene.add(m);
  GAME.particles.push({ m, vx: (Math.random() - 0.5) * 3 * sp, vy: Math.random() * 3 * sp, vz: (Math.random() - 0.5) * 3 * sp, life: 0.5 + Math.random() * 0.4 });
}
function updateParticles(dt) {
  for (const q of GAME.particles) {
    q.life -= dt; q.vy -= 12 * dt;
    q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt;
    q.m.rotation.x += dt * 5;
    if (q.life <= 0) GAME.scene.remove(q.m);
  }
  GAME.particles = GAME.particles.filter(q => q.life > 0);
}

// ---------- Цели (подсказки для новичка) ----------
const GOALS = [
  { text: 'Подберите 3 палки 🥢, 3 камня 🪨 и 2 волокна 🌾 (клавиша E)', done: () => count('stick') >= 3 && count('stone') >= 3 && count('fiber') >= 2 || count('stone_axe') },
  { text: 'Смастерите каменный топор 🪓 (Tab → Ремесло)', done: () => count('stone_axe') || count('iron_axe') },
  { text: 'Срубите дерево и добудьте 6 брёвен 🪵', done: () => count('wood') >= 6 },
  { text: 'Сделайте кирку ⛏️ и добудьте 10 камней из скалы', done: () => (count('stone_pickaxe') || count('iron_pickaxe')) && count('stone') >= 10 },
  { text: 'Постройте костёр 🔥 (B → Мебель и станки)', done: () => BUILD.pieces.some(q => q.type === 'campfire' && !q.village) },
  { text: 'Добудьте мясо на охоте и пожарьте его на костре 🍖', done: () => count('cooked_meat') > 0 },
  { text: 'Постройте верстак 🛠️', done: () => BUILD.pieces.some(q => q.type === 'workbench' && !q.village) },
  { text: 'Постройте дом: фундамент, стены, дверь и крышу 🏠', done: () => ['wood_foundation', 'wood_doorway', 'wood_roof'].every(t => BUILD.pieces.some(q => q.type === t && !q.village)) },
  { text: 'Сделайте кровать 🛏️ — там вы будете возрождаться', done: () => BUILD.pieces.some(q => q.type === 'bed' && !q.village) },
  { text: 'Найдите деревню и поторгуйте с купцом 🪙', done: () => GAME.discovered.merchant },
  { text: 'Активируйте обелиск странствий ✨ (подойдите и нажмите E)', done: () => Object.keys(GAME.discovered).some(k => k.startsWith('wp')) },
  { text: 'Доберитесь до столицы Вельград 🏰 (по дороге от деревни)', done: () => GAME.discovered.set0 },
  { text: 'Добудьте планер 🪁 и слетите с горы (прыжок в воздухе)', done: () => count('glider') > 0 },
  { text: 'Выплавьте железо в печи и выкуйте железный меч ⚔️', done: () => count('iron_sword') > 0 },
  { text: 'Найдите старые руины и их сундуки 🏚️', done: () => Object.keys(GAME.discovered).some(k => k.startsWith('ruin')) },
  { text: 'Посетите все четыре столицы: Вельград, Хильдборг, Цзиньлун, Аль-Зария 🌍', done: () => [0, 1, 2, 3].every(i => GAME.discovered['set' + i]) },
];
function checkGoals() {
  while (GAME.goal < GOALS.length && GOALS[GAME.goal].done()) {
    GAME.goal++;
    SFX.play('goal');
    if (GAME.goal < GOALS.length) UI3.log('✅ Цель выполнена! Новая цель: ' + GOALS[GAME.goal].text, '#9f9');
    else UI3.log('🏆 Все цели выполнены! Мир ваш — живите как хотите.', '#ffd700');
  }
}
function checkDiscover() {
  const p = GAME.player, W = WORLD;
  const ri = realmAt(p.x, p.z);
  if (terrainH(p.x, p.z) > 0.5 && GAME.curRealm !== ri && W.rborder[vIdx(p.x, p.z)] > 20) {
    const first = GAME.curRealm === undefined;
    GAME.curRealm = ri;
    if (!first) UI3.banner(REALMS[ri].name, REALMS[ri].sub);
    GAME.discovered['realm' + ri] = 1;
  }
  W.settlements.forEach((s, i) => {
    const d = s.kind === 'capital' ? Math.max(Math.abs(p.x - s.x), Math.abs(p.z - s.z)) : Math.hypot(p.x - s.x, p.z - s.z);
    const inside = d < (s.kind === 'capital' ? 47 : 28);
    if (inside && GAME.inSet !== i) { GAME.inSet = i; if (!GAME.discovered['set' + i] || s.kind === 'capital') UI3.banner(s.name, s.kind === 'capital' ? `Столица · ${REALMS[s.realm].name}` : `Деревня · ${REALMS[s.realm].name}`); GAME.discovered['set' + i] = 1; }
    else if (!inside && GAME.inSet === i && d > (s.kind === 'capital' ? 55 : 36)) GAME.inSet = -1;
  });
  W.ruins.forEach((r, i) => {
    if (!GAME.discovered['ruin' + i] && Math.hypot(p.x - r.x, p.z - r.z) < 25) { GAME.discovered['ruin' + i] = 1; UI3.banner('Древние руины', 'Говорят, здесь остались сокровища'); }
  });
}

// ---------- Камера, свет, отрисовка ----------
const _sky = { dayTop: new THREE.Color(0x3a7bd5), dayHor: new THREE.Color(0xbfe3ff), setTop: new THREE.Color(0x3a5aa0), setHor: new THREE.Color(0xffa070), nTop: new THREE.Color(0x03060f), nHor: new THREE.Color(0x0e1830) };
function updateCameraAndLight(dt) {
  const p = GAME.player, cam = GAME.camera, c = GAME.cam;
  const tx = p.x, ty = p.y + 1.6, tz = p.z;
  const cp = Math.cos(c.pitch);
  let dist = c.dist;
  const dir = { x: Math.sin(c.yaw) * cp, y: Math.sin(c.pitch), z: Math.cos(c.yaw) * cp };
  const hit = rayPieces({ x: tx, y: ty, z: tz }, dir, dist);
  if (hit) dist = Math.max(0.8, hit.t - 0.3);
  let cx = tx + dir.x * dist, cy = ty + dir.y * dist, cz = tz + dir.z * dist;
  const gh = terrainH(cx, cz);
  if (cy < gh + 0.4) cy = gh + 0.4;
  if (cy < 0.4) cy = 0.4;
  // плечевой сдвиг вправо для прицела
  const sx = Math.cos(c.yaw) * 0.5, sz = -Math.sin(c.yaw) * 0.5;
  cam.position.set(cx + sx, cy, cz + sz);
  cam.lookAt(tx + sx, ty, tz + sz);
  // время суток
  const ang = (GAME.time - 0.25) * Math.PI * 2;
  const elev = Math.sin(ang);
  const sunDir = new THREE.Vector3(Math.cos(ang), Math.max(elev, -1), 0.35).normalize();
  const day = smooth(-0.12, 0.25, elev), sunset = (1 - smooth(0.05, 0.4, Math.abs(elev))) * smooth(-0.15, 0.05, elev);
  const top = _sky.nTop.clone().lerp(_sky.dayTop, day).lerp(_sky.setTop, sunset * 0.5);
  const hor = _sky.nHor.clone().lerp(_sky.dayHor, day).lerp(_sky.setHor, sunset * 0.8);
  const U = WORLD.sky.material.uniforms;
  U.top.value.copy(top); U.horizon.value.copy(hor); U.sunDir.value.copy(sunDir); U.moonDir.value.set(-sunDir.x, -sunDir.y, -sunDir.z);
  U.dayK.value = day; GAME.dayK = day; U.setK.value = sunset;
  U.sunCol.value.setRGB(1, lerp(0.6, 0.95, smooth(0, 0.4, elev)), lerp(0.4, 0.8, smooth(0, 0.4, elev)));
  U.cloudCol.value.setRGB(lerp(0.16, 1, day) + sunset * 0.25, lerp(0.18, 1, day) + sunset * 0.05, lerp(0.28, 1, day) - sunset * 0.1);
  U.cloudShade.value.setRGB(lerp(0.1, 0.74, day) + sunset * 0.2, lerp(0.12, 0.8, day), lerp(0.2, 0.93, day));
  const WU = WORLD.water.material.uniforms;
  WU.time.value = GFX.time.value; WU.sunDir.value.copy(sunDir); WU.skyCol.value.copy(hor); if (WU.skyTop) WU.skyTop.value.copy(top); WU.lightK.value = lerp(0.22, 1, day);
  WU.sunCol.value.copy(U.sunCol.value).multiplyScalar(smooth(-0.05, 0.2, elev));
  if (GFX.winMat) {
    GFX.winMat.color.setRGB(1.5, 1.1, 0.55);
    const WN = GFX.winMat.userData.U;
    if (WN) { WN.uCam.value.copy(cam.position); WN.uNight.value = 1 - smooth(0.15, 0.6, day); WN.uSkyTop.value.copy(top); WN.uSkyHor.value.copy(hor); }
  }
  if (GFX.post) GFX.post.mComp.uniforms.warm.value = sunset * 2 + 0.4;
  WORLD.sky.position.copy(cam.position);
  WORLD.stars.position.copy(cam.position);
  WORLD.stars.material.opacity = 1 - smooth(-0.2, 0.05, elev);
  GAME.scene.fog.color.copy(hor);
  const S = GAME.sun;
  if (elev > -0.08) {
    S.position.set(p.x + sunDir.x * 100, p.y + sunDir.y * 100, p.z + sunDir.z * 100);
    S.color.setRGB(1, lerp(0.7, 0.95, smooth(0, 0.4, elev)), lerp(0.5, 0.85, smooth(0, 0.4, elev)));
    S.intensity = 1.0 * smooth(-0.08, 0.15, elev);
  } else {
    S.position.set(p.x - sunDir.x * 100, p.y - sunDir.y * 100, p.z - sunDir.z * 100);
    S.color.setRGB(0.55, 0.65, 1); S.intensity = 0.22;
  }
  S.target.position.set(p.x, p.y, p.z);
  GAME.hemi.intensity = lerp(0.22, 0.52, day);
  GAME.hemi.color.setRGB(lerp(0.4, 0.86, day), lerp(0.5, 0.93, day), lerp(0.85, 1, day));
  // отражённый от земли тёплый свет: теневые стороны стволов и стен не чернеют
  GAME.hemi.groundColor.setRGB(lerp(0.14, 0.7, day), lerp(0.15, 0.62, day), lerp(0.2, 0.46, day));
  GAME.amb.intensity = lerp(0.12, 0.15, day);
  // источники света
  GAME.lightT -= dt;
  if (GAME.lightT <= 0) {
    GAME.lightT = 0.4;
    for (const q of BUILD.pieces) if (q.mesh) q.mesh.visible = Math.abs(q.x - p.x) + Math.abs(q.z - p.z) < 260;
    const srcs = [];
    for (const q of piecesNear(p.x, p.z, 45)) if (q.light && !srcs.includes(q)) srcs.push(q);
    srcs.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    GAME.lightSrcs = srcs.slice(0, 4);
  }
  const L = GAME.plights, srcs = GAME.lightSrcs || [];
  const nightK = 1 - day * 0.7;
  for (let i = 0; i < 4; i++) {
    const s = srcs[i];
    if (s) { L[i].position.set(s.x, s.y + s.light.y, s.z); L[i].color.setHex(s.light.color); L[i].intensity = s.light.intensity * nightK * (0.85 + Math.random() * 0.15); }
    else L[i].intensity = 0;
  }
  if (heldId() === 'torch') { const h = new THREE.Vector3(); GAME.model.hand.getWorldPosition(h); L[4].position.set(h.x, h.y + 0.6, h.z); L[4].intensity = 1.8 * nightK; L[4].color.setHex(0xffa040); }
  else L[4].intensity = 0;
  for (const q of srcs) if (q.flames) q.flames.forEach((f, k) => {
    const t = GAME.now + k * 1.7 + q.x * 0.1;
    f.scale.set(1 + Math.sin(t * 9.3) * 0.08, 0.85 + Math.sin(t * 13) * 0.12 + Math.sin(t * 23.7) * 0.07, 1 + Math.cos(t * 8.1) * 0.08);
    f.rotation.y += 0.02 * (k ? -1 : 1);
  });
}

function render3(dt) {
  if (!GAME.started) return;
  if (!GAME.paused) {
    findInteract();
    updateBuildGhost();
  }
  updateCameraAndLight(dt);
  GFX.time.value += dt;
  updateDecoGrass(GAME.player.x, GAME.player.z);
  refreshNear(GAME.player.x, GAME.player.z);
  updateTerrainLod(GAME.player.x, GAME.player.z);
  GFX.player.value.set(GAME.player.x, GAME.player.y, GAME.player.z);
  updateRealmAnim(dt);
  if (!SMOKE.pts || SMOKE.pts.parent !== GAME.scene) initSmoke(GAME.scene);
  updateSmoke(dt, GAME.player.x, GAME.player.z, GAME.dayK === undefined ? 1 : GAME.dayK);
  if (GFX.post) GFX.post.render(GAME.renderer, GAME.scene, GAME.camera);
  else GAME.renderer.render(GAME.scene, GAME.camera);
}
