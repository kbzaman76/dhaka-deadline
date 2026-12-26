/**
 * Full-body animation for one fighter, solved in model space (feet at the origin, facing -Z, yaw applied by the caller).
 *
 * Legs: Idle / Walk / Run / Run_Back clips, phase-aligned on the left foot plant, retimed and stride-scaled to the real ground
 * speed, turned toward the movement direction, then re-planted with two-bone IK and a foot lock so stance feet stay put.
 * Torso, arms and gun: solved from the aim. The gun is placed first (shouldered, low ready, across the chest...), then the
 * right hand is put on the grip and the left on the fore-end by IK. Reload, heal, throw, swim, parachute and the time booth move those hands.
 */
import * as THREE from 'three';
import type { CharPose, RidePose } from '../../contracts';
import { WEAPONS } from '../../../shared/items';
import { CUSHION, HANDLE, VEH } from '../../../shared/vehicle';
import { Cloth } from './cloth';
import { charData, J, NJ, PARENT, PROP_MAG, PROP_NADE, PROP_SYRINGE, type Clip, type Rig } from './rig';

const { sin, cos, abs, min, max, exp, PI, atan2, sqrt, hypot } = Math;
const D = PI / 180;
const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const ramp = (a: number, b: number, x: number) => ease(clamp((x - a) / (b - a)));
const wrap = (a: number) => a - 2 * PI * Math.round(a / (2 * PI));
/** Linear approach at `rate` per second; pass through ease() when used so it starts and stops softly. */
const move = (x: number, to: number, rate: number, dt: number) => (x < to ? min(to, x + rate * dt) : max(to, x - rate * dt));

type V = THREE.Vector3; type Qt = THREE.Quaternion;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), qt = () => new THREE.Quaternion();
const AX = v3(1, 0, 0), AY = v3(0, 1, 0), AZ = v3(0, 0, 1);

// scratch shared by every fighter: each solve() runs start to finish before the next
const G: Qt[] = Array.from({ length: NJ }, qt), P: V[] = Array.from({ length: NJ }, () => v3()), L: Qt[] = Array.from({ length: NJ }, qt);
const acc = new Float32Array(NJ * 4), hipA = v3(), ankA = [v3(), v3()];
const q0 = qt(), q1 = qt(), q2 = qt(), q3 = qt(), qa = qt(), qb = qt(), a0 = v3(), a1 = v3(), a2 = v3(), a3 = v3(), a4 = v3(), a5 = v3(), a6 = v3();
const m4 = new THREE.Matrix4(), eul = new THREE.Euler(0, 0, 0, 'YXZ');

/** yaw (+ left), pitch (+ up), roll (+ leans left), in radians. */
const ypr = (o: Qt, y: number, p: number, r = 0) => o.setFromEuler(eul.set(p, y, r, 'YXZ'));
/** Quaternion from two image axes: where rest X and rest Y end up. */
function basis(o: Qt, x: V, y: V) {
  a5.copy(x).normalize(); a6.crossVectors(a5, y).normalize(); a4.crossVectors(a6, a5);
  return o.setFromRotationMatrix(m4.makeBasis(a5, a4, a6));
}

// ------------------------------------------------------------------------------------------------ hand poses in gun space
/** Palm centre in a hand's rest frame, from the wrist joint (x is mirrored for the left). */
const PALM = { x: 0.098, y: -0.02, z: -0.004 };
const grip = (fx: number, fy: number, fz: number, nx: number, ny: number, nz: number, left: boolean) => {
  // f = where the fingers point, n = where the palm faces
  const q = qt(), f = v3(fx, fy, fz), n = v3(nx, ny, nz).normalize();
  return basis(q, left ? f.negate() : f, n.negate()).clone();
};
const HAND = {
  gripR: grip(0, -0.34, -0.94, -1, 0, 0.05, false), // pistol grip
  gripLow: grip(0, -0.05, -1, -1, 0, 0.05, false), // the same with the elbow out at low ready
  foreL: grip(0.62, 0.12, -0.78, 0.18, 1, 0.05, true), // under the handguard, fingers wrapping up the far side
  vertL: grip(0.35, 0.05, -0.94, 1, 0.05, 0.3, true), // vertical fore-grip
  cupL: grip(0.18, -0.5, -0.85, 1, 0.15, 0.1, true), // support hand wrapped over the pistol hand
  magL: grip(0.45, 0.35, -0.82, 0.55, 0.75, -0.35, true),
  boltL: grip(0.75, 0.1, -0.65, -0.1, -1, 0.1, true),
  barR: grip(-0.12, 0.05, -1, 0.05, -1, -0.12, false), // over the grips of a handlebar
  barL: grip(0.12, 0.05, -1, -0.05, -1, -0.12, true),
  plateL: grip(0.2, 0.36, -0.91, 0, -0.913, -0.408, true), // flat on the sloping plate of a time booth
};
interface GunFit { kind: 'long' | 'pistol'; butt: V; /** where the palm meets the magazine */ mag: V; bolt: V; /** height of the underside of the handguard */ under: number; /** half width of the pistol grip */ gw: number; vert?: boolean; hold: number }
/** Shoulder, magazine, bolt and grip surfaces for each gun (gun space, measured on the models); `fore` and the rest come from the model itself. */
const FIT: Record<number, GunFit> = {
  1: { kind: 'pistol', butt: v3(0, 0.02, 0.03), mag: v3(0, -0.075, 0.018), bolt: v3(0, 0.1, -0.02), under: 0, gw: 0.019, hold: 0 },
  2: { kind: 'long', butt: v3(0, 0.062, 0.285), mag: v3(0, -0.085, -0.112), bolt: v3(0, 0.125, -0.08), under: 0.014, gw: 0.015, vert: true, hold: 0 },
  3: { kind: 'long', butt: v3(0, -0.032, 0.262), mag: v3(0, -0.03, -0.12), bolt: v3(0, -0.03, -0.12), under: -0.026, gw: 0.014, hold: 0 },
  4: { kind: 'long', butt: v3(0, 0.022, 0.249), mag: v3(0, -0.07, -0.2), bolt: v3(0.03, 0.12, -0.1), under: 0.057, gw: 0.013, hold: 0 },
  5: { kind: 'long', butt: v3(0, 0.056, 0.259), mag: v3(0, -0.06, -0.165), bolt: v3(0.03, 0.12, -0.1), under: 0.073, gw: 0.02, hold: 0 },
  6: { kind: 'long', butt: v3(0, 0.02, 0.268), mag: v3(0, -0.045, -0.195), bolt: v3(0.05, 0.1, -0.02), under: 0.051, gw: 0.012, hold: 0 },
  7: { kind: 'long', butt: v3(0, 0.022, 0.25), mag: v3(-0.02, -0.1, -0.16), bolt: v3(0.04, 0.12, -0.1), under: 0.048, gw: 0.012, hold: 1 },
};
export interface GunAnchors { muzzle: V; fore: V }

/** Piecewise path through keys [t, x, y, z] with smooth stops. */
function path(o: V, k: number[][], t: number) {
  let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++;
  const a = k[i], b = k[i + 1], f = ease(clamp((t - a[0]) / (b[0] - a[0])));
  return o.set(mix(a[1], b[1], f), mix(a[2], b[2], f), mix(a[3], b[3], f));
}
interface Hand { p: V; q: Qt; pole: V; w: number; curl: number; tip: number; thumb: number; trig: number }
const hand = (): Hand => ({ p: v3(), q: qt(), pole: v3(), w: 0, curl: 0, tip: 0, thumb: 0, trig: 0 });
const HR = hand(), HL = hand(), HT = hand();
function toward(h: Hand, t: Hand, w: number) {
  if (w <= 0) return;
  h.p.lerp(t.p, w); h.q.slerp(t.q, w); h.pole.lerp(t.pole, w); h.w = mix(h.w, 1, w);
  h.curl = mix(h.curl, t.curl, w); h.tip = mix(h.tip, t.tip, w); h.thumb = mix(h.thumb, t.thumb, w); h.trig = mix(h.trig, t.trig, w);
}

function copyHand(o: Hand, h: Hand) { o.p.copy(h.p); o.q.copy(h.q); o.pole.copy(h.pole); o.w = h.w; o.curl = h.curl; o.tip = h.tip; o.thumb = h.thumb; o.trig = h.trig; }

const STEP_T = 0.3;
interface Foot { yaw: number; from: number; to: number; t: number; lock: boolean; lx: number; lz: number; ex: number; ez: number }
const foot = (): Foot => ({ yaw: 0, from: 0, to: 0, t: 1, lock: false, lx: 0, lz: 0, ex: 0, ez: 0 });

