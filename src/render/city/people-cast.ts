/** Who somebody is: clothes, colours, build and gait, all from his seed, his company and the place. The same for every player. */
import { CITY_AREAS } from '../../../shared/map/dhaka/areas';
import { mulberry32 } from '../../../shared/math';
import type { Person } from '../../../shared/map/dhaka/people-path';
import { C } from './people-pose';
import { EXTRAS, type LookId } from './people-rig';

/** Patterns, drawn by the material in cloth metres. */
export const PAT = { plain: 0, stripe: 1, check: 2, lungi: 3, gamcha: 4, print: 5, knit: 6, jamdani: 7 } as const;
/** Cut of the upper garment: front seam with buttons and a pocket, or the short buttoned slit of a panjabi. */
export const CUT = { none: 0, shirt: 1, panjabi: 2 } as const;
export const SLOTS = 10;
export interface Cast {
  look: LookId; rig: number; scale: number; /** bit per extra */ mask: number; walk: C; stand: C; /** may use the phone */ free: boolean;
  /** 8 slots, then the second colours of top and of low and accessory; linear rgb and pattern + 16 * cut */ col: Float32Array;
}
type RGB = readonly [number, number, number];
const hex = (h: number): RGB => { const f = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4); return [f(h >> 16), f((h >> 8) & 255), f(h & 255)]; };
const list = (...h: number[]) => h.map(hex);
const SKIN = list(0xba8f6e, 0xad7f5f, 0xa0714f, 0x906144, 0x80543a, 0x714831);
const HAIR = list(0x17120f, 0x1a1411, 0x211814), GREY = list(0x8d8a85, 0xc4c0b8, 0xd6d2ca), HENNA = hex(0x8a3d18);
const SHIRT = list(0xe9e6dd, 0xdfe4e8, 0xa9c0d4, 0x8fb0c4, 0xc7d0b4, 0xe3d5b0, 0x7b8fa6, 0x9c4b45, 0x4e6b5a, 0x5a5f6c, 0xb98f5e, 0x6f8f94, 0x8a6c86, 0xd8b9a5), TROUSER = list(0x2b3038, 0x3a3a3c, 0x4b4338, 0x6b5e4a, 0x857a63, 0x30353f, 0x55524c), DENIM = list(0x3b4d66, 0x2f3c50, 0x54687f, 0x272d38);
const PANJABI = list(0xefece2, 0xe8e2cf, 0xdad7cc, 0xb9c6c9, 0x7f9a9e, 0x94533f, 0x3f5468, 0x4d5b45, 0xc7a869), WINTER = list(0x5c3b32, 0x3d4a5a, 0x4c5240, 0x6d6258, 0x3b3a40, 0x7a4b38), HOOD = list(0x55606e, 0x7a3f3c, 0x3f5a52, 0x8a7d5c, 0x4a4552, 0x9a9890, 0x2f4a6a), BLAZER = list(0x3c3a38, 0x54483b, 0x2d3440, 0x5d5a53, 0x453a35);
const LUNGI = list(0x3e5a7a, 0x6b3b3a, 0x40624c, 0x6a5a86, 0x7a6a4a, 0x35506a, 0x874f3a), CREAM = hex(0xd8cfb8);
const KAMEEZ = list(0xb5434a, 0xd08a3c, 0x3c7f7a, 0x6a4c8c, 0x2f6aa0, 0xc76a86, 0x7a9a4c, 0xe0c36a, 0x8c3f64, 0x4a8a5e, 0xd9d2c4), SARI = list(0x9c2f35, 0xc9772e, 0x2f6b57, 0x5a3f7d, 0xd6cba8, 0x2f5f8f, 0xa83f6a, 0xb99a3a, 0x3f7f86), ZARI = list(0xc79a3e, 0xb5433a, 0xe2d9c0, 0x2f5a46), HIJAB = list(0x8f7a6a, 0x3f5560, 0x9a5a62, 0x5a5a4a, 0xc9b9a5, 0x343842, 0x7a8f8a, 0xb08a92), BURQA = list(0x1c1b1e, 0x201f25, 0x2a2320, 0x232a33, 0x1c1b1e, 0x3a2d33);
const LEATHER = list(0x241a14, 0x3a281b, 0x14110f, 0x4f3524), BAG = list(0x5a3d28, 0x2f2a28, 0x3c4538, 0x7a5a38, 0x4a2f33), PLASTIC = list(0x3a5a7a, 0x7a3a34, 0x2c2c2e, 0x5f4a36);
/** School uniforms: top, lower, accessory. */
const UNIFORM: [RGB, RGB, RGB, RGB][] = [[hex(0xe9e8e2), hex(0x26324a), hex(0x2c5a8a), hex(0xe9e8e2)], [hex(0xe9e8e2), hex(0x5a5648), hex(0x2f6a4c), hex(0xe9e8e2)], [hex(0xa9c2dc), hex(0x232c40), hex(0x7a2f3a), hex(0xe9e8e2)]];

