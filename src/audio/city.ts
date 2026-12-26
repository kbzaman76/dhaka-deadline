/**
 * What Dhaka sounds like where you stand: far traffic, the road round the corner, leaves, water, tea stalls, standing buses, rooms with a fan,
 * and now and then a horn, a rickshaw bell, a crow. Beds are flat loops whose swells are played live; everything with a shape of its own is a
 * one-shot thrown at a real road, tree or stall at a random moment, so nothing comes round twice the same.
 */
import type { AudioApi } from '../contracts';
import type { City } from '../../shared/map/dhaka/city';
import { MAP_HX, MAP_HZ } from '../../shared/map/dhaka/frame';
import type { AudioDebug } from './audio';
import { FAN, type Bank } from './bank';
import { Budget, Ear, Loop, Shots } from './city-kit';
import type { Engine } from './engine';
import { Metro } from './metro';

const CELL = 16, GW = Math.ceil((MAP_HX * 2) / CELL) + 1, GH = Math.ceil((MAP_HZ * 2) / CELL) + 1;
type Grid = Float32Array;

/** The town in 16 m squares: how much traffic is near, how many trees; and lists of the things that make a sound where they stand. */
export class Lay {
  readonly traffic: Grid = new Float32Array(GW * GH); readonly leaf: Grid = new Float32Array(GW * GH);
  readonly shore: Grid; readonly stalls: Grid; readonly buses: Grid;
  constructor(private readonly city: City) {
    const put = (g: Grid, x: number, z: number, v: number) => { const i = Math.round((x + MAP_HX) / CELL), j = Math.round((z + MAP_HZ) / CELL); if (i >= 0 && j >= 0 && i < GW && j < GH) g[j * GW + i] += v; };
    for (const r of city.plan.roads) if (r.c <= 2) { const w = [1, 0.75, 0.25][r.c]; for (let s = 1; s < r.p.length; s++) { const [ax, az] = r.p[s - 1], [bx, bz] = r.p[s], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 8); for (let k = 0; k < n; k++) put(this.traffic, ax + ((bx - ax) * (k + 0.5)) / n, az + ((bz - az) * (k + 0.5)) / n, (w * l) / n); } }
    for (const v of city.veg) put(this.leaf, v.x, v.z, 1);
    const blur = (g: Grid, times: number) => { const t = new Float32Array(g.length); for (let q = 0; q < times; q++) { t.set(g); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += t[Math.min(GH - 1, Math.max(0, j + b)) * GW + Math.min(GW - 1, Math.max(0, i + a))] * (a && b ? 0.7 : a || b ? 1 : 1.3); g[j * GW + i] = s / 8.1; } } };
    const green = new Float32Array(GW * GH), G = city.ground; for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) green[j * GW + i] = G.sd(G.green, i * CELL - MAP_HX, j * CELL - MAP_HZ) < 0 ? 1 : 0;
    blur(this.traffic, 3); blur(this.leaf, 1); blur(green, 2);
    for (let i = 0; i < green.length; i++) { this.traffic[i] = Math.min(1, Math.pow(this.traffic[i] / 26, 0.75)) * (1 - 0.6 * green[i]); this.leaf[i] = Math.min(1, Math.max(this.leaf[i] / 2.2, green[i] * 0.55)); }
    const shore: number[] = []; for (const w of city.plan.water) for (let s = 0; s < w.p.length; s++) { const [ax, az] = w.p[s], [bx, bz] = w.p[(s + 1) % w.p.length], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 9); for (let k = 0; k < n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; if (Math.abs(x) < MAP_HX && Math.abs(z) < MAP_HZ) shore.push(x, 0.4, z); } }
    this.shore = Float32Array.from(shore); const of = (re: RegExp, up: number) => Float32Array.from(city.props.filter((p) => re.test(p.k)).flatMap((p) => [p.x, p.y + up, p.z]));
    this.stalls = of(/tong$|^stove$/, 1); this.buses = of(/^street-(bus|decker)$/, 1);
  }
  at(g: Grid, x: number, z: number): number {
    const u = Math.min(GW - 1.001, Math.max(0, (x + MAP_HX) / CELL)), v = Math.min(GH - 1.001, Math.max(0, (z + MAP_HZ) / CELL)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GW + i;
    return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + GW] * (1 - a) + g[k + GW + 1] * a) * b;
  }
  road(x: number, z: number): number { return this.city.ground.sd(this.city.ground.road, x, z); }
}
/** Index of the nearest x, y, z triple within max metres, or -1. */
function nearest(l: Grid, x: number, y: number, z: number, max: number): number {
  let b = max * max, k = -1; for (let i = 0; i < l.length; i += 3) { const dx = l[i] - x, dz = l[i + 2] - z; let d = dx * dx + dz * dz; if (d < b) { const dy = l[i + 1] - y; d += dy * dy; if (d < b) { b = d; k = i; } } } return k;
}

