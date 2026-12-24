import * as THREE from 'three';
import { Geom } from '../engine/geom.js';
import { inside } from '../world/city/furniture.js';
import { RNG, hashStr, hash01 } from '../core/rng.js';
import { ITEMS } from './items.js';
import { modelOf } from './models.js';
import { cleanStack } from './bag.js';
import { CELLS, loot } from './loot.js';
import { smooth } from '../core/math.js';

// Сундуки, шкафы, буфеты, ящики, бочки и мешки. Открыть можно любое, но чужое остаётся чужим.
// Крышка — кусок общей модели дома: пока сундук открыт, она живёт отдельно и поворачивается на петлях.

const NAME = { chest: ['Сундук', 'Чужой сундук'], wardrobe: ['Шкаф', 'Чужой шкаф'], cupboard: ['Буфет', 'Чужой буфет'], crate: ['Ящик', 'Чужой ящик'], barrel: ['Бочка', 'Чужая бочка'], sack: ['Мешок', 'Чужой мешок'] };
const SOUND = { chest: ['chest', 'chestX'], wardrobe: ['door', 'shut'], cupboard: ['chest', 'chestX'], crate: ['chest', 'chestX'], barrel: ['thud', 'thud'], sack: ['cloth', 'cloth'] };
const WEEK = 7, WATCH = ['Э-э, это моё! Отойди от чужого добра.', 'Что тебе там понадобилось?', 'Я всё вижу. Закрой, пожалуйста.', 'Чужое не трогай, хорошо?', 'Потерял что-нибудь? Тогда не ищи у нас.'], CRY = ['Вор! Держите вора!', 'Ах ты… Стража! Меня грабят!', 'Положи на место! Стража!', 'Люди добрые, посреди дня обирают!'];

