// ====== Ядро игры: игрок, монстры, бой, задания, профессии, сохранение ======
'use strict';

const SAVE_KEY = 'sword_words_save_v1';
const RANK_PT = [3, 5, 8, 12, 18, 25, 40];
const RANK_GOLD = [6, 10, 16, 26, 40, 60, 90];
const SHOP_STOCK = {
  shop: ['bread', 'apple', 'hp_small', 'mp_potion', 'cloth', 'short_bow', 'oak_staff', 'leather_armor'],
  smith: ['wooden_sword', 'iron_sword', 'short_bow', 'hunter_bow', 'oak_staff', 'leather_armor', 'iron_armor'],
  smith_cap: ['knight_sword', 'knight_armor', 'mage_staff'],
  alchemy: ['hp_small', 'mp_potion', 'hp_big'],
  alchemy_cap: ['elixir'],
  tavern: ['bread', 'cooked_fish', 'steak', 'stew'],
};
const HORSE_PRICE = 400, HOUSE_PRICE = 2000;

const G = {
  world: null, player: null,
  monsters: [], projectiles: [], particles: [], texts: [], villagers: [], campfires: [],
  dayTime: 0.3, dayLen: 540, dayCount: 1, now: 0,
  paused: true, started: false,
  cam: { x: 0, y: 0 }, zoom: 2,
  questBoards: {}, questSeq: 1,
  keys: {}, mouse: { x: 0, y: 0, down: false, active: false, lastMove: 0 },
  joy: { x: 0, y: 0, active: false }, touchAttack: false,
  interact: null, spawnT: 0, fogT: 0, saveT: 0, lastTown: null, lastRegion: -1,
  shake: 0,

  isNight() { const d = this.dayTime; return d > 0.8 || d < 0.2; },
  darkness() {
    const d = this.dayTime;
    if (d >= 0.26 && d <= 0.72) return 0;
    if (d > 0.72 && d < 0.82) return (d - 0.72) / 0.1 * 0.68;
    if (d >= 0.18 && d < 0.26) return (1 - (d - 0.18) / 0.08) * 0.68;
    return 0.68;
  },
  timeStr() { const h = Math.floor(this.dayTime * 24), m = Math.floor((this.dayTime * 24 - h) * 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; },

  addParticle(x, y, vx, vy, color, life, size) {
    if (this.particles.length > 400) return;
    this.particles.push({ x, y, vx, vy, color, life, max: life, size: size || 3 });
  },
  burst(x, y, color, n = 10, sp = 120) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = Math.random() * sp; this.addParticle(x, y, Math.cos(a) * s, Math.sin(a) * s, color, 0.4 + Math.random() * 0.4, 2 + Math.random() * 3); }
  },
  floatText(x, y, text, color, big) { this.texts.push({ x, y, text, color, life: 1.1, big }); },
  log(msg, color) { UI.log(msg, color); },
};

// ---------- Игрок ----------
function newPlayer(name, kingdom, look) {
  const w = G.world;
  const cap = w.towns.find(t => t.capital && t.kingdom === kingdom);
  const profs = {};
  for (const k in PROFS) profs[k] = { lvl: 1, xp: 0 };
  return {
    name, look, kingdom,
    x: cap.x * TILE + 16, y: (cap.y + 3) * TILE + 16,
    face: { x: 0, y: 1 }, aim: Math.PI / 2,
    lvl: 1, xp: 0, hp: 100, mp: 50, gold: 40,
    inv: { bread: 3, hp_small: 2, apple: 2 }, equip: { weapon: 'wooden_sword', armor: 'cloth' },
    profs, rankPts: 0, quests: [],
    horse: false, mounted: false, house: null, stash: {},
    respawn: cap.id, discovered: [cap.id], kills: 0, dragonSlain: false, killedElites: [],
    atkCd: 0, spellCd: 0, rollCd: 0, rollT: 0, rollDir: { x: 0, y: 1 }, invuln: 0, lastHit: -99, swing: 0,
    action: null, moving: false, anim: 0, buffAtk: 0, hotbar: ['hp_small', 'mp_potion', 'bread'],
  };
}
function pMaxHp(p) { return 100 + (p.lvl - 1) * 15; }
function pMaxMp(p) { return 50 + (p.lvl - 1) * 6; }
function pAtk(p) { const w = ITEMS[p.equip.weapon]; let a = 5 + (p.lvl - 1) * 2 + (w ? w.atk : 0); if (p.buffAtk > G.now) a *= 1.25; return a; }
function pDef(p) { const a = ITEMS[p.equip.armor]; return (a ? a.def : 0) + Math.floor((p.lvl - 1) / 3); }
function pWeaponType(p) { const w = ITEMS[p.equip.weapon]; return w ? w.wtype : 'melee'; }
function rankIndex(p) { let r = 0; for (let i = 0; i < RANK_POINTS.length; i++) if (p.rankPts >= RANK_POINTS[i]) r = i; return r; }

function countItem(id) { return G.player.inv[id] || 0; }
function addItem(id, n = 1, silent) {
  const p = G.player;
  p.inv[id] = (p.inv[id] || 0) + n;
  if (!silent) G.log(`+${n} ${ITEMS[id].icon} ${ITEMS[id].name}`, '#cfe');
}
function hasItems(need) { for (const k in need) if (countItem(k) < need[k]) return false; return true; }
function removeItems(need) { const p = G.player; for (const k in need) { p.inv[k] -= need[k]; if (p.inv[k] <= 0) delete p.inv[k]; } }
function removeItem(id, n = 1) { removeItems({ [id]: n }); }

function gainXp(n) {
  const p = G.player;
  p.xp += Math.round(n);
  while (p.xp >= playerXpNeed(p.lvl)) {
    p.xp -= playerXpNeed(p.lvl); p.lvl++;
    p.hp = pMaxHp(p); p.mp = pMaxMp(p);
    G.log(`🌟 Новый уровень: ${p.lvl}! Здоровье и сила растут.`, '#ffd700');
    G.floatText(p.x, p.y - 40, `УРОВЕНЬ ${p.lvl}!`, '#ffd700', true);
    G.burst(p.x, p.y, '#ffd700', 30, 200);
    UI.sfx('level');
  }
}
function gainProfXp(key, n) {
  const pr = G.player.profs[key];
  pr.xp += n;
  while (pr.xp >= profXpNeed(pr.lvl)) {
    pr.xp -= profXpNeed(pr.lvl); pr.lvl++;
    G.log(`${PROFS[key].icon} Профессия «${PROFS[key].name}» — уровень ${pr.lvl}!`, '#9f9');
    G.floatText(G.player.x, G.player.y - 50, `${PROFS[key].icon} ${PROFS[key].name} ${pr.lvl}`, '#9f9', true);
    UI.sfx('level');
  }
}
function gainRankPts(n) {
  const p = G.player; const before = rankIndex(p);
  p.rankPts += n;
  const after = rankIndex(p);
  if (after > before) {
    G.log(`🏅 Гильдия повысила ваш ранг до «${RANKS[after]}» — ${RANK_TITLES[after]}!`, RANK_COLORS[after]);
    G.floatText(p.x, p.y - 60, `РАНГ ${RANKS[after]}!`, RANK_COLORS[after], true);
    UI.sfx('level');
  }
}

// ---------- Коллизии ----------
function canStand(x, y, r, isMonster) {
  const w = G.world;
  const pts = [[x - r * 0.7, y + 2], [x + r * 0.7, y + 2], [x - r * 0.7, y + 11], [x + r * 0.7, y + 11]];
  for (const [px, py] of pts) {
    const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
    if (!w.walkable(tx, ty)) return false;
    if (isMonster && G.townMask[ty * w.W + tx]) return false;
  }
  return true;
}
function moveEntity(e, dx, dy, r, isMonster) {
  if (dx && canStand(e.x + dx, e.y, r, isMonster)) e.x += dx;
  if (dy && canStand(e.x, e.y + dy, r, isMonster)) e.y += dy;
}

// ---------- Инициализация ----------
function initWorld(seed) {
  G.world = new World(seed);
  const w = G.world;
  G.townMask = new Uint8Array(w.W * w.H);
  for (const t of w.towns) {
    const R2 = t.rad + 3;
    for (let dy = -R2; dy <= R2; dy++) for (let dx = -R2; dx <= R2; dx++) {
      const x = t.x + dx, y = t.y + dy; if (w.inb(x, y)) G.townMask[w.idx(x, y)] = 1;
    }
  }
  G.fog = new Uint8Array(w.W * w.H);
  G.worldImg = buildWorldImage(w);
  invalidateChunks();
  // жители
  G.villagers = [];
  const rng = mulberry32(seed + 5);
  for (const t of w.towns) {
    const n = t.capital ? 6 : 3;
    for (let i = 0; i < n; i++) {
      G.villagers.push(makeVillager(t, rng));
    }
    for (const gd of t.guards) G.villagers.push({ guard: true, x: gd.x * TILE + 16, y: gd.y * TILE + 16, town: t.id, name: 'Стражник', kingdom: t.kingdom, face: { x: 0, y: 1 }, anim: 0 });
  }
  // NPC зданий
  for (const b of w.buildings) if (b.npc) b.npcName = NPC_NAMES[Math.floor(rng() * NPC_NAMES.length)];
  G.monsters = []; G.projectiles = []; G.particles = []; G.texts = []; G.campfires = [];
  G.questBoards = {};
}
function makeVillager(t, rng) {
  const cols = ['#a33', '#3a6', '#36a', '#a83', '#738', '#2aa', '#999'];
  return {
    x: (t.x + (rng() - 0.5) * 6) * TILE, y: (t.y + (rng() - 0.5) * 6) * TILE, town: t.id,
    name: NPC_NAMES[Math.floor(rng() * NPC_NAMES.length)], body: cols[Math.floor(rng() * cols.length)],
    hair: ['#3a2a1a', '#c84', '#eee', '#222', '#a52'][Math.floor(rng() * 5)],
    target: null, wait: rng() * 3, face: { x: 0, y: 1 }, anim: 0, moving: false,
    line: VILLAGER_LINES[Math.floor(rng() * VILLAGER_LINES.length)],
  };
}

