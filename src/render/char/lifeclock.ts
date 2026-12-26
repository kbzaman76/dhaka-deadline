/**
 * One person's life clock: what the figures show, how they react to seconds lost and won, and when the projection is up.
 * The bracer reads its state from the parameter matrix of the character; the projection is drawn by hologram.ts.
 */
import * as THREE from 'three';
import { BLANK, packTime, textWidth } from './digits';
import { clocks, eye, Kind, type Field, type Source } from './hologram';
import { P } from './material';

const { min, max, abs, exp, floor, sin, hypot } = Math;
const lin = (h: string) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, srgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
/** Colours of time, for the lit bracer (linear) and for the projection, which goes to the screen as it is. */
const HEX = ['#39ff88', '#ffb02e', '#ff3b30'], LIN = HEX.map(lin), RGB = HEX.map(srgb);
const tone = (t: number) => (t < 30 ? 2 : t < 60 ? 1 : 0);
/** Hits closer together than this grow into one number; then it breaks away. */
const MERGE = 0.8, FLY = 0.65;
/** A jump of the clock that nobody announced with gain() or lose() is shown as one all the same, from this many seconds on. */
const JUMP = 4;
const FAR = 65, FULL = 300;
/** What the clock needs to know about its owner this frame. */
export interface Wearer {
  /** feet, and how high the chest is above them */ x: number; y: number; z: number; chest: number; yaw: number;
  /** the lamp on the arm: world, and in the model's own space */ lamp: THREE.Vector3; local: THREE.Vector3;
  dist: number; own: boolean; dead: boolean; hidden: boolean; ads: boolean; /** charging at a booth */ flow: boolean;
}
class Delta { sum = 0; sign: -1 | 1 = 1; t = 9; punch = 0; code = 0; width = 0; /** above the glass, so that a gain and a loss at once do not cover each other */ row = 0 }

export class LifeClock implements Source {
  /** Shown or not; the character switches it with its own visibility. */
  on = true;
  private time = FULL; private shown = FULL; private snap = true; private said = FULL; private bias = 0; private credit = 0; private told = 9; private seenT = 9;
  private led = -1;
  private code = -1; private width = 1; private sec = -1;
  private red = 0; private lift = 0; private glitch = 0; private beat = 0; private tick = 0;
  private readonly deltas = [new Delta(), new Delta(), new Delta()];
  // projection
  private up = 0; private side = -1; private hitT = 9; private chest = NaN; private flow = false; private adsK = 0;
  private bx = 0; private by = 0; private bz = 0; private ox = 0; private oy = 0; private oz = 0; private h = 0; private lx = 0; private ly = 0; private lz = 0; private dot = 0; private spot = 0.1; private over = false; private own = false; private dead = false; private deadT = 0;

  constructor(private readonly M: Float32Array, private readonly o: number) { clocks().add(this); }
  dispose() { clocks().remove(this); }
  /** The next setTime is a new person or a new life: no reaction. */
  reset() { this.snap = true; for (const d of this.deltas) d.t = 9; this.red = this.lift = this.glitch = this.up = 0; this.hitT = this.told = this.seenT = 9; this.bias = this.credit = 0; }
  /** This one is me: a scope hides and shows the body, which is no new life. */
  get mine() { return this.own; }
  private get playing() { return this.own && this.led >= 0; }

