import { RNG } from '../core/rng.js';

// Тихая лютня. Струны — алгоритм Карплуса — Стронга, мелодии складываются из коротких мотивов в старинных ладах.

const MODES = { dorian: [0, 2, 3, 5, 7, 9, 10], mixo: [0, 2, 4, 5, 7, 9, 10], aeol: [0, 2, 3, 5, 7, 8, 10], ion: [0, 2, 4, 5, 7, 9, 11] };

export class Lute {
  constructor(ctx, out) { this.c = ctx; this.n = new Map(); const w = ctx.createGain(); w.gain.value = 0.55; w.connect(out); this.out = w; this.hall(out); this.next = ctx.currentTime + 7; this.q = []; this.i = 0; this.count = 0; this.on = true; }
  /** Короткое эхо каменного зала: несколько отражений с затуханием. */
  hall(out) { const c = this.c, g = c.createGain(); g.gain.value = 0.22; this.wet = g; for (const [t, k] of [[0.043, 0.5], [0.071, 0.42], [0.113, 0.34], [0.171, 0.26], [0.247, 0.18]]) { const d = c.createDelay(0.5), a = c.createGain(), f = c.createBiquadFilter(); d.delayTime.value = t; a.gain.value = k; f.type = 'lowpass'; f.frequency.value = 2600; g.connect(d); d.connect(f); f.connect(a); a.connect(out); } }
  string(m) {
    let b = this.n.get(m); if (b) return b; const R = 22050, f = 440 * 2 ** ((m - 69) / 12), len = Math.floor(R * (m < 52 ? 2.6 : 2.0)); b = this.c.createBuffer(1, len, R); const d = b.getChannelData(0), P = R / f, N = Math.floor(P - 0.5), fr = P - 0.5 - N, a = (1 - fr) / (1 + fr), buf = new Float32Array(N); let s = 1 + m * 7919; for (let i = 0; i < N; i++) { s = (s * 16807) % 2147483647; buf[i] = (s / 1073741823 - 1); } for (let k = 0; k < 2; k++) { let p = buf[N - 1]; for (let i = 0; i < N; i++) { const v = (buf[i] + p) / 2; p = buf[i]; buf[i] = v; } } // мягкий щипок
    const pick = Math.max(1, Math.floor(N * 0.18)), src = buf.slice(); for (let i = 0; i < N; i++) buf[i] = src[i] - 0.7 * src[(i + N - pick) % N]; let j = 0, x1 = 0, y1 = 0, last = 0, mx = 0; const damp = m < 52 ? 0.9975 : 0.9955; for (let i = 0; i < len; i++) { const v = buf[j], lp = 0.5 * (v + last) * damp; last = v; const y = a * lp + x1 - a * y1; x1 = lp; y1 = y; buf[j] = y; j = (j + 1) % N; d[i] = v; mx = Math.max(mx, Math.abs(v)); } for (let i = 0; i < len; i++) d[i] = d[i] / (mx || 1) * Math.min(1, (len - i) / 3000); this.n.set(m, b); return b;
  }
  pluck(m, t, v) { const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.string(m); g.gain.value = v; s.connect(g); g.connect(this.out); g.connect(this.wet); s.start(t); }
  /** Пьеса: мотивы A и B, повтор AABBA, каданс на тонике. */
  piece(w) {
    const r = new RNG('пьеса' + w.seed + ':' + this.count++), night = w.night > 0.5, mode = night ? r.pick(['aeol', 'dorian']) : r.pick(['dorian', 'mixo', 'ion', 'dorian']), S = MODES[mode], root = r.pick(night ? [50, 52, 53] : [55, 57, 53, 50]), beat = night ? r.range(0.4, 0.5) : r.range(0.27, 0.35), three = r.chance(0.55), bar = three ? 6 : 8, note = (d) => root + 12 * Math.floor(d / 7) + S[((d % 7) + 7) % 7];
    const RY = three ? [[2, 1, 2, 1], [3, 2, 1], [1, 1, 1, 3], [2, 1, 3], [3, 3]] : [[2, 2, 2, 2], [3, 1, 2, 2], [1, 1, 2, 4], [2, 1, 1, 4], [4, 2, 2]], prog = r.pick([[0, 3, 4, 0], [0, 6, 3, 0], [0, 4, 5, 4], [0, 2, 3, 4]]);
    const part = (hi) => { const L = []; let d = hi ? 11 : 7; const rh = r.pick(RY), rh2 = r.pick(RY); for (let b = 0; b < 8; b++) { const ch = prog[b % 4] + 7, R = b % 4 === 3 ? r.pick([RY[RY.length - 1], RY[3]]) : b % 2 ? rh2 : rh; let t = 0; for (let k = 0; k < R.length; k++) { if (k === 0) { const T = [ch, ch + 2, ch + 4, ch - 3]; d = T.reduce((a, q) => (Math.abs(q - d) < Math.abs(a - d) ? q : a)); } else d += r.weighted([[1, 5], [-1, 6], [2, 1.6], [-2, 2], [0, 1.2]]); d = Math.max(4, Math.min(16, d)); if (b === 7 && k === R.length - 1) d = 7; L.push([b * bar + t, d, R[k]]); t += R[k]; } } return L; };
    const A = part(false), B2 = part(true), form = r.pick([[A, A, B2, A], [A, B2, A], [A, A, B2, B2, A]]), Q = []; let t0 = 0; for (const F of form) { for (const [t, d, l] of F) { Q.push([t0 + t, note(d), 0.3 + (t % bar === 0 ? 0.08 : 0) + Math.min(0.06, l * 0.02)]); if (r.chance(0.07) && l > 1) Q.push([t0 + t + 0.5, note(d + 1), 0.16]); } for (let b = 0; b < 8; b++) { const c = b === 7 ? 0 : prog[b % 4], T = t0 + b * bar; Q.push([T, note(c) - 12, 0.32]); Q.push([T + (three ? 3 : 4), note(c + 4) - 12, 0.2]); if (!night || r.chance(0.5)) { Q.push([T + (three ? 2 : 2), note(c + 2), 0.12]); Q.push([T + (three ? 5 : 6), note(c + 4), 0.12]); } } t0 += 8 * bar; }
    Q.push([t0, note(0) - 12, 0.32], [t0 + 0.12, note(4) - 12, 0.24], [t0 + 0.24, note(7), 0.24], [t0 + 0.36, note(9), 0.2]); Q.sort((a, b) => a[0] - b[0]); return { Q, beat, len: (t0 + 6) * beat };
  }
  update(w) {
    const t = this.c.currentTime; if (!this.cur) { if (t < this.next || !this.on) return; const p = this.piece(w); this.cur = { ...p, t0: t + 0.3, i: 0 }; this.r = new RNG(this.count * 31); } const c = this.cur; while (c.i < c.Q.length) { const [b, m, v] = c.Q[c.i], at = c.t0 + b * c.beat; if (at > t + 0.6) break; if (at > t - 0.1) this.pluck(m, Math.max(t, at + this.r.range(-0.012, 0.014)), v * this.r.range(0.85, 1.05)); c.i++; } if (t > c.t0 + c.len) { this.cur = null; this.next = t + 35 + this.r.next() * 70; }
  }
}
