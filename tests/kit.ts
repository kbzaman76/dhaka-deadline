/** Shared by the test files: a quiet world, scripted people, and an honest client that walks with the real movement code. */
import { DT, PROTOCOL } from '../shared/constants';
import { mulberry32 } from '../shared/math';
import { bodyHeight, newMove, stepMove, type MoveInput } from '../shared/physics';
import { F, decodeSnap, encodeInput, encodeShot, type S2C, type Snapshot } from '../shared/protocol';
import { push, vehPerson } from '../shared/vehicle';
import { World, type WorldOpts } from '../server/world';

export const T0 = 1e12;
/** A world plus scripted humans; the bots are frozen so they cannot interfere. */
export function setup(seed = 5, o: Partial<WorldOpts> = {}) {
  const clock = { ms: T0 };
  const w = new World({ ...o, seed, sign: (b) => { let h = 7; for (let i = 0; i < b.length; i++) h = (Math.imul(h, 31) + b.charCodeAt(i)) | 0; return 'sig' + (h >>> 0).toString(36).padStart(8, '0'); }, wall: () => clock.ms });
  for (const f of w.fighters.values()) f.brain = { update() { f.input.mx = f.input.mz = 0; f.input.jump = false; } };
  const join = (name: string, o: Partial<{ sid: string; ticket: string }> = {}) => {
    const msgs: S2C[] = []; let snap: Snapshot | null = null, closed = 0;
    const c = w.connect((d) => { if (typeof d === 'string') msgs.push(...JSON.parse(d)); else snap = decodeSnap(d); }, () => { closed++; });
    c.receive(JSON.stringify({ t: 'hello', v: PROTOCOL, ...o }));
    return {
      c, msgs, name, get snap() { return snap; }, get closed() { return closed; }, get e() { return c.ent!; },
      say: (m: unknown) => c.receive(typeof m === 'string' ? m : JSON.stringify(m)),
      of: <K extends S2C['t']>(t: K) => msgs.filter((m) => m.t === t) as Extract<S2C, { t: K }>[],
    };
  };
  const spawn = (p: ReturnType<typeof join>, x: number, z: number, y = w.map.col.ground(x, z, 200)) => {
    p.c.receive(JSON.stringify({ t: 'spawn', area: null, name: p.name, skin: 1 }));
    const f = p.e;
    f.m.para = false; f.m.grounded = true; f.m.x = x; f.m.y = y; f.m.z = z; f.hx.fill(x); f.hy.fill(y); f.hz.fill(z);
    f.protectUntil = 0; f.airTop = y;
    return f;
  };
  const run = (s: number) => { for (let i = 0; i < Math.round(s / DT); i++) { w.tick(); clock.ms += DT * 1000; } };
  return { w, join, spawn, run, clock };
}
/** Two open spots with a clear line between them. */
export function openPair(w: World, d: number) {
  const { col, terrain: T, city } = w.map, low = city ? 1.1 : 1.5; // dry land lies at 1.35 in the city
  for (let i = 0; i < 20000; i++) {
    const x = Math.sin(i * 1.7) * (city ? 640 : 130), z = Math.cos(i * 2.3) * (city ? 300 : 130), y = T.height(x, z), y2 = T.height(x, z - d);
    if (y < low || y2 < low || Math.abs(y - y2) > 1) continue;
    if (col.ground(x, z, 200) - y > 0.05 || col.ground(x, z - d, 200) - y2 > 0.05) continue;
    if (!col.clear(x, y + 1.4, z, x, y2 + 0.9, z - d) || !col.clear(x, y + 1.6, z, x, y2 + 1.6, z - d)) continue;
    let lonely = true;
    for (const f of w.fighters.values()) if (Math.hypot(f.m.x - x, f.m.z - z) < d + 20) lonely = false;
    for (const q of w.items.values()) if (Math.hypot(q.x - x, q.z - z) < 4 || Math.hypot(q.x - x, q.z - z + d) < 4) lonely = false;
    if (lonely) return { x, z };
  }
  throw new Error('no open pair');
}
export const shootAt = (w: World, f: any, v: any, head = false) => {
  const oy = f.m.y + 1.5, ty = v.m.y + (head ? 1.61 : 1.0), dx = v.m.x - f.m.x, dy = ty - oy, dz = v.m.z - f.m.z, l = Math.hypot(dx, dy, dz);
  f.conn.receive(encodeShot({ seq: w.tickN & 0xffff, w: f.guns[f.active].w, time: w.now, ox: f.m.x, oy, oz: f.m.z, dx: dx / l, dy: dy / l, dz: dz / l }));
};
/** Shoots until his clock is empty; returns the number of hits it took. */
export const empty = (w: World, f: any, v: any, head = false) => {
  for (let i = 1; i < 90; i++) { f.nextShot = 0; f.guns[f.active].mag = 9; f.ads = true; shootAt(w, f, v, head); if (!v.alive) return i; }
  throw new Error('still alive at ' + v.time);
};
let seq = 0;
/** A raw movement packet, honest or not. */
export const input = (c: { receive(d: Uint8Array): void }, x: number, y: number, z: number, flags = F.ground) => c.receive(encodeInput({ seq: (seq = (seq + 1) & 0xffff), x, y, z, yaw: 0, pitch: 0, flags }));

