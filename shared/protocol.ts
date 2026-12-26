/** Wire format. Text frames are JSON (rare, reliable things); binary frames are inputs, shots and snapshots. */
import type { AmmoType, LootKind, WeaponId } from './items';
import { TAU, mulberry32 } from './math';

export type C2S =
  | { t: 'hello'; v: number; sid?: string; ticket?: string; room?: string; open?: 1; name?: string; me?: string } // room: a code or 'new'; open: open it here if no server knows it; me: a random number of this browser, to count people
  | { t: 'name'; name: string } // for the friends in the room, before he has landed
  | { t: 'spawn'; area: string | null; name: string; skin: number }
  | { t: 'buy'; id: string }
  | { t: 'pick'; id: number }
  | { t: 'open'; id: number }
  | { t: 'booth'; id: number } // hand on the plate of a time booth
  | { t: 'equip'; s: 0 | 1 | 2 }
  | { t: 'reload' }
  | { t: 'use'; k: 'med' | 'adren' }
  | { t: 'nade'; k: 'frag' | 'smoke'; v: [number, number, number] }
  | { t: 'ping'; c: number; r?: number; s?: number } // r = last round trip in ms, s = `now` of the newest picture he has: the server sees what is still on the way
  | { t: 'ride'; v: number; s: number } // get into vehicle v; s = seat, -1 any
  | { t: 'seat'; s: number }
  | { t: 'leave' }
  | { t: 'quit' };

export type WhoRow = [id: number, name: string, skin: number];
export type ItemRow = [id: number, kind: LootKind, x: number, y: number, z: number, amount: number];
export type DropRow = [id: number, x: number, y: number, z: number, t0: number, opened: 0 | 1];
export type RiftRow = [x: number, y: number, z: number, opensAt: number, closesAt: number];
export interface InvMsg {
  t: 'inv';
  guns: ([w: WeaponId, mag: number] | null)[];
  active: 0 | 1 | 2;
  ammo: Record<AmmoType, number>;
  med: number; frag: number; smoke: number; adren: number;
  vest: number; helmet: boolean;
  reload: number; // world time the reload ends, 0 = none
  heal: number;
  adrenUntil: number; pulseUntil: number; protectUntil: number;
  booth: number; // the time booth his hand is on, 0 = none
  booths: [id: number, got: number][]; // seconds each booth has given him in this life
}
/** 'car' run over, 'blast' exploding vehicle, 'train' the metro */
export type KillWith = WeaponId | 'frag' | 'time' | 'car' | 'blast' | 'train';
export type DeathReason = 'shot' | 'nade' | 'time' | 'self' | 'car' | 'blast' | 'train';
/** away: not open on this server; code: no such code; wait: too many wrong ones from this address; full: 40 inside; busy: no room for another room */
export type NoRoom = 'away' | 'code' | 'wait' | 'full' | 'busy';
/** What became of a player while he was away. */
export interface Fell { killer: string | null; w: KillWith; lived: number; kills: number }
export type S2C =
  | { t: 'welcome'; v: number; id: number; sid: string; world: string; now: number; who: WhoRow[]; items: string; drops: DropRow[]; rift: RiftRow | null; resumed: boolean; maxAge: number; fell?: Fell; room?: string; many?: 1 } // many: other servers may have the same room
  | { t: 'who'; p: WhoRow }
  | { t: 'left'; id: number }
  | { t: 'spawned'; id: number; x: number; y: number; z: number; yaw: number }
  | InvMsg
  | { t: 'hurt'; x: number; z: number; d: number; by: number } // d = seconds lost
  | { t: 'hit'; id: number; d: number; z: 0 | 1 | 2; a: 0 | 1; k: 0 | 1 } // d = seconds won
  | { t: 'kill'; k: number; kn: string | null; v: number; vn: string; w: KillWith; h: 0 | 1; s: number; p: [number, number, number] }
  | { t: 'dead'; by: number; killer: string | null; w: KillWith; h: 0 | 1; lost: number; lived: number; kills: number; best: number; r: DeathReason }
  | { t: 'item+'; i: ItemRow[] }
  | { t: 'item-'; id: number; by: number }
  | { t: 'got'; k: LootKind; n: number }
  | { t: 'bought'; id: string; cost: number }
  | { t: 'no'; why: 'time' | 'full' | 'rich' | 'used' | 'far' | 'state' | 'seat' | 'block' | 'holy' }
  | { t: 'nade'; id: number; k: 'frag' | 'smoke'; p: [number, number, number]; v: [number, number, number]; by: number }
  | { t: 'boom'; id: number; k: 'frag' | 'smoke'; p: [number, number, number] }
  | { t: 'drop'; d: DropRow }
  | { t: 'dropOpen'; id: number }
  | { t: 'dropGone'; id: number }
  | { t: 'rift'; r: RiftRow | null }
  | { t: 'board'; top: [id: number, time: number, kills: number][]; alive: number; king: number; rank: number; kills: number }
  | { t: 'smokes'; s: [x: number, y: number, z: number, left: number][] }
  | { t: 'fix'; x: number; y: number; z: number }
  | { t: 'ride'; v: number; s: number; p: [x: number, y: number, z: number, yaw: number]; sp: number } // your seat; v = 0: on foot at p
  | { t: 'vfix'; p: [x: number, y: number, z: number, yaw: number] } // driver: back to here
  | { t: 'bump'; x: number; y: number; z: number } // speed added to your body, or to the vehicle you drive
  | { t: 'vboom'; v: number; p: [number, number, number] }
  | { t: 'flee'; v: number; y: number; p: number[] } // a computer driver runs away along these x, z pairs
  | { t: 'pong'; c: number; now: number }
  | { t: 'ticket'; k: string }
  | { t: 'mates'; who: [name: string, fighting: 0 | 1][] } // everybody else in the room
  | { t: 'noroom'; why: NoRoom }
  | { t: 'idle' }
  | { t: 'old' }; // page and server are different builds: reload

