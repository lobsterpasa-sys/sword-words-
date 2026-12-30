import * as THREE from 'three';
import { Gfx, PRESETS } from '../engine/gfx.js';
import { Sky } from '../engine/sky.js';
import { U, clearMaterials } from '../engine/materials.js';
import { makeDetailArray, makeNoiseTex } from '../engine/textures.js';
import { Geo, REALMS } from '../world/geo.js';
import { Terrain } from '../world/terrain.js';
import { Flora } from '../world/flora.js';
import { City } from '../world/city/city.js';
import { People } from '../life/people.js';
import { Animals } from '../life/animals.js';
import { Audio } from '../audio/audio.js';
import { UI } from '../ui/ui.js';
import { Clock, hhmm, partOfDay } from './time.js';
import { Lights } from './lights.js';
import { Smoke, Rain, Fireflies, Sparks, Beacon } from './fx.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { DoorWork } from './doors.js';
import { Law } from './law.js';
import { Interact } from './interact.js';
import { makePlaces } from './places.js';
import { Store, defaults, clean } from './store.js';
import { App } from './app.js';
import { Cloud } from './cloud.js';
import { Pwa } from './pwa.js';
import { Tour } from './tour.js';
import { Hints } from './hints.js';
import { Bag, BELT, make } from './bag.js';
import { coins } from './money.js';
import { Needs } from './needs.js';
import { Hand } from './hand.js';
import { Drops } from './drops.js';
import { Boxes } from './boxes.js';
import { Minds } from '../talk/mind.js';
import { Talk } from '../talk/engine.js';
import { Tasks } from './tasks.js';
import { Deeds } from './deeds.js';
import { Trade } from './trade.js';
import { ITEMS, label } from './items.js';
import { Icons } from '../ui/icons.js';
import { CAPITALS } from '../world/realms/index.js';
import { hash01 } from '../core/rng.js';
import { clamp, damp, sat } from '../core/math.js';

const breath = () => new Promise((r) => setTimeout(r, 0));
const VIS = { cover: 0.2, rain: 0, fog: 0, snow: 0 };
const SCALES = [0.55, 0.62, 0.7, 0.78, 0.86, 0.93, 1];

/** Вся игра: мир, герой, время, сохранения и главный цикл. */
/** Что приснилось. */
const DREAMS = ['Снилось море и чей-то смех на палубе', 'Снился дом, которого вы ещё не построили', 'Снилась дорога: она вела через все пять стран', 'Снился старый кузнец. Он молча кивнул', 'Снилось, что вы умеете летать. Невысоко, но всё же', 'Снились колокола и тёплый хлеб', 'Снился лес, в котором деревья знали ваше имя', 'Снилась лестница вниз. Очень длинная', 'Снилась корона. Она оказалась тяжёлой', 'Снов не было: только крепкий, тёплый сон', 'Снилась кошка с белым ушком', 'Снился караван под звёздами'];
/** Имя героя латиницей для имени файла: некоторые системы портят русские буквы. */
const LAT = 'a b v g d e zh z i y k l m n o p r s t u f h ts ch sh sch  y  e yu ya'.split(' ');
const latin = (t) => [...t.toLowerCase()].map((c) => (c === 'ё' ? 'e' : c >= 'а' && c <= 'я' ? LAT[c.charCodeAt(0) - 1072] : /[a-z0-9]/.test(c) ? c : '-')).join('').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'geroy';

export class Game {
  constructor(canvas, root) {
    this.canvas = canvas; this.state = 'load'; this.ready = false; this.busy = false; this.store = new Store(); this.set = this.store.settings(); this.time = 0; this.last = 0; this.name = 'Герой';
    this.input = new Input(canvas); this.audio = new Audio(); this.places = []; this.bag = new Bag(); this.needs = new Needs(this); this.newLife(); this.ui = new UI(this, root); this.pwa = new Pwa(() => { if (this.ui.name === 'title') this.ui.open('title'); }); this.pwa.tip = (t) => this.ui.toast(t, '', 7);
    this.hints = new Hints(this); this.dyn = SCALES.length - 1; this.ms = 16; this.bias = 0; this.need = 0; this.frame = this.frame.bind(this); App.bind(() => this.backKey());
  }
  /** Пустая жизнь: всё, что копится у героя. */
  newLife() { const R = this.city?.rooms; if (R) for (const o of [...R.live.keys()]) if (o.id === 'cathedral') R.drop(o); /* лампады в храме зажжены по чужой памяти */ this.bag.start(); this.needs.reset(); this.ui?.chat.reset(); this.deeds?.part(); this.rent = null; this.she = undefined; this.crew = null; this.lands = {}; this.mets = {}; this.found = {}; this.books = {}; this.lantern = false; this.waypoint = null; this.stats = { dist: 0, time: 0, doors: 0, pets: 0, cat: false, lamps: [] }; this.dirtySince = 0; this.autoT = 30; this.scanT = 0; this.wasFree = null; }

