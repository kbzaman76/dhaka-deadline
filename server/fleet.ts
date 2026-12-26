/**
 * All three-wheelers of one world: the parked ones, the ones people and bots drive, and the traffic with its computer
 * drivers. Same rules for all of them. A human driver moves his own vehicle and this checks him as strictly as a walker.
 */
import { DT, HISTORY_SEC, MAP_HX, MAP_HZ, NEAR_RANGE, STEP_H, SWIM_DEPTH, TICK_HZ, WATER_Y } from '../shared/constants';
import { WEAPONS } from '../shared/items';
import { AREAS, MAP_NAME, type GameMap } from '../shared/map';
import { angDelta, clamp, lerp, range, type Rng, TAU } from '../shared/math';
import { bodyHeight } from '../shared/physics';
import { DRV, VF, type DriveMsg, type SnapWriter } from '../shared/protocol';
import {
  BLAST_DMG, BLAST_RADIUS, BOARD_SPEED, BURN_SEC, RAM_SPEED, RIDE_GUNS, RIDE_RANGE, VEH, canAim, exitSpot, newVeh, push, ramDamage, rayVehicle, seatPos, stepVehicle,
  vehDist, vehFits, vehForward, vehHit, vehPerson, vehSpeed, vehTouch, type Pose, type VehInput, type VehKind, type VehState,
} from '../shared/vehicle';
import type { Fighter, RideInfo, RideWorld } from './api';
import { Roads, Route } from './roads';
import type { Conn, Ent, World } from './world';

const PARKED = 24, TRAFFIC = 7, HIST = Math.ceil(HISTORY_SEC * TICK_HZ) + 1;
const FLOAT_Y = WATER_Y - SWIM_DEPTH;
const OFF: VehInput = { gas: 0, steer: 0, brake: false, dead: false };

export interface Veh extends RideInfo {
  s: VehState; i: VehInput;
  seats: (Ent | null)[];
  /** a computer driver without weapons sits at the handlebar */
  civ: boolean;
  route: Route; want: number;
  scared: number; // since when he wants to get away
  horn: number; // sounds until
  boomAt: number; by: number;
  wreckEnd: number; backAt: number; // burnt out until, away until
  wet: number; usedAt: number; moved: boolean; stillAt: number; fresh: number;
  hx: Float32Array; hy: Float32Array; hz: Float32Array; ha: Float32Array;
  // a human driver
  /** even clock of the human driver's packets, and the speed he tells */
  tp: number; told: number;
  at: number; bank: number; bankAt: number; turn: number; airN: number; airTop: number; fixAt: number; steer: number;
  /** person id -> until when he cannot be hit again */
  hits: Map<number, number>;
  // a computer driver
  stuck: number; back: number; tries: number; dodgeEnd: number; blocked: number; quitAt: number; why: 0 | 1;
  deadAt: number;
}

let roads: Roads | null = null;
/** One graph and one set of parking places for all worlds of a process: they only depend on the map. */
const roadsOf = (map: GameMap) => (roads ??= new Roads(map, AREAS, 71));

export class Fleet implements RideWorld {
  readonly list: Veh[] = [];
  readonly roads: Roads;
  private rng: Rng;
  private tick = 0;
  /** cars = computer drivers in the streets; a private room has none. */
  constructor(private w: World, rng: Rng, on = true, private cars = TRAFFIC) {
    this.rng = rng;
    this.roads = roadsOf(w.map);
    if (MAP_NAME !== 'city' || !this.roads.any || !on) return;
    const S = this.roads.spots, order: number[] = [];
    for (let i = 0; i < Math.min(AREAS.length, S.length); i++) order.push(i);
    for (let i = order.length, g = 0; i < PARKED && g < 400; g++) { const c = AREAS.length + Math.floor(rng() * (S.length - AREAS.length)); if (order.every((q) => q !== c && Math.hypot(S[q].x - S[c].x, S[q].z - S[c].z) > 40)) { order.push(c); i++; } }
    for (const o of order) { const s = S[o]; this.make(rng() < 0.62 ? 0 : 1, s.x, s.y, s.z, s.yaw); }
    for (let i = 0; i < cars; i++) { const v = this.make(rng() < 0.55 ? 0 : 1, 0, 0, 0, 0); v.backAt = 0.01; if (!this.intoTraffic(v, 0)) v.backAt = w.now + 5; }
  }

