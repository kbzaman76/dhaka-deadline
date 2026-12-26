import type { K } from '../structures/kit';
import { HOLY, holyAt } from './holy';
import { BED, DECK_Y, METRO_LEN, RAIL_Y, metroAt } from './train-path';

/** An upright box in which no bot stands, walks, lands or is sent: prayer halls, the Shaheed Minar platform, memorials. People may walk there. */
export interface Quiet { x: number; z: number; hx: number; hz: number; rot: number; y0: number; y1: number; /** Metro track: may be crossed when there is no other way, but nobody is sent there. */ rail?: boolean }

/** Filled while getCity() builds the landmarks. Read by server/ai/nav.ts and by whoever places loot, drops or rifts. */
export const QUIET: Quiet[] = [];

/**
 * "No bots here." Call it inside LandmarkDef.build() with the same numbers as k.box: centre x,z and full sizes in the local frame,
 * from height y up to y + h (left out: the whole height). Example: quiet(k, 0, 0, 16, 9);
 */
export function quiet(k: K, x: number, z: number, sx: number, sz: number, y = -3, h = 80) {
  QUIET.push({ x: k.wx(x, z), z: k.wz(x, z), hx: sx / 2, hz: sz / 2, rot: k.rot, y0: k.oy + y - 0.05, y1: k.oy + y + h });
}

let railed = false;
/** The bed of the metro viaduct, where a train comes by every half minute. Bots keep to the platforms and only cross it when nothing else leads out. Added once, by the nav build. */
export function quietTracks() {
  if (railed) return;
  railed = true;
  for (const h of HOLY) QUIET.push({ x: h.x, z: h.z, hx: h.hx, hz: h.hz, rot: h.rot, y0: h.y0, y1: h.y1 }); // and no bot has any business in a place of worship
  const n = Math.ceil(METRO_LEN / 10);
  for (let i = 0; i < n; i++) {
    const a = metroAt((i / n) * METRO_LEN), ax = a.x, az = a.z, b = metroAt(((i + 1) / n) * METRO_LEN), dx = b.x - ax, dz = b.z - az, l = Math.hypot(dx, dz);
    QUIET.push({ x: ax + dx / 2, z: az + dz / 2, hx: l / 2 + 0.3, hz: BED + 0.2, rot: Math.atan2(-dz, dx), y0: DECK_Y - 0.4, y1: RAIL_Y + 0.8, rail: true });
  }
}

/** Is this point (at any height when y is left out) inside, or within `pad` metres of, a quiet place? */
export function isQuiet(x: number, z: number, y?: number, pad = 0): boolean {
  if (holyAt(x, y, z, pad)) return true;
  for (const q of QUIET) {
    if (y !== undefined && (y < q.y0 - pad || y > q.y1)) continue;
    const c = Math.cos(q.rot), s = Math.sin(q.rot), dx = x - q.x, dz = z - q.z;
    if (Math.abs(dx * c - dz * s) <= q.hx + pad && Math.abs(dx * s + dz * c) <= q.hz + pad) return true;
  }
  return false;
}
