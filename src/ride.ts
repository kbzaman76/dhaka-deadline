/**
 * Three-wheelers on the page: everybody's vehicles between two pictures of the server, my own one predicted with the shared
 * driving step, bodies that lean and wobble, people in their seats, dust, sound and the drivers who run away.
 */
import * as THREE from 'three';
import type { AudioApi, CharPose, FxApi, GameMap, HudState } from './contracts';
import { createVehicleAudio, type MotorSound } from './audio/vehicles';
import type { Quality } from './quality';
import { createVehicles, vehTilt, type Runner, type VehView } from './render/vehicles';
import { angDelta, clamp, damp, lerp, lerpAngle } from '../shared/math';
import { DRV, VF, type DriveMsg, type S2C, type SnapVeh } from '../shared/protocol';
import {
  BOARD_SPEED, RIDE_RANGE, VEH, WHEEL_R, canAim, exitSpot, newVeh, panelN, push, rayVehicle, seatPos, stepVehicle, vehDist, vehFits, vehForward, vehHit, vehPerson, vehSpeed, vehTouch,
  type VehInput, type VehKind, type VehState,
} from '../shared/vehicle';

const H = 1 / 60;
interface Snap { t: number; x: number; y: number; z: number; yaw: number; speed: number; steer: number }
/** A person somewhere on the street. */
export interface Walker { id: number; x: number; y: number; z: number }

export class Car implements VehView {
  x = 0; y = 0; z = 0; yaw = 0; slope = 0; roll = 0; bob = 0; steer = 0; spin = 0;
  brake = false; burn = false; wreck = false; hp = 1; civ = false;
  k: VehKind = 0; gone = true; wet = false; horn = false; seats: number[] = [0, 0, 0, 0];
  speed = 0; vx = 0; vz = 0; dist = 999; soft = false; lag = 0; late = 0; age = 0;
  told = 0; readonly buf: Snap[] = [];
  /** What is drawn = where it is + this, so that a correction is a glide and not a leap. */
  off = { x: 0, y: 0, z: 0, a: 0 }; jump = false;
  turn = 0; push = 0; rv = 0; bv = 0; dust = 0; was = 0; ready = false;
  constructor(readonly id: number) {}
  get dead() { return this.gone || this.wreck || this.burn || this.wet; }
}

export class Rides {
  readonly cars = new Map<number, Car>();
  /** My seat: id 0 = on foot. */
  id = 0; seat = 0;
  readonly input: VehInput & { horn: boolean } = { gas: 0, steer: 0, brake: false, dead: false, horn: false };
  /** Knock felt in my own seat since the last look, m/s; the game shakes the view with it. */
  jolt = 0;
  private s: VehState = newVeh(); private p: VehState = newVeh(); private acc = 0; private steps = 0;
  /** Where I was at every 50 ms of driving, still to be sent. */
  readonly out: Omit<DriveMsg, 'seq'>[] = [];
  private seatsOf = new Map<number, { car: Car; seat: number }>();
  private readonly draw; private readonly noise;
  private view: Car[] = []; private motors: MotorSound[] = [];
  private runs: { r: Runner; p: number[]; i: number; car: number; wait: number }[] = []; private runners: Runner[] = [];
  private hits = new Map<number, number>(); private time = 0; private v = new THREE.Vector3(); private Q = new THREE.Quaternion();

  constructor(scene: THREE.Scene, private q: Quality, private map: GameMap, audio: AudioApi, private fx: FxApi) {
    this.draw = createVehicles(scene, q); this.noise = createVehicleAudio(audio, q.name === 'low' ? 3 : 5);
  }
  get mine(): Car | null { return this.id ? this.cars.get(this.id) ?? null : null; }
  get driving() { return this.id > 0 && this.seat === 0; }
  get stats() { return this.draw.stats; }
  reset() { this.cars.clear(); this.seatsOf.clear(); this.id = this.seat = 0; this.runs.length = 0; this.runners.length = 0; }

