import { START_TIME } from './constants';

export type WeaponId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type AmmoType = 'light' | 'heavy' | 'shell' | 'sniper';
export type WeaponClass = 'pistol' | 'smg' | 'shotgun' | 'ar' | 'dmr' | 'sniper' | 'lmg';

export interface WeaponDef {
  id: WeaponId;
  key: string;
  name: string;
  cls: WeaponClass;
  slot: 'primary' | 'side';
  ammo: AmmoType;
  mag: number;
  dmg: number; // per bullet / pellet
  pellets: number;
  rpm: number;
  auto: boolean;
  reload: number; // seconds
  range: number; // max hitscan distance
  falloffStart: number;
  falloffEnd: number;
  falloffMin: number; // multiplier at falloffEnd and beyond
  headMul: number;
  spreadHip: number; // radians, half-angle
  spreadAds: number;
  recoilV: number; // radians camera kick per shot
  recoilH: number;
  adsZoom: number; // fov divisor while aiming
  scope: boolean; // full-screen scope overlay
  tier: 1 | 2 | 3 | 4;
}

const W = (d: WeaponDef) => d;
export const WEAPONS: Record<number, WeaponDef> = {
  1: W({ id: 1, key: 'doel', name: 'Doel 9', cls: 'pistol', slot: 'side', ammo: 'light', mag: 15, dmg: 19, pellets: 1, rpm: 330, auto: false, reload: 1.3, range: 90, falloffStart: 18, falloffEnd: 50, falloffMin: 0.5, headMul: 1.9, spreadHip: 0.022, spreadAds: 0.006, recoilV: 0.016, recoilH: 0.006, adsZoom: 1.25, scope: false, tier: 1 }),
  2: W({ id: 2, key: 'bichhu', name: 'Bichhu', cls: 'smg', slot: 'primary', ammo: 'light', mag: 32, dmg: 15, pellets: 1, rpm: 850, auto: true, reload: 1.7, range: 110, falloffStart: 20, falloffEnd: 55, falloffMin: 0.5, headMul: 1.7, spreadHip: 0.026, spreadAds: 0.011, recoilV: 0.0085, recoilH: 0.006, adsZoom: 1.3, scope: false, tier: 1 }),
  3: W({ id: 3, key: 'gorjon', name: 'Gorjon 12', cls: 'shotgun', slot: 'primary', ammo: 'shell', mag: 6, dmg: 12, pellets: 9, rpm: 85, auto: false, reload: 2.4, range: 45, falloffStart: 8, falloffEnd: 26, falloffMin: 0.2, headMul: 1.4, spreadHip: 0.055, spreadAds: 0.042, recoilV: 0.045, recoilH: 0.012, adsZoom: 1.2, scope: false, tier: 2 }),
  4: W({ id: 4, key: 'bagh', name: 'Bagh-47', cls: 'ar', slot: 'primary', ammo: 'heavy', mag: 30, dmg: 22, pellets: 1, rpm: 600, auto: true, reload: 2.1, range: 220, falloffStart: 45, falloffEnd: 130, falloffMin: 0.6, headMul: 2.0, spreadHip: 0.024, spreadAds: 0.0055, recoilV: 0.013, recoilH: 0.0065, adsZoom: 1.55, scope: false, tier: 2 }),
  5: W({ id: 5, key: 'chil', name: 'Chil DMR', cls: 'dmr', slot: 'primary', ammo: 'heavy', mag: 12, dmg: 42, pellets: 1, rpm: 210, auto: false, reload: 2.2, range: 300, falloffStart: 90, falloffEnd: 220, falloffMin: 0.75, headMul: 2.1, spreadHip: 0.03, spreadAds: 0.0018, recoilV: 0.024, recoilH: 0.007, adsZoom: 3, scope: true, tier: 3 }),
  6: W({ id: 6, key: 'shokun', name: 'Shokun .50', cls: 'sniper', slot: 'primary', ammo: 'sniper', mag: 5, dmg: 92, pellets: 1, rpm: 46, auto: false, reload: 2.9, range: 400, falloffStart: 200, falloffEnd: 400, falloffMin: 0.85, headMul: 2.6, spreadHip: 0.05, spreadAds: 0.0004, recoilV: 0.06, recoilH: 0.012, adsZoom: 5.5, scope: true, tier: 4 }),
  7: W({ id: 7, key: 'toofan', name: 'Toofan LMG', cls: 'lmg', slot: 'primary', ammo: 'heavy', mag: 75, dmg: 20, pellets: 1, rpm: 720, auto: true, reload: 4.2, range: 220, falloffStart: 50, falloffEnd: 140, falloffMin: 0.6, headMul: 1.8, spreadHip: 0.034, spreadAds: 0.0095, recoilV: 0.0115, recoilH: 0.008, adsZoom: 1.5, scope: false, tier: 4 }),
};
export const WEAPON_IDS = [1, 2, 3, 4, 5, 6, 7] as WeaponId[];
export const AMMO_TYPES: AmmoType[] = ['light', 'heavy', 'shell', 'sniper'];
export const AMMO_CAP: Record<AmmoType, number> = { light: 420, heavy: 420, shell: 72, sniper: 45 };
/** Pistol rounds everybody starts with, and how many spare magazines come with a gun from the ground, from the shop and with a box of ammunition. */
export const AMMO_START = 105, MAGS_FOUND = 3, MAGS_BOUGHT = 4, MAGS_BOX = 4;

