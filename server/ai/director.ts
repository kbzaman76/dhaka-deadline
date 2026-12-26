import { EYE_STAND, MAP_HX, MAP_HZ } from '../../shared/constants';
import { AREAS } from '../../shared/map';
import { isQuiet } from '../../shared/map/dhaka/quiet';
import { clamp, mulberry32, yawTo, type Rng } from '../../shared/math';
import type { BotWorld, Fighter } from '../api';
import { aiStats, hubFor, type Hub } from './hub';
import { F_RAIL, F_TIGHT, F_WET } from './nav';
import type { Spot } from './places';

/** What the world lends the director so that he can move people nobody is looking at. */
export interface Stage { place(f: Fighter, x: number, y: number, z: number): void; remove(f: Fighter): void }

/** A person playing, as far as the bots' whereabouts are concerned. */
interface Guest {
  f: Fighter;
  vx: number; vz: number; // where he has been going lately
  metAt: number; // when somebody last crossed his way
  near: number; // bots within reach of him
  askAt: number; // no new visitor before this
}
/** Within this distance of a person a bot can become part of his game. */
const REACH = 150;
/** Bots that ought to be within reach of every person, as long as there are enough. */
const COMPANY = 7;
/** Beyond this distance from everybody a bot is of no use to anyone. */
const LOST = 330;

/**
 * Sees to it that a big map never feels empty, using nothing but honest means: where a new bot jumps off, where an idle one
 * goes for a walk, and where events happen. It knows only people, distances and how long somebody has met nobody. Nobody ever
 * lands in sight or close behind a person, and nobody is told where a person is: visitors are sent to a corner he may pass.
 */
export class Director {
  readonly guests = new Map<number, Guest>();
  /** Where things go on while nobody plays, and the seats a match starts with: a handful of small groups. */
  private camps: { x: number; z: number }[] = [];
  private campAt = 0;
  private jumps: { x: number; z: number; lx: number; lz: number }[] = [];
  private lostSince = new Map<number, number>();
  private strayAt = 0;
  private r = mulberry32(90125);
  constructor(private h: Hub) {}
  private get w(): BotWorld { return this.h.w; }

  // ================================================================ once a second
  second(now: number) {
    const { h, w } = this;
    for (const id of this.guests.keys()) if (!w.fighters.has(id)) this.guests.delete(id);
    for (const f of w.fighters.values()) {
      if (f.bot || !f.alive) continue;
      let g = this.guests.get(f.id);
      if (!g) this.guests.set(f.id, (g = { f, vx: 0, vz: 0, metAt: now, near: 0, askAt: now + 4 }));
      g.vx += (f.m.vx - g.vx) * 0.25; g.vz += (f.m.vz - g.vz) * 0.25;
      g.near = 0;
      if (f.m.para || now - f.hurtAt < 1.5 || f.nextShot > now - 1) g.metAt = now;
      let rays = 2;
      for (const o of w.fighters.values()) {
        if (o === f || !o.alive || o.m.para) continue;
        const d = Math.hypot(o.m.x - f.m.x, o.m.z - f.m.z);
        if (d < REACH && o.bot) g.near++;
        if (d < 55 && g.metAt < now && rays > 0) { rays--; if (d < 9 || w.sees(f, o)) g.metAt = now; }
      }
    }
    if (!this.guests.size) return;
    // the one who has been alone the longest gets a visitor first
    let lonely: Guest | null = null, most = 9;
    for (const g of this.guests.values()) { const t = now - g.metAt; if (t > most && now >= g.askAt && !g.f.booth && !h.inGrace(g.f)) { most = t; lonely = g; } }
    if (lonely) this.invite(lonely, now, most);
  }

