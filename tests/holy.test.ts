/** Nobody fights in a mosque, a temple, a church or a shrine of the Dhaka map, or towards one; nobody lands there, gets in or gets on top. */
process.env.DEADLINE_MAP = 'city';
import assert from 'node:assert/strict';
import test from 'node:test';

const load = async () => {
  const [kit, holy, map, phys, nade, items, protocol, math] = await Promise.all([import('./kit'), import('../shared/map/dhaka/holy'), import('../shared/map'), import('../shared/physics'), import('../shared/holy-nade'), import('../shared/items'), import('../shared/protocol'), import('../shared/math')]);
  return { ...kit, ...holy, ...phys, ...nade, ...items, ...protocol, ...math, map: map.getMap() };
};
const B = { x: 222.7, z: 141.7 }; // the middle of the white cube

test('every house of the map data that is a place of worship is protected', async () => {
  const { map, holyAt, HOLY } = await load(), R = /mosque|masjid|mandir|temple|church|cathedral|chapel|mazar|shrine|gur[ud]+wara|dargah|মসজিদ|মন্দির|মাজার|গির্জা|চার্চ|দরগা/i; let n = 0;
  for (const b of map.city!.blocks as { x: number; z: number; name?: string }[]) if (R.test(b.name ?? '')) { n++; assert.ok(holyAt(b.x, undefined, b.z), `${b.name} at ${b.x}, ${b.z}`); }
  assert.ok(n >= 15); assert.ok(HOLY.some((h) => h.id === 'baitul'));
});

test('no loot, no booth and no way for bots in there', async () => {
  const { map, holyAt } = await load(), { isQuiet } = await import('../shared/map/dhaka/quiet');
  for (const l of map.loot) assert.ok(!holyAt(l.x, l.y, l.z), `loot at ${l.x}, ${l.z}`);
  for (const b of map.city!.booths) assert.ok(!holyAt(b.x, undefined, b.z), `booth at ${b.x}, ${b.z}`);
  assert.ok(isQuiet(B.x, B.z) && isQuiet(219.6, 176));
});

test('a shot into, out of or towards the mosque is not fired, no matter who stands in between', async () => {
  const { setup, map, holyAt, encodeShot, WEAPONS, hyp } = { ...(await load()), hyp: Math.hypot }, { w, join, spawn, run } = setup(5, { bots: false }), a = join('A'), v = join('B'), f = spawn(a, 0, 0), g = spawn(v, 10, 0), col = map.col;
  const stand = (e: typeof f, x: number, z: number, top = 3) => { const y = col.ground(x, z, top); w.place(e, x, y, z); e.m.para = false; e.m.grounded = true; e.time = 300; e.protectUntil = 0; e.hx.fill(x); e.hy.fill(y); e.hz.fill(z); return y; };
  let seq = 1; const shoot = (tx: number, ty: number, tz: number) => {
    const o = [f.m.x, f.m.y + 1.5, f.m.z], d = [tx - o[0], ty - o[1], tz - o[2]], l = hyp(d[0], d[1], d[2]); f.guns[0] = { w: 4, mag: 30 }; f.active = 0; f.nextShot = 0; f.reloadEnd = 0;
    const no = a.of('no').length; a.c.receive(encodeShot({ seq: seq++, w: 4 as never, time: w.now, ox: o[0], oy: o[1], oz: o[2], dx: d[0] / l, dy: d[1] / l, dz: d[2] / l })); run(0.15);
    return { fired: 30 - f.guns[0]!.mag, told: a.of('no').length - no };
  }; void WEAPONS;
  let seen = 0;
  for (let i = 0; i < 72; i++) for (const r of [45, 70, 110]) { // from all sides, where the first thing in the line is the mosque
    const x = B.x + Math.cos(i / 11.46) * r, z = B.z + Math.sin(i / 11.46) * r; if (Math.abs(x) > 690 || Math.abs(z) > 345 || holyAt(x, undefined, z, 0.5)) continue; stand(f, x, z);
    const d = hyp(B.x - x, B.z - z), h = col.raycast(x, f.m.y + 1.5, z, (B.x - x) / d, 6 / d, (B.z - z) / d, d); if (!h) continue;
    const at = [x + ((B.x - x) / d) * h.dist, z + ((B.z - z) / d) * h.dist]; if (!holyAt(at[0], undefined, at[1], 0.2)) continue;
    seen++; const s = shoot(B.x, f.m.y + 7.5, B.z); assert.equal(s.fired, 0, `from ${x.toFixed(1)}, ${z.toFixed(1)}`); assert.equal(s.told, 1);
  }
  assert.ok(seen >= 10, 'free lines: ' + seen);
  stand(f, 222.7, 121.8); for (const [x, z] of [[222.7, 60], [150, 121], [222.7, 300]]) assert.equal(shoot(x, 3, z).fired, 0, 'from the garden'); // inside, in whatever direction
  stand(f, 221, 104); stand(g, 221, 110.5); assert.equal(shoot(221, g.m.y + 1.3, 110.5).fired, 0, 'somebody in front of the mosque'); assert.equal(g.time > 299, true);
  stand(f, 221, 80); stand(g, 221, 72); assert.equal(shoot(221, g.m.y + 1.1, 72).fired, 1, 'away from the mosque'); assert.ok(g.time < 295, 'hit: ' + g.time);
});

