// Сохранения в аккаунте. Когда игра открыта страницей в приложении Claude, ячейки хранятся ещё и в личном разделе
// базы этой страницы: его видит только сам игрок, зато на любом своём устройстве. Вне такого окна модуль молчит.
// У каждого устройства своё автосохранение, поэтому телефон и компьютер не затирают игру друг другу.
import { clean } from './store.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms)), EVERY = 45000, FATAL = ['revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'invalid_argument', 'quota_exceeded', 'transform_error'];

export class Cloud {
  constructor(store, touch, onChange) { this.store = store; this.onChange = onChange; this.kind = touch ? 'phone' : 'pc'; this.dev = store.device(this.kind); this.on = false; this.col = null; this.todo = new Set(); this.busy = false; this.now = ''; this.sent = -1e9; this.timer = 0; store.onWrite = (slot) => this.push(slot); }
  get here() { return !!window.claude?.use; }
  async start() {
    if (!this.here) return;
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), id = user && (await user.id()); if (!db || !id) return;
      this.col = db.collection('data/users/' + id); this.col.onSnapshot((s) => this.take(s), () => { this.on = false; this.onChange?.(); });
    } catch { this.on = false; }
  }
  /** Состояние базы: берём то, что новее местного, и отправляем то, чего в ней ещё нет. */
  take(snap) {
    if (snap.metadata.fromCache) return; const st = this.store, first = !this.on, have = new Set(), was = JSON.stringify([...st.far.keys(), st.latest()?.at]); this.on = true; st.far.clear();
    for (const d of snap.docs) {
      const m = /^(auto|s)-?([a-z0-9]+)$/.exec(d.id), v = d.data(); if (!m || !v) continue; const mt = +v.mt || 0; let s = null; if (!v.gone) { try { s = clean(JSON.parse(v.json)); } catch { /* запись испорчена */ } if (!s) continue; }
      if (m[1] === 'auto' && m[2] !== this.dev) { if (s) st.far.set(d.id, { ...s, kind: v.kind === 'phone' ? 'phone' : 'pc' }); continue; }
      const slot = m[1] === 'auto' ? 'auto' : m[2]; if (!['auto', '1', '2', '3'].includes(slot)) continue; have.add(slot); if (d.metadata?.hasPendingWrites || (slot === 'auto' && !first) || this.todo.has(slot) || this.now === slot) continue;
      const mine = st.mt(slot); if (mt > mine) st.accept(slot, s, mt); else if (mt < mine) { this.rescue(slot, s, v); this.push(slot); }
    }
    if (first) for (const slot of ['auto', '1', '2', '3']) if (!have.has(slot) && st.slot(slot)) this.push(slot);
    if (JSON.stringify([...st.far.keys(), st.latest()?.at]) !== was || first) this.onChange?.();
  }
  /** До ответа базы успели начать другую игру: прежнюю не затираем, а откладываем отдельной записью. */
  rescue(slot, s, v) { const now = this.store.slot(slot); if (slot !== 'auto' || !s || !now || s.stats.time < 60 || (s.name === now.name && s.seed === now.seed)) return; this.col.doc('auto-' + Math.random().toString(36).slice(2, 10).padEnd(8, 'a')).set({ mt: v.mt, kind: v.kind, json: v.json }).catch(() => {}); }
  /** Поставить ячейку в очередь. Автосохранение уходит не чаще раза в 45 секунд, остальное — сразу. */
  push(slot, now = false) { if (!this.on) return; this.todo.add(slot); const w = slot === 'auto' && !now ? Math.max(0, this.sent + EVERY - performance.now()) : 0; if (!w) { this.pump(); return; } if (!this.timer) this.timer = setTimeout(() => { this.timer = 0; this.pump(); }, w); }
  async pump() {
    if (this.busy) return; this.busy = true;
    try { while (this.on && this.todo.size) { const slot = this.todo.values().next().value; this.todo.delete(slot); if (slot === 'auto') this.sent = performance.now(); this.now = slot; await this.send(slot); this.now = ''; } } finally { this.busy = false; this.now = ''; }
  }
  async send(slot) {
    const st = this.store, s = st.slot(slot), far = slot.startsWith('auto-'), id = far ? slot : slot === 'auto' ? 'auto-' + this.dev : 's' + slot, mt = far ? Date.now() : st.mt(slot) || s?.at || Date.now(), body = s ? { mt, kind: this.kind, json: JSON.stringify({ ...s, shot: '' }) } : { mt, gone: true };
    for (let n = 0; n < 3; n++) { try { await this.col.doc(id).set(body); return; } catch (e) { if (FATAL.includes(e?.code)) { this.on = false; this.onChange?.(); return; } if (n < 2) await wait((e?.code === 'resource_exhausted' ? 15000 : 1500) + Math.random() * 2500); } }
  }
}