type Weights = Partial<Record<LookId, number>>;
const MEN: Weights = { office: 17, shirt: 25, student: 8, panjabi: 8, worker: 8, lungi: 9, teaboy: 3, blazer: 6 }, WOMEN: Weights = { kameez: 11, hijab: 7, sari: 5, burqa: 6 }, ALL: Weights = { ...MEN, ...WOMEN };
/** What a place changes. */
const PLACE: Record<string, Weights> = {
  tsc: { student: 4, kameez: 2.6, hijab: 1.6, worker: 0.5, burqa: 0.6, office: 0.5 }, kolabhaban: { student: 4, kameez: 2.6, hijab: 1.6, worker: 0.3, office: 0.5 }, curzon: { student: 3.5, kameez: 2.2, worker: 0.4 }, shahbagh: { student: 2.2, kameez: 1.6 }, shaheedminar: { student: 2, sari: 1.8 },
  motijheel: { office: 2.8, blazer: 3, student: 0.4, sari: 0.7 }, secretariat: { office: 2.4, blazer: 2.2 }, highcourt: { office: 1.6, blazer: 3 }, baitul: { panjabi: 4.5, burqa: 1.6, student: 0.5 }, paltan: { worker: 1.3, lungi: 1.3 }, fakirapool: { worker: 1.8, lungi: 1.7, shirt: 1.3 }, stadium: { worker: 1.4 }, ramna: { student: 1.4, sari: 1.6, kameez: 1.4 }, udyan: { student: 1.5, kameez: 1.4 },
};
const isWoman = (l: LookId) => l === 'kameez' || l === 'hijab' || l === 'sari' || l === 'burqa';

