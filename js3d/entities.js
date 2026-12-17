// ====== Модели: герой, жители, животные, предметы в руках ======
'use strict';

const _matCache = {};
function lam(color) { return _matCache[color] || (_matCache[color] = toonMat({ color })); }
function mbox(parent, w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'number' ? lam(color) : color);
  m.position.set(x, y, z); m.castShadow = true;
  parent.add(m);
  return m;
}
// деталь модели: геометрия + цвет (позже сливается в один меш)
function mpart(parent, geo, color, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, lam(color));
  m.position.set(x, y, z);
  if (o.rx || o.ry || o.rz) m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
  if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]);
  parent.add(m);
  return m;
}
const shade = (c, k) => { const r = (c >> 16 & 255) * k, g = (c >> 8 & 255) * k, b = (c & 255) * k; return (Math.min(255, r) << 16) | (Math.min(255, g) << 8) | Math.min(255, b); };
const capsule = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);

// Персонаж в аниме-стиле. look: {shirt, pants, skin, hair, eyes, hat, beard, cape, female, helmet, apron, player}
function makeHumanoid(look) {
  const skin = look.skin || 0xf6d3b3, shirt = look.shirt || 0x3a6ab8, pants = look.pants || 0x3a2a1a, hair = look.hair || 0x4a2a14;
  const eyes = look.eyes || 0x3a6ab8, boots = 0x4a2e1a, trim = look.trim || 0xe0c060;
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const legs = [];
  for (const sx of [-0.1, 0.1]) {
    const pv = new THREE.Group(); pv.position.set(sx, 0.9, 0); body.add(pv);
    mpart(pv, capsule(0.075, 0.42), pants, 0, -0.3, 0);
    mpart(pv, capsule(0.085, 0.2), boots, 0, -0.72, 0.02);
    mpart(pv, new THREE.BoxGeometry(0.15, 0.08, 0.26), boots, 0, -0.86, 0.05);
    legs.push(pv);
  }
  // туловище
  mpart(body, new THREE.CylinderGeometry(0.17, 0.15, 0.5, 12), shirt, 0, 1.2, 0);
  mpart(body, new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), shirt, 0, 1.43, 0, { s: [1.15, 0.5, 0.95] });
  mpart(body, new THREE.CylinderGeometry(0.16, look.female ? 0.27 : 0.22, look.female ? 0.42 : 0.3, 12), shade(shirt, 0.82), 0, look.female ? 0.82 : 0.88, 0);
  mpart(body, new THREE.CylinderGeometry(0.165, 0.165, 0.07, 12), 0x3a2414, 0, 0.98, 0);
  mpart(body, new THREE.BoxGeometry(0.07, 0.06, 0.03), trim, 0, 0.98, 0.16);
  mpart(body, new THREE.TorusGeometry(0.11, 0.035, 6, 14), look.scarf || trim, 0, 1.47, 0, { rx: Math.PI / 2 });
  mpart(body, new THREE.BoxGeometry(0.05, 0.34, 0.02), trim, 0, 1.22, 0.165);
  if (look.apron) mpart(body, new THREE.BoxGeometry(0.28, 0.5, 0.03), 0xe8e0d0, 0, 0.9, 0.2);
  if (look.cape) { const c = mpart(body, new THREE.BoxGeometry(0.4, 0.85, 0.03), look.cape, 0, 1.0, -0.19, { rx: 0.12 }); c.userData.cape = true; }
  if (look.player) { // плащ-накидка и наплечник
    mpart(body, new THREE.CylinderGeometry(0.2, 0.3, 0.75, 12, 1, true, Math.PI * 0.6, Math.PI * 0.8), shade(shirt, 0.65), 0, 1.0, -0.02, { ry: Math.PI });
    mpart(body, new THREE.SphereGeometry(0.11, 10, 6), 0xd8d8e0, -0.22, 1.42, 0, { s: [1, 0.7, 1] });
  }
  const arms = [];
  for (const sx of [-0.235, 0.235]) {
    const pv = new THREE.Group(); pv.position.set(sx, 1.4, 0); body.add(pv);
    mpart(pv, new THREE.SphereGeometry(0.075, 10, 6), shirt, 0, 0, 0);
    mpart(pv, capsule(0.058, 0.26), shirt, 0, -0.18, 0);
    mpart(pv, capsule(0.052, 0.2), look.gloves || shade(shirt, 0.6), 0, -0.44, 0);
    mpart(pv, new THREE.SphereGeometry(0.055, 8, 6), skin, 0, -0.6, 0.01);
    arms.push(pv);
  }
  // голова
  const head = new THREE.Group(); head.position.set(0, 1.5, 0); body.add(head);
  mpart(head, new THREE.CylinderGeometry(0.05, 0.055, 0.12, 8), skin, 0, 0.02, 0);
  mpart(head, new THREE.SphereGeometry(0.2, 18, 14), skin, 0, 0.22, 0, { s: [1, 1.06, 0.98] });
  for (const sx of [-1, 1]) {
    mpart(head, new THREE.SphereGeometry(0.05, 10, 8), 0xffffff, sx * 0.075, 0.2, 0.163, { s: [0.85, 1.25, 0.4] });
    mpart(head, new THREE.SphereGeometry(0.038, 10, 8), eyes, sx * 0.073, 0.195, 0.177, { s: [0.82, 1.2, 0.4] });
    mpart(head, new THREE.SphereGeometry(0.02, 8, 6), 0x14101a, sx * 0.072, 0.19, 0.188, { s: [0.9, 1.2, 0.4] });
    mpart(head, new THREE.SphereGeometry(0.011, 6, 4), 0xffffff, sx * 0.072 + 0.014, 0.215, 0.193);
    mpart(head, new THREE.BoxGeometry(0.075, 0.016, 0.02), shade(hair, 0.8), sx * 0.075, 0.27, 0.172, { rz: sx * -0.12 });
    mpart(head, new THREE.SphereGeometry(0.03, 8, 6), 0xf4a8a0, sx * 0.12, 0.14, 0.15, { s: [1, 0.6, 0.3] });
  }
  mpart(head, new THREE.BoxGeometry(0.045, 0.012, 0.02), 0xb05a50, 0, 0.11, 0.188);
  // волосы
  mpart(head, new THREE.SphereGeometry(0.215, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.44), hair, 0, 0.245, -0.01, { s: [1.05, 1.05, 1.07] });
  mpart(head, new THREE.SphereGeometry(0.215, 14, 10, Math.PI, Math.PI, 0, Math.PI * 0.78), hair, 0, 0.23, -0.015, { s: [1.06, 1.06, 1.08] });
  for (let k = 0; k < 6; k++) {
    const t = (k - 2.5) / 2.5, a = t * 0.95;
    mpart(head, new THREE.ConeGeometry(0.055, 0.17 + (1 - Math.abs(t)) * 0.03, 5), hair, Math.sin(a) * 0.17, 0.3 - Math.abs(t) * 0.03, Math.cos(a) * 0.16, { rx: Math.PI - 0.35, rz: -t * 0.35 });
  }
  for (const sx of [-1, 1]) mpart(head, new THREE.ConeGeometry(0.05, look.female ? 0.42 : 0.24, 5), hair, sx * 0.19, look.female ? 0.08 : 0.16, 0.06, { rx: Math.PI, rz: sx * 0.1 });
  if (look.female) {
    mpart(head, capsule(0.09, 0.36), hair, 0, -0.02, -0.17, { rx: 0.25 });
    mpart(head, new THREE.TorusGeometry(0.06, 0.02, 6, 10), trim, 0, 0.26, -0.21);
  } else for (let k = 0; k < 4; k++) mpart(head, new THREE.ConeGeometry(0.07, 0.24, 5), hair, (k - 1.5) * 0.09, 0.3 - Math.abs(k - 1.5) * 0.03, -0.17, { rx: -2.3 });
  if (look.helmet) {
    mpart(head, new THREE.SphereGeometry(0.235, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), 0xa8acb4, 0, 0.25, 0);
    mpart(head, new THREE.BoxGeometry(0.04, 0.16, 0.06), 0xa8acb4, 0, 0.3, 0.22);
  } else if (look.hat) {
    mpart(head, new THREE.CylinderGeometry(0.32, 0.32, 0.03, 16), look.hat, 0, 0.36, 0);
    mpart(head, new THREE.CylinderGeometry(0.17, 0.21, 0.2, 14), look.hat, 0, 0.46, 0);
  }
  if (look.beard) mpart(head, new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), hair, 0, 0.17, 0.04, { s: [1, 1.1, 0.9] });
  const hand = new THREE.Group(); hand.position.set(0, -0.6, 0.02); arms[1].add(hand);
  // планер (скрыт)
  let glider = null;
  if (look.player) {
    glider = new THREE.Group();
    const gp = [];
    for (const sx of [-1, 1]) {
      gp.push(part(new THREE.ConeGeometry(1.0, 1.7, 3), [0.92, 0.86, 0.72], { x: sx * 0.75, rz: sx * Math.PI / 2, sz: 0.06, sx: 1, ry: 0 }));
      gp.push(part(new THREE.BoxGeometry(1.6, 0.04, 0.05), [0.45, 0.3, 0.18], { x: sx * 0.8, y: 0.03 }));
    }
    gp.push(part(new THREE.BoxGeometry(0.05, 0.04, 1.1), [0.45, 0.3, 0.18], { y: 0.03, z: -0.2 }));
    const gm = new THREE.Mesh(mergeParts(gp), toonMat({ vertexColors: true, side: THREE.DoubleSide }));
    gm.userData.keep = true; gm.castShadow = true;
    gm.rotation.x = -Math.PI / 2 + 0.25;
    glider.add(gm); glider.position.set(0, 2.15, -0.05); glider.visible = false;
    root.add(glider);
  }
  compactModel(root, { th: 0.011 });
  return { root, body, legs, arms, head, hand, held: null, heldId: null, anim: Math.random() * 10, glider };
}

