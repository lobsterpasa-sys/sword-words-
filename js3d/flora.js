// ====== Растительность и фактуры: процедурные текстуры, деревья из «листовых карточек», камни ======
'use strict';

const FLORA = { tex: {}, mats: {} };

// ---------- Процедурные текстуры (рисуются один раз при запуске) ----------
function _canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// Превратить холст в текстуру; прозрачные пиксели получают средний цвет (без тёмной каймы на мипмапах)
function _texFromCanvas(c, opts = {}) {
  const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  if (opts.alpha) {
    let r = 0, gg = 0, b = 0, n = 0;
    for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 200) { r += a[i]; gg += a[i + 1]; b += a[i + 2]; n++; }
    if (n) { r /= n; gg /= n; b /= n; }
    for (let i = 0; i < a.length; i += 4) if (a[i + 3] < 8) { a[i] = r; a[i + 1] = gg; a[i + 2] = b; }
  }
  const t = new THREE.DataTexture(new Uint8Array(a.buffer.slice(0)), c.width, c.height, THREE.RGBAFormat);
  t.flipY = false;
  t.wrapS = t.wrapT = opts.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const _rnd = mulberry32(777);
const _R = (a, b) => a + _rnd() * (b - a);

// Атлас листвы 512×512: [0] лиственная крона, [1] хвоя, [2] пальмовая ветвь, [3] мелкая листва (берёза)
function makeLeafAtlas() {
  const S = 512, H = 256, c = _canvas(S, S), g = c.getContext('2d');
  const leaf = (x, y, len, wid, ang, l) => {
    g.save(); g.translate(x, y); g.rotate(ang);
    const v = Math.round(l * 255);
    g.fillStyle = `rgb(${Math.round(v * 0.92)},${v},${Math.round(v * 0.82)})`;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -wid, len, 0); g.quadraticCurveTo(len * 0.5, wid, 0, 0); g.fill();
    g.strokeStyle = `rgba(0,0,0,0.18)`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.9, 0); g.stroke();
    g.restore();
  };
  // [0] крона: веточки + много листьев, гуще к центру
  const cluster = (ox, oy, n, lmin, lmax, rad) => {
    g.strokeStyle = 'rgb(70,52,36)'; g.lineCap = 'round';
    for (let k = 0; k < 7; k++) {
      const a = _R(0, 6.28), r = _R(rad * 0.4, rad * 0.85);
      g.lineWidth = _R(1.5, 3); g.beginPath(); g.moveTo(ox + H / 2, oy + H / 2 + rad * 0.3); g.quadraticCurveTo(ox + H / 2 + Math.cos(a) * r * 0.4, oy + H / 2 + Math.sin(a) * r * 0.4, ox + H / 2 + Math.cos(a) * r, oy + H / 2 + Math.sin(a) * r); g.stroke();
    }
    for (let k = 0; k < n; k++) {
      const a = _R(0, 6.28), r = Math.pow(_rnd(), 0.6) * rad;
      const x = ox + H / 2 + Math.cos(a) * r, y = oy + H / 2 + Math.sin(a) * r;
      const len = _R(lmin, lmax), sh = 0.55 + 0.45 * (1 - r / rad) * 0.4 + _R(0, 0.45);
      leaf(x, y, len, len * _R(0.28, 0.4), _R(0, 6.28), Math.min(1, sh));
    }
  };
  cluster(0, 0, 420, 14, 26, 112);
  cluster(0, H, 0, 0, 0, 1); // место под пальму перерисуем ниже
  // [1] хвоя: горизонтальная ветка слева направо с иглами
  {
    const ox = H, oy = 0;
    for (let b = 0; b < 3; b++) {
      const y0 = oy + 70 + b * 60 + _R(-8, 8);
      g.strokeStyle = 'rgb(60,44,30)'; g.lineWidth = 3; g.beginPath(); g.moveTo(ox + 4, y0); g.quadraticCurveTo(ox + 128, y0 + 10, ox + 250, y0 + 24); g.stroke();
      for (let k = 0; k < 520; k++) {
        const t = _rnd(), x = ox + 4 + t * 246, y = y0 + t * t * 24 + _R(-3, 3);
        const len = (1 - t * 0.55) * _R(18, 34), side = _rnd() < 0.5 ? -1 : 1;
        const v = Math.round(_R(0.5, 1) * 255);
        g.strokeStyle = `rgb(${Math.round(v * 0.85)},${v},${Math.round(v * 0.88)})`; g.lineWidth = _R(1.6, 3);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + len * 0.55, y + side * len * 0.8); g.stroke();
      }
    }
  }
  // [2] пальмовая ветвь: стержень слева направо, длинные листочки
  {
    const ox = 0, oy = H;
    g.clearRect(ox, oy, H, H);
    const y0 = oy + H / 2;
    for (let k = 0; k < 70; k++) {
      const t = k / 70, x = ox + 6 + t * 244, len = Math.sin(Math.min(1, t * 1.3) * Math.PI) * 105 + 10;
      for (const side of [-1, 1]) {
        const v = Math.round(_R(0.62, 1) * 255);
        g.strokeStyle = `rgb(${Math.round(v * 0.88)},${v},${Math.round(v * 0.75)})`; g.lineWidth = _R(2.5, 4); g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + len * 0.35, y0 + side * len * 0.45, x + len * 0.5, y0 + side * len * 0.95); g.stroke();
      }
    }
    g.strokeStyle = 'rgb(150,140,90)'; g.lineWidth = 4; g.beginPath(); g.moveTo(ox + 2, y0); g.lineTo(ox + 254, y0); g.stroke();
  }
  // [3] мелкая листва: свисающие веточки
  {
    const ox = H, oy = H;
    for (let s = 0; s < 14; s++) {
      const x0 = ox + _R(20, 236), y0 = oy + _R(8, 60), len = _R(120, 190), sw = _R(-25, 25);
      g.strokeStyle = 'rgb(60,50,40)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + sw, y0 + len * 0.5, x0 + sw * 0.6, y0 + len); g.stroke();
      for (let k = 0; k < 26; k++) {
        const t = _rnd(), x = x0 + sw * (t < 0.5 ? t * 2 * 0.5 : 0.5 + (t - 0.5) * 0.2) + _R(-10, 10), y = y0 + t * len;
        if (y > oy + H - 8) continue;
        leaf(x, y, _R(10, 16), _R(4, 6), Math.PI / 2 + _R(-0.9, 0.9), _R(0.6, 1));
      }
    }
  }
  return _texFromCanvas(c, { alpha: true });
}