function startNewGame(name, kingdom, look) {
  const seed = Math.floor(Math.random() * 1e9);
  initWorld(seed);
  G.player = newPlayer(name || 'Герой', kingdom, look);
  G.dayTime = 0.3; G.dayCount = 1; G.now = 0;
  G.started = true; G.paused = false;
  G.lastTown = null; G.lastRegion = -1;
  revealFog(true);
  G.log(`Добро пожаловать, ${G.player.name}! Вы прибыли в ${KINGDOMS[kingdom].capital}, столицу ${KINGDOMS[kingdom].short}.`, '#ffd');
  G.log('Загляните в Гильдию авантюристов ⚔️ за первыми заданиями. Подсказки — в меню ☰.', '#ffd');
  saveGame(true);
}

// ---------- Сохранение ----------
function packFog() {
  const f = G.fog, out = new Uint8Array(Math.ceil(f.length / 8));
  for (let i = 0; i < f.length; i++) if (f[i]) out[i >> 3] |= 1 << (i & 7);
  let s = ''; for (let i = 0; i < out.length; i++) s += String.fromCharCode(out[i]);
  return btoa(s);
}
function unpackFog(str) {
  const s = atob(str), f = G.fog;
  for (let i = 0; i < f.length; i++) f[i] = (s.charCodeAt(i >> 3) >> (i & 7)) & 1;
}
function saveGame(silent) {
  if (!G.started) return;
  try {
    const p = G.player;
    const data = {
      v: 1, seed: G.world.seed, dayTime: G.dayTime, dayCount: G.dayCount, now: G.now,
      player: Object.assign({}, p, { action: null }), chests: [...G.world.openedChests], fog: packFog(), questSeq: G.questSeq,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    if (!silent) G.log('💾 Игра сохранена', '#aaf');
  } catch (e) { console.warn(e); if (!silent) G.log('Не удалось сохранить игру', '#f88'); }
}
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
function loadGame() {
  const data = JSON.parse(localStorage.getItem(SAVE_KEY));
  initWorld(data.seed);
  for (const i of data.chests) { G.world.res[i] = 0; G.world.openedChests.add(i); }
  unpackFog(data.fog);
  G.player = Object.assign(newPlayer('x', 0), data.player);
  for (const k in PROFS) if (!G.player.profs[k]) G.player.profs[k] = { lvl: 1, xp: 0 };
  G.player.atkCd = G.player.spellCd = G.player.rollCd = G.player.rollT = G.player.invuln = 0;
  G.player.lastHit = -99; G.player.buffAtk = 0;
  G.dayTime = data.dayTime; G.dayCount = data.dayCount; G.now = 0;
  G.questSeq = data.questSeq || 1;
  G.started = true; G.paused = false; G.lastTown = null; G.lastRegion = -1;
  G.log(`С возвращением, ${G.player.name}!`, '#ffd');
}

// ---------- Туман войны ----------
function revealFog(force) {
  const p = G.player, w = G.world;
  const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE), R = 15;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    if (dx * dx + dy * dy > R * R) continue;
    const x = tx + dx, y = ty + dy;
    if (w.inb(x, y)) G.fog[w.idx(x, y)] = 1;
  }
}

// ---------- Обновление ----------
function update(dt) {
  if (!G.started || G.paused) return;
  const p = G.player, w = G.world;
  G.now += dt;
  const prevNight = G.isNight();
  G.dayTime += dt / G.dayLen;
  if (G.dayTime >= 1) { G.dayTime -= 1; G.dayCount++; G.log(`☀️ Наступил день ${G.dayCount}. Доски заданий обновлены.`, '#ffd'); }
  if (!prevNight && G.isNight()) G.log('🌙 Наступает ночь. Монстры становятся активнее...', '#aaf');
  w.update(G.now);
  updatePlayer(dt);
  updateMonsters(dt);
  updateProjectiles(dt);
  updateVillagers(dt);
  // частицы
  for (const pt of G.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.92; pt.vy *= 0.92; pt.life -= dt; }
  G.particles = G.particles.filter(pt => pt.life > 0);
  for (const t of G.texts) { t.y -= 30 * dt; t.life -= dt; }
  G.texts = G.texts.filter(t => t.life > 0);
  G.campfires = G.campfires.filter(c => c.until > G.now);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 20);
  // спавн
  G.spawnT -= dt;
  if (G.spawnT <= 0) { G.spawnT = 0.8; spawnMonsters(); }
  G.fogT -= dt;
  if (G.fogT <= 0) { G.fogT = 0.4; revealFog(); checkLocation(); }
  G.saveT += dt;
  if (G.saveT > 60) { G.saveT = 0; saveGame(true); }
  findInteraction();
}

function getInputDir() {
  let x = 0, y = 0;
  const k = G.keys;
  if (k['KeyW'] || k['ArrowUp']) y -= 1;
  if (k['KeyS'] || k['ArrowDown']) y += 1;
  if (k['KeyA'] || k['ArrowLeft']) x -= 1;
  if (k['KeyD'] || k['ArrowRight']) x += 1;
  if (G.joy.active) { x = G.joy.x; y = G.joy.y; }
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  return { x, y, l: Math.min(1, l) };
}

function updatePlayer(dt) {
  const p = G.player, w = G.world;
  p.atkCd -= dt; p.spellCd -= dt; p.rollCd -= dt; p.invuln -= dt; p.swing = Math.max(0, p.swing - dt * 4);
  const inp = getInputDir();
  p.moving = false;
  // действие (сбор/рыбалка)
  if (p.action) {
    if (inp.l > 0.2) { cancelAction('Действие прервано'); }
    else updateAction(dt);
  }
  // перекат
  if (p.rollT > 0) {
    p.rollT -= dt;
    moveEntity(p, p.rollDir.x * 420 * dt, p.rollDir.y * 420 * dt, 10);
    if (Math.random() < 0.6) G.addParticle(p.x, p.y + 10, 0, 0, 'rgba(200,190,170,0.6)', 0.4, 4);
  } else if (inp.l > 0.1) {
    const t = w.tile(Math.floor(p.x / TILE), Math.floor((p.y + 8) / TILE));
    let sp = 150 * (TILE_SPEED[t] || 1) * (p.mounted ? 1.8 : 1);
    if (p.mounted && (t === T.MOUNTAIN || t === T.SWAMP)) sp *= 0.8;
    moveEntity(p, inp.x * sp * dt * inp.l, inp.y * sp * dt * inp.l, 10);
    p.face = { x: inp.x, y: inp.y };
    p.moving = true; p.anim += dt * (p.mounted ? 1.4 : 1);
  }
  // прицел
  const wt = pWeaponType(p);
  if (G.mouse.active && performance.now() - G.mouse.lastMove < 4000) {
    const wx = G.cam.x + G.mouse.x / G.zoom, wy = G.cam.y + G.mouse.y / G.zoom;
    p.aim = Math.atan2(wy - (p.y - 4), wx - p.x);
  } else {
    const range = wt === 'melee' ? 120 : 380;
    let best = null, bd = range;
    for (const m of G.monsters) { const d = Math.hypot(m.x - p.x, m.y - p.y); if (d < bd) { bd = d; best = m; } }
    if (best) p.aim = Math.atan2(best.y - p.y, best.x - p.x);
    else if (p.moving) p.aim = Math.atan2(p.face.y, p.face.x);
  }
  // атака
  if ((G.mouse.down || G.keys['Space'] || G.touchAttack) && !G.panelOpen) tryAttack();
  // регенерация
  const inCombat = G.now - p.lastHit < 6;
  const nearFire = G.campfires.some(c => Math.hypot(c.x - p.x, c.y - p.y) < 90);
  const inTown = !!G.world.townAt(Math.floor(p.x / TILE), Math.floor(p.y / TILE));
  let reg = inCombat ? 0 : (nearFire || inTown ? 0.04 : 0.012);
  p.hp = Math.min(pMaxHp(p), p.hp + pMaxHp(p) * reg * dt);
  p.mp = Math.min(pMaxMp(p), p.mp + (1.5 + (nearFire ? 3 : 0)) * dt);
}