export class Animator {
  rig!: Rig;
  gun: GunAnchors | null = null; gunId = 0;
  // outputs, model space
  readonly gunP = v3(); readonly gunQ = qt(); readonly chestP = v3(); readonly chestQ = qt(); readonly muzzle = v3(0, 1.4, -0.5); readonly wrist = v3(-0.4, 1.1, -0.3);
  readonly harness = v3(0, 1.5, 0);
  readonly mats: Float32Array;
  /** 0 in the hands, 1 slung away while healing, swimming or under canopy. */
  stow = 0;
  dead = 0; deadT = 0;
  groundSlip = 0; // debugging aids: metres the stance foot had to be corrected this step, and how far each palm is from its grip
  readonly palmMiss = [0, 0];
  private vx = 0; private vz = 0; private phase = Math.random(); private idleT = Math.random() * 5;
  private moveW = 0; private back = 0; private legYaw = 0; private worldYaw = NaN; private feet = [foot(), foot()];
  private cr = 0; private adsW = 0; private spr = 0; private air = 0; private swim = 0; private para = 0; private sit = 0; private seat: RidePose = { yaw: 0, kind: 0, drive: false, steer: 0 }; private raise = 0; private raiseHold = 0; private tch = 0; private rel = 0; private heal = 0; private healP = 0; private relP = 0;
  private lastVy = 0; private grounded = true; private dip = new Spring(190, 21); private fall = 0;
  private kz = new Spring(420, 30); private kp = new Spring(330, 26); private ky = new Spring(330, 26); private hurtT = 9; private hurtS = 1; private nadeT = 9; private draw = 1;
  private lean = 0; private leanF = 0; private lagY = 0; private yawV = 0; private mirror = false; private deadYaw = 0; private strokes = 0; private paraT = 0; private armed = 0; private pist = 0; private hr = -0.05;
  private snapQ = new Float32Array(NJ * 4); private snapH = v3(); private gunDropP = v3(); private gunDropQ = qt(); private gunDropV = 0;
  private p: CharPose = { yaw: 0, pitch: 0, vx: 0, vy: 0, vz: 0, grounded: true, crouch: false, sprint: false, ads: false, swim: false, para: false, reload: -1, heal: -1, dead: false, dist: 0, ride: null };
  private pitch = 0; private rx = 0; private rz = 0; private swapFrom = 0; private swapP = v3(); private swapQ = qt(); private cleanP = v3(); private cleanQ = qt(); private swapL = hand(); private cleanL = hand();

  readonly cloth = new Cloth();

  constructor(mats: Float32Array) { this.mats = mats; }

  /** A new gun appears where the old one was, dips and comes back up, so the hands never jump. */
  setGun(id: number, a: GunAnchors | null) { if (id !== this.gunId) { this.draw = 0; this.swapFrom = this.gunId && this.stow < 0.5 ? 1 : 0; this.swapP.copy(this.cleanP); this.swapQ.copy(this.cleanQ); copyHand(this.swapL, this.cleanL); } this.gunId = id; this.gun = a; }
  fire() {
    const w = WEAPONS[this.gunId]; if (!w) return;
    const k = clamp(w.recoilV / 0.013, 0.5, 3.2) ** 0.7; // sqrt-ish so the sniper kicks hard but stays in the hands
    this.kz.v += 1.5 * k; this.kp.v += (w.cls === 'pistol' ? 5.5 : 2.3) * k; this.ky.v += (Math.random() - 0.5) * 1.6 * k; this.raiseHold = 1.15; this.nadeT = max(this.nadeT, 1);
  }
  throwNade() { this.nadeT = 0; }
  hurt() { this.hurtT = 0; this.hurtS = Math.random() < 0.5 ? -1 : 1; }
  get flash() { return this.hurtT < 0.22 ? 1 - this.hurtT / 0.22 : 0; }
  get canopy() { return this.para; }

  /** Advances timers, springs and blend weights. Cheap; runs every frame at any distance. */
  step(dt: number, p: CharPose, rootX: number, rootZ: number): void {
    Object.assign(this.p, p); this.rx = rootX; this.rz = rootZ;
    const touch = (p.touch ?? -1) >= 0 && !p.dead; if (touch) this.p.reload = this.p.heal = -1; const { reload, heal } = this.p; // over the network a booth looks like both at once
    if (Number.isNaN(this.worldYaw)) { this.worldYaw = p.yaw; for (const f of this.feet) f.yaw = f.from = f.to = p.yaw; this.pitch = p.pitch; }
    const k = (r: number) => 1 - exp(-r * dt);
    // ---- death overrides everything
    if (p.dead) {
      if (!this.dead) { this.dead = 1; this.deadT = 0; this.mirror = Math.random() < 0.5; this.deadYaw = (Math.random() - 0.5) * 0.7; this.gunDropP.copy(this.gunP); this.gunDropQ.copy(this.gunQ); this.gunDropV = 0; }
      this.deadT += dt; this.hurtT += dt; this.gunDropV -= 11 * dt; this.gunDropP.y = max(0.035, this.gunDropP.y + this.gunDropV * dt); return;
    }
    if (this.dead) { this.dead = 0; this.moveW = 0; this.worldYaw = NaN; this.feet.forEach((f) => { f.lock = false; f.ex = f.ez = 0; }); this.draw = 0; return this.step(dt, p, rootX, rootZ); }
    const c = cos(p.yaw), s = sin(p.yaw);
    this.vx += (p.vx - this.vx) * k(13); this.vz += (p.vz - this.vz) * k(13);
    const f = -(this.vx * s + this.vz * c), r = this.vx * c - this.vz * s, speed = hypot(f, r); // local forward and right speed
    this.pitch += (p.pitch - this.pitch) * k(26);
    const on = p.grounded && !p.swim && !p.para, ride = p.ride ?? null;
    this.sit = move(this.sit, ride ? 1 : 0, 5, dt); if (ride) Object.assign(this.seat, ride);
    this.cr = move(this.cr, p.crouch && on && !ride ? 1 : 0, 4.6, dt);
    this.raiseHold = max(0, this.raiseHold - dt);
    const sprint = p.sprint && speed > 4.4 && !p.ads && reload < 0 && heal < 0 && !touch;
    this.spr = move(this.spr, sprint && this.raiseHold <= 0 ? 1 : 0, this.raiseHold > 0 || p.ads ? 9 : 4.5, dt);
    this.adsW = move(this.adsW, p.ads ? 1 : 0, 6.5, dt);
    this.raise = move(this.raise, p.ads || this.raiseHold > 0 ? 1 : 0, p.ads || this.raiseHold > 0 ? 9.5 : 3.6, dt);
    this.air = move(this.air, on || p.swim || p.para ? 0 : 1, p.grounded ? 9 : 7, dt);
    this.swim = move(this.swim, p.swim ? 1 : 0, 3.2, dt);
    this.para = move(this.para, p.para ? 1 : 0, p.para ? 2.6 : 3.4, dt); if (p.para) this.paraT = this.para > 0.05 ? this.paraT + dt : 0;
    this.tch = move(this.tch, touch ? 1 : 0, touch ? 3.2 : 4.5, dt);
    this.rel = move(this.rel, reload >= 0 ? 1 : 0, 7, dt); if (reload >= 0) this.relP = reload; else this.relP = min(1, this.relP + dt * 2);
    this.heal = move(this.heal, heal >= 0 ? 1 : 0, 5, dt); if (heal >= 0) this.healP = heal;
    this.stow = move(this.stow, heal >= 0 || p.swim || p.para || ride?.drive ? 1 : 0, 4.2, dt);
    const fit = FIT[this.gunId];
    this.armed = move(this.armed, fit ? 1 : 0, 6, dt); this.pist = move(this.pist, fit?.kind === 'pistol' ? 1 : 0, 6, dt); this.draw = move(this.draw, 1, 3.4, dt);
    this.nadeT = min(9, this.nadeT + dt); this.hurtT = min(9, this.hurtT + dt); this.idleT += dt;
    // ---- landing dip and fall time
    if (!p.grounded) { this.lastVy = min(p.vy, 0); this.fall = move(this.fall, p.vy < -0.5 ? 1 : 0, 4, dt); }
    else if (!this.grounded) { this.dip.v -= clamp(-this.lastVy, 1.5, 14) * 0.36; this.lastVy = 0; }
    this.grounded = p.grounded;
    this.dip.step(dt); this.dip.x = max(this.dip.x, -0.34);
    // ---- recoil
    this.kz.step(dt); this.kp.step(dt); this.ky.step(dt);
    // ---- facing: legs lead toward the movement, or stay planted and step round while standing
    const yv = wrap(p.yaw - this.lagY) / max(dt, 1e-4); this.lagY = p.yaw; this.yawV += (clamp(yv, -9, 9) - this.yawV) * k(9);
    const goMove = speed > 0.45 ? 1 : 0; this.moveW = move(this.moveW, goMove, 7, dt);
    if (goMove) {
      let a = atan2(-r, f); // + = left
      const lim = this.back > 0.5 ? 84 * D : 106 * D; this.back = move(this.back, abs(a) > lim ? 1 : 0, 4, dt);
      if (abs(a) > lim) a = wrap(a + PI);
      this.legYaw += (clamp(a, -1.95, 1.95) - this.legYaw) * k(10);
      this.worldYaw = p.yaw + this.legYaw; for (let i = 0; i < 2; i++) { const ft = this.feet[i]; ft.yaw = ft.from = ft.to = this.worldYaw; ft.t = 1; }
    } else if (ride) { // the bench decides where the legs point; the hips turn a little toward the aim
      const a = wrap(ride.yaw - p.yaw), t = ride.drive ? 0 : ride.kind ? 0.7 : 0.15, y = p.yaw + a - clamp(a, -t, t); // the CNG has side walls
      this.back = move(this.back, 0, 6, dt); for (const x of this.feet) { x.yaw = x.from = x.to = y; x.t = 1; x.lock = false; x.ex = x.ez = 0; }
      this.worldYaw = y; this.legYaw = wrap(y - p.yaw);
    } else {
      this.back = move(this.back, 0, 6, dt);
      const fl = this.feet[0], fr = this.feet[1], off = wrap(p.yaw - (fl.to + fr.to) / 2), busy = fl.t < 1 || fr.t < 1;
      if (!busy && abs(off) > (this.moveW > 0.02 ? 0.1 : 48 * D)) { const lead = off > 0 ? fl : fr, tail = off > 0 ? fr : fl; for (const x of this.feet) { x.from = x.yaw; x.to = x.yaw + wrap(p.yaw - x.yaw); } lead.t = 0; tail.t = -0.42; }
      for (let i = 0; i < 2; i++) { const x = this.feet[i]; if (x.t < 1) x.t = min(1, x.t + dt / STEP_T); x.yaw = mix(x.from, x.to, ease(clamp(x.t))); }
      let mean = fl.yaw + wrap(fr.yaw - fl.yaw) / 2; const slack = wrap(p.yaw - mean); if (abs(slack) > 1.5) { mean = p.yaw - Math.sign(slack) * 1.5; for (const x of this.feet) x.yaw = x.from = x.to = mean; }
      this.worldYaw = mean; this.legYaw = wrap(mean - p.yaw);
    }
    // ---- lean into turns and starts
    this.lean += (clamp(this.yawV * speed * 0.011, -0.16, 0.16) - this.lean) * k(7);
    this.leanF += (clamp((hypot(p.vx, p.vz) - speed) * 0.05, -0.16, 0.2) - this.leanF) * k(8);
    // ---- cadence: cycles per second from ground speed, stride length and stance travel
    const wr = this.runW(speed), clips = charData().clips, tr = mix(clips.Walk.travel, mix(clips.Run.travel, clips.Run_Back.travel, this.back), wr), s0 = this.stride(speed, wr);
    this.phase = (this.phase + dt * (on ? speed / (tr * s0 * this.rig.leg) : speed > 0.5 ? 0.5 : 0)) % 1; this.hr = tr * s0;
    this.strokes = (this.strokes + dt * mix(0.32, 0.62, clamp(speed / 2.8))) % 1;
  }
  private runW(speed: number) { return ramp(1.9, 4.3, speed) * (1 - ease(this.cr)); }
  private stride(speed: number, wr: number) { return mix(mix(0.72, 1.22, ramp(0.4, 3, speed)), mix(1.16, 1.5, ramp(3.2, 7.2, speed)), wr) * (1 - 0.26 * ease(this.cr)); }

