import { AMMO_CAP, CAP, VEST_ARMOR, WEAPONS, type WeaponClass } from '../../shared/items';
import type { Fighter, Item } from '../api';
import type { Persona } from './persona';

/** How far each kind of gun is worth firing, and where its owner likes to stand. */
export const REACH: Record<WeaponClass, number> = { pistol: 34, smg: 46, shotgun: 20, ar: 92, lmg: 92, dmr: 135, sniper: 170 };
export const IDEAL: Record<WeaponClass, number> = { pistol: 13, smg: 10, shotgun: 5, ar: 26, lmg: 26, dmr: 50, sniper: 70 };

/** Worth of a gun at a distance, 0 when it cannot fire at all. */
export function gunScore(f: Fighter, slot: 0 | 1 | 2, d: number): number {
  const g = f.guns[slot];
  if (!g) return 0;
  const w = WEAPONS[g.w];
  if (g.mag <= 0 && f.ammo[w.ammo] <= 0) return 0;
  const s = classScore(w.cls, d);
  return g.mag > 0 ? s : s * 0.45;
}
function classScore(cls: WeaponClass, d: number): number {
  switch (cls) {
    case 'pistol': return d < 20 ? 34 : d < 34 ? 18 : 6;
    case 'smg': return d < 18 ? 78 : d < 42 ? 46 : 16;
    case 'shotgun': return d < 9 ? 95 : d < 16 ? 52 : 5;
    case 'ar': return d < 15 ? 72 : d < 75 ? 82 : 56;
    case 'lmg': return d < 15 ? 70 : d < 75 ? 86 : 58;
    case 'dmr': return d < 15 ? 36 : d < 55 ? 66 : 88;
    case 'sniper': return d < 15 ? 20 : d < 42 ? 50 : 96;
  }
}
export function bestSlot(f: Fighter, d: number): 0 | 1 | 2 {
  let b: 0 | 1 | 2 = f.active, bs = gunScore(f, f.active, d) * 1.18;
  for (let s = 0; s < 3; s++) { const q = gunScore(f, s as 0 | 1 | 2, d); if (q > bs) { bs = q; b = s as 0 | 1 | 2; } }
  return b;
}
export const hasPrimary = (f: Fighter) => gunScore(f, 0, 25) > 0 || gunScore(f, 1, 25) > 0;
/** Rounds for the best primary, in magazines. */
export function mags(f: Fighter): number {
  let best = 0;
  for (let s = 0; s < 2; s++) { const g = f.guns[s]; if (g) { const w = WEAPONS[g.w]; best = Math.max(best, (g.mag + f.ammo[w.ammo]) / w.mag); } }
  return best;
}
export function bestTier(f: Fighter): number {
  let t = 0;
  for (let s = 0; s < 2; s++) { const g = f.guns[s]; if (g) t = Math.max(t, WEAPONS[g.w].tier); }
  return t;
}
/** A pair of guns should cover a room, a street and a field. */
function pair(a: number, b: number): number {
  const q = (d: number) => Math.max(classScore(WEAPONS[a].cls, d), classScore(WEAPONS[b].cls, d));
  return q(8) * 0.36 + q(26) * 0.4 + q(75) * 0.24 + (WEAPONS[a].tier + WEAPONS[b].tier) * 0.6;
}
/** Which of two full slots a new gun should replace. */
export function swapSlot(f: Fighter, w: number): 0 | 1 {
  return pair(w, f.guns[1]!.w) >= pair(f.guns[0]!.w, w) ? 0 : 1;
}

/**
 * How much somebody can take. The clock is the only life: a hit costs a rich man more seconds (square root of clock / 5:00),
 * so his staying power grows more slowly than his clock.
 */
