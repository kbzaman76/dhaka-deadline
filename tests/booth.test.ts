/** Time booths: a hand on the plate tops up a clock under one minute, once per booth and life. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { BOOTH_GIVES, BOOTH_SEC, boothAt, type Booth } from '../shared/booths';
import { DT } from '../shared/constants';
import { openPair, setup, shootAt } from './kit';

const near = (a: number, b: number, e = 0.2, m = '') => assert.ok(Math.abs(a - b) < e, `${m} ${a.toFixed(2)} is not ${b}`);
const at1 = (time: number) => {
  const s = setup(), at = openPair(s.w, 12), p = s.join('A'), f = s.spawn(p, at.x, at.z), y = f.m.y;
  s.w.rift = null; s.w.booths = [1, 2].map((id) => ({ id, x: at.x + (id === 1 ? -1 : 1), y, z: at.z, yaw: 0 }) satisfies Booth); s.run(0.1); f.time = time;
  return { ...s, at, p, f };
};

test('under a minute: 1:30 flows in while the hand stays, and the clock waits meanwhile', () => {
  const { run, p, f } = at1(40); p.say({ t: 'booth', id: 1 }); assert.equal(f.booth, 1);
  run(BOOTH_SEC / 2); near(f.time, 40 + BOOTH_GIVES / 2, 1); assert.equal(f.booth, 1);
  run(BOOTH_SEC / 2 + 0.2); near(f.time, 40 + BOOTH_GIVES, 0.4); assert.equal(f.booth, 0);
  assert.deepEqual(p.of('inv').at(-1)!.booths.map(([i, g]) => [i, Math.round(g)]), [[1, BOOTH_GIVES]]);
});

test('a minute or more on the clock, too far away, or the same booth again: no', () => {
  const { run, p, f, w } = at1(61); p.say({ t: 'booth', id: 1 }); run(DT); assert.equal(p.of('no').at(-1)!.why, 'rich'); assert.ok(f.time < 61);
  f.time = 30; f.m.x -= 5; assert.ok(!w.touch(f, 1)); f.m.x += 5;
  assert.ok(w.touch(f, 1)); run(BOOTH_SEC + 0.3); f.time = 30; p.say({ t: 'booth', id: 1 }); run(DT); assert.equal(p.of('no').at(-1)!.why, 'used'); near(f.time, 30);
  assert.ok(w.touch(f, 2), 'the next booth does'); run(BOOTH_SEC + 0.3); near(f.time, 30 + BOOTH_GIVES, 0.4);
  assert.ok(!w.touch(f, 99) && !w.touch(f, -1) && !w.touch(f, NaN) && !w.touch(f, 0.5));
});

test('walking away, shooting or being hit takes the hand off; what has flowed stays, the rest can be fetched later, never more', () => {
  const { w, run, join, spawn, at, f } = at1(20), g = spawn(join('B'), at.x, at.z - 12); f.time = 20;
  w.touch(f, 1); run(1); f.m.x += 1; run(DT * 2); assert.equal(f.booth, 0); near(f.time, 20 + BOOTH_GIVES / BOOTH_SEC, 1); f.m.x -= 1;
  f.time = 20; w.touch(f, 1); run(1); shootAt(w, f, g); assert.equal(f.booth, 0);
  f.time = 59; w.touch(f, 1); run(0.5); g.ads = true; g.nextShot = 0; g.protectUntil = 0; f.protectUntil = 0; shootAt(w, g, f); assert.equal(f.booth, 0);
  const got = f.booths.get(1)!; assert.ok(got > 40 && got < 55, String(got)); f.time = 10; w.touch(f, 1); run(6); near(f.time + (6 - (BOOTH_GIVES - got) / (BOOTH_GIVES / BOOTH_SEC)), 10 + BOOTH_GIVES - got, 0.5); near(f.booths.get(1)!, BOOTH_GIVES, 0.01);
});

test('coming back after a cut line does not make a used booth new', () => {
  const { w, run, p, f, join } = at1(30); w.touch(f, 1); run(BOOTH_SEC + 0.3); const sid = p.c.sid; p.c.close(); run(20);
  const q = join('A', { sid }); run(DT); q.e.time = 30; assert.ok(!w.touch(q.e, 1));
});

test('reach', () => { const b: Booth = { id: 1, x: 0, y: 1, z: 0, yaw: 0 }; assert.equal(boothAt([b], 1, 1.2, 1), b); assert.equal(boothAt([b], 1.5, 1, 1), null); assert.equal(boothAt([b], 0, 3, 0), null); });
