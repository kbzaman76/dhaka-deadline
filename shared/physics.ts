import { holyAt, holyOut } from './map/dhaka/holy';
import {
  CROUCH_H, GRAVITY, JUMP_V, MAP_HX, MAP_HZ, PARA_FALL, RADIUS, SPEED_ADS, SPEED_CROUCH, SPEED_JOG, SPEED_PARA,
  SPEED_SPRINT, SPEED_SWIM, STAND_H, STEP_H, SWIM_DEPTH, WATER_Y,
} from './constants';
import type { ColliderWorld } from './colliders';
import { clamp, damp } from './math';

export interface MoveState {
  x: number; y: number; z: number; // feet
  vx: number; vy: number; vz: number;
  grounded: boolean;
  crouch: boolean;
  para: boolean; // under a parachute, ends on touchdown
  swim: boolean;
}
export interface MoveInput {
  mx: number; // strafe, + is right
  mz: number; // + is forward
  yaw: number;
  jump: boolean;
  crouch: boolean;
  sprint: boolean;
  ads: boolean;
  speedMul: number;
}
export const newMove = (x = 0, y = 0, z = 0): MoveState => ({ x, y, z, vx: 0, vy: 0, vz: 0, grounded: false, crouch: false, para: false, swim: false });

const p = { x: 0, z: 0 };

/** One movement step. Shared by the local player (client) and bots (server). Returns landing speed when touching down, else 0. */
export function stepMove(s: MoveState, i: MoveInput, dt: number, col: ColliderWorld): number {
  const l = Math.hypot(i.mx, i.mz), k = l > 1 ? 1 / l : 1;
  const sn = Math.sin(i.yaw), cs = Math.cos(i.yaw);
  const mx = i.mx * k, mz = i.mz * k;
  const wx = mx * cs - mz * sn, wz = -mx * sn - mz * cs;

  // crouch / stand (needs head room to stand up)
  if (i.crouch && !s.para && !s.swim) s.crouch = true;
  else if (s.crouch && col.ceiling(s.x, s.z, s.y + CROUCH_H - 0.05, RADIUS * 0.8) > s.y + STAND_H) s.crouch = false;

  let speed = SPEED_JOG;
  if (s.para) speed = SPEED_PARA;
  else if (s.swim) speed = SPEED_SWIM;
  else if (s.crouch) speed = SPEED_CROUCH;
  else if (i.ads) speed = SPEED_ADS;
  else if (i.sprint && mz > 0.3) speed = SPEED_SPRINT;
  if (!s.para) speed *= i.speedMul;
  const acc = s.para ? 1.6 : s.grounded || s.swim ? 14 : 2.6;
  s.vx = damp(s.vx, wx * speed, acc, dt);
  s.vz = damp(s.vz, wz * speed, acc, dt);

  if (s.para) {
    s.vy = damp(s.vy, -PARA_FALL, 2, dt);
    const h = holyAt(s.x, undefined, s.z, 5);
    if (h) { // nobody comes down on a place of worship: the canopy drifts off sideways, and low down it stays in the air until it is clear
      const o = holyOut(s.x, s.z, 5.5), ex = o.x - s.x, ez = o.z - s.z, e = Math.hypot(ex, ez) || 1;
      s.vx = (ex / e) * SPEED_PARA; s.vz = (ez / e) * SPEED_PARA; if (s.y < h.y1 + 10) s.vy = 0;
    }
  }
  else if (s.swim) {
    const depth = WATER_Y - s.y;
    s.vy = damp(s.vy, (depth - SWIM_DEPTH) * 3, 6, dt);
  } else {
    s.vy = Math.max(-28, s.vy - GRAVITY * dt);
    if (i.jump && s.grounded && !s.crouch) { s.vy = JUMP_V; s.grounded = false; }
  }

  const h = s.crouch ? CROUCH_H : STAND_H;
  const py = s.y;
  let landing = 0;

  // horizontal, in short sub-steps so thin walls hold
  const dist = Math.hypot(s.vx, s.vz) * dt, n = Math.max(1, Math.ceil(dist / 0.25));
  const ox = s.x, oz = s.z;
  p.x = s.x; p.z = s.z;
  for (let q = 0; q < n; q++) {
    p.x += (s.vx * dt) / n; p.z += (s.vz * dt) / n;
    col.resolve(p, s.y, h, RADIUS, s.grounded || s.swim ? STEP_H : 0.25);
  }
  p.x = clamp(p.x, -MAP_HX + 2, MAP_HX - 2);
  p.z = clamp(p.z, -MAP_HZ + 2, MAP_HZ - 2);
  // steep natural slopes push back
  if (s.grounded && !s.para) {
    const rise = col.terrain.height(p.x, p.z) - col.terrain.height(ox, oz), run = Math.hypot(p.x - ox, p.z - oz);
    if (run > 1e-4 && rise / run > 1.25 && Math.abs(col.terrain.height(ox, oz) - s.y) < 0.2) { p.x = ox + (p.x - ox) * 0.25; p.z = oz + (p.z - oz) * 0.25; }
  }
  if (dt > 0) {
    // slide along walls instead of storing speed into them
    const rx = (p.x - ox) / dt, rz = (p.z - oz) / dt;
    if (Math.hypot(rx, rz) < Math.hypot(s.vx, s.vz) * 0.98) { s.vx = rx; s.vz = rz; }
  }
  s.x = p.x; s.z = p.z;

  // vertical
  let ny = s.y + s.vy * dt;
  if (s.vy > 0) {
    const c = col.ceiling(s.x, s.z, s.y + h - 0.1, RADIUS * 0.7);
    if (ny + h > c - 0.01) { ny = Math.max(s.y, c - h - 0.01); s.vy = 0; } // a hair of air: a head that touches counts as inside, and is thrown out sideways
  }
  const reach = Math.max(py, ny) + (s.grounded ? STEP_H : 0.3);
  let g = col.ground(s.x, s.z, reach);
  if (g > s.y + 1e-4 && g > ny && col.ceiling(s.x, s.z, s.y + h - 0.1, RADIUS) < g + h) {
    // no step up where the head would not fit: the next step would find the body inside a roof and throw it out sideways
    s.x = ox; s.z = oz; s.vx = s.vz = 0;
    g = col.ground(ox, oz, reach);
  }
  const wasG = s.grounded;
  if (s.swim || (g < WATER_Y - SWIM_DEPTH && ny < WATER_Y - SWIM_DEPTH + 0.1)) {
    if (s.para) landing = -s.vy;
    s.para = false;
    s.swim = g < WATER_Y - SWIM_DEPTH + 0.05;
    s.grounded = !s.swim;
    s.y = Math.max(ny, g);
    if (s.swim) s.y = Math.min(s.y, WATER_Y - SWIM_DEPTH + 0.35);
    s.crouch = false;
    return landing;
  }
  if (s.vy <= 0 && (ny <= g || (wasG && ny - g < 0.45))) {
    if (!wasG) landing = Math.max(0.1, -s.vy);
    s.y = g; s.vy = 0; s.grounded = true; s.para = false;
  } else {
    s.y = Math.max(ny, g); s.grounded = false; // a jump up a slope rides along it: feet inside a ramp would get the body thrown out sideways
  }
  return landing;
}

