/** Round and arched work for the city's landmarks: curved walls, domes, arcades, columns, chhatris, vaults. Placed through the helpers in kit.ts. */
import type { Piece } from './pieces';
import type { Mesher, V } from './mesh';

const TAU = Math.PI * 2;
export const DOMES = ['hemi', 'onion', 'bulb', 'cone', 'bangla'] as const;
export const ARCHES = ['round', 'pointed', 'cusped', 'segment', 'flat'] as const;
export const PILLARS = ['plain', 'tuscan', 'lotus', 'square', 'octagon'] as const;

/** Dome outline as [radius, height] pairs for r = 1, h = 1. */
function domeLine(kind: number, n: number): [number, number][] {
  const o: [number, number][] = [];
  if (kind === 3) return [[1, 0], [0, 1]];
  if (kind === 4) return [[1, 0], [0.9, 0.3], [0.68, 0.6], [0.36, 0.86], [0, 1]]; // swept hut roof
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (kind === 0) { const a = (t * Math.PI) / 2; o.push([i === n ? 0 : Math.cos(a), Math.sin(a)]); continue; }
    // swelling belly, then a curve that turns outward again before the tip
    const belly = kind === 1 ? 0.16 : 0.07, y = t, r = t < 0.36 ? 1 + belly * Math.sin((t / 0.36) * (Math.PI / 2)) : (1 + belly) * Math.pow(Math.cos(((t - 0.36) / 0.64) * (Math.PI / 2)), kind === 1 ? 0.95 : 0.72);
    o.push([i === n ? 0 : r, y]);
  }
  return o;
}
/** Surface of revolution, smooth both ways, from [radius, y] pairs. inside: seen from within. */
function round(M: Mesher, y0: number, line: [number, number][], n: number, inside = false) {
  const s = M.sc || 1, nrm = line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1; return [dh / l, -dr / l]; });
  let run = 0; const R = Math.max(...line.map((q) => q[0])), su = Math.max(1, Math.round((TAU * R) / s));
  for (let j = 0; j < line.length - 1; j++) {
    const [r0, h0] = line[j], [r1, h1] = line[j + 1], dl = Math.hypot(r1 - r0, h1 - h0), tip = r1 < 2e-3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, P = (q: number, r: number, h: number): V => [Math.sin(q) * r, y0 + h, Math.cos(q) * r], N = (q: number, k: number): V => { const d = inside ? -1 : 1; return [Math.sin(q) * nrm[k][0] * d, nrm[k][1] * d, Math.cos(q) * nrm[k][0] * d]; };
      const u0 = (i / n) * su, u1 = ((i + 1) / n) * su, v0 = run / s, v1 = (run + dl) / s;
      if (inside) M.quad(P(b, r0, h0), P(a, r0, h0), P(a, r1, h1), P(tip ? a : b, r1, h1), { uv: [u1, v0, u0, v0, u0, v1, u1, v1], n: [N(b, j), N(a, j), N(a, j + 1), N(b, j + 1)] });
      else M.quad(P(a, r0, h0), P(b, r0, h0), P(b, r1, h1), P(tip ? b : a, r1, h1), { uv: [u0, v0, u1, v0, u1, v1, u0, v1], n: [N(a, j), N(b, j), N(b, j + 1), N(a, j + 1)] });
    }
    run += dl;
  }
}
/** Gilt knob and spire; style 2 carries a crescent. */
function finial(M: Mesher, y: number, s: number, style: number) {
  M.paint(0xd2a640, 0.35, 'metal', 0.6);
  M.lathe(0, y - 0.04 * s, 0, [[0.1 * s, 0], [0.2 * s, 0.14 * s], [0.07 * s, 0.3 * s], [0.13 * s, 0.42 * s], [0.035 * s, 0.56 * s], [0, (style === 2 ? 0.95 : 1.25) * s]], 6);
  if (style !== 2 || M.far) return;
  const c = y + 1.12 * s, R = 0.24 * s, n = 9;
  for (let i = 0; i < n; i++) {
    const P = (q: number, inner: boolean): V => { const a = -Math.PI * 1.36 + (q / n) * Math.PI * 1.72 + Math.PI / 2 + Math.PI * 0.5; return inner ? [Math.cos(a) * R * 0.78, c + Math.sin(a) * R * 0.78 + R * 0.2, 0] : [Math.cos(a) * R, c + Math.sin(a) * R, 0]; };
    M.quad(P(i, false), P(i + 1, false), P(i + 1, true), P(i, true), { both: true });
  }
}
/** Height of an arch head above its springing at u in [-1, 1] across the opening, as a share of the rise. */
function archY(kind: number, u: number): number {
  const a = Math.abs(u);
  if (kind === 4) return a > 0.999 ? 0 : 1;
  if (kind === 1) { const x = a * 0.5 + 0.5, m = Math.sqrt(1 - 0.25); return Math.sqrt(Math.max(0, 1 - x * x)) / m; } // two centres
  if (kind === 2) { const base = Math.sqrt(Math.max(0, 1 - (a * 0.5 + 0.5) ** 2)) / Math.sqrt(0.75), lobe = Math.abs(Math.sin(a * Math.PI * 3.5)); return Math.max(0, base - 0.13 * (1 - lobe) * (a > 0.02 ? 1 : 0)); }
  if (kind === 3) return 1 - a * a;
  return Math.sqrt(Math.max(0, 1 - a * a));
}

