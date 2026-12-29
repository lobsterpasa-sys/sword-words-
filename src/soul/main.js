import { Folk } from './folk.js';

// Ум игры. Работает внутри игры на C++ (cpp/src/mind.cpp): она зовёт five.<имя>(данные) и получает ответ. Ни картинки, ни звука здесь нет — только люди, их решения и слова.

const places = new Map(), NOBLE = new Set(['king', 'queen', 'prince', 'princess', 'court', 'mayor']), rich = (p) => (NOBLE.has(p.job) || (p.rich > 0.8 && ['merchant', 'jeweler', 'spicer'].includes(p.trade)) ? 3 : p.rich > 0.62 ? 2 : p.rich > 0.28 ? 1 : 0);
/** Во что одет: ремесло, понятное портному. */
const COOK = new Set(['baker', 'butcher', 'potter', 'brewer', 'chandler']), SMITH = new Set(['smith', 'bladesmith', 'armorer', 'coppersmith']), HAUL = new Set(['laborer', 'mason', 'carter', 'cameleer', 'sailor']), SEA = new Set(['fisher', 'netmaker', 'sailor']), FIELD = new Set(['farmer', 'gardener', 'forester', 'wildherb', 'beekeeper']);
const look = (p) => { const t = p.trade || (p.job === 'spouse' ? '' : p.house?.trade) || ''; if (['child', 'teen', 'spouse'].includes(p.job)) return p.job === 'spouse' ? 'spouse' : 'child'; if (SMITH.has(t)) return 'smith'; if (t === 'miner') return 'miner'; if (SEA.has(t)) return 'fisher'; if (['shop', 'post', 'haul'].includes(p.job)) return COOK.has(t) ? 'cook' : HAUL.has(t) ? 'haul' : FIELD.has(t) ? 'farmer' : t === 'miller' ? 'miller' : 'shop'; if (p.job === 'clerk') return 'teacher'; return p.job; };

/** Что держит в руках за работой. */
const TOOL = { carpenter: 'saw', shipwright: 'saw', cooper: 'mallet', mason: 'mallet', carver: 'mallet', bowyer: 'knife', fletcher: 'knife', smith: 'sledge', bladesmith: 'sledge', armorer: 'sledge', coppersmith: 'sledge', jeweler: 'hammer', cobbler: 'hammer', baker: 'ladle', brewer: 'ladle', chandler: 'ladle', dyer: 'cloth', perfumer: 'ladle', healer: 'ladle', herbalist: 'ladle', wildherb: 'ladle', innkeeper: 'ladle', cook: 'ladle', butcher: 'knife', furrier: 'knife', trapper: 'knife', netmaker: 'knife', tailor: 'cloth', weaver: 'cloth', rugmaker: 'cloth', washer: 'cloth', scribe: 'quill', painter: 'quill', banker: 'quill', astronomer: 'quill', teacher: 'book', skald: 'book', priest: 'book' };
const five = {
  raw: null,
  /** Место построено: кто здесь живёт. */
  town(w) { const F = new Folk(w); places.set(w.id, F); return F.list.map((p) => ({ n: p.name || '', full: F.fullTitle(p), t: F.title(p), f: p.female ? 1 : 0, age: p.age, job: p.job, look: look(p), tool: TOOL[p.trade] || TOOL[p.job], rich: rich(p), key: p.key, v: p.v, side: p.side, k: p.k, night: p.night ? 1 : 0, first: p.first ? 1 : 0, home: p.home.i, met: p.met ? 1 : 0, fix: p.fix ? [p.fix.x, p.fix.y, p.fix.z, p.fix.yaw, p.fix.act || 'stand', p.fix.low ? 1 : 0] : undefined })); },
  gone(id) { places.delete(id); },
  /** Что все решили делать в этот день. */
  day({ id, day, len, cold }) { const F = places.get(id); if (!F) return null; F.len = len || 30; F.cold = cold || 0; return F.planDay(day); },
};
globalThis.five = five;
