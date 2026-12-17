// ====== Герой: аниме-модель VRM (AvatarSample_C © VRoid Project) ======
// Загружается заранее, пока открыт титульный экран. Если не загрузилась — используется простая модель.
'use strict';

const HERO = {
  // локально — файл из репозитория, в опубликованной версии — загруженная копия
  urls: ['assets/hero.vrm', '/_blob/61d89e1d9a2e23efee43fb6fa7e5615a'],
  height: 1.72,        // рост героя в мире, м
  gltf: null,          // загруженная модель
  failed: false,
  progress: 0,
  ready: null,         // Promise
};

HERO.load = function () {
  if (HERO.ready) return HERO.ready;
  HERO.ready = new Promise(res => {
    if (!window.THREE_VRM) { HERO.failed = true; res(null); return; }
    const loader = new THREE_VRM.GLTFLoader();
    loader.register(p => new THREE_VRM.VRMLoaderPlugin(p));
    const tryUrl = i => {
      if (i >= HERO.urls.length) { HERO.failed = true; res(null); return; }
      loader.load(HERO.urls[i], gltf => { HERO.gltf = gltf; try { NPCV.bases.m = prepNpcBase(gltf, 'm'); } catch (e) { console.warn(e); } res(gltf); NPCV.loadFemale(loader); },
        e => { if (e.total) HERO.progress = e.loaded / e.total; },
        err => { if (i === HERO.urls.length - 1) console.warn('VRM не загрузилась', err); tryUrl(i + 1); });
    };
    tryUrl(0);
  });
  return HERO.ready;
};

// Ждём модель, но не дольше timeout мс
HERO.wait = function (timeout = 45000) {
  return Promise.race([HERO.load(), new Promise(r => setTimeout(r, timeout))]);
};

// Поворот нормализованной кости в системе VRM 1.0 (лицом к +Z). Для VRM 0.0 оси X и Z зеркальны.
function vrmRot(m, name, x, y, z) {
  const b = m.bones[name];
  if (!b) return;
  if (m.v0) b.rotation.set(-x, y, -z); else b.rotation.set(x, y, z);
}

function makeGlider() {
  const glider = new THREE.Group();
  const gp = [];
  for (const sx of [-1, 1]) {
    gp.push(part(new THREE.ConeGeometry(1.0, 1.7, 3), [0.92, 0.86, 0.72], { x: sx * 0.75, rz: sx * Math.PI / 2, sz: 0.06, sx: 1, ry: 0 }));
    gp.push(part(new THREE.BoxGeometry(1.6, 0.04, 0.05), [0.45, 0.3, 0.18], { x: sx * 0.8, y: 0.03 }));
  }
  gp.push(part(new THREE.BoxGeometry(0.05, 0.04, 1.1), [0.45, 0.3, 0.18], { y: 0.03, z: -0.2 }));
  const gm = new THREE.Mesh(mergeParts(gp), toonMat({ vertexColors: true, side: THREE.DoubleSide }));
  gm.castShadow = true;
  gm.rotation.x = -Math.PI / 2 + 0.25;
  glider.add(gm); glider.position.set(0, 2.15, -0.05); glider.visible = false;
  return glider;
}

// Плащ: лёгкая ткань из нескольких полос, развевается от скорости
function makeCape(color) {
  const cape = new THREE.Group();
  const mat = toonMat({ color, side: THREE.DoubleSide });
  const W = 0.46, H = 0.95, N = 5;
  const strips = [];
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N - 0.5;
    const pv = new THREE.Group();
    pv.position.set(t * W * 0.8, 0, -Math.abs(t) * 0.05);
    pv.rotation.y = -t * 0.5;
    const g = new THREE.PlaneGeometry(W / N * 1.25, H, 1, 4);
    g.translate(0, -H / 2, 0);
    // слегка расширяем книзу
    const pos = g.attributes.position;
    for (let k = 0; k < pos.count; k++) { const y = pos.getY(k); pos.setX(k, pos.getX(k) * (1 - y * 0.35)); pos.setX(k, pos.getX(k) + t * -y * 0.12); }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.rotation.y = Math.PI;
    pv.add(m); cape.add(pv); strips.push(pv);
  }
  // воротник
  const col = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 6, 14, Math.PI * 1.3), mat);
  col.rotation.set(Math.PI / 2, 0, Math.PI * 0.85); col.position.set(0, 0.04, 0.06); col.castShadow = true;
  cape.add(col);
  cape.userData.strips = strips;
  return cape;
}

