import { EYE_CROUCH, EYE_STAND, PICK_RANGE, RIFT_RADIUS, drainRate } from '../../shared/constants';
import { BOOTH_BELOW, BOOTH_GIVES, type Booth } from '../../shared/booths';
import { ADREN_TIME, MED_TIME, WEAPONS } from '../../shared/items';
import { angDelta, clamp, lerp, mulberry32, yawTo, type Rng } from '../../shared/math';
import { NADE_G, NADE_SPEED } from '../../shared/nade';
import { bodyHeight } from '../../shared/physics';
import type { BotWorld, Brain, Fighter } from '../api';
import { IDEAL, REACH, bestSlot, gunScore, hasPrimary, itemValue, mags, odds, wantBuy, swapSlot } from './arms';
import { aiStats, hubFor, type Hub, type Peer } from './hub';
import { Mover } from './mover';
import { F_RAIL, type Nav } from './nav';
import { makePersona, type Persona } from './persona';
import type { Spot } from './places';

interface Contact {
  id: number;
  x: number; y: number; z: number; // last seen, or guessed from a noise
  vx: number; vz: number;
  dist: number;
  aware: number; // 0..1, noticed at 1
  known: boolean;
  vis: boolean;
  seenAt: number;
  readyAt: number; // reaction finished
  track: number; // seconds of continuous tracking, sharpens the aim
  checkedAt: number;
  will: boolean; // wants this fight
  judged: number; // when that was decided
}
type Goal = 'none' | 'item' | 'spot' | 'rift' | 'drop' | 'hunt' | 'king' | 'hold' | 'walk' | 'meet' | 'booth' | 'lurk';
type Fight = 'duel' | 'cover' | 'push' | 'flee' | 'watch';

const CALM = 7; // look spring

export class BotBrain implements Brain {
  readonly p: Persona;
  private r: Rng;
  private h: Hub;
  private nav: Nav;
  private mv: Mover;
  private peer: Peer = { targetId: 0, goalId: 0, goalKind: '', x: 0, z: 0 };
  private nextThink = 0;

  // view
  private vy = 0; private vp = 0;
  private lookYaw = 0;
  private glance = 0; private glancePitch = 0; private glanceUntil = 0; private glanceNext = 0;
  private alertYaw = 0; private alertUntil = 0;
  private holdYaw = 0;
  // aim
  private ex = 0; private ey = 0;
  private off = 9;
  private headshot = false;
  private burst = 0; private pauseUntil = 0;
  // knowledge
  private cons = new Map<number, Contact>();
  private tgt: Contact | null = null;
  private heardT = 0;
  private hurtSeen = -99;
  private din = { x: 0, z: 0, t: -99, by: 0 }; // most interesting recent shooting
  // the clock is the only life, and also the prize
  private clock = 0; private clockAt = 0;
  private flow = 0; // seconds won (or lost, below 0) in the last few moments
  // fight
  private fs: Fight = 'duel';
  private fsAt = 0;
  private strafeAt = 0; private sX = 0; private sZ = 0; private pinned = 0;
  private crouch = false;
  private hop = false;
  private coverLow = false;
  private nadeAt = 0;
  private nade: { vx: number; vy: number; vz: number; yaw: number; kind: 'frag' | 'smoke' } | null = null;
  private calmAt = -99; // last time a fight ended
  // goal
  private g: Goal = 'none';
  private gid = 0;
  private gx = 0; private gz = 0;
  private gUntil = 0;
  private gArr = 0; // arrival time, 0 = still on the way
  private gStay = 0;
  private skip: number[] = [];
  private seenSpots: Spot[] = [];
  private wayX = 0; private wayZ = 0; // the way it has been going: people cross a city, they do not zigzag
  private shunAt = 0;
  private hurry = true;
  private pickAt = 0;
  private lookItem = false;
  // errands
  private shopAt = 0; private buyId: string | null = null; private buyDone = 0;
  private equipAt = 0;
  private pulsed = -99; // last radar pulse it paid for
  private standUntil = 0;
  private gunWait: number;
  private touchAt = 0; // when it touched ground
  private sprintHop = 0;
  private sideUntil = 0; private sideDir = 1;
  // time booths
  private boothAt = 0; private noBooth: number[] = []; // when to think of one again; those it cannot get to
  // parachute
  private landX = 0; private landZ = 0; private landSet = false;

  constructor(private w: BotWorld, private f: Fighter, seed: number) {
    this.r = mulberry32(seed ^ 0x5bd1e995);
    this.p = makePersona(this.r);
    this.h = hubFor(w);
    this.nav = this.h.nav;
    this.mv = new Mover(this.h, f, this.r);
    this.h.peers.set(f.id, this.peer);
    this.h.brains.set(f.id, this);
    this.nextThink = w.now + this.r() * 0.3;
    this.shopAt = w.now + 2 + this.r() * 6;
    this.gunWait = 4 + this.r() * 18;
    this.heardT = w.now;
    this.lookYaw = this.holdYaw = f.yaw;
  }

  // =============================================================== for the director
  get body(): Fighter { return this.f; }
  /** In a fight, or just out of one. */
  get busy(): boolean { return this.tgt !== null || this.f.ride > 0 || this.w.now - this.f.hurtAt < 8; }
  /** Could go somewhere else without giving up anything important. */
  free(now: number): boolean {
    const f = this.f;
    return !f.ride && !this.tgt && !f.m.para && !f.m.swim && !f.healEnd && !this.buyId && f.time > 90 && this.loss < 0.2 && now - this.calmAt > 3 && (this.g === 'none' || this.g === 'spot' || this.g === 'walk' || this.g === 'hold' || this.g === 'item') && hasPrimary(f) && mags(f) > 0.6;
  }
  /** Waits near a time booth. */
  get lurking(): boolean { return this.g === 'lurk'; }
  /** Take a walk to a corner that this person is likely to pass. */
  visit(o: Fighter, s: Spot | null): boolean {
    if (!s || !this.setGoal('meet', o.id, s.node, s.x, s.z, 30)) return false;
    this.hurry = true;
    return true;
  }
  /** It has been put down somewhere else: nothing it had in mind makes sense any more. */
  moved() {
    this.tgt = null; this.nade = null; this.buyId = null; this.cons.clear(); this.standUntil = 0; this.din.t = -99;
    this.touchAt = this.w.now - 5; this.nextThink = this.w.now + this.r() * 0.4; this.stillAt = 0;
    this.drop();
  }

  // =============================================================== every tick
  update(dt: number) {
    const f = this.f, w = this.w, i = f.input, now = w.now;
    this.h.begin();
    i.jump = false; i.sprint = false; i.crouch = false; i.mx = 0; i.mz = 0;
    if (f.m.para) { this.glide(dt); return; }
    if (!this.touchAt) { this.touchAt = now; this.nextThink = now; }
    if (now >= this.nextThink) {
      this.think();
      this.nextThink = now + (this.tgt ? 0.15 : this.away ? 0.5 : 0.25) + this.r() * 0.07;
    }

    let x = 0, z = 0, fast = false, duck = false, jump = false;
    const fight = this.tgt !== null, still = now < this.standUntil || (f.booth > 0 && !fight) || (f.healEnd > 0 && this.fs !== 'cover' && this.fs !== 'flee');
    if (f.m.swim) {
      // out of the water by the shortest way
      const n = this.swimTo();
      if (n >= 0) { const dx = this.nav.x(n) - f.m.x, dz = this.nav.z(n) - f.m.z, l = Math.hypot(dx, dz) || 1; x = dx / l; z = dz / l; }
      // a hull or a pile in the way: along it for a moment, then the other way round
      if (now > this.wetAt) {
        if (now - this.wetAt < 1 && Math.hypot(f.m.x - this.wetX, f.m.z - this.wetZ) < 0.6) { this.sideDir = -this.sideDir; this.wetTurn = now + 1.2 + this.r() * 2; }
        this.wetAt = now + 0.6; this.wetX = f.m.x; this.wetZ = f.m.z;
      }
      if (now < this.wetTurn) { const q = this.sideDir; [x, z] = [-z * q - x * 0.2, x * q - z * 0.2]; }
    } else if (still) {
      duck = this.crouch;
    } else if (fight && (this.fs === 'duel' || (this.fs === 'watch' && !this.mv.busy))) {
      // footwork that leads into a wall or a railing: the other way, and if that is no better stand still for a moment
      if (Math.hypot(this.sX, this.sZ) > 0.3 && Math.hypot(f.m.vx, f.m.vz) < 0.5) {
        if ((this.pinned += dt) > 0.4) { if (this.pinned > 0.8) this.sX = this.sZ = 0; else if (this.pinned < 0.4 + dt * 1.5) { this.sX = -this.sX; this.sZ = -this.sZ; } }
      } else if (this.pinned > 0) this.pinned = Math.max(0, this.pinned - dt * 2);
      x = this.sX; z = this.sZ; duck = this.crouch;
      if (this.hop && f.m.grounded) { jump = true; this.hop = false; }
      this.mv.dx = this.mv.dz = 0;
    } else {
      this.mv.tick(now, dt);
      x = this.mv.dx; z = this.mv.dz; jump = this.mv.jump;
      fast = fight ? this.fs !== 'watch' : this.hurry && !(this.g === 'item' && this.mv.left < 3);
      if (this.mv.low) { duck = true; jump = false; }
      if (!this.mv.busy) duck = this.crouch && (this.fs === 'cover' || this.g === 'hold');
      if (now < this.sideUntil) { const q = this.sideDir * 0.8, nx = x - z * q, nz = z + x * q; x = nx; z = nz; }
      if (this.sprintHop > now && f.m.grounded) { jump = true; this.sprintHop = 0; }
    }
    f.ads = false;
    this.view(dt, x, z);
    this.shooting();

    // one broken number would freeze this body for good and spoil the aim of everybody who looks at it
    if (!Number.isFinite(x + z + f.yaw + f.pitch + this.ex + this.ey)) {
      x = z = 0; this.sX = this.sZ = this.ex = this.ey = this.vy = this.vp = 0; aiStats.broken++;
      if (!Number.isFinite(f.yaw + f.pitch)) { f.yaw = Number.isFinite(this.lookYaw) ? this.lookYaw : 0; f.pitch = 0; }
    }
    // world direction to stick, relative to where the body faces
    const sn = Math.sin(f.yaw), cs = Math.cos(f.yaw);
    i.mx = x * cs - z * sn; i.mz = -x * sn - z * cs;
    i.yaw = f.yaw; i.jump = jump; i.crouch = duck && !jump; i.ads = f.ads;
    i.sprint = fast && !f.ads && !i.crouch && i.mz > 0.55 && !f.healEnd;
  }

