/**
 * The authoritative world. No Node or browser APIs: the same class runs inside the Vercel function,
 * the standalone Node server and the offline web worker.
 */
import {
  AIRDROP_EVERY, AIRDROP_FALL, AIRDROP_TIME, AUTO_PICK_RANGE, DT, EYE_CROUCH, EYE_STAND, GHOST_SEC, HEADSHOT_BONUS, HISTORY_SEC,
  MAP_HX, MAP_HZ, MAX_HUMANS, MIN_AFTER_BUY, NEAR_RANGE, PARA_FALL, PARA_START_Y, PICK_RANGE, PROTOCOL,
  RESPAWN_DELAY, RIFT_ACTIVE, RIFT_GAP, RIFT_PAY, RIFT_RADIUS, SPAWN_PROTECT, SPEED_PARA, SPEED_SPRINT, SPEED_SWIM, START_TIME, STAND_H, SWIM_DEPTH,
  TARGET_POP, TICK_HZ, WATER_Y, drainRate,
} from '../shared/constants';
import {
  ADREN_SPEED, ADREN_TIME, AMMO_CAP, AMMO_START, MAGS_BOUGHT, MAGS_BOX, MAGS_FOUND, hitSeconds, ARMOR_ABSORB, CAP, HELMET_MUL, MED_SEC, MED_TIME, NADE_DMG, NADE_FUSE, NADE_RADIUS, PULSE_TIME,
  SHOP, SMOKE_RADIUS, SMOKE_TIME, VEST_ARMOR, WEAPONS, damageAt, type LootKind, type WeaponId,
} from '../shared/items';
import { AREAS, MAP_NAME, getMap, type GameMap } from '../shared/map';
import { clamp, lerp, mulberry32, pick, range, type Rng } from '../shared/math';
import { NADE_SPEED, stepNade, type NadeState } from '../shared/nade';
import { bodyHeight, bodyHit, newMove, rayBody, stepMove, type MoveInput } from '../shared/physics';
import {
  F, MSG_DRIVE, MSG_INPUT, MSG_SHOT, SnapWriter, decodeDrive, decodeInput, decodeShot, packItems, pelletDirs, spreadDir,
  type C2S, type DeathReason, type DropRow, type Fell, type KillWith, type InvMsg, type ItemRow, type RiftRow, type S2C,
} from '../shared/protocol';
import { FEW } from '../shared/room';
import { SKIN_COUNT } from '../shared/skins';
import { RIDE_GUNS } from '../shared/vehicle';
import { SMOKE_FUSE, holyNade } from '../shared/holy-nade';
import { metroDist, trainDamage } from '../shared/map/dhaka/train-path';
import { holyAt, holyOut, holyRay, holyShot } from '../shared/map/dhaka/holy';
import { BOOTH_BELOW, BOOTH_GIVES, BOOTH_REACH, BOOTH_SEC, boothAt, type Booth } from '../shared/booths';
import type { BotWorld, Brain, Drop, Fighter, Gun, Item, Noise, Rift } from './api';
import { directorFor } from './ai/director';
import { createBrain } from './bots';
import { Fleet, type Veh } from './fleet';
import { botName } from './names';

const HIST = Math.ceil(HISTORY_SEC * TICK_HZ) + 1;
/** How long a signed ticket, or the saved state of somebody whose body has already left, can still be used. */
const KEEP_SEC = 45;
/** Leaving this soon after being hit leaves the body behind, so that quitting never robs the attacker. */
const FIGHT_SEC = 10;
const FLOAT_Y = WATER_Y - SWIM_DEPTH;
const STILL: MoveInput = { mx: 0, mz: 0, yaw: 0, jump: false, crouch: false, sprint: false, ads: false, speedMul: 1 };
const newSid = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => (b % 36).toString(36)).join('');
/** Client JSON is only typed on paper: an object here would throw as soon as it is used as a number. */
const FIGHT_MEMORY = 20; // seconds without a hit after which a fight is over and its tally starts anew
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** How far from the middle people and drops come down. */
const DROP_X = MAP_NAME === 'city' ? MAP_HX - 20 : 150, DROP_Z = MAP_NAME === 'city' ? MAP_HZ - 20 : 150;
/** Seconds a player who was killed while he was away can still be told about it. */
const FELL_SEC = 600;
/** Seconds somebody may wait for his friends in the lobby of a room. */
const ROOM_WAIT = 600;

export interface Ent extends Fighter {
  brain: Brain | null;
  conn: Conn | null;
  sid: string;
  ghostAt: number; // world time to remove an unattended body, 0 = attended
  hx: Float32Array; hy: Float32Array; hz: Float32Array; hc: Uint8Array; // position history ring
  sprint: boolean;
  spreadHeat: number;
  pulseUntil: number;
  best: number;
  lastInput: number; // any sign of life from the player
  movedAt: number; // last movement packet
  bank: number; bankAt: number; // metres he may still move; fills at the legal speed
  airSince: number; airN: number; airTop: number; // since when and for how many packets he is off the ground, and the height he left from
  wetAt: number; // the last thing that carried him was water, since then; 0 = ground
  diveEnd: number; // a fall into the sea carries him under until then
  fixAt: number;
  paraSince: number; paraMax: number; // seconds the canopy may stay open
  lastSeq: number;
  dirty: boolean; // inventory changed
  robbed: Map<number, { s: number; at: number }>; // seconds each attacker took from him in this fight
  spill: number; // seconds he lost to nobody in this fight
  boothX: number; boothZ: number; // where he stood when he touched it
  errand: { v: number; until: number } | null; // a bot on its way to a vehicle
}
/** Everything a player takes along when his body has to be made again, here or on another server. */
interface Pack {
  n: string; k: number; t: number; g: Ent['guns']; a: Ent['active']; m: Ent['ammo']; r: number; v: number; l: boolean;
  i: [med: number, frag: number, smoke: number, adren: number]; c: [number, number][]; q: number; b: number; o: number; p: [number, number, number]; y: number; z: boolean;
}
interface Ticket extends Pack { V: 3; e: number; s: string; u: string; R?: string } // expiry in wall ms, session, world that signed it, room
interface Nade extends NadeState { id: number; kind: 'frag' | 'smoke'; by: number; boom: number }

export interface WorldOpts {
  seed: number;
  /** Signs and checks the portable player ticket used when a reconnect lands on another server instance. */
  sign?: (body: string) => string;
  /** Wall clock in ms. */
  wall?: () => number;
  /** Seconds after which this transport will be cut; clients re-dial before that. 0 = never. */
  maxAge?: number;
  /** Fighters driven by the computer. Default true; tools and tests may do without. */
  bots?: boolean;
  /** Vehicles. Default true (there are none on the island). */
  vehicles?: boolean;
  /** Void tickets, shared by all worlds of one process. */
  spent?: Map<string, number>;
  /** The code of a private room. Lives never cross between rooms, or between a room and the open match. */
  room?: string;
  /** Other server instances may have opened the same room. */
  many?: boolean;
}
/** Returns false when a picture was not sent after all. */
type Send = (d: string | Uint8Array) => boolean | void;

/** One client connection. */
export class Conn {
  ent: Ent | null = null;
  sid = '';
  out: S2C[] = [];
  /** Where this client is looking from while it has no body. */
  vx = 0; vz = 0;
  scoped = false;
  alive = true;
  canSpawnAt = 0;
  /** Set once another socket has taken over this session. */
  closeAt = 0;
  /** A drop asked for during the short wait after a death; it runs as soon as the wait is over. */
  wantSpawn: Extract<C2S, { t: 'spawn' }> | null = null;
  /** World time since when there is no body to play with. */
  since = 0;
  hello = false;
  /** Actions he may still send; refills with time. */
  tokens = 20; tokensAt = 0;
  /** Send only every n-th snapshot: his link cannot carry them all. */
  thin = 1; snaps = 0;
  /** Has said something after the welcome, so that has arrived. */
  spoke = false;
  /** World times of the pictures he has not confirmed, no more of them until, and the line's own delay (s). */
  onWay: number[] = []; holdTill = 0; delay = 0.3; fresh = false;
  /** Pings in a row without a queue, and how many it takes to try more pictures again. */
  calm = 0; need = 3;
  /** Rooms: his name before he has landed, whether he ever has, and the list of friends he was last told. */
  name = 'Player'; landed = false; told = '';
  constructor(readonly w: World, readonly send: Send, readonly closeFn: () => void) {}
  push(m: S2C) { this.out.push(m); }
  receive(d: string | Uint8Array) { if (this.alive) this.w.onMessage(this, d); }
  close() { this.w.onClose(this); }
}

const LOOT: Record<1 | 2 | 3, [LootKind, number, number][]> = {
  1: [['ammo', 1, 27], ['med', 1, 15], ['w2', 32, 14], ['w3', 6, 11], ['w4', 30, 6], ['vest1', 1, 11], ['helmet', 1, 8], ['frag', 1, 6], ['smoke', 1, 4], ['time', 20, 9], ['adren', 1, 3]],
  2: [['w4', 30, 17], ['w5', 12, 9], ['w3', 6, 7], ['w2', 32, 8], ['vest2', 1, 12], ['helmet', 1, 10], ['ammo', 1, 15], ['med', 1, 8], ['frag', 1, 6], ['adren', 1, 5], ['time', 35, 8]],
  3: [['ammo', 1, 8], ['w6', 5, 12], ['w7', 75, 11], ['w5', 12, 14], ['w4', 30, 10], ['vest3', 1, 14], ['adren', 1, 9], ['med', 1, 7], ['frag', 1, 8], ['time', 60, 15]],
};
function rollLoot(r: Rng, tier: 1 | 2 | 3): [LootKind, number] {
  const t = LOOT[tier];
  let s = 0;
  for (const e of t) s += e[2];
  let q = r() * s;
  for (const e of t) if ((q -= e[2]) <= 0) return [e[0], e[1]];
  return [t[0][0], t[0][1]];
}

export class World implements BotWorld {
  now = 1;
  tickN = 0;
  readonly map: GameMap;
  readonly fighters = new Map<number, Ent>();
  booths: readonly Booth[];
  readonly items = new Map<number, Item>();
  readonly drops = new Map<number, Drop>();
  readonly smokes: { x: number; y: number; z: number; until: number }[] = [];
  readonly noises: Noise[] = [];
  readonly conns = new Set<Conn>();
  rift: Rift | null = null;
  king = 0;
  readonly id: string;
  /** Counters for tests and the simulator. */
  readonly stats = { kills: 0, timeouts: 0, shots: 0, hits: 0, stolen: 0, bought: 0 };

