import { World } from './world.js';

// Ум игры. Работает внутри игры на C++ (cpp/src/mind.cpp): она зовёт five.<имя>(данные) и получает ответ. Ни картинки, ни звука здесь нет — только люди, их решения и слова.
// Почти каждый ответ — { r: ответ, o: [поручения телу] }: сказать, показать надпись, открыть дверь, отдать вещь (см. cpp/src/soul.cpp).

const g = new World(), NOBLE = new Set(['king', 'queen', 'prince', 'princess', 'court', 'mayor']), rich = (p) => (NOBLE.has(p.job) || (p.rich > 0.8 && ['merchant', 'jeweler', 'spicer'].includes(p.trade)) ? 3 : p.rich > 0.62 ? 2 : p.rich > 0.28 ? 1 : 0);
/** Во что одет: ремесло, понятное портному. */
const COOK = new Set(['baker', 'butcher', 'potter', 'brewer', 'chandler']), SMITH = new Set(['smith', 'bladesmith', 'armorer', 'coppersmith']), HAUL = new Set(['laborer', 'mason', 'carter', 'cameleer', 'sailor']), SEA = new Set(['fisher', 'netmaker', 'sailor']), FIELD = new Set(['farmer', 'gardener', 'forester', 'wildherb', 'beekeeper']);
const WILD = { logger: 'haul', collier: 'haul', caravan: 'haul', smuggler: 'fisher', salter: 'cook', beeman: 'farmer', homely: 'spouse', helper: 'farmer', groom: 'haul', watchman: 'haul', healer: 'shop', guest: 'shop', player: 'bard', painter: 'shop' };
const look = (p) => { const t = p.trade || (p.job === 'spouse' ? '' : p.house?.trade) || ''; if (['child', 'teen', 'spouse'].includes(p.job)) return p.job === 'spouse' ? 'spouse' : 'child'; if (SMITH.has(t)) return 'smith'; if (t === 'miner') return 'miner'; if (SEA.has(t)) return 'fisher'; if (['shop', 'post', 'haul'].includes(p.job)) return COOK.has(t) ? 'cook' : HAUL.has(t) ? 'haul' : FIELD.has(t) ? 'farmer' : t === 'miller' ? 'miller' : 'shop'; if (p.job === 'clerk') return 'teacher'; return WILD[p.job] || p.job; };
/** Те, кого в столице не встретишь: на кого похожи одеждой. */

/** Что держит в руках за работой. */
const TOOL = { nils: 'lantern', logger: 'axe', collier: 'shovel', hunter: 'knife', forester: 'knife', salter: 'ladle', shepherd: 'knife', smuggler: 'knife', hermit: 'knife', beekeeper: 'knife', groom: 'hammer',  carpenter: 'saw', shipwright: 'saw', cooper: 'mallet', mason: 'mallet', carver: 'mallet', bowyer: 'knife', fletcher: 'knife', smith: 'sledge', bladesmith: 'sledge', armorer: 'sledge', coppersmith: 'sledge', jeweler: 'hammer', cobbler: 'hammer', baker: 'ladle', brewer: 'ladle', chandler: 'ladle', dyer: 'cloth', perfumer: 'ladle', healer: 'ladle', herbalist: 'ladle', wildherb: 'ladle', innkeeper: 'ladle', cook: 'ladle', butcher: 'knife', furrier: 'knife', trapper: 'knife', netmaker: 'knife', tailor: 'cloth', weaver: 'cloth', rugmaker: 'cloth', washer: 'cloth', scribe: 'quill', painter: 'quill', banker: 'quill', astronomer: 'quill', teacher: 'book', skald: 'book', priest: 'book' };

const five = {
  raw: null,
  /** Место построено: кто здесь живёт. */
  town(w) { const F = g.town(w).F; return F.list.map((p) => ({ n: p.name || '', full: F.fullTitle(p), t: F.title(p), f: p.female ? 1 : 0, age: p.age, job: p.job, look: look(p), tool: TOOL[p.g] || TOOL[p.trade] || TOOL[p.job], guise: p.own?.guise, g: p.guild, rich: rich(p), key: p.key, v: p.v, side: p.side, k: p.k, night: p.night ? 1 : 0, first: p.first ? 1 : 0, home: p.home.k === 'slot' ? -1 : p.home.i, cot: p.cot, met: p.met ? 1 : 0, fix: p.fix ? [p.fix.x, p.fix.y, p.fix.z, p.fix.yaw, p.fix.act || 'stand', p.fix.low ? 1 : 0] : undefined })); },
  gone(id) { g.gone(id); },
  /** Что все решили делать в этот день. */
  day({ id, day, len, cold }) { const F = g.places_.get(id)?.F; if (!F) return null; F.len = len || 30; F.cold = cold || 0; return F.planDay(day); },
};