export function grit(f: Fighter): number {
  const t = f.time <= 300 ? f.time : 300 * (2 * Math.sqrt(f.time / 300) - 1);
  return t * (1 + Math.min(1, f.armor / 100) * 0.5);
}
const might = (f: Fighter, d: number) => (grit(f) + 25) * (0.35 + Math.max(gunScore(f, 0, d), gunScore(f, 1, d), gunScore(f, 2, d)) / 90);
/** Chances in an open duel at this distance, 0..1, as anybody can judge them from two wrists and two guns. */
export function odds(f: Fighter, o: Fighter, d: number): number { const a = might(f, d); return a / (a + might(o, d)); }

/** What an item is worth to this fighter right now (0 = leave it). */
export function itemValue(f: Fighter, it: Item, p: Persona): number {
  const k = it.kind;
  if (k[0] === 'w' && k.length === 2) {
    const w = WEAPONS[+k[1]];
    if (w.slot === 'side') return 0;
    for (const g of f.guns) if (g && g.w === w.id) return 0;
    if (!hasPrimary(f)) return 70 + w.tier * 10;
    if (!f.guns[0] || !f.guns[1]) return 22 + w.tier * 6;
    const a = f.guns[0].w, b = f.guns[1].w, gain = Math.max(pair(w.id, b), pair(a, w.id)) - pair(a, b);
    return gain > 3 ? 8 + gain * 2.2 : 0;
  }
  switch (k) {
    case 'ammo': {
      const m = mags(f);
      return m <= 0 ? 6 : m < 2 ? 55 : m < 4 ? 20 : f.ammo.light < AMMO_CAP.light ? 4 : 0;
    }
    case 'med': return f.med >= CAP.med ? 0 : f.med === 0 ? 34 + (f.time < 120 ? 26 : 0) : f.med < 3 ? 18 : 6;
    case 'vest1': case 'vest2': case 'vest3': {
      const v = +k[4];
      return v < f.vest || f.armor >= VEST_ARMOR[v] * 0.6 ? 0 : 14 + v * 14;
    }
    case 'helmet': return f.helmet ? 0 : 30;
    case 'frag': return f.frag >= CAP.frag ? 0 : 12;
    case 'smoke': return f.smoke >= CAP.smoke ? 0 : 7;
    case 'adren': return f.adren >= CAP.adren ? 0 : 12;
    case 'time': return Math.min(120, it.amount) * (f.time < 150 ? 1.3 : 0.75) * (0.7 + p.greed * 0.5);
  }
  return 0;
}

/** Next thing to spend seconds on, or null. */
export function wantBuy(f: Fighter, p: Persona, q: number, gunPatience: boolean): string | null {
  const t = f.time, spare = t - p.reserve;
  if (!hasPrimary(f) && !f.guns[0]) {
    if (!gunPatience) return null;
    if (spare > 420) return q < 0.35 ? 'w7' : q < 0.6 ? 'w6' : q < 0.8 ? 'w5' : 'w4';
    if (spare > 105) return q < 0.62 ? 'w4' : q < 0.8 ? 'w2' : q < 0.92 ? 'w3' : 'w5';
    if (t > 95) return q < 0.7 ? 'w2' : 'w3';
    return null;
  }
  if (mags(f) < 1.1 && t > 40) return 'ammo';
  if (f.armor < (spare > 420 ? 90 : 15) && spare > 95) return spare > 330 ? 'vest3' : spare > 170 ? 'vest2' : 'vest1';
  if (!f.helmet && spare > 160) return 'helmet';
  if (bestTier(f) < 2 && spare > 220) return 'w4';
  if (mags(f) < 2.5 && spare > 150) return 'ammo';
  if (f.frag < (spare > 500 ? 3 : 1) && spare > 260 && p.aggro > 0.35) return 'frag';
  if (bestTier(f) < 3 && !f.guns[1] && spare > 420) return q < 0.4 ? 'w5' : q < 0.75 ? 'w7' : 'w6';
  if (f.smoke < 1 && spare > 330 && p.skill > 0.3) return 'smoke';
  if (f.adren < 1 && spare > 420) return 'adren';
  // the very rich pay to know who is around: hoarded time drains faster anyway
  if (spare > 480 && q < 0.25 + Math.min(0.75, (spare - 480) / 900)) return 'pulse';
  return null;
}
