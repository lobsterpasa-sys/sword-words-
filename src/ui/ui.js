import { el, btn, icon, shield, REALMS, CROWN } from './dom.js';
import { Compass, SunDial } from './compass.js';
import { MapView } from './map.js';
import * as Scr from './screens.js';
import { Layout, layout } from './layout.js';
import { Belt, bag } from './bag.js';
import { Chat } from './chat.js';
import { keyName } from '../game/keys.js';
import { CAPITALS } from '../world/realms/index.js';
import { hhmm, partOfDay } from '../game/time.js';
import { clamp, sat, angDiff } from '../core/math.js';

// Интерфейс целиком на HTML поверх 3D. Экран открыт — игра стоит на паузе.

const V = { x: 0, y: 0, k: 0 }, S = { ...Scr, layout, bag };

export class UI {
  constructor(game, root) {
    this.g = game; this.root = root; this.screen = null; this.name = ''; this.bubs = []; this.tags = []; this.lastPlace = ''; this.lastMin = -1; this.toastsN = [];
    this.compass = new Compass(); this.dial = new SunDial();
    const g = game, T = (cls, ic, tip, hit) => el('button.tbtn.' + cls, { type: 'button', html: icon(ic, cls === 'j' ? 30 : cls === 'u' ? 28 : 24), 'aria-label': tip, onpointerdown: (e) => { e.preventDefault(); e.stopPropagation(); g.input.setTouch(true); g.input.hits.add(hit); } });
    this.hTime = el('b'); this.hPart = el('span'); this.plate = el('button.plate', { type: 'button', 'aria-label': 'Подождать', onclick: () => this.open('wait') }, this.dial.c, this.hTime, this.hPart);
    this.hWhere = el('span'); this.comp = el('div.comp', this.compass.c, this.hWhere); this.dot = el('div.dot'); this.fpsE = el('div.fps.tn', { hidden: true });
    this.pT = el('div.tt'); this.p1 = el('button', { type: 'button', onclick: () => { g.interact.press('use'); } }); this.p2 = el('button.b2', { type: 'button', onclick: () => { g.interact.press('alt'); } }); this.pr = el('div.prompt', { hidden: true }, this.pT, el('div.acts', this.p1, this.p2));
    this.toasts = el('div.toasts', { 'aria-live': 'polite' }); this.bnS = el('i'); this.bnT = el('b'); this.bn = el('div.banner', this.bnS, this.bnT); this.lawT = el('i'); this.lawS = el('span'); this.lawB = el('div.t', this.lawT); this.lawI = el('span', { html: icon('eye', 20) }); this.law = el('div.lawbar', { hidden: true }, this.lawI, this.lawS, this.lawB);
    this.stO = el('i.o'); this.stK = el('i.k'); this.stick = el('div.stick', this.stO, this.stK); this.dp = el('div.dpad', { html: ['u', 'l', 'r', 'd'].map((k) => `<i class="${k}">${icon('arrow', 26)}</i>`).join('') }); for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) this.dp.addEventListener(t, (e) => { if (t === 'pointerdown') { e.stopPropagation(); try { this.dp.setPointerCapture(e.pointerId); } catch { /* палец уже поднят */ } } g.input.arrow(e, this.dp); }); this.lampB = T('l', 'lamp', 'Фонарь', 'lantern'); this.crB = T('c', 'crouch', 'Присесть', 'crouch'); this.jumpB = T('j', 'jump', 'Прыжок', 'jump'); this.useB = T('u', 'hand', 'Рука', 'hand'); this.chatB = T('t', 'talk', 'Разговор', 'chat'); this.keys = el('div.keys');
    this.top = el('div.top', btn('', () => this.open('map'), { icon: 'map', cls: 'round', tip: 'Карта', size: 24 }), btn('', () => this.open('journal'), { icon: 'book', cls: 'round', tip: 'Журнал', size: 24 }), btn('', () => this.open('pause'), { icon: 'menu', cls: 'round', tip: 'Меню', size: 24 }));
    this.bubL = el('div'); this.waitE = el('div.waitw', { hidden: true }); this.beltU = new Belt(this); this.belt = this.beltU.e; this.chat = new Chat(this); this.feed = this.chat.feed;
    this.hud = el('div.hud.off', this.bubL, this.stick, this.dp, this.dot, this.plate, this.comp, this.top, this.jumpB, this.crB, this.useB, this.lampB, this.chatB, this.keys, this.feed, this.belt, this.pr, this.law, this.bn, this.fpsE, this.waitE, this.chat.box);
    this.part = { stick: this.stick, jump: this.jumpB, crouch: this.crB, use: this.useB, lamp: this.lampB, chat: this.chatB, belt: this.belt, prompt: this.pr, feed: this.feed, plate: this.plate, comp: this.comp, top: this.top, keys: this.keys };
    this.fd = el('div.fade.on'); this.layer = el('div'); root.append(this.hud, this.layer, this.toasts, this.fd); this.map = new MapView(game);
    this.lay = new Layout(this); this.lay.apply(); this.keyNames(); addEventListener('resize', () => { this.lay.apply(); this.map.size(); this.chat.fit(); });
    g.input.onPad = (q) => this.pad(q); addEventListener('pointerdown', () => root.classList.remove('pad'));
    addEventListener('keydown', (e) => { if (!this.screen || this.name === 'load') return; const typing = /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range'; if (e.code === 'Escape') { e.preventDefault(); this.back(); } else if (!typing && ['map', 'journal', 'bag'].includes(this.name) && g.input.K.map[e.code] === this.name) { e.preventDefault(); this.back(); } });
  }
  /** Как подписана клавиша действия. */
  key(a) { return keyName(this.g.input.K.of[a]); }
  /** Памятка клавиш в углу: названия следуют за настройками. */
  keyNames() { this.keys.replaceChildren(...[['bag', 'рюкзак'], ['chat', 'разговор'], ['lantern', 'фонарь'], ['wait', 'отдых'], ['map', 'карта'], ['journal', 'журнал']].map(([a, t]) => el('span', el('kbd', this.key(a)), ' ' + t)), el('span', el('kbd', 'Esc'), ' меню')); this.promptKey = null; this.chat.foot(); }
  /** Образцы надписей, пока игрок расставляет их по экрану. */
  sample(v) { this.root.classList.toggle('edit', v); this.chat.sample(v); if (v) { this.pT.textContent = 'Дом пекаря'; this.pT.hidden = false; this.p1.replaceChildren(el('kbd', this.key('use')), 'Постучать'); this.p2.hidden = true; if (!this.hTime.textContent) { this.hTime.textContent = '08:00'; this.hPart.textContent = 'Утро · ясно'; } } this.pr.hidden = !v; this.promptKey = null; }
  /** Геймпад в меню: перейти к соседней кнопке, нажать, вернуться. На карте стик двигает карту, курки меняют масштаб. */
  pad(q) {
    const s = this.screen; if (!s || this.name === 'load') return; if (q.back) { this.back(); return; } const m = this.map;
    if (this.name === 'map') { if (q.panX || q.panY) { const v = m.v, k = 620 * q.dt / v.s; v.x += q.panX * k; v.z += q.panY * k; m.clampV(); m.redraw(); } if (q.zoom) m.zoom(Math.exp(q.zoom * q.dt * 1.8)); if (q.stick) q.x = q.y = 0; }
    if (!q.x && !q.y && !q.ok) return; this.root.classList.add('pad');
    const L = [...s.querySelectorAll('button, input, select, textarea, [tabindex="0"]')].filter((e) => !e.disabled && e.offsetParent), f = document.activeElement; if (!L.includes(f)) { L[0]?.focus(); return; } if (q.ok) { f.click(); return; }
    if (f.type === 'range' && q.x) { f[q.x > 0 ? 'stepUp' : 'stepDown'](); for (const t of ['input', 'change']) f.dispatchEvent(new Event(t, { bubbles: true })); return; }
    const R = f.getBoundingClientRect(), x = (R.left + R.right) / 2, y = (R.top + R.bottom) / 2; let best = null, bd = 1e9; for (const e of L) { if (e === f) continue; const r = e.getBoundingClientRect(), dx = (r.left + r.right) / 2 - x, dy = (r.top + r.bottom) / 2 - y, a = dx * q.x + dy * q.y, side = Math.abs(q.y ? dx : dy), gap = Math.max(0, side - (q.y ? r.width + R.width : r.height + R.height) / 2); if (a < 6) continue; const d = a + gap * 2.5 + side * 0.15; if (d < bd) { bd = d; best = e; } } if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); this.g.audio.ui('tick'); }
  }
  touchMode(v) { this.root.classList.toggle('touch', v); this.promptKey = null; this.lay.apply(); this.chat.foot(); this.chat.fit(); }

  // ---------- экраны ----------
  show(name, node, o = {}) { if (!this.screen) for (const t of this.toastsN) t.t = Math.min(t.t, 0.35); this.layer.replaceChildren(node); this.screen = node; this.name = name; this.backFn = o.back || null; this.g.onScreen(true); if (!this.g.input.touch) (node.querySelector('[autofocus]') || node.querySelector('.btn.main') || node.querySelector('.btn'))?.focus({ preventScroll: true }); }
  /** Открыть экран по имени: pause, map, journal, settings, saves, wait, new, help. */
  open(name, arg) {
    const g = this.g; if (g.busy && name !== 'title') return; if (g.state === 'play' && !this.screen && g.clock.skip > 0) return; g.audio.ui(name === 'journal' || name === 'map' ? 'page' : 'click'); if (name === 'map') { this.map.open(arg); return; } const f = S[name]; if (f) f(this, g, arg);
  }
  read(pages, back) { S.readText(this, this.g, pages, back); }
  codeOut(text) { S.codeOut(this, this.g, text); }
  back() { const f = this.backFn; this.g.audio.ui('click'); if (f) f(); else if (this.g.state === 'play') this.close(); }
  close() { if (this.name === 'title' || this.name === 'load') return; this.closeQuiet(); this.g.onScreen(false); }
  closeQuiet() { this.map.on = false; this.layer.replaceChildren(); this.screen = null; this.name = ''; this.backFn = null; }
  /** Дорога в другую страну: вместо названия игры — герб и имя страны. null — приехали. */
  road(text, realm) { this.way = text ? { text, realm } : null; if (text) { this.name = ''; this.loading(0.02, 'Собираемся в путь'); } else if (this.name === 'load') this.name = ''; }
  loading(k, text) { if (this.name !== 'load') { const W = this.way; this.loadI = el('i'); this.loadT = el('div.st'); const n = el('div.screen.load', el('div.logo', { html: W ? shield(CAPITALS[W.realm].arm, 104) + `<h1>${W.text}</h1>` : CROWN + '<h1>Пять Корон</h1>' }), el('div.bar', { role: 'progressbar', 'aria-label': 'Загрузка' }, this.loadI), this.loadT, W ? el('p.waytip', CAPITALS[W.realm].tip) : el('div.shields', { html: REALMS.map((_, i) => shield(i, 40)).join('') })); this.show('load', n); this.fd.classList.remove('on'); } this.loadI.style.transform = `scaleX(${clamp(k, 0.01, 1)})`; if (text) this.loadT.textContent = text; }
  fatal(title, text, what = 'Попробовать снова', act = () => this.g.reload()) { this.fd.classList.remove('on'); this.show('load', el('div.screen', el('div.panel', el('header', el('h2', title)), el('div.body', el('p', text), btn(what, act, { cls: 'main' }))))); }
  hudOn(v) { this.hud.classList.toggle('off', !v); }
  /** Затемнение: внутри темноты выполнить дело, потом показать мир. */
  async fade(fn, after) { const g = this.g; if (g.busy) return; g.busy = true; this.fd.classList.add('on'); await wait(600); try { await fn(); } finally { await wait(120); this.fd.classList.remove('on'); g.busy = false; } after?.(); }

  // ---------- подсказка действия ----------
  prompt(c) {
    const key = c ? c.key + c.main + (c.alt || '') + c.title + (c.wait ? 'w' : '') : ''; this.dot.classList.toggle('hot', !!c && c.kind !== 'seat'); if (key === this.promptKey) return; this.promptKey = key; this.pr.hidden = !c; this.useB.classList.toggle('dim', !c); if (!c) return; const kb = (a) => el('kbd', this.key(a));
    this.pT.textContent = c.title; this.pT.hidden = !c.title; this.p1.replaceChildren(kb(c.kb || 'use'), c.main); this.p1.style.opacity = c.wait ? 0.5 : ''; this.p2.hidden = !c.alt; if (c.alt) this.p2.replaceChildren(kb('alt'), c.alt);
  }

  // ---------- сообщения ----------
  toast(text, kind = '', sec = 3.6) { const last = this.toastsN[this.toastsN.length - 1]; if (last && last.text === text && last.t > 0.5) { last.t = sec; return; } const e = el('div.toast' + (kind ? '.' + kind : ''), text); this.toasts.append(e); this.toastsN.push({ e, text, t: sec + text.length * 0.02 }); while (this.toastsN.length > 3) this.toastsN.shift().e.remove(); if (kind === 'good') this.g.audio.ui('good', 0.7); }
  banner(title, sub = '', sec = 3.6) { this.bnT.textContent = title; this.bnS.textContent = sub; this.bn.classList.add('on'); this.bnTm = sec; }
  /** Облачко речи над человеком (или у двери — голос изнутри). */
  bubble(at, text, sec = 3.2, who = '') { let b = this.bubs.find((q) => q.key === at.key); if (!b) { if (this.bubs.length > 4) this.drop(this.bubs[0]); b = { key: at.key, e: el('div.bub', el('div', el('b'), el('span'))), at }; this.bubs.push(b); this.bubL.append(b.e); } b.at = at; b.t = sec; b.e.firstChild.firstChild.textContent = who; b.e.firstChild.firstChild.hidden = !who; b.e.firstChild.lastChild.textContent = text; b.see = 0; }
  drop(b) { b.e.remove(); const i = this.bubs.indexOf(b); if (i >= 0) this.bubs.splice(i, 1); }
  voice(d, text, p) { this.bubble({ key: 'd' + d.id, x: d.cx + Math.sin(d.yaw) * 0.25, y: d.y + d.h + 0.1, z: d.cz + Math.cos(d.yaw) * 0.25, wall: true }, text, 3.4, 'Голос за дверью'); if (p) this.g.audio.speak({ ...p, x: d.cx, y: d.y, z: d.cz, key: p.key, age: p.age, female: p.female }, text); }
  /** Подписи мест, когда герой осматривает окрестности. */
  setTags(L, sec = 14) { this.clearTags(); for (const t of L) { const e = el('div.bub.tag', el('div', el('span', t.name), t.sub ? el('b', t.sub) : null)); this.bubL.append(e); this.tags.push({ e, at: t }); } this.tagT = sec; }
  clearTags() { for (const t of this.tags) t.e.remove(); this.tags.length = 0; }
  put(e, at) { const c = this.g.cam, C = this.g.city, x = at.x + C.ox - c.position.x, y = at.y - c.position.y, z = at.z + C.oz - c.position.z, m = c.matrixWorldInverse.elements, vx = m[0] * x + m[4] * y + m[8] * z, vy = m[1] * x + m[5] * y + m[9] * z, vz = m[2] * x + m[6] * y + m[10] * z; if (vz > -0.2) { e.style.visibility = 'hidden'; return false; } const p = c.projectionMatrix.elements, W = this.g.canvas.clientWidth || innerWidth, H = this.g.canvas.clientHeight || innerHeight; V.x = (vx * p[0] / -vz * 0.5 + 0.5) * W; V.y = (0.5 - vy * p[5] / -vz * 0.5) * H; const on = V.x > -40 && V.x < W + 40 && V.y > -40 && V.y < H + 60; e.style.visibility = on ? 'visible' : 'hidden'; if (on) e.style.transform = `translate3d(${V.x.toFixed(1)}px,${V.y.toFixed(1)}px,0)`; return on; }

  // ---------- касания ----------
  idleStick() { const i = this.g.input, R = i.R0; this.stR = R; this.stX = i.home.x; this.stY = i.home.y; this.stO.style.width = this.stO.style.height = R * 2 + 'px'; this.stK.style.width = this.stK.style.height = R * 0.86 + 'px'; this.moveStick(this.stX, this.stY, 0, 0); }
  moveStick(x, y, dx, dy) { this.stO.style.left = x + 'px'; this.stO.style.top = y + 'px'; this.stK.style.left = x + dx * this.stR + 'px'; this.stK.style.top = y + dy * this.stR + 'px'; }
  onStick(s, on) { this.stick.classList.toggle('on', on); this.stick.classList.toggle('run', on && s.k > 1.12); if (on) this.moveStick(s.x0, s.y0, s.x, s.y); else this.moveStick(this.stX, this.stY, 0, 0); }

  /** Стрелки вместо джойстика. */
  arrows(v) { this.root.classList.toggle('arrows', v); }
  onArrows(d) { const L = this.dp.children; L[0].classList.toggle('on', d.z > 0); L[1].classList.toggle('on', d.x < 0); L[2].classList.toggle('on', d.x > 0); L[3].classList.toggle('on', d.z < 0); this.dp.classList.toggle('run', d.t > 1.1); }

  // ---------- каждый кадр ----------
  update(dt) {
    const g = this.g; for (let i = this.toastsN.length - 1; i >= 0; i--) { const t = this.toastsN[i]; t.t -= dt; if (t.t < 0.4) t.e.classList.add('out'); if (t.t <= 0) { t.e.remove(); this.toastsN.splice(i, 1); } } if (this.nT !== this.toastsN.length) { this.nT = this.toastsN.length; this.bn.style.setProperty('--nt', this.nT); }
    if (this.bnTm > 0 && (this.bnTm -= dt) <= 0) this.bn.classList.remove('on'); if (g.state !== 'play') return; const c = g.clock, p = g.player, m = Math.floor(c.min);
    if (m !== this.lastMin) { this.lastMin = m; this.hTime.textContent = hhmm(m); this.hPart.textContent = `${partOfDay(m)} · ${c.sky}`; this.dial.draw(m, c.dec); }
    this.wt = (this.wt || 0) - dt; if (this.wt <= 0) { this.wt = 0.3; const w = g.placeName(); if (w !== this.lastPlace) { this.lastPlace = w; this.hWhere.textContent = w; } const on = p.crouch; this.crB.classList.toggle('on', on); this.lampB.classList.toggle('on', g.lantern); }
    this.beltU.update(dt); if (!this.screen) this.chat.update(dt); this.compass.draw(g, dt); const T = g.law.tres, L = g.law.seen, k = L ? L + (T?.o?.id || '') : ''; if (k !== this.lawK) { this.lawK = k; this.law.hidden = !L; this.hud.classList.toggle('law', !!L); this.root.classList.toggle('law', !!L); this.law.classList.toggle('hot', L === 2); this.lawS.textContent = L === 2 ? 'Стража идёт! Уходите' : p.crouch ? 'Вас не видят' : 'Чужой дом'; this.lawB.hidden = L !== 2; this.lawM = Math.max(1, T?.hunt || 1); } if (L === 2 && T) this.lawT.style.transform = `scaleX(${sat(T.hunt / this.lawM).toFixed(3)})`; else if (L === 1) { const s = p.crouch ? 'Чужой дом · крадётесь' : 'Чужой дом'; if (T?.street) this.law.hidden = true; else if (this.lawS.textContent !== s) this.lawS.textContent = s; }
    for (let i = this.bubs.length - 1; i >= 0; i--) { const b = this.bubs[i], a = b.at; b.t -= dt; const x = a.x, z = a.z, y = a.top ?? a.y; if (b.t <= 0 || Math.hypot(x - p.x, z - p.z) > 19) { this.drop(b); continue; } if ((b.see -= dt) <= 0) { b.see = 0.25; b.ok = a.wall || p.body.clear(p.x, p.y + p.eye, p.z, x, y - 0.1, z); } if (!b.ok) { b.e.style.visibility = 'hidden'; continue; } this.put(b.e, { x, y: y + 0.22, z }); }
    if (this.tags.length) { this.tagT -= dt; if (this.tagT <= 0 || Math.hypot(p.body.vx || 0, p.body.vz || 0) > 3) this.clearTags(); else { const used = []; for (const t of this.tags) { t.e.style.opacity = sat(this.tagT); if (!this.put(t.e, t.at)) continue; let y = V.y; const x = V.x; for (const u of used) if (Math.abs(u[0] - x) < 130 && Math.abs(u[1] - y) < 40) y = u[1] - 42; used.push([x, y]); if (y !== V.y) t.e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; } } }
    if (c.skip > 0) { this.waitE.hidden = false; const s = hhmm(m); if (this.waitE.textContent !== s) this.waitE.textContent = s; } else if (!this.waitE.hidden) this.waitE.hidden = true;
  }
  fps(text) { this.fpsE.hidden = !text; if (text) this.fpsE.textContent = text; }
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
void angDiff;