function makeHeld(id) {
  const g = new THREE.Group();
  if (!id) return g;
  const wood = 0x7a5030, stone = 0x8a8884, iron = 0xb8c0c8;
  const it = ITEMS[id];
  if (!it) return g;
  const metal = id.startsWith('iron') ? iron : stone;
  if (it.tool === 'axe') {
    mbox(g, 0.05, 0.05, 0.75, wood, 0, 0, 0.25);
    mbox(g, 0.05, 0.22, 0.14, metal, 0, 0.08, 0.55);
  } else if (it.tool === 'pick') {
    mbox(g, 0.05, 0.05, 0.75, wood, 0, 0, 0.25);
    const h = mbox(g, 0.05, 0.06, 0.5, metal, 0, 0, 0.58); h.rotation.x = Math.PI / 2;
  } else if (id === 'stone_spear') {
    mbox(g, 0.04, 0.04, 1.6, wood, 0, 0, 0.4);
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 4), lam(stone)); t.rotation.x = Math.PI / 2; t.position.z = 1.3; g.add(t);
  } else if (id === 'iron_sword') {
    // длинный меч: клинок с остриём и долом, чёрная рукоять, гарда
    const sh = new THREE.Shape();
    sh.moveTo(-0.035, 0); sh.lineTo(-0.032, 0.86); sh.lineTo(0, 0.98); sh.lineTo(0.032, 0.86); sh.lineTo(0.035, 0); sh.lineTo(-0.035, 0);
    const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 });
    bg.translate(0, 0, -0.006); bg.rotateX(Math.PI / 2); bg.rotateZ(Math.PI / 2); bg.translate(0, 0, 0.11);
    const blade = new THREE.Mesh(bg, lam(0xd4dce6)); blade.castShadow = true; g.add(blade);
    mbox(g, 0.03, 0.01, 0.62, 0x6a7484, 0, 0, 0.47);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.2, 8), lam(0x18161c)); grip.rotation.x = Math.PI / 2; grip.position.z = -0.02; g.add(grip);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.04), lam(0x3a3e48)); guard.position.z = 0.1; g.add(guard);
    const pom = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), lam(0x9aa4b4)); pom.position.z = -0.13; g.add(pom);
  } else if (id === 'bow') {
    const c = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.025, 4, 12, Math.PI * 0.9), lam(wood));
    c.rotation.set(0, Math.PI / 2, Math.PI / 2 + Math.PI * 0.05); c.position.z = 0.05; g.add(c);
    mbox(g, 0.01, 0.01, 0.01, 0xffffff, 0, 0, 0);
  } else if (id === 'torch') {
    mbox(g, 0.05, 0.05, 0.6, wood, 0, 0, 0.2);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 5), new THREE.MeshBasicMaterial({ color: 0xffa030 }));
    f.rotation.x = Math.PI / 2; f.position.set(0, 0, 0.6); g.add(f);
    g.userData.flame = f;
  } else if (id === 'fishing_rod') {
    mbox(g, 0.03, 0.03, 1.8, wood, 0, 0, 0.8);
  } else if (it.type === 'food') {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), lam(id.includes('meat') ? 0xa04030 : id.includes('fish') ? 0x8aa0b0 : id === 'apple' ? 0xd02020 : 0x6a40a0));
    m.position.z = 0.08; g.add(m);
  }
  return g;
}
function setHeld(model, id) {
  if (model.heldId === id) return;
  if (model.held) model.hand.remove(model.held);
  model.held = makeHeld(id); model.heldId = id;
  model.hand.add(model.held);
}