// Атлас коры 256×256: левая половина — грубая кора, правая — берёста
function makeBarkAtlas() {
  const W = 256, c = _canvas(W, W), g = c.getContext('2d');
  g.fillStyle = 'rgb(178,178,178)'; g.fillRect(0, 0, 128, W);
  for (let k = 0; k < 260; k++) {
    const x = _R(0, 128), w = _R(1.5, 6), v = Math.round(_R(105, 225));
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.beginPath(); g.moveTo(x, 0);
    let xx = x;
    for (let y = 0; y <= W; y += 16) { xx += _R(-2.5, 2.5); g.lineTo(xx, y); }
    for (let y = W; y >= 0; y -= 16) g.lineTo(xx + w, y);
    g.fill();
  }
  for (let k = 0; k < 90; k++) { const x = _R(0, 128), y = _R(0, W); g.fillStyle = 'rgba(60,60,60,0.5)'; g.fillRect(x, y, _R(1, 3), _R(10, 40)); }
  // берёста
  g.fillStyle = 'rgb(236,234,228)'; g.fillRect(128, 0, 128, W);
  // чечевички берёзы: вытянутые тёмные штрихи с мягкими краями
  g.save(); g.beginPath(); g.rect(128, 0, 128, W); g.clip();
  for (let k = 0; k < 90; k++) {
    const y = _R(0, W), x = 128 + _R(-10, 128), w = _R(6, 34), h = _R(1.2, 3.5);
    g.fillStyle = `rgba(30,28,26,${_R(0.45, 0.9)})`;
    g.beginPath(); g.ellipse(x + w / 2, y, w / 2, h / 2, _R(-0.08, 0.08), 0, Math.PI * 2); g.fill();
  }
  for (let k = 0; k < 14; k++) { // крупные тёмные «глазки» у сучков
    const y = _R(0, W), x = 128 + _R(0, 128);
    g.fillStyle = 'rgba(40,36,32,0.75)';
    g.beginPath(); g.ellipse(x, y, _R(8, 18), _R(3, 6), 0, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  for (let k = 0; k < 30; k++) { g.fillStyle = 'rgba(180,170,150,0.35)'; g.fillRect(128 + _R(0, 128), _R(0, W), _R(10, 50), _R(4, 12)); }
  return _texFromCanvas(c, { repeat: true });
}

// Бесшовная «детальная» текстура почвы/травы (серые оттенки вокруг 0.5..1)
function makeGroundDetail() {
  const W = 256, c = _canvas(W, W), g = c.getContext('2d');
  g.fillStyle = 'rgb(205,205,205)'; g.fillRect(0, 0, W, W);
  const wrap = (fn) => { for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) fn(dx, dy); };
  for (let k = 0; k < 1400; k++) {
    const x = _R(0, W), y = _R(0, W), l = _R(5, 14), a = _R(-0.5, 0.5) - Math.PI / 2, v = Math.round(_R(140, 255));
    g.strokeStyle = `rgba(${v},${v},${v},0.7)`; g.lineWidth = _R(1, 2);
    wrap((dx, dy) => { g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke(); });
  }
  for (let k = 0; k < 160; k++) {
    const x = _R(0, W), y = _R(0, W), r = _R(2, 9), v = Math.round(_R(120, 180));
    g.fillStyle = `rgba(${v},${v},${v},0.35)`;
    wrap((dx, dy) => { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 6.28); g.fill(); });
  }
  return _texFromCanvas(c, { repeat: true });
}
// Бесшовная фактура камня: пятна, трещины, слои
function makeRockDetail() {
  const W = 256, c = _canvas(W, W), g = c.getContext('2d');
  g.fillStyle = 'rgb(190,190,190)'; g.fillRect(0, 0, W, W);
  const wrap = (fn) => { for (const dx of [-W, 0, W]) for (const dy of [-W, 0, W]) fn(dx, dy); };
  for (let k = 0; k < 220; k++) {
    const x = _R(0, W), y = _R(0, W), r = _R(6, 30), v = Math.round(_R(140, 235));
    g.fillStyle = `rgba(${v},${v},${v},0.28)`;
    wrap((dx, dy) => { g.beginPath(); g.ellipse(x + dx, y + dy, r, r * _R(0.4, 0.9), _R(0, 3), 0, 6.28); g.fill(); });
  }
  for (let k = 0; k < 40; k++) {
    let x = _R(0, W), y = _R(0, W); const pts = [[x, y]];
    for (let s = 0; s < 8; s++) { x += _R(-14, 14); y += _R(-6, 14); pts.push([x, y]); }
    g.strokeStyle = `rgba(50,50,50,${_R(0.35, 0.7)})`; g.lineWidth = _R(0.8, 2);
    wrap((dx, dy) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] + dx, p[1] + dy) : g.moveTo(p[0] + dx, p[1] + dy)); g.stroke(); });
  }
  for (let k = 0; k < 900; k++) { const v = Math.round(_R(90, 255)); g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(_R(0, W), _R(0, W), 1.5, 1.5); }
  return _texFromCanvas(c, { repeat: true });
}

function initFloraTextures() {
  if (FLORA.tex.leaf) return;
  FLORA.tex.leaf = makeLeafAtlas();
  FLORA.tex.bark = makeBarkAtlas();
  FLORA.tex.ground = makeGroundDetail();
  FLORA.tex.rock = makeRockDetail();
}

