import type { Fighter } from '../api';
import type { Rng } from '../../shared/math';
import { VEH } from '../../shared/vehicle';
import { aiStats, type Hub } from './hub';
import { F_LINK, F_LOW, F_RAMP, F_TIGHT, F_INDOOR, F_RAIL } from './nav';

const WALK = 0, HOP = 1, DROP = 2;

/** Gets one body from where it is to a node: plans in legs, follows the path, notices when it is not getting anywhere. */
export class Mover {
  goal = -1;
  /** Unit direction wanted this tick, zero when standing. */
  dx = 0; dz = 0;
  jump = false;
  /** Low ceiling here or just ahead. */
  low = false;
  arrived = false;
  failed = false;
  /** Length of the route when it was found, metres; 0 = short enough to go without one. */
  trip = 0;
  /** Metres left on the current leg. */
  left = 0;
  private route = new Int32Array(512);
  private rn = 0;
  private whole = false; // the route list reaches the goal
  private long = false; // too far or too twisted for one leg
  private readonly salt: number;
  private wp = new Int32Array(72);
  private wk = new Uint8Array(72);
  private wn = 0;
  private wi = 0;
  private need = false;
  private final = false;
  private misses = 0;
  private planAt = 0;
  // stuck watch
  private sx = 0; private sz = 0; private sAt = 0; private wanted = 0;
  private level = 0;
  private dodgeUntil = 0; private dodgeX = 0; private dodgeZ = 0;

  constructor(private h: Hub, private f: Fighter, private r: Rng) { this.salt = Math.floor(r() * 1e9); }

  get busy() { return this.goal >= 0 && !this.arrived && !this.failed; }

  go(node: number) {
    if (node < 0) { this.failed = true; return; }
    if (node === this.goal && !this.failed) { if (this.arrived) this.arrived = false; else return; }
    const nav = this.h.nav, near = this.goal >= 0 && this.wn > 0 && Math.hypot(nav.x(node) - nav.x(this.goal), nav.z(node) - nav.z(this.goal)) < 6;
    this.goal = node; this.arrived = false; this.failed = false; this.need = true; this.misses = 0;
    this.rn = 0; this.long = false; this.trip = 0;
    if (!near) this.wn = this.wi = 0; // keep walking the old path until the new one is ready only if it still makes sense
  }
  stop() { this.goal = -1; this.wn = this.wi = 0; this.need = false; this.arrived = false; this.failed = false; this.dx = this.dz = 0; this.level = 0; this.wanted = 0; }

