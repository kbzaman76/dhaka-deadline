import type { ColliderWorld } from './colliders';
import { NADE_RADIUS } from './items';
import { holyAt, type Holy } from './map/dhaka/holy';
import { stepNade, type NadeState } from './nade';

/** Seconds until a smoke grenade opens. */
export const SMOKE_FUSE = 1.6;
/** Follows a throw to its end: would it fly into a place of worship, or go off so near that the blast reaches one? Changes `n`. */
export function holyNade(col: ColliderWorld, n: NadeState, fuse: number): Holy | null {
  const at = holyAt(n.x, n.y, n.z, NADE_RADIUS); if (at) return at; // nor from right before one: nobody may throw one back
  for (let i = Math.ceil(fuse * 60) + 4; i > 0 && !n.rest; i--) { stepNade(n, col); if (i % 3 === 0) { const h = holyAt(n.x, n.y, n.z, 0.4); if (h) return h; } }
  return holyAt(n.x, n.y, n.z, NADE_RADIUS);
}