function tryAttack() {
  const p = G.player;
  if (p.atkCd > 0 || p.rollT > 0) return;
  if (p.action) cancelAction();
  if (p.mounted) { p.mounted = false; G.log('Вы спешились для боя', '#ccc'); }
  const wt = pWeaponType(p);
  const atk = pAtk(p);
  const crit = Math.random() < 0.1;
  const dmg = Math.round(atk * (0.85 + Math.random() * 0.3) * (crit ? 1.8 : 1));
  const ax = Math.cos(p.aim), ay = Math.sin(p.aim);
  if (wt === 'melee') {
    p.atkCd = 0.38; p.swing = 1;
    UI.sfx('swing');
    const reach = 62;
    for (const m of G.monsters) {
      const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy);
      if (d > reach + m.def.r * (m.elite ? 1.3 : 1)) continue;
      const ang = Math.abs(angleDiff(Math.atan2(dy, dx), p.aim));
      if (ang < 1.25 || d < 22) hitMonster(m, dmg, ax * 180, ay * 180, crit);
    }
    for (let i = 0; i < 6; i++) { const a = p.aim - 1 + i * 0.4; G.addParticle(p.x + Math.cos(a) * 40, p.y - 4 + Math.sin(a) * 40, Math.cos(a) * 30, Math.sin(a) * 30, 'rgba(255,255,255,0.7)', 0.15, 3); }
  } else if (wt === 'bow') {
    p.atkCd = 0.5;
    UI.sfx('bow');
    G.projectiles.push({ x: p.x, y: p.y - 4, vx: ax * 560, vy: ay * 560, life: 0.9, dmg, crit, from: 'p', kind: 'arrow', r: 6 });
  } else {
    p.atkCd = 0.55;
    UI.sfx('magic');
    G.projectiles.push({ x: p.x, y: p.y - 4, vx: ax * 440, vy: ay * 440, life: 1, dmg, crit, from: 'p', kind: 'bolt', r: 8 });
  }
}
function castFireball() {
  const p = G.player;
  if (p.spellCd > 0 || !G.started || G.paused) return;
  const cost = 15;
  if (p.mp < cost) { G.floatText(p.x, p.y - 30, 'Мало маны', '#88f'); return; }
  if (p.mounted) p.mounted = false;
  p.mp -= cost; p.spellCd = 0.9;
  const staff = pWeaponType(p) === 'staff';
  const base = 8 + p.lvl * 3 + (staff ? ITEMS[p.equip.weapon].atk * 1.6 : ITEMS[p.equip.weapon].atk * 0.5);
  const dmg = Math.round(base * (0.9 + Math.random() * 0.2) * (p.buffAtk > G.now ? 1.25 : 1));
  const ax = Math.cos(p.aim), ay = Math.sin(p.aim);
  UI.sfx('fire');
  G.projectiles.push({ x: p.x, y: p.y - 4, vx: ax * 380, vy: ay * 380, life: 1.1, dmg, from: 'p', kind: 'fireball', r: 10, aoe: 70 });
}
function doRoll() {
  const p = G.player;
  if (p.rollCd > 0 || !G.started || G.paused) return;
  const inp = getInputDir();
  let dx = inp.x, dy = inp.y;
  if (Math.hypot(dx, dy) < 0.1) { dx = Math.cos(p.aim); dy = Math.sin(p.aim); }
  const l = Math.hypot(dx, dy); p.rollDir = { x: dx / l, y: dy / l };
  p.rollT = 0.22; p.rollCd = 0.75; p.invuln = 0.3;
  if (p.action) cancelAction();
}
function toggleMount() {
  const p = G.player;
  if (!p.horse) { G.log('У вас нет коня. Купите его в конюшне 🐎 любой столицы.', '#ccc'); return; }
  p.mounted = !p.mounted;
  G.log(p.mounted ? '🐎 Вы оседлали коня' : 'Вы спешились', '#ccc');
}
function angleDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

function useItem(id) {
  const p = G.player, it = ITEMS[id];
  if (!it || !countItem(id)) { G.floatText(p.x, p.y - 30, 'Нет предмета', '#aaa'); return; }
  if (it.type === 'use') {
    if (it.heal && p.hp >= pMaxHp(p) && (!it.mana || p.mp >= pMaxMp(p))) { G.floatText(p.x, p.y - 30, 'Здоровье полное', '#aaa'); return; }
    removeItem(id);
    if (it.heal) { p.hp = Math.min(pMaxHp(p), p.hp + it.heal); G.floatText(p.x, p.y - 30, `+${Math.min(it.heal, 9999)} ❤`, '#5f5'); }
    if (it.mana) { p.mp = Math.min(pMaxMp(p), p.mp + it.mana); G.floatText(p.x + 10, p.y - 40, `+${Math.min(it.mana, 9999)} ✦`, '#5af'); }
    UI.sfx('drink');
  } else if (it.type === 'weapon') { p.equip.weapon = id; G.log(`Экипировано: ${it.icon} ${it.name}`, '#cfe'); }
  else if (it.type === 'armor') { p.equip.armor = id; G.log(`Экипировано: ${it.icon} ${it.name}`, '#cfe'); }
}

function makeCampfire() {
  const p = G.player;
  if (countItem('wood') < 3) { G.log('Нужно 3 🪵 древесины для костра', '#f99'); return false; }
  removeItem('wood', 3);
  G.campfires.push({ x: p.x + Math.cos(p.aim) * 30, y: p.y + Math.sin(p.aim) * 30 + 6, until: G.now + 240 });
  G.log('🔥 Вы развели костёр. У огня можно готовить и отдыхать.', '#fc8');
  return true;
}

// ---------- Взаимодействие ----------
function findInteraction() {
  const p = G.player, w = G.world;
  const ptx = p.x / TILE, pty = (p.y + 6) / TILE;
  let best = null, bd = 1.6;
  const consider = (d, obj) => { if (d < bd) { bd = d; best = obj; } };
  for (const b of w.buildings) {
    if (!b.npc || Math.abs(b.x - ptx) > 12 || Math.abs(b.y - pty) > 12) continue;
    consider(Math.hypot(b.npc.x + 0.5 - ptx, b.npc.y + 0.5 - pty), { kind: 'building', b, label: `${BUILDING_INFO[b.type].name}` });
  }
  for (const bd2 of w.boards) consider(Math.hypot(bd2.x + 0.5 - ptx, bd2.y + 0.5 - pty), { kind: 'board', board: bd2, label: 'Доска заданий' });
  for (const v of G.villagers) {
    const d = Math.hypot(v.x / TILE - ptx, v.y / TILE - pty);
    if (d < 1.4) consider(d + 0.1, { kind: 'talk', v, label: `Говорить: ${v.name}` });
  }
  for (const c of G.campfires) consider(Math.hypot(c.x / TILE - ptx, c.y / TILE - pty), { kind: 'campfire', label: 'Костёр: готовить' });
  if (!best) {
    // ресурсы
    const cx = Math.floor(p.x / TILE), cy = Math.floor((p.y + 6) / TILE);
    let rb = 1.5;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx, y = cy + dy;
      if (!w.inb(x, y)) continue;
      const r = w.res[w.idx(x, y)];
      if (!r) continue;
      const d = Math.hypot(x + 0.5 - ptx, y + 0.6 - pty);
      if (d < rb) { rb = d; const info = RES_INFO[r]; best = { kind: 'res', x, y, r, label: `${info.verb}: ${info.name}` }; }
    }
  }
  if (!best && !p.mounted) {
    // вода рядом — рыбалка
    const cx = Math.floor(p.x / TILE), cy = Math.floor((p.y + 6) / TILE);
    const fx = Math.round(Math.cos(p.aim)), fy = Math.round(Math.sin(p.aim));
    const cand = [[fx, fy], [0, 1], [0, -1], [1, 0], [-1, 0]];
    for (const [dx, dy] of cand) {
      const t = w.tile(cx + dx, cy + dy);
      if (t === T.WATER || t === T.DEEP) { best = { kind: 'fish', x: cx + dx, y: cy + dy, deep: t === T.DEEP, label: 'Рыбачить' }; break; }
    }
  }
  G.interact = best;
}

function doInteract() {
  const p = G.player, it = G.interact;
  if (!G.started || G.paused) return;
  if (p.action && p.action.type === 'fish') { fishHook(); return; }
  if (!it) return;
  if (p.action) return;
  if (it.kind === 'building') UI.openBuilding(it.b);
  else if (it.kind === 'board') UI.openGuild(G.world.towns[it.board.town], true);
  else if (it.kind === 'talk') talkTo(it.v);
  else if (it.kind === 'campfire') UI.openCrafting('cook', 'Костёр');
  else if (it.kind === 'res') startGather(it);
  else if (it.kind === 'fish') startFishing(it);
}
function talkTo(v) {
  const p = G.player;
  let line = v.line;
  if (v.guard) line = ['Проходи, путник. В городе монстры тебя не тронут.', 'Слава короне!', 'Ночью ворота не закрываем — но будь осторожен за стенами.'][Math.floor(Math.random() * 3)];
  else if (Math.random() < 0.4) line = RUMORS[Math.floor(Math.random() * RUMORS.length)];
  G.floatText(v.x, v.y - 40, '💬', '#fff');
  G.log(`<b>${v.name}:</b> «${line}»`, '#eee');
}

