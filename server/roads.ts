/** The road graph for everything that drives: parking places, lanes, routes and the steering that follows them. */
import { MAP_HX, MAP_HZ } from '../shared/constants';
import type { GameMap } from '../shared/map';
import type { Road } from '../shared/map/dhaka/plan';
import { angDelta, clamp, mulberry32, type Rng } from '../shared/math';
import { VEH, newVeh, vehFits, vehForward, type VehInput, type VehKind, type VehState } from '../shared/vehicle';

/** One direction of one road. `next` are the legs that may follow at its end. */
interface Leg { road: Road; from: number; to: number; len: number; p: number[]; next: number[]; rev: number; loop: boolean; /** runs along or over the edge of the playable ground */ edge: boolean }
export interface Spot { x: number; y: number; z: number; yaw: number; /** near a place people land at */ near: boolean }

export class Roads {
  readonly legs: Leg[] = [];
  private out: number[][] = [];
  private nodes: [number, number][] = [];
  private grid = new Map<number, number[]>(); // 40 m cells -> legs
  readonly spots: Spot[] = [];

  constructor(private map: GameMap, areas: readonly { x: number; z: number }[], seed: number) {
    const city = map.city;
    if (!city) return;
    const plan = city.plan;
    this.nodes = plan.nodes; this.out = plan.nodes.map(() => []);
    for (const r of plan.roads) {
      if (r.c > 3) continue;
      const add = (a: number, b: number, pts: readonly [number, number][], rev: number) => {
        const p = lane(pts, r, r.one !== 0); let len = 0;
        for (let i = 2; i < p.length; i += 2) len += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        const id = this.legs.length;
        const edge = p.some((v, i) => Math.abs(v) > (i % 2 ? MAP_HZ : MAP_HX) - 5);
        this.legs.push({ road: r, from: a, to: b, len, p, next: [], rev, loop: !edge, edge });
        this.out[a].push(id);
      };
      const n = this.legs.length, both = r.one === 0;
      if (r.one >= 0) add(r.a, r.b, r.p, both ? n + 1 : -1);
      if (r.one <= 0) add(r.b, r.a, [...r.p].reverse(), both ? n : -1);
    }
    for (const l of this.legs) l.next = this.out[l.to].filter((q) => q !== l.rev);
    // legs that only lead to the edge of the map or into a dead end are not for drivers who never arrive
    for (let again = true; again;) {
      again = false;
      for (const l of this.legs) if (l.loop && !l.next.some((q) => this.legs[q].loop)) { l.loop = false; again = true; }
    }
    this.legs.forEach((l, i) => {
      for (let k = 0; k < l.p.length; k += 2) { const c = cell(l.p[k], l.p[k + 1]), a = this.grid.get(c); if (!a) this.grid.set(c, [i]); else if (a[a.length - 1] !== i) a.push(i); }
    });
    this.park(areas, mulberry32(seed));
  }
  get any() { return this.spots.length > 0; }

  /** Places at the left kerb of a main road where a three-wheeler can stand: off the footpath, away from junctions, in nobody's way. */
  private park(areas: readonly { x: number; z: number }[], r: Rng) {
    const { col, city } = this.map, G = city!.ground, all: (Spot & { a: number; ad: number })[] = [], T = newVeh();
    const busy = this.nodes.map((_, i) => new Set(this.legs.filter((l) => l.from === i || l.to === i).map((l) => l.road)).size);
    for (const l of this.legs) {
      if (l.road.c > 2 || l.road.w < 5 || l.len < 16) continue;
      const o = l.road.w / 2 - 0.95 - laneOff(l.road, l.road.one !== 0);
      for (let s = 9 + r() * 6; s < l.len - 9; s += 11) {
        const q = this.along(l, s), x = q.x + q.dz * o, z = q.z - q.dx * o;
        T.x = x; T.z = z; T.yaw = Math.atan2(-q.dx, -q.dz); T.y = col.ground(x, z, 2, 0.1);
        if (Math.abs(x) > MAP_HX - 9 || Math.abs(z) > MAP_HZ - 9 || T.y > 1.3 || G.sd(G.road, x, z) > -0.75) continue;
        let ok = true;
        for (const [n, end] of [[l.from, 0], [l.to, 0]] as const) if (busy[n] > 2 && Math.hypot(this.nodes[n][0] - x, this.nodes[n][1] - z) < 9 + end) ok = false;
        // both ends of the body on the carriageway, and room for another one to pass
        for (const e of [-1.4, 1.4]) if (G.sd(G.road, x + q.dx * e, z + q.dz * e) > -0.7) ok = false;
        if (!ok || !vehFits(0, T, col, -0.15)) continue;
        const pass = { x: x - q.dz * 2.1, y: T.y, z: z + q.dx * 2.1, yaw: T.yaw };
        if (G.sd(G.road, pass.x, pass.z) > -0.5 || !vehFits(0, pass, col, 0.05)) continue;
        let a = 0, ad = 1e9;
        areas.forEach((c, i) => { const dd = Math.hypot(c.x - x, c.z - z); if (dd < ad) { ad = dd; a = i; } });
        all.push({ x, y: T.y, z, yaw: T.yaw, near: ad < 95, a, ad });
      }
    }
    // spread them out: near every landing place first, the rest along the roads in between
    const chosen: typeof all = [], far = (c: (typeof all)[number], d: number) => chosen.every((q) => Math.hypot(q.x - c.x, q.z - c.z) > d);
    for (let round = 0; round < 4; round++) for (let a = 0; a < areas.length; a++) {
      let best: (typeof all)[number] | null = null, bs = 1e9;
      for (const c of all) if (c.a === a && c.ad > 14 && c.ad < 110) { const s = c.ad + r() * 40; if (s < bs && far(c, 24)) { bs = s; best = c; } }
      if (best) chosen.push(best);
    }
    for (let i = 0, g = 0; i < 70 && g < 2500 && all.length; g++) { const c = all[Math.floor(r() * all.length)]; if (far(c, 38)) { chosen.push(c); i++; } }
    for (const c of chosen) this.spots.push({ x: c.x, y: c.y, z: c.z, yaw: c.yaw, near: c.near });
  }