// ---------- Материалы ----------
// Листва: альфа-тест, двусторонняя, без переворота нормалей у обратной стороны, лёгкое просвечивание
function leafMaterial(wind, extra) {
  const m = new THREE.MeshLambertMaterial({ map: FLORA.tex.leaf, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide });
  const amp = wind || 0;
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = GFX.time; sh.uniforms.uPlayer = GFX.player;
    if (extra === 'far') sh.uniforms.uNearR = GFX.nearR || { value: 200 };
    sh.vertexShader = 'uniform float uTime;\nuniform vec3 uPlayer;\n' + (extra === 'far' ? 'uniform float uNearR;\n' : '') + 'varying float vDist;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 ip = vec3(0.0);
        #endif
        float wk = max(position.y - 1.5, 0.0) * ${amp.toFixed(4)};
        float gust = 0.65 + 0.35 * sin(uTime * 0.7 + ip.x * 0.02 + ip.z * 0.013);
        float ph = uTime * 2.1 + ip.x * 0.17 + ip.z * 0.11;
        transformed.x += (sin(ph) * 0.8 + sin(ph * 2.7 + position.y) * 0.25) * wk * gust;
        transformed.z += (cos(uTime * 1.6 + ip.x * 0.09 - ip.z * 0.15) * 0.6 + cos(ph * 3.1 + position.x * 2.0) * 0.2) * wk * gust;
        transformed.y += sin(ph * 3.7 + position.x * 3.0 + position.z * 3.0) * wk * 0.15;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vDist = -mvPosition.z;
        ${extra === 'far' ? 'if (distance(ip.xz, uPlayer.xz) < uNearR) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);' : ''}`);
    sh.fragmentShader = 'varying float vDist;\n' + sh.fragmentShader
      .replace('#include <alphatest_fragment>', `diffuseColor.a *= 1.0 + clamp(vDist / 70.0, 0.0, 1.2);
        #include <alphatest_fragment>`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  m.customProgramCacheKey = () => 'leaf' + amp + (extra || '');
  return m;
}
function barkMaterial() {
  return new THREE.MeshLambertMaterial({ map: FLORA.tex.bark, vertexColors: true });
}

// ---------- Построитель геометрии с двумя группами (кора / листва) ----------
class TreeBuilder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.ib = []; this.il = []; }
  v(x, y, z, nx, ny, nz, u, v, col) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(col[0], col[1], col[2]); return this.p.length / 3 - 1; }
  // труба вдоль ломаной: pts [[x,y,z]], rad [r], uOff — какая половина атласа коры
  tube(pts, rad, radial, col, uOff = 0, uW = 0.5, vScale = 0.35) {
    const rings = [];
    let len = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
      const t = new THREE.Vector3(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize();
      const a = Math.abs(t.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const b1 = new THREE.Vector3().crossVectors(t, a).normalize(), b2 = new THREE.Vector3().crossVectors(t, b1).normalize();
      if (i) len += Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]);
      const ring = [];
      for (let k = 0; k <= radial; k++) {
        const ang = k / radial * Math.PI * 2, cs = Math.cos(ang), sn = Math.sin(ang);
        const nx = b1.x * cs + b2.x * sn, ny = b1.y * cs + b2.y * sn, nz = b1.z * cs + b2.z * sn;
        const sh = 0.78 + 0.22 * (i / (pts.length - 1));
        ring.push(this.v(p[0] + nx * rad[i], p[1] + ny * rad[i], p[2] + nz * rad[i], nx, ny, nz, uOff + k / radial * uW, len * vScale, [col[0] * sh, col[1] * sh, col[2] * sh]));
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < radial; k++) {
      const a = rings[i][k], b = rings[i][k + 1], c = rings[i + 1][k], d = rings[i + 1][k + 1];
      this.ib.push(a, c, b, b, c, d);
    }
  }
  // карточка листвы: центр, две оси, область атласа [u0,v0,u1,v1], нормали от центра кроны
  card(cx, cy, cz, ax, ay, az, bx, by, bz, uv, col, center, normUp = 0.35, shadeFn) {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]], ids = [];
    for (const [s, t] of corners) {
      const x = cx + ax * s + bx * t, y = cy + ay * s + by * t, z = cz + az * s + bz * t;
      let nx = x - center[0], ny = y - center[1], nz = z - center[2];
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny = ny / l + normUp; nz /= l;
      const l2 = Math.hypot(nx, ny, nz); nx /= l2; ny /= l2; nz /= l2;
      const k = shadeFn ? shadeFn(x, y, z) : 1;
      ids.push(this.v(x, y, z, nx, ny, nz, s < 0 ? uv[0] : uv[2], t < 0 ? uv[1] : uv[3], [col[0] * k, col[1] * k, col[2] * k]));
    }
    this.il.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const idx = this.ib.concat(this.il);
    g.setIndex(idx);
    g.addGroup(0, this.ib.length, 0);
    g.addGroup(this.ib.length, this.il.length, 1);
    g.computeBoundingSphere();
    return g;
  }
}
// области атласа листвы (с небольшим отступом)
const UV_LEAF = [0.004, 0.004, 0.496, 0.496], UV_NEEDLE = [0.504, 0.004, 0.996, 0.496], UV_PALM = [0.004, 0.504, 0.496, 0.996], UV_SMALL = [0.504, 0.504, 0.996, 0.996];

// случайное направление
function _dir(r) { const u = r() * 2 - 1, t = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); return [Math.cos(t) * s, u, Math.sin(t) * s]; }
function _norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
function _cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

// Изогнутая ветвь из точки p0 по направлению d
function _branchPts(p0, d, len, bend, segs, r) {
  const pts = [];
  let p = p0.slice(), dir = _norm(d);
  for (let i = 0; i <= segs; i++) {
    pts.push(p.slice());
    p = [p[0] + dir[0] * len / segs, p[1] + dir[1] * len / segs, p[2] + dir[2] * len / segs];
    dir = _norm([dir[0] + (r() - 0.5) * 0.25, dir[1] + bend, dir[2] + (r() - 0.5) * 0.25]);
  }
  return pts;
}