  // =============================================================== senses
  private away = false; // nobody who plays is anywhere near: slower thoughts will do
  private stillX = 0; private stillZ = 0; private stillAt = 0;
  /** Fear comes from seconds lost just now, not from a low clock: that is hunger. A duel that goes back and forth evens out. */
  private feel(now: number) {
    const f = this.f, dt = now - this.clockAt;
    if (this.clockAt && dt > 0) {
      const d = f.time - this.clock + drainRate(f.time) * dt;
      this.flow *= Math.exp(-dt / 3.2);
      if (Math.abs(d) > 2) this.flow += d;
    }
    this.clock = f.time; this.clockAt = now;
  }
  /** Share of its clock that others have just taken, 0..1. */
  private get loss(): number { const l = Math.max(0, -this.flow); return l / (Math.max(1, this.f.time) + l); }
  private think() {
    const f = this.f, now = this.w.now;
    this.feel(now);
    this.away = this.h.director.distance(f.m.x, f.m.z) > 190;
    if (this.jammed(now)) return;
    this.hear();
    this.watch();
    if (f.booth && !this.torn()) { this.crouch = false; return; }
    this.pickTarget();
    this.peer.targetId = this.tgt ? this.tgt.id : 0;
    if (this.tgt) this.fight(this.tgt); else this.calm();
    if (f.booth) return; // both hands are busy
    this.kit();
    this.mv.think(now);
    // step around people in the way
    if (now > this.sideUntil && this.mv.busy) {
      for (const c of this.cons.values()) if (c.dist < 1.7 && c.vis) {
        const dx = c.x - f.m.x, dz = c.z - f.m.z;
        if (dx * this.mv.dx + dz * this.mv.dz > 0) { this.sideUntil = now + 0.4; this.sideDir = this.p.side; }
      }
    }
  }

  /** Wedged somewhere no plan gets it out of (never seen in tests, but a map keeps growing): put it back on its feet while nobody looks. */
  private jammed(now: number): boolean {
    const m = this.f.m, go = m.swim || (this.mv.busy && now > this.standUntil && !this.f.healEnd && !(this.tgt && this.fs === 'duel'));
    if (!go || !this.stillAt || Math.hypot(m.x - this.stillX, m.z - this.stillZ) > 1.5) { this.stillX = m.x; this.stillZ = m.z; this.stillAt = now; return false; }
    if (now - this.stillAt < 9 || this.h.director.distance(m.x, m.z) < 70) return false;
    const n = this.nav.nearest(m.x, m.y, m.z, 60);
    if (n < 0) return false;
    m.x = this.nav.x(n); m.y = this.nav.y(n) + 0.02; m.z = this.nav.z(n); m.vx = m.vy = m.vz = 0; m.swim = false;
    aiStats.rescued++;
    this.moved();
    return true;
  }

  /** Hand on the plate and somebody comes into sight: let go and fight, or hope for a few more seconds? */
  private torn(): boolean {
    if (this.f.time < 20) return false;
    for (const c of this.cons.values()) if (c.known && c.vis && (c.dist < 12 || (c.will && c.dist < 40))) return this.r() < (0.1 + this.p.skill * 0.3) * (c.dist < 15 ? 1.6 : 1);
    return false;
  }

  private contact(id: number): Contact {
    let c = this.cons.get(id);
    if (!c) this.cons.set(id, (c = { id, x: 0, y: 0, z: 0, vx: 0, vz: 0, dist: 999, aware: 0, known: false, vis: false, seenAt: -99, readyAt: 0, track: 0, checkedAt: this.w.now - 0.3, will: true, judged: -99 }));
    return c;
  }

  private hear() {
    const { w, f } = this, now = w.now, m = f.m;
    const ns = w.noises;
    for (let k = ns.length - 1; k >= 0; k--) {
      const n = ns[k];
      if (n.t <= this.heardT) break;
      if (n.by === f.id) continue;
      const dx = n.x - m.x, dz = n.z - m.z, d = Math.hypot(dx, dz);
      if (d > n.loud || d < 0.5) continue;
      const near = 1 - d / n.loud;
      if (now - this.din.t > 2.5 || d < Math.hypot(this.din.x - m.x, this.din.z - m.z) + 5) {
        const e = d * 0.16;
        this.din.x = n.x + (this.r() - 0.5) * 2 * e; this.din.z = n.z + (this.r() - 0.5) * 2 * e; this.din.t = n.t; this.din.by = n.by;
      }
      if (!this.tgt && now > this.alertUntil + 1.2 && this.r() < 0.25 + near * 0.75) {
        this.alertYaw = yawTo(dx, dz) + (this.r() - 0.5) * 0.4 * (1 - near); this.alertUntil = now + 0.5 + this.r() * 0.9;
      }
      const c = this.cons.get(n.by);
      if (c && d < 70) c.aware = Math.min(1, c.aware + 0.25 * near);
    }
    this.heardT = now;
    // being hit tells you roughly where from
    if (f.hurtAt > this.hurtSeen) {
      this.hurtSeen = f.hurtAt;
      const o = w.fighters.get(f.hurtBy);
      if (o && o.id !== f.id && o.alive) {
        const c = this.contact(o.id), d = Math.hypot(o.m.x - m.x, o.m.z - m.z);
        if (!c.known) {
          c.known = true; c.aware = 1; c.readyAt = now + this.p.react * 0.95; c.track = 0;
          const e = d * 0.1 + 0.5;
          c.x = o.m.x + (this.r() - 0.5) * e; c.y = o.m.y; c.z = o.m.z + (this.r() - 0.5) * e; c.dist = d; c.seenAt = now - 0.45;
        } else if (!c.vis) { c.x = o.m.x; c.y = o.m.y; c.z = o.m.z; }
      }
    }
  }

  private watch() {
    const { w, f, h, p } = this, now = w.now, m = f.m;
    const g = f.guns[f.active], far = g && WEAPONS[g.w].scope ? 165 : 115;
    const fx = -Math.sin(f.yaw), fz = -Math.cos(f.yaw);
    let b1: Fighter | null = null, b2: Fighter | null = null, s1 = Infinity, s2 = Infinity;
    for (const o of w.fighters.values()) {
      if (o === f || !o.alive || o.m.para) continue;
      const dx = o.m.x - m.x, dz = o.m.z - m.z, d2 = dx * dx + dz * dz;
      if (d2 > far * far) continue;
      if ((o.protectUntil > now || h.inGrace(o)) && f.hurtBy !== o.id) continue;
      const d = Math.sqrt(d2) + 0.01, cos = (dx * fx + dz * fz) / d;
      const c = this.cons.get(o.id), tracked = c !== undefined && c.known && now - c.seenAt < 3;
      if (!tracked && cos < (d < 3 ? -1 : d < 14 ? 0.2 : 0.5)) {
        // footsteps behind: sometimes turn round
        if (d < 15 && Math.abs(o.m.y - m.y) < 3 && !this.tgt && now > this.alertUntil + 2 && Math.hypot(o.m.vx, o.m.vz) > 4.5 && this.r() < 0.1 + p.skill * 0.35) {
          this.alertYaw = yawTo(dx, dz) + (this.r() - 0.5) * 0.5; this.alertUntil = now + 0.8;
        }
        continue;
      }
      const s = this.tgt && this.tgt.id === o.id ? -1 : d / (1 + (c ? now - c.checkedAt : 1.5) * 2.2) / (tracked ? 2 : 1);
      if (s < s1) { b2 = b1; s2 = s1; b1 = o; s1 = s; } else if (s < s2) { b2 = o; s2 = s; }
    }
    for (const c of this.cons.values()) {
      const o = w.fighters.get(c.id);
      if (!o || !o.alive) { this.cons.delete(c.id); if (this.tgt === c) this.tgt = null; continue; }
      if (o !== b1 && o !== b2 && now - c.seenAt > 0.5) c.vis = false;
    }
    if (b1) this.look(b1, now);
    if (b2 && h.rays > 0) this.look(b2, now);
  }
  private look(o: Fighter, now: number) {
    const { f, h, p } = this, m = f.m, c = this.contact(o.id);
    if (h.rays <= -4) return;
    h.rays--; aiStats.rays++;
    const dtc = Math.min(0.6, now - c.checkedAt);
    c.checkedAt = now;
    const dx = o.m.x - m.x, dz = o.m.z - m.z, d = Math.hypot(dx, dz) + 0.01;
    c.dist = d;
    if (!this.w.sees(f, o)) {
      c.vis = false;
      if (!c.known) c.aware = Math.max(0, c.aware - dtc * 0.5);
      return;
    }
    if (!c.known) {
      const cos = (-dx * Math.sin(f.yaw) - dz * Math.cos(f.yaw)) / d, sp = Math.hypot(o.m.vx, o.m.vz);
      const rate = (3.2 + p.skill * 4) * (d > 18 ? 0.45 + 0.55 * Math.min(1, h.heat) : 1) * clamp(1.25 - d / 125, 0.12, 1.2) * (cos > 0.88 ? 1 : 0.45) * (o.m.crouch ? 0.55 : sp > 5.5 ? 1.25 : sp > 1 ? 1 : 0.75) * (o.hurtAt === now || o.nextShot > now ? 2 : 1);
      c.aware += rate * dtc;
      if (d < 7) c.aware = 1;
      if (c.aware < 1) return;
      c.known = true;
      if (now - c.judged > 25) { c.will = this.wants(o, d); c.judged = now; }
      c.readyAt = now + p.react * (d < 10 ? 0.8 : 1) * (this.tgt ? 0.8 : 1) * this.easy(o);
      c.track = 0;
    } else if (now - c.seenAt > 1) { c.readyAt = Math.max(c.readyAt, now + p.react * 0.55); c.track *= 0.35; }
    c.vis = true; c.seenAt = now;
    c.x = o.m.x; c.y = o.m.y; c.z = o.m.z; c.vx = o.m.vx; c.vz = o.m.vz;
  }