/** Things that can lie on the ground. Weapons are `w1`..`w7`. */
export type LootKind =
  | 'w1' | 'w2' | 'w3' | 'w4' | 'w5' | 'w6' | 'w7'
  | 'ammo' | 'med' | 'vest1' | 'vest2' | 'vest3' | 'helmet'
  | 'frag' | 'smoke' | 'adren' | 'time';

export const VEST_ARMOR = [0, 50, 100, 150];
export const ARMOR_ABSORB = 0.45; // share of body damage the vest soaks while it lasts
export const HELMET_MUL = 0.62; // head damage multiplier while wearing a helmet
/**
 * Time is the only life. One damage point takes this many seconds from the victim's clock and gives them to the shooter,
 * so a fresh clock (5:00) is worth 120 points. The rich lose more per hit: harder to empty, never immortal, always worth robbing.
 */
export const HIT_SEC = 2.5;
export const hitSeconds = (points: number, time: number) => points * HIT_SEC * Math.max(1, Math.sqrt(time / START_TIME));
/** 0..100, a fresh clock and more is 100. For whoever wants to know how well somebody is. */
export const vigor = (time: number) => Math.min(100, (time / START_TIME) * 100);
export const MED_TIME = 3.2;
export const MED_SEC = 45; // seconds one time injection adds
export const ADREN_TIME = 15; // +25% move speed, and the clock stands still
export const ADREN_SPEED = 1.25;
export const PULSE_TIME = 12; // radar pulse duration
export const PULSE_RANGE = 120;
export const CAP = { med: 5, frag: 4, smoke: 3, adren: 3 };

export type ShopCat = 'gun' | 'gear' | 'use';
export interface ShopItem { id: string; cat: ShopCat; cost: number; kind: LootKind | 'pulse'; amount: number }
/** Prices are seconds of life. Time itself is never for sale. */
export const SHOP: ShopItem[] = [
  { id: 'w2', cat: 'gun', cost: 45, kind: 'w2', amount: 1 },
  { id: 'w3', cat: 'gun', cost: 60, kind: 'w3', amount: 1 },
  { id: 'w4', cat: 'gun', cost: 90, kind: 'w4', amount: 1 },
  { id: 'w5', cat: 'gun', cost: 120, kind: 'w5', amount: 1 },
  { id: 'w7', cat: 'gun', cost: 180, kind: 'w7', amount: 1 },
  { id: 'w6', cat: 'gun', cost: 210, kind: 'w6', amount: 1 },
  { id: 'vest1', cat: 'gear', cost: 30, kind: 'vest1', amount: 1 },
  { id: 'vest2', cat: 'gear', cost: 60, kind: 'vest2', amount: 1 },
  { id: 'vest3', cat: 'gear', cost: 110, kind: 'vest3', amount: 1 },
  { id: 'helmet', cat: 'gear', cost: 40, kind: 'helmet', amount: 1 },
  { id: 'ammo', cat: 'use', cost: 15, kind: 'ammo', amount: 1 },
  { id: 'frag', cat: 'use', cost: 25, kind: 'frag', amount: 1 },
  { id: 'smoke', cat: 'use', cost: 15, kind: 'smoke', amount: 1 },
  { id: 'adren', cat: 'use', cost: 30, kind: 'adren', amount: 1 },
  { id: 'pulse', cat: 'use', cost: 45, kind: 'pulse', amount: 1 },
];

export const NADE_FUSE = 2.6;
export const NADE_RADIUS = 7.5;
export const NADE_DMG = 115;
export const SMOKE_TIME = 14;
export const SMOKE_RADIUS = 5.5;

export function damageAt(w: WeaponDef, dist: number): number {
  if (dist <= w.falloffStart) return w.dmg;
  const k = Math.min(1, (dist - w.falloffStart) / (w.falloffEnd - w.falloffStart));
  return w.dmg * (1 - k * (1 - w.falloffMin));
}
