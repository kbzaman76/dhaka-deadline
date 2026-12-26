/** The closed buildings as finished arrays: worked out by the crew (src/prep/worker.ts), or on the page. */
import type { City } from '../../../shared/map/dhaka/city-base';
import type { Quality } from '../../quality';
import { buildParts, type PartLists } from './blocks-parts';
import { planBlocks } from './blocks-plan';
import { buildWalls, type Walls } from './blocks-walls';

export interface BlocksData { walls: Walls; parts: PartLists }
export function blocksData(city: City, H: Float32Array, q: Quality): BlocksData { const houses = planBlocks(city, H), walls = buildWalls(houses), parts = buildParts(houses, q); for (const l of parts.lists) l.trim(); return { walls, parts }; }