// Анимация: speed 0..1, swing 0..1, inAir
function animateHumanoid(m, dt, speed, swing, inAir, extra = {}) {
  if (m.isVrm) { animateVrm(m, dt, speed, swing, inAir, extra); return; }
  m.anim += dt * (4 + speed * 8);
  const a = Math.sin(m.anim) * 0.7 * speed;
  m.legs[0].rotation.x = inAir ? -0.5 : a; m.legs[1].rotation.x = inAir ? 0.3 : -a;
  m.arms[0].rotation.x = inAir ? -0.8 : -a * 0.8;
  if (swing > 0) {
    m.arms[1].rotation.x = -2.8 + (1 - swing) * 2.1;
  } else if (extra.aim) m.arms[1].rotation.x = -1.5;
  else if (extra.hold) m.arms[1].rotation.x = -0.6;
  else m.arms[1].rotation.x = inAir ? -0.8 : a * 0.8;
  if (extra.glide) { m.arms[0].rotation.x = m.arms[1].rotation.x = -2.9; m.legs[0].rotation.x = 0.3; m.legs[1].rotation.x = 0.1; }
  m.body.position.y = speed > 0.1 && !inAir ? Math.abs(Math.sin(m.anim)) * 0.05 : extra.glide ? 0 : Math.sin(m.anim * 0.4) * 0.012;
  m.body.rotation.x = extra.glide ? 0.5 : speed * 0.08;
  m.head.rotation.y = extra.look ? clamp(extra.look, -0.8, 0.8) : 0;
}