export function castOf(p: Person): Cast {
  const r = mulberry32((p.seed ^ 0x5bd1e995) >>> 0), rc = mulberry32((p.company * 2654435761) >>> 0); r(); rc();
  const pick = <T>(a: readonly T[], f = r): T => a[Math.min(a.length - 1, Math.floor(f() * a.length))], place = PLACE[CITY_AREAS[p.area]?.id ?? ''] ?? {};
  const choose = (w: Weights): LookId => { const e = Object.entries(w) as [LookId, number][], k = e.map(([l, v]) => v * (place[l] ?? 1)); let u = r() * k.reduce((a, b) => a + b, 0); for (let i = 0; i < e.length; i++) if ((u -= k[i]) <= 0) return e[i][0]; return e[0][0]; };
  let look: LookId; const women = rc() < 0.38;
  if (p.kind === 'child') look = p.role ? (rc() < 0.5 ? 'pupil' : 'schoolgirl') : choose(rc() < 0.62 ? { kameez: 4, hijab: 4, sari: 3, burqa: 4 } : { shirt: 3, office: 2, panjabi: 2, lungi: 1 });
  else if (p.kind === 'two' || p.kind === 'group') look = choose(women ? WOMEN : { ...MEN, teaboy: 0, ...(p.kind === 'group' ? {} : { worker: 3 }) });
  else if (p.sells) look = choose({ shirt: 4, lungi: 4, panjabi: 1.5, worker: 2 });
  else if (p.pace < 0) look = choose({ panjabi: 6, lungi: 2.5, sari: 2 }); else look = choose(p.kind === 'bench' || p.kind === 'stall' ? { ...ALL, teaboy: 0, worker: 3 } : ALL);
  const old = p.pace < 0 || (p.kind === 'bench' && r() < 0.2) || (look === 'panjabi' && r() < 0.25), woman = isWoman(look), kid = look === 'pupil' || look === 'schoolgirl', ex = EXTRAS[look]; let mask = 0; const wear = (k: string, chance: number) => { const y = r() < chance; if (y && ex[k]) mask |= 1 << ex[k]; return y; };
  const rig = kid ? 2 : look === 'teaboy' ? 3 : woman ? 1 : 0, scale = kid ? 0.93 + rc() * 0.13 : look === 'teaboy' ? 0.93 + r() * 0.06 : woman ? 0.835 + r() * 0.07 : (old ? 0.865 : 0.885) + r() * 0.075;
  let walk: C = C.Walk, stand: C = C.Stand, free = true;
  // ---- colours
  const col = new Float32Array(SLOTS * 4), put = (i: number, c: RGB, pat = 0, cut = 0, k = 1) => { col[i * 4] = c[0] * k; col[i * 4 + 1] = c[1] * k; col[i * 4 + 2] = c[2] * k; col[i * 4 + 3] = pat + cut * 16; };
  const skin = pick(SKIN), shade = 0.9 + r() * 0.2, grey = old ? pick(GREY) : pick(HAIR); put(0, skin, 0, 0, shade); put(1, old && !woman && r() < 0.16 ? HENNA : grey); put(5, pick(LEATHER)); put(6, pick(BAG)); put(7, CREAM); put(4, CREAM); put(8, CREAM); put(9, CREAM);
  const darker = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k], u = r(), beard = () => { if (!wear('beard', old ? 0.75 : 0.2)) wear('tash', old ? 0.5 : 0.35); };
  if (look === 'office') { const c = pick(SHIRT), p = u < 0.35 ? PAT.stripe : u < 0.5 ? PAT.check : 0; put(2, c, p, CUT.shirt); put(8, r() < 0.5 ? hex(0x5b7392) : darker(c, 0.45)); put(3, pick(TROUSER)); wear('glasses', 0.35); wear('tash', 0.4); if (wear('bag', 0.35)) walk = r() < 0.6 ? C.WalkStrap : C.Walk; }
  else if (look === 'shirt') { const c = pick(SHIRT), p = u < 0.45 ? PAT.check : u < 0.7 ? PAT.stripe : 0; put(2, c, p, CUT.shirt); put(8, pick(SHIRT.slice(6))); put(3, pick(r() < 0.5 ? DENIM : TROUSER)); beard(); if (wear('gamcha', 0.12)) { put(4, CREAM, PAT.gamcha); put(9, hex(0x9c2f2b)); } put(5, pick(PLASTIC)); }
  else if (look === 'student') { put(2, pick(HOOD)); put(3, pick(DENIM)); wear('glasses', 0.35); if (wear('bag', 0.75)) walk = r() < 0.65 ? C.WalkStrap : C.Walk; }
  else if (look === 'panjabi') { const c = old ? PANJABI[Math.floor(r() * 3)] : pick(PANJABI); put(2, c, u < 0.25 ? PAT.stripe : 0, CUT.panjabi); put(8, darker(c, 0.75)); put(3, r() < 0.7 ? hex(0xe6e2d6) : pick(TROUSER)); if (!wear('beard', old ? 0.92 : 0.45)) { /* clean */ } wear('cap', old ? 0.85 : 0.4); wear('glasses', old ? 0.45 : 0.15); if (wear('shawl', old ? 0.45 : 0.2)) { put(4, pick(WINTER), r() < 0.5 ? PAT.check : PAT.knit); put(9, darker(CREAM, 0.5)); } if (old) { walk = C.WalkBack; stand = C.StandBack; } }
  else if (look === 'worker') { put(2, r() < 0.7 ? hex(0xd9d5c8) : pick(HOOD)); put(3, pick(LUNGI), PAT.lungi); put(9, CREAM); wear('tash', 0.5); if (p.kind === 'one' && wear('basket', 0.45)) { walk = C.WalkHead; stand = C.StandHead; free = false; put(4, CREAM, PAT.gamcha); put(9, hex(0x9c2f2b)); } else if (wear('gamcha', 0.75)) { put(4, CREAM, PAT.gamcha); put(9, hex(0x9c2f2b)); } put(5, pick(PLASTIC)); }
  else if (look === 'lungi') { put(2, pick(SHIRT), u < 0.4 ? PAT.check : u < 0.6 ? PAT.stripe : 0, CUT.shirt); put(8, pick(SHIRT.slice(6))); put(3, pick(LUNGI), PAT.lungi); beard(); wear('cap', old ? 0.6 : 0.12); if (wear('gamcha', 0.35)) put(4, CREAM, PAT.gamcha); put(9, hex(0xa8453a)); put(5, pick(PLASTIC)); if (old) { walk = C.WalkBack; stand = C.StandBack; } }
  else if (look === 'teaboy') { put(2, pick(HOOD), u < 0.5 ? PAT.stripe : 0); put(8, CREAM); put(3, pick(DENIM)); mask |= 1 << ex.carrier; walk = C.WalkCarry; stand = C.StandCarry; free = false; put(5, pick(PLASTIC)); }
  else if (look === 'blazer') { put(2, pick(BLAZER), r() < 0.3 ? PAT.knit : 0); put(3, pick(TROUSER)); put(7, pick(SHIRT.slice(0, 6))); wear('glasses', 0.4); wear('tash', 0.35); wear('beard', 0.15); }
  else if (look === 'kameez') { const c = pick(KAMEEZ), o = pick(KAMEEZ); put(2, c, u < 0.45 ? PAT.print : u < 0.6 ? PAT.jamdani : 0); put(8, r() < 0.5 ? CREAM : darker(o, 0.9)); put(3, r() < 0.5 ? darker(c, 0.6) : r() < 0.5 ? hex(0xe2ddd0) : pick(TROUSER)); put(4, o, r() < 0.35 ? PAT.print : 0); put(9, CREAM); put(7, pick(ZARI)); wear('bag', 0.6); wear('glasses', 0.2); if (!wear('braid', 0.55)) mask |= 1 << ex.bun; }
  else if (look === 'hijab') { const c = pick(KAMEEZ); put(2, darker(c, 0.75), u < 0.45 ? PAT.print : 0); put(8, CREAM); put(3, pick(TROUSER)); put(4, pick(HIJAB)); put(9, CREAM); wear('bag', 0.6); wear('glasses', 0.25); }
  else if (look === 'sari') { const c = pick(SARI), z = pick(ZARI); put(2, c, u < 0.5 ? PAT.jamdani : u < 0.7 ? PAT.stripe : 0); put(8, r() < 0.5 ? z : darker(c, 0.55)); put(4, r() < 0.5 ? darker(c, 0.45) : z); put(7, z); wear('bag', 0.5); wear('glasses', old ? 0.4 : 0.12); }
  else if (look === 'burqa') { const c = pick(BURQA); put(2, c); put(4, r() < 0.65 ? c : pick(HIJAB)); wear('bag', 0.6); wear('niqab', 0.45); }
  else { const q = UNIFORM[Math.floor(rc() * UNIFORM.length)]; if (look === 'pupil') { put(2, q[0], 0, CUT.shirt); put(8, darker(q[0], 0.7)); put(3, q[1]); } else { put(2, q[2]); put(3, q[3]); put(4, q[3]); } put(5, LEATHER[2]); }
  if (p.kind === 'child') { walk = C.WalkLead; stand = C.StandLead; free = false; } else if (p.kind === 'one' && free && walk === C.Walk && !old) { const k = r(); if (k < 0.1) walk = C.WalkPhone; else if (k < 0.17) walk = C.WalkCall; }
  return { look, rig, scale, mask, walk, stand, free, col };
}