  private make(k: VehKind, x: number, y: number, z: number, yaw: number): Veh {
    const v: Veh = {
      id: this.list.length + 1, k, s: newVeh(x, y, z, yaw), i: { ...OFF }, hp: VEH[k].hp, seats: VEH[k].seats.map(() => null), civ: false, route: new Route(this.roads), want: 5,
      scared: 0, horn: 0, boomAt: 0, by: 0, wreckEnd: 0, backAt: 0, wet: 0, usedAt: 0, moved: false, stillAt: 0, fresh: 0,
      hx: new Float32Array(HIST).fill(x), hy: new Float32Array(HIST).fill(y), hz: new Float32Array(HIST).fill(z), ha: new Float32Array(HIST).fill(yaw),
      at: -9, tp: 0, told: 0, bank: 0, bankAt: 0, turn: 0, airN: 0, airTop: 0, fixAt: -9, steer: 0, hits: new Map(), stuck: 0, back: 0, tries: 0, dodgeEnd: 0, blocked: 0, quitAt: 0, why: 0, deadAt: 0,
    };
    this.list.push(v);
    return v;
  }
  /** Tests and tools: a vehicle exactly here. */
  put(k: VehKind, x: number, z: number, yaw: number, y = this.w.map.col.ground(x, z, 3)): Veh { return this.make(k, x, y, z, yaw); }
  get(id: number): Veh | undefined { return this.list[id - 1]; }
  private place(v: Veh, x: number, y: number, z: number, yaw: number) {
    Object.assign(v.s, newVeh(x, y, z, yaw)); v.hx.fill(x); v.hy.fill(y); v.hz.fill(z); v.ha.fill(yaw);
    v.hp = VEH[v.k].hp; v.i = { ...OFF }; v.civ = false; v.scared = v.horn = v.boomAt = v.by = v.wreckEnd = v.backAt = v.wet = v.deadAt = v.stuck = v.back = v.tries = v.dodgeEnd = v.blocked = v.quitAt = 0;
    v.moved = false; v.usedAt = v.stillAt = this.w.now; v.fresh = this.tick + 6; v.hits.clear(); v.airN = 0; v.airTop = y; v.route.set([]); v.route.dodge = 0;
  }
  private seen(x: number, z: number, d: number): boolean {
    for (const f of this.w.fighters.values()) if (!f.bot && (f.m.x - x) ** 2 + (f.m.z - z) ** 2 < d * d) return true;
    return false;
  }
  private crowded(x: number, z: number, d: number, but: Veh): boolean {
    for (const o of this.list) if (o !== but && !o.backAt && (o.s.x - x) ** 2 + (o.s.z - z) ** 2 < d * d) return true;
    return false;
  }
  /** Back to a parking place nobody is looking at. */
  private park(v: Veh): boolean {
    const S = this.roads.spots;
    for (let g = 0; g < 24 && S.length; g++) {
      const s = S[Math.floor(this.rng() * S.length)];
      if (this.seen(s.x, s.z, 70) || this.crowded(s.x, s.z, 30, v)) continue;
      this.place(v, s.x, s.y, s.z, s.yaw);
      return true;
    }
    return false;
  }
  /** On the road, already rolling, with a driver, out of everybody's sight. */
  private intoTraffic(v: Veh, clear = 95): boolean {
    const R = this.roads, col = this.w.map.col;
    for (let g = 0; g < 40; g++) {
      const n = Math.floor(this.rng() * R.legs.length), l = R.legs[n];
      if (!l.loop || l.road.c > 1 || l.len < 12) continue;
      const p = R.along(l, l.len * 0.5), t = newVeh(p.x, 0, p.z, Math.atan2(-p.dx, -p.dz));
      t.y = col.ground(t.x, t.z, 2, 0.1);
      if (Math.abs(t.x) > MAP_HX - 12 || Math.abs(t.z) > MAP_HZ - 12) continue;
      if ((clear && this.seen(t.x, t.z, clear)) || this.crowded(t.x, t.z, clear ? 25 : 60, v) || !vehFits(v.k, t, col)) continue;
      this.place(v, t.x, t.y, t.z, t.yaw);
      v.civ = true; v.want = range(this.rng, 4.4, 6.4) * (v.k ? 0.92 : 1); v.route.set([n]); v.route.snap(t.x, t.z);
      v.s.vx = p.dx * v.want; v.s.vz = p.dz * v.want;
      return true;
    }
    return false;
  }

  // ================================================================ one tick
  step(slot: number) {
    if (!this.list.length) return;
    const now = this.w.now; this.tick++;
    for (const v of this.list) {
      if (v.backAt) { if (now >= v.backAt && this.tick % 20 === v.id % 20 && !(this.traffic < this.cars ? this.intoTraffic(v) : this.park(v))) v.backAt = now + 4; continue; }
      const s = v.s, d = v.seats[0];
      if (v.wreckEnd) { if (now > v.wreckEnd && !this.seen(s.x, s.z, 30)) this.vanish(v, range(this.rng, 20, 45)); }
      else if (v.boomAt && now >= v.boomAt) this.explode(v);
      if (d?.conn && now - v.at < 0.6) { // he drives himself; the speed is what he really covered
        const o = (slot + HIST - 3) % HIST; s.vx = (s.x - v.hx[o]) / (3 * DT); s.vz = (s.z - v.hz[o]) / (3 * DT);
        v.moved = true; v.usedAt = now;
      } else {
        const i = v.i; i.dead = this.dead(v);
        if (v.civ) this.drive(v, i, null);
        else if (d?.bot) this.drive(v, i, d);
        else { i.gas = 0; i.steer = 0; i.brake = !d && !v.boomAt && vehSpeed(s) < 1.5; }
        if (v.civ || d || s.air || s.vx || s.vz || v.fresh > this.tick) {
          stepVehicle(s, i, v.k, DT, this.w.map.col);
          if (vehHit.wall > 6) this.damage(v, (vehHit.wall - 5) * 7, null);
          v.steer = s.steer;
          if (v.civ || d) v.usedAt = now; else if (!s.air && vehSpeed(s) < 0.1) s.vx = s.vz = 0;
        }
      }
      if (vehSpeed(s) > 0.3 || s.air) v.stillAt = now;
      if (s.y < WATER_Y - 0.25) { if (!v.wet) { v.wet = now; v.deadAt = now; } else if (now - v.wet > 1.4) { if (v.civ) this.flee(v, s.x, s.z); for (const r of v.seats) if (r) this.leave(r, true); if (now - v.wet > 25 && !this.seen(s.x, s.z, 40)) this.vanish(v, 15); } }
      if (now >= v.horn) v.horn = 0;
    }
    this.contacts();
    for (const v of this.list) {
      const s = v.s; v.hx[slot] = s.x; v.hy[slot] = s.y; v.hz[slot] = s.z; v.ha[slot] = s.yaw;
      v.seats.forEach((f, n) => { if (f) this.carry(v, f, n); });
    }
    if (this.tick % TICK_HZ === 0) this.second();
  }
  history(slot: number) { for (const v of this.list) { v.hx[slot] = v.s.x; v.hy[slot] = v.s.y; v.hz[slot] = v.s.z; v.ha[slot] = v.s.yaw; } }
  private carry(v: Veh, f: Ent, n: number) {
    const m = f.m; seatPos(v.k, v.s, n, m, v.s.slope);
    m.vx = v.s.vx; m.vz = v.s.vz; m.vy = 0; m.grounded = m.crouch = true; m.para = m.swim = false;
    f.sprint = false; f.airTop = m.y; f.airSince = f.airN = 0; f.wetAt = 0; f.movedAt = this.w.now;
    if (n === 0) f.yaw = v.s.yaw;
  }
  private dead(v: Veh) { return !!(v.wet || v.boomAt || v.wreckEnd || v.hp <= 0); }
  private get traffic() { let n = 0; for (const v of this.list) if (v.civ) n++; return n; }
  private vanish(v: Veh, back: number) { for (const r of v.seats) if (r) this.leave(r, true); v.backAt = this.w.now + back; v.civ = false; v.fresh = this.tick + 6; v.s.vx = v.s.vz = 0; }

