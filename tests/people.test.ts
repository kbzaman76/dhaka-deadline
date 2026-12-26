/** The people on the footpaths: off everything solid, off the roads (but for the crossings), the same for everybody, never a jump. */
import './city';
import assert from 'node:assert/strict';
import test from 'node:test';
import { getMap } from '../shared/map';
import type { City } from '../shared/map/dhaka/city';
import { Act, along, HAND, newPlace, PeoplePaths, placeAt, type Person } from '../shared/map/dhaka/people-path';

const city = getMap().city as City, LAND = 1.35;
const lay = (slice: number) => { const p = new PeoplePaths(city); while (!p.prepare(slice)); const all: Person[] = []; for (const r of p.runs) all.push(...p.of(r)); const ids = new Set(all.map((q) => q.id)); p.around(0, 0, 3000, 1e9, (q) => { if (!ids.has(q.id)) all.push(q); }); return { p, all }; };
const { p: paths, all } = lay(1e9), walkers = all.filter((p) => p.period > 0), P = newPlace(), Q = newPlace();
/** Free of every collider between shin and head, looked up in the real collision world. */
function free(x: number, z: number, r: number): boolean {
  let ok = true; city.col.near(x, z, r, (c) => {
    if (!ok || c.y + c.hy <= LAND + 0.3 || c.y - c.hy >= LAND + 1.9) return; const dx = x - c.x, dz = z - c.z; if (c.t === 'cyl') { if (Math.hypot(dx, dz) < c.hx + r) ok = false; return; }
    const co = Math.cos(c.rot), si = Math.sin(c.rot), qx = Math.max(0, Math.abs(dx * co - dz * si) - c.hx), qz = Math.max(0, Math.abs(dx * si + dz * co) - c.hz); if (Math.hypot(qx, qz) < r) ok = false;
  }); return ok;
}
const zebra = (x: number, z: number) => paths.zebras.some((k) => { const dx = x - k[0], dz = z - k[1]; return Math.abs(dx * k[2] + dz * k[3]) < 3.6 && Math.abs(-dx * k[3] + dz * k[2]) < k[4] / 2 + 1.6; });

test('there is a crowd, denser in the busy places', () => {
  assert.ok(all.length > 1500 && all.length < 6000, `${all.length} people`); for (const k of ['one', 'two', 'child', 'group', 'bench', 'stall']) assert.ok(all.some((p) => p.kind === k), k);
  const at = (x: number, z: number) => { let n = 0; for (const p of all) { placeAt(p, 50, P); if (Math.hypot(P.x - x, P.z - z) < 80) n++; } return n; };
  assert.ok(at(268, 58) > 90, 'Paltan'); assert.ok(at(-90, 48) < at(268, 58) / 2, 'quiet lanes');
});
test('ways keep to footpaths, lanes and crossings, off everything solid', () => {
  let n = 0, bad = 0, road = 0; for (const p of all) for (const a of p.period ? [p.out, p.back] : [p.out]) for (let i = 0; i < p.n; i++) {
    const x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2]; n++; assert.ok(Math.abs(x) < 760 && Math.abs(z) < 420); if (p.kind !== 'bench' && !free(x, z, 0.17)) bad++; if (p.kind !== 'bench') assert.ok(Math.abs(y - LAND) < 0.4, `height ${y}`); if (!paths.paved(x, z) && !zebra(x, z) && p.kind !== 'bench') road++;
  }
  assert.equal(bad, 0, `${bad} of ${n} points inside something`); assert.ok(road < n * 0.001, `${road} of ${n} points on a road away from a crossing`);
});
test('nobody stops on a carriageway', () => { for (const p of walkers) for (const l of p.legs) if (l.act !== Act.Walk) { along(p, l.s0, false, P); assert.ok(paths.paved(P.x, P.z), `${p.id} at ${P.x.toFixed(1)}, ${P.z.toFixed(1)}`); } });
test('the same people at the same places for every player, however the work was sliced', () => {
  const b = lay(0.2).all; assert.equal(b.length, all.length); for (let i = 0; i < b.length; i++) for (const t of [0, 977.3, 1766700000.5]) { placeAt(all[i], t, P); placeAt(b[i], t, Q); assert.deepEqual({ ...P }, { ...Q }); }
});
test('nobody jumps, runs or spins', () => {
  const dt = 1 / 30; for (const p of walkers) { let v = 0, w = 0; placeAt(p, 0, P); for (let t = dt; t < p.period + 1; t += dt) { placeAt(p, t, Q); const d = Math.hypot(Q.x - P.x, Q.z - P.z), a = Math.abs(Q.yaw - P.yaw - Math.PI * 2 * Math.round((Q.yaw - P.yaw) / (Math.PI * 2))); v = Math.max(v, d); w = Math.max(w, a); P.x = Q.x; P.z = Q.z; P.yaw = Q.yaw; } assert.ok(v < 0.1, `${p.id} ${p.kind} ${p.role} moves ${v.toFixed(3)} m in a frame`); assert.ok(w < 0.55, `${p.id} ${p.kind} turns ${w.toFixed(2)} in a frame`); }
});
test('a child walks at the left hand of the grown-up', () => {
  let n = 0, far = 0, wrong = 0; const by = new Map(walkers.filter((p) => p.kind === 'child').map((p) => [p.company * 2 + p.role, p])); for (const p of by.values()) { if (p.role) continue; const c = by.get(p.company * 2 + 1)!; for (let t = 0; t < p.period; t += 1.7) { placeAt(p, t, P); placeAt(c, t, Q); const dx = Q.x - P.x, dz = Q.z - P.z, right = dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw); n++; if (Math.hypot(dx, dz) > HAND * 2 + 0.25) far++; if (right > -0.2) wrong++; } }
  assert.ok(n > 1000); assert.ok(far < n * 0.02, `${far} of ${n} too far`); assert.ok(wrong < n * 0.02, `${wrong} of ${n} on the wrong side`);
});
