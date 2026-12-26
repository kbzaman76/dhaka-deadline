/**
 * Headless walk check: npx tsx dev/structures-walk.ts [area]          (DEADLINE_MAP=city for Dhaka)
 * A standing body (radius 0.35, height 1.78) 1) is driven through every doorway from both sides with the real stepMove,
 * City: "open" as area checks only the open houses (shared/map/dhaka/open.ts), "marks" only the hand-made places.
 * 2) floods each area from outside to prove all loot is reachable, 3) must be able to get back out from everywhere it can reach.
 */
import { AREAS, getMap, MAP_NAME } from '../shared/map/index';
import { getDoors } from '../shared/map/structures';
import { LANDMARKS } from '../shared/map/dhaka/city';
import { DECK_Y, metroDist } from '../shared/map/dhaka/train-path';
import { RADIUS, STAND_H, STEP_H } from '../shared/constants';
import { newMove, stepMove } from '../shared/physics';

const only = process.argv[2], t0 = performance.now();
const city = MAP_NAME === 'city', map = getMap(), T = map.terrain, st = { loot: map.loot.filter((l) => l.area !== 'wild') }, doors = map.city?.doors ?? getDoors(), col = map.col;
/** Below this the bottom is under deep water. */
const DEEP = city ? 0 : -1.2;
if (process.env.SELFTEST) {
  // put back the two faults this check exists for: a sandbag pile behind a door, and a pillar 1.70 m over the last tower landing
  const d = doors[0], C = AREAS[0], box = (x: number, y: number, z: number, hx: number, hy: number, hz: number) => col.add({ t: 'box', x, y, z, hx, hy, hz, rot: 0, surf: 'brick' });
  box(d.x - d.nx * 0.9, d.y + 0.4, d.z - d.nz * 0.9, 0.85, 0.4, 0.55);
  box(C.x + 1.6 + 2.325, C.h + 0.34 + 6.8 + 1.5, C.z - 0.6 + 2.325, 0.575, 1.5, 0.575);
}
/** Footprints of the open houses: plain blocks that are neither drawn as closed boxes nor replaced by a hand-made place. */
const opened = (() => { if (!map.city) return []; const shut = new Set(map.city.blocks.map((b) => b.id)), gone = new Set(LANDMARKS.flatMap((l) => l.osm)), clear = LANDMARKS.flatMap((l) => l.clear ?? []), inn = (f: { x: number; z: number; hx: number; hz: number; rot: number }, x: number, z: number, pad: number) => { const c = Math.cos(f.rot), s = Math.sin(f.rot), dx = x - f.x, dz = z - f.z; return Math.abs(dx * c - dz * s) <= f.hx + pad && Math.abs(dx * s + dz * c) <= f.hz + pad; }; const l = map.city.plan.buildings.filter((b) => !shut.has(b.id) && !gone.has(b.id) && !clear.some((f) => inn(f, b.x, b.z, 0))); return l.map((b) => (x: number, z: number) => inn(b, x, z, 3.2)); })();
const isOpen = (x: number, z: number) => opened.some((f) => f(x, z)), wanted = (area: string, x: number, z: number, y = 0) => (!city || y < DECK_Y - 1 || metroDist(x, z) > 16) && (!only || (only === 'open' ? isOpen(x, z) : only === 'marks' ? !isOpen(x, z) : area === only)); // the stairs to the metro deck are too far apart for the squares below: dev/metro-walk.ts proves that part
let bad = 0; const cap = Number(process.env.CAP ?? 60);
const fail = (s: string) => { bad++; if (bad <= cap) console.log('  FAIL', s); };
const f1 = (...v: number[]) => v.map((q) => q.toFixed(1)).join(', ');
const headroom = (x: number, y: number, z: number) => col.ceiling(x, z, y + 0.55, RADIUS * 0.9) - y;

// ---- 1. doorways
let dn = 0;
for (const d of doors) {
  if (only && !wanted(d.area, d.x, d.z)) continue;
  dn++;
  for (const s of [1, -1]) {
    // s = 1 walks in from outside, -1 walks out
    const off = d.t / 2 + 0.62, m = newMove(d.x + d.nx * off * s, d.y, d.z + d.nz * off * s);
    m.y = col.ground(m.x, m.z, d.y + STEP_H); m.grounded = true;
    const q = { x: m.x, z: m.z }, where = `${d.area} door at ${f1(d.x, d.y, d.z)} ${s > 0 ? 'inward' : 'outward'}`;
    if (col.resolve(q, m.y, STAND_H, RADIUS, STEP_H) && Math.hypot(q.x - m.x, q.z - m.z) > 0.12) { fail(`${where}: standing spot in front is blocked`); continue; }
    if (headroom(m.x, m.y, m.z) < STAND_H) { fail(`${where}: head room ${headroom(m.x, m.y, m.z).toFixed(2)} in front`); continue; }
    const yaw = Math.atan2(d.nx * s, d.nz * s); // forward is -normal*s
    for (let i = 0; i < 22; i++) stepMove(m, { mx: 0, mz: 1, yaw, jump: false, crouch: false, sprint: false, ads: false, speedMul: 1 }, 0.05, col);
    const got = -((m.x - d.x) * d.nx + (m.z - d.z) * d.nz) * s;
    if (got < off - 0.1) fail(`${where}: stops ${got.toFixed(2)} m past the wall line, wanted ${(off - 0.1).toFixed(2)}`);
  }
}
console.log(`doorways ${dn}, failures ${bad}`);

