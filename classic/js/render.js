// ====== Отрисовка ======
'use strict';

const CHUNK = 16;
const chunkCache = new Map();

function rgb(c, d = 0) { return `rgb(${Math.max(0, Math.min(255, c[0] + d))},${Math.max(0, Math.min(255, c[1] + d))},${Math.max(0, Math.min(255, c[2] + d))})`; }

function invalidateChunks() { chunkCache.clear(); }

function getChunk(w, cx, cy) {
  const key = cx + ',' + cy;
  let c = chunkCache.get(key);
  if (c) return c;
  if (chunkCache.size > 220) { const first = chunkCache.keys().next().value; chunkCache.delete(first); }
  c = document.createElement('canvas');
  c.width = c.height = CHUNK * TILE;
  const g = c.getContext('2d');
  for (let ty = 0; ty < CHUNK; ty++) for (let tx = 0; tx < CHUNK; tx++) {
    const x = cx * CHUNK + tx, y = cy * CHUNK + ty;
    drawTile(g, w, x, y, tx * TILE, ty * TILE);
  }
  chunkCache.set(key, c);
  return c;
}

function drawTile(g, w, x, y, px, py) {
  const t = w.tile(x, y);
  const h = hash2(x, y, 77);
  const base = TILE_COLORS[t];
  const v = Math.floor((h - 0.5) * 14);
  g.fillStyle = rgb(base, v);
  g.fillRect(px, py, TILE, TILE);
  const S = TILE;
  const r2 = hash2(x, y, 78), r3 = hash2(x, y, 79);
  switch (t) {
    case T.GRASS: case T.FOREST: {
      g.strokeStyle = rgb(base, -22); g.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) {
        const ax = px + hash2(x, y, 80 + k) * S, ay = py + hash2(x, y, 90 + k) * S;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax - 2, ay - 5); g.moveTo(ax, ay); g.lineTo(ax + 2, ay - 5); g.stroke();
      }
      if (t === T.GRASS && r2 < 0.08) { g.fillStyle = r3 < 0.5 ? '#f4e36b' : '#f2f2f2'; g.beginPath(); g.arc(px + r3 * S, py + h * S, 2, 0, 7); g.fill(); }
      break;
    }
    case T.SAND: {
      g.fillStyle = rgb(base, -25);
      for (let k = 0; k < 4; k++) g.fillRect(px + hash2(x, y, 80 + k) * S, py + hash2(x, y, 90 + k) * S, 2, 2);
      if (r2 < 0.1) { g.strokeStyle = rgb(base, -18); g.beginPath(); g.arc(px + 16, py + 20, 10, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      break;
    }
    case T.WATER: case T.DEEP: {
      g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = 1.5;
      if (r2 < 0.35) { const ax = px + r3 * 20, ay = py + h * 26 + 3; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(ax + 4, ay - 3, ax + 8, ay); g.quadraticCurveTo(ax + 12, ay + 3, ax + 16, ay); g.stroke(); }
      // берег
      const land = (xx, yy) => { const tt = w.tile(xx, yy); return tt !== T.WATER && tt !== T.DEEP && tt !== T.BRIDGE; };
      g.fillStyle = 'rgba(230,240,255,0.35)';
      if (land(x, y - 1)) g.fillRect(px, py, S, 3);
      if (land(x, y + 1)) g.fillRect(px, py + S - 3, S, 3);
      if (land(x - 1, y)) g.fillRect(px, py, 3, S);
      if (land(x + 1, y)) g.fillRect(px + S - 3, py, 3, S);
      break;
    }
    case T.SWAMP: {
      if (r2 < 0.45) { g.fillStyle = 'rgba(40,70,70,0.7)'; g.beginPath(); g.ellipse(px + 8 + r3 * 16, py + 8 + h * 16, 7, 4, 0, 0, 7); g.fill(); }
      g.strokeStyle = '#3e5a2e'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(px + 5, py + 28); g.lineTo(px + 3, py + 20); g.moveTo(px + 7, py + 28); g.lineTo(px + 9, py + 19); g.stroke();
      break;
    }
    case T.MOUNTAIN: {
      g.fillStyle = rgb(base, -22);
      g.beginPath(); g.moveTo(px + 4 + r2 * 6, py + 26); g.lineTo(px + 14 + r3 * 4, py + 6 + h * 6); g.lineTo(px + 28, py + 26); g.fill();
      g.fillStyle = rgb(base, 18);
      g.beginPath(); g.moveTo(px + 14 + r3 * 4, py + 6 + h * 6); g.lineTo(px + 18, py + 14); g.lineTo(px + 12, py + 15); g.fill();
      break;
    }
    case T.SNOW: {
      g.fillStyle = 'rgba(150,180,210,0.35)';
      for (let k = 0; k < 3; k++) g.fillRect(px + hash2(x, y, 80 + k) * S, py + hash2(x, y, 90 + k) * S, 3, 2);
      break;
    }
    case T.ROAD: {
      g.fillStyle = rgb(base, -20);
      for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(px + hash2(x, y, 80 + k) * S, py + hash2(x, y, 90 + k) * S, 1.6, 0, 7); g.fill(); }
      break;
    }
    case T.TOWN: {
      g.strokeStyle = rgb(base, -14); g.lineWidth = 1;
      g.strokeRect(px + 0.5, py + 0.5, S - 1, S - 1);
      break;
    }
    case T.PLAZA: {
      g.strokeStyle = rgb(base, -25); g.lineWidth = 1;
      const off = (y % 2) * 8;
      for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) g.strokeRect(px + j * 16 + off * (k % 2 ? 0 : 1) * 0.5 + 0.5, py + k * 16 + 0.5, 15, 15);
      break;
    }
    case T.BRIDGE: {
      g.fillStyle = rgb(TILE_COLORS[T.WATER]); g.fillRect(px, py, S, S);
      g.fillStyle = '#8b6239'; g.fillRect(px + 2, py, S - 4, S);
      g.strokeStyle = '#5e3f22'; g.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(px + 2, py + k * 8 + 4); g.lineTo(px + S - 2, py + k * 8 + 4); g.stroke(); }
      g.fillStyle = '#5e3f22'; g.fillRect(px, py, 3, S); g.fillRect(px + S - 3, py, 3, S);
      break;
    }
    case T.WALL: {
      g.fillStyle = '#7a7880'; g.fillRect(px, py, S, S);
      g.strokeStyle = '#55535a'; g.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) {
        g.beginPath(); g.moveTo(px, py + k * 8); g.lineTo(px + S, py + k * 8); g.stroke();
        const o = (k % 2) * 8;
        for (let j = 0; j < 2; j++) { g.beginPath(); g.moveTo(px + o + j * 16, py + k * 8); g.lineTo(px + o + j * 16, py + k * 8 + 8); g.stroke(); }
      }
      g.fillStyle = '#929098'; g.fillRect(px, py, S, 4);
      break;
    }
  }
}