test('nobody shoots with a holy place close at his back, and the three memorial places follow the same rules', async () => {
  const { map, HOLY, holyShot, holyNote, holyAt } = await load(), col = map.col;
  const y = (x: number, z: number) => col.ground(x, z, 3) + 1.5;
  assert.ok(holyShot(col, 221, y(221, 108), 108, 0, 0, -1, 90)); assert.equal(holyNote.back, true); assert.ok(!holyShot(col, 221, y(221, 80), 80, 0, 0, -1, 90), 'far enough');
  for (const [id, x, z, dx, dz] of [['minar', -413.2, 205, 0, 1], ['leaders', -297, 150, 0.97, 0.23], ['eidgah', -83, 120, -1, 0]] as [string, number, number, number, number][]) {
    assert.ok(HOLY.some((h) => h.id === id)); assert.ok(!holyAt(x, undefined, z), id); const l = Math.hypot(dx, dz);
    assert.equal(holyShot(col, x, y(x, z) + 0.3, z, dx / l, 0, dz / l, 90)?.id, id, id + ': towards it'); assert.equal(holyNote.back, false); assert.equal(holyShot(col, x, y(x, z) + 0.3, z, -dx / l, 0, -dz / l, 60)?.id, id, id + ': at the back'); assert.equal(holyNote.back, true);
  }
});

test('nobody is hurt inside, and grenades do not fly there', async () => {
  const { setup, map, holyAt, NADE_RADIUS } = await load(), { w, join, spawn } = setup(5, { bots: false }), a = join('A'), f = spawn(a, 0, 0), g = spawn(join('B'), 10, 0), col = map.col;
  const stand = (e: typeof f, x: number, z: number) => { w.place(e, x, col.ground(x, z, 3), z); e.m.para = false; e.m.grounded = true; e.protectUntil = 0; };
  stand(g, 222.7, 122); g.time = 300; for (const k of ['frag', 'car', 'blast', 4] as const) w.hurt(g, f, 80, 1, k, 1); assert.equal(g.time, 300);
  const throwIt = (x: number, z: number, vx: number, vz: number, kind: 'frag' | 'smoke' = 'frag') => { stand(f, x, z); f[kind] = 2; return w.throwNade(f, kind, vx, 7, vz); };
  assert.equal(throwIt(221, 111, 0, 13), false, 'into the garden'); assert.equal(throwIt(221, 111, 0, 13, 'smoke'), false); assert.equal(f.smoke, 2, 'he keeps it'); assert.equal(throwIt(222.7, 121.8, 0, -14), false, 'out of the garden');
  assert.equal(throwIt(221, 100, 0, -14), true, 'away from it');
  let flown = 0; for (let i = 0; i < 400; i++) { // wherever a grenade is let through, it does not reach
    const a1 = i * 0.61, r = 40 + (i % 9) * 6, x = B.x + Math.cos(a1) * r, z = B.z + Math.sin(a1) * r, b = i * 1.7; if (holyAt(x, undefined, z, 1)) continue; w.now += 0.1;
    if (!throwIt(x, z, Math.cos(b) * 15, Math.sin(b) * 15)) continue; flown++; const n = { ...(w as unknown as { nades: { x: number; y: number; z: number; vx: number; vy: number; vz: number; rest: boolean }[] }).nades.at(-1)! }, { stepNade } = await import('../shared/nade');
    for (let q = 0; q < 160; q++) { stepNade(n, col); assert.ok(!holyAt(n.x, n.y, n.z), 'flew in'); } assert.ok(!holyAt(n.x, n.y, n.z, NADE_RADIUS - 0.3), `went off at ${n.x.toFixed(1)}, ${n.z.toFixed(1)}`);
  } assert.ok(flown > 40, 'thrown: ' + flown);
});

