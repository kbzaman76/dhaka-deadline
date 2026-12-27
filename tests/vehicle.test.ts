/** Three-wheelers on the streets of Dhaka: driving, the checks on it, seats, guns, damage, traffic. */
import './city';
import assert from 'node:assert/strict';
import test from 'node:test';
import { DT, GHOST_SEC, RADIUS, STAND_H } from '../shared/constants';
import { angDelta, mulberry32 } from '../shared/math';
import { DRV, VF, encodeDrive, encodeShot } from '../shared/protocol';
import { BURN_SEC, VEH, canAim, exitSpot, newVeh, rayVehicle, seatPos, stepVehicle, vehDist, vehFits, vehForward, vehHit, vehPerson, vehSpeed, type VehInput, type VehKind } from '../shared/vehicle';
import type { Veh } from '../server/fleet';
import type { World } from '../server/world';
import { setup, shootAt } from './kit';

type Player = ReturnType<ReturnType<typeof setup>['join']>;
/** A quiet city: no bots, no traffic, the parked vehicles out of the way. */
function quiet(seed = 5) {
  const s = setup(seed, { bots: false });
  for (const v of s.w.rides.list) { v.backAt = 1e9; v.civ = false; }
  return s;
}
/** A straight piece of main road with nothing on it, and the heading along it. */
function street(w: World, len = 45, skip = 0) {
  const R = w.rides.roads;
  for (const l of R.legs) {
    if (l.edge || l.road.c > 1 || l.len < len + 12 || l.road.w < 5.6) continue;
    const a = { ...R.along(l, 6) }, b = { ...R.along(l, 6 + len) }, dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
    if (Math.hypot(dx, dz) < 0.985) continue;
    const yaw = Math.atan2(-dx, -dz); let ok = true;
    for (let s = 0; s <= len && ok; s += 1) for (const o of [-3.4, -1.6, 0, 1.6]) { const p = { x: a.x + dx * s - dz * o, y: 1.2, z: a.z + dz * s + dx * o, yaw }; if (w.map.col.ground(p.x, p.z, 3, 0.2) > 1.36 || (Math.abs(o) < 1 ? !vehFits(0, p, w.map.col, -0.2) : !free(w, p.x, p.y, p.z))) ok = false; }
    if (ok && skip-- <= 0) return { x: a.x, z: a.z, dx, dz, yaw, at: (s: number, o = 0) => ({ x: a.x + dx * s - dz * o, z: a.z + dz * s + dx * o }) };
  }
  throw new Error('no free street');
}
let seq = 0;
/** The page of a driver: predicts with the shared step at 60 Hz, sends 20 packets a second, listens to corrections. */
function driver(w: World, p: Player, v: Veh, steer: (t: number, i: VehInput) => void, o: { stall?: number; seed?: number } = {}) {
  const s = newVeh(v.s.x, v.s.y, v.s.z, v.s.yaw), i: VehInput = { gas: 0, steer: 0, brake: false, dead: false }, r = mulberry32(o.seed ?? 1), wire: Uint8Array[] = [], st = { fixes: 0, m: 0, knocks: 0, s };
  let t = 0, seen = p.msgs.length, hold = 0;
  return { ...st, st, tick() {
    for (; seen < p.msgs.length; seen++) { const m = p.msgs[seen]; if (m.t === 'vfix') { st.fixes++; [s.x, s.y, s.z, s.yaw] = m.p; s.vx = s.vz = 0; } else if (m.t === 'bump') { s.vx += m.x; s.vz += m.z; } }
    for (let q = 0; q < 3; q++) { t += 1 / 60; steer(t, i); const x = s.x, z = s.z; stepVehicle(s, i, v.k, 1 / 60, w.map.col); st.m += Math.hypot(s.x - x, s.z - z); if (vehHit.wall > 3) st.knocks++; }
    wire.push(encodeDrive({ v: v.id, seq: (seq = (seq + 1) & 0xffff), x: s.x, y: s.y, z: s.z, yaw: s.yaw, speed: vehForward(s), steer: s.steer, flags: (s.air ? DRV.air : 0) | (i.gas > 0 ? DRV.gas : 0) }));
    if (o.stall && t > hold && r() < 0.02) hold = t + r() * o.stall;
    if (t >= hold) while (wire.length) p.c.receive(wire.shift()!);
  } };
}
const free = (w: World, x: number, y: number, z: number) => { const q = { x, z }; return !w.map.col.resolve(q, y, STAND_H, RADIUS - 0.03, 0.4); };

