/**
 * The signature effect: a victim's remaining time tears out as glowing clock digits, swirls round the body, then streams
 * along a curve into the killer's wrist. Phosphor green, reserved for time. Darts are its small change: the few digits every
 * bullet that hits knocks out of him. All of it is drawn by the one instanced draw call of the sprites.
 */
import * as THREE from 'three';
import { DIGIT, GLINT, GLOW, POP, STREAK } from './atlas';
import type { Sprites } from './sprites';

export const TIME_RGB: [number, number, number] = [0.224, 1, 0.533];
const MAX_DIGITS = 44, SWIRL = 0.62;
class Digit { a = 0; r = 0; h = 0; w = 0; start = 0; fly = 0; side = 0; lift = 0; n = 0; scale = 1; px = 0; py = 0; pz = 0; done = false; lead = false }
class Stream {
  on = false; t = 0; end = 0; n = 0; big = 1; from = new THREE.Vector3(); to: () => THREE.Vector3 = () => this.from;
  dst = new THREE.Vector3(); hits = 0; d: Digit[] = [];
  constructor() { for (let i = 0; i < MAX_DIGITS; i++) this.d.push(new Digit()); }
}
const cam = new THREE.Vector3(), side = new THREE.Vector3(), P = new THREE.Vector3();

export class Steals {
  private pool: Stream[] = [];
  constructor(private s: Sprites, private fx: number, n = 6) { for (let i = 0; i < n; i++) this.pool.push(new Stream()); }

  start(from: THREE.Vector3, to: () => THREE.Vector3, seconds: number) {
    let q = this.pool.find((x) => !x.on);
    if (!q) { q = this.pool[0]; for (const x of this.pool) if (x.t > q.t) q = x; }
    q.on = true; q.t = 0; q.from.copy(from); q.to = to; q.hits = 0;
    q.big = Math.min(1.5, 0.85 + Math.sqrt(Math.max(0, seconds)) / 34);
    q.n = Math.round(Math.min(MAX_DIGITS, Math.max(8, 9 + Math.sqrt(Math.max(1, seconds)) * 1.35)) * (0.55 + 0.45 * this.fx));
    // the first digits out spell the stolen time, m:ss
    const s = Math.max(0, Math.round(seconds)), m = Math.min(99, Math.floor(s / 60)), sec = s % 60;
    const spell = m > 9 ? [Math.floor(m / 10), m % 10, 10, Math.floor(sec / 10), sec % 10] : [m, 10, Math.floor(sec / 10), sec % 10];
    const span = 0.42 + q.n * 0.014; q.end = 0;
    for (let i = 0; i < q.n; i++) {
      const d = q.d[i], lead = i < spell.length;
      d.lead = lead; d.n = lead ? spell[i] : Math.random() < 0.12 ? 10 : Math.floor(Math.random() * 10); d.done = false;
      d.a = i * 2.399; d.r = lead ? 0.55 : 0.6 + Math.random() * 0.6; d.h = -0.75 + ((i * 0.618) % 1) * 1.75; d.w = 5 + Math.random() * 4;
      d.start = SWIRL * (0.72 + Math.random() * 0.2) + (i / q.n) * span; d.fly = 0.5 + Math.random() * 0.12;
      d.side = (Math.random() - 0.5) * 2; d.lift = 0.5 + Math.random() * 0.9; d.scale = lead ? 1.25 : 0.7 + Math.random() * 0.45;
      if (lead) { d.start = SWIRL + i * 0.055; d.side = 0.15; d.lift = 1.1; }
      q.end = Math.max(q.end, d.start + d.fly);
    }
    // the tear: a flash and a rising column at the body, visible from far away
    const [r, g, b] = TIME_RGB, x = from.x, y = from.y, z = from.z;
    let p = this.s.spawn().at(x, y, z).sz(0.8 * q.big, 3.6 * q.big, 2).rgb(r, g, b); p.tile = GLOW; p.life = 0.45; p.a = 0.8; p.add = 0.7; p.white = 0.45; p.minAng = 0.03; p.bias = 0.6;
    p = this.s.spawn().at(x, y - 0.9, z).sz(0.4, 3.4 * q.big, 3).rgb(r, g, b); p.tile = POP; p.flat = true; p.life = 0.55; p.a = 0.8; p.add = 1; p.bias = 0.5;
    p = this.s.spawn().at(x, y + 2.2 * q.big, z).vel(0, 0.01, 0).sz(0.7 * q.big, 0.15).rgb(r, g, b); p.tile = GLOW; p.stretch = 1; p.minLen = 7.5 * q.big; p.life = 0.7; p.a = 0.6; p.add = 0.6; p.white = 0.35; p.minAng = 0.006;
    for (let i = 0, n = Math.round(12 * this.fx); i < n; i++) {
      const a = Math.random() * 6.283, v = 2 + Math.random() * 4;
      p = this.s.spawn().at(x, y + (Math.random() - 0.5) * 0.8, z).vel(Math.cos(a) * v, 1 + Math.random() * 3.5, Math.sin(a) * v).sz(0.05, 0.02).rgb(r, g, b);
      p.tile = STREAK; p.stretch = 0.05; p.drag = 3; p.grav = -1; p.life = 0.35 + Math.random() * 0.35; p.add = 1; p.minAng = 0.0022;
    }
  }