  private rng: Rng;
  private nextEnt = 1;
  private freed = new Map<number, number>();
  private nextItem = 1;
  private nextThing = 1;
  private spots: { x: number; y: number; z: number; tier: 1 | 2 | 3; item: number; at: number }[] = [];
  private expiry = new Map<number, number>(); // item id -> time
  private laid = new Set<number>(); // guns put down in a swap: no spare magazine comes with those
  private away = new Map<string, { at: number; pack: Pack }>(); // session -> state of a player whose body left while he was gone
  private fell = new Map<string, Fell & { at: number }>(); // session -> how a player died while he was gone
  readonly rides: Fleet;
  private spent: Map<string, number>; // session -> wall ms; tickets issued up to then are void here
  private nades: Nade[] = [];
  private shots: { by: number; w: number; extra: boolean; kind: number; x: number; y: number; z: number; sx: number; sz: number }[] = [];
  private nextBotAt = 0;
  private nextDropAt = 0;
  private writer = new SnapWriter();
  private wall: () => number;

  constructor(private o: WorldOpts) {
    this.rng = mulberry32(o.seed);
    this.wall = o.wall ?? (() => Date.now());
    this.spent = o.spent ?? new Map();
    this.map = getMap(); this.booths = this.map.city?.booths ?? [];
    this.id = Math.floor(this.rng() * 1e9).toString(36) + (o.seed >>> 0).toString(36);
    for (const s of this.map.loot) this.spots.push({ ...s, item: 0, at: 0 });
    for (const s of this.spots) this.fillSpot(s); // all of them now: an empty one would be filled a second later, with a message to everybody
    this.nextDropAt = this.now + range(this.rng, 25, 70);
    this.scheduleRift(range(this.rng, 8, 30));
    this.rides = new Fleet(this, mulberry32(o.seed ^ 0x5bd1e995), o.vehicles !== false, o.room ? 0 : undefined);
    if (o.bots !== false) { for (let i = 0; i < TARGET_POP; i++) this.spawnBot(true); this.rides.seedBots(2); }
  }

  // ================================================================ lifecycle of the simulation
  /** Run one 50 ms step and flush messages. */
  tick() {
    this.now += DT;
    this.tickN++;
    const now = this.now, col = this.map.col;
    while (this.noises.length && this.noises[0].t < now - 3) this.noises.shift();
    for (let i = this.smokes.length - 1; i >= 0; i--) if (this.smokes[i].until < now) this.smokes.splice(i, 1);

    const slot = this.tickN % HIST;
    // fill this tick's history first: a brain may fire before its target has been stepped
    for (const f of this.fighters.values()) { f.hx[slot] = f.m.x; f.hy[slot] = f.m.y; f.hz[slot] = f.m.z; f.hc[slot] = f.m.crouch ? 1 : 0; }
    this.rides.history(slot);
    this.rides.step(slot);
    const h3 = (slot + HIST - 3) % HIST;
    for (const f of this.fighters.values()) {
      if (!f.alive) continue;
      if (f.ride && !f.brain?.rides) { /* the seat carries him */ }
      else if (f.brain) {
        if (!f.errand || !this.rides.errand(f)) try { f.brain.update(DT); } catch (e) { console.error('bot error', e); this.remove(f); continue; } // one bad bot must not stop the match
        f.input.yaw = f.yaw;
        f.input.ads = f.ads;
        f.input.speedMul = f.adrenUntil > now ? ADREN_SPEED : 1;
        const wasPara = f.m.para;
        if (!f.ride) stepMove(f.m, f.input, DT, col);
        f.sprint = f.input.sprint && f.m.grounded && f.input.mz > 0.3;
        if (wasPara && !f.m.para) this.landed(f);
      } else if (now - f.movedAt > (f.conn ? 2.5 : 0.5)) this.coast(f);
      else { f.m.vx = (f.m.x - f.hx[h3]) / (3 * DT); f.m.vy = (f.m.y - f.hy[h3]) / (3 * DT); f.m.vz = (f.m.z - f.hz[h3]) / (3 * DT); }
      f.hx[slot] = f.m.x; f.hy[slot] = f.m.y; f.hz[slot] = f.m.z; f.hc[slot] = f.m.crouch ? 1 : 0;
      this.upkeep(f);
    }
    this.stepNades();
    if (this.tickN % 2 === 0) this.autoPick();
    if (this.tickN % TICK_HZ === 0) this.second();
    this.population();
    this.flush();
  }

  /** A body whose player sends nothing (screen locked, link gone) still obeys gravity and does not hang in the sky, out of reach. */
  private coast(f: Ent) {
    const m = f.m, wasPara = m.para;
    if (m.grounded && !m.vx && !m.vz) return;
    stepMove(m, STILL, DT, this.map.col);
    if (Math.hypot(m.vx, m.vz) < 0.05) m.vx = m.vz = 0;
    f.sprint = f.ads = false; f.airSince = f.airN = 0; f.airTop = m.y;
    if (wasPara && !m.para) this.landed(f);
  }

  /** The host stood still for a while: move the world on as if it had kept running. */
  skip(seconds: number) {
    // people were connected, so everything they see stood still with it: go on from the same moment and nobody loses anything
    for (const c of this.conns) if (c.ent) return;
    // a short gap, or a body still lying here: play it for real, so that leaving never freezes a fight
    if (seconds <= GHOST_SEC || this.humans) for (const end = this.now + Math.min(seconds, GHOST_SEC + 5); this.now < end - DT / 2; seconds -= DT) this.tick();
    if (seconds < DT) return;
    for (const f of [...this.fighters.values()]) {
      if (!f.bot) this.goAway(f);
      else if (seconds > 240 || f.time < seconds * 1.2 || this.rng() < seconds / 300) { this.remove(f); this.spawnBot(true); }
      else f.time -= seconds * 0.7;
    }
    this.nades.length = 0; this.smokes.length = 0; this.noises.length = 0;
    this.now += seconds;
    for (const d of [...this.drops.values()]) this.dropGone(d);
    this.scheduleRift(range(this.rng, 5, 25));
    this.nextDropAt = this.now + range(this.rng, 15, 60);
    for (const s of this.spots) if (!s.item) s.at = Math.min(s.at, this.now + 5);
  }

  private upkeep(f: Ent) {
    const now = this.now;
    if (!f.m.para) {
      if (this.map.city && !f.ride) { const d = trainDamage(now, f.m.x, f.m.y, f.m.z); if (d) { this.hurt(f, null, d * DT, 1, 'train', 1); if (!f.alive) return; } }
      if (f.booth) this.charge(f);
      else if (f.adrenUntil <= now) f.time -= drainRate(f.time) * DT;
      const r = this.rift;
      if (r && now >= r.opensAt && now < r.closesAt && (f.m.x - r.x) ** 2 + (f.m.z - r.z) ** 2 < RIFT_RADIUS ** 2 && Math.abs(f.m.y - r.y) < 9) f.time += RIFT_PAY * DT;
      if (f.time > f.best) f.best = f.time;
      if (f.time <= 0) { f.time = 0; this.die(f, null, 'time', false, 'time'); return; }
    }
    if (f.reloadEnd && now >= f.reloadEnd) {
      f.reloadEnd = 0;
      const g = f.guns[f.active];
      if (g) {
        const w = WEAPONS[g.w], n = Math.min(w.mag - g.mag, f.ammo[w.ammo]);
        g.mag += n; f.ammo[w.ammo] -= n;
      }
      f.dirty = true;
    }
    if (f.healEnd && now >= f.healEnd) {
      f.healEnd = 0;
      if (f.med > 0) { f.med--; f.time += MED_SEC; f.best = Math.max(f.best, f.time); }
      f.dirty = true;
    }
    f.spreadHeat = Math.max(0, f.spreadHeat - DT * 3);
    if (f.ghostAt && now > f.ghostAt) this.goAway(f);
  }

  /** Once a second: scores, item respawns, events. */
  private second() {
    const now = this.now;
    let best = 0, king = 0;
    const live: Ent[] = [];
    for (const f of this.fighters.values()) if (f.alive) { live.push(f); if (f.time > best) { best = f.time; king = f.id; } }
    if (this.o.room && live.length < 3) king = 0; // of two friends one would never be out of sight
    this.king = king;
    live.sort((a, b) => b.time - a.time);
    const top = live.slice(0, 8).map((f) => [f.id, Math.round(f.time), f.kills] as [number, number, number]);
    for (const c of [...this.conns]) {
      if (c.closeAt) { if (now >= c.closeAt) c.closeFn(); continue; }
      if (!c.hello) { if (now - c.since > 10) this.hangUp(c); continue; }
      if (c.wantSpawn && now >= c.canSpawnAt) this.onSpawn(c, c.wantSpawn);
      const rank = c.ent?.alive ? live.indexOf(c.ent) + 1 : 0;
      c.push({ t: 'board', top, alive: live.length, king, rank, kills: c.ent?.kills ?? 0 });
      // an open socket is what keeps a serverless host awake, and awake is what the free plan counts
      if (now - (c.ent ? c.ent.lastInput : c.since) > (c.ent ? 100 : this.o.room ? ROOM_WAIT : 120)) { c.push({ t: 'idle' }); this.hangUp(c); }
    }
    this.mates();
    for (const s of this.spots) if (!s.item && now >= s.at) {
      let close = false;
      for (const f of live) if ((f.m.x - s.x) ** 2 + (f.m.z - s.z) ** 2 < 144) { close = true; break; }
      if (close) s.at = now + 6; else this.fillSpot(s);
    }
    for (const [id, t] of this.expiry) if (now > t) this.removeItem(id, 0);
    for (const [sid, a] of this.away) if (now > a.at + KEEP_SEC) this.away.delete(sid);
    for (const [sid, a] of this.fell) if (now > a.at + FELL_SEC) this.fell.delete(sid); else break;
    if (this.spent.size) { const old = this.wall() - KEEP_SEC * 1000; for (const [sid, t] of this.spent) if (t < old) this.spent.delete(sid); }
    // rift
    if (this.rift && now >= this.rift.closesAt) { this.rift = null; this.all({ t: 'rift', r: null }); this.scheduleRift(range(this.rng, 6, 14)); }
    // airdrops
    if (now >= this.nextDropAt) { this.nextDropAt = now + AIRDROP_EVERY * range(this.rng, 0.8, 1.2); this.startDrop(); }
    for (const d of [...this.drops.values()]) {
      if (!d.landed && now >= d.t0 + AIRDROP_FALL) d.landed = true;
      if (now > d.t0 + (d.opened ? 60 : 300)) this.dropGone(d);
    }
    if (this.o.bots !== false) directorFor(this).retire(this);
    if (this.tickN % (TICK_HZ * 5) === 0) for (const c of this.conns) if (c.ent?.alive) this.sendTicket(c);
  }