// Создать героя. Возвращает объект, совместимый с makeHumanoid (root, body, arms, legs, head, hand, ...)
function makeVrmHero(look) {
  const gltf = HERO.gltf;
  if (!gltf) return null;
  const vrm = gltf.userData.vrm;
  if (!vrm || vrm.__used) return null; // модель одна — создаётся один раз
  vrm.__used = true;
  const v0 = vrm.meta && vrm.meta.metaVersion === '0';
  if (v0) THREE_VRM.VRMUtils.rotateVRM0(vrm);
  // наш конвейер цвета «линейный без конвертации» — убираем sRGB-декодирование текстур
  vrm.scene.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    for (const mt of Array.isArray(o.material) ? o.material : [o.material]) {
      for (const k of ['map', 'shadeMultiplyTexture', 'emissiveMap', 'matcapTexture', 'rimMultiplyTexture']) {
        const t = mt[k]; if (t && t.colorSpace) { t.colorSpace = ''; t.needsUpdate = true; }
      }
      mt.fog = true; mt.needsUpdate = true;
      if (mt.isOutline && GAME.quality !== 'high') mt.visible = false; // контуры — только на высокой графике
    }
  });
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  // масштаб по росту
  const hum = vrm.humanoid;
  const headB = hum.getNormalizedBoneNode('head');
  vrm.scene.updateMatrixWorld(true);
  const hp = new THREE.Vector3(); headB.getWorldPosition(hp);
  const s = HERO.height / Math.max(1, hp.y + 0.16);
  vrm.scene.scale.setScalar(s);
  body.add(vrm.scene);
  const names = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', 'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot',
    'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand'];
  const bones = {};
  for (const n of names) { const b = hum.getNormalizedBoneNode(n); if (b) bones[n] = b; }
  // рука: держатель предмета внутри нормализованной кости кисти (предмет смотрит вперёд, как у простой модели)
  const handHolder = new THREE.Group();
  const hand = new THREE.Group(); handHolder.add(hand);
  if (v0) handHolder.rotation.y = Math.PI;
  handHolder.scale.setScalar(1 / s);
  hand.position.set(0, 0, 0);
  (bones.rightHand || bones.rightLowerArm).add(handHolder);
  // плащ на спине
  let cape = null;
  const capeBone = bones.upperChest || bones.chest;
  if (capeBone) {
    cape = makeCape(look.cape || 0x1c1c22);
    const holder = new THREE.Group(); holder.scale.setScalar(1 / s);
    if (v0) holder.rotation.y = Math.PI;
    holder.add(cape); capeBone.add(holder);
    cape.position.set(0, 0.12, -0.12);
  }
  const glider = makeGlider(); root.add(glider);
  const dummy = () => new THREE.Object3D();
  const m = {
    root, body, legs: [dummy(), dummy()], arms: [dummy(), dummy()], head: dummy(), hand, handHolder, held: null, heldId: null,
    anim: 0, glider, vrm, bones, v0, cape, isVrm: true, blinkT: 2, blink: 0, swingSide: 1, lastSwing: 0, look: 0, scale: s, vel: 0,
  };
  // поза «руки вдоль тела» перед первым кадром
  animateVrm(m, 0.016, 0, 0, false, {});
  return m;
}