// ---------- Ресурсы ----------
function drawResource(g, r, x, y, tileT, night) {
  const px = x * TILE, py = y * TILE, cx = px + 16, by = py + 28;
  const h = hash2(x, y, 5);
  switch (r) {
    case R.TREE: {
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(cx, by, 14, 5, 0, 0, 7); g.fill();
      g.fillStyle = '#6b4423'; g.fillRect(cx - 3, by - 16, 6, 16);
      const col = tileT === T.SWAMP ? [52, 92, 50] : [48 + h * 30, 130 + h * 30, 52];
      g.fillStyle = rgb(col, -25); g.beginPath(); g.arc(cx, by - 26, 16, 0, 7); g.fill();
      g.fillStyle = rgb(col); g.beginPath(); g.arc(cx - 6, by - 28, 11, 0, 7); g.arc(cx + 6, by - 30, 10, 0, 7); g.arc(cx, by - 36, 10, 0, 7); g.fill();
      g.fillStyle = rgb(col, 25); g.beginPath(); g.arc(cx - 5, by - 36, 5, 0, 7); g.fill();
      break;
    }
    case R.PINE: {
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(cx, by, 12, 4, 0, 0, 7); g.fill();
      g.fillStyle = '#5a3a1e'; g.fillRect(cx - 3, by - 10, 6, 10);
      for (let k = 0; k < 3; k++) {
        const w = 16 - k * 4, top = by - 22 - k * 12;
        g.fillStyle = k % 2 ? '#2e6a44' : '#245a3a';
        g.beginPath(); g.moveTo(cx - w, top + 16); g.lineTo(cx, top - 4); g.lineTo(cx + w, top + 16); g.fill();
        if (tileT === T.SNOW) { g.fillStyle = '#f2f6fa'; g.beginPath(); g.moveTo(cx - w * 0.4, top + 4); g.lineTo(cx, top - 4); g.lineTo(cx + w * 0.4, top + 4); g.fill(); }
      }
      break;
    }
    case R.ROCK: case R.IRON: case R.GOLD: {
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(cx, by, 13, 4, 0, 0, 7); g.fill();
      g.fillStyle = '#8a8680'; g.beginPath(); g.moveTo(cx - 13, by); g.lineTo(cx - 10, by - 14); g.lineTo(cx - 1, by - 19); g.lineTo(cx + 10, by - 13); g.lineTo(cx + 13, by); g.fill();
      g.fillStyle = '#a8a49c'; g.beginPath(); g.moveTo(cx - 10, by - 14); g.lineTo(cx - 1, by - 19); g.lineTo(cx + 2, by - 10); g.fill();
      if (r !== R.ROCK) {
        g.fillStyle = r === R.IRON ? '#c46a32' : '#f5d142';
        for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(cx - 8 + hash2(x, y, k) * 16, by - 4 - hash2(x, y, k + 9) * 12, 2.2, 0, 7); g.fill(); }
      }
      break;
    }
    case R.CRYSTAL: {
      g.fillStyle = 'rgba(80,220,255,0.25)'; g.beginPath(); g.arc(cx, by - 10, 18, 0, 7); g.fill();
      const shard = (ox, hh, w, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx + ox - w, by); g.lineTo(cx + ox, by - hh); g.lineTo(cx + ox + w, by); g.fill(); };
      shard(-7, 16, 5, '#4fc3e8'); shard(6, 14, 5, '#3aa8d6'); shard(0, 24, 6, '#8ee8ff');
      break;
    }
    case R.HERB: {
      g.fillStyle = '#3f9a3a';
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.beginPath(); g.ellipse(cx + Math.cos(a) * 5, by - 6 + Math.sin(a) * 3, 5, 2.5, a, 0, 7); g.fill(); }
      g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, by - 8, 2.5, 0, 7); g.arc(cx + 4, by - 4, 2, 0, 7); g.fill();
      break;
    }
    case R.MOONFLOWER: {
      if (night) { g.fillStyle = 'rgba(255,150,230,0.35)'; g.beginPath(); g.arc(cx, by - 8, 14, 0, 7); g.fill(); }
      g.strokeStyle = '#3a7a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, by); g.lineTo(cx, by - 10); g.stroke();
      g.fillStyle = '#f39ad8';
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.beginPath(); g.arc(cx + Math.cos(a) * 4, by - 12 + Math.sin(a) * 4, 3.2, 0, 7); g.fill(); }
      g.fillStyle = '#fff6a8'; g.beginPath(); g.arc(cx, by - 12, 2.2, 0, 7); g.fill();
      break;
    }
    case R.BUSH: {
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(cx, by, 12, 4, 0, 0, 7); g.fill();
      g.fillStyle = '#2f7a3a'; g.beginPath(); g.arc(cx - 5, by - 7, 8, 0, 7); g.arc(cx + 5, by - 7, 8, 0, 7); g.arc(cx, by - 12, 8, 0, 7); g.fill();
      g.fillStyle = '#4a5ad8';
      for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(cx - 9 + hash2(x, y, k) * 18, by - 4 - hash2(x, y, k + 3) * 13, 2, 0, 7); g.fill(); }
      break;
    }
    case R.CACTUS: {
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(cx, by, 9, 3, 0, 0, 7); g.fill();
      g.fillStyle = '#3f8a3e';
      g.fillRect(cx - 4, by - 26, 8, 26); g.fillRect(cx - 12, by - 18, 5, 10); g.fillRect(cx - 12, by - 10, 10, 4); g.fillRect(cx + 7, by - 22, 5, 10); g.fillRect(cx + 2, by - 14, 10, 4);
      g.fillStyle = '#f05a7a'; g.beginPath(); g.arc(cx, by - 27, 3, 0, 7); g.fill();
      break;
    }
    case R.CHEST: {
      g.fillStyle = 'rgba(255,220,80,0.25)'; g.beginPath(); g.arc(cx, by - 8, 15 + Math.sin(performance.now() / 300) * 2, 0, 7); g.fill();
      g.fillStyle = '#7a4a1e'; g.fillRect(cx - 11, by - 14, 22, 14);
      g.fillStyle = '#9a6028'; g.fillRect(cx - 11, by - 20, 22, 7);
      g.fillStyle = '#e8c04a'; g.fillRect(cx - 11, by - 14, 22, 2); g.fillRect(cx - 2, by - 16, 4, 6);
      break;
    }
  }
}