  private pickTarget() {
    const { f, w, h, p } = this, now = w.now;
    const gun = f.guns[f.active], old = this.tgt;
    let reach = 0;
    for (let s = 0; s < 3; s++) if (gunScore(f, s as 0, 20) > 0) reach = Math.max(reach, REACH[WEAPONS[f.guns[s]!.w].cls]);
    let best: Contact | null = null, bs = 0.05;
    const weak = this.loss > 0.3 && now - f.hurtAt > 2.5; // licking its wounds
    for (const c of this.cons.values()) {
      if (!c.known) continue;
      const ago = now - c.seenAt, o = w.fighters.get(c.id)!;
      const hitMe = f.hurtBy === c.id && now - f.hurtAt < 5;
      if (ago > (c === old ? 7 : 2.5) && !hitMe) { if (ago > 9) { c.known = false; c.aware = 0; } continue; }
      if ((o.protectUntil > now || h.inGrace(o)) && !hitMe) continue;
      if (c.dist > reach * (c === old ? 1.25 : 1.05) && !hitMe) continue;
      if (weak && !hitMe && c.dist > 14) continue;
      if (hitMe || c.dist < 6.5) c.will = true;
      if (!c.will && c !== old) continue;
      const others = h.attackers(c.id, f.id);
      if (!hitMe && others >= (o.bot ? 3 : 2)) continue;
      let s = 26 / (12 + c.dist) + (o.time < 75 ? 0.3 : 0) + (hitMe ? 0.9 : 0) + (c.vis ? 0.5 : 0) + Math.min(1, o.time / 700) * 0.35 * (0.4 + p.greed) - others * 0.28 + (c === old ? 0.45 : 0);
      if (!gun) s *= 0.6;
      if (s > bs) { bs = s; best = c; }
    }
    if (best === old) return;
    this.tgt = best;
    if (best) {
      if (!old) { this.fs = 'duel'; this.fsAt = now; this.strafeAt = 0; this.standUntil = 0; this.buyId = null; this.lookItem = false; }
      this.burst = 0; this.ex = this.ey = 0; this.kickError();
      this.headshot = this.r() < p.head;
    } else { this.calmAt = now; this.crouch = false; this.mv.stop(); this.g = 'none'; this.nade = null; }
  }
  /** Seen someone: worth a fight, or let them pass? */
  private wants(o: Fighter, d: number): boolean {
    const { f, p, h } = this, need = clamp((190 - f.time) / 150, 0, 1);
    if (this.gid === o.id && (this.g === 'king' || this.g === 'hunt') && f.time > 100) return true;
    if (!o.bot && o.booth && this.g === 'lurk') return false; // waiting for people there is one thing, shooting them in the back with a hand on the plate another
    const e = odds(f, o, d), away = (-(f.m.x - o.m.x) * Math.sin(o.yaw) - (f.m.z - o.m.z) * Math.cos(o.yaw)) / d < 0.4;
    const easy = away || o.healEnd > 0 || o.reloadEnd > 0 || o.time < 80; // looks elsewhere, has his hands full, or needs one more hit
    const q = (hasPrimary(f) ? 0.8 : 0.35) * (d < 14 ? 1.3 : d < 35 ? 0.95 : 0.6) * (0.45 + p.aggro * 0.7 + need * 0.7) * (0.05 + 1.02 * h.heat) * (0.55 + 0.9 * e) * (easy ? 1.35 : 1) * (1 + Math.min(0.5, o.time / 1600)) * (this.g === 'hunt' || this.g === 'king' ? 1.5 : this.g === 'meet' ? 1.2 : this.g === 'booth' && !easy ? 0.4 : 1);
    // somebody almost out of time takes any chance but an open duel against the odds; somebody rich has no need to gamble
    const care = easy || e > 0.55 ? 1 : f.time < 100 ? 0.3 : f.time > 600 ? 0.55 : 1;
    return this.r() < q * care;
  }
  /** A person without a kill yet in this life gets a little more time and slightly wilder fire; good bots care less. */
  private easy(o: Fighter): number {
    return o.bot || o.kills > 1 ? 1 : 1 + (o.kills ? 0.2 : 0.4) * (1 - this.p.skill * 0.8);
  }
  private kickError() {
    const s = this.p.err0 * (0.6 + this.r() * 0.8), a = this.r() * 6.283;
    this.ex = Math.cos(a) * s; this.ey = Math.sin(a) * s * 0.6;
  }

  // =============================================================== fighting
  private fight(c: Contact) {
    const { f, w, p, nav, mv } = this, now = w.now, m = f.m;
    const g = f.guns[f.active], cls = g ? WEAPONS[g.w].cls : 'pistol';
    const lost = now - c.seenAt, d = c.dist = Math.hypot(c.x - m.x, c.z - m.z) + 0.01, hurtAgo = now - f.hurtAt;
    const o = w.fighters.get(c.id), e = o ? odds(f, o, d) : 0.5, loss = this.loss, short = f.time < 90, rich = f.time > 700;
    const winning = this.flow > 25 || e > 0.7, want = winning ? 0.35 : 0; // stolen seconds make bold
    // half the clock gone in a few seconds: out of here, unless he is worse off still. The rich leave sooner, the angry later
    const scared = hurtAgo < 3 && (loss > 0.45 ? e < 0.72 : loss > (rich ? 0.12 : lerp(0.2, 0.42, p.aggro)) && e < 0.5);
    const dry = (g !== null && g.mag <= 0) || f.reloadEnd > 0;

    // with seconds left a booth round the corner is worth more than a duel that leads nowhere
    if (f.time < 45 && now > this.boothAt && (lost > 0.8 || (hurtAgo > 2.5 && this.flow < 10 && d > 12))) {
      this.boothAt = now + 0.8;
      if (this.recharge()) { c.will = false; c.judged = now; this.tgt = null; this.calmAt = now; this.crouch = false; return; }
    }
    if (this.fs === 'cover' || this.fs === 'flee') {
      const t = now - this.fsAt;
      if (mv.failed) this.setFs('duel');
      else if (mv.arrived) {
        this.crouch = this.coverLow || p.crouchy > 0.6;
        const busy = f.reloadEnd > 0 || f.healEnd > 0;
        if (c.vis && d < 12 && !dry) this.setFs('duel');
        else if (!busy && t > 0.8) {
          if (f.med > 0 && (f.time < 60 ? lost > 0.3 : f.time < 240 && lost > 1.6)) w.use(f, 'med');
          else if (c.vis && t > 1.2) this.setFs('duel');
          else if (lost > 1.1 + p.patience * 2.2) this.setFs(loss < 0.3 && this.r() < (0.35 + p.aggro * 0.4 - (short || rich ? 0.15 : 0)) * (0.45 + 0.6 * Math.min(1, this.h.heat)) + want ? 'push' : 'watch');
        }
        if (t > 11) this.setFs('push');
      } else if (c.vis && !dry && !scared && d < 14 && t > 0.8) this.setFs('duel');
      return;
    }

    const cover = (scared && this.r() < 0.35 + p.skill * 0.4) || (dry && d > 6 && this.r() < 0.25 + p.skill * 0.5) || (c.vis && d > (short || rich ? 8 : 20) && hurtAgo < 0.6 && !winning && this.r() < (short || rich ? 0.3 : 0.12) + p.skill * 0.3);
    if (cover && now - this.fsAt > 0.5) {
      if (this.findCover(c)) {
        this.setFs('cover');
        if (scared && f.smoke > 0 && c.vis && d > 9 && this.r() < 0.5) this.throwSmoke(c);
        return;
      }
      if (scared && loss > 0.35 && d > 8 && this.r() < 0.7 && this.runAway(c)) { this.setFs('flee'); if (f.smoke > 0 && c.vis) this.throwSmoke(c); return; }
    }

    if (lost < 0.55) {
      if (this.fs !== 'duel') this.setFs('duel');
      if (now >= this.strafeAt) this.newStrafe(c, d, cls); else this.mindWalls();
      return;
    }
    // ---- lost sight
    if (this.fs === 'duel') {
      if (lost < 0.8 + p.patience * 1.4 * (1 - want)) { if (now >= this.strafeAt) { this.strafeAt = now + 0.6; this.sX = this.sZ = 0; } this.tryFrag(c, d, lost); return; }
      this.setFs(loss < 0.35 && this.r() < (0.45 + p.aggro * 0.45) * (0.45 + 0.6 * Math.min(1, this.h.heat)) + want ? 'push' : 'watch');
    }
    if (this.fs === 'push') {
      this.tryFrag(c, d, lost);
      if (!mv.busy) {
        if (mv.arrived && this.fsAt < now - 0.4) { this.setFs('watch'); return; }
        const n = nav.nearest(c.x + c.vx * 0.6, c.y, c.z + c.vz * 0.6, 4);
        if (n < 0) this.setFs('watch'); else mv.go(n);
      }
      if (now - this.fsAt > 9) this.setFs('watch');
    } else if (this.fs === 'watch') {
      this.crouch = d > 10 && p.crouchy > 0.45;
      this.sX = this.sZ = 0;
      if (f.time < 240 && f.med > 0 && !f.healEnd && lost > (short ? 1 : 2) && w.use(f, 'med')) { if (this.findCover(c)) { this.setFs('cover'); } return; }
      if (f.healEnd) return;
      if (now - this.fsAt > 1.2 + p.patience * 3) this.forget(c);
    }
  }
  private forget(c: Contact) {
    c.known = false; c.aware = 0.4; c.vis = false; c.track = 0;
    this.tgt = null; this.calmAt = this.w.now; this.crouch = false; this.mv.stop(); this.g = 'none';
    this.din.x = c.x; this.din.z = c.z; this.din.t = this.w.now; this.din.by = c.id;
  }
  private setFs(s: Fight) {
    this.fs = s; this.fsAt = this.w.now; this.strafeAt = 0;
    if (s === 'duel' || s === 'watch') { this.mv.stop(); this.crouch = false; }
    if (s === 'push') this.mv.stop();
  }

