// ====== Модели: герой, жители, животные, предметы в руках ======
'use strict';

const _matCache = {};
function lam(color) { return _matCache[color] || (_matCache[color] = new THREE.MeshLambertMaterial({ color, flatShading: true })); }
function mbox(parent, w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'number' ? lam(color) : color);
  m.position.set(x, y, z); m.castShadow = true;
  parent.add(m);
  return m;
}

// Человечек. look: {shirt, pants, skin, hair, hat, cape}
function makeHumanoid(look) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const legs = [];
  for (const sx of [-0.13, 0.13]) {
    const pv = new THREE.Group(); pv.position.set(sx, 0.9, 0); body.add(pv);
    mbox(pv, 0.19, 0.7, 0.21, look.pants || 0x4a3a2a, 0, -0.35, 0);
    mbox(pv, 0.21, 0.2, 0.27, 0x3a2614, 0, -0.8, 0.03);
    legs.push(pv);
  }
  const torso = mbox(body, 0.52, 0.62, 0.3, look.shirt || 0x3a6ab8, 0, 1.22, 0);
  mbox(body, 0.54, 0.08, 0.32, 0x3a2614, 0, 0.95, 0);
  mbox(body, 0.06, 0.06, 0.02, 0xd8b040, 0, 0.95, 0.165);
  if (look.cape) { const c = mbox(body, 0.5, 0.9, 0.05, look.cape, 0, 1.1, -0.18); c.rotation.x = 0.08; }
  const arms = [];
  for (const sx of [-0.34, 0.34]) {
    const pv = new THREE.Group(); pv.position.set(sx, 1.48, 0); body.add(pv);
    mbox(pv, 0.15, 0.56, 0.17, look.shirt || 0x3a6ab8, 0, -0.26, 0);
    mbox(pv, 0.13, 0.13, 0.14, look.skin || 0xf1c9a0, 0, -0.6, 0);
    arms.push(pv);
  }
  const head = new THREE.Group(); head.position.set(0, 1.56, 0); body.add(head);
  mbox(head, 0.36, 0.36, 0.34, look.skin || 0xf1c9a0, 0, 0.2, 0);
  mbox(head, 0.38, 0.12, 0.36, look.hair || 0x4a2a14, 0, 0.36, -0.01);
  mbox(head, 0.38, 0.3, 0.08, look.hair || 0x4a2a14, 0, 0.24, -0.15);
  mbox(head, 0.05, 0.06, 0.02, 0x222222, -0.08, 0.22, 0.175);
  mbox(head, 0.05, 0.06, 0.02, 0x222222, 0.08, 0.22, 0.175);
  if (look.hat) { mbox(head, 0.5, 0.05, 0.5, look.hat, 0, 0.42, 0); mbox(head, 0.32, 0.2, 0.32, look.hat, 0, 0.52, 0); }
  if (look.beard) mbox(head, 0.3, 0.14, 0.06, look.hair || 0x4a2a14, 0, 0.06, 0.17);
  const hand = new THREE.Group(); hand.position.set(0, -0.6, 0.02); arms[1].add(hand);
  return { root, body, legs, arms, head, torso, hand, held: null, heldId: null, anim: 0 };
}

function makeHeld(id) {
  const g = new THREE.Group();
  if (!id) return g;
  const wood = 0x7a5030, stone = 0x8a8884, iron = 0xb8c0c8;
  const it = ITEMS[id];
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
    mbox(g, 0.05, 0.05, 0.2, 0x3a2614, 0, 0, 0);
    mbox(g, 0.25, 0.05, 0.05, 0xd8b040, 0, 0, 0.12);
    mbox(g, 0.08, 0.02, 0.85, iron, 0, 0, 0.56);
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
  m.anim += dt * (4 + speed * 8);
  const a = Math.sin(m.anim) * 0.7 * speed;
  m.legs[0].rotation.x = inAir ? -0.5 : a; m.legs[1].rotation.x = inAir ? 0.3 : -a;
  m.arms[0].rotation.x = inAir ? -0.8 : -a * 0.8;
  if (swing > 0) {
    m.arms[1].rotation.x = -2.8 + (1 - swing) * 2.1;
  } else if (extra.aim) m.arms[1].rotation.x = -1.5;
  else if (extra.hold) m.arms[1].rotation.x = -0.6;
  else m.arms[1].rotation.x = inAir ? -0.8 : a * 0.8;
  m.body.position.y = speed > 0.1 && !inAir ? Math.abs(Math.sin(m.anim)) * 0.05 : 0;
  m.body.rotation.x = extra.sit ? 0 : speed * 0.08;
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
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
  s.scale.set(2, 0.5, 1);
  return s;
}