/** Reload and heal together, which never happens by itself, mean: his hand is on a time booth. */
export const F = {
  ground: 1, crouch: 2, sprint: 4, ads: 8, swim: 16, para: 32, reload: 64, heal: 128,
  vestShift: 8, // 2 bits
  helmet: 1024, safe: 2048, adren: 4096,
  backShift: 13, // 3 bits
};
/** Vehicle bits in a snapshot. */
export const VF = { kind: 1, civ: 2, horn: 4, burn: 8, wreck: 16, gone: 32, wet: 64, brake: 128 };
/** Bits a driver sends. */
export const DRV = { gas: 1, brake: 2, horn: 4, air: 8, back: 16 };
const Q = 40, QY = 128; // steps per metre: 2.5 cm on x and z (+-819 m), under 1 cm on y
const q16 = (v: number) => Math.max(-32767, Math.min(32767, Math.round(v * Q))), qy = (v: number) => Math.max(-32767, Math.min(32767, Math.round(v * QY)));
const packYaw = (y: number) => Math.round((((y % TAU) + TAU) % TAU) / TAU * 65535) & 0xffff;
const unYaw = (v: number) => (v / 65535) * TAU;
const i8 = (v: number) => Math.max(-127, Math.min(127, Math.round(v)));

// ------------------------------------------------------------------ client -> server
export const MSG_INPUT = 1, MSG_SHOT = 2, MSG_SNAP = 3, MSG_DRIVE = 4;
export interface InputMsg { seq: number; x: number; y: number; z: number; yaw: number; pitch: number; flags: number }
export function encodeInput(m: InputMsg): Uint8Array {
  const b = new Uint8Array(15), d = new DataView(b.buffer);
  b[0] = MSG_INPUT; d.setUint16(1, m.seq & 0xffff, true);
  d.setInt16(3, q16(m.x), true); d.setInt16(5, qy(m.y), true); d.setInt16(7, q16(m.z), true);
  d.setUint16(9, packYaw(m.yaw), true); d.setInt16(11, Math.round(m.pitch * 10000), true); d.setUint16(13, m.flags, true);
  return b;
}
export function decodeInput(b: Uint8Array): InputMsg | null {
  if (b.length !== 15) return null;
  const d = new DataView(b.buffer, b.byteOffset, b.length);
  return { seq: d.getUint16(1, true), x: d.getInt16(3, true) / Q, y: d.getInt16(5, true) / QY, z: d.getInt16(7, true) / Q, yaw: unYaw(d.getUint16(9, true)), pitch: d.getInt16(11, true) / 10000, flags: d.getUint16(13, true) };
}
export interface ShotMsg { seq: number; w: WeaponId; time: number; ox: number; oy: number; oz: number; dx: number; dy: number; dz: number }
export function encodeShot(m: ShotMsg): Uint8Array {
  const b = new Uint8Array(20), d = new DataView(b.buffer);
  b[0] = MSG_SHOT; b[1] = m.w; d.setUint16(2, m.seq & 0xffff, true); d.setUint32(4, Math.max(0, Math.round(m.time * 1000)), true);
  d.setInt16(8, q16(m.ox), true); d.setInt16(10, qy(m.oy), true); d.setInt16(12, q16(m.oz), true);
  d.setInt16(14, Math.round(m.dx * 32767), true); d.setInt16(16, Math.round(m.dy * 32767), true); d.setInt16(18, Math.round(m.dz * 32767), true);
  return b;
}
export function decodeShot(b: Uint8Array): ShotMsg | null {
  if (b.length !== 20) return null;
  const d = new DataView(b.buffer, b.byteOffset, b.length);
  const dx = d.getInt16(14, true) / 32767, dy = d.getInt16(16, true) / 32767, dz = d.getInt16(18, true) / 32767, l = Math.hypot(dx, dy, dz);
  const time = d.getUint32(4, true) / 1000;
  if (!(l > 0.9 && l < 1.1) ) return null;
  return { w: b[1] as WeaponId, seq: d.getUint16(2, true), time, ox: d.getInt16(8, true) / Q, oy: d.getInt16(10, true) / QY, oz: d.getInt16(12, true) / Q, dx: dx / l, dy: dy / l, dz: dz / l };
}

