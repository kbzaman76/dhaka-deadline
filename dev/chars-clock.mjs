/**
 * Pictures of the life clock through the game's own camera.
 *   OUT=<dir> SET=self,far,hit node tools/shot.mjs dev/chars.html?view=clock --script dev/chars-clock.mjs [--mobile]
 * Every picture is one call of window.stage() in dev/chars.ts (view=clock).
 */
const far = (d, face, more = {}) => ({ d, face, a: 4, ...more });
const SETS = {
  self: [
    ['stand', { me: { state: 'idle' } }], ['jog', { me: { state: 'jog' }, t: 0.42 }], ['sprint', { me: { state: 'sprint' }, t: 0.42 }], ['crouch', { me: { state: 'crouch' } }],
    ['aim-rifle', { me: { state: 'ads' } }], ['aim-pistol', { me: { state: 'ads', w: 1 } }], ['jog-pistol', { me: { state: 'jog', w: 1 }, t: 0.42 }], ['stand-pistol', { me: { state: 'idle', w: 1 } }],
  ],
  others: ['front', 'left', 'right', 'back'].map((f) => ['others-' + f, { me: { state: 'idle' }, others: [far(4, f, { a: -3, time: 312, skin: 4 }), far(8, f, { a: 7, time: 227, skin: 8 }), far(15, f, { a: 13, time: 48, skin: 3 }), far(30, f, { a: 17, time: 96, skin: 6 }), far(60, f, { a: 19.5, time: 400, skin: 9 })] }]),
  // reactions: I shoot somebody 8 m away, he shoots me, a submachine gun, a kill
  react: [
    ...[0.1, 0.22, 0.45, 0.8].map((t, i) => ['hit' + i, { me: { state: 'ads', time: 141 }, others: [far(8, 'front', { a: 0, time: 187, skin: 4 })], t: 1 + t, ev: [{ at: 1, who: 1, lose: 55, hit: 55 }, { at: 1.02, who: 0, gain: 55 }] }]),
    ...[0.08, 0.3, 0.75].map((t, i) => ['hurt' + i, { me: { state: 'jog', time: 98 }, others: [far(12, 'front', { a: 4, time: 187, skin: 4 })], t: 1 + t, ev: [{ at: 1, who: 0, lose: 44, hit: 44 }, { at: 1.02, who: 1, gain: 44 }] }]),
    ['smg', { me: { state: 'ads', w: 2, time: 141 }, others: [far(8, 'front', { a: 0, time: 287, skin: 4 })], t: 1.55, ev: Array.from({ length: 8 }, (_, i) => [{ at: 1 + i * 0.07, who: 1, lose: 14, hit: 14 }, { at: 1.01 + i * 0.07, who: 0, gain: 14 }]).flat() }],
    ...[0.35, 0.75, 1.1].map((t, i) => ['kill' + i, { me: { state: 'idle', time: 141 }, others: [far(8, 'front', { a: 1, time: 95, skin: 4 })], t: 1 + t, ev: [{ at: 1, who: 1, kill: 95 }, { at: 1.6, who: 0, gain: 95 }] }]),
  ],
  life: [['low-self', { me: { state: 'jog', time: 24 }, t: 0.42 }], ['amber-self', { me: { state: 'sprint', time: 47 }, t: 0.42 }], ['long-self', { me: { state: 'idle', time: 754 } }], ['low-8', { me: { state: 'idle' }, others: [far(8, 'front', { a: 3, time: 19, skin: 10 })] }],
    ['aim-25', { me: { state: 'ads' }, others: [far(25, 'front', { a: 0, time: 83, skin: 5 })], t: 1 }], ['near-25', { me: { state: 'idle' }, others: [far(25, 'front', { a: 9, time: 83, skin: 5 })], t: 1 }], ['aim-60', { me: { state: 'ads' }, others: [far(58, 'left', { a: 0, time: 183, skin: 5 })], t: 1 }],
    ['wall', { me: { state: 'idle' }, others: [far(8, 'front', { a: 0, time: 83 }), far(8, 'front', { a: 20, time: 200 })], t: 1, wall: 3 }], ['para', { me: { state: 'para' }, t: 1 }], ['swim', { me: { state: 'swim' }, t: 1 }]],
  cover: [['smoke-him', { me: { state: 'ads' }, others: [far(12, 'front', { a: 0, time: 183, skin: 5 })], t: 2.5, smoke: 12 }], ['smoke-me', { me: { state: 'idle' }, others: [far(8, 'front', { a: 3, time: 83, skin: 5 })], t: 2.5, smoke: 2.7 }], ['scope', { me: { state: 'ads', w: 5 }, others: [far(60, 'front', { a: 0, time: 83, skin: 5 })], t: 1, scoped: true }]],
  final: [['enemy-8m', { me: { state: 'idle', time: 272 }, others: [far(8, 'front', { a: 2, time: 47, skin: 4 })], t: 1 }], ['enemy-25m', { me: { state: 'ads', time: 272 }, others: [far(25, 'front', { a: 0, time: 83, skin: 5 })], t: 1 }],
    ['hit', { me: { state: 'ads', time: 141 }, others: [far(8, 'front', { a: 0, time: 187, skin: 4 })], t: 1.2, ev: [{ at: 1, who: 1, lose: 55, hit: 55 }, { at: 1.02, who: 0, gain: 55 }] }],
    ['kill', { me: { state: 'ads', time: 141 }, others: [far(8, 'front', { a: 0, time: 55, skin: 4 })], t: 1.95, ev: [{ at: 1, who: 1, lose: 55, hit: 55 }, { at: 1.02, who: 0, gain: 55 }, { at: 1.04, who: 1, kill: 150 }] }]],
  booth: [0.2, 1.4, 3.2, 4.8].map((t, i) => ['booth' + i, { me: { state: 'booth', time: 38, w: i === 3 ? 1 : 4 }, t, booth: 0.95 }]),
};
export default async ({ page, sleep }) => {
  const out = process.env.OUT ?? '.', want = (process.env.SET ?? 'self').split(','), only = process.env.ONLY?.split(',');
  await page.waitForFunction(() => globalThis.ready, { timeout: 30000 });
  for (const s of want) for (const [name, o] of [...(SETS[s] ?? [])]) {
    if (only && !only.includes(name)) continue;
    const calls = await page.evaluate((q) => globalThis.stage(q), o); await sleep(60);
    await page.screenshot({ path: `${out}/${process.env.PRE ?? ''}${name}.png` }); console.log(name, calls);
  }
};