  private second() {
    const now = this.w.now;
    for (const v of this.list) if (!v.backAt && !v.civ && v.moved && !v.wreckEnd && !v.boomAt && now - v.usedAt > 100 && v.seats.every((q) => !q) && !this.seen(v.s.x, v.s.z, 90)) this.vanish(v, range(this.rng, 1, 12));
    // the streets keep their traffic: a parked one far from everybody finds a driver again
    if (this.traffic < this.cars && this.rng() < 0.06) {
      const c = this.list.filter((v) => !v.backAt && !v.civ && !v.boomAt && !v.wreckEnd && v.seats.every((q) => !q) && now - v.usedAt > 20 && !this.seen(v.s.x, v.s.z, 120));
      if (c.length > PARKED - 8) this.intoTraffic(c[Math.floor(this.rng() * c.length)]);
    }
    let bots = 0;
    for (const v of this.list) { const f = v.seats[0]; if (f?.bot) bots++; else if (f && f.conn && vehSpeed(v.s) > 3) this.w.noises.push({ x: v.s.x, z: v.s.z, t: now, by: f.id, loud: v.k ? 25 : 45 }); }
    if (bots < 3 && this.list.length && this.rng() < 0.4) this.sendBot();
  }

  // ================================================================ bodies against bodies
  private contacts() {
    const w = this.w, now = w.now;
    for (const v of this.list) {
      if (v.backAt) continue;
      const s = v.s, sp = vehSpeed(s), human = !!v.seats[0]?.conn;
      if (sp > 0.25) for (const o of this.list) {
        if (o === v || o.backAt || Math.abs(o.s.x - s.x) > 3.2 || !vehTouch(o.k, o.s, v.k, s)) continue;
        const nx = push.x / push.d, nz = push.z / push.d, into = (s.vx - o.s.vx) * nx + (s.vz - o.s.vz) * nz, od = push.d; // n: from v to o
        if (into <= 0) continue;
        if (into > 5.5 && !(v.hits.get(-o.id)! > now)) { v.hits.set(-o.id, now + 0.8); this.damage(o, (into - 4.5) * 8, v.seats[0]); this.damage(v, (into - 4.5) * 6, null); }
        const od0 = o.seats[0];
        if (od0?.conn && now - o.at < 0.6) od0.conn.push({ t: 'bump', x: nx * into * 0.6, y: 0, z: nz * into * 0.6 });
        else { o.s.vx += nx * (into * 0.62 + od * 2); o.s.vz += nz * (into * 0.62 + od * 2); o.moved = true; if (o.civ && into > 3) this.scare(o); }
        if (!human) { s.vx -= nx * into * 0.6; s.vz -= nz * into * 0.6; s.x -= nx * od * 0.6; s.z -= nz * od * 0.6; }
      }
      for (const f of w.fighters.values()) {
        if (f.ride || !f.alive || f.m.para || Math.abs(f.m.x - s.x) > 2 || Math.abs(f.m.z - s.z) > 2) continue;
        if (!vehPerson(v.k, s, f.m.x, f.m.y, f.m.z, bodyHeight(f.m.crouch))) continue;
        const px = push.x, pz = push.z, pd = push.d, into = (s.vx * px + s.vz * pz) / pd, drv = v.seats[0];
        if (f.bot) { const q = { x: f.m.x + px, z: f.m.z + pz }; w.map.col.resolve(q, f.m.y, bodyHeight(f.m.crouch), 0.35, STEP_H); f.m.x = q.x; f.m.z = q.z; }
        if (sp < RAM_SPEED || into < 1.2 || v.hits.get(f.id)! > now) continue;
        v.hits.set(f.id, now + 0.9);
        const kx = s.vx * 0.55 + (px / pd) * 3.2, kz = s.vz * 0.55 + (pz / pd) * 3.2;
        if (f.bot) { f.m.vx = kx; f.m.vz = kz; f.m.vy = 3; f.m.grounded = false; } else { f.conn?.push({ t: 'bump', x: kx, y: 3, z: kz }); f.bank += 9; }
        if (!human) { s.vx *= 0.8; s.vz *= 0.8; }
        if (v.civ) this.scare(v);
        w.hurt(f, drv, ramDamage(sp), 1, 'car', 1);
      }
      if (v.hits.size > 30) for (const [k, t] of v.hits) if (t < now) v.hits.delete(k);
    }
  }
  /** Would this step take a walker into the body of a standing vehicle? */
  blocks(f: Ent, x: number, y: number, z: number): boolean {
    for (const v of this.list) {
      if (v.backAt || Math.abs(v.s.x - x) > 2 || Math.abs(v.s.z - z) > 2 || this.w.now - v.stillAt < 1) continue;
      const h = bodyHeight(f.m.crouch);
      if (vehPerson(v.k, v.s, x, y, z, h) && push.d > 0.42) { const d = push.d; if (!vehPerson(v.k, v.s, f.m.x, f.m.y, f.m.z, h) || push.d < d - 0.01) return true; }
    }
    return false;
  }