  private plan(now: number) {
    const h = this.h, nav = h.nav, m = this.f.m;
    this.need = false;
    this.planAt = now;
    let a = nav.at(m.x, m.y, m.z);
    if (a < 0) a = nav.nearest(m.x, m.y, m.z, 1.2, false);
    // off the map of walkable ground (a closed roof, a railing, a quiet place): leave by the shortest way
    if (a < 0 || (!nav.ok(a) && !nav.leads(a))) {
      a = nav.nearest(m.x, m.y, m.z, 9);
      if (a < 0) a = nav.nearest(m.x, m.y, m.z, 45);
      // standing on a roof without stairs: what lies under that roof is close by but out of reach, so over the edge into the open
      if (a >= 0 && nav.y(a) < m.y - 2.2 && nav.flags[a] & (F_INDOOR | F_RAIL)) { const o = nav.nearest(m.x, m.y, m.z, 45, true, F_INDOOR | F_RAIL); if (o >= 0) a = o; }
      if (a < 0) { this.failed = true; aiStats.fails++; return; }
      this.wp[0] = a; this.wk[0] = m.y < nav.y(a) - 0.45 ? HOP : DROP; this.wn = 1; this.wi = 0; this.final = false;
      return;
    }
    const g = this.goal, d = Math.hypot(nav.x(a) - nav.x(g), nav.z(a) - nav.z(g));
    if (a === g) { this.arrived = true; this.wn = 0; return; }
    if (d < 32 && Math.abs(nav.y(a) - nav.y(g)) < 2.2 && !this.long) {
      const s = nav.search(a, g, 1400);
      h.budget -= nav.work + 40; aiStats.searches++; aiStats.expand += nav.work;
      if (s === 2) { this.smooth(); this.final = true; return; }
      this.long = this.need = true; // round a few corners: ask for a route, but not in the same tick
      this.planAt = now - 0.2;
      return;
    }
    const ra = nav.region(a);
    let ri = -1;
    for (let i = 0; i < this.rn; i++) if (this.route[i] === ra) ri = i;
    if (ri < 0 || (ri === this.rn - 1 && !this.whole)) {
      const r = h.route(this, a, g, this.salt);
      if (r === 0) { this.need = true; this.planAt = now - 0.2; return; }
      if (r === 2) { this.failed = true; aiStats.fails++; return; }
      this.rn = r.outN; this.whole = r.whole;
      this.route.set(r.out.subarray(0, r.outN));
      ri = 0; this.trip = 0;
      for (let i = 1, p = a; i < this.rn; i++) { const n = nav.regRep[this.route[i]]; if (n >= 0) { this.trip += Math.hypot(nav.x(n) - nav.x(p), nav.z(n) - nav.z(p)); p = n; } }
    }
    // about 24 m ahead, measured along the way
    let ti = ri, far = 0, px = nav.x(a), py = nav.y(a), pz = nav.z(a);
    while (ti < this.rn - 1 && (far < 21 || ti < ri + 1)) {
      const n = nav.regRep[this.route[++ti]];
      if (n >= 0) { far += Math.hypot(nav.x(n) - px, (nav.y(n) - py) * 2, nav.z(n) - pz); px = nav.x(n); py = nav.y(n); pz = nav.z(n); }
    }
    const t = ti >= this.rn - 1 && this.whole ? g : nav.regRep[this.route[ti]];
    let s: number = nav.search(a, t, 900), work = nav.work;
    if (s !== 2) { nav.corridor(this.route, ri, ti); s = nav.search(a, t, 2600, true); work += nav.work; }
    h.budget -= work + 40; aiStats.searches++; aiStats.expand += work;
    if (s === 0 || (s === 1 && ++this.misses > 3)) { this.failed = true; aiStats.fails++; return; }
    this.smooth();
    this.final = s === 2 && t === g;
    if (this.final) this.long = false;
  }

  private kind(a: number, b: number): number {
    const nav = this.h.nav, dy = nav.y(b) - nav.y(a);
    if (Math.abs(nav.cx(a) - nav.cx(b)) <= 1 && Math.abs(nav.cz(a) - nav.cz(b)) <= 1 && Math.abs(dy) <= 0.73 && !nav.isLink(a, b)) return WALK;
    return dy < -0.4 ? DROP : HOP;
  }

  /** Turn the raw node path into a few straight walks. */
  private smooth() {
    const nav = this.h.nav, o = nav.out, n = nav.outN;
    let i = 0;
    this.wn = 0; this.wi = 0;
    while (i < n - 1 && this.wn < this.wp.length - 1) {
      const k0 = this.kind(o[i], o[i + 1]);
      if (k0 !== WALK) {
        if (this.wn === 0 || this.wp[this.wn - 1] !== o[i]) this.put(o[i], WALK);
        this.put(o[++i], k0);
        continue;
      }
      let good = i + 1, lim = Math.max(1.6, nav.cost(o[i + 1]));
      for (let k = i + 2; k < n; k++) {
        if (nav.flags[o[k - 1]] & F_LINK && this.kind(o[k - 1], o[k]) !== WALK) { if (good < k - 1 && nav.line(o[i], o[k - 1], lim)) good = k - 1; break; }
        lim = Math.max(lim, nav.cost(o[k]));
        if ((k - i) % 4 && k !== n - 1 && !(nav.flags[o[k]] & F_TIGHT)) continue;
        if (nav.line(o[i], o[k], lim)) good = k; else if (k - good > 5) break;
      }
      i = good;
      this.put(o[i], WALK);
    }
    if (n === 1) this.put(o[0], WALK);
  }
  private put(n: number, k: number) { if (this.wn < this.wp.length) { this.wp[this.wn] = n; this.wk[this.wn++] = k; } }

  /** Slow checks, a few times a second. */
  think(now: number) {
    if (!this.busy || this.wn === 0 || this.wi >= this.wn) return;
    const nav = this.h.nav, m = this.f.m;
    if (!m.grounded || this.wk[this.wi] !== WALK) return;
    const a = nav.at(m.x, m.y, m.z);
    if (a < 0) return;
    if (this.wi + 1 < this.wn && this.wk[this.wi + 1] === WALK && nav.line(a, this.wp[this.wi + 1], 1.6)) this.wi++;
    else if (now - this.planAt > 0.6 && (Math.hypot(nav.x(this.wp[this.wi]) - m.x, nav.z(this.wp[this.wi]) - m.z) > 1 || Math.abs(nav.y(this.wp[this.wi]) - m.y) > 0.9) && !nav.line(a, this.wp[this.wi])) { this.need = true; this.rn = 0; }
  }