  /** The death fall is over and nothing moves any more. */
  get atRest() { return this.dead > 0 && this.deadT > charData().clips.Death.dur + 1; }

  /** Computes the pose and writes every skinning matrix. */
  solve(dt: number) {
    if (this.dead) return this.solveDead();
    const R = this.rig, C = charData().clips, p = this.p, c = cos(p.yaw), s = sin(p.yaw);
    const f = -(this.vx * s + this.vz * c), r = this.vx * c - this.vz * s, speed = hypot(f, r);
    const mw = ease(this.moveW), wr = this.runW(speed), cr = ease(this.cr), air = ease(this.air), swim = ease(this.swim), para = ease(this.para), sit = ease(this.sit), spr = ease(this.spr), armed = ease(this.armed), pist = ease(this.pist), raise = ease(this.raise), ads = ease(this.adsW);
    // ---------------------------------------------------------------- clips
    acc.fill(0); hipA.set(0, 0, 0); ankA[0].set(0, 0, 0); ankA[1].set(0, 0, 0);
    const bw = ease(this.back);
    add(C.Idle, (this.idleT / C.Idle.dur) % 1, 1 - mw);
    if (mw > 0) {
      add(C.Walk, this.phase + C.Walk.mid, mw * (1 - wr) * (1 - bw)); add(C.Walk, C.Walk.mid - this.phase, mw * (1 - wr) * bw);
      add(C.Run, this.phase + C.Run.mid, mw * wr * (1 - bw)); add(C.Run_Back, this.phase + C.Run_Back.mid, mw * wr * bw);
    }
    for (let j = 0; j < NJ; j++) L[j].set(acc[j * 4], acc[j * 4 + 1], acc[j * 4 + 2], acc[j * 4 + 3]).normalize();
    // legs in their own facing, for foot attitude and knee direction
    const HZ = R.rest[J.Hips].z;
    G[J.Hips].copy(L[J.Hips]); fk(J.UpperLegL, J.FootR);
    const footQ = FQ, knee = KN; footQ[0].copy(G[J.FootL]); footQ[1].copy(G[J.FootR]); knee[0].set(0, 0, -1).applyQuaternion(G[J.UpperLegL]); knee[1].set(0, 0, -1).applyQuaternion(G[J.UpperLegR]);
    q3.copy(L[J.Hips]).multiply(L[J.Abdomen]).multiply(L[J.Torso]).multiply(L[J.Chest]); const chestClip = QC.copy(q3), hipClip = QH.copy(L[J.Hips]);

    // ---------------------------------------------------------------- pelvis
    const legY = this.legYaw, still = 1 - mw, pel = legY * (1 - 0.32 * mw);
    const crouchY = mix(0.41, 0.27, mw) * R.leg, sprintLean = spr * 0.1;
    ypr(q0, pel, -this.leanF * 0.5 - sprintLean * 0.6 - cr * mix(0.1, 0.2, mw), this.lean * 0.6);
    G[J.Hips].copy(q0).multiply(hipClip);
    const hipY = R.rest[J.Hips].y + hipA.y * R.leg - armed * 0.018 * (1 - cr) - cr * crouchY + this.dip.x * (1 - 0.4 * cr) - spr * 0.02 * R.leg;
    P[J.Hips].set(hipA.x * (1 - cr * 0.5), hipY, (cr * still * 0.02) - this.leanF * 0.12);
    a0.set(P[J.Hips].x, 0, 0).applyAxisAngle(AY, legY); P[J.Hips].x = a0.x; P[J.Hips].z += a0.z;
    if (sit > 0) { ypr(q0, legY, this.seat.drive ? -0.04 : 0.1); G[J.Hips].slerp(q0, sit); a0.set(0, CUSHION + 0.085 + this.dip.x * 0.3, 0.1).applyAxisAngle(AY, legY); P[J.Hips].lerp(a0, sit); }

    // ---------------------------------------------------------------- feet
    const s0 = mix(1, this.stride(speed, wr), mw);
    this.groundSlip = 0;
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1, F = this.feet[i], A = ankA[i], raw = A.y;
      a0.set(A.x * (R === charData().rigs[0] ? 1 : 0.86), ANK + (A.y - ANK) * R.leg, (A.z - HZ) * R.leg);
      a0.z *= mix(s0, 1 + (s0 - 1) * 0.35, clamp((raw - 0.2) / 0.3)); // plants get the whole stride, the back-kick only part
      // crouched: a braced half-kneel standing still, a wide low walk moving
      if (cr > 0) {
        a1.set(i ? 0.135 : -0.125, i ? 0.15 : ANK, i ? 0.2 : -0.24).lerp(a0, mw); a1.x += sd * 0.035 * mw; a0.lerp(a1, cr);
        ypr(q1, sd * -0.12, i ? -0.72 : 0, 0); footQ[i].slerp(q1, cr * still);
        knee[i].x += sd * (0.35 + 0.1 * mw) * cr; knee[i].normalize();
      }
      const fy = goodYaw(F.yaw - p.yaw);
      if (F.t < 1 && F.t > 0) a0.y += sin(F.t * PI) * 0.075; // turning step
      const fyaw = mix(fy, legY, mw); a0.applyAxisAngle(AY, fyaw);
      // foot lock: hold the plant where it landed, release softly
      const p1 = this.phase + (i ? 0.5 : 0), ph = p1 - Math.round(p1), plant = this.moveW > 0.9 && ph > -mix(0.23, 0.12, wr) && ph < mix(0.16, 0.115, wr) && raw < ANK + 0.05 && air < 0.1 && this.swim === 0 && this.para === 0;
      const wx = this.rx + a0.x * c + a0.z * s, wz = this.rz - a0.x * s + a0.z * c;
      if (plant) {
        if (!F.lock) { F.lock = true; F.lx = wx + F.ex; F.lz = wz + F.ez; }
        let ex = F.lx - wx, ez = F.lz - wz; const d = hypot(ex, ez), m = 0.17; if (d > m) { ex *= m / d; ez *= m / d; F.lx = wx + ex; F.lz = wz + ez; }
        this.groundSlip = max(this.groundSlip, hypot(ex - F.ex, ez - F.ez)); F.ex = ex; F.ez = ez;
      } else { F.lock = false; const k = exp(-11 * dt); F.ex *= k; F.ez *= k; }
      a0.x += F.ex * c - F.ez * s; a0.z += F.ex * s + F.ez * c;
      // in the air: a tucked stride going up, reaching for the ground coming down
      if (air > 0) {
        const fall = ease(this.fall); a1.set(sd * mix(0.13, 0.155, fall), hipY - mix(i ? 0.8 : 0.52, i ? 0.8 : 0.74, fall) * R.leg, mix(i ? 0.26 : -0.2, i ? 0.13 : -0.12, fall)).applyAxisAngle(AY, legY);
        a0.lerp(a1, air); ypr(q1, 0, mix(i ? -0.9 : -0.35, -0.42, fall), 0); footQ[i].slerp(q1, air);
      }
      FT[i].copy(a0); q1.setFromAxisAngle(AY, fyaw); footQ[i].premultiply(q1); knee[i].applyQuaternion(q1);
    }
    if (swim > 0) this.swimLegs(swim, footQ, knee, speed);
    if (para > 0) this.paraLegs(para, footQ, knee);
    if (sit > 0) this.sitLegs(sit, footQ, knee, legY);
    for (let i = 0; i < 2; i++) this.leg(i, FT[i], footQ[i], knee[i]);