// ---------- Животные ----------
// ---------- Скульптор гладких органических форм (животные) ----------
const hx = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
// мех: тёмная спина, светлое брюхо, лёгкий шум
function fur(top, belly, back) {
  const T = hx(top), B = hx(belly), K = back !== undefined ? hx(back) : T.map(v => v * 0.8);
  return (up) => {
    const t = Math.max(0, Math.min(1, (up + 0.55) / 0.8)), s = t * t * (3 - 2 * t);
    const c = [0, 1, 2].map(i => B[i] + (T[i] - B[i]) * s);
    const k = Math.max(0, (up - 0.55) / 0.45);
    return [0, 1, 2].map(i => c[i] + (K[i] - c[i]) * k);
  };
}
class Sculpt {
  constructor(seed = 1) { this.p = []; this.c = []; this.i = []; this.s = seed; }
  _rnd() { this.s = (this.s * 16807) % 2147483647; return (this.s - 1) / 2147483646; }
  _col(col, up, x, y, z) {
    const c = typeof col === 'function' ? col(up, x, y, z) : (typeof col === 'number' ? hx(col) : col);
    const n = 0.93 + this._rnd() * 0.12;
    return [c[0] * n, c[1] * n, c[2] * n];
  }
  _v(x, y, z, c) { this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  // труба с эллиптическим сечением вдоль ломаной; rad: число или [ширина, высота]
  tube(pts, rad, radial, col) {
    const n = pts.length, V = THREE.Vector3, rings = [];
    const t0 = new V(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]).normalize();
    const a = Math.abs(t0.y) > 0.7 ? new V(0, 0, 1) : new V(0, 1, 0);
    for (let i = 0; i < n; i++) {
      const q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
      const t = new V(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize();
      const b1 = new V().crossVectors(t, a).normalize(), b2 = new V().crossVectors(b1, t).normalize();
      const r = rad[i], rx = Array.isArray(r) ? r[0] : r, ry = Array.isArray(r) ? r[1] : r;
      const ring = [];
      for (let k = 0; k < radial; k++) {
        const an = k / radial * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an);
        const x = pts[i][0] + b1.x * cs * rx + b2.x * sn * ry, y = pts[i][1] + b1.y * cs * rx + b2.y * sn * ry, z = pts[i][2] + b1.z * cs * rx + b2.z * sn * ry;
        const up = b1.y * cs + b2.y * sn;
        ring.push(this._v(x, y, z, this._col(col, up, x, y, z)));
      }
      rings.push(ring);
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < radial; k++) {
      const k2 = (k + 1) % radial, A = rings[i][k], B = rings[i][k2], C = rings[i + 1][k], D = rings[i + 1][k2];
      this.i.push(A, C, B, B, C, D);
    }
    // торцы
    const cap = (ring, p, rev, up) => {
      const c = this._v(p[0], p[1], p[2], this._col(col, up, p[0], p[1], p[2]));
      for (let k = 0; k < radial; k++) { const A = ring[k], B = ring[(k + 1) % radial]; if (rev) this.i.push(c, B, A); else this.i.push(c, A, B); }
    };
    cap(rings[0], pts[0], false, 0); cap(rings[n - 1], pts[n - 1], true, 0);
    return this;
  }
  // эллипсоид
  ell(x, y, z, rx, ry, rz, col, ws = 12, hs = 8, rot) {
    const g = new THREE.SphereGeometry(1, ws, hs), P = g.attributes.position, base = this.p.length / 3;
    const e = rot ? new THREE.Euler(rot[0] || 0, rot[1] || 0, rot[2] || 0) : null, v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.set(P.getX(i) * rx, P.getY(i) * ry, P.getZ(i) * rz);
      const up = P.getY(i);
      if (e) v.applyEuler(e);
      this._v(x + v.x, y + v.y, z + v.z, this._col(col, up, x + v.x, y + v.y, z + v.z));
    }
    const I = g.index.array;
    for (let i = 0; i < I.length; i++) this.i.push(base + I[i]);
    g.dispose();
    return this;
  }
  mesh(parent) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, lam(0xffffff)); m.castShadow = true;
    parent.add(m);
    return m;
  }
}
const _mir = (pts, sx) => pts.map(p => [p[0] * sx, p[1], p[2]]);