// ---------- Здания ----------
const BUILDING_INFO = {
  guild: { name: 'Гильдия авантюристов', icon: '⚔️', wall: '#d8c8a8' },
  shop: { name: 'Лавка', icon: '🛒', wall: '#d9c29a' },
  smith: { name: 'Кузница', icon: '🔨', wall: '#a89a8a' },
  alchemy: { name: 'Алхимик', icon: '⚗️', wall: '#c8b8d8' },
  tavern: { name: 'Таверна', icon: '🍺', wall: '#c9a678' },
  stable: { name: 'Конюшня', icon: '🐎', wall: '#b08860' },
  temple: { name: 'Храм', icon: '⛪', wall: '#e8e4da' },
  house: { name: 'Дом на продажу', icon: '🏠', wall: '#dcc8a4' },
  cottage: { name: 'Домик', icon: '', wall: '#d4bc94' },
};

function drawBuilding(g, b, owned) {
  const px = b.x * TILE, py = b.y * TILE, W = b.w * TILE, H = b.h * TILE;
  const info = BUILDING_INFO[b.type];
  const roofH = H * 0.55;
  const roof = KINGDOMS[b.kingdom].roof;
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px + 6, py + H - 4, W, 8);
  // стена
  g.fillStyle = info.wall; g.fillRect(px, py + roofH - 6, W, H - roofH + 6);
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.strokeRect(px + 1, py + roofH - 5, W - 2, H - roofH + 4);
  // балки
  g.fillStyle = 'rgba(90,60,30,0.5)';
  for (let k = 0; k <= b.w; k++) g.fillRect(px + k * TILE - (k === b.w ? 4 : 0), py + roofH - 6, 4, H - roofH + 6);
  // окна
  for (let k = 0; k < b.w; k++) {
    if (b.x + k === b.door.x) continue;
    if (k % 2 === 1 || b.w <= 4) {
      const wx = px + k * TILE + 8, wy = py + roofH + 6;
      g.fillStyle = '#4b3a28'; g.fillRect(wx - 1, wy - 1, 18, 14);
      g.fillStyle = (G && G.isNight()) ? '#ffd36b' : '#8fc2e6'; g.fillRect(wx, wy, 16, 12);
      g.fillStyle = '#4b3a28'; g.fillRect(wx + 7, wy, 2, 12);
    }
  }
  // дверь
  const dx = b.door.x * TILE, dy = py + H;
  g.fillStyle = '#5a3a1e'; g.fillRect(dx + 6, dy - 24, 20, 24);
  g.fillStyle = '#3e2812'; g.fillRect(dx + 15, dy - 24, 2, 24);
  g.fillStyle = '#e8c04a'; g.beginPath(); g.arc(dx + 21, dy - 12, 1.8, 0, 7); g.fill();
  // крыша
  g.fillStyle = roof;
  g.beginPath(); g.moveTo(px - 6, py + roofH); g.lineTo(px + 10, py - 4); g.lineTo(px + W - 10, py - 4); g.lineTo(px + W + 6, py + roofH); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 2;
  for (let k = 1; k < 4; k++) { const yy = py - 4 + (roofH + 4) * k / 4; const ins = 16 * (1 - k / 4); g.beginPath(); g.moveTo(px - 6 + ins, yy); g.lineTo(px + W + 6 - ins, yy); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(px + 10, py - 4, W - 20, 4);
  if (b.type === 'smith') { g.fillStyle = '#555'; g.fillRect(px + W - 30, py - 18, 12, 22); if (Math.random() < 0.3 && G) G.addParticle((px + W - 24), py - 20, 0, -30, '#999', 1.2, 4); }
  if (b.type === 'tavern') { g.fillStyle = '#555'; g.fillRect(px + 14, py - 14, 10, 16); }
  // вывеска
  if (info.icon) {
    const label = b.type === 'house' && owned ? '🏡' : info.icon;
    g.fillStyle = '#4b3a28'; g.fillRect(dx + 2, dy - 40, 28, 15);
    g.font = '12px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, dx + 16, dy - 32);
  }
}

