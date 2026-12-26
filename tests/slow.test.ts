/** Weak mobile lines, in simulated time: what a player sees must stay fresh, and a good line must not pay for it. */
import './city';
import assert from 'node:assert/strict';
import test from 'node:test';
import { DT, PROTOCOL, TICK_HZ } from '../shared/constants';
import { decodeSnap, packItems, unpackItems, type S2C } from '../shared/protocol';
import { World, type Conn } from '../server/world';

/** One player who pings as src/net/link.ts does, on a line of `rate` bytes a second, `delay` s each way, dead for `out` s every 9 s. */
function line(rate: number, delay = 0.05, out = 0, seed = 5) {
  const w = new World({ seed }), q: { left: number; at: number; d: string | Uint8Array }[] = [], air: { at: number; d: string | Uint8Array }[] = [], up: { at: number; m: object }[] = [];
  let t = 0, last = 0, rtt = 0, asked = 0, beat = 0, n = 0, joined = 0, pics = 0;
  const c: Conn = w.connect((d) => { q.push({ left: d.length + 4, at: t, d }); }, () => {}), say = (m: object) => up.push({ at: t + delay, m });
  const ask = () => { say({ t: 'ping', c: t * 1000, r: Math.max(rtt, asked ? t - asked : 0) * 1000, s: last || undefined }); asked ||= t; };
  c.receive(JSON.stringify({ t: 'hello', v: PROTOCOL }));
  const age: number[] = [], thin: number[] = [];
  const run = (s: number) => {
    for (let i = 0; i < s * TICK_HZ; i++) {
      t += DT; w.tick(); if (c.ent) c.ent.time = 300;
      for (let k = out && t % 9 < out ? 0 : rate * DT; k > 0 && q.length;) { const h = q[0], b = Math.min(k, h.left); h.left -= b; k -= b; if (!h.left) { air.push({ at: t + delay, d: h.d }); q.shift(); } }
      while (air.length && air[0].at <= t) {
        const d = air.shift()!.d; if (typeof d !== 'string') { last = decodeSnap(d).now; pics++; continue; }
        for (const m of JSON.parse(d) as S2C[]) { if (m.t === 'welcome') { joined = beat = t; ask(); say({ t: 'spawn', area: null, name: 'Slow', skin: 1 }); } if (m.t === 'pong') { rtt = t - m.c / 1000; asked = 0; } }
      }
      if (joined && t - beat >= 1) { beat = t; if (++n % 2 === 0 || asked || rtt > 0.6) ask(); }
      while (up.length && up[0].at <= t) c.receive(JSON.stringify(up.shift()!.m));
      age.push(w.now - last); thin.push(c.thin);
    }
  };
  return { run, age, thin, c, get joined() { return joined; }, get pics() { return pics; }, late: (s: number, share = 0.9) => age.slice(-s * TICK_HZ).sort((a, b) => a - b)[Math.floor(s * TICK_HZ * share)] };
}

test('a line that carries less than the usual stream: fresh after a few seconds, and it stays so', () => {
  for (const [rate, seed] of [[2500, 1], [2500, 2], [3000, 3], [3500, 4], [5000, 5]]) {
    const p = line(rate, 0.05, 0, seed); p.run(40); const s = `${rate} bytes a second: `;
    assert.ok(p.joined < 5.5, s + `welcome after ${p.joined.toFixed(1)} s`); // the page gives up on a reconnection after a while
    assert.ok(p.late(28) < 1.3, s + `nine pictures in ten at most ${p.late(28).toFixed(2)} s old`); assert.ok(p.late(28, 0.999) < 2.5, s + `the oldest ${p.late(28, 0.999).toFixed(2)} s`);
    const n = p.pics; p.run(10); assert.ok(p.pics - n > 35, s + `${p.pics - n} pictures in 10 s`);
  }
});

test('a good line keeps every picture, however far away the player is', () => {
  for (const delay of [0.03, 0.2, 0.5]) { const p = line(40000, delay); p.run(25); const n = p.pics; p.run(10); assert.ok(p.pics - n > 195, `${delay} s each way: ${p.pics - n} pictures in 10 s`); if (delay < 0.4) assert.ok(p.thin.every((k) => k === 1)); } // a second there and back looks like a queue at first
});

test('after an outage he is up to date at once, and gets every picture again before long', () => {
  const p = line(12000, 0.06, 1.5); p.run(63); assert.ok(p.late(36, 0.5) < 0.45, `half of the time ${p.late(36, 0.5).toFixed(2)} s`); assert.ok(p.late(36) < 1.9, `nine tenths ${p.late(36).toFixed(2)} s`); // 1.5 of 9 s nothing can come
  const one = line(12000, 0.06, 0), c = one.c; one.run(20); c.thin = 4; c.need = 6; one.run(45); assert.equal(c.thin, 1);
});

test('things on the ground survive the packing', () => {
  const w = new World({ seed: 9 }), list = [...w.items.values()], got = unpackItems(packItems(list)); assert.ok(list.length > 500); assert.equal(got.length, list.length);
  list.forEach((i, k) => { const g = got[k]; assert.equal(g[0], i.id); assert.equal(g[1], i.kind); assert.ok(Math.abs(g[2] - i.x) < 0.02 && Math.abs(g[3] - i.y) < 0.02 && Math.abs(g[4] - i.z) < 0.02, `${i.kind} ${i.x} ${i.y} ${i.z}`); assert.equal(g[5], Math.round(i.amount)); });
  const odd = [{ id: 900000, kind: 'time' as const, x: -700, y: -2, z: 354, amount: 70000 }, { id: 3, kind: 'w7' as const, x: 700, y: 88.5, z: -354, amount: 0 }]; assert.deepEqual(unpackItems(packItems(odd)), odd.map((i) => [i.id, i.kind, i.x, i.y, i.z, i.amount])); assert.deepEqual(unpackItems(packItems([])), []);
});
