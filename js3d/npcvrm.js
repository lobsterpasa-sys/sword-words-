// ====== Жители: аниме-модели (копии VRM без физики волос), перекраска одежды и волос ======
// Мужская основа — AvatarSample_C (© VRoid Project), женская — VRM1_Constraint_Twist_Sample (© pixiv Inc.)
'use strict';

const NPCV = {
  femaleUrls: ['assets/npc_f.vrm', '/_blob/5fd9078f66524e9f0a25f4f277486f17'],
  bases: { m: null, f: null },
  texCache: {}, matCache: {},
  active: 0,
};
const NPC_BONES = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', 'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot',
  'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand'];

NPCV.loadFemale = function (loader) {
  const tryUrl = i => {
    if (i >= NPCV.femaleUrls.length) return;
    loader.load(NPCV.femaleUrls[i], gltf => { try { NPCV.bases.f = prepNpcBase(gltf, 'f'); } catch (e) { console.warn(e); } }, null, () => tryUrl(i + 1));
  };
  tryUrl(0);
};

// Шаблон: копия сцены в позе покоя + данные для перевода «нормализованной» позы в кости модели
function prepNpcBase(gltf, sex) {
  const vrm = gltf.userData.vrm;
  const v0 = vrm.meta && vrm.meta.metaVersion === '0';
  const scene = vrm.scene;
  scene.updateMatrixWorld(true);
  const sceneInv = scene.getWorldQuaternion(new THREE.Quaternion()).invert();
  const rig = {};
  for (const n of NPC_BONES) {
    const raw = vrm.humanoid.getRawBoneNode(n);
    if (!raw) continue;
    const pw = raw.parent.getWorldQuaternion(new THREE.Quaternion()).premultiply(sceneInv);
    rig[n] = { name: raw.name, rest: raw.quaternion.clone(), pw, ipw: pw.clone().invert() };
  }
  const head = vrm.humanoid.getRawBoneNode('head'), hp = head.getWorldPosition(new THREE.Vector3());
  // вспомогательные ограничения (скрутка плеча, рукава) — пересоздаются для каждой копии
  const cons = [];
  if (vrm.nodeConstraintManager) for (const c of vrm.nodeConstraintManager.constraints) {
    cons.push({ Ctor: c.constructor, dst: c.destination.name, src: c.source.name, weight: c.weight, rollAxis: c.rollAxis, aimAxis: c.aimAxis });
  }
  const tmpl = THREE_VRM.skelClone(scene);
  // перекрасим копию позже; запомним исходные материалы
  tmpl.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true;
    for (const mt of Array.isArray(o.material) ? o.material : [o.material]) {
      for (const k of ['map', 'shadeMultiplyTexture', 'emissiveMap', 'matcapTexture', 'rimMultiplyTexture']) { const t = mt[k]; if (t && t.colorSpace) { t.colorSpace = ''; t.needsUpdate = true; } }
      mt.fog = true;
      if (mt.isOutline && GAME.quality !== 'high') mt.visible = false;
    }
  });
  return { sex, v0, tmpl, rig, cons, height: hp.y + 0.16 };
}

