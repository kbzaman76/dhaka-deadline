import { MAP_HALF } from '../constants';
import { clamp, fbm, lerp, noise2, smoothstep } from '../math';

export interface Area {
  id: string;
  en: string;
  bn: string;
  x: number;
  z: number;
  r: number; // ground is dead flat inside this radius
  h: number; // ground height of the flat pad
}
/** Named places. Structures sit on these flat pads; everything else is rolling land. */
export const AREAS: Area[] = [
  { id: 'bazar', en: 'Purano Bazar', bn: 'পুরান বাজার', x: 8, z: 2, r: 42, h: 5 },
  { id: 'shipyard', en: 'Jahajghata', bn: 'জাহাজঘাটা', x: 124, z: 78, r: 42, h: 1.6 },
  { id: 'tea', en: 'Cha Bagan', bn: 'চা বাগান', x: 104, z: -92, r: 26, h: 17 },
  { id: 'station', en: 'Rail Station', bn: 'রেল স্টেশন', x: -112, z: 6, r: 36, h: 4.5 },
  { id: 'radar', en: 'Radar Hill', bn: 'রাডার পাহাড়', x: -92, z: -108, r: 25, h: 25 },
  { id: 'jele', en: 'Jele Para', bn: 'জেলে পাড়া', x: -92, z: 112, r: 32, h: 2 },
  { id: 'bhata', en: 'Int Bhata', bn: 'ইটভাটা', x: 18, z: 122, r: 30, h: 3.2 },
  { id: 'beel', en: 'Shapla Beel', bn: 'শাপলা বিল', x: 6, z: -98, r: 27, h: -0.75 },
];
export const areaById = (id: string) => AREAS.find((a) => a.id === id)!;

/** Road centre lines (x,z pairs). Road half-width is ROAD_W. */
export const ROAD_W = 2.6;
export const ROADS: [number, number][][] = [
  [[-76, 6], [-58, 10], [-44, 2], [-34, 2]], // bazar - station
  [[50, 6], [64, 18], [78, 40], [90, 60]], // bazar - shipyard
  [[34, -34], [46, -48], [62, -58], [78, -70], [88, -80]], // bazar - tea
  [[-34, -20], [-50, -40], [-56, -62], [-70, -82], [-78, -92]], // bazar - radar
  [[10, 44], [6, 62], [14, 78], [16, 94]], // bazar - bhata
  [[-10, 120], [-30, 128], [-48, 124], [-64, 116]], // bhata - jele
  [[-104, 42], [-116, 58], [-106, 74], [-98, 84]], // station - jele
  [[44, 116], [60, 112], [78, 100], [88, 92]], // bhata - shipyard
  [[2, -40], [-6, -54], [-24, -70], [-36, -92], [-24, -120], [8, -136], [40, -128], [60, -112], [80, -100]], // round the beel
];

export const CELL = 2;
export const GRID_N = (MAP_HALF * 2) / CELL + 1; // vertices per side

const BEEL = areaById('beel');

/** Raw height before roads. */
function baseHeight(x: number, z: number): number {
  const ang = Math.atan2(z, x);
  const R = 176 + (noise2(Math.cos(ang) * 2.2 + 9, Math.sin(ang) * 2.2 + 9, 5) - 0.5) * 34;
  const d = Math.sqrt(x * x + z * z) / R;
  const land = smoothstep(1.06, 0.84, d);
  let h = 1.2 + fbm(x * 0.016 + 40, z * 0.016 + 40, 4, 1) * 9;
  // two real hills
  h += 23 * Math.exp(-(((x + 95) ** 2 + (z + 112) ** 2) / (2 * 42 * 42)));
  h += 14 * Math.exp(-(((x - 108) ** 2 + (z + 96) ** 2) / (2 * 46 * 46)));
  h += (fbm(x * 0.06, z * 0.06, 2, 8) - 0.5) * 2.2;
  h = lerp(-7, h, land);
  for (const a of AREAS) {
    if (a === BEEL) continue;
    const ad = Math.hypot(x - a.x, z - a.z);
    const w = smoothstep(a.r * 1.75, a.r, ad);
    if (w > 0) h = lerp(h, a.h, w);
  }
  const bd = Math.hypot(x - BEEL.x, (z - BEEL.z) * 1.15);
  const wob = (noise2(x * 0.09, z * 0.09, 3) - 0.5) * 7;
  const bw = smoothstep(BEEL.r * 1.5, BEEL.r * 0.8, bd + wob);
  if (bw > 0) h = lerp(h, BEEL.h, bw);
  return h;
}