  /** Pick the next bit of footwork. */
  private newStrafe(c: Contact, d: number, cls: keyof typeof IDEAL) {
    const { f, p, nav, r } = this, m = f.m, now = this.w.now;
    const ideal = IDEAL[cls], ux = (c.x - m.x) / (d || 1), uz = (c.z - m.z) / (d || 1);
    this.strafeAt = now + 0.35 + r() * (d < 15 ? 0.6 : 1.1);
    this.crouch = d > 11 && r() < 0.08 + p.crouchy * 0.42;
    this.hop = d < 16 && !this.crouch && r() < p.skill * 0.22;
    let fw = d > ideal * 1.5 ? 0.9 : d > ideal * 1.15 ? 0.45 : d < ideal * 0.5 && d < 9 && cls !== 'smg' && cls !== 'shotgun' ? -0.7 : (r() - 0.5) * 0.5;
    if (this.flow > 25 && d > 5) fw = Math.min(0.9, fw + 0.35); // press on
    else if (this.loss > 0.25 && d < 30 && cls !== 'shotgun') fw = Math.min(fw, -0.3);
    if (d > ideal * 1.5 && r() < (cls === 'shotgun' ? 0 : 0.35)) fw = 0.1;
    if (d > 34 && fw < 0.8 && r() < 0.5) { this.sX = this.sZ = 0; return; } // plant the feet for a long shot
    if (r() < lerp(0.42, 0.06, p.skill)) { this.sX = ux * fw * 0.6; this.sZ = uz * fw * 0.6; if (Math.abs(fw) < 0.4) { this.sX = this.sZ = 0; } return; }
    let n = nav.at(m.x, m.y, m.z);
    if (n < 0) n = nav.nearest(m.x, m.y, m.z, 0.8, false);
    if (r() < 0.68) this.sideDir = -this.sideDir;
    for (let k = 0; k < 2; k++) {
      const s = this.sideDir, x = ux * fw - uz * s, z = uz * fw + ux * s, l = Math.hypot(x, z) || 1; // two bodies on one spot
      if (n < 0 || nav.reach(n, x, z, 1.8) >= 1.7) { this.sX = x / l; this.sZ = z / l; return; }
      this.sideDir = -this.sideDir;
    }
    if (Math.abs(fw) > 0.3 && n >= 0 && nav.reach(n, ux * fw, uz * fw, 1.6) >= 1.5) { this.sX = ux * Math.sign(fw); this.sZ = uz * Math.sign(fw); } else this.sX = this.sZ = 0;
  }

  /** Stop or turn before the footwork runs into something. */
  private mindWalls() {
    if (!this.sX && !this.sZ) return;
    const { nav } = this, m = this.f.m;
    let n = nav.at(m.x, m.y, m.z);
    if (n < 0) n = nav.nearest(m.x, m.y, m.z, 0.8, false);
    if (n < 0 || nav.reach(n, this.sX, this.sZ, 1.3) >= 1.25) return;
    if (nav.reach(n, -this.sX, -this.sZ, 1.6) >= 1.5) { this.sX = -this.sX; this.sZ = -this.sZ; this.sideDir = -this.sideDir; } else this.sX = this.sZ = 0;
  }

  // three best cover candidates
  private cn = new Int32Array(3); private cs = new Float32Array(3); private cl = new Uint8Array(3);
  /** Look for the nearest solid thing to put between us and the threat. */
  private findCover(c: Contact): boolean {
    const { f, nav, w, h } = this, m = f.m, col = w.map.col;
    if (h.rays <= -4) return false;
    const { cn, cs, cl } = this;
    cs.fill(1e9);
    const tx = c.x, tz = c.z;
    const offer = (x: number, z: number, top: number) => {
      const d = Math.hypot(x - m.x, z - m.z);
      if (d > 13) return;
      const s = d + (top < m.y + 1.75 ? 1.5 : 0) + (Math.hypot(x - tx, z - tz) < c.dist - 3 ? 5 : 0) + (Math.hypot(x - tx, z - tz) < 6 ? 6 : 0);
      if (s >= cs[2]) return;
      const n = nav.at(x, m.y, z, 1.2);
      if (n < 0 || !nav.ok(n)) return;
      let k = 2;
      while (k > 0 && cs[k - 1] > s) { cs[k] = cs[k - 1]; cn[k] = cn[k - 1]; cl[k] = cl[k - 1]; k--; }
      cs[k] = s; cn[k] = n; cl[k] = top < m.y + 1.75 ? 1 : 0;
    };
    col.near(m.x, m.z, 12, (o) => {
      if (o.soft) return;
      const top = o.y + o.hy, bot = o.y - o.hy;
      if (top < m.y + 1.2 || bot > m.y + 0.5) return;
      let px = o.x, pz = o.z, sup: number;
      if (o.t === 'cyl') { if (o.hx < 0.28) return; sup = o.hx; }
      else {
        if (Math.max(o.hx, o.hz) < 0.35) return;
        const co = Math.cos(o.rot), si = Math.sin(o.rot), dx = m.x - o.x, dz = m.z - o.z;
        const ax = Math.max(0, o.hx - 0.7), az = Math.max(0, o.hz - 0.7);
        const lx = clamp(dx * co - dz * si, -ax, ax), lz = clamp(dx * si + dz * co, -az, az);
        px = o.x + lx * co + lz * si; pz = o.z - lx * si + lz * co;
        const ux = px - tx, uz = pz - tz, l = Math.hypot(ux, uz) || 1;
        const vx = Math.abs((ux * co - uz * si) / l), vz = Math.abs((ux * si + uz * co) / l);
        sup = Math.min((o.hx - Math.abs(lx)) / (vx || 1e-6), (o.hz - Math.abs(lz)) / (vz || 1e-6));
        if (sup > 3.5) { // too wide to get behind: go round one of its corners
          const ex = tx - o.x, ez = tz - o.z, ax2 = ex * co - ez * si, az2 = ex * si + ez * co;
          for (let k = 0; k < 8; k++) {
            const sx = k & 1 ? 1 : -1, sz = k & 2 ? 1 : -1, side = k & 4;
            if (side ? az2 * sz > o.hz - 0.3 : ax2 * sx > o.hx - 0.3) continue; // he stands on that side
            const qx = side ? sx * (o.hx - 0.7) : sx * (o.hx + 0.6), qz = side ? sz * (o.hz + 0.6) : sz * (o.hz - 0.7);
            offer(o.x + qx * co + qz * si, o.z - qx * si + qz * co, top);
          }
          return;
        }
      }
      const ux = px - tx, uz = pz - tz, l = Math.hypot(ux, uz) || 1;
      offer(px + (ux / l) * (sup + 0.6), pz + (uz / l) * (sup + 0.6), top);
    });
    for (let k = 0; k < 3 && cs[k] < 1e8; k++) {
      const n = cn[k];
      h.rays--; aiStats.rays++;
      if (col.clear(tx, c.y + EYE_STAND, tz, nav.x(n), nav.y(n) + 0.95, nav.z(n))) continue;
      this.coverLow = cl[k] === 1;
      this.mv.go(n);
      return true;
    }
    return false;
  }
  private runAway(c: Contact): boolean {
    const { f, h, r } = this, m = f.m;
    let best: Spot | null = null, bs = -1e9;
    const look = (s: Spot, d: number) => { const t = Math.hypot(s.x - c.x, s.z - c.z), q = (t - d) * 1.5 - d * 0.5; if (t > d && q > bs) { bs = q; best = s; } };
    h.places.loot.draw(r, m.x, m.z, 10, 70, 7, look);
    h.places.marks.draw(r, m.x, m.z, 10, 70, 7, look);
    if (!best) return false;
    this.coverLow = false;
    this.mv.go((best as Spot).node);
    return true;
  }