// Лиственное дерево. kind: oak | maple | birch; lod: 0 ближний, 1 средний
function makeBroadleaf(kind, seed, lod) {
  const r = mulberry32(seed), B = new TreeBuilder();
  const birch = kind === 'birch';
  const barkCol = birch ? [1, 1, 1] : kind === 'maple' ? [0.58, 0.46, 0.4] : [0.64, 0.52, 0.41];
  const uOff = birch ? 0.5 : 0;
  const H = birch ? 4.4 + r() * 0.8 : kind === 'maple' ? 2.6 + r() * 0.5 : 2.9 + r() * 0.6; // высота ствола до кроны
  const R0 = birch ? 0.17 : 0.32;
  const radial = lod ? 5 : 8;
  // ствол: лёгкий изгиб
  const lean = [(r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5];
  const tpts = [], trad = [];
  const TS = lod ? 3 : 6;
  for (let i = 0; i <= TS; i++) {
    const t = i / TS, y = t * (H + (birch ? 1.6 : 1.2));
    tpts.push([lean[0] * t * t, y, lean[2] * t * t]);
    trad.push(R0 * (1 - t * 0.62) * (i === 0 ? 1.35 : 1));
  }
  B.tube(tpts, trad, radial, barkCol, uOff, 0.5, birch ? 0.22 : 0.35);
  // крона
  const crown = birch ? { y: H + 0.9, rx: 1.5, ry: 2.3, rz: 1.5 } : kind === 'maple' ? { y: H + 1.2, rx: 2.9, ry: 1.9, rz: 2.9 } : { y: H + 1.5, rx: 2.7, ry: 2.2, rz: 2.7 };
  const center = [lean[0], crown.y, lean[2]];
  // ветви
  const nb = lod ? 3 : (birch ? 5 : 6);
  const tips = [];
  for (let k = 0; k < nb; k++) {
    const a = k / nb * Math.PI * 2 + r() * 0.8, hy = H * (0.6 + r() * 0.35);
    const p0 = [lean[0] * 0.5, hy, lean[2] * 0.5];
    const up = birch ? 1.1 : 0.55 + r() * 0.45;
    const len = (birch ? 1.4 : 2.1) + r() * 0.9;
    const pts = _branchPts(p0, [Math.cos(a), up, Math.sin(a)], len, birch ? -0.08 : 0.05, lod ? 2 : 3, r);
    const br = pts.map((_, i) => R0 * 0.38 * (1 - i / pts.length * 0.8));
    B.tube(pts, br, lod ? 4 : 5, barkCol, uOff, 0.5);
    tips.push(pts[pts.length - 1]);
  }
  // листовые карточки
  const uv = birch ? UV_SMALL : UV_LEAF;
  const leafCol = [1, 1, 1];
  const N = lod ? (birch ? 18 : 22) : (birch ? 52 : 70);
  const sz = (birch ? 0.75 : 1.0) * (lod ? 1.45 : 1);
  const shade = (x, y, z) => {
    const dy = (y - (crown.y - crown.ry)) / (crown.ry * 2);
    const out = Math.hypot((x - center[0]) / crown.rx, (y - center[1]) / crown.ry, (z - center[2]) / crown.rz);
    return clamp(0.5 + dy * 0.35 + out * 0.3, 0.45, 1.12);
  };
  for (let k = 0; k < N; k++) {
    let p;
    if (k < tips.length * 3 && !lod) { const t = tips[k % tips.length]; p = [t[0] + (r() - 0.5) * 1.2, t[1] + (r() - 0.3) * 1.0, t[2] + (r() - 0.5) * 1.2]; }
    else {
      const d = _dir(r), rr = 0.45 + Math.pow(r(), 0.5) * 0.6;
      p = [center[0] + d[0] * crown.rx * rr, center[1] + d[1] * crown.ry * rr, center[2] + d[2] * crown.rz * rr];
    }
    // ориентация: случайная, но чаще «лицом наружу»
    const out = _norm([p[0] - center[0], (p[1] - center[1]) * 0.6, p[2] - center[2]]);
    const rn = _dir(r), nrm = _norm([out[0] * 0.6 + rn[0], out[1] * 0.6 + rn[1] + (birch ? 0 : 0.2), out[2] * 0.6 + rn[2]]);
    let ax = _norm(_cross(nrm, [0, 1, 0])); if (!isFinite(ax[0])) ax = [1, 0, 0];
    const bx = _cross(nrm, ax);
    const s = sz * (0.8 + r() * 0.5), sy = birch ? s * 1.25 : s;
    // берёза: карточки висят вертикально
    if (birch) B.card(p[0], p[1], p[2], ax[0] * s, 0, ax[2] * s, 0, -sy, 0, uv, leafCol, center, 0.3, shade);
    else B.card(p[0], p[1], p[2], ax[0] * s, ax[1] * s, ax[2] * s, bx[0] * sy, bx[1] * sy, bx[2] * sy, uv, leafCol, center, 0.35, shade);
  }
  return B.geometry();
}

function makePine(seed, lod) {
  const r = mulberry32(seed), B = new TreeBuilder();
  const H = 7.2 + r() * 1.6;
  const pts = [], rad = [];
  const TS = lod ? 3 : 6;
  for (let i = 0; i <= TS; i++) { const t = i / TS; pts.push([0, t * H, 0]); rad.push(0.3 * (1 - t * 0.85) * (i === 0 ? 1.3 : 1)); }
  B.tube(pts, rad, lod ? 5 : 7, [0.58, 0.44, 0.35], 0, 0.5, 0.3);
  const center = [0, H * 0.55, 0];
  const tiers = lod ? 7 : 13;
  const shade = (x, y, z) => clamp(0.55 + (y / H) * 0.4 + Math.hypot(x, z) * 0.06, 0.5, 1.1);
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = 1.6 + t * (H - 1.8);
    const L = (1 - t) * 2.4 + 0.5, n = lod ? 6 : Math.max(5, Math.round(10 - t * 4));
    const a0 = r() * 6.28;
    for (let k = 0; k < n; k++) {
      const a = a0 + k / n * Math.PI * 2 + (r() - 0.5) * 0.4;
      const dx = Math.cos(a), dz = Math.sin(a), droop = -0.25 - r() * 0.25 + t * 0.15;
      // карточка от ствола наружу (ось u — вдоль ветки), ширина по касательной
      const hl = L * 0.55, hw = L * (lod ? 0.55 : 0.45);
      const cx = dx * hl * 0.95, cz = dz * hl * 0.95, cy = y + droop * hl;
      const tilt = (r() - 0.5) * 0.5;
      B.card(cx, cy, cz, dx * hl, droop * hl, dz * hl, -dz * hw, tilt * hw, dx * hw, UV_NEEDLE, [1, 1, 1], center, 0.5, shade);
      if (!lod) // второй слой под углом — объём
        B.card(cx * 0.8, cy + 0.15, cz * 0.8, dx * hl * 0.85, (droop + 0.2) * hl, dz * hl * 0.85, 0, hw * 0.9, 0, UV_NEEDLE, [0.92, 0.92, 0.92], center, 0.5, shade);
    }
  }
  // макушка
  B.card(0, H - 0.2, 0, 0.45, 0, 0, 0, 0.8, 0, UV_NEEDLE, [1, 1, 1], center, 0.6, shade);
  B.card(0, H - 0.2, 0, 0, 0, 0.45, 0, 0.8, 0, UV_NEEDLE, [1, 1, 1], center, 0.6, shade);
  return B.geometry();
}

