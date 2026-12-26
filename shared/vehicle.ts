/**
 * Three-wheelers: sizes, seats, body panels and the pure driving step that the driver's page, the server's own drivers and
 * the tests all run. Local axes of a vehicle: +X right, -Z forward, Y from the ground; yaw as for people (0 faces -Z).
 */
import { holyAt } from './map/dhaka/holy';
import type { ColliderWorld } from './colliders';
import { CROUCH_H, GRAVITY, MAP_HX, MAP_HZ, RADIUS, STAND_H, WATER_Y } from './constants';
import type { WeaponClass } from './items';
import { angDelta, clamp, damp, lerp } from './math';

/** 0 the green CNG, 1 the battery rickshaw */
export type VehKind = 0 | 1;
/** A place to sit. (x, y, z) is where the feet of the hit box stand; `back` = the seat faces backwards. */
export interface SeatDef { x: number; y: number; z: number; back?: boolean }
type Box = [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];
export interface VehDef {
  key: 'cng' | 'ebike';
  top: number; rev: number; acc: number; brake: number; hp: number;
  hw: number; hl: number; h: number;
  /** half the wheelbase, and half the rear track */
  axle: number; track: number;
  /** Collision: three upright circles of radius r at -off, 0, +off along the body. */
  r: number; off: number;
  seats: SeatDef[];
  /** What stops a bullet. The open sides, the mesh doors, the glass and the soft top do not. */
  panels: Box[];
}
export const VEH: readonly VehDef[] = [
  {
    key: 'cng', top: 13, rev: 3.6, acc: 6.2, brake: 13, hp: 380, hw: 0.65, hl: 1.32, h: 1.72, axle: 1, track: 0.55, r: 0.63, off: 0.68,
    seats: [{ x: 0, y: 0.3, z: -0.3 }, { x: -0.3, y: 0.32, z: 0.5 }, { x: 0.3, y: 0.32, z: 0.5 }],
    panels: [
      [-0.42, 0.42, 0.3, 0.98, -1.3, -0.86], // nose and leg shield
      [-0.64, 0.64, 0.2, 0.36, -0.86, 1.3], // floor
      [-0.36, 0.36, 0.36, 0.62, -0.42, -0.02], // driver's box
      [-0.64, -0.58, 0.36, 0.74, 0.06, 1.3], [0.58, 0.64, 0.36, 0.74, 0.06, 1.3], // low side walls
      [-0.62, 0.62, 0.36, 1.12, 0.84, 1.3], // engine and back
    ],
  },
  {
    key: 'ebike', top: 9, rev: 3, acc: 5, brake: 10, hp: 300, hw: 0.54, hl: 1.36, h: 1.86, axle: 1.02, track: 0.46, r: 0.55, off: 0.78,
    seats: [{ x: 0, y: 0.34, z: -0.42 }, { x: -0.26, y: 0.36, z: 0.78 }, { x: 0.26, y: 0.36, z: 0.78 }, { x: 0, y: 0.36, z: 0.14, back: true }],
    panels: [
      [-0.36, 0.36, 0.34, 0.96, -1.2, -0.92], // front shield
      [-0.53, 0.53, 0.26, 0.4, -0.92, 1.3], // floor and batteries
      [-0.5, 0.5, 0.4, 0.7, -0.14, 0.02], // bench box
      [-0.53, 0.53, 0.4, 1.08, 1.06, 1.3], // painted back board
    ],
  },
];
/** Drawing only: right grip of the handlebar [x, y, z] by kind, the axis it turns about runs through its middle down to the front wheel; and the top of the cushions above the seat's own height. */
export const HANDLE: readonly [x: number, y: number, z: number][] = [[0.27, 1.02, -0.7], [0.3, 1.04, -0.8]];
export const CUSHION = 0.38;
/** Radius of the wheels. */
export const WHEEL_R = [0.2, 0.235] as const;
export const MAX_SEATS = 4;
/** Seated people lose the lower part of their body behind the bodywork: the hit box is the crouching one. */
export const RIDER_H = CROUCH_H;
/** How far from the body a hand still reaches the handle. */
export const RIDE_RANGE = 2.2;
/** Faster than this nobody gets on. */
export const BOARD_SPEED = 3.2;
/** Kerbs, thresholds and rubble up to this height are rolled over. */
const STEP = 0.32;
/** Steepest way up (rise per metre). */
const MAX_SLOPE = 0.36;
/** Seconds between the last hit it can take and the explosion. */
export const BURN_SEC = 3.6;
export const BLAST_RADIUS = 5.5, BLAST_DMG = 125;
/** Speed (m/s) from which being hit hurts. */
export const RAM_SPEED = 3.6;
export const ramDamage = (speed: number) => (speed < RAM_SPEED ? 0 : (speed - 2.6) * 9.5);