  /** resume — игра, которую надо продолжить сразу: страницу обновили на ходу. */
  async start(resume) {
    const ui = this.ui; ui.touchMode(this.input.touch); ui.loading(0.02, 'Разворачиваем пергамент');
    this.cloud = new Cloud(this.store, this.input.touch, () => { if (this.state === 'title' && ui.name === 'title') ui.open('title'); }); this.cloud.start(); await breath();
    try { this.gfx = new Gfx(this.canvas); if (!this.gfx.r.capabilities.isWebGL2) throw new Error('WebGL2'); } catch { ui.fatal('Не удаётся показать 3D', App.on ? 'Телефону недоступна трёхмерная графика WebGL 2. Обновите в Google Play приложения «Android System WebView» и Chrome, затем попробуйте снова.' : 'Браузеру недоступна трёхмерная графика WebGL 2. Обновите браузер или включите аппаратное ускорение в его настройках.'); return; }
    this.autoQ = this.store.get('autoQ') || this.guess(); if (!PRESETS[this.autoQ]) this.autoQ = 'low'; this.cam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 9000); this.bind(); this.applyInput();
    const s = this.store.latest(); await this.build(s?.seed || 'Аренбург', s?.realm || 0); this.toMenu(); this.last = performance.now(); requestAnimationFrame(this.frame);
    const back = clean(resume) || this.again(); if (back) this.restore(back);
  }
  /** Страницу перезапустили посреди игры (видеокарта, нехватка памяти): вернуться в последнее автосохранение. */
  again() { const t = +this.store.get('again') || 0, live = this.store.get('live'); this.store.put('again', 0); return live && ((App.again) || Date.now() - t < 6e5) ? this.store.slot('auto') : null; }
  reload() { this.store.put('again', Date.now()); location.reload(); }
  /** Кнопка «назад» на телефоне. false — закрывать нечего, и приложение само спросит о выходе. */
  backKey() { const ui = this.ui; if (this.busy) return true; if (this.state === 'play' && !ui.screen && ui.chat.on) { ui.chat.close(); return true; } if (this.state === 'play' && !ui.screen) { ui.open('pause'); return true; } if (!ui.screen || ui.name === 'title' || ui.name === 'load') return false; ui.back(); return true; }
  bind() {
    const i = this.input, ui = this.ui; i.onTouchMode = (v) => ui.touchMode(v); i.onStick = (s, on) => ui.onStick(s, on); i.onArrows = (d) => ui.onArrows(d); i.onCut = () => { if (this.set.move === 'arrows') return; this.set.move = 'arrows'; this.applyInput(); this.saveSettings(); ui.toast('Окно перехватывает движение пальца. Включены кнопки-стрелки: их можно просто держать', '', 7); }; i.onLockLost = () => { if (ui.chat.on) { if (!ui.chat.typing) ui.chat.close(); } else if (this.state === 'play' && !ui.screen && !this.busy) ui.open('pause'); }; i.onTap = (x, y) => { if (this.state === 'play' && !ui.screen) this.interact.tap(x, y); };
    const wake = () => this.audio.start(); for (const e of ['pointerdown', 'pointerup', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.save('auto'); this.cloud?.push('auto', true); this.audio.pause(true); if (this.state === 'play' && !ui.screen && !this.busy) ui.open('pause'); } else { this.audio.pause(false); this.last = performance.now(); } }); addEventListener('pagehide', () => this.save('auto'));
    addEventListener('resize', () => { this.need = 3; }); this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.save('auto'); this.ready = false; const back = () => { document.removeEventListener('visibilitychange', seen); this.reload(); }, seen = () => { if (!document.hidden) back(); }; if (document.hidden) document.addEventListener('visibilitychange', seen); ui.fatal('Видеокарта прервала работу', 'Игра сохранена. Нажмите кнопку, чтобы продолжить с этого места.', 'Продолжить', back); });
  }

  // ---------- качество ----------
  /** Первая догадка о мощности устройства; дальше игра подстраивается по частоте кадров. */
  guess() {
    const g = (this.gfx.gpu || '').toLowerCase(), mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4; if (/swiftshader|llvmpipe|software|basic render/.test(g)) return 'low'; if (this.input.touch || /android|iphone|ipad/i.test(navigator.userAgent)) return /apple gpu|apple a1[4-9]|apple m|adreno \(tm\) (6[4-9]\d|7\d\d|8\d\d)|mali-g(7[7-9]|[67]1\d|[67]2\d|9\d\d)|immortalis|xclipse/.test(g) || (!g && mem >= 6 && cores >= 8) ? 'medium' : 'low';
    if (/nvidia|geforce|rtx|radeon rx|radeon pro|apple m|arc\(tm\) a/.test(g)) return /gt [1-7]\d\d|gtx [4-7]\d\d/.test(g) ? 'medium' : 'high'; return /intel|uhd|hd graphics|iris|vega|radeon/.test(g) ? 'medium' : cores >= 8 ? 'high' : 'medium';
  }
  get quality() { return this.set.q === 'auto' ? this.autoQ : this.set.q; }
  setGfx() { const S = this.set, n = PRESETS[this.quality] ? this.quality : 'medium', p = PRESETS[n], over = { view: p.view * S.view, grass: p.grass * S.grass }; if (!S.shadows) over.shadows = false; this.gfx.scale = S.res * SCALES[this.dyn]; this.gfx.setQuality(n, over); this.need = 4; }
  async textures() { if (this.texSize === this.gfx.p.tex) return; this.texSize = this.gfx.p.tex; const old = U.uTex.value; U.uTex.value = await makeDetailArray(this.gfx.p.tex, 4); if (old && old.dispose && old !== U.uTex.value) old.dispose(); if (!this.noise) { this.noise = true; U.uNoise.value = makeNoiseTex(); this.icons = new Icons(this.gfx.r, this.ui.root).build(this.gfx.p.tex > 256 ? 128 : 96); this.ui.beltU.ready(); } }
  worldQuality() { const p = this.gfx.p; this.terr?.setQuality(p); this.city?.setQuality(p); this.flora?.setQuality(p); this.people?.setQuality(p); }
  async requality() { this.setGfx(); this.worldQuality(); await this.textures(); this.need = 4; }
  applyInput() { const S = this.set, i = this.input, A = this.audio; i.sens = S.sens; i.invert = S.invert; App.turn(S.turn); i.arrows = S.move === 'arrows'; i.fixed = S.move === 'fixed'; i.setKeys(S.keys); this.ui.arrows(i.arrows); this.ui.keyNames(); this.ui.lay.apply(); i.lift(); A.setVol({ all: S.vAll, music: S.vMus, amb: S.vAmb, fx: S.vFx }); if (this.clock) this.clock.len = S.day; const p = this.player; if (p) { p.baseFov = S.fov; p.bobOn = S.bob; } if (!S.fps) this.ui.fps(''); }
  apply(key) { if (['q', 'shadows', 'grass', 'view'].includes(key)) { if (key === 'q') this.dyn = SCALES.length - 1; clearTimeout(this.qT); this.qT = setTimeout(() => this.requality(), 60); } else if (key === 'res') { this.gfx.scale = this.set.res * SCALES[this.dyn]; this.need = 4; } else this.applyInput(); this.need = Math.max(this.need, 2); }
  saveSettings() { this.store.saveSettings(this.set); }
  resetSettings() { Object.assign(this.set, defaults()); this.autoQ = this.guess(); this.store.put('autoQ', this.autoQ); this.applyInput(); this.requality(); this.saveSettings(); }
  /** Чёткость следует за частотой кадров; если и это не помогает, «Авто» снижает качество. */
  adapt(dt, real) {
    const spike = real > 90 && this.lastReal < 60; this.lastReal = real; if (spike) return; this.ms += (Math.min(real, 1000) - this.ms) * (1 - Math.exp(-real / 420)); this.adT = (this.adT ?? 2) - dt; if (this.adT > 0) return; this.adT = 1.4; const m = this.ms, go = (d) => { const n = clamp(this.dyn + d, 0, SCALES.length - 1); if (n === this.dyn) return false; this.dyn = n; this.gfx.scale = this.set.res * SCALES[n]; return true; };
    if (m > 85 && this.set.q === 'auto' && this.autoQ !== 'min') { this.good = this.slow = 0; const L = ['min', 'low', 'medium', 'high', 'ultra']; this.autoQ = L[Math.max(0, L.indexOf(this.autoQ) - (m > 140 ? 2 : 1))]; this.store.put('autoQ', this.autoQ); this.dyn = 2; this.requality(); this.ui.toast('Качество снижено, чтобы игра шла плавно'); } else if (m > 24) { this.good = 0; if (!go(m > 70 ? -4 : m > 40 ? -2 : -1) && this.set.q === 'auto' && m > 36) { this.slow = (this.slow || 0) + 1; const L = ['min', 'low', 'medium', 'high', 'ultra'], i = L.indexOf(this.autoQ); if (this.slow > 2 && i > 0) { this.slow = 0; this.autoQ = L[i - 1]; this.store.put('autoQ', this.autoQ); this.dyn = 4; this.requality(); this.ui.toast('Качество снижено, чтобы игра шла плавно'); } } } else if (m < 17.6) { this.slow = 0; this.good = (this.good || 0) + 1; if (this.good > 5 && (this.cap ?? 9) > this.dyn) { this.good = 0; this.tried = this.dyn; go(1); } } else this.good = 0;
    if (m > 24 && this.tried !== undefined && this.dyn <= this.tried) { this.cap = this.tried; this.tried = undefined; setTimeout(() => { this.cap = 9; }, 60000); }
  }

  // ---------- мир ----------
  /** realm — номер королевства, столица которого стоит вокруг героя; остальные ждут за горизонтом. */
  async build(seed, realm = 0) {
    const ui = this.ui, had = this.geo?.seedStr === seed ? this.geo : null; this.ready = false; let t0 = performance.now(); const P = async (k, t) => { ui.loading(k, t); if (performance.now() - t0 > 30) { await breath(); t0 = performance.now(); } }; ui.loading(0.03, 'Разворачиваем пергамент'); await breath(); this.unbuild(); this.setGfx(); await this.textures(); await P(0.08, 'Поднимаем горы и прокладываем реки');
    const scene = this.scene = new THREE.Scene(); scene.add(this.gfx.rig); const geo = this.geo = had || new Geo(seed), cap = CAPITALS[realm] ? realm : 0; geo.activate(cap); this.realm = CAPITALS[cap]; this.sky = new Sky(scene, this.gfx); this.terr = new Terrain(scene, geo); await P(0.16, 'Размечаем улицы'); const city = this.city = new City(scene, geo); city.lit = (id) => !!this.stats?.lamps?.includes(id); for (const [k, label] of city.generate()) await P(0.16 + 0.42 * k, label);
    const fl = this.flora = new Flora(scene, geo, city); for (const t of city.plan.trees) fl.addTree(t.name, t.x + city.ox, t.y ?? geo.ground(t.x + city.ox, t.z + city.oz) - 0.05, t.z + city.oz, t.s, t.yaw, t.v); this.lights = new Lights(city); this.clock = new Clock(geo.seedStr, cap); await P(0.6, 'Заселяем дома'); this.player = null; this.people = new People(this); await P(0.68, 'Выпускаем кур и голубей'); this.animals = new Animals(this); this.smoke = new Smoke(scene, city); this.rain = new Rain(scene); this.fire = new Fireflies(scene, city); this.beacon = new Beacon(scene, city); this.sparks = new Sparks(scene);
    this.player = new Player(city, fl); this.hand = new Hand(this); this.drops = new Drops(this); this.boxes = new Boxes(this); this.doors = new DoorWork(this); this.law = new Law(this); this.interact = new Interact(this); this.places = makePlaces(city); this.minds = new Minds(this); this.tasks = new Tasks(this); this.trade = new Trade(this); this.deeds = new Deeds(this); this.talk = new Talk(this); this.tour = new Tour(this); this.crowd = []; this.flames = []; this.bell = city.interiors.find((o) => o.id === 'belfry'); this.hooks(); city.onBump = (s) => this.audio.at('hit', s.x, s.y - 0.5, s.z, 0.8); this.worldQuality(); this.applyInput(); this.ui.map.reset(!!had); this.lights.extra.push(...this.people.lampL); this.gateInit(); this.clock.set(0, 17.4 * 60); this.tour.start(); await P(0.69, 'Жители вспоминают новости'); this.talk.warm(); await this.settle(0.7, 0.97); this.ready = true;
  }
  /** Дома ли мы: тот же мир и та же страна. */
  at(seed, realm) { return seed === this.geo.seedStr && realm === this.realm.i; }
  /** Дождаться рельефа и растений вокруг камеры. */
  async settle(a, b) { const { terr, flora, cam, ui } = this; let n = 1; for (let i = 0; i < 3000; i++) { terr.update(cam, 24); const q = terr.pending; n = Math.max(n, q); if (!q) break; if (a !== undefined) ui.loading(a + (b - a) * 0.7 * (1 - q / n), 'Рисуем поля и холмы'); await breath(); } n = 1; for (let i = 0; i < 3000; i++) { flora.update(cam, 24); const q = flora.pending; n = Math.max(n, q); if (!q) break; if (a !== undefined) ui.loading(a + (b - a) * (0.7 + 0.3 * (1 - q / n)), 'Сажаем леса и травы'); await breath(); } flora.dirty = true; flora.update(cam, 4); }
  unbuild() {
    const s = this.scene; if (!s) return; s.remove(this.gfx.rig); const T = new Set(); s.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material, o.customDepthMaterial].flat()) if (m) { for (const k in m.uniforms || {}) { const v = m.uniforms[k].value; if (v?.isTexture && v !== U.uTex.value && v !== U.uNoise.value) T.add(v); } m.dispose(); } }); for (const t of T) t.dispose(); clearMaterials(); this.gfx.r.renderLists.dispose(); for (const k of ['uCityMap', 'uCityLight', 'uCityH', 'uSh0', 'uSh1']) { const v = U[k].value; if (v && !k.startsWith('uSh')) v.dispose(); U[k].value = null; } this.scene = this.geo = this.sky = this.terr = this.city = this.flora = this.lights = this.people = this.animals = this.smoke = this.rain = this.fire = this.sparks = this.player = this.hand = this.drops = this.boxes = this.doors = this.law = this.interact = this.tour = this.minds = this.tasks = this.trade = this.deeds = this.talk = null;
  }
  hooks() {
    const { people, animals, player, city, audio, ui } = this; people.onSay = (p, text, sec) => { ui.bubble(p, text, sec, p.met ? p.name : ''); ui.chat.hear(p, text); if (Math.hypot(p.x - (player?.x ?? 1e9), p.z - (player?.z ?? 1e9)) < 15) audio.speak(p, text); }; people.sound = (k, x, y, z, p) => { audio.at(k, x, y, z); if (k === 'anvil' && p) this.sparks.burst(x + Math.sin(p.yaw) * 0.78 + city.ox, y - 0.05, z + Math.cos(p.yaw) * 0.78 + city.oz, 7); }; city.sfx = (k, x, y, z, v) => { audio.at(k, x, y, z, v); if (k === 'slam') this.sparks.burst(x + city.ox, y, z + city.oz, 14, 1.25); }; people.onDoor = (d, p) => { this.doors.open(d, p, { npc: true, t: 1.8 }); }; animals.sound = (k, x, y, z) => audio.at(k, x, y + 0.4, z);
    player.on = { step: (s, k) => audio.step(s, k, U.uSnow.value), jump: () => audio.ui('jump', 0.5), land: (h, s) => { audio.step(s, 1, U.uSnow.value); if (h > 1.2) audio.step(s, 1, 0); if (h > 4.2 && !this.busy) { const dead = this.needs.hurt((h - 4.2) * 9); audio.ui('hit', 0.6); if (h > 9 || dead) this.faint('fall'); else this.ui.toast('Больно! Высоко было прыгать', 'bad'); } }, splash: (k) => audio.ui('splash', clamp(k, 0.4, 1.2)) }; void city;
  }

  // ---------- ворота, колокол ----------
  wantGate(G) { const m = this.clock.min; return G.id === 'castle' ? m >= 300 && m < 1320 : m >= 300 && m < 1320; }
  gateInit() { for (const G of this.city.gates) { G.open = this.wantGate(G) ? 1 : 0; G.hold = 0; G.a = G.open; this.city.poseGate(G); } }
  gates(dt) { const p = this.player; for (const G of this.city.gates) { G.open = this.wantGate(G) ? 1 : 0; const want = G.open || G.hold > 0 ? 1 : 0; if (!want && G.a > 0.2) { let stop = p && G.solid.rect.dist(p.x, p.z) < 1.1 && Math.abs(p.y - G.y) < 4; if (!stop) for (const q of this.people.shown) if (G.solid.rect.dist(q.x, q.z) < 0.9) { stop = true; break; } if (stop) G.hold = 0.8; } const mv = Math.abs(G.a - want) > 0.01; if (mv && !G.mv) this.audio.at('gate', G.x, G.y + 3, G.z); G.mv = mv; } void dt; }
  toll(n) { const o = this.bell, G = this.city.gong, W = this.city.horn; if (!o) return; if (W) n = Math.min(n, 2); for (let i = 0; i < n; i++) setTimeout(() => { if (this.city && this.bell === o) { this.city.rung = performance.now(); if (W) this.audio.at('bighorn', W.x, W.y, W.z, 1); else this.audio.at(G ? 'gong' : 'bell', o.rect.x, o.y1, o.rect.z, 1); } }, i * (W ? 5400 : G ? 4200 : 2700)); }
  hours() { const h = Math.floor(this.clock.min / 60); if (this.hour === undefined) this.hour = h; if (h === this.hour) return; this.hour = h; if (this.tasks.tick()) this.ui.toast('Поручение не выполнено в срок: человек расстроен', 'bad'); if (this.clock.skip > 0) return; if ([6, 12, 18, 21].includes(h)) this.toll(3); }

  // ---------- меню и начало ----------
  toMenu() { this.state = 'title'; this.ui.hudOn(false); this.input.setActive(false); this.ui.closeQuiet(); this.ui.open('title'); }
  // ---------- дорога между странами ----------
  /** Герой перешёл границу: вокруг него поднимается другая страна. Проверяем раз в секунду. */
  border(dt) {
    this.bdT = (this.bdT ?? 1) - dt; if (this.bdT > 0) return; this.bdT = 1; const p = this.player, G = this.geo, C = this.city; if (Math.hypot(p.x, p.z) < 1300) return; const X = p.x + C.ox, Z = p.z + C.oz, q = G.nearest(X, Z); if (q === this.realm.i || !CAPITALS[q]) return; this.cross(q);
  }
  /** Перейти в соседнюю страну, не сходя с места. */
  async cross(realm) {
    const p = this.player, C = this.city, X = p.x + C.ox, Z = p.z + C.oz, S = this.geo.sites[realm], day = this.clock.abs, wp = this.waypoint; await this.move(realm, `${CAPITALS[realm].land}: новая страна`, async () => { this.setTime(day); await this.place(X - S.x, null, Z - S.z, p.yaw, p.pitch); }, wp && { x: wp.x + C.ox - S.x, z: wp.z + C.oz - S.z, name: wp.name }); this.banner(this.realm.land, REALMS[realm].epithet, 5); this.save('auto');
  }
  /** Почтовая карета: дорога занимает часы, герой выходит у ворот другой столицы. */
  async travel(realm) {
    const C = CAPITALS[realm], C0 = this.city, S = this.geo.sites[realm], wp = this.waypoint, T = this.clock.abs + this.ride(realm).min; if (this.busy || !C) return; await this.move(realm, `Дорога в ${C.to || C.city}`, async () => { this.setTime(T); const s = this.realm.spawn(this.city); await this.place(s.x, null, s.z, s.yaw, 0.03); this.gateInit(); }, wp && { x: wp.x + C0.ox - S.x, z: wp.z + C0.oz - S.z, name: wp.name }); this.banner(C.city, `Столица ${C.landOf} · ${this.clock.date}, ${hhmm(this.clock.min)}`, 5); this.save('auto');
  }
  /** Сколько вёрст и часов до столицы по большим дорогам. */
  ride(realm) { const G = this.geo, L = (i) => (i ? G.sites[i].way ? G.wayLen(i) : Math.hypot(G.sites[i].x - G.home.x, G.sites[i].z - G.home.z) : 0), a = this.realm.i, km = (L(a) + L(realm)) / 1000; return { km, min: Math.round(km * 15 + 6) * 5 }; }
  setTime(abs) { const c = this.clock; c.set(Math.floor(abs / 1440), abs % 1440); c.skip = 0; this.hour = undefined; }
  async move(realm, text, then, wp) {
    if (this.busy) return; this.busy = true; const ui = this.ui; this.keepLand(); delete this.lands[this.realm.i].party; ui.chat.reset(); const left = this.realm.i === realm ? [] : this.deeds.part(); const law = this.law.data(), seed = this.geo.seedStr, quiet = this.realm.i !== realm; this.audio.ui('page'); this.input.setActive(false); try { ui.hudOn(false); ui.road(text, realm); await breath(); if (quiet) await this.build(seed, realm); this.openLand(); this.law.load(law); this.waypoint = wp || null; await then(); } finally { ui.road(null); this.busy = false; } this.enter(); if (left.length) setTimeout(() => ui.toast(`${left.join(', ')}: ${left.length > 1 ? 'остались' : 'остаётся'} на родине и ${left.length > 1 ? 'ждут' : 'ждёт'} вас`, '', 6), 5200);
  }
  onScreen(open) { this.ui.root.classList.toggle('scr', open); this.input.setActive(!open && this.state === 'play'); this.ui.hudOn(this.state === 'play' && !open); if (!open && this.state === 'play') { this.last = performance.now(); if (!this.input.touch) { if (this.ui.chat.on) this.ui.chat.focus(); else this.input.lock(); } } else { this.ui.chat.inp.blur(); this.need = 2; } this.ui.chat.fit(); }
  /** Поставить героя и прогреть всё вокруг, чтобы мир не «допрыгивал» на глазах. */
  async place(x, y, z, yaw, pitch = 0) { const c = this.city; this.player.fov = 0; c.rooms.force(x, z, 9); this.player.place(x, y ?? c.plan.gy(x, z), z, yaw, pitch); c.rooms.update(this.player.x, this.player.y + 0.1, this.player.z, 1); this.player.update(0.0001, { dx: 0, dy: 0, mx: 0, mz: 0, hit: () => false }, this.cam, this.time); this.people.jump = true; this.crowd.length = 0; this.flora.dirty = true; await this.settle(); }
  warp(x, y, z, yaw) { const c = this.city; c.rooms.force(x, z, 9); this.player.place(x, y, z, yaw, 0); this.people.jump = true; this.flora.dirty = true; }
  /** Прошлая игра из автосохранения: новая не должна её стереть. free — свободная ячейка для неё. */
  oldGame() { const L = this.store.list(), a = L.auto, S = ['1', '2', '3']; if (!a || a.stats.time < 60 || S.some((s) => L[s] && L[s].name === a.name && L[s].seed === a.seed && L[s].at >= a.at - 2000)) return null; return { name: a.name, seed: a.seed, free: S.find((s) => !L[s]) || '' }; }
  /** Перед чужой игрой (новой, из файла или из ячейки) убрать прошлую в свободную ячейку. */
  keepOld(name, seed) { const o = this.oldGame(); if (!o || (o.name === name && o.seed === seed)) return null; if (o.free && this.store.save(o.free, this.store.get('save:auto'))) setTimeout(() => this.ui.toast(`Прошлая игра сохранена в ячейку ${o.free}`, 'good', 6), 7000); return o; }
  async newGame(name, seed, she) {
    const ui = this.ui; if (this.busy) return; this.keepOld(null); this.audio.start(); if (!this.input.touch) this.input.lock(); if (!this.at(seed, 0)) await this.build(seed, 0); this.newLife(); this.name = name; this.she = she; this.openLand(); this.law.load(null); this.hints.load({}); await ui.fade(async () => { const c = this.clock; c.set(0, 8.1 * 60); c.skip = 0; this.hour = 8; this.gateInit(); const S = this.realm.spawn(this.city); await this.place(S.x, null, S.z, S.yaw, 0.05); this.enter(); }); this.banner(this.realm.city, `Столица ${this.realm.landOf} · ${this.clock.date}`, 5); this.save('auto');
  }
  enter() { this.state = 'play'; if (this.crew) { this.deeds.load(this.crew); this.crew = null; } this.store.put('live', 1); this.gfx.fade = 0; this.lastArea = undefined; this.ui.closeQuiet(); this.ui.lastMin = -1; this.onScreen(false); this.autoT = 30; this.dirtySince = 0; }
  async loadSlot(slot) { const s = this.store.slot(slot); if (s) await this.restore(s); else this.ui.toast('Сохранение не читается', 'bad'); }
  async restore(s) {
    const ui = this.ui; if (this.busy) return; if (this.state === 'play') this.save('auto'); this.keepOld(s.name, s.seed); this.audio.start(); if (!this.input.touch) this.input.lock(); if (!this.at(s.seed, s.realm)) await this.build(s.seed, s.realm); this.newLife(); this.name = s.name; this.she = s.she; this.rent = s.rent; this.found = s.found; this.books = Object.fromEntries(s.books.map((b) => [b.t, b])); this.lantern = s.lantern; this.waypoint = s.wp; this.stats = s.stats; this.mets = s.mets; if (s.bag) this.bag.load(s.bag); this.needs.load(s.needs); this.lands = s.lands; this.openLand(); this.law.load(s.law); this.hints.load(s.hints);
    await ui.fade(async () => { this.clock.set(s.day, s.min); this.clock.skip = 0; this.hour = undefined; this.gateInit(); const buried = s.y < this.city.plan.gy(s.x, s.z) - 1 && !this.city.rooms.at(s.x, s.y + 0.9, s.z); await this.place(s.x, buried ? null : s.y, s.z, s.yaw, s.pitch); this.enter(); }); ui.banner(this.placeName() || 'Дикая земля', `${this.clock.date}, ${hhmm(this.clock.min)}`, 3.4);
  }
  quit() { this.save('auto'); this.ui.chat.reset(); this.deeds.part(); this.store.put('live', 0); this.cloud?.push('auto', true); this.ui.fade(async () => { this.player.seat = null; this.clock.skip = 0; this.tour.start(); this.people.jump = true; this.toMenu(); this.cam.fov = 50; }); }

  // ---------- сохранение ----------
  pack(shot = true) {
    const p = this.player, b = p.seat ? p.back : p, r = (v) => Math.round(v * 100) / 100; this.keepLand(); return { v: 1, realm: this.realm.i, game: 'pyat-koron', seed: this.geo.seedStr, name: this.name, at: Date.now(), day: this.clock.day, min: r(this.clock.min), x: r(b.x), y: r(b.y), z: r(b.z), yaw: r(((p.yaw % 6.28318) + 6.28318) % 6.28318), pitch: r(p.pitch), lantern: this.lantern, place: this.placeName() || 'Дикая земля', found: this.found, books: Object.values(this.books), mets: this.mets, hints: this.hints.done, stats: { ...this.stats, dist: Math.round(this.stats.dist), time: Math.round(this.stats.time) }, law: this.law.data(), bag: this.bag.data(), needs: this.needs.data(), lands: this.lands, ...(this.she === undefined ? {} : { she: !!this.she }), rent: this.rent, wp: this.waypoint, shot: shot ? this.shot || '' : '' };
  }
  /** Знакомые, память жителей, сундуки и вещи на земле — у каждой страны свои. */
  keepLand() { const L = this.people.list, met = []; for (let i = 0; i < L.length; i++) if (L[i].met) met.push(i); this.mets[this.realm.i] = met; this.lands[this.realm.i] = { drops: this.drops.data(), boxes: this.boxes.data(), minds: this.minds.data(), tasks: this.tasks.data(), shops: this.trade.data(), party: this.crew || this.deeds.data() }; }
  openLand() { const k = this.realm.i, l = this.lands[k] || {}; this.people.forget(this.mets[k]); this.drops.load(l.drops); this.boxes.load(l.boxes); this.minds.load(l.minds); this.tasks.load(l.tasks); this.trade.load(l.shops); this.trade.fence(); this.crew = l.party?.length ? l.party : null; }
  save(slot = 'auto') { if (this.state !== 'play' || !this.ready || !this.player) return false; if (slot === 'auto' && this.busy) return false; const ok = this.store.save(slot, this.pack()); this.dirtySince = 0; this.autoT = 30; if (!ok && !this.cloud?.on && !this.warned) { this.warned = true; this.ui.toast(App.on ? 'На телефоне кончилось место: игра не сохраняется. Освободите память' : 'Память браузера закрыта. Сохраняйте игру файлом: Меню — Сохранения', 'bad', 9); } return ok; }
  /** Маленькая картинка для списка сохранений — сразу после отрисовки кадра. */
  snap() { try { const c = this.snapC || (this.snapC = Object.assign(document.createElement('canvas'), { width: 256, height: 160 })), x = c.getContext('2d'), s = this.canvas, k = Math.max(256 / s.width, 160 / s.height), w = s.width * k, h = s.height * k; x.drawImage(s, (256 - w) / 2, (160 - h) / 2, w, h); this.shot = c.toDataURL('image/jpeg', 0.62); } catch { this.shot = ''; } }
  async exportSave(s) {
    const text = JSON.stringify(s), name = `pyat-koron-${latin(s.name)}-den-${s.day + 1}.json`; if (App.on) { App.file(name, text, (ok) => { if (ok) this.ui.toast('Файл сохранён', 'good'); else if (ok === null) this.ui.codeOut(text); }); return; } try { if (window.claude?.use) { const d = await window.claude.use('downloads'); if (d) { await d.save({ filename: name, data: text }); this.ui.toast('Файл сохранён', 'good'); return; } this.ui.codeOut(text); return; } } catch { this.ui.codeOut(text); return; }
    if (window.self !== window.top) { this.ui.codeOut(text); return; } try { const f = new File([text], name, { type: 'application/json' }); if (this.input.touch && navigator.canShare?.({ files: [f] }) && this.pwa.ios) { await navigator.share({ files: [f] }); return; } const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9000); this.ui.toast('Файл сохранён в загрузки', 'good'); } catch (e) { if (e?.name !== 'AbortError') this.ui.codeOut(text); }
  }
  importSave(text) {
    let s = null; try { s = clean(JSON.parse(String(text).trim())); } catch { /* не наш файл */ } if (!s) { this.ui.toast('Это не сохранение «Пяти Корон»', 'bad'); return; }
    const o = this.oldGame(), key = s.name + s.at; if (o && !o.free && (o.name !== s.name || o.seed !== s.seed) && this.sureIn !== key) { this.sureIn = key; this.ui.toast(`Все ячейки заняты, и автосохранение «${o.name}» заменится. Чтобы всё равно загрузить файл, выберите его ещё раз`, 'bad', 10); return; } this.sureIn = ''; this.restore(s);
  }

  // ---------- дела героя ----------
  greet(p) { this.ui.chat.start(p); }
  /** Житель может подсказать место, о котором герой ещё не знает. */
  rumor(p) {
    const c = this.clock, TIPS = this.realm.rumor, know = ['innkeeper', 'guard', 'carter', 'merchant', 'knight', 'librarian', 'hunter'].includes(p.trade); if (p.act === 'sleep' || p.age < 14 || p.tipDay === c.day || hash01(p.key, c.day, 21) > (p.said ? 0.8 : know ? 0.5 : 0.22)) return null; const P = this.player, D = (q) => Math.hypot(q.x - P.x, q.z - P.z), L = this.places.filter((q) => TIPS[q.key] && !this.found[q.id] && D(q) > 45).sort((a, b) => D(a) - D(b)); if (!L.length) return null;
    const q = L[Math.floor(hash01(p.key, c.day, 22) * Math.min(5, L.length))], T = TIPS[q.key], d = D(q), dir = ['к северу', 'к северо-востоку', 'к востоку', 'к юго-востоку', 'к югу', 'к юго-западу', 'к западу', 'к северо-западу'][Math.round((Math.atan2(q.x - P.x, -(q.z - P.z)) / Math.PI * 4 + 8)) % 8], n = Math.round(d / 1067), W = ['', '', 'две', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять'], r = d < 330 ? 'совсем рядом' : d < 800 ? 'с полверсты' : n < 2 ? 'с версту' : n < 11 ? `версты ${W[n]}`.replace(/версты (пять|шесть|семь|восемь|девять|десять)/, 'вёрст $1') : 'вёрст десять с лишком'; p.tipDay = c.day;
    return { q, text: T[p.key % T.length].replace('{d}', dir).replace('{D}', dir[0].toUpperCase() + dir.slice(1)).replace('{r}', r) };
  }
  pet(a) { const T = { dog: 'Пёс виляет хвостом', cat: 'Кошка мурлычет и жмурится', horse: 'Лошадь фыркает и тычется в ладонь', camel: 'Верблюд смотрит свысока, но бок подставляет', deer: 'Олень замирает, шевелит ухом и осторожно тычется носом в ладонь', sheep: 'Овца блеет и жуёт дальше', cow: 'Корова протяжно мычит и косит добрым глазом', pig: 'Свинья довольно хрюкает' }; this.audio.at(a.kind === 'cat' ? 'purr' : a.kind, a.x, a.y + 0.5, a.z, 1.2); this.stats.pets++; if (a.name === 'Графиня' && !this.stats.cat) { this.stats.cat = true; this.minds.event(null, 'cat', { victim: -1, R: 14 }); this.audio.ui('find'); this.ui.banner('Графиня нашлась', 'Та самая кошка с доски объявлений', 4.5); this.save('auto'); } else this.ui.toast(T[a.kind] || 'Зверь доволен'); }
  askGate(G) { let best = null; for (const q of this.people.shown) if (q.job === 'guard' && q.d < 16 && (!best || q.d < best.d)) best = q; const t = ['Кого несёт в такой час? Ладно, проходи живее.', 'Стой! А, это ты. Поднимаю, поднимаю.', 'Ворота ночью не для прогулок. Быстро внутрь.'][Math.floor(this.time) % 3]; G.hold = 15; if (best) this.people.say(best, t, 3.6); else { this.ui.bubble({ key: 'gate' + G.id, x: G.x, y: G.y + 3.4, z: G.z, wall: true }, t, 3.8, 'Голос со стены'); this.audio.speak({ x: G.x, y: G.y + 3, z: G.z, key: 77, age: 40, female: false }, t); } }
  read(a) { this.ui.read(a.pages || [a.text]); }
  learn(p) { if (this.books[p.t]) return; this.books[p.t] = { t: p.t, b: p.b }; this.dirtySince += 5; }
  /** Осмотреться с высоты: видно известные и новые места. */
  view() { const p = this.player, up = Math.max(0, p.y - this.city.plan.gy(0, 0)), R = 420 + up * 34, L = []; let n = 0; for (const q of this.places) { if (q.hide) continue; const D = Math.hypot(q.x - p.x, q.z - p.z); if (D < q.r + 6 || (D > R && !(q.key === 'light' && up > 34))) continue; if (!this.found[q.id]) { this.found[q.id] = 1; n++; } L.push({ x: q.x, y: q.y + q.top + 2, z: q.z, name: q.name, sub: D > 950 ? (D / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(D / 10) * 10 + ' м' }); } L.sort((a, b) => Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(a.x - p.x, a.z - p.z)); this.ui.setTags(L, 18); this.audio.ui('find', 0.7); this.ui.toast(n ? `Новых мест на карте: ${n}` : 'Осмотритесь: места подписаны', n ? 'good' : ''); this.hints.did('view'); }
  ring() { this.toll(2); this.people.jump = false; let n = 0; for (const a of this.animals.list) if (a.kind === 'pigeon' && !a.fly) n++; void n; setTimeout(() => { let b = null; for (const q of this.people.shown) if (q.d < 30 && q.act !== 'sleep' && (!b || q.d < b.d)) b = q; if (b) this.people.say(b, this.city.horn ? 'Кто там трубит без спроса?!' : this.city.gong ? 'Кто там балуется с гонгом?!' : 'Кто там балуется с колоколом?!', 3.4); else this.ui.toast(this.city.horn ? 'Голос Большого Рога катится над лесом' : 'Звон разносится над крышами'); }, 1500); }
  /** Камешек в колодец: всплеск слышен не сразу. */
  pebble(o) { const t = performance.now(); if (t < (this.wellT || 0)) return; this.wellT = t + 2400; this.wellN = (this.wellN || 0) + 1; this.audio.ui('cloth', 0.5); setTimeout(() => { if (!this.city) return; this.audio.at('plop', o.x, o.y, o.z, 1.3); this.ui.toast(['Плюх! До воды далеко', 'Плюх! По воде пошли круги', 'Плюх! Эхо долго гуляет внизу'][this.wellN % 3]); }, 1100); }
  /** Удар по настроенной наковальне. Верный порядок ударов — песня города. */
  strike(o) {
    const T = this.city.tune, t = performance.now(); if (!T || t < (this.strikeT || 0)) return; this.strikeT = t + 260; this.audio.at('chime', o.x, o.y, o.z, 1.5, { f: T.tones[o.tone] }); this.sparks.burst(o.x + this.city.ox, o.y + 0.12, o.z + this.city.oz, 12); this.stats.strikes = (this.stats.strikes || 0) + 1; if (t - (this.tuneT || 0) > 45000) this.tuneN = 0; this.tuneT = t;
    let n = this.tuneN || 0; n = o.tone === T.order[n] ? n + 1 : o.tone === T.order[0] ? 1 : 0; this.tuneN = n; if (n < T.order.length) { if (n === 3) this.ui.toast('Прохожие прислушиваются'); return; }
    this.tuneN = 0; const first = !this.stats.song; this.stats.song = (this.stats.song || 0) + 1; T.order.forEach((k, i) => setTimeout(() => { if (this.city) { this.audio.at('chime', T.x, T.y, T.z, 2.2, { f: T.tones[k] }); this.sparks.burst(T.x + this.city.ox, T.y, T.z + this.city.oz, 26, 2.2); } }, 700 + i * 190)); setTimeout(() => { if (!this.city) return; this.audio.ui('find'); this.ui.banner('Песнь семи молотов', first ? 'Первый Кузнец ответил. В Рудхейме об этом будут говорить' : 'Город снова слушает', 5); T.flare = 14; this.minds.event(null, 'song', { victim: -1, R: 26 }); this.people.cheer(T.x, T.z, 26, T.say); this.save('auto'); }, 2300);
  }
  /** Заводная музыка: дерево с птицами, шкатулка, звёздный механизм. notes — ноты в герцах, gap — шаг в миллисекундах. */
  /** Зажечь свою лампаду в храме: она горит и после возвращения. */
  kindle(o) { const L = this.stats.lamps ||= []; if (o.st.k) { this.ui.toast(['Огонёк горит ровно. Кто-то долил масла', 'Лампада на месте. Рядом уже зажгли соседнюю', 'Огонёк качнулся, будто узнал тебя'][(L.indexOf(o.id) + this.clock.day) % 3]); return; } o.st.k = 1; if (!L.includes(o.id)) L.push(o.id); this.audio.ui('lamp'); setTimeout(() => this.city && this.audio.at('chime', o.x, o.y, o.z, 0.6, { f: 1319 }), 420); o.label = 'Посмотреть на свою лампаду'; this.city.flamesDirty = true; this.city.lampsDirty = true; this.ui.toast(L.length > 1 ? `Лампада горит. Твоих огней в храме: ${L.length}` : 'Лампада горит. Говорят, пока она светит, дорога домой найдётся'); }
  /** Солнечные часы: тень видна только при солнце. */
  /** Баня: бассейн возвращает силы раз в полдня, из чаши можно просто умыться. */
  bathe(o) { const N = this.needs, t = this.clock.abs; this.audio.ui('splash', o.small ? 0.45 : 0.9); if (o.small) { N.rest = Math.min(100, N.rest + 1); return this.ui.toast('Тёплая вода пахнет лавандой'); } if (t < (this.stats.bath || 0) + 600 && t >= (this.stats.bath || 0)) return this.ui.toast('Вы и так чисты до скрипа. Вода подождёт'); this.stats.bath = Math.floor(t); N.rest = Math.min(100, N.rest + 16); N.hp = Math.min(100, N.hp + 8); this.need = 4; this.ui.toast('Дорожная пыль ушла, а с ней и усталость', 'good'); }
  dial() { const c = this.clock, m = c.min, w = c.w; if (this.sky.sun.y < 0.05) return this.ui.toast('Солнца нет, значит, и тени нет. Ночью время спрашивают у гонга'); if (w.cover > 0.8 || w.sand > 0.6 || w.fog > 0.6) return this.ui.toast('Небо затянуто, тень расплылась. Часы подождут, и ты подожди'); const t = Math.round(m / 10) * 10, h = Math.floor(t / 60), q = t % 60; this.audio.ui('tick'); this.ui.toast(`Край тени ${q === 0 ? 'точно на синей полосе' : q === 20 || q === 40 ? 'на тонкой черте' : 'между чертами'}. Сейчас около ${h}:${String(q).padStart(2, '0')}`); }
  song(o) { const t = performance.now(); if (t < (this.songT || 0)) return; const gap = o.gap || 220, C = this.city; this.songT = t + o.notes.length * gap + 500; o.notes.forEach((f, i) => { if (f) setTimeout(() => { if (this.city === C) this.audio.at('chime', o.x, o.y, o.z, 0.8, { f }); }, 160 + i * gap); }); if (o.toast) this.ui.toast(o.toast); if (o.spinner) o.spinner.v = (o.spinner.v || 0) + 5; }
  /** Рог сбора: эхо, головы поворачиваются, дозор ворчит. */
  horn(o) { const t = performance.now(); if (t < (this.hornT || 0)) return; this.hornT = t + 5200; this.audio.at('horn', o.x, o.y, o.z, 1.2); setTimeout(() => this.city && this.audio.at('horn', o.x, o.y + 40, o.z - 160, 0.5), 900); this.stats.horns = (this.stats.horns || 0) + 1; for (const a of this.animals.list) if (a.kind === 'pigeon' && !a.fly && Math.hypot(a.x - o.x, a.z - o.z) < 90) a.scare = true; setTimeout(() => { let b = null; for (const q of this.people.shown) if (q.d < 30 && q.act !== 'sleep' && (!b || q.d < b.d)) b = q; if (b) this.people.say(b, ['Тревога? А, это ты балуешься…', 'Кто трубил? Где враг? Тьфу.', 'Хорошо взял! Дед бы заплакал.'][this.stats.horns % 3], 3.6); else this.ui.toast('Эхо катится по горам и возвращается'); }, 2600); }
  /** Лезть вверх или вниз: ванты, верёвочная лестница, стремянка. */
  climb(a) { this.player.climb(a.to, a.sec); this.audio.ui('cloth'); this.need = 4; }
  spin(a) { if (a.spinner) a.spinner.v = (a.spinner.v || 0) + 6 + Math.random() * 3; this.audio.at('hit', a.x, a.y, a.z, 1.2); }
  /** Герой без сознания. Упал — очнётся здесь через час; ослаб — его найдут и выходят у ворот. */
  faint(why) {
    const N = this.needs, bad = why !== 'fall' || N.hp <= 0; this.hand.stop(); if (!bad) { this.ui.fade(async () => { this.clock.add(60); this.people.jump = true; this.player.pitch = 0; await breath(); }, () => this.ui.toast('Вы упали с высоты и потеряли сознание. Прошёл час', 'bad', 5)); return; }
    const cost = Math.min(this.bag.coins, Math.ceil(this.bag.coins * 0.15)); this.ui.fade(async () => { this.clock.add(9 * 60); this.hour = undefined; N.hp = Math.max(N.hp, 45); N.food = Math.max(N.food, 40); N.water = Math.max(N.water, 45); N.rest = Math.max(N.rest, 60); N.tipsy = 0; if (cost) this.bag.pay(cost); const S = this.realm.spawn(this.city); this.player.stand(); await this.place(S.x, null, S.z, S.yaw, 0.03); this.gateInit(); }, () => { this.ui.banner('Вы очнулись', 'Добрые люди нашли вас и выходили', 4.5); if (cost) this.ui.toast(`За лекаря и похлёбку: ${coins(cost)}`, '', 6); this.save('auto'); });
  }

  // ---------- вещи ----------
  /** Взять в руку вещь с пояса; та же ячейка ещё раз — убрать. hold — рюкзак открыт. */
  select(i, hold) { const b = this.bag; if (i < 0 || i >= BELT) return; b.sel = b.sel === i ? -1 : i; b.touch(); this.hand.stop(); this.audio.ui('item', 0.55); if (!hold) { const s = b.hand; this.ui.beltU.name(s ? label(s) + (s.w ? ' (краденое)' : '') : ''); } this.interact.t = 0; this.hints.did('belt'); }
  wheel(d) { const b = this.bag; b.sel = b.sel < 0 ? (d > 0 ? 0 : BELT - 1) : (b.sel + d + BELT) % BELT; b.touch(); this.hand.stop(); this.audio.ui('tick'); this.ui.beltU.name(b.hand ? label(b.hand) : ''); this.interact.t = 0; this.hints.did('belt'); }
  /** Что можно сделать вещью в руке, если перед героем ничего нет. */
  offer() {
    const s = this.bag.hand, I = s && ITEMS[s.id]; if (!I || !I.use || this.player.body.swim || this.hand.busy) return null; const T = { eat: 'Съесть', drink: 'Выпить', read: 'Почитать', swing: 'Взмахнуть', play: 'Сыграть', ring: 'Позвонить', dice: 'Бросить кости', comb: 'Причесаться', look: 'Посмотреться' }[I.use]; if (s.id === 'flask' && !s.f) return null; return { kind: 'item', key: 'h' + s.id + (s.t || '') + (s.f ?? ''), title: '', main: s.id === 'flask' ? 'Отпить воды' : T, kb: 'item', run: () => this.useHand() };
  }
  useHand() {
    const b = this.bag, s = b.hand, I = s && ITEMS[s.id], H = this.hand, A = this.audio, i = b.sel; if (!I || !I.use || H.busy || this.player.body.swim) return; const same = () => b.sel === i && b.hand?.id === s.id; this.hints.did('item'); switch (I.use) {
      case 'eat': if (this.needs.food > 98 && !I.hp) { this.ui.toast('Вы сыты'); return; } if (H.do('eat', 1.2, () => same() && this.consume(i))) A.ui('bite', 0.8); break;
      case 'drink': if (s.id === 'flask' && !s.f) { this.ui.toast('Фляга пуста. Наполните её у колодца'); return; } if (H.do('drink', 1.45, () => same() && this.consume(i))) A.ui('gulp', 0.8); break;
      case 'read': H.do('read', 0.5, () => same() && this.ui.read([{ t: s.t || I.n, b: s.b || 'Страницы пусты.' }]), 0.6); break;
      case 'swing': if (H.do('swing', 0.62, () => this.swing(s, I), 0.44)) A.ui('swing', 0.7); break;
      case 'play': { const T = [[[0, 0.28], [4, 0.28], [7, 0.28], [9, 0.42], [7, 0.28], [4, 0.28], [2, 0.28], [0, 0.6]], [[7, 0.3], [7, 0.15], [9, 0.3], [7, 0.3], [4, 0.45], [2, 0.3], [4, 0.3], [0, 0.6]], [[0, 0.22], [2, 0.22], [4, 0.22], [5, 0.22], [7, 0.44], [5, 0.22], [4, 0.22], [2, 0.22], [4, 0.6]]]; this.tuneI = ((this.tuneI ?? -1) + 1) % T.length; if (H.do('play', 2.9) && A.ready) A.play('pipe', A.flat(0.9), { notes: T[this.tuneI] }); break; }
      case 'ring': if (H.do('ring', 0.9)) A.ui('ting', 0.9); break;
      case 'dice': if (H.do('dice', 1.1, () => { const r = () => 1 + Math.floor(Math.random() * 6), x = r(), y = r(); this.ui.toast(x === y ? `Выпало ${x} и ${y} — пара!` : `Выпало ${x} и ${y}`, x === y ? 'good' : ''); }, 0.9)) A.ui('dice', 0.9); break;
      case 'comb': H.do('comb', 1.5, () => this.ui.toast('Волосы причёсаны, вид приличный')); A.ui('cloth', 0.4); break;
      case 'look': H.do('look', 2.2, () => { const N = this.needs; this.ui.toast(N.hp < 35 ? 'Из зеркала смотрит бледное, больное лицо' : N.rest < 30 ? 'Под глазами тени: пора выспаться' : N.food < 30 ? 'Щёки впали: пора поесть' : 'Вид бодрый, хоть портрет пиши'); }, 0.5); break; default: }
  }
  /** Съесть или выпить вещь из ячейки i. */
  consume(i) {
    const b = this.bag, s = b.slots[i], I = s && ITEMS[s.id]; if (!I || (I.use !== 'eat' && I.use !== 'drink')) return false; if (s.id === 'flask') { if (!s.f) { this.ui.toast('Фляга пуста. Наполните её у колодца'); return false; } s.f--; b.touch(); } else b.takeAt(i, 1); this.needs.take(I); if (this.ui.screen) this.audio.ui(I.use === 'eat' ? 'bite' : 'gulp', 0.6); if (I.tipsy && this.needs.tipsy > 2.2 && this.needs.tipsy - I.tipsy <= 2.2) this.ui.toast('В голове приятно шумит, а земля качается'); this.stats.meals = (this.stats.meals || 0) + 1; return true;
  }
  /** Взмах орудием: кто рядом — пугается, стена отзывается стуком. */
  swing(s, I) {
    const p = this.player, cy = Math.cos(p.pitch), dx = -Math.sin(p.yaw) * cy, dy = Math.sin(p.pitch), dz = -Math.cos(p.yaw) * cy, x = p.x, y = p.y + p.eye, z = p.z; for (const q of this.people.shown) { const a = q.x - x, b = q.z - z, d = Math.hypot(a, b); if (d < 2.1 && q.act !== 'sleep' && (a * dx + b * dz) / (d || 1) > 0.6) { this.menace(q, I); return; } } if (!p.body.clear(x, y, z, x + dx * 1.7, y + dy * 1.7, z + dz * 1.7)) { const metal = I.id !== 'mace' && ['stone', 'cobble'].includes(p.body.surface) && !this.city.rooms.cur; this.audio.ui('thud', 0.8); if (metal) this.sparks.burst(x + dx * 1.3 + this.city.ox, y + dy * 1.3, z + dz * 1.3 + this.city.oz, 5); p.shake = Math.max(p.shake, 0.35); }
  }
  /** Герой машет железом перед человеком. */
  menace(q) { const T = q.job === 'guard' ? ['Убери оружие, живо!', 'Ещё взмах — и пойдёшь за мной.'] : q.child ? ['Ой! Не надо!', 'Я маме скажу!'] : ['Эй! Ты что творишь?!', 'Убери это от меня!', 'Помогите! Тут безумец!', 'Спрячь, пока беды не вышло.']; this.people.say(q, T[Math.floor(Math.random() * T.length)], 3); const t = performance.now(), again = t - (this.mnT || -1e9) < 25000; this.mnT = t; this.minds.event(q, 'menace', { again: false }); if (again) this.deeds.alarm(q); else if (!q.child && q.job !== 'guard' && !q.ask && this.minds.man(q).tr.brave < 0.45) this.deeds.set(q, 'flee', { T: 7 }); }
  /** Положить вещь из ячейки на землю перед собой. */
  dropSlot(i, all = true) {
    const b = this.bag, s = b.slots[i], p = this.player; if (!s || this.busy) return false; if (p.body.swim) { this.ui.toast('В воде вещь утонет. Сначала выберитесь на берег'); return false; } let k = 0.95; const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw), y0 = p.y + 0.9; while (k > 0.2 && !p.body.clear(p.x, y0, p.z, p.x + dx * (k + 0.2), y0, p.z + dz * (k + 0.2))) k -= 0.25; const x = p.x + dx * k + (Math.random() - 0.5) * 0.12, z = p.z + dz * k + (Math.random() - 0.5) * 0.12, y = p.body.support(x, z, p.y + 0.6); const q = b.takeAt(i, all ? s.n : 1); this.drops.add(q, x, Math.abs(y - p.y) < 3 ? y : p.y, z); this.audio.ui('thud', 0.45); this.dirtySince += 5; return true;
  }
  pick(o) { const n = this.bag.add(o.s); if (n === o.s.n) { this.ui.toast('Рюкзак полон', 'bad'); return; } this.audio.ui('item'); this.ui.toast(`Взято: ${label({ ...o.s, n: o.s.n - n })}`); if (n) o.s.n = n; else this.drops.remove(o); }
  /** Дать вещь герою: что не влезло — лежит рядом. */
  give(s) { const n = this.bag.add(s); if (n) { this.drops.add({ ...s, n }, this.player.x, this.player.y, this.player.z); this.ui.toast('Рюкзак полон: остальное лежит у ваших ног'); } }
  /** Напиться или наполнить флягу. */
  drinkAt(fill) { const N = this.needs, F = this.bag.slots.filter((s) => s?.id === 'flask'); if (fill) { for (const s of F) s.f = ITEMS.flask.fill; this.bag.touch(); this.audio.ui('splash', 0.35); this.ui.toast('Фляга наполнена', 'good'); return; } if (N.water > 98) { this.ui.toast('Пить не хочется'); return; } N.water = Math.min(100, N.water + 45); this.audio.ui('gulp', 0.8); this.ui.toast('Холодная вода освежает'); }
  // ---------- сон ----------
  /** Лечь в кровать: в трактире — если комната снята, в чужом доме — если пустили. */
  lie(b) { const why = this.law.bed(this.city.rooms.cur); if (why === 'rent') this.ui.toast('Комната стоит 6 бронзовых. Спросите у хозяина трактира'); else if (why) this.ui.toast('Чужая кровать. Попросите хозяев пустить вас на ночь'); else if (this.cantWait()) this.ui.toast(this.cantWait()); else this.ui.open('sleep', b); }
  /** Проспать m минут: силы возвращаются, город живёт дальше. */
  async sleep(m) {
    const ui = this.ui, N = this.needs, c = this.clock; if (this.busy) return; ui.chat.close(); this.hand.stop(); this.audio.ui('cloth'); await ui.fade(async () => { N.pass(m, 'sleep'); N.food = Math.max(N.food, 7); N.water = Math.max(N.water, 7); c.add(m); this.hour = undefined; this.people.jump = true; this.gateInit(); this.tasks.tick(); this.player.pitch = 0; await breath(); }, () => { ui.banner(partOfDay(c.min), `${c.date}, ${hhmm(c.min)}`, 3.6); const D = DREAMS[Math.floor(hash01(c.day, Math.floor(m), 31) * DREAMS.length)]; if (m > 150) ui.toast(D, '', 6); this.stats.slept = (this.stats.slept || 0) + 1; this.save('auto'); });
  }
  cantWait() { return this.law.tres ? 'Вас могут заметить. Сначала уйдите из чужого дома.' : this.player.body.swim ? 'В воде не переждать. Выберитесь на берег.' : ''; }
  waitTo(h) { this.clock.waitUntil(h); this.waiting = h; this.hints.did('wait'); }
  fullscreen() { const d = document, e = d.documentElement; try { if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else (e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' })?.catch?.(() => this.ui.toast('Здесь полный экран недоступен')); } catch { this.ui.toast('Здесь полный экран недоступен'); } }

  // ---------- места ----------
  /** Герой на ходовой площадке стены или на площадке башни. */
  onWall() { const p = this.player, P = this.city.plan; if (P.onWall) return p.body.ground && P.onWall(p.x, p.y, p.z); return p.body.ground && p.y > P.gy(p.x, p.z) + 3.6 && (Math.abs(P.wallDist(p.x, p.z)) < 2.2 || P.wall.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 4.7)); }
  placeName() {
    const o = this.city?.rooms.cur, p = this.player; if (!p) return ''; if (o) return o.house?.title || o.title; const K = this.city.lake; if (K && (p.body.swim || p.body.deep > 0.4) && K.in(p.x, p.z)) return K.name; const P = this.city.plan, X = p.x + this.city.ox, Z = p.z + this.city.oz, D = Math.hypot(p.x, p.z); if (D < 240) { if (this.onWall()) return 'Городская стена'; const n = P.placeName(p.x, p.z, p.y); if (n) return n; if (P.wallDist(p.x, p.z) > 0) return this.realm.city; }
    for (const q of this.places) if (q.zone === 'land' && this.found[q.id] > 1 && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 4) return q.name; const G = this.geo; if (p.body.swim) return G.riverEdge(X, Z) < 4 ? 'Река' : 'Море'; const r = REALMS[G.realmAt(X, Z)].name; return G.roadEdge(X, Z) < 2 ? `Дорога, ${r}` : G.forest(X, Z) > 0.6 && D > 200 && p.y < G.treeLine(X, Z) ? `Лес, ${r}` : D < 420 ? `Окрестности ${this.realm.of}` : r;
  }
  banner(t, s, sec) { this.ui.banner(t, s, sec); }
  scan(dt) {
    this.scanT -= dt; if (this.scanT > 0) return; this.scanT = 0.35; const p = this.player, cur = this.city.rooms.cur; let area = null; for (const q of this.places) { let on; if (q.room) on = cur?.id === q.room; else if (q.wall) on = this.onWall(); else { const D = Math.hypot(p.x - q.x, p.z - q.z); on = q.rect && q.key !== 'castle' ? q.rect.dist(p.x, p.z) < 2.5 : D < q.r; if (!on && q.zone === 'land' && !this.found[q.id] && D < q.r + 130 && this.input.active) { this.found[q.id] = 1; } } if (!on) continue; if (!area || (q.r || 1) < (area.r || 1)) area = q; if ((this.found[q.id] || 0) < 2) { this.found[q.id] = 2; this.audio.ui('find'); this.banner(q.name, 'Новое место', 4.2); this.dirtySince += 5; this.autoT = Math.min(this.autoT, 2); this.lastArea = q.id; } }
    const id = area?.id || null; if (this.lastArea === undefined) this.lastArea = id; if (id !== this.lastArea) { if (id && this.ui.bnTm <= 0 && this.seenArea !== id) { this.seenArea = id; this.banner(area.name, '', 2.4); } this.lastArea = id; }
  }

  // ---------- главный цикл ----------
  frame(now) {
    requestAnimationFrame(this.frame); if (!this.ready) { this.last = now; return; } const real = Math.max(0, now - this.last); this.last = now; let dt = Math.min(real / 1000, 0.066); if (real > 400) dt = 0.016; const ui = this.ui, play = this.state === 'play', stop = play && !!ui.screen; this.time += dt; this.input.poll(dt);
    if (stop) { const live = ui.name === 'settings'; ui.update(dt); this.input.end(); if (live) { this.look(0); this.draw(0.001); } else if (this.need > 0) { this.need--; this.look(0); this.draw(0.001); } return; }
    if (play) this.play(dt); else { this.tour.update(dt); this.clock.tick(dt); } this.live(dt); this.draw(dt); ui.update(dt); this.input.end(); if (!document.hidden && !this.busy && real < 4000) this.adapt(real / 1000, real); if (this.set.fps) { this.fpsT = (this.fpsT || 0) - dt; if (this.fpsT <= 0) { this.fpsT = 0.5; const g = this.gfx; ui.fps(`${Math.round(1000 / this.ms)} к/с · ${g.W}×${g.H}\n${{ min: 'минимум', low: 'низкое', medium: 'среднее', high: 'высокое', ultra: 'ультра' }[this.quality]} · ${Math.round(g.sceneInfo.tris / 1000)} тыс. треуг.`); } }
  }
  play(dt) {
    const i = this.input, ui = this.ui, p = this.player, c = this.clock, skip = c.skip > 0; if (skip || this.busy) { i.mx = i.mz = 0; i.hits.clear(); } if (i.hit('menu')) { ui.open('pause'); return; } if (i.hit('map')) { ui.open('map'); return; } if (i.hit('journal')) { ui.open('journal'); return; } if (i.hit('wait')) { ui.open('wait'); return; } if (i.hit('bag')) { ui.open('bag'); this.hints.did('bag'); return; } for (let k = 0; k < BELT; k++) if (i.hit('s' + (k + 1))) this.select(k); if (i.wheel) this.wheel(i.wheel); if (i.hit('hud')) { this.noHud = !this.noHud; ui.hudOn(!this.noHud); } if (i.hit('chat')) ui.chat.call(!i.touch);
    if (i.hit('lantern')) { this.lantern = !this.lantern; this.audio.ui('lamp'); this.hints.did('lamp'); }
    const was = c.skip, gm = c.tick(dt), v = p.body.speed || 0; this.needs.pass(gm, this.sleeping || was > 0 ? 'sleep' : p.seat ? 'sit' : p.body.swim ? 'swim' : v > 3.6 ? 'run' : 'walk'); if (!(was > 0)) this.needs.speak(); p.speedK = this.needs.pace(); if (this.needs.weak) i.run = false; if (this.needs.hp <= 0 && !this.busy) { c.skip = 0; this.faint('weak'); return; } if (was > 0 && c.skip <= 0) { this.people.jump = true; this.gateInit(); ui.banner(partOfDay(c.min), `${c.date}, ${hhmm(c.min)}`, 3); this.save('auto'); } this.hours(); this.gates(dt);
    const b = p.body, E = b.extra; E.length = 0; this.people.circles(E); for (const q of E) q.on = 1; b.inside = this.city.rooms.cur ? 'wood' : ''; const x0 = p.x, z0 = p.z; p.update(dt, i, this.cam, this.time); const mv = Math.hypot(p.x - x0, p.z - z0); if (mv < 2) this.stats.dist += mv; this.stats.time += dt; this.dirtySince += dt; this.deeds.update(dt);
    if (mv > 0.001 || i.mx || i.mz) for (const q of E) if (q.p && Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.36 && Math.hypot(i.mx, i.mz) > 0.3) this.people.bump(q.p);
    if (!skip) { this.interact.update(dt); this.law.update(dt); this.scan(dt); this.hints.update(dt); this.border(dt); if (i.hit('item')) this.useHand(); if (i.hit('drop') && this.bag.hand) this.dropSlot(this.bag.sel, false); } else ui.prompt(null); this.autoT -= dt; if (this.autoT <= 0) this.save('auto');
  }
  /** Жизнь мира: люди, звери, двери, звук. */
  live(dt) {
    const c = this.city, cam = this.cam, p = this.state === 'play' ? this.player : null, clock = this.clock, x = cam.position.x - c.ox, z = cam.position.z - c.oz, ya = p ? p.y : cam.position.y; if (p) c.rooms.update(x, p.seat ? cam.position.y - 1.2 : p.y + 0.1, z, dt); else c.rooms.cur = null; this.doors.update(dt); this.people.update(dt, cam, clock, this.time, p); this.animals.update(cam, dt, this.time, p, clock.min < 300 || clock.min > 1290); this.look(dt); this.hand.update(dt); this.drops.update(dt); if (p) this.boxes.update(dt);
    const A = this.audio; if (A.ready) { this.auT = (this.auT || 0) - dt; if (this.auT <= 0) { this.auT = 0.1; let n = 0; for (const q of this.people.shown) if (q.d < 18 && q.act !== 'sleep') n++; const cur = c.rooms.cur, w = this.aw || (this.aw = {}); w.x = x; w.y = cam.position.y; w.z = z; w.yaw = cam.rotation.y; w.inside = !!cur; w.big = !!cur?.big; w.busy = cur?.id === 'tavern'; w.crowd = n; w.night = U.uNight.value; w.hour = clock.min / 60; w.weather = clock.w; w.cold = clock.w.cold; w.warm = clock.season === 0 || (clock.season !== 2 && clock.year < 0.36) || clock.year > 0.86; w.town = Math.hypot(x, z) < 260; w.realm = this.realm.i; w.city = c; w.seed = this.geo.seedStr; A.update(0.1, w); } } void ya;
  }
  /** Свет, небо, погода и детализация вокруг камеры. */
  look(dt) {
    const c = this.city, cam = this.cam, clock = this.clock, w = (clock.where(this.geo, cam.position.x, cam.position.z), clock.weather()), x = cam.position.x - c.ox, z = cam.position.z - c.oz, play = this.state === 'play', cur = play ? c.rooms.cur : null; this.terr.update(cam, 3.2); this.flora.update(cam, 2.6); Object.assign(VIS, { cover: w.cover, rain: w.rain, fog: w.fog, snow: w.snow, sand: w.sand || 0 }); this.sky.update(clock.min, clock.day, clock.dec, VIS, dt); this.sky.cull(cam); c.update(cam, dt); c.setClock(clock.min); this.lights.lantern = damp(this.lights.lantern, play && this.lantern ? 1 : 0, 6, dt || 0.016); this.lights.update(cam, dt, this.time); c.fillFlames(this.lights.flames(this.flames)); this.smoke.update(cam, dt, clock.min, w.cold); this.rain.update(w, dt, !!cur || this.covered(x, z), this.quality === 'low' ? 0.5 : 1); this.fire.update(clock); this.beacon.update(this.time, this.clock.w); this.sparks.update(dt || 0.016); if (c.tune?.flare > 0) { c.tune.flare -= dt; c.tune.light.k = 0.9 * (1 + Math.max(0, c.tune.flare) * 0.3 * (0.8 + 0.2 * Math.sin(this.time * 9))); } this.inK = damp(this.inK || 0, cur ? 1 : 0, 3.5, dt || 0.016); this.gfx.exposure *= 1 + 0.5 * this.inK; this.terr.zen.value.copy(this.sky.u.uZen.value); U.uTime.value = this.time; this.gfx.underwater = play && cam.position.y < -0.02 && this.player.body.swim ? 1 : 0;
  }
  covered(x, z) { const p = this.player; if (this.state !== 'play' || !p) return false; this.cvT = (this.cvT || 0) - 1; if (this.cvT > 0) return this.cv; this.cvT = 12; this.cv = p.body.ceiling(x, z, p.y + 1.7) < 1e8; return this.cv; }
  draw(dt) { const g = this.gfx, c = this.cam, w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; g.resize(); const a = w / h; if (Math.abs(c.aspect - a) > 1e-4) { c.aspect = a; c.updateProjectionMatrix(); } g.render(this.scene, c, U.uSunDir.value, dt); this.shT = (this.shT ?? 1) - dt; if (this.state === 'play' && this.shT <= 0 && !this.busy) { this.shT = 14; this.snap(); } }
}
void sat;