export const PIECES3: Record<string, Piece> = {
  /** a: inner r, outer r, height, a0, a1, sides, caps (1 = close the ends). Smooth round wall, ring slab or kerb. */
  tube(M, p) {
    const [r0, r1, h, a0, a1, n, caps] = p.a!; M.kind('main'); M.mat(p.m!, p.tint ?? 1);
    const s = M.sc || 1, step = (a1 - a0) / n;
    for (let i = 0; i < n; i++) {
      const a = a0 + i * step, b = a + step, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), P = (r: number, S: number, C: number, y: number): V => [S * r, y, C * r];
      const u0 = (a * r1) / s, u1 = (b * r1) / s, v = h / s, no: V[] = [[sa, 0, ca], [sb, 0, cb], [sb, 0, cb], [sa, 0, ca]];
      M.quad(P(r1, sa, ca, 0), P(r1, sb, cb, 0), P(r1, sb, cb, h), P(r1, sa, ca, h), { uv: [u0, 0, u1, 0, u1, v, u0, v], n: no });
      if (r0 > 0.01) M.quad(P(r0, sb, cb, 0), P(r0, sa, ca, 0), P(r0, sa, ca, h), P(r0, sb, cb, h), { uv: [u1, 0, u0, 0, u0, v, u1, v], n: [no[1], no[0], no[0], no[1]].map((q) => [-q[0], 0, -q[2]] as V) });
      const flat = (...q: V[]) => q.flatMap((v) => [v[0] / s, v[2] / s]), t: [V, V, V, V] = [P(r1, sa, ca, h), P(r1, sb, cb, h), P(r0, sb, cb, h), P(r0, sa, ca, h)], u: [V, V, V, V] = [P(r1, sb, cb, 0), P(r1, sa, ca, 0), P(r0, sa, ca, 0), P(r0, sb, cb, 0)];
      M.quad(...t, { uv: flat(...t) }); M.quad(...u, { uv: flat(...u) });
    }
    if (caps) for (const [a, d] of [[a0, 0], [a1, 1]]) { const S = Math.sin(a), C = Math.cos(a), A: V = [S * r0, 0, C * r0], B: V = [S * r1, 0, C * r1], D: V = [S * r1, h, C * r1], E: V = [S * r0, h, C * r0]; if (d) M.quad(B, A, E, D); else M.quad(A, B, D, E); }
  },
  /** a: r, h, kind, ribs, finial, inside, sides */
  dome(M, p) {
    const [r, h, kind, ribs, fin, inside, n0] = p.a!, n = ribs || n0 || (r > 6 ? 32 : r > 2.5 ? 24 : 14), steps = kind === 0 ? (r > 4 ? 8 : 6) : 10; M.kind('main'); M.mat(p.m!, p.tint ?? 1);
    const line = domeLine(kind, M.far ? 6 : steps).map(([a, b]) => [a * r, b * h] as [number, number]);
    const sides = M.far ? Math.min(n, 14) : n; if (kind === 3 || ribs) M.lathe(0, 0, 0, line, sides); else round(M, 0, line, sides);
    if (inside && !M.far) round(M, 0, line.map(([q, y]) => [q * 0.97, y * 0.97]), sides, true);
    if (ribs) { M.kind('detail'); M.mat(p.m!, (p.tint ?? 1) * 0.9); for (let i = 0; i < ribs; i++) { const a = (i / ribs) * TAU; for (let j = 0; j < line.length - 1; j++) M.bar([Math.sin(a) * line[j][0], line[j][1], Math.cos(a) * line[j][0]], [Math.sin(a) * line[j + 1][0], line[j + 1][1], Math.cos(a) * line[j + 1][0]], Math.max(0.025, r * 0.018), 3); } }
    if (fin) { M.kind('main'); finial(M, h, Math.min(2.2, Math.max(0.5, r * 0.42)), fin); }
  },
  /** a: width, height, openings, pier width, wall thickness, arch kind, sill, springing height, crown height, moulding (0/1). Outer face z = 0, wall in [-t, 0]. */
  arcade(M, p) {
    const [w, h, n, pier, t, kind, sill, spring, crown, trim] = p.a!, tint = p.tint ?? 1, m = p.m!, bw = w / n, ow = bw - pier, rise = crown - spring;
    M.kind('main'); M.mat(m, tint); const s = 1 / (M.sc || 1);
    const K = kind === 4 ? 1 : kind === 2 ? 28 : 12;
    // every face is projected flat, so brick courses run through
    const F = (x0: number, x1: number, y0: number, y1: number, y2: number, y3: number) => { // strip x0..x1, bottom y0,y1 (left,right), top y2,y3
      M.quad([x0, y0, 0], [x1, y1, 0], [x1, y3, 0], [x0, y2, 0], { uv: [x0 * s, y0 * s, x1 * s, y1 * s, x1 * s, y3 * s, x0 * s, y2 * s] });
      M.quad([x1, y1, -t], [x0, y0, -t], [x0, y2, -t], [x1, y3, -t], { uv: [-x1 * s, y1 * s, -x0 * s, y0 * s, -x0 * s, y2 * s, -x1 * s, y3 * s] });
    };
    for (let i = 0; i <= n; i++) { // piers, half ones at the ends
      const c = -w / 2 + i * bw, x0 = Math.max(-w / 2, c - pier / 2), x1 = Math.min(w / 2, c + pier / 2); F(x0, x1, 0, 0, h, h);
      if (i > 0) M.quad([x0, sill, -t], [x0, sill, 0], [x0, spring, 0], [x0, spring, -t]);
      if (i < n) M.quad([x1, sill, 0], [x1, sill, -t], [x1, spring, -t], [x1, spring, 0]);
    }
    for (const e of [-1, 1]) if (e < 0) M.quad([-w / 2, 0, -t], [-w / 2, 0, 0], [-w / 2, h, 0], [-w / 2, h, -t]); else M.quad([w / 2, 0, 0], [w / 2, 0, -t], [w / 2, h, -t], [w / 2, h, 0]);
    M.quad([-w / 2, h, 0], [w / 2, h, 0], [w / 2, h, -t], [-w / 2, h, -t]);
    for (let i = 0; i < n; i++) {
      const c = -w / 2 + (i + 0.5) * bw;
      if (sill > 0.01) { F(c - ow / 2, c + ow / 2, 0, 0, sill, sill); M.quad([c - ow / 2, sill, 0], [c + ow / 2, sill, 0], [c + ow / 2, sill, -t], [c - ow / 2, sill, -t]); }
      if (M.far && kind !== 4) { // four chords, each half of the spandrel one fan
        const P = [0, 1, 2, 3, 4].map((q) => { const u = -Math.cos((q * Math.PI) / 4); return [c + (u * ow) / 2, spring + archY(kind, q === 2 ? 0 : u) * rise] as const; }), T = [[c - ow / 2, h], [c + ow / 2, h]] as const;
        for (const z of [0, -t]) for (const f of [[T[0], P[0], P[1], P[2]], [T[1], P[2], P[3], P[4]], [T[0], P[2], T[1], T[1]]]) { const l = z ? [f[0], f[3], f[2], f[1]] : f, g = z ? -s : s; M.quad([l[0][0], l[0][1], z], [l[1][0], l[1][1], z], [l[2][0], l[2][1], z], [l[3][0], l[3][1], z], { uv: l.flatMap((v) => [v[0] * g, v[1] * s]) }); }
        for (let q = 0; q < 4; q++) M.quad([P[q][0], P[q][1], -t], [P[q + 1][0], P[q + 1][1], -t], [P[q + 1][0], P[q + 1][1], 0], [P[q][0], P[q][1], 0]);
        continue;
      }
      for (let q = 0; q < K; q++) {
        const u0 = -1 + (2 * q) / K, u1 = -1 + (2 * (q + 1)) / K, x0 = c + (u0 * ow) / 2, x1 = c + (u1 * ow) / 2, y0 = kind === 4 ? crown : spring + archY(kind, u0) * rise, y1 = kind === 4 ? crown : spring + archY(kind, u1) * rise;
        F(x0, x1, y0, y1, h, h); M.quad([x0, y0, -t], [x1, y1, -t], [x1, y1, 0], [x0, y0, 0]);
      }
    }
    if (!trim) return;
    M.kind('detail'); M.mat(p.t ? (p.t as never) : m, p.t ? tint : tint * 1.08);
    for (let i = 0; i < n; i++) {
      const c = -w / 2 + (i + 0.5) * bw, e = 0.11, k2 = 12;
      if (kind !== 4) for (let q = 0; q < k2; q++) { const P = (u: number, g: number): V => { const U = -1 + (2 * u) / k2; return [c + U * (ow / 2 + g), spring + archY(kind === 2 ? 1 : kind, U) * (rise + g), 0]; }, a = P(q, 0.02), b = P(q + 1, 0.02), d = P(q + 1, 0.16), f = P(q, 0.16), Z = (v: V, z: number): V => [v[0], v[1], z]; M.quad(Z(a, e), Z(b, e), Z(d, e), Z(f, e)); M.quad(Z(f, e), Z(d, e), Z(d, 0), Z(f, 0)); M.quad(Z(a, 0), Z(b, 0), Z(b, e), Z(a, e)); }
    }
    for (let i = 0; i <= n; i++) { const end = i === 0 ? 1 : i === n ? -1 : 0, x = -w / 2 + i * bw + end * (pier / 4 + 0.03), pw = end ? pier / 2 + 0.06 : pier + 0.12; M.box(x, spring - 0.1, 0.05, pw, 0.13, 0.12, 'z'); M.box(x, 0, 0.04, pw, 0.28, 0.1, 'z'); }
    M.box(0, h - 0.12, 0.05, w + 0.1, 0.12, 0.13, 'z');
  },
  /** a: height, radius at the foot, style */
  pillar(M, p) {
    const [h, r, st] = p.a!, sq = st === 3, n = sq ? 4 : st === 4 ? 8 : r > 0.6 ? 18 : 12, a0 = sq ? Math.PI / 4 : 0, R = sq ? r * Math.SQRT2 : r; M.kind('main'); M.mat(p.m!, p.tint ?? 1);
    if (st === 0) { M.lathe(0, 0, 0, [[R, 0], [R, h]], n, !sq); return; }
    const b = Math.min(0.5, h * 0.1), c = Math.min(0.45, h * 0.1), top = R * (sq || st === 4 ? 1 : 0.86);
    M.lathe(0, b, 0, [[R, 0], [top, h - b - c]], n, !sq && st !== 4, a0);
    M.kind('detail');
    M.box(0, 0, 0, r * 2.7, b * 0.45, r * 2.7, 'y');
    if (st === 2) { M.lathe(0, b * 0.45, 0, [[R * 1.05, 0], [R * 1.32, b * 0.25], [R, b * 0.6]], n, false, a0); M.lathe(0, h - c, 0, [[top, 0], [R * 1.05, c * 0.25], [R * 1.5, c * 0.7], [R * 1.5, c * 0.72]], 8, false); }
    else { M.lathe(0, b * 0.45, 0, [[R * 1.24, 0], [R * 1.24, b * 0.25], [R, b * 0.56]], n, false, a0); M.lathe(0, h - c, 0, [[top, 0], [R * 1.22, c * 0.55], [R * 1.22, c * 0.66]], n, false, a0); }
    M.box(0, h - c * 0.36, 0, r * 2.8, c * 0.36, r * 2.8, 'Y');
  },
  /** a: across, column height, sides, roof (0 dome, 1 flat, 2 pyramid, 3 bangla), eave, dome kind. m columns, t roof material */
  chhatri(M, p) {
    const [w, h, n, roof, eave, kind] = p.a!, tint = p.tint ?? 1, R = w / 2 / Math.cos(Math.PI / n), a0 = Math.PI / n, cr = Math.max(0.07, w * 0.045); M.kind('main'); M.mat(p.m!, tint);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU, b = a0 + ((i + 1) / n) * TAU, r = R - cr * 1.6, x = Math.sin(a) * r, z = Math.cos(a) * r, x2 = Math.sin(b) * r, z2 = Math.cos(b) * r; M.lathe(x, 0, z, [[cr * 1.5, 0], [cr, h * 0.12], [cr * 0.9, h * 0.8], [cr * 1.6, h * 0.92], [cr * 1.6, h * 0.93]], 6);
      // lintel with a shallow arch under it
      const L = Math.hypot(x2 - x, z2 - z), yaw = Math.atan2(-(z2 - z), x2 - x), m = M.far ? 1 : 6;
      M.sub((x + x2) / 2, 0, (z + z2) / 2, yaw, 0, 0, () => { const T = cr * 1.7; for (let q = 0; q < m; q++) { const u0 = -1 + (2 * q) / m, u1 = -1 + (2 * (q + 1)) / m, y0 = h * (0.8 + 0.11 * archY(1, u0)), y1 = h * (0.8 + 0.11 * archY(1, u1)), A = (u0 * L) / 2, B = (u1 * L) / 2; M.quad([A, y0, T / 2], [B, y1, T / 2], [B, h, T / 2], [A, h, T / 2]); M.quad([B, y1, -T / 2], [A, y0, -T / 2], [A, h, -T / 2], [B, h, -T / 2]); M.quad([A, y0, -T / 2], [B, y1, -T / 2], [B, y1, T / 2], [A, y0, T / 2]); } });
    }
    const m2 = (p.t as never) || p.m!, E = R + eave / Math.cos(Math.PI / n);
    M.lathe(0, h - 0.05, 0, [[0, 0], [E * 0.985, -0.1], [E, -0.06], [R * 0.95, 0.12], [R * 0.95, 0.22], [0, 0.22]], n, false, a0);
    M.mat(m2, tint); const y = h + 0.17;
    if (roof === 0) { const d = w * 0.44; M.cyl(0, y, 0, d * 1.02, d, w * 0.1, 16, 1); const line = domeLine(kind, M.far ? 5 : 8).map(([a, b]) => [a * d, b * w * (kind === 1 ? 0.66 : 0.5)] as [number, number]); round(M, y + w * 0.1, line, M.far ? 8 : 16); finial(M, y + w * 0.1 + w * (kind === 1 ? 0.66 : 0.5), Math.max(0.35, w * 0.2), 1); }
    else if (roof === 2) M.lathe(0, y, 0, [[E * 0.96, 0], [0, w * 0.42]], n, false, a0);
    else if (roof === 3) M.lathe(0, y, 0, [[E * 0.98, -0.06], [E * 0.86, w * 0.14], [E * 0.6, w * 0.28], [E * 0.3, w * 0.37], [0, w * 0.4]], n, false, a0);
  },
  /** a: length along X, span along Z, rise, thickness, sides, ends (1 = closed). Springs at y = 0. */
  vault(M, p) {
    const [w, d, rise, t, n, ends] = p.a!, tint = p.tint ?? 1; M.kind('main'); M.mat(p.m!, tint);
    const R = (d * d) / (8 * rise) + rise / 2, half = Math.asin(Math.min(1, d / 2 / R)) * (rise > d / 2 ? -1 : 1) + (rise > d / 2 ? Math.PI : 0), cy = rise - R, k = M.far ? Math.max(4, n >> 1) : n, s = M.sc || 1;
    const P = (x: number, i: number, r: number): V => { const a = -half + (2 * half * i) / k; return [x, cy + Math.cos(a) * r, -Math.sin(a) * r]; }, N = (i: number, q: number): V => { const a = -half + (2 * half * i) / k; return [0, Math.cos(a) * q, -Math.sin(a) * q]; };
    for (let i = 0; i < k; i++) {
      const v0 = ((i / k) * 2 * half * R) / s, v1 = (((i + 1) / k) * 2 * half * R) / s;
      M.quad(P(-w / 2, i, R), P(w / 2, i, R), P(w / 2, i + 1, R), P(-w / 2, i + 1, R), { uv: [0, v0, w / s, v0, w / s, v1, 0, v1], n: [N(i, 1), N(i, 1), N(i + 1, 1), N(i + 1, 1)] });
      M.quad(P(w / 2, i, R - t), P(-w / 2, i, R - t), P(-w / 2, i + 1, R - t), P(w / 2, i + 1, R - t), { uv: [w / s, v0, 0, v0, 0, v1, w / s, v1], n: [N(i, -1), N(i, -1), N(i + 1, -1), N(i + 1, -1)] });
      M.quad(P(w / 2, i, R - t), P(w / 2, i + 1, R - t), P(w / 2, i + 1, R), P(w / 2, i, R)); M.quad(P(-w / 2, i + 1, R - t), P(-w / 2, i, R - t), P(-w / 2, i, R), P(-w / 2, i + 1, R));
      if (ends) { const c: V = [0, 0, 0]; for (const e of [-1, 1]) { const x = e * (w / 2 - 0.06), a = P(x, i, R - t * 0.5), b = P(x, i + 1, R - t * 0.5); c[0] = x; if (e > 0) M.tri([...c] as V, a, b, true); else M.tri([...c] as V, b, a, true); } }
    }
  },
};
