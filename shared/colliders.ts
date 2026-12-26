import { MAP_HX, MAP_HZ } from './constants';
import { clamp } from './math';

export type Surface = 'grass' | 'dirt' | 'sand' | 'road' | 'concrete' | 'brick' | 'metal' | 'wood' | 'water' | 'flesh';

/** What the collision world needs to know about the bare ground. */
export interface Ground {
  height(x: number, z: number): number;
  normal(x: number, z: number, out: { x: number; y: number; z: number }): { x: number; y: number; z: number };
  /** Material of the bare ground (grass when missing). */
  surf?(x: number, z: number): Surface;
  /** Nothing of the bare ground is higher than this. */
  top?: number;
}

export interface Collider {
  /** box: solid oriented box. ramp: top face rises from the -Z end (bottom) to the +Z end (top) in local space. cyl: upright cylinder. */
  t: 'box' | 'ramp' | 'cyl';
  x: number; y: number; z: number; // centre
  hx: number; hy: number; hz: number; // half extents (cyl uses hx as radius)
  rot: number; // yaw, three.js rotation.y convention
  surf: Surface;
  /** Bullets and sight pass through (thin foliage, fences you can shoot through). Still blocks walking. */
  soft?: boolean;
}

export interface RayHit { dist: number; nx: number; ny: number; nz: number; surf: Surface; idx: number }

const CS = 8;
const CNX = Math.ceil((MAP_HX * 2) / CS) + 2, CNZ = Math.ceil((MAP_HZ * 2) / CS) + 2;
const cellX = (v: number) => clamp(Math.floor((v + MAP_HX) / CS) + 1, 0, CNX - 1), cellZ = (v: number) => clamp(Math.floor((v + MAP_HZ) / CS) + 1, 0, CNZ - 1);

/** Static collision world: terrain heightfield + uniform grid of boxes, ramps and cylinders. */
export class ColliderWorld {
  readonly list: Collider[] = [];
  private cos: number[] = [];
  private sin: number[] = [];
  private cells: number[][] = Array.from({ length: CNX * CNZ }, () => []);
  private stamp: Int32Array = new Int32Array(0);
  private stampN = 0;

  constructor(readonly terrain: Ground) {}

  add(c: Collider) {
    const i = this.list.length;
    this.list.push(c);
    const co = Math.cos(c.rot), si = Math.sin(c.rot);
    this.cos.push(co); this.sin.push(si);
    const ex = c.t === 'cyl' ? c.hx : Math.abs(c.hx * co) + Math.abs(c.hz * si);
    const ez = c.t === 'cyl' ? c.hx : Math.abs(c.hx * si) + Math.abs(c.hz * co);
    const pad = 0.6;
    for (let gz = cellZ(c.z - ez - pad); gz <= cellZ(c.z + ez + pad); gz++)
      for (let gx = cellX(c.x - ex - pad); gx <= cellX(c.x + ex + pad); gx++) this.cells[gz * CNX + gx].push(i);
  }

  private begin() {
    if (this.stamp.length < this.list.length) this.stamp = new Int32Array(this.list.length + 256);
    return ++this.stampN;
  }

  /** Visit colliders whose cell touches the square around (x,z). */
  near(x: number, z: number, r: number, fn: (c: Collider, i: number) => void) {
    const s = this.begin();
    for (let gz = cellZ(z - r); gz <= cellZ(z + r); gz++)
      for (let gx = cellX(x - r); gx <= cellX(x + r); gx++) {
        const cell = this.cells[gz * CNX + gx];
        for (let k = 0; k < cell.length; k++) {
          const i = cell[k];
          if (this.stamp[i] === s) continue;
          this.stamp[i] = s;
          fn(this.list[i], i);
        }
      }
  }

  /** Top surface height of collider i at local z (ramps slope, others are flat). */
  private top(c: Collider, lz: number) {
    return c.t === 'ramp' ? c.y - c.hy + (clamp((lz + c.hz) / (2 * c.hz), 0, 1)) * 2 * c.hy : c.y + c.hy;
  }

  /**
   * Highest standable surface under a foot circle, ignoring anything above maxTop.
   * Writes the surface material to this.groundSurf.
   */
  groundSurf: Surface = 'grass';
  ground(x: number, z: number, maxTop: number, foot = 0.2): number {
    let best = this.terrain.height(x, z);
    this.groundSurf = this.terrain.surf?.(x, z) ?? 'grass';
    this.near(x, z, foot, (c, i) => {
      const dx = x - c.x, dz = z - c.z;
      let t: number;
      if (c.t === 'cyl') {
        if (dx * dx + dz * dz > (c.hx + foot) ** 2) return;
        t = c.y + c.hy;
      } else {
        const lx = dx * this.cos[i] - dz * this.sin[i], lz = dx * this.sin[i] + dz * this.cos[i];
        if (Math.abs(lx) > c.hx + foot || Math.abs(lz) > c.hz + foot) return;
        t = this.top(c, lz);
      }
      if (t <= maxTop && t > best) { best = t; this.groundSurf = c.surf; }
    });
    return best;
  }

