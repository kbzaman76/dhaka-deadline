/** A handful of named numbers and typed arrays as one run of bytes. Same bytes of neighbouring values lie side by side, which packs better. */
export type Arrays = Record<string, number | Int8Array | Uint8Array | Int16Array | Uint16Array | Int32Array | Float32Array>;
const KINDS = { Int8Array, Uint8Array, Int16Array, Uint16Array, Int32Array, Float32Array } as const;
export function packArrays(o: Arrays): Uint8Array {
  const head: [string, string, number][] = [], bufs: Uint8Array[] = []; let n = 0;
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'number') { head.push([k, '', v]); continue; }
    const w = v.BYTES_PER_ELEMENT, s = new Uint8Array(v.buffer, v.byteOffset, v.byteLength), d = new Uint8Array(s.length); for (let b = 0, q = 0; b < w; b++) for (let i = b; i < s.length; i += w) d[q++] = s[i];
    head.push([k, v.constructor.name, v.length]); bufs.push(d); n += d.length;
  }
  const t = new TextEncoder().encode(JSON.stringify(head)), out = new Uint8Array(4 + t.length + n); new DataView(out.buffer).setUint32(0, t.length, true); out.set(t, 4);
  let at = 4 + t.length; for (const b of bufs) { out.set(b, at); at += b.length; } return out;
}
export function unpackArrays(b: Uint8Array): Arrays {
  const n = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(0, true), out: Arrays = {}; let at = 4 + n;
  for (const [k, kind, len] of JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))) as [string, string, number][]) {
    if (!kind) { out[k] = len; continue; }
    const A = KINDS[kind as keyof typeof KINDS], v = new A(len), d = new Uint8Array(v.buffer), w = A.BYTES_PER_ELEMENT; for (let q = 0; q < w; q++) for (let i = q; i < d.length; i += w) d[i] = b[at++]; out[k] = v;
  }
  if (at !== b.length) throw new Error('arrays: cut short'); return out;
}