  // ================================================================ harm
  damage(v: Veh, dmg: number, by: Ent | null) {
    if (v.backAt || v.wreckEnd || v.boomAt) return;
    v.hp -= dmg;
    if (by) v.by = by.id;
    if (v.civ && dmg > 3) this.scare(v, by);
    if (v.hp > 0) return;
    v.hp = 0; v.boomAt = this.w.now + BURN_SEC; v.deadAt = this.w.now; v.fresh = this.tick + 6;
  }
  private explode(v: Veh) {
    const w = this.w, s = v.s, k = w.fighters.get(v.by) ?? null;
    if (v.civ) this.flee(v, s.x, s.z);
    v.boomAt = 0; v.wreckEnd = w.now + 24; v.fresh = this.tick + 6; v.moved = true;
    w.all({ t: 'vboom', v: v.id, p: [r2(s.x), r2(s.y + 0.6), r2(s.z)] });
    w.noises.push({ x: s.x, z: s.z, t: w.now, by: v.by, loud: 160 });
    const inside = v.seats.filter((q): q is Ent => !!q);
    for (const f of inside) { w.hurt(f, k, 400, 1, 'blast', 1); if (f.alive && f.ride) this.leave(f, true); }
    for (const f of [...w.fighters.values()]) {
      if (inside.includes(f)) continue;
      const cy = f.m.y + 0.9, d = Math.hypot(f.m.x - s.x, cy - s.y - 0.8, f.m.z - s.z);
      if (d < BLAST_RADIUS && w.map.col.clear(s.x, s.y + 1.1, s.z, f.m.x, cy, f.m.z)) w.hurt(f, k, BLAST_DMG * Math.min(1, (1 - d / BLAST_RADIUS) * 1.5), 1, 'blast', 1);
    }
    for (const o of this.list) { const d = Math.hypot(o.s.x - s.x, o.s.z - s.z); if (o !== v && d < BLAST_RADIUS) this.damage(o, 230 * (1 - d / BLAST_RADIUS), k); }
  }
  /** A grenade next to it. */
  blast(x: number, y: number, z: number, radius: number, dmg: number, by: Ent | null) {
    for (const v of this.list) {
      const d = Math.hypot(v.s.x - x, v.s.y + 0.6 - y, v.s.z - z);
      if (!v.backAt && d < radius && this.w.map.col.clear(x, y + 0.25, z, v.s.x, v.s.y + 0.9, v.s.z)) this.damage(v, dmg * Math.min(1, (1 - d / radius) * 1.5), by);
    }
  }
  /** Body of a vehicle in a bullet's way, placed where the shooter saw it. */
  ray = { v: null as Veh | null, dist: 0 };
  trace(f: Ent, max: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, s0: number, s1: number, k: number) {
    const o = this.ray; o.v = null; o.dist = max;
    for (const v of this.list) {
      if (v.backAt || f.ride === v.id) continue;
      const p = this.pose; p.x = lerp(v.hx[s0], v.hx[s1], k); p.z = lerp(v.hz[s0], v.hz[s1], k);
      const rx = p.x - ox, rz = p.z - oz, t = rx * dx + rz * dz;
      if (t < -2 || t > o.dist + 2 || (rx * dz - rz * dx) ** 2 > 2.6) continue;
      p.y = lerp(v.hy[s0], v.hy[s1], k); p.yaw = v.ha[s0] + angDelta(v.ha[s0], v.ha[s1]) * k;
      const h = rayVehicle(v.k, p, ox, oy, oz, dx, dy, dz, o.dist);
      if (h >= 0 && h < o.dist) { o.dist = h; o.v = v; }
    }
    return o;
  }
  private pose: Pose = { x: 0, y: 0, z: 0, yaw: 0 };

