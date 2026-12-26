/**
 * Loot, grenades, airdrop, plane, crown -> public/models/items.glb (meshopt). Everything is modelled here from bevelled
 * primitives with the same baking as the guns, so it all shares one material.   node tools/build-items.mjs
 */
import { V, bake, box, lathe, prism, tf, writeGlb } from './lib-mesh.mjs';
// [hex, metal, rough, wear, kind]   kind 0 metal, 1 wood, 2 paint / polymer / cloth, 3 glass, 4 glows
const M = {
  olive: ['#5c6640', 0.15, 0.55, 0.8, 2], oliveDk: ['#434b2e', 0.15, 0.6, 0.75, 2], steel: ['#6a6f75', 0.7, 0.35, 0.6, 0], dark: ['#1d1f22', 0.3, 0.5, 0.6, 0], yellow: ['#d9a423', 0.05, 0.5, 0.4, 2],
  brass: ['#c1913f', 0.85, 0.3, 0.4, 0], copper: ['#a65c34', 0.8, 0.35, 0.3, 0], white: ['#dcdfda', 0.0, 0.45, 0.35, 2], whiteDk: ['#a9afad', 0.0, 0.5, 0.3, 2], red: ['#c8281e', 0.0, 0.45, 0.2, 2],
  khaki: ['#8a7c58', 0.0, 0.85, 0.25, 2], khakiDk: ['#665b40', 0.0, 0.88, 0.25, 2], navy: ['#3d5068', 0.0, 0.8, 0.3, 2], navyDk: ['#2a3747', 0.0, 0.82, 0.3, 2], black: ['#25272b', 0.05, 0.6, 0.5, 2], plate: ['#3a3e44', 0.35, 0.42, 0.7, 2], amber: ['#e08a1e', 0.0, 0.35, 0.1, 2],
  helmet: ['#4f5a3c', 0.1, 0.5, 0.7, 2], strap: ['#2f2c26', 0.0, 0.8, 0.1, 2], teal: ['#4b6a70', 0.25, 0.45, 0.7, 2], glass: ['#8fb3bd', 0.2, 0.12, 0, 3],
  time: ['#39ff88', 0, 0.3, 0, 4], timeDk: ['#1f9e58', 0, 0.3, 0, 4], bronze: ['#8a6a38', 0.75, 0.35, 0.8, 0], gold: ['#f0b32c', 0.9, 0.22, 0.4, 0], ruby: ['#b3202c', 0.3, 0.12, 0, 3],
  crate: ['#3f5a66', 0.15, 0.55, 0.9, 2], crateDk: ['#2c4049', 0.15, 0.6, 0.8, 2], frame: ['#c9a13a', 0.2, 0.5, 0.8, 2], foam: ['#20211f', 0, 0.95, 0, 2], hull: ['#8e9aa0', 0.25, 0.45, 0.2, 2], hullDk: ['#5b676e', 0.25, 0.5, 0.2, 2], belly: ['#b7bfc0', 0.2, 0.5, 0.1, 2],
  chuteA: ['#d8542c', 0, 0.8, 0, 2], chuteB: ['#e9dfca', 0, 0.8, 0, 2], chuteIn: ['#8a4a34', 0, 0.9, 0, 2], cord: ['#cfc8b8', 0, 0.9, 0, 2],
};
const m4 = (s) => s.flat(Infinity);
const up = tf((v) => v.set(-v.y, v.x, v.z)); // lathe along X -> standing on Y
const mv = (x, y, z) => tf((v) => v.set(v.x + x, v.y + y, v.z + z));
const sc = (x, y = x, z = x) => tf((v) => v.set(v.x * x, v.y * y, v.z * z));
const ry = (a) => tf((v) => v.set(v.x * Math.cos(a) + v.z * Math.sin(a), v.y, -v.x * Math.sin(a) + v.z * Math.cos(a)));
const rx = (a) => tf((v) => v.set(v.x, v.y * Math.cos(a) - v.z * Math.sin(a), v.y * Math.sin(a) + v.z * Math.cos(a)));
const rz = (a) => tf((v) => v.set(v.x * Math.cos(a) - v.y * Math.sin(a), v.x * Math.sin(a) + v.y * Math.cos(a), v.z));
const on = (tris, ...fs) => fs.reduce((t, f) => t.map(f), m4(tris));
const cyl = (r, h, seg, m, r2 = r) => lathe([[0, r], [h, r2]], [0, 0, 0], seg, m).map(up);
const round = (r, h, m) => { const k = lathe([[0, r], [h * 0.72, r], [h * 0.76, r * 0.72]], [0, 0, 0], 7, 'brass'), t = lathe([[h * 0.76, r * 0.7], [h * 0.9, r * 0.5], [h, 0.01 * r]], [0, 0, 0], 7, 'copper'); void m; return [...k, ...t]; };

