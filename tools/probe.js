// Пробный игрок для проверок в движке: приставляется к уму спереди (cat tools/probe.js soul.js), в игру не входит.
// Приказ прогулки «plan [...]» получает отсюда следующие приказы: plan ["join","nail"], plan ["task","litter"], plan ["next",40].
globalThis.probe = (g) => {
  const G = g.guild, /* где растёт у Аренбурга */ HERB = { mint: [-212, -212], chamomile: [0, 300], yarrow: [-300, 0], moonwort: [300, 0], arnica: [304, 304], wood: [300, 0], nettle: [300, 0], berries: [300, 0] }, home = () => (g.at === 10000 ? [] : ['pos 17.8 184.3 1.57', 'wait 2']), talk = (i, x) => [...home(), `person ${i}`, 'wait .08', 'aimed 5', 'use', 'wait .9', `text ${x}`, 'wait .9', 'key Escape', 'wait .3'];
  let last = '', same = 0, cur = '', there = '';
  const clerk = () => G.clerk(G.my?.g || cur), T0 = () => G.T[0];
  /** Ход следующего шага. */
  const next = (left) => {
    const t = T0(), again = `plan ["next",${left - 1}]`; if (!t) return ['oops дела нет']; const s = G.step(t); if (!s) return ['plan ["pay"]']; const key = `${t.S.indexOf(s)}:${(s.done || []).length}:${s.q || 0}:${s.id ? G.count(s.id) : 0}:${s.at || 0}:${G.load_?.k || ''}`; if (key === last) { if (++same > 2) return [`oops ${t.k}: шаг «${s.t || s.k}» не движется: ${G.line(t)}`, 'spots']; } else { last = key; same = 0; } if (left <= 0) return [`oops ${t.k}: слишком долго`];
    const at = (id, hour) => [...(hour !== undefined ? [`hour ${hour}`, 'wait .6'] : []), `spot ${id}`, `aimed 8 ${id}`, 'use']; const S = G.spots(), open = (p) => S.filter((q) => q[0].startsWith(`${t.id}:`) && q[9] & 1 && (!p || q[0].endsWith(p)));
    switch (s.k) {
      case 'have': if (HERB[s.id] && !s.id2) return [...(there === s.id ? [] : [...(s.id === 'moonwort' ? ['hour 23'] : []), `pos ${HERB[there = s.id].join(' ')} 0`, 'wait 1.6']), `crop ${s.id} 90`, `aimed 9 ${s.id}`, 'use', 'wait 1.6', again]; for (const [id, n] of [[s.id, s.n], [s.id2, s.n2]]) if (id) g.bag.add({ id: id === 'fish*' ? 'perch' : id, n }); return ['wait .5', again];
      case 'spots': { const q = open()[0]; if (!q) return s.when === 'night' && !G.dark() ? ['hour 22.6', 'wait .8', again] : [`oops ${t.k}: мест нет`]; return [...at(q[0]), `wait ${q[8] + 0.9}`, again]; }
      case 'put': { const q = open()[0]; if (!q) return [`oops ${t.k}: некуда сложить`]; return [...at(q[0]), `wait ${q[8] + 0.9}`, again]; }
      case 'water': { const q = open(G.load_?.k === 'bucket' ? 'tub' : 'well')[0]; if (!q) return [`oops ${t.k}: нет колодца или кадки`]; return [...at(q[0]), `wait ${q[8] + 0.9}`, again]; }
      case 'cat': return ['cat 1.4', 'aimed 11', 'use', 'wait .8', again];
      case 'give': return [...talk(s.i, s.chip), again];
      case 'round': return [...talk(s.L.find((i) => !(s.done || []).includes(i)), s.chip), again];
      case 'poll': { const p = g.people.list.filter((q) => q.age > 18 && !q.g && !q.night && q.vis && q.act !== 'sleep' && !(s.done || []).includes(q.i)).sort((a, b) => a.d - b.d)[0]; if (!p) return ['oops некого спросить']; return [...talk(p.i, `Ратуша спрашивает: ${s.q}`), again]; }
      case 'lead': s.on = 1; s.ok = 1; return ['wait .3', again]; case 'far': s.ok = 1; return ['wait .3', again]; default: return [`oops неизвестный шаг ${s.k}`];
    }
  };
  const plan = ([k, a, b]) => {
    if (k === 'join') { cur = a; const c = clerk(); return ['hour 10', 'wait 2.5', ...talk(c.i, 'Хочу вступить в гильдию').slice(0, -2), 'text Да', 'wait .9', 'key Escape', 'wait .3', 'plan ["trial",16]']; }
    if (k === 'trial' && G.test?.g === 'glove') { const L = G.test.L, q = L && L[G.test.n], Q = G.quizOf(q ?? 0), K = Q.k; let best = K[0], b = -9; for (const x of K) { const v = G.judge(Q, String(x).toLowerCase().replace(/ё/g, 'е')); if (v > b) { b = v; best = x; } } return a <= 0 ? ['oops вопросам нет конца'] : [`person ${clerk().i}`, 'wait .4', ...(G.test.on ? [] : ['use', 'wait .9', 'text Продолжим вопросы', 'wait .9']), `text ${best}`, 'wait 1', `plan ["trial",${a - 1}]`]; }
    if (k === 'trial' && G.test?.g === 'owl') return ['wait .3', ...[0, 1, 2].flatMap((i) => [`do gact ["owl${i}","owl"]`, 'wait .6']), 'wait 5', 'window'];
    if (k === 'trial') { const q = G.spots().find((s) => s[0].startsWith('test:') && s[9] & 1); if (!G.test) return ['log', `person ${clerk().i}`, 'wait .4', `do gact ["desk","${cur}"]`, 'wait .5', 'window']; if (!q || a <= 0) return ['oops испытание: места нет', 'spots']; return [`spot ${q[0]}`, `aimed 8 ${q[0]}`, 'use', `wait ${q[8] + 0.9}`, `plan ["trial",${a - 1}]`]; }
    if (k === 'exam') { G.my.pts = 73; const c = clerk(); return ['hour 10', ...home(), 'wait 2.5', ...talk(c.i, 'Хочу сдать экзамен').slice(0, -2), 'text Да', 'wait .9', 'key Escape', 'wait .3', 'plan ["trial",24]']; }
    if (k === 'in') { cur = a; G.enroll(a); G.showCard = 0; if (b) G.my.r = b; G.sync(true); return ['wait .3']; }
    if (k === 'task') { last = ''; there = ''; same = 0; for (const t of [...G.T]) G.quit(t.id); for (let i = 0; i < g.bag.slots.length; i++) g.bag.slots[i] = null; g.bag.touch(); const t = G.force(a); return t ? [`# ${t.t}`, 'wait .5', 'spots', 'plan ["next",40]'] : [`oops задание ${a} не составилось`]; }
    /* где человек сейчас: дома за дверью — подойти к двери, постучать, дождаться ответа */
    if (k === 'visit') { const p = g.people.list.find((q) => q.i === a), o = p?.home?.o; return [`# ${p?.name} ${p?.family}: ${p?.job}, дом ${p?.home?.id} «${o?.title || ''}», видно ${p?.vis}, занятие ${p?.act}, комната ${p?.room?.id ?? '-'}`, ...(p && !p.vis && p.home?.id ? [`house ${p.home.id}`, 'wait .6', 'say', 'use', 'wait 5', 'log', 'say'] : []), `person ${a}`, 'wait .08', 'aimed 5', 'use', 'wait .9', `text ${b || 'Здравствуйте'}`, 'wait .9', 'log']; }
    if (k === 'hold') { const t = G.force(a); if (b && t) t.S.forEach((q) => { q.ok = 1; }); G.sync(true); return [t ? `# взято: ${t.t}` : `oops ${a} не составилось`]; }
    if (k === 'pay') { const m = g.bag.coins, c = clerk(), t = T0(); pay = [m, t.k]; return ['hour 10', ...home(), 'wait 2.5', `person ${c.i}`, 'wait .4', `do gact ["desk","${G.my.g}"]`, 'wait .5', 'window Сдать', 'wait .5', 'plan ["paid"]']; }
    if (k === 'paid') return [g.bag.coins > pay[0] ? `# ${pay[1]}: выполнено, +${g.bag.coins - pay[0]} монет, очков ${G.my.pts}` : `oops ${pay[1]}: не заплатили`, 'log', 'key Escape', 'wait .3'];
    if (k === 'coins') { g.bag.coins = a; g.bag.touch(); return ['wait .2']; }
    if (k === 'hand') { /* вещь в руку: plan ["hand","rod",1] */ g.bag.slots[0] = null; g.bag.slots[0] = make(a, b || 1, {}); g.bag.touch(); g.select(-1); g.select(0); return ['wait .5']; }
    if (k === 'bagged') return [`# в рюкзаке: ${g.bag.slots.filter(Boolean).map((s) => `${s.id}×${s.n}`).join(' ')}`];
    return next(a);
  };
  const make = (id, n) => ({ id, n }); let pay = [0, ''];
  five.plan = (a) => { if (five.raw) { g.see(new Float32Array(five.raw)); five.raw = null; } let r; try { r = plan(a || []); } catch (e) { r = [`oops пробный игрок: ${e.message} ${String(e.stack).split('\n')[1] || ''}`]; } return { r, o: g.flush() }; };
};