/** Nobody has ever hit him (a clock alone does not tell: it runs). */
const unhurt = (f: { hurtAt: number }) => f.hurtAt < 0;

test('driving never ends inside a wall, whatever the thumb does', () => {
  const { w } = quiet(), col = w.map.col, S = w.rides.roads.spots, r = mulberry32(9);
  let steps = 0, top = [0, 0];
  for (let n = 0; n < 40; n++) {
    const k = (n % 2) as VehKind, a = S[Math.floor(r() * S.length)], s = newVeh(a.x, a.y, a.z, a.yaw), i: VehInput = { gas: 1, steer: 0, brake: false, dead: false }, dt = n % 4 < 2 ? 0.05 : 1 / 60;
    for (let t = 0; t < 15; t += dt, steps++) {
      if (r() < dt * 1.5) { i.steer = r() * 2 - 1; i.gas = r() < 0.85 ? 1 : -1; i.brake = r() < 0.08; }
      const x = s.x, y = s.y, z = s.z; stepVehicle(s, i, k, dt, col);
      assert.ok(vehFits(k, s, col, 0.09) || vehFits(k, { ...s, y: s.y + 0.25 }, col, 0.09), `run ${n}: in a wall at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`);
      const v = Math.hypot(s.x - x, s.z - z) / dt; top[k] = Math.max(top[k], v);
      assert.ok(s.y < 9, `up the stairs to ${s.y.toFixed(1)} m`);
      assert.ok(v * dt < VEH[k].top * dt + 0.3, `jumped ${(v * dt).toFixed(2)} m`); // a push out of a corner is allowed, a leap is not
      assert.ok(Math.abs(s.y - y) < 0.7 && s.y > w.map.terrain.height(s.x, s.z) - 0.7, `height ${y.toFixed(2)} to ${s.y.toFixed(2)}, ground ${w.map.terrain.height(s.x, s.z).toFixed(2)} at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`);
    }
  }
  assert.ok(top[0] > 12 && top[1] > 8.3, `top speeds ${top.map((q) => q.toFixed(1))}`);
});

test('parking places: on the road, not in a junction, not in anything solid, enough of them', () => {
  const { w } = setup(3, { bots: false }), G = w.map.city!.ground, parked = w.rides.list.filter((v) => !v.civ && !v.backAt);
  assert.ok(w.rides.roads.spots.length > 60);
  assert.equal(parked.length, 24);
  for (const v of parked) {
    assert.ok(G.sd(G.road, v.s.x, v.s.z) < -0.6 && G.sd(G.foot, v.s.x, v.s.z) < 0, 'on the carriageway');
    assert.ok(vehFits(v.k, v.s, w.map.col, -0.05));
    for (const o of parked) if (o !== v) assert.ok(Math.hypot(o.s.x - v.s.x, o.s.z - v.s.z) > 15);
  }
  const traffic = w.rides.list.filter((v) => v.civ).length;
  assert.ok(traffic >= 6 && traffic <= 8, `${traffic} in traffic`);
});

test('getting in: only within reach, only a free seat, not while it races past', () => {
  const { w, join, spawn } = quiet(), at = street(w), v = w.rides.put(0, at.x, at.z, at.yaw);
  const a = join('A'), b = join('B'), c = join('C'), pa = at.at(0, -6), pb = at.at(0, -1.6), pc = at.at(0, 1.6);
  spawn(a, pa.x, pa.z); spawn(b, pb.x, pb.z); spawn(c, pc.x, pc.z);
  a.say({ t: 'ride', v: v.id, s: 0 }); w.tick();
  assert.equal(a.e.ride, 0, 'six metres away');
  b.say({ t: 'ride', v: v.id, s: 0 }); w.tick();
  assert.equal(b.e.ride, v.id); assert.equal(b.of('ride').at(-1)!.s, 0);
  c.say({ t: 'ride', v: v.id, s: 0 }); w.tick();
  assert.equal(c.e.ride, 0, 'the handlebar is taken'); assert.equal(c.of('no').at(-1)!.why, 'seat');
  c.say({ t: 'ride', v: v.id, s: -1 }); w.tick();
  assert.equal(c.e.seat, 1);
  c.say({ t: 'seat', s: 0 }); c.say({ t: 'seat', s: 9 }); c.say({ t: 'seat', s: 0.5 }); c.say('{"t":"seat","s":{}}'); w.tick();
  assert.equal(c.e.seat, 1); assert.equal(v.seats[0], b.e);
  c.say({ t: 'seat', s: 2 }); w.tick(); assert.equal(c.e.seat, 2); assert.equal(v.seats[1], null);
  // everybody hears about it
  const row = a.snap!.vehs.find((q) => q.id === v.id)!;
  assert.deepEqual(row.seats, [b.e.id, 0, c.e.id, 0]);
  v.at = -9; v.s.vx = at.dx * 9; v.s.vz = at.dz * 9; c.say({ t: 'leave' }); w.tick(); w.tick();
  const f = c.e; Object.assign(f.m, { x: v.s.x - at.dz * 1.5, z: v.s.z + at.dx * 1.5 });
  c.say({ t: 'ride', v: v.id, s: 1 }); w.tick(); assert.equal(f.ride, 0, 'nobody jumps onto a racing one');
});