  // ---- grenades
  private solve(dx: number, dy: number, dz: number, vmax: number): number {
    const d = Math.hypot(dx, dz);
    for (let t = 0.55; t < 2.05; t += 0.1) {
      const vh = d / t, vy = dy / t + 0.5 * NADE_G * t;
      if (vh * vh + vy * vy < vmax * vmax) return t;
    }
    return 0;
  }
  private tryFrag(c: Contact, d: number, lost: number) {
    const { f, w, p, r } = this, now = w.now;
    if (f.frag <= 0 || this.nade || now < this.nadeAt || lost > 4 || lost < 0.5 || d < 8.5 || d > 19) return;
    this.nadeAt = now + 1.4;
    if (r() > 0.2 + p.aggro * 0.4 + p.skill * 0.2) return;
    const m = f.m, err = lerp(2.4, 0.7, p.skill), k = Math.max(0.3, (d - 1.8) / d); // land short, it rolls
    const dx = (c.x - m.x) * k + (r() - 0.5) * err, dz = (c.z - m.z) * k + (r() - 0.5) * err, dy = c.y - (m.y + EYE_STAND) + 0.1;
    const t = this.solve(dx, dy, dz, NADE_SPEED - 0.2);
    if (!t) return;
    const vx = dx / t, vz = dz / t, vy = dy / t + 0.5 * NADE_G * t;
    // the arc must clear whatever is right in front of us and the lip of the cover
    const col = w.map.col, y0 = m.y + EYE_STAND;
    let px = m.x, py = y0, pz = m.z;
    for (let q = 1; q <= 4; q++) {
      const s = (t * q) / 5, x = m.x + vx * s, y = y0 + vy * s - 0.5 * NADE_G * s * s, z = m.z + vz * s;
      if (!col.clear(px, py, pz, x, y, z)) return;
      px = x; py = y; pz = z;
    }
    this.nade = { vx, vy, vz, yaw: yawTo(dx, dz), kind: 'frag' };
    this.strafeAt = now + 0.5; this.sX = this.sZ = 0; this.standUntil = now + 0.35;
  }
  private throwSmoke(c: Contact) {
    const { f, w } = this, m = f.m, d = c.dist || 1, now = w.now;
    if (now < this.nadeAt) return;
    this.nadeAt = now + 6;
    const dx = ((c.x - m.x) / d) * 4, dz = ((c.z - m.z) / d) * 4;
    if (w.throwNade(f, 'smoke', dx / 0.7, 2.5, dz / 0.7)) aiStats.smokes++;
  }

  // =============================================================== weapons, medicine, shop
  private kit() {
    const { f, w, p, r } = this, now = w.now, c = this.tgt;
    if (f.healEnd) return;
    const g = f.guns[f.active], d = c ? c.dist : 32, calm = !c && now - f.hurtAt > 2.5;
    // the right gun for the distance, but no juggling in the middle of a duel
    if (now > this.equipAt) {
      const s = bestSlot(f, d);
      if (s !== f.active) {
        const empty = !g || g.mag <= 0;
        if ((!c || empty || now - this.fsAt < 0.4 || !c.vis) && !(f.reloadEnd && !c)) {
          if (!empty || !c || d < 26 || f.ammo[WEAPONS[g!.w].ammo] <= 0) { w.equip(f, s); this.equipAt = now + 1.6; return; }
        }
      }
    }
    if (g && !f.reloadEnd) {
      const wd = WEAPONS[g.w], have = f.ammo[wd.ammo];
      if (have > 0) {
        const quiet = !c || (!c.vis && now - c.seenAt > 1);
        if (g.mag <= 0 || (quiet && g.mag < wd.mag * (calm ? 0.8 : 0.45))) { if (w.reload(f) && c) this.burst = 0; }
      }
    }
    if (calm && f.time < 240 && f.med > 0 && now - this.calmAt > 0.5 && !f.reloadEnd && !f.ride) {
      if (w.use(f, 'med')) { this.standUntil = now + MED_TIME; this.crouch = true; return; }
    }
    if (f.adren > 0 && f.time < 22 && f.adrenUntil < now) w.use(f, 'adren'); // the clock stands still for a while
    if (c && f.adren > 0 && (p.skill > 0.45 || f.time > 700) && c.vis && d < 30 && r() < (f.time > 700 ? 0.15 : 0.03)) w.use(f, 'adren');

    // ---- shop: people stop for a second or two to use the menu
    if (this.buyId) {
      if (now >= this.buyDone) { if (w.buy(f, this.buyId) && this.buyId === 'pulse') this.pulsed = now; this.clock = f.time; this.buyId = null; this.shopAt = now + (f.time > 900 ? 1 + r() * 2 : 1.5 + r() * 5); }
      return;
    }
    if (now < this.shopAt) return;
    const emergency = c !== null && gunScore(f, f.active, d) <= 0 && gunScore(f, 2, d) <= 0;
    if (!calm && !emergency) return;
    this.shopAt = now + (f.time > 900 ? 1 + r() * 2 : 2 + r() * 4);
    const id = emergency ? (f.time > 32 ? 'ammo' : null) : wantBuy(f, p, r(), now - this.touchAt > this.gunWait);
    if (!id || (id === 'pulse' && now - this.pulsed < 9)) return; // no second pulse while one still runs
    this.buyId = id; this.buyDone = now + (emergency ? 0.6 : 0.9 + r() * 1.2);
    if (!emergency && r() < 0.6) this.standUntil = this.buyDone + 0.2;
  }

  // =============================================================== peace
  private setGoal(g: Goal, id: number, node: number, x: number, z: number, secs: number): boolean {
    if (node < 0) return false;
    this.g = g; this.gid = id; this.gx = x; this.gz = z; this.gUntil = this.w.now + secs; this.gArr = 0; this.gStay = 0;
    this.peer.goalKind = g; this.peer.goalId = id; this.peer.x = x; this.peer.z = z;
    this.lookItem = false; this.crouch = false;
    // people run across open land but mostly jog between houses
    const dx = x - this.f.m.x, dz = z - this.f.m.z, d = Math.hypot(dx, dz);
    if (d > 8) { this.wayX = this.wayX * 0.5 + (dx / d) * 0.5; this.wayZ = this.wayZ * 0.5 + (dz / d) * 0.5; }
    this.hurry = d > 45 || g === 'hunt' || g === 'king' || g === 'drop' || this.r() < 0.25 + 0.5 * Math.min(1, this.h.heat);
    this.mv.go(node);
    return true;
  }
  private drop() { this.g = 'none'; this.peer.goalKind = ''; this.peer.goalId = 0; this.lookItem = false; this.crouch = false; this.mv.stop(); }

