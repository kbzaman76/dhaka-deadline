/**
 * Walk check of the metro on the finished city map: DEADLINE_MAP=city npx tsx dev/metro-walk.ts [station]
 * 1) a body walks every street stair, stair, escalator, gate and end step, up and down, with the real stepMove; 2) a flood from the street proves that all loot is reachable
 * and that nobody gets stuck; 3) bodies jump off the viaduct and fall on the roofs and must be able to walk away.
 */
import { ColliderWorld } from '../shared/colliders';
import { RADIUS, STAND_H, STEP_H } from '../shared/constants';
import { getCity, LAND_Y } from '../shared/map/dhaka/city';
import { metroWays } from '../shared/map/dhaka/landmarks/metro';
import { DECK_Y, METRO_LEN, PLAT_HALF, PLAT_Y, RISE, STATIONS, metroAt, metroNear } from '../shared/map/dhaka/train-path';
import { MAP_HX, MAP_HZ } from '../shared/map/dhaka/frame';
import { newMove, stepMove } from '../shared/physics';
const only = process.argv[2], city = getCity(), col: ColliderWorld = city.col, t0 = performance.now();
let bad = 0; const fail = (s: string) => { bad++; if (bad <= 70) console.log('  FAIL', s); };
const f1 = (...v: number[]) => v.map((q) => q.toFixed(1)).join(', ');
const headroom = (x: number, y: number, z: number) => col.ceiling(x, z, y + 0.55, RADIUS * 0.9) - y;
type P3 = [number, number, number];
if (process.env.SELFTEST) { // three faults this check must find: a box on the platform stair of Shahbag, a closed pit on its platform, a beam 1.6 m over an entrance stair
  const m = metroAt(STATIONS[0].s, { x: 0, z: 0, tx: 1, tz: 0 }), rot = Math.atan2(-m.tz, m.tx), box = (X: number, y: number, Z: number, hx: number, hy: number, hz: number) => col.add({ t: 'box', x: m.x + m.tx * X - m.tz * Z, y: LAND_Y + y + hy, z: m.z + m.tz * X + m.tx * Z, hx, hy, hz, rot, surf: 'brick' });
  box(4, 7.5, 5.9, 0.3, 1.5, 0.9); for (const [a, b, c, d] of [[-26, 3.3, 1.2, 0.1], [-26, 5.4, 1.2, 0.1], [-27.2, 4.35, 0.1, 1.1], [-24.8, 4.35, 0.1, 1.1]]) box(a, 13.6, b, c, 0.95, d); box(22, 3.2 + 1.6, -7.7, 0.3, 0.2, 0.8);
}
for (const S of STATIONS) {
  if (only && S.id !== only) continue;
  const m = metroAt(S.s, { x: 0, z: 0, tx: 1, tz: 0 }), wx = (x: number, z: number) => m.x + m.tx * x - m.tz * z, wz = (x: number, z: number) => m.z + m.tz * x + m.tx * z, C = LAND_Y + RISE.conc, n0 = bad;
  const local = (x: number, z: number) => [(x - m.x) * m.tx + (z - m.z) * m.tz, -(x - m.x) * m.tz + (z - m.z) * m.tx];
  const at = (x: number, y: number, z: number) => { const [a, b] = local(x, z); return `X ${a.toFixed(1)} Y ${(y - LAND_Y).toFixed(1)} Z ${b.toFixed(1)} (${f1(x, y, z)})`; };
  /** Walk through way points in station coordinates; y only checks the height reached. */
  const walk = (name: string, pts: P3[], sprint = false) => {
    const s = newMove(wx(pts[0][0], pts[0][2]), LAND_Y + pts[0][1], wz(pts[0][0], pts[0][2])); s.y = col.ground(s.x, s.z, s.y + STEP_H); s.grounded = true;
    if (Math.abs(s.y - LAND_Y - pts[0][1]) > 0.4) return fail(`${S.id} ${name}: start ${at(s.x, s.y, s.z)} is not at Y ${pts[0][1]}`);
    let low = 9;
    for (let i = 1; i < pts.length; i++) {
      const gx = wx(pts[i][0], pts[i][2]), gz = wz(pts[i][0], pts[i][2]); let k = 0; const far = Math.hypot(gx - s.x, gz - s.z);
      for (; k < 40 + (far / 4) * 40; k++) { const dx = gx - s.x, dz = gz - s.z; if (Math.hypot(dx, dz) < 0.3) break; stepMove(s, { mx: 0, mz: 1, yaw: Math.atan2(-dx, -dz), jump: false, crouch: false, sprint, ads: false, speedMul: 1 }, 0.05, col); low = Math.min(low, headroom(s.x, s.y, s.z)); }
      if (Math.hypot(gx - s.x, gz - s.z) > 0.35) return fail(`${S.id} ${name}: stuck on the way to point ${i} (${pts[i]}) at ${at(s.x, s.y, s.z)}`);
      if (Math.abs(s.y - LAND_Y - pts[i][1]) > 0.45) return fail(`${S.id} ${name}: point ${i} (${pts[i]}) reached at ${at(s.x, s.y, s.z)}`);
    }
    if (low < 2.4) fail(`${S.id} ${name}: head room only ${low.toFixed(2)}`);
  };
  const both = (name: string, pts: P3[]) => { walk(name + ' up', pts); walk(name + ' down', [...pts].reverse()); walk(name + ' run', pts, true); };
  const W = S.w, lane = (5 + W - 0.22) / 2; let routes = 0;
  for (const w of metroWays(S.id)) { // street -> landing -> hall, along each lane
    for (const dz of w.wide ? [-0.65, 0.75] : [0]) { const z = w.z + dz; both(`street stair ${w.side > 0 ? 'right' : 'left'} ${w.end > 0 ? 'east' : 'west'}`, [[w.foot - w.climb * 1.1, 0, z], [w.foot + w.climb * 4.5, 3.2, z], [w.door, 6.4, z], [w.door, 6.4, w.side * (W - 1.5)], [w.end * 17.2, 6.4, 0]]); routes++; }
  }
  for (const s of [-1, 1]) {
    both(`stair ${s > 0 ? 2 : 1}`, [[0, 6.4, s * 4], [s * 0.3, 6.4, s * lane], [s * 6.7, 10, s * lane], [s * 13, 13.6, s * lane], [s * 14, 13.6, s * 4]]);
    both(`escalator ${s > 0 ? 2 : 1}`, [[-s * 13.4, 6.4, s * lane], [-s * 7, 10.2, s * lane], [-s * 1.6, 13.6, s * lane], [-s * 1.2, 13.6, s * 4]]);
    for (const e of [-1, 1]) { both(`end gate ${s > 0 ? 2 : 1} ${e}`, [[e * (PLAT_HALF + 2.9), RISE.deck, s * 1], [e * (PLAT_HALF + 2.9), RISE.deck, s * 3.74], [e * (PLAT_HALF - 1.2), 13.6, s * 3.74], [e * 21.5, 13.6, s * 3.74]]); both(`fare gate ${s} ${e}`, [[e * 12.6, 6.4, s * 2.6], [e * 16.4, 6.4, s * 2.6]]); }
    routes += 6;
  }
  console.log(`${S.id}: routes ${routes}, failures ${bad - n0}`);

  // ---- flood
  const G = 0.4, DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], X: number[] = [], Y: number[] = [], Z: number[] = [], back: number[][] = [], onFoot: boolean[] = [], ids = new Map<number, number>(), queue: number[] = [];
  const inside = (x: number, z: number) => { const [a, b] = local(x, z); return Math.abs(a) < 44 && Math.abs(b) < 15; };
  const visit = (x: number, y: number, z: number, from: number, w: boolean) => {
    const k = (Math.round((x - m.x) / G) + 400) * 1e6 + (Math.round((z - m.z) / G) + 400) * 1000 + Math.round((y + 10) / 0.5); let i = ids.get(k);
    if (i === undefined) { i = X.length; ids.set(k, i); X.push(x); Y.push(y); Z.push(z); back.push([]); onFoot.push(w); queue.push(i); } else if (w && !onFoot[i]) { onFoot[i] = true; queue.push(i); }
    if (from >= 0 && from !== i) back[i].push(from); return i;
  };
  const roots: number[] = []; for (let a = -42; a <= 42; a += 2) for (const b of [-13.5, 13.5, -3, 3]) { const x = wx(a, b), z = wz(a, b), y = col.ground(x, z, LAND_Y + 0.6); if (y < LAND_Y + 0.5 && !col.resolve({ x, z }, y, STAND_H, RADIUS, STEP_H)) roots.push(visit(x, y, z, -1, true)); }
  const p = { x: 0, z: 0 };
  const go = (i: number, dx: number, dz: number, up: number): P3 | null => {
    let y = Y[i]; const y0 = y; p.x = X[i]; p.z = Z[i]; if (up && headroom(p.x, y, p.z) < STAND_H + up) return null;
    for (let s = 0; s < 2; s++) {
      p.x += (dx * G) / 2; p.z += (dz * G) / 2; col.resolve(p, up ? y0 : y, STAND_H + up, RADIUS, up || STEP_H);
      const g = col.ground(p.x, p.z, (up ? y0 + up : y + STEP_H) + 0.01);
      if (!up && g < y - 0.6) { if (headroom(p.x, g, p.z) < STAND_H) return null; return [p.x, g, p.z]; }
      y = g; if (headroom(p.x, y, p.z) < STAND_H - 0.01) return null;
    }
    return Math.hypot(p.x - X[i], p.z - Z[i]) < 0.12 ? null : [p.x, y, p.z];
  };
  for (let h = 0; h < queue.length; h++) { const i = queue[h]; if (!inside(X[i], Z[i])) continue; for (const [dx, dz] of DIR) { const a = go(i, dx, dz, 0); if (a) visit(a[0], a[1], a[2], i, onFoot[i] && a[1] > Y[i] - 0.6); if (!(a && Math.abs(a[1] - Y[i]) < 0.3 && Math.hypot(a[0] - X[i], a[2] - Z[i]) > G * 0.8)) { const b = go(i, dx, dz, 1.02); if (b && b[1] > Y[i] + 0.45) visit(b[0], b[1], b[2], i, false); } } }
  let ln = 0, lw = 0; for (const l of city.loot) { const [a, b] = local(l.x, l.z); if (Math.abs(a) > 41 || Math.abs(b) > 12) continue; ln++; let best = 9, w = false; for (let i = 0; i < X.length; i++) if (Math.abs(Y[i] - l.y) < 0.45) { const d = Math.hypot(X[i] - l.x, Z[i] - l.z); best = Math.min(best, d); if (d < 0.75 && onFoot[i]) w = true; } if (best > 0.75) fail(`${S.id} loot tier ${l.tier} at ${at(l.x, l.y, l.z)} unreachable`); if (w) lw++; }
  const out = new Uint8Array(X.length), q2 = [...roots]; for (const i of q2) out[i] = 1; for (let i = 0; i < X.length; i++) if (!out[i] && !inside(X[i], Z[i])) { out[i] = 1; q2.push(i); }
  for (let h = 0; h < q2.length; h++) for (const f of back[q2[h]]) if (!out[f]) { out[f] = 1; q2.push(f); }
  const groups: number[] = []; let stuck = 0; for (let i = 0; i < X.length; i++) if (!out[i]) { stuck++; if (!groups.some((g) => Math.hypot(X[g] - X[i], Z[g] - Z[i]) < 2.5 && Math.abs(Y[g] - Y[i]) < 1.5)) groups.push(i); }
  for (const g of groups) fail(`${S.id} pocket at ${at(X[g], Y[g], Z[g])}`);
  const lev = [0, 0, 0, 0]; for (let i = 0; i < X.length; i++) { const y = Y[i] - LAND_Y; if (onFoot[i]) lev[y < 1 ? 0 : Math.abs(y - RISE.conc) < 0.3 ? 1 : Math.abs(y - RISE.plat) < 0.3 ? 2 : Math.abs(y - RISE.deck) < 0.3 ? 3 : 0]++; }
  console.log(`  flood ${X.length} cells, on foot: hall ${lev[1]}, platforms ${lev[2]}, bed ${lev[3]}; loot ${ln} (${lw} on foot), pockets ${groups.length} (${stuck} cells)`);

  // ---- parachutes: a body falls on every spot of the station and must be able to walk away
  let falls = 0; for (let a = -38; a <= 38; a += 1.3) for (let b = -11; b <= 11; b += 0.9) { falls++; drop(wx(a, b), LAND_Y + 30, wz(a, b), 0, 0, (x, y, z) => at(x, y, z)); }
  console.log(`  falls ${falls}, failures ${bad - n0}`);
}
/** Let a body fall from a place with a sideways speed, then prove it can walk away. */
function drop(x: number, y: number, z: number, vx: number, vz: number, say: (x: number, y: number, z: number) => string) {
  const s = newMove(x, y, z); s.vx = vx; s.vz = vz; const still = { mx: 0, mz: 0, yaw: 0, jump: false, crouch: false, sprint: false, ads: false, speedMul: 1 };
  for (let i = 0; i < 90; i++) stepMove(s, i < 8 && (vx || vz) ? { ...still, mz: 1, yaw: Math.atan2(-vx, -vz) } : still, 0.05, col);
  const h = { ...s }; let far = 0; for (let k = 0; k < 8 && far < 0.8; k++) { Object.assign(s, h); for (let i = 0; i < 16; i++) stepMove(s, { ...still, mz: 1, yaw: (k * Math.PI) / 4, jump: i > 7 }, 0.05, col); far = Math.max(far, Math.hypot(s.x - h.x, s.z - h.z)); }
  if (far < 0.8) fail(`a body that fell to ${say(h.x, h.y, h.z)} cannot get away (${far.toFixed(2)} m)`);
  return h;
}
if (!only) { // ---- along the whole viaduct: walk the bed, jump over both parapets
  let jumps = 0, landed = 0, walls = 0; const n0 = bad;
  for (let s = 4; s < METRO_LEN; s += 3) {
    const a = metroAt(s, { x: 0, z: 0, tx: 1, tz: 0 }); if (Math.abs(a.x) > MAP_HX - 5 || Math.abs(a.z) > MAP_HZ - 5 || STATIONS.some((q) => Math.abs(q.s - s) < 38)) continue;
    const g = col.ground(a.x, a.z, DECK_Y + 0.6); if (Math.abs(g - DECK_Y) > 0.06) fail(`bed at s ${s}: ground ${(g - LAND_Y).toFixed(2)}`);
    for (const e of [-1, 1]) {
      const nx = -a.tz * e, nz = a.tx * e, x = a.x + nx * 2.3, z = a.z + nz * 2.3, m = newMove(x, DECK_Y, z); m.grounded = true; const yaw = Math.atan2(-nx, -nz); jumps++;
      for (let i = 0; i < 70; i++) stepMove(m, { mx: 0, mz: 1, yaw, jump: i < 30 && i % 9 === 4, crouch: false, sprint: false, ads: false, speedMul: 1 }, 0.05, col);
      if (m.y < DECK_Y - 3) { landed++; drop(m.x, m.y + 0.01, m.z, 0, 0, (X, Y, Z) => `s ${s} side ${e}: ${f1(X, Y - LAND_Y, Z)}`); } else walls++;
    }
  }
  // the bed end to end on foot, hugging the middle
  for (const [a, b] of [[160, 160]].concat(STATIONS.slice(1).map((q, i) => [STATIONS[i].s + 37, q.s - 37])).slice(1)) { const p0 = metroAt(a, { x: 0, z: 0, tx: 1, tz: 0 }), s = newMove(p0.x, DECK_Y, p0.z); s.grounded = true; let i = 0; for (; i < 6000; i++) { const q = metroNear(s.x, s.z); if (q.s > b) break; const t = metroAt(q.s + 3, { x: 0, z: 0, tx: 1, tz: 0 }); stepMove(s, { mx: 0, mz: 1, yaw: Math.atan2(-(t.x - s.x), -(t.z - s.z)), jump: false, crouch: false, sprint: true, ads: false, speedMul: 1 }, 0.05, col); if (Math.abs(s.y - DECK_Y) > 0.3) { fail(`walk on the bed: left it at s ${q.s.toFixed(0)}`); break; } } console.log(`  bed from s ${a} to ${b}: ${(i / 20).toFixed(0)} s at a run`); }
  console.log(`viaduct: ${jumps} jumps, ${landed} over the parapet, ${walls} held by a barrier, failures ${bad - n0}`);
}
void PLAT_Y; console.log(bad ? `NOT OK: ${bad} failures` : 'ALL OK', ((performance.now() - t0) / 1000).toFixed(1) + ' s'); process.exit(bad ? 1 : 0);