test('an honest driver is believed, on a good and on a bad line, and walls stop him in both worlds', () => {
  for (const stall of [0, 0.5]) for (const seed of [1, 2, 3]) {
    const { w, join, spawn, clock } = quiet(seed), S = w.rides.roads.spots, sp = S[seed * 7], k = (seed % 2) as VehKind, v = w.rides.put(k, sp.x, sp.z, sp.yaw), p = join('A'), o = { x: 0, y: 0, z: 0 };
    assert.ok(exitSpot(k, v.s, 0, w.map.col, () => false, o)); spawn(p, o.x, o.z, o.y); p.say({ t: 'ride', v: v.id, s: 0 }); w.tick();
    const r = mulberry32(seed + 40); let gas = 1, st = 0, br = false, still = 0;
    const d: ReturnType<typeof driver> = driver(w, p, v, (_t, i) => { still = d && vehSpeed(d.s) < 0.4 ? still + 1 : 0; if (still > 70) { gas = -gas; st = -st || 0.6; br = false; still = 0; } else if (r() < 0.02) { st = (r() * 2 - 1) * (r() < 0.6 ? 0.35 : 1); gas = r() < 0.86 ? 1 : -1; br = r() < 0.06; } i.gas = gas; i.steer = st; i.brake = br; }, { stall, seed });
    let err = 0;
    for (let t = 0; t < 40 * 20; t++) { d.tick(); w.tick(); clock.ms += 50; if (!stall) err = Math.max(err, Math.hypot(d.s.x - v.s.x, d.s.z - v.s.z)); }
    assert.ok(d.st.m > 35, `only ${d.st.m.toFixed(0)} m`);
    assert.ok(d.st.fixes <= (stall ? 3 : 0), `${d.st.fixes} corrections in 40 s, stall ${stall}, ${d.st.m.toFixed(0)} m, ${d.st.knocks} knocks`);
    if (!stall) assert.ok(err < 0.05);
    const row = p.snap!.vehs.find((q) => q.id === v.id)!; assert.equal(row.seats[0], p.e.id); assert.ok(Math.hypot(p.e.m.x - v.s.x, p.e.m.z - v.s.z) < 1);
  }
});

