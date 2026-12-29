// День людей из гильдии: кто стоит за стойкой, кто уходит на задание, кто весь день греет скамью. В зале всегда кто-нибудь есть, к вечеру собираются почти все.

/** Куда уходят на мирные задания: травы и огороды, рыба, письма и поиски по городу. */
const OUT = { gwen: ['field', 'garden', 'stroll'], iva: ['stroll', 'fish', 'field'], willi: ['stroll', 'field', 'well'], ragna: ['field', 'stroll', 'fish'], tilda: ['stall', 'bench', 'stroll'], kurt: ['stroll', 'fountain', 'fish'], farhad: ['stroll', 'bench', 'garden'], linda: ['field', 'stall', 'stroll'], gotthard: ['bench', 'garden', 'stroll'], felix: ['stroll', 'fountain', 'bench'], isabel: ['bench', 'fountain', 'stall'], julius: ['stroll', 'bench', 'fish'], hans: ['field', 'stroll', 'stall'], peter: ['field', 'stroll', 'stall'] };

export function guildDay(F, p, { r, home, put, due, sl, room, rest, day, j }) {
  const g = p.guild, me = p.g, hall = (t) => put(t, room(g, 'guest')), at = (t, role) => put(t, room(g, role)), yard = (a, b, ...acts) => sl('gyard', a, b, (q) => q.kind2 === g && (acts.length ? acts.includes(q.act) : q.mate === undefined));
  /* пара лицом к лицу: первый занимает место, второй — напротив */ const pair = (a, b, act, first) => sl('gyard', a, b, (q) => q.kind2 === g && q.act === act && q.mate !== undefined && (first ? q.mate > q.i : q.mate < q.i)), away = (a, b) => { const L = OUT[me] || ['stroll']; for (const k of [r.pick(L), ...L]) { const q = sl(k, a, b, (s) => k !== 'well' || !s.far); if (q) return q; } return rest(a, b); };
  p.wake = 358 + j(24); p.bed = 1345 + j(32);
  switch (p.job) {
    case 'gmaster': at(p.wake + 14, 'head'); if (r.chance(0.7)) { const a = 610 + j(30); put(a, me === 'albrecht' ? yard(a, a + 90, 'stand', 'sit') : yard(a, a + 90, 'sit', 'stand')); at(a + 80, 'head'); } hall(760 + j(12)); at(822 + j(8), 'head'); if (r.chance(0.5)) { const a = 960 + j(25); put(a, yard(a, a + 80, 'sit', 'stand')); at(a + 72, 'head'); } hall(1105 + j(15)); at(1215 + j(15), 'head'); return;
    case 'gdesk': hall(p.wake + 16); at(462 + j(8), 'desk'); hall(742 + j(6)); at(792 + j(5), 'desk'); hall(1196 + j(10)); return;
    case 'gbuyer': if (r.chance(0.55)) { const a = p.wake + 40; put(a, sl('stall', a, a + 90) || rest(a, a + 90)); } else hall(p.wake + 20); at(528 + j(10), 'buy'); hall(768 + j(6)); at(818 + j(6), 'buy'); hall(1128 + j(12)); return;
    case 'gcook': p.wake = 322 + j(8); p.bed = 1388 + j(12); at(p.wake + 8, 'cook'); { const a = 590 + j(14); put(a, sl('stall', a, a + 80), { fl: 2 }); at(a + 62, 'cook'); } hall(885 + j(10)); at(935 + j(8), 'cook'); return;
  }
  // авантюристы
  if (me === 'nils') { /* днём спит, ночью обходит город с фонарём */ p.wake = 905; p.bed = 415; hall(912); put(1000 + j(), yard(1000, 1080, 'sit', 'stand') || rest(1000, 1080)); hall(1075); for (let t = 1165; t < 1392; t += 46 + r.int(0, 8)) put(t, sl('stroll', t, t + 60) || sl('fountain', t, t + 60)); for (let t = 6; t < 335; t += 46 + r.int(0, 8)) put(t, sl('stroll', t, t + 60) || sl('fountain', t, t + 60)); hall(356); return; }
  if (me === 'tobias') { p.wake = 455; p.bed = 1320; hall(p.wake + 10); if (r.chance(0.7)) { const a = 640 + j(30); put(a, yard(a, a + 110, 'sit')); hall(a + 100); } if (r.chance(0.5)) { const a = 930 + j(30); put(a, yard(a, a + 100, 'sit', 'stand')); hall(a + 90); } return; }
  const L = F.list.filter((q) => q.guild === g && q.job === 'adv' && !['nils', 'tobias'].includes(q.g)), k = (L.indexOf(p) + day) % L.length, twin = me === 'hans' || me === 'peter'; if (me === 'farhad') { p.wake = 520 + j(20); p.bed = 1434; } if (me === 'willi') p.wake = 340;
  hall(p.wake + 15 + j(8)); const duel = g === 'glove';
  if (me === 'julius') { due(428 + j(5), yard(420, 540, 'spar')); hall(545); } if (me === 'linda' || me === 'gotthard') { put(890, pair(890, 990, 'spar', me === 'gotthard')); hall(985 + j(6)); } if (me === 'felix' || me === 'isabel') { put(590, pair(590, 700, 'spar', me === 'felix')); hall(692 + j(6)); } if (twin && day % 2) { put(610, pair(610, 720, 'talk', me === 'hans')); hall(708 + j(5)); }
  if (k < 2 && !twin) { /* сегодня дома */ if (!duel) { const a = 520 + j(30); put(a, yard(a, a + 110)); hall(a + 100); } const b = 850 + j(30); if (!duel || me === 'julius') { put(b, yard(b, b + 100)); hall(b + 90); } }
  else if (k < 4 || duel) { /* полдня на задании */ const a = 735 + j(20); put(a, away(a, a + 130)); if (!(me === 'linda' || me === 'gotthard')) { put(a + 135, away(a + 135, a + 230)); hall(a + 235); } else hall(a + 128); }
  else { /* весь день на задании */ const a = 478 + j(18); put(a, away(a, a + 170)); put(a + 175, away(a + 175, a + 320)); put(a + 330, away(a + 330, a + 500)); hall(1010 + j(30)); }
  // вечер: стол, костёр, трактир
  const e = 1110 + j(22); if ((me === 'tilda' || me === 'isabel' || me === 'kurt') && F.rooms.tavern && r.chance(0.4)) { put(e, room('tavern', 'guest')); hall(e + 120 + j(12)); } else if (g === 'nail' && r.chance(0.6)) { put(e, yard(e, e + 130, 'sit')); hall(e + 122); } else hall(e); void home;
}
