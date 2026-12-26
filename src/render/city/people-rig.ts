/** What the people file (public/models/people.glb, made by dev/people-build.ts), the poses and the renderer agree on: bones, colour slots, extras. */
/** Bones. The bind pose is a T-pose facing -Z with every bind rotation identity, so a skinning matrix is T(place) R T(-rest). The last four carry cloth: front and back of a skirt, above and below the knee. */
export const enum B { Hips, Spine, Chest, Neck, Head, ClavL, ArmL, ForeL, HandL, ClavR, ArmR, ForeR, HandR, ThighL, ShinL, FootL, ThighR, ShinR, FootR, FrontU, BackU, FrontL, BackL }
export const NB = 23;
/** Low four bits of a vertex code: 0-7 come from the person, 8-15 are the same for everybody. */
export const SLOT = { skin: 0, hair: 1, top: 2, low: 3, acc: 4, shoe: 5, gear: 6, trim: 7, dark: 8, white: 9, metal: 10, straw: 11, green: 12, tea: 13, red: 14, brown: 15 } as const;
export type SlotName = keyof typeof SLOT;
/** Linear colours of slots 8-15. */
export const FIXED: readonly [number, number, number][] = [[0.012, 0.010, 0.009], [0.62, 0.60, 0.55], [0.34, 0.35, 0.36], [0.36, 0.22, 0.09], [0.10, 0.22, 0.05], [0.42, 0.13, 0.02], [0.42, 0.03, 0.025], [0.10, 0.055, 0.03]];
/** High bits of a vertex code: 0 is always there, 1-7 are extras a person may have or not (cap, beard, bag ...), see EXTRAS. */
export const OPT = 16;
export const LODS = 3;
/** Rigs: man, woman, child, half-grown boy. */
export const RIGS = ['man', 'woman', 'child', 'boy'] as const;
export type LookId = 'office' | 'shirt' | 'student' | 'panjabi' | 'worker' | 'lungi' | 'teaboy' | 'blazer' | 'kameez' | 'hijab' | 'sari' | 'burqa' | 'pupil' | 'schoolgirl';
/** Extra number per look. phone is shown while it is in use. */
export const EXTRAS: Record<LookId, Record<string, number>> = {
  office: { phone: 7, glasses: 1, tash: 2, bag: 3 },
  shirt: { phone: 7, tash: 1, beard: 2, gamcha: 3 },
  student: { phone: 7, glasses: 1, bag: 2 },
  panjabi: { phone: 7, cap: 1, beard: 2, shawl: 3, glasses: 4 },
  worker: { phone: 7, tash: 1, gamcha: 2, basket: 3 },
  lungi: { phone: 7, tash: 1, gamcha: 2, cap: 3, beard: 4 },
  teaboy: { phone: 7, carrier: 1 },
  blazer: { phone: 7, glasses: 1, tash: 2, beard: 3 },
  kameez: { phone: 7, bag: 1, glasses: 2, braid: 3, bun: 4 },
  hijab: { phone: 7, bag: 1, glasses: 2 },
  sari: { phone: 7, bag: 1, glasses: 2 },
  burqa: { phone: 7, bag: 1, niqab: 2 },
  pupil: { phone: 7 },
  schoolgirl: { phone: 7 },
};