// ---- 2 + 3. flood fill
const G = 0.4, DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
interface Zone { id: string; x: number; z: number; r: number }
const zones: Zone[] = city ? [] : AREAS.filter((a) => a.id !== 'beel').map((a) => ({ id: a.id, x: a.x, z: a.z, r: a.id === 'jele' ? 68 : a.r * 1.3 + 4 }));
if (city) { // cover every door and every piece of loot with squares of 48 m, flooded a little wider so that walls on the edge do not matter
  const need = new Map<string, Zone>(), add = (x: number, z: number, id: string) => { const i = Math.round(x / 48), j = Math.round(z / 48), k = i + ',' + j; if (!need.has(k)) need.set(k, { id: id + ' ' + k, x: i * 48, z: j * 48, r: 42 }); };
  for (const l of st.loot) if (wanted(l.area, l.x, l.z, l.y)) add(l.x, l.z, l.area); for (const d of doors) if (wanted(d.area, d.x, d.z, d.y)) add(d.x, d.z, d.area); const [part, of] = (process.env.SHARD ?? '0/1').split('/').map(Number); zones.push(...[...need.values()].filter((_, i) => i % of === part)); // SHARD=0/4 .. 3/4 to share the work between four processes
}
if (!city) for (const l of st.loot) if (!zones.some((z) => Math.hypot(l.x - z.x, l.z - z.z) < z.r)) zones.push({ id: l.area, x: l.x, z: l.z, r: 13 });
/** What this zone must answer for (the rest of it belongs to its neighbours). */
const mine = (Z: Zone, x: number, z: number) => (city ? Math.max(Math.abs(x - Z.x), Math.abs(z - Z.z)) <= 24 : Math.hypot(x - Z.x, z - Z.z) < Z.r - 2);
for (const Z of zones) {
  if (!city && only && Z.id !== only) continue;
  const t1 = performance.now(), n0 = bad;
  const X: number[] = [], Y: number[] = [], ZZ: number[] = [], back: number[][] = [], walk: boolean[] = [], ids = new Map<number, number>();
  const key = (x: number, y: number, z: number) => (Math.round((x - Z.x) / G) + 400) * 1000000 + (Math.round((z - Z.z) / G) + 400) * 1000 + Math.round((y + 10) / 0.5);
  const queue: number[] = [];
  const visit = (x: number, y: number, z: number, from: number, w: boolean) => {
    const k = key(x, y, z); let i = ids.get(k);
    if (i === undefined) { i = X.length; ids.set(k, i); X.push(x); Y.push(y); ZZ.push(z); back.push([]); walk.push(w); queue.push(i); }
    else if (w && !walk[i]) { walk[i] = true; queue.push(i); }
    if (from >= 0 && from !== i) back[i].push(from);
    return i;
  };
  const roots = new Set<number>();
  for (let a = 0; a < 360; a += 4) { const x = Z.x + Math.cos((a * Math.PI) / 180) * (Z.r - 0.5), z = Z.z + Math.sin((a * Math.PI) / 180) * (Z.r - 0.5), y = T.height(x, z); if (y > DEEP + 0.1 && !col.resolve({ x, z }, y, STAND_H, RADIUS, STEP_H) && headroom(x, y, z) > STAND_H) roots.add(visit(x, y, z, -1, true)); }
  const p = { x: 0, z: 0 }, wet = new Set<number>(); // cells one step from deep water: a swimmer always gets away
  /** Walk one cell; up = extra climb allowed by a jump. */
  const go = (i: number, dx: number, dz: number, up: number): [number, number, number] | null => {
    let y = Y[i]; const y0 = y; p.x = X[i]; p.z = ZZ[i];
    if (up && headroom(p.x, y, p.z) < STAND_H + up) return null;
    for (let s = 0; s < 2; s++) {
      const wx = p.x + (dx * G) / 2, wz = p.z + (dz * G) / 2; p.x = wx; p.z = wz;
      col.resolve(p, up ? y0 : y, STAND_H + (up ? up : 0), RADIUS, up || STEP_H);
      const g = col.ground(p.x, p.z, (up ? y0 + up : y + STEP_H) + 0.01);
      if (g < y - 0.6 || up) y = up ? g : y; else y = g;
      if (!up && g < y - 0.6) { const h = col.ground(p.x, p.z, y); if (h < DEEP) { wet.add(i); return null; } if (headroom(p.x, h, p.z) < STAND_H) return null; return [p.x, h, p.z]; }
      if (headroom(p.x, y, p.z) < STAND_H - 0.01) return null;
    }
    if (Math.hypot(p.x - X[i], p.z - ZZ[i]) < 0.12) return null;
    if (y < DEEP) { wet.add(i); return null; }
    return [p.x, y, p.z];
  };
  for (let h = 0; h < queue.length; h++) {
    const i = queue[h];
    if (Math.hypot(X[i] - Z.x, ZZ[i] - Z.z) > Z.r) continue;
    for (const [dx, dz] of DIR) {
      const a = go(i, dx, dz, 0);
      if (a) visit(a[0], a[1], a[2], i, walk[i] && a[1] > Y[i] - 0.6);
      const near = a && Math.abs(a[1] - Y[i]) < 0.3 && Math.hypot(a[0] - X[i], a[2] - ZZ[i]) > G * 0.8;
      if (!near) { const b = go(i, dx, dz, 1.02); if (b && b[1] > Y[i] + 0.45) visit(b[0], b[1], b[2], i, false); }
    }
  }
  // loot
  let lw = 0, lj = 0, ln = 0;
  for (const l of st.loot) {
    if (city ? !mine(Z, l.x, l.z) || !wanted(l.area, l.x, l.z, l.y) : Math.hypot(l.x - Z.x, l.z - Z.z) > Z.r - 1) continue;
    ln++; let best = 9, w = false;
    for (let i = 0; i < X.length; i++) if (Math.abs(Y[i] - l.y) < 0.45) { const d = Math.hypot(X[i] - l.x, ZZ[i] - l.z); if (d < 0.75) { best = Math.min(best, d); if (walk[i]) w = true; } }
    if (best > 0.75) fail(`${l.area} loot at ${f1(l.x, l.y, l.z)} tier ${l.tier} unreachable`); else if (w) lw++; else lj++;
  }
  // can everyone get back out?
  const out = new Uint8Array(X.length), q2: number[] = [...roots, ...wet];
  for (const i of q2) out[i] = 1;
  for (let h = 0; h < q2.length; h++) for (const f of back[q2[h]]) if (!out[f]) { out[f] = 1; q2.push(f); }
  const stuck: number[] = []; for (let i = 0; i < X.length; i++) if (!out[i] && Y[i] > DEEP + 0.1 && (city ? mine(Z, X[i], ZZ[i]) && wanted(Z.id.split(' ')[0], X[i], ZZ[i], Y[i]) : Math.hypot(X[i] - Z.x, ZZ[i] - Z.z) < Z.r - 1)) stuck.push(i);
  const groups: number[] = [];
  for (const i of stuck) if (!groups.some((g) => Math.hypot(X[g] - X[i], ZZ[g] - ZZ[i]) < 2.5 && Math.abs(Y[g] - Y[i]) < 1.5)) groups.push(i);
  /** The flood moves in 0.4 m steps and can lose a narrow gap: let a real body try to walk or jump out before calling it a trap. */
  const leaves = (i: number) => {
    for (let a = 0; a < 16; a++) for (const jump of [false, true]) {
      const m = newMove(X[i], Y[i], ZZ[i]); m.grounded = true;
      for (let n = 0; n < 24; n++) { stepMove(m, { mx: 0, mz: 1, yaw: (a * Math.PI) / 8, jump: jump && n < 2, crouch: false, sprint: false, ads: false, speedMul: 1 }, 0.05, col); if (n % 4 === 3 && m.grounded) { const kx = m.x, kz = m.z; for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const dy of [-0.25, 0, 0.25]) { const j = ids.get(key(kx + dx * G, m.y + dy, kz + dz * G)); if (j !== undefined && out[j] && Math.hypot(X[j] - kx, ZZ[j] - kz) < 0.45 && Math.abs(Y[j] - m.y) < 0.5) return true; } } }
    }
    return false;
  };
  for (let i = groups.length - 1; i >= 0; i--) if (leaves(groups[i])) groups.splice(i, 1);
  for (const g of groups) fail(`${Z.id} pocket at ${f1(X[g], Y[g], ZZ[g])} (${stuck.filter((i) => Math.hypot(X[g] - X[i], ZZ[g] - ZZ[i]) < 2.5).length} cells) cannot be left`);
  // rooms behind every doorway must join the flood on both sides
  for (const d of doors) {
    if (!mine(Z, d.x, d.z) || !wanted(d.area, d.x, d.z, d.y)) continue;
    for (const s of [1, -1]) { const x = d.x + d.nx * s * 0.8, z = d.z + d.nz * s * 0.8; let ok = false; for (let i = 0; i < X.length && !ok; i++) ok = Math.abs(Y[i] - d.y) < 0.7 && Math.hypot(X[i] - x, ZZ[i] - z) < 0.6; if (!ok) fail(`${d.area} doorway ${f1(d.x, d.y, d.z)}: ${s > 0 ? 'outer' : 'inner'} side never reached`); }
  }
  if (!city || bad > n0) console.log(`${Z.id.padEnd(9)} cells ${X.length}, loot ${ln} (walk ${lw}, jump ${lj}), pockets ${groups.length}, failures ${bad - n0}, ${((performance.now() - t1) / 1000).toFixed(1)} s`);
}
console.log(bad ? `NOT OK: ${bad} failures` : 'ALL OK', ((performance.now() - t0) / 1000).toFixed(1) + ' s');
process.exit(bad ? 1 : 0);
