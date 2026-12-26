/** Interfaces between client modules. Each implementation file must satisfy its interface exactly. */
import type { HolyKind } from '../shared/map/dhaka/holy';
import type * as THREE from 'three';
import type { LootKind, WeaponId } from '../shared/items';
import type { DeathReason, KillWith, NoRoom } from '../shared/protocol';
import type { Surface } from '../shared/colliders';
import type { VehKind } from '../shared/vehicle';
import type { GameMap } from '../shared/map';
import type { Quality } from './quality';

export type V3 = THREE.Vector3;

// ---------------------------------------------------------------- characters: src/render/characters.ts
/** Per-frame drive for one character. */
export interface CharPose {
  yaw: number; // body/aim yaw, 0 faces -Z
  pitch: number; // aim pitch, + is up
  vx: number; vy: number; vz: number; // world velocity
  grounded: boolean;
  crouch: boolean;
  sprint: boolean;
  ads: boolean;
  swim: boolean;
  para: boolean;
  reload: number; // -1 idle, else 0..1 progress
  heal: number; // -1 idle, else 0..1 progress
  dead: boolean;
  /** Distance to camera, for animation LOD. */
  dist: number;
  /** Seated in a vehicle; velocities must then be zero. */
  ride?: RidePose | null;
  /** Left palm on the plate of a time booth, 1.15 m up and 0.55 m ahead: 0..1 progress, -1 or missing = idle. Wins over reload and heal. */
  touch?: number;
}
/** yaw = where the seat faces (world), kind = the vehicle, drive = hands on the handlebar, steer -1 left .. 1 right. */
export interface RidePose { yaw: number; kind: VehKind; drive: boolean; steer: number }
export interface CharacterApi {
  readonly root: THREE.Group; // origin at the feet. The caller sets root.position; the model handles its own yaw.
  setSkin(skin: number): void;
  setWeapon(w: WeaponId): void; // 0 = empty hands
  setBack(w: WeaponId): void; // second gun slung on the back, 0 = none
  setArmor(vest: number, helmet: boolean): void; // vest 0..3
  /** The glowing life clock on the left forearm. Called about once a second. */
  setTime(seconds: number): void;
  gain(seconds: number, quiet?: boolean): void; // seconds won: the figures run up and a green +0:12 rises
  lose(seconds: number): void; // seconds lost: red flash, a -0:12 breaks off
  setOwn(v: boolean): void; // the player's own body: only it has figures on the arm, and they keep a fixed place on the screen
  follow(seconds: number): void; // own body: show exactly this, the figure of the big clock on the screen; -1 = its own reckoning
  fire(): void; // recoil kick
  throwNade(): void;
  hurt(): void; // flinch
  update(dt: number, p: CharPose): void;
  muzzle(out: V3): V3; // world position of the gun muzzle
  wrist(out: V3): V3; // world position of the life clock
  readonly toWrist: () => V3; // the same without an argument, always the same function: for fx.timeHit and fx.timeSteal
  setVisible(v: boolean): void;
  dispose(): void;
}
// export function createCharacter(skin: number, q: Quality): CharacterApi
// export const SKINS: { name: string; bn: string }[]   (length SKIN_COUNT)

// ---------------------------------------------------------------- weapons: src/render/weapons.ts
// export function createWeapon(id: WeaponId): THREE.Group
//   Origin = pistol grip, barrel along -Z, up +Y, real-world metres.
//   userData.muzzle: Vector3   userData.fore: Vector3 (left hand)   userData.eject: Vector3   userData.sight: Vector3 (eye line)
// export function weaponIcon(id: WeaponId | LootKind, w: number, h: number): string   -> data URL silhouette render for the HUD

// ---------------------------------------------------------------- effects: src/render/fx.ts
export interface FxApi {
  tracer(from: V3, to: V3, w: WeaponId, self: boolean): void;
  muzzle(pos: V3, dir: V3, w: WeaponId, self: boolean): void;
  shell(pos: V3, yaw: number, w: WeaponId): void;
  impact(pos: V3, normal: V3, surf: Surface): void;
  blood(pos: V3, dir: V3, head: boolean): void;
  explosion(pos: V3): void;
  smoke(pos: V3, seconds: number): void;
  /** Glowing clock digits stream from a victim into the killer's wrist. */
  timeSteal(from: V3, to: () => V3, seconds: number): void;
  timeHit(from: V3, to: () => V3, seconds: number): void; // the small one, for every hit: green sparks into the wrist of the shooter
  puff(pos: V3, surf: Surface, size: number): void; // footstep / landing dust, water splash
  update(dt: number, camera: THREE.Camera): void;
}
// export function createFx(scene: THREE.Scene, q: Quality): FxApi

