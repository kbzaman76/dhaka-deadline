/** The metro on the Dhaka map: a running train kills whoever stands on its track, and nobody anywhere else. */
process.env.DEADLINE_MAP = 'city';
import assert from 'node:assert/strict';
import test from 'node:test';

test('a running train kills a body on its track; the street below and the platform are safe', async () => {
  const { setup } = await import('./kit'), { METRO_LEN, RAIL_Y, metroAt, trackU, trainsAt } = await import('../shared/map/dhaka/train-path');
  const { w, join, spawn, run } = setup(), a = join('A'), b = join('B'), f = spawn(a, -300, 0), g = spawn(b, -300, 0); assert.ok(METRO_LEN > 500);
  w.rift = null;
  const put = (e: typeof f, s: number, u: number, y: number) => { const q = metroAt(s, { x: 0, z: 0, tx: 1, tz: 0 }); e.m.x = q.x - q.tz * u; e.m.z = q.z + q.tx * u; e.m.y = y; e.m.vx = e.m.vy = e.m.vz = 0; e.protectUntil = 0; };
  let left = 200;
  for (; left > 0; left--) { run(1); f.time = g.time = 300; const list: Parameters<typeof trainsAt>[1] = [], n = trainsAt(w.now, list), t = list.slice(0, n).find((q) => Math.abs(q.v) > 8); if (t) { put(f, t.s, trackU(t.s, t.dir), RAIL_Y); put(g, t.s, trackU(t.s, t.dir), 1.4); break; } }
  assert.ok(left > 0, 'no running train in 200 s'); run(0.2);
  assert.ok(!f.alive, 'on the track'); assert.ok(g.alive, 'under the line');
  assert.equal(a.of('dead').at(-1)!.r, 'train');
});
