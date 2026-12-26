/** The score, composed as it plays: clock percussion, a plucked dotara/ektara line over a D drone, a low pulse. */
import type { Bank } from './bank';
import { Rnd } from './dsp';

type Mode = 'menu' | 'game' | 'off';
/** [second, semitones above D4, velocity, ornament] ornament: 1 slide up into it, 2 quick double pluck, 3 fall away */
type Note = [number, number, number, number?];
const LINES: Note[][] = [
  [[0, 0, 0.9], [1.5, 3, 0.7, 1], [2, 2, 0.6], [3.5, 0, 0.75], [5, -5, 0.8, 2]],
  [[0, 7, 0.85, 1], [1.5, 5, 0.6], [2, 3, 0.7], [3, 5, 0.55], [3.5, 2, 0.75], [5, 0, 0.8]],
  [[0, 0, 0.8, 2], [1, -2, 0.6], [2, -5, 0.8], [4, -2, 0.55], [4.5, 0, 0.8, 1]],
  [[0, 3, 0.7], [1, 5, 0.65], [1.5, 7, 0.85, 1], [3, 10, 0.7], [3.5, 7, 0.6], [5, 5, 0.6], [6, 3, 0.7, 3]],
  [[0.5, 2, 0.6, 1], [2, 0, 0.75], [4.5, -5, 0.5], [5, -2, 0.6], [5.5, 0, 0.75]],
];
const ANSWERS: Note[] = [[6.5, -12, 0.8, 1], [6, -5, 0.75, 1], [6.5, -7, 0.7, 3], [7, -12, 0.6]];
const PULSE = [1, 0.35, 0.55, 0.4, 0.8, 0.35, 0.6, 0.5, 0.95, 0.35, 0.55, 0.45, 0.8, 0.4, 0.7, 0.6];
const ROOTS = [0, 0, -4, -2]; // D D Bb C under the held D/A

