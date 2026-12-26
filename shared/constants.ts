/** Every gameplay tuning number lives here. Units: metres, seconds, radians. */
export const PROTOCOL = 8; // raise on every change of encoding, map or movement: an older page then reloads itself
export const TICK_HZ = 20;
export const DT = 1 / TICK_HZ;

// ---- world ----
export { MAP_HX, MAP_HZ } from './map/dhaka/frame'; // the playable rectangle is [-HX, HX] by [-HZ, HZ]
export const MAP_HALF = 200; // the old island, goes away with it
export const WATER_Y = 0;

// ---- population ----
export const TARGET_POP = 25; // bots fill an open match up to this many fighters, so that nobody is ever alone; each player takes the place of one bot
export const MAX_HUMANS = 40; // real people in one match, bots not counted

// ---- life clock: the only life there is ----
export const START_TIME = 300; // everyone lands with 5:00
export const MIN_AFTER_BUY = 15; // you may never spend your last 15 s
export const HEADSHOT_BONUS = 10;
export const LOW_TIME = 30;
/** Hoarding costs: above each threshold the clock drains faster. [seconds, multiplier] */
export const DRAIN_TIERS: [number, number][] = [
  [1800, 4],
  [1200, 3],
  [900, 2],
  [600, 1.5],
];
export function drainRate(timeLeft: number): number {
  for (const [t, m] of DRAIN_TIERS) if (timeLeft > t) return m;
  return 1;
}

// ---- time rift (moving king-of-the-hill zone that pays time) ----
export const RIFT_RADIUS = 16;
export const RIFT_ACTIVE = 90;
export const RIFT_GAP = 45;
export const RIFT_PAY = 3; // seconds paid per second while inside (net +2)

// ---- airdrop ----
export const AIRDROP_EVERY = 150;
export const AIRDROP_FALL = 14; // seconds from plane to ground
export const AIRDROP_TIME = 120;

// ---- body ----
export const RADIUS = 0.35;
export const STAND_H = 1.78;
export const CROUCH_H = 1.25;
export const EYE_STAND = 1.58;
export const EYE_CROUCH = 1.05;

// ---- movement ----
export const SPEED_JOG = 5.0;
export const SPEED_SPRINT = 7.0;
export const SPEED_CROUCH = 2.5;
export const SPEED_ADS = 3.0;
export const SPEED_SWIM = 2.8;
export const SPEED_PARA = 13;
export const PARA_FALL = 8.5;
export const PARA_START_Y = 95;
export const JUMP_V = 6.4;
export const GRAVITY = 18;
export const STEP_H = 0.5;
export const SWIM_DEPTH = 1.25; // feet this far under water => swimming

// ---- interaction ----
export const PICK_RANGE = 2.6;
export const AUTO_PICK_RANGE = 1.4;
export const RESPAWN_DELAY = 3;
export const SPAWN_PROTECT = 3; // seconds of damage immunity after touching ground

// ---- net ----
export const INTERP_DELAY = 0.12;
export const HISTORY_SEC = 1.0;
export const NEAR_RANGE = 130; // full-rate snapshots inside, 5 Hz outside
export const GHOST_SEC = 12; // body stays in the world this long after a disconnect