export const bodyHeight = (crouch: boolean) => (crouch ? CROUCH_H : STAND_H);

/**
 * Ray against one standing/crouching body at feet (x,y,z).
 * Returns distance or -1. zone: 2 head, 1 torso, 0 legs.
 */
export const bodyHit = { zone: 1 };
export function rayBody(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, x: number, y: number, z: number, crouch: boolean): number {
  const h = bodyHeight(crouch);
  const rx = ox - x, rz = oz - z;
  // quick reject: closest approach on the ground plane
  const A = dx * dx + dz * dz;
  if (A > 1e-9) {
    const t = -(rx * dx + rz * dz) / A;
    const cx = rx + dx * t, cz = rz + dz * t;
    if (cx * cx + cz * cz > 0.2) return -1;
    if (t < -1 || t > max + 1) return -1;
  }
  // head sphere
  const hr = 0.19, ry = oy - (y + h - 0.17);
  const b = rx * dx + ry * dy + rz * dz, c = rx * rx + ry * ry + rz * rz - hr * hr, D = b * b - c;
  let best = -1;
  if (D >= 0) { const t = -b - Math.sqrt(D); if (t >= 0 && t <= max) { best = t; bodyHit.zone = 2; } }
  // body cylinder
  const R = 0.36, y0 = y, y1 = y + h - 0.32;
  if (A > 1e-9) {
    const B = rx * dx + rz * dz, C = rx * rx + rz * rz - R * R, D2 = B * B - A * C;
    if (D2 >= 0) {
      const t = Math.max(0, (-B - Math.sqrt(D2)) / A), hy = oy + dy * t;
      if (t <= max && hy >= y0 && hy <= y1 && (best < 0 || t < best)) { best = t; bodyHit.zone = hy < y + h * 0.42 ? 0 : 1; }
      else if (dy < 0 && hy > y1) {
        const tt = (y1 - oy) / dy, qx = rx + dx * tt, qz = rz + dz * tt;
        if (tt >= 0 && tt <= max && qx * qx + qz * qz < R * R && (best < 0 || tt < best)) { best = tt; bodyHit.zone = 1; }
      }
    }
  }
  return best;
}
