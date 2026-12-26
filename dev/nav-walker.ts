/**
 * A stand-in for somebody who plays: lands in an area, looks for a gun, then walks typical routes and fights whoever turns up.
 * It aims and moves with the bots' own hands but does not know what they know: it never goes toward noise, rifts or rich people.
 */
import { BotBrain } from '../server/ai/brain';
import { hubFor } from '../server/ai/hub';
import type { Spot } from '../server/ai/places';
import type { Ent, World } from '../server/world';
import { AREAS } from '../shared/map';
import { SKIN_COUNT } from '../shared/skins';
import { mulberry32, type Rng } from '../shared/math';

export type Route = 'search' | 'cross' | 'stay';
export const ROUTES: Route[] = ['search', 'cross', 'stay']; // house to house, straight through the city, round one quarter

export interface Life {
  route: Route; landedAt: number; lastAt: number; firstAt: number; meets: number[]; alone: number; ticks: number; far80: number; close: number;
  seen: Map<number, number>;
}
export class Walker {
  f: Ent | null = null;
  life: Life | null = null;
  readonly lives: Life[] = [];
  private r: Rng;
  private backAt = 0;
  private area = AREAS[0];
  private n = 0;
  constructor(readonly w: World, readonly id: number, seed: number) { this.r = mulberry32(seed * 7919 + id); this.backAt = id * 1.7; }

  /** After every world tick. */
  tick() {
    const { w } = this, W = w as any;
    if (this.f && !this.f.alive) { this.f = null; this.life = null; this.backAt = w.now + 6; }
    if (!this.f) { if (w.now >= this.backAt) this.enter(); return; }
    const f = this.f, m = f.m, l = this.life!;
    if (m.para) return;
    if (!l.landedAt) l.landedAt = w.now;
    l.lastAt = w.now;
    if (W.tickN % 5) return;
    l.ticks++;
    let near = 1e9;
    for (const o of w.fighters.values()) {
      if (o === f || !o.alive) continue;
      const d = Math.hypot(o.m.x - m.x, o.m.z - m.z);
      near = Math.min(near, d);
      if (d > 75) continue;
      // somebody he can see, or who is shooting at him
      const ahead = (-(o.m.x - m.x) * Math.sin(f.yaw) - (o.m.z - m.z) * Math.cos(f.yaw)) / (d + 0.01);
      const met = (w.now - f.hurtAt < 0.5 && f.hurtBy === o.id) || ((ahead > 0.45 || d < 6) && !o.m.para && w.sees(f, o));
      if (!met) continue;
      if (!l.firstAt) l.firstAt = w.now;
      if (w.now - (l.seen.get(o.id) ?? -99) > 20) l.meets.push(w.now);
      l.seen.set(o.id, w.now);
    }
    if (near > 80) l.far80++;
  }
  private enter() {
    const { w, r } = this, W = w as any, route = ROUTES[(this.id + this.n++) % ROUTES.length];
    this.area = AREAS[Math.floor(r() * AREAS.length)];
    const f: Ent = W.makeEnt(`walker${this.id}`, Math.floor(r() * SKIN_COUNT), false);
    W.dropIn(f, this.area.id);
    this.f = f;
    const l: Life = (this.life = { route, landedAt: 0, lastAt: 0, firstAt: 0, meets: [], alone: 0, ticks: 0, far80: 0, close: 0, seen: new Map() });
    this.lives.push(l);
    const b: any = (f.brain = new BotBrain(w, f, Math.floor(r() * 2 ** 31))), hub = hubFor(w);
    hub.brains.delete(f.id); hub.peers.delete(f.id);
    b.p.skill = 0.45; b.landSet = true; b.landX = this.area.x; b.landZ = this.area.z;
    b.wants = () => true; // people shoot at whom they see
    b.hear = () => { b.heardT = w.now; b.din.t = -99; };
    let way: Spot[] = [];
    b.choose = () => {
      const armed = f.guns[0] || f.guns[1];
      if (!armed || route === 'search') {
        const it = b.bestItem(armed ? 22 : 45, armed ? 1.6 : 0.35);
        if (it && b.goItem(it)) return;
        return b.tour();
      }
      if (!way.length) {
        // on to the next place; "stay" keeps round the one he landed at
        const to = route === 'stay' ? this.area : AREAS[Math.floor(r() * AREAS.length)];
        hub.places.marks.draw(r, to.x, to.z, 0, route === 'stay' ? 110 : 60, 1, (s) => way.push(s));
        if (!way.length) return b.tour();
      }
      const s = way.pop()!;
      if (!b.setGoal('walk', 0, s.node, s.x, s.z, 200)) b.tour();
    };
    // the same as World.onSpawn for somebody with a connection
    if (w.fighters.size >= 25) {
      let worst: Ent | null = null, wd = 160;
      for (const o of w.fighters.values()) {
        if (!o.bot || o.kills > 1 || o.id === w.king) continue;
        let d = Infinity;
        for (const q of w.fighters.values()) if (!q.bot) d = Math.min(d, Math.hypot(q.m.x - o.m.x, q.m.z - o.m.z));
        if (d > wd) { wd = d; worst = o; }
      }
      if (worst && [...w.fighters.values()].filter((o) => o.bot).length > 12) W.remove(worst);
    }
    W.enter(f);
  }
}