export class Boxes {
  constructor(g) { this.g = g; this.saved = {}; this.cur = null; }
  id(a) { return this.g.law.key(a.o) + ':' + a.n; }
  /** Первый сундук трактира — для вещей постояльцев: тут хранит своё и герой. */
  mine(a) { if (a.o.house?.id !== 'tavern' && a.o.id !== 'tavern') return false; const L = this.g.city.rooms.live.get(a.o); return !!L && L.boxes.findIndex((b) => b.kind === 'chest') === a.n; }
  name(a) { const q = a.box.title || NAME[a.box.kind]; return this.mine(a) ? 'Сундук для постояльцев' : q[1]; }
  /** Содержимое: сохранённое, если герой его менял, иначе — по расчёту на эту неделю. */
  list(a) {
    const g = this.g, id = this.id(a), day = g.clock.day, s = this.saved[id], n = CELLS[a.box.kind], own = this.mine(a); if (s && (own || day - s.d < WEEK)) return s.s; if (s) delete this.saved[id]; if (own) return Array(n).fill(null); const h = a.o.house, week = Math.floor((day + hashStr(id) % WEEK) / WEEK), all = g.people.list;
    return loot(a.box.kind, { trade: h?.trade || '', rich: h?.rich ?? 0.5, up: h ? a.y - (h.y ?? a.o.y0) > 2.4 : false, folk: h ? all.filter((p) => p.house === h) : [], land: g.realm.i, id: h?.id || a.o.id, all }, new RNG(`${g.geo.seedStr}|${id}|${week}`));
  }
  /** Открыть: сперва откидывается крышка, потом видно вещи. */
  open(a) {
    const g = this.g; if (this.cur || g.busy) return; const L = g.city.rooms.live.get(a.o); if (!L) return; const b = a.box, geo = L.mesh.geometry, ix = geo.index, A = ix.array, G = g.city.group, mat = L.mesh.material, C = { a, L, lids: [], extra: [], cuts: [], k: 0, to: 1, wait: 0.12, B: new THREE.Matrix4().set(b.m[0], b.m[3], b.m[6], b.m[9], b.m[1], b.m[4], b.m[7], b.m[10], b.m[2], b.m[5], b.m[8], b.m[11], 0, 0, 0, 1), list: this.list(a) }; C.I = C.B.clone().invert();
    const cut = ([i, j]) => { const c = A.slice(i, j); C.cuts.push([i, c]); A.fill(A[i], i, j); ix.addUpdateRange(i, j - i); ix.needsUpdate = true; return c; }, mesh = (q, m = mat) => { const e = new THREE.Mesh(q, m); e.matrixAutoUpdate = false; e.frustumCulled = false; e.castShadow = false; G.add(e); return e; };
    const inL = b.lid.map(() => new Geom(64)), body = new Geom(512); for (const q of [body, ...inL]) q.dry = 127; const P = b.lid.length ? inside(body, b, inL) : []; if (b.hide) cut(b.hide); b.lid.forEach(([r, h, ax, ang], k) => { const q = new THREE.BufferGeometry(); for (const n in geo.attributes) q.setAttribute(n, geo.attributes[n]); q.setIndex(new THREE.BufferAttribute(cut(r), 1)); const M = [mesh(q)]; if (inL[k].ni) M.push(mesh(inL[k].build())); C.lids.push({ M, h, ax, ang }); }); if (body.ni) C.extra.push(mesh(body.build()));
    let k = 0; for (const s of C.list) { if (!s || k >= P.length) continue; const m = mesh(modelOf(s.id, false, s.c || 0)), p = P[k++], I = ITEMS[s.id], B = m.geometry.boundingBox, w = Math.max(B.max.x - B.min.x, B.max.y - B.min.y, B.max.z - B.min.z), lim = b.kind === 'wardrobe' ? 0.42 : b.kind === 'chest' ? 0.3 : 0.26, q = Math.min(1, lim / w), M = new THREE.Matrix4().makeTranslation(p[0], p[1] - (I?.long ? -0.02 : B.min.y * q), p[2]), R = new THREE.Matrix4().makeRotationY(hash01(k, a.n, 3) * 1.2 - 0.6 + (I?.long ? Math.PI / 2 : 0)), T = I?.long ? new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.06).premultiply(new THREE.Matrix4().makeTranslation(0, 0.012, -0.16)) : new THREE.Matrix4(); m.matrix.copy(C.B).multiply(M).multiply(R).multiply(T).multiply(new THREE.Matrix4().makeScale(q, q, q)); m.matrixWorldNeedsUpdate = true; C.extra.push(m); }
    this.cur = C; this.pose(); g.audio.at(SOUND[b.kind][0], a.x, a.y, a.z, 1); g.hand.stop(); g.hints.did('box');
    if (!this.mine(a)) { const w = g.law.witness(8, a.o); C.by = w; if (w) { g.people.say(w, WATCH[(w.key + g.clock.day) % WATCH.length], 3.5); w.talkT = Math.max(w.talkT || 0, 4); g.minds?.event(w, 'peek', { o: a.o }); } }
  }
  pose() { const C = this.cur; if (!C) return; const e = smooth(0, 1, C.k), M = new THREE.Matrix4(), T = new THREE.Matrix4(); for (const l of C.lids) { const a = l.ang * e, [x, y, z] = l.h; M.makeTranslation(x, y, z).multiply(l.ax === 'x' ? T.makeRotationX(a) : T.makeRotationY(a)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z)).premultiply(C.B).multiply(C.I); for (const m of l.M) { m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; } } }
  update(dt) {
    const C = this.cur; if (!C) return; if (!this.g.city.rooms.live.has(C.a.o)) { this.clear(true); return; } if (C.k !== C.to) { C.k = Math.max(0, Math.min(1, C.k + (C.to > C.k ? dt / 0.48 : -dt / 0.34))); this.pose(); if (C.k === 0) { this.clear(); return; } } else if (C.to === 1 && !C.shown && (C.wait -= dt) <= 0) { C.shown = true; this.show(); }
  }
  /** Окно с вещами. */
  show() {
    const g = this.g, C = this.cur, a = C.a, own = this.mine(a), key = g.law.key(a.o), by = C.by, L = C.list, W = a.o.house?.title || a.o.title || ''; let hot = false; const alien = (s) => !own && !s.m;
    g.ui.open('bag', { box: { title: this.name(a), name: 'Внутри', who: W, L, hint: L.some(Boolean) ? 'Нажмите на вещь или тяните её' : 'Здесь пусто', note: own ? 'Комната для гостей. Хозяин присмотрит за вашими вещами.' : by ? `${by.name} видит вас. Возьмёте чужое — позовёт стражу.` : 'Никто не видит. Но пропажу хозяева заметят.', bad: !!by, verb: (s) => (alien(s) ? 'Украсть' : 'Взять'),
      take: (s) => { const q = { ...s }; if (q.m) delete q.m; else if (!own && q.id !== 'coins') q.w = key; return q; }, enter: (s) => { const q = { ...s }; if (own) return q; if (q.w === key) delete q.w; else q.m = 1; return q; },
      took: (s, n) => { if (!alien(s)) return; g.law.theft(a.o, s, n, by); if (by) hot = true; }, gave: (s, n) => { if (!own && s.w === key) g.law.returned(a.o, s, n); }, stop: () => hot, changed: () => { this.saved[this.id(a)] = { d: g.clock.day, s: L }; },
      onClose: () => { if (this.cur) { this.cur.to = 0; g.audio.ui(SOUND[a.box.kind][1], 0.7); } if (hot) { g.people.say(by, CRY[(by.key + L.length) % CRY.length], 4); by.talkT = 5; g.law.alarm(a.o, 22, by, true); } g.dirtySince = (g.dirtySince || 0) + 5; } } });
  }
  /** Вернуть крышку на место в общей модели. */
  clear(gone) { const C = this.cur; if (!C) return; const G = this.g.city.group; for (const l of C.lids) for (const m of l.M) { G.remove(m); m.geometry.setIndex(null); if (m !== l.M[0]) m.geometry.dispose(); } for (const m of C.extra) { G.remove(m); if (m === C.extra[0]) m.geometry.dispose(); } if (!gone) { const ix = C.L.mesh.geometry.index; for (const [i, c] of C.cuts) { ix.array.set(c, i); ix.addUpdateRange(i, c.length); } ix.needsUpdate = true; } this.cur = null; }
  data() { const o = {}; for (const id in this.saved) { const s = this.saved[id]; if (this.g.clock.day - s.d < WEEK || s.s.some((q) => q)) o[id] = s; } return o; }
  load(d) { this.clear(true); this.saved = d || {}; }
}
export const cleanBoxes = (d) => { const o = {}; if (d && typeof d === 'object') for (const id of Object.keys(d).slice(0, 600)) { const s = d[id]; if (!/^[a-z0-9:_-]{2,24}$/i.test(id) || !Array.isArray(s?.s)) continue; o[id] = { d: Math.max(0, Math.floor(+s.d) || 0), s: s.s.slice(0, 16).map((q) => { const c = cleanStack(q); if (c && q.m) c.m = 1; return c; }) }; } return o; };