  update(dt: number, camera: THREE.Camera) {
    camera.getWorldPosition(cam);
    for (const q of this.pool) {
      if (!q.on) continue;
      q.t += dt; q.dst.copy(q.to());
      if (q.t > q.end + 0.05) { q.on = false; this.arrive(q, true); continue; }
      side.subVectors(q.dst, q.from); const len = Math.max(0.5, side.length()); side.set(-side.z, 0, side.x).normalize();
      const [r, g, b] = TIME_RGB;
      for (let i = 0; i < q.n; i++) {
        const d = q.d[i]; if (d.done) continue;
        this.place(q, d, q.t, len); const x = P.x, y = P.y, z = P.z, k = (q.t - d.start) / d.fly;
        if (k >= 1) { d.done = true; q.hits++; if (q.hits % 4 === 1) this.arrive(q, false); continue; }
        const dist = Math.hypot(x - cam.x, y - cam.y, z - cam.z);
        const born = Math.min(1, q.t / 0.14 - i * 0.02); if (born <= 0) continue;
        // digits keep a readable size: 0.24 m up close, larger as the distance grows
        const size = (0.17 + dist * 0.0108) * d.scale * q.big * born * (k > 0 ? 1 - Math.pow(k, 5) * 0.55 : 1);
        const flick = !d.lead && (((q.t * 13 + i * 3.7) | 0) + i * 7) % 10;
        const near = Math.min(1, dist / 1.2); // do not blind the shooter when the stream ends at their own arm
        let p = this.s.now().at(x, y, z).rgb(r, g, b); p.tile = DIGIT[d.n === 10 ? 10 : flick === false ? d.n : flick]; p.size = size; p.alpha = near; p.add = 0.3; p.white = 0.5; p.bias = 0.3; p.rot = Math.sin(q.t * 5 + i) * 0.16;
        p = this.s.now().at(x, y, z).rgb(0.05, 0.75, 0.36); p.tile = GLOW; p.size = size * 2.1; p.alpha = 0.26 * near; p.add = 0.6; p.white = 0; p.bias = 0.2;
        // comet tail along the path
        if (k > 0.02) {
          this.place(q, d, q.t - 0.09, len);
          p = this.s.now().at((x + P.x) / 2, (y + P.y) / 2, (z + P.z) / 2).rgb(r, g, b);
          const vx = x - P.x, vy = y - P.y, vz = z - P.z; p.vx = vx; p.vy = vy; p.vz = vz; p.stretch = 1; p.size = size * 0.42; p.tile = STREAK; p.alpha = 0.7 * near; p.add = 0.5; p.white = 0.25; p.minLen = size;
        }
      }
    }
  }
  /** Position of digit d at time t into P: swirl first, then a cubic curve into the wrist. */
  private place(q: Stream, d: Digit, t: number, len: number) {
    const s = Math.min(t, d.start), grow = 1 - Math.exp(-s * 6), ang = d.a + d.w * s * (1 - s * 0.25);
    const r = d.r * grow * q.big * (1 - 0.25 * Math.max(0, s - 0.35));
    const sx = q.from.x + Math.cos(ang) * r, sy = q.from.y + d.h * grow * q.big + s * s * 1.25, sz = q.from.z + Math.sin(ang) * r;
    if (t <= d.start) { P.set(sx, sy, sz); return; }
    let k = Math.min(1, (t - d.start) / d.fly); k = k * k * (2.1 - 1.1 * k); // slow tear, fast arrival
    const bow = Math.min(3.2, len * 0.16), l = d.lift * (0.5 + bow * 0.5), w = d.side * bow * 0.75, o = 1 - k;
    const ax = sx + (q.dst.x - sx) * 0.2 + side.x * w, ay = sy + l * 1.25, az = sz + (q.dst.z - sz) * 0.2 + side.z * w;
    const bx = sx + (q.dst.x - sx) * 0.72 + side.x * w * 0.5, by = q.dst.y + l * 0.55, bz = sz + (q.dst.z - sz) * 0.72 + side.z * w * 0.5;
    const c0 = o * o * o, c1 = 3 * o * o * k, c2 = 3 * o * k * k, c3 = k * k * k;
    P.set(sx * c0 + ax * c1 + bx * c2 + q.dst.x * c3, sy * c0 + ay * c1 + by * c2 + q.dst.y * c3, sz * c0 + az * c1 + bz * c2 + q.dst.z * c3);
  }
  private arrive(q: Stream, last: boolean) {
    const [r, g, b] = TIME_RGB, { x, y, z } = q.dst, k = last ? q.big : 0.55;
    let p = this.s.spawn().at(x, y, z).sz(0.35 * k, 0.9 * k, 2).rgb(r, g, b); p.tile = GLOW; p.life = last ? 0.4 : 0.16; p.a = last ? 1 : 0.6; p.add = 0.7; p.white = 0.5; p.minAng = last ? 0.02 : 0.01; p.bias = 0.3;
    if (!last) return;
    p = this.s.spawn().at(x, y, z).sz(0.12, 1.35 * k, 3).rgb(r, g, b); p.tile = POP; p.life = 0.42; p.add = 1; p.minAng = 0.012; p.bias = 0.3;
    p = this.s.spawn().at(x, y, z).sz(1.3 * k, 0.3).rgb(0.75, 1, 0.86); p.tile = GLINT; p.life = 0.3; p.add = 1; p.rot = 0.4; p.spin = 1.5; p.bias = 0.35;
    for (let i = 0, n = Math.round(14 * this.fx); i < n; i++) {
      const a = Math.random() * 6.283, e = (Math.random() - 0.3) * 2, v = 1.6 + Math.random() * 2.6;
      p = this.s.spawn().at(x, y, z).vel(Math.cos(a) * v, e * v * 0.7, Math.sin(a) * v).sz(0.035, 0.012).rgb(r, g, b); p.tile = STREAK; p.stretch = 0.05; p.drag = 4.5; p.life = 0.25 + Math.random() * 0.25; p.add = 1; p.minAng = 0.0018;
    }
  }
}

