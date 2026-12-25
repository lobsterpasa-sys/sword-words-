import { clamp } from '../core/math.js';
import { App } from './app.js';
import { bind } from './keys.js';

// Ввод: клавиатура и мышь, касания, геймпад. Игре отдаёт одно и то же: куда идти, куда смотреть, что нажато.
// Клавиши читаются по расположению (code), поэтому русская раскладка не мешает. Какая за что отвечает — в keys.js.

const MOVE = { fwd: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] };

/** Палец или перо; мышь — отдельно. Некоторые телефоны не называют вид указателя вовсе. */
const finger = (e) => e.pointerType !== 'mouse' && (e.pointerType !== '' || navigator.maxTouchPoints > 0);

export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.down = new Set(); this.hits = new Set(); this.dx = 0; this.dy = 0; this.mx = 0; this.mz = 0; this.run = false;
    this.active = false;            // идёт ли игра (иначе ввод уходит в меню)
    this.touch = App.on || matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; this.locked = false; this.noLock = false; this.lockFails = 0; this.lockEnd = -9e9; this.drag = null; this.sens = 1; this.invert = false; this.autoRun = false; this.K = bind(); this.wheel = 0; this.whA = 0;
    this.R0 = 56; this.home = { x: 90, y: 300 }; this.fixed = false; // радиус джойстика, где он стоит и остаётся ли на месте
    // касания: номер пальца может быть любым числом, поэтому «занято» хранится отдельно
    this.stick = { on: false, id: 0, x0: 0, y0: 0, x: 0, y: 0, k: 0 }; this.lookT = { on: false, id: 0, x: 0, y: 0, t: 0, moved: 0 }; this.dpad = { on: false, id: 0, x: 0, z: 0, t: 0 }; this.arrows = false; this.stat = { n: 0, cut: 0, last: [] }; this.onCut = null; this.onArrows = null; this.onTouchMode = null; this.onStick = null; this.onTap = null; this.onLockLost = null; this.pad = { a: 0, prev: [] };
    const on = (t, e, f, o) => t.addEventListener(e, f, o);
    on(window, 'keydown', (e) => {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.code !== 'Escape') return;
      const a = this.K.map[e.code]; if (this.active && a) { if (!(e.ctrlKey || e.metaKey || e.altKey)) e.preventDefault(); }
      if (e.repeat) return; this.setTouch(false); this.down.add(e.code); if (a && this.active) this.hits.add(a); // пока открыто меню, клавиши принадлежат ему
    });
    on(window, 'keyup', (e) => this.down.delete(e.code));
    on(window, 'blur', () => { this.down.clear(); this.drag = null; }); // пальцы на экране остаются: окно теряет фокус и посреди касания
    on(document, 'pointerlockchange', () => { const l = document.pointerLockElement === canvas; if (l) { this.lockFails = 0; this.noLock = false; } else if (this.locked) this.lockEnd = performance.now(); const lost = this.locked && !l && this.active; this.locked = l; if (lost) this.onLockLost?.(); });
    on(document, 'pointerlockerror', () => this.lockFail());
    // мышь
    on(canvas, 'pointerdown', (e) => {
      if (finger(e)) return this.tStart(e); if (!this.active) return; this.setTouch(false);
      if (!this.locked && e.button === 0) { this.lock(); this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0, t: e.timeStamp }; try { canvas.setPointerCapture(e.pointerId); } catch { /* указатель уже отпущен */ } }
    });
    // кнопки мыши — такие же клавиши: Mouse0, Mouse1, Mouse2. Левая без захвата занята поворотом взгляда
    on(canvas, 'mousedown', (e) => { if (!this.active || this.touch || (!this.locked && e.button === 0)) return; e.preventDefault(); const k = 'Mouse' + e.button, a = this.K.map[k]; this.down.add(k); if (a) this.hits.add(a); });
    on(window, 'mouseup', (e) => this.down.delete('Mouse' + e.button));
    on(canvas, 'wheel', (e) => { if (!this.active) return; e.preventDefault(); this.whA += e.deltaMode ? e.deltaY * 33 : e.deltaY; if (Math.abs(this.whA) >= 50) { this.wheel += Math.sign(this.whA); this.whA = 0; } }, { passive: false });
    on(window, 'pointermove', (e) => {
      if (finger(e)) return this.tMove(e); if (!this.active) return;
      if (this.locked) { const k = 0.0021 * this.sens, X = clamp(e.movementX || 0, -300, 300), Y = clamp(e.movementY || 0, -300, 300); this.dx -= X * k; this.dy -= Y * k * (this.invert ? -1 : 1); } else if (this.drag && e.pointerId === this.drag.id) { const k = 0.0042 * this.sens; this.dx -= (e.clientX - this.drag.x) * k; this.dy -= (e.clientY - this.drag.y) * k * (this.invert ? -1 : 1); this.drag.m += Math.abs(e.clientX - this.drag.x) + Math.abs(e.clientY - this.drag.y); this.drag.x = e.clientX; this.drag.y = e.clientY; }
    });
    on(window, 'pointerup', (e) => { if (finger(e)) return this.tEnd(e); const d = this.drag; this.drag = null; if (d && this.noLock && this.active && e.button === 0 && d.m < 6 && e.timeStamp - d.t < 340) this.onTap?.(e.clientX, e.clientY); });
    on(window, 'pointercancel', (e) => { if (finger(e)) this.tCut(e); this.drag = null; });
    on(canvas, 'contextmenu', (e) => e.preventDefault());
    // Safari без этого увеличивает страницу. На Android такие обработчики вредны: пока игра занята кадром,
    // браузер ждёт ответа и отменяет касание — джойстик «отпускается» сам. Там хватает touch-action: none.
    if ('ongesturestart' in window || 'GestureEvent' in window) for (const t of ['touchstart', 'touchmove', 'touchend']) on(canvas, t, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    on(document, 'gesturestart', (e) => e.preventDefault());
  }
  setTouch(v) { if (this.touch === v) return; this.touch = v; this.onTouchMode?.(v); }
  /** Захват мыши. Сразу после Esc браузер ненадолго его запрещает, поэтому один отказ ещё ничего не значит. */
  lock() { if (this.locked) return; if (!this.canvas.requestPointerLock) { this.noLock = true; return; } try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => this.lockFail()); } catch { this.lockFail(); } }
  lockFail() { const t = performance.now(); if (t - this.lockEnd < 1800 || t - (this.failT || -9e9) < 60) return; this.failT = t; if (++this.lockFails > 1) this.noLock = true; }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  setKeys(own) { this.K = bind(own); this.down.clear(); }
  /** Зажато ли действие. */
  held(a) { for (const k of this.down) if (this.K.map[k] === a) return true; return false; }
  release() { this.down.clear(); this.hits.clear(); this.wheel = 0; this.drag = null; this.lift(); this.dx = this.dy = 0; }
  /** Забыть все касания. */
  lift() { const s = this.stick, d = this.dpad; s.on = false; s.x = s.y = s.k = 0; this.lookT.on = false; d.on = false; d.x = d.z = d.t = 0; this.onStick?.(s, false); this.onArrows?.(d); }
  setActive(v) { this.active = v; if (!v) { this.release(); this.unlock(); } }

  // ---------- касания: на стороне джойстика — ходьба, на другой — взгляд ----------
  tStart(e) {
    this.setTouch(true); if (!this.active) return; this.stat.n++; if (e.isPrimary && (this.stick.on || this.lookT.on || this.dpad.on)) this.lift(); // первый палец на экране: конец прошлых касаний потерялся
    const s = this.stick, l = this.lookT, R = this.R0, h = this.home, W = innerWidth, left = h.x < W / 2, near = Math.hypot(e.clientX - h.x, e.clientY - h.y) < R * 1.7; if (!s.on && !this.arrows && (near || (!this.fixed && (left ? e.clientX < W * 0.42 : e.clientX > W * 0.58)))) {
      const pad = R * 0.95; s.on = true; s.id = e.pointerId; s.t = e.timeStamp; s.x0 = this.fixed ? h.x : left ? clamp(e.clientX, pad, W * 0.5) : clamp(e.clientX, W * 0.5, W - pad); s.y0 = this.fixed ? h.y : clamp(e.clientY, pad, innerHeight - pad); s.x = s.y = s.k = 0; this.onStick?.(s, true); if (this.fixed) this.tMove(e);
    } else if (!l.on) { l.on = true; l.id = e.pointerId; l.x = e.clientX; l.y = e.clientY; l.moved = 0; l.t = e.timeStamp; }
  }
  tMove(e) {
    const s = this.stick, l = this.lookT;
    if (s.on && e.pointerId === s.id) { const R = this.R0; let x = (e.clientX - s.x0) / R, y = (e.clientY - s.y0) / R; const d = Math.hypot(x, y); if (d > 1.35 && !this.fixed) { const q = (d - 1.35) * R; s.x0 += x / d * q; s.y0 += y / d * q; } if (d > 1) { x /= d; y /= d; } s.x = x; s.y = y; s.k = d; this.onStick?.(s, true); } else if (l.on && e.pointerId === l.id) {
      const dx = e.clientX - l.x, dy = e.clientY - l.y, v = Math.hypot(dx, dy), k = 0.0052 * this.sens * (1 + Math.min(v, 40) * 0.012); l.x = e.clientX; l.y = e.clientY; l.moved += v; this.dx -= dx * k; this.dy -= dy * k * 0.85 * (this.invert ? -1 : 1);
    }
  }
  tEnd(e, cut) {
    const s = this.stick, l = this.lookT; if (s.on && e.pointerId === s.id) { s.on = false; s.x = s.y = s.k = 0; this.onStick?.(s, false); if (!cut) this.mark(0); }
    if (l.on && e.pointerId === l.id) { l.on = false; if (!cut) this.mark(0); if (!cut && l.moved < 11 && e.timeStamp - l.t < 340) this.onTap?.(e.clientX, e.clientY); }
  }
  /** Касание оборвано: окно вокруг игры забрало жест себе. Если так раз за разом, игра предложит кнопки-стрелки. */
  tCut(e) { const s = this.stick, l = this.lookT, mine = (s.on && e.pointerId === s.id) || (l.on && e.pointerId === l.id); this.tEnd(e, true); if (!mine) return; this.stat.cut++; this.mark(1); }
  mark(v) { const L = this.stat.last; L.push(v); if (L.length > 6) L.shift(); if (v && L.length > 3 && L.reduce((a, b) => a + b) > 3) { L.length = 0; this.onCut?.(); } }
  /** Стрелки на экране: палец можно держать на месте или переводить с кнопки на кнопку. x — поворот, z — шаг. */
  arrow(e, box) {
    const d = this.dpad, t = e.type; if (t === 'pointerdown') { this.setTouch(true); d.on = true; d.id = e.pointerId; d.t = 0; } else if (!d.on || e.pointerId !== d.id) return; if (t === 'pointerup' || t === 'pointercancel') { d.on = false; d.x = d.z = d.t = 0; this.onArrows?.(d); return; }
    const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, k = 0.24; d.x = Math.abs(x) > k && Math.abs(x) > Math.abs(y) * 0.45 ? Math.sign(x) : 0; d.z = Math.abs(y) > k && Math.abs(y) > Math.abs(x) * 0.45 ? -Math.sign(y) : 0; this.onArrows?.(d);
  }

  gamepad(dt) {
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p && p.connected && p.axes.length >= 4) : null; if (!g) return null;
    const dz = (v) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84), ax = g.axes.map(dz), b = g.buttons.map((q) => q.pressed), hit = (i) => b[i] && !this.pad.prev[i];
    const used = b.some((v) => v) || ax.some((v, i) => v && Math.abs(v - (this.pad.ax?.[i] ?? v)) > 0.02); this.pad.ax = ax; if (this.stick.on || this.lookT.on || this.dpad.on) return null; if (used) { this.setTouch(false); this.pad.live = true; } // датчики телефона иногда выдают себя за геймпад: ждём настоящего движения
    if (this.touch || !this.pad.live) return null;
    if (!this.active) { this.padMenu(ax, b, hit, dt); this.pad.prev = b; return null; } // открыто меню: крестовина выбирает, A нажимает
    if (hit(0)) this.hits.add('jump'); if (hit(2)) this.hits.add('use'); if (hit(1)) this.hits.add('crouch'); if (hit(3)) this.hits.add('pad'); if (hit(4)) this.wheel--; if (hit(5)) this.wheel++; if (hit(11)) this.hits.add('lantern'); if (hit(14)) this.hits.add('bag'); if (hit(15)) this.hits.add('chat'); if (hit(8)) this.hits.add('map'); if (hit(9)) this.hits.add('menu'); if (hit(12)) this.hits.add('journal'); if (hit(13)) this.hits.add('wait');
    if (hit(10)) this.autoRun = !this.autoRun; this.pad.prev = b; this.dx -= ax[2] * Math.abs(ax[2]) * 3.1 * this.sens * dt; this.dy -= ax[3] * Math.abs(ax[3]) * 2.2 * this.sens * dt * (this.invert ? -1 : 1); return { x: ax[0], z: -ax[1], run: b[7] || this.autoRun, zoom: b[6] };
  }
  padMenu(ax, b, hit, dt) {
    const p = this.pad, x = (b[15] ? 1 : 0) - (b[14] ? 1 : 0), y = (b[13] ? 1 : 0) - (b[12] ? 1 : 0), sx = Math.abs(ax[0]) > 0.5 ? Math.sign(ax[0]) : 0, sy = Math.abs(ax[1]) > 0.5 ? Math.sign(ax[1]) : 0;
    const dx = x || sx, dz = y || (dx ? 0 : sy), key = dx * 3 + dz, step = key && (key !== p.key || (p.rep -= dt) < 0); if (key !== p.key) p.rep = 0.42; else if (step) p.rep = 0.13; p.key = key;
    this.onPad?.({ x: step ? dx : 0, y: step ? dz : 0, ok: hit(0), back: hit(1) || hit(9), panX: ax[0] + ax[2], panY: ax[1] + ax[3], stick: !!(sx || sy), zoom: (b[7] || b[5] ? 1 : 0) - (b[6] || b[4] ? 1 : 0), dt });
  }
  /** Собрать движение за кадр. */
  poll(dt) {
    let x = 0, z = 0, run = false, zoom = false; for (const k of this.down) { const a = this.K.map[k], m = MOVE[a]; if (m) { x += m[0]; z += m[1]; } else if (a === 'run') run = true; else if (a === 'zoom') zoom = true; } const L = Math.hypot(x, z); if (L > 1) { x /= L; z /= L; }
    const D = this.dpad; if (D.on) { D.t = D.z > 0 ? D.t + dt : 0; z += D.z; this.dx -= D.x * 1.9 * this.sens * dt; if (D.t > 1.1) run = true; }
    const s = this.stick; if (s.on) { const d = Math.hypot(s.x, s.y); if (d > 0.14) { const q = (d - 0.14) / 0.86 / d; x += s.x * q; z -= s.y * q; if (s.k > 1.12) run = true; } }
    const g = this.gamepad(dt); if (g) { x += g.x; z += g.z; run = run || g.run; zoom = zoom || g.zoom; } const M = Math.hypot(x, z); if (M > 1) { x /= M; z /= M; }
    if (!this.active) { x = z = 0; run = zoom = false; this.dx = this.dy = 0; } this.mx = x; this.mz = z; this.run = run; this.looking = zoom;
  }
  hit(a) { if (this.hits.has(a)) { this.hits.delete(a); return true; } return false; }
  end() { this.hits.clear(); this.dx = 0; this.dy = 0; this.wheel = 0; }
}