test('a modified driver: no racing, no leaps through houses, no flying, no spinning on the spot', () => {
  const { w, join, spawn } = quiet(), at = street(w, 45), p = join('A'), v = w.rides.put(0, at.x, at.z, at.yaw), side = at.at(0, -1.6);
  spawn(p, side.x, side.z); p.say({ t: 'ride', v: v.id, s: 0 }); w.tick();
  const send = (x: number, y: number, z: number, yaw = v.s.yaw) => p.c.receive(encodeDrive({ v: v.id, seq: (seq = (seq + 1) & 0xffff), x, y, z, yaw, speed: 9, steer: 0, flags: 0 }));
  // racing up and down the free piece of road
  let went = 0, dir = 1;
  for (let t = 0; t < 100; t++) for (let n = 0; n < 3; n++) {
    const along = (v.s.x - at.x) * at.dx + (v.s.z - at.z) * at.dz; if (along > 40) dir = -1; else if (along < 3) dir = 1;
    const x0 = v.s.x, z0 = v.s.z; send(x0 + at.dx * dir * 1.4, v.s.y, z0 + at.dz * dir * 1.4); went += Math.hypot(v.s.x - x0, v.s.z - z0); if (n === 2) w.tick();
  }
  assert.ok(went < VEH[0].top * 5 * 1.15 + 24, `${went.toFixed(0)} m in 5 s`);
  // up into the air
  const y0 = v.s.y; let high = 0; for (let t = 0; t < 100; t++) { send(v.s.x, v.s.y + 0.6, v.s.z); if (v.s.y > y0 + 1) high++; w.tick(); }
  assert.ok(high < 30, `${high} ticks in the air`); assert.ok(v.s.y < y0 + 3);
  // spinning
  let turned = 0; for (let t = 0; t < 40; t++) { const a = v.s.yaw; send(v.s.x, v.s.y, v.s.z, a + 0.9); turned += Math.abs(angDelta(a, v.s.yaw)); w.tick(); }
  assert.ok(turned < 12, `${turned.toFixed(1)} rad in 2 s`);
  // through houses: from one side of a block to the other in one packet or in many
  let tried = 0, through = 0;
  for (const c of w.map.col.list) {
    if (c.t !== 'box' || c.hy < 1.5 || Math.min(c.hx, c.hz) > 6 || tried > 40) continue;
    const alongX = c.hx < c.hz, n = alongX ? [Math.cos(c.rot), -Math.sin(c.rot)] : [Math.sin(c.rot), Math.cos(c.rot)], h = Math.min(c.hx, c.hz) + 0.75, yaw = Math.atan2(-n[0], -n[1]) + Math.PI / 2;
    const y = w.map.col.ground(c.x + n[0] * h, c.z + n[1] * h, 2.2, 0.1), A = { x: c.x + n[0] * h, y, z: c.z + n[1] * h, yaw }, B = { x: c.x - n[0] * h, y, z: c.z - n[1] * h, yaw };
    if (!vehFits(0, A, w.map.col) || !vehFits(0, B, w.map.col)) continue;
    tried++;
    Object.assign(v.s, A, { vx: 0, vz: 0, slope: 0 }); v.bank = 30; w.tick();
    for (let i = 1; i <= 12; i++) { v.bank = 30; v.turn = 3; send(A.x + ((B.x - A.x) * i) / 12, y, A.z + ((B.z - A.z) * i) / 12, yaw); }
    send(B.x, y, B.z, yaw);
    if ((v.s.x - c.x) * n[0] + (v.s.z - c.z) * n[1] < 0) through++;
  }
  assert.ok(tried > 5, `${tried} walls tried`); assert.equal(through, 0);
  // somebody else's vehicle, or none at all
  const o = w.rides.put(1, at.at(20).x, at.at(20).z, at.yaw), ox = o.s.x; p.c.receive(encodeDrive({ v: o.id, seq: (seq = (seq + 1) & 0xffff), x: ox + 0.5, y: o.s.y, z: o.s.z, yaw: o.s.yaw, speed: 0, steer: 0, flags: 0 })); assert.equal(o.s.x, ox);
  for (const junk of [new Uint8Array(15).fill(4), new Uint8Array([4]), new Uint8Array(15).fill(255)]) p.c.receive(junk);
  w.tick(); assert.ok(Number.isFinite(v.s.x));
});

test('nobody gets out into a wall, onto a roof or under the ground', () => {
  const { w, join, spawn } = quiet(), S = w.rides.roads.spots, col = w.map.col, r = mulberry32(4), p = join('A'), v = w.rides.put(0, S[0].x, S[0].z, S[0].yaw);
  const f = spawn(p, S[0].x + 1.8, S[0].z, 1.35); let out = 0, stuck = 0;
  for (let n = 0; n < 250; n++) {
    // drive it blindly into something and get out there
    const a = S[Math.floor(r() * S.length)], s = v.s; Object.assign(s, newVeh(a.x, a.y, a.z, r() * 6.28));
    for (let q = 0; q < 50; q++) stepVehicle(s, { gas: 1, steer: r() < 0.5 ? 0.6 : -0.6, brake: false, dead: false }, 0, 0.05, col);
    s.vx = s.vz = 0; v.seats = [null, null, null]; f.ride = 0; Object.assign(f.m, { x: s.x + Math.cos(s.yaw) * 1.1, y: s.y, z: s.z - Math.sin(s.yaw) * 1.1, para: false });
    v.seats[n % 3] = f; f.ride = v.id; f.seat = n % 3;
    if (!w.rides.leave(f)) { stuck++; continue; }
    out++;
    assert.ok(free(w, f.m.x, f.m.y, f.m.z), `in something solid at ${f.m.x.toFixed(1)}, ${f.m.z.toFixed(1)}`);
    assert.ok(vehDist(0, s, f.m.x, f.m.z) < 2, 'too far'); assert.ok(!vehPerson(0, s, f.m.x, f.m.y, f.m.z), 'inside the vehicle');
    assert.ok(f.m.y > w.map.terrain.height(f.m.x, f.m.z) - 0.05 || f.m.swim); assert.ok(f.m.y < s.y + 0.7);
    assert.ok(col.clear(s.x, s.y + 1.3, s.z, f.m.x, f.m.y + 1.3, f.m.z), 'through a wall');
  }
  assert.ok(out > 200, `${out} out, ${stuck} without room`);
});

