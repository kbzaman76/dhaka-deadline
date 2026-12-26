/**
 * MRT Line 6: where the line runs and where every train is. Pure functions of place and world time: server, clients and bots all get the same answer.
 * s = metres along the line, 0 at the far north-west end, growing toward Motijheel and Kamalapur. u = metres to the right of the axis when looking that way.
 * AXIS and PIERS come from dev/metro-axis.ts (joined from the plan's four pieces, moved onto the road medians, straight at the stations).
 */
import { KERB, STREET_Y } from './frame';

const LAND = STREET_Y + KERB;
/** Heights above the land (LAND_Y). */
export const RISE = { /** concourse floor */ conc: 6.4, /** walkable bed of the viaduct */ deck: 12.2, rail: 12.46, plat: 13.6, /** underside of the girder */ soffit: 9.9 } as const;
/** World height of the walkable bed of the viaduct. */
export const DECK_Y = LAND + RISE.deck, RAIL_Y = LAND + RISE.rail, PLAT_Y = LAND + RISE.plat;
/** Half width of the bed between the parapets, outside half width, centre of each track. Bangladesh runs on the left: toward Motijheel u = -TRACK. */
export const BED = 3.3, DECK_HALF = 3.46, TRACK = 1.42;
export interface MetroStation { id: 'shahbag' | 'du' | 'secretariat' | 'motijheel'; s: number; bn: string; en: string; /** half width to the outer wall */ w: number }
/** Half length of a platform. */
export const PLAT_HALF = 32;
export const STATIONS: MetroStation[] = [
  { id: 'shahbag', s: 202, bn: 'শাহবাগ', en: 'Shahbag', w: 6.9 },
  { id: 'du', s: 570, bn: 'ঢাকা বিশ্ববিদ্যালয়', en: 'Dhaka University', w: 6.9 },
  { id: 'secretariat', s: 1092, bn: 'বাংলাদেশ সচিবালয়', en: 'Bangladesh Secretariat', w: 6.85 },
  { id: 'motijheel', s: 1592, bn: 'মতিঝিল', en: 'Motijheel', w: 7.3 },
];
/** x, z every 8 m along the line. */
export const AXIS = [
  -462.48, -503.92, -460.05, -496.3, -457.63, -488.67, -455.21, -481.05, -453.01, -473.36, -450.86, -465.66, -448.87, -457.91, -447.04, -450.12, -445.36, -442.3, -443.85, -434.44, -442.5, -426.56, -441.31,
  -418.65, -440.3, -410.71, -439.44, -402.76, -438.72, -394.79, -438.14, -386.81, -437.68, -378.83, -437.37, -370.83, -437.23, -362.83, -437.27, -354.83, -437.4, -346.83, -437.84, -338.85, -438.29, -330.86,
  -438.74, -322.87, -439.18, -314.88, -439.63, -306.9, -440.08, -298.91, -440.53, -290.92, -440.98, -282.93, -441.43, -274.95, -441.88, -266.96, -442.46, -258.98, -443.45, -251.04, -444.52, -243.12, -445.76,
  -235.21, -447.12, -227.33, -448.5, -219.45, -449.86, -211.57, -451.16, -203.67, -452.35, -195.76, -453.43, -187.83, -454.36, -179.89, -455.13, -171.93, -455.75, -163.95, -456.24, -155.97, -456.61, -147.97,
  -456.9, -139.98, -457.13, -131.98, -457.3, -123.98, -457.45, -115.99, -457.55, -107.99, -457.6, -99.99, -457.58, -91.99, -457.48, -83.99, -457.27, -75.99, -456.95, -68, -456.5, -60.01, -455.89, -52.03,
  -455.05, -44.08, -453.89, -36.16, -452.3, -28.32, -450.16, -20.62, -447.39, -13.12, -443.95, -5.9, -439.87, 0.98, -435.33, 7.57, -430.42, 13.88, -425.06, 19.82, -419.7, 25.76, -414.34, 31.69, -408.97, 37.63,
  -403.61, 43.57, -398.25, 49.5, -392.88, 55.44, -387.52, 61.37, -382.16, 67.31, -376.8, 73.25, -371.47, 79.22, -366.2, 85.23, -360.94, 91.26, -355.68, 97.29, -350.42, 103.32, -345.14, 109.33, -339.83, 115.31,
  -334.5, 121.28, -329.16, 127.23, -323.8, 133.17, -318.43, 139.1, -313.05, 145.03, -307.65, 150.93, -302.22, 156.8, -296.72, 162.61, -291.08, 168.29, -285.24, 173.75, -279.12, 178.9, -272.66, 183.61, -265.83,
  187.78, -258.66, 191.31, -251.18, 194.15, -243.47, 196.27, -235.6, 197.71, -227.65, 198.55, -219.66, 198.9, -211.66, 198.9, -203.66, 198.66, -195.67, 198.28, -187.68, 197.81, -179.7, 197.29, -171.73, 196.68,
  -163.76, 195.94, -155.82, 195, -147.92, 193.73, -140.11, 192.01, -132.45, 189.7, -125.03, 186.71, -117.95, 182.99, -111.28, 178.58, -105.03, 173.6, -99.16, 168.16, -93.59, 162.42, -88.2, 156.51, -82.86,
  150.55, -77.44, 144.67, -71.82, 138.97, -65.9, 133.6, -59.6, 128.66, -52.9, 124.31, -45.8, 120.62, -38.36, 117.69, -30.65, 115.56, -22.78, 114.2, -14.84, 113.2, -6.84, 113.07, 1.16, 113.11, 9.15, 113.14,
  17.15, 113.18, 25.15, 113.21, 33.15, 113.25, 41.15, 113.28, 49.15, 113.31, 57.15, 113.35, 65.15, 113.38, 73.15, 113.34, 81.12, 112.62, 89.08, 111.86, 97.03, 110.93, 104.97, 109.94, 112.91, 109.02, 120.87,
  108.23, 128.85, 107.58, 136.83, 107.09, 144.83, 106.75, 152.82, 106.55, 160.82, 106.47, 168.82, 106.46, 176.82, 106.5, 184.82, 106.55, 192.82, 106.59, 200.82, 106.59, 208.82, 106.55, 216.82, 106.43, 224.82,
  106.24, 232.81, 105.96, 240.81, 105.61, 248.79, 105.19, 256.78, 104.71, 264.76, 104.17, 272.74, 103.6, 280.72, 103, 288.7, 102.43, 296.68, 101.94, 304.68, 101.62, 312.68, 101.61, 320.67, 102.01, 328.61,
  102.95, 336.45, 104.51, 344.14, 106.71, 351.63, 109.52, 358.91, 112.84, 365.99, 116.55, 372.93, 120.54, 379.76, 124.7, 386.54, 128.95, 393.28, 133.26, 400, 137.59, 406.73, 141.93, 413.45, 146.26, 420.19,
  150.58, 426.93, 154.89, 433.67, 159.19, 440.42, 163.48, 447.18, 167.77, 453.94, 172.04, 460.71, 176.31, 467.48, 180.57, 474.26, 184.81, 481.04, 189.06, 487.82, 193.3, 494.61, 197.54, 501.39, 201.78, 508.17,
  206.03, 514.95, 210.27, 521.74, 214.51, 528.52, 218.76, 535.3, 223, 542.07, 227.25, 548.86, 231.5, 555.66, 235.7, 562.54, 239.8, 569.52, 243.69, 576.68, 247.27, 584.04, 250.38, 591.64, 252.9, 599.43, 254.66,
  607.38, 255.51, 615.37, 255.25, 623.22, 253.76, 630.78, 251.15, 638.01, 247.74, 645.02, 243.88, 651.93, 239.85, 658.84, 235.82, 665.82, 231.91, 672.89, 228.18, 680.07, 224.64, 687.35, 221.32, 694.7, 218.17,
  702.1, 215.14, 709.52, 212.15, 716.92, 209.09, 724.22, 205.82, 731.28, 202.07, 737.99, 198.68, 743.82, 193.21, 748.98, 187.12,
];
/** Piers: s, and how far the shaft stands beside the axis (+ right) to stay out of a lane. */
export const PIERS: number[][] = [[3], [31], [59], [87], [115], [142], [168.8], [235.2], [252], [279], [305], [331, 0.5], [357], [383], [409], [435], [460], [484, 1.4], [511, -1.4], [536.8], [603.2], [631, 1], [658], [683], [708], [735], [763], [791], [819, 0.5], [845], [872], [901, -1], [931, -1], [957], [982, -1], [1010], [1035, -1.4], [1058.8], [1125.2], [1153], [1181], [1208], [1233], [1258], [1286], [1314], [1342], [1369, -0.5], [1398, 1.4], [1424, -1], [1450], [1476], [1504], [1532], [1558.8], [1625.2], [1650], [1674], [1699], [1725], [1750], [1775], [1800], [1825], [1850], [1875]];

