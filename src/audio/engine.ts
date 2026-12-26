/** Mixer, voices and placement in the world. Works on a live or an offline context. */
import type { LoopName, Sfx } from '../contracts';
import type { Surface } from '../../shared/colliders';
import { BODY_N, FAR_N, STEP_N, TAIL_N, type Bank } from './bank';

const C = 343; // speed of sound, m/s
const MUSIC_TRIM = 2; // the theme plays alone, so it may stand 6 dB taller than its notes were balanced at
const NEAR_A = 38, NEAR_B = 85; // gunshots cross from the close to the distant recording between these ranges

interface Def {
  ids?: string[]; // variants; default is the name itself
  prio: number; // 0..10
  ref?: number; max?: number; // placement: full level inside ref metres, silent at max
  jit?: number; // random pitch
  duck?: [amount: number, hold: number, release: number];
}
const v = (id: string, n: number) => Array.from({ length: n }, (_, i) => id + i);
const DEF: Record<Sfx, Def> = {
  dry: { prio: 6, ref: 2, max: 25, jit: 0.03 }, reloadStart: { prio: 5, ref: 3, max: 32, jit: 0.02 }, reloadEnd: { prio: 5, ref: 3, max: 36, jit: 0.02 }, swap: { prio: 4, ref: 2.5, max: 25, jit: 0.03 },
  pickup: { prio: 5, ref: 2.5, max: 22, jit: 0.04 }, timePickup: { prio: 6, ref: 3, max: 30 }, buy: { prio: 7, ref: 3, max: 30 }, deny: { prio: 6 }, click: { prio: 6 }, open: { prio: 6 },
  hit: { ids: v('hit', 2), prio: 8 }, headshot: { prio: 9 }, armorHit: { ids: v('armorHit', 2), prio: 6, ref: 4, max: 60, jit: 0.03 },
  kill: { prio: 9, duck: [0.6, 0.2, 0.4] }, steal: { prio: 10, duck: [0.4, 1.1, 0.6] }, hurt: { ids: v('hurt', 2), prio: 9, ref: 4, max: 40, jit: 0.04 }, death: { prio: 10, ref: 6, max: 60, duck: [0.25, 2, 0.8] },
  land: { ids: v('land', 2), prio: 4, ref: 4, max: 45, jit: 0.05 }, jump: { ids: v('jump', 2), prio: 3, ref: 3, max: 28, jit: 0.05 }, splash: { ids: v('splash', 2), prio: 5, ref: 6, max: 75, jit: 0.06 },
  explosion: { ids: v('explosion', 2), prio: 10, ref: 14, max: 700, jit: 0.04 }, smoke: { prio: 5, ref: 6, max: 70 }, nadeBounce: { ids: v('nadeBounce', 2), prio: 7, ref: 5, max: 50, jit: 0.04 }, nadeThrow: { prio: 5, ref: 3, max: 28, jit: 0.03 },
  heal: { prio: 5, ref: 3, max: 25 }, adren: { prio: 6, ref: 3, max: 25 }, pulse: { prio: 7, ref: 6, max: 60 }, crate: { prio: 6, ref: 4, max: 45 }, riftStart: { prio: 8, ref: 70, max: 900 }, airdrop: { prio: 8, ref: 60, max: 900 },
  lowTime: { prio: 9 }, spawn: { prio: 7, ref: 5, max: 50 }, whiz: { ids: v('whiz', 3), prio: 7, ref: 3, max: 18, jit: 0.1 },
};
interface LoopDef { id: string; ref?: number; max?: number; bus: 'amb' | 'sfx'; tc: number }
const LOOPS: Record<Exclude<LoopName, 'ambient'>, LoopDef> = {
  wind: { id: 'l_wind', bus: 'amb', tc: 0.12 }, plane: { id: 'l_plane', bus: 'sfx', ref: 45, max: 700, tc: 0.1 },
  rift: { id: 'l_rift', bus: 'amb', ref: 16, max: 170, tc: 0.15 }, heartbeat: { id: 'l_heart', bus: 'sfx', tc: 0.15 },
};