  // ================================================================ getting on and off
  nearest(f0: Fighter, reach: number): Veh | null {
    let best: Veh | null = null, bd = reach;
    for (const v of this.list) { if (!this.usable(v, f0 as Ent)) continue; const d = vehDist(v.k, v.s, f0.m.x, f0.m.z); if (d < bd && Math.abs(v.s.y - f0.m.y) < 2) { bd = d; best = v; } }
    return best;
  }
  private usable(v: Veh, f: Ent) { return !v.backAt && !this.dead(v) && (!v.seats[0] || v.seats[0] === f); }
  board(f0: Fighter, id: number, seat = -1): boolean {
    const f = f0 as Ent, v = this.list[id - 1], w = this.w;
    if (!v || v.backAt || this.dead(v) || !f.alive || f.ride || f.m.para) return false;
    const n = seat >= 0 ? seat : v.seats.findIndex((q, i) => !q && (i > 0 || !v.civ));
    if (n < 0 || n >= v.seats.length || v.seats[n]) return false;
    // the hand of a player on a slow line is where he was a moment ago
    if (vehDist(v.k, v.s, f.m.x, f.m.z) > RIDE_RANGE + (f.bot ? 0 : 1) || Math.abs(v.s.y - f.m.y) > 1.8 || vehSpeed(v.s) > BOARD_SPEED + (f.bot ? 0 : 1)) return false;
    if (!w.map.col.clear(f.m.x, f.m.y + 1, f.m.z, v.s.x, v.s.y + 1, v.s.z)) return false;
    if (v.civ) this.flee(v, f.m.x, f.m.z);
    this.sit(v, f, n);
    return true;
  }
  private sit(v: Veh, f: Ent, n: number) {
    v.seats[n] = f; f.ride = v.id; f.seat = n; f.reloadEnd = f.healEnd = 0; f.ads = false; f.spreadHeat = 0; f.booth = 0;
    if (n && !this.fits(f)) { const s = f.guns.findIndex((g) => g && RIDE_GUNS.includes(WEAPONS[g.w].cls)); if (s >= 0) { f.active = s as 0 | 1 | 2; f.nextShot = this.w.now + 0.4; } }
    f.dirty = true; f.errand = null;
    if (n === 0) { v.at = f.conn ? this.w.now : -9; v.tp = v.told = 0; v.bank = 3; v.bankAt = this.w.now; v.turn = 0.6; v.airN = 0; v.airTop = v.s.y; v.i.gas = 0; v.i.brake = false; v.route.set([]); v.route.dodge = 0; v.quitAt = 0; v.tries = 0; v.stuck = 0; }
    v.usedAt = this.w.now; v.moved = true; v.fresh = this.tick + 3;
    this.carry(v, f, n); this.tell(f);
  }
  private fits(f: Ent) { const g = f.guns[f.active]; return !!g && RIDE_GUNS.includes(WEAPONS[g.w].cls); }
  /** Tell a player where he sits now, or where he stands after getting off. */
  tell(f: Ent) {
    const v = this.list[f.ride - 1];
    f.conn?.push(v ? { t: 'ride', v: v.id, s: f.seat, p: [v.s.x, v.s.y, v.s.z, v.s.yaw], sp: vehForward(v.s) } : { t: 'ride', v: 0, s: 0, p: [f.m.x, f.m.y, f.m.z, f.yaw], sp: 0 });
  }
  change(f: Ent, n: number): boolean {
    const v = this.list[f.ride - 1];
    if (!v || !(n >= 0 && n < v.seats.length) || !Number.isInteger(n) || v.seats[n] || (n === 0 && v.civ)) return false;
    v.seats[f.seat] = null; this.sit(v, f, n);
    return true;
  }
  /** Forced: out he goes, wherever there is room; else only if there is a proper place to stand. */
  leave(f0: Fighter, forced = false): boolean {
    const f = f0 as Ent, v = this.list[f.ride - 1], w = this.w, o = this.spot;
    if (!v) return false;
    const sp = vehSpeed(v.s);
    if (!exitSpot(v.k, v.s, f.seat, w.map.col, (x, z) => this.list.some((c) => c !== v && !c.backAt && vehPerson(c.k, c.s, x, v.s.y, z)), o)) {
      if (!forced) return false;
      o.x = v.s.x; o.z = v.s.z; o.y = w.map.col.ground(o.x, o.z, v.s.y + 0.4); // the vehicle itself had room here
    }
    v.seats[f.seat] = null; f.ride = 0; f.seat = 0; v.usedAt = w.now; v.fresh = this.tick + 3; v.hits.set(f.id, w.now + 1.2); // the back wheel does not catch him
    const m = f.m, wet = o.y < FLOAT_Y;
    m.x = o.x; m.z = o.z; m.y = wet ? FLOAT_Y : o.y; m.vx = m.vy = m.vz = 0; m.crouch = false; m.grounded = !wet; m.swim = wet;
    f.airTop = m.y; f.airSince = f.airN = 0; f.wetAt = wet ? w.now : 0; f.diveEnd = w.now + 3; f.bank = 4; f.bankAt = f.movedAt = w.now; f.dirty = true;
    this.tell(f);
    if (sp > 6 && f.time > 45) w.hurt(f, null, (sp - 5) * 2, 0, 'car', 1); // he jumped off: it hurts, but never costs him the match
    return true;
  }
  private spot = { x: 0, y: 0, z: 0 };
  /** He died, left the match or was taken away: the seat is free. */
  free(f: Ent) { const v = this.list[f.ride - 1]; if (v && v.seats[f.seat] === f) { v.seats[f.seat] = null; v.usedAt = this.w.now; v.fresh = this.tick + 3; } f.ride = 0; }
  /** A place on foot for somebody whose body is packed away while he sits in here. */
  footing(f: Ent): [number, number, number] {
    const v = this.list[f.ride - 1];
    return v && exitSpot(v.k, v.s, f.seat, this.w.map.col, () => false, this.spot) ? [this.spot.x, this.spot.y, this.spot.z] : [f.m.x, f.m.y, f.m.z];
  }