export class Terrain {
  readonly h = new Float32Array(GRID_N * GRID_N);
  /** Distance to the nearest road centre line, clamped to 20. */
  readonly road = new Float32Array(GRID_N * GRID_N).fill(20);
  /** 1 on an area pad, fading to 0 outside (beel excluded). */
  readonly pad = new Float32Array(GRID_N * GRID_N);

  constructor() {
    const N = GRID_N;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = i * CELL - MAP_HALF, z = j * CELL - MAP_HALF, k = j * N + i;
        this.h[k] = baseHeight(x, z);
        let p = 0;
        for (const a of AREAS) if (a !== BEEL) p = Math.max(p, smoothstep(a.r * 1.3, a.r * 0.95, Math.hypot(x - a.x, z - a.z)));
        this.pad[k] = p;
      }
    // lay roads: sample heights along each line, smooth them, then blend the ground to them
    const target = new Float32Array(N * N);
    for (const line of ROADS) {
      const pts: [number, number, number][] = [];
      for (let s = 0; s < line.length - 1; s++) {
        const [ax, az] = line[s], [bx, bz] = line[s + 1];
        const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2);
        for (let q = 0; q < n + (s === line.length - 2 ? 1 : 0); q++) {
          const x = lerp(ax, bx, q / n), z = lerp(az, bz, q / n);
          pts.push([x, z, Math.max(1.3, baseHeight(x, z))]);
        }
      }
      const hs = pts.map((p) => p[2]);
      for (let it = 0; it < 24; it++) for (let q = 1; q < hs.length - 1; q++) hs[q] = (hs[q - 1] + hs[q] * 2 + hs[q + 1]) / 4;
      pts.forEach((p, q) => {
        const i0 = Math.floor((p[0] + MAP_HALF - 12) / CELL), j0 = Math.floor((p[1] + MAP_HALF - 12) / CELL);
        for (let j = Math.max(0, j0); j <= Math.min(N - 1, j0 + 13); j++)
          for (let i = Math.max(0, i0); i <= Math.min(N - 1, i0 + 13); i++) {
            const k = j * N + i;
            const d = Math.hypot(i * CELL - MAP_HALF - p[0], j * CELL - MAP_HALF - p[1]);
            if (d < this.road[k]) { this.road[k] = d; target[k] = hs[q]; }
          }
      });
    }
    for (let k = 0; k < N * N; k++) {
      if (this.road[k] >= 12) continue;
      const w = smoothstep(9.5, 3.2, this.road[k]) * (1 - this.pad[k]);
      this.h[k] = lerp(this.h[k], target[k], w);
    }
  }

  /** Ground height. Matches the render mesh exactly: each cell is split along the (0,0)-(1,1) diagonal. */
  height(x: number, z: number): number {
    const fx = clamp((x + MAP_HALF) / CELL, 0, GRID_N - 1.001), fz = clamp((z + MAP_HALF) / CELL, 0, GRID_N - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * GRID_N + i;
    const a = this.h[k], b = this.h[k + 1], c = this.h[k + GRID_N], d = this.h[k + GRID_N + 1];
    return u >= v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;
  }
  /** Unit normal. */
  normal(x: number, z: number, out: { x: number; y: number; z: number }) {
    const e = 1, dx = this.height(x - e, z) - this.height(x + e, z), dz = this.height(x, z - e) - this.height(x, z + e);
    const l = Math.hypot(dx, 2 * e, dz);
    out.x = dx / l; out.y = (2 * e) / l; out.z = dz / l;
    return out;
  }
  private sample(g: Float32Array, x: number, z: number) {
    const i = clamp(Math.round((x + MAP_HALF) / CELL), 0, GRID_N - 1), j = clamp(Math.round((z + MAP_HALF) / CELL), 0, GRID_N - 1);
    return g[j * GRID_N + i];
  }
  roadDist(x: number, z: number) { return this.sample(this.road, x, z); }
  padAt(x: number, z: number) { return this.sample(this.pad, x, z); }
}
