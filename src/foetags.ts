/** The small mark beside the head of somebody else: a bar and a tiny clock with the time he has left. Decides who gets one and where it stands on the screen. */
import * as THREE from 'three';
import { F } from '../shared/protocol';
import { SMOKE_RADIUS } from '../shared/items';
import type { FoeTag } from './contracts';
import { view } from './ui/viewport';

/** What the marks need to know about a body. */
export interface TagBody { id: number; name: string; x: number; y: number; z: number; flags: number; time: number; dist: number; seen: number; ch: unknown }
type Clear = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean;
interface Mind { aim: number; hit: number; look: number; free: boolean; on: boolean }

/** So close everybody gets a mark; further away only who is aimed at or has just been hit. Never more than MOST at once. */
const NEAR = 13, REACH = 160, MOST = 4, AIM_HOLD = 0.45, HIT_HOLD = 2.5;
const at = new THREE.Vector3();

export class FoeTags {
  /** The marks of this frame; objects are reused. */
  readonly list: FoeTag[] = [];
  private readonly pool: FoeTag[] = Array.from({ length: MOST }, () => ({ id: 0, name: '', sec: 0, x: 0, y: 0 }));
  private readonly minds = new Map<number, Mind>();
  private readonly found: { b: TagBody; rank: number }[] = [];
  private smokes: { x: number; y: number; z: number; until: number }[] = [];

  reset() { this.minds.clear(); this.smokes.length = this.list.length = 0; }
  drop(id: number) { this.minds.delete(id); }
  hit(id: number, now: number) { this.mind(id).hit = now; }
  smoke(x: number, y: number, z: number, until: number) { this.smokes.push({ x, y, z, until }); }
  private mind(id: number) { let m = this.minds.get(id); if (!m) this.minds.set(id, m = { aim: -9, hit: -9, look: 0, free: false, on: false }); return m; }

  /** Smoke between two points, by the rule of the server. */
  smoky(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = dx * dx + dy * dy + dz * dz || 1;
    for (const s of this.smokes) {
      const t = Math.min(1, Math.max(0, ((s.x - ax) * dx + (s.y + 1.2 - ay) * dy + (s.z - az) * dz) / l));
      if ((ax + dx * t - s.x) ** 2 + (ay + dy * t - s.y - 1.2) ** 2 + (az + dz * t - s.z) ** 2 < (SMOKE_RADIUS * 0.85) ** 2) return true;
    }
    return false;
  }

  /** `aimed` is under the crosshair; `skip` says who sits in the same car as me. */
  update(dt: number, now: number, cam: THREE.PerspectiveCamera, bodies: Iterable<TagBody>, aimed: number, skip: (id: number) => boolean, clear: Clear) {
    const o = cam.position, L = this.list, C = this.found; L.length = C.length = 0;
    for (let i = this.smokes.length - 1; i >= 0; i--) if (this.smokes[i].until < now) this.smokes.splice(i, 1);
    for (const b of bodies) {
      if (!b.ch || b.dist > REACH || now - b.seen > 1 || b.flags & F.para) continue;
      const m = this.mind(b.id); if (b.id === aimed) m.aim = now;
      const isAim = now - m.aim < AIM_HOLD, isHit = now - m.hit < HIT_HOLD, near = b.dist < (m.on ? NEAR + 2 : NEAR); m.on = false;
      if (!(isAim || isHit || near) || skip(b.id)) continue;
      const head = b.y + (b.flags & F.crouch ? 1.2 : 1.68);
      if ((m.look -= dt) <= 0) { m.look = 0.12; m.free = (clear(o.x, o.y, o.z, b.x, head, b.z) || clear(o.x, o.y, o.z, b.x, head - 0.55, b.z)) && !this.smoky(o.x, o.y, o.z, b.x, head, b.z); }
      if (!m.free) continue;
      m.on = true; C.push({ b, rank: isAim ? -2000 + b.dist : isHit ? -1000 + b.dist : b.dist });
    }
    if (C.length > 1) C.sort((p, q) => p.rank - q.rank);
    const px = view.h / (2 * Math.tan((cam.fov * Math.PI) / 360));
    for (const { b, rank } of C) {
      if (L.length === MOST) break;
      at.set(b.x, b.y + (b.flags & F.crouch ? 1.2 : 1.68), b.z).applyMatrix4(cam.matrixWorldInverse); const deep = -at.z; if (deep < 0.5) continue;
      const x = view.w / 2 + (at.x / deep) * px, y = view.h / 2 - (at.y / deep) * px; if (x < 0 || x > view.w || y < 0 || y > view.h) continue;
      const t = this.pool[L.length]; t.id = b.id; t.name = rank < -1500 ? b.name : ''; t.sec = b.time; t.x = x + (0.16 * px) / deep; t.y = y; L.push(t);
    }
  }
}
