/** Normals with creases, worked out when the people file is opened (the file carries none: that halves it). Also used by dev/people-build.ts. */
export interface Shaded { /** source vertex of every new vertex */ from: Uint16Array; nr: Int8Array; index: Uint16Array; n: number }
/** p: stride 4, any unit. Faces that meet at less than the angle of `cos` share a soft normal; larger faces weigh more. */
export function shade(p: ArrayLike<number>, tri: ArrayLike<number>, cos = 0.64): Shaded {
  const V = p.length >> 2, T = (tri.length / 3) | 0, pid = new Int32Array(V).fill(-1), seen = new Map<number, number>(), fn = new Float32Array(T * 3), ar = new Float32Array(T); let P = 0;
  for (let i = 0; i < T * 3; i++) { const v = tri[i]; if (pid[v] >= 0) continue; const k = (p[v * 4] + 32768) * 4294967296 + (p[v * 4 + 1] + 32768) * 65536 + p[v * 4 + 2] + 32768; let r = seen.get(k); if (r === undefined) { r = P++; seen.set(k, r); } pid[v] = r; }
  const start = new Int32Array(P + 1), at = new Int32Array(T * 3); for (let i = 0; i < T * 3; i++) start[pid[tri[i]] + 1]++; for (let i = 0; i < P; i++) start[i + 1] += start[i];
  const fill = start.slice(); for (let i = 0; i < T * 3; i++) at[fill[pid[tri[i]]]++] = (i / 3) | 0;
  for (let t = 0; t < T; t++) { const a = tri[t * 3] * 4, b = tri[t * 3 + 1] * 4, c = tri[t * 3 + 2] * 4, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z) || 1; fn[t * 3] = x / l; fn[t * 3 + 1] = y / l; fn[t * 3 + 2] = z / l; ar[t] = Math.sqrt(l); }
  const from = new Uint16Array(T * 3), nr = new Int8Array(T * 12), index = new Uint16Array(T * 3), head = new Int32Array(V).fill(-1), next = new Int32Array(T * 3); let n = 0;
  for (let i = 0; i < T * 3; i++) {
    const v = tri[i], t = ((i / 3) | 0) * 3, fx = fn[t], fy = fn[t + 1], fz = fn[t + 2]; let x = 0, y = 0, z = 0;
    for (let q = start[pid[v]], e = start[pid[v] + 1]; q < e; q++) { const f = at[q] * 3; if (fn[f] * fx + fn[f + 1] * fy + fn[f + 2] * fz > cos) { const w = ar[at[q]]; x += fn[f] * w; y += fn[f + 1] * w; z += fn[f + 2] * w; } }
    const l = 127 / (Math.sqrt(x * x + y * y + z * z) || 1); x = Math.round(x * l); y = Math.round(y * l); z = Math.round(z * l);
    let r = head[v]; while (r >= 0 && (Math.abs(nr[r * 4] - x) > 9 || Math.abs(nr[r * 4 + 1] - y) > 9 || Math.abs(nr[r * 4 + 2] - z) > 9)) r = next[r];
    if (r < 0) { r = n++; from[r] = v; nr[r * 4] = x; nr[r * 4 + 1] = y; nr[r * 4 + 2] = z; next[r] = head[v]; head[v] = r; }
    index[i] = r;
  }
  return { from: from.slice(0, n), nr: nr.slice(0, n * 4), index, n };
}