function drawBoard(g, bd) {
  const px = bd.x * TILE, py = bd.y * TILE;
  g.fillStyle = '#5a3a1e'; g.fillRect(px + 6, py + 4, 4, 26); g.fillRect(px + 22, py + 4, 4, 26);
  g.fillStyle = '#9a6a38'; g.fillRect(px + 1, py - 6, 30, 20);
  g.fillStyle = '#f0e6c8'; g.fillRect(px + 4, py - 3, 9, 7); g.fillRect(px + 16, py - 2, 10, 8); g.fillRect(px + 7, py + 6, 8, 6);
  g.font = 'bold 10px sans-serif'; g.fillStyle = '#ffdc5a'; g.textAlign = 'center'; g.fillText('!', px + 16, py - 10);
}

// ---------- Персонажи ----------
function drawHumanoid(g, x, y, o) {
  const s = o.scale || 1;
  const t = o.anim || 0;
  const leg = Math.sin(t * 12) * 4 * (o.moving ? 1 : 0);
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(0, 12, 10, 4, 0, 0, 7); g.fill();
  if (o.float) g.translate(0, Math.sin(t * 3) * 3 - 4);
  // ноги
  g.fillStyle = o.legs || '#4a3a2a';
  g.fillRect(-6, 2 + leg * 0.3, 5, 10 - leg * 0.3); g.fillRect(1, 2 - leg * 0.3, 5, 10 + leg * 0.3);
  // тело
  g.fillStyle = o.body || '#3a6ab8';
  g.beginPath(); g.roundRect ? g.roundRect(-9, -12, 18, 17, 4) : g.rect(-9, -12, 18, 17); g.fill();
  if (o.belt) { g.fillStyle = o.belt; g.fillRect(-9, 0, 18, 3); }
  if (o.cape) { g.fillStyle = o.cape; g.fillRect(-10, -12, 3, 16); g.fillRect(7, -12, 3, 16); }
  // голова
  g.fillStyle = o.skin || '#f1c9a0';
  g.beginPath(); g.arc(0, -19, 8, 0, 7); g.fill();
  if (o.hair) { g.fillStyle = o.hair; g.beginPath(); g.arc(0, -21, 8.2, Math.PI * 1.02, Math.PI * 1.98); g.fill(); }
  if (o.hood) { g.fillStyle = o.hood; g.beginPath(); g.arc(0, -20, 9.5, Math.PI * 0.9, Math.PI * 2.1); g.fill(); }
  if (o.helmet) { g.fillStyle = o.helmet; g.beginPath(); g.arc(0, -21, 8.8, Math.PI, 0); g.fill(); g.fillRect(-9, -22, 18, 3); }
  // глаза по направлению
  const fx = o.face ? o.face.x : 0, fy = o.face ? o.face.y : 1;
  if (fy > -0.5) {
    g.fillStyle = o.eyes || '#222';
    g.fillRect(-4 + fx * 3, -20 + fy, 2, 3); g.fillRect(2 + fx * 3, -20 + fy, 2, 3);
  }
  if (o.tusks) { g.fillStyle = '#fff'; g.fillRect(-4, -14, 2, 3); g.fillRect(2, -14, 2, 3); }
  if (o.ears) { g.fillStyle = o.skin; g.beginPath(); g.moveTo(-8, -20); g.lineTo(-14, -25); g.lineTo(-7, -16); g.fill(); g.beginPath(); g.moveTo(8, -20); g.lineTo(14, -25); g.lineTo(7, -16); g.fill(); }
  // оружие
  if (o.weapon) drawWeapon(g, o.weapon, o.aim || 0, o.swing || 0);
  g.restore();
}

