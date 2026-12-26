/** What the finished city is made of, without the code that builds it (city.ts), so that pages and workers which only read it stay small. */
import type { Booth } from '../../booths';
import type { ColliderWorld } from '../../colliders';
import type { Doorway, PropPlacement } from '../structures/kit';
import type { LootSpot, Part, Veg } from '../types';
import { KERB, STREET_Y } from './frame';
import type { CityGround } from './ground';
import type { Bld, Plan } from './plan';

export const LAND_Y = STREET_Y + KERB;
/** Floor to floor of a plain block. */
export const STOREY = 3.2;
export interface City { ground: CityGround; plan: Plan; booths: Booth[]; /** Closed buildings: one box each, drawn by src/render/city/blocks.ts. */ blocks: Bld[]; col: ColliderWorld; parts: Part[]; props: PropPlacement[]; doors: Doorway[]; loot: LootSpot[]; veg: Veg[] }
export const blockHeight = (b: Bld) => b.levels * STOREY + 0.9;