/** One kind of passing sound: how often on average, seconds, where everything about the place speaks for it. */
interface Kind { id: string; n: number; every: number; bird: boolean; gain: number; ref: number; max: number; pow: number }
const kind = (id: string, n: number, every: number, gain: number, ref: number, max: number, pow = 1, bird = false): Kind => ({ id, n, every, gain, ref, max, pow, bird });
const HORN = 0, BELL = 1, PASS = 2, CROW = 3, KITE = 4, MYNA = 5, SPARROW = 6, DOEL = 7, CLINK = 8;
const KINDS = [
  kind('c_horn', 5, 2.9, 0.95, 12, 330, 0.9), kind('c_bell', 3, 9, 0.9, 9, 160), kind('c_pass', 2, 13, 0.7, 14, 260, 0.9), kind('c_crow', 4, 7.5, 0.95, 11, 170, 0.9, true), kind('c_kite', 1, 38, 0.9, 35, 320, 0.9, true),
  kind('c_myna', 2, 9, 0.8, 8, 90, 1, true), kind('c_spar', 2, 8, 0.8, 7, 70, 1, true), kind('bird', 3, 24, 1.1, 60, 300, 1, true), kind('c_clink', 3, 2.6, 1, 4, 34),
];
const HORN_ODDS = [0.3, 0.46, 0.76, 0.92, 1]; // car, bus, three-wheeler, motorbike, truck

export interface CitySound {
  /** Every frame instead of loop('ambient'). now: world time. c: camera and its yaw. b: feet of my body, NaN when I have none. level 0..1. */
  frame(now: number, cx: number, cy: number, cz: number, yaw: number, bx: number, by: number, bz: number, level: number): void;
}

/** The working part, on a live or an offline context. */
export class Town {
  readonly ear = new Ear(); readonly use: Budget; readonly metro: Metro; open = 1;
  private readonly out: GainNode; private readonly air: BiquadFilterNode; private readonly shots: Shots; private readonly low: boolean;
  private readonly hum: Loop; private readonly road: Loop; private readonly leaf: Loop; private readonly room: Loop; private readonly talk: Loop; private readonly lake: Loop; private readonly bus: Loop;
  /** How many of each kind have sounded, for the test page. */
  readonly count = new Uint16Array(KINDS.length);
  private readonly next = new Float64Array(KINDS.length); private readonly was = new Int8Array(KINDS.length).fill(-1); private gap = 0;
  private last = -1; private due = 0; private part = 0; private readonly at = [0, 0, 0]; private step = 0; private lv = 0; private fc = 0; private readonly rays = new Uint8Array(10); private hold = false;
  private iStall = -1; private iShore = -1; private iBus = -1;
  // slow live movement: value, goal, time of the next goal
  private readonly sw = [1, 1, 1, 0]; private readonly go = [1, 1, 1, 0]; private readonly when = [0, 0, 0, 0];
  constructor(private readonly ctx: BaseAudioContext, private readonly eng: Pick<Engine, 'amb' | 'sfx' | 'loudAt' | 'stepAt'>, private readonly bank: Bank, private readonly city: City, private readonly lay: Lay, o: { low?: boolean; rand?: () => number } = {}) {
    const rand = this.rand = o.rand ?? Math.random; this.low = !!o.low; this.use = new Budget(this.low ? 5 : 8);
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(eng.amb); this.air = ctx.createBiquadFilter(); this.air.type = 'lowpass'; this.air.Q.value = 0.3; this.air.frequency.value = this.fc = 18000; this.air.connect(this.out);
    const loop = (id: string, vary: number, tone = false, to: AudioNode = this.air, beat = 0) => new Loop(ctx, bank, this.use, rand, id, to, tone, vary, beat);
    this.hum = loop('l_chum', 0.07); this.road = loop('l_croad', 0.1); this.leaf = loop('l_cleaf', 0.1); this.room = loop('l_croom', 0, false, this.out, FAN); this.talk = loop('l_ctalk', 0.07, true); this.lake = loop('l_clake', 0.1, true); this.bus = loop('l_cbus', 0.02, true);
    this.shots = new Shots(ctx, bank, this.use, this.ear, this.low ? 2 : 4); this.metro = new Metro(ctx, bank, this.use, rand, this.ear, this.shots, this.out, eng.sfx, this.low ? 1 : 2);
  }
  private readonly rand: () => number;

