// ====== Строительство: детали, привязка к сетке, коллизии ======
'use strict';

const BS = 3; // размер клетки строительства (м)
const STEP_UP = 0.55;

const BUILD = { pieces: [], grid: new Map(), GC: 6, seq: 1, mats: null, ghostOk: null, ghostBad: null };

function canvasTex(draw, w = 128, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function initBuildMats() {
  const R = Math.random;
  const planks = canvasTex((g, w, h) => {
    const n = 6, ph = h / n;
    for (let i = 0; i < n; i++) {
      const L = 34 + R() * 10, y0 = i * ph;
      g.fillStyle = `hsl(${26 + R() * 6}, ${38 + R() * 12}%, ${L}%)`; g.fillRect(0, y0, w, ph);
      // волокна
      for (let k = 0; k < 26; k++) {
        g.strokeStyle = `rgba(${R() < 0.5 ? '40,22,8' : '210,160,110'},${0.08 + R() * 0.12})`; g.lineWidth = 0.6 + R() * 1.2;
        const yy = y0 + R() * ph; g.beginPath(); g.moveTo(0, yy);
        for (let x = 0; x <= w; x += 32) g.lineTo(x, yy + Math.sin(x * 0.05 + k) * 1.2);
        g.stroke();
      }
      // сучок
      if (R() < 0.6) { const kx = R() * w, ky = y0 + ph * (0.3 + R() * 0.4); g.fillStyle = 'rgba(50,25,10,0.55)'; g.beginPath(); g.ellipse(kx, ky, 5 + R() * 4, 2.5, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(50,25,10,0.25)'; g.beginPath(); g.ellipse(kx, ky, 11, 4.5, 0, 0, 7); g.stroke(); }
      // стыки и шляпки гвоздей
      const jx = (i * 97) % w;
      g.fillStyle = 'rgba(25,12,4,0.7)'; g.fillRect(jx, y0, 2, ph);
      g.fillStyle = 'rgba(30,30,32,0.8)'; for (const nx of [jx - 6, jx + 8]) for (const ny of [y0 + ph * 0.3, y0 + ph * 0.7]) g.fillRect(nx, ny, 2.5, 2.5);
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, y0, w, 2.5);
      g.fillStyle = 'rgba(255,220,170,0.12)'; g.fillRect(0, y0 + 2.5, w, 1.5);
    }
  }, 256, 256);
  const stone = canvasTex((g, w, h) => {
    g.fillStyle = '#4c4a46'; g.fillRect(0, 0, w, h);
    const rows = 6, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = -(r % 2) * 22 - R() * 10;
      while (x < w) {
        const bw = 34 + R() * 30, l = 95 + R() * 45, t = R() * 12 - 6;
        g.fillStyle = `rgb(${l + t},${l * 0.97 + t},${l * 0.92})`;
        g.beginPath(); g.roundRect ? g.roundRect(x + 2, r * rh + 2, bw - 4, rh - 4, 4) : g.rect(x + 2, r * rh + 2, bw - 4, rh - 4); g.fill();
        // светлый верх, тёмный низ — объём
        g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 3, r * rh + 3, bw - 6, 3);
        g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 3, r * rh + rh - 6, bw - 6, 3);
        for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},0.08)`; g.fillRect(x + 4 + R() * (bw - 10), r * rh + 4 + R() * (rh - 10), 2 + R() * 4, 2 + R() * 3); }
        x += bw;
      }
    }
  }, 256, 256);
  const roof = canvasTex((g, w, h) => {
    g.fillStyle = '#4a1e16'; g.fillRect(0, 0, w, h);
    const rows = 8, rh = h / rows, cw = w / 8;
    for (let r = 0; r < rows; r++) for (let c = -1; c < 9; c++) {
      const x = c * cw + (r % 2) * cw / 2, y = r * rh;
      const gr = g.createLinearGradient(0, y, 0, y + rh);
      const L = 30 + R() * 9;
      gr.addColorStop(0, `hsl(10, 48%, ${L - 8}%)`); gr.addColorStop(0.7, `hsl(12, 50%, ${L}%)`); gr.addColorStop(1, `hsl(12, 45%, ${L + 6}%)`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + cw - 1, y); g.lineTo(x + cw - 1, y + rh * 0.8); g.quadraticCurveTo(x + cw / 2, y + rh * 1.08, x + 1, y + rh * 0.8); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y, 1.5, rh * 0.8);
    }
  }, 256, 256);
  const thatch = canvasTex((g, w, h) => {
    g.fillStyle = '#b8984e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.strokeStyle = `hsl(42, 45%, ${35 + Math.random() * 25}%)`; g.beginPath(); const x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 4, y + 12); g.stroke(); }
  });
  BUILD.mats = {
    wood: toonMat({ map: planks }),
    stone: toonMat({ map: stone }),
    roof: toonMat({ map: roof }),
    thatch: toonMat({ map: thatch }),
    dark: toonMat({ color: 0x4a3020 }),
    dark2: toonMat({ color: 0x3a2516 }),
    beam: toonMat({ color: 0x5a3a22 }),
    shutter: toonMat({ color: 0x3f6a4a }),
    iron: toonMat({ color: 0x555a60 }),
    cloth: toonMat({ color: 0xb03a3a }),
    white: toonMat({ color: 0xe8e0d0 }),
    fire: new THREE.MeshBasicMaterial({ color: 0xffa030 }),
    fire2: new THREE.MeshBasicMaterial({ color: 0xffe070 }),
    glass: toonMat({ color: 0x9fd0ff, transparent: true, opacity: 0.35 }),
    coal: toonMat({ color: 0x222222 }),
    water: toonMat({ color: 0x2f74b5 }),
  };
  BUILD.ghostOk = new THREE.MeshBasicMaterial({ color: 0x55ff77, transparent: true, opacity: 0.4, depthWrite: false });
  BUILD.ghostBad = new THREE.MeshBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0.4, depthWrite: false });
}

function box(g, w, h, d, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.y = ry;
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  return m;
}

// ---------- Материалы и формы для реквизита (костёр, колодец, факел) ----------
function flameTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  // язык пламени: каплевидная форма, снизу горячее ядро, к верху гаснет
  const lin = g.createLinearGradient(0, 124, 0, 0);
  lin.addColorStop(0, 'rgba(255,235,170,1)'); lin.addColorStop(0.35, 'rgba(255,170,60,0.95)');
  lin.addColorStop(0.7, 'rgba(240,90,20,0.6)'); lin.addColorStop(1, 'rgba(160,30,0,0)');
  g.fillStyle = lin;
  g.beginPath(); g.moveTo(32, 0);
  g.bezierCurveTo(40, 30, 62, 66, 56, 98); g.bezierCurveTo(52, 126, 12, 126, 8, 98); g.bezierCurveTo(2, 66, 24, 30, 32, 0);
  g.fill();
  g.globalCompositeOperation = 'lighter';
  const core = g.createRadialGradient(32, 104, 1, 32, 100, 26);
  core.addColorStop(0, 'rgba(255,255,235,0.9)'); core.addColorStop(1, 'rgba(255,200,80,0)');
  g.fillStyle = core; g.fillRect(0, 60, 64, 68);
  const t = new THREE.CanvasTexture(c); return t;
}
function flameCluster(mat, w, h, n) {
  const grp = new THREE.Group(), geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
  for (let k = 0; k < n; k++) { const m = new THREE.Mesh(geo, mat); m.rotation.y = k / n * Math.PI; m.renderOrder = 5; grp.add(m); }
  return grp;
}
function propMats() {
  if (BUILD.props) return BUILD.props;
  const ft = flameTexture();
  const rock = rockMaterial(); rock.vertexColors = false; rock.color.setRGB(0.62, 0.6, 0.57);
  // кладка колодца: неровные камни на тёмном растворе
  const wst = canvasTex((g, w, h) => {
    g.fillStyle = '#4a4640'; g.fillRect(0, 0, w, h);
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      let x = (r % 2) * -14;
      while (x < w) {
        const sw = 20 + Math.random() * 18, l = 105 + Math.random() * 45, y0 = r * h / rows;
        g.fillStyle = `rgb(${l},${l * 0.97},${l * 0.92})`;
        g.beginPath(); g.ellipse(x + sw / 2, y0 + h / rows / 2, sw / 2 - 1.5, h / rows / 2 - 2.5, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.ellipse(x + sw / 2 - 2, y0 + h / rows / 2 - 4, sw / 3, h / rows / 5, 0, 0, Math.PI * 2); g.fill();
        x += sw;
      }
    }
  }, 128, 128);
  wst.repeat.set(5, 2.6);
  // кольцо колодца: профиль толстой стенки со скруглённым верхом
  const prof = [[0.86, 0.45], [0.86, 0.95], [0.9, 1.0], [1.12, 1.0], [1.17, 0.95], [1.2, 0.0], [1.22, -0.1]].map(([x, y]) => new THREE.Vector2(x, y));
  BUILD.props = {
    rock, stoneGeo: [makeRockGeo(11, [1.3, 0.8, 1.1], 1), makeRockGeo(23, [1.1, 0.9, 1.2], 1), makeRockGeo(37, [1.2, 0.75, 1], 1)],
    ash: toonMat({ color: 0x2c2622 }),
    log: new THREE.MeshLambertMaterial({ map: FLORA.tex.bark, color: 0x8a6a4a }),
    logGeo: (() => { const gg = new THREE.CylinderGeometry(0.06, 0.075, 0.82, 7); return gg; })(),
    postGeo: new THREE.CylinderGeometry(0.08, 0.1, 2.5, 8),
    ember: new THREE.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }),
    flame: new THREE.MeshBasicMaterial({ map: ft, color: 0xffc070, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    flameCore: new THREE.MeshBasicMaterial({ map: ft, color: 0xfff0b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    wellGeo: new THREE.LatheGeometry(prof, 28),
    wellStone: new THREE.MeshLambertMaterial({ map: wst, side: THREE.DoubleSide }),
    wellWater: new THREE.MeshLambertMaterial({ color: 0x14303a }),
    rope: toonMat({ color: 0xb09a70 }),
  };
  // яркость выше 1 — пламя попадает в свечение (bloom)
  BUILD.props.flame.color.setRGB(2.6, 1.55, 0.75);
  BUILD.props.flameCore.color.setRGB(2.8, 2.4, 1.6);
  BUILD.props.ember.color.setRGB(2.2, 0.9, 0.3);
  return BUILD.props;
}

// Строит визуал детали. Локальные координаты: центр клетки/ребра/объекта, y=0 — основание.
// Для рёбер: стена вдоль оси X (длина по X).
// каркас стены: угловые столбы, нижний и верхний брус (размер чуть разный по осям — без мерцания на стыках)
function wallFrame(g, p, stone) {
  const M = BUILD.mats, k = p.axis === 'z' ? 0.02 : 0;
  if (stone) {
    for (const x of [-BS / 2 + 0.2, BS / 2 - 0.2]) box(g, 0.42 - k, 3.0, 0.4 - k, M.stone, x, 1.5, 0);
    box(g, BS + 0.02 - k, 0.18, 0.42 - k, M.stone, 0, 3.0, 0);
    box(g, BS + 0.02 - k, 0.24, 0.4 - k, M.stone, 0, 0.12, 0);
    return;
  }
  for (const x of [-BS / 2 + 0.13, BS / 2 - 0.13]) box(g, 0.28 - k, 3.0, 0.38 - k, M.beam, x, 1.5, 0);
  box(g, BS - k, 0.2, 0.38 - k, M.beam, 0, 0.1, 0);
  box(g, BS - k, 0.2, 0.38 - k, M.beam, 0, 2.95, 0);
}
function makePieceMesh(p) {
  const M = BUILD.mats, g = new THREE.Group();
  const mat = p.type.startsWith('stone') ? M.stone : M.wood;
  const T = p.type;
  if (T === 'wood_foundation' || T === 'stone_foundation') {
    box(g, BS, p.depth, BS, mat, 0, -p.depth / 2, 0);
  } else if (T === 'wood_floor') {
    box(g, BS, 0.2, BS, M.wood, 0, -0.1, 0);
  } else if (T === 'wood_wall' || T === 'stone_wall') {
    box(g, BS, 3, 0.3, mat, 0, 1.5, 0);
    wallFrame(g, p, T === 'stone_wall');
  } else if (T === 'wood_doorway') {
    const sw = (BS - 1.3) / 2;
    box(g, sw, 3, 0.3, M.wood, -BS / 2 + sw / 2, 1.5, 0);
    box(g, sw, 3, 0.3, M.wood, BS / 2 - sw / 2, 1.5, 0);
    box(g, 1.3, 0.7, 0.3, M.wood, 0, 2.65, 0);
    wallFrame(g, p, false);
    for (const x of [-0.71, 0.71]) box(g, 0.12, 2.36, 0.38, M.beam, x, 1.15, 0);
    box(g, 1.6, 0.16, 0.4, M.beam, 0, 2.38, 0);
    const pivot = new THREE.Group(); pivot.position.set(-0.65, 0, 0);
    for (let i = 0; i < 5; i++) box(pivot, 0.25, 2.28, 0.1, i % 2 ? M.dark : M.dark2, 0.13 + i * 0.255, 1.15, 0);
    for (const yy of [0.45, 1.85]) { box(pivot, 1.22, 0.14, 0.05, M.dark2, 0.64, yy, 0.07); box(pivot, 0.75, 0.06, 0.03, M.iron, 0.36, yy, 0.11); box(pivot, 1.22, 0.14, 0.05, M.dark2, 0.64, yy, -0.07); }
    const brace = box(pivot, 0.12, 1.5, 0.05, M.dark2, 0.64, 1.15, 0.07); brace.rotation.z = -0.72;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 5, 12), M.iron); ring.position.set(1.08, 1.05, 0.13); pivot.add(ring);
    box(pivot, 0.06, 0.06, 0.06, M.iron, 1.08, 1.13, 0.1);
    pivot.rotation.y = p.open ? -Math.PI / 2 * 0.95 : 0;
    g.add(pivot); p.doorPivot = pivot;
  } else if (T === 'wood_window') {
    const sw = (BS - 1.1) / 2;
    box(g, BS, 1.1, 0.3, M.wood, 0, 0.55, 0);
    box(g, BS, 0.9, 0.3, M.wood, 0, 2.55, 0);
    box(g, sw, 1.0, 0.3, M.wood, -BS / 2 + sw / 2, 1.6, 0);
    box(g, sw, 1.0, 0.3, M.wood, BS / 2 - sw / 2, 1.6, 0);
    wallFrame(g, p, false);
    box(g, 1.1, 1.0, 0.04, M.glass, 0, 1.6, 0).castShadow = false;
    box(g, 0.06, 1.0, 0.1, M.dark, 0, 1.6, 0);
    box(g, 1.1, 0.06, 0.1, M.dark, 0, 1.6, 0);
    for (const sz of [1, -1]) {
      box(g, 1.36, 0.12, 0.12, M.beam, 0, 2.16, sz * 0.18);
      box(g, 1.4, 0.1, 0.22, M.beam, 0, 1.06, sz * 0.22);
      for (const x of [-0.62, 0.62]) box(g, 0.12, 1.1, 0.1, M.beam, x, 1.6, sz * 0.18);
    }
    // открытые ставни
    for (const x of [-1, 1]) for (let i = 0; i < 2; i++) box(g, 0.25, 1.06, 0.05, M.shutter, x * (0.73 + 0.13 + i * 0.26), 1.6, 0.2);
    for (const x of [-1, 1]) for (const yy of [1.3, 1.9]) box(g, 0.5, 0.07, 0.03, M.dark2, x * 0.99, yy, 0.24);
  } else if (T === 'fence') {
    for (const x of [-1.4, 0, 1.4]) box(g, 0.15, 1.2, 0.15, M.wood, x, 0.6, 0);
    box(g, BS, 0.12, 0.08, M.wood, 0, 0.85, 0); box(g, BS, 0.12, 0.08, M.wood, 0, 0.4, 0);
  } else if (T === 'wood_roof') {
    // скат: поднимается на 1.5 м вдоль +Z локально
    const len = Math.hypot(BS, 1.5);
    const slab = box(g, BS + 0.4, 0.18, len + 0.25, p.village ? M.thatch : M.roof, 0, 0.75 + 0.1, 0);
    slab.rotation.x = -Math.atan2(1.5, BS);
    // фронтон (треугольник) по бокам
    const tri = new THREE.Shape(); tri.moveTo(-BS / 2, 0); tri.lineTo(BS / 2, 1.5); tri.lineTo(BS / 2, 0); tri.lineTo(-BS / 2, 0);
    const tg = new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false });
    for (const px of [-BS / 2 + 0.2, BS / 2]) {
      const m = new THREE.Mesh(tg, M.wood); m.rotation.y = -Math.PI / 2; m.position.x = px; m.castShadow = true;
      g.add(m);
    }
    // карнизная доска и конёк
    const a = Math.atan2(1.5, BS);
    const fas = box(g, BS + 0.42, 0.24, 0.07, M.beam, 0, -0.02, -BS / 2 - 0.2); fas.rotation.x = -a;
    box(g, BS + 0.42, 0.16, 0.24, M.beam, 0, 1.62, BS / 2 - 0.05);
    // стропильные балки под свесом
    for (const x of [-BS / 2 + 0.1, 0, BS / 2 - 0.1]) { const r = box(g, 0.12, 0.14, len + 0.2, M.beam, x, 0.66, 0); r.rotation.x = -a; }
  } else if (T === 'wood_stairs') {
    for (let s = 0; s < 6; s++) box(g, BS * 0.9, (s + 1) * 0.5, 0.5, M.wood, 0, (s + 1) * 0.25, -BS / 2 + 0.25 + s * 0.5);
  } else if (T === 'campfire') {
    const P = propMats();
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * Math.PI * 2 + 0.2, st = new THREE.Mesh(P.stoneGeo[k % P.stoneGeo.length], P.rock);
      st.position.set(Math.cos(a) * 0.58, -0.04, Math.sin(a) * 0.58); st.rotation.y = a * 3.1; st.scale.setScalar(0.17 + (k % 3) * 0.025);
      st.castShadow = st.receiveShadow = true; g.add(st);
    }
    const ash = new THREE.Mesh(new THREE.CircleGeometry(0.48, 16), P.ash); ash.rotation.x = -Math.PI / 2; ash.position.y = 0.02; g.add(ash);
    for (let k = 0; k < 5; k++) { // брёвна шалашиком
      const a = k / 5 * Math.PI * 2, l = new THREE.Mesh(P.logGeo, P.log);
      l.position.set(Math.cos(a) * 0.17, 0.27, Math.sin(a) * 0.17);
      l.lookAt(0, 0.62, 0); l.rotateX(Math.PI / 2); l.castShadow = true; g.add(l);
    }
    const em = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), P.ember); em.rotation.x = -Math.PI / 2; em.position.y = 0.04; g.add(em);
    const f1 = flameCluster(P.flame, 0.78, 1.25, 3); f1.position.y = 0.06; g.add(f1);
    const f2 = flameCluster(P.flameCore, 0.42, 0.78, 2); f2.position.y = 0.06; f2.rotation.y = 0.5; g.add(f2);
    p.flames = [f1, f2];
  } else if (T === 'workbench') {
    box(g, 1.6, 0.12, 0.8, M.wood, 0, 0.85, 0);
    for (const [x, z] of [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]]) box(g, 0.12, 0.85, 0.12, M.dark, x, 0.42, z);
    box(g, 1.4, 0.08, 0.6, M.wood, 0, 0.3, 0);
    box(g, 0.3, 0.1, 0.12, M.iron, -0.3, 0.97, 0.1); box(g, 0.05, 0.05, 0.4, M.dark, 0.3, 0.95, -0.1);
  } else if (T === 'furnace') {
    box(g, 1.4, 1.4, 1.4, M.stone, 0, 0.7, 0);
    box(g, 0.6, 0.5, 0.05, M.coal, 0, 0.45, 0.71);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.05), M.fire); f.position.set(0, 0.4, 0.72); g.add(f);
    box(g, 0.4, 0.8, 0.4, M.stone, 0.3, 1.8, -0.3);
    p.flames = [f];
  } else if (T === 'chest') {
    box(g, 1.0, 0.55, 0.6, M.wood, 0, 0.28, 0);
    box(g, 1.02, 0.18, 0.62, M.dark, 0, 0.64, 0);
    box(g, 0.12, 0.16, 0.04, M.iron, 0, 0.52, 0.31);
  } else if (T === 'bed') {
    box(g, 1.1, 0.35, 2.1, M.wood, 0, 0.18, 0);
    box(g, 1.0, 0.15, 1.9, M.white, 0, 0.42, 0.05);
    box(g, 1.02, 0.18, 1.2, M.cloth, 0, 0.45, 0.4);
    box(g, 0.7, 0.14, 0.4, M.white, 0, 0.55, -0.75);
    box(g, 1.1, 0.8, 0.1, M.wood, 0, 0.4, -1.05);
  } else if (T === 'torch_post') {
    box(g, 0.1, 1.6, 0.1, M.dark, 0, 0.8, 0);
    const P = propMats();
    box(g, 0.16, 0.14, 0.16, M.dark, 0, 1.62, 0);
    const f = flameCluster(P.flame, 0.26, 0.48, 2); f.position.y = 1.66; g.add(f);
    const f2 = flameCluster(P.flameCore, 0.14, 0.28, 2); f2.position.y = 1.66; g.add(f2);
    p.flames = [f, f2];
  } else if (T === 'table') {
    box(g, 1.4, 0.1, 0.9, M.wood, 0, 0.78, 0);
    for (const [x, z] of [[-0.6, -0.35], [0.6, -0.35], [-0.6, 0.35], [0.6, 0.35]]) box(g, 0.1, 0.75, 0.1, M.dark, x, 0.37, z);
  } else if (T === 'well') {
    const P = propMats();
    const ring = new THREE.Mesh(P.wellGeo, P.wellStone); ring.castShadow = ring.receiveShadow = true; g.add(ring);
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.86, 20), P.wellWater); w.rotation.x = -Math.PI / 2; w.position.y = 0.45; g.add(w);
    for (const x of [-1.05, 1.05]) { const post = new THREE.Mesh(P.postGeo, P.log); post.position.set(x, 1.25, 0); post.castShadow = true; g.add(post); }
    const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 8), P.log); ax.rotation.z = Math.PI / 2; ax.position.y = 1.75; ax.castShadow = true; g.add(ax);
    box(g, 0.05, 0.35, 0.05, M.dark, 1.2, 1.6, 0.0).rotation.x = 0.6; // ручка ворота
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4), P.rope); rope.position.set(0, 1.47, 0); g.add(rope);
    const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.24, 12, 1, true), P.log); bk.position.set(0, 1.1, 0); bk.material.side = THREE.DoubleSide; g.add(bk);
    for (const yy of [1.02, 1.18]) { const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 4, 14), M.iron); hoop.rotation.x = Math.PI / 2; hoop.position.set(0, yy, 0); g.add(hoop); }
    for (const sgn of [1, -1]) { const r = box(g, 2.9, 0.12, 1.75, M.thatch, 0, 2.38, sgn * 0.62); r.rotation.x = sgn * 0.62; }
    box(g, 2.9, 0.14, 0.14, M.dark, 0, 2.86, 0);
  } else if (T === 'stall') {
    box(g, 2.6, 0.9, 1.0, M.wood, 0, 0.45, 0);
    for (const x of [-1.25, 1.25]) { box(g, 0.12, 2.6, 0.12, M.dark, x, 1.3, -0.45); box(g, 0.12, 2.3, 0.12, M.dark, x, 1.15, 0.45); }
    const aw = box(g, 2.9, 0.08, 1.5, M.cloth, 0, 2.45, 0.05); aw.rotation.x = 0.25;
    for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), toonMat({ color: [0xd03030, 0xe0a030, 0x60a040, 0xa05030, 0xe0e0a0][k] })); c.position.set(-0.9 + k * 0.45, 1.0, 0.1); g.add(c); }
  }
  return g;
}

// Коллайдеры в мировых координатах
function pieceColliders(p) {
  const out = [], ramps = [];
  const T = p.type;
  const aabbLocal = (lx0, lx1, y0, y1, lz0, lz1) => {
    // поворот на p.rot * 90° вокруг (p.x, p.z)
    const pts = [[lx0, lz0], [lx1, lz1]].map(([x, z]) => {
      let rx = x, rz = z;
      for (let i = 0; i < (p.rot || 0); i++) { const t = rx; rx = rz; rz = -t; }
      return [rx, rz];
    });
    out.push({ x0: p.x + Math.min(pts[0][0], pts[1][0]), x1: p.x + Math.max(pts[0][0], pts[1][0]), y0: p.y + y0, y1: p.y + y1, z0: p.z + Math.min(pts[0][1], pts[1][1]), z1: p.z + Math.max(pts[0][1], pts[1][1]), p });
  };
  const H = BS / 2;
  if (T.endsWith('foundation')) aabbLocal(-H, H, -p.depth, 0, -H, H);
  else if (T === 'wood_floor') aabbLocal(-H, H, -0.2, 0, -H, H);
  else if (T === 'wood_wall' || T === 'stone_wall') aabbLocal(-H, H, 0, 3, -0.15, 0.15);
  else if (T === 'wood_doorway') {
    const sw = (BS - 1.3) / 2;
    aabbLocal(-H, -H + sw, 0, 3, -0.15, 0.15); aabbLocal(H - sw, H, 0, 3, -0.15, 0.15); aabbLocal(-0.65, 0.65, 2.3, 3, -0.15, 0.15);
    if (!p.open) aabbLocal(-0.65, 0.65, 0, 2.3, -0.08, 0.08);
  } else if (T === 'wood_window') {
    aabbLocal(-H, H, 0, 1.1, -0.15, 0.15); aabbLocal(-H, H, 2.1, 3, -0.15, 0.15);
    aabbLocal(-H, -0.55, 1.1, 2.1, -0.15, 0.15); aabbLocal(0.55, H, 1.1, 2.1, -0.15, 0.15);
  } else if (T === 'fence') aabbLocal(-H, H, 0, 1.2, -0.1, 0.1);
  else if (T === 'wood_roof' || T === 'wood_stairs') {
    const rise = T === 'wood_roof' ? 1.5 : 3;
    ramps.push({ x0: p.x - H, x1: p.x + H, z0: p.z - H, z1: p.z + H, y0: p.y, rise, rot: p.rot || 0, p, roof: T === 'wood_roof' });
  } else if (T === 'workbench') aabbLocal(-0.8, 0.8, 0, 0.95, -0.4, 0.4);
  else if (T === 'furnace') aabbLocal(-0.7, 0.7, 0, 1.4, -0.7, 0.7);
  else if (T === 'chest') aabbLocal(-0.5, 0.5, 0, 0.72, -0.3, 0.3);
  else if (T === 'bed') aabbLocal(-0.55, 0.55, 0, 0.5, -1.05, 1.05);
  else if (T === 'table') aabbLocal(-0.7, 0.7, 0, 0.83, -0.45, 0.45);
  else if (T === 'well') aabbLocal(-1.2, 1.2, 0, 0.9, -1.2, 1.2);
  else if (T === 'stall') aabbLocal(-1.3, 1.3, 0, 0.9, -0.5, 0.5);
  return { cols: out, ramps };
}
// Высота поверхности рампы в точке. rot: 0 — подъём к +Z, 1 — к +X, 2 — к -Z, 3 — к -X
function rampHeight(r, x, z) {
  let t;
  const fx = (x - r.x0) / (r.x1 - r.x0), fz = (z - r.z0) / (r.z1 - r.z0);
  switch (r.rot) { case 0: t = fz; break; case 1: t = fx; break; case 2: t = 1 - fz; break; default: t = 1 - fx; }
  return r.y0 + clamp(t, 0, 1) * r.rise + (r.roof ? 0.2 : 0);
}

function gridKey(x, z) { return Math.floor(x / BUILD.GC) + ',' + Math.floor(z / BUILD.GC); }
function registerPiece(p) {
  const k = gridKey(p.x, p.z);
  if (!BUILD.grid.has(k)) BUILD.grid.set(k, []);
  BUILD.grid.get(k).push(p);
}
function piecesNear(x, z, r = 4) {
  const out = [], GC = BUILD.GC;
  for (let cz = Math.floor((z - r) / GC); cz <= Math.floor((z + r) / GC); cz++) for (let cx = Math.floor((x - r) / GC); cx <= Math.floor((x + r) / GC); cx++) {
    const l = BUILD.grid.get(cx + ',' + cz); if (l) out.push(...l);
  }
  return out;
}

// Добавить деталь в мир. d: {type, x, y, z, rot, axis, i, k, depth, village, items, open}
function addPiece(d, scene) {
  const p = Object.assign({ id: BUILD.seq++, rot: 0 }, d);
  const def = STRUCTS[p.type];
  if (p.type.endsWith('foundation') && !p.depth) p.depth = 1;
  p.mesh = makePieceMesh(p);
  p.mesh.position.set(p.x, p.y, p.z);
  p.mesh.rotation.y = (p.rot || 0) * Math.PI / 2;
  if (p.axis === 'z') p.mesh.rotation.y = Math.PI / 2;
  p.mesh.userData.piece = p;
  scene.add(p.mesh);
  if (p.axis === 'z') p.rot = 1; // для коллайдеров ребра вдоль Z
  const c = pieceColliders(p);
  p.cols = c.cols; p.ramps = c.ramps;
  if (p.type === 'chest' && !p.items) p.items = {};
  if (def && def.light || p.type === 'campfire') p.light = { color: p.type === 'torch_post' ? 0xffb050 : 0xff9030, intensity: p.type === 'furnace' ? 1.2 : 2, y: p.type === 'torch_post' ? 1.8 : 0.8 };
  BUILD.pieces.push(p);
  registerPiece(p);
  return p;
}
function removePiece(p, scene) {
  scene.remove(p.mesh);
  BUILD.pieces.splice(BUILD.pieces.indexOf(p), 1);
  const l = BUILD.grid.get(gridKey(p.x, p.z));
  if (l) l.splice(l.indexOf(p), 1);
}
function toggleDoor(p) {
  p.open = !p.open;
  p.cols = pieceColliders(p).cols;
}

// Высота опоры под точкой (рельеф + постройки), не выше feetY+STEP_UP
function groundAt(x, z, feetY) {
  let h = terrainH(x, z);
  const lim = feetY + STEP_UP;
  for (const p of piecesNear(x, z, 3)) {
    for (const c of p.cols) if (x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1 && c.y1 <= lim && c.y1 > h) h = c.y1;
    for (const r of p.ramps) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) { const rh = rampHeight(r, x, z); if (rh <= lim + 0.3 && rh > h) h = rh; }
  }
  return h;
}
// Выталкивание цилиндра игрока из коллайдеров построек
function collideBuildings(e, rad, height) {
  let hitCeil = false;
  for (const p of piecesNear(e.x, e.z, 3)) for (const c of p.cols) {
    if (c.y1 <= e.y + STEP_UP || c.y0 >= e.y + height) {
      if (c.y0 >= e.y + height - 0.1 && c.y0 < e.y + height + 0.2 && e.x > c.x0 && e.x < c.x1 && e.z > c.z0 && e.z < c.z1) hitCeil = true;
      continue;
    }
    const cx = clamp(e.x, c.x0, c.x1), cz = clamp(e.z, c.z0, c.z1);
    const dx = e.x - cx, dz = e.z - cz, d = Math.hypot(dx, dz);
    if (d < rad) {
      if (d > 0.0001) { e.x = cx + dx / d * rad; e.z = cz + dz / d * rad; }
      else {
        const opts = [[c.x0 - rad - e.x, 0], [c.x1 + rad - e.x, 0], [0, c.z0 - rad - e.z], [0, c.z1 + rad - e.z]].sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
        e.x += opts[0][0]; e.z += opts[0][1];
      }
    }
  }
  return hitCeil;
}

// Луч против построек (AABB). Возвращает {t, piece, normal}
function rayPieces(o, d, maxT) {
  let best = null;
  const mid = { x: o.x + d.x * maxT / 2, z: o.z + d.z * maxT / 2 };
  for (const p of piecesNear(mid.x, mid.z, maxT / 2 + 3)) {
    const boxes = p.cols.length ? p.cols : [];
    const all = boxes.concat(p.ramps.map(r => ({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: r.y0, y1: r.y0 + r.rise * 0.5 + 0.2 })));
    if (!all.length) all.push({ x0: p.x - 0.4, x1: p.x + 0.4, z0: p.z - 0.4, z1: p.z + 0.4, y0: p.y, y1: p.y + 0.8 });
    for (const c of all) {
      let t0 = 0, t1 = maxT, nAxis = null;
      let ok = true;
      for (const [ax, lo, hi] of [['x', c.x0, c.x1], ['y', c.y0, c.y1], ['z', c.z0, c.z1]]) {
        const od = o[ax], dd = d[ax];
        if (Math.abs(dd) < 1e-8) { if (od < lo || od > hi) { ok = false; break; } continue; }
        let ta = (lo - od) / dd, tb = (hi - od) / dd, sgn = -1;
        if (ta > tb) { const t = ta; ta = tb; tb = t; sgn = 1; }
        if (ta > t0) { t0 = ta; nAxis = [ax, sgn]; }
        if (tb < t1) t1 = tb;
        if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 > 0 && (!best || t0 < best.t)) {
        const n = { x: 0, y: 0, z: 0 }; if (nAxis) n[nAxis[0]] = nAxis[1];
        best = { t: t0, piece: p, normal: n };
      }
    }
  }
  return best;
}
// Луч против рельефа
function rayTerrain(o, d, maxT) {
  let prev = 0;
  for (let t = 0.2; t <= maxT; t += 0.25) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    if (y < terrainH(x, z)) {
      let a = prev, b = t;
      for (let k = 0; k < 8; k++) { const m = (a + b) / 2; if (o.y + d.y * m < terrainH(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
      return { t: b };
    }
    prev = t;
  }
  return null;
}
function rayWorld(o, d, maxT) {
  const a = rayTerrain(o, d, maxT), b = rayPieces(o, d, maxT);
  if (b && (!a || b.t < a.t)) return { t: b.t, piece: b.piece, normal: b.normal, point: { x: o.x + d.x * b.t, y: o.y + d.y * b.t, z: o.z + d.z * b.t } };
  if (a) return { t: a.t, normal: { x: 0, y: 1, z: 0 }, point: { x: o.x + d.x * a.t, y: o.y + d.y * a.t, z: o.z + d.z * a.t } };
  return null;
}

// ---------- Привязка к сетке ----------
const isCellFloor = t => t.endsWith('foundation') || t === 'wood_floor';
const isWall = t => ['wood_wall', 'stone_wall', 'wood_doorway', 'wood_window', 'fence'].includes(t);
function cellPieces(i, k) { return piecesNear((i + 0.5) * BS, (k + 0.5) * BS, 1).filter(p => p.i === i && p.k === k && STRUCTS[p.type] && STRUCTS[p.type].kind === 'cell'); }
function edgePieces(axis, i, k) { return piecesNear(axis === 'x' ? (i + 0.5) * BS : i * BS, axis === 'x' ? k * BS : (k + 0.5) * BS, 1).filter(p => p.axis === axis && p.i === i && p.k === k); }
function cellEdges(i, k) { return [['x', i, k], ['x', i, k + 1], ['z', i, k], ['z', i + 1, k]]; }
function pickLevel(cands, py) {
  if (!cands.length) return null;
  let best = null, bd = 1e9;
  for (const c of cands) { const d = Math.abs(c - (py - 0.3)) + (c > py + 1 ? 2 : 0); if (d < bd) { bd = d; best = c; } }
  return best;
}

// Вычислить позицию для установки. Возвращает {ok, d:{...}, reason}
function computePlacement(type, hit, rot, camYaw) {
  const def = STRUCTS[type];
  if (!hit) return { ok: false, reason: 'Слишком далеко' };
  const P = { x: hit.point.x + hit.normal.x * 0.05, y: hit.point.y, z: hit.point.z + hit.normal.z * 0.05 };
  if (def.kind === 'free') {
    if (hit.normal.y < 0.5) return { ok: false, reason: 'Нужна ровная поверхность', d: { type, x: P.x, y: P.y, z: P.z, rot } };
    const y = groundAt(P.x, P.z, P.y + 0.1);
    const d = { type, x: Math.round(P.x * 4) / 4, y, z: Math.round(P.z * 4) / 4, rot };
    if (y < 0 && type !== 'torch_post') return { ok: false, reason: 'Нельзя ставить в воду', d };
    for (const p of piecesNear(d.x, d.z, 2)) if (STRUCTS[p.type] && STRUCTS[p.type].kind === 'free' && Math.hypot(p.x - d.x, p.z - d.z) < (def.r + (STRUCTS[p.type].r || 0.5)) * 0.8 && Math.abs(p.y - d.y) < 1) return { ok: false, reason: 'Место занято', d };
    return { ok: true, d };
  }
  const i = Math.floor(P.x / BS), k = Math.floor(P.z / BS);
  const cx = (i + 0.5) * BS, cz = (k + 0.5) * BS;
  if (def.kind === 'cell') {
    let y = null;
    const d = { type, i, k, x: cx, z: cz, rot: def.rot ? rot : 0 };
    if (type.endsWith('foundation')) {
      let mx = -1e9, mn = 1e9;
      for (const [dx, dz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4], [0, 0]]) { const h = terrainH(cx + dx, cz + dz); mx = Math.max(mx, h); mn = Math.min(mn, h); }
      y = Math.round((mx + 0.25) * 4) / 4;
      for (const [ni, nk] of [[i - 1, k], [i + 1, k], [i, k - 1], [i, k + 1]]) for (const p of cellPieces(ni, nk)) if (p.type.endsWith('foundation') && Math.abs(p.y - y) < 1.6 && p.y >= mx - 0.1) y = p.y;
      if (mx - mn > 5) return { ok: false, reason: 'Слишком крутой склон', d: Object.assign(d, { y, depth: 1 }) };
      if (mn < -0.5 && mx < 0.5) return { ok: false, reason: 'Нельзя строить в воде', d: Object.assign(d, { y, depth: 1 }) };
      d.depth = y - mn + 0.6;
    } else {
      const cands = [];
      for (const [ax, ei, ek] of cellEdges(i, k)) for (const w of edgePieces(ax, ei, ek)) if (w.type !== 'fence') cands.push(w.y + 3);
      if (type === 'wood_floor') for (const [ni, nk] of [[i - 1, k], [i + 1, k], [i, k - 1], [i, k + 1]]) for (const p of cellPieces(ni, nk)) if (isCellFloor(p.type)) cands.push(p.y);
      if (type === 'wood_roof') for (const [ni, nk] of [[i - 1, k], [i + 1, k], [i, k - 1], [i, k + 1]]) for (const p of cellPieces(ni, nk)) if (p.type === 'wood_roof') cands.push(p.y);
      if (type === 'wood_stairs') { for (const p of cellPieces(i, k)) if (isCellFloor(p.type)) cands.push(p.y); if (!cands.length) cands.push(Math.round(terrainH(cx, cz) * 4) / 4); }
      y = pickLevel(cands, P.y);
      if (y === null) return { ok: false, reason: type === 'wood_roof' ? 'Крыша ставится на стены' : 'Нужна опора: стены или соседний пол', d: Object.assign(d, { y: P.y }) };
    }
    d.y = y;
    // занятость
    for (const p of cellPieces(i, k)) {
      if (Math.abs(p.y - y) > 0.3) continue;
      const a = isCellFloor(type), b = isCellFloor(p.type);
      if ((a && b) || p.type === type) return { ok: false, reason: 'Место занято', d };
    }
    return { ok: true, d };
  }
  // ребро
  const dx = P.x - cx, dz = P.z - cz;
  let axis, ei, ek, ex, ez;
  if (Math.abs(dz) >= Math.abs(dx)) { axis = 'x'; ei = i; ek = dz > 0 ? k + 1 : k; ex = cx; ez = ek * BS; }
  else { axis = 'z'; ei = dx > 0 ? i + 1 : i; ek = k; ex = ei * BS; ez = cz; }
  const d = { type, axis, i: ei, k: ek, x: ex, z: ez, rot: 0 };
  const adj = axis === 'x' ? [[ei, ek - 1], [ei, ek]] : [[ei - 1, ek], [ei, ek]];
  const cands = [];
  for (const [ci, ck] of adj) for (const p of cellPieces(ci, ck)) if (isCellFloor(p.type)) cands.push(p.y);
  for (const w of edgePieces(axis, ei, ek)) if (w.type !== 'fence') cands.push(w.y + 3);
  if (type === 'fence' && !cands.length) cands.push(Math.round(Math.min(terrainH(ex - (axis === 'x' ? 1.4 : 0), ez - (axis === 'z' ? 1.4 : 0)), terrainH(ex + (axis === 'x' ? 1.4 : 0), ez + (axis === 'z' ? 1.4 : 0))) * 4) / 4);
  const y = pickLevel(cands, P.y);
  if (y === null) { d.y = P.y; return { ok: false, reason: 'Стены ставятся на фундамент или пол', d }; }
  d.y = y;
  for (const w of edgePieces(axis, ei, ek)) if (Math.abs(w.y - y) < 0.3) return { ok: false, reason: 'Место занято', d };
  return { ok: true, d };
}

// ---------- Готовые постройки: деревня, руины ----------
function buildHouse(scene, ci, ck, w, dpt, y, doorSide, opts = {}) {
  const wallType = opts.stone ? 'stone_wall' : 'wood_wall';
  const out = [];
  const add = d => out.push(addPiece(Object.assign({ village: true }, d), scene));
  for (let a = 0; a < w; a++) for (let b = 0; b < dpt; b++) {
    const i = ci + a, k = ck + b, cx = (i + 0.5) * BS, cz = (k + 0.5) * BS;
    let mn = 1e9; for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) mn = Math.min(mn, terrainH(cx + dx, cz + dz));
    add({ type: opts.stone ? 'stone_foundation' : 'wood_foundation', i, k, x: cx, z: cz, y, depth: y - mn + 0.6 });
  }
  if (opts.noWalls) return out;
  const edges = [];
  for (let a = 0; a < w; a++) { edges.push(['x', ci + a, ck, 'n', a]); edges.push(['x', ci + a, ck + dpt, 's', a]); }
  for (let b = 0; b < dpt; b++) { edges.push(['z', ci, ck + b, 'w', b]); edges.push(['z', ci + w, ck + b, 'e', b]); }
  const doorIdx = Math.floor((doorSide === 'n' || doorSide === 's' ? w : dpt) / 2);
  for (const [axis, i, k, side, idx] of edges) {
    if (opts.ruin && hash2(i, k, 9) < 0.35) continue;
    let type = wallType;
    if (side === doorSide && idx === doorIdx) type = opts.ruin ? null : 'wood_doorway';
    else if (!opts.stone && (idx % 2 === 1)) type = 'wood_window';
    if (!type) continue;
    add({ type, axis, i, k, x: axis === 'x' ? (i + 0.5) * BS : i * BS, z: axis === 'x' ? k * BS : (k + 0.5) * BS, y });
    if (opts.ruin && hash2(i, k, 10) < 0.4) add({ type: wallType, axis, i, k, x: axis === 'x' ? (i + 0.5) * BS : i * BS, z: axis === 'x' ? k * BS : (k + 0.5) * BS, y: y + 3 });
  }
  if (!opts.ruin) {
    // двускатная крыша вдоль глубины
    for (let a = 0; a < w; a++) for (let b = 0; b < dpt; b++) {
      const half = dpt / 2, rot = b < half ? 0 : 2;
      const step = b < half ? b : dpt - 1 - b;
      add({ type: 'wood_roof', i: ci + a, k: ck + b, x: (ci + a + 0.5) * BS, z: (ck + b + 0.5) * BS, y: y + 3 + step * 1.5, rot });
    }
  }
  return out;
}

function buildRuins(scene) {
  WORLD.ruins.forEach((r, n) => {
    clearObjectsAround(r.x, r.z, 9);
    const ci = Math.floor(r.x / BS) - 1, ck = Math.floor(r.z / BS) - 1;
    buildHouse(scene, ci, ck, 3, 3, Math.round((r.y + 0.3) * 4) / 4, 's', { stone: true, ruin: true });
    const loot = [{ coin: 25, iron: 3, cooked_meat: 2, arrow: 10 }, { coin: 40, iron_sword: 1, bandage: 3 }, { coin: 30, iron_pickaxe: 1, coal: 6 }, { coin: 60, bow: 1, arrow: 15, flask_water: 1 }, { coin: 45, glider: 1, bread: 2 }, { coin: 80, iron: 5, stew: 1 }][n % 6];
    addPiece({ type: 'chest', x: (ci + 1.5) * BS, y: Math.round((r.y + 0.3) * 4) / 4, z: (ck + 1.5) * BS, rot: 0, village: true, items: Object.assign({}, loot) }, scene);
  });
}