export interface VehState {
  x: number; y: number; z: number; yaw: number;
  vx: number; vy: number; vz: number;
  /** Smoothed handlebar, -1 left .. 1 right. */
  steer: number;
  /** Rise per metre from the back wheels to the front one. */
  slope: number;
  air: boolean;
  /** Stands or rolls on grass, earth or sand. */
  soft: boolean;
}
export interface VehInput { /** -1 back .. 1 forward */ gas: number; /** -1 left .. 1 right */ steer: number; brake: boolean; /** engine cannot run */ dead: boolean }
export const newVeh = (x = 0, y = 0, z = 0, yaw = 0): VehState => ({ x, y, z, yaw, vx: 0, vy: 0, vz: 0, steer: 0, slope: 0, air: false, soft: false });
export const vehSpeed = (s: { vx: number; vz: number }) => Math.hypot(s.vx, s.vz);
/** Speed along the nose, negative when rolling back. */
export const vehForward = (s: VehState) => -s.vx * Math.sin(s.yaw) - s.vz * Math.cos(s.yaw);

/** What happened in the last stepVehicle call: hardest knock against something solid (m/s), landing speed, kerb hop. */
export const vehHit = { wall: 0, nx: 0, nz: 0, land: 0, hop: false };
const q = { x: 0, z: 0 };

/** Heights under the front wheel and under the back axle. */
function wheels(s: VehState, d: VehDef, col: ColliderWorld, sn: number, cs: number, out: { f: number; r: number }) {
  const lift = s.slope * d.axle;
  out.r = col.ground(s.x + sn * d.axle, s.z + cs * d.axle, s.y - lift + STEP, 0.1);
  out.f = col.ground(s.x - sn * d.axle, s.z - cs * d.axle, s.y + lift + STEP, 0.1);
}
const wh = { f: 0, r: 0 };
/** Rise per metre from the left side to the right one. */
const tilt = (s: VehState, d: VehDef, col: ColliderWorld, sn: number, cs: number) => (col.ground(s.x + cs * d.track, s.z - sn * d.track, s.y + STEP, 0.1) - col.ground(s.x - cs * d.track, s.z + sn * d.track, s.y + STEP, 0.1)) / (2 * d.track);

/** Push the body out of everything solid. Returns the length of the push; its direction is left in `out`. */
const out = { x: 0, z: 0 };
function squeeze(s: VehState, d: VehDef, col: ColliderWorld, turn: boolean): number {
  out.x = out.z = 0;
  for (let c = -1; c <= 1; c++) {
    const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), o = c * d.off, ox = sn * o, oz = cs * o; // o > 0 is behind the middle
    q.x = s.x + ox; q.z = s.z + oz;
    const bx = q.x, bz = q.z;
    if (!col.resolve(q, s.y + Math.max(0, -s.slope * o), d.h, d.r, STEP)) continue; // the lower end of a tilted body clears what the middle clears
    const px = q.x - bx, pz = q.z - bz;
    s.x += px; s.z += pz; out.x += px; out.z += pz;
    if (turn && c) s.yaw += clamp((oz * px - ox * pz) / (d.off * d.off) * 0.55, -0.09, 0.09);
  }
  return Math.hypot(out.x, out.z);
}
/** True when a body standing like this touches nothing solid. `slack` makes it a little slimmer. */
export function vehFits(k: VehKind, s: { x: number; y: number; z: number; yaw: number; slope?: number }, col: ColliderWorld, slack = 0.02): boolean {
  const d = VEH[k], sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
  for (let c = -1; c <= 1; c++) {
    const o = c * d.off, x = s.x + sn * o, z = s.z + cs * o;
    q.x = x; q.z = z;
    if (col.resolve(q, s.y + Math.max(0, -(s.slope ?? 0) * o), d.h, d.r - slack, STEP) && Math.hypot(q.x - x, q.z - z) > 0.015) return false;
  }
  return true;
}