  // ================================================================ a human driver
  onDrive(c: Conn, f: Ent, m: DriveMsg) {
    const v = this.list[f.ride - 1], now = this.w.now, col = this.w.map.col;
    if (!v || f.seat !== 0 || v.id !== m.v) return;
    const dSeq = (m.seq - f.lastSeq + 65536) % 65536;
    if (f.lastSeq >= 0 && (dSeq === 0 || dSeq > 32768)) return;
    // his packets are even in his own time, however they arrive: that clock goes out with the picture, so that others see him glide
    v.tp = v.tp ? v.tp + (f.lastSeq >= 0 ? dSeq : 1) * DT : now; const late = now - v.tp; v.tp = Math.abs(late) > 0.4 ? now : v.tp + late * 0.08;
    f.lastSeq = m.seq; f.lastInput = f.movedAt = v.at = now; v.told = clamp(m.speed, -VEH[v.k].rev - 1, VEH[v.k].top + 2);
    const s = v.s, D = VEH[v.k];
    if (m.flags & DRV.horn) v.horn = now + 0.35;
    // distance and turning are paid from banks, as for walkers: packets come in bunches on a phone
    const roll = this.dead(v) ? Math.max(0, D.top - (now - v.deadAt) * 3) : D.top, gone = Math.min(1, now - v.bankAt);
    v.bank = Math.min(D.top * 1.6 + 2, v.bank + gone * (roll * 1.1 + 0.4)); v.turn = Math.min(4.5, v.turn + gone * 2.7); v.bankAt = now;
    const d = Math.hypot(m.x - s.x, m.z - s.z), t = Math.abs(angDelta(s.yaw, m.yaw));
    let bad = d > v.bank || d > 3 || t > v.turn || t > 1.3 || Math.abs(m.x) > MAP_HX - 1.5 || Math.abs(m.z) > MAP_HZ - 1.5, snap = false;
    if (!bad) {
      const sn = Math.sin(m.yaw), cs = Math.cos(m.yaw), top = m.y + 0.75;
      const gr = col.ground(m.x + sn * D.axle, m.z + cs * D.axle, top, 0.12), gf = col.ground(m.x - sn * D.axle, m.z - cs * D.axle, top, 0.12), g = (gr + gf) / 2, slope = clamp((gf - gr) / (2 * D.axle), -0.7, 0.7);
      if (m.y < g - 0.35 || m.y - s.y > 0.75 + d * 0.6) bad = true;
      // off the ground only as long and as high as a kerb throws it
      if (m.y - Math.max(gf, gr) < 0.45) { v.airN = 0; v.airTop = m.y; } else if (m.y > v.airTop + 0.6 - Math.max(0, ++v.airN * DT - 0.6) * 7) bad = snap = true;
      if (!bad) bad = !this.passable(v, m, slope);
      // standing vehicles are where he sees them; moving ones he sees late
      if (!bad) for (const o of this.list) if (o !== v && !o.backAt && now - o.stillAt > 1 && Math.abs(o.s.x - m.x) < 3.5 && vehTouch(v.k, m, o.k, o.s) && push.d > 0.6) { const p = push.d; if (!vehTouch(v.k, s, o.k, o.s) || push.d < p - 0.01) { bad = true; break; } }
      if (!bad) s.slope = slope;
    }
    if (bad) {
      if (snap) { s.y = (col.ground(s.x, s.z, s.y + 0.4)); v.airN = 0; v.airTop = s.y; }
      if (now - v.fixAt > 0.25) { v.fixAt = now; c.push({ t: 'vfix', p: [s.x, s.y, s.z, s.yaw] }); }
      return;
    }
    v.bank -= d; v.turn -= t;
    s.x = m.x; s.y = m.y; s.z = m.z; s.yaw = m.yaw; s.steer = v.steer = m.steer; s.air = !!(m.flags & DRV.air);
    this.carry(v, f, 0);
  }
  /** Walls: free where it says it is (a hand of tolerance), and nothing solid between there and the last place. */
  private passable(v: Veh, m: Pose, slope: number): boolean {
    const col = this.w.map.col, s = v.s, D = VEH[v.k], d = Math.hypot(m.x - s.x, m.z - s.z);
    const fits = (sl: number) => vehFits(v.k, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, slope: sl }, col, 0.14);
    if (!fits(slope) && (Math.abs(slope) < 0.03 || !fits(0))) return false; // half over an edge it is not tilted yet
    if (d < 0.02) return true;
    const a0 = Math.sin(s.yaw), b0 = Math.cos(s.yaw), a1 = Math.sin(m.yaw), b1 = Math.cos(m.yaw), y = Math.max(s.y, m.y) + 0.62;
    for (let c = -1; c <= 1; c++) {
      const o = c * D.off, ax = s.x + a0 * o, az = s.z + b0 * o, bx = m.x + a1 * o, bz = m.z + b1 * o, l = Math.hypot(bx - ax, bz - az);
      if (l > 0.02 && col.raycast(ax, y, az, (bx - ax) / l, 0, (bz - az) / l, l, true)) return false;
    }
    // more than a body's radius in one packet: look at the way between as well
    for (let n = Math.ceil(d / 0.5), i = 1; i < n; i++) { const k = i / n; if (!vehFits(v.k, { x: lerp(s.x, m.x, k), y: lerp(s.y, m.y, k), z: lerp(s.z, m.z, k), yaw: s.yaw + angDelta(s.yaw, m.yaw) * k, slope }, col, 0.3) && !vehFits(v.k, { x: lerp(s.x, m.x, k), y: lerp(s.y, m.y, k), z: lerp(s.z, m.z, k), yaw: m.yaw, slope: 0 }, col, 0.3)) return false; }
    return true;
  }

  // ================================================================ computer drivers
  /** Somebody shoots at a driver without weapons, or runs into him: he stops and is gone. */
  scare(v: Veh, by: Ent | null = null) { if (v.civ && !v.scared) { v.scared = this.w.now; v.why = 1; this.threat = by ? { x: by.m.x, z: by.m.z } : null; } }
  private threat: { x: number; z: number } | null = null;
  /** Shots nearby. */
  heard(x: number, z: number) { for (const v of this.list) if (v.civ && !v.scared && (v.s.x - x) ** 2 + (v.s.z - z) ** 2 < 26 ** 2) { this.scare(v); this.threat = { x, z }; } }
  /** He gets off unharmed and runs: every page shows him running along the road and out of sight. */
  private flee(v: Veh, x: number, z: number) {
    if (!v.civ) return;
    v.civ = false; v.scared = 0; v.route.set([]); v.fresh = this.tick + 6; v.moved = true; v.usedAt = this.w.now;
    const s = v.s, R = this.roads, col = this.w.map.col, o = this.spot;
    if (!exitSpot(v.k, s, 0, col, () => false, o)) return;
    let ax = s.x - x, az = s.z - z; const al = Math.hypot(ax, az); if (al < 0.5) { ax = Math.sin(s.yaw); az = Math.cos(s.yaw); } else { ax /= al; az /= al; }
    const p: number[] = [r2(o.x), r2(o.z)], n = R.near(o.x, o.z, Math.atan2(-ax, -az), 25);
    if (n >= 0) {
      const l = R.legs[n]; let from = 0, bd = 1e9, len = 0;
      for (let q = 0; q < l.len; q += 1.5) { const a = R.along(l, q), dd = Math.hypot(a.x - o.x, a.z - o.z); if (dd < bd) { bd = dd; from = q; } }
      let leg = l, q = from + 4;
      for (let g = 0; g < 14 && len < 60; g++, q += 6) {
        if (q > leg.len) { q -= leg.len; const nx = leg.next[Math.floor(this.rng() * leg.next.length)]; if (nx === undefined) break; leg = R.legs[nx]; q = Math.min(q, leg.len); }
        const a = R.along(leg, q), w = leg.road.w * 0.5 - 0.3, lx = p[p.length - 2], lz = p[p.length - 1], k = [0.4, 0, -0.5].find((k) => col.clear(lx, s.y + 0.8, lz, a.x + a.dz * w * k, s.y + 0.8, a.z - a.dx * w * k));
        if (k === undefined) { if (p.length > 2) break; continue; } // a bus or a stall stands there
        const tx = a.x + a.dz * w * k, tz = a.z - a.dx * w * k; len += Math.hypot(tx - lx, tz - lz); p.push(r2(tx), r2(tz));
      }
    }
    // hemmed in: the longest free line that leads away
    if (p.length < 4) { let best = 0, bx = 0, bz = 0; for (let g = 0; g < 16; g++) { const h = (g / 16) * TAU, dx = Math.sin(h), dz = Math.cos(h), free = (col.raycast(o.x, o.y + 0.8, o.z, dx, 0, dz, 16, true)?.dist ?? 16) - 0.8, v1 = free * (1.2 + dx * ax + dz * az); if (free > 1.5 && v1 > best) { best = v1; bx = dx * free; bz = dz * free; } } if (best) p.push(r2(o.x + bx), r2(o.z + bz)); }
    this.w.all({ t: 'flee', v: v.id, y: r2(o.y), p });
  }
  private drive(v: Veh, i: VehInput, bot: Ent | null) {
    const w = this.w, now = w.now, s = v.s, r = v.route, R = this.roads, sp = vehSpeed(s), top = VEH[v.k].top;
    i.gas = 0; i.steer = 0; i.brake = false;
    if (v.boomAt || v.wet) { if (v.civ) this.flee(v, s.x, s.z); else if (bot && now - v.deadAt > 0.7) this.leave(bot, true); return; }
    if (v.scared || (v.quitAt && now >= v.quitAt)) {
      i.brake = true;
      if (sp < (bot ? 3 : 1.2)) { if (bot) { if (!this.leave(bot)) v.quitAt = now + 1; } else this.flee(v, this.threat?.x ?? s.x + Math.sin(s.yaw), this.threat?.z ?? s.z + Math.cos(s.yaw)); }
      return;
    }
    if (bot) this.botThinks(v, bot);
    if (v.civ && r.legs.length < 3) { if (!r.legs.length) { const n = R.near(s.x, s.z, s.yaw, 30, true); if (n < 0) { this.scare(v); return; } r.set([n]); r.snap(s.x, s.z); } while (r.legs.length < 3) { const n = R.wander(r.legs[r.legs.length - 1], this.rng); if (n < 0) break; r.legs.push(n); } }
    if (now < v.back) { i.gas = -1; i.steer = -clamp(v.steer * 1.4, -1, 1) || (v.id % 2 ? 0.7 : -0.7); return; }
    if (v.dodgeEnd && now > v.dodgeEnd) { v.dodgeEnd = 0; r.dodge = 0; }
    let want = bot ? top * 0.86 : v.want, person = false, slow = false;
    // what is in the way: people and other vehicles in a corridor ahead
    const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), reach = 4 + sp * 1.1, hw = VEH[v.k].hw;
    const ahead = (x: number, z: number, half: number) => { const dx = x - s.x, dz = z - s.z, f = -dx * sn - dz * cs, a = dx * cs - dz * sn; return f > 0 && f < reach + 1.4 && Math.abs(a) < hw + half ? f - 1.4 : 99; };
    if (!bot) for (const f of w.fighters.values()) if (!f.ride && f.alive && !f.m.para) { const g = ahead(f.m.x, f.m.z, 0.75); if (g < 99 && Math.abs(f.m.y - s.y) < 2) { want = Math.min(want, Math.max(0, (g - 1.5) * 1.1)); person = true; } }
    for (const o of this.list) {
      if (o === v || o.backAt || Math.abs(o.s.x - s.x) > 20 || Math.abs(o.s.z - s.z) > 20) continue;
      const g = ahead(o.s.x, o.s.z, 0.75); if (g >= 99) continue;
      const along = -(o.s.vx * sn + o.s.vz * cs); // how fast it moves away
      if (along > 1.2) want = Math.min(want, along * 0.95 + Math.max(0, g - 3.4) * 0.5);
      else { slow = true; if (!v.dodgeEnd) this.dodge(v, sn, cs); if (g < 4) want = Math.min(want, bot ? 3.5 : 2.6); if (g < 1.5 && Math.abs(vehForward(o.s)) > 0.5) want = Math.min(want, 0.6); }
    }
    if ((this.tick + v.id * 3) % 6 === 0 && !v.dodgeEnd && sp > 1) { // buses in the jam, stalls, piers
      const col = w.map.col, y = s.y + 0.7, far = 4 + sp;
      for (const a of [-0.6, 0.6]) if (col.raycast(s.x + cs * a, y, s.z - sn * a, -sn, 0, -cs, far, true)) { this.dodge(v, sn, cs); break; }
    }
    const e = r.steer(s, v.k, want, i);
    if (want < 0.4) { i.gas = 0; i.brake = true; }
    if (person) { if (!v.blocked) v.blocked = now; else if (now - v.blocked > 1 && this.rng() < 0.03) v.horn = now + 0.3 + this.rng() * 0.4; if (now - v.blocked > 7 && !v.dodgeEnd) this.dodge(v, sn, cs); } else v.blocked = 0;
    if (!person && this.rng() < 0.0012) v.horn = now + 0.25 + this.rng() * 0.5; // this is Dhaka
    if (r.done) { if (bot) v.quitAt = now; else r.set([]); return; }
    if (sp > 1 || person) { v.stuck = 0; if (sp > 3) v.tries = 0; }
    else if (!v.stuck) v.stuck = now;
    else if (now - v.stuck > (slow ? 4 : 1.8)) {
      v.stuck = 0; v.back = now + 1.1 + this.rng() * 0.6; v.steer = clamp(-e, -1, 1) || 0.5;
      if (++v.tries > 4) { if (bot) v.quitAt = now; else if (!this.seen(s.x, s.z, 80) && this.intoTraffic(v)) return; else this.scare(v); }
    }
  }
  /** Pass on the side where there is more room, the right one first: that is how one overtakes on the left-hand side. */
  private dodge(v: Veh, sn: number, cs: number) {
    const s = v.s, col = this.w.map.col, G = this.w.map.city?.ground, y = s.y + 0.7;
    let best = 0, bl = 0;
    for (const o of [1.7, -1.6, 2.6]) {
      const x = s.x + cs * o, z = s.z - sn * o, tx = x - sn * 5, tz = z - cs * 5;
      if (G && (G.sd(G.road, x, z) > 0.4 || G.sd(G.road, tx, tz) > 0.4)) continue;
      let l = col.raycast(x, y, z, -sn, 0, -cs, 9, true)?.dist ?? 9;
      for (const c of this.list) if (c !== v && !c.backAt) { const dx = c.s.x - x, dz = c.s.z - z, f = -dx * sn - dz * cs; if (f > -2 && f < 9 && Math.abs(dx * cs - dz * sn) < 1.4) l = Math.min(l, Math.max(0, f)); }
      if (l > bl + 0.5) { bl = l; best = o; }
    }
    v.route.dodge = best; v.dodgeEnd = this.w.now + (best ? 2.6 : 0.6);
  }

  // ---------------------------------------------------------------- bots at the handlebar
  /** For bot brains: head for a place along the roads. The fleet steers from then on, until the bot gets off. */
  driveTo(f0: Fighter, x: number, z: number): boolean {
    const f = f0 as Ent, v = this.list[f.ride - 1];
    if (!v || f.seat !== 0) return false;
    const p = this.roads.path(this.roads.near(v.s.x, v.s.z, v.s.yaw, 45), x, z);
    if (!p.length) return false;
    v.route.set(p); v.route.snap(v.s.x, v.s.z); v.quitAt = 0;
    return true;
  }
  private botThinks(v: Veh, f: Ent) {
    const w = this.w;
    if (v.route.done || !v.route.legs.length) { if (f.brain?.rides) return; const a = AREAS[Math.floor(this.rng() * AREAS.length)]; if (!this.driveTo(f, a.x, a.z)) v.quitAt ||= w.now + 0.5; return; }
    if (v.quitAt || (this.tick + f.id) % 10) return;
    if (w.now - f.hurtAt < 0.6 || v.hp < VEH[v.k].hp * 0.35) { v.quitAt = w.now + 0.3; return; }
    if (this.rng() < 0.4) for (const o of w.fighters.values()) if (o !== f && !o.ride && (o.m.x - f.m.x) ** 2 + (o.m.z - f.m.z) ** 2 < 26 ** 2 && Math.abs(angDelta(f.yaw, Math.atan2(f.m.x - o.m.x, f.m.z - o.m.z))) < 1.2 && w.sees(f, o)) { v.quitAt = w.now + (this.rng() < 0.5 ? 0.1 : 6); return; }
  }
  /** Now and then a bot with nothing better to do takes the vehicle next to it. */
  private sendBot() {
    const c = [...this.w.fighters.values()].filter((f) => f.bot && f.brain && !f.brain.rides && !f.ride && !f.errand && !f.booth && f.alive && f.m.grounded && f.time > 60 && this.w.now - f.hurtAt > 10);
    for (let g = 0; g < 6 && c.length; g++) {
      const f = c[Math.floor(this.rng() * c.length)], v = this.nearest(f, 28);
      if (v && !v.civ && this.w.map.col.clear(f.m.x, f.m.y + 0.9, f.m.z, v.s.x, v.s.y + 0.9, v.s.z)) { f.errand = { v: v.id, until: this.w.now + 9 }; return; }
    }
  }
  /** Walks a bot to the vehicle it wants. True while its brain has a rest. */
  errand(f: Ent): boolean {
    const e = f.errand, v = e && this.list[e.v - 1], i = f.input;
    if (!e || !v || this.w.now > e.until || !this.usable(v, f) || this.w.now - f.hurtAt < 1) { f.errand = null; return false; }
    f.yaw = Math.atan2(-(v.s.x - f.m.x), -(v.s.z - f.m.z)); f.pitch = 0;
    i.mx = 0; i.mz = 1; i.jump = i.crouch = i.sprint = f.ads = false;
    if (vehDist(v.k, v.s, f.m.x, f.m.z) < 0.7 && this.board(f, v.id, 0)) return true;
    return true;
  }
  /** At the birth of a world a few are already under way. */
  seedBots(n: number) {
    const c = this.list.filter((v) => !v.civ && !v.backAt), b = [...this.w.fighters.values()].filter((f) => f.bot && !f.brain?.rides);
    for (let i = 0; i < n && c.length && b[i]; i++) { const v = c.splice(Math.floor(this.rng() * c.length), 1)[0]; this.sit(v, b[i], 0); }
  }

  // ================================================================ passengers and the wire
  aims(f: Ent, dx: number, dz: number, time = this.w.now): boolean {
    const v = this.list[f.ride - 1];
    if (!v) return true;
    const back = clamp((this.w.now - time) * TICK_HZ, 0, HIST - 2), s0 = (this.w.tickN - Math.round(back) + HIST * 4) % HIST;
    return canAim(v.k, f.seat, v.ha[s0], Math.atan2(-dx, -dz), 0.2);
  }
  write(o: SnapWriter, c: Conn, x: number, z: number, turn: number, far: number) {
    const me = c.ent, near = (c.scoped ? 260 : NEAR_RANGE) ** 2, first = turn < 3;
    for (const v of this.list) {
      const s = v.s, live = v.civ || v.fresh > this.tick || !!v.boomAt || !!(s.vx || s.vz || s.air) || v.seats.some((q) => q), d2 = (s.x - x) ** 2 + (s.z - z) ** 2, mine = me && me.ride === v.id;
      const every = mine || first || v.fresh > this.tick ? 1 : live ? (d2 < near ? 1 : far) : d2 < near ? far : far * 5;
      if ((turn + v.id) % every) continue;
      const self = v.tp > 0 && !!v.seats[0]?.conn && this.w.now - v.at < 0.6, fl = (v.k ? VF.kind : 0) | (v.civ ? VF.civ : 0) | (v.horn ? VF.horn : 0) | (v.boomAt ? VF.burn : 0) | (v.wreckEnd ? VF.wreck : 0) | (v.backAt ? VF.gone : 0) | (v.wet ? VF.wet : 0) | (v.i.brake && live ? VF.brake : 0);
      o.veh(v.id, fl, v.hp / VEH[v.k].hp, s.x, s.y, s.z, s.yaw, self ? v.told : vehForward(s), v.steer, v.seats, self ? this.w.now - v.tp : 0);
    }
  }
}
const r2 = (v: number) => Math.round(v * 100) / 100;