test('a run-over player pays the driver with his time; the slow and the protected are safe', () => {
  const { w, join, spawn } = quiet(), at = street(w), a = join('A'), b = join('B'), v = w.rides.put(0, at.x, at.z, at.yaw), side = at.at(0, -1.6);
  const f = spawn(a, side.x, side.z); a.say({ t: 'ride', v: v.id, s: 0 }); w.tick();
  const far = at.at(32), t = spawn(b, far.x, far.z); t.time = 122; const before = f.time;
  const d = driver(w, a, v, (_q, i) => { i.gas = 1; });
  for (let i = 0; i < 90 && t.alive; i++) { d.tick(); w.tick(); }
  assert.ok(!t.alive, 'still standing'); assert.ok(f.time > before + 105, `${f.time.toFixed(0)} from ${before.toFixed(0)}`);
  const k = a.of('kill').at(-1)!; assert.equal(k.w, 'car'); assert.equal(k.k, f.id); assert.equal(b.of('dead').at(-1)!.r, 'car'); assert.equal(b.of('dead').at(-1)!.killer, 'A');
  // walking pace only pushes
  const c = join('C'), near = at.at((v.s.x - at.x) * at.dx + (v.s.z - at.z) * at.dz + 4), u = spawn(c, near.x, near.z); v.s.vx = v.s.vz = 0; v.at = -9; v.seats[0] = null; f.ride = 0;
  for (let i = 0; i < 60; i++) { v.s.vx = at.dx * 2.4; v.s.vz = at.dz * 2.4; w.tick(); }
  assert.ok(unhurt(u), 'pushed, not hurt');
});

test('passengers shoot to the sides with small guns, the driver never', () => {
  const { w, join, spawn, run } = quiet(), at = street(w), a = join('A'), b = join('B'), c = join('C'), v = w.rides.put(0, at.at(20).x, at.at(20).z, at.yaw);
  const s1 = at.at(20, -1.5), s2 = at.at(20, 1.5), fa = spawn(a, s1.x, s1.z), fb = spawn(b, s2.x, s2.z), far = at.at(13, -3.4), t = spawn(c, far.x, far.z);
  a.say({ t: 'ride', v: v.id, s: 0 }); b.say({ t: 'ride', v: v.id, s: 1 }); run(0.5);
  assert.equal(fb.seat, 1);
  for (let i = 0; i < 10; i++) { shootAt(w, fa, t); run(0.2); } assert.ok(unhurt(t), 'the driver has his hands full'); const had = [t.time, fb.time];
  assert.ok(w.map.col.clear(fb.m.x, fb.m.y + 1, fb.m.z, t.m.x, t.m.y + 1, t.m.z));
  for (let i = 0; i < 6 && t.alive; i++) { shootAt(w, fb, t); run(0.25); } assert.ok(!t.alive || t.time < had[0] - 60, `${t.time} of ${had[0]}`); assert.ok(fb.time > had[1] + 50, 'and the time is his');
  // straight ahead is the driver's back
  const d = join('D'), ahead = at.at(30), u = spawn(d, ahead.x, ahead.z); for (let i = 0; i < 6; i++) { shootAt(w, fb, u); run(0.25); } assert.ok(unhurt(u));
  fb.guns[0] = { w: 6, mag: 5 }; fb.active = 0; const e = join('E'), left = at.at(18, -3.4), x = spawn(e, left.x, left.z); shootAt(w, fb, x); run(0.3); assert.ok(unhurt(x), 'no sniper rifle in there');
  assert.ok(!canAim(0, 0, 0, 1.5) && canAim(0, 1, 0, 1.5) && canAim(1, 3, 0, Math.PI) && !canAim(1, 3, 0, 0));
});

