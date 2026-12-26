import type { Ctx, K } from '../structures/kit';
export interface Footprint { x: number; z: number; hx: number; hz: number; rot: number }
/** A hand-made place. It replaces the plain boxes OpenStreetMap gives for the same buildings. */
export interface LandmarkDef {
  id: string; bn: string; en: string;
  /** OSM ids (plan.landmarks[].id) whose plain boxes are taken away. */
  osm: number[];
  /** Plain boxes, trees and street furniture whose centre lies in one of these are taken away too. */
  clear?: Footprint[];
  /** Centre and yaw; the frame passed to build() stands here at land level, front facing local +Z. */
  x: number; z: number; rot: number;
  /** Area id (areas.ts) its loot belongs to. */
  area: string;
  build(k: K, c: Ctx): void;
}