// ---------------------------------------------------------------- world objects: src/render/objects.ts
export interface GroundItem { id: number; kind: LootKind; x: number; y: number; z: number; amount: number }
export interface ObjectsApi {
  addItem(i: GroundItem): void;
  removeItem(id: number): void;
  clearItems(): void;
  addNade(id: number, kind: 'frag' | 'smoke'): void;
  moveNade(id: number, x: number, y: number, z: number): void;
  removeNade(id: number): void;
  /** Plane flies over and a crate falls under a parachute; t is seconds since the event began. */
  setDrop(id: number, x: number, y: number, z: number, t: number, opened: boolean): void;
  removeDrop(id: number): void;
  setRift(r: { x: number; y: number; z: number; radius: number; active: boolean } | null): void;
  /** Gold crown beam over the richest fighter (null hides it). */
  setKing(p: V3 | null): void;
  update(dt: number, camera: THREE.Camera): void;
}
// export function createObjects(scene: THREE.Scene, q: Quality): ObjectsApi

// ---------------------------------------------------------------- environment: src/render/environment.ts
export interface EnvironmentApi {
  /** The baked light, made without holding up the page. */
  bake?(): Promise<void>;
  update(dt: number, focus: V3, camera: THREE.Camera): void;
  dispose(): void;
}
// export function createEnvironment(scene: THREE.Scene, renderer: THREE.WebGLRenderer, map: GameMap, q: Quality): EnvironmentApi
//   terrain, roads, water, sky, sun, ambient light, fog, vegetation, grass, distant scenery

// ---------------------------------------------------------------- structures: src/render/structures.ts
export interface StructuresApi { update(camPos: V3): void; dispose(): void }
// export function createStructures(scene: THREE.Scene, map: GameMap, q: Quality): StructuresApi

// ---------------------------------------------------------------- audio: src/audio/audio.ts
export type Sfx =
  | 'dry' | 'reloadStart' | 'reloadEnd' | 'swap' | 'pickup' | 'timePickup' | 'buy' | 'deny' | 'click' | 'open'
  | 'hit' | 'headshot' | 'armorHit' | 'kill' | 'steal' | 'hurt' | 'death' | 'land' | 'jump' | 'splash'
  | 'explosion' | 'smoke' | 'nadeBounce' | 'nadeThrow' | 'heal' | 'adren' | 'pulse' | 'crate' | 'riftStart' | 'airdrop' | 'lowTime' | 'spawn' | 'whiz';
export type LoopName = 'ambient' | 'wind' | 'plane' | 'rift' | 'heartbeat';
export interface AudioApi {
  unlock(): void; // call from a user gesture
  setVolume(master: number, music: number): void; // 0..1
  listener(x: number, y: number, z: number, yaw: number): void;
  shot(w: WeaponId, x: number, y: number, z: number, self: boolean): void;
  step(surf: Surface, x: number, y: number, z: number, loud: number, self: boolean): void;
  play(n: Sfx, o?: { x?: number; y?: number; z?: number; vol?: number; rate?: number }): void;
  loop(n: LoopName, level: number, x?: number, y?: number, z?: number): void; // call every frame; 0 fades out
  music(mode: 'menu' | 'game' | 'off'): void;
  mute(m: boolean): void;
}
// export function createAudio(): AudioApi

