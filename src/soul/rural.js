// День человека вне столиц: деревня, хутор, постоялый двор, лагерь, одинокий дом.
// Дом здесь — комната или своя постель под открытым небом. День складывается из кусков: работа по ремеслу и по времени года,
// еда у огня, болтовня, прогулка, сон. Чего у места нет (кузницы, пруда, грядок), то в выбор не попадает.

/** Как называют незнакомых: дома и на дороге. null — по ремеслу из росписи. */
export const RURAL = { guard: null, haul: null, farmer: null, knight: null, vendor: null, spouse: ['Крестьянин', 'Крестьянка'], homely: ['Хозяин', 'Хозяйка'], helper: ['Подросток', 'Девочка-подросток'] };
/** Сколько минут самое меньшее на месте и что нельзя занять вдвоём. */
export const STAY2 = { cook: 30, fish: 45, field: 60, forge: 60, mine: 60, seat: 25, forage: 25, eat: 25, pew: 35, altar: 30 };
export const SHARED2 = 'seat pew garden field altar forge barn pen hay chop cart bees craft vend stall wash fish cook guard song horn bell store work read write arms herbs hide rack saw logs mine winch paint bake mill salt net kiln press ferry helm watch spar aim forage tend front chat stroll'.split(' ');

const KNIT = 'seat|craft:cloth', KNIFE = 'seat|craft:knife', MUG = 'seat|drink', EAT = 'seat|eat', BOOK = 'seat|read';
/** Летом и зимой: [вес, место] — «место|что делать»; home — своя комната, haul — носить мешки, tavern — посидеть в корчме. */
const WORK = {
  farmer: [[[12, 'field'], [1, 'pen'], [1, 'hay'], [1, 'garden']], [[3, 'chop'], [3, 'barn'], [3, 'pen'], [2, 'hay'], [1, 'cart'], [3, 'home'], [1, 'craft'], [1, 'logs']]],
  haul: [[[3, 'barn'], [3, 'cart'], [2, 'logs'], [2, 'chop'], [2, 'field'], [3, 'haul'], [1, 'saw'], [1, 'hay']], [[4, 'chop'], [3, 'barn'], [2, 'cart'], [2, 'haul'], [2, 'home'], [1, 'logs'], [1, 'pen']]],
  fisher: [[[9, 'fish'], [2, 'net'], [2, 'rack'], [2, KNIFE], [1, 'ferry'], [1, 'chop'], [1, 'field']]],
  gardener: [[[7, 'garden'], [3, 'field'], [1, 'cart'], [1, 'press'], [1, 'forage']], [[3, 'home'], [2, 'barn'], [2, 'chop'], [2, 'garden'], [1, 'cart']]],
  widow: [[[3, 'garden'], [2, 'home'], [2, KNIT], [1, 'front'], [1, 'wash'], [1, 'well'], [1, 'chat']]],
  logger: [[[4, 'chop'], [4, 'saw'], [3, 'logs'], [1, 'cart'], [1, 'forage'], [1, KNIFE], [1, 'craft']]],
  collier: [[[5, 'kiln'], [3, 'chop'], [2, 'logs'], [1, 'saw'], [2, 'seat'], [1, 'cart'], [1, 'forage']]],
  hunter: [[[5, 'forage'], [3, 'hide'], [2, 'rack'], [2, 'aim'], [1, 'arms'], [2, KNIFE], [1, 'watch'], [1, 'store'], [1, 'pen'], [1, 'chop']]],
  healer: [[[5, 'forage'], [3, 'herbs'], [3, 'garden'], [1, 'cook'], [1, KNIFE], [1, 'read'], [1, 'store'], [3, 'home']], [[4, 'home'], [2, 'herbs'], [2, 'forage'], [1, 'cook'], [1, 'store'], [1, 'chop']]],
  beeman: [[[6, 'bees'], [3, 'garden'], [2, 'forage'], [1, 'press'], [1, 'store'], [1, 'herbs'], [1, 'craft']], [[2, 'bees'], [3, 'craft'], [2, 'chop'], [2, KNIFE], [2, 'home'], [1, 'store']]],
  smith: [[[12, 'forge'], [1, 'cart'], [1, 'chop']]],
  shop: [[[5, 'home'], [4, 'craft'], [1, 'stall'], [2, 'vend'], [1, 'chop']]],
  bard: [[[3, 'song|sing'], [2, 'seat|sing'], [2, 'stroll'], [2, 'chat'], [1, MUG], [1, 'seat|write']]],
  mayor: [[[3, 'stroll'], [2, 'chat'], [3, 'home'], [1, 'barn'], [1, 'front'], [1, 'seat'], [1, 'stall']]],
  priest: [[[3, 'altar|pray'], [2, 'garden'], [2, 'stroll'], [3, 'home'], [1, 'chat'], [1, BOOK]]],
  spouse: [[[3, 'garden'], [2, 'wash'], [1, 'stall'], [2, 'pen'], [4, 'home'], [1, 'front|sweep'], [1, 'field'], [1, 'forage'], [1, KNIT]], [[5, 'home'], [1, 'wash'], [2, 'pen'], [1, 'stall'], [1, 'chop'], [1, 'well'], [1.5, 'front|sweep']]],
  teen: [[[2, 'pen'], [2, 'chop'], [2, 'field'], [1, 'fish'], [2, 'forage'], [1, 'well'], [2, 'hay'], [1, 'chat'], [1, 'garden']]],
  child: [[[6, 'play'], [1, 'stroll'], [1, 'pen'], [1, 'seat'], [2, 'forage'], [1, 'chat']]],
  guest: [[[4, 'tavern'], [3, 'seat'], [2, 'stroll'], [2, 'chat'], [1, 'front'], [1, 'pen'], [1, KNIFE]]],
  groom: [[[4, 'pen'], [3, 'hay'], [3, 'cart'], [1, 'well'], [1, 'chop']]],
  watchman: [[[2, 'chop'], [2, 'home'], [1, 'front'], [1, 'seat'], [1, 'cart'], [1, 'fish']]],
  guard: [[[4, 'guard'], [4, 'watch'], [2, 'spar'], [1, 'arms'], [1, 'chop'], [1, KNIFE], [1, 'aim'], [1, 'stroll']]],
  merc: [[[4, 'spar'], [1, 'arms'], [2, KNIFE], [2, 'guard'], [2, 'watch'], [2, 'aim'], [1, MUG], [1, 'stroll'], [1, 'chop'], [1, 'forage']]],
  pilgrim: [[[2, 'seat|pray'], [1, BOOK], [1, 'read'], [2, 'forage'], [2, 'chat'], [2, 'stroll'], [1, 'well'], [1, 'chop'], [1, KNIT]]],
  miner: [[[9, 'mine'], [2, 'winch'], [2, 'cart'], [1, 'craft'], [1, 'logs']]],
  caravan: [[[3, 'cart'], [3, 'pen'], [1, 'hay'], [2, 'stroll'], [1, MUG], [2, 'chat'], [2, 'vend'], [1, 'store'], [1, 'well'], [1, 'seat|write'], [1, 'forage']]],
  salter: [[[4, 'salt'], [4, 'mine|hoe'], [2, 'cart'], [1, 'craft'], [1, 'store'], [1, 'rack'], [1, 'forage'], [1, 'stroll']]],
  shepherd: [[[4, 'pen'], [2, 'hay'], [3, 'stroll'], [3, 'forage'], [1, 'watch'], [2, KNIFE], [1, KNIT], [1, 'cook']]],
  smuggler: [[[2, 'store'], [2, 'cart'], [2, 'watch'], [2, MUG], [2, 'chat'], [1, 'stroll'], [1, 'arms'], [1, KNIFE], [1, 'forage'], [1, 'fish']]],
  painter: [[[5, 'paint'], [2, 'stroll'], [3, 'seat|write'], [2, 'forage'], [1, 'chat']]],
  player: [[[3, 'song|sing'], [3, 'chat'], [1, 'stroll|cheer'], [1, 'cart'], [2, KNIT], [2, BOOK], [1, 'spar']]],
  cook: [[[3, 'cook'], [2, 'store'], [1, 'chop'], [1, 'well'], [1, 'wash'], [2, 'forage'], [1, KNIFE], [1, 'stroll']]],
  keeper: [[[3, 'watch'], [1, 'helm'], [3, 'fish'], [2, 'read'], [1, 'cook'], [1, 'garden'], [1, 'stroll'], [1, BOOK]]],
  miller: [[[7, 'mill'], [4, 'saw'], [2, 'cart'], [2, 'store'], [1, 'logs'], [1, 'chop']]],
  homely: [[[3, 'garden'], [2, 'cook'], [2, 'wash'], [2, 'pen'], [1, 'well'], [1, 'chop'], [1, 'forage'], [2, KNIT], [1, 'stroll'], [1, 'store'], [1, 'bees']]],
  helper: [[[2, 'cart'], [1, 'chop'], [1, 'pen'], [1, 'fish'], [2, 'forage'], [1, 'stroll'], [1, 'mill'], [1, 'saw'], [1, 'garden']]],
  hermit: [[[3, 'garden'], [2, 'read'], [2, 'write'], [4, 'paint'], [5, 'forge'], [3, 'bees'], [2, 'fish'], [1, 'chop'], [2, 'forage'], [2, 'herbs'], [1, 'stroll'], [1, 'watch'], [2, 'craft'], [4, 'bake'], [2, 'helm'], [3, 'work'], [1, 'bell'], [1, 'pen'], [1, 'store'], [1, 'arms'], [1, 'hide'], [1, 'song|sing'], [1, 'net'], [2, KNIFE], [1, 'seat|pray']]],
};
const DAWN = { spouse: [[3, 'well', 2], [2, 'pen'], [1, 'garden'], [2, 'home'], [1.5, 'front|sweep']], farmer: [[4, 'pen'], [2, 'hay'], [1, 'barn'], [1, 'chop']], haul: [[2, 'pen'], [2, 'chop'], [1, 'barn'], [1, 'home']], teen: [[3, 'well', 2], [2, 'pen'], [2, 'home']] }, REST = [[4, 'chat'], [3, 'seat'], [2, 'stroll'], [1.5, 'front'], [1, KNIT], [0.8, MUG]], FIRE = [[4, 'seat'], [2, MUG], [2, 'chat'], [1.2, 'song|sing'], [1, 'stroll'], [1, KNIFE]];
/** Любит ли посидеть в корчме. */
const TAV = { haul: 0.45, farmer: 0.3, smith: 0.5, fisher: 0.5, logger: 0.45, hunter: 0.4, shop: 0.3, mayor: 0.4, guard: 0.35, gardener: 0.25, bard: 0.95, beeman: 0.25, spouse: 0.14, widow: 0.08, healer: 0.15, priest: 0.1 };