/** The driver tells where his vehicle is, like a walker does for his feet. */
export interface DriveMsg { v: number; seq: number; x: number; y: number; z: number; yaw: number; speed: number; steer: number; flags: number }
export function encodeDrive(m: DriveMsg): Uint8Array {
  const b = new Uint8Array(15), d = new DataView(b.buffer);
  b[0] = MSG_DRIVE; b[1] = m.v; d.setUint16(2, m.seq & 0xffff, true);
  d.setInt16(4, q16(m.x), true); d.setInt16(6, qy(m.y), true); d.setInt16(8, q16(m.z), true); d.setUint16(10, packYaw(m.yaw), true);
  d.setInt8(12, i8(m.speed * 8)); d.setInt8(13, i8(m.steer * 127)); b[14] = m.flags;
  return b;
}
export function decodeDrive(b: Uint8Array): DriveMsg | null {
  if (b.length !== 15) return null;
  const d = new DataView(b.buffer, b.byteOffset, b.length);
  return { v: b[1], seq: d.getUint16(2, true), x: d.getInt16(4, true) / Q, y: d.getInt16(6, true) / QY, z: d.getInt16(8, true) / Q, yaw: unYaw(d.getUint16(10, true)), speed: d.getInt8(12) / 8, steer: d.getInt8(13) / 127, flags: b[14] };
}

// ------------------------------------------------------------------ server -> client
/** seats: fighter ids, 0 = free. hp 0..1, speed along the nose, age: seconds since a human driver was exactly here, by his own even clock. */
export interface SnapVeh { age: number; id: number; flags: number; hp: number; x: number; y: number; z: number; yaw: number; speed: number; steer: number; seats: [number, number, number, number] }
export interface SnapEnt { id: number; w: WeaponId; flags: number; x: number; y: number; z: number; yaw: number; pitch: number; time: number }
export interface SnapShot { by: number; w: WeaponId; extra: boolean; kind: 0 | 1 | 2; x: number; y: number; z: number }
export interface Snapshot { now: number; armor: number; time: number; ents: SnapEnt[]; shots: SnapShot[]; vehs: SnapVeh[] }