  // ================================================================ population
  private newId(): number {
    for (let i = 0; i < 250; i++) {
      const id = this.nextEnt;
      this.nextEnt = (this.nextEnt % 250) + 1;
      if (!this.fighters.has(id) && (this.freed.get(id) ?? -99) < this.now - 8) return id;
    }
    // every number was used in the last seconds: take the one that has been free the longest, never one in use
    let id = 0, best = Infinity;
    for (let i = 1; i <= 250; i++) { const t = this.freed.get(i) ?? -99; if (!this.fighters.has(i) && t < best) { best = t; id = i; } }
    return id;
  }
  private makeEnt(name: string, skin: number, bot: boolean): Ent {
    const f: Ent = {
      id: this.newId(), name, skin, bot, alive: true, m: newMove(), yaw: 0, pitch: 0,
      input: { mx: 0, mz: 0, yaw: 0, jump: false, crouch: false, sprint: false, ads: false, speedMul: 1 },
      ads: false, robbed: new Map(), spill: 0, booth: 0, boothX: 0, boothZ: 0, booths: new Map(), armor: 0, vest: 0, helmet: false, time: START_TIME, kills: 0,
      guns: [null, null, { w: 1, mag: WEAPONS[1].mag }], active: 2, ammo: { light: AMMO_START, heavy: 0, shell: 0, sniper: 0 },
      med: 1, frag: 0, smoke: 0, adren: 0, nextShot: 0, reloadEnd: 0, healEnd: 0, adrenUntil: 0, protectUntil: 0,
      hurtAt: -99, hurtBy: 0, bornAt: this.now, ride: 0, seat: 0, errand: null,
      brain: null, conn: null, sid: '', ghostAt: 0, hx: new Float32Array(HIST), hy: new Float32Array(HIST), hz: new Float32Array(HIST), hc: new Uint8Array(HIST),
      sprint: false, spreadHeat: 0, pulseUntil: 0, best: START_TIME, lastInput: this.now, movedAt: this.now, bank: 4, bankAt: this.now, airSince: 0, airN: 0, airTop: 0, wetAt: 0, diveEnd: 0, fixAt: -9,
      paraSince: this.now, paraMax: 0, lastSeq: -1, dirty: true,
    };
    return f;
  }
  place(f: Ent, x: number, y: number, z: number) {
    f.m.x = x; f.m.y = y; f.m.z = z; f.m.vx = f.m.vy = f.m.vz = 0;
    f.hx.fill(x); f.hy.fill(y); f.hz.fill(z);
    f.airTop = y; f.paraSince = this.now; f.paraMax = 8 + (Math.max(0, y - WATER_Y) / PARA_FALL) * 1.6;
  }
  private dropIn(f: Ent, area: string | null) {
    if (f.bot) { // near people, but never where one of them looks
      const p = directorFor(this).dropPoint(this.rng), o = holyOut(p.x, p.z, 12); p.x = o.x; p.z = o.z;
      this.place(f, p.x, Math.max(0, this.map.terrain.height(p.x, p.z)) + PARA_START_Y * range(this.rng, 0.85, 1.05), p.z);
      f.m.para = true; f.m.grounded = false; f.yaw = p.yaw; return;
    }
    const a = AREAS.find((q) => q.id === area) ?? (this.o.room ? this.meeting() : null) ?? pick(this.rng, AREAS);
    let x = 0, z = 0;
    for (let i = 0; i < 40; i++) { // whoever just lets himself fall must not end up in front of a train, and nobody comes down on a mosque
      const ang = this.rng() * Math.PI * 2, d = range(this.rng, 12, 60);
      x = clamp(a.x + Math.cos(ang) * d, -DROP_X, DROP_X); z = clamp(a.z + Math.sin(ang) * d, -DROP_Z, DROP_Z);
      if (!this.map.city || (metroDist(x, z) > 16 && !holyAt(x, undefined, z, 14))) break;
    }
    ({ x, z } = holyOut(x, z, 8));
    this.place(f, x, Math.max(0, this.map.terrain.height(x, z)) + PARA_START_Y * range(this.rng, 0.85, 1.05), z);
    f.m.para = true; f.m.grounded = false;
    f.yaw = Math.atan2(-(a.x - x), -(a.z - z));
  }
  /** In a room friends come down where the one is who has been on the map the longest. */
  private meeting() {
    let f: Ent | null = null;
    for (const q of this.fighters.values()) if (q.alive && (!f || q.bornAt < f.bornAt)) f = q;
    const m = f?.m;
    return m ? AREAS.reduce((a, b) => (Math.hypot(b.x - m.x, b.z - m.z) < Math.hypot(a.x - m.x, a.z - m.z) ? b : a)) : null;
  }
  /** In a room everybody hears who else is there, whenever that changes. */
  private mates() {
    if (!this.o.room) return;
    const all = [...this.conns].filter((c) => c.hello && !c.closeAt);
    for (const c of all) {
      const who = all.filter((q) => q !== c).map((q): [string, 0 | 1] => [q.name, q.ent?.alive ? 1 : 0]), s = JSON.stringify(who);
      if (s !== c.told) { c.told = s; c.push({ t: 'mates', who }); }
    }
  }
  private enter(f: Ent) {
    this.fighters.set(f.id, f);
    this.all({ t: 'who', p: [f.id, f.name, f.skin] });
  }
  /** settled = already living on the island (used at start-up so nobody ever sees a world being born). */
  private spawnBot(settled: boolean) {
    const r = this.rng, f = this.makeEnt(botName(r), Math.floor(r() * SKIN_COUNT), true);
    if (settled && this.spots.length) {
      const s = directorFor(this).seat(r) ?? pick(r, this.spots);
      this.place(f, s.x + range(r, -0.6, 0.6), s.y + 0.05, s.z + range(r, -0.6, 0.6));
      f.yaw = r() * 6.28;
      const age = r();
      f.kills = age < 0.45 ? 0 : Math.floor(r() * r() * 6);
      f.time = Math.max(35, range(r, 60, 290) + f.kills * range(r, 60, 190));
      f.best = f.time;
      if (r() < 0.75) { const w = pick(r, [2, 2, 3, 4, 4, 4, 5, 7, 6] as WeaponId[]); this.giveGun(f, w, WEAPONS[w].mag, MAGS_FOUND); f.active = 0; }
      if (r() < 0.5) { f.vest = 1 + Math.floor(r() * 2.4); f.armor = VEST_ARMOR[f.vest] * range(r, 0.4, 1); }
      f.helmet = r() < 0.4;
      f.frag = r() < 0.4 ? 1 : 0;
    } else this.dropIn(f, null);
    f.brain = createBrain(this, f, Math.floor(r() * 2 ** 31));
    this.enter(f);
  }
  private population() {
    if (this.o.bots === false) return;
    let humans = 0, bots = 0;
    for (const f of this.fighters.values()) if (f.bot) bots++; else humans++;
    if (humans + bots < TARGET_POP && this.now >= this.nextBotAt) { this.spawnBot(false); this.nextBotAt = this.now + range(this.rng, 1.2, 4.5); }
  }
  remove(f: Ent) {
    if (!this.fighters.delete(f.id)) return;
    if (f.ride) this.rides.free(f);
    this.freed.set(f.id, this.now);
    f.alive = false;
    if (f.conn) { f.conn.ent = null; f.conn.since = this.now; f.conn = null; }
    this.all({ t: 'left', id: f.id });
  }
  /** Nobody came back for this body in time. It leaves the island, but its player may still return for a while. */
  private goAway(f: Ent) {
    if (f.sid && f.alive) this.away.set(f.sid, { at: this.now, pack: this.pack(f) });
    this.remove(f);
  }
  /** Tickets signed before this moment are worth nothing here any more. */
  private voidTickets(sid: string, upTo = this.wall()) { if (sid && this.o.sign) this.spent.set(sid, Math.max(upTo, this.spent.get(sid) ?? 0)); }
  private landed(f: Ent) {
    f.protectUntil = this.now + SPAWN_PROTECT;
    f.dirty = true;
  }

  // ================================================================ death and time
  private die(v: Ent, k: Ent | null, w: KillWith, head: boolean, reason: DeathReason) {
    if (!v.alive) return;
    v.alive = false;
    if (v.ride) this.rides.free(v);
    this.voidTickets(v.sid);
    if (v.sid && !v.conn) { this.fell.delete(v.sid); if (this.fell.size < 300) this.fell.set(v.sid, { at: this.now, killer: k && k !== v ? k.name : null, w, lived: Math.round(this.now - v.bornAt), kills: v.kills }); }
    const p: [number, number, number] = [v.m.x, v.m.y, v.m.z];
    // the bullets have already carried his time over to whoever fired them
    const q = k && k !== v ? v.robbed.get(k.id) : undefined, stolen = q && this.now - q.at < FIGHT_MEMORY ? Math.round(q.s) : 0, lost = stolen || Math.round(v.spill);
    if (k && k !== v && k.alive) {
      if (head) { k.time += HEADSHOT_BONUS; k.best = Math.max(k.best, k.time); }
      k.kills++;
      k.dirty = true;
      this.stats.kills++;
    } else if (reason === 'time') this.stats.timeouts++;
    // what nobody took lies on the ground for whoever gets there first
    this.all({ t: 'kill', k: k?.id ?? 0, kn: k?.name ?? null, v: v.id, vn: v.name, w, h: head ? 1 : 0, s: stolen, p: [p[0], p[1], p[2]] });
    if (holyAt(p[0], p[1], p[2], 1)) { const o = holyOut(p[0], p[2], 2); p[0] = o.x; p[2] = o.z; p[1] = this.map.col.ground(o.x, o.z, p[1] + 1.5); } // no arms are left lying in a mosque
    if (v.spill > 5) this.dropItem('time', p[0], p[1], p[2], Math.floor(v.spill), 60);
    const guns = v.guns.slice(0, 2).filter((g): g is Gun => !!g);
    guns.forEach((g, i) => this.dropItem(('w' + g.w) as LootKind, p[0] + (i ? 0.8 : -0.8), p[1], p[2] + 0.3, g.mag, 75));
    this.dropItem('ammo', p[0] + 0.2, p[1], p[2] - 0.8, 1, 75);
    if (v.med) this.dropItem('med', p[0] - 0.4, p[1], p[2] - 0.6, 1, 75);
    if (v.frag) this.dropItem('frag', p[0] + 0.7, p[1], p[2] - 0.3, 1, 75);
    const c = v.conn;
    if (c) {
      c.push({ t: 'dead', by: k?.id ?? 0, killer: k && k !== v ? k.name : null, w, h: head ? 1 : 0, lost, lived: Math.round(this.now - v.bornAt), kills: v.kills, best: Math.round(v.best), r: reason });
      c.canSpawnAt = this.now + RESPAWN_DELAY - 0.3;
      c.since = this.now;
      c.vx = v.m.x; c.vz = v.m.z;
    }
    this.fighters.delete(v.id);
    this.freed.set(v.id, this.now);
    if (c) { c.ent = null; v.conn = null; }
  }

