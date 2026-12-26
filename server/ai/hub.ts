import type { BotWorld, Fighter, RideInfo } from '../api';
import type { BotBrain } from './brain';
import { Director } from './director';
import { Router, type Nav } from './nav';
import { placesFor, type Places } from './places';

/** What other brains may know about one another. */
export interface Peer { targetId: number; goalId: number; goalKind: string; x: number; z: number }

/** Counters read by dev/botsim.ts. Cheap enough to keep always on. */
export const aiStats = { searches: 0, routes: 0, fails: 0, expand: 0, stuck: 0, move: 0, unstick: 0, giveUp: 0, rays: 0, frags: 0, smokes: 0, invites: 0, moved: 0, retired: 0, rescued: 0, plates: 0, lurks: 0, broken: 0 };

/** Seconds between deaths the match aims for with a full house of 25. */
const PACE = 7.5;

/** State shared by every brain of one world: navigation, budgets, who goes where. */
export class Hub {
  readonly nav: Nav;
  readonly places: Places;
  readonly director: Director;
  readonly brains = new Map<number, BotBrain>();
  readonly peers = new Map<number, Peer>();
  /** When each human last touched ground (they get a short grace). */
  readonly landed = new Map<number, number>();
  private t = -1;
  private sweepAt = 0;
  /** Search work left this tick, in node expansions. Refills every tick, saves up a little. */
  budget = 0;
  /** Sight rays left this tick. */
  rays = 0;
  /**
   * Pace of the match, 0.1 calm .. 1.7 hot. Rises while nobody dies and falls when too many do, and feeds how keenly
   * people look for trouble. It never touches aim or reactions.
   */
  heat = 0.7;
  private rate = 1 / PACE;
  private alive = new Set<number>();
  private router: Router;
  /** Three-wheelers, which are not part of the map. `backAt` is set while one is away. */
  get vehicles(): readonly (RideInfo & { backAt?: number })[] { return (this.w.rides as { list?: readonly RideInfo[] } | undefined)?.list ?? []; }
  private owner: object | null = null;
  private ownerGoal = -1;
  private askedAt = 0;

  constructor(readonly w: BotWorld) {
    this.places = placesFor(w.map);
    this.nav = this.places.nav;
    this.router = new Router(this.nav);
    this.director = new Director(this);
  }

  private lurker = 0; private lurkNext = 40;
  /** May this one wait near a time booth? One at a time, with long breaks: people low on time have to come there. */
  mayLurk(id: number): boolean {
    if (this.w.now < this.lurkNext || this.brains.get(this.lurker)?.lurking) return false;
    this.lurker = id; this.lurkNext = this.w.now + 100;
    return true;
  }
  /** Somebody who plays has his hand on the plate of a time booth within r metres. */
  served(x: number, z: number, r: number): boolean {
    for (const f of this.w.fighters.values()) if (f.booth && !f.bot && f.alive && (f.m.x - x) ** 2 + (f.m.z - z) ** 2 < r * r) return true;
    return false;
  }

  /** Called by every brain; the first call of a tick refills the budgets. */
  begin() {
    const now = this.w.now;
    if (now === this.t) return;
    this.t = now;
    this.budget = Math.min(2600, this.budget + 700);
    this.rays = 7;
    if (now < this.sweepAt) return;
    const dt = this.sweepAt ? Math.min(3, now - this.sweepAt + 1) : 1;
    this.sweepAt = now + 1;
    let died = 0;
    for (const id of this.alive) if (!this.w.fighters.has(id)) { died++; this.alive.delete(id); }
    for (const id of this.w.fighters.keys()) this.alive.add(id);
    const k = dt / 40, aim = this.alive.size / 25 / PACE;
    this.rate += (died / dt - this.rate) * k;
    this.heat = Math.max(0.1, Math.min(1.7, this.heat + Math.max(-1.2, Math.min(1, (aim - this.rate) / aim)) * 0.035 * dt));
    for (const m of [this.peers, this.landed, this.brains]) for (const id of m.keys()) if (!this.w.fighters.has(id)) m.delete(id);
    // the fleet drives them about and their brains sleep meanwhile: whoever is short of time gets off and looks for a booth
    for (const b of this.brains.values()) {
      const f = b.body, s = f.ride && f.time < 55 ? this.vehicles[f.ride - 1]?.s : undefined;
      if (s && (f.time < 44 || Math.hypot(s.vx, s.vz) < 5)) this.w.rides.leave(f);
    }
    this.director.second(now);
  }

  /** A long route for one body: 0 = still being searched (ask again next tick), 1 = here it is, 2 = there is none. One search runs at a time. */
  route(who: object, a: number, goal: number, salt: number): Router | 0 | 2 {
    const now = this.w.now;
    if (this.owner !== who || this.ownerGoal !== goal) {
      if (this.owner && this.owner !== who && now - this.askedAt < 0.3) return 0;
      this.owner = who; this.ownerGoal = goal;
      this.router.begin(a, goal, salt);
      aiStats.routes++;
    }
    this.askedAt = now;
    const s = this.router.run(800);
    this.budget -= this.router.work + 40; aiStats.expand += this.router.work;
    if (s === 0) return 0;
    this.owner = null;
    return s === 1 ? this.router : 2;
  }

  /** How busy a place is with other people, about 1 for somebody standing right there. */
  crowd(x: number, z: number, r: number, except: number): number {
    let n = 0;
    for (const o of this.w.fighters.values()) {
      if (o.id === except) continue;
      const d2 = (o.m.x - x) ** 2 + (o.m.z - z) ** 2;
      if (d2 < r * r) n += 1 - Math.sqrt(d2) / r;
    }
    // and those on their way there
    for (const [id, p] of this.peers) {
      if (id === except || !p.goalKind) continue;
      const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d2 < r * r) n += (1 - Math.sqrt(d2) / r) * 0.8;
    }
    return n;
  }
  /** Taste for company: 1 = nobody minds, 0 = everyone keeps to quiet houses. */
  get shy() { return Math.max(0, 1.15 - this.heat); }

  /** How many brains are fighting this one right now. */
  attackers(id: number, except: number): number {
    let n = 0;
    for (const [k, p] of this.peers) if (p.targetId === id && k !== except) n++;
    return n;
  }
  /** How many brains are heading for the same thing. */
  heading(kind: string, id: number, except: number): number {
    let n = 0;
    for (const [k, p] of this.peers) if (p.goalId === id && p.goalKind === kind && k !== except) n++;
    return n;
  }
  /** Freshly landed humans are left alone for a moment. */
  inGrace(o: Fighter): boolean {
    if (o.bot) return false;
    if (o.m.para) { this.landed.set(o.id, this.w.now); return true; }
    const t = this.landed.get(o.id);
    return t !== undefined && this.w.now - t < 8;
  }
}

const hubs = new WeakMap<BotWorld, Hub>();
export function hubFor(w: BotWorld): Hub {
  let h = hubs.get(w);
  if (!h) hubs.set(w, (h = new Hub(w)));
  return h;
}