/** Seconds taken by a single bullet: two to five digits, fast and flat, from the wound to the shooter's wrist. */
class Dart { on = false; t = 0; fly = 0.3; lead = false; x = 0; y = 0; z = 0; sx = 0; sy = 0; sz = 0; scale = 1; last = false; to: () => THREE.Vector3 = NOWHERE }
const ORIGIN = new THREE.Vector3(), NOWHERE = () => ORIGIN;
const DARTS = 72;
export class Darts {
  private readonly pool: Dart[] = []; private next = 0; private live = 0;
  constructor(private readonly s: Sprites, private readonly fx: number) { for (let i = 0; i < DARTS; i++) this.pool.push(new Dart()); }

  start(from: THREE.Vector3, to: () => THREE.Vector3, seconds: number) {
    const dst = to(), dx = dst.x - from.x, dy = dst.y - from.y, dz = dst.z - from.z, len = Math.hypot(dx, dy, dz) || 1, away = Math.min(cam.distanceTo(from), cam.distanceTo(dst)); if (away > 130) return;
    // sparks, no figures: the number stands once, beside the body of the one who wins it
    const lead = 2, extra = away > 45 ? 0 : Math.round((1 + Math.min(2, seconds / 25)) * this.fx), fly = Math.min(0.62, 0.27 + len * 0.0055);
    for (let i = 0; i < lead + extra; i++) {
      const d = this.pool[this.next]; this.next = (this.next + 1) % DARTS; if (!d.on) this.live++;
      d.on = true; d.to = to; d.lead = i < lead; d.t = -i * 0.026; d.fly = fly; d.last = i === lead - 1; d.scale = d.lead ? 1 : 0.62;
      d.x = from.x; d.y = from.y; d.z = from.z; const w = d.lead ? 0.12 : 0.7, a = Math.random() * 6.283; // first the way the bullet knocks them out, then home
      d.sx = Math.cos(a) * w; d.sy = (d.lead ? 0.42 : 0.3 + Math.random() * 0.7) + len * 0.022; d.sz = Math.sin(a) * w;
    }
    const [r, g, b] = TIME_RGB; let p = this.s.spawn().at(from.x, from.y, from.z).sz(0.16, 0.62, 2.4).rgb(r, g, b); p.tile = GLOW; p.life = 0.2; p.a = 0.75; p.add = 0.8; p.white = 0.35; p.minAng = 0.012; p.bias = 0.4;
    for (let i = 0, k = away > 45 ? 1 : Math.round(4 * this.fx); i < k; i++) {
      const a = Math.random() * 6.283, v = 1.5 + Math.random() * 2.5;
      p = this.s.spawn().at(from.x, from.y, from.z).vel(Math.cos(a) * v, 0.6 + Math.random() * 2.4, Math.sin(a) * v).sz(0.035, 0.014).rgb(r, g, b); p.tile = STREAK; p.stretch = 0.045; p.drag = 4; p.grav = 3; p.life = 0.2 + Math.random() * 0.2; p.add = 1; p.minAng = 0.0018; p.bias = 0.3;
    }
  }
  update(dt: number) {
    if (!this.live) return; const [r, g, b] = TIME_RGB;
    for (const d of this.pool) {
      if (!d.on) continue; d.t += dt; if (d.t <= 0) continue;
      const e = d.to(), k = d.t / d.fly;
      if (k >= 1) {
        d.on = false; this.live--; if (!d.last) continue;
        const p = this.s.spawn().at(e.x, e.y, e.z).sz(0.12, 0.42, 2.4).rgb(r, g, b); p.tile = GLOW; p.life = 0.18; p.a = 0.8; p.add = 0.8; p.white = 0.4; p.minAng = 0.008; p.bias = 0.3; continue;
      }
      this.place(d, e, k); const x = P.x, y = P.y, z = P.z, dist = Math.hypot(x - cam.x, y - cam.y, z - cam.z), born = Math.min(1, d.t / 0.05), near = Math.min(1, dist / 1.3) * born;
      const size = (0.12 + dist * 0.0115) * d.scale * (1 - k * k * k * 0.45);
      this.place(d, e, Math.max(0, k - 0.16)); const vx = x - P.x, vy = y - P.y, vz = z - P.z, L = Math.hypot(vx, vy, vz);
      let p = this.s.now().at((x + P.x) / 2, (y + P.y) / 2, (z + P.z) / 2).rgb(r, g, b); p.vx = vx; p.vy = vy; p.vz = vz; p.stretch = 1; p.size = size * 0.4; p.tile = STREAK; p.alpha = 0.65 * near; p.add = 0.55; p.white = 0.2; p.minLen = L;
      p = this.s.now().at(x, y, z).rgb(r, g, b); p.tile = GLOW; p.size = size * 0.75; p.alpha = near; p.add = 0.7; p.white = 0.6; p.bias = 0.3;
    }
  }
  /** Cubic from the wound, first along the kick, then into the wrist. */
  private place(d: Dart, e: THREE.Vector3, k: number) {
    k = k * (0.55 + 0.45 * k); const o = 1 - k, a = o * o * o, b = 3 * o * o * k, c = 3 * o * k * k, f = k * k * k, ex = e.x, ey = e.y, ez = e.z;
    P.set(d.x * a + (d.x + d.sx + (ex - d.x) * 0.15) * b + (d.x + (ex - d.x) * 0.7 + d.sx * 0.4) * c + ex * f, d.y * a + (d.y + d.sy) * b + (d.y + (ey - d.y) * 0.75 + d.sy * 0.6) * c + ey * f, d.z * a + (d.z + d.sz + (ez - d.z) * 0.15) * b + (d.z + (ez - d.z) * 0.7 + d.sz * 0.4) * c + ez * f);
  }
}