test('bodywork stops bullets, open sides do not; then it smokes, burns and blows up', () => {
  const { w, join, spawn, run } = quiet(), at = street(w), a = join('A'), b = join('B'), v = w.rides.put(0, at.at(22).x, at.at(22).z, at.yaw), s1 = at.at(22, -1.5), behind = at.at(8), beside = at.at(22.3, -3.4);
  const f = spawn(a, s1.x, s1.z), g = spawn(b, behind.x, behind.z); a.say({ t: 'ride', v: v.id, s: 0 }); run(0.3);
  // the ray itself: chest of the driver from the side is free, from behind the engine is in the way
  const o = seatPos(0, v.s, 0, { x: 0, y: 0, z: 0 }), cy = o.y + 0.85, ray = (x: number, y: number, z: number) => { const dx = o.x - x, dy = cy - y, dz = o.z - z, l = Math.hypot(dx, dy, dz); return rayVehicle(0, v.s, x, y, z, dx / l, dy / l, dz / l, l); };
  assert.ok(ray(beside.x, cy, beside.z) < 0); assert.ok(ray(behind.x, 0.7 + v.s.y, behind.z) > 0);
  const low = () => { const oy = g.m.y + 1.2, dx = v.s.x - g.m.x, dy = v.s.y + 0.8 - oy, dz = v.s.z - g.m.z, l = Math.hypot(dx, dy, dz); b.c.receive(encodeShot({ seq: w.tickN & 0xffff, w: g.guns[g.active]!.w, time: w.now, ox: g.m.x, oy, oz: g.m.z, dx: dx / l, dy: dy / l, dz: dz / l })); };
  const hp = v.hp; low(); run(0.3); assert.ok(v.hp < hp, 'the back took it'); assert.ok(unhurt(f));
  g.m.x = beside.x; g.m.z = beside.z; g.hx.fill(g.m.x); g.hz.fill(g.m.z); shootAt(w, g, f); run(0.2); assert.ok(!unhurt(f), 'open side');
  // finish it off
  g.guns[2]!.mag = 99; f.time = 400; g.m.x = behind.x; g.m.z = behind.z; g.hx.fill(g.m.x); g.hz.fill(g.m.z); g.time = 100;
  for (let i = 0; i < 60 && !v.boomAt; i++) { low(); run(0.2); }
  assert.ok(v.boomAt, 'burning'); w.tick(); assert.ok(b.snap!.vehs.find((q) => q.id === v.id)!.flags & VF.burn); assert.ok(f.alive);
  run(BURN_SEC + 0.2); assert.equal(b.of('vboom').length, 1); assert.ok(!f.alive, 'he stayed in'); assert.ok(g.time > 300, 'his time goes to the shooter');
  assert.equal(b.of('kill').at(-1)!.w, 'blast');
  v.s.x += 0; run(30); g.m.x += 120; run(60); assert.ok(!v.wreckEnd, 'the wreck is gone'); // and comes back somewhere else later
});

test('water kills the engine and nobody drowns in there', () => {
  const { w, join, spawn, run } = quiet(), G = w.map.city!.ground; let at = { x: 0, z: 0 };
  for (let i = 0; i < 40000 && !at.x; i++) { const x = Math.sin(i * 1.3) * 690, z = Math.cos(i * 2.1) * 340; if (G.sd(G.water, x, z) < -8 && w.map.col.ground(x, z, 50) < -1.5) at = { x, z }; }
  assert.ok(at.x, 'no lake');
  const p = join('A'), v = w.rides.put(1, at.x, at.z, 0, 0.5), f = spawn(p, at.x + 1, at.z, 0.5); p.say({ t: 'ride', v: v.id, s: 0 }); w.tick(); assert.equal(f.ride, v.id);
  v.at = -9; run(4); assert.ok(v.wet); assert.equal(f.ride, 0); assert.ok(f.m.swim || f.m.grounded); assert.ok(f.m.y > -1.6 || f.m.grounded);
  assert.equal(w.rides.nearest(f, 9), null, 'a drowned engine is no use');
});