class Voice {
  src: AudioBufferSourceNode | null = null;
  start = 0; end = 0; prio = 0; lvl = 0; dying = false; kind = 0;
  placed = false; x = 0; y = 0; z = 0; base = 0; ref = 1; max = 1; fcMax = 20000;
  constructor(readonly g: GainNode, readonly f: BiquadFilterNode, readonly p: StereoPannerNode) {}
  readonly done = (e: Event) => { if (e.target === this.src) { this.src!.disconnect(); this.src = null; this.dying = false; } };
}
interface LiveLoop { def: LoopDef; g: GainNode; f: BiquadFilterNode; p: StereoPannerNode; src: AudioBufferSourceNode | null; level: number; seen: number; quiet: number; d: number; dt: number; rate: number }
interface Shooter { w: number; x: number; z: number; t: number; tail: Voice | null; n: number }

export interface EngineOpts { touch?: boolean; rand?: () => number }

export class Engine {
  readonly master: GainNode; readonly musicOut: GainNode;
  /** Where src/audio/city.ts plugs in: `amb` ducks under guns and close feet, `sfx` never does. */
  readonly sfx: GainNode; readonly amb: GainNode; private readonly ambDuck: GainNode; private readonly ambDip: GainNode; private readonly musDuck: GainNode; private readonly musVol: GainNode;
  readonly comp: DynamicsCompressorNode;
  private readonly voices: Voice[] = []; readonly maxVoices: number;
  private readonly loops = new Map<LoopName, LiveLoop>();
  private readonly shooters: Shooter[] = Array.from({ length: 32 }, () => ({ w: 0, x: 0, z: 0, t: -9, tail: null, n: 0 }));
  private readonly selfShooter: Shooter = { w: 0, x: 0, z: 0, t: -9, tail: null, n: 0 };
  private readonly lastPlay = new Map<Sfx, { t: number; x: number }>();
  private readonly rand: () => number;
  private lx = 0; private ly = 0; private lz = 0; private sn = 0; private cs = 1; private lastPlace = 0;
  // results of place()
  private pan = 0; private att = 1; private fc = 20000; private dist = 0;
  // the evening bed
  private ambG: GainNode | null = null; private ambLevel = 0; private ambSeen = 0; private ambOn = false; private nextBird = 0;
  peakVoices = 0; dropped = 0; played = 0;
  /** Context time of the last gunfire within earshot and of the last footstep close by that was not mine. */
  loudAt = -99; stepAt = -99;
  private dipTo = 1; private dipEnd = 0;