  /** Every tick. Fills dx, dz, jump. */
  tick(now: number, dt: number) {
    this.jump = this.low = false;
    this.dx = this.dz = 0;
    if (!this.busy) { this.wanted = 0; return; }
    const nav = this.h.nav, m = this.f.m;
    if (this.need && this.h.budget > 0 && (m.grounded || this.wn === 0) && now - this.planAt > 0.2) this.plan(now);
    if (!this.busy) return;
    if (this.wi >= this.wn) {
      if (this.final && this.wn > 0 && !this.need) { this.arrived = true; return; }
      this.need = true;
      if (this.wn === 0) return;
      this.wi = this.wn - 1;
    }
    let tx = 0, tz = 0, d = 0;
    for (;;) {
      const w = this.wp[this.wi];
      tx = nav.x(w) - m.x; tz = nav.z(w) - m.z; d = Math.hypot(tx, tz);
      const last = this.wi === this.wn - 1, k = this.wk[this.wi];
      // on stairs the next flight begins right beside this one: go all the way round the corner
      const narrow = (nav.flags[w] | nav.flags[this.wp[last ? this.wi : this.wi + 1]]) & F_RAMP;
      const r = k !== WALK ? 0.32 : last ? (this.final ? 0.4 : 1.2) : narrow || this.wk[this.wi + 1] !== WALK ? 0.3 : 0.6;
      const rise = nav.y(w) - m.y, high = k === HOP ? rise < 0.3 : Math.abs(rise) < 0.9;
      if (k === WALK && d < 1.6 && Math.abs(rise) > 1.3 && m.grounded && !this.need) { this.need = true; this.rn = 0; this.planAt = now - 0.15; } // on the wrong floor
      if (high && (d < r || (k === WALK && d < 2.6 && this.covered(m.x + tx, m.z + tz, m.y)))) {
        if (last) {
          if (this.final) { this.arrived = true; this.wn = 0; return; }
          this.need = true;
          break;
        }
        this.wi++;
        continue;
      }
      break;
    }
    this.left = d;
    if (!this.final && this.wi === this.wn - 1 && d < 8) this.need = true;
    if (d > 1e-3) { this.dx = tx / d; this.dz = tz / d; }
    const k = this.wk[this.wi], up = nav.y(this.wp[this.wi]) - m.y;
    const c0 = nav.at(m.x, m.y, m.z, 0.9), c1 = nav.at(m.x + this.dx * 0.6, m.y, m.z + this.dz * 0.6, 0.9);
    this.low = (c0 >= 0 && (nav.flags[c0] & F_LOW) !== 0) || (c1 >= 0 && (nav.flags[c1] & F_LOW) !== 0);
    if (k === HOP && m.grounded && d < 2 && (up > 0.45 || d > 0.55)) {
      this.jump = true;
      if (c0 < 0 || !(nav.flags[c0] & F_LOW)) this.low = false; // up straight, and down small once in the air
    }
    if (k === HOP && !m.grounded && nav.flags[this.wp[this.wi]] & F_LOW) this.low = true;

    if (k === WALK) this.aside(tx, tz, d);

    // ---- progress watch
    if (now < this.dodgeUntil) { this.dx = this.dodgeX; this.dz = this.dodgeZ; return; }
    aiStats.move += dt;
    const sp = Math.hypot(m.vx, m.vz);
    if (sp < 0.7) aiStats.stuck += dt;
    this.wanted += dt;
    if (this.sAt === 0 || this.wanted < dt * 1.5) { this.sx = m.x; this.sz = m.z; this.sAt = now; return; }
    if (now - this.sAt < 0.45) return;
    const moved = Math.hypot(m.x - this.sx, m.z - this.sz);
    this.sx = m.x; this.sz = m.z; this.sAt = now;
    if (moved > 0.55) { if (moved > 1.2) this.level = 0; return; }
    this.level++;
    aiStats.unstick++;
    let s = this.r() < 0.5 ? 1 : -1;
    if (nav.at(m.x - this.dz * s * 0.7, m.y, m.z + this.dx * s * 0.7, 0.7) < 0) s = -s; // not into the wall, nor over the edge
    if (this.level === 1) { this.jump = true; this.dodge(now, 0.3, s, 0.6); }
    else if (this.level <= 4) {
      // remember the spot for everyone, look for another way
      const n = nav.at(m.x + this.dx * 0.5, m.y, m.z + this.dz * 0.5, 1.2);
      if (n >= 0) nav.blame(n, 3);
      const n0 = nav.at(m.x, m.y, m.z);
      if (n0 >= 0) nav.blame(n0, 2);
      this.jump = this.level === 3;
      this.dodge(now, 0.45, s, this.level === 2 ? 0 : -0.7);
      this.rn = 0; this.need = true;
    } else { this.failed = true; this.level = 0; aiStats.giveUp++; }
  }
  /** A vehicle stands on this point. */
  private covered(x: number, z: number, y: number): boolean {
    for (const v of this.h.vehicles) {
      const s = v.s, ex = x - s.x, ez = z - s.z;
      if (ex * ex + ez * ez > 5 || v.backAt || Math.abs(s.y - y) > 2) continue;
      const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), b = VEH[v.k];
      if (Math.abs(ex * cs - ez * sn) < b.hw + 0.4 && Math.abs(ex * sn + ez * cs) < b.hl + 0.4) return true;
    }
    return false;
  }
  /** Walk round a vehicle in the way, by the corner that costs least. */
  private aside(tx: number, tz: number, d: number) {
    const m = this.f.m, nav = this.h.nav;
    for (const v of this.h.vehicles) {
      const s = v.s, ex = m.x - s.x, ez = m.z - s.z;
      if (ex * ex + ez * ez > 18 || v.backAt || Math.abs(s.y - m.y) > 2 || s.vx * s.vx + s.vz * s.vz > 9) continue;
      const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), b = VEH[v.k], A = b.hw + 0.45, B = b.hl + 0.45;
      const lx = ex * cs - ez * sn, lz = ex * sn + ez * cs, ux = this.dx * cs - this.dz * sn, uz = this.dx * sn + this.dz * cs;
      // does the way to the next point lead through it?
      const ax = (-A * Math.sign(ux || 1) - lx) / (ux || 1e-6), bx = (A * Math.sign(ux || 1) - lx) / (ux || 1e-6), az = (-B * Math.sign(uz || 1) - lz) / (uz || 1e-6), bz = (B * Math.sign(uz || 1) - lz) / (uz || 1e-6);
      const t0 = Math.max(ax, az), t1 = Math.min(bx, bz);
      if (t0 > t1 - 0.1 || t1 < 0.1 || t0 > Math.min(d, 3)) continue;
      const gx = tx * cs - tz * sn + lx, gz = tx * sn + tz * cs + lz, sideX = Math.abs(lx) > A - 0.12, sideZ = Math.abs(lz) > B - 0.12;
      let best = 1e9, px = 0, pz = 0;
      for (let k = 0; k < 4; k++) {
        const qx = (k & 1 ? 1 : -1) * (A + 0.12), qz = (k & 2 ? 1 : -1) * (B + 0.12);
        if (!((sideX && qx * lx > 0) || (sideZ && qz * lz > 0)) && (sideX || sideZ)) continue; // behind it
        const c = Math.hypot(qx - lx, qz - lz);
        if (c < 0.3) continue;
        const wx = s.x + qx * cs + qz * sn, wz = s.z - qx * sn + qz * cs, q = c + Math.hypot(gx - qx, gz - qz) + (nav.at(wx, m.y, wz, 0.8) < 0 ? 8 : 0);
        if (q < best) { best = q; px = wx - m.x; pz = wz - m.z; }
      }
      if (best > 1e8) continue;
      const l = Math.hypot(px, pz) || 1;
      this.dx = px / l; this.dz = pz / l;
      return;
    }
  }
  private dodge(now: number, t: number, side: number, fwd: number) {
    const x = this.dx * fwd - this.dz * side, z = this.dz * fwd + this.dx * side, l = Math.hypot(x, z) || 1;
    this.dodgeX = x / l; this.dodgeZ = z / l; this.dodgeUntil = now + t;
  }
}