/** Расписать день человека p. c — { r, home, put, due, sl, M: комнаты, haul, day }. */
export function rural(F, p, c) {
  const { r, home, due, M, haul } = c, { S } = F, put = (t, pl, o) => { if (pl) { c.put(t, pl, o); if (pl.k !== 'haul') here = pl; } }, camp = home.k === 'slot', j = (k = 14) => r.range(-k, k), J = p.job, cold = F.cold > 0.5, kid = p.age < 13, W = WORK[J] || WORK.shop, work = W[cold && W[1] ? 1 : 0], fixed = []; let last = '', here = home;
  /** Свободное место: чем ближе к нынешнему, тем охотнее. */
  const sl = (kind, a, b, ok) => { const L = (S[kind] || []).filter((q) => (!ok || ok(q)) && F.free(q, a, b)); if (!L.length) return null; const w = L.map((q) => (9 + Math.hypot(q.x - here.x, q.z - here.z)) ** -1.8); let u = r.next() * w.reduce((s, v) => s + v, 0), i = 0; while (i < L.length - 1 && (u -= w[i]) > 0) i++; return L[i]; };
  const has = (k) => (k === 'home' ? !camp : k === 'tavern' ? M.tavern && p.age > 15 : k === 'haul' ? !camp && F.hauls.length > 0 : S[k]?.length > 0), spot = (w, a, b) => { const [k, act] = w.split('|'); if (k === 'home') return home; if (k === 'tavern') return { ...M.tavern, role: 'guest' }; if (k === 'haul') return haul(r, p); const q = sl(k, a, b, k === 'field' ? (s) => s.farm === F.farmOf(p) : k === 'front' ? (s) => s.house === p.house?.i : undefined); return q && act ? { ...q, role: act } : q; };
  const pick = (menu, a, b) => { const L = menu.filter((q) => has(q[1].split('|')[0])); while (L.length) { const w = L.map((q) => q[0] * (q[1] === last ? 0.3 : 1)); let u = r.next() * w.reduce((s, v) => s + v, 0), i = 0; while (i < L.length - 1 && (u -= w[i]) > 0) i++; const q = spot(L[i][1], a, b); if (q) { last = L[i][1]; return [q, L[i][2]]; } L.splice(i, 1); } return null; };
  /** Занять время от a до b делами из списка, по d0…d1 минут каждое. */
  const fill = (a, b, menu, d0 = 80, d1 = 160) => { let t = a; while (b - t > 16) { let d = Math.min(r.range(d0, d1), b - t); if (b - t - d < 22) d = b - t; const q = pick(menu, t, t + d) || pick(REST, t, t + d); if (q) put(t, q[0], q[1] ? { fl: q[1] } : {}); else put(t, camp ? F.near(home, r) : home); t += d; } };
  /** Куски дня; назначенное заранее (служба, ужин) вырезается. */
  const run = (parts) => { fixed.sort((a, b) => a[0] - b[0]); for (const [a, b, menu, d0, d1] of parts) { let t = Math.max(a, p.wake + 3); for (const f of fixed) { if (f[1] <= t || f[0] >= b) continue; if (f[0] > t) fill(t, f[0], menu, d0, d1); t = f[1]; } if (t < b) fill(t, b, menu, d0, d1); } for (const [a, , pl, k] of fixed) if (k) due(a, pl); else put(a, pl); }, fix = (a, b, w, k) => { if (w && has(w.split('|')[0])) { const q = spot(w, a, b); if (q) fixed.push([a, b, q, k]); } };
  // ---------- ночные: сторож с фонарём, вторая смена стражи, дежурный у костра
  if (p.night) {
    p.wake = 770 + r.range(0, 60); p.bed = 340 + r.range(0, 25); put(300 + j(5), home); const eve = 1285 + j(6);
    if (J === 'watchman') { run([[p.wake + 10, 1130, work, 60, 110], [1130, eve - 20, REST, 40, 80]]); const R = F.routes.find((q) => q.k === 'route'); due(eve, R || S.guard?.[0] || sl('stroll', eve, 1740)); return; }
    if (J === 'guard') { run([[p.wake + 10, 1000, work.filter((q) => q[1] !== 'guard'), 50, 100], [1000, eve - 15, REST, 40, 70]]); const q = sl(S.watch?.length && r.chance(0.5) ? 'watch' : 'guard', eve, 1740) || sl('guard', eve, 1740) || sl('watch', eve, 1740); due(eve, q || F.near(home, r)); return; }
    fix(1120 + j(8), 1165, EAT); run([[p.wake + 8, 1120, work], [1165, eve, FIRE, 40, 80]]); let t = eve; for (let i = 0; i < 5; i++, t += 86) put(t, (i % 2 ? sl('stroll', t, t + 20) || sl('guard', t, t + 20) : null) || sl('seat', t, t + 86) || F.near(home, r)); return;
  }
  // ---------- свои часы у каждого дела
  if (['farmer', 'baker'].includes(J)) p.wake -= 35; if (J === 'priest') p.wake = 340 + r.range(0, 30); if (p.trade === 'baker' && J === 'shop') p.wake = 275 + r.range(0, 15); if (J === 'innkeeper') { p.wake = 370; p.bed = 1420; } if (J === 'maid') { p.wake = 385; p.bed = 1405; } if (p.trade === 'astronomer') { p.wake = 610; p.bed = 145; }
  const t0 = p.wake + 4, end = p.bed;
  if (camp) { // ---------- костёр вместо дома: завтрак, работа, обед, работа, ужин, вечер
    const cook = J === 'cook' || (J === 'homely' && has('cook')) || F.list.length === 1, meal = [Math.max(t0 + 6, 425 + j(8)), 748 + j(8), 1122 + j(8)]; if (cook) { fix(meal[0] - 45, meal[0] - 2, 'cook'); fix(meal[1] - 55, meal[1] - 2, 'cook'); fix(meal[2] - 65, meal[2] - 2, 'cook'); } for (const m of meal) if (m > t0 + 4) fix(m, m + r.range(32, 44), kid && r.chance(0.3) ? 'seat' : EAT);
    if (p.trade === 'astronomer') { run([[t0, 1165, work], [1165, 1270, FIRE, 40, 70]]); let t = 1275; const q = sl('watch', t, 1580); put(t, q || F.near(home, r)); put(1440 + 90, sl('write', 1530, 1580) || sl('seat', 1530, 1580) || F.near(home, r)); put(1440 + 140, home); return; }
    if (J === 'priest' || J === 'hermit' || J === 'pilgrim') fix(1080 + j(10), 1112, 'seat|pray');
    run([[t0, 1165, kid ? WORK.child[0] : work, kid ? 45 : 65, kid ? 90 : 130], [1165, end, FIRE, 40, 85]]); put(end, home); return;
  }
  // ---------- дом с крышей
  if (J === 'innkeeper') { if (r.chance(0.5)) { const a = 600 + j(40); put(a, sl('stroll', a, a + 40) || sl('chat', a, a + 40)); put(a + 40, home); } return; }
  if (J === 'maid') { const a = t0 + 8; put(a, sl('well', a, a + 40), { fl: 2 }); put(a + 40, home); if (r.chance(0.7)) { const b = 590 + j(30); put(b, sl('wash', b, b + 80) || sl('garden', b, b + 80)); put(b + 75, home); } if (r.chance(0.5)) { const b = 860 + j(30); put(b, sl('chat', b, b + 40) || sl('seat', b, b + 40)); put(b + 40, home); } return; }
  // служба: служитель говорит, соседи слушают
  if (S.pew?.length) { if (J === 'priest') { fix(478, 530, 'altar', true); fix(1078, 1122, 'altar', true); } else if (r.chance(p.age > 55 || J === 'widow' ? 0.5 : kid ? 0.08 : 0.18)) fix(481 + j(3), 526, 'pew|pray', true); if (J !== 'priest' && r.chance(J === 'widow' ? 0.3 : 0.1)) fix(1081 + j(3), 1118, 'pew|pray', true); }
  const noon = 722 + j(12), eve = J === 'guest' ? 1100 : 1055 + j(15);
  if (J === 'guard') { fix(420 + j(6), 720, 'guard', true); run([[t0, 1050, work.filter((q) => q[1] !== 'guard'), 60, 110], [1050, end - 40, [...REST, [2, 'home']], 40, 80]]); put(end - 38, home); return; }
  if (r.chance(TAV[J] || (J === 'guest' ? 0.9 : 0)) && has('tavern') && p.age > 15) { const a = 1135 + j(25); fixed.push([a, Math.min(end - 14, a + r.range(80, 160)), { ...M.tavern, role: 'guest' }]); }
  if (J === 'farmer' && !cold) { const q = sl('field', 470, 1020, (s) => s.farm === F.farmOf(p)); if (q) { const m = 735 + j(12), n = 1010 + j(12); put(t0 + 8, sl('pen', t0 + 8, 410) || sl('hay', t0 + 8, 410) || home); due(462 + j(8), q); put(m, { ...q, role: 'eat' }); put(m + 38, sl('field', m + 38, n, (s) => s.farm === q.farm) || q); run([[n, end - 45, [...REST, [2.4, 'home'], [1, 'pen'], [1, 'hay']], 50, 100]]); put(end - 42, home); return; } } // в страду в поле весь день: туда далеко, обедают на меже
  const D = DAWN[J] || (kid ? [[1, 'home']] : [[3, 'home'], [1, 'front'], [1, 'well', 2]]);
  run([[t0 + 10, 462 + j(10), D, 45, 90], [466, noon, kid ? WORK.child[0] : work, kid ? 70 : 130, kid ? 150 : 256], [noon, 785, [[5, 'home'], [1.4, 'seat|eat'], [1, 'front'], [0.7, 'chat']], 40, 70], [785, eve, kid ? WORK.child[0] : work, kid ? 70 : 130, kid ? 150 : 270], [eve, end - 45, [...REST, [2.4, 'home'], [0.8, 'pen']], 60, 110]]); put(end - 42, home);
}