/** Half over the edge of a terrace, falling would press the body into it: it rests on the edge and slides off, however long that takes. */
const h0 = { x: 0, z: 0, y: 0, yaw: 0 };
function hang(s: VehState, d: VehDef, k: VehKind, dt: number, col: ColliderWorld, y0: number) {
  h0.x = s.x; h0.z = s.z; h0.yaw = s.yaw; h0.y = s.y;
  const p = squeeze(s, d, col, false), nx = out.x / (p || 1), nz = out.z / (p || 1), m = Math.min(p, 3 * dt);
  if (p <= m + 1e-6 && vehFits(k, s, col, 0.05)) return; // a small push and there is room to fall
  s.x = h0.x; s.z = h0.z; s.y = y0;
  if (!vehFits(k, s, col, 0.05)) { s.y = h0.y; return; } // it was no better up there
  s.x += nx * m; s.z += nz * m; if (!vehFits(k, s, col, 0.05)) { s.x = h0.x; s.z = h0.z; }
  s.vy = 0; s.air = false; vehHit.land = 0;
}

/**
 * One step of driving. Arcade: the nose turns with the handlebar and the speed, the rest of the motion follows with the grip
 * of the ground, walls push the body aside and only take the speed that goes into them.
 */
export function stepVehicle(s: VehState, i: VehInput, k: VehKind, dt: number, col: ColliderWorld): void {
  const d = VEH[k];
  vehHit.wall = vehHit.land = 0; vehHit.hop = false;
  const wet = s.y < WATER_Y - 0.25, yaw0 = s.yaw, x0 = s.x, z0 = s.z;
  s.steer = damp(s.steer, clamp(i.steer, -1, 1), 8, dt);
  let sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
  let v = -s.vx * sn - s.vz * cs, u = s.vx * cs - s.vz * sn; // along the nose, to the right
  const sp0 = Math.abs(v);
  if (!s.air) {
    const top = d.top * (s.soft ? 0.72 : 1) * (wet ? 0.2 : 1), gas = i.dead || wet ? 0 : clamp(i.gas, -1, 1);
    if (i.brake) v -= Math.sign(v) * Math.min(Math.abs(v), d.brake * dt);
    else if (gas > 0.02) {
      if (v < -0.2) v = Math.min(0, v + d.brake * dt);
      else if (v < top * gas) v = Math.min(top * gas, v + d.acc * (1.12 - 0.85 * (v / d.top) ** 2) * dt);
    } else if (gas < -0.02) {
      if (v > 0.3) v = Math.max(0, v + d.brake * 0.8 * gas * dt);
      else if (v > d.rev * gas) v = Math.max(d.rev * gas, v + d.acc * 0.7 * gas * dt);
    }
    // rolling resistance, more on soft ground, and above the top speed
    const drag = (gas ? 0 : 0.9 + Math.abs(v) * 0.16) + (Math.abs(v) > top ? 3.2 : 0) + (wet ? 6 : 0) + (i.dead ? 0.8 : 0);
    v -= Math.sign(v) * Math.min(Math.abs(v), drag * dt);
    if (Math.abs(s.slope) > 0.04) v -= s.slope * 7 * dt * (sp0 < 0.3 && !gas ? 0 : 1);
    if (!gas && Math.abs(v) < 0.12) v = 0;
    const slide = i.brake && sp0 > 4;
    const lock = lerp(0.72, 0.18, clamp(sp0 / 13, 0, 1) ** 0.7);
    s.yaw -= (v / (2 * d.axle)) * Math.tan(lock * s.steer) * (slide ? 1.5 : 1) * dt;
    u = damp(u, 0, wet ? 3 : s.soft ? 2.6 : slide ? 2.4 : 10, dt);
  }
  // back to world axes: along the new nose the speed stays, sideways only what the tyres still allow
  const ox = -sn * v + cs * u, oz = -cs * v - sn * u;
  sn = Math.sin(s.yaw); cs = Math.cos(s.yaw);
  if (s.air) { s.vx = ox; s.vz = oz; }
  else {
    const grip = 1 - Math.exp(-(s.soft ? 3.2 : i.brake && sp0 > 4 ? 3 : 14) * dt);
    s.vx = lerp(ox, -sn * v + cs * u, grip); s.vz = lerp(oz, -cs * v - sn * u, grip);
  }

  // along the ground in short steps, so that thin walls hold
  const dist = vehSpeed(s) * dt, n = Math.max(1, Math.ceil(dist / 0.3));
  for (let a = 0; a < n; a++) {
    const px = s.x, pz = s.z, pw = s.yaw;
    s.x = clamp(s.x + (s.vx * dt) / n, 2.5 - MAP_HX, MAP_HX - 2.5); s.z = clamp(s.z + (s.vz * dt) / n, 2.5 - MAP_HZ, MAP_HZ - 2.5);
    const p1 = squeeze(s, d, col, true);
    if (p1 < 1e-5) continue;
    let nx = out.x / p1, nz = out.z / p1;
    const into = -(s.vx * nx + s.vz * nz);
    if (into > 0) {
      if (into > vehHit.wall) { vehHit.wall = into; vehHit.nx = nx; vehHit.nz = nz; }
      s.vx += nx * into * 1.12; s.vz += nz * into * 1.12;
      const rub = 1 - Math.min(0.35, into * 0.03); s.vx *= rub; s.vz *= rub;
    }
    if ((squeeze(s, d, col, true) > 0.01 && squeeze(s, d, col, false) > 0.03) || Math.hypot(s.x - px, s.z - pz) > 0.95 || Math.abs(s.x) > MAP_HX - 2.4 || Math.abs(s.z) > MAP_HZ - 2.4) { s.x = px; s.z = pz; s.yaw = a ? pw : yaw0; s.vx = s.vz = 0; break; } // wedged: stay where there was room
  }

  // nobody drives into the court of a mosque
  if (holyAt(s.x, undefined, s.z, 0.8) && !holyAt(x0, undefined, z0, 0.8)) { vehHit.wall = Math.max(vehHit.wall, vehSpeed(s)); s.x = x0; s.z = z0; s.yaw = yaw0; s.vx = s.vz = 0; return; }

  // up and down
  wheels(s, d, col, sn, cs, wh);
  const sp = vehSpeed(s), g = (wh.f + wh.r) / 2, slope = (wh.f - wh.r) / (2 * d.axle), climb = g - s.y;
  if (!s.air && climb > 0.0008 && ((Math.abs(slope) > MAX_SLOPE && slope * vehForward(s) > 0) || Math.abs(tilt(s, d, col, sn, cs)) > MAX_SLOPE)) { // stairs are for people, also from the side
    vehHit.wall = Math.max(vehHit.wall, sp); s.x = x0; s.z = z0; s.yaw = yaw0; s.vx = s.vz = 0;
    return;
  }
  s.soft = col.groundSurf === 'grass' || col.groundSurf === 'dirt' || col.groundSurf === 'sand';
  if (!s.air) {
    const due = s.slope * vehForward(s) * dt; // what a steady slope explains
    if (climb > 0.045 + Math.max(0, due) && sp > 4) { s.y = g; s.vy = Math.min(2.1, 0.55 + sp * 0.11); s.air = true; vehHit.hop = true; }
    else if (climb >= -0.06 + Math.min(0, due) - sp * dt * 0.08) { s.y = g; s.vy = 0; }
    else { s.air = true; s.vy = 0; }
  }
  if (s.air) {
    s.vy = Math.max(-24, s.vy - GRAVITY * dt);
    const y0 = s.y; s.y += s.vy * dt;
    if (s.y <= g) { vehHit.land = -s.vy; s.y = g; s.vy = 0; s.air = false; }
    if (s.y < y0 && !vehFits(k, s, col, 0.05)) hang(s, d, k, dt, col, y0);
  }
  s.slope = s.air ? damp(s.slope, 0, 3, dt) : clamp(slope, -0.7, 0.7);
  if (g < WATER_Y - 0.5 && s.y < WATER_Y - 0.25) { s.vy = damp(s.vy, 0, 8, dt); s.vx = damp(s.vx, 0, 2.5, dt); s.vz = damp(s.vz, 0, 2.5, dt); }
}