  /**
   * The game says what the clock stands at; gain() and lose() say why it is about to change. Either may come first, so each change is
   * booked once: `bias` is told but not yet in the reported time, `credit` was seen in the reported time but not yet told.
   */
  setTime(s: number) {
    s = max(0, s); let c = s - this.said; this.said = s;
    if (this.snap || this.dead) { this.time = this.shown = s; this.bias = this.credit = 0; this.snap = false; return; }
    if (this.playing && !this.flow) { this.time = s; this.bias = this.credit = 0; return; } // what I spend or find is said at the big clock, only hits are said here
    if (this.flow) { if (c > 0) this.note(c, 1, true); this.bias = 0; }
    else {
      if (this.bias * c > 0) { const u = Math.sign(c) * min(abs(c), abs(this.bias)); this.bias -= u; c -= u; }
      if (abs(c) >= JUMP) { this.react(abs(c), c < 0 ? -1 : 1); this.credit = c; this.seenT = 0; }
    }
    this.time = max(0, s + this.bias);
  }
  /** Quiet: the kill is written in the middle of the screen, so no second number beside the body. */
  gain(sec: number, quiet = false) { if (quiet && this.playing) { for (const d of this.deltas) if (d.sign > 0) d.t = 9; this.lift = 1; } else if (sec > 0) this.tell(sec); }
  lose(sec: number) { if (sec > 0) this.tell(-sec); }
  private tell(c: number) {
    if (this.dead || this.snap) return; if (this.playing) { this.react(abs(c), c < 0 ? -1 : 1); return; }
    if (this.seenT < 0.6 && this.credit * c > 0) { const u = Math.sign(c) * min(abs(c), abs(this.credit)); this.credit -= u; c -= u; if (abs(c) < 1.5) return; }
    this.bias += c; this.told = 0; this.time = max(0, this.said + this.bias); this.react(abs(c), c < 0 ? -1 : 1);
  }
  private react(sec: number, sign: -1 | 1) {
    this.note(sec, sign, false); this.hitT = 0;
    if (sign < 0) { this.red = 1; this.glitch = 1; } else { this.lift = 1; this.red *= 0.4; }
  }
  /** Adds to the number of that sign that is still growing, or starts a new one. */
  private note(sec: number, sign: -1 | 1, calm: boolean) {
    let d: Delta | null = null, old = this.deltas[0]; for (const q of this.deltas) { if (q.sign === sign && q.t < MERGE) d = q; if (q.t > old.t) old = q; }
    if (!d) { for (const q of this.deltas) if (q.sign === sign) q.t = 9; d = old; d.sum = 0; /* one number of each kind at a time */ d.sign = sign; d.row = 0; for (const q of this.deltas) if (q !== d && q.t < MERGE + 0.25 && q.row === 0) d.row = 1; } d.sum += sec; d.t = 0; if (!calm) d.punch = 1; d.code = packTime(max(1, Math.round(d.sum)), sign); d.width = textWidth;
  }