function makePalm(seed, lod) {
  const r = mulberry32(seed), B = new TreeBuilder();
  const H = 5.2 + r() * 1.2, bend = 0.7 + r() * 0.5, dir = r() * 6.28;
  const pts = [], rad = [];
  // вблизи ствол кольчатый (следы опавших листьев), издали — гладкий
  const TS = lod ? 4 : 26;
  for (let i = 0; i <= TS; i++) {
    const t = i / TS, ring = lod || i === 0 || i === TS ? 1 : (i % 2 ? 1.13 : 0.96);
    pts.push([Math.cos(dir) * t * t * bend, t * H, Math.sin(dir) * t * t * bend]);
    rad.push(0.2 * (1 - t * 0.3) * (i === 0 ? 1.25 : 1) * ring);
  }
  B.tube(pts, rad, lod ? 5 : 7, [0.8, 0.7, 0.56], 0, 0.5, 0.9);
  const top = pts[pts.length - 1];
  const center = [top[0], top[1] - 0.6, top[2]];
  const nf = lod ? 7 : 11;
  for (let k = 0; k < nf; k++) {
    const a = k / nf * Math.PI * 2 + r() * 0.3, len = 2.6 + r() * 0.8, segs = lod ? 2 : 4;
    const up = 0.55 - (k % 3) * 0.25;
    let p = top.slice(), d = _norm([Math.cos(a), up, Math.sin(a)]);
    const side = [-Math.sin(a), 0, Math.cos(a)];
    for (let s = 0; s < segs; s++) {
      const q = [p[0] + d[0] * len / segs, p[1] + d[1] * len / segs, p[2] + d[2] * len / segs];
      const c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
      const w = 0.6 * (1 - s / segs * 0.4);
      const u0 = UV_PALM[0] + (UV_PALM[2] - UV_PALM[0]) * s / segs, u1 = UV_PALM[0] + (UV_PALM[2] - UV_PALM[0]) * (s + 1) / segs;
      B.card(c[0], c[1], c[2], (q[0] - p[0]) / 2, (q[1] - p[1]) / 2, (q[2] - p[2]) / 2, side[0] * w, 0.12 * w, side[2] * w, [u0, UV_PALM[1], u1, UV_PALM[3]], [1, 1, 1], center, 0.4);
      p = q; d = _norm([d[0], d[1] - 0.45, d[2]]);
    }
  }
  // кокосы — в группе коры
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1, cx = top[0] + Math.cos(a) * 0.22, cz = top[2] + Math.sin(a) * 0.22, cy = top[1] - 0.25;
    B.tube([[cx, cy - 0.15, cz], [cx, cy, cz], [cx, cy + 0.15, cz]], [0.05, 0.16, 0.05], 5, [0.42, 0.3, 0.18], 0, 0.1, 0.1);
  }
  return B.geometry();
}

// Куст: веточки + карточки листвы полусферой
function makeBush(seed) {
  const r = mulberry32(seed), B = new TreeBuilder();
  for (let k = 0; k < 4; k++) { const a = k * 1.6 + r(); B.tube([[0, 0, 0], [Math.cos(a) * 0.3, 0.45, Math.sin(a) * 0.3], [Math.cos(a) * 0.5, 0.75, Math.sin(a) * 0.5]], [0.05, 0.035, 0.02], 4, [0.45, 0.35, 0.26], 0, 0.2); }
  const center = [0, 0.35, 0];
  const shade = (x, y, z) => clamp(0.55 + y * 0.45 + Math.hypot(x, z) * 0.15, 0.5, 1.1);
  for (let k = 0; k < 22; k++) {
    const d = _dir(r); d[1] = Math.abs(d[1]) * 0.8 + 0.1;
    const rr = 0.35 + r() * 0.55, p = [d[0] * rr * 1.1, 0.35 + d[1] * rr * 0.8, d[2] * rr * 1.1];
    const nrm = _norm([d[0] + (r() - 0.5), d[1] + 0.4, d[2] + (r() - 0.5)]);
    let ax = _norm(_cross(nrm, [0, 1, 0])); if (!isFinite(ax[0])) ax = [1, 0, 0];
    const bx = _cross(nrm, ax), s = 0.5 + r() * 0.25;
    B.card(p[0], p[1], p[2], ax[0] * s, ax[1] * s, ax[2] * s, bx[0] * s, bx[1] * s, bx[2] * s, UV_LEAF, [0.34, 0.56, 0.24], center, 0.4, shade);
  }
  return B.geometry();
}

