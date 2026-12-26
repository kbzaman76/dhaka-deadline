/** Private rooms: the codes, and the rules that let a handful of friends find each other. */
const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // nothing that looks like something else; 31 characters, a prime
export const CODE_LEN = 6;
/**
 * Five characters are random, the sixth is worked out from them the way book numbers do it. With a prime number of
 * characters every single wrong one and every swapped pair is noticed, so a typing mistake never opens an empty room.
 */
const sum = (s: string) => { let n = 0; for (let i = 0; i < CODE_LEN; i++) { const v = ABC.indexOf(s[i]); if (v < 0) return -1; n += v * (CODE_LEN - i); } return n % ABC.length; };
export const goodCode = (s: string) => s.length === CODE_LEN && sum(s) === 0;
export function newCode(): string {
  let s = '';
  while (s.length < CODE_LEN - 1) for (const b of crypto.getRandomValues(new Uint8Array(8))) if (b < 248 && s.length < CODE_LEN - 1) s += ABC[b % 31];
  return s + ABC[(31 - sum(s + ABC[0])) % 31];
}
/** What somebody typed or pasted, be it the code or the whole link; '' when there is no real code in it. */
export function readCode(v: string): string {
  const link = /[?&]room=([^&#\s]*)/i.exec(v), s = (link ? link[1] : v).replace(/[\u09e6-\u09ef]/g, (c) => String(c.charCodeAt(0) - 0x9e6)).replace(/[\s-]/g, '').toUpperCase();
  return goodCode(s) ? s : '';
}

/** So few that they might never meet: everybody then sees everybody for a moment, again and again. */
export const FEW = 6;
const SHOW_EVERY = 25, SHOW_FOR = 3;
export const shown = (now: number, alive: number) => alive > 1 && alive <= FEW && now % SHOW_EVERY < SHOW_FOR;