  /** The work of a tick is dealt out over three frames, so no single frame pays for all of it; each part comes round about 20 times a second. */
  frame(now: number, cx: number, cy: number, cz: number, yaw: number, bx: number, by: number, bz: number, level: number): void {
    const t = this.ctx.currentTime, first = this.last < 0; if (first) { this.last = t; this.due = 3; for (let k = 0; k < KINDS.length; k++) this.next[k] = t + 0.6 + this.rand() * Math.min(9, KINDS[k].every); }
    this.due = Math.min(3, this.due + (t - this.last) * 61); this.last = t; const E = this.ear; E.set(cx, cy, cz, yaw);
    for (; this.due >= 1; this.due--) {
      const k = this.part, dt = Math.min(0.5, t - this.at[k]); this.at[k] = t; this.part = (k + 1) % 3;
      if (k === 0) {
        this.step++; if (level !== this.lv) this.out.gain.setTargetAtTime(this.lv = level, t, 0.4);
        const mine = bx === bx; this.feel(mine ? bx : cx, mine ? by + 1.4 : cy, mine ? bz : cz, first);
        const open = this.open, fc = 480 + 17500 * open * open; if (Math.abs(fc - this.fc) > this.fc * 0.03) this.air.frequency.setTargetAtTime(this.fc = fc, t, 0.18);
        for (let i = 0; i < 4; i++) { if (t > this.when[i]) { this.when[i] = t + 1.6 + this.rand() * 4.5; this.go[i] = i === 3 ? this.rand() * 0.7 - 0.35 : 0.5 + 0.75 * this.rand(); } this.sw[i] += (this.go[i] - this.sw[i]) * dt * 0.55; }
        this.beds(cx, cy, cz, open);
      } else if (k === 1) this.metro.tick(t, now, this.open, bx, by, bz, 1);
      else { this.shots.update(dt); if (level > 0.02) this.chance(t, cx, cy, cz, this.open); }
    }
  }

  /** One look a tick, round and round: is there a roof close above, are there walls. */
  private feel(x: number, y: number, z: number, all: boolean): void {
    const R = this.rays, C = this.city.col;
    for (let q = 0; q < (all ? 10 : 1); q++) { const i = all ? q : this.step % 10, a = (i * Math.PI) / 4; R[i] = i < 8 ? (C.raycast(x, y, z, Math.cos(a), 0, Math.sin(a), 13) ? 1 : 0) : C.raycast(x + (i - 8) * 0.7, y, z + (i - 8) * 0.5, 0, 1, 0, 7) ? 1 : 0; }
    let w = 0; for (let i = 0; i < 8; i++) w += R[i]; const roof = (R[8] + R[9]) / 2, shut = roof * Math.min(1, Math.max(0, (w - 2.5) / 5)), to = 1 - 0.92 * shut;
    this.open += (to - this.open) * (all ? 1 : 0.12);
  }

  private beds(x: number, y: number, z: number, open: number): void {
    const L = this.lay, E = this.ear, tr = L.at(L.traffic, x, z), gx = L.at(L.traffic, x + 20, z) - L.at(L.traffic, x - 20, z), gz = L.at(L.traffic, x, z + 20) - L.at(L.traffic, x, z - 20), l = Math.hypot(gx, gz) + 0.12, side = (E.right(gx, gz) / l) * 0.34, high = Math.min(1, Math.max(0, (y - 6) / 40)), inside = 0.55 + 0.45 * open, S = this.sw;
    if (this.step % 10 === 1) { this.iStall = nearest(L.stalls, x, y, z, 36); this.iShore = nearest(L.shore, x, y, z, 42); this.iBus = nearest(L.buses, x, y, z, 40); }
    // one voice stays free for passing sounds, two for every train near, one for each of its horns and chimes; when they run out the least telling beds fall silent
    this.left = this.use.cap - 1 - this.metro.need - this.shots.kept;
    this.hum.set(this.give((0.26 + 0.74 * Math.max(tr, high * 0.75)) * (0.85 + 0.15 * S[0]) * inside), side * 0.6, 0.5);
    const shut = 1 - open; this.room.set(this.give(shut < 0.25 ? 0 : (shut - 0.15) * 1.15), 0, 0.35);
    const road = Math.pow(tr, 1.25) * S[1] * (1 - 0.7 * high) * inside; this.road.set(this.give(road < 0.06 ? 0 : road), Math.max(-0.7, Math.min(0.7, side + S[3])), 0.5);
    this.spot(this.talk, L.stalls, this.iStall, 1, 3.6, 36); this.spot(this.lake, L.shore, this.iShore, S[0], 5, 42);
    const leaf = Math.pow(L.at(L.leaf, x, z), 0.8) * (0.35 + 0.65 * S[2]) * (1 - high) * open; this.leaf.set(this.give(leaf < 0.08 ? 0 : leaf), 0, 0.7);
    this.spot(this.bus, L.buses, this.iBus, 1, 5, 40);
  }
  private left = 0;
  private give(level: number): number { return level >= 0.012 && this.left-- > 0 ? level : 0; }
  private spot(q: Loop, l: Grid, i: number, g: number, ref: number, max: number): void {
    if (i < 0) { q.set(0, 0, 0.3); return; } const E = this.ear; E.place(l[i], l[i + 1], l[i + 2], ref, max); q.set(this.give(g * E.att), E.pan * 0.85, 0.15, Math.min(12000, E.fc));
  }