    // ---------------------------------------------------------------- torso
    const long = armed * (1 - pist), stow = ease(this.stow), up = armed * (1 - stow), hold = up * (1 - spr);
    const aimP = clamp(this.pitch, -1.2, 1.2), rel = ease(this.rel), heal = ease(this.heal), tch = ease(this.tch);
    const nade = this.nadeT < NADE_T ? this.nadeT / NADE_T : 1, nw = nade < 1 ? ramp(0, 0.2, nade) * (1 - ramp(0.72, 1, nade)) : 0;
    const blade = mix(mix(-0.16, -0.36, raise), -0.05, pist) * hold - cr * still * 0.06; // left shoulder forward behind a long gun
    const breathe = sin(this.idleT * 2.1) * 0.012 * still, wobble = this.kz.x;
    // clip sway: twist and bob of the run carried into the chest, more of it when the arms are free
    const carry = mix(1, mix(0.34, 0.12, ads), up) * (1 - swim) * (1 - para);
    q1.copy(hipClip).slerp(chestClip, 1); q2.identity().slerp(q1, carry);
    ypr(q0, legY * mix(0.55, 0.0, up) + blade + nadeTwist(nade) * nw + this.ky.x * 0.4,
      aimP * mix(0.35, 0.56, hold) - (0.07 * hold + 0.1 * raise * long + 0.27 * spr + cr * 0.24) - this.leanF + breathe - wobble * 0.5 + flinchP(this.hurtT) * 0.24, this.lean + flinchP(this.hurtT) * 0.13 * this.hurtS - 0.04 * raise * long);
    if (tch > 0) { ypr(q1, legY * 0.4 - 0.4, -0.15 + breathe, -0.03); q0.slerp(q1, tch); } // left shoulder toward the plate
    G[J.Chest].copy(q0).multiply(q2);
    G[J.Abdomen].copy(G[J.Hips]).slerp(G[J.Chest], 0.3); G[J.Torso].copy(G[J.Hips]).slerp(G[J.Chest], 0.68);
    if (swim > 0) { ypr(q1, 0, 0.12, sin(this.strokes * 2 * PI) * 0.18); for (let i = 0; i < 3; i++) G[SPINE[i]].slerp(q1, swim); }
    if (para > 0) { ypr(q1, 0, -0.06, 0); for (let i = 0; i < 3; i++) G[SPINE[i]].slerp(q1, para); }
    if (sit > 0 && this.seat.drive) { ypr(q1, legY, -0.13); for (let i = 0; i < 3; i++) G[SPINE[i]].slerp(q1, sit); }
    pos(J.Abdomen, J.Chest);

    // ---------------------------------------------------------------- head: looks down the sights, cheek on the stock when aiming
    const weld = raise * long * up * (1 - rel);
    ypr(q1, legY * 0.25 * (1 - up) * mw, aimP * 0.86 - 0.05 * (1 - weld) - 0.12 * weld + (1 - this.flash) * 0 + sin(this.idleT * 0.9) * 0.02 * still * (1 - raise), -0.2 * weld);
    if (heal > 0) { ypr(q2, 0.32, -0.42); q1.slerp(q2, heal * 0.8); } if (rel > 0) { ypr(q2, 0.08, aimP * 0.5 - 0.34); q1.slerp(q2, rel * 0.7 * (1 - ramp(0.78, 0.95, this.relP))); }
    if (tch > 0) { const t = this.idleT; ypr(q2, 0.34 * sin(t * 0.8) + 0.16 * sin(t * 1.9 + 1), 0.07 + 0.05 * sin(t * 1.3)); q1.slerp(q2, tch); } // head up, one eye on the street
    if (swim > 0) { ypr(q2, 0, mix(0.1, 1.05, ramp(0.4, 1.6, speed))); q1.slerp(q2, swim); } if (para > 0) { ypr(q2, 0, clamp(aimP, -0.7, 0.4) - 0.12); q1.slerp(q2, para); }
    G[J.Head].copy(q1); G[J.Neck].copy(G[J.Chest]).slerp(q1, 0.5);
    if (weld > 0) { ypr(q2, 0.04, -0.34 + aimP * 0.7, -0.24); G[J.Neck].slerp(q2, weld * 0.75); }
    pos(J.Neck, J.Head);

    // ---------------------------------------------------------------- arms from the clips, the base for empty hands
    G[J.ShoulderL].copy(G[J.Chest]).multiply(L[J.ShoulderL]); G[J.ShoulderR].copy(G[J.Chest]).multiply(L[J.ShoulderR]);
    // shoulder girdle: reaches forward with the support hand, lifts into the stock
    ypr(q1, -0.26 * up, 0, 0.05 * up); G[J.ShoulderL].multiply(q1); ypr(q1, 0.1 * up, 0, 0.13 * raise * up * long); G[J.ShoulderR].multiply(q1);
    if (para > 0 || swim > 0) { const w = max(para, swim * 0.6); ypr(q1, 0, 0, -0.4); q2.copy(G[J.Chest]).multiply(q1); G[J.ShoulderL].slerp(q2, w); ypr(q1, 0, 0, 0.4); q2.copy(G[J.Chest]).multiply(q1); G[J.ShoulderR].slerp(q2, w); }
    pos(J.ShoulderL, J.ShoulderL); fk(J.UpperArmL, J.ThumbTipL); pos(J.ShoulderR, J.ShoulderR); fk(J.UpperArmR, J.IndexTipR);
    this.placeGun(raise, ads, spr, cr, rel, tch, aimP, nw, mw, speed);
    this.hands(up, spr, raise, rel, heal, nade, nw, aimP);
    // changing guns: the support hand travels from where it was
    const hs = this.swapFrom * (1 - ease(clamp(this.draw * 1.5))); if (hs > 0) toward(HL, this.swapL, hs);
    copyHand(this.cleanL, HL);
    if (swim > 0) this.swimArms(swim, speed); if (para > 0) this.paraArms(para, r); if (sit > 0 && this.seat.drive) this.driveArms(sit, legY);
    this.arm(HL, true); this.arm(HR, false);