function startGather(it) {
  const p = G.player;
  const info = RES_INFO[it.r];
  if (p.mounted) { G.log('Сначала спешьтесь (R)', '#ccc'); return; }
  if (info.prof && p.profs[info.prof].lvl < info.lvl) {
    G.log(`Нужен навык «${PROFS[info.prof].name}» уровня ${info.lvl} (у вас ${p.profs[info.prof].lvl})`, '#f99');
    return;
  }
  const lvl = info.prof ? p.profs[info.prof].lvl : 1;
  const time = info.time * Math.max(0.35, 1 - (lvl - info.lvl) * 0.05);
  p.action = { type: 'gather', x: it.x, y: it.y, r: it.r, t: 0, total: time };
  UI.sfx(info.prof === 'mine' ? 'mine' : 'chop');
}
function updateAction(dt) {
  const p = G.player, a = p.action, w = G.world;
  if (a.type === 'gather') {
    a.t += dt;
    if (Math.random() < dt * 4) {
      G.addParticle(a.x * TILE + 16, a.y * TILE + 14, (Math.random() - 0.5) * 80, -60, a.r === R.ROCK || a.r === R.IRON || a.r === R.GOLD || a.r === R.CRYSTAL ? '#aaa' : '#8c6', 0.4, 3);
      UI.sfx(RES_INFO[a.r].prof === 'mine' ? 'mine' : 'chop');
    }
    if (w.res[w.idx(a.x, a.y)] !== a.r) { p.action = null; return; }
    if (a.t >= a.total) { finishGather(a); p.action = null; }
  } else if (a.type === 'fish') {
    a.t -= dt;
    if (a.phase === 'wait' && a.t <= 0) {
      a.phase = 'bite'; a.t = 0.9 + p.profs.fish.lvl * 0.03;
      G.floatText(p.x, p.y - 44, '❗ Клюёт!', '#ff5', true);
      UI.sfx('bite');
    } else if (a.phase === 'bite' && a.t <= 0) {
      G.log('Рыба сорвалась...', '#aaa'); p.action = null;
    }
  }
}
function finishGather(a) {
  const p = G.player, w = G.world, i = w.idx(a.x, a.y);
  const info = RES_INFO[a.r];
  if (a.r === R.CHEST) { openChest(a.x, a.y); w.deplete(i, G.now); return; }
  const lvl = p.profs[info.prof].lvl;
  let n = 1 + (Math.random() < lvl * 0.03 ? 1 : 0) + (Math.random() < lvl * 0.01 ? 1 : 0);
  addItem(info.item, n);
  for (const [id, ch] of info.extra) if (Math.random() < ch) addItem(id, 1);
  gainProfXp(info.prof, info.xp);
  gainXp(info.xp * 0.3);
  w.deplete(i, G.now);
  G.burst(a.x * TILE + 16, a.y * TILE + 16, '#cb9', 8, 80);
}
function openChest(x, y) {
  const w = G.world, lvl = w.dangerLevel(x, y);
  const gold = Math.round((20 + Math.random() * 40) * (1 + lvl * 0.4));
  G.player.gold += gold;
  G.log(`🎁 Сундук! +${gold} 💰`, '#ffd700');
  const pool = lvl < 6 ? ['hp_small', 'bread', 'iron_ore', 'herb', 'mp_potion', 'leather_armor', 'short_bow']
    : lvl < 14 ? ['hp_small', 'hp_big', 'gold_ore', 'mp_potion', 'iron_sword', 'iron_armor', 'hunter_bow', 'mage_staff', 'crystal']
      : ['hp_big', 'crystal', 'elixir', 'knight_sword', 'knight_armor', 'elven_bow', 'gold_ore', 'golem_core'];
  const n = 1 + Math.floor(Math.random() * 3);
  for (let k = 0; k < n; k++) addItem(pool[Math.floor(Math.random() * pool.length)], 1);
  G.burst(x * TILE + 16, y * TILE + 16, '#ffd700', 25, 160);
  UI.sfx('coin');
}
function startFishing(it) {
  const p = G.player;
  p.action = { type: 'fish', phase: 'wait', t: 2 + Math.random() * 4, x: it.x, y: it.y, deep: it.deep };
  G.log('🎣 Вы забросили удочку... Жмите «Действие», когда клюнет!', '#adf');
}
function fishHook() {
  const p = G.player, a = p.action;
  if (a.phase !== 'bite') { G.log('Слишком рано! Рыба уплыла.', '#aaa'); p.action = null; return; }
  const lvl = p.profs.fish.lvl;
  const r = Math.random();
  let id = 'fish';
  if (lvl >= 10 && r < 0.03 + lvl * 0.002) id = 'golden_fish';
  else if (lvl >= 3 && r < 0.2 + lvl * 0.02 + (a.deep ? 0.1 : 0)) id = 'salmon';
  addItem(id, 1);
  gainProfXp('fish', id === 'fish' ? 7 : id === 'salmon' ? 15 : 60);
  gainXp(3);
  G.burst(a.x * TILE + 16, a.y * TILE + 16, '#9df', 12, 100);
  UI.sfx('splash');
  p.action = null;
}
function cancelAction(msg) {
  const p = G.player;
  if (msg && p.action) G.floatText(p.x, p.y - 30, msg, '#aaa');
  p.action = null;
}

// ---------- Крафт ----------
function craft(recipe, times = 1) {
  const p = G.player;
  let made = 0;
  for (let k = 0; k < times; k++) {
    if (p.profs[recipe.prof].lvl < recipe.lvl || !hasItems(recipe.need)) break;
    removeItems(recipe.need);
    addItem(recipe.id, 1, true);
    gainProfXp(recipe.prof, recipe.xp);
    gainXp(recipe.xp * 0.25);
    made++;
  }
  if (made) { G.log(`Создано: ${ITEMS[recipe.id].icon} ${ITEMS[recipe.id].name} ×${made}`, '#cfe'); UI.sfx(recipe.prof === 'smith' ? 'anvil' : 'craft'); }
  return made;
}

// ---------- Торговля ----------
function sellPrice(id) { return Math.max(1, Math.floor(ITEMS[id].price * 0.5 * (1 + (G.player.profs.trade.lvl - 1) * 0.04))); }
function buyPrice(id, town) {
  let pr = ITEMS[id].price * (1 - Math.min(0.2, (G.player.profs.trade.lvl - 1) * 0.01));
  if (town && town.kingdom === 3) pr *= 0.88; // Аль-Захир — торговый султанат
  if (town && town.kingdom === 1 && (ITEMS[id].type === 'weapon' || ITEMS[id].type === 'armor')) pr *= 0.85; // кузни Валкара
  return Math.max(1, Math.round(pr));
}
function buy(id, town) {
  const p = G.player, pr = buyPrice(id, town);
  if (p.gold < pr) { G.log('Недостаточно золота', '#f99'); return false; }
  p.gold -= pr; addItem(id, 1, true);
  G.log(`Куплено: ${ITEMS[id].icon} ${ITEMS[id].name} за ${pr} 💰`, '#cfe');
  gainProfXp('trade', Math.max(1, Math.floor(pr / 25)));
  UI.sfx('coin');
  return true;
}
function sell(id, n = 1) {
  const p = G.player;
  if (id === p.equip.weapon && countItem(id) <= n) { G.log('Нельзя продать экипированное оружие', '#f99'); return; }
  if (id === p.equip.armor && countItem(id) <= n) { G.log('Нельзя продать надетую броню', '#f99'); return; }
  if (ITEMS[id].type === 'quest') return;
  n = Math.min(n, countItem(id));
  if (n <= 0) return;
  const pr = sellPrice(id) * n;
  removeItem(id, n); p.gold += pr;
  gainProfXp('trade', Math.max(1, Math.round(pr / 12)));
  G.log(`Продано: ${ITEMS[id].icon} ${ITEMS[id].name} ×${n} за ${pr} 💰`, '#fe9');
  UI.sfx('coin');
}

