/**
 * The trains of MRT Line 6 to the ear. Where they are comes from train-path.ts, so everybody hears the same train at the same moment.
 * From the road: a rumble through the girder that swells and passes. On a platform: chime, squeal, air, doors, motors.
 * On the track a running train kills: the driver sees you, holds his horn and the rails sing long before he is there.
 */
import { CAR_HALF, DECK_Y, DWELL, PLAT_HALF, PLAT_Y, RAIL_Y, STATIONS, TRACK, TRAIN_HALF, TURN, BED, metroAt, metroNear, trackU, trainsAt, type MetroAt, type TrainPos } from '../../shared/map/dhaka/train-path';
import type { Bank } from './bank';
import { Loop, type Budget, type Ear, type Shots } from './city-kit';

const VMAX = 13.5, HEAR = 280;
/** Seconds before a train reaches the body at which the driver starts to blow. */
const WARN = 9;

class Slot { id = -1; v = 0; d = 0; drive = 0; doppler = 1; horned = -1; arrived = -1; fresh = true; constructor(readonly roll: Loop, readonly whine: Loop) {} }

export class Metro {
  private readonly slots: Slot[] = []; private readonly bed: GainNode; private readonly top: GainNode;
  private readonly now: TrainPos[] = []; private readonly later: TrainPos[] = []; private readonly a: MetroAt = { x: 0, z: 0, tx: 1, tz: 0 }; private readonly me = { s: 0, u: 0 }; private readonly body = { s: 0, u: 0 };
  /** The two nearest trains of this tick: index into now, distance, nearest point. */
  private readonly pick = [-1, -1]; private readonly pd = [0, 0]; private readonly px = [0, 0]; private readonly pz = [0, 0];
  private chimed = -1; private beeped = -1; private warnAt = 0; private dueAt = 0; private danger = 0; private last = 0; private n = 0;
  /** Voices the trains near by want. */
  need = 0;
  /** Seconds until a train runs over the body on the track, or Infinity. */
  due = Infinity;
  constructor(ctx: BaseAudioContext, bank: Bank, use: Budget, rand: () => number, private readonly ear: Ear, private readonly shots: Shots, private readonly amb: AudioNode, private readonly sfx: AudioNode, trains: number) {
    // one way through the ducked bus, one past it: while a train is coming at you nothing turns it down
    const all = ctx.createGain(); this.bed = ctx.createGain(); this.top = ctx.createGain(); this.top.gain.value = 0; all.connect(this.bed); all.connect(this.top); this.bed.connect(amb); this.top.connect(sfx);
    for (let i = 0; i < trains; i++) this.slots.push(new Slot(new Loop(ctx, bank, use, rand, 'l_troll', all, true), new Loop(ctx, bank, use, rand, 'l_twhine', all, true)));
  }
  /** t: context time. world: world time. open: 1 outside, 0 in a closed room. (bx, by, bz): feet of my body, NaN without one. */
  tick(t: number, world: number, open: number, bx: number, by: number, bz: number, level: number): void {
    const E = this.ear, dt = Math.min(0.5, Math.max(0.02, world - this.last)), n = this.n = trainsAt(world, this.now), jump = Math.abs(world - this.last) > 2; this.last = world;
    metroNear(E.x, E.z, this.me); const deck = E.y > DECK_Y - 0.6 && Math.abs(this.me.u) < 12; this.look(n);
    if (t > this.dueAt) { this.dueAt = t + 0.24; this.foresee(world, bx, by, bz); }
    const danger = this.due < 12 ? 1 : 0; if (danger !== this.danger) { this.danger = danger; this.top.gain.setTargetAtTime(danger, t, 0.15); this.bed.gain.setTargetAtTime(1 - danger, t, 0.15); }
    this.need = 0; for (let k = 0; k < this.slots.length; k++) if (this.pick[k] >= 0 && (this.pd[k] < 60 || (this.pd[k] < (k ? 90 : 170) && Math.abs(this.now[this.pick[k]].v) > 1))) this.need += 2;
    for (const s of this.slots) if (s.id >= 0 && !(this.holds(0, s.id) || this.holds(1, s.id))) s.id = -1;
    for (let k = 0; k < this.slots.length; k++) {
      const i = this.pick[k]; if (i < 0) continue; const id = this.now[i].id; let s: Slot | null = null, free: Slot | null = null;
      for (const q of this.slots) { if (q.id === id) s = q; else if (q.id < 0) free ??= q; }
      if (!s) { if (!free) continue; s = free; s.id = id; s.fresh = true; s.horned = s.arrived = -1; } if (jump) s.fresh = true;
      this.sound(s, this.now[i], k, t, dt, open, deck, level);
    }
    for (const s of this.slots) if (s.id < 0) { s.roll.set(0, 0, 0.3); s.whine.set(0, 0, 0.2); }
    this.station(n, open, level);
  }
  private holds(k: number, id: number): boolean { return k < this.slots.length && this.pick[k] >= 0 && this.now[this.pick[k]].id === id; }
  private look(n: number): void {
    const E = this.ear, D = this.pd; this.pick[0] = this.pick[1] = -1; D[0] = D[1] = HEAR;
    for (let i = 0; i < n; i++) {
      const p = this.now[i], s = Math.min(p.s + TRAIN_HALF, Math.max(p.s - TRAIN_HALF, this.me.s)), m = metroAt(s, this.a), u = trackU(s, p.dir), x = m.x - m.tz * u, z = m.z + m.tx * u, d = Math.hypot(x - E.x, RAIL_Y + 1 - E.y, z - E.z); if (d >= D[1]) continue;
      const k = d < D[0] ? 0 : 1; if (k === 0) { this.pick[1] = this.pick[0]; D[1] = D[0]; this.px[1] = this.px[0]; this.pz[1] = this.pz[0]; } this.pick[k] = i; D[k] = d; this.px[k] = x; this.pz[k] = z;
    }
  }
  private sound(s: Slot, p: TrainPos, k: number, t: number, dt: number, open: number, deck: boolean, level: number): void {
    const E = this.ear, v = Math.abs(p.v), sp = v / VMAX, d = this.pd[k], x = this.px[k], z = this.pz[k];
    if (s.fresh) { s.fresh = false; s.v = v; s.d = d; s.doppler = 1; s.drive = 0; }
    const acc = (v - s.v) / dt, vr = (d - s.d) / dt; s.v = v; s.d = d;
    s.doppler += (Math.min(1.05, Math.max(0.95, 1 - vr / 343)) - s.doppler) * 0.4; s.drive += ((acc > 0.2 ? 1 : acc < -0.2 ? 0.75 : 0.1) - s.drive) * 0.25;
    // from below, the deck stands between you and the wheels: the top goes, the girder hums. From the side it comes over the parapet
    E.place(x, RAIL_Y + 0.5, z, deck ? 11 : 13, HEAR, 0.95);
    const side = Math.min(1, Math.max(0, (Math.hypot(x - E.x, z - E.z) - 6) / 22)), up = deck || E.y > DECK_Y ? 1 : 0, shade = up ? 1 : 0.085 + 0.3 * side, room = 0.35 + 0.65 * open;
    let near = E.att; const coming = this.due < 12 && k === 0; if (coming) near = Math.max(near, 0.08 + 0.6 * (1 - this.due / 12)); // the rails carry it ahead of the train
    const fc = Math.max(260, Math.min(16000, (coming ? Math.max(9000, E.fc) : E.fc * shade) * (0.08 + 0.92 * open)));
    s.roll.set((0.05 * (d < 60 ? 1 : 0) + 0.95 * Math.pow(sp, 1.3)) * near * room * (coming ? 2 : up ? 1.05 : 0.7) * level, E.pan, 0.09, fc, (0.52 + 0.48 * sp) * s.doppler);
    s.whine.set(s.drive * Math.min(1, v / 1.4) * (1 - 0.5 * sp) * E.att * room * (up ? 1.1 : 0.6) * level, E.pan, 0.1, fc, Math.max(0.09, sp) * s.doppler);
    if (v < 0.4) return;
    let st = -1, gap = Infinity; for (let i = 0; i < STATIONS.length; i++) { const g = (STATIONS[i].s - p.s) * p.dir; if (g > -1 && g < gap) { gap = g; st = i; } }
    if (st < 0) return;
    if (gap < 112 && s.horned !== st && acc > -0.2 && v > 7) { // the nose is just outside the platform end
      s.horned = st; if (gap > 84 && this.due > 12) { const f = metroAt(p.s + p.dir * TRAIN_HALF, this.a), u = trackU(p.s, p.dir); this.shots.play('t_horn', this.amb, level * room, 1, f.x - f.tz * u, RAIL_Y + 2, f.z + f.tx * u, 24, 340, 0.9, 1, 700 + (up ? 15000 : 4500) * open); }
    }
    if (gap < 1.4 && acc < -0.2 && s.arrived !== st) { s.arrived = st; this.shots.play('t_arrive', this.amb, level * room, 1, x, PLAT_Y + 0.6, z, 12, 110, 1, 1, 500 + (up ? 15000 : 1800) * open); }
  }
  /** Loudspeakers over the platform: three notes when a train is announced, quick beeps when its doors close. */
  private station(n: number, open: number, level: number): void {
    const E = this.ear, me = this.me; let st = -1; for (let i = 0; i < STATIONS.length; i++) if (Math.abs(me.s - STATIONS[i].s) < PLAT_HALF + 40) st = i;
    if (st < 0 || Math.abs(me.u) > 45) return;
    const S = STATIONS[st], stay = st === STATIONS.length - 1 ? TURN : DWELL;
    for (let i = 0; i < n; i++) {
      const p = this.now[i], key = p.id * 64 + st * 2 + (p.dir > 0 ? 1 : 0), gap = (S.s - p.s) * p.dir, chime = p.stop < 0 && gap > 118 && gap < 190, beep = p.stop === st && p.since > stay - 2.7;
      if (!(chime && this.chimed !== key) && !(beep && this.beeped !== key)) continue;
      const m = metroAt(Math.min(S.s + PLAT_HALF - 4, Math.max(S.s - PLAT_HALF + 4, me.s)), this.a), u = p.dir > 0 ? -4 : 4, fc = 400 + (E.y > DECK_Y ? 15000 : 1500) * open;
      if (chime) this.chimed = key; else this.beeped = key;
      this.shots.play(chime ? 't_chime' : 't_beep', this.amb, level * (0.4 + 0.6 * open), 1, m.x - m.tz * u, PLAT_Y + 2.7, m.z + m.tx * u, 9, 80, 1, 1, fc);
    }
  }
  /** Runs the timetable ahead for the spot where the body stands. */
  private foresee(world: number, x: number, y: number, z: number): void {
    this.due = Infinity; if (!(y > DECK_Y - 0.6 && y < RAIL_Y + 1)) return;
    const q = metroNear(x, z, this.body); if (Math.abs(q.u) > BED) return;
    for (let k = 0.25; k <= 13; k += 0.75) {
      const n = trainsAt(world + k, this.later);
      for (let i = 0; i < n; i++) { const p = this.later[i]; if (Math.abs(p.v) > 0.6 && Math.abs(p.s - q.s) < TRAIN_HALF + 1) { this.due = k; this.blow(p.id, Math.abs(q.u - trackU(q.s, p.dir)) < TRACK + CAR_HALF - 0.2); return; } }
    }
  }
  private blow(id: number, mine: boolean): void {
    if (this.due > WARN || this.due < 0.5 || this.last < this.warnAt) return;
    for (let i = 0; i < this.n; i++) { const p = this.now[i]; if (p.id !== id) continue;
      const f = metroAt(p.s + p.dir * TRAIN_HALF, this.a), u = trackU(p.s, p.dir);
      if (this.shots.play('t_warn', this.sfx, mine ? 1 : 0.7, 1, f.x - f.tz * u, RAIL_Y + 2, f.z + f.tx * u, 55, 500, 0.8, 2)) this.warnAt = this.last + (this.due > 5 ? 3 : 2.1); return;
    }
  }
}