  /** Lowest underside above y within the body circle, or Infinity. */
  ceiling(x: number, z: number, y: number, r: number): number {
    let best = Infinity;
    this.near(x, z, r, (c, i) => {
      const b = c.y - c.hy;
      if (b < y || b >= best) return;
      const dx = x - c.x, dz = z - c.z;
      if (c.t === 'cyl') { if (dx * dx + dz * dz > (c.hx + r) ** 2) return; }
      else {
        const lx = dx * this.cos[i] - dz * this.sin[i], lz = dx * this.sin[i] + dz * this.cos[i];
        if (Math.abs(lx) > c.hx + r || Math.abs(lz) > c.hz + r) return;
      }
      best = b;
    });
    return best;
  }

  /** Push an upright circle out of every solid whose span overlaps (y+step, y+height). Mutates p. */
  resolve(p: { x: number; z: number }, y: number, height: number, r: number, step: number): boolean {
    let hit = false;
    for (let it = 0; it < 3; it++) {
      let moved = false;
      this.near(p.x, p.z, r, (c, i) => {
        if (c.y - c.hy >= y + height || c.y + c.hy <= y + step) return;
        const dx = p.x - c.x, dz = p.z - c.z;
        if (c.t === 'cyl') {
          const d2 = dx * dx + dz * dz, R = c.hx + r;
          if (d2 >= R * R) return;
          const d = Math.sqrt(d2) || 1e-4;
          p.x = c.x + (dx / d) * R; p.z = c.z + (dz / d) * R;
          moved = true;
          return;
        }
        const co = this.cos[i], si = this.sin[i];
        const lx = dx * co - dz * si, lz = dx * si + dz * co;
        const qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
        if (c.t === 'ramp' && this.top(c, qz) <= y + step) return;
        let nx = lx - qx, nz = lz - qz;
        const d2 = nx * nx + nz * nz;
        let ox: number, oz: number;
        if (d2 > 1e-9) {
          if (d2 >= r * r) return;
          const d = Math.sqrt(d2);
          ox = qx + (nx / d) * r; oz = qz + (nz / d) * r;
        } else {
          // centre is inside: leave through the nearest side
          const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
          ox = lx; oz = lz;
          if (c.t === 'ramp') ox = Math.sign(lx || 1) * (c.hx + r);
          else if (px < pz) ox = Math.sign(lx || 1) * (c.hx + r);
          else oz = Math.sign(lz || 1) * (c.hz + r);
        }
        p.x = c.x + ox * co + oz * si;
        p.z = c.z - ox * si + oz * co;
        moved = true;
      });
      if (!moved) break;
      hit = true;
    }
    return hit;
  }