function drawWeapon(g, wtype, aim, swing) {
  g.save();
  g.translate(0, -4);
  let a = aim;
  if (wtype === 'melee' || wtype === 'club') a = aim - 1.1 + swing * 2.2;
  g.rotate(a);
  if (wtype === 'melee') {
    g.fillStyle = '#6b4423'; g.fillRect(6, -2, 6, 4);
    g.fillStyle = '#c9a43a'; g.fillRect(11, -5, 3, 10);
    g.fillStyle = '#dfe6ee'; g.beginPath(); g.moveTo(14, -2.5); g.lineTo(30, -2); g.lineTo(34, 0); g.lineTo(30, 2); g.lineTo(14, 2.5); g.fill();
  } else if (wtype === 'club') {
    g.fillStyle = '#6b4423'; g.fillRect(6, -3, 22, 6); g.beginPath(); g.arc(30, 0, 7, 0, 7); g.fill();
  } else if (wtype === 'bow') {
    g.strokeStyle = '#7a4a22'; g.lineWidth = 3; g.beginPath(); g.arc(8, 0, 14, -1.2, 1.2); g.stroke();
    g.strokeStyle = '#eee'; g.lineWidth = 1; g.beginPath(); g.moveTo(8 + Math.cos(-1.2) * 14, Math.sin(-1.2) * 14); g.lineTo(8 + Math.cos(1.2) * 14, Math.sin(1.2) * 14); g.stroke();
  } else if (wtype === 'staff') {
    g.fillStyle = '#6b4423'; g.fillRect(4, -2, 26, 4);
    g.fillStyle = '#7fd6ff'; g.beginPath(); g.arc(32, 0, 5, 0, 7); g.fill();
    g.fillStyle = 'rgba(127,214,255,0.35)'; g.beginPath(); g.arc(32, 0, 9, 0, 7); g.fill();
  }
  g.restore();
}