  /** Mine only: what the big clock on the screen shows, so that both say the same in every picture. -1 = work it out here. */
  follow(sec: number) { this.led = sec; if (sec < 0 || !this.own || this.dead) return; this.shown = sec; this.figures(true); }
  private figures(own: boolean) {
    const s = !own ? -1 : this.shown < 30 ? floor(this.shown) : Math.ceil(this.shown - 0.001); // rounded as the big clock does it
    if (s === this.sec) return; this.sec = s; this.code = s < 0 ? BLANK : packTime(s); if (s >= 0) this.width = textWidth;
  }
  /** True when something in the parameter matrix changed. */
  update(dt: number, w: Wearer): boolean {
    this.flow = w.flow; this.seenT += dt; this.told += dt; if (this.told > 1.2 && this.bias) { this.bias = 0; this.time = this.said; } this.hitT += dt; this.own = w.own;
    if (w.dead !== this.dead) { this.dead = w.dead; this.deadT = 0; if (w.dead) { this.time = 0; this.glitch = 1; this.red = 1; for (const d of this.deltas) d.t = 9; } else { this.reset(); } } if (w.dead) this.deadT += dt;
    // figures run to their new value, they do not jump
    const gap = this.time - this.shown; if (abs(gap) < 1.6) this.shown = this.time; else this.shown += Math.sign(gap) * min(abs(gap), (abs(gap) * 7 + 14) * dt);
    if (w.own && this.led >= 0 && !w.dead) this.shown = this.led;
    // somebody else's figures stay dark: his time stands in one place only, small, under the crosshair of whoever aims at him
    this.figures(w.own);
    this.red *= exp(-dt * 4.5); this.lift *= exp(-dt * 3.4); this.glitch = max(0, this.glitch - dt * 2.6); for (const d of this.deltas) { d.t += dt; d.punch *= exp(-dt * 11); }
    this.tick = (this.tick + dt) % 1; this.beat = (this.beat + dt * (w.flow ? 0.8 : this.shown < 10 ? 2 : 1.35)) % 1;
    this.float(dt, w); return w.own || w.dist < 45 ? this.lamp(w) : this.plain(w);
  }
  /** Brightness of the figures: steady, a heartbeat under half a minute, a slow swell at a booth. */
  private pulse() { return this.dead ? max(0.1, 1 - this.deadT * 0.7) : this.flow ? 1.35 + 0.25 * sin(this.beat * 6.283) : this.shown < 30 ? 0.62 + 0.75 * exp(-this.beat * 3.2) : 1; }
  private plain(w: Wearer) { return this.write(this.dead ? 0.15 : this.shown < 30 && this.beat > 0.5 ? 0.6 : 1.1, 1, 0, 0, w); } // two levels: every change costs an upload
  private lamp(w: Wearer) {
    const b = this.pulse() + this.lift * 1.1 + this.red * 0.5;
    return this.write(b, this.dead || this.tick < 0.58 ? 1 : 0.15, this.glitch, (w.own ? 1.5 : w.dist < 22 ? 1.3 : 0) * b, w);
  }
  private write(bright: number, colon: number, glitch: number, light: number, w: Wearer) {
    const M = this.M, o = this.o, c = LIN[tone(this.shown)], R = LIN[2], k = this.dead || this.red > 0.32 ? 1 : 0, l = this.lift * 0.35;
    if (glitch > 0) glitch = floor(glitch * 14) / 14; bright = Math.round(bright * 32) / 32; light = Math.round(light * 32) / 32;
    const r = c[0] + (R[0] - c[0]) * k + l, g = c[1] + (R[1] - c[1]) * k + l, b = c[2] + (R[2] - c[2]) * k + l;
    const same = M[o] === this.code && M[o + P.bright] === bright && M[o + P.glitch] === Math.fround(glitch) && M[o + P.light] === light && abs(M[o + P.rgb] - r) < 0.02 && abs(M[o + P.rgb + 1] - g) < 0.02;
    if (same && light === 0) return false;
    M[o] = this.code; M[o + P.width] = this.width; M[o + P.bright] = bright; M[o + P.colon] = colon; M[o + P.rgb] = r; M[o + P.rgb + 1] = g; M[o + P.rgb + 2] = b; M[o + P.glitch] = glitch; M[o + P.light] = light;
    M[o + P.lx] = w.local.x; M[o + P.lx + 1] = w.local.y; M[o + P.lx + 2] = w.local.z; return !same;
  }

  /** When and where the projection floats. */
  private float(dt: number, w: Wearer) {
    const d = w.dist; if (!w.own && d > 95) { this.up = this.dot = 0; return; }
    const ex = w.x - eye.x, ey = w.y + w.chest - eye.y, ez = w.z - eye.z, along = ex * eye.fx + ey * eye.fy + ez * eye.fz;
    let want = 0;
    if (w.own) want = w.hidden ? 0 : 1;
    if (this.dead) want = this.deadT < 0.9 && this.up > 0.05 ? 1 : 0;
    this.up += (want - this.up) * (1 - exp(-dt * (want ? 9 : 7))); if (this.up < 0.01) this.up = 0;
    this.dot = w.own || w.hidden || this.dead || !eye.seen ? 0 : min(1, max(0, (d - 11) / 6)) * min(1, max(0, (FAR - d) / 18)) * (1 - this.up);
    // beside the body on the side where the left arm is on screen, chest high; it follows the body, not every step
    this.chest = Number.isNaN(this.chest) ? w.chest : this.chest + (w.chest - this.chest) * (1 - exp(-dt * 7)); this.adsK += ((w.own && w.ads ? 1 : 0) - this.adsK) * (1 - exp(-dt * 12));
    // seen over my own shoulder it is always the left, however fast I spin: the crosshair is on the right
    const left = -(Math.cos(w.yaw) * eye.rx - sin(w.yaw) * eye.rz), over = w.own && -sin(w.yaw) * eye.fx - Math.cos(w.yaw) * eye.fz > -0.3; if (over) this.side = -1; else if (abs(left) > 0.3 || this.side === 0) this.side += (Math.sign(left) - this.side) * (1 - exp(-dt * 6));
    const deep = max(0.4, along), screen = 2 * eye.tan * deep, a = this.adsK; this.over = over;
    if (over) { // parts of the screen height, so a camera pushed in by a wall changes nothing
      this.h = 0.064; const half = (this.width * 0.5 + 0.17) * this.h; this.ox = -(0.072 + half); this.oy = 0.07 + 0.19 * a; this.oz = min(0.15, deep * 0.06);
    } else {
      const want_h = min(max(screen * 0.05, 0.16), 0.3 + 0.012 * d, this.hitT < 2 ? 0.8 : 0.42); this.h = this.h > 0.1 ? this.h + (want_h - this.h) * (1 - exp(-dt * 8)) : want_h;
      this.ox = this.side * (max(0.27, screen * 0.036) + (this.width * 0.5 + 0.17) * this.h); this.oy = 0.2 + 0.35 * this.h + max(0, screen - 9) * 0.02; this.oz = 0.1;
    }
    this.bx = w.x; this.by = w.y + this.chest; this.bz = w.z;
    this.spot = min(0.5, max(0.09, screen * 0.0125)); this.lx = w.lamp.x; this.ly = w.lamp.y; this.lz = w.lamp.z;
  }