    // ---------------------------------------------------------------- whole-body tilt: swimming and hanging
    if (swim > 0) {
      const go = ramp(0.4, 1.8, speed); ypr(q0, legY * go, mix(-0.32, -1.3, go), sin(this.strokes * 2 * PI) * 0.12 * go); q0.slerp(q1.identity(), 1 - swim);
      this.tilt(q0, 0, swim * (mix(0.98, 1.06, go) + sin(this.idleT * 1.9) * 0.025 - P[J.Hips].y), 0);
    }
    if (para > 0) { const sw = sin(this.idleT * 1.3) * 0.05; ypr(q0, 0, -clamp(f / 13, -1, 1) * 0.16 + sin(this.idleT * 0.9) * 0.03 + (1 - ramp(0, 0.9, this.paraT)) * 0.35, clamp(-r / 13, -1, 1) * 0.24 + sw); q0.slerp(q1.identity(), 1 - para); this.tilt(q0, 0, 0, 0); this.harness.copy(P[J.Chest]); }
    this.finish(true);
  }

  // ------------------------------------------------------------------------------------------------ parts
  private leg(i: number, t: V, fq: Qt, pole: V) {
    const u = i ? J.UpperLegR : J.UpperLegL, R = this.rig, hip = P[u].copy(R.off[u]).applyQuaternion(G[J.Hips]).add(P[J.Hips]);
    twoBone(hip, t, pole, R.thigh, R.shin, a3, a4, 0.995);
    // rest leg points down -Y with the knee toward -Z
    a5.crossVectors(a3, a4); // unused when straight, fall back on the pole
    a1.subVectors(a4, hip).normalize(); a2.crossVectors(a1, pole).normalize(); a5.copy(a2); a6.subVectors(a3, hip).normalize();
    aim2(G[u], a5, a6); G[u].multiply(R.fix[u]); P[u + 1].copy(a3); a6.subVectors(a4, a3).normalize(); aim2(G[u + 1], a5, a6); G[u + 1].multiply(R.fix[u + 1]); P[u + 2].copy(a4); G[u + 2].copy(fq);
  }
  /** Solves one arm to its hand target and blends with the clip arm by h.w. */
  private arm(h: Hand, left: boolean) {
    const R = this.rig, u = left ? J.UpperArmL : J.UpperArmR, sd = left ? -1 : 1, w = h.w;
    if (w > 0.001) {
      const sh = P[u]; q2.copy(h.q); a0.copy(h.p); // a0 = palm target
      for (let it = 0; it < 2; it++) {
        palmToWrist(a1.copy(a0), q2, sd);
        twoBone(sh, a1, h.pole, R.upper, R.fore, a3, a4, 0.985);
        if (it) break;
        // a wrist only bends so far: turn the hand toward the forearm when the grip asks for more
        a2.subVectors(a4, a3).normalize(); a5.set(sd, 0, 0).applyQuaternion(q2); const ang = Math.acos(clamp(a2.dot(a5), -1, 1)), lim = left ? 0.8 : 1.2;
        if (ang > lim) { q0.setFromUnitVectors(a5, a2); q1.identity().slerp(q0, (ang - lim) / ang); q2.premultiply(q1); } else break;
      }
      a5.subVectors(a3, sh).normalize(); a6.subVectors(a4, a3).normalize();
      // hinge: the axis the elbow folds about, matching the rest pose (forearm folds forward about +-Y)
      HX.crossVectors(a5, a6); if (HX.lengthSq() < 1e-5) HX.crossVectors(a5, h.pole).negate(); HX.normalize(); if (left) HX.negate();
      axes(q0, a5, HX, sd); q0.multiply(R.fix[u]); axes(q1, a6, HX, sd); q1.multiply(R.fix[u + 1]);
      if (w > 0.999) { G[u].copy(q0); G[u + 1].copy(q1); G[u + 3].copy(q2); } else { G[u].slerp(q0, w); G[u + 1].slerp(q1, w); G[u + 3].slerp(q2, w); }
    }
    P[u + 1].copy(R.off[u + 1]).applyQuaternion(G[u]).add(P[u]);
    P[u + 2].copy(P[u + 1]); P[u + 3].copy(R.off[u + 3]).applyQuaternion(G[u + 1]).add(P[u + 1]);
    if (w > 0.001) this.palmMiss[left ? 0 : 1] = T3.set(sd * PALM.x, PALM.y, PALM.z).applyQuaternion(G[u + 3]).add(P[u + 3]).distanceTo(h.p) * w;
    // forearm twist follows the hand
    q0.copy(G[u + 1]).invert().multiply(G[u + 3]); let tw = 2 * atan2(q0.x, q0.w); tw = wrap(tw); q1.setFromAxisAngle(AX, tw * 0.62); G[u + 2].copy(G[u + 1]).multiply(q1);
    // fingers
    const W = u + 3, z = -sd;
    curl(W + 1, z * h.curl, W, w); curl(W + 2, z * h.tip, W + 1, w);
    if (!left) { curl(J.IndexR, z * h.trig, W, w); curl(J.IndexTipR, z * h.trig * 0.9, J.IndexR, w); }
    // thumb: 0 lies open beside the palm, 1 crosses behind the grip and points along the far side
    const rt = R.thumb[left ? 0 : 1], t = h.thumb;
    T1.set(sd * mix(0.72, 0.42, t), mix(-0.2, -0.86, t), mix(-0.66, -0.3, t)).normalize(); q1.setFromUnitVectors(rt, T1); if (w < 0.999) q1.slerp(q3.copy(L[W + 3]), 1 - w);
    G[W + 3].copy(G[W]).multiply(q1); P[W + 3].copy(R.off[W + 3]).applyQuaternion(G[W]).add(P[W]);
    T1.set(sd * mix(0.8, 0.93, t), mix(-0.2, -0.36, t), mix(-0.56, -0.05, t)).normalize(); q1.setFromUnitVectors(rt, T1); if (w < 0.999) { q2.copy(L[W + 3]).multiply(L[W + 4]); q1.slerp(q2, 1 - w); }
    G[W + 4].copy(G[W]).multiply(q1); P[W + 4].copy(R.off[W + 4]).applyQuaternion(G[W + 3]).add(P[W + 3]);
  }

  private placeGun(raise: number, ads: number, spr: number, cr: number, rel: number, tch: number, aimP: number, nw: number, mw: number, speed: number) {
    const fit = FIT[this.gunId]; if (!fit) { this.gunP.copy(P[J.Chest]); this.gunQ.identity(); return; }
    const SR = P[J.UpperArmR], ch = P[J.Chest], ph = this.phase * 2 * PI, bob = mw * clamp(speed / 5, 0.3, 1.2);
    const bx = sin(ph) * bob, by = cos(ph * 2 + 0.6) * bob;
    if (fit.kind === 'long') {
      const B = fit.butt, hv = fit.hold;
      // low ready: stock in the shoulder, muzzle down and across
      ypr(q0, 1.12 + bx * 0.06, -0.2 + aimP * 0.3 + by * 0.022 - hv * 0.06, 0.05); a0.set(-0.03 + bx * 0.006, -0.085 - by * 0.007, -0.085).add(SR); a1.copy(B).applyQuaternion(q0); a0.sub(a1);
      // raised
      ypr(q1, 0, aimP, -0.05 * ads); a1.set(-0.066 - 0.008 * ads, 0.028 + 0.052 * ads - 0.01, -0.052).add(SR); a1.x += bx * 0.004 * (1 - ads * 0.5); a1.y += by * 0.005; a2.copy(B).applyQuaternion(q1); a1.sub(a2);
      this.gunQ.copy(q0).slerp(q1, raise); this.gunP.copy(a0).lerp(a1, raise);
      // across the chest at a sprint, pumping with the arms
      if (spr > 0) { ypr(q0, 1.3 + bx * 0.17, -0.3 + by * 0.05 + bx * 0.1, 0.22 + bx * 0.08); a0.set(-0.02 + bx * 0.04, -0.17 + by * 0.018, -0.235 - bx * 0.02).applyAxisAngle(AY, chestYaw()).add(ch); this.gunQ.slerp(q0, spr); this.gunP.lerp(a0, spr); }
    } else {
      // pistol: both hands out in front, or tucked at the chest while moving
      ypr(q0, 0.1 + bx * 0.06, -0.32 + aimP * 0.4 + by * 0.04 + bx * 0.12, 0.04); a0.set(0.235 + bx * 0.01, -0.2 - by * 0.012 + bx * 0.025, -0.255 - bx * 0.05).add(ch); // low ready by the right hip, free arm forward with the clock up
      ypr(q1, 0, aimP, 0); a1.set(0.0, 0.03, 0).add(a2.set(0, 0, -0.40).applyQuaternion(q1)).add(ch); a1.y += mix(0.075, 0.105, ads) + by * 0.004; a1.x += 0.035;
      this.gunQ.copy(q0).slerp(q1, raise); this.gunP.copy(a0).lerp(a1, raise);
      if (spr > 0) { const sw = bx * 0.5; ypr(q0, 0.15 + sw * 0.2, -0.75 + sw * 0.9, 0.1); a0.set(0.2, -0.26 + sw * 0.13, -0.16 - sw * 0.24).add(ch); this.gunQ.slerp(q0, spr); this.gunP.lerp(a0, spr); }
    }
    // reload: brought in, canted so the magazine faces the left hand, nudged when the new one seats
    if (rel > 0) {
      const t = this.relP, seat = bump(t, 0.68, 0.05) - bump(t, 0.2, 0.05) * 0.6, rack = bump(t, 0.88, 0.05), k = rel * (1 - ramp(0.92, 1, t) * 0.6);
      ypr(q0, 0.42, (fit.kind === 'long' ? -0.02 : 0.14) + aimP * 0.4 + seat * 0.05, fit.kind === 'long' ? -0.5 : -0.35);
      if (fit.kind === 'long') { a0.set(-0.05, -0.09 + seat * 0.012, -0.075 + rack * 0.015).add(SR); a1.copy(fit.butt).applyQuaternion(q0); a0.sub(a1); } else a0.set(0.05, -0.03 + seat * 0.012, -0.32 + rack * 0.02).add(ch);
      this.gunQ.slerp(q0, k); this.gunP.lerp(a0, k);
    }
    if (nw > 0) { if (fit.kind === 'pistol') { ypr(q0, 0.3, -0.35, 0.1); a0.set(-0.1, -0.16, -0.29).add(ch); } else { ypr(q0, 0.75, -0.55, 0.1); a0.set(-0.02, -0.17, -0.25).add(ch); } this.gunQ.slerp(q0, nw * 0.85); this.gunP.lerp(a0, nw * 0.85); }
    if (tch > 0) { // hanging from the right hand, muzzle to the ground
      const br = sin(this.idleT * 2.1) * 0.006; if (fit.kind === 'pistol') { ypr(q0, -0.05, -1.05, 0.05); a0.set(0.31, -0.5 + br, 0.02).add(ch); } else { ypr(q0, 0.12, -0.92, 0.12); a0.set(0.33, -0.4 + br, 0.06).add(ch); }
      this.gunQ.slerp(q0, tch); this.gunP.lerp(a0, tch); a1.x = 4 * tch * (1 - tch) * 0.06; this.gunP.x += a1.x;
    }
    // recoil, flinch, drawing a new gun
    const dq = ease(this.draw), dr = this.swapFrom ? 3 * dq * (1 - dq) : 1 - dq, sw = this.swapFrom * (1 - ease(clamp(this.draw * 1.5)));
    if (sw > 0) { this.gunP.lerp(this.swapP, sw); this.gunQ.slerp(this.swapQ, sw); }
    this.cleanP.copy(this.gunP); this.cleanQ.copy(this.gunQ);
    const hp = flinchP(this.hurtT);
    ypr(q0, this.ky.x * 0.12, this.kp.x * 0.13 - dr * 0.95 - hp * 0.12, this.ky.x * 0.1 - dr * 0.3); a0.copy(this.gunP); this.gunQ.multiply(q0);
    a1.set(0, -dr * 0.2, this.kz.x * 0.62 + dr * 0.06).applyQuaternion(this.gunQ); this.gunP.add(a1);
  }

  private hands(up: number, spr: number, raise: number, rel: number, heal: number, nade: number, nw: number, aimP: number) {
    const g = this.gun, fit = FIT[this.gunId], sR = P[J.UpperArmR], sL = P[J.UpperArmL], cq = G[J.Chest], ch = P[J.Chest];
    HR.w = HL.w = 0; HR.curl = 0.5; HR.tip = 0.5; HR.thumb = 0.3; HR.trig = 0.4; HL.curl = 0.5; HL.tip = 0.5; HL.thumb = 0.3; HR.p.copy(sR); HL.p.copy(sL); HR.q.copy(G[J.WristR]); HL.q.copy(G[J.WristL]); HR.pole.set(0.5, -1, 0.3); HL.pole.set(-0.5, -1, 0.2);
    if (g && fit && up > 0) {
      const Q = this.gunQ, O = this.gunP, pistol = fit.kind === 'pistol';
      // right hand on the pistol grip
      HR.q.copy(Q).multiply(q2.copy(HAND.gripLow).slerp(HAND.gripR, raise)); HR.p.set(fit.gw, -0.026, 0.026).applyQuaternion(Q).add(O); HR.w = up; HR.curl = 1.25; HR.tip = 1.3; HR.thumb = 0.9; HR.trig = mix(0.22, 0.72, max(raise, this.raiseHold > 0 ? 1 : 0));
      HR.pole.set(mix(pistol ? 0.62 : 1.1, 0.5, raise) + (pistol ? 0.25 : 0) * spr, mix(pistol ? -1 : -0.75, -1, raise), mix(pistol ? 0.35 : 0.5, 0.35, raise) + (pistol ? 0.5 : 0.1) * spr);
      // left hand
      if (pistol) { HL.q.copy(Q).multiply(HAND.cupL); HL.p.set(-0.026, -0.045, -0.004).applyQuaternion(Q).add(O); HL.curl = 1.15; HL.tip = 1.0; HL.thumb = 0.3; HL.w = up; HL.pole.set(-0.55, -1, 0.1);
        const free = max(spr, 1 - raise) * (1 - rel) * (1 - nw); // during a throw it holds the pistol
        if (free > 0) { // the support arm is free until the gun comes up: forearm level beside the body, clock toward the player, pumping with the run
          const sw = -sin(this.phase * 2 * PI) * ease(this.moveW) * mix(0.45, 1, spr), br = sin(this.idleT * 2.1) * 0.006;
          HT.p.set(-0.25 + 0.03 * sw, -0.2 + 0.05 * sw + br, -0.26 - 0.08 * sw).add(sL); basis(HT.q, a5.set(0.62, -0.05, 0.78), a6.set(-0.1, 0.98, 0.1)); HT.pole.set(0.1, -1, 0.45); HT.curl = 1.45; HT.tip = 1.6; HT.thumb = 0.85; HT.trig = 0; toward(HL, HT, free);
        }
      }
      else {
        HL.q.copy(Q).multiply(fit.vert ? HAND.vertL : HAND.foreL); HL.curl = fit.vert ? 1.2 : 1.3; HL.tip = fit.vert ? 1.2 : 1.35; HL.thumb = fit.vert ? 0.8 : 0.1; HL.w = up; HL.pole.set(mix(-0.12, -0.7, raise) - 0.25 * spr, -1, mix(0.45, 0.12, raise));
        // slide back along the barrel until the arm can reach
        let z = g.fore.z; const reach = (this.rig.upper + this.rig.fore) * 0.97;
        for (let i = 0; i < 4; i++) { HL.p.set(fit.vert ? -0.013 : -0.022, fit.under - (fit.vert ? 0 : 0.003), fit.vert ? z + 0.012 : z).applyQuaternion(Q).add(O); palmToWrist(a1.copy(HL.p), HL.q, -1); const ex = a1.distanceTo(sL) - reach; if (ex <= 0 || z > -0.12 || fit.vert) break; z += ex * 1.25; }
      }
      if (rel > 0) this.reloadHand(rel, fit, g);
    }
    if (nw > 0) { // overhand throw
      path(a0, NADE_PATH, nade); HT.p.copy(a0).applyQuaternion(q0.identity().slerp(cq, 0.85)).add(ch); a0.y = 0;
      const rl = ramp(0.2, 0.36, nade); a1.set(mix(-0.1, 0.05, rl), mix(1, -0.35, rl), mix(0.35, -1, rl)); a2.set(mix(0.1, -0.35, rl), mix(0, -1, rl), mix(-1, 0.2, rl)); basis(HT.q, a1, a2.negate());
      HT.pole.set(1, mix(-0.1, -0.7, rl), 0.45); HT.curl = nade < 0.32 ? 0.95 : 0.4; HT.tip = nade < 0.32 ? 0.9 : 0.3; HT.thumb = 0.5; HT.trig = HT.curl; HT.w = 1; toward(HR, HT, nw); if (fit?.kind === 'pistol') { const arc = 4 * nw * (1 - nw); HR.p.x += 0.2 * arc; HR.p.z -= 0.14 * arc; } // from the hip the hand has to go round the shoulder
    }
    if (heal > 0) this.healHands(heal, cq, ch);
    const tch = ease(this.tch);
    if (tch > 0) { // the palm presses on the plate: centre 0.55 m ahead, 1.15 m up
      HT.p.set(-0.03, TOUCH.y + sin(this.idleT * 2.1) * 0.002, TOUCH.z); HT.q.copy(HAND.plateL); HT.pole.set(-0.75, -1, 0.35); HT.curl = 0.05; HT.tip = 0.04; HT.thumb = 0; HT.trig = 0; const arc = 4 * tch * (1 - tch); HT.p.y += arc * 0.07; toward(HL, HT, tch);
    }
  }
  private reloadHand(w: number, fit: GunFit, g: GunAnchors) {
    const t = this.relP, Q = this.gunQ, O = this.gunP, ch = P[J.Chest];
    a0.copy(fit.mag); a0.y -= 0.02; a0.applyQuaternion(Q).add(O); // on the magazine
    a1.set(-0.17, -0.40, -0.13).applyAxisAngle(AY, chestYaw()).add(ch); // pouch on the left hip
    a2.copy(fit.bolt).applyQuaternion(Q).add(O); a2.addScaledVector(a5.set(0, 0, 1).applyQuaternion(Q), 0.07 * ramp(0.86, 0.9, t) * (1 - ramp(0.91, 0.94, t)));
    HT.pole.set(-0.7, -1, 0.25); HT.curl = 1.05; HT.tip = 0.9; HT.thumb = 0.7; HT.trig = 0;
    q1.copy(Q).multiply(HAND.magL); basis(q2, a5.set(-0.25, 0.75, 0.55), a6.set(-0.85, -0.1, -0.35).negate()); // reaching into the pouch
    const down = ramp(0.2, 0.38, t) * (1 - ramp(0.48, 0.64, t)), bolt = ramp(0.74, 0.83, t);
    HT.p.copy(a0).lerp(a1, down); HT.p.y -= bump(t, 0.29, 0.08) * 0.03; HT.q.copy(q1).slerp(q2, down * 0.8);
    if (fit.kind === 'long' || bolt > 0) { q3.copy(Q).multiply(HAND.boltL); HT.p.lerp(a2, bolt); HT.q.slerp(q3, bolt); HT.curl = mix(HT.curl, 0.8, bolt); }
    void g; toward(HL, HT, w * ramp(0, 0.12, t) * (1 - ramp(0.92, 1, t)));
  }
  private healHands(w: number, cq: Qt, ch: V) {
    const t = this.healP, yaw = chestYaw();
    // left forearm offered up across the chest, right hand presses the injector into it
    HT.p.set(0.02, -0.02 + sin(this.idleT * 3) * 0.004, -0.31).applyAxisAngle(AY, yaw).add(ch); basis(HT.q, a5.set(-0.86, -0.3, 0.38).applyAxisAngle(AY, yaw), a6.set(-0.1, 0.35, -0.9).applyAxisAngle(AY, yaw)); HT.pole.set(-1, -0.55, 0.1); HT.curl = 1.1; HT.tip = 1.1; HT.thumb = 0.8; HT.trig = 0; toward(HL, HT, w);
    const press = ramp(0.2, 0.32, t) * (1 - ramp(0.8, 0.9, t)), push = ramp(0.34, 0.7, t);
    a0.set(0.22, -0.36, -0.1).applyAxisAngle(AY, yaw).add(ch); a1.set(-0.15, 0.09 - push * 0.02, -0.265).applyAxisAngle(AY, yaw).add(ch); HT.p.copy(a0).lerp(a1, press); HT.p.y += bump(t, 0.26, 0.1) * 0.05;
    basis(q1, a5.set(-0.75, -0.25, -0.55).applyAxisAngle(AY, yaw), a6.set(0.25, 0.75, -0.6).applyAxisAngle(AY, yaw)); HT.q.copy(q1); HT.pole.set(1, -0.35, 0.35); HT.curl = 1.2; HT.tip = 1.1; HT.thumb = mix(0.2, 0.9, push); HT.trig = 1.2; toward(HR, HT, w); void cq;
  }
  private swimArms(w: number, speed: number) {
    const go = ramp(0.4, 1.6, speed);
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1, sh = P[i ? J.UpperArmR : J.UpperArmL], a = (this.strokes + i * 0.5) * 2 * PI, sa = sin(a), ca = cos(a);
      a0.set(sd * (0.03 + 0.12 * max(0, -sa)) - sd * 0.1 * max(0, sa), 0.36 * ca + 0.05, sa > 0 ? -0.3 * sa : -0.2 * sa);
      a1.set(sd * (0.2 + 0.1 * sin(this.idleT * 3.2)), -0.13 + 0.05 * cos(this.idleT * 3.2), -0.26); a1.lerp(a0, go); HT.p.copy(a1).add(sh);
      a2.copy(a1).normalize(); a5.copy(a2).multiplyScalar(sd); a6.set(0, 0.25, 1).lerp(a1.set(0, 1, 0.35), 1 - go); basis(HT.q, a2, a6); if (!i) basis(HT.q, a5, a6);
      HT.pole.set(sd, -0.15, 0.55); HT.curl = 0.12; HT.tip = 0.12; HT.thumb = 0.1; HT.trig = 0.12; const H = i ? HR : HL, arc = 4 * w * (1 - w); toward(H, HT, w);
      H.p.x += sd * 0.16 * arc; H.p.z -= 0.3 * arc; // as with the risers: never through the shoulder
    }
  }
  private paraArms(w: number, side: number) {
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1, pull = clamp((side / 13) * sd, 0, 1) * 0.16 + 0.05 * sin(this.idleT * 1.1 + i * 2);
      HT.p.set(sd * 0.205, 0.41 - pull, -0.012).add(P[J.Chest]); basis(HT.q, a5.set(0, 0.8 * sd, -0.6 * sd), a6.set(sd, 0.1, 0.1)); HT.pole.set(sd * 0.9, -0.75, -0.2); HT.curl = 1.3; HT.tip = 1.25; HT.thumb = 0.9; HT.trig = 1.3; const H = i ? HR : HL, arc = 4 * w * (1 - w); toward(H, HT, w);
      H.p.x += sd * 0.16 * arc; H.p.z -= 0.3 * arc; // swing round in front: a straight line would pass through the shoulder and flip the elbow
    }
  }
  private swimLegs(w: number, fq: Qt[], knee: V[], speed: number) {
    const go = ramp(0.4, 1.6, speed), h = P[J.Hips], k = this.idleT * mix(5, 11, go);
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1, o = sin(k + i * PI); a0.set(sd * mix(0.17, 0.09, go), h.y - mix(0.66, 0.86, go) * this.rig.leg + 0.04 * o * (1 - go), mix(-0.12 + 0.16 * o, 0.16 * o, go));
      FT[i].lerp(a0, w); ypr(q1, 0, mix(-0.5, -1.1 + 0.25 * o, go)); fq[i].slerp(q1, w); a1.set(sd * 0.25 * (1 - go), 0, -1); knee[i].lerp(a1, w).normalize();
    }
  }
  private paraLegs(w: number, fq: Qt[], knee: V[]) {
    const h = P[J.Hips];
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1, o = sin(this.idleT * 1.4 + i * 1.8) * 0.035; a0.set(sd * 0.14, h.y - 0.44 * this.rig.leg + o * 0.5 - i * 0.03, -0.44 + o + i * 0.07);
      FT[i].lerp(a0, w); ypr(q1, -sd * 0.08, -0.35 + o); fq[i].slerp(q1, w); a1.set(sd * 0.22, 0.35, -1); knee[i].lerp(a1, w).normalize();
    }
  }
  private sitLegs(w: number, fq: Qt[], knee: V[], legY: number) {
    const d = this.seat.drive;
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1; a0.set(sd * (d ? 0.15 : 0.12), ANK + 0.02, (d ? -0.3 : -0.33) + (d ? 0 : i * 0.05)).applyAxisAngle(AY, legY); FT[i].lerp(a0, w);
      ypr(q1, legY - sd * 0.12, 0); fq[i].slerp(q1, w); a1.set(sd * 0.24, 0.5, -1).applyAxisAngle(AY, legY); knee[i].lerp(a1, w).normalize();
    }
  }
  /** Both hands on the handlebar, which turns with the steering. */
  private driveArms(w: number, legY: number) {
    const s = this.seat, [gx, gy, gz] = HANDLE[s.kind], e = VEH[s.kind].seats[0], a = -s.steer * 0.62;
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1; HT.p.set(sd * gx, gy - e.y + 0.03, 0.03).applyAxisAngle(AY, a); HT.p.z += gz - e.z; HT.p.applyAxisAngle(AY, legY);
      q1.setFromAxisAngle(AY, legY + a); HT.q.copy(q1).multiply(i ? HAND.barR : HAND.barL); HT.pole.set(sd * 0.75, -1, 0.35).applyAxisAngle(AY, legY); HT.curl = 1.35; HT.tip = 1.35; HT.thumb = 0.7; HT.trig = 1.2; toward(i ? HR : HL, HT, w);
    }
  }
  /** Rotates the solved body about the hips and lifts it. */
  private tilt(q: Qt, x: number, y: number, z: number) {
    a0.copy(P[J.Hips]); a1.set(x, y, z);
    for (let j = 0; j < NJ; j++) { P[j].sub(a0).applyQuaternion(q).add(a0).add(a1); G[j].premultiply(q); }
    this.gunP.sub(a0).applyQuaternion(q).add(a0).add(a1); this.gunQ.premultiply(q);
  }

  private solveDead() {
    const C = charData().clips.Death, R = this.rig, t = min(this.deadT * 1.08, C.dur - 0.001), w = ease(clamp(this.deadT / 0.2)), s = this.snapQ;
    acc.fill(0); hipA.set(0, 0, 0); ankA[0].set(0, 0, 0); ankA[1].set(0, 0, 0); add(C, t / C.dur, 1);
    for (let j = 0; j < NJ; j++) L[j].set(acc[j * 4], acc[j * 4 + 1], acc[j * 4 + 2], acc[j * 4 + 3]).normalize();
    if (this.mirror) for (let j = 0; j < NJ; j++) { const o = MIRROR[j]; if (o < j) continue; q0.copy(L[j]); q1.copy(L[o]); L[j].set(q1.x, -q1.y, -q1.z, q1.w); L[o].set(q0.x, -q0.y, -q0.z, q0.w); }
    if (this.mirror) hipA.x = -hipA.x;
    const hq = q3.setFromAxisAngle(AY, this.legYaw * 0.6 + this.deadYaw * w);
    L[J.Hips].premultiply(hq);
    for (let j = 0; j < NJ; j++) { q0.set(s[j * 4], s[j * 4 + 1], s[j * 4 + 2], s[j * 4 + 3]); L[j].copy(q0.slerp(L[j], w)); }
    G[J.Hips].copy(L[J.Hips]); a0.set(hipA.x, 0, hipA.z).applyQuaternion(hq); a1.set(a0.x, R.rest[J.Hips].y * 1 + hipA.y * R.leg, a0.z); P[J.Hips].copy(this.snapH).lerp(a1, w); if (P[J.Hips].y < 0.11) P[J.Hips].y = 0.11;
    fk(1, NJ - 1);
    // keep the hands and head out of the ground
    this.gunP.copy(this.gunDropP); const g = clamp(this.deadT / 0.4); ypr(q0, atan2(-2 * (this.gunDropQ.y * this.gunDropQ.w), 1) + 0.6, 0, 1.45); this.gunQ.copy(this.gunDropQ).slerp(q0, ease(g)); this.gunP.x += 0.16 * ease(g);
    this.finish(false);
  }

  /** Writes matrices, saves what a later death needs to blend from. */
  private finish(save: boolean) {
    const m = this.mats, R = this.rig, k = charData().scale;
    for (let j = 0; j < NJ; j++) write(m, j, G[j], P[j], R.rest[j], k);
    if (save) { const s = this.snapQ; for (let j = 0; j < NJ; j++) { const pa = PARENT[j]; if (pa < 0) q0.copy(G[j]); else q0.copy(G[pa]).invert().multiply(G[j]); s[j * 4] = q0.x; s[j * 4 + 1] = q0.y; s[j * 4 + 2] = q0.z; s[j * 4 + 3] = q0.w; } this.snapH.copy(P[J.Hips]); }
    { const p = this.p, c = cos(p.yaw), s = sin(p.yaw); this.cloth.solve(m, G, P, R, k, save ? this.idleT : this.deadT, p.yaw, save ? -(this.vx * s + this.vz * c) : 0, save ? this.vx * c - this.vz * s : 0); }
    // hand props
    const nade = this.nadeT / NADE_T, heal = this.heal > 0.35 && this.healP < 0.93, rel = this.rel > 0.5 && this.p.reload > 0.40 && this.p.reload < 0.69 && this.gunId > 1 && this.gunId !== 3;
    prop(m, PROP_SYRINGE, heal && save, J.WristR, 1, HP.syringe, k); prop(m, PROP_MAG, rel && save, J.WristL, -1, HP.mag, k); prop(m, PROP_NADE, nade < 0.32 && save, J.WristR, 1, HP.nade, k);
    this.chestP.copy(P[J.Chest]); this.chestQ.copy(G[J.Chest]);
    if (this.gun && this.gunId) this.muzzle.copy(this.gun.muzzle).applyQuaternion(this.gunQ).add(this.gunP); else this.muzzle.set(0.1, 0, -0.5).applyQuaternion(G[J.Chest]).add(P[J.Chest]);
  }
  /** World-independent position of a point fixed to the left forearm. */
  onForearm(o: V, rest: V) { return o.copy(rest).sub(this.rig.rest[J.LowerArmL]).applyQuaternion(this.foreQ()).add(this.foreP()); }
  private foreP() { const m = this.mats, i = J.LowerArmL * 16, r = this.rig.rest[J.LowerArmL], k = 1 / charData().scale; return a5.set(m[i + 12] + (m[i] * r.x + m[i + 4] * r.y + m[i + 8] * r.z) * k, m[i + 13] + (m[i + 1] * r.x + m[i + 5] * r.y + m[i + 9] * r.z) * k, m[i + 14] + (m[i + 2] * r.x + m[i + 6] * r.y + m[i + 10] * r.z) * k); }
  private foreQ() { const m = this.mats, i = J.LowerArmL * 16; m4.fromArray(m, i); m4.scale(a6.setScalar(1 / charData().scale)); return qb.setFromRotationMatrix(m4); }
}