  private calm() {
    const { f, w, h, mv, r, p } = this, now = w.now, m = f.m;
    if (mv.failed) { if (this.g === 'item') { this.skip.push(this.gid); if (this.skip.length > 8) this.skip.shift(); } else if (this.g === 'booth') this.noBooth.push(this.gid); this.drop(); }
    if (this.g !== 'none' && now > this.gUntil) this.drop();
    if (f.time < BOOTH_BELOW - 3 && this.g !== 'booth' && now > this.boothAt) { this.boothAt = now + 0.8 + r() * 0.6; if (this.recharge()) return; }
    if (this.g !== 'none' && this.g !== 'item' && this.g !== 'rift' && this.g !== 'booth') {
      // something good on the way
      if (r() < 0.3) { const it = this.bestItem(this.g === 'drop' ? 9 : 26, 1.15); if (it) { this.goItem(it); return; } }
      if (this.g !== 'drop' && r() < 0.05) { const s = this.event(); if (s) return; }
    }
    // somebody we would rather not meet: turn the other way
    if (this.g !== 'none' && this.g !== 'hunt' && this.g !== 'king' && now > this.shunAt) for (const c of this.cons.values()) if (c.known && c.vis && !c.will && c.dist < 45) {
      const ahead = (this.gx - m.x) * (c.x - m.x) + (this.gz - m.z) * (c.z - m.z) > 0;
      this.shunAt = now + 5;
      if ((ahead || c.dist < 18) && Math.hypot(this.gx - c.x, this.gz - c.z) < 32 && this.leave(c)) return;
      if (r() < 0.5) { this.alertYaw = yawTo(c.x - m.x, c.z - m.z); this.alertUntil = now + 0.7; }
      break;
    }
    if (this.g === 'none') { this.choose(); return; }
    const at = mv.arrived;
    if (at && !this.gArr) { this.gArr = now; this.gStay = (0.7 + r() * 2) * (1 + this.h.shy * 2.2); }
    if (!at && mv.left > 9 && this.nav.open(m.x, m.y, m.z) && r() < 0.012 + p.aggro * 0.02) this.sprintHop = now + 0.3; // people hop when they run
    switch (this.g) {
      case 'item': {
        const it = w.items.get(this.gid);
        if (!it) { this.drop(); return; }
        const d = Math.hypot(it.x - m.x, it.z - m.z);
        if (d < PICK_RANGE - 0.4 && Math.abs(it.y - m.y) < 2) {
          this.lookItem = true;
          if (!this.pickAt) { this.pickAt = now + 0.2 + r() * 0.45; break; }
          if (now < this.pickAt) break;
          this.pickAt = 0;
          if (it.kind[0] === 'w' && f.guns[0] && f.guns[1]) { const s = swapSlot(f, +it.kind[1]); if (f.active !== s) { w.equip(f, s); break; } }
          if (!w.pick(f, it.id)) { this.skip.push(it.id); if (this.skip.length > 8) this.skip.shift(); }
          this.standUntil = now + 0.15 + r() * 0.3;
          this.drop();
        } else { this.pickAt = 0; if (at) { this.skip.push(it.id); this.drop(); } }
        break;
      }
      case 'drop': {
        const d = w.drops.get(this.gid);
        if (!d) { this.drop(); return; }
        if (d.opened) { const it = this.bestItem(12, 0.6); if (it) this.goItem(it); else this.drop(); return; }
        if (at && d.landed) {
          this.lookItem = true;
          if (now - this.gArr > 0.7) { w.openDrop(f, d.id); this.gArr = now; }
        } else if (at) this.crouch = true;
        break;
      }
      case 'rift': {
        const q = w.rift;
        if (!q || q.x !== this.gx) { this.drop(); return; }
        if (at && now - this.gArr > this.gStay) {
          // keep moving inside the ring
          this.gStay = 2 + r() * 5;
          const n = this.around(q.x, q.y, q.z, 3, RIFT_RADIUS - 3);
          if (n >= 0) { mv.go(n); this.gArr = 0; }
          this.crouch = r() < p.crouchy * 0.5;
        }
        break;
      }
      case 'hold':
        if (at) {
          this.crouch = p.crouchy > 0.4;
          if (now - this.gArr > 7 + p.patience * 24 * (1 + this.h.shy)) this.drop();
        }
        break;
      case 'spot':
        if (at && now - this.gArr > this.gStay) this.drop();
        break;
      case 'meet': {
        const o = w.fighters.get(this.gid);
        if (!o || !o.alive) { this.drop(); return; }
        if (at && now === this.gArr) this.holdYaw = yawTo(o.m.x - m.x, o.m.z - m.z) + (r() - 0.5) * 1.6; // looks about, roughly the right way
        if (at && now - this.gArr > this.gStay) this.drop();
        break;
      }
      case 'hunt': case 'king': {
        const o = w.fighters.get(this.gid);
        if (!o || !o.alive) { this.drop(); return; }
        if (this.g === 'king' && w.king !== this.gid) { this.drop(); return; }
        if (at && now - this.gArr > this.gStay) { if (r() < 0.45) this.drop(); else this.track(o, this.g); }
        break;
      }
      case 'walk': if (at) this.drop(); break;
      case 'booth': {
        const b = w.booths[this.gid - 1];
        if (f.booth) break;
        if (f.time >= BOOTH_BELOW || (f.booths.get(b.id) ?? 0) >= BOOTH_GIVES - 1) { this.drop(); return; }
        if (mv.trip) { // now it is known how far it really is
          const late = mv.trip / 6.3 > f.time + (f.adren > 0 ? ADREN_TIME : 0);
          mv.trip = 0;
          if (late) { this.noBooth.push(b.id); this.boothAt = 0; this.drop(); return; }
        }
        if (!at) break;
        // a look over both shoulders before turning the back to the street, unless there is no time for that
        const t = now - this.gArr, look = f.time < 12 ? 0 : 0.6 + p.patience * 0.9, out = yawTo(m.x - b.x, m.z - b.z);
        if (t < look) { this.holdYaw = out + (t < look / 2 ? 1 : -1) * p.side * 1.1; break; }
        this.holdYaw = yawTo(b.x - m.x, b.z - m.z);
        if (t < look + 0.25) break;
        if (w.touch(f, b.id)) aiStats.plates++; else { this.noBooth.push(b.id); this.drop(); }
        break;
      }
      case 'lurk': {
        const b = w.booths[this.gid - 1];
        if (h.served(b.x, b.z, 25)) { this.drop(); this.tour(); return; } // somebody who plays is at it: leave him in peace
        if (at) {
          if (now === this.gArr) this.gStay = 10 + p.patience * 16;
          this.crouch = p.crouchy > 0.3;
          if (Math.abs(angDelta(this.holdYaw, yawTo(b.x - m.x, b.z - m.z))) > 0.6) this.holdYaw = yawTo(b.x - m.x, b.z - m.z);
          if (now - this.gArr > this.gStay) this.drop();
        }
        break;
      }
    }
  }
  private boothNode(b: Booth): number { return this.nav.nearest(b.x - Math.sin(b.yaw) * 1.1, b.y, b.z - Math.cos(b.yaw) * 1.1, 0.8); }
  /** Nearly out of time: to the closest booth that has not served it yet, if it can still get there. */
  private recharge(): boolean {
    const { f, w, h, p } = this, m = f.m, q = w.rift;
    if (!w.booths.length || (f.med > 0 && f.time > 10)) return false;
    if (this.g === 'rift' && q && w.now >= q.opensAt && Math.hypot(q.x - m.x, q.z - m.z) < RIFT_RADIUS) return false; // that pays too
    const have = f.time + Math.max(0, f.adrenUntil - w.now) + (f.adren > 0 ? ADREN_TIME : 0);
    let best: Booth | null = null, bs = 1e9, trip = 0;
    for (const b of w.booths) {
      const d = Math.hypot(b.x - m.x, b.z - m.z), t = (d * 1.25) / 6.7 + 0.5; // from the first moment the plate gives more than the clock takes
      if (d > 280 || t > have || (f.booths.get(b.id) ?? 0) > BOOTH_GIVES - 10 || this.noBooth.includes(b.id)) continue;
      const s = d + h.heading('booth', b.id, f.id) * 35 + (h.served(b.x, b.z, 25) ? 60 : 0) + h.crowd(b.x, b.z, 22, f.id) * 12;
      if (s < bs) { bs = s; best = b; trip = t; }
    }
    if (!best) return false;
    // careful people go at once. The bold look for somebody to rob first, but not until it is too late for the booth
    if (p.aggro > 0.45 && hasPrimary(f) && f.time > trip + lerp(30, 9, (p.aggro - 0.45) / 0.55)) return false;
    if (this.setGoal('booth', best.id, this.boothNode(best), best.x, best.z, have + 6)) { this.hurry = true; return true; }
    this.noBooth.push(best.id);
    return false;
  }
  /** A place with a view of a booth, for a while. The hub lets one bot at a time do this, and not where people are. */
  private lurk(): boolean {
    const { f, w, h, r } = this, m = f.m, col = w.map.col;
    let b: Booth | null = null, bd = 140;
    for (const q of w.booths) { const d = Math.hypot(q.x - m.x, q.z - m.z) * (0.7 + r() * 0.6); if (d < bd && h.director.distance(q.x, q.z) > 45) { bd = d; b = q; } }
    if (!b) return false;
    const q = b, px = q.x - Math.sin(q.yaw) * 1.1, pz = q.z - Math.cos(q.yaw) * 1.1;
    let best: Spot | null = null, bs = 1e9;
    const look = (s: Spot, d: number) => { const e = Math.abs(d - 16) + r() * 6; if (e < bs && col.clear(s.x, s.y + EYE_CROUCH, s.z, px, q.y + 1.2, pz)) { bs = e; best = s; } };
    h.places.perches.draw(r, q.x, q.z, 9, 26, 2, look);
    h.places.marks.draw(r, q.x, q.z, 9, 26, 3, look);
    const s = best as Spot | null;
    if (!s || !this.setGoal('lurk', q.id, s.node, s.x, s.z, 60)) return false;
    aiStats.lurks++;
    return true;
  }
  /** Walk off to some other house, out of somebody's way. */
  private leave(c: Contact): boolean {
    const { f, h, r } = this, m = f.m;
    let best: Spot | null = null, bs = 0;
    const look = (s: Spot, d: number) => {
      const t = Math.hypot(s.x - c.x, s.z - c.z);
      if (t < 35 || t < d) return;
      const q = 60 + t - d * 1.3 - h.crowd(s.x, s.z, 40, f.id) * 40 - h.director.astray(s.x, s.z);
      if (q > bs) { bs = q; best = s; }
    };
    h.places.loot.draw(r, m.x, m.z, 0, 110, 6, look);
    h.places.marks.draw(r, m.x, m.z, 0, 110, 6, look);
    const s = best as Spot | null;
    return s !== null && this.setGoal('spot', 0, s.node, s.x, s.z, 90);
  }
  private around(x: number, y: number, z: number, r0: number, r1: number): number {
    for (let k = 0; k < 4; k++) {
      const a = this.r() * 6.283, d = r0 + this.r() * (r1 - r0), n = this.nav.nearest(x + Math.cos(a) * d, y, z + Math.sin(a) * d, 2.5);
      if (n >= 0) return n;
    }
    return this.nav.nearest(x, y, z, 5);
  }
  private bestItem(range: number, min: number) {
    const { f, w, p } = this, m = f.m;
    let best = null, bs = min;
    for (const it of w.items.values()) {
      const dx = it.x - m.x, dz = it.z - m.z, d2 = dx * dx + dz * dz;
      if (d2 > range * range) continue;
      const v = itemValue(f, it, p);
      if (v <= 0) continue;
      const s = v / (9 + Math.sqrt(d2) + Math.abs(it.y - m.y) * 3);
      if (s > bs && !this.skip.includes(it.id) && !this.h.heading('item', it.id, f.id) && (d2 < 100 || this.h.shy < 0.3 || this.h.crowd(it.x, it.z, 22, f.id) * this.h.shy < 0.3 + p.aggro * 0.4)) { bs = s; best = it; }
    }
    return best;
  }
  private goItem(it: { id: number; x: number; y: number; z: number }) {
    const n = this.nav.nearest(it.x, it.y, it.z, 2.2);
    this.pickAt = 0;
    if (n < 0 || this.nav.flags[n] & F_RAIL || !this.setGoal('item', it.id, n, it.x, it.z, 25)) { this.skip.push(it.id); if (this.skip.length > 8) this.skip.shift(); this.g = 'none'; }
  }
  /** Rift and airdrop pull people out of whatever they were doing. */
  private event(): boolean {
    const { f, w, p, h, r } = this, now = w.now, m = f.m;
    const need = clamp((260 - f.time) / 260, 0, 1), armed = hasPrimary(f) ? 1 : 0.35;
    for (const d of w.drops.values()) {
      if (d.opened) continue;
      const l = Math.hypot(d.x - m.x, d.z - m.z), crowd = h.heading('drop', d.id, f.id);
      if (l < 240 && crowd < 2 + h.heat * 2.5 && r() < (0.3 + p.aggro * 0.4 + p.greed * 0.3) * armed * (1.15 - l / 240) * (1 - crowd * 0.16)) return this.setGoal('drop', d.id, this.nav.nearest(d.x, d.y, d.z, 3), d.x, d.z, 75);
    }
    const q = w.rift;
    if (q && now > q.opensAt - 30 && now < q.closesAt - 18) {
      const l = Math.hypot(q.x - m.x, q.z - m.z), crowd = h.heading('rift', 1, f.id);
      if (l < 280 && crowd < 2 + h.heat * 4 && r() < (0.25 + need * 0.6 + p.greed * 0.25) * (0.5 + armed * 0.5) * (1.2 - l / 300) * (1 - crowd * 0.1)) return this.setGoal('rift', 1, this.around(q.x, q.y, q.z, 2, 11), q.x, q.z, q.closesAt - now + 1);
    }
    return false;
  }
  private track(o: Fighter, g: Goal): boolean {
    // people roughly know where others are: shots, map marks, dust. Close, never exact.
    const e = this.w.now - this.pulsed < 14 ? 3 : 5 + Math.hypot(o.m.x - this.f.m.x, o.m.z - this.f.m.z) * 0.12;
    let n = -1;
    if (this.f.time < 120) n = this.nav.nearest(o.m.x + Math.sin(o.yaw) * 7, o.m.y, o.m.z + Math.cos(o.yaw) * 7, 3); // from behind
    if (n < 0) n = this.around(o.m.x, o.m.y, o.m.z, 1, e);
    return this.setGoal(g, o.id, n, o.m.x, o.m.z, 40);
  }