// Дальнее дерево: ствол-призма + 3 скрещённые карточки кроны
function makeFarTree(kind) {
  const B = new TreeBuilder();
  const birch = kind === 'birch', pine = kind === 'pine', palm = kind === 'palm';
  const H = pine ? 2 : birch ? 4.6 : palm ? 5.4 : 3.2;
  B.tube([[0, 0, 0], [0, H, 0]], [0.3, 0.15], 3, birch ? [1, 1, 1] : [0.55, 0.43, 0.33], birch ? 0.5 : 0, 0.5);
  const center = [0, H + 1.5, 0];
  if (pine) {
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI;
      for (let t = 0; t < 3; t++) {
        const y = 2.2 + t * 2.1, w = 2.2 - t * 0.6;
        B.card(0, y, 0, Math.cos(a) * w, 0, Math.sin(a) * w, 0, 1.35, 0, [UV_NEEDLE[0], UV_NEEDLE[1], UV_NEEDLE[2], UV_NEEDLE[3]], [0.95, 0.95, 0.95], [0, y - 2, 0], 0.4);
      }
    }
  } else {
    const uv = palm ? UV_PALM : birch ? UV_SMALL : UV_LEAF;
    const rx = birch ? 1.5 : palm ? 2.4 : 2.9, ry = birch ? 2.3 : palm ? 0.7 : 2.3;
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; B.card(0, center[1], 0, Math.cos(a) * rx, 0, Math.sin(a) * rx, 0, ry, 0, uv, [1, 1, 1], [0, center[1] - 3, 0], 0.4); }
    B.card(0, center[1] + 0.2, 0, rx * 0.9, 0, 0, 0, 0, rx * 0.9, uv, [1, 1, 1], [0, center[1] - 3, 0], 0.4);
  }
  return B.geometry();
}

// Цвет листвы по типу (умножается на текстуру и на оттенок экземпляра)
const LEAF_TINT = { oak: [0.46, 0.66, 0.28], birch: [0.62, 0.78, 0.32], maple: [1.0, 0.52, 0.2], pine: [0.3, 0.5, 0.34], palm: [0.5, 0.74, 0.3] };
function tintLeaves(geo, kind) {
  const c = geo.attributes.color, t = LEAF_TINT[kind];
  const g = geo.groups[1];
  const idx = geo.index.array, done = new Set();
  for (let i = g.start; i < g.start + g.count; i++) {
    const v = idx[i]; if (done.has(v)) continue; done.add(v);
    c.setXYZ(v, c.getX(v) * t[0], c.getY(v) * t[1], c.getZ(v) * t[2]);
  }
  c.needsUpdate = true;
  return geo;
}

// Варианты деревьев: TREE_VARIANTS[тип] = число вариантов
const TREE_VARIANTS = { oak: 3, pine: 2, birch: 2, maple: 3, palm: 2 };
function buildFloraGeos(near, mid, far) {
  initFloraTextures();
  for (const t of Object.keys(TREE_VARIANTS)) {
    for (let v = 0; v < TREE_VARIANTS[t]; v++) {
      const key = v ? t + '_' + v : t, sd = 1000 + v * 97 + t.length * 13;
      const mk = lod => t === 'pine' ? makePine(sd, lod) : t === 'palm' ? makePalm(sd, lod) : makeBroadleaf(t, sd, lod);
      near[key] = tintLeaves(mk(0), t);
      mid[key] = tintLeaves(mk(1), t);
    }
    far[t] = tintLeaves(makeFarTree(t), t);
  }
  near.bush = makeBush(321);
}
function treeKey(o) {
  const n = TREE_VARIANTS[o.t];
  if (!n) return o.t;
  const v = Math.floor(hash2(o.id || 0, 5, 11) * n) % n;
  return v ? o.t + '_' + v : o.t;
}

// ---------- Камни: сглаженная форма с шумом + фактура камня в мировых координатах ----------
function makeRockGeo(seed, scale = [1.25, 0.8, 1], detail = 2) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position, r = mulberry32(seed);
  const o1 = r() * 10, o2 = r() * 10;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = (vnoise(x * 1.6 + o1, z * 1.6 + y * 1.3 + o2, 7) - 0.5) * 0.7 + (vnoise(x * 3.5 + o2, y * 3.5 + z * 2 + o1, 8) - 0.5) * 0.24;
    const k = 0.82 + n;
    x *= k * scale[0]; y *= k * scale[1]; z *= k * scale[2];
    if (y < -0.1) y = -0.1 + (y + 0.1) * 0.3; // плоское основание
    p.setXYZ(i, x, y + 0.25 * scale[1], z);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- Материалы с фактурой в мировых координатах (без UV) ----------
// Вершинный шейдер: мировая позиция и нормаль (с учётом инстансинга)
const _WP_VERT = `
  vec4 _wp = vec4(transformed, 1.0);
  vec3 _wn = objectNormal;
  #ifdef USE_INSTANCING
    _wp = instanceMatrix * _wp; _wn = mat3(instanceMatrix) * _wn;
  #endif
  vWp = (modelMatrix * _wp).xyz; vWn = normalize(mat3(modelMatrix) * _wn);`;
const _TRI_FRAG = `
  vec3 triTex(sampler2D t, vec3 p, vec3 n, float s) {
    vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);
    return texture2D(t, p.zy * s).rgb * w.x + texture2D(t, p.xz * s).rgb * w.y + texture2D(t, p.xy * s).rgb * w.z;
  }
  float hq(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float nq(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hq(i), hq(i + vec2(1.0, 0.0)), f.x), mix(hq(i + vec2(0.0, 1.0)), hq(i + vec2(1.0, 1.0)), f.x), f.y); }
  // ячейки Вороного: x — расстояние до центра камня, y — до шва, z — случайное число камня
  vec3 vor(vec2 p) {
    vec2 ip = floor(p), fp = fract(p); float f1 = 8.0, f2 = 8.0; vec2 id = ip;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j)), c = ip + g;
      vec2 o = vec2(hq(c), hq(c + 17.31)) * 0.76 + 0.12;
      float d = length(g + o - fp);
      if (d < f1) { f2 = f1; f1 = d; id = c; } else if (d < f2) f2 = d;
    }
    return vec3(f1, (f2 - f1) * 0.5, hq(id + 3.7));
  }`;
function _detailPatch(m, key, fragCode, uniforms) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'varying vec3 vWp;\nvarying vec3 vWn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + _WP_VERT);
    sh.fragmentShader = 'varying vec3 vWp;\nvarying vec3 vWn;\n' + Object.keys(uniforms).map(k => `uniform ${uniforms[k].type || 'sampler2D'} ${k};`).join('\n') + '\n' + _TRI_FRAG + '\n' + (uniforms.uPaveN ? _GROUND_FRAG + '\n' : '') +
      sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + fragCode);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