// ------------------------------------------------------------------------------------------------ helpers
const FT = [v3(), v3()], FQ = [qt(), qt()], KN = [v3(), v3()], SPINE = [J.Abdomen, J.Torso, J.Chest], QC = qt(), QH = qt(), HX = v3();
const ANK = 0.085;
/** Middle of a booth's palm plate from the feet, a palm's thickness above it. */
const TOUCH = { y: 1.163, z: -0.565 };
const goodYaw = (a: number) => wrap(a);
const MIRROR = Array.from({ length: NJ }, (_, j) => (j < 6 ? j : j < 15 ? j + 9 : j < 24 ? j - 9 : j < 26 ? j : j < 29 ? j + 3 : j - 3));
const HP = {
  syringe: { p: v3(0.1, -0.045, 0.0), q: ypr(qt(), 0, 1.35, 0).clone() },
  mag: { p: v3(0.1, -0.03, 0.0), q: ypr(qt(), 0, 0, 1.57).clone() },
  nade: { p: v3(0.105, -0.05, 0), q: qt() },
};
const NADE_T = 0.7;
const NADE_PATH = [[0, 0.16, -0.12, -0.25], [0.16, 0.33, 0.2, 0.2], [0.33, 0.14, 0.34, -0.36], [0.5, -0.1, -0.12, -0.42], [0.72, -0.08, -0.26, -0.3], [1, 0.1, -0.15, -0.3]];
const nadeTwist = (t: number) => (t < 0.18 ? -0.5 * ramp(0, 0.18, t) : mix(-0.5, 0.42, ramp(0.18, 0.36, t)) * (1 - ramp(0.55, 1, t)));
const flinchP = (t: number) => (t > 0.45 ? 0 : (t / 0.07) * exp(1 - t / 0.07));
const bump = (t: number, at: number, w: number) => max(0, 1 - abs(t - at) / w);
const chestYaw = () => { a5.set(0, 0, -1).applyQuaternion(G[J.Chest]); return atan2(-a5.x, -a5.z) * 0.6; };