  private choose() {
    const { f, w, p, h, r } = this, now = w.now, m = f.m;
    const armed = hasPrimary(f) && mags(f) > 0.6;
    const need = clamp((230 - f.time) / 200, 0, 1);
    const it = this.bestItem(armed ? 34 : 60, armed ? 0.8 : 0.35);
    if (it) { this.goItem(it); return; }
    if (this.event()) return;
    const quiet = now - this.calmAt < 3;
    // ---- shooting nearby: go and have a look
    if (armed && this.loss < 0.2 && now - this.din.t < 12 && r() < (0.2 + p.aggro * 0.5 + need * 0.4) * h.heat) {
      const o = w.fighters.get(this.din.by), d = Math.hypot(this.din.x - m.x, this.din.z - m.z);
      if (o && o.alive && !h.inGrace(o) && d < 130 && d > 6 && h.heading('hunt', o.id, f.id) < 2) {
        const n = this.nav.nearest(this.din.x, this.w.map.terrain.height(this.din.x, this.din.z), this.din.z, 5);
        this.din.t = -99;
        if (this.setGoal('hunt', o.id, n, this.din.x, this.din.z, 40)) return;
      }
    }
    // ---- the richest one
    const k = w.king !== f.id ? w.fighters.get(w.king) : undefined;
    if (armed && k && k.alive && !k.m.para && !h.inGrace(k) && h.heading('king', k.id, f.id) < (k.time > 1100 && k.bot ? 4 : 2) && r() < (p.aggro * 0.35 + need * 0.35) * clamp(k.time / 800, 0.3, 1.8) * (0.15 + h.heat * 0.85)) {
      if (this.track(k, 'king')) return;
    }
    // ---- somebody not too far away
    if (armed && this.loss < 0.2 && r() < (0.12 + p.aggro * 0.4 + need * 0.55 + (now - this.pulsed < 14 ? 0.6 : 0)) * h.heat) {
      let best: Fighter | null = null, bs = 1e9;
      for (const o of w.fighters.values()) {
        if (o === f || !o.alive || o.m.para || h.inGrace(o)) continue;
        const d = Math.hypot(o.m.x - m.x, o.m.z - m.z), s = d * (0.7 + r() * 0.8) - Math.min(90, o.time * 0.08) + h.heading('hunt', o.id, f.id) * 60 + (f.time < 120 ? h.crowd(o.m.x, o.m.z, 30, o.id) * 45 + clamp(0.4 - odds(f, o, 15), 0, 0.4) * 60 : 0); // the poor look for the lonely and the weak
        if (d < 150 && s < bs) { bs = s; best = o; }
      }
      if (best && this.track(best, 'hunt')) return;
    }
    // ---- wait where people short of time have to come: rarely, and one in the whole city
    if (armed && !quiet && p.aggro > 0.62 && f.time > 140 && r() < 0.1 && w.booths.length && h.mayLurk(f.id) && this.lurk()) return;
    // ---- hold a high place for a while
    if (armed && !quiet && r() < p.patience * (0.35 + 0.45 * h.shy) * (1 - need)) {
      let best: Spot | null = null, bd = 1e9;
      const near = (s: Spot, d: number) => { if (d < bd) { bd = d; best = s; } };
      // sit in a room and wait for somebody to walk in, or watch the street from a roof
      if (r() < 0.35) h.places.loot.draw(r, m.x, m.z, 0, 40, 2, (s, d) => { if (h.crowd(s.x, s.z, 15, f.id) < 0.3) near(s, d); });
      else h.places.perches.draw(r, m.x, m.z, 0, 70, 6, near);
      const s = best as Spot | null;
      if (s) { this.holdYaw = r() * 6.283; if (this.setGoal('hold', s.node, s.node, s.x, s.z, 80)) return; }
    }
    this.tour();
  }

  /** Go on to a house, a loot spot or a street corner near by, mostly the way it has been going. */
  private tour() {
    const { f, h, r, p } = this, m = f.m;
    let best: Spot | null = null, bs = 1e9;
    const look = (s: Spot, d: number) => {
      if (this.seenSpots.includes(s)) return;
      const on = ((s.x - m.x) * this.wayX + (s.z - m.z) * this.wayZ) / (d + 1);
      const q = d + Math.abs(s.y - m.y) * 2 + r() * 22 - on * 20 * (0.4 + p.roam) - s.tier * (5 + p.greed * 5) + h.crowd(s.x, s.z, 42, f.id) * 80 * h.shy * (1.3 - p.aggro * 0.6) + h.director.astray(s.x, s.z);
      if (q < bs) { bs = q; best = s; }
    };
    h.places.loot.draw(r, m.x, m.z, 3, 45 + p.roam * 40, 7, look);
    h.places.marks.draw(r, m.x, m.z, 16, 55 + p.roam * 60, 5, look);
    const s = best as Spot | null;
    if (s) {
      this.seenSpots.push(s); if (this.seenSpots.length > 12) this.seenSpots.shift();
      if (this.setGoal('spot', 0, s.node, s.x, s.z, 90)) return;
    }
    this.setGoal('walk', 0, this.around(m.x, m.y, m.z, 14, 40), m.x, m.z, 30);
  }

  // =============================================================== eyes and hands
  /** Swing the view towards a direction like a hand would: limited speed, momentum, a little overshoot. ff = how fast the target itself turns. */
  private spring(dt: number, yaw: number, pitch: number, om: number, z: number, max: number, ff = 0) {
    const f = this.f;
    this.vy = clamp(this.vy + (om * om * angDelta(f.yaw, yaw) - 2 * z * om * (this.vy - ff)) * dt, -max, max);
    this.vp = clamp(this.vp + (om * om * (pitch - f.pitch) - 2 * z * om * this.vp) * dt, -max * 0.7, max * 0.7);
    f.yaw += this.vy * dt;
    if (f.yaw > Math.PI) f.yaw -= Math.PI * 2; else if (f.yaw < -Math.PI) f.yaw += Math.PI * 2;
    f.pitch = clamp(f.pitch + this.vp * dt, -1.3, 1.3);
  }

