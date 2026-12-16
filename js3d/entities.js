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
function makeAnimal(type) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const legs = [];
  const quad = (bw, bh, bl, h, col, legCol) => {
    mbox(body, bw, bh, bl, col, 0, h + bh / 2, 0);
    for (const [x, z] of [[-bw / 2 + 0.06, bl / 2 - 0.12], [bw / 2 - 0.06, bl / 2 - 0.12], [-bw / 2 + 0.06, -bl / 2 + 0.12], [bw / 2 - 0.06, -bl / 2 + 0.12]]) {
      const pv = new THREE.Group(); pv.position.set(x, h + 0.05, z); body.add(pv);
      mbox(pv, 0.1, h + 0.05, 0.1, legCol || col, 0, -(h + 0.05) / 2, 0);
      legs.push(pv);
    }
  };
  let head;
  if (type === 'rabbit') {
    mbox(body, 0.28, 0.26, 0.4, 0xb8a890, 0, 0.2, 0);
    head = new THREE.Group(); head.position.set(0, 0.35, 0.22); body.add(head);
    mbox(head, 0.2, 0.2, 0.2, 0xb8a890, 0, 0, 0);
    mbox(head, 0.05, 0.26, 0.04, 0xb8a890, -0.06, 0.2, -0.04); mbox(head, 0.05, 0.26, 0.04, 0xb8a890, 0.06, 0.2, -0.04);
    mbox(head, 0.04, 0.04, 0.02, 0x111111, 0.08, 0.03, 0.1); mbox(head, 0.04, 0.04, 0.02, 0x111111, -0.08, 0.03, 0.1);
    mbox(body, 0.1, 0.1, 0.1, 0xffffff, 0, 0.25, -0.22);
    for (const [x, z] of [[-0.1, 0.12], [0.1, 0.12], [-0.1, -0.12], [0.1, -0.12]]) { const pv = new THREE.Group(); pv.position.set(x, 0.1, z); body.add(pv); mbox(pv, 0.07, 0.12, 0.12, 0xa89880, 0, -0.04, 0); legs.push(pv); }
  } else if (type === 'deer') {
    quad(0.42, 0.45, 1.1, 0.75, 0xa0703c, 0x8a5c30);
    const neck = mbox(body, 0.2, 0.55, 0.22, 0xa0703c, 0, 1.35, 0.5); neck.rotation.x = 0.4;
    head = new THREE.Group(); head.position.set(0, 1.62, 0.66); body.add(head);
    mbox(head, 0.22, 0.22, 0.4, 0xa0703c, 0, 0, 0.08);
    mbox(head, 0.04, 0.04, 0.02, 0x111111, 0.1, 0.04, 0.12); mbox(head, 0.04, 0.04, 0.02, 0x111111, -0.1, 0.04, 0.12);
    for (const sx of [-1, 1]) { const a = mbox(head, 0.04, 0.4, 0.04, 0xe0d0b0, sx * 0.1, 0.3, -0.05); a.rotation.z = sx * 0.4; const b = mbox(head, 0.04, 0.2, 0.04, 0xe0d0b0, sx * 0.2, 0.42, 0.05); b.rotation.x = 0.5; }
    mbox(body, 0.1, 0.12, 0.08, 0xffffff, 0, 1.05, -0.58);
  } else if (type === 'boar') {
    quad(0.5, 0.5, 0.95, 0.35, 0x4a3628, 0x3a2a1e);
    head = new THREE.Group(); head.position.set(0, 0.62, 0.55); body.add(head);
    mbox(head, 0.34, 0.34, 0.34, 0x4a3628, 0, 0, 0);
    mbox(head, 0.2, 0.16, 0.14, 0x6a4a3a, 0, -0.06, 0.22);
    mbox(head, 0.04, 0.14, 0.04, 0xf0f0e0, -0.12, -0.04, 0.24); mbox(head, 0.04, 0.14, 0.04, 0xf0f0e0, 0.12, -0.04, 0.24);
    mbox(head, 0.04, 0.04, 0.02, 0xff3020, 0.1, 0.08, 0.17); mbox(head, 0.04, 0.04, 0.02, 0xff3020, -0.1, 0.08, 0.17);
    mbox(body, 0.1, 0.15, 0.8, 0x2a1e16, 0, 0.88, 0);
  } else if (type === 'wolf' || type === 'bear') {
    const big = type === 'bear';
    const col = big ? 0x5a3a20 : 0x7a7670, s = big ? 1.7 : 1;
    quad(0.38 * s, 0.4 * s, 0.95 * s, 0.4 * s, col);
    head = new THREE.Group(); head.position.set(0, (0.4 + 0.4) * s, 0.55 * s); body.add(head);
    mbox(head, 0.3 * s, 0.28 * s, 0.3 * s, col, 0, 0, 0);
    mbox(head, 0.16 * s, 0.14 * s, 0.2 * s, big ? 0x4a2a14 : 0x6a6660, 0, -0.05 * s, 0.22 * s);
    mbox(head, 0.08 * s, 0.1 * s, 0.05 * s, col, -0.1 * s, 0.18 * s, -0.05 * s); mbox(head, 0.08 * s, 0.1 * s, 0.05 * s, col, 0.1 * s, 0.18 * s, -0.05 * s);
    mbox(head, 0.04, 0.04, 0.02, big ? 0x111111 : 0xffd030, 0.08 * s, 0.05 * s, 0.16 * s); mbox(head, 0.04, 0.04, 0.02, big ? 0x111111 : 0xffd030, -0.08 * s, 0.05 * s, 0.16 * s);
    if (!big) { const t = mbox(body, 0.1, 0.1, 0.45, col, 0, 0.7, -0.62); t.rotation.x = 0.6; }
  }
  compactModel(root, { th: 0.014 });
  return { root, body, legs, head, anim: Math.random() * 10 };
}
function animateAnimal(m, dt, speed, type) {
  m.anim += dt * (3 + speed * 12);
  if (type === 'rabbit') {
    m.body.position.y = speed > 0.1 ? Math.abs(Math.sin(m.anim)) * 0.25 : 0;
    return;
  }
  const a = Math.sin(m.anim) * 0.6 * speed;
  if (m.legs.length >= 4) { m.legs[0].rotation.x = a; m.legs[3].rotation.x = a; m.legs[1].rotation.x = -a; m.legs[2].rotation.x = -a; }
  if (m.head) m.head.rotation.x = speed < 0.1 ? Math.sin(m.anim * 0.3) * 0.15 + 0.2 : 0;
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