const STEP = 8, N = AXIS.length / 2;
export const METRO_LEN = (N - 1) * STEP;

export interface MetroAt { x: number; z: number; /** unit direction toward Motijheel; the right-hand side is (-tz, tx) */ tx: number; tz: number }
/** Point and direction of the axis at s (smooth; runs on straight past both ends). */
export function metroAt(s: number, out: MetroAt = { x: 0, z: 0, tx: 1, tz: 0 }): MetroAt {
  const c = Math.min(METRO_LEN - STEP, Math.max(STEP, s)), i = Math.min(N - 3, Math.floor(c / STEP)), f = c / STEP - i, a = i * 2 - 2, b = i * 2, d = b + 2, e = b + 4, f2 = f * f, f3 = f2 * f;
  const w0 = (-f3 + 2 * f2 - f) / 2, w1 = (3 * f3 - 5 * f2 + 2) / 2, w2 = (-3 * f3 + 4 * f2 + f) / 2, w3 = (f3 - f2) / 2, v0 = (-3 * f2 + 4 * f - 1) / 2, v1 = (9 * f2 - 10 * f) / 2, v2 = (-9 * f2 + 8 * f + 1) / 2, v3 = (3 * f2 - 2 * f) / 2;
  const tx = AXIS[a] * v0 + AXIS[b] * v1 + AXIS[d] * v2 + AXIS[e] * v3, tz = AXIS[a + 1] * v0 + AXIS[b + 1] * v1 + AXIS[d + 1] * v2 + AXIS[e + 1] * v3, l = Math.sqrt(tx * tx + tz * tz) || 1;
  out.tx = tx / l; out.tz = tz / l;
  out.x = AXIS[a] * w0 + AXIS[b] * w1 + AXIS[d] * w2 + AXIS[e] * w3 + out.tx * (s - c); out.z = AXIS[a + 1] * w0 + AXIS[b + 1] * w1 + AXIS[d + 1] * w2 + AXIS[e + 1] * w3 + out.tz * (s - c);
  return out;
}
/** Nearest place on the line: s and signed distance u to the right. */
export function metroNear(x: number, z: number, out = { s: 0, u: 0 }): { s: number; u: number } {
  let best = Infinity;
  for (let i = 0; i < N - 1; i++) {
    const ax = AXIS[i * 2], az = AXIS[i * 2 + 1], dx = AXIS[i * 2 + 2] - ax, dz = AXIS[i * 2 + 3] - az, px = x - ax, pz = z - az, f = Math.min(1, Math.max(0, (px * dx + pz * dz) / (STEP * STEP))), ex = px - dx * f, ez = pz - dz * f, d = ex * ex + ez * ez;
    if (d < best) { best = d; out.s = (i + f) * STEP; }
  }
  const m = metroAt(out.s, tmp); out.u = (x - m.x) * -m.tz + (z - m.z) * m.tx;
  return out;
}
/** Distance to the axis in metres: trees with a crown above 9 m should keep 7 m, stations take up to 11 m. */
export const metroDist = (x: number, z: number) => Math.abs(metroNear(x, z, near).u);

