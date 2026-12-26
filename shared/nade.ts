import type { ColliderWorld } from './colliders';
export interface NadeState { x: number; y: number; z: number; vx: number; vy: number; vz: number; rest: boolean }
export const NADE_G = 16;
export const NADE_SPEED = 17;
/** Fixed-step (1/60 s) flight with bounces. Server and clients get the same path. Returns true when it bounced. */
export function stepNade(n: NadeState, col: ColliderWorld): boolean {
  if (n.rest) return false;
  const dt = 1 / 60;
  n.vy -= NADE_G * dt;
  const sp = Math.hypot(n.vx, n.vy, n.vz), d = sp * dt;
  if (d < 1e-5) return false;
  const ux = n.vx / sp, uy = n.vy / sp, uz = n.vz / sp;
  const h = col.raycast(n.x, n.y, n.z, ux, uy, uz, d + 0.08);
  if (!h) { n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt; return false; }
  const t = Math.max(0, h.dist - 0.08);
  n.x += ux * t; n.y += uy * t; n.z += uz * t;
  const vn = n.vx * h.nx + n.vy * h.ny + n.vz * h.nz;
  if (vn < 0) {
    const e = 1.38; // 1 + restitution
    n.vx -= e * vn * h.nx; n.vy -= e * vn * h.ny; n.vz -= e * vn * h.nz;
    n.vx *= 0.72; n.vz *= 0.72;
  }
  if (h.ny > 0.7 && Math.hypot(n.vx, n.vy, n.vz) < 1.1) { n.rest = true; n.vx = n.vy = n.vz = 0; }
  return vn < -1.5;
}