  /** Somebody free walks to a corner this person is likely to pass. */
  private invite(g: Guest, now: number, alone: number) {
    const { h } = this, m = g.f.m, on = h.heading('meet', g.f.id, 0);
    g.askAt = now + 2;
    if (on >= (alone > 22 ? 3 : 2)) return;
    let best = null, bs = 1e9;
    for (const b of h.brains.values()) {
      if (!b.free(now)) continue;
      const p = b.body.m, dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz);
      if (d < 25 || d > 230) continue;
      const ahead = (dx * g.vx + dz * g.vz) / (d * (Math.hypot(g.vx, g.vz) + 0.5)); // coming the other way is quicker, and looks better
      const s = d * (1 - ahead * 0.45) + (d < 45 ? 20 : 0);
      if (s < bs) { bs = s; best = b; }
    }
    if (best && best.visit(g.f, this.corner(best.body, g))) { g.askAt = now + (alone > 22 ? 4 : 7); aiStats.invites++; }
  }
  /** A place near where the person will be by the time the visitor gets there. */
  private corner(b: Fighter, g: Guest): Spot | null {
    const m = g.f.m, d = Math.hypot(b.m.x - m.x, b.m.z - m.z), t = clamp(d / 9, 2, 14), px = m.x + g.vx * t, pz = m.z + g.vz * t;
    let best: Spot | null = null, bs = 1e9;
    this.h.places.marks.draw(this.r, px, pz, 0, 42, 10, (s) => {
      const q = Math.abs(Math.hypot(s.x - px, s.z - pz) - 18) + Math.hypot(s.x - b.m.x, s.z - b.m.z) * 0.25;
      if (q < bs) { bs = q; best = s; }
    });
    return best;
  }

  /** Metres to the nearest person, or Infinity. */
  distance(x: number, z: number): number {
    let d = Infinity;
    for (const g of this.guests.values()) d = Math.min(d, Math.hypot(g.f.m.x - x, g.f.m.z - z));
    return d;
  }

  /** What it costs a bot, in metres of walking, to go where nobody would see it. */
  astray(x: number, z: number): number {
    if (this.guests.size) return Math.max(0, this.distance(x, z) - 120) * 0.5;
    let d = 90;
    for (const c of this.camps) d = Math.min(d, Math.hypot(c.x - x, c.z - z));
    return this.camps.length ? Math.max(0, d - 60) * 0.5 : 0;
  }

  // ================================================================ arriving by parachute
  /** Where a new bot leaves the plane. Its brain asks landing() for the place it was meant for. */
  dropPoint(r: Rng): { x: number; z: number; yaw: number } {
    const at = this.anchor(r), l = this.touchdown(this.landingNear(at.x, at.z, at.r0, at.r1, r));
    const a = r() * 6.2832, d = 10 + r() * 45, x = clamp(l.x + Math.cos(a) * d, -MAP_HX + 12, MAP_HX - 12), z = clamp(l.z + Math.sin(a) * d, -MAP_HZ + 12, MAP_HZ - 12);
    this.jumps.push({ x, z, lx: l.x, lz: l.z });
    if (this.jumps.length > 8) this.jumps.shift();
    return { x, z, yaw: yawTo(l.x - x, l.z - z) };
  }
  /** Next to a place inside or under something: the closest point where the sky reaches walkable ground, or a roof with a way down. */
  touchdown(p: { x: number; z: number }): { x: number; z: number } {
    const { nav } = this.h, col = this.w.map.col;
    for (let k = 0; k < 40; k++) {
      const d = Math.sqrt(k) * 3.2, x = p.x + Math.cos(k * 2.4) * d, z = p.z + Math.sin(k * 2.4) * d, y = col.ground(x, z, 90), n = nav.at(x, y, z);
      if (n >= 0 && nav.ok(n) && Math.abs(nav.y(n) - y) < 0.5 && !(nav.flags[n] & (F_RAIL | F_WET | F_TIGHT))) return { x, z };
    }
    return p;
  }
  landing(x: number, z: number): { x: number; z: number } | null {
    const i = this.jumps.findIndex((j) => Math.hypot(j.x - x, j.z - z) < 2);
    if (i < 0) return null;
    const j = this.jumps.splice(i, 1)[0];
    return { x: j.lx, z: j.lz };
  }
  /** Around which point, and how far from it. */
  private anchor(r: Rng): { x: number; z: number; r0: number; r1: number } {
    const { w } = this;
    if (!this.guests.size) { const c = this.camp(r); return { ...c, r0: 0, r1: 75 }; }
    // two in three come to where people are; the others keep something going one or two blocks further on
    let sum = 0, pick: Guest | null = null;
    const want = (g: Guest) => 0.4 + clamp((w.now - g.metAt - 10) / 12, 0, 2) + Math.max(0, COMPANY - g.near) * 0.5;
    for (const g of this.guests.values()) sum += want(g);
    let q = r() * sum;
    for (const g of this.guests.values()) { pick = g; if ((q -= want(g)) <= 0) break; }
    const g = pick!, m = g.f.m, t = 9;
    if (g.near < COMPANY || r() < 0.55) return { x: m.x + g.vx * t, z: m.z + g.vz * t, r0: 50, r1: REACH };
    const ev = w.rift && w.now < w.rift.closesAt - 30 ? w.rift : [...w.drops.values()].find((d) => !d.opened);
    if (ev && r() < 0.6 && Math.hypot(ev.x - m.x, ev.z - m.z) < 320) return { x: ev.x, z: ev.z, r0: 20, r1: 90 };
    return { x: m.x + g.vx * 25, z: m.z + g.vz * 25, r0: 130, r1: 270 };
  }
  /** A landing place in a ring round (x,z): not in sight of a person, not near one, never close behind one. */
  landingNear(x: number, z: number, r0: number, r1: number, r: Rng): { x: number; z: number } {
    const { h } = this, cand: { s: Spot; q: number }[] = [];
    const look = (s: Spot, d: number) => {
      let q = r() * 1.2 + s.tier * 0.25 - h.crowd(s.x, s.z, 35, 0) * 0.25 - Math.max(0, d - 110) / 90;
      for (const g of this.guests.values()) { const p = this.rude(g, s.x, s.z); if (p >= 9) return; q -= p; }
      cand.push({ s, q });
    };
    h.places.marks.draw(r, x, z, r0, r1, 14, look);
    h.places.loot.draw(r, x, z, r0, r1, 10, look);
    cand.sort((a, b) => b.q - a.q);
    for (let i = 0; i < cand.length && i < 6; i++) if (!this.inSight(cand[i].s)) return cand[i].s;
    if (cand.length) return cand[cand.length - 1].s;
    // nothing suits: somewhere in the ring, as far from everybody as it gets
    let best = { x: clamp(x, -MAP_HX + 30, MAP_HX - 30), z: clamp(z, -MAP_HZ + 30, MAP_HZ - 30) }, bd = -1;
    h.places.marks.draw(r, x, z, 0, r1 + 80, 16, (s) => { const d = this.distance(s.x, s.z); if (d > bd) { bd = d; best = s; } });
    return best;
  }
  /** How badly a place suits as a landing for a stranger as seen by one person. 9 = never. */
  private rude(g: Guest, x: number, z: number): number {
    const m = g.f.m, t = 9, d0 = Math.hypot(x - m.x, z - m.z), d1 = Math.hypot(x - m.x - g.vx * t, z - m.z - g.vz * t);
    if (d0 < 48 || d1 < 40) return 9;
    if (d0 > 170) return 0;
    const back = ((x - m.x) * -Math.sin(g.f.yaw) + (z - m.z) * -Math.cos(g.f.yaw)) / d0;
    return back < -0.3 ? (d0 < 90 ? 9 : 0.8) : -0.25 * back; // ahead is where he will meet them
  }
  private inSight(s: Spot): boolean {
    for (const g of this.guests.values()) {
      const m = g.f.m, d = Math.hypot(s.x - m.x, s.z - m.z);
      if (d < 120 && !m.para && this.w.map.col.clear(m.x, m.y + EYE_STAND, m.z, s.x, s.y + 1.4, s.z)) return true;
    }
    return false;
  }

  // ================================================================ groups while nobody watches
  private camp(r: Rng): { x: number; z: number } {
    const now = this.w.now;
    if (!this.camps.length) while (this.camps.length < 5) this.newCamp(r);
    else if (now > this.campAt) { this.campAt = now + 60; this.camps.shift(); this.newCamp(r); }
    return this.camps[Math.floor(r() * this.camps.length)];
  }
  private newCamp(r: Rng) {
    let best = AREAS[0], bs = -1;
    for (let k = 0; k < 6; k++) { const a = AREAS[Math.floor(r() * AREAS.length)]; let d = 200; for (const c of this.camps) d = Math.min(d, Math.hypot(a.x - c.x, a.z - c.z)); if (d > bs) { bs = d; best = a; } }
    this.camps.push({ x: best.x, z: best.z });
  }
  /** Somebody stands there already. */
  private taken(s: Spot): boolean {
    for (const o of this.w.fighters.values()) if (o.alive && (o.m.x - s.x) ** 2 + (o.m.z - s.z) ** 2 < 6) return true;
    return false;
  }
  /** Where somebody already lives when a match begins (or is wound forward): people come in small groups, not one per square. */
  seat(r: Rng): Spot | null {
    const at = this.guests.size ? this.anchor(r) : { ...this.camp(r), r0: 0, r1: 70 };
    let best: Spot | null = null, bs = -1e9;
    const look = (s: Spot) => { if (this.taken(s)) return; let q = r() - this.h.crowd(s.x, s.z, 12, 0); for (const g of this.guests.values()) q -= this.rude(g, s.x, s.z); if (q > bs) { bs = q; best = s; } };
    this.h.places.loot.draw(r, at.x, at.z, at.r0, at.r1, 5, look);
    this.h.places.marks.draw(r, at.x, at.z, at.r0, at.r1, 4, look);
    return best;
  }
  /**
   * A person has just jumped off the plane: before his first picture is drawn, bots that nobody can see are moved from the
   * empty far side of the city to the blocks round his landing place.
   */
  welcome(f: Fighter, stage: Stage, r: Rng) {
    const { h, w } = this, m = f.m, idle: { f: Fighter; d: number }[] = [];
    let near = 0, bots = 0;
    for (const o of w.fighters.values()) {
      if (!o.bot || !o.alive) continue;
      bots++;
      const d = Math.hypot(o.m.x - m.x, o.m.z - m.z);
      if (d < REACH) { near++; continue; }
      if (d < 200 || h.brains.get(o.id)?.busy) continue;
      let seen = false;
      for (const q of w.fighters.values()) if (!q.bot && q !== f && Math.hypot(q.m.x - o.m.x, q.m.z - o.m.z) < 190) { seen = true; break; }
      if (!seen) idle.push({ f: o, d });
    }
    let want = Math.min(COMPANY + 2, Math.ceil(bots * 0.45)) - near;
    idle.sort((a, b) => b.d - a.d);
    let c = { x: 0, z: 0 }, left = 0;
    for (const { f: o } of idle) {
      if (want-- <= 0) break;
      // twos and threes, with a street or two between the groups
      if (left-- <= 0) { left = Math.floor(r() * 3); const a = r() * 6.2832, d = 70 + r() * 75; c = { x: m.x + Math.cos(a) * d, z: m.z + Math.sin(a) * d }; }
      let best: Spot | null = null, bs = 1e9;
      const look = (s: Spot) => { if (this.taken(s)) return; const q = r() * 20 + Math.max(0, 55 - Math.hypot(s.x - m.x, s.z - m.z)) * 9 + h.crowd(s.x, s.z, 9, o.id) * 20 - s.tier * 3; if (q < bs) { bs = q; best = s; } };
      h.places.loot.draw(r, c.x, c.z, 0, 45, 5, look);
      h.places.marks.draw(r, c.x, c.z, 0, 45, 5, look);
      const s = best as Spot | null;
      if (!s) continue;
      o.m.para = false;
      stage.place(o, h.nav.x(s.node), h.nav.y(s.node) + 0.03, h.nav.z(s.node));
      h.brains.get(o.id)?.moved();
      aiStats.moved++;
    }
  }
  /** Bots of no use to anyone, far from every person and busy with nothing, leave; new ones then arrive where people are. */
  retire(stage: Stage) {
    const { h, w } = this, now = w.now;
    if (!this.guests.size || now < this.strayAt) return;
    let worst: Fighter | null = null, wd = LOST;
    for (const o of w.fighters.values()) {
      if (!o.bot || !o.alive) continue;
      const d = this.distance(o.m.x, o.m.z);
      if (d < LOST || o.id === w.king || h.brains.get(o.id)?.busy) { this.lostSince.delete(o.id); continue; }
      const t = this.lostSince.get(o.id) ?? now;
      this.lostSince.set(o.id, t);
      if (now - t > 12 && d > wd) { wd = d; worst = o; }
    }
    for (const id of this.lostSince.keys()) if (!w.fighters.has(id)) this.lostSince.delete(id);
    if (worst) { this.strayAt = now + 3; this.lostSince.delete(worst.id); stage.remove(worst); aiStats.retired++; }
  }

  // ================================================================ events
  /** Open, level ground for a rift or a crate: a walk away from people, between them when they are apart. Null when there is none. */
  eventPoint(r: Rng, clearR: number): { x: number; y: number; z: number } | null {
    const { h } = this, all = [...this.guests.values()], nav = h.nav;
    const a = all.length ? all[Math.floor(r() * all.length)].f.m : null, b = all.length > 1 ? all[Math.floor(r() * all.length)].f.m : a;
    const c = a && b ? (Math.hypot(a.x - b.x, a.z - b.z) < 420 ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } : a) : this.camp(r);
    let best = null, bs = -1e9;
    for (let far = 1; far <= 3 && !best; far++) h.places.marks.draw(r, c.x, c.z, 0, 190 * far, 40, (s, d) => {
      if (Math.abs(s.x) > MAP_HX - 25 || Math.abs(s.z) > MAP_HZ - 25) return;
      const q = r() - Math.abs(d - (a ? 115 : 40)) / 130 - Math.max(0, 60 - this.distance(s.x, s.z)) * 0.1;
      if (q <= bs || isQuiet(s.x, s.z, undefined, clearR + 4)) return;
      for (let k = 0; k < 8; k++) if (nav.reach(s.node, Math.cos(k * 0.785), Math.sin(k * 0.785), clearR) < clearR - 0.5) return;
      bs = q; best = { x: s.x, y: s.y, z: s.z };
    });
    return best;
  }
}

/** For the world, which needs nothing else from in here. */
export const directorFor = (w: BotWorld): Director => hubFor(w).director;