// ------------------------------------------------------------------ timetable
/** Seconds between two trains in one direction, stop at a platform, stop at the terminus (arrive, change ends, leave). */
export const HEADWAY = 75, DWELL = 12, TURN = 24;
export const CARS = 4, /** car body plus coupling */ CAR_PITCH = 15.6, CAR_LEN = 15.1, CAR_HALF = 1.27;
export const TRAIN_HALF = (CARS * CAR_PITCH) / 2;
const VMAX = 13.5, ACC = 1.05, FIRST = -TRAIN_HALF;
interface Leg { t0: number; t1: number; a: number; b: number; /** station being served, or -1 while running */ stop: number }
const LEGS: Leg[] = [], END = STATIONS[STATIONS.length - 1].s;
const legTime = (d: number) => (d > (VMAX * VMAX) / ACC ? d / VMAX + VMAX / ACC : 2 * Math.sqrt(d / ACC));
{
  let t = 0, at = FIRST;
  const go = (s: number, stop: number, stay: number) => { const T = legTime(Math.abs(s - at)); LEGS.push({ t0: t, t1: t + T, a: at, b: s, stop: -1 }); t += T; at = s; if (stay) { LEGS.push({ t0: t, t1: t + stay, a: s, b: s, stop }); t += stay; } };
  STATIONS.forEach((q, i) => go(q.s, i, i === STATIONS.length - 1 ? TURN : DWELL));
  for (let i = STATIONS.length - 2; i >= 0; i--) go(STATIONS[i].s, i, DWELL);
  go(FIRST, -1, 0);
}
/** Length of one round trip, and trains under way at any moment. */
export const ROUND = LEGS[LEGS.length - 1].t1, TRAINS = Math.ceil(ROUND / HEADWAY);
export interface TrainPos { /** stays the same during one round trip */ id: number; /** centre of the train */ s: number; /** m/s, + toward Motijheel */ v: number; dir: 1 | -1; /** station index while standing, else -1 */ stop: number; /** seconds since it came to a stand */ since: number }
/** Sideways place of a train's track at s. Trains arrive at Motijheel on the left track and change to the other one over the crossover west of the station. */
export function trackU(s: number, dir: 1 | -1): number {
  if (dir > 0) return -TRACK;
  const f = Math.min(1, Math.max(0, (CROSS_1 - s) / (CROSS_1 - CROSS_0)));
  return -TRACK + 2 * TRACK * f * f * (3 - 2 * f);
}
/** Crossover between the tracks, west of Motijheel. */
export const CROSS_0 = END - 98, CROSS_1 = END - 58;
/** Every train on the line at world time now (seconds). Fills out and returns how many are valid. */
export function trainsAt(now: number, out: TrainPos[]): number {
  const k0 = Math.floor(now / HEADWAY), t = now - k0 * HEADWAY; let n = 0;
  for (let k = 0; k < TRAINS; k++) {
    const q = t + k * HEADWAY; if (q >= ROUND) break;
    let i = 0; while (LEGS[i].t1 <= q) i++;
    const L = LEGS[i], p = (out[n] ??= { id: 0, s: 0, v: 0, dir: 1, stop: -1, since: 0 }); n++;
    p.id = k0 - k; p.stop = L.stop; p.since = q - L.t0; p.dir = i < LEGS.length / 2 ? 1 : -1;
    if (L.stop >= 0) { p.s = L.a; p.v = 0; if (L.stop === STATIONS.length - 1) p.dir = p.since < TURN / 2 ? 1 : -1; continue; }
    const d = Math.abs(L.b - L.a), sg = L.b > L.a ? 1 : -1, T = L.t1 - L.t0, e = q - L.t0, top = Math.min(VMAX, Math.sqrt(d * ACC)), ta = top / ACC; p.dir = sg;
    if (e < ta) { p.s = L.a + (sg * ACC * e * e) / 2; p.v = sg * ACC * e; } else if (e > T - ta) { const r = T - e; p.s = L.b - (sg * ACC * r * r) / 2; p.v = sg * ACC * r; } else { p.s = L.a + sg * ((top * ta) / 2 + top * (e - ta)); p.v = sg * top; }
  }
  return n;
}
/** The rule for people on the track: a running train kills, a standing one hurts until the body is out of the way. */
export const HIT_RUN = 5000, HIT_STAND = 30;
/** Damage per second that trains do to a body with its feet at (x, y, z) at world time now; 0 nearly always. Pressed against a parapet or behind the platform doors a body is safe. */
export function trainDamage(now: number, x: number, y: number, z: number): number {
  if (y < DECK_Y - 0.6 || y > RAIL_Y + 3.6) return 0;
  const q = metroNear(x, z, near); if (Math.abs(q.u) > TRACK + CAR_HALF) return 0;
  const n = trainsAt(now, list);
  for (let i = 0; i < n; i++) { const p = list[i]; if (Math.abs(q.s - p.s) < TRAIN_HALF && Math.abs(q.u - trackU(q.s, p.dir)) < CAR_HALF - 0.07) return Math.abs(p.v) > 2 ? HIT_RUN : HIT_STAND; }
  return 0;
}
/** Nearest running train that comes toward a point on the deck, for horn, rail noise and bots: seconds until it is there, or Infinity. */
export function trainDue(now: number, x: number, z: number): number {
  const q = metroNear(x, z, near), n = trainsAt(now, list); let best = Infinity;
  for (let i = 0; i < n; i++) { const p = list[i]; if (Math.abs(p.v) < 0.5) continue; const gap = (q.s - p.s) * p.dir - TRAIN_HALF; if (gap > -TRAIN_HALF * 2 && gap < 200) best = Math.min(best, Math.max(0, gap) / Math.abs(p.v)); }
  return best;
}
const tmp: MetroAt = { x: 0, z: 0, tx: 1, tz: 0 }, near = { s: 0, u: 0 }, list: TrainPos[] = [];
