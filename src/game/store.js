// Память браузера или приложения: настройки и сохранения. Если память недоступна, игра работает, но предупреждает об этом.
import { App } from './app.js';
import { cleanKeys } from './keys.js';
import { cleanLay } from '../ui/layout.js';
import { SIZE, cleanRow } from './bag.js';
import { cleanDrops } from './drops.js';
import { cleanBoxes } from './boxes.js';
import { cleanMinds } from '../talk/mind.js';
import { cleanTasks } from './tasks.js';
import { cleanCrew } from './deeds.js';
import { cleanShops } from './trade.js';

const K = 'pyat-koron:', SLOTS = ['auto', '1', '2', '3'];
export const DEFAULTS = { q: 'auto', res: 1, shadows: true, grass: 1, view: 1, fov: 70, sens: 1, invert: false, move: 'stick', turn: 'land', bob: true, hints: true, fps: false, vAll: 0.8, vMus: 0.5, vAmb: 0.8, vFx: 0.9, day: 30, hud: 1, dim: 1, feed: 'some', lay: {}, keys: {} };
/** Свежие исходные настройки: раскладки и клавиши в них — новые объекты, а не общие. */
export const defaults = () => ({ ...DEFAULTS, lay: {}, keys: {} });
const num = (v, a, b, d) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d), str = (v, n, d = '') => (typeof v === 'string' ? v.slice(0, n) : d);

export class Store {
  constructor() { this.mem = new Map(); this.ls = null; try { const l = App.box || window.localStorage; l.setItem(K + 'test', '1'); l.removeItem(K + 'test'); this.ls = l; } catch { /* память закрыта */ } this.far = new Map(); this.onWrite = null; this.stamps = this.get('stamps') || {}; }
  get ok() { return !!this.ls; }
  get(k) { let v = this.mem.get(k); try { if (this.ls) v = this.ls.getItem(K + k); } catch { /* память закрыта */ } if (!v) return null; try { return JSON.parse(v); } catch { return null; } }
  put(k, o) { const s = JSON.stringify(o); this.mem.set(k, s); if (!this.ls) return false; try { this.ls.setItem(K + k, s); return true; } catch { return false; } }
  remove(slot) { if (this.far.has(slot)) { this.far.delete(slot); this.onWrite?.(slot); return; } this.wipe(slot); this.stamp(slot, Date.now()); this.onWrite?.(slot); }
  wipe(slot) { this.mem.delete('save:' + slot); try { this.ls?.removeItem(K + 'save:' + slot); } catch { /* память закрыта */ } }
  /** Когда ячейку меняли в последний раз: по этому решаем, чья запись новее — здешняя или из аккаунта. */
  mt(slot) { return +this.stamps[slot] || +this.slot(slot)?.at || 0; }
  stamp(slot, t) { this.stamps[slot] = t; this.put('stamps', this.stamps); }
  /** Ячейка, пришедшая из аккаунта; null — её там удалили. */
  accept(slot, d, t) { if (d) this.put('save:' + slot, d); else this.wipe(slot); this.stamp(slot, t); }
  /** Имя устройства для его автосохранения. Без памяти браузера — просто его вид. */
  device(kind) { let d = this.get('dev'); if (typeof d !== 'string' || !/^[a-z0-9]{2,12}$/.test(d)) { d = this.ls ? Math.random().toString(36).slice(2, 10).padEnd(8, 'a') : kind; this.put('dev', d); } return d; }

  settings() { const s = this.get('set') || {}, o = defaults(); for (const k in o) if (typeof s[k] === typeof o[k] && typeof o[k] !== 'object') o[k] = s[k]; o.lay = cleanLay(s.lay); o.keys = cleanKeys(s.keys); o.hud = num(o.hud, 0.6, 1.6, 1); o.dim = num(o.dim, 0.25, 1, 1); if (!['stick', 'fixed', 'arrows'].includes(o.move)) o.move = 'stick'; return o; }
  saveSettings(s) { this.put('set', s); }
  list() { const L = {}; for (const s of SLOTS) { const d = clean(this.get('save:' + s)); if (d) L[s] = d; } for (const [k, d] of this.far) L[k] = d; return L; }
  slot(s) { return s.startsWith('auto-') ? this.far.get(s) || null : clean(this.get('save:' + s)); }
  latest() { const L = this.list(); let b = null; for (const s in L) if (!b || L[s].at > b.at) b = { ...L[s], slot: s }; return b; }
  /** Не хватает места — сохраняем без картинки. */
  save(slot, d) { const ok = this.put('save:' + slot, d) || (this.ok && this.put('save:' + slot, { ...d, shot: '' })); this.stamp(slot, Date.now()); this.onWrite?.(slot); return ok; }
}

