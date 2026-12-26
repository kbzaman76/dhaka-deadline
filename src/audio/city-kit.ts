/** Small mixer parts the city and the metro share: an ear, looping voices and a few one-shot players, all counted against one budget. */
import type { Bank } from './bank';

/** Where the listener is; place() leaves pan, level and dullness of a point in pan, att, fc and dist. Same rules as the mixer. */
export class Ear {
  x = 0; y = 0; z = 0; pan = 0; att = 0; fc = 20000; dist = 0; private sn = 0; private cs = 1;
  set(x: number, y: number, z: number, yaw: number): void { this.x = x; this.y = y; this.z = z; this.sn = Math.sin(yaw); this.cs = Math.cos(yaw); }
  /** Share of a direction (world x, z) that lies to the right. */
  right(dx: number, dz: number): number { return this.cs * dx - this.sn * dz; }
  place(x: number, y: number, z: number, ref: number, max: number, pow = 1): void {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z, dh = Math.sqrt(dx * dx + dz * dz), d = this.dist = Math.sqrt(dh * dh + dy * dy), k = 1 / (dh + 1.1), back = Math.max(0, (this.sn * dx + this.cs * dz) * k), e = d / max;
    this.pan = (this.cs * dx - this.sn * dz) * k * 0.94; this.att = e >= 1 ? 0 : (d <= ref ? 1 : Math.pow(ref / d, pow)) * (1 - e * e) * (1 - 0.2 * back); this.fc = (20000 / (1 + d / 60)) * (1 - 0.6 * back);
  }
}

/** Voices in use by the city and the metro together. */
export class Budget { n = 0; peak = 0; constructor(readonly cap: number) {} add(k: number): void { this.n += k; if (this.n > this.peak) this.peak = this.n; } }

const same = (a: number, b: number) => Math.abs(a - b) <= 0.012 * (Math.abs(b) + 0.004);

/** Equal-power crossfade between two places of the same loop. */
const FADE = 1.2, IN = Float32Array.from({ length: 33 }, (_, i) => Math.sin((i / 32) * Math.PI / 2)), OUT = Float32Array.from({ length: 33 }, (_, i) => Math.cos((i / 32) * Math.PI / 2));
/**
 * One endless sound with level, side and tone. Its source exists only while it can be heard. With vary > 0 it never runs its loop round:
 * every few seconds it slips to another random place in it, at a slightly different speed, so no lag repeats. beat: a machine slips by whole
 * turns of that many seconds and stays in step.
 */
export class Loop {
  private src: AudioBufferSourceNode | null = null; private own: GainNode | null = null; private prev: GainNode | null = null; private old = 0; private hopAt = 0; private readonly g: GainNode; private readonly p: StereoPannerNode; private readonly f: BiquadFilterNode | null = null;
  private lg = 0; private lp = 0; private lf = 0; private lr = 1; private quiet = 0; private trim = 1; private from = 0; private at = 0;
  constructor(private readonly ctx: BaseAudioContext, private readonly bank: Bank, private readonly use: Budget, private readonly rand: () => number, readonly id: string, out: AudioNode, tone = false, private readonly vary = 0, private readonly beat = 0) {
    this.g = ctx.createGain(); this.g.gain.value = 0; this.p = ctx.createStereoPanner(); this.p.connect(out);
    if (tone) { this.f = ctx.createBiquadFilter(); this.f.type = 'lowpass'; this.f.Q.value = 0.4; this.f.frequency.value = this.lf = 8000; this.f.connect(this.g); } this.g.connect(this.p);
  }
  get on(): boolean { return this.src !== null; }
  private start(t: number, buf: AudioBuffer, rate: number, fade: boolean): void {
    const q = this.src = this.ctx.createBufferSource(), g = this.own = this.ctx.createGain(); q.buffer = buf; q.loop = true; q.playbackRate.value = rate * (1 + (this.rand() * 2 - 1) * this.vary); q.connect(g); g.connect(this.f ?? this.g);
    if (fade) g.gain.setValueCurveAtTime(IN, t, FADE); const D = buf.duration; this.from = fade && this.beat ? (this.from + (t - this.at) * rate + this.beat * Math.ceil(this.rand() * (D / this.beat - 2))) % D : this.rand() * D; this.at = t;
    q.start(t, this.from); this.use.add(1); this.hopAt = this.vary || this.beat ? t + 4 + this.rand() * 6 : Infinity;
  }
  /** Call at 20 Hz. level 1 = the loudness written in the bank. A level near 0 fades out and hands the voice back. */
  set(level: number, pan: number, tc: number, fc = 0, rate = 1): void {
    const t = this.ctx.currentTime; if (this.old && t > this.old + 0.02) { this.old = 0; this.prev!.disconnect(); this.prev = null; this.use.add(-1); }
    if (level < 0.012) {
      if (!this.src) return;
      if (!this.quiet) { this.quiet = t; this.g.gain.setTargetAtTime(0, t, Math.min(0.5, tc)); this.lg = 0; }
      else if (t - this.quiet > 5 * Math.min(0.5, tc)) { this.src.stop(); this.src = null; this.own!.disconnect(); this.own = null; this.quiet = 0; this.use.add(-1); }
      return;
    }
    this.quiet = 0;
    if (!this.src) {
      const s = this.bank.get(this.id); if (!s || this.use.n >= this.use.cap) return;
      this.start(t, s.buf, this.lr = rate, false); this.trim = s.trim; this.lg = 0; this.p.pan.setValueAtTime(this.lp = pan, t); if (this.f && fc) this.f.frequency.setValueAtTime(this.lf = fc, t);
    } else if (t > this.hopAt && !this.old) {
      if (this.use.n >= this.use.cap) this.hopAt = t + 0.5; else { this.prev = this.own; this.prev!.gain.setValueCurveAtTime(OUT, t, FADE); this.src.stop(this.old = t + FADE); this.start(t, this.src.buffer!, rate, true); }
    }
    if (!same(level, this.lg)) this.g.gain.setTargetAtTime((this.lg = level) * this.trim, t, tc);
    if (Math.abs(pan - this.lp) > 0.015) this.p.pan.setTargetAtTime(this.lp = pan, t, 0.06);
    if (this.f && fc && !same(fc, this.lf)) this.f.frequency.setTargetAtTime(this.lf = fc, t, 0.08);
    if (Math.abs(rate - this.lr) > 0.0015) this.src!.playbackRate.setTargetAtTime(this.lr = rate, t, 0.07);
  }
}