  /** Point and direction s metres into a leg. */
  private pt = { x: 0, z: 0, dx: 0, dz: 1 };
  along(l: Leg, s: number) {
    const p = l.p, o = this.pt;
    for (let i = 2; i < p.length; i += 2) {
      const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], d = Math.hypot(dx, dz) || 1e-6;
      if (s <= d || i === p.length - 2) { const t = clamp(s / d, 0, 1); o.x = p[i - 2] + dx * t; o.z = p[i - 1] + dz * t; o.dx = dx / d; o.dz = dz / d; return o; }
      s -= d;
    }
    return o;
  }

  /** The leg next to a place; with a heading, one that goes that way. */
  near(x: number, z: number, yaw: number | null, reach = 30, loop = false): number {
    let best = -1, bs = 1e9;
    const R = Math.ceil(reach / 40), cx = Math.floor(x / 40), cz = Math.floor(z / 40), seen = new Set<number>();
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (const i of this.grid.get((cx + a) * 4096 + cz + b) ?? []) {
      if (seen.has(i) || (loop && !this.legs[i].loop)) continue;
      seen.add(i);
      const p = this.legs[i].p;
      for (let k = 2; k < p.length; k += 2) {
        const ax = p[k - 2], az = p[k - 1], dx = p[k] - ax, dz = p[k + 1] - az, l2 = dx * dx + dz * dz || 1e-9, t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
        const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d > reach) continue;
        const s = d + (yaw === null ? 0 : Math.abs(angDelta(yaw, Math.atan2(-dx, -dz))) * 5);
        if (s < bs) { bs = s; best = i; }
      }
    }
    return best;
  }
  /** Shortest way over the graph from the end of one leg to a place, as legs; empty when there is none. */
  path(start: number, x: number, z: number): number[] {
    const goal = this.near(x, z, null, 60);
    if (goal < 0 || start < 0) return [];
    if (goal === start) return [start];
    const L = this.legs, cost = new Map<number, number>([[start, 0]]), prev = new Map<number, number>(), open: [number, number][] = [[0, start]], done = new Set<number>(), g = L[goal].road;
    while (open.length) {
      let b = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[b][0]) b = i;
      const c = open[b][1]; open[b] = open[open.length - 1]; open.pop();
      if (done.has(c)) continue;
      done.add(c);
      if (L[c].road === g) { const o = [c]; for (let k = prev.get(c); k !== undefined; k = prev.get(k)) o.unshift(k); return o; }
      if (done.size > 1500) break;
      const turn = L[c].next.length ? L[c].next : L[c].rev >= 0 ? [L[c].rev] : [];
      for (const n of turn) {
        if (L[n].edge && L[n].road !== g) continue;
        const w = cost.get(c)! + L[n].len * (L[n].road.c > 2 ? 1.5 : 1) + 3;
        if (w >= (cost.get(n) ?? 1e9)) continue;
        cost.set(n, w); prev.set(n, c);
        open.push([w + Math.hypot(this.nodes[L[n].to][0] - x, this.nodes[L[n].to][1] - z), n]);
      }
    }
    return [];
  }
  /** Any way on, main roads and straight ahead preferred. */
  wander(leg: number, r: Rng): number {
    const l = this.legs[leg], c = l.next.filter((n) => this.legs[n].loop);
    if (!c.length) return l.next.length ? l.next[Math.floor(r() * l.next.length)] : l.rev;
    const n = l.p.length, hx = l.p[n - 2] - l.p[n - 4], hz = l.p[n - 1] - l.p[n - 3], hl = Math.hypot(hx, hz) || 1;
    let best = c[0], bs = -1e9;
    for (const i of c) {
      const q = this.legs[i], dx = q.p[2] - q.p[0], dz = q.p[3] - q.p[1], dot = (dx * hx + dz * hz) / (hl * (Math.hypot(dx, dz) || 1));
      const s = dot * 1.2 - (q.road.c > 2 ? 2.2 : q.road.c * 0.2) - (dot < -0.5 ? 2 : 0) + r() * 2.2;
      if (s > bs) { bs = s; best = i; }
    }
    return best;
  }
}
const cell = (x: number, z: number) => Math.floor(x / 40) * 4096 + Math.floor(z / 40);
/** Bangladesh drives on the left: how far a lane lies from the middle line. */
const laneOff = (r: Road, one: boolean) => (one ? Math.max(0, r.w / 2 - 2.6) * 0.5 : clamp(r.w / 4, 0.95, 2));
function lane(pts: readonly [number, number][], r: Road, one: boolean): number[] {
  const off = laneOff(r, one), o: number[] = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    o.push(pts[i][0] + (dz / l) * off, pts[i][1] - (dx / l) * off);
  }
  return o;
}