test('traffic keeps to the road, stops for people, flees from bullets and leaves the vehicle behind', () => {
  const { w, join, spawn, run } = setup(8, { bots: false }), G = w.map.city!.ground, F = w.rides, civ = () => F.list.filter((v) => v.civ);
  for (const v of F.list) if (!v.civ) v.backAt = 1e9;
  let off = 0, n = 0, m = 0;
  for (let t = 0; t < 60 * 20; t++) { w.tick(); for (const v of civ()) { n++; m += vehSpeed(v.s) * DT; if (G.sd(G.road, v.s.x, v.s.z) > 0.2) off++; assert.ok(vehFits(v.k, { ...v.s, y: v.s.y + 0.25 }, w.map.col, 0.05)); } }
  assert.ok(off / n < 0.03, `${((off / n) * 100).toFixed(1)}% beside the road`); assert.ok(m / (n * DT) > 2.5, `${(m / (n * DT)).toFixed(1)} m/s`);
  // somebody steps in front of one
  const v = civ()[0]; for (let t = 0; t < 400 && !(vehSpeed(v.s) > 3.5 && Math.abs(v.s.steer) < 0.08); t++) w.tick();
  const p = join('A'), sp = vehSpeed(v.s), x = v.s.x + (v.s.vx / sp) * 11, z = v.s.z + (v.s.vz / sp) * 11, f = spawn(p, x, z);
  let near = 99; for (let t = 0; t < 80; t++) { w.tick(); near = Math.min(near, vehDist(v.k, v.s, f.m.x, f.m.z)); }
  assert.ok(unhurt(f), 'run over by the traffic'); assert.ok(near < 9);
  // a shot: he stops, gets off and runs; the vehicle can be taken
  F.damage(v, 20, f); run(4); assert.ok(!v.civ); const fled = p.of('flee').filter((m) => m.v === v.id); assert.equal(fled.length, 1); // others may have had a bump elsewhere in the city assert.ok(fled[0].p.length >= 4); assert.ok(vehSpeed(v.s) < 0.5); assert.ok(v.hp > 0);
  Object.assign(f.m, { x: v.s.x + Math.cos(v.s.yaw) * 1.4, y: v.s.y, z: v.s.z - Math.sin(v.s.yaw) * 1.4 }); assert.ok(F.board(f, v.id, 0));
});

test('snapshots: near ones every time, far ones seldom, standing ones hardly ever', () => {
  const { w, join, spawn } = quiet(), at = street(w), p = join('A'), f = spawn(p, at.x, at.z), near = w.rides.put(0, at.at(12).x, at.at(12).z, at.yaw), far = w.rides.put(1, f.m.x > 0 ? -600 : 600, 0, 0), got = [0, 0]; let bytes = 0;
  const send = p.c.send; (p.c as { send: typeof send }).send = (d) => { if (typeof d !== 'string') bytes += d.length; send(d); };
  for (let t = 0; t < 10; t++) w.tick();
  bytes = 0; for (let t = 0; t < 200; t++) { near.s.vx = near.s.vx ? 0 : 0.01; w.tick(); for (const v of p.snap!.vehs) { if (v.id === near.id) got[0]++; if (v.id === far.id) got[1]++; } }
  assert.ok(got[1] >= 9 && got[1] <= 12, `far and still: ${got[1]} in 10 s`); assert.ok(got[0] >= 50, `near: ${got[0]}`);
});

test('who was killed while he was away is told so, once', () => {
  const { w, join, spawn, run } = quiet(), at = street(w), a = join('Karim', { sid: 'abcdefabcdef1234' }), b = join('Rahim'), v = spawn(a, at.at(20).x, at.at(20).z), s = spawn(b, at.x, at.z);
  v.time = 12; v.kills = 3; a.c.close(); run(1); shootAt(w, s, v); run(1); assert.ok(!v.alive);
  const back = join('Karim', { sid: 'abcdefabcdef1234' }); w.tick(); const m = back.of('welcome')[0]; assert.equal(m.resumed, false); assert.equal(m.fell?.killer, 'Rahim'); assert.equal(m.fell?.kills, 3);
  const again = join('Karim', { sid: 'abcdefabcdef1234' }); w.tick(); assert.equal(again.of('welcome')[0].fell, undefined);
  // he only waited too long: nothing to tell
  const c = join('C', { sid: 'cccccccccccccccc' }); spawn(c, at.at(30).x, at.at(30).z); c.c.close(); run(GHOST_SEC + 1); const c2 = join('C', { sid: 'cccccccccccccccc' }); w.tick(); assert.equal(c2.of('welcome')[0].fell, undefined);
});

test('a lost driver lets it roll out, comes back to his seat, and a dead or gone one frees it', () => {
  const { w, join, spawn, run } = quiet(), at = street(w), a = join('A', { sid: 'aaaaaaaaaaaaaaaa' }), v = w.rides.put(0, at.x, at.z, at.yaw), side = at.at(0, -1.6), f = spawn(a, side.x, side.z); a.say({ t: 'ride', v: v.id, s: 0 }); w.tick();
  const d = driver(w, a, v, (_t, i) => { i.gas = 1; }); for (let i = 0; i < 50; i++) { d.tick(); w.tick(); } assert.ok(vehSpeed(v.s) > 8);
  a.c.close(); run(8); assert.ok(vehSpeed(v.s) < 0.3, 'rolled out'); assert.equal(v.seats[0], f);
  const back = join('A', { sid: 'aaaaaaaaaaaaaaaa' }); w.tick(); assert.equal(back.of('ride')[0].v, v.id); assert.equal(back.e, f);
  back.c.close(); run(GHOST_SEC + 1); assert.equal(v.seats[0], null);
});