test('nobody can land there, steer as he may', async () => {
  const { HOLY, map, holyAt, newMove, stepMove } = await load(), col = map.col; let n = 0, worst = 0;
  for (const h of HOLY) for (let i = 0; i < (h.id === 'baitul' ? 60 : h.id === 'house' ? 8 : 30); i++) {
    const a = i * 2.4, r = Math.max(h.hx, h.hz) * (i % 5) * 0.55, x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r; if (Math.abs(x) > 690 || Math.abs(z) > 345) continue;
    const s = newMove(x, 95, z); s.para = true; let t = 0;
    for (; t < 45 && s.para; t += 1 / 30) { const yaw = Math.atan2(-(h.x - s.x), -(h.z - s.z)); stepMove(s, { mx: 0, mz: 1, yaw, jump: false, sprint: true, crouch: false, ads: false, speedMul: 1 }, 1 / 30, col); }
    n++; worst = Math.max(worst, t); assert.ok(!s.para, `still in the air over ${h.id}`); assert.ok(!holyAt(s.x, undefined, s.z), `${h.kind} ${h.id}: landed at ${s.x.toFixed(1)}, ${s.y.toFixed(1)}, ${s.z.toFixed(1)}`);
  }
  console.log(`# ${n} jumps, longest ${worst.toFixed(1)} s`);
});

test('nobody gets into the mosque or onto its roof', async () => {
  const { map, newMove, stepMove, mulberry32 } = await load(), col = map.col, r = mulberry32(7); let veranda = 0;
  const starts = [[222.7, 122], [222.7, 160], [205, 125], [205, 150], [205, 175], [219.6, 190], [236, 121], [262.5, 140], [240, 158]];
  for (let i = 0; i < 90; i++) {
    const [x, z] = starts[i % starts.length], roof = i % 2 === 0, s = newMove(x + r() - 0.5, 0, z + r() - 0.5); s.y = col.ground(s.x, s.z, roof ? 60 : 3); if (s.y > 12) s.y = col.ground(s.x, s.z, 9); s.grounded = true;
    let tx = B.x, tz = B.z, turn = 0;
    for (let t = 0; t < 25; t += 1 / 30) {
      if ((turn -= 1 / 30) < 0) { turn = 0.6 + r() * 1.6; tx = 212 + r() * 48; tz = 126 + r() * 30; }
      stepMove(s, { mx: 0, mz: 1, yaw: Math.atan2(-(tx - s.x), -(tz - s.z)), jump: r() < 0.08, sprint: true, crouch: false, ads: false, speedMul: 1.1 }, 1 / 30, col);
      const cube = Math.abs(s.x - 222.7) < 10.4 && Math.abs(s.z - 141.7) < 10.4, hall = s.x > 233.7 && s.x < 259.7 && s.z > 127 && s.z < 154.7; assert.ok(!cube && !hall, `in at ${s.x.toFixed(1)}, ${s.y.toFixed(1)}, ${s.z.toFixed(1)}`);
      const over = s.x > 212 && s.x < 260 && s.z > 126.5 && s.z < 155; assert.ok(!(over && s.y > 4.3), `on top at ${s.x.toFixed(1)}, ${s.y.toFixed(1)}, ${s.z.toFixed(1)}`);
      if (over && s.y > 1.2) veranda++;
    }
  }
  assert.ok(veranda > 50, 'the veranda can be reached');
});

test('no vehicle stands in there or gets in', async () => {
  const { setup, map, holyAt } = await load(), { newVeh, stepVehicle } = await import('../shared/vehicle'), { w } = setup(3);
  for (const v of (w as unknown as { rides: { list: { s: { x: number; z: number } }[] } }).rides.list) assert.ok(!holyAt(v.s.x, undefined, v.s.z), `parked at ${v.s.x}, ${v.s.z}`);
  for (let i = 0; i < 48; i++) { const a = i * 0.131, s = newVeh(B.x + Math.cos(a) * 62, 0, B.z + Math.sin(a) * 50, 0); if (holyAt(s.x, undefined, s.z, 1)) continue; s.y = map.col.ground(s.x, s.z, 3);
    for (let t = 0; t < 300; t++) { const to = Math.atan2(-(B.x - s.x), -(B.z - s.z)), e = Math.atan2(Math.sin(s.yaw - to), Math.cos(s.yaw - to)); if (!t) s.yaw = to; stepVehicle(s, { gas: 1, steer: Math.max(-1, Math.min(1, e * 2)), brake: false, dead: false }, (i % 2) as 0, 1 / 30, map.col); assert.ok(!holyAt(s.x, undefined, s.z, 0.5), `drove in at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`); }
  }
});

test('bots stay out and nobody fires in a whole minute of play', async () => {
  const { setup, holyAt } = await load(), { w, run } = setup(11); let inside = 0, bad = 0;
  for (let i = 0; i < 120; i++) { run(0.5); for (const f of w.fighters.values()) if (f.alive && !f.m.para && holyAt(f.m.x, f.m.y, f.m.z)) inside++; for (const s of (w as unknown as { shots: { sx: number; sz: number; x: number; y: number; z: number }[] }).shots) if (holyAt(s.sx, undefined, s.sz, -0.5) || holyAt(s.x, s.y, s.z, -0.3)) bad++; }
  assert.equal(bad, 0, 'shots'); assert.ok(inside < 5, 'bots inside: ' + inside);
});