function rockMaterial() {
  initFloraTextures();
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  return _detailPatch(m, 'rockdetail', `
    vec3 rd = triTex(tRock, vWp, vWn, 0.45) * triTex(tRock, vWp * 0.31 + 3.7, vWn, 0.45);
    diffuseColor.rgb *= rd * 1.65 * (0.9 + 0.2 * nq(vWp.xz * 0.5));
    diffuseColor.rgb *= 0.82 + 0.18 * clamp(vWn.y * 0.5 + 0.5, 0.0, 1.0);`, { tRock: { value: FLORA.tex.rock } });
}
// Рельеф: травянистая/земляная фактура на ровном, скальная на крутом, снег гладкий
// карта мощения/дорог: R — площадь (брусчатка), G — грунтовая дорога, B/A — высота земли (16 бит)
const PAVE_U = { tex: { value: null }, xf: { value: new THREE.Vector4(), type: 'vec4' }, n: { value: 1, type: 'float' } };
function makePaveTexture() {
  const W = WORLD, N = W.SEG + 1, d = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N; k++) {
    d[k * 4] = Math.round(clamp(W.pave[k], 0, 1) * 255); d[k * 4 + 1] = Math.round(clamp(W.road[k], 0, 1) * 255);
    const e = Math.round(clamp((W.heights[k] + 50) / 200, 0, 1) * 65535);
    d[k * 4 + 2] = e >> 8; d[k * 4 + 3] = e & 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  // мир -> uv: u = ((x + half) / step + 0.5) / N
  const sc = 1 / (W.step * N), off = (W.SIZE / 2 / W.step + 0.5) / N;
  if (PAVE_U.tex.value) PAVE_U.tex.value.dispose();
  PAVE_U.tex.value = t; PAVE_U.xf.value.set(sc, sc, off, off); PAVE_U.n.value = N;
  return PAVE_U;
}
// высота земли под точкой (по ближайшему узлу сетки)
const _GROUND_FRAG = `
  float groundH(vec2 xz) {
    vec2 uv = xz * uPaveXf.xy + uPaveXf.zw;
    uv = (floor(uv * uPaveN) + 0.5) / uPaveN;
    vec2 e = texture2D(tPave, uv).ba;
    return (e.x * 255.0 * 256.0 + e.y * 255.0) / 65535.0 * 200.0 - 50.0;
  }`;
function terrainDetailMaterial() {
  initFloraTextures();
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const pv = makePaveTexture();
  return _detailPatch(m, 'terraindetail', `
    float dist = length(vViewPosition);
    float steep = (1.0 - smoothstep(0.62, 0.82, vWn.y));
    vec3 g1 = texture2D(tGround, vWp.xz * 0.35).rgb, g2 = texture2D(tGround, vWp.xz * 0.061 + 0.37).rgb;
    vec3 gd = mix(g1 * g2 * 1.55, g2 * 1.25, smoothstep(25.0, 90.0, dist));
    // брусчатка на площадях и грунт с камешками на дорогах
    vec2 pr = texture2D(tPave, vWp.xz * uPaveXf.xy + uPaveXf.zw).rg;
    float pave = smoothstep(0.2, 0.6, pr.r), road = smoothstep(0.12, 0.55, pr.g) * (1.0 - pave);
    if (pave > 0.01 && dist < 150.0) {
      vec3 v = vor(vWp.xz * 2.9);
      float gap = 1.0 - smoothstep(0.02, 0.075, v.y);
      float stn = (0.8 + 0.3 * v.z) * (1.0 - 0.32 * v.x * v.x) * (0.86 + 0.26 * g1.r);
      vec3 tint = mix(vec3(0.96, 0.98, 1.03), vec3(1.05, 1.0, 0.9), fract(v.z * 7.13));
      vec3 pvc = mix(vec3(stn) * tint, vec3(0.42, 0.4, 0.35) * (0.8 + 0.3 * g1.r), gap);
      gd = mix(gd, mix(vec3(0.97), pvc, (1.0 - smoothstep(70.0, 150.0, dist))), pave);
    }
    if (road > 0.01) {
      vec3 v2 = vor(vWp.xz * 5.0);
      float pb = (1.0 - smoothstep(0.12, 0.3, v2.x)) * step(0.72, v2.z);
      vec3 dirt = vec3((0.9 + 0.16 * g2.r) * (0.9 + 0.12 * nq(vWp.xz * 1.1)) * (1.0 + 0.18 * pb - 0.06 * (1.0 - smoothstep(0.0, 0.12, v2.y))));
      gd = mix(gd, dirt, road * 0.9);
    }
    vec3 rd = triTex(tRock, vWp, vWn, 0.18) * triTex(tRock, vWp * 0.27, vWn, 0.18) * 1.75;
    rd = mix(vec3(1.0), rd, 1.7);
    float strata = nq(vec2(vWp.y * 0.55 + nq(vWp.xz * 0.05) * 3.0, (vWp.x + vWp.z) * 0.015));
    rd *= 0.78 + 0.32 * strata;
    float bright = dot(diffuseColor.rgb, vec3(0.33));
    float snow = smoothstep(0.78, 0.86, bright) * (1.0 - smoothstep(0.0, 0.05, abs(diffuseColor.r - diffuseColor.b) - 0.05));
    vec3 det = mix(gd, rd, steep);
    det = mix(det, vec3(1.0) * (0.94 + 0.06 * g2.r), snow);
    diffuseColor.rgb *= mix(det, vec3(1.0), smoothstep(150.0, 420.0, dist) * 0.7);
    float n1 = nq(vWp.xz * 0.045), n2 = nq(vWp.xz * 0.21 + 7.0);
    diffuseColor.rgb *= 0.88 + n1 * 0.16 + n2 * 0.06;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 0.9, 0.82), steep * 0.5);`,
    { tGround: { value: FLORA.tex.ground }, tRock: { value: FLORA.tex.rock }, tPave: pv.tex, uPaveXf: pv.xf });
}