/** An honest player: the same stepMove, frame rate and 20 Hz packets as src/game.ts, steered at random, with a jittery link. */
export function walker(w: World, p: ReturnType<ReturnType<typeof setup>['join']>, seed: number, o: { fps?: number; stall?: number } = {}) {
  const r = mulberry32(seed), me = newMove(p.e.m.x, p.e.m.y, p.e.m.z), mi: MoveInput = { mx: 0, mz: 1, yaw: r() * 6.28, jump: false, crouch: false, sprint: true, ads: false, speedMul: 1 };
  me.para = p.e.m.para; me.grounded = p.e.m.grounded;
  let left = 0, acc = 0, n = 0, at = 0, seen = p.msgs.length;
  const wire: { at: number; d: Uint8Array }[] = [], stats = { fixes: 0, moved: 0, sent: 0, worst: 0 };
  let release = 0;
  return {
    me, mi, stats,
    /** One server tick of real time. */
    tick() {
      for (; seen < p.msgs.length; seen++) { const m = p.msgs[seen]; if (m.t === 'fix') { stats.fixes++; stats.worst = Math.max(stats.worst, Math.hypot(m.x - me.x, m.y - me.y, m.z - me.z)); me.x = m.x; me.y = m.y; me.z = m.z; me.vx = me.vz = 0; } }
      left += DT; at += DT;
      const step = 1 / (o.fps ?? 60);
      while (left >= step) {
        left -= step;
        if (--n < 0) { n = Math.floor((0.3 + r() * 2) / step); mi.yaw += (r() - 0.5) * 3; mi.mx = r() < 0.3 ? r() * 2 - 1 : 0; mi.mz = r() < 0.9 ? 1 : -1; mi.crouch = r() < 0.12; mi.sprint = r() < 0.8; mi.ads = r() < 0.1; }
        mi.jump = r() < step * 0.9;
        const k = Math.max(1, Math.ceil(step / 0.02)), ox = me.x, oz = me.z;
        for (let i = 0; i < k; i++) { stepMove(me, mi, step / k, w.map.col); if (me.vy > 0) mi.jump = false; }
        const h = bodyHeight(me.crouch); // out of the bodywork, as Rides.block in src/ride.ts
        for (const v of w.rides.list) if (!v.backAt && vehPerson(v.k, v.s, me.x, me.y, me.z, h)) { me.x += push.x; me.z += push.z; w.map.col.resolve(me, me.y, h, 0.35, 0.4); }
        stats.moved += Math.hypot(me.x - ox, me.z - oz);
        acc += step;
        if (acc >= 0.05) {
          acc = Math.min(acc - 0.05, 0.05); stats.sent++;
          wire.push({ at, d: encodeInput({ seq: (seq = (seq + 1) & 0xffff), x: me.x, y: me.y, z: me.z, yaw: mi.yaw, pitch: 0, flags: (me.grounded ? F.ground : 0) | (me.crouch ? F.crouch : 0) | (mi.sprint && mi.mz > 0.3 ? F.sprint : 0) | (mi.ads ? F.ads : 0) | (me.swim ? F.swim : 0) | (me.para ? F.para : 0) }) });
        }
      }
      if (o.stall && r() < 0.01) release = at + r() * o.stall; // the link hiccups and then delivers everything at once
      if (at >= release) while (wire.length) p.c.receive(wire.shift()!.d);
    },
  };
}