// ---------- Задания ----------
function genQuestsFor(town) {
  const key = town.id;
  const b = G.questBoards[key];
  if (b && b.day === G.dayCount) return b.list;
  const p = G.player, rank = rankIndex(p), w = G.world;
  const rnd = Math.random;
  const list = [];
  const ranks = [rank, rank, Math.max(0, rank - 1), rank, Math.min(6, rank + 1)];
  for (const qr of ranks) {
    const roll = rnd();
    let q;
    if (qr >= 3 && roll < 0.2) {
      const spot = w.eliteSpots[Math.floor(rnd() * w.eliteSpots.length)];
      const type = RANK_MONSTERS[qr][Math.floor(rnd() * RANK_MONSTERS[qr].length)];
      const name = ELITE_NAMES[Math.floor(rnd() * ELITE_NAMES.length)];
      q = { type: 'elite', monster: type, eliteName: name, spot, lvl: Math.max(w.dangerLevel(spot.x, spot.y) + 2, 6 + qr * 4),
        title: `Награда за голову: ${name}`, desc: `Опасный ${MONSTERS[type].name.toLowerCase()} по имени «${name}» терроризирует округу. Место отмечено на карте ☠.`,
        gold: 180 * qr, pts: RANK_PT[qr] * 3, xp: 120 * qr };
    } else if (roll < 0.5) {
      const type = RANK_MONSTERS[qr][Math.floor(rnd() * RANK_MONSTERS[qr].length)];
      const count = 4 + Math.floor(rnd() * 6);
      q = { type: 'hunt', monster: type, count, progress: 0, title: `Охота: ${MONSTERS[type].name} ×${count}`,
        desc: `Уничтожьте ${count} ед. «${MONSTERS[type].name}». Обитают: ${MONSTERS[type].biomes.map(b2 => TILE_NAMES[b2]).join(', ') || '—'}.`,
        gold: RANK_GOLD[qr] * count, pts: RANK_PT[qr], xp: RANK_GOLD[qr] * count };
    } else if (roll < 0.82) {
      const item = RANK_GATHER[qr][Math.floor(rnd() * RANK_GATHER[qr].length)];
      const pr = ITEMS[item].price;
      const count = pr > 50 ? 1 + Math.floor(rnd() * 2) : pr > 15 ? 2 + Math.floor(rnd() * 4) : 4 + Math.floor(rnd() * 8);
      q = { type: 'gather', item, count, title: `Поставка: ${ITEMS[item].icon} ${ITEMS[item].name} ×${count}`,
        desc: `Гильдии нужны ${ITEMS[item].name.toLowerCase()} (${count} шт.). Принесите в любую гильдию.`,
        gold: Math.round(pr * count * 1.7 + 10 + qr * 8), pts: RANK_PT[qr], xp: Math.round(pr * count * 0.8 + 10) };
    } else {
      const others = w.towns.filter(t => t.id !== town.id);
      const dest = others[Math.floor(rnd() * others.length)];
      const dist = Math.hypot(dest.x - town.x, dest.y - town.y);
      q = { type: 'deliver', dest: dest.id, title: `Доставка письма в ${dest.name}`,
        desc: `Отнесите письмо в поселение «${dest.name}» (${KINGDOMS[dest.kingdom].short}). Задание выполнится при входе в поселение.`,
        gold: Math.round(20 + dist * 0.9 * (1 + qr * 0.25)), pts: RANK_PT[qr], xp: Math.round(dist * 0.8) };
    }
    q.rank = qr; q.id = G.questSeq++; q.from = town.id;
    list.push(q);
  }
  if (rank >= 5 && !p.dragonSlain && !p.quests.some(q => q.type === 'dragon')) {
    list.push({ type: 'dragon', rank: 5, id: G.questSeq++, from: town.id, title: '🐉 Легенда: Пепельный дракон Игнварр',
      desc: 'Древний дракон пробудился в своём логове. Сразите его — и ваше имя войдёт в легенды всех четырёх королевств.',
      gold: 5000, pts: 400, xp: 3000 });
  }
  G.questBoards[key] = { day: G.dayCount, list };
  return list;
}
function acceptQuest(town, q) {
  const p = G.player;
  if (p.quests.length >= 4) { G.log('Можно взять не больше 4 заданий одновременно', '#f99'); return false; }
  if (q.rank > rankIndex(p)) { G.log(`Нужен ранг ${RANKS[q.rank]}`, '#f99'); return false; }
  const list = G.questBoards[town.id].list;
  list.splice(list.indexOf(q), 1);
  p.quests.push(q);
  if (q.type === 'deliver') addItem('letter', 1);
  G.log(`📜 Задание принято: ${q.title}`, '#ffd');
  UI.sfx('quest');
  return true;
}
function questReady(q) {
  if (q.type === 'hunt') return q.progress >= q.count;
  if (q.type === 'gather') return countItem(q.item) >= q.count;
  if (q.type === 'elite' || q.type === 'dragon') return !!q.done;
  return false;
}
function questProgressText(q) {
  if (q.type === 'hunt') return `${Math.min(q.progress, q.count)}/${q.count}`;
  if (q.type === 'gather') return `${Math.min(countItem(q.item), q.count)}/${q.count}`;
  if (q.type === 'deliver') return `→ ${G.world.towns[q.dest].name}`;
  if (q.type === 'elite' || q.type === 'dragon') return q.done ? 'Сдать в гильдии' : 'Найти и победить';
  return '';
}
function completeQuest(q) {
  const p = G.player;
  if (q.type === 'gather') removeItem(q.item, q.count);
  p.quests.splice(p.quests.indexOf(q), 1);
  p.gold += q.gold;
  G.log(`✅ Задание выполнено: ${q.title}. Награда: ${q.gold} 💰, +${q.pts} очков гильдии`, '#7f7');
  gainXp(q.xp);
  gainRankPts(q.pts);
  UI.sfx('coin');
}
function abandonQuest(q) {
  const p = G.player;
  p.quests.splice(p.quests.indexOf(q), 1);
  if (q.type === 'deliver' && countItem('letter')) removeItem('letter');
  G.log(`Задание отменено: ${q.title}`, '#aaa');
}

// ---------- Локации ----------
function checkLocation() {
  const p = G.player, w = G.world;
  const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
  const town = w.townAt(tx, ty);
  if (town && G.lastTown !== town.id) {
    G.lastTown = town.id;
    UI.banner(town.name, town.capital ? `Столица · ${KINGDOMS[town.kingdom].name}` : `Деревня · ${KINGDOMS[town.kingdom].short}`);
    if (!p.discovered.includes(town.id)) { p.discovered.push(town.id); G.log(`🗺️ Открыто новое поселение: ${town.name}`, '#adf'); gainXp(15); }
    for (const q of [...p.quests]) {
      if (q.type === 'deliver' && q.dest === town.id) {
        if (countItem('letter')) removeItem('letter');
        completeQuest(q);
      }
    }
  } else if (!town) G.lastTown = null;
  const reg = w.region[w.idx(tx, ty)];
  if (reg >= 0 && reg !== G.lastRegion) {
    if (G.lastRegion !== -1) UI.banner(KINGDOMS[reg].name, 'Вы пересекли границу');
    G.lastRegion = reg;
  }
}

// ---------- Монстры ----------
function makeMonster(type, lvl, x, y, extra) {
  const d = MONSTERS[type];
  const mult = 1 + 0.32 * (lvl - 1);
  const m = Object.assign({
    type, def: d, lvl, x, y, home: { x, y },
    maxHp: Math.round(d.hp * mult), atk: d.atk * (1 + 0.2 * (lvl - 1)), spd: d.spd,
    state: 'idle', wait: Math.random() * 2, target: null, atkCd: 1, windup: 0, hitFlash: 0, kb: { x: 0, y: 0 },
    seed: Math.random() * 10, face: { x: 1, y: 0 }, moving: false, aim: 0, swing: 0, name: d.name,
  }, extra || {});
  if (m.elite) { m.maxHp = Math.round(m.maxHp * 4); m.atk *= 1.4; }
  if (m.boss) { m.maxHp = 14000; m.atk = 130; }
  m.hp = m.maxHp;
  return m;
}
function spawnMonsters() {
  const p = G.player, w = G.world;
  const night = G.isNight();
  const near = G.monsters.filter(m => Math.hypot(m.x - p.x, m.y - p.y) < 40 * TILE);
  G.monsters = near.concat(G.monsters.filter(m => m.boss || m.elite).filter(m => !near.includes(m)));
  // элитные цели заданий
  for (const q of p.quests) {
    if (q.type !== 'elite' || q.done) continue;
    const sx = q.spot.x * TILE + 16, sy = q.spot.y * TILE + 16;
    if (Math.hypot(sx - p.x, sy - p.y) < 25 * TILE && !G.monsters.some(m => m.questId === q.id)) {
      G.monsters.push(makeMonster(q.monster, q.lvl, sx, sy, { elite: true, questId: q.id, name: q.eliteName }));
      G.log(`☠ Поблизости чувствуется присутствие: ${q.eliteName}!`, '#fa5');
    }
  }
  // дракон
  if (!p.dragonSlain) {
    const lx = w.lair.x * TILE + 16, ly = w.lair.y * TILE + 16;
    const dd = Math.hypot(lx - p.x, ly - p.y);
    if (dd < 22 * TILE && !G.monsters.some(m => m.boss)) {
      G.monsters.push(makeMonster('dragon', 35, lx, ly, { boss: true }));
      G.log('🐉 Земля дрожит... Пепельный дракон Игнварр пробудился!', '#f55');
      G.shake = 10;
      UI.sfx('roar');
    }
  }
  const count = G.monsters.filter(m => !m.boss && !m.elite).length;
  const cap = night ? 16 : 11;
  if (count >= cap) return;
  for (let tries = 0; tries < 6; tries++) {
    const a = Math.random() * 6.28, dist = (11 + Math.random() * 9) * TILE;
    const x = p.x + Math.cos(a) * dist, y = p.y + Math.sin(a) * dist;
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (!w.walkable(tx, ty) || G.townMask[w.idx(tx, ty)]) continue;
    if (w.nearestTownDist(tx, ty) < 5) continue;
    const tile = w.tile(tx, ty);
    const lvl = w.dangerLevel(tx, ty) + (night ? 1 : 0);
    const cands = [];
    for (const k in MONSTERS) {
      const d = MONSTERS[k];
      if (d.boss) continue;
      let ok = d.biomes.includes(tile) || (tile === T.ROAD && k === 'bandit');
      if (!ok) continue;
      if (lvl < d.minL || lvl > d.maxL + 6) continue;
      let wgt = 1;
      if (d.night) wgt = night ? 2.5 : 0.15;
      if (k === 'bandit' && tile === T.ROAD) wgt = 3;
      if (lvl > d.maxL) wgt *= 0.4;
      cands.push([k, wgt]);
    }
    if (!cands.length) continue;
    let tot = cands.reduce((s, c) => s + c[1], 0), r = Math.random() * tot, type = cands[0][0];
    for (const [k, wg] of cands) { r -= wg; if (r <= 0) { type = k; break; } }
    const d = MONSTERS[type];
    const mlvl = Math.max(d.minL, Math.min(d.maxL + 6, lvl + Math.floor(Math.random() * 3) - 1));
    const pack = (type === 'wolf' || type === 'ice_wolf' || type === 'goblin') ? 1 + Math.floor(Math.random() * 3) : 1;
    for (let k = 0; k < pack; k++) {
      const mx = x + (Math.random() - 0.5) * 40, my = y + (Math.random() - 0.5) * 40;
      if (canStand(mx, my, 10, true)) G.monsters.push(makeMonster(type, mlvl, mx, my));
    }
    return;
  }
}