const ITEMS = {
  ammo: () => [
    box(-0.17, 0, -0.085, 0.17, 0.2, 0.085, 'olive', 0.012), box(-0.18, 0.2, -0.095, 0.18, 0.235, 0.095, 'oliveDk', 0.01), box(-0.176, 0.05, -0.0885, 0.176, 0.085, 0.0885, 'yellow', 0.002),
    box(-0.09, 0.105, -0.0905, 0.09, 0.175, 0.0905, 'oliveDk', 0.004), box(0.17, 0.12, -0.03, 0.192, 0.225, 0.03, 'steel', 0.006), box(-0.192, 0.12, -0.02, -0.17, 0.225, 0.02, 'steel', 0.006),
    box(-0.07, 0.262, -0.014, 0.07, 0.28, 0.014, 'dark', 0.006), box(-0.07, 0.23, -0.01, -0.054, 0.275, 0.01, 'dark', 0.004), box(0.054, 0.23, -0.01, 0.07, 0.275, 0.01, 'dark', 0.004),
    on(round(0.013, 0.12), ry(0.5), mv(-0.02, 0.013, 0.15)), on(round(0.013, 0.12), ry(-0.35), mv(0.05, 0.013, 0.13)), on(round(0.013, 0.12), ry(1.9), mv(0.2, 0.013, 0.17)),
  ],
  med: () => [
    box(-0.23, 0, -0.16, 0.23, 0.075, 0.16, 'whiteDk', 0.022), box(-0.235, 0.078, -0.165, 0.235, 0.165, 0.165, 'white', 0.026), box(-0.228, 0.068, -0.158, 0.228, 0.086, 0.158, 'dark', 0.004),
    box(-0.034, 0.16, -0.1, 0.034, 0.1705, 0.1, 'red', 0.002), box(-0.1, 0.16, -0.034, 0.1, 0.1704, 0.034, 'red', 0.002),
    box(-0.018, 0.092, 0.16, 0.018, 0.15, 0.1685, 'red', 0.002), box(-0.05, 0.108, 0.16, 0.05, 0.134, 0.1684, 'red', 0.002),
    box(-0.07, 0.03, -0.215, -0.05, 0.055, -0.155, 'dark', 0.006), box(0.05, 0.03, -0.215, 0.07, 0.055, -0.155, 'dark', 0.006), box(-0.07, 0.028, -0.226, 0.07, 0.057, -0.2, 'dark', 0.008),
    box(-0.16, 0.055, 0.155, -0.11, 0.105, 0.176, 'steel', 0.004), box(0.11, 0.055, 0.155, 0.16, 0.105, 0.176, 'steel', 0.004),
  ],
  vest1: () => vest(1), vest2: () => vest(2), vest3: () => vest(3),
  helmet: () => {
    const dome = []; for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; dome.push([Math.sin(a) * 0.155, Math.max(0.001, Math.cos(a) * 0.135)]); }
    return on([
      on(lathe([[0, 0.128], [0.0, 0.142], [0.022, 0.142], [0.03, 0.135], ...dome.slice(1).map(([y, r]) => [y + 0.03, r])], [0, 0, 0], 14, 'helmet'), up, sc(0.94, 1, 1.12)),
      on(lathe([[0.034, 0.1385], [0.058, 0.1355], [0.058, 0.13]], [0, 0, 0], 14, 'strap'), up, sc(0.95, 1, 1.13)),
      prism([[-0.05, 0.05], [0.05, 0.05], [0.04, 0.095], [-0.04, 0.095]], 0.012, 'black', 0.004).map(mv(0, 0, 0.152)), box(-0.018, 0.058, 0.15, 0.018, 0.088, 0.175, 'plate', 0.004),
      box(-0.146, 0.04, -0.07, -0.128, 0.062, 0.07, 'black', 0.004), box(0.128, 0.04, -0.07, 0.146, 0.062, 0.07, 'black', 0.004),
      box(-0.126, -0.075, 0.03, -0.118, 0.02, 0.05, 'strap', 0.002), box(0.118, -0.075, 0.03, 0.126, 0.02, 0.05, 'strap', 0.002), box(-0.126, -0.082, 0.028, 0.126, -0.07, 0.052, 'strap', 0.004),
    ], mv(0, 0.03, 0), rx(-0.38), mv(0, 0.035, 0), sc(1.18));
  },
  frag: () => frag(), smoke: () => canister(),
  adren: () => on([
    lathe([[0, 0.03], [0.012, 0.034], [0.02, 0.03], [0.17, 0.03], [0.182, 0.024], [0.19, 0.012], [0.205, 0.012]], [0, 0, 0], 12, 'glass'), lathe([[0.045, 0.0312], [0.15, 0.0312], [0.15, 0.01]], [0, 0, 0], 12, 'amber'),
    lathe([[0.205, 0.005], [0.29, 0.003]], [0, 0, 0], 6, 'steel'), lathe([[-0.075, 0.009], [0, 0.009]], [0, 0, 0], 8, 'steel'), lathe([[-0.09, 0.032], [-0.075, 0.032]], [0, 0, 0], 12, 'white'), box(-0.004, -0.012, -0.058, 0.01, 0.012, 0.058, 'white', 0.004),
    lathe([[0.158, 0.0325], [0.172, 0.0325]], [0, 0, 0], 12, 'dark'), lathe([[0.024, 0.0325], [0.036, 0.0325]], [0, 0, 0], 12, 'dark'),
  ], mv(-0.1, 0.034, 0), sc(1.35)),
  // a hovering hourglass of solid time held in a bronze frame
  time: () => [
    on(lathe([[-0.17, 0.006], [-0.165, 0.092], [-0.12, 0.098], [-0.05, 0.05], [0, 0.017], [0.05, 0.05], [0.12, 0.098], [0.165, 0.092], [0.17, 0.006]], [0, 0, 0], 8, 'time'), up),
    on(lathe([[-0.215, 0.105], [-0.205, 0.125], [-0.18, 0.125], [-0.17, 0.11]], [0, 0, 0], 8, 'bronze'), up), on(lathe([[0.17, 0.11], [0.18, 0.125], [0.205, 0.125], [0.215, 0.105]], [0, 0, 0], 8, 'bronze'), up),
    ...[0, 1, 2, 3].map((i) => on(cyl(0.009, 0.36, 6, 'bronze'), mv(0.112, -0.18, 0), ry(i * Math.PI / 2 + 0.39))),
  ],
  // clock ring that turns round the hourglass, lying in XZ
  ring: () => { const o = []; for (let i = 0; i < 32; i++) { const a = i / 32 * 6.28319, b = (i + 1) / 32 * 6.28319, r0 = 0.262, r1 = 0.274, P = (r, t, y) => V(Math.cos(t) * r, y, Math.sin(t) * r), q = (a1, b1, c1, d1) => o.push({ p: [a1, b1, c1], m: 'time' }, { p: [a1, c1, d1], m: 'time' }); q(P(r0, a, 0.004), P(r0, b, 0.004), P(r1, b, 0.004), P(r1, a, 0.004)); q(P(r1, a, -0.004), P(r1, b, -0.004), P(r0, b, -0.004), P(r0, a, -0.004)); q(P(r1, a, 0.004), P(r1, b, 0.004), P(r1, b, -0.004), P(r1, a, -0.004)); }
    for (let i = 0; i < 12; i++) o.push(...on(box(0.222, -0.004, i % 3 ? -0.005 : -0.009, 0.262, 0.004, i % 3 ? 0.005 : 0.009, i % 3 ? 'timeDk' : 'time'), ry(i * Math.PI / 6))); return o; },
  crate: () => crate(false), crate_open: () => crate(true),
  chute: () => {
    const o = [], n = 12, R = 3.4, H = 2.1, prof = []; for (let i = 0; i <= 6; i++) { const a = (i / 6) * 1.5; prof.push([Math.cos(a) * R, Math.sin(a) * H]); }
    const P = (i, k, inner) => { const [r, y] = prof[i], a = (k / (n * 2)) * 6.28319, pinch = k % 2 ? 1.0 : 0.94, s = inner ? 0.985 : 1; return V(Math.cos(a) * r * pinch * s, (y - (k % 2 && i === 0 ? 0.16 : 0) + (k % 2 ? 0.05 : 0)) * s, Math.sin(a) * r * pinch * s); };
    for (let i = 0; i < 6; i++) for (let k = 0; k < n * 2; k++) { const m = (k >> 1) % 2 ? 'chuteB' : 'chuteA', a = P(i, k), b = P(i, k + 1), c = P(i + 1, k + 1), d = P(i + 1, k); o.push({ p: [a, d, c], m }, { p: [a, c, b], m }); const a2 = P(i, k, 1), b2 = P(i, k + 1, 1), c2 = P(i + 1, k + 1, 1), d2 = P(i + 1, k, 1); o.push({ p: [a2, c2, d2], m: 'chuteIn' }, { p: [a2, b2, c2], m: 'chuteIn' }); }
    for (let k = 0; k < n; k++) { const a = P(0, k * 2), b = V((k % 4 < 2 ? 0.55 : -0.55), -3.6, (k % 2 ? 0.45 : -0.45)), w = 0.014, s = V(-a.z, 0, a.x).normalize().multiplyScalar(w), u = V(0, 0, 0).copy(a).setY(0).normalize().multiplyScalar(w); for (const q of [s, u]) { const a1 = a.clone().add(q), a2 = a.clone().sub(q), b1 = b.clone().add(q), b2 = b.clone().sub(q); o.push({ p: [a1, a2, b2], m: 'cord' }, { p: [a1, b2, b1], m: 'cord' }, { p: [a1, b2, a2], m: 'cord' }, { p: [a1, b1, b2], m: 'cord' }); } }
    return o;
  },
  // four-engined high-wing cargo plane, nose along -Z, 26 m long
  plane: () => {
    const nose = tf((v) => v.set(v.z, v.y, -v.x)), wing = (x0, x1, c0, c1, z0, z1, y, t, m) => { const s = Math.sign(x1); const P = (x, z, h) => V(x, y + h + Math.abs(x) * 0.02, z), q = [P(x0, z0 - c0 / 2, 0), P(x1, z1 - c1 / 2, 0), P(x1, z1 + c1 / 2, 0), P(x0, z0 + c0 / 2, 0)], top = q.map((v) => v.clone().setY(v.y + t)), f = (a, b, c, d) => (s > 0 ? [{ p: [a, c, b], m }, { p: [a, d, c], m }] : [{ p: [a, b, c], m }, { p: [a, c, d], m }]); return [...f(...top), ...f(q[3], q[2], q[1], q[0]), ...f(q[0], q[1], top[1], top[0]), ...f(q[1], q[2], top[2], top[1]), ...f(q[2], q[3], top[3], top[2])]; };
    const eng = (x, z) => [on(lathe([[-1.9, 0.12], [-1.3, 0.5], [0, 0.55], [1.7, 0.42], [2.1, 0.2]].map(([a, r]) => [-a, r]).reverse(), [0, 0, 0], 10, 'hullDk'), nose, mv(x, 1.75, z)), ...[0, 1, 2, 3].map((i) => on(box(-0.16, 0.2, -0.05, 0.16, 2.0, 0.05, 'dark', 0.03), rz(i * Math.PI / 2 + 0.4), mv(x, 1.75, z - 2.05)))];
    return [
      on(lathe([[-13, 0.25], [-12.2, 0.75], [-7, 1.55], [-3, 1.95], [8.5, 1.95], [10.6, 1.65], [11.9, 1.05], [12.7, 0.35]], [0, 0, 0], 16, 'hull'), nose, tf((v) => v.set(v.x, v.y + Math.max(0, v.z - 3) * 0.13, v.z))),
      box(-1.1, 0.75, -11.4, 1.1, 1.5, -10.1, 'dark', 0.25), box(-2.35, -1.75, -3.5, 2.35, -0.5, 3.4, 'belly', 0.45),
      wing(0, 18, 4.4, 2.3, -0.8, -0.2, 1.8, 0.42, 'hull'), wing(0, -18, 4.4, 2.3, -0.8, -0.2, 1.8, 0.42, 'hull'), eng(5, -2.8), eng(10, -2.5), eng(-5, -2.8), eng(-10, -2.5),
      wing(0, 6.6, 3, 1.7, 11.2, 11.8, 2.0, 0.24, 'hull'), wing(0, -6.6, 3, 1.7, 11.2, 11.8, 2.0, 0.24, 'hull'),
      on(prism([[8.2, 1.4], [12.9, 1.8], [13.6, 6.8], [11.4, 6.8]], 0.17, 'hull', 0.06), ry(-Math.PI / 2)), on(prism([[11.4, 5.2], [13.35, 5.2], [13.62, 6.86], [11.38, 6.86]], 0.19, 'chuteA', 0.05), ry(-Math.PI / 2)),
      ...[1, -1].map((s) => box(s > 0 ? 16.6 : -17.7, 2.12, -1.35, s > 0 ? 17.7 : -16.6, 2.64, 0.9, 'chuteA', 0.05)),
    ];
  },
  crown: () => {
    const o = [], n = 5, R = 0.2, P = (r, a, y) => V(Math.cos(a) * r, y, Math.sin(a) * r), hY = (k) => (k % 4 === 0 ? 0.27 : k % 4 === 2 ? 0.12 : 0.175), N = n * 4;
    for (let k = 0; k < N; k++) { const a = k / N * 6.28319, b = (k + 1) / N * 6.28319, f = (y) => 1 + y * 0.55, q = (p1, p2, p3, p4) => o.push({ p: [p1, p2, p3], m: 'gold' }, { p: [p1, p3, p4], m: 'gold' }); const y0 = hY(k), y1 = hY(k + 1), i = 0.9; q(P(R, b, 0), P(R, a, 0), P(R * f(y0), a, y0), P(R * f(y1), b, y1)); q(P(R * i, a, 0), P(R * i, b, 0), P(R * f(y1) * i, b, y1), P(R * f(y0) * i, a, y0)); q(P(R * i, b, 0), P(R * i, a, 0), P(R, a, 0), P(R, b, 0)); q(P(R * f(y0) * i, a, y0), P(R * f(y1) * i, b, y1), P(R * f(y1), b, y1), P(R * f(y0), a, y0)); }
    const ball = (r, m) => on(lathe([[-1, 0.01], [-0.7, 0.71], [0, 1], [0.7, 0.71], [1, 0.01]], [0, 0, 0], 8, m), up, sc(r));
    o.push(...on(lathe([[0, 0.205], [0.004, 0.214], [0.04, 0.22], [0.046, 0.21]], [0, 0, 0], 20, 'gold'), up).filter((t) => t.p.every((v) => Math.hypot(v.x, v.z) > 0.1)));
    for (let k = 0; k < n; k++) { const a = k / n * 6.28319; o.push(...on(ball(0.03, 'gold'), mv(Math.cos(a) * 0.236, 0.29, Math.sin(a) * 0.236)), ...on(ball(0.022, k % 2 ? 'ruby' : 'glass'), mv(Math.cos(a) * 0.222, 0.075, Math.sin(a) * 0.222))); }
    return o;
  },
  gear: () => { const pts = [], n = 10; for (let i = 0; i < n; i++) for (const [d, r] of [[-0.3, 0.38], [-0.17, 0.5], [0.17, 0.5], [0.3, 0.38]]) { const a = (i + d) / n * 6.28319; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } return [prism(pts, 0.05, 'bronze', 0.015), on(lathe([[-0.085, 0.16], [-0.07, 0.19], [0.07, 0.19], [0.085, 0.16]], [0, 0, 0], 12, 'bronze'), ry(Math.PI / 2)), on(lathe([[-0.095, 0.07], [0.095, 0.07]], [0, 0, 0], 8, 'time'), ry(Math.PI / 2)), ...[0, 1, 2, 3, 4].map((i) => on(box(0.2, -0.03, -0.056, 0.34, 0.03, 0.056, 'timeDk', 0.006), rz(i * 1.2566)))]; },
};
function vest(l) {
  const a = l === 1 ? 'khaki' : l === 2 ? 'navy' : 'black', b = l === 1 ? 'khakiDk' : l === 2 ? 'navyDk' : 'plate', d = l === 1 ? 0.05 : l === 2 ? 0.065 : 0.08;
  const out = [[-0.2, 0], [0.2, 0], [0.225, 0.26], [0.185, 0.34], [0.165, 0.52], [0.085, 0.52], [0.07, 0.41], [-0.07, 0.41], [-0.085, 0.52], [-0.165, 0.52], [-0.185, 0.34], [-0.225, 0.26]];
  const t = [prism(out, d, a, 0.018), box(-0.215, 0.03, -d - 0.012, 0.215, 0.075, d + 0.012, b, 0.006), box(-0.215, 0.15, -d - 0.01, 0.215, 0.185, d + 0.01, b, 0.006)];
  if (l === 1) t.push(box(-0.13, 0.21, d - 0.01, 0.13, 0.36, d + 0.016, 'khakiDk', 0.012), box(-0.05, 0.24, d, 0.05, 0.27, d + 0.022, 'khaki', 0.003));
  if (l >= 2) { for (const x of [-0.135, -0.045, 0.045]) t.push(box(x, 0.02, d, x + 0.078, 0.17, d + 0.045, a, 0.012), box(x + 0.004, 0.125, d + 0.01, x + 0.074, 0.178, d + 0.052, b, 0.006)); t.push(box(-0.14, 0.2, d - 0.01, 0.14, 0.385, d + (l === 3 ? 0.04 : 0.02), l === 3 ? 'plate' : 'navyDk', 0.016)); }
  if (l === 3) { for (const s of [-1, 1]) t.push(on(box(-0.07, 0, -0.1, 0.07, 0.035, 0.1, 'plate', 0.014), rz(s * -0.5), mv(s * 0.205, 0.45, 0))); t.push(box(-0.1, 0.4, -0.06, 0.1, 0.475, 0.055, 'black', 0.02), box(-0.1, 0.285, d + 0.034, 0.1, 0.302, d + 0.046, 'amber', 0.003), box(-0.24, 0.07, -0.06, -0.205, 0.24, 0.06, 'plate', 0.012), box(0.205, 0.07, -0.06, 0.24, 0.24, 0.06, 'plate', 0.012)); }
  return on(t, mv(0, -0.26, 0), rx(-1.4), mv(0, d + 0.045, 0), sc(1.12)); // flat on its back, front panel up
}
function frag() {
  const o = []; const prof = []; for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI; prof.push([Math.sin(a) * 0.046 + 0.046, Math.max(0.0005, Math.cos(a) * 0.036)]); }
  o.push(on(lathe(prof, [0, 0, 0], 12, 'olive'), up));
  for (const y of [0.028, 0.046, 0.064]) o.push(on(lathe([[y - 0.003, 0.0375 - Math.abs(y - 0.046) * 0.25], [y + 0.003, 0.0375 - Math.abs(y - 0.046) * 0.25]], [0, 0, 0], 12, 'oliveDk'), up));
  o.push(on(cyl(0.015, 0.02, 8, 'steel'), mv(0, 0.086, 0)), box(-0.012, 0.1, -0.011, 0.014, 0.116, 0.011, 'steel', 0.003), on(prism([[0, 0.112], [0.03, 0.112], [0.052, 0.07], [0.05, 0.025], [0.044, 0.025], [0.045, 0.066], [0.026, 0.104], [0, 0.104]], 0.007, 'steel', 0.001)));
  const r = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28319, b = (i + 1) / 8 * 6.28319; r.push(...prism([[Math.cos(a) * 0.013, Math.sin(a) * 0.013], [Math.cos(b) * 0.013, Math.sin(b) * 0.013], [Math.cos(b) * 0.017, Math.sin(b) * 0.017], [Math.cos(a) * 0.017, Math.sin(a) * 0.017]], 0.0015, 'bright' in M ? 'bright' : 'brass')); }
  o.push(on(r, mv(-0.026, 0.104, 0)), on(cyl(0.0372, 0.007, 12, 'yellow'), mv(0, 0.0765, 0), sc(0.72, 1, 0.72))); return o;
}
function canister() {
  return [on(lathe([[0, 0.028], [0.003, 0.031], [0.12, 0.031], [0.126, 0.026]], [0, 0, 0], 12, 'teal'), up), on(lathe([[0.066, 0.0318], [0.092, 0.0318]], [0, 0, 0], 12, 'white'), up), on(lathe([[0.02, 0.0318], [0.026, 0.0318]], [0, 0, 0], 12, 'dark'), up), on(lathe([[0.108, 0.0318], [0.114, 0.0318]], [0, 0, 0], 12, 'dark'), up),
    on(cyl(0.013, 0.02, 8, 'steel'), mv(0, 0.124, 0)), box(-0.01, 0.138, -0.01, 0.014, 0.152, 0.01, 'steel', 0.003), on(prism([[0, 0.15], [0.03, 0.15], [0.045, 0.11], [0.042, 0.045], [0.036, 0.045], [0.038, 0.106], [0.026, 0.142], [0, 0.142]], 0.007, 'steel', 0.001))];
}
function crate(open) {
  const X = 0.72, Y = 0.86, Z = 0.52, t = [];
  if (!open) t.push(box(-X, 0.09, -Z, X, Y, Z, 'crate', 0.02), box(-X - 0.03, Y - 0.02, -Z - 0.03, X + 0.03, Y + 0.13, Z + 0.03, 'crateDk', 0.03));
  else {
    t.push(box(-X, 0.09, -Z, X, 0.16, Z, 'foam', 0.005), box(-X, 0.09, -Z, -X + 0.07, Y, Z, 'crate', 0.015), box(X - 0.07, 0.09, -Z, X, Y, Z, 'crate', 0.015), box(-X, 0.09, -Z, X, Y, -Z + 0.07, 'crate', 0.015), box(-X, 0.09, Z - 0.07, X, Y, Z, 'crate', 0.015), box(-X + 0.06, 0.15, -Z + 0.06, X - 0.06, 0.52, Z - 0.06, 'foam', 0.02));
    t.push(on(box(-X - 0.03, 0, -Z - 0.03, X + 0.03, 0.15, Z + 0.03, 'crateDk', 0.03), rx(1.18), mv(0, 0.52, -Z - 0.36)));
  }
  for (const s of [-1, 1]) t.push(box(-X + 0.05, 0, s * 0.33 - 0.07, X - 0.05, 0.1, s * 0.33 + 0.07, 'dark', 0.015)); // skids
  for (const x of [-1, 1]) for (const z of [-1, 1]) t.push(box(x * X - 0.055, 0.08, z * Z - 0.055, x * X + 0.055, Y - (open ? 0 : 0.03), z * Z + 0.055, 'frame', 0.02));
  for (const z of [-1, 1]) { const f = z * (Z + 0.012); for (const y of [0.3, 0.62]) t.push(box(-X + 0.05, y - 0.022, Math.min(f, f - z * 0.03), X - 0.05, y + 0.022, Math.max(f, f - z * 0.03), 'crateDk', 0.008)); t.push(box(-0.2, 0.3, Math.min(f, f + z * 0.012), 0.2, 0.62, Math.max(f, f + z * 0.012), 'crateDk', 0.01));
    const h = [[-0.09, 0.57], [0.09, 0.57], [0.018, 0.46], [0.09, 0.35], [-0.09, 0.35], [-0.018, 0.46]]; t.push(on(prism(h.map(([x, y]) => [x, y]), 0.004, 'frame', 0.001), mv(0, 0, f + z * 0.014))); }
  for (const x of [-1, 1]) t.push(box(Math.min(x * X, x * (X + 0.04)), 0.45, -0.14, Math.max(x * X, x * (X + 0.04)), 0.5, 0.14, 'steel', 0.01));
  if (!open) for (const x of [-0.42, 0.42]) t.push(box(x - 0.035, 0.07, -Z - 0.04, x + 0.035, Y + 0.142, Z + 0.04, 'strap', 0.01), box(x - 0.05, 0.7, Z + 0.03, x + 0.05, 0.78, Z + 0.06, 'steel', 0.01));
  return t;
}
const AO = { crate: 0.6, crate_open: 0.8, chute: 0.01, plane: 3, crown: 0.12, gear: 0.2 };
const nodes = []; let seed = 20;
for (const [name, fn] of Object.entries(ITEMS)) {
  const tris = m4(fn()).map((t) => { if (!M[t.m]) throw new Error(name + ': ' + t.m); return { p: t.p, m: M[t.m] }; });
  const mesh = bake(tris, { ao: 48, aoDist: AO[name] ?? 0.12, seed: seed++, crease: name === 'chute' ? 70 : 50, edges: !['chute', 'plane', 'ring', 'time'].includes(name) });
  console.log(name, mesh.tris); nodes.push({ name, mesh });
}
await writeGlb(nodes, 'public/models/items.glb', 12);
