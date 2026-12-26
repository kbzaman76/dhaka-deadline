import { lerp, type Rng } from '../../shared/math';

/** Who this fighter is. Drawn once from the seed: most are ordinary, a few are dangerous. */
export interface Persona {
  skill: number; // 0..1
  react: number; // seconds from noticing to acting
  turn: number; // max turn rate, rad/s
  spring: number; // aim spring frequency
  damp: number; // < 1 overshoots
  err0: number; // aim error when a target first appears, rad
  errMin: number; // error left after tracking a while
  settle: number; // time constant between the two
  head: number; // chance to go for the head in a burst
  aggro: number; // 0..1 picks fights
  greed: number; // 0..1 loots and hoards
  patience: number; // 0..1 holds positions
  roam: number; // 0..1 crosses the island
  crouchy: number; // 0..1
  reserve: number; // clock seconds it will not spend
  side: 1 | -1; // favourite strafe / overtaking side
}

export function makePersona(r: Rng): Persona {
  const q = r();
  const skill = q < 0.7 ? 0.03 + r() * 0.26 : q < 0.93 ? 0.33 + r() * 0.23 : 0.68 + r() * 0.24;
  return {
    skill,
    react: lerp(0.68, 0.25, skill) * (0.9 + r() * 0.2),
    turn: lerp(4.2, 9.5, skill),
    spring: lerp(8.5, 15, skill),
    damp: lerp(0.55, 0.82, skill) + r() * 0.08,
    err0: lerp(0.17, 0.05, skill),
    errMin: lerp(0.054, 0.0085, Math.pow(skill, 0.75)),
    settle: lerp(1.25, 0.45, skill),
    head: lerp(0.03, 0.4, skill),
    aggro: r(),
    greed: r(),
    patience: r(),
    roam: r(),
    crouchy: r(),
    reserve: 70 + r() * 80,
    side: r() < 0.5 ? 1 : -1,
  };
}
