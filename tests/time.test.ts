/** Time is the only life: what a bullet takes from one clock it adds to another. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ADREN_TIME, HIT_SEC, MED_SEC, MED_TIME, SHOP, WEAPONS, hitSeconds } from '../shared/items';
import { empty, openPair, setup, shootAt } from './kit';

const near = (a: number, b: number, e = 0.01, m = '') => assert.ok(Math.abs(a - b) < e, `${m} ${a} is not ${b}`);
const duel = (ta: number, tb: number) => {
  const s = setup(), at = openPair(s.w, 12), a = s.join('A'), b = s.join('B'), fa = s.spawn(a, at.x, at.z), fb = s.spawn(b, at.x, at.z - 12);
  s.w.rift = null; s.run(0.2); fa.time = ta; fb.time = tb; fa.ads = true;
  return { ...s, at, a, b, fa, fb };
};

test('one hit takes seconds from the victim and gives exactly those seconds to the shooter', () => {
  const { w, run, a, b, fa, fb } = duel(200, 300), sec = WEAPONS[1].dmg * HIT_SEC;
  shootAt(w, fa, fb);
  near(fb.time, 300 - sec); near(fa.time, 200 + sec); assert.ok(fb.alive);
  run(0.05); assert.equal(a.of('hit').at(-1)!.d, Math.round(sec)); assert.equal(b.of('hurt').at(-1)!.d, Math.round(sec));
});

test('a man with 40 s left dies of one bullet and pays 40 s, not more', () => {
  const { w, fa, fb } = duel(100, 40); shootAt(w, fa, fb);
  assert.ok(!fb.alive); near(fa.time, 140); assert.equal(fa.kills, 1);
});

test('emptying a clock takes a handful of bullets; the rich last longer, but far less than in proportion', () => {
  const n = (t: number) => { const { w, fa, fb } = duel(300, t); const k = empty(w, fa, fb); near(fa.time, 300 + t, 0.1, 'nothing lost, nothing made'); return k; };
  const poor = n(300), rich = n(1200), king = n(3600);
  assert.ok(poor >= 6 && poor <= 8, 'pistol, 5:00: ' + poor); assert.ok(rich > poor * 2 && rich < poor * 3.5, '20:00: ' + rich); assert.ok(king < poor * 7, '60:00: ' + king);
  near(hitSeconds(10, 1200), hitSeconds(10, 300) * 2);
});

test('two people on one victim: each keeps what his own bullets took, the kill counts for the last one', () => {
  const { w, join, spawn, run, at, a, fa, fb } = duel(100, 200), c = join('C'), fc = spawn(c, at.x, at.z); run(0.1);
  fa.time = fc.time = 100; fb.time = 200; fa.ads = fc.ads = true; const sec = WEAPONS[1].dmg * HIT_SEC;
  shootAt(w, fa, fb); shootAt(w, fc, fb); fc.nextShot = 0; empty(w, fc, fb);
  near(fa.time, 100 + sec); near(fc.time, 300 - sec); assert.equal(fa.kills, 0); assert.equal(fc.kills, 1);
  run(0.1); const k = a.of('kill').at(-1)!; assert.equal(k.k, fc.id); assert.equal(k.s, Math.round(200 - sec));
});

test('a vest and a helmet save seconds; they are never a second life', () => {
  const bare = duel(300, 300); shootAt(bare.w, bare.fa, bare.fb); const lost = 300 - bare.fb.time;
  const v = duel(300, 300); v.fb.vest = 3; v.fb.armor = 150; shootAt(v.w, v.fa, v.fb); const less = 300 - v.fb.time;
  assert.ok(less > lost * 0.4 && less < lost * 0.7, `${less} of ${lost}`); near(v.fa.time, 300 + less);
  const h = duel(300, 300); h.fb.helmet = true; shootAt(h.w, h.fa, h.fb, true); near(300 - h.fb.time, lost * WEAPONS[1].headMul * 0.62, 0.1);
});

test('the injection adds its seconds once, only when it is finished; adrenaline stops the clock; time is not for sale', () => {
  const { w, run, fa } = duel(100, 300);
  fa.med = 1; assert.ok(w.use(fa, 'med')); assert.ok(!w.use(fa, 'med')); run(MED_TIME - 0.3); near(fa.time, 100 - MED_TIME + 0.3, 0.2);
  run(0.6); near(fa.time, 100 - MED_TIME - 0.3 + MED_SEC, 0.2); assert.equal(fa.med, 0); assert.ok(!w.use(fa, 'med'));
  fa.adren = 1; const t = fa.time; assert.ok(w.use(fa, 'adren')); run(ADREN_TIME - 0.5); near(fa.time, t, 0.11); run(5.5); near(fa.time, t - 5, 0.3);
  assert.ok(!SHOP.some((s) => s.kind === 'med' || s.kind === 'time'));
});

test('healing by itself does not exist: after a hit the clock only runs down', () => {
  const { w, run, fa, fb } = duel(300, 300); shootAt(w, fa, fb); const t = fb.time; run(20); near(fb.time, t - 20, 0.3);
});