// Процедурная анимация героя
function animateVrm(m, dt, speed, swing, inAir, extra = {}) {
  const run = clamp(speed, 0, 1);
  m.anim += dt * (3 + run * 7.5);
  const ph = m.anim, sn = Math.sin(ph), cs = Math.cos(ph);
  const idleK = 1 - Math.min(1, run * 3);
  const tnow = (GAME.now || 0) + (m.phase || 0), breath = Math.sin(tnow * 1.6) * 0.025;
  const R = (n, x, y, z) => vrmRot(m, n, x, y, z);
  // ноги
  let lUL = 0, rUL = 0, lLL = 0, rLL = 0, lF = 0, rF = 0;
  if (inAir && !extra.glide) { lUL = -0.9; rUL = -0.25; lLL = 1.2; rLL = 0.5; }
  else if (extra.glide) { lUL = 0.25; rUL = 0.05; lLL = 0.35; rLL = 0.6; }
  else if (run > 0.05) {
    const a = 0.25 + run * 0.6;
    lUL = -sn * a; rUL = sn * a;
    lLL = Math.max(0, cs) * (0.4 + run * 1.1) + 0.1; rLL = Math.max(0, -cs) * (0.4 + run * 1.1) + 0.1;
    lF = -lUL * 0.3; rF = -rUL * 0.3;
  }
  R('leftUpperLeg', lUL, 0, 0); R('rightUpperLeg', rUL, 0, 0);
  R('leftLowerLeg', lLL, 0, 0); R('rightLowerLeg', rLL, 0, 0);
  R('leftFoot', lF, 0, 0); R('rightFoot', rF, 0, 0);
  // корпус
  const lean = extra.glide ? 0 : run * 0.16;
  const twist = run > 0.05 ? sn * 0.12 * run : 0;
  R('spine', lean * 0.5 + breath * 0.3, twist, 0);
  R('chest', lean * 0.5 - breath, twist * 0.5, 0);
  // руки: опускаем из T-позы (левая рука на +X)
  const down = 1.22;
  let lAx = 0, rAx = 0, lAz = -down, rAz = down, lLx = 0, rLx = 0, lAy = 0, rAy = 0, lLy = 0, rLy = 0;
  if (run > 0.05 && !inAir) {
    const a = 0.2 + run * 0.75;
    lAx = sn * a; rAx = -sn * a;
    lLy = 0.25 + run * 0.9; rLy = -(0.25 + run * 0.9);
  } else if (inAir && !extra.glide) { lAz = -0.6; rAz = 0.6; lAx = -0.3; rAx = -0.2; lLy = 0.4; rLy = -0.4; }
  else { // дыхание в покое
    lAz += breath * 0.5; rAz -= breath * 0.5; lLy = 0.18; rLy = -0.18; lAx = 0.05; rAx = 0.05;
  }
  // удар: замах сверху справа и рубящий удар вниз-влево
  if (swing > 0) {
    const t = 1 - swing; // 0..1
    const up = t < 0.35 ? t / 0.35 : 1 - (t - 0.35) / 0.65;
    const cut = t < 0.35 ? 0 : (t - 0.35) / 0.65;
    rAx = -2.6 * up - 0.4 * cut; rAz = down - 0.9 * up + 0.4 * cut; rAy = -0.6 * cut; rLy = -0.5 * up;
    R('spine', 0.1 * cut, 0.45 * up - 0.5 * cut, 0);
  } else if (extra.aim) { lAx = -1.5; lAz = -0.2; lAy = 0.2; rAx = -1.2; rAz = 0.5; rLy = -1.4; }
  else if (extra.hold) { rAx = -0.9; rAz = 0.9; rLy = -0.5; }
  if (extra.glide) { lAz = 0.05; rAz = -0.05; lAx = 0; rAx = 0; lLy = 0; rLy = 0; lAx = -0.15; rAx = -0.15; }
  R('leftUpperArm', lAx, lAy, lAz); R('rightUpperArm', rAx, rAy, rAz);
  m.handAx = swing > 0 ? rAx * 1.05 : extra.hold ? -0.5 : extra.aim ? -1.4 : 0.55 + rAx * 0.5; m.handAy = swing > 0 ? rAy * 1.4 : 0;
  R('leftLowerArm', lLx, lLy, 0); R('rightLowerArm', rLx, rLy, 0);
  // голова
  m.look += ((extra.look ? clamp(extra.look, -0.8, 0.8) : 0) - m.look) * Math.min(1, dt * 6);
  R('neck', -lean * 0.4, m.look * 0.4, 0);
  R('head', idleK * Math.sin(tnow * 0.7) * 0.03, m.look * 0.6, 0);
  // подпрыгивание при беге и наклон при полёте
  m.body.position.y = run > 0.05 && !inAir ? Math.abs(sn) * 0.045 * (0.5 + run) - 0.02 * run : 0;
  m.body.rotation.x = extra.glide ? 0.9 : 0;
  m.body.position.z = extra.glide ? -0.3 : 0;
  // плащ развевается
  if (m.cape) {
    m.vel += ((inAir || extra.glide ? 1.1 : run) - m.vel) * Math.min(1, dt * 4);
    const st = m.cape.userData.strips;
    for (let i = 0; i < st.length; i++) {
      const fl = Math.sin(GAME.now * (6 + m.vel * 6) + i * 1.3) * (0.04 + m.vel * 0.12);
      st[i].rotation.x = -(0.08 + m.vel * 0.75 + lean * 0.8) + fl;
    }
  }
  // моргание
  m.blinkT -= dt;
  if (m.blinkT < 0) { m.blink = 0.15; m.blinkT = 2 + Math.random() * 3.5; }
  let bv = 0;
  if (m.blink > 0) { m.blink -= dt; bv = Math.sin(Math.max(0, m.blink) / 0.15 * Math.PI); }
  if (m.vrm) {
    const em = m.vrm.expressionManager;
    if (em) { em.setValue('blink', bv); em.setValue('relaxed', 0); }
    m.vrm.update(Math.min(dt, 0.05));
  } else applyNpcRig(m, bv);
  // предмет в руке: ориентация от корпуса + взмах руки (как у простой модели)
  if (!m.handHolder) return;
  m.root.updateMatrixWorld(true);
  const q = _hq1.setFromEuler(_he.set(m.handAx || 0, m.handAy || 0, 0));
  m.body.getWorldQuaternion(_hq2).multiply(q);
  m.handHolder.getWorldQuaternion(_hq3).invert();
  m.hand.quaternion.copy(_hq3.multiply(_hq2));
}
const _hq1 = new THREE.Quaternion(), _hq2 = new THREE.Quaternion(), _hq3 = new THREE.Quaternion(), _he = new THREE.Euler();

// Сброс физики волос (после телепорта)
function resetHeroSprings() {
  const m = GAME.model;
  if (m && m.isVrm && m.vrm.springBoneManager) m.vrm.springBoneManager.reset();
}