const buf = new Uint8Array(4096), dv = new DataView(buf.buffer);
export class SnapWriter {
  private o = 0; private n = 0; private ns = 0; private nv = 0;
  begin(now: number, armor: number, time: number) {
    buf[0] = MSG_SNAP; dv.setFloat64(1, now, true); buf[9] = Math.max(0, Math.min(255, Math.ceil(armor))); dv.setFloat32(10, time, true);
    this.o = 17; this.n = 0; this.ns = 0; this.nv = 0;
  }
  ent(id: number, w: number, flags: number, x: number, y: number, z: number, yaw: number, pitch: number, time: number) {
    if (this.n >= 200) return;
    const o = this.o;
    buf[o] = id; buf[o + 1] = w; dv.setUint16(o + 2, flags, true);
    dv.setInt16(o + 4, q16(x), true); dv.setInt16(o + 6, qy(y), true); dv.setInt16(o + 8, q16(z), true);
    dv.setUint16(o + 10, packYaw(yaw), true); dv.setInt8(o + 12, Math.round(Math.max(-1.55, Math.min(1.55, pitch)) * 80)); dv.setUint16(o + 13, Math.max(0, Math.min(65535, Math.round(time))), true);
    this.o += 15; this.n++;
  }
  shot(by: number, w: number, extra: boolean, kind: number, x: number, y: number, z: number) {
    if (this.ns >= 60) return;
    const o = this.o;
    buf[o] = by; buf[o + 1] = w | (extra ? 8 : 0) | (kind << 4);
    dv.setInt16(o + 2, q16(x), true); dv.setInt16(o + 4, qy(y), true); dv.setInt16(o + 6, q16(z), true);
    this.o += 8; this.ns++;
  }
  /** After the shots. */
  veh(id: number, flags: number, hp: number, x: number, y: number, z: number, yaw: number, speed: number, steer: number, seats: readonly ({ id: number } | null)[], age = 0) {
    if (this.nv >= 60) return;
    const o = this.o;
    buf[o] = id; buf[o + 1] = flags; buf[o + 2] = Math.max(0, Math.min(255, Math.ceil(hp * 255)));
    dv.setInt16(o + 3, q16(x), true); dv.setInt16(o + 5, qy(y), true); dv.setInt16(o + 7, q16(z), true); dv.setUint16(o + 9, packYaw(yaw), true);
    dv.setInt8(o + 11, i8(speed * 8)); dv.setInt8(o + 12, i8(steer * 127));
    for (let i = 0; i < 4; i++) buf[o + 13 + i] = seats[i]?.id ?? 0;
    dv.setInt8(o + 17, i8(age * 200));
    this.o += 18; this.nv++;
  }
  end(): Uint8Array { buf[14] = this.n; buf[15] = this.ns; buf[16] = this.nv; return buf.slice(0, this.o); }
}
const KINDS = Object.keys({ w1: 1, w2: 1, w3: 1, w4: 1, w5: 1, w6: 1, w7: 1, ammo: 1, med: 1, vest1: 1, vest2: 1, vest3: 1, helmet: 1, frag: 1, smoke: 1, adren: 1, time: 1 } satisfies Record<LootKind, 1>) as LootKind[];
/** Everything that lies on the ground, for the welcome: a city has 800 things, and as plain rows they took a weak phone six seconds. */
export function packItems(list: Iterable<{ id: number; kind: LootKind; x: number; y: number; z: number; amount: number }>): string {
  let s = '', last = 0;
  const one = (v: number) => { s += String.fromCharCode(v & 255); }, two = (v: number) => { one(v); one(v >> 8); }, any = (v: number) => { for (; v > 127; v = Math.floor(v / 128)) one((v & 127) | 128); one(v); };
  for (const i of list) { const d = i.id - last; last = i.id; any(d < 0 ? -d * 2 - 1 : d * 2); one(KINDS.indexOf(i.kind)); two(q16(i.x)); two(qy(i.y)); two(q16(i.z)); any(Math.max(0, Math.round(i.amount))); }
  return btoa(s);
}
export function unpackItems(t: string): ItemRow[] {
  const s = atob(t), out: ItemRow[] = []; let o = 0, last = 0;
  const one = () => s.charCodeAt(o++), two = () => ((one() | (one() << 8)) << 16) >> 16, any = () => { let v = 0, k = 1, b; do { b = one(); v += (b & 127) * k; k *= 128; } while (b > 127); return v; };
  while (o < s.length) { const d = any(); last += d % 2 ? -(d + 1) / 2 : d / 2; out.push([last, KINDS[one()], two() / Q, two() / QY, two() / Q, any()]); }
  return out;
}
export function decodeSnap(b: Uint8Array): Snapshot {
  const d = new DataView(b.buffer, b.byteOffset, b.length), n = b[14], ns = b[15], nv = b[16];
  const s: Snapshot = { now: d.getFloat64(1, true), armor: b[9], time: d.getFloat32(10, true), ents: [], shots: [], vehs: [] };
  let o = 17;
  for (let i = 0; i < n; i++, o += 15)
    s.ents.push({ id: b[o], w: b[o + 1] as WeaponId, flags: d.getUint16(o + 2, true), x: d.getInt16(o + 4, true) / Q, y: d.getInt16(o + 6, true) / QY, z: d.getInt16(o + 8, true) / Q, yaw: unYaw(d.getUint16(o + 10, true)), pitch: d.getInt8(o + 12) / 80, time: d.getUint16(o + 13, true) });
  for (let i = 0; i < ns; i++, o += 8)
    s.shots.push({ by: b[o], w: (b[o + 1] & 7) as WeaponId, extra: !!(b[o + 1] & 8), kind: ((b[o + 1] >> 4) & 3) as 0 | 1 | 2, x: d.getInt16(o + 2, true) / Q, y: d.getInt16(o + 4, true) / QY, z: d.getInt16(o + 6, true) / Q });
  for (let i = 0; i < nv; i++, o += 18)
    s.vehs.push({ age: d.getInt8(o + 17) / 200, id: b[o], flags: b[o + 1], hp: b[o + 2] / 255, x: d.getInt16(o + 3, true) / Q, y: d.getInt16(o + 5, true) / QY, z: d.getInt16(o + 7, true) / Q, yaw: unYaw(d.getUint16(o + 9, true)), speed: d.getInt8(o + 11) / 8, steer: d.getInt8(o + 12) / 127, seats: [b[o + 13], b[o + 14], b[o + 15], b[o + 16]] });
  return s;
}

/** Bend a unit direction by a random cone. Both sides run this with the same seed for shotgun pellets. */
export function spreadDir(dx: number, dy: number, dz: number, cone: number, r1: number, r2: number, out: number[]) {
  const a = r1 * TAU, m = Math.sqrt(r2) * cone;
  // any two axes perpendicular to the direction
  const l = Math.hypot(dx, dz) || 1e-6, rx = dz / l, rz = -dx / l;
  const ux = dy * rz, uy = dz * rx - dx * rz, uz = -dy * rx; // d x r
  const c = Math.cos(a) * m, s = Math.sin(a) * m;
  const x = dx + rx * c + ux * s, y = dy + uy * s, z = dz + rz * c + uz * s;
  const n = Math.hypot(x, y, z);
  out[0] = x / n; out[1] = y / n; out[2] = z / n;
}
export function pelletDirs(dx: number, dy: number, dz: number, cone: number, count: number, seed: number): number[][] {
  const r = mulberry32(seed * 7919 + 13), res: number[][] = [];
  for (let i = 0; i < count; i++) { const o = [0, 0, 0]; spreadDir(dx, dy, dz, cone, r(), i === 0 ? 0 : r(), o); res.push(o); }
  return res;
}