// ------------------------------------------------------------------------------------------------ bodies against each other
export interface Pose { x: number; y: number; z: number; yaw: number }
/** Push of vehicle b's body on vehicle a: how far a has to move to be free. Zero length when they do not touch. */
export const push = { x: 0, z: 0, d: 0 };
export function vehTouch(ka: VehKind, a: Pose, kb: VehKind, b: Pose, slack = 0): boolean {
  push.x = push.z = push.d = 0;
  const A = VEH[ka], B = VEH[kb], dx = a.x - b.x, dz = a.z - b.z;
  if (dx * dx + dz * dz > (A.hl + B.hl + 0.1) ** 2 || Math.abs(a.y - b.y) > 1.6) return false;
  const as = Math.sin(a.yaw), ac = Math.cos(a.yaw), bs = Math.sin(b.yaw), bc = Math.cos(b.yaw), R = A.r + B.r - slack;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const x = dx + as * A.off * i - bs * B.off * j, z = dz + ac * A.off * i - bc * B.off * j, l2 = x * x + z * z;
    if (l2 >= R * R) continue;
    const l = Math.sqrt(l2) || 1e-4, e = R - l;
    if (e > push.d) { push.d = e; push.x = (x / l) * e; push.z = (z / l) * e; }
  }
  return push.d > 0;
}
/** Push of a vehicle on an upright person at (x, y, z). */
export function vehPerson(k: VehKind, s: Pose, x: number, y: number, z: number, h = STAND_H, r = RADIUS): boolean {
  push.x = push.z = push.d = 0;
  const d = VEH[k], dx = x - s.x, dz = z - s.z;
  if (dx * dx + dz * dz > (d.hl + r + 0.1) ** 2 || y > s.y + d.h - 0.25 || y + h < s.y + 0.15) return false;
  const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, hw = d.hw - 0.06, hl = d.hl - 0.06;
  const cx = clamp(lx, -hw, hw), cz = clamp(lz, -hl, hl);
  let nx = lx - cx, nz = lz - cz, l = Math.hypot(nx, nz);
  if (l >= r) return false;
  if (l > 1e-5) { push.d = r - l; nx /= l; nz /= l; }
  else if (hw - Math.abs(lx) < hl - Math.abs(lz)) { push.d = hw - Math.abs(lx) + r; nx = Math.sign(lx || 1); nz = 0; }
  else { push.d = hl - Math.abs(lz) + r; nx = 0; nz = Math.sign(lz || 1); }
  push.x = (nx * cs + nz * sn) * push.d; push.z = (-nx * sn + nz * cs) * push.d;
  return true;
}
/** Distance from a point on the ground to the bodywork. */
export function vehDist(k: VehKind, s: Pose, x: number, z: number): number {
  const d = VEH[k], sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), dx = x - s.x, dz = z - s.z;
  return Math.hypot(Math.max(0, Math.abs(dx * cs - dz * sn) - d.hw), Math.max(0, Math.abs(dx * sn + dz * cs) - d.hl));
}

