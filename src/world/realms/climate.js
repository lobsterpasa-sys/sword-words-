// Климат пяти королевств. Порядок — как в geo.js: Эстерхолд, Вальдмар, Тирнвальд, Сахрим, Лорентия.
// rain — сила осадков, often — насколько они чаще обычного, cold и ground — холод и снег на земле [летом, зимой], snowy 1 — осадки всегда снегом, dry 1 — никогда
// снегом; fog — насколько редок туман, mist — его густота, sand — песчаный ветер.

const TEMPERATE = { rain: 1, often: 0, cold: [0, 1], ground: [0, 1], snowy: 0, dry: 0, autumn: 1, cover: 1, fog: 0.7, mist: 0.8, wind: 0.22, sand: 0 };
export const CLIMATES = [
  {},
  { often: 0.13, cold: [0.55, 1], ground: [0.4, 1], snowy: 1, autumn: 0.7, fog: 0.66, mist: 0.9, wind: 0.3 },
  { often: 0.09, cover: 1.06, fog: 0.42, mist: 1, wind: 0.15, autumn: 0.85 },
  { rain: 0, cold: [0, 0], ground: [0, 0], dry: 1, autumn: 0, cover: 0.34, fog: 2, mist: 0, wind: 0.3, sand: 0.85 },
  { rain: 0.9, cold: [0, 0.3], ground: [0, 0], dry: 1, autumn: 0.45, cover: 0.85, fog: 0.62, mist: 0.7, wind: 0.34 },
].map((z) => ({ ...TEMPERATE, ...z }));

/** Климат места: у границы два климата плавно смешиваются. K — доли королевств (сумма 1). */
export function mixClimate(K, out) {
  for (const k in TEMPERATE) { if (Array.isArray(TEMPERATE[k])) { let a = 0, b = 0; for (let i = 0; i < 5; i++) { a += K[i] * CLIMATES[i][k][0]; b += K[i] * CLIMATES[i][k][1]; } out[k][0] = a; out[k][1] = b; } else { let a = 0; for (let i = 0; i < 5; i++) a += K[i] * CLIMATES[i][k]; out[k] = a; } } return out;
}