/** Follows a chain of legs. The world extends the chain and adds what is in the way. */
export class Route {
  legs: number[] = [];
  private seg = 2;
  /** Distance to the end of the known chain, roughly. */
  left = 0;
  done = false;
  /** Sideways shift of the line, to get past something (positive = to the right). */
  dodge = 0;
  constructor(private roads: Roads) {}
  set(legs: number[]) { this.legs = legs; this.seg = 2; this.done = !legs.length; }
  /** Start in the middle of the first leg, where the vehicle is. */
  snap(x: number, z: number) {
    const p = this.roads.legs[this.legs[0]].p; let bs = 1e9;
    for (let k = 2; k < p.length; k += 2) {
      const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], t = clamp(((x - p[k - 2]) * dx + (z - p[k - 1]) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1), d = Math.hypot(x - p[k - 2] - dx * t, z - p[k - 1] - dz * t);
      if (d < bs) { bs = d; this.seg = k; }
    }
  }
  /** Writes steering into `i` for a speed of at most `want` and returns the angle to the line. */
  steer(s: VehState, k: VehKind, want: number, i: VehInput): number {
    const L = this.roads.legs, v = Math.max(0, vehForward(s));
    let look = 2.6 + v * 0.55, x = s.x, z = s.z, dx = 0, dz = 1, first = true, t0 = 0;
    for (let guard = 0; guard < 40; guard++) {
      const leg = L[this.legs[0]]; if (!leg) { this.done = true; break; }
      const p = leg.p;
      if (this.seg >= p.length) { this.legs.shift(); this.seg = 2; if (!this.legs.length) { this.done = true; break; } continue; }
      const a = this.seg, ex = p[a] - p[a - 2], ez = p[a + 1] - p[a - 1], l2 = ex * ex + ez * ez || 1e-9, t = ((s.x - p[a - 2]) * ex + (s.z - p[a - 1]) * ez) / l2;
      if (t >= 1 && first) { this.seg += 2; continue; }
      t0 = clamp(t, 0, 1); first = false;
      break;
    }
    if (this.done) { i.gas = 0; i.brake = true; return 0; }
    // walk the look-ahead point down the chain; corners are cut a little because it jumps from lane to lane
    let li = 0, a = this.seg, rest = look;
    for (let guard = 0; guard < 60; guard++) {
      const p = L[this.legs[li]].p, ex = p[a] - p[a - 2], ez = p[a + 1] - p[a - 1], l = Math.hypot(ex, ez) || 1e-6, here = l * (1 - t0);
      x = p[a - 2] + ex * Math.min(1, t0 + rest / l); z = p[a - 1] + ez * Math.min(1, t0 + rest / l); dx = ex / l; dz = ez / l;
      if (rest <= here) break;
      rest -= here; t0 = 0; a += 2;
      if (a >= p.length) { if (li + 1 >= this.legs.length) break; li++; a = 2; }
    }
    this.left = Math.hypot(x - s.x, z - s.z) + (li + 1 < this.legs.length ? 99 : 0);
    x += -dz * this.dodge; z += dx * this.dodge;
    const e = angDelta(s.yaw, Math.atan2(-(x - s.x), -(z - s.z)));
    i.steer = clamp(-e * 1.9, -1, 1);
    // sharp corners slowly
    const slow = want * clamp(1.15 - Math.abs(e) * 0.95, 0.28, 1);
    i.gas = v < slow ? clamp((slow - v) * 0.9 + slow / VEH[k].top, 0, 1) : 0; i.brake = v > slow + 1.6;
    return e;
  }
}
