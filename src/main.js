import { Game } from './game/game.js';

// Точка входа: одна игра на страницу.
const game = new Game(document.getElementById('c'), document.getElementById('ui')); window.PK = game;
let begun = false; const begin = (d) => { if (begun) return; begun = true; game.start(d?.save).catch((e) => { console.error(e); game.ui.fatal('Игра не запустилась', `Попробуйте обновить страницу. Подробность для разработчика: ${e?.message || e}`); }); };

// Если страницу с игрой обновили, пока она открыта, продолжаем с того же места.
const hot = window.claude?.hot; try { hot?.snapshot?.(() => (game.state === 'play' && !game.busy ? { save: game.pack(false) } : {})); } catch { /* окно без обновления на ходу */ }
if (hot?.ready) { try { hot.ready(begin); } catch { begin(hot.data); } setTimeout(begin, 4000); } else begin(hot?.data);