/** Where seat n is in the world. */
export function seatPos(k: VehKind, s: Pose, n: number, o: { x: number; y: number; z: number }, slope = 0) {
  const e = VEH[k].seats[n], sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
  o.x = s.x + e.x * cs + e.z * sn; o.y = s.y + e.y - slope * e.z; o.z = s.z - e.x * sn + e.z * cs;
  return o;
}

/** First body panel a ray meets, or -1. The normal is left in `panelN` (world axes). */
export const panelN = { x: 0, y: 1, z: 0 };
export function rayVehicle(k: VehKind, s: Pose, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): number {
  const d = VEH[k], rx = ox - s.x, ry = oy - s.y, rz = oz - s.z;
  const t0 = clamp(-(rx * dx + (ry - 0.8) * dy + rz * dz), 0, max), mx = rx + dx * t0, my = ry - 0.8 + dy * t0, mz = rz + dz * t0;
  if (mx * mx + my * my + mz * mz > 2.6) return -1;
  const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
  const lx = rx * cs - rz * sn, lz = rx * sn + rz * cs, vx = dx * cs - dz * sn, vz = dx * sn + dz * cs;
  let best = -1, nx = 0, ny = 0, nz = 0;
  for (const b of d.panels) {
    let a = 0, e = best < 0 ? max : best, ax = -1, sg = 0;
    const slab = (o: number, v: number, lo: number, hi: number, axis: number) => {
      if (Math.abs(v) < 1e-9) return o >= lo && o <= hi;
      let p = (lo - o) / v, r = (hi - o) / v, g = -1;
      if (p > r) { const w = p; p = r; r = w; g = 1; }
      if (p > a) { a = p; ax = axis; sg = g; }
      if (r < e) e = r;
      return a <= e;
    };
    if (!slab(lx, vx, b[0], b[1], 0) || !slab(ry, dy, b[2], b[3], 1) || !slab(lz, vz, b[4], b[5], 2)) continue;
    if (best >= 0 && a >= best) continue;
    best = a; nx = ax === 0 ? sg : 0; ny = ax === 1 ? sg : 0; nz = ax === 2 ? sg : 0;
  }
  if (best >= 0) { panelN.x = nx * cs + nz * sn; panelN.y = ny; panelN.z = -nx * sn + nz * cs; }
  return best;
}