class Shot {
  src: AudioBufferSourceNode | null = null; x = 0; y = 0; z = 0; vx = 0; vz = 0; ref = 1; max = 1; pow = 1; base = 0; fcMax = 20000; loud = 0; t0 = 0; end = 0; keep = 0; lg = 0; out: AudioNode | null = null;
  constructor(readonly g: GainNode, readonly f: BiquadFilterNode, readonly p: StereoPannerNode) {}
}
/** One-shots that stay pinned to the world while they sound. */
export class Shots {
  private readonly list: Shot[] = [];
  constructor(private readonly ctx: BaseAudioContext, private readonly bank: Bank, private readonly use: Budget, private readonly ear: Ear, n: number) {
    for (let i = 0; i < n; i++) { const g = ctx.createGain(), f = ctx.createBiquadFilter(), p = ctx.createStereoPanner(); f.type = 'lowpass'; f.Q.value = 0.3; f.connect(g); g.connect(p); this.list.push(new Shot(g, f, p)); }
  }
  /** How many sounds that matter are playing: the beds make room for them. */
  get kept(): number { let n = 0; for (const q of this.list) if (q.src && q.keep) n++; return n; }
  /**
   * keep: 0 only when there is room; 1 may push a 0 out, or go one voice over the budget; 2 a warning, always sounds and may push out anything else.
   * Moves at vx, vz m/s. False when there is no room or it would not be heard.
   */
  play(id: string, out: AudioNode, gain: number, rate: number, x: number, y: number, z: number, ref: number, max: number, pow = 1, keep: 0 | 1 | 2 = 0, fcMax = 20000, vx = 0, vz = 0): boolean {
    const s = this.bank.get(id); if (!s) return false;
    this.ear.place(x, y, z, ref, max, pow); const lv = gain * this.ear.att; if (lv < 0.01) return false;
    let q: Shot | null = null, weak: Shot | null = null;
    for (const c of this.list) if (!c.src) q ??= c; else if (c.keep < keep && (!weak || c.keep < weak.keep || (c.keep === weak.keep && c.loud < weak.loud))) weak = c;
    const full = this.use.n >= this.use.cap;
    if (!q || full) { if (weak) { this.free(weak, q !== null); q ??= weak; } else if (!q || keep === 0 || (keep === 1 && this.use.n > this.use.cap)) return false; }
    const t = this.ctx.currentTime, b = q.src = this.ctx.createBufferSource(); b.buffer = s.buf; b.playbackRate.value = rate; b.connect(q.f);
    if (q.out !== out) { q.p.disconnect(); q.p.connect(out); q.out = out; }
    q.x = x; q.y = y; q.z = z; q.vx = vx; q.vz = vz; q.ref = ref; q.max = max; q.pow = pow; q.base = gain * s.trim; q.fcMax = fcMax; q.loud = lv; q.t0 = t; q.end = t + s.buf.duration / rate; q.keep = keep; q.lg = q.base * this.ear.att;
    for (const a of [q.g.gain, q.p.pan, q.f.frequency]) a.cancelScheduledValues(0);
    q.g.gain.setValueAtTime(q.lg, t); q.p.pan.setValueAtTime(this.ear.pan, t); q.f.frequency.setValueAtTime(Math.min(fcMax, this.ear.fc), t); b.start(t); this.use.add(1); return true;
  }
  private free(q: Shot, soft = false): void {
    if (soft) { const t = this.ctx.currentTime; q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, 0.012); q.src!.stop(t + 0.08); } else { q.src!.stop(); q.src!.disconnect(); }
    q.src = null; this.use.add(-1);
  }
  /** Call at 20 Hz. */
  update(dt: number): void {
    const t = this.ctx.currentTime;
    for (const q of this.list) if (q.src && t > q.t0) {
      if (t > q.end + 0.03) { this.free(q); continue; }
      q.x += q.vx * dt; q.z += q.vz * dt; this.ear.place(q.x, q.y, q.z, q.ref, q.max, q.pow); const l = q.base * this.ear.att;
      if (!same(l, q.lg)) q.g.gain.setTargetAtTime(q.lg = l, t, 0.05); q.p.pan.setTargetAtTime(this.ear.pan, t, 0.05); q.f.frequency.setTargetAtTime(Math.min(q.fcMax, this.ear.fc), t, 0.05);
    }
  }
}
