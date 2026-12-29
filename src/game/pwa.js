// Установка на экран устройства и работа без интернета.
import { App } from './app.js';

export class Pwa {
  constructor(onChange) {
    this.ev = null; this.ready = false; this.onChange = onChange; this.sw = !App.on && 'serviceWorker' in navigator && location.protocol.startsWith('http') && window.self === window.top; this.ios = /iPad|iPhone|iPod/.test(navigator.userAgent) && !navigator.standalone;
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.ev = e; onChange?.(); }); addEventListener('appinstalled', () => { this.ev = null; onChange?.(); });
    if (this.sw && window.PK_BUILD) { const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { this.ready = true; onChange?.(); }).catch(() => { this.sw = false; }); if (had) navigator.serviceWorker.addEventListener('controllerchange', () => this.tip?.('Вышла новая версия игры. Она включится при следующем запуске')); } else this.sw = false;
  }
  get inApp() { return App.on || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true; }
  get can() { return !this.inApp && (!!this.ev || (this.ios && this.sw)); }
  async install() { if (this.ev) { const e = this.ev; this.ev = null; e.prompt(); await e.userChoice.catch(() => null); this.onChange?.(); } else if (this.ios) this.tip?.('В Safari нажмите «Поделиться», затем «На экран „Домой“»'); }
  state() { return App.on ? 'Да, это приложение' : window.PK_SINGLE ? 'Да, вся игра в одном файле' : window.PK_PAGE ? 'На этой странице нужен интернет' : this.ready ? 'Готова: игра сохранена на устройстве' : this.sw ? 'Сохраняется на устройство…' : 'Недоступна в этом окне'; }
}