  hurt(v: Ent, k: Ent | null, dmg: number, zone: 0 | 1 | 2, w: KillWith, headMul: number) {
    if (!v.alive || v.m.para || v.protectUntil > this.now || (w !== 'train' && holyAt(v.m.x, v.m.y, v.m.z))) return;
    let d = dmg;
    if (zone === 2) d *= headMul * (v.helmet ? HELMET_MUL : 1);
    else if (zone === 0) d *= 0.8;
    let armorHit = false;
    if (zone !== 2 && v.armor > 0) {
      const soak = Math.min(v.armor, d * ARMOR_ABSORB);
      v.armor -= soak; d -= soak; armorHit = true;
      if (v.armor <= 0) { v.armor = 0; v.vest = 0; v.dirty = true; }
    }
    // time is life: what he loses, the shooter gets. Less than a second left is nothing left.
    let took = Math.min(v.time, hitSeconds(d, v.time));
    if (v.time - took < 1) took = v.time;
    const killed = took >= v.time, taker = k && k !== v && k.alive ? k : null;
    if (this.now - v.hurtAt > FIGHT_MEMORY) v.spill = 0;
    v.time -= took;
    v.hurtAt = this.now;
    if (v.booth) { v.booth = 0; v.dirty = true; } // a hit tears the hand off the plate
    if (k) v.hurtBy = k.id;
    if (taker) {
      taker.time += took; taker.best = Math.max(taker.best, taker.time);
      const q = v.robbed.get(taker.id);
      if (q && this.now - q.at < FIGHT_MEMORY) { q.s += took; q.at = this.now; } else v.robbed.set(taker.id, { s: took, at: this.now });
      this.stats.stolen += took;
    } else v.spill += took;
    if (v.conn) v.conn.push({ t: 'hurt', x: k ? k.m.x : v.m.x, z: k ? k.m.z : v.m.z, d: Math.round(took), by: k?.id ?? 0 });
    if (k && k !== v && k.conn) k.conn.push({ t: 'hit', id: v.id, d: taker ? Math.round(took) : 0, z: zone, a: armorHit ? 1 : 0, k: killed ? 1 : 0 });
    this.stats.hits++;
    if (killed) { v.time = 0; this.die(v, k && k !== v ? k : null, w, zone === 2, w === 'car' || w === 'blast' || w === 'train' ? w : k === v ? 'self' : w === 'frag' ? 'nade' : 'shot'); }
  }

  // ================================================================ BotWorld actions (humans go through the same doors)
  sees(a: Fighter, b: Fighter): boolean {
    const ay = a.m.y + (a.m.crouch ? EYE_CROUCH : EYE_STAND), h = bodyHeight(b.m.crouch);
    const top = this.blind(a.m.x, ay, a.m.z, b.m.x, b.m.y + h - 0.2, b.m.z);
    if (top || this.sacred(a, b.m.x - a.m.x, b.m.y + h * 0.6 - ay, b.m.z - a.m.z, 130)) return false; // a bot has no eyes for whoever stands in or before a mosque
    return this.map.col.clear(a.m.x, ay, a.m.z, b.m.x, b.m.y + h - 0.2, b.m.z) || this.map.col.clear(a.m.x, ay, a.m.z, b.m.x, b.m.y + h * 0.55, b.m.z);
  }
  /** Would a shot that way go into a place of worship, or start in one? The direction need not have length 1. */
  sacred(f: Fighter, dx: number, dy: number, dz: number, range: number): boolean {
    const l = Math.hypot(dx, dy, dz) || 1;
    return !!holyShot(this.map.col, f.m.x, f.m.y + (f.m.crouch ? EYE_CROUCH : EYE_STAND), f.m.z, dx / l, dy / l, dz / l, range);
  }
  /** Smoke between two points? */
  private blind(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    for (const s of this.smokes) {
      const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz || 1e-6;
      const t = clamp(((s.x - ax) * dx + (s.y + 1.2 - ay) * dy + (s.z - az) * dz) / l2, 0, 1);
      if ((ax + dx * t - s.x) ** 2 + (ay + dy * t - s.y - 1.2) ** 2 + (az + dz * t - s.z) ** 2 < (SMOKE_RADIUS * 0.85) ** 2) return true;
    }
    return false;
  }

  /** Total cone for the current stance, shared idea with the client crosshair. */
  spreadOf(f: Ent): number {
    const g = f.guns[f.active];
    if (!g) return 0;
    const w = WEAPONS[g.w], v = Math.hypot(f.m.vx, f.m.vz);
    let s = f.ads ? w.spreadAds : w.spreadHip;
    s *= 1 + Math.min(1, v / SPEED_SPRINT) * (f.ads ? 0.9 : 0.6);
    if (!f.m.grounded) s *= 2.2;
    if (f.m.crouch) s *= 0.75;
    return s * (1 + f.spreadHeat * 0.5);
  }

  private canShoot(f: Ent): Gun | null {
    const g = f.guns[f.active];
    if (!g || !f.alive || f.m.para || f.m.swim || g.mag <= 0 || f.reloadEnd || (f.ride && (!f.seat || !RIDE_GUNS.includes(WEAPONS[g.w].cls)))) return null;
    return g;
  }
  fire(f0: Fighter, dx: number, dy: number, dz: number): boolean {
    const f = f0 as Ent, g = this.canShoot(f);
    if (!g || this.now < f.nextShot || (f.ride && !this.rides.aims(f, dx, dz))) return false;
    const w = WEAPONS[g.w], y = f.m.y + (f.m.crouch ? EYE_CROUCH : EYE_STAND) - 0.12, o = [0, 0, 0];
    if (w.pellets === 1) spreadDir(dx, dy, dz, this.spreadOf(f), this.rng(), this.rng(), o); else { o[0] = dx; o[1] = dy; o[2] = dz; }
    if (holyShot(this.map.col, f.m.x, y, f.m.z, o[0], o[1], o[2], w.range)) return false;
    f.nextShot = Math.max(this.now, f.nextShot) + 60 / w.rpm;
    this.shoot(f, g, f.m.x, y, f.m.z, o[0], o[1], o[2], this.now, Math.floor(this.rng() * 65535));
    return true;
  }
  private shoot(f: Ent, g: Gun, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, time: number, seq: number) {
    if (f.booth) { f.booth = 0; f.dirty = true; }
    const w = WEAPONS[g.w];
    g.mag--;
    f.healEnd = 0;
    f.protectUntil = Math.min(f.protectUntil, this.now);
    f.spreadHeat = Math.min(2.2, f.spreadHeat + 0.42);
    f.dirty = true;
    this.stats.shots++;
    this.noises.push({ x: f.m.x, z: f.m.z, t: this.now, by: f.id, loud: w.cls === 'sniper' ? 190 : w.cls === 'pistol' ? 80 : w.cls === 'smg' ? 95 : 130 });
    this.rides.heard(f.m.x, f.m.z);
    const dirs = w.pellets > 1 ? pelletDirs(dx, dy, dz, f.ads ? w.spreadAds : w.spreadHip, w.pellets, seq) : [[dx, dy, dz]];
    const dmg = new Map<Ent, { d: number; z: 0 | 1 | 2 }>(), dents = new Map<Veh, number>();
    dirs.forEach((d, i) => {
      const h = this.trace(f, w.range, ox, oy, oz, d[0], d[1], d[2], time);
      if (h.v) {
        const q = damageAt(w, h.dist), e = dmg.get(h.v);
        if (!e) dmg.set(h.v, { d: q, z: h.zone }); else { e.d += q; if (h.zone === 2) e.z = 2; }
      }
      else if (h.veh) dents.set(h.veh, (dents.get(h.veh) ?? 0) + damageAt(w, h.dist));
      if (i < 5) this.shots.push({ by: f.id, w: g.w, extra: i > 0, kind: h.v ? 2 : h.wall ? 1 : 0, x: ox + d[0] * h.dist, y: oy + d[1] * h.dist, z: oz + d[2] * h.dist, sx: f.m.x, sz: f.m.z });
    });
    for (const [v, e] of dmg) this.hurt(v, f, e.d, e.z, g.w, w.headMul);
    for (const [v, d] of dents) this.rides.damage(v, d, f);
  }
  private tr = { v: null as Ent | null, dist: 0, zone: 1 as 0 | 1 | 2, wall: false, veh: null as Veh | null };
  /** Hitscan with lag compensation: bodies are placed where the shooter saw them at `time`. */
  private trace(f: Ent, max: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, time: number) {
    const tr = this.tr;
    tr.v = null; tr.veh = null; tr.dist = holyRay(ox, oy, oz, dx, dy, dz, Math.min(max, 300)).dist; tr.wall = false; // a stray pellet ends in the air before a mosque
    const back = clamp((this.now - time) * TICK_HZ, 0, HIST - 2), b0 = Math.floor(back), k = back - b0;
    const s0 = (this.tickN - b0 + HIST * 4) % HIST, s1 = (s0 - 1 + HIST) % HIST;
    for (const v of this.fighters.values()) {
      if (v === f || !v.alive || v.m.para || (f.ride && v.ride === f.ride)) continue; // whoever shares the bench is not in the line of fire
      const x = lerp(v.hx[s0], v.hx[s1], k), y = lerp(v.hy[s0], v.hy[s1], k), z = lerp(v.hz[s0], v.hz[s1], k);
      const t = rayBody(ox, oy, oz, dx, dy, dz, tr.dist, x, y, z, v.hc[s0] === 1);
      if (t >= 0 && t < tr.dist) { tr.dist = t; tr.v = v; tr.zone = bodyHit.zone as 0 | 1 | 2; }
    }
    const c = this.rides.trace(f, tr.dist, ox, oy, oz, dx, dy, dz, s0, s1, k);
    if (c.v) { tr.dist = c.dist; tr.v = null; tr.veh = c.v; tr.wall = true; }
    const h = this.map.col.raycast(ox, oy, oz, dx, dy, dz, tr.dist);
    if (h && h.dist < tr.dist) { tr.dist = h.dist; tr.v = null; tr.veh = null; tr.wall = true; }
    return tr;
  }