function updateMonsters(dt) {
  const p = G.player, w = G.world;
  const pTown = G.townMask[w.idx(Math.floor(p.x / TILE), Math.floor((p.y + 6) / TILE))];
  for (const m of G.monsters) {
    const d = m.def;
    m.atkCd -= dt; m.hitFlash -= dt; m.swing = Math.max(0, m.swing - dt * 4);
    if (m.breath > 0) m.breath -= dt;
    // отбрасывание
    if (Math.abs(m.kb.x) + Math.abs(m.kb.y) > 1) {
      if (m.boss) { m.kb.x = m.kb.y = 0; } else {
        moveEntity(m, m.kb.x * dt, m.kb.y * dt, d.r, true);
        m.kb.x *= 0.85; m.kb.y *= 0.85;
      }
    }
    const dx = p.x - m.x, dy = p.y - m.y, dist = Math.hypot(dx, dy);
    const homeD = Math.hypot(m.x - m.home.x, m.y - m.home.y);
    const aggro = d.aggro * TILE * (G.isNight() ? 1.2 : 1) * (m.boss ? 1.5 : 1);
    if (m.state !== 'return' && dist < aggro && !pTown && p.hp > 0) m.state = 'chase';
    if (m.state === 'chase' && (dist > aggro * 2.4 || homeD > (m.boss ? 18 : 16) * TILE || pTown)) m.state = 'return';
    let mvx = 0, mvy = 0;
    const sp = m.spd * (m.elite ? 1.1 : 1);
    m.moving = false;
    if (m.state === 'chase') {
      m.aim = Math.atan2(dy, dx);
      m.face = { x: dx / dist, y: dy / dist };
      const reach = d.r + 18;
      if (m.boss) {
        dragonAI(m, dt, dist, dx, dy);
      } else if (d.ranged) {
        if (dist > 230) { mvx = dx / dist; mvy = dy / dist; }
        else if (dist < 130) { mvx = -dx / dist; mvy = -dy / dist; }
        if (dist < 330 && m.atkCd <= 0) {
          m.atkCd = 1.6 + Math.random() * 0.6;
          const a = m.aim + (Math.random() - 0.5) * 0.15;
          const kind = d.shape === 'wraith' ? 'dark' : 'earrow';
          G.projectiles.push({ x: m.x, y: m.y - 6, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, life: 1.3, dmg: m.atk, from: 'm', kind, r: 6 });
        }
      } else {
        if (m.windup > 0) {
          m.windup -= dt;
          if (m.windup <= 0) {
            m.swing = 1;
            if (dist < reach + 14) damagePlayer(m.atk, m);
          }
        } else if (dist > reach) { mvx = dx / dist; mvy = dy / dist; }
        else if (m.atkCd <= 0) { m.windup = 0.28; m.atkCd = 1.1 + Math.random() * 0.4; }
      }
    } else if (m.state === 'return') {
      const hx = m.home.x - m.x, hy = m.home.y - m.y, hl = Math.hypot(hx, hy);
      if (hl < 20) { m.state = 'idle'; m.hp = m.maxHp; }
      else { mvx = hx / hl; mvy = hy / hl; m.face = { x: mvx, y: mvy }; m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.1 * dt); }
    } else {
      m.wait -= dt;
      if (m.wait <= 0) {
        m.wait = 2 + Math.random() * 3;
        m.target = Math.random() < 0.6 ? { x: m.home.x + (Math.random() - 0.5) * 6 * TILE, y: m.home.y + (Math.random() - 0.5) * 6 * TILE } : null;
      }
      if (m.target) {
        const tx = m.target.x - m.x, ty = m.target.y - m.y, tl = Math.hypot(tx, ty);
        if (tl < 8) m.target = null; else { mvx = tx / tl * 0.4; mvy = ty / tl * 0.4; m.face = { x: tx / tl, y: ty / tl }; }
      }
    }
    if (mvx || mvy) {
      m.moving = true;
      if (m.boss || d.shape === 'wraith') { m.x += mvx * sp * dt; m.y += mvy * sp * dt; }
      else moveEntity(m, mvx * sp * dt, mvy * sp * dt, Math.min(d.r, 12), true);
    }
  }
  // раздвигаем монстров
  const ms = G.monsters;
  for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
    const a = ms[i], b = ms[j];
    const dx = b.x - a.x, dy = b.y - a.y, d2 = Math.hypot(dx, dy), min = (a.def.r + b.def.r) * 0.8;
    if (d2 > 0 && d2 < min && !a.boss && !b.boss) {
      const push = (min - d2) * 0.5 / d2;
      moveEntity(a, -dx * push, -dy * push, 10, true); moveEntity(b, dx * push, dy * push, 10, true);
    }
  }
}
function dragonAI(m, dt, dist, dx, dy) {
  m.phaseT = (m.phaseT || 0) - dt;
  if (m.phaseT <= 0) { m.mode = (m.mode === 'fire' ? 'chase' : 'fire'); m.phaseT = m.mode === 'fire' ? 2.5 : 3.5; }
  const enraged = m.hp < m.maxHp * 0.4;
  if (m.mode === 'chase') {
    if (dist > 70) { m.x += dx / dist * m.spd * (enraged ? 1.4 : 1) * dt; m.y += dy / dist * m.spd * (enraged ? 1.4 : 1) * dt; m.moving = true; }
    else if (m.atkCd <= 0) { m.atkCd = 1.2; damagePlayer(m.atk, m); G.shake = 6; }
  } else if (m.atkCd <= 0) {
    m.atkCd = enraged ? 0.55 : 0.85; m.breath = 0.4;
    const n = enraged ? 7 : 5;
    for (let k = 0; k < n; k++) {
      const a = m.aim + (k - (n - 1) / 2) * 0.18;
      const ox = m.x + (m.face.x >= 0 ? 70 : -70), oy = m.y - 40;
      G.projectiles.push({ x: ox, y: oy, vx: Math.cos(a) * 280, vy: Math.sin(a) * 280, life: 2, dmg: m.atk * 0.7, from: 'm', kind: 'dfire', r: 10 });
    }
    UI.sfx('fire');
  }
}

function damagePlayer(amount, src) {
  const p = G.player;
  if (p.invuln > 0 || p.rollT > 0) { G.floatText(p.x, p.y - 30, 'Уклон!', '#ccc'); return; }
  const def = pDef(p);
  const dmg = Math.max(1, Math.round(amount * (50 / (50 + def * 2.5)) * (0.9 + Math.random() * 0.2)));
  p.hp -= dmg; p.lastHit = G.now; p.invuln = 0.2;
  if (p.action) cancelAction();
  if (p.mounted && Math.random() < 0.3) { p.mounted = false; G.log('Вас сбросили с коня!', '#f99'); }
  G.floatText(p.x, p.y - 30, `-${dmg}`, '#f55');
  G.burst(p.x, p.y, '#c22', 6, 80);
  G.shake = Math.max(G.shake, 4);
  UI.sfx('hurt');
  if (p.hp <= 0) playerDeath();
}
function playerDeath() {
  const p = G.player, w = G.world;
  const lost = Math.floor(p.gold * 0.1);
  p.gold -= lost;
  const t = w.towns[p.respawn] || w.towns[0];
  let rx = t.x, ry = t.y + 2;
  if (p.house === t.id) { const hb = w.buildings.find(b => b.town === t.id && b.type === 'house'); if (hb) { rx = hb.npc.x; ry = hb.npc.y; } }
  else { const tb = w.buildings.find(b => b.town === t.id && b.type === 'temple'); if (tb) { rx = tb.npc.x; ry = tb.npc.y; } }
  p.x = rx * TILE + 16; p.y = ry * TILE + 16;
  p.hp = pMaxHp(p); p.mp = pMaxMp(p); p.mounted = false; p.action = null;
  G.monsters = G.monsters.filter(m => m.elite);
  G.projectiles = [];
  UI.showDeath(lost, t.name);
}