  /** First thing a ray touches (terrain and solids). Direction must be unit length. Returns null when clear. */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, softBlocks = false): RayHit | null {
    let best = max, bi = -2, nx = 0, ny = 1, nz = 0;
    // terrain: coarse march then bisect
    const T = this.terrain;
    let prev = 0;
    if (oy < T.height(ox, oz) - 0.05) { best = 0; bi = -1; }
    else if (oy <= (T.top ?? 48) || oy + dy * max <= (T.top ?? 48)) { // a ray above the highest ground meets none
      const stepLen = 1.6;
      for (let t = stepLen; ; t += stepLen) {
        const tt = Math.min(t, max), y = oy + dy * tt;
        if (y < T.height(ox + dx * tt, oz + dz * tt)) {
          let a = prev, b = tt;
          for (let k = 0; k < 9; k++) {
            const m = (a + b) / 2;
            if (oy + dy * m < T.height(ox + dx * m, oz + dz * m)) b = m; else a = m;
          }
          best = b; bi = -1;
          break;
        }
        if (tt >= max || (y > (T.top ?? 48) && dy >= 0)) break;
        prev = tt;
      }
    }
    // solids: walk the grid
    const s = this.begin();
    let gx = Math.floor((ox + MAP_HX) / CS) + 1, gz = Math.floor((oz + MAP_HZ) / CS) + 1;
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const ix = Math.abs(dx) < 1e-9 ? Infinity : 1 / Math.abs(dx), iz = Math.abs(dz) < 1e-9 ? Infinity : 1 / Math.abs(dz);
    const bx = (gx - 1 + (sx > 0 ? 1 : 0)) * CS - MAP_HX, bz = (gz - 1 + (sz > 0 ? 1 : 0)) * CS - MAP_HZ;
    let tx = ix === Infinity ? Infinity : Math.abs(bx - ox) * ix, tz = iz === Infinity ? Infinity : Math.abs(bz - oz) * iz;
    let enter = 0;
    while (enter <= best) {
      if (gx >= 0 && gz >= 0 && gx < CNX && gz < CNZ) {
        const cell = this.cells[gz * CNX + gx];
        for (let k = 0; k < cell.length; k++) {
          const i = cell[k];
          if (this.stamp[i] === s) continue;
          this.stamp[i] = s;
          const c = this.list[i];
          if (c.soft && !softBlocks) continue;
          const t = this.rayOne(c, i, ox, oy, oz, dx, dy, dz, best);
          if (t >= 0 && t < best) { best = t; bi = i; nx = this.rn[0]; ny = this.rn[1]; nz = this.rn[2]; }
        }
      } else if ((gx < 0 && sx < 0) || (gz < 0 && sz < 0) || (gx >= CNX && sx > 0) || (gz >= CNZ && sz > 0)) break;
      if (tx < tz) { enter = tx; tx += CS * ix; gx += sx; } else { enter = tz; tz += CS * iz; gz += sz; }
      if (enter === Infinity) break;
    }
    if (bi === -2) return null;
    if (bi === -1) {
      const n = { x: 0, y: 1, z: 0 };
      T.normal(ox + dx * best, oz + dz * best, n);
      const wet = oy + dy * best < 0;
      return { dist: best, nx: n.x, ny: n.y, nz: n.z, surf: wet ? 'water' : T.surf?.(ox + dx * best, oz + dz * best) ?? 'grass', idx: -1 };
    }
    return { dist: best, nx, ny, nz, surf: this.list[bi].surf, idx: bi };
  }

  /** True when nothing solid lies between two points. */
  clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz);
    if (l < 1e-3) return true;
    return this.raycast(ax, ay, az, dx / l, dy / l, dz / l, l - 0.05) === null;
  }

  private rn = [0, 1, 0];
  private rayOne(c: Collider, i: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): number {
    const rx = ox - c.x, ry = oy - c.y, rz = oz - c.z, n = this.rn;
    if (c.t === 'cyl') {
      let t0 = 0, t1 = max, ax = 0;
      if (Math.abs(dy) < 1e-9) { if (Math.abs(ry) > c.hy) return -1; }
      else {
        const a = (-c.hy - ry) / dy, b = (c.hy - ry) / dy;
        const lo = Math.min(a, b), hi = Math.max(a, b);
        if (lo > t0) { t0 = lo; ax = 1; }
        t1 = Math.min(t1, hi);
      }
      const A = dx * dx + dz * dz, B = rx * dx + rz * dz, C = rx * rx + rz * rz - c.hx * c.hx;
      if (A < 1e-9) { if (C > 0) return -1; }
      else {
        const D = B * B - A * C;
        if (D < 0) return -1;
        const q = Math.sqrt(D), lo = (-B - q) / A, hi = (-B + q) / A;
        if (lo > t0) { t0 = lo; ax = 2; }
        t1 = Math.min(t1, hi);
      }
      if (t0 > t1 || t1 < 0) return -1;
      if (ax === 2) { n[0] = (rx + dx * t0) / c.hx; n[1] = 0; n[2] = (rz + dz * t0) / c.hx; }
      else { n[0] = 0; n[1] = dy > 0 ? -1 : 1; n[2] = 0; }
      return t0;
    }
    const co = this.cos[i], si = this.sin[i];
    const lx = rx * co - rz * si, lz = rx * si + rz * co, vx = dx * co - dz * si, vz = dx * si + dz * co;
    let t0 = 0, t1 = max, ax = 1, sg = dy > 0 ? -1 : 1;
    const slab = (o: number, d: number, h: number, a: number) => {
      if (Math.abs(d) < 1e-9) return Math.abs(o) <= h;
      let lo = (-h - o) / d, hi = (h - o) / d, sgn = -1;
      if (lo > hi) { const q = lo; lo = hi; hi = q; sgn = 1; }
      if (lo > t0) { t0 = lo; ax = a; sg = sgn; }
      if (hi < t1) t1 = hi;
      return t0 <= t1;
    };
    if (!slab(lx, vx, c.hx, 0) || !slab(ry, dy, c.hy, 1) || !slab(lz, vz, c.hz, 2)) return -1;
    let nlx = ax === 0 ? sg : 0, nly = ax === 1 ? sg : 0, nlz = ax === 2 ? sg : 0;
    if (c.t === 'ramp') {
      // keep only the part below the slope: y - (hy/hz) z <= 0
      const m = c.hy / c.hz, o = ry - m * lz, d = dy - m * vz;
      if (Math.abs(d) < 1e-9) { if (o > 0) return -1; }
      else {
        const t = -o / d;
        if (d < 0) { if (t > t0) { t0 = t; const l = Math.hypot(1, m); nlx = 0; nly = 1 / l; nlz = -m / l; } }
        else t1 = Math.min(t1, t);
      }
      if (t0 > t1) return -1;
    }
    n[0] = nlx * co + nlz * si; n[1] = nly; n[2] = -nlx * si + nlz * co;
    return t0;
  }
}