// ------------------------------------------------------------------------------------------------ passengers
/** Guns that can be handled in there. */
export const RIDE_GUNS: readonly WeaponClass[] = ['pistol', 'smg', 'ar'];
/** Which way a seat can shoot: not through the driver, and not through the back of the CNG. The driver never. */
export function canAim(k: VehKind, seat: number, vehYaw: number, yaw: number, slack = 0): boolean {
  const e = VEH[k].seats[seat];
  if (!seat || !e) return false;
  const a = Math.abs(angDelta(vehYaw, yaw)); // 0 = where the vehicle points
  if (k === 0) return a > 0.38 - slack && a < 2.5 + slack;
  return e.back ? a > 0.6 - slack : a > 0.3 - slack && a < 2.75 + slack;
}

/** Free places to step out to: the own side first, then the other side, behind and in front. */
export function exitSpot(k: VehKind, s: Pose, seat: number, col: ColliderWorld, taken: (x: number, z: number) => boolean, o: { x: number; y: number; z: number }): boolean {
  const d = VEH[k], e = VEH[k].seats[seat] ?? VEH[k].seats[0], sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), side = e.x < 0 ? -1 : e.x > 0 ? 1 : -1; // a driver gets off on the left, the kerb side
  const w = d.hw + RADIUS + 0.12, l = d.hl + RADIUS + 0.15;
  for (let c = 0; c < 14; c++) {
    let lx: number, lz: number;
    if (c < 10) { lx = (c % 2 ? -side : side) * (w + (c >= 6 ? 0.55 : 0)); lz = e.z + [0, 0.55, -0.55, 0, 0.8][c >> 1]; }
    else { lx = c % 2 ? 0.35 : -0.35; lz = c < 12 ? l : -l; }
    const x = s.x + lx * cs + lz * sn, z = s.z - lx * sn + lz * cs;
    if (Math.abs(x) > MAP_HX - 2.5 || Math.abs(z) > MAP_HZ - 2.5) continue;
    const g = col.ground(x, z, s.y + 0.55, 0.2);
    if (g < s.y - 1.2 && !(g < WATER_Y && s.y < WATER_Y + 0.4)) continue; // no stepping off a bridge
    q.x = x; q.z = z;
    if (col.resolve(q, g, STAND_H, RADIUS, 0.4) && Math.hypot(q.x - x, q.z - z) > 0.02) continue;
    if (col.ceiling(x, z, g + 1, RADIUS) < g + STAND_H) continue;
    // nothing between the seat and the place, fences included
    const mx = s.x + e.x * 0.6 * cs + e.z * sn, mz = s.z - e.x * 0.6 * sn + e.z * cs, dx = x - mx, dz = z - mz, dl = Math.hypot(dx, dz);
    if ([0.5, 0.95, 1.4].some((h) => col.raycast(mx, s.y + h, mz, dx / dl, 0, dz / dl, dl, true))) continue;
    if (taken(x, z)) continue;
    o.x = x; o.y = g; o.z = z;
    return true;
  }
  return false;
}