const man = (i) => g.people?.list[i], C = () => g.ui.chat, W = () => g.win;
/** Вызовы, на которые нужен ответ и поручения. */
const calls = {
  tick: (dt) => { g.tick(dt); }, dark: (n) => g.dark(n), light: (n) => g.light(n), who: (i) => g.who(i),
  // разговор
  talk: (i) => { const p = man(i); if (p) C().start(p); }, call: () => C().call(), say: (t) => C().send(t), whom: (i) => C().pick(i), near: () => C().menu(), bye: () => C().close(), goods: (i) => { const p = man(i); if (p) g.trade.open(p); },
  // вещи
  bag: () => (W().on ? W().close() : W().open()), tap: ([r, i, q]) => W().tap([r, i], q), twice: ([r, i]) => W().twice([r, i]), drag: ([a, i, b, j]) => W().move([a, i], [b, j]), press: (id) => W().press(id), shut: () => W().close(), select: (i) => g.select(i), wheel: (d) => g.wheel(d), swap: ([a, b]) => { if (g.bag.move(a, b)) g.audio.ui('item', 0.6); }, use: () => g.use(), used: ([k, i, id]) => g.used(k, i, id), put: (a) => g.put(a), pick: (id) => g.pick(id), box: (a) => g.box(a), boxShow: () => g.boxShow(),
  // двери, сон, вода
  knock: (d) => { if (g.now) g.law.knock(g.door(d)); }, breakIn: (d) => { if (g.now) g.law.breakIn(g.door(d)); }, lie: () => g.lie(), rest: (k) => g.journal.rest(k), chose: ([k, m]) => g.chose(k, m), gate: (id) => g.askGate(id), drink: (f) => g.drink(f), bathe: (s) => g.bathe(s), noise: (k) => g.noise(k), fell: (h) => g.fell(h), read: (L) => g.read(L), door: () => { g.stats.doors++; },
  // просьбы, журнал, метка
  errand: ([i, e]) => g.deeds.on(i, e), journal: (t) => g.journal.open(t), mark: (w) => { g.waypoint = w; }, found: () => g.found, set: (s) => { Object.assign(g.set, s); },
  // гильдия, дары леса, дела на местах
  gact: (a) => { const v = g.guild.act(a); if (v) g.out.push(['gwin', v]); }, gdo: (a) => { g.out.push(['gwin', g.guild.press(a)]); }, spot: (id) => { if (String(id).startsWith('snare:')) g.forage.spot(id.slice(6)); else g.guild.spot(String(id)); }, cat: (e) => g.guild.cat(e), unload: () => g.guild.unload(), forage: (a) => g.forage.take(a), fish: (a) => g.forage.fish(a), snare: (a) => g.forage.set(a),
  // жизнь
  life: ({ name, she }) => { g.fresh(); if (g.now) { const id = g.at; g.now = null; g.at = -1; g.enter(id); } g.name = String(name || '').slice(0, 24); g.she = she === undefined || she === null ? undefined : !!she; }, load: (d) => g.load(d), pack: () => JSON.stringify(g.pack()),
  // проверка поручений из сценария прогулки: само по себе в игре не вызывается
  trial: ([k, i, v, o]) => { const p = man(i); if (k === 'ask' && p) g.deeds.set(p, v, { until: g.clock.abs + 540, T: 9, ...o }); else if (k === 'chase' && p) g.deeds.chase(p); else if (k === 'go' && p) g.deeds.run([{ t: v, ...o }], p); else if (k === 'coins') g.bag.gain(v); return g.deeds.L.map((q) => `${q.name}: ${q.ask?.k ?? '-'} ${Math.round(q.d * 10) / 10} м`); },
};
for (const k in calls) five[k] = (a) => { if (five.raw) { g.see(new Float32Array(five.raw)); five.raw = null; } const r = calls[k](a); return { r: r ?? null, o: g.flush() }; };
globalThis.five = five; globalThis.probe?.(g); /* проверкам из tools/ виден весь ум, игре — только five */