function drawHorse(g, x, y, t, moving, faceX) {
  g.save(); g.translate(x, y + 6);
  if (faceX < 0) g.scale(-1, 1);
  const leg = moving ? Math.sin(t * 14) * 5 : 0;
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(0, 14, 22, 5, 0, 0, 7); g.fill();
  g.fillStyle = '#6a4326';
  g.fillRect(-14, 2 + leg * 0.2, 4, 12); g.fillRect(-6, 2 - leg * 0.2, 4, 12); g.fillRect(6, 2 + leg * 0.2, 4, 12); g.fillRect(12, 2 - leg * 0.2, 4, 12);
  g.fillStyle = '#8a5a34'; g.beginPath(); g.ellipse(0, 0, 20, 9, 0, 0, 7); g.fill();
  g.beginPath(); g.moveTo(14, -4); g.lineTo(22, -18); g.lineTo(28, -16); g.lineTo(20, 2); g.fill();
  g.beginPath(); g.ellipse(26, -17, 7, 4, 0.4, 0, 7); g.fill();
  g.fillStyle = '#3a2412'; g.fillRect(14, -20, 8, 4); g.beginPath(); g.moveTo(-20, -2); g.quadraticCurveTo(-30, 2, -26, 12); g.lineTo(-22, 2); g.fill();
  g.fillStyle = '#b8322a'; g.fillRect(-8, -9, 14, 6);
  g.restore();
}

