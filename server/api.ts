/** What bot brains may see and do. Implemented by server/world.ts. */
import type { AmmoType, LootKind, WeaponId } from '../shared/items';
import type { Booth } from '../shared/booths';
import type { GameMap } from '../shared/map';
import type { MoveInput, MoveState } from '../shared/physics';
import type { VehKind, VehState } from '../shared/vehicle';

export interface Gun { w: WeaponId; mag: number }
export interface Fighter {
  id: number;
  name: string;
  skin: number;
  bot: boolean;
  alive: boolean;
  m: MoveState; // position, velocity, crouch, para, swim
  yaw: number;
  pitch: number;
  input: MoveInput; // bots: write this every update; the world runs stepMove with it
  ads: boolean;
  armor: number;
  vest: number; // 0..3
  helmet: boolean;
  time: number; // life clock, seconds. The only life: bullets take from it, at 0 he dies
  kills: number;
  guns: [Gun | null, Gun | null, Gun | null]; // two primaries, one sidearm
  active: 0 | 1 | 2;
  ammo: Record<AmmoType, number>;
  med: number; frag: number; smoke: number; adren: number;
  nextShot: number; // world time when the gun may fire again
  reloadEnd: number; // 0 = not reloading
  healEnd: number; // 0 = not healing
  adrenUntil: number;
  protectUntil: number;
  booth: number; // time booth his hand is on, 0 = none
  booths: Map<number, number>; // seconds each booth has given him in this life
  hurtAt: number; // last time it took damage
  hurtBy: number; // fighter id, 0 none
  bornAt: number;
  /** Vehicle he sits in (0 = on foot) and the seat, 0 = driver. His body follows the seat; `input` is not used then. */
  ride: number;
  seat: number;
}
/** A three-wheeler as bots see it. `s` is read-only for them. */
export interface RideInfo { readonly id: number; readonly k: VehKind; readonly s: VehState; hp: number; readonly seats: readonly (Fighter | null)[] }
export interface RideWorld {
  /** Closest vehicle with a free handlebar whose body is within `reach` metres, traffic included (its driver leaves when it is taken). */
  nearest(f: Fighter, reach: number): RideInfo | null;
  /** Get in: must stand within RIDE_RANGE, the vehicle slower than BOARD_SPEED. seat 0 drives. */
  board(f: Fighter, id: number, seat?: number): boolean;
  leave(f: Fighter): boolean;
  /** Driver only: go to a place along the roads. The fleet steers until the bot leaves or calls this again. False when there is no way. */
  driveTo(f: Fighter, x: number, z: number): boolean;
}
export interface Item { id: number; kind: LootKind; x: number; y: number; z: number; amount: number }
export interface Drop { id: number; x: number; y: number; z: number; t0: number; landed: boolean; opened: boolean }
export interface Rift { x: number; y: number; z: number; opensAt: number; closesAt: number }
export interface Noise { x: number; z: number; t: number; by: number; loud: number } // loud = metres it carries

export interface BotWorld {
  readonly now: number; // seconds, monotonic
  readonly map: GameMap;
  readonly fighters: Map<number, Fighter>;
  /** Time booths of the map. */
  readonly booths: readonly Booth[];
  /** Hand on the plate: works within BOOTH_REACH, under BOOTH_BELOW seconds, BOOTH_GIVES once per booth and life. Stand still until booth is 0 again. */
  touch(f: Fighter, id: number): boolean;
  readonly items: Map<number, Item>;
  readonly drops: Map<number, Drop>;
  readonly smokes: { x: number; y: number; z: number; until: number }[];
  readonly rift: Rift | null; // current or upcoming
  readonly noises: Noise[]; // last ~3 s, newest last
  readonly king: number; // id of the richest fighter
  /** Line of sight eye to chest or head, smoke aware. Costs a raycast. */
  sees(a: Fighter, b: Fighter): boolean;
  /** Fires the active gun along a unit direction (spread is added by the world for bots). False when it could not. */
  fire(f: Fighter, dx: number, dy: number, dz: number): boolean;
  reload(f: Fighter): boolean;
  equip(f: Fighter, slot: 0 | 1 | 2): boolean;
  use(f: Fighter, what: 'med' | 'adren'): boolean;
  throwNade(f: Fighter, kind: 'frag' | 'smoke', vx: number, vy: number, vz: number): boolean;
  pick(f: Fighter, itemId: number): boolean; // must be within PICK_RANGE
  openDrop(f: Fighter, dropId: number): boolean; // must be within PICK_RANGE
  buy(f: Fighter, shopId: string): boolean;
  readonly rides: RideWorld;
}
/** update is called every tick (20 Hz). While the bot sits in a vehicle only when `rides` is true: such a brain gets on and off by itself. */
export interface Brain { update(dt: number): void; readonly rides?: boolean }
export type BrainFactory = (w: BotWorld, f: Fighter, seed: number) => Brain;
