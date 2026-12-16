// ====== Интерфейс, ввод, звук, главный цикл ======
'use strict';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const SFX = {
  on: true, ctx: null, last: {},
  play(name) {
    if (!this.on) return;
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const a = this.ctx, t = a.currentTime;
      const now = performance.now();
      if (this.last[name] && now - this.last[name] < 50) return;
      this.last[name] = now;
      const tone = (f, dur, type = 'square', vol = 0.05, slide = 0, delay = 0) => {
        const o = a.createOscillator(), g = a.createGain();
        o.type = type; o.frequency.setValueAtTime(f, t + delay);
        if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + delay + dur);
        g.gain.setValueAtTime(vol, t + delay); g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
        o.connect(g); g.connect(a.destination); o.start(t + delay); o.stop(t + delay + dur + 0.02);
      };
      const noise = (dur, vol = 0.08, freq = 1200, delay = 0) => {
        const len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const s = a.createBufferSource(); s.buffer = buf;
        const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
        const g = a.createGain(); g.gain.value = vol;
        s.connect(f); f.connect(g); g.connect(a.destination); s.start(t + delay);
      };
      switch (name) {
        case 'swing': noise(0.12, 0.05, 2500); break;
        case 'chop': noise(0.08, 0.2, 500); tone(160, 0.06, 'square', 0.03, -60); break;
        case 'mine': noise(0.06, 0.15, 3000); tone(1300, 0.05, 'square', 0.02, -500); break;
        case 'fall': noise(0.5, 0.25, 300); tone(90, 0.4, 'sawtooth', 0.04, -40); break;
        case 'break': noise(0.3, 0.25, 900); break;
        case 'pick': tone(700, 0.06, 'triangle', 0.04, 300); break;
        case 'eat': noise(0.08, 0.1, 1500); noise(0.08, 0.1, 1500, 0.12); break;
        case 'drink': tone(400, 0.12, 'sine', 0.05, 300); tone(500, 0.12, 'sine', 0.04, 300, 0.12); break;
        case 'hurt': tone(220, 0.18, 'sawtooth', 0.07, -140); break;
        case 'hit': noise(0.07, 0.2, 800); break;
        case 'kill': tone(300, 0.1, 'square', 0.04, -100); break;
        case 'craft': tone(600, 0.08, 'triangle', 0.05, 200); tone(900, 0.1, 'triangle', 0.05, 0, 0.08); break;
        case 'anvil': tone(1500, 0.2, 'square', 0.03, -300); tone(1500, 0.2, 'square', 0.03, -300, 0.18); break;
        case 'build': noise(0.1, 0.2, 400); tone(200, 0.08, 'square', 0.03, -50); break;
        case 'door': tone(180, 0.2, 'sawtooth', 0.03, 80); break;
        case 'bow': tone(900, 0.08, 'triangle', 0.05, -600); break;
        case 'cast': noise(0.2, 0.06, 2000); break;
        case 'bite': tone(1000, 0.07, 'sine', 0.07); tone(1000, 0.07, 'sine', 0.07, 0, 0.12); break;
        case 'splash': noise(0.3, 0.15, 1200); break;
        case 'goal': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.15, 'triangle', 0.05, 0, i * 0.09)); break;
        case 'coin': tone(988, 0.06, 'square', 0.035); tone(1319, 0.12, 'square', 0.035, 0, 0.06); break;
        case 'click': tone(800, 0.03, 'square', 0.02); break;
      }
    } catch (e) { }
  },
};