function drawMonster(g, m, t) {
  const d = m.def;
  const x = m.x, y = m.y;
  const flash = m.hitFlash > 0;
  const col = flash ? '#fff' : (m.elite ? shade(d.color, -10) : d.color);
  const face = m.face || { x: 1, y: 0 };
  const moving = m.moving;
  const s = m.elite ? 1.35 : 1;
  g.save();
  if (m.elite) { g.fillStyle = 'rgba(255,200,40,0.22)'; g.beginPath(); g.arc(x, y, d.r * 2.2, 0, 7); g.fill(); }
  switch (d.shape) {
    case 'slime': {
      const sq = Math.sin(t * 6 + m.seed) * 0.15;
      g.translate(x, y); g.scale(s, s);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(0, 9, 12, 4, 0, 0, 7); g.fill();
      g.fillStyle = col; g.globalAlpha = 0.9;
      g.beginPath(); g.ellipse(0, 2 - sq * 8, 12 * (1 + sq), 10 * (1 - sq), 0, Math.PI, 0); g.lineTo(12 * (1 + sq), 8); g.lineTo(-12 * (1 + sq), 8); g.fill();
      g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(-4, -3, 3, 0, 7); g.fill();
      g.fillStyle = '#123'; g.fillRect(-5 + face.x * 2, 0, 2.5, 4); g.fillRect(3 + face.x * 2, 0, 2.5, 4);
      break;
    }
    case 'wolf': {
      g.translate(x, y); g.scale(s, s);
      if (face.x < 0) g.scale(-1, 1);
      const leg = moving ? Math.sin(t * 16 + m.seed) * 4 : 0;
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(0, 10, 15, 4, 0, 0, 7); g.fill();
      g.fillStyle = shade(col, -25); g.fillRect(-10, 2 + leg * 0.3, 3, 8); g.fillRect(-4, 2 - leg * 0.3, 3, 8); g.fillRect(5, 2 + leg * 0.3, 3, 8); g.fillRect(9, 2 - leg * 0.3, 3, 8);
      g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, 14, 7, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(13, -5, 7, 6, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(17, -4); g.lineTo(24, -2); g.lineTo(17, 1); g.fill();
      g.beginPath(); g.moveTo(9, -9); g.lineTo(11, -16); g.lineTo(14, -10); g.fill();
      g.beginPath(); g.moveTo(-13, -2); g.quadraticCurveTo(-22, -10, -20, 0); g.fill();
      g.fillStyle = m.state === 'chase' ? '#f33' : '#ff4'; g.fillRect(14, -7, 2, 2);
      break;
    }
    case 'scorpion': {
      g.translate(x, y); g.scale(s, s);
      if (face.x < 0) g.scale(-1, 1);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(0, 8, 16, 4, 0, 0, 7); g.fill();
      g.strokeStyle = shade(col, -30); g.lineWidth = 2;
      for (let k = 0; k < 3; k++) { const l = Math.sin(t * 14 + k) * 2 * (moving ? 1 : 0); g.beginPath(); g.moveTo(-4 + k * 5, 2); g.lineTo(-8 + k * 5 + l, 9); g.moveTo(-4 + k * 5, -2); g.lineTo(-8 + k * 5 - l, -8); g.stroke(); }
      g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, 11, 6, 0, 0, 7); g.fill();
      g.beginPath(); g.arc(14, -5, 4, 0, 7); g.arc(14, 5, 4, 0, 7); g.fill();
      g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.moveTo(-10, 0); g.quadraticCurveTo(-22, -4, -16, -16); g.quadraticCurveTo(-10, -22, -4, -14); g.stroke();
      g.fillStyle = '#300'; g.beginPath(); g.arc(-4, -14, 3, 0, 7); g.fill();
      break;
    }
    case 'humanoid': case 'skeleton': case 'troll': {
      const o = { anim: t + m.seed, moving, face, aim: m.aim || 0, swing: m.swing || 0 };
      if (m.type === 'goblin') Object.assign(o, { skin: flash ? '#fff' : col, body: '#7a5a3a', legs: '#4a3a2a', ears: true, eyes: '#ff3', scale: 0.85 * s, weapon: 'melee' });
      else if (m.type === 'bandit') Object.assign(o, { skin: '#e0b090', body: flash ? '#fff' : col, hood: '#5a2a20', legs: '#333', belt: '#2a1a10', scale: s, weapon: 'melee' });
      else if (m.type === 'orc') Object.assign(o, { skin: flash ? '#fff' : col, body: '#5a4030', legs: '#3a2a1a', tusks: true, helmet: '#666', scale: 1.25 * s, weapon: 'club' });
      else if (d.shape === 'skeleton') Object.assign(o, { skin: flash ? '#fff' : col, body: '#d8d4c4', legs: '#c8c4b4', eyes: '#f22', scale: s, weapon: 'bow' });
      else if (d.shape === 'troll') Object.assign(o, { skin: flash ? '#fff' : col, body: '#5a6a4a', legs: '#4a5a3a', tusks: true, scale: 1.7 * s, weapon: 'club' });
      drawHumanoid(g, x, y, o);
      break;
    }
    case 'wraith': {
      g.translate(x, y + Math.sin(t * 3 + m.seed) * 4 - 6); g.scale(s, s);
      g.globalAlpha = 0.75;
      g.fillStyle = col;
      g.beginPath(); g.arc(0, -10, 11, Math.PI, 0); g.lineTo(11, 12);
      for (let k = 0; k < 4; k++) g.lineTo(11 - (k * 2 + 1) * 2.75, 12 + (k % 2 ? 0 : 6) + Math.sin(t * 8 + k) * 2);
      g.lineTo(-11, 12); g.fill();
      g.globalAlpha = 1; g.fillStyle = '#e8f'; g.beginPath(); g.arc(-4 + face.x * 2, -10, 2.5, 0, 7); g.arc(4 + face.x * 2, -10, 2.5, 0, 7); g.fill();
      break;
    }
    case 'golem': {
      g.translate(x, y); g.scale(s, s);
      const b = moving ? Math.sin(t * 6) * 2 : 0;
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(0, 14, 18, 5, 0, 0, 7); g.fill();
      g.fillStyle = shade(col, -20); g.fillRect(-12, 4 + b, 9, 10); g.fillRect(3, 4 - b, 9, 10);
      g.fillStyle = col; g.fillRect(-15, -16, 30, 22); g.fillRect(-23, -14 + b, 8, 18); g.fillRect(15, -14 - b, 8, 18);
      g.fillStyle = shade(col, 15); g.fillRect(-8, -28, 16, 13);
      g.fillStyle = '#4ff'; g.fillRect(-5, -24, 3, 3); g.fillRect(2, -24, 3, 3); g.beginPath(); g.arc(0, -6, 3, 0, 7); g.fill();
      break;
    }
    case 'dragon': {
      g.translate(x, y);
      if (face.x < 0) g.scale(-1, 1);
      const wf = Math.sin(t * 4) * 0.5;
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(0, 40, 60, 14, 0, 0, 7); g.fill();
      g.translate(0, -10 + Math.sin(t * 2) * 4);
      g.fillStyle = shade(col, -35);
      g.beginPath(); g.moveTo(-5, -10); g.lineTo(-50, -60 - wf * 30); g.lineTo(-70, -20 - wf * 20); g.lineTo(-30, 0); g.fill();
      g.beginPath(); g.moveTo(5, -10); g.lineTo(30, -70 - wf * 30); g.lineTo(55, -35 - wf * 20); g.lineTo(20, 0); g.fill();
      g.fillStyle = col;
      g.beginPath(); g.moveTo(-30, 0); g.quadraticCurveTo(-70, 10, -80, -10); g.quadraticCurveTo(-65, 20, -25, 15); g.fill();
      g.beginPath(); g.ellipse(0, 5, 38, 22, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(25, -5); g.quadraticCurveTo(45, -25, 50, -35); g.lineTo(60, -28); g.quadraticCurveTo(50, -10, 35, 10); g.fill();
      g.beginPath(); g.ellipse(60, -36, 16, 10, 0.3, 0, 7); g.fill();
      g.fillStyle = '#f5d142'; g.beginPath(); g.arc(64, -40, 3, 0, 7); g.fill();
      g.fillStyle = '#222'; g.beginPath(); g.moveTo(52, -44); g.lineTo(48, -58); g.lineTo(58, -46); g.fill();
      g.fillStyle = shade(col, 30); g.beginPath(); g.ellipse(4, 12, 24, 9, 0, 0, 7); g.fill();
      g.fillStyle = shade(col, -40); g.fillRect(-22, 20, 10, 18); g.fillRect(14, 20, 10, 18);
      if (m.breath > 0) { g.fillStyle = 'rgba(255,140,30,0.6)'; g.beginPath(); g.arc(78, -34, 8 + Math.random() * 6, 0, 7); g.fill(); }
      break;
    }
  }
  g.restore();
}

function shade(hex, d) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + d)), gg = Math.max(0, Math.min(255, ((n >> 8) & 255) + d)), b = Math.max(0, Math.min(255, (n & 255) + d));
  return '#' + ((1 << 24) | (r << 16) | (gg << 8) | b).toString(16).slice(1);
}