  constructor(readonly ctx: BaseAudioContext, readonly bank: Bank, o: EngineOpts = {}) {
    this.rand = o.rand ?? Math.random; this.maxVoices = o.touch ? 18 : 28;
    const gain = (to: AudioNode, g = 1) => { const n = ctx.createGain(); n.gain.value = g; n.connect(to); return n; };
    // everything -> compressor -> soft clip that cannot pass 0 dBFS -> master volume
    this.master = gain(ctx.destination);
    const clip = ctx.createWaveShaper(), N = 4097, cv = new Float32Array(N);
    for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 4, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); }
    clip.curve = cv; clip.connect(this.master);
    const post = gain(clip, 0.25 * 0.98); // 1/4 for the curve's +-4 range, the rest undoes the compressor's built-in make-up
    const c = this.comp = ctx.createDynamicsCompressor();
    c.threshold.value = -15; c.knee.value = 12; c.ratio.value = 4.5; c.attack.value = 0.003; c.release.value = 0.16; c.connect(post);
    this.sfx = gain(c); this.ambDuck = gain(c); this.ambDip = gain(this.ambDuck); this.amb = gain(this.ambDip); this.musDuck = gain(c); this.musVol = gain(this.musDuck); this.musicOut = this.musVol;
    for (let i = 0; i < this.maxVoices + 12; i++) {
      const g = ctx.createGain(), f = ctx.createBiquadFilter(), p = ctx.createStereoPanner(); f.type = 'lowpass'; f.Q.value = 0.3;
      f.connect(g); g.connect(p); p.connect(this.sfx); this.voices.push(new Voice(g, f, p));
    }
  }

  setVolume(master: number, music: number, muted = false): void {
    const t = this.ctx.currentTime; // squared: sliders feel even to the ear
    this.master.gain.setTargetAtTime(muted ? 0 : master * master, t, 0.03); this.musVol.gain.setTargetAtTime(music * music * MUSIC_TRIM, t, 0.05);
  }

  // ---------------------------------------------------------------- placement
  listener(x: number, y: number, z: number, yaw: number): void {
    this.lx = x; this.ly = y; this.lz = z; this.sn = Math.sin(yaw); this.cs = Math.cos(yaw);
    const now = this.ctx.currentTime;
    if (now - this.lastPlace < 0.05) return;
    this.lastPlace = now;
    // keep ringing sounds pinned to the world while the player turns
    for (const q of this.voices) if (q.src && q.placed && !q.dying && q.end - now > 0.1) {
      this.place(q.x, q.y, q.z, q.ref, q.max);
      q.p.pan.setTargetAtTime(this.pan, now, 0.03); q.f.frequency.setTargetAtTime(Math.min(this.fc, q.fcMax), now, 0.03); q.g.gain.setTargetAtTime(q.base * this.att, now, 0.03);
    }
    this.sweepLoops(now);
  }
  /** Pan from bearing, level and dullness from distance; sounds behind you lose their top, like behind your own ears. */
  private place(x: number, y: number, z: number, ref: number, max: number): void {
    const dx = x - this.lx, dy = y - this.ly, dz = z - this.lz, dh = Math.hypot(dx, dz), d = this.dist = Math.hypot(dh, dy);
    const w = dh / (dh + 1.1), k = dh > 0.01 ? w / dh : 0;
    const right = (this.cs * dx - this.sn * dz) * k, back = Math.max(0, (this.sn * dx + this.cs * dz) * k);
    this.pan = right * 0.94;
    const e = Math.max(0, 1 - (d / max) * (d / max));
    this.att = (d <= ref ? 1 : ref >= 8 ? Math.pow(ref / d, 0.85) : ref / d) * e * (1 - 0.2 * back); // big sounds carry
    this.fc = 20000 / (1 + d / 60) * (1 - 0.8 * back);
  }

  // ---------------------------------------------------------------- voices
  /** Starts a sound. x === null means "in your head" (centre, unfiltered). */
  private fire(id: string, gain: number, rate: number, prio: number, when: number, x: number | null, y: number, z: number, ref: number, max: number, fcMax = 20000, pan = 0): Voice | null {
    const s = this.bank.get(id); if (!s) return null;
    let att = 1, fc = fcMax;
    if (x !== null) { this.place(x, y, z, ref, max); att = this.att; pan = this.pan; fc = Math.min(fcMax, this.fc); }
    const base = gain * s.trim, lvl = base * att;
    if (lvl < 0.0006) return null;
    const now = this.ctx.currentTime, score = prio * 6 + 8.7 * Math.log(gain * att + 1e-6);
    let free: Voice | null = null, fading: Voice | null = null, n = 0, worst: Voice | null = null, ws = Infinity;
    for (const q of this.voices) {
      if (!q.src) { free = q; continue; }
      if (q.dying) { if (!fading || q.end < fading.end) fading = q; continue; }
      n++;
      const age = Math.max(0, now - q.start) / Math.max(0.05, q.end - q.start), qs = q.lvl - 48 * age;
      if (qs < ws) { ws = qs; worst = q; }
    }
    if (n >= this.maxVoices) { if (!worst || ws > score) { this.dropped++; return null; } this.release(worst, 0.004); n--; }
    if (!free) { if (!fading) { this.dropped++; return null; } free = fading; free.src!.onended = null; free.src!.disconnect(); free.src!.stop(); }
    const q = free, src = this.ctx.createBufferSource();
    src.buffer = s.buf; src.playbackRate.value = rate; src.onended = q.done; src.connect(q.f);
    const t = Math.max(now, when);
    q.src = src; q.start = t; q.end = t + s.buf.duration / rate; q.prio = prio; q.lvl = score; q.dying = false;
    q.placed = x !== null; q.x = x ?? 0; q.y = y; q.z = z; q.base = base; q.ref = ref; q.max = max; q.fcMax = fcMax;
    q.g.gain.cancelScheduledValues(0); q.p.pan.cancelScheduledValues(0); q.f.frequency.cancelScheduledValues(0);
    q.g.gain.setValueAtTime(lvl, now); q.p.pan.setValueAtTime(pan, now); q.f.frequency.setValueAtTime(fc, now);
    src.start(t); this.played++; if (n + 1 > this.peakVoices) this.peakVoices = n + 1;
    return q;
  }
  private release(q: Voice, tc: number, at = this.ctx.currentTime): void {
    if (!q.src || q.dying) return;
    q.dying = true; q.end = at + tc * 5; q.g.gain.setTargetAtTime(0, at, tc); q.src.stop(q.end);
  }
  private jit(k: number): number { return 1 + (this.rand() * 2 - 1) * k; }
  /** A variant index different from the last one, preferring what is already rendered. */
  private variant(prefix: string, n: number, last: number): number {
    const a = (this.rand() * n) | 0;
    for (let i = 0; i < n; i++) { const k = (a + i) % n; if ((k !== last || n === 1) && this.bank.get(prefix + k)) return k; }
    return last >= 0 ? last : 0;
  }
  private duck(amount: number, hold: number, rel: number): void {
    const t = this.ctx.currentTime;
    for (const [n, k] of [[this.ambDuck, 1], [this.musDuck, 0.75]] as const) {
      n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(1 - (1 - amount) * k, t, 0.02); n.gain.setTargetAtTime(1, t + hold, rel);
    }
  }

  /** A shallower, shorter duck of the beds alone, for other people's shots and feet. It never lifts a deeper one that is still holding. */
  private dip(amount: number, hold: number, rel: number, at = this.ctx.currentTime): void {
    if (at < this.dipEnd && (amount > this.dipTo + 0.02 || (amount > this.dipTo - 0.02 && at + hold < this.dipEnd + 0.12))) return;
    this.dipTo = amount; this.dipEnd = at + hold; const p = this.ambDip.gain; p.cancelScheduledValues(at); p.setTargetAtTime(amount, at, 0.03); p.setTargetAtTime(1, at + hold, rel);
  }

  // ---------------------------------------------------------------- guns
  shot(w: number, x: number, y: number, z: number, self: boolean): void {
    if (w < 1 || w > 7) return;
    const now = this.ctx.currentTime, g = `g${w}`;
    if (self) {
      const s = this.selfShooter, auto = now - s.t < 0.4 && s.w === w;
      s.n = this.variant(g + 'b', BODY_N, s.n);
      this.fire(g + 'b' + s.n, 1, this.jit(0.022), 10, now, null, 0, 0, 1, 1, 20000, (this.rand() - 0.5) * 0.08);
      if (s.tail && s.tail.src && !s.tail.dying && auto) this.release(s.tail, 0.045);
      s.tail = this.fire(g + 't' + this.variant(g + 't', TAIL_N, -1), 0.8, this.jit(0.03), 7, now, null, 0, 0, 1, 1, 9000, (this.rand() - 0.5) * 0.3);
      s.w = w; s.t = now;
      if (w === 3) this.fire('g3a', 1, this.jit(0.03), 6, now + 0.26, null, 0, 0, 1, 1); else if (w === 6) this.fire('g6a', 1, this.jit(0.02), 6, now + 0.4, null, 0, 0, 1, 1);
      this.duck(w === 6 || w === 3 ? 0.3 : 0.45, 0.25, 0.45); this.loudAt = now;
      return;
    }
    // which gunman is this? Continuing fire replaces its own echo instead of stacking a new one per round
    let s = this.shooters[0], old = Infinity, found = false;
    for (const q of this.shooters) {
      if (q.w === w && now - q.t < 0.6 && Math.abs(q.x - x) + Math.abs(q.z - z) < 5) { s = q; found = true; break; }
      if (q.t < old) { old = q.t; s = q; }
    }
    if (!found) { s.tail = null; s.n = -1; }
    this.place(x, y, z, 8, 650);
    const d = this.dist, at = now + d / C, a = d <= NEAR_A ? 0 : d >= NEAR_B ? 1 : (d - NEAR_A) / (NEAR_B - NEAR_A), r = this.jit(0.03);
    if (a < 1) {
      s.n = this.variant(g + 'b', BODY_N, s.n);
      this.fire(g + 'b' + s.n, 0.82 * Math.cos(a * Math.PI / 2), r, 7, at, x, y, z, 8, 650, 15000);
      if (d < 25 && (w === 3 || w === 6)) this.fire(g + 'a', 0.7, this.jit(0.03), 3, at + (w === 3 ? 0.26 : 0.4), x, y, z, 5, 40);
    }
    if (d < 320) { this.dip(0.36 + 0.4 * d / 320, 0.4, 0.5, Math.max(now, at - 0.06)); if (d < 100) this.loudAt = at; }
    const next = a > 0
      ? this.fire(g + 'f' + (s.n = this.variant(g + 'f', FAR_N, s.n)), 0.3 + 0.7 * Math.sin(a * Math.PI / 2), r, 6, at, x, y, z, 8, 650)
      : this.fire(g + 't' + this.variant(g + 't', TAIL_N, -1), 1.25, r, 5, at, x, y, z, 10, 650);
    if (found && s.tail && s.tail.src && next) this.release(s.tail, 0.07, at);
    s.w = w; s.x = x; s.z = z; s.t = now; if (next) s.tail = next;
  }

  // ---------------------------------------------------------------- feet
  private lastStep = -1;
  step(surf: Surface, x: number, y: number, z: number, loud: number, self: boolean): void {
    const k = `s_${surf === 'flesh' ? 'dirt' : surf}`, l = Math.min(1.3, Math.max(0, loud));
    if (l <= 0.01) return;
    const n = this.lastStep = this.variant(k, STEP_N, this.lastStep), g = 0.18 + 0.82 * l, fc = 2600 + 15000 * l * l;
    if (self) this.fire(k + n, g * 0.36, this.jit(0.06), 3, 0, null, 0, 0, 1, 1, fc, (n & 1 ? 0.1 : -0.1));
    else {
      const q = this.fire(k + n, g * 1.9, this.jit(0.06), 4, 0, x, y, z, 5, 26 + 26 * l, fc);
      if (q && this.dist < 24) { this.stepAt = this.ctx.currentTime; this.dip(0.42 + 0.45 * Math.max(0, this.dist - 13) / 11, 0.45, 0.6); }
    }
  }

  // ---------------------------------------------------------------- one-shots
  play(n: Sfx, o?: { x?: number; y?: number; z?: number; vol?: number; rate?: number }): void {
    const d = DEF[n]; if (!d) return;
    const now = this.ctx.currentTime, placed = o?.x !== undefined, x = placed ? o!.x! : null;
    let last = this.lastPlay.get(n); if (!last) this.lastPlay.set(n, last = { t: -1, x: 0 });
    if (now - last.t < 0.028 && Math.abs(last.x - (x ?? 0)) < 1) return; // nine pellets, one tick
    last.t = now; last.x = x ?? 0;
    const y = o?.y ?? this.ly, z = o?.z ?? 0, vol = o?.vol ?? 1;
    let id = d.ids ? d.ids[(this.rand() * d.ids.length) | 0] : n as string, at = now;
    if (!this.bank.get(id) && d.ids) id = d.ids[0];
    const rate = (o?.rate ?? 1) * (d.jit ? this.jit(d.jit) : 1), ref = d.ref ?? 5, max = d.max ?? 60;
    if (n === 'explosion') {
      let dist = 0; if (placed) { this.place(x!, y, z, ref, max); dist = this.dist; }
      if (dist > 60) id = this.bank.get('explosionFar1') && this.rand() < 0.5 ? 'explosionFar1' : 'explosionFar0';
      this.loudAt = at += dist / C; const near = Math.max(0, 1 - dist / 90); this.duck(1 - 0.85 * near, 0.5 + 0.6 * near, 0.7);
    } else if (d.duck) { if (!placed) this.duck(...d.duck); }
    this.fire(id, vol, rate, d.prio, at, x, y, z, ref, max);
  }

  // ---------------------------------------------------------------- loops
  loop(n: LoopName, level: number, x?: number, y?: number, z?: number): void {
    const now = this.ctx.currentTime, l = level > 0 ? Math.min(1.5, level) : 0;
    if (n === 'ambient') { this.ambSeen = now; this.ambient(l, now); return; }
    let q = this.loops.get(n);
    if (!q) {
      if (l <= 0) return;
      const def = LOOPS[n], g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(), p = this.ctx.createStereoPanner();
      g.gain.value = 0; f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.value = 12000; f.connect(g); g.connect(p); p.connect(def.bus === 'amb' ? this.amb : this.sfx);
      q = { def, g, f, p, src: null, level: 0, seen: now, quiet: 0, d: -1, dt: 0, rate: 1 }; this.loops.set(n, q);
    }
    q.seen = now;
    const s = this.bank.get(q.def.id); if (!s) return;
    if (l > 0 && !q.src) { q.src = this.ctx.createBufferSource(); q.src.buffer = s.buf; q.src.loop = true; q.src.connect(q.f); q.src.start(now, this.rand() * s.buf.duration * (n === 'heartbeat' ? 0 : 1)); q.d = -1; }
    if (l <= 0) { this.quietLoop(q, now); return; }
    q.quiet = 0;
    let g = s.trim * l, fc = 14000, rate = 1, pan = 0;
    if (n === 'wind') { g = s.trim * Math.pow(l, 1.4); fc = 450 + 6500 * l * l; rate = 0.72 + 0.5 * l; }
    else if (n === 'heartbeat') { rate = 0.92 + 0.42 * l; fc = 1200; }
    if (x !== undefined && q.def.ref) {
      this.place(x, y ?? 0, z ?? 0, q.def.ref, q.def.max!); g *= this.att; pan = this.pan; fc = Math.min(fc, this.fc);
      if (n === 'plane') { // passing over: pitch bends with closing speed
        if (q.d >= 0 && now - q.dt > 0.08) { const vr = (this.dist - q.d) / (now - q.dt); q.rate += (Math.max(0.8, Math.min(1.25, 1 - vr / C)) - q.rate) * 0.35; q.d = this.dist; q.dt = now; } else if (q.d < 0) { q.d = this.dist; q.dt = now; q.rate = 1; }
        rate = q.rate;
      }
    }
    if (now - q.level < 0.045) return; // 20 Hz of automation is plenty
    q.level = now;
    const tc = q.def.tc; q.g.gain.setTargetAtTime(g, now, tc); q.f.frequency.setTargetAtTime(fc, now, tc); q.p.pan.setTargetAtTime(pan, now, 0.05); q.src!.playbackRate.setTargetAtTime(rate, now, 0.15);
  }
  private quietLoop(q: LiveLoop, now: number): void {
    if (!q.src) return;
    if (!q.quiet) { q.quiet = now; q.g.gain.cancelScheduledValues(now); q.g.gain.setTargetAtTime(0, now, 0.22); q.src.stop(now + 1.6); }
    else if (now - q.quiet > 1.6) { q.src.disconnect(); q.src = null; q.quiet = 0; }
  }
  /** Loops nobody has asked for lately fade out, so a dropped scene cannot leave a plane droning. */
  sweepLoops(now = this.ctx.currentTime): void {
    for (const q of this.loops.values()) if (now - q.seen > 1.5) this.quietLoop(q, now);
    if (this.ambLevel > 0 && now - this.ambSeen > 4) this.ambient(0, now);
  }
  private ambient(l: number, now: number): void {
    if (l > 0 && !this.ambOn && this.bank.get('l_crick') && this.bank.get('l_water') && this.bank.get('l_amb')) {
      this.ambOn = true; this.ambG = this.ctx.createGain(); this.ambG.gain.value = 0; this.ambG.connect(this.amb); this.nextBird = now + 5;
      // each bed plays twice from different places in the loop, one per ear: wide without a second buffer
      for (const [id, g, wide, rate] of [['l_amb', 1, 0.8, 1], ['l_water', 1, 0.55, 1], ['l_crick', 1, 0.95, 1]] as const) {
        const s = this.bank.get(id)!;
        for (const side of [-1, 1]) {
          const src = this.ctx.createBufferSource(), a = this.ctx.createGain(), p = this.ctx.createStereoPanner();
          src.buffer = s.buf; src.loop = true; src.playbackRate.value = rate * (side < 0 ? 1 : 0.965); a.gain.value = g * s.trim * 0.75; p.pan.value = side * wide;
          src.connect(a); a.connect(p); p.connect(this.ambG); src.start(now, side < 0 ? 0 : s.buf.duration * 0.47);
        }
      }
    }
    if (!this.ambG) return;
    if (Math.abs(l - this.ambLevel) > 0.01) { this.ambLevel = l; this.ambG.gain.setTargetAtTime(l, now, 0.8); }
    if (l > 0.05 && now > this.nextBird) {
      this.nextBird = now + 16 + this.rand() * 34;
      const s = this.bank.get('bird' + ((this.rand() * 3) | 0)); if (!s) return;
      const src = this.ctx.createBufferSource(), a = this.ctx.createGain(), p = this.ctx.createStereoPanner();
      src.buffer = s.buf; src.playbackRate.value = this.jit(0.05); a.gain.value = s.trim * (0.5 + this.rand() * 0.7); p.pan.value = (this.rand() * 2 - 1) * 0.85;
      src.connect(a); a.connect(p); p.connect(this.ambG); src.onended = () => { a.disconnect(); p.disconnect(); }; src.start(now + 0.05);
    }
  }
  /** Voices sounding now. */
  get active(): number { let n = 0; for (const q of this.voices) if (q.src) n++; return n; }
}