/** Проверка сохранения: файл мог прийти откуда угодно, поэтому берём только известные поля. */
export function clean(s) {
  if (!s || typeof s !== 'object' || s.game !== 'pyat-koron' || !str(s.seed, 32)) return null; const o = { v: 1, game: 'pyat-koron', seed: str(s.seed, 32), realm: Math.floor(num(s.realm, 0, 4, 0)), name: str(s.name, 24, 'Герой') || 'Герой', at: num(s.at, 0, 1e14, Date.now()), day: Math.floor(num(s.day, 0, 1e6, 0)), min: num(s.min, 0, 1439.99, 480), x: num(s.x, -12000, 12000, 0), y: num(s.y, -100, 2000, 0), z: num(s.z, -12000, 12000, 190), yaw: num(s.yaw, -1e4, 1e4, 0), pitch: num(s.pitch, -1.5, 1.5, 0), lantern: !!s.lantern, place: str(s.place, 60) };
  o.found = {}; if (s.found && typeof s.found === 'object') for (const k of Object.keys(s.found).slice(0, 400)) o.found[str(k, 24)] = num(s.found[k], 0, 2, 1) > 1 ? 2 : 1;
  o.books = Array.isArray(s.books) ? s.books.slice(0, 120).filter((b) => b && typeof b.t === 'string' && typeof b.b === 'string').map((b) => ({ t: b.t.slice(0, 90), b: b.b.slice(0, 4000) })) : [];
  const met = (l) => (Array.isArray(l) ? l.slice(0, 2000).filter((i) => Number.isInteger(i) && i >= 0) : []); o.mets = { 0: met(s.met) }; /* прежние записи знали одну страну */ if (s.mets && typeof s.mets === 'object') for (let i = 0; i < 5; i++) if (s.mets[i]) o.mets[i] = met(s.mets[i]); o.hints = {}; if (s.hints && typeof s.hints === 'object') for (const k of Object.keys(s.hints).slice(0, 40)) o.hints[str(k, 16)] = 1;
  const t = s.stats || {}; o.stats = { dist: num(t.dist, 0, 1e9, 0), time: num(t.time, 0, 1e9, 0), doors: Math.floor(num(t.doors, 0, 1e7, 0)), pets: Math.floor(num(t.pets, 0, 1e7, 0)), cat: !!t.cat, bath: Math.floor(num(t.bath, 0, 1e9, 0)), ...Object.fromEntries(['gifts', 'tasks', 'riddles', 'meals', 'slept', 'trade', 'strikes', 'song', 'horns'].filter((k) => +t[k] > 0).map((k) => [k, Math.floor(num(t[k], 0, 1e9, 0))])), lamps: (Array.isArray(t.lamps) ? t.lamps : []).filter((q) => typeof q === 'string').slice(0, 60).map((q) => str(q, 12)) };
  const l = s.law || {}, map = (m) => { const r = {}; if (m && typeof m === 'object') for (const k of Object.keys(m).slice(0, 400)) r[str(k, 24)] = num(m[k], 0, 1e10, 0); return r; }; o.law = { permits: map(l.permits), beds: map(l.beds), grudge: map(l.grudge), loss: Object.fromEntries(Object.entries(l.loss && typeof l.loss === 'object' ? l.loss : {}).slice(0, 80).map(([k, q]) => [str(k, 24), { v: num(q?.v, 0, 1e6, 0), n: num(q?.n, 0, 1e5, 0), at: num(q?.at, 0, 1e10, 0), what: str(q?.what, 12), ...(q?.by ? { by: 1 } : {}), ...(q?.told ? { told: 1 } : {}) }])), count: Math.floor(num(l.count, 0, 1e6, 0)), log: Array.isArray(l.log) ? l.log.slice(0, 40).map((q) => ({ day: num(q?.day, 0, 1e6, 0), at: str(q?.at, 8), date: str(q?.date, 40), text: str(q?.text, 160) })) : [] };
  const b = s.bag; o.bag = b && typeof b === 'object' ? { s: cleanRow(b.s, SIZE), sel: Math.floor(num(b.sel, -1, 7, -1)), coins: Math.floor(num(b.coins, 0, 9999999, 0)) } : null; const w = s.needs; o.needs = w && typeof w === 'object' ? Object.fromEntries(['hp', 'food', 'water', 'rest', 'tipsy'].map((k) => [k, num(w[k], 0, 100, k === 'tipsy' ? 0 : 80)])) : null; o.lands = {}; if (s.lands && typeof s.lands === 'object') for (let i = 0; i < 5; i++) { const q = s.lands[i]; if (q && typeof q === 'object') o.lands[i] = { drops: cleanDrops(q.drops), boxes: cleanBoxes(q.boxes), minds: cleanMinds(q.minds), tasks: cleanTasks(q.tasks), shops: cleanShops(q.shops), party: cleanCrew(q.party) }; } if (typeof s.she === 'boolean') o.she = s.she; o.rent = s.rent && Number.isInteger(s.rent.i) && Number.isFinite(+s.rent.till) ? { i: num(s.rent.i, 0, 4, 0), till: num(s.rent.till, 0, 1e10, 0) } : null;
  o.wp = s.wp && Number.isFinite(+s.wp.x) && Number.isFinite(+s.wp.z) ? { x: num(s.wp.x, -12000, 12000, 0), z: num(s.wp.z, -12000, 12000, 0), name: str(s.wp.name, 60) } : null; o.shot = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{20,60000}$/.test(s.shot || '') ? s.shot : ''; return o;
}