// ---------------------------------------------------------------- UI: src/ui/ui.ts
export type Phase = 'menu' | 'connecting' | 'para' | 'alive' | 'dead';
export interface SlotView { w: WeaponId; mag: number; reserve: number }
export interface Blip { x: number; z: number; kind: 'enemy' | 'king' | 'crate' | 'rift' | 'shot' | 'booth'; yaw?: number; fade?: number; compass?: boolean }
export interface LeaderRow { id: number; name: string; time: number; kills: number; self: boolean }
/** Mark beside somebody's head: x, y is the right edge of the head on the screen; the name only when he is aimed at. */
export interface FoeTag { id: number; name: string; sec: number; x: number; y: number }
export interface HudState {
  phase: Phase;
  time: number; // life clock, seconds
  drain: number; // current drain multiplier, 1 normally
  inRift: boolean;
  protectedFor: number; // spawn protection left, seconds
  armor: number; vest: number; helmet: boolean; // there is no health: `time` is the life
  slots: [SlotView | null, SlotView | null, SlotView | null];
  active: 0 | 1 | 2;
  reload: number; heal: number; // -1 idle else 0..1
  med: number; frag: number; smoke: number; adren: number;
  adrenLeft: number; pulseLeft: number;
  near: { id: number; kind: LootKind; amount: number; dist: number }[]; // weapons and gear in reach, closest first
  crate: number | null; // id of an unopened crate in reach
  booth: { id: number; give: number; on: number; why: 'ok' | 'rich' | 'used' } | null; // time booth in reach: seconds it still has for me, on = 0..1 while my hand is there, else -1
  car: { id: number; kind: VehKind; drive: boolean; sit: number } | null; // vehicle in reach: free handlebar? free bench (seat number, -1 none)
  ride: { kind: VehKind; seat: number; seats: number[]; kmh: number; hp: number; burn: boolean; wet: boolean } | null; // my seat; seats: 0 free, 1 taken, 2 me; hp 0..1 of the vehicle
  crouch: boolean; ads: boolean; scoped: boolean; swim: boolean;
  spread: number; // crosshair half-gap in radians
  blocked?: boolean; // cover stands between the gun and what the crosshair rests on
  fov: number; // vertical, radians
  x: number; y: number; z: number; yaw: number;
  altitude: number; // metres above ground while parachuting
  alive: number; online: number; kills: number; rank: number;
  blips: Blip[];
  rift: { x: number; z: number; active: boolean; left: number } | null; // left = seconds until it opens or closes
  target: boolean; // a fighter is under the crosshair
  holy?: boolean; // I stand in a place of worship: no gun, no grenade
  foes: readonly FoeTag[]; // the small marks beside the heads of others
  way?: { x: number; y: number; d: number; side: -1 | 0 | 1; hot: boolean } | null; // the nearest time booth when the clock runs low: place on the screen, metres, at which edge, under a minute
  arm?: boolean; // the projection beside my own body is in the picture: it shows seconds won and lost, so the crosshair stays free
  top: LeaderRow[]; // richest fighters
  ping: number; fps: number; offline: boolean;
}
export interface DeathInfo { killer: string | null; weapon: string | null; head: boolean; lost: number; survived: number; kills: number; bestTime: number; reason: DeathReason }
/** Continuous state from the on-screen controls. The game zeroes lookX/lookY after reading them. */
export interface TouchState { mx: number; mz: number; sprint: boolean; lookX: number; lookY: number; fire: boolean; ads: boolean; jump: boolean; crouch: boolean; /** at the handlebar */ gas: boolean; brake: boolean; horn: boolean }
export type Action =
  | 'reload' | 'pick' | 'slot0' | 'slot1' | 'slot2' | 'nextGun' | 'frag' | 'smoke' | 'med' | 'adren'
  | 'shop' | 'map' | 'board' | 'menu' | 'toggleCrouch' | 'toggleAds'
  | 'use' | 'drive' | 'getin' | 'getout' | 'seat' | 'seat0' | 'seat1' | 'seat2' | 'seat3';
/** The private room this page is in. mates: everybody else in there, and whether they are on the map right now. */
export interface RoomView { code: string; state: 'connecting' | 'ready' | 'out'; why?: NoRoom | 'net' | 'idle'; mates: [name: string, fighting: 0 | 1][] }
export interface Settings { name: string; skin: number; quality: 'auto' | 'low' | 'mid' | 'high'; sens: number; adsSens: number; invertY: boolean; volume: number; music: number; lang: 'en' | 'bn'; aimAssist: boolean; leftFire: boolean }
export interface UIHandlers {
  play(area: string | null): void; // from the menu or the death screen; null = random drop
  action(a: Action): void;
  pick(id: number): void;
  openCrate(id: number): void;
  touchBooth(id: number): void;
  buy(shopId: string): void;
  settings(s: Settings): void; // fired on every change, already saved by the UI
  quit(): void;
  room(a: 'new' | 'join' | 'leave' | 'retry', code?: string): void; // private rooms; 'join' brings a code that is known to be well formed
  click(): void; // any button press, for the click sound
}
export interface UIApi {
  readonly touch: TouchState;
  readonly settings: Settings;
  /** True while a panel needs the mouse (shop, map, settings, menu, death). */
  readonly modal: boolean;
  /** Seconds the big clock shows at this moment, -1 when there is none. */
  readonly clock: number;
  setPhase(p: Phase): void;
  update(s: HudState, dt: number): void; // every frame
  feed(k: { killer: string | null; victim: string; w: KillWith; head: boolean; stolen: number; mine: 'killer' | 'victim' | null }): void;
  hitmarker(kind: 'body' | 'head' | 'armor' | 'kill', seconds?: number): void; // seconds this hit won
  hurt(relYaw: number, seconds: number): void; // seconds lost; direction of the shooter relative to view, 0 = ahead, + = left
  stole(seconds: number, victim: string, head: boolean): void;
  toast(msg: string, kind?: 'info' | 'good' | 'warn'): void;
  notice(key: 'riftSoon' | 'riftOpen' | 'riftEnd' | 'airdrop' | 'king' | 'drain' | 'offline' | 'reconnect' | 'lowTime' | 'fell' | 'holy_baitul' | 'holy_leaders' | `holy_${HolyKind}`, arg?: string): void;
  death(d: DeathInfo): void;
  room(v: RoomView | null): void; // null = the open match
  toggle(panel: 'shop' | 'map' | 'board' | 'menu', open?: boolean): void;
  loading(p: number, label?: string): void; // 0..1. Until 1 the menu can be used, with the progress in it
  hold(): void; // he wants to go in before the world is there: show the loader until it is
  mapReady(): void; // the city has arrived: draw the map of the menu
}
// export function createUI(stage: HTMLElement, map: GameMap, h: UIHandlers): UIApi

export type { GameMap, Quality };