function hitMonster(m, dmg, kbx, kby, crit) {
  m.hp -= dmg; m.hitFlash = 0.12;
  m.kb.x += kbx; m.kb.y += kby;
  if (m.state !== 'chase') m.state = 'chase';
  G.floatText(m.x + (Math.random() - 0.5) * 16, m.y - 30, crit ? `${dmg}!` : `${dmg}`, crit ? '#ff4' : '#fff', crit);
  G.burst(m.x, m.y - 6, m.def.shape === 'skeleton' ? '#eee' : m.def.shape === 'wraith' ? '#c9f' : '#c33', 5, 90);
  UI.sfx('hit');
  if (m.hp <= 0) killMonster(m);
}
function killMonster(m) {
  const p = G.player, d = m.def;
  const idx = G.monsters.indexOf(m);
  if (idx < 0) return;
  G.monsters.splice(idx, 1);
  const mult = (1 + 0.28 * (m.lvl - 1)) * (m.elite ? 5 : 1);
  gainXp(d.xp * mult);
  const gold = Math.round((d.gold[0] + Math.random() * (d.gold[1] - d.gold[0])) * (1 + m.lvl * 0.15) * (m.elite ? 6 : 1));
  if (gold > 0) { p.gold += gold; G.floatText(m.x, m.y - 50, `+${gold} 💰`, '#ffd700'); }
  for (const [id, ch] of d.drops) if (Math.random() < ch * (m.elite ? 2 : 1)) addItem(id, 1);
  p.kills++;
  G.burst(m.x, m.y, d.color, 18, 150);
  for (const q of p.quests) {
    if (q.type === 'hunt' && q.monster === m.type) { q.progress++; if (q.progress === q.count) G.log(`📜 «${q.title}» — цель достигнута! Сдайте в гильдии.`, '#7f7'); }
    if (q.type === 'elite' && m.questId === q.id) { q.done = true; G.log(`☠ ${m.name} повержен! Сдайте задание в гильдии.`, '#fa5'); }
  }
  if (m.boss) {
    p.dragonSlain = true;
    for (const q of p.quests) if (q.type === 'dragon') q.done = true;
    UI.banner('ДРАКОН ПОВЕРЖЕН!', `${p.name} — Драконоборец, легенда четырёх королевств`);
    G.log('🐉 Вы победили Пепельного дракона Игнварра! Ваше имя войдёт в легенды!', '#ffd700');
    gainRankPts(150);
    G.shake = 15;
  }
  UI.sfx('kill');
}

function updateProjectiles(dt) {
  const p = G.player, w = G.world;
  for (const pr of G.projectiles) {
    pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
    if (pr.kind === 'fireball' || pr.kind === 'dfire') G.addParticle(pr.x, pr.y, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40, Math.random() < 0.5 ? '#f80' : '#fd4', 0.3, 4);
    if (pr.kind === 'bolt') G.addParticle(pr.x, pr.y, 0, 0, '#8df', 0.25, 3);
    if (pr.kind === 'dark') G.addParticle(pr.x, pr.y, 0, 0, '#a6f', 0.25, 3);
    const tx = Math.floor(pr.x / TILE), ty = Math.floor(pr.y / TILE);
    if (w.solid[w.idx(tx, ty)] && pr.kind !== 'dfire') { pr.life = 0; if (pr.aoe) explode(pr); continue; }
    if (pr.from === 'p') {
      for (const m of G.monsters) {
        const rr = m.def.r * (m.elite ? 1.35 : 1) + pr.r;
        if (Math.hypot(m.x - pr.x, (m.y - 6) - pr.y) < rr + (m.boss ? 20 : 0)) {
          if (pr.aoe) explode(pr);
          else hitMonster(m, pr.dmg, pr.vx * 0.25, pr.vy * 0.25, pr.crit);
          pr.life = 0; break;
        }
      }
    } else if (Math.hypot(p.x - pr.x, (p.y - 6) - pr.y) < 12 + pr.r) {
      damagePlayer(pr.dmg, null); pr.life = 0;
    }
    if (pr.life <= 0 && pr.aoe && !pr.exploded) explode(pr);
  }
  G.projectiles = G.projectiles.filter(pr => pr.life > 0);
}
function explode(pr) {
  if (pr.exploded) return;
  pr.exploded = true;
  G.burst(pr.x, pr.y, '#f80', 25, 200);
  G.burst(pr.x, pr.y, '#fd4', 15, 120);
  for (const m of [...G.monsters]) {
    if (Math.hypot(m.x - pr.x, m.y - pr.y) < pr.aoe + m.def.r) hitMonster(m, pr.dmg, (m.x - pr.x) * 3, (m.y - pr.y) * 3, false);
  }
  G.shake = Math.max(G.shake, 3);
}

function updateVillagers(dt) {
  const p = G.player;
  for (const v of G.villagers) {
    if (v.guard) continue;
    if (Math.abs(v.x - p.x) > 30 * TILE || Math.abs(v.y - p.y) > 30 * TILE) continue;
    const t = G.world.towns[v.town];
    v.moving = false;
    if (v.wait > 0) { v.wait -= dt; continue; }
    if (!v.target) {
      const r = t.rad - 2;
      v.target = { x: (t.x + (Math.random() - 0.5) * 2 * r) * TILE + 16, y: (t.y + (Math.random() - 0.5) * 2 * r) * TILE + 16 };
    }
    const dx = v.target.x - v.x, dy = v.target.y - v.y, l = Math.hypot(dx, dy);
    if (l < 6) { v.target = null; v.wait = 1 + Math.random() * 4; continue; }
    const ox = v.x, oy = v.y;
    moveEntity(v, dx / l * 50 * dt, dy / l * 50 * dt, 8);
    if (Math.abs(v.x - ox) + Math.abs(v.y - oy) < 0.1) { v.target = null; v.wait = 0.5; }
    v.face = { x: dx / l, y: dy / l }; v.moving = true; v.anim += dt;
  }
}

// ---------- Отрисовка кадра ----------
const NPC_LOOKS = {
  guild: { body: '#2a5a9a', hair: '#c84', cape: '#e8c04a' },
  shop: { body: '#6a8a3a', hair: '#432', belt: '#3a2a1a' },
  smith: { body: '#5a4a3a', hair: '#222', belt: '#8a6a4a', skin: '#d9a77a' },
  alchemy: { body: '#6a3a9a', hood: '#4a2a7a' },
  tavern: { body: '#9a5a2a', hair: '#a52', belt: '#eee' },
  stable: { body: '#7a6a3a', hair: '#cb8' },
  temple: { body: '#eee', hood: '#d8c890' },
  house: { body: '#5a7aaa', hair: '#555' },
};