  private chance(t: number, x: number, y: number, z: number, open: number): void {
    // while somebody walks close by, and right after shots, the town holds its breath; birds stay away longer
    const birds = t - this.eng.loudAt > 5; if (t - this.eng.stepAt < 1.1 || t - this.eng.loudAt < 0.6 || this.metro.due < 12) { this.hold = true; return; } if (t < this.gap) return;
    if (this.hold) { this.hold = false; this.gap = t + 0.2 + 0.5 * this.rand(); return; }
    const k = this.step % KINDS.length; if (t < this.next[k]) return; const K = KINDS[k]; if (K.bird && (!birds || open < 0.3)) return;
    const ok = this.use.n < this.use.cap && this.throw(k, K, x, y, z), r = this.rand(), slow = k <= PASS ? 2.6 - 1.6 * this.lay.at(this.lay.traffic, x, z) : 1; this.next[k] = t + (ok ? K.every * slow * (0.3 + 1.4 * r * r + 0.3 * this.rand()) : 0.7 + r); if (ok) this.gap = t + 0.25 + 0.8 * this.rand();
  }
  /** Finds a fitting place for a sound and starts it there. */
  private throw(k: number, K: Kind, x: number, y: number, z: number): boolean {
    const L = this.lay, R = this.rand, leaf = L.at(L.leaf, x, z), from = [55, 26, 45, 14, 60, 9, 8, 22][k] ?? 0, to = [180, 95, 115, 72, 130, 42, 30, 62][k] ?? 0;
    if (k === CLINK) { const i = this.iStall; if (i < 0) return false; return this.start(k, K, L.stalls[i] + R() - 0.5, L.stalls[i + 1], L.stalls[i + 2] + R() - 0.5, 0.55 + 0.45 * R(), 0.05, 0, 0); }
    if ((k === MYNA && R() > leaf * 1.6) || (k === DOEL && leaf < 0.45) || (k === SPARROW && R() > 0.35 + leaf) || (k === CROW && R() > 0.65 + leaf)) return false;
    for (let q = 0; q < 5; q++) {
      const a = R() * Math.PI * 2, d = from + (to - from) * R(), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, h = k === CROW ? 8 + 14 * R() : k === KITE ? 38 + 30 * R() : k > KITE ? 2.5 + 5 * R() : 1.2;
      if (k <= PASS) { const m = L.at(L.traffic, px, pz); if (k === BELL ? L.road(px, pz) > 1.5 && m < 0.5 : m < (k === HORN ? 0.34 : 0.28)) continue; }
      // something that drives by crosses in front of you
      const w = k === PASS ? (R() < 0.5 ? -9 : 9) : 0, cross = w * 3.7; return this.start(k, K, px + Math.sin(a) * cross, h, pz - Math.cos(a) * cross, 0.65 + 0.35 * R(), k === HORN ? 0.075 : k === PASS ? 0.12 : 0.055, -Math.sin(a) * w, Math.cos(a) * w);
    }
    return false;
  }
  private start(k: number, K: Kind, x: number, y: number, z: number, g: number, jit: number, vx: number, vz: number): boolean {
    let v = 0; if (k === HORN) { const r = this.rand(); while (HORN_ODDS[v] < r) v++; } else { v = (this.rand() * K.n) | 0; if (v === this.was[k]) v = (v + 1) % K.n; }
    if (!this.shots.play(K.id + v, this.air, K.gain * g, 1 + (this.rand() * 2 - 1) * jit, x, y, z, K.ref, K.max, K.pow, 0, 20000, vx, vz)) return false; this.was[k] = v; this.count[k]++; return true;
  }
}

/** Joins the running mixer as soon as there is one. Everything it makes goes through the mixer's own volume, mute and ducking. */
export function createCitySound(audio: AudioApi, city: City, quality: 'low' | 'mid' | 'high'): CitySound & { readonly town: Town | null } {
  const dbg = (audio as AudioApi & { debug: AudioDebug }).debug, lay = new Lay(city); let town: Town | null = null;
  return {
    frame(now, cx, cy, cz, yaw, bx, by, bz, level) {
      const c = dbg.ctx, e = dbg.engine; if (!c || !e || c.state !== 'running') return;
      town ??= new Town(c, e, dbg.bank, city, lay, { low: quality === 'low' }); town.frame(now, cx, cy, cz, yaw, bx, by, bz, level);
    },
    get town() { return town; },
  };
}