// Перекраска текстуры: mode 'cloth' — серые/тёмные пиксели одежды → оттенок, 'all' — вся текстура, 'hair' — волосы
function _recolor(img, tint, mode, size = 512) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, size, size);
  const d = g.getImageData(0, 0, size, size), a = d.data;
  const tr = (tint >> 16 & 255) / 255, tg = (tint >> 8 & 255) / 255, tb = (tint & 255) / 255;
  for (let i = 0; i < a.length; i += 4) {
    const r = a[i] / 255, gg = a[i + 1] / 255, b = a[i + 2] / 255;
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), sat = mx > 0 ? (mx - mn) / mx : 0, lum = (r + gg + b) / 3;
    let k;
    if (mode === 'cloth') { if (sat > 0.22) continue; k = Math.min(1.25, 0.22 + lum * 1.15); }
    else if (mode === 'hair') k = Math.min(1.3, 0.28 + lum * 1.25);
    else k = Math.min(1.3, 0.25 + lum * 1.1);
    a[i] = Math.min(255, tr * k * 255); a[i + 1] = Math.min(255, tg * k * 255); a[i + 2] = Math.min(255, tb * k * 255);
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false; t.colorSpace = ''; t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function _tex(baseMat, key, tint, mode) {
  const k = key + '_' + tint;
  if (NPCV.texCache[k]) return NPCV.texCache[k];
  const src = baseMat.map && baseMat.map.image;
  if (!src) return null;
  return (NPCV.texCache[k] = _recolor(src, tint, mode));
}
// Какой частью модели является материал
function _matRole(name, sex) {
  if (/HAIR/i.test(name)) return 'hair';
  if (sex === 'm' && /Body_00_SKIN/i.test(name)) return 'cloth';
  if (sex === 'f' && /(Tops|Bottoms)/i.test(name)) return /Tops/.test(name) ? 'top' : 'bottom';
  return null;
}
function _variantMat(mat, sex, role, look) {
  const tint = role === 'hair' ? look.hair : role === 'bottom' ? (look.pants || 0x3a3a44) : look.shirt;
  const key = sex + '|' + mat.uuid + '|' + tint;
  if (NPCV.matCache[key]) return NPCV.matCache[key];
  const tex = _tex(mat, sex + role + mat.name, tint, role === 'hair' ? 'hair' : role === 'cloth' ? 'cloth' : 'all');
  const m = mat.clone();
  if (tex) {
    m.map = tex;
    if ('shadeMultiplyTexture' in m && m.shadeMultiplyTexture) m.shadeMultiplyTexture = tex;
  }
  m.needsUpdate = true;
  return (NPCV.matCache[key] = m);
}