  draw(f: Field) {
    if (!this.on) return; const u = this.up, c = RGB[tone(this.shown)], R = RGB[2], k = this.dead || this.red > 0.32 ? 1 : 0, own = this.over ? Kind.own : 0;
    if (u > 0) {
      const q = this.pulse(), g = this.lift, br = 0.35 + 0.65 * min(1.25, q), z = 1 + g * 0.12 + this.red * 0.05, e = u * u * (3 - 2 * u);
      const x = this.bx + (this.lx - this.bx) * (1 - e), y = this.by + (this.ly - this.by) * (1 - e), w = this.bz + (this.lz - this.bz) * (1 - e); // it grows out of the bracer
      // in the game the big clock at the top of the screen is enough: beside the body only seconds won and lost come up; the figures stand there in the menu
      const glass = this.led < 0 && !this.dead; if (glass) f.put(Kind.panel + own, x, y, w, this.ox * e, this.oy * e, this.oz * e, this.h * (0.25 + 0.75 * e) * z, this.code, this.width, this.lx, this.ly, this.lz, min(1, this.shown / FULL), this.dead ? min(1, 0.4 + this.deadT) : this.glitch, e * min(1, 0.55 + 0.45 * q),
        (c[0] + (R[0] - c[0]) * k) * br + g * 0.25, (c[1] + (R[1] - c[1]) * k) * br + g * 0.2, (c[2] + (R[2] - c[2]) * k) * br + g * 0.25, -this.side * 0.2);
      // numbers rise out of the glass; losses are thrown off sideways and fall apart
      for (const d of this.deltas) {
        if (d.t > MERGE + FLY) continue; const t = max(0, d.t - MERGE) / FLY, up = d.sign > 0, h = this.h * (0.78 + 0.3 * d.punch) * (up ? 1 : 1.08), v = 1 - (1 - t) * (1 - t);
        f.put(Kind.number + own, x, y, w, this.ox * e, this.oy * e, this.oz * e + 0.02, h, d.code, d.width, up ? 0 : this.side * v * 1.1, (glass ? 1.75 : 0.35) + d.row * 1.15 + (up ? 1.3 * v : -0.6 * t * t + 0.45 * t), 0, 0, up ? 0 : t * 1.4 + d.punch * 0.4, (1 - t * t) * u, up ? RGB[0][0] : R[0], up ? RGB[0][1] : R[1], up ? RGB[0][2] : R[2], 0);
      }
    }
    if (this.dot > 0) f.put(Kind.dot, this.lx, this.ly, this.lz, 0, 0, 0.06, this.spot, 0, 0, 0, 0, 0, 0, 0, this.dot * 0.85, c[0], c[1], c[2], 0);
  }
  /** For tests and the dev page. */
  get state() { return { time: this.time, shown: this.shown, up: this.up, h: this.h, side: this.side }; }
  /** Metres the figures stand from the wearer. */
  get reach() { return hypot(this.ox, this.oy); }
}
