// ====== Интерфейс, ввод, звук, главный цикл ======
'use strict';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const UI = {
  acts: [], panelStack: null, sound: true, audio: null, hudT: 0, isTouch: false,

  // ---------- Звук ----------
  sfx(name) {
    if (!this.sound) return;
    try {
      if (!this.audio) this.audio = new (window.AudioContext || window.webkitAudioContext)();
      const a = this.audio, t = a.currentTime;
      const tone = (freq, dur, type = 'square', vol = 0.05, slide = 0, delay = 0) => {
        const o = a.createOscillator(), g = a.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, t + delay);
        if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + delay + dur);
        g.gain.setValueAtTime(vol, t + delay); g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
        o.connect(g); g.connect(a.destination); o.start(t + delay); o.stop(t + delay + dur + 0.02);
      };
      const now = performance.now();
      this._last = this._last || {};
      if (this._last[name] && now - this._last[name] < 60) return;
      this._last[name] = now;
      switch (name) {
        case 'swing': tone(300, 0.08, 'triangle', 0.04, -150); break;
        case 'bow': tone(700, 0.06, 'triangle', 0.04, -400); break;
        case 'magic': tone(900, 0.12, 'sine', 0.04, 500); break;
        case 'fire': tone(160, 0.25, 'sawtooth', 0.04, -80); break;
        case 'hit': tone(140, 0.06, 'square', 0.05, -60); break;
        case 'hurt': tone(220, 0.15, 'sawtooth', 0.06, -150); break;
        case 'kill': tone(400, 0.08, 'square', 0.04, 0); tone(600, 0.1, 'square', 0.04, 0, 0.07); break;
        case 'coin': tone(988, 0.06, 'square', 0.035); tone(1319, 0.12, 'square', 0.035, 0, 0.06); break;
        case 'level': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.15, 'triangle', 0.05, 0, i * 0.09)); break;
        case 'quest': tone(660, 0.1, 'triangle', 0.05); tone(880, 0.15, 'triangle', 0.05, 0, 0.1); break;
        case 'chop': tone(180, 0.05, 'square', 0.03, -50); break;
        case 'mine': tone(1200, 0.04, 'square', 0.025, -600); break;
        case 'bite': tone(1000, 0.08, 'sine', 0.06); tone(1000, 0.08, 'sine', 0.06, 0, 0.12); break;
        case 'splash': tone(400, 0.2, 'sine', 0.04, -300); break;
        case 'drink': tone(500, 0.15, 'sine', 0.04, 300); break;
        case 'anvil': tone(1500, 0.15, 'square', 0.03, -200); tone(1500, 0.15, 'square', 0.03, -200, 0.2); break;
        case 'craft': tone(600, 0.1, 'triangle', 0.04, 200); break;
        case 'roar': tone(90, 1.2, 'sawtooth', 0.08, -40); break;
        case 'click': tone(800, 0.03, 'square', 0.02); break;
      }
    } catch (e) { }
  },

  // ---------- Журнал ----------
  log(msg, color) {
    const el = document.createElement('div');
    el.className = 'logline'; el.innerHTML = msg; el.style.color = color || '#eee';
    const box = $('#log'); box.appendChild(el);
    while (box.children.length > 7) box.removeChild(box.firstChild);
    setTimeout(() => el.classList.add('fade'), 9000);
  },
  banner(title, sub) {
    const b = $('#banner');
    b.innerHTML = `<div class="bt">${esc(title)}</div><div class="bs">${esc(sub)}</div>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  },

  // ---------- HUD ----------
  updateHud(dt) {
    if (!G.started) return;
    this.hudT -= dt;
    const p = G.player;
    // подсказка взаимодействия обновляется каждый кадр
    const it = G.interact;
    let prompt = '';
    if (p.action && p.action.type === 'fish') prompt = p.action.phase === 'bite' ? '❗ ПОДСЕКАЙ!' : '🎣 Ждём поклёвку...';
    else if (it) prompt = it.label;
    const pe = $('#prompt');
    if (pe._t !== prompt) { pe._t = prompt; pe.textContent = prompt ? (this.isTouch ? '✋ ' : '[E] ') + prompt : ''; pe.style.display = prompt ? 'block' : 'none'; }
    $('#bAct').classList.toggle('glow', !!prompt);
    if (this.hudT > 0) return;
    this.hudT = 0.1;
    const mhp = pMaxHp(p), mmp = pMaxMp(p), need = playerXpNeed(p.lvl);
    $('#hpFill').style.width = (Math.max(0, p.hp) / mhp * 100) + '%';
    $('#hpTxt').textContent = `${Math.ceil(Math.max(0, p.hp))} / ${mhp}`;
    $('#mpFill').style.width = (p.mp / mmp * 100) + '%';
    $('#mpTxt').textContent = `${Math.floor(p.mp)} / ${mmp}`;
    $('#xpFill').style.width = (p.xp / need * 100) + '%';
    $('#pName').textContent = p.name;
    $('#pLvl').textContent = `Ур. ${p.lvl}`;
    const r = rankIndex(p);
    const rb = $('#pRank'); rb.textContent = RANKS[r]; rb.style.background = RANK_COLORS[r];
    $('#pGold').textContent = `💰 ${p.gold}`;
    const w = G.world, tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
    const town = w.townAt(tx, ty);
    const reg = w.region[w.idx(tx, ty)];
    const night = G.isNight();
    $('#clock').textContent = `${night ? '🌙' : '☀️'} День ${G.dayCount}, ${G.timeStr()}`;
    $('#where').textContent = town ? town.name : `${reg >= 0 ? KINGDOMS[reg].short + ' · ' : ''}${TILE_NAMES[w.tile(tx, ty)]} (опасность ${w.dangerLevel(tx, ty)})`;
    // хотбар
    for (let i = 0; i < 3; i++) {
      const id = p.hotbar[i], el = $('#hb' + i);
      const html = id ? `<span class="hi">${ITEMS[id].icon}</span><span class="hc">${countItem(id)}</span><span class="hk">${i + 1}</span>` : `<span class="hk">${i + 1}</span>`;
      if (el._h !== html) { el._h = html; el.innerHTML = html; }
      el.classList.toggle('empty', !id || !countItem(id));
    }
    $('#bMount').style.display = p.horse ? '' : 'none';
    // задания
    let qh = '';
    for (const q of p.quests) qh += `<div class="tq ${questReady(q) ? 'ready' : ''}"><span class="qr" style="background:${RANK_COLORS[q.rank]}">${RANKS[q.rank]}</span> ${esc(q.title)} <b>${esc(questProgressText(q))}</b></div>`;
    if ($('#tracker')._h !== qh) { $('#tracker')._h = qh; $('#tracker').innerHTML = qh; }
    // босс
    const boss = G.monsters.find(m => m.boss);
    const bb = $('#bossbar');
    if (boss && Math.hypot(boss.x - p.x, boss.y - p.y) < 30 * TILE) {
      bb.style.display = 'block';
      $('#bossFill').style.width = (boss.hp / boss.maxHp * 100) + '%';
    } else bb.style.display = 'none';
    this.drawMinimap();
  },

  drawMinimap() {
    const c = $('#minimap'), g = c.getContext('2d');
    const p = G.player, w = G.world;
    const S = 64; // тайлов в обзоре
    const px = p.x / TILE, py = p.y / TILE;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#123'; g.fillRect(0, 0, c.width, c.height);
    const k = c.width / S;
    g.drawImage(G.worldImg, px - S / 2, py - S / 2, S, S, 0, 0, c.width, c.height);
    const toM = (x, y) => [(x - px + S / 2) * k, (y - py + S / 2) * k];
    for (const t of w.towns) {
      const [x, y] = toM(t.x, t.y);
      if (x < -10 || y < -10 || x > c.width + 10 || y > c.height + 10) continue;
      g.fillStyle = KINGDOMS[t.kingdom].color; g.fillRect(x - 4, y - 4, 8, 8);
      g.strokeStyle = '#fff'; g.strokeRect(x - 4, y - 4, 8, 8);
    }
    for (const m of G.monsters) {
      const [x, y] = toM(m.x / TILE, m.y / TILE);
      g.fillStyle = m.boss ? '#f0f' : m.elite ? '#fa0' : '#f33';
      g.fillRect(x - (m.boss ? 4 : 1.5), y - (m.boss ? 4 : 1.5), m.boss ? 8 : 3, m.boss ? 8 : 3);
    }
    // направления к целям
    const arrowTo = (tx, ty, col) => {
      const dx = tx - px, dy = ty - py;
      if (Math.abs(dx) < S / 2 - 2 && Math.abs(dy) < S / 2 - 2) { const [x, y] = toM(tx, ty); g.fillStyle = col; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); return; }
      const a = Math.atan2(dy, dx), r = c.width / 2 - 6;
      const x = c.width / 2 + Math.cos(a) * r, y = c.height / 2 + Math.sin(a) * r;
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, -4); g.lineTo(-4, 4); g.fill(); g.restore();
    };
    for (const q of p.quests) {
      if (q.type === 'deliver') { const t = w.towns[q.dest]; arrowTo(t.x, t.y, '#ff5'); }
      if (q.type === 'elite' && !q.done) arrowTo(q.spot.x, q.spot.y, '#fa0');
      if (q.type === 'dragon' && !q.done) arrowTo(w.lair.x, w.lair.y, '#f0f');
    }
    g.save(); g.translate(c.width / 2, c.height / 2); g.rotate(p.aim);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, -4); g.lineTo(-4, 4); g.fill(); g.restore();
  },

  // ---------- Панели ----------
  open(title, tabs, render, active) {
    G.panelOpen = true; G.paused = true;
    G.keys = {}; G.mouse.down = false; G.touchAttack = false; G.joy.active = false;
    this.cur = { title, tabs, render, active: active || (tabs ? tabs[0][0] : null) };
    $('#panel').style.display = 'flex';
    this.refresh();
  },
  refresh() {
    if (!this.cur) return;
    const { title, tabs, render, active } = this.cur;
    this.acts = [];
    $('#ptitle').innerHTML = title;
    $('#ptabs').innerHTML = tabs ? tabs.map(([k, n]) => `<button class="tab ${k === active ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('') : '';
    $('#ptabs').style.display = tabs ? 'flex' : 'none';
    const st = $('#pbody').scrollTop;
    $('#pbody').innerHTML = render(active);
    $('#pbody').scrollTop = st;
    $('#pgold').textContent = G.player ? `💰 ${G.player.gold}` : '';
  },
  close() {
    $('#panel').style.display = 'none';
    this.cur = null; G.panelOpen = false;
    if (G.started) G.paused = false;
  },
  act(fn) { this.acts.push(fn); return `data-a="${this.acts.length - 1}"`; },
  btn(label, fn, cls = '', disabled = false) { return `<button class="btn ${cls}" ${disabled ? 'disabled' : this.act(fn)}>${label}</button>`; },

  itemRow(id, right, sub) {
    const it = ITEMS[id];
    let stat = '';
    if (it.type === 'weapon') stat = `⚔ ${it.atk} · ${{ melee: 'ближний бой', bow: 'лук', staff: 'магия' }[it.wtype]}`;
    else if (it.type === 'armor') stat = `🛡 ${it.def}`;
    else if (it.heal || it.mana) stat = `${it.heal ? '❤ +' + (it.heal >= 9999 ? 'всё' : it.heal) : ''} ${it.mana ? '✦ +' + (it.mana >= 9999 ? 'всё' : it.mana) : ''}`;
    return `<div class="row"><span class="ic">${it.icon}</span><div class="rn"><div>${esc(it.name)}</div><small>${stat}${sub ? ' ' + sub : ''}</small></div><div class="rr">${right}</div></div>`;
  },

  openBuilding(b) {
    const town = G.world.towns[b.town];
    const info = BUILDING_INFO[b.type];
    const who = `${info.icon} ${info.name} <small>· ${esc(b.npcName || '')} · ${esc(town.name)}</small>`;
    if (b.type === 'guild') return this.openGuild(town, false);
    if (b.type === 'shop') return this.open(who, [['buy', 'Купить'], ['sell', 'Продать']], tab => tab === 'buy' ? this.shopBuy(SHOP_STOCK.shop, town) : this.shopSell());
    if (b.type === 'smith') return this.open(who, [['craft', '🔨 Ковать'], ['buy', 'Купить'], ['sell', 'Продать']], tab => tab === 'craft' ? this.craftList('smith') : tab === 'buy' ? this.shopBuy(SHOP_STOCK.smith.concat(town.capital ? SHOP_STOCK.smith_cap : []).concat(town.capital && town.kingdom === 1 ? ['crystal_blade', 'troll_armor'] : []), town) : this.shopSell());
    if (b.type === 'alchemy') return this.open(who, [['craft', '⚗️ Варить'], ['buy', 'Купить'], ['sell', 'Продать']], tab => tab === 'craft' ? this.craftList('alchemy') : tab === 'buy' ? this.shopBuy(SHOP_STOCK.alchemy.concat(town.capital ? SHOP_STOCK.alchemy_cap : []), town) : this.shopSell());
    if (b.type === 'tavern') return this.open(who, [['main', 'Таверна'], ['cook', '🍳 Кухня'], ['buy', 'Еда'], ['dice', '🎲 Кости']], tab => tab === 'main' ? this.tavernMain(town) : tab === 'cook' ? this.craftList('cook') : tab === 'buy' ? this.shopBuy(SHOP_STOCK.tavern, town) : this.dice());
    if (b.type === 'stable') return this.open(who, [['horse', '🐎 Конь'], ['travel', '🛞 Карета']], tab => tab === 'horse' ? this.stableHorse() : this.stableTravel(town));
    if (b.type === 'temple') return this.open(who, null, () => this.temple(town));
    if (b.type === 'house') return this.openHouse(town, who);
  },

  shopBuy(list, town) {
    let h = `<p class="hint">Цены со скидкой торговца ${G.player.profs.trade.lvl > 1 ? '(уровень ' + G.player.profs.trade.lvl + ')' : ''}${town.kingdom === 3 ? ' · скидка Аль-Захира' : ''}</p>`;
    for (const id of list) {
      const pr = buyPrice(id, town);
      h += this.itemRow(id, this.btn(`${pr} 💰`, () => { buy(id, town); this.refresh(); }, '', G.player.gold < pr), countItem(id) ? `· у вас ${countItem(id)}` : '');
    }
    return h;
  },
  shopSell() {
    const p = G.player;
    const ids = Object.keys(p.inv).filter(id => ITEMS[id].type !== 'quest');
    if (!ids.length) return '<p class="hint">Вам нечего продать.</p>';
    let h = `<p class="hint">Навык «Торговец» повышает цену продажи.</p>`;
    for (const id of ids) {
      const n = countItem(id), pr = sellPrice(id);
      const eq = id === p.equip.weapon || id === p.equip.armor;
      h += this.itemRow(id, this.btn(`×1 · ${pr}`, () => { sell(id, 1); this.refresh(); }, '', eq && n <= 1) + (n > 1 ? this.btn(`Все · ${pr * (eq ? n - 1 : n)}`, () => { sell(id, eq ? n - 1 : n); this.refresh(); }) : ''), `· ${n} шт.${eq ? ' (надето)' : ''}`);
    }
    return h;
  },
  craftList(prof) {
    const p = G.player, pr = p.profs[prof];
    let h = `<div class="profbar">${PROFS[prof].icon} ${PROFS[prof].name}: уровень ${pr.lvl} <div class="bar small"><div style="width:${pr.xp / profXpNeed(pr.lvl) * 100}%"></div></div></div>`;
    for (const r of RECIPES.filter(r => r.prof === prof)) {
      const locked = pr.lvl < r.lvl, ok = !locked && hasItems(r.need);
      const need = Object.entries(r.need).map(([k, n]) => `<span class="${countItem(k) >= n ? 'ok' : 'no'}">${ITEMS[k].icon}${countItem(k)}/${n}</span>`).join(' ');
      h += this.itemRow(r.id, locked ? `<span class="lock">🔒 ур. ${r.lvl}</span>` : this.btn('Создать', () => { craft(r); this.refresh(); }, 'g', !ok) + this.btn('×5', () => { craft(r, 5); this.refresh(); }, '', !ok), `<br>${need}`);
    }
    return h;
  },
  tavernMain(town) {
    const p = G.player;
    const rumor = RUMORS[Math.floor(Math.random() * RUMORS.length)];
    return `<p>Тёплый очаг, запах жаркого и шум голосов.</p>
      <div class="row"><span class="ic">🛏️</span><div class="rn">Снять комнату и отдохнуть<br><small>Полное восстановление, до утра</small></div><div class="rr">${this.btn('20 💰', () => {
      if (p.gold < 20) return G.log('Недостаточно золота', '#f99');
      p.gold -= 20; p.hp = pMaxHp(p); p.mp = pMaxMp(p);
      if (G.isNight()) { G.dayTime = 0.26; G.dayCount++; }
      G.log('🛏️ Вы отлично выспались. Силы восстановлены!', '#aef'); saveGame(true); this.refresh();
    }, '', p.gold < 20)}</div></div>
      <div class="row"><span class="ic">🍺</span><div class="rn">Кружка эля и слухи<br><small>«${esc(rumor)}»</small></div><div class="rr">${this.btn('Ещё слух · 2 💰', () => { if (p.gold >= 2) { p.gold -= 2; this.refresh(); } }, '', p.gold < 2)}</div></div>`;
  },
  dice() {
    const p = G.player;
    let h = `<p>Трактирщик ухмыляется: «Сыграем? Два кубика — у кого больше, тот и забирает ставку».</p>`;
    if (this.lastDice) h += `<div class="dice">${this.lastDice}</div>`;
    h += '<div class="center">';
    for (const bet of [10, 50, 200]) h += this.btn(`Ставка ${bet} 💰`, () => {
      if (p.gold < bet) return;
      const r = () => 1 + Math.floor(Math.random() * 6);
      const a = [r(), r()], b = [r(), r()];
      const sa = a[0] + a[1], sb = b[0] + b[1];
      const face = n => '⚀⚁⚂⚃⚄⚅'[n - 1];
      let res;
      if (sa > sb) { p.gold += bet; res = `<b class="ok">Победа! +${bet} 💰</b>`; UI.sfx('coin'); gainProfXp('trade', 2); }
      else if (sa < sb) { p.gold -= bet; res = `<b class="no">Проигрыш... −${bet} 💰</b>`; }
      else res = '<b>Ничья!</b>';
      this.lastDice = `Вы: <span class="df">${face(a[0])}${face(a[1])}</span> (${sa}) &nbsp; Трактирщик: <span class="df">${face(b[0])}${face(b[1])}</span> (${sb})<br>${res}`;
      this.refresh();
    }, '', p.gold < bet);
    return h + '</div>';
  },
  stableHorse() {
    const p = G.player;
    if (p.horse) return `<p>🐎 У вас уже есть верный конь. Нажмите <b>R</b> (или кнопку 🐎), чтобы сесть верхом или спешиться.</p><p class="hint">Верхом вы передвигаетесь почти вдвое быстрее, но в бою придётся спешиться.</p>`;
    return `<p>Конюх: «Лучшие скакуны четырёх королевств! Быстрые и выносливые».</p>
      <div class="row"><span class="ic">🐎</span><div class="rn">Боевой конь<br><small>Скорость ×1.8. Садиться/слезать — R</small></div><div class="rr">${this.btn(HORSE_PRICE + ' 💰', () => {
      if (p.gold < HORSE_PRICE) return; p.gold -= HORSE_PRICE; p.horse = true; p.mounted = true;
      G.log('🐎 Вы купили коня! Нажмите R, чтобы спешиться/оседлать.', '#ffd'); UI.sfx('coin'); this.refresh();
    }, 'g', p.gold < HORSE_PRICE)}</div></div>`;
  },
  stableTravel(town) {
    const p = G.player, w = G.world;
    let h = '<p>Карета доставит вас в любое знакомое поселение.</p>';
    const list = p.discovered.map(i => w.towns[i]).filter(t => t.id !== town.id).sort((a, b) => Math.hypot(a.x - town.x, a.y - town.y) - Math.hypot(b.x - town.x, b.y - town.y));
    if (!list.length) return h + '<p class="hint">Вы ещё не открыли других поселений.</p>';
    for (const t of list) {
      const cost = Math.round(10 + Math.hypot(t.x - town.x, t.y - town.y) * 0.5);
      h += `<div class="row"><span class="ic">${t.capital ? '🏰' : '🏘️'}</span><div class="rn">${esc(t.name)}<br><small>${KINGDOMS[t.kingdom].short}</small></div><div class="rr">${this.btn(cost + ' 💰', () => {
        if (p.gold < cost) return;
        p.gold -= cost; p.x = t.x * TILE + 16; p.y = (t.y + 2) * TILE + 16; p.action = null;
        G.monsters = G.monsters.filter(m => m.elite || m.boss); G.projectiles = [];
        G.dayTime += 0.05; if (G.dayTime >= 1) { G.dayTime -= 1; G.dayCount++; }
        G.log(`🛞 Карета доставила вас в ${t.name}`, '#ffd'); this.close();
      }, '', p.gold < cost)}</div></div>`;
    }
    return h;
  },
  temple(town) {
    const p = G.player;
    return `<p>Тихий храм света. Жрица улыбается вам.</p>
      <div class="row"><span class="ic">✨</span><div class="rn">Исцеление<br><small>Бесплатно для всех странников</small></div><div class="rr">${this.btn('Исцелиться', () => { p.hp = pMaxHp(p); p.mp = pMaxMp(p); UI.sfx('drink'); G.log('✨ Свет исцеляет ваши раны', '#ffd'); this.refresh(); })}</div></div>
      <div class="row"><span class="ic">🙏</span><div class="rn">Благословение воина<br><small>+25% к урону на 5 минут</small></div><div class="rr">${this.btn('60 💰', () => { if (p.gold < 60) return; p.gold -= 60; p.buffAtk = G.now + 300; G.log('🙏 Вы получили благословение! Урон +25%', '#ffd'); UI.sfx('level'); this.refresh(); }, '', p.gold < 60)}</div></div>
      <div class="row"><span class="ic">📍</span><div class="rn">Точка возрождения<br><small>${p.respawn === town.id ? 'Уже установлена здесь' : 'Сейчас: ' + esc(G.world.towns[p.respawn].name)}</small></div><div class="rr">${this.btn('Выбрать', () => { p.respawn = town.id; G.log(`📍 Точка возрождения: ${town.name}`, '#ffd'); this.refresh(); }, '', p.respawn === town.id)}</div></div>`;
  },
  openHouse(town, who) {
    const p = G.player;
    if (p.house !== town.id) {
      return this.open(who, null, () => `<p>Уютный дом с садом. Свой угол в столице ${KINGDOMS[town.kingdom].short}.</p>
        <ul class="hint"><li>Сундук для хранения вещей</li><li>Кровать: сон до утра и полное восстановление</li><li>Возрождение дома</li></ul>
        ${p.house !== null ? `<p class="hint">У вас уже есть дом в ${esc(G.world.towns[p.house].name)} — при покупке этот станет основным (старый продаётся, вещи из сундука перевезут).</p>` : ''}
        <div class="center">${this.btn(`Купить дом · ${HOUSE_PRICE} 💰`, () => {
        if (p.gold < HOUSE_PRICE) return;
        p.gold -= HOUSE_PRICE; p.house = town.id; p.respawn = town.id;
        G.log(`🏡 Поздравляем! Теперь у вас есть дом в ${town.name}!`, '#ffd700'); UI.sfx('level'); saveGame(true); this.close(); this.openHouse(town, who);
      }, 'g', p.gold < HOUSE_PRICE)}</div>`);
    }
    this.open(`🏡 Ваш дом · ${esc(town.name)}`, [['home', 'Дом'], ['stash', 'Сундук']], tab => {
      if (tab === 'home') return `<p>Дом, милый дом. Камин потрескивает.</p>
        <div class="row"><span class="ic">🛏️</span><div class="rn">Спать до утра<br><small>Полное восстановление и сохранение</small></div><div class="rr">${this.btn('Спать', () => {
          p.hp = pMaxHp(p); p.mp = pMaxMp(p);
          if (G.dayTime > 0.26) G.dayCount++;
          G.dayTime = 0.26; saveGame(true); G.log('🛏️ Вы проснулись бодрым. Новый день!', '#aef'); this.close();
        })}</div></div>`;
      let h = '<div class="cols"><div><h4>Инвентарь</h4>';
      for (const id of Object.keys(p.inv)) if (ITEMS[id].type !== 'quest') h += this.itemRow(id, this.btn('→', () => { const n = (id === p.equip.weapon || id === p.equip.armor) ? countItem(id) - 1 : countItem(id); if (n <= 0) return; removeItem(id, n); p.stash[id] = (p.stash[id] || 0) + n; this.refresh(); }), `×${countItem(id)}`);
      h += '</div><div><h4>Сундук</h4>';
      for (const id of Object.keys(p.stash)) h += this.itemRow(id, this.btn('←', () => { addItem(id, p.stash[id], true); delete p.stash[id]; this.refresh(); }), `×${p.stash[id]}`);
      return h + '</div></div>';
    });
  },

  openGuild(town, board) {
    const p = G.player;
    const title = board ? `📋 Доска заданий · ${esc(town.name)}` : `⚔️ Гильдия авантюристов · ${esc(town.name)}`;
    this.open(title, [['board', 'Задания'], ['mine', `Мои (${p.quests.length}/4)`], ['rank', 'Ранг']], tab => {
      const r = rankIndex(p);
      if (tab === 'board') {
        const list = genQuestsFor(town);
        let h = `<p class="hint">Ваш ранг: <b style="color:${RANK_COLORS[r]}">${RANKS[r]} — ${RANK_TITLES[r]}</b>. Новые задания появляются каждый день.</p>`;
        if (!list.length) h += '<p class="hint">Все задания разобраны. Приходите завтра!</p>';
        for (const q of list) {
          const locked = q.rank > r;
          h += `<div class="quest"><div class="qh"><span class="qr" style="background:${RANK_COLORS[q.rank]}">${RANKS[q.rank]}</span> <b>${esc(q.title)}</b></div><div class="qd">${esc(q.desc)}</div>
            <div class="qf"><span>💰 ${q.gold} · 🏅 ${q.pts} · ⭐ ${q.xp}</span>${locked ? `<span class="lock">🔒 Нужен ранг ${RANKS[q.rank]}</span>` : this.btn('Принять', () => { acceptQuest(town, q); this.refresh(); }, 'g', p.quests.length >= 4)}</div></div>`;
        }
        return h;
      }
      if (tab === 'mine') {
        if (!p.quests.length) return '<p class="hint">У вас нет активных заданий.</p>';
        let h = '';
        for (const q of p.quests) {
          const ready = questReady(q);
          h += `<div class="quest ${ready ? 'ready' : ''}"><div class="qh"><span class="qr" style="background:${RANK_COLORS[q.rank]}">${RANKS[q.rank]}</span> <b>${esc(q.title)}</b> — ${esc(questProgressText(q))}</div><div class="qd">${esc(q.desc)}</div>
            <div class="qf"><span>💰 ${q.gold} · 🏅 ${q.pts}</span><span>${ready ? this.btn('Сдать задание', () => { completeQuest(q); this.refresh(); }, 'g') : ''}${this.btn('Отказаться', () => { abandonQuest(q); this.refresh(); }, 'r')}</span></div></div>`;
        }
        return h;
      }
      let h = `<div class="rankbig" style="color:${RANK_COLORS[r]}">${RANKS[r]}</div><p class="center">${RANK_TITLES[r]} · очков гильдии: <b>${p.rankPts}</b>${r < 6 ? ` / ${RANK_POINTS[r + 1]} до ранга ${RANKS[r + 1]}` : ''}</p><div class="ranks">`;
      RANKS.forEach((rk, i) => h += `<div class="rk ${i <= r ? 'on' : ''}" style="border-color:${RANK_COLORS[i]}"><b style="color:${RANK_COLORS[i]}">${rk}</b><small>${RANK_TITLES[i]}<br>${RANK_POINTS[i]} оч.</small></div>`);
      return h + '</div><p class="hint">Выполняйте задания, чтобы повышать ранг. С ранга C появляются награды за элитных монстров, с ранга A — легендарное задание.</p>';
    });
  },

  openCrafting(prof, where) {
    this.open(`${PROFS[prof].icon} ${where}`, null, () => this.craftList(prof));
  },

  openInventory() {
    const p = G.player;
    this.open('🎒 Снаряжение и сумка', null, () => {
      const wpn = ITEMS[p.equip.weapon], arm = ITEMS[p.equip.armor];
      let h = `<div class="equip"><div>${wpn ? wpn.icon : '✊'} <b>${wpn ? esc(wpn.name) : 'Кулаки'}</b><small>Атака ${Math.round(pAtk(p))}</small></div><div>${arm ? arm.icon : '👕'} <b>${arm ? esc(arm.name) : '—'}</b><small>Защита ${pDef(p)}</small></div></div>`;
      h += `<div class="center">${this.btn('🔥 Развести костёр (3 🪵)', () => { if (makeCampfire()) this.close(); }, '', countItem('wood') < 3)}</div>`;
      const ids = Object.keys(p.inv);
      if (!ids.length) return h + '<p class="hint">Сумка пуста.</p>';
      const order = { weapon: 0, armor: 1, use: 2, mat: 3, loot: 4, quest: 5 };
      ids.sort((a, b) => order[ITEMS[a].type] - order[ITEMS[b].type]);
      for (const id of ids) {
        const it = ITEMS[id];
        let r = '';
        if (it.type === 'use') {
          r += this.btn('Исп.', () => { useItem(id); this.refresh(); }, 'g');
          r += [0, 1, 2].map(i => this.btn(`${i + 1}`, () => { p.hotbar[i] = id; G.log(`${it.icon} назначено на клавишу ${i + 1}`, '#ccc'); this.refresh(); }, p.hotbar[i] === id ? 'on' : 'sm')).join('');
        } else if (it.type === 'weapon' || it.type === 'armor') {
          const eq = p.equip.weapon === id || p.equip.armor === id;
          r += eq ? '<span class="ok">Надето</span>' : this.btn('Надеть', () => { useItem(id); this.refresh(); }, 'g');
        }
        h += this.itemRow(id, r, `· ${countItem(id)} шт.`);
      }
      return h;
    });
  },

  openChar() {
    const p = G.player;
    this.open(`👤 ${esc(p.name)}`, [['stats', 'Герой'], ['profs', 'Профессии']], tab => {
      const r = rankIndex(p);
      if (tab === 'stats') return `<div class="stats">
        <div>Уровень</div><b>${p.lvl}</b><div>Опыт</div><b>${p.xp} / ${playerXpNeed(p.lvl)}</b>
        <div>Здоровье</div><b>${Math.ceil(p.hp)} / ${pMaxHp(p)}</b><div>Мана</div><b>${Math.floor(p.mp)} / ${pMaxMp(p)}</b>
        <div>Атака</div><b>${Math.round(pAtk(p))}${p.buffAtk > G.now ? ' 🙏' : ''}</b><div>Защита</div><b>${pDef(p)}</b>
        <div>Ранг гильдии</div><b style="color:${RANK_COLORS[r]}">${RANKS[r]} · ${RANK_TITLES[r]}</b>
        <div>Родина</div><b>${KINGDOMS[p.kingdom].name}</b>
        <div>Побеждено монстров</div><b>${p.kills}</b><div>Открыто поселений</div><b>${p.discovered.length} / ${G.world.towns.length}</b>
        <div>Конь</div><b>${p.horse ? 'Есть 🐎' : 'Нет'}</b><div>Дом</div><b>${p.house !== null ? esc(G.world.towns[p.house].name) : 'Нет'}</b>
        <div>Драконоборец</div><b>${p.dragonSlain ? '🐉 Да!' : '—'}</b></div>`;
      let h = '<p class="hint">Профессии растут от практики: рубите, добывайте, собирайте, рыбачьте, крафтите и торгуйте.</p>';
      const tips = { wood: 'Рубите деревья. Ели — с ур. 3', mine: 'Камень, железо (3), золото (8), кристаллы (14)', herb: 'Травы, ягоды, кактусы (3), лунные цветы (5)', fish: 'У любой воды. Лосось (3), золотая рыбка (10)', smith: 'Кузница: оружие и броня', alchemy: 'Лаборатория алхимика: зелья', cook: 'Кухня таверны или костёр', trade: 'Покупка и продажа: скидки и выгода' };
      for (const k in PROFS) {
        const pr = p.profs[k];
        h += `<div class="row"><span class="ic">${PROFS[k].icon}</span><div class="rn"><div>${PROFS[k].name} <b>ур. ${pr.lvl}</b></div><div class="bar small"><div style="width:${pr.xp / profXpNeed(pr.lvl) * 100}%"></div></div><small>${tips[k]}</small></div></div>`;
      }
      return h;
    });
  },

  openQuests() {
    const p = G.player;
    this.open('📜 Журнал заданий', null, () => {
      if (!p.quests.length) return '<p class="hint">Нет активных заданий. Зайдите в Гильдию авантюристов ⚔️ в столице или к доске заданий 📋 в деревне.</p>';
      let h = '';
      for (const q of p.quests) h += `<div class="quest ${questReady(q) ? 'ready' : ''}"><div class="qh"><span class="qr" style="background:${RANK_COLORS[q.rank]}">${RANKS[q.rank]}</span> <b>${esc(q.title)}</b> — ${esc(questProgressText(q))}</div><div class="qd">${esc(q.desc)}</div><div class="qf"><span>💰 ${q.gold} · 🏅 ${q.pts}</span>${this.btn('Отказаться', () => { abandonQuest(q); this.refresh(); }, 'r')}</div></div>`;
      return h + '<p class="hint">Цели заданий показаны стрелками на мини-карте.</p>';
    });
  },

  openMap() {
    const p = G.player, w = G.world;
    this.open('🗺️ Карта мира', null, () => '<canvas id="bigmap"></canvas><div class="legend">🏰 столица · 🏘️ деревня · ✉️ доставка · ☠ элита · 🐉 логово · ⬤ вы</div>');
    const c = $('#bigmap');
    const size = Math.min($('#pbody').clientWidth - 8, window.innerHeight * 0.68);
    c.width = c.height = Math.max(200, Math.floor(size)) * (window.devicePixelRatio || 1);
    c.style.width = c.style.height = Math.max(200, Math.floor(size)) + 'px';
    const g = c.getContext('2d');
    const k = c.width / w.W;
    g.imageSmoothingEnabled = false;
    g.drawImage(G.worldImg, 0, 0, c.width, c.height);
    // туман
    const fc = document.createElement('canvas'); fc.width = w.W; fc.height = w.H;
    const fg = fc.getContext('2d'), img = fg.createImageData(w.W, w.H);
    for (let i = 0; i < G.fog.length; i++) if (!G.fog[i]) { img.data[i * 4] = 20; img.data[i * 4 + 1] = 22; img.data[i * 4 + 2] = 30; img.data[i * 4 + 3] = 235; }
    fg.putImageData(img, 0, 0);
    g.drawImage(fc, 0, 0, c.width, c.height);
    const fs = Math.max(10, c.width / 60);
    g.textAlign = 'center';
    for (const t of w.towns) {
      const known = p.discovered.includes(t.id) || G.fog[w.idx(t.x, t.y)];
      if (!known && !t.capital) continue;
      const x = t.x * k, y = t.y * k;
      g.font = `${fs * (t.capital ? 1.4 : 1.1)}px serif`;
      g.fillText(t.capital ? '🏰' : '🏘️', x, y + fs * 0.4);
      g.font = `bold ${fs * (t.capital ? 1 : 0.85)}px sans-serif`;
      g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.8)';
      const name = known ? t.name : '???';
      g.strokeText(name, x, y - fs * 0.9); g.fillStyle = t.capital ? KINGDOMS[t.kingdom].color : '#fff'; g.fillText(name, x, y - fs * 0.9);
    }
    g.font = `${fs * 1.3}px serif`;
    for (const q of p.quests) {
      if (q.type === 'deliver') { const t = w.towns[q.dest]; g.fillText('✉️', t.x * k + fs, t.y * k + fs); }
      if (q.type === 'elite' && !q.done) g.fillText('☠', q.spot.x * k, q.spot.y * k);
    }
    if (rankIndex(p) >= 5 || G.fog[w.idx(w.lair.x, w.lair.y)] || p.quests.some(q => q.type === 'dragon')) g.fillText(p.dragonSlain ? '💀' : '🐉', w.lair.x * k, w.lair.y * k);
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2;
    g.beginPath(); g.arc(p.x / TILE * k, p.y / TILE * k, fs * 0.45, 0, 7); g.fill(); g.stroke();
  },

  openMenu() {
    this.open('☰ Меню', [['help', 'Как играть'], ['opts', 'Игра']], tab => {
      if (tab === 'opts') return `<div class="center col">
        ${this.btn('💾 Сохранить игру', () => { saveGame(); })}
        ${this.btn(this.sound ? '🔊 Звук: вкл' : '🔇 Звук: выкл', () => { this.sound = !this.sound; this.refresh(); })}
        ${this.btn('🏠 В главное меню', () => { saveGame(true); location.reload(); }, 'r')}
        </div><p class="hint center">Игра автоматически сохраняется каждую минуту и при сне.</p>`;
      return `<div class="help">
        <h4>Управление</h4>
        <p><b>ПК:</b> WASD — ходьба · Мышь/Пробел — атака · Q — огненный шар · Shift — перекат · E — действие · R — конь · F — костёр · 1-3 — предметы · I — сумка · C — герой · J — задания · M — карта · Esc — меню</p>
        <p><b>Телефон:</b> левый стик — ходьба, кнопки справа — атака ⚔, магия 🔥, перекат 💨, действие ✋.</p>
        <h4>Чем заняться</h4>
        <ul>
        <li>⚔️ <b>Гильдия авантюристов</b>: берите задания, растите в ранге от F до S.</li>
        <li>🪓⛏️🌿🎣 <b>Профессии</b>: рубите лес, добывайте руду, собирайте травы, рыбачьте.</li>
        <li>🔨⚗️🍳 <b>Ремёсла</b>: куйте оружие в кузнице, варите зелья, готовьте еду (в таверне или у костра).</li>
        <li>💰 <b>Торговля</b>: продавайте добычу — навык торговца повышает цены.</li>
        <li>🐎 <b>Конь и карета</b> в конюшнях столиц. 🏡 <b>Дом</b> можно купить в любой столице.</li>
        <li>🗺️ <b>Четыре королевства</b>: Эльдория, Валкар, Фростхейм и Аль-Захир. Чем дальше от поселений и выше в горы — тем опаснее.</li>
        <li>🌙 Ночью монстров больше и они сильнее. Костёр и города дают свет.</li>
        <li>🐉 Где-то в горах спит <b>Пепельный дракон</b>...</li>
        </ul>
        <p class="hint">Цвет имени монстра: белый — по силам, жёлтый — опасно, красный — смертельно.</p></div>`;
    });
  },

  showDeath(lost, where) {
    this.open('💀 Вы пали в бою', null, () => `<p class="center">Вас нашли и доставили в <b>${esc(where)}</b>.</p><p class="center hint">Потеряно ${lost} 💰</p><div class="center">${this.btn('Продолжить', () => this.close(), 'g')}</div>`);
  },

  // ---------- Стартовый экран ----------
  showTitle() {
    const t = $('#title');
    t.style.display = 'flex';
    const save = hasSave();
    t.innerHTML = `<div class="tbox">
      <div class="logo">⚔️ SWORD WORDS</div><div class="sub">Хроники четырёх королевств</div>
      <p class="tdesc">Открытый мир в духе фэнтези про авантюристов: гильдия и ранги, профессии, ремёсла, торговля, кони, свой дом, деревни и столицы — и древний дракон в горах. Живи как хочешь.</p>
      ${save ? '<button class="big g" id="tCont">▶ Продолжить</button>' : ''}
      <button class="big" id="tNew">✦ Новая игра</button></div>`;
    if (save) $('#tCont').onclick = () => {
      try { loadGame(); t.style.display = 'none'; UI.afterStart(); }
      catch (e) { console.error(e); $('#tCont').textContent = 'Сохранение повреждено — начните новую игру'; $('#tCont').disabled = true; }
    };
    $('#tNew').onclick = () => this.showNewGame();
  },
  showNewGame() {
    const t = $('#title');
    let kingdom = 0, color = 0;
    const colors = [['#3a6ab8', '#5a3a1a'], ['#a83232', '#222'], ['#3a8a4a', '#c84'], ['#7a4ab0', '#eee'], ['#c08a2a', '#a52']];
    const draw = () => {
      t.innerHTML = `<div class="tbox wide">
        <div class="logo sm">Создание героя</div>
        <label>Имя героя<input id="nName" maxlength="16" value="${esc(this._name || 'Кайто')}"></label>
        <div class="lbl">Цвет одежды</div><div class="colors">${colors.map((c, i) => `<button class="col ${i === color ? 'on' : ''}" data-c="${i}" style="background:${c[0]}"></button>`).join('')}</div>
        <div class="lbl">Родное королевство (место старта)</div>
        <div class="kgs">${KINGDOMS.map((k, i) => `<button class="kg ${i === kingdom ? 'on' : ''}" data-k="${i}" style="border-color:${k.color}"><b style="color:${k.color}">${k.name}</b><small>Столица: ${k.capital}</small><span>${k.desc}</span></button>`).join('')}</div>
        <button class="big g" id="nStart">⚔ Начать приключение</button>
        <button class="big" id="nBack">Назад</button></div>`;
      t.querySelectorAll('.col').forEach(b => b.onclick = () => { this._name = $('#nName').value; color = +b.dataset.c; draw(); });
      t.querySelectorAll('.kg').forEach(b => b.onclick = () => { this._name = $('#nName').value; kingdom = +b.dataset.k; draw(); });
      $('#nBack').onclick = () => this.showTitle();
      $('#nStart').onclick = () => {
        const sb = $('#nStart');
        if (hasSave() && !sb.dataset.sure) { sb.dataset.sure = '1'; sb.textContent = '⚠ Старое сохранение будет удалено. Нажмите ещё раз'; sb.classList.remove('g'); return; }
        const name = ($('#nName').value || 'Герой').trim().slice(0, 16);
        t.innerHTML = '<div class="tbox"><div class="logo sm">Создаём мир...</div><p class="tdesc">Рождаются королевства, прокладываются дороги</p></div>';
        setTimeout(() => {
          startNewGame(name, kingdom, { body: colors[color][0], hair: colors[color][1] });
          t.style.display = 'none'; UI.afterStart();
        }, 50);
      };
    };
    draw();
  },
  afterStart() {
    $('#hud').style.display = 'block';
    if (this.isTouch) $('#touch').style.display = 'block';
    UI.sfx('click');
  },

  // ---------- Ввод ----------
  initInput() {
    const cv = $('#game');
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    document.body.classList.toggle('touch', this.isTouch);
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      if (!G.started) return;
      if (e.code === 'Escape') { if (G.panelOpen) this.close(); else this.openMenu(); e.preventDefault(); return; }
      const toggles = { KeyI: () => this.openInventory(), KeyC: () => this.openChar(), KeyJ: () => this.openQuests(), KeyM: () => this.openMap() };
      if (toggles[e.code]) { if (G.panelOpen) this.close(); else toggles[e.code](); e.preventDefault(); return; }
      if (G.panelOpen) return;
      G.keys[e.code] = true;
      if (e.code === 'KeyE') doInteract();
      if (e.code === 'KeyQ') castFireball();
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') doRoll();
      if (e.code === 'KeyR') toggleMount();
      if (e.code === 'KeyF') makeCampfire();
      if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') { const id = G.player.hotbar[+e.code.slice(5) - 1]; if (id) useItem(id); }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', e => { G.keys[e.code] = false; });
    window.addEventListener('blur', () => { G.keys = {}; G.mouse.down = false; });
    cv.addEventListener('mousemove', e => { G.mouse.x = e.clientX * this.dpr; G.mouse.y = e.clientY * this.dpr; G.mouse.active = true; G.mouse.lastMove = performance.now(); });
    cv.addEventListener('mousedown', e => { if (e.button === 0) { G.mouse.down = true; G.mouse.active = true; G.mouse.lastMove = performance.now(); } if (e.button === 2) castFireball(); });
    window.addEventListener('mouseup', () => { G.mouse.down = false; });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    // панель
    $('#panel').addEventListener('click', e => {
      const a = e.target.closest('[data-a]');
      if (a) { UI.sfx('click'); const fn = this.acts[+a.dataset.a]; if (fn) fn(); return; }
      const tb = e.target.closest('[data-tab]');
      if (tb) { this.cur.active = tb.dataset.tab; this.lastDice = null; this.refresh(); $('#pbody').scrollTop = 0; }
    });
    $('#pclose').onclick = () => this.close();
    // верхние кнопки
    const top = { tInv: () => this.openInventory(), tChar: () => this.openChar(), tQuest: () => this.openQuests(), tMap: () => this.openMap(), tMenu: () => this.openMenu() };
    for (const k in top) $('#' + k).onclick = () => { if (G.panelOpen) this.close(); top[k](); };
    for (let i = 0; i < 3; i++) $('#hb' + i).onclick = () => { const id = G.player.hotbar[i]; if (id) useItem(id); };
    // сенсорное управление
    const joy = $('#joy'), knob = $('#knob');
    let joyId = null, jc = { x: 0, y: 0 };
    const jr = 50;
    const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; };
    $('#joyzone').addEventListener('touchstart', e => {
      e.preventDefault();
      const t = e.changedTouches[0]; joyId = t.identifier;
      jc = { x: t.clientX, y: t.clientY };
      joy.style.left = (t.clientX - 60) + 'px'; joy.style.top = (t.clientY - 60) + 'px'; joy.style.opacity = 1;
      G.joy.active = true; G.joy.x = G.joy.y = 0; setKnob(0, 0);
    }, { passive: false });
    $('#joyzone').addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === joyId) {
        let dx = t.clientX - jc.x, dy = t.clientY - jc.y;
        const l = Math.hypot(dx, dy);
        if (l > jr) { dx = dx / l * jr; dy = dy / l * jr; }
        setKnob(dx, dy);
        G.joy.x = dx / jr; G.joy.y = dy / jr;
      }
    }, { passive: false });
    const endJoy = e => { for (const t of e.changedTouches) if (t.identifier === joyId) { joyId = null; G.joy.active = false; G.joy.x = G.joy.y = 0; setKnob(0, 0); joy.style.opacity = 0.4; } };
    $('#joyzone').addEventListener('touchend', endJoy); $('#joyzone').addEventListener('touchcancel', endJoy);
    const tbtn = (id, down, up) => {
      const el = $(id);
      el.addEventListener('touchstart', e => { e.preventDefault(); el.classList.add('pr'); down(); }, { passive: false });
      el.addEventListener('touchend', e => { e.preventDefault(); el.classList.remove('pr'); if (up) up(); }, { passive: false });
      el.addEventListener('touchcancel', () => { el.classList.remove('pr'); if (up) up(); });
    };
    tbtn('#bAtk', () => { G.touchAttack = true; G.mouse.active = false; }, () => { G.touchAttack = false; });
    tbtn('#bAct', () => doInteract());
    tbtn('#bSpell', () => { G.mouse.active = false; castFireball(); });
    tbtn('#bRoll', () => doRoll());
    tbtn('#bMount', () => toggleMount());
  },

  resize() {
    const cv = $('#game');
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.floor(innerWidth * this.dpr); cv.height = Math.floor(innerHeight * this.dpr);
    cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
    const base = Math.min(innerWidth, innerHeight) / ((innerWidth < 700 ? 13.5 : 12.5) * TILE);
    G.zoom = Math.max(0.75, Math.min(2.2, base)) * this.dpr;
  },
};

// ---------- Главный цикл ----------
(function main() {
  const cv = $('#game'), ctx = cv.getContext('2d');
  UI.resize();
  window.addEventListener('resize', () => UI.resize());
  UI.initInput();
  UI.showTitle();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    try {
      update(dt);
      render(ctx, cv.width, cv.height);
      UI.updateHud(dt);
    } catch (e) { console.error(e); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.addEventListener('beforeunload', () => saveGame(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(true); });
})();