function render(ctx, cw, ch) {
  const p = G.player, w = G.world;
  const Z = G.zoom;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#1c3e78'; ctx.fillRect(0, 0, cw, ch);
  if (!G.started) return;
  const vw = cw / Z, vh = ch / Z;
  G.cam.x = p.x - vw / 2; G.cam.y = p.y - vh / 2;
  let sx = 0, sy = 0;
  if (G.shake > 0) { sx = (Math.random() - 0.5) * G.shake; sy = (Math.random() - 0.5) * G.shake; }
  ctx.setTransform(Z, 0, 0, Z, Math.round((-G.cam.x + sx) * Z), Math.round((-G.cam.y + sy) * Z));
  ctx.imageSmoothingEnabled = false;
  // тайлы
  const c0x = Math.floor(G.cam.x / (CHUNK * TILE)), c0y = Math.floor(G.cam.y / (CHUNK * TILE));
  const c1x = Math.floor((G.cam.x + vw) / (CHUNK * TILE)), c1y = Math.floor((G.cam.y + vh) / (CHUNK * TILE));
  for (let cy = c0y; cy <= c1y; cy++) for (let cx = c0x; cx <= c1x; cx++) {
    if (cx < 0 || cy < 0 || cx * CHUNK >= w.W || cy * CHUNK >= w.H) continue;
    ctx.drawImage(getChunk(w, cx, cy), cx * CHUNK * TILE, cy * CHUNK * TILE);
  }
  const t0x = Math.max(0, Math.floor(G.cam.x / TILE) - 1), t0y = Math.max(0, Math.floor(G.cam.y / TILE) - 1);
  const t1x = Math.min(w.W - 1, Math.floor((G.cam.x + vw) / TILE) + 1), t1y = Math.min(w.H - 1, Math.floor((G.cam.y + vh) / TILE) + 2);
  const night = G.isNight();
  const T_ = performance.now() / 1000;
  // логово дракона — метка на земле
  if (!p.dragonSlain) {
    const lx = w.lair.x * TILE + 16, ly = w.lair.y * TILE + 16;
    if (Math.abs(lx - p.x) < vw && Math.abs(ly - p.y) < vh) {
      ctx.fillStyle = 'rgba(60,10,10,0.35)'; ctx.beginPath(); ctx.arc(lx, ly, 120, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(200,40,20,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(lx, ly, 110, 0, 7); ctx.stroke();
    }
  }
  // элитные метки
  for (const q of p.quests) if (q.type === 'elite' && !q.done) {
    const ex = q.spot.x * TILE + 16, ey = q.spot.y * TILE + 16;
    if (Math.abs(ex - p.x) < vw && Math.abs(ey - p.y) < vh) { ctx.strokeStyle = 'rgba(255,170,40,0.6)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(ex, ey, 60, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  }
  // список объектов для сортировки по Y
  const list = [];
  for (let y = t0y; y <= t1y; y++) for (let x = t0x; x <= t1x; x++) {
    const r = w.res[y * w.W + x];
    if (r) list.push({ y: y * TILE + 28, f: () => drawResource(ctx, r, x, y, w.tiles[y * w.W + x], night) });
  }
  for (const b of w.buildings) {
    if (b.x + b.w < t0x - 2 || b.x > t1x + 2 || b.y + b.h < t0y - 2 || b.y > t1y + 2) continue;
    list.push({ y: (b.y + b.h) * TILE, f: () => drawBuilding(ctx, b, p.house === b.town && b.type === 'house') });
    if (b.npc) {
      const look = NPC_LOOKS[b.type] || {};
      list.push({ y: b.npc.y * TILE + 20, f: () => { drawHumanoid(ctx, b.npc.x * TILE + 16, b.npc.y * TILE + 14, Object.assign({ anim: 0, face: { x: 0, y: 1 } }, look)); } });
    }
  }
  for (const bd of w.boards) if (bd.x >= t0x - 1 && bd.x <= t1x + 1 && bd.y >= t0y - 1 && bd.y <= t1y + 1) list.push({ y: bd.y * TILE + 30, f: () => drawBoard(ctx, bd) });
  for (const v of G.villagers) {
    if (v.x < G.cam.x - 64 || v.x > G.cam.x + vw + 64 || v.y < G.cam.y - 64 || v.y > G.cam.y + vh + 64) continue;
    if (v.guard) list.push({ y: v.y + 12, f: () => drawHumanoid(ctx, v.x, v.y, { body: '#888', helmet: '#aab', cape: KINGDOMS[v.kingdom].color, legs: '#555', weapon: 'melee', aim: -Math.PI / 2 + 0.3, face: { x: 0, y: 1 } }) });
    else list.push({ y: v.y + 12, f: () => drawHumanoid(ctx, v.x, v.y, { body: v.body, hair: v.hair, anim: v.anim, moving: v.moving, face: v.face }) });
  }
  for (const c of G.campfires) list.push({ y: c.y + 6, f: () => drawCampfire(ctx, c, T_) });
  for (const m of G.monsters) {
    if (m.x < G.cam.x - 150 || m.x > G.cam.x + vw + 150 || m.y < G.cam.y - 150 || m.y > G.cam.y + vh + 150) continue;
    list.push({ y: m.y + 12, f: () => drawMonster(ctx, m, T_) });
  }
  list.push({ y: p.y + 12, f: () => drawPlayer(ctx, p, T_) });
  list.sort((a, b) => a.y - b.y);
  for (const o of list) o.f();
  // подсветка цели взаимодействия
  if (G.interact && G.interact.kind === 'res') {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
    ctx.strokeRect(G.interact.x * TILE + 2, G.interact.y * TILE + 2, TILE - 4, TILE - 4);
  }
  // полоски здоровья монстров
  for (const m of G.monsters) {
    if (m.boss) continue;
    if (m.x < G.cam.x - 50 || m.x > G.cam.x + vw + 50 || m.y < G.cam.y - 50 || m.y > G.cam.y + vh + 50) continue;
    const hy = m.y - m.def.r * (m.elite ? 1.4 : 1) - 26 - (m.def.shape === 'troll' ? 18 : 0);
    const bw = m.elite ? 50 : 32;
    if (m.hp < m.maxHp || m.state === 'chase' || m.elite) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(m.x - bw / 2 - 1, hy - 1, bw + 2, 6);
      ctx.fillStyle = m.elite ? '#fa3' : '#e33'; ctx.fillRect(m.x - bw / 2, hy, bw * Math.max(0, m.hp / m.maxHp), 4);
    }
    const danger = m.lvl - p.lvl;
    ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = m.elite ? '#fc4' : danger > 4 ? '#f55' : danger > 1 ? '#fb5' : danger < -4 ? '#999' : '#fff';
    ctx.fillText(m.elite ? `☠ ${m.name} [${m.lvl}]` : `${m.def.name} ${m.lvl}`, m.x, hy - 4);
  }
  // снаряды
  for (const pr of G.projectiles) {
    ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(Math.atan2(pr.vy, pr.vx));
    if (pr.kind === 'arrow' || pr.kind === 'earrow') { ctx.fillStyle = '#7a4a22'; ctx.fillRect(-10, -1, 16, 2); ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.moveTo(6, -3); ctx.lineTo(11, 0); ctx.lineTo(6, 3); ctx.fill(); }
    else if (pr.kind === 'bolt') { ctx.fillStyle = 'rgba(130,220,255,0.5)'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#dff'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill(); }
    else if (pr.kind === 'dark') { ctx.fillStyle = 'rgba(160,90,255,0.6)'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill(); ctx.fillStyle = '#204'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill(); }
    else { ctx.fillStyle = 'rgba(255,120,20,0.6)'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill(); ctx.fillStyle = '#ffe36b'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  // частицы
  for (const pt of G.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color; ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  // полоса действия
  if (p.action && p.action.type === 'gather') {
    const k = p.action.t / p.action.total;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(p.x - 21, p.y - 46, 42, 8);
    ctx.fillStyle = '#8f6'; ctx.fillRect(p.x - 20, p.y - 45, 40 * k, 6);
  }
  if (p.action && p.action.type === 'fish') {
    const fx = p.action.x * TILE + 16, fy = p.action.y * TILE + 16;
    ctx.strokeStyle = '#eee'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x + 12, p.y - 26); ctx.quadraticCurveTo((p.x + fx) / 2, Math.min(p.y, fy) - 30, fx, fy); ctx.stroke();
    const bob = p.action.phase === 'bite' ? Math.sin(T_ * 30) * 3 + 3 : Math.sin(T_ * 3) * 1.5;
    ctx.fillStyle = '#e33'; ctx.beginPath(); ctx.arc(fx, fy + bob, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(fx, fy + bob - 2, 2, 0, 7); ctx.fill();
  }
  // всплывающий текст
  ctx.textAlign = 'center';
  for (const t of G.texts) {
    ctx.globalAlpha = Math.min(1, t.life * 2);
    ctx.font = t.big ? 'bold 16px sans-serif' : 'bold 12px sans-serif';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  // ночь
  const dark = G.darkness();
  if (dark > 0.01) drawLighting(ctx, cw, ch, dark);
}

function drawPlayer(ctx, p, t) {
  const look = p.look || { body: '#3a6ab8', hair: '#5a3a1a' };
  const armor = p.equip.armor;
  const o = {
    anim: p.anim, moving: p.moving, face: p.face, aim: p.aim, swing: p.swing,
    body: armor === 'iron_armor' || armor === 'knight_armor' ? '#9aa4b0' : armor === 'dragon_armor' ? '#9a2a22' : armor === 'troll_armor' ? '#6a7a5a' : armor === 'leather_armor' ? '#8a5a34' : look.body,
    hair: look.hair, cape: armor === 'knight_armor' || armor === 'dragon_armor' ? KINGDOMS[p.kingdom].color : null,
    helmet: armor === 'knight_armor' || armor === 'dragon_armor' ? '#bbc' : null,
    belt: '#3a2a1a', weapon: p.action ? null : pWeaponType(p),
  };
  if (p.invuln > 0 && Math.floor(t * 30) % 2 && p.rollT <= 0) ctx.globalAlpha = 0.5;
  if (p.mounted) {
    drawHorse(ctx, p.x, p.y, p.anim, p.moving, Math.cos(p.aim) >= 0 ? 1 : -1);
    drawHumanoid(ctx, p.x, p.y - 16, Object.assign(o, { moving: false }));
  } else {
    if (p.rollT > 0) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rollT * 28); ctx.translate(-p.x, -p.y); }
    drawHumanoid(ctx, p.x, p.y, o);
    if (p.rollT > 0) ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (p.buffAtk > G.now) { ctx.strokeStyle = 'rgba(255,215,0,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 20 + Math.sin(t * 5) * 2, 0, 7); ctx.stroke(); }
}

let lightCanvas = null;
function drawLighting(ctx, cw, ch, dark) {
  if (!lightCanvas) lightCanvas = document.createElement('canvas');
  if (lightCanvas.width !== cw || lightCanvas.height !== ch) { lightCanvas.width = cw; lightCanvas.height = ch; }
  const g = lightCanvas.getContext('2d');
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, cw, ch);
  g.fillStyle = `rgba(8,12,40,${dark})`; g.fillRect(0, 0, cw, ch);
  g.globalCompositeOperation = 'destination-out';
  const Z = G.zoom;
  const light = (wx, wy, r, k = 1) => {
    const x = (wx - G.cam.x) * Z, y = (wy - G.cam.y) * Z, rr = r * Z;
    if (x < -rr || y < -rr || x > cw + rr || y > ch + rr) return;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, `rgba(0,0,0,${k})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill();
  };
  const p = G.player;
  light(p.x, p.y, 170, 0.9);
  for (const c of G.campfires) light(c.x, c.y, 230, 1);
  for (const t of G.world.towns) light(t.x * TILE + 16, t.y * TILE + 16, (t.rad + 4) * TILE, 0.85);
  for (const pr of G.projectiles) if (pr.kind !== 'arrow' && pr.kind !== 'earrow') light(pr.x, pr.y, 60, 0.8);
  if (G.monsters.some(m => m.boss)) { const d = G.monsters.find(m => m.boss); light(d.x, d.y, 200, 0.6); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(lightCanvas, 0, 0);
  // тёплый свет от костров
  ctx.globalCompositeOperation = 'lighter';
  for (const c of G.campfires) {
    const x = (c.x - G.cam.x) * Z, y = (c.y - G.cam.y) * Z, rr = 120 * Z;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, `rgba(255,140,40,${0.25 * dark})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
}