  reload(f0: Fighter): boolean {
    const f = f0 as Ent, g = f.guns[f.active];
    if (!g || f.reloadEnd || f.m.para) return false;
    const w = WEAPONS[g.w];
    if (g.mag >= w.mag || f.ammo[w.ammo] <= 0) return false;
    f.reloadEnd = this.now + w.reload; f.healEnd = 0; f.dirty = true;
    return true;
  }
  equip(f0: Fighter, slot: 0 | 1 | 2): boolean {
    const f = f0 as Ent;
    if (!f.guns[slot] || f.active === slot) return false;
    f.active = slot; f.reloadEnd = 0; f.healEnd = 0; f.nextShot = Math.max(f.nextShot, this.now + 0.35); f.spreadHeat = 0; f.dirty = true;
    return true;
  }
  use(f0: Fighter, what: 'med' | 'adren'): boolean {
    const f = f0 as Ent;
    if (f.m.para || f.m.swim || (f.ride && !f.seat)) return false;
    if (what === 'med') {
      if (!f.med || f.healEnd) return false;
      f.healEnd = this.now + MED_TIME; f.reloadEnd = 0;
    } else {
      if (!f.adren || f.adrenUntil > this.now + 1) return false;
      f.adren--; f.adrenUntil = this.now + ADREN_TIME;
    }
    f.dirty = true;
    return true;
  }
  throwNade(f0: Fighter, kind: 'frag' | 'smoke', vx: number, vy: number, vz: number): boolean {
    const f = f0 as Ent;
    if (!f[kind] || f.m.para || f.m.swim || f.ride) return false;
    const l = Math.hypot(vx, vy, vz);
    if (!(l > 0.1)) return false;
    const k = Math.min(1, NADE_SPEED / l), fuse = kind === 'frag' ? NADE_FUSE : SMOKE_FUSE;
    if (holyNade(this.map.col, { x: f.m.x, y: f.m.y + (f.m.crouch ? EYE_CROUCH : EYE_STAND), z: f.m.z, vx: vx * k, vy: vy * k, vz: vz * k, rest: false }, fuse)) { f.dirty = true; f.conn?.push({ t: 'no', why: 'holy' }); return false; }
    f[kind]--; f.healEnd = 0; f.protectUntil = Math.min(f.protectUntil, this.now); f.dirty = true;
    const y = f.m.y + (f.m.crouch ? EYE_CROUCH : EYE_STAND);
    const n: Nade = { id: this.nextThing++, kind, by: f.id, boom: this.now + fuse, x: f.m.x, y, z: f.m.z, vx: vx * k, vy: vy * k, vz: vz * k, rest: false };
    this.nades.push(n);
    this.all({ t: 'nade', id: n.id, k: kind, p: [n.x, n.y, n.z], v: [n.vx, n.vy, n.vz], by: f.id });
    return true;
  }
  private stepNades() {
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const n = this.nades[i];
      for (let q = 0; q < 3; q++) stepNade(n, this.map.col);
      if (this.now < n.boom) continue;
      this.nades.splice(i, 1);
      this.all({ t: 'boom', id: n.id, k: n.kind, p: [n.x, n.y, n.z] });
      if (n.kind === 'smoke') { this.smokes.push({ x: n.x, y: n.y, z: n.z, until: this.now + SMOKE_TIME }); continue; }
      this.noises.push({ x: n.x, z: n.z, t: this.now, by: n.by, loud: 150 });
      const k = this.fighters.get(n.by) ?? null;
      for (const v of [...this.fighters.values()]) {
        const cy = v.m.y + 0.9, d = Math.hypot(v.m.x - n.x, cy - n.y, v.m.z - n.z);
        if (d > NADE_RADIUS || !this.map.col.clear(n.x, n.y + 0.25, n.z, v.m.x, cy, v.m.z)) continue;
        const e = 1 - d / NADE_RADIUS;
        this.hurt(v, k, NADE_DMG * Math.min(1, e * 1.35), 1, 'frag', 1);
      }
      this.rides.blast(n.x, n.y, n.z, NADE_RADIUS, NADE_DMG * 1.6, k);
    }
  }

  // ================================================================ items
  private fillSpot(s: (typeof this.spots)[number]) {
    const [k, n] = rollLoot(this.rng, s.tier);
    s.item = this.dropItem(k, s.x, s.y, s.z, n, 0);
  }
  private dropItem(kind: LootKind, x: number, y: number, z: number, amount: number, life: number): number {
    const g = life ? this.map.col.ground(x, z, y + 0.6) : y;
    const it: Item = { id: this.nextItem++, kind, x, y: life && g > y - 40 ? g : y, z, amount };
    this.items.set(it.id, it);
    if (life) this.expiry.set(it.id, this.now + life);
    this.all({ t: 'item+', i: [row(it)] });
    return it.id;
  }
  private removeItem(id: number, by: number) {
    if (!this.items.delete(id)) return;
    this.expiry.delete(id); this.laid.delete(id);
    for (const s of this.spots) if (s.item === id) { s.item = 0; s.at = this.now + range(this.rng, 45, 100); break; }
    this.all({ t: 'item-', id, by });
  }
  private giveGun(f: Ent, w: WeaponId, mag: number, mags: number): Gun | null {
    const d = WEAPONS[w];
    f.ammo[d.ammo] = Math.min(AMMO_CAP[d.ammo], f.ammo[d.ammo] + d.mag * mags);
    let old: Gun | null = null, slot: 0 | 1 | 2;
    if (d.slot === 'side') { slot = 2; old = f.guns[2]; }
    else if (!f.guns[0]) slot = 0;
    else if (!f.guns[1]) slot = 1;
    else { slot = f.active === 2 ? 0 : f.active; old = f.guns[slot]; }
    const wasBare = !f.guns[f.active] || (f.active === 2 && slot !== 2);
    f.guns[slot] = { w, mag };
    if (wasBare || slot === f.active) { f.active = slot; f.reloadEnd = 0; f.nextShot = Math.max(f.nextShot, this.now + 0.35); }
    f.dirty = true;
    return old;
  }
  /** Hand an item's effect to a fighter. Returns false when it would be wasted. */
  private give(f: Ent, kind: LootKind, amount: number, mags: number, force: boolean): { ok: boolean; old?: Gun | null } {
    if (kind[0] === 'w' && kind.length === 2) {
      const w = +kind[1] as WeaponId;
      if (!force && (f.guns.some((g) => g?.w === w) || WEAPONS[w].slot === 'side' || (f.guns[0] && f.guns[1]))) return { ok: false };
      return { ok: true, old: this.giveGun(f, w, Math.min(amount, WEAPONS[w].mag), mags) };
    }
    switch (kind) {
      case 'ammo': {
        let any = false;
        for (const g of f.guns) if (g) {
          const d = WEAPONS[g.w];
          if (f.ammo[d.ammo] < AMMO_CAP[d.ammo]) { f.ammo[d.ammo] = Math.min(AMMO_CAP[d.ammo], f.ammo[d.ammo] + d.mag * MAGS_BOX); any = true; }
        }
        if (!any) return { ok: false };
        break;
      }
      case 'med': case 'frag': case 'smoke': case 'adren':
        if (f[kind] >= CAP[kind]) return { ok: false };
        f[kind] = Math.min(CAP[kind], f[kind] + amount);
        break;
      case 'helmet':
        if (f.helmet) return { ok: false };
        f.helmet = true;
        break;
      case 'vest1': case 'vest2': case 'vest3': {
        const v = +kind[4];
        if (v < f.vest || f.armor >= VEST_ARMOR[v] - 1) return { ok: false };
        f.vest = v; f.armor = VEST_ARMOR[v];
        break;
      }
      case 'time':
        f.time += amount;
        f.best = Math.max(f.best, f.time);
        break;
      default: return { ok: false };
    }
    f.dirty = true;
    return { ok: true };
  }
  private take(f: Ent, it: Item, force: boolean): boolean {
    const r = this.give(f, it.kind, it.amount, this.laid.has(it.id) ? 0 : MAGS_FOUND, force);
    if (!r.ok) return false;
    this.removeItem(it.id, f.id);
    if (r.old) this.laid.add(this.dropItem(('w' + r.old.w) as LootKind, it.x, it.y, it.z, r.old.mag, 75));
    f.conn?.push({ t: 'got', k: it.kind, n: it.amount });
    return true;
  }
  private autoPick() {
    for (const f of this.fighters.values()) {
      if (!f.alive || f.m.para || f.m.swim || f.ride) continue;
      const x = f.m.x, y = f.m.y, z = f.m.z;
      for (const it of this.items.values()) {
        const dx = it.x - x, dz = it.z - z;
        if (dx * dx + dz * dz < AUTO_PICK_RANGE ** 2 && Math.abs(it.y - y) < 1.4) this.take(f, it, false);
      }
    }
  }
  pick(f0: Fighter, id: number): boolean {
    const f = f0 as Ent, it = this.items.get(id);
    if (!it || !f.alive || f.m.para || f.ride || Math.hypot(it.x - f.m.x, it.z - f.m.z) > PICK_RANGE + (f.bot ? 0 : 0.7) || Math.abs(it.y - f.m.y) > 2.2) return false;
    return this.take(f, it, true);
  }
  buy(f0: Fighter, shopId: string): boolean {
    const f = f0 as Ent, s = SHOP.find((q) => q.id === shopId);
    if (!s || !f.alive || f.m.para) { f.conn?.push({ t: 'no', why: 'state' }); return false; }
    if (f.time - s.cost < MIN_AFTER_BUY) { f.conn?.push({ t: 'no', why: 'time' }); return false; }
    if (s.kind === 'pulse') { f.pulseUntil = this.now + PULSE_TIME; f.dirty = true; }
    else {
      const w = s.kind[0] === 'w' && s.kind.length === 2 ? WEAPONS[+s.kind[1]] : null;
      const r = this.give(f, s.kind, w ? w.mag : s.amount, MAGS_BOUGHT, !!w && !f.guns.some((g) => g?.w === w.id));
      if (!r.ok) { f.conn?.push({ t: 'no', why: 'full' }); return false; }
      if (r.old) this.laid.add(this.dropItem(('w' + r.old.w) as LootKind, f.m.x, f.m.y, f.m.z, r.old.mag, 75));
    }
    f.time -= s.cost;
    this.stats.bought++;
    f.conn?.push({ t: 'bought', id: s.id, cost: s.cost });
    return true;
  }

  // ================================================================ events
  private openGround(minR: number): { x: number; y: number; z: number } {
    for (let i = 0; i < 20; i++) { const p = this.o.bots !== false && directorFor(this).eventPoint(this.rng, minR); if (!p) break; if (!holyAt(p.x, undefined, p.z, 30)) return p; } // what people fight for does not lie next to a mosque
    const T = this.map.terrain, col = this.map.col;
    for (let i = 0; i < 400; i++) {
      const x = range(this.rng, 10 - DROP_X, DROP_X - 10), z = range(this.rng, 10 - DROP_Z, DROP_Z - 10), y = T.height(x, z);
      if (y < 1.2) continue;
      let flat = true;
      for (let a = 0; a < 8 && flat; a++) {
        const px = x + Math.cos(a * 0.785) * minR, pz = z + Math.sin(a * 0.785) * minR, g = col.ground(px, pz, 200);
        if (Math.abs(g - y) > minR * 0.45 || g < 0.6) flat = false;
      }
      if (flat && !holyAt(x, undefined, z, i < 300 ? 30 : minR + 6) && col.ground(x, z, 200) - y < 0.1) return { x, y, z };
    }
    return { x: 0, y: T.height(0, 0), z: 0 };
  }
  /** Something worth going to. The few people of a room get it between them: that is where they meet. */
  private eventGround(minR: number) {
    let p = this.openGround(minR);
    const live = this.o.room ? [...this.fighters.values()].filter((f) => f.alive) : [];
    if (!live.length || live.length > FEW) return p;
    const x = live.reduce((n, f) => n + f.m.x, 0) / live.length, z = live.reduce((n, f) => n + f.m.z, 0) / live.length, far = (q: typeof p) => Math.hypot(q.x - x, q.z - z);
    for (let i = 0; i < 5; i++) { const q = this.openGround(minR); if (far(q) < far(p)) p = q; }
    return p;
  }
  private scheduleRift(delay: number) {
    const p = this.eventGround(6), at = this.now + delay + RIFT_GAP;
    this.rift = { ...p, opensAt: at, closesAt: at + RIFT_ACTIVE };
    this.all({ t: 'rift', r: riftRow(this.rift) });
  }
  private startDrop() {
    const p = this.eventGround(3), d: Drop = { id: this.nextThing++, ...p, t0: this.now, landed: false, opened: false };
    this.drops.set(d.id, d);
    this.all({ t: 'drop', d: dropRow(d) });
  }
  private dropGone(d: Drop) { if (this.drops.delete(d.id)) this.all({ t: 'dropGone', id: d.id }); }
  /** Hand on a time booth. */
  touch(f0: Fighter, id: number): boolean {
    const f = f0 as Ent, b = this.booths[id - 1];
    if (!b || !f.alive || f.booth || f.m.para || f.m.swim || f.ride || f.time >= BOOTH_BELOW || (f.booths.get(id) ?? 0) >= BOOTH_GIVES || boothAt([b], f.m.x, f.m.y, f.m.z, BOOTH_REACH + 0.3) !== b) return false;
    f.booth = id; f.reloadEnd = f.healEnd = 0; f.boothX = f.m.x; f.boothZ = f.m.z; f.dirty = true;
    return true;
  }
  private charge(f: Ent) {
    const got = f.booths.get(f.booth) ?? 0, give = Math.min(BOOTH_GIVES - got, (BOOTH_GIVES / BOOTH_SEC) * DT);
    if ((f.m.x - f.boothX) ** 2 + (f.m.z - f.boothZ) ** 2 > 0.5 || f.ride || f.reloadEnd || f.healEnd) { f.booth = 0; f.dirty = true; return; }
    f.time += give; f.booths.set(f.booth, got + give);
    if (got + give >= BOOTH_GIVES - 0.001) { f.booth = 0; f.dirty = true; }
  }
  openDrop(f0: Fighter, id: number): boolean {
    const f = f0 as Ent, d = this.drops.get(id);
    if (!d || d.opened || !d.landed || !f.alive || f.m.para || f.ride || Math.abs(d.y - f.m.y) > 2.6 || Math.hypot(d.x - f.m.x, d.z - f.m.z) > PICK_RANGE + 0.9) return false;
    d.opened = true; d.t0 = this.now;
    this.all({ t: 'dropOpen', id });
    const r = this.rng, loot: [LootKind, number][] = [[r() < 0.5 ? 'w6' : 'w7', r() < 0.5 ? 5 : 75], ['vest3', 1], ['helmet', 1], ['time', AIRDROP_TIME], ['adren', 1], ['med', 2]];
    loot.forEach(([k, n], i) => {
      const a = (i / loot.length) * 6.283 + 0.4;
      this.dropItem(k, d.x + Math.cos(a) * 1.9, d.y, d.z + Math.sin(a) * 1.9, k === 'w6' ? 5 : k === 'w7' ? 75 : n, 90);
    });
    return true;
  }

  // ================================================================ connections
  connect(send: Send, close: () => void = () => {}): Conn {
    const c = new Conn(this, send, close);
    c.since = c.tokensAt = this.now;
    this.conns.add(c);
    return c;
  }
  get humans() { let n = 0; for (const f of this.fighters.values()) if (!f.bot) n++; return n; }
  /** Places taken: every human body, and everybody between two lives. */
  get people() { let n = this.humans; for (const c of this.conns) if (c.hello && !c.ent) n++; return n; }
  /** What is left here of a player who returns: 2 his body or his socket, 1 his saved state, 0 nothing. */
  holds(sid: string): 0 | 1 | 2 {
    for (const f of this.fighters.values()) if (!f.bot && f.sid === sid) return 2;
    for (const c of this.conns) if (c.hello && !c.closeAt && c.sid === sid) return 2;
    return this.away.has(sid) ? 1 : 0;
  }
  /** This world filled up while he was gone: his saved state follows him to another one. */
  passOn(sid: string, to: World) {
    const a = this.away.get(sid);
    if (!a) return;
    this.away.delete(sid);
    to.away.set(sid, { at: to.now - (this.now - a.at), pack: a.pack });
  }

  onClose(c: Conn) {
    c.alive = false;
    this.conns.delete(c);
    if (c.ent) { c.ent.ghostAt = this.now + GHOST_SEC; c.ent.conn = null; c.ent = null; }
  }
  /** Last words out, then close; asked again later in case the other side does not answer. */
  private hangUp(c: Conn) { this.flushConn(c); c.closeAt = this.now + 5; c.closeFn(); }

  onMessage(c: Conn, d: string | Uint8Array) {
    if (c.hello) c.spoke = true;
    if (typeof d !== 'string') {
      const f = c.ent;
      if (!f || !f.alive) return;
      if (d[0] === MSG_INPUT) { const m = decodeInput(d); if (m) this.onInput(c, f, m); }
      else if (d[0] === MSG_DRIVE) { const m = decodeDrive(d); if (m) this.rides.onDrive(c, f, m); }
      else if (d[0] === MSG_SHOT) { const m = decodeShot(d); if (m) this.onShot(f, m); }
      return;
    }
    if (d.length > 2000) return;
    let m: C2S;
    try { m = JSON.parse(d); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') {
      if (c.landed || !this.o.room) this.pace(c, m.s, num(m.r) / 1000);
      c.push({ t: 'pong', c: num(m.c), now: this.now });
      return;
    }
    if (m.t === 'hello') { this.onHello(c, m); return; }
    if (!c.hello) return;
    if (m.t === 'spawn') { this.onSpawn(c, m); return; }
    if (m.t === 'name') { c.name = cleanName(m.name); return; }
    const f = c.ent;
    if (!f || !f.alive) return;
    f.lastInput = this.now;
    // thumbs manage a few actions a second; most of these are told to everybody, so a script may not do hundreds
    c.tokens = Math.min(20, c.tokens + (this.now - c.tokensAt) * 10); c.tokensAt = this.now;
    if (m.t !== 'quit' && --c.tokens < 0) { c.tokens = 0; return; }
    switch (m.t) {
      case 'buy': if (typeof m.id === 'string') this.buy(f, m.id); break;
      case 'pick': if (!this.pick(f, num(m.id))) c.push({ t: 'no', why: 'far' }); break;
      case 'open': this.openDrop(f, num(m.id)); break;
      case 'booth': if (!this.touch(f, num(m.id)) && !f.booth) c.push({ t: 'no', why: f.time >= BOOTH_BELOW ? 'rich' : (f.booths.get(num(m.id)) ?? 0) >= BOOTH_GIVES ? 'used' : 'far' }); break;
      case 'equip': if (m.s === 0 || m.s === 1 || m.s === 2) this.equip(f, m.s); break;
      case 'reload': this.reload(f); break;
      case 'use': if (m.k === 'med' || m.k === 'adren') this.use(f, m.k); break;
      case 'nade': if ((m.k === 'frag' || m.k === 'smoke') && Array.isArray(m.v) && m.v.length === 3 && m.v.every((q) => Number.isFinite(q))) this.throwNade(f, m.k, m.v[0], m.v[1], m.v[2]); break;
      case 'ride': if (!this.rides.board(f, num(m.v), typeof m.s === 'number' ? m.s : -1)) c.push({ t: 'no', why: 'seat' }); break;
      case 'seat': if (!this.rides.change(f, num(m.s))) c.push({ t: 'no', why: 'seat' }); break;
      case 'leave': if (f.ride && !this.rides.leave(f)) c.push({ t: 'no', why: 'block' }); break;
      case 'quit':
        c.ent = null; f.conn = null; c.since = this.now; c.canSpawnAt = this.now + RESPAWN_DELAY;
        this.voidTickets(f.sid);
        f.sid = ''; // he gave this life up: nobody can come back to it
        if (this.now - f.hurtAt < FIGHT_SEC) f.ghostAt = this.now + GHOST_SEC; else this.remove(f);
        break;
    }
  }

  private onHello(c: Conn, m: Extract<C2S, { t: 'hello' }>) {
    if (c.hello || c.closeAt) return;
    if (m.v !== PROTOCOL) { c.push({ t: 'old' }); this.hangUp(c); return; }
    c.hello = true;
    c.sid = typeof m.sid === 'string' && /^[a-z0-9]{12,40}$/.test(m.sid) ? m.sid : newSid();
    // Silence an older socket of the same player now but hang up a little later: if its close arrived before the welcome
    // on the new socket, the client would take it for a lost connection and dial again.
    for (const o of this.conns) if (o !== c && o.hello && o.sid === c.sid) {
      c.canSpawnAt = o.canSpawnAt; c.wantSpawn = o.wantSpawn;
      o.ent = null; o.hello = false; o.wantSpawn = null; o.closeAt = this.now + 2.5;
    }
    let f: Ent | null = null;
    // 1) the body is still here (page hiccup, or the planned re-dial)
    for (const q of this.fighters.values()) if (!q.bot && q.sid === c.sid) { f = q; break; }
    const away = this.away.get(c.sid);
    if (f) { f.ghostAt = 0; f.dirty = true; f.lastInput = this.now; f.lastSeq = -1; }
    else if (this.humans >= MAX_HUMANS && !this.dropGhost()) { this.hangUp(c); return; }
    // 2) it left while he was gone, 3) another server instance vouches for him
    else if (away) f = this.unpack(away.pack, c.sid, this.now - away.at);
    else if (typeof m.ticket === 'string') f = this.fromTicket(m.ticket, c.sid);
    this.away.delete(c.sid);
    if (f) { f.conn = c; c.ent = f; c.landed = true; }
    c.name = f?.name ?? cleanName(m.name);
    const fell = this.fell.get(c.sid); this.fell.delete(c.sid);
    c.push({
      t: 'welcome', v: PROTOCOL, id: f?.id ?? 0, sid: c.sid, world: this.id, now: this.now,
      who: [...this.fighters.values()].map((q) => [q.id, q.name, q.skin]), items: packItems(this.items.values()),
      drops: [...this.drops.values()].map(dropRow), rift: this.rift ? riftRow(this.rift) : null, resumed: !!f, maxAge: this.o.maxAge ?? 0,
      ...(fell && !f ? { fell: { killer: fell.killer, w: fell.w, lived: fell.lived, kills: fell.kills } } : {}),
      ...(this.o.room ? { room: this.o.room } : {}), ...(this.o.many ? { many: 1 as const } : {}),
    });
    this.mates();
    if (this.smokes.length) c.push({ t: 'smokes', s: this.smokes.map((s) => [s.x, s.y, s.z, s.until - this.now]) });
    if (f) { c.push({ t: 'spawned', id: f.id, x: f.m.x, y: f.m.y, z: f.m.z, yaw: f.yaw }); if (f.ride) this.rides.tell(f); }
  }
  /** Free a place by taking away the body that has been unattended the longest. */
  private dropGhost(): boolean {
    let g: Ent | null = null;
    for (const f of this.fighters.values()) if (f.ghostAt && (!g || f.ghostAt < g.ghostAt)) g = f;
    if (g) this.goAway(g);
    return !!g;
  }

  private onSpawn(c: Conn, m: Extract<C2S, { t: 'spawn' }>) {
    if (c.ent?.alive) return;
    if (this.now < c.canSpawnAt || (this.humans >= MAX_HUMANS && !this.dropGhost())) { c.wantSpawn = m; return; }
    c.wantSpawn = null;
    this.voidTickets(c.sid);
    const f = this.makeEnt(cleanName(m.name), clamp(Math.floor(num(m.skin)), 0, SKIN_COUNT - 1), false);
    f.sid = c.sid; f.conn = c; c.ent = f; c.name = f.name; c.landed = true;
    this.dropIn(f, typeof m.area === 'string' ? m.area : null);
    // make room so the island does not overfill
    if (this.fighters.size >= TARGET_POP) {
      let worst: Ent | null = null, wd = -1;
      for (const b of this.fighters.values()) {
        if (!b.bot || b.kills > 1 || b.id === this.king) continue;
        let d = Infinity;
        for (const h of this.fighters.values()) if (!h.bot) d = Math.min(d, Math.hypot(h.m.x - b.m.x, h.m.z - b.m.z));
        if (d > 160 && d > wd) { wd = d; worst = b; }
      }
      if (worst) this.remove(worst);
    }
    this.enter(f);
    if (this.o.bots !== false) directorFor(this).welcome(f, this, this.rng);
    c.push({ t: 'spawned', id: f.id, x: f.m.x, y: f.m.y, z: f.m.z, yaw: f.yaw });
  }

  /** Could a body have walked from a to b? A straight look first; if a corner is in the way, slide a slim body along and see where it ends up. */
  private passable(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const col = this.map.col, dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz), h = 0.95;
    if (l < 0.02 || !col.raycast(ax, ay + h, az, dx / l, dy / l, dz / l, l, true)) return true;
    const q = { x: ax, z: az }, n = Math.ceil(l / 0.18);
    for (let i = 1; i <= n; i++) { q.x += dx / n; q.z += dz / n; col.resolve(q, ay + (dy * i) / n, 1.1, 0.25, 0.6); }
    return Math.hypot(q.x - bx, q.z - bz) < 0.45;
  }
  /**
   * The client walks by itself with the shared stepMove; this decides whether to believe it. Packets arrive in bunches on
   * a phone, so speed is paid from a bank that fills with time instead of being measured between two packets.
   */
  private onInput(c: Conn, f: Ent, m: NonNullable<ReturnType<typeof decodeInput>>) {
    const dSeq = (m.seq - f.lastSeq + 65536) % 65536;
    if (f.lastSeq >= 0 && (dSeq === 0 || dSeq > 32768)) return;
    f.lastSeq = m.seq;
    const now = this.now, s = f.m, wasPara = s.para, col = this.map.col;
    f.lastInput = f.movedAt = now;
    if (f.ride && !f.seat) return; // a driver steers with other packets
    f.yaw = m.yaw; f.pitch = clamp(m.pitch, -1.5, 1.5);
    if (f.ride) { f.ads = !!(m.flags & F.ads); c.scoped = false; return; } // a passenger only looks around
    const rate = wasPara ? SPEED_PARA + 1 : (s.swim ? SPEED_SWIM + 1 : SPEED_SPRINT) * (f.adrenUntil > now ? ADREN_SPEED : 1) * 1.12;
    f.bank = Math.min(Math.max(rate, SPEED_SPRINT) * 2 + 2, f.bank + (now - f.bankAt) * rate); f.bankAt = now;
    const d = Math.hypot(m.x - s.x, m.z - s.z), para = wasPara && !!(m.flags & F.para) && now - f.paraSince < f.paraMax;
    // a hair wider than his own foot (0.2): whoever stands on the very edge of a ledge is off it once the packet is rounded
    const g = col.ground(m.x, m.z, m.y + 0.5, 0.23), deep = g < FLOAT_Y, base = deep ? FLOAT_Y : g;
    let bad = d > f.bank || d > (wasPara ? 5 : 3) || Math.abs(m.x) > MAP_HX || Math.abs(m.z) > MAP_HZ
      || m.y < this.map.terrain.height(m.x, m.z) - 0.35 || m.y - s.y > (wasPara ? 1 : 2.2) || !this.passable(s.x, s.y, s.z, m.x, m.y, m.z), snap = false;
    if (!bad && d > 0.02) {
      const q = { x: m.x, z: m.z };
      col.resolve(q, m.y, 1.1, 0.3, 0.6);
      bad = Math.hypot(q.x - m.x, q.z - m.z) > 0.28;
    }
    if (!bad && !para) {
      // off the ground: no higher than a jump, and coming down soon after. A stalled line stretches the time, so the
      // packets are counted as well: each is 50 ms of his own clock
      if (m.y - base < 0.6) {
        f.airSince = f.airN = 0;
        if (!deep) f.wetAt = 0; else if (!f.wetAt) f.wetAt = now;
        f.airTop = f.wetAt && now - f.wetAt > 0.5 ? m.y - 1.2 : m.y; // there is no jumping off the water
      } else { f.airN++; if (!f.airSince) f.airSince = now; }
      if (f.airSince && m.y > f.airTop + 1.8 - Math.max(0, f.airN * DT - 0.9, now - f.airSince - 3) * 6) bad = snap = true;
      if (!s.swim) f.diveEnd = now + 3; else if (deep && m.y < FLOAT_Y - 1.4 && now > f.diveEnd) bad = snap = true;
    }
    if (!bad && !para && this.rides.blocks(f, m.x, m.y, m.z)) bad = true;
    if (bad) {
      if (snap) { const g0 = col.ground(s.x, s.z, s.y + 0.5); s.swim = g0 < FLOAT_Y; s.y = s.swim ? FLOAT_Y : g0; f.airSince = f.airN = 0; f.airTop = s.y; if (s.swim) { f.wetAt = now - 1; f.airTop -= 1.2; } }
      // what he sends until he hears of it is wrong too: one answer per round trip, not one per packet
      if (now - f.fixAt > 0.25) { f.fixAt = now; c.push({ t: 'fix', x: s.x, y: s.y, z: s.z }); }
      return;
    }
    f.bank -= d;
    s.x = m.x; s.y = m.y; s.z = m.z;
    s.para = para;
    s.swim = deep && !para && m.y < FLOAT_Y + 0.65;
    s.grounded = !!(m.flags & F.ground) && m.y - g < 0.6;
    s.crouch = !!(m.flags & F.crouch) && Math.hypot(s.vx, s.vz) < 5; // nobody sprints with the small hit box
    f.ads = !!(m.flags & F.ads); f.sprint = !!(m.flags & F.sprint);
    c.scoped = f.ads && !!f.guns[f.active] && WEAPONS[f.guns[f.active]!.w].scope;
    if (wasPara && !para) { f.airTop = m.y; this.landed(f); }
  }

  private onShot(f: Ent, m: NonNullable<ReturnType<typeof decodeShot>>) {
    f.lastInput = this.now;
    const g = this.canShoot(f);
    if (!g || g.w !== m.w) { f.dirty = true; return; }
    const w = WEAPONS[g.w], gap = 60 / w.rpm;
    // network jitter bunches shots: allow a small burst but keep the average rate honest
    if (this.now < f.nextShot - Math.max(0.12, gap * 0.35)) { f.dirty = true; return; }
    f.nextShot = Math.max(this.now, f.nextShot) + gap * 0.97;
    const ey = f.m.y + (f.m.crouch ? EYE_CROUCH : EYE_STAND);
    let { ox, oy, oz } = m;
    const wrap = 2 ** 32 / 1000, back = this.now - m.time, time = this.now - clamp(back - Math.round(back / wrap) * wrap, 0, 0.6); // the wire has 32 bits of milliseconds, 49.7 days
    if (f.ride) { // he shoots from where his seat was in the picture he saw
      if (!this.rides.aims(f, m.dx, m.dz, time)) { f.nextShot = this.now; return; }
      const s = (this.tickN - Math.min(HIST - 2, Math.round((this.now - time) * TICK_HZ)) + HIST * 4) % HIST, hy = f.hy[s] + EYE_CROUCH;
      if (Math.hypot(ox - f.hx[s], oz - f.hz[s]) > 1.6 || Math.abs(oy - hy) > 1) { ox = f.hx[s]; oy = hy; oz = f.hz[s]; }
      if (this.forbid(f, ox, oy, oz, m, w.range)) return;
      this.shoot(f, g, ox, oy, oz, m.dx, m.dy, m.dz, time, m.seq);
      return;
    }
    // 0.22 m of shoulder plus what he can have moved since his last packet
    if (Math.hypot(ox - f.m.x, oz - f.m.z) > 0.9 || Math.abs(oy - ey) > 1 || !this.map.col.clear(f.m.x, ey, f.m.z, ox, oy, oz)) { ox = f.m.x; oy = ey; oz = f.m.z; }
    if (this.forbid(f, ox, oy, oz, m, w.range)) return;
    this.shoot(f, g, ox, oy, oz, m.dx, m.dy, m.dz, time, m.seq);
  }
  /** No shot from, into or towards a place of worship. The round stays in the gun, and he is told why. */
  private forbid(f: Ent, ox: number, oy: number, oz: number, m: { dx: number; dy: number; dz: number }, range: number): boolean {
    if (!holyShot(this.map.col, ox, oy, oz, m.dx, m.dy, m.dz, range)) return false;
    f.dirty = true; f.conn?.push({ t: 'no', why: 'holy' });
    return true;
  }

  // ---------------------------------------------------------------- portable tickets
  private pack(f: Ent): Pack {
    const at = f.ride ? this.rides.footing(f) : [f.m.x, f.m.y, f.m.z];
    return {
      n: f.name, k: f.skin, t: Math.round(f.time), g: f.guns, a: f.active, m: f.ammo, r: Math.round(f.armor), v: f.vest, l: f.helmet,
      i: [f.med, f.frag, f.smoke, f.adren], c: [...f.booths], q: f.kills, b: Math.round(f.best), o: Math.round(this.now - f.bornAt), p: [r2(at[0]), r2(at[1]), r2(at[2])], y: f.yaw, z: f.m.para,
    };
  }
  /** Put a packed player back on the island. The clock never stopped: `gone` seconds are taken off, and too late is too late. */
  private unpack(b: Pack, sid: string, gone: number): Ent | null {
    if (b.t - gone <= 1) return null;
    const f = this.makeEnt(b.n, b.k, false);
    f.sid = sid;
    f.time = b.t - gone; f.guns = b.g; f.active = b.a; f.ammo = b.m; f.armor = b.r; f.vest = b.v; f.helmet = b.l;
    [f.med, f.frag, f.smoke, f.adren] = b.i; f.booths = new Map(b.c);
    f.kills = b.q; f.best = b.b; f.bornAt = this.now - b.o - gone; f.yaw = b.y;
    this.place(f, b.p[0], b.p[1], b.p[2]);
    f.m.para = b.z; f.m.grounded = !b.z;
    f.protectUntil = this.now + 2;
    this.voidTickets(sid);
    this.enter(f);
    if (this.o.bots !== false) directorFor(this).welcome(f, this, this.rng);
    return f;
  }
  private sendTicket(c: Conn) {
    if (!this.o.sign || !c.ent) return;
    const body = JSON.stringify({ V: 3, e: this.wall() + KEEP_SEC * 1000, s: c.sid, u: this.id, R: this.o.room, ...this.pack(c.ent) } satisfies Ticket);
    c.push({ t: 'ticket', k: this.o.sign(body) + '.' + body });
  }
  private fromTicket(t: string, sid: string): Ent | null {
    const i = t.indexOf('.');
    if (!this.o.sign || i < 8 || t.length > 1500) return null;
    const body = t.slice(i + 1);
    if (this.o.sign(body) !== t.slice(0, i)) return null;
    const b = JSON.parse(body) as Ticket, issued = b.e - KEEP_SEC * 1000;
    // this world needs no letter about its own people: whoever is not in it or in `away` has died or left
    if (b.V !== 3 || b.e < this.wall() || b.s !== sid || b.R !== this.o.room || b.u === this.id || issued <= (this.spent.get(sid) ?? 0)) return null;
    this.voidTickets(sid, issued); // the clocks of two servers may differ a little
    return this.unpack(b, sid, Math.max(0, (this.wall() - issued) / 1000));
  }

  // ================================================================ output
  /**
   * Easy on a slow line. The time his next picture has been on its way, beyond the line's own delay, was spent in a queue,
   * and all he sees is that much too old. So let it run dry first, then send fewer pictures, and try more again later.
   */
  private pace(c: Conn, seen: unknown, lag: number) {
    let way = lag;
    if (typeof seen === 'number') { const i = c.onWay.findIndex((t) => t > seen); c.onWay.splice(0, i < 0 ? c.onWay.length : i); way = c.onWay.length ? this.now - c.onWay[0] : 0; } else if (!lag) return;
    if (this.now < c.holdTill) return;
    // after a pause the line should be empty, so what the first picture takes is mostly the line itself
    c.delay = Math.min(way, c.delay + (c.fresh ? 0.35 : 0.01));
    c.fresh = false;
    const queue = way - c.delay;
    if (queue > 0.4) {
      c.thin = Math.min(4, c.thin * 2); c.need = Math.min(24, c.need * 2); c.calm = 0;
      c.holdTill = this.now + Math.min(6, queue); c.fresh = true;
    } else if (++c.calm >= c.need) { c.calm = 0; if (c.thin > 1) c.thin /= 2; else c.need = 3; }
  }
  all(m: S2C) { for (const c of this.conns) if (c.hello) c.out.push(m); }

  private flags(f: Ent): number {
    const m = f.m, now = this.now;
    let back = 0;
    for (let i = 0; i < 2; i++) if (i !== f.active && f.guns[i]) { back = f.guns[i]!.w; break; }
    return (m.grounded ? F.ground : 0) | (m.crouch ? F.crouch : 0) | (f.sprint ? F.sprint : 0) | (f.ads ? F.ads : 0) | (m.swim ? F.swim : 0) | (m.para ? F.para : 0) |
      (f.reloadEnd || f.booth ? F.reload : 0) | (f.healEnd || f.booth ? F.heal : 0) | (f.vest << F.vestShift) | (f.helmet ? F.helmet : 0) | (f.protectUntil > now || m.para ? F.safe : 0) | (f.adrenUntil > now ? F.adren : 0) | (back << F.backShift);
  }
  private invOf(f: Ent): InvMsg {
    f.dirty = false;
    return {
      t: 'inv', guns: f.guns.map((g) => (g ? [g.w, g.mag] : null)), active: f.active, ammo: f.ammo, med: f.med, frag: f.frag, smoke: f.smoke, adren: f.adren,
      vest: f.vest, helmet: f.helmet, reload: f.reloadEnd, heal: f.healEnd, adrenUntil: f.adrenUntil, pulseUntil: f.pulseUntil, protectUntil: f.protectUntil, booth: f.booth, booths: [...f.booths],
    };
  }
  private flushConn(c: Conn) {
    if (!c.out.length) return;
    c.send(JSON.stringify(c.out));
    c.out = [];
  }
  private flush() {
    if (this.conns.size) {
      const w = this.writer, pre: [Ent, number][] = [];
      for (const f of this.fighters.values()) if (f.alive) pre.push([f, this.flags(f)]);
      for (const c of this.conns) {
        if (!c.hello) { this.flushConn(c); continue; }
        const me = c.ent;
        if (me?.dirty) c.push(this.invOf(me));
        this.flushConn(c);
        if (this.tickN % (this.o.room && !c.landed ? TICK_HZ : c.thin)) continue; // in the lobby of a room there is nothing to see
        if (this.now < c.holdTill || (!c.spoke && c.snaps > 9)) continue;
        if (me) { c.vx = me.m.x; c.vz = me.m.z; }
        const turn = ++c.snaps, far = 4;
        w.begin(this.now, me?.armor ?? 0, me?.time ?? 0);
        const near = (c.scoped ? 260 : NEAR_RANGE) ** 2;
        for (const [f, fl] of pre) {
          if (f === me) continue;
          const d2 = (f.m.x - c.vx) ** 2 + (f.m.z - c.vz) ** 2;
          if (d2 > near && (turn + f.id) % far) continue;
          w.ent(f.id, f.guns[f.active]?.w ?? 0, fl, f.m.x, f.m.y, f.m.z, f.yaw, f.pitch, f.time);
        }
        for (const s of this.shots) if (s.by !== me?.id && (s.sx - c.vx) ** 2 + (s.sz - c.vz) ** 2 < 220 ** 2) w.shot(s.by, s.w, s.extra, s.kind, s.x, s.y, s.z);
        this.rides.write(w, c, c.vx, c.vz, turn, far);
        if (c.send(w.end()) !== false && c.onWay.push(this.now) > 400) c.onWay.shift();
      }
    }
    this.shots.length = 0;
  }
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const row = (i: Item): ItemRow => [i.id, i.kind, r2(i.x), r2(i.y), r2(i.z), i.amount];
const dropRow = (d: Drop): DropRow => [d.id, r2(d.x), r2(d.y), r2(d.z), d.t0, d.opened ? 1 : 0];
const riftRow = (r: Rift): RiftRow => [r2(r.x), r2(r.y), r2(r.z), r.opensAt, r.closesAt];
/** At most 16 visible characters. Joiners stay only inside words: Bangla spelling needs them. */
function cleanName(n: unknown): string {
  if (typeof n !== 'string') return 'Player';
  const s = [...n.slice(0, 200).normalize('NFC')
    .replace(/(?<![\p{L}\p{M}])[\u200c\u200d]+|[\u200c\u200d]+(?![\p{L}\p{M}\u200c\u200d])/gu, '')
    .replace(/(?![\u200c\u200d])[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Zl}\p{Zp}<>&"'`\u115f\u1160\u2800\u3164\uffa0\ufe00-\ufe0f]/gu, '')
    .replace(/(\p{M}{3})\p{M}+/gu, '$1').replace(/\s+/gu, ' ').trim()].slice(0, 16).join('').trim();
  return /[^\p{M}\s\u200c\u200d]/u.test(s) ? s : 'Player';
}
export const STAND = STAND_H;