test('30 vehicles cost next to nothing', () => {
  const { w } = setup(2, { bots: false }), step = w.rides.step.bind(w.rides), took: number[] = [];
  w.rides.step = (s) => { const t = performance.now(); step(s); took.push(performance.now() - t); };
  for (let i = 0; i < 1300; i++) w.tick();
  assert.equal(w.rides.list.length >= 30, true); const calm = took.slice(100).sort((x, y) => x - y).slice(0, 1080), ms = calm.reduce((x, y) => x + y, 0) / calm.length; // without the slowest tenth: those are the other programs on a busy machine
  assert.ok(ms < 0.3, `${ms.toFixed(3)} ms per tick`); // 0.06 on a quiet machine
});

test('a private room has vehicles to take and no computer drivers, for as long as it is played', () => {
  const { w } = setup(9, { bots: false, room: 'k7m2q' }), F = w.rides;
  assert.ok(F.list.length >= 20 && F.list.every((v) => !v.civ), 'parked ones only');
  for (let t = 0; t < 20 * 90; t++) w.tick();
  assert.ok(F.list.every((v) => !v.civ), 'and nobody drives off with them later');
});

test('who gets in takes his hand off the time booth', () => {
  const { w, join, spawn } = quiet(), at = street(w), v = w.rides.put(1, at.x, at.z, at.yaw), a = join('A'), p = at.at(0, -1.6);
  spawn(a, p.x, p.z); a.e.booth = 1;
  assert.ok(w.rides.board(a.e, v.id, 0)); assert.equal(a.e.booth, 0); assert.equal(a.e.ride, v.id);
});

test('others see an even ride although the packets come in bursts', () => {
  const { w, join, spawn } = quiet(3), at = street(w, 45), v = w.rides.put(0, at.x, at.z, at.yaw), a = join('A'), b = join('B'), pa = at.at(0, -1.6), pb = at.at(20, -4.5);
  spawn(a, pa.x, pa.z); spawn(b, pb.x, pb.z); w.tick(); assert.ok(w.rides.board(a.e, v.id, 0));
  const s = newVeh(v.s.x, v.s.y, v.s.z, v.s.yaw), i: VehInput = { gas: 1, steer: 0, brake: false, dead: false }, wire: { at: number; d: Uint8Array }[] = [], r = mulberry32(4), seen: { t: number; m: number }[] = [];
  let k = 0, last = 0;
  for (let t = 0; t < 78; t++) {
    for (let q = 0; q < 3; q++) stepVehicle(s, i, 0, 1 / 60, w.map.col);
    last = Math.max(last, t + r() * 2.4); // up to 120 ms late, never out of order
    wire.push({ at: last, d: encodeDrive({ seq: (seq = (seq + 1) & 0xffff), v: v.id, x: s.x, y: s.y, z: s.z, yaw: s.yaw, speed: vehForward(s), steer: 0, flags: DRV.gas }) });
    while (k < wire.length && wire[k].at <= t) a.c.receive(wire[k++].d);
    w.tick();
    const row = b.snap!.vehs.find((q) => q.id === v.id); if (row && t > 45) { const T = b.snap!.now - row.age, l = seen.at(-1); if (!l || T > l.t + 0.004) seen.push({ t: T, m: Math.hypot(row.x - at.x, row.z - at.z) }); }
  }
  const sp = seen.slice(1).map((q, n) => (q.m - seen[n].m) / (q.t - seen[n].t));
  assert.ok(seen.length > 12); assert.equal(a.of('vfix').length, 0);
  assert.ok(Math.max(...sp) < VEH[0].top * 1.25 && Math.min(...sp) > VEH[0].top * 0.75, `speed between two pictures ${Math.min(...sp).toFixed(1)} to ${Math.max(...sp).toFixed(1)} m/s`);
});

test('two on one bench cannot shoot each other', () => {
  const { w, join, spawn, run } = quiet(), at = street(w), v = w.rides.put(0, at.at(20).x, at.at(20).z, at.yaw), a = join('A'), b = join('B'), p = at.at(20, -1.5), q = at.at(20, 1.5), fa = spawn(a, p.x, p.z), fb = spawn(b, q.x, q.z);
  run(3.5); assert.ok(w.rides.board(fa, v.id, 1)); assert.ok(w.rides.board(fb, v.id, 2)); run(0.5);
  for (let i = 0; i < 6; i++) { shootAt(w, fa, fb); run(0.25); }
  assert.ok(unhurt(fb));
});