  private view(dt: number, x: number, z: number) {
    const { f, w, p, r } = this, now = w.now, m = f.m, c = this.tgt;
    if (this.nade) {
      const n = this.nade;
      this.spring(dt, n.yaw, 0.35, p.spring, 0.9, p.turn * 1.2);
      if (Math.abs(angDelta(f.yaw, n.yaw)) < 0.3) { if (w.throwNade(f, n.kind, n.vx, n.vy, n.vz)) aiStats.frags++; this.nade = null; }
      return;
    }
    if (c && now >= c.readyAt - p.react * 0.45) {
      const ago = now - c.seenAt, o = w.fighters.get(c.id);
      const run = this.fs === 'flee' || (this.fs === 'cover' && this.mv.busy && (this.loss > 0.35 || !c.vis)) || (this.fs === 'push' && this.mv.busy && c.dist > 26 && ago > 1);
      if (o && !run) { this.aim(dt, c, o, ago < 0.4); return; }
    }
    if (c) c.track = Math.max(0, c.track - dt);
    // ---- not aiming: look where we go, glance around
    const moving = x * x + z * z > 0.04;
    if (now > this.glanceNext) {
      const big = r() < 0.22;
      this.glance = (r() - 0.5) * (big ? 2.6 : 0.9); this.glancePitch = (r() - 0.45) * 0.22;
      this.glanceUntil = now + 0.4 + r() * 0.8; this.glanceNext = now + 1.2 + r() * 3.2;
      if (!moving) this.holdYaw += (r() - 0.5) * 2.4;
    }
    let yaw = this.lookYaw, pitch = 0;
    if (now < this.alertUntil && !(c && this.fs === 'flee')) { yaw = this.alertYaw; pitch = 0.02; this.holdYaw = yaw; }
    else if (this.lookItem) { const dx = this.gx - m.x, dz = this.gz - m.z; if (dx * dx + dz * dz > 0.05) yaw = yawTo(dx, dz); pitch = -0.75; }
    else if (moving) { yaw = yawTo(x, z); if (now < this.glanceUntil && !c) { yaw += this.glance; pitch = this.glancePitch; } this.holdYaw = yaw; }
    else { yaw = this.holdYaw; pitch = this.glancePitch * 0.6; }
    if (this.buyId && now < this.standUntil) pitch -= 0.3;
    this.lookYaw = yaw;
    this.spring(dt, yaw, pitch, CALM, 0.95, 5.5);
  }

  private aim(dt: number, c: Contact, o: Fighter, live: boolean) {
    const { f, p, r } = this, m = f.m, now = this.w.now;
    const eye = m.y + (m.crouch ? EYE_CROUCH : EYE_STAND) - 0.12;
    // where we believe the target is: a touch behind a moving one
    const lag = live ? lerp(0.1, 0.0, p.skill) : 0;
    const sx = live ? o.m.x : c.x, sy = live ? o.m.y : c.y, sz = live ? o.m.z : c.z;
    const h = bodyHeight(o.m.crouch), ty = sy + (this.headshot && live ? h - 0.17 : h * 0.62);
    const dx = sx - (live ? o.m.vx * lag : 0) - m.x, dz = sz - (live ? o.m.vz * lag : 0) - m.z, dy = ty - eye;
    const d = Math.max(0.6, Math.hypot(dx, dz));
    if (live && now >= c.readyAt) c.track += dt; else c.track = Math.max(0, c.track - dt * 0.6);
    // tracking error: big at first, settles, grows with everything that makes shooting hard
    const turn = live ? ((o.m.vx - m.vx) * dz - (o.m.vz - m.vz) * dx) / (d * d) : 0, rel = Math.abs(turn);
    const own = Math.hypot(m.vx, m.vz) / 7, ready = f.guns[f.active], ads = d > 9 && ready !== null && !f.reloadEnd;
    let s = p.errMin + p.err0 * 0.55 * Math.exp(-c.track / p.settle);
    s *= this.easy(o) * (1 + Math.min(1.6, rel * lerp(1.1, 0.5, p.skill)) + own * 0.7) * (ads ? 0.85 : 1.1) * (now - f.hurtAt < 0.35 ? 1.15 : 1) * (m.crouch ? 0.85 : 1) * (m.grounded ? 1 : 1.5);
    const th = 2.6, q = s * Math.sqrt(2 * th * dt) * 2;
    this.ex += -this.ex * th * dt + q * (r() + r() + r() - 1.5);
    this.ey += -this.ey * th * dt + q * 0.7 * (r() + r() + r() - 1.5);
    const yaw = yawTo(dx, dz), pitch = Math.atan2(dy, d);
    this.spring(dt, yaw + this.ex, pitch + this.ey, p.spring, p.damp, p.turn, turn * lerp(0.72, 0.97, p.skill));
    // how far the sight really is from the body
    const ty2 = Math.atan2(sy + h * 0.55 - eye, d);
    this.off = live ? Math.hypot(angDelta(f.yaw, yawTo(sx - m.x, sz - m.z)), Math.max(0, Math.abs(f.pitch - ty2) - 0.6 / d)) : 9;
    f.ads = ads && (live || now - c.seenAt < 3) && !this.mv.busy && Math.abs(angDelta(f.yaw, yaw)) < 0.5;
  }

  private shooting() {
    const { f, w, p, r } = this, now = w.now, c = this.tgt;
    if (!c || this.nade || f.reloadEnd || f.healEnd) return;
    const g = f.guns[f.active];
    if (!g || g.mag <= 0 || now < c.readyAt || now - c.seenAt > 0.35 || now < this.pauseUntil || now < f.nextShot) return;
    if (this.fs === 'flee' || (this.fs === 'cover' && this.mv.busy && c.dist > 12)) return;
    const wd = WEAPONS[g.w], d = Math.max(1, c.dist), body = 0.38 / d;
    if (d > REACH[wd.cls] * 1.35) return;
    let tol = Math.max(body * 1.5, lerp(0.06, 0.018, p.skill));
    if (wd.cls === 'shotgun') tol = Math.max(tol, 0.07);
    if (wd.cls === 'sniper' || wd.cls === 'dmr') { tol = body * lerp(2.4, 1.1, p.skill); if (c.track < lerp(0.9, 0.35, p.skill)) return; }
    if (this.off > tol) return;
    const cp = Math.cos(f.pitch);
    if (!w.fire(f, -Math.sin(f.yaw) * cp, Math.sin(f.pitch), -Math.cos(f.yaw) * cp)) return;
    // recoil: the muzzle climbs, better hands pull it back sooner
    const kick = lerp(0.75, 0.3, p.skill);
    f.pitch += wd.recoilV * kick; this.vy += (r() - 0.5) * wd.recoilH * 14 * kick;
    if (!wd.auto) {
      const gap = wd.cls === 'pistol' ? lerp(0.34, 0.2, p.skill) : wd.cls === 'dmr' ? lerp(0.75, 0.42, p.skill) : wd.cls === 'sniper' ? 0.25 : 0.12;
      this.pauseUntil = now + gap * (0.85 + r() * 0.5) * (d > 25 ? 1.3 : 1);
      this.headshot = r() < p.head;
      return;
    }
    if (this.burst <= 0) { this.burst = d < 13 ? 12 + Math.floor(r() * 18) : d < 35 ? 4 + Math.floor(r() * 7) : 2 + Math.floor(r() * 4); this.headshot = r() < p.head; }
    if (--this.burst <= 0) this.pauseUntil = now + (d < 13 ? 0.1 : d < 35 ? 0.22 : 0.4) * (0.7 + r()) * lerp(1.5, 0.8, p.skill);
  }

  // =============================================================== air and water
  private glide(dt: number) {
    const { f, r } = this, m = f.m, i = f.input;
    const ground = Math.max(0, this.w.map.terrain.height(m.x, m.z)), t = (m.y - ground) / 8.5;
    if (!this.landSet) { this.landSet = true; this.chooseLanding(t); }
    const dx = this.landX - m.x, dz = this.landZ - m.z, d = Math.hypot(dx, dz);
    if (this.w.now > this.glanceNext) { this.glance = d > 25 ? (r() - 0.5) * 0.5 : (r() - 0.5) * 2; this.glanceNext = this.w.now + 1 + r() * 2; }
    const yaw = d > 4 ? yawTo(dx, dz) + this.glance : f.yaw + this.glance * 0.2;
    this.spring(dt, yaw, d > 25 ? -0.35 : -0.6, 3.5, 0.95, 2.2);
    const k = clamp(d / 14 - (Math.hypot(m.vx, m.vz) > 9 && d < 12 ? 0.4 : 0), 0, 1), x = d > 0.5 ? (dx / d) * k : 0, z = d > 0.5 ? (dz / d) * k : 0;
    const sn = Math.sin(f.yaw), cs = Math.cos(f.yaw);
    i.mx = x * cs - z * sn; i.mz = -x * sn - z * cs; i.yaw = f.yaw;
    this.lookYaw = this.holdYaw = f.yaw;
  }
  private chooseLanding(t: number) {
    const { h, r } = this, m = this.f.m, l = h.director.landing(m.x, m.z) ?? h.director.touchdown(h.director.landingNear(m.x, m.z, 0, Math.max(12, t * 11), r));
    this.landX = l.x + (r() - 0.5) * 1.5; this.landZ = l.z + (r() - 0.5) * 1.5;
  }
  private shore = -1; private shoreAt = 0;
  private wetAt = 0; private wetX = 0; private wetZ = 0; private wetTurn = 0;
  private swimTo(): number {
    const m = this.f.m, now = this.w.now;
    if (now > this.shoreAt) { this.shoreAt = now + 2; this.shore = this.nav.nearest(m.x, 0, m.z, 60); }
    return this.shore;
  }
}