function drawCampfire(g, c, t) {
  const x = c.x, y = c.y;
  g.fillStyle = 'rgba(255,160,40,0.2)'; g.beginPath(); g.arc(x, y, 26 + Math.sin(t * 9) * 3, 0, 7); g.fill();
  g.fillStyle = '#5a3a1e'; g.save(); g.translate(x, y + 6); g.rotate(0.4); g.fillRect(-12, -3, 24, 6); g.rotate(-0.8); g.fillRect(-12, -3, 24, 6); g.restore();
  for (let k = 0; k < 3; k++) {
    const f = Math.sin(t * 12 + k * 2) * 3;
    g.fillStyle = ['#ff5a1a', '#ffa21a', '#ffe36b'][k];
    g.beginPath(); g.moveTo(x - 8 + k * 3, y + 4); g.quadraticCurveTo(x, y - 18 + k * 5 + f, x + 8 - k * 3, y + 4); g.fill();
  }
}

// Карта мира в 1px на тайл
function buildWorldImage(w) {
  const c = document.createElement('canvas');
  c.width = w.W; c.height = w.H;
  const g = c.getContext('2d');
  const img = g.createImageData(w.W, w.H);
  for (let i = 0; i < w.tiles.length; i++) {
    const t = w.tiles[i];
    let col = TILE_COLORS[t];
    const r = w.res[i];
    if (r === R.TREE || r === R.PINE) col = [36, 92, 40];
    if (w.solid[i] && t === T.TOWN) col = [120, 70, 50];
    img.data[i * 4] = col[0]; img.data[i * 4 + 1] = col[1]; img.data[i * 4 + 2] = col[2]; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