const UI3 = {
  isTouch: false, acts: [], cur: null, floats: [], hudT: 0,

  log(msg, color) {
    const el = document.createElement('div');
    el.className = 'logline'; el.innerHTML = msg; el.style.color = color || '#eee';
    const box = $('#log'); box.appendChild(el);
    while (box.children.length > 6) box.removeChild(box.firstChild);
    setTimeout(() => el.classList.add('fade'), 8000);
  },
  pickup(msg) {
    const el = document.createElement('div');
    el.className = 'toast'; el.textContent = msg;
    const box = $('#toasts'); box.appendChild(el);
    while (box.children.length > 5) box.removeChild(box.firstChild);
    setTimeout(() => el.remove(), 2200);
    SFX.play('pick');
  },
  float(text, x, y, z, color) {
    const el = document.createElement('div');
    el.className = 'float'; el.textContent = text; el.style.color = color || '#fff';
    $('#floats').appendChild(el);
    this.floats.push({ el, x, y, z, life: 1.1 });
  },
  hurt() { const v = $('#vignette'); v.classList.remove('on'); void v.offsetWidth; v.classList.add('on'); },
  showTarget(a) { this.target = a; this.targetT = 4; },
  banner(title, sub) {
    const b = $('#banner');
    b.innerHTML = `<div class="bt">${esc(title)}</div><div class="bs">${esc(sub)}</div>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  },
  fade(cb) {
    const f = $('#fade'); f.classList.add('on');
    setTimeout(() => { cb(); setTimeout(() => f.classList.remove('on'), 400); }, 900);
  },

  // ---------- HUD ----------
  hud(dt) {
    if (!GAME.started) return;
    const p = GAME.player;
    // всплывающие числа
    const cam = GAME.camera, v = new THREE.Vector3();
    for (const f of this.floats) {
      f.life -= dt; f.y += dt * 0.8;
      v.set(f.x, f.y, f.z).project(cam);
      if (v.z > 1 || f.life <= 0) { f.el.style.display = 'none'; }
      else { f.el.style.display = ''; f.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-50%)`; f.el.style.opacity = Math.min(1, f.life * 2); }
    }
    for (const f of this.floats) if (f.life <= 0) f.el.remove();
    this.floats = this.floats.filter(f => f.life > 0);
    // подсказка
    let prompt = '';
    if (GAME.mode === 'build') prompt = GAME.placement ? `${STRUCTS[GAME.buildType].icon} ${STRUCTS[GAME.buildType].name}: ${this.isTouch ? '⚔ — поставить' : 'ЛКМ — поставить, R — повернуть'}` : '⛔ ' + (GAME.placeReason || '');
    else if (GAME.mode === 'demolish') prompt = GAME.demoTarget ? `⚒ Разобрать: ${STRUCTS[GAME.demoTarget.type] ? STRUCTS[GAME.demoTarget.type].name : 'постройку'} (${this.isTouch ? '⚔' : 'ЛКМ'})` : 'Наведите прицел на постройку';
    else if (GAME.fishing) prompt = GAME.fishing.phase === 'bite' ? '❗ КЛЮЁТ! Жмите ' + (this.isTouch ? '⚔' : 'ЛКМ') : '🎣 Ждём поклёвку...';
    else if (GAME.interact) prompt = (this.isTouch ? '✋ ' : '[E] ') + GAME.interact.label;
    const pe = $('#prompt');
    if (pe._t !== prompt) { pe._t = prompt; pe.textContent = prompt; pe.style.display = prompt ? 'block' : 'none'; }
    $('#bE').classList.toggle('glow', !!GAME.interact && GAME.mode === 'play');
    $('#crosshair').style.display = (GAME.mode !== 'play' || heldId() === 'bow') ? 'block' : 'none';
    document.body.classList.toggle('building', GAME.mode !== 'play');
    // цель (животное)
    const tb = $('#target');
    if (this.target && this.targetT > 0 && this.target.hp > 0) {
      this.targetT -= dt;
      tb.style.display = 'block';
      tb.querySelector('b').textContent = this.target.def.name;
      tb.querySelector('.fill').style.width = (this.target.hp / this.target.def.hp * 100) + '%';
    } else tb.style.display = 'none';
    this.hudT -= dt;
    if (this.hudT > 0) return;
    this.hudT = 0.12;
    const bar = (id, v) => { $(id).style.width = clamp(v, 0, 100) + '%'; };
    bar('#hpF', p.hp / p.maxHp * 100); bar('#foodF', p.food); bar('#waterF', p.water); bar('#stamF', p.stamina);
    $('#hpT').textContent = Math.ceil(p.hp);
    $('#foodB').classList.toggle('low', p.food < 20); $('#waterB').classList.toggle('low', p.water < 20); $('#hpB').classList.toggle('low', p.hp < 25);
    const h = Math.floor(GAME.time * 24), mi = Math.floor((GAME.time * 24 - h) * 60);
    $('#clock').textContent = `${isNight() ? '🌙' : '☀️'} День ${GAME.day} · ${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
    $('#goal').innerHTML = GAME.goal < GOALS.length ? `<b>Цель:</b> ${GOALS[GAME.goal].text}` : '';
    $('#coins').textContent = `🪙 ${count('coin')}`;
    // хотбар
    for (let i = 0; i < 8; i++) {
      const id = GAME.hotbar[i], el = $('#hs' + i);
      const n = id ? count(id) : 0;
      const html = `<span class="k">${i + 1}</span>${id ? `<span class="i">${ITEMS[id].icon}</span>${n > 1 || ITEMS[id].type === 'food' ? `<span class="n">${n}</span>` : ''}` : ''}`;
      if (el._h !== html) { el._h = html; el.innerHTML = html; el.title = id ? ITEMS[id].name : ''; }
      el.classList.toggle('sel', i === GAME.sel);
      el.classList.toggle('empty', !!id && !n);
    }
    const hid = heldId();
    $('#heldName').textContent = hid ? ITEMS[hid].name : 'Руки';
    this.minimap();
  },
  minimap() {
    const c = $('#minimap'), g = c.getContext('2d'), p = GAME.player, W = WORLD;
    const N = W.SEG + 1, k = N / W.SIZE, R = 110; // метров в радиусе
    const mx = (p.x + W.SIZE / 2) * k, mz = (p.z + W.SIZE / 2) * k;
    g.save();
    g.clearRect(0, 0, c.width, c.height);
    g.beginPath(); g.arc(c.width / 2, c.height / 2, c.width / 2, 0, 7); g.clip();
    g.fillStyle = '#1a3050'; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = true;
    g.drawImage(W.mapImg, mx - R * k, mz - R * k, R * 2 * k, R * 2 * k, 0, 0, c.width, c.height);
    const s = c.width / (R * 2);
    const pt = (x, z) => [(x - p.x) * s + c.width / 2, (z - p.z) * s + c.height / 2];
    g.font = `${Math.round(c.width / 9)}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const icon = (x, z, ic) => { let [px, pz] = pt(x, z); const dx = px - c.width / 2, dz = pz - c.height / 2, d = Math.hypot(dx, dz), mr = c.width / 2 - 10; if (d > mr) { px = c.width / 2 + dx / d * mr; pz = c.height / 2 + dz / d * mr; } g.fillText(ic, px, pz); };
    for (const s of W.settlements) icon(s.x, s.z, s.kind === 'capital' ? '🏰' : '🏘️');
    for (const wp of W.waypoints) if (Math.hypot(wp.x - p.x, wp.z - p.z) < R * 1.2) { const [wx, wz] = pt(wp.x, wp.z); g.fillStyle = GAME.discovered['wp' + wp.id] ? '#6ef' : '#889'; g.beginPath(); g.arc(wx, wz, 4, 0, 7); g.fill(); }
    W.ruins.forEach((r, i) => { if (GAME.discovered['ruin' + i]) icon(r.x, r.z, '🏚️'); });
    if (p.spawn) icon(p.spawn.x, p.spawn.z, '🛏️');
    for (const a of GAME.animals) { const [ax, az] = pt(a.x, a.z); g.fillStyle = a.def.behavior === 'hunt' ? '#f44' : '#fd6'; g.fillRect(ax - 2, az - 2, 4, 4); }
    g.restore();
    g.save(); g.translate(c.width / 2, c.height / 2); g.rotate(-p.yaw + Math.PI);
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 3; g.beginPath(); g.arc(c.width / 2, c.height / 2, c.width / 2 - 1.5, 0, 7); g.stroke();
    g.fillStyle = '#fff'; g.font = `bold ${Math.round(c.width / 11)}px sans-serif`; g.fillText('С', c.width / 2, 12);
  },

  // ---------- Панели ----------
  open(title, tabs, render, active) {
    GAME.paused = true;
    if (document.pointerLockElement) document.exitPointerLock();
    GAME.input.useHeld = false; GAME.input.f = GAME.input.r = 0; this.keys = {};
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
  },
  close() {
    $('#panel').style.display = 'none';
    this.cur = null;
    if (GAME.started) GAME.paused = false;
  },
  act(fn) { this.acts.push(fn); return `data-a="${this.acts.length - 1}"`; },
  btn(label, fn, cls = '', dis = false) { return `<button class="btn ${cls}" ${dis ? 'disabled' : this.act(fn)}>${label}</button>`; },
  need(need) { return Object.entries(need).map(([k, n]) => `<span class="${count(k) >= n ? 'ok' : 'no'}">${ITEMS[k].icon}${count(k)}/${n}</span>`).join(' '); },
  itemDesc(id) {
    const it = ITEMS[id];
    if (it.type === 'food') return [it.food ? `🍗+${it.food}` : '', it.water ? `💧+${it.water}` : '', it.hp ? `❤+${it.hp}` : '', it.raw ? 'сырое' : ''].filter(Boolean).join(' ');
    if (it.tool === 'axe') return `рубит деревья · урон ${it.dmg}`;
    if (it.tool === 'pick') return `добывает камень и руду · урон ${it.dmg}`;
    if (it.type === 'weapon') return `урон ${it.dmg}${it.ranged ? ' · нужны стрелы' : ''}`;
    if (it.tool === 'torch') return 'освещает путь ночью';
    if (it.tool === 'rod') return 'ловля рыбы в воде';
    if (id === 'flask') return 'наберите воду: возьмите в руки и нажмите E у воды';
    return 'материал';
  },

  openInventory(tab) {
    this.open('🎒 Сумка и ремесло', [['inv', 'Сумка'], ['craft', '🔨 Ремесло']], t => t === 'inv' ? this.invTab() : this.craftTab(), tab);
  },
  invTab() {
    const ids = Object.keys(GAME.inv);
    if (!ids.length) return '<p class="hint">Сумка пуста. Подбирайте палки, камни и траву клавишей E (или ✋).</p>';
    const order = { tool: 0, weapon: 1, ammo: 2, food: 3, res: 4, misc: 5 };
    ids.sort((a, b) => order[ITEMS[a].type] - order[ITEMS[b].type]);
    let h = `<p class="hint">Выбранный слот: <b>${GAME.sel + 1}</b>. Кнопка «В руку» кладёт предмет в этот слот.</p><div class="grid">`;
    for (const id of ids) {
      const it = ITEMS[id];
      h += `<div class="cell"><div class="ci">${it.icon}<span>${count(id)}</span></div><div class="cn">${esc(it.name)}</div><small>${this.itemDesc(id)}</small><div class="cb">`;
      if (it.type === 'food') h += this.btn('Съесть', () => { eat(id); this.refresh(); }, 'g');
      if (it.type !== 'res' && id !== 'coin' && it.type !== 'ammo') h += this.btn('В руку', () => { const old = GAME.hotbar.indexOf(id); if (old >= 0) GAME.hotbar[old] = null; GAME.hotbar[GAME.sel] = id; this.refresh(); });
      h += '</div></div>';
    }
    return h + '</div>';
  },
  craftTab() {
    let h = '';
    const groups = [[null, '✋ В руках'], ['workbench', '🛠️ Верстак'], ['campfire', '🔥 Костёр'], ['furnace', '🏭 Печь']];
    for (const [st, name] of groups) {
      const near = !st || nearStation(st);
      h += `<h4>${name} ${st ? (near ? '<span class="ok">— рядом</span>' : '<span class="no">— подойдите к станку (постройте его через меню 🔨)</span>') : ''}</h4>`;
      for (const r of RECIPES.filter(r => (r.station || null) === st)) {
        const it = ITEMS[r.id];
        h += `<div class="row"><span class="ic">${it.icon}</span><div class="rn"><div>${esc(it.name)}${r.n ? ' ×' + r.n : ''}</div><small>${this.itemDesc(r.id)}</small><div class="need">${this.need(r.need)}</div></div>${this.btn('Создать', () => { craft(r); this.refresh(); }, 'g', !canCraft(r))}</div>`;
      }
    }
    return h;
  },
  openCraft() { this.openInventory('craft'); },

  openBuild() {
    this.open('🔨 Строительство', null, () => {
      let h = `<p class="hint">Выберите постройку, наведите прицел и поставьте. Стены и крыши цепляются к фундаменту и друг к другу. ${this.isTouch ? '' : 'R — повернуть, Esc или ПКМ — выйти.'}</p>`;
      const groups = {};
      for (const k in STRUCTS) (groups[STRUCTS[k].group] = groups[STRUCTS[k].group] || []).push(k);
      for (const g in groups) {
        h += `<h4>${g}</h4><div class="grid">`;
        for (const k of groups[g]) {
          const s = STRUCTS[k], ok = hasItems(s.cost);
          h += `<button class="cell bcell ${ok ? '' : 'dim'}" ${this.act(() => { this.close(); startBuild(k); })}><div class="ci">${s.icon}</div><div class="cn">${esc(s.name)}</div><div class="need">${this.need(s.cost)}</div>${s.needs ? `<small>нужен ${STATION_NAMES[s.needs].toLowerCase()} рядом</small>` : ''}</button>`;
        }
        h += '</div>';
      }
      h += `<div class="center">${this.btn('⚒ Режим разборки', () => { this.close(); startBuild('demolish'); }, 'r')}</div>`;
      return h;
    });
  },

  openChest(q) {
    this.open('📦 Сундук', null, () => {
      let h = '<div class="cols"><div><h4>Сумка</h4>';
      for (const id of Object.keys(GAME.inv)) h += `<div class="row sm"><span class="ic">${ITEMS[id].icon}</span><div class="rn">${esc(ITEMS[id].name)} ×${count(id)}</div>${this.btn('→', () => { const n = count(id); removeItems({ [id]: n }); q.items[id] = (q.items[id] || 0) + n; this.refresh(); })}</div>`;
      h += '</div><div><h4>Сундук</h4>';
      const keys = Object.keys(q.items);
      if (!keys.length) h += '<p class="hint">Пусто</p>';
      for (const id of keys) h += `<div class="row sm">${this.btn('←', () => { addItem(id, q.items[id], true); delete q.items[id]; this.refresh(); })}<span class="ic">${ITEMS[id].icon}</span><div class="rn">${esc(ITEMS[id].name)} ×${q.items[id]}</div></div>`;
      return h + `</div></div><div class="center">${keys.length ? this.btn('Забрать всё', () => { for (const id of Object.keys(q.items)) addItem(id, q.items[id], true); q.items = {}; SFX.play('coin'); this.refresh(); }, 'g') : ''}</div>`;
    });
  },

  openMerchant(n) {
    GAME.discovered.merchant = 1;
    const shop = SHOPS[(n && n.shop) || 'village'];
    let stock = shop.sell.slice();
    if (n && n.shop === 'food') stock.push(REALMS[n.realm].dish);
    if (n && REALMS[n.realm].id === 'zar' && n.shop !== 'smith') stock.push('coconut', 'dates');
    if (n && REALMS[n.realm].id === 'lunx' && n.shop === 'food') stock.push('rice_ball');
    stock = [...new Set(stock)];
    const buyP = id => Math.ceil(ITEMS[id].price * 1.6), sellP = id => Math.max(1, Math.floor(ITEMS[id].price * 0.6));
    this.open('🪙 ' + (n ? n.name : 'Торговец'), [['buy', 'Купить'], ['sell', 'Продать']], t => {
      let h = `<p class="hint">У вас: 🪙 <b>${count('coin')}</b> монет</p>`;
      if (t === 'buy') for (const id of stock) {
        const it = ITEMS[id], pr = buyP(id), n2 = id === 'arrow' ? 10 : 1;
        h += `<div class="row"><span class="ic">${it.icon}</span><div class="rn"><div>${esc(it.name)}${n2 > 1 ? ' ×' + n2 : ''}</div><small>${id === 'glider' ? 'Прыжок в воздухе — парить над землёй' : this.itemDesc(id)}</small></div>${this.btn(`${pr * n2} 🪙`, () => { if (count('coin') < pr * n2) return; removeItems({ coin: pr * n2 }); addItem(id, n2, true); SFX.play('coin'); this.refresh(); }, '', count('coin') < pr * n2)}</div>`;
      }
      else {
        const list = MERCHANT_BUY.filter(id => count(id));
        if (!list.length) h += '<p class="hint">Торговцам интересны шкуры, мясо, рыба, руда, железо, дрова и дары леса.</p>';
        for (const id of list) {
          const it = ITEMS[id], pr = sellP(id), c = count(id);
          h += `<div class="row"><span class="ic">${it.icon}</span><div class="rn"><div>${esc(it.name)} ×${c}</div><small>по ${pr} 🪙</small></div>${this.btn(`×1 · ${pr}`, () => { removeItems({ [id]: 1 }); addItem('coin', pr, true); SFX.play('coin'); this.refresh(); })}${c > 1 ? this.btn(`Все · ${pr * c}`, () => { removeItems({ [id]: c }); addItem('coin', pr * c, true); SFX.play('coin'); this.refresh(); }) : ''}</div>`;
        }
      }
      return h;
    });
  },

  teleport(wp) {
    this.close();
    UI3.fade(() => {
      const p = GAME.player;
      p.x = wp.x + 2.5; p.z = wp.z + 2.5; p.y = groundAt(p.x, p.z, wp.y + 2); p.vy = 0; p.gliding = false;
      for (const a of GAME.animals) GAME.scene.remove(a.model.root);
      GAME.animals = [];
      OBJ.dirty = true;
      resetHeroSprings();
      UI3.log(`✨ Вы перенеслись: ${wp.name}`, '#8ef');
    });
  },
  openMap() {
    const W = WORLD;
    this.open('🗺️ Карта континента', null, () => {
      let h = '<canvas id="bigmap"></canvas><div class="legend">🏰 столица · 🏘️ деревня · ◆ обелиск (голубой — активирован) · 🏚️ руины · 🛏️ возрождение · ▲ вы</div>';
      const act = W.waypoints.filter(w => GAME.discovered['wp' + w.id]);
      h += '<h4>✨ Перенестись к обелиску</h4>';
      if (!act.length) h += '<p class="hint">Активируйте обелиски странствий в деревнях и городах (E рядом с ними) — и сможете мгновенно перемещаться между ними.</p>';
      else h += '<div class="grid">' + act.map(w => `<div class="cell"><div class="cn">${esc(w.name)}</div><small>${esc(REALMS[w.realm].name)}</small><div class="cb">${this.btn('Перенестись', () => this.teleport(w), 'g')}</div></div>`).join('') + '</div>';
      return h;
    });
    const c = $('#bigmap'), p = GAME.player;
    const size = Math.floor(Math.min($('#pbody').clientWidth - 8, innerHeight * 0.66));
    const dpr = window.devicePixelRatio || 1;
    c.width = c.height = size * dpr; c.style.width = c.style.height = size + 'px';
    const g = c.getContext('2d');
    g.drawImage(W.mapImg, 0, 0, c.width, c.height);
    const k = c.width / W.SIZE, pt = (x, z) => [(x + W.SIZE / 2) * k, (z + W.SIZE / 2) * k];
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // названия стран
    REALMS.forEach((R, i) => {
      const s = W.settlements[i], [x, z] = pt(W.realmCenters[i].x, W.realmCenters[i].z);
      g.font = `bold italic ${Math.round(15 * dpr)}px Georgia, serif`; g.lineWidth = 4 * dpr; g.strokeStyle = 'rgba(0,0,0,0.55)'; g.fillStyle = GAME.discovered['realm' + i] ? '#fff2c8' : 'rgba(255,242,200,0.6)';
      const [sx, sz] = pt(s.x, s.z);
      const ty = sz + (sz > c.height / 2 ? 34 : -34) * dpr;
      g.strokeText(R.name, sx, ty); g.fillText(R.name, sx, ty);
    });
    g.font = `${Math.round(15 * dpr)}px serif`;
    for (const s of W.settlements) {
      const [x, z] = pt(s.x, s.z);
      g.fillText(s.kind === 'capital' ? '🏰' : '🏘️', x, z);
      if (GAME.discovered['set' + W.settlements.indexOf(s)] || s.kind === 'capital') {
        g.font = `bold ${Math.round((s.kind === 'capital' ? 12 : 10) * dpr)}px sans-serif`; g.lineWidth = 3 * dpr; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.fillStyle = '#fff';
        g.strokeText(s.name, x, z + 13 * dpr); g.fillText(s.name, x, z + 13 * dpr);
        g.font = `${Math.round(15 * dpr)}px serif`;
      }
    }
    for (const w of W.waypoints) { const [x, z] = pt(w.x, w.z); g.fillStyle = GAME.discovered['wp' + w.id] ? '#5ef' : '#99a'; g.strokeStyle = '#000'; g.lineWidth = 1.5 * dpr; g.beginPath(); g.moveTo(x + 9 * dpr, z - 9 * dpr); g.lineTo(x + 13 * dpr, z - 4 * dpr); g.lineTo(x + 9 * dpr, z + 1 * dpr); g.lineTo(x + 5 * dpr, z - 4 * dpr); g.closePath(); g.fill(); g.stroke(); }
    W.ruins.forEach((r, i) => { if (GAME.discovered['ruin' + i]) { const [x, z] = pt(r.x, r.z); g.fillText('🏚️', x, z); } });
    const [sx, sz] = pt(p.spawn.x, p.spawn.z); g.fillText('🛏️', sx, sz);
    const [px, pz] = pt(p.x, p.z);
    g.save(); g.translate(px, pz); g.rotate(-p.yaw + Math.PI); g.scale(dpr, dpr);
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke();
    g.restore();
  },

  openMenu() {
    this.open('☰ Меню', [['help', 'Как играть'], ['opts', 'Настройки']], t => {
      if (t === 'opts') return `<div class="center col">
        ${this.btn('💾 Сохранить игру', () => saveGame3())}
        ${this.btn(SFX.on ? '🔊 Звук: вкл' : '🔇 Звук: выкл', () => { SFX.on = !SFX.on; this.refresh(); })}
        ${this.btn('🎥 Камера: ' + (GAME.cam.dist < 4 ? 'близко' : GAME.cam.dist < 7 ? 'средне' : 'далеко'), () => { GAME.cam.dist = GAME.cam.dist < 4 ? 6 : GAME.cam.dist < 7 ? 9 : 3.2; this.refresh(); })}
        ${this.btn('🏠 Выйти в главное меню', () => { saveGame3(true); location.reload(); }, 'r')}</div>
        <p class="hint center">Игра сохраняется автоматически каждые 45 секунд и когда вы спите.</p>`;
      return `<div class="help">
        <h4>Управление</h4>
        <p><b>ПК:</b> WASD — ходьба · Мышь — камера (кликните по игре) · ЛКМ — удар / использовать · E — подобрать / действие · Пробел — прыжок · Shift — бег · 1–8 — слоты · Tab — сумка и ремесло · B — строительство · R — повернуть постройку · M — карта · колёсико — отдалить камеру · Esc — меню</p>
        <p><b>Телефон:</b> левый стик — ходьба, проведите пальцем по экрану — камера, ⚔ — удар, ✋ — действие, ⤒ — прыжок, 🏃 — бег.</p>
        <h4>Как выжить</h4>
        <ul>
          <li>🍗 Следите за <b>голодом</b> и 💧 <b>жаждой</b>. Пейте из озёр и моря (E у воды), ешьте ягоды, грибы, яблоки, мясо и рыбу. Сырое лучше пожарить на костре.</li>
          <li>🥢🪨🌾 Подбирайте палки, камни и высокую траву (волокно) — из них делается первый инструмент.</li>
          <li>🪓 Топором рубят деревья, ⛏️ киркой добывают камень, железную руду и уголь.</li>
          <li>🔨 Меню <b>B</b>: костёр, верстак, печь, сундук, кровать, а также фундаменты, стены, двери, окна, полы, крыши и лестницы — стройте дом какой хотите.</li>
          <li>🏭 В печи из руды и угля выплавляется железо, на верстаке — железные инструменты, лук и стрелы.</li>
          <li>🐺 Ночью выходят волки. Стены и двери защищают: звери не пройдут сквозь них.</li>
          <li>🛏️ Кровать — точка возрождения и способ проспать ночь.</li>
          <li>🌍 Континент поделён на четыре страны: <b>Вельмар</b> (луга и мельницы), <b>Хильдхейм</b> (снежный север), <b>Лунсянь</b> (каменные пики и клёны), <b>Зарияд</b> (пустыня и оазисы). В каждой — столица за крепостными стенами и деревни, связанные дорогами.</li>
          <li>🏰 В столицах есть рынок: лавка, кузница и кухня с местными блюдами. 🏘️ В деревнях — торговец, колодец, костёр и верстак.</li>
          <li>✨ <b>Обелиски странствий</b> стоят в каждом поселении. Активируйте их (E) — и переноситесь между ними через карту (M).</li>
          <li>🪁 <b>Планер</b>: прыгните и нажмите прыжок ещё раз в воздухе — будете парить. Без планера падение с большой высоты опасно!</li>
          <li>🏚️ В руинах по всему континенту спрятаны сундуки с добычей.</li>
        </ul></div>`;
    });
  },
  showDeath(src, cb) {
    this.open('💀 Вы погибли', null, () => `<p class="center">Причина: ${esc(src || 'неизвестно')}.</p><p class="center hint">Вы очнётесь у кровати (или там, где начинали). Вещи при вас.</p><div class="center">${this.btn('Очнуться', () => { cb(); this.close(); }, 'g')}</div>`);
  },

  // ---------- Титульный экран ----------
  showTitle() {
    const t = $('#title');
    t.style.display = 'flex';
    const save = hasSave3();
    const colors = [0x1c1c22, 0x7a1c22, 0x1c2e5a, 0x24442a, 0x48285e, 0xd8d4c8];
    let ci = 0;
    const draw = () => {
      t.innerHTML = `<div class="tbox">
        <div class="logo">⚔️ SWORD WORDS</div><div class="sub">Земли странника</div>
        <p class="tdesc">Огромный континент из четырёх стран со столицами и деревнями. Путешествуйте, парите на планере, добывайте еду, рубите лес, мастерите, охотьтесь и стройте свой дом — как захотите.</p>
        ${save ? '<button class="big g" id="tCont">▶ Продолжить</button>' : ''}
        <div class="lbl">Цвет плаща героя</div>
        <div class="colors">${colors.map((c, i) => `<button class="col ${i === ci ? 'on' : ''}" data-c="${i}" style="background:#${c.toString(16).padStart(6, '0')}"></button>`).join('')}</div>
        <button class="big ${save ? '' : 'g'}" id="tNew">✦ Новый мир</button>
        <div class="lbl">Графика</div>
        <div class="seg"><button class="${GAME.quality === 'high' ? 'on' : ''}" data-q="high">Высокая</button><button class="${GAME.quality === 'low' ? 'on' : ''}" data-q="low">Для слабых устройств</button></div>
        ${this.isTouch ? '<p class="hint">📱 Лучше играть, повернув телефон горизонтально.</p>' : ''}
      </div>`;
      t.querySelectorAll('.col').forEach(b => b.onclick = () => { ci = +b.dataset.c; draw(); });
      t.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { GAME.quality = b.dataset.q; try { localStorage.setItem('sw3d_q', GAME.quality); } catch (e) { } draw(); });
      if (save) $('#tCont').onclick = () => this.begin(() => loadGame3());
      $('#tNew').onclick = () => {
        const b = $('#tNew');
        if (save && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = '⚠ Старый мир будет удалён. Нажмите ещё раз'; return; }
        this.begin(() => startNew({ shirt: 0x2a2a30, pants: 0x1c1c20, hair: 0x1a1418, cape: colors[ci] }));
      };
    };
    draw();
  },
  begin(fn) {
    const t = $('#title');
    t.innerHTML = '<div class="tbox"><div class="logo sm">Создаём мир...</div><p class="tdesc" id="tProg">Поднимаются горы, растут леса</p></div>';
    const pt = setInterval(() => { const e = $('#tProg'); if (e && !HERO.gltf && !HERO.failed) e.textContent = `Загружаем героя... ${Math.round(HERO.progress * 100)}%`; }, 200);
    HERO.wait().then(() => { clearInterval(pt); const e = $('#tProg'); if (e) e.textContent = 'Поднимаются горы, растут леса'; return new Promise(r => setTimeout(r, 60)); }).then(() => {
      try { fn(); } catch (e) { console.error(e); t.innerHTML = `<div class="tbox"><p class="tdesc">Не удалось запустить игру: ${esc(e.message)}</p><button class="big" onclick="location.reload()">Назад</button></div>`; return; }
      t.style.display = 'none';
      $('#hud').style.display = 'block';
      if (this.isTouch) $('#touch').style.display = 'block';
      SFX.play('click');
    });
  },

  // ---------- Ввод ----------
  initInput() {
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    document.body.classList.toggle('touch', this.isTouch);
    try { GAME.quality = localStorage.getItem('sw3d_q') || (this.isTouch ? 'low' : 'high'); } catch (e) { }
    const keys = this.keys = {};
    const upd = () => {
      if (GAME.paused) return;
      GAME.input.f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
      GAME.input.r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      GAME.input.sprint = !!(keys.ShiftLeft || keys.ShiftRight) || this.sprintToggle;
    };
    addEventListener('keydown', e => {
      if (!GAME.started || e.target.tagName === 'INPUT') return;
      const c = e.code;
      if (c === 'Tab') e.preventDefault();
      if (c === 'Escape') { if (this.cur) this.close(); else if (GAME.mode !== 'play') exitBuild(); else this.openMenu(); return; }
      const toggles = { Tab: () => this.openInventory(), KeyI: () => this.openInventory(), KeyB: () => this.openBuild(), KeyM: () => this.openMap() };
      if (toggles[c]) { if (this.cur) this.close(); else toggles[c](); return; }
      if (this.cur) return;
      keys[c] = true; upd();
      if (c === 'Space') { GAME.input.jump = true; e.preventDefault(); }
      if (c === 'KeyE') doInteract();
      if (c === 'KeyR') { GAME.buildRot = (GAME.buildRot + 1) % 4; }
      if (c === 'KeyQ' && GAME.mode !== 'play') exitBuild();
      if (/^Digit[1-8]$/.test(c)) { GAME.sel = +c.slice(5) - 1; if (GAME.fishing) endFishing(); }
    });
    addEventListener('keyup', e => { keys[e.code] = false; upd(); });
    addEventListener('blur', () => { for (const k in keys) keys[k] = false; upd(); GAME.input.useHeld = false; });
    const cv = $('#c3d');
    let drag = null;
    cv.addEventListener('mousedown', e => {
      if (!GAME.started || GAME.paused || this.isTouch) return;
      if (document.pointerLockElement === cv) {
        if (e.button === 0) { GAME.input.useHeld = true; useHeld(false); }
        if (e.button === 2 && GAME.mode !== 'play') exitBuild();
        return;
      }
      drag = { x: e.clientX, y: e.clientY, moved: false, b: e.button };
      try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (err) { }
    });
    addEventListener('mousemove', e => {
      if (!GAME.started || GAME.paused) return;
      if (document.pointerLockElement === cv) { this.look(e.movementX, e.movementY, 0.0025); return; }
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
        if (drag.moved) { this.look(dx, dy, 0.005); drag.x = e.clientX; drag.y = e.clientY; }
      }
    });
    addEventListener('mouseup', e => {
      if (e.button === 0) GAME.input.useHeld = false;
      if (drag && !drag.moved && !GAME.paused && document.pointerLockElement !== cv) { if (drag.b === 0) useHeld(false); else if (GAME.mode !== 'play') exitBuild(); }
      drag = null;
    });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => { GAME.cam.dist = clamp(GAME.cam.dist + Math.sign(e.deltaY) * 0.6, 2.2, 14); e.preventDefault(); }, { passive: false });
    // панели
    $('#panel').addEventListener('click', e => {
      const a = e.target.closest('[data-a]');
      if (a) { SFX.play('click'); const fn = this.acts[+a.dataset.a]; if (fn) fn(); return; }
      const tb = e.target.closest('[data-tab]');
      if (tb) { this.cur.active = tb.dataset.tab; this.refresh(); $('#pbody').scrollTop = 0; }
    });
    $('#pclose').onclick = () => this.close();
    for (let i = 0; i < 8; i++) $('#hs' + i).addEventListener('click', () => { GAME.sel = i; if (GAME.fishing) endFishing(); });
    const top = { tInv: () => this.openInventory(), tBuild: () => this.openBuild(), tMap: () => this.openMap(), tMenu: () => this.openMenu() };
    for (const k in top) $('#' + k).onclick = () => { if (this.cur) this.close(); top[k](); };
    // сенсор
    let joyId = null, jc = null, lookId = null, lp = null;
    const joy = $('#joy'), knob = $('#knob'), JR = 50;
    cv.addEventListener('touchstart', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.4 && t.clientY > innerHeight * 0.35 && joyId === null) {
          joyId = t.identifier; jc = { x: t.clientX, y: t.clientY };
          joy.style.left = (t.clientX - 60) + 'px'; joy.style.top = (t.clientY - 60) + 'px'; joy.style.opacity = 1;
        } else if (lookId === null) { lookId = t.identifier; lp = { x: t.clientX, y: t.clientY }; }
      }
    }, { passive: false });
    cv.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          let dx = t.clientX - jc.x, dy = t.clientY - jc.y; const l = Math.hypot(dx, dy);
          if (l > JR) { dx = dx / l * JR; dy = dy / l * JR; }
          knob.style.transform = `translate(${dx}px,${dy}px)`;
          GAME.input.r = dx / JR; GAME.input.f = -dy / JR;
          GAME.input.sprint = this.sprintToggle || l > JR * 1.6;
        } else if (t.identifier === lookId) {
          this.look(t.clientX - lp.x, t.clientY - lp.y, 0.007); lp = { x: t.clientX, y: t.clientY };
        }
      }
    }, { passive: false });
    const tend = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) { joyId = null; GAME.input.f = GAME.input.r = 0; knob.style.transform = ''; joy.style.opacity = 0.35; GAME.input.sprint = this.sprintToggle; }
        if (t.identifier === lookId) lookId = null;
      }
    };
    cv.addEventListener('touchend', tend); cv.addEventListener('touchcancel', tend);
    const tb = (id, down, up) => {
      const el = $(id);
      el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); el.classList.add('pr'); down(); }, { passive: false });
      const u = e => { e.preventDefault(); el.classList.remove('pr'); if (up) up(); };
      el.addEventListener('touchend', u, { passive: false }); el.addEventListener('touchcancel', u, { passive: false });
    };
    tb('#bUse', () => { GAME.input.useHeld = true; useHeld(false); }, () => { GAME.input.useHeld = false; });
    tb('#bE', () => doInteract());
    tb('#bJump', () => { GAME.input.jump = true; });
    tb('#bRun', () => { this.sprintToggle = !this.sprintToggle; GAME.input.sprint = this.sprintToggle; $('#bRun').classList.toggle('on', this.sprintToggle); });
    tb('#bRot', () => { GAME.buildRot = (GAME.buildRot + 1) % 4; });
    tb('#bExit', () => exitBuild());
  },
  look(dx, dy, s) {
    GAME.cam.yaw -= dx * s;
    GAME.cam.pitch = clamp(GAME.cam.pitch + dy * s, -0.35, 1.25);
  },
};

// ---------- Главный цикл ----------
(function main() {
  UI3.initInput();
  HERO.load();
  UI3.showTitle();
  addEventListener('resize', resize3);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    try {
      update3(dt);
      render3(dt);
      UI3.hud(dt);
    } catch (e) { console.error(e); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  addEventListener('beforeunload', () => saveGame3(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame3(true); });
})();