class Spring {
  x = 0; v = 0;
  constructor(readonly k: number, readonly c: number) {}
  step(dt: number) { let n = Math.ceil(dt / 0.008); const h = dt / n; while (n--) { this.v += (-this.k * this.x - this.c * this.v) * h; this.x += this.v * h; } }
}
/** Adds one clip sample to the accumulator with sign-aligned nlerp. */
function add(c: Clip, t: number, w: number) {
  if (w <= 0.0005) return;
  let x: number, i: number, k: number;
  if (c.loop) { x = (t - Math.floor(t)) * c.n; i = Math.floor(x) % c.n; k = (i + 1) % c.n; } else { x = clamp(t) * (c.n - 1); i = min(c.n - 1, Math.floor(x)); k = min(c.n - 1, i + 1); }
  const f = x - Math.floor(x), R = c.rot, n = c.n;
  for (let j = 0; j < NJ; j++) {
    const a = (j * n + i) * 4, b = (j * n + k) * 4, o = j * 4; let sb = R[a] * R[b] + R[a + 1] * R[b + 1] + R[a + 2] * R[b + 2] + R[a + 3] * R[b + 3] < 0 ? -f : f; const sa = 1 - f;
    const qx = R[a] * sa + R[b] * sb, qy = R[a + 1] * sa + R[b + 1] * sb, qz = R[a + 2] * sa + R[b + 2] * sb, qw = R[a + 3] * sa + R[b + 3] * sb;
    sb = acc[o] * qx + acc[o + 1] * qy + acc[o + 2] * qz + acc[o + 3] * qw < 0 ? -w : w;
    acc[o] += qx * sb; acc[o + 1] += qy * sb; acc[o + 2] += qz * sb; acc[o + 3] += qw * sb;
  }
  const H = c.hip, A = c.ank, g = (T: Float32Array, u: number, v: number, d: number) => T[u * 3 + d] * (1 - f) + T[v * 3 + d] * f;
  hipA.x += g(H, i, k, 0) * w; hipA.y += g(H, i, k, 1) * w; hipA.z += g(H, i, k, 2) * w;
  for (let s = 0; s < 2; s++) { const o = s * n; ankA[s].x += g(A, o + i, o + k, 0) * w; ankA[s].y += g(A, o + i, o + k, 1) * w; ankA[s].z += g(A, o + i, o + k, 2) * w; }
}
/** Bends finger joint j by angle a on its parent k; the clip's own finger shows through as the hand target's weight w fades. */
function curl(j: number, a: number, k: number, w: number) { q1.setFromAxisAngle(AZ, a); if (w < 0.999) q1.slerp(q3.copy(L[j]), 1 - w); G[j].copy(G[k]).multiply(q1); P[j].copy(RIG!.off[j]).applyQuaternion(G[k]).add(P[k]); }
let RIG: Rig | null = null;
export const useRig = (r: Rig) => { RIG = r; };
/** Forward kinematics from the local rotations for joints a..b (parents first). */
function fk(a: number, b: number) { for (let j = a; j <= b; j++) { const p = PARENT[j]; G[j].copy(G[p]).multiply(L[j]); P[j].copy(RIG!.off[j]).applyQuaternion(G[p]).add(P[p]); } }
/** Positions only, from global rotations already set. */
function pos(a: number, b: number) { for (let j = a; j <= b; j++) { const p = PARENT[j]; P[j].copy(RIG!.off[j]).applyQuaternion(G[p]).add(P[p]); } }
/** Mid joint and end position reaching from s toward t, bending toward pole. */
function twoBone(s: V, t: V, pole: V, l1: number, l2: number, mid: V, end: V, lim: number) {
  T1.subVectors(t, s); let d = T1.length(); const mx = (l1 + l2) * lim, mn = abs(l1 - l2) + 0.02; T1.divideScalar(d || 1); d = clamp(d, mn, mx); end.copy(s).addScaledVector(T1, d);
  T2.copy(pole).addScaledVector(T1, -pole.dot(T1)); if (T2.lengthSq() < 1e-6) T2.set(0, 0, -1).addScaledVector(T1, T1.z); T2.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = sqrt(max(0, l1 * l1 - x * x)); mid.copy(s).addScaledVector(T1, x).addScaledVector(T2, h);
}
const T1 = v3(), T2 = v3(), T3 = v3();
/** Leg segment: rest X -> side axis, rest -Y -> dir. */
function aim2(o: Qt, side: V, dir: V) { T1.copy(dir).negate(); T2.copy(side).addScaledVector(T1, -side.dot(T1)).normalize(); T3.crossVectors(T2, T1); o.setFromRotationMatrix(m4.makeBasis(T2, T1, T3)); }
/** Arm segment: rest +-X -> dir, rest Y -> hinge. */
function axes(o: Qt, dir: V, hinge: V, sd: number) { T1.copy(dir).multiplyScalar(sd); T2.copy(hinge).addScaledVector(T1, -hinge.dot(T1)).normalize(); T3.crossVectors(T1, T2); o.setFromRotationMatrix(m4.makeBasis(T1, T2, T3)); }
function palmToWrist(p: V, q: Qt, sd: number) { T3.set(sd * PALM.x, PALM.y, PALM.z).applyQuaternion(q); return p.sub(T3); }
function write(m: Float32Array, j: number, q: Qt, p: V, r: V, k: number) {
  const { x, y, z, w } = q, i = j * 16, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  const a = 1 - yy - zz, b = xy + wz, c = xz - wy, d = xy - wz, e = 1 - xx - zz, f = yz + wx, g = xz + wy, h = yz - wx, l = 1 - xx - yy;
  m[i] = a * k; m[i + 1] = b * k; m[i + 2] = c * k; m[i + 4] = d * k; m[i + 5] = e * k; m[i + 6] = f * k; m[i + 8] = g * k; m[i + 9] = h * k; m[i + 10] = l * k;
  m[i + 12] = p.x - (a * r.x + d * r.y + g * r.z); m[i + 13] = p.y - (b * r.x + e * r.y + h * r.z); m[i + 14] = p.z - (c * r.x + f * r.y + l * r.z); m[i + 15] = 1;
}
const ZERO = v3();
function prop(m: Float32Array, slot: number, on: boolean, j: number, sd: number, o: { p: V; q: Qt }, k: number) {
  const i = slot * 16; if (!on) { m.fill(0, i, i + 15); m[i + 13] = -50; m[i + 15] = 1; return; }
  T3.set(o.p.x * sd, o.p.y, o.p.z).applyQuaternion(G[j]).add(P[j]); qa.copy(G[j]).multiply(o.q); write(m, slot, qa, T3, ZERO, k);
}