// Создать модель жителя (или null, если основы ещё не загружены)
function makeNpcVrm(look) {
  const want = look.female ? 'f' : 'm';
  const base = NPCV.bases[want] || NPCV.bases.m || NPCV.bases.f;
  if (!base) return null;
  const sc = THREE_VRM.skelClone(base.tmpl);
  sc.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.castShadow = true;
    const arr = Array.isArray(o.material) ? o.material : [o.material];
    const out = arr.map(mt => { const role = _matRole(mt.name || '', base.sex); return role ? _variantMat(mt, base.sex, role, look) : mt; });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const s = (look.female ? 1.6 : 1.7) * (0.96 + Math.random() * 0.08) / base.height;
  sc.scale.setScalar(s);
  if (base.v0) sc.rotation.y = Math.PI;
  body.add(sc);
  const raw = {}, bones = {};
  for (const n in base.rig) { const b = sc.getObjectByName(base.rig[n].name); if (b) { raw[n] = b; bones[n] = new THREE.Object3D(); } }
  const cons = [];
  sc.updateMatrixWorld(true);
  for (const d of base.cons) {
    const dst = sc.getObjectByName(d.dst), src = sc.getObjectByName(d.src);
    if (!dst || !src) continue;
    try {
      const c = new d.Ctor(dst, src); c.weight = d.weight;
      if (d.rollAxis) c.rollAxis = d.rollAxis; if (d.aimAxis) c.aimAxis = d.aimAxis;
      c.setInitState(); cons.push(c);
    } catch (e) { }
  }
  // держатель предмета в правой руке
  let hand = null, handHolder = null;
  if (raw.rightHand) {
    handHolder = new THREE.Group(); hand = new THREE.Group(); handHolder.add(hand);
    handHolder.scale.setScalar(1 / s); raw.rightHand.add(handHolder);
  } else hand = new THREE.Group();
  // шлем стражника
  if (look.helmet && raw.head) {
    const hh = new THREE.Group(); hh.scale.setScalar(1 / s); if (base.v0) hh.rotation.y = Math.PI; raw.head.add(hh);
    const hm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), toonMat({ color: 0x9aa0a8 }));
    hm.position.set(0, 0.11, -0.005); hm.scale.set(1.05, 1, 1.12); hm.castShadow = true; hh.add(hm);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.03), hm.material); nose.position.set(0, 0.06, 0.16); hh.add(nose);
    root.userData.helmetHolder = hh;
  }
  // средневековая одежда поверх: длинная юбка у жительниц, плащ у стражи и путников
  if (look.female && raw.hips) {
    const hh = new THREE.Group(); hh.scale.setScalar(1 / s); raw.hips.add(hh);
    const len = 0.62 + Math.random() * 0.12;
    const g = new THREE.CylinderGeometry(0.15, 0.3, len, 18, 3, true);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const a = Math.atan2(pos.getZ(i), pos.getX(i)), y = pos.getY(i); const w = 1 + Math.sin(a * 7) * 0.05 * (0.5 - y / len); pos.setX(i, pos.getX(i) * w); pos.setZ(i, pos.getZ(i) * w * 0.92); }
    g.computeVertexNormals();
    const col = look.pants && look.pants !== 0x3a2a1a ? look.pants : [0x6a3a3a, 0x3a4a6a, 0x5a5a3a, 0x6a5a7a][Math.floor(Math.random() * 4)];
    const sk = new THREE.Mesh(g, toonMat({ color: col, side: THREE.DoubleSide }));
    sk.position.y = -len / 2 + 0.08; sk.castShadow = true; hh.add(sk);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.018, 6, 20), toonMat({ color: 0x4a3020 })); belt.rotation.x = Math.PI / 2; belt.position.y = 0.075; hh.add(belt);
  }
  let cape = null;
  const capeBone = raw.upperChest || raw.chest;
  if (!look.female && (look.helmet || look.cape) && capeBone) {
    const hh = new THREE.Group(); hh.scale.setScalar(1 / s); if (base.v0) hh.rotation.y = Math.PI; capeBone.add(hh);
    cape = makeCape(look.cape || 0x7a2a2a); cape.position.set(0, 0.1, -0.12); cape.scale.set(0.9, 0.9, 0.9); hh.add(cape);
  }
  // мимика: моргание (морф-мишени лица)
  const blinkTargets = [];
  sc.traverse(o => {
    if (!o.isMesh || !o.morphTargetDictionary) return;
    for (const k in o.morphTargetDictionary) if (/EYE_Close$|Fcl_EYE_Close|^blink$/i.test(k) && !/_[LR]$/.test(k)) blinkTargets.push([o, o.morphTargetDictionary[k]]);
  });
  const dummy = () => new THREE.Object3D();
  const m = {
    root, body, legs: [dummy(), dummy()], arms: [dummy(), dummy()], head: dummy(), hand, handHolder, held: null, heldId: null,
    anim: Math.random() * 10, phase: Math.random() * 20, bones, raw, rig: base.rig, v0: base.v0, isVrm: true, npc: true,
    blinkT: Math.random() * 3, blink: 0, look: 0, scale: s, vel: 0, blinkTargets, cons, sc, cape,
  };
  animateVrm(m, 0.016, 0, 0, false, {});
  return m;
}

const _nq = new THREE.Quaternion();
function applyNpcRig(m, blink) {
  for (const n in m.raw) {
    const r = m.rig[n], b = m.bones[n];
    // raw = inv(PW) * Qnorm * PW * rest
    _nq.copy(b.quaternion).multiply(r.pw).premultiply(r.ipw).multiply(r.rest);
    m.raw[n].quaternion.copy(_nq);
  }
  for (const [o, i] of m.blinkTargets) o.morphTargetInfluences[i] = blink;
  if (m.cons.length) { m.sc.updateMatrixWorld(true); for (const c of m.cons) c.update(); }
}