function makeAnimal(type) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const legs = [], seed = 1 + Math.floor(Math.random() * 1e6);
  let head = null, tail = null;
  const S = () => new Sculpt(seed + legs.length * 31 + (head ? 7 : 0));
  // нога на шарнире: точки в системе шарнира
  const leg = (x, y, z, pts, rad, col, extra) => {
    const pv = new THREE.Group(); pv.position.set(x, y, z); body.add(pv);
    const sc = S().tube(pts, rad, 9, col);
    if (extra) extra(sc);
    sc.mesh(pv); legs.push(pv);
    return pv;
  };
  const eyes = (sc, x, y, z, r, col = 0x0c0a08) => {
    for (const sx of [-1, 1]) { sc.ell(sx * x, y, z, r, r, r * 0.8, col, 8, 6); sc.ell(sx * (x + r * 0.15), y + r * 0.45, z + r * 0.55, r * 0.28, r * 0.28, r * 0.2, [0.95, 0.95, 0.95], 5, 4); }
  };
  const hoofed = (fc, hoofY) => (up, x, y) => y < hoofY ? [0.12, 0.1, 0.08] : fc(up);

  if (type === 'rabbit') {
    const F = fur(0xa38a6a, 0xece4d6, 0x7a6448);
    const sc = S();
    sc.tube([[0, 0.15, -0.17], [0, 0.18, -0.14], [0, 0.2, -0.06], [0, 0.21, 0.03], [0, 0.25, 0.1], [0, 0.28, 0.13]], [[0.03, 0.03], [0.1, 0.1], [0.125, 0.13], [0.105, 0.115], [0.075, 0.085], [0.035, 0.035]], 12, F);
    for (const sx of [-1, 1]) sc.ell(sx * 0.075, 0.15, -0.08, 0.05, 0.085, 0.1, F, 10, 7);
    sc.ell(0, 0.22, -0.175, 0.04, 0.04, 0.035, [0.97, 0.96, 0.94], 8, 6);
    sc.mesh(body);
    head = new THREE.Group(); head.position.set(0, 0.3, 0.14); body.add(head);
    const hs = S();
    hs.ell(0, 0, 0.03, 0.07, 0.07, 0.09, F, 12, 8);
    for (const sx of [-1, 1]) hs.ell(sx * 0.035, -0.025, 0.07, 0.035, 0.035, 0.04, fur(0xb59c7c, 0xf0e8da), 8, 6);
    hs.ell(0, -0.005, 0.118, 0.012, 0.009, 0.007, [0.75, 0.5, 0.5], 6, 4);
    eyes(hs, 0.052, 0.02, 0.055, 0.014);
    for (const sx of [-1, 1]) hs.tube(_mir([[0.022, 0.045, -0.01], [0.03, 0.13, -0.03], [0.036, 0.22, -0.05], [0.038, 0.255, -0.055]], sx), [[0.018, 0.009], [0.03, 0.011], [0.024, 0.009], [0.004, 0.003]], 8, (up, x, y) => y > 0.24 ? [0.3, 0.24, 0.18] : F(up));
    hs.mesh(head);
    for (const [x, z] of [[-0.05, 0.08], [0.05, 0.08]]) leg(x, 0.14, z, [[0, 0.02, 0], [0, -0.08, 0.01], [0, -0.135, 0.025]], [0.028, 0.022, 0.02], F);
    for (const sx of [-1, 1]) {
      const pv = new THREE.Group(); pv.position.set(sx * 0.085, 0.05, -0.06); body.add(pv);
      S().ell(0, -0.02, 0.04, 0.03, 0.022, 0.08, F, 8, 6).mesh(pv); legs.push(pv);
    }
  } else if (type === 'deer') {
    const F = fur(0x9a6538, 0xeadcc4, 0x6e4626);
    const rump = (up, x, y, z) => z < -0.4 && up < 0.5 ? [0.95, 0.92, 0.86] : F(up);
    const sc = S();
    sc.tube([[0, 1.02, -0.53], [0, 1.04, -0.47], [0, 1.06, -0.3], [0, 1.05, -0.05], [0, 1.07, 0.2], [0, 1.1, 0.37], [0, 1.15, 0.47]], [[0.05, 0.05], [0.15, 0.17], [0.19, 0.215], [0.2, 0.225], [0.195, 0.235], [0.155, 0.2], [0.07, 0.09]], 14, rump);
    sc.tube([[0, 1.1, 0.32], [0, 1.3, 0.47], [0, 1.5, 0.58], [0, 1.6, 0.63]], [[0.11, 0.14], [0.085, 0.105], [0.07, 0.08], [0.06, 0.065]], 10, F);
    sc.mesh(body);
    tail = new THREE.Group(); tail.position.set(0, 1.07, -0.5); body.add(tail);
    S().tube([[0, 0, 0], [0, -0.05, -0.05], [0, -0.13, -0.08]], [[0.045, 0.03], [0.04, 0.025], [0.015, 0.01]], 8, (up) => up > 0.3 ? hx(0x6e4626) : [0.96, 0.94, 0.9]).mesh(tail);
    head = new THREE.Group(); head.position.set(0, 1.62, 0.64); body.add(head);
    const hs = S();
    hs.tube([[0, 0.02, -0.07], [0, 0.035, 0.03], [0, 0.005, 0.15], [0, -0.035, 0.25], [0, -0.05, 0.3]], [[0.05, 0.05], [0.085, 0.09], [0.068, 0.075], [0.045, 0.048], [0.018, 0.018]], 12, (up, x, y, z) => z > 0.22 && up < 0.2 ? [0.9, 0.86, 0.8] : F(up));
    hs.ell(0, -0.04, 0.29, 0.028, 0.022, 0.018, [0.08, 0.07, 0.07], 8, 6);
    eyes(hs, 0.066, 0.04, 0.07, 0.018);
    for (const sx of [-1, 1]) {
      hs.tube(_mir([[0.05, 0.07, -0.02], [0.13, 0.15, -0.05], [0.18, 0.19, -0.065], [0.2, 0.2, -0.07]], sx), [[0.02, 0.012], [0.045, 0.012], [0.03, 0.01], [0.004, 0.003]], 8, F);
      const ant = [0.86, 0.8, 0.68];
      hs.tube(_mir([[0.035, 0.08, -0.02], [0.06, 0.24, -0.06], [0.1, 0.4, -0.04], [0.12, 0.53, 0.03]], sx), [0.02, 0.016, 0.012, 0.005], 6, ant);
      hs.tube(_mir([[0.065, 0.28, -0.06], [0.05, 0.38, 0.03], [0.045, 0.42, 0.08]], sx), [0.012, 0.009, 0.004], 5, ant);
      hs.tube(_mir([[0.1, 0.42, -0.04], [0.16, 0.48, -0.09], [0.19, 0.52, -0.12]], sx), [0.011, 0.008, 0.004], 5, ant);
    }
    hs.mesh(head);
    const Fl = hoofed(F, -0.84);
    for (const sx of [-1, 1]) leg(sx * 0.11, 0.93, 0.3, [[0, 0.1, 0], [0, -0.16, 0.02], [0, -0.42, 0], [0, -0.62, 0.02], [0, -0.85, 0.03], [0, -0.91, 0.045]], [[0.075, 0.11], [0.06, 0.08], [0.033, 0.04], [0.028, 0.033], [0.024, 0.03], [0.026, 0.036]], Fl);
    for (const sx of [-1, 1]) leg(sx * 0.11, 0.96, -0.34, [[0, 0.12, 0], [0, -0.13, -0.05], [0, -0.36, -0.12], [0, -0.6, -0.06], [0, -0.88, 0.0], [0, -0.94, 0.015]], [[0.085, 0.14], [0.07, 0.1], [0.033, 0.045], [0.027, 0.032], [0.024, 0.03], [0.026, 0.036]], hoofed(F, -0.87));
  } else if (type === 'boar') {
    const F = fur(0x4e3a2a, 0x3e2e22, 0x241a12);
    const sc = S();
    sc.tube([[0, 0.55, -0.51], [0, 0.56, -0.45], [0, 0.58, -0.2], [0, 0.63, 0.1], [0, 0.66, 0.3], [0, 0.63, 0.43]], [[0.05, 0.05], [0.2, 0.22], [0.26, 0.28], [0.27, 0.32], [0.23, 0.3], [0.15, 0.2]], 14, F);
    // щетина по хребту
    sc.tube([[0, 0.74, -0.42], [0, 0.84, -0.2], [0, 0.93, 0.08], [0, 0.95, 0.28], [0, 0.86, 0.44]], [[0.012, 0.015], [0.035, 0.05], [0.045, 0.075], [0.045, 0.075], [0.015, 0.02]], 8, [0.17, 0.13, 0.1]);
    sc.mesh(body);
    tail = new THREE.Group(); tail.position.set(0, 0.62, -0.49); body.add(tail);
    S().tube([[0, 0, 0], [0, -0.08, -0.04], [0, -0.17, -0.05]], [0.018, 0.012, 0.02], 6, [0.2, 0.15, 0.11]).mesh(tail);
    head = new THREE.Group(); head.position.set(0, 0.63, 0.42); body.add(head);
    const hs = S();
    hs.tube([[0, 0.05, -0.06], [0, 0.03, 0.06], [0, -0.04, 0.22], [0, -0.08, 0.35]], [[0.14, 0.17], [0.13, 0.15], [0.085, 0.095], [0.06, 0.06]], 12, F);
    hs.ell(0, -0.08, 0.36, 0.065, 0.058, 0.025, [0.5, 0.38, 0.34], 10, 6);
    for (const sx of [-1, 1]) {
      hs.ell(sx * 0.022, -0.08, 0.38, 0.012, 0.016, 0.006, [0.15, 0.1, 0.1], 5, 4);
      hs.tube(_mir([[0.05, -0.1, 0.28], [0.08, -0.07, 0.33], [0.09, -0.01, 0.32]], sx), [0.016, 0.012, 0.004], 6, [0.94, 0.9, 0.8]);
      hs.tube(_mir([[0.08, 0.13, 0.0], [0.12, 0.21, -0.03], [0.14, 0.24, -0.05]], sx), [[0.04, 0.016], [0.03, 0.012], [0.004, 0.003]], 7, F);
    }
    eyes(hs, 0.085, 0.06, 0.1, 0.014, 0x1a0806);
    hs.mesh(head);
    const Fl = hoofed(F, -0.36);
    for (const sx of [-1, 1]) leg(sx * 0.13, 0.42, 0.27, [[0, 0.08, 0], [0, -0.18, 0.0], [0, -0.36, 0.01], [0, -0.41, 0.025]], [[0.08, 0.11], [0.05, 0.06], [0.038, 0.044], [0.04, 0.05]], Fl);
    for (const sx of [-1, 1]) leg(sx * 0.13, 0.42, -0.3, [[0, 0.1, 0], [0, -0.14, -0.04], [0, -0.36, 0.0], [0, -0.41, 0.015]], [[0.1, 0.14], [0.055, 0.07], [0.038, 0.044], [0.04, 0.05]], Fl);
  } else if (type === 'wolf') {
    const F = fur(0x77726a, 0xd6cfc2, 0x46423c);
    const sc = S();
    sc.tube([[0, 0.66, -0.49], [0, 0.67, -0.43], [0, 0.66, -0.2], [0, 0.68, 0.05], [0, 0.71, 0.25], [0, 0.74, 0.37]], [[0.04, 0.04], [0.12, 0.13], [0.125, 0.145], [0.145, 0.19], [0.16, 0.21], [0.13, 0.17]], 12, F);
    sc.tube([[0, 0.72, 0.3], [0, 0.8, 0.45], [0, 0.86, 0.53]], [[0.13, 0.16], [0.105, 0.125], [0.08, 0.1]], 10, F);
    sc.ell(0, 0.72, 0.38, 0.14, 0.17, 0.11, fur(0x837e76, 0xd6cfc2, 0x5a564f), 10, 8);
    sc.mesh(body);
    tail = new THREE.Group(); tail.position.set(0, 0.68, -0.45); body.add(tail);
    S().tube([[0, 0, 0], [0, -0.06, -0.1], [0, -0.19, -0.21], [0, -0.31, -0.27], [0, -0.36, -0.29]], [0.04, 0.07, 0.075, 0.04, 0.01], 9, (up, x, y) => y < -0.27 ? [0.15, 0.14, 0.13] : F(up * 0.6 + 0.3)).mesh(tail);
    head = new THREE.Group(); head.position.set(0, 0.87, 0.56); body.add(head);
    const hs = S();
    hs.tube([[0, 0.02, -0.07], [0, 0.03, 0.0], [0, 0.01, 0.08], [0, -0.02, 0.16], [0, -0.03, 0.22], [0, -0.035, 0.245]], [[0.05, 0.05], [0.09, 0.09], [0.075, 0.07], [0.042, 0.04], [0.03, 0.028], [0.01, 0.01]], 12, (up, x, y, z) => z > 0.1 && up < -0.1 ? [0.88, 0.85, 0.8] : F(up));
    for (const sx of [-1, 1]) hs.ell(sx * 0.06, -0.02, 0.02, 0.045, 0.05, 0.06, fur(0x9a948a, 0xe6e0d6), 8, 6);
    hs.ell(0, -0.025, 0.238, 0.018, 0.014, 0.012, [0.05, 0.05, 0.05], 6, 4);
    eyes(hs, 0.05, 0.04, 0.075, 0.013, 0xd8a020);
    for (const sx of [-1, 1]) hs.tube(_mir([[0.05, 0.06, -0.01], [0.065, 0.12, -0.025], [0.075, 0.17, -0.035]], sx), [[0.035, 0.012], [0.024, 0.009], [0.003, 0.003]], 6, F);
    hs.mesh(head);
    const Fp = (up, x, y) => y < -0.5 ? hx(0x5a5650) : F(up);
    for (const sx of [-1, 1]) leg(sx * 0.08, 0.6, 0.3, [[0, 0.06, 0], [0, -0.2, 0.0], [0, -0.45, 0.02], [0, -0.57, 0.045], [0, -0.6, 0.06]], [[0.06, 0.08], [0.045, 0.05], [0.026, 0.03], [0.03, 0.04], [0.02, 0.025]], Fp);
    for (const sx of [-1, 1]) leg(sx * 0.08, 0.6, -0.34, [[0, 0.08, 0], [0, -0.14, -0.06], [0, -0.32, -0.1], [0, -0.52, -0.04], [0, -0.58, 0.0], [0, -0.6, 0.02]], [[0.07, 0.11], [0.055, 0.07], [0.028, 0.032], [0.025, 0.03], [0.03, 0.04], [0.02, 0.025]], Fp);
  } else if (type === 'bear') {
    const F = fur(0x5e3e22, 0x3e2814, 0x4a2e18);
    const sc = S();
    sc.tube([[0, 0.9, -0.69], [0, 0.92, -0.61], [0, 0.96, -0.3], [0, 1.01, 0.05], [0, 1.09, 0.3], [0, 1.05, 0.5], [0, 1.01, 0.6]], [[0.08, 0.08], [0.34, 0.35], [0.42, 0.44], [0.43, 0.47], [0.4, 0.46], [0.3, 0.36], [0.17, 0.22]], 16, F);
    sc.ell(0, 0.96, -0.66, 0.06, 0.05, 0.05, F, 6, 5);
    sc.mesh(body);
    head = new THREE.Group(); head.position.set(0, 1.04, 0.66); head.scale.setScalar(1.18); body.add(head);
    const hs = S();
    const muz = (up, x, y, z) => z > 0.17 ? [0.56, 0.42, 0.28] : F(up);
    hs.tube([[0, 0.03, -0.12], [0, 0.05, -0.01], [0, 0.02, 0.12], [0, -0.04, 0.24], [0, -0.055, 0.33], [0, -0.055, 0.365]], [[0.12, 0.12], [0.2, 0.19], [0.17, 0.16], [0.1, 0.09], [0.07, 0.065], [0.02, 0.02]], 14, muz);
    hs.ell(0, -0.035, 0.36, 0.042, 0.03, 0.022, [0.06, 0.05, 0.05], 8, 6);
    eyes(hs, 0.085, 0.07, 0.15, 0.018);
    for (const sx of [-1, 1]) { hs.ell(sx * 0.13, 0.17, 0.0, 0.055, 0.06, 0.03, F, 8, 6); hs.ell(sx * 0.13, 0.17, 0.018, 0.035, 0.038, 0.015, [0.22, 0.14, 0.09], 6, 4); }
    hs.mesh(head);
    const paw = (sc) => sc.ell(0, -0.69, 0.07, 0.11, 0.05, 0.14, [0.22, 0.15, 0.1], 10, 6);
    for (const sx of [-1, 1]) leg(sx * 0.21, 0.73, 0.38, [[0, 0.12, 0], [0, -0.25, 0.0], [0, -0.55, 0.02], [0, -0.68, 0.05]], [[0.15, 0.19], [0.12, 0.13], [0.1, 0.11], [0.1, 0.12]], F, paw);
    for (const sx of [-1, 1]) leg(sx * 0.21, 0.73, -0.42, [[0, 0.14, 0], [0, -0.2, -0.05], [0, -0.5, -0.02], [0, -0.68, 0.02]], [[0.17, 0.24], [0.13, 0.16], [0.1, 0.11], [0.1, 0.12]], F, paw);
  }
  compactModel(root, { outline: false });
  return { root, body, legs, head, tail, anim: Math.random() * 10 };
}
function animateAnimal(m, dt, speed, type) {
  m.anim += dt * (3 + speed * 12);
  const sp = Math.min(1, speed);
  if (type === 'rabbit') {
    const hop = speed > 0.1 ? Math.abs(Math.sin(m.anim)) : 0;
    m.body.position.y = hop * 0.25;
    m.body.rotation.x = speed > 0.1 ? -Math.cos(m.anim) * 0.25 * Math.sign(Math.sin(m.anim)) : 0;
    if (m.legs.length >= 4) { const k = speed > 0.1 ? Math.cos(m.anim * 2) * 0.6 : 0; m.legs[0].rotation.x = m.legs[1].rotation.x = -k; m.legs[2].rotation.x = m.legs[3].rotation.x = k; }
    if (m.head) m.head.rotation.x = speed < 0.1 ? Math.sin(m.anim * 0.7) * 0.08 : 0;
    return;
  }
  const a = Math.sin(m.anim) * 0.6 * sp;
  if (m.legs.length >= 4) { m.legs[0].rotation.x = a; m.legs[3].rotation.x = a; m.legs[1].rotation.x = -a; m.legs[2].rotation.x = -a; }
  m.body.position.y = Math.abs(Math.cos(m.anim)) * 0.035 * sp;
  m.body.rotation.z = Math.sin(m.anim) * 0.025 * sp;
  // голова: щиплет траву стоя, покачивается на бегу
  if (m.head) {
    const graze = speed < 0.1 && type === 'boar' ? Math.max(0, Math.sin(m.anim * 0.12)) : 0;
    m.head.rotation.x = speed < 0.1 ? Math.sin(m.anim * 0.3) * 0.1 + 0.15 + graze * 0.9 : Math.cos(m.anim * 2) * 0.06;
    m.head.rotation.y = speed < 0.1 ? Math.sin(m.anim * 0.17) * 0.25 : 0;
  }
  if (m.tail) { m.tail.rotation.y = Math.sin(m.anim * (type === 'wolf' ? 1 : 3)) * (type === 'wolf' ? 0.15 : 0.35); m.tail.rotation.x = type === 'wolf' ? -0.2 * sp : 0; }
}

// Подпись над головой
function makeLabel(text, color = '#ffe9a8') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 30px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.strokeText(text, 128, 32);
  g.fillStyle = color; g.fillText(text, 128, 32);
  const t = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true, fog: false }));
  s.scale.set(2, 0.5, 1);
  return s;
}