  // ================================================================ from the server
  /** now = the server's clock of this picture; a human driver's vehicle stands where he was `age` seconds before it. */
  snap(now: number, list: SnapVeh[]) {
    for (const m of list) {
      const t = now - m.age, gone = !!(m.flags & VF.gone);
      let c = this.cars.get(m.id); if (!c) this.cars.set(m.id, c = new Car(m.id));
      if (now <= c.told) continue;
      const b = c.buf, l = b[b.length - 1], far = l && Math.hypot(m.x - l.x, m.z - l.z) > 14, back = l && t <= l.t + 0.004;
      c.told = now; c.age = m.age;
      if (far) { b.length = 0; c.ready = false; }
      if (far || !back) {
        c.late = Math.max(c.late, m.age);
        if (l && !far && !c.gone && t - l.t < 0.15 && Math.abs(l.speed) - Math.abs(m.speed) > 3.2 && !(this.id === c.id && !this.seat)) this.noise.bump(m.x, m.y + 0.6, m.z, clamp(Math.abs(l.speed) / 12, 0.2, 1));
        b.push({ t, x: m.x, y: m.y, z: m.z, yaw: m.yaw, speed: m.speed, steer: m.steer }); if (b.length > 14) b.shift();
      } else if (Math.hypot(m.x - l!.x, m.z - l!.z) > 0.05) Object.assign(l!, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, speed: m.speed, steer: m.steer }); // the clocks changed hands with the driver
      c.k = m.flags & VF.kind ? 1 : 0; c.gone = gone; c.civ = !!(m.flags & VF.civ); c.horn = !!(m.flags & VF.horn); c.burn = !!(m.flags & VF.burn); c.wreck = !!(m.flags & VF.wreck); c.wet = !!(m.flags & VF.wet); c.brake = !!(m.flags & VF.brake); c.hp = m.hp;
      for (let i = 0; i < 4; i++) {
        const was = c.seats[i], id = m.seats[i];
        if (was === id) continue;
        const o = this.seatsOf.get(was); if (o && o.car === c && o.seat === i) this.seatsOf.delete(was);
        c.seats[i] = id; if (id) this.seatsOf.set(id, { car: c, seat: i });
      }
    }
  }
  /** Where somebody else sits. */
  of(id: number) { return this.seatsOf.get(id) ?? null; }
  /** Sits in the same vehicle as I do: not a target. */
  shares(id: number) { return this.id > 0 && this.seatsOf.get(id)?.car.id === this.id; }
  /** The server put me into a seat, or on my feet again. */
  onRide(m: Extract<S2C, { t: 'ride' }>) {
    const old = this.mine; if (old) old.jump = true;
    this.id = m.v; this.seat = m.s; this.jolt = 0;
    if (!m.v) return;
    let c = this.cars.get(m.v); if (!c) this.cars.set(m.v, c = new Car(m.v));
    c.gone = false; c.jump = true;
    const i = this.input; i.gas = i.steer = 0; i.brake = i.horn = false; this.out.length = 0;
    if (m.s === 0) { this.put(m.p); this.s.vx = -Math.sin(m.p[3]) * m.sp; this.s.vz = -Math.cos(m.p[3]) * m.sp; }
  }
  private put(p: readonly number[]) { const s = this.s; s.x = p[0]; s.y = p[1]; s.z = p[2]; s.yaw = p[3]; s.vx = s.vy = s.vz = s.slope = 0; s.air = false; Object.assign(this.p, s); this.acc = 0; }
  onFix(p: readonly number[]) { const c = this.mine; if (!c || this.seat) return; c.jump = true; this.put(p); }
  onBump(x: number, z: number) { this.s.vx += x; this.s.vz += z; this.knock(Math.hypot(x, z)); }
  /** A driver without weapons got off: he runs along the path the server chose. */
  onFlee(m: Extract<S2C, { t: 'flee' }>) {
    if (m.p.length < 4) return;
    this.runs.push({ r: { x: m.p[0], y: m.y, z: m.p[1], yaw: 0, phase: 0, tint: m.v }, p: m.p, i: 2, car: m.v, wait: 0.5 }); if (this.runs.length > 6) this.runs.shift();
  }
  private knock(v: number) { this.jolt = Math.max(this.jolt, v); const s = this.s; if (v > 1.6) this.noise.bump(s.x, s.y + 0.6, s.z, clamp((v - 1) / 9, 0.1, 1)); }

  // ================================================================ every frame
  /** t = the shared picture clock (see Game.updateRemotes), walkers = everybody I could run into. */
  update(dt: number, t: number, cam: THREE.Vector3, walkers: Iterable<Walker>, self: number) {
    this.time += dt;
    const mine = this.mine;
    if (mine && !this.seat) this.drive(dt, mine, walkers);
    this.view.length = this.motors.length = 0;
    for (const c of this.cars.values()) {
      if (c.gone) { c.ready = false; continue; }
      const own = c === mine && !this.seat;
      const ox = c.x, oy = c.y, oz = c.z, oa = c.yaw;
      if (own) {
        const k = this.acc / H, a = this.p, b = this.s;
        c.x = lerp(a.x, b.x, k); c.y = lerp(a.y, b.y, k); c.z = lerp(a.z, b.z, k); c.yaw = lerpAngle(a.yaw, b.yaw, k); c.steer = lerp(a.steer, b.steer, k); c.speed = vehForward(b); c.vx = b.vx; c.vz = b.vz;
        c.brake = this.input.brake || this.input.gas < 0; c.horn = this.input.horn;
      } else if (!this.interpolate(c, t, dt)) continue;
      const o = c.off;
      if (c.jump && c.ready) { c.jump = false; o.x = ox - c.x; o.y = oy - c.y; o.z = oz - c.z; o.a = angDelta(c.yaw, oa); if (Math.hypot(o.x, o.y, o.z) > 6) o.x = o.y = o.z = o.a = 0; }
      const e = Math.exp(-9 * dt); o.x *= e; o.y *= e; o.z *= e; o.a *= e;
      c.x += o.x; c.y += o.y; c.z += o.z; c.yaw += o.a;
      c.dist = Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z);
      if (c.dist > this.q.viewDist + 12) { c.ready = false; continue; }
      this.body(c, own, dt, oa);
      c.ready = true; this.view.push(c);
      const on = !c.dead && (c.civ || c.seats[0] > 0 || own);
      if (c.dist < 95) this.motors.push({ id: c.id, kind: c.k, x: c.x, y: c.y, z: c.z, speed: Math.abs(c.speed), gas: own ? Math.abs(this.input.gas) : clamp(0.25 + c.push * 0.16, 0, 1), on, horn: c.horn, self: c === mine });
    }
    this.run(dt, cam);
    this.draw.update(dt, cam, this.view, this.runners);
    void self;
  }
  listen(x: number, y: number, z: number, yaw: number) { this.noise.frame(x, y, z, yaw, this.motors); }

  private interpolate(c: Car, now: number, dt: number): boolean {
    const b = c.buf, n = b.length; if (!n) return false;
    const gap = n > 1 ? b[n - 1].t - b[n - 2].t : 0.05, lag = (gap > 0.16 ? 0.16 : 0) + c.late; c.late = Math.max(0, c.late - 0.006 * dt);
    c.lag = c.ready ? c.lag + clamp(lag - c.lag, -0.15 * dt, 0.3 * dt) : lag;
    const t = now - c.lag; let i = n - 1; while (i > 0 && b[i].t > t) i--;
    const A = b[i], B = b[Math.min(i + 1, n - 1)], k = B === A ? 0 : clamp((t - A.t) / (B.t - A.t), 0, 1);
    c.x = lerp(A.x, B.x, k); c.y = lerp(A.y, B.y, k); c.z = lerp(A.z, B.z, k); c.yaw = lerpAngle(A.yaw, B.yaw, k); c.steer = lerp(A.steer, B.steer, k); c.speed = lerp(A.speed, B.speed, k);
    if (B === A && t > A.t) { const q = Math.min(t - A.t, 0.1); c.x -= Math.sin(A.yaw) * A.speed * q; c.z -= Math.cos(A.yaw) * A.speed * q; } // late: it rolls on for a moment
    c.vx = -Math.sin(c.yaw) * c.speed; c.vz = -Math.cos(c.yaw) * c.speed;
    return true;
  }

  private drive(dt: number, me: Car, walkers: Iterable<Walker>) {
    const s = this.s, i = this.input, col = this.map.col; i.dead = me.dead;
    this.acc = Math.min(this.acc + dt, 0.12);
    while (this.acc >= H) {
      this.acc -= H; Object.assign(this.p, s);
      stepVehicle(s, i, me.k, H, col);
      if (vehHit.wall > 1.2) this.knock(vehHit.wall); if (vehHit.land > 1.5) { me.bv -= vehHit.land * 0.16; if (vehHit.land > 2.6) this.knock(vehHit.land * 0.5); } if (vehHit.hop) { me.bv += 0.35; me.rv += (Math.random() - 0.5) * 1.6; }
      for (const o of this.cars.values()) {
        if (o === me || o.gone || Math.abs(o.x - s.x) > 3.2 || !vehTouch(me.k, s, o.k, o)) continue;
        const d = push.d, nx = push.x / d, nz = push.z / d, into = -((s.vx - o.vx) * nx + (s.vz - o.vz) * nz), x = s.x, z = s.z;
        s.x += push.x; s.z += push.z; if (!vehFits(me.k, s, col, 0.1)) { s.x = x; s.z = z; }
        if (into > 0) { s.vx += nx * into * 0.62; s.vz += nz * into * 0.62; this.knock(into); }
      }
      if (++this.steps % 3 === 0) this.out.push({ v: this.id, x: s.x, y: s.y, z: s.z, yaw: s.yaw, speed: vehForward(s), steer: s.steer, flags: (i.gas > 0 ? DRV.gas : i.gas < 0 ? DRV.back : 0) | (i.brake ? DRV.brake : 0) | (i.horn ? DRV.horn : 0) | (s.air ? DRV.air : 0) });
    }
    if (this.out.length > 6) this.out.splice(0, this.out.length - 6);
    const sp = vehSpeed(s);
    if (sp > 3) for (const w of walkers) {
      if (Math.abs(w.x - s.x) > 2 || Math.abs(w.z - s.z) > 2 || (this.hits.get(w.id) ?? 0) > this.time || !vehPerson(me.k, s, w.x, w.y, w.z)) continue;
      this.hits.set(w.id, this.time + 0.9); s.vx *= 0.84; s.vz *= 0.84; this.knock(Math.min(5, sp * 0.5));
    }
  }
  /** Lean, bounce, wheels and dust: only for the eye. */
  private body(c: Car, own: boolean, dt: number, yaw0: number) {
    const h = Math.max(dt, 1e-3), d = VEH[c.k], sp = Math.abs(c.speed);
    if (!c.ready) { c.turn = c.push = c.rv = c.bv = c.roll = c.bob = 0; c.was = c.speed; yaw0 = c.yaw; }
    c.turn = damp(c.turn, clamp(angDelta(yaw0, c.yaw) / h, -3, 3), 12, dt); c.push = damp(c.push, clamp((c.speed - c.was) / h, -14, 14), 9, dt); c.was = c.speed;
    c.spin = (c.spin + (c.speed / WHEEL_R[c.k]) * dt) % 6.283185;
    if (c.dist < 75) {
      const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), col = this.map.col, y = c.y + 0.42;
      const r = col.ground(c.x + sn * d.axle, c.z + cs * d.axle, y, 0.1), f = col.ground(c.x - sn * d.axle, c.z - cs * d.axle, y, 0.1);
      c.soft = col.groundSurf === 'grass' || col.groundSurf === 'dirt' || col.groundSurf === 'sand';
      const air = c.y - (f + r) / 2 > 0.12, dive = clamp(c.push * 0.0055, -0.06, 0.035);
      c.slope = damp(c.slope, (air ? 0 : clamp((f - r) / (2 * d.axle), -0.7, 0.7)) + dive, 14, dt);
      const lean = clamp(-c.speed * c.turn * 0.0135, -0.17, 0.17), on = !c.dead && (c.civ || c.seats[0] > 0 || own); // outwards, as three wheels do
      for (let q = Math.min(dt, 0.1); q > 0; q -= 0.02) {
        const e = Math.min(q, 0.02), rough = sp * (c.soft ? 0.09 : 0.03);
        c.rv += ((lean - c.roll) * 95 - c.rv * 8.5) * e + (Math.random() - 0.5) * rough * 1.1 * Math.sqrt(e); c.roll += c.rv * e;
        c.bv += (-c.bob * 260 - c.bv * 15) * e + (Math.random() - 0.5) * rough * 0.9 * Math.sqrt(e); c.bob = clamp(c.bob + c.bv * e, -0.07, 0.12);
      }
      if (on && c.k === 0 && sp < 4) c.bob += Math.sin(this.time * 83) * 0.0016 * (1 - sp / 4); // a single cylinder shakes the whole cabin
      c.dust -= dt * sp;
      const skid = own && this.input.brake && sp > 4;
      if (c.dust < 0 && sp > 2.5 && c.dist < 55 && (c.soft || skid) && !air) { c.dust = c.soft ? 1.7 : 1.1; this.fx.puff(this.v.set(c.x + sn * d.axle + (Math.random() - 0.5) * d.track * 2, c.y + 0.05, c.z + cs * d.axle), c.soft ? col.groundSurf : 'dirt', clamp(sp / 11, 0.35, 0.9)); }
    } else { c.roll = c.bob = 0; c.slope = damp(c.slope, 0, 6, dt); }
  }
  private run(dt: number, cam: THREE.Vector3) {
    this.runners.length = 0;
    for (let n = this.runs.length - 1; n >= 0; n--) {
      const u = this.runs[n], r = u.r;
      if (u.wait > 0) { const c = this.cars.get(u.car); u.wait = c && c.civ ? u.wait - dt : 0; continue; } // he still sits in the picture I see
      const dx = u.p[u.i] - r.x, dz = u.p[u.i + 1] - r.z, l = Math.hypot(dx, dz), sp = 5.4 * dt;
      if (l <= sp) { u.i += 2; if (u.i >= u.p.length) { this.runs.splice(n, 1); continue; } } else { r.x += (dx / l) * sp; r.z += (dz / l) * sp; r.yaw = lerpAngle(r.yaw, Math.atan2(-dx, -dz), 1 - Math.exp(-10 * dt)); }
      r.phase += dt * 11.5;
      if (Math.hypot(r.x - cam.x, r.z - cam.z) > this.q.viewDist) continue;
      r.y = damp(r.y, this.map.col.ground(r.x, r.z, r.y + 0.6), 16, dt); this.runners.push(r);
    }
  }

  // ================================================================ people
  /** Puts a body into its seat and tells the animator how it sits. */
  sit(c: Car, seat: number, root: THREE.Object3D, p: CharPose, out: { x: number; y: number; z: number }) {
    const e = VEH[c.k].seats[seat] ?? VEH[c.k].seats[0]; seatPos(c.k, c, seat < VEH[c.k].seats.length ? seat : 0, out, c.slope);
    root.position.set(out.x, out.y + c.bob, out.z); root.quaternion.copy(vehTilt(c, this.Q));
    p.vx = p.vy = p.vz = 0; p.grounded = p.crouch = true; p.sprint = p.swim = p.para = false;
    p.ride ??= { yaw: 0, kind: 0, drive: false, steer: 0 }; p.ride.yaw = c.yaw + (e.back ? Math.PI : 0); p.ride.kind = c.k; p.ride.drive = seat === 0; p.ride.steer = c.steer;
  }
  /** Keeps a walker out of the bodywork. */
  block(m: { x: number; y: number; z: number }, h: number) {
    for (const c of this.cars.values()) {
      if (c.gone || c.id === this.id || Math.abs(c.x - m.x) > 2.2 || Math.abs(c.z - m.z) > 2.2 || !vehPerson(c.k, c, m.x, m.y, m.z, h)) continue;
      m.x += push.x; m.z += push.z; this.map.col.resolve(m, m.y, h, 0.35, 0.4);
    }
  }
  /** The vehicle in reach: can I drive it, and is there a free bench? */
  near(m: { x: number; y: number; z: number }): HudState['car'] {
    let best: Car | null = null, bd = RIDE_RANGE;
    for (const c of this.cars.values()) {
      if (c.dead || Math.abs(c.y - m.y) > 1.7 || Math.abs(c.speed) > BOARD_SPEED) continue;
      const d = vehDist(c.k, c, m.x, m.z); if (d < bd && this.map.col.clear(m.x, m.y + 1, m.z, c.x, c.y + 1, c.z)) { bd = d; best = c; }
    }
    if (!best) return null;
    let sit = -1; for (let i = VEH[best.k].seats.length - 1; i > 0; i--) if (!best.seats[i]) sit = i;
    return { id: best.id, kind: best.k, drive: !best.seats[0], sit };
  }
  /** Free ground beside my vehicle, for a body that falls out of it. */
  beside(c: Car, seat: number, out: { x: number; y: number; z: number }) { return exitSpot(c.k, c, seat, this.map.col, () => false, out); }
  canAim(yaw: number) { const c = this.mine; return !c || canAim(c.k, this.seat, c.yaw, yaw, 0.08); }
  /** First panel of a vehicle in a bullet's way; mine lets my own bullets out. */
  ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, n?: THREE.Vector3): number {
    let best = -1;
    for (const c of this.cars.values()) {
      if (c.gone || c.id === this.id) continue;
      const t = rayVehicle(c.k, c, ox, oy, oz, dx, dy, dz, best < 0 ? max : best); if (t >= 0) { best = t; n?.set(panelN.x, panelN.y, panelN.z); }
    }
    return best;
  }
  /** For the vehicle panel. */
  panel(self: number): HudState['ride'] {
    const c = this.mine; if (!c) return null;
    return { kind: c.k, seat: this.seat, seats: VEH[c.k].seats.map((_, i) => (i === this.seat ? 2 : c.seats[i] && c.seats[i] !== self ? 1 : 0)), kmh: Math.round(Math.abs(c.speed) * 3.6), hp: c.hp, burn: c.burn, wet: c.wet };
  }
}
