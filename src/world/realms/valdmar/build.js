import { buildYards } from '../../city/yards.js';
import { Path } from '../../../core/math.js';
import { VALD } from '../lands.js';
import { southWall } from './gate.js';
import { buildHall } from './hall.js';
import { shrine, mine, crags } from './rock.js';
import { buildTown } from './town.js';
import { Terrace, grandStair, channel, archBridge, logBridge, cliffFall } from './terrace.js';

// Сборка Рудхейма: террасы и вода, стена с воротами, Чертог, скала, торг и мастерские.

export function* buildRudheim(env) {
  const { plan } = env, S = plan.site, B = S.base, T = VALD.T; terraces(env, B, T); yield [0.56, 'Складываем террасы']; southWall(env); yield [0.62, 'Поднимаем стену и ворота']; buildHall(env); yield [0.68, 'Режем столбы Чертога']; shrine(env); mine(env); crags(env); yield [0.74, 'Рубим вход в скалу'];
  yield* buildYards(env); yield* buildTown(env); yield [0.82, 'Развешиваем фонари'];
}

/** Подпорные стены, лестницы, ручей, водопады, мосты. */
function terraces(env, B, T) {
  const { plan } = env, L1 = VALD.L1, L2 = VALD.L2, w1 = VALD.width(52) + 7, w2 = VALD.width(-47) + 7;
  const lo = new Terrace(env, L1, B + T[1], [-w1, w1], [[-5.9, 5.9, 'stair'], [79.6, 87.6, 'ramp']], [-59, -55], { bay: (x) => (Math.abs(x) < 15 ? 2 : Math.abs(Math.round(x / 7.4)) % 3 === 1 ? 1 : 0) }), up = new Terrace(env, L2, B + T[2], [-w2, w2], [[-5.9, 5.9, 'stair'], [-89.6, -80.2, 'ramp']], [-61, -57], { bay: (x) => (Math.abs(x) < 15 ? 2 : Math.abs(Math.round(x / 7.4)) % 3 === 1 ? 4 : 0) });
  grandStair(env, 82, 59, B + 0.9, B + T[1]); grandStair(env, -18, -41, B + T[1], B + T[2]);
  // мосты раньше ручья: у них берег без бортов
  const br = [archBridge(env, -59.05, 106.5, Math.atan2(20, 1.9), 2.2), archBridge(env, -57, 11.4, Math.atan2(19, -1.5), 2.3), archBridge(env, -60, -63.6, Math.atan2(18, -5.5), 2.4), logBridge(env, -60, 134.5, Math.atan2(13, 2.5), 1.7)];
  // ручей: тремя участками от скалы до пруда
  const P = new Path(VALD.stream), cut = (z0, z1) => { const pts = []; for (let s = 0; s <= P.len; s += 0.5) { const q = P.at(s); if (q.z >= z0 && q.z <= z1) pts.push([q.x, q.z]); } const out = [pts[0]]; for (const p of pts) if (Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) >= 3.4) out.push(p); if (Math.hypot(pts[pts.length - 1][0] - out[out.length - 1][0], pts[pts.length - 1][1] - out[out.length - 1][1]) > 0.6) out.push(pts[pts.length - 1]); return out; };
  const a = up.mouthAt, b = lo.mouthAt, Q = VALD.pool, D = VALD.pond; channel(env, cut(-128.6, a.z - 4.3), { bridges: br, y1: a.top - 0.62 }); channel(env, cut(a.z + 7.2, b.z - 4.3), { bridges: br, y0: a.low - 0.55, y1: b.top - 0.62, v: 60 }); channel(env, cut(b.z + 7.2, 214), { bridges: br, y0: b.low - 0.55, v: 120, wild: (x, z) => z > 170 });
  // озерцо под скалой и пруд за стеной
  const yp = env.gy(Q[0] + 9.5, Q[1] + 6) - 0.5; const W = env.water; W.mat('plain', '#2f6672', { ao: 0.8, gloss: 0.3 }); W.cyl(Q[0], yp - 0.01, Q[1], Q[2] + 1.6, Q[2] + 1.6, 0.01, 22); cliffFall(env, -66, -166, -141, 2.6, yp); W.mat('plain', '#2f6672', { ao: 0.8, gloss: 0.14 }); W.cyl(D[0], env.gy(D[0] + D[2] + 3, D[1]) - 0.62, D[1], D[2] + 2.5, D[2] + 2.5, 0.01, 26);
}
