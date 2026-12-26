import raw from './plan.json';

/** 0 avenue, 1 main road, 2 street, 3 lane, 4 drive inside a compound, 5 walk */
export type RoadClass = 0 | 1 | 2 | 3 | 4 | 5;
export type Pt = [number, number];
export interface Road { a: number; b: number; c: RoadClass; w: number; /** 1 one-way a to b, -1 b to a, 0 both */ one: number; name: string; p: Pt[] }
/** 0 house, 1 flats, 2 office or shops, 3 campus, 4 public, 5 mosque or temple, 6 shed */
export type BuildingKind = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** One box of a building. Several boxes may share an id (L and U shapes). hx is the half size along local X, rot is a three.js yaw. */
export interface Bld { x: number; z: number; hx: number; hz: number; rot: number; levels: number; kind: BuildingKind; id: number; name: string }
export interface Landmark { id: number; n: string; x: number; z: number; hx: number; hz: number; r: number; l: number }
export interface Poly { n: string; p: Pt[] }
export interface Poi { x: number; z: number; k: string; n: string }
export interface Plan { nodes: Pt[]; roads: Road[]; metro: Pt[][]; water: Poly[]; green: Poly[]; buildings: Bld[]; landmarks: Landmark[]; trees: Pt[]; rows: Pt[][]; walls: Pt[][]; poi: Poi[] }

const pts = (a: number[], from = 0): Pt[] => { const o: Pt[] = []; for (let i = from; i + 1 < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
let cached: Plan | null = null, late: (() => unknown) | null = null;
/** A page's build leaves plan.json out: there it comes with the stored city (tools/vite-city.mjs, snapshot.ts). */
export const sendPlan = (read: () => unknown) => { late = read; };
/** The real plan of central Dhaka, 0.4 scale, from OpenStreetMap (made by tools/dhaka/build.ts). */
export function getPlan(): Plan {
  if (cached) return cached;
  const r = (raw ?? late?.()) as unknown as { names: string[]; nodes: number[]; roads: number[][]; metro: number[][]; water: { n: string; p: number[] }[]; green: { n: string; p: number[] }[]; buildings: number[][]; landmarks: Landmark[]; trees: number[]; rows: number[][]; walls: number[][]; poi: [number, number, string, string][] };
  const poly = (q: { n: string; p: number[] }) => ({ n: q.n, p: pts(q.p) });
  return (cached = {
    nodes: pts(r.nodes),
    roads: r.roads.map((e) => ({ a: e[0], b: e[1], c: e[2] as RoadClass, w: e[3], one: e[4], name: r.names[e[5]] ?? '', p: pts(e, 6) })),
    metro: r.metro.map((m) => pts(m)), water: r.water.map(poly), green: r.green.map(poly),
    buildings: r.buildings.map((b) => ({ x: b[0], z: b[1], hx: b[2], hz: b[3], rot: b[4], levels: b[5], kind: b[6] as BuildingKind, id: b[7], name: r.names[b[8]] ?? '' })),
    landmarks: r.landmarks, trees: pts(r.trees), rows: r.rows.map((m) => pts(m)), walls: r.walls.map((m) => pts(m)), poi: r.poi.map((q) => ({ x: q[0], z: q[1], k: q[2], n: q[3] })),
  });
}
