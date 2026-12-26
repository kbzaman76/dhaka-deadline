/**
 * Three-wheelers to the ear: the single-cylinder putter of a CNG, the whine of a battery rickshaw, rolling noise, horns and
 * bumps. Adds its own few voices to the running mixer and leaves everything that is there untouched.
 */
import type { AudioApi } from '../contracts';
import type { AudioDebug } from './audio';

export interface MotorSound {
  id: number; kind: 0 | 1;
  x: number; y: number; z: number;
  /** m/s, and how hard the engine works, 0..1 */
  speed: number; gas: number;
  /** engine runs (somebody sits at the handlebar) */
  on: boolean; horn: boolean;
  /** I sit in it */
  self: boolean;
}
export interface VehicleAudio {
  /** Every frame, with everything that makes a noise nearby. */
  frame(x: number, y: number, z: number, yaw: number, list: MotorSound[]): void;
  /** Sheet metal against something, 0..1. */
  bump(x: number, y: number, z: number, hard: number): void;
}

const SR = 22050, FIRE = 23; // firings per second in the recording at rate 1
type Buf = { motor: [AudioBuffer, AudioBuffer]; roll: AudioBuffer; horn: [AudioBuffer, AudioBuffer]; bump: AudioBuffer };
function render(): Buf {
  let seed = 9; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const make = (n: number, f: (d: Float32Array) => void) => { const b = new AudioBuffer({ length: n, sampleRate: SR }), d = b.getChannelData(0); f(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) d[i] /= m || 1; return b; };
  // sixteen firings, no two alike; the tail of the last one runs into the first
  const cyc = Math.round(SR / FIRE), N = 16, putter = make(cyc * N, (d) => {
    for (let c = 0; c < N; c++) {
      const at = c * cyc + Math.round((rnd() - 0.5) * cyc * 0.05), a = 0.8 + rnd() * 0.35, f1 = 88 + rnd() * 8, f2 = 205 + rnd() * 20; let lp = 0, lp2 = 0;
      for (let i = 0; i < cyc * 2.6; i++) {
        const t = i / SR, env = Math.exp(-t * 46) * Math.min(1, t * 900), n = rnd() * 2 - 1; lp += (n - lp) * 0.22; lp2 += (lp - lp2) * 0.5;
        const v = a * (Math.sin(6.283 * f1 * t) * Math.exp(-t * 30) + 0.55 * Math.sin(6.283 * f2 * t + 0.6) * Math.exp(-t * 52) + 0.24 * Math.sin(6.283 * 610 * t) * Math.exp(-t * 95) + 0.8 * lp2 * env);
        d[(at + i + d.length) % d.length] += v;
      }
      // valve gear between the firings
      for (const off of [0.36, 0.62]) { const s = at + Math.round(cyc * off); for (let i = 0; i < 160; i++) d[(s + i + d.length) % d.length] += (rnd() * 2 - 1) * 0.11 * Math.exp(-i / 34); }
    }
  });
  // a motor behind a gearbox: a stack of tones that all fit the loop, with a slow beat
  const L = SR, whine = make(L, (d) => { for (let i = 0; i < L; i++) { const t = i / SR, w = 6.28318 * t; d[i] = 0.5 * Math.sin(w * 196) + 0.34 * Math.sin(w * 392 + 0.4 * Math.sin(w * 7)) + 0.3 * Math.sin(w * 1176) * (0.75 + 0.25 * Math.sin(w * 5)) + 0.17 * Math.sin(w * 1960 + Math.sin(w * 11)) + 0.1 * Math.sin(w * 2745) + 0.05 * (rnd() * 2 - 1); } });
  const roll = make(SR * 2, (d) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { a += (rnd() * 2 - 1 - a) * 0.09; b += (a - b) * 0.004; d[i] = (a - b) * (1 + 0.5 * Math.sin((i / d.length) * 6.283 * 9)); } for (let i = 0; i < 26; i++) { const s = Math.floor(rnd() * d.length), f = 380 + rnd() * 900; for (let j = 0; j < 900; j++) d[(s + j) % d.length] += Math.sin((6.283 * f * j) / SR) * Math.exp(-j / 120) * 0.12; } });
  const horn = (f: number[], bite: number) => make(SR, (d) => { for (let i = 0; i < SR; i++) { let v = 0; for (const q of f) { const s = Math.sin((6.28318 * q * i) / SR); v += Math.tanh(s * bite) + 0.25 * Math.sin((6.28318 * q * 3 * i) / SR); } d[i] = v; } });
  const bump = make(Math.round(SR * 0.6), (d) => { const P = [142, 231, 377, 612, 905, 1480]; let n = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; n += (rnd() * 2 - 1 - n) * 0.35; let v = n * Math.exp(-t * 42) * 1.6; P.forEach((f, j) => { v += Math.sin(6.283 * f * t + j) * Math.exp(-t * (13 + j * 7)) * (0.7 / (1 + j * 0.45)); }); if (t > 0.09) v += n * 0.35 * Math.exp(-(t - 0.09) * 24); d[i] = v * Math.min(1, t * 700); } });
  return { motor: [putter, whine], roll, horn: [horn([415, 523], 5), horn([612], 2.4)], bump };
}

