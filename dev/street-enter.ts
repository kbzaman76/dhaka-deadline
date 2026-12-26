/** Can a player walk into every open bus and over every footbridge? Drives the real movement code. DEADLINE_MAP=city npx tsx dev/street-enter.ts */
import { getMap } from '../shared/map';
import { getCity } from '../shared/map/dhaka/city';
import { newMove, stepMove } from '../shared/physics';
const map = getMap(), col = getCity().col, P = map.city!.props;
/** Walks through the points one after the other, returns the highest point reached and whether the last one was. */
const walk = (pts: [number, number][], y: number) => { const s = newMove(pts[0][0], y, pts[0][1]); let top = -9, i = 1; for (let t = 0; t < 1500 && i < pts.length; t++) { const dx = pts[i][0] - s.x, dz = pts[i][1] - s.z; if (Math.hypot(dx, dz) < 0.3) { i++; continue; } stepMove(s, { mx: 0, mz: 1, yaw: Math.atan2(-dx, -dz), jump: false, crouch: false, sprint: false, ads: false, speedMul: 0.7 } as never, 1 / 30, col); top = Math.max(top, s.y); } return { ok: i === pts.length, i, top, y: s.y, x: s.x, z: s.z }; };
const say = (n: string, p: { x: number; z: number }, w: ReturnType<typeof walk>) => console.log(n, p.x.toFixed(0), p.z.toFixed(0), w.ok ? 'yes' : `NO, stuck on the way to point ${w.i} at ${w.x.toFixed(1)},${w.z.toFixed(1)}`, 'highest', w.top.toFixed(2));
for (const p of P) { const c = Math.cos(p.rot), s = Math.sin(p.rot), at = (x: number, z: number): [number, number] => [p.x + x * c + z * s, p.z - x * s + z * c];
  if (p.k === 'street-bus' && p.a?.[3]) { const d = Number(process.env.DOOR ?? 2.95); say('bus', p, walk([at(2.3, d), at(0.7, d), at(0, d - 0.4), at(0, -3)], p.y + 0.3)); }
  if (p.k === 'street-bridge') { const [L, , w, sa, sb, run] = p.a!, e = L / 2 - w / 2; say('bridge', p, walk([at(-e, sa * (w / 2 + run + 0.9)), at(-e, sa * (w / 2 + 0.2)), at(-e, 0), at(e, 0), at(e, sb * (w / 2 + run + 0.9))], p.y + 0.2)); }
}
