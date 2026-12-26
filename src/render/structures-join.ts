/** Joins what two workers made of the open buildings. In a file of its own: the first script of the page needs it, but not the builder behind it. */
import { signKey } from '../../shared/map/structures/sign-key';
import type { Base } from './structures-data';

/** Puts the props to the walls. Boards that say the same share one painting again. */
export function joinBase(a: Base, b: Base): Base {
  const at = new Map(a.defs.map((d, i) => [signKey(d.t, d.ar), i])), defs = a.defs.map((d) => ({ ...d }));
  const to = b.defs.map((d) => { const k = signKey(d.t, d.ar), i = at.get(k); if (i === undefined) { at.set(k, defs.length); return defs.push({ ...d }) - 1; } defs[i].h = Math.max(defs[i].h, d.h); return i; });
  for (const c of b.signs) for (let o = 0; o < c.nv * 4; o += 4) { const i = to[c.col[o] | (c.col[o + 1] << 8)]; c.col[o] = i & 255; c.col[o + 1] = i >> 8; }
  const l = [...a.signs, ...b.signs], n = l.reduce((k, c) => k + c.nv, 0), all = <T extends Float32Array | Int8Array | Uint8Array>(k: 'pos' | 'uv' | 'nor' | 'lm' | 'col' | 'dat', out: T): T => { let o = 0; for (const c of l) { out.set(c[k], o); o += c[k].length; } return out; };
  const idx = new Uint32Array(l.reduce((k, c) => k + c.ni, 0)); { let o = 0, v0 = 0; for (const c of l) { for (let i = 0; i < c.ni; i++) idx[o++] = c.idx[i] + v0; v0 += c.nv; } }
  const signs = l.length ? [{ ...l[0], nv: n, ni: idx.length, pos: all('pos', new Float32Array(n * 3)), uv: all('uv', new Float32Array(n * 2)), nor: all('nor', new Int8Array(n * 4)), lm: all('lm', new Uint8Array(n * 4)), col: all('col', new Uint8Array(n * 4)), dat: all('dat', new Uint8Array(n * 4)), idx: n < 65535 ? new Uint16Array(idx) : idx, min: [0, 1, 2].map((k) => Math.min(...l.map((c) => c.min[k]))), max: [0, 1, 2].map((k) => Math.max(...l.map((c) => c.max[k]))) }] : [];
  return { ...a, batches: [...a.batches, ...b.batches], signs, defs };
}