class Slot {
  id = 0;
  private g: GainNode; private f: BiquadFilterNode; private p: StereoPannerNode; private gm: GainNode; private gr: GainNode; private gh: GainNode;
  private motor: AudioBufferSourceNode | null = null; private roll: AudioBufferSourceNode | null = null; private horn: AudioBufferSourceNode | null = null; private hornOff = 0;
  constructor(private c: BaseAudioContext, out: AudioNode) {
    const g = (to: AudioNode, v = 0) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    this.p = c.createStereoPanner(); this.p.connect(out); this.f = c.createBiquadFilter(); this.f.type = 'lowpass'; this.f.Q.value = 0.4; this.f.connect(this.p); this.g = g(this.f); this.gm = g(this.g); this.gr = g(this.g); this.gh = g(this.p);
  }
  private loop(b: AudioBuffer, to: AudioNode) { const s = this.c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(to); s.start(this.c.currentTime, Math.random() * b.duration); return s; }
  begin(id: number, kind: 0 | 1, B: Buf) { this.stop(); this.id = id; this.motor = this.loop(B.motor[kind], this.gm); this.roll = this.loop(B.roll, this.gr); }
  stop() {
    const t = this.c.currentTime; if (!this.id) return; this.id = 0;
    for (const n of [this.g, this.gh]) { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(0, t, 0.05); }
    for (const s of [this.motor, this.roll, this.horn]) s?.stop(t + 0.3); this.motor = this.roll = this.horn = null;
  }
  set(m: MotorSound, att: number, pan: number, fc: number, B: Buf) {
    const t = this.c.currentTime, to = (a: AudioParam, v: number, k = 0.06) => a.setTargetAtTime(v, t, k), sp = Math.min(1.2, m.speed / (m.kind ? 9 : 13));
    to(this.p.pan, pan); to(this.g.gain, att); to(this.f.frequency, fc);
    if (m.kind === 0) { to(this.motor!.playbackRate, 0.82 + sp * 1.25 + m.gas * 0.16, 0.12); to(this.gm.gain, m.on ? 0.16 + 0.13 * m.gas + 0.08 * sp : 0, 0.09); }
    else { to(this.motor!.playbackRate, 0.35 + sp * 1.3, 0.1); to(this.gm.gain, m.on ? Math.min(1, sp * 3) * (0.03 + 0.045 * m.gas) : 0, 0.09); }
    to(this.gr.gain, Math.min(1, sp) ** 1.4 * 0.22); to(this.roll!.playbackRate, 0.7 + sp * 0.5);
    if (m.horn && !this.horn) this.horn = this.loop(B.horn[m.kind], this.gh);
    if (m.horn) this.hornOff = t + 0.06;
    if (this.horn) { if (t < this.hornOff) to(this.gh.gain, 0.26 * att, 0.008); else { to(this.gh.gain, 0, 0.02); this.horn.stop(t + 0.15); this.horn = null; } }
  }
}

export function createVehicleAudio(audio: AudioApi, voices = 5): VehicleAudio {
  const dbg = (audio as AudioApi & { debug?: AudioDebug }).debug;
  let B: Buf | null = null, slots: Slot[] = [], next = 0, ctx: AudioContext | null = null, out: AudioNode | null = null, lx = 0, ly = 0, lz = 0, sn = 0, cs = 1, bumpAt = 0;
  const ready = () => { const c = dbg?.ctx, e = dbg?.engine; if (!c || !e || c.state !== 'running') return false; if (c !== ctx) { ctx = c; out = e.comp; B ??= render(); slots = Array.from({ length: voices }, () => new Slot(c, out!)); } return true; };
  let att = 0, pan = 0, fc = 0;
  /** Same rules as the mixer: pan by bearing, level and dullness by distance. */
  const place = (x: number, y: number, z: number, ref: number, max: number) => {
    const dx = x - lx, dz = z - lz, dh = Math.hypot(dx, dz), d = Math.hypot(dh, y - ly), k = 1 / (dh + 1.1), back = Math.max(0, (sn * dx + cs * dz) * k);
    pan = (cs * dx - sn * dz) * k * 0.94; att = (d <= ref ? 1 : (ref / d) ** 0.95) * Math.max(0, 1 - (d / max) ** 2) * (1 - 0.2 * back); fc = (15000 / (1 + d / 45)) * (1 - 0.6 * back); return d;
  };
  return {
    frame(x, y, z, yaw, list) {
      if (!ready()) return;
      lx = x; ly = y; lz = z; sn = Math.sin(yaw); cs = Math.cos(yaw);
      const now = ctx!.currentTime; if (now < next) return; next = now + 0.05;
      const near = list.filter((m) => m.on || m.horn || m.speed > 0.6).map((m) => ({ m, d: m.self ? 0 : Math.hypot(m.x - x, m.y - y, m.z - z) })).filter((q) => q.d < 95).sort((a, b) => a.d - b.d).slice(0, slots.length);
      for (const s of slots) if (s.id && !near.some((q) => q.m.id === s.id)) s.stop();
      for (const { m } of near) {
        let s = slots.find((q) => q.id === m.id); if (!s) { s = slots.find((q) => !q.id); if (!s) continue; s.begin(m.id, m.kind, B!); }
        if (m.self) { att = 0.85; pan = 0; fc = 9000; } else place(m.x, m.y + 0.6, m.z, m.kind ? 5 : 8, 95);
        s.set(m, att, pan, fc, B!);
      }
    },
    bump(x, y, z, hard) {
      if (!ready() || ctx!.currentTime - bumpAt < 0.12) return; bumpAt = ctx!.currentTime;
      if (place(x, y, z, 6, 80) > 80) return;
      const c = ctx!, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(); s.buffer = B!.bump; s.playbackRate.value = 0.85 + Math.random() * 0.3; g.gain.value = Math.min(1, 0.12 + hard * 0.5) * att; f.type = 'lowpass'; f.frequency.value = Math.min(fc, 1200 + hard * 9000); p.pan.value = pan;
      s.connect(f); f.connect(g); g.connect(p); p.connect(out!); s.onended = () => p.disconnect(); s.start();
    },
  };
}
