// Первые подсказки: появляются к месту и исчезают, когда герой уже научился.

// первая строка — для клавиатуры (k — как подписана клавиша действия), вторая — для пальца
const TEXT = {
  move: [(k) => `${k('fwd')}, ${k('left')}, ${k('back')}, ${k('right')} — идти, мышь — смотреть`, 'Джойстик — идти, пустое место экрана — смотреть'],
  run: [(k) => `${k('run')} — бежать, ${k('jump')} — прыгнуть`, 'Отведите джойстик за край круга, чтобы бежать'],
  greet: [(k) => `Подойдите к жителю и нажмите ${k('use')}: с ним можно говорить о чём угодно`, 'Нажмите на облачко рядом с жителем: ему можно написать что угодно'],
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
    this.t += dt; this.wait -= dt; if (this.wait > 0) return; const g = this.g, s = g.stats, c = g.interact.cur; if (!this.done.move) { this.show('move'); return; } if (s.dist < 5) return; if (!this.done.run && this.show('run')) return; if (!this.done.map && s.dist > 60 && this.show('map')) return; if (!this.done.greet && c?.kind === 'man' && this.show('greet')) return; if (!this.done.door && c?.kind === 'door' && c.bad && this.show('door')) return;
    if (!this.done.lamp && (g.clock.min > 1215 || g.clock.min < 270) && !g.lantern && !g.city.rooms.cur && this.show('lamp')) return; if (!this.done.wait && s.time > 420 && this.show('wait')) return; if (!this.done.view && s.time > 260 && this.show('view')) return;
  }
}
