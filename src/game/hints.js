// Первые подсказки: появляются к месту и исчезают, когда герой уже научился.

// первая строка — для клавиатуры (k — как подписана клавиша действия), вторая — для пальца
const TEXT = {
  move: [(k) => `${k('fwd')}, ${k('left')}, ${k('back')}, ${k('right')} — идти, мышь — смотреть`, 'Джойстик — идти, пустое место экрана — смотреть'],
  run: [(k) => `${k('run')} — бежать, ${k('jump')} — прыгнуть`, 'Отведите джойстик за край круга, чтобы бежать'],
  greet: [(k) => `Подойдите к жителю и нажмите ${k('use')}: с ним можно говорить о чём угодно`, 'Нажмите на облачко рядом с жителем: ему можно написать что угодно'],
  chat: [(k) => `${k('chat')} — открыть разговор в любой миг и написать что угодно. Можно окликнуть человека по имени`, 'Строка «Написать…» слева вверху всегда под рукой: пишите что угодно, ответит тот, кто рядом'],
  belt: [(k) => `Клавиши 1–8 — вещи на поясе, ${k('item')} — применить вещь, ${k('bag')} — рюкзак`, 'Пояс внизу: нажмите на вещь, чтобы взять её в руку. Крайняя ячейка — рюкзак'],
  box: ['Чужие сундуки тоже открываются. Но за кражей зовут стражу', 'Чужие сундуки тоже открываются. Но за кражей зовут стражу'],
  stolen: ['Вещи с красной точкой краденые, лавочники их не берут. Спросите в трактире, кто скупает краденое', 'Вещи с красной точкой краденые, лавочники их не берут. Спросите в трактире, кто скупает краденое'],
  shop: ['В лавке можно купить, продать и поторговаться. В другой стране цены другие', 'В лавке можно купить, продать и поторговаться. В другой стране цены другие'],
  bed: ['Спать можно в комнате трактира: спросите хозяина о ночлеге', 'Спать можно в комнате трактира: спросите хозяина о ночлеге'],
  door: ['Это чужой дом. Постучите: могут и пригласить', 'Это чужой дом. Постучите: могут и пригласить'],
  map: [(k) => `${k('map')} — карта города и материка, ${k('journal')} — журнал`, 'Карта и журнал — кнопки справа вверху'],
  lamp: [(k) => `Темнеет. ${k('lantern')} — зажечь фонарь`, 'Темнеет. Зажгите фонарь кнопкой справа внизу'],
  wait: [(k) => `${k('wait')} — подождать до нужного часа`, 'Нажмите на часы слева вверху, чтобы подождать'],
  view: ['С башен и стен видно новые места. Поднимитесь повыше', 'С башен и стен видно новые места. Поднимитесь повыше'],
};

export class Hints {
  constructor(game) { this.g = game; this.done = {}; this.t = 0; this.wait = 3; }
  load(d) { this.done = { ...d }; this.t = 0; this.wait = 3.5; }
  did(k) { this.done[k] = 1; }
  show(k) { if (this.done[k]) return false; this.done[k] = 1; this.wait = 9; if (this.g.set.hints) { const t = TEXT[k][this.g.input.touch ? 1 : 0]; this.g.ui.toast(typeof t === 'function' ? t((a) => this.g.ui.key(a)) : t, '', 6.5); } return true; }
  update(dt) {
    this.t += dt; this.wait -= dt; if (this.wait > 0) return; const g = this.g, s = g.stats, c = g.interact.cur; if (!this.done.move) { this.show('move'); return; } if (s.dist < 5) return; if (!this.done.run && this.show('run')) return; if (!this.done.map && s.dist > 60 && this.show('map')) return; if (!this.done.greet && c?.kind === 'man' && this.show('greet')) return; if (!this.done.stolen && g.bag.slots.some((q) => q?.w) && this.show('stolen')) return; if (!this.done.door && c?.kind === 'door' && c.bad && this.show('door')) return; if (!this.done.shop && c?.kind === 'man' && c.alt && this.show('shop')) return; if (!this.done.box && c?.kind === 'act' && c.o.type === 'box' && this.show('box')) return; if (!this.done.belt && s.time > 75 && this.show('belt')) return; if (!this.done.chat && s.time > 150 && this.show('chat')) return; if (!this.done.bed && s.time > 200 && (g.clock.min > 1140 || g.needs.rest < 45) && this.show('bed')) return;
    if (!this.done.lamp && (g.clock.min > 1215 || g.clock.min < 270) && !g.lantern && !g.city.rooms.cur && this.show('lamp')) return; if (!this.done.wait && s.time > 420 && this.show('wait')) return; if (!this.done.view && s.time > 260 && this.show('view')) return;
  }
}