// Здания: по цвету и наклону поверхности подбирается фактура — черепица, кладка, брёвна/доски, штукатурка
function buildingMaterial() {
  initFloraTextures();
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  return _detailPatch(m, 'building', `
    vec3 bc = diffuseColor.rgb;
    float mx = max(bc.r, max(bc.g, bc.b)), mn = min(bc.r, min(bc.g, bc.b));
    float sat = (mx - mn) / max(mx, 0.001), lum = dot(bc, vec3(0.333));
    vec3 n = normalize(vWn);
    float ny = n.y;
    float roof = step(0.25, ny) * step(ny, 0.97) * step(lum, 0.86);
    float vert = step(abs(ny), 0.3);
    // координата вдоль стены
    float h = abs(n.x) > abs(n.z) ? vWp.z : vWp.x;
    vec3 rk = triTex(tRock, vWp, n, 0.5);
    float grain = rk.r * 1.3;
    float k = 1.0;
    if (roof > 0.5) {
      vec2 sd = normalize(n.xz + 1e-4);
      float along = dot(vWp.xz, sd) * 0.6 - vWp.y * 1.0;
      float across = dot(vWp.xz, vec2(-sd.y, sd.x));
      float row = along * 3.2;
      float rf = fract(row);
      float col = fract(across * 2.6 + floor(row) * 0.5);
      k = (0.72 + 0.28 * smoothstep(0.0, 0.55, rf)) * (1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.06, col)) - 0.25 * smoothstep(0.94, 1.0, col));
      k *= 0.9 + 0.2 * hq(vec2(floor(row), floor(across * 2.6 + floor(row) * 0.5)));
      k *= 0.85 + 0.25 * grain;
    } else if (vert > 0.5) {
      float wood = step(0.28, sat) * step(lum, 0.55) * step(bc.b, bc.r);
      float stone = step(sat, 0.2) * step(lum, 0.8);
      if (wood > 0.5) {
        float y = vWp.y * 3.4;
        float lg = fract(y);
        k = 0.78 + 0.3 * sin(lg * 3.14159);
        k *= 0.88 + 0.24 * nq(vec2(h * 2.5, floor(y) * 7.0)) ;
        k *= 0.92 + 0.12 * nq(vec2(h * 18.0, vWp.y * 1.5));
      } else if (stone > 0.5) {
        float y = vWp.y * 2.4, row = floor(y);
        float bx = fract(h * 1.25 + row * 0.5);
        float by = fract(y);
        float mortar = (1.0 - smoothstep(0.0, 0.06, by)) + (1.0 - smoothstep(0.0, 0.05, bx)) * 1.0;
        k = (1.0 - 0.32 * clamp(mortar, 0.0, 1.0)) * (0.82 + 0.3 * hq(vec2(row, floor(h * 1.25 + row * 0.5))));
        k *= 0.8 + 0.35 * grain;
      } else if (sat > 0.25 && lum > 0.5) {
        // песчаник / сырцовый кирпич: крупные блоки, мягкие швы, разводы
        float y = vWp.y * 1.6, row = floor(y);
        float bx = fract(h * 0.7 + row * 0.5), by = fract(y);
        float mortar = (1.0 - smoothstep(0.0, 0.05, by)) + (1.0 - smoothstep(0.0, 0.035, bx));
        k = (1.0 - 0.16 * clamp(mortar, 0.0, 1.0)) * (0.9 + 0.14 * hq(vec2(row, floor(h * 0.7 + row * 0.5))));
        k *= 0.86 + 0.22 * grain;
        k *= 0.92 + 0.1 * nq(vec2(h * 0.25, vWp.y * 0.4));
      } else {
        // штукатурка: мягкие пятна, отслоения и грязь у земли
        k = 0.88 + 0.12 * nq(vWp.xz * 0.8 + vWp.y * 0.7) + 0.1 * (grain - 0.95);
        k *= 1.0 - 0.06 * step(0.82, nq(vec2(h * 1.3, vWp.y * 1.3)));
      }
    } else {
      k = 0.86 + 0.2 * grain;
    }
    // грязь и сырость у основания стен, потёки дождя
    if (vert > 0.5) {
      float above = vWp.y - groundH(vWp.xz);
      float grime = (1.0 - smoothstep(0.0, 1.0 + 0.9 * nq(vec2(h * 0.6, 3.0)), above)) * step(-0.5, above);
      k *= mix(1.0, 0.52 + 0.16 * grain, grime);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.0, 0.93, 0.82), grime * 0.6);
      float streak = smoothstep(0.62, 0.9, nq(vec2(h * 2.3, vWp.y * 0.12))) * smoothstep(0.5, 3.0, above);
      k *= 1.0 - 0.07 * streak;
    }
    diffuseColor.rgb *= k;`, { tRock: { value: FLORA.tex.rock }, tPave: PAVE_U.tex, uPaveXf: PAVE_U.xf, uPaveN: PAVE_U.n });
}

// Окна: днём — тёмное стекло с отражением неба (зависит от угла), ночью — тёплый свет изнутри
function windowMaterial() {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x6688aa });
  const U = { uCam: { value: new THREE.Vector3() }, uNight: { value: 0 }, uSkyTop: { value: new THREE.Color(0.3, 0.5, 0.85) }, uSkyHor: { value: new THREE.Color(0.75, 0.85, 0.95) } };
  m.userData.U = U;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vWp;\nvarying vec3 vWn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = 'varying vec3 vWp;\nvarying vec3 vWn;\nuniform vec3 uCam;\nuniform float uNight;\nuniform vec3 uSkyTop;\nuniform vec3 uSkyHor;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 V = normalize(vWp - uCam), N = normalize(vWn);
      vec3 R = reflect(V, N);
      float fres = 0.18 + 0.82 * pow(1.0 - abs(dot(V, N)), 4.0);
      vec3 sky = mix(uSkyHor, uSkyTop, smoothstep(-0.1, 0.7, R.y));
      // тёмная комната за стеклом и блик рамы сверху
      vec3 room = vec3(0.07, 0.08, 0.09) + vec3(0.05, 0.04, 0.03) * (1.0 - smoothstep(-0.6, 0.3, R.y));
      vec3 glass = mix(room, sky * 0.9, fres);
      diffuseColor.rgb = mix(glass, diffuseColor.rgb, uNight);`);
  };
  m.customProgramCacheKey = () => 'window';
  return m;
}