export class Music {
  private mode: Mode = 'off';
  private readonly bus: Record<'menu' | 'game', GainNode>;
  private readonly send: GainNode;
  private readonly r = new Rnd(2077);
  private readonly drones: { g: GainNode; f: BiquadFilterNode; src: AudioBufferSourceNode[] }[] = [];
  private bar = 0; private next = 0; private line = -1; private gameNext = 0;
  constructor(private ctx: BaseAudioContext, out: AudioNode, private bank: Bank) {
    const g = (to: AudioNode, v: number) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
    this.bus = { menu: g(out, 0), game: g(out, 0) };
    // one dark tape-like echo, shared
    const d = ctx.createDelay(1.5), lp = ctx.createBiquadFilter(), fb = ctx.createGain(), p = ctx.createStereoPanner(), wet = g(out, 0.55);
    d.delayTime.value = 0.75; lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 0.3; fb.gain.value = 0.42; p.pan.value = 0.35;
    this.send = ctx.createGain(); this.send.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(p); p.connect(wet);
  }
  set(m: Mode): void {
    if (m === this.mode) return;
    const t = this.ctx.currentTime, prev = this.mode; this.mode = m;
    this.bus.menu.gain.cancelScheduledValues(t); this.bus.menu.gain.setTargetAtTime(m === 'menu' ? 1 : 0, t, m === 'menu' ? 0.5 : 0.7);
    this.bus.game.gain.cancelScheduledValues(t); this.bus.game.gain.setTargetAtTime(m === 'game' ? 1 : 0, t, m === 'game' ? 2 : 0.5);
    if (m === 'menu' && prev !== 'menu') { this.bar = 0; this.next = t + 0.25; }
    if (m === 'game') this.gameNext = t + 9 + this.r.u() * 6;
  }
  /** Call every 100 ms or so; writes about 0.4 s ahead. */
  update(): void {
    const t = this.ctx.currentTime;
    this.drone(0, this.mode === 'menu', this.bus.menu, 1, 620); this.drone(1, this.mode === 'game', this.bus.game, 0.17, 300);
    if (this.mode === 'menu') { if (this.next < t - 1) this.next = t + 0.1; while (this.next < t + 0.4) { this.writeSecond(this.next); this.next += 1; } }
    else if (this.mode === 'game' && t > this.gameNext) this.gameBed(t + 0.1);
  }
  private drone(i: number, on: boolean, to: AudioNode, level: number, fc: number): void {
    let d = this.drones[i]; const s = this.bank.get('m_drone'), t = this.ctx.currentTime;
    if (on && s && !d?.src.length) {
      if (!d) { const g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = fc; f.Q.value = 0.8; f.connect(g); g.connect(to); d = this.drones[i] = { g, f, src: [] }; }
      d.g.gain.value = s.trim * level * 0.75;
      for (const side of [-0.6, 0.6]) { const src = this.ctx.createBufferSource(), p = this.ctx.createStereoPanner(); src.buffer = s.buf; src.loop = true; p.pan.value = side; src.connect(p); p.connect(d.f); src.start(t, side < 0 ? 0 : s.buf.duration * 0.43); d.src.push(src); }
    } else if (!on && d?.src.length) { for (const x of d.src) x.stop(t + 6); d.src.length = 0; }
  }
  private note(id: string, t: number, vol: number, semi: number, pan: number, to: AudioNode, echo: number, orn = 0): void {
    const s = this.bank.get(id); if (!s) return;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner(), rate = Math.pow(2, semi / 12);
    src.buffer = s.buf; g.gain.value = s.trim * vol; p.pan.value = pan; src.connect(g); g.connect(p); p.connect(to); let e: GainNode | null = null;
    if (echo > 0) { e = this.ctx.createGain(); e.gain.value = echo; g.connect(e); e.connect(this.send); }
    const R = src.playbackRate; R.setValueAtTime(rate, t);
    if (orn === 1) { R.setValueAtTime(rate * 0.891, t); R.setValueAtTime(rate * 0.891, t + 0.07); R.linearRampToValueAtTime(rate, t + 0.2); }
    else if (orn === 3) { R.setValueAtTime(rate, t + 0.35); R.linearRampToValueAtTime(rate * 0.891, t + 0.75); }
    src.onended = () => { g.disconnect(); p.disconnect(); e?.disconnect(); }; src.start(t);
  }
  private pluck(t: number, semi: number, vol: number, orn: number, bus: AudioNode, echo: number): void {
    const hi = semi >= -7, id = hi && semi > 1 ? 'm_dotA' : 'm_dot', s = semi + 12 - (id === 'm_dotA' ? 7 : 0); // samples sit at D3 and A3
    if (orn === 2) this.note(id, t - 0.11, vol * 0.55, s, -0.22, bus, echo * 0.5);
    this.note(id, t, vol * this.r.r(0.9, 1.05), s, -0.18, bus, echo, orn);
  }
  /** One second of the menu theme. Eight seconds make a phrase, four phrases a verse. */
  private writeSecond(t: number): void {
    const b = this.bar++, beat = b % 8, phrase = Math.floor(b / 8), verse = phrase % 8, bus = this.bus.menu;
    this.note(beat & 1 ? 'm_tock' : 'm_tick', t, beat === 0 ? 1 : 0.72, 0, beat & 1 ? 0.16 : -0.16, bus, beat === 7 ? 0.5 : 0.08);
    if (verse >= 2 && verse !== 6 && (beat === 3 || beat === 7) && this.r.u() < 0.7) this.note('m_tick', t + 0.5, 0.3, 4, 0.4, bus, 0.35);
    if (phrase >= 1 && verse !== 6) for (let k = 0; k < 2; k++) this.note('m_bass', t + k * 0.5, 0.8 * PULSE[(b * 2 + k) % 16], ROOTS[phrase % 4], 0, bus, 0);
    if (phrase >= 1 && beat === 0) this.note('m_drum', t, 0.95, 0, 0, bus, 0.25);
    if (verse >= 3 && verse !== 6 && beat === 5) this.note('m_drum', t + 0.5, 0.45, 3, 0.1, bus, 0.25);
    if (beat === 0 && verse % 4 !== 0 || (phrase === 0 && beat === 4)) {
      let k = this.line; while (k === this.line) k = Math.floor(this.r.u() * LINES.length); this.line = k;
      for (const [at, n, v, o] of LINES[k]) if (phrase > 0 || at < 3) this.pluck(t + at, n, v, o ?? 0, bus, 0.4);
      if (verse >= 2) { const a = ANSWERS[Math.floor(this.r.u() * ANSWERS.length)]; this.note('m_ek', t + a[0], a[2] * 0.8, a[1] + 12, 0.3, bus, 0.35, a[3] ?? 0); }
    }
  }
  /** In a match: one low string now and then, or a drum a long way off. Never a tick, that sound means danger. */
  private gameBed(t: number): void {
    const u = this.r.u(), bus = this.bus.game;
    if (u < 0.45) this.note('m_ek', t, 0.32, [0, -5, 3, -2][Math.floor(this.r.u() * 4)], this.r.r(-0.5, 0.5), bus, 0.5, this.r.u() < 0.6 ? 1 : 3);
    else if (u < 0.8) { this.note('m_drum', t, 0.34, -3, 0, bus, 0.3); this.note('m_drum', t + 0.75, 0.2, -3, 0, bus, 0.3); }
    else { this.pluck(t, -12, 0.28, 0, bus, 0.6); this.pluck(t + 1.5, -9, 0.22, 1, bus, 0.6); }
    this.gameNext = t + 11 + this.r.u() * 12;
  }
}
